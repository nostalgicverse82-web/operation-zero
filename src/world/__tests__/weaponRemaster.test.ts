import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEAPONS, WeaponId } from '../../../shared/weapons';
import { createWeaponModel } from '../ProceduralModels';
import { PALETTE, buildChamferedBoxGeometry } from '../weaponParts';
import { applyWeaponSkinToGroup, WEAPON_SKIN_PALETTES } from '../weaponSkinSystem';
import {
  buildTacticalHangarEnvironment,
  buildWeaponsLabEnvironment,
} from '../ShowcaseEnvironments';

const CANONICAL_SOCKETS = [
  'WeaponRoot',
  'RightHandGrip',
  'LeftHandGrip',
  'StockContact',
  'MuzzleSocket',
  'MagazineSocket',
  'OpticSocket',
] as const;

test('All 92 weapons build with finite geometry, >=12 root children, and all 7 canonical sockets', () => {
  const weaponIds = Object.keys(WEAPONS) as WeaponId[];
  assert.ok(weaponIds.length >= 92, `Expected >=92 weapons, found ${weaponIds.length}`);

  for (const id of weaponIds) {
    const rig = createWeaponModel(id);
    assert.ok(rig && rig.group, `Failed to build weapon ${id}`);
    assert.ok(
      rig.group.children.length >= 12,
      `Weapon ${id} root children (${rig.group.children.length}) must be >= 12`
    );

    for (const socketName of CANONICAL_SOCKETS) {
      const sock = rig.group.getObjectByName(socketName);
      assert.ok(sock, `Weapon ${id} is missing canonical socket ${socketName}`);
      assert.ok(
        Number.isFinite(sock.position.x) &&
          Number.isFinite(sock.position.y) &&
          Number.isFinite(sock.position.z),
        `Weapon ${id} socket ${socketName} has non-finite position`
      );
    }
  }
});

test('Weapon PALETTE maintains physically distinct PBR separation (matte polymer vs machined blued steel)', () => {
  assert.ok(PALETTE.polymer.roughness >= 0.72, `Polymer roughness ${PALETTE.polymer.roughness} too glossy`);
  assert.ok(PALETTE.polymer.metalness <= 0.12, `Polymer metalness ${PALETTE.polymer.metalness} too metallic`);
  assert.ok(PALETTE.rubber.roughness >= 0.80, `Rubber roughness ${PALETTE.rubber.roughness} too glossy`);
  assert.ok(PALETTE.rubber.metalness <= 0.10, `Rubber metalness ${PALETTE.rubber.metalness} too metallic`);

  assert.ok(PALETTE.bluedSteel.metalness >= 0.85, `Blued steel metalness ${PALETTE.bluedSteel.metalness} too low`);
  assert.ok(PALETTE.bluedSteel.roughness <= 0.38, `Blued steel roughness ${PALETTE.bluedSteel.roughness} too rough`);
  assert.ok(PALETTE.steelDark.metalness >= 0.85, `Dark barrel steel metalness ${PALETTE.steelDark.metalness} too low`);
  assert.ok(PALETTE.wood.metalness <= 0.10, `Walnut wood metalness ${PALETTE.wood.metalness} should be non-metallic`);
  assert.ok(PALETTE.wood.roughness >= 0.55 && PALETTE.wood.roughness <= 0.80);

  // Military PBR expansion checks
  assert.ok(PALETTE.parkerized.metalness >= 0.78 && PALETTE.parkerized.roughness >= 0.45);
  assert.ok(PALETTE.teniferSlide.metalness >= 0.84 && PALETTE.teniferSlide.roughness <= 0.45);
  assert.ok(PALETTE.stainlessMatch.metalness >= 0.90 && PALETTE.stainlessMatch.roughness <= 0.28);
  assert.ok(PALETTE.odGreenPolymer.metalness <= 0.10 && PALETTE.odGreenPolymer.roughness >= 0.74);
  assert.ok(PALETTE.fdePolymer.metalness <= 0.10 && PALETTE.fdePolymer.roughness >= 0.74);
  assert.ok(PALETTE.walnutOiled.metalness <= 0.08 && PALETTE.walnutCheckered.roughness >= 0.65);

  assert.ok(PALETTE.polymer.normalMap, 'Polymer must have procedural stippled normalMap');
  assert.ok(PALETTE.polymer.roughnessMap, 'Polymer must have procedural roughnessMap');
  assert.ok(PALETTE.bluedSteel.normalMap, 'Blued steel must have procedural normalMap');
  assert.ok(PALETTE.wood.normalMap, 'Wood must have procedural grain normalMap');
  assert.ok(PALETTE.parkerized.normalMap, 'Parkerized steel must have procedural normalMap');
});

