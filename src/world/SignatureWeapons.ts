import * as THREE from 'three';
import type { WeaponId } from '../../shared/weapons';
import type { WeaponViewmodelRig } from './ProceduralModels';
import {
  PALETTE as P,
  accentMat,
  addBox,
  addCyl,
  addHands,
  addReceiverDetails,
  attachCanonicalWeaponSockets,
  box,
  coneZ,
  createAngledGrip,
  createCurvedMag,
  createErgonomicPistolGrip,
  createForegrip,
  createHoloSight,
  createMuzzleBrake,
  createPicatinnyRail,
  createReflexSight,
  createScopeSight,
  createStandardStock,
  createTriggerAssembly,
  cylGeoX,
  cylGeoY,
  cylZ,
  extrudeSideProfileX,
  group,
  latheGeoZ,
  makeMuzzleFlash,
  sphereGeo,
} from './weaponParts';

/**
 * Remastered CAD-grade viewmodels for OPERATION ZERO's four signature weapons.
 * Every firearm uses physically distinct PBR materials (Type-III hard-anodized CNC aluminum receivers,
 * cold-hammer-forged blued steel barrels, matte stippled polymer grips, ribbed elastomer buttpads,
 * oiled walnut furniture, diamond-knurled mechanical hardware, and coated optical glass).
 */

const CYAN = 0x22d3ee;
const VIOLET = 0xa78bfa;

export function finishRig(
  root: THREE.Group,
  magazine: THREE.Object3D,
  bolt: THREE.Object3D,
  left: THREE.Group,
  muzzleFlash: THREE.Group,
  weaponId?: string
): WeaponViewmodelRig {
  root.add(muzzleFlash);
  attachCanonicalWeaponSockets(root, weaponId, muzzleFlash, magazine);
  return {
    group: root,
    muzzleFlash,
    magazineMesh: magazine,
    boltOrPumpMesh: bolt,
    leftHandGroup: left,
    baseMagPos: magazine.position.clone(),
    baseBoltPos: bolt.position.clone(),
    baseLeftHandPos: left.position.clone(),
  };
}

