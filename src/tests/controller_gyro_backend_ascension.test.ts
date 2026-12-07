import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStableControllerKey,
  COSMIC_BYTE_LUMORA_SPEC,
  getControllerButtonGlyph,
  identifyController,
  TriggerCapabilityDetector,
} from '../input/InputManager';
import {
  combineGyroSources,
  computeGyroCalibrationBias,
  isGyroModeActiveForFrame,
  mapDeviceMotionToAimRates,
  processGyroAngularRate,
  resolveGyroOrientation,
  wrapAngleDeltaDeg,
} from '../input/GyroEngine';
import {
  DEFAULT_CONTROLLER_BINDINGS,
  DEFAULT_GYRO_CONFIG,
  remapControllerBindingNoDuplicates,
  type UserConfirmedControllerRecord,
} from '../core/SettingsManager';
import {
  evaluateAuthAdmission,
  evaluateSocketAdmission,
  ServerCapacityGuard,
} from '../../server/CapacityGuard';

describe('Universal Controller Identification & Cosmic Byte Lumora Honesty', () => {
  it('classifies generic Windows Xbox 360 / XInput drivers honestly as Level 3 generic_driver (never fake exact)', () => {
    const xinput = identifyController('Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'standard');
    assert.equal(xinput.identificationConfidence, 'generic_driver');
    assert.equal(xinput.exactModelVerified, false);
    assert.equal(xinput.confidenceBadgeLabel, 'GENERIC DRIVER IDENTITY');
    assert.equal(xinput.family, 'xbox');
    assert.ok(!/lumora/i.test(xinput.displayName));
  });

  it('supports explicit USER-CONFIRMED Cosmic Byte Lumora over a generic XInput driver with dual reported/selected labels', () => {
    const rawId = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)';
    const hwKey = buildStableControllerKey(rawId, 'standard', 17, 4);
    assert.ok(!hwKey.includes('index'), 'Hardware key must never rely on unstable gamepad.index');

    const confirmedMap: Record<string, UserConfirmedControllerRecord> = {
      [hwKey]: {
        modelId: 'cosmic_byte_lumora',
        confirmedAtIso: '2026-11-25T00:00:00.000Z',
        connectionMode: 'wireless_24ghz',
      },
    };

    const id = identifyController(rawId, 'standard', confirmedMap, 17, 4);
    assert.equal(id.family, 'cosmic_byte_lumora');
    assert.equal(id.displayName, 'Cosmic Byte Lumora');
    assert.equal(id.reportedDeviceName, rawId);
    assert.equal(id.modelProfileSource, 'user_confirmed');
    assert.equal(id.confidenceBadgeLabel, 'USER-CONFIRMED MODEL');
    assert.equal(id.exactModelVerified, false);
    assert.equal(id.hasBuiltInGyroHardware, true);
    assert.equal(id.hasMechanicalTriggerLocks, true);
    assert.equal(id.hasElectronicAdaptiveTriggerHardware, false);
  });

  it('recognizes direct Cosmic Byte Lumora string as Level 1 verified_exact and exposes verified Lumora spec', () => {
    const direct = identifyController('Cosmic Byte Lumora Wireless Controller (STANDARD GAMEPAD)', 'standard');
    assert.equal(direct.family, 'cosmic_byte_lumora');
    assert.equal(direct.identificationConfidence, 'verified_exact');
    assert.equal(direct.exactModelVerified, true);
    assert.equal(COSMIC_BYTE_LUMORA_SPEC.hasMechanicalTriggerLocks, true);
    assert.equal(COSMIC_BYTE_LUMORA_SPEC.hasElectronicAdaptiveTriggers, false);
    assert.deepEqual(COSMIC_BYTE_LUMORA_SPEC.rearPaddleLabels, ['ML', 'MR']);
  });

  it('returns Level 4 UNKNOWN GAME CONTROLLER when raw ID is blank/unidentified', () => {
    const unknown = identifyController('', '');
    assert.equal(unknown.identificationConfidence, 'unknown');
    assert.equal(unknown.displayName, 'UNKNOWN GAME CONTROLLER');
    assert.equal(unknown.exactModelVerified, false);
  });

  it('returns distinct authentic button glyphs for DualSense, DualShock 4, Xbox, Nintendo, and Lumora', () => {
    assert.equal(getControllerButtonGlyph('playstation_dualsense', 8), 'Create');
    assert.equal(getControllerButtonGlyph('playstation_dualshock', 8), 'Share');
    assert.equal(getControllerButtonGlyph('xbox', 8), 'View');
    assert.equal(getControllerButtonGlyph('nintendo', 0), 'B');
    assert.equal(getControllerButtonGlyph('nintendo', 1), 'A');
    assert.equal(getControllerButtonGlyph('cosmic_byte_lumora', 6), 'LT (Hall)');
    assert.equal(getControllerButtonGlyph('cosmic_byte_lumora', 9), 'Start');

    const remapped = remapControllerBindingNoDuplicates(DEFAULT_CONTROLLER_BINDINGS, 'fireButton', 5);
    assert.equal(remapped.fireButton, 5);
    assert.equal(remapped.interactButton, 7);
  });
});

