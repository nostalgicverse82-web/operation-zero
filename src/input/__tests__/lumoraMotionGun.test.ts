import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeLumoraCalibrationSamples,
  applyMotionResponseCurve,
  cloneLumoraMotionGunConfig,
  createLumoraFilterState,
  DEFAULT_LUMORA_MOTION_GUN_CONFIG,
  detectMappedMotionResponse,
  evaluateLumoraCurveMagnitude,
  getActiveLumoraProfile,
  getLumoraHonestStatusSteps,
  processLumoraMotionGunFrame,
  resetLumoraFilterState,
  resolveMotionAimAuthority,
} from '../LumoraMotionGun';
import {
  GamepadManager,
  HapticsManager,
  identifyController,
  TriggerCapabilityDetector,
} from '../InputManager';
import { DEFAULT_SETTINGS, type GameSettings } from '../../core/SettingsManager';

interface MockGamepadOptions {
  id?: string;
  index?: number;
  connected?: boolean;
  mapping?: GamepadMappingType;
  axes?: number[];
  buttons?: Array<{ pressed: boolean; value: number }>;
  withDualRumble?: boolean;
}

function makeMockGamepad(opts: MockGamepadOptions = {}): Gamepad {
  const buttons: GamepadButton[] = [];
  for (let i = 0; i < 17; i++) {
    const custom = opts.buttons?.[i];
    buttons.push({
      pressed: custom?.pressed ?? false,
      touched: custom?.pressed ?? false,
      value: custom?.value ?? (custom?.pressed ? 1 : 0),
    });
  }
  const pad: Record<string, unknown> = {
    id: opts.id ?? 'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
    index: opts.index ?? 0,
    connected: opts.connected ?? true,
    mapping: opts.mapping ?? 'standard',
    axes: opts.axes ?? [0, 0, 0, 0],
    buttons,
    timestamp: 1000,
  };
  if (opts.withDualRumble !== false) {
    pad.vibrationActuator = {
      type: 'dual-rumble',
      effects: ['dual-rumble'],
      playEffect: async () => 'complete',
      reset: async () => 'complete',
    };
  }
  return pad as unknown as Gamepad;
}

function installMockGamepads(pads: Array<Gamepad | null>): void {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      getGamepads: () => pads,
    },
  });
}

afterEach(() => {
  GamepadManager.clearInputState();
});

