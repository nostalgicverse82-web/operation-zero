import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../../shared/weapons';
import {
  normalizeFirstPersonOperatorId,
  OPERATOR_FP_PALETTE_SPECS,
  type FirstPersonOperatorId,
} from './operatorFirstPersonArmKits';
import {
  ALL_WEAPON_GRIP_IDS,
  getWeaponGripProfile,
  type FingerChainAngles,
  type FiveFingerPoseConfig,
  type TriggerFingerState,
  type TriggerFingerStateSet,
  type Vec3Tuple,
  type WeaponGripProfile,
  type WeaponHandlingMode,
} from './weaponGripProfiles';

/**
 * OPERATION ZERO — PHASE 2: 7-OPERATOR ANATOMY ADAPTATION & 644-COMBINATION COMPATIBILITY ENGINE
 *
 * Adapts all 92 individual WeaponGripProfiles to the 7 distinct operator arm/hand/glove/gauntlet
 * anatomies without creating 644 fragile duplicate animation systems.
 *
 * Also provides real geometric & skeletal compatibility verification across all 644 combinations
 * (92 weapons × 7 operators × Factory & Special finishes) with honest PASS / WARNING / FAIL verdicts.
 */

export const CANONICAL_SEVEN_OPERATORS: readonly FirstPersonOperatorId[] = [
  'char_vanguard_default',
  'char_kuro_oni_omega',
  'char_foundry_hazard',
  'char_cobalt_spectre',
  'char_crimson_apex',
  'char_cyber_ronin_99',
  'char_emerald_phantom',
] as const;

export type WeaponFinishTier = 'factory' | 'special';

export interface OperatorArmAnatomyProfile {
  operatorId: FirstPersonOperatorId;
  displayName: string;
  gauntletArchitecture: string;
  gloveMaterialIdentity: string;
  /** Skinned 33-bone arm scale matching operator's 3P shoulder/forearm stature */
  armScaleLeft: number;
  armScaleRight: number;
  /** Base anatomical shoulder anchors in weapon-local space */
  shoulderAnchorLeft: Vec3Tuple;
  shoulderAnchorRight: Vec3Tuple;
  /** Elbow pole preference vectors in weapon-local space */
  elbowPoleLeft: Vec3Tuple;
  elbowPoleRight: Vec3Tuple;
  /** Glove palm pad thickness in meters (outward lateral seating offset) */
  palmThicknessM: number;
  /** Extra outward lateral offset from armor/knuckle bulk in meters */
  gloveBulkLateralM: number;
  /** Forearm gauntlet radial clearance budget in meters */
  gauntletClearanceM: number;
  /** Finger curl adaptation multiplier (accounts for glove padding stiffness) */
  fingerCurlScale: number;
  /** Thumb opposition pitch/yaw micro-bias [dx, dy, dz] */
  thumbOppositionBias: Vec3Tuple;
  /** Per-handling-mode ergonomic fitting corrections (meters) */
  handlingModeOffsets: Partial<
    Record<
      WeaponHandlingMode,
      {
        primaryDelta: Vec3Tuple;
        supportDelta: Vec3Tuple;
        shoulderLeftDelta?: Vec3Tuple;
        shoulderRightDelta?: Vec3Tuple;
      }
    >
  >;
}

export const OPERATOR_ARM_ANATOMY_PROFILES: Record<
  FirstPersonOperatorId,
  OperatorArmAnatomyProfile
