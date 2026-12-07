/**
 * OPERATION ZERO — PHASE 3: COSMIC BYTE LUMORA TRI MOTION GUN MODE ENGINE
 *
 * Pure, deterministic, allocation-free motion-aim processing for controllers whose
 * onboard software maps their 6-axis gyro to Right Stick (recommended) or Left Stick
 * (such as the Cosmic Byte Lumora Tri in XInput / 2.4GHz / Wired USB / Bluetooth modes).
 *
 * STRICT TECHNICAL HONESTY:
 * - Standard browser Gamepad API reads the controller's mapped stick axes.
 * - We NEVER pretend to read direct raw controller IMU packets over standard Gamepad API.
 * - We NEVER request mobile DeviceMotionEvent permission for an external controller.
 * - We explicitly track 5 honest readiness stages:
 *     1. Controller Detected
 *     2. Controller Identity Reported / Confirmed
 *     3. Mapped Stick Axis Responding (verified by live tilt test)
 *     4. Calibration Completed
 *     5. Motion Gun Mode Active
 */

export type MotionOutputStick = 'right_stick' | 'left_stick';

export type MotionCoordinationMode =
  | 'standard_right_stick'
  | 'motion_right_stick'
  | 'motion_plus_physical_stick'
  | 'motion_only';

export type MotionResponseCurve =
  | 'linear'
  | 'smooth'
  | 'precision'
  | 'aggressive'
  | 'custom';

export type MotionAimSourceMode =
  | 'controller_motion'
  | 'phone_motion'
  | 'both'
  | 'neither';

export type LumoraProfileId = 'precision' | 'balanced' | 'fast_aim' | 'custom';

export interface LumoraCalibrationData {
  calibrated: boolean;
  neutralX: number;
  neutralY: number;
  measuredDrift: number;
  recommendedInnerDeadzone: number;
  /** True ONLY when the live guided movement test observed real stick axis deflection */
  axisMotionVerified: boolean;
  verifiedAxisPeak: number;
  calibratedAtIso: string;
}

export interface LumoraTuningProfile {
  id: LumoraProfileId;
  name: string;
  overallSensitivity: number; // 0.25 .. 3.0
  horizontalSensitivity: number; // 0.25 .. 2.5
  verticalSensitivity: number; // 0.25 .. 2.5
  fineAimSensitivity: number; // 0.25 .. 1.6 (micro-movement scaling in inner precision zone)
  adsSensitivity: number; // 0.2 .. 1.6
  innerDeadzone: number; // 0.005 .. 0.30
  outerDeadzone: number; // 0.72 .. 1.0
  antiDrift: number; // 0.0 .. 0.12 extra micro-drift suppression floor
  smoothing: number; // 0.0 .. 0.85 frame-time-independent exponential smoothing
  responseCurve: MotionResponseCurve;
  customCurveExponent: number; // 0.7 .. 3.0 when responseCurve === 'custom'
  maxInputSpeed: number; // rad/s clamp (1.5 .. 9.0)
  inputFiltering: number; // 0.0 .. 1.0 micro-jitter spike attenuation
  invertHorizontal: boolean;
  invertVertical: boolean;
}

export interface LumoraMotionGunConfig {
  enabled: boolean;
  outputStick: MotionOutputStick;
  coordinationMode: MotionCoordinationMode;
  activeProfileId: LumoraProfileId;
  profiles: Record<LumoraProfileId, LumoraTuningProfile>;
  calibration: LumoraCalibrationData;
  /** Explicit separation between Controller Motion Aim and Phone DeviceMotion Aim */
  motionAimSourceMode: MotionAimSourceMode;
}

export const DEFAULT_LUMORA_CALIBRATION: LumoraCalibrationData = {
  calibrated: false,
  neutralX: 0,
  neutralY: 0,
  measuredDrift: 0,
  recommendedInnerDeadzone: 0.022,
  axisMotionVerified: false,
  verifiedAxisPeak: 0,
  calibratedAtIso: '',
};

