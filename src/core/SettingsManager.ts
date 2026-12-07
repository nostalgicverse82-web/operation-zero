import {
  DEFAULT_LOADOUT_PRESETS,
  type LoadoutPreset,
  type LoadoutPresetId,
  type WeaponId,
  WEAPONS,
} from '../../shared/weapons';
import {
  cloneLumoraMotionGunConfig,
  DEFAULT_LUMORA_MOTION_GUN_CONFIG,
  type LumoraMotionGunConfig,
} from '../input/LumoraMotionGun';

export type {
  LumoraCalibrationData,
  LumoraMotionGunConfig,
  LumoraProfileId,
  LumoraTuningProfile,
  MotionAimSourceMode,
  MotionCoordinationMode,
  MotionOutputStick,
  MotionResponseCurve,
} from '../input/LumoraMotionGun';
export {
  cloneLumoraMotionGunConfig,
  DEFAULT_LUMORA_CALIBRATION,
  DEFAULT_LUMORA_MOTION_GUN_CONFIG,
  DEFAULT_LUMORA_PROFILES,
} from '../input/LumoraMotionGun';

export type GraphicsQuality =
  | 'auto'
  | 'ultra_smooth_120'
  | 'high_perf_90'
  | 'stable_60'
  | 'low_end_stability'
  | 'ultra_performance'
  | 'safe'
  | 'very_low'
  | 'low'
  | 'medium'
  | 'high'
  | 'ultra'
  | 'custom';

export type ResolutionTargetMode = 'auto' | '720p' | '900p' | '1080p' | '1440p' | 'native';

export type ManualProcessorProfileId =
  | 'auto'
  | 'snapdragon_entry'
  | 'snapdragon_mid'
  | 'snapdragon_flagship'
  | 'dimensity_entry'
  | 'dimensity_mid'
  | 'dimensity_flagship'
  | 'exynos_mid'
  | 'exynos_flagship'
  | 'tensor'
  | 'apple_mobile'
  | 'desktop_integrated'
  | 'desktop_nvidia'
  | 'desktop_amd'
  | 'other_unknown';
export type MobileGraphicsProfile = 'battery_saver' | 'performance' | 'balanced' | 'quality';
export type CrosshairPresetId =
  | 'precision'
  | 'minimal'
  | 'classic'
  | 'compact'
  | 'high_visibility'
  | 'dot_only'
  | 'custom';
export type StickResponseCurve = 'linear' | 'exponential' | 's_curve';
export type TouchPresetId =
  | 'classic'
  | 'competitive'
  | 'claw'
  | 'tactical'
  | 'ergonomic'
  | 'custom';
export type TouchDisplayMode = 'auto' | 'always' | 'off';
export type GyroMode = 'off' | 'ads_only' | 'scope_only' | 'always' | 'custom';
export type GyroSourcePriority = 'controller' | 'phone' | 'combined_advanced';
export type GyroSensitivityPreset = 'beginner' | 'balanced' | 'competitive' | 'precision' | 'custom';
export type GyroAxisRemapMode = 'standard' | 'swap_yaw_roll' | 'yaw_only';
export type GyroOrientationMode = 'auto' | 'landscape_primary' | 'landscape_secondary' | 'portrait';
export type ControllerModelId =
  | 'auto'
  | 'cosmic_byte_lumora'
  | 'xbox_wireless'
  | 'xbox_360'
  | 'playstation_dualsense'
  | 'playstation_dualshock4'
  | 'nintendo_switch_pro'
  | 'other_supported'
  | 'generic_gamepad';
export type ControllerConnectionMode = 'unknown' | 'wired_usb' | 'wireless_24ghz' | 'bluetooth';
export type ControllerStudioViewMode = 'basic' | 'advanced';
export type AutoFireMode = 'off' | 'close_range' | 'hold_to_fire' | 'auto_target';
export type ThemeId =
  | 'zero_cyan'
  | 'crimson_ops'
  | 'phantom_violet'
  | 'arctic_blue'
  | 'tactical_olive'
  | 'custom';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  subtitle: string;
  accent: string;
  accentLight: string;
  accentDark: string;
  accentSurface: string;
  secondary: string;
  bgTint: string;
}

export const THEME_CATALOG: Record<Exclude<ThemeId, 'custom'>, ThemePalette> = {
  zero_cyan: {
    id: 'zero_cyan',
    name: 'ZERO CYAN',
    subtitle: 'Default Dark Tactical Slate · Electric Cyan & Violet',
    accent: '#06b6d4',
    accentLight: '#22d3ee',
    accentDark: '#0891b2',
    accentSurface: '#083344',
    secondary: '#8b5cf6',
    bgTint: '#090c12',
  },
  crimson_ops: {
    id: 'crimson_ops',
    name: 'CRIMSON OPS',
    subtitle: 'Charcoal Black · Tactical Crimson & Warm Amber',
    accent: '#f43f5e',
    accentLight: '#fb7185',
    accentDark: '#e11d48',
    accentSurface: '#4c0519',
    secondary: '#f59e0b',
    bgTint: '#0f090c',
  },
  phantom_violet: {
    id: 'phantom_violet',
    name: 'PHANTOM VIOLET',
    subtitle: 'Deep Obsidian · Electric Violet & Ice Blue',
    accent: '#a855f7',
    accentLight: '#c084fc',
    accentDark: '#9333ea',
    accentSurface: '#3b0764',
    secondary: '#38bdf8',
    bgTint: '#0b0914',
  },
  arctic_blue: {
    id: 'arctic_blue',
    name: 'ARCTIC BLUE',
    subtitle: 'Cold Navy · Glacial Blue & Crisp Frost',
    accent: '#38bdf8',
    accentLight: '#7dd3fc',
    accentDark: '#0284c7',
    accentSurface: '#082f49',
    secondary: '#2dd4bf',
    bgTint: '#080e16',
  },
  tactical_olive: {
    id: 'tactical_olive',
    name: 'TACTICAL OLIVE',
    subtitle: 'Military Slate · Olive Brass & Field Green',
    accent: '#84cc16',
    accentLight: '#a3e635',
    accentDark: '#65a30d',
    accentSurface: '#1a2e05',
    secondary: '#eab308',
    bgTint: '#0a0f0a',
  },
};

export function sanitizeHexColor(raw: unknown, fallback = '#06b6d4'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return fallback;
}

