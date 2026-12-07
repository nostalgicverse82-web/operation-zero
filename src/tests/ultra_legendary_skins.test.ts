import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  WEAPON_SKIN_PALETTES,
  ULTRA_LEGENDARY_ATTACHMENT_GROUP_NAME,
  applyWeaponSkinToGroup,
  updateAnimatedWeaponSkinOnGroup,
  isSkinCompatibleWithWeapon,
  getUltraLegendarySkinForWeapon,
} from '../world/weaponSkinSystem';
import {
  createCharacterModel,
  createWeaponModel,
  updateCharacterWeaponProp,
} from '../world/ProceduralModels';
import {
  COSMETIC_CATALOG,
  ProgressionManager,
} from '../progression/ProgressionManager';
import { WeaponId, WEAPONS } from '../../shared/weapons';

const EXPECTED_ULTRA_SKINS: ReadonlyArray<{
  id: string;
  targetWeaponId: WeaponId;
  label: string;
}> = [
  // Weapons 1 to 27
  { id: 'ultra_m416_sovereign_plasma', targetWeaponId: 'assault_rifle', label: 'M416 VANGUARD' },
  { id: 'ultra_oden_abyssal_behemoth', targetWeaponId: 'heavy_assault_rifle', label: 'ODEN-127' },
  { id: 'ultra_m16a4_cyber_ronin', targetWeaponId: 'burst_rifle', label: 'M16A4' },
  { id: 'ultra_acr_solar_hypernova', targetWeaponId: 'precision_rifle', label: 'ACR-6.8' },
  { id: 'ultra_fal_emerald_bioviper', targetWeaponId: 'heavy_rifle', label: 'FAL-PARA' },
  { id: 'ultra_kriss_cryo_frostbite', targetWeaponId: 'smg', label: 'KRISS K9' },
  { id: 'ultra_mp40_dragonfire_overlord', targetWeaponId: 'mp40_smg', label: 'MP40' },
  { id: 'ultra_mp7_raijin_overdrive', targetWeaponId: 'lightweight_smg', label: 'MP7A1' },
  { id: 'ultra_mp5sd_spectral_wraith', targetWeaponId: 'suppressed_smg', label: 'MP5-SD' },
  { id: 'ultra_pp90_quantum_helix', targetWeaponId: 'high_cap_smg', label: 'PP-90M1' },
  { id: 'ultra_dsr50_astral_valkyrie', targetWeaponId: 'sniper_rifle', label: 'DSR-50 LANCE' },
  { id: 'ultra_m200_chrono_reaper', targetWeaponId: 'precision_bolt_sniper', label: 'CHEYTAC M200' },
  { id: 'ultra_m110_jade_dragon', targetWeaponId: 'semi_auto_sniper', label: 'M110 SASS' },
  { id: 'ultra_mk14_mecha_titan', targetWeaponId: 'heavy_marksman_rifle', label: 'MK14 EBR' },
  { id: 'ultra_m870_hellfire_cerberus', targetWeaponId: 'shotgun', label: 'M870 BREACHER' },
  { id: 'ultra_shorty_neon_piranha', targetWeaponId: 'compact_shotgun', label: 'SUPER-SHORTY' },
  { id: 'ultra_aa12_leviathan_turbine', targetWeaponId: 'combat_shotgun', label: 'AA-12 DRUM' },
  { id: 'ultra_ksg12_antimatter_nova', targetWeaponId: 'tactical_shotgun', label: 'KSG-12' },
  { id: 'ultra_saiga_bloodmoon_oni', targetWeaponId: 'defensive_shotgun', label: 'SAIGA-12K' },
  { id: 'ultra_m9a3_celestial_seraphim', targetWeaponId: 'service_pistol', label: 'M9A3 BERETTA' },
  { id: 'ultra_python_hellhound_brimstone', targetWeaponId: 'heavy_pistol', label: 'PYTHON .357' },
  { id: 'ultra_m93r_synthwave_valkyrie', targetWeaponId: 'fast_draw_pistol', label: 'M93R RAFICA' },
  { id: 'ultra_mk23_phantom_eclipse', targetWeaponId: 'suppressed_pistol', label: 'MK23 SOCOM' },
  { id: 'ultra_hyperion_supernova_cannon', targetWeaponId: 'plasma_rifle', label: 'HYPERION-X' },
  { id: 'ultra_volt_tesla_hurricane', targetWeaponId: 'pulse_smg', label: 'VOLT-PDW' },
  { id: 'ultra_arclight_astral_judicator', targetWeaponId: 'energy_marksman_rifle', label: 'ARCLIGHT DMR' },
  { id: 'ultra_iontalon_mecha_raptor', targetWeaponId: 'pulse_sidearm', label: 'ION-TALON' },
  // Weapons 28 to 54
  { id: 'ultra_ak47_molten_warlord', targetWeaponId: 'ak47', label: 'AK47' },
  { id: 'ultra_m4a1_cyber_pegasus', targetWeaponId: 'm4a1', label: 'M4A1' },
  { id: 'ultra_an94_chrono_singularity', targetWeaponId: 'an94', label: 'AN94' },
  { id: 'ultra_famas_neon_kitsune', targetWeaponId: 'famas', label: 'FAMAS' },
  { id: 'ultra_mp5_abyssal_manta', targetWeaponId: 'mp5', label: 'MP5' },
  { id: 'ultra_vss_shadow_necromancer', targetWeaponId: 'vss', label: 'VSS' },
  { id: 'ultra_m1014_hellstorm_wyvern', targetWeaponId: 'm1014', label: 'M1014' },
  { id: 'ultra_chargebuster_omega_collider', targetWeaponId: 'charge_buster', label: 'CHARGE BUSTER' },
  { id: 'ultra_awm_voidstar_leviathan', targetWeaponId: 'awm', label: 'AWM' },
  { id: 'ultra_deagle_pharaoh_sungod', targetWeaponId: 'desert_eagle', label: 'DESERT EAGLE' },
  { id: 'ultra_usp_cyber_wraith', targetWeaponId: 'usp', label: 'USP-2' },
  { id: 'ultra_flamethrower_infernal_salamander', targetWeaponId: 'flamethrower', label: 'FLAMETHROWER' },
  { id: 'ultra_heatgun_starforge_core', targetWeaponId: 'heatgun_plasma', label: 'HEATGUN / PLASMA' },
  { id: 'ultra_treatmentlaser_valkyrie_caduceus', targetWeaponId: 'treatment_laser_gun', label: 'TREATMENT LASER GUN' },
  { id: 'ultra_treatmentgun_lifeblood_injector', targetWeaponId: 'treatment_gun', label: 'TREATMENT GUN' },
  { id: 'ultra_shieldgun_aegis_bastion', targetWeaponId: 'shield_gun', label: 'SHIELD GUN' },
  { id: 'ultra_crossbow_astral_phoenix', targetWeaponId: 'crossbow', label: 'CROSSBOW' },
  { id: 'ultra_fgl24_voidstorm_hydra', targetWeaponId: 'fgl24', label: 'FGL-24' },
  { id: 'ultra_aug_valkyrie_chronocore', targetWeaponId: 'aug', label: 'AUG' },
  { id: 'ultra_g36_infernal_hellrail', targetWeaponId: 'g36', label: 'G36' },
  { id: 'ultra_groza_raijin_stormcore', targetWeaponId: 'groza', label: 'GROZA' },
  { id: 'ultra_kingfisher_halcyon_leviathan', targetWeaponId: 'kingfisher', label: 'KINGFISHER' },
  { id: 'ultra_m7_astral_singularity', targetWeaponId: 'm7', label: 'M7' },
  { id: 'ultra_parafal_bloodmoon_samurai', targetWeaponId: 'parafal', label: 'PARAFAL' },
  { id: 'ultra_scar_solar_titan', targetWeaponId: 'scar', label: 'SCAR' },
  { id: 'ultra_xm8_abyssal_kraken', targetWeaponId: 'xm8', label: 'XM8' },
  { id: 'ultra_bizon_venom_cobra', targetWeaponId: 'bizon', label: 'BIZON' },
  // Weapons 55 to 81
  { id: 'ultra_cg15_quantum_matrix', targetWeaponId: 'cg15', label: 'CG15' },
  { id: 'ultra_mac10_neon_oni', targetWeaponId: 'mac10', label: 'MAC10' },
  { id: 'ultra_p90_astral_nebula', targetWeaponId: 'p90', label: 'P90' },
  { id: 'ultra_skorp_mecha_scorpion', targetWeaponId: 'skorp', label: 'SKORP' },
  { id: 'ultra_thompson_hellfire_mafia', targetWeaponId: 'thompson', label: 'THOMPSON' },
  { id: 'ultra_ump_cryo_valkyrie', targetWeaponId: 'ump', label: 'UMP' },
  { id: 'ultra_vector_tachyon_overdrive', targetWeaponId: 'vector', label: 'VECTOR' },
  { id: 'ultra_m1887_hellhound_lever', targetWeaponId: 'm1887', label: 'M1887' },
  { id: 'ultra_m590_thunder_leviathan', targetWeaponId: 'm590', label: 'M590' },
  { id: 'ultra_mag7_supernova_dragon', targetWeaponId: 'mag7', label: 'MAG-7' },
  { id: 'ultra_spas12_cyber_predator', targetWeaponId: 'spas12', label: 'SPAS12' },
  { id: 'ultra_trogon_tristar_supernova', targetWeaponId: 'trogon', label: 'TROGON' },
  { id: 'ultra_hawk_solar_falcon', targetWeaponId: 'hawk', label: 'HAWK' },
  { id: 'ultra_kar98k_valkyrie_frostrune', targetWeaponId: 'kar98k', label: 'KAR98K' },
  { id: 'ultra_m24_abyssal_wraith', targetWeaponId: 'm24', label: 'M24' },
  { id: 'ultra_m82b_omega_railtitan', targetWeaponId: 'm82b', label: 'M82B' },
  { id: 'ultra_vsk94_phantom_kitsune', targetWeaponId: 'vsk94', label: 'VSK94' },
  { id: 'ultra_treatmentsniper_seraphim_lifeblood', targetWeaponId: 'treatment_sniper', label: 'TREATMENT SNIPER' },
  { id: 'ultra_ac80_thunder_valkyrie', targetWeaponId: 'ac80', label: 'AC80' },
  { id: 'ultra_m14_infernal_warlord', targetWeaponId: 'm14', label: 'M14' },
  { id: 'ultra_sks_emerald_jadeserpent', targetWeaponId: 'sks', label: 'SKS' },
  { id: 'ultra_svd_bloodmoon_eclipse', targetWeaponId: 'svd_dragunov', label: 'SVD / DRAGUNOV' },
  { id: 'ultra_winchester_celestial_phoenix', targetWeaponId: 'winchester', label: 'WINCHESTER' },
  { id: 'ultra_woodpecker_cyber_raptor', targetWeaponId: 'woodpecker', label: 'WOODPECKER' },
  { id: 'ultra_gatling_omega_voidminigun', targetWeaponId: 'gatling', label: 'GATLING' },
  { id: 'ultra_kord_leviathan_kraken', targetWeaponId: 'kord', label: 'KORD' },
  { id: 'ultra_m249_solar_valkyrie', targetWeaponId: 'm249', label: 'M249' },
  // Weapons 82 to 92
  { id: 'ultra_m60_infernal_behemoth', targetWeaponId: 'm60', label: 'M60' },
  { id: 'ultra_rpk_bloodmoon_oni', targetWeaponId: 'rpk', label: 'RPK' },
  { id: 'ultra_g18_synthwave_cyberdragon', targetWeaponId: 'g18', label: 'G18' },
  { id: 'ultra_handcannon_supernova_goliath', targetWeaponId: 'hand_cannon', label: 'HAND-CANNON' },
  { id: 'ultra_m1873_hellhound_brimstone', targetWeaponId: 'm1873', label: 'M1873' },
  { id: 'ultra_m1917_chrono_valkyrie', targetWeaponId: 'm1917', label: 'M1917' },
  { id: 'ultra_m500_astral_leviathan', targetWeaponId: 'm500', label: 'M500' },
  { id: 'ultra_miniuzi_raijin_overdrive', targetWeaponId: 'mini_uzi', label: 'MINI UZI' },
  { id: 'ultra_m79_emerald_bioviper', targetWeaponId: 'm79', label: 'M79' },
  { id: 'ultra_mgl140_celestial_voidstar', targetWeaponId: 'mgl140', label: 'MGL140' },
  { id: 'ultra_rgs50_omega_singularity', targetWeaponId: 'rgs50', label: 'RGS50' },
] as const;

