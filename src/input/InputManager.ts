import { WEAPONS, WeaponId } from '../../shared/weapons';
import {
  ControllerConfig,
  ControllerConnectionMode,
  ControllerModelId,
  GameSettings,
  StickResponseCurve,
  UserConfirmedControllerRecord,
} from '../core/SettingsManager';
import { GyroManager } from './GyroEngine';
import {
  createLumoraFilterState,
  processLumoraMotionGunFrame,
  resetLumoraFilterState,
  resolveMotionAimAuthority,
} from './LumoraMotionGun';

export type ActiveInputScheme = 'keyboard_mouse' | 'gamepad' | 'touch';

export interface StickVector {
  x: number;
  y: number;
  magnitude: number;
}

/**
 * Pure, deterministic radial deadzone + response curve processor for analog sticks.
 */
export function applyRadialDeadzoneAndCurve(
  rawX: number,
  rawY: number,
  innerDeadzone: number,
  outerDeadzone: number,
  curve: StickResponseCurve
): StickVector {
  const inDz = Math.max(0, Math.min(0.45, innerDeadzone));
  const outDz = Math.max(inDz + 0.1, Math.min(1.0, outerDeadzone));
  const mag = Math.hypot(rawX, rawY);

  if (mag <= inDz || mag < 1e-5) {
    return { x: 0, y: 0, magnitude: 0 };
  }

  const normalized = Math.min(1.0, (mag - inDz) / (outDz - inDz));
  let curved = normalized;
  if (curve === 'exponential') {
    curved = Math.pow(normalized, 1.65);
  } else if (curve === 's_curve') {
    curved = normalized * normalized * (3 - 2 * normalized);
  }

  const nx = rawX / mag;
  const ny = rawY / mag;
  return {
    x: nx * curved,
    y: ny * curved,
    magnitude: curved,
  };
}

export interface CalibrationRecommendation {
  recommendedInnerDeadzone: number;
  maxRestDrift: number;
  driftDetected: boolean;
  summary: string;
}

/**
 * Pure deadzone calibration analyzer from observed neutral stick samples.
 */
export function recommendDeadzoneFromSamples(
  restSamples: Array<{ x: number; y: number }>
): CalibrationRecommendation {
  if (!restSamples.length) {
    return {
      recommendedInnerDeadzone: 0.1,
      maxRestDrift: 0,
      driftDetected: false,
      summary: 'No resting samples recorded. Default 0.10 deadzone recommended.',
    };
  }

  let maxDrift = 0;
  for (const s of restSamples) {
    const m = Math.hypot(s.x, s.y);
    if (m > maxDrift) maxDrift = m;
  }

  const recommended = Math.min(0.35, Math.max(0.06, Math.round((maxDrift + 0.035) * 100) / 100));
  const driftDetected = maxDrift > 0.14;

  return {
    recommendedInnerDeadzone: recommended,
    maxRestDrift: Math.round(maxDrift * 1000) / 1000,
    driftDetected,
    summary: driftDetected
      ? `Observed resting offset of ${(maxDrift * 100).toFixed(1)}%. Recommended inner deadzone: ${recommended.toFixed(2)}.`
      : `Stick neutral return is clean (${(maxDrift * 100).toFixed(1)}% offset). Recommended inner deadzone: ${recommended.toFixed(2)}.`,
  };
}

export type ControllerFamily =
  | 'playstation_dualsense'
  | 'playstation_dualshock'
  | 'xbox'
  | 'nintendo'
  | 'cosmic_byte_lumora'
  | 'generic_asymmetrical'
  | 'generic_symmetrical'
  | 'generic_bluetooth'
  | 'generic_usb'
  | 'generic';

export type IdentificationConfidence =
  | 'verified_exact'
  | 'verified_family'
  | 'generic_driver'
  | 'unknown';

export type ModelProfileSource =
  | 'auto_verified'
  | 'user_confirmed'
  | 'driver_reported'
  | 'unknown';

export interface ControllerHardwareSpec {
  modelId: ControllerModelId;
  displayName: string;
  shortLabel: string;
  family: ControllerFamily;
  stickLayout: 'asymmetrical' | 'symmetrical';
  hasBuiltInGyroHardware: boolean;
  hasMechanicalTriggerLocks: boolean;
  hasElectronicAdaptiveTriggers: boolean;
  hasRearPaddles: boolean;
  rearPaddleLabels?: [string, string];
  hasFrontUtilityButtons?: boolean;
  frontUtilityLabels?: string[];
  connectivityNotes: Record<ControllerConnectionMode, string>;
}

/**
 * Verified manufacturer specifications for Cosmic Byte Lumora (Tri-Mode).
 * Never claims electronic adaptive triggers; accurately documents mechanical trigger locks
 * and OS/browser XInput visibility limitations.
 */
export const COSMIC_BYTE_LUMORA_SPEC: ControllerHardwareSpec = {
  modelId: 'cosmic_byte_lumora',
  displayName: 'Cosmic Byte Lumora',
  shortLabel: 'LUMORA',
  family: 'cosmic_byte_lumora',
  stickLayout: 'asymmetrical',
  hasBuiltInGyroHardware: true,
  hasMechanicalTriggerLocks: true,
  hasElectronicAdaptiveTriggers: false,
  hasRearPaddles: true,
  rearPaddleLabels: ['ML', 'MR'],
  hasFrontUtilityButtons: true,
  frontUtilityLabels: ['TURBO', 'MACRO'],
  connectivityNotes: {
    wired_usb:
      'Wired USB-C (1000Hz): OS usually enumerates as generic Xbox 360 / XInput gamepad. Dual-rumble & Hall-effect analog triggers work; 6-axis gyro is hidden by Windows XInput.',
    wireless_24ghz:
      '2.4 GHz USB Dongle (1000Hz): OS usually enumerates as generic Xbox 360 / XInput gamepad. Dual-rumble & analog triggers work; 6-axis gyro is hidden by XInput.',
    bluetooth:
      'Bluetooth Mode: Android/iOS/PC HID profile. Button mapping is standard; WebHID motion inspection may vary by OS & Bluetooth stack.',
    unknown:
      'Tri-Mode (Wired USB-C / 2.4 GHz Dongle / Bluetooth): Select your active mode for accurate capability notes.',
  },
};

export const MANUAL_CONTROLLER_MODELS: Array<{
  id: ControllerModelId;
  label: string;
  family: ControllerFamily;
  shortLabel: string;
  hasGyroHardware: boolean;
  hasMechanicalTriggerLocks?: boolean;
  hasElectronicAdaptiveTriggers?: boolean;
}> = [
  {
    id: 'cosmic_byte_lumora',
    label: 'Cosmic Byte Lumora',
    family: 'cosmic_byte_lumora',
    shortLabel: 'LUMORA',
    hasGyroHardware: true,
    hasMechanicalTriggerLocks: true,
    hasElectronicAdaptiveTriggers: false,
  },
  {
    id: 'xbox_wireless',
    label: 'Xbox Wireless Controller',
    family: 'xbox',
    shortLabel: 'XBOX',
    hasGyroHardware: false,
  },
  {
    id: 'xbox_360',
    label: 'Xbox 360 Controller',
    family: 'xbox',
    shortLabel: 'XBOX 360',
    hasGyroHardware: false,
  },
  {
    id: 'playstation_dualsense',
    label: 'PlayStation DualSense',
    family: 'playstation_dualsense',
    shortLabel: 'DUALSENSE',
    hasGyroHardware: true,
    hasElectronicAdaptiveTriggers: true,
  },
  {
    id: 'playstation_dualshock4',
    label: 'PlayStation DualShock 4',
    family: 'playstation_dualshock',
    shortLabel: 'DUALSHOCK 4',
    hasGyroHardware: true,
  },
  {
    id: 'nintendo_switch_pro',
    label: 'Nintendo Switch Pro Controller',
    family: 'nintendo',
    shortLabel: 'NINTENDO',
    hasGyroHardware: true,
  },
  {
    id: 'other_supported',
    label: 'Other Supported Controller',
    family: 'generic_asymmetrical',
    shortLabel: 'GAMEPAD',
    hasGyroHardware: false,
  },
  {
    id: 'generic_gamepad',
    label: 'Generic Gamepad',
    family: 'generic',
    shortLabel: 'GAMEPAD',
    hasGyroHardware: false,
  },
];

export interface ControllerIdentity {
  family: ControllerFamily;
  displayName: string;
  shortLabel: string;
  exactModelVerified: boolean;
  identificationConfidence: IdentificationConfidence;
  confidenceBadgeLabel: string;
  modelProfileSource: ModelProfileSource;
  reportedDeviceName: string;
  confirmedModelId?: ControllerModelId;
  confirmedConnectionMode?: ControllerConnectionMode;
  hardwareKey: string;
  rawId: string;
  vendorId?: string;
  productId?: string;
  hasBuiltInGyroHardware: boolean;
  hasMechanicalTriggerLocks: boolean;
  hasElectronicAdaptiveTriggerHardware: boolean;
}

