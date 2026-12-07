import * as THREE from 'three';
import type { WeaponViewmodelRig } from '../ProceduralModels';
import {
  addReceiverDetails,
  box,
  createClassicWoodStock,
  createCurvedMag,
  createErgonomicPistolGrip,
  createForegrip,
  createMuzzleBrake,
  createPicatinnyRail,
  createScopeSight,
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
 * BATCH 4 — DMRs & LMGs (11 Remastered Individual CAD-Grade Firearms)
 * Distinct manufactured silhouettes, ExtrudeGeometry receivers/stocks/chassis,
 * LatheGeometry stepped/fluted barrels & rotary hubs, curved TubeGeometry triggers & lever loops,
 * authentic military Factory PBR finishes (zero neon/toy cobalt/crimson/gold),
 * and explicit weaponId registration for zone-aware skinning.
 */

// -----------------------------------------------------------------------------
// 1. AC80 — Modular 7.62mm Designated Marksman Rifle (muzzle -0.73)
// Two-tone FDE / dark anodized CNC receiver, free-float M-LOK handguard,
// fluted precision barrel, dual-chamber brake, match scope, adjustable DMR stock.
// -----------------------------------------------------------------------------
export function buildAc80Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_ac80';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const acRecProfile: Array<[number, number]> = [
    [-0.21, 0.048],
    [0.145, 0.048],
    [0.145, -0.022],
    [0.065, -0.036],
    [-0.035, -0.036],
    [-0.055, -0.054],
    [-0.145, -0.054],
    [-0.165, -0.024],
    [-0.21, -0.024],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('ac80_rec', acRecProfile, 0.058, 0.003, 0.003),
    MAT.fdePolymer
  );
  recMesh.name = 'RECEIVER';
  const topRail = createPicatinnyRail(0.35, 16, MAT.steelDark);
  topRail.position.set(0, 0.052, -0.03);
  body.add(recMesh, topRail, box(0.060, 0.024, 0.34, MAT.receiver, 0, 0.034, -0.03));
  addReceiverDetails(body, 0, 0.014, -0.01, 0.060, 0.30);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.026, 0.054);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Octagonal free-float M-LOK handguard
  const hg = box(0.050, 0.048, 0.28, MAT.fdePolymer, 0, 0.014, -0.34);
  hg.name = 'HANDGUARD';
  const hgRail = createPicatinnyRail(0.26, 12, MAT.steelDark);
  hgRail.position.set(0, 0.042, -0.34);
  barrel.add(hg, hgRail);
  for (let i = 0; i < 4; i++) {
    barrel.add(box(0.054, 0.009, 0.036, MAT.rubber, 0, 0.014, -0.24 - i * 0.060));
  }
  const acBrlProfile: Array<[number, number]> = [
    [0.0155, -0.20],
    [0.0140, -0.50],
    [0.0128, -0.68],
    [0.0140, -0.69],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('ac80_barrel', acBrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.022, 0);
  const brake = createMuzzleBrake(MAT.gunmetal);
  brake.scale.set(1.12, 1.12, 1.15);
  brake.position.set(0, 0.022, -0.704);
  barrel.add(brlMesh, brake);
  group.add(barrel);

  const optic = createScopeSight(MAT.steelDark);
  optic.scale.set(1.04, 1.04, 1.08);
  optic.position.set(0, 0.054, -0.03);
  group.add(optic);

  // Straight 20-round 7.62x51mm waffle-ribbed polymer DMR magazine
  const mag = createCurvedMag(0.036, 0.132, 0.074, 0.04, MAT.polymer);
  mag.position.set(0, -0.044, -0.098);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.034, 0.032, -0.04);
  bolt.add(box(0.022, 0.012, 0.038, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.082, 0.10);
  grip.rotation.x = -0.22;
  const prsProfile: Array<[number, number]> = [
    [0.145, 0.036],
    [0.395, 0.034],
    [0.405, -0.072],
    [0.335, -0.072],
    [0.315, -0.024],
    [0.215, -0.024],
    [0.145, -0.026],
  ];
  const prsMesh = new THREE.Mesh(
    extrudeSideProfileX('ac80_prs_stock', prsProfile, 0.048, 0.0035, 0.0035),
    MAT.fdePolymer
  );
  prsMesh.name = 'DMR_STOCK';
  stock.add(
    grip,
    prsMesh,
    box(0.050, 0.020, 0.14, MAT.rubber, 0, 0.046, 0.28),
    box(0.052, 0.112, 0.022, MAT.rubber, 0, -0.018, 0.412)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.10, -0.074);
  const leftHand = buildSupportHand(-0.30, -0.026, accent);
  const flash = buildMuzzleFlash(-0.73, 0.022, accent, 0.06);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'ac80');
}