export const DEFAULT_LUMORA_PROFILES: Record<LumoraProfileId, LumoraTuningProfile> = {
  precision: {
    id: 'precision',
    name: 'Profile 1 — Precision',
    overallSensitivity: 0.88,
    horizontalSensitivity: 0.94,
    verticalSensitivity: 0.8,
    fineAimSensitivity: 0.72,
    adsSensitivity: 0.64,
    innerDeadzone: 0.022,
    outerDeadzone: 0.96,
    antiDrift: 0.008,
    smoothing: 0.3,
    responseCurve: 'precision',
    customCurveExponent: 1.75,
    maxInputSpeed: 4.8,
    inputFiltering: 0.32,
    invertHorizontal: false,
    invertVertical: false,
  },
  balanced: {
    id: 'balanced',
    name: 'Profile 2 — Balanced',
    overallSensitivity: 1.15,
    horizontalSensitivity: 1.05,
    verticalSensitivity: 0.92,
    fineAimSensitivity: 0.84,
    adsSensitivity: 0.74,
    innerDeadzone: 0.02,
    outerDeadzone: 0.96,
    antiDrift: 0.006,
    smoothing: 0.18,
    responseCurve: 'smooth',
    customCurveExponent: 1.45,
    maxInputSpeed: 6.4,
    inputFiltering: 0.2,
    invertHorizontal: false,
    invertVertical: false,
  },
  fast_aim: {
    id: 'fast_aim',
    name: 'Profile 3 — Fast Aim',
    overallSensitivity: 1.55,
    horizontalSensitivity: 1.22,
    verticalSensitivity: 1.06,
    fineAimSensitivity: 0.94,
    adsSensitivity: 0.84,
    innerDeadzone: 0.016,
    outerDeadzone: 0.95,
    antiDrift: 0.005,
    smoothing: 0.1,
    responseCurve: 'aggressive',
    customCurveExponent: 1.2,
    maxInputSpeed: 8.2,
    inputFiltering: 0.12,
    invertHorizontal: false,
    invertVertical: false,
  },
  custom: {
    id: 'custom',
    name: 'Profile 4 — Custom',
    overallSensitivity: 1.15,
    horizontalSensitivity: 1.05,
    verticalSensitivity: 0.92,
    fineAimSensitivity: 0.84,
    adsSensitivity: 0.74,
    innerDeadzone: 0.02,
    outerDeadzone: 0.96,
    antiDrift: 0.006,
    smoothing: 0.18,
    responseCurve: 'custom',
    customCurveExponent: 1.5,
    maxInputSpeed: 6.4,
    inputFiltering: 0.2,
    invertHorizontal: false,
    invertVertical: false,
  },
};

export const DEFAULT_LUMORA_MOTION_GUN_CONFIG: LumoraMotionGunConfig = {
  enabled: false,
  outputStick: 'right_stick',
  coordinationMode: 'motion_right_stick',
  activeProfileId: 'balanced',
  profiles: {
    precision: { ...DEFAULT_LUMORA_PROFILES.precision },
    balanced: { ...DEFAULT_LUMORA_PROFILES.balanced },
    fast_aim: { ...DEFAULT_LUMORA_PROFILES.fast_aim },
    custom: { ...DEFAULT_LUMORA_PROFILES.custom },
  },
  calibration: { ...DEFAULT_LUMORA_CALIBRATION },
  motionAimSourceMode: 'controller_motion',
};

export function cloneLumoraMotionGunConfig(
  src?: Partial<LumoraMotionGunConfig> | null
): LumoraMotionGunConfig {
  const base = DEFAULT_LUMORA_MOTION_GUN_CONFIG;
  const profiles: Record<LumoraProfileId, LumoraTuningProfile> = {
    precision: { ...base.profiles.precision, ...(src?.profiles?.precision || {}), id: 'precision' },
    balanced: { ...base.profiles.balanced, ...(src?.profiles?.balanced || {}), id: 'balanced' },
    fast_aim: { ...base.profiles.fast_aim, ...(src?.profiles?.fast_aim || {}), id: 'fast_aim' },
    custom: { ...base.profiles.custom, ...(src?.profiles?.custom || {}), id: 'custom' },
  };
  return {
    enabled: Boolean(src?.enabled),
    outputStick: src?.outputStick === 'left_stick' ? 'left_stick' : 'right_stick',
    coordinationMode:
      src?.coordinationMode === 'standard_right_stick' ||
      src?.coordinationMode === 'motion_right_stick' ||
      src?.coordinationMode === 'motion_plus_physical_stick' ||
      src?.coordinationMode === 'motion_only'
        ? src.coordinationMode
        : base.coordinationMode,
    activeProfileId:
      src?.activeProfileId === 'precision' ||
      src?.activeProfileId === 'balanced' ||
      src?.activeProfileId === 'fast_aim' ||
      src?.activeProfileId === 'custom'
        ? src.activeProfileId
        : base.activeProfileId,
    profiles,
    calibration: {
      ...DEFAULT_LUMORA_CALIBRATION,
      ...(src?.calibration || {}),
    },
    motionAimSourceMode:
      src?.motionAimSourceMode === 'controller_motion' ||
      src?.motionAimSourceMode === 'phone_motion' ||
      src?.motionAimSourceMode === 'both' ||
      src?.motionAimSourceMode === 'neither'
        ? src.motionAimSourceMode
        : base.motionAimSourceMode,
  };
}

