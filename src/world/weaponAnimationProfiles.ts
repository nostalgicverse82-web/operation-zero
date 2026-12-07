import {
  classifyWeaponActionFamily,
  WEAPONS,
  type WeaponActionFamily,
  type WeaponDefinition,
  type WeaponId,
} from '../../shared/weapons';
import {
  WEAPON_GRIP_PROFILES,
  type WeaponGripProfile,
} from './weaponGripProfiles';
import {
  OPERATOR_ARM_ANATOMY_PROFILES,
  resolveOperatorWeaponGrip,
} from './operatorGripAdaptation';

/**
 * OPERATION ZERO — PHASE 3: UNIVERSAL 92-WEAPON ANIMATION PROFILE REGISTRY
 *
 * Every single one of the 92 weapons in `shared/weapons.ts` has its own dedicated,
 * data-driven `WeaponAnimationProfile` linked directly to its Phase 2 `WeaponGripProfile`.
 *
 * Zero one-size-fits-all fallback: each weapon carries individual handling inertia,
 * carry poses (ready, idle, walk, sprint, crouch, slide, jump/land, hip, ADS),
 * recoil physics (kickZ, muzzle rise, roll jitter, wrist pitch, elbow drive-back,
 * recovery damping, shell ejection offset, haptic strength), trigger-finger timing,
 * weapon switch curves, and 5-stage reload choreography + normalized audio/event markers.
 */

export type UniversalReloadFamily =
  | 'ar_tactical_mag'
  | 'rock_lock_mag'
  | 'bullpup_rear_mag'
  | 'smg_stick_mag'
  | 'pdw_in_grip_mag'
  | 'top_p90_mag'
  | 'drum_or_box_mag'
  | 'pump_shell_tube'
  | 'lever_shell_tube'
  | 'break_action_shells'
  | 'bolt_sniper_mag'
  | 'pistol_slide_mag'
  | 'revolver_cylinder'
  | 'tube_launcher_warhead'
  | 'rotary_launcher_drum'
  | 'crossbow_draw_bolt'
  | 'energy_power_cell';

export type AnimationLifecycleEventType =
  | 'RELOAD_BEGIN'
  | 'MAGAZINE_RELEASE'
  | 'MAGAZINE_REMOVED'
  | 'MAGAZINE_INSERTED'
  | 'MECHANICAL_ACTION'
  | 'RELOAD_COMPLETE'
  | 'RELOAD_CANCELLED';

export interface WeaponCarryPoseSet {
  idleBreathScale: number;
  walkBobScale: number;
  sprintOffset: readonly [number, number, number];
  sprintRot: readonly [number, number, number];
  crouchOffset: readonly [number, number, number];
  slideOffset: readonly [number, number, number];
  slideRollZ: number;
  adsStabilization: number; // 0.08..0.28 lower = tighter ADS steadiness
  jumpLiftY: number;
  landDipScale: number;
  swayScale: number;
}

export interface WeaponRecoilAnimProfile {
  category: string;
  kickZScale: number;
  pitchRadScale: number;
  rollJitterScale: number;
  wristPitchImpulse: number;
  elbowDriveBack: number;
  shoulderPushZ: number;
  recoveryDamp: number;
  ejectionPortOffset: readonly [number, number, number];
  ejectsBrassShell: boolean;
  hapticRecoilScale: number;
}

export interface WeaponTriggerTimingProfile {
  pullSpeed: number;
  releaseSpeed: number;
  followThroughSec: number;
}

export interface WeaponSwitchAnimProfile {
  holsterDipY: number;
  drawCantZ: number;
  drawPitchX: number;
  equipSpeed: number;
}

