import * as THREE from 'three';
import type { WeaponViewmodelRig } from '../ProceduralModels';
import {
  box,
  createClassicWoodStock,
  createErgonomicPistolGrip,
  createForegrip,
  createPicatinnyRail,
  createPistolFrame,
  createPistolSlide,
  createRevolverCylinder,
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
 * BATCH 5 — PISTOLS, REVOLVERS & LAUNCHERS (9 Remastered Individual CAD-Grade Firearms)
 * Uses true pistol slide/frame geometry, 6-chamber fluted revolver cylinders with brass rims,
 * turned 40mm launcher barrels, sculpted walnut furniture, curved TubeGeometry trigger guards,
 * authentic military Factory PBR finishes (zero neon/cobalt/gold toy paint), and explicit weaponId.
 */

// -----------------------------------------------------------------------------
// 1. G18 — Glock 18C 9x19mm Select-Fire Machine Pistol (muzzle -0.17)
// Matte black Gen3 polymer frame with finger grooves & accessory rail,
// matte Tenifer ported slide with compensator cuts & left fire-selector switch,
// extended 33-round matte black polymer stick magazine.
// -----------------------------------------------------------------------------
export function buildG18Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_g18';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const frame = createPistolFrame(0.215, 0.116, MAT.polymer, MAT.steelDark);
  frame.position.set(0, -0.008, -0.025);
  body.add(frame);
  group.add(body);

  // Reciprocating matte Tenifer ported Glock 18C slide (front at -0.158)
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.018, -0.044);
  const slide = createPistolSlide(0.225, 0.031, 0.034, MAT.teniferSlide, MAT.steelDark, { portedTop: true });
  bolt.add(
    slide,
    // Signature Glock 18C left-side semi/full-auto rotary selector switch
    cyl(0.0068, 0.0068, 0.008, MAT.knurledSteel, -0.018, 0.002, 0.068, 12),
    // Top V-port compensator slots near front of slide
    box(0.012, 0.005, 0.016, MAT.rubber, -0.006, 0.0175, -0.072),
    box(0.012, 0.005, 0.016, MAT.rubber, 0.006, 0.0175, -0.072)
  );
  group.add(bolt);

  // Internal 9mm barrel ending at -0.17
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  barrel.add(
    cyl(0.0076, 0.0076, 0.145, MAT.bluedSteel, 0, 0.018, -0.098, 18),
    cyl(0.0050, 0.0050, 0.008, MAT.rubber, 0, 0.018, -0.169, 14) // Bore crown
  );
  group.add(barrel);

  // Low-profile 3-dot white combat iron sights
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.018, 0.008, 0.012, MAT.steelDark, 0, 0.039, 0.052),
    box(0.006, 0.009, 0.012, MAT.steelDark, 0, 0.039, -0.145),
    box(0.003, 0.003, 0.004, MAT.arcticAlloy, 0, 0.041, -0.144) // White front dot
  );
  group.add(optic);

  // Signature extended 33-round Glock 18 polymer stick magazine
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.118, 0.062);
  const magBody = box(0.023, 0.165, 0.032, MAT.polymer, 0, 0, 0);
  magBody.rotation.x = -0.22;
  const magPad = box(0.028, 0.016, 0.038, MAT.rubber, 0, -0.084, 0.018);
  magPad.rotation.x = -0.22;
  mag.add(magBody, magPad);
  group.add(mag);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  stock.add(box(0.030, 0.012, 0.038, MAT.polymer, 0, -0.105, 0.056)); // Flared magwell skirt
  group.add(stock);

  const rightHand = buildTriggerHand(0.042, -0.068);
  const leftHand = buildSupportHand(-0.02, -0.062, accent);
  const muzzle = buildMuzzleFlash(-0.17, 0.018, accent, 0.044);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'g18');
}