export function getActiveLumoraProfile(cfg: LumoraMotionGunConfig): LumoraTuningProfile {
  return cfg.profiles?.[cfg.activeProfileId] || cfg.profiles?.balanced || DEFAULT_LUMORA_PROFILES.balanced;
}

export interface LumoraFilterState {
  smoothX: number;
  smoothY: number;
  velX: number;
  velY: number;
  prevRawX: number;
  prevRawY: number;
  lastProfileId: LumoraProfileId | '';
  lastOutputStick: MotionOutputStick | '';
  releaseBraking: boolean;
  initialized: boolean;
}

export function createLumoraFilterState(): LumoraFilterState {
  return {
    smoothX: 0,
    smoothY: 0,
    velX: 0,
    velY: 0,
    prevRawX: 0,
    prevRawY: 0,
    lastProfileId: '',
    lastOutputStick: '',
    releaseBraking: false,
    initialized: false,
  };
}

export function resetLumoraFilterState(state: LumoraFilterState): void {
  state.smoothX = 0;
  state.smoothY = 0;
  state.velX = 0;
  state.velY = 0;
  state.prevRawX = 0;
  state.prevRawY = 0;
  state.releaseBraking = false;
  state.initialized = false;
}

/**
 * Computes One-Euro smoothing coefficient alpha for cutoff frequency fc (Hz) and step dt (s).
 * Strictly frame-rate-independent across 30/60/90/120/144/240 FPS.
 */
function oneEuroAlpha(cutoffHz: number, dt: number): number {
  const safeCutoff = Math.max(0.5, cutoffHz);
  const tau = 1 / (2 * Math.PI * safeCutoff);
  return 1 / (1 + tau / dt);
}

export function applyMotionResponseCurve(
  normalizedMag: number,
  curve: MotionResponseCurve,
  customExponent = 1.5
): number {
  const m = Math.max(0, Math.min(1, Number.isFinite(normalizedMag) ? normalizedMag : 0));
  if (m <= 0) return 0;
  switch (curve) {
    case 'linear':
      return m;
    case 'smooth':
      // Smooth continuous acceleration: responsive micro-aim near center without crushing subtle wrist tilts
      return m * 0.42 + Math.pow(m, 1.45) * 0.58;
    case 'precision':
      // Controlled fine-aim curve with clear inner tracking precision and clean mid-range ramp
      return Math.pow(m, 1.72);
    case 'aggressive':
      // Quick initial pickup for fast close-quarters flicks
      return Math.pow(m, 0.78);
    case 'custom': {
      const exp = Math.max(0.65, Math.min(3.2, Number.isFinite(customExponent) ? customExponent : 1.5));
      return Math.pow(m, exp);
    }
    default:
      return m;
  }
}

/**
 * Evaluates effective curved response (0..1) for a given raw stick deflection magnitude (0..1),
 * used by both runtime processing and the Live SVG Response Curve Visualizer in Settings.
 */