test('All 92 Ultra Legendary weapon skins exist in WEAPON_SKIN_PALETTES and COSMETIC_CATALOG with strict 1-to-1 weapon binding', () => {
  const ultraPalettes = WEAPON_SKIN_PALETTES.filter((p) => p.rarity === 'ultra_legendary');
  assert.equal(ultraPalettes.length, 92, 'Should have exactly 92 Ultra Legendary palettes');
  assert.equal(EXPECTED_ULTRA_SKINS.length, 92);
  for (const expected of EXPECTED_ULTRA_SKINS) {
    assert.ok(WEAPONS[expected.targetWeaponId], `Weapon ${expected.targetWeaponId} must exist in WEAPONS`);
  }

  for (const expected of EXPECTED_ULTRA_SKINS) {
    const palette = WEAPON_SKIN_PALETTES.find((p) => p.id === expected.id);
    assert.ok(palette, `Palette ${expected.id} must exist`);
    assert.equal(palette.rarity, 'ultra_legendary');
    assert.equal(palette.animated, true);
    assert.equal(palette.targetWeaponId, expected.targetWeaponId);
    assert.equal(palette.targetWeaponLabel, expected.label);
    assert.ok(palette.previewImageUrl && palette.previewImageUrl.startsWith('/assets/aistudio/'));
    assert.equal(getUltraLegendarySkinForWeapon(expected.targetWeaponId), expected.id);

    const cosmetic = COSMETIC_CATALOG.find((c) => c.id === expected.id);
    assert.ok(cosmetic, `Cosmetic item ${expected.id} must exist in COSMETIC_CATALOG`);
    assert.equal(cosmetic.rarity, 'ultra_legendary');
    assert.equal(cosmetic.category, 'weapon_skin');
    assert.equal(cosmetic.targetWeaponId, expected.targetWeaponId);
    assert.deepEqual(cosmetic.targetWeaponIds, [expected.targetWeaponId]);
  }
});

