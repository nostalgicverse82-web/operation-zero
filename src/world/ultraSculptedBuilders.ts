import * as THREE from 'three';
import { populateUltraSkinAttachments28to54 } from './ultraSculptedBuilders28to54';
import { populateUltraSkinAttachments55to81 } from './ultraSculptedBuilders55to81';
import { populateUltraSkinAttachments82to92 } from './ultraSculptedBuilders82to92';
import {
  createRichPbrMaterial,
  createFacetedCrystalMaterial,
  createMasterReactorShaderMaterial,
  getRadialSparkParticleTexture,
  SurfacePatternKind,
} from './ultraMaterialsAndTextures';
import {
  buildFullChassisLegendaryCarapace,
  buildFlushMagazineTurbineWindow,
  buildClockworkGearTrainChamber,
  buildPlanetaryOrreryChamber,
  buildMasterDragonSkull,
  buildMasterFeatheredWingPair,
  buildMasterOniMask,
  buildMasterCobraOrViperHead,
  buildMasterWolfHead,
  buildMasterMythicCrestHead,
  getSculptedFeatherBladeGeometry,
} from './ultraAnatomySculptors';

export const ULTRA_LEGENDARY_ATTACHMENT_NAME = 'ULTRA_LEGENDARY_ATTACHMENTS';

export function createPbrArmorMaterial(
  colorHex: number,
  options?: {
    metalness?: number;
    roughness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    emissiveHex?: number;
    emissiveIntensity?: number;
    pattern?: SurfacePatternKind;
  }
): THREE.MeshPhysicalMaterial {
  return createRichPbrMaterial(colorHex, {
    metalness: options?.metalness ?? 0.88,
    roughness: options?.roughness ?? 0.18,
    clearcoat: options?.clearcoat ?? 0.78,
    clearcoatRoughness: options?.clearcoatRoughness ?? 0.12,
    emissiveHex: options?.emissiveHex ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    pattern: options?.pattern ?? 'machined_titanium',
    bumpScale: 0.014,
  });
}

export function createPbrGlassMaterial(
  tintHex: number,
  opacity = 0.34
): THREE.MeshPhysicalMaterial {
  return createFacetedCrystalMaterial(tintHex, opacity);
}

export function createBloomEmissiveMaterial(
  colorHex: number,
  emissiveIntensity = 2.75
): THREE.MeshStandardMaterial {
  const col = new THREE.Color(colorHex);
  return new THREE.MeshStandardMaterial({
    color: col,
    emissive: col.clone(),
    emissiveIntensity,
    roughness: 0.12,
    metalness: 0.25,
  });
}

export function createCoreShaderMaterial(
  colorAHex: number,
  colorBHex: number
): THREE.ShaderMaterial {
  return createMasterReactorShaderMaterial('plasma', colorAHex, colorBHex);
}

export function addParticleField(
  parent: THREE.Group,
  colorHex: number,
  secondaryColorHex: number,
  count: number,
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number; zSpread: number },
  size = 0.019
): THREE.Points {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const c1 = new THREE.Color(colorHex);
  const c2 = new THREE.Color(secondaryColorHex);

  for (let i = 0; i < count; i++) {
    const t = (i * 0.61803398875) % 1;
    const t2 = ((i * 0.38196601125) + 0.17) % 1;
    const t3 = ((i * 0.7548776662) + 0.31) % 1;
    positions[i * 3] = bounds.xMin + t * (bounds.xMax - bounds.xMin);
    positions[i * 3 + 1] = bounds.yMin + t2 * (bounds.yMax - bounds.yMin);
    positions[i * 3 + 2] = (t3 - 0.5) * bounds.zSpread * 2;
    const col = i % 2 === 0 ? c1 : c2;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    phases[i] = i * 0.73;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const mat = new THREE.PointsMaterial({
    size: Math.max(size, 0.007),
    map: getRadialSparkParticleTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.86,
    alphaTest: 0.02,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  points.userData.__ultraRole = 'particles';
  points.userData.__basePositions = Float32Array.from(positions);
  points.userData.__bounds = bounds;
  parent.add(points);
  return points;
}

export function addTubeConduit(
  parent: THREE.Group,
  pts: [number, number, number][],
  radius: number,
  material: THREE.Material,
  role = 'pulse_emissive',
  phase = 0
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, 24, radius, 8, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.__ultraRole = role;
  mesh.userData.__phase = phase;
  parent.add(mesh);
  return mesh;
}

export function addAnimatedCoreChamber(
  parent: THREE.Group,
  center: [number, number, number],
  options: {
    length: number;
    radius: number;
    glassTintHex: number;
    corePrimaryHex: number;
    coreSecondaryHex: number;
    ringHex: number;
    ringCount?: number;
    frameHex?: number;
  }
): THREE.Group {
  // If placed inside the vertical magazine (y < -0.06), build either a Translucent Molten Magma Reservoir
  // (for lava/fire weapons like AK47 Image 1) or a Flush Axial Turbine Window (for M4A1 Image 2)
  // at z = ±0.021 so it never pokes out the front/back of the 44mm magazine!
  if (center[1] < -0.06) {
    const isMagmaOrFire =
      options.glassTintHex === 0xff5400 ||
      options.coreSecondaryHex === 0xff3300 ||
      options.corePrimaryHex === 0xff5400 ||
      options.corePrimaryHex === 0xff4500;
    if (isMagmaOrFire) {
      const magGroup = new THREE.Group();
      magGroup.position.set(center[0] + 0.022, -0.095, center[2]);
      magGroup.rotation.z = -0.14;
      const magmaShader = createMasterReactorShaderMaterial(
        'magma',
        options.corePrimaryHex,
        options.coreSecondaryHex
      );
      const glassMat = createFacetedCrystalMaterial(options.glassTintHex, 0.34);
      const frameMat = createRichPbrMaterial(options.frameHex ?? 0x221815, {
        metalness: 0.9,
        roughness: 0.18,
      });
      for (const side of [-1, 1]) {
        const lavaPane = new THREE.Mesh(
          new THREE.BoxGeometry(0.032, 0.082, 0.0035),
          magmaShader
        );
        lavaPane.position.set(0, 0, side * 0.0205);
        lavaPane.userData.__ultraRole = 'shader_core';
        magGroup.add(lavaPane);

        const crystalPane = new THREE.Mesh(
          new THREE.BoxGeometry(0.035, 0.086, 0.002),
          glassMat
        );
        crystalPane.position.set(0, 0, side * 0.0225);
        magGroup.add(crystalPane);

        for (const strapY of [-0.028, 0.028]) {
          const strap = new THREE.Mesh(
            new THREE.BoxGeometry(0.039, 0.0055, 0.004),
            frameMat
          );
          strap.position.set(0, strapY, side * 0.023);
          magGroup.add(strap);
        }
      }
      parent.add(magGroup);
      return magGroup;
    }
    return buildFlushMagazineTurbineWindow(parent, [center[0] + 0.022, -0.095, center[2]], {
      trimHex: options.frameHex ?? options.ringHex,
      glowHex: options.corePrimaryHex,
    });
  }

  const clampedRadius = Math.min(options.radius, 0.032);
  const safeY = Math.min(center[1], 0.035 - clampedRadius * 1.12);
  const chamber = new THREE.Group();
  chamber.position.set(center[0], safeY, center[2]);

  // Dark obsidian honeycomb recessed chamber backdrop so the plasma reactor & rings pop with high contrast
  const backdropMat = createRichPbrMaterial(0x090712, {
    metalness: 0.78,
    roughness: 0.32,
    pattern: 'hex_honeycomb',
  });
  const backdrop = new THREE.Mesh(
    new THREE.BoxGeometry(options.length * 0.86, clampedRadius * 1.4, 0.014),
    backdropMat
  );
  chamber.add(backdrop);

  // Transparent sapphire glass housing
  const glassMat = createPbrGlassMaterial(options.glassTintHex, 0.26);
  const glassShell = new THREE.Mesh(
    new THREE.CylinderGeometry(clampedRadius, clampedRadius, options.length, 20),
    glassMat
  );
  glassShell.rotation.z = Math.PI / 2;
  chamber.add(glassShell);

  // End-cap collar rings with mechanical teeth + lateral spinning turbine rotors visible on both flanks
  const collarMat = createRichPbrMaterial(options.frameHex ?? 0xd4af37, {
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.85,
    pattern: 'royal_filigree',
  });
  const ringGlowMat = createBloomEmissiveMaterial(options.ringHex, 2.4);

  for (const dir of [-1, 1]) {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(clampedRadius * 1.12, clampedRadius * 1.12, 0.018, 16),
      collarMat
    );
    collar.rotation.z = Math.PI / 2;
    collar.position.x = dir * (options.length * 0.48);
    chamber.add(collar);

    // Lateral 10-blade spinning turbine rotor on left & right window faces (z = ±0.024)
    const rotor = new THREE.Group();
    rotor.position.set(options.length * 0.24, 0, dir * 0.024);
    rotor.userData.__ultraRole = 'gear_mesh';
    rotor.userData.__gearSpeed = dir * 3.8;
    for (let b = 0; b < 10; b++) {
      const ang = (b / 10) * Math.PI * 2;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(clampedRadius * 0.48, 0.0032, 0.0025),
        b % 2 === 0 ? collarMat : ringGlowMat
      );
      blade.position.set(Math.cos(ang) * (clampedRadius * 0.34), Math.sin(ang) * (clampedRadius * 0.34), 0);
      blade.rotation.set(0.35, 0, ang);
      rotor.add(blade);
    }
    chamber.add(rotor);
  }

  // Animated Shader Core extending out to |z| = 0.027 so it is 100% visible through the panoramic receiver window
  const shaderMat = createCoreShaderMaterial(options.corePrimaryHex, options.coreSecondaryHex);
  const coreMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(clampedRadius * 0.62, 2),
    shaderMat
  );
  coreMesh.scale.set(1.25, 0.95, 1.48);
  coreMesh.position.x = -options.length * 0.08;
  coreMesh.userData.__ultraRole = 'shader_core';
  chamber.add(coreMesh);

  const innerCrystal = new THREE.Mesh(
    new THREE.IcosahedronGeometry(clampedRadius * 0.46, 1),
    createBloomEmissiveMaterial(options.corePrimaryHex, 2.5)
  );
  innerCrystal.scale.set(1.1, 0.95, 1.42);
  innerCrystal.position.x = options.length * 0.22;
  innerCrystal.userData.__ultraRole = 'spin_core';
  innerCrystal.userData.__spinSpeed = 2.8;
  chamber.add(innerCrystal);

  // Counter-rotating Torus orbital rings visible across the chamber window
  const ringCount = options.ringCount ?? 3;
  for (let i = 0; i < ringCount; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(clampedRadius * (0.72 + i * 0.06), 0.0034, 10, 28),
      ringGlowMat
    );
    ring.position.x = (i - 1) * (options.length * 0.18);
    ring.rotation.set(i * 0.65, i * 0.5, i * 0.4);
    ring.userData.__ultraRole = 'orbit_ring';
    ring.userData.__ringIndex = i + 1;
    chamber.add(ring);
  }

  // Zero-light-cost volumetric inner corona aura (eliminates dynamic scene PointLight shader recompilations!)
  const auraSphere = new THREE.Mesh(
    new THREE.SphereGeometry(clampedRadius * 0.92, 12, 12),
    new THREE.MeshBasicMaterial({
      color: options.corePrimaryHex,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  auraSphere.userData.__ultraRole = 'core_light';
  chamber.add(auraSphere);

  parent.add(chamber);
  return chamber;
}

export interface CreatureHeadOptions {
  species: 'dragon' | 'wolf' | 'viper' | 'hellhound' | 'demon_skull' | 'jade_dragon';
  primaryArmorHex: number;
  secondaryTrimHex: number;
  eyeEmissiveHex: number;
  fangHex?: number;
  scale?: number;
  jawOpenRad?: number;
  translucentJade?: boolean;
}

/**
 * Delegates to the anatomical 50+ part 3D sculptors in `ultraAnatomySculptors.ts`
 * (beveled extrusions, curved tapered horns, individual maxillary/mandibular fangs,
 * flared cobra hoods, swept lupine wolf ears, and internal throat furnace cores).
 */
export function buildArticulatedCreatureHead(options: CreatureHeadOptions): THREE.Group {
  if (options.species === 'wolf' || options.species === 'hellhound') {
    return buildMasterWolfHead({
      armorHex: options.primaryArmorHex,
      trimHex: options.secondaryTrimHex,
      eyeHex: options.eyeEmissiveHex,
      scale: options.scale,
    });
  }
  if (options.species === 'viper') {
    return buildMasterCobraOrViperHead({
      scaleHex: options.primaryArmorHex,
      hoodTrimHex: options.secondaryTrimHex,
      venomHex: options.eyeEmissiveHex,
      scale: options.scale,
    });
  }
  return buildMasterDragonSkull({
    armorHex: options.primaryArmorHex,
    trimHex: options.secondaryTrimHex,
    eyeHex: options.eyeEmissiveHex,
    fangHex: options.fangHex,
    hornStyle: options.species === 'demon_skull' ? 'curved_ram' : 'swept_dragon',
    translucentJade: options.translucentJade,
    scale: options.scale,
  });
}

/**
 * Multi-Part Sculpted 3D Oni Demon Mask (48+ interlocking plates & curved tusks).
 */
export function buildSculptedOniMask(options: {
  maskHex: number;
  hornHex: number;
  eyeHex: number;
  fangHex?: number;
  scale?: number;
}): THREE.Group {
  return buildMasterOniMask({
    maskHex: options.maskHex,
    hornHex: options.hornHex,
    eyeHex: options.eyeHex,
    scale: options.scale,
  });
}

/**
 * Multi-Part Sculpted 3D Metallic Feather Wing Pair (54+ beveled feather blades sweeping
 * HIGH UPWARD and BACKWARD with real-time wing_flap animation).
 */
export function buildSculptedWingPair(options: {
  primaryFeatherHex: number;
  secondaryFeatherHex: number;
  glowTrimHex: number;
  featherPairs?: number;
  wingSpan?: number;
  sweepAngle?: number;
}): THREE.Group {
  return buildMasterFeatheredWingPair({
    primaryHex: options.primaryFeatherHex,
    secondaryHex: options.secondaryFeatherHex,
    glowHex: options.glowTrimHex,
    wingSpan: options.wingSpan ?? 1.0,
    elevationDeg: 28,
  });
}

/**
 * Multi-Part Sculpted 3D Mecha-Eagle / Raptor Head for ION-TALON (#27).
 */
export function buildSculptedMechaRaptorHead(options: {
  armorHex: number;
  trimHex: number;
  eyeHex: number;
}): THREE.Group {
  return buildMasterMythicCrestHead({
    archetype: 'raptor',
    primaryHex: options.armorHex,
    trimHex: options.trimHex,
    eyeHex: options.eyeHex,
    scale: 0.95,
  });
}

/**
 * Multi-Part Sculpted 3D Cyber-Shark / Piranha Head (32 interlocking plates) for SUPER-SHORTY (#16).
 */
export function buildSculptedPiranhaHead(): THREE.Group {
  const piranha = new THREE.Group();
  const metalMat = createPbrArmorMaterial(0x1e2536, {
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.7,
  });
  const cyanMat = createBloomEmissiveMaterial(0x00f5ff, 2.7);
  const pinkMat = createBloomEmissiveMaterial(0xff1493, 2.7);
  const toothMat = createPbrArmorMaterial(0xf8fafc, { metalness: 0.9, roughness: 0.12 });

  // Upper & lower armored hydro-jaws enclosing the front barrel
  const upperJaw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.058, 0.088), metalMat);
  upperJaw.position.set(0.02, 0.036, 0);
  upperJaw.rotation.z = -0.08;
  piranha.add(upperJaw);

  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.038, 0.082), metalMat);
  lowerJaw.position.set(0.015, -0.028, 0);
  lowerJaw.rotation.z = 0.12;
  piranha.add(lowerJaw);

  // Multi-plate dorsal fin (5 interlocking plates)
  for (let d = 0; d < 5; d++) {
    const finPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.055 - d * 0.006, 0.01),
      d % 2 === 0 ? metalMat : cyanMat
    );
    finPlate.position.set(-0.02 - d * 0.024, 0.082 - d * 0.005, 0);
    finPlate.rotation.z = 0.42;
    piranha.add(finPlate);
  }

  // Left & Right cyber eyes, glowing gill slits, pectoral fins, and 16 razor steel teeth
  for (const side of [-1, 1]) {
    const outerEye = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 8, 18), pinkMat);
    outerEye.position.set(0.045, 0.038, side * 0.046);
    outerEye.userData.__ultraRole = 'pulse_emissive';
    piranha.add(outerEye);

    const innerEye = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 10), cyanMat);
    innerEye.position.set(0.045, 0.038, side * 0.046);
    piranha.add(innerEye);

    // 4 glowing gill slits per side
    for (let g = 0; g < 4; g++) {
      const gill = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.034, 0.008),
        g % 2 === 0 ? cyanMat : pinkMat
      );
      gill.position.set(-0.025 - g * 0.018, 0.022, side * 0.046);
      gill.rotation.z = 0.28;
      gill.userData.__ultraRole = 'pulse_emissive';
      piranha.add(gill);
    }

    // Pectoral fin
    const pecFin = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.036), metalMat);
    pecFin.position.set(-0.03, -0.01, side * 0.056);
    pecFin.rotation.set(side * 0.35, -side * 0.25, 0.2);
    piranha.add(pecFin);

    // 4 upper + 4 lower razor teeth per side (16 total)
    for (let t = 0; t < 4; t++) {
      const uTooth = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.022, 5), toothMat);
      uTooth.position.set(0.045 + t * 0.022, 0.004, side * 0.036);
      uTooth.rotation.z = Math.PI + 0.12;
      piranha.add(uTooth);

      const lTooth = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.022, 5), toothMat);
      lTooth.position.set(0.04 + t * 0.022, -0.008, side * 0.034);
      lTooth.rotation.z = -0.12;
      piranha.add(lTooth);
    }
  }

  return piranha;
}

