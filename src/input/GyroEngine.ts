import {
  DEFAULT_GYRO_CONFIG,
  type GyroConfig,
  type GyroMode,
  type GyroOrientationMode,
  type GyroSourcePriority,
  type StickResponseCurve,
} from '../core/SettingsManager';

export type GyroPermissionState =
  | 'not_required'
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported'
  | 'insecure_context';

export type GyroHonestStatusLabel =
  | 'ACTIVE (LIVE)'
  | 'CONFIGURED (NO LIVE SIGNAL)'
  | 'HTTPS REQUIRED (INSECURE HTTP)'
  | 'PERMISSION REQUIRED'
  | 'PERMISSION DENIED'
  | 'UNSUPPORTED'
  | 'OFF';

export interface ControllerGyroStatus {
  hardwareIdentified: boolean;
  hardwareLabel: string;
  dataAccessible: boolean;
  calibrated: boolean;
  active: boolean;
  sourceProtocol: 'none' | 'webhid_motion' | 'gamepad_pose';
  limitationReason: string;
}

export interface PhoneGyroStatus {
  sensorAvailable: boolean;
  secureContext: boolean;
  preferredApi: 'devicemotion' | 'deviceorientation' | 'none';
  permissionState: GyroPermissionState;
  statusLabel: GyroHonestStatusLabel;
  dataAccessible: boolean;
  calibrated: boolean;
  active: boolean;
  orientationAngle: number;
  resolvedOrientation: Exclude<GyroOrientationMode, 'auto'>;
  samplingHz: number;
  driftDegPerSec: number;
  driftWarning: boolean;
  limitationReason: string;
}

/**
 * Pure helper: evaluates whether the current origin is a browser Secure Context
 * capable of granting mobile DeviceMotionEvent / DeviceOrientationEvent permissions.
 * Opening a dev server over LAN HTTP (e.g. http://192.168.68.107:3000) is NOT a secure
 * context in Android Chrome or iOS Safari, causing motion sensor permissions and IMU streams to be blocked.
 */
export function evaluateGyroSecureContext(
  isSecureContext: boolean,
  protocol: string,
  hostname: string
): { secure: boolean; reason: string } {
  const isLocalhost =
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  if (isSecureContext || protocol === 'https:' || isLocalhost) {
    return { secure: true, reason: '' };
  }
  const hostDisplay = hostname ? `${protocol}//${hostname}` : 'insecure HTTP';
  return {
    secure: false,
    reason: `Browser blocked mobile motion sensors because ${hostDisplay} is an insecure HTTP origin. Android Chrome and iOS Safari require HTTPS (or localhost) for DeviceMotion/Gyroscope permission.`,
  };
}

export interface GyroCalibrationState {
  inProgress: boolean;
  progressPct: number;
  samplesCollected: number;
  biasYawDegPerSec: number;
  biasPitchDegPerSec: number;
  lastCalibratedAtMs: number;
  message: string;
}

export interface GyroLiveTelemetry {
  rawYawDegPerSec: number;
  rawPitchDegPerSec: number;
  rawRollDegPerSec: number;
  filteredYawDegPerSec: number;
  filteredPitchDegPerSec: number;
  activeSource: 'none' | 'controller' | 'phone' | 'combined';
  controller: ControllerGyroStatus;
  phone: PhoneGyroStatus;
  calibration: GyroCalibrationState;
}

export interface GyroAimDelta {
  yawRad: number;
  pitchRad: number;
  activeSource: 'none' | 'controller' | 'phone' | 'combined';
}

export interface GyroFrameContext {
  isPlaying: boolean;
  isMenuOpen: boolean;
  isAds: boolean;
  isScoped: boolean;
  dtSec: number;
}

/**
 * Pure helper: resolve physical screen orientation angle (0, 90, -90/270, 180)
 * into a canonical orientation bucket.
 */
export function resolveGyroOrientation(
  mode: GyroOrientationMode,
  screenAngleDeg: number
): Exclude<GyroOrientationMode, 'auto'> {
  if (mode !== 'auto') return mode;
  const normalized = ((Math.round(screenAngleDeg) % 360) + 360) % 360;
  if (normalized === 90) return 'landscape_primary';
  if (normalized === 270) return 'landscape_secondary';
  return 'portrait';
}

/**
 * Pure helper: maps DeviceMotionEvent.rotationRate (deg/s in device frame:
 * alpha = around Z, beta = around X, gamma = around Y) into canonical player-facing
 * yaw (turn left/right, deg/s) and pitch (look up/down, deg/s) for any screen orientation.
 */
