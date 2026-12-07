import * as THREE from 'three';
import {
  PALETTE as MAT,
  finalizeRig,
  addBox,
  addCyl,
  createPicatinnyRail,
  createStandardStock,
  createFoldedStock,
  createReflexSight,
  createScopeSight,
  createMuzzleBrake,
  createCurvedMag,
  createErgonomicPistolGrip,
  createPistolFrame,
  createPistolSlide,
  createTriggerAssembly,
  createHandRig,
  createMuzzleOrigin,
  addReceiverDetails,
  extrudeSideProfileX,
  latheGeoZ,
  cylGeoX,
} from '../weaponParts';

// ============================================================================
// SHOTGUNS, SNIPERS & PISTOLS — BESPOKE CAD-GRADE INDIVIDUAL WEAPON MODELS
// Clean, realistic manufactured Factory finishes (zero toy gold/cobalt/neon)
// ============================================================================

/**
 * Benelli M4 / M1014 — Semi-Auto 12-Gauge Combat Shotgun
 * Matte parkerized steel receiver, stepped 18.5" blued barrel + full-length 7-rd magazine tube,
 * twin ARGO gas-piston collars, ribbed black polymer forend, ergonomic pistol grip + collapsible stock,
 * side saddle with matte crimson/brass 12G shells, ghost-ring iron sights, curved trigger assembly.
 */
export function buildM1014() {
  const group = new THREE.Group();
  group.name = 'WEAPON_M1014';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Contoured Benelli M4 anodized/parkerized receiver profile
  const recProfile: Array<[number, number]> = [
    [-0.125, 0.056],
    [0.115, 0.056],
    [0.125, 0.036],
    [0.125, -0.012],
    [-0.125, -0.012],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('m1014_receiver', recProfile, 0.050, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  body.add(recMesh);
  const topRail = createPicatinnyRail(0.18, 9, MAT.steelDark);
  topRail.position.set(0, 0.059, -0.01);
  body.add(topRail);

  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.016, 0.058);
  body.add(trig);

  const grip = createErgonomicPistolGrip(0.112, MAT.polymer);
  grip.position.set(0, -0.072, 0.112);
  grip.rotation.x = -0.25;
  body.add(grip);

  // Sculpted ribbed matte polymer M1014 split forend
  const forendProfile: Array<[number, number]> = [
    [-0.125, 0.026],
    [-0.345, 0.024],
    [-0.345, -0.018],
    [-0.125, -0.020],
  ];
  const forendMesh = new THREE.Mesh(
    extrudeSideProfileX('m1014_forend', forendProfile, 0.052, 0.004, 0.004),
    MAT.polymer
  );
  forendMesh.name = 'POLYMER_FOREND';
  body.add(forendMesh);
  for (let i = 0; i < 6; i++) {
    addBox(body, 0.055, 0.026, 0.010, MAT.rubber, 0, 0.004, -0.155 - i * 0.030, `ForendGroove_${i}`);
  }

  // 5-shell tactical side saddle with realistic matte crimson hulls and brass bases (NOT glowing neon!)
  addBox(body, 0.008, 0.036, 0.145, MAT.steelDark, -0.028, 0.020, -0.004, 'SideSaddlePlate');
  for (let i = 0; i < 5; i++) {
    addCyl(body, 0.0082, 0.0082, 0.048, MAT.shellHull, -0.033, 0.022, -0.060 + i * 0.028, `ShellHull_${i}`, false);
    addCyl(body, 0.0086, 0.0086, 0.013, MAT.brass, -0.033, -0.004, -0.060 + i * 0.028, `ShellBrass_${i}`, false);
  }
  addReceiverDetails(body, 0, 0.02, 0, 0.05, 0.22);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Stepped 18.5" cold-hammer-forged 12G shotgun barrel + choke crown via LatheGeometry
  const sgBarrelProfile: Array<[number, number]> = [
    [0.0148, -0.12],
    [0.0142, -0.34],
    [0.0134, -0.57],
    [0.0148, -0.585], // Knurled breacher choke ring
    [0.0148, -0.602],
    [0.0098, -0.604],
  ];
  const barrelMesh = new THREE.Mesh(latheGeoZ('m1014_chf_barrel', sgBarrelProfile, 22), MAT.bluedSteel);
  barrelMesh.name = 'BARREL';
  barrelMesh.position.set(0, 0.035, 0);
  barrel.add(barrelMesh);
  addCyl(barrel, 0.0128, 0.0128, 0.45, MAT.parkerized, 0, 0.002, -0.345, 'MagTube', true);
  addCyl(barrel, 0.0138, 0.0138, 0.024, MAT.knurledSteel, 0, 0.002, -0.578, 'MagTubeCap', true);
  addBox(barrel, 0.030, 0.052, 0.022, MAT.steelDark, 0, 0.018, -0.515, 'BarrelClamp');
  // Winged steel ghost-ring front sight post (clean matte steel + crisp white/brushed blade)
  addBox(barrel, 0.024, 0.026, 0.026, MAT.steelDark, 0, 0.056, -0.568, 'FrontSightEars');
  addBox(barrel, 0.004, 0.016, 0.008, MAT.brushed, 0, 0.060, -0.568, 'FrontPost');
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.030, 0.020, 0.032, MAT.steelDark, 0, 0.070, 0.07, 'GhostRingBase');
  addCyl(optic, 0.0095, 0.0095, 0.008, MAT.parkerized, 0, 0.083, 0.07, 'GhostRing', true);
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addBox(mag, 0.026, 0.006, 0.058, MAT.stainlessMatch, 0, -0.012, -0.02, 'ShellCarrier');
  addCyl(mag, 0.0105, 0.0105, 0.052, MAT.shellHull, 0, -0.005, -0.02, 'ShotShell', true);
  addCyl(mag, 0.0110, 0.0110, 0.014, MAT.brass, 0, -0.005, 0.004, 'ShellBrass', true);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.051, 0.020, 0.072, MAT.stainlessMatch, 0.002, 0.032, -0.02, 'BoltCarrier');
  const boltHandle = new THREE.Mesh(cylGeoX(0.0052, 0.0052, 0.026, 12), MAT.knurledSteel);
  boltHandle.name = 'BoltHandle';
  boltHandle.position.set(0.032, 0.032, -0.04);
  bolt.add(boltHandle);
  group.add(bolt);

  // Collapsible matte black polymer tactical stock
  const stock = createFoldedStock(0.24, MAT.polymer);
  stock.position.set(0, 0.01, 0.125);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.08, 0.11),
    new THREE.Vector3(0, -0.01, -0.23)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.035, -0.61));

  return finalizeRig(group, 'm1014');
}

