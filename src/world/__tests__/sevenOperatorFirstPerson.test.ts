import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ALL_SEVEN_FP_OPERATOR_IDS,
  disposeOperatorFpArmPbrSuite,
  getCachedFpPbrOperatorIds,
  getOperatorFpArmPbrSuite,
  normalizeFirstPersonOperatorId,
  OPERATOR_FP_PALETTE_SPECS,
  type FirstPersonOperatorId,
} from '../operatorFirstPersonArmKits';
import {
  createVanguardSkinnedFpArm,
  getHydratedOperatorKitIds,
  poseSkinnedFpFingers,
  solveSkinnedFpArmIK,
} from '../vanguardFirstPersonArmsAsset';
import {
  applyOperatorStyleToFirstPersonHands,
  calibrateWeaponRigHands,
  updateFirstPersonHandsAnimation,
} from '../weaponGripSystem';
import {
  createFirstPersonAnimOutput,
  createFirstPersonAnimState,
  stepFirstPersonAnimController,
  type FirstPersonAnimInput,
} from '../firstPersonAnimController';
import { createWeaponModel } from '../ProceduralModels';
import type { WeaponId } from '../../../shared/weapons';

function makeInput(overrides: Partial<FirstPersonAnimInput> = {}): FirstPersonAnimInput {
  return {
    dt: 1 / 60,
    nowSec: 1.0,
    weaponId: 'assault_rifle',
    horizSpeed: 0,
    velX: 0,
    velY: 0,
    velZ: 0,
    yaw: 0,
    pitch: 0,
    isGrounded: true,
    isSprinting: false,
    isCrouching: false,
    isSliding: false,
    isAds: false,
    isReloading: false,
    reloadProgress: 0,
    isFiring: false,
    weaponKickZ: 0,
    recoilPitchOffset: 0,
    weaponSwitchRemainingSec: 0,
    weaponSwitchDurationSec: 0.24,
    inspectRemainingSec: 0,
    isHolstered: false,
    reducedMotion: false,
    sinceFireSec: 5.0,
    ...overrides,
  };
}

