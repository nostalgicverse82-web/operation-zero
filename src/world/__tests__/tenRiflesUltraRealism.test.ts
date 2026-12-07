import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { WeaponId } from '../../../shared/weapons';
import { createWeaponModel } from '../ProceduralModels';
import {
  applyWeaponSkinToGroup,
  getWeaponSkinPalette,
  isSkinCompatibleWithWeapon,
  ULTRA_LEGENDARY_ATTACHMENT_NAME,
} from '../weaponSkinSystem';
import { WEAPON_PBR } from '../weaponPbrSurfaceLab';
import {
  applyOperatorStyleToFirstPersonHands,
  calibrateWeaponRigHands,
} from '../weaponGripSystem';
import { getWeaponAnimationProfile } from '../weaponAnimationProfiles';
import {
  createEvaluatedReloadFrame,
  evaluateWeaponReloadFrame,
} from '../weaponReloadProfiles';
import {
  applyTriplanarBoxUVs,
  buildAaaEotechExps3,
  buildAaaQuadRailHandguard,
  buildAaaSopmodStock,
  buildArmoryStudioEnvironmentScene,
} from '../weapons/aaaGunsmithKit';

const TEN_RIFLES: ReadonlyArray<{
  weaponId: WeaponId;
  ultraSkinId: string;
  expectedReloadFamily: 'rock_lock_mag' | 'bullpup_rear_mag' | 'ar_tactical_mag';
  expectVisibleCartridges: boolean;
}> = [
  {
    weaponId: 'm4a1',
    ultraSkinId: 'ultra_m4a1_cyber_pegasus',
    expectedReloadFamily: 'ar_tactical_mag',
    expectVisibleCartridges: true,
  },
  {
    weaponId: 'ak47',
    ultraSkinId: 'ultra_ak47_molten_warlord',
    expectedReloadFamily: 'rock_lock_mag',
    expectVisibleCartridges: false,
  },
  {
    weaponId: 'scar',
    ultraSkinId: 'ultra_scar_solar_titan',
    expectedReloadFamily: 'ar_tactical_mag',
    expectVisibleCartridges: false,
  },
  {
    weaponId: 'groza',
    ultraSkinId: 'ultra_groza_raijin_stormcore',
    expectedReloadFamily: 'bullpup_rear_mag',
    expectVisibleCartridges: false,
  },
  {
    weaponId: 'famas',
    ultraSkinId: 'ultra_famas_neon_kitsune',
    expectedReloadFamily: 'bullpup_rear_mag',
    expectVisibleCartridges: false,
  },
  {
    weaponId: 'xm8',
    ultraSkinId: 'ultra_xm8_abyssal_kraken',
    expectedReloadFamily: 'ar_tactical_mag',
    expectVisibleCartridges: true,
  },
  {
    weaponId: 'an94',
    ultraSkinId: 'ultra_an94_chrono_singularity',
    expectedReloadFamily: 'rock_lock_mag',
    expectVisibleCartridges: false,
  },
  {
    weaponId: 'aug',
    ultraSkinId: 'ultra_aug_valkyrie_chronocore',
    expectedReloadFamily: 'bullpup_rear_mag',
    expectVisibleCartridges: true,
  },
  {
    weaponId: 'g36',
    ultraSkinId: 'ultra_g36_infernal_hellrail',
    expectedReloadFamily: 'ar_tactical_mag',
    expectVisibleCartridges: true,
  },
  {
    weaponId: 'parafal',
    ultraSkinId: 'ultra_parafal_bloodmoon_samurai',
    expectedReloadFamily: 'rock_lock_mag',
    expectVisibleCartridges: false,
  },
  {
    weaponId: 'kingfisher',
    ultraSkinId: 'ultra_kingfisher_halcyon_leviathan',
    expectedReloadFamily: 'ar_tactical_mag',
    expectVisibleCartridges: true,
  },
];

const SEVEN_OPERATOR_IDS = [
  'char_vanguard_default',
  'char_kuro_oni_omega',
  'char_foundry_hazard',
  'char_cobalt_spectre',
  'char_apex_striker',
  'char_cyber_ronin',
  'char_bio_viper',
] as const;