/**
 * Accuracy International AWM (.338 Lapua Magnum) — Bolt-Action Precision Sniper Rifle
 * Authentic British OD-Green matte polymer thumbhole chassis (ExtrudeGeometry),
 * forged matte black receiver + fluted match barrel (LatheGeometry) + dual-baffle brake,
 * dark matte anodized variable scope with knurled turrets, folding bipod, curved trigger assembly.
 * Zero gold toy finish on Factory!
 */
export function buildAWM() {
  const group = new THREE.Group();
  group.name = 'WEAPON_AWM';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Sculpted British AI Arctic Warfare OD-green polymer forend & thumbhole buttstock
  const awmForendProfile: Array<[number, number]> = [
    [-0.36, 0.022],
    [0.145, 0.026],
    [0.145, -0.034],
    [-0.34, -0.032],
    [-0.36, -0.016],
  ];
  const forendMesh = new THREE.Mesh(
    extrudeSideProfileX('awm_od_forend', awmForendProfile, 0.048, 0.0036, 0.0036),
    MAT.odGreenPolymer
  );
  forendMesh.name = 'AWM_CHASSIS_FOREND';
  const awmStockUpper: Array<[number, number]> = [
    [0.140, 0.026],
    [0.420, 0.024],
    [0.420, -0.008],
    [0.140, -0.004],
  ];
  const awmStockLower: Array<[number, number]> = [
    [0.145, -0.072],
    [0.420, -0.068],
    [0.420, -0.092],
    [0.155, -0.098],
  ];
  const awmStockRear: Array<[number, number]> = [
    [0.355, 0.024],
    [0.424, 0.024],
    [0.424, -0.092],
    [0.355, -0.088],
  ];
  body.add(
    forendMesh,
    new THREE.Mesh(extrudeSideProfileX('awm_stock_top', awmStockUpper, 0.046, 0.0035, 0.0035), MAT.odGreenPolymer),
    new THREE.Mesh(extrudeSideProfileX('awm_stock_bot', awmStockLower, 0.044, 0.0032, 0.0032), MAT.odGreenPolymer),
    new THREE.Mesh(extrudeSideProfileX('awm_stock_rear', awmStockRear, 0.046, 0.0035, 0.0035), MAT.odGreenPolymer)
  );
  const grip = createErgonomicPistolGrip(0.105, MAT.odGreenPolymer);
  grip.position.set(0, -0.056, 0.145);
  grip.rotation.x = -0.18;
  body.add(grip);

  // Adjustable cheekpiece, thick rubber buttpad, flat-bottom steel action, Picatinny rail
  addBox(body, 0.048, 0.028, 0.135, MAT.polymer, 0, 0.036, 0.285, 'CheekPiece');
  addBox(body, 0.048, 0.118, 0.024, MAT.rubber, 0, -0.032, 0.432, 'Buttpad');
  addBox(body, 0.044, 0.040, 0.24, MAT.parkerized, 0, 0.042, 0.02, 'ReceiverAction');
  const topRail = createPicatinnyRail(0.22, 11, MAT.steelDark);
  topRail.position.set(0, 0.065, 0.02);
  body.add(topRail);

  // Folding steel Harris-style front bipod
  addBox(body, 0.030, 0.024, 0.038, MAT.steelDark, 0, -0.038, -0.34, 'BipodBlock');
  addCyl(body, 0.0075, 0.0075, 0.18, MAT.bluedSteel, -0.024, -0.045, -0.25, 'BipodLegL', true);
  addCyl(body, 0.0075, 0.0075, 0.18, MAT.bluedSteel, 0.024, -0.045, -0.25, 'BipodLegR', true);

  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.034, 0.095);
  body.add(trig);
  addReceiverDetails(body, 0, 0.01, 0, 0.048, 0.28);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Heavy free-floated fluted .338 Lapua match barrel (LatheGeometry) + matte steel muzzle brake
  const awmBarrelProfile: Array<[number, number]> = [
    [0.0165, -0.10],
    [0.0155, -0.26],
    [0.0138, -0.58],
    [0.0128, -0.78],
  ];
  const barrelMesh = new THREE.Mesh(latheGeoZ('awm_338_barrel', awmBarrelProfile, 22), MAT.bluedSteel);
  barrelMesh.name = 'BARREL';
  barrelMesh.position.set(0, 0.042, 0);
  barrel.add(barrelMesh);
  // Machined barrel fluting channels
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    addCyl(barrel, 0.0028, 0.0028, 0.42, MAT.steelDark, Math.cos(a) * 0.0135, 0.042 + Math.sin(a) * 0.0135, -0.48, `BarrelFlute_${i}`, true);
  }
  const brake = createMuzzleBrake(MAT.parkerized);
  brake.scale.set(1.22, 1.22, 1.32);
  brake.position.set(0, 0.042, -0.82);
  barrel.add(brake);
  group.add(barrel);

  // Dark matte anodized PM-II variable sniper scope
  const optic = createScopeSight(MAT.gunmetal);
  optic.scale.set(1.15, 1.15, 1.2);
  optic.position.set(0, 0.068, 0.01);
  group.add(optic);

  // Detachable 5-round matte steel box magazine
  const mag = createCurvedMag(0.032, 0.095, 0.090, 0.0, MAT.steelDark);
  mag.position.set(0, -0.032, 0.0);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.0115, 0.0115, 0.14, MAT.stainlessMatch, 0, 0.042, 0.04, 'BoltCylinder', true);
  const handle = addCyl(bolt, 0.0048, 0.0048, 0.044, MAT.steelDark, 0.024, 0.030, 0.09, 'BoltHandle', false);
  handle.rotation.z = -0.35;
  addCyl(bolt, 0.0105, 0.0105, 0.016, MAT.polymer, 0.042, 0.018, 0.098, 'BoltKnob', false);
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addCyl(stock, 0.0075, 0.0075, 0.056, MAT.knurledSteel, 0, -0.092, 0.375, 'RearMonopod', false);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.05, 0.14),
    new THREE.Vector3(0, -0.03, -0.22)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.042, -0.88));

  return finalizeRig(group, 'awm');
}