export function applyThemeToDocument(themeId: ThemeId, customAccentColor = '#06b6d4'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const palette: ThemePalette =
    themeId === 'custom'
      ? {
          id: 'custom',
          name: 'CUSTOM ACCENT',
          subtitle: 'Operator-Defined Tactical Accent',
          accent: sanitizeHexColor(customAccentColor, '#06b6d4'),
          accentLight: sanitizeHexColor(customAccentColor, '#22d3ee'),
          accentDark: sanitizeHexColor(customAccentColor, '#0891b2'),
          accentSurface: '#0f172a',
          secondary: '#8b5cf6',
          bgTint: '#090c12',
        }
      : THEME_CATALOG[themeId] || THEME_CATALOG.zero_cyan;

  root.dataset.ozTheme = themeId;
  root.style.setProperty('--oz-accent', palette.accent);
  root.style.setProperty('--oz-accent-light', palette.accentLight);
  root.style.setProperty('--oz-accent-dark', palette.accentDark);
  root.style.setProperty('--oz-accent-surface', palette.accentSurface);
  root.style.setProperty('--oz-secondary', palette.secondary);
  root.style.setProperty('--oz-bg-tint', palette.bgTint);

  // Sync Tailwind v4 cyan accent tokens so all primary UI surfaces update dynamically
  root.style.setProperty('--color-cyan-300', palette.accentLight);
  root.style.setProperty('--color-cyan-400', palette.accentLight);
  root.style.setProperty('--color-cyan-500', palette.accent);
  root.style.setProperty('--color-cyan-600', palette.accentDark);
  root.style.setProperty('--color-cyan-900', palette.accentSurface);
  root.style.setProperty('--color-cyan-950', palette.accentSurface);
}

export type TouchControlId =
  | 'fire'
  | 'ads'
  | 'jump'
  | 'slide'
  | 'crouch'
  | 'reload'
  | 'swap'
  | 'joystick'
  | 'lookRegion'
  | 'weaponSlots'
  | 'pause'
  | 'scoreboard'
  | 'vitality'
  | 'ammo';

export interface KeybindConfig {
  forward: string;
  backward: string;
  left: string;
  right: string;
  jump: string;
  sprint: string;
  crouch: string;
  slide: string;
  reload: string;
  weapon1?: string;
  weapon2?: string;
  weapon3?: string;
  weapon4?: string;
  inspect?: string;
  ultraArmory?: string;
}

export interface CrosshairConfig {
  preset: CrosshairPresetId;
  color: string;
  targetAcquiredColor: string;
  headshotColor: string;
  outOfRangeColor: string;
  opacity: number;
  centerDot: boolean;
  centerDotSize: number;
  dynamicSpread: boolean;
  targetAcquisitionFeedback: boolean;
  rangeIndicatorFeedback: boolean;
  occludedTargetIndicator: boolean;
  targetHighlight: boolean;
  hitmarkerEnabled: boolean;
  headshotIndicatorEnabled: boolean;
  outline: boolean;
  outlineThickness: number;
  outlineOpacity: number;
  lineThickness: number;
  lineLength: number;
  innerSpacing: number;
}

export interface ControllerBindings {
  jumpButton: number; // default 0 (A / Cross)
  reloadButton: number; // default 2 (X / Square)
  slideCrouchButton: number; // default 1 (B / Circle)
  swapWeaponButton: number; // default 3 (Y / Triangle)
  interactButton?: number; // default 5 (RB / R1)
  adsButton: number; // default 6 (LT / L2)
  fireButton: number; // default 7 (RT / R2)
  sprintButton: number; // default 10 (L3)
  scoreboardButton: number; // default 8 (View / Select)
  pauseButton: number; // default 9 (Menu / Start)
}

export const DEFAULT_CONTROLLER_BINDINGS: Required<ControllerBindings> = {
  jumpButton: 0,
  slideCrouchButton: 1,
  reloadButton: 2,
  swapWeaponButton: 3,
  interactButton: 5,
  adsButton: 6,
  fireButton: 7,
  sprintButton: 10,
  scoreboardButton: 8,
  pauseButton: 9,
};

/**
 * Pure helper that assigns a button to an action while preventing duplicate bindings
 * by cleanly swapping with any conflicting action.
 */
export function remapControllerBindingNoDuplicates(
  current: ControllerBindings,
  action: keyof ControllerBindings,
  buttonIndex: number
): ControllerBindings {
  const next: ControllerBindings = {
    ...DEFAULT_CONTROLLER_BINDINGS,
    ...current,
  };
  const previousButton = next[action] ?? DEFAULT_CONTROLLER_BINDINGS[action];
  const keys = Object.keys(DEFAULT_CONTROLLER_BINDINGS) as Array<keyof ControllerBindings>;
  for (const key of keys) {
    if (key !== action && next[key] === buttonIndex) {
      next[key] = previousButton;
    }
  }
  next[action] = buttonIndex;
  return next;
}

export type AdaptiveTriggerProfile = 'off' | 'light' | 'tactical' | 'heavy';

export interface GyroConfig {
  enabled: boolean;
  controllerGyroEnabled: boolean;
  phoneGyroEnabled: boolean;
  sourcePriority: GyroSourcePriority;
  mode: GyroMode;
  preset: GyroSensitivityPreset;
  sensitivity: number; // 0.1 - 3.5 master scalar
  horizontalSensitivity: number; // 0.2 - 3.0
  verticalSensitivity: number; // 0.2 - 3.0
  adsMultiplier: number; // 0.2 - 2.0
  scopeMultiplier: number; // 0.15 - 1.5
  invertX: boolean;
  invertY: boolean;
  axisRemap: GyroAxisRemapMode;
  deadzoneDegPerSec: number; // 0 - 8 deg/s
  noiseFilter: number; // 0 - 1
  driftCorrection: boolean;
  smoothing: number; // 0 - 0.85
  responseCurve: StickResponseCurve;
  maxAngularDegPerSec: number; // 90 - 720 deg/s anti-spike clamp
  orientationMode: GyroOrientationMode;
  customEnableOnHipfire: boolean;
  customEnableOnAds: boolean;
  customEnableOnScope: boolean;
}

export const GYRO_PRESETS: Record<
  Exclude<GyroSensitivityPreset, 'custom'>,
  Partial<GyroConfig>
> = {
  beginner: {
    sensitivity: 0.7,
    horizontalSensitivity: 0.85,
    verticalSensitivity: 0.7,
    adsMultiplier: 0.65,
    scopeMultiplier: 0.45,
    deadzoneDegPerSec: 2.2,
    noiseFilter: 0.55,
    smoothing: 0.35,
    responseCurve: 's_curve',
    maxAngularDegPerSec: 280,
  },
  balanced: {
    sensitivity: 1.0,
    horizontalSensitivity: 1.0,
    verticalSensitivity: 0.85,
    adsMultiplier: 0.72,
    scopeMultiplier: 0.5,
    deadzoneDegPerSec: 1.4,
    noiseFilter: 0.38,
    smoothing: 0.22,
    responseCurve: 'linear',
    maxAngularDegPerSec: 360,
  },
  competitive: {
    sensitivity: 1.45,
    horizontalSensitivity: 1.15,
    verticalSensitivity: 0.95,
    adsMultiplier: 0.8,
    scopeMultiplier: 0.55,
    deadzoneDegPerSec: 0.8,
    noiseFilter: 0.2,
    smoothing: 0.12,
    responseCurve: 'linear',
    maxAngularDegPerSec: 480,
  },
  precision: {
    sensitivity: 0.85,
    horizontalSensitivity: 0.9,
    verticalSensitivity: 0.75,
    adsMultiplier: 0.55,
    scopeMultiplier: 0.35,
    deadzoneDegPerSec: 1.1,
    noiseFilter: 0.45,
    smoothing: 0.26,
    responseCurve: 'exponential',
    maxAngularDegPerSec: 320,
  },
};

