import * as THREE from 'three';
import {
  box,
  cyl,
  cylGeoX,
  cylGeoY,
  tubeZ,
  MAT,
  buildTriggerHand,
  buildSupportHand,
  buildMuzzleFlash,
  finishRig,
  extrudeSideProfileX,
  latheGeoZ,
  tubeCurveGeo,
  createCurvedMag,
  createErgonomicPistolGrip,
  createHoloSight,
  createMuzzleBrake,
  createPicatinnyRail,
  createScopeSight,
  createStandardStock,
  createTacticalLaser,
  createTriggerAssembly,
  addReceiverDetails,
} from '../weaponParts';
import { WEAPON_PBR, addVisibleCartridgeStack } from '../weaponPbrSurfaceLab';
import {
  addAaaReceiverHardware,
  buildAaaEotechExps3,
  buildAaaExtrudeX,
  buildAaaExtrudeZ,
  buildAaaFlipMagnifierG33,
  buildAaaFlipSight,
  buildAaaForegrip,
  buildAaaLatheZ,
  buildAaaMagazine,
  buildAaaMuzzleDevice,
  buildAaaPeq15Laser,
  buildAaaPicatinnyRail,
  buildAaaPistolGrip,
  buildAaaQuadRailHandguard,
  buildAaaScoutLight,
  buildAaaSopmodStock,
} from './aaaGunsmithKit';
import {
  addMechanicalSeamLine,
  buildLoftedGeometry,
  makeContouredRing,
} from './sculptedLoftEngine';
import type { WeaponViewmodelRig } from '../ProceduralModels';

/**
 * AK-47 (IZHMASH AKM / TYPE-3 HYBRID) — TRUE AAA 7.62×39mm Soviet Assault Rifle
 * Stamped blued Russian steel receiver with forged trunnion dimples, 7 cross-rivets,
 * deeply ribbed dust cover, stamped steel selector with fire notches, Warsaw Pact optics dovetail,
 * sculpted figured walnut palm-swell lower & laminated birch upper handguards with steel ferrules,
 * 45° gas block with bayonet lug & steel cleaning rod, stepped CHF barrel + AKM slant brake,
 * graduated tangent leaf sight + hooded front sight, deeply curved marbled AG-4S Bakelite mag,
 * brushed steel bolt carrier + upturned charging handle, contoured oiled walnut stock & checkered grip.
 */