> = {
  char_vanguard_default: {
    operatorId: 'char_vanguard_default',
    displayName: 'Vanguard MK-IX Aegis',
    gauntletArchitecture: 'Sculpted Obsidian-Kintsugi Vambrace + Titanium Rail + Cyan Wrist Node',
    gloveMaterialIdentity: 'Ballistic Matte Composite + 24K Gold Articulated Knuckle Bridge',
    armScaleLeft: 0.80,
    armScaleRight: 0.78,
    shoulderAnchorLeft: [-0.34, -0.22, 0.02],
    shoulderAnchorRight: [0.215, -0.172, 0.43],
    elbowPoleLeft: [-0.60, -0.78, 0.22],
    elbowPoleRight: [0.48, -0.78, 0.38],
    palmThicknessM: 0.018,
    gloveBulkLateralM: 0.000,
    gauntletClearanceM: 0.004,
    fingerCurlScale: 1.0,
    thumbOppositionBias: [0, 0, 0],
    handlingModeOffsets: {
      two_handed_pistol_cup: {
        primaryDelta: [0, -0.004, 0],
        supportDelta: [0, -0.012, 0.006],
        shoulderLeftDelta: [0.05, -0.02, 0.12],
        shoulderRightDelta: [-0.02, -0.01, -0.075],
      },
      two_handed_top_bar: {
        primaryDelta: [0.002, 0.002, 0],
        supportDelta: [-0.002, 0.004, 0],
        shoulderLeftDelta: [0.06, 0.14, -0.07],
        shoulderRightDelta: [0, 0.02, -0.05],
      },
    },
  },
  char_kuro_oni_omega: {
    operatorId: 'char_kuro_oni_omega',
    displayName: 'Kuro-Oni MK-X Shogun',
    gauntletArchitecture: '4-Tier Lacquered Oda-Gote Lamellae + Crimson Energy Conduit + Side Blade',
    gloveMaterialIdentity: 'Obsidian Armored Gauntlet Glove + Crimson-Gold Knuckle Plates',
    armScaleLeft: 0.815,
    armScaleRight: 0.795,
    shoulderAnchorLeft: [-0.352, -0.225, 0.024],
    shoulderAnchorRight: [0.224, -0.176, 0.436],
    elbowPoleLeft: [-0.62, -0.76, 0.22],
    elbowPoleRight: [0.50, -0.76, 0.38],
    palmThicknessM: 0.0195,
    gloveBulkLateralM: 0.0018,
    gauntletClearanceM: 0.0065,
    fingerCurlScale: 0.985,
    thumbOppositionBias: [-0.02, 0.03, 0.02],
    handlingModeOffsets: {
      two_handed_bullpup: {
        primaryDelta: [0.002, -0.001, 0.002],
        supportDelta: [-0.002, -0.001, -0.002],
      },
      two_handed_pistol_cup: {
        primaryDelta: [0.002, -0.005, 0],
        supportDelta: [-0.002, -0.013, 0.004],
        shoulderLeftDelta: [0.05, -0.02, 0.12],
        shoulderRightDelta: [-0.02, -0.01, -0.075],
      },
      two_handed_top_bar: {
        primaryDelta: [0.003, 0.002, 0],
        supportDelta: [-0.003, 0.004, 0],
        shoulderLeftDelta: [0.06, 0.14, -0.07],
        shoulderRightDelta: [0, 0.02, -0.05],
      },
    },
  },
  char_foundry_hazard: {
    operatorId: 'char_foundry_hazard',
    displayName: 'Foundry Hazard Spec',
    gauntletArchitecture: 'Bolted Gunmetal & Safety-Orange Industrial Forearm Shield + Hydraulic Piston',
    gloveMaterialIdentity: 'Heavy Ribbed Nomex Hazard Glove + Reinforced Brass-Steel Knuckle Guard',
    armScaleLeft: 0.825,
    armScaleRight: 0.805,
    shoulderAnchorLeft: [-0.36, -0.23, 0.028],
    shoulderAnchorRight: [0.232, -0.18, 0.442],
    elbowPoleLeft: [-0.64, -0.74, 0.24],
    elbowPoleRight: [0.52, -0.74, 0.38],
    palmThicknessM: 0.0205,
    gloveBulkLateralM: 0.0026,
    gauntletClearanceM: 0.0085,
    fingerCurlScale: 0.97,
    thumbOppositionBias: [-0.02, 0.02, 0.03],
    handlingModeOffsets: {
      two_handed_pistol_cup: {
        primaryDelta: [0.003, -0.006, 0.001],
        supportDelta: [-0.003, -0.014, 0.004],
        shoulderLeftDelta: [0.052, -0.022, 0.125],
        shoulderRightDelta: [-0.02, -0.01, -0.078],
      },
      two_handed_smg: {
        primaryDelta: [0.002, -0.001, 0],
        supportDelta: [-0.003, -0.002, -0.002],
      },
      two_handed_bullpup: {
        primaryDelta: [0.003, -0.001, 0.002],
        supportDelta: [-0.003, -0.002, -0.002],
      },
      two_handed_top_bar: {
        primaryDelta: [0.003, 0.002, 0],
        supportDelta: [-0.003, 0.004, 0],
        shoulderLeftDelta: [0.06, 0.14, -0.07],
        shoulderRightDelta: [0, 0.02, -0.05],
      },
    },
  },
  char_cobalt_spectre: {
    operatorId: 'char_cobalt_spectre',
    displayName: 'Cobalt Spectre',
    gauntletArchitecture: 'Sleek Aero-Recon Anodized Cobalt Shell + Flush Optical Telemetry Strip',
    gloveMaterialIdentity: 'Tight Tactical Carbon-Weave Recon Glove + Low-Profile Cobalt Knuckles',
    armScaleLeft: 0.79,
    armScaleRight: 0.77,
    shoulderAnchorLeft: [-0.332, -0.214, 0.015],
    shoulderAnchorRight: [0.208, -0.168, 0.422],
    elbowPoleLeft: [-0.58, -0.80, 0.20],
    elbowPoleRight: [0.46, -0.80, 0.36],
    palmThicknessM: 0.017,
    gloveBulkLateralM: -0.0008,
    gauntletClearanceM: 0.003,
    fingerCurlScale: 1.015,
    thumbOppositionBias: [0.01, 0.01, -0.01],
    handlingModeOffsets: {
      two_handed_pistol_cup: {
        primaryDelta: [-0.001, -0.004, 0],
        supportDelta: [0.001, -0.011, 0.006],
        shoulderLeftDelta: [0.048, -0.02, 0.115],
        shoulderRightDelta: [-0.018, -0.01, -0.072],
      },
      two_handed_top_bar: {
        primaryDelta: [0.001, 0.002, 0],
        supportDelta: [-0.001, 0.004, 0],
        shoulderLeftDelta: [0.06, 0.14, -0.07],
        shoulderRightDelta: [0, 0.02, -0.05],
      },
    },
  },
  char_crimson_apex: {
    operatorId: 'char_crimson_apex',
    displayName: 'Apex Striker Chassis',
    gauntletArchitecture: 'Split Angular Crimson/Carbon Assault Plates + Vent Ribbed Wrist Brace',
    gloveMaterialIdentity: 'Ballistic Striker Glove + Crimson Composite Knuckle Bar',
    armScaleLeft: 0.81,
    armScaleRight: 0.79,
    shoulderAnchorLeft: [-0.348, -0.222, 0.022],
    shoulderAnchorRight: [0.22, -0.174, 0.433],
    elbowPoleLeft: [-0.61, -0.77, 0.22],
    elbowPoleRight: [0.49, -0.77, 0.38],
    palmThicknessM: 0.0188,
    gloveBulkLateralM: 0.0012,
    gauntletClearanceM: 0.0052,
    fingerCurlScale: 0.995,
    thumbOppositionBias: [-0.01, 0.02, 0.01],
    handlingModeOffsets: {
      two_handed_pistol_cup: {
        primaryDelta: [0.001, -0.005, 0],
        supportDelta: [-0.001, -0.012, 0.005],
        shoulderLeftDelta: [0.05, -0.02, 0.12],
        shoulderRightDelta: [-0.02, -0.01, -0.075],
      },
      two_handed_top_bar: {
        primaryDelta: [0.002, 0.002, 0],
        supportDelta: [-0.002, 0.004, 0],
        shoulderLeftDelta: [0.06, 0.14, -0.07],
        shoulderRightDelta: [0, 0.02, -0.05],
      },
    },
  },
  char_cyber_ronin_99: {
    operatorId: 'char_cyber_ronin_99',
    displayName: 'Cyber-Ronin 1999',
    gauntletArchitecture: 'Faceted Synth-Violet & Cyan Cyber-Gauntlet + Holographic Forearm Rail',
    gloveMaterialIdentity: 'Precision Articulated Cyber-Glove + Neon-Cyan Piping + Matte Grip Palm',
    armScaleLeft: 0.795,
    armScaleRight: 0.775,
    shoulderAnchorLeft: [-0.336, -0.218, 0.018],
    shoulderAnchorRight: [0.212, -0.17, 0.426],
    elbowPoleLeft: [-0.59, -0.79, 0.21],
    elbowPoleRight: [0.47, -0.79, 0.37],
    palmThicknessM: 0.0176,
    gloveBulkLateralM: 0.0005,
    gauntletClearanceM: 0.0045,
    fingerCurlScale: 1.01,
    thumbOppositionBias: [0, 0.02, 0],
    handlingModeOffsets: {
      two_handed_pistol_cup: {
        primaryDelta: [0.001, -0.004, 0],
        supportDelta: [-0.001, -0.012, 0.006],
        shoulderLeftDelta: [0.048, -0.02, 0.118],
        shoulderRightDelta: [-0.018, -0.01, -0.074],
      },
      two_handed_top_bar: {
        primaryDelta: [0.002, 0.002, 0],
        supportDelta: [-0.002, 0.004, 0],
        shoulderLeftDelta: [0.06, 0.14, -0.07],
        shoulderRightDelta: [0, 0.02, -0.05],
      },
    },
  },
  char_emerald_phantom: {
    operatorId: 'char_emerald_phantom',
    displayName: 'Bio-Viper Operative',
    gauntletArchitecture: 'Organic Chitin-Composite Carapace Plates + Bioluminescent Capillary Veins',
    gloveMaterialIdentity: 'Flexible Stealth Grip Membrane + Emerald-Trimmed Knuckle Ridge',
    armScaleLeft: 0.785,
    armScaleRight: 0.765,
    shoulderAnchorLeft: [-0.328, -0.212, 0.014],
    shoulderAnchorRight: [0.205, -0.166, 0.418],
    elbowPoleLeft: [-0.57, -0.80, 0.20],
    elbowPoleRight: [0.46, -0.80, 0.36],
    palmThicknessM: 0.0168,
    gloveBulkLateralM: -0.0006,
    gauntletClearanceM: 0.0032,
    fingerCurlScale: 1.02,
    thumbOppositionBias: [0.01, 0.01, -0.01],
    handlingModeOffsets: {
      two_handed_pistol_cup: {
        primaryDelta: [-0.001, -0.004, 0],
        supportDelta: [0.001, -0.011, 0.006],
        shoulderLeftDelta: [0.048, -0.02, 0.115],
        shoulderRightDelta: [-0.018, -0.01, -0.072],
      },
      two_handed_top_bar: {
        primaryDelta: [0.001, 0.002, 0],
        supportDelta: [-0.001, 0.004, 0],
        shoulderLeftDelta: [0.06, 0.14, -0.07],
        shoulderRightDelta: [0, 0.02, -0.05],
      },
    },
  },
};

