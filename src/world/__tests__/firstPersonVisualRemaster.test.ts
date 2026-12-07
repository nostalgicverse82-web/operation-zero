import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWeaponModel } from '../ProceduralModels';
import {
  applyOperatorStyleToFirstPersonHands,
  FP_OPERATOR_HAND_THEMES,
  resolveWeaponGripAnchors,
  updateFirstPersonHandsAnimation,
  type ArticulatedHandRig,
} from '../weaponGripSystem';
import { applyWeaponSkinToGroup, ULTRA_LEGENDARY_ATTACHMENT_NAME } from '../weaponSkinSystem';
import { buildNeonFoundryRemaster } from '../NeonFoundryRemaster';
import { NEON_FOUNDRY_MAP } from '../../../shared/mapData';
import type { WeaponId } from '../../../shared/weapons';

test('First-person left and right arms extend continuously into elbow and upper-arm sleeves with zero floating stubs', () => {
  const rig = createWeaponModel('assault_rifle');
  const leftHand = rig.group.getObjectByName('LEFT_HAND')!;
  const rightHand = rig.group.getObjectByName('RIGHT_HAND')!;
  assert.ok(leftHand && rightHand, 'M416 must contain both LEFT_HAND and RIGHT_HAND');

  for (const [label, hand] of [
    ['LEFT_HAND', leftHand],
    ['RIGHT_HAND', rightHand],
  ] as const) {
    const axis = hand.getObjectByName(`${label}_FOREARM_AXIS`);
    const elbowGuard = hand.getObjectByName(`${label}_ELBOW_GUARD`);
    const upperSleeve = hand.getObjectByName(`${label}_UPPER_ARM_SLEEVE`);
    assert.ok(axis, `${label}: FOREARM_AXIS must exist`);
    assert.ok(elbowGuard, `${label}: sculpted ELBOW_GUARD transition must exist`);
    assert.ok(upperSleeve, `${label}: continuous UPPER_ARM_SLEEVE must exist`);
    assert.ok(
      upperSleeve.position.z >= 0.42,
      `${label}: upper arm continuation must extend well past lower viewport boundary (got z=${upperSleeve.position.z})`
    );
  }
});

test('Vanguard MK-IX Aegis and Kuro-Oni MK-X Shogun apply distinct 1P glove chassis, gold/crimson trim, and cyan/crimson accents', () => {
  assert.equal(FP_OPERATOR_HAND_THEMES.char_vanguard_default.chassisStyle, 'vanguard');
  assert.equal(FP_OPERATOR_HAND_THEMES.char_vanguard_default.emissiveColor, 0x22d3ee);
  assert.ok(FP_OPERATOR_HAND_THEMES.char_vanguard_default.trimMetalness >= 0.9);

  assert.equal(FP_OPERATOR_HAND_THEMES.char_kuro_oni_omega.chassisStyle, 'kuro_oni');
  assert.equal(FP_OPERATOR_HAND_THEMES.char_kuro_oni_omega.armorColor, 0xa61626);
  assert.equal(FP_OPERATOR_HAND_THEMES.char_kuro_oni_omega.emissiveColor, 0xff223e);

  const rig = createWeaponModel('assault_rifle');
  const leftHand = rig.group.getObjectByName('LEFT_HAND')!;
  const vgVambrace = leftHand.getObjectByName('LEFT_HAND_VANGUARD_VAMBRACE')!;
  const kuroGauntlet = leftHand.getObjectByName('LEFT_HAND_KURO_ONI_GAUNTLET')!;
  assert.ok(vgVambrace && kuroGauntlet);

  applyOperatorStyleToFirstPersonHands(rig.group, 'char_vanguard_default');
  assert.equal(vgVambrace.visible, true);
  assert.equal(kuroGauntlet.visible, false);

  applyOperatorStyleToFirstPersonHands(rig.group, 'char_kuro_oni_omega');
  assert.equal(vgVambrace.visible, false);
  assert.equal(kuroGauntlet.visible, true);
});

test('Right trigger index finger articulates independently from grip fingers and syncs with TRIGGER_SHOE, while holster opens hands naturally', () => {
  const rig = createWeaponModel('assault_rifle');
  const rightHand = rig.group.getObjectByName('RIGHT_HAND')!;
  const rRig = rightHand.userData.__handRig as ArticulatedHandRig;
  const triggerShoe = rig.group.getObjectByName('TRIGGER_SHOE')!;
  assert.ok(rRig && triggerShoe);

  // Rest state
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
  const restIndexMidY = rRig.index.intermediate.rotation.y;
  const restMiddleMidY = rRig.middle.intermediate.rotation.y;
  const restTriggerX = triggerShoe.rotation.x;

  // Firing state
  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: true,
    fireKickNormalized: 0.95,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
    isHolstered: false,
  });
  const fireIndexDelta = Math.abs(rRig.index.intermediate.rotation.y - restIndexMidY);
  const fireMiddleDelta = Math.abs(rRig.middle.intermediate.rotation.y - restMiddleMidY);
  assert.ok(
    fireIndexDelta > 0.30,
    `Trigger index finger must visibly pull during firing (delta=${fireIndexDelta.toFixed(3)})`
  );
  assert.ok(
    fireIndexDelta > fireMiddleDelta * 4,
    `Index trigger pull (${fireIndexDelta.toFixed(3)}) must be independent of grip fingers (${fireMiddleDelta.toFixed(3)})`
  );
  assert.ok(
    triggerShoe.rotation.x > restTriggerX + 0.30,
    'Physical TRIGGER_SHOE must rotate rearward in sync with index finger'
  );

  // Holstered open-hand state
  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
    isHolstered: true,
  });
  assert.ok(
    rRig.middle.intermediate.rotation.y < restMiddleMidY * 0.4,
    'Holstered empty hands must relax into natural open finger curvature'
  );
});