export function evaluateLumoraCurveMagnitude(
  rawMag: number,
  profile: LumoraTuningProfile,
  coordinationMode: MotionCoordinationMode = 'motion_right_stick'
): {
  inDeadzone: boolean;
  normMag: number;
  curvedMag: number;
  effectiveInnerDz: number;
  effectiveOuterDz: number;
} {
  const modeDriftBonus = coordinationMode === 'motion_only' ? 0.005 : 0;
  const effectiveInnerDz = Math.max(
    0.005,
    Math.min(0.45, profile.innerDeadzone + profile.antiDrift + modeDriftBonus)
  );
  const effectiveOuterDz = Math.max(effectiveInnerDz + 0.1, Math.min(1.0, profile.outerDeadzone));
  const safeMag = Math.max(0, Number.isFinite(rawMag) ? rawMag : 0);

  if (safeMag <= effectiveInnerDz) {
    return {
      inDeadzone: true,
      normMag: 0,
      curvedMag: 0,
      effectiveInnerDz,
      effectiveOuterDz,
    };
  }

  const normMag = Math.max(
    0,
    Math.min(1, (safeMag - effectiveInnerDz) / (effectiveOuterDz - effectiveInnerDz))
  );

  let curvedMag = 0;
  if (coordinationMode === 'motion_plus_physical_stick') {
    // Dual-zone blend: inner 45% fine motion zone, outer 45..100% smooth transition to full turn speed
    const fineZoneT = Math.min(1, normMag / 0.45);
    const outerZoneT = Math.max(0, (normMag - 0.45) / 0.55);
    const innerCurved =
      applyMotionResponseCurve(fineZoneT, profile.responseCurve, profile.customCurveExponent) *
      0.45 *
      profile.fineAimSensitivity;
    const outerCurved = Math.pow(outerZoneT, 1.32) * 0.68;
    curvedMag = Math.min(1.12, innerCurved + outerCurved);
  } else if (coordinationMode === 'motion_only') {
    const baseCurve = applyMotionResponseCurve(
      normMag,
      profile.responseCurve === 'aggressive' ? 'smooth' : profile.responseCurve,
      profile.customCurveExponent
    );
    const fineT = Math.max(0, Math.min(1, normMag / 0.5));
    const fineBlend = profile.fineAimSensitivity + (1.0 - profile.fineAimSensitivity) * fineT;
    curvedMag = baseCurve * fineBlend;
  } else {
    // 'motion_right_stick' (recommended): unified calibrated Motion Gun stream
    const baseCurve = applyMotionResponseCurve(
      normMag,
      profile.responseCurve,
      profile.customCurveExponent
    );
    // Smooth linear blend from fineAimSensitivity at micro tilts (0..0.38) up to 1.0 full authority
    const fineT = Math.max(0, Math.min(1, normMag / 0.38));
    const fineMult = profile.fineAimSensitivity + (1.0 - profile.fineAimSensitivity) * fineT;
    curvedMag = baseCurve * fineMult;
  }

  return {
    inDeadzone: false,
    normMag,
    curvedMag,
    effectiveInnerDz,
    effectiveOuterDz,
  };
}

export interface LumoraMotionFrameOutput {
  active: boolean;
  yawDelta: number;
  pitchDelta: number;
  filteredX: number;
  filteredY: number;
  deflected: boolean;
  effectiveMagnitude: number;
  clampedBySpeedCap: boolean;
}

/**
 * Pure, frame-time-independent Cosmic Byte Lumora Motion Gun aim processor.
 *
 * Phase 4 Precision Smoothness Architecture:
 * - Single unified One-Euro Adaptive Velocity Filter (no stacked filters, no hard-step stick-slip at 0.045).
 *   * Near rest / micro-tremor: low cutoff suppresses hand tremor & stick quantization jitter smoothly.
 *   * Deliberate tilts & flicks: velocity-proportional cutoff opens cleanly for crisp, low-latency tracking.
 * - Instant Hold-MR Release Braking: when raw input returns inside calibrated deadzone (releasing Hold MR),
 *   applies high-authority braking and clean zero snap so the crosshair stops crisply without tail float.
 * - Zero-allocation optional output target (`out`) for hot 120–240 Hz camera loops.
 */