// ============================================================================
// WEAPONS 1 TO 27 ULTRA LEGENDARY SCULPTED 3D ATTACHMENT BUILDERS
// ============================================================================

const COMPACT_ULTRA_SKINS = new Set([
  'ultra_kriss_cryo_frostbite',
  'ultra_mp40_dragonfire_overlord',
  'ultra_mp7_raijin_overdrive',
  'ultra_mp5sd_spectral_wraith',
  'ultra_pp90_quantum_helix',
  'ultra_shorty_neon_piranha',
  'ultra_m9a3_celestial_seraphim',
  'ultra_python_hellhound_brimstone',
  'ultra_m93r_synthwave_valkyrie',
  'ultra_mk23_phantom_eclipse',
  'ultra_volt_tesla_hurricane',
  'ultra_iontalon_mecha_raptor',
  'ultra_mp5_abyssal_manta',
  'ultra_deagle_pharaoh_sungod',
  'ultra_usp_cyber_wraith',
  'ultra_kingfisher_halcyon_leviathan',
  'ultra_bizon_venom_cobra',
  'ultra_cg15_quantum_matrix',
  'ultra_mac10_neon_oni',
  'ultra_p90_astral_nebula',
  'ultra_skorp_mecha_scorpion',
  'ultra_thompson_hellfire_mafia',
  'ultra_ump_cryo_valkyrie',
  'ultra_vector_tachyon_overdrive',
  'ultra_mag7_supernova_dragon',
  'ultra_g18_synthwave_cyberdragon',
  'ultra_handcannon_supernova_goliath',
  'ultra_m1873_hellhound_brimstone',
  'ultra_m1917_chrono_valkyrie',
  'ultra_m500_astral_leviathan',
  'ultra_miniuzi_raijin_overdrive',
  'ultra_m79_emerald_bioviper',
]);

const SNIPER_LONG_ULTRA_SKINS = new Set([
  'ultra_dsr50_astral_valkyrie',
  'ultra_m200_chrono_reaper',
  'ultra_m110_jade_dragon',
  'ultra_mk14_mecha_titan',
  'ultra_arclight_astral_judicator',
  'ultra_vss_shadow_necromancer',
  'ultra_awm_voidstar_leviathan',
  'ultra_kar98k_valkyrie_frostrune',
  'ultra_m24_abyssal_wraith',
  'ultra_m82b_omega_railtitan',
  'ultra_vsk94_phantom_kitsune',
  'ultra_treatmentsniper_seraphim_lifeblood',
  'ultra_ac80_thunder_valkyrie',
  'ultra_m14_infernal_warlord',
  'ultra_sks_emerald_jadeserpent',
  'ultra_svd_bloodmoon_eclipse',
  'ultra_winchester_celestial_phoenix',
  'ultra_woodpecker_cyber_raptor',
  'ultra_rgs50_omega_singularity',
]);

function applyFullChassisConversionForSkin(skinId: string, group: THREE.Group): void {
  const lengthScale = COMPACT_ULTRA_SKINS.has(skinId)
    ? 0.76
    : SNIPER_LONG_ULTRA_SKINS.has(skinId)
    ? 1.22
    : 1.0;

  let primaryHex = 0x111522;
  let secondaryHex = 0x1e293b;
  let trimHex = 0xfbbf24;
  let emissiveHex = 0x00f5ff;
  let pattern: SurfacePatternKind = 'carbon_fiber';
  let muzzleStyle: 'brake' | 'suppressor' | 'rail_fork' | 'none' = 'brake';

  let magWindowMode: 'plasma' | 'singularity' | 'magma' | 'bio_venom' | 'turbine' | 'none' = 'plasma';

  if (
    skinId.includes('dragon') ||
    skinId.includes('molten') ||
    skinId.includes('cerberus') ||
    skinId.includes('hell') ||
    skinId.includes('salamander') ||
    skinId.includes('wyvern')
  ) {
    primaryHex = 0x18110e;
    secondaryHex = 0x3b2318;
    trimHex = 0xd97706;
    emissiveHex = 0xff5400;
    pattern = 'obsidian_fracture';
    magWindowMode = 'magma';
  } else if (
    skinId.includes('valkyrie') ||
    skinId.includes('seraphim') ||
    skinId.includes('pegasus') ||
    skinId.includes('caduceus')
  ) {
    primaryHex = 0xf1f5f9;
    secondaryHex = 0x1e3a8a;
    trimHex = 0xfbbf24;
    emissiveHex = 0x00f5ff;
    pattern = 'royal_filigree';
    muzzleStyle = 'rail_fork';
    magWindowMode = 'turbine';
  } else if (
    skinId.includes('abyssal') ||
    skinId.includes('void') ||
    skinId.includes('singularity') ||
    skinId.includes('chrono') ||
    skinId.includes('eclipse')
  ) {
    primaryHex = 0x140d26;
    secondaryHex = 0x2e1065;
    trimHex = 0xfbbf24;
    emissiveHex = 0xa855f7;
    pattern = 'hex_honeycomb';
    muzzleStyle = 'suppressor';
    magWindowMode = 'singularity';
  } else if (
    skinId.includes('viper') ||
    skinId.includes('cobra') ||
    skinId.includes('jade') ||
    skinId.includes('necromancer') ||
    skinId.includes('halcyon')
  ) {
    primaryHex = 0x07261d;
    secondaryHex = 0x064e3b;
    trimHex = 0x10b981;
    emissiveHex = 0x39ff14;
    pattern = 'dragon_scales';
    magWindowMode = 'bio_venom';
  } else if (
    skinId.includes('ronin') ||
    skinId.includes('oni') ||
    skinId.includes('samurai') ||
    skinId.includes('kitsune')
  ) {
    primaryHex = 0x1a0f16;
    secondaryHex = 0x991b1b;
    trimHex = 0xe2e8f0;
    emissiveHex = 0xff1493;
    pattern = 'damascus_steel';
    magWindowMode = 'plasma';
  } else if (
    skinId.includes('solar') ||
    skinId.includes('pharaoh') ||
    skinId.includes('starforge')
  ) {
    primaryHex = 0x1c160d;
    secondaryHex = 0xfbbf24;
    trimHex = 0xfef08a;
    emissiveHex = 0xff9e00;
    pattern = 'royal_filigree';
    magWindowMode = 'magma';
  }

  // Bullpups / pistols / shotguns / revolvers / launchers skip central vertical rifle magazine window
  if (
    skinId.includes('famas') ||
    skinId.includes('aug') ||
    skinId.includes('groza') ||
    skinId.includes('p90') ||
    skinId.includes('pp90') ||
    skinId.includes('bizon') ||
    skinId.includes('shorty') ||
    skinId.includes('m1014') ||
    skinId.includes('spas12') ||
    skinId.includes('m9a3') ||
    skinId.includes('python') ||
    skinId.includes('m93r') ||
    skinId.includes('mk23') ||
    skinId.includes('deagle') ||
    skinId.includes('usp') ||
    skinId.includes('rgs50') ||
    skinId.includes('m79') ||
    skinId.includes('mgl140') ||
    skinId.includes('fgl24') ||
    skinId.includes('minigun') ||
    skinId.includes('crossbow') ||
    skinId.includes('m60') ||
    skinId.includes('rpk') ||
    skinId.includes('g18') ||
    skinId.includes('handcannon') ||
    skinId.includes('m1873') ||
    skinId.includes('m1917') ||
    skinId.includes('m500') ||
    skinId.includes('miniuzi')
  ) {
    magWindowMode = 'none';
  }

  buildFullChassisLegendaryCarapace(group, {
    primaryHex,
    secondaryHex,
    trimHex,
    emissiveHex,
    pattern,
    lengthScale,
    muzzleStyle,
    magWindowMode,
  });
}