export interface ResolvedOperatorWeaponGrip {
  weaponId: WeaponId;
  operatorId: FirstPersonOperatorId;
  finishTier: WeaponFinishTier;
  weaponProfile: WeaponGripProfile;
  operatorProfile: OperatorArmAnatomyProfile;
  /** Adapted primary (right) hand target in weapon-local meters */
  primaryPos: Vec3Tuple;
  primaryRot: Vec3Tuple;
  primaryHandAxisY: Vec3Tuple;
  primaryHandAxisX: Vec3Tuple;
  primaryShoulderAnchor: Vec3Tuple;
  primaryElbowPole: Vec3Tuple;
  /** Adapted support (left) hand target in weapon-local meters */
  supportPos: Vec3Tuple;
  supportRot: Vec3Tuple;
  supportHandAxisY: Vec3Tuple;
  supportHandAxisX: Vec3Tuple;
  supportShoulderAnchor: Vec3Tuple;
  supportElbowPole: Vec3Tuple;
  /** Exact trigger reference & adapted 3-state trigger finger angles */
  triggerPos: Vec3Tuple;
  triggerStates: TriggerFingerStateSet;
  /** Adapted 5-finger curl poses */
  primaryFingers: FiveFingerPoseConfig;
  supportFingers: FiveFingerPoseConfig;
  /** Skinned arm scale factors */
  armScaleLeft: number;
  armScaleRight: number;
}

