import * as THREE from 'three';
import type { WeaponViewmodelRig } from '../ProceduralModels';
import {
  box,
  createCrossbowProd,
  createErgonomicPistolGrip,
  createForegrip,
  createPicatinnyRail,
  createPistolFrame,
  createPistolSlide,
  createScopeSight,
  createStandardStock,
  createTriggerAssembly,
  cyl,
  cylGeoX,
  extrudeSideProfileX,
  latheGeoZ,
  MAT,
  tubeCurveGeo,
  buildTriggerHand,
  buildSupportHand,
  buildMuzzleFlash,
  finishRig,
} from '../weaponParts';

/**
 * SPECIAL & HEAVY WEAPONS (7 Remastered Individual CAD-Grade Weapons)
 * Industrial flamethrower, directed-energy plasma carbine, medical beam projector,
 * medical sidearm, ballistic shield-carbine, compound tactical crossbow, and compact
 * FGL-24 40mm grenade launcher (strictly preserving fgl24 weapon-only zSpan < 0.68).
 */

// -----------------------------------------------------------------------------
// 1. FLAMETHROWER — M2-Series Industrial Napalm Projector (muzzle -0.64)
// Heavy parkerized steel manifold, twin braided fuel hoses via TubeGeometry,
// pressurized OD-green steel propellant tank, perforated stainless barrel shroud,
// copper igniter nozzle + pilot spark shield.
// -----------------------------------------------------------------------------
export function buildFlamethrowerRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_flamethrower';
  const accent = 0xf97316;

  const body = new THREE.Group();
  body.name = 'BODY';
  const manifoldProfile: Array<[number, number]> = [
    [-0.22, 0.052],
    [0.14, 0.052],
    [0.14, -0.028],
    [0.06, -0.042],
    [-0.18, -0.042],
    [-0.22, -0.018],
  ];
  const manifold = new THREE.Mesh(
    extrudeSideProfileX('flame_manifold', manifoldProfile, 0.068, 0.0035, 0.0035),
    MAT.parkerized
  );
  manifold.name = 'VALVE_MANIFOLD';
  // Braided steel pressure hose curving from fuel canister into valve body
  const hoseGeo = tubeCurveGeo(
    'flame_fuel_hose',
    [
      [0.036, -0.075, -0.06],
      [0.048, -0.040, -0.01],
      [0.042, 0.004, 0.03],
      [0.030, 0.018, 0.05],
    ],
    0.0068,
    18,
    10
  );
  const hoseMesh = new THREE.Mesh(hoseGeo, MAT.gunmetal);
  hoseMesh.name = 'FUEL_HOSE';
  body.add(
    manifold,
    hoseMesh,
    cyl(0.016, 0.016, 0.024, MAT.brass, -0.038, 0.024, 0.01, 14), // Brass pressure regulator gauge
    box(0.024, 0.012, 0.14, MAT.steelDark, 0, 0.058, -0.04) // Top carry rail
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brass, 1.04, 1.0);
  trig.position.set(0, -0.028, 0.062);
  body.add(trig);
  group.add(body);

  // Heavy perforated stainless heat shroud + turned brass/steel igniter lance (-0.64)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const lanceProfile: Array<[number, number]> = [
    [0.022, -0.21],
    [0.022, -0.52],
    [0.027, -0.535], // Igniter shield collar
    [0.027, -0.60],
    [0.021, -0.635],
    [0.012, -0.640],
  ];
  const lanceMesh = new THREE.Mesh(latheGeoZ('flame_lance', lanceProfile, 22), MAT.parkerized);
  lanceMesh.name = 'IGNITER_LANCE';
  lanceMesh.position.set(0, 0.022, 0);
  barrel.add(
    lanceMesh,
    cyl(0.026, 0.026, 0.28, MAT.stainlessMatch, 0, 0.022, -0.36, 18), // Perforated heat shield
    cyl(0.0075, 0.0075, 0.40, MAT.brass, 0, -0.012, -0.42, 12), // Lower pilot gas feed tube
    box(0.018, 0.016, 0.034, MAT.copper, 0, 0.044, -0.60) // Spark igniter hood
  );
  for (let i = 0; i < 6; i++) {
    const hole = new THREE.Mesh(cylGeoX(0.006, 0.006, 0.056, 10), MAT.rubber);
    hole.position.set(0, 0.022, -0.24 - i * 0.044);
    barrel.add(hole);
  }
  const vfg = createForegrip(MAT.polymer);
  vfg.position.set(0, -0.024, -0.32);
  barrel.add(vfg);
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.022, 0.012, 0.026, MAT.steelDark, 0, 0.068, 0.05),
    box(0.014, 0.016, 0.016, MAT.steelDark, 0, 0.052, -0.54)
  );
  group.add(optic);

  // Under-slung pressurized OD-green steel napalm canister with brass collar
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.095, -0.085);
  mag.add(
    cyl(0.048, 0.048, 0.21, MAT.odGreenPolymer, 0, 0, 0, 22),
    cyl(0.050, 0.050, 0.018, MAT.steelDark, 0, 0, 0.065, 22),
    cyl(0.050, 0.050, 0.018, MAT.steelDark, 0, 0, -0.065, 22),
    cyl(0.018, 0.018, 0.032, MAT.brass, 0, 0.042, 0.082, 14) // Brass shutoff valve
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.038, 0.026, 0.0);
  bolt.add(cyl(0.014, 0.014, 0.012, MAT.brass, 0, 0, 0, 14)); // Rotary pressure valve wheel
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.082, 0.105);
  grip.rotation.x = -0.22;
  const stdStock = createStandardStock(0.22, MAT.parkerized);
  stdStock.position.set(0, 0.008, 0.13);
  stock.add(grip, stdStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.105, -0.074);
  const leftHand = buildSupportHand(-0.32, -0.062, accent);
  const muzzle = buildMuzzleFlash(-0.64, 0.022, accent, 0.095);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'flamethrower');
}