// -----------------------------------------------------------------------------
// 2. M14 — Springfield M14 7.62x51mm NATO Battle Rifle (muzzle -0.73)
// Full-length sculpted oiled American walnut stock, parkerized forged receiver,
// ventilated brown/charcoal fiberglass upper handguard, exposed op-rod,
// slotted GI flash hider, 20-rd straight parkerized steel box magazine.
// -----------------------------------------------------------------------------
export function buildM14Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m14';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  // Classic M14 full-length walnut stock bedding body
  const m14WoodBody: Array<[number, number]> = [
    [-0.38, 0.016],
    [-0.14, 0.022],
    [0.09, 0.020],
    [0.15, -0.004],
    [0.15, -0.036],
    [0.04, -0.044],
    [-0.15, -0.036],
    [-0.38, -0.018],
  ];
  const woodChassis = new THREE.Mesh(
    extrudeSideProfileX('m14_wood_body', m14WoodBody, 0.052, 0.0045, 0.0045),
    MAT.walnutOiled
  );
  woodChassis.name = 'WOOD_CHASSIS';
  body.add(
    woodChassis,
    box(0.048, 0.032, 0.24, MAT.parkerized, 0, 0.030, -0.02), // Forged M14 receiver
    box(0.022, 0.016, 0.092, MAT.stainlessMatch, 0.016, 0.034, -0.02), // Open top-loading boltway
    box(0.050, 0.014, 0.14, MAT.steelDark, 0, -0.040, -0.04) // Steel trigger housing frame
  );
  const trig = createTriggerAssembly(MAT.parkerized, MAT.brushed, 0.98, 0.98);
  trig.position.set(0, -0.030, 0.068);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Ventilated dark fiberglass M14 upper handguard
  const m14HgProfile: Array<[number, number]> = [
    [-0.14, 0.046],
    [-0.41, 0.042],
    [-0.41, 0.020],
    [-0.14, 0.020],
  ];
  const hgMesh = new THREE.Mesh(
    extrudeSideProfileX('m14_fiberglass_hg', m14HgProfile, 0.046, 0.004, 0.004),
    MAT.polymer
  );
  hgMesh.name = 'VENTED_HANDGUARD';
  // Stepped 22" M14 barrel + iconic long slotted GI flash hider ending at -0.73
  const m14BrlProfile: Array<[number, number]> = [
    [0.0148, -0.14],
    [0.0132, -0.44],
    [0.0124, -0.64],
    [0.0162, -0.648], // Castle nut + flash suppressor collar
    [0.0155, -0.726],
    [0.007, -0.730],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m14_barrel', m14BrlProfile, 22), MAT.parkerized);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.026, 0);
  barrel.add(
    hgMesh,
    brlMesh,
    cyl(0.0105, 0.0105, 0.13, MAT.steelDark, 0, 0.004, -0.47, 14), // Under-barrel gas cylinder
    cyl(0.0052, 0.0052, 0.36, MAT.gunmetal, 0.022, 0.014, -0.26, 10), // Exposed right-side op-rod
    box(0.046, 0.040, 0.022, MAT.steelDark, 0, 0.012, -0.39) // Front stock ferrule band
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.028, 0.014, 0.032, MAT.parkerized, 0, 0.052, 0.075), // Garand/M14 rear aperture sight
    box(0.014, 0.022, 0.020, MAT.steelDark, 0, 0.048, -0.665) // Winged front sight blade
  );
  group.add(optic);

  // Straight 20-round parkerized steel M14 magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.095, -0.052);
  mag.add(
    box(0.032, 0.125, 0.074, MAT.parkerized, 0, 0, 0),
    box(0.036, 0.010, 0.078, MAT.steelDark, 0, -0.062, 0)
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.030, 0.028, -0.04);
  bolt.add(box(0.022, 0.012, 0.034, MAT.gunmetal, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const woodStock = createClassicWoodStock(0.28, MAT.walnutOiled, MAT.steelDark);
  woodStock.position.set(0, -0.004, 0.13);
  stock.add(woodStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.115, -0.056);
  const leftHand = buildSupportHand(-0.29, -0.020, accent);
  const flash = buildMuzzleFlash(-0.73, 0.026, accent, 0.062);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'm14');
}

// -----------------------------------------------------------------------------
// 3. SKS — Simonov SKS-45 7.62x39mm Carbine (muzzle -0.65)
// Oiled birch laminate full carbine stock, milled blued steel receiver,
// bright chrome reciprocating bolt carrier, hinged 10-rd belly magazine,
// iconic under-folded stainless blade bayonet.
// -----------------------------------------------------------------------------
export function buildSksRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_sks';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const sksWoodBody: Array<[number, number]> = [
    [-0.36, 0.016],
    [-0.14, 0.022],
    [0.09, 0.020],
    [0.14, -0.002],
    [0.14, -0.032],
    [0.04, -0.040],
    [-0.16, -0.034],
    [-0.36, -0.016],
  ];
  const woodChassis = new THREE.Mesh(
    extrudeSideProfileX('sks_birch_body', sksWoodBody, 0.048, 0.0045, 0.0045),
    MAT.birchLaminate
  );
  woodChassis.name = 'WOOD_CHASSIS';
  body.add(
    woodChassis,
    box(0.044, 0.032, 0.24, MAT.bluedSteel, 0, 0.028, -0.02),
    box(0.046, 0.016, 0.14, MAT.bluedSteel, 0, 0.040, 0.02) // Receiver dust cover
  );
  const trig = createTriggerAssembly(MAT.bluedSteel, MAT.stainlessMatch, 0.94, 0.94);
  trig.position.set(0, -0.026, 0.064);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Birch upper gas-tube handguard + gas tube + blued steel barrel ending at -0.65
  const sksHgProfile: Array<[number, number]> = [
    [-0.14, 0.044],
    [-0.34, 0.042],
    [-0.34, 0.024],
    [-0.14, 0.022],
  ];
  const hgMesh = new THREE.Mesh(
    extrudeSideProfileX('sks_upper_hg', sksHgProfile, 0.040, 0.004, 0.004),
    MAT.birchLaminate
  );
  hgMesh.name = 'WOOD_HANDGUARD';
  const sksBrlProfile: Array<[number, number]> = [
    [0.014, -0.14],
    [0.0124, -0.40],
    [0.0112, -0.646],
    [0.006, -0.650],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('sks_barrel', sksBrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.024, 0);
  // Iconic folded SKS stainless cruciform/blade bayonet tucked beneath barrel
  const bayonetProfile: Array<[number, number]> = [
    [-0.33, 0.006],
    [-0.60, 0.006],
    [-0.62, -0.004],
    [-0.33, -0.010],
  ];
  const bayonet = new THREE.Mesh(
    extrudeSideProfileX('sks_bayonet', bayonetProfile, 0.006, 0.001, 0.001),
    MAT.stainlessMatch
  );
  bayonet.name = 'FOLDED_BAYONET';
  barrel.add(
    hgMesh,
    brlMesh,
    cyl(0.0082, 0.0082, 0.22, MAT.bluedSteel, 0, 0.040, -0.25, 14), // Gas tube
    box(0.022, 0.036, 0.028, MAT.bluedSteel, 0, 0.030, -0.37), // Angled gas block
    bayonet,
    box(0.018, 0.022, 0.024, MAT.steelDark, 0, 0.008, -0.59) // Bayonet pivot lug
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.020, 0.012, 0.050, MAT.bluedSteel, 0, 0.048, -0.17), // Tangent rear sight leaf
    box(0.012, 0.022, 0.018, MAT.bluedSteel, 0, 0.044, -0.61) // Hooded front post
  );
  group.add(optic);

  // Iconic hinged tapered 10-round internal steel belly magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.056, -0.050);
  const sksMagProfile: Array<[number, number]> = [
    [-0.048, 0.028],
    [0.048, 0.028],
    [0.042, -0.024],
    [-0.032, -0.042],
  ];
  mag.add(
    new THREE.Mesh(extrudeSideProfileX('sks_belly_mag', sksMagProfile, 0.028, 0.002, 0.002), MAT.bluedSteel)
  );
  group.add(mag);

  // Signature bright stainless steel SKS reciprocating bolt carrier
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.018, 0.034, -0.03);
  bolt.add(
    box(0.016, 0.018, 0.095, MAT.stainlessMatch, 0, 0, 0),
    box(0.020, 0.010, 0.018, MAT.stainlessMatch, 0.014, 0, 0.015)
  );
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const woodStock = createClassicWoodStock(0.26, MAT.birchLaminate, MAT.steelDark);
  woodStock.position.set(0, -0.004, 0.125);
  stock.add(woodStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.11, -0.054);
  const leftHand = buildSupportHand(-0.27, -0.018, accent);
  const flash = buildMuzzleFlash(-0.65, 0.024, accent, 0.058);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'sks');
}