// ---------------------------------------------------------------------------------------------
// M416 VANGUARD (id: assault_rifle) — muzzle origin z = -0.73
// Short-stroke gas-piston 5.56mm NATO tactical carbine:
// Hard-anodized CNC upper/lower receivers, monolithic Picatinny top rail, vented M-LOK handguard,
// stepped cold-hammer-forged barrel, dual-baffle compensator, SOPMOD stock, ergonomic stippled grip.
// ---------------------------------------------------------------------------------------------
export function buildVX47(): WeaponViewmodelRig {
  const root = new THREE.Group();
  root.name = 'weapon_assault_rifle';

  const body = group(root, 'BODY');
  // Forged Type-III dark-anodized HK416/M416 billet upper receiver (beveled CAD side profile, zero sharp cube edges)
  const upperRecProfile: Array<[number, number]> = [
    [-0.188, 0.046],
    [0.148, 0.046],
    [0.172, 0.034], // Charging-handle rear hood bevel
    [0.172, 0.000],
    [0.156, -0.004],
    [-0.188, -0.004],
    [-0.194, 0.006], // Forward barrel-nut shoulder taper
    [-0.194, 0.038],
  ];
  const upperRecGeo = extrudeSideProfileX('m416_billet_upper_rec', upperRecProfile, 0.050, 0.0032, 0.0032);
  const upperRecMesh = new THREE.Mesh(upperRecGeo, P.receiver);
  upperRecMesh.name = 'UPPER_RECEIVER';
  body.add(upperRecMesh);

  // Chamfered monolithic upper spine crown + crisp dark CNC upper/lower split seam
  box(body, 0.038, 0.008, 0.345, P.anodizedAluminum, 0, 0.0495, -0.012, 'UPPER_CROWN');
  box(body, 0.0555, 0.0028, 0.305, P.rubber, 0, -0.003, 0.010, 'RECEIVER_SPLIT_SEAM');

  // Contoured forged lower receiver + swept integral magwell flare via beveled CAD side profile
  const lowerRecProfile: Array<[number, number]> = [
    [-0.118, -0.004],
    [0.154, -0.004],
    [0.158, -0.018],
    [0.128, -0.046], // Grip tang sweep
    [0.010, -0.044], // Trigger guard upper deck
    [-0.008, -0.060], // Rear magwell flare
    [-0.102, -0.060], // Front beveled magwell lip
    [-0.118, -0.032],
  ];
  const lowerRecGeo = extrudeSideProfileX('m416_billet_lower_rec', lowerRecProfile, 0.048, 0.0030, 0.0030);
  const lowerRecMesh = new THREE.Mesh(lowerRecGeo, P.anodizedAluminum);
  lowerRecMesh.name = 'LOWER_RECEIVER';
  body.add(lowerRecMesh);

  // Flared beveled tactical magwell funnel + machined lower steel lip + CNC weight-reduction pockets
  const magwellProfile: Array<[number, number]> = [
    [-0.106, -0.022],
    [-0.006, -0.022],
    [-0.004, -0.058],
    [-0.108, -0.058],
  ];
  const magwellGeo = extrudeSideProfileX('m416_magwell_flare', magwellProfile, 0.054, 0.0026, 0.0026);
  const magwellMesh = new THREE.Mesh(magwellGeo, P.receiver);
  magwellMesh.name = 'MAGWELL_FLARE';
  body.add(magwellMesh);
  box(body, 0.058, 0.007, 0.104, P.steelDark, 0, -0.059, -0.056, 'MAGWELL_LIP');
  // Recessed CNC side lightening pockets on magwell flanks (realistic machined surface break)
  box(body, 0.0595, 0.016, 0.044, P.steelDark, 0, -0.038, -0.056, 'MAGWELL_CNC_POCKET');

  // Sculpted angled brass deflector boss & cylindrical forward assist housing on right upper flank
  const brassDeflector = box(body, 0.012, 0.016, 0.022, P.anodizedAluminum, 0.029, 0.018, 0.045, 'BRASS_DEFLECTOR_BOSS');
  brassDeflector.rotation.y = -0.35;
  const fwdAssistHousing = cylZ(body, 0.0068, 0.036, P.steelDark, 0.028, 0.012, 0.082, 12, 'FORWARD_ASSIST_HOUSING');
  fwdAssistHousing.rotation.y = -0.22;

  // Sculpted left-flank ping-pong bolt catch paddle & ambidextrous fire-selector lever
  const boltCatch = group(body, 'BOLT_CATCH_PADDLE', -0.028, 0.004, -0.032);
  box(boltCatch, 0.0052, 0.016, 0.011, P.knurledSteel, 0, 0.004, 0, 'BOLT_CATCH_UPPER_PAD');
  box(boltCatch, 0.0042, 0.010, 0.009, P.steelDark, 0, -0.007, 0.002, 'BOLT_CATCH_LOWER_PAD');
  const selectorGroup = group(body, 'FIRE_SELECTOR_LEVER', -0.0275, -0.014, 0.072);
  const selDrum = new THREE.Mesh(cylGeoX(0.0055, 0.0055, 0.056, 10), P.steelDark);
  selDrum.position.set(0.0275, 0, 0);
  const selArm = box(selectorGroup, 0.0048, 0.0058, 0.022, P.brushed, -0.001, 0.002, -0.008, 'SELECTOR_WING');
  selArm.rotation.x = 0.28;
  selectorGroup.add(selDrum);
  // Continuous machined top Picatinny rail across receiver
  const receiverRail = createPicatinnyRail(0.34, 16, P.steelDark);
  receiverRail.position.set(0, 0.055, -0.012);
  body.add(receiverRail);
  // Enhanced curved winter trigger guard + crescent match trigger shoe
  const m416Trig = createTriggerAssembly(P.steelDark, P.brushed, 1.04, 1.0);
  m416Trig.position.set(0, -0.036, 0.044);
  body.add(m416Trig);
  // Authentic flush mechanical receiver kit (takedown pins, ejection port, dust cover, brass deflector, forward assist, selector, bolt catch)
  addReceiverDetails(body, 0, 0.012, 0.005, 0.054, 0.30);
  // Clean forged receiver reinforcement boss (zero decorative neon LED on Factory finish)
  box(body, 0.004, 0.006, 0.018, P.steelDark, -0.028, 0.022, 0.09, 'RECEIVER_REINFORCEMENT_LUG');

  const barrel = group(root, 'BARREL_ASSEMBLY');
  // Heavy CNC free-float handguard clamping collar with twin hex cross-bolts + barrel nut
  addCyl(barrel, 0.0265, 0.0265, 0.028, P.knurledSteel, 0, 0.014, -0.195, 'BARREL_NUT_COLLAR', true);
  const clampBlock = group(barrel, 'HANDGUARD_CLAMP_BLOCK', 0, 0.004, -0.198);
  box(clampBlock, 0.054, 0.054, 0.032, P.steelDark, 0, 0.008, 0, 'CLAMP_YOKE');
  box(clampBlock, 0.040, 0.013, 0.030, P.gunmetal, 0, -0.023, 0, 'CLAMP_TAB');
  for (const bz of [-0.008, 0.008]) {
    const boltHex = new THREE.Mesh(cylGeoX(0.0040, 0.0040, 0.046, 6), P.brushed);
    boltHex.position.set(0, -0.023, bz);
    clampBlock.add(boltHex);
  }

  // True Extruded Octagonal Free-Float M-LOK Handguard (clean 45-degree beveled facets along entire 30cm shroud)
  const hgShape = new THREE.Shape();
  const hw = 0.0265;
  const hh = 0.0275;
  const ch = 0.0105;
  hgShape.moveTo(-hw + ch, -hh);
  hgShape.lineTo(hw - ch, -hh);
  hgShape.lineTo(hw, -hh + ch);
  hgShape.lineTo(hw, hh - ch);
  hgShape.lineTo(hw - ch, hh);
  hgShape.lineTo(-hw + ch, hh);
  hgShape.lineTo(-hw, hh - ch);
  hgShape.lineTo(-hw, -hh + ch);
  hgShape.closePath();
  const hgGeo = new THREE.ExtrudeGeometry(hgShape, {
    depth: 0.296,
    bevelEnabled: true,
    bevelThickness: 0.0022,
    bevelSize: 0.0018,
    bevelSegments: 2,
  });
  hgGeo.translate(0, 0, -0.148);
  const handguardMesh = new THREE.Mesh(hgGeo, P.receiver);
  handguardMesh.name = 'HANDGUARD';
  handguardMesh.position.set(0, 0.012, -0.355);
  barrel.add(handguardMesh);

  // Machined top & bottom Picatinny rail segments seated cleanly on octagonal flats
  const hgTopRail = createPicatinnyRail(0.28, 12, P.steelDark);
  hgTopRail.position.set(0, 0.042, -0.355);
  barrel.add(hgTopRail);
  const hgBotRail = createPicatinnyRail(0.18, 8, P.steelDark);
  hgBotRail.rotation.z = Math.PI;
  hgBotRail.position.set(0, -0.017, -0.34);
  barrel.add(hgBotRail);
  // Recessed dark M-LOK cooling slots on both flanks + 45-deg upper vent cuts (5 per side)
  for (let i = 0; i < 5; i++) {
    const zSlot = -0.245 - i * 0.054;
    box(barrel, 0.0555, 0.0085, 0.030, P.rubber, 0, 0.012, zSlot, `MLOK_SLOT_${i}`);
    for (const s of [-1, 1]) {
      const topVent = box(barrel, 0.007, 0.005, 0.024, P.rubber, s * 0.0195, 0.0315, zSlot, `TOP_VENT_${i}_${s}`);
      topVent.rotation.z = -s * Math.PI * 0.25;
    }
  }
  // Low-profile steel gas block + stainless short-stroke piston rod
  box(barrel, 0.024, 0.036, 0.038, P.steelDark, 0, 0.022, -0.525, 'GAS_BLOCK');
  cylZ(barrel, 0.0048, 0.28, P.brushed, 0, 0.034, -0.375, 10, 'GAS_PISTON_ROD');
  // Stepped cold-hammer-forged 14.5" blued steel barrel via LatheGeometry
  const m416BarrelProfile: Array<[number, number]> = [
    [0.0128, -0.19],
    [0.0128, -0.49],
    [0.0112, -0.51],
    [0.0112, -0.60],
    [0.0102, -0.615], // M203 step cut
    [0.0102, -0.645],
    [0.0114, -0.655],
    [0.0114, -0.688],
  ];
  const barrelMesh = new THREE.Mesh(latheGeoZ('m416_chf_barrel', m416BarrelProfile, 22), P.steelDark);
  barrelMesh.name = 'BARREL';
  barrelMesh.position.set(0, 0.016, 0);
  barrel.add(barrelMesh);
  // Machined dual-baffle muzzle compensator (tip ends cleanly at -0.73)
  const brake = createMuzzleBrake(P.gunmetal);
  brake.position.set(0, 0.016, -0.702);
  barrel.add(brake);
  // Flip-up low-profile iron front sight post (matte blued steel with crisp mechanical post)
  box(barrel, 0.016, 0.024, 0.022, P.steelDark, 0, 0.051, -0.475, 'FLIP_FRONT_BASE');
  box(barrel, 0.004, 0.014, 0.006, P.brushed, 0, 0.062, -0.475, 'FRONT_POST');
  // Compact low-profile forward rail handstop mounted cleanly ahead of the left C-clamp support hand (zero palm clipping)
  const foregrip = createForegrip(P.polymer);
  foregrip.name = 'FRONT_FOREGRIP';
  foregrip.position.set(0, -0.014, -0.415);
  foregrip.scale.set(0.82, 0.56, 0.82);
  barrel.add(foregrip);

  // Machined EOTech-style holographic optic (auto-managed by weaponSights.ts for clean ADS)
  const optic = createHoloSight(P.receiver);
  optic.position.set(0, 0.061, -0.05);
  root.add(optic);

  // Telescoping SOPMOD buttstock with castle nut, buffer tube, cheek pods & ribbed elastomer buttpad
  const stock = createStandardStock(0.26, P.polymer);
  stock.position.set(0, 0.008, 0.165);
  root.add(stock);

  // Extruded ergonomic stippled polymer pistol grip
  const grip = createErgonomicPistolGrip(0.125, P.polymer);
  grip.position.set(0, -0.094, 0.092);
  grip.rotation.x = -0.24;
  root.add(grip);

  // Curved 30-rd windowed PMAG polymer magazine with molded waffle ribs & brass witness strip
  const mag = createCurvedMag(0.034, 0.165, 0.064, 0.18, P.polymer);
  mag.position.set(0, -0.048, -0.055);
  root.add(mag);

  // Ambidextrous T-handle charging latch + reciprocating steel bolt carrier visible in ejection port
  const charge = group(root, 'BOLT_OR_PUMP', 0, 0.036, 0.155);
  box(charge, 0.046, 0.011, 0.020, P.knurledSteel, 0, 0.004, 0, 'CHARGING_HANDLE');
  box(charge, 0.008, 0.016, 0.068, P.brushed, 0.026, -0.014, -0.155, 'BOLT_CARRIER_FACE');

  // Flush steel QD sling sockets (front handguard + rear receiver endplate)
  const qdFront = new THREE.Mesh(cylGeoX(0.006, 0.006, 0.057, 12), P.steel);
  qdFront.name = 'SLING_STUD_FRONT';
  qdFront.position.set(0, 0.012, -0.45);
  const qdRear = new THREE.Mesh(cylGeoX(0.006, 0.006, 0.044, 12), P.steel);
  qdRear.name = 'SLING_STUD_REAR';
  qdRear.position.set(0, 0.002, 0.17);
  root.add(qdFront, qdRear);

  const left = addHands(root, { gripZ: 0.128, foreZ: -0.235, foreY: -0.016, accentHex: CYAN });
  return finishRig(root, mag, charge, left, makeMuzzleFlash(CYAN, 0.058, -0.73), 'assault_rifle');
}