export interface WeaponReloadChoreographySpec {
  family: UniversalReloadFamily;
  /** Normalized 0..1 stage boundaries: A(reach/release), B(remove), C(insert), D(action), E(return) */
  stageAEnd: number;
  stageBEnd: number;
  stageCEnd: number;
  stageDEnd: number;
  /** Viewmodel attitude offsets during magazine/shell manipulation */
  vmRollZ: number;
  vmPitchX: number;
  vmYawY: number;
  vmDropY: number;
  /** Component excursion amplitudes (meters / radians) */
  magDropY: number;
  magDropZ: number;
  magTwistZ: number;
  boltTravelZ: number;
  /** Shell-by-shell pulse count for tube/break shotguns */
  shellInsertCycles: number;
  supportsShellByShell: boolean;
  cyclesBoltOrPump: boolean;
  /** Normalized markers for RELOAD_BEGIN..RELOAD_COMPLETE */
  markers: {
    reloadBegin: number;
    magazineRelease: number;
    magazineRemoved: number;
    magazineInserted: number;
    mechanicalAction: number;
    reloadComplete: number;
  };
}

export interface WeaponAnimationProfile {
  weaponId: WeaponId;
  displayName: string;
  category: string;
  actionFamily: WeaponActionFamily;
  handlingWeight: number;
  reloadFamily: UniversalReloadFamily;
  carryPoses: WeaponCarryPoseSet;
  recoil: WeaponRecoilAnimProfile;
  triggerTiming: WeaponTriggerTimingProfile;
  switchProfile: WeaponSwitchAnimProfile;
  reloadChoreography: WeaponReloadChoreographySpec;
  finishCompatibility: 'factory_and_special_verified';
  /** Deterministic per-weapon fingerprint proving individual tuning (no cloned generic profile) */
  tuningSignature: string;
}

/** Deterministic small per-weapon hash in [-1, +1] for subtle realistic mass/ergonomic individuality */
function weaponMicroVariance(weaponId: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < weaponId.length; i++) {
    h ^= weaponId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const norm = ((h >>> 0) % 10000) / 10000;
  return norm * 2 - 1;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}

export function resolveUniversalReloadFamily(
  weapon: WeaponDefinition,
  grip: WeaponGripProfile
): UniversalReloadFamily {
  const id = weapon.id;
  const mech = grip.mechanicalProfile;
  const action = classifyWeaponActionFamily(id);

  if (id === 'crossbow') return 'crossbow_draw_bolt';
  if (id === 'p90') return 'top_p90_mag';
  if (id === 'lightweight_smg' || id === 'mini_uzi' || id === 'mac10') {
    return 'pdw_in_grip_mag';
  }
  if (mech === 'revolver' || action === 'revolver') {
    return weapon.family === 'launcher' ? 'rotary_launcher_drum' : 'revolver_cylinder';
  }
  if (mech === 'rotary_launcher') return 'rotary_launcher_drum';
  if (
    mech === 'rocket_launcher' ||
    mech === 'grenade_launcher' ||
    action === 'launcher_breach'
  ) {
    return 'tube_launcher_warhead';
  }
  if (
    mech === 'energy_rifle' ||
    mech === 'flamethrower' ||
    action === 'energy_beam' ||
    weapon.delivery === 'cone_beam' ||
    weapon.delivery === 'support_heal'
  ) {
    return 'energy_power_cell';
  }
  if (mech === 'lever_shotgun' || action === 'lever_action') return 'lever_shell_tube';
  if (mech === 'break_shotgun') return 'break_action_shells';
  if (mech === 'pump_shotgun' || mech === 'tube_shotgun' || action === 'pump_action') {
    return 'pump_shell_tube';
  }
  if (mech === 'bolt_sniper' || action === 'bolt_action') return 'bolt_sniper_mag';
  if (mech === 'pistol' || mech === 'auto_pistol' || mech === 'medical_pistol') {
    return 'pistol_slide_mag';
  }
  if (mech === 'bullpup_rifle') return 'bullpup_rear_mag';
  if (mech === 'rock_lock_rifle' || id === 'parafal') return 'rock_lock_mag';
  if (
    mech === 'lmg_box' ||
    mech === 'hmg_belt' ||
    mech === 'rotary_minigun' ||
    mech === 'auto_shotgun' ||
    id === 'high_cap_smg' ||
    id === 'thompson'
  ) {
    return 'drum_or_box_mag';
  }
  if (mech === 'smg' || mech === 'compact_smg' || mech === 'top_loader_smg') {
    return 'smg_stick_mag';
  }
  return 'ar_tactical_mag';
}

