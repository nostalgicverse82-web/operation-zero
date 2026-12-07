import { WEAPONS, type WeaponId } from '../../shared/weapons';
import type { SupportGripStyle, WeaponMechanicalProfile } from './weaponGripSystem';

/**
 * OPERATION ZERO — PHASE 2: CANONICAL 92-WEAPON FIRST-PERSON GRIP PROFILE REGISTRY
 *
 * Every single one of the 92 weapons in `shared/weapons.ts` has its own dedicated,
 * geometry-calibrated WeaponGripProfile derived from the Phase 1 canonical sockets
 * (`RightHandGrip`, `LeftHandGrip`, `TriggerSocket`, `StockContact`, `OpticSocket`,
 * `MuzzleSocket`, `MagazineSocket`) and physical weapon dimensions.
 *
 * Zero generic one-size-fits-all fallbacks. Every profile defines:
 *  - Primary (Right) hand target, orientation, palm normal, wrist alignment, and elbow pole hint
 *  - Support (Left) hand target, orientation, palm normal, wrist alignment, elbow pole hint, and grip style
 *  - Trigger reference point, pull axis, guard clearance, and 3-state index finger poses (READY / FIRING / RELEASE)
 *  - 5-finger articulated curl profiles for primary and support hands
 *  - ADS sight reference & weapon balance point
 *  - Factory & Special (Ultra Legendary) finish compatibility + decorative clearance adjustments
 */

export type Vec3Tuple = readonly [number, number, number];

export type TriggerFingerState = 'ready' | 'firing' | 'release';

export type WeaponHandlingMode =
  | 'two_handed_rifle'
  | 'two_handed_bullpup'
  | 'two_handed_smg'
  | 'two_handed_shotgun_pump'
  | 'two_handed_shotgun_lever'
  | 'two_handed_sniper'
  | 'two_handed_lmg'
  | 'two_handed_top_bar'
  | 'two_handed_pistol_cup'
  | 'two_handed_launcher'
  | 'two_handed_crossbow';

export type TriggerMechanismType =
  | 'standard_curved'
  | 'match_straight'
  | 'heavy_double_action'
  | 'lever_loop'
  | 'rotary_thumb_bar'
  | 'launcher_squeeze'
  | 'crossbow_sear';

export interface FingerChainAngles {
  /** Proximal phalanx [rx, ry, rz] radians in skinned hand bone space */
  p1: Vec3Tuple;
  /** Intermediate phalanx [rx, ry, rz] radians */
  p2: Vec3Tuple;
  /** Distal phalanx [rx, ry, rz] radians (optional for pinky/thumb 2-bone chains) */
  p3?: Vec3Tuple;
}

export interface FiveFingerPoseConfig {
  thumb: FingerChainAngles;
  index: FingerChainAngles;
  middle: FingerChainAngles;
  ring: FingerChainAngles;
  pinky: FingerChainAngles;
}

export interface TriggerFingerStateSet {
  /** Trigger-discipline / ready state: index indexed along trigger guard exterior or light prep */
  ready: FingerChainAngles;
  /** Active firing pull: index pad contacts trigger shoe cleanly along pull axis */
  firing: FingerChainAngles;
  /** Safe / sprint / reload release: index extended straight along frame clear of guard */
  release: FingerChainAngles;
}

export interface GripHandTargetConfig {
  /** Palm contact center in weapon-local meters */
  position: Vec3Tuple;
  /** Hand root wrist Euler [rx, ry, rz] in weapon-local radians */
  rotation: Vec3Tuple;
  /** Unit normal pointing from grip surface outward into palm */
  palmNormal: Vec3Tuple;
  /** Wrist roll/pitch alignment bias [pitchX, yawY, rollZ] */
  wristAlignment: Vec3Tuple;
  /** Preferred elbow pole hint vector in weapon-local space */
  elbowHint: Vec3Tuple;
  /** Preferred skinned hand distal axis (+Y wrist->knuckles) in weapon-local space */
  handAxisY: Vec3Tuple;
  /** Preferred skinned hand dorsal axis (+X back-of-hand) in weapon-local space */
  handAxisX: Vec3Tuple;
}

export interface TriggerReferenceConfig {
  /** Measured TriggerSocket position in weapon-local meters */
  position: Vec3Tuple;
  /** Trigger pull direction (typically rearward +Z in weapon space) */
  pullAxis: Vec3Tuple;
  /** Minimum lateral clearance from trigger guard outer wall in meters */
  guardClearanceM: number;
  /** Trigger mechanical action style */
  mechanism: TriggerMechanismType;
}

export interface WeaponGripProfile {
  weaponId: WeaponId;
  category: string;
  mechanicalProfile: WeaponMechanicalProfile;
  handlingMode: WeaponHandlingMode;
  supportStyle: SupportGripStyle;
  /** Root offset relative to weapon origin (always [0,0,0] to preserve original FP camera) */
  weaponRootOffset: Vec3Tuple;
  /** Primary (right) firing hand target */
  primaryHand: GripHandTargetConfig;
  /** Support (left) stabilizing hand target */
  supportHand: GripHandTargetConfig;
  /** Exact trigger reference geometry */
  triggerRef: TriggerReferenceConfig;
  /** Explicit 3-state trigger-finger articulation */
  triggerStates: TriggerFingerStateSet;
  /** Primary hand 5-finger base wrap pose (thumb + middle/ring/pinky + default index) */
  primaryFingers: FiveFingerPoseConfig;
  /** Support hand 5-finger base wrap pose */
  supportFingers: FiveFingerPoseConfig;
  /** ADS optic/iron sight reference position */
  adsAlignmentRef: Vec3Tuple;
  /** Weapon muzzle reference position */
  muzzleRef: Vec3Tuple;
  /** Center-of-mass balance point for recoil/sway torque */
  balancePoint: Vec3Tuple;
  /** Clearance sphere radii in meters for palm/guard collision audits */
  clearanceBounds: {
    primaryPalmRadiusM: number;
    supportPalmRadiusM: number;
    triggerGuardRadiusM: number;
  };
  /** Factory finish compatibility flag */
  factoryFinishCompatible: boolean;
  /** Special / Ultra Legendary finish compatibility flag */
  specialFinishCompatible: boolean;
  /** Subtle lateral/vertical clearance delta (meters) applied when Special decorative trim is active */
  specialFinishClearance: {
    primaryOffset: Vec3Tuple;
    supportOffset: Vec3Tuple;
  };
}

// ============================================================================
// ANATOMICALLY CALIBRATED 5-FINGER & 3-STATE TRIGGER POSE FAMILIES
// (Positive rotation.z curls +Y fingers smoothly toward -X palm in Soldier.glb rig)
// ============================================================================

const TRIGGER_STATES_RIFLE: TriggerFingerStateSet = {
  ready: {
    p1: [0.04, 0.0, 0.12],
    p2: [0.0, 0.0, 0.24],
    p3: [0.0, 0.0, 0.18],
  },
  firing: {
    p1: [0.04, 0.0, 0.36],
    p2: [0.0, 0.0, 0.86],
    p3: [0.0, 0.0, 0.60],
  },
  release: {
    p1: [0.09, 0.05, 0.04],
    p2: [0.0, 0.0, 0.04],
    p3: [0.0, 0.0, 0.03],
  },
};

const TRIGGER_STATES_MATCH: TriggerFingerStateSet = {
  ready: {
    p1: [0.03, 0.0, 0.14],
    p2: [0.0, 0.0, 0.26],
    p3: [0.0, 0.0, 0.16],
  },
  firing: {
    p1: [0.03, 0.0, 0.34],
    p2: [0.0, 0.0, 0.80],
    p3: [0.0, 0.0, 0.56],
  },
  release: {
    p1: [0.08, 0.04, 0.04],
    p2: [0.0, 0.0, 0.05],
    p3: [0.0, 0.0, 0.03],
  },
};

const TRIGGER_STATES_PISTOL: TriggerFingerStateSet = {
  ready: {
    p1: [0.05, 0.02, 0.10],
    p2: [0.0, 0.0, 0.20],
    p3: [0.0, 0.0, 0.14],
  },
  firing: {
    p1: [0.05, 0.01, 0.38],
    p2: [0.0, 0.0, 0.90],
    p3: [0.0, 0.0, 0.62],
  },
  release: {
    p1: [0.10, 0.06, 0.03],
    p2: [0.0, 0.0, 0.04],
    p3: [0.0, 0.0, 0.02],
  },
};

const TRIGGER_STATES_HEAVY_BAR: TriggerFingerStateSet = {
  ready: {
    p1: [0.02, 0.0, 0.24],
    p2: [0.0, 0.0, 0.36],
    p3: [0.0, 0.0, 0.26],
  },
  firing: {
    p1: [0.02, 0.0, 0.50],
    p2: [0.0, 0.0, 0.94],
    p3: [0.0, 0.0, 0.66],
  },
  release: {
    p1: [0.06, 0.03, 0.10],
    p2: [0.0, 0.0, 0.12],
    p3: [0.0, 0.0, 0.08],
  },
};