export function processLumoraMotionGunFrame(
  rawStickX: number,
  rawStickY: number,
  filterState: LumoraFilterState,
  config: LumoraMotionGunConfig,
  isAds: boolean,
  isScoped: boolean,
  dtSec: number,
  out?: LumoraMotionFrameOutput
): LumoraMotionFrameOutput {
  const result: LumoraMotionFrameOutput = out ?? {
    active: false,
    yawDelta: 0,
    pitchDelta: 0,
    filteredX: 0,
    filteredY: 0,
    deflected: false,
    effectiveMagnitude: 0,
    clampedBySpeedCap: false,
  };

  const dt = Math.max(0.001, Math.min(0.1, Number.isFinite(dtSec) ? dtSec : 1 / 60));

  if (!config || !config.enabled || config.coordinationMode === 'standard_right_stick') {
    resetLumoraFilterState(filterState);
    result.active = false;
    result.yawDelta = 0;
    result.pitchDelta = 0;
    result.filteredX = 0;
    result.filteredY = 0;
    result.deflected = false;
    result.effectiveMagnitude = 0;
    result.clampedBySpeedCap = false;
    return result;
  }

  // Safe handoff when switching output stick or tuning profile mid-session (prevents sudden aim jump)
  if (filterState.lastOutputStick && filterState.lastOutputStick !== config.outputStick) {
    resetLumoraFilterState(filterState);
  } else if (filterState.lastProfileId && filterState.lastProfileId !== config.activeProfileId) {
    filterState.velX = 0;
    filterState.velY = 0;
  }
  filterState.lastOutputStick = config.outputStick;
  filterState.lastProfileId = config.activeProfileId;

  const profile = getActiveLumoraProfile(config);
  const cal = config.calibration || DEFAULT_LUMORA_CALIBRATION;

  // 1. Subtract calibrated neutral offset cleanly (no aim jump when calibrated)
  const centeredX = (Number.isFinite(rawStickX) ? rawStickX : 0) - (cal.calibrated ? cal.neutralX : 0);
  const centeredY = (Number.isFinite(rawStickY) ? rawStickY : 0) - (cal.calibrated ? cal.neutralY : 0);

  // 2. Radial calibrated inner deadzone + anti-drift floor + monotonic curve shaping
  const rawMag = Math.hypot(centeredX, centeredY);
  const curveEval = evaluateLumoraCurveMagnitude(rawMag, profile, config.coordinationMode);

  let targetX = 0;
  let targetY = 0;
  if (!curveEval.inDeadzone && rawMag > 1e-6) {
    const invMag = curveEval.curvedMag / rawMag;
    targetX = centeredX * invMag;
    targetY = centeredY * invMag;
  }

  // 3. Single Unified Adaptive One-Euro Velocity Filter + Instant Hold-MR Release Braking
  const smoothAmt = Math.max(0, Math.min(0.88, profile.smoothing));
  const filterAmt = Math.max(0, Math.min(1.0, profile.inputFiltering));

  if (!filterState.initialized || (smoothAmt <= 0.001 && filterAmt <= 0.001)) {
    filterState.smoothX = targetX;
    filterState.smoothY = targetY;
    filterState.velX = 0;
    filterState.velY = 0;
    filterState.prevRawX = targetX;
    filterState.prevRawY = targetY;
    filterState.releaseBraking = false;
    filterState.initialized = true;
  } else {
    // Estimate angular input velocity (units/sec) with frame-rate-independent derivative low-pass
    const rawVelX = (targetX - filterState.prevRawX) / dt;
    const rawVelY = (targetY - filterState.prevRawY) / dt;
    filterState.prevRawX = targetX;
    filterState.prevRawY = targetY;

    // Higher inputFiltering lowers derivative cutoff slightly for calmer velocity tracking
    const derivCutoffHz = 18 - filterAmt * 10; // 18 Hz .. 8 Hz
    const alphaD = oneEuroAlpha(derivCutoffHz, dt);
    filterState.velX += (rawVelX - filterState.velX) * alphaD;
    filterState.velY += (rawVelY - filterState.velY) * alphaD;

    const targetMag = Math.hypot(targetX, targetY);
    const prevSmoothMag = Math.hypot(filterState.smoothX, filterState.smoothY);

    if (targetMag === 0) {
      // Instant Hold-MR Release Braking: stop crisply when stick returns to neutral (zero crosshair float)
      filterState.releaseBraking = true;
      const brakeCutoffHz = 28 + (1 - smoothAmt) * 24; // rapid clean deceleration (~8-14ms settle)
      const alphaBrake = oneEuroAlpha(brakeCutoffHz, dt);
      filterState.smoothX += (0 - filterState.smoothX) * alphaBrake;
      filterState.smoothY += (0 - filterState.smoothY) * alphaBrake;
      filterState.velX *= 1 - alphaBrake;
      filterState.velY *= 1 - alphaBrake;
      if (Math.hypot(filterState.smoothX, filterState.smoothY) < 0.0035) {
        filterState.smoothX = 0;
        filterState.smoothY = 0;
        filterState.velX = 0;
        filterState.velY = 0;
        filterState.releaseBraking = false;
      }
    } else {
      filterState.releaseBraking = false;
      const speedMag = Math.hypot(filterState.velX, filterState.velY);
      // Base tremor suppression cutoff (minCutoff): smoothAmt=0 -> 26 Hz, 0.18 -> 15.8 Hz, 0.30 -> 11.4 Hz, 0.85 -> 2.8 Hz
      const minCutoffHz = 2.4 + 23.6 * Math.pow(1 - smoothAmt, 1.85);
      // Velocity-proportional responsiveness (beta): lets deliberate sweeps & flicks bypass lag smoothly
      const beta = 2.6 + (1 - filterAmt) * 3.8;
      // Extra deceleration boost when returning sharply toward target to keep stops crisp
      const decelBoostHz = targetMag < prevSmoothMag * 0.6 ? 12.0 : 0.0;
      const adaptiveCutoffHz = minCutoffHz + beta * speedMag + decelBoostHz;
      const alpha = oneEuroAlpha(adaptiveCutoffHz, dt);
      filterState.smoothX += (targetX - filterState.smoothX) * alpha;
      filterState.smoothY += (targetY - filterState.smoothY) * alpha;
    }
  }

  // 4. Convert normalized filtered output to angular camera velocity (rad/s) + speed clamp
  const adsMult = isScoped
    ? profile.adsSensitivity * 0.68
    : isAds
    ? profile.adsSensitivity
    : 1.0;

  const baseRateRadPerSec = 2.95 * profile.overallSensitivity * adsMult;
  const hSign = profile.invertHorizontal ? 1 : -1; // standard right (+X) turns yaw negative (right)
  const vSign = profile.invertVertical ? 1 : -1; // standard stick up (-Y) pitches up (+)

  let yawVel = filterState.smoothX * baseRateRadPerSec * profile.horizontalSensitivity * hSign;
  let pitchVel = filterState.smoothY * baseRateRadPerSec * profile.verticalSensitivity * vSign;

  const speedCap = Math.max(1.2, Math.min(12.0, profile.maxInputSpeed));
  const angSpeed = Math.hypot(yawVel, pitchVel);
  let clampedBySpeedCap = false;
  if (angSpeed > speedCap && angSpeed > 1e-6) {
    const scale = speedCap / angSpeed;
    yawVel *= scale;
    pitchVel *= scale;
    clampedBySpeedCap = true;
  }

  const yawDelta = yawVel * dt || 0;
  const pitchDelta = pitchVel * dt || 0;
  const effMag = Math.hypot(filterState.smoothX, filterState.smoothY);

  result.active = true;
  result.yawDelta = yawDelta;
  result.pitchDelta = pitchDelta;
  result.filteredX = filterState.smoothX;
  result.filteredY = filterState.smoothY;
  result.deflected = effMag > 0.002;
  result.effectiveMagnitude = effMag;
  result.clampedBySpeedCap = clampedBySpeedCap;
  return result;
}