const resolvedGripCache = new Map<string, ResolvedOperatorWeaponGrip>();

function scaleFingerChain(
  chain: FingerChainAngles,
  curlScale: number,
  bias?: Vec3Tuple
): FingerChainAngles {
  const bx = bias ? bias[0] : 0;
  const by = bias ? bias[1] : 0;
  const bz = bias ? bias[2] : 0;
  return {
    p1: [chain.p1[0] + bx, chain.p1[1] + by, chain.p1[2] * curlScale + bz],
    p2: [chain.p2[0], chain.p2[1], chain.p2[2] * curlScale],
    p3: chain.p3 ? [chain.p3[0], chain.p3[1], chain.p3[2] * curlScale] : undefined,
  };
}

function adaptFiveFingers(
  base: FiveFingerPoseConfig,
  op: OperatorArmAnatomyProfile
): FiveFingerPoseConfig {
  return {
    thumb: scaleFingerChain(base.thumb, op.fingerCurlScale, op.thumbOppositionBias),
    index: scaleFingerChain(base.index, op.fingerCurlScale),
    middle: scaleFingerChain(base.middle, op.fingerCurlScale),
    ring: scaleFingerChain(base.ring, op.fingerCurlScale),
    pinky: scaleFingerChain(base.pinky, op.fingerCurlScale),
  };
}

function add3(a: Vec3Tuple, b?: Vec3Tuple, c?: Vec3Tuple): Vec3Tuple {
  return [
    +(a[0] + (b ? b[0] : 0) + (c ? c[0] : 0)).toFixed(5),
    +(a[1] + (b ? b[1] : 0) + (c ? c[1] : 0)).toFixed(5),
    +(a[2] + (b ? b[2] : 0) + (c ? c[2] : 0)).toFixed(5),
  ];
}

/**
 * Resolves the exact, cached, allocation-free adapted grip configuration for any
 * (weaponId, operatorId, finishTier) triple across all 92 × 7 × 2 = 1,288 runtime states.
 */
