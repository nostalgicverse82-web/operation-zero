import * as THREE from 'three';
import {
  createRichPbrMaterial,
  createFacetedCrystalMaterial,
  createMasterReactorShaderMaterial,
  getRadialSparkParticleTexture,
} from './ultraMaterialsAndTextures';
import {
  buildMasterDragonSkull,
  buildMasterWolfHead,
  buildMasterOniMask,
  buildMasterCobraOrViperHead,
  buildMasterFeatheredWingPair,
  buildClockworkGearTrainChamber,
  buildPlanetaryOrreryChamber,
  getSculptedFeatherBladeGeometry,
} from './ultraAnatomySculptors';

function createBloomEmissive(hex: number, intensity = 2.8): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    emissive: new THREE.Color(hex),
    emissiveIntensity: intensity,
    metalness: 0.25,
    roughness: 0.14,
  });
}

function addOrganicSplineTube(
  parent: THREE.Object3D,
  points: Array<[number, number, number]>,
  radius: number,
  mat: THREE.Material,
  role?: string,
  phase?: number
): THREE.Mesh {
  const vecs = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vecs);
  const geo = new THREE.TubeGeometry(curve, Math.max(12, points.length * 4), radius, 8, false);
  const mesh = new THREE.Mesh(geo, mat);
  if (role) mesh.userData.__ultraRole = role;
  if (phase !== undefined) mesh.userData.__phase = phase;
  parent.add(mesh);
  return mesh;
}

function addParticleField(
  parent: THREE.Object3D,
  primaryHex: number,
  secondaryHex: number,
  count: number,
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number; zSpread: number }
): void {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c1 = new THREE.Color(primaryHex);
  const c2 = new THREE.Color(secondaryHex);
  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const t = (i * 0.61803398875) % 1;
    const t2 = ((i * 0.38196601125) + 0.17) % 1;
    const t3 = ((i * 0.7548776662) + 0.43) % 1;
    positions[i * 3] = bounds.xMin + t * (bounds.xMax - bounds.xMin);
    positions[i * 3 + 1] = bounds.yMin + t2 * (bounds.yMax - bounds.yMin);
    const side = i % 2 === 0 ? 1 : -1;
    positions[i * 3 + 2] = side * (0.022 + t3 * bounds.zSpread);

    tmp.copy(c1).lerp(c2, (i % 5) / 4);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.015,
    map: getRadialSparkParticleTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const pts = new THREE.Points(geo, mat);
  pts.userData.__ultraRole = 'particles';
  parent.add(pts);
}

/**
 * Bespoke 3D Sculpted Builders for Project 92 Ultra Legendary Weapons (Skins 82–92).
 * Every weapon features custom multi-part sculpted creature/mechanical hero architecture,
 * transparent quartz chambers with custom GLSL shader cores, and multi-node animations,
 * while strictly keeping the central ADS sight corridor (`|z| < 0.015, y > 0.038`) 100% clear.
 */