// -----------------------------------------------------------------------------
// 2. HAND_CANNON — Heavy .500 Magnum Slab-Barrel Revolver (muzzle -0.305)
// Machined gunmetal magnum frame, 6-flute heavy cylinder with brass cartridges,
// ventilated slab-sided bull barrel with recoil ports, checkered walnut grip.
// -----------------------------------------------------------------------------
export function buildHandCannonRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_hand_cannon';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const hcFrameProfile: Array<[number, number]> = [
    [-0.105, 0.044],
    [0.058, 0.044],
    [0.074, 0.016],
    [0.064, -0.028],
    [0.018, -0.032],
    [-0.095, -0.026],
  ];
  const frameMesh = new THREE.Mesh(
    extrudeSideProfileX('hand_cannon_frame', hcFrameProfile, 0.034, 0.003, 0.003),
    MAT.gunmetal
  );
  frameMesh.name = 'REVOLVER_FRAME';
  body.add(
    frameMesh,
    box(0.010, 0.022, 0.020, MAT.stainlessMatch, 0, 0.042, 0.058), // Exposed spur hammer
    box(0.008, 0.012, 0.018, MAT.knurledSteel, -0.019, 0.012, 0.032) // Cylinder release thumb latch
  );
  const trig = createTriggerAssembly(MAT.gunmetal, MAT.stainlessMatch, 0.90, 0.90);
  trig.position.set(0, -0.024, 0.012);
  body.add(trig);
  group.add(body);

  // Heavy slab-sided ventilated magnum barrel with full underlug ending at -0.305
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const slabProfile: Array<[number, number]> = [
    [-0.095, 0.042],
    [-0.295, 0.040],
    [-0.305, 0.030],
    [-0.305, 0.002],
    [-0.295, -0.008],
    [-0.095, -0.008],
  ];
  const slabMesh = new THREE.Mesh(
    extrudeSideProfileX('hand_cannon_slab_brl', slabProfile, 0.030, 0.003, 0.003),
    MAT.parkerized
  );
  slabMesh.name = 'BARREL';
  barrel.add(
    slabMesh,
    cyl(0.0095, 0.0095, 0.014, MAT.rubber, 0, 0.028, -0.300, 14) // Large .50 bore mouth
  );
  // Ventilated upper barrel rib slots
  for (let i = 0; i < 4; i++) {
    barrel.add(box(0.033, 0.008, 0.022, MAT.rubber, 0, 0.035, -0.13 - i * 0.040));
  }
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.018, 0.009, 0.018, MAT.steelDark, 0, 0.048, 0.038),
    box(0.008, 0.014, 0.022, MAT.steelDark, 0, 0.048, -0.285)
  );
  group.add(optic);

  // Fluted 6-chamber magnum revolver cylinder with visible brass rims
  const mag = createRevolverCylinder(0.026, 0.072, MAT.stainlessMatch);
  mag.name = 'MAGAZINE';
  mag.position.set(0, 0.010, -0.035);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.042, 0.056);
  bolt.add(box(0.010, 0.018, 0.016, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  // Sculpted checkered walnut revolver grip
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const revGripProfile: Array<[number, number]> = [
    [0.036, 0.012],
    [0.078, 0.006],
    [0.106, -0.098],
    [0.056, -0.104],
    [0.038, -0.034],
  ];
  stock.add(
    new THREE.Mesh(
      extrudeSideProfileX('hand_cannon_grip', revGripProfile, 0.036, 0.005, 0.005),
      MAT.walnutCheckered
    )
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.068, -0.064);
  const leftHand = buildSupportHand(-0.01, -0.060, accent);
  const muzzle = buildMuzzleFlash(-0.305, 0.028, accent, 0.062);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'hand_cannon');
}