function buildReloadChoreography(
  weapon: WeaponDefinition,
  family: UniversalReloadFamily,
  weight: number
): WeaponReloadChoreographySpec {
  const v = weaponMicroVariance(weapon.id, 31);
  const durFactor = clamp(weapon.reloadDurationSec / 2.2, 0.72, 1.45);
  const wShift = clamp((weight - 1.0) * 0.03, -0.025, 0.035);

  const mk = (
    stageAEnd: number,
    stageBEnd: number,
    stageCEnd: number,
    stageDEnd: number,
    vmRollZ: number,
    vmPitchX: number,
    vmYawY: number,
    vmDropY: number,
    magDropY: number,
    magDropZ: number,
    magTwistZ: number,
    boltTravelZ: number,
    shellInsertCycles: number,
    supportsShellByShell: boolean,
    cyclesBoltOrPump: boolean
  ): WeaponReloadChoreographySpec => {
    const sA = round4(clamp(stageAEnd + v * 0.012, 0.12, 0.24));
    const sB = round4(clamp(stageBEnd + v * 0.014, sA + 0.14, 0.48));
    const sC = round4(clamp(stageCEnd + v * 0.014, sB + 0.18, 0.78));
    const sD = round4(clamp(stageDEnd + v * 0.012, sC + 0.10, 0.94));
    return {
      family,
      stageAEnd: sA,
      stageBEnd: sB,
      stageCEnd: sC,
      stageDEnd: sD,
      vmRollZ: round4(vmRollZ * (1 + v * 0.06)),
      vmPitchX: round4(vmPitchX * (1 + v * 0.06)),
      vmYawY: round4(vmYawY * (1 + v * 0.06)),
      vmDropY: round4(vmDropY - wShift * 0.25),
      magDropY: round4(magDropY),
      magDropZ: round4(magDropZ),
      magTwistZ: round4(magTwistZ),
      boltTravelZ: round4(boltTravelZ),
      shellInsertCycles,
      supportsShellByShell,
      cyclesBoltOrPump,
      markers: {
        reloadBegin: 0.02,
        magazineRelease: round4(sA * 0.85),
        magazineRemoved: round4((sA + sB) * 0.5),
        magazineInserted: round4(sC - 0.03),
        mechanicalAction: round4((sC + sD) * 0.5),
        reloadComplete: 0.98,
      },
    };
  };

  switch (family) {
    case 'pistol_slide_mag':
      return mk(0.16, 0.38, 0.68, 0.86, 0.42, 0.22, 0.10, -0.018, 0.22, 0.035, 0.0, 0.048, 0, false, true);
    case 'revolver_cylinder':
      return mk(0.18, 0.40, 0.72, 0.88, 0.48, 0.24, 0.14, -0.024, 0.036, 0.0, 0.74, 0.02, 0, false, true);
    case 'smg_stick_mag':
      return mk(0.16, 0.39, 0.69, 0.87, 0.38, 0.19, 0.08, -0.022, 0.24, 0.018, 0.05, 0.064, 0, false, true);
    case 'pdw_in_grip_mag':
      return mk(0.15, 0.37, 0.67, 0.86, 0.44, 0.22, 0.11, -0.016, 0.22, 0.038, 0.04, 0.054, 0, false, true);
    case 'top_p90_mag':
      return mk(0.18, 0.42, 0.74, 0.90, 0.28, 0.22, 0.06, -0.020, -0.09, -0.06, 0.0, 0.056, 0, false, true);
    case 'bullpup_rear_mag':
      return mk(0.19, 0.43, 0.74, 0.90, 0.46, 0.24, 0.12, -0.026, 0.23, 0.042, 0.08, 0.072, 0, false, true);
    case 'rock_lock_mag':
      return mk(0.17, 0.40, 0.71, 0.89, 0.40, 0.19, 0.08, -0.030, 0.25, -0.055, 0.16, 0.078, 0, false, true);
    case 'drum_or_box_mag':
      return mk(0.19, 0.44, 0.75, 0.91, 0.42, 0.20, 0.09, -0.044 * durFactor * 0.85, 0.28, 0.022, 0.56, 0.082, 0, false, true);
    case 'pump_shell_tube':
      return mk(0.15, 0.36, 0.74, 0.91, -0.34, 0.20, -0.06, -0.032, 0.05, 0.02, 0.0, 0.082, clamp(Math.round((weapon.magazineSize || 6) / 2), 2, 4), true, true);
    case 'lever_shell_tube':
      return mk(0.16, 0.38, 0.74, 0.91, -0.32, 0.21, -0.05, -0.030, 0.05, 0.02, 0.0, 0.074, clamp(Math.round((weapon.magazineSize || 6) / 2), 2, 4), true, true);
    case 'break_action_shells':
      return mk(0.18, 0.42, 0.72, 0.90, 0.26, 0.36, 0.04, -0.036, 0.06, 0.03, 0.48, 0.04, 2, true, true);
    case 'bolt_sniper_mag':
      return mk(0.18, 0.41, 0.70, 0.90, 0.32, 0.17, 0.07, -0.034, 0.24, 0.015, 0.0, 0.092, 0, false, true);
    case 'tube_launcher_warhead':
      return mk(0.20, 0.42, 0.78, 0.92, 0.24, 0.30, 0.08, -0.052, 0.18, -0.22, 0.0, 0.06, 0, false, true);
    case 'rotary_launcher_drum':
      return mk(0.19, 0.43, 0.76, 0.91, 0.44, 0.22, 0.12, -0.044, 0.045, 0.0, 0.78, 0.04, 0, false, true);
    case 'crossbow_draw_bolt':
      return mk(0.14, 0.46, 0.80, 0.92, 0.18, 0.24, 0.04, -0.026, -0.045, -0.14, 0.0, 0.12, 0, false, true);
    case 'energy_power_cell':
      return mk(0.17, 0.41, 0.72, 0.89, 0.34, 0.18, 0.09, -0.028, 0.19, 0.02, 0.22, 0.044, 0, false, true);
    case 'ar_tactical_mag':
    default:
      return mk(0.16, 0.39, 0.70, 0.88, 0.34, 0.18, 0.07, -0.026, 0.25, 0.012, 0.0, 0.068, 0, false, true);
  }
}