/**
 * H&K USP45 Tactical — Authentic German Military/LEO .45 ACP Service Sidearm
 * Sculpted matte black polymer frame with undercut squared trigger guard + TRIGGER_SHOE,
 * CNC-milled matte Tenifer slide with beveled top & rear cocking serrations,
 * threaded cold-hammer-forged steel barrel, exposed spur hammer, raised suppressor-height sights.
 * Clean manufactured Factory finish (zero cobalt/gold/neon).
 */
export function buildUSP() {
  const group = new THREE.Group();
  group.name = 'WEAPON_USP';

  const body = new THREE.Group();
  body.name = 'BODY';
  const frame = createPistolFrame(0.192, 0.114, MAT.polymer, MAT.steelDark);
  frame.position.set(0, -0.004, -0.022);
  body.add(frame);
  // Ambidextrous HK paddle magazine release & decocker lever
  addBox(body, 0.035, 0.009, 0.022, MAT.steelDark, -0.002, 0.004, 0.050, 'SafetyDecockerLever');
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.0078, 0.0078, 0.175, MAT.bluedSteel, 0, 0.018, -0.040, 'ThreadedBarrel', true);
  addCyl(barrel, 0.0092, 0.0092, 0.018, MAT.knurledSteel, 0, 0.018, -0.128, 'ThreadProtector', true);
  group.add(barrel);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const slide = createPistolSlide(0.194, 0.033, 0.033, MAT.teniferSlide, MAT.bluedSteel, {
    rearSerrations: 6,
    frontSerrations: false,
    threadedTip: false,
  });
  slide.position.set(0, 0.020, -0.020);
  bolt.add(slide);
  group.add(bolt);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.018, 0.011, 0.013, MAT.steelDark, 0, 0.040, 0.064, 'SuppressorRearSight');
  addBox(optic, 0.005, 0.011, 0.009, MAT.brushed, 0, 0.040, -0.106, 'SuppressorFrontSight');
  group.add(optic);

  const mag = createCurvedMag(0.024, 0.105, 0.036, 0.0, MAT.bluedSteel);
  mag.rotation.x = 0.20;
  mag.position.set(0, -0.064, 0.045);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.007, 0.016, 0.014, MAT.steelDark, 0, 0.018, 0.080, 'HammerSpur');
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.06, 0.045),
    new THREE.Vector3(-0.015, -0.065, 0.035)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.14));

  return finalizeRig(group, 'usp');
}