export function mapDeviceMotionToAimRates(
  alphaDegPerSec: number,
  betaDegPerSec: number,
  gammaDegPerSec: number,
  orientation: Exclude<GyroOrientationMode, 'auto'>,
  axisRemap: GyroConfig['axisRemap'] = 'standard'
): { yawDegPerSec: number; pitchDegPerSec: number; rollDegPerSec: number } {
  const a = Number.isFinite(alphaDegPerSec) ? alphaDegPerSec : 0;
  const b = Number.isFinite(betaDegPerSec) ? betaDegPerSec : 0;
  const g = Number.isFinite(gammaDegPerSec) ? gammaDegPerSec : 0;

  let yaw = 0;
  let pitch = 0;
  let roll = 0;

  if (orientation === 'landscape_primary') {
    // Device rotated 90 deg CCW (home button / charging port on right)
    // Turning left/right rotates around device X/Z; pitching up/down rotates around device Y (gamma)
    yaw = a * 0.75 + b * 0.65;
    pitch = g;
    roll = b;
  } else if (orientation === 'landscape_secondary') {
    // Device rotated 270 deg (charging port on left) — mirror axes cleanly
    yaw = a * 0.75 - b * 0.65;
    pitch = -g;
    roll = -b;
  } else {
    // Portrait orientation
    yaw = a * 0.7 + g * 0.7;
    pitch = b;
    roll = g;
  }

  if (axisRemap === 'swap_yaw_roll') {
    const tmp = yaw;
    yaw = roll;
    roll = tmp;
  } else if (axisRemap === 'yaw_only') {
    pitch = 0;
  }

  return { yawDegPerSec: yaw, pitchDegPerSec: pitch, rollDegPerSec: roll };
}

/**
 * Pure helper: maps relative DeviceOrientation deltas (never unstable absolute compass!)
 * into angular velocity estimates (deg/s) with wrap-around protection.
 */
export function wrapAngleDeltaDeg(currentDeg: number, previousDeg: number): number {
  let diff = currentDeg - previousDeg;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff;
}

export function mapDeviceOrientationDeltaToRates(
  deltaAlphaDeg: number,
  deltaBetaDeg: number,
  deltaGammaDeg: number,
  dtSec: number,
  orientation: Exclude<GyroOrientationMode, 'auto'>,
  axisRemap: GyroConfig['axisRemap'] = 'standard'
): { yawDegPerSec: number; pitchDegPerSec: number; rollDegPerSec: number } {
  const safeDt = Math.max(0.004, Math.min(0.1, dtSec));
  return mapDeviceMotionToAimRates(
    deltaAlphaDeg / safeDt,
    deltaBetaDeg / safeDt,
    deltaGammaDeg / safeDt,
    orientation,
    axisRemap
  );
}

/**
 * Pure helper: checks whether gyro should apply aiming on this frame based on mode,
 * gameplay state, ADS state, and scope state. Always returns false in menus/overlays.
 */
export function isGyroModeActiveForFrame(
  config: GyroConfig,
  ctx: Pick<GyroFrameContext, 'isPlaying' | 'isMenuOpen' | 'isAds' | 'isScoped'>
): boolean {
  if (!ctx.isPlaying || ctx.isMenuOpen) return false;
  if (!config.enabled || config.mode === 'off') return false;
  switch (config.mode) {
    case 'always':
      return true;
    case 'ads_only':
      return ctx.isAds || ctx.isScoped;
    case 'scope_only':
      return ctx.isScoped;
    case 'custom':
      if (ctx.isScoped) return config.customEnableOnScope;
      if (ctx.isAds) return config.customEnableOnAds;
      return config.customEnableOnHipfire;
    default:
      return false;
  }
}

/**
 * Pure helper: applies response curve, deadzone, noise floor, anti-spike max angular clamp,
 * sensitivity scaling, ADS/scope multipliers, and axis inversion to angular velocity (deg/s).
 */