test('Weapon-exclusive skin filtering prevents cross-weapon skin bleed across all weapons', () => {
  // Every weapon in EXPECTED_ULTRA_SKINS must have exactly 1 compatible Ultra Legendary skin (its own)
  for (const expected of EXPECTED_ULTRA_SKINS) {
    const compatibleSkins = ProgressionManager.getCompatibleWeaponSkins(expected.targetWeaponId);
    const compatibleUltra = compatibleSkins.filter((s) => s.rarity === 'ultra_legendary');
    assert.equal(
      compatibleUltra.length,
      1,
      `Weapon ${expected.targetWeaponId} must show exactly 1 Ultra Legendary skin, found ${compatibleUltra.length}`
    );
    assert.equal(compatibleUltra[0].id, expected.id);
  }

  // Cross-compatibility checks
  assert.equal(isSkinCompatibleWithWeapon('ultra_mp7_raijin_overdrive', 'lightweight_smg'), true);
  assert.equal(isSkinCompatibleWithWeapon('ultra_mp40_dragonfire_overlord', 'lightweight_smg'), false);
  assert.equal(isSkinCompatibleWithWeapon('ultra_mp7_raijin_overdrive', 'ak47'), false);
  assert.equal(isSkinCompatibleWithWeapon('ultra_ak47_molten_warlord', 'ak47'), true);
  assert.equal(isSkinCompatibleWithWeapon('ultra_ak47_molten_warlord', 'scar'), false);
  assert.equal(isSkinCompatibleWithWeapon('ultra_scar_solar_titan', 'scar'), true);
  assert.equal(isSkinCompatibleWithWeapon('wrap_factory_slate', 'ak47'), true);
  assert.equal(isSkinCompatibleWithWeapon('wrap_aurora_synth', 'scar'), true);

  let profile = ProgressionManager.load();
  profile = ProgressionManager.unlockAndEquipAllUltraLegendaries(profile);
  for (const expected of EXPECTED_ULTRA_SKINS) {
    assert.equal(
      ProgressionManager.getEffectiveSkinForWeapon(profile, expected.targetWeaponId),
      expected.id
    );
  }
});