/**
 * Desert Eagle .50 AE — Gas-Operated Heavy Magnum Pistol
 * Authentic brushed stainless/gunmetal heavy sculpted frame & rear slide with ambidextrous wing safety,
 * unmistakable triangular fixed fluted barrel with top weaver slots & dual muzzle ports,
 * wraparound checkered rubber grip, curved trigger assembly, exposed spur hammer.
 * Clean Factory steel finish (zero toy gold/neon).
 */
export function buildDesertEagle() {
  const group = new THREE.Group();
  group.name = 'WEAPON_DESERT_EAGLE';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Heavy sculpted Desert Eagle frame with prominent beavertail & squared dust cover
  const deFrameProfile: Array<[number, number]> = [
    [-0.160, 0.010],
    [0.085, 0.010],
    [0.102, -0.004], // Beavertail tang
    [0.084, -0.022],
    [0.098, -0.125],
    [0.034, -0.128],
    [0.016, -0.044],
    [-0.156, -0.020],
  ];
  const frameMesh = new THREE.Mesh(
    extrudeSideProfileX('deagle_frame', deFrameProfile, 0.038, 0.003, 0.003),
    MAT.stainlessMatch
  );
  frameMesh.name = 'DEAGLE_FRAME';
  body.add(frameMesh);

  // Wraparound overmolded black checkered rubber grip panels
  addBox(body, 0.041, 0.082, 0.044, MAT.rubber, 0, -0.072, 0.060, 'RubberGripWrap');
  const trig = createTriggerAssembly(MAT.stainlessMatch, MAT.steelDark, 1.0, 1.0);
  trig.position.set(0, -0.024, 0.006);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Signature heavy triangular-profile fixed gas-operated barrel with integral top rail
  const deBarrelProfile: Array<[number, number]> = [
    [-0.165, 0.048],
    [-0.010, 0.048],
    [-0.010, 0.008],
    [-0.165, 0.008],
  ];
  const barrelBlock = new THREE.Mesh(
    extrudeSideProfileX('deagle_fixed_barrel', deBarrelProfile, 0.035, 0.0038, 0.0038),
    MAT.titaniumSilver
  );
  barrelBlock.name = 'TRIANGULAR_BARREL';
  barrel.add(barrelBlock);
  addCyl(barrel, 0.0095, 0.0095, 0.162, MAT.bluedSteel, 0, 0.028, -0.088, 'BarrelBore', true);
  const rail = createPicatinnyRail(0.12, 6, MAT.steelDark);
  rail.position.set(0, 0.052, -0.085);
  barrel.add(rail);
  // Dual top/side recoil compensator ports
  addBox(barrel, 0.038, 0.008, 0.014, MAT.rubber, 0, 0.036, -0.142, 'MuzzlePort1');
  addBox(barrel, 0.038, 0.008, 0.014, MAT.rubber, 0, 0.036, -0.120, 'MuzzlePort2');
  group.add(barrel);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const rearSlide = createPistolSlide(0.112, 0.040, 0.036, MAT.stainlessMatch, MAT.steelDark, {
    rearSerrations: 6,
  });
  rearSlide.position.set(0, 0.028, 0.036);
  bolt.add(rearSlide);
  addBox(bolt, 0.046, 0.012, 0.024, MAT.steelDark, 0, 0.030, 0.066, 'AmbiSafetyWings');
  group.add(bolt);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.022, 0.010, 0.016, MAT.steelDark, 0, 0.050, 0.076, 'RearSight');
  addBox(optic, 0.007, 0.010, 0.012, MAT.steelDark, 0, 0.056, -0.152, 'FrontSight');
  group.add(optic);

  const mag = createCurvedMag(0.030, 0.118, 0.048, 0.0, MAT.bluedSteel);
  mag.rotation.x = 0.18;
  mag.position.set(0, -0.072, 0.060);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.010, 0.020, 0.018, MAT.steelDark, 0, 0.024, 0.098, 'HammerSpur');
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.068, 0.055),
    new THREE.Vector3(-0.018, -0.072, 0.045)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.025, -0.175));

  return finalizeRig(group, 'desert_eagle');
}