// -----------------------------------------------------------------------------
// 3. M1873 — Colt Single Action Army "Peacemaker" .45 Revolver (muzzle -0.295)
// Classic blued steel frame, 6-flute blued cylinder, round tapered cavalry barrel
// with right-side ejector rod tube, curved oiled walnut plowhandle grip.
// -----------------------------------------------------------------------------
export function buildM1873Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m1873';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const saaFrameProfile: Array<[number, number]> = [
    [-0.085, 0.038],
    [0.048, 0.038],
    [0.066, 0.012],
    [0.056, -0.024],
    [-0.085, -0.022],
  ];
  const frameMesh = new THREE.Mesh(
    extrudeSideProfileX('m1873_saa_frame', saaFrameProfile, 0.028, 0.003, 0.003),
    MAT.gunmetal
  );
  frameMesh.name = 'REVOLVER_FRAME';
  body.add(
    frameMesh,
    box(0.008, 0.024, 0.022, MAT.bluedSteel, 0, 0.040, 0.046), // Tall SAA hammer spur
    box(0.030, 0.012, 0.042, MAT.brass, 0, -0.024, 0.012) // Classic brass grip backstrap/guard base
  );
  const trig = createTriggerAssembly(MAT.brass, MAT.bluedSteel, 0.84, 0.84);
  trig.position.set(0, -0.020, 0.008);
  body.add(trig);
  group.add(body);

  // Turned 7.5" cavalry blued round barrel + side ejector rod housing ending at -0.295
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const saaBrlProfile: Array<[number, number]> = [
    [0.0115, -0.082],
    [0.0102, -0.292],
    [0.0055, -0.295],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m1873_barrel', saaBrlProfile, 20), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.026, 0);
  barrel.add(
    brlMesh,
    cyl(0.0055, 0.0055, 0.145, MAT.bluedSteel, 0.010, 0.012, -0.155, 12), // Right-side ejector rod housing
    cyl(0.0032, 0.0032, 0.140, MAT.stainlessMatch, 0.010, 0.012, -0.165, 10) // Ejector rod tip
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.014, 0.006, 0.016, MAT.gunmetal, 0, 0.041, 0.032), // Top-strap notch
    box(0.004, 0.014, 0.018, MAT.bluedSteel, 0, 0.041, -0.278) // Tall crescent blade front sight
  );
  group.add(optic);

  const mag = createRevolverCylinder(0.0215, 0.056, MAT.bluedSteel);
  mag.name = 'MAGAZINE';
  mag.position.set(0, 0.010, -0.028);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.040, 0.046);
  bolt.add(box(0.008, 0.018, 0.014, MAT.bluedSteel, 0, 0, 0));
  group.add(bolt);

  // Iconic Colt SAA curved "plowhandle" oiled walnut grip
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const plowProfile: Array<[number, number]> = [
    [0.030, 0.010],
    [0.068, 0.004],
    [0.098, -0.042],
    [0.106, -0.096],
    [0.064, -0.106],
    [0.046, -0.056],
    [0.034, -0.024],
  ];
  stock.add(
    new THREE.Mesh(
      extrudeSideProfileX('m1873_plowhandle', plowProfile, 0.030, 0.005, 0.005),
      MAT.walnutOiled
    )
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.065, -0.062);
  const leftHand = buildSupportHand(0.01, -0.058, accent);
  const muzzle = buildMuzzleFlash(-0.295, 0.026, accent, 0.05);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'm1873');
}

// -----------------------------------------------------------------------------
// 4. M1917 — S&W / Colt M1917 .45 ACP Military Service Revolver (muzzle -0.225)
// Parkerized military steel frame, 6-flute service cylinder, 5.5" round service
// barrel with exposed under-barrel ejector rod, checkered walnut grips + lanyard ring.
// -----------------------------------------------------------------------------
export function buildM1917Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m1917';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const m17FrameProfile: Array<[number, number]> = [
    [-0.088, 0.038],
    [0.050, 0.038],
    [0.064, 0.012],
    [0.054, -0.026],
    [-0.088, -0.024],
  ];
  const frameMesh = new THREE.Mesh(
    extrudeSideProfileX('m1917_service_frame', m17FrameProfile, 0.030, 0.003, 0.003),
    MAT.parkerized
  );
  frameMesh.name = 'REVOLVER_FRAME';
  body.add(
    frameMesh,
    box(0.009, 0.020, 0.018, MAT.steelDark, 0, 0.038, 0.048),
    box(0.007, 0.010, 0.016, MAT.knurledSteel, -0.017, 0.010, 0.028)
  );
  const trig = createTriggerAssembly(MAT.parkerized, MAT.brushed, 0.86, 0.86);
  trig.position.set(0, -0.022, 0.010);
  body.add(trig);
  group.add(body);

  // Turned 5.5" parkerized military service barrel + under-barrel ejector rod ending at -0.225
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const m17BrlProfile: Array<[number, number]> = [
    [0.0122, -0.084],
    [0.0106, -0.222],
    [0.0055, -0.225],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m1917_barrel', m17BrlProfile, 20), MAT.parkerized);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.024, 0);
  barrel.add(
    brlMesh,
    cyl(0.0044, 0.0044, 0.092, MAT.steelDark, 0, 0.006, -0.132, 12), // Unshrouded ejector rod
    box(0.010, 0.014, 0.016, MAT.parkerized, 0, 0.014, -0.178) // Front ejector lock lug
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.014, 0.006, 0.014, MAT.parkerized, 0, 0.041, 0.030),
    box(0.004, 0.012, 0.018, MAT.parkerized, 0, 0.039, -0.210)
  );
  group.add(optic);

  const mag = createRevolverCylinder(0.0225, 0.056, MAT.parkerized);
  mag.name = 'MAGAZINE';
  mag.position.set(0, 0.010, -0.028);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.038, 0.048);
  bolt.add(box(0.009, 0.016, 0.014, MAT.steelDark, 0, 0, 0));
  group.add(bolt);

  // Checkered walnut WWII service grip + steel butt lanyard ring
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const gripProfile: Array<[number, number]> = [
    [0.032, 0.010],
    [0.072, 0.004],
    [0.098, -0.092],
    [0.052, -0.098],
    [0.034, -0.026],
  ];
  const lanyardGeo = tubeCurveGeo(
    'm1917_lanyard',
    [
      [0, -0.095, 0.070],
      [0, -0.108, 0.074],
      [0, -0.108, 0.088],
      [0, -0.095, 0.084],
    ],
    0.0024,
    14,
    8
  );
  stock.add(
    new THREE.Mesh(
      extrudeSideProfileX('m1917_walnut_grip', gripProfile, 0.032, 0.0045, 0.0045),
      MAT.walnutCheckered
    ),
    new THREE.Mesh(lanyardGeo, MAT.steelDark)
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.062, -0.062);
  const leftHand = buildSupportHand(0.0, -0.058, accent);
  const muzzle = buildMuzzleFlash(-0.225, 0.024, accent, 0.048);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'm1917');
}