// ---------------------------------------------------------------------------------------------
// K9-VECTOR SMG (id: smg) — muzzle origin z = -0.39
// Distinctive delayed-blowback Super-V .45 ACP PDW:
// Deep angled downward recoil housing, short monolithic top rail, stubby shrouded barrel,
// angled foregrip, extended forward-raked stick magazine, side-folding skeleton stock.
// ---------------------------------------------------------------------------------------------
export function buildK9(): WeaponViewmodelRig {
  const root = new THREE.Group();
  root.name = 'weapon_smg';

  const body = group(root, 'BODY');
  // Iconic Kriss Vector stepped upper receiver + deep downward Super-V recoil mitigation housing
  const vectorProfile: Array<[number, number]> = [
    [-0.21, 0.046],
    [0.095, 0.046],
    [0.095, -0.018],
    [0.015, -0.028],
    [-0.032, -0.096], // Deep Super-V bolt-track nose
    [-0.142, -0.096],
    [-0.205, -0.020],
  ];
  const chassisGeo = extrudeSideProfileX('k9_vector_chassis', vectorProfile, 0.056, 0.003, 0.003);
  const chassisMesh = new THREE.Mesh(chassisGeo, P.polymerSlate);
  chassisMesh.name = 'RECEIVER';
  body.add(chassisMesh);
  // Machined aluminum upper spine shroud + continuous top Picatinny rail
  box(body, 0.058, 0.026, 0.29, P.receiver, 0, 0.034, -0.055, 'UPPER_SHROUD');
  const topRail = createPicatinnyRail(0.28, 13, P.steelDark);
  topRail.position.set(0, 0.051, -0.055);
  body.add(topRail);
  // Recessed ventilation louvers along the Super-V housing flanks
  for (let i = 0; i < 3; i++) {
    box(body, 0.059, 0.007, 0.028, P.rubber, 0, -0.028 - i * 0.018, -0.09 - i * 0.012, `SUPERV_VENT_${i}`);
  }
  const k9Trig = createTriggerAssembly(P.steelDark, P.brushed, 0.94, 0.94);
  k9Trig.position.set(0, -0.026, 0.022);
  body.add(k9Trig);
  addReceiverDetails(body, 0, 0.016, -0.03, 0.058, 0.24);
  // Recessed polymer rail index plate (restrained Factory finish, zero glowing neon strip)
  box(body, 0.004, 0.006, 0.048, P.polymer, 0.030, 0.024, -0.10, 'SMG_SIDE_RAIL_COVER');

  const barrel = group(root, 'BARREL_ASSEMBLY');
  box(barrel, 0.050, 0.044, 0.11, P.anodizedAluminum, 0, 0.008, -0.22, 'SHORT_FOREND');
  const sideRailL = createPicatinnyRail(0.09, 4, P.steelDark);
  sideRailL.rotation.z = Math.PI / 2;
  sideRailL.position.set(-0.027, 0.008, -0.22);
  const sideRailR = createPicatinnyRail(0.09, 4, P.steelDark);
  sideRailR.rotation.z = -Math.PI / 2;
  sideRailR.position.set(0.027, 0.008, -0.22);
  barrel.add(sideRailL, sideRailR);
  // Short cold-hammer-forged barrel + knurled linear compensator
  cylZ(barrel, 0.011, 0.11, P.steelDark, 0, 0.014, -0.31, 18, 'BARREL');
  const brake = createMuzzleBrake(P.knurledSteel);
  brake.scale.set(1.08, 1.08, 0.85);
  brake.position.set(0, 0.014, -0.365);
  barrel.add(brake);
  const ag = createAngledGrip(P.polymer);
  ag.position.set(0, -0.022, -0.20);
  barrel.add(ag);

  const optic = createReflexSight(P.receiver);
  optic.position.set(0, 0.056, -0.02);
  root.add(optic);

  // Side-folding compact PDW stock
  const stock = group(root, 'STOCK_ASSEMBLY');
  box(stock, 0.048, 0.048, 0.034, P.steelDark, 0, 0.012, 0.11, 'FOLDING_HINGE');
  box(stock, 0.015, 0.022, 0.18, P.polymer, -0.036, 0.018, 0.10, 'FOLDED_STOCK_ARM');
  box(stock, 0.018, 0.072, 0.022, P.rubber, -0.036, -0.002, 0.19, 'FOLDED_BUTTPAD');

  const grip = createErgonomicPistolGrip(0.115, P.polymer);
  grip.position.set(0, -0.076, 0.070);
  grip.rotation.x = -0.20;
  root.add(grip);

  // Extended forward-canted .45 ACP Glock-style stick magazine
  const mag = group(root, 'MAGAZINE', 0, -0.078, -0.082);
  const mb = box(mag, 0.028, 0.175, 0.040, P.polymer, 0, -0.042, 0, 'MAG_BODY');
  mb.rotation.x = 0.22;
  const magPad = box(mag, 0.033, 0.018, 0.046, P.rubber, 0, -0.128, -0.020, 'MAG_BASE_PAD');
  magPad.rotation.x = 0.22;
  const witness = box(mag, 0.0295, 0.095, 0.009, P.brass, 0, -0.042, 0.002, 'MAG_WITNESS');
  witness.rotation.x = 0.22;

  // Folding left-side charging handle
  const bolt = group(root, 'BOLT_OR_PUMP', -0.034, 0.028, -0.12);
  box(bolt, 0.018, 0.012, 0.042, P.knurledSteel, 0, 0, 0, 'CHARGING_HANDLE');

  const left = addHands(root, { gripZ: 0.07, foreZ: -0.2, accentHex: VIOLET });
  return finishRig(root, mag, bolt, left, makeMuzzleFlash(VIOLET, 0.048, -0.39), 'smg');
}