test('Ultra Legendary skins attach multi-part sculpted PBR 3D sub-meshes, ShaderMaterial cores, preserve ADS sight corridor clearance & optical lenses, and dispose cleanly', () => {
  const meshBox = new THREE.Box3();
  const opticGlassNames = new Set(['REFLEX_GLASS', 'HOLO_GLASS', 'SCOPE_EYEPIECE_GLASS']);

  for (const expected of EXPECTED_ULTRA_SKINS) {
    const rig = createWeaponModel(expected.targetWeaponId);
    assert.equal(rig.group.userData.__weaponId, expected.targetWeaponId);
    assert.ok(rig.adsAnchor, `ADS_ANCHOR must be installed on ${expected.targetWeaponId}`);

    applyWeaponSkinToGroup(rig.group, expected.id);

    const ultraGroup = rig.group.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_GROUP_NAME);
    assert.ok(ultraGroup, `ULTRA_LEGENDARY_ATTACHMENTS group must be attached for ${expected.id}`);

    let meshCount = 0;
    let pbrPhysicalCount = 0;
    let shaderCoreCount = 0;
    let pointSystemsCount = 0;

    rig.group.updateMatrixWorld(true);

    ultraGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshCount++;
        if (obj.material instanceof THREE.MeshPhysicalMaterial) {
          pbrPhysicalCount++;
        }
        if (obj.material instanceof THREE.ShaderMaterial) {
          shaderCoreCount++;
        }

        // Verify ADS Sight Corridor Clearance: no mesh in ULTRA_LEGENDARY_ATTACHMENTS may block
        // the central first-person ADS line of sight (|x| < 0.014, y > 0.040)
        meshBox.setFromObject(obj);
        if (!meshBox.isEmpty()) {
          const intrudesCenterX = meshBox.min.x < 0.014 && meshBox.max.x > -0.014;
          const intrudesSightY = meshBox.max.y > 0.041;
          assert.equal(
            intrudesCenterX && intrudesSightY,
            false,
            `Mesh in ${expected.id} (${expected.targetWeaponId}) intrudes into ADS sight corridor: x=[${meshBox.min.x.toFixed(3)}, ${meshBox.max.x.toFixed(3)}], maxY=${meshBox.max.y.toFixed(3)}`
          );
        }
      }
      if (obj instanceof THREE.Points) {
        pointSystemsCount++;
      }
    });

    // Verify any optical scope/reflex/holo glass lens remains transparent after skin application
    rig.group.traverse((child) => {
      if (child instanceof THREE.Mesh && opticGlassNames.has(child.name)) {
        const mat = child.material as THREE.MeshStandardMaterial;
        assert.equal(
          mat.transparent,
          true,
          `Optic lens ${child.name} on ${expected.targetWeaponId} must stay transparent`
        );
        assert.ok(
          mat.opacity <= 0.2,
          `Optic lens ${child.name} on ${expected.targetWeaponId} must stay low opacity (${mat.opacity})`
        );
        assert.equal(
          mat.depthWrite,
          false,
          `Optic lens ${child.name} on ${expected.targetWeaponId} must keep depthWrite=false`
        );
      }
    });

    assert.ok(
      meshCount >= 18,
      `Expected >= 18 multi-part sculpted 3D meshes in ${expected.id}, found ${meshCount}`
    );
    assert.ok(
      pbrPhysicalCount >= 3,
      `Expected PBR MeshPhysicalMaterial armor/glass plates in ${expected.id}, found ${pbrPhysicalCount}`
    );
    assert.ok(
      shaderCoreCount >= 1 || pointSystemsCount >= 1,
      `Expected animated ShaderMaterial core or THREE.Points emitter in ${expected.id}`
    );

    const animNodes = ultraGroup.userData.animNodes;
    assert.ok(animNodes, `animNodes must be populated on ${expected.id}`);
    assert.ok(
      animNodes.emissiveMaterials.length >= 2,
      `Expected animated emissive materials on ${expected.id}`
    );

    // Step animation at t = 0.25s and t = 1.95s and verify 3D state changes
    updateAnimatedWeaponSkinOnGroup(rig.group, expected.id, 0.25);
    const firstEmissiveT1 = animNodes.emissiveMaterials[0].mat.emissiveIntensity;

    updateAnimatedWeaponSkinOnGroup(rig.group, expected.id, 1.95);
    const firstEmissiveT2 = animNodes.emissiveMaterials[0].mat.emissiveIntensity;

    assert.notEqual(
      firstEmissiveT1,
      firstEmissiveT2,
      `Emissive intensity should pulse over time for ${expected.id}`
    );

    // Attempting to apply another weapon's exclusive Ultra Legendary skin onto this weapon must be rejected and clear attachments
    const incompatibleSkinId =
      expected.id === 'ultra_mp40_dragonfire_overlord'
        ? 'ultra_mp7_raijin_overdrive'
        : 'ultra_mp40_dragonfire_overlord';
    applyWeaponSkinToGroup(rig.group, incompatibleSkinId);
    const afterIncompatible = rig.group.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_GROUP_NAME);
    assert.equal(
      afterIncompatible,
      undefined,
      `Applying incompatible skin ${incompatibleSkinId} onto ${expected.targetWeaponId} must remove ULTRA_LEGENDARY_ATTACHMENTS`
    );
  }
});

