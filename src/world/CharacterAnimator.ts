import * as THREE from 'three';
import { StanceState } from '../../shared/constants';
import { classifyWeaponActionFamily, WEAPONS, WeaponId } from '../../shared/weapons';
import { CharacterModelRig } from './ProceduralModels';
import { VANGUARD_BONE_WORLD_REST, VANGUARD_MOCAP_CLIPS } from './vanguardSkinnedAsset';
import {
  computeThirdPersonGripTargetsInBodySpace,
  getThirdPersonWeaponGripProfile,
  resolveWeaponGripAnchors,
  solveAnalyticalArmPose,
  transformPointFromGunToBodySpace,
} from './weaponGripSystem';
import { isRemasteredOperatorChassis } from './fiveOperatorsSkinnedAssets';
import { updateOperatorFaceAnimation } from './operatorHumanFaceRig';
import { dampScalar, slerpDampEuler, smootherstep01 } from './operatorPbrSurfaceLab';

export type ActorAnimationState =
  | 'IDLE'
  | 'WALK'
  | 'SPRINT'
  | 'RUN'
  | 'JUMP'
  | 'FALL'
  | 'CROUCH'
  | 'SLIDE'
  | 'FIRE'
  | 'RELOAD'
  | 'SWITCH'
  | 'ADS'
  | 'INSPECT'
  | 'DEATH'
  | 'DEAD';

export type LocomotionSubState =
  | 'IDLE'
  | 'TURN_IN_PLACE'
  | 'ACCEL'
  | 'WALK_FWD'
  | 'WALK_BACK'
  | 'WALK_LEFT'
  | 'WALK_RIGHT'
  | 'RUN_FWD'
  | 'RUN_BACK'
  | 'STRAFE_LEFT'
  | 'STRAFE_RIGHT'
  | 'SPRINT'
  | 'SPRINT_STOP'
  | 'JUMP_TAKEOFF'
  | 'AIR_RISE'
  | 'AIR_FALL'
  | 'LANDING_RECOVERY'
  | 'CROUCH'
  | 'CROUCH_WALK'
  | 'SLIDE'
  | 'SLIDE_ENTRY'
  | 'SLIDE_ACTIVE'
  | 'SLIDE_RECOVERY';

export type UpperBodyActionState =
  | 'READY'
  | 'ADS'
  | 'FIRE'
  | 'RELOAD'
  | 'SWITCH'
  | 'MELEE'
  | 'INSPECT'
  | 'CELEBRATE';

export type CharacterPostureId =
  | 'vanguard'
  | 'kuro_oni'
  | 'foundry_hazard'
  | 'cobalt_spectre'
  | 'crimson_apex'
  | 'cyber_ronin'
  | 'bio_viper'
  | 'standard';

export interface CharacterPostureProfile {
  id: CharacterPostureId;
  label: string;
  baseTorsoPitch: number;
  sprintLeanMultiplier: number;
  shoulderRollScale: number;
  pelvisBobScale: number;
  turnBankMultiplier: number;
  strideLengthScale: number;
  hipStanceWidth: number;
  /** Landing compression absorption multiplier (heavier armor absorbs deeper, agile operators rebound quicker) */
  landingAbsorptionScale: number;
  /** Breathing cycle frequency in rad/s */
  idleBreathRate: number;
  /** Weight-shift cadence amplitude */
  idleSwayAmplitude: number;
  /** Subtle across-chest ready yaw personality offset in radians */
  weaponReadyYawOffset: number;
  /** Subtle weapon cant personality offset in radians */
  weaponReadyCantOffset: number;
  /** Subtle stance torso yaw in idle */
  idleTorsoYawOffset: number;
}

export const CHARACTER_POSTURE_PROFILES: Record<CharacterPostureId, CharacterPostureProfile> = {
  vanguard: {
    id: 'vanguard',
    label: 'Vanguard Mk-IX Aegis — Special Forces Tactical Posture',
    baseTorsoPitch: 0.032,
    sprintLeanMultiplier: 1.0,
    shoulderRollScale: 0.94,
    pelvisBobScale: 0.96,
    turnBankMultiplier: 1.0,
    strideLengthScale: 1.0,
    hipStanceWidth: 0.056,
    landingAbsorptionScale: 1.0,
    idleBreathRate: 1.95,
    idleSwayAmplitude: 0.92,
    weaponReadyYawOffset: 0.0,
    weaponReadyCantOffset: 0.0,
    idleTorsoYawOffset: 0.015,
  },
  kuro_oni: {
    id: 'kuro_oni',
    label: 'Kuro-Oni Mk-X Shogun — Cyber-Samurai Agile Posture',
    baseTorsoPitch: 0.052,
    sprintLeanMultiplier: 1.16,
    shoulderRollScale: 1.08,
    pelvisBobScale: 1.05,
    turnBankMultiplier: 1.15,
    strideLengthScale: 1.05,
    hipStanceWidth: 0.068,
    landingAbsorptionScale: 0.92,
    idleBreathRate: 2.28,
    idleSwayAmplitude: 1.12,
    weaponReadyYawOffset: 0.085,
    weaponReadyCantOffset: -0.055,
    idleTorsoYawOffset: -0.065,
  },
  foundry_hazard: {
    id: 'foundry_hazard',
    label: 'Foundry Hazard Spec — Heavy Grounded Industrial Stance',
    baseTorsoPitch: 0.044,
    sprintLeanMultiplier: 0.90,
    shoulderRollScale: 0.82,
    pelvisBobScale: 0.88,
    turnBankMultiplier: 0.86,
    strideLengthScale: 0.96,
    hipStanceWidth: 0.078,
    landingAbsorptionScale: 1.24,
    idleBreathRate: 1.68,
    idleSwayAmplitude: 0.78,
    weaponReadyYawOffset: -0.045,
    weaponReadyCantOffset: 0.025,
    idleTorsoYawOffset: 0.038,
  },
  cobalt_spectre: {
    id: 'cobalt_spectre',
    label: 'Cobalt Spectre — Low-Signature Stealth Precision Poise',
    baseTorsoPitch: 0.038,
    sprintLeanMultiplier: 1.08,
    shoulderRollScale: 0.86,
    pelvisBobScale: 0.84,
    turnBankMultiplier: 1.08,
    strideLengthScale: 1.03,
    hipStanceWidth: 0.048,
    landingAbsorptionScale: 0.86,
    idleBreathRate: 1.82,
    idleSwayAmplitude: 0.74,
    weaponReadyYawOffset: 0.032,
    weaponReadyCantOffset: -0.022,
    idleTorsoYawOffset: -0.028,
  },
  crimson_apex: {
    id: 'crimson_apex',
    label: 'Apex Striker Chassis — Aggressive Athletic Forward Drive',
    baseTorsoPitch: 0.058,
    sprintLeanMultiplier: 1.20,
    shoulderRollScale: 1.14,
    pelvisBobScale: 1.08,
    turnBankMultiplier: 1.22,
    strideLengthScale: 1.06,
    hipStanceWidth: 0.062,
    landingAbsorptionScale: 0.96,
    idleBreathRate: 2.38,
    idleSwayAmplitude: 1.08,
    weaponReadyYawOffset: -0.035,
    weaponReadyCantOffset: 0.048,
    idleTorsoYawOffset: 0.046,
  },
  cyber_ronin: {
    id: 'cyber_ronin',
    label: 'Cyber-Ronin 1999 — Disciplined Bladed Samurai Stance',
    baseTorsoPitch: 0.046,
    sprintLeanMultiplier: 1.12,
    shoulderRollScale: 1.02,
    pelvisBobScale: 0.98,
    turnBankMultiplier: 1.14,
    strideLengthScale: 1.04,
    hipStanceWidth: 0.066,
    landingAbsorptionScale: 0.90,
    idleBreathRate: 2.12,
    idleSwayAmplitude: 0.96,
    weaponReadyYawOffset: 0.095,
    weaponReadyCantOffset: -0.062,
    idleTorsoYawOffset: -0.082,
  },
  bio_viper: {
    id: 'bio_viper',
    label: 'Bio-Viper Operative — Predatory Fluid Biomechanical Poise',
    baseTorsoPitch: 0.064,
    sprintLeanMultiplier: 1.18,
    shoulderRollScale: 1.12,
    pelvisBobScale: 0.92,
    turnBankMultiplier: 1.18,
    strideLengthScale: 1.05,
    hipStanceWidth: 0.054,
    landingAbsorptionScale: 0.84,
    idleBreathRate: 2.46,
    idleSwayAmplitude: 1.16,
    weaponReadyYawOffset: 0.054,
    weaponReadyCantOffset: -0.038,
    idleTorsoYawOffset: -0.048,
  },
  standard: {
    id: 'standard',
    label: 'Standard Operator Tactical Posture',
    baseTorsoPitch: 0.036,
    sprintLeanMultiplier: 1.0,
    shoulderRollScale: 1.0,
    pelvisBobScale: 1.0,
    turnBankMultiplier: 1.0,
    strideLengthScale: 1.0,
    hipStanceWidth: 0.052,
    landingAbsorptionScale: 1.0,
    idleBreathRate: 2.1,
    idleSwayAmplitude: 1.0,
    weaponReadyYawOffset: 0.0,
    weaponReadyCantOffset: 0.0,
    idleTorsoYawOffset: 0.0,
  },
};

export function getCharacterPostureProfile(chassisType?: string): CharacterPostureProfile {
  if (
    chassisType &&
    Object.prototype.hasOwnProperty.call(CHARACTER_POSTURE_PROFILES, chassisType)
  ) {
    return CHARACTER_POSTURE_PROFILES[chassisType as CharacterPostureId];
  }
  return CHARACTER_POSTURE_PROFILES.standard;
}

function normalizeAngleDelta(delta: number): number {
  let d = delta % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export interface ActorAnimRuntime {
  state: ActorAnimationState;
  locomotionSubState?: LocomotionSubState;
  /** Decoupled upper-body combat/presentation layer state */
  upperBodyAction?: UpperBodyActionState;
  /** Phase-locked footstep contact emitted on exact stride-cycle foot strikes (never while idle/airborne) */
  footContactEvent?: 'left' | 'right' | null;
  /** Single-frame edge signal when character launches off ground */
  justTookOff?: boolean;
  /** Single-frame edge signal when character touches down from airborne state */
  justLanded?: boolean;
  /** Vertical speed magnitude captured on touchdown */
  landingStrength?: number;
  /** Tracks previous gait half-cycle index to detect exact left/right foot-contact crossings */
  lastStepHalfCycle?: number;
  walkPhase: number;
  locomotionCycle?: number;
  locomotionBlend?: number;
  crouchBlend?: number;
  airBlend?: number;
  slideBlend?: number;
  /** Structured 3-phase slide choreography: Entry -> Active -> Recovery */
  slidePhase?: 'NONE' | 'ENTRY' | 'ACTIVE' | 'RECOVERY';
  slidePhaseTimer?: number;
  /** Velocity hysteresis tier (0=Idle, 1=Walk, 2=Run, 3=Sprint) preventing jittery threshold oscillation */
  gaitTier?: number;
  moveDirForward?: number;
  moveDirRight?: number;
  prevYaw?: number;
  yawVelocity?: number;
  turnBankRoll?: number;
  turnInPlacePhase?: number;
  jumpTakeoffTimer?: number;
  landingImpactSpeed?: number;
  decelRecoveryTimer?: number;
  prevHorizSpeed?: number;
  wasGrounded?: boolean;
  idleTimer: number;
  fireTimer: number;
  postFireCycleTimer: number;
  reloadTimer: number;
  reloadProgress?: number;
  switchTimer: number;
  celebrationTimer?: number;
  respawnTimer?: number;
  stateHoldTimer?: number;
  landingTimer?: number;
  prevWorldY: number;
}

export function createInitialActorAnimRuntime(): ActorAnimRuntime {
  return {
    state: 'IDLE',
    locomotionSubState: 'IDLE',
    upperBodyAction: 'READY',
    footContactEvent: null,
    justTookOff: false,
    justLanded: false,
    landingStrength: 0,
    lastStepHalfCycle: -1,
    walkPhase: 0,
    locomotionCycle: 0,
    locomotionBlend: 0,
    crouchBlend: 0,
    airBlend: 0,
    slideBlend: 0,
    slidePhase: 'NONE',
    slidePhaseTimer: 0,
    gaitTier: 0,
    moveDirForward: 1,
    moveDirRight: 0,
    prevYaw: undefined,
    yawVelocity: 0,
    turnBankRoll: 0,
    turnInPlacePhase: 0,
    jumpTakeoffTimer: 0,
    landingImpactSpeed: 0,
    decelRecoveryTimer: 0,
    prevHorizSpeed: 0,
    wasGrounded: true,
    idleTimer: Math.random() * 6,
    fireTimer: 0,
    postFireCycleTimer: 0,
    reloadTimer: 0,
    reloadProgress: 0,
    switchTimer: 0,
    celebrationTimer: 0,
    respawnTimer: 0,
    stateHoldTimer: 0,
    landingTimer: 0,
    prevWorldY: 0,
  };
}

export interface ActorAnimUpdateInput {
  dt: number;
  alive: boolean;
  koTimer: number;
  stance: StanceState;
  worldY: number;
  horizSpeed: number;
  /** Optional world-space velocity components for 2D directional strafe/backward blending */
  velocityX?: number;
  velocityY?: number;
  velocityZ?: number;
  /** Optional local directional ratios (-1..+1) when world velocity is not used */
  moveForward?: number;
  moveRight?: number;
  /** Character facing yaw in radians */
  yaw?: number;
  /** Explicit angular yaw velocity in rad/s (computed from yaw delta when omitted) */
  yawRate?: number;
  /** Explicit grounded flag (inferred from worldY <= 0.22 when omitted) */
  isGrounded?: boolean;
  isRunning?: boolean;
  isSprinting?: boolean;
  isReloading?: boolean;
  isAds?: boolean;
  isInspecting?: boolean;
  /** Restrained tactical celebration pose for Level-Up / Unlock showcases */
  isCelebrating?: boolean;
  pitch?: number;
  aimPitch?: number;
  weaponId?: WeaponId;
  lobbyShowcasePose?: boolean;
  /** When true (or when rig.gunProp.visible === false), pose arms, wrists & 5 fingers in a relaxed anatomical unarmed stance */
  isUnarmed?: boolean;
  /** When true, skip subtle facial micro-animations to preserve mobile CPU frame budget at distance */
  distantLod?: boolean;
}

// Reusable module-scope scratch vectors & quaternions for zero-allocation per-frame 53-bone mocap + IK solving
const _targetGunPos = new THREE.Vector3();
const _targetGunEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _primaryGripBodyPos = new THREE.Vector3();
const _supportGripBodyPos = new THREE.Vector3();
const _magBodyPos = new THREE.Vector3();
const _boltBodyPos = new THREE.Vector3();
const _leftShoulderPos = new THREE.Vector3(-0.1684, 1.4307, 0.0099);
const _rightShoulderPos = new THREE.Vector3(0.1684, 1.4307, 0.0099);

const MOCAP_JOINTS = [0, 1, 2, 3, 4, 5, 6, 23, 41, 42, 43, 44, 45, 46, 47, 48] as const;
type MocapJointId = (typeof MOCAP_JOINTS)[number];

function createJointQuatMap(): Record<MocapJointId, THREE.Quaternion> {
  const m = {} as Record<MocapJointId, THREE.Quaternion>;
  for (const j of MOCAP_JOINTS) {
    m[j] = new THREE.Quaternion();
  }
  return m;
}

const _sampleQuatsA = createJointQuatMap();
const _sampleQuatsB = createJointQuatMap();
const _blendedQuats = createJointQuatMap();
const _sampleHipsA = new THREE.Vector3();
const _sampleHipsB = new THREE.Vector3();
const _blendedHips = new THREE.Vector3();
const _qTmp0 = new THREE.Quaternion();
const _qTmp1 = new THREE.Quaternion();
const _qIdentity = new THREE.Quaternion();
const _eulerTmp = new THREE.Euler(0, 0, 0, 'XYZ');

// Rest-pose bone-to-bone offset vectors in bodyGroup space
const _restHips = new THREE.Vector3(...VANGUARD_BONE_WORLD_REST.hipsBone);
const _offSpineFromHips = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.spineBone[0] - VANGUARD_BONE_WORLD_REST.hipsBone[0],
  VANGUARD_BONE_WORLD_REST.spineBone[1] - VANGUARD_BONE_WORLD_REST.hipsBone[1],
  VANGUARD_BONE_WORLD_REST.spineBone[2] - VANGUARD_BONE_WORLD_REST.hipsBone[2]
);
const _offSpine1FromSpine = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.spine1Bone[0] - VANGUARD_BONE_WORLD_REST.spineBone[0],
  VANGUARD_BONE_WORLD_REST.spine1Bone[1] - VANGUARD_BONE_WORLD_REST.spineBone[1],
  VANGUARD_BONE_WORLD_REST.spine1Bone[2] - VANGUARD_BONE_WORLD_REST.spineBone[2]
);
const _offSpine2FromSpine1 = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.spine2Bone[0] - VANGUARD_BONE_WORLD_REST.spine1Bone[0],
  VANGUARD_BONE_WORLD_REST.spine2Bone[1] - VANGUARD_BONE_WORLD_REST.spine1Bone[1],
  VANGUARD_BONE_WORLD_REST.spine2Bone[2] - VANGUARD_BONE_WORLD_REST.spine1Bone[2]
);
const _offNeckFromSpine2 = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.neckBone[0] - VANGUARD_BONE_WORLD_REST.spine2Bone[0],
  VANGUARD_BONE_WORLD_REST.neckBone[1] - VANGUARD_BONE_WORLD_REST.spine2Bone[1],
  VANGUARD_BONE_WORLD_REST.neckBone[2] - VANGUARD_BONE_WORLD_REST.spine2Bone[2]
);
const _offHeadFromNeck = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.headGroup[0] - VANGUARD_BONE_WORLD_REST.neckBone[0],
  VANGUARD_BONE_WORLD_REST.headGroup[1] - VANGUARD_BONE_WORLD_REST.neckBone[1],
  VANGUARD_BONE_WORLD_REST.headGroup[2] - VANGUARD_BONE_WORLD_REST.neckBone[2]
);
const _offLeftClavFromSpine2 = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.leftClavicleBone[0] - VANGUARD_BONE_WORLD_REST.spine2Bone[0],
  VANGUARD_BONE_WORLD_REST.leftClavicleBone[1] - VANGUARD_BONE_WORLD_REST.spine2Bone[1],
  VANGUARD_BONE_WORLD_REST.leftClavicleBone[2] - VANGUARD_BONE_WORLD_REST.spine2Bone[2]
);
const _offRightClavFromSpine2 = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.rightClavicleBone[0] - VANGUARD_BONE_WORLD_REST.spine2Bone[0],
  VANGUARD_BONE_WORLD_REST.rightClavicleBone[1] - VANGUARD_BONE_WORLD_REST.spine2Bone[1],
  VANGUARD_BONE_WORLD_REST.rightClavicleBone[2] - VANGUARD_BONE_WORLD_REST.spine2Bone[2]
);
const _offLeftArmFromClav = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.leftArm[0] - VANGUARD_BONE_WORLD_REST.leftClavicleBone[0],
  VANGUARD_BONE_WORLD_REST.leftArm[1] - VANGUARD_BONE_WORLD_REST.leftClavicleBone[1],
  VANGUARD_BONE_WORLD_REST.leftArm[2] - VANGUARD_BONE_WORLD_REST.leftClavicleBone[2]
);
const _offRightArmFromClav = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.rightArm[0] - VANGUARD_BONE_WORLD_REST.rightClavicleBone[0],
  VANGUARD_BONE_WORLD_REST.rightArm[1] - VANGUARD_BONE_WORLD_REST.rightClavicleBone[1],
  VANGUARD_BONE_WORLD_REST.rightArm[2] - VANGUARD_BONE_WORLD_REST.rightClavicleBone[2]
);
const _offLeftLegFromHips = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.leftLeg[0] - VANGUARD_BONE_WORLD_REST.hipsBone[0],
  VANGUARD_BONE_WORLD_REST.leftLeg[1] - VANGUARD_BONE_WORLD_REST.hipsBone[1],
  VANGUARD_BONE_WORLD_REST.leftLeg[2] - VANGUARD_BONE_WORLD_REST.hipsBone[2]
);
const _offRightLegFromHips = new THREE.Vector3(
  VANGUARD_BONE_WORLD_REST.rightLeg[0] - VANGUARD_BONE_WORLD_REST.hipsBone[0],
  VANGUARD_BONE_WORLD_REST.rightLeg[1] - VANGUARD_BONE_WORLD_REST.hipsBone[1],
  VANGUARD_BONE_WORLD_REST.rightLeg[2] - VANGUARD_BONE_WORLD_REST.hipsBone[2]
);

