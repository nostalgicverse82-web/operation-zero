import * as THREE from 'three';
import {
  PALETTE as MAT,
  finalizeRig,
  addBox,
  addCyl,
  createPicatinnyRail,
  createStandardStock,
  createSkeletonStock,
  createFoldedStock,
  createClassicWoodStock,
  createPistolFrame,
  createPistolSlide,
  createRevolverCylinder,
  createTriggerAssembly,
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
  createErgonomicPistolGrip,
  addReceiverDetails,
  addGripTexture,
} from '../weaponParts';

// ============================================================================
// LEGACY / ARCHETYPE WEAPONS (22) — REMASTERED AUTHENTIC FACTORY FINISHES
// & CAD SUB-ASSEMBLIES (ZERO NEON/TOY COBALT/CRIMSON/GOLD FACTORY COATINGS)
// ============================================================================

export function buildHeavyAssaultRifle() {
  const group = new THREE.Group();
  group.name = 'WEAPON_HEAVY_ASSAULT_RIFLE';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Heavy Battle Rifle (7.62 NATO): Two-Tone Coyote Bronze + FDE Tan + Parkerized Steel
  addBox(body, 0.056, 0.072, 0.27, MAT.coyoteBrown, 0, 0.02, 0, 'UpperReceiver');
  addBox(body, 0.052, 0.052, 0.23, MAT.fdeTan, 0, -0.032, 0.02, 'LowerReceiver');
  addBox(body, 0.058, 0.068, 0.26, MAT.coyoteBrown, 0, 0.02, -0.26, 'QuadRailHandguard');
  for (let i = 0; i < 4; i++) {
    addBox(body, 0.062, 0.014, 0.036, MAT.steelDark, 0, 0.024, -0.17 - i * 0.052, `HandguardVent_${i}`);
  }
  const topRail = createPicatinnyRail(0.51, 24, MAT.steelDark);
  topRail.position.set(0, 0.06, -0.13);
  body.add(topRail);
  const bottomRail = createPicatinnyRail(0.24, 11, MAT.darkSteel);
  bottomRail.rotation.z = Math.PI;
  bottomRail.position.set(0, -0.018, -0.26);
  body.add(bottomRail);
  const grip = createErgonomicPistolGrip(0.118, MAT.fdePolymer);
  grip.position.set(0, -0.092, 0.082);
  body.add(grip);
  addBox(body, 0.056, 0.058, 0.085, MAT.coyoteBrown, 0, -0.042, -0.05, 'MagWell');
  addReceiverDetails(body, 0, 0.01, 0, 0.056, 0.25);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.015, 0.015, 0.22, MAT.bluedSteel, 0, 0.02, -0.49, 'HeavyBarrel', true);
  const brake = createMuzzleBrake(MAT.parkerized);
  brake.scale.set(1.2, 1.2, 1.2);
  brake.position.set(0, 0.02, -0.61);
  barrel.add(brake);
  const fg = createForegrip(MAT.fdePolymer);
  fg.position.set(0, -0.02, -0.28);
  barrel.add(fg);
  const laser = createTacticalLaser(MAT.coyoteBrown, MAT.steelDark);
  laser.position.set(0.035, 0.02, -0.32);
  barrel.add(laser);
  group.add(barrel);

  const optic = createHoloSight(MAT.fdeTan);
  optic.position.set(0, 0.065, 0);
  group.add(optic);

  const mag = createCurvedMag(0.032, 0.17, 0.072, 0.05, MAT.fdePolymer);
  mag.position.set(0, -0.055, -0.05);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.058, 0.02, 0.07, MAT.stainlessMatch, 0.002, 0.02, -0.01, 'BoltCarrier');
  addCyl(bolt, 0.006, 0.006, 0.025, MAT.knurledSteel, -0.035, 0.035, -0.08, 'ChargingHandle', false);
  group.add(bolt);

  const stock = createStandardStock(0.24, MAT.fdePolymer);
  stock.position.set(0, 0.01, 0.13);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.1, 0.08), new THREE.Vector3(0, -0.06, -0.28));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.02, -0.66));

  return finalizeRig(group, 'heavy_assault_rifle');
}

export function buildBurstRifle() {
  const group = new THREE.Group();
  group.name = 'WEAPON_BURST_RIFLE';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Tactical 3-Round Burst Rifle (M16A4 Heritage): Parkerized Steel + OD Green Furniture
  addBox(body, 0.048, 0.062, 0.25, MAT.parkerized, 0, 0.015, 0, 'Upper');
  addBox(body, 0.046, 0.048, 0.21, MAT.receiver, 0, -0.03, 0.02, 'Lower');
  addCyl(body, 0.028, 0.028, 0.28, MAT.odGreenPolymer, 0, 0.015, -0.26, 'Handguard', true);
  const topRail = createPicatinnyRail(0.24, 12, MAT.steelDark);
  topRail.position.set(0, 0.05, 0);
  body.add(topRail);
  // Iconic M16A4/Burst carry handle bridge
  addBox(body, 0.028, 0.035, 0.03, MAT.parkerized, 0, 0.065, 0.09, 'CarryPillarR');
  addBox(body, 0.028, 0.035, 0.03, MAT.parkerized, 0, 0.065, -0.09, 'CarryPillarF');
  addBox(body, 0.03, 0.015, 0.22, MAT.parkerized, 0, 0.085, 0, 'CarryHandle');
  const grip = createErgonomicPistolGrip(0.112, MAT.polymer);
  grip.position.set(0, -0.088, 0.082);
  body.add(grip);
  addBox(body, 0.05, 0.052, 0.075, MAT.parkerized, 0, -0.04, -0.05, 'MagWell');
  addReceiverDetails(body, 0, 0.01, 0, 0.048, 0.23);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.012, 0.012, 0.26, MAT.bluedSteel, 0, 0.015, -0.52, 'Barrel', true);
  const fsp = addBox(barrel, 0.014, 0.055, 0.04, MAT.steelDark, 0, 0.045, -0.45, 'FSP');
  fsp.rotation.x = -0.15;
  const flashHider = createMuzzleBrake(MAT.darkSteel);
  flashHider.position.set(0, 0.015, -0.66);
  barrel.add(flashHider);
  const ag = createAngledGrip(MAT.polymer);
  ag.position.set(0, -0.015, -0.28);
  barrel.add(ag);
  group.add(barrel);

  const optic = createScopeSight(MAT.receiver);
  optic.scale.set(0.8, 0.8, 0.7);
  optic.position.set(0, 0.092, 0);
  group.add(optic);

  const mag = createCurvedMag(0.026, 0.15, 0.062, 0.15, MAT.parkerized);
  mag.position.set(0, -0.05, -0.05);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.04, 0.012, 0.03, MAT.steelDark, 0, 0.042, 0.12, 'ChargingHandle');
  addBox(bolt, 0.05, 0.018, 0.065, MAT.stainlessMatch, 0.002, 0.015, -0.01, 'DustCover');
  group.add(bolt);

  const stock = createStandardStock(0.24, MAT.odGreenPolymer);
  stock.position.set(0, 0.005, 0.12);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.08), new THREE.Vector3(0, -0.03, -0.28));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.015, -0.7));

  return finalizeRig(group, 'burst_rifle');
}