export interface LumoraCalibrationAnalysis {
  ok: boolean;
  reason: string;
  neutralX: number;
  neutralY: number;
  measuredDrift: number;
  maxDeviation: number;
  recommendedInnerDeadzone: number;
}

/**
 * Analyzes neutral resting stick samples for Lumora Motion Gun calibration.
 * Strictly rejects calibration if the player is moving the stick/controller or pressing fire/buttons.
 */
export function analyzeLumoraCalibrationSamples(
  samples: Array<{ x: number; y: number }>,
  options?: { activeInputDetected?: boolean }
): LumoraCalibrationAnalysis {
  if (options?.activeInputDetected) {
    return {
      ok: false,
      reason: 'Calibration paused: release fire/aim buttons and hold controller completely steady.',
      neutralX: 0,
      neutralY: 0,
      measuredDrift: 0,
      maxDeviation: 1,
      recommendedInnerDeadzone: 0.04,
    };
  }
  if (!samples || samples.length < 10) {
    return {
      ok: false,
      reason: 'Not enough neutral samples captured yet. Hold controller still for 1 second.',
      neutralX: 0,
      neutralY: 0,
      measuredDrift: 0,
      maxDeviation: 0,
      recommendedInnerDeadzone: 0.04,
    };
  }

  let sumX = 0;
  let sumY = 0;
  for (const s of samples) {
    sumX += Number.isFinite(s.x) ? s.x : 0;
    sumY += Number.isFinite(s.y) ? s.y : 0;
  }
  const neutralX = sumX / samples.length;
  const neutralY = sumY / samples.length;

  // Reject if stick is visibly pushed far off-center during neutral capture
  const centerOffset = Math.hypot(neutralX, neutralY);
  if (centerOffset > 0.35) {
    return {
      ok: false,
      reason: `Stick/motion offset too large (${centerOffset.toFixed(2)}). Release thumbstick and hold neutral.`,
      neutralX: 0,
      neutralY: 0,
      measuredDrift: centerOffset,
      maxDeviation: centerOffset,
      recommendedInnerDeadzone: 0.05,
    };
  }

  let maxDev = 0;
  let sumDev = 0;
  for (const s of samples) {
    const dev = Math.hypot((s.x || 0) - neutralX, (s.y || 0) - neutralY);
    if (dev > maxDev) maxDev = dev;
    sumDev += dev;
  }
  const avgJitter = sumDev / samples.length;

  // Reject if controller is actively being moved during neutral sampling
  if (maxDev > 0.16) {
    return {
      ok: false,
      reason: `Movement detected during neutral sampling (spread ${maxDev.toFixed(2)}). Hold steady and retry.`,
      neutralX: 0,
      neutralY: 0,
      measuredDrift: maxDev,
      maxDeviation: maxDev,
      recommendedInnerDeadzone: 0.05,
    };
  }

  const measuredDrift = Math.round(Math.max(centerOffset, maxDev) * 10000) / 10000;
  const recommendedInnerDeadzone =
    Math.round(Math.max(0.02, Math.min(0.16, maxDev + avgJitter * 0.6 + 0.018)) * 1000) / 1000;

  return {
    ok: true,
    reason: `Neutral center locked (${neutralX.toFixed(3)}, ${neutralY.toFixed(3)}) · Drift ${measuredDrift.toFixed(3)} · Recommended deadzone ${(recommendedInnerDeadzone * 100).toFixed(1)}%.`,
    neutralX: Math.round(neutralX * 10000) / 10000,
    neutralY: Math.round(neutralY * 10000) / 10000,
    measuredDrift,
    maxDeviation: Math.round(maxDev * 10000) / 10000,
    recommendedInnerDeadzone,
  };
}