/**
 * Pure helper: generates a stable hardware signature key for per-controller profile persistence
 * and user-confirmed model storage. NEVER uses unstable gamepad.index.
 */
export function buildStableControllerKey(
  rawId: string,
  mapping = '',
  buttonsCount = 17,
  axesCount = 4
): string {
  const cleaned = String(rawId || 'unknown').trim().toLowerCase();
  const vidMatch =
    cleaned.match(/vendor:\s*([0-9a-f]{4})/i) || cleaned.match(/^([0-9a-f]{4})-[0-9a-f]{4}-/);
  const pidMatch =
    cleaned.match(/product:\s*([0-9a-f]{4})/i) || cleaned.match(/^[0-9a-f]{4}-([0-9a-f]{4})-/);
  const vid = vidMatch?.[1] || 'novid';
  const pid = pidMatch?.[1] || 'nopid';
  const normalizedName = cleaned
    .replace(/\s*\((standard gamepad|vendor:[^)]+)\)/gi, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36) || 'generic';
  return `${vid}:${pid}:${normalizedName}:${mapping || 'raw'}:${buttonsCount}b${axesCount}a`;
}

export function getConfidenceBadgeLabel(
  confidence: IdentificationConfidence,
  source: ModelProfileSource
): string {
  if (source === 'user_confirmed') return 'USER-CONFIRMED MODEL';
  switch (confidence) {
    case 'verified_exact':
      return 'VERIFIED EXACT MODEL';
    case 'verified_family':
      return 'VERIFIED FAMILY';
    case 'generic_driver':
      return 'GENERIC DRIVER IDENTITY';
    default:
      return 'UNKNOWN GAME CONTROLLER';
  }
}

/**
 * Pure, honest controller identification parser using USB VID/PID, verified browser Gamepad IDs,
 * and optional user-confirmed model overrides (keyed by stable hardware signature).
 * Never fabricates DualSense, Xbox, or Cosmic Byte Lumora automatic verification when the OS
 * exposes only a generic XInput/Xbox 360 driver.
 */
export function identifyController(
  rawId: string,
  mapping = '',
  userConfirmedModels?: Record<string, UserConfirmedControllerRecord>,
  buttonsCount = 17,
  axesCount = 4
): ControllerIdentity {
  const cleaned = String(rawId || '').trim();
  const lower = cleaned.toLowerCase();
  const hardwareKey = buildStableControllerKey(cleaned, mapping, buttonsCount, axesCount);

  const vidMatch =
    lower.match(/vendor:\s*([0-9a-f]{4})/i) || lower.match(/^([0-9a-f]{4})-[0-9a-f]{4}-/);
  const pidMatch =
    lower.match(/product:\s*([0-9a-f]{4})/i) || lower.match(/^[0-9a-f]{4}-([0-9a-f]{4})-/);
  const vendorId = vidMatch?.[1]?.toLowerCase();
  const productId = pidMatch?.[1]?.toLowerCase();

  let base: Omit<ControllerIdentity, 'confidenceBadgeLabel'>;

  // 1. Direct Cosmic Byte Lumora vendor/product string (Level 1 Verified Exact)
  if (/cosmic\s*byte.*lumora|\blumora\b/i.test(cleaned)) {
    base = {
      family: 'cosmic_byte_lumora',
      displayName: 'Cosmic Byte Lumora',
      shortLabel: 'LUMORA',
      exactModelVerified: true,
      identificationConfidence: 'verified_exact',
      modelProfileSource: 'auto_verified',
      reportedDeviceName: cleaned || 'Cosmic Byte Lumora',
      hardwareKey,
      rawId: cleaned,
      vendorId,
      productId,
      hasBuiltInGyroHardware: true,
      hasMechanicalTriggerLocks: true,
      hasElectronicAdaptiveTriggerHardware: false,
    };
  }
  // 2. PlayStation DualSense / DualSense Edge (Sony VID 054c, PID 0ce6 / 0df2)
  else if (
    /dualsense\s*edge/i.test(cleaned) ||
    (vendorId === '054c' && productId === '0df2')
  ) {
    base = {
      family: 'playstation_dualsense',
      displayName: 'PlayStation DualSense Edge',
      shortLabel: 'DUALSENSE EDGE',
      exactModelVerified: true,
      identificationConfidence: 'verified_exact',
      modelProfileSource: 'auto_verified',
      reportedDeviceName: cleaned,
      hardwareKey,
      rawId: cleaned,
      vendorId,
      productId,
      hasBuiltInGyroHardware: true,
      hasMechanicalTriggerLocks: true,
      hasElectronicAdaptiveTriggerHardware: true,
    };
  } else if (
    /dualsense|ps5/i.test(cleaned) ||
    (vendorId === '054c' && productId === '0ce6')
  ) {
    base = {
      family: 'playstation_dualsense',
      displayName: 'PlayStation DualSense Controller',
      shortLabel: 'DUALSENSE',
      exactModelVerified: true,
      identificationConfidence: 'verified_exact',
      modelProfileSource: 'auto_verified',
      reportedDeviceName: cleaned,
      hardwareKey,
      rawId: cleaned,
      vendorId,
      productId,
      hasBuiltInGyroHardware: true,
      hasMechanicalTriggerLocks: false,
      hasElectronicAdaptiveTriggerHardware: true,
    };
  }
  // 3. PlayStation DualShock 4 (Sony VID 054c, PID 05c4 / 09cc / 0ba0)
  else if (
    /dualshock\s*4|ps4|wireless controller.*054c|054c.*wireless controller/i.test(cleaned) ||
    (vendorId === '054c' && (productId === '05c4' || productId === '09cc' || productId === '0ba0'))
  ) {
    base = {
      family: 'playstation_dualshock',
      displayName: 'PlayStation DualShock 4',
      shortLabel: 'DUALSHOCK 4',
      exactModelVerified: true,
      identificationConfidence: 'verified_exact',
      modelProfileSource: 'auto_verified',
      reportedDeviceName: cleaned,
      hardwareKey,
      rawId: cleaned,
      vendorId,
      productId,
      hasBuiltInGyroHardware: true,
      hasMechanicalTriggerLocks: false,
      hasElectronicAdaptiveTriggerHardware: false,
    };
  }
  // 4. Xbox Series / Elite / Wireless vs Generic XInput / Xbox 360 Driver
  else if (/xbox|xinput/i.test(cleaned) || vendorId === '045e') {
    const isElite = /elite|0b00|0b05/i.test(lower);
    const isSeries = /series|0b12|0b13/i.test(lower);
    const isXboxOne = /xbox\s*one|02ea|02fd|02ff|02dd/i.test(lower);
    const isGeneric360OrXInput =
      /360|028e|xinput\s*standard\s*gamepad/i.test(lower) || (!isElite && !isSeries && !isXboxOne && !/xbox\s*wireless/i.test(lower));

    if (isGeneric360OrXInput) {
      // Level 3: Generic OS XInput driver (commonly reported by Cosmic Byte Lumora & third-party controllers)
      base = {
        family: 'xbox',
        displayName: /360/i.test(lower) ? 'Xbox 360 Controller (XInput Driver)' : 'XInput Compatible Controller',
        shortLabel: 'XINPUT',
        exactModelVerified: false,
        identificationConfidence: 'generic_driver',
        modelProfileSource: 'driver_reported',
        reportedDeviceName: cleaned || 'Xbox 360 Controller (XInput)',
        hardwareKey,
        rawId: cleaned,
        vendorId,
        productId,
        hasBuiltInGyroHardware: false,
        hasMechanicalTriggerLocks: false,
        hasElectronicAdaptiveTriggerHardware: false,
      };
    } else {
      const displayName = isElite
        ? 'Xbox Elite Wireless Controller'
        : isSeries
        ? 'Xbox Wireless Controller (Series X|S)'
        : isXboxOne
        ? 'Xbox One Wireless Controller'
        : 'Xbox Wireless Controller';
      const hasExactPid = Boolean(vendorId === '045e' && productId);
      base = {
        family: 'xbox',
        displayName,
        shortLabel: 'XBOX',
        exactModelVerified: true,
        identificationConfidence: hasExactPid || isSeries || isElite ? 'verified_exact' : 'verified_family',
        modelProfileSource: 'auto_verified',
        reportedDeviceName: cleaned,
        hardwareKey,
        rawId: cleaned,
        vendorId,
        productId,
        hasBuiltInGyroHardware: false,
        hasMechanicalTriggerLocks: isElite,
        hasElectronicAdaptiveTriggerHardware: false,
      };
    }
  }
  // 5. Nintendo Switch Pro / Joy-Con (Nintendo VID 057e)
  else if (/nintendo|switch\s*pro|joy-?con|pro controller/i.test(cleaned) || vendorId === '057e') {
    const isJoyCon = /joy-?con/i.test(cleaned);
    const isProExact = vendorId === '057e' && productId === '2009';
    base = {
      family: 'nintendo',
      displayName: isJoyCon ? 'Nintendo Joy-Con Controller' : 'Nintendo Switch Pro Controller',
      shortLabel: 'NINTENDO',
      exactModelVerified: true,
      identificationConfidence: isProExact || isJoyCon ? 'verified_exact' : 'verified_family',
      modelProfileSource: 'auto_verified',
      reportedDeviceName: cleaned,
      hardwareKey,
      rawId: cleaned,
      vendorId,
      productId,
      hasBuiltInGyroHardware: true,
      hasMechanicalTriggerLocks: false,
      hasElectronicAdaptiveTriggerHardware: false,
    };
  }
  // 6. Named Third-Party Brands
  else if (
    /cosmic\s*byte|8bitdo|backbone|razer|logitech|steelseries|gamesir|gulikit|scuf/i.test(cleaned)
  ) {
    const cleanShort = cleaned.replace(/\s*\((STANDARD GAMEPAD|Vendor:[^)]+)\)/gi, '').trim();
    base = {
      family: /bluetooth|bt/i.test(lower) ? 'generic_bluetooth' : 'generic_usb',
      displayName: cleanShort.slice(0, 48) || 'Third-Party Gamepad',
      shortLabel: 'GAMEPAD',
      exactModelVerified: true,
      identificationConfidence: 'verified_family',
      modelProfileSource: 'auto_verified',
      reportedDeviceName: cleaned,
      hardwareKey,
      rawId: cleaned,
      vendorId,
      productId,
      hasBuiltInGyroHardware: /8bitdo|gulikit|gamesir|cosmic\s*byte/i.test(cleaned),
      hasMechanicalTriggerLocks: false,
      hasElectronicAdaptiveTriggerHardware: false,
    };
  }
  // 7. Honest Fallback (Level 3 Generic or Level 4 Unknown)
  else {
    const cleanFallback = cleaned.replace(/\s*\((STANDARD GAMEPAD|Vendor:[^)]+)\)/gi, '').trim();
    const isBt = /bluetooth|wireless|\bbt\b/i.test(lower);
    const family: ControllerFamily = isBt
      ? 'generic_bluetooth'
      : vendorId || /usb|wired/i.test(lower)
      ? 'generic_usb'
      : 'generic';
    const isBlankOrUnknown = !cleanFallback || /^unknown|generic$/i.test(cleanFallback);

    base = {
      family,
      displayName:
        cleanFallback && !/^standard gamepad$/i.test(cleanFallback) && !isBlankOrUnknown
          ? cleanFallback.slice(0, 48)
          : isBt
          ? 'Generic Bluetooth Gamepad'
          : mapping === 'standard'
          ? 'Standard USB / Wireless Gamepad'
          : 'UNKNOWN GAME CONTROLLER',
      shortLabel: isBt ? 'BT PAD' : 'GAMEPAD',
      exactModelVerified: false,
      identificationConfidence: isBlankOrUnknown && mapping !== 'standard' ? 'unknown' : 'generic_driver',
      modelProfileSource: isBlankOrUnknown ? 'unknown' : 'driver_reported',
      reportedDeviceName: cleaned || 'Unidentified HID Controller',
      hardwareKey,
      rawId: cleaned,
      vendorId,
      productId,
      hasBuiltInGyroHardware: false,
      hasMechanicalTriggerLocks: false,
      hasElectronicAdaptiveTriggerHardware: false,
    };
  }

  // Apply explicit USER-CONFIRMED MODEL overlay (never claims auto-verification)
  const confirmed = userConfirmedModels?.[hardwareKey];
  if (confirmed && confirmed.modelId && confirmed.modelId !== 'auto') {
    const entry = MANUAL_CONTROLLER_MODELS.find((m) => m.id === confirmed.modelId);
    if (entry) {
      return {
        ...base,
        family: entry.family,
        displayName: entry.label,
        shortLabel: entry.shortLabel,
        modelProfileSource: 'user_confirmed',
        confirmedModelId: entry.id,
        confirmedConnectionMode: confirmed.connectionMode || 'unknown',
        hasBuiltInGyroHardware: entry.hasGyroHardware,
        hasMechanicalTriggerLocks: Boolean(entry.hasMechanicalTriggerLocks),
        hasElectronicAdaptiveTriggerHardware: Boolean(entry.hasElectronicAdaptiveTriggers),
        confidenceBadgeLabel: getConfidenceBadgeLabel(base.identificationConfidence, 'user_confirmed'),
      };
    }
  }

  return {
    ...base,
    confidenceBadgeLabel: getConfidenceBadgeLabel(base.identificationConfidence, base.modelProfileSource),
  };
}

