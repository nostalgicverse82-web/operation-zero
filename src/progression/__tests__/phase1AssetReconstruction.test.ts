import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../../../shared/weapons';
import { COSMETIC_CATALOG } from '../ProgressionManager';
import {
  ARCHIVED_LEGACY_WEAPON_FINISHES,
  ARCHIVED_LEGACY_WEAPON_FINISH_IDS,
  buildWeaponFinishManifest,
  FACTORY_FINISH_ID,
  getActiveWeaponFinishesForWeapon,
  getCanonicalSpecialFinishForWeapon,
  isActiveCatalogueCosmetic,
  isArchivedLegacyWeaponFinish,
} from '../weaponFinishCatalog';
import {
  applyWeaponSkinToGroup,
  getWeaponSkinPalette,
} from '../../world/weaponSkinSystem';
import {
  applyCharacterSkinToRig,
  createCharacterModel,
  createWeaponModel,
  setCharacterHelmetVisorState,
  type CharacterChassisType,
} from '../../world/ProceduralModels';
import { hasOnlyFiniteTransforms } from '../../world/weaponParts';
import { OPERATOR_FACE_PROFILES } from '../../world/operatorHumanFaceRig';
import { getOperatorDossierMeta } from '../../ui/mobile/mobileCameraFraming';

const ALL_7_OPERATORS: Array<{ skinId: string; chassis: CharacterChassisType }> = [
  { skinId: 'char_vanguard_default', chassis: 'vanguard' },
  { skinId: 'char_kuro_oni_omega', chassis: 'kuro_oni' },
  { skinId: 'char_foundry_hazard', chassis: 'foundry_hazard' },
  { skinId: 'char_cobalt_spectre', chassis: 'cobalt_spectre' },
  { skinId: 'char_crimson_apex', chassis: 'crimson_apex' },
  { skinId: 'char_cyber_ronin_99', chassis: 'cyber_ronin' },
  { skinId: 'char_emerald_phantom', chassis: 'bio_viper' },
];

test('Exact 2-Finish Weapon Catalogue: all 92 weapons have Factory + 1 unique Special finish (184 active variants)', () => {
  const allWeaponIds = Object.keys(WEAPONS) as WeaponId[];
  assert.equal(allWeaponIds.length, 92, `Expected 92 weapons, found ${allWeaponIds.length}`);

  const manifest = buildWeaponFinishManifest();
  assert.equal(manifest.length, 92);

  const seenSpecialIds = new Set<string>();
  let totalActiveVariants = 0;

  for (const weaponId of allWeaponIds) {
    const activeFinishes = getActiveWeaponFinishesForWeapon(weaponId);
    assert.equal(
      activeFinishes.length,
      2,
      `${weaponId} must expose exactly 2 active finishes (Factory + Special), got ${activeFinishes.length}`
    );
    assert.equal(activeFinishes[0].id, FACTORY_FINISH_ID, `${weaponId} first finish must be Factory`);
    assert.equal(activeFinishes[0].finishTier, 'factory');

    const special = getCanonicalSpecialFinishForWeapon(weaponId);
    assert.ok(special, `${weaponId} is missing its canonical Special finish`);
    assert.equal(activeFinishes[1].id, special.id);
    assert.equal(special.targetWeaponId, weaponId);
    assert.equal(isActiveCatalogueCosmetic(special), true);
    assert.equal(
      seenSpecialIds.has(special.id),
      false,
      `Duplicate canonical Special finish ${special.id}`
    );
    seenSpecialIds.add(special.id);
    totalActiveVariants += activeFinishes.length;
  }

  assert.equal(seenSpecialIds.size, 92, 'Must have 92 unique Special finishes');
  assert.equal(totalActiveVariants, 184, '92 weapons x 2 finishes must equal 184 active variants');
});