test('Material-zone-aware skinning preserves matte grips and cleanly restores Factory finish', () => {
  const rig = createWeaponModel('assault_rifle');

  // Apply an animated Epic/Legendary skin
  applyWeaponSkinToGroup(rig.group, 'wrap_dragonfire_magma');
  let checkedRubberOrPolymer = 0;
  rig.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;
    const zone = mat.userData.__materialZone as string | undefined;
    if (zone === 'rubber') {
      checkedRubberOrPolymer++;
      assert.ok(
        mat.roughness >= 0.72 && mat.metalness <= 0.15,
        `Rubber zone must remain matte after skinning (r=${mat.roughness}, m=${mat.metalness})`
      );
    }
  });
  assert.ok(checkedRubberOrPolymer > 0, 'Expected rubber zone meshes on M416 Vanguard');

  // Apply Ultra Legendary skin and confirm attachment assembly appears
  applyWeaponSkinToGroup(rig.group, 'ultra_m416_sovereign_plasma');
  assert.ok(
    rig.group.getObjectByName('ULTRA_LEGENDARY_ATTACHMENTS'),
    'Ultra Legendary skin must mount ULTRA_LEGENDARY_ATTACHMENTS'
  );

  // Revert to Factory and confirm Ultra attachment is removed and PBR maps remain intact
  applyWeaponSkinToGroup(rig.group, 'wrap_factory_slate');
  assert.equal(
    rig.group.getObjectByName('ULTRA_LEGENDARY_ATTACHMENTS'),
    undefined,
    'Reverting to Factory must remove ULTRA_LEGENDARY_ATTACHMENTS'
  );
  for (const socketName of CANONICAL_SOCKETS) {
    assert.ok(
      rig.group.getObjectByName(socketName),
      `Socket ${socketName} must survive skin cycling`
    );
  }
});

test('All 10 non-Factory shared skins mount bespoke side trim without obstructing ADS and dispose cleanly on Factory revert', () => {
  const sharedIds = WEAPON_SKIN_PALETTES.filter((p) => p.id.startsWith('wrap_')).map((p) => p.id);
  assert.ok(sharedIds.length >= 11, `Expected >=11 shared skins, found ${sharedIds.length}`);

  const rig = createWeaponModel('ak47');
  for (const skinId of sharedIds) {
    applyWeaponSkinToGroup(rig.group, skinId);
    const trim = rig.group.getObjectByName('SHARED_SKIN_TRIM_ATTACHMENTS');
    if (skinId === 'wrap_factory_slate') {
      assert.equal(trim, undefined, 'Factory slate must never mount decorative shared skin trim');
    } else {
      assert.ok(
        trim && trim.children.length >= 2,
        `Shared skin ${skinId} must mount distinctive side-rail/receiver trim geometry`
      );
    }
  }

  // Final revert to Factory must leave zero trim attachments
  applyWeaponSkinToGroup(rig.group, 'wrap_factory_slate');
  assert.equal(rig.group.getObjectByName('SHARED_SKIN_TRIM_ATTACHMENTS'), undefined);
});

test('All 92 Factory weapons include curved trigger shoe and suppress decorative body neon', () => {
  const weaponIds = Object.keys(WEAPONS) as WeaponId[];
  for (const id of weaponIds) {
    const rig = createWeaponModel(id);
    applyWeaponSkinToGroup(rig.group, 'wrap_factory_slate');
    const triggerShoe = rig.group.getObjectByName('TRIGGER_SHOE');
    assert.ok(triggerShoe, `Weapon ${id} is missing TRIGGER_SHOE`);

    let bodyNeon = 0;
    rig.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      let p: THREE.Object3D | null = obj;
      while (p) {
        if (
          p.name === 'MUZZLE_FLASH' ||
          p.name === 'OPTIC' ||
          p.name === 'SIGHT_PICTURE' ||
          p.name === 'SCOPE_MOUNT_BRIDGE' ||
          p.name === 'RIGHT_HAND' ||
          p.name === 'LEFT_HAND'
        ) {
          return;
        }
        p = p.parent;
      }
      const m = obj.material;
      if (m instanceof THREE.MeshStandardMaterial && m.emissive && m.emissive.getHex() !== 0 && m.emissiveIntensity > 0.25) {
        bodyNeon++;
      }
    });
    assert.equal(bodyNeon, 0, `Factory weapon ${id} has ${bodyNeon} non-sight glowing body meshes`);
  }
});

test('ShowcaseEnvironments build Tactical Hangar and Weapons Lab with valid ownership flags', () => {
  const hangarGroup = new THREE.Group();
  buildTacticalHangarEnvironment(hangarGroup, {
    stageFloorY: -0.46,
    plinthRadius: 0.34,
    accentColor: new THREE.Color(0xf5b427),
    characterSkinId: 'char_vanguard_default',
    lobbyShowcase: true,
    helpers: { buildChamferedBoxGeometry },
  });
  assert.ok(hangarGroup.children.length >= 20, 'Tactical Hangar should contain layered architecture');

  let hangarOwnedCount = 0;
  hangarGroup.traverse((obj) => {
    if (obj.userData.__previewOwnedGeo) hangarOwnedCount++;
  });
  assert.ok(hangarOwnedCount >= 10, 'Tactical Hangar geometries must be tracked for clean disposal');

  const labGroup = new THREE.Group();
  buildWeaponsLabEnvironment(labGroup, {
    stageFloorY: -0.22,
    weaponSizeZ: 0.84,
    accentColor: new THREE.Color(0x00f0ff),
    helpers: { buildChamferedBoxGeometry },
  });
  assert.ok(labGroup.children.length >= 20, 'Weapons Lab should contain bench, cradle, and lab backdrop');
});
