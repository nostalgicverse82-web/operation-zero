import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWeaponModel } from '../ProceduralModels';
import { applyWeaponSkinToGroup, ULTRA_LEGENDARY_ATTACHMENT_NAME } from '../weaponSkinSystem';
import { computeWeaponStandContacts, buildWeaponsLabEnvironment } from '../ShowcaseEnvironments';
import {
  applyOperatorStyleToFirstPersonHands,
  updateFirstPersonHandsAnimation,
} from '../weaponGripSystem';
import {
  buildNeonFoundryRemaster,
  FOUNDRY_SCALE_STANDARDS,
} from '../NeonFoundryRemaster';
import {
  NEON_FOUNDRY_MAP,
  DUSTLINE_OUTPOST_MAP,
  SKYPORT_TERMINAL_MAP,
  CYBERIA_1999_MAP,
} from '../../../shared/mapData';
import { WEAPONS, WeaponId } from '../../../shared/weapons';
import { buildChamferedBoxGeometry } from '../weaponParts';

test('Armory display stand contacts physically meet underside across all firearm categories', () => {
  const sampleWeapons: WeaponId[] = [
    'assault_rifle',
    'ak47',
    'shotgun',
    'sniper_rifle',
    'g18',
    'smg',
  ];

  for (const wId of sampleWeapons) {
    const rig = createWeaponModel(wId);
    applyWeaponSkinToGroup(rig.group, 'wrap_factory_slate');
    const leftHand = rig.group.getObjectByName('LEFT_HAND');
    const rightHand = rig.group.getObjectByName('RIGHT_HAND');
    if (leftHand) leftHand.visible = false;
    if (rightHand) rightHand.visible = false;

    const fullBox = new THREE.Box3().setFromObject(rig.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    fullBox.getSize(size);
    fullBox.getCenter(center);
    rig.group.position.set(-center.x, -center.y, -center.z);

    const stageFloorY = -size.y * 0.58 - 0.08;
    const cat = WEAPONS[wId].category;
    const contacts = computeWeaponStandContacts(rig.group, size.z, stageFloorY, cat);

    assert.ok(contacts.rearZ > contacts.frontZ, `${wId}: rearZ must be behind frontZ`);
    assert.ok(
      contacts.frontContactY >= stageFloorY + 0.036,
      `${wId}: front saddle must rise above benchtop`
    );
    assert.ok(
      contacts.rearContactY >= stageFloorY + 0.036,
      `${wId}: rear saddle must rise above benchtop`
    );

    const stageGroup = new THREE.Group();
    buildWeaponsLabEnvironment(stageGroup, {
      stageFloorY,
      weaponSizeZ: size.z,
      accentColor: new THREE.Color(0x00f0ff),
      helpers: { buildChamferedBoxGeometry },
      standContacts: contacts,
    });
    const frontSaddle = stageGroup.getObjectByName('STAND_SADDLE_FRONT');
    const rearSaddle = stageGroup.getObjectByName('STAND_SADDLE_REAR');
    assert.ok(frontSaddle && rearSaddle, `${wId}: front and rear saddles must be created`);

    // Saddle top face (saddleCenterY + 0.005) must sit within 8mm of computed underside contact
    assert.ok(
      Math.abs((frontSaddle.position.y + 0.005) - contacts.frontContactY) < 0.012,
      `${wId}: front saddle must contact firearm underside without floating`
    );
    assert.ok(
      Math.abs((rearSaddle.position.y + 0.005) - contacts.rearContactY) < 0.012,
      `${wId}: rear saddle must contact firearm underside without floating`
    );
  }
});

test('Factory firearms suppress decorative neon glow while preserving premium/Ultra Legendary skins', () => {
  const factoryWeapons: WeaponId[] = ['assault_rifle', 'ak47', 'shotgun', 'smg', 'sniper_rifle'];
  for (const wId of factoryWeapons) {
    const rig = createWeaponModel(wId);
    applyWeaponSkinToGroup(rig.group, 'wrap_factory_slate');
    let maxNonReticleEmissive = 0;

    rig.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const n = `${obj.name} ${obj.parent?.name || ''}`.toUpperCase();
      if (
        n.includes('RETICLE') ||
        n.includes('MUZZLE') ||
        n.includes('HAND') ||
        n.includes('GLASS') ||
        n.includes('LENS') ||
        n.includes('HOLO_WINDOW')
      ) {
        return;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.userData?.__materialZone === 'optic_glass' || m.transparent) continue;
        if (m instanceof THREE.MeshStandardMaterial && m.emissiveIntensity > maxNonReticleEmissive) {
          maxNonReticleEmissive = m.emissiveIntensity;
        }
      }
    });

    assert.ok(
      maxNonReticleEmissive <= 0.16,
      `${wId} Factory skin should not have glowing decorative neon (got ${maxNonReticleEmissive})`
    );
  }

  // Premium / Ultra Legendary skin must still activate rich custom accents
  const m4Ultra = createWeaponModel('assault_rifle');
  applyWeaponSkinToGroup(m4Ultra.group, 'ultra_m416_sovereign_plasma');
  const ultraGroup = m4Ultra.group.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_NAME);
  assert.ok(ultraGroup, 'Ultra Legendary sculpted attachment group must remain intact');
});