export function buildPrecisionRifle() {
  const group = new THREE.Group();
  group.name = 'WEAPON_PRECISION_RIFLE';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Marksman DMR: Billet Anodized Graphite + Matte Slate Lower + Stainless Match Barrel
  addBox(body, 0.05, 0.062, 0.28, MAT.anodizedAluminum, 0, 0.015, 0, 'Upper');
  addBox(body, 0.048, 0.048, 0.24, MAT.polymerSlate, 0, -0.03, 0.02, 'Lower');
  addBox(body, 0.046, 0.052, 0.34, MAT.anodizedAluminum, 0, 0.015, -0.31, 'FreeFloatHandguard');
  for (let i = 0; i < 5; i++) {
    addBox(body, 0.05, 0.012, 0.035, MAT.steelDark, 0, 0.018, -0.18 - i * 0.055, `MLokSlot_${i}`);
  }
  const topRail = createPicatinnyRail(0.6, 28, MAT.steelDark);
  topRail.position.set(0, 0.05, -0.16);
  body.add(topRail);
  const grip = createErgonomicPistolGrip(0.116, MAT.polymer);
  grip.position.set(0, -0.092, 0.092);
  body.add(grip);
  addBox(body, 0.052, 0.05, 0.08, MAT.parkerized, 0, -0.04, -0.05, 'MagWell');
  addReceiverDetails(body, 0, 0.01, 0, 0.05, 0.26);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.013, 0.013, 0.28, MAT.stainlessMatch, 0, 0.015, -0.61, 'MatchBarrel', true);
  const supp = createSuppressor(0.02, 0.18, MAT.parkerized);
  supp.position.set(0, 0.015, -0.82);
  barrel.add(supp);
  const ag = createAngledGrip(MAT.polymer);
  ag.position.set(0, -0.015, -0.32);
  barrel.add(ag);
  group.add(barrel);

  const optic = createScopeSight(MAT.receiver);
  optic.position.set(0, 0.054, 0.02);
  group.add(optic);

  const mag = createCurvedMag(0.028, 0.12, 0.072, 0.02, MAT.polymer);
  mag.position.set(0, -0.045, -0.05);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.052, 0.02, 0.075, MAT.stainlessMatch, 0.002, 0.015, -0.01, 'Bolt');
  addBox(bolt, 0.042, 0.012, 0.03, MAT.gunmetal, 0, 0.042, 0.13, 'ChargingHandle');
  group.add(bolt);

  const stock = createStandardStock(0.26, MAT.polymerSlate);
  addBox(stock, 0.052, 0.035, 0.14, MAT.polymer, 0, 0.025, 0.12, 'CheekRiser');
  stock.position.set(0, 0.005, 0.14);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.1, 0.09), new THREE.Vector3(0, -0.03, -0.32));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.015, -0.92));

  return finalizeRig(group, 'precision_rifle');
}

export function buildHeavyRifle() {
  const group = new THREE.Group();
  group.name = 'WEAPON_HEAVY_RIFLE';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Classic Battle Rifle (G3 / FAL heritage): Parkerized Steel Receiver + Oiled Walnut Furniture
  addBox(body, 0.054, 0.068, 0.3, MAT.parkerized, 0, 0.018, 0, 'Receiver');
  addBox(body, 0.05, 0.045, 0.24, MAT.steelDark, 0, -0.03, 0.03, 'TriggerPack');
  addBox(body, 0.052, 0.058, 0.3, MAT.walnutOiled, 0, 0.01, -0.3, 'WoodHandguard');
  addBox(body, 0.056, 0.062, 0.02, MAT.bluedSteel, 0, 0.01, -0.16, 'BandRear');
  addBox(body, 0.056, 0.062, 0.02, MAT.bluedSteel, 0, 0.01, -0.44, 'BandFront');
  const topRail = createPicatinnyRail(0.26, 12, MAT.steelDark);
  topRail.position.set(0, 0.056, 0);
  body.add(topRail);
  const grip = addBox(body, 0.04, 0.115, 0.05, MAT.walnutOiled, 0, -0.09, 0.1, 'WoodGrip');
  grip.rotation.x = 0.3;
  addGripTexture(body, 0, -0.09, 0.1, 0.041, 0.07, 0.038);
  addBox(body, 0.052, 0.045, 0.085, MAT.parkerized, 0, -0.035, -0.06, 'MagWell');
  addReceiverDetails(body, 0, 0.01, 0, 0.054, 0.28);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.014, 0.014, 0.28, MAT.bluedSteel, 0, 0.018, -0.58, 'Barrel', true);
  addCyl(barrel, 0.01, 0.01, 0.26, MAT.gunmetal, 0, 0.045, -0.3, 'CockingTube', true);
  addBox(barrel, 0.02, 0.045, 0.03, MAT.parkerized, 0, 0.035, -0.45, 'GasBlock');
  const brake = createMuzzleBrake(MAT.bluedSteel);
  brake.position.set(0, 0.018, -0.73);
  barrel.add(brake);
  group.add(barrel);

  const optic = createReflexSight(MAT.receiver);
  optic.position.set(0, 0.06, 0.02);
  group.add(optic);

  const mag = createCurvedMag(0.03, 0.16, 0.078, 0.0, MAT.bluedSteel);
  mag.position.set(0, -0.05, -0.06);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.006, 0.006, 0.03, MAT.knurledSteel, -0.025, 0.045, -0.38, 'ChargingHandle', false);
  addBox(bolt, 0.056, 0.02, 0.075, MAT.stainlessMatch, 0.002, 0.018, -0.02, 'EjectionPort');
  group.add(bolt);

  // Sculpted oiled walnut battle rifle buttstock
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const woodStock = createClassicWoodStock(0.26, MAT.walnutOiled, MAT.rubber);
  woodStock.position.set(0, 0.0, 0.145);
  stock.add(woodStock);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.1), new THREE.Vector3(0, -0.02, -0.3));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.78));

  return finalizeRig(group, 'heavy_rifle');
}

export function buildLightweightSmg() {
  const group = new THREE.Group();
  group.name = 'WEAPON_LIGHTWEIGHT_SMG';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Ultra-Light CQB PDW: Matte Black Polymer + Graphite Anodized Upper + Steel Rails
  addBox(body, 0.044, 0.062, 0.22, MAT.anodizedAluminum, 0, 0.02, 0, 'Receiver');
  addBox(body, 0.042, 0.042, 0.18, MAT.polymer, 0, -0.025, 0.01, 'Lower');
  const topRail = createPicatinnyRail(0.2, 10, MAT.steelDark);
  topRail.position.set(0, 0.055, 0);
  body.add(topRail);
  const grip = addBox(body, 0.038, 0.115, 0.048, MAT.polymer, 0, -0.085, 0.01, 'GripMagWell');
  grip.rotation.x = 0.15;
  addGripTexture(body, 0, -0.085, 0.01, 0.039, 0.075, 0.038);
  const fg = createForegrip(MAT.polymer);
  fg.position.set(0, -0.02, -0.08);
  body.add(fg);
  addReceiverDetails(body, 0, 0.01, 0, 0.044, 0.2);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.011, 0.011, 0.08, MAT.bluedSteel, 0, 0.02, -0.14, 'Barrel', true);
  const brake = createMuzzleBrake(MAT.parkerized);
  brake.scale.set(0.85, 0.85, 0.85);
  brake.position.set(0, 0.02, -0.19);
  barrel.add(brake);
  const laser = createTacticalLaser(MAT.polymerSlate, MAT.steelDark);
  laser.position.set(0.028, 0.02, -0.07);
  barrel.add(laser);
  group.add(barrel);

  const optic = createReflexSight(MAT.receiver);
  optic.scale.set(0.85, 0.85, 0.85);
  optic.position.set(0, 0.058, 0.01);
  group.add(optic);

  const mag = createCurvedMag(0.024, 0.16, 0.036, 0.0, MAT.bluedSteel);
  mag.position.set(0, -0.1, 0.015);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.006, 0.006, 0.025, MAT.knurledSteel, -0.028, 0.035, -0.06, 'ChargingHandle', false);
  addBox(bolt, 0.046, 0.018, 0.055, MAT.stainlessMatch, 0.002, 0.02, 0.01, 'EjectionPort');
  group.add(bolt);

  const stock = createFoldedStock(0.18, MAT.steelDark);
  stock.position.set(0, 0.01, 0.11);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.01), new THREE.Vector3(0, -0.06, -0.08));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.02, -0.22));

  return finalizeRig(group, 'lightweight_smg');
}