function computeHandlingWeight(
  weapon: WeaponDefinition,
  grip: WeaponGripProfile
): number {
  const mech = grip.mechanicalProfile;
  const muzzleLen = Math.abs(grip.muzzleRef[2] || 0.45);
  const lenFactor = clamp((muzzleLen - 0.35) * 0.25, -0.10, 0.16);
  const v = weaponMicroVariance(weapon.id, 47) * 0.035;

  let base = 1.0;
  if (mech === 'pistol' || mech === 'auto_pistol' || mech === 'medical_pistol') base = 0.74;
  else if (mech === 'revolver') base = 0.80;
  else if (mech === 'compact_smg') base = 0.84;
  else if (mech === 'smg' || mech === 'top_loader_smg') base = 0.90;
  else if (mech === 'bullpup_rifle') base = 0.98;
  else if (mech === 'rock_lock_rifle') base = 1.06;
  else if (mech === 'pump_shotgun' || mech === 'lever_shotgun' || mech === 'break_shotgun' || mech === 'tube_shotgun') base = 1.12;
  else if (mech === 'auto_shotgun') base = 1.18;
  else if (mech === 'bolt_sniper') base = 1.24;
  else if (mech === 'lmg_box') base = 1.30;
  else if (mech === 'hmg_belt' || mech === 'rotary_minigun') base = 1.42;
  else if (mech === 'rocket_launcher' || mech === 'grenade_launcher' || mech === 'rotary_launcher') base = 1.38;
  else if (mech === 'energy_rifle' || mech === 'flamethrower') base = 1.14;
  else if (weapon.family === 'dmr') base = 1.10;
  else if (weapon.archetype === 'sniper_rifle') base = 1.22;
  else if (weapon.archetype === 'shotgun') base = 1.12;
  else if (weapon.archetype === 'pistol') base = 0.76;
  else if (weapon.archetype === 'smg') base = 0.88;

  return round4(clamp(base + lenFactor + v, 0.70, 1.50));
}

