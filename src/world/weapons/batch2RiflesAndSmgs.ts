import * as THREE from 'three';
import {
  PALETTE as MAT,
  finalizeRig,
  addBox,
  addCyl,
  cylGeoX,
  createPicatinnyRail,
  createStandardStock,
  createSkeletonStock,
  createFoldedStock,
  createReflexSight,
  createIronSights,
  createHoloSight,
  createScopeSight,
  createSuppressor,
  createMuzzleBrake,
  createForegrip,
  createAngledGrip,
  createCurvedMag,
  createDrumMag,
  createTacticalLaser,
  createHandRig,
  createMuzzleOrigin,
  createClassicWoodStock,
  createErgonomicPistolGrip,
  createTriggerAssembly,
  addReceiverDetails,
  addGripTexture,
  extrudeSideProfileX,
  latheGeoZ,
  tubeCurveGeo,
} from '../weaponParts';
import { WEAPON_PBR, addVisibleCartridgeStack } from '../weaponPbrSurfaceLab';
import {
  addAaaReceiverHardware,
  buildAaaEotechExps3,
  buildAaaExtrudeX,
  buildAaaFlipSight,
  buildAaaForegrip,
  buildAaaLatheZ,
  buildAaaMagazine,
  buildAaaMuzzleDevice,
  buildAaaPeq15Laser,
  buildAaaPicatinnyRail,
  buildAaaPistolGrip,
  buildAaaScoutLight,
} from './aaaGunsmithKit';
import {
  addMechanicalSeamLine,
  buildLoftedGeometry,
  makeContouredRing,
  makeOctagonalRing,
} from './sculptedLoftEngine';

// ============================================================================
// BATCH 2: ASSAULT RIFLES (8) & SUBMACHINE GUNS (9) — AAA MULTI-CHANNEL PBR REMASTER
// ============================================================================

export function buildAUG() {
  const group = new THREE.Group();
  group.name = 'WEAPON_AUG';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Steyr AUG A1/A3 — TRUE 3D Multi-Station Sculpted Olive-Drab Polymer Bullpup Hull + Cast Alloy Receiver
  const augChassisGeo = buildLoftedGeometry(
    'aug_loft3d_od_chassis',
    [
      { z: -0.186, ring: makeContouredRing(0.022, -0.036, 0.035, { topBevel: 0.34, bottomBevel: 0.36, topTaper: 0.86, bottomTaper: 0.84, samples: 24 }) },
      { z: -0.120, ring: makeContouredRing(0.025, -0.041, 0.037, { topBevel: 0.30, bottomBevel: 0.34, topTaper: 0.88, bottomTaper: 0.86, samples: 24 }) },
      { z: -0.040, ring: makeContouredRing(0.027, -0.044, 0.038, { topBevel: 0.28, bottomBevel: 0.34, topTaper: 0.90, bottomTaper: 0.88, samples: 24 }) },
      { z: 0.045, ring: makeContouredRing(0.0285, -0.048, 0.040, { topBevel: 0.30, bottomBevel: 0.32, topTaper: 0.88, bottomTaper: 0.92, sideBulge: 0.002, samples: 24 }) },
      { z: 0.130, ring: makeContouredRing(0.0295, -0.054, 0.042, { topBevel: 0.36, bottomBevel: 0.30, topTaper: 0.82, bottomTaper: 0.94, domeHeight: 0.005, sideBulge: 0.003, samples: 24 }) },
      { z: 0.215, ring: makeContouredRing(0.030, -0.056, 0.043, { topBevel: 0.38, bottomBevel: 0.30, topTaper: 0.78, bottomTaper: 0.94, domeHeight: 0.006, sideBulge: 0.003, samples: 24 }) },
      { z: 0.286, ring: makeContouredRing(0.029, -0.058, 0.044, { topBevel: 0.36, bottomBevel: 0.28, topTaper: 0.80, bottomTaper: 0.92, domeHeight: 0.004, samples: 24 }) },
    ],
    { creaseAngleDeg: 52, tileMeters: 0.22, capBevel: 0.0024 }
  );
  const augChassis = new THREE.Mesh(augChassisGeo, WEAPON_PBR.steyrOd);
  augChassis.name = 'PolymerChassis';
  body.add(augChassis);

  // Cast parkerized alloy upper receiver housing with arched top spine & sculpted barrel-lock collar
  const augUpperGeo = buildLoftedGeometry(
    'aug_loft3d_alloy_receiver',
    [
      { z: -0.198, ring: makeContouredRing(0.021, 0.034, 0.066, { topBevel: 0.34, bottomBevel: 0.18, topTaper: 0.82, domeHeight: 0.005, samples: 22 }) },
      { z: -0.145, ring: makeContouredRing(0.0235, 0.034, 0.068, { topBevel: 0.28, bottomBevel: 0.16, topTaper: 0.84, domeHeight: 0.004, samples: 22 }) },
      { z: 0.020, ring: makeContouredRing(0.0235, 0.034, 0.068, { topBevel: 0.26, bottomBevel: 0.16, topTaper: 0.86, domeHeight: 0.004, samples: 22 }) },
      { z: 0.088, ring: makeContouredRing(0.0225, 0.034, 0.064, { topBevel: 0.30, bottomBevel: 0.18, topTaper: 0.84, samples: 22 }) },
      { z: 0.098, ring: makeContouredRing(0.021, 0.034, 0.042, { topBevel: 0.32, bottomBevel: 0.18, topTaper: 0.82, samples: 22 }) },
    ],
    { creaseAngleDeg: 44, tileMeters: 0.18, capBevel: 0.0018 }
  );
  const augUpper = new THREE.Mesh(augUpperGeo, WEAPON_PBR.parkerizedSteel);
  augUpper.name = 'AlloyReceiver';
  body.add(augUpper);
  // Crisp mechanical seam between cast alloy upper and OD polymer bullpup hull
  addMechanicalSeamLine(body, 0.049, 0.0032, 0.288, 0, 0.035, -0.052, 'AugReceiverSeam');

  // Contoured ribbed matte rubber recoil buttpad + rear takedown latch pin
  const augPadGeo = buildLoftedGeometry(
    'aug_loft3d_buttpad',
    [
      { z: 0.284, ring: makeContouredRing(0.030, -0.060, 0.045, { topBevel: 0.36, bottomBevel: 0.30, topTaper: 0.82, bottomTaper: 0.92, samples: 20 }) },
      { z: 0.308, ring: makeContouredRing(0.0285, -0.058, 0.043, { topBevel: 0.38, bottomBevel: 0.32, topTaper: 0.80, bottomTaper: 0.90, samples: 20 }) },
    ],
    { creaseAngleDeg: 50, tileMeters: 0.14, capBevel: 0.002 }
  );
  const augPad = new THREE.Mesh(augPadGeo, WEAPON_PBR.rubberGrip);
  augPad.name = 'RubberButtpad';
  body.add(augPad);
  for (let i = 0; i < 5; i++) {
    addBox(body, 0.056, 0.0055, 0.0055, WEAPON_PBR.hkPolymer, 0, -0.046 + i * 0.020, 0.310, `ButtRib_${i}`);
  }
  addBox(body, 0.052, 0.015, 0.248, WEAPON_PBR.chfBarrel, 0, 0.025, -0.055, 'ReceiverShearPlate');
  // Ambidextrous ejection ports, brass deflector & cross-bolt safety block
  addBox(body, 0.058, 0.024, 0.072, WEAPON_PBR.hkPolymer, 0, 0.022, 0.16, 'EjectionPort');
  addBox(body, 0.060, 0.012, 0.086, WEAPON_PBR.rubberGrip, 0, 0.005, 0.06, 'BrassDeflector');
  addBox(body, 0.063, 0.012, 0.014, WEAPON_PBR.knurledSteel, 0, -0.026, -0.022, 'CrossBoltSafety');

  // Sculpted Steyr grip + iconic curved full-hand winter trigger guard + TRIGGER_SHOE
  const grip = buildAaaPistolGrip(0.112, WEAPON_PBR.steyrOd, WEAPON_PBR.steyrOd, WEAPON_PBR.hkPolymer, 'hk_ergo');
  grip.position.set(0, -0.078, -0.036);
  grip.rotation.x = -0.22;
  body.add(grip);

  const winterGuard = new THREE.Mesh(
    tubeCurveGeo(
      'aug_aaa_winter_guard',
      [
        [0, -0.038, -0.134],
        [0, -0.082, -0.132],
        [0, -0.120, -0.114],
        [0, -0.128, -0.064],
        [0, -0.124, -0.024],
      ],
      0.0064,
      20,
      12
    ),
    WEAPON_PBR.steyrOd
  );
  winterGuard.name = 'FullHandTriggerGuard';
  body.add(winterGuard);

  const trig = createTriggerAssembly(WEAPON_PBR.steyrOd, WEAPON_PBR.boltCarrier, 0.92, 0.92);
  trig.position.set(0, -0.028, -0.082);
  body.add(trig);

  // Rear bullpup magazine well with paddle release + steel takedown cross-lock
  addBox(body, 0.052, 0.044, 0.088, WEAPON_PBR.parkerizedSteel, 0, -0.042, 0.16, 'RearMagWell');
  addBox(body, 0.024, 0.020, 0.014, WEAPON_PBR.knurledSteel, 0, -0.058, 0.208, 'MagReleaseButton');
  addAaaReceiverHardware(body, {
    style: 'bullpup',
    receiverWidth: 0.054,
    yCenter: 0.014,
    zCenter: 0.04,
    length: 0.28,
    bodyMat: WEAPON_PBR.steyrOd,
  });
  group.add(body);

  // Quick-change stepped CHF barrel + gas regulator plug + tulip flash hider + folding vertical foregrip
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const augBrlProfile: Array<[number, number]> = [
    [0.0158, -0.18],
    [0.0148, -0.248],
    [0.0124, -0.264],
    [0.0116, -0.506],
  ];
  const augBrl = new THREE.Mesh(
    buildAaaLatheZ('aug_aaa2_chf_barrel', augBrlProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  augBrl.name = 'Barrel';
  augBrl.position.set(0, 0.045, 0);
  barrel.add(augBrl);

  const tulip = buildAaaMuzzleDevice('tulip_aug', WEAPON_PBR.parkerizedSteel);
  tulip.position.set(0, 0.045, -0.534);
  barrel.add(tulip);

  addCyl(barrel, 0.0092, 0.0092, 0.105, WEAPON_PBR.boltCarrier, 0.018, 0.052, -0.236, 'GasCylinder', true);
  addCyl(barrel, 0.0114, 0.0114, 0.020, WEAPON_PBR.knurledSteel, 0.018, 0.052, -0.288, 'GasRegulatorPlug', true);
  addBox(barrel, 0.024, 0.028, 0.036, WEAPON_PBR.parkerizedSteel, 0, 0.030, -0.22, 'BarrelReleaseLatch');

  // Authentic Steyr folding front vertical foregrip with hinge knuckle seated directly into barrel release collar
  const augFg = buildAaaForegrip('aug_folding', WEAPON_PBR.steyrOd, WEAPON_PBR.parkerizedSteel);
  augFg.position.set(0, 0.036, -0.232);
  barrel.add(augFg);
  group.add(barrel);

  // Iconic integrated Swarovski 1.5x tubular optical scope carry handle + knurled turrets + emerald dichroic AR lenses
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  const swaroArchProfile: Array<[number, number]> = [
    [-0.178, 0.064],
    [-0.146, 0.106],
    [0.036, 0.106],
    [0.058, 0.064],
    [0.018, 0.064],
    [0.005, 0.085],
    [-0.126, 0.085],
    [-0.144, 0.064],
  ];
  const swaroArch = new THREE.Mesh(
    buildAaaExtrudeX('aug_aaa2_swaro_arch', swaroArchProfile, 0.024, 0.0024, 0.0024, 0.16),
    WEAPON_PBR.parkerizedSteel
  );
  swaroArch.name = 'SwarovskiArchMount';
  optic.add(swaroArch);

  const swaroTubeProfile: Array<[number, number]> = [
    [0.0188, 0.064],
    [0.0198, 0.056],
    [0.0184, 0.022],
    [0.0176, -0.142],
    [0.0200, -0.178],
    [0.0200, -0.196],
    [0.0168, -0.196],
  ];
  const swaroTube = new THREE.Mesh(
    buildAaaLatheZ('aug_aaa2_swaro_tube', swaroTubeProfile, 26),
    WEAPON_PBR.forgedBlack
  );
  swaroTube.name = 'SwarovskiTube';
  swaroTube.position.set(0, 0.099, 0);
  optic.add(swaroTube);
  addCyl(optic, 0.0208, 0.0208, 0.028, WEAPON_PBR.knurledSteel, 0, 0.099, -0.118, 'ScopeTurretBand', true);
  addCyl(optic, 0.0055, 0.0055, 0.008, WEAPON_PBR.knurledSteel, 0, 0.120, -0.118, 'SwaroElevKnob', false);
  const swaroWind = new THREE.Mesh(cylGeoX(0.0055, 0.0055, 0.008, 12), WEAPON_PBR.knurledSteel);
  swaroWind.position.set(0.021, 0.099, -0.118);
  optic.add(swaroWind);
  addCyl(optic, 0.0166, 0.0166, 0.004, WEAPON_PBR.lensEmerald, 0, 0.099, -0.192, 'ScopeLensFront', true);
  addCyl(optic, 0.0162, 0.0162, 0.004, WEAPON_PBR.lensEmerald, 0, 0.099, 0.060, 'ScopeLensRear', true);
  addBox(optic, 0.0052, 0.009, 0.016, WEAPON_PBR.boltCarrier, 0, 0.121, -0.178, 'BackupFrontPost');
  addBox(optic, 0.014, 0.008, 0.014, WEAPON_PBR.forgedBlack, 0, 0.120, 0.038, 'BackupRearNotch');
  group.add(optic);

  // Iconic Steyr AUG Translucent Amber Waffle Magazine with 11 gleaming stacked 5.56 brass/copper cartridges!
  const mag = buildAaaMagazine('aug_waffle_amber', WEAPON_PBR.amberMag);
  mag.scale.z = -1; // Bullpup rear-curved Steyr feed orientation
  mag.position.set(0, -0.05, 0.16);
  group.add(mag);

  // Forward left-side folding charging handle with fluted polymer paddle
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.0062, 0.0062, 0.148, WEAPON_PBR.boltCarrier, -0.026, 0.052, -0.16, 'ChargingRod', true);
  addBox(bolt, 0.028, 0.016, 0.034, WEAPON_PBR.rubberGrip, -0.038, 0.058, -0.214, 'ChargingHandleKnob');
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.016, 0.024, 0.022, WEAPON_PBR.parkerizedSteel, -0.034, -0.02, 0.26, 'SlingSwivelPin');
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.08, -0.04),
    new THREE.Vector3(0, -0.04, -0.23)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.045, -0.56));

  return finalizeRig(group, 'aug');
}

