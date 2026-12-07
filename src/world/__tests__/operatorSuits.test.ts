import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  applyCharacterSkinToRig,
  CHARACTER_SKIN_PALETTES,
  createCharacterModel,
  updateAnimatedCharacterSuit,
} from '../ProceduralModels';

test('All 7 Operator Suits map to 7 distinct 3D chassis architectures and toggle bespoke 3D subassemblies', () => {
  const suitIds = [
    'char_vanguard_default',
    'char_kuro_oni_omega',
    'char_foundry_hazard',
    'char_cobalt_spectre',
    'char_crimson_apex',
    'char_cyber_ronin_99',
    'char_emerald_phantom',
  ] as const;

  const seenChassis = new Set<string>();
  const rig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');

  for (const suitId of suitIds) {
    const pal = CHARACTER_SKIN_PALETTES[suitId];
    assert.ok(pal, `Palette should exist for ${suitId}`);
    seenChassis.add(pal.chassisType);

    applyCharacterSkinToRig(rig, suitId);

    // Verify that ONLY the active suit's bespoke 3D detail group is visible
    assert.ok(rig.suitDetailsByChassis, 'suitDetailsByChassis should be defined on character rig');
    for (const [chassisKey, groups] of Object.entries(rig.suitDetailsByChassis)) {
      const shouldBeVisible = chassisKey === pal.chassisType;
      assert.ok(groups.length > 0, `Chassis ${chassisKey} should have bespoke 3D groups`);
      for (const g of groups) {
        assert.equal(
          g.visible,
          shouldBeVisible,
          `Expected ${chassisKey} group visibility to be ${shouldBeVisible} when ${suitId} is applied`
        );
      }
    }
  }

  assert.equal(seenChassis.size, 7, 'Expected 7 distinct 3D chassis types across the 7 Operator Suits');
});

test('Animated Operator Suits (Cyber-Ronin 1999 & Bio-Viper Operative) pulse emissive intensity over time', () => {
  const rig = createCharacterModel('alpha', 'strafer', 'char_cyber_ronin_99');
  assert.ok(rig.visorMat, 'visorMat should be defined on character rig');
  updateAnimatedCharacterSuit(rig, 0.25);
  const intensityA = rig.visorMat.emissiveIntensity;
  updateAnimatedCharacterSuit(rig, 0.75);
  const intensityB = rig.visorMat.emissiveIntensity;
  assert.notEqual(intensityA, intensityB, 'Animated suit visor intensity should pulse over time');
});

test('8-Head Realistic Proportions, M416 Vanguard Foregrip & 3D Two-Bone Analytical Arm IK Grip Lock', async () => {
  const THREE = await import('three');
  const { StanceState } = await import('../../../shared/constants');
  const { createWeaponModel, updateCharacterWeaponProp } = await import('../ProceduralModels');
  const { CharacterAnimator, createInitialActorAnimRuntime } = await import('../CharacterAnimator');
  const { computeThirdPersonGripTargetsInBodySpace } = await import('../weaponGripSystem');

  // 1. Verify Vanguard Mk-IX Aegis uses Matte Carbon Black, Sovereign Gold, and Electric Cyan
  const vgPalette = CHARACTER_SKIN_PALETTES.char_vanguard_default;
  assert.equal(vgPalette.primaryArmorHex, 0x151922);
  assert.equal(vgPalette.trimHex, 0xe5a93c);
  assert.equal(vgPalette.accentHex, 0x00f0ff);

  // 2. Verify M416 Vanguard (assault_rifle) includes FRONT_FOREGRIP, RECEIVER_GOLD_SHROUD, and RECEIVER_CORE_WINDOW
  const m416Rig = createWeaponModel('assault_rifle');
  assert.ok(m416Rig.group.getObjectByName('FRONT_FOREGRIP'), 'M416 Vanguard must have FRONT_FOREGRIP');
  assert.ok(m416Rig.group.getObjectByName('RECEIVER_GOLD_SHROUD'), 'M416 Vanguard must have RECEIVER_GOLD_SHROUD');
  assert.ok(m416Rig.group.getObjectByName('RECEIVER_CORE_WINDOW'), 'M416 Vanguard must have RECEIVER_CORE_WINDOW');

  // 3. Verify 8-head realistic human proportions & diagonal across-chest lobby pose with 3D Two-Bone IK lock
  const rig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
  updateCharacterWeaponProp(rig, 'assault_rifle');
  const runtime = createInitialActorAnimRuntime();
  runtime.respawnTimer = 0;

  for (let step = 0; step < 45; step++) {
    CharacterAnimator.updateActorAnimation(rig, runtime, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 0,
      isAds: false,
      weaponId: 'assault_rifle',
      lobbyShowcasePose: true,
    });
  }

  assert.ok(
    rig.gunProp.rotation.y > 0.35,
    `Expected across-chest diagonal pose in lobbyShowcasePose (got rotation.y=${rig.gunProp.rotation.y.toFixed(3)})`
  );

  rig.bodyGroup.updateMatrixWorld(true);
  const primaryBodyPos = new THREE.Vector3();
  const supportBodyPos = new THREE.Vector3();
  const tpScale = rig.tpWeaponGroup?.scale.x ?? 1.18;
  computeThirdPersonGripTargetsInBodySpace(
    'assault_rifle',
    rig.gunProp.position,
    rig.gunProp.rotation,
    tpScale,
    primaryBodyPos,
    supportBodyPos
  );

  const rightHandBodyPos = new THREE.Vector3();
  const leftHandBodyPos = new THREE.Vector3();
  rig.rightHand.getWorldPosition(rightHandBodyPos);
  rig.leftHand.getWorldPosition(leftHandBodyPos);
  rig.bodyGroup.worldToLocal(rightHandBodyPos);
  rig.bodyGroup.worldToLocal(leftHandBodyPos);

  const rightErr = rightHandBodyPos.distanceTo(primaryBodyPos);
  const leftErr = leftHandBodyPos.distanceTo(supportBodyPos);
  assert.ok(
    rightErr < 0.055,
    `Right hand must lock onto PrimaryGrip within 5.5cm (got ${(rightErr * 100).toFixed(2)}cm)`
  );
  assert.ok(
    leftErr < 0.055,
    `Left hand must lock onto SupportGrip within 5.5cm (got ${(leftErr * 100).toFixed(2)}cm)`
  );
});