// -----------------------------------------------------------------------------
// 2. HEATGUN_PLASMA — Industrial Directed-Energy Thermal Carbine (muzzle -0.58)
// Machined charcoal CNC housing, copper induction cooling coils, turned stainless
// thermal radiator emitter, removable power cell battery pack (clean industrial
// prototype look — zero arcade purple/neon toy blocks).
// -----------------------------------------------------------------------------
export function buildHeatgunPlasmaRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_heatgun_plasma';
  const accent = 0x38bdf8;

  const body = new THREE.Group();
  body.name = 'BODY';
  const plasmaRecProfile: Array<[number, number]> = [
    [-0.22, 0.052],
    [0.145, 0.052],
    [0.145, -0.026],
    [0.065, -0.042],
    [-0.18, -0.042],
    [-0.22, -0.018],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('heatgun_chassis', plasmaRecProfile, 0.064, 0.004, 0.004),
    MAT.receiver
  );
  recMesh.name = 'CHASSIS';
  const topRail = createPicatinnyRail(0.32, 14, MAT.steelDark);
  topRail.position.set(0, 0.056, -0.03);
  body.add(
    recMesh,
    topRail,
    box(0.068, 0.018, 0.24, MAT.anodizedAluminum, 0, 0.018, -0.03)
  );
  // Side thermal louver vents
  for (let i = 0; i < 4; i++) {
    body.add(box(0.070, 0.010, 0.024, MAT.copper, 0, 0.024, -0.12 + i * 0.042));
  }
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.028, 0.055);
  body.add(trig);
  group.add(body);

  // Twin magnetic containment rails + copper induction fins + turned emitter (-0.58)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const emitterProfile: Array<[number, number]> = [
    [0.016, -0.20],
    [0.016, -0.50],
    [0.024, -0.515], // Focusing aperture crown
    [0.024, -0.565],
    [0.016, -0.578],
    [0.009, -0.580],
  ];
  const emitterMesh = new THREE.Mesh(latheGeoZ('plasma_emitter', emitterProfile, 22), MAT.stainlessMatch);
  emitterMesh.name = 'EMITTER_CORE';
  emitterMesh.position.set(0, 0.020, 0);
  barrel.add(
    emitterMesh,
    box(0.050, 0.016, 0.34, MAT.anodizedAluminum, 0, 0.042, -0.37), // Upper magnetic rail
    box(0.050, 0.016, 0.34, MAT.anodizedAluminum, 0, -0.004, -0.37) // Lower magnetic rail
  );
  // Machined copper cooling radiator rings around core
  for (let i = 0; i < 6; i++) {
    barrel.add(cyl(0.022, 0.022, 0.010, MAT.copper, 0, 0.020, -0.25 - i * 0.044, 18));
  }
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.028, 0.016, 0.036, MAT.steelDark, 0, 0.066, -0.02),
    box(0.016, 0.018, 0.018, MAT.steelDark, 0, 0.056, -0.50)
  );
  group.add(optic);

  // Detachable lithium-capacitor battery cell magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.088, -0.082);
  mag.add(
    box(0.044, 0.110, 0.092, MAT.polymer, 0, 0, 0),
    box(0.048, 0.016, 0.096, MAT.copper, 0, 0.032, 0), // Thermal contact band
    box(0.048, 0.016, 0.096, MAT.rubber, 0, -0.054, 0)
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.036, 0.028, -0.02);
  bolt.add(box(0.018, 0.014, 0.042, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.082, 0.098);
  grip.rotation.x = -0.22;
  const stdStock = createStandardStock(0.24, MAT.polymer);
  stdStock.position.set(0, 0.008, 0.135);
  stock.add(grip, stdStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.098, -0.074);
  const leftHand = buildSupportHand(-0.30, -0.024, accent);
  const muzzle = buildMuzzleFlash(-0.58, 0.020, accent, 0.082);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'heatgun_plasma');
}