export function populateUltraSkinAttachments(skinId: string, group: THREE.Group): void {
  // Step 0: Wrap the entire base weapon chassis in beveled multi-plate legendary armor & mechanical linkages
  // (M416 Sovereign Plasma Core uses its own bespoke flush-fitted CAD precision conversion below)
  if (skinId !== 'ultra_m416_sovereign_plasma') {
    applyFullChassisConversionForSkin(skinId, group);
  }

  switch (skinId) {
    // 1. M416 VANGUARD — Sovereign Plasma Core (Flush Precision-Machined Obsidian & 24K Gold CAD Conversion)
    // Zero sticking-out spikes, zero floating diamond clutter, 100% hand & ADS sightline clearance,
    // reads as a luxury manufactured firearm even with emissives turned completely off.
    case 'ultra_m416_sovereign_plasma': {
      const obsidianMat = createPbrArmorMaterial(0x10141d, {
        metalness: 0.74,
        roughness: 0.30,
        clearcoat: 0.45,
        pattern: 'carbon_fiber',
      });
      const titaniumMat = createPbrArmorMaterial(0x2c3442, {
        metalness: 0.86,
        roughness: 0.26,
        clearcoat: 0.30,
        pattern: 'machined_titanium',
      });
      const goldMat = createPbrArmorMaterial(0xeab538, {
        metalness: 0.94,
        roughness: 0.18,
        clearcoat: 0.55,
        pattern: 'royal_filigree',
      });
      const cyanCoreMat = createBloomEmissiveMaterial(0x22d3ee, 1.45);
      const glassPanelMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b2538,
        roughness: 0.08,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      });

      // NOTE: Ultra attachment group is rotated +90 deg Y onto weapon space, so:
      // local +X = weapon -Z (toward muzzle), local +Y = weapon +Y (up), local ±Z = weapon ±X (right/left flanks)

      // 1. Flush chamfered obsidian-and-gold receiver shoulder plates & lower receiver inlays
      const upperShroudGeo = new THREE.BoxGeometry(0.31, 0.015, 0.0045);
      const lowerSillGeo = new THREE.BoxGeometry(0.24, 0.011, 0.0042);
      const goldFiligreeBarGeo = new THREE.BoxGeometry(0.29, 0.0048, 0.0032);
      const hgChamferTrimGeo = new THREE.BoxGeometry(0.27, 0.0062, 0.0038);
      const stockInlayGeo = new THREE.BoxGeometry(0.17, 0.022, 0.0035);

      for (const side of [-1, 1]) {
        // Upper receiver flush armor fascia + crisp 24K gold bevel trim
        const upperPlate = new THREE.Mesh(upperShroudGeo, obsidianMat);
        upperPlate.position.set(0.01, 0.033, side * 0.0272);
        group.add(upperPlate);

        const upperGoldEdge = new THREE.Mesh(goldFiligreeBarGeo, goldMat);
        upperGoldEdge.position.set(0.01, 0.042, side * 0.0265);
        group.add(upperGoldEdge);

        const lowerGoldSill = new THREE.Mesh(lowerSillGeo, goldMat);
        lowerGoldSill.position.set(-0.01, -0.012, side * 0.0268);
        group.add(lowerGoldSill);

        // Sleek recessed panoramic plasma core channel framed in chamfered brushed gold
        // (sits cleanly along upper-mid receiver x ∈ [-0.04..0.18], completely clear of left hand & magazine)
        const bayBack = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.020, 0.0025), obsidianMat);
        bayBack.position.set(0.06, 0.013, side * 0.0268);
        group.add(bayBack);

        const coreRail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0032, 0.0032, 0.175, 10),
          cyanCoreMat
        );
        coreRail.rotation.z = Math.PI / 2;
        coreRail.position.set(0.06, 0.013, side * 0.0282);
        coreRail.userData.__ultraRole = 'pulse_emissive';
        coreRail.userData.__phase = side * 0.4;
        group.add(coreRail);

        // Precision machined gold rib bridges clamping the recessed plasma viewport
        for (let r = 0; r < 4; r++) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.024, 0.0042), goldMat);
          rib.position.set(-0.025 + r * 0.056, 0.013, side * 0.0294);
          rib.rotation.z = -0.18;
          group.add(rib);
        }

        const bayGlass = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.016, 0.0018), glassPanelMat);
        bayGlass.position.set(0.06, 0.013, side * 0.0298);
        group.add(bayGlass);

        // Flush 45-degree gold chamfer inlays tracing the octagonal M-LOK handguard
        const hgUpperTrim = new THREE.Mesh(hgChamferTrimGeo, goldMat);
        hgUpperTrim.position.set(0.355, 0.032, side * 0.0225);
        hgUpperTrim.rotation.x = side * Math.PI * 0.25;
        group.add(hgUpperTrim);

        const hgLowerTrim = new THREE.Mesh(hgChamferTrimGeo, titaniumMat);
        hgLowerTrim.position.set(0.355, -0.008, side * 0.0225);
        hgLowerTrim.rotation.x = -side * Math.PI * 0.25;
        group.add(hgLowerTrim);

        // Crisp machined gold rail cheek accents along top Picatinny flank (|z| = 0.0185, zero ADS obstruction)
        const topRailGoldL = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.0042, 0.0038), goldMat);
        topRailGoldL.position.set(0.16, 0.047, side * 0.0185);
        group.add(topRailGoldL);

        // Flush machined gold-and-obsidian cheek plate on SOPMOD buttstock
        const stockInlay = new THREE.Mesh(stockInlayGeo, obsidianMat);
        stockInlay.position.set(-0.27, 0.008, side * 0.026);
        group.add(stockInlay);

        const stockGoldStripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.0042, 0.0032), goldMat);
        stockGoldStripe.position.set(-0.27, 0.021, side * 0.027);
        group.add(stockGoldStripe);

        // Precision machined hex fasteners along receiver spine
        for (let b = 0; b < 4; b++) {
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.003, 6), goldMat);
          bolt.rotation.x = Math.PI / 2;
          bolt.position.set(-0.11 + b * 0.095, 0.034, side * 0.030);
          group.add(bolt);
        }
      }

      // 2. Machined 24K gold barrel-nut clamping collar, flared magwell rim, and muzzle compensator crown
      const goldNutCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0278, 0.0278, 0.014, 16),
        goldMat
      );
      goldNutCollar.rotation.z = Math.PI / 2;
      goldNutCollar.position.set(0.195, 0.014, 0);
      group.add(goldNutCollar);

      const magwellGoldRim = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.0065, 0.059), goldMat);
      magwellGoldRim.position.set(0.056, -0.059, 0);
      group.add(magwellGoldRim);

      const muzzleCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0142, 0.0132, 0.022, 16),
        goldMat
      );
      muzzleCrown.rotation.z = Math.PI / 2;
      muzzleCrown.position.set(0.694, 0.016, 0);
      group.add(muzzleCrown);

      // Subtle controlled gold-framed plasma conduit inside the upper handguard vent groove (flush, zero protrusion)
      const upperConduit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0024, 0.0024, 0.25, 8),
        cyanCoreMat
      );
      upperConduit.rotation.z = Math.PI / 2;
      upperConduit.position.set(0.355, 0.034, 0);
      upperConduit.userData.__ultraRole = 'pulse_emissive';
      group.add(upperConduit);

      break;
    }

    // 2. ODEN-127 — Abyssal Void Behemoth
    case 'ultra_oden_abyssal_behemoth': {
      const darkMatterMat = createPbrArmorMaterial(0x160d29, {
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.68,
      });
      const magentaGlow = createBloomEmissiveMaterial(0xf43f5e, 2.8);
      const violetGlow = createBloomEmissiveMaterial(0xc084fc, 2.7);

      // Massive rectangular vented bullpup suppressor shroud
      const suppShroud = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.092, 0.084),
        darkMatterMat
      );
      suppShroud.position.set(0.42, 0.046, 0);
      group.add(suppShroud);

      // 16 glowing magenta internal suppressor baffles
      for (let b = 0; b < 8; b++) {
        for (const side of [-1, 1]) {
          const baffle = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, 0.026, 0.012),
            b % 2 === 0 ? magentaGlow : violetGlow
          );
          baffle.position.set(0.29 + b * 0.034, 0.046, side * 0.043);
          baffle.userData.__ultraRole = 'pulse_emissive';
          baffle.userData.__phase = b * 0.4;
          group.add(baffle);
        }
      }

      // Violet singularity core in receiver
      addAnimatedCoreChamber(group, [-0.04, 0.048, 0], {
        length: 0.17,
        radius: 0.038,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0xd946ef,
        coreSecondaryHex: 0x7c3aed,
        ringHex: 0xf472b6,
        ringCount: 3,
        frameHex: 0x4c1d95,
      });

      // 6 braided purple power cables feeding from rear bullpup magwell into core
      for (const side of [-1, 1]) {
        for (let c = 0; c < 3; c++) {
          addTubeConduit(
            group,
            [
              [-0.24, -0.04 + c * 0.025, side * 0.035],
              [-0.14, 0.02 + c * 0.018, side * (0.042 + c * 0.004)],
              [-0.02, 0.045, side * 0.038],
              [0.24, 0.046, side * 0.036],
            ],
            0.0055,
            c % 2 === 0 ? violetGlow : magentaGlow,
            'pulse_emissive',
            c
          );
        }
      }
      addParticleField(group, 0xd946ef, 0x8b5cf6, 36, {
        xMin: -0.28,
        xMax: 0.56,
        yMin: -0.14,
        yMax: 0.16,
        zSpread: 0.09,
      });
      break;
    }

    // 3. M16A4 — Cyber-Ronin Bloodline
    case 'ultra_m16a4_cyber_ronin': {
      const crimsonArmor = createPbrArmorMaterial(0x991b1b, {
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.75,
      });
      const silverArmor = createPbrArmorMaterial(0xd1d5db, {
        metalness: 0.92,
        roughness: 0.15,
        clearcoat: 0.75,
      });
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.8);

      // Multi-part sculpted 3D silver Oni demon mask on both sides of magwell
      for (const side of [-1, 1]) {
        const oni = buildSculptedOniMask({
          maskHex: 0xd1d5db,
          hornHex: 0x991b1b,
          eyeHex: 0x00f5ff,
          scale: 0.95,
        });
        oni.position.set(0.01, 0.032, side * 0.038);
        oni.rotation.y = side > 0 ? 0 : Math.PI;
        group.add(oni);
      }

      // Layered crimson samurai sode shoulder plates along receiver & stock
      for (let p = 0; p < 6; p++) {
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(0.048, 0.024, 0.078),
          p % 2 === 0 ? crimsonArmor : silverArmor
        );
        plate.position.set(-0.26 + p * 0.09, 0.078, 0);
        plate.rotation.z = -0.12;
        group.add(plate);
      }

      // 8 branching cyan lightning veins across the handguard
      for (const side of [-1, 1]) {
        for (let b = 0; b < 3; b++) {
          addTubeConduit(
            group,
            [
              [0.08, 0.035 + b * 0.012, side * 0.038],
              [0.18, 0.052 - b * 0.01, side * 0.041],
              [0.28, 0.032 + b * 0.014, side * 0.039],
              [0.38, 0.048, side * 0.035],
            ],
            0.0045,
            cyanGlow,
            'electric_arc',
            b
          );
        }
      }

      // Windowed cyan energy cell magazine + swaying twin-katana charm
      addAnimatedCoreChamber(group, [0.02, -0.11, 0], {
        length: 0.11,
        radius: 0.022,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xef4444,
        ringHex: 0x00f5ff,
        ringCount: 2,
        frameHex: 0x991b1b,
      });

      const charm = new THREE.Group();
      charm.position.set(-0.14, -0.01, 0.046);
      charm.userData.__ultraRole = 'charm_sway';
      for (const k of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.075, 0.004), cyanGlow);
        blade.position.set(k * 0.008, -0.04, 0);
        blade.rotation.z = k * 0.22;
        charm.add(blade);
      }
      group.add(charm);

      addParticleField(group, 0x00f5ff, 0xef4444, 30, {
        xMin: -0.25,
        xMax: 0.44,
        yMin: -0.16,
        yMax: 0.15,
        zSpread: 0.09,
      });
      break;
    }

    // 4. ACR-6.8 — Solar Hypernova Reactor
    case 'ultra_acr_solar_hypernova': {
      const pearlMat = createPbrArmorMaterial(0xf8fafc, {
        metalness: 0.65,
        roughness: 0.16,
        clearcoat: 0.85,
      });
      const goldMat = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.8,
      });
      const solarGlow = createBloomEmissiveMaterial(0xff9e00, 2.9);

      // Blazing 3D golden solar system planetary orrery inside glass receiver
      buildPlanetaryOrreryChamber(group, [-0.01, 0.014, 0], {
        length: 0.21,
        radius: 0.033,
        starHex: 0xffbe0b,
        planetHexes: [0x00f5ff, 0xfb5607, 0xa855f7],
        ringHex: 0xfbbf24,
      });

      // Pearl-white & gold filigree plates + 12 glowing orange heat-sink slots
      for (let s = 0; s < 6; s++) {
        for (const side of [-1, 1]) {
          const filigree = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.016, 0.01),
            s % 2 === 0 ? goldMat : pearlMat
          );
          filigree.position.set(0.11 + s * 0.038, 0.062, side * 0.038);
          group.add(filigree);

          const slot = new THREE.Mesh(
            new THREE.BoxGeometry(0.024, 0.012, 0.012),
            solarGlow
          );
          slot.position.set(0.12 + s * 0.038, 0.036, side * 0.04);
          slot.userData.__ultraRole = 'pulse_emissive';
          slot.userData.__phase = s * 0.5;
          group.add(slot);
        }
      }

      addParticleField(group, 0xffbe0b, 0xfb5607, 36, {
        xMin: -0.25,
        xMax: 0.46,
        yMin: -0.14,
        yMax: 0.16,
        zSpread: 0.09,
      });
      break;
    }

    // 5. FAL-PARA — Emerald Bio-Viper Apex
    case 'ultra_fal_emerald_bioviper': {
      const viperArmor = createPbrArmorMaterial(0x064e3b, {
        metalness: 0.85,
        roughness: 0.22,
        clearcoat: 0.68,
      });
      const boneRibMat = createPbrArmorMaterial(0x1f2937, {
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.6,
      });
      const venomGlow = createBloomEmissiveMaterial(0x10b981, 2.8);
      const neonLime = createBloomEmissiveMaterial(0x84cc16, 2.8);

      // Multi-part sculpted dark-emerald Viper head over receiver biting the barrel
      const viperHead = buildArticulatedCreatureHead({
        species: 'viper',
        primaryArmorHex: 0x064e3b,
        secondaryTrimHex: 0x10b981,
        eyeEmissiveHex: 0x84cc16,
        scale: 1.05,
        jawOpenRad: 0.34,
      });
      viperHead.position.set(0.04, 0.056, 0);
      group.add(viperHead);

      // 14 skeletal ribcage ribs enclosing the handguard
      for (let r = 0; r < 7; r++) {
        for (const side of [-1, 1]) {
          const rib = new THREE.Mesh(
            new THREE.TorusGeometry(0.042, 0.0065, 8, 16, Math.PI * 0.85),
            r % 2 === 0 ? boneRibMat : viperArmor
          );
          rib.position.set(0.13 + r * 0.036, 0.044, 0);
          rib.rotation.set(0, Math.PI / 2, side * 0.45);
          group.add(rib);
        }
      }

      // Dual spiraling neon-green venom tubes extending out to the muzzle
      for (const spiralSign of [-1, 1]) {
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 14; k++) {
          const x = 0.08 + k * 0.028;
          const angle = k * 0.75 + (spiralSign > 0 ? 0 : Math.PI);
          pts.push([x, 0.044 + Math.sin(angle) * 0.024, Math.cos(angle) * 0.024]);
        }
        addTubeConduit(
          group,
          pts,
          0.0065,
          spiralSign > 0 ? neonLime : venomGlow,
          'pulse_emissive',
          spiralSign
        );
      }

      addParticleField(group, 0x84cc16, 0x10b981, 32, {
        xMin: -0.2,
        xMax: 0.48,
        yMin: -0.14,
        yMax: 0.16,
        zSpread: 0.09,
      });
      break;
    }

    // 6. KRISS K9 — Cryo-Frostbite Zero
    case 'ultra_kriss_cryo_frostbite': {
      const iceCrystalMat = createPbrGlassMaterial(0x7dd3fc, 0.48);
      const cryoGlow = createBloomEmissiveMaterial(0x00f5ff, 2.8);

      // 34-piece articulated roaring ice-wolf head at the muzzle
      const wolfHead = buildArticulatedCreatureHead({
        species: 'wolf',
        primaryArmorHex: 0xe0f2fe,
        secondaryTrimHex: 0x38bdf8,
        eyeEmissiveHex: 0x00f5ff,
        scale: 1.08,
        jawOpenRad: 0.42,
      });
      wolfHead.position.set(0.24, 0.048, 0);
      group.add(wolfHead);

      // Glowing blue cryo-core in KRISS super-V receiver
      addAnimatedCoreChamber(group, [0.02, 0.024, 0], {
        length: 0.14,
        radius: 0.034,
        glassTintHex: 0x7dd3fc,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0x3b82f6,
        ringHex: 0xe0f2fe,
        ringCount: 3,
        frameHex: 0xbae6fd,
      });

      // 14 sharp hanging icicles under the frame and vector magwell
      for (let i = 0; i < 14; i++) {
        const icicleLen = 0.036 + (i % 3) * 0.018;
        const icicle = new THREE.Mesh(
          new THREE.ConeGeometry(0.0075, icicleLen, 6),
          i % 3 === 0 ? cryoGlow : iceCrystalMat
        );
        icicle.position.set(-0.14 + i * 0.03, -0.035 - icicleLen * 0.4, (i % 2 === 0 ? 1 : -1) * 0.016);
        icicle.rotation.z = Math.PI;
        group.add(icicle);
      }

      addParticleField(group, 0x00f5ff, 0xe0f2fe, 38, {
        xMin: -0.22,
        xMax: 0.38,
        yMin: -0.16,
        yMax: 0.16,
        zSpread: 0.1,
      });
      break;
    }

    // 7. MP40 — Dragonfire Magma Overlord
    case 'ultra_mp40_dragonfire_overlord': {
      const obsidianScaleMat = createPbrArmorMaterial(0x140c0a, {
        metalness: 0.85,
        roughness: 0.24,
        clearcoat: 0.6,
        emissiveHex: 0xff4500,
        emissiveIntensity: 0.4,
      });
      const magmaGlow = createBloomEmissiveMaterial(0xff5400, 2.9);

      // 36-piece sculpted horned dragon skull muzzle breathing fire
      const dragonHead = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0x1c100d,
        secondaryTrimHex: 0xd97706,
        eyeEmissiveHex: 0xff6b00,
        scale: 1.12,
        jawOpenRad: 0.44,
      });
      dragonHead.position.set(0.28, 0.044, 0);
      group.add(dragonHead);

      // White-hot magma chamber in central receiver
      addAnimatedCoreChamber(group, [0.0, 0.044, 0], {
        length: 0.16,
        radius: 0.036,
        glassTintHex: 0xf97316,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff3b00,
        ringHex: 0xff6b00,
        ringCount: 3,
        frameHex: 0x29150f,
      });

      // 12 dragon-scale obsidian plates & lava veins along barrel and stock
      for (let s = 0; s < 10; s++) {
        const scaleMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.034, 0.018, 0.058),
          s % 3 === 0 ? magmaGlow : obsidianScaleMat
        );
        scaleMesh.position.set(-0.22 + s * 0.048, 0.074, 0);
        scaleMesh.rotation.z = 0.28;
        group.add(scaleMesh);
      }

      addParticleField(group, 0xffbe0b, 0xff4500, 38, {
        xMin: -0.24,
        xMax: 0.44,
        yMin: -0.16,
        yMax: 0.16,
        zSpread: 0.09,
      });
      break;
    }

    // 8. MP7A1 — Raijin Overdrive Arc
    case 'ultra_mp7_raijin_overdrive': {
      const cobaltMat = createPbrArmorMaterial(0x1d4ed8, {
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.72,
      });
      const copperMat = createPbrArmorMaterial(0xd97706, {
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.8,
      });
      const boltGlow = createBloomEmissiveMaterial(0x00f5ff, 2.8);
      const yellowGlow = createBloomEmissiveMaterial(0xfacc15, 2.8);

      // Glowing gold lightning reactor disc on both sides of receiver
      for (const side of [-1, 1]) {
        const discFrame = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, 0.012, 20),
          copperMat
        );
        discFrame.rotation.x = Math.PI / 2;
        discFrame.position.set(0.02, 0.046, side * 0.038);
        group.add(discFrame);

        const discCore = new THREE.Mesh(
          new THREE.TorusGeometry(0.026, 0.006, 10, 24),
          yellowGlow
        );
        discCore.position.set(0.02, 0.046, side * 0.044);
        discCore.userData.__ultraRole = 'spin_core';
        discCore.userData.__spinSpeed = 3.6 * side;
        group.add(discCore);
      }

      // 8 copper electromagnetic barrel coils + animated blue lightning arcs
      for (let c = 0; c < 8; c++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.034, 0.0055, 10, 20),
          c % 2 === 0 ? copperMat : cobaltMat
        );
        coil.rotation.y = Math.PI / 2;
        coil.position.set(0.11 + c * 0.024, 0.046, 0);
        group.add(coil);
      }

      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.12, 0.06, side * 0.034],
            [0.02, 0.082, side * 0.042],
            [0.16, 0.058, side * 0.04],
            [0.28, 0.072, side * 0.032],
          ],
          0.005,
          boltGlow,
          'electric_arc',
          side
        );
      }

      // Transparent yellow battery magazine chamber
      addAnimatedCoreChamber(group, [-0.01, -0.095, 0], {
        length: 0.11,
        radius: 0.022,
        glassTintHex: 0xfef08a,
        corePrimaryHex: 0xfacc15,
        coreSecondaryHex: 0x00f5ff,
        ringHex: 0xfacc15,
        ringCount: 2,
        frameHex: 0x1d4ed8,
      });

      addParticleField(group, 0x00f5ff, 0xfacc15, 34, {
        xMin: -0.2,
        xMax: 0.34,
        yMin: -0.15,
        yMax: 0.15,
        zSpread: 0.09,
      });
      break;
    }

    // 9. MP5-SD — Spectral Wraith Silencer
    case 'ultra_mp5sd_spectral_wraith': {
      const stealthMat = createPbrArmorMaterial(0x090d14, {
        metalness: 0.86,
        roughness: 0.2,
        clearcoat: 0.65,
      });
      const wraithTeal = createBloomEmissiveMaterial(0x2dd4bf, 2.8);
      const spectralCyan = createBloomEmissiveMaterial(0x00f5ff, 2.6);

      // Ribbed integral suppressor shroud (10 stealth ribs)
      for (let r = 0; r < 10; r++) {
        const rib = new THREE.Mesh(
          new THREE.CylinderGeometry(0.034, 0.034, 0.014, 18),
          stealthMat
        );
        rib.rotation.z = Math.PI / 2;
        rib.position.set(0.12 + r * 0.026, 0.046, 0);
        group.add(rib);
      }

      // 6 floating pulsing neon-teal concentric energy rings around suppressor
      for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.048 + (i % 2) * 0.008, 0.0045, 12, 28),
          i % 2 === 0 ? wraithTeal : spectralCyan
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.14 + i * 0.042, 0.046, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = i;
        group.add(ring);
      }

      // Drifting ghostly teal energy ribbons along receiver and suppressor
      for (const side of [-1, 1]) {
        for (let w = 0; w < 2; w++) {
          addTubeConduit(
            group,
            [
              [-0.22, 0.04 + w * 0.025, side * 0.036],
              [-0.04, 0.072 - w * 0.02, side * 0.048],
              [0.16, 0.032 + w * 0.03, side * 0.052],
              [0.36, 0.064 - w * 0.015, side * 0.044],
            ],
            0.0048,
            w === 0 ? wraithTeal : spectralCyan,
            'pulse_emissive',
            w + side
          );
        }
      }

      addParticleField(group, 0x2dd4bf, 0x00f5ff, 34, {
        xMin: -0.24,
        xMax: 0.42,
        yMin: -0.14,
        yMax: 0.16,
        zSpread: 0.1,
      });
      break;
    }

    // 10. PP-90M1 — Quantum Helix Singularity
    case 'ultra_pp90_quantum_helix': {
      const carbonMat = createPbrArmorMaterial(0x111827, {
        metalness: 0.86,
        roughness: 0.2,
        clearcoat: 0.65,
      });
      const pinkGlow = createBloomEmissiveMaterial(0xff1493, 2.8);
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.8);

      // Transparent under-barrel cylindrical glass drum
      const drumGroup = new THREE.Group();
      drumGroup.position.set(0.14, -0.028, 0);

      const glassDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.044, 0.28, 24),
        createPbrGlassMaterial(0x38bdf8, 0.34)
      );
      glassDrum.rotation.z = Math.PI / 2;
      drumGroup.add(glassDrum);

      for (const end of [-1, 1]) {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048, 0.048, 0.018, 20),
          carbonMat
        );
        cap.rotation.z = Math.PI / 2;
        cap.position.x = end * 0.14;
        drumGroup.add(cap);
      }

      // Animated rotating pink-and-cyan double-helix DNA energy spiral + 12 cross rungs
      const helixGroup = new THREE.Group();
      helixGroup.userData.__ultraRole = 'helix_spiral';

      for (const strand of [-1, 1]) {
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 20; k++) {
          const x = -0.125 + (k / 20) * 0.25;
          const a = k * 0.65 + (strand > 0 ? 0 : Math.PI);
          pts.push([x, Math.sin(a) * 0.028, Math.cos(a) * 0.028]);
        }
        addTubeConduit(
          helixGroup,
          pts,
          0.006,
          strand > 0 ? pinkGlow : cyanGlow,
          'pulse_emissive',
          strand
        );
      }

      for (let r = 0; r < 10; r++) {
        const x = -0.11 + r * 0.024;
        const a = r * 1.3;
        const rung = new THREE.Mesh(
          new THREE.CylinderGeometry(0.003, 0.003, 0.052, 6),
          r % 2 === 0 ? cyanGlow : pinkGlow
        );
        rung.position.set(x, 0, 0);
        rung.rotation.x = a;
        helixGroup.add(rung);
      }

      drumGroup.add(helixGroup);
      group.add(drumGroup);

      // Floating holographic rectangle optic HUD above top rail
      const holoHud = new THREE.Group();
      holoHud.position.set(0.02, 0.145, 0);
      const hudFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.006, 0.058, 0.068),
        createPbrGlassMaterial(0x00f5ff, 0.32)
      );
      holoHud.add(hudFrame);
      const reticleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.018, 0.003, 8, 20),
        pinkGlow
      );
      reticleRing.rotation.y = Math.PI / 2;
      reticleRing.userData.__ultraRole = 'spin_core';
      reticleRing.userData.__spinSpeed = 2.2;
      holoHud.add(reticleRing);
      group.add(holoHud);

      // 8 interlocking carbon-fiber quantum stabilizer plates along upper receiver
      for (let p = 0; p < 8; p++) {
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.016, 0.068),
          p % 3 === 0 ? cyanGlow : carbonMat
        );
        plate.position.set(-0.14 + p * 0.044, 0.066, 0);
        plate.rotation.z = -0.18;
        group.add(plate);
      }

      addParticleField(group, 0xff1493, 0x00f5ff, 34, {
        xMin: -0.2,
        xMax: 0.36,
        yMin: -0.1,
        yMax: 0.17,
        zSpread: 0.09,
      });
      break;
    }

    // 11. DSR-50 LANCE — Astral Railgun Valkyrie
    case 'ultra_dsr50_astral_valkyrie': {
      const royalBlueMat = createPbrArmorMaterial(0x1e3a8a, {
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.75,
      });
      const goldMat = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.82,
      });
      const cyanBolt = createBloomEmissiveMaterial(0x00f5ff, 2.8);
      const goldBolt = createBloomEmissiveMaterial(0xfacc15, 2.8);

      // Sculpted 3D metallic gold/silver feathered Valkyrie wings sweeping back from receiver & stock
      const mainWings = buildSculptedWingPair({
        primaryFeatherHex: 0xfbbf24,
        secondaryFeatherHex: 0xe2e8f0,
        glowTrimHex: 0x00f5ff,
        featherPairs: 12,
        wingSpan: 1.15,
        sweepAngle: 0.36,
      });
      mainWings.position.set(0.02, 0.045, 0);
      group.add(mainWings);

      const stockWings = buildSculptedWingPair({
        primaryFeatherHex: 0xe2e8f0,
        secondaryFeatherHex: 0xfbbf24,
        glowTrimHex: 0x00f5ff,
        featherPairs: 7,
        wingSpan: 0.78,
        sweepAngle: 0.48,
      });
      stockWings.position.set(-0.28, 0.055, 0);
      group.add(stockWings);

      // Split twin-rail barrel with cyan-gold lightning arcs jumping between the rails
      for (const railDir of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.022, 0.036),
          railDir > 0 ? royalBlueMat : goldMat
        );
        rail.position.set(0.38, 0.048 + railDir * 0.024, 0);
        group.add(rail);
      }

      // 8 crackling cyan & gold lightning arcs inside the twin-rail gap
      for (let a = 0; a < 4; a++) {
        addTubeConduit(
          group,
          [
            [0.16 + a * 0.09, 0.048, -0.015],
            [0.2 + a * 0.09, 0.062, 0.015],
            [0.24 + a * 0.09, 0.034, -0.012],
          ],
          0.005,
          a % 2 === 0 ? cyanBolt : goldBolt,
          'electric_arc',
          a
        );
      }

      addParticleField(group, 0x00f5ff, 0xfbbf24, 38, {
        xMin: -0.35,
        xMax: 0.62,
        yMin: -0.14,
        yMax: 0.18,
        zSpread: 0.1,
      });
      break;
    }

    // 12. CHEYTAC M200 — Chrono-Reaper Grim Horizon
    case 'ultra_m200_chrono_reaper': {
      const boneMat = createPbrArmorMaterial(0xd6d3d1, {
        metalness: 0.45,
        roughness: 0.32,
        clearcoat: 0.4,
      });
      const obsidianMat = createPbrArmorMaterial(0x0f0718, {
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.65,
      });
      const runeGlow = createBloomEmissiveMaterial(0xf43f5e, 2.8);
      const violetGlow = createBloomEmissiveMaterial(0xa855f7, 2.7);

      // Swirling crimson-violet galaxy vortex inside glass receiver chamber
      addAnimatedCoreChamber(group, [-0.02, 0.052, 0], {
        length: 0.2,
        radius: 0.04,
        glassTintHex: 0xec4899,
        corePrimaryHex: 0xf43f5e,
        coreSecondaryHex: 0x9333ea,
        ringHex: 0xf472b6,
        ringCount: 4,
        frameHex: 0xd6d3d1,
      });

      // 16 sculpted 3D bleached bone ribcage plates wrapping handguard & stock
      for (let r = 0; r < 8; r++) {
        for (const side of [-1, 1]) {
          const boneRib = new THREE.Mesh(
            new THREE.TorusGeometry(0.044, 0.007, 8, 16, Math.PI * 0.9),
            boneMat
          );
          boneRib.position.set(0.11 + r * 0.028, 0.048, 0);
          boneRib.rotation.set(0, Math.PI / 2, side * 0.42);
          group.add(boneRib);
        }
      }

      // Twisted spiral barrel + suppressor with glowing red-purple rune bands
      const pts: [number, number, number][] = [];
      for (let k = 0; k <= 16; k++) {
        const x = 0.28 + k * 0.018;
        const a = k * 0.85;
        pts.push([x, 0.048 + Math.sin(a) * 0.014, Math.cos(a) * 0.014]);
      }
      addTubeConduit(group, pts, 0.0055, runeGlow, 'pulse_emissive');

      const supp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.2, 18),
        obsidianMat
      );
      supp.rotation.z = Math.PI / 2;
      supp.position.set(0.58, 0.048, 0);
      group.add(supp);

      for (let u = 0; u < 5; u++) {
        const rune = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.012, 0.068),
          u % 2 === 0 ? runeGlow : violetGlow
        );
        rune.position.set(0.51 + u * 0.034, 0.048, 0);
        rune.userData.__ultraRole = 'pulse_emissive';
        group.add(rune);
      }

      addParticleField(group, 0xf43f5e, 0xa855f7, 36, {
        xMin: -0.34,
        xMax: 0.66,
        yMin: -0.14,
        yMax: 0.18,
        zSpread: 0.1,
      });
      break;
    }

    // 13. M110 SASS — Cyber-Emperor Jade Dragon
    case 'ultra_m110_jade_dragon': {
      const jadeBodyMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0x10b981),
        emissive: new THREE.Color(0x059669),
        emissiveIntensity: 0.85,
        metalness: 0.22,
        roughness: 0.10,
        transparent: true,
        opacity: 0.84,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });
      const jadeGlow = createBloomEmissiveMaterial(0x34d399, 2.8);
      const goldMat = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.8,
      });

      // Full 3D translucent glowing emerald-jade Eastern dragon coiling 3 times around suppressor & handguard
      const coilPoints: [number, number, number][] = [];
      for (let i = 0; i <= 36; i++) {
        const t = i / 36;
        const x = 0.56 - t * 0.52;
        const angle = t * Math.PI * 6.0;
        const radius = 0.042 + Math.sin(t * Math.PI) * 0.008;
        coilPoints.push([
          x,
          0.048 + Math.sin(angle) * radius,
          Math.cos(angle) * radius,
        ]);
      }
      addTubeConduit(group, coilPoints, 0.015, jadeBodyMat, 'pulse_emissive');

      // 16 dorsal jade spine fins along the coiled dragon body
      for (let s = 2; s < 34; s += 2) {
        const [x, y, z] = coilPoints[s];
        const spine = new THREE.Mesh(
          new THREE.ConeGeometry(0.007, 0.024, 5),
          s % 4 === 0 ? goldMat : jadeGlow
        );
        spine.position.set(x, y + 0.014, z);
        group.add(spine);
      }

      // Sculpted 3D Jade Dragon head resting by the receiver
      const jadeDragonHead = buildArticulatedCreatureHead({
        species: 'jade_dragon',
        primaryArmorHex: 0x10b981,
        secondaryTrimHex: 0xfbbf24,
        eyeEmissiveHex: 0x6ee7b7,
        scale: 0.96,
        jawOpenRad: 0.34,
        translucentJade: true,
      });
      jadeDragonHead.position.set(0.04, 0.036, 0.048);
      jadeDragonHead.rotation.y = 0.28;
      group.add(jadeDragonHead);

      addParticleField(group, 0x34d399, 0xfbbf24, 38, {
        xMin: -0.3,
        xMax: 0.6,
        yMin: -0.14,
        yMax: 0.18,
        zSpread: 0.11,
      });
      break;
    }

    // 14. MK14 EBR — Mecha-Titan Overclock
    case 'ultra_mk14_mecha_titan': {
      const gunmetalMat = createPbrArmorMaterial(0x27272a, {
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.6,
      });
      const hazardOrangeMat = createPbrArmorMaterial(0xea580c, {
        metalness: 0.78,
        roughness: 0.22,
        clearcoat: 0.65,
      });
      const moltenGlow = createBloomEmissiveMaterial(0xff6b00, 2.9);

      // Cut-open receiver exposing a spinning 10-blade molten-orange turbine core
      const turbineGroup = new THREE.Group();
      turbineGroup.position.set(-0.01, 0.046, 0);
      turbineGroup.userData.__ultraRole = 'turbine_spin';
      turbineGroup.userData.__spinSpeed = 5.0;

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.09, 16),
        moltenGlow
      );
      hub.rotation.z = Math.PI / 2;
      turbineGroup.add(hub);

      for (let b = 0; b < 10; b++) {
        const angle = (b / 10) * Math.PI * 2;
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 0.018, 0.006),
          b % 2 === 0 ? moltenGlow : hazardOrangeMat
        );
        blade.position.set(0, Math.cos(angle) * 0.028, Math.sin(angle) * 0.028);
        blade.rotation.x = angle + 0.35;
        turbineGroup.add(blade);
      }
      group.add(turbineGroup);

      // Heavy industrial mech armor shroud + slotted barrel vents + magazine vents
      const mechHood = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.078, 0.084),
        hazardOrangeMat
      );
      mechHood.position.set(0.18, 0.052, 0);
      group.add(mechHood);

      for (let v = 0; v < 6; v++) {
        for (const side of [-1, 1]) {
          const vent = new THREE.Mesh(
            new THREE.BoxGeometry(0.02, 0.024, 0.012),
            moltenGlow
          );
          vent.position.set(0.22 + v * 0.028, 0.046, side * 0.042);
          vent.userData.__ultraRole = 'pulse_emissive';
          group.add(vent);
        }
      }

      // 5 glowing orange magazine vents
      for (let m = 0; m < 5; m++) {
        const magVent = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.01, 0.056),
          m % 2 === 0 ? moltenGlow : gunmetalMat
        );
        magVent.position.set(-0.01, -0.055 - m * 0.022, 0);
        group.add(magVent);
      }

      addParticleField(group, 0xff6b00, 0xfbbf24, 34, {
        xMin: -0.26,
        xMax: 0.48,
        yMin: -0.16,
        yMax: 0.16,
        zSpread: 0.09,
      });
      break;
    }

    // 15. M870 BREACHER — Hellfire Cerberus Breacher
    case 'ultra_m870_hellfire_cerberus': {
      const volcanicMat = createPbrArmorMaterial(0x1c1210, {
        metalness: 0.85,
        roughness: 0.25,
        clearcoat: 0.58,
        emissiveHex: 0xff4500,
        emissiveIntensity: 0.38,
      });
      const lavaGlow = createBloomEmissiveMaterial(0xff5400, 2.9);

      // TWIN side-by-side sculpted 3D mechanical Hellhound/Cerberus wolf heads at the double muzzle
      for (const side of [-1, 1]) {
        const cerberusHead = buildArticulatedCreatureHead({
          species: 'hellhound',
          primaryArmorHex: 0x271714,
          secondaryTrimHex: 0xea580c,
          eyeEmissiveHex: 0xff6b00,
          scale: 0.88,
          jawOpenRad: 0.4,
        });
        cerberusHead.position.set(0.32, 0.046, side * 0.036);
        cerberusHead.rotation.y = -side * 0.14;
        group.add(cerberusHead);

        // Glowing molten lava tubes feeding each Cerberus muzzle head
        addTubeConduit(
          group,
          [
            [-0.12, 0.056, side * 0.032],
            [0.06, 0.072, side * 0.038],
            [0.26, 0.062, side * 0.036],
          ],
          0.007,
          lavaGlow,
          'pulse_emissive',
          side
        );
      }

      // Cracked volcanic rock armor plates over receiver
      for (let p = 0; p < 8; p++) {
        const rock = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.022, 0),
          p % 3 === 0 ? lavaGlow : volcanicMat
        );
        rock.scale.set(1.5, 0.8, 0.9);
        rock.position.set(-0.14 + p * 0.042, 0.076, (p % 2 === 0 ? 1 : -1) * 0.018);
        group.add(rock);
      }

      addParticleField(group, 0xff5400, 0xffbe0b, 38, {
        xMin: -0.24,
        xMax: 0.46,
        yMin: -0.14,
        yMax: 0.16,
        zSpread: 0.11,
      });
      break;
    }

    // 16. SUPER-SHORTY — Neon Volt Piranha
    case 'ultra_shorty_neon_piranha': {
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.8);
      const pinkGlow = createBloomEmissiveMaterial(0xff1493, 2.8);

      // 32-piece Cyber-Shark / Piranha armored head enclosing the front barrel
      const piranhaHead = buildSculptedPiranhaHead();
      piranhaHead.position.set(0.14, 0.036, 0);
      group.add(piranhaHead);

      // Glowing pink and cyan neon power tubes connecting receiver to piranha jaws
      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.14, 0.015, side * 0.034],
            [-0.02, 0.042, side * 0.046],
            [0.12, 0.028, side * 0.042],
          ],
          0.0065,
          side > 0 ? cyanGlow : pinkGlow,
          'pulse_emissive',
          side
        );
      }

      addParticleField(group, 0x00f5ff, 0xff1493, 30, {
        xMin: -0.18,
        xMax: 0.32,
        yMin: -0.12,
        yMax: 0.15,
        zSpread: 0.09,
      });
      break;
    }

    // 17. AA-12 DRUM — Doomsday Leviathan Turbine
    case 'ultra_aa12_leviathan_turbine': {
      const abyssMat = createPbrArmorMaterial(0x091526, {
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.7,
      });
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.8);

      // 4 sculpted black biomechanical Kraken tentacles wrapping around barrel with glowing suction nodes
      for (let t = 0; t < 4; t++) {
        const pts: [number, number, number][] = [];
        for (let k = 0; k <= 14; k++) {
          const x = 0.02 + k * 0.026;
          const a = k * 0.55 + t * (Math.PI / 2);
          pts.push([x, 0.046 + Math.sin(a) * 0.038, Math.cos(a) * 0.038]);
        }
        addTubeConduit(group, pts, 0.009, abyssMat);
        for (let s = 2; s <= 12; s += 3) {
          const [sx, sy, sz] = pts[s];
          const node = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 8), cyanGlow);
          node.position.set(sx, sy, sz);
          node.userData.__ultraRole = 'pulse_emissive';
          group.add(node);
        }
      }

      // Transparent glass drum magazine housing a spinning glowing cyan whirlpool turbine
      const drumPos: [number, number, number] = [0.02, -0.095, 0];
      const glassDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.072, 24),
        createPbrGlassMaterial(0x00f5ff, 0.36)
      );
      glassDrum.rotation.x = Math.PI / 2;
      glassDrum.position.set(...drumPos);
      group.add(glassDrum);

      const whirlpool = new THREE.Group();
      whirlpool.position.set(...drumPos);
      whirlpool.userData.__ultraRole = 'whirlpool_spin';
      whirlpool.userData.__spinSpeed = 4.2;

      for (let b = 0; b < 8; b++) {
        const angle = (b / 8) * Math.PI * 2;
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.052, 0.012, 0.042),
          b % 2 === 0 ? cyanGlow : abyssMat
        );
        fin.position.set(Math.cos(angle) * 0.028, Math.sin(angle) * 0.028, 0);
        fin.rotation.z = angle + 0.5;
        whirlpool.add(fin);
      }
      group.add(whirlpool);

      addParticleField(group, 0x00f5ff, 0x38bdf8, 34, {
        xMin: -0.22,
        xMax: 0.42,
        yMin: -0.18,
        yMax: 0.16,
        zSpread: 0.1,
      });
      break;
    }

    // 18. KSG-12 — Twin-Core Antimatter Nova
    case 'ultra_ksg12_antimatter_nova': {
      const whiteArmor = createPbrArmorMaterial(0xf8fafc, {
        metalness: 0.72,
        roughness: 0.16,
        clearcoat: 0.85,
      });
      const solarGlow = createBloomEmissiveMaterial(0xffbe0b, 2.8);
      const antimatterGlow = createBloomEmissiveMaterial(0xa855f7, 2.8);

      // Front transparent glass under-barrel chamber: Golden Solar Fire
      addAnimatedCoreChamber(group, [0.2, 0.018, 0], {
        length: 0.18,
        radius: 0.032,
        glassTintHex: 0xfde047,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xf97316,
        ringHex: 0xfacc15,
        ringCount: 3,
        frameHex: 0xf8fafc,
      });

      // Rear transparent glass chamber: Purple Antimatter Lightning
      addAnimatedCoreChamber(group, [-0.04, 0.018, 0], {
        length: 0.18,
        radius: 0.032,
        glassTintHex: 0xd8b4fe,
        corePrimaryHex: 0xa855f7,
        coreSecondaryHex: 0xec4899,
        ringHex: 0xc084fc,
        ringCount: 3,
        frameHex: 0xf8fafc,
      });

      // Futuristic white & silver bullpup structural ribs
      for (let r = 0; r < 6; r++) {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.024, 0.068, 0.078),
          r < 3 ? whiteArmor : r % 2 === 0 ? antimatterGlow : solarGlow
        );
        rib.position.set(-0.18 + r * 0.088, 0.048, 0);
        group.add(rib);
      }

      addParticleField(group, 0xffbe0b, 0xa855f7, 36, {
        xMin: -0.24,
        xMax: 0.38,
        yMin: -0.12,
        yMax: 0.16,
        zSpread: 0.09,
      });
      break;
    }

    // 19. SAIGA-12K — Bloodmoon Shogun Oni
    case 'ultra_saiga_bloodmoon_oni': {
      const damascusMat = createPbrArmorMaterial(0x1f2430, {
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.72,
      });
      const bloodGlow = createBloomEmissiveMaterial(0xff1e42, 2.9);

      // Sculpted 3D horned crimson-and-black Oni demon mask gripping the magwell
      for (const side of [-1, 1]) {
        const oni = buildSculptedOniMask({
          maskHex: 0x7f1d1d,
          hornHex: 0x111827,
          eyeHex: 0xff1e42,
          scale: 1.04,
        });
        oni.position.set(0.03, 0.022, side * 0.04);
        oni.rotation.y = side > 0 ? 0 : Math.PI;
        group.add(oni);
      }

      // Glowing red vein engravings along barrel & receiver
      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.18, 0.045, side * 0.036],
            [0.02, 0.056, side * 0.042],
            [0.22, 0.042, side * 0.036],
            [0.38, 0.048, side * 0.028],
          ],
          0.0055,
          bloodGlow,
          'pulse_emissive',
          side
        );
      }

      // Glowing red plasma spine down the curved magazine (8 spine nodes)
      for (let m = 0; m < 8; m++) {
        const spineNode = new THREE.Mesh(
          new THREE.BoxGeometry(0.024, 0.014, 0.048),
          m % 2 === 0 ? bloodGlow : damascusMat
        );
        spineNode.position.set(0.03 + m * 0.008, -0.035 - m * 0.022, 0);
        spineNode.rotation.z = 0.24;
        spineNode.userData.__ultraRole = 'pulse_emissive';
        group.add(spineNode);
      }

      addParticleField(group, 0xff1e42, 0xfbbf24, 34, {
        xMin: -0.24,
        xMax: 0.44,
        yMin: -0.2,
        yMax: 0.16,
        zSpread: 0.09,
      });
      break;
    }

    // 20. M9A3 BERETTA — Celestial Seraphim Wing
    case 'ultra_m9a3_celestial_seraphim': {
      // 3D sculpted golden angel wings sweeping up from the grip
      const seraphimWings = buildSculptedWingPair({
        primaryFeatherHex: 0xfbbf24,
        secondaryFeatherHex: 0xf8fafc,
        glowTrimHex: 0x00f5ff,
        featherPairs: 10,
        wingSpan: 0.72,
        sweepAngle: 0.42,
      });
      seraphimWings.position.set(-0.02, 0.035, 0);
      group.add(seraphimWings);

      // Transparent under-barrel chamber housing a glowing cyan energy crystal
      addAnimatedCoreChamber(group, [0.08, 0.008, 0], {
        length: 0.11,
        radius: 0.022,
        glassTintHex: 0x7dd3fc,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0x00f5ff,
        ringCount: 2,
        frameHex: 0xfbbf24,
      });

      addParticleField(group, 0x00f5ff, 0xfbbf24, 26, {
        xMin: -0.15,
        xMax: 0.22,
        yMin: -0.1,
        yMax: 0.14,
        zSpread: 0.08,
      });
      break;
    }

    // 21. PYTHON .357 — Hellhound Brimstone Six-Shooter
    case 'ultra_python_hellhound_brimstone': {
      const obsidianMat = createPbrArmorMaterial(0x180e0c, {
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.65,
      });
      const lavaGlow = createBloomEmissiveMaterial(0xff5400, 2.9);
      const whiteHotGlow = createBloomEmissiveMaterial(0xffbe0b, 3.0);

      // Sculpted 3D horned demon skull biting over the top strap/barrel
      const demonSkull = buildArticulatedCreatureHead({
        species: 'demon_skull',
        primaryArmorHex: 0x261612,
        secondaryTrimHex: 0xd97706,
        eyeEmissiveHex: 0xff5400,
        scale: 0.76,
        jawOpenRad: 0.36,
      });
      demonSkull.position.set(0.06, 0.056, 0);
      group.add(demonSkull);

      // 6-chamber revolving cylinder glowing white-hot with molten lava inside each flute
      const cylGroup = new THREE.Group();
      cylGroup.position.set(0.01, 0.032, 0);
      cylGroup.userData.__ultraRole = 'SpinCylinder';

      const cylFrame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.056, 18),
        obsidianMat
      );
      cylFrame.rotation.z = Math.PI / 2;
      cylGroup.add(cylFrame);

      for (let c = 0; c < 6; c++) {
        const angle = (c / 6) * Math.PI * 2;
        const lavaFlute = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0085, 0.0085, 0.058, 10),
          c % 2 === 0 ? whiteHotGlow : lavaGlow
        );
        lavaFlute.rotation.z = Math.PI / 2;
        lavaFlute.position.set(0, Math.cos(angle) * 0.022, Math.sin(angle) * 0.022);
        lavaFlute.userData.__ultraRole = 'pulse_emissive';
        cylGroup.add(lavaFlute);
      }
      group.add(cylGroup);

      addParticleField(group, 0xffbe0b, 0xff4500, 28, {
        xMin: -0.14,
        xMax: 0.24,
        yMin: -0.1,
        yMax: 0.14,
        zSpread: 0.08,
      });
      break;
    }

    // 22. M93R RAFICA — Synthwave Cyber-Valkyrie
    case 'ultra_m93r_synthwave_valkyrie': {
      const chromeMat = createPbrArmorMaterial(0xe2e8f0, {
        metalness: 0.96,
        roughness: 0.1,
        clearcoat: 0.9,
      });
      const pinkGlow = createBloomEmissiveMaterial(0xff1493, 2.8);
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.8);
      const purpleGlow = createBloomEmissiveMaterial(0xa855f7, 2.7);

      // 3 floating neon pink-and-cyan holographic rings around the muzzle compensator
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.034 + r * 0.006, 0.004, 10, 24),
          r % 2 === 0 ? pinkGlow : cyanGlow
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.14 + r * 0.028, 0.042, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = r;
        group.add(ring);
      }

      // Glowing purple top rail tube + chrome synthwave fins
      addTubeConduit(
        group,
        [
          [-0.08, 0.072, 0],
          [0.02, 0.078, 0],
          [0.14, 0.072, 0],
        ],
        0.006,
        purpleGlow,
        'pulse_emissive'
      );

      for (let f = 0; f < 10; f++) {
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.014, 0.048),
          f % 2 === 0 ? chromeMat : cyanGlow
        );
        fin.position.set(-0.08 + f * 0.022, 0.052, 0);
        group.add(fin);
      }

      // Transparent pink plasma extended magazine
      addAnimatedCoreChamber(group, [-0.02, -0.075, 0], {
        length: 0.12,
        radius: 0.019,
        glassTintHex: 0xff1493,
        corePrimaryHex: 0xff1493,
        coreSecondaryHex: 0x00f5ff,
        ringHex: 0x00f5ff,
        ringCount: 2,
        frameHex: 0xe2e8f0,
      });

      addParticleField(group, 0xff1493, 0x00f5ff, 28, {
        xMin: -0.14,
        xMax: 0.24,
        yMin: -0.15,
        yMax: 0.13,
        zSpread: 0.08,
      });
      break;
    }

    // 23. MK23 SOCOM — Phantom Eclipse Assassin
    case 'ultra_mk23_phantom_eclipse': {
      const stealthCrysMat = createPbrArmorMaterial(0x090612, {
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.72,
      });
      const violetGlow = createBloomEmissiveMaterial(0xa855f7, 2.8);

      // Blocky faceted tactical suppressor with 10 glowing purple rune inscriptions
      const blockySupp = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.048, 0.044),
        stealthCrysMat
      );
      blockySupp.position.set(0.19, 0.038, 0);
      group.add(blockySupp);

      for (let r = 0; r < 5; r++) {
        for (const side of [-1, 1]) {
          const rune = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.014, 0.008),
            violetGlow
          );
          rune.position.set(0.12 + r * 0.032, 0.038, side * 0.023);
          rune.userData.__ultraRole = 'pulse_emissive';
          rune.userData.__phase = r * 0.4;
          group.add(rune);
        }
      }

      // Glowing violet-black solar eclipse ring embedded in the slide
      for (const side of [-1, 1]) {
        const eclipseHalo = new THREE.Mesh(
          new THREE.TorusGeometry(0.024, 0.0045, 10, 24),
          violetGlow
        );
        eclipseHalo.position.set(0.01, 0.044, side * 0.024);
        eclipseHalo.userData.__ultraRole = 'spin_core';
        eclipseHalo.userData.__spinSpeed = 2.6 * side;
        group.add(eclipseHalo);

        const blackSun = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 14, 14),
          stealthCrysMat
        );
        blackSun.position.set(0.01, 0.044, side * 0.024);
        group.add(blackSun);
      }

      // Low-poly crystalline shards along slide top
      for (let c = 0; c < 8; c++) {
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.014, 0),
          c % 3 === 0 ? violetGlow : stealthCrysMat
        );
        shard.position.set(-0.06 + c * 0.024, 0.068, 0);
        group.add(shard);
      }

      addParticleField(group, 0xa855f7, 0x6366f1, 26, {
        xMin: -0.12,
        xMax: 0.28,
        yMin: -0.1,
        yMax: 0.12,
        zSpread: 0.08,
      });
      break;
    }

    // 24. HYPERION-X — Supernova Singularity Cannon
    case 'ultra_hyperion_supernova_cannon': {
      const blackArmor = createPbrArmorMaterial(0x0b0f19, {
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.72,
      });
      const goldMat = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.8,
      });
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.9);

      // Large circular glass sphere in central receiver containing blinding cyan-and-gold miniature star core
      const sphereGlass = new THREE.Mesh(
        new THREE.SphereGeometry(0.054, 24, 24),
        createPbrGlassMaterial(0x00f5ff, 0.34)
      );
      sphereGlass.position.set(0.0, 0.048, 0);
      group.add(sphereGlass);

      addAnimatedCoreChamber(group, [0.0, 0.048, 0], {
        length: 0.11,
        radius: 0.045,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xfbbf24,
        ringCount: 4,
        frameHex: 0xfbbf24,
      });

      // Split floating railgun barrel emitting 5 cyan energy rings
      for (const railDir of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.02, 0.038),
          railDir > 0 ? blackArmor : goldMat
        );
        rail.position.set(0.26, 0.048 + railDir * 0.026, 0);
        group.add(rail);
      }

      for (let r = 0; r < 5; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.044, 0.0045, 10, 24),
          cyanGlow
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.14 + r * 0.06, 0.048, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = r;
        group.add(ring);
      }

      // 8 sculpted gold & black singularity heat-vanes along upper and lower rails
      for (let v = 0; v < 8; v++) {
        const vane = new THREE.Mesh(
          new THREE.BoxGeometry(0.032, 0.016, 0.064),
          v % 2 === 0 ? goldMat : blackArmor
        );
        vane.position.set(-0.2 + v * 0.056, 0.078, 0);
        vane.rotation.z = 0.25;
        group.add(vane);
      }

      addParticleField(group, 0x00f5ff, 0xfbbf24, 38, {
        xMin: -0.26,
        xMax: 0.48,
        yMin: -0.14,
        yMax: 0.18,
        zSpread: 0.1,
      });
      break;
    }

    // 25. VOLT-PDW — Tesla Overcharge Hurricane
    case 'ultra_volt_tesla_hurricane': {
      const blueMetal = createPbrArmorMaterial(0x1e3a8a, {
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.72,
      });
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.8);

      // Dual glowing cyan mesh capacitor cylinders in the handguard
      for (const side of [-1, 1]) {
        addAnimatedCoreChamber(group, [0.12, 0.046, side * 0.028], {
          length: 0.16,
          radius: 0.022,
          glassTintHex: 0x00f5ff,
          corePrimaryHex: 0x00f5ff,
          coreSecondaryHex: 0x3b82f6,
          ringHex: 0x7dd3fc,
          ringCount: 3,
          frameHex: 0x1e3a8a,
        });
      }

      // Translucent glowing cyan magazine
      addAnimatedCoreChamber(group, [0.02, -0.095, 0], {
        length: 0.12,
        radius: 0.022,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0x60a5fa,
        ringHex: 0x00f5ff,
        ringCount: 2,
        frameHex: 0x1e3a8a,
      });

      // Animated electric arcs dancing across the receiver & barrel
      for (let a = 0; a < 4; a++) {
        const side = a % 2 === 0 ? 1 : -1;
        addTubeConduit(
          group,
          [
            [-0.18, 0.052, side * 0.034],
            [-0.04, 0.078, side * 0.042],
            [0.12, 0.062, side * 0.044],
            [0.26, 0.054, side * 0.032],
          ],
          0.005,
          a === 2 ? blueMetal : cyanGlow,
          'electric_arc',
          a
        );
      }

      // 8 sculpted metallic-blue Tesla coil stabilizer fins along receiver
      for (let f = 0; f < 8; f++) {
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, 0.018, 0.062),
          f % 3 === 0 ? cyanGlow : blueMetal
        );
        fin.position.set(-0.16 + f * 0.042, 0.072, 0);
        fin.rotation.z = -0.22;
        group.add(fin);
      }

      addParticleField(group, 0x00f5ff, 0x60a5fa, 34, {
        xMin: -0.22,
        xMax: 0.34,
        yMin: -0.15,
        yMax: 0.15,
        zSpread: 0.09,
      });
      break;
    }

    // 26. ARCLIGHT DMR — Astral Starlight Judicator
    case 'ultra_arclight_astral_judicator': {
      const frostedSilver = createPbrArmorMaterial(0xe2e8f0, {
        metalness: 0.92,
        roughness: 0.14,
        clearcoat: 0.85,
      });
      const cosmicBlue = createPbrArmorMaterial(0x1e1b4b, {
        metalness: 0.86,
        roughness: 0.2,
        clearcoat: 0.72,
      });
      const starGlow = createBloomEmissiveMaterial(0x38bdf8, 2.8);

      // Constellation star-nodes & glowing constellation lines across receiver & magazine
      const starNodes: [number, number, number][] = [
        [-0.22, 0.042, 0.038],
        [-0.12, 0.062, 0.039],
        [-0.02, 0.038, 0.039],
        [0.06, 0.058, 0.038],
        [0.14, 0.042, 0.036],
      ];
      for (const side of [-1, 1]) {
        const sidePts = starNodes.map(([x, y, z]) => [x, y, z * side] as [number, number, number]);
        addTubeConduit(group, sidePts, 0.0038, starGlow, 'pulse_emissive', side);
        for (const [sx, sy, sz] of sidePts) {
          const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 0), starGlow);
          star.position.set(sx, sy, sz);
          star.userData.__ultraRole = 'pulse_emissive';
          group.add(star);
        }
      }

      // 4 floating glowing blue ring coils along the barrel + diamond-frosted armor fins
      for (let r = 0; r < 4; r++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.042, 0.005, 10, 24),
          starGlow
        );
        coil.rotation.y = Math.PI / 2;
        coil.position.set(0.2 + r * 0.065, 0.048, 0);
        coil.userData.__ultraRole = 'sonic_ring';
        coil.userData.__baseX = coil.position.x;
        coil.userData.__ringIndex = r;
        group.add(coil);

        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.038, 0.016, 0.064),
          r % 2 === 0 ? frostedSilver : cosmicBlue
        );
        fin.position.set(0.18 + r * 0.065, 0.072, 0);
        group.add(fin);
      }

      // Holographic scope HUD ring
      const scopeHolo = new THREE.Mesh(
        new THREE.TorusGeometry(0.028, 0.0035, 10, 24),
        starGlow
      );
      scopeHolo.rotation.y = Math.PI / 2;
      scopeHolo.position.set(-0.02, 0.125, 0);
      scopeHolo.userData.__ultraRole = 'spin_core';
      scopeHolo.userData.__spinSpeed = 2.0;
      group.add(scopeHolo);

      addParticleField(group, 0x38bdf8, 0xe2e8f0, 36, {
        xMin: -0.28,
        xMax: 0.48,
        yMin: -0.14,
        yMax: 0.17,
        zSpread: 0.09,
      });
      break;
    }

    // 27. ION-TALON — Mecha-Raptor Plasma Claw
    case 'ultra_iontalon_mecha_raptor': {
      const talonGlow = createBloomEmissiveMaterial(0xff6b00, 2.9);
      const blackArmor = createPbrArmorMaterial(0x14171f, {
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.68,
      });

      // Massive sculpted 3D armored black Mecha-Eagle/Raptor head crowning the top receiver
      const raptorHead = buildSculptedMechaRaptorHead({
        armorHex: 0x14171f,
        trimHex: 0xd97706,
        eyeHex: 0xff6b00,
      });
      raptorHead.position.set(0.02, 0.068, 0);
      group.add(raptorHead);

      // Exposed orange cylindrical plasma core in the middle
      addAnimatedCoreChamber(group, [0.02, 0.018, 0], {
        length: 0.13,
        radius: 0.028,
        glassTintHex: 0xf97316,
        corePrimaryHex: 0xff6b00,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xff6b00,
        ringCount: 3,
        frameHex: 0x14171f,
      });

      // Two curved glowing molten-orange energy talons projecting forward from the muzzle
      for (const talonDir of [-1, 1]) {
        const mount = new THREE.Mesh(
          new THREE.BoxGeometry(0.048, 0.018, 0.032),
          blackArmor
        );
        mount.position.set(0.14, 0.032 + talonDir * 0.026, 0);
        group.add(mount);

        addTubeConduit(
          group,
          [
            [0.14, 0.032 + talonDir * 0.028, 0],
            [0.21, 0.032 + talonDir * 0.042, 0],
            [0.28, 0.032 + talonDir * 0.016, 0],
          ],
          0.008,
          talonGlow,
          'pulse_emissive',
          talonDir
        );
      }

      addParticleField(group, 0xff6b00, 0xfbbf24, 30, {
        xMin: -0.16,
        xMax: 0.3,
        yMin: -0.1,
        yMax: 0.16,
        zSpread: 0.09,
      });
      break;
    }

    default: {
      if (!populateUltraSkinAttachments28to54(skinId, group)) {
        if (!populateUltraSkinAttachments55to81(skinId, group)) {
          populateUltraSkinAttachments82to92(skinId, group);
        }
      }
      break;
    }
  }

  enforceAdsSightCorridorClearance(group);
}