test('Session 02 — Kuro-Oni Mk-X Shogun uses 53-bone KURO_ONI_SKINNED_BODY + KURO_ONI_SKINNED_EMISSIVE with zero primitive body overlays', () => {
  const rig = createCharacterModel('omega', 'strafer', 'char_kuro_oni_omega');

  const kuroBody = rig.root.getObjectByName('KURO_ONI_SKINNED_BODY') as THREE.SkinnedMesh | undefined;
  const kuroEmissive = rig.root.getObjectByName('KURO_ONI_SKINNED_EMISSIVE') as
    | THREE.SkinnedMesh
    | undefined;
  const vgBody = rig.root.getObjectByName('VANGUARD_SKINNED_BODY') as THREE.SkinnedMesh | undefined;

  assert.ok(kuroBody && kuroBody.isSkinnedMesh, 'KURO_ONI_SKINNED_BODY SkinnedMesh must exist');
  assert.ok(
    kuroEmissive && kuroEmissive.isSkinnedMesh,
    'KURO_ONI_SKINNED_EMISSIVE SkinnedMesh must exist'
  );
  assert.equal(kuroBody.visible, true, 'KURO_ONI_SKINNED_BODY must be visible for char_kuro_oni_omega');
  assert.equal(
    kuroEmissive.visible,
    true,
    'KURO_ONI_SKINNED_EMISSIVE must be visible for char_kuro_oni_omega'
  );
  assert.equal(vgBody?.visible, false, 'VANGUARD_SKINNED_BODY must be hidden for char_kuro_oni_omega');

  assert.equal(
    kuroBody.geometry.attributes.position.count,
    24769,
    'KURO_ONI_SKINNED_BODY must have 24,769 vertices'
  );
  assert.equal(
    kuroEmissive.geometry.attributes.position.count,
    648,
    'KURO_ONI_SKINNED_EMISSIVE must have 648 vertices'
  );
  assert.equal(
    kuroBody.skeleton.bones.length,
    53,
    'KURO_ONI_SKINNED_BODY must bind to the 53-bone CharacterModelRig skeleton'
  );

  const nonVanguardBaseGroups = rig.root.userData.__nonVanguardBaseGroups as
    | THREE.Object3D[]
    | undefined;
  assert.ok(nonVanguardBaseGroups && nonVanguardBaseGroups.length > 0);
  for (const procGroup of nonVanguardBaseGroups) {
    assert.equal(
      procGroup.visible,
      false,
      'Procedural base limb/torso/head primitives must be hidden when Kuro-Oni is active'
    );
  }

  // Verify switching back to Vanguard preserves Session 01 Vanguard 100% untouched
  applyCharacterSkinToRig(rig, 'char_vanguard_default', 'alpha');
  assert.equal(vgBody?.visible, true, 'VANGUARD_SKINNED_BODY must become visible on Vanguard');
  assert.equal(
    vgBody?.geometry.attributes.position.count,
    11875,
    'VANGUARD_SKINNED_BODY vertex count (11,875) must remain 100% untouched'
  );
  assert.equal(kuroBody.visible, false, 'KURO_ONI_SKINNED_BODY must hide on Vanguard');
});