export function buildG36() {
  const group = new THREE.Group();
  group.name = 'WEAPON_G36';

  const body = new THREE.Group();
  body.name = 'BODY';
  // H&K G36K/E — TRUE 3D Multi-Station Sculpted Charcoal Fiberglass Receiver + Tapered Trapezoidal 4-Vent Handguard
  const g36RecGeo = buildLoftedGeometry(
    'g36_loft3d_receiver',
    [
      { z: -0.148, ring: makeContouredRing(0.027, -0.022, 0.054, { topBevel: 0.22, bottomBevel: 0.24, topTaper: 0.86, bottomTaper: 0.90, samples: 24 }) },
      { z: -0.088, ring: makeContouredRing(0.0278, -0.056, 0.054, { topBevel: 0.20, bottomBevel: 0.22, topTaper: 0.86, bottomTaper: 0.88, sideBulge: 0.0014, samples: 24 }) },
      { z: 0.050, ring: makeContouredRing(0.0278, -0.056, 0.054, { topBevel: 0.20, bottomBevel: 0.22, topTaper: 0.86, bottomTaper: 0.86, sideBulge: 0.0014, samples: 24 }) },
      { z: 0.108, ring: makeContouredRing(0.0265, -0.024, 0.054, { topBevel: 0.22, bottomBevel: 0.22, topTaper: 0.86, bottomTaper: 0.90, samples: 24 }) },
    ],
    { creaseAngleDeg: 42, tileMeters: 0.20, capBevel: 0.0018 }
  );
  const g36Rec = new THREE.Mesh(g36RecGeo, WEAPON_PBR.hkPolymer);
  g36Rec.name = 'G36UpperReceiver';
  body.add(g36Rec);

  // Sculpted trapezoidal-octagonal 4-vent HK handguard tapering forward with chamfered grip flutes
  const g36HgGeo = buildLoftedGeometry(
    'g36_loft3d_handguard',
    [
      { z: -0.372, ring: makeOctagonalRing(0.0242, -0.022, 0.044, 0.30, 24) },
      { z: -0.295, ring: makeOctagonalRing(0.0258, -0.024, 0.046, 0.28, 24) },
      { z: -0.210, ring: makeOctagonalRing(0.0266, -0.025, 0.047, 0.26, 24) },
      { z: -0.144, ring: makeOctagonalRing(0.0270, -0.026, 0.048, 0.26, 24) },
    ],
    { creaseAngleDeg: 40, tileMeters: 0.18, capBevel: 0.0016 }
  );
  const g36Hg = new THREE.Mesh(g36HgGeo, WEAPON_PBR.hkPolymer);
  g36Hg.name = 'HandguardBody';
  body.add(g36Hg);
  addMechanicalSeamLine(body, 0.055, 0.072, 0.0036, 0, 0.012, -0.146, 'G36HandguardSeam');

  addCyl(body, 0.019, 0.019, 0.215, WEAPON_PBR.parkerizedSteel, 0, 0.015, -0.255, 'InnerHeatshield', true);
  addCyl(body, 0.0065, 0.0065, 0.195, WEAPON_PBR.boltCarrier, 0, 0.038, -0.25, 'ShortStrokeGasPiston', true);
  for (let i = 0; i < 4; i++) {
    addBox(body, 0.0545, 0.013, 0.030, WEAPON_PBR.rubberGrip, 0, 0.022, -0.174 - i * 0.046, `HandguardVentTop_${i}`);
    addBox(body, 0.0545, 0.011, 0.030, WEAPON_PBR.rubberGrip, 0, -0.006, -0.174 - i * 0.046, `HandguardVentBot_${i}`);
  }
  const bottomRail = buildAaaPicatinnyRail(0.185, WEAPON_PBR.forgedBlack, 11, 0.022);
  bottomRail.rotation.z = Math.PI;
  bottomRail.position.set(0, -0.026, -0.252);
  body.add(bottomRail);

  const magWell = addBox(body, 0.056, 0.056, 0.088, WEAPON_PBR.hkPolymer, 0, -0.046, -0.09, 'MagWell');
  magWell.rotation.x = 0.1;

  const grip = buildAaaPistolGrip(0.118, WEAPON_PBR.hkPolymer, WEAPON_PBR.rubberGrip, WEAPON_PBR.forgedBlack, 'hk_ergo');
  grip.position.set(0, -0.096, 0.06);
  grip.rotation.x = -0.26;
  body.add(grip);

  const trig = createTriggerAssembly(WEAPON_PBR.hkPolymer, WEAPON_PBR.boltCarrier, 1.0, 0.96);
  trig.position.set(0, -0.048, 0.016);
  body.add(trig);

  addBox(body, 0.058, 0.012, 0.026, WEAPON_PBR.knurledSteel, 0, -0.032, 0.042, 'AmbiFireSelector');
  addBox(body, 0.060, 0.022, 0.024, WEAPON_PBR.hkPolymer, 0.014, 0.022, 0.02, 'ShellDeflectorBump');
  addAaaReceiverHardware(body, {
    style: 'hk',
    receiverWidth: 0.054,
    yCenter: 0.014,
    zCenter: -0.02,
    length: 0.24,
    bodyMat: WEAPON_PBR.hkPolymer,
  });
  group.add(body);

  // Iconic H&K G36 Dual-Optic Sculpted Carry Handle (permanent structural receiver bridge in BODY so sight installation sits cleanly atop topRail)
  const carryProfile: Array<[number, number]> = [
    [-0.208, 0.050],
    [-0.178, 0.114],
    [0.096, 0.114],
    [0.108, 0.050],
    [0.064, 0.050],
    [0.054, 0.086],
    [-0.146, 0.086],
    [-0.164, 0.050],
  ];
  const carryArch = new THREE.Mesh(
    buildAaaExtrudeX('g36_aaa2_dual_optic_carry', carryProfile, 0.036, 0.0030, 0.0030, 0.18),
    WEAPON_PBR.hkPolymer
  );
  carryArch.name = 'CarryHandleBridge';
  body.add(carryArch);

  const g36ScopeProfile: Array<[number, number]> = [
    [0.0168, 0.116],
    [0.0150, 0.092],
    [0.0145, -0.056],
    [0.0170, -0.082],
    [0.0140, -0.082],
  ];
  const g36Scope = new THREE.Mesh(
    buildAaaLatheZ('g36_aaa2_integral_scope', g36ScopeProfile, 24),
    WEAPON_PBR.forgedBlack
  );
  g36Scope.name = 'Integral3xScope';
  g36Scope.position.set(0, 0.098, 0);
  body.add(g36Scope);
  addCyl(body, 0.0140, 0.0140, 0.004, WEAPON_PBR.lensSapphire, 0, 0.098, -0.078, 'ScopeObjectiveLens', true);
  addCyl(body, 0.0140, 0.0140, 0.004, WEAPON_PBR.lensSapphire, 0, 0.098, 0.112, 'ScopeOcularLens', true);

  const topRail = buildAaaPicatinnyRail(0.258, WEAPON_PBR.forgedBlack, 15, 0.022);
  topRail.position.set(0, 0.113, -0.042);
  body.add(topRail);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  const holo = createReflexSight(WEAPON_PBR.forgedBlack);
  holo.position.set(0, 0.120, -0.028);
  holo.traverse((c) => {
    if (c instanceof THREE.Mesh && c.name === 'ReflexLens') {
      c.material = WEAPON_PBR.lensRuby;
    }
  });
  optic.add(holo);
  group.add(optic);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const g36BrlProfile: Array<[number, number]> = [
    [0.0142, -0.32],
    [0.0128, -0.515],
  ];
  const g36Brl = new THREE.Mesh(
    buildAaaLatheZ('g36_aaa2_barrel', g36BrlProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  g36Brl.name = 'Barrel';
  g36Brl.position.set(0, 0.015, 0);
  barrel.add(g36Brl);

  const fh = buildAaaMuzzleDevice('a2_birdcage', WEAPON_PBR.parkerizedSteel);
  fh.position.set(0, 0.015, -0.548);
  barrel.add(fh);

  const vGrip = buildAaaForegrip('stubby', WEAPON_PBR.hkPolymer, WEAPON_PBR.forgedBlack);
  vGrip.position.set(0, -0.025, -0.26);
  barrel.add(vGrip);
  const peq = buildAaaPeq15Laser(WEAPON_PBR.forgedBlack, WEAPON_PBR.parkerizedSteel);
  peq.rotation.z = -Math.PI / 2;
  peq.position.set(0.036, 0.015, -0.305);
  barrel.add(peq);
  group.add(barrel);

  // Iconic H&K Smoked Translucent Polymer Magazine with coupling lugs & 11 gleaming stacked brass 5.56 cartridges!
  const mag = buildAaaMagazine('hk_smoked_g36', WEAPON_PBR.smokedMag);
  mag.position.set(0, -0.065, -0.09);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.022, 0.016, 0.12, WEAPON_PBR.boltCarrier, 0, 0.056, -0.11, 'SwivelCockingBar');
  addCyl(bolt, 0.009, 0.009, 0.028, WEAPON_PBR.knurledSteel, 0, 0.056, -0.172, 'FlipCockingKnob', false);
  group.add(bolt);

  // Signature G36 side-folding skeletonized polymer stock with hinge knuckle & rubber buttpad
  const stock = createSkeletonStock(0.25, WEAPON_PBR.hkPolymer);
  addBox(stock, 0.048, 0.082, 0.032, WEAPON_PBR.parkerizedSteel, 0, -0.01, 0.015, 'FoldingStockHinge');
  stock.position.set(0, 0.005, 0.11);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.10, 0.06),
    new THREE.Vector3(0, -0.07, -0.26)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.015, -0.58));

  return finalizeRig(group, 'g36');
}

export function buildGroza() {
  const group = new THREE.Group();
  group.name = 'WEAPON_GROZA';

  const body = new THREE.Group();
  body.name = 'BODY';
  // OTs-14-4A GROZA-4 (9×39mm Subsonic Bullpup) — TRUE 3D Stamped Steel Receiver + Arched AK Dust Cover + Rounded Walnut/Birch Handguards
  const grozaRecGeo = buildLoftedGeometry(
    'groza_loft3d_stamped_rec',
    [
      { z: -0.116, ring: makeContouredRing(0.0265, -0.034, 0.036, { topBevel: 0.16, bottomBevel: 0.20, topTaper: 0.96, bottomTaper: 0.94, samples: 24 }) },
      { z: 0.040, ring: makeContouredRing(0.0272, -0.036, 0.036, { topBevel: 0.14, bottomBevel: 0.20, topTaper: 0.98, bottomTaper: 0.95, samples: 24 }) },
      { z: 0.160, ring: makeContouredRing(0.0272, -0.036, 0.036, { topBevel: 0.14, bottomBevel: 0.20, topTaper: 0.98, bottomTaper: 0.95, samples: 24 }) },
      { z: 0.238, ring: makeContouredRing(0.0268, -0.034, 0.036, { topBevel: 0.16, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 0.94, samples: 24 }) },
    ],
    { creaseAngleDeg: 38, tileMeters: 0.20, capBevel: 0.0014 }
  );
  const grozaRec = new THREE.Mesh(grozaRecGeo, WEAPON_PBR.russianSteel);
  grozaRec.name = 'StampedReceiver';
  body.add(grozaRec);

  // Authentic semi-cylindrical arched stamped steel bullpup dust cover
  const grozaCoverGeo = buildLoftedGeometry(
    'groza_loft3d_dust_cover',
    [
      { z: -0.112, ring: makeContouredRing(0.0248, 0.035, 0.056, { topBevel: 0.44, bottomBevel: 0.12, topTaper: 0.80, domeHeight: 0.011, samples: 24 }) },
      { z: 0.050, ring: makeContouredRing(0.0258, 0.035, 0.057, { topBevel: 0.44, bottomBevel: 0.12, topTaper: 0.82, domeHeight: 0.011, samples: 24 }) },
      { z: 0.232, ring: makeContouredRing(0.0252, 0.035, 0.055, { topBevel: 0.44, bottomBevel: 0.12, topTaper: 0.80, domeHeight: 0.010, samples: 24 }) },
    ],
    { creaseAngleDeg: 52, tileMeters: 0.20, capBevel: 0.0014 }
  );
  const grozaCover = new THREE.Mesh(grozaCoverGeo, WEAPON_PBR.russianSteel);
  grozaCover.name = 'StampedDustCover';
  body.add(grozaCover);
  addMechanicalSeamLine(body, 0.055, 0.0032, 0.348, 0, 0.035, 0.06, 'GrozaCoverSeam');

  // Stamped dust cover stiffening ribs & cross-rivets
  for (let i = 0; i < 3; i++) {
    addBox(body, 0.044, 0.0045, 0.012, WEAPON_PBR.chfBarrel, 0, 0.066, -0.04 + i * 0.065, `GrozaCoverRib_${i}`);
  }
  for (const rz of [-0.088, 0.022, 0.145, 0.198]) {
    const rivet = new THREE.Mesh(cylGeoX(0.0032, 0.0032, 0.058, 12), WEAPON_PBR.chfBarrel);
    rivet.position.set(0, -0.012, rz);
    body.add(rivet);
  }
  addBox(body, 0.056, 0.024, 0.066, WEAPON_PBR.rubberGrip, 0, 0.068, 0.142, 'CheekRestPad');
  addBox(body, 0.058, 0.096, 0.028, WEAPON_PBR.rubberGrip, 0, 0.0, 0.244, 'BullpupButtpad');

  // Sculpted Bakelite forward pistol grip + external steel trigger linkage bar + TRIGGER_SHOE
  const grip = buildAaaPistolGrip(0.112, WEAPON_PBR.bakelite, WEAPON_PBR.bakelite, WEAPON_PBR.parkerizedSteel, 'ak_bakelite');
  grip.position.set(0, -0.075, -0.088);
  grip.rotation.x = -0.24;
  body.add(grip);

  const trig = createTriggerAssembly(WEAPON_PBR.parkerizedSteel, WEAPON_PBR.boltCarrier, 0.94, 0.94);
  trig.position.set(0, -0.028, -0.132);
  body.add(trig);

  addBox(body, 0.058, 0.010, 0.228, WEAPON_PBR.parkerizedSteel, 0, -0.015, 0.03, 'ExternalTriggerLinkRod');

  // True 3D rounded oiled birch upper handguard & palm-swell oiled walnut lower handguard
  const grozaUpperWood = new THREE.Mesh(
    buildLoftedGeometry(
      'groza_loft3d_upper_wood',
      [
        { z: -0.254, ring: makeContouredRing(0.0205, 0.023, 0.052, { topBevel: 0.46, bottomBevel: 0.20, topTaper: 0.78, domeHeight: 0.007, samples: 22 }) },
        { z: -0.180, ring: makeContouredRing(0.0238, 0.022, 0.055, { topBevel: 0.46, bottomBevel: 0.20, topTaper: 0.80, domeHeight: 0.008, sideBulge: 0.002, samples: 22 }) },
        { z: -0.108, ring: makeContouredRing(0.0228, 0.022, 0.056, { topBevel: 0.44, bottomBevel: 0.20, topTaper: 0.80, domeHeight: 0.007, samples: 22 }) },
      ],
      { creaseAngleDeg: 58, tileMeters: 0.16, capBevel: 0.0018 }
    ),
    WEAPON_PBR.birch
  );
  grozaUpperWood.name = 'UpperWoodHandguard';
  const grozaLowerWood = new THREE.Mesh(
    buildLoftedGeometry(
      'groza_loft3d_lower_wood',
      [
        { z: -0.250, ring: makeContouredRing(0.0215, -0.010, 0.020, { topBevel: 0.18, bottomBevel: 0.44, bottomTaper: 0.80, samples: 22 }) },
        { z: -0.178, ring: makeContouredRing(0.0265, -0.018, 0.020, { topBevel: 0.18, bottomBevel: 0.46, bottomTaper: 0.84, sideBulge: 0.0032, samples: 22 }) },
        { z: -0.108, ring: makeContouredRing(0.0245, -0.013, 0.020, { topBevel: 0.18, bottomBevel: 0.42, bottomTaper: 0.86, samples: 22 }) },
      ],
      { creaseAngleDeg: 58, tileMeters: 0.16, capBevel: 0.0018 }
    ),
    WEAPON_PBR.walnut
  );
  grozaLowerWood.name = 'LowerWoodHandguard';
  body.add(grozaUpperWood, grozaLowerWood);
  addMechanicalSeamLine(body, 0.048, 0.0032, 0.144, 0, 0.021, -0.180, 'GrozaHandguardSplit');
  addBox(body, 0.052, 0.044, 0.015, WEAPON_PBR.parkerizedSteel, 0, 0.012, -0.252, 'HandguardRetainer');
  addAaaReceiverHardware(body, {
    style: 'ak',
    receiverWidth: 0.054,
    yCenter: 0.012,
    zCenter: 0.06,
    length: 0.28,
    bodyMat: WEAPON_PBR.russianSteel,
  });
  group.add(body);

  // Iconic sculpted elevated steel carry-handle arch + Picatinny bridge (permanent structural bridge in BODY)
  const grozaArchProfile: Array<[number, number]> = [
    [-0.110, 0.064],
    [-0.095, 0.126],
    [0.122, 0.126],
    [0.134, 0.064],
    [0.095, 0.064],
    [0.086, 0.102],
    [-0.070, 0.102],
    [-0.078, 0.064],
  ];
  const grozaArch = new THREE.Mesh(
    buildAaaExtrudeX('groza_aaa2_carry_arch', grozaArchProfile, 0.034, 0.0026, 0.0026, 0.16),
    WEAPON_PBR.parkerizedSteel
  );
  grozaArch.name = 'CarryHandleBridge';
  body.add(grozaArch);
  const archRail = buildAaaPicatinnyRail(0.18, WEAPON_PBR.forgedBlack, 10, 0.020);
  archRail.position.set(0, 0.124, 0.012);
  body.add(archRail);
  addBox(body, 0.024, 0.016, 0.018, WEAPON_PBR.russianSteel, 0, 0.132, 0.112, 'RearNotchSight');
  addBox(body, 0.020, 0.018, 0.016, WEAPON_PBR.russianSteel, 0, 0.133, -0.092, 'FrontPostHood');

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  const reflex = createReflexSight(WEAPON_PBR.forgedBlack);
  reflex.position.set(0, 0.130, 0.01);
  reflex.traverse((c) => {
    if (c instanceof THREE.Mesh && c.name === 'ReflexLens') {
      c.material = WEAPON_PBR.lensRuby;
    }
  });
  optic.add(reflex);
  group.add(optic);

  // Heavy stepped knurled 9×39mm subsonic integral suppressor + stubby vertical foregrip mounted to barrel clamp lug
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.0132, 0.0132, 0.16, WEAPON_PBR.chfBarrel, 0, 0.015, -0.31, 'Barrel', true);
  addCyl(barrel, 0.0108, 0.0108, 0.15, WEAPON_PBR.russianSteel, 0, 0.044, -0.25, 'GasTube', true);
  const supp = buildAaaMuzzleDevice('groza_suppressor', WEAPON_PBR.parkerizedSteel, WEAPON_PBR.knurledSteel);
  supp.position.set(0, 0.015, -0.468);
  barrel.add(supp);
  addBox(barrel, 0.030, 0.024, 0.048, WEAPON_PBR.parkerizedSteel, 0, 0.008, -0.29, 'GrozaUnderbarrelLug');
  const fg = buildAaaForegrip('stubby', WEAPON_PBR.hkPolymer, WEAPON_PBR.parkerizedSteel);
  fg.position.set(0, 0.004, -0.29);
  barrel.add(fg);
  group.add(barrel);

  // Steeply curved ribbed 20rd Russian 9×39mm marbled Bakelite rear bullpup magazine
  const mag = buildAaaMagazine('groza_9x39', WEAPON_PBR.bakelite);
  mag.position.set(0, -0.03, 0.15);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.018, 0.040, 0.078, WEAPON_PBR.boltCarrier, 0, 0.078, -0.02, 'TopChargingCarrier');
  addCyl(bolt, 0.010, 0.010, 0.032, WEAPON_PBR.knurledSteel, 0, 0.098, -0.04, 'ChargingKnob', false);
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.020, 0.030, 0.020, WEAPON_PBR.parkerizedSteel, -0.032, -0.02, 0.22, 'RearSlingLoop');
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.08, -0.09),
    new THREE.Vector3(0, -0.06, -0.29)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.015, -0.59));

  return finalizeRig(group, 'groza');
}