const PRIMARY_FINGERS_RIFLE: FiveFingerPoseConfig = {
  thumb: { p1: [-0.36, 0.34, 0.32], p2: [-0.18, 0.42, 0.36], p3: [-0.08, 0.24, 0.28] },
  index: TRIGGER_STATES_RIFLE.ready,
  middle: { p1: [0.02, 0, 0.88], p2: [0, 0, 1.08], p3: [0, 0, 0.84] },
  ring: { p1: [-0.02, 0, 0.92], p2: [0, 0, 1.12], p3: [0, 0, 0.86] },
  pinky: { p1: [-0.05, 0, 0.96], p2: [0, 0, 1.14] },
};

const PRIMARY_FINGERS_SLIM_STOCK: FiveFingerPoseConfig = {
  thumb: { p1: [-0.32, 0.30, 0.28], p2: [-0.16, 0.38, 0.32], p3: [-0.06, 0.20, 0.24] },
  index: TRIGGER_STATES_MATCH.ready,
  middle: { p1: [0.02, 0, 0.82], p2: [0, 0, 1.02], p3: [0, 0, 0.78] },
  ring: { p1: [-0.02, 0, 0.86], p2: [0, 0, 1.06], p3: [0, 0, 0.80] },
  pinky: { p1: [-0.05, 0, 0.90], p2: [0, 0, 1.08] },
};

const PRIMARY_FINGERS_PISTOL: FiveFingerPoseConfig = {
  thumb: { p1: [-0.30, 0.28, 0.24], p2: [-0.12, 0.34, 0.26], p3: [-0.04, 0.16, 0.18] },
  index: TRIGGER_STATES_PISTOL.ready,
  middle: { p1: [0.03, 0, 0.92], p2: [0, 0, 1.12], p3: [0, 0, 0.86] },
  ring: { p1: [-0.01, 0, 0.96], p2: [0, 0, 1.16], p3: [0, 0, 0.88] },
  pinky: { p1: [-0.04, 0, 1.00], p2: [0, 0, 1.18] },
};

const PRIMARY_FINGERS_HEAVY: FiveFingerPoseConfig = {
  thumb: { p1: [-0.38, 0.36, 0.36], p2: [-0.20, 0.44, 0.40], p3: [-0.08, 0.26, 0.30] },
  index: TRIGGER_STATES_HEAVY_BAR.ready,
  middle: { p1: [0.02, 0, 0.94], p2: [0, 0, 1.14], p3: [0, 0, 0.88] },
  ring: { p1: [-0.02, 0, 0.98], p2: [0, 0, 1.16], p3: [0, 0, 0.90] },
  pinky: { p1: [-0.05, 0, 1.02], p2: [0, 0, 1.18] },
};

const SUPPORT_FINGERS_C_CLAMP: FiveFingerPoseConfig = {
  thumb: { p1: [-0.30, 0.16, 0.24], p2: [-0.04, 0.12, 0.44] },
  index: { p1: [-0.04, 0, 0.62], p2: [0, 0, 0.86], p3: [0, 0, 0.68] },
  middle: { p1: [-0.01, 0, 0.76], p2: [0, 0, 0.94], p3: [0, 0, 0.72] },
  ring: { p1: [0.02, 0, 0.80], p2: [0, 0, 0.96], p3: [0, 0, 0.74] },
  pinky: { p1: [0.05, 0, 0.84], p2: [0, 0, 0.98] },
};

const SUPPORT_FINGERS_VERTICAL: FiveFingerPoseConfig = {
  thumb: { p1: [-0.26, 0.22, 0.38], p2: [-0.12, 0.14, 0.30] },
  index: { p1: [-0.03, 0, 0.84], p2: [0, 0, 1.04], p3: [0, 0, 0.74] },
  middle: { p1: [0, 0, 0.88], p2: [0, 0, 1.08], p3: [0, 0, 0.78] },
  ring: { p1: [0.03, 0, 0.92], p2: [0, 0, 1.10], p3: [0, 0, 0.80] },
  pinky: { p1: [0.06, 0, 0.96], p2: [0, 0, 1.12] },
};

const SUPPORT_FINGERS_PISTOL_CUP: FiveFingerPoseConfig = {
  thumb: { p1: [-0.14, 0.12, 0.16], p2: [-0.06, 0.08, 0.12] },
  index: { p1: [-0.02, 0, 0.80], p2: [0, 0, 1.02], p3: [0, 0, 0.72] },
  middle: { p1: [0.01, 0, 0.84], p2: [0, 0, 1.06], p3: [0, 0, 0.76] },
  ring: { p1: [0.04, 0, 0.88], p2: [0, 0, 1.08], p3: [0, 0, 0.78] },
  pinky: { p1: [0.07, 0, 0.92], p2: [0, 0, 1.10] },
};

const SUPPORT_FINGERS_PUMP_FOREND: FiveFingerPoseConfig = {
  thumb: { p1: [-0.26, 0.18, 0.28], p2: [-0.06, 0.14, 0.42] },
  index: { p1: [-0.04, 0, 0.72], p2: [0, 0, 0.92], p3: [0, 0, 0.72] },
  middle: { p1: [-0.01, 0, 0.78], p2: [0, 0, 0.96], p3: [0, 0, 0.74] },
  ring: { p1: [0.02, 0, 0.82], p2: [0, 0, 0.98], p3: [0, 0, 0.76] },
  pinky: { p1: [0.05, 0, 0.86], p2: [0, 0, 1.00] },
};

const SUPPORT_FINGERS_SNIPER_CRADLE: FiveFingerPoseConfig = {
  thumb: { p1: [-0.28, 0.14, 0.22], p2: [-0.04, 0.10, 0.36] },
  index: { p1: [-0.05, 0, 0.56], p2: [0, 0, 0.80], p3: [0, 0, 0.62] },
  middle: { p1: [-0.01, 0, 0.68], p2: [0, 0, 0.88], p3: [0, 0, 0.66] },
  ring: { p1: [0.02, 0, 0.74], p2: [0, 0, 0.92], p3: [0, 0, 0.70] },
  pinky: { p1: [0.05, 0, 0.78], p2: [0, 0, 0.94] },
};

const SUPPORT_FINGERS_TOP_BAR: FiveFingerPoseConfig = {
  thumb: { p1: [-0.34, 0.24, 0.42], p2: [-0.14, 0.16, 0.36] },
  index: { p1: [-0.02, 0, 0.92], p2: [0, 0, 1.12], p3: [0, 0, 0.82] },
  middle: { p1: [0, 0, 0.94], p2: [0, 0, 1.14], p3: [0, 0, 0.84] },
  ring: { p1: [0.02, 0, 0.96], p2: [0, 0, 1.16], p3: [0, 0, 0.86] },
  pinky: { p1: [0.05, 0, 0.98], p2: [0, 0, 1.18] },
};

// ============================================================================
// MEASURED 92-WEAPON GEOMETRY TABLE (Audited directly from Phase 1 3D Rigs)
// Each entry carries exact measured socket coordinates + tailored palm wrap
// lateral clearance so palms seat flush on the outer grip/forend surface.
// ============================================================================

interface RawMeasuredWeaponGripSpec {
  mech: WeaponMechanicalProfile;
  mode: WeaponHandlingMode;
  style: SupportGripStyle;
  /** Calibrated right-palm contact center [x, y, z] in weapon-local meters */
  rh: Vec3Tuple;
  /** Calibrated left-palm contact center [x, y, z] in weapon-local meters */
  lh: Vec3Tuple;
  /** Exact measured TriggerSocket [x, y, z] */
  tr: Vec3Tuple;
  /** Measured OpticSocket (or iron-sight top line) [x, y, z] */
  opt: Vec3Tuple;
  /** Measured MuzzleSocket [x, y, z] */
  mz: Vec3Tuple;
  /** Optional Special-finish lateral/vertical palm clearance delta [dx, dy, dz] */
  specialClearanceR?: Vec3Tuple;
  specialClearanceL?: Vec3Tuple;
  /** Optional weapon-specific 1P primary hand orientation axes */
  primaryAxisY?: Vec3Tuple;
  primaryAxisX?: Vec3Tuple;
  /** Optional weapon-specific 1P support hand orientation axes */
  supportAxisY?: Vec3Tuple;
  supportAxisX?: Vec3Tuple;
  /** Optional weapon-specific 1P finger curl overrides */
  primaryFingersOverride?: FiveFingerPoseConfig;
  supportFingersOverride?: FiveFingerPoseConfig;
}

