import * as THREE from 'three';
import {
  createPbrArmorMaterial,
  createPbrGlassMaterial,
  createBloomEmissiveMaterial,
  addParticleField,
  addTubeConduit,
  addAnimatedCoreChamber,
  buildArticulatedCreatureHead,
  buildSculptedOniMask,
  buildSculptedWingPair,
} from './ultraSculptedBuilders';
import {
  buildPlanetaryOrreryChamber,
  buildMasterKitsuneMaskAndNineTails,
  buildMasterKrakenTentacles,
  buildMasterMythicCrestHead,
  getSculptedFeatherBladeGeometry,
  getBeveledArmorPlateGeometry,
  getCurvedHornGeometry,
} from './ultraAnatomySculptors';
import {
  createFacetedCrystalMaterial,
  createMasterReactorShaderMaterial,
} from './ultraMaterialsAndTextures';

/**
 * Builds a rotating 3D Quantum Hyper-Cube (Tesseract) holographic matrix inside a sapphire glass housing
 * for CG15 — Cyber-Grid Quantum Matrix (#55).
 */
function buildQuantumHyperCubeChamber(
  parent: THREE.Group,
  center: [number, number, number]
): THREE.Group {
  const chamber = new THREE.Group();
  chamber.position.set(center[0], center[1], center[2]);

  const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.1);
  const magentaGlow = createBloomEmissiveMaterial(0xec4899, 3.0);
  const goldMat = createPbrArmorMaterial(0xd4af37, {
    metalness: 0.96,
    roughness: 0.12,
    clearcoat: 0.88,
    pattern: 'royal_filigree',
  });
  const glassMat = createFacetedCrystalMaterial(0x00f5ff, 0.24);

  // Rectangular beveled glass window enclosure
  const windowShell = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.048, 0.052), glassMat);
  chamber.add(windowShell);

  // Outer rotating cyan tesseract wireframe cube
  const outerCube = new THREE.Group();
  outerCube.userData.__ultraRole = 'spin_core';
  outerCube.userData.__spinSpeed = 1.9;
  const edgePositions: [number, number, number][] = [
    [-1, -1, 0],
    [1, -1, 0],
    [-1, 1, 0],
    [1, 1, 0],
  ];
  for (const [ex, ey] of edgePositions) {
    const barZ = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.0032, 0.032), cyanGlow);
    barZ.position.set(ex * 0.016, ey * 0.016, 0);
    outerCube.add(barZ);

    const barX = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.0032, 0.0032), cyanGlow);
    barX.position.set(0, ex * 0.016, ey * 0.016);
    outerCube.add(barX);

    const barY = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.032, 0.0032), cyanGlow);
    barY.position.set(ex * 0.016, 0, ey * 0.016);
    outerCube.add(barY);
  }
  chamber.add(outerCube);

  // Inner counter-rotating magenta hyper-cube core + shader singularity
  const innerCube = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.013, 0),
    createMasterReactorShaderMaterial('singularity', 0xec4899, 0x00f5ff)
  );
  innerCube.userData.__ultraRole = 'shader_core';
  chamber.add(innerCube);

  const innerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.019, 0.019), magentaGlow);
  innerFrame.rotation.set(0.6, 0.6, 0.4);
  innerFrame.userData.__ultraRole = 'orbit_ring';
  innerFrame.userData.__ringIndex = 2;
  chamber.add(innerFrame);

  // Gold end-pillars framing the quantum window
  for (const dir of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.052, 0.056), goldMat);
    pillar.position.x = dir * 0.076;
    chamber.add(pillar);
  }

  parent.add(chamber);
  return chamber;
}

/**
 * Populates Weapons 55 to 81 (`ultra_cg15_quantum_matrix` through `ultra_m249_solar_valkyrie`).
 * Returns `true` if `skinId` was handled by this builder module.
 */