/**
 * Returns authentic platform-specific button glyphs matching the active controller family.
 */
export function getControllerButtonGlyph(family: ControllerFamily, buttonIndex: number): string {
  const isPlayStation =
    family === 'playstation_dualsense' || family === 'playstation_dualshock';
  const isNintendo = family === 'nintendo';
  const isLumora = family === 'cosmic_byte_lumora';

  const psMap: Record<number, string> = {
    0: '✕ (Cross)',
    1: '○ (Circle)',
    2: '□ (Square)',
    3: '△ (Triangle)',
    4: 'L1',
    5: 'R1',
    6: 'L2',
    7: 'R2',
    8: family === 'playstation_dualshock' ? 'Share' : 'Create',
    9: 'Options',
    10: 'L3',
    11: 'R3',
    12: 'D-Up',
    13: 'D-Down',
    14: 'D-Left',
    15: 'D-Right',
    16: 'PS',
    17: 'Touchpad',
  };

  const nintendoMap: Record<number, string> = {
    0: 'B',
    1: 'A',
    2: 'Y',
    3: 'X',
    4: 'L',
    5: 'R',
    6: 'ZL',
    7: 'ZR',
    8: 'Minus',
    9: 'Plus',
    10: 'LS',
    11: 'RS',
    12: 'D-Up',
    13: 'D-Down',
    14: 'D-Left',
    15: 'D-Right',
    16: 'Home',
  };

  const lumoraMap: Record<number, string> = {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT (Hall)',
    7: 'RT (Hall)',
    8: 'Select',
    9: 'Start',
    10: 'L3',
    11: 'R3',
    12: 'D-Up',
    13: 'D-Down',
    14: 'D-Left',
    15: 'D-Right',
    16: 'Home',
  };

  const xboxMap: Record<number, string> = {
    0: 'A',
    1: 'B',
    2: 'X',
    3: 'Y',
    4: 'LB',
    5: 'RB',
    6: 'LT',
    7: 'RT',
    8: 'View',
    9: 'Menu',
    10: 'L3',
    11: 'R3',
    12: 'D-Up',
    13: 'D-Down',
    14: 'D-Left',
    15: 'D-Right',
    16: 'Xbox',
  };

  if (isPlayStation) return psMap[buttonIndex] || `BTN ${buttonIndex}`;
  if (isNintendo) return nintendoMap[buttonIndex] || `BTN ${buttonIndex}`;
  if (isLumora) return lumoraMap[buttonIndex] || `BTN ${buttonIndex}`;
  if (family === 'xbox') return xboxMap[buttonIndex] || `BTN ${buttonIndex}`;
  return xboxMap[buttonIndex] ? `${xboxMap[buttonIndex]} (B${buttonIndex})` : `BTN ${buttonIndex}`;
}

export type CapabilityVerificationState =
  | 'supported_tested'
  | 'exposed_untested'
  | 'hardware_advertised_browser_inaccessible'
  | 'browser_unsupported'
  | 'not_available';

export interface CapabilityMatrixEntry {
  state: CapabilityVerificationState;
  label: string;
  detail: string;
}

export interface TriggerCapabilityReport {
  analogTriggerReadSupported: boolean;
  dualRumbleSupported: boolean;
  triggerRumbleSupported: boolean;
  adaptiveTriggerResistanceSupported: boolean;
  mechanicalTriggerLocksPresent: boolean;
  webHidSupported: boolean;
  webHidDeviceName?: string;
  hapticSummary: string;
  adaptiveResistanceLabel: string;
  statusMessage: string;
  capabilities: {
    dualRumble: CapabilityMatrixEntry;
    triggerRumble: CapabilityMatrixEntry;
    adaptiveTriggerResistance: CapabilityMatrixEntry;
    analogTriggers: CapabilityMatrixEntry;
    mechanicalTriggerTravel: CapabilityMatrixEntry;
  };
}

export class TriggerCapabilityDetector {
  private static verifiedWebHidProductName = '';
  private static verifiedWebHidVendorId = 0;
  private static verifiedWebHidHasMotionDescriptor = false;
  private static testedDualRumble = false;
  private static testedTriggerRumble = false;

  public static isWebHidAvailable(): boolean {
    if (typeof navigator === 'undefined') return false;
    return Boolean((navigator as unknown as { hid?: { requestDevice?: unknown } }).hid?.requestDevice);
  }

  public static markCapabilityTested(kind: 'dualRumble' | 'triggerRumble'): void {
    if (kind === 'dualRumble') this.testedDualRumble = true;
    if (kind === 'triggerRumble') this.testedTriggerRumble = true;
  }

  public static resetTestedFlags(): void {
    this.testedDualRumble = false;
    this.testedTriggerRumble = false;
  }