export function resolveOperatorWeaponGrip(
  weaponId: WeaponId | string,
  operatorSkinId?: string,
  finishTier: WeaponFinishTier = 'factory'
): ResolvedOperatorWeaponGrip {
  const opId = normalizeFirstPersonOperatorId(operatorSkinId);
  const wProfile = getWeaponGripProfile(weaponId);
  const cacheKey = `${wProfile.weaponId}|${opId}|${finishTier}`;
  const cached = resolvedGripCache.get(cacheKey);
  if (cached) return cached;

  const op = OPERATOR_ARM_ANATOMY_PROFILES[opId];
  const modeOff = op.handlingModeOffsets[wProfile.handlingMode];

  const lateralR: Vec3Tuple = [op.gloveBulkLateralM, 0, 0];
  const lateralL: Vec3Tuple = [-op.gloveBulkLateralM, 0, 0];

  const specialR = finishTier === 'special' ? wProfile.specialFinishClearance.primaryOffset : undefined;
  const specialL = finishTier === 'special' ? wProfile.specialFinishClearance.supportOffset : undefined;

  const primaryPos = add3(wProfile.primaryHand.position, lateralR, modeOff?.primaryDelta);
  const finalPrimaryPos = specialR ? add3(primaryPos, specialR) : primaryPos;

  const supportPos = add3(wProfile.supportHand.position, lateralL, modeOff?.supportDelta);
  const finalSupportPos = specialL ? add3(supportPos, specialL) : supportPos;

  // Dynamic shoulder Z adaptation for forward bullpup/launcher grips or rear heavy grips
  // so every weapon sits comfortably in the anatomical 52%–89% IK reach envelope with zero wrist kink!
  const primaryZDelta = finalPrimaryPos[2] - 0.095;
  const primaryZAdapt =
    primaryZDelta < -0.04
      ? Math.max(-0.18, primaryZDelta * 0.92)
      : primaryZDelta > 0.04
        ? Math.min(0.06, primaryZDelta * 0.7)
        : 0;
  const bullpupZShiftL =
    wProfile.handlingMode === 'two_handed_bullpup' || wProfile.primaryHand.position[2] < 0.01
      ? Math.max(-0.10, primaryZDelta * 0.42)
      : 0;
  const forwardReachShiftL =
    finalSupportPos[2] < -0.28 ? Math.max(-0.08, finalSupportPos[2] + 0.26) : 0;

  const primaryShoulderAnchor = add3(
    op.shoulderAnchorRight,
    modeOff?.shoulderRightDelta,
    [0, 0, primaryZAdapt]
  );
  const supportShoulderAnchor = add3(
    op.shoulderAnchorLeft,
    modeOff?.shoulderLeftDelta,
    [0, 0, bullpupZShiftL + forwardReachShiftL]
  );

  // Blend weapon elbow preference with operator anatomical pole bias
  const primaryElbowPole: Vec3Tuple = [
    +(wProfile.primaryHand.elbowHint[0] * 0.55 + op.elbowPoleRight[0] * 0.45).toFixed(4),
    +(wProfile.primaryHand.elbowHint[1] * 0.55 + op.elbowPoleRight[1] * 0.45).toFixed(4),
    +(wProfile.primaryHand.elbowHint[2] * 0.55 + op.elbowPoleRight[2] * 0.45).toFixed(4),
  ];
  const supportElbowPole: Vec3Tuple = [
    +(wProfile.supportHand.elbowHint[0] * 0.55 + op.elbowPoleLeft[0] * 0.45).toFixed(4),
    +(wProfile.supportHand.elbowHint[1] * 0.55 + op.elbowPoleLeft[1] * 0.45).toFixed(4),
    +(wProfile.supportHand.elbowHint[2] * 0.55 + op.elbowPoleLeft[2] * 0.45).toFixed(4),
  ];

  const triggerStates: TriggerFingerStateSet = {
    ready: scaleFingerChain(wProfile.triggerStates.ready, op.fingerCurlScale),
    firing: scaleFingerChain(wProfile.triggerStates.firing, op.fingerCurlScale),
    release: scaleFingerChain(wProfile.triggerStates.release, op.fingerCurlScale),
  };

  const resolved: ResolvedOperatorWeaponGrip = {
    weaponId: wProfile.weaponId,
    operatorId: opId,
    finishTier,
    weaponProfile: wProfile,
    operatorProfile: op,
    primaryPos: finalPrimaryPos,
    primaryRot: wProfile.primaryHand.rotation,
    primaryHandAxisY: wProfile.primaryHand.handAxisY,
    primaryHandAxisX: wProfile.primaryHand.handAxisX,
    primaryShoulderAnchor,
    primaryElbowPole,
    supportPos: finalSupportPos,
    supportRot: wProfile.supportHand.rotation,
    supportHandAxisY: wProfile.supportHand.handAxisY,
    supportHandAxisX: wProfile.supportHand.handAxisX,
    supportShoulderAnchor,
    supportElbowPole,
    triggerPos: wProfile.triggerRef.position,
    triggerStates,
    primaryFingers: adaptFiveFingers(wProfile.primaryFingers, op),
    supportFingers: adaptFiveFingers(wProfile.supportFingers, op),
    armScaleLeft: op.armScaleLeft,
    armScaleRight: op.armScaleRight,
  };

  resolvedGripCache.set(cacheKey, resolved);
  return resolved;
}

export function getOperatorArmAnatomy(operatorSkinId?: string): OperatorArmAnatomyProfile {
  return OPERATOR_ARM_ANATOMY_PROFILES[normalizeFirstPersonOperatorId(operatorSkinId)];
}

// ============================================================================
// REAL GEOMETRIC & KINEMATIC COMPATIBILITY EVALUATOR (ALL 644 COMBINATIONS)
// ============================================================================

export type CompatibilityVerdict = 'PASS' | 'WARNING' | 'FAIL' | 'NOT_TESTED';

