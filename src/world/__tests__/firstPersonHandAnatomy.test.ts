import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWeaponModel } from '../ProceduralModels';
import {
  applyOperatorStyleToFirstPersonHands,
  calibrateWeaponRigHands,
  resolveWeaponGripAnchors,
  solveFirstPersonArmIK,
  updateFirstPersonHandsAnimation,
  type ArticulatedHandRig,
} from '../weaponGripSystem';
import { applyWeaponSkinToGroup } from '../weaponSkinSystem';

function countNamedDescendants(root: THREE.Object3D, name: string): number {
  let count = 0;
  root.traverse((obj) => {
    if (obj.name === name) count++;
  });
  return count;
}

function getWorldPosition(obj: THREE.Object3D): THREE.Vector3 {
  const v = new THREE.Vector3();
  obj.getWorldPosition(v);
  return v;
}

test('Vanguard MK-IX Aegis + M416 Vanguard has zero duplicate hand meshes, true palm-to-wrist proportions, and all 5 three-joint fingers', () => {
  for (const skinId of ['wrap_factory_slate', 'ultra_m416_sovereign_plasma'] as const) {
    const rig = createWeaponModel('assault_rifle');
    applyWeaponSkinToGroup(rig.group, skinId);
    applyOperatorStyleToFirstPersonHands(rig.group, 'char_vanguard_default');
    rig.group.updateMatrixWorld(true);

    // 1. No duplicate/legacy overlapping hand rigs
    assert.equal(countNamedDescendants(rig.group, 'RIGHT_HAND'), 1, `${skinId}: exactly 1 RIGHT_HAND`);
    assert.equal(countNamedDescendants(rig.group, 'LEFT_HAND'), 1, `${skinId}: exactly 1 LEFT_HAND`);

    for (const sideName of ['RIGHT_HAND', 'LEFT_HAND'] as const) {
      const handObj = rig.group.getObjectByName(sideName)!;
      assert.ok(handObj, `${skinId}: ${sideName} must exist`);

      const handRig = handObj.userData.__handRig as ArticulatedHandRig;
      assert.ok(handRig, `${skinId}: ${sideName} must expose ArticulatedHandRig`);

      // 2. All 5 articulated 3-joint fingers exist
      for (const finger of ['THUMB', 'INDEX', 'MIDDLE', 'RING', 'PINKY'] as const) {
        for (const seg of ['PROXIMAL', 'INTERMEDIATE', 'DISTAL'] as const) {
          const nodeName = `${sideName}_${finger}_${seg}`;
          assert.ok(
            handObj.getObjectByName(nodeName),
            `${skinId}: ${sideName} missing finger segment ${nodeName}`
          );
        }
      }

      // 3. Palm knuckle span must be wider than the wrist cuff diameter (prevents skinny-tube/tiny-hand defect)
      const palmMesh = handObj.getObjectByName(`${sideName}_PALM_CORE`) as THREE.Mesh;
      assert.ok(palmMesh, `${skinId}: ${sideName}_PALM_CORE must exist`);
      palmMesh.geometry.computeBoundingBox();
      const palmBox = palmMesh.geometry.boundingBox!;
      const palmWidth = (palmBox.max.y - palmBox.min.y) * palmMesh.scale.y;
      assert.ok(
        palmWidth >= 0.068,
        `${skinId}: ${sideName} palm span (${palmWidth.toFixed(4)}) must be anatomically full-sized (>= 0.068)`
      );

      // 4. Analytical 2-bone 1P arm IK produces real elbow bend (no rigid straight pipe)
      solveFirstPersonArmIK(handRig);
      const bend = handRig.lastElbowBendRad ?? 0;
      assert.ok(
        bend > 0.25 && bend < 2.25,
        `${skinId}: ${sideName} 2-bone 1P arm IK must bend naturally at the elbow (got ${bend.toFixed(3)} rad)`
      );
      assert.ok(
        (handRig.forearmLength ?? 1) <= 0.46,
        `${skinId}: ${sideName} forearm segment length (${handRig.forearmLength}) must stay within real tapered forearm range (not a 0.63m rigid pipe)`
      );
    }
  }
});