export function buildAk47Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_ak47';
  const accent = 0xf59e0b;

  // 1. BODY: Stamped blued steel receiver + ribbed top dust cover + trunnion rivets + selector + trigger
  const body = new THREE.Group();
  body.name = 'BODY';
  // True 3D sculpted stamped steel AK receiver (chamfered lower edges, stepped front trunnion, tapered rear tang)
  const recMesh = new THREE.Mesh(
    buildLoftedGeometry(
      'ak47_loft_receiver',
      [
        { z: -0.122, ring: makeContouredRing(0.0255, -0.032, 0.035, { topBevel: 0.16, bottomBevel: 0.22, topTaper: 0.96, samples: 20 }) },
        { z: -0.052, ring: makeContouredRing(0.0258, -0.034, 0.0355, { topBevel: 0.16, bottomBevel: 0.22, topTaper: 0.96, samples: 20 }) },
        { z: -0.038, ring: makeContouredRing(0.0252, -0.028, 0.0355, { topBevel: 0.16, bottomBevel: 0.24, topTaper: 0.96, samples: 20 }) },
        { z: 0.098, ring: makeContouredRing(0.0250, -0.028, 0.0355, { topBevel: 0.16, bottomBevel: 0.26, topTaper: 0.95, samples: 20 }) },
        { z: 0.138, ring: makeContouredRing(0.0242, -0.022, 0.035, { topBevel: 0.18, bottomBevel: 0.30, topTaper: 0.94, samples: 20 }) },
      ],
      { creaseAngleDeg: 40, tileMeters: 0.22, capBevel: 0.0018 }
    ),
    WEAPON_PBR.russianSteel
  );
  recMesh.name = 'STAMPED_RECEIVER';

  // True semi-cylindrical arched stamped steel AKM top dust cover (smooth rounded crown!)
  const dustCover = new THREE.Mesh(
    buildLoftedGeometry(
      'ak47_loft_dust_cover',
      [
        { z: -0.106, ring: makeContouredRing(0.0228, 0.032, 0.044, { topBevel: 0.44, bottomBevel: 0.14, topTaper: 0.80, domeHeight: 0.015, samples: 24 }) },
        { z: -0.068, ring: makeContouredRing(0.0235, 0.032, 0.0455, { topBevel: 0.46, bottomBevel: 0.14, topTaper: 0.78, domeHeight: 0.016, samples: 24 }) },
        { z: 0.095, ring: makeContouredRing(0.0235, 0.032, 0.0455, { topBevel: 0.46, bottomBevel: 0.14, topTaper: 0.78, domeHeight: 0.016, samples: 24 }) },
        { z: 0.128, ring: makeContouredRing(0.0218, 0.032, 0.041, { topBevel: 0.44, bottomBevel: 0.16, topTaper: 0.74, domeHeight: 0.012, samples: 24 }) },
      ],
      { creaseAngleDeg: 52, tileMeters: 0.20, capBevel: 0.0018 }
    ),
    WEAPON_PBR.russianSteel
  );
  dustCover.name = 'RIBBED_DUST_COVER';
  addMechanicalSeamLine(body, 0.0512, 0.0024, 0.236, 0, 0.0335, 0.010, 'AkDustCoverSeam');

  // Authentic stamped steel AK selector lever with arched dust-cover tab & curved thumb shelf
  const selectorProfile: Array<[number, number]> = [
    [0.084, 0.004],
    [-0.052, 0.018],
    [-0.060, 0.010],
    [-0.046, 0.001],
    [0.084, -0.008],
  ];
  const selectorMesh = new THREE.Mesh(
    buildAaaExtrudeX('ak47_aaa2_selector', selectorProfile, 0.0042, 0.0008, 0.0008, 0.14),
    WEAPON_PBR.parkerizedSteel
  );
  selectorMesh.name = 'AK_FIRE_SELECTOR';
  selectorMesh.position.set(0.0278, 0.006, 0.014);

  body.add(
    recMesh,
    dustCover,
    selectorMesh,
    box(0.047, 0.0045, 0.214, WEAPON_PBR.parkerizedSteel, 0, 0.060, 0.016), // Top cover ridge
    box(0.054, 0.019, 0.060, WEAPON_PBR.parkerizedSteel, 0, 0.018, -0.094), // Forged front trunnion
    box(0.013, 0.011, 0.016, WEAPON_PBR.knurledSteel, 0, 0.043, 0.138), // Recoil spring guide button
    box(0.018, 0.028, 0.014, WEAPON_PBR.parkerizedSteel, 0, -0.039, -0.030), // Paddle magazine release
    box(0.053, 0.013, 0.042, WEAPON_PBR.parkerizedSteel, 0, -0.012, -0.072), // Stamped magwell dimple
    box(0.008, 0.012, 0.012, WEAPON_PBR.knurledSteel, 0.030, 0.012, -0.040) // Selector thumb tab
  );
  // Stamped dust-cover transverse ribs (5 crisp ribs like Izhmash AKM)
  for (let i = 0; i < 4; i++) {
    body.add(box(0.0475, 0.0042, 0.011, WEAPON_PBR.chfBarrel, 0, 0.050, -0.052 + i * 0.046));
  }
  // Authentic stamped AK cross-rivets (front trunnion + trigger axis + rear trunnion)
  for (const [ry, rz] of [
    [-0.006, -0.104],
    [0.014, -0.084],
    [-0.012, -0.080],
    [-0.012, 0.046],
    [-0.012, 0.074],
    [0.010, 0.114],
    [-0.012, 0.116],
  ]) {
    const rivet = new THREE.Mesh(cylGeoX(0.0031, 0.0031, 0.0545, 12), WEAPON_PBR.chfBarrel);
    rivet.position.set(0, ry, rz);
    body.add(rivet);
  }
  // Left-side Warsaw Pact dovetail optics mounting rail with 3 mounting rivets
  body.add(box(0.007, 0.020, 0.118, WEAPON_PBR.parkerizedSteel, -0.0275, 0.008, 0.025));
  for (const dz of [-0.016, 0.025, 0.066]) {
    const r = new THREE.Mesh(cylGeoX(0.0026, 0.0026, 0.004, 10), WEAPON_PBR.knurledSteel);
    r.position.set(-0.0315, 0.008, dz);
    body.add(r);
  }

  const trig = createTriggerAssembly(WEAPON_PBR.parkerizedSteel, WEAPON_PBR.boltCarrier, 1.0, 0.96);
  trig.position.set(0, -0.028, 0.064);
  body.add(trig);
  group.add(body);

  // 2. BARREL_ASSEMBLY: Stepped CHF barrel + 45° gas block + sculpted walnut/birch handguards + AKM slant brake
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const akBarrelProfile: Array<[number, number]> = [
    [0.0144, -0.11],
    [0.0132, -0.22],
    [0.0124, -0.36],
    [0.0114, -0.445],
    [0.0106, -0.605],
    [0.0112, -0.632],
  ];
  const barrelMesh = new THREE.Mesh(
    buildAaaLatheZ('ak47_aaa2_chf_barrel', akBarrelProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  barrelMesh.name = 'BARREL';
  barrelMesh.position.set(0, 0.014, 0);

  // Authentic AKM beveled slant compensator with detent collar & dark bore crown
  const slantComp = buildAaaMuzzleDevice('ak_slant', WEAPON_PBR.parkerizedSteel);
  slantComp.position.set(0, 0.014, -0.652);

  // Forged 45-degree AKM gas block + bayonet lug + sling swivel ring
  const gasBlockProfile: Array<[number, number]> = [
    [-0.415, 0.051],
    [-0.446, 0.051],
    [-0.464, 0.010],
    [-0.450, -0.010],
    [-0.422, -0.010],
    [-0.412, 0.022],
  ];
  const gasBlock = new THREE.Mesh(
    buildAaaExtrudeX('ak47_aaa2_gas_block', gasBlockProfile, 0.022, 0.002, 0.002, 0.14),
    WEAPON_PBR.parkerizedSteel
  );
  gasBlock.name = 'GAS_BLOCK_45';

  // True 3D sculpted rounded figured-walnut lower palm-swell handguard (organic teardrop belly!)
  const lowerWood = new THREE.Mesh(
    buildLoftedGeometry(
      'ak47_loft_lower_walnut',
      [
        { z: -0.352, ring: makeContouredRing(0.022, -0.014, 0.020, { topBevel: 0.36, bottomBevel: 0.46, topTaper: 0.90, bottomTaper: 0.78, samples: 24 }) },
        { z: -0.285, ring: makeContouredRing(0.0265, -0.029, 0.021, { topBevel: 0.38, bottomBevel: 0.48, topTaper: 0.88, bottomTaper: 0.76, sideBulge: 0.0035, samples: 24 }) },
        { z: -0.185, ring: makeContouredRing(0.0272, -0.029, 0.022, { topBevel: 0.38, bottomBevel: 0.48, topTaper: 0.90, bottomTaper: 0.78, sideBulge: 0.0035, samples: 24 }) },
        { z: -0.122, ring: makeContouredRing(0.0245, -0.019, 0.022, { topBevel: 0.34, bottomBevel: 0.42, topTaper: 0.94, bottomTaper: 0.84, samples: 24 }) },
      ],
      { creaseAngleDeg: 58, tileMeters: 0.22, capBevel: 0.0020 }
    ),
    WEAPON_PBR.walnut
  );
  lowerWood.name = 'WALNUT_LOWER_HANDGUARD';

  // True semi-cylindrical contoured laminated birch upper gas-tube handguard
  const upperWood = new THREE.Mesh(
    buildLoftedGeometry(
      'ak47_loft_upper_birch',
      [
        { z: -0.336, ring: makeContouredRing(0.021, 0.025, 0.044, { topBevel: 0.48, bottomBevel: 0.26, topTaper: 0.78, domeHeight: 0.009, samples: 24 }) },
        { z: -0.240, ring: makeContouredRing(0.0225, 0.025, 0.045, { topBevel: 0.48, bottomBevel: 0.26, topTaper: 0.80, domeHeight: 0.010, samples: 24 }) },
        { z: -0.146, ring: makeContouredRing(0.0215, 0.025, 0.045, { topBevel: 0.46, bottomBevel: 0.26, topTaper: 0.82, domeHeight: 0.009, samples: 24 }) },
      ],
      { creaseAngleDeg: 58, tileMeters: 0.22, capBevel: 0.0018 }
    ),
    WEAPON_PBR.birch
  );
  upperWood.name = 'BIRCH_UPPER_HANDGUARD';

  // Forward steel sling loop on left handguard retainer
  const slingLoop = new THREE.Mesh(
    tubeCurveGeo(
      'ak47_front_sling',
      [
        [-0.027, 0.002, -0.354],
        [-0.038, -0.006, -0.354],
        [-0.036, -0.022, -0.354],
        [-0.026, -0.016, -0.354],
      ],
      0.0026,
      10,
      8
    ),
    WEAPON_PBR.parkerizedSteel
  );
  slingLoop.name = 'FRONT_SLING_LOOP';

  barrel.add(
    barrelMesh,
    slantComp,
    gasBlock,
    lowerWood,
    upperWood,
    slingLoop,
    cyl(0.0094, 0.0094, 0.272, WEAPON_PBR.russianSteel, 0, 0.042, -0.285, 20), // Upper gas tube
    box(0.054, 0.048, 0.016, WEAPON_PBR.parkerizedSteel, 0, 0.008, -0.354), // Stamped steel retainer cap
    box(0.046, 0.030, 0.013, WEAPON_PBR.parkerizedSteel, 0, 0.038, -0.142), // Rear gas tube collar
    cyl(0.0036, 0.0036, 0.38, WEAPON_PBR.chfBarrel, 0, -0.004, -0.458, 12), // Steel cleaning rod
    cyl(0.0055, 0.0055, 0.012, WEAPON_PBR.knurledSteel, 0, -0.004, -0.602, 12) // Cleaning rod jag head
  );
  // Handguard palm-swell cooling vents
  for (let i = 0; i < 2; i++) {
    barrel.add(box(0.052, 0.0055, 0.036, WEAPON_PBR.rubberGrip, 0, 0.022, -0.205 - i * 0.064));
  }
  group.add(barrel);

  // 3. OPTIC: Forged tangent rear sight block + graduated elevation leaf + hooded front sight post
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  const rearSightProfile: Array<[number, number]> = [
    [-0.094, 0.044],
    [-0.168, 0.044],
    [-0.168, 0.062],
    [-0.104, 0.071],
    [-0.094, 0.062],
  ];
  const rearSightBlock = new THREE.Mesh(
    buildAaaExtrudeX('ak47_aaa2_rear_sight', rearSightProfile, 0.030, 0.0018, 0.0018, 0.14),
    WEAPON_PBR.parkerizedSteel
  );
  const frontTowerProfile: Array<[number, number]> = [
    [-0.588, 0.014],
    [-0.622, 0.014],
    [-0.614, 0.058],
    [-0.596, 0.058],
  ];
  const frontTower = new THREE.Mesh(
    buildAaaExtrudeX('ak47_aaa2_front_sight', frontTowerProfile, 0.020, 0.0018, 0.0018, 0.14),
    WEAPON_PBR.parkerizedSteel
  );
  const windageDrum = new THREE.Mesh(cylGeoX(0.0052, 0.0052, 0.022, 12), WEAPON_PBR.knurledSteel);
  windageDrum.position.set(0, 0.056, -0.605);
  optic.add(
    rearSightBlock,
    frontTower,
    windageDrum,
    box(0.022, 0.006, 0.054, WEAPON_PBR.chfBarrel, 0, 0.070, -0.128), // Graduated tangent sight leaf
    box(0.027, 0.0085, 0.013, WEAPON_PBR.knurledSteel, 0, 0.072, -0.132), // Elevation slide catch
    tubeZ(0.0138, 0.0030, WEAPON_PBR.parkerizedSteel, 0, 0.067, -0.606), // Hooded protective ring
    box(0.0032, 0.014, 0.0045, WEAPON_PBR.boltCarrier, 0, 0.065, -0.606) // Sight post
  );
  group.add(optic);

  // 4. MAGAZINE: Deeply curved marbled AG-4S Bakelite 7.62×39mm banana magazine with steel feed collar
  const mag = buildAaaMagazine('ak_bakelite', WEAPON_PBR.bakelite);
  mag.position.set(0, -0.028, -0.088);
  group.add(mag);

  // 5. BOLT_OR_PUMP: Gleaming brushed steel reciprocating bolt carrier & curved upturned charging handle
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.026, 0.030, -0.018);
  const handleCurve = new THREE.Mesh(
    tubeCurveGeo(
      'ak47_charging_handle',
      [
        [0.0, 0.0, -0.022],
        [0.014, 0.002, -0.024],
        [0.025, 0.010, -0.022],
      ],
      0.0048,
      12,
      10
    ),
    WEAPON_PBR.boltCarrier
  );
  bolt.add(
    box(0.013, 0.021, 0.094, WEAPON_PBR.boltCarrier, -0.004, 0, 0.002),
    handleCurve
  );
  group.add(bolt);

  // 6. STOCK_ASSEMBLY: Sculpted oiled walnut fixed AK stock + trapdoor steel buttplate + checkered Bakelite grip
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  // True 3D sculpted oiled walnut AK buttstock (narrow contoured wrist -> rounded cheek comb -> deep curved toe)
  const akStockGeo = buildLoftedGeometry(
    'ak47_loft_walnut_stock',
    [
      { z: 0.132, ring: makeContouredRing(0.0195, -0.024, 0.026, { topBevel: 0.44, bottomBevel: 0.42, topTaper: 0.88, bottomTaper: 0.86, samples: 24 }) },
      { z: 0.185, ring: makeContouredRing(0.0185, -0.038, 0.022, { topBevel: 0.46, bottomBevel: 0.46, topTaper: 0.82, bottomTaper: 0.80, samples: 24 }) },
      { z: 0.265, ring: makeContouredRing(0.0215, -0.060, 0.016, { topBevel: 0.48, bottomBevel: 0.46, topTaper: 0.78, bottomTaper: 0.82, sideBulge: 0.002, samples: 24 }) },
      { z: 0.340, ring: makeContouredRing(0.0225, -0.080, 0.009, { topBevel: 0.46, bottomBevel: 0.44, topTaper: 0.80, bottomTaper: 0.84, samples: 24 }) },
      { z: 0.382, ring: makeContouredRing(0.022, -0.090, 0.004, { topBevel: 0.42, bottomBevel: 0.42, topTaper: 0.84, bottomTaper: 0.86, samples: 24 }) },
    ],
    { creaseAngleDeg: 58, tileMeters: 0.24, capBevel: 0.0020 }
  );
  const mainStock = new THREE.Mesh(akStockGeo, WEAPON_PBR.walnut);
  mainStock.name = 'AK_WALNUT_STOCK';
  const grip = buildAaaPistolGrip(0.116, WEAPON_PBR.bakelite, WEAPON_PBR.bakelite, WEAPON_PBR.parkerizedSteel, 'ak_bakelite');
  grip.position.set(0, -0.085, 0.105);
  grip.rotation.x = -0.28;
  stock.add(
    grip,
    mainStock,
    box(0.046, 0.098, 0.015, WEAPON_PBR.parkerizedSteel, 0, -0.043, 0.387), // Ribbed steel buttplate
    cyl(0.0072, 0.0072, 0.006, WEAPON_PBR.knurledSteel, 0, -0.036, 0.394, 14), // Cleaning-kit trapdoor
    box(0.022, 0.006, 0.044, WEAPON_PBR.parkerizedSteel, 0, 0.028, 0.156), // Upper receiver tang strap
    cyl(0.005, 0.005, 0.014, WEAPON_PBR.parkerizedSteel, -0.024, -0.044, 0.338, 10) // Rear sling swivel stud
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.105, -0.078);
  const leftHand = buildSupportHand(-0.25, -0.032, accent);
  const muzzle = buildMuzzleFlash(-0.68, 0.014, accent, 0.062);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'ak47');
}