export function buildSuppressedSmg() {
  const group = new THREE.Group();
  group.name = 'WEAPON_SUPPRESSED_SMG';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Honey Badger / MP5SD Spec-Ops SMG: FDE Tan + Coyote Bronze + Parkerized Suppressor
  addBox(body, 0.048, 0.06, 0.22, MAT.fdeTan, 0, 0.02, 0, 'Upper');
  addBox(body, 0.046, 0.045, 0.19, MAT.coyoteBrown, 0, -0.028, 0.01, 'Lower');
  addCyl(body, 0.026, 0.026, 0.16, MAT.fdeTan, 0, 0.02, -0.18, 'Handguard', true);
  for (let i = 0; i < 5; i++) {
    addCyl(body, 0.027, 0.027, 0.008, MAT.coyoteBrown, 0, 0.02, -0.12 - i * 0.028, `Rib_${i}`, true);
  }
  const topRail = createPicatinnyRail(0.34, 16, MAT.coyoteBrown);
  topRail.position.set(0, 0.054, -0.07);
  body.add(topRail);
  const grip = createErgonomicPistolGrip(0.106, MAT.fdePolymer);
  grip.position.set(0, -0.083, 0.062);
  body.add(grip);
  addBox(body, 0.048, 0.045, 0.06, MAT.coyoteBrown, 0, -0.035, -0.05, 'MagWell');
  addReceiverDetails(body, 0, 0.01, 0, 0.048, 0.2);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const supp = createSuppressor(0.022, 0.22, MAT.parkerized);
  supp.position.set(0, 0.02, -0.36);
  barrel.add(supp);
  const ag = createAngledGrip(MAT.coyoteBrown);
  ag.position.set(0, -0.01, -0.18);
  barrel.add(ag);
  const laser = createTacticalLaser(MAT.fdeTan, MAT.steelDark);
  laser.position.set(0.03, 0.02, -0.2);
  barrel.add(laser);
  group.add(barrel);

  const optic = createHoloSight(MAT.fdeTan);
  optic.scale.set(0.9, 0.9, 0.9);
  optic.position.set(0, 0.058, 0);
  group.add(optic);

  const mag = createCurvedMag(0.024, 0.16, 0.042, 0.22, MAT.fdePolymer);
  mag.position.set(0, -0.05, -0.05);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.006, 0.006, 0.025, MAT.knurledSteel, -0.025, 0.038, -0.15, 'ChargingHandle', false);
  addBox(bolt, 0.05, 0.018, 0.055, MAT.stainlessMatch, 0.002, 0.02, -0.01, 'EjectionPort');
  group.add(bolt);

  const stock = createFoldedStock(0.2, MAT.coyoteBrown);
  stock.position.set(0, 0.01, 0.11);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.06), new THREE.Vector3(0, -0.03, -0.18));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.02, -0.48));

  return finalizeRig(group, 'suppressed_smg');
}

export function buildHighCapSmg() {
  const group = new THREE.Group();
  group.name = 'WEAPON_HIGH_CAP_SMG';

  const body = new THREE.Group();
  body.name = 'BODY';
  // High-Capacity Drum SMG: Stamped Blued Steel + Parkerized Top Cover + Oiled Walnut Furniture
  addBox(body, 0.054, 0.068, 0.34, MAT.bluedSteel, 0, 0.01, -0.04, 'Receiver');
  addBox(body, 0.05, 0.04, 0.28, MAT.parkerized, 0, 0.05, -0.02, 'TopCover');
  const topRail = createPicatinnyRail(0.18, 9, MAT.steelDark);
  topRail.position.set(0, 0.074, -0.12);
  body.add(topRail);
  const grip = createErgonomicPistolGrip(0.11, MAT.walnutOiled);
  grip.position.set(0, -0.078, 0.062);
  body.add(grip);
  const fg = createForegrip(MAT.walnutOiled);
  fg.position.set(0, -0.025, -0.16);
  body.add(fg);
  addReceiverDetails(body, 0, 0.01, -0.04, 0.054, 0.32);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.012, 0.012, 0.14, MAT.bluedSteel, 0, 0.02, -0.27, 'Barrel', true);
  const brake = createMuzzleBrake(MAT.parkerized);
  brake.position.set(0, 0.02, -0.35);
  barrel.add(brake);
  group.add(barrel);

  const optic = createReflexSight(MAT.receiver);
  optic.position.set(0, 0.078, -0.12);
  group.add(optic);

  const mag = createDrumMag(0.075, 0.06, MAT.bluedSteel);
  mag.position.set(0, -0.02, -0.06);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.007, 0.007, 0.03, MAT.knurledSteel, 0.03, 0.03, -0.08, 'ChargingHandle', false);
  group.add(bolt);

  const stock = createSkeletonStock(0.22, MAT.parkerized);
  stock.position.set(0, 0.01, 0.13);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.06), new THREE.Vector3(0, -0.06, -0.16));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.02, -0.39));

  return finalizeRig(group, 'high_cap_smg');
}

export function buildBoltSniper() {
  const group = new THREE.Group();
  group.name = 'WEAPON_BOLT_SNIPER';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Tactical Chassis Sniper: OD Green Chassis + Parkerized Action + Fluted Stainless Match Barrel
  addBox(body, 0.048, 0.058, 0.56, MAT.odGreenPolymer, 0, -0.005, -0.12, 'Chassis');
  addBox(body, 0.044, 0.045, 0.24, MAT.parkerized, 0, 0.035, 0.02, 'Action');
  const topRail = createPicatinnyRail(0.32, 15, MAT.steelDark);
  topRail.position.set(0, 0.062, -0.02);
  body.add(topRail);
  const grip = createErgonomicPistolGrip(0.112, MAT.polymer);
  grip.position.set(0, -0.078, 0.122);
  body.add(grip);
  addBox(body, 0.03, 0.025, 0.04, MAT.steelDark, 0, -0.04, -0.38, 'BipodMount');
  addCyl(body, 0.008, 0.008, 0.18, MAT.gunmetal, -0.025, -0.045, -0.28, 'BipodL', true);
  addCyl(body, 0.008, 0.008, 0.18, MAT.gunmetal, 0.025, -0.045, -0.28, 'BipodR', true);
  addReceiverDetails(body, 0, 0.01, 0, 0.048, 0.24);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.015, 0.012, 0.52, MAT.stainlessMatch, 0, 0.035, -0.5, 'FlutedBarrel', true);
  const brake = createMuzzleBrake(MAT.parkerized);
  brake.scale.set(1.3, 1.3, 1.3);
  brake.position.set(0, 0.035, -0.78);
  barrel.add(brake);
  group.add(barrel);

  const optic = createScopeSight(MAT.receiver);
  optic.scale.set(1.2, 1.2, 1.3);
  optic.position.set(0, 0.066, 0);
  group.add(optic);

  const mag = createCurvedMag(0.032, 0.11, 0.085, 0.0, MAT.bluedSteel);
  mag.position.set(0, -0.04, 0.0);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.012, 0.012, 0.14, MAT.stainlessMatch, 0, 0.035, 0.04, 'BoltBody', true);
  const handle = addCyl(bolt, 0.006, 0.006, 0.045, MAT.gunmetal, 0.028, 0.025, 0.09, 'BoltHandle', false);
  handle.rotation.y = -0.3;
  addCyl(bolt, 0.012, 0.012, 0.015, MAT.polymer, 0.048, 0.02, 0.1, 'BoltKnob', false);
  group.add(bolt);

  const stock = createSkeletonStock(0.26, MAT.odGreenPolymer);
  stock.position.set(0, 0.0, 0.16);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.12), new THREE.Vector3(0, -0.03, -0.22));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.035, -0.84));

  return finalizeRig(group, 'bolt_sniper');
}