const _pHips = new THREE.Vector3();
const _pSpine = new THREE.Vector3();
const _pSpine1 = new THREE.Vector3();
const _pSpine2 = new THREE.Vector3();
const _pNeck = new THREE.Vector3();
const _pHead = new THREE.Vector3();
const _pLeftClav = new THREE.Vector3();
const _pRightClav = new THREE.Vector3();
const _pLeftArm = new THREE.Vector3();
const _pRightArm = new THREE.Vector3();
const _pLeftLeg = new THREE.Vector3();
const _pRightLeg = new THREE.Vector3();
const _vScratch = new THREE.Vector3();

const _idleRow0 = VANGUARD_MOCAP_CLIPS.idle.frames[0];
const _idleFrame0QuatsInv: THREE.Quaternion[] = MOCAP_JOINTS.map((_, k) => {
  const base = 3 + k * 4;
  return new THREE.Quaternion(
    _idleRow0[base],
    _idleRow0[base + 1],
    _idleRow0[base + 2],
    _idleRow0[base + 3]
  ).invert();
});

function sampleMocapClip(
  clipKey: 'idle' | 'walk' | 'run',
  phase01: number,
  outHipsDelta: THREE.Vector3,
  outQuats: Record<MocapJointId, THREE.Quaternion>
): void {
  const clip = VANGUARD_MOCAP_CLIPS[clipKey];
  const frames = clip.frames;
  const n = frames.length;
  const u = ((phase01 % 1) + 1) % 1;
  const fFloat = u * (n - 1);
  const f0 = Math.min(n - 2, Math.floor(fFloat));
  const f1 = f0 + 1;
  const alpha = fFloat - f0;

  const row0 = frames[f0];
  const row1 = frames[f1];
  const refX = clipKey === 'idle' ? _idleRow0[0] : 0;
  const refY = clipKey === 'idle' ? _idleRow0[1] : 0;
  const refZ = clipKey === 'idle' ? _idleRow0[2] : 0;
  outHipsDelta.set(
    THREE.MathUtils.clamp(THREE.MathUtils.lerp(row0[0] - refX, row1[0] - refX, alpha), -0.06, 0.06),
    THREE.MathUtils.clamp(THREE.MathUtils.lerp(row0[1] - refY, row1[1] - refY, alpha), -0.08, 0.08),
    THREE.MathUtils.clamp(THREE.MathUtils.lerp(row0[2] - refZ, row1[2] - refZ, alpha), -0.06, 0.06)
  );

  for (let k = 0; k < MOCAP_JOINTS.length; k++) {
    const j = MOCAP_JOINTS[k];
    const base = 3 + k * 4;
    _qTmp0.set(row0[base], row0[base + 1], row0[base + 2], row0[base + 3]);
    _qTmp1.set(row1[base], row1[base + 1], row1[base + 2], row1[base + 3]);
    outQuats[j].slerpQuaternions(_qTmp0, _qTmp1, alpha);
    if (clipKey === 'idle') {
      outQuats[j].multiply(_idleFrame0QuatsInv[k]);
    }
  }
}

/**
 * 53-Bone Motion-Captured + Procedural + Analytical Two-Bone Arm IK Character Animation Engine.
 * Drives articulated pelvis (hipsBone), 3-segment spine (spine/spine1/spine2), neck, head,
 * clavicles, shoulders, elbows, wrists, 30 phalanx finger joints, thighs, knees, ankles, and toes
 * across IDLE, WALK, RUN, SPRINT, JUMP, FALL, LANDING, CROUCH, SLIDE, ADS, FIRE, RELOAD, SWITCH, INSPECT, and DEATH states.
 */
export class CharacterAnimator {
  public static resolveState(
    runtime: ActorAnimRuntime,
    input: ActorAnimUpdateInput
  ): ActorAnimationState {
    if (!input.alive) return 'DEATH';
    if (runtime.switchTimer > 0) return 'SWITCH';
    if (input.isReloading) return 'RELOAD';
    if (runtime.fireTimer > 0) return 'FIRE';
    if (input.stance === StanceState.SLIDING) return 'SLIDE';

    const worldY = Number.isFinite(input.worldY) ? input.worldY : 0;
    const horizSpeed = Number.isFinite(input.horizSpeed) ? input.horizSpeed : 0;
    const isAirborne = input.isGrounded !== undefined ? !input.isGrounded : worldY > 0.22;
    const vy =
      input.velocityY !== undefined && Number.isFinite(input.velocityY)
        ? input.velocityY
        : (worldY - runtime.prevWorldY) / Math.max(0.004, input.dt);

    if (isAirborne) {
      return vy >= -0.35 ? 'JUMP' : 'FALL';
    }

    if (input.stance === StanceState.CROUCHING) {
      return horizSpeed > 0.45 ? 'WALK' : 'CROUCH';
    }

    if (input.isAds && horizSpeed < 4.5) {
      return 'ADS';
    }

    if (horizSpeed > 0.45) {
      if (input.isSprinting || horizSpeed > 7.8) return 'SPRINT';
      if (input.isRunning || horizSpeed > 5.8) return 'RUN';
      return 'WALK';
    }

    if (input.isInspecting) {
      return 'INSPECT';
    }

    return 'IDLE';
  }

  public static resolveLocomotionSubState(
    runtime: ActorAnimRuntime,
    input: ActorAnimUpdateInput,
    state: ActorAnimationState,
    localFwd: number,
    localRight: number,
    vy: number
  ): LocomotionSubState {
    if (state === 'SLIDE') {
      if (runtime.slidePhase === 'ENTRY') return 'SLIDE_ENTRY';
      return 'SLIDE_ACTIVE';
    }
    if (runtime.slidePhase === 'RECOVERY' && (runtime.slideBlend ?? 0) > 0.08) {
      return 'SLIDE_RECOVERY';
    }
    if (input.stance === StanceState.CROUCHING && state !== 'JUMP' && state !== 'FALL') {
      return input.horizSpeed > 0.4 ? 'CROUCH_WALK' : 'CROUCH';
    }
    if (state === 'JUMP' || state === 'FALL') {
      if ((runtime.jumpTakeoffTimer ?? 0) > 0) return 'JUMP_TAKEOFF';
      return vy > 0.25 ? 'AIR_RISE' : 'AIR_FALL';
    }
    if ((runtime.landingTimer ?? 0) > 0.04 && input.horizSpeed < 2.2) {
      return 'LANDING_RECOVERY';
    }
    if ((runtime.decelRecoveryTimer ?? 0) > 0.02 && input.horizSpeed < 3.2) {
      return 'SPRINT_STOP';
    }
    const prevTier = runtime.gaitTier ?? 0;
    const enterWalk = prevTier >= 1 ? 0.28 : 0.45;
    if (input.horizSpeed > enterWalk) {
      const enterSprint = prevTier >= 3 ? 7.1 : 7.8;
      const enterRun = prevTier >= 2 ? 5.1 : 5.8;
      if (state === 'SPRINT' || input.isSprinting || input.horizSpeed > enterSprint) {
        return 'SPRINT';
      }
      const isRunTier = state === 'RUN' || input.isRunning || input.horizSpeed > enterRun;
      const absFwd = Math.abs(localFwd);
      const absRight = Math.abs(localRight);
      if (absRight > absFwd * 1.15 && absRight > 0.3) {
        if (isRunTier) {
          return localRight >= 0 ? 'STRAFE_RIGHT' : 'STRAFE_LEFT';
        }
        return localRight >= 0 ? 'WALK_RIGHT' : 'WALK_LEFT';
      }
      if (localFwd < -0.2) {
        return isRunTier ? 'RUN_BACK' : 'WALK_BACK';
      }
      return isRunTier ? 'RUN_FWD' : 'WALK_FWD';
    }
    if (Math.abs(runtime.yawVelocity ?? 0) > 0.48) {
      return 'TURN_IN_PLACE';
    }
    return 'IDLE';
  }