/**
 * M4A1 SOPMOD BLOCK II (MK18/M4A1) — TRUE AAA 5.56mm NATO Special Operations Carbine
 * Forged A4 flat-top upper & beveled-magwell lower with full 3D AR-15 hardware (brass deflector,
 * forward assist, hinged dust cover, chrome BCG, ambi safety, bolt catch, captive pins),
 * true hollowed Daniel Defense RIS II coyote-bronze 4-sided quad-rail revealing stainless gas tube
 * & low-pro gas block (ZERO blocky planks!), SureFire M600 Scout light + pressure-pad cord,
 * FDE AN/PEQ-15 laser, BCM angled foregrip, FDE EOTech EXPS3 + flip-to-side G33 3× magnifier +
 * KAC flip-up BUIS, SOCOM CHF barrel + SureFire 3-prong flash hider, windowed FDE PMAG with
 * gleaming brass 5.56 rounds, and authentic LMT SOPMOD Crane stock with cylindrical buffer tube & castle nut!
 */
export function buildM4a1Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m4a1';
  const accent = 0x38bdf8;

  // 1. BODY: Forged A4 flat-top upper + sculpted flared-magwell lower + 1913 top rail + full AR-15 hardware
  const body = new THREE.Group();
  body.name = 'BODY';
  // True 3D sculpted forged A4 flat-top upper receiver (rounded upper arch transitioning into Picatinny spine!)
  const m4Upper = new THREE.Mesh(
    buildLoftedGeometry(
      'm4a1_loft_forged_upper',
      [
        { z: -0.118, ring: makeContouredRing(0.0242, -0.002, 0.036, { topBevel: 0.44, bottomBevel: 0.16, topTaper: 0.78, domeHeight: 0.008, samples: 24 }) },
        { z: -0.090, ring: makeContouredRing(0.0248, -0.002, 0.037, { topBevel: 0.44, bottomBevel: 0.16, topTaper: 0.80, domeHeight: 0.008, samples: 24 }) },
        { z: 0.105, ring: makeContouredRing(0.0248, -0.002, 0.037, { topBevel: 0.44, bottomBevel: 0.16, topTaper: 0.80, domeHeight: 0.008, samples: 24 }) },
        { z: 0.134, ring: makeContouredRing(0.0238, -0.002, 0.036, { topBevel: 0.42, bottomBevel: 0.18, topTaper: 0.78, domeHeight: 0.007, samples: 24 }) },
      ],
      { creaseAngleDeg: 44, tileMeters: 0.22, capBevel: 0.0018 }
    ),
    WEAPON_PBR.forgedBlack
  );
  m4Upper.name = 'FORGED_UPPER_RECEIVER';

  // True 3D sculpted forged AR-15 lower receiver (wider beveled magwell tapering smoothly into narrow trigger/grip pocket!)
  const m4Lower = new THREE.Mesh(
    buildLoftedGeometry(
      'm4a1_loft_forged_lower',
      [
        { z: -0.108, ring: makeContouredRing(0.0252, -0.059, -0.002, { topBevel: 0.18, bottomBevel: 0.26, bottomTaper: 1.06, samples: 20 }) },
        { z: -0.026, ring: makeContouredRing(0.0248, -0.062, -0.002, { topBevel: 0.18, bottomBevel: 0.26, bottomTaper: 1.06, samples: 20 }) },
        { z: -0.014, ring: makeContouredRing(0.0230, -0.041, -0.002, { topBevel: 0.18, bottomBevel: 0.28, bottomTaper: 0.90, samples: 20 }) },
        { z: 0.088, ring: makeContouredRing(0.0226, -0.043, -0.002, { topBevel: 0.18, bottomBevel: 0.30, bottomTaper: 0.88, samples: 20 }) },
        { z: 0.128, ring: makeContouredRing(0.0222, -0.034, -0.002, { topBevel: 0.20, bottomBevel: 0.32, bottomTaper: 0.86, samples: 20 }) },
      ],
      { creaseAngleDeg: 42, tileMeters: 0.22, capBevel: 0.0016 }
    ),
    WEAPON_PBR.forgedBlack
  );
  m4Lower.name = 'FORGED_LOWER_RECEIVER';
  addMechanicalSeamLine(body, 0.0504, 0.0022, 0.244, 0, -0.002, 0.008, 'M4UpperLowerSeam');

  body.add(
    m4Upper,
    m4Lower,
    box(0.053, 0.009, 0.086, WEAPON_PBR.forgedBlack, 0, -0.059, -0.065), // Flared magwell bevel collar
    box(0.050, 0.016, 0.022, WEAPON_PBR.parkerizedSteel, 0, -0.024, -0.105) // Front magwell grip grooves block
  );
  const topRail = buildAaaPicatinnyRail(0.246, WEAPON_PBR.forgedBlack, 16, 0.0235);
  topRail.position.set(0, 0.044, 0.008);
  body.add(topRail);

  const trig = createTriggerAssembly(WEAPON_PBR.forgedBlack, WEAPON_PBR.boltCarrier, 0.96, 0.96);
  trig.position.set(0, -0.038, 0.044);
  body.add(trig);

  // Full 3D AR-15 mechanical receiver hardware (brass deflector, forward assist, hinged dust cover, BCG, safety, bolt catch)
  addAaaReceiverHardware(body, {
    style: 'ar15',
    receiverWidth: 0.049,
    yCenter: 0.012,
    zCenter: 0.008,
    length: 0.24,
    bodyMat: WEAPON_PBR.forgedBlack,
  });
  group.add(body);

  // 2. BARREL_ASSEMBLY: Hollowed Daniel Defense RIS II Quad-Rail + Scout Light + PEQ-15 + AFG + SOCOM Barrel + SF3P
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';

  const risHandguard = buildAaaQuadRailHandguard({
    length: 0.272,
    width: 0.048,
    height: 0.050,
    bodyMat: WEAPON_PBR.coyoteBronze,
    railMat: WEAPON_PBR.coyoteBronze,
    ladderMat: WEAPON_PBR.fdeCerakote,
    ventCount: 7,
    showLadders: true,
    gasBlockZ: -0.095,
  });
  risHandguard.position.set(0, 0.017, -0.254);
  barrel.add(risHandguard);

  // Stepped SOCOM M4 CHF barrel with M203 grenade step cutout
  const m4BarrelProfile: Array<[number, number]> = [
    [0.0138, -0.12],
    [0.0124, -0.39],
    [0.0118, -0.455],
    [0.0102, -0.464], // M203 step cutout
    [0.0102, -0.520],
    [0.0116, -0.528],
    [0.0114, -0.585],
  ];
  const barrelMesh = new THREE.Mesh(
    buildAaaLatheZ('m4a1_aaa2_socom_barrel', m4BarrelProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  barrelMesh.name = 'BARREL';
  barrelMesh.position.set(0, 0.017, 0);
  barrel.add(barrelMesh);

  // SureFire 3-Prong SOCOM Flash Hider
  const sf3p = buildAaaMuzzleDevice('sf3p', WEAPON_PBR.parkerizedSteel);
  sf3p.position.set(0, 0.017, -0.608);
  barrel.add(sf3p);

  // Sculpted FDE AN/PEQ-15 Laser Module on forward 12 o'clock rail
  const peq = buildAaaPeq15Laser(WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack);
  peq.position.set(0, 0.056, -0.312);
  barrel.add(peq);

  // SureFire M600 Scout Tactical Weapon Light on right 3 o'clock rail with routed pressure-pad cord
  const scoutLight = buildAaaScoutLight(WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack, 1);
  scoutLight.position.set(0.036, 0.022, -0.335);
  barrel.add(scoutLight);

  // Flip-up KAC Front BUIS sight at front of RIS II rail
  const frontBuis = buildAaaFlipSight('front', WEAPON_PBR.forgedBlack, true);
  frontBuis.position.set(0, 0.048, -0.376);
  barrel.add(frontBuis);

  // Sculpted Angled Tactical Foregrip on 6 o'clock rail
  const afg = buildAaaForegrip('angled', WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack);
  afg.position.set(0, -0.014, -0.258);
  barrel.add(afg);
  group.add(barrel);

  // 3. OPTIC: Museum-Grade FDE EOTech EXPS3 + Flip-To-Side G33 3× Magnifier + Flip-Up Rear BUIS
  const optic = buildAaaEotechExps3(WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack, WEAPON_PBR.lensSapphire, 'red');
  optic.position.set(0, 0.051, -0.038);
  const g33 = buildAaaFlipMagnifierG33(WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack, WEAPON_PBR.lensSapphire);
  g33.position.set(0, 0.0, 0.088);
  optic.add(g33);
  const rearBuis = buildAaaFlipSight('rear', WEAPON_PBR.forgedBlack, false);
  rearBuis.position.set(0, 0.0, 0.148);
  optic.add(rearBuis);
  group.add(optic);

  // 4. MAGAZINE: 30-Round FDE Windowed Magpul PMAG with visible stacked 5.56 brass/copper rounds
  const mag = buildAaaMagazine('pmag_window', WEAPON_PBR.fdeCerakote);
  mag.position.set(0, -0.044, -0.064);
  group.add(mag);

  // 5. BOLT_OR_PUMP: Fluted brushed-chrome M16 BCG + Ambi Radian Raptor T-Charging Handle
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.025, 0.021, -0.014);
  bolt.add(
    box(0.007, 0.017, 0.076, WEAPON_PBR.boltCarrier, 0, 0, 0),
    box(0.052, 0.010, 0.020, WEAPON_PBR.forgedBlack, -0.025, 0.024, 0.144), // Ambi Raptor wings
    box(0.018, 0.008, 0.022, WEAPON_PBR.coyoteBronze, -0.043, 0.024, 0.146), // Left latch
    box(0.016, 0.008, 0.020, WEAPON_PBR.coyoteBronze, -0.006, 0.024, 0.146) // Right latch
  );
  group.add(bolt);

  // 6. STOCK_ASSEMBLY: True LMT SOPMOD Crane Stock (cylindrical buffer tube + castle nut + battery cheek pods) + Ergonomic Grip
  const stock = buildAaaSopmodStock(0.25, WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack, WEAPON_PBR.rubberGrip);
  stock.position.set(0, 0.008, 0.130);
  const grip = buildAaaPistolGrip(0.122, WEAPON_PBR.fdeCerakote, WEAPON_PBR.rubberGrip, WEAPON_PBR.forgedBlack, 'ar15');
  grip.position.set(0, -0.088, 0.095);
  grip.rotation.x = -0.25;
  group.add(stock, grip);

  const rightHand = buildTriggerHand(0.095, -0.076);
  const leftHand = buildSupportHand(-0.26, -0.032, accent);
  const muzzle = buildMuzzleFlash(-0.64, 0.017, accent, 0.058);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'm4a1');
}