  /**
   * Optional, explicit user-gesture-only WebHID inspection (works for DualSense, Switch Pro,
   * Cosmic Byte Lumora in HID mode, and other USB/BT controllers).
   * Inspects product info & HID collections read-only — NEVER sends undocumented output reports.
   */
  public static async requestAdvancedControllerWebHidProbe(): Promise<{
    ok: boolean;
    message: string;
    deviceName?: string;
    vendorIdHex?: string;
    productIdHex?: string;
    motionDescriptorFound?: boolean;
  }> {
    const hid =
      typeof navigator !== 'undefined'
        ? (
            navigator as unknown as {
              hid?: {
                requestDevice: (opts: {
                  filters: Array<{ vendorId?: number; productId?: number; usagePage?: number; usage?: number }>;
                }) => Promise<
                  Array<{
                    productName?: string;
                    vendorId?: number;
                    productId?: number;
                    collections?: Array<{ usagePage?: number; usage?: number }>;
                  }>
                >;
              };
            }
          ).hid
        : undefined;

    if (!hid || typeof hid.requestDevice !== 'function') {
      return {
        ok: false,
        message:
          'WebHID is not exposed by this browser or non-HTTPS origin. Standard Gamepad API remains active.',
      };
    }

    try {
      const devices = await hid.requestDevice({
        filters: [
          { usagePage: 0x01, usage: 0x05 }, // Generic Desktop: Game Pad
          { usagePage: 0x01, usage: 0x04 }, // Generic Desktop: Joystick
          { vendorId: 0x054c, productId: 0x0ce6 }, // DualSense
          { vendorId: 0x054c, productId: 0x0df2 }, // DualSense Edge
          { vendorId: 0x057e, productId: 0x2009 }, // Switch Pro
        ],
      });
      if (!devices || devices.length === 0) {
        return {
          ok: false,
          message: 'No WebHID controller selected. Standard Gamepad API remains active.',
        };
      }
      const dev = devices[0];
      const name = dev.productName || 'HID Game Controller';
      const vendorIdHex =
        typeof dev.vendorId === 'number' ? dev.vendorId.toString(16).padStart(4, '0') : undefined;
      const productIdHex =
        typeof dev.productId === 'number' ? dev.productId.toString(16).padStart(4, '0') : undefined;
      // Check if device exposes a Sensor / Motion usage page (0x20) or vendor motion collection
      const hasMotionUsage = Boolean(
        Array.isArray(dev.collections) &&
          dev.collections.some((c) => c.usagePage === 0x20)
      );

      this.verifiedWebHidProductName = name;
      this.verifiedWebHidVendorId = dev.vendorId || 0;
      this.verifiedWebHidHasMotionDescriptor = hasMotionUsage;

      return {
        ok: true,
        deviceName: name,
        vendorIdHex,
        productIdHex,
        motionDescriptorFound: hasMotionUsage,
        message: hasMotionUsage
          ? `WebHID inspected ${name} (VID:${vendorIdHex || '????'} PID:${productIdHex || '????'}). Motion collection found; read-only inspection active.`
          : `WebHID inspected ${name} (VID:${vendorIdHex || '????'} PID:${productIdHex || '????'}). Standard Gamepad API controls remain active; undocumented vendor gyro/resistance reports are NOT spoofed.`,
      };
    } catch {
      return {
        ok: false,
        message: 'WebHID inspection was cancelled or blocked by browser permissions.',
      };
    }
  }

  /** Backwards-compatible alias for DualSense WebHID button. */
  public static async requestDualSenseWebHidProbe() {
    return this.requestAdvancedControllerWebHidProbe();
  }

  public static inspect(
    gamepad: Gamepad | null,
    userConfirmedModels?: Record<string, UserConfirmedControllerRecord>
  ): TriggerCapabilityReport {
    const webHidSupported = this.isWebHidAvailable();
    if (!gamepad) {
      const emptyEntry: CapabilityMatrixEntry = {
        state: 'not_available',
        label: 'Not Connected',
        detail: 'Connect a controller to test hardware capabilities.',
      };
      return {
        analogTriggerReadSupported: false,
        dualRumbleSupported: false,
        triggerRumbleSupported: false,
        adaptiveTriggerResistanceSupported: false,
        mechanicalTriggerLocksPresent: false,
        webHidSupported,
        hapticSummary: 'No Controller',
        adaptiveResistanceLabel: 'ADAPTIVE RESISTANCE NOT EXPOSED',
        statusMessage:
          'No active controller detected. Connect a USB-C, 2.4 GHz, or Bluetooth controller and press any button.',
        capabilities: {
          dualRumble: emptyEntry,
          triggerRumble: emptyEntry,
          adaptiveTriggerResistance: {
            state: 'not_available',
            label: 'ADAPTIVE RESISTANCE NOT EXPOSED',
            detail: 'No controller connected.',
          },
          analogTriggers: emptyEntry,
          mechanicalTriggerTravel: emptyEntry,
        },
      };
    }

    const hasButtons67 = gamepad.buttons.length >= 8;
    const actuator = (
      gamepad as unknown as {
        vibrationActuator?: { playEffect?: unknown; effects?: string[]; type?: string };
        hapticActuators?: Array<{ pulse?: unknown }>;
      }
    ).vibrationActuator;
    const hapticActuators = (
      gamepad as unknown as { hapticActuators?: Array<{ pulse?: unknown }> }
    ).hapticActuators;

    const effectsList = Array.isArray(actuator?.effects) ? actuator.effects : [];
    const hasDualRumble = Boolean(
      (actuator && typeof actuator.playEffect === 'function') ||
        (Array.isArray(hapticActuators) && hapticActuators.length > 0)
    );
    const hasTriggerRumble = Boolean(
      actuator &&
        typeof actuator.playEffect === 'function' &&
        effectsList.includes('trigger-rumble')
    );

    const identity = identifyController(
      gamepad.id,
      gamepad.mapping,
      userConfirmedModels,
      gamepad.buttons.length,
      gamepad.axes.length
    );

    // STRICT HONESTY: Standard Web Gamepad API never exposes electronic variable trigger resistance,
    // and we NEVER fabricate resistance writes over WebHID without a verified protocol driver.
    const adaptiveResistance = false;
    const hasMechanicalLocks = identity.hasMechanicalTriggerLocks;
    const isDualSenseHardware = identity.hasElectronicAdaptiveTriggerHardware;

    const dualRumbleEntry: CapabilityMatrixEntry = hasDualRumble
      ? {
          state: this.testedDualRumble ? 'supported_tested' : 'exposed_untested',
          label: this.testedDualRumble ? 'Supported & Tested' : 'Exposed by Browser (Untested)',
          detail: 'Left heavy motor + right light motor accessible via Gamepad vibrationActuator.',
        }
      : {
          state: 'browser_unsupported',
          label: 'Unsupported in This Browser/Mode',
          detail: 'Browser/OS did not expose a dual-rumble actuator for this controller connection.',
        };

    const triggerRumbleEntry: CapabilityMatrixEntry = hasTriggerRumble
      ? {
          state: this.testedTriggerRumble ? 'supported_tested' : 'exposed_untested',
          label: this.testedTriggerRumble ? 'Supported & Tested' : 'Exposed by Browser (Untested)',
          detail: 'Localized LT/RT trigger vibration motors exposed via trigger-rumble effect.',
        }
      : identity.family === 'xbox'
      ? {
          state: 'hardware_advertised_browser_inaccessible',
          label: 'Browser Inaccessible',
          detail:
            'Xbox impulse triggers are not exposed by this browser/OS driver (only dual-rumble is exposed).',
        }
      : {
          state: 'not_available',
          label: 'Not Available on Hardware',
          detail: 'This controller model uses handle dual-rumble motors rather than motorized trigger rumble.',
        };

    const adaptiveResistanceEntry: CapabilityMatrixEntry = isDualSenseHardware
      ? {
          state: 'hardware_advertised_browser_inaccessible',
          label: 'ADAPTIVE RESISTANCE NOT EXPOSED',
          detail:
            'DualSense includes motorized adaptive triggers, but standard browser Gamepad API does not expose variable resistance control.',
        }
      : {
          state: 'not_available',
          label: 'ADAPTIVE RESISTANCE NOT EXPOSED',
          detail: hasMechanicalLocks
            ? 'Hardware uses physical rear mechanical trigger locks, not software-driven electronic variable resistance.'
            : 'Not supported on this controller hardware or browser API.',
        };

    const analogTriggersEntry: CapabilityMatrixEntry = hasButtons67
      ? {
          state: 'supported_tested',
          label: 'Analog 0–100% Supported',
          detail:
            identity.family === 'cosmic_byte_lumora'
              ? 'Hall-Effect LT/RT analog trigger depth readable via standard Gamepad buttons[6]/[7].'
              : 'Analog LT/RT (L2/R2) depth readable via standard Gamepad buttons[6]/[7].',
        }
      : {
          state: 'not_available',
          label: 'Digital / Unavailable',
          detail: 'Standard analog trigger channels (buttons 6 & 7) not present.',
        };

    const mechanicalLockEntry: CapabilityMatrixEntry = hasMechanicalLocks
      ? {
          state: 'hardware_advertised_browser_inaccessible',
          label: 'Physical Rear Switch (Manual)',
          detail:
            'Physical rear mechanical trigger stops switch between full analog pull and short hair-trigger travel. Position is purely mechanical and not reported to browsers.',
        }
      : {
          state: 'not_available',
          label: 'Not Present',
          detail: 'No physical mechanical trigger-stop switches on this hardware profile.',
        };

    const hapticSummary = hasTriggerRumble
      ? 'Dual-Rumble + Trigger-Rumble'
      : hasDualRumble
      ? 'Dual-Rumble Supported'
      : 'Analog Input Only (No Vibration API)';

    const statusMessage = hasTriggerRumble
      ? 'Browser exposes localized Trigger-Rumble + Dual-Rumble. True variable electronic trigger resistance is NOT exposed over standard Web Gamepad API.'
      : hasDualRumble
      ? hasMechanicalLocks
        ? 'Dual-Rumble and Hall-Effect analog triggers are active. Rear trigger locks are physical mechanical stops (not electronic adaptive resistance).'
        : 'Dual-Rumble vibration and analog trigger depth are supported. Variable electronic adaptive trigger resistance is NOT exposed by standard Web Gamepad API.'
      : 'Analog triggers are readable, but this browser/OS did not expose a vibration actuator for this controller.';

    return {
      analogTriggerReadSupported: hasButtons67,
      dualRumbleSupported: hasDualRumble,
      triggerRumbleSupported: hasTriggerRumble,
      adaptiveTriggerResistanceSupported: adaptiveResistance,
      mechanicalTriggerLocksPresent: hasMechanicalLocks,
      webHidSupported,
      webHidDeviceName: this.verifiedWebHidProductName || undefined,
      hapticSummary,
      adaptiveResistanceLabel: 'ADAPTIVE RESISTANCE NOT EXPOSED',
      statusMessage,
      capabilities: {
        dualRumble: dualRumbleEntry,
        triggerRumble: triggerRumbleEntry,
        adaptiveTriggerResistance: adaptiveResistanceEntry,
        analogTriggers: analogTriggersEntry,
        mechanicalTriggerTravel: mechanicalLockEntry,
      },
    };
  }
}