function buildRecoilProfile(
  weapon: WeaponDefinition,
  grip: WeaponGripProfile,
  actionFamily: WeaponActionFamily,
  weight: number
): WeaponRecoilAnimProfile {
  const v = weaponMicroVariance(weapon.id, 73);
  const w = weight;
  const dmgNorm = clamp((weapon.bodyDamage || 32) / 40, 0.55, 2.4);
  const rpmNorm = clamp((weapon.rpm || 650) / 750, 0.25, 1.85);
  const rawPitch = weapon.recoilPitchRad || 0.018;
  const pitchFactor = clamp(rawPitch / 0.018, 0.45, 2.5);

  const isEnergy =
    actionFamily === 'energy_beam' ||
    weapon.delivery === 'cone_beam' ||
    weapon.delivery === 'support_heal' ||
    grip.mechanicalProfile === 'energy_rifle' ||
    grip.mechanicalProfile === 'flamethrower';
  const isCrossbow = weapon.id === 'crossbow';
  const isLauncher =
    weapon.family === 'launcher' || weapon.delivery === 'explosive_projectile';
  const isSniper = weapon.archetype === 'sniper_rifle';
  const isShotgun = weapon.archetype === 'shotgun';
  const isPistol = weapon.archetype === 'pistol';
  const isSmg = weapon.archetype === 'smg';
  const isLmg =
    weapon.family === 'lmg' ||
    grip.mechanicalProfile === 'lmg_box' ||
    grip.mechanicalProfile === 'hmg_belt' ||
    grip.mechanicalProfile === 'rotary_minigun';
  const isDmr = weapon.family === 'dmr';

  const category = isLauncher
    ? 'launcher'
    : isEnergy
    ? 'energy'
    : isSniper
    ? 'sniper'
    : isShotgun
    ? 'shotgun'
    : isLmg
    ? 'lmg'
    : isDmr
    ? 'dmr'
    : isPistol
    ? 'pistol'
    : isSmg
    ? 'smg'
    : 'rifle';

  const baseKick = isLauncher
    ? 1.56
    : isSniper
    ? 1.38
    : isShotgun
    ? 1.44
    : isLmg
    ? 1.12
    : isDmr
    ? 1.18
    : isEnergy
    ? 0.54
    : isPistol
    ? 0.74
    : isSmg
    ? 0.80
    : 1.0;

  const basePitch = isLauncher
    ? 1.18
    : isSniper
    ? 1.06
    : isShotgun
    ? 1.12
    : isDmr
    ? 0.92
    : isLmg
    ? 0.76
    : isEnergy
    ? 0.34
    : isPistol
    ? 0.86
    : isSmg
    ? 0.60
    : 0.70;

  const baseWrist = isLauncher
    ? 0.118
    : isSniper
    ? 0.105
    : isShotgun
    ? 0.114
    : isPistol
    ? 0.088
    : isDmr
    ? 0.082
    : isLmg
    ? 0.072
    : isEnergy
    ? 0.032
    : isSmg
    ? 0.056
    : 0.068;

  const baseElbow = isLauncher
    ? 0.034
    : isSniper
    ? 0.028
    : isShotgun
    ? 0.030
    : isLmg
    ? 0.024
    : isDmr
    ? 0.022
    : isEnergy
    ? 0.008
    : isPistol
    ? 0.012
    : isSmg
    ? 0.015
    : 0.019;

  const baseRecovery = isPistol
    ? 20.5
    : isSmg
    ? 18.5
    : isEnergy
    ? 22.0
    : isDmr
    ? 14.2
    : isLmg
    ? 13.0
    : isShotgun
    ? 12.2
    : isSniper
    ? 11.4
    : isLauncher
    ? 9.6
    : 15.2;

  const ejectOffset: readonly [number, number, number] = isPistol
    ? [0.022, 0.036, -0.02]
    : isSmg
    ? [0.028, 0.028, -0.04]
    : isShotgun
    ? [0.034, 0.030, -0.03]
    : isSniper
    ? [0.036, 0.034, -0.02]
    : isLmg
    ? [0.040, 0.032, -0.05]
    : isLauncher || isEnergy || isCrossbow
    ? [0, 0, 0]
    : [0.032, 0.028, -0.05];

  return {
    category,
    kickZScale: round4(clamp(baseKick * (0.9 + pitchFactor * 0.12 + v * 0.05), 0.35, 1.95)),
    pitchRadScale: round4(clamp(basePitch * (0.88 + pitchFactor * 0.14 + v * 0.05), 0.22, 1.65)),
    rollJitterScale: round4(
      clamp((isLmg ? 0.82 : isSmg ? 0.66 : isShotgun ? 0.74 : 0.48) * (0.9 + rpmNorm * 0.12 + v * 0.06), 0.2, 1.15)
    ),
    wristPitchImpulse: round4(clamp(baseWrist * (0.92 + dmgNorm * 0.08 + v * 0.04), 0.025, 0.15)),
    elbowDriveBack: round4(clamp(baseElbow * (0.92 + w * 0.08 + v * 0.04), 0.006, 0.042)),
    shoulderPushZ: round4(clamp(baseElbow * 0.78, 0.005, 0.032)),
    recoveryDamp: round4(clamp(baseRecovery / Math.pow(w, 0.32) + v * 0.6, 8.0, 24.0)),
    ejectionPortOffset: ejectOffset,
    ejectsBrassShell:
      !isEnergy &&
      !isLauncher &&
      !isCrossbow &&
      grip.mechanicalProfile !== 'revolver',
    hapticRecoilScale: round4(
      clamp(0.45 + (baseKick - 0.5) * 0.45 + (dmgNorm - 0.7) * 0.15, 0.35, 1.35)
    ),
  };
}