// -----------------------------------------------------------------------------
// 4. SVD DRAGUNOV — Russian 7.62x54mmR Designated Marksman Rifle (muzzle -0.83)
// Milled blued steel SVD receiver, laminated birch skeleton thumbhole stock with
// leather/rubber cheek pad, slotted birch handguard, long tapered barrel with
// iconic slotted Dragunov flash hider, 10-rd steel mag, side-mounted PSO-1 scope.
// -----------------------------------------------------------------------------
export function buildSvdDragunovRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_svd_dragunov';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const svdRecProfile: Array<[number, number]> = [
    [-0.18, 0.044],
    [0.145, 0.044],
    [0.145, -0.020],
    [0.065, -0.032],
    [-0.18, -0.032],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('svd_milled_rec', svdRecProfile, 0.048, 0.003, 0.003),
    MAT.bluedSteel
  );
  recMesh.name = 'RECEIVER';
  body.add(
    recMesh,
    box(0.050, 0.014, 0.28, MAT.parkerized, 0, 0.038, -0.01), // Ribbed stamped dust cover
    box(0.010, 0.018, 0.095, MAT.steelDark, -0.027, 0.012, 0.02) // Side optics dovetail rail
  );
  const trig = createTriggerAssembly(MAT.bluedSteel, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.024, 0.052);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Iconic long vented laminated-birch SVD handguard (ExtrudeGeometry)
  const svdHgProfile: Array<[number, number]> = [
    [-0.175, 0.038],
    [-0.455, 0.036],
    [-0.455, -0.016],
    [-0.175, -0.022],
  ];
  const hgMesh = new THREE.Mesh(
    extrudeSideProfileX('svd_wood_hg', svdHgProfile, 0.046, 0.004, 0.004),
    MAT.birchLaminate
  );
  hgMesh.name = 'WOOD_HANDGUARD';
  barrel.add(hgMesh);
  // Signature 6 elongated cooling vents on SVD wooden handguard flanks
  for (let i = 0; i < 6; i++) {
    barrel.add(box(0.050, 0.014, 0.020, MAT.rubber, 0, 0.014, -0.21 - i * 0.040));
  }
  // Long slender 24.4" Dragunov barrel + iconic long slotted flash hider ending at -0.83
  const svdBrlProfile: Array<[number, number]> = [
    [0.0138, -0.18],
    [0.0118, -0.48],
    [0.0106, -0.735],
    [0.0150, -0.742], // Front sight base + long slotted Dragunov flash hider
    [0.0142, -0.826],
    [0.006, -0.830],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('svd_barrel', svdBrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.022, 0);
  barrel.add(
    brlMesh,
    box(0.048, 0.048, 0.024, MAT.steelDark, 0, 0.012, -0.46), // Handguard front steel retainer
    box(0.022, 0.036, 0.028, MAT.bluedSteel, 0, 0.030, -0.49), // Gas block + regulator
    box(0.014, 0.024, 0.022, MAT.steelDark, 0, 0.042, -0.74) // Front sight tower
  );
  group.add(barrel);

  // Side-dovetail mounted Russian PSO-1 4x24 optical scope
  const optic = createScopeSight(MAT.gunmetal);
  optic.scale.set(0.96, 0.96, 1.02);
  optic.position.set(0, 0.046, 0.0);
  optic.add(box(0.014, 0.048, 0.088, MAT.parkerized, -0.026, -0.010, 0.01));
  group.add(optic);

  // Classic 10-round 7.62x54R waffle-stamped steel box magazine
  const mag = createCurvedMag(0.032, 0.112, 0.078, 0.08, MAT.bluedSteel);
  mag.position.set(0, -0.030, -0.056);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.028, 0.028, -0.01);
  bolt.add(box(0.022, 0.012, 0.044, MAT.stainlessMatch, 0, 0, 0));
  group.add(bolt);

  // Iconic Dragunov laminated birch skeletonized thumbhole stock + leather cheek rest
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const topStrut: Array<[number, number]> = [
    [0.14, 0.026],
    [0.41, 0.018],
    [0.41, -0.008],
    [0.14, -0.004],
  ];
  const botStrut: Array<[number, number]> = [
    [0.105, -0.084],
    [0.41, -0.086],
    [0.41, -0.112],
    [0.118, -0.118],
  ];
  const rearBridge: Array<[number, number]> = [
    [0.365, 0.018],
    [0.412, 0.018],
    [0.415, -0.112],
    [0.365, -0.108],
  ];
  const grip = createErgonomicPistolGrip(0.112, MAT.birchLaminate);
  grip.position.set(0, -0.076, 0.118);
  grip.rotation.x = -0.22;
  stock.add(
    new THREE.Mesh(extrudeSideProfileX('svd_stock_top', topStrut, 0.038, 0.003, 0.003), MAT.birchLaminate),
    new THREE.Mesh(extrudeSideProfileX('svd_stock_bot', botStrut, 0.038, 0.003, 0.003), MAT.birchLaminate),
    new THREE.Mesh(extrudeSideProfileX('svd_stock_rear', rearBridge, 0.042, 0.003, 0.003), MAT.birchLaminate),
    box(0.048, 0.028, 0.125, MAT.rubber, 0, 0.034, 0.295), // Detachable leather/rubber SVD cheek pad
    box(0.046, 0.132, 0.020, MAT.rubber, 0, -0.046, 0.422),
    grip
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.118, -0.074);
  const leftHand = buildSupportHand(-0.30, -0.020, accent);
  const flash = buildMuzzleFlash(-0.83, 0.022, accent, 0.062);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'svd_dragunov');
}