export function populateUltraSkinAttachments55to81(
  skinId: string,
  group: THREE.Group
): boolean {
  switch (skinId) {
    // 55. CG15 — Cyber-Grid Quantum Matrix
    case 'ultra_cg15_quantum_matrix': {
      const whiteCeramic = createPbrArmorMaterial(0xf8fafc, {
        metalness: 0.84,
        roughness: 0.14,
        clearcoat: 0.92,
        pattern: 'machined_titanium',
      });
      const goldFiligree = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.88,
        pattern: 'royal_filigree',
      });
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.1);
      const magentaGlow = createBloomEmissiveMaterial(0xec4899, 3.0);

      // Transparent central receiver window containing rotating holographic cyan-and-magenta quantum hyper-cube matrix
      buildQuantumHyperCubeChamber(group, [0.01, 0.012, 0]);

      // Split top/bottom electromagnetic railgun barrels with copper/gold coil springs
      for (const railY of [0.022, -0.008]) {
        const railBeam = new THREE.Mesh(
          getBeveledArmorPlateGeometry(0.28, 0.014, 0.036),
          whiteCeramic
        );
        railBeam.position.set(0.24, railY, 0);
        group.add(railBeam);

        const goldTrim = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.004, 0.04),
          goldFiligree
        );
        goldTrim.position.set(0.24, railY + (railY > 0 ? 0.008 : -0.008), 0);
        group.add(goldTrim);
      }

      // 3 concentric glowing cyan-and-magenta floating plasma rings around the split barrel
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.038 - r * 0.003, 0.0035, 10, 28),
          r === 2 ? magentaGlow : cyanGlow
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.18 + r * 0.068, 0.008, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = r;
        group.add(ring);
      }

      // Floating holographic telemetry screens flanking the white-and-gold digital optic
      for (const side of [-1, 1]) {
        const holoPanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.056, 0.024, 0.002),
          side > 0 ? cyanGlow : magentaGlow
        );
        holoPanel.position.set(-0.02, 0.068, side * 0.032);
        holoPanel.userData.__ultraRole = 'pulse_emissive';
        group.add(holoPanel);
      }

      addParticleField(group, 0x00f5ff, 0xec4899, 38, {
        xMin: -0.24,
        xMax: 0.42,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 56. MAC10 — Neon Oni Street-Drifter
    case 'ultra_mac10_neon_oni': {
      const carbonBlack = createPbrArmorMaterial(0x18181b, {
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.78,
        pattern: 'carbon_fiber',
      });
      const purpleGlow = createBloomEmissiveMaterial(0xa855f7, 3.0);
      const cyanCoilGlow = createBloomEmissiveMaterial(0x00f5ff, 3.2);

      // Sculpted 3D golden-and-magenta Oni demon mask mounted at the front muzzle
      const oniMask = buildSculptedOniMask({
        maskHex: 0xd4af37,
        hornHex: 0xec4899,
        eyeHex: 0x00f5ff,
        scale: 0.92,
      });
      oniMask.position.set(0.14, 0.012, 0);
      group.add(oniMask);

      // Heavy extended cylindrical suppressor projecting from the Oni's mouth wrapped in a glowing cyan spiral coil
      const suppCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.18, 16),
        carbonBlack
      );
      suppCore.rotation.z = Math.PI / 2;
      suppCore.position.set(0.27, 0.006, 0);
      group.add(suppCore);

      const spiralPts: [number, number, number][] = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        const x = 0.19 + t * 0.16;
        const ang = t * Math.PI * 10;
        spiralPts.push([x, 0.006 + Math.sin(ang) * 0.025, Math.cos(ang) * 0.025]);
      }
      addTubeConduit(group, spiralPts, 0.0048, cyanCoilGlow, 'electric_arc');

      // Long transparent vertical box magazine filled with bubbling, glowing purple plasma fluid
      addAnimatedCoreChamber(group, [-0.02, -0.115, 0], {
        length: 0.14,
        radius: 0.024,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0xd946ef,
        coreSecondaryHex: 0x7c3aed,
        ringHex: 0x00f5ff,
        ringCount: 3,
        frameHex: 0x18181b,
      });

      // Purple street-cyberpunk circuit conduits along the compact receiver flanks
      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.14, 0.018, side * 0.028],
            [-0.02, 0.024, side * 0.03],
            [0.1, 0.016, side * 0.028],
          ],
          0.004,
          purpleGlow,
          'pulse_emissive',
          side
        );
      }

      addParticleField(group, 0x00f5ff, 0xd946ef, 34, {
        xMin: -0.18,
        xMax: 0.38,
        yMin: -0.18,
        yMax: 0.12,
        zSpread: 0.08,
      });
      return true;
    }

    // 57. P90 — Astral Nebula Singularity
    case 'ultra_p90_astral_nebula': {
      const obsidianCrystal = createPbrArmorMaterial(0x0f172a, {
        metalness: 0.9,
        roughness: 0.16,
        clearcoat: 0.88,
        pattern: 'obsidian_fracture',
      });
      const goldFiligree = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const cyanSightGlow = createBloomEmissiveMaterial(0x00f5ff, 3.0);

      // Translucent top-loading horizontal magazine containing animated cosmic nebula & star clusters
      addAnimatedCoreChamber(group, [0.0, 0.018, 0], {
        length: 0.22,
        radius: 0.026,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0xa855f7,
        coreSecondaryHex: 0x00f5ff,
        ringHex: 0xd4af37,
        ringCount: 4,
        frameHex: 0xd4af37,
      });

      // Large sculpted 3D golden angel wings sweeping backward along the rear receiver and stock
      const astralWings = buildSculptedWingPair({
        primaryFeatherHex: 0xd4af37,
        secondaryFeatherHex: 0xfef08a,
        glowTrimHex: 0xa855f7,
        featherPairs: 12,
        wingSpan: 1.04,
        sweepAngle: 0.36,
      });
      astralWings.position.set(-0.06, 0.016, 0);
      group.add(astralWings);

      // Golden fluted muzzle brake + faceted obsidian cheek plates
      const muzzleBrake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.065, 12),
        goldFiligree
      );
      muzzleBrake.rotation.z = Math.PI / 2;
      muzzleBrake.position.set(0.22, 0.008, 0);
      group.add(muzzleBrake);

      for (const side of [-1, 1]) {
        const facetPlate = new THREE.Mesh(
          getBeveledArmorPlateGeometry(0.16, 0.028, 0.008),
          obsidianCrystal
        );
        facetPlate.position.set(-0.04, -0.012, side * 0.032);
        group.add(facetPlate);

        const sightPillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.032, 0.028, 0.005),
          cyanSightGlow
        );
        sightPillar.position.set(0.06, 0.056, side * 0.02);
        sightPillar.userData.__ultraRole = 'pulse_emissive';
        group.add(sightPillar);
      }

      addParticleField(group, 0xa855f7, 0x00f5ff, 38, {
        xMin: -0.26,
        xMax: 0.32,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 58. SKORP — Mecha-Scorpion Tail-Stinger
    case 'ultra_skorp_mecha_scorpion': {
      const gunmetalChitin = createPbrArmorMaterial(0x27272a, {
        metalness: 0.9,
        roughness: 0.2,
        clearcoat: 0.78,
        pattern: 'dragon_scales',
      });
      const bronzeMat = createPbrArmorMaterial(0xb45309, {
        metalness: 0.94,
        roughness: 0.16,
        clearcoat: 0.84,
      });
      const venomGreen = createBloomEmissiveMaterial(0x39ff14, 3.2);

      // Multi-jointed articulated mechanical scorpion tail arching from rear stock (flank-offset so ADS sightline stays 100% open)
      const tailPivot = new THREE.Group();
      tailPivot.position.set(-0.16, 0.022, 0.022);
      tailPivot.userData.__ultraRole = 'tail_sway';
      tailPivot.userData.__phase = 0.5;
      for (let seg = 0; seg < 8; seg++) {
        const t = seg / 7;
        const archX = -0.02 + Math.sin(t * Math.PI * 0.95) * 0.14;
        const archY = t * 0.095;
        const segMesh = new THREE.Mesh(
          getBeveledArmorPlateGeometry(0.028, 0.02, 0.022),
          seg % 2 === 0 ? gunmetalChitin : bronzeMat
        );
        segMesh.position.set(archX, archY, 0);
        segMesh.rotation.z = 0.45 - t * 1.2;
        tailPivot.add(segMesh);
      }
      // Glowing neon-green stinger barb at tail tip
      const stinger = new THREE.Mesh(getCurvedHornGeometry(0.01, 0.068, 0.012), venomGreen);
      stinger.position.set(0.08, 0.095, 0);
      stinger.rotation.z = -0.45;
      stinger.userData.__ultraRole = 'pulse_emissive';
      tailPivot.add(stinger);
      group.add(tailPivot);

      // Two sculpted 3D mechanical scorpion pincer claws mounted at the front muzzle
      for (const side of [-1, 1]) {
        const clawGroup = new THREE.Group();
        clawGroup.position.set(0.2, 0.008, side * 0.032);
        const upperPincer = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.085, 0.018, 0.008),
          bronzeMat
        );
        upperPincer.position.set(0.035, 0.014, 0);
        upperPincer.rotation.z = -0.22;
        clawGroup.add(upperPincer);

        const lowerPincer = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.075, 0.014, 0.007),
           venomGreen
        );
        lowerPincer.position.set(0.032, -0.012, 0);
        lowerPincer.rotation.z = 0.22;
        lowerPincer.userData.__ultraRole = 'pulse_emissive';
        clawGroup.add(lowerPincer);
        group.add(clawGroup);

        // External glowing green venom fluid tubes snaking across receiver flanks
        addTubeConduit(
          group,
          [
            [-0.1, 0.008, side * 0.03],
            [0.02, -0.012, side * 0.034],
            [0.14, 0.012, side * 0.03],
          ],
          0.0042,
          venomGreen,
          'pulse_emissive',
          side
        );
      }

      // Curved transparent magazine filled with bubbling fluorescent green bio-venom
      addAnimatedCoreChamber(group, [0.05, -0.105, 0], {
        length: 0.13,
        radius: 0.022,
        glassTintHex: 0x39ff14,
        corePrimaryHex: 0x39ff14,
        coreSecondaryHex: 0x10b981,
        ringHex: 0x39ff14,
        ringCount: 3,
        frameHex: 0xb45309,
      });

      addParticleField(group, 0x39ff14, 0x10b981, 34, {
        xMin: -0.22,
        xMax: 0.32,
        yMin: -0.16,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 59. THOMPSON — Hellfire Mafia Brimstone Tommy
    case 'ultra_thompson_hellfire_mafia': {
      const goldArtDeco = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const obsidianLava = createPbrArmorMaterial(0x1c1412, {
        metalness: 0.86,
        roughness: 0.22,
        clearcoat: 0.76,
        pattern: 'obsidian_fracture',
      });
      const magmaGlow = createBloomEmissiveMaterial(0xff5400, 3.2);
      const fireGoldGlow = createBloomEmissiveMaterial(0xffbe0b, 3.2);

      // Sculpted 3D golden demonic wolf head mounted at the muzzle with open jaws breathing fire
      const goldenWolf = buildArticulatedCreatureHead({
        species: 'wolf',
        primaryArmorHex: 0xd4af37,
        secondaryTrimHex: 0xfef08a,
        eyeEmissiveHex: 0xff5400,
        scale: 0.92,
      });
      goldenWolf.position.set(0.28, 0.008, 0);
      group.add(goldenWolf);

      // Iconic 50-round circular drum magazine with transparent glass face & swirling liquid-fire core
      const drumGroup = new THREE.Group();
      drumGroup.position.set(0.03, -0.078, 0);
      const drumRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.044, 24),
        goldArtDeco
      );
      drumRim.rotation.x = Math.PI / 2;
      drumGroup.add(drumRim);

      const fireShader = createMasterReactorShaderMaterial('magma', 0xffbe0b, 0xff3300);
      for (const side of [-1, 1]) {
        const vortexDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.058, 0.058, 0.004, 24),
          fireShader
        );
        vortexDisc.rotation.x = Math.PI / 2;
        vortexDisc.position.z = side * 0.022;
        vortexDisc.userData.__ultraRole = 'shader_core';
        drumGroup.add(vortexDisc);

        const windKey = new THREE.Mesh(
          new THREE.BoxGeometry(0.048, 0.012, 0.008),
          goldArtDeco
        );
        windKey.position.z = side * 0.026;
        windKey.userData.__ultraRole = 'whirlpool_spin';
        windKey.userData.__spinSpeed = 3.6 * side;
        drumGroup.add(windKey);
      }
      group.add(drumGroup);

      // Cracked volcanic obsidian vertical foregrip & rear stock magma veins
      const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.085, 0.032), obsidianLava);
      foregrip.position.set(0.16, -0.058, 0);
      foregrip.rotation.z = 0.18;
      group.add(foregrip);

      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.26, -0.02, side * 0.028],
            [-0.14, 0.006, side * 0.032],
            [0.16, -0.048, side * 0.026],
          ],
          0.0048,
          side > 0 ? magmaGlow : fireGoldGlow,
          'pulse_emissive',
          side
        );
      }

      addParticleField(group, 0xffbe0b, 0xff4500, 38, {
        xMin: -0.26,
        xMax: 0.38,
        yMin: -0.15,
        yMax: 0.12,
        zSpread: 0.09,
      });
      return true;
    }

    // 60. UMP — Cryo-Valkyrie Glacial Core
    case 'ultra_ump_cryo_valkyrie': {
      const iceCrystalMat = createPbrGlassMaterial(0x7dd3fc, 0.68);
      const silverRuneMat = createPbrArmorMaterial(0xe2e8f0, {
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const subZeroGlow = createBloomEmissiveMaterial(0x00f5ff, 3.1);

      // Central glass reactor chamber housing a floating, rotating sub-zero blue ice sphere
      addAnimatedCoreChamber(group, [0.01, 0.012, 0], {
        length: 0.15,
        radius: 0.028,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0x38bdf8,
        ringHex: 0xe2e8f0,
        ringCount: 3,
        frameHex: 0xe2e8f0,
      });

      // Sculpted 3D silver-and-ice crystal wings sweeping back from the upper receiver
      const cryoWings = buildSculptedWingPair({
        primaryFeatherHex: 0xe2e8f0,
        secondaryFeatherHex: 0x7dd3fc,
        glowTrimHex: 0x00f5ff,
        featherPairs: 10,
        wingSpan: 0.96,
        sweepAngle: 0.34,
      });
      cryoWings.position.set(-0.02, 0.018, 0);
      group.add(cryoWings);

      // 20 sharp, individually modelled translucent icicles hanging beneath the barrel, handguard, and stock
      for (let i = 0; i < 20; i++) {
        const icicleH = 0.024 + (i % 4) * 0.009;
        const icicle = new THREE.Mesh(
          new THREE.ConeGeometry(0.0055, icicleH, 6),
          i % 3 === 0 ? subZeroGlow : i % 2 === 0 ? iceCrystalMat : silverRuneMat
        );
        icicle.rotation.z = Math.PI;
        const xPos = -0.24 + i * 0.026;
        const zOff = ((i % 3) - 1) * 0.014;
        icicle.position.set(xPos, -0.026 - icicleH * 0.4, zOff);
        if (i % 3 === 0) icicle.userData.__ultraRole = 'pulse_emissive';
        group.add(icicle);
      }

      addParticleField(group, 0x00f5ff, 0xe0f2fe, 36, {
        xMin: -0.26,
        xMax: 0.34,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 61. VECTOR — Hyper-Pulse Tachyon Overdrive
    case 'ultra_vector_tachyon_overdrive': {
      const whiteComposite = createPbrArmorMaterial(0xf8fafc, {
        metalness: 0.84,
        roughness: 0.15,
        clearcoat: 0.9,
        pattern: 'machined_titanium',
      });
      const tachyonOrange = createBloomEmissiveMaterial(0xff6b00, 3.2);
      const amberGold = createBloomEmissiveMaterial(0xfbbf24, 3.0);

      // Central transparent housing above the magwell containing a high-speed spinning orange tachyon generator core
      addAnimatedCoreChamber(group, [0.03, 0.008, 0], {
        length: 0.14,
        radius: 0.028,
        glassTintHex: 0xff6b00,
        corePrimaryHex: 0xff6b00,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xff6b00,
        ringCount: 4,
        frameHex: 0xf8fafc,
      });

      // Extended barrel shroud surrounded by 3 floating, pulsing amber-orange energy chevron rings
      for (let r = 0; r < 3; r++) {
        const chevRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.032 - r * 0.002, 0.004, 8, 24),
          r % 2 === 0 ? tachyonOrange : amberGold
        );
        chevRing.rotation.y = Math.PI / 2;
        chevRing.position.set(0.18 + r * 0.048, 0.01, 0);
        chevRing.userData.__ultraRole = 'sonic_ring';
        chevRing.userData.__baseX = chevRing.position.x;
        chevRing.userData.__ringIndex = r;
        group.add(chevRing);
      }

      // Integrated rear stock digital display showing live orange waveform telemetry
      for (const side of [-1, 1]) {
        const stockBezel = new THREE.Mesh(
          getBeveledArmorPlateGeometry(0.09, 0.032, 0.006),
          whiteComposite
        );
        stockBezel.position.set(-0.18, 0.008, side * 0.028);
        group.add(stockBezel);

        const waveBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.068, 0.014, 0.003),
          tachyonOrange
        );
        waveBar.position.set(-0.18, 0.008, side * 0.032);
        waveBar.userData.__ultraRole = 'pulse_emissive';
        group.add(waveBar);
      }

      addParticleField(group, 0xff6b00, 0xfbbf24, 34, {
        xMin: -0.24,
        xMax: 0.34,
        yMin: -0.14,
        yMax: 0.12,
        zSpread: 0.08,
      });
      return true;
    }

    // 62. M1887 — Dual-Core Hellhound Lever-Action
    case 'ultra_m1887_hellhound_lever': {
      const obsidianIron = createPbrArmorMaterial(0x1c1412, {
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.76,
        pattern: 'obsidian_fracture',
      });
      const lavaGlow = createBloomEmissiveMaterial(0xff4500, 3.2);
      const yellowMagma = createBloomEmissiveMaterial(0xffbe0b, 3.1);

      // Sculpted 3D horned hellhound skull mounted at the front muzzle with blazing red-orange eye sockets
      const hellhound = buildArticulatedCreatureHead({
        species: 'hellhound',
        primaryArmorHex: 0x1c1412,
        secondaryTrimHex: 0x9a3412,
        eyeEmissiveHex: 0xff4500,
        scale: 0.95,
      });
      hellhound.position.set(0.28, 0.01, 0);
      group.add(hellhound);

      // Dual under-barrel transparent glass tubes filled with glowing molten lava and heating coils
      addAnimatedCoreChamber(group, [0.12, -0.018, 0], {
        length: 0.22,
        radius: 0.022,
        glassTintHex: 0xff4500,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff3300,
        ringHex: 0xff4500,
        ringCount: 4,
        frameHex: 0x1c1412,
      });

      // Oversized thorny obsidian lever-action loop under the trigger guard
      const leverLoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.006, 8, 18),
        obsidianIron
      );
      leverLoop.position.set(-0.05, -0.048, 0);
      leverLoop.scale.set(1.4, 0.85, 1.0);
      group.add(leverLoop);

      const leverGlow = new THREE.Mesh(
        new THREE.TorusGeometry(0.028, 0.003, 8, 18),
        lavaGlow
      );
      leverGlow.position.set(-0.05, -0.048, 0);
      leverGlow.scale.set(1.4, 0.85, 1.0);
      leverGlow.userData.__ultraRole = 'pulse_emissive';
      group.add(leverGlow);

      // Dark iron chains & glowing magma veins along the stock
      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.26, -0.018, side * 0.026],
            [-0.12, 0.008, side * 0.03],
            [0.08, 0.012, side * 0.028],
          ],
          0.0046,
          side > 0 ? lavaGlow : yellowMagma,
          'pulse_emissive',
          side
        );
      }

      addParticleField(group, 0xff4500, 0xffbe0b, 38, {
        xMin: -0.28,
        xMax: 0.38,
        yMin: -0.12,
        yMax: 0.12,
        zSpread: 0.09,
      });
      return true;
    }

    // 63. M590 — Titan-Breaker Thunder Leviathan
    case 'ultra_m590_thunder_leviathan': {
      const goldGearMat = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.88,
        pattern: 'royal_filigree',
      });
      const lightningCyan = createBloomEmissiveMaterial(0x00f5ff, 3.2);

      // Sculpted 3D robotic dragon head at the muzzle with glowing cyan eyes and open jaws crackling with blue lightning
      const thunderDragon = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0x1e3a8a,
        secondaryTrimHex: 0xd4af37,
        eyeEmissiveHex: 0x00f5ff,
        scale: 0.94,
      });
      thunderDragon.position.set(0.28, 0.01, 0);
      group.add(thunderDragon);

      // Transparent under-barrel pump cylinder housing a copper electromagnetic induction coil & high-voltage arcs
      addAnimatedCoreChamber(group, [0.12, -0.018, 0], {
        length: 0.2,
        radius: 0.024,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xd4af37,
        ringCount: 4,
        frameHex: 0xd4af37,
      });

      // Exposed golden mechanical gears on the receiver flanks + lightning conduits
      for (const side of [-1, 1]) {
        for (let g = 0; g < 3; g++) {
          const gear = new THREE.Mesh(
            new THREE.CylinderGeometry(0.016, 0.016, 0.007, 12),
            goldGearMat
          );
          gear.rotation.x = Math.PI / 2;
          gear.position.set(-0.04 + g * 0.032, 0.012, side * 0.032);
          gear.userData.__ultraRole = 'gear_mesh';
          gear.userData.__gearSpeed = (g % 2 === 0 ? 1 : -1) * 3.2;
          group.add(gear);
        }

        addTubeConduit(
          group,
          [
            [-0.18, 0.01, side * 0.028],
            [0.04, 0.018, side * 0.034],
            [0.24, 0.012, side * 0.028],
          ],
          0.0046,
          lightningCyan,
          'electric_arc',
          side
        );
      }

      addParticleField(group, 0x00f5ff, 0xfbbf24, 36, {
        xMin: -0.26,
        xMax: 0.38,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 64. MAG-7 — Astral Supernova Dragon-Core
    case 'ultra_mag7_supernova_dragon': {
      const bluePlasmaGlow = createBloomEmissiveMaterial(0x38bdf8, 3.2);
      const goldGlow = createBloomEmissiveMaterial(0xfbbf24, 3.0);

      // Sculpted 3D golden-horned dragon head at the muzzle
      const astralDragon = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0x0f172a,
        secondaryTrimHex: 0xd4af37,
        eyeEmissiveHex: 0x38bdf8,
        scale: 0.92,
      });
      astralDragon.position.set(0.22, 0.01, 0);
      group.add(astralDragon);

      // 3 floating blue plasma rings surrounding the dragon muzzle
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.034 - r * 0.003, 0.0036, 10, 24),
          r === 1 ? goldGlow : bluePlasmaGlow
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.18 + r * 0.038, 0.01, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = r;
        group.add(ring);
      }

      // Transparent central receiver chamber containing a rotating blue-and-gold miniature supernova with orbiting stars
      buildPlanetaryOrreryChamber(group, [0.0, 0.012, 0], {
        length: 0.16,
        radius: 0.028,
        starHex: 0x38bdf8,
        planetHexes: [0xfbbf24, 0x00f5ff, 0xa855f7],
        ringHex: 0xd4af37,
      });

      addParticleField(group, 0x38bdf8, 0xfbbf24, 36, {
        xMin: -0.22,
        xMax: 0.34,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 65. SPAS12 — Cyber-Predator Bio-Claw
    case 'ultra_spas12_cyber_predator': {
      const gunmetalMat = createPbrArmorMaterial(0x1f2937, {
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.82,
      });
      const bioGreenGlow = createBloomEmissiveMaterial(0x39ff14, 3.2);

      // Sculpted 3D metallic cyber-wolf head at the front muzzle with glowing green eyes & chrome fangs
      const cyberWolf = buildArticulatedCreatureHead({
        species: 'wolf',
        primaryArmorHex: 0x1f2937,
        secondaryTrimHex: 0x10b981,
        eyeEmissiveHex: 0x39ff14,
        scale: 0.94,
      });
      cyberWolf.position.set(0.27, 0.01, 0);
      group.add(cyberWolf);

      // Under-barrel transparent glass chamber housing a rotating green holographic DNA double helix
      addAnimatedCoreChamber(group, [0.1, -0.018, 0], {
        length: 0.2,
        radius: 0.022,
        glassTintHex: 0x39ff14,
        corePrimaryHex: 0x39ff14,
        coreSecondaryHex: 0x10b981,
        ringHex: 0x39ff14,
        ringCount: 3,
        frameHex: 0x1f2937,
      });

      const dnaPts1: [number, number, number][] = [];
      const dnaPts2: [number, number, number][] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const x = 0.01 + t * 0.18;
        const a = t * Math.PI * 6;
        dnaPts1.push([x, -0.018 + Math.sin(a) * 0.014, Math.cos(a) * 0.014]);
        dnaPts2.push([x, -0.018 + Math.sin(a + Math.PI) * 0.014, Math.cos(a + Math.PI) * 0.014]);
      }
      addTubeConduit(group, dnaPts1, 0.0038, bioGreenGlow, 'helix_spiral');
      addTubeConduit(group, dnaPts2, 0.0038, bioGreenGlow, 'helix_spiral');

      // Secondary wolf crest & bio-claw blades on the receiver flanks
      for (const side of [-1, 1]) {
        for (let c = 0; c < 3; c++) {
          const clawBlade = new THREE.Mesh(
            getSculptedFeatherBladeGeometry(0.065, 0.016, 0.006),
            c === 1 ? bioGreenGlow : gunmetalMat
          );
          clawBlade.position.set(-0.04 + c * 0.028, 0.016, side * 0.034);
          clawBlade.rotation.z = 0.35;
          if (c === 1) clawBlade.userData.__ultraRole = 'pulse_emissive';
          group.add(clawBlade);
        }
      }

      addParticleField(group, 0x39ff14, 0x10b981, 36, {
        xMin: -0.26,
        xMax: 0.38,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 66. TROGON — Tri-Star Supernova Burst Cannon
    case 'ultra_trogon_tristar_supernova': {
      const goldMat = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const purpleGlow = createBloomEmissiveMaterial(0xa855f7, 3.1);
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.1);

      // 3 distinct gold barrels arranged in a triangular cluster
      const barrelOffsets: [number, number][] = [
        [0.018, 0],
        [-0.008, -0.018],
        [-0.008, 0.018],
      ];
      for (const [by, bz] of barrelOffsets) {
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.01, 0.01, 0.24, 12),
          goldMat
        );
        barrel.rotation.z = Math.PI / 2;
        barrel.position.set(0.22, by, bz);
        group.add(barrel);
      }

      // Floating purple-and-cyan holographic energy rings around the triple-barrel cluster
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.036, 0.0038, 10, 28),
          r % 2 === 0 ? purpleGlow : cyanGlow
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.16 + r * 0.055, 0.004, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = r;
        group.add(ring);
      }

      // Large cylindrical transparent receiver chamber containing a swirling purple galaxy & 3 orbiting golden stars
      buildPlanetaryOrreryChamber(group, [-0.01, 0.012, 0], {
        length: 0.18,
        radius: 0.032,
        starHex: 0xa855f7,
        planetHexes: [0xfbbf24, 0xfef08a, 0x00f5ff],
        ringHex: 0xd4af37,
      });

      // Under-barrel transparent purple lightning energy module
      addAnimatedCoreChamber(group, [0.14, -0.024, 0], {
        length: 0.14,
        radius: 0.018,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0xa855f7,
        coreSecondaryHex: 0x00f5ff,
        ringHex: 0xd4af37,
        ringCount: 2,
        frameHex: 0xd4af37,
      });

      addParticleField(group, 0xa855f7, 0x00f5ff, 38, {
        xMin: -0.26,
        xMax: 0.38,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 67. HAWK — Celestial Solar-Falcon Wing
    case 'ultra_hawk_solar_falcon': {
      // Sculpted 3D golden solar-falcon head on the receiver with glowing cyan eyes and a sharp hooked beak
      const falconHead = buildMasterMythicCrestHead({
        archetype: 'raptor',
        primaryHex: 0xfbbf24,
        trimHex: 0x0f172a,
        eyeHex: 0x00f5ff,
        scale: 0.94,
      });
      falconHead.position.set(0.18, 0.012, 0);
      group.add(falconHead);

      // Large layered 3D golden wing structures extending along the barrel and receiver
      const solarWings = buildSculptedWingPair({
        primaryFeatherHex: 0xfbbf24,
        secondaryFeatherHex: 0x0f172a,
        glowTrimHex: 0x00f5ff,
        featherPairs: 12,
        wingSpan: 1.06,
        sweepAngle: 0.34,
      });
      solarWings.position.set(0.02, 0.018, 0);
      group.add(solarWings);

      // Under-barrel transparent cylinder containing a glowing cyan plasma reactor core
      addAnimatedCoreChamber(group, [0.1, -0.018, 0], {
        length: 0.18,
        radius: 0.024,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xfbbf24,
        ringCount: 3,
        frameHex: 0xfbbf24,
      });

      addParticleField(group, 0x00f5ff, 0xfbbf24, 38, {
        xMin: -0.26,
        xMax: 0.38,
        yMin: -0.12,
        yMax: 0.16,
        zSpread: 0.1,
      });
      return true;
    }

    // 68. KAR98K — Valkyrie Frost-Rune Sovereign
    case 'ultra_kar98k_valkyrie_frostrune': {
      const iceCrystalMat = createPbrGlassMaterial(0x38bdf8, 0.72);
      const silverFiligree = createPbrArmorMaterial(0xe2e8f0, {
        metalness: 0.95,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const runeCyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.2);

      // Sculpted 3D frosty ice-dragon head at the front muzzle breathing freezing mist
      const iceDragon = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0x7dd3fc,
        secondaryTrimHex: 0xe2e8f0,
        eyeEmissiveHex: 0x00f5ff,
        translucentJade: true,
        scale: 0.94,
      });
      iceDragon.position.set(0.32, 0.01, 0);
      group.add(iceDragon);

      // Hanging ice crystals under the long sniper barrel + silver vine filigree
      for (let i = 0; i < 12; i++) {
        const shardH = 0.024 + (i % 3) * 0.01;
        const shard = new THREE.Mesh(
          new THREE.ConeGeometry(0.0055, shardH, 5),
          i % 3 === 0 ? runeCyanGlow : iceCrystalMat
        );
        shard.rotation.z = Math.PI;
        shard.position.set(-0.08 + i * 0.032, -0.024 - shardH * 0.4, 0);
        if (i % 3 === 0) shard.userData.__ultraRole = 'pulse_emissive';
        group.add(shard);
      }

      // Glowing cyan Norse runic engravings & silver vine conduits along barrel and receiver
      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.26, 0.008, side * 0.026],
            [-0.04, 0.016, side * 0.03],
            [0.18, 0.012, side * 0.026],
            [0.3, 0.01, side * 0.022],
          ],
          0.0042,
          side > 0 ? runeCyanGlow : silverFiligree,
          'pulse_emissive',
          side
        );
      }

      addAnimatedCoreChamber(group, [0.0, 0.012, 0], {
        length: 0.16,
        radius: 0.024,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0x38bdf8,
        ringHex: 0xe2e8f0,
        ringCount: 3,
        frameHex: 0xe2e8f0,
      });

      addParticleField(group, 0x00f5ff, 0xe0f2fe, 38, {
        xMin: -0.3,
        xMax: 0.44,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 69. M24 — Abyssal Void-Reaper Wraith
    case 'ultra_m24_abyssal_wraith': {
      const boneMat = createPbrArmorMaterial(0xd6d3d1, {
        metalness: 0.72,
        roughness: 0.26,
        clearcoat: 0.65,
      });
      const obsidianMat = createPbrArmorMaterial(0x18111a, {
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.8,
        pattern: 'obsidian_fracture',
      });
      const redRuneGlow = createBloomEmissiveMaterial(0xff1e42, 3.2);
      const voidPurpleGlow = createBloomEmissiveMaterial(0xa855f7, 3.0);

      // Sculpted 3D skeletal spine and ribcage wrapping the barrel and handguard
      for (let r = 0; r < 8; r++) {
        const xPos = 0.06 + r * 0.028;
        for (const side of [-1, 1]) {
          const rib = new THREE.Mesh(getCurvedHornGeometry(0.0065, 0.052, 0.014), boneMat);
          rib.position.set(xPos, 0.018, side * 0.026);
          rib.rotation.set(side * 0.6, 0, -0.35);
          group.add(rib);
        }
      }

      // Heavy cylindrical suppressor etched with glowing red demonic runes
      const suppressor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.16, 16),
        obsidianMat
      );
      suppressor.rotation.z = Math.PI / 2;
      suppressor.position.set(0.34, 0.01, 0);
      group.add(suppressor);

      for (let i = 0; i < 4; i++) {
        const runeRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.022, 0.0028, 8, 20),
          i % 2 === 0 ? redRuneGlow : voidPurpleGlow
        );
        runeRing.rotation.y = Math.PI / 2;
        runeRing.position.set(0.28 + i * 0.036, 0.01, 0);
        runeRing.userData.__ultraRole = 'pulse_emissive';
        group.add(runeRing);
      }

      // Central transparent receiver chamber housing an animated red-and-purple black-hole vortex
      addAnimatedCoreChamber(group, [-0.02, 0.012, 0], {
        length: 0.16,
        radius: 0.028,
        glassTintHex: 0xff1e42,
        corePrimaryHex: 0xff1e42,
        coreSecondaryHex: 0xa855f7,
        ringHex: 0xd6d3d1,
        ringCount: 3,
        frameHex: 0x18111a,
      });

      addParticleField(group, 0xff1e42, 0xa855f7, 38, {
        xMin: -0.3,
        xMax: 0.44,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 70. M82B — Omega Rail-Titan Behemoth
    case 'ultra_m82b_omega_railtitan': {
      const gunmetalMat = createPbrArmorMaterial(0x1f2937, {
        metalness: 0.92,
        roughness: 0.16,
        clearcoat: 0.85,
        pattern: 'machined_titanium',
      });
      const goldMat = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.88,
        pattern: 'royal_filigree',
      });
      const blueArcGlow = createBloomEmissiveMaterial(0x38bdf8, 3.2);
      const yellowArcGlow = createBloomEmissiveMaterial(0xfacc15, 3.1);

      // Split electromagnetic forward rails ending in an aggressive harpoon-style muzzle brake
      for (const side of [-1, 1]) {
        const railProng = new THREE.Mesh(
          getBeveledArmorPlateGeometry(0.28, 0.018, 0.012),
          gunmetalMat
        );
        railProng.position.set(0.26, 0.01, side * 0.026);
        group.add(railProng);

        const harpoonBarb = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.085, 0.022, 0.008),
          goldMat
        );
        harpoonBarb.position.set(0.38, 0.01, side * 0.032);
        harpoonBarb.rotation.y = side * -0.38;
        group.add(harpoonBarb);

        addTubeConduit(
          group,
          [
            [0.12, 0.012, side * 0.028],
            [0.24, 0.018, side * 0.032],
            [0.38, 0.01, side * 0.026],
          ],
          0.0046,
          side > 0 ? blueArcGlow : yellowArcGlow,
          'electric_arc',
          side
        );
      }

      // Central transparent cylinder housing a rotating golden turbine capacitor and glowing blue plasma core
      addAnimatedCoreChamber(group, [0.0, 0.012, 0], {
        length: 0.18,
        radius: 0.03,
        glassTintHex: 0x38bdf8,
        corePrimaryHex: 0x38bdf8,
        coreSecondaryHex: 0xfacc15,
        ringHex: 0xd4af37,
        ringCount: 4,
        frameHex: 0xd4af37,
      });

      addParticleField(group, 0x38bdf8, 0xfacc15, 40, {
        xMin: -0.3,
        xMax: 0.46,
        yMin: -0.14,
        yMax: 0.15,
        zSpread: 0.1,
      });
      return true;
    }

    // 71. VSK94 — Phantom Kitsune Shadow-Pulse
    case 'ultra_vsk94_phantom_kitsune': {
      const pinkGlow = createBloomEmissiveMaterial(0xec4899, 3.1);
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.1);

      // Sculpted 3D robotic Kitsune fox mask mounted over the magwell/receiver + energy tails
      buildMasterKitsuneMaskAndNineTails(group, {
        maskHex: 0xf8fafc,
        markingHex: 0xd4af37,
        tailGlowHex: 0xec4899,
        secondaryGlowHex: 0x00f5ff,
      });

      // Integrated heavy suppressor surrounded by 3 floating pink-and-cyan energy rings
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.028 - r * 0.002, 0.0034, 10, 24),
          r % 2 === 0 ? pinkGlow : cyanGlow
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.2 + r * 0.052, 0.01, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = r;
        group.add(ring);
      }

      // Skeletonized rear stock housing a suspended, crackling purple plasma sphere
      addAnimatedCoreChamber(group, [-0.16, 0.008, 0], {
        length: 0.12,
        radius: 0.024,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0xec4899,
        coreSecondaryHex: 0x00f5ff,
        ringHex: 0x00f5ff,
        ringCount: 3,
        frameHex: 0x111827,
      });

      addParticleField(group, 0xec4899, 0x00f5ff, 38, {
        xMin: -0.32,
        xMax: 0.4,
        yMin: -0.14,
        yMax: 0.16,
        zSpread: 0.1,
      });
      return true;
    }

    // 72. TREATMENT SNIPER — Seraphim Lifeblood Sanctuary
    case 'ultra_treatmentsniper_seraphim_lifeblood': {
      const silverMat = createPbrArmorMaterial(0xe2e8f0, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
      });
      const emeraldGlow = createBloomEmissiveMaterial(0x10b981, 3.2);
      const neonHelixGlow = createBloomEmissiveMaterial(0x39ff14, 3.1);

      // Large sculpted 3D emerald-green crystal angel wings sweeping upward from the receiver
      const seraphimWings = buildSculptedWingPair({
        primaryFeatherHex: 0x10b981,
        secondaryFeatherHex: 0xd4af37,
        glowTrimHex: 0x39ff14,
        featherPairs: 12,
        wingSpan: 1.08,
        sweepAngle: 0.36,
      });
      seraphimWings.position.set(0.0, 0.02, 0);
      group.add(seraphimWings);

      // Extended transparent glass barrel housing a rotating neon-green DNA double helix & silver caduceus staff
      addAnimatedCoreChamber(group, [0.16, 0.01, 0], {
        length: 0.22,
        radius: 0.024,
        glassTintHex: 0x10b981,
        corePrimaryHex: 0x39ff14,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xd4af37,
        ringCount: 4,
        frameHex: 0xd4af37,
      });

      const caduceusStaff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.26, 10),
        silverMat
      );
      caduceusStaff.rotation.z = Math.PI / 2;
      caduceusStaff.position.set(0.18, 0.01, 0);
      group.add(caduceusStaff);

      const helixA: [number, number, number][] = [];
      const helixB: [number, number, number][] = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const x = 0.06 + t * 0.24;
        const a = t * Math.PI * 7;
        helixA.push([x, 0.01 + Math.sin(a) * 0.016, Math.cos(a) * 0.016]);
        helixB.push([x, 0.01 + Math.sin(a + Math.PI) * 0.016, Math.cos(a + Math.PI) * 0.016]);
      }
      addTubeConduit(group, helixA, 0.0038, emeraldGlow, 'helix_spiral');
      addTubeConduit(group, helixB, 0.0038, neonHelixGlow, 'helix_spiral');

      // Rear stock glowing green medical ampoule
      addAnimatedCoreChamber(group, [-0.18, 0.008, 0], {
        length: 0.1,
        radius: 0.02,
        glassTintHex: 0x39ff14,
        corePrimaryHex: 0x10b981,
        coreSecondaryHex: 0x39ff14,
        ringHex: 0xd4af37,
        ringCount: 2,
        frameHex: 0xf8fafc,
      });

      addParticleField(group, 0x39ff14, 0xfbbf24, 38, {
        xMin: -0.28,
        xMax: 0.42,
        yMin: -0.12,
        yMax: 0.16,
        zSpread: 0.1,
      });
      return true;
    }

    // 73. AC80 — Thunder-Valkyrie Rail-Piercer
    case 'ultra_ac80_thunder_valkyrie': {
      const whiteCeramic = createPbrArmorMaterial(0xf8fafc, {
        metalness: 0.86,
        roughness: 0.14,
        clearcoat: 0.9,
      });
      const goldFiligree = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const cyanLightning = createBloomEmissiveMaterial(0x00f5ff, 3.2);

      // Dual electromagnetic forward barrel prongs crackling with blue-and-gold lightning arcs
      for (const side of [-1, 1]) {
        const prong = new THREE.Mesh(
          getBeveledArmorPlateGeometry(0.24, 0.014, 0.01),
          whiteCeramic
        );
        prong.position.set(0.24, 0.01, side * 0.022);
        group.add(prong);

        const goldEdge = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.005, 0.012),
          goldFiligree
        );
        goldEdge.position.set(0.24, 0.018, side * 0.022);
        group.add(goldEdge);

        addTubeConduit(
          group,
          [
            [0.12, 0.012, side * 0.024],
            [0.24, 0.018, side * 0.028],
            [0.36, 0.01, side * 0.022],
          ],
          0.0044,
          cyanLightning,
          'electric_arc',
          side
        );
      }

      // Central transparent receiver window housing a high-speed rotating cyan turbine core
      addAnimatedCoreChamber(group, [0.0, 0.012, 0], {
        length: 0.16,
        radius: 0.028,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xd4af37,
        ringCount: 3,
        frameHex: 0xd4af37,
      });

      // Sculpted 3D golden feathered Valkyrie wings sweeping back along the rear stock
      const valkyrieWings = buildSculptedWingPair({
        primaryFeatherHex: 0xd4af37,
        secondaryFeatherHex: 0xf8fafc,
        glowTrimHex: 0x00f5ff,
        featherPairs: 11,
        wingSpan: 1.02,
        sweepAngle: 0.36,
      });
      valkyrieWings.position.set(-0.08, 0.018, 0);
      group.add(valkyrieWings);

      addParticleField(group, 0x00f5ff, 0xfbbf24, 38, {
        xMin: -0.28,
        xMax: 0.4,
        yMin: -0.12,
        yMax: 0.16,
        zSpread: 0.1,
      });
      return true;
    }

    // 74. M14 — Infernal Warlord Hellfire
    case 'ultra_m14_infernal_warlord': {
      const obsidianMat = createPbrArmorMaterial(0x1c1412, {
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.78,
        pattern: 'obsidian_fracture',
      });
      const lavaGlow = createBloomEmissiveMaterial(0xff5400, 3.2);
      const fireGold = createBloomEmissiveMaterial(0xffbe0b, 3.1);

      // Sculpted 3D horned dragon-warrior skull at the front muzzle breathing fire and embers
      const warlordSkull = buildArticulatedCreatureHead({
        species: 'demon_skull',
        primaryArmorHex: 0x1c1412,
        secondaryTrimHex: 0xb45309,
        eyeEmissiveHex: 0xff5400,
        scale: 0.94,
      });
      warlordSkull.position.set(0.28, 0.01, 0);
      group.add(warlordSkull);

      // Transparent central receiver window exposing a bubbling molten orange-yellow magma chamber
      addAnimatedCoreChamber(group, [0.01, 0.012, 0], {
        length: 0.16,
        radius: 0.028,
        glassTintHex: 0xff5400,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff3300,
        ringHex: 0xff5400,
        ringCount: 3,
        frameHex: 0xb45309,
      });

      // Magma-veined magazine & cracked volcanic obsidian flank ridges
      addAnimatedCoreChamber(group, [0.02, -0.1, 0], {
        length: 0.12,
        radius: 0.022,
        glassTintHex: 0xff5400,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff3300,
        ringHex: 0xff5400,
        ringCount: 2,
        frameHex: 0x1c1412,
      });

      for (let i = 0; i < 8; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const rockShard = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.018, 0),
          i % 3 === 0 ? lavaGlow : obsidianMat
        );
        rockShard.position.set(-0.16 + i * 0.044, 0.018, side * 0.032);
        if (i % 3 === 0) rockShard.userData.__ultraRole = 'pulse_emissive';
        group.add(rockShard);
      }

      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.24, 0.008, side * 0.028],
            [0.0, 0.016, side * 0.034],
            [0.24, 0.01, side * 0.028],
          ],
          0.0046,
          side > 0 ? lavaGlow : fireGold,
          'pulse_emissive',
          side
        );
      }

      addParticleField(group, 0xffbe0b, 0xff4500, 38, {
        xMin: -0.28,
        xMax: 0.42,
        yMin: -0.15,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 75. SKS — Emerald Jade-Serpent Sovereign
    case 'ultra_sks_emerald_jadeserpent': {
      const jadeCrystalMat = createPbrGlassMaterial(0x10b981, 0.82);
      const imperialGold = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const emeraldGlow = createBloomEmissiveMaterial(0x39ff14, 3.1);

      // Sculpted 3D translucent emerald-jade Eastern dragon head poised beside the receiver
      const jadeDragonHead = buildArticulatedCreatureHead({
        species: 'jade_dragon',
        primaryArmorHex: 0x10b981,
        secondaryTrimHex: 0xd4af37,
        eyeEmissiveHex: 0x39ff14,
        translucentJade: true,
        scale: 0.92,
      });
      jadeDragonHead.position.set(0.24, 0.01, 0);
      group.add(jadeDragonHead);

      // Full sculpted 3D translucent emerald-jade serpent body coiling around the barrel and handguard
      const serpentPts: [number, number, number][] = [];
      for (let i = 0; i <= 32; i++) {
        const t = i / 32;
        const x = -0.1 + t * 0.34;
        const a = t * Math.PI * 6;
        serpentPts.push([x, 0.008 + Math.sin(a) * 0.026, Math.cos(a) * 0.028]);
      }
      addTubeConduit(group, serpentPts, 0.011, jadeCrystalMat, 'pulse_emissive');
      addTubeConduit(group, serpentPts, 0.0045, imperialGold, 'helix_spiral');

      // Curved magazine with a vertical glowing green LED power gauge
      addAnimatedCoreChamber(group, [0.02, -0.095, 0], {
        length: 0.12,
        radius: 0.022,
        glassTintHex: 0x10b981,
        corePrimaryHex: 0x39ff14,
        coreSecondaryHex: 0xd4af37,
        ringHex: 0xd4af37,
        ringCount: 3,
        frameHex: 0xd4af37,
      });

      for (const side of [-1, 1]) {
        const whiskerPts: [number, number, number][] = [
          [0.28, 0.008, side * 0.022],
          [0.34, 0.022, side * 0.042],
          [0.22, 0.032, side * 0.048],
        ];
        addTubeConduit(group, whiskerPts, 0.0032, emeraldGlow, 'pulse_emissive', side);
      }

      addParticleField(group, 0x39ff14, 0xd4af37, 38, {
        xMin: -0.26,
        xMax: 0.4,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 76. SVD / DRAGUNOV — Chrono-Reaper Bloodmoon Eclipse
    case 'ultra_svd_bloodmoon_eclipse': {
      const crimsonGlow = createBloomEmissiveMaterial(0xff1e42, 3.2);

      // Sculpted 3D horned crimson-and-silver Oni demon mask mounted on both sides of the magwell/receiver
      for (const side of [-1, 1]) {
        const oni = buildSculptedOniMask({
          maskHex: 0x991b1b,
          hornHex: 0xe2e8f0,
          eyeHex: 0xff1e42,
          scale: 0.88,
        });
        oni.position.set(0.02, 0.008, side * 0.032);
        oni.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        group.add(oni);
      }

      // Central transparent glass receiver chamber containing a spinning red black-hole singularity core
      addAnimatedCoreChamber(group, [0.0, 0.012, 0], {
        length: 0.17,
        radius: 0.028,
        glassTintHex: 0xff1e42,
        corePrimaryHex: 0xff1e42,
        coreSecondaryHex: 0x181115,
        ringHex: 0xe2e8f0,
        ringCount: 4,
        frameHex: 0x991b1b,
      });

      // Crackling red lightning veins running along the barrel and skeleton stock
      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.28, 0.008, side * 0.024],
            [-0.06, 0.016, side * 0.03],
            [0.18, 0.014, side * 0.026],
            [0.36, 0.01, side * 0.02],
          ],
          0.0044,
          crimsonGlow,
          'electric_arc',
          side
        );
      }

      addParticleField(group, 0xff1e42, 0xf8fafc, 38, {
        xMin: -0.3,
        xMax: 0.42,
        yMin: -0.14,
        yMax: 0.15,
        zSpread: 0.09,
      });
      return true;
    }

    // 77. WINCHESTER — Celestial Phoenix Lever-Action
    case 'ultra_winchester_celestial_phoenix': {
      const goldEngraved = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const solarOrangeGlow = createBloomEmissiveMaterial(0xff6b00, 3.2);

      // Sculpted 3D golden phoenix head at the muzzle with a glowing fiery beak and crest
      const phoenixHead = buildMasterMythicCrestHead({
        archetype: 'raptor',
        primaryHex: 0xfbbf24,
        trimHex: 0x1e1b4b,
        eyeHex: 0xff6b00,
        scale: 0.94,
      });
      phoenixHead.position.set(0.28, 0.01, 0);
      group.add(phoenixHead);

      // Layered 3D golden phoenix wings sweeping back along the receiver and stock
      const phoenixWings = buildSculptedWingPair({
        primaryFeatherHex: 0xfbbf24,
        secondaryFeatherHex: 0xff6b00,
        glowTrimHex: 0xfef08a,
        featherPairs: 12,
        wingSpan: 1.04,
        sweepAngle: 0.36,
      });
      phoenixWings.position.set(0.0, 0.018, 0);
      group.add(phoenixWings);

      // Transparent under-barrel glass cylinder filled with swirling golden-orange liquid fire
      addAnimatedCoreChamber(group, [0.12, -0.018, 0], {
        length: 0.2,
        radius: 0.022,
        glassTintHex: 0xff6b00,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff4500,
        ringHex: 0xfbbf24,
        ringCount: 3,
        frameHex: 0xfbbf24,
      });

      // Ornate glowing golden lever loop
      const leverLoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.028, 0.005, 8, 18),
        goldEngraved
      );
      leverLoop.position.set(-0.05, -0.044, 0);
      leverLoop.scale.set(1.35, 0.85, 1.0);
      group.add(leverLoop);

      const leverCore = new THREE.Mesh(
        new THREE.TorusGeometry(0.024, 0.0028, 8, 18),
        solarOrangeGlow
      );
      leverCore.position.set(-0.05, -0.044, 0);
      leverCore.scale.set(1.35, 0.85, 1.0);
      leverCore.userData.__ultraRole = 'pulse_emissive';
      group.add(leverCore);

      addParticleField(group, 0xffbe0b, 0xff6b00, 38, {
        xMin: -0.28,
        xMax: 0.4,
        yMin: -0.12,
        yMax: 0.16,
        zSpread: 0.1,
      });
      return true;
    }

    // 78. WOODPECKER — Cyber-Raptor Sonic-Beak
    case 'ultra_woodpecker_cyber_raptor': {
      const pinkGlow = createBloomEmissiveMaterial(0xec4899, 3.1);
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.1);

      // Sculpted 3D robotic raptor/woodpecker head at the front muzzle with sharp metallic beak & glowing cyan eyes
      const sonicRaptor = buildMasterMythicCrestHead({
        archetype: 'raptor',
        primaryHex: 0xe2e8f0,
        trimHex: 0xec4899,
        eyeHex: 0x00f5ff,
        scale: 0.95,
      });
      sonicRaptor.position.set(0.24, 0.01, 0);
      group.add(sonicRaptor);

      // Heavy suppressor surrounded by 3 floating pink-and-cyan holographic rings
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.032 - r * 0.002, 0.0036, 10, 24),
          r % 2 === 0 ? cyanGlow : pinkGlow
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.22 + r * 0.048, 0.01, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = r;
        group.add(ring);
      }

      // Transparent central receiver window containing a glowing pink-and-cyan energy sphere
      addAnimatedCoreChamber(group, [0.0, 0.012, 0], {
        length: 0.16,
        radius: 0.028,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xec4899,
        ringHex: 0xe2e8f0,
        ringCount: 3,
        frameHex: 0xe2e8f0,
      });

      addParticleField(group, 0x00f5ff, 0xec4899, 36, {
        xMin: -0.26,
        xMax: 0.4,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 79. GATLING — Omega Behemoth Void-Minigun
    case 'ultra_gatling_omega_voidminigun': {
      const darkSteel = createPbrArmorMaterial(0x1e1b4b, {
        metalness: 0.92,
        roughness: 0.16,
        clearcoat: 0.86,
        pattern: 'machined_titanium',
      });
      const goldClampMat = createPbrArmorMaterial(0xd4af37, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const voidPurpleGlow = createBloomEmissiveMaterial(0xa855f7, 3.2);
      const magentaGlow = createBloomEmissiveMaterial(0xe879f9, 3.0);

      // Large transparent spherical receiver housing a crackling purple void-storm lightning singularity
      addAnimatedCoreChamber(group, [-0.02, 0.008, 0], {
        length: 0.18,
        radius: 0.032,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0xa855f7,
        coreSecondaryHex: 0xe879f9,
        ringHex: 0xd4af37,
        ringCount: 4,
        frameHex: 0xd4af37,
      });

      // 6 individually modelled heavy steel barrels bound by golden clamps inside a rotating cluster
      const rotaryCluster = new THREE.Group();
      rotaryCluster.position.set(0.22, 0.004, 0);
      rotaryCluster.userData.__ultraRole = 'turbine_spin';
      rotaryCluster.userData.__spinSpeed = 6.5;

      for (let b = 0; b < 6; b++) {
        const ang = (b / 6) * Math.PI * 2;
        const barrelTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0065, 0.0065, 0.28, 10),
          darkSteel
        );
        barrelTube.rotation.z = Math.PI / 2;
        barrelTube.position.set(0, Math.sin(ang) * 0.022, Math.cos(ang) * 0.022);
        rotaryCluster.add(barrelTube);
      }
      for (const clampX of [-0.08, 0.02, 0.11]) {
        const clampDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 0.012, 18),
          goldClampMat
        );
        clampDisc.rotation.z = Math.PI / 2;
        clampDisc.position.x = clampX;
        rotaryCluster.add(clampDisc);
      }
      group.add(rotaryCluster);

      // 2 floating purple rune rings around the 6-barrel cluster
      for (let r = 0; r < 2; r++) {
        const runeRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.038, 0.004, 10, 28),
          r === 0 ? voidPurpleGlow : magentaGlow
        );
        runeRing.rotation.y = Math.PI / 2;
        runeRing.position.set(0.18 + r * 0.09, 0.004, 0);
        runeRing.userData.__ultraRole = 'sonic_ring';
        runeRing.userData.__baseX = runeRing.position.x;
        runeRing.userData.__ringIndex = r;
        group.add(runeRing);
      }

      // Flexible ammunition feed belt with glowing purple energy rounds feeding from the side drum box
      for (let a = 0; a < 7; a++) {
        const round = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0045, 0.026, 8),
          a % 2 === 0 ? voidPurpleGlow : goldClampMat
        );
        round.position.set(-0.04 + a * 0.01, -0.02 - a * 0.012, 0.036);
        round.rotation.x = 0.35;
        if (a % 2 === 0) round.userData.__ultraRole = 'pulse_emissive';
        group.add(round);
      }

      addParticleField(group, 0xa855f7, 0xfbbf24, 42, {
        xMin: -0.26,
        xMax: 0.42,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.11,
      });
      return true;
    }

    // 80. KORD — Leviathan Kraken Heavy Machine Gun
    case 'ultra_kord_leviathan_kraken': {
      // Sculpted 3D robotic sea-dragon/Leviathan head at the front muzzle with glowing aqua eyes
      const leviathanHead = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0x06283d,
        secondaryTrimHex: 0xb45309,
        eyeEmissiveHex: 0x00ffcc,
        scale: 0.96,
      });
      leviathanHead.position.set(0.28, 0.01, 0);
      group.add(leviathanHead);

      // Multiple sculpted 3D bioluminescent teal Kraken tentacles coiling around the barrel & receiver
      buildMasterKrakenTentacles(group, {
        fleshHex: 0x0d9488,
        suckerGlowHex: 0x00ffcc,
      });

      // Transparent side-mounted box magazine housing a rotating teal whirlpool hydro-core
      addAnimatedCoreChamber(group, [0.02, -0.085, 0], {
        length: 0.14,
        radius: 0.026,
        glassTintHex: 0x00ffcc,
        corePrimaryHex: 0x00ffcc,
        coreSecondaryHex: 0x0ea5e9,
        ringHex: 0xb45309,
        ringCount: 4,
        frameHex: 0xb45309,
      });

      addParticleField(group, 0x00ffcc, 0x0ea5e9, 40, {
        xMin: -0.28,
        xMax: 0.42,
        yMin: -0.15,
        yMax: 0.15,
        zSpread: 0.11,
      });
      return true;
    }

    // 81. M249 — Solar Hypernova Valkyrie LMG
    case 'ultra_m249_solar_valkyrie': {
      const goldMat = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const solarGlow = createBloomEmissiveMaterial(0xff6b00, 3.2);

      // Large sculpted 3D golden feathered Valkyrie wings framing both sides of the receiver
      const valkyrieWings = buildSculptedWingPair({
        primaryFeatherHex: 0xfbbf24,
        secondaryFeatherHex: 0xf8fafc,
        glowTrimHex: 0xff6b00,
        featherPairs: 13,
        wingSpan: 1.12,
        sweepAngle: 0.36,
      });
      valkyrieWings.position.set(0.0, 0.02, 0);
      group.add(valkyrieWings);

      // Circular transparent receiver window containing a blazing golden sun with orbiting planetary rings
      buildPlanetaryOrreryChamber(group, [0.0, 0.012, 0], {
        length: 0.18,
        radius: 0.032,
        starHex: 0xffbe0b,
        planetHexes: [0xff6b00, 0x00f5ff, 0xfef08a],
        ringHex: 0xfbbf24,
      });

      // Heavy box magazine with a transparent window showing glowing golden solar-charged ammunition belts
      addAnimatedCoreChamber(group, [0.02, -0.095, 0], {
        length: 0.14,
        radius: 0.026,
        glassTintHex: 0xff6b00,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff6b00,
        ringHex: 0xfbbf24,
        ringCount: 3,
        frameHex: 0xfbbf24,
      });

      for (let b = 0; b < 6; b++) {
        const beltRound = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0045, 0.0045, 0.026, 8),
          b % 2 === 0 ? solarGlow : goldMat
        );
        beltRound.position.set(-0.01 + b * 0.01, -0.025 - b * 0.01, 0.034);
        if (b % 2 === 0) beltRound.userData.__ultraRole = 'pulse_emissive';
        group.add(beltRound);
      }

      addParticleField(group, 0xffbe0b, 0xff6b00, 40, {
        xMin: -0.28,
        xMax: 0.42,
        yMin: -0.15,
        yMax: 0.16,
        zSpread: 0.11,
      });
      return true;
    }

    default:
      return false;
  }
}