/**
 * AN-94 "ABAKAN" — TRUE AAA Russian 5.45×39mm 2-Round Hyperburst Assault Rifle
 * Sculpted Tula plum fiberglass-polymer receiver chassis, stamped Russian steel ribbed dust cover,
 * exposed Nikonov reciprocating pulley-cable rail & machined pulley wheel, reciprocating CHF barrel
 * + recoil buffer rod + iconic vertical figure-8 dual-chamber Abakan brake, rotary star-wheel
 * diopter rear sight + hooded front sight, signature 15° right-canted marbled Bakelite 5.45mm mag,
 * side-folding plum polymer stock with forged hinge knuckle & ribbed rubber recoil pad.
 */
export function buildAn94Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_an94';
  const accent = 0x10b981;

  // 1. BODY: Continuous sculpted Tula plum polymer chassis + stamped steel ribbed dust cover + pulley track
  const body = new THREE.Group();
  body.name = 'BODY';
  // True 3D sculpted Tula plum fiberglass-polymer AN-94 continuous receiver & contoured forend hull
  const chassisMesh = new THREE.Mesh(
    buildLoftedGeometry(
      'an94_loft_polymer_chassis',
      [
        { z: -0.368, ring: makeContouredRing(0.0225, -0.020, 0.035, { topBevel: 0.42, bottomBevel: 0.44, topTaper: 0.84, bottomTaper: 0.80, samples: 24 }) },
        { z: -0.240, ring: makeContouredRing(0.0265, -0.026, 0.038, { topBevel: 0.36, bottomBevel: 0.44, topTaper: 0.88, bottomTaper: 0.82, sideBulge: 0.0025, samples: 24 }) },
        { z: -0.140, ring: makeContouredRing(0.0272, -0.030, 0.040, { topBevel: 0.32, bottomBevel: 0.38, topTaper: 0.90, bottomTaper: 0.86, samples: 24 }) },
        { z: -0.078, ring: makeContouredRing(0.0278, -0.043, 0.041, { topBevel: 0.28, bottomBevel: 0.32, topTaper: 0.92, bottomTaper: 0.90, samples: 24 }) },
        { z: 0.062, ring: makeContouredRing(0.0268, -0.032, 0.042, { topBevel: 0.28, bottomBevel: 0.34, topTaper: 0.92, bottomTaper: 0.88, samples: 24 }) },
        { z: 0.148, ring: makeContouredRing(0.0258, -0.031, 0.042, { topBevel: 0.30, bottomBevel: 0.34, topTaper: 0.90, bottomTaper: 0.86, samples: 24 }) },
      ],
      { creaseAngleDeg: 48, tileMeters: 0.20, capBevel: 0.0020 }
    ),
    WEAPON_PBR.tulaPlum
  );
  chassisMesh.name = 'AN94_POLYMER_CHASSIS';

  // True semi-cylindrical arched stamped steel AN-94 dust cover
  const anDust = new THREE.Mesh(
    buildLoftedGeometry(
      'an94_loft_dust_cover',
      [
        { z: -0.154, ring: makeContouredRing(0.0225, 0.036, 0.050, { topBevel: 0.46, bottomBevel: 0.16, topTaper: 0.80, domeHeight: 0.011, samples: 22 }) },
        { z: 0.105, ring: makeContouredRing(0.0232, 0.036, 0.052, { topBevel: 0.46, bottomBevel: 0.16, topTaper: 0.80, domeHeight: 0.012, samples: 22 }) },
        { z: 0.138, ring: makeContouredRing(0.0215, 0.036, 0.048, { topBevel: 0.44, bottomBevel: 0.18, topTaper: 0.76, domeHeight: 0.009, samples: 22 }) },
      ],
      { creaseAngleDeg: 50, tileMeters: 0.18, capBevel: 0.0018 }
    ),
    WEAPON_PBR.russianSteel
  );
  anDust.name = 'AN94_STAMPED_COVER';
  addMechanicalSeamLine(body, 0.0552, 0.0024, 0.294, 0, 0.037, -0.008, 'An94CoverSeam');

  body.add(
    chassisMesh,
    anDust,
    box(0.011, 0.015, 0.325, WEAPON_PBR.parkerizedSteel, 0.029, 0.010, -0.098), // Exposed Nikonov pulley cable channel
    box(0.056, 0.016, 0.175, WEAPON_PBR.rubberGrip, 0, -0.024, -0.246), // Ribbed polymer under-forend grip
    box(0.007, 0.018, 0.105, WEAPON_PBR.parkerizedSteel, -0.029, 0.012, 0.025) // Left Warsaw dovetail rail
  );
  // Stamped dust-cover stiffening ribs + forend cooling louvers
  for (let i = 0; i < 4; i++) {
    body.add(box(0.057, 0.0065, 0.022, WEAPON_PBR.hkPolymer, 0, 0.018, -0.172 - i * 0.046));
  }
  const trig = createTriggerAssembly(WEAPON_PBR.parkerizedSteel, WEAPON_PBR.boltCarrier, 0.96, 0.96);
  trig.position.set(0, -0.034, 0.062);
  body.add(trig);

  addAaaReceiverHardware(body, {
    style: 'ak',
    receiverWidth: 0.054,
    yCenter: 0.010,
    zCenter: 0.0,
    length: 0.25,
    bodyMat: WEAPON_PBR.tulaPlum,
  });
  group.add(body);

  // 2. BARREL_ASSEMBLY: Reciprocating stepped CHF barrel + recoil buffer rod + Abakan figure-8 dual brake (-0.66)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const anBarrelProfile: Array<[number, number]> = [
    [0.0134, -0.20],
    [0.0126, -0.44],
    [0.0114, -0.585],
    [0.0122, -0.594],
  ];
  const barrelMesh = new THREE.Mesh(
    buildAaaLatheZ('an94_aaa2_recip_barrel', anBarrelProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  barrelMesh.name = 'BARREL';
  barrelMesh.position.set(0, 0.022, 0);

  // Iconic vertical figure-8 dual-chamber Abakan hyperburst muzzle brake
  const fig8Brake = buildAaaMuzzleDevice('abakan_fig8', WEAPON_PBR.parkerizedSteel);
  fig8Brake.position.set(0, 0.016, -0.625);

  // Exposed machined steel pulley wheel & stainless braided cable inside right channel
  const pulleyWheel = new THREE.Mesh(cylGeoX(0.0125, 0.0125, 0.010, 18), WEAPON_PBR.knurledSteel);
  pulleyWheel.position.set(0.031, 0.010, -0.246);
  const pulleyPin = new THREE.Mesh(cylGeoX(0.0045, 0.0045, 0.014, 12), WEAPON_PBR.boltCarrier);
  pulleyPin.position.set(0.031, 0.010, -0.246);

  barrel.add(
    barrelMesh,
    fig8Brake,
    pulleyWheel,
    pulleyPin,
    cyl(0.0086, 0.0086, 0.315, WEAPON_PBR.boltCarrier, 0, -0.002, -0.405, 18), // Under-barrel recoil buffer rod
    cyl(0.0018, 0.0018, 0.24, WEAPON_PBR.boltCarrier, 0.031, 0.014, -0.125, 8), // Nikonov cable run
    box(0.022, 0.040, 0.028, WEAPON_PBR.parkerizedSteel, 0, 0.012, -0.465) // Reciprocating gas block collar
  );
  group.add(barrel);

  // 3. OPTIC: Iconic Izhmash 5-spoke rotary star-wheel diopter rear sight + hooded front sight post
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  const diopterWheel = new THREE.Mesh(cylGeoX(0.0145, 0.0145, 0.020, 18), WEAPON_PBR.knurledSteel);
  diopterWheel.position.set(0, 0.070, 0.088);
  optic.add(
    diopterWheel,
    box(0.026, 0.022, 0.040, WEAPON_PBR.russianSteel, 0, 0.058, 0.088),
    box(0.005, 0.025, 0.024, WEAPON_PBR.parkerizedSteel, -0.0145, 0.070, 0.088),
    box(0.005, 0.025, 0.024, WEAPON_PBR.parkerizedSteel, 0.0145, 0.070, 0.088),
    box(0.020, 0.042, 0.024, WEAPON_PBR.parkerizedSteel, 0, 0.044, -0.545),
    tubeZ(0.0135, 0.0028, WEAPON_PBR.parkerizedSteel, 0, 0.065, -0.545),
    box(0.0032, 0.013, 0.0045, WEAPON_PBR.boltCarrier, 0, 0.063, -0.545)
  );
  group.add(optic);

  // 4. MAGAZINE: Signature 15° right-canted marbled Bakelite 5.45×39mm curved magazine
  const mag = buildAaaMagazine('an94_bakelite', WEAPON_PBR.bakelite);
  mag.position.set(0.014, -0.034, -0.085);
  mag.rotation.z = 0.24;
  group.add(mag);

  // 5. BOLT_OR_PUMP: Brushed steel reciprocating bolt carrier + upturned charging handle
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.032, 0.028, -0.04);
  bolt.add(
    box(0.012, 0.017, 0.072, WEAPON_PBR.boltCarrier, -0.005, 0, 0),
    box(0.024, 0.010, 0.014, WEAPON_PBR.parkerizedSteel, 0.011, 0.003, -0.018)
  );
  group.add(bolt);

  // 6. STOCK_ASSEMBLY: Side-folding Tula plum polymer stock + forged steel hinge knuckle + plum grip
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const stockBody = new THREE.Mesh(
    buildLoftedGeometry(
      'an94_loft_fold_stock',
      [
        { z: 0.148, ring: makeContouredRing(0.020, -0.023, 0.033, { topBevel: 0.40, bottomBevel: 0.36, topTaper: 0.88, bottomTaper: 0.84, samples: 20 }) },
        { z: 0.242, ring: makeContouredRing(0.0195, -0.044, 0.030, { topBevel: 0.44, bottomBevel: 0.40, topTaper: 0.82, bottomTaper: 0.78, sideBulge: 0.002, samples: 20 }) },
        { z: 0.345, ring: makeContouredRing(0.0215, -0.062, 0.026, { topBevel: 0.44, bottomBevel: 0.40, topTaper: 0.82, bottomTaper: 0.82, samples: 20 }) },
        { z: 0.392, ring: makeContouredRing(0.022, -0.068, 0.024, { topBevel: 0.40, bottomBevel: 0.38, topTaper: 0.86, bottomTaper: 0.86, samples: 20 }) },
      ],
      { creaseAngleDeg: 50, tileMeters: 0.20, capBevel: 0.0018 }
    ),
    WEAPON_PBR.tulaPlum
  );
  stockBody.name = 'AN94_FOLDING_STOCK';
  const grip = buildAaaPistolGrip(0.118, WEAPON_PBR.tulaPlum, WEAPON_PBR.rubberGrip, WEAPON_PBR.parkerizedSteel, 'ak_bakelite');
  grip.position.set(0, -0.088, 0.105);
  grip.rotation.x = -0.26;
  const hingePin = new THREE.Mesh(cylGeoY(0.005, 0.005, 0.062, 12), WEAPON_PBR.knurledSteel);
  hingePin.position.set(0.024, 0.005, 0.146);
  stock.add(
    grip,
    stockBody,
    hingePin,
    box(0.048, 0.056, 0.024, WEAPON_PBR.parkerizedSteel, 0, 0.005, 0.146), // Forged hinge block
    box(0.046, 0.098, 0.020, WEAPON_PBR.rubberGrip, 0, -0.022, 0.399) // Ribbed elastomer buttpad
  );
  for (let i = 0; i < 4; i++) {
    stock.add(box(0.047, 0.0055, 0.005, WEAPON_PBR.forgedBlack, 0, -0.052 + i * 0.022, 0.409));
  }
  group.add(stock);

  const rightHand = buildTriggerHand(0.1, -0.078);
  const leftHand = buildSupportHand(-0.25, -0.032, accent);
  const muzzle = buildMuzzleFlash(-0.66, 0.022, accent, 0.058);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'an94');
}