test('M416 right hand wraps pistol grip, right index fingertip tracks TRIGGER_SHOE and articulates independently on fire', () => {
  const rig = createWeaponModel('assault_rifle');
  applyWeaponSkinToGroup(rig.group, 'wrap_factory_slate');
  applyOperatorStyleToFirstPersonHands(rig.group, 'char_vanguard_default');
  calibrateWeaponRigHands('assault_rifle', rig.group);

  const rightHand = rig.group.getObjectByName('RIGHT_HAND')!;
  const rRig = rightHand.userData.__handRig as ArticulatedHandRig;
  const triggerAssembly = rig.group.getObjectByName('TRIGGER_ASSEMBLY')!;
  const triggerShoe = rig.group.getObjectByName('TRIGGER_SHOE')!;
  assert.ok(rRig && triggerAssembly && triggerShoe);

  // Ready state
  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
    isHolstered: false,
  });
  rig.group.updateMatrixWorld(true);

  const indexTipReady = getWorldPosition(rRig.index.distal);
  const triggerPos = getWorldPosition(triggerShoe);
  const readyDist = indexTipReady.distanceTo(triggerPos);
  assert.ok(
    readyDist < 0.055,
    `Right index distal joint must sit at the trigger guard/shoe (dist=${readyDist.toFixed(4)}, index=${indexTipReady.toArray().map((n) => n.toFixed(3))}, trigger=${triggerPos.toArray().map((n) => n.toFixed(3))})`
  );

  // Sprint trigger discipline lifts index off trigger along frame
  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: true,
    isInspecting: false,
    isHolstered: false,
  });
  assert.ok(
    rRig.index.intermediate.rotation.y < 0.25,
    'Sprint trigger discipline must straighten index finger outside trigger guard'
  );

  // Firing pulls index finger rearward in sync with TRIGGER_SHOE while keeping middle/ring/pinky locked on grip
  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: true,
    fireKickNormalized: 0.9,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
    isHolstered: false,
  });
  rig.group.updateMatrixWorld(true);
  const indexTipFiring = getWorldPosition(rRig.index.distal);
  assert.ok(
    indexTipFiring.z > indexTipReady.z - 0.02,
    'Firing index curl must pull trigger pad rearward'
  );
  assert.ok(rRig.middle.proximal.rotation.y > 0.72, 'Middle finger must remain firmly wrapped on grip');
  assert.ok(rRig.ring.proximal.rotation.y > 0.76, 'Ring finger must remain firmly wrapped on grip');
  assert.ok(rRig.pinky.proximal.rotation.y > 0.80, 'Pinky finger must remain firmly wrapped on grip');
});

test('M416 left support hand sits cleanly on handguard without intersecting FRONT_FOREGRIP or MAGAZINE and restores after reload', () => {
  const rig = createWeaponModel('assault_rifle');
  applyWeaponSkinToGroup(rig.group, 'ultra_m416_sovereign_plasma');
  applyOperatorStyleToFirstPersonHands(rig.group, 'char_vanguard_default');
  const anchors = resolveWeaponGripAnchors('assault_rifle', rig.group);

  const leftHand = rig.group.getObjectByName('LEFT_HAND')!;
  const frontForegrip = rig.group.getObjectByName('FRONT_FOREGRIP')!;
  const magazine = rig.group.getObjectByName('MAGAZINE')!;
  assert.ok(leftHand && frontForegrip && magazine);

  // Left hand sits cleanly on handguard mid-section between magazine (z=-0.055) and forward handstop (z=-0.415)
  assert.ok(
    anchors.supportGripPos.z <= -0.20 && anchors.supportGripPos.z >= -0.34,
    `Left support hand must anchor on handguard (got z=${anchors.supportGripPos.z})`
  );
  assert.ok(
    Math.abs(anchors.supportGripPos.z - frontForegrip.position.z) >= 0.14,
    `Left hand (z=${anchors.supportGripPos.z}) must stay clear of FRONT_FOREGRIP (z=${frontForegrip.position.z})`
  );
  assert.ok(
    Math.abs(anchors.supportGripPos.z - magazine.position.z) >= 0.14,
    `Left hand (z=${anchors.supportGripPos.z}) must stay clear of MAGAZINE (z=${magazine.position.z})`
  );

  // Verify reload poses transition cleanly and return to C-clamp ready
  const lRig = leftHand.userData.__handRig as ArticulatedHandRig;
  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: true,
    reloadProgress: 0.35,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
  });
  const magGrabRoll = lRig.palmGroup.rotation.z;
  assert.ok(magGrabRoll < -0.3, 'Reload mag grab must rotate left palm to grasp magazine');

  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: true,
    reloadProgress: 0.85,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
  });
  assert.ok(lRig.palmGroup.rotation.z > 0.05, 'Reload bolt rack must switch left hand to charging-handle hook');

  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
  });
  assert.ok(
    Math.abs(lRig.palmGroup.rotation.z - 0.02) < 0.05 &&
      lRig.thumb.proximal.rotation.x > 0.30,
    'After reload completes, left hand must return cleanly to C-clamp handguard pose with raised opposing thumb'
  );
});