export type HapticEventType =
  | 'fire_assault_rifle'
  | 'fire_smg'
  | 'fire_sniper_rifle'
  | 'fire_shotgun'
  | 'fire_marksman'
  | 'fire_lmg'
  | 'fire_launcher'
  | 'fire_pistol'
  | 'fire_special_beam'
  | 'explosion'
  | 'damage_taken'
  | 'low_health'
  | 'elimination'
  | 'victory'
  | 'slide_start'
  | 'jump_land'
  | 'reload_complete'
  | 'ui_select'
  | 'match_start'
  | 'test_light'
  | 'test_medium'
  | 'test_strong';

interface HapticProfile {
  durationMs: number;
  strongMagnitude: number;
  weakMagnitude: number;
  priority: number;
  cooldownMs: number;
  category: 'weapon' | 'damage' | 'movement' | 'menu' | 'test';
}

const HAPTIC_PROFILES: Record<HapticEventType, HapticProfile> = {
  fire_assault_rifle: {
    durationMs: 45,
    strongMagnitude: 0.32,
    weakMagnitude: 0.45,
    priority: 2,
    cooldownMs: 95,
    category: 'weapon',
  },
  fire_smg: {
    durationMs: 32,
    strongMagnitude: 0.18,
    weakMagnitude: 0.35,
    priority: 1,
    cooldownMs: 85,
    category: 'weapon',
  },
  fire_sniper_rifle: {
    durationMs: 115,
    strongMagnitude: 0.85,
    weakMagnitude: 0.65,
    priority: 4,
    cooldownMs: 400,
    category: 'weapon',
  },
  fire_shotgun: {
    durationMs: 95,
    strongMagnitude: 0.78,
    weakMagnitude: 0.6,
    priority: 4,
    cooldownMs: 300,
    category: 'weapon',
  },
  fire_marksman: {
    durationMs: 75,
    strongMagnitude: 0.58,
    weakMagnitude: 0.52,
    priority: 3,
    cooldownMs: 180,
    category: 'weapon',
  },
  fire_lmg: {
    durationMs: 55,
    strongMagnitude: 0.45,
    weakMagnitude: 0.5,
    priority: 2,
    cooldownMs: 85,
    category: 'weapon',
  },
  fire_launcher: {
    durationMs: 135,
    strongMagnitude: 0.92,
    weakMagnitude: 0.75,
    priority: 4,
    cooldownMs: 400,
    category: 'weapon',
  },
  fire_pistol: {
    durationMs: 38,
    strongMagnitude: 0.25,
    weakMagnitude: 0.38,
    priority: 2,
    cooldownMs: 100,
    category: 'weapon',
  },
  fire_special_beam: {
    durationMs: 28,
    strongMagnitude: 0.14,
    weakMagnitude: 0.32,
    priority: 1,
    cooldownMs: 70,
    category: 'weapon',
  },
  explosion: {
    durationMs: 185,
    strongMagnitude: 0.95,
    weakMagnitude: 0.72,
    priority: 5,
    cooldownMs: 220,
    category: 'damage',
  },
  damage_taken: {
    durationMs: 85,
    strongMagnitude: 0.65,
    weakMagnitude: 0.4,
    priority: 3,
    cooldownMs: 180,
    category: 'damage',
  },
  low_health: {
    durationMs: 70,
    strongMagnitude: 0.36,
    weakMagnitude: 0.2,
    priority: 2,
    cooldownMs: 700,
    category: 'damage',
  },
  elimination: {
    durationMs: 110,
    strongMagnitude: 0.6,
    weakMagnitude: 0.8,
    priority: 5,
    cooldownMs: 200,
    category: 'damage',
  },
  victory: {
    durationMs: 240,
    strongMagnitude: 0.7,
    weakMagnitude: 0.85,
    priority: 6,
    cooldownMs: 1000,
    category: 'menu',
  },
  slide_start: {
    durationMs: 50,
    strongMagnitude: 0.22,
    weakMagnitude: 0.3,
    priority: 1,
    cooldownMs: 350,
    category: 'movement',
  },
  jump_land: {
    durationMs: 35,
    strongMagnitude: 0.18,
    weakMagnitude: 0.22,
    priority: 1,
    cooldownMs: 250,
    category: 'movement',
  },
  reload_complete: {
    durationMs: 40,
    strongMagnitude: 0.15,
    weakMagnitude: 0.3,
    priority: 1,
    cooldownMs: 300,
    category: 'weapon',
  },
  ui_select: {
    durationMs: 22,
    strongMagnitude: 0.08,
    weakMagnitude: 0.22,
    priority: 1,
    cooldownMs: 80,
    category: 'menu',
  },
  match_start: {
    durationMs: 130,
    strongMagnitude: 0.55,
    weakMagnitude: 0.7,
    priority: 4,
    cooldownMs: 500,
    category: 'menu',
  },
  test_light: {
    durationMs: 90,
    strongMagnitude: 0.2,
    weakMagnitude: 0.35,
    priority: 6,
    cooldownMs: 50,
    category: 'test',
  },
  test_medium: {
    durationMs: 140,
    strongMagnitude: 0.5,
    weakMagnitude: 0.55,
    priority: 6,
    cooldownMs: 50,
    category: 'test',
  },
  test_strong: {
    durationMs: 200,
    strongMagnitude: 0.9,
    weakMagnitude: 0.85,
    priority: 6,
    cooldownMs: 50,
    category: 'test',
  },
};

export class HapticsManagerImpl {
  private lastPlayedByType = new Map<HapticEventType, number>();
  private activePriority = 0;
  private activeUntilMs = 0;

  public getHapticStatus(settings: GameSettings): {
    connected: boolean;
    deviceName: string;
    isLumoraCandidate: boolean;
    hasDualRumbleActuator: boolean;
    statusText: string;
  } {
    const pad = GamepadManager.getActiveGamepad(settings.controller);
    if (!pad) {
      return {
        connected: false,
        deviceName: 'None',
        isLumoraCandidate: false,
        hasDualRumbleActuator: false,
        statusText: 'No controller detected · Press any controller button to activate',
      };
    }
    const idStr = pad.id || 'Generic Gamepad';
    const isLumoraCandidate = /lumora|cosmic\s*byte|xinput|045e|standard/i.test(idStr);
    const actuator = (
      pad as unknown as { vibrationActuator?: { playEffect?: unknown } }
    ).vibrationActuator;
    const hasDualRumbleActuator = Boolean(actuator && typeof actuator.playEffect === 'function');
    return {
      connected: true,
      deviceName: idStr,
      isLumoraCandidate,
      hasDualRumbleActuator,
      statusText: hasDualRumbleActuator
        ? `Dual-Rumble Haptic Actuator Active (${isLumoraCandidate ? 'Cosmic Byte Lumora / XInput Compatible' : 'Standard'})`
        : 'Controller Connected · Browser/OS does not expose vibrationActuator for this connection mode',
    };
  }