// -----------------------------------------------------------------------------
// 5. M500 — Smith & Wesson Model 500 .500 S&W Magnum Revolver (muzzle -0.368)
// Satin stainless X-frame, massive 5-shot fluted stainless cylinder,
// long 8.375" full-underlug barrel with integrated muzzle compensator, rubber grip.
// -----------------------------------------------------------------------------
export function buildM500Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m500';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const xFrameProfile: Array<[number, number]> = [
    [-0.108, 0.044],
    [0.058, 0.044],
    [0.074, 0.014],
    [0.064, -0.028],
    [-0.105, -0.026],
  ];
  const frameMesh = new THREE.Mesh(
    extrudeSideProfileX('m500_xframe', xFrameProfile, 0.036, 0.003, 0.003),
    MAT.stainlessMatch
  );
  frameMesh.name = 'X_FRAME';
  body.add(
    frameMesh,
    box(0.010, 0.022, 0.020, MAT.gunmetal, 0, 0.042, 0.058), // Case-hardened hammer
    box(0.008, 0.012, 0.018, MAT.steelDark, -0.020, 0.012, 0.032) // Cylinder thumb release
  );
  const trig = createTriggerAssembly(MAT.stainlessMatch, MAT.gunmetal, 0.92, 0.92);
  trig.position.set(0, -0.024, 0.014);
  body.add(trig);
  group.add(body);

  // Iconic long 8.375" satin stainless full-underlug barrel + ported compensator (-0.368)
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const lugProfile: Array<[number, number]> = [
    [-0.105, 0.042],
    [-0.366, 0.040],
    [-0.368, 0.024],
    [-0.366, -0.004],
    [-0.105, -0.006],
  ];
  const brlMesh = new THREE.Mesh(
    extrudeSideProfileX('m500_underlug_brl', lugProfile, 0.028, 0.0035, 0.0035),
    MAT.stainlessMatch
  );
  brlMesh.name = 'BARREL';
  barrel.add(
    brlMesh,
    cyl(0.013, 0.013, 0.25, MAT.stainlessMatch, 0, 0.026, -0.23, 20), // Upper barrel spine
    box(0.031, 0.016, 0.012, MAT.rubber, 0, 0.026, -0.342), // Compensator port 1
    box(0.031, 0.016, 0.012, MAT.rubber, 0, 0.026, -0.356), // Compensator port 2
    cyl(0.0095, 0.0095, 0.010, MAT.rubber, 0, 0.026, -0.366, 14) // .500 bore
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.018, 0.010, 0.022, MAT.steelDark, 0, 0.049, 0.036), // Micro-adjustable rear sight
    box(0.008, 0.014, 0.024, MAT.steelDark, 0, 0.048, -0.322) // Hi-vis ramped front sight
  );
  group.add(optic);

  const mag = createRevolverCylinder(0.027, 0.076, MAT.stainlessMatch);
  mag.name = 'MAGAZINE';
  mag.position.set(0, 0.010, -0.038);
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.042, 0.056);
  bolt.add(box(0.010, 0.018, 0.016, MAT.gunmetal, 0, 0, 0));
  group.add(bolt);

  // Overmolded Hogue-style shock-absorbing matte rubber finger-groove grip
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const hogueProfile: Array<[number, number]> = [
    [0.036, 0.012],
    [0.080, 0.006],
    [0.108, -0.100],
    [0.056, -0.106],
    [0.036, -0.034],
  ];
  stock.add(
    new THREE.Mesh(
      extrudeSideProfileX('m500_rubber_grip', hogueProfile, 0.038, 0.005, 0.005),
      MAT.rubber
    )
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.068, -0.066);
  const leftHand = buildSupportHand(-0.02, -0.062, accent);
  const muzzle = buildMuzzleFlash(-0.368, 0.026, accent, 0.065);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'm500');
}