/**
 * Charge Buster — Industrial Tactical Directed-Energy Capacitor Shotgun
 * Sculpted matte slate-ceramic receiver, twin heavy accelerator rails with machined steel stabilizer collars,
 * ergonomic grip, curved trigger assembly, clean industrial Factory look (no toy gold coils).
 */
export function buildChargeBusterRig() {
  const group = new THREE.Group();
  group.name = 'WEAPON_CHARGE_BUSTER';

  const body = new THREE.Group();
  body.name = 'BODY';
  const cbProfile: Array<[number, number]> = [
    [-0.18, 0.056],
    [0.16, 0.056],
    [0.18, 0.028],
    [0.18, -0.038],
    [-0.16, -0.042],
    [-0.18, -0.016],
  ];
  const chassisMesh = new THREE.Mesh(
    extrudeSideProfileX('charge_buster_chassis', cbProfile, 0.064, 0.0038, 0.0038),
    MAT.receiver
  );
  chassisMesh.name = 'CAPACITOR_CHASSIS';
  body.add(chassisMesh);
  addBox(body, 0.060, 0.036, 0.24, MAT.polymerSlate, 0, -0.030, 0.02, 'LowerHousing');
  const grip = createErgonomicPistolGrip(0.115, MAT.polymer);
  grip.position.set(0, -0.085, 0.10);
  grip.rotation.x = -0.24;
  body.add(grip);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.044, 0.045);
  body.add(trig);
  addReceiverDetails(body, 0, 0.015, 0.0, 0.066, 0.32);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addBox(barrel, 0.058, 0.022, 0.36, MAT.anodizedAluminum, 0, 0.042, -0.34, 'UpperAcceleratorRail');
  addBox(barrel, 0.058, 0.022, 0.36, MAT.anodizedAluminum, 0, -0.008, -0.34, 'LowerAcceleratorRail');
  addCyl(barrel, 0.012, 0.012, 0.34, MAT.bluedSteel, 0, 0.017, -0.34, 'InductionCoreBarrel', true);
  for (let i = 0; i < 4; i++) {
    addBox(barrel, 0.064, 0.056, 0.018, MAT.parkerized, 0, 0.017, -0.22 - i * 0.07, `ChargeCoil_${i}`);
  }
  group.add(barrel);

  const optic = createReflexSight(MAT.gunmetal);
  optic.position.set(0, 0.060, 0.02);
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addCyl(mag, 0.026, 0.026, 0.135, MAT.steelDark, 0, -0.06, 0, 'CapacitorCell', false);
  addCyl(mag, 0.028, 0.028, 0.016, MAT.knurledSteel, 0, -0.12, 0, 'CellCap', false);
  mag.position.set(0, -0.04, -0.06);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.066, 0.046, 0.16, MAT.polymer, 0, -0.012, -0.28, 'ChargePump');
  group.add(bolt);

  const stock = createStandardStock(0.22, MAT.polymer);
  stock.position.set(0, 0.008, 0.16);
  group.add(stock);

  const { right, left } = createHandRig(
    new THREE.Vector3(0, -0.085, 0.10),
    new THREE.Vector3(0, -0.03, -0.28)
  );
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.017, -0.54));

  return finalizeRig(group, 'charge_buster');
}

export const buildM1014Rig = buildM1014;
export const buildAwmRig = buildAWM;
export const buildUspRig = buildUSP;
export const buildDesertEagleRig = buildDesertEagle;