test('Safe Legacy Archive: all 10 redundant generic wraps are excluded from active browsing yet preserved for player ownership', () => {
  assert.equal(ARCHIVED_LEGACY_WEAPON_FINISHES.length, 10);
  assert.equal(ARCHIVED_LEGACY_WEAPON_FINISH_IDS.size, 10);

  for (const archivedMeta of ARCHIVED_LEGACY_WEAPON_FINISHES) {
    assert.equal(isArchivedLegacyWeaponFinish(archivedMeta.id), true);

    const catalogItem = COSMETIC_CATALOG.find((item) => item.id === archivedMeta.id);
    assert.ok(catalogItem, `Archived finish ${archivedMeta.id} must remain in COSMETIC_CATALOG for save compatibility`);
    assert.equal(catalogItem.archived, true);
    assert.equal(catalogItem.finishTier, 'archived_legacy');
    assert.equal(
      isActiveCatalogueCosmetic(catalogItem),
      false,
      `Archived finish ${archivedMeta.id} must be excluded from active browsing`
    );

    const pal = getWeaponSkinPalette(archivedMeta.id);
    assert.equal(pal.id, archivedMeta.id, `Archived finish ${archivedMeta.id} must still resolve its palette`);
  }

  const activeWeaponSkins = COSMETIC_CATALOG.filter(
    (item) => item.category === 'weapon_skin' && isActiveCatalogueCosmetic(item)
  );
  // 1 shared Factory finish + 92 canonical weapon-exclusive Special finishes = 93 active weapon_skin items
  assert.equal(activeWeaponSkins.length, 93);
});

test('All 7 Operators hydrate distinct sculpted 3D human faces and support independent helmet/visor toggling', () => {
  const rig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
  const fingerprints = new Set<string>();
  const skinTones = new Set<string>();

  for (const { skinId, chassis } of ALL_7_OPERATORS) {
    const meta = getOperatorDossierMeta(skinId);
    assert.equal(meta.helmetSupported, true, `${skinId} must advertise helmetSupported: true`);
    assert.equal(meta.visorSupported, true, `${skinId} must advertise visorSupported: true`);

    applyCharacterSkinToRig(rig, skinId, 'alpha');
    const parts = rig.remasteredPartsByChassis?.[chassis];
    assert.ok(parts, `${chassis} must populate remasteredPartsByChassis`);
    assert.ok(parts.faceRig, `${chassis} must have a sculpted OperatorHumanHeadRig`);
    assert.ok(parts.helmetMesh, `${chassis} must have an independently toggleable helmetMesh`);
    assert.ok(
      parts.visorMesh || parts.helmetEmissiveMesh,
      `${chassis} must have a toggleable visorMesh or helmetEmissiveMesh`
    );

    // Verify face geometry resolution and distinct sculpted fingerprint
    const headPos = parts.faceRig.headMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    assert.ok(headPos.count >= 3500, `${chassis} face head geometry too low-res (${headPos.count})`);
    const sig = [120, 480, 960, 1440, 2100, 2800, 3400]
      .map((i) => {
        const idx = i % headPos.count;
        return `${headPos.getX(idx).toFixed(4)},${headPos.getY(idx).toFixed(4)},${headPos.getZ(idx).toFixed(4)}`;
      })
      .join('|');
    fingerprints.add(sig);
    skinTones.add(OPERATOR_FACE_PROFILES[chassis].skinBaseRgb.join(','));

    // Helmet ON, Visor OFF
    setCharacterHelmetVisorState(rig, { helmetVisible: true, visorVisible: false });
    assert.equal(parts.helmetMesh.visible, true, `${chassis} helmet should stay visible when visor toggled off`);
    if (parts.visorMesh) {
      assert.equal(parts.visorMesh.visible, false, `${chassis} visorMesh should hide when visor toggled off`);
    }
    if (chassis === 'kuro_oni' || chassis === 'cyber_ronin') {
      assert.equal(
        parts.helmetEmissiveMesh?.visible,
        false,
        `${chassis} emissive visor optics should hide when visor toggled off`
      );
    }
    assert.equal(parts.faceRig.root.visible, true, `${chassis} face must stay visible`);

    // Helmet OFF
    setCharacterHelmetVisorState(rig, { helmetVisible: false, visorVisible: true });
    assert.equal(parts.helmetMesh.visible, false, `${chassis} helmet must hide when helmetVisible=false`);
    if (parts.visorMesh) {
      assert.equal(parts.visorMesh.visible, false, `${chassis} visor must hide when helmet is off`);
    }
    if (parts.helmetEmissiveMesh) {
      assert.equal(parts.helmetEmissiveMesh.visible, false, `${chassis} helmet emissive must hide when helmet is off`);
    }
    assert.equal(parts.bodyMesh.visible, true, `${chassis} body must stay visible when helmet is off`);
    assert.equal(parts.faceRig.root.visible, true, `${chassis} sculpted human head must be visible when helmet is off`);

    // Restore both ON
    setCharacterHelmetVisorState(rig, { helmetVisible: true, visorVisible: true });
    assert.equal(parts.helmetMesh.visible, true);
  }

  assert.equal(fingerprints.size, 7, 'All 7 operators must have distinct sculpted 3D faces');
  assert.equal(skinTones.size, 7, 'All 7 operators must have distinct skin tone palettes');
});