describe('Honest 5-Capability Haptics & Trigger Verification Matrix', () => {
  it('strictly separates Dual-Rumble, Trigger-Rumble, Adaptive Resistance, Analog Triggers, and Mechanical Locks', () => {
    TriggerCapabilityDetector.resetTestedFlags();
    const rawId = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)';
    const hwKey = buildStableControllerKey(rawId, 'standard', 17, 4);
    const confirmedMap: Record<string, UserConfirmedControllerRecord> = {
      [hwKey]: {
        modelId: 'cosmic_byte_lumora',
        confirmedAtIso: '2026-11-25T00:00:00.000Z',
        connectionMode: 'wired_usb',
      },
    };

    const mockLumoraPad = {
      id: rawId,
      mapping: 'standard',
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      axes: [0, 0, 0, 0],
      vibrationActuator: {
        effects: ['dual-rumble'],
        playEffect: async () => 'complete',
      },
    } as unknown as Gamepad;

    const report = TriggerCapabilityDetector.inspect(mockLumoraPad, confirmedMap);
    assert.equal(report.dualRumbleSupported, true);
    assert.equal(report.triggerRumbleSupported, false);
    assert.equal(report.adaptiveTriggerResistanceSupported, false);
    assert.equal(report.mechanicalTriggerLocksPresent, true);
    assert.equal(report.adaptiveResistanceLabel, 'ADAPTIVE RESISTANCE NOT EXPOSED');
    assert.equal(report.capabilities.dualRumble.state, 'exposed_untested');
    assert.equal(
      report.capabilities.mechanicalTriggerTravel.state,
      'hardware_advertised_browser_inaccessible'
    );

    // After explicit motor test succeeds, state upgrades to supported_tested
    TriggerCapabilityDetector.markCapabilityTested('dualRumble');
    const afterTest = TriggerCapabilityDetector.inspect(mockLumoraPad, confirmedMap);
    assert.equal(afterTest.capabilities.dualRumble.state, 'supported_tested');
  });
});