// -----------------------------------------------------------------------------
// 3. TREATMENT_LASER_GUN — Field Medical Phototherapy Projector (muzzle -0.52)
// Sterile matte-white industrial housing, brushed stainless focusing shroud,
// smoked glass optical lens assembly, sterile serum/cell cartridge.
// -----------------------------------------------------------------------------
export function buildTreatmentLaserGunRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_treatment_laser_gun';
  const accent = 0x4ade80;

  const body = new THREE.Group();
  body.name = 'BODY';
  const medProfile: Array<[number, number]> = [
    [-0.21, 0.050],
    [0.135, 0.050],
    [0.135, -0.026],
    [0.06, -0.040],
    [-0.175, -0.040],
    [-0.21, -0.016],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('treat_laser_body', medProfile, 0.060, 0.004, 0.004),
    MAT.arcticAlloy
  );
  recMesh.name = 'MEDICAL_CHASSIS';
  const topRail = createPicatinnyRail(0.28, 12, MAT.steelDark);
  topRail.position.set(0, 0.054, -0.03);
  body.add(
    recMesh,
    topRail,
    box(0.064, 0.016, 0.26, MAT.anodizedAluminum, 0, 0.014, -0.03)
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.stainlessMatch, 1.0, 1.0);
  trig.position.set(0, -0.028, 0.050);
  body.add(trig);
  group.add(body);

  // Turned stainless laser emitter barrel + triple focusing lens rings ending at -0.52
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const emProfile: Array<[number, number]> = [
    [0.020, -0.20],
    [0.018, -0.45],
    [0.024, -0.465],
    [0.024, -0.515],
    [0.015, -0.520],
  ];
  const emMesh = new THREE.Mesh(latheGeoZ('treat_laser_barrel', emProfile, 22), MAT.stainlessMatch);
  emMesh.name = 'LASER_BARREL';
  emMesh.position.set(0, 0.020, 0);
  barrel.add(
    emMesh,
    cyl(0.014, 0.014, 0.008, MAT.glassBlue, 0, 0.020, -0.516, 18), // Optical emitter lens
    box(0.046, 0.022, 0.24, MAT.arcticAlloy, 0, -0.008, -0.32) // Lower battery cooling shroud
  );
  for (let i = 0; i < 3; i++) {
    barrel.add(cyl(0.023, 0.023, 0.014, MAT.steelDark, 0, 0.020, -0.26 - i * 0.065, 18));
  }
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.026, 0.014, 0.030, MAT.steelDark, 0, 0.064, -0.02),
    box(0.016, 0.016, 0.018, MAT.steelDark, 0, 0.048, -0.44)
  );
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.084, -0.075);
  mag.add(
    box(0.040, 0.102, 0.078, MAT.arcticAlloy, 0, 0, 0),
    cyl(0.012, 0.012, 0.082, MAT.glassBlue, 0, 0, 0, 14),
    box(0.044, 0.014, 0.082, MAT.steelDark, 0, -0.052, 0)
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.034, 0.026, -0.02);
  bolt.add(box(0.018, 0.012, 0.038, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.115, MAT.polymer);
  grip.position.set(0, -0.080, 0.092);
  grip.rotation.x = -0.22;
  const stdStock = createStandardStock(0.22, MAT.arcticAlloy);
  stdStock.position.set(0, 0.008, 0.125);
  stock.add(grip, stdStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.092, -0.074);
  const leftHand = buildSupportHand(-0.28, -0.026, accent);
  const muzzle = buildMuzzleFlash(-0.52, 0.020, accent, 0.072);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'treatment_laser_gun');
}