  public triggerWeaponFire(weaponId: WeaponId, settings: GameSettings): void {
    const w = WEAPONS[weaponId];
    const family = w?.family;
    const delivery = w?.delivery;
    const arch = w?.archetype || 'assault_rifle';
    const eventType: HapticEventType =
      family === 'launcher' || delivery === 'explosive_projectile'
        ? 'fire_launcher'
        : family === 'dmr'
        ? 'fire_marksman'
        : family === 'lmg'
        ? 'fire_lmg'
        : delivery === 'cone_beam' || delivery === 'support_heal'
        ? 'fire_special_beam'
        : arch === 'sniper_rifle'
        ? 'fire_sniper_rifle'
        : arch === 'shotgun'
        ? 'fire_shotgun'
        : arch === 'pistol'
        ? 'fire_pistol'
        : arch === 'smg'
        ? 'fire_smg'
        : 'fire_assault_rifle';
    this.trigger(eventType, settings);
  }

  public pulseShot(weaponId: WeaponId, enabled: boolean, intensity = 0.7): void {
    if (!enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(Math.round(25 * Math.max(0.2, intensity || 0.7)));
      } catch {
        // Ignore
      }
    }
  }

  public pulseKill(enabled: boolean, intensity = 0.8): void {
    if (!enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(Math.round(55 * Math.max(0.2, intensity || 0.8)));
      } catch {
        // Ignore
      }
    }
  }

  public pulseDamage(enabled: boolean, intensity = 0.75): void {
    if (!enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(Math.round(40 * Math.max(0.2, intensity || 0.75)));
      } catch {
        // Ignore
      }
    }
  }

  public trigger(event: HapticEventType, settings: GameSettings): boolean {
    if (!settings.controller.vibrationEnabled || settings.controller.vibrationIntensity <= 0.01) {
      return false;
    }

    const profile = HAPTIC_PROFILES[event];
    if (!profile) return false;

    if (profile.category === 'weapon' && settings.controller.weaponVibration === false) {
      return false;
    }
    if (profile.category === 'damage' && settings.controller.damageVibration === false) {
      return false;
    }
    if (profile.category === 'movement' && settings.controller.movementVibration === false) {
      return false;
    }
    if (profile.category === 'menu' && settings.controller.menuVibration === false) {
      return false;
    }
    if (event === 'explosion' && settings.controller.explosionVibration === false) return false;
    if (event === 'low_health' && settings.controller.lowHealthVibration === false) return false;
    if (event === 'victory' && settings.controller.victoryVibration === false) return false;
    if (event === 'reload_complete' && settings.controller.reloadVibration === false) return false;
    if (event === 'elimination' && settings.controller.eliminationVibration === false) return false;
    if (event.startsWith('fire_') && settings.controller.recoilFeedback === false) return false;

    const now = performance.now();
    const last = this.lastPlayedByType.get(event);
    if (last !== undefined && now - last < profile.cooldownMs) return false;

    if (now < this.activeUntilMs && profile.priority < this.activePriority) {
      return false;
    }

    const categoryMult =
      profile.category === 'weapon'
        ? settings.controller.weaponVibrationIntensity ?? 1.0
        : profile.category === 'damage'
        ? settings.controller.damageVibrationIntensity ?? 1.0
        : profile.category === 'movement'
        ? settings.controller.movementVibrationIntensity ?? 0.85
        : profile.category === 'menu'
        ? settings.controller.menuVibrationIntensity ?? 0.65
        : 1.0;

    const scale = Math.max(0, Math.min(1, settings.controller.vibrationIntensity * categoryMult));
    const durationScale = Math.max(0.5, Math.min(1.6, settings.controller.vibrationDurationScale ?? 1.0));
    const duration = Math.round(profile.durationMs * durationScale);
    const pad = GamepadManager.getActiveGamepad(settings.controller);

    if (pad) {
      const actuator = (
        pad as unknown as {
          vibrationActuator?: {
            playEffect?: (
              type: string,
              params: {
                startDelay: number;
                duration: number;
                weakMagnitude: number;
                strongMagnitude: number;
              }
            ) => Promise<unknown>;
          };
        }
      ).vibrationActuator;

      if (actuator && typeof actuator.playEffect === 'function') {
        try {
          actuator
            .playEffect('dual-rumble', {
              startDelay: 0,
              duration,
              weakMagnitude: Math.min(1, profile.weakMagnitude * scale),
              strongMagnitude: Math.min(1, profile.strongMagnitude * scale),
            })
            .then(() => TriggerCapabilityDetector.markCapabilityTested('dualRumble'))
            .catch(() => {});
          this.lastPlayedByType.set(event, now);
          this.activePriority = profile.priority;
          this.activeUntilMs = now + duration;
          return true;
        } catch {
          // Ignore unsupported browser actuator error
        }
      }
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(Math.round(duration * 0.5));
        this.lastPlayedByType.set(event, now);
        return true;
      } catch {
        // Ignore
      }
    }

    return false;
  }

  /**
   * Explicit, verified motor-by-motor haptic test suite for the Controller Studio Testing Lab.
   */
  public async testMotor(
    mode: 'left' | 'right' | 'both' | 'trigger_rumble',
    settings: GameSettings
  ): Promise<{ ok: boolean; message: string }> {
    const pad = GamepadManager.getActiveGamepad(settings.controller);
    if (!pad) {
      return {
        ok: false,
        message: 'No active controller connected. Press any controller button first.',
      };
    }
    const actuator = (
      pad as unknown as {
        vibrationActuator?: {
          effects?: string[];
          playEffect?: (type: string, params: Record<string, number>) => Promise<string>;
        };
      }
    ).vibrationActuator;

    if (!actuator || typeof actuator.playEffect !== 'function') {
      return {
        ok: false,
        message: 'Browser/OS did not expose vibrationActuator on this controller.',
      };
    }

    const intensity = Math.max(0.15, Math.min(1, settings.controller.vibrationIntensity || 0.8));

    if (mode === 'trigger_rumble') {
      const effects = Array.isArray(actuator.effects) ? actuator.effects : [];
      if (!effects.includes('trigger-rumble')) {
        return {
          ok: false,
          message:
            'Trigger-Rumble is NOT exposed by this controller or browser (only dual-rumble available).',
        };
      }
      try {
        await actuator.playEffect('trigger-rumble', {
          startDelay: 0,
          duration: 240,
          leftTrigger: intensity,
          rightTrigger: intensity,
          strongMagnitude: 0,
          weakMagnitude: 0,
        });
        TriggerCapabilityDetector.markCapabilityTested('triggerRumble');
        return { ok: true, message: 'Trigger-Rumble test verified on LT & RT motors.' };
      } catch {
        return {
          ok: false,
          message: 'Browser rejected trigger-rumble playback on this hardware.',
        };
      }
    }

    const strongMagnitude = mode === 'left' || mode === 'both' ? intensity : 0;
    const weakMagnitude = mode === 'right' || mode === 'both' ? intensity : 0;
    try {
      await actuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: 220,
        strongMagnitude,
        weakMagnitude,
      });
      TriggerCapabilityDetector.markCapabilityTested('dualRumble');
      const label =
        mode === 'left'
          ? 'Left Heavy Motor (strongMagnitude)'
          : mode === 'right'
          ? 'Right Light Motor (weakMagnitude)'
          : 'Both Handle Motors (dual-rumble)';
      return { ok: true, message: `${label} test verified.` };
    } catch {
      return { ok: false, message: 'Dual-rumble playback failed on this browser/controller.' };
    }
  }

  public stopAll(settings: GameSettings): void {
    this.activeUntilMs = 0;
    this.activePriority = 0;
    const pad = GamepadManager.getActiveGamepad(settings.controller);
    if (pad) {
      const actuator = (
        pad as unknown as {
          vibrationActuator?: { reset?: () => Promise<unknown> };
        }
      ).vibrationActuator;
      if (actuator && typeof actuator.reset === 'function') {
        try {
          actuator.reset().catch(() => {});
        } catch {
          // Ignore
        }
      }
    }
  }
}

export const HapticsManager = new HapticsManagerImpl();

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  hardwareKey: string;
  displayName: string;
  reportedDeviceName: string;
  family: ControllerFamily;
  shortLabel: string;
  exactModelVerified: boolean;
  identificationConfidence: IdentificationConfidence;
  confidenceBadgeLabel: string;
  modelProfileSource: ModelProfileSource;
  confirmedModelId?: ControllerModelId;
  confirmedConnectionMode?: ControllerConnectionMode;
  mapping: string;
  buttonsCount: number;
  axesCount: number;
  hasVibration: boolean;
  triggerCapability: TriggerCapabilityReport;
  isLumoraCandidate: boolean;
  leftStick: { x: number; y: number };
  rightStick: { x: number; y: number };
  leftTrigger: number;
  rightTrigger: number;
  pressedButtons: number[];
}

export interface GamepadConnectionEvent {
  type: 'connected' | 'disconnected';
  index: number;
  identity: ControllerIdentity;
  capability: TriggerCapabilityReport;
  timestampMs: number;
}