export interface MappedMotionResponseResult {
  verified: boolean;
  peakDeflection: number;
  axisXRange: number;
  axisYRange: number;
  message: string;
}

/**
 * Verifies during the guided movement test that tilting/rotating the Lumora controller
 * genuinely deflects the mapped stick axes beyond resting drift.
 */
export function detectMappedMotionResponse(
  neutralX: number,
  neutralY: number,
  samples: Array<{ x: number; y: number }>,
  measuredDrift = 0
): MappedMotionResponseResult {
  if (!samples || samples.length === 0) {
    return {
      verified: false,
      peakDeflection: 0,
      axisXRange: 0,
      axisYRange: 0,
      message: 'Tilt or rotate the controller while holding your Lumora Motion button (MR) to verify live stick response.',
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let peakDeflection = 0;

  for (const s of samples) {
    const dx = (s.x || 0) - neutralX;
    const dy = (s.y || 0) - neutralY;
    if (dx < minX) minX = dx;
    if (dx > maxX) maxX = dx;
    if (dy < minY) minY = dy;
    if (dy > maxY) maxY = dy;
    const mag = Math.hypot(dx, dy);
    if (mag > peakDeflection) peakDeflection = mag;
  }

  const axisXRange = Math.max(0, maxX - minX);
  const axisYRange = Math.max(0, maxY - minY);
  const requiredThreshold = Math.max(0.14, measuredDrift + 0.08);
  const verified = peakDeflection >= requiredThreshold;

  return {
    verified,
    peakDeflection: Math.round(peakDeflection * 1000) / 1000,
    axisXRange: Math.round(axisXRange * 1000) / 1000,
    axisYRange: Math.round(axisYRange * 1000) / 1000,
    message: verified
      ? `Mapped stick response confirmed (peak ${(peakDeflection * 100).toFixed(0)}%, X span ${(axisXRange * 100).toFixed(0)}%, Y span ${(axisYRange * 100).toFixed(0)}%).`
      : `Awaiting mapped stick movement (peak ${(peakDeflection * 100).toFixed(0)}% < ${(requiredThreshold * 100).toFixed(0)}% threshold). Hold Lumora MR / enable Motion in Lumora software and tilt.`,
  };
}

export interface MotionAimAuthorityResolution {
  allowControllerMotion: boolean;
  allowPhoneGyro: boolean;
  activeLabel: string;
}

/**
 * Guarantees Controller Motion Gun Mode and Mobile Phone DeviceMotion Aim never fight each other.
 */
export function resolveMotionAimAuthority(
  sourceMode: MotionAimSourceMode,
  controllerMotionEnabled: boolean,
  controllerConnected: boolean,
  phoneGyroEnabled: boolean
): MotionAimAuthorityResolution {
  switch (sourceMode) {
    case 'neither':
      return {
        allowControllerMotion: false,
        allowPhoneGyro: false,
        activeLabel: 'All Motion Aim Disabled (Standard Stick / Touch / Mouse)',
      };
    case 'phone_motion':
      return {
        allowControllerMotion: false,
        allowPhoneGyro: phoneGyroEnabled,
        activeLabel: phoneGyroEnabled
          ? 'Phone Motion Aim Active (Controller Motion Isolated)'
          : 'Phone Motion Selected (Enable Phone Gyro Below)',
      };
    case 'both':
      return {
        allowControllerMotion: controllerMotionEnabled && controllerConnected,
        allowPhoneGyro: phoneGyroEnabled,
        activeLabel: 'Dual Motion Active (Deliberate Combined Mode)',
      };
    case 'controller_motion':
    default: {
      const ctrlActive = controllerMotionEnabled && controllerConnected;
      return {
        allowControllerMotion: ctrlActive,
        // Never allow Phone Gyro to fight active Controller Motion Aim
        allowPhoneGyro: !ctrlActive && phoneGyroEnabled && !controllerMotionEnabled,
        activeLabel: ctrlActive
          ? 'Controller Motion Gun Mode Active (Phone Motion Isolated)'
          : controllerMotionEnabled
          ? 'Controller Motion Ready (Connect Controller)'
          : 'Standard Aiming (Motion Gun Mode Off)',
      };
    }
  }
}

export interface LumoraHonestStatusSteps {
  controllerDetected: boolean;
  identityConfirmed: boolean;
  mappedStickResponding: boolean;
  calibrationCompleted: boolean;
  motionGunActive: boolean;
  summaryLabel: string;
}

/**
 * Honest 5-stage readiness model. NEVER fakes "Gyro Connected" merely because a controller is plugged in.
 */
export function getLumoraHonestStatusSteps(params: {
  controllerConnected: boolean;
  identityLabel?: string;
  isLumoraIdentity: boolean;
  liveAxisDeflected: boolean;
  config: LumoraMotionGunConfig;
}): LumoraHonestStatusSteps {
  const controllerDetected = params.controllerConnected;
  const identityConfirmed = controllerDetected && params.isLumoraIdentity;
  const mappedStickResponding =
    controllerDetected &&
    (params.config.calibration.axisMotionVerified || params.liveAxisDeflected);
  const calibrationCompleted = Boolean(params.config.calibration.calibrated);
  const motionGunActive =
    controllerDetected &&
    params.config.enabled &&
    params.config.coordinationMode !== 'standard_right_stick' &&
    params.config.motionAimSourceMode !== 'phone_motion' &&
    params.config.motionAimSourceMode !== 'neither';

  const summaryLabel = !controllerDetected
    ? 'No Controller Connected'
    : !params.config.enabled || params.config.coordinationMode === 'standard_right_stick'
    ? 'Controller Connected · Standard Stick Mode'
    : !calibrationCompleted
    ? 'Motion Gun Enabled · Calibration Recommended'
    : !mappedStickResponding
    ? 'Calibrated · Run Tilt Test to Confirm Mapped Stick'
    : 'Motion Gun Active (Calibrated Mapped-Stick Channel)';

  return {
    controllerDetected,
    identityConfirmed,
    mappedStickResponding,
    calibrationCompleted,
    motionGunActive,
    summaryLabel,
  };
}