export function buildKingfisher() {
  const group = new THREE.Group();
  group.name = 'WEAPON_KINGFISHER';

  const body = new THREE.Group();
  body.name = 'BODY';

  // 1. TRUE 3D Multi-Station CNC-Machined Octagonal Billet Upper Receiver (chamfered 45° upper shoulders + crisp billet relief)
  const kfUpperGeo = buildLoftedGeometry(
    'kf_loft3d_billet_upper',
    [
      { z: -0.142, ring: makeOctagonalRing(0.0235, -0.012, 0.046, 0.30, 24) },
      { z: -0.118, ring: makeOctagonalRing(0.0252, -0.015, 0.048, 0.28, 24) },
      { z: 0.015, ring: makeOctagonalRing(0.0255, -0.015, 0.048, 0.26, 24) },
      { z: 0.125, ring: makeOctagonalRing(0.0250, -0.015, 0.048, 0.28, 24) },
      { z: 0.146, ring: makeOctagonalRing(0.0232, -0.008, 0.040, 0.32, 24) },
    ],
    { creaseAngleDeg: 38, tileMeters: 0.18, capBevel: 0.0018 }
  );
  const kfUpper = new THREE.Mesh(kfUpperGeo, WEAPON_PBR.forgedBlack);
  kfUpper.name = 'UpperReceiver';
  body.add(kfUpper);

  // Sculpted angular billet flank armor plates (chamfered relief pockets on both flanks)
  const flankPocketGeo = buildLoftedGeometry(
    'kf_loft3d_flank_relief',
    [
      { z: -0.106, ring: makeContouredRing(0.0258, 0.005, 0.032, { topBevel: 0.18, bottomBevel: 0.18, topTaper: 0.94, bottomTaper: 0.94, samples: 20 }) },
      { z: -0.068, ring: makeContouredRing(0.0268, 0.004, 0.035, { topBevel: 0.16, bottomBevel: 0.16, topTaper: 0.94, bottomTaper: 0.94, samples: 20 }) },
      { z: 0.088, ring: makeContouredRing(0.0268, 0.004, 0.035, { topBevel: 0.16, bottomBevel: 0.16, topTaper: 0.94, bottomTaper: 0.94, samples: 20 }) },
      { z: 0.108, ring: makeContouredRing(0.0254, 0.008, 0.030, { topBevel: 0.20, bottomBevel: 0.20, topTaper: 0.92, bottomTaper: 0.92, samples: 20 }) },
    ],
    { creaseAngleDeg: 38, tileMeters: 0.16, capBevel: 0.0012 }
  );
  const flankPocket = new THREE.Mesh(flankPocketGeo, WEAPON_PBR.parkerizedSteel);
  flankPocket.name = 'BilletFlankRelief';
  body.add(flankPocket);

  // 3 precision-milled chamfered weight-relief scallops on left flank (right flank stays clean for ejection port)
  for (let i = 0; i < 3; i++) {
    addBox(
      body,
      0.004,
      0.014,
      0.034,
      WEAPON_PBR.chfBarrel,
      -0.0268,
      0.019,
      -0.068 + i * 0.054,
      `ReceiverScallop_${i}`
    );
  }

  // 2. TRUE 3D CNC-Sculpted Billet Lower Receiver with flared competition speed-magwell funnel
  const kfLowerGeo = buildLoftedGeometry(
    'kf_loft3d_billet_lower',
    [
      { z: -0.122, ring: makeContouredRing(0.0225, -0.056, -0.012, { topBevel: 0.16, bottomBevel: 0.24, topTaper: 0.96, bottomTaper: 0.92, samples: 22 }) },
      { z: -0.098, ring: makeContouredRing(0.0242, -0.074, -0.012, { topBevel: 0.14, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 1.04, samples: 22 }) },
      { z: -0.022, ring: makeContouredRing(0.0242, -0.072, -0.012, { topBevel: 0.14, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 1.04, samples: 22 }) },
      { z: 0.010, ring: makeContouredRing(0.0222, -0.056, -0.012, { topBevel: 0.16, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 0.92, samples: 22 }) },
      { z: 0.082, ring: makeContouredRing(0.0220, -0.056, -0.012, { topBevel: 0.16, bottomBevel: 0.24, topTaper: 0.96, bottomTaper: 0.90, samples: 22 }) },
      { z: 0.126, ring: makeContouredRing(0.0218, -0.044, -0.012, { topBevel: 0.18, bottomBevel: 0.26, topTaper: 0.94, bottomTaper: 0.88, samples: 22 }) },
    ],
    { creaseAngleDeg: 38, tileMeters: 0.18, capBevel: 0.0016 }
  );
  const kfLower = new THREE.Mesh(kfLowerGeo, WEAPON_PBR.parkerizedSteel);
  kfLower.name = 'SkeletonLower';
  body.add(kfLower);
  addMechanicalSeamLine(body, 0.052, 0.0032, 0.248, 0, -0.013, 0.002, 'KfUpperLowerSeam');

  // Flared 3D sculpted competition aluminum magwell skirt
  const magSkirtGeo = buildLoftedGeometry(
    'kf_loft3d_flared_magwell',
    [
      { z: -0.114, ring: makeContouredRing(0.0265, -0.081, -0.064, { topBevel: 0.16, bottomBevel: 0.20, topTaper: 0.92, bottomTaper: 1.08, samples: 20 }) },
      { z: -0.008, ring: makeContouredRing(0.0265, -0.079, -0.064, { topBevel: 0.16, bottomBevel: 0.20, topTaper: 0.92, bottomTaper: 1.08, samples: 20 }) },
    ],
    { creaseAngleDeg: 36, tileMeters: 0.14, capBevel: 0.0014 }
  );
  const magSkirt = new THREE.Mesh(magSkirtGeo, WEAPON_PBR.forgedBlack);
  magSkirt.name = 'FlaredMagWell';
  body.add(magSkirt);

  // Full billet AR-platform receiver hardware (brass deflector, ambi selector, captive pins, bolt catch, dust cover)
  addAaaReceiverHardware(body, {
    style: 'ar15',
    receiverWidth: 0.048,
    yCenter: 0.014,
    zCenter: 0.004,
    length: 0.25,
    bodyMat: WEAPON_PBR.forgedBlack,
    steelMat: WEAPON_PBR.knurledSteel,
    boltMat: WEAPON_PBR.boltCarrier,
  });

  // Enlarged winter trigger guard + flat-face match trigger shoe
  const triggerAsm = createTriggerAssembly(WEAPON_PBR.forgedBlack, WEAPON_PBR.knurledSteel);
  triggerAsm.position.set(0, -0.060, 0.036);
  body.add(triggerAsm);

  // 3. Signature Aerodynamic "Kingfisher Beak" Cantilevered Slant Free-Float M-LOK Handguard
  // (Forward-swept sculpted outer billet shroud + hollowed dark barrel channel + angled cooling slots + stainless barrel nut collar)
  const hgCollar = new THREE.Mesh(
    buildAaaLatheZ(
      'kf_aaa2_barrel_nut_collar',
      [
        [0.022, -0.148],
        [0.0255, -0.144],
        [0.0255, -0.126],
        [0.023, -0.122],
      ],
      22
    ),
    WEAPON_PBR.knurledSteel
  );
  hgCollar.position.set(0, 0.016, 0);
  hgCollar.name = 'BarrelNutCollar';
  body.add(hgCollar);

  // TRUE 3D Multi-Station Sculpted Octagonal "Kingfisher Beak" Free-Float Handguard
  const kfBeakHandguardGeo = buildLoftedGeometry(
    'kf_loft3d_beak_handguard',
    [
      { z: -0.428, ring: makeOctagonalRing(0.0175, 0.012, 0.036, 0.34, 24) },
      { z: -0.392, ring: makeOctagonalRing(0.0225, 0.004, 0.045, 0.32, 24) },
      { z: -0.340, ring: makeOctagonalRing(0.0245, -0.008, 0.046, 0.30, 24) },
      { z: -0.255, ring: makeOctagonalRing(0.0252, -0.017, 0.046, 0.28, 24) },
      { z: -0.134, ring: makeOctagonalRing(0.0252, -0.018, 0.046, 0.28, 24) },
    ],
    { creaseAngleDeg: 38, tileMeters: 0.18, capBevel: 0.0018 }
  );
  const kfBeakHandguard = new THREE.Mesh(kfBeakHandguardGeo, WEAPON_PBR.forgedBlack);
  kfBeakHandguard.name = 'BeakHandguardShroud';
  body.add(kfBeakHandguard);
  addMechanicalSeamLine(body, 0.052, 0.062, 0.0036, 0, 0.015, -0.135, 'KfHandguardSeam');

  for (const sx of [-1, 1]) {
    // Recessed chamfered M-LOK vent slots + stainless QD sling socket
    for (let s = 0; s < 5; s++) {
      addBox(
        body,
        0.005,
        0.010,
        0.028,
        WEAPON_PBR.chfBarrel,
        sx * 0.0248,
        0.018,
        -0.168 - s * 0.044,
        `MLokSlot_${sx > 0 ? 'R' : 'L'}_${s}`
      );
    }
    // Lower forward-swept polymer heat-shield rail liner
    addBox(
      body,
      0.005,
      0.012,
      0.165,
      WEAPON_PBR.hkPolymer,
      sx * 0.0235,
      -0.003,
      -0.245,
      `HandguardGripPanel_${sx > 0 ? 'R' : 'L'}`
    );
  }

  // Contoured lower polymer beak belly guard
  const beakBellyGeo = buildLoftedGeometry(
    'kf_loft3d_beak_belly',
    [
      { z: -0.402, ring: makeContouredRing(0.0155, 0.004, 0.014, { topBevel: 0.20, bottomBevel: 0.36, bottomTaper: 0.80, samples: 18 }) },
      { z: -0.355, ring: makeContouredRing(0.0185, -0.009, 0.004, { topBevel: 0.20, bottomBevel: 0.34, bottomTaper: 0.82, samples: 18 }) },
      { z: -0.262, ring: makeContouredRing(0.0195, -0.020, -0.004, { topBevel: 0.18, bottomBevel: 0.32, bottomTaper: 0.84, samples: 18 }) },
      { z: -0.136, ring: makeContouredRing(0.0195, -0.019, -0.004, { topBevel: 0.18, bottomBevel: 0.32, bottomTaper: 0.84, samples: 18 }) },
    ],
    { creaseAngleDeg: 44, tileMeters: 0.16, capBevel: 0.0014 }
  );
  const beakSpine = new THREE.Mesh(beakBellyGeo, WEAPON_PBR.hkPolymer);
  beakSpine.name = 'BeakBelly';
  body.add(beakSpine);

  const topRail = buildAaaPicatinnyRail(0.515, WEAPON_PBR.forgedBlack, 32);
  topRail.position.set(0, 0.048, -0.128);
  body.add(topRail);

  // Contoured ergonomic skeletonized pistol grip with stippled rubber inserts
  const grip = buildAaaPistolGrip(
    0.122,
    WEAPON_PBR.hkPolymer,
    WEAPON_PBR.rubberGrip,
    WEAPON_PBR.forgedBlack,
    'hk_ergo'
  );
  grip.position.set(0, -0.072, 0.088);
  grip.rotation.x = 0.08;
  body.add(grip);

  // Low-profile folding backup iron sights flanking the top rail
  const frontSight = buildAaaFlipSight('front', WEAPON_PBR.forgedBlack, false);
  frontSight.position.set(0, 0.056, -0.365);
  body.add(frontSight);
  const rearSight = buildAaaFlipSight('rear', WEAPON_PBR.forgedBlack, false);
  rearSight.position.set(0, 0.056, 0.118);
  body.add(rearSight);

  group.add(body);

  // 4. Stepped Fluted Stainless Match Barrel + Adjustable Gas Block + Dual-Port Competition Brake + Angled Handstop
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';

  const kfBarrelProfile: Array<[number, number]> = [
    [0.0145, -0.14],
    [0.0132, -0.22],
    [0.0122, -0.35],
    [0.0114, -0.44],
    [0.0108, -0.575],
    [0.0092, -0.585],
  ];
  const kfBarrelMesh = new THREE.Mesh(
    buildAaaLatheZ('kf_aaa2_fluted_match_barrel', kfBarrelProfile, 26),
    WEAPON_PBR.boltCarrier
  );
  kfBarrelMesh.position.set(0, 0.016, 0);
  kfBarrelMesh.name = 'FlutedBarrel';
  barrel.add(kfBarrelMesh);

  // Longitudinal CNC barrel fluting ribs around exposed match barrel section
  for (let f = 0; f < 6; f++) {
    const a = (f / 6) * Math.PI * 2;
    const flute = addBox(
      barrel,
      0.0024,
      0.0024,
      0.165,
      WEAPON_PBR.chfBarrel,
      Math.cos(a) * 0.0112,
      0.016 + Math.sin(a) * 0.0112,
      -0.475,
      `BarrelFlute_${f}`
    );
    flute.rotation.z = a;
  }

  // Exposed stainless direct-impingement gas tube + clamped adjustable titanium gas block
  addCyl(barrel, 0.0028, 0.0028, 0.255, WEAPON_PBR.boltCarrier, 0, 0.032, -0.255, 'GasTube', true);
  const gasBlock = new THREE.Mesh(
    buildAaaExtrudeX(
      'kf_aaa2_adj_gas_block',
      [
        [-0.365, 0.004],
        [-0.398, 0.004],
        [-0.402, 0.038],
        [-0.362, 0.038],
      ],
      0.026,
      0.002,
      0.002,
      0.12
    ),
    WEAPON_PBR.parkerizedSteel
  );
  gasBlock.name = 'AdjustableGasBlock';
  barrel.add(gasBlock);

  const comp = buildAaaMuzzleDevice('dual_brake', WEAPON_PBR.chfBarrel, WEAPON_PBR.knurledSteel);
  comp.position.set(0, 0.016, -0.582);
  barrel.add(comp);

  const angled = buildAaaForegrip('angled', WEAPON_PBR.hkPolymer, WEAPON_PBR.rubberGrip);
  angled.position.set(0, -0.018, -0.255);
  barrel.add(angled);
  group.add(barrel);

  // 5. Machined Open-Reflex Competition Sight (Billet chamfered armored arch hood + sapphire AR glass + crisp reticle)
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.position.set(0, 0.056, -0.006);

  // QD riser clamp base + cross-bolts
  addBox(optic, 0.036, 0.010, 0.072, WEAPON_PBR.forgedBlack, 0, 0.005, 0, 'ReflexBase');
  for (const bz of [-0.022, 0.022]) {
    const bolt = new THREE.Mesh(cylGeoX(0.0032, 0.0032, 0.040, 8), WEAPON_PBR.knurledSteel);
    bolt.position.set(0, 0.005, bz);
    optic.add(bolt);
  }
  // Open sculpted twin side pillars & beveled arched billet protective hood
  const hoodArchProfile: Array<[number, number]> = [
    [-0.032, 0.010],
    [0.030, 0.010],
    [0.034, 0.028],
    [0.018, 0.048],
    [-0.018, 0.048],
    [-0.034, 0.028],
  ];
  const hoodSideGeo = buildAaaExtrudeX(
    'kf_aaa2_reflex_hood_wall',
    hoodArchProfile,
    0.0048,
    0.0012,
    0.0012,
    0.12
  );
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(hoodSideGeo, WEAPON_PBR.forgedBlack);
    wall.position.set(sx * 0.0175, 0, 0);
    wall.name = `ReflexHoodWall_${sx > 0 ? 'R' : 'L'}`;
    optic.add(wall);
  }
  // Top solar-collector visor bridge (leaves center lens 100% open & crisp)
  addBox(optic, 0.038, 0.0045, 0.036, WEAPON_PBR.parkerizedSteel, 0, 0.048, 0, 'ReflexTopBridge');
  addBox(optic, 0.026, 0.002, 0.016, WEAPON_PBR.chfBarrel, 0, 0.0505, -0.004, 'ReflexSolarCell');
  // Recessed AR coated sapphire optical glass + glowing crisp reticle dot
  const lensPane = addBox(
    optic,
    0.030,
    0.030,
    0.0025,
    WEAPON_PBR.lensSapphire,
    0,
    0.029,
    -0.018,
    'ReflexGlassLens'
  );
  lensPane.rotation.x = 0.14;
  const reticleDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.0017, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
  );
  reticleDot.position.set(0, 0.029, -0.015);
  reticleDot.name = 'OPTIC_RETICLE_DOT';
  optic.add(reticleDot);
  // Side windage turret dial
  const windageDial = new THREE.Mesh(cylGeoX(0.0045, 0.0045, 0.006, 12), WEAPON_PBR.knurledSteel);
  windageDial.position.set(0.021, 0.014, 0.012);
  optic.add(windageDial);
  group.add(optic);

  // 6. Windowed High-Speed Polymer Magazine with Gleaming Stacked Brass/Copper Cartridges + Billet Speed Basepad
  const mag = buildAaaMagazine('pmag_window', WEAPON_PBR.hkPolymer);
  const speedPad = new THREE.Mesh(
    buildAaaExtrudeX(
      'kf_aaa2_speed_basepad_v2',
      [
        [-0.036, 0.010],
        [0.036, 0.010],
        [0.039, -0.012],
        [-0.034, -0.012],
      ],
      0.035,
      0.0022,
      0.0022,
      0.12
    ),
    WEAPON_PBR.parkerizedSteel
  );
  speedPad.position.set(0, -0.158, -0.022);
  speedPad.rotation.x = 0.22;
  speedPad.name = 'SpeedMagPad';
  mag.add(speedPad);
  mag.position.set(0, -0.056, -0.060);
  group.add(mag);

  // 7. Reciprocating Fluted Nitride Bolt Carrier + Ambidextrous Raptor Winged Charging Handle
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const raptorHandle = new THREE.Mesh(
    buildAaaExtrudeX(
      'kf_aaa2_raptor_handle',
      [
        [0.124, 0.036],
        [0.156, 0.036],
        [0.162, 0.044],
        [0.128, 0.046],
      ],
      0.054,
      0.0018,
      0.0018,
      0.12
    ),
    WEAPON_PBR.knurledSteel
  );
  raptorHandle.name = 'RaptorAmbiHandle';
  bolt.add(raptorHandle);
  addBox(bolt, 0.010, 0.020, 0.068, WEAPON_PBR.boltCarrier, 0.0215, 0.018, -0.014, 'NitrideBoltCarrier');
  group.add(bolt);

  // 8. CNC Twin-Rod Collapsible PDW Stock (Billet rail block, twin chrome telescoping rods, sculpted cheek saddle, ribbed rubber buttpad)
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  stock.position.set(0, 0.006, 0.138);

  // Billet rear guide-block housing + QD socket + release latch button
  const railBlock = new THREE.Mesh(
    buildAaaExtrudeX(
      'kf_aaa2_pdw_block',
      [
        [0.0, 0.036],
        [0.042, 0.036],
        [0.048, 0.004],
        [0.032, -0.032],
        [0.0, -0.034],
      ],
      0.048,
      0.0028,
      0.0028,
      0.14
    ),
    WEAPON_PBR.forgedBlack
  );
  railBlock.name = 'PdwGuideBlock';
  stock.add(railBlock);

  // Twin brushed steel telescoping PDW guide rods with machined position notches
  for (const sx of [-1, 1]) {
    addCyl(stock, 0.0052, 0.0052, 0.215, WEAPON_PBR.boltCarrier, sx * 0.021, 0.006, 0.112, `PdwGuideRod_${sx > 0 ? 'R' : 'L'}`, true);
    for (let n = 0; n < 3; n++) {
      addCyl(
        stock,
        0.0062,
        0.0062,
        0.005,
        WEAPON_PBR.knurledSteel,
        sx * 0.021,
        0.006,
        0.072 + n * 0.038,
        `PdwDetent_${sx > 0 ? 'R' : 'L'}_${n}`,
        true
      );
    }
  }
  // Sculpted 3D contoured cheek-weld saddle connecting rods
  const cheekBridge = new THREE.Mesh(
    buildLoftedGeometry(
      'kf_loft3d_pdw_cheek',
      [
        { z: 0.045, ring: makeContouredRing(0.018, 0.011, 0.028, { topBevel: 0.42, bottomBevel: 0.22, topTaper: 0.80, domeHeight: 0.005, samples: 20 }) },
        { z: 0.125, ring: makeContouredRing(0.020, 0.011, 0.030, { topBevel: 0.44, bottomBevel: 0.22, topTaper: 0.78, domeHeight: 0.006, samples: 20 }) },
        { z: 0.204, ring: makeContouredRing(0.019, 0.011, 0.030, { topBevel: 0.42, bottomBevel: 0.22, topTaper: 0.80, domeHeight: 0.005, samples: 20 }) },
      ],
      { creaseAngleDeg: 50, tileMeters: 0.16, capBevel: 0.0016 }
    ),
    WEAPON_PBR.hkPolymer
  );
  cheekBridge.name = 'PdwCheekSaddle';
  stock.add(cheekBridge);

  // Curved 3D billet buttplate frame + contoured ribbed elastomer shoulder pad
  const buttFrame = new THREE.Mesh(
    buildLoftedGeometry(
      'kf_loft3d_pdw_buttframe',
      [
        { z: 0.196, ring: makeContouredRing(0.021, -0.064, 0.034, { topBevel: 0.30, bottomBevel: 0.30, topTaper: 0.84, bottomTaper: 0.90, samples: 20 }) },
        { z: 0.226, ring: makeContouredRing(0.022, -0.068, 0.034, { topBevel: 0.30, bottomBevel: 0.30, topTaper: 0.86, bottomTaper: 0.92, samples: 20 }) },
      ],
      { creaseAngleDeg: 44, tileMeters: 0.14, capBevel: 0.0018 }
    ),
    WEAPON_PBR.forgedBlack
  );
  buttFrame.name = 'PdwButtFrame';
  stock.add(buttFrame);

  const buttPad = new THREE.Mesh(
    buildLoftedGeometry(
      'kf_loft3d_pdw_buttpad',
      [
        { z: 0.226, ring: makeContouredRing(0.0215, -0.068, 0.032, { topBevel: 0.34, bottomBevel: 0.34, topTaper: 0.86, bottomTaper: 0.92, samples: 20 }) },
        { z: 0.244, ring: makeContouredRing(0.0195, -0.066, 0.030, { topBevel: 0.38, bottomBevel: 0.38, topTaper: 0.84, bottomTaper: 0.90, samples: 20 }) },
      ],
      { creaseAngleDeg: 48, tileMeters: 0.12, capBevel: 0.0018 }
    ),
    WEAPON_PBR.rubberGrip
  );
  buttPad.name = 'PdwRubberButtPad';
  stock.add(buttPad);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.09, 0.09),
    new THREE.Vector3(0, -0.04, -0.26)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.016, -0.63));

  return finalizeRig(group, 'kingfisher');
}