export function buildSemiAutoSniper() {
  const group = new THREE.Group();
  group.name = 'WEAPON_SEMI_AUTO_SNIPER';

  const body = new THREE.Group();
  body.name = 'BODY';
  // M110 SASS Marksman Rifle: Authentic Desert FDE Tan + Coyote Bronze + Parkerized Suppressor
  addBox(body, 0.052, 0.065, 0.3, MAT.fdeTan, 0, 0.018, 0, 'Upper');
  addBox(body, 0.05, 0.05, 0.25, MAT.coyoteBrown, 0, -0.03, 0.02, 'Lower');
  addBox(body, 0.054, 0.06, 0.36, MAT.fdeTan, 0, 0.018, -0.33, 'Handguard');
  const topRail = createPicatinnyRail(0.64, 30, MAT.coyoteBrown);
  topRail.position.set(0, 0.054, -0.17);
  body.add(topRail);
  const grip = createErgonomicPistolGrip(0.116, MAT.coyoteBrown);
  grip.position.set(0, -0.092, 0.102);
  body.add(grip);
  addBox(body, 0.054, 0.052, 0.088, MAT.coyoteBrown, 0, -0.04, -0.05, 'MagWell');
  addReceiverDetails(body, 0, 0.01, 0, 0.052, 0.28);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.014, 0.014, 0.24, MAT.bluedSteel, 0, 0.018, -0.62, 'Barrel', true);
  const supp = createSuppressor(0.022, 0.22, MAT.parkerized);
  supp.position.set(0, 0.018, -0.82);
  barrel.add(supp);
  const laser = createTacticalLaser(MAT.fdeTan, MAT.steelDark);
  laser.position.set(0, 0.068, -0.42);
  barrel.add(laser);
  group.add(barrel);

  const optic = createScopeSight(MAT.coyoteBrown);
  optic.scale.set(1.15, 1.15, 1.2);
  optic.position.set(0, 0.057, 0);
  group.add(optic);

  const mag = createCurvedMag(0.032, 0.14, 0.082, 0.0, MAT.fdePolymer);
  mag.position.set(0, -0.05, -0.05);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.054, 0.022, 0.08, MAT.stainlessMatch, 0.002, 0.018, -0.01, 'BoltCarrier');
  addBox(bolt, 0.044, 0.012, 0.03, MAT.steelDark, 0, 0.045, 0.14, 'ChargingHandle');
  group.add(bolt);

  const stock = createStandardStock(0.28, MAT.fdePolymer);
  stock.position.set(0, 0.005, 0.15);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.1, 0.1), new THREE.Vector3(0, -0.03, -0.3));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.94));

  return finalizeRig(group, 'semi_auto_sniper');
}

export function buildHeavySniper() {
  const group = new THREE.Group();
  group.name = 'WEAPON_HEAVY_SNIPER';

  const body = new THREE.Group();
  body.name = 'BODY';
  // .50 BMG Anti-Materiel Sniper: Heavy Parkerized Steel + Gunmetal + Blued Barrel
  addBox(body, 0.068, 0.085, 0.65, MAT.parkerized, 0, 0.02, -0.12, 'MassiveReceiver');
  for (let i = 0; i < 6; i++) {
    addBox(body, 0.07, 0.02, 0.04, MAT.steelDark, 0, 0.025, -0.2 - i * 0.06, `Vent_${i}`);
  }
  const topRail = createPicatinnyRail(0.55, 26, MAT.steelDark);
  topRail.position.set(0, 0.068, -0.1);
  body.add(topRail);
  addBox(body, 0.035, 0.04, 0.12, MAT.gunmetal, 0.045, 0.075, -0.25, 'CarryHandle');
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.083, 0.142);
  body.add(grip);
  addBox(body, 0.062, 0.06, 0.13, MAT.steelDark, 0, -0.04, -0.04, 'MagWell');
  addReceiverDetails(body, 0, 0.02, -0.05, 0.068, 0.5);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.02, 0.018, 0.5, MAT.bluedSteel, 0, 0.025, -0.68, 'Heavy50Barrel', true);
  const arrowhead = addBox(barrel, 0.08, 0.06, 0.11, MAT.parkerized, 0, 0.025, -0.95, 'ArrowheadBrake');
  arrowhead.rotation.y = Math.PI / 4;
  group.add(barrel);

  const optic = createScopeSight(MAT.receiver);
  optic.scale.set(1.3, 1.3, 1.4);
  optic.position.set(0, 0.071, 0.02);
  group.add(optic);

  const mag = createCurvedMag(0.038, 0.14, 0.12, 0.0, MAT.bluedSteel);
  mag.position.set(0, -0.06, -0.04);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.07, 0.03, 0.12, MAT.stainlessMatch, 0.002, 0.025, -0.02, 'GiantBolt');
  addCyl(bolt, 0.008, 0.008, 0.045, MAT.knurledSteel, 0.045, 0.025, -0.02, 'ChargingHandle', false);
  group.add(bolt);

  const stock = createStandardStock(0.24, MAT.polymer);
  stock.position.set(0, 0.01, 0.2);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.14), new THREE.Vector3(0, -0.04, -0.25));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.025, -1.02));

  return finalizeRig(group, 'heavy_sniper');
}