// -----------------------------------------------------------------------------
// 5. WINCHESTER — Model 1894 .30-30 Lever-Action Carbine (muzzle -0.68)
// Blued steel saddle-ring receiver with brass loading gate, oiled walnut stock
// & forearm, octagonal blued steel barrel + full tubular magazine, curved
// TubeGeometry lever loop, exposed hammer spur.
// -----------------------------------------------------------------------------
export function buildWinchesterRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_winchester';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const winRecProfile: Array<[number, number]> = [
    [-0.145, 0.046],
    [0.072, 0.046],
    [0.108, 0.022],
    [0.108, -0.022],
    [0.068, -0.040],
    [-0.145, -0.036],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('win1894_rec', winRecProfile, 0.044, 0.0035, 0.0035),
    MAT.bluedSteel
  );
  recMesh.name = 'RECEIVER';
  body.add(
    recMesh,
    box(0.006, 0.018, 0.048, MAT.brass, 0.023, 0.006, -0.04), // Side brass loading gate
    box(0.012, 0.024, 0.022, MAT.gunmetal, 0, 0.042, 0.076) // Exposed hammer
  );
  const trig = createTriggerAssembly(MAT.bluedSteel, MAT.brass, 0.90, 0.90);
  trig.position.set(0, -0.026, 0.056);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Octagonal (8-sided) blued steel Winchester barrel ending cleanly at -0.68
  const octBarrel = cyl(0.0128, 0.0112, 0.54, MAT.bluedSteel, 0, 0.030, -0.41, 8);
  octBarrel.name = 'OCTAGONAL_BARREL';
  // Contoured walnut forearm with steel nose cap
  const foreProfile: Array<[number, number]> = [
    [-0.145, 0.018],
    [-0.39, 0.016],
    [-0.39, -0.018],
    [-0.145, -0.024],
  ];
  const foreMesh = new THREE.Mesh(
    extrudeSideProfileX('win1894_forend', foreProfile, 0.040, 0.004, 0.004),
    MAT.walnutOiled
  );
  foreMesh.name = 'WOOD_FOREND';
  barrel.add(
    octBarrel,
    cyl(0.0108, 0.0108, 0.50, MAT.parkerized, 0, 0.004, -0.39, 16), // Under-barrel tubular mag
    foreMesh,
    box(0.042, 0.038, 0.016, MAT.steelDark, 0, 0.004, -0.395), // Forearm nose cap
    box(0.028, 0.044, 0.016, MAT.steelDark, 0, 0.018, -0.60) // Front barrel-to-tube band
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.018, 0.010, 0.036, MAT.bluedSteel, 0, 0.048, -0.22), // Buckhorn rear sight
    box(0.008, 0.014, 0.014, MAT.brass, 0, 0.046, -0.64) // Brass blade front sight
  );
  group.add(optic);

  // Curved steel finger lever loop via TubeGeometry
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, -0.040, 0.068);
  const leverGeo = tubeCurveGeo(
    'win1894_lever',
    [
      [0, 0.012, -0.052],
      [0, -0.036, -0.032],
      [0, -0.044, 0.028],
      [0, -0.024, 0.088],
      [0, 0.010, 0.072],
    ],
    0.0048,
    22,
    10
  );
  bolt.add(new THREE.Mesh(leverGeo, MAT.bluedSteel));
  group.add(bolt);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, 0.004, -0.36);
  mag.add(cyl(0.008, 0.008, 0.044, MAT.brass, 0, 0, 0.08, 12));
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const woodStock = createClassicWoodStock(0.28, MAT.walnutOiled, MAT.steelDark);
  woodStock.position.set(0, -0.004, 0.092);
  stock.add(woodStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.11, -0.058);
  const leftHand = buildSupportHand(-0.27, -0.018, accent);
  const flash = buildMuzzleFlash(-0.68, 0.030, accent, 0.06);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'winchester');
}

// -----------------------------------------------------------------------------
// 6. WOODPECKER — M21 EBR Precision Designated Marksman Rifle (muzzle -0.78)
// Machined sage-olive / parkerized aluminum EBR chassis, quad-rail ventilated
// forend, turned suppressor/barrel, adjustable EBR buttstock, sniper scope.
// -----------------------------------------------------------------------------
export function buildWoodpeckerRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_woodpecker';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const ebrRecProfile: Array<[number, number]> = [
    [-0.22, 0.048],
    [0.145, 0.048],
    [0.145, -0.024],
    [0.065, -0.038],
    [-0.175, -0.038],
    [-0.22, -0.020],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('woodpecker_ebr_rec', ebrRecProfile, 0.056, 0.003, 0.003),
    MAT.odGreenPolymer
  );
  recMesh.name = 'EBR_CHASSIS';
  const topRail = createPicatinnyRail(0.36, 16, MAT.steelDark);
  topRail.position.set(0, 0.052, -0.03);
  body.add(recMesh, topRail, box(0.058, 0.024, 0.30, MAT.parkerized, 0, 0.034, -0.03));
  addReceiverDetails(body, 0, 0.012, -0.01, 0.058, 0.28);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.026, 0.054);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Ventilated CNC aluminum EBR quad-rail handguard + suppressor ending at -0.78
  const hg = box(0.052, 0.050, 0.29, MAT.odGreenPolymer, 0, 0.014, -0.35);
  hg.name = 'HANDGUARD';
  const hgRail = createPicatinnyRail(0.28, 12, MAT.steelDark);
  hgRail.position.set(0, 0.043, -0.35);
  barrel.add(hg, hgRail);
  for (let i = 0; i < 5; i++) {
    barrel.add(box(0.056, 0.010, 0.026, MAT.rubber, 0, 0.014, -0.24 - i * 0.052));
  }
  const wpBrlProfile: Array<[number, number]> = [
    [0.0145, -0.22],
    [0.0132, -0.56],
    [0.0195, -0.575], // Quick-detach match suppressor
    [0.0195, -0.768],
    [0.0175, -0.778],
    [0.007, -0.780],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('woodpecker_supp_barrel', wpBrlProfile, 22), MAT.parkerized);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.022, 0);
  barrel.add(
    brlMesh,
    cyl(0.0208, 0.0208, 0.016, MAT.knurledSteel, 0, 0.022, -0.59, 18), // Suppressor QD collar
    // Folded bipod legs under EBR forend
    cyl(0.006, 0.006, 0.20, MAT.steelDark, -0.022, -0.024, -0.34, 10),
    cyl(0.006, 0.006, 0.20, MAT.steelDark, 0.022, -0.024, -0.34, 10)
  );
  group.add(barrel);

  const optic = createScopeSight(MAT.steelDark);
  optic.scale.set(1.06, 1.06, 1.10);
  optic.position.set(0, 0.054, -0.03);
  group.add(optic);

  const mag = createCurvedMag(0.034, 0.130, 0.074, 0.04, MAT.parkerized);
  mag.position.set(0, -0.044, -0.088);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.034, 0.030, -0.03);
  bolt.add(box(0.022, 0.012, 0.038, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.082, 0.10);
  grip.rotation.x = -0.22;
  // Twin telescoping steel EBR rails + buttplate with cheek riser
  stock.add(
    grip,
    cyl(0.007, 0.007, 0.24, MAT.steelDark, -0.022, 0.018, 0.26, 12),
    cyl(0.007, 0.007, 0.24, MAT.steelDark, 0.022, 0.018, 0.26, 12),
    box(0.048, 0.034, 0.12, MAT.polymer, 0, 0.034, 0.28),
    box(0.054, 0.114, 0.028, MAT.rubber, 0, -0.012, 0.388)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.10, -0.074);
  const leftHand = buildSupportHand(-0.30, -0.024, accent);
  const flash = buildMuzzleFlash(-0.78, 0.022, accent, 0.055);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'woodpecker');
}

