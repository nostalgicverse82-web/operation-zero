import * as THREE from 'three';
import {
  createPbrArmorMaterial,
  createPbrGlassMaterial,
  createBloomEmissiveMaterial,
  createCoreShaderMaterial,
  addParticleField,
  addTubeConduit,
  addAnimatedCoreChamber,
  buildArticulatedCreatureHead,
  buildSculptedOniMask,
  buildSculptedWingPair,
} from './ultraSculptedBuilders';
import {
  buildClockworkGearTrainChamber,
  buildPlanetaryOrreryChamber,
  buildMasterKitsuneMaskAndNineTails,
  buildMasterCobraOrViperHead,
  buildMasterKrakenTentacles,
  buildMasterMythicCrestHead,
} from './ultraAnatomySculptors';
import { WEAPON_PBR } from './weaponPbrSurfaceLab';
import { applyTriplanarBoxUVs } from './weapons/aaaGunsmithKit';
import {
  buildLoftedGeometry,
  buildSculptedFeatherBladeGeometry,
  makeContouredRing,
} from './weapons/sculptedLoftEngine';

const _ultraSculptGeoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Extrudes a 2D (X = muzzle forward, Y = up) sculpted armor silhouette along Z (width)
 * with CNC-chamfered bevels and world-scale triplanar box UVs so Damascus, obsidian,
 * filigree, carbon twill, porcelain, and urushi lacquer never stretch across bevels.
 */
function extrudeUltraProfileZ(
  cacheKey: string,
  pointsXY: ReadonlyArray<[number, number]>,
  thicknessZ: number,
  bevelSize = 0.0022
): THREE.BufferGeometry {
  const cached = _ultraSculptGeoCache.get(cacheKey);
  if (cached) return cached;
  const shape = new THREE.Shape();
  shape.moveTo(pointsXY[0][0], pointsXY[0][1]);
  for (let i = 1; i < pointsXY.length; i++) {
    shape.lineTo(pointsXY[i][0], pointsXY[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, thicknessZ - bevelSize * 2),
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -Math.max(0.002, thicknessZ - bevelSize * 2) * 0.5);
  geo.computeVertexNormals();
  applyTriplanarBoxUVs(geo, 0.18);
  _ultraSculptGeoCache.set(cacheKey, geo);
  return geo;
}

/**
 * Lathes a radial [radius, xPos] profile natively along +X (muzzle forward axis)
 * for sculpted muzzle crowns, gilded barrels, Taiko drums, and scope bezels.
 */
function latheUltraX(
  cacheKey: string,
  profileRX: ReadonlyArray<[number, number]>,
  segments = 24
): THREE.BufferGeometry {
  const cached = _ultraSculptGeoCache.get(cacheKey);
  if (cached) return cached;
  const pts = profileRX.map(([r, x]) => new THREE.Vector2(Math.max(0.0005, r), x));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();
  _ultraSculptGeoCache.set(cacheKey, geo);
  return geo;
}

let _hexRivetGeo: THREE.BufferGeometry | null = null;
function getMythicHexRivetGeo(): THREE.BufferGeometry {
  if (!_hexRivetGeo) {
    _hexRivetGeo = new THREE.CylinderGeometry(0.0024, 0.0024, 0.0026, 6);
    _hexRivetGeo.rotateX(Math.PI / 2);
  }
  return _hexRivetGeo;
}

/**
 * Places symmetrical CNC hex-socket armor fasteners along both flanks so Ultra carapace
 * plates read as precision-bolted gunsmith hardware rather than floating slabs.
 */
function addMythicArmorRivets(
  group: THREE.Group,
  positionsXY: ReadonlyArray<[number, number]>,
  zOffset: number,
  mat: THREE.Material
): void {
  const geo = getMythicHexRivetGeo();
  for (const side of [-1, 1]) {
    for (const [x, y] of positionsXY) {
      const bolt = new THREE.Mesh(geo, mat);
      bolt.position.set(x, y, side * zOffset);
      group.add(bolt);
    }
  }
}

/**
 * Adds open-top sculpted side cheek shrouds flanking an optic or carry handle
 * (100% clear sightline along center Z=0) for cohesive AAA mythic silhouettes.
 */
function addMythicOpticCheekShroud(
  group: THREE.Group,
  cacheKey: string,
  xCenter: number,
  yBase: number,
  zHalfSpread: number,
  primaryMat: THREE.Material,
  glowMat: THREE.Material
): void {
  const cheekGeo = extrudeUltraProfileZ(
    `${cacheKey}_cheek`,
    [
      [-0.048, 0.0],
      [0.048, 0.0],
      [0.056, 0.018],
      [0.032, 0.032],
      [-0.028, 0.032],
      [-0.054, 0.014],
    ],
    0.0055,
    0.0012
  );
  const accentGeo = extrudeUltraProfileZ(
    `${cacheKey}_glow`,
    [
      [-0.032, 0.012],
      [0.032, 0.015],
      [0.026, 0.021],
      [-0.026, 0.019],
    ],
    0.0032,
    0.0007
  );
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, primaryMat);
    cheek.position.set(xCenter, yBase, side * zHalfSpread);
    group.add(cheek);

    const accent = new THREE.Mesh(accentGeo, glowMat);
    accent.position.set(xCenter, yBase, side * (zHalfSpread + 0.0022));
    accent.userData.__ultraRole = 'pulse_emissive';
    group.add(accent);
  }
}

/**
 * Multi-Part Sculpted 3D Anubis Pharaoh Jackal Head for DESERT EAGLE (#37).
 */
function buildSculptedAnubisHead(options: {
  goldHex: number;
  obsidianHex: number;
  cyanHex: number;
}): THREE.Group {
  return buildMasterMythicCrestHead({
    archetype: 'anubis',
    primaryHex: options.obsidianHex,
    trimHex: options.goldHex,
    eyeHex: options.cyanHex,
    scale: 0.88,
  });
}

/**
 * Multi-Part Sculpted 3D Cyber-Cobra Hooded Snake Head for BIZON (#54).
 */
function buildSculptedCyberCobraHead(options: {
  armorHex: number;
  hoodHex: number;
  venomHex: number;
}): THREE.Group {
  return buildMasterCobraOrViperHead({
    scaleHex: options.armorHex,
    hoodTrimHex: options.hoodHex,
    venomHex: options.venomHex,
    scale: 0.96,
  });
}

/**
 * Populates Weapons 28 to 54 (`ultra_ak47_molten_warlord` through `ultra_bizon_venom_cobra`).
 * Returns `true` if `skinId` was handled by this builder module.
 */