// -----------------------------------------------------------------------------
// 4. TREATMENT_GUN — Compact Field Medical Injector Pistol (muzzle -0.18)
// True pistol ergonomics via createPistolFrame + createPistolSlide in sterile
// matte white & brushed stainless steel, pressurized glass micro-vial magazine.
// -----------------------------------------------------------------------------
export function buildTreatmentGunRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_treatment_gun';
  const accent = 0x4ade80;

  const body = new THREE.Group();
  body.name = 'BODY';
  const frame = createPistolFrame(0.215, 0.114, MAT.arcticAlloy, MAT.steelDark);
  frame.position.set(0, -0.008, -0.028);
  body.add(frame);
  group.add(body);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.020, -0.048);
  const slide = createPistolSlide(0.228, 0.032, 0.034, MAT.stainlessMatch, MAT.steelDark, { frontSerrations: true });
  bolt.add(slide);
  group.add(bolt);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  barrel.add(
    cyl(0.0082, 0.0082, 0.145, MAT.stainlessMatch, 0, 0.022, -0.105, 18),
    cyl(0.0052, 0.0052, 0.008, MAT.glassBlue, 0, 0.022, -0.178, 14)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.018, 0.008, 0.012, MAT.steelDark, 0, 0.041, 0.048),
    box(0.006, 0.009, 0.012, MAT.steelDark, 0, 0.041, -0.150)
  );
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.096, 0.056);
  const vial = box(0.024, 0.108, 0.032, MAT.arcticAlloy, 0, 0, 0);
  vial.rotation.x = -0.22;
  const pad = box(0.028, 0.014, 0.038, MAT.steelDark, 0, -0.054, 0.012);
  pad.rotation.x = -0.22;
  mag.add(vial, pad);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  stock.add(box(0.030, 0.010, 0.036, MAT.polymer, 0, -0.098, 0.052));
  group.add(stock);

  const rightHand = buildTriggerHand(0.042, -0.068);
  const leftHand = buildSupportHand(-0.02, -0.060, accent);
  const muzzle = buildMuzzleFlash(-0.18, 0.022, accent, 0.044);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'treatment_gun');
}

// -----------------------------------------------------------------------------
// 5. SHIELD_GUN — Ballistic Shield-Mounted Breacher Carbine (muzzle -0.46)
// Matte parkerized compact CQB carbine fitted with angled AR500 ballistic steel
// wing shields flanking the barrel (strictly clear of the central ADS sight line!)
// and a clear armored polycarbonate cheek visor.
// -----------------------------------------------------------------------------
export function buildShieldGunRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_shield_gun';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const recProfile: Array<[number, number]> = [
    [-0.20, 0.046],
    [0.135, 0.046],
    [0.135, -0.024],
    [0.060, -0.036],
    [-0.175, -0.036],
    [-0.20, -0.018],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('shield_gun_rec', recProfile, 0.056, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  const topRail = createPicatinnyRail(0.30, 13, MAT.steelDark);
  topRail.position.set(0, 0.050, -0.03);
  body.add(recMesh, topRail);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.026, 0.048);
  body.add(trig);
  group.add(body);

  // Compact barrel (-0.46) + Twin angled ballistic AR500 steel wing plates (clear of center X=0!)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const brlProfile: Array<[number, number]> = [
    [0.014, -0.19],
    [0.013, -0.425],
    [0.016, -0.432],
    [0.016, -0.458],
    [0.007, -0.460],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('shield_gun_barrel', brlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.018, 0);
  barrel.add(
    brlMesh,
    box(0.050, 0.048, 0.18, MAT.anodizedAluminum, 0, 0.014, -0.28)
  );
  // Left & right angled AR500 ballistic steel shield panels flanking the weapon (leaving center ADS corridor open!)
  const shieldL = box(0.010, 0.175, 0.11, MAT.parkerized, -0.088, 0.018, -0.29);
  shieldL.rotation.y = 0.28;
  const shieldR = box(0.010, 0.175, 0.11, MAT.parkerized, 0.088, 0.018, -0.29);
  shieldR.rotation.y = -0.28;
  // Steel mounting brackets connecting shields to handguard
  barrel.add(
    shieldL,
    shieldR,
    box(0.068, 0.016, 0.024, MAT.steelDark, -0.054, -0.012, -0.29),
    box(0.068, 0.016, 0.024, MAT.steelDark, 0.054, -0.012, -0.29),
    // Ballistic polycarbonate side viewports on upper shield wings
    box(0.008, 0.048, 0.072, MAT.glassBlue, -0.088, 0.068, -0.29),
    box(0.008, 0.048, 0.072, MAT.glassBlue, 0.088, 0.068, -0.29)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.026, 0.014, 0.030, MAT.steelDark, 0, 0.058, 0.02),
    box(0.016, 0.016, 0.018, MAT.steelDark, 0, 0.054, -0.35)
  );
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.095, -0.065);
  const magBody = box(0.032, 0.138, 0.062, MAT.polymer, 0, 0, 0);
  magBody.rotation.x = 0.12;
  mag.add(magBody, box(0.036, 0.014, 0.066, MAT.rubber, 0, -0.070, -0.008));
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.032, 0.028, -0.03);
  bolt.add(box(0.018, 0.012, 0.036, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.116, MAT.polymer);
  grip.position.set(0, -0.080, 0.095);
  grip.rotation.x = -0.22;
  const stdStock = createStandardStock(0.22, MAT.polymer);
  stdStock.position.set(0, 0.008, 0.125);
  stock.add(grip, stdStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.095, -0.072);
  const leftHand = buildSupportHand(-0.27, -0.032, accent);
  const muzzle = buildMuzzleFlash(-0.46, 0.018, accent, 0.054);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'shield_gun');
}