test('WEAPON_PBR procedural surface lab generates genuine multi-channel sRGB albedo, Sobel normal, and roughness maps', () => {
  const presets = [
    WEAPON_PBR.forgedBlack,
    WEAPON_PBR.russianSteel,
    WEAPON_PBR.walnut,
    WEAPON_PBR.bakelite,
    WEAPON_PBR.fdeCerakote,
    WEAPON_PBR.steyrOd,
    WEAPON_PBR.hkPolymer,
    WEAPON_PBR.xm8Grey,
    WEAPON_PBR.tulaPlum,
    WEAPON_PBR.ultraObsidian,
    WEAPON_PBR.ultraDamascus,
    WEAPON_PBR.ultraPearl,
    WEAPON_PBR.ultraGoldFiligree,
    WEAPON_PBR.ultraCarbonTwill,
    WEAPON_PBR.ultraCrimsonLacquer,
    WEAPON_PBR.ultraAbyssalChitin,
    WEAPON_PBR.ultraPorcelainKitsune,
    WEAPON_PBR.ultraStormIndigo,
    WEAPON_PBR.ultraCopperCoil,
    WEAPON_PBR.ultraHalcyonEmerald,
  ];

  for (const mat of presets) {
    assert.ok(mat instanceof THREE.MeshPhysicalMaterial, 'Expected MeshPhysicalMaterial');
    assert.ok(mat.map instanceof THREE.DataTexture, 'Expected procedural albedo DataTexture');
    assert.ok(mat.normalMap instanceof THREE.DataTexture, 'Expected Sobel normal DataTexture');
    assert.ok(mat.roughnessMap instanceof THREE.DataTexture, 'Expected linear roughness DataTexture');

    const normalBytes = mat.normalMap.image.data as Uint8Array;
    let nonFlatNormals = 0;
    for (let i = 0; i < normalBytes.length; i += 4) {
      if (Math.abs(normalBytes[i] - 128) > 2 || Math.abs(normalBytes[i + 1] - 128) > 2) {
        nonFlatNormals++;
      }
    }
    assert.ok(
      nonFlatNormals > 200,
      `Expected non-flat Sobel normal variation, got only ${nonFlatNormals} perturbed texels`
    );
  }
});

test('All 10 Factory rifles feature sculpted Extrude/Lathe geometry, PBR textures, canonical sockets, and visible cartridges where authentic', () => {
  for (const spec of TEN_RIFLES) {
    const rig = createWeaponModel(spec.weaponId);
    assert.ok(rig && rig.group, `Missing rig for ${spec.weaponId}`);

    let totalVertices = 0;
    let pbrMapMeshCount = 0;
    let cartridgeZoneMeshes = 0;

    rig.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const pos = obj.geometry.attributes.position;
        if (pos) totalVertices += pos.count;
        if (
          obj.material instanceof THREE.MeshPhysicalMaterial &&
          obj.material.map &&
          obj.material.normalMap
        ) {
          pbrMapMeshCount++;
        }
        const mz = (obj.material as THREE.Material)?.userData?.__materialZone;
        if (
          obj.name.startsWith('CartridgeCase_') ||
          obj.name.startsWith('CartridgeTip_') ||
          mz === 'cartridge_brass' ||
          mz === 'cartridge_copper'
        ) {
          cartridgeZoneMeshes++;
        }
      }
    });

    assert.ok(
      totalVertices >= 1200,
      `${spec.weaponId}: expected sculpted high-detail Factory mesh (>= 1200 vertices), got ${totalVertices}`
    );
    assert.ok(
      pbrMapMeshCount >= 5,
      `${spec.weaponId}: expected >= 5 multi-channel PBR textured meshes, got ${pbrMapMeshCount}`
    );
    if (spec.expectVisibleCartridges) {
      assert.ok(
        cartridgeZoneMeshes >= 2,
        `${spec.weaponId}: expected visible brass/copper cartridge meshes inside magazine, got ${cartridgeZoneMeshes}`
      );
    }

    // Verify canonical mechanical & grip sockets exist
    for (const socketName of [
      'RightHandGrip',
      'LeftHandGrip',
      'TriggerSocket',
      'MuzzleSocket',
      'MagazineSocket',
      'OpticSocket',
      'TRIGGER_SHOE',
    ]) {
      assert.ok(
        rig.group.getObjectByName(socketName),
        `${spec.weaponId}: missing canonical socket/part ${socketName}`
      );
    }

    // Verify finite non-degenerate bounding box
    rig.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.group);
    const size = new THREE.Vector3();
    box.getSize(size);
    assert.ok(
      Number.isFinite(size.x) &&
        Number.isFinite(size.y) &&
        Number.isFinite(size.z) &&
        size.z > 0.45 &&
        size.z < 1.35,
      `${spec.weaponId}: invalid weapon dimensions ${size.toArray().join(', ')}`
    );
  }

  // Verify AN-94 preserves its iconic ~15-degree canted magazine
  const an94 = createWeaponModel('an94');
  assert.ok(an94.magazineMesh, 'AN-94 missing magazineMesh');
  assert.ok(
    Math.abs(an94.magazineMesh.rotation.z) > 0.2,
    `AN-94 magazine should be canted (~0.26 rad), got ${an94.magazineMesh.rotation.z}`
  );
});