export function processGyroAngularRate(
  rawYawDegPerSec: number,
  rawPitchDegPerSec: number,
  biasYawDegPerSec: number,
  biasPitchDegPerSec: number,
  config: GyroConfig,
  isAds: boolean,
  isScoped: boolean,
  dtSec: number
): {
  yawRad: number;
  pitchRad: number;
  filteredYawDegPerSec: number;
  filteredPitchDegPerSec: number;
} {
  const safeDt = Math.max(0, Math.min(0.05, dtSec));
  if (safeDt <= 0) {
    return { yawRad: 0, pitchRad: 0, filteredYawDegPerSec: 0, filteredPitchDegPerSec: 0 };
  }

  let yaw = config.driftCorrection ? rawYawDegPerSec - biasYawDegPerSec : rawYawDegPerSec;
  let pitch = config.driftCorrection ? rawPitchDegPerSec - biasPitchDegPerSec : rawPitchDegPerSec;

  const dz = Math.max(0, config.deadzoneDegPerSec) + Math.max(0, config.noiseFilter) * 1.15;
  const mag = Math.hypot(yaw, pitch);
  if (mag <= dz) {
    return { yawRad: 0, pitchRad: 0, filteredYawDegPerSec: 0, filteredPitchDegPerSec: 0 };
  }

  // Smooth deadzone subtraction preserving direction
  const activeMag = mag - dz;
  const maxRate = Math.max(60, Math.min(900, config.maxAngularDegPerSec || 360));
  const clampedMag = Math.min(maxRate, activeMag);
  const norm = clampedMag / maxRate;

  let curvedNorm = norm;
  const curve: StickResponseCurve = config.responseCurve || 'linear';
  if (curve === 'exponential') {
    curvedNorm = Math.pow(norm, 1.45);
  } else if (curve === 's_curve') {
    curvedNorm = norm * norm * (3 - 2 * norm);
  }

  const finalMag = curvedNorm * maxRate;
  const scale = finalMag / mag;
  yaw *= scale;
  pitch *= scale;

  const stateMult = isScoped
    ? config.scopeMultiplier
    : isAds
    ? config.adsMultiplier
    : 1.0;

  const master = Math.max(0.05, Math.min(4.0, config.sensitivity));
  const hSens = Math.max(0.1, Math.min(4.0, config.horizontalSensitivity));
  const vSens = Math.max(0.1, Math.min(4.0, config.verticalSensitivity));

  const yawOutDegPerSec = yaw * master * hSens * stateMult * (config.invertX ? -1 : 1);
  const pitchOutDegPerSec = pitch * master * vSens * stateMult * (config.invertY ? -1 : 1);

  const degToRad = Math.PI / 180;
  return {
    yawRad: yawOutDegPerSec * safeDt * degToRad,
    pitchRad: pitchOutDegPerSec * safeDt * degToRad,
    filteredYawDegPerSec: yawOutDegPerSec,
    filteredPitchDegPerSec: pitchOutDegPerSec,
  };
}

/**
 * Pure helper: computes stationary calibration bias and flags excessive sensor drift.
 */
export function computeGyroCalibrationBias(
  samples: Array<{ yawDegPerSec: number; pitchDegPerSec: number }>
): {
  biasYawDegPerSec: number;
  biasPitchDegPerSec: number;
  rmsNoiseDegPerSec: number;
  driftWarning: boolean;
} {
  if (samples.length === 0) {
    return { biasYawDegPerSec: 0, biasPitchDegPerSec: 0, rmsNoiseDegPerSec: 0, driftWarning: false };
  }
  let sumYaw = 0;
  let sumPitch = 0;
  for (const s of samples) {
    sumYaw += s.yawDegPerSec;
    sumPitch += s.pitchDegPerSec;
  }
  const biasYawDegPerSec = sumYaw / samples.length;
  const biasPitchDegPerSec = sumPitch / samples.length;

  let sumSq = 0;
  for (const s of samples) {
    const dy = s.yawDegPerSec - biasYawDegPerSec;
    const dp = s.pitchDegPerSec - biasPitchDegPerSec;
    sumSq += dy * dy + dp * dp;
  }
  const rmsNoiseDegPerSec = Math.sqrt(sumSq / samples.length);
  const biasMag = Math.hypot(biasYawDegPerSec, biasPitchDegPerSec);
  // Flag warning if resting bias exceeds 6 deg/s or motion wasn't steady (> 8 deg/s RMS)
  const driftWarning = biasMag > 6.0 || rmsNoiseDegPerSec > 8.0;

  return {
    biasYawDegPerSec: Number(biasYawDegPerSec.toFixed(3)),
    biasPitchDegPerSec: Number(biasPitchDegPerSec.toFixed(3)),
    rmsNoiseDegPerSec: Number(rmsNoiseDegPerSec.toFixed(3)),
    driftWarning,
  };
}

/**
 * Pure helper: resolves controller vs phone gyro priority without unintended double-input.
 */
export function combineGyroSources(
  priority: GyroSourcePriority,
  controllerAvailable: boolean,
  phoneAvailable: boolean,
  controllerDelta: { yawRad: number; pitchRad: number },
  phoneDelta: { yawRad: number; pitchRad: number }
): GyroAimDelta {
  if (priority === 'controller') {
    if (controllerAvailable) {
      return { ...controllerDelta, activeSource: 'controller' };
    }
    if (phoneAvailable) {
      return { ...phoneDelta, activeSource: 'phone' };
    }
    return { yawRad: 0, pitchRad: 0, activeSource: 'none' };
  }
  if (priority === 'phone') {
    if (phoneAvailable) {
      return { ...phoneDelta, activeSource: 'phone' };
    }
    if (controllerAvailable) {
      return { ...controllerDelta, activeSource: 'controller' };
    }
    return { yawRad: 0, pitchRad: 0, activeSource: 'none' };
  }
  // combined_advanced: blend with non-amplifying weights when both live
  if (controllerAvailable && phoneAvailable) {
    return {
      yawRad: controllerDelta.yawRad * 0.65 + phoneDelta.yawRad * 0.35,
      pitchRad: controllerDelta.pitchRad * 0.65 + phoneDelta.pitchRad * 0.35,
      activeSource: 'combined',
    };
  }
  if (controllerAvailable) return { ...controllerDelta, activeSource: 'controller' };
  if (phoneAvailable) return { ...phoneDelta, activeSource: 'phone' };
  return { yawRad: 0, pitchRad: 0, activeSource: 'none' };
}