export function buildScoutSniper() {
  const group = new THREE.Group();
  group.name = 'WEAPON_SCOUT_SNIPER';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Steyr Scout Featherweight Sniper: Matte Slate Polymer Stock + Blued Action + Integrated Bipod
  addBox(body, 0.044, 0.055, 0.62, MAT.polymerSlate, 0, -0.005, -0.1, 'PolymerStock');
  addBox(body, 0.05, 0.035, 0.32, MAT.polymer, 0, -0.015, -0.24, 'FoldedBipodLegs');
  addBox(body, 0.042, 0.04, 0.22, MAT.bluedSteel, 0, 0.03, 0.04, 'Receiver');
  const topRail = createPicatinnyRail(0.38, 18, MAT.steelDark);
  topRail.position.set(0, 0.052, -0.08);
  body.add(topRail);
  const grip = createErgonomicPistolGrip(0.104, MAT.polymer);
  grip.position.set(0, -0.064, 0.142);
  grip.rotation.x = 0.10;
  body.add(grip);
  addReceiverDetails(body, 0, 0.01, 0, 0.044, 0.22);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.012, 0.01, 0.36, MAT.stainlessMatch, 0, 0.03, -0.52, 'LightBarrel', true);
  const supp = createSuppressor(0.018, 0.15, MAT.parkerized);
  supp.position.set(0, 0.03, -0.75);
  barrel.add(supp);
  group.add(barrel);

  const optic = createScopeSight(MAT.receiver);
  optic.scale.set(0.95, 0.95, 1.0);
  optic.position.set(0, 0.055, -0.12);
  group.add(optic);

  const mag = createCurvedMag(0.028, 0.08, 0.07, 0.0, MAT.polymer);
  mag.position.set(0, -0.035, 0.02);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.01, 0.01, 0.12, MAT.stainlessMatch, 0, 0.03, 0.06, 'Bolt', true);
  addCyl(bolt, 0.005, 0.005, 0.035, MAT.gunmetal, 0.022, 0.02, 0.1, 'Handle', false);
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.046, 0.11, 0.08, MAT.rubber, 0, -0.01, 0.24, 'Buttpad');
  addBox(stock, 0.03, 0.08, 0.07, MAT.polymer, 0, -0.04, 0.19, 'SpareMagInStock');
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.07, 0.14), new THREE.Vector3(0, -0.02, -0.2));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.03, -0.83));

  return finalizeRig(group, 'scout_sniper');
}

export function buildAutoShotgun() {
  const group = new THREE.Group();
  group.name = 'WEAPON_AUTO_SHOTGUN';

  const body = new THREE.Group();
  body.name = 'BODY';
  // AA-12 / Saiga Drum Auto Shotgun: Matte Polymer Shell + Parkerized Steel Hardware
  addBox(body, 0.062, 0.095, 0.42, MAT.polymerSlate, 0, 0.015, -0.04, 'BoxyReceiver');
  addBox(body, 0.058, 0.065, 0.24, MAT.polymer, 0, 0.01, -0.36, 'Handguard');
  addBox(body, 0.036, 0.055, 0.34, MAT.parkerized, 0, 0.085, -0.06, 'SightBridge');
  const grip = createErgonomicPistolGrip(0.116, MAT.polymer);
  grip.position.set(0, -0.083, 0.102);
  body.add(grip);
  addReceiverDetails(body, 0, 0.015, -0.04, 0.062, 0.38);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.018, 0.018, 0.2, MAT.bluedSteel, 0, 0.03, -0.54, 'Barrel', true);
  addCyl(barrel, 0.014, 0.014, 0.18, MAT.gunmetal, 0, 0.0, -0.52, 'GasTube', true);
  const choke = createMuzzleBrake(MAT.darkSteel);
  choke.scale.set(1.3, 1.3, 1.2);
  choke.position.set(0, 0.03, -0.65);
  barrel.add(choke);
  group.add(barrel);

  const optic = createIronSights(MAT.parkerized);
  optic.position.set(0, 0.115, -0.06);
  group.add(optic);

  const mag = createDrumMag(0.095, 0.075, MAT.polymer);
  mag.position.set(0, -0.03, -0.08);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.064, 0.025, 0.08, MAT.stainlessMatch, 0.002, 0.03, -0.04, 'Bolt');
  addCyl(bolt, 0.008, 0.008, 0.035, MAT.knurledSteel, 0, 0.065, -0.18, 'TopChargingHandle', true);
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.06, 0.12, 0.22, MAT.polymerSlate, 0, 0.0, 0.26, 'IntegralStock');
  addBox(stock, 0.062, 0.125, 0.03, MAT.rubber, 0, 0.0, 0.38, 'Buttpad');
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.1), new THREE.Vector3(0, -0.03, -0.36));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.03, -0.7));

  return finalizeRig(group, 'auto_shotgun');
}

export function buildDoubleBarrelShotgun() {
  const group = new THREE.Group();
  group.name = 'WEAPON_DOUBLE_BARREL_SHOTGUN';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Classic Coach Gun: Satin Case-Hardened Receiver + Hand-Rubbed Walnut Stock + Twin Blued Barrels
  addBox(body, 0.064, 0.055, 0.14, MAT.gunmetal, 0, 0.01, 0.02, 'BreakReceiver');
  addBox(body, 0.066, 0.03, 0.08, MAT.stainlessMatch, 0, 0.01, 0.02, 'EngravingPlate');
  addBox(body, 0.012, 0.01, 0.045, MAT.bluedSteel, 0, 0.042, 0.06, 'TopBreakLever');
  const trig = createTriggerAssembly(MAT.bluedSteel, MAT.stainlessMatch, 1.0, 0.95);
  trig.position.set(0, -0.018, 0.052);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.015, 0.014, 0.56, MAT.bluedSteel, -0.015, 0.022, -0.32, 'BarrelL', true);
  addCyl(barrel, 0.015, 0.014, 0.56, MAT.bluedSteel, 0.015, 0.022, -0.32, 'BarrelR', true);
  addBox(barrel, 0.012, 0.008, 0.55, MAT.parkerized, 0, 0.036, -0.32, 'CenterRib');
  addBox(barrel, 0.058, 0.042, 0.24, MAT.walnutCheckered, 0, -0.002, -0.18, 'WoodForend');
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addCyl(optic, 0.004, 0.004, 0.008, MAT.brass, 0, 0.042, -0.58, 'BrassBead', false);
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addCyl(mag, 0.012, 0.012, 0.065, MAT.shellHull, -0.015, 0.022, -0.06, 'ShellL', true);
  addCyl(mag, 0.012, 0.012, 0.065, MAT.shellHull, 0.015, 0.022, -0.06, 'ShellR', true);
  addCyl(mag, 0.013, 0.013, 0.018, MAT.brass, -0.015, 0.022, -0.025, 'BrassL', true);
  addCyl(mag, 0.013, 0.013, 0.018, MAT.brass, 0.015, 0.022, -0.025, 'BrassR', true);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.05, 0.02, 0.03, MAT.stainlessMatch, 0, 0.02, -0.03, 'EjectorBlock');
  group.add(bolt);

  // Sculpted drop-comb American Walnut coach gun stock
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const coachStock = createClassicWoodStock(0.32, MAT.walnutOiled, MAT.rubber);
  coachStock.position.set(0, -0.006, 0.085);
  stock.add(coachStock);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.05, 0.14), new THREE.Vector3(0, -0.02, -0.18));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.022, -0.62));

  return finalizeRig(group, 'double_barrel_shotgun');
}