  public static updateActorAnimation(
    rig: CharacterModelRig,
    runtime: ActorAnimRuntime,
    rawInput: ActorAnimUpdateInput
  ): void {
    const input: ActorAnimUpdateInput = {
      ...rawInput,
      worldY: Number.isFinite(rawInput.worldY) ? rawInput.worldY : 0,
      horizSpeed: Number.isFinite(rawInput.horizSpeed) ? rawInput.horizSpeed : 0,
    };
    const dt = Math.min(0.05, Math.max(0.001, input.dt));
    const postureProfile = getCharacterPostureProfile(rig.chassisType);

    runtime.idleTimer += dt;
    if (runtime.fireTimer > 0) {
      runtime.fireTimer = Math.max(0, runtime.fireTimer - dt);
    }
    if (runtime.postFireCycleTimer > 0) {
      runtime.postFireCycleTimer = Math.max(0, runtime.postFireCycleTimer - dt);
    }
    if (runtime.switchTimer > 0) {
      runtime.switchTimer = Math.max(0, runtime.switchTimer - dt);
    }
    if ((runtime.landingTimer ?? 0) > 0) {
      runtime.landingTimer = Math.max(0, (runtime.landingTimer ?? 0) - dt);
    }
    if ((runtime.jumpTakeoffTimer ?? 0) > 0) {
      runtime.jumpTakeoffTimer = Math.max(0, (runtime.jumpTakeoffTimer ?? 0) - dt);
    }
    if ((runtime.decelRecoveryTimer ?? 0) > 0) {
      runtime.decelRecoveryTimer = Math.max(0, (runtime.decelRecoveryTimer ?? 0) - dt);
    }

    // Reset single-frame motion & foot-contact event signals
    runtime.footContactEvent = null;
    runtime.justTookOff = false;
    runtime.justLanded = false;
    runtime.landingStrength = 0;

    if (input.isCelebrating) {
      runtime.celebrationTimer = (runtime.celebrationTimer ?? 0) + dt;
    } else {
      runtime.celebrationTimer = 0;
    }

    const isGroundedNow =
      input.isGrounded !== undefined ? input.isGrounded : input.worldY <= 0.22;
    const wasGroundedPrev = runtime.wasGrounded ?? runtime.prevWorldY <= 0.22;
    const vy =
      input.velocityY !== undefined && Number.isFinite(input.velocityY)
        ? input.velocityY
        : (input.worldY - runtime.prevWorldY) / Math.max(0.004, dt);

    // Detect jump takeoff vs touchdown transition
    if (wasGroundedPrev && !isGroundedNow && vy > 0.5 && input.alive) {
      runtime.jumpTakeoffTimer = 0.14;
      runtime.justTookOff = true;
    }
    if (!wasGroundedPrev && isGroundedNow && input.alive) {
      runtime.landingTimer = 0.28;
      runtime.landingImpactSpeed = THREE.MathUtils.clamp(Math.abs(vy), 1.5, 12.0);
      runtime.justLanded = true;
      runtime.landingStrength = runtime.landingImpactSpeed;
    }
    runtime.wasGrounded = isGroundedNow;

    // Detect rapid sprint-to-stop deceleration so the operator absorbs forward momentum naturally
    const prevSpeed = runtime.prevHorizSpeed ?? input.horizSpeed;
    const accel = (input.horizSpeed - prevSpeed) / dt;
    if (
      isGroundedNow &&
      prevSpeed > 5.4 &&
      input.horizSpeed < 3.5 &&
      accel < -10.5 &&
      (runtime.decelRecoveryTimer ?? 0) <= 0.04
    ) {
      runtime.decelRecoveryTimer = 0.24;
    }
    runtime.prevHorizSpeed = input.horizSpeed;

    // Compute local 2D directional movement ratios (moveDirForward in -1..+1, moveDirRight in -1..+1)
    let rawFwd = 1.0;
    let rawRight = 0.0;
    if (input.moveForward !== undefined || input.moveRight !== undefined) {
      rawFwd = input.moveForward ?? 0;
      rawRight = input.moveRight ?? 0;
      const len = Math.hypot(rawFwd, rawRight);
      if (len > 1.001) {
        rawFwd /= len;
        rawRight /= len;
      }
    } else if (
      input.velocityX !== undefined &&
      input.velocityZ !== undefined &&
      input.yaw !== undefined &&
      input.horizSpeed > 0.15
    ) {
      // Forward basis in world XZ for facing yaw: (-sin(yaw), -cos(yaw)), Right: (cos(yaw), -sin(yaw))
      const sinY = Math.sin(input.yaw);
      const cosY = Math.cos(input.yaw);
      const fwdDot = -input.velocityX * sinY - input.velocityZ * cosY;
      const rightDot = input.velocityX * cosY - input.velocityZ * sinY;
      const invSpeed = 1 / Math.max(0.2, Math.hypot(input.velocityX, input.velocityZ));
      rawFwd = THREE.MathUtils.clamp(fwdDot * invSpeed, -1, 1);
      rawRight = THREE.MathUtils.clamp(rightDot * invSpeed, -1, 1);
    }
    runtime.moveDirForward = THREE.MathUtils.damp(
      runtime.moveDirForward ?? 1,
      input.horizSpeed > 0.15 ? rawFwd : 0,
      14,
      dt
    );
    runtime.moveDirRight = THREE.MathUtils.damp(
      runtime.moveDirRight ?? 0,
      input.horizSpeed > 0.15 ? rawRight : 0,
      14,
      dt
    );

    // Compute angular yaw velocity & clamped lateral banking roll for curved runs and sharp U-turns
    let rawYawRate = 0;
    if (input.yawRate !== undefined && Number.isFinite(input.yawRate)) {
      rawYawRate = input.yawRate;
      if (input.yaw !== undefined) runtime.prevYaw = input.yaw;
    } else if (input.yaw !== undefined && Number.isFinite(input.yaw)) {
      if (runtime.prevYaw !== undefined) {
        rawYawRate = normalizeAngleDelta(input.yaw - runtime.prevYaw) / dt;
      }
      runtime.prevYaw = input.yaw;
    }
    runtime.yawVelocity = THREE.MathUtils.damp(
      runtime.yawVelocity ?? 0,
      THREE.MathUtils.clamp(rawYawRate, -10, 10),
      14,
      dt
    );
    const speedBankScale = THREE.MathUtils.clamp(input.horizSpeed / 6.8, 0, 1.25);
    const desiredBankRoll = isGroundedNow
      ? THREE.MathUtils.clamp(
          -(runtime.yawVelocity ?? 0) * speedBankScale * 0.032 * postureProfile.turnBankMultiplier,
          -0.14,
          0.14
        )
      : 0;
    runtime.turnBankRoll = THREE.MathUtils.damp(
      runtime.turnBankRoll ?? 0,
      desiredBankRoll,
      12,
      dt
    );

    const wId = input.weaponId || rig.equippedWeaponId || 'assault_rifle';
    const wDef = WEAPONS[wId] || WEAPONS.assault_rifle;
    const anchors = resolveWeaponGripAnchors(wId, rig.tpWeaponGroup);
    const isPistol =
      anchors.mechanicalProfile === 'pistol' ||
      anchors.mechanicalProfile === 'auto_pistol' ||
      anchors.mechanicalProfile === 'revolver' ||
      anchors.mechanicalProfile === 'medical_pistol';
    const actionFamily = classifyWeaponActionFamily(wId);
    const isShotgun =
      actionFamily === 'pump_action' ||
      anchors.mechanicalProfile === 'pump_shotgun' ||
      anchors.mechanicalProfile === 'tube_shotgun';
    const isLever =
      actionFamily === 'lever_action' ||
      anchors.mechanicalProfile === 'lever_shotgun' ||
      anchors.mechanicalProfile === 'break_shotgun';
    const isBoltSniper =
      actionFamily === 'bolt_action' ||
      anchors.mechanicalProfile === 'bolt_sniper' ||
      anchors.mechanicalProfile === 'medical_sniper';
    const isRevolver =
      actionFamily === 'revolver' ||
      anchors.mechanicalProfile === 'revolver' ||
      anchors.mechanicalProfile === 'rotary_launcher';
    const isRotary =
      actionFamily === 'rotary_minigun' || anchors.mechanicalProfile === 'rotary_minigun';
    const isTopBarHeavy = anchors.supportStyle === 'chainsaw_top_bar';
    const isLauncherBreach =
      (actionFamily === 'launcher_breach' ||
        anchors.mechanicalProfile === 'rocket_launcher' ||
        anchors.mechanicalProfile === 'grenade_launcher') &&
      wId !== 'crossbow';

    if (input.isReloading) {
      runtime.reloadTimer += dt;
    } else {
      runtime.reloadTimer = 0;
    }

    const state = this.resolveState(runtime, input);
    runtime.state = state;

    // Track 3-phase Slide Entry -> Active -> Recovery progression before resolving sub-state
    const prevSlidePhase = runtime.slidePhase ?? 'NONE';
    if (state === 'SLIDE') {
      if (prevSlidePhase === 'NONE' || prevSlidePhase === 'RECOVERY') {
        runtime.slidePhase = 'ENTRY';
        runtime.slidePhaseTimer = 0;
      } else {
        runtime.slidePhaseTimer = (runtime.slidePhaseTimer ?? 0) + dt;
        if (runtime.slidePhaseTimer >= 0.14) {
          runtime.slidePhase = 'ACTIVE';
        }
      }
    } else if (prevSlidePhase === 'ENTRY' || prevSlidePhase === 'ACTIVE') {
      runtime.slidePhase = 'RECOVERY';
      runtime.slidePhaseTimer = 0;
    } else if (prevSlidePhase === 'RECOVERY') {
      runtime.slidePhaseTimer = (runtime.slidePhaseTimer ?? 0) + dt;
      if (runtime.slidePhaseTimer >= 0.24 && (runtime.slideBlend ?? 0) < 0.04) {
        runtime.slidePhase = 'NONE';
        runtime.slidePhaseTimer = 0;
      }
    }

    runtime.locomotionSubState = this.resolveLocomotionSubState(
      runtime,
      input,
      state,
      runtime.moveDirForward ?? 0,
      runtime.moveDirRight ?? 0,
      vy
    );
    // Decoupled Layer 2 Upper-Body Action State (blended independently over Layer 1 lower-body locomotion)
    if (runtime.switchTimer > 0) {
      runtime.upperBodyAction = 'SWITCH';
    } else if (input.isReloading) {
      runtime.upperBodyAction = 'RELOAD';
    } else if (runtime.fireTimer > 0) {
      runtime.upperBodyAction = 'FIRE';
    } else if (input.isAds) {
      runtime.upperBodyAction = 'ADS';
    } else if (input.isCelebrating) {
      runtime.upperBodyAction = 'CELEBRATE';
    } else if (input.isInspecting) {
      runtime.upperBodyAction = 'INSPECT';
    } else {
      runtime.upperBodyAction = 'READY';
    }
    runtime.prevWorldY = input.worldY;

    // 1. DEATH / KNOCKOUT STATE (Layer 3 Full-Body Override)
    if (state === 'DEATH' || state === 'DEAD') {
      if (input.koTimer > 0) {
        rig.root.visible = true;
        const p = Math.max(0.25, 1 - input.koTimer / 0.35);
        rig.bodyGroup.rotation.x = -p * (Math.PI / 2.2);
        rig.bodyGroup.position.y = -p * 0.45;
      } else {
        rig.root.visible = false;
      }
      if (rig.tpMuzzleFlash) rig.tpMuzzleFlash.visible = false;
      return;
    }

    rig.root.visible = true;
    const damp = 1 - Math.exp(-16 * dt);
    const blendDamp = 1 - Math.exp(-12 * dt);

    // 2. LAYER 1 CONTINUOUS STATE-TO-STATE BLEND WEIGHTS WITH VELOCITY HYSTERESIS
    const weightSpeedFactor = 1.0 / Math.max(0.85, Math.min(1.25, anchors.handlingWeight * 0.92));
    const prevTier = runtime.gaitTier ?? 0;
    const moveThreshold = prevTier >= 1 ? 0.28 : 0.42;
    const isMoving = input.horizSpeed > moveThreshold && isGroundedNow && state !== 'SLIDE';

    let targetLocoBlend = 0; // 0 = Idle, 1 = Walk, 2 = Run, 3 = Sprint
    if (isMoving) {
      const sprintThresh = prevTier >= 3 ? 7.1 : 7.8;
      const runThresh = prevTier >= 2 ? 5.1 : 5.8;
      if (state === 'SPRINT' || input.isSprinting || input.horizSpeed > sprintThresh) {
        targetLocoBlend = 3.0;
        runtime.gaitTier = 3;
      } else if (state === 'RUN' || input.isRunning || input.horizSpeed > runThresh) {
        targetLocoBlend = 2.0;
        runtime.gaitTier = 2;
      } else {
        targetLocoBlend = Math.min(1.35, Math.max(0.35, input.horizSpeed / 4.5));
        runtime.gaitTier = 1;
      }
    } else {
      runtime.gaitTier = 0;
    }
    runtime.locomotionBlend = THREE.MathUtils.lerp(
      runtime.locomotionBlend ?? 0,
      targetLocoBlend,
      blendDamp
    );
    runtime.crouchBlend = THREE.MathUtils.lerp(
      runtime.crouchBlend ?? 0,
      input.stance === StanceState.CROUCHING ? 1 : 0,
      blendDamp
    );
    runtime.airBlend = THREE.MathUtils.lerp(
      runtime.airBlend ?? 0,
      state === 'JUMP' || state === 'FALL' ? 1 : 0,
      blendDamp
    );
    // Smooth exponential Entry (16/s) and Recovery (11/s) slide crossfade — NEVER a 1-frame snap!
    const slideEntryDamp = 1 - Math.exp(-16 * dt);
    const slideRecoverDamp = 1 - Math.exp(-11 * dt);
    runtime.slideBlend = THREE.MathUtils.lerp(
      runtime.slideBlend ?? 0,
      state === 'SLIDE' ? 1 : 0,
      state === 'SLIDE' ? slideEntryDamp : slideRecoverDamp
    );

    // Advance stride phase proportional to actual ground speed & direction sign (backward reverses gait phase!)
    const loco = runtime.locomotionBlend;
    const baseStrideMeters =
      loco <= 1
        ? 1.68
        : loco <= 2
          ? THREE.MathUtils.lerp(1.68, 2.28, loco - 1)
          : THREE.MathUtils.lerp(2.28, 2.66, loco - 2);
    const strideLengthMeters = baseStrideMeters * postureProfile.strideLengthScale;
    const gaitDirectionSign = (runtime.moveDirForward ?? 0) < -0.18 ? -1 : 1;

    if (isMoving) {
      const signedCycleDelta =
        ((input.horizSpeed * dt * weightSpeedFactor) / strideLengthMeters) * gaitDirectionSign;
      runtime.locomotionCycle = (((runtime.locomotionCycle ?? 0) + signedCycleDelta) % 1 + 1) % 1;
      runtime.walkPhase += signedCycleDelta * Math.PI * 2;
      runtime.turnInPlacePhase = 0;

      // Phase-locked foot contact markers: emit 'left' on first half-cycle strike (0.25) and 'right' on second (0.75)
      if (input.horizSpeed > 0.65 && input.alive) {
        const shifted = ((runtime.locomotionCycle + 0.75) % 1 + 1) % 1;
        const halfCycleIdx = shifted < 0.5 ? 0 : 1;
        if (runtime.lastStepHalfCycle !== undefined && runtime.lastStepHalfCycle >= 0 && runtime.lastStepHalfCycle !== halfCycleIdx) {
          runtime.footContactEvent = halfCycleIdx === 0 ? 'left' : 'right';
        }
        runtime.lastStepHalfCycle = halfCycleIdx;
      }
    } else {
      runtime.locomotionCycle =
        ((runtime.locomotionCycle ?? 0) + dt / VANGUARD_MOCAP_CLIPS.idle.duration) % 1;
      runtime.walkPhase += dt * 1.4;
      runtime.lastStepHalfCycle = -1;
      if (Math.abs(runtime.yawVelocity ?? 0) > 0.45 && isGroundedNow) {
        runtime.turnInPlacePhase =
          (runtime.turnInPlacePhase ?? 0) +
          dt * Math.min(8.5, Math.max(3.5, Math.abs(runtime.yawVelocity ?? 0) * 2.8));
      } else {
        runtime.turnInPlacePhase = 0;
      }
    }

    const breath = Math.sin(runtime.idleTimer * postureProfile.idleBreathRate);
    const secondaryBreath = Math.cos(runtime.idleTimer * (postureProfile.idleBreathRate * 0.5));
    const s = Math.sin(runtime.walkPhase);
    const c = Math.cos(runtime.walkPhase);

    // Positive pitch in Three.js rotates local -Z upward (+Y), so aimPitch is applied with + sign!
    const rawPitch = input.aimPitch !== undefined ? input.aimPitch : input.pitch || 0;
    const aimPitch = Math.max(-0.85, Math.min(0.85, rawPitch));
    const torsoPitch = aimPitch * 0.35;
    const fireTorsoKick =
      runtime.fireTimer > 0
        ? (runtime.fireTimer / 0.14) * (-0.028 * anchors.handlingWeight)
        : 0;

    // 3. SAMPLE & BLEND 53-BONE MOTION-CAPTURED SKELETON (Vanguard, Kuro-Oni & 53-Bone Articulated Rigs)
    const has53BoneSpine = Boolean(
      rig.hipsBone && rig.spineBone && rig.spine1Bone && rig.spine2Bone && rig.neckBone
    );

    let targetBodyX = 0;
    let targetBodyY = 0;
    let targetBodyScaleY = 1.0;
    let targetBodyRotX = 0;
    let targetBodyRotY = 0;
    let targetBodyRotZ = runtime.turnBankRoll ?? 0;

    if (has53BoneSpine) {
      const idlePhase = (runtime.idleTimer / VANGUARD_MOCAP_CLIPS.idle.duration) % 1;
      const movePhase = runtime.locomotionCycle ?? 0;

      if (loco <= 1.0) {
        sampleMocapClip('idle', idlePhase, _sampleHipsA, _sampleQuatsA);
        sampleMocapClip('walk', movePhase, _sampleHipsB, _sampleQuatsB);
        const w = smootherstep01(loco);
        _blendedHips.lerpVectors(_sampleHipsA, _sampleHipsB, w);
        for (const j of MOCAP_JOINTS) {
          _blendedQuats[j].slerpQuaternions(_sampleQuatsA[j], _sampleQuatsB[j], w);
        }
      } else if (loco <= 2.0) {
        sampleMocapClip('walk', movePhase, _sampleHipsA, _sampleQuatsA);
        sampleMocapClip('run', movePhase, _sampleHipsB, _sampleQuatsB);
        const w = smootherstep01(loco - 1.0);
        _blendedHips.lerpVectors(_sampleHipsA, _sampleHipsB, w);
        for (const j of MOCAP_JOINTS) {
          _blendedQuats[j].slerpQuaternions(_sampleQuatsA[j], _sampleQuatsB[j], w);
        }
      } else {
        // SPRINT OVERDRIVE (loco in 2.0 .. 3.0): Visibly faster, deeper forward lean & amplified stride drive
        sampleMocapClip('run', movePhase, _blendedHips, _blendedQuats);
        const sprintW = smootherstep01(loco - 2.0) * postureProfile.sprintLeanMultiplier;

        // Amplify pelvic vertical bounce & forward lean in Sprint
        _blendedHips.y =
          _blendedHips.y * (1 + sprintW * 0.34 * postureProfile.pelvisBobScale) - sprintW * 0.026;
        _blendedHips.z -= sprintW * 0.032;

        // Progressive forward torso drive across Hips, Spine, Spine1, Spine2
        _eulerTmp.set(0.055 * sprintW, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[0].multiply(_qTmp0);

        _eulerTmp.set(0.095 * sprintW, -s * 0.042 * sprintW, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[1].multiply(_qTmp0);

        _eulerTmp.set(0.145 * sprintW, -s * 0.052 * sprintW, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[2].multiply(_qTmp0);

        _eulerTmp.set(
          0.185 * sprintW,
          -s * 0.062 * sprintW,
          s * 0.034 * sprintW * postureProfile.shoulderRollScale,
          'XYZ'
        );
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[3].multiply(_qTmp0);

        // Counter-pitch neck upward during sprint so head/visor stay leveled toward horizon
        _eulerTmp.set(-0.18 * sprintW, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[4].multiply(_qTmp0);

        // Amplify thigh & knee drive during Sprint
        for (const legJ of [41, 42, 45, 46] as const) {
          _qTmp0.slerpQuaternions(_qIdentity, _blendedQuats[legJ], 0.21 * sprintW);
          _blendedQuats[legJ].multiply(_qTmp0);
        }
      }

      // Apply Character Posture Profile baseline torso poise when moving
      const moveWeight = THREE.MathUtils.clamp(loco, 0, 1);
      if (moveWeight > 0.01) {
        _eulerTmp.set(postureProfile.baseTorsoPitch * moveWeight, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[1].multiply(_qTmp0);
      }

      // 2D DIRECTIONAL BLENDING: Backward Gait Adjustment & Lateral Strafe Hip Abduction / Pelvis-Spine Counter-Twist
      const dirFwd = runtime.moveDirForward ?? 0;
      const dirRight = runtime.moveDirRight ?? 0;
      if (moveWeight > 0.02) {
        // Backward locomotion: slight upright/rear balance & reaching rear step
        if (dirFwd < -0.15) {
          const backW = THREE.MathUtils.clamp((-dirFwd - 0.15) / 0.85, 0, 1) * moveWeight;
          _blendedHips.y -= 0.018 * backW;
          _blendedHips.z += 0.022 * backW;
          _eulerTmp.set(-0.08 * backW, 0, 0, 'XYZ');
          _qTmp0.setFromEuler(_eulerTmp);
          _blendedQuats[1].multiply(_qTmp0);
          _blendedQuats[2].multiply(_qTmp0);

          // Backward toe-reach extension on thighs/calves
          _eulerTmp.set(-0.14 * backW, 0, 0, 'XYZ');
          _qTmp0.setFromEuler(_eulerTmp);
          _blendedQuats[41].multiply(_qTmp0);
          _blendedQuats[45].multiply(_qTmp0);
        }

        // Lateral strafing: hip abduction/adduction step + lower pelvis twist + upper spine counter-rotation
        if (Math.abs(dirRight) > 0.08) {
          const strafeSigned = dirRight * moveWeight;
          const strafeMag = Math.abs(strafeSigned);
          _blendedHips.x += s * 0.022 * strafeSigned;
          _blendedHips.y -= 0.014 * strafeMag;

          // Pelvis twists slightly into the strafe direction while upper spine counter-twists to keep chest/weapon forward
          const pelvisStrafeYaw = -strafeSigned * 0.24 * (dirFwd < -0.15 ? -1 : 1);
          _eulerTmp.set(0, pelvisStrafeYaw, -strafeSigned * 0.04, 'XYZ');
          _qTmp0.setFromEuler(_eulerTmp);
          _blendedQuats[0].multiply(_qTmp0);

          _eulerTmp.set(0, -pelvisStrafeYaw * 0.55, strafeSigned * 0.025, 'XYZ');
          _qTmp0.setFromEuler(_eulerTmp);
          _blendedQuats[1].multiply(_qTmp0);
          _blendedQuats[2].multiply(_qTmp0);
          _blendedQuats[3].multiply(_qTmp0);

          // Alternating lateral hip abduction/adduction (legs stepping side-to-side)
          const lAbductZ = (-0.065 + s * 0.16) * strafeSigned;
          const rAbductZ = (0.065 + s * 0.16) * strafeSigned;
          _eulerTmp.set(0, -strafeSigned * 0.08, lAbductZ, 'XYZ');
          _qTmp0.setFromEuler(_eulerTmp);
          _blendedQuats[41].multiply(_qTmp0);

          _eulerTmp.set(0, -strafeSigned * 0.08, rAbductZ, 'XYZ');
          _qTmp0.setFromEuler(_eulerTmp);
          _blendedQuats[45].multiply(_qTmp0);

          // Keep boots planted flat against lateral roll
          _eulerTmp.set(0, 0, -lAbductZ * 0.75, 'XYZ');
          _qTmp0.setFromEuler(_eulerTmp);
          _blendedQuats[43].multiply(_qTmp0);

          _eulerTmp.set(0, 0, -rAbductZ * 0.75, 'XYZ');
          _qTmp0.setFromEuler(_eulerTmp);
          _blendedQuats[47].multiply(_qTmp0);
        }
      }

      // ANGULAR VELOCITY TURN COUNTER-ROTATION & TURN-IN-PLACE FOOT STEPPING
      const yawVel = runtime.yawVelocity ?? 0;
      if (Math.abs(yawVel) > 0.15 && isGroundedNow) {
        const turnTorsoTwist = THREE.MathUtils.clamp(yawVel * 0.028, -0.14, 0.14);
        _eulerTmp.set(0, -turnTorsoTwist * 0.5, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[0].multiply(_qTmp0);

        _eulerTmp.set(0, turnTorsoTwist * 0.65, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[2].multiply(_qTmp0);
        _blendedQuats[3].multiply(_qTmp0);
      }

      // Stationary Turn-In-Place alternating foot pivot step
      const tipPhase = runtime.turnInPlacePhase ?? 0;
      if (tipPhase > 0 && loco < 0.35 && isGroundedNow) {
        const tipS = Math.sin(tipPhase);
        const lLift = Math.max(0, tipS);
        const rLift = Math.max(0, -tipS);
        const turnSign = Math.sign(yawVel || 1);
        _blendedHips.y += (lLift + rLift) * 0.012 - 0.008;

        _eulerTmp.set(lLift * 0.24, turnSign * lLift * 0.12, -lLift * 0.04, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[41].multiply(_qTmp0);
        _eulerTmp.set(-lLift * 0.42, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[42].multiply(_qTmp0);

        _eulerTmp.set(rLift * 0.24, turnSign * rLift * 0.12, rLift * 0.04, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[45].multiply(_qTmp0);
        _eulerTmp.set(-rLift * 0.42, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[46].multiply(_qTmp0);
      }

      // SPRINT-TO-STOP DECELERATION RECOVERY (Momentum settle when braking from sprint/run)
      if ((runtime.decelRecoveryTimer ?? 0) > 0 && isGroundedNow) {
        const decelP = Math.sin(((runtime.decelRecoveryTimer ?? 0) / 0.24) * Math.PI);
        _blendedHips.y -= decelP * 0.065;
        _blendedHips.z += decelP * 0.035;
        _eulerTmp.set(decelP * 0.09, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[1].multiply(_qTmp0);
        _blendedQuats[2].multiply(_qTmp0);

        // Braking stagger stance in legs
        _eulerTmp.set(decelP * 0.22, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[41].multiply(_qTmp0);
        _eulerTmp.set(-decelP * 0.34, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[42].multiply(_qTmp0);
      }

      // Grounded combat A-stance leg separation, subtle weight shift & multi-harmonic breathing when near IDLE
      const idleWeight = Math.max(0, 1 - loco);
      if (idleWeight > 0.01) {
        const swayAmp = postureProfile.idleSwayAmplitude;
        const weightShift = Math.sin(runtime.idleTimer * 0.92) * idleWeight * swayAmp;
        const microPoise = Math.cos(runtime.idleTimer * 0.64) * idleWeight * swayAmp;

        // Visible vertical breathing rise & subtle lateral weight transfer on pelvis
        _blendedHips.x += weightShift * 0.016;
        _blendedHips.y += (breath * 0.014 + secondaryBreath * 0.005) * idleWeight;

        // Pelvis subtle counter-tilt + operator stance personality yaw (Vanguard squared vs Kuro-Oni bladed)
        _eulerTmp.set(0, weightShift * 0.028 + postureProfile.idleTorsoYawOffset * idleWeight, -weightShift * 0.022, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[0].multiply(_qTmp0);

        // Lower & mid-spine breathing expansion
        _eulerTmp.set(
          (breath * 0.024 + secondaryBreath * 0.008) * idleWeight,
          -weightShift * 0.018,
          weightShift * 0.015,
          'XYZ'
        );
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[1].multiply(_qTmp0);

        _eulerTmp.set(
          (breath * 0.030 + secondaryBreath * 0.010) * idleWeight,
          -weightShift * 0.022,
          0,
          'XYZ'
        );
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[2].multiply(_qTmp0);

        // Upper chest (Spine2) ribcage expansion & tactical poise
        _eulerTmp.set(
          (breath * 0.036 + secondaryBreath * 0.012) * idleWeight,
          microPoise * 0.032 - postureProfile.idleTorsoYawOffset * 0.45 * idleWeight,
          weightShift * 0.012,
          'XYZ'
        );
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[3].multiply(_qTmp0);

        // Grounded balanced tactical stance width on thighs & feet (scaled by character posture profile)
        const stanceW = postureProfile.hipStanceWidth;
        _eulerTmp.set(
          (-0.018 + weightShift * 0.015) * idleWeight,
          0.08 * idleWeight,
          (-stanceW + weightShift * 0.018) * idleWeight,
          'XYZ'
        );
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[41].multiply(_qTmp0);

        _eulerTmp.set(
          (0.022 - weightShift * 0.015) * idleWeight,
          -0.08 * idleWeight,
          (stanceW + weightShift * 0.018) * idleWeight,
          'XYZ'
        );
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[45].multiply(_qTmp0);

        _eulerTmp.set(0.02 * idleWeight, 0, stanceW * 0.86 * idleWeight, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[43].multiply(_qTmp0);

        _eulerTmp.set(-0.02 * idleWeight, 0, -stanceW * 0.86 * idleWeight, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[47].multiply(_qTmp0);
      }

      // Blend CROUCH posture onto 53-bone rig (C2 Quintic smootherstep for seamless hip/knee/ankle entry & exit)
      const crouchW = smootherstep01(runtime.crouchBlend ?? 0);
      if (crouchW > 0.005) {
        const crouchWalkOsc = isMoving ? s * 0.36 : 0;
        _blendedHips.y = THREE.MathUtils.lerp(_blendedHips.y, -0.32 + Math.abs(s) * 0.015, crouchW);
        _blendedHips.z = THREE.MathUtils.lerp(_blendedHips.z, 0.04, crouchW);

        // Forward tactical spine lean in crouch
        _eulerTmp.set(0.08, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[0].slerp(_qTmp0, crouchW * 0.7);

        _eulerTmp.set(0.14, -crouchWalkOsc * 0.12, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[1].slerp(_qTmp0, crouchW * 0.8);

        _eulerTmp.set(0.18, -crouchWalkOsc * 0.15, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[2].slerp(_qTmp0, crouchW * 0.85);

        _eulerTmp.set(0.22, -crouchWalkOsc * 0.18, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[3].slerp(_qTmp0, crouchW * 0.85);

        // Deep hip & knee flexion with flat-planted boots
        const lHipX = 0.62 + crouchWalkOsc;
        const rHipX = 0.62 - crouchWalkOsc;
        const lKneeX = -1.04 - Math.max(0, -c) * (isMoving ? 0.34 : 0);
        const rKneeX = -1.04 - Math.max(0, c) * (isMoving ? 0.34 : 0);
        const lAnkleX = -(lHipX + lKneeX) * 0.82;
        const rAnkleX = -(rHipX + rKneeX) * 0.82;

        _eulerTmp.set(lHipX, 0.08, -0.06, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[41].slerp(_qTmp0, crouchW);

        _eulerTmp.set(lHipX + lKneeX, 0.06, -0.04, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[42].slerp(_qTmp0, crouchW);

        _eulerTmp.set(lHipX + lKneeX + lAnkleX, 0.08, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[43].slerp(_qTmp0, crouchW);

        _eulerTmp.set(rHipX, -0.08, 0.06, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[45].slerp(_qTmp0, crouchW);

        _eulerTmp.set(rHipX + rKneeX, -0.06, 0.04, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[46].slerp(_qTmp0, crouchW);

        _eulerTmp.set(rHipX + rKneeX + rAnkleX, -0.08, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[47].slerp(_qTmp0, crouchW);
      }

      // Blend 4-STAGE ATHLETIC JUMP (Takeoff -> Airborne Rise -> Airborne Fall Brace) onto 53-bone rig
      const airW = smootherstep01(runtime.airBlend ?? 0);
      if (airW > 0.005) {
        const takeoffW = THREE.MathUtils.clamp((runtime.jumpTakeoffTimer ?? 0) / 0.14, 0, 1);
        // fallFactor: 0 during strong upward rise (vy >= 2.2), 1 during downward descent (vy <= -2.2)
        const fallFactor = THREE.MathUtils.clamp((1.8 - vy) / 4.2, 0, 1);

        _blendedHips.y = THREE.MathUtils.lerp(
          _blendedHips.y,
          THREE.MathUtils.lerp(0.055, 0.015, fallFactor),
          airW
        );
        const airTorsoPitch = THREE.MathUtils.lerp(0.11, -0.05, fallFactor) + takeoffW * 0.08;
        _eulerTmp.set(airTorsoPitch, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[2].slerp(_qTmp0, airW * 0.82);
        _blendedQuats[3].slerp(_qTmp0, airW * 0.82);

        // Stage 1 (Takeoff) pushes off ankles/knees; Stage 2 (Rise) tucks lead knee; Stage 3 (Fall) extends legs to brace for ground
        const lHipAir = THREE.MathUtils.lerp(0.62, 0.28, fallFactor) * (1 - takeoffW * 0.45);
        const lKneeAir = THREE.MathUtils.lerp(-0.92, -0.44, fallFactor) * (1 - takeoffW * 0.55);
        const lFootAir =
          takeoffW > 0.1 ? 0.34 * takeoffW : THREE.MathUtils.lerp(-0.26, 0.16, fallFactor);

        const rHipAir = THREE.MathUtils.lerp(-0.22, 0.14, fallFactor) * (1 - takeoffW * 0.45);
        const rKneeAir = THREE.MathUtils.lerp(-0.58, -0.32, fallFactor) * (1 - takeoffW * 0.55);
        const rFootAir =
          takeoffW > 0.1 ? 0.34 * takeoffW : THREE.MathUtils.lerp(-0.34, 0.18, fallFactor);

        _eulerTmp.set(lHipAir, 0.05, -0.05, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[41].slerp(_qTmp0, airW);

        _eulerTmp.set(lHipAir + lKneeAir, 0.05, -0.04, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[42].slerp(_qTmp0, airW);

        _eulerTmp.set(lFootAir, 0.05, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[43].slerp(_qTmp0, airW);

        _eulerTmp.set(rHipAir, -0.05, 0.05, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[45].slerp(_qTmp0, airW);

        _eulerTmp.set(rHipAir + rKneeAir, -0.05, 0.04, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[46].slerp(_qTmp0, airW);

        _eulerTmp.set(rFootAir, -0.05, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[47].slerp(_qTmp0, airW);
      }

      // Stage 4: Blend LANDING shock-absorption compression wave (scaled by impact speed & operator personality)
      if ((runtime.landingTimer ?? 0) > 0) {
        const impactScale =
          THREE.MathUtils.clamp((runtime.landingImpactSpeed ?? 5.5) / 6.5, 0.45, 1.25) *
          postureProfile.landingAbsorptionScale;
        const landWave = Math.sin(((runtime.landingTimer ?? 0) / 0.28) * Math.PI) * impactScale;
        _blendedHips.y -= landWave * 0.145;
        _eulerTmp.set(landWave * 0.135, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[1].multiply(_qTmp0);
        _blendedQuats[2].multiply(_qTmp0);

        _eulerTmp.set(landWave * 0.30, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[41].multiply(_qTmp0);
        _blendedQuats[45].multiply(_qTmp0);

        _eulerTmp.set(-landWave * 0.50, 0, 0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[42].multiply(_qTmp0);
        _blendedQuats[46].multiply(_qTmp0);
      }

      // Stage 5 (Layer 3 Full-Body Coordinated Transition): ANATOMICAL TACTICAL SLIDE
      // ROOT-CAUSE FIX: Never sink bodyGroup below y=0 and never squash bodyGroup.scale.y!
      // Instead, lower hipsBone anatomically to ~0.46m above floor, pitch pelvis subtly back,
      // counter-pitch spine upright so torso/head/weapon stay 100% above ground & combat-ready,
      // extend lead left leg forward with heel skimming floor (+0.03m), and fold trail right leg
      // laterally with knee/shin/boot cleanly above y=0.
      const slideW = smootherstep01(runtime.slideBlend ?? 0);
      if (slideW > 0.005) {
        // Keep root anchored firmly on ground plane with natural 1:1 proportions
        targetBodyY = 0;
        targetBodyScaleY = 1.0;
        targetBodyRotX = THREE.MathUtils.lerp(targetBodyRotX, 0.0, slideW);
        targetBodyRotY = THREE.MathUtils.lerp(targetBodyRotY, 0.06, slideW);
        targetBodyRotZ = THREE.MathUtils.lerp(targetBodyRotZ, -0.04, slideW);

        // Smooth hip drop from standing ~1.06m to grounded tactical slide ~0.46m above ground
        _blendedHips.y = THREE.MathUtils.lerp(_blendedHips.y, -0.60, slideW);
        _blendedHips.z = THREE.MathUtils.lerp(_blendedHips.z, 0.08, slideW);
        _blendedHips.x = THREE.MathUtils.lerp(_blendedHips.x, 0.025, slideW);

        // Pelvis reclines slightly (-17 deg) and opens diagonally onto trail hip
        _eulerTmp.set(-0.30, 0.22, -0.14, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[0].slerp(_qTmp0, slideW);

        // Spine chain counter-pitches forward cleanly so upper chest & head remain upright and facing target
        _eulerTmp.set(-0.14, 0.14, -0.09, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[1].slerp(_qTmp0, slideW);

        _eulerTmp.set(-0.02, 0.08, -0.05, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[2].slerp(_qTmp0, slideW);

        _eulerTmp.set(0.06, 0.04, -0.02, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[3].slerp(_qTmp0, slideW);

        _eulerTmp.set(0.04, 0.0, 0.0, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[4].slerp(_qTmp0, slideW);

        // Extended lead left leg (+X rotates forward toward -Z; heel skims flush at y ~ +0.03m)
        _eulerTmp.set(1.34, 0.10, -0.08, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[41].slerp(_qTmp0, slideW);

        _eulerTmp.set(1.18, 0.08, -0.06, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[42].slerp(_qTmp0, slideW);

        _eulerTmp.set(0.88, 0.06, -0.04, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[43].slerp(_qTmp0, slideW);

        // Tucked trail right leg (abducted laterally + folded cleanly rearward; knee ~0.21m, boot ~0.17m)
        _eulerTmp.set(0.82, -0.35, 0.85, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[45].slerp(_qTmp0, slideW);

        _eulerTmp.set(-1.46, -0.22, 0.44, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[46].slerp(_qTmp0, slideW);

        _eulerTmp.set(-1.28, -0.18, 0.25, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        _blendedQuats[47].slerp(_qTmp0, slideW);
      }

      // Propagate world-in-bodyGroup quaternions & exact bone positions along the 53-bone hierarchy
      _pHips.copy(_restHips).add(_blendedHips);
      rig.hipsBone!.position.copy(_pHips);
      rig.hipsBone!.quaternion.copy(_blendedQuats[0]);

      // Spine (1) local to Hips (0)
      _qTmp0.copy(_blendedQuats[0]).invert().multiply(_blendedQuats[1]);
      rig.spineBone!.quaternion.copy(_qTmp0);
      _vScratch.copy(_offSpineFromHips).applyQuaternion(_blendedQuats[0]);
      _pSpine.copy(_pHips).add(_vScratch);

      // Spine1 (2) local to Spine (1)
      _qTmp0.copy(_blendedQuats[1]).invert().multiply(_blendedQuats[2]);
      rig.spine1Bone!.quaternion.copy(_qTmp0);
      _vScratch.copy(_offSpine1FromSpine).applyQuaternion(_blendedQuats[1]);
      _pSpine1.copy(_pSpine).add(_vScratch);

      // Spine2 (3) local to Spine1 (2)
      _qTmp0.copy(_blendedQuats[2]).invert().multiply(_blendedQuats[3]);
      rig.spine2Bone!.quaternion.copy(_qTmp0);
      _vScratch.copy(_offSpine2FromSpine1).applyQuaternion(_blendedQuats[2]);
      _pSpine2.copy(_pSpine1).add(_vScratch);

      // Neck (4) local to Spine2 (3)
      _qTmp0.copy(_blendedQuats[3]).invert().multiply(_blendedQuats[4]);
      rig.neckBone!.quaternion.copy(_qTmp0);
      _vScratch.copy(_offNeckFromSpine2).applyQuaternion(_blendedQuats[3]);
      _pNeck.copy(_pSpine2).add(_vScratch);

      // HeadGroup position locked to Neck (4)
      _vScratch.copy(_offHeadFromNeck).applyQuaternion(_blendedQuats[4]);
      _pHead.copy(_pNeck).add(_vScratch);
      rig.headGroup.position.copy(_pHead);

      // Left & Right Clavicles (local to Spine2) + Shoulder joint tracking with smooth slerp follow-through
      if (rig.leftClavicleBone && rig.rightClavicleBone) {
        const clavBreath = (breath * 0.032 + secondaryBreath * 0.012) * (isMoving ? 0.55 : 1.0);
        const clavPump = isMoving
          ? s * 0.038 * Math.min(1, loco * 0.5) * postureProfile.shoulderRollScale
          : Math.sin(runtime.idleTimer * 0.92) * 0.014;
        const recoilLift = runtime.fireTimer > 0 ? (runtime.fireTimer / 0.14) * 0.045 : 0;
        const adsHunch = input.isAds ? 0.035 : 0;
        const clavAlpha = 1 - Math.exp(-16 * dt);

        _eulerTmp.set(clavPump + adsHunch * 0.5, -clavPump * 0.6, clavBreath + recoilLift * 0.6, 'XYZ');
        _qTmp1.setFromEuler(_eulerTmp);
        rig.leftClavicleBone.quaternion.slerp(_qTmp1, clavAlpha);
        _qTmp0.copy(_blendedQuats[3]).multiply(rig.leftClavicleBone.quaternion);
        _vScratch.copy(_offLeftClavFromSpine2).applyQuaternion(_blendedQuats[3]);
        _pLeftClav.copy(_pSpine2).add(_vScratch);
        _vScratch.copy(_offLeftArmFromClav).applyQuaternion(_qTmp0);
        _pLeftArm.copy(_pLeftClav).add(_vScratch);
        rig.leftArm.position.copy(_pLeftArm);

        _eulerTmp.set(-clavPump + adsHunch, -clavPump * 0.6, -clavBreath - recoilLift, 'XYZ');
        _qTmp0.setFromEuler(_eulerTmp);
        rig.rightClavicleBone.quaternion.slerp(_qTmp0, clavAlpha);
        _qTmp1.copy(_blendedQuats[3]).multiply(rig.rightClavicleBone.quaternion);
        _vScratch.copy(_offRightClavFromSpine2).applyQuaternion(_blendedQuats[3]);
        _pRightClav.copy(_pSpine2).add(_vScratch);
        _vScratch.copy(_offRightArmFromClav).applyQuaternion(_qTmp1);
        _pRightArm.copy(_pRightClav).add(_vScratch);
        rig.rightArm.position.copy(_pRightArm);
      }

      // Left Leg chain (41 -> 42 -> 43 -> 44) locked to animated Hips (0)
      _vScratch.copy(_offLeftLegFromHips).applyQuaternion(_blendedQuats[0]);
      _pLeftLeg.copy(_pHips).add(_vScratch);
      rig.leftLeg.position.copy(_pLeftLeg);
      rig.leftLeg.quaternion.copy(_blendedQuats[41]);

      _qTmp0.copy(_blendedQuats[41]).invert().multiply(_blendedQuats[42]);
      rig.leftLowerLeg.quaternion.copy(_qTmp0);

      if (rig.leftFoot) {
        _qTmp0.copy(_blendedQuats[42]).invert().multiply(_blendedQuats[43]);
        rig.leftFoot.quaternion.copy(_qTmp0);
      }
      if (rig.leftToeBone) {
        _qTmp0.copy(_blendedQuats[43]).invert().multiply(_blendedQuats[44]);
        rig.leftToeBone.quaternion.copy(_qTmp0);
      }

      // Right Leg chain (45 -> 46 -> 47 -> 48) locked to animated Hips (0)
      _vScratch.copy(_offRightLegFromHips).applyQuaternion(_blendedQuats[0]);
      _pRightLeg.copy(_pHips).add(_vScratch);
      rig.rightLeg.position.copy(_pRightLeg);
      rig.rightLeg.quaternion.copy(_blendedQuats[45]);

      _qTmp0.copy(_blendedQuats[45]).invert().multiply(_blendedQuats[46]);
      rig.rightLowerLeg.quaternion.copy(_qTmp0);

      if (rig.rightFoot) {
        _qTmp0.copy(_blendedQuats[46]).invert().multiply(_blendedQuats[47]);
        rig.rightFoot.quaternion.copy(_qTmp0);
      }
      if (rig.rightToeBone) {
        _qTmp0.copy(_blendedQuats[47]).invert().multiply(_blendedQuats[48]);
        rig.rightToeBone.quaternion.copy(_qTmp0);
      }

      // Dynamic Articulated Accessory Bone Solver (bones 53..56 — Cyber-Ronin Kusazuri waist/thigh tassets)
      // Computes outward tasset swing directly from live thigh orientation, crouch, jump, and slide weights
      // so hanging samurai armor plates flare naturally around moving legs with ZERO thigh clipping!
      if (
        rig.tassetFrontBone &&
        rig.tassetLeftBone &&
        rig.tassetRightBone &&
        rig.tassetBackBone
      ) {
        // Compute local thigh pitch relative to pelvis (hipsBone)
        _qTmp0.copy(_blendedQuats[0]).invert().multiply(_blendedQuats[41]);
        _eulerTmp.setFromQuaternion(_qTmp0, 'XYZ');
        const lThighPitch = _eulerTmp.x;

        _qTmp1.copy(_blendedQuats[0]).invert().multiply(_blendedQuats[45]);
        _eulerTmp.setFromQuaternion(_qTmp1, 'XYZ');
        const rThighPitch = _eulerTmp.x;

        const maxFwdLift = Math.max(0, lThighPitch, rThighPitch);
        const maxBackLift = Math.max(0, -lThighPitch, -rThighPitch);
        const crouchAmt = runtime.crouchBlend ?? 0;
        const airAmt = runtime.airBlend ?? 0;
        const slideAmt = runtime.slideBlend ?? 0;

        // Front Kusazuri lifts forward (+X) cleanly above raised thighs, crouches & slides
        const targetFrontX = THREE.MathUtils.clamp(
          0.04 + maxFwdLift * 0.82 + crouchAmt * 0.40 + slideAmt * 0.82 + airAmt * 0.24,
          0.02,
          1.28
        );
        // Left & Right Kusazuri flare outward (-Z left, +Z right) and follow thigh swing
        const targetLeftZ = -THREE.MathUtils.clamp(
          0.06 + Math.max(0, lThighPitch) * 0.36 + crouchAmt * 0.26 + slideAmt * 0.48 + airAmt * 0.18,
          0.04,
          0.78
        );
        const targetLeftX = THREE.MathUtils.clamp(lThighPitch * 0.42 + slideAmt * 0.28, -0.45, 0.85);

        const targetRightZ = THREE.MathUtils.clamp(
          0.06 + Math.max(0, rThighPitch) * 0.36 + crouchAmt * 0.26 + slideAmt * 0.68 + airAmt * 0.18,
          0.04,
          0.95
        );
        const targetRightX = THREE.MathUtils.clamp(rThighPitch * 0.42 + slideAmt * 0.18, -0.45, 0.85);

        // Back Kusazuri flares rearward (-X) behind trailing legs & stride kicks
        const targetBackX = -THREE.MathUtils.clamp(
          0.04 + maxBackLift * 0.74 + crouchAmt * 0.22 + slideAmt * 0.34 + airAmt * 0.16,
          0.02,
          0.88
        );

        rig.tassetFrontBone.rotation.x = THREE.MathUtils.damp(
          rig.tassetFrontBone.rotation.x,
          targetFrontX,
          16,
          dt
        );
        rig.tassetLeftBone.rotation.z = THREE.MathUtils.damp(
          rig.tassetLeftBone.rotation.z,
          targetLeftZ,
          16,
          dt
        );
        rig.tassetLeftBone.rotation.x = THREE.MathUtils.damp(
          rig.tassetLeftBone.rotation.x,
          targetLeftX,
          16,
          dt
        );
        rig.tassetRightBone.rotation.z = THREE.MathUtils.damp(
          rig.tassetRightBone.rotation.z,
          targetRightZ,
          16,
          dt
        );
        rig.tassetRightBone.rotation.x = THREE.MathUtils.damp(
          rig.tassetRightBone.rotation.x,
          targetRightX,
          16,
          dt
        );
        rig.tassetBackBone.rotation.x = THREE.MathUtils.damp(
          rig.tassetBackBone.rotation.x,
          targetBackX,
          16,
          dt
        );
      }
    } else {
      // Fallback for legacy rigs without 53-bone spine hierarchy
      let leftHipX = 0;
      let rightHipX = 0;
      let leftHipZ = -0.025;
      let rightHipZ = 0.025;
      let leftKneeX = 0.08;
      let rightKneeX = 0.08;
      let leftFootX = 0;
      let rightFootX = 0;
      let leftFootY = 0;
      let rightFootY = 0;

      if (state === 'SLIDE') {
        // Never squash character scale during slide; lower pelvis smoothly while extending lead leg & folding trail leg
        targetBodyY = -0.34;
        targetBodyScaleY = 1.0;
        targetBodyRotX = -0.32;
        targetBodyRotY = 0.14;
        targetBodyRotZ = -0.06;
        leftHipX = 0.88;
        leftHipZ = -0.08;
        leftKneeX = 0.14;
        leftFootX = -0.28;
        rightHipX = -0.34;
        rightHipZ = 0.12;
        rightKneeX = 1.08;
        rightFootX = -0.42;
      } else if (state === 'JUMP' || state === 'FALL') {
        targetBodyY = 0.04;
        targetBodyRotX = state === 'JUMP' ? 0.09 : -0.07;
        leftHipX = 0.52;
        leftHipZ = -0.05;
        leftKneeX = 0.76;
        leftFootX = 0.28;
        rightHipX = -0.24;
        rightHipZ = 0.05;
        rightKneeX = 0.58;
        rightFootX = 0.34;
      } else if (input.stance === StanceState.CROUCHING) {
        targetBodyY = -0.26;
        targetBodyScaleY = 1.0;
        targetBodyRotX = 0.16;
        const crouchWalkAmp = Math.min(0.44, input.horizSpeed * 0.085);
        const harmonic2 = Math.sin(runtime.walkPhase * 2 - 0.4) * 0.08;
        targetBodyX = -c * (input.horizSpeed > 0.35 ? 0.014 : 0);
        targetBodyRotY = -s * (input.horizSpeed > 0.35 ? 0.035 : 0.05);
        leftHipX = 0.56 + s * crouchWalkAmp + harmonic2;
        rightHipX = 0.56 - s * crouchWalkAmp - harmonic2;
        leftHipZ = -0.055;
        rightHipZ = 0.055;
        leftKneeX = 0.94 + Math.max(0, -c) * 0.38;
        rightKneeX = 0.94 + Math.max(0, c) * 0.38;
        leftFootX = -(leftHipX - leftKneeX + targetBodyRotX) * 0.65;
        rightFootX = -(rightHipX - rightKneeX + targetBodyRotX) * 0.65;
      } else if (isMoving) {
        const isRun = state === 'SPRINT' || state === 'RUN' || input.horizSpeed > 7.5;
        const swingAmp = isRun ? 0.86 : Math.min(0.62, input.horizSpeed * 0.1);
        const kneeAmp = isRun ? 1.04 : 0.68;
        const harmonic2 = Math.sin(runtime.walkPhase * 2 - 0.45) * (isRun ? 0.14 : 0.08);
        targetBodyX = -c * (isRun ? 0.022 : 0.012);
        targetBodyY = Math.abs(s) * (isRun ? 0.058 : 0.034) - (isRun ? 0.018 : 0.006);
        targetBodyRotX = (isRun ? 0.17 : 0.075) + (anchors.handlingWeight - 1.0) * 0.06;
        targetBodyRotY = -s * (isRun ? 0.055 : 0.028);
        targetBodyRotZ = s * (isRun ? 0.038 : 0.02) + (runtime.turnBankRoll ?? 0);
        leftHipX = s * swingAmp + harmonic2;
        rightHipX = -s * swingAmp - harmonic2;
        leftHipZ = -0.03 - Math.max(0, -c) * 0.025;
        rightHipZ = 0.03 + Math.max(0, c) * 0.025;
        leftKneeX = 0.08 + Math.pow(Math.max(0, -c), 1.2) * kneeAmp + Math.max(0, s) * 0.12;
        rightKneeX = 0.08 + Math.pow(Math.max(0, c), 1.2) * kneeAmp + Math.max(0, -s) * 0.12;
        leftFootX = THREE.MathUtils.clamp(-(leftHipX - leftKneeX * 0.65) * 0.55, -0.42, 0.48);
        rightFootX = THREE.MathUtils.clamp(-(rightHipX - rightKneeX * 0.65) * 0.55, -0.42, 0.48);
      } else {
        targetBodyX = secondaryBreath * 0.003;
        targetBodyY = breath * 0.007;
        targetBodyRotX = 0.016 + breath * 0.004 + (anchors.handlingWeight - 1.0) * 0.022;
        leftHipX = -0.02;
        rightHipX = 0.024;
        leftHipZ = -0.082;
        rightHipZ = 0.082;
        leftKneeX = 0.052;
        rightKneeX = 0.062;
        leftFootX = -0.032;
        rightFootX = -0.038;
        leftFootY = 0.16;
        rightFootY = -0.16;
      }

      rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, leftHipX, damp);
      rig.leftLeg.rotation.z = THREE.MathUtils.lerp(rig.leftLeg.rotation.z, leftHipZ, damp);
      rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, rightHipX, damp);
      rig.rightLeg.rotation.z = THREE.MathUtils.lerp(rig.rightLeg.rotation.z, rightHipZ, damp);
      rig.leftLowerLeg.rotation.x = THREE.MathUtils.lerp(
        rig.leftLowerLeg.rotation.x,
        -leftKneeX,
        damp
      );
      rig.rightLowerLeg.rotation.x = THREE.MathUtils.lerp(
        rig.rightLowerLeg.rotation.x,
        -rightKneeX,
        damp
      );
      if (rig.leftFoot) {
        rig.leftFoot.rotation.x = THREE.MathUtils.lerp(rig.leftFoot.rotation.x, leftFootX, damp);
        rig.leftFoot.rotation.y = THREE.MathUtils.lerp(rig.leftFoot.rotation.y, leftFootY, damp);
        rig.leftFoot.rotation.z = THREE.MathUtils.lerp(
          rig.leftFoot.rotation.z,
          -leftHipZ * 0.88,
          damp
        );
      }
      if (rig.rightFoot) {
        rig.rightFoot.rotation.x = THREE.MathUtils.lerp(rig.rightFoot.rotation.x, rightFootX, damp);
        rig.rightFoot.rotation.y = THREE.MathUtils.lerp(rig.rightFoot.rotation.y, rightFootY, damp);
        rig.rightFoot.rotation.z = THREE.MathUtils.lerp(
          rig.rightFoot.rotation.z,
          -rightHipZ * 0.88,
          damp
        );
      }
    }

    rig.bodyGroup.position.x = THREE.MathUtils.lerp(rig.bodyGroup.position.x, targetBodyX, damp);
    rig.bodyGroup.position.y = THREE.MathUtils.lerp(rig.bodyGroup.position.y, targetBodyY, damp);
    rig.bodyGroup.scale.y = THREE.MathUtils.lerp(rig.bodyGroup.scale.y, targetBodyScaleY, damp);
    rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(
      rig.bodyGroup.rotation.x,
      targetBodyRotX + torsoPitch + fireTorsoKick,
      damp
    );
    rig.bodyGroup.rotation.y = THREE.MathUtils.lerp(rig.bodyGroup.rotation.y, targetBodyRotY, damp);
    rig.bodyGroup.rotation.z = THREE.MathUtils.lerp(rig.bodyGroup.rotation.z, targetBodyRotZ, damp);

    // 4. HEAD & UPPER-BODY COMBAT RIG (Weapon Mount + Analytical 2-Bone Arm IK + Weapon Sub-Parts)
    const isAcrossChestIdle =
      Boolean(input.lobbyShowcasePose) &&
      state === 'IDLE' &&
      !isPistol &&
      !isTopBarHeavy &&
      !input.isAds &&
      runtime.fireTimer <= 0;

    const tpGripProfile = getThirdPersonWeaponGripProfile(wId, anchors.supportStyle);
    const shPos = tpGripProfile.showcaseHoldPosOffset;
    const shRot = tpGripProfile.showcaseHoldRotOffset;

    // Follow chest vertical/forward displacement on 53/57-bone skeleton (full slide range down to -0.68m!)
    const chestDeltaY = has53BoneSpine
      ? THREE.MathUtils.clamp(_pSpine2.y - VANGUARD_BONE_WORLD_REST.spine2Bone[1], -0.68, 0.10)
      : input.stance === StanceState.CROUCHING
        ? -0.205
        : 0;
    const chestDeltaX = has53BoneSpine
      ? THREE.MathUtils.clamp(_pSpine2.x - VANGUARD_BONE_WORLD_REST.spine2Bone[0], -0.08, 0.08) * 0.65
      : 0;
    const chestDeltaZ = has53BoneSpine
      ? THREE.MathUtils.clamp(_pSpine2.z - VANGUARD_BONE_WORLD_REST.spine2Bone[2], -0.14, 0.14) * 0.65
      : 0;

    // Bring showcase rifle slightly closer and naturally angled across the chest so BOTH arms operate
    // comfortably inside 72%–90% anatomical reach with realistic ~40°–65° elbow bends and zero arm max-out!
    let targetGunPosX =
      (isPistol
        ? 0.052
        : isTopBarHeavy
          ? 0.118
          : isAcrossChestIdle
            ? (isBoltSniper || isShotgun ? 0.036 : 0.022) + shPos[0]
            : 0.082) + chestDeltaX;
    let targetGunPosY =
      (isAcrossChestIdle ? 1.158 + shPos[1] : 1.192) +
      chestDeltaY -
      (isTopBarHeavy ? 0.14 : 0);
    // Keep across-chest lobby weapon clearly forward of Vanguard/Kuro-Oni pectoral armor (chest front sits around z=-0.18)
    let targetGunPosZ =
      (isPistol
        ? -0.43
        : isTopBarHeavy
          ? -0.34
          : isAcrossChestIdle
            ? (isBoltSniper || isShotgun ? -0.278 : -0.258) + shPos[2]
            : -0.305) + chestDeltaZ;

    // Subtract torsoPitch from gunProp.rotation.x so total world pitch of gunProp (torsoPitch + targetGunRotX) equals aimPitch!
    const idleScanYaw = Math.sin(runtime.idleTimer * 0.72) * 0.052 + Math.cos(runtime.idleTimer * 1.32) * 0.018;
    const idleScanPitch = Math.sin(runtime.idleTimer * 0.50) * 0.018;
    let targetGunRotX = isAcrossChestIdle
      ? -0.10 + shRot[0] + breath * 0.024 + secondaryBreath * 0.008
      : aimPitch - torsoPitch + (state === 'IDLE' ? breath * 0.022 : 0);
    let targetGunRotY = isAcrossChestIdle
      ? 0.36 + shRot[1] + postureProfile.weaponReadyYawOffset + Math.sin(runtime.idleTimer * 0.72) * 0.020
      : -targetBodyRotY + (state === 'IDLE' ? secondaryBreath * 0.018 : 0);
    let targetGunRotZ = isAcrossChestIdle
      ? 0.06 + shRot[2] + postureProfile.weaponReadyCantOffset + secondaryBreath * 0.014
      : state === 'IDLE'
      ? secondaryBreath * 0.014
      : 0;

    let headRotX =
      (aimPitch - torsoPitch) * 0.85 +
      breath * 0.022 +
      (state === 'IDLE' ? idleScanPitch - (isAcrossChestIdle ? 0.025 : 0) : 0);
    let headRotY =
      -targetBodyRotY * 0.85 +
      (state === 'IDLE' ? idleScanYaw + (isAcrossChestIdle ? 0.09 : 0) : secondaryBreath * 0.022);
    let headRotZ =
      -targetBodyRotZ * 0.5 +
      (state === 'IDLE' ? Math.sin(runtime.idleTimer * 0.88) * 0.018 : 0);

    // Reset weapon sub-part offsets before applying state overrides
    if (rig.tpMagazineMesh && rig.tpBaseMagPos) {
      rig.tpMagazineMesh.position.copy(rig.tpBaseMagPos);
      rig.tpMagazineMesh.rotation.set(0, 0, 0);
      rig.tpMagazineMesh.visible = true;
    }
    if (rig.tpBoltOrPumpMesh && rig.tpBaseBoltPos) {
      rig.tpBoltOrPumpMesh.position.copy(rig.tpBaseBoltPos);
      rig.tpBoltOrPumpMesh.rotation.set(0, 0, 0);
    }

    if (isRotary && runtime.fireTimer > 0 && rig.tpWeaponGroup) {
      const barrelAsm = rig.tpWeaponGroup.getObjectByName('BARREL_ASSEMBLY');
      if (barrelAsm) {
        barrelAsm.rotation.z += dt * 32;
      }
    }

    // Optional IK hand target overrides during reload / post-fire bolt or pump cycling
    let overrideLeftHandTarget: THREE.Vector3 | null = null;
    let overrideRightHandTarget: THREE.Vector3 | null = null;
    const tpScale = rig.tpWeaponGroup?.scale.x ?? 1.18;

    if (state === 'SWITCH') {
      const p = runtime.switchTimer / 0.42;
      targetGunPosY -= p * 0.34;
      targetGunRotX -= p * 0.65;
      targetGunRotZ += p * 0.38;
    } else if (state === 'RELOAD') {
      const rDuration = Math.max(1.1, wDef.reloadDurationSec || 2.0);
      const rPhase =
        typeof runtime.reloadProgress === 'number' && runtime.reloadProgress > 0
          ? Math.max(0, Math.min(0.999, runtime.reloadProgress))
          : (runtime.reloadTimer % rDuration) / rDuration;

      targetGunPosX = 0.06 + chestDeltaX;
      targetGunPosY = 1.2 + chestDeltaY - (isTopBarHeavy ? 0.14 : 0);
      targetGunPosZ = -0.28 + chestDeltaZ;
      targetGunRotX = (aimPitch - torsoPitch) * 0.4 + 0.18;
      targetGunRotY = 0.24;
      targetGunRotZ = 0.32;
      headRotX -= 0.16;
      headRotY = -0.12;

      _targetGunPos.set(targetGunPosX, targetGunPosY, targetGunPosZ);
      _targetGunEuler.set(targetGunRotX, targetGunRotY, targetGunRotZ, 'XYZ');

      if (isShotgun || isLever) {
        const shellPulse = Math.sin(rPhase * Math.PI * 4);
        if (rPhase <= 0.76) {
          transformPointFromGunToBodySpace(
            anchors.magazineAnchorPos,
            _targetGunPos,
            _targetGunEuler,
            tpScale,
            _magBodyPos
          );
          _magBodyPos.y -= Math.abs(shellPulse) * 0.08;
          overrideLeftHandTarget = _magBodyPos;
        } else if (rig.tpBoltOrPumpMesh && rig.tpBaseBoltPos) {
          const rack = Math.sin(((rPhase - 0.76) / 0.24) * Math.PI);
          rig.tpBoltOrPumpMesh.position.z = rig.tpBaseBoltPos.z + rack * 0.075;
          transformPointFromGunToBodySpace(
            rig.tpBoltOrPumpMesh.position,
            _targetGunPos,
            _targetGunEuler,
            tpScale,
            _boltBodyPos
          );
          overrideLeftHandTarget = _boltBodyPos;
        }
      } else if (isRevolver) {
        const swing = rPhase < 0.2 ? rPhase / 0.2 : rPhase > 0.8 ? (1 - rPhase) / 0.2 : 1;
        if (rig.tpMagazineMesh && rig.tpBaseMagPos) {
          rig.tpMagazineMesh.position.x = rig.tpBaseMagPos.x - swing * 0.04;
          rig.tpMagazineMesh.rotation.z = swing * 0.72;
          transformPointFromGunToBodySpace(
            rig.tpMagazineMesh.position,
            _targetGunPos,
            _targetGunEuler,
            tpScale,
            _magBodyPos
          );
          _magBodyPos.y -= Math.sin(rPhase * Math.PI * 2) * 0.05;
          overrideLeftHandTarget = _magBodyPos;
        }
      } else if (isLauncherBreach) {
        const insertWave = rPhase < 0.78 ? Math.sin((rPhase / 0.78) * Math.PI) : 0;
        if (rig.tpMagazineMesh && rig.tpBaseMagPos) {
          if (wId === 'rgs50') {
            rig.tpMagazineMesh.position.z = rig.tpBaseMagPos.z - (1 - rPhase) * 0.22;
          } else {
            rig.tpMagazineMesh.position.y = rig.tpBaseMagPos.y - insertWave * 0.11;
          }
          transformPointFromGunToBodySpace(
            rig.tpMagazineMesh.position,
            _targetGunPos,
            _targetGunEuler,
            tpScale,
            _magBodyPos
          );
          overrideLeftHandTarget = _magBodyPos;
        }
      } else if (rPhase < 0.74) {
        const dropOrInsert =
          rPhase < 0.38 ? rPhase / 0.38 : 1 - (rPhase - 0.38) / 0.36;
        if (rig.tpMagazineMesh && rig.tpBaseMagPos) {
          if (anchors.mechanicalProfile === 'top_loader_smg') {
            rig.tpMagazineMesh.position.y = rig.tpBaseMagPos.y + dropOrInsert * 0.095;
            rig.tpMagazineMesh.position.z = rig.tpBaseMagPos.z + dropOrInsert * 0.075;
          } else {
            rig.tpMagazineMesh.position.y = rig.tpBaseMagPos.y - dropOrInsert * 0.22;
            rig.tpMagazineMesh.rotation.x =
              (anchors.mechanicalProfile === 'rock_lock_rifle' ? 0.32 : -0.26) * dropOrInsert;
          }
          transformPointFromGunToBodySpace(
            rig.tpMagazineMesh.position,
            _targetGunPos,
            _targetGunEuler,
            tpScale,
            _magBodyPos
          );
          overrideLeftHandTarget = _magBodyPos;
        }
      } else {
        const p = (rPhase - 0.74) / 0.26;
        const rack = Math.sin(p * Math.PI);
        if (rig.tpBoltOrPumpMesh && rig.tpBaseBoltPos) {
          rig.tpBoltOrPumpMesh.position.z = rig.tpBaseBoltPos.z + rack * 0.065;
          if (isBoltSniper) {
            rig.tpBoltOrPumpMesh.rotation.z = -rack * 0.85;
          }
          transformPointFromGunToBodySpace(
            rig.tpBoltOrPumpMesh.position,
            _targetGunPos,
            _targetGunEuler,
            tpScale,
            _boltBodyPos
          );
          overrideLeftHandTarget = _boltBodyPos;
        }
        targetGunRotZ = 0.32 - rack * 0.18;
      }
    } else if (state === 'ADS' || input.isAds || state === 'FIRE') {
      // Sight-Aligned Aim Down Sights & Firing Pose:
      // Weapon barrel points straight forward along -Z (targetGunRotY = 0) and pitches with aimPitch!
      targetGunPosX = (isPistol ? 0.02 : isTopBarHeavy ? 0.11 : 0.045) + chestDeltaX * 0.4;
      targetGunPosY =
        1.23 +
        chestDeltaY -
        (isTopBarHeavy ? 0.14 : 0) +
        aimPitch * 0.06;
      targetGunPosZ = isPistol ? -0.42 : isTopBarHeavy ? -0.32 : -0.295;
      targetGunRotY = 0;
      targetGunRotX = aimPitch - torsoPitch;
      targetGunRotZ = 0;
      headRotX = (aimPitch - torsoPitch) * 0.9 + 0.04;
      headRotZ = 0.05;
    } else if (state === 'SPRINT') {
      // High-intensity Tactical Sprint Across-Chest Port Pose
      const armPump = Math.sin(runtime.walkPhase) * (0.095 / anchors.handlingWeight);
      targetGunPosX = 0.048 + armPump * 0.16 + chestDeltaX;
      targetGunPosY = 1.135 + chestDeltaY - (isTopBarHeavy ? 0.14 : 0) + Math.abs(armPump) * 0.05;
      targetGunPosZ = -0.235 + chestDeltaZ;
      targetGunRotX = -0.28 + (aimPitch - torsoPitch) * 0.45;
      targetGunRotY = 0.56 + armPump * 0.16;
      targetGunRotZ = -0.12;
    } else if (state === 'RUN') {
      // Controlled Tactical Combat Run Port Pose (intermediate between Walk ready and Sprint cross-chest)
      const armPump = Math.sin(runtime.walkPhase) * (0.06 / anchors.handlingWeight);
      targetGunPosX = 0.062 + armPump * 0.11 + chestDeltaX;
      targetGunPosY = 1.16 + chestDeltaY - (isTopBarHeavy ? 0.14 : 0) + Math.abs(armPump) * 0.035;
      targetGunPosZ = -0.265 + chestDeltaZ;
      targetGunRotX = -0.14 + (aimPitch - torsoPitch) * 0.55;
      targetGunRotY = 0.28 + armPump * 0.10;
      targetGunRotZ = -0.05;
    } else if (runtime.upperBodyAction === 'CELEBRATE') {
      // Restrained celebratory weapon-present salute for Level-Up / Unlock showcases
      const cT = runtime.celebrationTimer ?? 0;
      const presentWave = Math.sin(Math.min(1, cT / 1.15) * Math.PI * 0.5);
      const settlePulse = Math.sin(cT * 2.2) * 0.016;
      targetGunPosX = 0.028 + chestDeltaX;
      targetGunPosY = 1.24 + presentWave * 0.065 + settlePulse + chestDeltaY;
      targetGunPosZ = -0.245 + chestDeltaZ;
      targetGunRotX = 0.24 * presentWave + settlePulse;
      targetGunRotY = 0.34 + postureProfile.weaponReadyYawOffset;
      targetGunRotZ = -0.16 * presentWave;
      headRotX = 0.06 * presentWave + breath * 0.02;
      headRotY = Math.sin(cT * 0.9) * 0.05;
      headRotZ = -0.03 * presentWave;
    } else if (state === 'INSPECT') {
      const inspectWave = Math.sin(runtime.idleTimer * 1.15);
      const inspectRoll = Math.cos(runtime.idleTimer * 0.85);
      targetGunPosX = 0.015 + inspectWave * 0.025 + chestDeltaX;
      targetGunPosY = 1.17 + chestDeltaY - (isTopBarHeavy ? 0.12 : 0) + breath * 0.008;
      targetGunPosZ = -0.265 + chestDeltaZ;
      targetGunRotX = -0.14 + inspectWave * 0.08;
      targetGunRotY = -0.52 + inspectWave * 0.22;
      targetGunRotZ = 0.22 + inspectRoll * 0.18;
      headRotX = 0.16 + inspectWave * 0.04;
      headRotY = -0.12 + inspectWave * 0.1;
      headRotZ = 0.05 * inspectRoll;
    } else {
      // Standard Walk / Idle Sway (visible chest-linked breathing & lateral weight drift in Idle)
      const walkBob =
        input.horizSpeed > 0.35
          ? Math.sin(runtime.walkPhase * 2) * (0.012 / anchors.handlingWeight)
          : breath * 0.016 + secondaryBreath * 0.006;
      targetGunPosY += walkBob;
      if (input.horizSpeed <= 0.35) {
        targetGunPosX += Math.sin(runtime.idleTimer * 0.92) * 0.010;
        targetGunPosZ += breath * 0.006;
      }
      if (!isAcrossChestIdle && input.horizSpeed > 0.35) {
        targetGunRotY = 0;
      }
    }

    // 5. FIRE RECOIL IMPULSE, BOLT SLIDE & MUZZLE FLASH OVERLAY
    if (runtime.fireTimer > 0) {
      const fireNorm = runtime.fireTimer / 0.14;
      const kickDist =
        (isShotgun ? 0.075 : isBoltSniper ? 0.085 : isPistol ? 0.045 : 0.058) *
        Math.sqrt(anchors.handlingWeight);
      const pitchKick =
        (isShotgun ? 0.18 : isBoltSniper ? 0.16 : isPistol ? 0.2 : 0.11) /
        Math.sqrt(anchors.handlingWeight);

      targetGunPosZ += fireNorm * kickDist;
      targetGunRotY = 0;
      targetGunRotX += fireNorm * pitchKick;

      if (rig.tpBoltOrPumpMesh && rig.tpBaseBoltPos) {
        rig.tpBoltOrPumpMesh.position.z = rig.tpBaseBoltPos.z + fireNorm * 0.055;
      }
      if (rig.tpMuzzleFlash) {
        rig.tpMuzzleFlash.visible = fireNorm > 0.42 && wId !== 'crossbow';
        rig.tpMuzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      }
    } else if (rig.tpMuzzleFlash) {
      rig.tpMuzzleFlash.visible = false;
    }

    // Apply Post-Fire Mechanical Bolt/Pump/Lever Cycling in 3rd-person
    if (runtime.postFireCycleTimer > 0 && state !== 'RELOAD') {
      const cycleElapsed = 0.55 - runtime.postFireCycleTimer;
      _targetGunPos.set(targetGunPosX, targetGunPosY, targetGunPosZ);
      _targetGunEuler.set(targetGunRotX, targetGunRotY, targetGunRotZ, 'XYZ');

      if ((isShotgun || isLever) && cycleElapsed > 0.08 && cycleElapsed < 0.46) {
        const pumpWave = Math.sin(((cycleElapsed - 0.08) / 0.38) * Math.PI);
        if (rig.tpBoltOrPumpMesh && rig.tpBaseBoltPos) {
          rig.tpBoltOrPumpMesh.position.z = rig.tpBaseBoltPos.z + pumpWave * 0.082;
          if (isLever) rig.tpBoltOrPumpMesh.rotation.x = pumpWave * 0.65;
          transformPointFromGunToBodySpace(
            rig.tpBoltOrPumpMesh.position,
            _targetGunPos,
            _targetGunEuler,
            tpScale,
            _boltBodyPos
          );
          overrideLeftHandTarget = _boltBodyPos;
        }
      } else if (isBoltSniper && cycleElapsed > 0.1 && cycleElapsed < 0.54) {
        const boltWave = Math.sin(((cycleElapsed - 0.1) / 0.44) * Math.PI);
        if (rig.tpBoltOrPumpMesh && rig.tpBaseBoltPos) {
          rig.tpBoltOrPumpMesh.position.z = rig.tpBaseBoltPos.z + boltWave * 0.075;
          rig.tpBoltOrPumpMesh.rotation.z = -boltWave * 0.85;
          transformPointFromGunToBodySpace(
            rig.tpBoltOrPumpMesh.position,
            _targetGunPos,
            _targetGunEuler,
            tpScale,
            _boltBodyPos
          );
          overrideRightHandTarget = _boltBodyPos;
        }
      }
    }

    // 6. SOLVE TWO-BONE ANALYTICAL ARM IK TO WEAPON GRIP ANCHORS (OR SYMMETRICAL UNARMED ANATOMICAL POSE)
    const isUnarmed = Boolean(input.isUnarmed || (rig.gunProp && !rig.gunProp.visible));
    const fastDamp = runtime.fireTimer > 0 ? 1 - Math.exp(-32 * dt) : damp;
    const armSlerpLambda = runtime.fireTimer > 0 ? 32 : 16;
    const gripFingerLambda = 14;
    const triggerFingerLambda = 26;

    if (isUnarmed) {
      // Natural, relaxed, symmetrical unarmed standing/inspection posture:
      // Arms drape naturally along the flanks with subtle breathing sway and forward elbow flexion (+X),
      // both palms face inward toward the outer thighs, and all 5 fingers relax in an anatomical cascade.
      const breathArmSway = breath * 0.022;
      const breathElbSway = secondaryBreath * 0.024;
      const weightShiftArm = Math.sin(runtime.idleTimer * 0.92) * 0.014;

      // Shortest-arc Quaternion-SLERP backed Euler damping prevents gimbal wobble during weapon stow/draw
      slerpDampEuler(
        rig.rightArm.rotation,
        -0.03 + breathArmSway,
        0.05,
        0.13 + Math.abs(breath) * 0.012 + weightShiftArm,
        armSlerpLambda,
        dt
      );
      slerpDampEuler(
        rig.rightForearm.rotation,
        0.15 + breathElbSway,
        0.04,
        -0.04,
        armSlerpLambda,
        dt
      );

      slerpDampEuler(
        rig.leftArm.rotation,
        -0.03 + breathArmSway,
        -0.24,
        -0.13 - Math.abs(breath) * 0.012 + weightShiftArm,
        armSlerpLambda,
        dt
      );
      slerpDampEuler(
        rig.leftForearm.rotation,
        0.15 + breathElbSway,
        -0.48,
        0.04,
        armSlerpLambda,
        dt
      );

      if (rig.leftWrist) {
        slerpDampEuler(rig.leftWrist.rotation, 0.04, -0.4, 0.05, armSlerpLambda, dt);
      }
      if (rig.rightWrist) {
        slerpDampEuler(rig.rightWrist.rotation, 0.04, 0.04, -0.05, armSlerpLambda, dt);
      }

      // Smoothly damp all 30 finger phalanx joints into a natural anatomical open cascade (zero 1-frame snapping)
      const fingerRelaxOrder: Array<['index' | 'middle' | 'ring' | 'pinky', number]> = [
        ['index', 0.16],
        ['middle', 0.22],
        ['ring', 0.27],
        ['pinky', 0.32],
      ];
      for (const wristNode of [rig.leftWrist, rig.rightWrist]) {
        const fJoints = wristNode?.userData?.handJoints?.fingers;
        if (!fJoints) continue;
        for (const [fKey, curlVal] of fingerRelaxOrder) {
          const fChain = fJoints[fKey];
          if (!fChain) continue;
          const microFingerBreath = breath * 0.025;
          const c = curlVal + microFingerBreath;
          if (fChain.proximal) {
            fChain.proximal.rotation.x = dampScalar(fChain.proximal.rotation.x, c, gripFingerLambda, dt);
            fChain.proximal.rotation.y = dampScalar(fChain.proximal.rotation.y, 0, gripFingerLambda, dt);
            fChain.proximal.rotation.z = dampScalar(fChain.proximal.rotation.z, 0, gripFingerLambda, dt);
          }
          if (fChain.intermediate) {
            fChain.intermediate.rotation.x = dampScalar(
              fChain.intermediate.rotation.x,
              c * 0.82,
              gripFingerLambda,
              dt
            );
            fChain.intermediate.rotation.y = dampScalar(fChain.intermediate.rotation.y, 0, gripFingerLambda, dt);
            fChain.intermediate.rotation.z = dampScalar(fChain.intermediate.rotation.z, 0, gripFingerLambda, dt);
          }
          if (fChain.distal) {
            fChain.distal.rotation.x = dampScalar(fChain.distal.rotation.x, c * 0.62, gripFingerLambda, dt);
            fChain.distal.rotation.y = dampScalar(fChain.distal.rotation.y, 0, gripFingerLambda, dt);
            fChain.distal.rotation.z = dampScalar(fChain.distal.rotation.z, 0, gripFingerLambda, dt);
          }
        }
        if (fJoints.thumb) {
          if (fJoints.thumb.proximal) {
            fJoints.thumb.proximal.rotation.x = dampScalar(
              fJoints.thumb.proximal.rotation.x,
              0.16,
              gripFingerLambda,
              dt
            );
          }
          if (fJoints.thumb.intermediate) {
            fJoints.thumb.intermediate.rotation.x = dampScalar(
              fJoints.thumb.intermediate.rotation.x,
              0.12,
              gripFingerLambda,
              dt
            );
          }
          if (fJoints.thumb.distal) {
            fJoints.thumb.distal.rotation.x = dampScalar(
              fJoints.thumb.distal.rotation.x,
              0.08,
              gripFingerLambda,
              dt
            );
          }
        }
      }
    } else {
      _targetGunPos.set(targetGunPosX, targetGunPosY, targetGunPosZ);
      _targetGunEuler.set(targetGunRotX, targetGunRotY, targetGunRotZ, 'XYZ');

      computeThirdPersonGripTargetsInBodySpace(
        wId,
        _targetGunPos,
        _targetGunEuler,
        tpScale,
        _primaryGripBodyPos,
        _supportGripBodyPos
      );

      if (overrideRightHandTarget) {
        _primaryGripBodyPos.copy(overrideRightHandTarget);
      }
      if (overrideLeftHandTarget) {
        _supportGripBodyPos.copy(overrideLeftHandTarget);
      }

      _rightShoulderPos.copy(rig.rightArm.position);
      _leftShoulderPos.copy(rig.leftArm.position);

      const rightIk = solveAnalyticalArmPose(
        'right',
        _rightShoulderPos,
        _primaryGripBodyPos,
        _targetGunEuler,
        anchors.supportStyle
      );
      const leftIk = solveAnalyticalArmPose(
        'left',
        _leftShoulderPos,
        _supportGripBodyPos,
        _targetGunEuler,
        anchors.supportStyle,
        state === 'RELOAD' ? 'vertical_wrap' : tpGripProfile.leftPalmStyle
      );

      rig.gunProp.position.x = THREE.MathUtils.lerp(
        rig.gunProp.position.x,
        targetGunPosX,
        fastDamp
      );
      rig.gunProp.position.y = THREE.MathUtils.lerp(
        rig.gunProp.position.y,
        targetGunPosY,
        fastDamp
      );
      rig.gunProp.position.z = THREE.MathUtils.lerp(
        rig.gunProp.position.z,
        targetGunPosZ,
        fastDamp
      );
      slerpDampEuler(
        rig.gunProp.rotation,
        targetGunRotX,
        targetGunRotY,
        targetGunRotZ,
        armSlerpLambda,
        dt
      );

      slerpDampEuler(
        rig.rightArm.rotation,
        rightIk.shoulderPitchX,
        rightIk.shoulderYawY,
        rightIk.shoulderRollZ,
        armSlerpLambda,
        dt
      );
      slerpDampEuler(
        rig.rightForearm.rotation,
        rightIk.elbowBendX,
        0,
        rightIk.elbowRollZ,
        armSlerpLambda,
        dt
      );
      if (rig.rightWrist) {
        slerpDampEuler(
          rig.rightWrist.rotation,
          rightIk.wristPitchX,
          Math.min(-0.16, rightIk.wristYawY),
          rightIk.wristRollZ,
          armSlerpLambda,
          dt
        );
      }

      slerpDampEuler(
        rig.leftArm.rotation,
        leftIk.shoulderPitchX,
        leftIk.shoulderYawY,
        leftIk.shoulderRollZ,
        armSlerpLambda,
        dt
      );
      slerpDampEuler(
        rig.leftForearm.rotation,
        leftIk.elbowBendX,
        0,
        leftIk.elbowRollZ,
        armSlerpLambda,
        dt
      );
      if (rig.leftWrist) {
        slerpDampEuler(
          rig.leftWrist.rotation,
          leftIk.wristPitchX,
          leftIk.wristYawY,
          leftIk.wristRollZ,
          armSlerpLambda,
          dt
        );

        // Smoothly damp 3rd-person Left Support 5-Finger Hand from per-weapon calibrated grip profile
        // with distinct per-digit flexion, natural anatomical splay, 3-axis thumb opposition & subtle idle micro-motion
        const lJoints = rig.leftWrist.userData?.handJoints?.fingers;
        if (lJoints) {
          const isReloadMag = state === 'RELOAD' && !overrideRightHandTarget;
          const lf = tpGripProfile.leftFingers;
          const reloadScale = isReloadMag ? 0.78 : state === 'RELOAD' ? 0.92 : 1.0;
          const fingerOrder: Array<'index' | 'middle' | 'ring' | 'pinky'> = [
            'index',
            'middle',
            'ring',
            'pinky',
          ];
          const fingerCurls = [lf.index, lf.middle, lf.ring, lf.pinky];
          const splayWeights = [1.0, 0.25, -0.35, -1.0];
          for (let i = 0; i < fingerOrder.length; i++) {
            const fKey = fingerOrder[i];
            const fChain = lJoints[fKey];
            if (!fChain) continue;
            const microBreath =
              state === 'IDLE'
                ? Math.sin(runtime.idleTimer * 1.55 + i * 0.55) * 0.018
                : 0;
            const targetCurl = fingerCurls[i] * reloadScale + microBreath;
            const splayZ = splayWeights[i] * lf.splaySpread;
            if (fChain.proximal) {
              fChain.proximal.rotation.x = dampScalar(
                fChain.proximal.rotation.x,
                targetCurl,
                gripFingerLambda,
                dt
              );
              fChain.proximal.rotation.z = dampScalar(
                fChain.proximal.rotation.z,
                splayZ,
                gripFingerLambda,
                dt
              );
            }
            if (fChain.intermediate) {
              fChain.intermediate.rotation.x = dampScalar(
                fChain.intermediate.rotation.x,
                targetCurl * 0.88,
                gripFingerLambda,
                dt
              );
            }
            if (fChain.distal) {
              fChain.distal.rotation.x = dampScalar(
                fChain.distal.rotation.x,
                targetCurl * 0.68,
                gripFingerLambda,
                dt
              );
            }
          }
          if (lJoints.thumb) {
            const th = lf.thumb;
            const thumbScale = isReloadMag ? 0.8 : 1.0;
            const thumbBreath =
              state === 'IDLE' ? Math.sin(runtime.idleTimer * 1.35 + 1.1) * 0.016 : 0;
            const tCurl = th[0] * thumbScale + thumbBreath;
            if (lJoints.thumb.proximal) {
              lJoints.thumb.proximal.rotation.x = dampScalar(
                lJoints.thumb.proximal.rotation.x,
                tCurl,
                gripFingerLambda,
                dt
              );
              lJoints.thumb.proximal.rotation.y = dampScalar(
                lJoints.thumb.proximal.rotation.y,
                th[1],
                gripFingerLambda,
                dt
              );
              lJoints.thumb.proximal.rotation.z = dampScalar(
                lJoints.thumb.proximal.rotation.z,
                th[2],
                gripFingerLambda,
                dt
              );
            }
            if (lJoints.thumb.intermediate) {
              lJoints.thumb.intermediate.rotation.x = dampScalar(
                lJoints.thumb.intermediate.rotation.x,
                tCurl * 0.78,
                gripFingerLambda,
                dt
              );
            }
            if (lJoints.thumb.distal) {
              lJoints.thumb.distal.rotation.x = dampScalar(
                lJoints.thumb.distal.rotation.x,
                tCurl * 0.56,
                gripFingerLambda,
                dt
              );
            }
          }
        }
      }

      if (rig.rightWrist) {
        // Smoothly damp 3rd-person Right Firing 5-Finger Hand from per-weapon profile
        // with independent index trigger discipline/squeeze, natural pistol-grip finger cascade, and 3-axis thumb opposition
        const rJoints = rig.rightWrist.userData?.handJoints?.fingers;
        if (rJoints) {
          const rf = tpGripProfile.rightFingers;
          const squeeze = runtime.fireTimer > 0 ? Math.min(1, runtime.fireTimer / 0.14) : 0;
          const isSprint = state === 'SPRINT' || state === 'RUN';
          const isAds = Boolean(input.isAds);
          if (rJoints.index) {
            const idxSafe = rf.indexSafe ?? 0.16;
            const idxFire = rf.indexFire ?? 0.92;
            const idxReady = isAds ? rf.index * 1.15 : rf.index;
            const idxMicro =
              state === 'IDLE' ? Math.sin(runtime.idleTimer * 1.42) * 0.015 : 0;
            const idxCurl = isSprint
              ? idxSafe
              : THREE.MathUtils.lerp(idxReady, idxFire, squeeze) + idxMicro;
            if (rJoints.index.proximal) {
              rJoints.index.proximal.rotation.x = dampScalar(
                rJoints.index.proximal.rotation.x,
                idxCurl,
                triggerFingerLambda,
                dt
              );
              rJoints.index.proximal.rotation.z = dampScalar(
                rJoints.index.proximal.rotation.z,
                -rf.splaySpread * 1.1,
                triggerFingerLambda,
                dt
              );
            }
            if (rJoints.index.intermediate) {
              rJoints.index.intermediate.rotation.x = dampScalar(
                rJoints.index.intermediate.rotation.x,
                idxCurl * 0.86,
                triggerFingerLambda,
                dt
              );
            }
            if (rJoints.index.distal) {
              rJoints.index.distal.rotation.x = dampScalar(
                rJoints.index.distal.rotation.x,
                idxCurl * 0.68,
                triggerFingerLambda,
                dt
              );
            }
          }
          const gripFingers: Array<'middle' | 'ring' | 'pinky'> = ['middle', 'ring', 'pinky'];
          const gripCurls = [rf.middle, rf.ring, rf.pinky];
          const gripSplay = [-0.25, 0.35, 0.95];
          for (let i = 0; i < gripFingers.length; i++) {
            const fKey = gripFingers[i];
            const fChain = rJoints[fKey];
            if (!fChain) continue;
            const gripMicro =
              state === 'IDLE'
                ? Math.sin(runtime.idleTimer * 1.5 + i * 0.65) * 0.014
                : 0;
            const gCurl = gripCurls[i] + squeeze * 0.08 + gripMicro;
            if (fChain.proximal) {
              fChain.proximal.rotation.x = dampScalar(
                fChain.proximal.rotation.x,
                gCurl,
                gripFingerLambda,
                dt
              );
              fChain.proximal.rotation.z = dampScalar(
                fChain.proximal.rotation.z,
                gripSplay[i] * rf.splaySpread,
                gripFingerLambda,
                dt
              );
            }
            if (fChain.intermediate) {
              fChain.intermediate.rotation.x = dampScalar(
                fChain.intermediate.rotation.x,
                gCurl * 0.92,
                gripFingerLambda,
                dt
              );
            }
            if (fChain.distal) {
              fChain.distal.rotation.x = dampScalar(
                fChain.distal.rotation.x,
                gCurl * 0.74,
                gripFingerLambda,
                dt
              );
            }
          }
          if (rJoints.thumb) {
            const rth = rf.thumb;
            const rThumbMicro =
              state === 'IDLE' ? Math.sin(runtime.idleTimer * 1.25 + 0.8) * 0.014 : 0;
            const rtCurl = rth[0] + squeeze * 0.06 + rThumbMicro;
            if (rJoints.thumb.proximal) {
              rJoints.thumb.proximal.rotation.x = dampScalar(
                rJoints.thumb.proximal.rotation.x,
                rtCurl,
                gripFingerLambda,
                dt
              );
              rJoints.thumb.proximal.rotation.y = dampScalar(
                rJoints.thumb.proximal.rotation.y,
                rth[1],
                gripFingerLambda,
                dt
              );
              rJoints.thumb.proximal.rotation.z = dampScalar(
                rJoints.thumb.proximal.rotation.z,
                rth[2],
                gripFingerLambda,
                dt
              );
            }
            if (rJoints.thumb.intermediate) {
              rJoints.thumb.intermediate.rotation.x = dampScalar(
                rJoints.thumb.intermediate.rotation.x,
                rtCurl * 0.78,
                gripFingerLambda,
                dt
              );
            }
            if (rJoints.thumb.distal) {
              rJoints.thumb.distal.rotation.x = dampScalar(
                rJoints.thumb.distal.rotation.x,
                rtCurl * 0.56,
                gripFingerLambda,
                dt
              );
            }
          }
        }
      }
    }

    if (has53BoneSpine) {
      // Combine motion-captured head orientation with aimPitch and look sway
      _eulerTmp.set(headRotX, headRotY, headRotZ, 'XYZ');
      _qTmp0.setFromEuler(_eulerTmp);
      _qTmp1.copy(_blendedQuats[5]).multiply(_qTmp0);
      rig.headGroup.quaternion.slerp(_qTmp1, damp);
    } else {
      rig.headGroup.rotation.x = THREE.MathUtils.lerp(rig.headGroup.rotation.x, headRotX, damp);
      rig.headGroup.rotation.y = THREE.MathUtils.lerp(rig.headGroup.rotation.y, headRotY, damp);
      rig.headGroup.rotation.z = THREE.MathUtils.lerp(rig.headGroup.rotation.z, headRotZ, damp);
    }

    // Mobile-optimized facial micro-animation (blinking, subtle eye gaze, brow focus) across all 7 operators
    // Automatically skips CPU work whenever the face is concealed behind opaque helmet+visor or at distant LOD
    if (rig.chassisType) {
      const faceRig = rig.remasteredPartsByChassis?.[rig.chassisType]?.faceRig;
      if (faceRig) {
        const helmetVisible = rig.helmetVisible ?? true;
        const visorVisible = rig.visorVisible ?? true;
        const isFaceVisible = (!helmetVisible || !visorVisible) && !input.distantLod;
        updateOperatorFaceAnimation(faceRig, {
          dt,
          elapsedSec: runtime.idleTimer + runtime.walkPhase * 0.25,
          isFaceVisible,
          isAds: Boolean(input.isAds),
          isFiring: runtime.fireTimer > 0,
          isSprinting: state === 'SPRINT',
          aimPitch,
        });
      }
    }
  }
}