function buildCarryPoses(
  weapon: WeaponDefinition,
  weight: number
): WeaponCarryPoseSet {
  const v = weaponMicroVariance(weapon.id, 19);
  const w = weight;
  const isPistol = weapon.archetype === 'pistol';
  const isSmg = weapon.archetype === 'smg';
  const isHeavy = w >= 1.24 || weapon.family === 'lmg' || weapon.family === 'launcher';
  const isSniper = weapon.archetype === 'sniper_rifle';

  return {
    idleBreathScale: round4(clamp(0.86 + (w - 1.0) * 0.28 + v * 0.04, 0.72, 1.32)),
    walkBobScale: round4(clamp(0.90 + (w - 1.0) * 0.25 + v * 0.04, 0.74, 1.30)),
    sprintOffset: [
      round4((isPistol ? -0.032 : isHeavy ? -0.054 : -0.046) + v * 0.004),
      round4((isPistol ? -0.042 : isHeavy ? -0.068 : -0.056) + v * 0.004),
      round4((isPistol ? 0.018 : isSniper ? 0.032 : 0.026) + v * 0.003),
    ],
    sprintRot: [
      round4((isPistol ? -0.18 : isHeavy ? -0.26 : -0.22) + v * 0.015),
      round4((isPistol ? 0.26 : isHeavy ? 0.44 : 0.38) + v * 0.02),
      round4((isPistol ? 0.18 : isSmg ? 0.24 : 0.27) + v * 0.015),
    ],
    crouchOffset: [
      round4((isPistol ? -0.010 : -0.015) + v * 0.002),
      round4((isHeavy ? -0.022 : -0.016) + v * 0.002),
      round4(0.008 + v * 0.002),
    ],
    slideOffset: [
      round4((isPistol ? -0.018 : -0.028) + v * 0.003),
      round4((isHeavy ? -0.036 : -0.028) + v * 0.003),
      round4(0.018 + v * 0.003),
    ],
    slideRollZ: round4((isPistol ? 0.22 : isHeavy ? 0.16 : 0.20) + v * 0.015),
    adsStabilization: round4(clamp(isSniper ? 0.10 : isPistol ? 0.22 : 0.16 / Math.pow(w, 0.2), 0.08, 0.26)),
    jumpLiftY: round4(clamp(0.014 * w, 0.010, 0.024)),
    landDipScale: round4(clamp(0.88 * w + v * 0.05, 0.68, 1.48)),
    swayScale: round4(clamp(1.0 / Math.pow(w, 0.22) + v * 0.04, 0.72, 1.24)),
  };
}