test('Marketplace Ultra Legendary skins are unlocked for developer by default and reject currency purchase when locked (Preview Only)', () => {
  const devProfile = ProgressionManager.load();
  for (const expected of EXPECTED_ULTRA_SKINS) {
    assert.ok(
      devProfile.unlockedCosmetics.includes(expected.id),
      `Developer profile should have ${expected.id} unlocked by default`
    );
  }

  const initialCredits = devProfile.credits;
  const initialDiamonds = devProfile.diamonds;
  const equipRes = ProgressionManager.unlockOrEquipCosmetic(
    devProfile,
    'ultra_ak47_molten_warlord',
    'coins'
  );
  assert.equal(equipRes.status, 'equipped');
  assert.equal(equipRes.profile.credits, initialCredits);
  assert.equal(equipRes.profile.diamonds, initialDiamonds);
  assert.equal(
    ProgressionManager.getEffectiveSkinForWeapon(equipRes.profile, 'ak47'),
    'ultra_ak47_molten_warlord'
  );

  // Phase B: Special/Ultra Legendary skins reject N-Coins and are purchasable with Diamonds ONLY (6,000–10,000 Diamonds)
  const playerProfile = {
    ...devProfile,
    credits: 999999,
    diamonds: 25000,
    unlockedCosmetics: devProfile.unlockedCosmetics.filter(
      (id) => id !== 'ultra_m416_sovereign_plasma'
    ),
  };
  const buyCoinsRes = ProgressionManager.unlockOrEquipCosmetic(
    playerProfile,
    'ultra_m416_sovereign_plasma',
    'coins'
  );
  assert.equal(
    buyCoinsRes.status,
    'insufficient_funds',
    'Ultra Legendary skin must NEVER be purchasable with N-Coins'
  );
  const buyDiamondsRes = ProgressionManager.unlockOrEquipCosmetic(
    playerProfile,
    'ultra_m416_sovereign_plasma',
    'diamonds'
  );
  assert.equal(
    buyDiamondsRes.status,
    'unlocked_and_equipped',
    'Ultra Legendary skin must be purchasable with Diamonds (6,000–10,000 Diamonds)'
  );
  const spent = playerProfile.diamonds - buyDiamondsRes.profile.diamonds;
  assert.ok(spent >= 6000 && spent <= 10000, `Expected 6,000-10,000 Diamonds spent, got ${spent}`);
});