export function buildTacticalShotgun() {
  const group = new THREE.Group();
  group.name = 'WEAPON_TACTICAL_SHOTGUN';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Mossberg 590A1 / Tactical Breacher: Parkerized Steel + Heatshield + Realistic Crimson Shell Saddle
  addBox(body, 0.052, 0.068, 0.26, MAT.parkerized, 0, 0.018, 0, 'Receiver');
  const topRail = createPicatinnyRail(0.22, 10, MAT.steelDark);
  topRail.position.set(0, 0.056, 0);
  body.add(topRail);
  addBox(body, 0.008, 0.055, 0.16, MAT.polymer, -0.03, 0.015, 0, 'SideSaddle');
  for (let i = 0; i < 5; i++) {
    addCyl(body, 0.009, 0.009, 0.055, MAT.shellHull, -0.038, 0.018, -0.06 + i * 0.03, `SaddleShell_${i}`, false);
    addCyl(body, 0.0095, 0.0095, 0.015, MAT.brass, -0.038, -0.008, -0.06 + i * 0.03, `SaddleBrass_${i}`, false);
  }
  const grip = createErgonomicPistolGrip(0.112, MAT.polymer);
  grip.position.set(0, -0.078, 0.102);
  body.add(grip);
  addReceiverDetails(body, 0, 0.015, 0, 0.052, 0.24);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.015, 0.015, 0.48, MAT.bluedSteel, 0, 0.032, -0.36, 'Barrel', true);
  addCyl(barrel, 0.013, 0.013, 0.45, MAT.parkerized, 0, -0.002, -0.35, 'MagTube', true);
  addCyl(barrel, 0.018, 0.018, 0.36, MAT.steelDark, 0, 0.036, -0.31, 'HeatShield', true);
  const breacher = createMuzzleBrake(MAT.parkerized);
  breacher.scale.set(1.2, 1.2, 1.2);
  breacher.position.set(0, 0.032, -0.62);
  barrel.add(breacher);
  group.add(barrel);

  const optic = createHoloSight(MAT.receiver);
  optic.scale.set(0.9, 0.9, 0.9);
  optic.position.set(0, 0.06, 0.01);
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addBox(mag, 0.028, 0.01, 0.07, MAT.stainlessMatch, 0, -0.015, -0.02, 'ShellLifter');
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.024, 0.024, 0.18, MAT.polymer, 0, -0.002, -0.28, 'PumpForend', true);
  for (let i = 0; i < 6; i++) {
    addCyl(bolt, 0.026, 0.026, 0.008, MAT.rubber, 0, -0.002, -0.21 - i * 0.025, `PumpRib_${i}`, true);
  }
  addBox(bolt, 0.03, 0.025, 0.14, MAT.olive, 0, -0.03, -0.28, 'PumpStrap');
  group.add(bolt);

  const stock = createStandardStock(0.24, MAT.polymer);
  stock.position.set(0, 0.005, 0.13);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.1), new THREE.Vector3(0, -0.02, -0.28));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.032, -0.66));

  return finalizeRig(group, 'tactical_shotgun');
}

export function buildHeavyShotgun() {
  const group = new THREE.Group();
  group.name = 'WEAPON_HEAVY_SHOTGUN';

  const body = new THREE.Group();
  body.name = 'BODY';
  // KS-23 / Six12 Revolving Heavy Slug Shotgun: Parkerized Steel Frame + Fluted Blued Cylinder + Walnut Furniture
  addBox(body, 0.068, 0.085, 0.34, MAT.parkerized, 0, 0.02, -0.04, 'Frame');
  const topRail = createPicatinnyRail(0.42, 20, MAT.steelDark);
  topRail.position.set(0, 0.066, -0.12);
  body.add(topRail);
  const grip = createErgonomicPistolGrip(0.116, MAT.walnutOiled);
  grip.position.set(0, -0.083, 0.102);
  body.add(grip);
  addReceiverDetails(body, 0, 0.02, -0.04, 0.068, 0.3);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.02, 0.02, 0.38, MAT.bluedSteel, 0, 0.03, -0.38, 'HeavySlugBarrel', true);
  addBox(barrel, 0.056, 0.06, 0.24, MAT.polymer, 0, 0.015, -0.32, 'Shroud');
  const fg = createForegrip(MAT.walnutOiled);
  fg.position.set(0, -0.025, -0.32);
  barrel.add(fg);
  const brake = createMuzzleBrake(MAT.parkerized);
  brake.scale.set(1.4, 1.4, 1.3);
  brake.position.set(0, 0.03, -0.59);
  barrel.add(brake);
  group.add(barrel);

  const optic = createReflexSight(MAT.receiver);
  optic.position.set(0, 0.07, 0);
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addCyl(mag, 0.048, 0.048, 0.11, MAT.bluedSteel, 0, 0, 0, 'RevolvingCylinder', true);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    addCyl(mag, 0.012, 0.012, 0.112, MAT.darkSteel, Math.cos(angle) * 0.028, Math.sin(angle) * 0.028, 0, `Chamber_${i}`, true);
  }
  mag.position.set(0, 0.01, -0.06);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addCyl(bolt, 0.008, 0.008, 0.035, MAT.knurledSteel, -0.04, 0.035, -0.18, 'ActionRelease', false);
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const heavyWood = createClassicWoodStock(0.24, MAT.walnutOiled, MAT.rubber);
  heavyWood.position.set(0, 0.004, 0.13);
  stock.add(heavyWood);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.1), new THREE.Vector3(0, -0.06, -0.32));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.03, -0.64));

  return finalizeRig(group, 'heavy_shotgun');
}

export function buildPistol() {
  const group = new THREE.Group();
  group.name = 'WEAPON_PISTOL';

  // CAD-grade Spec-Ops Service Sidearm: FDE Polymer Frame + Tenifer Nitride Slide + Curved Trigger
  const body = new THREE.Group();
  body.name = 'BODY';
  const frame = createPistolFrame(0.185, 0.105, MAT.fdePolymer, MAT.steelDark);
  frame.position.set(0, -0.002, -0.022);
  body.add(frame);
  const rail = createPicatinnyRail(0.055, 3, MAT.fdePolymer);
  rail.rotation.z = Math.PI;
  rail.position.set(0, -0.016, -0.075);
  body.add(rail);
  addGripTexture(body, 0, -0.06, 0.045, 0.033, 0.062, 0.032);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.0075, 0.0075, 0.16, MAT.stainlessMatch, 0, 0.018, -0.032, 'Barrel', true);
  const light = createTacticalLaser(MAT.polymer, MAT.steelDark);
  light.scale.set(0.72, 0.72, 0.72);
  light.position.set(0, -0.026, -0.076);
  barrel.add(light);
  group.add(barrel);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const slide = createPistolSlide(0.185, 0.032, 0.031, MAT.teniferSlide, MAT.stainlessMatch, { frontSerrations: true });
  slide.position.set(0, 0.018, -0.022);
  bolt.add(slide);
  group.add(bolt);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.018, 0.007, 0.011, MAT.parkerized, 0, 0.037, 0.060, 'RearSight');
  addBox(optic, 0.006, 0.007, 0.010, MAT.parkerized, 0, 0.037, -0.102, 'FrontSight');
  group.add(optic);

  const mag = createCurvedMag(0.024, 0.105, 0.036, 0.0, MAT.bluedSteel);
  mag.rotation.x = 0.22;
  mag.position.set(0, -0.065, 0.045);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.030, 0.011, 0.022, MAT.fdePolymer, 0, -0.002, 0.078, 'Beavertail');
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.06, 0.045), new THREE.Vector3(-0.015, -0.065, 0.035));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.13));

  return finalizeRig(group, 'pistol');
}