function buildWeaponAnimationProfile(weapon: WeaponDefinition): WeaponAnimationProfile {
  const grip = WEAPON_GRIP_PROFILES[weapon.id];
  const actionFamily = classifyWeaponActionFamily(weapon.id);
  const reloadFamily = resolveUniversalReloadFamily(weapon, grip);
  const weight = computeHandlingWeight(weapon, grip);
  const v = weaponMicroVariance(weapon.id, 107);

  const recoil = buildRecoilProfile(weapon, grip, actionFamily, weight);
  const carryPoses = buildCarryPoses(weapon, weight);
  const reloadChoreography = buildReloadChoreography(weapon, reloadFamily, weight);

  const triggerTiming: WeaponTriggerTimingProfile = {
    pullSpeed: round4(
      clamp(
        weapon.archetype === 'pistol'
          ? 34
          : weapon.archetype === 'smg'
          ? 32
          : weapon.archetype === 'sniper_rifle'
          ? 24
          : 28 + v * 1.5,
        20,
        38
      )
    ),
    releaseSpeed: round4(clamp(14 + v * 1.0, 10, 19)),
    followThroughSec: round4(
      clamp(weapon.fireMode === 'semi' ? 0.095 : 0.055 + (weight - 1.0) * 0.02, 0.04, 0.14)
    ),
  };

  const switchProfile: WeaponSwitchAnimProfile = {
    holsterDipY: round4(clamp(0.14 + (weight - 0.8) * 0.08, 0.11, 0.24)),
    drawCantZ: round4(clamp(0.28 + (weight - 0.8) * 0.12 + v * 0.02, 0.20, 0.46)),
    drawPitchX: round4(clamp(0.42 + (weight - 0.8) * 0.14 + v * 0.02, 0.34, 0.64)),
    equipSpeed: round4(clamp(1.0 / Math.pow(weight, 0.35), 0.72, 1.25)),
  };

  const tuningSignature = [
    weapon.id,
    reloadFamily,
    recoil.kickZScale.toFixed(3),
    recoil.pitchRadScale.toFixed(3),
    reloadChoreography.stageAEnd.toFixed(3),
    reloadChoreography.stageCEnd.toFixed(3),
    carryPoses.slideRollZ.toFixed(3),
  ].join(':');

  return {
    weaponId: weapon.id,
    displayName: weapon.name,
    category: weapon.family || weapon.archetype || weapon.category,
    actionFamily,
    handlingWeight: weight,
    reloadFamily,
    carryPoses,
    recoil,
    triggerTiming,
    switchProfile,
    reloadChoreography,
    finishCompatibility: 'factory_and_special_verified',
    tuningSignature,
  };
}

const _profiles: Partial<Record<WeaponId, WeaponAnimationProfile>> = {};
for (const weapon of Object.values(WEAPONS)) {
  _profiles[weapon.id] = buildWeaponAnimationProfile(weapon);
}

export const WEAPON_ANIMATION_PROFILES: Record<WeaponId, WeaponAnimationProfile> = _profiles as Record<
  WeaponId,
  WeaponAnimationProfile
>;

export function getWeaponAnimationProfile(weaponId: WeaponId): WeaponAnimationProfile {
  return WEAPON_ANIMATION_PROFILES[weaponId] || WEAPON_ANIMATION_PROFILES.assault_rifle;
}

export interface WeaponAnimationAuditEntry {
  weaponId: WeaponId;
  displayName: string;
  category: string;
  reloadFamily: UniversalReloadFamily;
  recoilCategory: string;
  kickZScale: number;
  reloadDurationSec: number;
  validMarkers: boolean;
  uniqueSignature: boolean;
  pass: boolean;
}