// -----------------------------------------------------------------------------
// 7. GATLING — M134 7.62mm 6-Barrel Rotary Minigun (muzzle -0.64)
// Machined cylindrical feeder/delinker housing, electric drive motor pod,
// 6-barrel blued-steel rotary cluster with 3 CNC clamp discs, OD-green ammo
// cassette + brass belt feed, tubular chainsaw carry handle & rear spade grips.
// -----------------------------------------------------------------------------
export function buildGatlingRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_gatling';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  // Turned M134 cylindrical rotor housing & electric drive motor
  const gatHousingProfile: Array<[number, number]> = [
    [0.052, 0.14],
    [0.068, 0.12],
    [0.068, -0.14],
    [0.056, -0.165],
    [0.044, -0.175],
  ];
  const housing = new THREE.Mesh(latheGeoZ('gatling_housing', gatHousingProfile, 24), MAT.parkerized);
  housing.name = 'ROTOR_HOUSING';
  housing.position.set(0, 0.005, 0);
  // Top tubular chainsaw carry handle via TubeGeometry
  const carryGeo = tubeCurveGeo(
    'gatling_chainsaw_bar',
    [
      [-0.048, 0.058, -0.12],
      [-0.052, 0.126, -0.11],
      [0.0, 0.132, -0.11],
      [0.052, 0.126, -0.11],
      [0.048, 0.058, -0.12],
    ],
    0.0085,
    24,
    10
  );
  const carryBar = new THREE.Mesh(carryGeo, MAT.polymer);
  carryBar.name = 'CHAINSAW_HANDLE';
  body.add(
    housing,
    cyl(0.032, 0.032, 0.17, MAT.gunmetal, 0, 0.068, 0.04, 18), // Top 28V electric drive motor
    box(0.052, 0.032, 0.09, MAT.steelDark, -0.055, -0.010, -0.03), // Delinker feeder chute
    carryBar
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.05, 1.0);
  trig.position.set(0, -0.036, 0.145);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // 6 rotating heavy 7.62mm barrels + 3 machined steel barrel clamp discs (tip at -0.64)
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.005, -0.40);
  const ringR = 0.031;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const bx = Math.cos(a) * ringR;
    const by = Math.sin(a) * ringR;
    bolt.add(cyl(0.0088, 0.0088, 0.47, MAT.bluedSteel, bx, by, 0, 12));
  }
  for (const cz of [0.16, 0.0, -0.19]) {
    bolt.add(cyl(0.044, 0.044, 0.016, MAT.gunmetal, 0, 0, cz, 22));
  }
  // Flash-hider muzzle clamp collar at -0.64 (local -0.235)
  bolt.add(cyl(0.046, 0.044, 0.028, MAT.knurledSteel, 0, 0, -0.226, 22));
  group.add(bolt);
  // Static receiver-front collar
  barrel.add(cyl(0.050, 0.048, 0.032, MAT.steelDark, 0, 0.005, -0.17, 20));
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(box(0.026, 0.014, 0.038, MAT.steelDark, 0, 0.104, 0.04));
  group.add(optic);

  // Heavy olive-drab steel ammo box + linked brass 7.62mm belt chute
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(-0.072, -0.105, -0.03);
  mag.add(
    box(0.098, 0.135, 0.155, MAT.odGreenPolymer, 0, 0, 0),
    box(0.102, 0.018, 0.160, MAT.parkerized, 0, 0.068, 0)
  );
  for (let i = 0; i < 5; i++) {
    mag.add(cyl(0.0055, 0.0055, 0.048, MAT.brass, 0.026, 0.088 + i * 0.011, -0.03 + i * 0.015, 10));
  }
  group.add(mag);

  // Rear armored spade grip assembly
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  stock.add(
    box(0.095, 0.020, 0.032, MAT.steelDark, 0, 0.005, 0.17),
    cyl(0.014, 0.014, 0.11, MAT.rubber, -0.048, -0.020, 0.18, 12),
    cyl(0.014, 0.014, 0.11, MAT.rubber, 0.048, -0.020, 0.18, 12)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.17, -0.054);
  const leftHand = buildSupportHand(-0.11, 0.115, accent);
  const flash = buildMuzzleFlash(-0.64, 0.005, accent, 0.075);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'gatling');
}