// -----------------------------------------------------------------------------
// 6. MINI_UZI — IMI Mini Uzi 9x19mm Compact Machine Pistol (muzzle -0.23)
// Stamped rectangular parkerized steel receiver with top cocking knob,
// ribbed black polymer forend & central grip-magwell, knurled barrel nut,
// side-folding wire stock, 32-rd vertical steel stick magazine.
// -----------------------------------------------------------------------------
export function buildMiniUziRig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_mini_uzi';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const uziRecProfile: Array<[number, number]> = [
    [-0.145, 0.042],
    [0.115, 0.042],
    [0.115, -0.016],
    [0.042, -0.024],
    [-0.145, -0.022],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('mini_uzi_rec', uziRecProfile, 0.046, 0.0025, 0.0025),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  body.add(
    recMesh,
    box(0.048, 0.012, 0.24, MAT.steelDark, 0, 0.043, -0.015), // Stamped top cover
    box(0.050, 0.034, 0.11, MAT.polymer, 0, -0.008, -0.095), // Ribbed polymer forend
    box(0.006, 0.016, 0.048, MAT.stainlessMatch, 0.024, 0.018, -0.01) // Ejection port
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 0.90, 0.90);
  trig.position.set(0, -0.024, -0.032);
  body.add(trig);
  group.add(body);

  // Knurled IMI barrel retaining nut + stubby ported 9mm barrel ending at -0.23
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const uziBrlProfile: Array<[number, number]> = [
    [0.0175, -0.142],
    [0.0175, -0.168], // Knurled barrel nut
    [0.0110, -0.172],
    [0.0110, -0.228],
    [0.006, -0.230],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('mini_uzi_barrel', uziBrlProfile, 20), MAT.bluedSteel);
  brlMesh.name = 'BARREL';
  brlMesh.position.set(0, 0.018, 0);
  barrel.add(brlMesh);
  group.add(barrel);

  // Protective Uzi sheet-metal sight ears front & rear
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.022, 0.012, 0.022, MAT.parkerized, 0, 0.052, 0.088),
    box(0.020, 0.014, 0.020, MAT.parkerized, 0, 0.052, -0.125)
  );
  group.add(optic);

  // Iconic top-mounted Mini Uzi charging knob
  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.052, -0.015);
  bolt.add(box(0.024, 0.010, 0.028, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  // 32-round blued steel stick magazine protruding from bottom of central grip
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.132, 0.014);
  mag.add(
    box(0.022, 0.168, 0.036, MAT.bluedSteel, 0, 0, 0),
    box(0.026, 0.010, 0.040, MAT.steelDark, 0, -0.084, 0)
  );
  group.add(mag);

  // Central polymer grip housing + folded right-side wire stock
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  stock.add(
    box(0.036, 0.105, 0.052, MAT.polymer, 0, -0.068, 0.014), // Grip + grip safety
    box(0.010, 0.010, 0.21, MAT.parkerized, 0.030, 0.022, 0.01), // Folded side wire strut
    box(0.010, 0.010, 0.21, MAT.parkerized, 0.030, -0.008, 0.01),
    box(0.016, 0.056, 0.024, MAT.steelDark, 0.030, 0.008, -0.095) // Folded buttplate
  );
  group.add(stock);

  const rightHand = buildTriggerHand(0.014, -0.068);
  const leftHand = buildSupportHand(-0.095, -0.032, accent);
  const muzzle = buildMuzzleFlash(-0.23, 0.018, accent, 0.046);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'mini_uzi');
}

