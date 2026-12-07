import * as THREE from 'three';
import type { WeaponViewmodelRig } from '../ProceduralModels';
import {
  addReceiverDetails,
  box,
  createClassicWoodStock,
  createCurvedMag,
  createErgonomicPistolGrip,
  createMuzzleBrake,
  createPicatinnyRail,
  createScopeSight,
  createStandardStock,
  createTriggerAssembly,
  cyl,
  cylGeoX,
  cylGeoY,
  extrudeSideProfileX,
  latheGeoZ,
  MAT,
  sphereGeo,
  tubeCurveGeo,
  buildTriggerHand,
  buildSupportHand,
  buildMuzzleFlash,
  finishRig,
} from '../weaponParts';

/**
 * BATCH 3 — SHOTGUNS & SNIPERS (11 Remastered Individual CAD-Grade Firearms)
 * Every firearm uses distinct manufactured proportions, ExtrudeGeometry receivers/stocks,
 * LatheGeometry stepped/fluted barrels, curved TubeGeometry trigger/lever assemblies,
 * authentic military/sporting Factory PBR finishes (zero arcade neon/gold/cobalt),
 * and explicit weaponId registration for zone-aware skinning.
 */

// -----------------------------------------------------------------------------
// 1. M1887 — Winchester Model 1887 12-Gauge Lever-Action Shotgun (muzzle -0.56)
// Blued steel drop-block receiver, oiled American walnut stock & forearm,
// turned 12G heavy barrel + under-barrel mag tube, curved TubeGeometry finger lever.
// -----------------------------------------------------------------------------
export function buildM1887Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m1887';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  // Iconic rounded Winchester 1887 rolling-block steel receiver profile
  const m1887RecProfile: Array<[number, number]> = [
    [-0.145, 0.044],
    [0.068, 0.044],
    [0.105, 0.022],
    [0.105, -0.022],
    [0.062, -0.042],
    [-0.145, -0.036],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('m1887_rec', m1887RecProfile, 0.052, 0.004, 0.004),
    MAT.bluedSteel
  );
  recMesh.name = 'RECEIVER';
  body.add(
    recMesh,
    box(0.056, 0.020, 0.14, MAT.steelDark, 0, 0.008, -0.02), // Side plate bolsters
    box(0.024, 0.014, 0.068, MAT.stainlessMatch, 0, 0.043, -0.03), // Top loading breach
    box(0.012, 0.022, 0.022, MAT.gunmetal, 0, 0.038, 0.072) // Exposed hammer spur
  );
  // Receiver cross-pins
  for (const [py, pz] of [[0.012, -0.065], [-0.014, 0.015], [0.006, 0.058]] as const) {
    const pin = new THREE.Mesh(cylGeoX(0.0042, 0.0042, 0.058, 12), MAT.stainlessMatch);
    pin.position.set(0, py, pz);
    body.add(pin);
  }
  const trig = createTriggerAssembly(MAT.bluedSteel, MAT.stainlessMatch, 0.92, 0.95);
  trig.position.set(0, -0.024, 0.056);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Turned heavy 12-gauge blued barrel ending cleanly at -0.56
  const m1887BrlProfile: Array<[number, number]> = [
    [0.0185, -0.14],
    [0.0170, -0.24],
    [0.0158, -0.535],
    [0.0168, -0.545],
    [0.0168, -0.558],
    [0.0115, -0.560],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m1887_barrel', m1887BrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.028, 0);
  // Contoured walnut twin-panel forearm grip
  const foreProfile: Array<[number, number]> = [
    [-0.15, 0.012],
    [-0.36, 0.006],
    [-0.35, -0.026],
    [-0.15, -0.028],
  ];
  const foreMesh = new THREE.Mesh(
    extrudeSideProfileX('m1887_forend', foreProfile, 0.044, 0.004, 0.004),
    MAT.walnutOiled
  );
  foreMesh.name = 'WOOD_FOREND';
  barrel.add(
    brlMesh,
    cyl(0.0132, 0.0132, 0.35, MAT.parkerized, 0, -0.004, -0.32, 18), // Tubular magazine
    cyl(0.0145, 0.0145, 0.018, MAT.knurledSteel, 0, -0.004, -0.495, 16), // Mag tube plug
    box(0.036, 0.050, 0.016, MAT.steelDark, 0, 0.012, -0.46), // Barrel-to-tube band
    foreMesh
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.016, 0.008, 0.018, MAT.steelDark, 0, 0.047, 0.02),
    box(0.007, 0.010, 0.010, MAT.brass, 0, 0.048, -0.535) // Classic brass front bead
  );
  group.add(optic);

  // Iconic large oval terminator-style steel finger-lever loop via TubeGeometry
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, -0.042, 0.068);
  const leverLoopGeo = tubeCurveGeo(
    'm1887_lever_loop',
    [
      [0, 0.012, -0.055],
      [0, -0.042, -0.036],
      [0, -0.054, 0.024],
      [0, -0.034, 0.088],
      [0, 0.008, 0.072],
    ],
    0.0052,
    24,
    10
  );
  const leverMesh = new THREE.Mesh(leverLoopGeo, MAT.gunmetal);
  leverMesh.name = 'LEVER_LOOP';
  bolt.add(leverMesh);
  group.add(bolt);

  // Hidden tube magazine reference
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.004, -0.32);
  mag.add(cyl(0.010, 0.010, 0.042, MAT.shellHull, 0, 0, 0.06, 12));
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const woodStock = createClassicWoodStock(0.25, MAT.walnutOiled, MAT.steelDark);
  woodStock.position.set(0, -0.002, 0.085);
  stock.add(woodStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.11, -0.062);
  const leftHand = buildSupportHand(-0.26, -0.026, accent);
  const flash = buildMuzzleFlash(-0.56, 0.028, accent, 0.06);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'm1887');
}