// -----------------------------------------------------------------------------
// 8. KORD — Russian 12.7x108mm Heavy Machine Gun (muzzle -0.83)
// Stamped parkerized heavy box receiver, quick-change fluted 12.7mm barrel,
// massive baffle muzzle brake, side OD ammo box + brass belt, steel bipod.
// -----------------------------------------------------------------------------
export function buildKordRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_kord';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const kordRecProfile: Array<[number, number]> = [
    [-0.25, 0.056],
    [0.19, 0.056],
    [0.19, -0.034],
    [0.08, -0.046],
    [-0.22, -0.046],
    [-0.25, -0.024],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('kord_heavy_rec', kordRecProfile, 0.074, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  const feedCoverRail = createPicatinnyRail(0.28, 12, MAT.steelDark);
  feedCoverRail.position.set(0, 0.060, -0.02);
  body.add(
    recMesh,
    feedCoverRail,
    box(0.078, 0.018, 0.34, MAT.steelDark, 0, 0.046, -0.02), // Hinged steel feed tray cover
    box(0.014, 0.016, 0.14, MAT.polymer, -0.046, 0.048, -0.15) // Folding barrel carry handle
  );
  addReceiverDetails(body, 0, 0.012, -0.02, 0.074, 0.34);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.05, 1.05);
  trig.position.set(0, -0.032, 0.095);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Heavy stepped 12.7mm barrel ending with massive baffle brake at -0.83
  const kordBrlProfile: Array<[number, number]> = [
    [0.022, -0.24],
    [0.020, -0.45],
    [0.018, -0.72],
    [0.022, -0.73],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('kord_127_barrel', kordBrlProfile, 24), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.022, 0);
  const brake = createMuzzleBrake(MAT.parkerized);
  brake.scale.set(1.55, 1.50, 1.85);
  brake.position.set(0, 0.022, -0.785);
  barrel.add(
    brlMesh,
    brake,
    cyl(0.014, 0.014, 0.24, MAT.gunmetal, 0, -0.012, -0.37, 14), // Heavy under-barrel gas cylinder
    box(0.056, 0.022, 0.044, MAT.steelDark, 0, -0.036, -0.52), // Heavy bipod yoke
    cyl(0.0085, 0.0085, 0.28, MAT.parkerized, -0.034, -0.044, -0.38, 12),
    cyl(0.0085, 0.0085, 0.28, MAT.parkerized, 0.034, -0.044, -0.38, 12)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.028, 0.014, 0.034, MAT.steelDark, 0, 0.068, 0.06),
    box(0.016, 0.024, 0.022, MAT.steelDark, 0, 0.048, -0.70)
  );
  group.add(optic);

  // Side-hung 50-round 12.7mm OD steel ammo box + exposed brass links
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0.062, -0.068, -0.06);
  mag.add(
    box(0.088, 0.125, 0.155, MAT.odGreenPolymer, 0, 0, 0),
    box(0.092, 0.016, 0.160, MAT.parkerized, 0, 0.062, 0)
  );
  for (let i = 0; i < 4; i++) {
    mag.add(cyl(0.007, 0.007, 0.062, MAT.brass, -0.024, 0.072 + i * 0.011, -0.03 + i * 0.018, 10));
  }
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.044, 0.024, 0.02);
  bolt.add(box(0.026, 0.014, 0.044, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.120, MAT.polymer);
  grip.position.set(0, -0.084, 0.145);
  grip.rotation.x = -0.22;
  const kordButtProfile: Array<[number, number]> = [
    [0.19, 0.044],
    [0.40, 0.036],
    [0.41, -0.078],
    [0.32, -0.068],
    [0.19, -0.034],
  ];
  stock.add(
    grip,
    new THREE.Mesh(extrudeSideProfileX('kord_butt', kordButtProfile, 0.058, 0.0035, 0.0035), MAT.parkerized),
    box(0.062, 0.118, 0.028, MAT.rubber, 0, -0.020, 0.418)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.145, -0.076);
  const leftHand = buildSupportHand(-0.28, -0.040, accent);
  const flash = buildMuzzleFlash(-0.83, 0.022, accent, 0.07);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'kord');
}

// -----------------------------------------------------------------------------
// 9. M249 — FN M249 SAW 5.56x45mm Squad Automatic Weapon (muzzle -0.65)
// Stamped parkerized steel SAW receiver, hinged ribbed feed cover with top rail,
// perforated steel heat shield, quick-change barrel carry handle, ribbed polymer
// handguard, 200-round OD-green polymer SAW box + brass 5.56mm linked belt,
// tubular steel Para stock, folding bipod.
// -----------------------------------------------------------------------------
export function buildM249Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m249';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const m249RecProfile: Array<[number, number]> = [
    [-0.21, 0.056],
    [0.145, 0.056],
    [0.145, -0.026],
    [0.065, -0.040],
    [-0.21, -0.038],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('m249_saw_rec', m249RecProfile, 0.068, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  const feedRail = createPicatinnyRail(0.24, 11, MAT.steelDark);
  feedRail.position.set(0, 0.060, 0.0);
  body.add(
    recMesh,
    feedRail,
    box(0.072, 0.018, 0.25, MAT.steelDark, 0, 0.048, -0.01), // Hinged SAW feed cover
    box(0.016, 0.026, 0.074, MAT.steelDark, -0.040, -0.012, -0.08) // Side STANAG emergency mag port
  );
  addReceiverDetails(body, 0, 0.014, -0.01, 0.068, 0.28);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.028, 0.062);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Ribbed black polymer SAW lower handguard + perforated steel upper heat shield
  const hg = box(0.058, 0.036, 0.22, MAT.polymer, 0, -0.014, -0.31);
  hg.name = 'HANDGUARD';
  const heatShield = box(0.048, 0.026, 0.21, MAT.parkerized, 0, 0.042, -0.30);
  heatShield.name = 'HEAT_SHIELD';
  barrel.add(hg, heatShield);
  for (let i = 0; i < 6; i++) {
    const hole = new THREE.Mesh(cylGeoX(0.0062, 0.0062, 0.052, 10), MAT.rubber);
    hole.position.set(0, 0.044, -0.22 - i * 0.032);
    barrel.add(hole);
  }
  // Iconic side-tilted quick-change SAW barrel carry handle
  barrel.add(
    box(0.014, 0.018, 0.11, MAT.polymer, 0.040, 0.056, -0.26),
    box(0.024, 0.010, 0.012, MAT.steelDark, 0.026, 0.048, -0.21)
  );
  // Heavy stepped 5.56mm SAW barrel + birdcage flash hider ending at -0.65
  const m249BrlProfile: Array<[number, number]> = [
    [0.0155, -0.20],
    [0.0140, -0.44],
    [0.0128, -0.60],
    [0.0152, -0.61],
    [0.0152, -0.646],
    [0.007, -0.650],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m249_barrel', m249BrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.030, 0);
  barrel.add(
    brlMesh,
    cyl(0.011, 0.011, 0.22, MAT.gunmetal, 0, 0.004, -0.33, 14), // Under-barrel gas regulator tube
    box(0.046, 0.020, 0.036, MAT.steelDark, 0, -0.034, -0.43), // Folded SAW bipod
    cyl(0.0068, 0.0068, 0.23, MAT.parkerized, -0.026, -0.040, -0.31, 12),
    cyl(0.0068, 0.0068, 0.23, MAT.parkerized, 0.026, -0.040, -0.31, 12)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.026, 0.014, 0.028, MAT.steelDark, 0, 0.068, 0.075),
    box(0.014, 0.022, 0.020, MAT.steelDark, 0, 0.052, -0.56)
  );
  group.add(optic);

  // Iconic 200-round olive-drab molded polymer SAW box magazine + linked brass 5.56mm belt
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.095, -0.072);
  mag.add(
    box(0.084, 0.122, 0.132, MAT.odGreenPolymer, 0, 0, 0),
    box(0.088, 0.016, 0.136, MAT.steelDark, 0, 0.060, 0)
  );
  for (let i = 0; i < 6; i++) {
    mag.add(cyl(0.0048, 0.0048, 0.046, MAT.brass, -0.044, 0.048 + i * 0.011, -0.032 + i * 0.012, 10));
  }
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.040, 0.022, -0.03);
  bolt.add(box(0.022, 0.012, 0.038, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.082, 0.105);
  grip.rotation.x = -0.22;
  // Tubular skeletal Para stock with top shoulder rest
  const sawStockProfile: Array<[number, number]> = [
    [0.145, 0.040],
    [0.375, 0.034],
    [0.382, -0.072],
    [0.315, -0.072],
    [0.305, -0.026],
    [0.215, -0.026],
    [0.145, -0.022],
  ];
  stock.add(
    grip,
    new THREE.Mesh(extrudeSideProfileX('m249_para_stock', sawStockProfile, 0.048, 0.0035, 0.0035), MAT.polymer),
    box(0.054, 0.112, 0.022, MAT.rubber, 0, -0.018, 0.390)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.105, -0.074);
  const leftHand = buildSupportHand(-0.30, -0.034, accent);
  const flash = buildMuzzleFlash(-0.65, 0.030, accent, 0.062);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'm249');
}

