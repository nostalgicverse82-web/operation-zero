import * as THREE from 'three';
import {
  classifyWeaponActionFamily,
  WEAPONS,
  type WeaponActionFamily,
  type WeaponId,
} from '../../shared/weapons';
import { resolveWeaponWeightClass } from './weaponGripSystem';
import {
  createEvaluatedReloadFrame,
  evaluateWeaponReloadFrame,
} from './weaponReloadProfiles';
import { getWeaponAnimationProfile } from './weaponAnimationProfiles';

const _scratchReloadEval = createEvaluatedReloadFrame();
const _scratchZeroVec = new THREE.Vector3();

/**
 * OPERATION ZERO — FIRST-PERSON WEAPON & ARM ANIMATION CONTROLLER
 *
 * Pure, allocation-free procedural animation state machine for first-person weapon handling.
 * Drives breathing idle, walk/run/sprint stride transitions, directional strafe roll,
 * mouse/stick turn-sway inertia, airborne jump lift, damped landing impact recovery,
 * weapon-category recoil impulse profiles, category-specific reload tilts, and crisp
 * weapon-switch equip curves — while strictly preserving the original 1P camera & ADS sight alignment.
 */

export type FirstPersonMotionMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'airborne'
  | 'crouch'
  | 'slide';

export interface WeaponCategoryRecoilProfile {
  category: string;
  kickZScale: number;
  pitchRadScale: number;
  rollJitterScale: number;
  wristPitchImpulse: number;
  elbowDriveBack: number;
  recoveryDamp: number;
  ejectionPortOffset: [number, number, number];
  ejectsBrassShell: boolean;
}

export interface FirstPersonAnimInput {
  dt: number;
  nowSec: number;
  weaponId: WeaponId;
  horizSpeed: number;
  velX: number;
  velY: number;
  velZ: number;
  yaw: number;
  pitch: number;
  isGrounded: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  isAds: boolean;
  isReloading: boolean;
  reloadProgress: number; // 0..1 synchronized strictly with authoritative reload timer
  isFiring: boolean;
  weaponKickZ: number;
  recoilPitchOffset: number;
  weaponSwitchRemainingSec: number;
  weaponSwitchDurationSec: number;
  inspectRemainingSec: number;
  isHolstered: boolean;
  reducedMotion: boolean;
  sinceFireSec: number;
  /** Device-adaptive animation detail tier (never degrades hand geometry or weapon grip!) */
  animationDetailTier?: 'full' | 'balanced' | 'reduced';
}

export interface FirstPersonAnimOutput {
  mode: FirstPersonMotionMode;
  posOffsetX: number;
  posOffsetY: number;
  posOffsetZ: number;
  rotOffsetX: number;
  rotOffsetY: number;
  rotOffsetZ: number;
  adsBlend: number;
  sprintBlend: number;
  slideBlend: number;
  switchProgress: number; // 0 = ready, 1 = fully dipped/holstered
  landingImpact: number; // 0..1 normalized landing shock
  wristRecoilPitch: number;
  elbowDriveBack: number;
  triggerSqueeze: number; // smoothly damped 0..1 trigger finger pull
  leftHandReloadRollZ: number;
  leftHandReloadPitchX: number;
  footstepEvent: 'left' | 'right' | null;
  landingEvent: boolean;
  triggerEvent: 'none' | 'press' | 'release';
  weaponSwapEvent: boolean;
}

export interface FirstPersonAnimState {
  initialized: boolean;
  stridePhase: number;
  prevStrideSin: number;
  prevYaw: number;
  prevPitch: number;
  prevGrounded: boolean;
  prevVelY: number;
  swayYaw: number;
  swayPitch: number;
  strafeRoll: number;
  sprintBlend: number;
  adsBlend: number;
  crouchBlend: number;
  slideBlend: number;
  airBlend: number;
  landingDip: number;
  landingVel: number;
  triggerSqueeze: number;
  lastWeaponId: WeaponId;
  footstepToggle: boolean;
}