// -----------------------------------------------------------------------------
// 2. M590 — Mossberg 590A1 Heavy-Walled Military Pump Shotgun (muzzle -0.60)
// Parkerized steel receiver, tang safety, perforated steel barrel heat shield,
// bayonet lug, ribbed matte polymer corncob pump, side saddle with 12G shells.
// -----------------------------------------------------------------------------
export function buildM590Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m590';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const m590RecProfile: Array<[number, number]> = [
    [-0.14, 0.044],
    [0.10, 0.044],
    [0.145, 0.020],
    [0.145, -0.026],
    [0.10, -0.036],
    [-0.14, -0.036],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('m590_rec', m590RecProfile, 0.056, 0.0035, 0.0035),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  const topRail = createPicatinnyRail(0.18, 8, MAT.steelDark);
  topRail.position.set(0, 0.048, -0.02);
  body.add(
    recMesh,
    topRail,
    box(0.016, 0.008, 0.022, MAT.knurledSteel, 0, 0.042, 0.115), // Iconic Mossberg top tang safety
    box(0.008, 0.024, 0.088, MAT.stainlessMatch, 0.029, 0.014, -0.02) // Polished bolt face
  );
  addReceiverDetails(body, 0, 0.008, -0.01, 0.058, 0.24);
  const trig = createTriggerAssembly(MAT.polymer, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.024, 0.072);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Heavy-walled 20" mil-spec 590A1 barrel ending cleanly at -0.60
  const m590BrlProfile: Array<[number, number]> = [
    [0.0185, -0.13],
    [0.0172, -0.56],
    [0.0195, -0.575], // Heavy standoff crown
    [0.0195, -0.598],
    [0.0115, -0.600],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m590_heavy_barrel', m590BrlProfile, 22), MAT.parkerized);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.028, 0);
  barrel.add(
    brlMesh,
    cyl(0.0145, 0.0145, 0.42, MAT.gunmetal, 0, -0.006, -0.35, 18), // Full-length 8-shot mag tube
    cyl(0.0165, 0.0165, 0.026, MAT.knurledSteel, 0, -0.006, -0.558, 16), // Knurled takedown cap
    box(0.022, 0.028, 0.036, MAT.steelDark, 0, -0.028, -0.525), // M9 bayonet lug under tube
    cyl(0.0215, 0.0215, 0.26, MAT.steelDark, 0, 0.031, -0.29, 16) // Perforated steel heat shield
  );
  for (let i = 0; i < 6; i++) {
    barrel.add(box(0.044, 0.008, 0.016, MAT.rubber, 0, 0.040, -0.19 - i * 0.040));
  }
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.028, 0.016, 0.028, MAT.steelDark, 0, 0.056, 0.04), // Protective ghost-ring ears
    box(0.016, 0.018, 0.022, MAT.steelDark, 0, 0.050, -0.565) // Winged front ramp
  );
  group.add(optic);

  // Ribbed corncob pump forend + twin steel action bars
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, -0.006, -0.31);
  bolt.add(
    cyl(0.026, 0.024, 0.175, MAT.polymer, 0, 0, 0, 18),
    box(0.005, 0.007, 0.18, MAT.brushed, -0.021, 0.010, 0.12),
    box(0.005, 0.007, 0.18, MAT.brushed, 0.021, 0.010, 0.12)
  );
  for (let i = 0; i < 7; i++) {
    bolt.add(cyl(0.0276, 0.0276, 0.007, MAT.rubber, 0, 0, -0.072 + i * 0.024, 16));
  }
  group.add(bolt);

  // 6-shell left-side aluminum tactical carrier with authentic red/brass 12G shells
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(-0.036, 0.006, -0.02);
  mag.add(box(0.012, 0.048, 0.185, MAT.steelDark, 0.004, 0, 0));
  for (let i = 0; i < 6; i++) {
    const sz = -0.075 + i * 0.030;
    const hull = new THREE.Mesh(cylGeoY(0.0102, 0.0102, 0.046, 12), MAT.shellHull);
    hull.position.set(-0.007, -0.002, sz);
    const rim = new THREE.Mesh(cylGeoY(0.0110, 0.0110, 0.013, 12), MAT.brass);
    rim.position.set(-0.007, 0.024, sz);
    mag.add(hull, rim);
  }
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const polyStock = createClassicWoodStock(0.25, MAT.polymer, MAT.rubber);
  polyStock.position.set(0, -0.002, 0.13);
  stock.add(polyStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.11, -0.056);
  const leftHand = buildSupportHand(-0.31, -0.026, accent);
  const flash = buildMuzzleFlash(-0.60, 0.028, accent, 0.06);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'm590');
}

// -----------------------------------------------------------------------------
// 3. MAG-7 — South African Compact Grip-Fed CQB Pump Shotgun (muzzle -0.41)
// Stamped rectangular parkerized receiver, pistol-grip 5-rd box magazine,
// compact squared forend pump, hinged folding steel top-strut stock.
// -----------------------------------------------------------------------------
export function buildMag7Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_mag7';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const mag7RecProfile: Array<[number, number]> = [
    [-0.19, 0.050],
    [0.125, 0.050],
    [0.125, -0.036],
    [0.068, -0.036],
    [0.042, -0.052],
    [-0.032, -0.052],
    [-0.062, -0.028],
    [-0.19, -0.028],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('mag7_rec', mag7RecProfile, 0.060, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  const topRail = createPicatinnyRail(0.24, 11, MAT.steelDark);
  topRail.position.set(0, 0.054, -0.03);
  body.add(
    recMesh,
    topRail,
    box(0.064, 0.016, 0.24, MAT.anodizedAluminum, 0, 0.030, -0.03),
    box(0.008, 0.024, 0.064, MAT.stainlessMatch, 0.031, 0.018, -0.03)
  );
  addReceiverDetails(body, 0, 0.014, -0.02, 0.060, 0.26);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.028, 0.024);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const mag7BrlProfile: Array<[number, number]> = [
    [0.019, -0.18],
    [0.018, -0.375],
    [0.021, -0.382], // Short muzzle collar
    [0.021, -0.408],
    [0.012, -0.410],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('mag7_barrel', mag7BrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.024, 0);
  barrel.add(
    brlMesh,
    box(0.048, 0.024, 0.16, MAT.polymer, 0, 0.040, -0.25) // Squared upper barrel shroud
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.024, 0.014, 0.022, MAT.steelDark, 0, 0.062, 0.075),
    box(0.014, 0.018, 0.018, MAT.steelDark, 0, 0.056, -0.36)
  );
  group.add(optic);

  // Chunky rectangular matte-polymer CQB slide forend
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, -0.008, -0.24);
  const pumpProfile: Array<[number, number]> = [
    [-0.075, 0.026],
    [0.075, 0.026],
    [0.065, -0.030],
    [-0.065, -0.030],
  ];
  bolt.add(
    new THREE.Mesh(extrudeSideProfileX('mag7_pump', pumpProfile, 0.064, 0.004, 0.004), MAT.polymer)
  );
  for (let i = 0; i < 5; i++) {
    bolt.add(box(0.068, 0.006, 0.010, MAT.rubber, 0, -0.012, -0.048 + i * 0.024));
  }
  group.add(bolt);

  // Iconic thick 60mm-shell magazine inserted directly inside the pistol grip
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.095, 0.068);
  const magBody = box(0.040, 0.130, 0.064, MAT.steelDark, 0, 0, 0);
  magBody.rotation.x = -0.14;
  const magBase = box(0.046, 0.016, 0.070, MAT.rubber, 0, -0.068, 0.010);
  magBase.rotation.x = -0.14;
  mag.add(magBody, magBase);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  // Thick molded grip housing around the grip-fed magazine + compact folding wire stock
  const gripShell = box(0.052, 0.110, 0.076, MAT.polymer, 0, -0.076, 0.064);
  gripShell.rotation.x = -0.14;
  stock.add(
    gripShell,
    box(0.054, 0.066, 0.024, MAT.steelDark, 0, 0.010, 0.136), // Rear hinge plate
    box(0.010, 0.014, 0.14, MAT.gunmetal, -0.022, 0.024, 0.205),
    box(0.010, 0.014, 0.14, MAT.gunmetal, 0.022, 0.024, 0.205),
    box(0.056, 0.094, 0.020, MAT.rubber, 0, -0.004, 0.278)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.07, -0.076);
  const leftHand = buildSupportHand(-0.24, -0.028, accent);
  const flash = buildMuzzleFlash(-0.41, 0.024, accent, 0.058);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'mag7');
}