test('All 10 Ultra Legendary skins attach sculpted PBR geometry, preserve cartridges, and round-trip cleanly back to Factory finish', () => {
  for (const spec of TEN_RIFLES) {
    assert.equal(
      isSkinCompatibleWithWeapon(spec.ultraSkinId, spec.weaponId),
      true,
      `${spec.ultraSkinId} must be compatible with ${spec.weaponId}`
    );
    const pal = getWeaponSkinPalette(spec.ultraSkinId);
    assert.equal(pal.ultraLegendary, true, `${spec.ultraSkinId} must be marked ultraLegendary`);

    const rig = createWeaponModel(spec.weaponId);

    // Snapshot original factory state of first physical textured mesh (excluding cartridges & optic glass)
    const sampleMeshes: THREE.Mesh[] = [];
    rig.group.traverse((obj) => {
      if (
        sampleMeshes.length === 0 &&
        obj instanceof THREE.Mesh &&
        obj.material instanceof THREE.MeshPhysicalMaterial &&
        obj.material.map &&
        obj.material.userData?.__materialZone !== 'cartridge_brass' &&
        obj.material.userData?.__materialZone !== 'cartridge_copper' &&
        obj.material.userData?.__materialZone !== 'optic_glass'
      ) {
        sampleMeshes.push(obj);
      }
    });
    const sampleMesh = sampleMeshes[0];
    assert.ok(sampleMesh, `${spec.weaponId}: failed to locate sample PBR factory mesh`);
    const origMap = (sampleMesh.material as THREE.MeshPhysicalMaterial).map;
    const origColorHex = (sampleMesh.material as THREE.MeshPhysicalMaterial).color.getHex();
    const origScaleX = sampleMesh.scale.x;

    // Apply Ultra Legendary skin
    applyWeaponSkinToGroup(rig.group, spec.ultraSkinId);

    const ultraGroup = rig.group.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_NAME);
    assert.ok(ultraGroup, `${spec.weaponId}: ${ULTRA_LEGENDARY_ATTACHMENT_NAME} was not attached`);

    let ultraVertices = 0;
    let ultraPbrTextured = 0;
    let ultraMeshCount = 0;
    ultraGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        ultraMeshCount++;
        const pos = obj.geometry.attributes.position;
        if (pos) ultraVertices += pos.count;
        if (
          obj.material instanceof THREE.MeshPhysicalMaterial &&
          obj.material.map &&
          obj.material.normalMap
        ) {
          ultraPbrTextured++;
        }
      }
    });
    assert.ok(
      ultraMeshCount >= 12,
      `${spec.ultraSkinId}: expected rich sculpted attachment hierarchy (>=12 meshes), got ${ultraMeshCount}`
    );
    assert.ok(
      ultraVertices >= 2500,
      `${spec.ultraSkinId}: expected high-detail sculpted attachment geometry (>=2500 vertices), got ${ultraVertices}`
    );
    assert.ok(
      ultraPbrTextured >= 2,
      `${spec.ultraSkinId}: expected multi-channel WEAPON_PBR textured armor pieces (>=2), got ${ultraPbrTextured}`
    );

    // Verify factory albedo map cleared during Ultra skin so base wood/FDE does not muddy skin palette
    assert.equal(
      (sampleMesh.material as THREE.MeshPhysicalMaterial).map,
      null,
      `${spec.ultraSkinId}: factory albedo map should be cleared on re-skinned base mesh`
    );

    // Verify visible cartridges remain gleaming brass/copper during Ultra Legendary skin
    if (spec.expectVisibleCartridges) {
      let preservedCases = 0;
      rig.group.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh &&
          (obj.name.startsWith('CartridgeCase_') ||
            (obj.material as THREE.Material)?.userData?.__materialZone === 'cartridge_brass')
        ) {
          const mat = obj.material as THREE.MeshStandardMaterial;
          assert.equal(
            mat.emissiveIntensity,
            0,
            `${spec.ultraSkinId}: brass cartridge should never become neon emissive`
          );
          preservedCases++;
        }
      });
      assert.ok(preservedCases >= 1, `${spec.ultraSkinId}: expected preserved brass casings`);
    }

    // Round-trip back to Factory finish
    applyWeaponSkinToGroup(rig.group, 'wrap_factory_slate');
    assert.equal(
      rig.group.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_NAME),
      undefined,
      `${spec.weaponId}: ${ULTRA_LEGENDARY_ATTACHMENT_NAME} must be removed on Factory revert`
    );
    const restoredMat = sampleMesh.material as THREE.MeshPhysicalMaterial;
    assert.equal(
      restoredMat.map,
      origMap,
      `${spec.weaponId}: Factory procedural albedo map was not restored`
    );
    assert.equal(
      restoredMat.color.getHex(),
      origColorHex,
      `${spec.weaponId}: Factory base color was not restored`
    );
    assert.equal(
      sampleMesh.scale.x,
      origScaleX,
      `${spec.weaponId}: Factory mesh scale.x was not restored`
    );
  }
});