export function buildM7() {
  const group = new THREE.Group();
  group.name = 'WEAPON_M7';

  const body = new THREE.Group();
  body.name = 'BODY';
  // XM7 / MCX Spear 6.8x51mm Next-Gen Squad Weapon: Authentic US Army Multi-Tone Anodized FDE + Coyote Bronze
  addBox(body, 0.058, 0.076, 0.28, MAT.fdeTan, 0, 0.018, 0.01, 'MonolithicUpperFDE');
  addBox(body, 0.054, 0.054, 0.23, MAT.coyoteBrown, 0, -0.034, 0.03, 'BilletLowerBronze');
  // Reinforced M-LOK free-float handguard
  addBox(body, 0.054, 0.068, 0.27, MAT.fdeTan, 0, 0.018, -0.26, 'SpearHandguard');
  for (let i = 0; i < 4; i++) {
    addBox(body, 0.058, 0.014, 0.042, MAT.darkSteel, 0, 0.02, -0.16 - i * 0.055, `MLokSlot_${i}`);
    addBox(body, 0.058, 0.012, 0.042, MAT.coyoteBrown, 0, -0.004, -0.16 - i * 0.055, `MLokSlotLow_${i}`);
  }
  const topRail = createPicatinnyRail(0.52, 26, MAT.coyoteBrown);
  topRail.position.set(0, 0.06, -0.12);
  body.add(topRail);
  // Heavy 6.8x51 flared magwell
  const magWell = addBox(body, 0.06, 0.058, 0.095, MAT.coyoteBrown, 0, -0.042, -0.06, 'HeavyMagWell');
  magWell.rotation.x = 0.06;
  const grip = addBox(body, 0.044, 0.115, 0.052, MAT.fdePolymer, 0, -0.088, 0.09, 'ErgonomicGrip');
  grip.rotation.x = 0.24;
  addGripTexture(body, 0, -0.088, 0.09, 0.045, 0.075, 0.04);
  addBox(body, 0.06, 0.024, 0.078, MAT.stainlessMatch, 0.002, 0.02, -0.01, 'EjectionPort');
  addBox(body, 0.062, 0.026, 0.032, MAT.steelDark, 0.015, 0.018, 0.05, 'ForwardAssistBlock');
  addReceiverDetails(body, 0, 0.015, 0.0, 0.058, 0.26);
  group.add(body);

  // Signature SLX 6.8mm ribbed quick-detach suppressor
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.014, 0.014, 0.18, MAT.bluedSteel, 0, 0.018, -0.44, 'HeavyBarrel', true);
  addCyl(barrel, 0.019, 0.019, 0.06, MAT.gunmetal, 0, 0.038, -0.39, 'TwoPositionGasValve', true);
  const supp = createSuppressor(0.024, 0.18, MAT.coyoteBrown);
  supp.position.set(0, 0.018, -0.54);
  barrel.add(supp);
  for (let i = 0; i < 4; i++) {
    addCyl(barrel, 0.0255, 0.0255, 0.012, MAT.fdeTan, 0, 0.018, -0.48 - i * 0.032, `SuppRib_${i}`, true);
  }
  const vGrip = createForegrip(MAT.fdePolymer);
  vGrip.position.set(0, -0.02, -0.26);
  barrel.add(vGrip);
  const peq = createTacticalLaser(MAT.coyoteBrown, MAT.steelDark);
  peq.position.set(0, 0.072, -0.32);
  barrel.add(peq);
  group.add(barrel);

  // Vortex XM157 Fire Control Optic / LPVO with laser rangefinder housing on top
  const optic = createScopeSight(MAT.coyoteBrown);
  addBox(optic, 0.042, 0.024, 0.11, MAT.fdeTan, 0, 0.052, -0.01, 'XM157BallisticComputer');
  addCyl(optic, 0.008, 0.008, 0.01, MAT.glass, 0.012, 0.052, -0.066, 'RangefinderLens', true);
  optic.position.set(0, 0.065, 0.01);
  group.add(optic);

  // Straight 20-round 6.8x51mm Lancer-style hybrid magazine (FDE + Steel feed lips)
  const mag = createCurvedMag(0.032, 0.155, 0.076, 0.06, MAT.fdePolymer);
  addBox(mag, 0.034, 0.035, 0.078, MAT.gunmetal, 0, -0.02, 0, 'SteelFeedLipCollar');
  addBox(mag, 0.035, 0.022, 0.08, MAT.coyoteBrown, 0, -0.15, -0.005, 'RangerBaseplate');
  mag.position.set(0, -0.06, -0.06);
  group.add(mag);

  // Dual charging handles: side-folding left handle + rear T-handle
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.032, 0.014, 0.042, MAT.steelDark, -0.034, 0.036, -0.06, 'SideFoldingCharger');
  addBox(bolt, 0.044, 0.014, 0.028, MAT.coyoteBrown, 0, 0.048, 0.14, 'RearAmbiCharger');
  group.add(bolt);

  const stock = createStandardStock(0.24, MAT.fdePolymer);
  stock.position.set(0, 0.005, 0.15);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.09, 0.09),
    new THREE.Vector3(0, -0.06, -0.26)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.64));

  return finalizeRig(group, 'm7');
}