// -----------------------------------------------------------------------------
// 4. SPAS-12 — Franchi Dual-Mode Combat Shotgun (muzzle -0.62)
// Iconic rectangular ventilated barrel shroud, top-folding stamped perforated steel
// stock with rear shepherd's hook, ribbed matte black pump, ergonomic grip.
// -----------------------------------------------------------------------------
export function buildSpas12Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_spas12';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const spasRecProfile: Array<[number, number]> = [
    [-0.16, 0.044],
    [0.105, 0.044],
    [0.135, 0.024],
    [0.135, -0.028],
    [0.092, -0.038],
    [-0.16, -0.034],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('spas12_rec', spasRecProfile, 0.060, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  body.add(
    recMesh,
    box(0.064, 0.014, 0.24, MAT.steelDark, 0, 0.028, -0.02),
    box(0.008, 0.024, 0.088, MAT.stainlessMatch, 0.031, 0.016, -0.02), // Bolt ejection port
    box(0.018, 0.010, 0.036, MAT.knurledSteel, 0.038, 0.016, -0.04) // Charging latch
  );
  addReceiverDetails(body, 0, 0.010, -0.02, 0.060, 0.25);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.026, 0.056);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Iconic squared stamped-steel ventilated SPAS-12 heat shroud (ExtrudeGeometry)
  const shroudProfile: Array<[number, number]> = [
    [-0.155, 0.046],
    [-0.495, 0.046],
    [-0.515, 0.026],
    [-0.515, 0.006],
    [-0.155, 0.006],
  ];
  const shroudMesh = new THREE.Mesh(
    extrudeSideProfileX('spas12_shroud', shroudProfile, 0.056, 0.0025, 0.0025),
    MAT.parkerized
  );
  shroudMesh.name = 'HEAT_SHROUD';
  barrel.add(shroudMesh);
  // Signature circular/slotted cooling vents along both sides of the SPAS-12 shroud
  for (let i = 0; i < 8; i++) {
    const vz = -0.185 - i * 0.040;
    const vent = new THREE.Mesh(cylGeoX(0.0068, 0.0068, 0.059, 10), MAT.rubber);
    vent.position.set(0, 0.028, vz);
    barrel.add(vent);
  }
  const spasBrlProfile: Array<[number, number]> = [
    [0.0175, -0.49],
    [0.0175, -0.59],
    [0.0205, -0.598], // Heavy threaded choke
    [0.0205, -0.618],
    [0.0115, -0.620],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('spas12_barrel', spasBrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.028, 0);
  barrel.add(
    brlMesh,
    cyl(0.0145, 0.0145, 0.41, MAT.gunmetal, 0, -0.008, -0.365, 18), // Extended mag tube
    cyl(0.0165, 0.0165, 0.022, MAT.knurledSteel, 0, -0.008, -0.57, 16)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.022, 0.012, 0.024, MAT.steelDark, 0, 0.051, 0.06),
    box(0.012, 0.018, 0.020, MAT.steelDark, 0, 0.050, -0.50)
  );
  group.add(optic);

  // Ribbed matte black polymer SPAS-12 slide forend with mode-selector button
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, -0.010, -0.31);
  bolt.add(
    box(0.054, 0.044, 0.175, MAT.polymer, 0, 0, 0),
    box(0.016, 0.010, 0.024, MAT.brushed, 0, -0.024, 0.04) // Pump/semi mode lock
  );
  for (let i = 0; i < 6; i++) {
    bolt.add(box(0.058, 0.036, 0.008, MAT.rubber, 0, -0.002, -0.068 + i * 0.026));
  }
  group.add(bolt);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.008, -0.34);
  mag.add(cyl(0.0105, 0.0105, 0.046, MAT.shellHull, 0, 0, 0.10, 12));
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.076, 0.105);
  grip.rotation.x = -0.24;
  // Iconic stamped perforated folding metal stock + curved arm hook
  const spasStockProfile: Array<[number, number]> = [
    [0.125, 0.038],
    [0.375, 0.034],
    [0.382, 0.002],
    [0.125, 0.012],
  ];
  const stockArm = new THREE.Mesh(
    extrudeSideProfileX('spas12_fold_stock', spasStockProfile, 0.034, 0.0025, 0.0025),
    MAT.parkerized
  );
  stockArm.name = 'FOLDING_STOCK';
  const hookGeo = tubeCurveGeo(
    'spas12_hook',
    [
      [0, -0.046, 0.378],
      [0, -0.078, 0.348],
      [0, -0.066, 0.295],
    ],
    0.0065,
    16,
    10
  );
  const hookMesh = new THREE.Mesh(hookGeo, MAT.steelDark);
  hookMesh.name = 'STOCK_HOOK';
  stock.add(
    grip,
    stockArm,
    box(0.042, 0.098, 0.022, MAT.steelDark, 0, -0.014, 0.380), // Fold-down buttplate
    box(0.044, 0.088, 0.010, MAT.rubber, 0, -0.014, 0.394),
    hookMesh
  );
  for (let i = 0; i < 4; i++) {
    const hole = new THREE.Mesh(cylGeoX(0.0065, 0.0065, 0.038, 10), MAT.rubber);
    hole.position.set(0, 0.022, 0.175 + i * 0.048);
    stock.add(hole);
  }
  group.add(stock);

  const rightHand = buildTriggerHand(0.105, -0.074);
  const leftHand = buildSupportHand(-0.31, -0.028, accent);
  const flash = buildMuzzleFlash(-0.62, 0.028, accent, 0.062);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'spas12');
}