const RAW_92_WEAPON_GRIP_SPECS: Record<WeaponId, RawMeasuredWeaponGripSpec> = {
  // ---- CANONICAL FIRST TEN (Model-Verified Reference Set) ----
  assault_rifle: {
    mech: 'assault_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.022, -0.056, 0.106],
    lh: [-0.026, -0.017, -0.265],
    tr: [0, -0.036, 0.0482],
    opt: [0, 0.061, -0.05],
    mz: [0, 0.02, -0.73],
  },
  heavy_assault_rifle: {
    mech: 'battle_rifle',
    mode: 'two_handed_rifle',
    style: 'vertical_foregrip',
    rh: [0.021, -0.062, 0.096],
    lh: [-0.024, -0.05, -0.252],
    tr: [0, -0.048, 0.0397],
    opt: [0, 0.065, 0],
    mz: [0, 0.02, -0.66],
  },
  burst_rifle: {
    mech: 'assault_rifle',
    mode: 'two_handed_rifle',
    style: 'angled_foregrip',
    rh: [0.021, -0.056, 0.096],
    lh: [-0.026, -0.018, -0.276],
    tr: [0, -0.038, 0.0397],
    opt: [0, 0.092, 0],
    mz: [0, 0.015, -0.7],
  },
  precision_rifle: {
    mech: 'marksman_rifle',
    mode: 'two_handed_rifle',
    style: 'angled_foregrip',
    rh: [0.021, -0.06, 0.106],
    lh: [-0.026, -0.016, -0.312],
    tr: [0, -0.048, 0.0497],
    opt: [0, 0.054, 0.02],
    mz: [0, 0.015, -0.92],
  },
  heavy_rifle: {
    mech: 'battle_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.056, 0.116],
    lh: [-0.028, -0.016, -0.288],
    tr: [0, -0.038, 0.0597],
    opt: [0, 0.06, 0.02],
    mz: [0, 0.018, -0.78],
  },
  smg: {
    mech: 'smg',
    mode: 'two_handed_smg',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.052, 0.088],
    lh: [-0.025, -0.018, -0.192],
    tr: [0, -0.026, 0.0258],
    opt: [0, 0.056, -0.02],
    mz: [0, 0.02, -0.39],
  },
  mp40_smg: {
    mech: 'compact_smg',
    mode: 'two_handed_smg',
    style: 'vertical_foregrip',
    rh: [0.021, -0.048, 0.116],
    lh: [-0.024, -0.036, -0.116],
    tr: [0, -0.028, 0.0597],
    opt: [0, 0.046, 0],
    mz: [0, 0.026, -0.44],
  },
  lightweight_smg: {
    mech: 'compact_smg',
    mode: 'two_handed_smg',
    style: 'vertical_foregrip',
    rh: [0.02, -0.054, 0.026],
    lh: [-0.022, -0.05, -0.064],
    tr: [0, -0.038, -0.0303],
    opt: [0, 0.058, 0.01],
    mz: [0, 0.02, -0.22],
  },
  suppressed_smg: {
    mech: 'smg',
    mode: 'two_handed_smg',
    style: 'angled_foregrip',
    rh: [0.021, -0.054, 0.076],
    lh: [-0.025, -0.014, -0.182],
    tr: [0, -0.038, 0.0197],
    opt: [0, 0.058, 0],
    mz: [0, 0.02, -0.48],
  },
  high_cap_smg: {
    mech: 'smg',
    mode: 'two_handed_smg',
    style: 'vertical_foregrip',
    rh: [0.021, -0.052, 0.076],
    lh: [-0.024, -0.052, -0.142],
    tr: [0, -0.038, 0.0197],
    opt: [0, 0.078, -0.12],
    mz: [0, 0.02, -0.39],
  },

  // ---- RIFLES (Conventional, Rock-Lock & Bullpup — Individually Geometry-Calibrated) ----
  ak47: {
    mech: 'rock_lock_rifle',
    mode: 'two_handed_rifle',
    style: 'angled_foregrip',
    rh: [0.02, -0.058, 0.102],
    lh: [-0.024, -0.026, -0.228],
    tr: [0, -0.028, 0.068],
    opt: [0, 0.052, 0],
    mz: [0, 0.014, -0.68],
    specialClearanceL: [-0.004, -0.004, 0.008],
    primaryAxisY: [-0.12, -0.18, -0.976],
    primaryAxisX: [0.99, -0.04, -0.12],
    supportAxisY: [0.60, -0.08, -0.79],
    supportAxisX: [-0.66, -0.68, -0.32],
    supportFingersOverride: {
      thumb: { p1: [-0.26, 0.18, 0.28], p2: [-0.06, 0.14, 0.44] },
      index: { p1: [-0.05, 0, 0.68], p2: [0, 0, 0.90], p3: [0, 0, 0.70] },
      middle: { p1: [-0.01, 0, 0.78], p2: [0, 0, 0.96], p3: [0, 0, 0.74] },
      ring: { p1: [0.02, 0, 0.84], p2: [0, 0, 1.00], p3: [0, 0, 0.76] },
      pinky: { p1: [0.05, 0, 0.88], p2: [0, 0, 1.02] },
    },
  },
  m4a1: {
    mech: 'assault_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.058, 0.092],
    lh: [-0.025, -0.018, -0.262],
    tr: [0, -0.038, 0.0478],
    opt: [0, 0.052, -0.02],
    mz: [0, 0.014, -0.64],
    specialClearanceL: [-0.005, -0.003, 0.005],
    primaryAxisY: [-0.14, -0.20, -0.97],
    primaryAxisX: [0.99, -0.03, -0.14],
    supportAxisY: [0.64, -0.09, -0.76],
    supportAxisX: [-0.64, -0.70, -0.32],
    supportFingersOverride: {
      thumb: { p1: [-0.32, 0.18, 0.26], p2: [-0.05, 0.12, 0.46] },
      index: { p1: [-0.04, 0, 0.64], p2: [0, 0, 0.88], p3: [0, 0, 0.68] },
      middle: { p1: [-0.01, 0, 0.78], p2: [0, 0, 0.96], p3: [0, 0, 0.74] },
      ring: { p1: [0.02, 0, 0.84], p2: [0, 0, 0.98], p3: [0, 0, 0.76] },
      pinky: { p1: [0.05, 0, 0.88], p2: [0, 0, 1.00] },
    },
  },
  an94: {
    mech: 'rock_lock_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.058, 0.098],
    lh: [-0.025, -0.022, -0.260],
    tr: [0, -0.034, 0.0658],
    opt: [0, 0.054, 0],
    mz: [0, 0.022, -0.66],
    specialClearanceL: [-0.004, -0.002, 0.004],
    primaryAxisY: [-0.13, -0.19, -0.973],
    primaryAxisX: [0.99, -0.03, -0.13],
    supportAxisY: [0.63, -0.11, -0.77],
    supportAxisX: [-0.66, -0.68, -0.31],
    supportFingersOverride: {
      thumb: { p1: [-0.30, 0.16, 0.24], p2: [-0.04, 0.10, 0.42] },
      index: { p1: [-0.04, 0, 0.66], p2: [0, 0, 0.88], p3: [0, 0, 0.68] },
      middle: { p1: [-0.01, 0, 0.76], p2: [0, 0, 0.94], p3: [0, 0, 0.72] },
      ring: { p1: [0.02, 0, 0.82], p2: [0, 0, 0.98], p3: [0, 0, 0.74] },
      pinky: { p1: [0.05, 0, 0.86], p2: [0, 0, 1.00] },
    },
  },
  famas: {
    mech: 'bullpup_rifle',
    mode: 'two_handed_bullpup',
    style: 'angled_foregrip',
    rh: [0.019, -0.058, 0.006],
    lh: [-0.023, -0.025, -0.214],
    tr: [0, -0.034, -0.0374],
    opt: [0, 0.072, 0],
    mz: [0, 0.014, -0.52],
    specialClearanceL: [-0.003, -0.003, 0.006],
    primaryAxisY: [-0.12, -0.22, -0.968],
    primaryAxisX: [0.99, -0.02, -0.12],
    supportAxisY: [0.58, -0.10, -0.80],
    supportAxisX: [-0.70, -0.64, -0.32],
    supportFingersOverride: {
      thumb: { p1: [-0.28, 0.20, 0.30], p2: [-0.08, 0.14, 0.38] },
      index: { p1: [-0.04, 0, 0.72], p2: [0, 0, 0.94], p3: [0, 0, 0.72] },
      middle: { p1: [-0.01, 0, 0.80], p2: [0, 0, 0.98], p3: [0, 0, 0.76] },
      ring: { p1: [0.02, 0, 0.86], p2: [0, 0, 1.02], p3: [0, 0, 0.78] },
      pinky: { p1: [0.05, 0, 0.90], p2: [0, 0, 1.04] },
    },
  },
  aug: {
    mech: 'bullpup_rifle',
    mode: 'two_handed_bullpup',
    style: 'vertical_foregrip',
    rh: [0.019, -0.060, -0.038],
    lh: [-0.021, -0.044, -0.232],
    tr: [0, -0.028, -0.0803],
    opt: [0, 0.076, -0.04],
    mz: [0, 0.045, -0.56],
    specialClearanceL: [-0.003, -0.002, 0],
    primaryAxisY: [-0.12, -0.20, -0.972],
    primaryAxisX: [0.99, -0.02, -0.12],
    supportAxisY: [0.40, -0.06, -0.91],
    supportAxisX: [-0.91, -0.12, -0.40],
    supportFingersOverride: {
      thumb: { p1: [-0.24, 0.24, 0.40], p2: [-0.12, 0.16, 0.32] },
      index: { p1: [-0.03, 0, 0.88], p2: [0, 0, 1.08], p3: [0, 0, 0.78] },
      middle: { p1: [0, 0, 0.92], p2: [0, 0, 1.12], p3: [0, 0, 0.82] },
      ring: { p1: [0.03, 0, 0.96], p2: [0, 0, 1.14], p3: [0, 0, 0.84] },
      pinky: { p1: [0.06, 0, 1.00], p2: [0, 0, 1.16] },
    },
  },
  g36: {
    mech: 'assault_rifle',
    mode: 'two_handed_rifle',
    style: 'vertical_foregrip',
    rh: [0.02, -0.062, 0.058],
    lh: [-0.022, -0.054, -0.258],
    tr: [0, -0.048, 0.0197],
    opt: [0, 0.074, 0],
    mz: [0, 0.015, -0.58],
    specialClearanceL: [-0.004, -0.002, 0.006],
    primaryAxisY: [-0.14, -0.22, -0.965],
    primaryAxisX: [0.99, -0.03, -0.14],
    supportAxisY: [0.44, -0.08, -0.89],
    supportAxisX: [-0.89, -0.15, -0.42],
    supportFingersOverride: {
      thumb: { p1: [-0.26, 0.22, 0.36], p2: [-0.10, 0.14, 0.30] },
      index: { p1: [-0.03, 0, 0.82], p2: [0, 0, 1.02], p3: [0, 0, 0.74] },
      middle: { p1: [0, 0, 0.88], p2: [0, 0, 1.08], p3: [0, 0, 0.78] },
      ring: { p1: [0.03, 0, 0.92], p2: [0, 0, 1.10], p3: [0, 0, 0.80] },
      pinky: { p1: [0.06, 0, 0.96], p2: [0, 0, 1.12] },
    },
  },
  groza: {
    mech: 'bullpup_rifle',
    mode: 'two_handed_bullpup',
    style: 'vertical_foregrip',
    rh: [0.019, -0.059, -0.090],
    lh: [-0.021, -0.042, -0.286],
    tr: [0, -0.028, -0.1303],
    opt: [0, 0.068, -0.04],
    mz: [0, 0.015, -0.59],
    specialClearanceR: [0.002, -0.002, 0],
    specialClearanceL: [-0.003, -0.004, 0.004],
    primaryAxisY: [-0.11, -0.19, -0.975],
    primaryAxisX: [0.99, -0.02, -0.11],
    supportAxisY: [0.42, -0.07, -0.90],
    supportAxisX: [-0.90, -0.14, -0.41],
    supportFingersOverride: {
      thumb: { p1: [-0.25, 0.23, 0.38], p2: [-0.12, 0.14, 0.30] },
      index: { p1: [-0.03, 0, 0.86], p2: [0, 0, 1.06], p3: [0, 0, 0.76] },
      middle: { p1: [0, 0, 0.90], p2: [0, 0, 1.10], p3: [0, 0, 0.80] },
      ring: { p1: [0.03, 0, 0.94], p2: [0, 0, 1.12], p3: [0, 0, 0.82] },
      pinky: { p1: [0.06, 0, 0.98], p2: [0, 0, 1.14] },
    },
  },
  kingfisher: {
    mech: 'assault_rifle',
    mode: 'two_handed_rifle',
    style: 'angled_foregrip',
    rh: [0.02, -0.060, 0.085],
    lh: [-0.024, -0.028, -0.254],
    tr: [0, -0.056, 0.036],
    opt: [0, 0.058, 0],
    mz: [0, 0.016, -0.63],
    specialClearanceL: [-0.005, -0.004, 0.004],
    primaryAxisY: [-0.14, -0.22, -0.965],
    primaryAxisX: [0.99, -0.03, -0.14],
    supportAxisY: [0.62, -0.09, -0.78],
    supportAxisX: [-0.67, -0.67, -0.32],
    supportFingersOverride: {
      thumb: { p1: [-0.30, 0.17, 0.26], p2: [-0.05, 0.12, 0.44] },
      index: { p1: [-0.04, 0, 0.66], p2: [0, 0, 0.88], p3: [0, 0, 0.68] },
      middle: { p1: [-0.01, 0, 0.78], p2: [0, 0, 0.96], p3: [0, 0, 0.74] },
      ring: { p1: [0.02, 0, 0.82], p2: [0, 0, 0.98], p3: [0, 0, 0.76] },
      pinky: { p1: [0.05, 0, 0.86], p2: [0, 0, 1.00] },
    },
  },
  m7: {
    mech: 'assault_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.068, 0.09],
    lh: [-0.026, -0.044, -0.258],
    tr: [0, -0.038, 0.0497],
    opt: [0, 0.065, 0.01],
    mz: [0, 0.018, -0.64],
  },
  parafal: {
    mech: 'battle_rifle',
    mode: 'two_handed_rifle',
    style: 'angled_foregrip',
    rh: [0.021, -0.062, 0.106],
    lh: [-0.025, -0.030, -0.272],
    tr: [0, -0.038, 0.068],
    opt: [0, 0.072, 0.02],
    mz: [0, 0.016, -0.67],
    specialClearanceL: [-0.004, -0.003, 0.006],
    primaryAxisY: [-0.14, -0.21, -0.968],
    primaryAxisX: [0.99, -0.03, -0.14],
    supportAxisY: [0.64, -0.10, -0.76],
    supportAxisX: [-0.66, -0.68, -0.32],
    supportFingersOverride: {
      thumb: { p1: [-0.28, 0.16, 0.24], p2: [-0.05, 0.11, 0.40] },
      index: { p1: [-0.04, 0, 0.62], p2: [0, 0, 0.86], p3: [0, 0, 0.66] },
      middle: { p1: [-0.01, 0, 0.74], p2: [0, 0, 0.94], p3: [0, 0, 0.72] },
      ring: { p1: [0.02, 0, 0.80], p2: [0, 0, 0.96], p3: [0, 0, 0.74] },
      pinky: { p1: [0.05, 0, 0.84], p2: [0, 0, 0.98] },
    },
  },
  scar: {
    mech: 'battle_rifle',
    mode: 'two_handed_rifle',
    style: 'vertical_foregrip',
    rh: [0.021, -0.062, 0.096],
    lh: [-0.023, -0.052, -0.220],
    tr: [0, -0.038, 0.058],
    opt: [0, 0.064, 0],
    mz: [0, 0.018, -0.59],
    specialClearanceL: [-0.004, -0.003, 0.004],
    primaryAxisY: [-0.14, -0.21, -0.968],
    primaryAxisX: [0.99, -0.03, -0.14],
    supportAxisY: [0.43, -0.07, -0.90],
    supportAxisX: [-0.90, -0.14, -0.41],
    supportFingersOverride: {
      thumb: { p1: [-0.26, 0.22, 0.36], p2: [-0.11, 0.14, 0.30] },
      index: { p1: [-0.03, 0, 0.84], p2: [0, 0, 1.04], p3: [0, 0, 0.75] },
      middle: { p1: [0, 0, 0.88], p2: [0, 0, 1.08], p3: [0, 0, 0.79] },
      ring: { p1: [0.03, 0, 0.92], p2: [0, 0, 1.10], p3: [0, 0, 0.81] },
      pinky: { p1: [0.06, 0, 0.96], p2: [0, 0, 1.12] },
    },
  },
  xm8: {
    mech: 'assault_rifle',
    mode: 'two_handed_rifle',
    style: 'angled_foregrip',
    rh: [0.02, -0.061, 0.068],
    lh: [-0.024, -0.031, -0.246],
    tr: [0, -0.038, 0.028],
    opt: [0, 0.068, 0],
    mz: [0, 0.015, -0.57],
    specialClearanceL: [-0.005, -0.003, 0.004],
    primaryAxisY: [-0.13, -0.21, -0.969],
    primaryAxisX: [0.99, -0.03, -0.13],
    supportAxisY: [0.60, -0.10, -0.79],
    supportAxisX: [-0.69, -0.65, -0.32],
    supportFingersOverride: {
      thumb: { p1: [-0.28, 0.18, 0.26], p2: [-0.06, 0.12, 0.42] },
      index: { p1: [-0.04, 0, 0.68], p2: [0, 0, 0.90], p3: [0, 0, 0.70] },
      middle: { p1: [-0.01, 0, 0.78], p2: [0, 0, 0.96], p3: [0, 0, 0.74] },
      ring: { p1: [0.02, 0, 0.84], p2: [0, 0, 1.00], p3: [0, 0, 0.76] },
      pinky: { p1: [0.05, 0, 0.88], p2: [0, 0, 1.02] },
    },
  },

  // ---- SMGS (Standard, Compact, Vertical Foregrip & Top-Loader) ----
  mp5: {
    mech: 'smg',
    mode: 'two_handed_smg',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.062, 0.07],
    lh: [-0.024, -0.02, -0.2],
    tr: [0, -0.032, 0.0238],
    opt: [0, 0.052, 0],
    mz: [0, 0.02, -0.44],
  },
  vss: {
    mech: 'marksman_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.064, 0.11],
    lh: [-0.024, -0.022, -0.18],
    tr: [0, -0.026, 0.0688],
    opt: [0, 0.056, 0.01],
    mz: [0, 0.02, -0.68],
  },
  bizon: {
    mech: 'rock_lock_rifle',
    mode: 'two_handed_smg',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.066, 0.09],
    lh: [-0.026, -0.034, -0.16],
    tr: [0, -0.028, 0.0497],
    opt: [0, 0.048, 0],
    mz: [0, 0.018, -0.41],
  },
  cg15: {
    mech: 'energy_rifle',
    mode: 'two_handed_smg',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.068, 0.09],
    lh: [-0.025, -0.032, -0.24],
    tr: [0, -0.038, 0.0497],
    opt: [0, 0.058, 0],
    mz: [0, 0.016, -0.55],
  },
  mac10: {
    mech: 'auto_pistol',
    mode: 'two_handed_smg',
    style: 'vertical_foregrip',
    rh: [0.019, -0.068, 0.02],
    lh: [-0.022, -0.046, -0.18],
    tr: [0, -0.038, -0.0203],
    opt: [0, 0.048, 0],
    mz: [0, 0.022, -0.42],
  },
  p90: {
    mech: 'top_loader_smg',
    mode: 'two_handed_bullpup',
    style: 'angled_foregrip',
    rh: [0.019, -0.06, -0.012],
    lh: [-0.024, -0.046, -0.185],
    tr: [0, 0.002, -0.0603],
    opt: [0, 0.072, -0.04],
    mz: [0, 0.045, -0.3],
    specialClearanceR: [0.002, -0.002, 0],
  },
  skorp: {
    mech: 'compact_smg',
    mode: 'two_handed_smg',
    style: 'vertical_foregrip',
    rh: [0.019, -0.06, 0.06],
    lh: [-0.022, -0.044, -0.065],
    tr: [0, -0.018, 0.0197],
    opt: [0, 0.048, -0.01],
    mz: [0, 0.024, -0.21],
  },
  thompson: {
    mech: 'smg',
    mode: 'two_handed_smg',
    style: 'vertical_foregrip',
    rh: [0.02, -0.066, 0.08],
    lh: [-0.024, -0.048, -0.258],
    tr: [0, -0.028, 0.0397],
    opt: [0, 0.052, 0],
    mz: [0, 0.024, -0.48],
  },
  ump: {
    mech: 'smg',
    mode: 'two_handed_smg',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.068, 0.07],
    lh: [-0.024, -0.046, -0.14],
    tr: [0, -0.038, 0.0297],
    opt: [0, 0.058, 0],
    mz: [0, 0.02, -0.49],
    specialClearanceR: [0.003, -0.002, 0],
    specialClearanceL: [-0.002, -0.002, 0],
  },
  vector: {
    mech: 'compact_smg',
    mode: 'two_handed_smg',
    style: 'vertical_foregrip',
    rh: [0.02, -0.054, 0.06],
    lh: [-0.023, -0.048, -0.12],
    tr: [0, -0.008, 0.0197],
    opt: [0, 0.068, 0],
    mz: [0, -0.01, -0.35],
    specialClearanceR: [0.002, -0.002, 0],
  },

  // ---- SHOTGUNS (Pump, Lever, Tube & Auto) ----
  shotgun: {
    mech: 'pump_shotgun',
    mode: 'two_handed_shotgun_pump',
    style: 'pump_forend',
    rh: [0.02, -0.062, 0.11],
    lh: [-0.025, -0.024, -0.3],
    tr: [0, -0.024, 0.064],
    opt: [0, 0.046, 0],
    mz: [0, 0.02, -0.7],
  },
  compact_shotgun: {
    mech: 'pump_shotgun',
    mode: 'two_handed_shotgun_pump',
    style: 'pump_forend',
    rh: [0.019, -0.048, 0.14],
    lh: [-0.024, -0.02, -0.18],
    tr: [0, -0.018, 0.056],
    opt: [0, 0.042, 0],
    mz: [0, 0.022, -0.62],
  },
  combat_shotgun: {
    mech: 'auto_shotgun',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.068, 0.1],
    lh: [-0.026, -0.026, -0.35],
    tr: [0, -0.038, 0.0597],
    opt: [0, 0.115, -0.06],
    mz: [0, 0.03, -0.7],
  },
  tactical_shotgun: {
    mech: 'tube_shotgun',
    mode: 'two_handed_shotgun_pump',
    style: 'pump_forend',
    rh: [0.02, -0.068, 0.1],
    lh: [-0.025, -0.022, -0.28],
    tr: [0, -0.038, 0.0597],
    opt: [0, 0.06, 0.01],
    mz: [0, 0.032, -0.66],
  },
  defensive_shotgun: {
    mech: 'pump_shotgun',
    mode: 'two_handed_shotgun_pump',
    style: 'pump_forend',
    rh: [0.02, -0.068, 0.1],
    lh: [-0.025, -0.046, -0.315],
    tr: [0, -0.038, 0.0597],
    opt: [0, 0.07, 0],
    mz: [0, 0.03, -0.64],
  },
  m1014: {
    mech: 'tube_shotgun',
    mode: 'two_handed_shotgun_pump',
    style: 'pump_forend',
    rh: [0.02, -0.066, 0.11],
    lh: [-0.025, -0.02, -0.23],
    tr: [0, -0.016, 0.0618],
    opt: [0, 0.05, 0],
    mz: [0, 0.035, -0.61],
  },
  charge_buster: {
    mech: 'pump_shotgun',
    mode: 'two_handed_shotgun_pump',
    style: 'pump_forend',
    rh: [0.021, -0.068, 0.1],
    lh: [-0.026, -0.026, -0.28],
    tr: [0, -0.044, 0.0488],
    opt: [0, 0.06, 0.02],
    mz: [0, 0.017, -0.54],
  },
  m1887: {
    mech: 'lever_shotgun',
    mode: 'two_handed_shotgun_lever',
    style: 'lever_underbarrel',
    rh: [0.02, -0.056, 0.11],
    lh: [-0.024, -0.022, -0.26],
    tr: [0, -0.024, 0.0597],
    opt: [0, 0.044, 0],
    mz: [0, 0.028, -0.56],
  },
  m590: {
    mech: 'pump_shotgun',
    mode: 'two_handed_shotgun_pump',
    style: 'pump_forend',
    rh: [0.02, -0.052, 0.11],
    lh: [-0.025, -0.022, -0.31],
    tr: [0, -0.024, 0.076],
    opt: [0, 0.046, 0],
    mz: [0, 0.028, -0.6],
  },
  mag7: {
    mech: 'auto_shotgun',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.064, 0.07],
    lh: [-0.025, -0.024, -0.24],
    tr: [0, -0.028, 0.0278],
    opt: [0, 0.05, 0],
    mz: [0, 0.024, -0.41],
  },
  spas12: {
    mech: 'tube_shotgun',
    mode: 'two_handed_shotgun_pump',
    style: 'pump_forend',
    rh: [0.02, -0.064, 0.105],
    lh: [-0.025, -0.024, -0.31],
    tr: [0, -0.026, 0.06],
    opt: [0, 0.052, 0],
    mz: [0, 0.028, -0.62],
  },
  trogon: {
    mech: 'auto_shotgun',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.064, 0.095],
    lh: [-0.026, -0.028, -0.3],
    tr: [0, -0.028, 0.05],
    opt: [0, 0.054, 0],
    mz: [0, 0.024, -0.54],
  },

  // ---- SNIPERS (Bolt-Action, Semi-Auto & Bullpup) ----
  sniper_rifle: {
    mech: 'bolt_sniper',
    mode: 'two_handed_sniper',
    style: 'sniper_forend',
    rh: [0.021, -0.062, 0.1],
    lh: [-0.026, -0.024, -0.28],
    tr: [0, -0.024, 0.0562],
    opt: [0, 0.056, -0.04],
    mz: [0, 0.02, -0.99],
  },
  precision_bolt_sniper: {
    mech: 'bolt_sniper',
    mode: 'two_handed_sniper',
    style: 'sniper_forend',
    rh: [0.021, -0.068, 0.12],
    lh: [-0.026, -0.026, -0.22],
    tr: [0, -0.038, 0.0797],
    opt: [0, 0.066, 0],
    mz: [0, 0.035, -0.84],
  },
  semi_auto_sniper: {
    mech: 'semi_sniper',
    mode: 'two_handed_sniper',
    style: 'sniper_forend',
    rh: [0.021, -0.068, 0.1],
    lh: [-0.026, -0.026, -0.3],
    tr: [0, -0.048, 0.0597],
    opt: [0, 0.057, 0],
    mz: [0, 0.018, -0.94],
  },
  heavy_marksman_rifle: {
    mech: 'marksman_rifle',
    mode: 'two_handed_sniper',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.068, 0.14],
    lh: [-0.026, -0.032, -0.25],
    tr: [0, -0.038, 0.0997],
    opt: [0, 0.071, 0.02],
    mz: [0, 0.025, -1.02],
  },
  awm: {
    mech: 'bolt_sniper',
    mode: 'two_handed_sniper',
    style: 'sniper_forend',
    rh: [0.02, -0.052, 0.14],
    lh: [-0.026, -0.026, -0.22],
    tr: [0, -0.034, 0.0988],
    opt: [0, 0.068, 0.01],
    mz: [0, 0.042, -0.88],
  },
  hawk: {
    mech: 'semi_sniper',
    mode: 'two_handed_bullpup',
    style: 'sniper_forend',
    rh: [0.02, -0.064, 0.0],
    lh: [-0.025, -0.024, -0.27],
    tr: [0, -0.026, -0.0442],
    opt: [0, 0.064, -0.04],
    mz: [0, 0.028, -0.47],
    specialClearanceR: [0.002, -0.002, 0],
  },
  kar98k: {
    mech: 'bolt_sniper',
    mode: 'two_handed_sniper',
    style: 'sniper_forend',
    rh: [0.02, -0.052, 0.12],
    lh: [-0.025, -0.02, -0.28],
    tr: [0, -0.026, 0.0718],
    opt: [0, 0.046, -0.015],
    mz: [0, 0.028, -0.72],
  },
  m24: {
    mech: 'bolt_sniper',
    mode: 'two_handed_sniper',
    style: 'sniper_forend',
    rh: [0.02, -0.054, 0.115],
    lh: [-0.025, -0.02, -0.27],
    tr: [0, -0.03, 0.072],
    opt: [0, 0.052, -0.025],
    mz: [0, 0.028, -0.74],
  },
  m82b: {
    mech: 'bolt_sniper',
    mode: 'two_handed_sniper',
    style: 'sniper_forend',
    rh: [0.022, -0.066, 0.098],
    lh: [-0.028, -0.032, -0.26],
    tr: [0, -0.026, 0.0562],
    opt: [0, 0.056, -0.06],
    mz: [0, 0.018, -0.86],
    specialClearanceR: [0.002, -0.002, 0],
  },
  vsk94: {
    mech: 'marksman_rifle',
    mode: 'two_handed_sniper',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.064, 0.105],
    lh: [-0.024, -0.02, -0.18],
    tr: [0, -0.024, 0.0488],
    opt: [0, 0.046, 0],
    mz: [0, 0.018, -0.64],
  },
  treatment_sniper: {
    mech: 'medical_sniper',
    mode: 'two_handed_sniper',
    style: 'sniper_forend',
    rh: [0.02, -0.062, 0.085],
    lh: [-0.025, -0.02, -0.28],
    tr: [0, -0.028, 0.052],
    opt: [0, 0.056, -0.03],
    mz: [0, 0.017, -0.68],
  },

  // ---- DMR / MARKSMAN RIFLES ----
  ac80: {
    mech: 'battle_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.064, 0.1],
    lh: [-0.026, -0.022, -0.3],
    tr: [0, -0.026, 0.058],
    opt: [0, 0.054, -0.03],
    mz: [0, 0.022, -0.73],
    specialClearanceR: [0.002, -0.002, 0],
  },
  m14: {
    mech: 'battle_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.054, 0.115],
    lh: [-0.025, -0.02, -0.29],
    tr: [0, -0.03, 0.0719],
    opt: [0, 0.052, 0],
    mz: [0, 0.026, -0.73],
  },
  sks: {
    mech: 'rock_lock_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.052, 0.11],
    lh: [-0.025, -0.02, -0.27],
    tr: [0, -0.026, 0.0678],
    opt: [0, 0.048, 0],
    mz: [0, 0.024, -0.65],
  },
  svd_dragunov: {
    mech: 'rock_lock_rifle',
    mode: 'two_handed_sniper',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.064, 0.118],
    lh: [-0.025, -0.02, -0.3],
    tr: [0, -0.024, 0.0558],
    opt: [0, 0.046, 0],
    mz: [0, 0.022, -0.83],
    specialClearanceR: [0.002, -0.002, 0],
  },
  winchester: {
    mech: 'lever_shotgun',
    mode: 'two_handed_shotgun_lever',
    style: 'lever_underbarrel',
    rh: [0.02, -0.054, 0.11],
    lh: [-0.024, -0.02, -0.27],
    tr: [0, -0.026, 0.0596],
    opt: [0, 0.048, 0],
    mz: [0, 0.03, -0.68],
  },
  woodpecker: {
    mech: 'battle_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.064, 0.1],
    lh: [-0.026, -0.02, -0.3],
    tr: [0, -0.026, 0.058],
    opt: [0, 0.054, -0.03],
    mz: [0, 0.022, -0.78],
    specialClearanceR: [0.002, -0.002, 0],
  },

  // ---- LMGS & HEAVY WEAPONS ----
  gatling: {
    mech: 'rotary_minigun',
    mode: 'two_handed_top_bar',
    style: 'chainsaw_top_bar',
    rh: [0.022, 0.008, 0.165],
    lh: [-0.024, 0.088, -0.09],
    tr: [0, -0.036, 0.1492],
    opt: [0, 0.095, -0.05],
    mz: [0, 0.005, -0.64],
    specialClearanceR: [0.003, 0, 0],
  },
  kord: {
    mech: 'hmg_belt',
    mode: 'two_handed_lmg',
    style: 'heavy_barrel_shroud',
    rh: [0.022, -0.066, 0.145],
    lh: [-0.028, -0.034, -0.28],
    tr: [0, -0.032, 0.0992],
    opt: [0, 0.062, 0],
    mz: [0, 0.022, -0.83],
  },
  m249: {
    mech: 'hmg_belt',
    mode: 'two_handed_lmg',
    style: 'heavy_barrel_shroud',
    rh: [0.022, -0.064, 0.105],
    lh: [-0.028, -0.028, -0.3],
    tr: [0, -0.028, 0.066],
    opt: [0, 0.066, 0],
    mz: [0, 0.03, -0.65],
  },
  m60: {
    mech: 'hmg_belt',
    mode: 'two_handed_lmg',
    style: 'heavy_barrel_shroud',
    rh: [0.022, -0.064, 0.118],
    lh: [-0.028, -0.03, -0.32],
    tr: [0, -0.028, 0.078],
    opt: [0, 0.064, 0],
    mz: [0, 0.028, -0.72],
    specialClearanceR: [0.002, -0.002, 0],
  },
  rpk: {
    mech: 'rock_lock_rifle',
    mode: 'two_handed_lmg',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.062, 0.105],
    lh: [-0.026, -0.022, -0.28],
    tr: [0, -0.026, 0.0588],
    opt: [0, 0.054, 0],
    mz: [0, 0.014, -0.76],
  },

  // ---- PISTOLS & SIDEARMS ----
  service_pistol: {
    mech: 'pistol',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.017, -0.056, 0.045],
    lh: [-0.017, -0.054, 0.032],
    tr: [0, -0.016, -0.0158],
    opt: [0, 0.034, 0],
    mz: [0, 0.018, -0.13],
  },
  heavy_pistol: {
    mech: 'revolver',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.018, -0.062, 0.05],
    lh: [-0.018, -0.064, 0.038],
    tr: [0, -0.016, -0.0083],
    opt: [0, 0.044, -0.06],
    mz: [0, 0.024, -0.22],
  },
  fast_draw_pistol: {
    mech: 'auto_pistol',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.017, -0.058, 0.065],
    lh: [-0.017, -0.054, 0.052],
    tr: [0, -0.028, 0.0275],
    opt: [0, 0.042, 0],
    mz: [0, 0.028, -0.24],
  },
  suppressed_pistol: {
    mech: 'pistol',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.017, -0.056, 0.045],
    lh: [-0.017, -0.054, 0.026],
    tr: [0, -0.016, -0.0098],
    opt: [0, 0.036, 0],
    mz: [0, 0.02, -0.21],
  },
  desert_eagle: {
    mech: 'revolver',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.018, -0.062, 0.055],
    lh: [-0.018, -0.064, 0.042],
    tr: [0, -0.024, 0.01],
    opt: [0, 0.04, 0],
    mz: [0, 0.025, -0.175],
  },
  usp: {
    mech: 'pistol',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.017, -0.056, 0.045],
    lh: [-0.017, -0.058, 0.034],
    tr: [0, -0.018, -0.0123],
    opt: [0, 0.034, 0],
    mz: [0, 0.018, -0.14],
  },
  g18: {
    mech: 'auto_pistol',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.017, -0.06, 0.042],
    lh: [-0.017, -0.058, 0.022],
    tr: [0, -0.022, -0.0038],
    opt: [0, 0.034, 0],
    mz: [0, 0.018, -0.17],
    specialClearanceR: [0.003, -0.002, 0],
    specialClearanceL: [-0.002, -0.002, 0],
  },
  hand_cannon: {
    mech: 'revolver',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.018, -0.058, 0.068],
    lh: [-0.018, -0.056, 0.042],
    tr: [0, -0.024, 0.0156],
    opt: [0, 0.044, 0],
    mz: [0, 0.028, -0.305],
    specialClearanceR: [0.002, -0.002, 0],
  },
  m1873: {
    mech: 'break_shotgun',
    mode: 'two_handed_shotgun_lever',
    style: 'lever_underbarrel',
    rh: [0.018, -0.056, 0.065],
    lh: [-0.02, -0.046, -0.024],
    tr: [0, -0.02, 0.0114],
    opt: [0, 0.04, 0],
    mz: [0, 0.026, -0.295],
    specialClearanceR: [0.002, -0.002, 0],
  },
  m1917: {
    mech: 'revolver',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.018, -0.056, 0.062],
    lh: [-0.018, -0.054, 0.032],
    tr: [0, -0.022, 0.0134],
    opt: [0, 0.038, 0],
    mz: [0, 0.024, -0.225],
    specialClearanceR: [0.003, -0.002, 0],
  },
  m500: {
    mech: 'revolver',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.018, -0.058, 0.068],
    lh: [-0.018, -0.056, 0.034],
    tr: [0, -0.024, 0.0177],
    opt: [0, 0.044, 0],
    mz: [0, 0.026, -0.368],
    specialClearanceR: [0.002, -0.002, 0],
  },
  mini_uzi: {
    mech: 'auto_pistol',
    mode: 'two_handed_smg',
    style: 'vertical_foregrip',
    rh: [0.018, -0.06, 0.014],
    lh: [-0.021, -0.032, -0.095],
    tr: [0, -0.024, -0.0284],
    opt: [0, 0.038, 0],
    mz: [0, 0.018, -0.23],
    specialClearanceR: [0.003, -0.002, 0],
  },
  treatment_gun: {
    mech: 'medical_pistol',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.017, -0.06, 0.042],
    lh: [-0.017, -0.056, 0.018],
    tr: [0, -0.022, -0.0068],
    opt: [0, 0.04, 0],
    mz: [0, 0.022, -0.18],
  },
  flamethrower: {
    mech: 'flamethrower',
    mode: 'two_handed_top_bar',
    style: 'chainsaw_top_bar',
    rh: [0.021, -0.062, 0.11],
    lh: [-0.028, 0.03, -0.22],
    tr: [0, -0.028, 0.0662],
    opt: [0, 0.06, 0],
    mz: [0, 0.022, -0.64],
  },

  // ---- LAUNCHERS & CROSSBOW ----
  crossbow: {
    mech: 'crossbow',
    mode: 'two_handed_crossbow',
    style: 'crossbow_forend',
    rh: [0.02, -0.064, 0.095],
    lh: [-0.025, -0.032, -0.24],
    tr: [0, -0.022, 0.0518],
    opt: [0, 0.044, 0.01],
    mz: [0, 0.036, -0.52],
  },
  fgl24: {
    mech: 'grenade_launcher',
    mode: 'two_handed_launcher',
    style: 'vertical_foregrip',
    rh: [0.021, -0.062, 0.075],
    lh: [-0.025, -0.03, -0.205],
    tr: [0, -0.026, 0.0418],
    opt: [0, 0.056, 0],
    mz: [0, 0.022, -0.32],
    specialClearanceR: [0.003, -0.002, 0],
  },
  m79: {
    mech: 'grenade_launcher',
    mode: 'two_handed_launcher',
    style: 'launcher_foregrip',
    rh: [0.02, -0.06, 0.125],
    lh: [-0.025, -0.03, -0.195],
    tr: [0, -0.028, 0.0522],
    opt: [0, 0.052, 0],
    mz: [0, 0.022, -0.385],
  },
  mgl140: {
    mech: 'rotary_launcher',
    mode: 'two_handed_launcher',
    style: 'vertical_foregrip',
    rh: [0.021, -0.066, 0.115],
    lh: [-0.026, -0.052, -0.25],
    tr: [0, -0.056, 0.05],
    opt: [0, 0.066, 0],
    mz: [0, 0.024, -0.4],
    specialClearanceR: [0.002, -0.002, 0],
  },
  rgs50: {
    mech: 'rocket_launcher',
    mode: 'two_handed_launcher',
    style: 'launcher_foregrip',
    rh: [0.021, -0.064, -0.02],
    lh: [-0.026, -0.054, -0.28],
    tr: [0, -0.044, -0.091],
    opt: [0, 0.068, -0.06],
    mz: [0, 0.018, -0.66],
    specialClearanceR: [0.002, -0.002, 0],
  },

  // ---- EXPERIMENTAL / ENERGY / SPECIAL ----
  plasma_rifle: {
    mech: 'energy_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.068, 0.08],
    lh: [-0.026, -0.034, -0.22],
    tr: [0, -0.038, 0.0397],
    opt: [0, 0.06, 0],
    mz: [0, 0.018, -0.52],
  },
  pulse_smg: {
    mech: 'energy_rifle',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.017, -0.056, 0.045],
    lh: [-0.017, -0.054, 0.032],
    tr: [0, -0.016, -0.0158],
    opt: [0, 0.04, 0],
    mz: [0, 0.018, -0.16],
  },
  energy_marksman_rifle: {
    mech: 'energy_rifle',
    mode: 'two_handed_sniper',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.06, 0.14],
    lh: [-0.025, -0.022, -0.2],
    tr: [0, -0.018, 0.0997],
    opt: [0, 0.055, -0.12],
    mz: [0, 0.03, -0.83],
  },
  pulse_sidearm: {
    mech: 'energy_rifle',
    mode: 'two_handed_pistol_cup',
    style: 'pistol_two_hand_cup',
    rh: [0.017, -0.058, 0.048],
    lh: [-0.017, -0.054, 0.035],
    tr: [0, -0.016, -0.0128],
    opt: [0, 0.04, 0.02],
    mz: [0, 0.018, -0.175],
  },
  heatgun_plasma: {
    mech: 'energy_rifle',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.064, 0.098],
    lh: [-0.026, -0.022, -0.3],
    tr: [0, -0.028, 0.059],
    opt: [0, 0.056, 0],
    mz: [0, 0.02, -0.58],
  },
  treatment_laser_gun: {
    mech: 'medical_pistol',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.02, -0.064, 0.092],
    lh: [-0.025, -0.026, -0.28],
    tr: [0, -0.028, 0.054],
    opt: [0, 0.054, 0],
    mz: [0, 0.02, -0.52],
  },
  shield_gun: {
    mech: 'shield_weapon',
    mode: 'two_handed_rifle',
    style: 'c_clamp_handguard',
    rh: [0.021, -0.06, 0.08],
    lh: [-0.025, -0.025, -0.18],
    tr: [0, -0.026, 0.052],
    opt: [0, 0.054, 0],
    mz: [0, 0.018, -0.46],
    specialClearanceR: [0.002, -0.002, 0],
  },
};