export const DEFAULT_GYRO_CONFIG: GyroConfig = {
  enabled: false,
  controllerGyroEnabled: true,
  phoneGyroEnabled: true,
  sourcePriority: 'controller',
  mode: 'off',
  preset: 'balanced',
  sensitivity: 1.0,
  horizontalSensitivity: 1.0,
  verticalSensitivity: 0.85,
  adsMultiplier: 0.72,
  scopeMultiplier: 0.5,
  invertX: false,
  invertY: false,
  axisRemap: 'standard',
  deadzoneDegPerSec: 1.4,
  noiseFilter: 0.38,
  driftCorrection: true,
  smoothing: 0.22,
  responseCurve: 'linear',
  maxAngularDegPerSec: 360,
  orientationMode: 'auto',
  customEnableOnHipfire: false,
  customEnableOnAds: true,
  customEnableOnScope: true,
};

export interface UserConfirmedControllerRecord {
  modelId: ControllerModelId;
  confirmedAtIso: string;
  connectionMode?: ControllerConnectionMode;
}

export interface SavedPerControllerProfile {
  hardwareKey: string;
  label: string;
  updatedAtIso: string;
  leftInnerDeadzone: number;
  leftOuterDeadzone: number;
  rightInnerDeadzone: number;
  rightOuterDeadzone: number;
  stickSensitivity: number;
  horizontalStickMultiplier: number;
  verticalStickMultiplier: number;
  adsStickMultiplier: number;
  scopeStickMultiplier: number;
  responseCurve: StickResponseCurve;
  invertControllerY: boolean;
  triggerThreshold: number;
  vibrationEnabled: boolean;
  vibrationIntensity: number;
  bindings: ControllerBindings;
}

export interface ControllerConfig {
  activeGamepadIndex: number; // -1 for auto-first active
  studioViewMode?: ControllerStudioViewMode;
  leftInnerDeadzone: number;
  leftOuterDeadzone: number;
  rightInnerDeadzone: number;
  rightOuterDeadzone: number;
  stickSensitivity: number;
  horizontalStickMultiplier: number;
  verticalStickMultiplier: number;
  adsStickMultiplier?: number;
  scopeStickMultiplier?: number;
  responseCurve: StickResponseCurve;
  invertControllerY: boolean;
  triggerThreshold: number;
  vibrationEnabled: boolean;
  vibrationIntensity: number;
  vibrationDurationScale?: number;
  weaponVibration: boolean;
  weaponVibrationIntensity?: number;
  damageVibration: boolean;
  damageVibrationIntensity?: number;
  movementVibration: boolean;
  movementVibrationIntensity?: number;
  menuVibration: boolean;
  menuVibrationIntensity?: number;
  explosionVibration?: boolean;
  lowHealthVibration?: boolean;
  victoryVibration?: boolean;
  reloadVibration?: boolean;
  eliminationVibration?: boolean;
  recoilFeedback?: boolean;
  adaptiveTriggerFeedback?: boolean;
  adaptiveTriggerProfile?: AdaptiveTriggerProfile;
  bindings: ControllerBindings;
  gyro?: GyroConfig;
  lumoraMotionGun?: LumoraMotionGunConfig;
  userConfirmedModels?: Record<string, UserConfirmedControllerRecord>;
  savedControllerProfiles?: Record<string, SavedPerControllerProfile>;
}

export interface TouchButtonPosition {
  xPct: number; // 0-100 from left
  yPct: number; // 0-100 from top
  scale: number; // 0.6-1.6
  opacity?: number; // 0.15-1.0 (defaults to global buttonOpacity if omitted)
  widthPct?: number; // used for rectangular zones like lookRegion
  heightPct?: number;
  hidden?: boolean;
}

export type TouchLayoutMap = Record<TouchControlId, TouchButtonPosition>;

export type TouchAdsMode = 'toggle' | 'hold';

export interface TouchControlsConfig {
  preset: TouchPresetId;
  displayMode: TouchDisplayMode;
  leftHanded: boolean;
  adsMode: TouchAdsMode;
  autoFireMode: AutoFireMode;
  buttonScale: number;
  buttonOpacity: number;
  joystickSize: number;
  joystickDeadzone: number;
  dynamicJoystick: boolean;
  touchLookSensitivity: number;
  touchHorizontalSensitivity: number;
  touchVerticalSensitivity: number;
  touchAdsSensitivity: number;
  touchLookSmoothing: number;
  touchInvertY: boolean;
  gyroMode: GyroMode;
  gyroSensitivity: number;
  snapToGrid?: boolean;
  customLayout: TouchLayoutMap;
  savedPresets?: Record<TouchPresetId, TouchLayoutMap>;
}

/**
 * Computes the calibrated radians-per-CSS-pixel base sensitivity so that
 * dragging horizontally across roughly one-quarter of the gameplay viewport
 * rotates the camera by 90 degrees (PI / 2 radians) at 1.0x sensitivity,
 * independent of frame rate (dt) or devicePixelRatio.
 */
export function getCalibratedTouchRadiansPerPx(viewportWidth: number): number {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 800;
  const quarterViewportPx = Math.max(85, Math.min(220, safeWidth * 0.25));
  return (Math.PI * 0.5) / quarterViewportPx;
}