class GyroManagerImpl {
  private listenersAttached = false;
  private config: GyroConfig = { ...DEFAULT_GYRO_CONFIG };

  // Phone sensor state
  private hasDeviceMotionEvent = false;
  private hasDeviceOrientationEvent = false;
  private isSecureOrigin = true;
  private secureContextReason = '';
  private permissionState: GyroPermissionState = 'not_required';
  private phoneDataReceived = false;
  private phonePreferredApi: 'devicemotion' | 'deviceorientation' | 'none' = 'none';
  private phoneRawYaw = 0;
  private phoneRawPitch = 0;
  private phoneRawRoll = 0;
  private phoneSmoothYaw = 0;
  private phoneSmoothPitch = 0;
  private phoneLastEventMs = 0;
  private phoneSampleTimestamps: number[] = [];
  private prevOrient: { alpha: number; beta: number; gamma: number; ts: number } | null = null;

  // Controller gyro state (strictly verified — NEVER fabricated when XInput hides it)
  private controllerHardwareIdentified = false;
  private controllerHardwareLabel = 'No controller with known gyro detected';
  private controllerDataAccessible = false;
  private controllerSourceProtocol: 'none' | 'webhid_motion' | 'gamepad_pose' = 'none';
  private controllerLimitationReason =
    'Standard browser Gamepad API / XInput drivers do not expose 6-axis controller gyroscope data.';
  private controllerRawYaw = 0;
  private controllerRawPitch = 0;
  private controllerRawRoll = 0;
  private controllerSmoothYaw = 0;
  private controllerSmoothPitch = 0;

  // Calibration & Drift State
  private calibrationInProgress = false;
  private calibrationSamples: Array<{ yawDegPerSec: number; pitchDegPerSec: number }> = [];
  private readonly targetCalibrationSamples = 35;
  private biasYawDegPerSec = 0;
  private biasPitchDegPerSec = 0;
  private calibrated = false;
  private lastCalibratedAtMs = 0;
  private calibrationMessage = 'Place device on a flat surface or hold steady, then tap CALIBRATE GYRO.';
  private driftWarning = false;
  private driftEstimateDegPerSec = 0;
  private lastFilteredYaw = 0;
  private lastFilteredPitch = 0;
  private lastActiveSource: 'none' | 'controller' | 'phone' | 'combined' = 'none';
  private pausedByVisibility = false;