// -----------------------------------------------------------------------------
// 5. TROGON — Multi-Mode Tactical 12G Drum Shotgun + Underbarrel 40mm Tube (-0.54)
// Matte charcoal CNC upper/lower, compact drum magazine, integrated 40mm tube,
// telescoping carbine stock, clean tactical Factory finish.
// -----------------------------------------------------------------------------
export function buildTrogonRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_trogon';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const trogonRecProfile: Array<[number, number]> = [
    [-0.22, 0.050],
    [0.12, 0.050],
    [0.12, -0.026],
    [0.055, -0.042],
    [-0.17, -0.042],
    [-0.22, -0.024],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('trogon_rec', trogonRecProfile, 0.064, 0.0035, 0.0035),
    MAT.receiver
  );
  recMesh.name = 'RECEIVER';
  const topRail = createPicatinnyRail(0.32, 14, MAT.steelDark);
  topRail.position.set(0, 0.055, -0.04);
  body.add(recMesh, topRail);
  addReceiverDetails(body, 0, 0.014, -0.03, 0.064, 0.28);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.028, 0.046);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Ventilated heavy tactical shroud + upper 12G barrel (-0.54) + lower 40mm launcher barrel
  box(0.060, 0.062, 0.24, MAT.anodizedAluminum, 0, 0.014, -0.32);
  const shroud = box(0.060, 0.062, 0.24, MAT.anodizedAluminum, 0, 0.014, -0.32);
  shroud.name = 'HANDGUARD';
  const trogonBrlProfile: Array<[number, number]> = [
    [0.018, -0.22],
    [0.017, -0.495],
    [0.022, -0.502], // Sawtooth breacher muzzle
    [0.022, -0.538],
    [0.012, -0.540],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('trogon_barrel', trogonBrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.024, 0);
  barrel.add(
    shroud,
    brlMesh,
    cyl(0.0215, 0.0215, 0.25, MAT.parkerized, 0, -0.018, -0.36, 20), // Underbarrel 40mm launcher tube
    cyl(0.023, 0.023, 0.018, MAT.knurledSteel, 0, -0.018, -0.485, 18) // 40mm crown
  );
  for (let i = 0; i < 4; i++) {
    barrel.add(box(0.064, 0.008, 0.032, MAT.rubber, 0, 0.024, -0.24 - i * 0.050));
  }
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.026, 0.014, 0.026, MAT.steelDark, 0, 0.062, 0.05),
    box(0.018, 0.016, 0.020, MAT.steelDark, 0, 0.058, -0.42)
  );
  group.add(optic);

  // Rotary 12-gauge steel & polymer drum magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.088, -0.075);
  const drum = cyl(0.068, 0.068, 0.058, MAT.polymer, 0, 0, 0, 24);
  drum.name = 'DRUM_MAG';
  mag.add(
    drum,
    cyl(0.070, 0.070, 0.012, MAT.steelDark, 0, 0, 0.026, 22),
    cyl(0.070, 0.070, 0.012, MAT.steelDark, 0, 0, -0.026, 22),
    cyl(0.026, 0.026, 0.064, MAT.knurledSteel, 0, 0, 0, 16) // Winding key hub
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.038, 0.028, -0.05);
  bolt.add(box(0.020, 0.012, 0.038, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.084, 0.095);
  grip.rotation.x = -0.22;
  const stdStock = createStandardStock(0.24, MAT.polymer);
  stdStock.position.set(0, 0.008, 0.115);
  stock.add(grip, stdStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.095, -0.076);
  const leftHand = buildSupportHand(-0.30, -0.032, accent);
  const flash = buildMuzzleFlash(-0.54, 0.024, accent, 0.062);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'trogon');
}

// -----------------------------------------------------------------------------
// 6. HAWK — Bullpup Tactical 12-Gauge Combat Shotgun (muzzle -0.47)
// Sculpted OD-green & charcoal bullpup chassis, top carry rail, forward pump,
// rear detachable steel box magazine, rubber recoil buttpad.
// -----------------------------------------------------------------------------
export function buildHawkRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_hawk';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const hawkBodyProfile: Array<[number, number]> = [
    [-0.24, 0.048],
    [0.245, 0.048],
    [0.255, -0.066],
    [0.145, -0.066],
    [0.115, -0.038],
    [-0.19, -0.034],
    [-0.24, -0.012],
  ];
  const chassisMesh = new THREE.Mesh(
    extrudeSideProfileX('hawk_bullpup_body', hawkBodyProfile, 0.060, 0.004, 0.004),
    MAT.odGreenPolymer
  );
  chassisMesh.name = 'CHASSIS';
  const topRail = createPicatinnyRail(0.36, 16, MAT.steelDark);
  topRail.position.set(0, 0.054, -0.03);
  body.add(
    chassisMesh,
    topRail,
    box(0.064, 0.022, 0.28, MAT.parkerized, 0, 0.032, -0.04),
    box(0.008, 0.022, 0.072, MAT.stainlessMatch, 0.031, 0.018, 0.13) // Rear bullpup ejection port
  );
  const trig = createTriggerAssembly(MAT.polymer, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.026, -0.048);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const hawkBrlProfile: Array<[number, number]> = [
    [0.0185, -0.23],
    [0.0175, -0.435],
    [0.0210, -0.442],
    [0.0210, -0.468],
    [0.012, -0.470],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('hawk_barrel', hawkBrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.028, 0);
  barrel.add(
    brlMesh,
    cyl(0.0145, 0.0145, 0.20, MAT.gunmetal, 0, -0.006, -0.33, 18),
    box(0.034, 0.048, 0.018, MAT.steelDark, 0, 0.010, -0.40)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.024, 0.014, 0.026, MAT.steelDark, 0, 0.062, 0.09),
    box(0.016, 0.018, 0.020, MAT.steelDark, 0, 0.060, -0.22)
  );
  group.add(optic);

  // Forward polymer bullpup pump forend
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, -0.010, -0.27);
  bolt.add(cyl(0.026, 0.025, 0.145, MAT.polymer, 0, 0, 0, 18));
  for (let i = 0; i < 5; i++) {
    bolt.add(cyl(0.0274, 0.0274, 0.007, MAT.rubber, 0, 0, -0.052 + i * 0.026, 16));
  }
  group.add(bolt);

  // Rear bullpup 12-gauge steel box magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.092, 0.145);
  mag.add(
    box(0.036, 0.115, 0.072, MAT.parkerized, 0, 0, 0),
    box(0.040, 0.016, 0.076, MAT.rubber, 0, -0.060, 0)
  );
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.115, MAT.polymer);
  grip.position.set(0, -0.082, 0.0);
  grip.rotation.x = -0.22;
  stock.add(
    grip,
    box(0.056, 0.022, 0.11, MAT.rubber, 0, 0.052, 0.19),
    box(0.064, 0.118, 0.026, MAT.rubber, 0, -0.008, 0.264)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.0, -0.074);
  const leftHand = buildSupportHand(-0.27, -0.028, accent);
  const flash = buildMuzzleFlash(-0.47, 0.028, accent, 0.06);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'hawk');
}