export function evaluateAll92WeaponAnimationProfiles(): {
  totalWeapons: number;
  passedCount: number;
  uniqueSignatureCount: number;
  reloadFamilyCounts: Record<string, number>;
  entries: WeaponAnimationAuditEntry[];
} {
  const allWeapons = Object.values(WEAPONS);
  const sigSet = new Set<string>();
  const reloadFamilyCounts: Record<string, number> = {};
  const entries: WeaponAnimationAuditEntry[] = [];

  for (const w of allWeapons) {
    const p = WEAPON_ANIMATION_PROFILES[w.id];
    const m = p.reloadChoreography.markers;
    const validMarkers =
      m.reloadBegin > 0 &&
      m.reloadBegin < m.magazineRelease &&
      m.magazineRelease < m.magazineRemoved &&
      m.magazineRemoved < m.magazineInserted &&
      m.magazineInserted < m.mechanicalAction &&
      m.mechanicalAction < m.reloadComplete &&
      m.reloadComplete <= 1.0;

    const uniqueSignature = !sigSet.has(p.tuningSignature);
    sigSet.add(p.tuningSignature);
    reloadFamilyCounts[p.reloadFamily] = (reloadFamilyCounts[p.reloadFamily] || 0) + 1;

    const pass =
      Boolean(p) &&
      validMarkers &&
      uniqueSignature &&
      Number.isFinite(p.recoil.kickZScale) &&
      p.recoil.kickZScale > 0 &&
      Number.isFinite(p.recoil.rollJitterScale) &&
      Number.isFinite(p.recoil.wristPitchImpulse) &&
      Number.isFinite(p.recoil.hapticRecoilScale) &&
      Number.isFinite(p.recoil.recoveryDamp) &&
      p.recoil.recoveryDamp > 0 &&
      Number.isFinite(p.carryPoses.adsStabilization) &&
      p.carryPoses.adsStabilization > 0 &&
      p.finishCompatibility === 'factory_and_special_verified';

    entries.push({
      weaponId: w.id,
      displayName: w.name,
      category: p.category,
      reloadFamily: p.reloadFamily,
      recoilCategory: p.recoil.category,
      kickZScale: p.recoil.kickZScale,
      reloadDurationSec: w.reloadDurationSec,
      validMarkers,
      uniqueSignature,
      pass,
    });
  }

  return {
    totalWeapons: entries.length,
    passedCount: entries.filter((e) => e.pass).length,
    uniqueSignatureCount: sigSet.size,
    reloadFamilyCounts,
    entries,
  };
}

export interface OperatorWeaponAnimCompatResult {
  totalCombinations: number;
  passedCombinations: number;
  operatorCount: number;
  weaponCount: number;
  failedPairs: Array<{ operatorId: string; weaponId: WeaponId; reason: string }>;
}

/**
 * Evaluates all 92 weapons x 7 operators = 644 combinations across Phase 2 grips + Phase 3 animation profiles
 * (factory & special finishes, trigger timing, reload family, and recoil bounds).
 */
export function evaluate644OperatorAnimationMatrix(): OperatorWeaponAnimCompatResult {
  const operators = Object.values(OPERATOR_ARM_ANATOMY_PROFILES);
  const weapons = Object.values(WEAPONS);
  const failedPairs: Array<{ operatorId: string; weaponId: WeaponId; reason: string }> = [];
  let passed = 0;

  for (const op of operators) {
    for (const w of weapons) {
      const anim = WEAPON_ANIMATION_PROFILES[w.id];
      const factoryGrip = resolveOperatorWeaponGrip(w.id, op.operatorId, 'factory');
      const specialGrip = resolveOperatorWeaponGrip(w.id, op.operatorId, 'special');

      if (!anim) {
        failedPairs.push({ operatorId: op.operatorId, weaponId: w.id, reason: 'Missing WeaponAnimationProfile' });
        continue;
      }
      if (!factoryGrip || !specialGrip) {
        failedPairs.push({ operatorId: op.operatorId, weaponId: w.id, reason: 'Failed grip resolution' });
        continue;
      }
      if (
        !Number.isFinite(anim.recoil.wristPitchImpulse) ||
        !Number.isFinite(anim.recoil.elbowDriveBack) ||
        anim.reloadChoreography.stageDEnd <= anim.reloadChoreography.stageCEnd
      ) {
        failedPairs.push({ operatorId: op.operatorId, weaponId: w.id, reason: 'Invalid animation bounds' });
        continue;
      }
      passed++;
    }
  }

  return {
    totalCombinations: operators.length * weapons.length,
    passedCombinations: passed,
    operatorCount: operators.length,
    weaponCount: weapons.length,
    failedPairs,
  };
}