// ---------------------------------------------------------------------------------------------
// SR-90 RAIL LANCE (id: sniper_rifle) — muzzle origin z = -0.99
// Long-range .338 Lapua precision bolt-action sniper chassis:
// CNC-milled precision aluminum chassis, heavy fluted free-float match barrel, massive tank-style
// dual-chamber muzzle brake, LatheGeometry variable-power telescopic scope, folding bipod & rear monopod.
// ---------------------------------------------------------------------------------------------
export function buildSR90(): WeaponViewmodelRig {
  const root = new THREE.Group();
  root.name = 'weapon_sniper_rifle';

  const body = group(root, 'BODY');
  // Precision milled long-action chassis + full-length 20-MOA top scope rail
  box(body, 0.062, 0.064, 0.38, P.receiver, 0, 0.012, 0.0, 'CHASSIS');
  box(body, 0.066, 0.016, 0.34, P.anodizedAluminum, 0, -0.016, 0.01, 'CHASSIS_BEDDING_BLOCK');
  const topRail = createPicatinnyRail(0.36, 16, P.steelDark);
  topRail.position.set(0, 0.048, -0.02);
  body.add(topRail);
  const sr90Trig = createTriggerAssembly(P.steelDark, P.brushed, 1.05, 1.0);
  sr90Trig.position.set(0, -0.024, 0.052);
  body.add(sr90Trig);
  addReceiverDetails(body, 0, 0.012, 0.01, 0.062, 0.32);

  const barrel = group(root, 'BARREL_ASSEMBLY');
  // KeyMod / M-LOK long-range aluminum forend shroud with cooling vents
  box(barrel, 0.052, 0.050, 0.31, P.oliveDrab, 0, 0.008, -0.35, 'RAIL_SHROUD');
  const foreTopRail = createPicatinnyRail(0.28, 12, P.steelDark);
  foreTopRail.position.set(0, 0.037, -0.35);
  barrel.add(foreTopRail);
  for (let i = 0; i < 5; i++) {
    box(barrel, 0.055, 0.009, 0.034, P.rubber, 0, 0.010, -0.23 - i * 0.056, `SHROUD_VENT_${i}`);
  }
  // Turned heavy match-grade stepped sniper barrel via LatheGeometry
  const sniperBarrelProfile: Array<[number, number]> = [
    [0.0165, -0.18],
    [0.0155, -0.45],
    [0.0142, -0.58],
    [0.0135, -0.78],
    [0.0130, -0.90],
  ];
  const barrelMesh = new THREE.Mesh(latheGeoZ('sr90_match_barrel', sniperBarrelProfile, 22), P.steelDark);
  barrelMesh.name = 'FLUTED_BARREL';
  barrelMesh.position.set(0, 0.018, 0);
  barrel.add(barrelMesh);
  // Longitudinal barrel cooling flutes along exposed match barrel
  for (let f = 0; f < 4; f++) {
    const ang = (f * Math.PI) / 2 + Math.PI / 4;
    box(
      barrel,
      0.0032,
      0.0032,
      0.34,
      P.titaniumSilver,
      Math.cos(ang) * 0.0132,
      0.018 + Math.sin(ang) * 0.0132,
      -0.69,
      `BARREL_FLUTE_${f}`
    );
  }
  // Heavy tank-style dual-chamber anti-recoil muzzle brake (ends at -0.99)
  const brake = createMuzzleBrake(P.gunmetal);
  brake.scale.set(1.42, 1.38, 1.55);
  brake.position.set(0, 0.018, -0.942);
  barrel.add(brake);

  // Folded tactical steel bipod under forend
  box(barrel, 0.038, 0.018, 0.034, P.steelDark, 0, -0.024, -0.48, 'BIPOD_YOKE');
  addCyl(barrel, 0.006, 0.006, 0.22, P.steel, -0.022, -0.032, -0.37, 'BIPOD_LEG_L', true);
  addCyl(barrel, 0.006, 0.006, 0.22, P.steel, 0.022, -0.032, -0.37, 'BIPOD_LEG_R', true);
  addCyl(barrel, 0.0085, 0.0085, 0.018, P.rubber, -0.022, -0.032, -0.26, 'BIPOD_FOOT_L', true);
  addCyl(barrel, 0.0085, 0.0085, 0.018, P.rubber, 0.022, -0.032, -0.26, 'BIPOD_FOOT_R', true);

  // CNC-turned variable-power long-range sniper scope seated cleanly on top rail
  const optic = createScopeSight(P.steelDark);
  optic.scale.set(1.18, 1.18, 1.28);
  optic.position.set(0, 0.056, -0.04);
  root.add(optic);

  // Precision adjustable sniper buttstock with elevating cheek riser, rear monopod & rubber buttpad
  const stock = group(root, 'STOCK_ASSEMBLY');
  const sniperStockProfile: Array<[number, number]> = [
    [0.19, 0.036],
    [0.44, 0.036],
    [0.45, -0.068],
    [0.37, -0.068],
    [0.35, -0.020],
    [0.25, -0.020],
    [0.19, -0.032],
  ];
  const stockGeo = extrudeSideProfileX('sr90_precision_stock', sniperStockProfile, 0.052, 0.0032, 0.0032);
  const stockMesh = new THREE.Mesh(stockGeo, P.oliveDrab);
  stockMesh.name = 'STOCK';
  stock.add(stockMesh);
  box(stock, 0.054, 0.026, 0.16, P.rubber, 0, 0.052, 0.31, 'CHEEK_RISER');
  addCyl(stock, 0.005, 0.005, 0.034, P.brushed, 0, 0.032, 0.27, 'CHEEK_POST_F', false);
  addCyl(stock, 0.005, 0.005, 0.034, P.brushed, 0, 0.032, 0.35, 'CHEEK_POST_R', false);
  box(stock, 0.056, 0.112, 0.024, P.rubber, 0, -0.014, 0.46, 'BUTT_PAD');
  addCyl(stock, 0.009, 0.009, 0.048, P.knurledSteel, 0, -0.072, 0.40, 'REAR_MONOPOD', false);

  const grip = createErgonomicPistolGrip(0.125, P.polymer);
  grip.position.set(0, -0.095, 0.10);
  grip.rotation.x = -0.22;
  root.add(grip);

  // Detachable 5-round .338 Lapua steel box magazine
  const mag = group(root, 'MAGAZINE', 0, -0.066, -0.02);
  box(mag, 0.036, 0.088, 0.078, P.steelDark, 0, -0.022, 0, 'MAG_BODY');
  box(mag, 0.040, 0.014, 0.082, P.rubber, 0, -0.068, 0, 'MAG_BASE_PAD');

  // Turned stainless bolt body + swept bolt handle + knurled tactical bolt knob
  const bolt = group(root, 'BOLT_OR_PUMP', 0.036, 0.028, 0.07);
  cylZ(bolt, 0.011, 0.09, P.brushed, -0.018, 0, -0.02, 16, 'BOLT_CYLINDER');
  const boltArm = box(bolt, 0.028, 0.009, 0.012, P.brushed, 0.004, -0.004, 0.016, 'BOLT_ARM');
  boltArm.rotation.z = -0.35;
  const knob = new THREE.Mesh(sphereGeo(0.0125, 14, 12), P.knurledSteel);
  knob.name = 'BOLT_KNOB';
  knob.position.set(0.022, -0.012, 0.022);
  bolt.add(knob);

  const left = addHands(root, { gripZ: 0.1, foreZ: -0.28, accentHex: CYAN });
  return finishRig(root, mag, bolt, left, makeMuzzleFlash(CYAN, 0.085, -0.99), 'sniper_rifle');
}