// -----------------------------------------------------------------------------
// 10. M60 — M60E4 7.62x51mm General-Purpose Machine Gun (muzzle -0.72)
// Parkerized stamped receiver, ventilated polymer forend with vertical grip,
// gas cylinder beneath heavy barrel, side OD canvas pouch + brass 7.62 belt,
// iconic inline M60 buttstock with flip-up shoulder rest.
// -----------------------------------------------------------------------------
export function buildM60Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m60';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const m60RecProfile: Array<[number, number]> = [
    [-0.22, 0.056],
    [0.18, 0.056],
    [0.18, -0.028],
    [0.06, -0.038],
    [-0.22, -0.036],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('m60e4_rec', m60RecProfile, 0.068, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  const feedRail = createPicatinnyRail(0.24, 11, MAT.steelDark);
  feedRail.position.set(0, 0.060, -0.02);
  body.add(
    recMesh,
    feedRail,
    box(0.072, 0.016, 0.28, MAT.steelDark, 0, 0.048, -0.02)
  );
  addReceiverDetails(body, 0, 0.014, -0.01, 0.068, 0.30);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.028, 0.074);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Iconic ribbed/vented M60 forend + vertical E4 assault foregrip
  const hg = box(0.058, 0.052, 0.25, MAT.polymer, 0, 0.006, -0.33);
  hg.name = 'HANDGUARD';
  barrel.add(hg);
  for (let i = 0; i < 6; i++) {
    barrel.add(box(0.062, 0.010, 0.020, MAT.rubber, 0, 0.022, -0.23 - i * 0.038));
  }
  const vfg = createForegrip(MAT.polymer);
  vfg.position.set(0, -0.024, -0.32);
  barrel.add(vfg);
  // Heavy 7.62mm barrel + under-barrel M60 gas tube + duckbill flash hider (-0.72)
  const m60BrlProfile: Array<[number, number]> = [
    [0.0175, -0.20],
    [0.0155, -0.46],
    [0.0142, -0.66],
    [0.0170, -0.67],
    [0.0170, -0.716],
    [0.007, -0.720],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m60_barrel', m60BrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.028, 0);
  barrel.add(
    brlMesh,
    cyl(0.0125, 0.0125, 0.34, MAT.parkerized, 0, -0.008, -0.45, 16), // Iconic large M60 gas cylinder
    box(0.016, 0.028, 0.028, MAT.steelDark, 0, 0.050, -0.62) // Tall M60 front sight post base
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.024, 0.014, 0.028, MAT.steelDark, 0, 0.068, 0.08),
    box(0.014, 0.020, 0.018, MAT.steelDark, 0, 0.056, -0.62)
  );
  group.add(optic);

  // Left-side OD 100-rd assault pouch + brass 7.62mm belt entering feed tray
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(-0.068, -0.052, -0.065);
  mag.add(
    box(0.072, 0.118, 0.145, MAT.odGreenPolymer, 0, 0, 0),
    box(0.076, 0.014, 0.150, MAT.rubber, 0, 0.058, 0)
  );
  for (let i = 0; i < 5; i++) {
    mag.add(cyl(0.0058, 0.0058, 0.052, MAT.brass, 0.034, 0.052 + i * 0.010, -0.032 + i * 0.014, 10));
  }
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.042, 0.020, -0.05);
  bolt.add(box(0.022, 0.014, 0.040, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  // Iconic straight inline M60 polymer buttstock flush with receiver top
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.082, 0.118);
  grip.rotation.x = -0.20;
  const m60ButtProfile: Array<[number, number]> = [
    [0.18, 0.054],
    [0.41, 0.048],
    [0.415, -0.062],
    [0.34, -0.062],
    [0.18, -0.028],
  ];
  stock.add(
    grip,
    new THREE.Mesh(extrudeSideProfileX('m60_buttstock', m60ButtProfile, 0.058, 0.004, 0.004), MAT.polymer),
    box(0.062, 0.114, 0.024, MAT.rubber, 0, -0.008, 0.422)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.118, -0.074);
  const leftHand = buildSupportHand(-0.32, -0.036, accent);
  const flash = buildMuzzleFlash(-0.72, 0.028, accent, 0.064);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'm60');
}