// -----------------------------------------------------------------------------
// 7. KAR98K — Mauser Karabiner 98k 7.92x57mm Bolt-Action Rifle (muzzle -0.72)
// Full-length oiled European walnut rifle stock, blued steel Mauser 98 receiver,
// swept turned-down bolt handle with spherical knob, steel barrel bands,
// cleaning rod, and matte blued optical sniper scope (ZERO gold/toy paint!).
// -----------------------------------------------------------------------------
export function buildKar98kRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_kar98k';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  // Full-length sculpted oiled walnut Mauser 98 stock & forend chassis
  const karBodyWoodProfile: Array<[number, number]> = [
    [-0.36, 0.024],
    [-0.14, 0.028],
    [0.08, 0.026],
    [0.14, 0.006],
    [0.14, -0.028],
    [0.04, -0.036],
    [-0.16, -0.032],
    [-0.36, -0.018],
  ];
  const woodBody = new THREE.Mesh(
    extrudeSideProfileX('kar98k_wood_body', karBodyWoodProfile, 0.048, 0.0045, 0.0045),
    MAT.walnutOiled
  );
  woodBody.name = 'WOOD_CHASSIS';
  body.add(
    woodBody,
    cyl(0.0205, 0.0205, 0.24, MAT.bluedSteel, 0, 0.028, -0.02, 20), // Cylindrical Mauser 98 action
    box(0.036, 0.016, 0.22, MAT.bluedSteel, 0, 0.036, -0.02), // Receiver bridge & ring
    box(0.022, 0.010, 0.086, MAT.stainlessMatch, 0.014, 0.036, -0.02), // Open stripper-clip slot
    box(0.032, 0.010, 0.14, MAT.steelDark, 0, -0.036, -0.03) // Internal magazine floorplate
  );
  const trig = createTriggerAssembly(MAT.bluedSteel, MAT.stainlessMatch, 0.96, 0.96);
  trig.position.set(0, -0.026, 0.068);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Stepped tapered 24" Mauser barrel ending cleanly at -0.72
  const karBrlProfile: Array<[number, number]> = [
    [0.0155, -0.14],
    [0.0135, -0.26],
    [0.0120, -0.45],
    [0.0108, -0.716],
    [0.006, -0.720],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('kar98k_barrel', karBrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.028, 0);
  // Upper walnut handguard cover + iconic H-band & rear barrel band + bayonet lug + cleaning rod
  const hgUpperProfile: Array<[number, number]> = [
    [-0.145, 0.044],
    [-0.44, 0.039],
    [-0.44, 0.020],
    [-0.145, 0.022],
  ];
  const hgUpper = new THREE.Mesh(
    extrudeSideProfileX('kar98k_upper_hg', hgUpperProfile, 0.042, 0.004, 0.004),
    MAT.walnutOiled
  );
  hgUpper.name = 'WOOD_HANDGUARD';
  barrel.add(
    brlMesh,
    hgUpper,
    box(0.046, 0.046, 0.024, MAT.parkerized, 0, 0.012, -0.35), // Rear steel barrel band
    box(0.044, 0.044, 0.038, MAT.parkerized, 0, 0.014, -0.52), // Front H-band + bayonet lug
    box(0.016, 0.018, 0.048, MAT.steelDark, 0, -0.010, -0.56), // Bayonet lug
    cyl(0.0034, 0.0034, 0.24, MAT.steelDark, 0, -0.002, -0.59, 10), // Under-barrel cleaning rod
    box(0.018, 0.014, 0.056, MAT.bluedSteel, 0, 0.045, -0.22), // Tangent iron rear sight base
    box(0.012, 0.018, 0.022, MAT.bluedSteel, 0, 0.044, -0.68) // Hooded front sight base
  );
  group.add(barrel);

  // Authentic matte blued Zeiss ZF39-style precision sniper scope seated cleanly on receiver
  const optic = createScopeSight(MAT.bluedSteel);
  optic.scale.set(0.92, 0.92, 0.96);
  optic.position.set(0, 0.046, -0.015);
  group.add(optic);

  // Swept turned-down Mauser 98 steel bolt handle with round bolt ball
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.020, 0.028, 0.055);
  const stem = box(0.022, 0.009, 0.011, MAT.stainlessMatch, 0.012, -0.008, 0.010);
  stem.rotation.z = -0.55;
  const ball = new THREE.Mesh(sphereGeo(0.0115, 14, 12), MAT.stainlessMatch);
  ball.name = 'BOLT_KNOB';
  ball.position.set(0.026, -0.019, 0.012);
  bolt.add(
    cyl(0.0095, 0.0095, 0.11, MAT.stainlessMatch, -0.018, 0, -0.02, 16),
    stem,
    ball
  );
  group.add(bolt);

  // Internal 5-round 7.92mm brass clip reference
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.028, -0.03);
  mag.add(box(0.026, 0.034, 0.072, MAT.steelDark, 0, 0, 0));
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const woodButt = createClassicWoodStock(0.28, MAT.walnutOiled, MAT.steelDark);
  woodButt.position.set(0, -0.004, 0.125);
  // Signature Mauser 98 steel takedown disc inlaid in buttstock flank
  const takedownDisc = new THREE.Mesh(cylGeoX(0.011, 0.011, 0.050, 14), MAT.parkerized);
  takedownDisc.position.set(0, -0.032, 0.29);
  stock.add(woodButt, takedownDisc);
  group.add(stock);

  const rightHand = buildTriggerHand(0.12, -0.054);
  const leftHand = buildSupportHand(-0.28, -0.020, accent);
  const flash = buildMuzzleFlash(-0.72, 0.028, accent, 0.062);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'kar98k');
}