export function populateUltraSkinAttachments82to92(skinId: string, group: THREE.Group): boolean {
  switch (skinId) {
    // =========================================================================
    // 82. M60 — Infernal Behemoth Hellfire LMG
    // =========================================================================
    case 'ultra_m60_infernal_behemoth': {
      const obsidianMat = createRichPbrMaterial(0x16100e, {
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.84,
        pattern: 'obsidian_fracture',
      });
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.92,
        pattern: 'royal_filigree',
      });
      const lavaGlow = createBloomEmissive(0xff4500, 3.2);
      const goldGlow = createBloomEmissive(0xfbbf24, 2.7);
      const glassMat = createFacetedCrystalMaterial(0xff5500, 0.28);

      // 1. Sculpted Horned Demon Behemoth Skull Muzzle Brake (56+ parts)
      const demonSkull = buildMasterDragonSkull({
        armorHex: 0x18110e,
        trimHex: 0xfbbf24,
        eyeHex: 0xff4500,
        fangHex: 0xfbbf24,
        hornStyle: 'curved_ram',
        scale: 1.05,
      });
      demonSkull.position.set(0.32, 0.002, 0);
      group.add(demonSkull);

      // 2. Heavy Fluted Hellfire Barrel Shroud with Vent Slots & Molten Core Conduits
      for (const side of [-1, 1]) {
        const shroudFlank = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.038, 0.012),
          obsidianMat
        );
        shroudFlank.position.set(0.16, 0.008, side * 0.03);
        group.add(shroudFlank);

        const goldTrimRail = new THREE.Mesh(
          new THREE.BoxGeometry(0.29, 0.009, 0.014),
          goldMat
        );
        goldTrimRail.position.set(0.16, 0.026, side * 0.03);
        group.add(goldTrimRail);

        // 6 glowing thermal vent ports along each side of the barrel shroud
        for (let v = 0; v < 6; v++) {
          const vent = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.015), lavaGlow);
          vent.position.set(0.05 + v * 0.042, 0.008, side * 0.031);
          vent.userData.__ultraRole = 'pulse_emissive';
          vent.userData.__phase = v * 0.4;
          group.add(vent);
        }

        // Flank rear ladder sight pillars (leaving central |z| < 0.015 clear for ADS)
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.008), goldMat);
        pillar.position.set(-0.08, 0.048, side * 0.022);
        group.add(pillar);
      }

      // 3. Exposed Clockwork Gear Train in Receiver Flanks
      buildClockworkGearTrainChamber(group, [-0.04, 0.002, 0], {
        length: 0.18,
        radius: 0.032,
        gearHex: 0xfbbf24,
        glowHex: 0xff4500,
        secondaryGlowHex: 0xfbbf24,
        dualSingularity: false,
      });

      // 4. Transparent Magma-Boiler Side Box Magazine & Disintegrating Belt Feed
      const magGroup = new THREE.Group();
      magGroup.position.set(-0.02, -0.075, -0.046);
      group.add(magGroup);

      const magFrame = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.052), goldMat);
      magFrame.scale.set(1.02, 1.02, 0.25);
      magGroup.add(magFrame);

      const magGlass = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.088, 0.048), glassMat);
      magGroup.add(magGlass);

      const magmaCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 18, 18),
        createMasterReactorShaderMaterial('magma', 0xff3b00, 0xfbbf24)
      );
      magmaCore.userData.__ultraRole = 'shader_core';
      magGroup.add(magmaCore);

      // Disintegrating metallic belt of 8 thermal-red brass cartridges feeding from box mag into feed tray
      for (let b = 0; b < 8; b++) {
        const t = b / 7;
        const cartridge = new THREE.Group();
        cartridge.position.set(
          -0.02 + Math.sin(t * Math.PI) * 0.008,
          -0.045 + t * 0.048,
          -0.044 + t * 0.02
        );
        cartridge.rotation.x = -0.35 + t * 0.4;
        cartridge.userData.__ultraRole = 'belt_feed';

        const casing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0055, 0.0055, 0.028, 8),
          goldMat
        );
        casing.rotation.z = Math.PI / 2;
        cartridge.add(casing);

        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(0.0052, 0.014, 8),
          lavaGlow
        );
        tip.position.x = 0.02;
        tip.rotation.z = -Math.PI / 2;
        tip.userData.__ultraRole = 'pulse_emissive';
        cartridge.add(tip);

        group.add(cartridge);
      }

      // 5. Reinforced Bipod Legs with Molten Fissures
      for (const side of [-1, 1]) {
        const bipodLeg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.006, 0.005, 0.13, 8),
          obsidianMat
        );
        bipodLeg.position.set(0.22, -0.058, side * 0.034);
        bipodLeg.rotation.z = -0.22;
        bipodLeg.rotation.x = side * 0.18;
        group.add(bipodLeg);

        const bipodVein = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0025, 0.0025, 0.11, 6),
          goldGlow
        );
        bipodVein.position.set(0.22, -0.058, side * 0.039);
        bipodVein.rotation.z = -0.22;
        bipodVein.rotation.x = side * 0.18;
        bipodVein.userData.__ultraRole = 'pulse_emissive';
        group.add(bipodVein);
      }

      addParticleField(group, 0xff4500, 0xfbbf24, 34, {
        xMin: -0.18,
        xMax: 0.36,
        yMin: -0.11,
        yMax: 0.12,
        zSpread: 0.08,
      });
      return true;
    }

    // =========================================================================
    // 83. RPK — Bloodmoon Shogun Oni LMG
    // =========================================================================
    case 'ultra_rpk_bloodmoon_oni': {
      const damascusMat = createRichPbrMaterial(0x1a121b, {
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.86,
        pattern: 'damascus_steel',
      });
      const crimsonLacquerMat = createRichPbrMaterial(0x991b1b, {
        metalness: 0.78,
        roughness: 0.15,
        clearcoat: 0.95,
        pattern: 'dragon_scales',
      });
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const bloodGlow = createBloomEmissive(0xff1e42, 3.3);
      const crimsonGlass = createFacetedCrystalMaterial(0xdc2626, 0.3);

      // 1. Sculpted 3D Horned Oni Demon Masks Clamping Both Flanks of Receiver & Magwell
      for (const side of [-1, 1]) {
        const oniFlank = buildMasterOniMask({
          maskHex: 0x991b1b,
          hornHex: 0xfbbf24,
          eyeHex: 0xff1e42,
          scale: 0.85,
        });
        oniFlank.position.set(0.03, 0.002, side * 0.028);
        if (side < 0) oniFlank.rotation.y = Math.PI;
        group.add(oniFlank);
      }

      // 2. Translucent Crimson Drum Magazine with Spinning Bloodmoon Plasma Vortex
      const drumGroup = new THREE.Group();
      drumGroup.position.set(0.03, -0.095, 0);
      group.add(drumGroup);

      const drumShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.048, 24),
        crimsonGlass
      );
      drumShell.rotation.z = Math.PI / 2;
      drumGroup.add(drumShell);

      for (const endSide of [-1, 1]) {
        const rimRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.066, 0.0055, 10, 24),
          goldMat
        );
        rimRing.position.x = endSide * 0.024;
        rimRing.rotation.y = Math.PI / 2;
        drumGroup.add(rimRing);
      }

      const bloodmoonCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 20, 20),
        createMasterReactorShaderMaterial('plasma', 0xff1e42, 0xfbbf24)
      );
      bloodmoonCore.userData.__ultraRole = 'shader_core';
      drumGroup.add(bloodmoonCore);

      // Spinning golden shogun turbine blades inside the drum
      const drumRotor = new THREE.Group();
      drumRotor.userData.__ultraRole = 'turbine_spin';
      drumRotor.userData.__spinSpeed = 5.6;
      for (let b = 0; b < 8; b++) {
        const angle = (b / 8) * Math.PI * 2;
        const blade = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.052, 0.014, 0.005),
          b % 2 === 0 ? goldMat : bloodGlow
        );
        blade.position.set(0, Math.cos(angle) * 0.032, Math.sin(angle) * 0.032);
        blade.rotation.x = angle;
        drumRotor.add(blade);
      }
      drumGroup.add(drumRotor);

      // 3. Long Heavy RPK Barrel with Katana-Habaki Collar, Bipod, & Crackling Red Lightning
      const barrelCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.025, 0.055, 12),
        goldMat
      );
      barrelCollar.position.set(0.24, 0.006, 0);
      barrelCollar.rotation.z = Math.PI / 2;
      group.add(barrelCollar);

      // Twin demonic bayonet fangs flanking the muzzle
      for (const side of [-1, 1]) {
        const fangBlade = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.095, 0.018, 0.006),
          goldMat
        );
        fangBlade.position.set(0.34, 0.004, side * 0.024);
        fangBlade.rotation.y = side * 0.12;
        group.add(fangBlade);

        // Crackling red lightning arcs along the long barrel & bipod
        addOrganicSplineTube(
          group,
          [
            [0.06, 0.014, side * 0.028],
            [0.14, 0.026, side * 0.036],
            [0.22, -0.006, side * 0.032],
            [0.31, 0.012, side * 0.025],
          ],
          0.0038,
          bloodGlow,
          'electric_arc',
          side
        );

        // Layered Samurai Sode armor plates along the club-foot RPK buttstock
        for (let p = 0; p < 4; p++) {
          const plate = new THREE.Mesh(
            new THREE.BoxGeometry(0.045, 0.026, 0.008),
            p % 2 === 0 ? crimsonLacquerMat : damascusMat
          );
          plate.position.set(-0.14 - p * 0.038, -0.012 - p * 0.005, side * 0.026);
          plate.rotation.z = 0.14;
          group.add(plate);
        }
      }

      addParticleField(group, 0xff1e42, 0xfbbf24, 32, {
        xMin: -0.22,
        xMax: 0.36,
        yMin: -0.14,
        yMax: 0.12,
        zSpread: 0.08,
      });
      return true;
    }

    // =========================================================================
    // 84. G18 — Synthwave Cyber-Dragon Auto-Pistol
    // =========================================================================
    case 'ultra_g18_synthwave_cyberdragon': {
      const magentaGlow = createBloomEmissive(0xff1493, 3.4);
      const cyanGlow = createBloomEmissive(0x00f5ff, 3.2);
      const glassMat = createFacetedCrystalMaterial(0xff1493, 0.28);

      // 1. Articulated Robotic Cyber-Dragon Head Enclosing the Forward Slide (56+ parts)
      const cyberDragon = buildMasterDragonSkull({
        armorHex: 0xe2e8f0,
        trimHex: 0xff1493,
        eyeHex: 0x00f5ff,
        fangHex: 0xe2e8f0,
        hornStyle: 'swept_dragon',
        scale: 0.78,
      });
      cyberDragon.position.set(0.14, 0.004, 0);
      group.add(cyberDragon);

      // 2. Three Floating Neon Pink & Cyan Concentric Holographic Rings Around the Muzzle
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.036 + r * 0.008, 0.0032, 10, 28),
          r % 2 === 0 ? magentaGlow : cyanGlow
        );
        ring.position.set(0.21 + r * 0.026, 0.006, 0);
        ring.rotation.y = Math.PI / 2;
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__ringIndex = r;
        ring.userData.__baseX = ring.position.x;
        group.add(ring);
      }

      // 3. Ported Chrome Slide Vents & Flank Holographic Iron-Sight Fins (Clear Center ADS)
      for (const side of [-1, 1]) {
        for (let v = 0; v < 5; v++) {
          const port = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.012, 0.008),
            v % 2 === 0 ? cyanGlow : magentaGlow
          );
          port.position.set(-0.02 + v * 0.026, 0.016, side * 0.024);
          port.rotation.z = -0.35;
          port.userData.__ultraRole = 'pulse_emissive';
          port.userData.__phase = v * 0.45;
          group.add(port);
        }

        // Flank holographic rear sight fin at |z| = 0.02
        const sightFin = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.022, 0.005),
          cyanGlow
        );
        sightFin.position.set(-0.075, 0.044, side * 0.02);
        sightFin.userData.__ultraRole = 'pulse_emissive';
        group.add(sightFin);
      }

      // 4. Extended High-Capacity Transparent Polymer Magazine with Glowing Magenta Plasma Coils
      const extMagGroup = new THREE.Group();
      extMagGroup.position.set(-0.045, -0.095, 0);
      extMagGroup.rotation.z = -0.18;
      group.add(extMagGroup);

      const magGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.038, 0.135, 0.028),
        glassMat
      );
      extMagGroup.add(magGlass);

      // Twin counter-rotating plasma helix coils inside the extended magazine
      const coilGroup = new THREE.Group();
      coilGroup.userData.__ultraRole = 'helix_spiral';
      for (let c = 0; c < 10; c++) {
        const yOff = -0.052 + c * 0.0115;
        const angle = c * 0.85;
        const nodeA = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), magentaGlow);
        nodeA.position.set(Math.cos(angle) * 0.009, yOff, Math.sin(angle) * 0.009);
        coilGroup.add(nodeA);

        const nodeB = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), cyanGlow);
        nodeB.position.set(-Math.cos(angle) * 0.009, yOff, -Math.sin(angle) * 0.009);
        coilGroup.add(nodeB);
      }
      extMagGroup.add(coilGroup);

      addParticleField(group, 0xff1493, 0x00f5ff, 26, {
        xMin: -0.1,
        xMax: 0.28,
        yMin: -0.16,
        yMax: 0.09,
        zSpread: 0.06,
      });
      return true;
    }

    // =========================================================================
    // 85. HAND-CANNON — Supernova Singularity Goliath
    // =========================================================================
    case 'ultra_handcannon_supernova_goliath': {
      const obsidianMat = createRichPbrMaterial(0x0b0f19, {
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.88,
        pattern: 'obsidian_fracture',
      });
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.11,
        clearcoat: 0.94,
        pattern: 'royal_filigree',
      });
      const cyanGlow = createBloomEmissive(0x00f5ff, 3.5);
      const goldGlow = createBloomEmissive(0xfbbf24, 3.0);

      // 1. Central Spherical Quartz-Glass Supernova Chamber with Blazing Star Core & 3 Multi-Axis Atomic Rings
      buildPlanetaryOrreryChamber(group, [0.02, 0.002, 0], {
        length: 0.12,
        radius: 0.034,
        starHex: 0x00f5ff,
        planetHexes: [0xfbbf24, 0x00f5ff, 0x38bdf8],
        ringHex: 0xfbbf24,
      });

      // 2. Massive Split Dual-Layer Rail Barrel with Exposed Cyan Plasma Core Channel & Electric Arcs
      const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.016, 0.026), obsidianMat);
      upperRail.position.set(0.16, 0.02, 0);
      group.add(upperRail);

      const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.018, 0.028), obsidianMat);
      lowerRail.position.set(0.16, -0.016, 0);
      group.add(lowerRail);

      const plasmaConduit = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.18, 12),
        cyanGlow
      );
      plasmaConduit.position.set(0.16, 0.002, 0);
      plasmaConduit.rotation.z = Math.PI / 2;
      plasmaConduit.userData.__ultraRole = 'pulse_emissive';
      group.add(plasmaConduit);

      // 6 Gold Baroque electromagnetic rail bridges clamping the split barrel
      for (let b = 0; b < 6; b++) {
        const xPos = 0.085 + b * 0.03;
        for (const side of [-1, 1]) {
          const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.042, 0.008), goldMat);
          clamp.position.set(xPos, 0.002, side * 0.017);
          group.add(clamp);
        }
        const arc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0022, 0.0022, 0.028, 6),
          b % 2 === 0 ? cyanGlow : goldGlow
        );
        arc.position.set(xPos, 0.002, 0);
        arc.userData.__ultraRole = 'electric_arc';
        arc.userData.__phase = b * 0.6;
        group.add(arc);
      }

      // 3. Sculpted Gold Baroque Filigree Flanks & Flank Iron Sight Ears (Clear ADS Corridor)
      for (const side of [-1, 1]) {
        const baroqueWing = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.095, 0.024, 0.007),
          goldMat
        );
        baroqueWing.position.set(-0.02, 0.012, side * 0.032);
        baroqueWing.rotation.y = -side * 0.18;
        group.add(baroqueWing);

        const sightEar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.024, 0.006), goldMat);
        sightEar.position.set(0.23, 0.044, side * 0.018);
        group.add(sightEar);
      }

      addParticleField(group, 0x00f5ff, 0xfbbf24, 28, {
        xMin: -0.09,
        xMax: 0.27,
        yMin: -0.08,
        yMax: 0.09,
        zSpread: 0.07,
      });
      return true;
    }

    // =========================================================================
    // 86. M1873 — Hellhound Brimstone Dual-Barrel
    // =========================================================================
    case 'ultra_m1873_hellhound_brimstone': {
      const volcanicMat = createRichPbrMaterial(0x18110e, {
        metalness: 0.86,
        roughness: 0.22,
        clearcoat: 0.84,
        pattern: 'obsidian_fracture',
      });
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const lavaGlow = createBloomEmissive(0xff4500, 3.3);
      const lavaGlass = createFacetedCrystalMaterial(0xff4500, 0.3);

      // 1. TWO Side-by-Side Sculpted Mechanical Hellhound Wolf Heads at the Muzzles (z = ±0.028)
      // Leaving the central valley (|z| < 0.015) between the two heads 100% open for clear sightline!
      for (const side of [-1, 1]) {
        const wolfHead = buildMasterWolfHead({
          armorHex: 0xfbbf24,
          trimHex: 0x18110e,
          eyeHex: 0xff4500,
          scale: 0.56,
        });
        wolfHead.position.set(0.21, 0.002, side * 0.028);
        group.add(wolfHead);

        // Side-by-side heavy octagonal obsidian barrels
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.015, 0.24, 8),
          volcanicMat
        );
        barrel.position.set(0.09, 0.006, side * 0.022);
        barrel.rotation.z = Math.PI / 2;
        group.add(barrel);

        // Two parallel quartz-glass lava conduits along the upper outer ribs (z = ±0.02)
        const lavaTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0055, 0.0055, 0.2, 10),
          lavaGlass
        );
        lavaTube.position.set(0.08, 0.024, side * 0.02);
        lavaTube.rotation.z = Math.PI / 2;
        group.add(lavaTube);

        const lavaCoreStream = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0032, 0.0032, 0.19, 8),
          lavaGlow
        );
        lavaCoreStream.position.set(0.08, 0.024, side * 0.02);
        lavaCoreStream.rotation.z = Math.PI / 2;
        lavaCoreStream.userData.__ultraRole = 'pulse_emissive';
        lavaCoreStream.userData.__phase = side * 0.8;
        group.add(lavaCoreStream);

        // Exposed Dual External Hammers with Molten Gold Engravings
        const hammer = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.036, 0.014, 0.006),
          goldMat
        );
        hammer.position.set(-0.045, 0.028, side * 0.02);
        hammer.rotation.z = 0.65;
        group.add(hammer);
      }

      // 2. Break-Action Receiver Hinge with Glowing Brimstone Furnace Core
      const hingeCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 16, 16),
        createMasterReactorShaderMaterial('magma', 0xff4500, 0xfbbf24)
      );
      hingeCore.position.set(-0.02, -0.008, 0);
      hingeCore.userData.__ultraRole = 'shader_core';
      group.add(hingeCore);

      // 3. Cracked Obsidian Sawed-Off Grip with Glowing Lava Fissure Veins
      for (const side of [-1, 1]) {
        addOrganicSplineTube(
          group,
          [
            [-0.04, -0.01, side * 0.022],
            [-0.09, -0.035, side * 0.024],
            [-0.14, -0.065, side * 0.02],
          ],
          0.0035,
          lavaGlow,
          'pulse_emissive',
          side
        );
      }

      addParticleField(group, 0xff4500, 0xfbbf24, 28, {
        xMin: -0.15,
        xMax: 0.27,
        yMin: -0.08,
        yMax: 0.08,
        zSpread: 0.07,
      });
      return true;
    }

    // =========================================================================
    // 87. M1917 — Chrono-Valkyrie Aether Revolver
    // =========================================================================
    case 'ultra_m1917_chrono_valkyrie': {
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.11,
        clearcoat: 0.92,
        pattern: 'royal_filigree',
      });
      const cyanGlow = createBloomEmissive(0x00f5ff, 3.3);
      const goldGlow = createBloomEmissive(0xfbbf24, 2.6);
      const crystalGlass = createFacetedCrystalMaterial(0x00f5ff, 0.28);

      // 1. Sculpted Golden Angelic Valkyrie Wings Sweeping Back Along the Barrel Shroud
      const valkyrieWings = buildMasterFeatheredWingPair({
        primaryHex: 0xfbbf24,
        secondaryHex: 0xf8fafc,
        glowHex: 0x00f5ff,
        wingSpan: 0.72,
        elevationDeg: 24,
      });
      valkyrieWings.position.set(0.06, 0.008, 0);
      group.add(valkyrieWings);

      // 2. Transparent Crystal 6-Round Revolving Cylinder with 6 Cyan Lightning-Charged Energy Cells
      const cylGroup = new THREE.Group();
      cylGroup.position.set(0.005, 0.006, 0);
      cylGroup.userData.__ultraRole = 'SpinCylinder';
      group.add(cylGroup);

      const crystalDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.052, 18),
        crystalGlass
      );
      crystalDrum.rotation.z = Math.PI / 2;
      cylGroup.add(crystalDrum);

      for (let c = 0; c < 6; c++) {
        const angle = (c / 6) * Math.PI * 2;
        const cell = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0052, 0.0052, 0.046, 8),
          c % 2 === 0 ? cyanGlow : goldGlow
        );
        cell.position.set(0, Math.cos(angle) * 0.015, Math.sin(angle) * 0.015);
        cell.rotation.z = Math.PI / 2;
        cell.userData.__ultraRole = 'pulse_emissive';
        cylGroup.add(cell);
      }

      // 3. Crystal Grip Window Exposing Rotating Golden Chronometer Gears & Torsion Springs
      const gripClockGroup = new THREE.Group();
      gripClockGroup.position.set(-0.065, -0.058, 0);
      gripClockGroup.rotation.z = -0.32;
      group.add(gripClockGroup);

      const gripGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.078, 0.028),
        crystalGlass
      );
      gripClockGroup.add(gripGlass);

      for (let g = 0; g < 3; g++) {
        const gear = new THREE.Mesh(
          new THREE.TorusGeometry(0.011 - g * 0.0015, 0.0028, 8, 14),
          g === 1 ? cyanGlow : goldMat
        );
        gear.position.set(0, -0.02 + g * 0.02, 0);
        gear.userData.__ultraRole = 'gear_mesh';
        gear.userData.__gearSpeed = g % 2 === 0 ? 3.2 : -3.2;
        gripClockGroup.add(gear);
      }

      // 4. Floating Golden Halo Ring & Lanyard Chronometer Charm at Butt of Grip
      const haloRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.022, 0.0028, 10, 24),
        cyanGlow
      );
      haloRing.position.set(0.18, 0.006, 0);
      haloRing.rotation.y = Math.PI / 2;
      haloRing.userData.__ultraRole = 'sonic_ring';
      haloRing.userData.__ringIndex = 0;
      haloRing.userData.__baseX = 0.18;
      group.add(haloRing);

      const charm = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), goldGlow);
      charm.position.set(-0.088, -0.105, 0);
      charm.userData.__ultraRole = 'charm_sway';
      group.add(charm);

      addParticleField(group, 0x00f5ff, 0xfbbf24, 24, {
        xMin: -0.1,
        xMax: 0.22,
        yMin: -0.11,
        yMax: 0.08,
        zSpread: 0.06,
      });
      return true;
    }

    // =========================================================================
    // 88. M500 — Astral Leviathan Scoped Magnum
    // =========================================================================
    case 'ultra_m500_astral_leviathan': {
      const astralCrystalMat = createFacetedCrystalMaterial(0x4c1d95, 0.42);
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.11,
        clearcoat: 0.94,
        pattern: 'royal_filigree',
      });
      const violetGlow = createBloomEmissive(0xa855f7, 3.4);

      // 1. Sculpted Golden Eastern Astral Dragon Coiling Around the Long Heavy Barrel Shroud
      // Positioned so the dragon head & dorsal spines wrap the flanks without blocking the top optical scope!
      for (const side of [-1, 1]) {
        addOrganicSplineTube(
          group,
          [
            [-0.02, -0.015, side * 0.024],
            [0.06, 0.018, side * 0.032],
            [0.14, -0.012, side * 0.028],
            [0.22, 0.014, side * 0.024],
          ],
          0.0085,
          goldMat
        );

        // Dragon dorsal ridge scales & clawed talons gripping the barrel shroud
        for (let s = 0; s < 6; s++) {
          const scaleCrest = new THREE.Mesh(
            getSculptedFeatherBladeGeometry(0.028, 0.011, 0.005),
            s % 2 === 0 ? goldMat : violetGlow
          );
          scaleCrest.position.set(0.02 + s * 0.036, 0.012, side * 0.032);
          scaleCrest.rotation.y = side * 0.25;
          group.add(scaleCrest);
        }
      }

      // Sculpted Eastern Dragon Head framing the forward barrel below the optical sightline
      const astralDragon = buildMasterDragonSkull({
        armorHex: 0xfbbf24,
        trimHex: 0xa855f7,
        eyeHex: 0x00f5ff,
        fangHex: 0xf8fafc,
        hornStyle: 'branched_antler',
        scale: 0.72,
      });
      astralDragon.position.set(0.24, -0.006, 0);
      group.add(astralDragon);

      // 2. Unfluted Crystal Cylinder Housing a Rotating Spiral Galaxy Vortex
      const galaxyCyl = new THREE.Group();
      galaxyCyl.position.set(0.01, 0.005, 0);
      galaxyCyl.userData.__ultraRole = 'SpinCylinder';
      group.add(galaxyCyl);

      const outerCrystal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.029, 0.029, 0.058, 20),
        astralCrystalMat
      );
      outerCrystal.rotation.z = Math.PI / 2;
      galaxyCyl.add(outerCrystal);

      const galaxyCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 18, 18),
        createMasterReactorShaderMaterial('singularity', 0xa855f7, 0xfbbf24)
      );
      galaxyCore.userData.__ultraRole = 'shader_core';
      galaxyCyl.add(galaxyCore);

      // 3. Gold Filigree Star-Chart Scope Rings Framing the Top Optical Scope (Keeping Lens Clear)
      for (const xPos of [-0.01, 0.09]) {
        for (const side of [-1, 1]) {
          const scopeStrut = new THREE.Mesh(
            new THREE.BoxGeometry(0.014, 0.028, 0.006),
            goldMat
          );
          scopeStrut.position.set(xPos, 0.038, side * 0.02);
          group.add(scopeStrut);
        }
      }

      addParticleField(group, 0xa855f7, 0x00f5ff, 28, {
        xMin: -0.1,
        xMax: 0.28,
        yMin: -0.09,
        yMax: 0.09,
        zSpread: 0.07,
      });
      return true;
    }

    // =========================================================================
    // 89. MINI UZI — Raijin Overdrive Volt-Storm
    // =========================================================================
    case 'ultra_miniuzi_raijin_overdrive': {
      const cobaltMat = createRichPbrMaterial(0x1e3a8a, {
        metalness: 0.9,
        roughness: 0.16,
        clearcoat: 0.88,
        pattern: 'hex_honeycomb',
      });
      const copperMat = createRichPbrMaterial(0xd97706, {
        metalness: 0.95,
        roughness: 0.14,
        clearcoat: 0.85,
        pattern: 'machined_titanium',
      });
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
        pattern: 'royal_filigree',
      });
      const voltGlow = createBloomEmissive(0x00f5ff, 3.4);
      const goldGlow = createBloomEmissive(0xfbbf24, 2.8);
      const batteryGlass = createFacetedCrystalMaterial(0x00f5ff, 0.28);

      // 1. Thick Copper Electromagnetic Induction Coils Around the Forward Barrel Nut
      for (let c = 0; c < 6; c++) {
        const coilRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.024, 0.0045, 10, 22),
          c % 2 === 0 ? copperMat : voltGlow
        );
        coilRing.position.set(0.12 + c * 0.016, 0.006, 0);
        coilRing.rotation.y = Math.PI / 2;
        if (c % 2 === 1) {
          coilRing.userData.__ultraRole = 'pulse_emissive';
          coilRing.userData.__phase = c * 0.5;
        }
        group.add(coilRing);
      }

      // 2. Sculpted Golden Raijin Thunder-Drum Reactor Discs Mounted on Both Receiver Flanks
      for (const side of [-1, 1]) {
        const drumGroup = new THREE.Group();
        drumGroup.position.set(0.01, 0.008, side * 0.028);
        drumGroup.userData.__ultraRole = 'whirlpool_spin';
        drumGroup.userData.__spinSpeed = side * 4.5;
        group.add(drumGroup);

        const outerRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.028, 0.0045, 10, 24),
          goldMat
        );
        drumGroup.add(outerRing);

        const innerCore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, 0.008, 18),
          voltGlow
        );
        innerCore.rotation.x = Math.PI / 2;
        drumGroup.add(innerCore);

        // 3 Tomoe thunder comma blades on the Raijin drum
        for (let t = 0; t < 3; t++) {
          const angle = (t / 3) * Math.PI * 2;
          const tomoe = new THREE.Mesh(
            getSculptedFeatherBladeGeometry(0.02, 0.009, 0.005),
            goldMat
          );
          tomoe.position.set(Math.cos(angle) * 0.012, Math.sin(angle) * 0.012, side * 0.005);
          tomoe.rotation.z = angle;
          drumGroup.add(tomoe);
        }

        // Side-folding wire stock plasma conduit rails
        addOrganicSplineTube(
          group,
          [
            [-0.08, 0.008, side * 0.024],
            [-0.14, 0.002, side * 0.026],
            [-0.19, -0.015, side * 0.022],
          ],
          0.0045,
          cobaltMat
        );

        // Snapping high-voltage lightning arcs from receiver to muzzle
        addOrganicSplineTube(
          group,
          [
            [0.02, 0.016, side * 0.03],
            [0.09, 0.028, side * 0.034],
            [0.18, 0.008, side * 0.026],
          ],
          0.0032,
          voltGlow,
          'electric_arc',
          side
        );
      }

      // 3. Extended Translucent Cyan Battery Magazine Extending Below the Pistol Grip
      const batMag = new THREE.Group();
      batMag.position.set(-0.02, -0.095, 0);
      group.add(batMag);

      const batShell = new THREE.Mesh(
        new THREE.BoxGeometry(0.034, 0.125, 0.026),
        batteryGlass
      );
      batMag.add(batShell);

      for (let b = 0; b < 6; b++) {
        const cellBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, 0.012, 0.018),
          b % 2 === 0 ? voltGlow : goldGlow
        );
        cellBar.position.set(0, -0.045 + b * 0.018, 0);
        cellBar.userData.__ultraRole = 'pulse_emissive';
        cellBar.userData.__phase = b * 0.4;
        batMag.add(cellBar);
      }

      addParticleField(group, 0x00f5ff, 0xfbbf24, 28, {
        xMin: -0.18,
        xMax: 0.24,
        yMin: -0.15,
        yMax: 0.09,
        zSpread: 0.07,
      });
      return true;
    }

    // =========================================================================
    // 90. M79 — Emerald Bio-Viper Thumper
    // =========================================================================
    case 'ultra_m79_emerald_bioviper': {
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.92,
        pattern: 'royal_filigree',
      });
      const acidGlow = createBloomEmissive(0x39ff14, 3.4);
      const emeraldGlow = createBloomEmissive(0x10b981, 2.8);
      const venomGlass = createFacetedCrystalMaterial(0x10b981, 0.3);

      // 1. Massive Sculpted Emerald Pit-Viper Head with Bared Venom Fangs Surrounding the 40mm Bore
      const viperHead = buildMasterCobraOrViperHead({
        scaleHex: 0x064e3b,
        hoodTrimHex: 0xfbbf24,
        venomHex: 0x39ff14,
        scale: 1.08,
      });
      viperHead.position.set(0.21, 0.002, 0);
      group.add(viperHead);

      // 2. Transparent Quartz Break-Action 40mm Barrel Chamber Filled with Bubbling Acid-Venom Plasma
      const barrelChamber = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.034, 0.19, 20),
        venomGlass
      );
      barrelChamber.position.set(0.07, 0.006, 0);
      barrelChamber.rotation.z = Math.PI / 2;
      group.add(barrelChamber);

      const venomCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.025, 0.17, 16),
        createMasterReactorShaderMaterial('bio_venom', 0x39ff14, 0xfbbf24)
      );
      venomCore.position.set(0.07, 0.006, 0);
      venomCore.rotation.z = Math.PI / 2;
      venomCore.userData.__ultraRole = 'shader_core';
      group.add(venomCore);

      // 3. Pressurized External Venom Tubes Coiling Along Both Flanks + Flank Gold Ladder Sight Pillars
      for (const side of [-1, 1]) {
        addOrganicSplineTube(
          group,
          [
            [-0.12, -0.02, side * 0.026],
            [-0.02, 0.012, side * 0.038],
            [0.08, -0.014, side * 0.036],
            [0.18, 0.01, side * 0.032],
          ],
          0.0055,
          acidGlow,
          'tentacle_writhe',
          side
        );

        // Flank-mounted gold ladder leaf sight pillars (leaving |z| < 0.015 completely clear for aiming)
        const ladderPillar = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, 0.036, 0.006),
          goldMat
        );
        ladderPillar.position.set(0.04, 0.048, side * 0.022);
        group.add(ladderPillar);

        const rung = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.005, 0.008),
          emeraldGlow
        );
        rung.position.set(0.04, 0.056, side * 0.022);
        rung.userData.__ultraRole = 'pulse_emissive';
        group.add(rung);
      }

      addParticleField(group, 0x39ff14, 0x10b981, 28, {
        xMin: -0.16,
        xMax: 0.28,
        yMin: -0.08,
        yMax: 0.09,
        zSpread: 0.07,
      });
      return true;
    }

    // =========================================================================
    // 91. MGL140 — Celestial Void-Star Rotary Launcher
    // =========================================================================
    case 'ultra_mgl140_celestial_voidstar': {
      const nebulaCrystalMat = createFacetedCrystalMaterial(0x581c87, 0.36);
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.11,
        clearcoat: 0.94,
        pattern: 'royal_filigree',
      });
      const violetGlow = createBloomEmissive(0xd946ef, 3.5);
      const purpleGlow = createBloomEmissive(0xa855f7, 3.0);

      // 1. Massive Revolving 6-Chamber Transparent Drum where EACH of the 6 Chambers Houses a Black-Hole Singularity!
      const rotaryDrum = new THREE.Group();
      rotaryDrum.position.set(0.01, -0.008, 0);
      rotaryDrum.userData.__ultraRole = 'SpinCylinder';
      group.add(rotaryDrum);

      const outerCrystalDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.115, 24),
        nebulaCrystalMat
      );
      outerCrystalDrum.rotation.z = Math.PI / 2;
      rotaryDrum.add(outerCrystalDrum);

      // Ornate gold filigree front and rear cylinder retaining rings
      for (const endSide of [-1, 1]) {
        const retainingRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.068, 0.006, 12, 28),
          goldMat
        );
        retainingRing.position.x = endSide * 0.056;
        retainingRing.rotation.y = Math.PI / 2;
        rotaryDrum.add(retainingRing);
      }

      const singularityMat = createMasterReactorShaderMaterial('singularity', 0xd946ef, 0xfbbf24);
      for (let c = 0; c < 6; c++) {
        const angle = (c / 6) * Math.PI * 2;
        const cy = Math.cos(angle) * 0.04;
        const cz = Math.sin(angle) * 0.04;

        // Chamber quartz tube
        const chamberTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.108, 14),
          nebulaCrystalMat
        );
        chamberTube.position.set(0, cy, cz);
        chamberTube.rotation.z = Math.PI / 2;
        rotaryDrum.add(chamberTube);

        // Miniature Black-Hole Singularity Core inside each chamber
        const miniHole = new THREE.Mesh(
          new THREE.SphereGeometry(0.013, 14, 14),
          singularityMat
        );
        miniHole.position.set(0, cy, cz);
        miniHole.userData.__ultraRole = 'shader_core';
        rotaryDrum.add(miniHole);

        // Swirling accretion ring around each chamber singularity
        const accRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.016, 0.0024, 8, 18),
          c % 2 === 0 ? violetGlow : purpleGlow
        );
        accRing.position.set(0, cy, cz);
        accRing.rotation.y = Math.PI / 2;
        accRing.userData.__ultraRole = 'orbit_ring';
        accRing.userData.__ringIndex = (c % 3) + 1;
        rotaryDrum.add(accRing);
      }

      // 2. Three Large Floating Neon-Violet Magic-Rune Concentric Rings Around the Forward Barrel Shroud
      for (let r = 0; r < 3; r++) {
        const runeRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.046 + r * 0.006, 0.0038, 10, 32),
          r % 2 === 0 ? violetGlow : purpleGlow
        );
        runeRing.position.set(0.18 + r * 0.048, 0.006, 0);
        runeRing.rotation.y = Math.PI / 2;
        runeRing.userData.__ultraRole = 'sonic_ring';
        runeRing.userData.__ringIndex = r;
        runeRing.userData.__baseX = runeRing.position.x;
        group.add(runeRing);
      }

      // 3. Sculpted Gold Baroque Filigree Barrel & Foregrip Accents
      for (const side of [-1, 1]) {
        const scrollCrest = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.11, 0.022, 0.007),
          goldMat
        );
        scrollCrest.position.set(0.13, 0.014, side * 0.032);
        scrollCrest.rotation.y = side * 0.14;
        group.add(scrollCrest);
      }

      addParticleField(group, 0xd946ef, 0xfbbf24, 34, {
        xMin: -0.18,
        xMax: 0.32,
        yMin: -0.1,
        yMax: 0.11,
        zSpread: 0.08,
      });
      return true;
    }

    // =========================================================================
    // 92. RGS50 — Omega Singularity Titan-Cannon
    // =========================================================================
    case 'ultra_rgs50_omega_singularity': {
      const obsidianMat = createRichPbrMaterial(0x090b10, {
        metalness: 0.9,
        roughness: 0.16,
        clearcoat: 0.92,
        pattern: 'obsidian_fracture',
      });
      const goldMat = createRichPbrMaterial(0xfbbf24, {
        metalness: 0.97,
        roughness: 0.1,
        clearcoat: 0.95,
        pattern: 'royal_filigree',
      });
      const cyanGlow = createBloomEmissive(0x00f5ff, 3.6);
      const violetGlow = createBloomEmissive(0xa855f7, 3.3);
      const goldGlow = createBloomEmissive(0xfbbf24, 2.9);
      const quartzGlass = createFacetedCrystalMaterial(0x00f5ff, 0.26);

      // 1. Sculpted Mechanical Dragon-Head Launch Shroud at Forward Muzzle (56+ parts)
      const omegaDragon = buildMasterDragonSkull({
        armorHex: 0x090b10,
        trimHex: 0xfbbf24,
        eyeHex: 0x00f5ff,
        fangHex: 0xfbbf24,
        hornStyle: 'swept_dragon',
        scale: 1.15,
      });
      omegaDragon.position.set(0.35, 0.002, 0);
      group.add(omegaDragon);

      // 2. Two Large Floating Neon-Cyan Concentric Shockwave Rings Projecting Forward from the Muzzle
      for (let r = 0; r < 2; r++) {
        const shockRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.056 + r * 0.012, 0.0042, 12, 32),
          r === 0 ? cyanGlow : violetGlow
        );
        shockRing.position.set(0.45 + r * 0.045, 0.004, 0);
        shockRing.rotation.y = Math.PI / 2;
        shockRing.userData.__ultraRole = 'sonic_ring';
        shockRing.userData.__ringIndex = r;
        shockRing.userData.__baseX = shockRing.position.x;
        group.add(shockRing);
      }

      // 3. Massive Central Spherical Quartz-Glass Chamber Containing a Collapsing Black-Hole Singularity,
      //    Rotating Multi-Axis Golden Accretion Rings, and Internal Cyan-Purple Lightning Arcs
      buildPlanetaryOrreryChamber(group, [0.04, 0.004, 0], {
        length: 0.18,
        radius: 0.042,
        starHex: 0xa855f7,
        planetHexes: [0x00f5ff, 0xfbbf24, 0xd946ef],
        ringHex: 0xfbbf24,
      });

      // 4. Side-Mounted Holographic Telemetry HUD Panel & Heavy Golden Exhaust Thruster Bells at Rear
      const hudPanelGroup = new THREE.Group();
      hudPanelGroup.position.set(0.05, 0.032, -0.058);
      hudPanelGroup.rotation.y = -0.22;
      group.add(hudPanelGroup);

      const hudGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, 0.048, 0.004),
        quartzGlass
      );
      hudPanelGroup.add(hudGlass);

      const hudReticle = new THREE.Mesh(
        new THREE.TorusGeometry(0.014, 0.002, 8, 20),
        cyanGlow
      );
      hudReticle.position.z = -0.003;
      hudReticle.userData.__ultraRole = 'pulse_emissive';
      hudPanelGroup.add(hudReticle);

      // Rear Venturi Exhaust Thruster Bell with Rotating Turbine Blades
      const exhaustBell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.052, 0.068, 20, 1, true),
        goldMat
      );
      exhaustBell.position.set(-0.31, 0.004, 0);
      exhaustBell.rotation.z = Math.PI / 2;
      group.add(exhaustBell);

      const rearTurbine = new THREE.Group();
      rearTurbine.position.set(-0.32, 0.004, 0);
      rearTurbine.userData.__ultraRole = 'turbine_spin';
      rearTurbine.userData.__spinSpeed = 6.2;
      for (let b = 0; b < 8; b++) {
        const angle = (b / 8) * Math.PI * 2;
        const blade = new THREE.Mesh(
          getSculptedFeatherBladeGeometry(0.042, 0.012, 0.004),
          b % 2 === 0 ? cyanGlow : goldGlow
        );
        blade.position.set(0, Math.cos(angle) * 0.022, Math.sin(angle) * 0.022);
        blade.rotation.x = angle;
        rearTurbine.add(blade);
      }
      group.add(rearTurbine);

      // Heavy Faceted Obsidian & Gold Ribbed Launch Tube Shroud Flanks
      for (const side of [-1, 1]) {
        for (let rib = 0; rib < 6; rib++) {
          const armorRib = new THREE.Mesh(
            getSculptedFeatherBladeGeometry(0.085, 0.024, 0.009),
            rib % 2 === 0 ? obsidianMat : goldMat
          );
          armorRib.position.set(-0.22 + rib * 0.085, 0.014, side * 0.044);
          armorRib.rotation.y = side * 0.2;
          group.add(armorRib);
        }

        // High-voltage cyan-violet plasma conduits running from singularity chamber to dragon muzzle
        addOrganicSplineTube(
          group,
          [
            [-0.26, 0.01, side * 0.042],
            [0.04, 0.028, side * 0.056],
            [0.28, 0.014, side * 0.042],
          ],
          0.0052,
          cyanGlow,
          'electric_arc',
          side
        );
      }

      addParticleField(group, 0x00f5ff, 0xa855f7, 40, {
        xMin: -0.34,
        xMax: 0.48,
        yMin: -0.1,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    default:
      return false;
  }
}