// -----------------------------------------------------------------------------
// 6. CROSSBOW — Tactical Compound Hunting Crossbow (muzzle -0.52)
// Sculpted composite flight rail & thumbhole stock, true swept TubeGeometry
// split-limb compound prod with rotary cams, tensioned bowstring, foot stirrup,
// loaded carbon-fiber broadhead bolt, crossbow rangefinder scope, 3-bolt quiver.
// -----------------------------------------------------------------------------
export function buildCrossbowRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_crossbow';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  // Sculpted composite tactical crossbow flight rail & receiver
  const xbowRailProfile: Array<[number, number]> = [
    [-0.45, 0.036],
    [0.14, 0.036],
    [0.14, -0.018],
    [0.05, -0.030],
    [-0.42, -0.022],
    [-0.45, -0.004],
  ];
  const railMesh = new THREE.Mesh(
    extrudeSideProfileX('crossbow_flight_rail', xbowRailProfile, 0.044, 0.0035, 0.0035),
    MAT.odGreenPolymer
  );
  railMesh.name = 'FLIGHT_RAIL';
  const scopeRail = createPicatinnyRail(0.18, 8, MAT.steelDark);
  scopeRail.position.set(0, 0.042, 0.01);
  body.add(
    railMesh,
    scopeRail,
    // Machined aluminum arrow flight groove along top of deck
    box(0.014, 0.006, 0.42, MAT.anodizedAluminum, 0, 0.036, -0.22),
    // Finger safety wings along forend deck
    box(0.056, 0.008, 0.22, MAT.rubber, 0, 0.010, -0.26)
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.022, 0.048);
  body.add(trig);
  group.add(body);

  // Swept compound split-limb prod + rotating cams + bowstring + foot stirrup + loaded broadhead bolt (-0.52)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const prod = createCrossbowProd(0.27, MAT.polymer, MAT.gunmetal);
  prod.position.set(0, 0.020, -0.37);
  barrel.add(prod);
  group.add(barrel);

  // Compact multi-reticle crossbow optical scope seated cleanly on scope rail
  const optic = createScopeSight(MAT.steelDark);
  optic.scale.set(0.84, 0.84, 0.80);
  optic.position.set(0, 0.044, 0.01);
  group.add(optic);

  // Under-rail detachable 3-bolt tactical quiver
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.058, -0.24);
  mag.add(
    box(0.056, 0.020, 0.036, MAT.polymer, 0, 0.012, 0.04), // Quiver mounting bracket
    box(0.060, 0.030, 0.056, MAT.rubber, 0, -0.004, -0.14) // Broadhead protective hood
  );
  for (const qx of [-0.018, 0, 0.018]) {
    mag.add(
      cyl(0.0038, 0.0038, 0.29, MAT.carbon, qx, -0.004, 0.0, 10),
      box(0.002, 0.014, 0.024, MAT.shellHull, qx, 0.004, 0.12) // Fletching vane
    );
  }
  group.add(mag);

  // Cocked string-catch trigger claw / latch
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.040, -0.09);
  bolt.add(box(0.022, 0.012, 0.028, MAT.stainlessMatch, 0, 0, 0));
  group.add(bolt);

  // Sculpted composite crossbow stock with cheek comb & rubber buttpad
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.112, MAT.polymer);
  grip.position.set(0, -0.074, 0.096);
  grip.rotation.x = -0.24;
  const xbowStockProfile: Array<[number, number]> = [
    [0.14, 0.032],
    [0.365, 0.024],
    [0.375, -0.078],
    [0.305, -0.078],
    [0.290, -0.028],
    [0.195, -0.024],
    [0.14, -0.018],
  ];
  stock.add(
    grip,
    new THREE.Mesh(extrudeSideProfileX('crossbow_stock', xbowStockProfile, 0.042, 0.0035, 0.0035), MAT.odGreenPolymer),
    box(0.046, 0.108, 0.020, MAT.rubber, 0, -0.026, 0.382)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.096, -0.068);
  const leftHand = buildSupportHand(-0.24, -0.028, accent);
  const muzzle = buildMuzzleFlash(-0.52, 0.036, accent, 0.042);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'crossbow');
}