export interface GameSettings {
  version: number;
  playerName: string;
  playerId?: string;
  sessionToken?: string;
  hasRegisteredUsername?: boolean;
  // Theme & Appearance
  theme: ThemeId;
  customAccentColor: string;
  // Video & Viewport
  graphicsQuality: GraphicsQuality;
  resolutionTarget?: ResolutionTargetMode;
  mobileGraphicsProfile: MobileGraphicsProfile;
  adaptiveDynamicResolution: boolean;
  renderScale: number;
  fov: number;
  fpsCap: number; // 0 = uncapped, or 30, 45, 60, 90, 120, 144, 165, 240
  shadowResolution: 512 | 1024 | 2048 | 4096;
  anisotropy: 1 | 4 | 8 | 16;
  textureQuality?: 'low' | 'medium' | 'high' | 'ultra';
  effectsQuality?: 'low' | 'medium' | 'high' | 'ultra';
  animationQuality?: 'low' | 'medium' | 'high';
  environmentLod?: 'low' | 'medium' | 'high' | 'ultra';
  particleDensity?: number;
  manualDeviceProfile?:
    | 'auto'
    | 'mobile_4gb'
    | 'mobile_6gb'
    | 'mobile_8gb'
    | 'mobile_flagship'
    | 'desktop_high'
    | 'desktop_ultra';
  manualProcessorProfile?: ManualProcessorProfileId;
  customDeviceModelNote?: string;
  bloomEnabled: boolean;
  antialiasing: boolean;
  shadowsEnabled: boolean;
  particlesEnabled: boolean;
  tracersEnabled: boolean;
  // Mouse & Keyboard Controls
  mouseSensitivity: number;
  horizontalSensMultiplier: number;
  verticalSensMultiplier: number;
  adsSensitivity: number;
  invertY: boolean;
  invertX: boolean;
  toggleAds: boolean;
  toggleCrouch: boolean;
  doubleTapSprint: boolean;
  doubleTapSprintWindowMs: number;
  shiftSlideEnabled: boolean;
  // Balanced Close-Range Combat Assistance (Free Fire Style)
  autoAim: boolean;
  autoFire: boolean;
  // Crosshair (root fields kept for backwards compatibility + detailed CrosshairConfig)
  crosshairColor: string;
  crosshairSize: number;
  highContrastCrosshair: boolean;
  crosshair: CrosshairConfig;
  // Audio
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  weaponVolume: number;
  uiVolume: number;
  movementVolume: number;
  ambientVolume: number;
  muted: boolean;
  // General & Accessibility
  reducedMotion: boolean;
  reducedFlash: boolean;
  uiAnimationIntensity?: 'full' | 'balanced' | 'reduced';
  skipIntros?: boolean;
  autoOrientationHandling?: boolean;
  showDiagnostics: boolean;
  showCollisionDebug: boolean;
  showFps: boolean;
  showPing: boolean;
  showKillFeed: boolean;
  hudScale: number;
  leftHandedHud: boolean;
  colorblindMode: 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia';
  // Loadout Presets (10 Presets, 4 Weapon Slots Each)
  activeLoadoutPresetId: LoadoutPresetId;
  loadoutPresets: LoadoutPreset[];
  // Subsystems
  keybinds: KeybindConfig;
  controller: ControllerConfig;
  touch: TouchControlsConfig;
}

const STORAGE_KEY = 'operation_zero_settings_v2';

export const MAX_PRESET_NAME_LEN = 20;

export function sanitizePresetName(rawName: unknown, fallbackName = 'CUSTOM'): string {
  if (typeof rawName !== 'string') return fallbackName.slice(0, MAX_PRESET_NAME_LEN);
  const trimmed = rawName.trim();
  if (!trimmed) return fallbackName.slice(0, MAX_PRESET_NAME_LEN);
  if (
    trimmed.length > MAX_PRESET_NAME_LEN &&
    (trimmed.toUpperCase().includes('USER-CUSTOMIZABLE') ||
      trimmed.toUpperCase().startsWith('PRESET '))
  ) {
    return fallbackName.slice(0, MAX_PRESET_NAME_LEN);
  }
  return trimmed.slice(0, MAX_PRESET_NAME_LEN);
}

export function getActiveLoadoutPreset(settings: GameSettings): LoadoutPreset {
  const presets =
    Array.isArray(settings.loadoutPresets) && settings.loadoutPresets.length > 0
      ? settings.loadoutPresets
      : DEFAULT_LOADOUT_PRESETS;
  const match = presets.find((p) => p.id === settings.activeLoadoutPresetId);
  const resolved = match || presets[presets.length - 1] || DEFAULT_LOADOUT_PRESETS[9];
  return {
    ...resolved,
    name: sanitizePresetName(resolved.name, resolved.isCustom ? 'CUSTOM' : 'ASSAULT'),
  };
}

export function getActiveLoadoutSlots(
  settings: GameSettings
): [WeaponId, WeaponId, WeaponId, WeaponId] {
  const preset = getActiveLoadoutPreset(settings);
  const s = preset.slots || ['assault_rifle', 'smg', 'sniper_rifle', 'shotgun'];
  return [
    WEAPONS[s[0]] ? s[0] : 'assault_rifle',
    WEAPONS[s[1]] ? s[1] : 'smg',
    WEAPONS[s[2]] ? s[2] : 'sniper_rifle',
    WEAPONS[s[3]] ? s[3] : 'shotgun',
  ];
}

const SMART_RETICLE_DEFAULTS = {
  targetAcquiredColor: '#ef4444',
  headshotColor: '#f59e0b',
  outOfRangeColor: '#94a3b8',
  targetAcquisitionFeedback: true,
  rangeIndicatorFeedback: true,
  occludedTargetIndicator: true,
  targetHighlight: true,
  hitmarkerEnabled: true,
  headshotIndicatorEnabled: true,
};

export const CROSSHAIR_PRESETS: Record<
  Exclude<CrosshairPresetId, 'custom'>,
  Omit<CrosshairConfig, 'preset'>
> = {
  precision: {
    color: '#06b6d4',
    ...SMART_RETICLE_DEFAULTS,
    opacity: 0.95,
    centerDot: true,
    centerDotSize: 1.5,
    dynamicSpread: true,
    outline: true,
    outlineThickness: 1,
    outlineOpacity: 0.75,
    lineThickness: 2,
    lineLength: 8,
    innerSpacing: 4,
  },
  minimal: {
    color: '#f8fafc',
    ...SMART_RETICLE_DEFAULTS,
    opacity: 0.85,
    centerDot: false,
    centerDotSize: 1.5,
    dynamicSpread: false,
    outline: false,
    outlineThickness: 1,
    outlineOpacity: 0.5,
    lineThickness: 1.5,
    lineLength: 5,
    innerSpacing: 3,
  },
  classic: {
    color: '#22c55e',
    ...SMART_RETICLE_DEFAULTS,
    opacity: 1.0,
    centerDot: true,
    centerDotSize: 2,
    dynamicSpread: true,
    outline: true,
    outlineThickness: 1.5,
    outlineOpacity: 0.85,
    lineThickness: 2.2,
    lineLength: 11,
    innerSpacing: 5,
  },
  compact: {
    color: '#38bdf8',
    ...SMART_RETICLE_DEFAULTS,
    opacity: 0.95,
    centerDot: false,
    centerDotSize: 1.5,
    dynamicSpread: true,
    outline: true,
    outlineThickness: 1,
    outlineOpacity: 0.8,
    lineThickness: 2,
    lineLength: 6,
    innerSpacing: 2,
  },
  high_visibility: {
    color: '#facc15',
    ...SMART_RETICLE_DEFAULTS,
    opacity: 1.0,
    centerDot: true,
    centerDotSize: 2.5,
    dynamicSpread: true,
    outline: true,
    outlineThickness: 2,
    outlineOpacity: 0.95,
    lineThickness: 3,
    lineLength: 12,
    innerSpacing: 5,
  },
  dot_only: {
    color: '#f43f5e',
    ...SMART_RETICLE_DEFAULTS,
    opacity: 1.0,
    centerDot: true,
    centerDotSize: 3.2,
    dynamicSpread: false,
    outline: true,
    outlineThickness: 1.5,
    outlineOpacity: 0.9,
    lineThickness: 0,
    lineLength: 0,
    innerSpacing: 4,
  },
};