describe('Precision GyroEngine Math, Orientation Mapping, Calibration & Priority', () => {
  it('resolves landscape-primary, landscape-secondary, and portrait orientations and mirrors pitch cleanly', () => {
    assert.equal(resolveGyroOrientation('auto', 90), 'landscape_primary');
    assert.equal(resolveGyroOrientation('auto', 270), 'landscape_secondary');
    assert.equal(resolveGyroOrientation('auto', -90), 'landscape_secondary');
    assert.equal(resolveGyroOrientation('auto', 0), 'portrait');

    const leftLandscape = mapDeviceMotionToAimRates(20, 0, 15, 'landscape_primary', 'standard');
    const rightLandscape = mapDeviceMotionToAimRates(20, 0, 15, 'landscape_secondary', 'standard');
    assert.equal(leftLandscape.pitchDegPerSec, 15);
    assert.equal(rightLandscape.pitchDegPerSec, -15);
  });

  it('wraps DeviceOrientation angle deltas across the 0/360 seam without jumps', () => {
    assert.equal(wrapAngleDeltaDeg(2, 358), 4);
    assert.equal(wrapAngleDeltaDeg(358, 2), -4);
  });

  it('suppresses gyro in menus/overlays and enforces ADS-only and Scope-only gating', () => {
    const adsCfg = { ...DEFAULT_GYRO_CONFIG, enabled: true, mode: 'ads_only' as const };
    assert.equal(
      isGyroModeActiveForFrame(adsCfg, { isPlaying: true, isMenuOpen: true, isAds: true, isScoped: true }),
      false
    );
    assert.equal(
      isGyroModeActiveForFrame(adsCfg, { isPlaying: true, isMenuOpen: false, isAds: false, isScoped: false }),
      false
    );
    assert.equal(
      isGyroModeActiveForFrame(adsCfg, { isPlaying: true, isMenuOpen: false, isAds: true, isScoped: false }),
      true
    );

    const scopeCfg = { ...DEFAULT_GYRO_CONFIG, enabled: true, mode: 'scope_only' as const };
    assert.equal(
      isGyroModeActiveForFrame(scopeCfg, { isPlaying: true, isMenuOpen: false, isAds: true, isScoped: false }),
      false
    );
    assert.equal(
      isGyroModeActiveForFrame(scopeCfg, { isPlaying: true, isMenuOpen: false, isAds: true, isScoped: true }),
      true
    );
  });

  it('filters deadzone jitter, clamps extreme spikes, and computes stationary bias & drift warnings', () => {
    const cfg = {
      ...DEFAULT_GYRO_CONFIG,
      enabled: true,
      mode: 'always' as const,
      deadzoneDegPerSec: 2.0,
      noiseFilter: 0.5,
      maxAngularDegPerSec: 300,
    };

    const microJitter = processGyroAngularRate(1.1, -0.8, 0, 0, cfg, false, false, 0.016);
    assert.equal(microJitter.yawRad, 0);
    assert.equal(microJitter.pitchRad, 0);

    const spike = processGyroAngularRate(5000, 0, 0, 0, cfg, false, false, 0.016);
    assert.ok(Math.abs(spike.filteredYawDegPerSec) <= 300.1, 'Spike must clamp to maxAngularDegPerSec');

    const cleanCal = computeGyroCalibrationBias([
      { yawDegPerSec: 0.4, pitchDegPerSec: -0.3 },
      { yawDegPerSec: 0.5, pitchDegPerSec: -0.2 },
      { yawDegPerSec: 0.3, pitchDegPerSec: -0.4 },
    ]);
    assert.equal(cleanCal.driftWarning, false);
    assert.ok(Math.abs(cleanCal.biasYawDegPerSec - 0.4) < 0.05);

    const noisyCal = computeGyroCalibrationBias([
      { yawDegPerSec: 12, pitchDegPerSec: -9 },
      { yawDegPerSec: -14, pitchDegPerSec: 11 },
    ]);
    assert.equal(noisyCal.driftWarning, true);
  });

  it('prevents double-input between controller and phone gyro via explicit source priority', () => {
    const ctrlDelta = { yawRad: 0.1, pitchRad: 0.05 };
    const phoneDelta = { yawRad: 0.2, pitchRad: -0.05 };

    const ctrlFirst = combineGyroSources('controller', true, true, ctrlDelta, phoneDelta);
    assert.equal(ctrlFirst.activeSource, 'controller');
    assert.equal(ctrlFirst.yawRad, 0.1);

    const phoneFirst = combineGyroSources('phone', true, true, ctrlDelta, phoneDelta);
    assert.equal(phoneFirst.activeSource, 'phone');
    assert.equal(phoneFirst.yawRad, 0.2);

    const blended = combineGyroSources('combined_advanced', true, true, ctrlDelta, phoneDelta);
    assert.equal(blended.activeSource, 'combined');
    assert.ok(blended.yawRad > 0.1 && blended.yawRad < 0.2);
  });
});

describe('Backend 100K-Readiness Capacity Guard & Overload Protection', () => {
  it('enforces socket capacity limits and event-loop lag circuit breaker cleanly', () => {
    assert.equal(evaluateSocketAdmission(100, 2000, 12, 85).allowed, true);
    const full = evaluateSocketAdmission(2000, 2000, 12, 85);
    assert.equal(full.allowed, false);
    assert.equal(full.reason, 'CAPACITY_REACHED');

    const lag = evaluateSocketAdmission(200, 2000, 260, 85);
    assert.equal(lag.allowed, false);
    assert.equal(lag.reason, 'EVENT_LOOP_OVERLOAD');

    assert.equal(evaluateAuthAdmission(249, 250).allowed, true);
    assert.equal(evaluateAuthAdmission(250, 250).allowed, false);
  });

  it('tracks live acquire/release counts and reports honest single-node architecture status', () => {
    const guard = new ServerCapacityGuard({ maxConcurrentSockets: 50, maxInflightAuth: 10 });
    assert.equal(guard.tryAcquireSocket().allowed, true);
    assert.equal(guard.tryAcquireAuthSlot().allowed, true);
    const mid = guard.getHealthMetrics(false);
    assert.equal(mid.activeSockets, 1);
    assert.equal(mid.inflightAuth, 1);
    assert.ok(mid.scaleReadinessNote.length > 10);
    guard.releaseSocket();
    guard.releaseAuthSlot();
    const after = guard.getHealthMetrics(false);
    assert.equal(after.activeSockets, 0);
    assert.equal(after.inflightAuth, 0);
  });
});