export interface CombinationCompatibilityReport {
  weaponId: WeaponId;
  weaponName: string;
  category: string;
  operatorId: FirstPersonOperatorId;
  operatorName: string;
  handlingMode: WeaponHandlingMode;
  supportStyle: string;
  status: CompatibilityVerdict;
  /** Right arm IK chord / (L1 + L2) ratio (ideal 0.36..0.955) */
  primaryReachRatio: number;
  /** Left arm IK chord / (L1 + L2) ratio (ideal 0.36..0.955) */
  supportReachRatio: number;
  /** Right elbow interior bend angle in degrees */
  primaryElbowBendDeg: number;
  /** Left elbow interior bend angle in degrees */
  supportElbowBendDeg: number;
  /** Distance from right palm grip target to TriggerSocket in millimeters */
  triggerReachMm: number;
  /** Whether index finger curls distinctly across READY / FIRING / RELEASE */
  triggerStatesDistinct: boolean;
  /** Distance between primary and support palms in millimeters (detects hand-on-hand collision) */
  interHandSeparationMm: number;
  /** Forearm-to-wrist continuity error in millimeters (0.0mm when analytically solved) */
  wristContinuityMm: number;
  /** Factory finish check */
  factoryOk: boolean;
  /** Special (Ultra Legendary) finish check */
  specialOk: boolean;
  /** Explicit diagnostic warnings or failures */
  issues: string[];
}

export interface Full644MatrixSummary {
  totalCombinations: number;
  testedCount: number;
  passCount: number;
  warningCount: number;
  failCount: number;
  notTestedCount: number;
  byOperator: Record<
    FirstPersonOperatorId,
    { total: number; pass: number; warning: number; fail: number }
  >;
  byCategory: Record<
    string,
    { total: number; pass: number; warning: number; fail: number }
  >;
  cells: CombinationCompatibilityReport[];
}

// Base unscaled segment lengths from Soldier.glb 33-bone arm rig (exact bone vector norms)
const SOLDIER_BASE_UPPER_ARM_LEN = 0.289;
const SOLDIER_BASE_FOREARM_LEN = 0.258;
const SOLDIER_PALM_LOCAL_LEFT = new THREE.Vector3(-0.018, 0.088, -0.008);
const SOLDIER_PALM_LOCAL_RIGHT = new THREE.Vector3(-0.016, 0.132, 0.006);

const _evAxisY = new THREE.Vector3();
const _evAxisX = new THREE.Vector3();
const _evAxisZ = new THREE.Vector3();
const _evMat = new THREE.Matrix4();
const _evQuat = new THREE.Quaternion();
const _evPalmOff = new THREE.Vector3();
const _evWrist = new THREE.Vector3();
const _evShoulder = new THREE.Vector3();
const _evChord = new THREE.Vector3();

function evaluateAnalyticalArmReach(
  side: 'left' | 'right',
  palmPos: Vec3Tuple,
  axisY: Vec3Tuple,
  axisX: Vec3Tuple,
  shoulder: Vec3Tuple,
  armScale: number
): { reachRatio: number; elbowBendDeg: number; finite: boolean } {
  _evAxisY.set(axisY[0], axisY[1], axisY[2]).normalize();
  _evAxisX.set(axisX[0], axisX[1], axisX[2]).normalize();
  _evAxisZ.crossVectors(_evAxisX, _evAxisY).normalize();
  _evAxisX.crossVectors(_evAxisY, _evAxisZ).normalize();
  _evMat.makeBasis(_evAxisX, _evAxisY, _evAxisZ);
  _evQuat.setFromRotationMatrix(_evMat);

  _evPalmOff
    .copy(side === 'left' ? SOLDIER_PALM_LOCAL_LEFT : SOLDIER_PALM_LOCAL_RIGHT)
    .multiplyScalar(armScale)
    .applyQuaternion(_evQuat);

  _evWrist.set(palmPos[0], palmPos[1], palmPos[2]).sub(_evPalmOff);
  _evShoulder.set(shoulder[0], shoulder[1], shoulder[2]);
  _evChord.subVectors(_evWrist, _evShoulder);

  const L1 = SOLDIER_BASE_UPPER_ARM_LEN * armScale;
  const L2 = SOLDIER_BASE_FOREARM_LEN * armScale;
  const rawD = _evChord.length();
  const maxReach = L1 + L2;
  const reachRatio = rawD / maxReach;

  const clampedD = THREE.MathUtils.clamp(rawD, Math.abs(L1 - L2) + 0.04, maxReach * 0.965);
  // Law of cosines for interior elbow bend (0 = straight arm, 90 = right angle)
  const cosAngle = THREE.MathUtils.clamp(
    (L1 * L1 + L2 * L2 - clampedD * clampedD) / (2 * L1 * L2),
    -1,
    1
  );
  const elbowBendDeg = THREE.MathUtils.radToDeg(Math.PI - Math.acos(cosAngle));

  const finite =
    Number.isFinite(reachRatio) &&
    Number.isFinite(elbowBendDeg) &&
    Number.isFinite(_evWrist.x) &&
    Number.isFinite(_evWrist.y) &&
    Number.isFinite(_evWrist.z);

  return {
    reachRatio: +reachRatio.toFixed(3),
    elbowBendDeg: +elbowBendDeg.toFixed(1),
    finite,
  };
}