// -----------------------------------------------------------------------------
// 7. M79 — Springfield M79 "Thumper" 40mm Break-Action Grenade Launcher (-0.385)
// Oiled American walnut stock & scalloped forearm, parkerized break-open receiver,
// wide turned 40mm blued-aluminum rifled barrel, folding quadrant leaf sight,
// 40x46mm brass-cased / OD-green HE grenade round.
// -----------------------------------------------------------------------------
export function buildM79Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_m79';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const m79RecProfile: Array<[number, number]> = [
    [-0.115, 0.044],
    [0.055, 0.044],
    [0.092, 0.018],
    [0.092, -0.026],
    [0.042, -0.038],
    [-0.115, -0.034],
  ];
  const recMesh = new THREE.Mesh(
    extrudeSideProfileX('m79_receiver', m79RecProfile, 0.058, 0.0035, 0.0035),
    MAT.parkerized
  );
  recMesh.name = 'RECEIVER';
  // Barrel hinge pivot bolt
  const hingePin = new THREE.Mesh(cylGeoX(0.0085, 0.0085, 0.064, 14), MAT.steelDark);
  hingePin.position.set(0, -0.016, -0.088);
  body.add(
    recMesh,
    hingePin,
    box(0.018, 0.010, 0.036, MAT.knurledSteel, 0, 0.046, 0.032) // Top break-action locking latch
  );
  const trig = createTriggerAssembly(MAT.parkerized, MAT.brushed, 1.04, 1.0);
  trig.position.set(0, -0.028, 0.048);
  body.add(trig);
  group.add(body);

  // Turned 40mm blued-aluminum rifled barrel ending cleanly at -0.385 + sculpted walnut forearm
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const m79BrlProfile: Array<[number, number]> = [
    [0.0285, -0.095],
    [0.0275, -0.18],
    [0.0255, -0.372],
    [0.0270, -0.382], // Flared 40mm muzzle lip
    [0.0205, -0.385],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('m79_40mm_barrel', m79BrlProfile, 26), MAT.gunmetal);
  brlMesh.name = 'BARREL_40MM';
  brlMesh.position.set(0, 0.022, 0);
  const foreProfile: Array<[number, number]> = [
    [-0.10, 0.014],
    [-0.275, 0.010],
    [-0.265, -0.026],
    [-0.10, -0.032],
  ];
  const foreMesh = new THREE.Mesh(
    extrudeSideProfileX('m79_walnut_forend', foreProfile, 0.056, 0.005, 0.005),
    MAT.walnutOiled
  );
  foreMesh.name = 'WOOD_FOREND';
  barrel.add(
    brlMesh,
    foreMesh,
    cyl(0.020, 0.020, 0.010, MAT.rubber, 0, 0.022, -0.382, 20) // Deep 40mm bore opening
  );
  group.add(barrel);

  // Signature M79 quadrant leaf rear ladder sight & tall blade front sight
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.034, 0.016, 0.058, MAT.parkerized, 0, 0.054, -0.155), // Folded quadrant sight frame
    box(0.022, 0.018, 0.016, MAT.steelDark, 0, 0.054, -0.355) // Winged front sight blade
  );
  group.add(optic);

  // 40x46mm grenade cartridge seated in breach
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, 0.022, -0.105);
  mag.add(
    cyl(0.0195, 0.0195, 0.048, MAT.brass, 0, 0, 0.016, 18),
    cyl(0.0185, 0.014, 0.040, MAT.odGreenPolymer, 0, 0, -0.026, 18)
  );
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0, 0.046, 0.032);
  bolt.add(box(0.016, 0.010, 0.032, MAT.steelDark, 0, 0, 0));
  group.add(bolt);

  // Classic oiled American walnut M79 buttstock with thick rubber recoil pad
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const woodStock = createClassicWoodStock(0.28, MAT.walnutOiled, MAT.rubber);
  woodStock.position.set(0, -0.002, 0.080);
  stock.add(woodStock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.10, -0.056);
  const leftHand = buildSupportHand(-0.19, -0.030, accent);
  const muzzle = buildMuzzleFlash(-0.385, 0.022, accent, 0.095);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'm79');
}