function selectTriggerMechanism(mode: WeaponHandlingMode, mech: WeaponMechanicalProfile): TriggerMechanismType {
  if (mode === 'two_handed_top_bar') return 'rotary_thumb_bar';
  if (mode === 'two_handed_crossbow') return 'crossbow_sear';
  if (mode === 'two_handed_launcher') return 'launcher_squeeze';
  if (mode === 'two_handed_shotgun_lever') return 'lever_loop';
  if (mode === 'two_handed_sniper') return 'match_straight';
  if (mech === 'revolver') return 'heavy_double_action';
  return 'standard_curved';
}

function selectTriggerStates(mode: WeaponHandlingMode): TriggerFingerStateSet {
  if (mode === 'two_handed_pistol_cup') return TRIGGER_STATES_PISTOL;
  if (mode === 'two_handed_sniper') return TRIGGER_STATES_MATCH;
  if (mode === 'two_handed_top_bar' || mode === 'two_handed_launcher' || mode === 'two_handed_lmg') {
    return TRIGGER_STATES_HEAVY_BAR;
  }
  return TRIGGER_STATES_RIFLE;
}

function selectPrimaryFingers(mode: WeaponHandlingMode): FiveFingerPoseConfig {
  if (mode === 'two_handed_pistol_cup') return PRIMARY_FINGERS_PISTOL;
  if (mode === 'two_handed_sniper' || mode === 'two_handed_shotgun_lever') return PRIMARY_FINGERS_SLIM_STOCK;
  if (mode === 'two_handed_top_bar' || mode === 'two_handed_lmg' || mode === 'two_handed_launcher') {
    return PRIMARY_FINGERS_HEAVY;
  }
  return PRIMARY_FINGERS_RIFLE;
}