class GamepadConnectionWatcherImpl {
  private readonly listeners = new Set<(event: GamepadConnectionEvent) => void>();
  private attached = false;
  private lastKnownByIndex = new Map<number, ControllerIdentity>();
  private confirmedModelsRef: Record<string, UserConfirmedControllerRecord> | undefined;

  public setUserConfirmedModels(models?: Record<string, UserConfirmedControllerRecord>): void {
    this.confirmedModelsRef = models;
  }

  private handleConnected = (ev: Event) => {
    const pad = (ev as GamepadEvent).gamepad;
    if (!pad) return;
    const identity = identifyController(
      pad.id,
      pad.mapping,
      this.confirmedModelsRef,
      pad.buttons.length,
      pad.axes.length
    );
    this.lastKnownByIndex.set(pad.index, identity);
    const capability = TriggerCapabilityDetector.inspect(pad, this.confirmedModelsRef);
    GyroManager.updateControllerHardwareState({
      hardwareIdentified: identity.hasBuiltInGyroHardware,
      hardwareLabel: identity.displayName,
      dataAccessible: false,
      sourceProtocol: 'none',
      limitationReason: identity.hasBuiltInGyroHardware
        ? `${identity.displayName} includes 6-axis gyro hardware, but standard browser Gamepad API / XInput does not expose motion reports.`
        : 'Standard browser Gamepad API does not expose controller gyroscope telemetry for this device.',
    });
    const payload: GamepadConnectionEvent = {
      type: 'connected',
      index: pad.index,
      identity,
      capability,
      timestampMs: Date.now(),
    };
    this.listeners.forEach((cb) => {
      try {
        cb(payload);
      } catch {
        // ignore listener failure
      }
    });
  };

  private handleDisconnected = (ev: Event) => {
    const pad = (ev as GamepadEvent).gamepad;
    const idx = pad?.index ?? 0;
    const identity =
      (pad
        ? identifyController(
            pad.id,
            pad.mapping,
            this.confirmedModelsRef,
            pad.buttons.length,
            pad.axes.length
          )
        : undefined) ||
      this.lastKnownByIndex.get(idx) ||
      identifyController('Generic Game Controller');
    this.lastKnownByIndex.delete(idx);
    GamepadManager.clearInputState();
    GyroManager.updateControllerHardwareState({
      hardwareIdentified: false,
      hardwareLabel: 'No controller connected',
      dataAccessible: false,
      sourceProtocol: 'none',
      limitationReason: 'Connect a controller with gyro hardware to inspect sensor availability.',
    });
    const payload: GamepadConnectionEvent = {
      type: 'disconnected',
      index: idx,
      identity,
      capability: TriggerCapabilityDetector.inspect(null),
      timestampMs: Date.now(),
    };
    this.listeners.forEach((cb) => {
      try {
        cb(payload);
      } catch {
        // ignore listener failure
      }
    });
  };

  private handleWindowBlur = () => {
    GamepadManager.clearInputState();
  };