// -----------------------------------------------------------------------------
// 8. M24 — Remington M24 SWS 7.62mm Military Sniper System (muzzle -0.74)
// Sculpted matte black/OD H-S Precision composite stock, Remington 700 cylindrical
// action, heavy free-floating match barrel, Harris bipod, Leupold-style scope.
// -----------------------------------------------------------------------------
export function buildM24Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m24';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  // Contoured H-S Precision Kevlar/graphite composite rifle stock & forend
  const m24StockBodyProfile: Array<[number, number]> = [
    [-0.36, 0.022],
    [-0.14, 0.028],
    [0.09, 0.026],
    [0.14, 0.006],
    [0.14, -0.034],
    [0.04, -0.044],
    [-0.14, -0.038],
    [-0.36, -0.022],
  ];
  const chassisMesh = new THREE.Mesh(
    extrudeSideProfileX('m24_hs_chassis', m24StockBodyProfile, 0.052, 0.0045, 0.0045),
    MAT.polymer
  );
  chassisMesh.name = 'COMPOSITE_CHASSIS';
  const topRail = createPicatinnyRail(0.22, 10, MAT.steelDark);
  topRail.position.set(0, 0.050, -0.02);
  body.add(
    chassisMesh,
    cyl(0.020, 0.020, 0.24, MAT.parkerized, 0, 0.028, -0.02, 20), // Remington 700 long action
    topRail
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.030, 0.068);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Heavy 24" free-floating stainless/parkerized match bull barrel ending at -0.74
  const m24BrlProfile: Array<[number, number]> = [
    [0.0175, -0.14],
    [0.0155, -0.35],
    [0.0142, -0.68],
    [0.0155, -0.69], // Recessed target crown + suppressor thread protector
    [0.0155, -0.736],
    [0.007, -0.740],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m24_match_barrel', m24BrlProfile, 24), MAT.parkerized);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.028, 0);
  barrel.add(brlMesh);
  // Folded Harris-style steel bipod under forend tip
  barrel.add(
    box(0.036, 0.018, 0.034, MAT.steelDark, 0, -0.032, -0.33),
    cyl(0.0062, 0.0062, 0.20, MAT.steelDark, -0.022, -0.038, -0.23, 12),
    cyl(0.0062, 0.0062, 0.20, MAT.steelDark, 0.022, -0.038, -0.23, 12),
    cyl(0.0085, 0.0085, 0.016, MAT.rubber, -0.022, -0.038, -0.13, 12),
    cyl(0.0085, 0.0085, 0.016, MAT.rubber, 0.022, -0.038, -0.13, 12)
  );
  group.add(barrel);

  const optic = createScopeSight(MAT.steelDark);
  optic.scale.set(1.06, 1.06, 1.12);
  optic.position.set(0, 0.052, -0.025);
  group.add(optic);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.022, 0.028, 0.055);
  const arm = box(0.024, 0.009, 0.011, MAT.stainlessMatch, 0.012, -0.006, 0.010);
  arm.rotation.z = -0.40;
  const knob = new THREE.Mesh(sphereGeo(0.012, 14, 12), MAT.knurledSteel);
  knob.name = 'BOLT_KNOB';
  knob.position.set(0.026, -0.014, 0.012);
  bolt.add(cyl(0.0095, 0.0095, 0.10, MAT.stainlessMatch, -0.018, 0, -0.02, 16), arm, knob);
  group.add(bolt);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.054, -0.03);
  mag.add(
    box(0.030, 0.060, 0.072, MAT.steelDark, 0, 0, 0),
    box(0.034, 0.012, 0.076, MAT.rubber, 0, -0.032, 0)
  );
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  // Adjustable length-of-pull M24 buttstock with knurled LOP knob & cheek pad
  const buttStock = createClassicWoodStock(0.28, MAT.polymer, MAT.rubber);
  buttStock.position.set(0, -0.004, 0.13);
  stock.add(
    buttStock,
    box(0.052, 0.022, 0.14, MAT.rubber, 0, 0.032, 0.28), // Cheek pad
    cyl(0.012, 0.012, 0.018, MAT.knurledSteel, 0, -0.026, 0.375, 16) // LOP adjustment wheel
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.115, -0.056);
  const leftHand = buildSupportHand(-0.27, -0.024, accent);
  const flash = buildMuzzleFlash(-0.74, 0.028, accent, 0.064);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'm24');
}