/**
 * FAMAS F1 "LE CLAIRON" — TRUE AAA French 5.56mm Bullpup Service Rifle
 * Sculpted matte fiberglass-nylon bullpup chassis with ribbed forend, cheek rest & burst selector,
 * iconic full-length tall carry-handle arch ("The Bugle") with open sight bridge, flip grenade
 * alidade, and central top charging handle nestled inside, stepped CHF barrel with dual rifle-grenade
 * launch rings & slotted flash hider, twin folded tubular steel bipod legs with spring collars &
 * serrated feet, straight 25-round parkerized steel rear magazine, and oversized winter trigger guard.
 */
export function buildFamasRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_famas';
  const accent = 0x38bdf8;

  // 1. BODY: Sculpted bullpup fiberglass shell + ribbed tactical forend + ejection port + winter trigger guard
  const body = new THREE.Group();
  body.name = 'BODY';
  // True 3D sculpted French bullpup fiberglass chassis (contoured cheek-rest dome -> waisted breech -> tapered forend)
  const shellMesh = new THREE.Mesh(
    buildLoftedGeometry(
      'famas_loft_bullpup_shell',
      [
        { z: -0.224, ring: makeContouredRing(0.0235, -0.017, 0.042, { topBevel: 0.42, bottomBevel: 0.38, topTaper: 0.84, bottomTaper: 0.82, samples: 24 }) },
        { z: -0.142, ring: makeContouredRing(0.0268, -0.036, 0.044, { topBevel: 0.38, bottomBevel: 0.36, topTaper: 0.88, bottomTaper: 0.86, sideBulge: 0.002, samples: 24 }) },
        { z: 0.098, ring: makeContouredRing(0.0278, -0.045, 0.044, { topBevel: 0.36, bottomBevel: 0.32, topTaper: 0.88, bottomTaper: 0.88, sideBulge: 0.0022, samples: 24 }) },
        { z: 0.215, ring: makeContouredRing(0.0282, -0.052, 0.045, { topBevel: 0.44, bottomBevel: 0.34, topTaper: 0.84, domeHeight: 0.005, samples: 24 }) },
        { z: 0.260, ring: makeContouredRing(0.0275, -0.054, 0.044, { topBevel: 0.42, bottomBevel: 0.36, topTaper: 0.86, samples: 24 }) },
      ],
      { creaseAngleDeg: 48, tileMeters: 0.20, capBevel: 0.0020 }
    ),
    WEAPON_PBR.hkPolymer
  );
  shellMesh.name = 'BULLPUP_CHASSIS';

  const forendMesh = new THREE.Mesh(
    buildLoftedGeometry(
      'famas_loft_forend',
      [
        { z: -0.246, ring: makeContouredRing(0.023, -0.032, -0.002, { topBevel: 0.24, bottomBevel: 0.44, bottomTaper: 0.78, samples: 20 }) },
        { z: -0.140, ring: makeContouredRing(0.026, -0.038, -0.002, { topBevel: 0.22, bottomBevel: 0.44, bottomTaper: 0.82, samples: 20 }) },
        { z: -0.040, ring: makeContouredRing(0.025, -0.038, -0.002, { topBevel: 0.22, bottomBevel: 0.42, bottomTaper: 0.84, samples: 20 }) },
      ],
      { creaseAngleDeg: 48, tileMeters: 0.18, capBevel: 0.0016 }
    ),
    WEAPON_PBR.xm8Grey
  );
  forendMesh.name = 'RIBBED_FOREND';
  addMechanicalSeamLine(body, 0.0565, 0.0024, 0.460, 0, 0.002, 0.016, 'FamasChassisSeam');

  body.add(
    shellMesh,
    forendMesh,
    box(0.058, 0.019, 0.074, WEAPON_PBR.parkerizedSteel, 0.002, 0.018, 0.142), // Reversible ejection cover
    box(0.059, 0.010, 0.030, WEAPON_PBR.knurledSteel, 0, -0.024, 0.215), // 3-round burst limiter switch
    box(0.022, 0.014, 0.024, WEAPON_PBR.knurledSteel, 0, -0.044, 0.128) // Rear mag catch lever
  );
  // Crisp molded horizontal forend finger grooves & disassembly cross-pins
  for (let i = 0; i < 6; i++) {
    body.add(box(0.0545, 0.0052, 0.015, WEAPON_PBR.rubberGrip, 0, -0.018, -0.074 - i * 0.030));
  }
  for (const pz of [-0.125, 0.085, 0.225]) {
    const pin = new THREE.Mesh(cylGeoX(0.0034, 0.0034, 0.058, 12), WEAPON_PBR.knurledSteel);
    pin.position.set(0, -0.010, pz);
    body.add(pin);
  }
  const trig = createTriggerAssembly(WEAPON_PBR.hkPolymer, WEAPON_PBR.boltCarrier, 1.22, 1.10);
  trig.position.set(0, -0.034, -0.042);
  body.add(trig);
  group.add(body);

  // 2. Iconic FAMAS full-length "Le Clairon" carry-handle arch (permanent structural upper receiver bridge in BODY)
  const archProfile: Array<[number, number]> = [
    [-0.216, 0.042],
    [-0.178, 0.108],
    [0.148, 0.108],
    [0.170, 0.042],
    [0.128, 0.042],
    [0.114, 0.084],
    [-0.150, 0.084],
    [-0.172, 0.042],
  ];
  const archMesh = new THREE.Mesh(
    buildAaaExtrudeX('famas_aaa2_carry_arch', archProfile, 0.036, 0.0028, 0.0028, 0.18),
    WEAPON_PBR.hkPolymer
  );
  archMesh.name = 'CARRY_HANDLE_ARCH';
  const topArchRail = buildAaaPicatinnyRail(0.24, WEAPON_PBR.forgedBlack, 14, 0.021);
  topArchRail.position.set(0, 0.106, -0.022);
  body.add(
    archMesh,
    topArchRail,
    box(0.024, 0.016, 0.020, WEAPON_PBR.parkerizedSteel, 0, 0.112, 0.116), // Rear aperture drum housing
    tubeZ(0.0052, 0.0015, WEAPON_PBR.knurledSteel, 0, 0.115, 0.116), // Peep aperture ring
    box(0.020, 0.016, 0.018, WEAPON_PBR.parkerizedSteel, 0, 0.112, -0.182), // Front sight ears
    box(0.0032, 0.012, 0.0042, WEAPON_PBR.boltCarrier, 0, 0.113, -0.182), // Front sight post
    box(0.028, 0.016, 0.006, WEAPON_PBR.parkerizedSteel, 0, 0.095, -0.148) // Flip-down rifle grenade alidade
  );

  // Reserve OPTIC group for removable top sight attachments
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  group.add(optic);

  // 3. BARREL_ASSEMBLY: Stepped CHF barrel + dual grenade launch rings + slotted French flash hider + twin folded bipod legs (-0.52)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const famasBarrelProfile: Array<[number, number]> = [
    [0.0124, -0.20],
    [0.0124, -0.352],
    [0.0158, -0.358], // Rifle grenade ring 1
    [0.0158, -0.376],
    [0.0122, -0.382],
    [0.0158, -0.400], // Rifle grenade ring 2
    [0.0158, -0.415],
    [0.0120, -0.422],
    [0.0122, -0.468],
  ];
  const barrelMesh = new THREE.Mesh(
    buildAaaLatheZ('famas_aaa2_barrel', famasBarrelProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  barrelMesh.name = 'BARREL';
  barrelMesh.position.set(0, 0.014, 0);

  const flashHider = buildAaaMuzzleDevice('a2_birdcage', WEAPON_PBR.parkerizedSteel);
  flashHider.position.set(0, 0.014, -0.494);

  // Authentic twin folded tubular steel bipod legs with knurled pivot hinges & serrated footpads
  for (const sx of [-1, 1]) {
    const leg = cyl(0.0060, 0.0054, 0.265, WEAPON_PBR.parkerizedSteel, sx * 0.033, 0.033, -0.058, 16);
    const pivot = box(0.012, 0.016, 0.024, WEAPON_PBR.knurledSteel, sx * 0.032, 0.033, -0.188);
    const springCollar = cyl(0.0076, 0.0076, 0.022, WEAPON_PBR.knurledSteel, sx * 0.033, 0.033, -0.156, 14);
    const foot = box(0.011, 0.024, 0.022, WEAPON_PBR.parkerizedSteel, sx * 0.035, 0.028, 0.074);
    barrel.add(leg, pivot, springCollar, foot);
  }
  barrel.add(barrelMesh, flashHider);
  group.add(barrel);

  // 4. MAGAZINE: Authentic straight 25-round parkerized steel French rear bullpup magazine
  const mag = buildAaaMagazine('famas_steel', WEAPON_PBR.parkerizedSteel);
  mag.position.set(0, -0.038, 0.172);
  group.add(mag);

  // 5. BOLT_OR_PUMP: Ambidextrous top cocking handle nested cleanly inside carry-handle arch
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.060, -0.09);
  bolt.add(
    box(0.020, 0.024, 0.044, WEAPON_PBR.boltCarrier, 0, 0, 0),
    box(0.038, 0.010, 0.016, WEAPON_PBR.knurledSteel, 0, 0.012, -0.014)
  );
  group.add(bolt);

  // 6. STOCK_ASSEMBLY: Contoured cheekpiece, thick ribbed rubber recoil buttpad, and sculpted grip
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = buildAaaPistolGrip(0.118, WEAPON_PBR.hkPolymer, WEAPON_PBR.rubberGrip, WEAPON_PBR.forgedBlack, 'hk_ergo');
  grip.position.set(0, -0.084, -0.012);
  grip.rotation.x = -0.22;
  stock.add(
    grip,
    box(0.055, 0.020, 0.110, WEAPON_PBR.rubberGrip, 0, 0.048, 0.205), // Cheek piece
    box(0.060, 0.118, 0.032, WEAPON_PBR.rubberGrip, 0, -0.006, 0.271) // Ribbed rubber recoil pad
  );
  for (let i = 0; i < 5; i++) {
    stock.add(box(0.061, 0.0055, 0.006, WEAPON_PBR.hkPolymer, 0, -0.048 + i * 0.021, 0.287));
  }
  group.add(stock);

  const rightHand = buildTriggerHand(-0.01, -0.076);
  const leftHand = buildSupportHand(-0.2, -0.038, accent);
  const muzzle = buildMuzzleFlash(-0.52, 0.014, accent, 0.054);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'famas');
}