describe('Seven-Operator First-Person Master Reconstruction', () => {
  it('lazily hydrates ONLY the active operator initially and builds 7 genuinely distinct forearm kits & PBR suites on demand', () => {
    disposeOperatorFpArmPbrSuite();
    assert.equal(getCachedFpPbrOperatorIds().length, 0);

    const rig = createWeaponModel('assault_rifle');
    const leftHand = rig.group.getObjectByName('LEFT_HAND')!;
    const rightHand = rig.group.getObjectByName('RIGHT_HAND')!;
    const lSkinned = leftHand.userData.__handRig.skinnedArm;
    const rSkinned = rightHand.userData.__handRig.skinnedArm;
    assert.ok(lSkinned && rSkinned);

    // Strict lazy hydration: only Vanguard is hydrated initially
    assert.deepEqual(getHydratedOperatorKitIds(lSkinned), ['char_vanguard_default']);
    assert.deepEqual(getHydratedOperatorKitIds(rSkinned), ['char_vanguard_default']);
    assert.deepEqual(getCachedFpPbrOperatorIds(), ['char_vanguard_default']);

    // Bio-Viper alias normalizes cleanly to char_emerald_phantom
    assert.equal(normalizeFirstPersonOperatorId('char_bio_viper'), 'char_emerald_phantom');

    const kitNamesSeen = new Set<string>();
    const kitTagsSeen = new Set<string>();
    const pbrSignaturesSeen = new Set<string>();

    for (const opId of ALL_SEVEN_FP_OPERATOR_IDS) {
      applyOperatorStyleToFirstPersonHands(rig.group, opId);

      assert.equal(lSkinned.activeOperatorId, opId);
      assert.equal(rSkinned.activeOperatorId, opId);

      // Verify exactly ONE operator forearm kit is visible on each arm at any moment
      const visibleLeftKits: THREE.Group[] = [];
      const visibleRightKits: THREE.Group[] = [];
      for (const k of Object.keys(lSkinned.operatorKits) as FirstPersonOperatorId[]) {
        const g = lSkinned.operatorKits[k];
        if (g?.visible) visibleLeftKits.push(g);
      }
      for (const k of Object.keys(rSkinned.operatorKits) as FirstPersonOperatorId[]) {
        const g = rSkinned.operatorKits[k];
        if (g?.visible) visibleRightKits.push(g);
      }
      assert.equal(visibleLeftKits.length, 1, `${opId}: exactly 1 visible left forearm kit`);
      assert.equal(visibleRightKits.length, 1, `${opId}: exactly 1 visible right forearm kit`);

      const activeLeftKit = visibleLeftKits[0];
      assert.ok(activeLeftKit.children.length >= 4, `${opId}: left kit must have sculpted multi-part geometry`);
      kitNamesSeen.add(activeLeftKit.name);
      kitTagsSeen.add(String(activeLeftKit.userData.fpKitTag));

      // Verify zero floating meshes attached to handBone/fingers
      const handMeshes: string[] = [];
      lSkinned.handBone.traverse((o: THREE.Object3D) => {
        if (o instanceof THREE.Mesh) handMeshes.push(o.name);
      });
      rSkinned.handBone.traverse((o: THREE.Object3D) => {
        if (o instanceof THREE.Mesh) handMeshes.push(o.name);
      });
      assert.deepEqual(handMeshes, [], `${opId}: zero floating geometric meshes on hand/finger bones`);

      // Verify unique PBR suite per operator
      const pbr = getOperatorFpArmPbrSuite(opId);
      const spec = OPERATOR_FP_PALETTE_SPECS[opId];
      assert.equal(lSkinned.material.map, pbr.albedoMap);
      assert.equal(rSkinned.material.map, pbr.albedoMap);
      pbrSignaturesSeen.add(
        `${spec.sleeveRgb.r},${spec.sleeveRgb.g},${spec.sleeveRgb.b}|${spec.armorMainRgb.r},${spec.armorMainRgb.g},${spec.armorMainRgb.b}|${spec.knuckleRgb.r},${spec.knuckleRgb.g},${spec.knuckleRgb.b}`
      );
    }

    assert.equal(kitNamesSeen.size, 7, 'All 7 operators must have distinct 3D forearm kit hierarchies');
    assert.equal(kitTagsSeen.size, 7, 'All 7 operators must have distinct kit tags');
    assert.equal(pbrSignaturesSeen.size, 7, 'All 7 operators must have distinct sleeve/armor/knuckle PBR palettes');
    assert.equal(getCachedFpPbrOperatorIds().length, 7);
  });

  it('blends fingers, hand orientation, and Combat Slide smoothly without snapping across Idle -> Fire -> Reload -> Aim -> Sprint -> Slide', () => {
    const rightArm = createVanguardSkinnedFpArm('right');
    const leftArm = createVanguardSkinnedFpArm('left');

    // Start in sprint trigger-discipline pose
    poseSkinnedFpFingers(rightArm, 'sprint', 0);
    const sprintIdxZ = rightArm.boneByName['RightHandIndex2'].rotation.z;
    assert.ok(sprintIdxZ < 0.1, 'Sprint pose straightens trigger finger');

    // Step 1 frame (dt=1/60) into firing -> damped intermediate value (smooth, NOT instant full snap!)
    poseSkinnedFpFingers(rightArm, 'firing', 1.0, 1 / 60);
    const step1IdxZ = rightArm.boneByName['RightHandIndex2'].rotation.z;
    assert.ok(
      step1IdxZ > sprintIdxZ + 0.05 && step1IdxZ < 0.85,
      `1 frame of firing should smoothly ramp index curl (got ${step1IdxZ.toFixed(3)})`
    );

    // Step 12 frames -> converges cleanly onto full firing squeeze
    for (let i = 0; i < 12; i++) {
      poseSkinnedFpFingers(rightArm, 'firing', 1.0, 1 / 60);
    }
    const convergedIdxZ = rightArm.boneByName['RightHandIndex2'].rotation.z;
    assert.ok(
      convergedIdxZ > 0.85,
      `Converged firing index curl should reach full trigger squeeze (got ${convergedIdxZ.toFixed(3)})`
    );

    // Smooth left-hand IK orientation transition from reload_mag_grab -> support_c_clamp
    const palmPos = new THREE.Vector3(-0.03, -0.02, -0.22);
    solveSkinnedFpArmIK(leftArm, palmPos, palmPos, 0, undefined, 'c_clamp_handguard', 0, 'reload_mag_grab');
    const magHandQuat = leftArm.lastHandQuat.clone();
    solveSkinnedFpArmIK(leftArm, palmPos, palmPos, 0, undefined, 'c_clamp_handguard', 0, 'support_c_clamp', 1 / 60);
    const midBlendAngle = magHandQuat.angleTo(leftArm.lastHandQuat);
    for (let i = 0; i < 20; i++) {
      solveSkinnedFpArmIK(leftArm, palmPos, palmPos, 0, undefined, 'c_clamp_handguard', 0, 'support_c_clamp', 1 / 60);
    }
    const fullAngle = magHandQuat.angleTo(leftArm.lastHandQuat);
    assert.ok(
      midBlendAngle > 0.02 && midBlendAngle < fullAngle * 0.7,
      `Left hand orientation should smoothly slerp from reload to support grip (1-frame=${midBlendAngle.toFixed(3)}, full=${fullAngle.toFixed(3)})`
    );

    // Smooth Combat Slide blending in FirstPersonAnimController
    const animState = createFirstPersonAnimState('assault_rifle');
    const animOut = createFirstPersonAnimOutput();
    stepFirstPersonAnimController(animState, makeInput({ nowSec: 1.0 }), animOut);
    assert.equal(animOut.slideBlend, 0);

    // Enter slide -> smoothly ramps slideBlend and cants weapon cleanly without snapping
    stepFirstPersonAnimController(
      animState,
      makeInput({ nowSec: 1.016, isSliding: true, horizSpeed: 9.2 }),
      animOut
    );
    const slideFrame1 = animOut.slideBlend;
    assert.equal(animOut.mode, 'slide');
    assert.ok(slideFrame1 > 0.05 && slideFrame1 < 0.45, `Slide should ramp smoothly (frame1=${slideFrame1.toFixed(3)})`);

    for (let i = 0; i < 25; i++) {
      stepFirstPersonAnimController(
        animState,
        makeInput({ nowSec: 1.032 + i / 60, isSliding: true, horizSpeed: 8.5 }),
        animOut
      );
    }
    assert.ok(animOut.slideBlend > 0.9, 'Slide blend should settle cleanly during full slide');
    assert.ok(animOut.rotOffsetZ < -0.14 && animOut.posOffsetY < -0.015, 'Slide applies tactical cant & drop');

    // Exit slide -> recovers smoothly back toward 0
    for (let i = 0; i < 30; i++) {
      stepFirstPersonAnimController(
        animState,
        makeInput({ nowSec: 1.6 + i / 60, isSliding: false, horizSpeed: 0 }),
        animOut
      );
    }
    assert.ok(animOut.slideBlend < 0.05, 'Slide blend recovers cleanly to ready');
  });

  it('mounts standardized grip & alignment sockets across all major weapon categories for multi-weapon extensibility', () => {
    const categorySamples: WeaponId[] = [
      'assault_rifle', // Assault Rifle (M416 Vanguard)
      'smg', // SMG
      'shotgun', // Shotgun
      'sniper_rifle', // Sniper
      'precision_rifle', // DMR
      'service_pistol', // Pistol
      'm249', // LMG
      'rgs50', // Launcher
      'crossbow', // Bow / Crossbow
      'plasma_rifle', // Special / Experimental
    ];

    for (const id of categorySamples) {
      const rig = createWeaponModel(id);
      calibrateWeaponRigHands(id, rig.group, rig.baseLeftHandPos);

      for (const socketName of [
        'PrimaryGripTarget',
        'SupportGripTarget',
        'TriggerTarget',
        'MuzzleSocket',
        'ADSAlignmentTarget',
        'WeaponAnimationRoot',
      ]) {
        assert.ok(
          rig.group.getObjectByName(socketName),
          `${id} must expose standardized socket ${socketName}`
        );
      }

      // Verify animation update runs cleanly with dt for every weapon category & operator
      applyOperatorStyleToFirstPersonHands(rig.group, 'char_cyber_ronin_99');
      updateFirstPersonHandsAnimation(id, rig.group, {
        isFiring: true,
        fireKickNormalized: 0.7,
        isReloading: false,
        reloadProgress: 0,
        isAds: true,
        isSprinting: false,
        isInspecting: false,
        triggerSqueeze: 0.8,
        dt: 1 / 60,
      });

      const rHand = rig.group.getObjectByName('RIGHT_HAND')!;
      const lHand = rig.group.getObjectByName('LEFT_HAND')!;
      assert.ok(Number.isFinite(rHand.position.x) && Number.isFinite(lHand.position.z));
    }
  });
});