// -----------------------------------------------------------------------------
// 9. M82B — Barrett M82A1 .50 BMG Anti-Materiel Rifle (muzzle -0.86)
// Heavy stamped & welded parkerized steel upper/lower receiver, folding carry
// handle, fluted .50 BMG match barrel, iconic dual-baffle arrowhead muzzle brake,
// 10-round .50 BMG steel box mag, folding heavy bipod (ZERO crimson/gold!).
// -----------------------------------------------------------------------------
export function buildM82bRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m82b';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  // Iconic massive rectangular-trapezoid Barrett M82A1 upper & lower receiver
  const m82RecProfile: Array<[number, number]> = [
    [-0.36, 0.052],
    [0.29, 0.052],
    [0.31, -0.044],
    [0.14, -0.044],
    [0.10, -0.032],
    [-0.33, -0.032],
    [-0.36, -0.012],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('m82b_barrett_rec', m82RecProfile, 0.070, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  const fullTopRail = createPicatinnyRail(0.56, 22, MAT.steelDark);
  fullTopRail.position.set(0, 0.056, -0.05);
  body.add(
    recMesh,
    fullTopRail,
    box(0.074, 0.020, 0.52, MAT.gunmetal, 0, 0.026, -0.03), // Side reinforcement channels
    box(0.008, 0.028, 0.135, MAT.stainlessMatch, 0.036, 0.018, -0.04) // Massive .50 BMG ejection port
  );
  // Signature rectangular cooling vent slots on Barrett forward shroud
  for (let i = 0; i < 4; i++) {
    body.add(box(0.074, 0.016, 0.028, MAT.rubber, 0, 0.018, -0.18 - i * 0.044));
  }
  // Folded side carry handle
  body.add(
    box(0.012, 0.012, 0.12, MAT.polymer, -0.046, 0.034, -0.17),
    box(0.018, 0.008, 0.010, MAT.steelDark, -0.038, 0.034, -0.115),
    box(0.018, 0.008, 0.010, MAT.steelDark, -0.038, 0.034, -0.225)
  );
  addReceiverDetails(body, 0, 0.010, -0.01, 0.070, 0.42);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.05, 1.05);
  trig.position.set(0, -0.026, 0.052);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Heavy fluted 29" .50 BMG barrel via LatheGeometry
  const m82BrlProfile: Array<[number, number]> = [
    [0.022, -0.35],
    [0.020, -0.52],
    [0.018, -0.76],
    [0.020, -0.77],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m82b_50bmg_barrel', m82BrlProfile, 24), MAT.bluedSteel);
  brlMesh.name = 'FLUTED_BARREL';
  brlMesh.position.set(0, 0.018, 0);
  barrel.add(brlMesh);
  // Deep longitudinal .50 BMG fluting channels
  for (let f = 0; f < 6; f++) {
    const ang = (f * Math.PI) / 3;
    barrel.add(
      box(
        0.0036,
        0.0036,
        0.34,
        MAT.gunmetal,
        Math.cos(ang) * 0.0186,
        0.018 + Math.sin(ang) * 0.0186,
        -0.56
      )
    );
  }
  // Iconic Barrett dual-chamber arrowhead tank muzzle brake (tip at -0.86)
  const brakeProfile: Array<[number, number]> = [
    [-0.765, 0.044],
    [-0.858, 0.034],
    [-0.858, -0.002],
    [-0.765, -0.012],
  ];
  const brakeCore = new THREE.Mesh(
    extrudeSideProfileX('m82b_arrowhead_brake', brakeProfile, 0.088, 0.003, 0.003),
    MAT.parkerized
  );
  brakeCore.name = 'ARROWHEAD_BRAKE';
  brakeCore.position.set(0, 0.002, 0);
  barrel.add(
    brakeCore,
    // Dual recessed side blast ports
    box(0.092, 0.024, 0.022, MAT.rubber, 0, 0.018, -0.795),
    box(0.092, 0.022, 0.022, MAT.rubber, 0, 0.018, -0.832),
    // Heavy steel folding bipod legs under front receiver
    box(0.048, 0.024, 0.040, MAT.steelDark, 0, -0.044, -0.33),
    cyl(0.0085, 0.0085, 0.25, MAT.parkerized, -0.030, -0.052, -0.21, 12),
    cyl(0.0085, 0.0085, 0.25, MAT.parkerized, 0.030, -0.052, -0.21, 12)
  );
  group.add(barrel);

  const optic = createScopeSight(MAT.steelDark);
  optic.scale.set(1.18, 1.18, 1.24);
  optic.position.set(0, 0.056, -0.06);
  group.add(optic);

  // Massive 10-round .50 BMG slanted steel box magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.092, -0.068);
  const magBody = box(0.042, 0.135, 0.138, MAT.parkerized, 0, 0, 0);
  magBody.rotation.x = 0.06;
  mag.add(
    magBody,
    box(0.046, 0.016, 0.144, MAT.steelDark, 0, -0.068, -0.004),
    box(0.044, 0.012, 0.115, MAT.gunmetal, 0, 0.015, 0) // Stamped rib
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.044, 0.022, -0.03);
  bolt.add(box(0.026, 0.014, 0.038, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.120, MAT.polymer);
  grip.position.set(0, -0.082, 0.098);
  grip.rotation.x = -0.22;
  stock.add(
    grip,
    box(0.066, 0.022, 0.15, MAT.rubber, 0, 0.056, 0.21), // Cheek rest on rear receiver
    box(0.074, 0.116, 0.030, MAT.rubber, 0, 0.002, 0.322), // Heavy Sorbothane recoil buttpad
    cyl(0.010, 0.010, 0.056, MAT.knurledSteel, 0, -0.068, 0.27, 12) // Rear folding monopod
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.098, -0.076);
  const leftHand = buildSupportHand(-0.26, -0.038, accent);
  const flash = buildMuzzleFlash(-0.86, 0.018, accent, 0.075);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'm82b');
}

// -----------------------------------------------------------------------------
// 10. VSK-94 — Russian 9x39mm Integrally Suppressed Designated Sniper (muzzle -0.64)
// Stamped steel 9A-91 receiver, turned cylindrical integral suppressor,
// polymer skeleton thumbhole stock, 20-rd straight steel mag, side-mounted PSO scope.
// -----------------------------------------------------------------------------
export function buildVsk94Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_vsk94';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const vskRecProfile: Array<[number, number]> = [
    [-0.175, 0.044],
    [0.125, 0.044],
    [0.125, -0.022],
    [0.055, -0.032],
    [-0.175, -0.032],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('vsk94_rec', vskRecProfile, 0.048, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  body.add(
    recMesh,
    box(0.052, 0.034, 0.145, MAT.polymer, 0, -0.004, -0.175), // Ribbed polymer handguard
    box(0.012, 0.018, 0.088, MAT.steelDark, -0.027, 0.012, 0.02) // Russian side optics rail
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.94, 0.94);
  trig.position.set(0, -0.024, 0.045);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Turned cylindrical integral 9x39mm suppressor ending at -0.64
  const vskSuppProfile: Array<[number, number]> = [
    [0.021, -0.24],
    [0.023, -0.252],
    [0.023, -0.266],
    [0.0215, -0.270],
    [0.0215, -0.625],
    [0.0195, -0.638],
    [0.008, -0.640],
  ];
  const suppMesh = new THREE.Mesh(latheGeoZ('vsk94_supp', vskSuppProfile, 24), MAT.bluedSteel);
  suppMesh.name = 'INTEGRAL_SUPPRESSOR';
  suppMesh.position.set(0, 0.018, 0);
  barrel.add(
    suppMesh,
    cyl(0.023, 0.023, 0.016, MAT.knurledSteel, 0, 0.018, -0.295, 20),
    box(0.016, 0.014, 0.028, MAT.steelDark, 0, 0.044, -0.26),
    box(0.012, 0.022, 0.018, MAT.steelDark, 0, 0.044, -0.60)
  );
  group.add(barrel);

  const optic = createScopeSight(MAT.gunmetal);
  optic.scale.set(0.86, 0.86, 0.86);
  optic.position.set(0, 0.046, 0.0);
  optic.add(box(0.014, 0.048, 0.078, MAT.parkerized, -0.026, -0.010, 0.01));
  group.add(optic);

  // Straight 20-round 9x39mm stamped steel magazine
  const mag = createCurvedMag(0.032, 0.148, 0.056, 0.03, MAT.parkerized);
  mag.position.set(0, -0.028, -0.062);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.028, 0.028, -0.01);
  bolt.add(box(0.022, 0.012, 0.038, MAT.stainlessMatch, 0, 0, 0));
  group.add(bolt);

  // Sculpted matte-black polymer skeletonized thumbhole stock
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const topStrut: Array<[number, number]> = [
    [0.12, 0.026],
    [0.355, 0.020],
    [0.355, -0.004],
    [0.12, -0.004],
  ];
  const botStrut: Array<[number, number]> = [
    [0.095, -0.080],
    [0.355, -0.078],
    [0.355, -0.102],
    [0.105, -0.108],
  ];
  const rearStrut: Array<[number, number]> = [
    [0.315, 0.020],
    [0.358, 0.020],
    [0.360, -0.102],
    [0.315, -0.100],
  ];
  const grip = createErgonomicPistolGrip(0.105, MAT.polymer);
  grip.position.set(0, -0.072, 0.105);
  grip.rotation.x = -0.22;
  stock.add(
    new THREE.Mesh(extrudeSideProfileX('vsk_stock_top', topStrut, 0.036, 0.003, 0.003), MAT.polymer),
    new THREE.Mesh(extrudeSideProfileX('vsk_stock_bot', botStrut, 0.036, 0.003, 0.003), MAT.polymer),
    new THREE.Mesh(extrudeSideProfileX('vsk_stock_rear', rearStrut, 0.040, 0.003, 0.003), MAT.polymer),
    box(0.044, 0.126, 0.020, MAT.rubber, 0, -0.040, 0.368),
    grip
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.105, -0.074);
  const leftHand = buildSupportHand(-0.18, -0.024, accent);
  const flash = buildMuzzleFlash(-0.64, 0.018, accent, 0.055);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'vsk94');
}