test('In-Game First-Person Viewmodel and Third-Person Character gunProp automatically attach and animate Ultra Legendary skins during gameplay', () => {
  const profile = ProgressionManager.load();

  for (const expected of EXPECTED_ULTRA_SKINS) {
    const effectiveSkinId = ProgressionManager.getEffectiveSkinForWeapon(
      profile,
      expected.targetWeaponId
    );
    assert.equal(
      effectiveSkinId,
      expected.id,
      `Default profile must map ${expected.targetWeaponId} to ${expected.id} for immediate in-game play`
    );

    // 1. First-person in-game viewmodel render loop simulation
    const fpRig = createWeaponModel(expected.targetWeaponId);
    updateAnimatedWeaponSkinOnGroup(fpRig.group, effectiveSkinId, 1.25);

    const fpUltraAttachment = fpRig.group.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_GROUP_NAME);
    assert.ok(
      fpUltraAttachment,
      `First-person in-game viewmodel for ${expected.targetWeaponId} must automatically attach ${expected.id} during render loop`
    );
    assert.equal(fpRig.group.userData.__appliedWeaponSkinId, expected.id);
  }

  // 2. Third-person in-game character gunProp switching simulation across old and new Ultra weapons
  const character = createCharacterModel('alpha', undefined, 'char_vanguard_default');
  updateCharacterWeaponProp(character, 'ak47', 'ultra_ak47_molten_warlord');
  assert.ok(
    character.gunProp.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_GROUP_NAME),
    'Third-person character gunProp must attach ULTRA_LEGENDARY_ATTACHMENTS for AK47 Molten Warlord'
  );

  updateCharacterWeaponProp(character, 'bizon', 'ultra_bizon_venom_cobra');
  const tpUltraAttachment = character.gunProp.getObjectByName(
    ULTRA_LEGENDARY_ATTACHMENT_GROUP_NAME
  );
  assert.ok(
    tpUltraAttachment,
    'Third-person character gunProp must attach ULTRA_LEGENDARY_ATTACHMENTS when switching to Bizon Venom Cobra in-game'
  );
  assert.equal(tpUltraAttachment.userData.__ultraSkinId, 'ultra_bizon_venom_cobra');
});