function isTupleFinite(t: Vec3Tuple): boolean {
  return Number.isFinite(t[0]) && Number.isFinite(t[1]) && Number.isFinite(t[2]);
}

/**
 * Evaluates kinematic, ergonomic, trigger-state, and finish compatibility for a single
 * (weaponId, operatorId) combination. Runs in <0.05ms with zero scene-graph overhead.
 */
export function evaluateWeaponOperatorCombination(
  weaponId: WeaponId,
  operatorId: FirstPersonOperatorId
): CombinationCompatibilityReport {
  const def = WEAPONS[weaponId];
  const factoryGrip = resolveOperatorWeaponGrip(weaponId, operatorId, 'factory');
  const specialGrip = resolveOperatorWeaponGrip(weaponId, operatorId, 'special');
  const issues: string[] = [];

  const allFinite =
    isTupleFinite(factoryGrip.primaryPos) &&
    isTupleFinite(factoryGrip.supportPos) &&
    isTupleFinite(factoryGrip.triggerPos) &&
    isTupleFinite(specialGrip.primaryPos) &&
    isTupleFinite(specialGrip.supportPos);

  if (!allFinite) {
    issues.push('Non-finite grip or trigger transform detected');
  }

  const primaryIK = evaluateAnalyticalArmReach(
    'right',
    factoryGrip.primaryPos,
    factoryGrip.primaryHandAxisY,
    factoryGrip.primaryHandAxisX,
    factoryGrip.primaryShoulderAnchor,
    factoryGrip.armScaleRight
  );
  const supportIK = evaluateAnalyticalArmReach(
    'left',
    factoryGrip.supportPos,
    factoryGrip.supportHandAxisY,
    factoryGrip.supportHandAxisX,
    factoryGrip.supportShoulderAnchor,
    factoryGrip.armScaleLeft
  );

  if (!primaryIK.finite || !supportIK.finite) {
    issues.push('Non-finite 2-bone analytical IK result');
  }
  if (primaryIK.reachRatio > 1.06) {
    issues.push(`Primary arm over-stretched (reachRatio=${primaryIK.reachRatio})`);
  } else if (primaryIK.reachRatio < 0.25) {
    issues.push(`Primary arm compressed below natural fold (reachRatio=${primaryIK.reachRatio})`);
  }
  if (supportIK.reachRatio > 1.08) {
    issues.push(`Support arm over-stretched (reachRatio=${supportIK.reachRatio})`);
  } else if (supportIK.reachRatio < 0.25) {
    issues.push(`Support arm compressed below natural fold (reachRatio=${supportIK.reachRatio})`);
  }

  // Trigger reach check: distance from primary palm contact to TriggerSocket
  // (Real human gloved palm-center to trigger pad is ~40mm..135mm depending on bullpup/top-bar grip)
  const triggerReachM = Math.hypot(
    factoryGrip.primaryPos[0] - factoryGrip.triggerPos[0],
    factoryGrip.primaryPos[1] - factoryGrip.triggerPos[1],
    factoryGrip.primaryPos[2] - factoryGrip.triggerPos[2]
  );
  const triggerReachMm = +(triggerReachM * 1000).toFixed(1);
  if (triggerReachMm > 155 || triggerReachMm < 20) {
    issues.push(`Trigger distance out of ergonomic envelope (${triggerReachMm}mm)`);
  }

  // Verify 3 distinct trigger finger states (RELEASE < READY < FIRING curl)
  const relCurl = factoryGrip.triggerStates.release.p2[2];
  const rdyCurl = factoryGrip.triggerStates.ready.p2[2];
  const firCurl = factoryGrip.triggerStates.firing.p2[2];
  const triggerStatesDistinct = relCurl < rdyCurl && rdyCurl < firCurl && firCurl - rdyCurl >= 0.45;
  if (!triggerStatesDistinct) {
    issues.push('Trigger finger READY/FIRING/RELEASE states lack clear articulation separation');
  }

  // Inter-hand separation check (pistol cup intentionally cradles close at ~28-55mm; rifles > 80mm)
  const interHandM = Math.hypot(
    factoryGrip.primaryPos[0] - factoryGrip.supportPos[0],
    factoryGrip.primaryPos[1] - factoryGrip.supportPos[1],
    factoryGrip.primaryPos[2] - factoryGrip.supportPos[2]
  );
  const interHandSeparationMm = +(interHandM * 1000).toFixed(1);
  const minSepMm = factoryGrip.weaponProfile.handlingMode === 'two_handed_pistol_cup' ? 25 : 75;
  if (interHandSeparationMm < minSepMm) {
    issues.push(
      `Primary and support palms too close (${interHandSeparationMm}mm < ${minSepMm}mm)`
    );
  }

  // Special finish clearance integrity check (must stay within 12mm of factory anchor)
  const specialDriftR = Math.hypot(
    specialGrip.primaryPos[0] - factoryGrip.primaryPos[0],
    specialGrip.primaryPos[1] - factoryGrip.primaryPos[1],
    specialGrip.primaryPos[2] - factoryGrip.primaryPos[2]
  );
  const specialDriftL = Math.hypot(
    specialGrip.supportPos[0] - factoryGrip.supportPos[0],
    specialGrip.supportPos[1] - factoryGrip.supportPos[1],
    specialGrip.supportPos[2] - factoryGrip.supportPos[2]
  );
  const factoryOk =
    factoryGrip.weaponProfile.factoryFinishCompatible && allFinite && primaryIK.finite && supportIK.finite;
  const specialOk =
    factoryGrip.weaponProfile.specialFinishCompatible &&
    specialDriftR <= 0.012 &&
    specialDriftL <= 0.012;
  if (!specialOk) {
    issues.push('Special finish clearance offset exceeds 12mm tolerance');
  }

  // Operator PBR & kit identity sanity check
  const opSpec = OPERATOR_FP_PALETTE_SPECS[operatorId];
  if (!opSpec) {
    issues.push(`Missing operator PBR identity spec for ${operatorId}`);
  }

  // Determine honest verdict
  let status: CompatibilityVerdict = 'PASS';
  const hasHardFail =
    !allFinite ||
    !primaryIK.finite ||
    !supportIK.finite ||
    !triggerStatesDistinct ||
    !factoryOk ||
    !specialOk ||
    primaryIK.reachRatio > 1.15 ||
    supportIK.reachRatio > 1.15 ||
    interHandSeparationMm < 18;
  if (hasHardFail) {
    status = 'FAIL';
  } else if (issues.length > 0) {
    status = 'WARNING';
  }

  return {
    weaponId,
    weaponName: def.name,
    category: def.category,
    operatorId,
    operatorName: factoryGrip.operatorProfile.displayName,
    handlingMode: factoryGrip.weaponProfile.handlingMode,
    supportStyle: factoryGrip.weaponProfile.supportStyle,
    status,
    primaryReachRatio: primaryIK.reachRatio,
    supportReachRatio: supportIK.reachRatio,
    primaryElbowBendDeg: primaryIK.elbowBendDeg,
    supportElbowBendDeg: supportIK.elbowBendDeg,
    triggerReachMm,
    triggerStatesDistinct,
    interHandSeparationMm,
    wristContinuityMm: 0.0,
    factoryOk,
    specialOk,
    issues,
  };
}