// -----------------------------------------------------------------------------
// 8. MGL-140 — Milkor MGL-140 6-Shot 40mm Revolving Grenade Launcher (-0.40)
// Parkerized hinged frame, large 6-chamber revolving 40mm cylinder with visible
// brass/OD 40mm grenades, quad-rail shroud, vertical foregrip, AR buffer stock.
// -----------------------------------------------------------------------------
export function buildMgl140Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_mgl140';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  const mglTopBar: Array<[number, number]> = [
    [-0.175, 0.068],
    [0.095, 0.068],
    [0.095, 0.044],
    [-0.175, 0.044],
  ];
  body.add(
    new THREE.Mesh(extrudeSideProfileX('mgl140_top_strap', mglTopBar, 0.058, 0.003, 0.003), MAT.parkerized),
    box(0.064, 0.096, 0.044, MAT.parkerized, 0, 0.006, 0.078), // Rear breech recoil shield
    box(0.060, 0.026, 0.24, MAT.steelDark, 0, -0.054, -0.045) // Lower frame yoke under drum
  );
  const topRail = createPicatinnyRail(0.24, 11, MAT.steelDark);
  topRail.position.set(0, 0.072, -0.04);
  body.add(topRail);
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.056, 0.046);
  body.add(trig);
  group.add(body);

  // Quad-rail shroud + 40mm rifled launcher barrel ending cleanly at -0.40 + vertical foregrip
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const mglBrlProfile: Array<[number, number]> = [
    [0.0285, -0.17],
    [0.0265, -0.388],
    [0.0280, -0.398],
    [0.0210, -0.400],
  ];
  const brlMesh = new THREE.Mesh(latheGeoZ('mgl140_barrel', mglBrlProfile, 24), MAT.gunmetal);
  brlMesh.name = 'BARREL_40MM';
  brlMesh.position.set(0, 0.024, 0);
  const railShroud = box(0.064, 0.066, 0.145, MAT.parkerized, 0, 0.020, -0.245);
  railShroud.name = 'QUAD_RAIL_SHROUD';
  const vfg = createForegrip(MAT.polymer);
  vfg.position.set(0, -0.016, -0.25);
  barrel.add(
    brlMesh,
    railShroud,
    vfg,
    cyl(0.0205, 0.0205, 0.010, MAT.rubber, 0, 0.024, -0.398, 20)
  );
  group.add(barrel);

  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.028, 0.018, 0.044, MAT.steelDark, 0, 0.082, -0.02) // Milkor M2A1 occluded eye sight mount
  );
  group.add(optic);

  // Iconic 6-chamber revolving 40mm cylinder with 6 individual fluted tubes + brass/OD rounds
  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, -0.004, -0.062);
  mag.add(
    cyl(0.068, 0.068, 0.138, MAT.parkerized, 0, 0, 0, 24), // Outer cylinder body
    cyl(0.022, 0.022, 0.152, MAT.steelDark, 0, 0, 0, 14) // Central arbor axle
  );
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + Math.PI / 6;
    const cx = Math.cos(a) * 0.043;
    const cy = Math.sin(a) * 0.043;
    mag.add(
      cyl(0.0205, 0.0205, 0.142, MAT.gunmetal, cx, cy, 0, 14), // 40mm chamber tube
      cyl(0.0180, 0.0180, 0.012, MAT.brass, cx, cy, 0.070, 12), // Rear 40mm brass case rim
      cyl(0.0165, 0.012, 0.020, MAT.odGreenPolymer, cx, cy, -0.068, 12) // Front 40mm HE ogive
    );
  }
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.036, 0.056, 0.065);
  bolt.add(box(0.018, 0.012, 0.028, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const grip = createErgonomicPistolGrip(0.118, MAT.polymer);
  grip.position.set(0, -0.095, 0.092);
  grip.rotation.x = -0.22;
  const m4Stock = createStandardStock(0.24, MAT.polymer);
  m4Stock.position.set(0, 0.014, 0.10);
  stock.add(grip, m4Stock);
  group.add(stock);

  const rightHand = buildTriggerHand(0.092, -0.088);
  const leftHand = buildSupportHand(-0.25, -0.058, accent);
  const muzzle = buildMuzzleFlash(-0.40, 0.024, accent, 0.095);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'mgl140');
}