test('All 70 combinations (10 rifles × 7 operators) calibrate cleanly in both Factory and Ultra tiers', () => {
  for (const spec of TEN_RIFLES) {
    const rig = createWeaponModel(spec.weaponId);
    const rightHandObj = rig.group.getObjectByName('RIGHT_HAND');
    assert.ok(rig.leftHandGroup && rightHandObj, `Missing hand groups on ${spec.weaponId}`);
    for (const opId of SEVEN_OPERATOR_IDS) {
      for (const tier of ['factory', 'special'] as const) {
        applyOperatorStyleToFirstPersonHands(rig.group, opId, spec.weaponId, tier);
        calibrateWeaponRigHands(
          spec.weaponId,
          rig.group,
          rig.baseLeftHandPos,
          opId,
          tier
        );
        for (const v of [
          rig.leftHandGroup.position.x,
          rig.leftHandGroup.position.y,
          rig.leftHandGroup.position.z,
          rightHandObj.position.x,
          rightHandObj.position.y,
          rightHandObj.position.z,
        ]) {
          assert.ok(Number.isFinite(v), `Non-finite hand position for ${spec.weaponId} + ${opId}`);
        }
      }
    }
  }
});

test('All 10 rifles resolve to their authentic mechanical reload families and evaluate finite 5-stage reload frames', () => {
  const out = createEvaluatedReloadFrame();
  const baseMag = new THREE.Vector3(0, -0.09, -0.04);
  const baseBolt = new THREE.Vector3(0.02, 0.02, 0.02);
  const baseLh = new THREE.Vector3(-0.024, -0.028, -0.24);

  for (const spec of TEN_RIFLES) {
    const animProfile = getWeaponAnimationProfile(spec.weaponId);
    assert.equal(
      animProfile.reloadFamily,
      spec.expectedReloadFamily,
      `${spec.weaponId}: expected reloadFamily=${spec.expectedReloadFamily}, got ${animProfile.reloadFamily}`
    );

    let sawMagDrop = false;
    let sawBoltMove = false;
    for (const p of [0.0, 0.18, 0.36, 0.56, 0.78, 0.94, 1.0]) {
      const ok = evaluateWeaponReloadFrame(spec.weaponId, p, baseMag, baseBolt, baseLh, out);
      assert.equal(ok, true, `${spec.weaponId}: evaluateWeaponReloadFrame returned false at p=${p}`);
      for (const num of [
        out.magOffsetX,
        out.magOffsetY,
        out.magOffsetZ,
        out.magRotX,
        out.boltOffsetZ,
        out.leftHandTargetX,
        out.leftHandTargetY,
        out.leftHandTargetZ,
        out.vmPitchX,
        out.vmRollZ,
      ]) {
        assert.ok(Number.isFinite(num), `${spec.weaponId}: non-finite reload output at p=${p}`);
      }
      if (Math.abs(out.magOffsetY) > 0.04) sawMagDrop = true;
      if (Math.abs(out.boltOffsetZ) > 0.01) sawBoltMove = true;
    }
    assert.ok(sawMagDrop, `${spec.weaponId}: expected visible magazine displacement during reload`);
    assert.ok(sawBoltMove, `${spec.weaponId}: expected visible bolt/charging-handle travel during reload`);
  }
});