// ---------------------------------------------------------------------------------------------
// SG-12 BREACHER (id: shotgun) — muzzle origin z = -0.70
// 12-Gauge Tactical Pump-Action Breaching Shotgun:
// Steel receiver with machined top rail & loading gate, over-under heavy smoothbore barrel +
// full-length tubular magazine, perforated heat shield, ribbed walnut forend pump,
// breacher standoff choke, walnut stock with rubber buttpad, and side-saddle with 12G red/brass shells.
// ---------------------------------------------------------------------------------------------
export function buildSG12(): WeaponViewmodelRig {
  const root = new THREE.Group();
  root.name = 'weapon_shotgun';

  const body = group(root, 'BODY');
  box(body, 0.062, 0.068, 0.29, P.receiver, 0, 0.012, 0.02, 'RECEIVER');
  box(body, 0.006, 0.022, 0.084, P.brushed, 0.031, 0.016, 0.01, 'EJECTION_PORT_GATE');
  const topRail = createPicatinnyRail(0.20, 9, P.steelDark);
  topRail.position.set(0, 0.050, -0.01);
  body.add(topRail);
  const sg12Trig = createTriggerAssembly(P.steelDark, P.brushed, 1.0, 1.0);
  sg12Trig.position.set(0, -0.024, 0.060);
  body.add(sg12Trig);
  addReceiverDetails(body, 0, 0.010, 0.02, 0.062, 0.24);

  const barrel = group(root, 'BARREL_ASSEMBLY');
  // 18.5" heavy blued steel smoothbore barrel + underbarrel tubular magazine + steel clamp
  cylZ(barrel, 0.018, 0.52, P.steelDark, 0, 0.024, -0.42, 22, 'BARREL');
  cylZ(barrel, 0.0155, 0.44, P.gunmetal, 0, -0.016, -0.38, 20, 'MAGAZINE_TUBE');
  cylZ(barrel, 0.017, 0.024, P.knurledSteel, 0, -0.016, -0.60, 18, 'MAG_TUBE_CAP');
  box(barrel, 0.036, 0.058, 0.022, P.steelDark, 0, 0.004, -0.54, 'BARREL_TUBE_CLAMP');
  // Perforated steel heat shield wrapping top of barrel
  cylZ(barrel, 0.022, 0.28, P.anodizedAluminum, 0, 0.028, -0.32, 16, 'HEAT_SHIELD');
  for (let i = 0; i < 6; i++) {
    box(barrel, 0.042, 0.008, 0.018, P.rubber, 0, 0.038, -0.21 - i * 0.044, `SHIELD_VENT_${i}`);
  }
  // Serrated tactical door-breacher standoff choke (ends at -0.70)
  coneZ(barrel, 0.023, 0.019, 0.052, P.knurledSteel, 0, 0.024, -0.678, 16);
  box(barrel, 0.010, 0.016, 0.014, P.steelDark, 0, 0.048, -0.64, 'FRONT_SIGHT_RAMP');
  box(barrel, 0.0045, 0.007, 0.007, P.brushed, 0, 0.056, -0.64, 'BEAD_SIGHT');

  // Ribbed matte tactical polymer pump-action forend slide
  const pump = group(root, 'BOLT_OR_PUMP', 0, -0.016, -0.30);
  addCyl(pump, 0.0275, 0.0255, 0.175, P.polymer, 0, 0, 0, 'PUMP_SLAB', true);
  for (let i = 0; i < 6; i++) {
    addCyl(pump, 0.0288, 0.0288, 0.007, P.rubber, 0, 0, -0.068 + i * 0.027, `PUMP_GROOVE_${i}`, true);
  }
  // Twin steel action bars connecting pump back into receiver
  box(pump, 0.005, 0.007, 0.18, P.brushed, -0.022, 0.008, 0.12, 'ACTION_BAR_L');
  box(pump, 0.005, 0.007, 0.18, P.brushed, 0.022, 0.008, 0.12, 'ACTION_BAR_R');

  // Ghost-ring rear sight housing
  const optic = group(root, 'OPTIC');
  box(optic, 0.032, 0.016, 0.038, P.steelDark, 0, 0.060, -0.01, 'GHOST_RING_BASE');

  // Contoured matte-black tactical polymer shotgun stock with textured recoil pad
  const stock = group(root, 'STOCK_ASSEMBLY');
  const sgStockProfile: Array<[number, number]> = [
    [0.14, 0.024],
    [0.39, 0.014],
    [0.40, -0.088],
    [0.24, -0.056],
    [0.14, -0.030],
  ];
  const sgStockGeo = extrudeSideProfileX('sg12_tactical_stock', sgStockProfile, 0.048, 0.004, 0.004);
  const sgStockMesh = new THREE.Mesh(sgStockGeo, P.polymer);
  sgStockMesh.name = 'STOCK';
  stock.add(sgStockMesh);
  box(stock, 0.052, 0.108, 0.024, P.rubber, 0, -0.036, 0.405, 'BUTT_PAD');

  const grip = createErgonomicPistolGrip(0.118, P.polymer);
  grip.position.set(0, -0.092, 0.11);
  grip.rotation.x = -0.28;
  root.add(grip);

  // Left-side tactical shell saddle carrying 5 realistic 12-gauge crimson hulls with brass rims
  const saddle = group(root, 'MAGAZINE', -0.038, 0.006, 0.02);
  box(saddle, 0.012, 0.046, 0.175, P.steelDark, 0.003, 0, 0, 'CARRIER');
  for (let i = 0; i < 5; i++) {
    const sz = -0.064 + i * 0.032;
    const hull = new THREE.Mesh(cylGeoY(0.0105, 0.0105, 0.046, 12), P.shellHull);
    hull.name = `SHELL_HULL_${i}`;
    hull.position.set(-0.008, -0.002, sz);
    saddle.add(hull);
    const brass = new THREE.Mesh(cylGeoY(0.0112, 0.0112, 0.013, 12), P.brass);
    brass.name = `SHELL_BRASS_${i}`;
    brass.position.set(-0.008, 0.024, sz);
    saddle.add(brass);
  }

  const left = addHands(root, { gripZ: 0.11, foreZ: -0.3, accentHex: CYAN });
  return finishRig(root, saddle, pump, left, makeMuzzleFlash(CYAN, 0.095, -0.7), 'shotgun');
}

export const SIGNATURE_BUILDERS: Partial<Record<WeaponId, () => WeaponViewmodelRig>> = {
  assault_rifle: buildVX47,
  smg: buildK9,
  sniper_rifle: buildSR90,
  shotgun: buildSG12,
};

/** Returns a signature rig, or null if the weapon has no custom builder yet. */
export function createSignatureModel(id: WeaponId): WeaponViewmodelRig | null {
  const b = SIGNATURE_BUILDERS[id];
  return b ? b() : null;
}