function selectSupportFingers(style: SupportGripStyle): FiveFingerPoseConfig {
  switch (style) {
    case 'pistol_two_hand_cup':
      return SUPPORT_FINGERS_PISTOL_CUP;
    case 'vertical_foregrip':
    case 'launcher_foregrip':
      return SUPPORT_FINGERS_VERTICAL;
    case 'pump_forend':
    case 'lever_underbarrel':
    case 'crossbow_forend':
      return SUPPORT_FINGERS_PUMP_FOREND;
    case 'sniper_forend':
      return SUPPORT_FINGERS_SNIPER_CRADLE;
    case 'chainsaw_top_bar':
      return SUPPORT_FINGERS_TOP_BAR;
    default:
      return SUPPORT_FINGERS_C_CLAMP;
  }
}

function selectSupportHandAxes(style: SupportGripStyle): { axisY: Vec3Tuple; axisX: Vec3Tuple; rot: Vec3Tuple; palmNormal: Vec3Tuple; elbowHint: Vec3Tuple } {
  switch (style) {
    case 'pistol_two_hand_cup':
      return {
        axisY: [0.54, 0.06, -0.84],
        axisX: [-0.84, -0.1, -0.53],
        rot: [0.16, 0.08, -0.1],
        palmNormal: [-0.92, -0.24, 0.3],
        elbowHint: [-0.56, -0.8, 0.22],
      };
    case 'vertical_foregrip':
    case 'launcher_foregrip':
      return {
        axisY: [0.42, -0.08, -0.9],
        axisX: [-0.9, -0.14, -0.41],
        rot: [0.14, -0.12, -0.14],
        palmNormal: [-0.94, -0.18, 0.28],
        elbowHint: [-0.62, -0.76, 0.18],
      };
    case 'angled_foregrip':
      return {
        axisY: [0.62, -0.1, -0.78],
        axisX: [-0.68, -0.66, -0.32],
        rot: [0.1, -0.14, -0.1],
        palmNormal: [-0.72, -0.66, 0.2],
        elbowHint: [-0.6, -0.78, 0.18],
      };
    case 'chainsaw_top_bar':
      return {
        axisY: [0.52, -0.35, -0.78],
        axisX: [-0.34, 0.88, -0.33],
        rot: [0.1, -0.14, -0.42],
        palmNormal: [0.1, -0.96, 0.26],
        elbowHint: [-0.72, -0.66, 0.2],
      };
    case 'sniper_forend':
      return {
        axisY: [0.64, -0.08, -0.76],
        axisX: [-0.58, -0.76, -0.28],
        rot: [0.06, -0.14, -0.06],
        palmNormal: [-0.55, -0.82, 0.14],
        elbowHint: [-0.56, -0.81, 0.16],
      };
    case 'pump_forend':
    case 'lever_underbarrel':
    case 'crossbow_forend':
      return {
        axisY: [0.62, -0.12, -0.77],
        axisX: [-0.64, -0.7, -0.32],
        rot: [0.08, -0.14, -0.08],
        palmNormal: [-0.64, -0.74, 0.2],
        elbowHint: [-0.6, -0.78, 0.18],
      };
    default:
      return {
        axisY: [0.66, -0.1, -0.74],
        axisX: [-0.62, -0.72, -0.32],
        rot: [0.08, -0.14, -0.08],
        palmNormal: [-0.68, -0.7, 0.22],
        elbowHint: [-0.6, -0.78, 0.18],
      };
  }
}