export const TOUCH_LAYOUT_PRESETS: Record<TouchPresetId, TouchLayoutMap> = {
  classic: {
    fire: { xPct: 83, yPct: 66, scale: 1.18, opacity: 0.92 },
    ads: { xPct: 69, yPct: 56, scale: 0.98, opacity: 0.88 },
    jump: { xPct: 93, yPct: 48, scale: 0.98, opacity: 0.88 },
    slide: { xPct: 71, yPct: 82, scale: 0.94, opacity: 0.88 },
    crouch: { xPct: 92, yPct: 78, scale: 0.88, opacity: 0.85 },
    reload: { xPct: 76, yPct: 40, scale: 0.9, opacity: 0.86 },
    swap: { xPct: 58, yPct: 84, scale: 0.88, opacity: 0.86 },
    joystick: { xPct: 16, yPct: 70, scale: 1.0, opacity: 0.88 },
    lookRegion: { xPct: 73, yPct: 52, scale: 1.0, opacity: 0.35, widthPct: 50, heightPct: 84 },
    weaponSlots: { xPct: 50, yPct: 91, scale: 1.0, opacity: 0.92 },
    pause: { xPct: 93, yPct: 8, scale: 1.0, opacity: 0.9 },
    scoreboard: { xPct: 83, yPct: 8, scale: 1.0, opacity: 0.9 },
    vitality: { xPct: 16, yPct: 91, scale: 1.0, opacity: 0.94 },
    ammo: { xPct: 84, yPct: 91, scale: 1.0, opacity: 0.94 },
  },
  competitive: {
    fire: { xPct: 83, yPct: 65, scale: 1.22, opacity: 0.92 },
    ads: { xPct: 92, yPct: 44, scale: 1.02, opacity: 0.9 },
    jump: { xPct: 78, yPct: 41, scale: 0.98, opacity: 0.88 },
    slide: { xPct: 70, yPct: 59, scale: 0.96, opacity: 0.88 },
    crouch: { xPct: 92, yPct: 78, scale: 0.88, opacity: 0.85 },
    reload: { xPct: 66, yPct: 41, scale: 0.9, opacity: 0.86 },
    swap: { xPct: 72, yPct: 82, scale: 0.88, opacity: 0.86 },
    joystick: { xPct: 17, yPct: 68, scale: 1.04, opacity: 0.9 },
    lookRegion: { xPct: 72, yPct: 50, scale: 1.0, opacity: 0.35, widthPct: 54, heightPct: 86 },
    weaponSlots: { xPct: 50, yPct: 91, scale: 1.0, opacity: 0.94 },
    pause: { xPct: 93, yPct: 8, scale: 1.0, opacity: 0.9 },
    scoreboard: { xPct: 83, yPct: 8, scale: 1.0, opacity: 0.9 },
    vitality: { xPct: 16, yPct: 91, scale: 1.0, opacity: 0.94 },
    ammo: { xPct: 84, yPct: 91, scale: 1.0, opacity: 0.94 },
  },
  claw: {
    fire: { xPct: 18, yPct: 28, scale: 1.22, opacity: 0.92 },
    ads: { xPct: 88, yPct: 38, scale: 1.06, opacity: 0.9 },
    jump: { xPct: 92, yPct: 56, scale: 1.0, opacity: 0.88 },
    slide: { xPct: 80, yPct: 68, scale: 0.98, opacity: 0.88 },
    crouch: { xPct: 92, yPct: 78, scale: 0.88, opacity: 0.85 },
    reload: { xPct: 74, yPct: 46, scale: 0.92, opacity: 0.86 },
    swap: { xPct: 68, yPct: 82, scale: 0.9, opacity: 0.86 },
    joystick: { xPct: 17, yPct: 72, scale: 1.04, opacity: 0.9 },
    lookRegion: { xPct: 73, yPct: 54, scale: 1.0, opacity: 0.35, widthPct: 52, heightPct: 84 },
    weaponSlots: { xPct: 50, yPct: 91, scale: 1.0, opacity: 0.92 },
    pause: { xPct: 94, yPct: 8, scale: 0.95, opacity: 0.9 },
    scoreboard: { xPct: 85, yPct: 8, scale: 0.95, opacity: 0.9 },
    vitality: { xPct: 16, yPct: 91, scale: 1.0, opacity: 0.94 },
    ammo: { xPct: 84, yPct: 91, scale: 1.0, opacity: 0.94 },
  },
  tactical: {
    fire: { xPct: 85, yPct: 62, scale: 1.2, opacity: 0.92 },
    ads: { xPct: 15, yPct: 32, scale: 1.08, opacity: 0.9 },
    jump: { xPct: 92, yPct: 42, scale: 0.98, opacity: 0.88 },
    slide: { xPct: 73, yPct: 76, scale: 0.96, opacity: 0.88 },
    crouch: { xPct: 92, yPct: 78, scale: 0.88, opacity: 0.84 },
    reload: { xPct: 72, yPct: 44, scale: 0.92, opacity: 0.86 },
    swap: { xPct: 58, yPct: 84, scale: 0.88, opacity: 0.86 },
    joystick: { xPct: 17, yPct: 72, scale: 1.02, opacity: 0.9 },
    lookRegion: { xPct: 73, yPct: 52, scale: 1.0, opacity: 0.35, widthPct: 52, heightPct: 84 },
    weaponSlots: { xPct: 50, yPct: 91, scale: 1.0, opacity: 0.92 },
    pause: { xPct: 93, yPct: 8, scale: 1.0, opacity: 0.9 },
    scoreboard: { xPct: 83, yPct: 8, scale: 1.0, opacity: 0.9 },
    vitality: { xPct: 16, yPct: 91, scale: 1.0, opacity: 0.94 },
    ammo: { xPct: 84, yPct: 91, scale: 1.0, opacity: 0.94 },
  },
  ergonomic: {
    fire: { xPct: 82, yPct: 68, scale: 1.2, opacity: 0.9 },
    ads: { xPct: 68, yPct: 58, scale: 1.0, opacity: 0.88 },
    jump: { xPct: 92, yPct: 50, scale: 0.98, opacity: 0.88 },
    slide: { xPct: 79, yPct: 44, scale: 0.94, opacity: 0.88 },
    crouch: { xPct: 92, yPct: 80, scale: 0.88, opacity: 0.84 },
    reload: { xPct: 67, yPct: 42, scale: 0.9, opacity: 0.86 },
    swap: { xPct: 68, yPct: 82, scale: 0.88, opacity: 0.86 },
    joystick: { xPct: 18, yPct: 69, scale: 1.04, opacity: 0.9 },
    lookRegion: { xPct: 72, yPct: 52, scale: 1.0, opacity: 0.35, widthPct: 52, heightPct: 84 },
    weaponSlots: { xPct: 50, yPct: 91, scale: 1.0, opacity: 0.92 },
    pause: { xPct: 93, yPct: 8, scale: 1.0, opacity: 0.9 },
    scoreboard: { xPct: 83, yPct: 8, scale: 1.0, opacity: 0.9 },
    vitality: { xPct: 16, yPct: 91, scale: 1.0, opacity: 0.94 },
    ammo: { xPct: 84, yPct: 91, scale: 1.0, opacity: 0.94 },
  },
  custom: {
    fire: { xPct: 83, yPct: 66, scale: 1.18, opacity: 0.92 },
    ads: { xPct: 69, yPct: 56, scale: 0.98, opacity: 0.88 },
    jump: { xPct: 93, yPct: 48, scale: 0.98, opacity: 0.88 },
    slide: { xPct: 71, yPct: 82, scale: 0.94, opacity: 0.88 },
    crouch: { xPct: 92, yPct: 78, scale: 0.88, opacity: 0.85 },
    reload: { xPct: 76, yPct: 40, scale: 0.9, opacity: 0.86 },
    swap: { xPct: 58, yPct: 84, scale: 0.88, opacity: 0.86 },
    joystick: { xPct: 16, yPct: 70, scale: 1.0, opacity: 0.88 },
    lookRegion: { xPct: 73, yPct: 52, scale: 1.0, opacity: 0.35, widthPct: 50, heightPct: 84 },
    weaponSlots: { xPct: 50, yPct: 91, scale: 1.0, opacity: 0.92 },
    pause: { xPct: 93, yPct: 8, scale: 1.0, opacity: 0.9 },
    scoreboard: { xPct: 83, yPct: 8, scale: 1.0, opacity: 0.9 },
    vitality: { xPct: 16, yPct: 91, scale: 1.0, opacity: 0.94 },
    ammo: { xPct: 84, yPct: 91, scale: 1.0, opacity: 0.94 },
  },
};

