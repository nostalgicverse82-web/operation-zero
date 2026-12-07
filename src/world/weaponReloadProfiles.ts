import * as THREE from 'three';
import type { WeaponId } from '../../shared/weapons';
import type { HandFingerPoseName } from './weaponGripSystem';
import { getWeaponAnimationProfile, type UniversalReloadFamily } from './weaponAnimationProfiles';

/**
 * OPERATION ZERO — NEON 4 MAX: FIRST-PERSON WEAPON ASCENSION
 *
 * Canonical First Ten Weapons & Individual Multi-Stage Reload Choreography Registry.
 * Each of the first ten catalogue weapons has its own physically distinct 5-stage reload:
 *   Stage A: Initiation / Weapon Tilt (or Pre-Lock on MP5-SD)
 *   Stage B: Magazine / Ammunition Release & Removal
 *   Stage C: Fresh Magazine Fetch, Insertion & Lock-In
 *   Stage D: Weapon-Specific Mechanical Action (Bolt Pull / Paddle Slap / HK Slap / Open-Bolt Hook / Side Handle)
 *   Stage E: Smooth Return to Ready Stance
 *
 * Strictly visual/kinematic only: never alters reloadDurationSec, ammo counts, or server authority.
 */

export const CANONICAL_FIRST_TEN_WEAPON_IDS = [
  'assault_rifle',
  'heavy_assault_rifle',
  'burst_rifle',
  'precision_rifle',
  'heavy_rifle',
  'smg',
  'mp40_smg',
  'lightweight_smg',
  'suppressed_smg',
  'high_cap_smg',
] as const;

export type CanonicalFirstTenWeaponId = (typeof CANONICAL_FIRST_TEN_WEAPON_IDS)[number];

export type ReloadChoreographyStyle =
  | 'tactical_ar_swap'
  | 'heavy_slab_mag_pull'
  | 'service_rifle_paddle_slap'
  | 'marksman_precision_cycle'
  | 'rock_and_lock_battle_rifle'
  | 'vector_speed_drop'
  | 'open_bolt_stick_mag'
  | 'pdw_in_grip_swap'
  | 'hk_slap_roller_delayed'
  | 'heavy_drum_swap';

export type ReloadStageName =
  | 'initiation'
  | 'mag_handle'
  | 'replacement'
  | 'mechanical_action'
  | 'return_ready';

export type ReloadLifecycleEventType =
  | 'RELOAD_BEGIN'
  | 'MAGAZINE_RELEASE'
  | 'MAGAZINE_REMOVED'
  | 'MAGAZINE_INSERTED'
  | 'MECHANICAL_ACTION'
  | 'RELOAD_COMPLETE'
  | 'RELOAD_CANCELLED';

export type ReloadAudioCueKind =
  | 'start'
  | 'mag_out'
  | 'mag_in'
  | 'bolt'
  | 'hk_slap'
  | 'paddle_slap'
  | 'drum_out'
  | 'drum_in'
  | 'complete';

export interface ReloadTimelineEvent {
  progress: number;
  type: ReloadLifecycleEventType;
  audioCue: ReloadAudioCueKind;
}

export interface WeaponReloadChoreographyProfile {
  weaponId: CanonicalFirstTenWeaponId;
  displayName: string;
  style: ReloadChoreographyStyle;
  summary: string;
  /** Normalized 0..1 stage boundary end markers [stageAEnd, stageBEnd, stageCEnd, stageDEnd] */
  stages: readonly [number, number, number, number];
  /** Left-hand socket offset when grabbing magazine relative to baseMagPos */
  magGrabHandOffset: readonly [number, number, number];
  /** Left-hand socket offset when actuating charging handle / bolt catch / HK cocking tube */
  actionHandTarget: readonly [number, number, number];
  /** Whether actionHandTarget is absolute weapon-space (true) or relative to baseBoltPos (false) */
  actionTargetIsAbsolute: boolean;
  /** Left-hand finger pose during Stage D mechanical action */
  actionHandPose: HandFingerPoseName;
  /** Left-hand finger pose during Stage B/C magazine handling */
  magHandPose: HandFingerPoseName;
  /** Synchronized lifecycle & audio cue points along normalized 0..1 progress */
  events: readonly ReloadTimelineEvent[];
}

export interface EvaluatedReloadFrame {
  active: boolean;
  style: ReloadChoreographyStyle | UniversalReloadFamily | 'generic';
  stage: ReloadStageName;
  magOffsetX: number;
  magOffsetY: number;
  magOffsetZ: number;
  magRotX: number;
  magRotY: number;
  magRotZ: number;
  magVisible: boolean;
  boltOffsetX: number;
  boltOffsetY: number;
  boltOffsetZ: number;
  boltRotX: number;
  boltRotY: number;
  boltRotZ: number;
  leftHandTargetX: number;
  leftHandTargetY: number;
  leftHandTargetZ: number;
  leftHandBlend: number;
  leftHandPose: HandFingerPoseName;
  leftHandPalmRollZ: number;
  leftHandPalmPitchX: number;
  vmRollZ: number;
  vmPitchX: number;
  vmYawY: number;
  vmDropY: number;
  vmShiftX: number;
}

export function createEvaluatedReloadFrame(): EvaluatedReloadFrame {
  return {
    active: false,
    style: 'generic',
    stage: 'initiation',
    magOffsetX: 0,
    magOffsetY: 0,
    magOffsetZ: 0,
    magRotX: 0,
    magRotY: 0,
    magRotZ: 0,
    magVisible: true,
    boltOffsetX: 0,
    boltOffsetY: 0,
    boltOffsetZ: 0,
    boltRotX: 0,
    boltRotY: 0,
    boltRotZ: 0,
    leftHandTargetX: 0,
    leftHandTargetY: 0,
    leftHandTargetZ: 0,
    leftHandBlend: 0,
    leftHandPose: 'support_c_clamp',
    leftHandPalmRollZ: 0,
    leftHandPalmPitchX: 0,
    vmRollZ: 0,
    vmPitchX: 0,
    vmYawY: 0,
    vmDropY: 0,
    vmShiftX: 0,
  };
}

export const WEAPON_RELOAD_PROFILES: Record<
  CanonicalFirstTenWeaponId,
  WeaponReloadChoreographyProfile