const RECOIL_PROFILES: Record<string, WeaponCategoryRecoilProfile> = {
  pistol: {
    category: 'pistol',
    kickZScale: 0.72,
    pitchRadScale: 0.85,
    rollJitterScale: 0.45,
    wristPitchImpulse: 0.085,
    elbowDriveBack: 0.012,
    recoveryDamp: 20,
    ejectionPortOffset: [0.022, 0.036, -0.02],
    ejectsBrassShell: true,
  },
  smg: {
    category: 'smg',
    kickZScale: 0.78,
    pitchRadScale: 0.58,
    rollJitterScale: 0.65,
    wristPitchImpulse: 0.055,
    elbowDriveBack: 0.014,
    recoveryDamp: 18,
    ejectionPortOffset: [0.028, 0.028, -0.04],
    ejectsBrassShell: true,
  },
  rifle: {
    category: 'rifle',
    kickZScale: 1.0,
    pitchRadScale: 0.68,
    rollJitterScale: 0.5,
    wristPitchImpulse: 0.068,
    elbowDriveBack: 0.018,
    recoveryDamp: 15,
    ejectionPortOffset: [0.032, 0.028, -0.05],
    ejectsBrassShell: true,
  },
  shotgun: {
    category: 'shotgun',
    kickZScale: 1.42,
    pitchRadScale: 1.12,
    rollJitterScale: 0.75,
    wristPitchImpulse: 0.115,
    elbowDriveBack: 0.032,
    recoveryDamp: 11,
    ejectionPortOffset: [0.034, 0.024, -0.04],
    ejectsBrassShell: true,
  },
  sniper: {
    category: 'sniper',
    kickZScale: 1.55,
    pitchRadScale: 1.24,
    rollJitterScale: 0.4,
    wristPitchImpulse: 0.125,
    elbowDriveBack: 0.036,
    recoveryDamp: 9.5,
    ejectionPortOffset: [0.036, 0.032, -0.03],
    ejectsBrassShell: true,
  },
  lmg: {
    category: 'lmg',
    kickZScale: 1.14,
    pitchRadScale: 0.78,
    rollJitterScale: 0.85,
    wristPitchImpulse: 0.082,
    elbowDriveBack: 0.024,
    recoveryDamp: 12.5,
    ejectionPortOffset: [0.042, 0.026, -0.04],
    ejectsBrassShell: true,
  },
  launcher: {
    category: 'launcher',
    kickZScale: 1.65,
    pitchRadScale: 1.05,
    rollJitterScale: 0.35,
    wristPitchImpulse: 0.11,
    elbowDriveBack: 0.04,
    recoveryDamp: 8.5,
    ejectionPortOffset: [0, 0, 0],
    ejectsBrassShell: false,
  },
  special: {
    category: 'special',
    kickZScale: 0.85,
    pitchRadScale: 0.55,
    rollJitterScale: 0.4,
    wristPitchImpulse: 0.052,
    elbowDriveBack: 0.015,
    recoveryDamp: 15,
    ejectionPortOffset: [0.028, 0.026, -0.04],
    ejectsBrassShell: false,
  },
};

export function resolveWeaponRecoilProfile(weaponId: WeaponId): WeaponCategoryRecoilProfile {
  const anim = getWeaponAnimationProfile(weaponId);
  const r = anim.recoil;
  return {
    category: r.category,
    kickZScale: r.kickZScale,
    pitchRadScale: r.pitchRadScale,
    rollJitterScale: r.rollJitterScale,
    wristPitchImpulse: r.wristPitchImpulse,
    elbowDriveBack: r.elbowDriveBack,
    recoveryDamp: r.recoveryDamp,
    ejectionPortOffset: [r.ejectionPortOffset[0], r.ejectionPortOffset[1], r.ejectionPortOffset[2]],
    ejectsBrassShell: r.ejectsBrassShell,
  };
}

export function createFirstPersonAnimState(initialWeaponId: WeaponId = 'assault_rifle'): FirstPersonAnimState {
  return {
    initialized: false,
    stridePhase: 0,
    prevStrideSin: 0,
    prevYaw: 0,
    prevPitch: 0,
    prevGrounded: true,
    prevVelY: 0,
    swayYaw: 0,
    swayPitch: 0,
    strafeRoll: 0,
    sprintBlend: 0,
    adsBlend: 0,
    crouchBlend: 0,
    slideBlend: 0,
    airBlend: 0,
    landingDip: 0,
    landingVel: 0,
    triggerSqueeze: 0,
    lastWeaponId: initialWeaponId,
    footstepToggle: false,
  };
}