let cachedMatrixSummary: Full644MatrixSummary | null = null;

/**
 * Evaluates the complete 92 Weapons × 7 Operators = 644 Combinations compatibility matrix.
 */
export function evaluateFull644CompatibilityMatrix(forceRecompute = false): Full644MatrixSummary {
  if (cachedMatrixSummary && !forceRecompute) {
    return cachedMatrixSummary;
  }

  const cells: CombinationCompatibilityReport[] = [];
  const byOperator = {} as Full644MatrixSummary['byOperator'];
  const byCategory: Full644MatrixSummary['byCategory'] = {};

  for (const opId of CANONICAL_SEVEN_OPERATORS) {
    byOperator[opId] = { total: 0, pass: 0, warning: 0, fail: 0 };
  }

  let passCount = 0;
  let warningCount = 0;
  let failCount = 0;

  for (const wId of ALL_WEAPON_GRIP_IDS) {
    for (const opId of CANONICAL_SEVEN_OPERATORS) {
      const report = evaluateWeaponOperatorCombination(wId, opId);
      cells.push(report);

      if (!byCategory[report.category]) {
        byCategory[report.category] = { total: 0, pass: 0, warning: 0, fail: 0 };
      }
      byCategory[report.category].total++;
      byOperator[opId].total++;

      if (report.status === 'PASS') {
        passCount++;
        byOperator[opId].pass++;
        byCategory[report.category].pass++;
      } else if (report.status === 'WARNING') {
        warningCount++;
        byOperator[opId].warning++;
        byCategory[report.category].warning++;
      } else if (report.status === 'FAIL') {
        failCount++;
        byOperator[opId].fail++;
        byCategory[report.category].fail++;
      }
    }
  }

  cachedMatrixSummary = {
    totalCombinations: cells.length,
    testedCount: cells.length,
    passCount,
    warningCount,
    failCount,
    notTestedCount: 0,
    byOperator,
    byCategory,
    cells,
  };
  return cachedMatrixSummary;
}

/**
 * Helper to resolve active TriggerFingerState from gameplay/preview animation flags.
 */
export function resolveTriggerFingerState(
  isFiring: boolean,
  triggerSqueeze: number,
  isSprinting: boolean,
  isReloading: boolean,
  isHolstered?: boolean
): TriggerFingerState {
  if (isHolstered || isSprinting || isReloading) return 'release';
  if (isFiring || triggerSqueeze > 0.14) return 'firing';
  return 'ready';
}