test('Pass 2 AAA Gunsmith Kit & Armory Studio Softbox Environment generate high-density triplanar geometry and softbox reflections', () => {
  // 1. Studio Softbox Chamber for PMREMGenerator
  const studioScene = buildArmoryStudioEnvironmentScene();
  let softboxMeshes = 0;
  studioScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) softboxMeshes++;
  });
  assert.ok(softboxMeshes >= 8, `Expected >= 8 studio enclosure/softbox panels, got ${softboxMeshes}`);

  // 2. Triplanar box UV mapping produces finite, non-zero varied UVs across all faces
  const testGeo = new THREE.BoxGeometry(0.12, 0.04, 0.08);
  applyTriplanarBoxUVs(testGeo, 0.18);
  const uv = testGeo.attributes.uv;
  let minU = Infinity;
  let maxU = -Infinity;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    assert.ok(Number.isFinite(u) && Number.isFinite(v), 'Triplanar UV must be finite');
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
  }
  assert.ok(maxU - minU > 0.2, 'Triplanar UV span should cover meaningful texture space');

  // 3. Signature AAA Gunsmith assemblies build rich multi-part sub-hierarchies
  const quadRail = buildAaaQuadRailHandguard({
    length: 0.24,
    bodyMat: WEAPON_PBR.fdeCerakote,
    railMat: WEAPON_PBR.forgedBlack,
    ladderMat: WEAPON_PBR.rubberGrip,
    showLadders: true,
  });
  const sopmod = buildAaaSopmodStock(
    0.25,
    WEAPON_PBR.fdeCerakote,
    WEAPON_PBR.forgedBlack,
    WEAPON_PBR.rubberGrip
  );
  const eotech = buildAaaEotechExps3(
    WEAPON_PBR.fdeCerakote,
    WEAPON_PBR.forgedBlack,
    WEAPON_PBR.lensSapphire,
    'red'
  );
  for (const [label, grp, minMeshes] of [
    ['QuadRail', quadRail, 12],
    ['SOPMOD', sopmod, 8],
    ['EOTech EXPS3', eotech, 8],
  ] as const) {
    let count = 0;
    grp.traverse((o) => {
      if (o instanceof THREE.Mesh) count++;
    });
    assert.ok(count >= minMeshes, `${label}: expected >= ${minMeshes} meshes, got ${count}`);
  }
});