export function buildParafal() {
  const group = new THREE.Group();
  group.name = 'WEAPON_PARAFAL';

  const body = new THREE.Group();
  group.add(body);
  body.name = 'BODY';
  // FN/IMBEL PARA-FAL 50.63 (7.62×51mm) — TRUE 3D Milled Chamfered Receiver + Tapered Rounded OD Handguard
  const falUpperGeo = buildLoftedGeometry(
    'parafal_loft3d_milled_upper',
    [
      { z: -0.132, ring: makeContouredRing(0.0255, -0.016, 0.052, { topBevel: 0.24, bottomBevel: 0.14, topTaper: 0.84, bottomTaper: 0.96, samples: 24 }) },
      { z: -0.040, ring: makeContouredRing(0.0264, -0.016, 0.052, { topBevel: 0.22, bottomBevel: 0.14, topTaper: 0.86, bottomTaper: 0.98, samples: 24 }) },
      { z: 0.110, ring: makeContouredRing(0.0264, -0.016, 0.052, { topBevel: 0.22, bottomBevel: 0.14, topTaper: 0.86, bottomTaper: 0.98, samples: 24 }) },
      { z: 0.172, ring: makeContouredRing(0.0256, -0.016, 0.050, { topBevel: 0.24, bottomBevel: 0.14, topTaper: 0.86, bottomTaper: 0.96, samples: 24 }) },
    ],
    { creaseAngleDeg: 38, tileMeters: 0.20, capBevel: 0.0016 }
  );
  const falUpper = new THREE.Mesh(falUpperGeo, WEAPON_PBR.parkerizedSteel);
  falUpper.name = 'MilledUpperReceiver';

  const falLowerGeo = buildLoftedGeometry(
    'parafal_loft3d_lower',
    [
      { z: -0.105, ring: makeContouredRing(0.0242, -0.060, -0.014, { topBevel: 0.14, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 0.92, samples: 22 }) },
      { z: -0.022, ring: makeContouredRing(0.0246, -0.064, -0.014, { topBevel: 0.14, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 0.94, samples: 22 }) },
      { z: 0.012, ring: makeContouredRing(0.0238, -0.049, -0.014, { topBevel: 0.14, bottomBevel: 0.24, topTaper: 0.96, bottomTaper: 0.92, samples: 22 }) },
      { z: 0.105, ring: makeContouredRing(0.0240, -0.055, -0.014, { topBevel: 0.14, bottomBevel: 0.24, topTaper: 0.96, bottomTaper: 0.92, samples: 22 }) },
      { z: 0.168, ring: makeContouredRing(0.0238, -0.052, -0.014, { topBevel: 0.16, bottomBevel: 0.24, topTaper: 0.96, bottomTaper: 0.90, samples: 22 }) },
    ],
    { creaseAngleDeg: 40, tileMeters: 0.20, capBevel: 0.0016 }
  );
  const falLower = new THREE.Mesh(falLowerGeo, WEAPON_PBR.forgedBlack);
  falLower.name = 'LowerReceiver';
  body.add(falUpper, falLower);
  addMechanicalSeamLine(body, 0.053, 0.0032, 0.285, 0, -0.015, 0.022, 'FalReceiverHingeSeam');

  // Signature milled FAL horizontal lightening cuts on both flanks + DSA railed dust cover
  addBox(body, 0.0545, 0.014, 0.115, WEAPON_PBR.chfBarrel, 0, 0.022, 0.075, 'LighteningCutRear');
  addBox(body, 0.0545, 0.012, 0.075, WEAPON_PBR.chfBarrel, 0, 0.020, -0.088, 'LighteningCutFront');
  addBox(body, 0.046, 0.018, 0.278, WEAPON_PBR.russianSteel, 0, 0.058, 0.02, 'RailedTopDustCover');
  const topRail = buildAaaPicatinnyRail(0.46, WEAPON_PBR.forgedBlack, 26, 0.023);
  topRail.position.set(0, 0.066, -0.07);
  body.add(topRail);

  // TRUE 3D Tapered Rounded OD-Green Bi-Valve FAL Handguard (tapers gracefully from receiver to gas block!)
  const falHgGeo = buildLoftedGeometry(
    'parafal_loft3d_od_handguard',
    [
      { z: -0.402, ring: makeContouredRing(0.0195, -0.013, 0.040, { topBevel: 0.36, bottomBevel: 0.42, topTaper: 0.78, bottomTaper: 0.78, samples: 24 }) },
      { z: -0.320, ring: makeContouredRing(0.0232, -0.017, 0.044, { topBevel: 0.34, bottomBevel: 0.42, topTaper: 0.82, bottomTaper: 0.82, sideBulge: 0.002, samples: 24 }) },
      { z: -0.220, ring: makeContouredRing(0.0254, -0.020, 0.047, { topBevel: 0.32, bottomBevel: 0.40, topTaper: 0.84, bottomTaper: 0.84, sideBulge: 0.0024, samples: 24 }) },
      { z: -0.128, ring: makeContouredRing(0.0258, -0.020, 0.048, { topBevel: 0.30, bottomBevel: 0.38, topTaper: 0.86, bottomTaper: 0.86, samples: 24 }) },
    ],
    { creaseAngleDeg: 52, tileMeters: 0.18, capBevel: 0.0018 }
  );
  const falHg = new THREE.Mesh(falHgGeo, WEAPON_PBR.steyrOd);
  falHg.name = 'FALHandguard';
  body.add(falHg);
  for (let i = 0; i < 3; i++) {
    addBox(body, 0.052, 0.015, 0.048, WEAPON_PBR.rubberGrip, 0, 0.022, -0.172 - i * 0.070, `CoolingVent_${i}`);
  }
  addBox(body, 0.054, 0.044, 0.016, WEAPON_PBR.parkerizedSteel, 0, 0.014, -0.130, 'HandguardRing');

  // Authentic folded steel-wire carry handle with figured oiled walnut grip sleeve
  const carryWire = new THREE.Mesh(
    tubeCurveGeo(
      'parafal_aaa_carry_wire',
      [
        [0.022, 0.044, -0.118],
        [0.036, 0.040, -0.110],
        [0.038, 0.038, -0.042],
        [0.024, 0.040, -0.036],
      ],
      0.0036,
      14,
      8
    ),
    WEAPON_PBR.chfBarrel
  );
  body.add(carryWire);
  addCyl(body, 0.0105, 0.0105, 0.062, WEAPON_PBR.walnut, 0.038, 0.038, -0.076, 'CarryHandleGrip', true);

  const grip = buildAaaPistolGrip(0.118, WEAPON_PBR.hkPolymer, WEAPON_PBR.rubberGrip, WEAPON_PBR.parkerizedSteel, 'fal');
  grip.position.set(0, -0.092, 0.11);
  grip.rotation.x = -0.28;
  body.add(grip);

  const trig = createTriggerAssembly(WEAPON_PBR.parkerizedSteel, WEAPON_PBR.boltCarrier, 0.98, 0.96);
  trig.position.set(0, -0.038, 0.068);
  body.add(trig);

  addAaaReceiverHardware(body, {
    style: 'fal',
    receiverWidth: 0.052,
    yCenter: 0.014,
    zCenter: 0.02,
    length: 0.28,
    bodyMat: WEAPON_PBR.parkerizedSteel,
  });

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const falBrlProfile: Array<[number, number]> = [
    [0.0152, -0.34],
    [0.0138, -0.592],
  ];
  const falBrl = new THREE.Mesh(
    buildAaaLatheZ('parafal_aaa2_762_barrel', falBrlProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  falBrl.name = 'Heavy762Barrel';
  falBrl.position.set(0, 0.016, 0);
  barrel.add(falBrl);

  // Authentic Belgian Combo Flash-Hider with rifle-grenade ring & 4 radial flash slots
  const comboFh = buildAaaMuzzleDevice('belgian_combo', WEAPON_PBR.parkerizedSteel);
  comboFh.position.set(0, 0.016, -0.632);
  barrel.add(comboFh);

  addCyl(barrel, 0.0108, 0.0108, 0.26, WEAPON_PBR.russianSteel, 0, 0.044, -0.30, 'GasTube', true);
  // Iconic FAL hooded triangular front sight ears & knurled numbered gas regulator dial
  const falGasSight = new THREE.Mesh(
    buildAaaExtrudeX(
      'parafal_aaa2_front_sight',
      [
        [-0.394, 0.016],
        [-0.432, 0.016],
        [-0.422, 0.078],
        [-0.404, 0.078],
      ],
      0.026,
      0.0022,
      0.0022,
      0.14
    ),
    WEAPON_PBR.parkerizedSteel
  );
  falGasSight.name = 'FALGasBlockSight';
  barrel.add(falGasSight);
  addCyl(barrel, 0.0148, 0.0148, 0.022, WEAPON_PBR.knurledSteel, 0, 0.044, -0.398, 'GasRegulatorCollar', true);

  const angled = buildAaaForegrip('angled', WEAPON_PBR.hkPolymer, WEAPON_PBR.forgedBlack);
  angled.position.set(0, -0.020, -0.26);
  barrel.add(angled);
  group.add(barrel);

  // Forged-black EOTech EXPS3 with sapphire AR lens + rear flip-up Para aperture
  const optic = buildAaaEotechExps3(WEAPON_PBR.forgedBlack, WEAPON_PBR.parkerizedSteel, WEAPON_PBR.lensSapphire, 'red');
  optic.position.set(0, 0.072, 0.01);
  const paraRear = buildAaaFlipSight('rear', WEAPON_PBR.parkerizedSteel, true);
  paraRear.position.set(0, 0.0, 0.135);
  optic.add(paraRear);
  group.add(optic);

  // Straight 20-round 7.62×51mm NATO ribbed steel box magazine with witness holes
  const mag = buildAaaMagazine('fal_762', WEAPON_PBR.parkerizedSteel);
  mag.position.set(0, -0.055, -0.06);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.018, 0.018, 0.074, WEAPON_PBR.boltCarrier, -0.028, 0.025, -0.02, 'ChargingSlide');
  addCyl(bolt, 0.010, 0.010, 0.026, WEAPON_PBR.knurledSteel, -0.039, 0.025, -0.042, 'FoldingCockingKnob', false);
  group.add(bolt);

  // Iconic twin-tube aluminum Para-FAL side-folding skeleton stock with forged hinge knuckle
  const stock = createSkeletonStock(0.25, WEAPON_PBR.parkerizedSteel);
  addBox(stock, 0.050, 0.068, 0.032, WEAPON_PBR.forgedBlack, 0, -0.005, 0.015, 'ParaHingeBlock');
  stock.position.set(0, 0.005, 0.17);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.09, 0.11),
    new THREE.Vector3(0, -0.04, -0.26)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.016, -0.67));

  return finalizeRig(group, 'parafal');
}

export function buildSCAR() {
  const group = new THREE.Group();
  group.name = 'WEAPON_SCAR';

  const body = new THREE.Group();
  body.name = 'BODY';
  // FN SCAR-17S Mk17 (7.62 NATO) — TRUE 3D Multi-Station Chamfered Monolithic FDE Upper + Coyote Bronze Lower
  const scarUpperGeo = buildLoftedGeometry(
    'scar_loft3d_monolithic_upper',
    [
      { z: -0.326, ring: makeOctagonalRing(0.0268, -0.014, 0.064, 0.28, 24) },
      { z: -0.305, ring: makeOctagonalRing(0.0282, -0.018, 0.068, 0.26, 24) },
      { z: -0.080, ring: makeOctagonalRing(0.0286, -0.018, 0.068, 0.26, 24) },
      { z: 0.145, ring: makeOctagonalRing(0.0286, -0.018, 0.068, 0.26, 24) },
      { z: 0.166, ring: makeOctagonalRing(0.0274, -0.016, 0.066, 0.28, 24) },
    ],
    { creaseAngleDeg: 38, tileMeters: 0.22, capBevel: 0.0018 }
  );
  const scarUpper = new THREE.Mesh(scarUpperGeo, WEAPON_PBR.fdeCerakote);
  scarUpper.name = 'MonolithicExtrudedUpper';

  const scarLowerGeo = buildLoftedGeometry(
    'scar_loft3d_coyote_lower',
    [
      { z: -0.112, ring: makeContouredRing(0.0252, -0.068, -0.014, { topBevel: 0.14, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 1.02, samples: 22 }) },
      { z: -0.020, ring: makeContouredRing(0.0258, -0.072, -0.014, { topBevel: 0.14, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 1.02, samples: 22 }) },
      { z: 0.008, ring: makeContouredRing(0.0246, -0.056, -0.014, { topBevel: 0.14, bottomBevel: 0.22, topTaper: 0.96, bottomTaper: 0.92, samples: 22 }) },
      { z: 0.105, ring: makeContouredRing(0.0248, -0.060, -0.014, { topBevel: 0.14, bottomBevel: 0.24, topTaper: 0.96, bottomTaper: 0.92, samples: 22 }) },
      { z: 0.158, ring: makeContouredRing(0.0246, -0.054, -0.014, { topBevel: 0.16, bottomBevel: 0.24, topTaper: 0.96, bottomTaper: 0.90, samples: 22 }) },
    ],
    { creaseAngleDeg: 40, tileMeters: 0.20, capBevel: 0.0016 }
  );
  const scarLower = new THREE.Mesh(scarLowerGeo, WEAPON_PBR.coyoteBronze);
  scarLower.name = 'PolymerLowerFDE';
  body.add(scarUpper, scarLower);
  addMechanicalSeamLine(body, 0.058, 0.0034, 0.276, 0, -0.015, 0.022, 'ScarReceiverSeam');

  // Signature FN upper receiver side cooling slots
  for (let i = 0; i < 4; i++) {
    addBox(body, 0.0585, 0.014, 0.042, WEAPON_PBR.forgedBlack, 0, 0.036, -0.14 - i * 0.054, `UpperReliefSlot_${i}`);
  }

  // True 4-sided 1913 CNC Picatinny rail suite (12, 6, 3, and 9 o'clock)
  const topRail = buildAaaPicatinnyRail(0.485, WEAPON_PBR.coyoteBronze, 28, 0.0235);
  topRail.position.set(0, 0.068, -0.08);
  body.add(topRail);
  const botRail = buildAaaPicatinnyRail(0.195, WEAPON_PBR.forgedBlack, 12, 0.022);
  botRail.rotation.z = Math.PI;
  botRail.position.set(0, -0.018, -0.215);
  body.add(botRail);
  for (const sx of [-1, 1]) {
    const sideRail = buildAaaPicatinnyRail(0.165, WEAPON_PBR.forgedBlack, 10, 0.020);
    sideRail.rotation.z = sx * (-Math.PI / 2);
    sideRail.position.set(sx * 0.0285, 0.015, -0.23);
    body.add(sideRail);
  }

  const grip = buildAaaPistolGrip(0.118, WEAPON_PBR.coyoteBronze, WEAPON_PBR.rubberGrip, WEAPON_PBR.forgedBlack, 'ar15');
  grip.position.set(0, -0.092, 0.10);
  grip.rotation.x = -0.24;
  body.add(grip);

  const trig = createTriggerAssembly(WEAPON_PBR.coyoteBronze, WEAPON_PBR.boltCarrier, 0.96, 0.96);
  trig.position.set(0, -0.038, 0.058);
  body.add(trig);

  // Full 3D SCAR receiver hardware (Torx cross-bolts, titanium UID plate, ejection port BCG, ambi safety, bolt catch)
  addAaaReceiverHardware(body, {
    style: 'scar',
    receiverWidth: 0.056,
    yCenter: 0.015,
    zCenter: -0.04,
    length: 0.36,
    bodyMat: WEAPON_PBR.fdeCerakote,
  });
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const scarBrlProfile: Array<[number, number]> = [
    [0.0158, -0.30],
    [0.0144, -0.44],
    [0.0136, -0.528],
  ];
  const scarBrl = new THREE.Mesh(
    buildAaaLatheZ('scar_aaa2_h_barrel', scarBrlProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  scarBrl.name = 'Barrel';
  scarBrl.position.set(0, 0.018, 0);
  barrel.add(scarBrl);
  addBox(barrel, 0.032, 0.048, 0.046, WEAPON_PBR.parkerizedSteel, 0, 0.036, -0.345, 'FlipFrontSightGasBlock');
  addCyl(barrel, 0.010, 0.010, 0.028, WEAPON_PBR.knurledSteel, 0, 0.044, -0.376, 'GasRegulatorKnob', true);

  // Aggressive FN SCAR-17S PWS Dual-Chamber CNC Muzzle Brake
  const brake = buildAaaMuzzleDevice('dual_brake', WEAPON_PBR.parkerizedSteel);
  brake.position.set(0, 0.018, -0.556);
  barrel.add(brake);

  // Tactical accessories: TangoDown stubby foregrip (seated flush on bottom rail), FDE AN/PEQ-15 laser, & SureFire M600 Scout light
  const vGrip = buildAaaForegrip('stubby', WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack);
  vGrip.position.set(0, -0.018, -0.22);
  barrel.add(vGrip);
  const peq = buildAaaPeq15Laser(WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack);
  peq.position.set(0, 0.082, -0.255);
  barrel.add(peq);
  const scout = buildAaaScoutLight(WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack, 1);
  scout.position.set(0.042, 0.022, -0.255);
  barrel.add(scout);
  group.add(barrel);

  // Museum-Grade FDE EOTech EXPS3 + Front & Rear Flip-Up Iron Sights
  const optic = buildAaaEotechExps3(WEAPON_PBR.fdeCerakote, WEAPON_PBR.forgedBlack, WEAPON_PBR.lensSapphire, 'red');
  optic.position.set(0, 0.075, 0.005);
  const rearBuis = buildAaaFlipSight('rear', WEAPON_PBR.forgedBlack, true);
  rearBuis.position.set(0, 0.0, 0.132);
  optic.add(rearBuis);
  const frontBuis = buildAaaFlipSight('front', WEAPON_PBR.forgedBlack, true);
  frontBuis.position.set(0, 0.0, -0.318);
  optic.add(frontBuis);
  group.add(optic);

  // Straight 20-round 7.62 NATO FDE steel magazine with stamped flutes, witness holes & coyote floorplate
  const mag = buildAaaMagazine('scar_762', WEAPON_PBR.fdeCerakote);
  mag.position.set(0, -0.06, -0.06);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const handle = new THREE.Mesh(cylGeoX(0.0068, 0.0068, 0.040, 14), WEAPON_PBR.knurledSteel);
  handle.name = 'ReciprocatingHandle';
  handle.position.set(-0.040, 0.036, -0.09);
  bolt.add(handle);
  addBox(bolt, 0.009, 0.020, 0.082, WEAPON_PBR.boltCarrier, 0.028, 0.024, -0.02, 'ScarBoltCarrier');
  group.add(bolt);

  // Sculpted iconic FN SCAR folding/telescoping "Ugg Boot" polymer stock with cheek riser & QD cup
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.054, 0.088, 0.042, WEAPON_PBR.forgedBlack, 0, 0.01, 0.18, 'StockFoldingHinge');
  const uggGeo = buildLoftedGeometry(
    'scar_loft3d_ugg_stock',
    [
      { z: 0.190, ring: makeContouredRing(0.0235, -0.030, 0.050, { topBevel: 0.34, bottomBevel: 0.28, topTaper: 0.86, bottomTaper: 0.90, samples: 22 }) },
      { z: 0.268, ring: makeContouredRing(0.0230, -0.032, 0.048, { topBevel: 0.38, bottomBevel: 0.30, topTaper: 0.84, bottomTaper: 0.88, domeHeight: 0.004, samples: 22 }) },
      { z: 0.306, ring: makeContouredRing(0.0242, -0.074, 0.046, { topBevel: 0.38, bottomBevel: 0.32, topTaper: 0.82, bottomTaper: 0.94, sideBulge: 0.002, samples: 22 }) },
      { z: 0.365, ring: makeContouredRing(0.0248, -0.074, 0.045, { topBevel: 0.36, bottomBevel: 0.32, topTaper: 0.82, bottomTaper: 0.94, sideBulge: 0.002, samples: 22 }) },
      { z: 0.406, ring: makeContouredRing(0.0242, -0.074, 0.044, { topBevel: 0.34, bottomBevel: 0.30, topTaper: 0.84, bottomTaper: 0.92, samples: 22 }) },
    ],
    { creaseAngleDeg: 50, tileMeters: 0.20, capBevel: 0.002 }
  );
  const uggMesh = new THREE.Mesh(uggGeo, WEAPON_PBR.fdeCerakote);
  uggMesh.name = 'UggBootStockBody';
  stock.add(uggMesh);
  const scarCheek = new THREE.Mesh(
    buildLoftedGeometry(
      'scar_loft3d_cheek',
      [
        { z: 0.204, ring: makeContouredRing(0.0235, 0.042, 0.064, { topBevel: 0.44, bottomBevel: 0.16, topTaper: 0.78, domeHeight: 0.006, samples: 20 }) },
        { z: 0.286, ring: makeContouredRing(0.0255, 0.042, 0.066, { topBevel: 0.46, bottomBevel: 0.16, topTaper: 0.76, domeHeight: 0.007, samples: 20 }) },
        { z: 0.368, ring: makeContouredRing(0.0235, 0.042, 0.062, { topBevel: 0.44, bottomBevel: 0.16, topTaper: 0.78, domeHeight: 0.005, samples: 20 }) },
      ],
      { creaseAngleDeg: 54, tileMeters: 0.16, capBevel: 0.0016 }
    ),
    WEAPON_PBR.coyoteBronze
  );
  scarCheek.name = 'AdjustableCheekPiece';
  stock.add(scarCheek);
  addBox(stock, 0.050, 0.120, 0.028, WEAPON_PBR.rubberGrip, 0, -0.014, 0.412, 'CurvedRubberButtpad');
  for (let i = 0; i < 5; i++) {
    addBox(stock, 0.051, 0.0055, 0.0055, WEAPON_PBR.forgedBlack, 0, -0.058 + i * 0.022, 0.426, `ScarPadRib_${i}`);
  }
  const cheekBtn = new THREE.Mesh(cylGeoX(0.0085, 0.0085, 0.052, 14), WEAPON_PBR.knurledSteel);
  cheekBtn.name = 'CheekLockButton';
  cheekBtn.position.set(0, 0.016, 0.242);
  stock.add(cheekBtn);
  const qdCup = new THREE.Mesh(cylGeoX(0.0072, 0.0072, 0.050, 14), WEAPON_PBR.knurledSteel);
  qdCup.position.set(0, -0.024, 0.352);
  stock.add(qdCup);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.09, 0.10),
    new THREE.Vector3(0, -0.07, -0.22)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.59));

  return finalizeRig(group, 'scar');
}