  private initFeatureDetection(): void {
    if (typeof window === 'undefined') return;
    const secCheck = evaluateGyroSecureContext(
      Boolean(window.isSecureContext),
      window.location?.protocol ?? 'https:',
      window.location?.hostname ?? 'localhost'
    );
    this.isSecureOrigin = secCheck.secure;
    this.secureContextReason = secCheck.reason;
    this.hasDeviceMotionEvent = typeof window.DeviceMotionEvent !== 'undefined';
    this.hasDeviceOrientationEvent = typeof window.DeviceOrientationEvent !== 'undefined';

    if (!this.isSecureOrigin) {
      this.permissionState = 'insecure_context';
      return;
    }

    const dm = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    const dor = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof dm?.requestPermission === 'function' || typeof dor?.requestPermission === 'function') {
      if (this.permissionState === 'not_required' || this.permissionState === 'insecure_context') {
        this.permissionState = 'prompt';
      }
    } else if (!this.hasDeviceMotionEvent && !this.hasDeviceOrientationEvent) {
      this.permissionState = 'unsupported';
    } else if (this.permissionState === 'insecure_context') {
      this.permissionState = 'not_required';
    }
  }

  public attach(): void {
    if (this.listenersAttached || typeof window === 'undefined') return;
    this.initFeatureDetection();
    this.listenersAttached = true;
    window.addEventListener('devicemotion', this.onDeviceMotion, { passive: true });
    window.addEventListener('deviceorientation', this.onDeviceOrientation, { passive: true });
    window.addEventListener('orientationchange', this.onOrientationChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  public detach(): void {
    if (!this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = false;
    window.removeEventListener('devicemotion', this.onDeviceMotion);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  public updateConfig(nextConfig?: Partial<GyroConfig>, legacyTouchMode?: GyroMode, legacySens?: number): void {
    const merged: GyroConfig = {
      ...DEFAULT_GYRO_CONFIG,
      ...(nextConfig || {}),
    };
    // Backwards compatibility with legacy Touch gyro toggle when new gyro config isn't enabled
    if (legacyTouchMode && legacyTouchMode !== 'off' && !nextConfig?.enabled && merged.mode === 'off') {
      merged.enabled = true;
      merged.mode = legacyTouchMode;
      merged.phoneGyroEnabled = true;
      if (typeof legacySens === 'number' && Number.isFinite(legacySens)) {
        merged.sensitivity = legacySens;
      }
    }
    this.config = merged;
  }

  public updateControllerHardwareState(info: {
    hardwareIdentified: boolean;
    hardwareLabel: string;
    dataAccessible: boolean;
    sourceProtocol: 'none' | 'webhid_motion' | 'gamepad_pose';
    limitationReason: string;
  }): void {
    this.controllerHardwareIdentified = info.hardwareIdentified;
    this.controllerHardwareLabel = info.hardwareLabel;
    this.controllerDataAccessible = info.dataAccessible;
    this.controllerSourceProtocol = info.sourceProtocol;
    this.controllerLimitationReason = info.limitationReason;
  }

  /**
   * Explicit user-gesture permission prompt for mobile Motion Sensors.
   * CRITICAL: Checks Secure Context FIRST and calls requestPermission() synchronously before
   * attaching listeners so iOS Safari / mobile browsers preserve the user-gesture activation token.
   */
  public async requestPhoneMotionPermission(): Promise<{
    granted: boolean;
    state: GyroPermissionState;
    message: string;
  }> {
    if (typeof window === 'undefined') {
      return { granted: false, state: 'unsupported', message: 'Browser sensor APIs unavailable.' };
    }
    const secCheck = evaluateGyroSecureContext(
      Boolean(window.isSecureContext),
      window.location?.protocol ?? 'https:',
      window.location?.hostname ?? 'localhost'
    );
    this.isSecureOrigin = secCheck.secure;
    this.secureContextReason = secCheck.reason;
    if (!secCheck.secure) {
      this.permissionState = 'insecure_context';
      return {
        granted: false,
        state: 'insecure_context',
        message: `${secCheck.reason} Open OPERATION ZERO via HTTPS (or localhost) to grant phone gyro permission.`,
      };
    }

    const dm = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    const dor = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    try {
      // Trigger OS prompt synchronously inside the user-gesture call stack BEFORE any attach()
      if (typeof dm?.requestPermission === 'function') {
        const res = await dm.requestPermission();
        this.permissionState = res;
        if (res === 'granted') {
          this.attach();
        }
        return {
          granted: res === 'granted',
          state: res,
          message:
            res === 'granted'
              ? 'Motion sensor permission granted. Move your phone to verify live IMU signal, then calibrate.'
              : 'Motion sensor permission denied by browser/OS.',
        };
      }
      if (typeof dor?.requestPermission === 'function') {
        const res = await dor.requestPermission();
        this.permissionState = res;
        if (res === 'granted') {
          this.attach();
        }
        return {
          granted: res === 'granted',
          state: res,
          message:
            res === 'granted'
              ? 'Orientation sensor permission granted. Move your phone to verify live IMU signal.'
              : 'Orientation sensor permission denied by browser/OS.',
        };
      }

      this.attach();
      if (!this.hasDeviceMotionEvent && !this.hasDeviceOrientationEvent) {
        this.permissionState = 'unsupported';
        return {
          granted: false,
          state: 'unsupported',
          message: 'This device or browser does not expose DeviceMotion or DeviceOrientation sensors.',
        };
      }

      this.permissionState = 'granted';
      const phoneLive = this.phoneDataReceived && performance.now() - this.phoneLastEventMs < 1500;
      return {
        granted: true,
        state: 'granted',
        message: phoneLive
          ? 'Live phone gyroscope stream verified and active.'
          : 'Sensor listeners attached on secure origin. Waiting for live hardware IMU events (tilt phone to confirm; desktop PCs have no IMU).',
      };
    } catch {
      this.permissionState = 'denied';
      return {
        granted: false,
        state: 'denied',
        message:
          'Motion sensor permission request was blocked by browser policy. Ensure HTTPS and tap ENABLE PHONE GYRO PERMISSION directly.',
      };
    }
  }

  public startCalibration(): void {
    this.attach();
    this.calibrationInProgress = true;
    this.calibrationSamples = [];
    this.driftWarning = false;
    this.calibrationMessage = 'KEEP YOUR DEVICE STEADY — sampling stationary gyro baseline...';
  }

  public recenter(): void {
    this.prevOrient = null;
    this.phoneSmoothYaw = 0;
    this.phoneSmoothPitch = 0;
    this.controllerSmoothYaw = 0;
    this.controllerSmoothPitch = 0;
    this.calibrationMessage = 'Gyro neutral reference recentered.';
  }

  public resetCalibration(): void {
    this.calibrationInProgress = false;
    this.calibrationSamples = [];
    this.biasYawDegPerSec = 0;
    this.biasPitchDegPerSec = 0;
    this.calibrated = false;
    this.driftWarning = false;
    this.driftEstimateDegPerSec = 0;
    this.recenter();
    this.calibrationMessage = 'Calibration cleared. Tap CALIBRATE GYRO while holding steady.';
  }

  private getScreenAngleDeg(): number {
    if (typeof window === 'undefined') return 0;
    const so = window.screen?.orientation;
    if (so && typeof so.angle === 'number') return so.angle;
    const legacy = (window as unknown as { orientation?: number }).orientation;
    if (typeof legacy === 'number') return legacy;
    return window.innerWidth >= window.innerHeight ? 90 : 0;
  }

  private onOrientationChange = (): void => {
    // Prevent violent camera whip when rotating the phone
    this.recenter();
  };

  private onVisibilityChange = (): void => {
    this.pausedByVisibility = typeof document !== 'undefined' && document.visibilityState !== 'visible';
    if (this.pausedByVisibility) {
      this.phoneRawYaw = 0;
      this.phoneRawPitch = 0;
      this.phoneSmoothYaw = 0;
      this.phoneSmoothPitch = 0;
      this.prevOrient = null;
    }
  };

  private recordSampleRate(nowMs: number): void {
    this.phoneSampleTimestamps.push(nowMs);
    while (this.phoneSampleTimestamps.length > 0 && nowMs - this.phoneSampleTimestamps[0] > 1000) {
      this.phoneSampleTimestamps.shift();
    }
  }

  private feedCalibrationSample(yawDegPerSec: number, pitchDegPerSec: number): void {
    if (!this.calibrationInProgress) return;
    this.calibrationSamples.push({ yawDegPerSec, pitchDegPerSec });
    if (this.calibrationSamples.length >= this.targetCalibrationSamples) {
      const result = computeGyroCalibrationBias(this.calibrationSamples);
      this.biasYawDegPerSec = result.biasYawDegPerSec;
      this.biasPitchDegPerSec = result.biasPitchDegPerSec;
      this.driftEstimateDegPerSec = Number(
        Math.hypot(result.biasYawDegPerSec, result.biasPitchDegPerSec).toFixed(2)
      );
      this.driftWarning = result.driftWarning;
      this.calibrated = true;
      this.calibrationInProgress = false;
      this.lastCalibratedAtMs = Date.now();
      this.calibrationMessage = result.driftWarning
        ? 'High motion or drift detected during calibration. Set device flat and recalibrate.'
        : `Calibrated (bias ${result.biasYawDegPerSec.toFixed(2)}°/s, ${result.biasPitchDegPerSec.toFixed(2)}°/s).`;
    }
  }

  private onDeviceMotion = (e: DeviceMotionEvent): void => {
    if (this.pausedByVisibility) return;
    const rr = e.rotationRate;
    if (
      !rr ||
      (rr.alpha === null && rr.beta === null && rr.gamma === null) ||
      (rr.alpha === undefined && rr.beta === undefined && rr.gamma === undefined)
    ) {
      return;
    }
    const alpha = rr.alpha ?? 0;
    const beta = rr.beta ?? 0;
    const gamma = rr.gamma ?? 0;
    if (alpha === 0 && beta === 0 && gamma === 0 && !this.phoneDataReceived) {
      return;
    }

    const nowMs = performance.now();
    this.phoneDataReceived = true;
    this.phonePreferredApi = 'devicemotion';
    this.phoneLastEventMs = nowMs;
    this.recordSampleRate(nowMs);

    const orientation = resolveGyroOrientation(this.config.orientationMode, this.getScreenAngleDeg());
    const mapped = mapDeviceMotionToAimRates(alpha, beta, gamma, orientation, this.config.axisRemap);
    this.phoneRawYaw = mapped.yawDegPerSec;
    this.phoneRawPitch = mapped.pitchDegPerSec;
    this.phoneRawRoll = mapped.rollDegPerSec;
    this.feedCalibrationSample(mapped.yawDegPerSec, mapped.pitchDegPerSec);
  };

  private onDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (this.pausedByVisibility) return;
    // Prefer angular velocity from DeviceMotion when live
    if (this.phonePreferredApi === 'devicemotion' && performance.now() - this.phoneLastEventMs < 600) {
      return;
    }
    if (e.alpha === null && e.beta === null && e.gamma === null) return;
    const nowMs = performance.now();
    const alpha = e.alpha ?? 0;
    const beta = e.beta ?? 0;
    const gamma = e.gamma ?? 0;

    if (!this.prevOrient) {
      this.prevOrient = { alpha, beta, gamma, ts: nowMs };
      return;
    }
    const dtSec = (nowMs - this.prevOrient.ts) / 1000;
    if (dtSec <= 0.002 || dtSec > 0.25) {
      this.prevOrient = { alpha, beta, gamma, ts: nowMs };
      return;
    }

    const dAlpha = wrapAngleDeltaDeg(alpha, this.prevOrient.alpha);
    const dBeta = wrapAngleDeltaDeg(beta, this.prevOrient.beta);
    const dGamma = wrapAngleDeltaDeg(gamma, this.prevOrient.gamma);
    this.prevOrient = { alpha, beta, gamma, ts: nowMs };

    if (dAlpha === 0 && dBeta === 0 && dGamma === 0 && !this.phoneDataReceived) {
      return;
    }

    this.phoneDataReceived = true;
    this.phonePreferredApi = 'deviceorientation';
    this.phoneLastEventMs = nowMs;
    this.recordSampleRate(nowMs);

    const orientation = resolveGyroOrientation(this.config.orientationMode, this.getScreenAngleDeg());
    const mapped = mapDeviceOrientationDeltaToRates(
      dAlpha,
      dBeta,
      dGamma,
      dtSec,
      orientation,
      this.config.axisRemap
    );
    this.phoneRawYaw = mapped.yawDegPerSec;
    this.phoneRawPitch = mapped.pitchDegPerSec;
    this.phoneRawRoll = mapped.rollDegPerSec;
    this.feedCalibrationSample(mapped.yawDegPerSec, mapped.pitchDegPerSec);
  };

  /**
   * Consumes one frame of orientation-corrected, filtered, anti-jitter gyro aim deltas.
   * Zero object garbage on inactive frames. Never moves character, fires, or rotates menus.
   */
  public stepFrame(ctx: GyroFrameContext): GyroAimDelta {
    if (this.pausedByVisibility || !isGyroModeActiveForFrame(this.config, ctx)) {
      this.lastFilteredYaw = 0;
      this.lastFilteredPitch = 0;
      this.lastActiveSource = 'none';
      return { yawRad: 0, pitchRad: 0, activeSource: 'none' };
    }

    const nowMs = performance.now();
    const phoneLive =
      this.config.phoneGyroEnabled &&
      this.phoneDataReceived &&
      nowMs - this.phoneLastEventMs < 750;
    const ctrlLive = this.config.controllerGyroEnabled && this.controllerDataAccessible;

    const smoothAlpha = Math.max(0.08, 1 - Math.max(0, Math.min(0.85, this.config.smoothing)));

    let phoneDelta = { yawRad: 0, pitchRad: 0 };
    if (phoneLive) {
      this.phoneSmoothYaw += (this.phoneRawYaw - this.phoneSmoothYaw) * smoothAlpha;
      this.phoneSmoothPitch += (this.phoneRawPitch - this.phoneSmoothPitch) * smoothAlpha;
      const proc = processGyroAngularRate(
        this.phoneSmoothYaw,
        this.phoneSmoothPitch,
        this.biasYawDegPerSec,
        this.biasPitchDegPerSec,
        this.config,
        ctx.isAds,
        ctx.isScoped,
        ctx.dtSec
      );
      phoneDelta = { yawRad: proc.yawRad, pitchRad: proc.pitchRad };
      this.lastFilteredYaw = proc.filteredYawDegPerSec;
      this.lastFilteredPitch = proc.filteredPitchDegPerSec;
    }

    let ctrlDelta = { yawRad: 0, pitchRad: 0 };
    if (ctrlLive) {
      this.controllerSmoothYaw += (this.controllerRawYaw - this.controllerSmoothYaw) * smoothAlpha;
      this.controllerSmoothPitch += (this.controllerRawPitch - this.controllerSmoothPitch) * smoothAlpha;
      const proc = processGyroAngularRate(
        this.controllerSmoothYaw,
        this.controllerSmoothPitch,
        this.biasYawDegPerSec,
        this.biasPitchDegPerSec,
        this.config,
        ctx.isAds,
        ctx.isScoped,
        ctx.dtSec
      );
      ctrlDelta = { yawRad: proc.yawRad, pitchRad: proc.pitchRad };
      if (!phoneLive || this.config.sourcePriority === 'controller') {
        this.lastFilteredYaw = proc.filteredYawDegPerSec;
        this.lastFilteredPitch = proc.filteredPitchDegPerSec;
      }
    }

    const combined = combineGyroSources(
      this.config.sourcePriority,
      ctrlLive,
      phoneLive,
      ctrlDelta,
      phoneDelta
    );
    this.lastActiveSource = combined.activeSource;
    return combined;
  }

  public getTelemetrySnapshot(): GyroLiveTelemetry {
    this.initFeatureDetection();
    const angle = this.getScreenAngleDeg();
    const resolvedOrientation = resolveGyroOrientation(this.config.orientationMode, angle);
    const nowMs = performance.now();
    const phoneLive = this.phoneDataReceived && nowMs - this.phoneLastEventMs < 1500;
    const phoneActive = this.config.enabled && this.config.phoneGyroEnabled && phoneLive;
    const ctrlActive =
      this.config.enabled && this.config.controllerGyroEnabled && this.controllerDataAccessible;

    let phoneLimit = '';
    let phoneStatusLabel: GyroHonestStatusLabel = 'OFF';
    if (!this.isSecureOrigin) {
      phoneLimit =
        this.secureContextReason ||
        'Insecure HTTP origin blocks mobile motion sensors. Open over HTTPS or localhost.';
      phoneStatusLabel = 'HTTPS REQUIRED (INSECURE HTTP)';
    } else if (!this.hasDeviceMotionEvent && !this.hasDeviceOrientationEvent) {
      phoneLimit = 'No phone/tablet motion sensor API exposed in this browser.';
      phoneStatusLabel = 'UNSUPPORTED';
    } else if (this.permissionState === 'prompt') {
      phoneLimit = 'Tap ENABLE PHONE GYRO PERMISSION to request OS motion sensor access.';
      phoneStatusLabel = 'PERMISSION REQUIRED';
    } else if (this.permissionState === 'denied') {
      phoneLimit = 'Motion sensor permission was denied in browser settings.';
      phoneStatusLabel = 'PERMISSION DENIED';
    } else if (phoneActive) {
      phoneStatusLabel = 'ACTIVE (LIVE)';
    } else if (!phoneLive) {
      phoneLimit =
        'No live IMU motion events received yet (tilt phone on HTTPS to activate; desktop PCs have no IMU sensor).';
      phoneStatusLabel = this.config.enabled ? 'CONFIGURED (NO LIVE SIGNAL)' : 'OFF';
    } else {
      phoneStatusLabel = this.config.enabled ? 'ACTIVE (LIVE)' : 'OFF';
    }

    return {
      rawYawDegPerSec: Number((ctrlActive ? this.controllerRawYaw : this.phoneRawYaw).toFixed(2)),
      rawPitchDegPerSec: Number(
        (ctrlActive ? this.controllerRawPitch : this.phoneRawPitch).toFixed(2)
      ),
      rawRollDegPerSec: Number((ctrlActive ? this.controllerRawRoll : this.phoneRawRoll).toFixed(2)),
      filteredYawDegPerSec: Number(this.lastFilteredYaw.toFixed(2)),
      filteredPitchDegPerSec: Number(this.lastFilteredPitch.toFixed(2)),
      activeSource: this.lastActiveSource,
      controller: {
        hardwareIdentified: this.controllerHardwareIdentified,
        hardwareLabel: this.controllerHardwareLabel,
        dataAccessible: this.controllerDataAccessible,
        calibrated: this.calibrated && this.controllerDataAccessible,
        active: ctrlActive,
        sourceProtocol: this.controllerSourceProtocol,
        limitationReason: this.controllerLimitationReason,
      },
      phone: {
        sensorAvailable: this.hasDeviceMotionEvent || this.hasDeviceOrientationEvent,
        secureContext: this.isSecureOrigin,
        preferredApi: this.phonePreferredApi,
        permissionState: this.permissionState,
        statusLabel: phoneStatusLabel,
        dataAccessible: phoneLive,
        calibrated: this.calibrated && phoneLive,
        active: phoneActive,
        orientationAngle: angle,
        resolvedOrientation,
        samplingHz: this.phoneSampleTimestamps.length,
        driftDegPerSec: this.driftEstimateDegPerSec,
        driftWarning: this.driftWarning,
        limitationReason: phoneLimit,
      },
      calibration: {
        inProgress: this.calibrationInProgress,
        progressPct: this.calibrationInProgress
          ? Math.min(
              100,
              Math.round((this.calibrationSamples.length / this.targetCalibrationSamples) * 100)
            )
          : this.calibrated
          ? 100
          : 0,
        samplesCollected: this.calibrationSamples.length,
        biasYawDegPerSec: this.biasYawDegPerSec,
        biasPitchDegPerSec: this.biasPitchDegPerSec,
        lastCalibratedAtMs: this.lastCalibratedAtMs,
        message: this.calibrationMessage,
      },
    };
  }
}

export const GyroManager = new GyroManagerImpl();