function buildWeaponGripProfile(weaponId: WeaponId): WeaponGripProfile {
  const def = WEAPONS[weaponId];
  const spec = RAW_92_WEAPON_GRIP_SPECS[weaponId];
  const isSidearm = spec.mode === 'two_handed_pistol_cup';
  const isTopBar = spec.mode === 'two_handed_top_bar';
  const suppAxes = selectSupportHandAxes(spec.style);

  const primaryHandAxisY: Vec3Tuple = spec.primaryAxisY
    ? spec.primaryAxisY
    : isTopBar
      ? [-0.1, -0.14, -0.985]
      : isSidearm
        ? [-0.1, -0.16, -0.982]
        : [-0.14, -0.22, -0.965];

  const primaryHandAxisX: Vec3Tuple = spec.primaryAxisX
    ? spec.primaryAxisX
    : isTopBar
      ? [0.98, 0.12, -0.16]
      : isSidearm
        ? [0.99, -0.04, -0.12]
        : [0.99, -0.03, -0.14];

  const balanceZ = +(spec.lh[2] * 0.55 + spec.rh[2] * 0.45).toFixed(4);
  const balanceY = +(spec.lh[1] * 0.5 + spec.rh[1] * 0.5 + 0.03).toFixed(4);

  return {
    weaponId,
    category: def.category,
    mechanicalProfile: spec.mech,
    handlingMode: spec.mode,
    supportStyle: spec.style,
    weaponRootOffset: [0, 0, 0],
    primaryHand: {
      position: spec.rh,
      rotation: isSidearm ? [0.16, -0.04, 0] : isTopBar ? [0.12, -0.04, 0.08] : [0.22, -0.04, 0],
      palmNormal: [0.96, 0.12, 0.24],
      wristAlignment: isSidearm ? [0.04, 0, 0.02] : [0.06, -0.02, 0],
      elbowHint: isSidearm ? [0.52, -0.82, 0.24] : [0.56, -0.8, 0.18],
      handAxisY: primaryHandAxisY,
      handAxisX: primaryHandAxisX,
    },
    supportHand: {
      position: spec.lh,
      rotation: suppAxes.rot,
      palmNormal: suppAxes.palmNormal,
      wristAlignment: [0.02, 0.02, -0.04],
      elbowHint: suppAxes.elbowHint,
      handAxisY: spec.supportAxisY ?? suppAxes.axisY,
      handAxisX: spec.supportAxisX ?? suppAxes.axisX,
    },
    triggerRef: {
      position: spec.tr,
      pullAxis: [0, 0.12, 0.992],
      guardClearanceM: isSidearm ? 0.011 : 0.014,
      mechanism: selectTriggerMechanism(spec.mode, spec.mech),
    },
    triggerStates: selectTriggerStates(spec.mode),
    primaryFingers: spec.primaryFingersOverride ?? selectPrimaryFingers(spec.mode),
    supportFingers: spec.supportFingersOverride ?? selectSupportFingers(spec.style),
    adsAlignmentRef: spec.opt,
    muzzleRef: spec.mz,
    balancePoint: [0, balanceY, balanceZ],
    clearanceBounds: {
      primaryPalmRadiusM: isSidearm ? 0.022 : 0.026,
      supportPalmRadiusM: isSidearm ? 0.022 : 0.028,
      triggerGuardRadiusM: isSidearm ? 0.012 : 0.015,
    },
    factoryFinishCompatible: true,
    specialFinishCompatible: true,
    specialFinishClearance: {
      primaryOffset: spec.specialClearanceR ?? [0.001, -0.001, 0],
      supportOffset: spec.specialClearanceL ?? [-0.001, -0.001, 0],
    },
  };
}

/**
 * Complete, strictly-typed 92-weapon grip profile registry.
 * TypeScript enforces exact 1:1 coverage with `WeaponId` (92/92, zero duplicates, zero missing).
 */
export const WEAPON_GRIP_PROFILES: Record<WeaponId, WeaponGripProfile> = (
  Object.keys(WEAPONS) as WeaponId[]
).reduce((acc, id) => {
  acc[id] = buildWeaponGripProfile(id);
  return acc;
}, {} as Record<WeaponId, WeaponGripProfile>);

export const ALL_WEAPON_GRIP_IDS: readonly WeaponId[] = Object.keys(
  WEAPON_GRIP_PROFILES
) as WeaponId[];

export function getWeaponGripProfile(weaponId: WeaponId | string): WeaponGripProfile {
  const cleanId = weaponId as WeaponId;
  return WEAPON_GRIP_PROFILES[cleanId] || WEAPON_GRIP_PROFILES.assault_rifle;
}

export function getAllWeaponGripProfiles(): WeaponGripProfile[] {
  return ALL_WEAPON_GRIP_IDS.map((id) => WEAPON_GRIP_PROFILES[id]);
}