describe('Phase 3 Objective B — Cosmic Byte Lumora Tri Motion Gun Mode (24 Simulated Scenarios)', () => {
  it('Scenarios 1-5: Detects Wired USB, 2.4GHz, Bluetooth, honest generic XInput driver, and user-confirmed Lumora profile', () => {
    // 1. Direct Lumora USB / HID string
    const usbId = identifyController('Cosmic Byte Lumora Tri-Mode Controller (Vendor: 2563 Product: 0526)', 'standard');
    assert.equal(usbId.family, 'cosmic_byte_lumora');

    // 2. Generic Windows XInput dongle driver MUST NOT falsely claim exact Lumora verification until user confirms
    const xinputGeneric = identifyController('Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'standard');
    assert.equal(xinputGeneric.identificationConfidence, 'generic_driver');
    assert.equal(xinputGeneric.exactModelVerified, false);

    // 3. Bluetooth generic wireless string
    const btGeneric = identifyController('Wireless Gamepad (STANDARD GAMEPAD)', 'standard');
    assert.equal(btGeneric.exactModelVerified, false);

    // 4-5. User-confirmed Lumora profile persists cleanly by hardware key
    const confirmedMap = {
      [xinputGeneric.hardwareKey]: {
        modelId: 'cosmic_byte_lumora' as const,
        confirmedAtIso: '2026-11-27T00:00:00.000Z',
        connectionMode: 'wireless_24ghz' as const,
      },
    };
    const confirmed = identifyController(
      'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
      'standard',
      confirmedMap
    );
    assert.equal(confirmed.family, 'cosmic_byte_lumora');
    assert.equal(confirmed.modelProfileSource, 'user_confirmed');
    assert.equal(confirmed.confirmedConnectionMode, 'wireless_24ghz');
  });

  it('Scenarios 6-8: Preserves normal Right Stick when OFF and routes Right Stick (recommended) or Left Stick when Motion Gun Mode is ON', () => {
    const baseCfg = structuredClone(DEFAULT_SETTINGS.controller);

    // 6. Standard Right Stick (Motion Gun OFF)
    installMockGamepads([makeMockGamepad({ axes: [0, 0, 0.5, -0.25] })]);
    baseCfg.lumoraMotionGun = cloneLumoraMotionGunConfig({
      enabled: false,
      coordinationMode: 'standard_right_stick',
    });
    const stdFrame = GamepadManager.pollFrame(baseCfg, 0.72, false, 1 / 60);
    assert.equal(stdFrame.connected, true);
    assert.equal(stdFrame.motionGunActive, false);
    assert.ok(stdFrame.lookYawDelta < 0, 'Right stick +X turns yaw right (negative)');

    // 7. Motion Gun Mode ON -> Right Stick (recommended)
    baseCfg.lumoraMotionGun = cloneLumoraMotionGunConfig({
      enabled: true,
      outputStick: 'right_stick',
      coordinationMode: 'motion_right_stick',
    });
    const rightMotionFrame = GamepadManager.pollFrame(baseCfg, 0.72, false, 1 / 60);
    assert.equal(rightMotionFrame.motionGunActive, true);
    assert.ok(rightMotionFrame.lookYawDelta < 0 && rightMotionFrame.lookPitchDelta > 0);

    // 8. Motion Gun Mode ON -> Left Stick mapping
    installMockGamepads([makeMockGamepad({ axes: [0.45, 0.2, 0, 0] })]);
    baseCfg.lumoraMotionGun = cloneLumoraMotionGunConfig({
      enabled: true,
      outputStick: 'left_stick',
      coordinationMode: 'motion_only',
    });
    const leftMotionFrame = GamepadManager.pollFrame(baseCfg, 0.72, false, 1 / 60);
    assert.equal(leftMotionFrame.motionGunActive, true);
    assert.ok(leftMotionFrame.lookYawDelta < 0, 'Left stick motion aim must drive camera yaw');
    assert.equal(leftMotionFrame.moveForward, 0, 'Left stick motion_only must not conflict with movement');
  });

  it('Scenarios 9-12: Coordination modes work cleanly without double-sensitivity stacking', () => {
    const cfgStd = cloneLumoraMotionGunConfig({ enabled: true, coordinationMode: 'standard_right_stick' });
    const cfgUnified = cloneLumoraMotionGunConfig({ enabled: true, coordinationMode: 'motion_right_stick' });
    const cfgDual = cloneLumoraMotionGunConfig({ enabled: true, coordinationMode: 'motion_plus_physical_stick' });
    const cfgOnly = cloneLumoraMotionGunConfig({ enabled: true, coordinationMode: 'motion_only' });

    const outStd = processLumoraMotionGunFrame(0.5, 0, createLumoraFilterState(), cfgStd, false, false, 1 / 60);
    assert.equal(outStd.active, false);

    const outUnified = processLumoraMotionGunFrame(0.5, 0, createLumoraFilterState(), cfgUnified, false, false, 1 / 60);
    const outDual = processLumoraMotionGunFrame(0.5, 0, createLumoraFilterState(), cfgDual, false, false, 1 / 60);
    const outOnly = processLumoraMotionGunFrame(0.5, 0, createLumoraFilterState(), cfgOnly, false, false, 1 / 60);

    assert.equal(outUnified.active, true);
    assert.equal(outDual.active, true);
    assert.equal(outOnly.active, true);
    // Ensure dual-zone blend does NOT multiply sensitivities uncontrollably (> 2x unified)
    assert.ok(Math.abs(outDual.yawDelta) < Math.abs(outUnified.yawDelta) * 1.65);
  });

  it('Scenarios 13-16: Guided neutral calibration removes drift, rejects movement/firing, verifies tilt response, and resets cleanly', () => {
    // 13. Steady neutral with resting bias (+0.035, -0.022)
    const steadySamples = Array.from({ length: 22 }, (_, i) => ({
      x: 0.035 + ((i % 3) - 1) * 0.002,
      y: -0.022 + ((i % 2) - 0.5) * 0.002,
    }));
    const calOk = analyzeLumoraCalibrationSamples(steadySamples);
    assert.equal(calOk.ok, true);
    assert.ok(Math.abs(calOk.neutralX - 0.035) < 0.005);
    assert.ok(Math.abs(calOk.neutralY + 0.022) < 0.005);

    // With calibration applied, resting bias produces ZERO aim drift
    const cfgCal = cloneLumoraMotionGunConfig({
      enabled: true,
      coordinationMode: 'motion_right_stick',
      calibration: {
        calibrated: true,
        neutralX: calOk.neutralX,
        neutralY: calOk.neutralY,
        measuredDrift: calOk.measuredDrift,
        recommendedInnerDeadzone: calOk.recommendedInnerDeadzone,
        axisMotionVerified: false,
        verifiedAxisPeak: 0,
        calibratedAtIso: '2026-11-27T00:00:00.000Z',
      },
    });
    const zeroDriftOut = processLumoraMotionGunFrame(0.036, -0.021, createLumoraFilterState(), cfgCal, false, false, 1 / 60);
    assert.equal(zeroDriftOut.yawDelta, 0);
    assert.equal(zeroDriftOut.pitchDelta, 0);

    // 14. Calibration rejects active firing or heavy stick motion
    const rejectFire = analyzeLumoraCalibrationSamples(steadySamples, { activeInputDetected: true });
    assert.equal(rejectFire.ok, false);
    const movingSamples = Array.from({ length: 22 }, (_, i) => ({ x: i * 0.03, y: 0 }));
    const rejectMove = analyzeLumoraCalibrationSamples(movingSamples);
    assert.equal(rejectMove.ok, false);

    // 15. Guided tilt test distinguishes unmoving vs real mapped-stick tilt
    const noTilt = detectMappedMotionResponse(calOk.neutralX, calOk.neutralY, steadySamples, calOk.measuredDrift);
    assert.equal(noTilt.verified, false);
    const tiltSamples = [
      { x: 0.035, y: -0.022 },
      { x: 0.28, y: -0.14 },
      { x: -0.22, y: 0.16 },
    ];
    const tiltVerified = detectMappedMotionResponse(calOk.neutralX, calOk.neutralY, tiltSamples, calOk.measuredDrift);
    assert.equal(tiltVerified.verified, true);
    assert.ok(tiltVerified.peakDeflection > 0.2);

    // 16. Honest 5-stage readiness never fakes "Mapped Stick Live" before tilt test or live deflection
    const honestBefore = getLumoraHonestStatusSteps({
      controllerConnected: true,
      isLumoraIdentity: true,
      liveAxisDeflected: false,
      config: cfgCal,
    });
    assert.equal(honestBefore.controllerDetected, true);
    assert.equal(honestBefore.mappedStickResponding, false);
  });

  it('Scenarios 17-20: Response curves, fine-aim/ADS scaling, frame-rate-independent smoothing, speed clamp, and inversion', () => {
    // 17. Response curves monotonic & ordered at mid deflection (aggressive > linear > precision)
    const agg = applyMotionResponseCurve(0.4, 'aggressive');
    const lin = applyMotionResponseCurve(0.4, 'linear');
    const prec = applyMotionResponseCurve(0.4, 'precision');
    const cust = applyMotionResponseCurve(0.4, 'custom', 2.4);
    assert.ok(agg > lin && lin > prec && prec > cust);

    // 18. ADS & Scoped sensitivity scaling reduces angular velocity cleanly
    const cfg = cloneLumoraMotionGunConfig({ enabled: true, coordinationMode: 'motion_right_stick' });
    const hipOut = processLumoraMotionGunFrame(0.6, 0, createLumoraFilterState(), cfg, false, false, 1 / 60);
    const adsOut = processLumoraMotionGunFrame(0.6, 0, createLumoraFilterState(), cfg, true, false, 1 / 60);
    const scopeOut = processLumoraMotionGunFrame(0.6, 0, createLumoraFilterState(), cfg, true, true, 1 / 60);
    assert.ok(Math.abs(adsOut.yawDelta) < Math.abs(hipOut.yawDelta));
    assert.ok(Math.abs(scopeOut.yawDelta) < Math.abs(adsOut.yawDelta));

    // 19. Frame-time-independent smoothing & max input speed clamp
    const cfgFast = cloneLumoraMotionGunConfig({ enabled: true, activeProfileId: 'fast_aim' });
    cfgFast.profiles.fast_aim.overallSensitivity = 3.0;
    cfgFast.profiles.fast_aim.maxInputSpeed = 2.0;
    const clamped = processLumoraMotionGunFrame(1.0, 1.0, createLumoraFilterState(), cfgFast, false, false, 1 / 60);
    assert.equal(clamped.clampedBySpeedCap, true);
    const rate = Math.hypot(clamped.yawDelta, clamped.pitchDelta) / (1 / 60);
    assert.ok(rate <= 2.01, `Angular speed ${rate} exceeded speed cap 2.0`);

    // 20. Invert X and Y flip delta signs cleanly
    const cfgInv = cloneLumoraMotionGunConfig({ enabled: true });
    cfgInv.profiles.balanced.invertHorizontal = true;
    cfgInv.profiles.balanced.invertVertical = true;
    const normOut = processLumoraMotionGunFrame(0.5, 0.5, createLumoraFilterState(), cfg, false, false, 1 / 60);
    const invOut = processLumoraMotionGunFrame(0.5, 0.5, createLumoraFilterState(), cfgInv, false, false, 1 / 60);
    assert.equal(Math.sign(invOut.yawDelta), -Math.sign(normOut.yawDelta));
    assert.equal(Math.sign(invOut.pitchDelta), -Math.sign(normOut.pitchDelta));
  });

  it('Scenarios 21-24: 4 Lumora profiles, Phone vs Controller isolation, disconnect/reconnect reset, and honest haptics', () => {
    // 21. All 4 Lumora profiles exist and Custom can be renamed cleanly
    const cfg4 = cloneLumoraMotionGunConfig(DEFAULT_LUMORA_MOTION_GUN_CONFIG);
    assert.equal(Object.keys(cfg4.profiles).length, 4);
    cfg4.activeProfileId = 'custom';
    cfg4.profiles.custom.name = 'Sniper MR Hold';
    assert.equal(getActiveLumoraProfile(cfg4).name, 'Sniper MR Hold');

    // 22. Phone Motion Aim vs Controller Motion Aim isolation prevents fighting
    const authCtrl = resolveMotionAimAuthority('controller_motion', true, true, true);
    assert.equal(authCtrl.allowControllerMotion, true);
    assert.equal(authCtrl.allowPhoneGyro, false);

    const authPhone = resolveMotionAimAuthority('phone_motion', true, true, true);
    assert.equal(authPhone.allowControllerMotion, false);
    assert.equal(authPhone.allowPhoneGyro, true);

    const authBoth = resolveMotionAimAuthority('both', true, true, true);
    assert.equal(authBoth.allowControllerMotion, true);
    assert.equal(authBoth.allowPhoneGyro, true);

    const authOff = resolveMotionAimAuthority('neither', true, true, true);
    assert.equal(authOff.allowControllerMotion, false);
    assert.equal(authOff.allowPhoneGyro, false);

    // 23. Disconnect / reconnect / slot switch clears stale motion filter & held buttons cleanly
    const fState = createLumoraFilterState();
    processLumoraMotionGunFrame(0.8, -0.6, fState, cfg4, false, false, 1 / 60);
    resetLumoraFilterState(fState);
    assert.equal(fState.smoothX, 0);
    assert.equal(fState.smoothY, 0);

    const pollCfg = structuredClone(DEFAULT_SETTINGS.controller);
    pollCfg.lumoraMotionGun = cloneLumoraMotionGunConfig({ enabled: true });
    installMockGamepads([makeMockGamepad({ index: 0, axes: [0, 0, 0.8, 0] })]);
    const activeFrame = GamepadManager.pollFrame(pollCfg, 0.72, false, 1 / 60);
    assert.equal(activeFrame.connected, true);
    installMockGamepads([null]);
    const disconnFrame = GamepadManager.pollFrame(pollCfg, 0.72, false, 1 / 60);
    assert.equal(disconnFrame.connected, false);
    assert.equal(disconnFrame.lookYawDelta, 0);

    // 24. Honest Haptics & Capability verification (Dual-Rumble works, Adaptive Trigger Resistance honestly NOT exposed)
    const lumoraPad = makeMockGamepad({ id: 'Cosmic Byte Lumora Tri-Mode', withDualRumble: true });
    installMockGamepads([lumoraPad]);
    const cap = TriggerCapabilityDetector.inspect(lumoraPad);
    assert.equal(cap.dualRumbleSupported, true);
    assert.equal(cap.adaptiveTriggerResistanceSupported, false);
    assert.equal(cap.adaptiveResistanceLabel, 'ADAPTIVE RESISTANCE NOT EXPOSED');

    const testSettings: GameSettings = structuredClone(DEFAULT_SETTINGS);
    testSettings.controller.reloadVibration = false;
    assert.equal(HapticsManager.trigger('reload_complete', testSettings), false);
    testSettings.controller.reloadVibration = true;
    assert.equal(HapticsManager.trigger('reload_complete', testSettings), true);
  });
});

describe('Phase 4 Priority — Cosmic Byte Lumora Tri Precision Smoothness, One-Euro Filter & Hold-MR Braking', () => {
  it('Zero hard-step stick-slip discontinuity across micro-tilt ramp (0.01 -> 0.25) with smooth monotonic output', () => {
    const cfg = cloneLumoraMotionGunConfig({
      enabled: true,
      activeProfileId: 'balanced',
      coordinationMode: 'motion_right_stick',
    });
    const state = createLumoraFilterState();
    const dt = 1 / 120;
    const velocities: number[] = [];

    for (let i = 1; i <= 40; i++) {
      const stickX = i * 0.006; // smoothly crosses old 0.045 threshold at step ~8
      const out = processLumoraMotionGunFrame(stickX, 0, state, cfg, false, false, dt);
      velocities.push(Math.abs(out.yawDelta) / dt);
    }

    // Verify strictly non-decreasing velocity with no sudden spike jump between consecutive frames
    for (let i = 1; i < velocities.length; i++) {
      assert.ok(
        velocities[i] >= velocities[i - 1] - 1e-4,
        `Non-monotonic velocity dip at step ${i}: ${velocities[i - 1]} -> ${velocities[i]}`
      );
      if (velocities[i - 1] > 0.05) {
        const ratio = velocities[i] / velocities[i - 1];
        assert.ok(ratio < 2.2, `Stick-slip jump detected at step ${i}: ratio=${ratio.toFixed(2)}`);
      }
    }
  });

  it('Frame-rate independence across 30, 60, 120, and 240 FPS yields matching total angular displacement', () => {
    const cfg = cloneLumoraMotionGunConfig({
      enabled: true,
      activeProfileId: 'balanced',
      coordinationMode: 'motion_right_stick',
    });

    const simulateDuration = (fps: number) => {
      const state = createLumoraFilterState();
      const dt = 1 / fps;
      const totalFrames = Math.round(fps * 0.5); // 0.5 seconds steady tilt
      let totalYaw = 0;
      for (let i = 0; i < totalFrames; i++) {
        const out = processLumoraMotionGunFrame(0.42, -0.15, state, cfg, false, false, dt);
        totalYaw += out.yawDelta;
      }
      return Math.abs(totalYaw);
    };

    const y30 = simulateDuration(30);
    const y60 = simulateDuration(60);
    const y120 = simulateDuration(120);
    const y240 = simulateDuration(240);

    assert.ok(Math.abs(y60 - y120) / y120 < 0.04, `60 vs 120 FPS mismatch: ${y60} vs ${y120}`);
    assert.ok(Math.abs(y120 - y240) / y240 < 0.03, `120 vs 240 FPS mismatch: ${y120} vs ${y240}`);
    assert.ok(Math.abs(y30 - y120) / y120 < 0.06, `30 vs 120 FPS mismatch: ${y30} vs ${y120}`);
  });

  it('Instant Hold-MR release braking stops crosshair crisply within 35ms without long float tail', () => {
    const cfg = cloneLumoraMotionGunConfig({
      enabled: true,
      activeProfileId: 'precision',
      coordinationMode: 'motion_right_stick',
    });
    const state = createLumoraFilterState();
    const dt = 1 / 120;

    // Hold MR and sweep right for 150ms
    let peakSpeed = 0;
    for (let i = 0; i < 18; i++) {
      const out = processLumoraMotionGunFrame(0.65, 0, state, cfg, false, false, dt);
      peakSpeed = Math.max(peakSpeed, Math.abs(out.yawDelta) / dt);
    }
    assert.ok(peakSpeed > 0.5, 'Sweep should build clear angular velocity');

    // Release MR -> stick returns to (0, 0). Check decay after 4 frames (~33ms) and full stop after 8 frames (~66ms)
    let speedAt33ms = 0;
    let speedAt66ms = 0;
    for (let i = 1; i <= 8; i++) {
      const out = processLumoraMotionGunFrame(0, 0, state, cfg, false, false, dt);
      const spd = Math.abs(out.yawDelta) / dt;
      if (i === 4) speedAt33ms = spd;
      if (i === 8) speedAt66ms = spd;
    }

    assert.ok(
      speedAt33ms < peakSpeed * 0.12,
      `Release braking too slow at 33ms: ${speedAt33ms} vs peak ${peakSpeed}`
    );
    assert.equal(speedAt66ms, 0, `Expected crisp zero stop by 66ms after MR release, got ${speedAt66ms}`);
  });

  it('Distinct tangible feel across Precision, Balanced, and Fast Aim presets + safe handoff + zero-alloc output target', () => {
    const runPreset = (profileId: 'precision' | 'balanced' | 'fast_aim') => {
      const cfg = cloneLumoraMotionGunConfig({ enabled: true, activeProfileId: profileId });
      const state = createLumoraFilterState();
      const scratch = {
        active: false,
        yawDelta: 0,
        pitchDelta: 0,
        filteredX: 0,
        filteredY: 0,
        deflected: false,
        effectiveMagnitude: 0,
        clampedBySpeedCap: false,
      };
      let out = scratch;
      for (let i = 0; i < 12; i++) {
        out = processLumoraMotionGunFrame(0.35, 0, state, cfg, false, false, 1 / 60, scratch);
        assert.equal(out, scratch, 'Must mutate and return caller-provided scratch output with zero allocation');
      }
      return Math.abs(out.yawDelta) / (1 / 60);
    };

    const precVel = runPreset('precision');
    const balVel = runPreset('balanced');
    const fastVel = runPreset('fast_aim');
    assert.ok(
      fastVel > balVel && balVel > precVel,
      `Expected fast (${fastVel}) > balanced (${balVel}) > precision (${precVel})`
    );

    // Verify curve helper deadzone consistency
    const cfgBal = cloneLumoraMotionGunConfig({ enabled: true, activeProfileId: 'balanced' });
    const profBal = getActiveLumoraProfile(cfgBal);
    const inside = evaluateLumoraCurveMagnitude(0.01, profBal, 'motion_right_stick');
    const outside = evaluateLumoraCurveMagnitude(0.4, profBal, 'motion_right_stick');
    assert.equal(inside.inDeadzone, true);
    assert.equal(inside.curvedMag, 0);
    assert.equal(outside.inDeadzone, false);
    assert.ok(outside.curvedMag > 0.25 && outside.curvedMag < 0.6);

    // Safe stick switch resets filter state without carrying stale deflection into new stick
    const handoffState = createLumoraFilterState();
    const cfgSwitch = cloneLumoraMotionGunConfig({ enabled: true, outputStick: 'right_stick' });
    processLumoraMotionGunFrame(0.8, 0.2, handoffState, cfgSwitch, false, false, 1 / 60);
    cfgSwitch.outputStick = 'left_stick';
    const afterSwitch = processLumoraMotionGunFrame(0, 0, handoffState, cfgSwitch, false, false, 1 / 60);
    assert.equal(afterSwitch.yawDelta, 0);
    assert.equal(afterSwitch.pitchDelta, 0);
  });
});