export function buildXM8() {
  const group = new THREE.Group();
  group.name = 'WEAPON_XM8';

  const body = new THREE.Group();
  body.name = 'BODY';
  // H&K XM8 Modular Carbine — TRUE 3D Multi-Station Smooth Organic Aerodynamic Polymer Fuselage
  const xm8UpperGeo = buildLoftedGeometry(
    'xm8_loft3d_organic_shell',
    [
      { z: -0.394, ring: makeContouredRing(0.0185, 0.002, 0.036, { topBevel: 0.44, bottomBevel: 0.44, topTaper: 0.74, bottomTaper: 0.78, domeHeight: 0.006, samples: 24 }) },
      { z: -0.340, ring: makeContouredRing(0.0245, -0.014, 0.054, { topBevel: 0.44, bottomBevel: 0.40, topTaper: 0.76, bottomTaper: 0.84, domeHeight: 0.007, sideBulge: 0.002, samples: 24 }) },
      { z: -0.230, ring: makeContouredRing(0.0272, -0.019, 0.059, { topBevel: 0.42, bottomBevel: 0.38, topTaper: 0.78, bottomTaper: 0.86, domeHeight: 0.007, sideBulge: 0.003, samples: 24 }) },
      { z: -0.105, ring: makeContouredRing(0.0280, -0.024, 0.061, { topBevel: 0.40, bottomBevel: 0.36, topTaper: 0.80, bottomTaper: 0.88, domeHeight: 0.006, sideBulge: 0.0025, samples: 24 }) },
      { z: 0.045, ring: makeContouredRing(0.0278, -0.020, 0.060, { topBevel: 0.40, bottomBevel: 0.34, topTaper: 0.80, bottomTaper: 0.88, domeHeight: 0.006, sideBulge: 0.002, samples: 24 }) },
      { z: 0.152, ring: makeContouredRing(0.0260, -0.016, 0.058, { topBevel: 0.40, bottomBevel: 0.34, topTaper: 0.80, bottomTaper: 0.88, domeHeight: 0.005, samples: 24 }) },
    ],
    { creaseAngleDeg: 58, tileMeters: 0.20, capBevel: 0.0022 }
  );
  const xm8Upper = new THREE.Mesh(xm8UpperGeo, WEAPON_PBR.xm8Grey);
  xm8Upper.name = 'MoldedReceiverShell';

  const xm8LowerGeo = buildLoftedGeometry(
    'xm8_loft3d_lower_housing',
    [
      { z: -0.125, ring: makeContouredRing(0.0242, -0.064, -0.010, { topBevel: 0.18, bottomBevel: 0.28, topTaper: 0.94, bottomTaper: 0.90, samples: 22 }) },
      { z: -0.038, ring: makeContouredRing(0.0250, -0.068, -0.010, { topBevel: 0.18, bottomBevel: 0.28, topTaper: 0.94, bottomTaper: 0.92, samples: 22 }) },
      { z: -0.010, ring: makeContouredRing(0.0240, -0.054, -0.010, { topBevel: 0.18, bottomBevel: 0.28, topTaper: 0.94, bottomTaper: 0.88, samples: 22 }) },
      { z: 0.080, ring: makeContouredRing(0.0240, -0.058, -0.010, { topBevel: 0.18, bottomBevel: 0.30, topTaper: 0.94, bottomTaper: 0.88, samples: 22 }) },
      { z: 0.132, ring: makeContouredRing(0.0232, -0.052, -0.010, { topBevel: 0.20, bottomBevel: 0.30, topTaper: 0.92, bottomTaper: 0.86, samples: 22 }) },
    ],
    { creaseAngleDeg: 46, tileMeters: 0.18, capBevel: 0.0018 }
  );
  const xm8Lower = new THREE.Mesh(xm8LowerGeo, WEAPON_PBR.hkPolymer);
  xm8Lower.name = 'LowerTriggerHousing';
  body.add(xm8Upper, xm8Lower);
  addMechanicalSeamLine(body, 0.054, 0.0032, 0.256, 0, -0.012, 0.004, 'Xm8HullSeam');

  // Recessed oval PCAP attachment/cooling slots along the smooth aerodynamic forend
  for (let i = 0; i < 4; i++) {
    addBox(body, 0.0565, 0.014, 0.032, WEAPON_PBR.forgedBlack, 0, 0.022, -0.17 - i * 0.048, `PCAPVentSlot_${i}`);
    addBox(body, 0.0565, 0.009, 0.028, WEAPON_PBR.rubberGrip, 0, -0.002, -0.17 - i * 0.048, `PCAPLowSlot_${i}`);
  }
  addCyl(body, 0.018, 0.018, 0.22, WEAPON_PBR.parkerizedSteel, 0, 0.015, -0.26, 'InnerHeatShield', true);

  const grip = buildAaaPistolGrip(0.114, WEAPON_PBR.hkPolymer, WEAPON_PBR.rubberGrip, WEAPON_PBR.forgedBlack, 'hk_ergo');
  grip.position.set(0, -0.090, 0.07);
  grip.rotation.x = -0.25;
  body.add(grip);

  const trig = createTriggerAssembly(WEAPON_PBR.hkPolymer, WEAPON_PBR.boltCarrier, 0.96, 0.96);
  trig.position.set(0, -0.038, 0.028);
  body.add(trig);

  addAaaReceiverHardware(body, {
    style: 'hk',
    receiverWidth: 0.054,
    yCenter: 0.015,
    zCenter: -0.01,
    length: 0.26,
    bodyMat: WEAPON_PBR.xm8Grey,
  });
  group.add(body);

  // Iconic flowing sculpted XM8 organic carry-handle arch smoothly encasing the ISM-V red-dot/IR-laser pod
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  const xm8CarryProfile: Array<[number, number]> = [
    [-0.240, 0.052],
    [-0.195, 0.096],
    [-0.105, 0.118],
    [0.068, 0.118],
    [0.120, 0.088],
    [0.130, 0.054],
    [0.078, 0.054],
    [0.064, 0.080],
    [-0.145, 0.080],
    [-0.174, 0.052],
  ];
  const xm8Carry = new THREE.Mesh(
    buildAaaExtrudeX('xm8_aaa2_flowing_carry', xm8CarryProfile, 0.042, 0.0048, 0.0048, 0.18),
    WEAPON_PBR.xm8Grey
  );
  xm8Carry.name = 'FlowingCarryHandle';
  optic.add(xm8Carry);

  // Sculpted ISM-V integrated optic/laser barrel pod with windage dials & ruby dichroic coated lenses
  const ismvProfile: Array<[number, number]> = [
    [0.0195, 0.066],
    [0.0218, 0.048],
    [0.0218, -0.086],
    [0.0228, -0.104],
    [0.0185, -0.104],
  ];
  const ismvPod = new THREE.Mesh(
    buildAaaLatheZ('xm8_aaa2_ismv_pod', ismvProfile, 26),
    WEAPON_PBR.hkPolymer
  );
  ismvPod.name = 'ISMV_OpticPod';
  ismvPod.position.set(0, 0.099, 0);
  optic.add(ismvPod);
  addCyl(optic, 0.0174, 0.0174, 0.004, WEAPON_PBR.lensRuby, 0, 0.099, -0.100, 'OpticObjectiveLens', true);
  addCyl(optic, 0.0170, 0.0170, 0.004, WEAPON_PBR.lensRuby, 0, 0.099, 0.062, 'OpticOcularLens', true);
  addCyl(optic, 0.0064, 0.0064, 0.016, WEAPON_PBR.knurledSteel, 0.015, 0.096, -0.100, 'IntegratedIRLaser', true);
  addCyl(optic, 0.0052, 0.0052, 0.006, WEAPON_PBR.knurledSteel, 0, 0.121, -0.020, 'IsmvElevTurret', false);
  group.add(optic);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const xm8BrlProfile: Array<[number, number]> = [
    [0.0140, -0.34],
    [0.0128, -0.514],
  ];
  const xm8Brl = new THREE.Mesh(
    buildAaaLatheZ('xm8_aaa2_chf_barrel', xm8BrlProfile, 26),
    WEAPON_PBR.chfBarrel
  );
  xm8Brl.name = 'ColdHammerBarrel';
  xm8Brl.position.set(0, 0.015, 0);
  barrel.add(xm8Brl);
  const fh = buildAaaMuzzleDevice('a2_birdcage', WEAPON_PBR.parkerizedSteel);
  fh.position.set(0, 0.015, -0.544);
  barrel.add(fh);
  const angled = buildAaaForegrip('angled', WEAPON_PBR.hkPolymer, WEAPON_PBR.forgedBlack);
  angled.position.set(0, -0.022, -0.25);
  barrel.add(angled);
  group.add(barrel);

  // Iconic HK Smoked Translucent Curved Polymer Magazine with 11 gleaming stacked brass/copper 5.56 cartridges!
  const mag = buildAaaMagazine('hk_smoked_g36', WEAPON_PBR.smokedMag);
  mag.position.set(0, -0.06, -0.08);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.022, 0.016, 0.115, WEAPON_PBR.boltCarrier, 0, 0.058, -0.10, 'CockingBar');
  group.add(bolt);

  // Sculpted organic 5-position telescoping XM8 buttstock with cheek insert & ribbed elastomer buttpad
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  stock.position.set(0, 0.008, 0.14);
  const xm8StockGeo = buildLoftedGeometry(
    'xm8_loft3d_telescoping_stock',
    [
      { z: 0.0, ring: makeContouredRing(0.0225, -0.026, 0.042, { topBevel: 0.40, bottomBevel: 0.34, topTaper: 0.82, bottomTaper: 0.88, domeHeight: 0.004, samples: 22 }) },
      { z: 0.068, ring: makeContouredRing(0.0220, -0.028, 0.041, { topBevel: 0.42, bottomBevel: 0.34, topTaper: 0.80, bottomTaper: 0.88, domeHeight: 0.005, samples: 22 }) },
      { z: 0.148, ring: makeContouredRing(0.0232, -0.060, 0.039, { topBevel: 0.42, bottomBevel: 0.36, topTaper: 0.78, bottomTaper: 0.90, domeHeight: 0.005, sideBulge: 0.002, samples: 22 }) },
      { z: 0.236, ring: makeContouredRing(0.0230, -0.068, 0.036, { topBevel: 0.40, bottomBevel: 0.34, topTaper: 0.80, bottomTaper: 0.90, domeHeight: 0.004, samples: 22 }) },
    ],
    { creaseAngleDeg: 54, tileMeters: 0.18, capBevel: 0.002 }
  );
  const xm8Stock = new THREE.Mesh(xm8StockGeo, WEAPON_PBR.xm8Grey);
  xm8Stock.name = 'XM8OrganicStock';
  stock.add(xm8Stock);
  addBox(stock, 0.048, 0.022, 0.128, WEAPON_PBR.rubberGrip, 0, 0.042, 0.12, 'StockCheekInsert');
  addBox(stock, 0.048, 0.108, 0.024, WEAPON_PBR.rubberGrip, 0, -0.016, 0.242, 'XM8Buttpad');
  for (let i = 0; i < 4; i++) {
    addBox(stock, 0.049, 0.0055, 0.005, WEAPON_PBR.forgedBlack, 0, -0.052 + i * 0.024, 0.254, `Xm8PadRib_${i}`);
  }
  addBox(stock, 0.046, 0.016, 0.048, WEAPON_PBR.hkPolymer, 0, -0.022, 0.08, 'StockLatchWindow');
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.09, 0.07),
    new THREE.Vector3(0, -0.04, -0.25)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.015, -0.57));

  return finalizeRig(group, 'xm8');
}

// ============================================================================
// SUBMACHINE GUNS (9) — AUTHENTIC FACTORY MILITARY FINISHES
// ============================================================================