const _clearanceBox = new THREE.Box3();

/**
 * Guarantees that 100% of 3D sculpted attachments on all 54 Ultra Legendary weapons
 * leave the First-Person ADS (Aim Down Sights) optical sight corridor (`|weaponX| < 0.015, weaponY > 0.039`)
 * completely clear while keeping tall flank horns, wings, ears, and crests towering proudly at `|z| >= 0.016`!
 */
export function enforceAdsSightCorridorClearance(group: THREE.Group): void {
  const savedRotY = group.rotation.y;
  group.rotation.set(0, 0, 0);
  group.updateMatrixWorld(true);

  const CORRIDOR_HALF_WIDTH_Z = 0.016;
  const CORRIDOR_FLOOR_Y = 0.038;
  const MAX_FLANK_HEIGHT_Y = 0.076;
  const MAX_LATERAL_SPAN_Z = 0.064;
  const worldPos = new THREE.Vector3();

  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    _clearanceBox.setFromObject(obj);
    if (_clearanceBox.isEmpty()) return;

    const parent = obj.parent;
    if (!parent) return;

    // 1. Proportionally tame oversized lateral wings/horns/coils so they hug the weapon receiver
    const spanZ = _clearanceBox.max.z - _clearanceBox.min.z;
    const spanY = _clearanceBox.max.y - _clearanceBox.min.y;
    if (spanZ > 0.095) {
      obj.scale.z *= 0.095 / spanZ;
      obj.updateMatrixWorld(true);
      _clearanceBox.setFromObject(obj);
    }
    if (spanY > 0.085) {
      obj.scale.y *= 0.085 / spanY;
      obj.updateMatrixWorld(true);
      _clearanceBox.setFromObject(obj);
    }

    parent.updateMatrixWorld(true);
    worldPos.copy(obj.position);
    parent.localToWorld(worldPos);
    let moved = false;

    if (_clearanceBox.max.y > MAX_FLANK_HEIGHT_Y) {
      const pullDown = (_clearanceBox.max.y - MAX_FLANK_HEIGHT_Y) * 0.72;
      worldPos.y -= pullDown;
      moved = true;
    }

    const absMaxZ = Math.max(Math.abs(_clearanceBox.min.z), Math.abs(_clearanceBox.max.z));
    if (absMaxZ > MAX_LATERAL_SPAN_Z) {
      const centerZ0 = (_clearanceBox.min.z + _clearanceBox.max.z) * 0.5;
      if (Math.abs(centerZ0) > 0.018) {
        const pullIn = (absMaxZ - MAX_LATERAL_SPAN_Z) * 0.65;
        worldPos.z -= Math.sign(centerZ0) * pullIn;
        moved = true;
      }
    }

    if (moved) {
      parent.worldToLocal(worldPos);
      obj.position.copy(worldPos);
      obj.updateMatrixWorld(true);
      _clearanceBox.setFromObject(obj);
    }

    // 2. Enforce strict ADS optical sight corridor clearance (|z| < 0.016, y > 0.038)
    const intersectsLateral =
      _clearanceBox.min.z < CORRIDOR_HALF_WIDTH_Z &&
      _clearanceBox.max.z > -CORRIDOR_HALF_WIDTH_Z;
    if (!intersectsLateral || _clearanceBox.max.y <= CORRIDOR_FLOOR_Y) return;

    const centerZ = (_clearanceBox.min.z + _clearanceBox.max.z) * 0.5;
    const straddlesMidline = _clearanceBox.min.z < -0.006 && _clearanceBox.max.z > 0.006;

    parent.updateMatrixWorld(true);
    worldPos.copy(obj.position);
    parent.localToWorld(worldPos);

    if (straddlesMidline && Math.abs(centerZ) < 0.009) {
      // Midline spanning mesh (e.g. snout bridge, central chamber, or orbital ring centered at z=0): seat its top at CORRIDOR_FLOOR_Y
      const shiftDownWorld = _clearanceBox.max.y - CORRIDOR_FLOOR_Y + 0.0018;
      worldPos.y -= shiftDownWorld;
    } else {
      // Flank mesh (horn, ear, wing feather, crystal shard, brow crest): part outward to |z| >= 0.018
      const side = centerZ >= 0 ? 1 : -1;
      const shiftOutWorld =
        side > 0
          ? CORRIDOR_HALF_WIDTH_Z + 0.002 - _clearanceBox.min.z
          : -CORRIDOR_HALF_WIDTH_Z - 0.002 - _clearanceBox.max.z;
      worldPos.z += shiftOutWorld;
    }

    parent.worldToLocal(worldPos);
    obj.position.copy(worldPos);
    obj.updateMatrixWorld(true);
  });

  group.rotation.y = savedRotY;
  group.updateMatrixWorld(true);
}