export function buildHeavyPistol() {
  const group = new THREE.Group();
  group.name = 'WEAPON_HEAVY_PISTOL';

  // CAD-grade High-Caliber Match Pistol: Brushed Stainless Frame + Blued Heavy Slide + Walnut Grip Panels
  const body = new THREE.Group();
  body.name = 'BODY';
  const frame = createPistolFrame(0.220, 0.112, MAT.stainlessMatch, MAT.steelDark);
  frame.position.set(0, -0.002, -0.032);
  body.add(frame);
  const gripPanel = addBox(body, 0.040, 0.088, 0.046, MAT.walnutCheckered, 0, -0.064, 0.052, 'WalnutGripPanels');
  gripPanel.rotation.x = 0.2;
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addBox(barrel, 0.034, 0.032, 0.14, MAT.bluedSteel, 0, 0.022, -0.09, 'HeavyShroudBarrel');
  const rail = createPicatinnyRail(0.11, 5, MAT.steelDark);
  rail.position.set(0, 0.041, -0.09);
  barrel.add(rail);
  const comp = createMuzzleBrake(MAT.parkerized);
  comp.position.set(0, 0.022, -0.18);
  barrel.add(comp);
  group.add(barrel);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const slide = createPistolSlide(0.140, 0.038, 0.034, MAT.bluedSteel, MAT.stainlessMatch);
  slide.position.set(0, 0.022, 0.016);
  bolt.add(slide);
  group.add(bolt);

  const optic = createReflexSight(MAT.receiver);
  optic.scale.set(0.7, 0.7, 0.7);
  optic.position.set(0, 0.044, -0.06);
  group.add(optic);

  const mag = createCurvedMag(0.028, 0.115, 0.044, 0.0, MAT.bluedSteel);
  mag.rotation.x = 0.2;
  mag.position.set(0, -0.07, 0.05);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.01, 0.02, 0.02, MAT.gunmetal, 0, 0.022, 0.095, 'ExternalHammer');
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.068, 0.05), new THREE.Vector3(-0.018, -0.072, 0.04));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.024, -0.22));

  return finalizeRig(group, 'heavy_pistol');
}

export function buildBurstPistol() {
  const group = new THREE.Group();
  group.name = 'WEAPON_BURST_PISTOL';

  // CAD-grade Beretta 93R Burst Machine Pistol: Parkerized Frame + Blued Slide + Folding Front Grip
  const body = new THREE.Group();
  body.name = 'BODY';
  const frame = createPistolFrame(0.205, 0.106, MAT.parkerized, MAT.steelDark);
  frame.position.set(0, -0.002, -0.026);
  body.add(frame);
  const gripPanel = addBox(body, 0.037, 0.082, 0.042, MAT.walnutOiled, 0, -0.058, 0.048, 'WalnutGrip');
  gripPanel.rotation.x = 0.22;
  const frontGrip = addBox(body, 0.018, 0.075, 0.022, MAT.steelDark, 0, -0.055, -0.065, 'FoldingFrontGrip');
  frontGrip.rotation.x = -0.3;
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.0085, 0.0085, 0.2, MAT.stainlessMatch, 0, 0.02, -0.06, 'ExposedBarrel', true);
  const comp = createMuzzleBrake(MAT.bluedSteel);
  comp.scale.set(0.85, 0.85, 1.1);
  comp.position.set(0, 0.02, -0.17);
  barrel.add(comp);
  group.add(barrel);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const slide = createPistolSlide(0.190, 0.035, 0.030, MAT.bluedSteel, MAT.stainlessMatch);
  slide.position.set(0, 0.019, -0.022);
  bolt.add(slide);
  addBox(bolt, 0.038, 0.009, 0.024, MAT.gunmetal, -0.018, 0.018, 0.05, 'FireSelector');
  group.add(bolt);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.018, 0.007, 0.011, MAT.parkerized, 0, 0.038, 0.062, 'RearSight');
  addBox(optic, 0.006, 0.007, 0.010, MAT.parkerized, 0, 0.038, -0.108, 'FrontSight');
  group.add(optic);

  const mag = createCurvedMag(0.024, 0.145, 0.036, 0.0, MAT.bluedSteel);
  mag.rotation.x = 0.22;
  mag.position.set(0, -0.08, 0.048);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.02, 0.02, 0.025, MAT.steelDark, 0, -0.1, 0.065, 'StockLug');
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.06, 0.045), new THREE.Vector3(0, -0.06, -0.065));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.02, -0.21));

  return finalizeRig(group, 'burst_pistol');
}

export function buildMachinePistol() {
  const group = new THREE.Group();
  group.name = 'WEAPON_MACHINE_PISTOL';

  // CAD-grade Full-Auto Machine Pistol: Matte Polymer Frame + Ported Tenifer Slide + 33-Round Mag
  const body = new THREE.Group();
  body.name = 'BODY';
  const frame = createPistolFrame(0.185, 0.106, MAT.polymer, MAT.steelDark);
  frame.position.set(0, -0.002, -0.022);
  body.add(frame);
  addGripTexture(body, 0, -0.06, 0.045, 0.033, 0.062, 0.032);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.008, 0.008, 0.18, MAT.bluedSteel, 0, 0.018, -0.04, 'ThreadedBarrel', true);
  const comp = createMuzzleBrake(MAT.parkerized);
  comp.scale.set(0.8, 0.8, 0.8);
  comp.position.set(0, 0.018, -0.135);
  barrel.add(comp);
  const laser = createTacticalLaser(MAT.polymer, MAT.steelDark);
  laser.scale.set(0.7, 0.7, 0.7);
  laser.position.set(0, -0.025, -0.08);
  barrel.add(laser);
  group.add(barrel);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const slide = createPistolSlide(0.185, 0.033, 0.031, MAT.teniferSlide, MAT.stainlessMatch, { portedTop: true });
  slide.position.set(0, 0.018, -0.022);
  bolt.add(slide);
  addCyl(bolt, 0.007, 0.007, 0.02, MAT.knurledSteel, -0.018, 0.02, 0.055, 'AutoSelectorSwitch', false);
  group.add(bolt);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.018, 0.007, 0.01, MAT.darkSteel, 0, 0.038, 0.06, 'RearSight');
  addBox(optic, 0.006, 0.007, 0.01, MAT.darkSteel, 0, 0.038, -0.10, 'FrontSight');
  group.add(optic);

  const mag = createCurvedMag(0.024, 0.18, 0.036, 0.0, MAT.polymer);
  mag.rotation.x = 0.22;
  mag.position.set(0, -0.095, 0.052);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.03, 0.015, 0.02, MAT.steelDark, 0, 0.01, 0.078, 'Backplate');
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.06, 0.045), new THREE.Vector3(-0.015, -0.065, 0.035));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.16));

  return finalizeRig(group, 'machine_pistol');
}

export function buildRevolver() {
  const group = new THREE.Group();
  group.name = 'WEAPON_REVOLVER';

  // CAD-grade Colt Python .357 Magnum: Brushed Stainless Frame + Fluted 6-Shot Cylinder + Checkered Walnut Grip
  const body = new THREE.Group();
  body.name = 'BODY';
  addBox(body, 0.032, 0.072, 0.108, MAT.stainlessMatch, 0, 0.006, 0.0, 'Frame');
  addBox(body, 0.022, 0.045, 0.072, MAT.darkSteel, 0, 0.006, -0.005, 'CylinderWindow');
  const grip = addBox(body, 0.036, 0.105, 0.048, MAT.walnutCheckered, 0, -0.065, 0.065, 'WoodGrip');
  grip.rotation.x = 0.32;
  addCyl(body, 0.007, 0.007, 0.038, MAT.brass, 0, -0.05, 0.06, 'GripMedallion', false);
  const trig = createTriggerAssembly(MAT.stainlessMatch, MAT.bluedSteel, 0.88, 0.88);
  trig.position.set(0, -0.028, 0.024);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addCyl(barrel, 0.012, 0.012, 0.18, MAT.stainlessMatch, 0, 0.028, -0.14, 'Barrel', true);
  addBox(barrel, 0.02, 0.018, 0.175, MAT.stainlessMatch, 0, 0.01, -0.14, 'Underlug');
  addBox(barrel, 0.014, 0.012, 0.18, MAT.stainlessMatch, 0, 0.042, -0.14, 'VentRib');
  for (let i = 0; i < 4; i++) {
    addBox(barrel, 0.016, 0.006, 0.02, MAT.darkSteel, 0, 0.041, -0.07 - i * 0.04, `RibVent_${i}`);
  }
  group.add(barrel);

  // CAD fluted 6-chamber cylinder with brass cartridge rims
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  const cylAsm = createRevolverCylinder(0.025, 0.060, MAT.stainlessMatch);
  mag.add(cylAsm);
  mag.position.set(0, 0.008, -0.005);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  const hammer = addBox(bolt, 0.01, 0.025, 0.025, MAT.bluedSteel, 0, 0.035, 0.055, 'HammerSpur');
  hammer.rotation.x = -0.3;
  group.add(bolt);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.018, 0.008, 0.015, MAT.bluedSteel, 0, 0.046, 0.04, 'RearNotch');
  addBox(optic, 0.006, 0.012, 0.018, MAT.bluedSteel, 0, 0.052, -0.215, 'FrontRamp');
  group.add(optic);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.036, 0.014, 0.048, MAT.steelDark, 0, -0.114, 0.08, 'GripPommel');
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.065, 0.065), new THREE.Vector3(-0.015, -0.07, 0.055));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.028, -0.24));

  return finalizeRig(group, 'revolver');
}