export function getActiveTouchLayout(touch: TouchControlsConfig): TouchLayoutMap {
  const presetId: TouchPresetId = touch.preset || 'classic';
  const defaultMap = TOUCH_LAYOUT_PRESETS[presetId] || TOUCH_LAYOUT_PRESETS.classic;
  const savedForPreset =
    presetId === 'custom'
      ? touch.customLayout
      : touch.savedPresets?.[presetId] || defaultMap;
  const merged = {} as TouchLayoutMap;
  for (const key of Object.keys(TOUCH_LAYOUT_PRESETS.classic) as TouchControlId[]) {
    merged[key] = {
      ...defaultMap[key],
      ...(savedForPreset?.[key] || {}),
    };
  }
  return merged;
}

const ACTION_OVERLAP_CHECK_IDS: TouchControlId[] = [
  'fire',
  'ads',
  'jump',
  'slide',
  'crouch',
  'reload',
  'swap',
  'joystick',
];

export function detectTouchLayoutOverlaps(
  layout: TouchLayoutMap
): Array<{ a: TouchControlId; b: TouchControlId }> {
  const overlaps: Array<{ a: TouchControlId; b: TouchControlId }> = [];
  for (let i = 0; i < ACTION_OVERLAP_CHECK_IDS.length; i++) {
    for (let j = i + 1; j < ACTION_OVERLAP_CHECK_IDS.length; j++) {
      const idA = ACTION_OVERLAP_CHECK_IDS[i];
      const idB = ACTION_OVERLAP_CHECK_IDS[j];
      const a = layout[idA];
      const b = layout[idB];
      if (!a || !b || a.hidden || b.hidden) continue;
      const radA = (idA === 'joystick' ? 8.5 : idA === 'fire' ? 6.2 : 4.8) * (a.scale || 1);
      const radB = (idB === 'joystick' ? 8.5 : idB === 'fire' ? 6.2 : 4.8) * (b.scale || 1);
      const dist = Math.hypot(a.xPct - b.xPct, a.yPct - b.yPct);
      if (dist < (radA + radB) * 0.78) {
        overlaps.push({ a: idA, b: idB });
      }
    }
  }
  return overlaps;
}

export const DEFAULT_SETTINGS: GameSettings = {
  version: 6,
  playerName: 'VANGUARD_01',
  playerId: '',
  sessionToken: '',
  hasRegisteredUsername: false,
  theme: 'zero_cyan',
  customAccentColor: '#06b6d4',
  graphicsQuality: 'auto',
  resolutionTarget: 'auto',
  mobileGraphicsProfile: 'balanced',
  adaptiveDynamicResolution: true,
  renderScale: 1.0,
  fov: 75,
  fpsCap: 0,
  shadowResolution: 1024,
  anisotropy: 4,
  bloomEnabled: true,
  antialiasing: true,
  shadowsEnabled: true,
  particlesEnabled: true,
  tracersEnabled: true,
  mouseSensitivity: 1.0,
  horizontalSensMultiplier: 1.0,
  verticalSensMultiplier: 1.0,
  adsSensitivity: 0.68,
  invertY: false,
  invertX: false,
  toggleAds: false,
  toggleCrouch: false,
  doubleTapSprint: true,
  doubleTapSprintWindowMs: 260,
  shiftSlideEnabled: true,
  autoAim: true,
  autoFire: true,
  crosshairColor: '#06b6d4',
  crosshairSize: 8,
  highContrastCrosshair: false,
  crosshair: {
    preset: 'precision',
    ...CROSSHAIR_PRESETS.precision,
  },
  masterVolume: 0.75,
  musicVolume: 0.5,
  sfxVolume: 0.85,
  weaponVolume: 0.9,
  uiVolume: 0.7,
  movementVolume: 0.75,
  ambientVolume: 0.45,
  muted: false,
  reducedMotion: false,
  reducedFlash: false,
  uiAnimationIntensity: 'full',
  skipIntros: false,
  autoOrientationHandling: true,
  textureQuality: 'high',
  effectsQuality: 'high',
  animationQuality: 'high',
  environmentLod: 'high',
  particleDensity: 1.0,
  manualDeviceProfile: 'auto',
  manualProcessorProfile: 'auto',
  customDeviceModelNote: '',
  showDiagnostics: false,
  showCollisionDebug: false,
  showFps: true,
  showPing: true,
  showKillFeed: true,
  hudScale: 1.0,
  leftHandedHud: false,
  colorblindMode: 'none',
  activeLoadoutPresetId: 'preset_10',
  loadoutPresets: structuredClone(DEFAULT_LOADOUT_PRESETS),
  keybinds: {
    forward: 'KeyW',
    backward: 'KeyS',
    left: 'KeyA',
    right: 'KeyD',
    jump: 'Space',
    sprint: 'ShiftLeft',
    crouch: 'KeyC',
    slide: 'KeyE',
    reload: 'KeyR',
    weapon1: 'Digit1',
    weapon2: 'Digit2',
    weapon3: 'Digit3',
    weapon4: 'Digit4',
    inspect: 'KeyF',
    ultraArmory: 'KeyU',
  },
  controller: {
    activeGamepadIndex: -1,
    leftInnerDeadzone: 0.12,
    leftOuterDeadzone: 0.95,
    rightInnerDeadzone: 0.1,
    rightOuterDeadzone: 0.95,
    studioViewMode: 'basic',
    stickSensitivity: 1.2,
    horizontalStickMultiplier: 1.0,
    verticalStickMultiplier: 0.85,
    adsStickMultiplier: 0.72,
    scopeStickMultiplier: 0.52,
    responseCurve: 'exponential',
    invertControllerY: false,
    triggerThreshold: 0.35,
    vibrationEnabled: true,
    vibrationIntensity: 0.8,
    vibrationDurationScale: 1.0,
    weaponVibration: true,
    weaponVibrationIntensity: 1.0,
    damageVibration: true,
    damageVibrationIntensity: 1.0,
    movementVibration: true,
    movementVibrationIntensity: 0.85,
    menuVibration: true,
    menuVibrationIntensity: 0.65,
    explosionVibration: true,
    lowHealthVibration: true,
    victoryVibration: true,
    reloadVibration: true,
    eliminationVibration: true,
    recoilFeedback: true,
    adaptiveTriggerFeedback: true,
    adaptiveTriggerProfile: 'tactical',
    bindings: {
      ...DEFAULT_CONTROLLER_BINDINGS,
    },
    gyro: {
      ...DEFAULT_GYRO_CONFIG,
    },
    lumoraMotionGun: cloneLumoraMotionGunConfig(DEFAULT_LUMORA_MOTION_GUN_CONFIG),
    userConfirmedModels: {},
    savedControllerProfiles: {},
  },
  touch: {
    preset: 'classic',
    displayMode: 'auto',
    leftHanded: false,
    adsMode: 'toggle',
    autoFireMode: 'close_range',
    buttonScale: 1.0,
    buttonOpacity: 0.85,
    joystickSize: 124,
    joystickDeadzone: 0.1,
    dynamicJoystick: false,
    touchLookSensitivity: 1.25,
    touchHorizontalSensitivity: 1.0,
    touchVerticalSensitivity: 1.0,
    touchAdsSensitivity: 0.65,
    touchLookSmoothing: 0.15,
    touchInvertY: false,
    gyroMode: 'off',
    gyroSensitivity: 1.0,
    snapToGrid: false,
    customLayout: structuredClone(TOUCH_LAYOUT_PRESETS.custom),
    savedPresets: {
      classic: structuredClone(TOUCH_LAYOUT_PRESETS.classic),
      competitive: structuredClone(TOUCH_LAYOUT_PRESETS.competitive),
      claw: structuredClone(TOUCH_LAYOUT_PRESETS.claw),
      tactical: structuredClone(TOUCH_LAYOUT_PRESETS.tactical),
      ergonomic: structuredClone(TOUCH_LAYOUT_PRESETS.ergonomic),
      custom: structuredClone(TOUCH_LAYOUT_PRESETS.custom),
    },
  },
};