test('M416 Factory mechanical detail upgrade preserves clean Factory finish, Ultra Legendary compatibility, and multi-category grip anchors', () => {
  const m416 = createWeaponModel('assault_rifle');
  applyWeaponSkinToGroup(m416.group, 'wrap_factory_slate');
  for (const partName of [
    'BOLT_CATCH_PADDLE',
    'FIRE_SELECTOR_LEVER',
    'HANDGUARD_CLAMP_BLOCK',
    'RECEIVER_SPLIT_SEAM',
    'FRONT_FOREGRIP',
    'TRIGGER_SHOE',
  ]) {
    assert.ok(m416.group.getObjectByName(partName), `M416 must include ${partName}`);
  }

  // Ultra Legendary compatibility intact
  applyWeaponSkinToGroup(m416.group, 'ultra_m416_sovereign_plasma');
  assert.ok(m416.group.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_NAME));

  // Verify distinct weapon-category grip anchors across rifle, SMG, shotgun, sniper, pistol, launcher
  const categories: WeaponId[] = ['assault_rifle', 'smg', 'shotgun', 'sniper_rifle', 'g18', 'rgs50'];
  for (const wId of categories) {
    const rig = createWeaponModel(wId);
    const anchors = resolveWeaponGripAnchors(wId, rig.group);
    assert.ok(
      anchors.primaryGripPos.distanceTo(anchors.supportGripPos) > 0.015,
      `${wId}: left and right grip sockets must be cleanly separated`
    );
  }
});

test('Neon Foundry remaster builds full-arena matte slate floor, pressure tanks, plasma columns, hazard panels, HVAC ceiling ducts, and panelled wall architecture', () => {
  const root = new THREE.Group();
  const kit = buildNeonFoundryRemaster(root, NEON_FOUNDRY_MAP, false);
  for (const name of [
    'FOUNDRY_METALLIC_FLOOR_PANELS',
    'FOUNDRY_WALKWAY_TRIM',
    'FOUNDRY_AVENUE_DRAIN_GRATES',
    'FOUNDRY_CONTACT_SHADOWS',
    'FOUNDRY_CEILING_SKYLIGHTS',
    'FOUNDRY_CEILING_HVAC_DUCTS',
    'FOUNDRY_WALL_PLINTHS',
    'FOUNDRY_WALL_SCONCES',
    'FOUNDRY_REACTOR_CYAN_HALO',
    'FOUNDRY_PLATFORM_PRESSURE_TANKS',
    'FOUNDRY_PLASMA_TOWER_COLUMNS',
    'FOUNDRY_CRATE_HAZARD_PANELS',
  ]) {
    assert.ok(kit.getObjectByName(name), `Neon Foundry must include ${name}`);
  }

  // Verify floor panels, walkway trim, and drain grates stay matte (low metalness) so RoomEnvironment never causes white floor glare
  for (const floorName of [
    'FOUNDRY_METALLIC_FLOOR_PANELS',
    'FOUNDRY_WALKWAY_TRIM',
    'FOUNDRY_AVENUE_DRAIN_GRATES',
  ]) {
    const obj = kit.getObjectByName(floorName) as THREE.Mesh;
    const mat = obj.material as THREE.MeshStandardMaterial;
    assert.ok(
      mat.metalness <= 0.25 && mat.roughness >= 0.72,
      `${floorName} must remain non-glaring matte slate (metalness=${mat.metalness}, roughness=${mat.roughness})`
    );
  }
});

test('Left hand includes octagonal wrist tech node and player-facing gameplay omits third-person/bare-hands HUD clutter', async () => {
  const rig = createWeaponModel('assault_rifle');
  const leftHand = rig.group.getObjectByName('LEFT_HAND')!;
  assert.ok(
    leftHand.getObjectByName('LEFT_HAND_WRIST_TECH_NODE'),
    'Vanguard/Kuro-Oni left forearm must mount the sculpted LEFT_HAND_WRIST_TECH_NODE'
  );

  const fs = await import('node:fs');
  const appSource = fs.readFileSync('src/App.tsx', 'utf8');
  assert.equal(
    appSource.includes('data-testid="hud-camera-perspective-btn"'),
    false,
    'Player-facing gameplay must not render the floating third-person camera toggle button'
  );
  assert.equal(
    appSource.includes('data-testid="hud-weapon-holster-btn"'),
    false,
    'Player-facing gameplay must not render the permanent RIFLE: READY / HANDS: UNARMED toggle pill'
  );
  // Internal 3P architecture preserved for future re-enablement
  assert.equal(
    appSource.includes('localPlayerRig'),
    true,
    'Underlying internal 3P rig architecture must remain preserved without destructive deletion'
  );
});