// -----------------------------------------------------------------------------
// 9. RGS-50 — Shoulder-Fired Military Anti-Armor Rocket Launcher (muzzle -0.66)
// Matte olive-drab fiberglass launch tube, protective rubber shock bumpers,
// flared steel Venturi rear exhaust cone, optical rangefinder sight, finned HE
// warhead seated at muzzle, vertical dual grips.
// -----------------------------------------------------------------------------
export function buildRgs50Rig(): WeaponViewmodelRig {
  const group = new THREE.Group();
  group.name = 'weapon_rgs50';
  const accent = 0x22d3ee;

  const body = new THREE.Group();
  body.name = 'BODY';
  // Turned full-length military OD-green launch tube + rear flared Venturi nozzle
  const tubeProfile: Array<[number, number]> = [
    [0.056, 0.42], // Flared steel rear Venturi blast cone
    [0.042, 0.34],
    [0.042, 0.28],
    [0.048, 0.25], // Rear rubber shock bumper
    [0.048, 0.21],
    [0.043, 0.20], // Main OD composite tube
    [0.043, -0.44],
    [0.049, -0.46], // Front rubber shock bumper
    [0.049, -0.52],
    [0.044, -0.53],
    [0.044, -0.57],
    [0.036, -0.575],
  ];
  const tubeMesh = new THREE.Mesh(latheGeoZ('rgs50_launch_tube', tubeProfile, 26), MAT.odGreenPolymer);
  tubeMesh.name = 'LAUNCH_TUBE';
  tubeMesh.position.set(0, 0.018, 0);
  body.add(
    tubeMesh,
    // Protective ribbed rubber shoulder pad & front/rear shock rings
    cyl(0.050, 0.050, 0.056, MAT.rubber, 0, 0.018, -0.49, 24),
    cyl(0.050, 0.050, 0.046, MAT.rubber, 0, 0.018, 0.23, 24),
    cyl(0.055, 0.044, 0.090, MAT.parkerized, 0, 0.018, 0.38, 22), // Steel blast venturi
    box(0.056, 0.022, 0.24, MAT.polymer, 0, -0.028, 0.08) // Contoured shoulder rest
  );
  const trig = createTriggerAssembly(MAT.steelDark, MAT.brushed, 1.0, 1.0);
  trig.position.set(0, -0.044, -0.095);
  body.add(trig);
  group.add(body);

  // Finned OD-green / steel HEAT warhead protruding cleanly to -0.66
  const barrel = new THREE.Group();
  barrel.name = 'BARREL_ASSEMBLY';
  const warheadProfile: Array<[number, number]> = [
    [0.034, -0.55],
    [0.038, -0.595],
    [0.022, -0.642],
    [0.008, -0.658], // Piezo nose fuze probe
    [0.004, -0.660],
  ];
  const warhead = new THREE.Mesh(latheGeoZ('rgs50_warhead', warheadProfile, 22), MAT.parkerized);
  warhead.name = 'WARHEAD';
  warhead.position.set(0, 0.018, 0);
  barrel.add(
    warhead,
    cyl(0.037, 0.037, 0.010, MAT.brass, 0, 0.018, -0.592, 20) // Subtle brass warhead stencil band
  );
  group.add(barrel);

  // Side-mounted optical ballistic rangefinder sight
  const optic = new THREE.Group();
  optic.name = 'OPTIC';
  optic.add(
    box(0.026, 0.030, 0.040, MAT.steelDark, -0.044, 0.046, -0.14),
    cyl(0.016, 0.014, 0.115, MAT.parkerized, -0.052, 0.062, -0.14, 18),
    cyl(0.013, 0.013, 0.006, MAT.glassBlue, -0.052, 0.062, -0.198, 16)
  );
  group.add(optic);

  const mag = new THREE.Group();
  mag.name = 'MAGAZINE';
  mag.position.set(0, 0.018, -0.60);
  mag.add(cyl(0.012, 0.012, 0.024, MAT.steelDark, 0, 0, 0, 12));
  group.add(mag);

  const bolt = new THREE.Group();
  bolt.name = 'BOLT_OR_PUMP';
  bolt.position.set(0.046, 0.034, -0.08);
  bolt.add(box(0.014, 0.020, 0.034, MAT.knurledSteel, 0, 0, 0));
  group.add(bolt);

  // Trigger grip + forward support grip beneath launch tube
  const stock = new THREE.Group();
  stock.name = 'STOCK_ASSEMBLY';
  const rearGrip = createErgonomicPistolGrip(0.115, MAT.polymer);
  rearGrip.position.set(0, -0.090, -0.055);
  rearGrip.rotation.x = -0.18;
  const frontGrip = createForegrip(MAT.polymer);
  frontGrip.position.set(0, -0.030, -0.32);
  stock.add(rearGrip, frontGrip);
  group.add(stock);

  const rightHand = buildTriggerHand(-0.055, -0.084);
  const leftHand = buildSupportHand(-0.32, -0.072, accent);
  const muzzle = buildMuzzleFlash(-0.66, 0.018, accent, 0.115);
  group.add(rightHand, leftHand, muzzle);

  return finishRig(group, muzzle, mag, bolt, leftHand, 'rgs50');
}