export class SettingsManager {
  public static load(): GameSettings {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return structuredClone(DEFAULT_SETTINGS);
      }
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem('operation_zero_settings_v1');
      if (!raw) return structuredClone(DEFAULT_SETTINGS);
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      const isCurrentTouchVersion = (parsed.version ?? 0) >= 6;
      const mergedCustomLayout: TouchLayoutMap = {
        ...TOUCH_LAYOUT_PRESETS.custom,
        ...(isCurrentTouchVersion ? parsed.touch?.customLayout || {} : {}),
      };
      const mergedSavedPresets: Record<TouchPresetId, TouchLayoutMap> = {
        classic: {
          ...TOUCH_LAYOUT_PRESETS.classic,
          ...(isCurrentTouchVersion ? parsed.touch?.savedPresets?.classic || {} : {}),
        },
        competitive: {
          ...TOUCH_LAYOUT_PRESETS.competitive,
          ...(isCurrentTouchVersion ? parsed.touch?.savedPresets?.competitive || {} : {}),
        },
        claw: {
          ...TOUCH_LAYOUT_PRESETS.claw,
          ...(isCurrentTouchVersion ? parsed.touch?.savedPresets?.claw || {} : {}),
        },
        tactical: {
          ...TOUCH_LAYOUT_PRESETS.tactical,
          ...(isCurrentTouchVersion ? parsed.touch?.savedPresets?.tactical || {} : {}),
        },
        ergonomic: {
          ...TOUCH_LAYOUT_PRESETS.ergonomic,
          ...(isCurrentTouchVersion ? parsed.touch?.savedPresets?.ergonomic || {} : {}),
        },
        custom: {
          ...TOUCH_LAYOUT_PRESETS.custom,
          ...(isCurrentTouchVersion ? parsed.touch?.savedPresets?.custom || mergedCustomLayout : {}),
        },
      };
      const mergedLoadoutPresets: LoadoutPreset[] = DEFAULT_LOADOUT_PRESETS.map((defPreset) => {
        const userPreset = Array.isArray(parsed.loadoutPresets)
          ? parsed.loadoutPresets.find((p) => p.id === defPreset.id)
          : undefined;
        if (!userPreset || !Array.isArray(userPreset.slots) || userPreset.slots.length < 4) {
          return structuredClone(defPreset);
        }
        return {
          ...defPreset,
          ...userPreset,
          name: sanitizePresetName(userPreset.name, defPreset.name),
          slots: [
            WEAPONS[userPreset.slots[0]] ? userPreset.slots[0] : defPreset.slots[0],
            WEAPONS[userPreset.slots[1]] ? userPreset.slots[1] : defPreset.slots[1],
            WEAPONS[userPreset.slots[2]] ? userPreset.slots[2] : defPreset.slots[2],
            WEAPONS[userPreset.slots[3]] ? userPreset.slots[3] : defPreset.slots[3],
          ],
        };
      });
      const loaded: GameSettings = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        autoAim: typeof parsed.autoAim === 'boolean' ? parsed.autoAim : DEFAULT_SETTINGS.autoAim,
        autoFire: typeof parsed.autoFire === 'boolean' ? parsed.autoFire : DEFAULT_SETTINGS.autoFire,
        theme: parsed.theme || DEFAULT_SETTINGS.theme,
        customAccentColor: sanitizeHexColor(
          parsed.customAccentColor,
          DEFAULT_SETTINGS.customAccentColor
        ),
        activeLoadoutPresetId: parsed.activeLoadoutPresetId || DEFAULT_SETTINGS.activeLoadoutPresetId,
        loadoutPresets: mergedLoadoutPresets,
        crosshair: {
          ...DEFAULT_SETTINGS.crosshair,
          ...(parsed.crosshair || {}),
        },
        keybinds: {
          ...DEFAULT_SETTINGS.keybinds,
          ...(parsed.keybinds || {}),
        },
        controller: {
          ...DEFAULT_SETTINGS.controller,
          ...(parsed.controller || {}),
          bindings: {
            ...DEFAULT_SETTINGS.controller.bindings,
            ...(parsed.controller?.bindings || {}),
          },
          gyro: {
            ...DEFAULT_GYRO_CONFIG,
            ...(parsed.controller?.gyro || {}),
          },
          lumoraMotionGun: cloneLumoraMotionGunConfig(parsed.controller?.lumoraMotionGun),
          userConfirmedModels: {
            ...(parsed.controller?.userConfirmedModels || {}),
          },
          savedControllerProfiles: {
            ...(parsed.controller?.savedControllerProfiles || {}),
          },
        },
        touch: {
          ...DEFAULT_SETTINGS.touch,
          ...(parsed.touch || {}),
          customLayout: mergedCustomLayout,
          savedPresets: mergedSavedPresets,
        },
      };
      applyThemeToDocument(loaded.theme, loaded.customAccentColor);
      return loaded;
    } catch {
      return structuredClone(DEFAULT_SETTINGS);
    }
  }

  public static save(settings: GameSettings): void {
    try {
      applyThemeToDocument(settings.theme, settings.customAccentColor);
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      }
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }
}