export function buildBizon() {
  const group = new THREE.Group();
  group.name = 'WEAPON_BIZON';

  const body = new THREE.Group();
  body.name = 'BODY';
  // PP-19 Bizon: Russian Tula Plum Polymer + Stamped Blued Steel + Bakelite Grip + Anodized Helical Drum
  addBox(body, 0.05, 0.065, 0.24, MAT.bluedSteel, 0, 0.015, 0.02, 'AKS74U_Receiver');
  addBox(body, 0.048, 0.032, 0.23, MAT.parkerized, 0, 0.048, 0.02, 'RibbedDustCover');
  // Vent-slotted Tula plum handguard
  addBox(body, 0.046, 0.042, 0.15, MAT.plumPolymer, 0, 0.036, -0.16, 'UpperHandguard');
  addBox(body, 0.05, 0.032, 0.15, MAT.walnutOiled, 0, 0.005, -0.16, 'VentilatedLowerGuard');
  for (let i = 0; i < 3; i++) {
    addBox(body, 0.054, 0.014, 0.028, MAT.steelDark, 0, 0.016, -0.11 - i * 0.042, `GuardVent_${i}`);
  }
  const grip = addBox(body, 0.038, 0.108, 0.048, MAT.bakeliteOrange, 0, -0.075, 0.09, 'BakeliteGrip');
  grip.rotation.x = 0.24;
  addGripTexture(body, 0, -0.075, 0.09, 0.04, 0.07, 0.038);
  addBox(body, 0.054, 0.016, 0.11, MAT.parkerized, 0.002, 0.012, 0.04, 'AKFireSelector');
  addReceiverDetails(body, 0, 0.015, 0.02, 0.05, 0.22);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.012, 0.012, 0.16, MAT.bluedSteel, 0, 0.018, -0.28, 'Barrel', true);
  addBox(barrel, 0.024, 0.048, 0.032, MAT.darkSteel, 0, 0.038, -0.26, 'FrontSightPinLatch');
  const brake = createMuzzleBrake(MAT.parkerized);
  brake.position.set(0, 0.018, -0.37);
  barrel.add(brake);
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.012, 0.052, 0.12, MAT.gunmetal, -0.028, 0.045, 0.01, 'DovetailMount');
  const reflex = createReflexSight(MAT.receiver);
  reflex.position.set(0, 0.072, 0.01);
  optic.add(reflex);
  group.add(optic);

  // Iconic 64-round 9x18mm Helical Cylinder Magazine running parallel under the barrel
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addCyl(mag, 0.032, 0.032, 0.29, MAT.anodizedAluminum, 0, 0, 0, 'HelicalCylinderTube', true);
  for (let i = 0; i < 6; i++) {
    addCyl(mag, 0.034, 0.034, 0.014, MAT.steelDark, 0, 0, -0.11 + i * 0.044, `HelicalFluteRing_${i}`, true);
  }
  addCyl(mag, 0.035, 0.035, 0.024, MAT.plumPolymer, 0, 0, -0.145, 'FrontLatchCap', true);
  addBox(mag, 0.036, 0.042, 0.045, MAT.steel, 0, 0.02, 0.13, 'RearFeedCollar');
  mag.position.set(0, -0.032, -0.14);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.048, 0.02, 0.068, MAT.stainlessMatch, 0.004, 0.028, -0.01, 'BoltCarrier');
  addCyl(bolt, 0.008, 0.008, 0.028, MAT.knurledSteel, 0.036, 0.028, -0.03, 'ChargingHandle', false);
  group.add(bolt);

  // AKS-74U triangle side-folding skeleton stock
  const stock = createSkeletonStock(0.23, MAT.bluedSteel);
  stock.position.set(0, 0.008, 0.14);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.08, 0.09),
    new THREE.Vector3(0, -0.04, -0.16)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.41));

  return finalizeRig(group, 'bizon');
}

export function buildCG15() {
  const group = new THREE.Group();
  group.name = 'WEAPON_CG15';

  const body = new THREE.Group();
  body.name = 'BODY';
  // CG15 Charged Hybrid PDW: Clean Industrial Prototype — Bead-Blasted Alloy + Charcoal Polymer + Machined Coils
  addBox(body, 0.056, 0.078, 0.30, MAT.anodizedAluminum, 0, 0.018, 0.0, 'AlloyUpperHousing');
  addBox(body, 0.052, 0.05, 0.24, MAT.polymerSlate, 0, -0.032, 0.02, 'LowerChassis');
  // Shrouded rail forend with industrial machined heat-sink fins
  addBox(body, 0.058, 0.072, 0.24, MAT.polymerSlate, 0, 0.016, -0.25, 'CapacitorShroud');
  addBox(body, 0.060, 0.014, 0.19, MAT.steelDark, 0, 0.022, -0.25, 'ChargeCoreChannel');
  for (let i = 0; i < 4; i++) {
    addBox(body, 0.064, 0.026, 0.018, MAT.gunmetal, 0, 0.022, -0.18 - i * 0.045, `InductionCoilFin_${i}`);
  }
  const topRail = createPicatinnyRail(0.48, 24, MAT.steelDark);
  topRail.position.set(0, 0.06, -0.10);
  body.add(topRail);
  const grip = addBox(body, 0.04, 0.112, 0.05, MAT.polymer, 0, -0.085, 0.09, 'PistolGrip');
  grip.rotation.x = 0.24;
  addGripTexture(body, 0, -0.085, 0.09, 0.042, 0.072, 0.038);
  // Angled forward vector-style magwell
  const magWell = addBox(body, 0.054, 0.068, 0.072, MAT.polymer, 0, -0.048, -0.08, 'AngledMagWell');
  magWell.rotation.x = -0.22;
  addReceiverDetails(body, 0, 0.015, 0.0, 0.056, 0.28);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.013, 0.013, 0.22, MAT.stainlessMatch, 0, 0.016, -0.42, 'MatchBarrel', true);
  // Twin railgun-style muzzle prongs with dark industrial stator rail
  addBox(barrel, 0.044, 0.014, 0.09, MAT.anodizedAluminum, 0, 0.032, -0.49, 'UpperRailProng');
  addBox(barrel, 0.044, 0.014, 0.09, MAT.anodizedAluminum, 0, 0.0, -0.49, 'LowerRailProng');
  addBox(barrel, 0.036, 0.008, 0.07, MAT.copper, 0, 0.016, -0.49, 'InductionBusbar');
  const angled = createAngledGrip(MAT.polymer);
  angled.position.set(0, -0.024, -0.24);
  barrel.add(angled);
  group.add(barrel);

  // Digital Telemetry Optic with smoked glass lenses
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.048, 0.044, 0.14, MAT.receiver, 0, 0.086, -0.02, 'DigitalScopeBody');
  addBox(optic, 0.052, 0.024, 0.06, MAT.polymerSlate, 0, 0.086, -0.02, 'TelemetryBand');
  addBox(optic, 0.038, 0.03, 0.006, MAT.glass, 0, 0.086, -0.09, 'FrontLens');
  addBox(optic, 0.038, 0.03, 0.006, MAT.glass, 0, 0.086, 0.05, 'HUDDisplayScreen');
  group.add(optic);

  const mag = createCurvedMag(0.026, 0.165, 0.048, -0.18, MAT.polymer);
  addBox(mag, 0.028, 0.11, 0.012, MAT.gunmetal, 0, -0.08, 0, 'MagWitnessSlot');
  mag.position.set(0, -0.065, -0.09);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.034, 0.014, 0.038, MAT.steelDark, -0.032, 0.032, -0.06, 'ChargingSlider');
  group.add(bolt);

  const stock = createStandardStock(0.22, MAT.polymerSlate);
  stock.position.set(0, 0.008, 0.15);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.09, 0.09),
    new THREE.Vector3(0, -0.04, -0.24)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.016, -0.55));

  return finalizeRig(group, 'cg15');
}

export function buildMAC10() {
  const group = new THREE.Group();
  group.name = 'WEAPON_MAC10';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Ingram MAC-10: Authentic Stamped Parkerized Steel Receiver + Two-Stage Sionics Suppressor
  addBox(body, 0.054, 0.062, 0.22, MAT.parkerized, 0, 0.025, -0.02, 'StampedUpperReceiver');
  addBox(body, 0.056, 0.048, 0.23, MAT.steelDark, 0, -0.018, -0.01, 'StampedLowerFrame');
  // Welded seam & takedown pin at front of receiver
  addCyl(body, 0.009, 0.009, 0.062, MAT.gunmetal, 0, -0.012, -0.11, 'FrontTakedownPin', false);
  // Central vertical pistol grip housing the double-stack magazine
  const grip = addBox(body, 0.044, 0.125, 0.054, MAT.polymer, 0, -0.088, 0.02, 'GripMagHousing');
  grip.rotation.x = 0.06;
  addGripTexture(body, 0, -0.088, 0.02, 0.045, 0.085, 0.042);
  addBox(body, 0.048, 0.036, 0.058, MAT.parkerized, 0, -0.042, 0.08, 'RearBackstrapWeld');
  addBox(body, 0.058, 0.024, 0.068, MAT.stainlessMatch, 0.002, 0.028, -0.01, 'OpenBoltEjectionPort');
  addReceiverDetails(body, 0, 0.01, -0.02, 0.056, 0.20);
  group.add(body);

  // Stubby coarse-threaded barrel + iconic two-stage Sionics oversized suppressor + OD canvas strap
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.015, 0.015, 0.065, MAT.bluedSteel, 0, 0.022, -0.15, 'CoarseThreadedBarrel', true);
  addCyl(barrel, 0.028, 0.028, 0.13, MAT.parkerized, 0, 0.022, -0.23, 'SionicsStage1', true);
  addCyl(barrel, 0.022, 0.022, 0.12, MAT.steelDark, 0, 0.022, -0.35, 'SionicsStage2', true);
  // Hanging front canvas strap with steel D-ring
  addBox(barrel, 0.034, 0.034, 0.028, MAT.gunmetal, 0, 0.01, -0.15, 'StrapCollarBracket');
  addBox(barrel, 0.026, 0.095, 0.012, MAT.olive, 0, -0.05, -0.15, 'NylonFrontStrap');
  group.add(barrel);

  // Bent sheet-metal rear peep plate & front blade
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.038, 0.028, 0.008, MAT.parkerized, 0, 0.066, 0.085, 'RearPeepSightPlate');
  addBox(optic, 0.008, 0.022, 0.018, MAT.parkerized, 0, 0.064, -0.115, 'FrontSightBlade');
  group.add(optic);

  // Long 32-round stick magazine protruding deep below pistol grip
  const mag = createCurvedMag(0.028, 0.19, 0.042, 0.0, MAT.bluedSteel);
  addBox(mag, 0.032, 0.024, 0.046, MAT.steelDark, 0, -0.18, 0, 'SteelMagBase');
  mag.position.set(0, -0.11, 0.02);
  group.add(mag);

  // Top slotted round knurled cocking knob (rotates 90 deg to lock safety)
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.015, 0.015, 0.034, MAT.knurledSteel, 0, 0.068, -0.04, 'TopKnurledCockingKnob', false);
  addBox(bolt, 0.006, 0.036, 0.022, MAT.darkSteel, 0, 0.072, -0.04, 'SightLineSlot');
  group.add(bolt);

  // Telescoping twin-wire stock with folding wire shoulder loop
  const stock = createFoldedStock(0.18, MAT.gunmetal);
  stock.position.set(0, 0.0, 0.09);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.09, 0.02),
    new THREE.Vector3(0, -0.05, -0.18)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.022, -0.42));

  return finalizeRig(group, 'mac10');
}

export function buildMP40() {
  const group = new THREE.Group();
  group.name = 'WEAPON_MP40_SMG';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Classic MP40 Submachine Gun: Authentic Blued Tubular Receiver + Reddish-Brown Bakelite Lower
  addCyl(body, 0.024, 0.024, 0.30, MAT.bluedSteel, 0, 0.026, -0.02, 'TubularUpperReceiver', true);
  // Iconic reddish-brown Bakelite lower frame & grip panels
  addBox(body, 0.046, 0.044, 0.24, MAT.bakeliteOrange, 0, -0.012, 0.01, 'BakeliteLowerFrame');
  addBox(body, 0.048, 0.032, 0.16, MAT.woodDark, 0, -0.01, -0.02, 'BakeliteSidePanels');
  // Ribbed vertical magazine well housing with heavy reinforcement ribs
  addBox(body, 0.046, 0.078, 0.056, MAT.parkerized, 0, -0.022, -0.14, 'VerticalMagHousing');
  for (let i = 0; i < 3; i++) {
    addBox(body, 0.052, 0.012, 0.058, MAT.bluedSteel, 0, -0.005 - i * 0.022, -0.14, `MagWellRib_${i}`);
  }
  addCyl(body, 0.027, 0.027, 0.032, MAT.knurledSteel, 0, 0.026, -0.17, 'FlutedBarrelNutCollar', true);
  const grip = addBox(body, 0.038, 0.115, 0.048, MAT.bakeliteOrange, 0, -0.078, 0.10, 'PistolGrip');
  grip.rotation.x = 0.28;
  addGripTexture(body, 0, -0.078, 0.10, 0.04, 0.075, 0.038);
  addReceiverDetails(body, 0, 0.01, -0.02, 0.048, 0.26);
  group.add(body);

  // Exposed narrow barrel with under-barrel resting bar + hooded front sight
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.012, 0.011, 0.25, MAT.bluedSteel, 0, 0.026, -0.30, 'ExposedBarrel', true);
  addBox(barrel, 0.012, 0.016, 0.21, MAT.bakeliteOrange, 0, 0.01, -0.28, 'UnderBarrelRestingBar');
  addBox(barrel, 0.014, 0.022, 0.018, MAT.steelDark, 0, -0.004, -0.38, 'RestingHookNose');
  addCyl(barrel, 0.016, 0.016, 0.026, MAT.knurledSteel, 0, 0.026, -0.42, 'MuzzleThreadNut', true);
  addCyl(barrel, 0.016, 0.016, 0.025, MAT.darkSteel, 0, 0.046, -0.40, 'FrontSightHood', true);
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.032, 0.022, 0.028, MAT.bluedSteel, 0, 0.056, 0.09, 'FlipLeafRearSight');
  group.add(optic);

  // Straight 32-round vertical box magazine
  const mag = createCurvedMag(0.024, 0.195, 0.038, 0.0, MAT.bluedSteel);
  addBox(mag, 0.028, 0.024, 0.042, MAT.steelDark, 0, -0.185, 0, 'SteelMagShoe');
  mag.position.set(0, -0.06, -0.14);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.011, 0.011, 0.032, MAT.knurledSteel, -0.032, 0.028, -0.04, 'LeftSafetyCockingKnob', false);
  group.add(bolt);

  // Under-folding twin-strut metal stock with pivoting shoulder loop
  const stock = createSkeletonStock(0.24, MAT.parkerized);
  stock.position.set(0, 0.0, 0.14);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.08, 0.10),
    new THREE.Vector3(0, -0.04, -0.14)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.026, -0.44));

  return finalizeRig(group, 'mp40_smg');
}

export function buildP90() {
  const group = new THREE.Group();
  group.name = 'WEAPON_P90';

  const body = new THREE.Group();
  body.name = 'BODY';
  // FN P90 Bullpup PDW: Authentic Sculpted Matte Black Polymer Monoblock + Smoked 50-rd Top Magazine
  const p90Profile: Array<[number, number]> = [
    [-0.195, 0.044],
    [0.248, 0.044],
    [0.252, -0.078],
    [0.105, -0.076],
    [0.055, -0.068],
    [-0.145, -0.068],
    [-0.195, -0.076],
  ];
  const p90Body = new THREE.Mesh(
    extrudeSideProfileX('p90_monoblock', p90Profile, 0.056, 0.0045, 0.0045),
    MAT.polymer
  );
  p90Body.name = 'MonoblockThumbholeChassis';
  body.add(p90Body);
  addBox(body, 0.062, 0.126, 0.026, MAT.rubber, 0, -0.015, 0.258, 'Buttpad');
  addBox(body, 0.060, 0.046, 0.062, MAT.rubber, 0, -0.035, -0.02, 'MainThumbholeInsert');
  addBox(body, 0.060, 0.040, 0.050, MAT.rubber, 0, -0.035, -0.12, 'FrontThumbholeInsert');
  addBox(body, 0.044, 0.024, 0.08, MAT.steelDark, 0, -0.075, 0.14, 'DownwardEjectionChute');
  addReceiverDetails(body, 0, -0.01, 0.04, 0.058, 0.34);
  group.add(body);

  // Cast parkerized alloy high-rise front sight tower & top rail
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.054, 0.068, 0.12, MAT.parkerized, 0, 0.068, -0.13, 'CastAlloySightTower');
  const topRail = createPicatinnyRail(0.14, 7, MAT.darkSteel);
  topRail.position.set(0, 0.106, -0.13);
  optic.add(topRail);
  const sideRailR = createPicatinnyRail(0.09, 4, MAT.steelDark);
  sideRailR.rotation.z = -Math.PI / 2;
  sideRailR.position.set(0.031, 0.072, -0.13);
  optic.add(sideRailR);
  const reflex = createReflexSight(MAT.receiver);
  reflex.position.set(0, 0.11, -0.13);
  optic.add(reflex);
  group.add(optic);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.012, 0.012, 0.10, MAT.bluedSteel, 0, 0.045, -0.22, 'Barrel', true);
  addCyl(barrel, 0.016, 0.014, 0.05, MAT.parkerized, 0, 0.045, -0.27, 'SlantedCompensator', true);
  const laser = createTacticalLaser(MAT.steelDark, MAT.steelDark);
  laser.position.set(-0.034, 0.072, -0.13);
  barrel.add(laser);
  group.add(barrel);

  // Iconic horizontal 50-round smoked polycarbonate top magazine with brass 5.7x28mm rounds
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addBox(mag, 0.048, 0.026, 0.28, MAT.polymerSlate, 0, 0, 0, 'HorizontalPolyCarbonateMag');
  addBox(mag, 0.042, 0.016, 0.24, MAT.brass, 0, 0.002, 0.01, 'Visible57x28BrassStack');
  addCyl(mag, 0.022, 0.022, 0.028, MAT.steelDark, 0, 0, -0.11, 'RotaryFeedSpiralTurret', false);
  mag.position.set(0, 0.055, 0.06);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.068, 0.016, 0.045, MAT.polymer, 0, 0.032, -0.11, 'AmbiSlidingCockingWings');
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.02, 0.04, 0.015, MAT.steel, 0, -0.015, 0.24, 'RearSlingSlot');
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.05, -0.02),
    new THREE.Vector3(0, -0.05, -0.14)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.045, -0.30));

  return finalizeRig(group, 'p90');
}