export function populateUltraSkinAttachments28to54(
  skinId: string,
  group: THREE.Group
): boolean {
  switch (skinId) {
    // 28. AK47 — Molten Warlord Behemoth (AAA Sculpted Volcanic Carapace + Damascus + Demon Skull)
    case 'ultra_ak47_molten_warlord': {
      const obsidianMat = WEAPON_PBR.ultraObsidian;
      const damascusSteel = WEAPON_PBR.ultraDamascus;
      const goldFiligree = WEAPON_PBR.ultraGoldFiligree;
      const lavaGlow = createBloomEmissiveMaterial(0xff5400, 2.7);
      const yellowCoreGlow = createBloomEmissiveMaterial(0xffbe0b, 2.9);

      // 20+ piece sculpted 3D horned demon skull mounted over the front gas block (seated on barrel axis)
      const warlordSkull = buildArticulatedCreatureHead({
        species: 'demon_skull',
        primaryArmorHex: 0x221815,
        secondaryTrimHex: 0xb45309,
        eyeEmissiveHex: 0xff5400,
        scale: 0.92,
        jawOpenRad: 0.42,
      });
      warlordSkull.position.set(0.26, 0.008, 0);
      group.add(warlordSkull);

      // Sculpted CNC-beveled volcanic obsidian handguard & receiver carapace shrouds (both flanks)
      const handguardArmorGeo = extrudeUltraProfileZ(
        'ak47_molten_hg_shroud',
        [
          [0.055, -0.014],
          [0.245, -0.008],
          [0.262, 0.012],
          [0.235, 0.028],
          [0.145, 0.032],
          [0.052, 0.022],
        ],
        0.012,
        0.0024
      );
      const receiverArmorGeo = extrudeUltraProfileZ(
        'ak47_molten_rx_shroud',
        [
          [-0.155, -0.016],
          [0.048, -0.018],
          [0.056, 0.024],
          [-0.035, 0.031],
          [-0.148, 0.026],
          [-0.168, 0.004],
        ],
        0.011,
        0.0022
      );
      const stockEmberSaddleGeo = extrudeUltraProfileZ(
        'ak47_molten_stock_saddle',
        [
          [-0.33, -0.042],
          [-0.175, -0.018],
          [-0.17, 0.016],
          [-0.315, -0.006],
        ],
        0.010,
        0.002
      );

      for (const side of [-1, 1]) {
        const hgPlate = new THREE.Mesh(handguardArmorGeo, obsidianMat);
        hgPlate.position.set(0, 0, side * 0.028);
        group.add(hgPlate);

        const rxPlate = new THREE.Mesh(receiverArmorGeo, damascusSteel);
        rxPlate.position.set(0, 0, side * 0.026);
        group.add(rxPlate);

        const stockSaddle = new THREE.Mesh(stockEmberSaddleGeo, obsidianMat);
        stockSaddle.position.set(0, 0, side * 0.024);
        group.add(stockSaddle);

        // Twin braided magma energy fissures tracing the handguard & receiver ribs
        addTubeConduit(
          group,
          [
            [-0.14, 0.016, side * 0.034],
            [-0.02, 0.024, side * 0.036],
            [0.12, 0.022, side * 0.037],
            [0.24, 0.012, side * 0.034],
          ],
          0.0042,
          side > 0 ? lavaGlow : yellowCoreGlow,
          'pulse_emissive',
          side
        );
        addTubeConduit(
          group,
          [
            [0.07, -0.002, side * 0.034],
            [0.16, 0.004, side * 0.036],
            [0.245, 0.002, side * 0.032],
          ],
          0.0032,
          yellowCoreGlow,
          'pulse_emissive',
          side
        );

        // Recessed glowing volcanic core louver peeking behind the beveled Damascus ribs
        const innerEmberGeo = extrudeUltraProfileZ(
          'ak47_molten_ember_core',
          [
            [0.072, -0.004],
            [0.232, 0.002],
            [0.226, 0.016],
            [0.068, 0.012],
          ],
          0.004,
          0.0008
        );
        const innerEmber = new THREE.Mesh(innerEmberGeo, lavaGlow);
        innerEmber.position.set(0, 0, side * 0.0315);
        innerEmber.userData.__ultraRole = 'pulse_emissive';
        group.add(innerEmber);

        // Forged Damascus chevrons riveted across the handguard ribs
        for (let r = 0; r < 4; r++) {
          const rib = new THREE.Mesh(
            extrudeUltraProfileZ(
              'ak47_molten_rib',
              [
                [-0.012, -0.014],
                [0.012, -0.008],
                [0.006, 0.016],
                [-0.008, 0.012],
              ],
              0.007,
              0.0014
            ),
            r % 2 === 0 ? goldFiligree : damascusSteel
          );
          rib.position.set(0.088 + r * 0.044, 0.008, side * 0.035);
          group.add(rib);
        }

        // Sculpted horned buttstock heel armor plate
        const heelPlate = new THREE.Mesh(
          extrudeUltraProfileZ(
            'ak47_molten_butt_heel',
            [
              [-0.365, -0.056],
              [-0.312, -0.044],
              [-0.304, 0.004],
              [-0.356, -0.004],
            ],
            0.008,
            0.0016
          ),
          goldFiligree
        );
        heelPlate.position.set(0, 0, side * 0.022);
        group.add(heelPlate);
      }

      // Precision gold-filigree hex fasteners bolting every carapace & stock plate
      addMythicArmorRivets(
        group,
        [
          [-0.132, 0.018],
          [-0.042, 0.022],
          [0.032, 0.018],
          [0.088, 0.02],
          [0.176, 0.022],
          [0.236, 0.016],
          [-0.215, 0.006],
          [-0.295, -0.012],
        ],
        0.0365,
        goldFiligree
      );

      // Forged Damascus dorsal dust-cover spine ribs flanking the rear sight channel
      for (const side of [-1, 1]) {
        const dustSpine = new THREE.Mesh(
          extrudeUltraProfileZ(
            'ak47_molten_dust_spine',
            [
              [-0.142, 0.026],
              [0.038, 0.026],
              [0.046, 0.038],
              [-0.025, 0.042],
              [-0.132, 0.038],
            ],
            0.0055,
            0.0012
          ),
          obsidianMat
        );
        dustSpine.position.set(0, 0, side * 0.0165);
        group.add(dustSpine);
      }

      // Glowing molten heat-sink rings wrapping the gas block behind the horned demon skull
      for (let hr = 0; hr < 3; hr++) {
        const heatRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.0185, 0.0024, 8, 20),
          hr === 1 ? yellowCoreGlow : goldFiligree
        );
        heatRing.rotation.y = Math.PI / 2;
        heatRing.position.set(0.215 + hr * 0.014, 0.022, 0);
        if (hr === 1) heatRing.userData.__ultraRole = 'pulse_emissive';
        group.add(heatRing);
      }

      // Sculpted volcanic fluted muzzle crown seated over the AK slant brake
      const muzzleCrown = new THREE.Mesh(
        latheUltraX(
          'ak47_molten_muzzle_crown',
          [
            [0.011, -0.03],
            [0.019, -0.024],
            [0.016, -0.006],
            [0.022, 0.012],
            [0.018, 0.032],
            [0.012, 0.036],
          ],
          22
        ),
        damascusSteel
      );
      muzzleCrown.position.set(0.39, 0.008, 0);
      group.add(muzzleCrown);

      const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0028, 8, 22), lavaGlow);
      muzzleRing.rotation.y = Math.PI / 2;
      muzzleRing.position.set(0.395, 0.008, 0);
      muzzleRing.userData.__ultraRole = 'pulse_emissive';
      group.add(muzzleRing);

      // Transparent curved banana magazine filled with bubbling liquid magma + gilded retaining bands
      addAnimatedCoreChamber(group, [0.068, -0.115, 0], {
        length: 0.15,
        radius: 0.024,
        glassTintHex: 0xff5400,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff3300,
        ringHex: 0xff5400,
        ringCount: 3,
        frameHex: 0x221815,
      });

      for (let b = 0; b < 3; b++) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0030, 8, 22), goldFiligree);
        band.rotation.x = Math.PI / 2 - 0.24;
        band.position.set(0.072 + b * 0.012, -0.068 - b * 0.044, 0);
        group.add(band);
      }

      addParticleField(group, 0xffbe0b, 0xff4500, 38, {
        xMin: -0.28,
        xMax: 0.42,
        yMin: -0.18,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 29. M4A1 — Cyber-Pegasus Aether Wing (AAA Sculpted Pearl-White & Gold Aerodynamic Fairings + Pegasus Wings)
    case 'ultra_m4a1_cyber_pegasus': {
      const pearlMat = WEAPON_PBR.ultraPearl;
      const goldFiligree = WEAPON_PBR.ultraGoldFiligree;
      const carbonTwill = WEAPON_PBR.ultraCarbonTwill;
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.7);

      // Sculpted 3D cambered glowing cyan & pearl metallic Pegasus feather wings sweeping sleekly back from upper receiver
      const pegasusWings = buildSculptedWingPair({
        primaryFeatherHex: 0x0ea5c6,
        secondaryFeatherHex: 0xf1f6fb,
        glowTrimHex: 0x00f5ff,
        featherPairs: 10,
        wingSpan: 0.82,
        sweepAngle: 0.42,
      });
      pegasusWings.position.set(-0.025, 0.022, 0);
      group.add(pegasusWings);

      // Flush magwell window housing a 12-blade spinning cyan turbine core
      addAnimatedCoreChamber(group, [0.035, -0.095, 0], {
        length: 0.13,
        radius: 0.025,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0x38bdf8,
        ringHex: 0x00f5ff,
        ringCount: 3,
        frameHex: 0xf8fafc,
      });

      // Aerodynamic pearl-ceramic & gold-filigree wing fairings hugging the RIS II rail & receiver flanks
      const aeroFairingGeo = extrudeUltraProfileZ(
        'm4a1_pegasus_fairing',
        [
          [0.055, -0.01],
          [0.285, -0.004],
          [0.312, 0.012],
          [0.275, 0.028],
          [0.085, 0.031],
          [0.048, 0.016],
        ],
        0.011,
        0.0022
      );
      const goldTrimFinGeo = extrudeUltraProfileZ(
        'm4a1_pegasus_gold_fin',
        [
          [0.075, 0.006],
          [0.27, 0.012],
          [0.295, 0.022],
          [0.105, 0.022],
        ],
        0.006,
        0.0014
      );
      const stockWingPlateGeo = extrudeUltraProfileZ(
        'm4a1_pegasus_stock_wing',
        [
          [-0.31, -0.022],
          [-0.175, -0.008],
          [-0.165, 0.024],
          [-0.295, 0.014],
        ],
        0.009,
        0.0018
      );

      for (const side of [-1, 1]) {
        const fairing = new THREE.Mesh(aeroFairingGeo, pearlMat);
        fairing.position.set(0, 0, side * 0.03);
        group.add(fairing);

        const goldFin = new THREE.Mesh(goldTrimFinGeo, goldFiligree);
        goldFin.position.set(0, 0, side * 0.036);
        group.add(goldFin);

        const stockWing = new THREE.Mesh(stockWingPlateGeo, pearlMat);
        stockWing.position.set(0, 0, side * 0.026);
        group.add(stockWing);

        // Recessed luminous cyan aether-louver core peeking through the tiered pearl RIS II wing shroud
        for (let lv = 0; lv < 4; lv++) {
          const louverBlade = new THREE.Mesh(
            extrudeUltraProfileZ(
              'm4a1_pegasus_louver_blade',
              [
                [-0.016, -0.004],
                [0.016, 0.002],
                [0.012, 0.008],
                [-0.018, 0.002],
              ],
              0.004,
              0.0008
            ),
            cyanGlow
          );
          louverBlade.position.set(0.098 + lv * 0.052, 0.008, side * 0.0365);
          louverBlade.userData.__ultraRole = 'pulse_emissive';
          group.add(louverBlade);
        }

        // Carbon-twill magwell turbine collar cheek
        const magGuard = new THREE.Mesh(
          extrudeUltraProfileZ(
            'm4a1_pegasus_mag_cheek',
            [
              [-0.005, -0.045],
              [0.072, -0.042],
              [0.068, -0.008],
              [0.0, -0.012],
            ],
            0.008,
            0.0016
          ),
          carbonTwill
        );
        magGuard.position.set(0, 0, side * 0.027);
        group.add(magGuard);

        // Swept dorsal aether intake fin leading cleanly into the Pegasus wing root
        const dorsalIntake = new THREE.Mesh(
          extrudeUltraProfileZ(
            'm4a1_pegasus_dorsal_intake',
            [
              [0.065, 0.026],
              [0.195, 0.028],
              [0.175, 0.042],
              [0.055, 0.044],
            ],
            0.0055,
            0.0012
          ),
          goldFiligree
        );
        dorsalIntake.position.set(0, 0, side * 0.022);
        group.add(dorsalIntake);

        addTubeConduit(
          group,
          [
            [0.06, 0.018, side * 0.04],
            [0.18, 0.022, side * 0.042],
            [0.3, 0.018, side * 0.038],
          ],
          0.0042,
          cyanGlow,
          'pulse_emissive',
          side
        );
      }

      // Open-top gilded EOTech EXPS3 armored cheek shrouds (100% unobstructed sight window)
      addMythicOpticCheekShroud(
        group,
        'm4a1_pegasus_optic',
        0.018,
        0.048,
        0.024,
        pearlMat,
        cyanGlow
      );

      // Machined fluted gold buffer-tube lock collar
      const bufferCollar = new THREE.Mesh(
        latheUltraX(
          'm4a1_pegasus_buffer_collar',
          [
            [0.016, -0.018],
            [0.023, -0.014],
            [0.021, 0.0],
            [0.024, 0.014],
            [0.016, 0.018],
          ],
          22
        ),
        goldFiligree
      );
      bufferCollar.position.set(-0.158, 0.012, 0);
      group.add(bufferCollar);

      // Precision titanium-gold hex studs bolting fairings & stock wings
      addMythicArmorRivets(
        group,
        [
          [0.072, 0.024],
          [0.155, 0.026],
          [0.245, 0.022],
          [0.022, -0.028],
          [0.055, -0.028],
          [-0.195, 0.014],
          [-0.275, 0.006],
        ],
        0.0375,
        goldFiligree
      );

      // Machined Aether-jet fluted muzzle shroud with twin luminous cyan stabilization rings
      const aetherShroud = new THREE.Mesh(
        latheUltraX(
          'm4a1_pegasus_muzzle',
          [
            [0.011, -0.034],
            [0.018, -0.026],
            [0.015, -0.004],
            [0.02, 0.018],
            [0.016, 0.036],
            [0.011, 0.04],
          ],
          22
        ),
        pearlMat
      );
      aetherShroud.position.set(0.395, 0.01, 0);
      group.add(aetherShroud);

      for (const mx of [0.376, 0.412]) {
        const jetRing = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.0026, 8, 22), cyanGlow);
        jetRing.rotation.y = Math.PI / 2;
        jetRing.position.set(mx, 0.01, 0);
        jetRing.userData.__ultraRole = 'pulse_emissive';
        group.add(jetRing);
      }

      addParticleField(group, 0x00f5ff, 0xf8fafc, 36, {
        xMin: -0.26,
        xMax: 0.42,
        yMin: -0.16,
        yMax: 0.16,
        zSpread: 0.1,
      });
      return true;
    }

    // 30. AN94 — Chrono-Shift Dual Singularity (AAA Gilded Astrolabe Bezels + Twin CNC Chrono Barrels)
    case 'ultra_an94_chrono_singularity': {
      const goldMat = WEAPON_PBR.ultraGoldFiligree;
      const damascusMat = WEAPON_PBR.ultraDamascus;
      const carbonMat = WEAPON_PBR.ultraCarbonTwill;
      const violetGlow = createBloomEmissiveMaterial(0xa855f7, 2.75);
      const magentaGlow = createBloomEmissiveMaterial(0xe879f9, 2.6);

      // Transparent sapphire receiver chamber containing 5 interlocking toothed clockwork gears + dual violet singularities
      buildClockworkGearTrainChamber(group, [0.01, 0.014, 0], {
        length: 0.22,
        radius: 0.032,
        gearHex: 0xfbbf24,
        glowHex: 0xa855f7,
        secondaryGlowHex: 0xe879f9,
        dualSingularity: true,
      });

      // Beveled gilded astrolabe frame shrouds flanking the clockwork chamber
      const bezelGeo = extrudeUltraProfileZ(
        'an94_chrono_bezel',
        [
          [-0.125, -0.02],
          [0.145, -0.018],
          [0.155, 0.034],
          [0.09, 0.042],
          [-0.085, 0.04],
          [-0.135, 0.02],
        ],
        0.008,
        0.0018
      );
      // Sculpted lower chrono-chassis & watchmaker bridge plates + stock chrono-tail fairing
      const chronoLowerGeo = extrudeUltraProfileZ(
        'an94_chrono_lower_plate',
        [
          [-0.145, -0.032],
          [0.095, -0.03],
          [0.112, -0.008],
          [-0.135, -0.008],
        ],
        0.008,
        0.0016
      );
      const chronoStockGeo = extrudeUltraProfileZ(
        'an94_chrono_stock_tail',
        [
          [-0.32, -0.03],
          [-0.165, -0.014],
          [-0.158, 0.02],
          [-0.305, 0.006],
        ],
        0.009,
        0.0018
      );
      for (const side of [-1, 1]) {
        const bezel = new THREE.Mesh(bezelGeo, goldMat);
        bezel.position.set(0, 0, side * 0.031);
        group.add(bezel);

        const lowerBridge = new THREE.Mesh(chronoLowerGeo, carbonMat);
        lowerBridge.position.set(0, 0, side * 0.028);
        group.add(lowerBridge);

        const stockTail = new THREE.Mesh(chronoStockGeo, damascusMat);
        stockTail.position.set(0, 0, side * 0.024);
        group.add(stockTail);

        addTubeConduit(
          group,
          [
            [-0.12, 0.024, side * 0.036],
            [0.02, 0.034, side * 0.038],
            [0.15, 0.024, side * 0.035],
          ],
          0.0034,
          violetGlow,
          'pulse_emissive',
          side
        );
        // Temporal conduit sweeping down into the signature 15-degree canted magazine well
        addTubeConduit(
          group,
          [
            [-0.04, -0.016, side * 0.033],
            [0.03, -0.032, side * 0.034 + 0.006],
            [0.056, -0.058, side * 0.024 + 0.012],
          ],
          0.0028,
          magentaGlow,
          'pulse_emissive',
          side
        );
      }

      // Jewel-bearing horological pivot studs anchoring the astrolabe bezel
      addMythicArmorRivets(
        group,
        [
          [-0.105, 0.026],
          [-0.035, 0.032],
          [0.045, 0.032],
          [0.125, 0.026],
          [-0.195, 0.008],
          [-0.275, -0.004],
        ],
        0.0365,
        magentaGlow
      );

      // Signature twin stepped CNC-lathed reciprocating gold/damascus chrono-barrels
      const chronoBarrelGeo = latheUltraX(
        'an94_chrono_twin_barrel',
        [
          [0.012, -0.13],
          [0.0165, -0.12],
          [0.014, -0.06],
          [0.0175, -0.045],
          [0.0145, 0.03],
          [0.0185, 0.05],
          [0.0155, 0.11],
          [0.019, 0.126],
          [0.013, 0.134],
        ],
        22
      );
      for (const bY of [0.022, -0.002]) {
        const barrelShroud = new THREE.Mesh(chronoBarrelGeo, bY > 0 ? goldMat : damascusMat);
        barrelShroud.position.set(0.28, bY, 0);
        group.add(barrelShroud);

        for (let v = 0; v < 4; v++) {
          const chronoRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.0168, 0.0026, 8, 22),
            v % 2 === 0 ? violetGlow : magentaGlow
          );
          chronoRing.rotation.y = Math.PI / 2;
          chronoRing.position.set(0.185 + v * 0.056, bY, 0);
          chronoRing.userData.__ultraRole = 'pulse_emissive';
          group.add(chronoRing);
        }
      }

      // Dual counter-rotating gilded celestial astrolabe gyro rings around the forward gas block
      const astrolabeRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0032, 8, 28), goldMat);
      astrolabeRing.rotation.y = Math.PI / 2;
      astrolabeRing.position.set(0.24, 0.012, 0);
      astrolabeRing.userData.__ultraRole = 'whirlpool_spin';
      astrolabeRing.userData.__spinSpeed = 2.6;
      group.add(astrolabeRing);

      const innerAstrolabeRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.027, 0.0024, 8, 24),
        violetGlow
      );
      innerAstrolabeRing.rotation.y = Math.PI / 2;
      innerAstrolabeRing.position.set(0.24, 0.012, 0);
      innerAstrolabeRing.userData.__ultraRole = 'whirlpool_spin';
      innerAstrolabeRing.userData.__spinSpeed = -3.8;
      group.add(innerAstrolabeRing);

      // Gilded canted magazine collar accentuating the AN-94's signature 15-degree canted mag
      const cantedCollar = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0036, 8, 22), carbonMat);
      cantedCollar.rotation.set(Math.PI / 2 - 0.16, 0, -0.26);
      cantedCollar.position.set(0.052, -0.055, 0.012);
      group.add(cantedCollar);

      addParticleField(group, 0xa855f7, 0xfbbf24, 36, {
        xMin: -0.26,
        xMax: 0.44,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 31. FAMAS — Neon Kitsune Nine-Tail (AAA Kintsugi Porcelain Bullpup Shrouds + Curved Torii Arch + Kitsune Mask)
    case 'ultra_famas_neon_kitsune': {
      const porcelainMat = WEAPON_PBR.ultraPorcelainKitsune;
      const goldMat = WEAPON_PBR.ultraGoldFiligree;
      const crimsonMat = WEAPON_PBR.ultraCrimsonLacquer;
      const sakuraGlow = createBloomEmissiveMaterial(0xff1493, 2.75);

      // Sculpted porcelain Kitsune fox mask (with tall pointed fox ears) + 9 undulating S-curve plasma fox tails
      buildMasterKitsuneMaskAndNineTails(group, {
        maskHex: 0xf8fafc,
        markingHex: 0xff1493,
        tailGlowHex: 0xff1493,
        secondaryGlowHex: 0xd946ef,
      });

      // Sculpted curved Torii shrine arch side inlays along carry-handle flanks (keeps sights 100% open!)
      const toriiArchGeo = extrudeUltraProfileZ(
        'famas_kitsune_torii_arch',
        [
          [-0.145, 0.032],
          [0.145, 0.032],
          [0.162, 0.044],
          [0.11, 0.052],
          [-0.11, 0.052],
          [-0.162, 0.044],
        ],
        0.007,
        0.0015
      );
      // Kintsugi porcelain & gold bullpup fuselage side shrouds
      const bullpupCarapaceGeo = extrudeUltraProfileZ(
        'famas_kitsune_hull',
        [
          [-0.24, -0.022],
          [0.145, -0.016],
          [0.165, 0.012],
          [0.125, 0.028],
          [-0.215, 0.026],
          [-0.255, 0.0],
        ],
        0.010,
        0.0022
      );
      const talismanGuardGeo = extrudeUltraProfileZ(
        'famas_kitsune_talisman',
        [
          [0.06, -0.024],
          [0.185, -0.018],
          [0.175, 0.004],
          [0.055, -0.002],
        ],
        0.008,
        0.0016
      );

      // Kintsugi gold-seam inlays & scalloped crimson cheek-rest armor
      const kintsugiRibGeo = extrudeUltraProfileZ(
        'famas_kitsune_kintsugi_seam',
        [
          [-0.205, 0.002],
          [-0.085, 0.012],
          [0.045, 0.004],
          [0.135, 0.014],
          [0.13, 0.02],
          [0.042, 0.01],
          [-0.085, 0.018],
          [-0.21, 0.008],
        ],
        0.0045,
        0.0009
      );
      const cheekRestGeo = extrudeUltraProfileZ(
        'famas_kitsune_cheek',
        [
          [-0.245, 0.014],
          [-0.115, 0.018],
          [-0.125, 0.034],
          [-0.235, 0.032],
        ],
        0.007,
        0.0014
      );

      for (const side of [-1, 1]) {
        const torii = new THREE.Mesh(toriiArchGeo, goldMat);
        torii.position.set(0.01, 0.002, side * 0.028);
        group.add(torii);

        // Twin vertical gilded Torii shrine pillars bracing the carry-handle arch
        for (const px of [-0.11, 0.11]) {
          const pillar = new THREE.Mesh(
            extrudeUltraProfileZ(
              'famas_kitsune_torii_pillar',
              [
                [-0.009, 0.022],
                [0.009, 0.022],
                [0.007, 0.046],
                [-0.007, 0.046],
              ],
              0.006,
              0.0012
            ),
            crimsonMat
          );
          pillar.position.set(px + 0.01, 0, side * 0.027);
          group.add(pillar);
        }

        const hullPlate = new THREE.Mesh(bullpupCarapaceGeo, porcelainMat);
        hullPlate.position.set(0, 0, side * 0.026);
        group.add(hullPlate);

        const kintsugiSeam = new THREE.Mesh(kintsugiRibGeo, goldMat);
        kintsugiSeam.position.set(0, 0, side * 0.0315);
        group.add(kintsugiSeam);

        const cheekRest = new THREE.Mesh(cheekRestGeo, crimsonMat);
        cheekRest.position.set(0, 0, side * 0.0285);
        group.add(cheekRest);

        const talisman = new THREE.Mesh(talismanGuardGeo, crimsonMat);
        talisman.position.set(0, 0, side * 0.032);
        group.add(talisman);

        // Recessed shoji-lattice sakura glow panels along the forend
        for (let sh = 0; sh < 3; sh++) {
          const shojiGlow = new THREE.Mesh(
            extrudeUltraProfileZ(
              'famas_kitsune_shoji',
              [
                [-0.012, -0.005],
                [0.012, -0.005],
                [0.012, 0.005],
                [-0.012, 0.005],
              ],
              0.0035,
              0.0007
            ),
            sakuraGlow
          );
          shojiGlow.position.set(0.08 + sh * 0.036, -0.008, side * 0.0355);
          shojiGlow.userData.__ultraRole = 'pulse_emissive';
          group.add(shojiGlow);
        }

        addTubeConduit(
          group,
          [
            [-0.22, 0.014, side * 0.034],
            [-0.04, 0.022, side * 0.035],
            [0.14, 0.016, side * 0.033],
          ],
          0.0036,
          sakuraGlow,
          'pulse_emissive',
          side
        );
      }

      // Gilded kintsugi fasteners along the porcelain hull
      addMythicArmorRivets(
        group,
        [
          [-0.21, 0.022],
          [-0.12, 0.022],
          [0.02, 0.022],
          [0.12, 0.02],
          [-0.16, -0.014],
          [0.08, -0.014],
        ],
        0.0345,
        goldMat
      );

      // Rear bullpup magwell gilded shrine talisman collar
      const magTalismanCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.024, 0.0032, 8, 22),
        goldMat
      );
      magTalismanCollar.rotation.x = Math.PI / 2;
      magTalismanCollar.position.set(-0.155, -0.048, 0);
      group.add(magTalismanCollar);

      // Gilded shrine muzzle collar
      const shrineMuzzle = new THREE.Mesh(
        latheUltraX(
          'famas_kitsune_muzzle',
          [
            [0.011, -0.025],
            [0.018, -0.018],
            [0.015, 0.0],
            [0.021, 0.016],
            [0.014, 0.028],
          ],
          22
        ),
        goldMat
      );
      shrineMuzzle.position.set(0.285, 0.008, 0);
      group.add(shrineMuzzle);

      // Glowing pink core in bullpup receiver
      addAnimatedCoreChamber(group, [-0.08, 0.012, 0], {
        length: 0.1,
        radius: 0.022,
        glassTintHex: 0xff1493,
        corePrimaryHex: 0xff1493,
        coreSecondaryHex: 0xd946ef,
        ringHex: 0xfbbf24,
        ringCount: 2,
        frameHex: 0x0f0b1a,
      });

      addParticleField(group, 0xff1493, 0xd946ef, 38, {
        xMin: -0.46,
        xMax: 0.34,
        yMin: -0.14,
        yMax: 0.15,
        zSpread: 0.1,
      });
      return true;
    }

    // 32. MP5 — Abyssal Manta Bio-Pulse
    case 'ultra_mp5_abyssal_manta': {
      const abyssBlue = createPbrArmorMaterial(0x081c38, {
        metalness: 0.86,
        roughness: 0.16,
        clearcoat: 0.9,
      });
      const aquaGlow = createBloomEmissiveMaterial(0x00f5ff, 3.0);
      const bioViolet = createBloomEmissiveMaterial(0xa855f7, 2.8);

      // Swept hydrodynamic 3D manta-ray wing fins on the handguard (16 sculpted plates)
      for (const side of [-1, 1]) {
        for (let f = 0; f < 8; f++) {
          const finBlade = new THREE.Mesh(
            new THREE.BoxGeometry(0.042, 0.008, 0.058 - Math.abs(f - 3.5) * 0.008),
            f % 3 === 0 ? aquaGlow : abyssBlue
          );
          finBlade.position.set(
            0.04 + f * 0.024,
            0.014,
            side * (0.038 + (3.5 - Math.abs(f - 3.5)) * 0.012)
          );
          finBlade.rotation.set(side * 0.18, -side * 0.28, 0.12);
          if (f % 3 === 0) finBlade.userData.__ultraRole = 'pulse_emissive';
          group.add(finBlade);
        }

        // Pulsing cyan-and-violet bioluminescent vein conduits
        addTubeConduit(
          group,
          [
            [-0.16, 0.016, side * 0.032],
            [0.02, 0.022, side * 0.048],
            [0.22, 0.016, side * 0.034],
          ],
          0.0048,
          side > 0 ? aquaGlow : bioViolet,
          'pulse_emissive',
          side
        );
      }

      // Translucent bubbling aqua curved magazine
      addAnimatedCoreChamber(group, [0.05, -0.095, 0], {
        length: 0.13,
        radius: 0.02,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xa855f7,
        ringHex: 0x00f5ff,
        ringCount: 3,
        frameHex: 0x081c38,
      });

      addParticleField(group, 0x00f5ff, 0xa855f7, 34, {
        xMin: -0.22,
        xMax: 0.34,
        yMin: -0.16,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 33. VSS — Shadow Necromancer Soul-Reaper
    case 'ultra_vss_shadow_necromancer': {
      const darkBone = createPbrArmorMaterial(0xd6d3d1, {
        metalness: 0.58,
        roughness: 0.28,
        clearcoat: 0.55,
      });
      const necromancerIron = createPbrArmorMaterial(0x111827, {
        metalness: 0.9,
        roughness: 0.2,
        clearcoat: 0.72,
      });
      const soulGreen = createBloomEmissiveMaterial(0x10b981, 3.1);

      // 3D skeletal bone spine and 16 curved ribcage bones wrapping around the integral suppressor
      for (let r = 0; r < 8; r++) {
        const xPos = 0.06 + r * 0.032;
        const vertebra = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.013, 0),
          r % 2 === 0 ? darkBone : soulGreen
        );
        vertebra.position.set(xPos, 0.028, 0);
        group.add(vertebra);

        for (const side of [-1, 1]) {
          const rib = new THREE.Mesh(
            new THREE.BoxGeometry(0.012, 0.034, 0.014),
            darkBone
          );
          rib.position.set(xPos, 0.012, side * 0.032);
          rib.rotation.set(side * 0.38, 0, -0.24);
          group.add(rib);
        }
      }

      // Floating glowing toxic-green soul crystal suspended inside the hollow skeletal buttstock
      addAnimatedCoreChamber(group, [-0.18, 0.008, 0], {
        length: 0.12,
        radius: 0.026,
        glassTintHex: 0x10b981,
        corePrimaryHex: 0x10b981,
        coreSecondaryHex: 0x34d399,
        ringHex: 0x10b981,
        ringCount: 3,
        frameHex: 0x111827,
      });

      // Reaper skull sigil on receiver flank
      for (const side of [-1, 1]) {
        const reaperPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.024, 0.008),
          necromancerIron
        );
        reaperPlate.position.set(-0.02, 0.014, side * 0.032);
        group.add(reaperPlate);
      }

      addParticleField(group, 0x10b981, 0x6ee7b7, 36, {
        xMin: -0.28,
        xMax: 0.38,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 34. M1014 — Hellstorm Wyvern Breath
    case 'ultra_m1014_hellstorm_wyvern': {
      const bronzeScaleMat = createPbrArmorMaterial(0x92400e, {
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.78,
      });
      const charredObsidian = createPbrArmorMaterial(0x18110e, {
        metalness: 0.86,
        roughness: 0.22,
        clearcoat: 0.68,
      });
      const wyvernFire = createBloomEmissiveMaterial(0xff5400, 3.0);

      // Sculpted 3D horned Wyvern dragon head forming the muzzle shroud
      const wyvernHead = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0x241712,
        secondaryTrimHex: 0xd97706,
        eyeEmissiveHex: 0xff5400,
        scale: 0.95,
        jawOpenRad: 0.4,
      });
      wyvernHead.position.set(0.28, 0.01, 0);
      group.add(wyvernHead);

      // Layered bronze & charred dragon scales along the receiver & handguard (14 plates)
      for (let s = 0; s < 7; s++) {
        for (const side of [-1, 1]) {
          const scaleArmor = new THREE.Mesh(
            new THREE.BoxGeometry(0.038, 0.018, 0.014),
            s % 2 === 0 ? bronzeScaleMat : charredObsidian
          );
          scaleArmor.position.set(-0.08 + s * 0.044, 0.018, side * 0.036);
          scaleArmor.rotation.y = side * 0.24;
          group.add(scaleArmor);
        }
      }

      // Glowing molten-orange under-barrel tube magazine
      addAnimatedCoreChamber(group, [0.14, -0.022, 0], {
        length: 0.24,
        radius: 0.018,
        glassTintHex: 0xff5400,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff4500,
        ringHex: 0xff5400,
        ringCount: 3,
        frameHex: 0x92400e,
      });

      addTubeConduit(
        group,
        [
          [-0.08, 0.014, 0.036],
          [0.1, 0.018, 0.04],
          [0.26, 0.012, 0.034],
        ],
        0.005,
        wyvernFire,
        'pulse_emissive'
      );

      addParticleField(group, 0xffbe0b, 0xff4500, 38, {
        xMin: -0.24,
        xMax: 0.44,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 35. CHARGE BUSTER — Omega Rail-Collider
    case 'ultra_chargebuster_omega_collider': {
      const gunmetalMat = createPbrArmorMaterial(0x1e293b, {
        metalness: 0.92,
        roughness: 0.16,
        clearcoat: 0.82,
      });
      const hazardGold = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.85,
      });
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.0);
      const magentaGlow = createBloomEmissiveMaterial(0xff1493, 2.9);

      // 3 floating outer magnetic accelerator rails converging around a crackling cyan-and-magenta plasma sphere
      const railOffsets: [number, number][] = [
        [-0.022, -0.028],
        [-0.022, 0.028],
        [0.018, -0.036],
        [0.018, 0.036],
      ];
      for (let r = 0; r < railOffsets.length; r++) {
        const [ry, rz] = railOffsets[r];
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.014, 0.016),
          r % 2 === 0 ? gunmetalMat : hazardGold
        );
        rail.position.set(0.2, ry, rz);
        group.add(rail);

        const coil = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.006, 0.008),
          r % 2 === 0 ? cyanGlow : magentaGlow
        );
        coil.position.set(0.2, ry, rz * 1.15);
        coil.userData.__ultraRole = 'electric_arc';
        group.add(coil);
      }

      // Central collider chamber + rotary drum housing
      addAnimatedCoreChamber(group, [0.06, 0.008, 0], {
        length: 0.16,
        radius: 0.032,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xff1493,
        ringHex: 0xfbbf24,
        ringCount: 4,
        frameHex: 0xfbbf24,
      });

      // 4 pulsing collider rings down the barrel
      for (let c = 0; c < 4; c++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.024, 0.004, 10, 24),
          c % 2 === 0 ? cyanGlow : magentaGlow
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.14 + c * 0.055, 0.008, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = c;
        group.add(ring);
      }

      addParticleField(group, 0x00f5ff, 0xff1493, 38, {
        xMin: -0.24,
        xMax: 0.44,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 36. AWM — Celestial Void-Star Leviathan
    case 'ultra_awm_voidstar_leviathan': {
      const cosmicIndigo = createPbrArmorMaterial(0x1e1b4b, {
        metalness: 0.88,
        roughness: 0.16,
        clearcoat: 0.88,
      });
      const astralGold = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
      });
      const voidGlow = createBloomEmissiveMaterial(0xa855f7, 3.0);
      const starCyan = createBloomEmissiveMaterial(0x00f5ff, 2.9);

      // Transparent central black-hole sphere with a tilted spinning golden accretion ring
      addAnimatedCoreChamber(group, [0.0, 0.012, 0], {
        length: 0.14,
        radius: 0.03,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0x090514,
        coreSecondaryHex: 0xa855f7,
        ringHex: 0xfbbf24,
        ringCount: 4,
        frameHex: 0xfbbf24,
      });

      // Sculpted 3D golden astral serpent coiling down the fluted sniper barrel
      const serpentPts: [number, number, number][] = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const x = 0.06 + t * 0.38;
        const ang = t * Math.PI * 6;
        serpentPts.push([x, 0.012 + Math.sin(ang) * 0.022, Math.cos(ang) * 0.028]);
      }
      addTubeConduit(group, serpentPts, 0.0085, astralGold, 'pulse_emissive');

      // Sculpted astral serpent head resting on the flank of the handguard
      const serpentHead = buildArticulatedCreatureHead({
        species: 'jade_dragon',
        primaryArmorHex: 0xfbbf24,
        secondaryTrimHex: 0x1e1b4b,
        eyeEmissiveHex: 0x00f5ff,
        scale: 0.72,
        jawOpenRad: 0.3,
      });
      serpentHead.position.set(0.42, 0.008, 0);
      group.add(serpentHead);

      // Cosmic flank fins
      for (let f = 0; f < 6; f++) {
        for (const side of [-1, 1]) {
          const fin = new THREE.Mesh(
            new THREE.BoxGeometry(0.036, 0.012, 0.018),
            f % 2 === 0 ? cosmicIndigo : starCyan
          );
          fin.position.set(-0.18 + f * 0.05, 0.014, side * 0.036);
          group.add(fin);
        }
      }

      addParticleField(group, 0xfbbf24, 0xa855f7, 40, {
        xMin: -0.32,
        xMax: 0.52,
        yMin: -0.14,
        yMax: 0.16,
        zSpread: 0.1,
      });
      return true;
    }

    // 37. DESERT EAGLE — Sovereign Pharaoh Sun-God
    case 'ultra_deagle_pharaoh_sungod': {
      const goldMat = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.96,
        roughness: 0.12,
        clearcoat: 0.9,
      });
      const lapisMat = createPbrArmorMaterial(0x0f172a, {
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.78,
      });
      const cyanRuneGlow = createBloomEmissiveMaterial(0x00f5ff, 3.0);
      const solarGlow = createBloomEmissiveMaterial(0xffbe0b, 3.1);

      // Sculpted 3D Anubis jackal head with glowing cyan eyes on the front slide
      const anubisHead = buildSculptedAnubisHead({
        goldHex: 0xfbbf24,
        obsidianHex: 0x0f172a,
        cyanHex: 0x00f5ff,
      });
      anubisHead.position.set(0.11, 0.012, 0);
      group.add(anubisHead);

      // Glowing golden solar-core chamber inside the slide cutout
      addAnimatedCoreChamber(group, [0.01, 0.014, 0], {
        length: 0.09,
        radius: 0.02,
        glassTintHex: 0xffbe0b,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0x00f5ff,
        ringHex: 0xfbbf24,
        ringCount: 2,
        frameHex: 0xfbbf24,
      });

      // Glowing blue hieroglyphic rune plates along both sides of the heavy slide
      for (let r = 0; r < 5; r++) {
        for (const side of [-1, 1]) {
          const rune = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.012, 0.008),
            r % 2 === 0 ? cyanRuneGlow : solarGlow
          );
          rune.position.set(-0.05 + r * 0.032, 0.016, side * 0.026);
          rune.userData.__ultraRole = 'pulse_emissive';
          group.add(rune);

          const goldRib = new THREE.Mesh(
            new THREE.BoxGeometry(0.01, 0.024, 0.006),
            r % 2 === 0 ? goldMat : lapisMat
          );
          goldRib.position.set(-0.04 + r * 0.032, 0.014, side * 0.024);
          group.add(goldRib);
        }
      }

      addParticleField(group, 0xfbbf24, 0x00f5ff, 28, {
        xMin: -0.14,
        xMax: 0.24,
        yMin: -0.1,
        yMax: 0.12,
        zSpread: 0.08,
      });
      return true;
    }

    // 38. USP-2 — Cyber-Phantom Neon Wraith
    case 'ultra_usp_cyber_wraith': {
      const carbonMat = createPbrArmorMaterial(0x111827, {
        metalness: 0.9,
        roughness: 0.16,
        clearcoat: 0.85,
      });
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.0);
      const magentaGlow = createBloomEmissiveMaterial(0xff1493, 2.9);

      // Faceted crystalline diamond suppressor
      const crystalSuppressor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.15, 6),
        carbonMat
      );
      crystalSuppressor.rotation.z = Math.PI / 2;
      crystalSuppressor.position.set(0.18, 0.014, 0);
      group.add(crystalSuppressor);

      // 8 crystalline facets along the suppressor
      for (let f = 0; f < 8; f++) {
        const side = f % 2 === 0 ? 1 : -1;
        const facet = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.01, 0),
          f % 2 === 0 ? cyanGlow : magentaGlow
        );
        facet.position.set(0.12 + f * 0.018, 0.014, side * 0.02);
        facet.userData.__ultraRole = 'pulse_emissive';
        group.add(facet);
      }

      // 3 floating holographic pink/cyan hex rings around the suppressor
      for (let r = 0; r < 3; r++) {
        const hexRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.022 + r * 0.003, 0.0035, 6, 6),
          r % 2 === 0 ? magentaGlow : cyanGlow
        );
        hexRing.rotation.y = Math.PI / 2;
        hexRing.position.set(0.13 + r * 0.045, 0.014, 0);
        hexRing.userData.__ultraRole = 'sonic_ring';
        hexRing.userData.__baseX = hexRing.position.x;
        hexRing.userData.__ringIndex = r;
        group.add(hexRing);
      }

      // Transparent extended magazine glowing with electric blue lightning
      addAnimatedCoreChamber(group, [-0.02, -0.075, 0], {
        length: 0.11,
        radius: 0.018,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xff1493,
        ringHex: 0x00f5ff,
        ringCount: 2,
        frameHex: 0x111827,
      });

      // 8 sculpted cyber-wraith slide gill fins along left and right slide flanks
      for (let g = 0; g < 4; g++) {
        for (const side of [-1, 1]) {
          const gillFin = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, 0.014, 0.008),
            g % 2 === 0 ? carbonMat : cyanGlow
          );
          gillFin.position.set(-0.04 + g * 0.028, 0.016, side * 0.024);
          gillFin.rotation.y = side * 0.28;
          if (g % 2 !== 0) gillFin.userData.__ultraRole = 'pulse_emissive';
          group.add(gillFin);
        }
      }

      addParticleField(group, 0x00f5ff, 0xff1493, 28, {
        xMin: -0.14,
        xMax: 0.28,
        yMin: -0.14,
        yMax: 0.12,
        zSpread: 0.08,
      });
      return true;
    }

    // 39. FLAMETHROWER — Infernal Salamander Behemoth
    case 'ultra_flamethrower_infernal_salamander': {
      const obsidianMat = createPbrArmorMaterial(0x18110e, {
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.72,
      });
      const brassMat = createPbrArmorMaterial(0xd97706, {
        metalness: 0.92,
        roughness: 0.16,
        clearcoat: 0.8,
      });
      const magmaGlow = createBloomEmissiveMaterial(0xff5400, 3.1);
      const fireYellow = createBloomEmissiveMaterial(0xffbe0b, 3.2);

      // Sculpted 3D roaring salamander/dragon head muzzle with glowing pilot-flame igniters
      const salamanderHead = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0x24140e,
        secondaryTrimHex: 0xd97706,
        eyeEmissiveHex: 0xffbe0b,
        scale: 1.0,
        jawOpenRad: 0.44,
      });
      salamanderHead.position.set(0.28, 0.01, 0);
      group.add(salamanderHead);

      // Dual transparent cylindrical under-frame fuel tanks filled with swirling orange-yellow liquid lava
      for (const side of [-1, 1]) {
        addAnimatedCoreChamber(group, [0.02, -0.055, side * 0.036], {
          length: 0.18,
          radius: 0.026,
          glassTintHex: 0xff5400,
          corePrimaryHex: 0xffbe0b,
          coreSecondaryHex: 0xff3300,
          ringHex: 0xff5400,
          ringCount: 3,
          frameHex: 0xd97706,
        });

        // Pressurized glowing thermal hose from tank to salamander maw
        addTubeConduit(
          group,
          [
            [-0.06, -0.055, side * 0.044],
            [0.12, -0.02, side * 0.046],
            [0.26, 0.008, side * 0.032],
          ],
          0.0065,
          side > 0 ? magmaGlow : fireYellow,
          'pulse_emissive',
          side
        );
      }

      // Dorsal heat-sink plates
      for (let h = 0; h < 6; h++) {
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.014, 0.056),
          h % 2 === 0 ? brassMat : obsidianMat
        );
        plate.position.set(-0.14 + h * 0.048, 0.022, 0);
        group.add(plate);
      }

      addParticleField(group, 0xffbe0b, 0xff4500, 42, {
        xMin: -0.26,
        xMax: 0.46,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.11,
      });
      return true;
    }

    // 40. HEATGUN / PLASMA — Superheated Star-Forge Core
    case 'ultra_heatgun_starforge_core': {
      const titaniumGold = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.86,
      });
      const darkSteel = createPbrArmorMaterial(0x1e1b2e, {
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.76,
      });
      const starCoreGlow = createBloomEmissiveMaterial(0xff5400, 3.1);
      const plasmaViolet = createBloomEmissiveMaterial(0xa855f7, 2.9);

      // Central spherical glass cage housing a swirling purple-and-gold star plasma core
      const cageGlass = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 20, 20),
        createPbrGlassMaterial(0xa855f7, 0.34)
      );
      cageGlass.position.set(0.02, 0.012, 0);
      group.add(cageGlass);

      addAnimatedCoreChamber(group, [0.02, 0.012, 0], {
        length: 0.12,
        radius: 0.032,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xa855f7,
        ringHex: 0xff5400,
        ringCount: 4,
        frameHex: 0xfbbf24,
      });

      // Glowing red-hot coiled heating element barrel
      const coilPts: [number, number, number][] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const x = 0.09 + t * 0.24;
        const a = t * Math.PI * 10;
        coilPts.push([x, 0.012 + Math.sin(a) * 0.02, Math.cos(a) * 0.02]);
      }
      addTubeConduit(group, coilPts, 0.0055, starCoreGlow, 'pulse_emissive');

      // Animated radiator fins along the flanks (12 plates)
      for (let f = 0; f < 6; f++) {
        for (const side of [-1, 1]) {
          const fin = new THREE.Mesh(
            new THREE.BoxGeometry(0.024, 0.022, 0.016),
            f % 2 === 0 ? titaniumGold : f % 3 === 0 ? plasmaViolet : darkSteel
          );
          fin.position.set(-0.14 + f * 0.055, 0.014, side * 0.036);
          fin.rotation.y = side * 0.3;
          if (f % 3 === 0) fin.userData.__ultraRole = 'pulse_emissive';
          group.add(fin);
        }
      }

      addParticleField(group, 0xffbe0b, 0xa855f7, 38, {
        xMin: -0.24,
        xMax: 0.4,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 41. TREATMENT LASER GUN — Valkyrie Nano-Caduceus Ray
    case 'ultra_treatmentlaser_valkyrie_caduceus': {
      const pearlWhite = createPbrArmorMaterial(0xf8fafc, {
        metalness: 0.85,
        roughness: 0.12,
        clearcoat: 0.92,
      });
      const goldMat = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.95,
        roughness: 0.12,
        clearcoat: 0.88,
      });
      const emeraldGlow = createBloomEmissiveMaterial(0x10b981, 3.0);
      const silverMat = createPbrArmorMaterial(0xe2e8f0, { metalness: 0.94, roughness: 0.12 });

      // Translucent emerald crystal angel wings sweeping back from receiver flanks
      const caduceusWings = buildSculptedWingPair({
        primaryFeatherHex: 0x10b981,
        secondaryFeatherHex: 0xfbbf24,
        glowTrimHex: 0x34d399,
        featherPairs: 10,
        wingSpan: 0.92,
        sweepAngle: 0.34,
      });
      caduceusWings.position.set(-0.02, 0.022, 0);
      group.add(caduceusWings);

      // Under-barrel glass cylinder housing a coiled silver medical caduceus snake around a glowing green healing rod
      addAnimatedCoreChamber(group, [0.1, -0.018, 0], {
        length: 0.2,
        radius: 0.022,
        glassTintHex: 0x10b981,
        corePrimaryHex: 0x10b981,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0x34d399,
        ringCount: 3,
        frameHex: 0xfbbf24,
      });

      for (const dir of [-1, 1]) {
        const snakePts: [number, number, number][] = [];
        for (let i = 0; i <= 16; i++) {
          const t = i / 16;
          const x = 0.01 + t * 0.18;
          const a = t * Math.PI * 5 + (dir > 0 ? 0 : Math.PI);
          snakePts.push([x, -0.018 + Math.sin(a) * 0.016, Math.cos(a) * 0.016]);
        }
        addTubeConduit(group, snakePts, 0.0042, dir > 0 ? silverMat : goldMat, 'helix_spiral');
      }

      // Emitter nozzle array
      for (let n = 0; n < 4; n++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.018, 0.0035, 8, 20),
          n % 2 === 0 ? emeraldGlow : pearlWhite
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(0.18 + n * 0.032, 0.012, 0);
        ring.userData.__ultraRole = 'sonic_ring';
        ring.userData.__baseX = ring.position.x;
        ring.userData.__ringIndex = n;
        group.add(ring);
      }

      addParticleField(group, 0x10b981, 0xfbbf24, 34, {
        xMin: -0.22,
        xMax: 0.34,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    // 42. TREATMENT GUN — Aether-Pulse Lifeblood Injector
    case 'ultra_treatmentgun_lifeblood_injector': {
      const chromeMat = createPbrArmorMaterial(0xf1f5f9, {
        metalness: 0.92,
        roughness: 0.14,
        clearcoat: 0.88,
      });
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 3.0);
      const bioGreenGlow = createBloomEmissiveMaterial(0x10b981, 2.9);

      // Central transparent glass chamber containing a pulsing glowing cyan 3D holographic heart
      addAnimatedCoreChamber(group, [0.02, 0.012, 0], {
        length: 0.11,
        radius: 0.026,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0x10b981,
        ringHex: 0x00f5ff,
        ringCount: 3,
        frameHex: 0xf1f5f9,
      });

      const holoHeart = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.018, 1),
        cyanGlow
      );
      holoHeart.position.set(0.02, 0.012, 0);
      holoHeart.userData.__ultraRole = 'spin_core';
      holoHeart.userData.__spinSpeed = 3.2;
      group.add(holoHeart);

      // Glowing green bio-fluid tubes + 12 medical injector ribs wrapping around the exterior to dual emitter muzzle prongs
      for (const side of [-1, 1]) {
        addTubeConduit(
          group,
          [
            [-0.06, 0.008, side * 0.028],
            [0.05, 0.016, side * 0.034],
            [0.16, 0.012, side * 0.024],
          ],
          0.005,
          bioGreenGlow,
          'pulse_emissive',
          side
        );

        for (let r = 0; r < 5; r++) {
          const bioRib = new THREE.Mesh(
            new THREE.BoxGeometry(0.016, 0.018, 0.01),
            r % 2 === 0 ? chromeMat : bioGreenGlow
          );
          bioRib.position.set(-0.04 + r * 0.04, 0.014, side * 0.032);
          bioRib.rotation.y = side * 0.25;
          if (r % 2 !== 0) bioRib.userData.__ultraRole = 'pulse_emissive';
          group.add(bioRib);
        }

        const prong = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.01, 0.012),
          chromeMat
        );
        prong.position.set(0.18, 0.012, side * 0.02);
        group.add(prong);

        const prongTip = new THREE.Mesh(
          new THREE.ConeGeometry(0.006, 0.022, 6),
          cyanGlow
        );
        prongTip.rotation.z = -Math.PI / 2;
        prongTip.position.set(0.22, 0.012, side * 0.02);
        prongTip.userData.__ultraRole = 'pulse_emissive';
        group.add(prongTip);
      }

      addParticleField(group, 0x00f5ff, 0x10b981, 30, {
        xMin: -0.16,
        xMax: 0.28,
        yMin: -0.1,
        yMax: 0.12,
        zSpread: 0.08,
      });
      return true;
    }

    // 43. SHIELD GUN — Aegis Titan Bastion
    case 'ultra_shieldgun_aegis_bastion': {
      const goldArmor = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.95,
        roughness: 0.14,
        clearcoat: 0.88,
      });
      const cobaltArmor = createPbrArmorMaterial(0x1e3a8a, {
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.78,
      });
      const cyanShieldGlow = createBloomEmissiveMaterial(0x00f5ff, 3.0);

      // Sculpted 3D golden lion head at the muzzle
      const lionHead = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0xfbbf24,
        secondaryTrimHex: 0x1e3a8a,
        eyeEmissiveHex: 0x00f5ff,
        scale: 0.88,
        jawOpenRad: 0.35,
      });
      lionHead.position.set(0.18, 0.008, 0);
      group.add(lionHead);

      // Sculpted golden lion mane plates radiating around the receiver flanks
      for (let m = 0; m < 8; m++) {
        const side = m % 2 === 0 ? 1 : -1;
        const manePlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, 0.018, 0.016),
          m % 3 === 0 ? cobaltArmor : goldArmor
        );
        manePlate.position.set(0.12 - (m >> 1) * 0.025, 0.012 + (m % 3 - 1) * 0.014, side * 0.038);
        manePlate.rotation.y = side * 0.35;
        group.add(manePlate);
      }

      // Projected buzzing translucent cyan hexagonal energy riot-shield barrier flanking the front guard
      const shieldGlass = createPbrGlassMaterial(0x00f5ff, 0.28);
      for (const side of [-1, 1]) {
        const hexPanel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.058, 0.058, 0.006, 6),
          shieldGlass
        );
        hexPanel.rotation.z = Math.PI / 2;
        hexPanel.position.set(0.16, 0.005, side * 0.068);
        group.add(hexPanel);

        const hexFrame = new THREE.Mesh(
          new THREE.TorusGeometry(0.058, 0.004, 6, 6),
          cyanShieldGlow
        );
        hexFrame.rotation.y = Math.PI / 2;
        hexFrame.position.set(0.16, 0.005, side * 0.068);
        hexFrame.userData.__ultraRole = 'pulse_emissive';
        group.add(hexFrame);
      }

      addAnimatedCoreChamber(group, [0.0, 0.008, 0], {
        length: 0.11,
        radius: 0.024,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xfbbf24,
        ringCount: 3,
        frameHex: 0xfbbf24,
      });

      addParticleField(group, 0x00f5ff, 0xfbbf24, 34, {
        xMin: -0.2,
        xMax: 0.34,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.12,
      });
      return true;
    }

    // 44. CROSSBOW — Astral Phoenix Star-Bow
    case 'ultra_crossbow_astral_phoenix': {
      const goldMat = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.95,
        roughness: 0.12,
        clearcoat: 0.88,
      });
      const solarFireGlow = createBloomEmissiveMaterial(0xff5400, 3.1);
      const cyanStarGlow = createBloomEmissiveMaterial(0x00f5ff, 3.0);

      // 3D sculpted flaming golden-and-crimson phoenix wings forming the left and right bow limbs
      const phoenixWings = buildSculptedWingPair({
        primaryFeatherHex: 0xfbbf24,
        secondaryFeatherHex: 0xff5400,
        glowTrimHex: 0x00f5ff,
        featherPairs: 14,
        wingSpan: 1.25,
        sweepAngle: 0.25,
      });
      phoenixWings.position.set(0.18, 0.014, 0);
      group.add(phoenixWings);

      // Glowing cyan laser bowstring spanning from left wing tip to right wing tip
      addTubeConduit(
        group,
        [
          [0.14, 0.014, -0.14],
          [0.02, 0.014, 0],
          [0.14, 0.014, 0.14],
        ],
        0.0038,
        cyanStarGlow,
        'electric_arc'
      );

      // Loaded plasma-charged astral bolt crackling with electric arcs along the flight track
      const plasmaBolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.28, 10),
        solarFireGlow
      );
      plasmaBolt.rotation.z = Math.PI / 2;
      plasmaBolt.position.set(0.16, 0.016, 0);
      plasmaBolt.userData.__ultraRole = 'pulse_emissive';
      group.add(plasmaBolt);

      const boltHead = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.036, 6), cyanStarGlow);
      boltHead.rotation.z = -Math.PI / 2;
      boltHead.position.set(0.31, 0.016, 0);
      boltHead.userData.__ultraRole = 'pulse_emissive';
      group.add(boltHead);

      // Central solar phoenix core
      addAnimatedCoreChamber(group, [0.02, 0.008, 0], {
        length: 0.11,
        radius: 0.024,
        glassTintHex: 0xff5400,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0x00f5ff,
        ringHex: 0xfbbf24,
        ringCount: 3,
        frameHex: 0xfbbf24,
      });

      addParticleField(group, 0xffbe0b, 0x00f5ff, 38, {
        xMin: -0.24,
        xMax: 0.38,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.16,
      });
      return true;
    }

    // 45. FGL-24 — Void-Storm Hydra Launcher
    case 'ultra_fgl24_voidstorm_hydra': {
      const darkMatterMat = createPbrArmorMaterial(0x160d29, {
        metalness: 0.9,
        roughness: 0.18,
        clearcoat: 0.82,
      });
      const violetGlow = createBloomEmissiveMaterial(0xa855f7, 3.1);
      const magentaGlow = createBloomEmissiveMaterial(0xec4899, 2.9);

      // Three sculpted 3D mechanical Hydra dragon heads arranged around the triple-barrel muzzle cluster
      const hydraOffsets: [number, number][] = [
        [0.01, -0.032],
        [0.01, 0.032],
        [-0.016, 0],
      ];
      for (const [hy, hz] of hydraOffsets) {
        const hydraHead = buildArticulatedCreatureHead({
          species: 'dragon',
          primaryArmorHex: 0x1e1035,
          secondaryTrimHex: 0xa855f7,
          eyeEmissiveHex: 0xec4899,
          scale: 0.68,
          jawOpenRad: 0.36,
        });
        hydraHead.position.set(0.28, hy, hz);
        group.add(hydraHead);
      }

      // Rotating translucent purple crystal drum chamber crackling with internal violet lightning
      addAnimatedCoreChamber(group, [0.02, 0.004, 0], {
        length: 0.16,
        radius: 0.038,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0xa855f7,
        coreSecondaryHex: 0xec4899,
        ringHex: 0xe879f9,
        ringCount: 4,
        frameHex: 0x160d29,
      });

      for (let c = 0; c < 6; c++) {
        const ang = (c / 6) * Math.PI * 2;
        const cell = new THREE.Mesh(
          new THREE.CylinderGeometry(0.01, 0.01, 0.14, 8),
          c % 2 === 0 ? violetGlow : magentaGlow
        );
        cell.rotation.z = Math.PI / 2;
        cell.position.set(0.02, 0.004 + Math.sin(ang) * 0.026, Math.cos(ang) * 0.026);
        cell.userData.__ultraRole = 'pulse_emissive';
        group.add(cell);
      }

      addParticleField(group, 0xa855f7, 0xec4899, 40, {
        xMin: -0.28,
        xMax: 0.42,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.11,
      });
      return true;
    }

    // 46. AUG — Cyber-Valkyrie Chrono-Core (AAA Pearl & Gold Fuselage Armor + Swarovski Bezels + Valkyrie Wings)
    case 'ultra_aug_valkyrie_chronocore': {
      const pearlWhite = WEAPON_PBR.ultraPearl;
      const goldMat = WEAPON_PBR.ultraGoldFiligree;
      const damascusMat = WEAPON_PBR.ultraDamascus;
      const cyanGlow = createBloomEmissiveMaterial(0x00f5ff, 2.75);

      // Sculpted 3D cambered golden Valkyrie wings sweeping sleekly along the pearl bullpup frame
      const valkyrieWings = buildSculptedWingPair({
        primaryFeatherHex: 0xd4a43a,
        secondaryFeatherHex: 0xf1f5f9,
        glowTrimHex: 0x00f5ff,
        featherPairs: 9,
        wingSpan: 0.80,
        sweepAngle: 0.40,
      });
      valkyrieWings.position.set(0.015, 0.018, 0);
      group.add(valkyrieWings);

      // Sculpted beveled Valkyrie pearl fuselage plates & gilded crest cheeks
      const fuselageGeo = extrudeUltraProfileZ(
        'aug_valkyrie_fuselage',
        [
          [-0.255, -0.028],
          [0.155, -0.014],
          [0.175, 0.014],
          [0.125, 0.032],
          [-0.225, 0.03],
          [-0.265, 0.0],
        ],
        0.010,
        0.0022
      );
      const crestTrimGeo = extrudeUltraProfileZ(
        'aug_valkyrie_crest_trim',
        [
          [-0.08, 0.016],
          [0.13, 0.02],
          [0.145, 0.032],
          [-0.06, 0.032],
        ],
        0.006,
        0.0014
      );
      const valkyrieFeatherVentGeo = extrudeUltraProfileZ(
        'aug_valkyrie_feather_vent',
        [
          [-0.016, -0.004],
          [0.016, 0.003],
          [0.012, 0.008],
          [-0.018, 0.001],
        ],
        0.0038,
        0.0008
      );
      const buttHeelWingGeo = extrudeUltraProfileZ(
        'aug_valkyrie_butt_heel',
        [
          [-0.292, -0.036],
          [-0.245, -0.026],
          [-0.238, 0.028],
          [-0.282, 0.022],
        ],
        0.008,
        0.0016
      );
      for (const side of [-1, 1]) {
        const plate = new THREE.Mesh(fuselageGeo, pearlWhite);
        plate.position.set(0, 0, side * 0.025);
        group.add(plate);

        const trim = new THREE.Mesh(crestTrimGeo, goldMat);
        trim.position.set(0, 0, side * 0.032);
        group.add(trim);

        const buttWing = new THREE.Mesh(buttHeelWingGeo, goldMat);
        buttWing.position.set(0, 0, side * 0.026);
        group.add(buttWing);

        // Recessed luminous cyan feather-vent louvers stepping down the pearl fuselage
        for (let fv = 0; fv < 4; fv++) {
          const vent = new THREE.Mesh(valkyrieFeatherVentGeo, cyanGlow);
          vent.position.set(-0.045 + fv * 0.052, 0.006, side * 0.0315);
          vent.userData.__ultraRole = 'pulse_emissive';
          group.add(vent);
        }

        addTubeConduit(
          group,
          [
            [-0.22, 0.01, side * 0.034],
            [-0.04, 0.018, side * 0.036],
            [0.15, 0.014, side * 0.033],
          ],
          0.0036,
          cyanGlow,
          'pulse_emissive',
          side
        );
      }

      // Open-top gilded Valkyrie optic cheek brows flanking the Swarovski scope tube (lenses 100% clear)
      addMythicOpticCheekShroud(
        group,
        'aug_valkyrie_optic',
        0.018,
        0.062,
        0.021,
        pearlWhite,
        cyanGlow
      );

      // Gilded bezel collars around the integral Swarovski scope tube (lenses remain 100% clear)
      for (const sx of [-0.03, 0.065]) {
        const scopeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.0165, 0.0028, 8, 22), goldMat);
        scopeCollar.rotation.y = Math.PI / 2;
        scopeCollar.position.set(sx, 0.078, 0);
        group.add(scopeCollar);
      }

      // Machined gold folding-foregrip knuckle collar & fuselage hex fasteners
      const foregripCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.0155, 0.0028, 8, 20),
        goldMat
      );
      foregripCollar.rotation.x = Math.PI / 2;
      foregripCollar.position.set(0.145, -0.024, 0);
      group.add(foregripCollar);

      addMythicArmorRivets(
        group,
        [
          [-0.22, 0.022],
          [-0.08, 0.024],
          [0.04, 0.024],
          [0.135, 0.022],
          [-0.22, -0.014],
          [0.11, -0.008],
        ],
        0.034,
        goldMat
      );

      // Fluted golden Valkyrie spear-tip muzzle crown
      const spearMuzzle = new THREE.Mesh(
        latheUltraX(
          'aug_valkyrie_muzzle',
          [
            [0.01, -0.03],
            [0.017, -0.022],
            [0.014, 0.0],
            [0.02, 0.018],
            [0.015, 0.036],
            [0.01, 0.042],
          ],
          22
        ),
        goldMat
      );
      spearMuzzle.position.set(0.315, 0.01, 0);
      group.add(spearMuzzle);

      // Transparent rear buttstock window housing animated ticking cyan-and-gold clockwork gears
      addAnimatedCoreChamber(group, [-0.14, 0.01, 0], {
        length: 0.13,
        radius: 0.026,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xfbbf24,
        ringCount: 3,
        frameHex: 0xfbbf24,
      });

      // Multi-ring spinning chrono dials recessed on both flanks of the rear core
      for (const side of [-1, 1]) {
        for (let g = 0; g < 3; g++) {
          const dial = new THREE.Mesh(
            new THREE.TorusGeometry(0.015 - g * 0.003, 0.0026, 8, 20),
            g === 1 ? cyanGlow : g === 0 ? goldMat : damascusMat
          );
          dial.position.set(-0.18 + g * 0.032, 0.012, side * 0.031);
          dial.userData.__ultraRole = 'whirlpool_spin';
          dial.userData.__spinSpeed = (g % 2 === 0 ? 1 : -1) * 3.4;
          group.add(dial);
        }
      }

      addParticleField(group, 0x00f5ff, 0xfbbf24, 34, {
        xMin: -0.28,
        xMax: 0.36,
        yMin: -0.14,
        yMax: 0.15,
        zSpread: 0.09,
      });
      return true;
    }

    // 47. G36 — Infernal Behemoth Hell-Rail (AAA Beveled Obsidian Hell-Plates + Dual-Flank Magma Conduits + Dragon Head)
    case 'ultra_g36_infernal_hellrail': {
      const obsidianMat = WEAPON_PBR.ultraObsidian;
      const damascusMat = WEAPON_PBR.ultraDamascus;
      const copperMat = WEAPON_PBR.ultraCopperCoil;
      const lavaGlow = createBloomEmissiveMaterial(0xff5400, 2.7);
      const fireGold = createBloomEmissiveMaterial(0xffbe0b, 2.85);

      // Sculpted 3D dragon head muzzle with glowing molten eyes & open jaws
      const hellDragon = buildArticulatedCreatureHead({
        species: 'dragon',
        primaryArmorHex: 0x1f1412,
        secondaryTrimHex: 0xc2410c,
        eyeEmissiveHex: 0xffbe0b,
        scale: 0.9,
        jawOpenRad: 0.38,
      });
      hellDragon.position.set(0.26, 0.008, 0);
      group.add(hellDragon);

      // Transparent central receiver window exposing a burning orange-red magma core
      addAnimatedCoreChamber(group, [0.02, 0.01, 0], {
        length: 0.14,
        radius: 0.026,
        glassTintHex: 0xff5400,
        corePrimaryHex: 0xffbe0b,
        coreSecondaryHex: 0xff3300,
        ringHex: 0xff5400,
        ringCount: 3,
        frameHex: 0x171110,
      });

      // Sculpted beveled interlocking obsidian hell-plate armor ribs along G36 handguard & carry-handle flanks (dual optic stays 100% open!)
      const hellRibGeo = extrudeUltraProfileZ(
        'g36_infernal_rib',
        [
          [-0.024, -0.016],
          [0.022, -0.012],
          [0.032, 0.016],
          [-0.012, 0.022],
        ],
        0.010,
        0.0022
      );
      const handleFlankGeo = extrudeUltraProfileZ(
        'g36_infernal_handle_flank',
        [
          [-0.14, 0.044],
          [0.14, 0.044],
          [0.155, 0.058],
          [-0.125, 0.058],
        ],
        0.007,
        0.0015
      );

      const forgeVentFinGeo = extrudeUltraProfileZ(
        'g36_infernal_forge_vent',
        [
          [-0.016, -0.004],
          [0.014, 0.001],
          [0.018, 0.007],
          [-0.012, 0.003],
        ],
        0.0045,
        0.0009
      );
      const stockSpineArmorGeo = extrudeUltraProfileZ(
        'g36_infernal_stock_spine',
        [
          [-0.325, -0.022],
          [-0.17, -0.012],
          [-0.165, 0.022],
          [-0.312, 0.012],
        ],
        0.0085,
        0.0017
      );
      const magWellFrameGeo = extrudeUltraProfileZ(
        'g36_infernal_mag_frame',
        [
          [-0.008, -0.048],
          [0.068, -0.044],
          [0.064, -0.01],
          [-0.004, -0.014],
        ],
        0.007,
        0.0014
      );

      for (const side of [-1, 1]) {
        const handleFlank = new THREE.Mesh(handleFlankGeo, damascusMat);
        handleFlank.position.set(0.01, 0.0, side * 0.022);
        group.add(handleFlank);

        const stockSpine = new THREE.Mesh(stockSpineArmorGeo, obsidianMat);
        stockSpine.position.set(0, 0, side * 0.024);
        group.add(stockSpine);

        const magFrame = new THREE.Mesh(magWellFrameGeo, copperMat);
        magFrame.position.set(0, 0, side * 0.027);
        group.add(magFrame);

        for (let i = 0; i < 5; i++) {
          const rib = new THREE.Mesh(hellRibGeo, i % 2 === 0 ? obsidianMat : damascusMat);
          rib.position.set(-0.12 + i * 0.078, 0.012, side * 0.031);
          group.add(rib);

          // Sculpted beveled forge-vent ember fin recessed cleanly inside each hell-rib
          const emberFin = new THREE.Mesh(
            forgeVentFinGeo,
            i % 2 === 0 ? fireGold : lavaGlow
          );
          emberFin.position.set(-0.12 + i * 0.078, 0.014, side * 0.0355);
          emberFin.userData.__ultraRole = 'pulse_emissive';
          group.add(emberFin);
        }

        // Twin braided magma energy conduits on BOTH flanks
        addTubeConduit(
          group,
          [
            [-0.16, 0.016, side * 0.035],
            [0.04, 0.022, side * 0.039],
            [0.24, 0.012, side * 0.033],
          ],
          0.0045,
          fireGold,
          'pulse_emissive',
          side
        );
      }

      // Open-top dragon-crest cheek shrouds flanking the G36 dual-optic bridge (optics 100% clear!)
      addMythicOpticCheekShroud(
        group,
        'g36_infernal_optic',
        0.012,
        0.056,
        0.023,
        obsidianMat,
        lavaGlow
      );

      // Forged copper hex studs anchoring each hell-rib & folding-stock armor plate
      addMythicArmorRivets(
        group,
        [
          [-0.12, 0.022],
          [-0.042, 0.022],
          [0.036, 0.022],
          [0.114, 0.022],
          [0.192, 0.022],
          [-0.21, 0.01],
          [-0.285, 0.004],
        ],
        0.037,
        copperMat
      );

      // Forged copper-iron infernal barrel heat-collar
      const barrelCollar = new THREE.Mesh(
        latheUltraX(
          'g36_infernal_collar',
          [
            [0.012, -0.028],
            [0.02, -0.02],
            [0.017, 0.0],
            [0.022, 0.018],
            [0.014, 0.028],
          ],
          22
        ),
        copperMat
      );
      barrelCollar.position.set(0.35, 0.008, 0);
      group.add(barrelCollar);

      addParticleField(group, 0xffbe0b, 0xff4500, 36, {
        xMin: -0.26,
        xMax: 0.42,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 48. GROZA — Thunder-God Raijin Storm-Core (AAA Storm-Indigo Cowling + Lathed Taiko Drums + Copper Coils)
    case 'ultra_groza_raijin_stormcore': {
      const stormIndigoMat = WEAPON_PBR.ultraStormIndigo;
      const copperCoilMat = WEAPON_PBR.ultraCopperCoil;
      const goldMat = WEAPON_PBR.ultraGoldFiligree;
      const lightningCyan = createBloomEmissiveMaterial(0x00f5ff, 2.8);
      const thunderGold = createBloomEmissiveMaterial(0xfbbf24, 2.7);

      // Contained transparent glass plasma suppressor cylinder crackling with blue-white lightning
      addAnimatedCoreChamber(group, [0.22, 0.015, 0], {
        length: 0.14,
        radius: 0.023,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0x00f5ff,
        ringCount: 4,
        frameHex: 0xd97706,
      });

      // Heavy spun-copper electromagnetic induction coils wrapping the suppressor & bullpup front
      for (let c = 0; c < 7; c++) {
        const coil = new THREE.Mesh(
          new THREE.TorusGeometry(0.0265, 0.0046, 10, 24),
          c % 2 === 0 ? copperCoilMat : lightningCyan
        );
        coil.rotation.y = Math.PI / 2;
        coil.position.set(0.11 + c * 0.026, 0.012, 0);
        if (c % 2 !== 0) {
          coil.userData.__ultraRole = 'sonic_ring';
          coil.userData.__baseX = coil.position.x;
          coil.userData.__ringIndex = c;
        }
        group.add(coil);
      }

      // Copper-ringed Tesla emitter crown on suppressor tip
      const teslaCrown = new THREE.Mesh(
        latheUltraX(
          'groza_raijin_tesla_crown',
          [
            [0.016, -0.024],
            [0.026, -0.016],
            [0.022, 0.0],
            [0.028, 0.014],
            [0.018, 0.028],
          ],
          20
        ),
        copperCoilMat
      );
      teslaCrown.position.set(0.305, 0.012, 0);
      group.add(teslaCrown);

      // Sculpted storm-indigo bullpup cowling & carry-handle flank armor
      const bullpupCowlingGeo = extrudeUltraProfileZ(
        'groza_raijin_cowling',
        [
          [-0.21, -0.024],
          [0.085, -0.018],
          [0.105, 0.018],
          [0.065, 0.034],
          [-0.19, 0.032],
          [-0.225, 0.004],
        ],
        0.009,
        0.002
      );
      const taikoRimGeo = latheUltraX(
        'groza_raijin_taiko_shell',
        [
          [0.018, -0.008],
          [0.026, -0.005],
          [0.027, 0.005],
          [0.018, 0.008],
        ],
        20
      );

      const bullpupMagShroudGeo = extrudeUltraProfileZ(
        'groza_raijin_mag_shroud',
        [
          [-0.185, -0.056],
          [-0.105, -0.054],
          [-0.098, -0.012],
          [-0.18, -0.014],
        ],
        0.008,
        0.0016
      );
      const stormCapacitorGeo = extrudeUltraProfileZ(
        'groza_raijin_capacitor',
        [
          [-0.014, -0.004],
          [0.014, -0.004],
          [0.01, 0.006],
          [-0.01, 0.006],
        ],
        0.004,
        0.0008
      );

      // Sculpted Raijin Taiko thunder drums on receiver flanks + spinning golden tomoe rings + lightning arcs
      for (const side of [-1, 1]) {
        const cowling = new THREE.Mesh(bullpupCowlingGeo, stormIndigoMat);
        cowling.position.set(0, 0, side * 0.026);
        group.add(cowling);

        const magShroud = new THREE.Mesh(bullpupMagShroudGeo, goldMat);
        magShroud.position.set(0, 0, side * 0.026);
        group.add(magShroud);

        // Recessed storm-capacitor vents along the bullpup upper cowling
        for (let sc = 0; sc < 3; sc++) {
          const cap = new THREE.Mesh(stormCapacitorGeo, sc === 1 ? thunderGold : lightningCyan);
          cap.position.set(-0.145 + sc * 0.052, 0.026, side * 0.0315);
          cap.userData.__ultraRole = 'pulse_emissive';
          group.add(cap);
        }

        const drumShell = new THREE.Mesh(taikoRimGeo, stormIndigoMat);
        drumShell.rotation.y = Math.PI / 2;
        drumShell.position.set(-0.04, 0.014, side * 0.034);
        group.add(drumShell);

        const drumBezel = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0032, 8, 22), goldMat);
        drumBezel.position.set(-0.04, 0.014, side * 0.041);
        group.add(drumBezel);

        const drumSymbol = new THREE.Mesh(
          new THREE.TorusGeometry(0.014, 0.0032, 8, 18),
          thunderGold
        );
        drumSymbol.position.set(-0.04, 0.014, side * 0.043);
        drumSymbol.userData.__ultraRole = 'spin_core';
        group.add(drumSymbol);

        addTubeConduit(
          group,
          [
            [-0.16, 0.014, side * 0.033],
            [0.02, 0.022, side * 0.042],
            [0.22, 0.014, side * 0.034],
          ],
          0.0044,
          lightningCyan,
          'electric_arc',
          side
        );
      }

      // Twin dorsal Tesla arc-horn cheek shrouds bracketing the carry handle (sightline 100% open)
      addMythicOpticCheekShroud(
        group,
        'groza_raijin_handle',
        -0.018,
        0.046,
        0.022,
        copperCoilMat,
        lightningCyan
      );

      // Machined copper hex bolts anchoring the storm cowling & magwell
      addMythicArmorRivets(
        group,
        [
          [-0.185, 0.024],
          [-0.095, 0.024],
          [0.035, 0.024],
          [0.075, 0.014],
          [-0.16, -0.038],
          [-0.12, -0.038],
        ],
        0.033,
        copperCoilMat
      );

      addParticleField(group, 0x00f5ff, 0xfbbf24, 36, {
        xMin: -0.24,
        xMax: 0.36,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 49. KINGFISHER — HALCYON LEVIATHAN (Faithful Concept-Art Recovery: 3D Sculpted Kingfisher Avian Head + Twin Brushed-Silver Diving Beak + Cyan-Fluted Barrel + Layered 3D Emerald/Silver Feathers + Dark Billet Titanium Receiver)
    case 'ultra_kingfisher_halcyon_leviathan': {
      const emeraldAnodized = WEAPON_PBR.ultraHalcyonEmerald;
      const deepTealCarapace = createPbrArmorMaterial(0x074d45, {
        metalness: 0.84,
        roughness: 0.24,
        clearcoat: 0.65,
      });
      const brushedSilver = createPbrArmorMaterial(0xdbe6ec, {
        metalness: 0.93,
        roughness: 0.18,
        clearcoat: 0.42,
      });
      const darkTitanium = WEAPON_PBR.ultraDamascus;
      const cyanGlow = createBloomEmissiveMaterial(0x00f5e0, 2.35);

      // 1. HERO CENTERPIECE: Sculpted 3D Kingfisher Avian Head & Forend Carapace (true multi-station loft rotated along +X muzzle)
      const birdSkullGeo = buildLoftedGeometry(
        'kf_halcyon_3d_avian_skull',
        [
          { z: 0.115, ring: makeContouredRing(0.0295, -0.014, 0.044, { topBevel: 0.38, bottomBevel: 0.28, topTaper: 0.84, domeHeight: 0.008, samples: 24 }) },
          { z: 0.185, ring: makeContouredRing(0.0315, -0.012, 0.049, { topBevel: 0.42, bottomBevel: 0.30, topTaper: 0.80, domeHeight: 0.011, sideBulge: 0.0025, samples: 24 }) },
          { z: 0.255, ring: makeContouredRing(0.0300, -0.008, 0.046, { topBevel: 0.44, bottomBevel: 0.32, topTaper: 0.74, domeHeight: 0.009, samples: 24 }) },
          { z: 0.325, ring: makeContouredRing(0.0255, -0.002, 0.038, { topBevel: 0.46, bottomBevel: 0.34, topTaper: 0.66, domeHeight: 0.006, samples: 24 }) },
          { z: 0.388, ring: makeContouredRing(0.0195, 0.006, 0.030, { topBevel: 0.46, bottomBevel: 0.36, topTaper: 0.58, domeHeight: 0.004, samples: 24 }) },
        ],
        { creaseAngleDeg: 52, tileMeters: 0.18, capBevel: 0.0018 }
      ).clone();
      birdSkullGeo.rotateY(Math.PI / 2); // Map loft +Z -> Ultra +X (muzzle forward)
      const birdSkull = new THREE.Mesh(birdSkullGeo, emeraldAnodized);
      birdSkull.name = 'HalcyonAvianHeadCarapace';
      group.add(birdSkull);

      // Sculpted brushed-silver upper beak crown & lower diving-beak jaw framing the glowing cyan fluted match barrel (bore 100% open!)
      const upperBeakGeo = buildLoftedGeometry(
        'kf_halcyon_3d_upper_beak',
        [
          { z: 0.275, ring: makeContouredRing(0.0195, 0.028, 0.044, { topBevel: 0.34, bottomBevel: 0.18, topTaper: 0.62, domeHeight: 0.005, samples: 18 }) },
          { z: 0.375, ring: makeContouredRing(0.0145, 0.026, 0.040, { topBevel: 0.36, bottomBevel: 0.18, topTaper: 0.54, domeHeight: 0.004, samples: 18 }) },
          { z: 0.465, ring: makeContouredRing(0.0095, 0.025, 0.034, { topBevel: 0.40, bottomBevel: 0.18, topTaper: 0.46, domeHeight: 0.003, samples: 18 }) },
          { z: 0.545, ring: makeContouredRing(0.0035, 0.023, 0.028, { topBevel: 0.42, bottomBevel: 0.20, topTaper: 0.40, samples: 18 }) },
        ],
        { creaseAngleDeg: 40, tileMeters: 0.14, capBevel: 0.0008 }
      ).clone();
      upperBeakGeo.rotateY(Math.PI / 2);
      const upperBeak = new THREE.Mesh(upperBeakGeo, brushedSilver);
      upperBeak.name = 'HalcyonUpperBeak';
      group.add(upperBeak);

      const lowerBeakGeo = buildLoftedGeometry(
        'kf_halcyon_3d_lower_beak',
        [
          { z: 0.285, ring: makeContouredRing(0.0175, -0.006, 0.008, { topBevel: 0.18, bottomBevel: 0.36, bottomTaper: 0.62, samples: 18 }) },
          { z: 0.385, ring: makeContouredRing(0.0130, 0.000, 0.010, { topBevel: 0.18, bottomBevel: 0.38, bottomTaper: 0.54, samples: 18 }) },
          { z: 0.468, ring: makeContouredRing(0.0080, 0.004, 0.011, { topBevel: 0.18, bottomBevel: 0.40, bottomTaper: 0.46, samples: 18 }) },
          { z: 0.528, ring: makeContouredRing(0.0030, 0.007, 0.011, { topBevel: 0.20, bottomBevel: 0.42, bottomTaper: 0.40, samples: 18 }) },
        ],
        { creaseAngleDeg: 40, tileMeters: 0.14, capBevel: 0.0008 }
      ).clone();
      lowerBeakGeo.rotateY(Math.PI / 2);
      const lowerBeak = new THREE.Mesh(lowerBeakGeo, brushedSilver);
      lowerBeak.name = 'HalcyonLowerBeak';
      group.add(lowerBeak);

      // Glowing cyan fluted barrel core visible right between the open silver diving-beak mandibles
      const cyanFlutedBarrel = new THREE.Mesh(
        latheUltraX(
          'kf_halcyon_cyan_barrel',
          [
            [0.0118, 0.35],
            [0.0124, 0.42],
            [0.0116, 0.50],
            [0.0128, 0.555],
            [0.0105, 0.575],
          ],
          20
        ),
        cyanGlow
      );
      cyanFlutedBarrel.position.set(0, 0.016, 0);
      cyanFlutedBarrel.userData.__ultraRole = 'pulse_emissive';
      group.add(cyanFlutedBarrel);

      // 2. Piercing Glowing Cyan Kingfisher Avian Eyes + Brushed-Silver Brow Ridges + Layered 3D Swept Feathers
      const largeFeatherGeo = buildSculptedFeatherBladeGeometry('kf_halcyon_3d_feather_lg', 0.155, 0.022, 0.0052, 0.011, 0.008);
      const midFeatherGeo = buildSculptedFeatherBladeGeometry('kf_halcyon_3d_feather_md', 0.115, 0.018, 0.0044, 0.009, 0.006);
      const crestFeatherGeo = buildSculptedFeatherBladeGeometry('kf_halcyon_3d_feather_cr', 0.088, 0.015, 0.0038, 0.008, 0.005);

      for (const side of [-1, 1]) {
        // Fierce Kingfisher glowing cyan eye + brushed-silver angular brow ridge
        const eyeBrow = new THREE.Mesh(
          extrudeUltraProfileZ(
            'kf_halcyon_brow',
            [
              [0.215, 0.032],
              [0.295, 0.027],
              [0.278, 0.038],
              [0.205, 0.042],
            ],
            0.006,
            0.0014
          ),
          brushedSilver
        );
        eyeBrow.position.set(0, 0, side * 0.0295);
        group.add(eyeBrow);

        const eyeOrb = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 14, 12), cyanGlow);
        eyeOrb.scale.set(1.45, 0.78, 0.65);
        eyeOrb.position.set(0.256, 0.024, side * 0.0305);
        eyeOrb.rotation.z = -0.18;
        eyeOrb.userData.__ultraRole = 'pulse_emissive';
        group.add(eyeOrb);

        // Swept crown crest feathers trailing off the back of the Kingfisher bird head
        for (let c = 0; c < 4; c++) {
          const crest = new THREE.Mesh(
            crestFeatherGeo,
            c % 2 === 0 ? emeraldAnodized : brushedSilver
          );
          crest.position.set(0.22 - c * 0.024, 0.044 - c * 0.003, side * (0.022 + c * 0.002));
          crest.rotation.set(side * 0.16, side * (0.14 + c * 0.04), 0.18 - c * 0.05);
          group.add(crest);
        }

        // Sleek swept layered emerald & silver Halcyon wing plumes tightly hugging the receiver flanks (keeps optic 100% unobstructed!)
        for (let f = 0; f < 6; f++) {
          const t = f / 5;
          const plume = new THREE.Mesh(
            f < 3 ? largeFeatherGeo : midFeatherGeo,
            f % 3 === 0 ? brushedSilver : f % 2 === 0 ? emeraldAnodized : deepTealCarapace
          );
          plume.position.set(
            0.105 - f * 0.026,
            0.028 - t * 0.012,
            side * (0.029 + f * 0.0018)
          );
          plume.rotation.set(
            side * (0.12 + t * 0.12),
            side * (0.12 + t * 0.06),
            0.14 - t * 0.22
          );
          group.add(plume);
        }

        // Lower emerald-silver cheek plates flanking the billet lower & speed magwell
        const magCollar = new THREE.Mesh(
          extrudeUltraProfileZ(
            'kf_halcyon_mag_collar_v2',
            [
              [0.010, -0.058],
              [0.098, -0.054],
              [0.094, -0.016],
              [0.014, -0.018],
            ],
            0.0065,
            0.0014
          ),
          darkTitanium
        );
        magCollar.position.set(0, 0, side * 0.027);
        group.add(magCollar);

        // Sleek recessed glowing cyan witness core trim flush along the dark titanium magazine
        const magGlowStrip = new THREE.Mesh(
          new THREE.BoxGeometry(0.0065, 0.052, 0.0028),
          cyanGlow
        );
        magGlowStrip.position.set(0.050, -0.108, side * 0.0152);
        magGlowStrip.rotation.z = 0.14;
        magGlowStrip.userData.__ultraRole = 'pulse_emissive';
        group.add(magGlowStrip);

        // Swept emerald & brushed-silver tail feathers fairing the PDW stock
        for (let s = 0; s < 3; s++) {
          const tailFeather = new THREE.Mesh(
            midFeatherGeo,
            s === 1 ? brushedSilver : emeraldAnodized
          );
          tailFeather.position.set(-0.165 - s * 0.028, 0.018 - s * 0.008, side * (0.023 + s * 0.0015));
          tailFeather.rotation.set(side * 0.08, side * 0.08, 0.08 - s * 0.10);
          group.add(tailFeather);
        }

        // Clean restrained glowing cyan avian-vein conduit along beak-to-receiver seam
        addTubeConduit(
          group,
          [
            [-0.105, 0.012, side * 0.029],
            [0.085, 0.016, side * 0.031],
            [0.245, 0.014, side * 0.031],
            [0.375, 0.014, side * 0.022],
          ],
          0.0028,
          cyanGlow,
          'pulse_emissive',
          side
        );
      }

      // 3. Recessed Clear Glass Cyan-Plasma Reactor Chamber inside the Billet Upper Window
      addAnimatedCoreChamber(group, [0.018, 0.016, 0], {
        length: 0.108,
        radius: 0.021,
        glassTintHex: 0x00f5e0,
        corePrimaryHex: 0x00f5e0,
        coreSecondaryHex: 0x067f68,
        ringHex: 0xdbe6ec,
        ringCount: 3,
        frameHex: 0x142228,
      });

      // 4. Open-Top Sculpted Emerald & Brushed-Silver Precision Optic Shroud (100% clear sight window!)
      addMythicOpticCheekShroud(
        group,
        'kf_halcyon_optic_v2',
        0.006,
        0.056,
        0.023,
        emeraldAnodized,
        cyanGlow
      );

      // 5. Brushed-Silver Halcyon Muzzle Collar Ring (leaves bore 100% open)
      const halcyonMuzzleRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.0175, 0.0022, 10, 24),
        cyanGlow
      );
      halcyonMuzzleRing.rotation.y = Math.PI / 2;
      halcyonMuzzleRing.position.set(0.495, 0.016, 0);
      halcyonMuzzleRing.userData.__ultraRole = 'pulse_emissive';
      group.add(halcyonMuzzleRing);

      // 6. Precision Brushed-Silver Hex Armor Fasteners
      addMythicArmorRivets(
        group,
        [
          [-0.095, 0.020],
          [-0.015, 0.022],
          [0.068, 0.022],
          [0.145, 0.022],
          [0.215, 0.014],
          [0.052, -0.036],
        ],
        0.0315,
        brushedSilver
      );

      addParticleField(group, 0x00f5e0, 0x10d8a8, 22, {
        xMin: -0.22,
        xMax: 0.50,
        yMin: -0.10,
        yMax: 0.12,
        zSpread: 0.07,
      });
      return true;
    }

    // 50. M7 — Astral Singularity Judicator
    case 'ultra_m7_astral_singularity': {
      const cosmicPurple = createPbrArmorMaterial(0x1e1035, {
        metalness: 0.9,
        roughness: 0.16,
        clearcoat: 0.86,
      });
      const goldFiligree = createPbrArmorMaterial(0xfbbf24, {
        metalness: 0.95,
        roughness: 0.12,
        clearcoat: 0.9,
      });
      const violetGlow = createBloomEmissiveMaterial(0xa855f7, 3.0);

      // Central glass black-hole chamber surrounded by a spinning golden accretion disk
      addAnimatedCoreChamber(group, [0.02, 0.012, 0], {
        length: 0.14,
        radius: 0.028,
        glassTintHex: 0xa855f7,
        corePrimaryHex: 0x070312,
        coreSecondaryHex: 0xa855f7,
        ringHex: 0xfbbf24,
        ringCount: 4,
        frameHex: 0xfbbf24,
      });

      // Split floating barrel rails with purple lightning arcs
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.016, 0.014),
          side > 0 ? cosmicPurple : goldFiligree
        );
        rail.position.set(0.22, 0.012, side * 0.03);
        group.add(rail);

        addTubeConduit(
          group,
          [
            [0.08, 0.012, side * 0.034],
            [0.22, 0.018, side * 0.038],
            [0.36, 0.012, side * 0.028],
          ],
          0.0045,
          violetGlow,
          'electric_arc',
          side
        );
      }

      for (let f = 0; f < 14; f++) {
        const side = f % 2 === 0 ? 1 : -1;
        const vane = new THREE.Mesh(
          new THREE.BoxGeometry(0.028, 0.014, 0.016),
          f % 3 === 0 ? violetGlow : f % 2 === 0 ? goldFiligree : cosmicPurple
        );
        vane.position.set(-0.18 + (f >> 1) * 0.048, 0.02, side * 0.036);
        if (f % 3 === 0) vane.userData.__ultraRole = 'pulse_emissive';
        group.add(vane);
      }

      addParticleField(group, 0xa855f7, 0xfbbf24, 36, {
        xMin: -0.26,
        xMax: 0.42,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 51. PARAFAL — Bloodmoon Crimson Samurai (AAA Lamellar Sode Armor + Carved Tsuba Collar + Dual Oni Masks)
    case 'ultra_parafal_bloodmoon_samurai': {
      const crimsonLacquer = WEAPON_PBR.ultraCrimsonLacquer;
      const damascusSteel = WEAPON_PBR.ultraDamascus;
      const goldMat = WEAPON_PBR.ultraGoldFiligree;
      const bloodRedGlow = createBloomEmissiveMaterial(0xff1e42, 2.8);

      // Sculpted 3D horned Oni demon mask mounted on both sides of the magwell
      for (const side of [-1, 1]) {
        const oni = buildSculptedOniMask({
          maskHex: 0x991b1b,
          hornHex: 0xfbbf24,
          eyeHex: 0xff1e42,
          scale: 0.72,
        });
        oni.position.set(0.02, 0.004, side * 0.032);
        oni.rotation.y = side > 0 ? 0 : Math.PI;
        group.add(oni);
      }

      // Sculpted overlapping beveled samurai sode/kusazuri lamellar plates along the FAL handguard & receiver
      const lamellarPlateGeo = extrudeUltraProfileZ(
        'parafal_samurai_lamellar',
        [
          [-0.018, -0.018],
          [0.018, -0.012],
          [0.024, 0.016],
          [-0.014, 0.022],
        ],
        0.009,
        0.0018
      );
      const receiverArmorGeo = extrudeUltraProfileZ(
        'parafal_samurai_rx_plate',
        [
          [-0.145, -0.016],
          [0.045, -0.016],
          [0.052, 0.022],
          [-0.135, 0.026],
        ],
        0.008,
        0.0018
      );
      const cordDiamondGeo = extrudeUltraProfileZ(
        'parafal_samurai_cord',
        [
          [0, -0.008],
          [0.01, 0],
          [0, 0.008],
          [-0.01, 0],
        ],
        0.005,
        0.001
      );

      const stockSodeArmorGeo = extrudeUltraProfileZ(
        'parafal_samurai_stock_sode',
        [
          [-0.335, -0.026],
          [-0.185, -0.014],
          [-0.18, 0.022],
          [-0.32, 0.014],
        ],
        0.008,
        0.0016
      );
      const hamonVeinGeo = extrudeUltraProfileZ(
        'parafal_samurai_hamon_vein',
        [
          [-0.012, -0.004],
          [0.012, 0.001],
          [0.008, 0.006],
          [-0.014, 0.001],
        ],
        0.0035,
        0.0007
      );

      for (const side of [-1, 1]) {
        const rxArmor = new THREE.Mesh(receiverArmorGeo, damascusSteel);
        rxArmor.position.set(0, 0, side * 0.026);
        group.add(rxArmor);

        const stockSode = new THREE.Mesh(stockSodeArmorGeo, crimsonLacquer);
        stockSode.position.set(0, 0, side * 0.023);
        group.add(stockSode);

        for (let k = 0; k < 6; k++) {
          const plate = new THREE.Mesh(
            lamellarPlateGeo,
            k % 2 === 0 ? crimsonLacquer : damascusSteel
          );
          plate.position.set(0.078 + k * 0.036, 0.012, side * 0.031);
          group.add(plate);

          // Recessed crimson katana-hamon glow peeking beneath each overlapping sode plate
          const hamonGlow = new THREE.Mesh(hamonVeinGeo, bloodRedGlow);
          hamonGlow.position.set(0.078 + k * 0.036, 0.004, side * 0.0275);
          hamonGlow.userData.__ultraRole = 'pulse_emissive';
          group.add(hamonGlow);

          const diamond = new THREE.Mesh(cordDiamondGeo, goldMat);
          diamond.position.set(0.078 + k * 0.036, 0.012, side * 0.0365);
          group.add(diamond);
        }

        // Crackling crimson lightning arcs along the barrel flanks
        addTubeConduit(
          group,
          [
            [-0.14, 0.014, side * 0.034],
            [0.08, 0.02, side * 0.038],
            [0.3, 0.014, side * 0.03],
          ],
          0.0044,
          bloodRedGlow,
          'electric_arc',
          side
        );
      }

      // Open-top gilded kabuto-crest optic cheek shrouds (sight picture 100% open)
      addMythicOpticCheekShroud(
        group,
        'parafal_samurai_kabuto',
        -0.025,
        0.044,
        0.023,
        crimsonLacquer,
        bloodRedGlow
      );

      // Samurai brass armor studs bolting receiver & stock sode plates
      addMythicArmorRivets(
        group,
        [
          [-0.125, 0.018],
          [-0.045, 0.018],
          [0.032, 0.016],
          [-0.21, 0.012],
          [-0.295, 0.006],
        ],
        0.033,
        goldMat
      );

      // Bloodmoon reactor in magazine
      addAnimatedCoreChamber(group, [0.02, -0.095, 0], {
        length: 0.12,
        radius: 0.022,
        glassTintHex: 0xff1e42,
        corePrimaryHex: 0xff1e42,
        coreSecondaryHex: 0xfbbf24,
        ringHex: 0xff1e42,
        ringCount: 2,
        frameHex: 0xfbbf24,
      });

      // Ornate multi-layered carved golden tsuba guard collar + Damascus habaki sleeve at muzzle
      const tsubaCollar = new THREE.Mesh(
        latheUltraX(
          'parafal_samurai_tsuba',
          [
            [0.012, -0.026],
            [0.017, -0.022],
            [0.017, -0.005],
            [0.028, -0.002],
            [0.028, 0.005],
            [0.018, 0.008],
            [0.015, 0.024],
            [0.011, 0.028],
          ],
          24
        ),
        goldMat
      );
      tsubaCollar.position.set(0.285, 0.014, 0);
      group.add(tsubaCollar);

      const tsubaRim = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0025, 8, 24), crimsonLacquer);
      tsubaRim.rotation.y = Math.PI / 2;
      tsubaRim.position.set(0.286, 0.014, 0);
      group.add(tsubaRim);

      // Fluted Damascus bloodmoon muzzle brake crown ahead of the tsuba collar
      const bloodmoonCrown = new THREE.Mesh(
        latheUltraX(
          'parafal_samurai_muzzle_crown',
          [
            [0.01, -0.024],
            [0.016, -0.018],
            [0.014, 0.0],
            [0.019, 0.014],
            [0.012, 0.024],
          ],
          22
        ),
        damascusSteel
      );
      bloodmoonCrown.position.set(0.39, 0.014, 0);
      group.add(bloodmoonCrown);

      addParticleField(group, 0xff1e42, 0xfbbf24, 36, {
        xMin: -0.26,
        xMax: 0.42,
        yMin: -0.16,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 52. SCAR — Solar Apex Golden Titan (AAA Tiered Solar Louvers + Planetary Orrery + Lion Crest + Carbon Cheek)
    case 'ultra_scar_solar_titan': {
      const goldMat = WEAPON_PBR.ultraGoldFiligree;
      const carbonBlack = WEAPON_PBR.ultraCarbonTwill;
      const copperMat = WEAPON_PBR.ultraCopperCoil;
      const solarGlow = createBloomEmissiveMaterial(0xff6b00, 2.75);
      const sunYellow = createBloomEmissiveMaterial(0xffbe0b, 2.9);

      // Transparent central receiver window housing a blazing 3D miniature sun with 3 orbiting planets + roaring Solar Lion crest
      buildPlanetaryOrreryChamber(group, [0.02, 0.014, 0], {
        length: 0.16,
        radius: 0.03,
        starHex: 0xffbe0b,
        planetHexes: [0xff5400, 0x00f5ff, 0xfbbf24],
        ringHex: 0xfbbf24,
      });

      const solarLion = buildMasterMythicCrestHead({
        archetype: 'lion',
        primaryHex: 0x111827,
        trimHex: 0xfbbf24,
        eyeHex: 0xff6b00,
        scale: 0.88,
      });
      solarLion.position.set(0.24, 0.01, 0);
      group.add(solarLion);

      // Sculpted beveled tiered solar radiator louvers & gilded lion-mane side pauldrons
      const solarLouverGeo = extrudeUltraProfileZ(
        'scar_solar_louver',
        [
          [-0.022, -0.014],
          [0.024, -0.01],
          [0.032, 0.014],
          [-0.012, 0.018],
        ],
        0.010,
        0.002
      );
      const stockCheekArmorGeo = extrudeUltraProfileZ(
        'scar_solar_stock_armor',
        [
          [-0.31, -0.022],
          [-0.17, -0.01],
          [-0.16, 0.026],
          [-0.295, 0.018],
        ],
        0.009,
        0.0018
      );

      const solarCoronaBladeGeo = extrudeUltraProfileZ(
        'scar_solar_corona_blade',
        [
          [-0.016, -0.004],
          [0.014, 0.001],
          [0.018, 0.006],
          [-0.012, 0.002],
        ],
        0.0045,
        0.0009
      );
      const titanMagShroudGeo = extrudeUltraProfileZ(
        'scar_solar_mag_shroud',
        [
          [-0.012, -0.05],
          [0.072, -0.046],
          [0.068, -0.012],
          [-0.008, -0.014],
        ],
        0.0085,
        0.0016
      );

      for (const side of [-1, 1]) {
        const stockArmor = new THREE.Mesh(stockCheekArmorGeo, carbonBlack);
        stockArmor.position.set(0, 0, side * 0.027);
        group.add(stockArmor);

        const magShroud = new THREE.Mesh(titanMagShroudGeo, goldMat);
        magShroud.position.set(0, 0, side * 0.028);
        group.add(magShroud);

        for (let v = 0; v < 4; v++) {
          const louver = new THREE.Mesh(
            solarLouverGeo,
            v % 2 === 0 ? goldMat : carbonBlack
          );
          louver.position.set(-0.115 + v * 0.074, 0.016, side * 0.033);
          group.add(louver);

          // Sculpted beveled golden solar-corona radiator blade recessed inside each louver
          const radiatorBlade = new THREE.Mesh(
            solarCoronaBladeGeo,
            v % 2 === 0 ? sunYellow : solarGlow
          );
          radiatorBlade.position.set(-0.115 + v * 0.074, 0.016, side * 0.0375);
          radiatorBlade.userData.__ultraRole = 'pulse_emissive';
          group.add(radiatorBlade);
        }

        // Radiant solar plasma conduits sweeping into the lion crest + copper thermal pipe into orrery
        addTubeConduit(
          group,
          [
            [-0.15, 0.006, side * 0.036],
            [0.03, 0.004, side * 0.038],
            [0.21, 0.01, side * 0.034],
          ],
          0.004,
          solarGlow,
          'pulse_emissive',
          side
        );
        addTubeConduit(
          group,
          [
            [-0.17, 0.022, side * 0.033],
            [-0.05, 0.028, side * 0.035],
            [0.05, 0.024, side * 0.035],
          ],
          0.0032,
          copperMat,
          'static',
          side
        );
      }

      // Open-top gilded solar-crown cheek shrouds flanking the SCAR EOTech optic (100% clear sightline)
      addMythicOpticCheekShroud(
        group,
        'scar_solar_optic',
        0.015,
        0.048,
        0.024,
        goldMat,
        sunYellow
      );

      // Machined gold hex bolts fastening every louver, magwell, and UGG-boot stock plate
      addMythicArmorRivets(
        group,
        [
          [-0.115, 0.024],
          [-0.041, 0.024],
          [0.033, 0.024],
          [0.107, 0.024],
          [0.018, -0.032],
          [0.054, -0.032],
          [-0.205, 0.014],
          [-0.285, 0.008],
        ],
        0.0385,
        goldMat
      );

      // Fluted golden solar-flare muzzle shroud
      const solarMuzzle = new THREE.Mesh(
        latheUltraX(
          'scar_solar_muzzle',
          [
            [0.012, -0.032],
            [0.02, -0.024],
            [0.017, -0.004],
            [0.023, 0.016],
            [0.019, 0.034],
            [0.013, 0.038],
          ],
          22
        ),
        copperMat
      );
      solarMuzzle.position.set(0.365, 0.01, 0);
      group.add(solarMuzzle);

      const muzzleFlareRing = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0028, 8, 22), sunYellow);
      muzzleFlareRing.rotation.y = Math.PI / 2;
      muzzleFlareRing.position.set(0.378, 0.01, 0);
      muzzleFlareRing.userData.__ultraRole = 'pulse_emissive';
      group.add(muzzleFlareRing);

      addParticleField(group, 0xffbe0b, 0xff5400, 38, {
        xMin: -0.26,
        xMax: 0.42,
        yMin: -0.14,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 53. XM8 — Abyssal Kraken Bio-Shroud (AAA Sculpted Chitin Gill-Plates + Lateral Bioluminescence + 6 Tentacles)
    case 'ultra_xm8_abyssal_kraken': {
      const chitinMat = WEAPON_PBR.ultraAbyssalChitin;
      const damascusMat = WEAPON_PBR.ultraDamascus;
      const abyssCyan = createBloomEmissiveMaterial(0x00f5ff, 2.75);
      const bioEmerald = createBloomEmissiveMaterial(0x10b981, 2.6);

      // Sculpted 3D fanged sea-monster head at the muzzle + 6 writhing 3D Kraken tentacles with 36 bioluminescent suction cups
      const krakenHead = buildArticulatedCreatureHead({
        species: 'viper',
        primaryArmorHex: 0x06283d,
        secondaryTrimHex: 0x0d9488,
        eyeEmissiveHex: 0x00f5ff,
        scale: 0.92,
        jawOpenRad: 0.4,
      });
      krakenHead.position.set(0.26, 0.008, 0);
      group.add(krakenHead);

      buildMasterKrakenTentacles(group, {
        fleshHex: 0x06283d,
        suckerGlowHex: 0x00f5ff,
        count: 6,
      });

      // Sculpted organic overlapping abyssal chitin gill-plates hugging the aerodynamic XM8 hull
      const gillPlateGeo = extrudeUltraProfileZ(
        'xm8_kraken_gill_plate',
        [
          [-0.028, -0.014],
          [0.022, -0.018],
          [0.036, 0.006],
          [0.018, 0.024],
          [-0.022, 0.016],
        ],
        0.009,
        0.0022
      );
      const dorsalFinGeo = extrudeUltraProfileZ(
        'xm8_kraken_dorsal_fin',
        [
          [-0.14, 0.034],
          [-0.04, 0.042],
          [-0.085, 0.068],
          [-0.175, 0.056],
        ],
        0.007,
        0.0016
      );

      const gillMembraneGeo = extrudeUltraProfileZ(
        'xm8_kraken_gill_membrane',
        [
          [-0.015, -0.006],
          [0.015, -0.002],
          [0.01, 0.005],
          [-0.017, 0.0],
        ],
        0.004,
        0.0008
      );
      const stockSpineChitinGeo = extrudeUltraProfileZ(
        'xm8_kraken_stock_chitin',
        [
          [-0.31, -0.018],
          [-0.17, -0.01],
          [-0.165, 0.024],
          [-0.295, 0.018],
        ],
        0.0085,
        0.0018
      );

      for (const side of [-1, 1]) {
        const stockChitin = new THREE.Mesh(stockSpineChitinGeo, chitinMat);
        stockChitin.position.set(0, 0, side * 0.024);
        group.add(stockChitin);

        for (let g = 0; g < 4; g++) {
          const gill = new THREE.Mesh(gillPlateGeo, g % 2 === 0 ? chitinMat : damascusMat);
          gill.position.set(-0.11 + g * 0.082, 0.012, side * 0.03);
          group.add(gill);

          // Curved beveled bioluminescent gill-membrane nestled beneath each chitin gill-plate
          const gillGlow = new THREE.Mesh(
            gillMembraneGeo,
            g % 2 === 0 ? abyssCyan : bioEmerald
          );
          gillGlow.position.set(-0.11 + g * 0.082, 0.006, side * 0.0345);
          gillGlow.userData.__ultraRole = 'pulse_emissive';
          group.add(gillGlow);
        }

        // Sculpted dorsal leviathan fin sweeping cleanly behind the XM8 ISM-V optic (sight picture 100% clear)
        const dorsalFin = new THREE.Mesh(dorsalFinGeo, chitinMat);
        dorsalFin.position.set(0, 0, side * 0.018);
        group.add(dorsalFin);

        // Glowing bioluminescent lateral-line vein conduit
        addTubeConduit(
          group,
          [
            [-0.22, 0.008, side * 0.032],
            [-0.04, 0.018, side * 0.036],
            [0.14, 0.014, side * 0.034],
            [0.25, 0.008, side * 0.028],
          ],
          0.004,
          abyssCyan,
          'pulse_emissive',
          side
        );
      }

      // Sculpted abyssal chitin brow cheek shrouds flanking the XM8 ISM-V optic (100% clear optic tube!)
      addMythicOpticCheekShroud(
        group,
        'xm8_kraken_ismv',
        0.042,
        0.054,
        0.021,
        chitinMat,
        abyssCyan
      );

      // Iridescent Damascus abyssal bone studs bolting the chitin gill-plates & stock spine
      addMythicArmorRivets(
        group,
        [
          [-0.11, 0.02],
          [-0.028, 0.02],
          [0.054, 0.02],
          [0.136, 0.02],
          [-0.205, 0.012],
          [-0.275, 0.008],
        ],
        0.0355,
        damascusMat
      );

      // Lathed abyssal trench-spike muzzle crown seated ahead of the kraken jaws
      const trenchCrown = new THREE.Mesh(
        latheUltraX(
          'xm8_kraken_muzzle_crown',
          [
            [0.011, -0.026],
            [0.018, -0.018],
            [0.015, 0.0],
            [0.021, 0.016],
            [0.013, 0.028],
          ],
          22
        ),
        chitinMat
      );
      trenchCrown.position.set(0.355, 0.01, 0);
      group.add(trenchCrown);

      const trenchRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0024, 8, 22), abyssCyan);
      trenchRing.rotation.y = Math.PI / 2;
      trenchRing.position.set(0.365, 0.01, 0);
      trenchRing.userData.__ultraRole = 'pulse_emissive';
      group.add(trenchRing);

      // Glowing teal turbine magazine core aligned cleanly onto the XM8 smoked magazine
      addAnimatedCoreChamber(group, [0.056, -0.088, 0], {
        length: 0.11,
        radius: 0.024,
        glassTintHex: 0x00f5ff,
        corePrimaryHex: 0x00f5ff,
        coreSecondaryHex: 0x10b981,
        ringHex: 0x00f5ff,
        ringCount: 3,
        frameHex: 0x06283d,
      });

      addParticleField(group, 0x00f5ff, 0x10b981, 36, {
        xMin: -0.24,
        xMax: 0.42,
        yMin: -0.15,
        yMax: 0.14,
        zSpread: 0.1,
      });
      return true;
    }

    // 54. BIZON — Venom-Core Cyber-Cobra
    case 'ultra_bizon_venom_cobra': {
      const obsidianScale = createPbrArmorMaterial(0x0b1712, {
        metalness: 0.9,
        roughness: 0.16,
        clearcoat: 0.85,
      });
      const venomGlow = createBloomEmissiveMaterial(0x39ff14, 3.1);

      // Sculpted 3D robotic cobra head with flared hood and fangs poised at the front handguard
      const cobraHead = buildSculptedCyberCobraHead({
        armorHex: 0x0b1712,
        hoodHex: 0x15803d,
        venomHex: 0x39ff14,
      });
      cobraHead.position.set(0.22, 0.008, 0);
      group.add(cobraHead);

      // Signature under-barrel cylindrical helical magazine replaced with a transparent glass tube containing a swirling neon-green bio-venom spiral
      addAnimatedCoreChamber(group, [0.1, -0.028, 0], {
        length: 0.24,
        radius: 0.024,
        glassTintHex: 0x39ff14,
        corePrimaryHex: 0x39ff14,
        coreSecondaryHex: 0x10b981,
        ringHex: 0x39ff14,
        ringCount: 4,
        frameHex: 0x0b1712,
      });

      const venomHelixPts: [number, number, number][] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const x = -0.01 + t * 0.22;
        const a = t * Math.PI * 8;
        venomHelixPts.push([x, -0.028 + Math.sin(a) * 0.016, Math.cos(a) * 0.016]);
      }
      addTubeConduit(group, venomHelixPts, 0.0045, venomGlow, 'helix_spiral');

      // Dorsal cobra scales along receiver flanks
      for (let s = 0; s < 6; s++) {
        for (const side of [-1, 1]) {
          const scalePlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.032, 0.014, 0.012),
            s % 2 === 0 ? obsidianScale : venomGlow
          );
          scalePlate.position.set(-0.1 + s * 0.04, 0.016, side * 0.032);
          if (s % 2 !== 0) scalePlate.userData.__ultraRole = 'pulse_emissive';
          group.add(scalePlate);
        }
      }

      addParticleField(group, 0x39ff14, 0x10b981, 36, {
        xMin: -0.22,
        xMax: 0.36,
        yMin: -0.12,
        yMax: 0.14,
        zSpread: 0.09,
      });
      return true;
    }

    default:
      return false;
  }
}