/**
 * MP5A3 — Authentic H&K Roller-Delayed Blowback 9x19mm Submachine Gun
 * Matte parkerized stamped steel receiver, upper cocking tube with forward-left HK slap handle,
 * contoured matte polymer tropical forend, Navy SEF lower with curved trigger assembly,
 * machined HK rotary diopter drum sight, hooded front ring, 3-lug barrel, curved steel 30-rd mag,
 * telescoping dual-rail A3 stock. Clean military Factory finish (zero teal/gold/crimson/neon).
 */
export function buildMp5Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_mp5';
  const accent = 0x22d3ee;

  // 1. BODY: Cylindrical stamped receiver + Navy SEF polymer lower + flared magwell + curved trigger
  const body = new THREE.Group();
  body.name = 'BODY';
  body.add(
    cyl(0.023, 0.023, 0.25, MAT.parkerized, 0, 0.026, 0.0, 22), // Cylindrical stamped upper
    box(0.046, 0.036, 0.23, MAT.parkerized, 0, 0.006, 0.0), // Lower stamped receiver walls
    box(0.044, 0.044, 0.18, MAT.polymer, 0, -0.016, 0.025), // Navy SEF polymer trigger housing
    box(0.044, 0.046, 0.052, MAT.steelDark, 0, -0.034, -0.068), // Welded steel magwell
    box(0.016, 0.022, 0.010, MAT.steelDark, 0, -0.044, -0.038), // Paddle mag release
    box(0.050, 0.009, 0.022, MAT.knurledSteel, 0, -0.014, 0.062) // Ambi fire selector lever
  );
  // Push-pin takedown pins
  for (const pz of [-0.040, 0.105]) {
    const pin = new THREE.Mesh(cylGeoX(0.0034, 0.0034, 0.050, 12), MAT.steel);
    pin.position.set(0, -0.016, pz);
    body.add(pin);
  }
  const trig = createTriggerAssembly(MAT.polymer, MAT.brushed, 0.94, 0.94);
  trig.position.set(0, -0.032, 0.020);
  body.add(trig);
  group.add(body);

  // 2. BARREL_ASSEMBLY: Upper cocking tube + contoured tropical handguard + 3-lug barrel (-0.44)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Contoured tapered HK tropical handguard (ExtrudeGeometry)
  const hgProfile: Array<[number, number]> = [
    [-0.105, 0.032],
    [-0.295, 0.026],
    [-0.295, -0.016],
    [-0.115, -0.024],
  ];
  const hgMesh = new THREE.Mesh(
    extrudeSideProfileX('mp5_tropical_hg', hgProfile, 0.052, 0.004, 0.004),
    MAT.polymer
  );
  hgMesh.name = 'TROPICAL_HANDGUARD';
  const mp5BarrelProfile: Array<[number, number]> = [
    [0.0112, -0.26],
    [0.0112, -0.405],
    [0.0140, -0.410], // 3-lug adapter collar
    [0.0140, -0.436],
    [0.007, -0.440],
  ];
  const barrelMesh = new THREE.Mesh(latheGeoZ('mp5_3lug_barrel', mp5BarrelProfile, 22), MAT.bluedSteel);
  barrelMesh.name = 'BARREL';
  barrelMesh.position.set(0, 0.020, 0);
  barrel.add(
    cyl(0.0155, 0.0155, 0.22, MAT.parkerized, 0, 0.044, -0.21, 18), // Upper cocking tube
    hgMesh,
    barrelMesh,
    box(0.020, 0.020, 0.014, MAT.steelDark, 0, 0.036, -0.32) // Front sling loop block
  );
  group.add(barrel);

  // 3. OPTIC: Iconic H&K rotary diopter drum rear sight & hooded front sight ring
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  const drumSight = new THREE.Mesh(cylGeoY(0.015, 0.015, 0.022, 16), MAT.steelDark);
  drumSight.name = 'DIOPTER_DRUM';
  drumSight.position.set(0, 0.054, 0.085);
  optic.add(
    drumSight,
    box(0.022, 0.014, 0.034, MAT.parkerized, 0, 0.046, 0.085),
    box(0.018, 0.026, 0.022, MAT.parkerized, 0, 0.036, -0.31),
    tubeZ(0.0145, 0.0032, MAT.steelDark, 0, 0.054, -0.31),
    box(0.0035, 0.013, 0.005, MAT.brushed, 0, 0.052, -0.31)
  );
  group.add(optic);

  // 4. MAGAZINE: Signature curved 30-round blued steel 9mm magazine
  const mag = createCurvedMag(0.026, 0.16, 0.042, 0.24, MAT.bluedSteel);
  mag.position.set(0, -0.046, -0.068);
  group.add(mag);

  // 5. BOLT_OR_PUMP: Forward-left HK slap cocking handle
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(-0.022, 0.048, -0.24);
  const knob = new THREE.Mesh(cylGeoX(0.0065, 0.0065, 0.028, 12), MAT.polymer);
  bolt.add(knob);
  group.add(bolt);

  // 6. STOCK_ASSEMBLY: Telescoping dual-rail steel A3 stock + contoured Navy grip
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.114, MAT.polymer);
  grip.position.set(0, -0.082, 0.075);
  grip.rotation.x = -0.24;
  stock.add(
    grip,
    box(0.048, 0.054, 0.026, MAT.parkerized, 0, 0.012, 0.128), // Rear stock endcap
    box(0.007, 0.014, 0.22, MAT.steelDark, -0.026, 0.012, 0.19),
    box(0.007, 0.014, 0.22, MAT.steelDark, 0.026, 0.012, 0.19),
    box(0.048, 0.096, 0.026, MAT.rubber, 0, -0.004, 0.302) // Curved rubber A3 buttpad
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.07, -0.074);
  const leftHand = buildSupportHand(-0.2, -0.026, accent);
  const muzzle = buildMuzzleFlash(-0.44, 0.02, accent, 0.046);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'mp5');
}