// -----------------------------------------------------------------------------
// 11. TREATMENT_SNIPER — Field Medical Dart Precision Rifle (muzzle -0.68)
// Clean sterile matte-white polymer chassis, brushed stainless steel twin rails,
// precision pneumatic barrel, optical scope, pressurized sterile ampoule mag
// (ZERO garish gold or glowing neon bars on Factory finish).
// -----------------------------------------------------------------------------
export function buildTreatmentSniperRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_treatment_sniper';
  const accent = 0x4ade80;

  const body = new THREE.Group();
  body.name = 'BODY';
  const medRecProfile: Array<[number, number]> = [
    [-0.21, 0.050],
    [0.13, 0.050],
    [0.13, -0.028],
    [0.06, -0.040],
    [-0.17, -0.040],
    [-0.21, -0.020],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('med_sniper_rec', medRecProfile, 0.060, 0.004, 0.004),
    MAT.arcticAlloy
  );
  recMesh.name = 'MEDICAL_CHASSIS';
  const topRail = createPicatinnyRail(0.32, 14, MAT.steelDark);
  topRail.position.set(0, 0.054, -0.04);
  body.add(
    recMesh,
    topRail,
    box(0.064, 0.018, 0.28, MAT.anodizedAluminum, 0, 0.016, -0.04),
    box(0.066, 0.008, 0.048, MAT.odGreenPolymer, 0, 0.026, -0.02) // Subtle medical ID band
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.stainlessMatch, 1.0, 1.0);
  trig.position.set(0, -0.028, 0.048);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Twin industrial stabilizer rails + turned stainless pneumatic dart barrel (-0.68)
  const medBrlProfile: Array<[number, number]> = [
    [0.013, -0.20],
    [0.012, -0.63],
    [0.016, -0.64], // Pneumatic diffuser collar
    [0.016, -0.676],
    [0.008, -0.680],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('med_sniper_barrel', medBrlProfile, 22), MAT.stainlessMatch);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.017, 0);
  barrel.add(
    brlMesh,
    box(0.044, 0.016, 0.42, MAT.arcticAlloy, 0, 0.038, -0.40),
    box(0.044, 0.016, 0.42, MAT.gunmetal, 0, -0.004, -0.40)
  );
  for (let i = 0; i < 4; i++) {
    barrel.add(box(0.052, 0.052, 0.016, MAT.steelDark, 0, 0.017, -0.25 - i * 0.10));
  }
  const brake = createMuzzleBrake(MAT.steelDark);
  brake.scale.set(0.92, 0.92, 0.85);
  brake.position.set(0, 0.017, -0.655);
  barrel.add(brake);
  group.add(barrel);

  const optic = createScopeSight(MAT.arcticAlloy);
  optic.scale.set(1.0, 1.0, 1.04);
  optic.position.set(0, 0.056, -0.03);
  group.add(optic);

  // Pressurized medical dart cassette magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.072, -0.078);
  mag.add(
    box(0.040, 0.105, 0.084, MAT.arcticAlloy, 0, 0, 0),
    cyl(0.013, 0.013, 0.088, MAT.glassBlue, -0.012, 0, 0, 14),
    cyl(0.013, 0.013, 0.088, MAT.glassBlue, 0.012, 0, 0, 14),
    box(0.044, 0.016, 0.088, MAT.steelDark, 0, -0.054, 0)
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.034, 0.026, -0.02);
  bolt.add(box(0.024, 0.014, 0.052, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.116, MAT.polymer);
  grip.position.set(0, -0.078, 0.085);
  grip.rotation.x = -0.20;
  const medStock = createStandardStock(0.24, MAT.arcticAlloy);
  medStock.position.set(0, 0.008, 0.12);
  stock.add(grip, medStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.085, -0.072);
  const leftHand = buildSupportHand(-0.28, -0.024, accent);
  const flash = buildMuzzleFlash(-0.68, 0.017, accent, 0.062);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'treatment_sniper');
}