export function buildExperimental() {
  const group = new THREE.Group();
  group.name = 'WEAPON_EXPERIMENTAL';

  const body = new THREE.Group();
  body.name = 'BODY';
  // Prototype Gauss Rifle: Industrial Bead-Blasted Alloy + Charcoal Polymer + Copper Induction Coils
  addBox(body, 0.062, 0.085, 0.36, MAT.anodizedAluminum, 0, 0.015, -0.02, 'Chassis');
  addBox(body, 0.066, 0.03, 0.28, MAT.polymerSlate, 0, 0.02, -0.02, 'SidePanel');
  addBox(body, 0.068, 0.01, 0.3, MAT.copper, 0, 0.02, -0.02, 'CopperBusbar');
  const topRail = createPicatinnyRail(0.32, 15, MAT.steelDark);
  topRail.position.set(0, 0.062, -0.02);
  body.add(topRail);
  const grip = createErgonomicPistolGrip(0.112, MAT.polymer);
  grip.position.set(0, -0.083, 0.082);
  body.add(grip);
  const fg = createAngledGrip(MAT.polymer);
  fg.position.set(0, -0.03, -0.22);
  body.add(fg);
  addReceiverDetails(body, 0, 0.015, -0.02, 0.062, 0.32);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addBox(barrel, 0.052, 0.022, 0.32, MAT.anodizedAluminum, 0, 0.04, -0.35, 'UpperProng');
  addBox(barrel, 0.052, 0.022, 0.32, MAT.anodizedAluminum, 0, -0.005, -0.35, 'LowerProng');
  addBox(barrel, 0.04, 0.012, 0.28, MAT.steelDark, 0, 0.018, -0.34, 'AcceleratorTrack');
  for (let i = 0; i < 4; i++) {
    addBox(barrel, 0.058, 0.058, 0.02, MAT.copper, 0, 0.018, -0.23 - i * 0.065, `MagCoil_${i}`);
  }
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  addBox(optic, 0.048, 0.04, 0.12, MAT.receiver, 0, 0.082, 0, 'HudHousing');
  addBox(optic, 0.038, 0.028, 0.004, MAT.glass, 0, 0.082, -0.058, 'HudGlass');
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addCyl(mag, 0.026, 0.026, 0.14, MAT.parkerized, 0, -0.06, 0, 'CellCap', false);
  addCyl(mag, 0.022, 0.022, 0.1, MAT.copper, 0, -0.06, 0, 'CapacitorCore', false);
  mag.rotation.x = -0.2;
  mag.position.set(0, -0.03, -0.08);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.068, 0.025, 0.06, MAT.gunmetal, 0, 0.035, -0.1, 'CoolingSlider');
  group.add(bolt);

  const stock = createSkeletonStock(0.22, MAT.polymerSlate);
  stock.position.set(0, 0.01, 0.16);
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.09, 0.08), new THREE.Vector3(0, -0.04, -0.22));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.52));

  return finalizeRig(group, 'experimental');
}

export function buildPulseSidearm() {
  const group = new THREE.Group();
  group.name = 'WEAPON_PULSE_SIDEARM';

  // CAD-grade Industrial Prototype Sidearm: Matte Slate Polymer Frame + Alloy Emitter Rails + Copper Core
  const body = new THREE.Group();
  body.name = 'BODY';
  const frame = createPistolFrame(0.195, 0.108, MAT.polymerSlate, MAT.steelDark);
  frame.position.set(0, -0.002, -0.024);
  body.add(frame);
  addGripTexture(body, 0, -0.062, 0.048, 0.035, 0.066, 0.034);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  addBox(barrel, 0.032, 0.014, 0.15, MAT.anodizedAluminum, 0, 0.026, -0.09, 'UpperRailEmitter');
  addBox(barrel, 0.032, 0.012, 0.14, MAT.anodizedAluminum, 0, 0.002, -0.085, 'LowerRailEmitter');
  addCyl(barrel, 0.007, 0.007, 0.14, MAT.copper, 0, 0.014, -0.085, 'InductionCoreTube', true);
  group.add(barrel);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  addBox(bolt, 0.036, 0.026, 0.11, MAT.parkerized, 0, 0.022, 0.02, 'CapacitorSlide');
  group.add(bolt);

  const optic = createReflexSight(MAT.receiver);
  optic.scale.set(0.68, 0.68, 0.68);
  optic.position.set(0, 0.04, 0.02);
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  addCyl(mag, 0.016, 0.016, 0.095, MAT.parkerized, 0, -0.065, 0.048, 'BatteryCell', false);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  addBox(stock, 0.034, 0.018, 0.024, MAT.steelDark, 0, 0.008, 0.085, 'RearStabilizer');
  group.add(stock);

  const { right, left } = createHandRig(new THREE.Vector3(0, -0.062, 0.048), new THREE.Vector3(-0.015, -0.066, 0.038));
  group.add(right);
  group.add(left);
  group.add(createMuzzleOrigin(0, 0.018, -0.175));

  return finalizeRig(group, 'pulse_sidearm');
}

export const LEGACY_WEAPON_BUILDERS = {
  heavy_assault_rifle: buildHeavyAssaultRifle,
  burst_rifle: buildBurstRifle,
  precision_rifle: buildPrecisionRifle,
  heavy_rifle: buildHeavyRifle,
  lightweight_smg: buildLightweightSmg,
  suppressed_smg: buildSuppressedSmg,
  high_cap_smg: buildHighCapSmg,
  precision_bolt_sniper: buildBoltSniper,
  semi_auto_sniper: buildSemiAutoSniper,
  heavy_marksman_rifle: buildHeavySniper,
  compact_shotgun: buildDoubleBarrelShotgun,
  combat_shotgun: buildAutoShotgun,
  tactical_shotgun: buildTacticalShotgun,
  defensive_shotgun: buildHeavyShotgun,
  service_pistol: buildPistol,
  heavy_pistol: buildHeavyPistol,
  fast_draw_pistol: buildRevolver,
  suppressed_pistol: buildBurstPistol,
  plasma_rifle: buildExperimental,
  pulse_smg: buildMachinePistol,
  energy_marksman_rifle: buildScoutSniper,
  pulse_sidearm: buildPulseSidearm,
};