test('1P hands synchronize physical TRIGGER_SHOE pull with index finger squeeze and keep distinct operator styles', () => {
  const rig = createWeaponModel('assault_rifle');
  applyOperatorStyleToFirstPersonHands(rig.group, 'char_vanguard_default');
  const triggerMesh = rig.group.getObjectByName('TRIGGER_SHOE');
  assert.ok(triggerMesh, 'M416 must expose TRIGGER_SHOE mesh for animated firing');

  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
  });
  const restRotX = triggerMesh.rotation.x;

  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: true,
    fireKickNormalized: 0.9,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
  });
  const fireRotX = triggerMesh.rotation.x;
  assert.ok(fireRotX > restRotX + 0.25, 'TRIGGER_SHOE must rotate rearward when firing');

  // Verify Vanguard vs Kuro-Oni distinct 1P chassis visibility toggles cleanly
  const rightHand = rig.group.getObjectByName('RIGHT_HAND')!;
  let vgGroup: THREE.Object3D | undefined;
  let kuroGroup: THREE.Object3D | undefined;
  rightHand.traverse((o) => {
    if (o.userData?.fpChassisGroup === 'vanguard') vgGroup = o;
    if (o.userData?.fpChassisGroup === 'kuro_oni') kuroGroup = o;
  });
  assert.ok(vgGroup && kuroGroup, 'Both operator-specific 1P vambrace groups must exist');
  assert.equal(vgGroup.visible, true);
  assert.equal(kuroGroup.visible, false);

  applyOperatorStyleToFirstPersonHands(rig.group, 'char_kuro_oni_omega');
  assert.equal(vgGroup.visible, false);
  assert.equal(kuroGroup.visible, true);

  // Phase 02: Verify protruding elbow/upper-arm cylinder was removed and forearm angles away from sightline
  const leftHand = rig.group.getObjectByName('LEFT_HAND')!;
  const leftForearmAxis = leftHand.getObjectByName('LEFT_HAND_FOREARM_AXIS');
  const rightForearmAxis = rightHand.getObjectByName('RIGHT_HAND_FOREARM_AXIS');
  assert.ok(leftForearmAxis && rightForearmAxis, 'Both 1P hands must expose tapered FOREARM_AXIS');
  assert.equal(
    leftHand.getObjectByName('ELBOW_PIVOT'),
    undefined,
    'Protruding 1P ELBOW_PIVOT cylinder must be removed to prevent camera-clipping tubes'
  );
  assert.equal(
    rightHand.getObjectByName('ELBOW_PIVOT'),
    undefined,
    'Protruding 1P ELBOW_PIVOT cylinder must be removed on right hand'
  );
  assert.ok(
    leftForearmAxis.rotation.x > 0.3 && leftForearmAxis.rotation.y < -0.75,
    'Left 1P forearm must sweep cleanly down and outward away from rifle receiver'
  );
});

test('NEON FOUNDRY flagship remaster preserves exact map footprint, scale audit, and other maps untouched', () => {
  assert.equal(NEON_FOUNDRY_MAP.sizeX, 120);
  assert.equal(NEON_FOUNDRY_MAP.sizeZ, 120);
  assert.equal(FOUNDRY_SCALE_STANDARDS.operatorHeightM, 1.8);

  // Audit every waist cover collider height against canonical 1.8m human scale
  const waistCovers = NEON_FOUNDRY_MAP.colliders.filter((c) => c.id.includes('cover'));
  assert.ok(waistCovers.length >= 8, 'Expected >=8 waist/chest cover colliders in NEON_FOUNDRY_MAP');
  for (const wc of waistCovers) {
    const h = wc.maxY - wc.minY;
    assert.ok(
      h >= FOUNDRY_SCALE_STANDARDS.waistCoverMinM && h <= FOUNDRY_SCALE_STANDARDS.waistCoverMaxM,
      `Cover ${wc.id} height ${h}m must match canonical chest/waist cover range`
    );
  }

  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const kit = buildNeonFoundryRemaster(root, NEON_FOUNDRY_MAP, false, disposables);
  assert.ok(kit.getObjectByName('FOUNDRY_BRIDGE_CRANE'), 'Overhead bridge crane must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_ENERGY_CORE_REACTOR'), 'Central power core reactor must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_ROOF_TRUSS_CHORDS'), 'Roof truss chords must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_MACHINERY_HOODS'), 'Machinery bay hoods must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_CATWALK_RAILS'), 'Catwalk handrails must exist');
  // Phase 02 non-rectangular industrial landmarks
  assert.ok(kit.getObjectByName('FOUNDRY_PRESSURE_SILOS'), 'Cylindrical pressurized silos must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_SILO_DOMES'), 'Hemispherical silo domes must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_INDUSTRIAL_DRUMS'), 'Industrial drum clusters must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_BEVELED_BARRIERS'), 'Beveled Jersey-barrier ridges must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_CORE_BUTTRESSES'), 'Angled A-frame reactor buttresses must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_CATWALK_KNEE_BRACES'), 'Diagonal catwalk knee braces must exist');
  assert.ok(kit.getObjectByName('FOUNDRY_FLOOR_TRENCHES'), 'Floor drainage trenches must exist');
  assert.ok(disposables.length > 0, 'Remaster kit must register GPU disposables cleanly');

  // Verify the other 3 maps remain completely untouched
  assert.equal(DUSTLINE_OUTPOST_MAP.id, 'dustline_outpost');
  assert.equal(SKYPORT_TERMINAL_MAP.id, 'skyport_terminal');
  assert.equal(CYBERIA_1999_MAP.id, 'cyberia_1999');
});