export function createFirstPersonAnimOutput(): FirstPersonAnimOutput {
  return {
    mode: 'idle',
    posOffsetX: 0,
    posOffsetY: 0,
    posOffsetZ: 0,
    rotOffsetX: 0,
    rotOffsetY: 0,
    rotOffsetZ: 0,
    adsBlend: 0,
    sprintBlend: 0,
    slideBlend: 0,
    switchProgress: 0,
    landingImpact: 0,
    wristRecoilPitch: 0,
    elbowDriveBack: 0,
    triggerSqueeze: 0,
    leftHandReloadRollZ: 0,
    leftHandReloadPitchX: 0,
    footstepEvent: null,
    landingEvent: false,
    triggerEvent: 'none',
    weaponSwapEvent: false,
  };
}

function shortestAngleDelta(next: number, prev: number): number {
  let d = next - prev;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Computes weapon-category-specific reload cant/tilt and left-hand palm roll angles
 * synchronized strictly to `reloadProgress` (0..1) so every firearm category feels physically distinct.
 */
export function computeCategoryReloadChoreography(
  weaponId: WeaponId,
  _actionFamily: WeaponActionFamily,
  reloadProgress: number
): {
  vmRollZ: number;
  vmPitchX: number;
  vmYawY: number;
  vmDropY: number;
  vmShiftX: number;
  leftHandRollZ: number;
  leftHandPitchX: number;
} {
  const p = Math.max(0, Math.min(1, reloadProgress));
  evaluateWeaponReloadFrame(
    weaponId,
    p,
    _scratchZeroVec,
    _scratchZeroVec,
    _scratchZeroVec,
    _scratchReloadEval
  );
  return {
    vmRollZ: _scratchReloadEval.vmRollZ,
    vmPitchX: _scratchReloadEval.vmPitchX,
    vmYawY: _scratchReloadEval.vmYawY,
    vmDropY: _scratchReloadEval.vmDropY,
    vmShiftX: _scratchReloadEval.vmShiftX,
    leftHandRollZ: _scratchReloadEval.leftHandPalmRollZ,
    leftHandPitchX: _scratchReloadEval.leftHandPalmPitchX,
  };
}

/**
 * Steps the First-Person Weapon & Arm Animation Controller in-place (zero allocations).
 */
export function stepFirstPersonAnimController(
  state: FirstPersonAnimState,
  input: FirstPersonAnimInput,
  out: FirstPersonAnimOutput
): FirstPersonAnimOutput {
  const dt = Math.max(0.001, Math.min(0.05, input.dt));
  const reduced = input.reducedMotion;

  if (!state.initialized) {
    state.initialized = true;
    state.prevYaw = input.yaw;
    state.prevPitch = input.pitch;
    state.prevGrounded = input.isGrounded;
    state.prevVelY = input.velY;
    state.lastWeaponId = input.weaponId;
  }

  const recoilProf = resolveWeaponRecoilProfile(input.weaponId);
  const weightInfo = resolveWeaponWeightClass(input.weaponId);
  const weightScale =
    weightInfo.weightClass === 'light'
      ? 0.84
      : weightInfo.weightClass === 'heavy'
      ? 1.16
      : weightInfo.weightClass === 'titan'
      ? 1.28
      : 1.0;

  // 1. Classify current motion mode
  let mode: FirstPersonMotionMode = 'idle';
  if (!input.isGrounded) {
    mode = 'airborne';
  } else if (input.isSliding) {
    mode = 'slide';
  } else if (input.isCrouching) {
    mode = 'crouch';
  } else if (input.isSprinting && input.horizSpeed > 4.2 && !input.isAds) {
    mode = 'sprint';
  } else if (input.horizSpeed > 5.4) {
    mode = 'run';
  } else if (input.horizSpeed > 0.45) {
    mode = 'walk';
  }
  out.mode = mode;

  const animProfile = getWeaponAnimationProfile(input.weaponId);
  const carry = animProfile.carryPoses;
  const detailScale =
    input.animationDetailTier === 'reduced'
      ? 0.65
      : input.animationDetailTier === 'balanced'
      ? 0.85
      : 1.0;

  // 2. Smooth state blends
  const targetAds = input.isAds && !input.isHolstered ? 1 : 0;
  const targetSprint = mode === 'sprint' && !input.isReloading ? 1 : 0;
  const targetCrouch = mode === 'crouch' ? 1 : 0;
  const targetSlide = mode === 'slide' ? 1 : 0;
  const targetAir = !input.isGrounded ? 1 : 0;

  state.adsBlend = THREE.MathUtils.damp(state.adsBlend, targetAds, 16, dt);
  state.sprintBlend = THREE.MathUtils.damp(state.sprintBlend, targetSprint, 11, dt);
  state.crouchBlend = THREE.MathUtils.damp(state.crouchBlend, targetCrouch, 10, dt);
  state.slideBlend = THREE.MathUtils.damp(state.slideBlend, targetSlide, 12, dt);
  state.airBlend = THREE.MathUtils.damp(state.airBlend, targetAir, 10, dt);

  const adsDampen = 1 - state.adsBlend * (1 - carry.adsStabilization); // Weapon-specific ADS sight picture steadiness

  // 3. Landing impact spring (triggers on airborne -> grounded transition without animation locks)
  out.landingEvent = false;
  if (input.isGrounded && !state.prevGrounded) {
    const impactSpeed = Math.min(1.0, Math.max(0.18, Math.abs(state.prevVelY) / 10.5));
    state.landingVel -= impactSpeed * (reduced ? 0.12 : 0.48) * carry.landDipScale;
    out.landingEvent = true;
  }
  state.prevGrounded = input.isGrounded;
  state.prevVelY = input.velY;

  // Damped harmonic spring for landing recovery (stiffness=140, damping=18)
  const springAcc = -140 * state.landingDip - 18 * state.landingVel;
  state.landingVel += springAcc * dt;
  state.landingDip = THREE.MathUtils.clamp(state.landingDip + state.landingVel * dt, -0.055, 0.025);

  // 4. Stride phase & lightweight 1P footstep cadence crossings
  out.footstepEvent = null;
  const strideMoving = input.isGrounded && !input.isSliding && input.horizSpeed > 0.45;
  if (strideMoving) {
    const strideFreq =
      mode === 'sprint'
        ? 2.25
        : mode === 'run'
        ? 2.02
        : mode === 'crouch'
        ? 1.55
        : 1.82;
    state.stridePhase += input.horizSpeed * dt * strideFreq;
    const curSin = Math.sin(state.stridePhase);
    if (state.prevStrideSin <= 0 && curSin > 0) {
      state.footstepToggle = !state.footstepToggle;
      out.footstepEvent = state.footstepToggle ? 'left' : 'right';
    }
    state.prevStrideSin = curSin;
  } else {
    state.prevStrideSin = Math.sin(state.stridePhase);
  }

  // 5. Breathing idle + stride-synced walk/run/sprint figure-8 motion (per-weapon calibrated)
  const breathX = reduced
    ? 0
    : Math.cos(input.nowSec * 1.15) * 0.0014 * carry.idleBreathScale * detailScale * adsDampen;
  const breathY = reduced
    ? 0
    : Math.sin(input.nowSec * 2.3) * 0.0024 * carry.idleBreathScale * detailScale * adsDampen;
  const breathRoll = reduced
    ? 0
    : Math.sin(input.nowSec * 1.15) * 0.0045 * carry.idleBreathScale * detailScale * adsDampen;

  const speedNorm = Math.min(1.35, input.horizSpeed / 6.2);
  const strideAmp = strideMoving && !reduced ? speedNorm * carry.walkBobScale * detailScale * adsDampen : 0;
  const strideX = Math.cos(state.stridePhase) * (0.0075 + state.sprintBlend * 0.008) * strideAmp;
  const strideY =
    (Math.abs(Math.sin(state.stridePhase)) * -(0.009 + state.sprintBlend * 0.008) +
      0.0045 * strideAmp) *
    strideAmp;
  const strideRoll = Math.cos(state.stridePhase) * (0.014 + state.sprintBlend * 0.022) * strideAmp;

  // 6. Directional strafe banking & turn-sway lag (arms + weapon move coherently as one locked unit)
  const dYaw = shortestAngleDelta(input.yaw, state.prevYaw);
  const dPitch = input.pitch - state.prevPitch;
  state.prevYaw = input.yaw;
  state.prevPitch = input.pitch;

  const yawRate = THREE.MathUtils.clamp(dYaw / dt, -7.5, 7.5);
  const pitchRate = THREE.MathUtils.clamp(dPitch / dt, -5.5, 5.5);

  const swayTargetYaw = reduced ? 0 : -yawRate * 0.0065 * carry.swayScale * detailScale * adsDampen;
  const swayTargetPitch = reduced ? 0 : -pitchRate * 0.005 * carry.swayScale * detailScale * adsDampen;
  state.swayYaw = THREE.MathUtils.damp(state.swayYaw, swayTargetYaw, 12, dt);
  state.swayPitch = THREE.MathUtils.damp(state.swayPitch, swayTargetPitch, 12, dt);

  // Project horizontal velocity onto player's right vector to get lateral strafe velocity
  const rightX = Math.cos(input.yaw);
  const rightZ = -Math.sin(input.yaw);
  const strafeSpeed = input.velX * rightX + input.velZ * rightZ;
  const targetStrafeRoll = reduced
    ? 0
    : THREE.MathUtils.clamp(-strafeSpeed * 0.0095, -0.065, 0.065) * detailScale * adsDampen;
  state.strafeRoll = THREE.MathUtils.damp(state.strafeRoll, targetStrafeRoll, 11, dt);

  // 7. Airborne vertical lift + landing dip + crouch offset
  const airLiftY = reduced
    ? 0
    : THREE.MathUtils.clamp(-input.velY * 0.0038, -0.026, carry.jumpLiftY) * state.airBlend * adsDampen;
  const airPitchX = reduced
    ? 0
    : THREE.MathUtils.clamp(input.velY * 0.007, -0.055, 0.045) * state.airBlend * adsDampen;
  const crouchRollZ = reduced ? 0 : -0.028 * state.crouchBlend * adsDampen;

  // 8. Smooth trigger-finger squeeze (strictly connected to authoritative firing state, never idle flapping!)
  const prevTrigger = state.triggerSqueeze;
  const triggerTarget =
    input.isHolstered || mode === 'sprint' || input.isReloading
      ? 0
      : input.isFiring
      ? Math.min(1, Math.max(0.62, input.weaponKickZ * 26))
      : input.sinceFireSec < animProfile.triggerTiming.followThroughSec
      ? Math.min(0.45, input.weaponKickZ * 12)
      : 0;
  state.triggerSqueeze = THREE.MathUtils.damp(
    state.triggerSqueeze,
    triggerTarget,
    input.isFiring ? animProfile.triggerTiming.pullSpeed : animProfile.triggerTiming.releaseSpeed,
    dt
  );
  out.triggerEvent =
    prevTrigger < 0.35 && state.triggerSqueeze >= 0.35
      ? 'press'
      : prevTrigger >= 0.35 && state.triggerSqueeze < 0.2
      ? 'release'
      : 'none';

  // 9. Weapon-specific recoil wrist/elbow response + post-shot mechanical tilt
  const kickNorm = input.isHolstered
    ? 0
    : Math.min(1, input.weaponKickZ * 22 * recoilProf.kickZScale);
  const actionFam = animProfile.actionFamily;
  const pumpPitchPulse =
    actionFam === 'pump_action' && input.sinceFireSec > 0.1 && input.sinceFireSec < 0.46
      ? Math.sin(((input.sinceFireSec - 0.1) / 0.36) * Math.PI) * 0.065
      : 0;
  const sniperBoltRoll =
    actionFam === 'bolt_action' && input.sinceFireSec > 0.1 && input.sinceFireSec < 0.68
      ? Math.sin(((input.sinceFireSec - 0.1) / 0.58) * Math.PI) * -0.11
      : 0;

  // 10. Universal 92-weapon reload choreography
  let reloadRollZ = 0;
  let reloadPitchX = 0;
  let reloadYawY = 0;
  let reloadDropY = 0;
  let reloadShiftX = 0;
  let leftHandReloadRollZ = 0;
  let leftHandReloadPitchX = 0;
  if (input.isReloading && !input.isHolstered) {
    const rc = computeCategoryReloadChoreography(
      input.weaponId,
      actionFam,
      input.reloadProgress
    );
    reloadRollZ = rc.vmRollZ;
    reloadPitchX = rc.vmPitchX;
    reloadYawY = rc.vmYawY;
    reloadDropY = rc.vmDropY;
    reloadShiftX = rc.vmShiftX;
    leftHandReloadRollZ = rc.leftHandRollZ;
    leftHandReloadPitchX = rc.leftHandPitchX;
  }

  // 11. Weapon-specific switch draw curve (smooth ease-out quadratic dip + equip cant)
  const swProf = animProfile.switchProfile;
  const switchDur = Math.max(0.08, input.weaponSwitchDurationSec || 0.24);
  const switchNorm = Math.max(0, Math.min(1, input.weaponSwitchRemainingSec / switchDur));
  const switchCurve = switchNorm * switchNorm;
  const switchDipY = -switchCurve * swProf.holsterDipY;
  const switchPitchX = -switchCurve * (swProf.drawPitchX * 0.65);
  const switchRollZ = switchCurve * (swProf.drawCantZ * 0.78);
  out.weaponSwapEvent = state.lastWeaponId !== input.weaponId;

  // 12. Inspect & smoothly damped Combat Slide weapon cant (hands stay locked to weapon)
  const inspectRollZ =
    input.inspectRemainingSec > 0
      ? Math.sin((1.35 - input.inspectRemainingSec) * Math.PI * 0.74) * 0.38
      : 0;
  const slideFactor = reduced ? 0 : state.slideBlend * adsDampen;
  const slideRollZ = -carry.slideRollZ * slideFactor;
  const slideDropY = carry.slideOffset[1] * 0.92 * slideFactor;
  const slideShiftX = carry.slideOffset[0] * 0.55 * slideFactor;
  const slidePitchX = 0.035 * slideFactor;

  // Pack final allocation-free output offsets
  out.posOffsetX = breathX + strideX + reloadShiftX + slideShiftX + state.swayYaw * 0.42;
  out.posOffsetY =
    breathY +
    strideY +
    airLiftY +
    state.landingDip +
    reloadDropY +
    slideDropY +
    switchDipY +
    state.swayPitch * 0.35;
  out.posOffsetZ = input.weaponKickZ * recoilProf.kickZScale;

  out.rotOffsetX =
    input.recoilPitchOffset * recoilProf.pitchRadScale +
    pumpPitchPulse +
    airPitchX +
    state.landingDip * 1.15 +
    state.swayPitch +
    reloadPitchX +
    slidePitchX +
    switchPitchX;
  out.rotOffsetY = state.swayYaw + reloadYawY;
  out.rotOffsetZ =
    breathRoll +
    strideRoll +
    state.strafeRoll +
    crouchRollZ +
    inspectRollZ +
    slideRollZ +
    sniperBoltRoll +
    reloadRollZ +
    switchRollZ;

  out.adsBlend = state.adsBlend;
  out.sprintBlend = state.sprintBlend;
  out.slideBlend = state.slideBlend;
  out.switchProgress = switchCurve;
  out.landingImpact = Math.min(1, Math.abs(state.landingDip) / 0.045);
  out.wristRecoilPitch = kickNorm * recoilProf.wristPitchImpulse;
  out.elbowDriveBack = kickNorm * recoilProf.elbowDriveBack;
  out.triggerSqueeze = state.triggerSqueeze;
  out.leftHandReloadRollZ = leftHandReloadRollZ;
  out.leftHandReloadPitchX = leftHandReloadPitchX;

  state.lastWeaponId = input.weaponId;
  return out;
}