export type AdaptivePerformanceTier = 'ultra' | 'high' | 'balanced' | 'low_memory';

export interface DevicePerformanceReport {
  tier: AdaptivePerformanceTier;
  deviceMemoryGb: number;
  hardwareConcurrency: number;
  isLowMemoryDevice: boolean;
  isMobile: boolean;
}

/**
 * Pure deterministic classifier for device performance tier from RAM, CPU cores, and mobile status.
 * Devices with < 6 GB RAM (or mobile devices with <= 4 cores) are classified into 'low_memory' to
 * protect frame timing during multi-explosion combat.
 */
export function classifyPerformanceTierFromSpecs(
  deviceMemoryGb: number,
  hardwareConcurrency: number,
  isMobile: boolean
): AdaptivePerformanceTier {
  const ram = Number.isFinite(deviceMemoryGb) && deviceMemoryGb > 0 ? deviceMemoryGb : 8;
  const cores =
    Number.isFinite(hardwareConcurrency) && hardwareConcurrency > 0 ? hardwareConcurrency : 4;

  if (ram < 6 || (isMobile && (ram <= 6 || cores <= 4))) {
    return 'low_memory';
  }
  if (isMobile || ram <= 6 || cores <= 4) {
    return 'balanced';
  }
  if (ram >= 12 && cores >= 8) {
    return 'ultra';
  }
  return 'high';
}

export function detectDevicePerformanceTier(): DevicePerformanceReport {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      tier: 'high',
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      isLowMemoryDevice: false,
      isMobile: false,
    };
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const isMobile =
    window.innerWidth < 1024 ||
    window.innerHeight <= 560 ||
    (nav.maxTouchPoints ?? 0) > 1;
  const deviceMemoryGb =
    typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0
      ? nav.deviceMemory
      : isMobile
      ? 4
      : 8;
  const hardwareConcurrency =
    typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0
      ? nav.hardwareConcurrency
      : 4;
  const tier = classifyPerformanceTierFromSpecs(deviceMemoryGb, hardwareConcurrency, isMobile);
  return {
    tier,
    deviceMemoryGb,
    hardwareConcurrency,
    isLowMemoryDevice: tier === 'low_memory',
    isMobile,
  };
}

export interface DynamicScalerState {
  tier: AdaptivePerformanceTier;
  renderScale: number;
  particleBudgetScale: number;
  maxExplosionLights: number;
  highFrameTimeAccumSec: number;
  lowFrameTimeAccumSec: number;
  cooldownSec: number;
}

export function createInitialDynamicScalerState(
  initialTier: AdaptivePerformanceTier = 'high'
): DynamicScalerState {
  const isLowMem = initialTier === 'low_memory';
  const isBal = initialTier === 'balanced';
  return {
    tier: initialTier,
    renderScale: isLowMem ? 0.8 : isBal ? 0.9 : 1.0,
    particleBudgetScale: isLowMem ? 0.35 : isBal ? 0.6 : initialTier === 'high' ? 0.85 : 1.0,
    maxExplosionLights: isLowMem ? 0 : isBal ? 1 : 2,
    highFrameTimeAccumSec: 0,
    lowFrameTimeAccumSec: 0,
    cooldownSec: 0,
  };
}

/**
 * Hysteresis-protected dynamic performance scaler.
 * - Steps down quality when rolling frameTimeMs > 22.5ms (< 44 FPS) sustained for >= 0.55s.
 * - Restores quality gradually when rolling frameTimeMs < 15.2ms (> 65 FPS) sustained for >= 2.4s.
 * - Enforces a cooldown between transitions to prevent visual oscillation.
 */
export function stepDynamicPerformanceScaler(
  state: DynamicScalerState,
  frameTimeMs: number,
  dtSec: number,
  maxAllowedTier: AdaptivePerformanceTier = 'ultra'
): DynamicScalerState {
  const tierOrder: AdaptivePerformanceTier[] = ['low_memory', 'balanced', 'high', 'ultra'];
  const maxIdx = tierOrder.indexOf(maxAllowedTier);
  let curIdx = Math.min(maxIdx, Math.max(0, tierOrder.indexOf(state.tier)));
  const dt = Math.max(0.001, Math.min(0.25, dtSec));

  let cooldownSec = Math.max(0, state.cooldownSec - dt);
  let highAccum = state.highFrameTimeAccumSec;
  let lowAccum = state.lowFrameTimeAccumSec;

  if (frameTimeMs > 22.5) {
    highAccum += dt;
    lowAccum = Math.max(0, lowAccum - dt * 2);
  } else if (frameTimeMs < 15.2) {
    lowAccum += dt;
    highAccum = Math.max(0, highAccum - dt * 2);
  } else {
    highAccum = Math.max(0, highAccum - dt);
    lowAccum = Math.max(0, lowAccum - dt);
  }

  if (cooldownSec <= 0) {
    if (highAccum >= 0.55 && curIdx > 0) {
      curIdx -= 1;
      highAccum = 0;
      lowAccum = 0;
      cooldownSec = 1.5;
    } else if (lowAccum >= 2.4 && curIdx < maxIdx) {
      curIdx += 1;
      highAccum = 0;
      lowAccum = 0;
      cooldownSec = 2.5;
    }
  }

  const nextTier = tierOrder[curIdx];
  const isLowMem = nextTier === 'low_memory';
  const isBal = nextTier === 'balanced';
  return {
    tier: nextTier,
    renderScale: isLowMem ? 0.78 : isBal ? 0.88 : 1.0,
    particleBudgetScale: isLowMem ? 0.35 : isBal ? 0.6 : nextTier === 'high' ? 0.85 : 1.0,
    maxExplosionLights: isLowMem ? 0 : isBal ? 1 : 2,
    highFrameTimeAccumSec: highAccum,
    lowFrameTimeAccumSec: lowAccum,
    cooldownSec,
  };
}