  private handleVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      GamepadManager.clearInputState();
    }
  };

  private ensureAttached(): void {
    if (this.attached || typeof window === 'undefined') return;
    window.addEventListener('gamepadconnected', this.handleConnected);
    window.addEventListener('gamepaddisconnected', this.handleDisconnected);
    window.addEventListener('blur', this.handleWindowBlur);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.attached = true;
  }

  public subscribe(listener: (event: GamepadConnectionEvent) => void): () => void {
    this.ensureAttached();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const GamepadConnectionWatcher = new GamepadConnectionWatcherImpl();

export interface PolledGamepadFrame {
  connected: boolean;
  hadActivity: boolean;
  moveForward: number;
  moveRight: number;
  lookYawDelta: number;
  lookPitchDelta: number;
  leftTriggerValue: number;
  rightTriggerValue: number;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  slideCrouchHeld: boolean;
  slideJustPressed: boolean;
  reloadJustPressed: boolean;
  swapWeaponJustPressed: boolean;
  interactJustPressed: boolean;
  sprintHeld: boolean;
  adsHeld: boolean;
  fireHeld: boolean;
  fireJustPressed: boolean;
  scoreboardHeld: boolean;
  pauseJustPressed: boolean;
  motionGunActive: boolean;
  motionGunLiveX: number;
  motionGunLiveY: number;
}

class GamepadManagerImpl {
  private prevButtons = new Map<number, boolean>();
  private lumoraFilter = createLumoraFilterState();
  private lumoraFrameScratch = {
    active: false,
    yawDelta: 0,
    pitchDelta: 0,
    filteredX: 0,
    filteredY: 0,
    deflected: false,
    effectiveMagnitude: 0,
    clampedBySpeedCap: false,
  };
  private lastActivePadIndex = -1;

  public clearInputState(): void {
    this.prevButtons.clear();
    resetLumoraFilterState(this.lumoraFilter);
    this.lastActivePadIndex = -1;
  }

  public getConnectedGamepads(
    userConfirmedModels?: Record<string, UserConfirmedControllerRecord>
  ): ConnectedGamepadInfo[] {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return [];
    }
    let rawPads: (Gamepad | null)[] = [];
    try {
      rawPads = Array.from(navigator.getGamepads() || []);
    } catch {
      return [];
    }

    const result: ConnectedGamepadInfo[] = [];
    for (const pad of rawPads) {
      if (!pad || !pad.connected) continue;
      const idStr = pad.id || 'Generic Gamepad';
      const identity = identifyController(
        idStr,
        pad.mapping,
        userConfirmedModels,
        pad.buttons.length,
        pad.axes.length
      );
      const triggerCapability = TriggerCapabilityDetector.inspect(pad, userConfirmedModels);
      const isLumoraCandidate =
        identity.family === 'cosmic_byte_lumora' ||
        identity.identificationConfidence === 'generic_driver';
      const pressedButtons: number[] = [];
      pad.buttons.forEach((b, idx) => {
        if (b && (b.pressed || b.value > 0.5)) {
          pressedButtons.push(idx);
        }
      });

      result.push({
        index: pad.index,
        id: idStr,
        hardwareKey: identity.hardwareKey,
        displayName: identity.displayName,
        reportedDeviceName: identity.reportedDeviceName,
        family: identity.family,
        shortLabel: identity.shortLabel,
        exactModelVerified: identity.exactModelVerified,
        identificationConfidence: identity.identificationConfidence,
        confidenceBadgeLabel: identity.confidenceBadgeLabel,
        modelProfileSource: identity.modelProfileSource,
        confirmedModelId: identity.confirmedModelId,
        confirmedConnectionMode: identity.confirmedConnectionMode,
        mapping: pad.mapping || 'non-standard',
        buttonsCount: pad.buttons.length,
        axesCount: pad.axes.length,
        hasVibration: triggerCapability.dualRumbleSupported,
        triggerCapability,
        isLumoraCandidate,
        leftStick: {
          x: pad.axes[0] || 0,
          y: pad.axes[1] || 0,
        },
        rightStick: {
          x: pad.axes[2] || 0,
          y: pad.axes[3] || 0,
        },
        leftTrigger: pad.buttons[6]?.value ?? 0,
        rightTrigger: pad.buttons[7]?.value ?? 0,
        pressedButtons,
      });
    }

    if (result.length > 0) {
      const primary = result[0];
      const primaryId = identifyController(
        primary.id,
        primary.mapping,
        userConfirmedModels,
        primary.buttonsCount,
        primary.axesCount
      );
      GyroManager.updateControllerHardwareState({
        hardwareIdentified: primaryId.hasBuiltInGyroHardware,
        hardwareLabel: primaryId.displayName,
        dataAccessible: false,
        sourceProtocol: 'none',
        limitationReason: primaryId.hasBuiltInGyroHardware
          ? `${primaryId.displayName} has built-in 6-axis gyro hardware, but browser Gamepad API / XInput does not expose motion reports.`
          : 'Standard browser Gamepad API does not expose controller gyroscope telemetry.',
      });
    }

    return result;
  }

  public getActiveGamepad(cfg: ControllerConfig): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    try {
      const pads = navigator.getGamepads();
      if (!pads) return null;
      if (cfg.activeGamepadIndex >= 0 && pads[cfg.activeGamepadIndex]?.connected) {
        return pads[cfg.activeGamepadIndex];
      }
      for (const p of pads) {
        if (p && p.connected) return p;
      }
    } catch {
      return null;
    }
    return null;
  }

  public pollFrame(
    cfg: ControllerConfig,
    adsMultiplier: number,
    isAds: boolean,
    dt: number,
    isScoped = false
  ): PolledGamepadFrame {
    const empty: PolledGamepadFrame = {
      connected: false,
      hadActivity: false,
      moveForward: 0,
      moveRight: 0,
      lookYawDelta: 0,
      lookPitchDelta: 0,
      leftTriggerValue: 0,
      rightTriggerValue: 0,
      jumpHeld: false,
      jumpJustPressed: false,
      slideCrouchHeld: false,
      slideJustPressed: false,
      reloadJustPressed: false,
      swapWeaponJustPressed: false,
      interactJustPressed: false,
      sprintHeld: false,
      adsHeld: false,
      fireHeld: false,
      fireJustPressed: false,
      scoreboardHeld: false,
      pauseJustPressed: false,
      motionGunActive: false,
      motionGunLiveX: 0,
      motionGunLiveY: 0,
    };

    const pad = this.getActiveGamepad(cfg);
    if (!pad) {
      this.prevButtons.clear();
      resetLumoraFilterState(this.lumoraFilter);
      this.lastActivePadIndex = -1;
      return empty;
    }

    if (this.lastActivePadIndex !== pad.index) {
      // Cleanly reset motion filter and button edge state on controller reconnect / slot index change
      this.prevButtons.clear();
      resetLumoraFilterState(this.lumoraFilter);
      this.lastActivePadIndex = pad.index;
    }

    const left = applyRadialDeadzoneAndCurve(
      pad.axes[0] || 0,
      pad.axes[1] || 0,
      cfg.leftInnerDeadzone,
      cfg.leftOuterDeadzone,
      cfg.responseCurve
    );
    const right = applyRadialDeadzoneAndCurve(
      pad.axes[2] || 0,
      pad.axes[3] || 0,
      cfg.rightInnerDeadzone,
      cfg.rightOuterDeadzone,
      cfg.responseCurve
    );

    const b = cfg.bindings;
    const isBtnDown = (idx: number): boolean => {
      const btn = pad.buttons[idx];
      if (!btn) return false;
      if (idx === 6 || idx === 7) {
        return btn.value >= cfg.triggerThreshold || btn.pressed;
      }
      return btn.pressed || btn.value >= 0.5;
    };

    const wasBtnDown = (idx: number): boolean => Boolean(this.prevButtons.get(idx));
    const isEdge = (idx: number): boolean => isBtnDown(idx) && !wasBtnDown(idx);

    const jumpHeld = isBtnDown(b.jumpButton);
    const jumpJustPressed = isEdge(b.jumpButton);
    const slideCrouchHeld = isBtnDown(b.slideCrouchButton);
    const slideJustPressed = isEdge(b.slideCrouchButton);
    const reloadJustPressed = isEdge(b.reloadButton);
    const swapWeaponJustPressed = isEdge(b.swapWeaponButton) || isEdge(14) || isEdge(15);
    const interactIdx = typeof b.interactButton === 'number' ? b.interactButton : 5;
    const interactJustPressed = isEdge(interactIdx);
    const sprintHeld = isBtnDown(b.sprintButton) || left.magnitude > 0.88;
    const adsHeld = isBtnDown(b.adsButton);
    const fireHeld = isBtnDown(b.fireButton);
    const fireJustPressed = isEdge(b.fireButton);
    const scoreboardHeld = isBtnDown(b.scoreboardButton);
    const pauseJustPressed = isEdge(b.pauseButton);

    for (let i = 0; i < pad.buttons.length; i++) {
      this.prevButtons.set(i, isBtnDown(i));
    }

    const effectiveAdsMult = isScoped
      ? typeof cfg.scopeStickMultiplier === 'number' && cfg.scopeStickMultiplier > 0
        ? cfg.scopeStickMultiplier
        : adsMultiplier * 0.72
      : isAds
      ? typeof cfg.adsStickMultiplier === 'number' && cfg.adsStickMultiplier > 0
        ? cfg.adsStickMultiplier
        : adsMultiplier
      : 1.0;

    const baseTurnRate = 2.8 * cfg.stickSensitivity * effectiveAdsMult;
    const ySign = cfg.invertControllerY ? 1 : -1;
    let lookYawDelta = -right.x * baseTurnRate * cfg.horizontalStickMultiplier * dt;
    let lookPitchDelta = right.y * baseTurnRate * cfg.verticalStickMultiplier * ySign * dt;
    let moveForward = -left.y;
    let moveRight = left.x;
    let motionGunActive = false;
    let motionGunLiveX = 0;
    let motionGunLiveY = 0;

    // Cosmic Byte Lumora Tri — Motion Gun Mode (mapped Right Stick [recommended] or Left Stick)
    // Zero per-frame config cloning or heap allocation inside the hot 60-240Hz camera loop!
    const lumoraCfg = cfg.lumoraMotionGun;
    if (lumoraCfg && lumoraCfg.enabled && lumoraCfg.coordinationMode !== 'standard_right_stick') {
      const authority = resolveMotionAimAuthority(
        lumoraCfg.motionAimSourceMode,
        lumoraCfg.enabled,
        true,
        Boolean(cfg.gyro?.enabled)
      );
      if (authority.allowControllerMotion) {
        const useLeftStick = lumoraCfg.outputStick === 'left_stick';
        const rawMotionX = useLeftStick ? pad.axes[0] || 0 : pad.axes[2] || 0;
        const rawMotionY = useLeftStick ? pad.axes[1] || 0 : pad.axes[3] || 0;
        const mOut = processLumoraMotionGunFrame(
          rawMotionX,
          rawMotionY,
          this.lumoraFilter,
          lumoraCfg,
          isAds,
          isScoped,
          dt,
          this.lumoraFrameScratch
        );
        if (mOut.active) {
          motionGunActive = true;
          motionGunLiveX = mOut.filteredX;
          motionGunLiveY = mOut.filteredY;
          lookYawDelta = mOut.yawDelta;
          lookPitchDelta = mOut.pitchDelta;
          if (useLeftStick && lumoraCfg.coordinationMode === 'motion_only') {
            moveForward = 0;
            moveRight = 0;
          }
        }
      } else {
        resetLumoraFilterState(this.lumoraFilter);
      }
    } else {
      resetLumoraFilterState(this.lumoraFilter);
    }

    const hadActivity =
      left.magnitude > 0.05 ||
      right.magnitude > 0.05 ||
      Math.abs(motionGunLiveX) > 0.02 ||
      Math.abs(motionGunLiveY) > 0.02 ||
      jumpHeld ||
      slideCrouchHeld ||
      reloadJustPressed ||
      swapWeaponJustPressed ||
      interactJustPressed ||
      adsHeld ||
      fireHeld ||
      pauseJustPressed;

    return {
      connected: true,
      hadActivity,
      moveForward,
      moveRight,
      lookYawDelta,
      lookPitchDelta,
      leftTriggerValue: pad.buttons[6]?.value ?? 0,
      rightTriggerValue: pad.buttons[7]?.value ?? 0,
      jumpHeld,
      jumpJustPressed,
      slideCrouchHeld,
      slideJustPressed,
      reloadJustPressed,
      swapWeaponJustPressed,
      interactJustPressed,
      sprintHeld,
      adsHeld,
      fireHeld,
      fireJustPressed,
      scoreboardHeld,
      pauseJustPressed,
      motionGunActive,
      motionGunLiveX,
      motionGunLiveY,
    };
  }
}

export const GamepadManager = new GamepadManagerImpl();

/**
 * Multi-touch state container shared with TouchControlsOverlay.
 * Tracks movement joystick, look deltas, and simultaneous button presses independently.
 */
export class TouchInputState {
  public active = false;
  public lastTouchTimeMs = 0;
  public moveForward = 0;
  public moveRight = 0;
  public sprint = false;
  public lookDeltaX = 0;
  public lookDeltaY = 0;
  public fireHeld = false;
  public fireJustPressed = false;
  public adsToggled = false;
  public adsHeld = false;
  public jumpHeld = false;
  public jumpJustPressed = false;
  public slideHeld = false;
  public slideJustPressed = false;
  public crouchToggled = false;
  public reloadJustPressed = false;
  public swapJustPressed = false;
  private onResetCallbacks = new Set<() => void>();

  public markTouchActivity(): void {
    this.active = true;
    this.lastTouchTimeMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  public isRecentTouch(windowMs = 650): boolean {
    if (this.lastTouchTimeMs <= 0) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return now - this.lastTouchTimeMs < windowMs;
  }

  public registerResetListener(cb: () => void): () => void {
    this.onResetCallbacks.add(cb);
    return () => {
      this.onResetCallbacks.delete(cb);
    };
  }

  public consumeFrameLook(): { dx: number; dy: number } {
    const rawDx = Number.isFinite(this.lookDeltaX) ? this.lookDeltaX : 0;
    const rawDy = Number.isFinite(this.lookDeltaY) ? this.lookDeltaY : 0;
    const dx = Math.max(-120, Math.min(120, rawDx));
    const dy = Math.max(-120, Math.min(120, rawDy));
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return { dx, dy };
  }

  public clearAll(): void {
    this.moveForward = 0;
    this.moveRight = 0;
    this.sprint = false;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.fireHeld = false;
    this.fireJustPressed = false;
    this.adsHeld = false;
    this.adsToggled = false;
    this.jumpHeld = false;
    this.jumpJustPressed = false;
    this.slideHeld = false;
    this.slideJustPressed = false;
    this.crouchToggled = false;
    this.reloadJustPressed = false;
    this.swapJustPressed = false;
    this.onResetCallbacks.forEach((cb) => {
      try {
        cb();
      } catch {
        // Ignore
      }
    });
  }
}

export const SharedTouchInput = new TouchInputState();