export function buildSkorp() {
  const group = new THREE.Group();
  group.name = 'WEAPON_SKORP';

  const body = new THREE.Group();
  body.name = 'BODY';
  // vz. 61 Skorpion Machine Pistol: Czech Blued Stamped Steel Upper + Parkerized Lower + Carved Walnut Grip
  addBox(body, 0.044, 0.042, 0.19, MAT.bluedSteel, 0, 0.026, -0.01, 'RoundedUpperReceiver');
  addBox(body, 0.042, 0.036, 0.18, MAT.parkerized, 0, -0.008, 0.0, 'LowerFrame');
  // Top upward ejection port
  addBox(body, 0.028, 0.046, 0.055, MAT.stainlessMatch, 0, 0.028, -0.01, 'TopEjectionWindow');
  // Ergonomic carved wooden pistol grip with rate reducer plunger inside
  const grip = addBox(body, 0.038, 0.105, 0.046, MAT.walnutOiled, 0, -0.072, 0.06, 'CarvedWoodGrip');
  grip.rotation.x = 0.24;
  addGripTexture(body, 0, -0.072, 0.06, 0.039, 0.07, 0.036);
  // Forward compact magazine well in front of trigger guard
  addBox(body, 0.04, 0.038, 0.048, MAT.steelDark, 0, -0.028, -0.065, 'ForwardMagWell');
  addReceiverDetails(body, 0, 0.01, -0.01, 0.044, 0.17);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.01, 0.01, 0.11, MAT.bluedSteel, 0, 0.024, -0.14, 'Barrel', true);
  addCyl(barrel, 0.013, 0.013, 0.028, MAT.parkerized, 0, 0.024, -0.19, 'SuppressorCollarLug', true);
  group.add(barrel);

  const optic = createIronSights(MAT.bluedSteel);
  optic.scale.set(0.75, 0.75, 0.65);
  optic.position.set(0, 0.048, -0.01);
  group.add(optic);

  // Curved 20-round .32 ACP blued steel magazine
  const mag = createCurvedMag(0.022, 0.135, 0.038, 0.24, MAT.bluedSteel);
  addBox(mag, 0.025, 0.018, 0.042, MAT.steelDark, 0, -0.125, -0.025, 'SteelFloorplate');
  mag.position.set(0, -0.04, -0.065);
  group.add(mag);

  // Dual button-style side cocking knobs on both sides of the upper receiver
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.008, 0.008, 0.062, MAT.knurledSteel, 0, 0.026, -0.04, 'DualButtonCockingKnobs', false);
  group.add(bolt);

  // Iconic top-folding spring-wire shoulder stock
  const stock = createFoldedStock(0.19, MAT.gunmetal);
  stock.position.set(0, 0.01, 0.09);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.07, 0.06),
    new THREE.Vector3(0, -0.05, -0.065)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.024, -0.21));

  return finalizeRig(group, 'skorp');
}

export function buildThompson() {
  const group = new THREE.Group();
  group.name = 'WEAPON_THOMPSON';

  const body = new THREE.Group();
  body.name = 'BODY';
  // M1928A1 "Tommy Gun": Blued Milled Steel Receiver + Finned Barrel + Cutts Compensator + Oiled American Walnut
  addBox(body, 0.054, 0.066, 0.28, MAT.bluedSteel, 0, 0.022, 0.01, 'MachinedSquareReceiver');
  addBox(body, 0.05, 0.038, 0.22, MAT.parkerized, 0, -0.024, 0.04, 'TriggerFrame');
  addBox(body, 0.058, 0.018, 0.045, MAT.steelDark, 0, -0.005, -0.09, 'DrumGuideSlot');
  const grip = addBox(body, 0.04, 0.115, 0.052, MAT.walnutOiled, 0, -0.082, 0.08, 'WalnutPistolGrip');
  grip.rotation.x = 0.24;
  addGripTexture(body, 0, -0.082, 0.08, 0.042, 0.075, 0.04);
  addBox(body, 0.056, 0.024, 0.075, MAT.stainlessMatch, 0.002, 0.024, -0.02, 'EjectionPort');
  addReceiverDetails(body, 0, 0.02, 0.01, 0.054, 0.26);
  group.add(body);

  // Turned finned cooling barrel + Cutts compensator + carved walnut vertical "Chicago" foregrip
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const tommyBrlProfile: Array<[number, number]> = [
    [0.015, -0.13],
    [0.013, -0.39],
    [0.0165, -0.40], // Cutts compensator collar
    [0.0155, -0.468],
    [0.007, -0.472],
  ];
  const tommyBrl = new THREE.Mesh(latheGeoZ('thompson_barrel', tommyBrlProfile, 22), MAT.bluedSteel);
  tommyBrl.name = 'Barrel';
  tommyBrl.position.set(0, 0.024, 0);
  barrel.add(tommyBrl);
  for (let i = 0; i < 7; i++) {
    addCyl(barrel, 0.020, 0.020, 0.008, MAT.bluedSteel, 0, 0.024, -0.15 - i * 0.016, `CoolingFin_${i}`, true);
  }
  addBox(barrel, 0.022, 0.016, 0.18, MAT.bluedSteel, 0, 0.004, -0.23, 'ForegripMountBar');
  const chicagoGrip = createForegrip(MAT.walnutOiled);
  chicagoGrip.position.set(0, -0.004, -0.26);
  barrel.add(chicagoGrip);
  addBox(barrel, 0.008, 0.022, 0.018, MAT.bluedSteel, 0, 0.042, -0.44, 'FrontBladeSight');
  group.add(barrel);

  // Lyman adjustable ladder aperture rear sight
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.048, 0.026, 0.055, MAT.bluedSteel, 0, 0.064, 0.11, 'LymanSightEars');
  addBox(optic, 0.022, 0.030, 0.012, MAT.gunmetal, 0, 0.070, 0.11, 'FlipApertureLadder');
  group.add(optic);

  // Iconic 50-round blued steel Type-L Drum Magazine with winding key
  const mag = createDrumMag(0.088, 0.054, MAT.bluedSteel);
  addBox(mag, 0.075, 0.016, 0.014, MAT.gunmetal, 0, -0.055, -0.03, 'DrumWindingKey');
  addCyl(mag, 0.024, 0.024, 0.058, MAT.steelDark, 0, -0.055, 0, 'DrumCenterHub', true);
  mag.position.set(0, -0.03, -0.09);
  group.add(mag);

  // Top-mounted slotted round actuator knob (1928 model)
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.014, 0.014, 0.03, MAT.knurledSteel, 0, 0.068, -0.03, 'TopActuatorKnob', false);
  group.add(bolt);

  // Classic sculpted drop-comb American Walnut buttstock via createClassicWoodStock
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const tommyStock = createClassicWoodStock(0.26, MAT.walnutOiled, MAT.steelDark);
  tommyStock.position.set(0, -0.004, 0.135);
  stock.add(tommyStock);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.08, 0.08),
    new THREE.Vector3(0, -0.06, -0.26)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.024, -0.48));

  return finalizeRig(group, 'thompson');
}

export function buildUMP() {
  const group = new THREE.Group();
  group.name = 'WEAPON_UMP';

  const body = new THREE.Group();
  body.name = 'BODY';
  // H&K UMP-45 Tactical: Authentic Matte Black & Slate Polymer Receiver + Steel Rails
  addBox(body, 0.058, 0.078, 0.34, MAT.polymer, 0, 0.022, -0.04, 'BoxyPolymerUpper');
  addBox(body, 0.054, 0.052, 0.24, MAT.polymerSlate, 0, -0.032, 0.02, 'LowerTriggerGroup');
  // Molded front handguard relief grooves & side Picatinny rails
  addBox(body, 0.062, 0.024, 0.13, MAT.steelDark, 0, 0.026, -0.14, 'ForendSideRecess');
  const topRail = createPicatinnyRail(0.32, 16, MAT.steelDark);
  topRail.position.set(0, 0.065, -0.04);
  body.add(topRail);
  const botRail = createPicatinnyRail(0.13, 6, MAT.steelDark);
  botRail.rotation.z = Math.PI;
  botRail.position.set(0, -0.022, -0.14);
  body.add(botRail);
  const sideRailR = createPicatinnyRail(0.11, 5, MAT.steelDark);
  sideRailR.rotation.z = -Math.PI / 2;
  sideRailR.position.set(0.032, 0.018, -0.14);
  body.add(sideRailR);
  // Flared vertical magazine well
  addBox(body, 0.056, 0.058, 0.072, MAT.polymer, 0, -0.042, -0.06, 'VerticalMagWell');
  const grip = addBox(body, 0.042, 0.115, 0.052, MAT.polymer, 0, -0.088, 0.07, 'HKPistolGrip');
  grip.rotation.x = 0.24;
  addGripTexture(body, 0, -0.088, 0.07, 0.044, 0.075, 0.04);
  // Ambidextrous H&K fire selector lever
  addBox(body, 0.06, 0.014, 0.032, MAT.steelDark, 0, -0.025, 0.05, 'FireSelectorLever');
  addBox(body, 0.06, 0.026, 0.072, MAT.stainlessMatch, 0.002, 0.022, -0.02, 'EjectionPort45');
  addReceiverDetails(body, 0, 0.015, -0.04, 0.058, 0.32);
  group.add(body);

  // Flanged barrel with quick-detach H&K suppressor + vertical foregrip
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.013, 0.013, 0.14, MAT.bluedSteel, 0, 0.02, -0.26, 'FlangedBarrel', true);
  const supp = createSuppressor(0.022, 0.17, MAT.parkerized);
  supp.position.set(0, 0.02, -0.39);
  barrel.add(supp);
  addCyl(barrel, 0.024, 0.024, 0.022, MAT.gunmetal, 0, 0.02, -0.32, 'QDSuppressorLockRing', true);
  const vGrip = createForegrip(MAT.polymer);
  vGrip.position.set(0, -0.025, -0.14);
  barrel.add(vGrip);
  group.add(barrel);

  // Hooded front sight + rear peep + reflex optic
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addCyl(optic, 0.016, 0.016, 0.026, MAT.parkerized, 0, 0.076, -0.19, 'HoodedFrontSight', true);
  addBox(optic, 0.034, 0.024, 0.028, MAT.parkerized, 0, 0.074, 0.10, 'RearSightBase');
  const reflex = createReflexSight(MAT.receiver);
  reflex.position.set(0, 0.068, -0.02);
  optic.add(reflex);
  group.add(optic);

  // Signature straight 25-round .45 ACP box magazine with brass witness window
  const mag = createCurvedMag(0.028, 0.185, 0.046, 0.0, MAT.polymer);
  addBox(mag, 0.031, 0.12, 0.016, MAT.brass, 0, -0.08, 0, '45ACP_WitnessWindow');
  addBox(mag, 0.032, 0.024, 0.052, MAT.rubber, 0, -0.178, 0, 'RubberMagBasepad');
  mag.position.set(0, -0.065, -0.06);
  group.add(mag);

  // Forward left-side HK slap charging handle in slotted cocking tube
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.012, 0.012, 0.16, MAT.bluedSteel, 0, 0.048, -0.14, 'CockingTube', true);
  addCyl(bolt, 0.009, 0.009, 0.032, MAT.polymer, -0.026, 0.048, -0.18, 'SlapChargingHandle', false);
  group.add(bolt);

  // Side-folding skeletonized triangular polymer stock
  const stock = createSkeletonStock(0.24, MAT.polymer);
  addBox(stock, 0.05, 0.068, 0.032, MAT.steelDark, 0, -0.005, 0.015, 'StockHingeBlock');
  stock.position.set(0, 0.01, 0.13);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.09, 0.07),
    new THREE.Vector3(0, -0.06, -0.14)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.02, -0.49));

  return finalizeRig(group, 'ump');
}

export function buildVector() {
  const group = new THREE.Group();
  group.name = 'WEAPON_VECTOR';

  const body = new THREE.Group();
  body.name = 'BODY';
  // KRISS Vector Gen II SDP: Authentic Two-Tone Matte Slate Upper + Black Polymer Super-V Recoil Housing
  addBox(body, 0.054, 0.055, 0.28, MAT.polymerSlate, 0, 0.032, -0.01, 'UpperReceiverShell');
  // Iconic deep vertical Super-V recoil mitigation housing in front of pistol grip
  const superV = addBox(body, 0.058, 0.135, 0.105, MAT.polymer, 0, -0.032, -0.09, 'SuperVRecoilTower');
  superV.rotation.x = -0.12;
  addBox(body, 0.062, 0.085, 0.065, MAT.anodizedAluminum, 0, -0.032, -0.09, 'SuperVSideArmorPlate');
  // Bridge connecting pistol grip to forward Super-V magwell
  addBox(body, 0.048, 0.032, 0.12, MAT.polymerSlate, 0, -0.052, -0.01, 'KnuckleGuardBridge');
  const grip = addBox(body, 0.04, 0.115, 0.048, MAT.polymer, 0, -0.048, 0.06, 'IntegratedPistolGrip');
  grip.rotation.x = 0.18;
  addGripTexture(body, 0, -0.048, 0.06, 0.042, 0.075, 0.038);
  const topRail = createPicatinnyRail(0.27, 14, MAT.steelDark);
  topRail.position.set(0, 0.064, -0.01);
  body.add(topRail);
  const botRail = createPicatinnyRail(0.08, 4, MAT.steelDark);
  botRail.rotation.z = Math.PI;
  botRail.position.set(0, -0.095, -0.12);
  body.add(botRail);
  addBox(body, 0.058, 0.024, 0.062, MAT.stainlessMatch, 0.002, 0.022, -0.04, 'LowAxisEjectionPort');
  addReceiverDetails(body, 0, 0.02, -0.01, 0.056, 0.26);
  group.add(body);

  // Low-bore-axis barrel aligned with bottom of upper receiver + rectangular KRISS shroud
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.012, 0.012, 0.12, MAT.bluedSteel, 0, -0.01, -0.19, 'LowBoreAxisBarrel', true);
  // Signature rectangular Defiance/Osprey suppressor aligned with receiver profile
  addBox(barrel, 0.044, 0.058, 0.15, MAT.parkerized, 0, -0.005, -0.26, 'RectangularShroud');
  addBox(barrel, 0.048, 0.022, 0.11, MAT.steelDark, 0, -0.005, -0.26, 'ShroudSideRib');
  const vGrip = createForegrip(MAT.polymer);
  vGrip.position.set(0, -0.10, -0.12);
  barrel.add(vGrip);
  group.add(barrel);

  const optic = createHoloSight(MAT.receiver);
  optic.position.set(0, 0.068, 0.0);
  group.add(optic);

  // Extended 33-round Glock .45 ACP magazine with KRISS MagEx2 polymer extension sleeve
  const mag = createCurvedMag(0.026, 0.195, 0.042, -0.22, MAT.polymer);
  addBox(mag, 0.032, 0.085, 0.048, MAT.polymerSlate, 0, -0.145, 0.02, 'KRISS_MagEx2Extension');
  mag.position.set(0, -0.08, -0.10);
  group.add(mag);

  // Folding flat paddle charging handle on left upper receiver
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.026, 0.014, 0.042, MAT.steelDark, -0.032, 0.035, -0.09, 'FoldingPaddleCharger');
  group.add(bolt);

  // Gen II side-folding skeletonized stock
  const stock = createSkeletonStock(0.22, MAT.polymerSlate);
  stock.position.set(0, 0.02, 0.13);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.06, 0.06),
    new THREE.Vector3(0, -0.12, -0.12)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, -0.01, -0.35));

  return finalizeRig(group, 'vector');
}

export const buildAugRig = buildAUG;
export const buildG36Rig = buildG36;
export const buildGrozaRig = buildGroza;
export const buildKingfisherRig = buildKingfisher;
export const buildM7Rig = buildM7;
export const buildParafalRig = buildParafal;
export const buildScarRig = buildSCAR;
export const buildXm8Rig = buildXM8;
export const buildBizonRig = buildBizon;
export const buildCg15Rig = buildCG15;
export const buildMac10Rig = buildMAC10;
export const buildMp40Rig = buildMP40;
export const buildP90Rig = buildP90;
export const buildSkorpRig = buildSkorp;
export const buildThompsonRig = buildThompson;
export const buildUmpRig = buildUMP;
export const buildVectorRig = buildVector;