/**
 * VSS Vintorez — Authentic Russian 9x39mm Integrally Suppressed Special Sniper Rifle
 * Milled parkerized steel receiver, turned integral perforated suppressor with front iron sight,
 * sculpted laminated birch skeletonized thumbhole stock, Tula plum handguard & 20-rd waffle mag,
 * side-mounted matte PSO-1 scope, curved trigger assembly. Clean Factory finish (zero gold/neon).
 */
export function buildVssRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_vss';
  const accent = 0x10b981;

  // 1. BODY: Milled steel receiver + ribbed top cover + compact Tula plum polymer forend + curved trigger
  const body = new THREE.Group();
  body.name = 'BODY';
  body.add(
    box(0.050, 0.062, 0.23, MAT.parkerized, 0, 0.006, 0.02),
    box(0.046, 0.024, 0.22, MAT.bluedSteel, 0, 0.042, 0.02), // Stamped dust cover
    box(0.050, 0.036, 0.145, MAT.plumPolymer, 0, -0.004, -0.155), // Compact ribbed plum handguard
    box(0.006, 0.010, 0.11, MAT.steelDark, 0.027, 0.012, 0.04) // Side safety lever
  );
  for (let i = 0; i < 4; i++) {
    body.add(box(0.052, 0.005, 0.016, MAT.rubber, 0, -0.006, -0.105 - i * 0.028));
  }
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.94, 0.94);
  trig.position.set(0, -0.026, 0.065);
  body.add(trig);
  group.add(body);

  // 2. BARREL_ASSEMBLY: Turned full-length integral cylindrical suppressor (tip at -0.68)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const vssSuppProfile: Array<[number, number]> = [
    [0.0205, -0.22],
    [0.0225, -0.232], // Locking ring
    [0.0225, -0.246],
    [0.0215, -0.250],
    [0.0215, -0.665],
    [0.0195, -0.678], // Recessed endcap
    [0.0085, -0.680],
  ];
  const suppMesh = new THREE.Mesh(latheGeoZ('vss_integral_supp', vssSuppProfile, 24), MAT.bluedSteel);
  suppMesh.name = 'INTEGRAL_SUPPRESSOR';
  suppMesh.position.set(0, 0.020, 0);
  barrel.add(
    suppMesh,
    cyl(0.0228, 0.0228, 0.014, MAT.knurledSteel, 0, 0.020, -0.275, 20), // Knurled takedown collar
    box(0.020, 0.014, 0.040, MAT.steelDark, 0, 0.046, -0.23), // Tangent rear sight on suppressor
    box(0.014, 0.026, 0.020, MAT.steelDark, 0, 0.048, -0.64) // Suppressor front sight post
  );
  group.add(barrel);

  // 3. OPTIC: Side-dovetail mounted matte anodized PSO-1 4x24 optical scope
  const optic = createScopeSight(MAT.gunmetal);
  optic.scale.set(0.86, 0.86, 0.84);
  optic.position.set(0, 0.056, 0.01);
  // Characteristic Russian side dovetail mount arm on left flank
  optic.add(box(0.014, 0.056, 0.088, MAT.parkerized, -0.028, -0.012, 0.01));
  group.add(optic);

  // 4. MAGAZINE: 20-rd waffle-ribbed 9x39mm Tula plum polymer magazine
  const mag = createCurvedMag(0.034, 0.145, 0.062, 0.10, MAT.plumPolymer);
  mag.position.set(0, -0.028, -0.065);
  group.add(mag);

  // 5. BOLT_OR_PUMP: Brushed steel bolt handle
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.028, 0.030, 0.0);
  bolt.add(box(0.024, 0.012, 0.042, MAT.stainlessMatch, 0, 0, 0));
  group.add(bolt);

  // 6. STOCK_ASSEMBLY: Sculpted laminated birch skeletonized thumbhole stock (ExtrudeGeometry)
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  // Cached outer-profile extruded struts + rear bridge for zero geometry leaks across builds
  const upperBeamProfile: Array<[number, number]> = [
    [0.125, 0.024],
    [0.376, 0.018],
    [0.376, -0.008],
    [0.125, -0.006],
  ];
  const lowerBeamProfile: Array<[number, number]> = [
    [0.095, -0.084],
    [0.376, -0.082],
    [0.376, -0.108],
    [0.108, -0.116],
  ];
  const rearBridgeProfile: Array<[number, number]> = [
    [0.332, 0.018],
    [0.380, 0.018],
    [0.382, -0.108],
    [0.332, -0.106],
  ];
  stock.add(
    new THREE.Mesh(extrudeSideProfileX('vss_stock_top', upperBeamProfile, 0.038, 0.003, 0.003), MAT.birchLaminate),
    new THREE.Mesh(extrudeSideProfileX('vss_stock_bot', lowerBeamProfile, 0.038, 0.003, 0.003), MAT.birchLaminate),
    new THREE.Mesh(extrudeSideProfileX('vss_stock_rear', rearBridgeProfile, 0.042, 0.003, 0.003), MAT.birchLaminate),
    box(0.046, 0.132, 0.020, MAT.rubber, 0, -0.044, 0.392)
  );
  const grip = createErgonomicPistolGrip(0.105, MAT.birchLaminate);
  grip.position.set(0, -0.072, 0.112);
  grip.rotation.x = -0.22;
  stock.add(grip);
  group.add(stock);

  const rightHand = buildTriggerHand(0.11, -0.076);
  const leftHand = buildSupportHand(-0.18, -0.028, accent);
  const muzzle = buildMuzzleFlash(-0.68, 0.02, accent, 0.036);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'vss');
}