// -----------------------------------------------------------------------------
// 11. RPK — Kalashnikov RPK-74 / RPK 7.62x39mm Squad Automatic Rifle (-0.76)
// Bulged trunnion stamped AK receiver, oiled birch-laminate clubfoot RPK stock &
// handguard, heavy long barrel with front folding bipod, 75-rd steel drum mag.
// -----------------------------------------------------------------------------
export function buildRpkRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_rpk';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const rpkRecProfile: Array<[number, number]> = [
    [-0.175, 0.046],
    [0.145, 0.046],
    [0.145, -0.022],
    [0.065, -0.032],
    [-0.175, -0.032],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('rpk_bulged_rec', rpkRecProfile, 0.054, 0.003, 0.003),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  body.add(
    recMesh,
    box(0.060, 0.044, 0.068, MAT.steelDark, 0, 0.008, -0.145), // Iconic reinforced RPK bulged front trunnion
    box(0.052, 0.016, 0.28, MAT.bluedSteel, 0, 0.044, -0.01), // Ribbed stamped dust cover
    box(0.006, 0.020, 0.095, MAT.steelDark, 0.029, 0.004, 0.02) // AK right-side selector paddle
  );
  const trig = createTriggerAssembly(MAT.bluedSteel, MAT.brushed, 0.96, 0.96);
  trig.position.set(0, -0.026, 0.055);
  body.add(trig);
  group.add(body);

  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  // Oiled birch laminate RPK upper & lower handguards
  const hgBotProfile: Array<[number, number]> = [
    [-0.17, 0.010],
    [-0.39, 0.010],
    [-0.38, -0.026],
    [-0.17, -0.028],
  ];
  const hgTopProfile: Array<[number, number]> = [
    [-0.18, 0.046],
    [-0.37, 0.044],
    [-0.37, 0.024],
    [-0.18, 0.024],
  ];
  barrel.add(
    new THREE.Mesh(extrudeSideProfileX('rpk_hg_bot', hgBotProfile, 0.052, 0.004, 0.004), MAT.birchLaminate),
    new THREE.Mesh(extrudeSideProfileX('rpk_hg_top', hgTopProfile, 0.042, 0.004, 0.004), MAT.birchLaminate),
    cyl(0.0095, 0.0095, 0.24, MAT.bluedSteel, 0, 0.036, -0.32, 14), // Gas tube
    box(0.022, 0.040, 0.028, MAT.bluedSteel, 0, 0.028, -0.44) // Heavy gas block
  );
  // Heavy 23.2" RPK fluted/stepped barrel ending at -0.76
  const rpkBrlProfile: Array<[number, number]> = [
    [0.0165, -0.17],
    [0.0145, -0.44],
    [0.0132, -0.715],
    [0.0155, -0.722], // Slotted muzzle nut
    [0.0155, -0.756],
    [0.007, -0.760],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('rpk_heavy_barrel', rpkBrlProfile, 22), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.014, 0);
  // Iconic muzzle-mounted RPK folding steel bipod
  barrel.add(
    brlMesh,
    cyl(0.017, 0.017, 0.028, MAT.steelDark, 0, 0.014, -0.68, 16), // Bipod barrel collar
    cyl(0.0068, 0.0068, 0.28, MAT.parkerized, -0.024, -0.014, -0.54, 12),
    cyl(0.0068, 0.0068, 0.28, MAT.parkerized, 0.024, -0.014, -0.54, 12)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.022, 0.014, 0.048, MAT.bluedSteel, 0, 0.054, -0.17), // Windage-adjustable RPK rear sight
    box(0.014, 0.028, 0.020, MAT.bluedSteel, 0, 0.036, -0.71) // Hooded RPK front sight tower
  );
  group.add(optic);

  // Iconic 75-round stamped steel Kalashnikov drum magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.105, -0.068);
  mag.add(
    box(0.032, 0.064, 0.062, MAT.parkerized, 0, 0.056, 0), // Feed tower
    cyl(0.072, 0.072, 0.048, MAT.parkerized, 0, -0.012, 0, 24), // Steel drum body
    cyl(0.074, 0.074, 0.010, MAT.steelDark, 0, -0.012, 0.022, 22),
    cyl(0.074, 0.074, 0.010, MAT.steelDark, 0, -0.012, -0.022, 22),
    cyl(0.022, 0.022, 0.056, MAT.knurledSteel, 0, -0.012, 0, 14) // Front winding key
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.032, 0.026, -0.04);
  bolt.add(
    box(0.012, 0.014, 0.088, MAT.stainlessMatch, -0.004, 0, -0.02),
    box(0.022, 0.010, 0.018, MAT.stainlessMatch, 0.010, 0, 0.014)
  );
  group.add(bolt);

  // Iconic RPK "clubfoot" laminated birch wood buttstock (ExtrudeGeometry)
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.115, MAT.walnutCheckered);
  grip.position.set(0, -0.080, 0.105);
  grip.rotation.x = -0.24;
  const clubfootProfile: Array<[number, number]> = [
    [0.145, 0.034],
    [0.395, 0.022],
    [0.405, -0.098],
    [0.320, -0.102],
    [0.295, -0.052], // Iconic bottom notch for off-hand support
    [0.215, -0.032],
    [0.145, -0.022],
  ];
  const clubMesh = new THREE.Mesh(
    extrudeSideProfileX('rpk_clubfoot_stock', clubfootProfile, 0.044, 0.004, 0.004),
    MAT.birchLaminate
  );
  clubMesh.name = 'CLUBFOOT_STOCK';
  stock.add(
    grip,
    clubMesh,
    box(0.046, 0.122, 0.016, MAT.steelDark, 0, -0.038, 0.410) // Steel buttplate
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.105, -0.072);
  const leftHand = buildSupportHand(-0.28, -0.026, accent);
  const flash = buildMuzzleFlash(-0.76, 0.014, accent, 0.062);
  group.add(rightHand, leftHand, flash);

  return finishRig(group, flash, mag, bolt, leftHand, 'rpk');
}