test('All 92 weapons build with finite transforms, TRIGGER_SHOE, 8 canonical sockets, muzzle bores, and clean Factory/Special skin switching', () => {
  const allWeaponIds = Object.keys(WEAPONS) as WeaponId[];
  const REQUIRED_SOCKETS = [
    'WeaponRoot',
    'RightHandGrip',
    'LeftHandGrip',
    'StockContact',
    'MuzzleSocket',
    'MagazineSocket',
    'OpticSocket',
    'TriggerSocket',
  ];

  const sampleSkinCheckIds = new Set<WeaponId>([
    'assault_rifle',
    'ak47',
    'awm',
    'tactical_shotgun',
    'desert_eagle',
    'p90',
    'crossbow',
    'heavy_assault_rifle',
  ]);

  for (const weaponId of allWeaponIds) {
    const rig = createWeaponModel(weaponId);
    assert.equal(
      hasOnlyFiniteTransforms(rig.group),
      true,
      `${weaponId} contains non-finite transforms`
    );
    assert.ok(rig.group.getObjectByName('TRIGGER_SHOE'), `${weaponId} missing TRIGGER_SHOE`);

    for (const socketName of REQUIRED_SOCKETS) {
      assert.ok(
        rig.group.getObjectByName(socketName),
        `${weaponId} missing canonical socket ${socketName}`
      );
    }

    if (weaponId !== 'crossbow') {
      assert.ok(
        rig.group.getObjectByName('MUZZLE_BORE_CAVITY'),
        `${weaponId} firearm missing recessed MUZZLE_BORE_CAVITY`
      );
    }

    if (sampleSkinCheckIds.has(weaponId)) {
      const special = getCanonicalSpecialFinishForWeapon(weaponId);
      assert.ok(special);

      // Apply Special finish and verify trigger & bore integrity
      applyWeaponSkinToGroup(rig.group, special.id);
      const triggerObj = rig.group.getObjectByName('TRIGGER_SHOE');
      assert.ok(triggerObj);
      assert.equal(triggerObj.scale.x, 1, `${weaponId} TRIGGER_SHOE must never be laterally scaled by Special skin`);

      const boreObj = rig.group.getObjectByName('MUZZLE_BORE_CAVITY') as THREE.Mesh | undefined;
      if (boreObj) {
        const boreMat = boreObj.material as THREE.MeshStandardMaterial;
        assert.equal(boreMat.color.getHex(), 0x050608, `${weaponId} MUZZLE_BORE_CAVITY must remain matte dark bore`);
      }

      // Restore Factory finish cleanly
      applyWeaponSkinToGroup(rig.group, FACTORY_FINISH_ID);
      assert.equal(rig.group.userData.__appliedWeaponSkinId, FACTORY_FINISH_ID);
    }
  }
});