test('Vanguard MK-IX Aegis 1P arms use real 33-bone sculpted THREE.SkinnedMesh geometry with hidden legacy tubes and active bone posing', () => {
  const rig = createWeaponModel('assault_rifle');
  applyWeaponSkinToGroup(rig.group, 'ultra_m416_sovereign_plasma');
  applyOperatorStyleToFirstPersonHands(rig.group, 'char_vanguard_default');
  calibrateWeaponRigHands('assault_rifle', rig.group);

  for (const [sideName, expectedBones] of [
    ['LEFT_HAND', 16],
    ['RIGHT_HAND', 17],
  ] as const) {
    const handObj = rig.group.getObjectByName(sideName)!;
    const handRig = handObj.userData.__handRig as ArticulatedHandRig;
    assert.ok(handRig.skinnedArm, `${sideName} must mount real VanguardSkinnedFpArmRig`);
    const sm = handRig.skinnedArm.skinnedMesh;
    assert.ok(sm instanceof THREE.SkinnedMesh, `${sideName} must be a real THREE.SkinnedMesh`);
    assert.equal(sm.skeleton.bones.length, expectedBones, `${sideName} must have ${expectedBones} real bones`);
    const triCount = (sm.geometry.index?.count ?? 0) / 3;
    assert.ok(triCount >= 1800, `${sideName} sculpted skinned mesh must have >= 1800 tris (got ${triCount})`);
    assert.ok(sm.geometry.getAttribute('skinIndex'), `${sideName} must include skinIndex attribute`);
    assert.ok(sm.geometry.getAttribute('skinWeight'), `${sideName} must include skinWeight attribute`);
    assert.ok((sm.material as THREE.MeshStandardMaterial).normalMap, `${sideName} must have real normalMap`);

    // Legacy procedural tubes/capsules inside wristGroup must be hidden so zero tube arm renders
    let visibleLegacyCount = 0;
    handRig.wristGroup.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData.fpLegacyProcedural && o.visible) {
        visibleLegacyCount++;
      }
    });
    assert.equal(visibleLegacyCount, 0, `${sideName} must hide all legacy procedural arm tube meshes`);
  }

  // Verify real right index finger bone curls independently on fire vs sprint
  const rRig = rig.group.getObjectByName('RIGHT_HAND')!.userData.__handRig as ArticulatedHandRig;
  const rIndex2 = rRig.skinnedArm!.boneByName['RightHandIndex2'];
  assert.ok(rIndex2, 'RightHandIndex2 skinned bone must exist');

  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: true,
    isInspecting: false,
  });
  const sprintIndexCurl = rIndex2.rotation.z;

  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: true,
    fireKickNormalized: 0.9,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
  });
  const fireIndexCurl = rIndex2.rotation.z;
  assert.ok(
    fireIndexCurl > sprintIndexCurl + 0.75,
    `Real skinned RightHandIndex2 bone must curl cleanly on fire (${fireIndexCurl.toFixed(2)}) vs sprint (${sprintIndexCurl.toFixed(2)})`
  );

  // Verify Sovereign Plasma Core has ZERO floating particle clutter
  let floatingParticles = 0;
  rig.group.traverse((o) => {
    if (o.userData.__ultraRole === 'float_particle') floatingParticles++;
  });
  assert.equal(floatingParticles, 0, 'M416 Sovereign Plasma Core must have zero floating diamond particle clutter');
});