// -----------------------------------------------------------------------------
// 7. FGL-24 — Compact Tactical 40mm Break-Action Stand-Alone Launcher (-0.32)
// CRITICAL INVARIANT: weapon-only zSpan < 0.68 (from z = -0.32 to z = +0.28 = 0.60m).
// Matte parkerized compact receiver, turned stubby 40mm barrel, side rails,
// curved trigger, folding wire stock folded compactly at rear.
// -----------------------------------------------------------------------------
export function buildFgl24Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_fgl24';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const fglRecProfile: Array<[number, number]> = [
    [-0.12, 0.048],
    [0.095, 0.048],
    [0.095, -0.026],
    [0.045, -0.038],
    [-0.12, -0.032],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('fgl24_rec', fglRecProfile, 0.058, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  const topRail = createPicatinnyRail(0.18, 8, MAT.steelDark);
  topRail.position.set(0, 0.052, -0.01);
  body.add(recMesh, topRail);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.026, 0.038);
  body.add(trig);
  group.add(body);

  // Turned compact 40mm launcher barrel ending cleanly at -0.32
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const fglBrlProfile: Array<[number, number]> = [
    [0.028, -0.11],
    [0.0265, -0.305],
    [0.0285, -0.316],
    [0.021, -0.320],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('fgl24_40mm_barrel', fglBrlProfile, 24), MAT.gunmetal);
  brlMesh.name = 'BARREL_40MM';
  brlMesh.position.set(0, 0.022, 0);
  barrel.add(
    brlMesh,
    box(0.054, 0.032, 0.145, MAT.polymer, 0, -0.012, -0.205), // Stubby ribbed forend
    cyl(0.0205, 0.0205, 0.010, MAT.rubber, 0, 0.022, -0.318, 20)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.026, 0.014, 0.028, MAT.steelDark, 0, 0.060, 0.03),
    box(0.016, 0.016, 0.016, MAT.steelDark, 0, 0.054, -0.28)
  );
  group.add(optic);

  // Loaded 40mm grenade round inside breech
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, 0.022, -0.115);
  mag.add(
    cyl(0.019, 0.019, 0.044, MAT.brass, 0, 0, 0.014, 16),
    cyl(0.018, 0.013, 0.036, MAT.odGreenPolymer, 0, 0, -0.024, 16)
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.034, 0.028, 0.02);
  bolt.add(box(0.016, 0.014, 0.028, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  // Compact telescoping CQB buttstock keeping rear end strictly at z <= +0.27 (zSpan ~ 0.59 < 0.68!)
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.112, MAT.polymer);
  grip.position.set(0, -0.076, 0.075);
  grip.rotation.x = -0.20;
  stock.add(
    grip,
    cyl(0.0065, 0.0065, 0.145, MAT.steelDark, -0.022, 0.018, 0.165, 12),
    cyl(0.0065, 0.0065, 0.145, MAT.steelDark, 0.022, 0.018, 0.165, 12),
    box(0.054, 0.096, 0.022, MAT.rubber, 0, -0.004, 0.248)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.075, -0.068);
  const leftHand = buildSupportHand(-0.205, -0.032, accent);
  const muzzle = buildMuzzleFlash(-0.32, 0.022, accent, 0.088);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'fgl24');
}