test('All 11 signature rifles have unique geometry-calibrated support-hand grip coordinates and clean 77-combo compatibility', async () => {
  const { getWeaponGripProfile } = await import('../weaponGripProfiles');
  const seenSupportCoords = new Set<string>();
  const seenPrimaryCoords = new Set<string>();
  for (const spec of TEN_RIFLES) {
    const profile = getWeaponGripProfile(spec.weaponId);
    assert.ok(profile, `Missing grip profile for ${spec.weaponId}`);
    const lhKey = profile.supportHand.position.map((v) => v.toFixed(4)).join(',');
    const rhKey = profile.primaryHand.position.map((v) => v.toFixed(4)).join(',');
    assert.equal(
      seenSupportCoords.has(lhKey),
      false,
      `${spec.weaponId}: duplicate support-hand coordinates (${lhKey}) — every signature rifle must have a unique grip`
    );
    seenSupportCoords.add(lhKey);
    seenPrimaryCoords.add(rhKey);
  }
  assert.equal(seenSupportCoords.size, 11, 'Expected 11 distinct support-hand grip positions');
  assert.ok(seenPrimaryCoords.size >= 10, 'Expected distinct primary-hand grip positions across rifles');
});

test('KINGFISHER — HALCYON LEVIATHAN recovers dark billet receiver, emerald handguard, and sculpted 3D avian head/beak without white-static flood', () => {
  const rig = createWeaponModel('kingfisher');
  applyWeaponSkinToGroup(rig.group, 'ultra_kingfisher_halcyon_leviathan');

  let upper: THREE.Mesh | undefined;
  let handguard: THREE.Mesh | undefined;
  rig.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData?.__isUltraAttachmentMesh) return;
    if (!upper && (obj.name === 'UpperReceiver' || obj.userData?.__skinZone === 'upper')) {
      upper = obj;
    }
    if (!handguard && (obj.name === 'BeakHandguardShroud' || obj.userData?.__skinZone === 'handguard')) {
      handguard = obj;
    }
  });
  const ultraGroup = rig.group.getObjectByName('ULTRA_LEGENDARY_ATTACHMENTS');
  assert.ok(upper && upper.material instanceof THREE.MeshPhysicalMaterial, 'Missing Kingfisher upper receiver mesh');
  assert.ok(handguard && handguard.material instanceof THREE.MeshPhysicalMaterial, 'Missing Kingfisher handguard mesh');
  assert.ok(ultraGroup, 'Missing Halcyon Leviathan ULTRA_LEGENDARY_ATTACHMENTS group');

  let ultraVerts = 0;
  let ultraMeshCount = 0;
  rig.group.updateMatrixWorld(true);
  const ultraBox = new THREE.Box3().setFromObject(ultraGroup);
  ultraGroup.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry.attributes.position) {
      ultraMeshCount++;
      ultraVerts += o.geometry.attributes.position.count;
    }
  });
  assert.ok(ultraMeshCount >= 4 && ultraVerts >= 2000, `Expected high-density 3D Halcyon Leviathan carapace, got ${ultraMeshCount} meshes / ${ultraVerts} verts`);
  assert.ok(ultraBox.min.z <= -0.50, `Expected Halcyon diving beak mandibles extending past -0.50m muzzle, got minZ=${ultraBox.min.z.toFixed(3)}`);

  // Verify UpperReceiver is satin dark titanium-gunmetal (NOT flooded white 0xe2e8f0!)
  const upperLuma =
    upper.material.color.r * 0.299 +
    upper.material.color.g * 0.587 +
    upper.material.color.b * 0.114;
  assert.ok(
    upperLuma < 0.22,
    `Kingfisher Halcyon UpperReceiver must be dark satin titanium (luma < 0.22), got luma=${upperLuma.toFixed(3)}`
  );
  // Verify handguard is deep iridescent halcyon-emerald (green > red)
  assert.ok(
    handguard.material.color.g > handguard.material.color.r * 2.0,
    'Kingfisher Halcyon handguard must be halcyon emerald-teal'
  );
});