> = {
  assault_rifle: {
    weaponId: 'assault_rifle',
    displayName: 'M416 VANGUARD',
    style: 'tactical_ar_swap',
    summary:
      'Crisp operator tilt, quick STANAG strip & drop, fresh mag upward palm-seat thump, rear T-handle/bolt release snap.',
    stages: [0.14, 0.44, 0.72, 0.90],
    magGrabHandOffset: [-0.022, -0.055, 0.008],
    actionHandTarget: [-0.030, 0.034, 0.145],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_rack',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.18, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.36, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.65, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.78, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  heavy_assault_rifle: {
    weaponId: 'heavy_assault_rifle',
    displayName: 'ODEN-127',
    style: 'heavy_slab_mag_pull',
    summary:
      'Heavy battle-rifle cant, deliberate downward pull of 12.7mm slab mag, weighty magwell guide-in & seat punch, left-side reciprocating charging handle rack.',
    stages: [0.16, 0.48, 0.75, 0.92],
    magGrabHandOffset: [-0.024, -0.068, 0.004],
    actionHandTarget: [-0.042, 0.032, -0.075],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_rack',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.20, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.40, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.68, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.80, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  burst_rifle: {
    weaponId: 'burst_rifle',
    displayName: 'M16A4',
    style: 'service_rifle_paddle_slap',
    summary:
      'Disciplined service-rifle tilt, clean curved mag swap with baseplate tap, followed by open-palm left-receiver bolt-catch paddle slap.',
    stages: [0.14, 0.43, 0.73, 0.89],
    magGrabHandOffset: [-0.020, -0.056, 0.006],
    actionHandTarget: [-0.036, 0.004, -0.024],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_slap',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.17, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.35, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.66, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.80, type: 'MECHANICAL_ACTION', audioCue: 'paddle_slap' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  precision_rifle: {
    weaponId: 'precision_rifle',
    displayName: 'ACR-6.8',
    style: 'marksman_precision_cycle',
    summary:
      'Controlled low-profile marksman cant keeping optic stable, straight precision mag draw & aligned slide-in, crisp side charging handle pull.',
    stages: [0.15, 0.44, 0.73, 0.90],
    magGrabHandOffset: [-0.022, -0.048, 0.005],
    actionHandTarget: [-0.032, 0.038, 0.110],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_rack',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.19, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.37, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.66, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.79, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  heavy_rifle: {
    weaponId: 'heavy_rifle',
    displayName: 'FAL-PARA',
    style: 'rock_and_lock_battle_rifle',
    summary:
      'Authentic 7.62 rock-and-lock: forward-rock mag release, fresh steel mag front-lug hook & rearward rock-in, forward left-side folding FAL charging handle rack.',
    stages: [0.15, 0.47, 0.74, 0.92],
    magGrabHandOffset: [-0.024, -0.062, -0.008],
    actionHandTarget: [-0.038, 0.040, -0.340],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_rack',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.18, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.39, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.67, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.80, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  smg: {
    weaponId: 'smg',
    displayName: 'KRISS K9',
    style: 'vector_speed_drop',
    summary:
      'Snappy CQB Vector reload: fast forward-angled stick mag speed drop, rapid upward angled slap-in, quick left-side folding charging handle snap.',
    stages: [0.12, 0.40, 0.70, 0.88],
    magGrabHandOffset: [-0.022, -0.050, -0.008],
    actionHandTarget: [-0.044, 0.026, -0.118],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_rack',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.15, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.32, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.62, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.76, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  mp40_smg: {
    weaponId: 'mp40_smg',
    displayName: 'MP40',
    style: 'open_bolt_stick_mag',
    summary:
      'Classic WW2 submachine gun sequence: pull long slim stick mag straight out of forward ribbed well, seat fresh 32rd stick mag, hook & pull left-side open-bolt knob.',
    stages: [0.13, 0.43, 0.71, 0.89],
    magGrabHandOffset: [-0.022, -0.072, 0.004],
    actionHandTarget: [-0.044, 0.026, -0.036],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_rack',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.17, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.35, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.64, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.77, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  lightweight_smg: {
    weaponId: 'lightweight_smg',
    displayName: 'MP7A1',
    style: 'pdw_in_grip_swap',
    summary:
      'Ultra-fast PDW in-grip reload: sharp high-cant wrist tilt, extract 36rd stick mag directly from pistol grip base, drive fresh mag straight up grip heel, crisp charging flick.',
    stages: [0.12, 0.41, 0.71, 0.88],
    magGrabHandOffset: [-0.024, -0.064, 0.008],
    actionHandTarget: [-0.038, 0.032, -0.056],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_rack',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.15, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.33, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.63, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.77, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  suppressed_smg: {
    weaponId: 'suppressed_smg',
    displayName: 'MP5-SD',
    style: 'hk_slap_roller_delayed',
    summary:
      'Iconic HK Slap reload: lock forward-left cocking handle back into notch first, strip & replace curved mag, then open-palm HK SLAP forward cocking handle down!',
    stages: [0.22, 0.46, 0.71, 0.89],
    magGrabHandOffset: [-0.022, -0.058, 0.006],
    actionHandTarget: [-0.038, 0.038, -0.150],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_slap',
    magHandPose: 'reload_mag_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.12, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.28, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
      { progress: 0.42, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
      { progress: 0.65, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
      { progress: 0.79, type: 'MECHANICAL_ACTION', audioCue: 'hk_slap' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
  high_cap_smg: {
    weaponId: 'high_cap_smg',
    displayName: 'PP-90M1',
    style: 'heavy_drum_swap',
    summary:
      'Wide 50-round steel drum swap: deep clearance cant, wide-palm unlatch & twist-down drum removal, weighty fresh drum rock-and-lock thud, reach-under right charging handle rack.',
    stages: [0.16, 0.47, 0.75, 0.92],
    magGrabHandOffset: [-0.032, -0.072, 0.012],
    actionHandTarget: [0.014, 0.018, -0.078],
    actionTargetIsAbsolute: true,
    actionHandPose: 'reload_bolt_rack',
    magHandPose: 'reload_drum_grab',
    events: [
      { progress: 0.02, type: 'RELOAD_BEGIN', audioCue: 'start' },
      { progress: 0.21, type: 'MAGAZINE_RELEASE', audioCue: 'drum_out' },
      { progress: 0.40, type: 'MAGAZINE_REMOVED', audioCue: 'drum_out' },
      { progress: 0.68, type: 'MAGAZINE_INSERTED', audioCue: 'drum_in' },
      { progress: 0.81, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
      { progress: 0.98, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
    ],
  },
};

export function isCanonicalFirstTenWeapon(
  weaponId: WeaponId
): weaponId is CanonicalFirstTenWeaponId {
  return Object.prototype.hasOwnProperty.call(WEAPON_RELOAD_PROFILES, weaponId);
}

export function getWeaponReloadProfile(
  weaponId: WeaponId
): WeaponReloadChoreographyProfile | null {
  if (isCanonicalFirstTenWeapon(weaponId)) {
    return WEAPON_RELOAD_PROFILES[weaponId];
  }
  return null;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

function easeInOutQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function bell(start: number, end: number, p: number): number {
  if (p <= start || p >= end || end <= start) return 0;
  return Math.sin(((p - start) / (end - start)) * Math.PI);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Builds deterministic normalized reload timeline events for all 92 weapons
 * (canonical first 10 use their bespoke timeline; weapons 11-92 use their individual
 * WeaponAnimationProfile reload choreography markers).
 */
export function getReloadTimelineEvents(weaponId: WeaponId): readonly ReloadTimelineEvent[] {
  const profile = getWeaponReloadProfile(weaponId);
  if (profile) return profile.events;
  const anim = getWeaponAnimationProfile(weaponId);
  const m = anim.reloadChoreography.markers;
  return [
    { progress: m.reloadBegin, type: 'RELOAD_BEGIN', audioCue: 'start' },
    { progress: m.magazineRelease, type: 'MAGAZINE_RELEASE', audioCue: 'mag_out' },
    { progress: m.magazineRemoved, type: 'MAGAZINE_REMOVED', audioCue: 'mag_out' },
    { progress: m.magazineInserted, type: 'MAGAZINE_INSERTED', audioCue: 'mag_in' },
    { progress: m.mechanicalAction, type: 'MECHANICAL_ACTION', audioCue: 'bolt' },
    { progress: m.reloadComplete, type: 'RELOAD_COMPLETE', audioCue: 'complete' },
  ];
}

/**
 * Pure, deterministic event collector for synchronized reload sound and gameplay markers.
 * Prevents duplicate emissions by checking `(prevProgress, curProgress]` intervals cleanly.
 */
export function collectReloadEventsBetween(
  weaponId: WeaponId,
  prevProgress: number,
  curProgress: number
): ReloadTimelineEvent[] {
  const events = getReloadTimelineEvents(weaponId);
  const fired: ReloadTimelineEvent[] = [];
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.progress > prevProgress && ev.progress <= curProgress) {
      fired.push(ev);
    }
  }
  return fired;
}

/**
 * Allocation-free 5-stage evaluator for ALL 92 weapons.
 * Canonical first 10 use their dedicated bespoke curves verbatim; weapons 11-92 evaluate
 * their individual `WeaponAnimationProfile.reloadChoreography` across all 17 mechanical reload families.
 * Automatically scales to whatever authoritative `reloadDurationSec` the server/weapon uses.
 */
export function evaluateWeaponReloadFrame(
  weaponId: WeaponId,
  progress01: number,
  baseMagPos: THREE.Vector3,
  baseBoltPos: THREE.Vector3,
  baseLeftHandPos: THREE.Vector3,
  out: EvaluatedReloadFrame
): boolean {
  const profile = getWeaponReloadProfile(weaponId);
  if (!profile) {
    return evaluateUniversalWeaponReloadFrame(
      weaponId,
      progress01,
      baseMagPos,
      baseBoltPos,
      baseLeftHandPos,
      out
    );
  }

  const p = Math.max(0, Math.min(1, progress01));
  const [sA, sB, sC, sD] = profile.stages;

  out.active = true;
  out.style = profile.style;
  out.magOffsetX = 0;
  out.magOffsetY = 0;
  out.magOffsetZ = 0;
  out.magRotX = 0;
  out.magRotY = 0;
  out.magRotZ = 0;
  out.magVisible = true;
  out.boltOffsetX = 0;
  out.boltOffsetY = 0;
  out.boltOffsetZ = 0;
  out.boltRotX = 0;
  out.boltRotY = 0;
  out.boltRotZ = 0;
  out.leftHandPalmRollZ = 0;
  out.leftHandPalmPitchX = 0;
  out.vmRollZ = 0;
  out.vmPitchX = 0;
  out.vmYawY = 0;
  out.vmDropY = 0;
  out.vmShiftX = 0;

  if (p < sA) out.stage = 'initiation';
  else if (p < sB) out.stage = 'mag_handle';
  else if (p < sC) out.stage = 'replacement';
  else if (p < sD) out.stage = 'mechanical_action';
  else out.stage = 'return_ready';

  const magHandX = baseMagPos.x + profile.magGrabHandOffset[0];
  const magHandY = baseMagPos.y + profile.magGrabHandOffset[1];
  const magHandZ = baseMagPos.z + profile.magGrabHandOffset[2];

  const actX = profile.actionTargetIsAbsolute
    ? profile.actionHandTarget[0]
    : baseBoltPos.x + profile.actionHandTarget[0];
  const actY = profile.actionTargetIsAbsolute
    ? profile.actionHandTarget[1]
    : baseBoltPos.y + profile.actionHandTarget[1];
  const actZ = profile.actionTargetIsAbsolute
    ? profile.actionHandTarget[2]
    : baseBoltPos.z + profile.actionHandTarget[2];

  // Pouch drop position (off-screen lower-left so old mag clears cleanly and fresh mag rises naturally)
  const pouchX = baseLeftHandPos.x - 0.14;
  const pouchY = baseMagPos.y - 0.34;
  const pouchZ = baseMagPos.z + 0.08;

  // =========================================================================
  // SPECIAL CHOREOGRAPHY 9: MP5-SD — ICONIC HK SLAP (LOCK HANDLE FIRST!)
  // =========================================================================
  if (profile.style === 'hk_slap_roller_delayed') {
    const preLockReach = smoothstep(0.0, 0.08, p) * (1 - smoothstep(0.18, 0.24, p));
    const boltLockedBack = smoothstep(0.08, 0.17, p) * (1 - smoothstep(0.77, 0.82, p));
    const slapPulse = bell(0.74, 0.88, p);

    // Bolt stays locked back in upper-left HK notch from p=0.17 until the HK SLAP at p=0.79!
    out.boltOffsetZ = boltLockedBack * 0.082;
    out.boltOffsetY = boltLockedBack * 0.012;
    out.boltRotZ = boltLockedBack * 0.55;

    // Magazine swap happens in [0.22 .. 0.71]
    const magPullOut = smoothstep(0.26, 0.44, p);
    const magReturnIn = 1 - smoothstep(0.49, 0.67, p);
    const magOutAmt = p < 0.46 ? magPullOut : p < 0.70 ? magReturnIn : 0;
    const seatThump = bell(0.64, 0.71, p);
    out.magVisible = !(p > 0.43 && p < 0.49);
    out.magOffsetY = -magOutAmt * 0.23 + seatThump * 0.014;
    out.magOffsetZ = -magOutAmt * 0.032;
    out.magRotX = magOutAmt * 0.28;

    // Viewmodel tilt: cants right slightly for cocking handle lock, cants left for mag swap, jolts down-right on HK SLAP!
    const magEnv = bell(0.20, 0.74, p);
    out.vmRollZ = -0.14 * preLockReach + 0.30 * magEnv - 0.24 * slapPulse;
    out.vmPitchX = 0.08 * preLockReach + 0.16 * magEnv - 0.06 * seatThump - 0.09 * slapPulse;
    out.vmYawY = 0.06 * magEnv;
    out.vmDropY = -0.022 * magEnv + 0.014 * seatThump - 0.018 * slapPulse;

    if (p < sA) {
      // Reach to forward-left HK cocking handle & pull back into notch
      const pullZ = smoothstep(0.08, 0.17, p) * 0.082;
      const tHand = smoothstep(0.0, 0.08, p);
      out.leftHandTargetX = lerp(baseLeftHandPos.x, actX, tHand);
      out.leftHandTargetY = lerp(baseLeftHandPos.y, actY + pullZ * 0.14, tHand);
      out.leftHandTargetZ = lerp(baseLeftHandPos.z, actZ + pullZ, tHand);
      out.leftHandBlend = tHand;
      out.leftHandPose = 'reload_bolt_rack';
      out.leftHandPalmRollZ = -0.22 * tHand;
      out.leftHandPalmPitchX = 0.18 * tHand;
    } else if (p < sC) {
      // Transition from cocking tube down to curved mag -> pouch -> fresh mag insert
      const toMag = smoothstep(sA, sA + 0.07, p);
      const handAtMagX = magHandX + out.magOffsetX;
      const handAtMagY = magHandY + out.magOffsetY;
      const handAtMagZ = magHandZ + out.magOffsetZ;
      out.leftHandTargetX = lerp(actX, handAtMagX, toMag);
      out.leftHandTargetY = lerp(actY, handAtMagY, toMag);
      out.leftHandTargetZ = lerp(actZ + 0.07, handAtMagZ, toMag);
      out.leftHandBlend = 1;
      out.leftHandPose = 'reload_mag_grab';
      out.leftHandPalmRollZ = -0.38;
      out.leftHandPalmPitchX = 0.22;
    } else if (p < sD) {
      // Iconic Open-Palm HK SLAP: swing hand above-left of cocking handle, then slap down sharply at p=0.79!
      const riseT = smoothstep(sC, 0.77, p);
      const strikeT = smoothstep(0.77, 0.82, p);
      const preX = actX - 0.055;
      const preY = actY + 0.075;
      const preZ = actZ + 0.065;
      const hitX = actX + 0.008;
      const hitY = actY - 0.015;
      const hitZ = actZ + 0.012;
      const fromX = lerp(magHandX, preX, riseT);
      const fromY = lerp(magHandY, preY, riseT);
      const fromZ = lerp(magHandZ, preZ, riseT);
      out.leftHandTargetX = lerp(fromX, hitX, strikeT);
      out.leftHandTargetY = lerp(fromY, hitY, strikeT);
      out.leftHandTargetZ = lerp(fromZ, hitZ, strikeT);
      out.leftHandBlend = 1;
      out.leftHandPose = 'reload_bolt_slap';
      out.leftHandPalmRollZ = lerp(-0.55, 0.24, strikeT);
      out.leftHandPalmPitchX = lerp(-0.28, 0.35, strikeT);
    } else {
      const retT = smoothstep(sD, 1.0, p);
      out.leftHandTargetX = lerp(actX, baseLeftHandPos.x, retT);
      out.leftHandTargetY = lerp(actY - 0.015, baseLeftHandPos.y, retT);
      out.leftHandTargetZ = lerp(actZ + 0.012, baseLeftHandPos.z, retT);
      out.leftHandBlend = 1 - retT;
      out.leftHandPose = retT > 0.5 ? 'support_c_clamp' : 'reload_bolt_slap';
      out.leftHandPalmRollZ = lerp(0.24, 0, retT);
      out.leftHandPalmPitchX = lerp(0.35, 0, retT);
    }
    return true;
  }

  // =========================================================================
  // ALL OTHER 9 DISTINCT WEAPON CHOREOGRAPHIES (5-STAGE STRUCTURED PIPELINE)
  // =========================================================================
  const envAll = bell(0.0, 1.0, p);
  const magSectionEnv = bell(0.0, sC + 0.04, p);
  const seatBump = bell(sC - 0.09, sC + 0.01, p);
  const actionPulse = bell(sC, sD, p);

  // Stage B: Magazine release & removal [sA .. sB]
  // Stage C: Fresh magazine fetch & seat [sB .. sC]
  const removeT = p < sA ? 0 : p < sB ? easeInOutQuad((p - sA) / (sB - sA)) : 1;
  const insertT = p < sB ? 0 : p < sC ? easeOutCubic((p - sB) / (sC - sB)) : 1;
  const magTravel = p < sB ? removeT : p < sC ? 1 - insertT : 0;

  // Hide old mag briefly while hand swaps inside tactical pouch at bottom of stroke
  out.magVisible = !(p > sB - 0.045 && p < sB + 0.045);

  // Per-weapon unique magazine physics, bolt mechanics, and viewmodel posture!
  switch (profile.style) {
    case 'tactical_ar_swap': {
      // 1. M416 VANGUARD: Crisp tactical AR-15 drop + firm upward STANAG bump + rear charging snap
      out.magOffsetY = -magTravel * 0.24 + seatBump * 0.016;
      out.magOffsetZ = magTravel * 0.028;
      out.magRotX = magTravel * 0.14;
      out.boltOffsetZ = actionPulse * 0.072;
      out.vmRollZ = 0.27 * magSectionEnv - 0.10 * actionPulse;
      out.vmPitchX = 0.14 * magSectionEnv - 0.048 * seatBump + 0.06 * actionPulse;
      out.vmYawY = 0.05 * magSectionEnv;
      out.vmDropY = -0.026 * magSectionEnv + 0.013 * seatBump;
      break;
    }
    case 'heavy_slab_mag_pull': {
      // 2. ODEN-127: Heavy 12.7mm slab mag slow deliberate tug, weighty seat thump, heavy left-side handle pull
      out.magOffsetY = -magTravel * 0.27 + seatBump * 0.022;
      out.magOffsetZ = magTravel * 0.015;
      out.magOffsetX = -magTravel * 0.018;
      out.magRotX = magTravel * 0.08;
      out.magRotZ = -magTravel * 0.12;
      out.boltOffsetZ = actionPulse * 0.095;
      out.vmRollZ = 0.34 * magSectionEnv - 0.16 * actionPulse;
      out.vmPitchX = 0.20 * magSectionEnv - 0.075 * seatBump + 0.10 * actionPulse;
      out.vmYawY = 0.08 * magSectionEnv;
      out.vmDropY = -0.040 * magSectionEnv + 0.020 * seatBump - 0.012 * actionPulse;
      out.vmShiftX = -0.016 * magSectionEnv;
      break;
    }
    case 'service_rifle_paddle_slap': {
      // 3. M16A4: Disciplined curved-mag swap + distinct open-palm left-side bolt-catch paddle slap
      out.magOffsetY = -magTravel * 0.23 + seatBump * 0.018;
      out.magOffsetZ = -magTravel * 0.022;
      out.magRotX = magTravel * 0.20;
      out.boltOffsetZ = (1 - smoothstep(sC + 0.06, sC + 0.11, p)) * 0.048 * (p > sA ? 1 : 0);
      out.vmRollZ = 0.24 * magSectionEnv + 0.14 * actionPulse;
      out.vmPitchX = 0.12 * magSectionEnv - 0.05 * seatBump - 0.04 * actionPulse;
      out.vmDropY = -0.022 * magSectionEnv + 0.014 * seatBump;
      out.vmShiftX = 0.014 * actionPulse;
      break;
    }
    case 'marksman_precision_cycle': {
      // 4. ACR-6.8: Composed low-cant marksman reload keeping scope steady + crisp side handle pull
      out.magOffsetY = -magTravel * 0.21 + seatBump * 0.012;
      out.magOffsetZ = magTravel * 0.010;
      out.magRotX = magTravel * 0.06;
      out.boltOffsetZ = actionPulse * 0.084;
      out.vmRollZ = 0.16 * magSectionEnv - 0.12 * actionPulse;
      out.vmPitchX = 0.09 * magSectionEnv - 0.032 * seatBump + 0.05 * actionPulse;
      out.vmYawY = 0.04 * envAll;
      out.vmDropY = -0.018 * magSectionEnv + 0.010 * seatBump;
      break;
    }
    case 'rock_and_lock_battle_rifle': {
      // 5. FAL-PARA: Authentic rock-and-lock 7.62 mag (rocks FORWARD to unlock, hooks & rocks BACK to seat!)
      const rockAngle =
        p < sB
          ? Math.sin(removeT * Math.PI * 0.65) * 0.54
          : p < sC
          ? (1 - insertT) * 0.50
          : 0;
      out.magOffsetY = -magTravel * 0.25 + seatBump * 0.020;
      out.magOffsetZ = -magTravel * 0.065;
      out.magRotX = rockAngle;
      out.boltOffsetZ = actionPulse * 0.102;
      out.vmRollZ = 0.36 * magSectionEnv - 0.20 * actionPulse;
      out.vmPitchX = 0.19 * magSectionEnv - 0.065 * seatBump + 0.08 * actionPulse;
      out.vmYawY = 0.09 * magSectionEnv;
      out.vmDropY = -0.034 * magSectionEnv + 0.018 * seatBump;
      break;
    }
    case 'vector_speed_drop': {
      // 6. KRISS K9: Fast CQB Vector speed reload — steep angled mag drop & quick upward snap!
      out.magOffsetY = -magTravel * 0.24 + seatBump * 0.018;
      out.magOffsetZ = -magTravel * 0.082; // Follows Vector's steep forward-angled magwell!
      out.magRotX = magTravel * 0.24;
      out.boltOffsetZ = actionPulse * 0.058;
      out.vmRollZ = 0.34 * magSectionEnv - 0.14 * actionPulse;
      out.vmPitchX = 0.14 * magSectionEnv - 0.052 * seatBump + 0.04 * actionPulse;
      out.vmDropY = -0.020 * magSectionEnv + 0.015 * seatBump;
      break;
    }
    case 'open_bolt_stick_mag': {
      // 7. MP40: Straight vertical long stick mag extraction from forward magwell + open-bolt left knob hook!
      out.magOffsetY = -magTravel * 0.26 + seatBump * 0.016;
      out.magOffsetZ = magTravel * 0.006;
      out.magRotX = magTravel * 0.04;
      out.boltOffsetZ = actionPulse * 0.088;
      out.boltRotZ = actionPulse * 0.35;
      out.vmRollZ = 0.29 * magSectionEnv - 0.18 * actionPulse;
      out.vmPitchX = 0.16 * magSectionEnv - 0.045 * seatBump + 0.07 * actionPulse;
      out.vmYawY = -0.06 * actionPulse;
      out.vmDropY = -0.024 * magSectionEnv + 0.012 * seatBump;
      break;
    }
    case 'pdw_in_grip_swap': {
      // 8. MP7A1: Compact high-cant PDW reload — mag extracts straight through the pistol grip heel!
      out.magOffsetY = -magTravel * 0.22 + seatBump * 0.016;
      out.magOffsetZ = magTravel * 0.036; // Follows MP7's 15-degree pistol-grip angle!
      out.magRotX = magTravel * 0.15;
      out.boltOffsetZ = actionPulse * 0.054;
      out.vmRollZ = 0.44 * magSectionEnv - 0.16 * actionPulse;
      out.vmPitchX = 0.22 * magSectionEnv - 0.055 * seatBump + 0.05 * actionPulse;
      out.vmYawY = 0.10 * magSectionEnv;
      out.vmDropY = -0.016 * magSectionEnv + 0.014 * seatBump;
      break;
    }
    case 'heavy_drum_swap': {
      // 10. PP-90M1: Heavy wide 50-round drum twist-unlatch, deep drop, heavy rock-in thump & right-side handle reach!
      const drumTwist = magTravel * 0.58;
      out.magOffsetY = -magTravel * 0.27 + seatBump * 0.024;
      out.magOffsetX = -magTravel * 0.034;
      out.magOffsetZ = magTravel * 0.020;
      out.magRotZ = -drumTwist;
      out.magRotY = drumTwist * 0.42;
      out.boltOffsetZ = actionPulse * 0.080;
      out.vmRollZ = 0.42 * magSectionEnv + 0.28 * actionPulse; // Cants hard left for right-side charging handle!
      out.vmPitchX = 0.18 * magSectionEnv - 0.072 * seatBump + 0.09 * actionPulse;
      out.vmYawY = 0.08 * magSectionEnv - 0.09 * actionPulse;
      out.vmDropY = -0.042 * magSectionEnv + 0.022 * seatBump - 0.016 * actionPulse;
      break;
    }
    default:
      break;
  }

  // Left-hand IK target choreography across all 5 stages (zero popping, smooth Hermite transitions!)
  if (p < sA) {
    // Stage A: Leave foregrip/handguard and reach directly to magazine grab point
    const t = smoothstep(0.0, sA, p);
    out.leftHandTargetX = lerp(baseLeftHandPos.x, magHandX, t);
    out.leftHandTargetY = lerp(baseLeftHandPos.y, magHandY, t);
    out.leftHandTargetZ = lerp(baseLeftHandPos.z, magHandZ, t);
    out.leftHandBlend = t;
    out.leftHandPose = t > 0.35 ? profile.magHandPose : 'support_c_clamp';
    out.leftHandPalmRollZ = -0.36 * t;
    out.leftHandPalmPitchX = 0.18 * t;
  } else if (p < sB) {
    // Stage B: Pull spent magazine smoothly down toward off-screen pouch
    const t = smoothstep(sA, sB, p);
    const liveMagX = magHandX + out.magOffsetX;
    const liveMagY = magHandY + out.magOffsetY;
    const liveMagZ = magHandZ + out.magOffsetZ;
    out.leftHandTargetX = lerp(liveMagX, pouchX, Math.pow(t, 2.2));
    out.leftHandTargetY = lerp(liveMagY, pouchY, Math.pow(t, 2.0));
    out.leftHandTargetZ = lerp(liveMagZ, pouchZ, Math.pow(t, 2.2));
    out.leftHandBlend = 1;
    out.leftHandPose = profile.magHandPose;
    out.leftHandPalmRollZ = -0.40 - t * 0.12;
    out.leftHandPalmPitchX = 0.20 + t * 0.10;
  } else if (p < sC) {
    // Stage C: Bring fresh magazine smoothly from pouch up into magwell + firm seat tap
    const t = smoothstep(sB, sC, p);
    const liveMagX = magHandX + out.magOffsetX;
    const liveMagY = magHandY + out.magOffsetY;
    const liveMagZ = magHandZ + out.magOffsetZ;
    const invPow = Math.pow(1 - t, 2.0);
    out.leftHandTargetX = lerp(liveMagX, pouchX, invPow);
    out.leftHandTargetY = lerp(liveMagY, pouchY, invPow);
    out.leftHandTargetZ = lerp(liveMagZ, pouchZ, invPow);
    out.leftHandBlend = 1;
    out.leftHandPose = profile.magHandPose;
    out.leftHandPalmRollZ = -0.38;
    out.leftHandPalmPitchX = 0.22 - seatBump * 0.16;
  } else if (p < sD) {
    // Stage D: Weapon-specific mechanical action (charging handle / bolt-catch paddle / open-bolt hook / side handle)
    const reachT = smoothstep(sC, sC + (sD - sC) * 0.36, p);
    const isSlap = profile.actionHandPose === 'reload_bolt_slap';
    const slapSwing = isSlap ? Math.sin(reachT * Math.PI) * -0.045 : 0;
    const targetActX = actX + slapSwing;
    const targetActY = actY;
    const targetActZ = actZ + out.boltOffsetZ;
    out.leftHandTargetX = lerp(magHandX, targetActX, reachT);
    out.leftHandTargetY = lerp(magHandY, targetActY, reachT);
    out.leftHandTargetZ = lerp(magHandZ, targetActZ, reachT);
    out.leftHandBlend = 1;
    out.leftHandPose = profile.actionHandPose;
    out.leftHandPalmRollZ = isSlap ? lerp(-0.32, 0.18, reachT) : -0.18;
    out.leftHandPalmPitchX = isSlap ? 0.12 : -0.14 * actionPulse;
  } else {
    // Stage E: Smooth return to weapon's exact support grip anchor (zero snap!)
    const retT = smoothstep(sD, 1.0, p);
    out.leftHandTargetX = lerp(actX, baseLeftHandPos.x, retT);
    out.leftHandTargetY = lerp(actY, baseLeftHandPos.y, retT);
    out.leftHandTargetZ = lerp(actZ, baseLeftHandPos.z, retT);
    out.leftHandBlend = 1 - retT;
    out.leftHandPose = retT > 0.55 ? 'support_c_clamp' : profile.actionHandPose;
    out.leftHandPalmRollZ = lerp(-0.18, 0, retT);
    out.leftHandPalmPitchX = 0;
  }

  return true;
}

/**
 * Allocation-free universal 5-stage reload choreography evaluator covering weapons 11-92
 * across all 17 mechanical reload families (AR, AK rock-and-lock, bullpup, SMG, PDW in-grip,
 * top-loader P90, drum/box LMG, pump/lever/break shotguns, bolt snipers, pistols, revolvers,
 * tube & rotary launchers, crossbow draw-and-bolt, and energy power cells).
 */
export function evaluateUniversalWeaponReloadFrame(
  weaponId: WeaponId,
  progress01: number,
  baseMagPos: THREE.Vector3,
  baseBoltPos: THREE.Vector3,
  baseLeftHandPos: THREE.Vector3,
  out: EvaluatedReloadFrame
): boolean {
  const anim = getWeaponAnimationProfile(weaponId);
  const rc = anim.reloadChoreography;
  const p = Math.max(0, Math.min(1, progress01));
  const sA = rc.stageAEnd;
  const sB = rc.stageBEnd;
  const sC = rc.stageCEnd;
  const sD = rc.stageDEnd;

  out.active = true;
  out.style = rc.family;
  out.magOffsetX = 0;
  out.magOffsetY = 0;
  out.magOffsetZ = 0;
  out.magRotX = 0;
  out.magRotY = 0;
  out.magRotZ = 0;
  out.magVisible = true;
  out.boltOffsetX = 0;
  out.boltOffsetY = 0;
  out.boltOffsetZ = 0;
  out.boltRotX = 0;
  out.boltRotY = 0;
  out.boltRotZ = 0;
  out.leftHandPalmRollZ = 0;
  out.leftHandPalmPitchX = 0;
  out.vmRollZ = 0;
  out.vmPitchX = 0;
  out.vmYawY = 0;
  out.vmDropY = 0;
  out.vmShiftX = 0;

  if (p < sA) out.stage = 'initiation';
  else if (p < sB) out.stage = 'mag_handle';
  else if (p < sC) out.stage = 'replacement';
  else if (p < sD) out.stage = 'mechanical_action';
  else out.stage = 'return_ready';

  const env = Math.sin(p * Math.PI);
  const magEnv = bell(sA * 0.4, sC + 0.06, p);
  const actionPulse = bell(sC, sD, p);
  const seatBump = bell(sC - 0.07, sC + 0.02, p);

  const magOutT = smoothstep(sA, sB, p);
  const magInT = 1 - smoothstep(sB + 0.03, sC - 0.02, p);
  const magTravel = p < sB ? easeInOutQuad(magOutT) : p < sC ? easeOutCubic(magInT) : 0;

  const pouchX = baseLeftHandPos.x - 0.13;
  const pouchY = baseMagPos.y - 0.30;
  const pouchZ = baseMagPos.z + 0.07;

  let magHandPose: HandFingerPoseName = 'reload_mag_grab';
  let actionHandPose: HandFingerPoseName = 'reload_bolt_rack';

  switch (rc.family) {
    case 'pump_shell_tube':
    case 'lever_shell_tube': {
      // Shell-by-shell insertion pulses + final pump/lever rack
      magHandPose = 'reload_shell_insert';
      const shellPhase = p < sC ? smoothstep(sA, sC, p) : 0;
      const shellPulse = p >= sA && p < sC ? Math.abs(Math.sin(shellPhase * Math.PI * rc.shellInsertCycles)) : 0;
      out.boltOffsetZ = actionPulse * rc.boltTravelZ;
      out.boltRotX = rc.family === 'lever_shell_tube' ? actionPulse * 0.65 : 0;
      out.vmRollZ = rc.vmRollZ * magEnv - actionPulse * 0.10;
      out.vmPitchX = rc.vmPitchX * magEnv + actionPulse * 0.12 - shellPulse * 0.03;
      out.vmYawY = rc.vmYawY * env;
      out.vmDropY = rc.vmDropY * env - shellPulse * 0.012;
      out.leftHandTargetX = lerp(baseLeftHandPos.x, baseMagPos.x - 0.03, magEnv);
      out.leftHandTargetY = lerp(baseLeftHandPos.y, baseMagPos.y - 0.045 * shellPulse, magEnv);
      out.leftHandTargetZ = lerp(baseLeftHandPos.z, baseBoltPos.z + out.boltOffsetZ + shellPulse * 0.035, Math.max(magEnv, actionPulse));
      out.leftHandBlend = Math.max(magEnv, actionPulse);
      out.leftHandPose = p < sC ? magHandPose : 'support_c_clamp';
      out.leftHandPalmRollZ = -0.34 * magEnv;
      out.leftHandPalmPitchX = 0.20 * shellPulse;
      return true;
    }

    case 'break_action_shells': {
      // Break barrels downward, eject/insert dual shells, snap barrels shut
      magHandPose = 'reload_shell_insert';
      const breakOpen = p < sA ? smoothstep(0, sA, p) : p > sD ? 1 - smoothstep(sD, 1, p) : 1;
      const shellPulse = p >= sA && p < sC ? Math.abs(Math.sin(smoothstep(sA, sC, p) * Math.PI * 2)) : 0;
      out.boltRotX = breakOpen * 0.52;
      out.magOffsetY = -shellPulse * 0.04;
      out.magOffsetZ = shellPulse * 0.05;
      out.vmRollZ = rc.vmRollZ * breakOpen;
      out.vmPitchX = rc.vmPitchX * breakOpen - actionPulse * 0.14;
      out.vmDropY = rc.vmDropY * breakOpen;
      out.leftHandTargetX = lerp(baseLeftHandPos.x, baseMagPos.x - 0.03, breakOpen);
      out.leftHandTargetY = lerp(baseLeftHandPos.y, baseMagPos.y - 0.05 * shellPulse, breakOpen);
      out.leftHandTargetZ = lerp(baseLeftHandPos.z, baseMagPos.z + 0.04 * shellPulse, breakOpen);
      out.leftHandBlend = breakOpen;
      out.leftHandPose = p < sC ? magHandPose : 'support_c_clamp';
      out.leftHandPalmRollZ = -0.28 * breakOpen;
      out.leftHandPalmPitchX = 0.18 * shellPulse;
      return true;
    }

    case 'revolver_cylinder':
    case 'rotary_launcher_drum': {
      // Swing-out cylinder / rotary drum + speedloader insert + snap shut
      magHandPose = rc.family === 'rotary_launcher_drum' ? 'reload_drum_grab' : 'reload_shell_insert';
      const swing = p < sA ? smoothstep(0, sA, p) : p > sC ? 1 - smoothstep(sC, sD, p) : 1;
      out.magOffsetX = -swing * Math.abs(rc.magDropY);
      out.magRotZ = swing * rc.magTwistZ;
      out.vmRollZ = rc.vmRollZ * swing - actionPulse * 0.22;
      out.vmPitchX = rc.vmPitchX * swing + actionPulse * 0.08;
      out.vmYawY = rc.vmYawY * swing;
      out.vmDropY = rc.vmDropY * swing;
      out.leftHandTargetX = lerp(baseLeftHandPos.x, baseMagPos.x - swing * 0.045, swing);
      out.leftHandTargetY = lerp(baseLeftHandPos.y, baseMagPos.y - Math.sin(p * Math.PI) * 0.05, swing);
      out.leftHandTargetZ = lerp(baseLeftHandPos.z, baseMagPos.z + 0.02, swing);
      out.leftHandBlend = swing;
      out.leftHandPose = p < sC ? magHandPose : 'reload_bolt_slap';
      out.leftHandPalmRollZ = -0.35 * swing;
      out.leftHandPalmPitchX = 0.16 * swing;
      return true;
    }

    case 'crossbow_draw_bolt': {
      // Draw bowstring sled rearward to sear catch, then seat carbon bolt into flight track
      const stringDraw = p < sB ? smoothstep(0, sB, p) : 1.0;
      const boltInsert = p >= sB ? 1 - smoothstep(sB, sD, p) : 1.0;
      out.boltOffsetZ = stringDraw * rc.boltTravelZ;
      out.magOffsetY = boltInsert * Math.abs(rc.magDropY);
      out.magOffsetZ = boltInsert * rc.magDropZ;
      out.vmRollZ = rc.vmRollZ * env;
      out.vmPitchX = rc.vmPitchX * env - seatBump * 0.05;
      out.vmDropY = rc.vmDropY * env;
      out.leftHandTargetX = baseLeftHandPos.x;
      out.leftHandTargetY = baseLeftHandPos.y + (p >= sB ? boltInsert * 0.03 : 0);
      out.leftHandTargetZ = baseLeftHandPos.z + stringDraw * 0.10 - boltInsert * 0.05;
      out.leftHandBlend = env;
      out.leftHandPose = p < sB ? 'reload_bolt_rack' : 'reload_shell_insert';
      out.leftHandPalmRollZ = -0.18 * env;
      out.leftHandPalmPitchX = 0.14 * env;
      return true;
    }

    case 'tube_launcher_warhead': {
      // Bring fresh fin-stabilized warhead/round up from below, seat rearward into tube, lock breech latch
      let wOffY = 0;
      let wOffZ = 0;
      let wPitch = 0;
      if (p < sB) {
        const t = smoothstep(0, sB, p);
        wOffY = -rc.magDropY * (1 - t);
        wOffZ = rc.magDropZ;
        wPitch = 0.32 * (1 - t);
      } else if (p < sD) {
        const t = smoothstep(sB, sD, p);
        wOffZ = rc.magDropZ * (1 - t);
        wOffY = Math.sin(t * Math.PI) * 0.014;
      }
      out.magOffsetY = wOffY;
      out.magOffsetZ = wOffZ;
      out.magRotX = wPitch;
      out.boltOffsetZ = actionPulse * rc.boltTravelZ;
      out.vmRollZ = rc.vmRollZ * env;
      out.vmPitchX = rc.vmPitchX * env - actionPulse * 0.08;
      out.vmDropY = rc.vmDropY * env;
      out.leftHandTargetX = lerp(baseLeftHandPos.x, baseMagPos.x - 0.04, env);
      out.leftHandTargetY = lerp(baseLeftHandPos.y, baseMagPos.y + wOffY - 0.02, env);
      out.leftHandTargetZ = lerp(baseLeftHandPos.z, baseMagPos.z + wOffZ, env);
      out.leftHandBlend = env;
      out.leftHandPose = 'reload_drum_grab';
      out.leftHandPalmRollZ = -0.26 * env;
      out.leftHandPalmPitchX = 0.18 * env;
      return true;
    }

    case 'top_p90_mag': {
      // P90 top-mounted horizontal translucent magazine lift-and-slide forward + seat tap
      out.magVisible = !(p > sB - 0.02 && p < sB + 0.04);
      out.magOffsetY = magTravel * Math.abs(rc.magDropY) - seatBump * 0.016;
      out.magOffsetZ = magTravel * rc.magDropZ;
      out.boltOffsetZ = actionPulse * rc.boltTravelZ;
      out.vmRollZ = rc.vmRollZ * magEnv;
      out.vmPitchX = rc.vmPitchX * magEnv - seatBump * 0.08;
      out.vmDropY = rc.vmDropY * magEnv;
      break;
    }

    case 'drum_or_box_mag': {
      magHandPose = 'reload_drum_grab';
      out.magVisible = !(p > sB - 0.02 && p < sB + 0.04);
      out.magOffsetY = -magTravel * rc.magDropY + seatBump * 0.022;
      out.magOffsetX = -magTravel * 0.032;
      out.magOffsetZ = magTravel * rc.magDropZ;
      out.magRotZ = -magTravel * rc.magTwistZ;
      out.boltOffsetZ = actionPulse * rc.boltTravelZ;
      out.vmRollZ = rc.vmRollZ * magEnv + 0.22 * actionPulse;
      out.vmPitchX = rc.vmPitchX * magEnv - 0.068 * seatBump + 0.08 * actionPulse;
      out.vmYawY = rc.vmYawY * magEnv - 0.08 * actionPulse;
      out.vmDropY = rc.vmDropY * magEnv + 0.018 * seatBump;
      break;
    }

    case 'bolt_sniper_mag': {
      // Detachable box mag swap + crisp lift-and-pull bolt cycle
      const boltLift = bell(sC, sD, p);
      out.magVisible = !(p > sB - 0.02 && p < sB + 0.04);
      out.magOffsetY = -magTravel * rc.magDropY + seatBump * 0.016;
      out.magOffsetZ = magTravel * rc.magDropZ;
      out.boltOffsetZ = boltLift * rc.boltTravelZ;
      out.boltRotZ = boltLift * 0.58;
      out.vmRollZ = rc.vmRollZ * magEnv - 0.16 * boltLift;
      out.vmPitchX = rc.vmPitchX * magEnv - 0.05 * seatBump + 0.07 * boltLift;
      out.vmYawY = rc.vmYawY * magEnv;
      out.vmDropY = rc.vmDropY * magEnv;
      break;
    }

    case 'rock_lock_mag': {
      // Classic rock-forward extraction & rock-back lock-in + charging handle rack
      out.magVisible = !(p > sB - 0.02 && p < sB + 0.04);
      out.magOffsetY = -magTravel * rc.magDropY + seatBump * 0.018;
      out.magOffsetZ = magTravel * rc.magDropZ;
      out.magRotX = magTravel * 0.42;
      out.boltOffsetZ = actionPulse * rc.boltTravelZ;
      out.vmRollZ = rc.vmRollZ * magEnv + 0.24 * actionPulse;
      out.vmPitchX = rc.vmPitchX * magEnv - 0.06 * seatBump + 0.07 * actionPulse;
      out.vmYawY = rc.vmYawY * magEnv - 0.08 * actionPulse;
      out.vmDropY = rc.vmDropY * magEnv + 0.016 * seatBump;
      break;
    }

    case 'energy_power_cell': {
      // Twist-eject depleted plasma/cryo cell + vent pulse + seat fresh power core
      out.magVisible = !(p > sB - 0.02 && p < sB + 0.04);
      out.magOffsetY = -magTravel * rc.magDropY + seatBump * 0.015;
      out.magOffsetZ = magTravel * rc.magDropZ;
      out.magRotZ = magTravel * rc.magTwistZ;
      out.boltOffsetZ = actionPulse * rc.boltTravelZ;
      out.vmRollZ = rc.vmRollZ * magEnv - 0.12 * actionPulse;
      out.vmPitchX = rc.vmPitchX * magEnv - 0.05 * seatBump;
      out.vmYawY = rc.vmYawY * magEnv;
      out.vmDropY = rc.vmDropY * magEnv;
      break;
    }

    case 'bullpup_rear_mag':
    case 'pistol_slide_mag':
    case 'pdw_in_grip_mag':
    case 'smg_stick_mag':
    case 'ar_tactical_mag':
    default: {
      // Tactical mag drop + pouch swap + firm seat + bolt catch / slide release
      actionHandPose = rc.family === 'ar_tactical_mag' ? 'reload_bolt_slap' : 'reload_bolt_rack';
      out.magVisible = !(p > sB - 0.02 && p < sB + 0.04);
      out.magOffsetY = -magTravel * rc.magDropY + seatBump * 0.016;
      out.magOffsetZ = magTravel * rc.magDropZ;
      out.magRotX = magTravel * 0.14;
      out.boltOffsetZ = actionPulse * rc.boltTravelZ;
      out.vmRollZ = rc.vmRollZ * magEnv - 0.14 * actionPulse;
      out.vmPitchX = rc.vmPitchX * magEnv - 0.055 * seatBump + 0.05 * actionPulse;
      out.vmYawY = rc.vmYawY * magEnv;
      out.vmDropY = rc.vmDropY * magEnv + 0.014 * seatBump;
      break;
    }
  }

  // Smooth 5-stage left-hand IK choreography for magazine/cell families
  const magHandX = baseMagPos.x - 0.025;
  const magHandY = baseMagPos.y - 0.03;
  const magHandZ = baseMagPos.z;
  const actX = baseBoltPos.x - 0.025;
  const actY = baseBoltPos.y;
  const actZ = baseBoltPos.z;

  if (p < sA) {
    const t = smoothstep(0.0, sA, p);
    out.leftHandTargetX = lerp(baseLeftHandPos.x, magHandX, t);
    out.leftHandTargetY = lerp(baseLeftHandPos.y, magHandY, t);
    out.leftHandTargetZ = lerp(baseLeftHandPos.z, magHandZ, t);
    out.leftHandBlend = t;
    out.leftHandPose = t > 0.35 ? magHandPose : 'support_c_clamp';
    out.leftHandPalmRollZ = -0.34 * t;
    out.leftHandPalmPitchX = 0.18 * t;
  } else if (p < sB) {
    const t = smoothstep(sA, sB, p);
    out.leftHandTargetX = lerp(magHandX + out.magOffsetX, pouchX, Math.pow(t, 2.0));
    out.leftHandTargetY = lerp(magHandY + out.magOffsetY, pouchY, Math.pow(t, 2.0));
    out.leftHandTargetZ = lerp(magHandZ + out.magOffsetZ, pouchZ, Math.pow(t, 2.0));
    out.leftHandBlend = 1;
    out.leftHandPose = magHandPose;
    out.leftHandPalmRollZ = -0.38 - t * 0.10;
    out.leftHandPalmPitchX = 0.20 + t * 0.08;
  } else if (p < sC) {
    const t = smoothstep(sB, sC, p);
    const inv = Math.pow(1 - t, 2.0);
    out.leftHandTargetX = lerp(magHandX + out.magOffsetX, pouchX, inv);
    out.leftHandTargetY = lerp(magHandY + out.magOffsetY, pouchY, inv);
    out.leftHandTargetZ = lerp(magHandZ + out.magOffsetZ, pouchZ, inv);
    out.leftHandBlend = 1;
    out.leftHandPose = magHandPose;
    out.leftHandPalmRollZ = -0.36;
    out.leftHandPalmPitchX = 0.20 - seatBump * 0.14;
  } else if (p < sD) {
    const reachT = smoothstep(sC, sC + (sD - sC) * 0.38, p);
    out.leftHandTargetX = lerp(magHandX, actX, reachT);
    out.leftHandTargetY = lerp(magHandY, actY, reachT);
    out.leftHandTargetZ = lerp(magHandZ, actZ + out.boltOffsetZ, reachT);
    out.leftHandBlend = 1;
    out.leftHandPose = actionHandPose;
    out.leftHandPalmRollZ = -0.18;
    out.leftHandPalmPitchX = -0.12 * actionPulse;
  } else {
    const retT = smoothstep(sD, 1.0, p);
    out.leftHandTargetX = lerp(actX, baseLeftHandPos.x, retT);
    out.leftHandTargetY = lerp(actY, baseLeftHandPos.y, retT);
    out.leftHandTargetZ = lerp(actZ, baseLeftHandPos.z, retT);
    out.leftHandBlend = 1 - retT;
    out.leftHandPose = retT > 0.55 ? 'support_c_clamp' : actionHandPose;
    out.leftHandPalmRollZ = lerp(-0.18, 0, retT);
    out.leftHandPalmPitchX = 0;
  }

  return true;
}

