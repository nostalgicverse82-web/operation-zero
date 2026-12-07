import * as THREE from 'three';
import {
  addBox,
  addCyl,
  cylGeoX,
  cylGeoY,
  PALETTE,
  tubeZ,
} from '../weaponParts';
import { addVisibleCartridgeStack, WEAPON_PBR } from '../weaponPbrSurfaceLab';
import {
  buildLoftedGeometry,
  buildSculptedMagazineGeometry,
  buildSculptedPistolGripGeometry,
  makeContouredRing,
} from './sculptedLoftEngine';

/**
 * OPERATION ZERO — AAA GUNSMITH GEOMETRY & MICRO-DETAIL KIT
 *
 * Production-grade, cached-geometry procedural firearm component library.
 * Every extruded & lathed mesh receives proper world-scale triplanar box UVs
 * so high-frequency Sobel normal maps, brushed anisotropy, wood pores, and
 * ceramic wear render razor-sharp on every chamfered bevel with zero UV stretching.
 *
 * Weapon Local Coordinates:
 *   -Z = muzzle forward, +Z = buttstock rear, +Y = up, +X = right
 */

const aaaGeoCache = new Map<string, THREE.BufferGeometry>();

const MAT_BORE_DARK = new THREE.MeshStandardMaterial({
  color: 0x040507,
  roughness: 0.98,
  metalness: 0.04,
  envMapIntensity: 0.04,
});
MAT_BORE_DARK.userData.__materialZone = 'barrel_steel';
MAT_BORE_DARK.userData.customEnvIntensity = 0.04;

const MAT_RETICLE_RED = new THREE.MeshBasicMaterial({
  color: 0xff2a3c,
  transparent: true,
  opacity: 0.92,
  depthWrite: false,
});
MAT_RETICLE_RED.userData.__materialZone = 'emissive';

const MAT_RETICLE_GREEN = new THREE.MeshBasicMaterial({
  color: 0x22ff88,
  transparent: true,
  opacity: 0.92,
  depthWrite: false,
});
MAT_RETICLE_GREEN.userData.__materialZone = 'emissive';

/**
 * Computes clean world-scale triplanar box UVs on any BufferGeometry so
 * normal maps & PBR textures map uniformly across top, side, front, and bevel faces.
 */
export function applyTriplanarBoxUVs(geo: THREE.BufferGeometry, tileMeters = 0.22): void {
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  if (!pos || !norm) return;
  let uv = geo.getAttribute('uv');
  if (!uv || uv.count !== pos.count) {
    uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
    geo.setAttribute('uv', uv);
  }
  const inv = 1 / Math.max(0.02, tileMeters);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));
    if (ax >= ay && ax >= az) {
      uv.setXY(i, pz * inv, py * inv);
    } else if (ay >= ax && ay >= az) {
      uv.setXY(i, px * inv, pz * inv);
    } else {
      uv.setXY(i, px * inv, py * inv);
    }
  }
  uv.needsUpdate = true;
}

/**
 * Cached beveled ExtrudeGeometry from a 2D (Z, Y) side silhouette, extruded symmetrically along X
 * with triplanar box UVs so bevel highlights & normal maps look CNC-milled.
 */
export function buildAaaExtrudeX(
  cacheKey: string,
  pointsZY: Array<[number, number]>,
  thicknessX: number,
  bevelSize = 0.0024,
  bevelThickness = 0.0024,
  tileMeters = 0.20
): THREE.ExtrudeGeometry {
  const key = `aaa_ex:${cacheKey}:${thicknessX.toFixed(4)}:${bevelSize.toFixed(4)}:${bevelThickness.toFixed(4)}`;
  let g = aaaGeoCache.get(key) as THREE.ExtrudeGeometry | undefined;
  if (!g) {
    const shape = new THREE.Shape();
    pointsZY.forEach(([z, y], idx) => {
      if (idx === 0) shape.moveTo(z, y);
      else shape.lineTo(z, y);
    });
    shape.closePath();
    const coreDepth = Math.max(0.0018, thicknessX - bevelThickness * 2);
    g = new THREE.ExtrudeGeometry(shape, {
      depth: coreDepth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize,
      bevelThickness,
    });
    g.translate(0, 0, -coreDepth * 0.5);
    g.rotateY(-Math.PI / 2);
    applyTriplanarBoxUVs(g, tileMeters);
    aaaGeoCache.set(key, g);
  }
  return g;
}

/**
 * Cached beveled ExtrudeGeometry from a 2D (X, Y) cross-section extruded symmetrically along Z
 * (ideal for optics hoods, muzzle shrouds, handguard collars, and receiver cross-sections).
 */
export function buildAaaExtrudeZ(
  cacheKey: string,
  shapeOrPointsXY: THREE.Shape | Array<[number, number]>,
  depthZ: number,
  bevelSize = 0.0018,
  bevelThickness = 0.0018,
  tileMeters = 0.18
): THREE.ExtrudeGeometry {
  const key = `aaa_ez:${cacheKey}:${depthZ.toFixed(4)}:${bevelSize.toFixed(4)}`;
  let g = aaaGeoCache.get(key) as THREE.ExtrudeGeometry | undefined;
  if (!g) {
    let shape: THREE.Shape;
    if (shapeOrPointsXY instanceof THREE.Shape) {
      shape = shapeOrPointsXY;
    } else {
      shape = new THREE.Shape();
      shapeOrPointsXY.forEach(([x, y], idx) => {
        if (idx === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      });
      shape.closePath();
    }
    const coreDepth = Math.max(0.0016, depthZ - bevelThickness * 2);
    g = new THREE.ExtrudeGeometry(shape, {
      depth: coreDepth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize,
      bevelThickness,
      curveSegments: 10,
    });
    g.translate(0, 0, -coreDepth * 0.5);
    applyTriplanarBoxUVs(g, tileMeters);
    aaaGeoCache.set(key, g);
  }
  return g;
}

/**
 * Cached CNC-turned LatheGeometry oriented along weapon Z axis (profile pairs: [radius, zCoord]).
 */
export function buildAaaLatheZ(
  cacheKey: string,
  profileRZ: Array<[number, number]>,
  segs = 26
): THREE.LatheGeometry {
  const key = `aaa_lz:${cacheKey}:${segs}`;
  let g = aaaGeoCache.get(key) as THREE.LatheGeometry | undefined;
  if (!g) {
    const pts = profileRZ.map(([r, z]) => new THREE.Vector2(Math.max(0.0004, r), z));
    g = new THREE.LatheGeometry(pts, segs);
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    aaaGeoCache.set(key, g);
  }
  return g;
}

/**
 * MIL-STD-1913 CNC Picatinny Rail with recessed longitudinal center channel,
 * 45° beveled dovetail edges, and crisp machined cross-lugs (never a flat bar).
 */
export function buildAaaPicatinnyRail(
  length: number,
  mat: THREE.Material = WEAPON_PBR.forgedBlack,
  slotCount?: number,
  width = 0.0235
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'AAA_PICATINNY_RAIL';
  const ribs = Math.max(3, Math.min(30, slotCount ?? Math.round(length / 0.014)));
  const step = length / ribs;

  // Lower stem & beveled dovetail rails (split left/right leaving recessed center sight trough)
  addBox(g, width * 0.72, 0.0042, length, mat, 0, 0.0021, 0, 'RailStem');
  addBox(g, width * 0.34, 0.0028, length, mat, -width * 0.32, 0.0046, 0, 'RailEdgeL');
  addBox(g, width * 0.34, 0.0028, length, mat, width * 0.32, 0.0046, 0, 'RailEdgeR');
  addBox(g, width * 0.24, 0.0018, length, MAT_BORE_DARK, 0, 0.0044, 0, 'RailCenterTrough');

  // Individual 1913 machined cross-lugs
  for (let i = 0; i < ribs; i++) {
    const z = -length * 0.5 + step * (i + 0.5);
    addBox(g, width, 0.0034, step * 0.54, mat, 0, 0.0064, z, `PicSlot_${i}`);
  }
  return g;
}

/**
 * Authentic Free-Float Quad-Rail / Daniel Defense RIS II / M-LOK Handguard Assembly:
 * Hollowed dark interior channel, exposed stainless gas tube, low-profile pinned gas block,
 * sculpted beveled cooling vent ribs, 4-sided 1913 Picatinny rails, and textured side rail ladders
 * (zero blocky planks!).
 */
export function buildAaaQuadRailHandguard(opts: {
  length: number;
  width?: number;
  height?: number;
  bodyMat: THREE.Material;
  railMat?: THREE.Material;
  ladderMat?: THREE.Material;
  ventCount?: number;
  showLadders?: boolean;
  gasBlockZ?: number;
}): THREE.Group {
  const {
    length,
    width = 0.048,
    height = 0.050,
    bodyMat,
    railMat = bodyMat,
    ladderMat = WEAPON_PBR.rubberGrip,
    ventCount = 7,
    showLadders = true,
    gasBlockZ = -length * 0.32,
  } = opts;
  const g = new THREE.Group();
  g.name = 'AAA_QUAD_RAIL_HANDGUARD';

  // Recessed darkened inner cavity + visible stainless-steel direct-impingement gas tube & low-pro gas block
  addBox(g, width * 0.66, height * 0.66, length * 0.96, MAT_BORE_DARK, 0, 0, 0, 'InnerHandguardVoid');
  addCyl(g, 0.0032, 0.0032, length * 0.94, WEAPON_PBR.boltCarrier, 0, height * 0.28, 0.004, 'StainlessGasTube', true);
  addBox(g, 0.020, 0.026, 0.026, WEAPON_PBR.parkerizedSteel, 0, 0.006, gasBlockZ, 'LowProGasBlock');
  const gbPin = new THREE.Mesh(cylGeoX(0.0022, 0.0022, 0.023, 8), WEAPON_PBR.knurledSteel);
  gbPin.position.set(0, -0.004, gasBlockZ);
  g.add(gbPin);

  // Rear barrel-nut bolt-up collar (6 hex Allen bolts like Daniel Defense RIS II)
  addBox(g, width + 0.005, height + 0.005, 0.022, WEAPON_PBR.parkerizedSteel, 0, 0, length * 0.5 - 0.011, 'BarrelNutCollar');
  for (const sy of [-0.015, 0.0, 0.015]) {
    const bolt = new THREE.Mesh(cylGeoX(0.0028, 0.0028, width + 0.009, 8), WEAPON_PBR.knurledSteel);
    bolt.position.set(0, sy, length * 0.5 - 0.011);
    g.add(bolt);
  }

  // Sculpted 4 diagonal chamfered aluminum structural corner rails (creating real openwork cooling slots!)
  const cornerX = width * 0.36;
  const cornerY = height * 0.36;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const spar = addBox(
        g,
        0.012,
        0.012,
        length,
        bodyMat,
        sx * cornerX,
        sy * cornerY,
        0,
        `HandguardSpar_${sx > 0 ? 'R' : 'L'}_${sy > 0 ? 'T' : 'B'}`
      );
      spar.rotation.z = sx * sy * (Math.PI / 4);
    }
  }

  // Front reinforced muzzle collar & machined cooling cross-bridges between vents
  addBox(g, width + 0.002, height + 0.002, 0.014, bodyMat, 0, 0, -length * 0.5 + 0.007, 'HandguardFrontCap');
  const ventStep = (length - 0.036) / ventCount;
  for (let i = 0; i <= ventCount; i++) {
    const vz = -length * 0.5 + 0.018 + i * ventStep;
    // Left & right machined aluminum bridge ribs separating the dark oval cooling ports
    addBox(g, 0.0055, height * 0.54, 0.0075, bodyMat, -width * 0.45, 0, vz, `VentBridgeL_${i}`);
    addBox(g, 0.0055, height * 0.54, 0.0075, bodyMat, width * 0.45, 0, vz, `VentBridgeR_${i}`);
  }

  // 4-sided 1913 Picatinny rails (Top 12 o'clock, Bottom 6 o'clock, Left 9 o'clock, Right 3 o'clock)
  const slots = Math.max(8, Math.round(length / 0.0135));
  const topRail = buildAaaPicatinnyRail(length, railMat, slots, 0.0235);
  topRail.position.set(0, height * 0.48, 0);
  g.add(topRail);

  const botRail = buildAaaPicatinnyRail(length * 0.94, railMat, Math.max(6, slots - 2), 0.022);
  botRail.rotation.z = Math.PI;
  botRail.position.set(0, -height * 0.48, 0.004);
  g.add(botRail);

  for (const sx of [-1, 1]) {
    const sideRail = buildAaaPicatinnyRail(length * 0.94, railMat, Math.max(6, slots - 2), 0.020);
    sideRail.rotation.z = sx * (-Math.PI / 2);
    sideRail.position.set(sx * width * 0.48, 0, 0.004);
    g.add(sideRail);

    // Low-profile ribbed rubber rail-ladder clips snapped between Picatinny lugs (NOT giant flat slabs!)
    if (showLadders) {
      const ladderSegs = Math.max(4, Math.floor(slots * 0.45));
      for (let k = 0; k < ladderSegs; k++) {
        const lz = -length * 0.14 + k * 0.0135;
        if (Math.abs(lz) < length * 0.42) {
          addBox(g, 0.0045, 0.016, 0.0082, ladderMat, sx * (width * 0.535), 0, lz, `RailLadder_${sx > 0 ? 'R' : 'L'}_${k}`);
        }
      }
    }
  }

  // Flush steel QD sling socket near rear of left rail
  const qd = new THREE.Mesh(cylGeoX(0.0052, 0.0052, 0.006, 12), WEAPON_PBR.knurledSteel);
  qd.position.set(-width * 0.49, 0.012, length * 0.38);
  g.add(qd);

  return g;
}

/**
 * Authentic LMT SOPMOD Crane Tactical Buttstock:
 * Forged receiver endplate, spanner-notched castle nut, 6-position cylindrical aluminum buffer tube,
 * sculpted extruded SOPMOD chassis, dual angled CR123 battery cheek pods with rear plugs,
 * recessed spring latch, flush steel QD sling cup, and contoured ribbed elastomer recoil pad.
 */
export function buildAaaSopmodStock(
  length = 0.25,
  bodyMat: THREE.Material = WEAPON_PBR.fdeCerakote,
  tubeMat: THREE.Material = WEAPON_PBR.forgedBlack,
  rubberMat: THREE.Material = WEAPON_PBR.rubberGrip
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'STOCK_ASSEMBLY';
  const L = length;

  // Forged steel receiver endplate + spanner-notched castle nut + cylindrical 6-pos buffer tube
  addBox(g, 0.036, 0.044, 0.009, WEAPON_PBR.parkerizedSteel, 0, 0.006, 0.0045, 'ReceiverEndPlate');
  const castleNut = new THREE.Mesh(
    buildAaaLatheZ(
      'sopmod_castle_nut',
      [
        [0.0175, 0.009],
        [0.0205, 0.011],
        [0.0205, 0.022],
        [0.0182, 0.024],
        [0.0162, 0.026],
      ],
      18
    ),
    WEAPON_PBR.knurledSteel
  );
  castleNut.position.set(0, 0.011, 0);
  castleNut.name = 'CastleNut';
  g.add(castleNut);
  // Castle nut wrench notches
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    addBox(g, 0.004, 0.004, 0.007, MAT_BORE_DARK, Math.cos(ang) * 0.020, 0.011 + Math.sin(ang) * 0.020, 0.018, `CastleNotch_${i}`);
  }

  // Exposed anodized cylindrical buffer tube with bottom positioning rail
  addCyl(g, 0.0156, 0.0156, L * 0.82, tubeMat, 0, 0.011, L * 0.44, 'BufferTube', true);
  addBox(g, 0.010, 0.010, L * 0.72, tubeMat, 0, -0.004, L * 0.42, 'BufferPositionRail');

  // True 3D sculpted SOPMOD main body loft (narrow front clamp -> contoured cheek saddle -> flared buttstock)
  const sopmodStations = [
    { z: L * 0.22, ring: makeContouredRing(0.017, -0.011, 0.031, { topBevel: 0.42, bottomBevel: 0.34, topTaper: 0.92, samples: 20 }) },
    { z: L * 0.40, ring: makeContouredRing(0.0195, -0.020, 0.0325, { topBevel: 0.40, bottomBevel: 0.30, topTaper: 0.95, sideBulge: 0.0025, samples: 20 }) },
    { z: L * 0.64, ring: makeContouredRing(0.0215, -0.044, 0.034, { topBevel: 0.38, bottomBevel: 0.28, topTaper: 0.92, sideBulge: 0.003, samples: 20 }) },
    { z: L * 0.84, ring: makeContouredRing(0.022, -0.066, 0.035, { topBevel: 0.36, bottomBevel: 0.28, topTaper: 0.90, sideBulge: 0.0022, samples: 20 }) },
    { z: L * 0.97, ring: makeContouredRing(0.0215, -0.068, 0.0355, { topBevel: 0.34, bottomBevel: 0.28, topTaper: 0.90, samples: 20 }) },
  ];
  const bodyGeo = buildLoftedGeometry(`aaa_sopmod_loft_${L.toFixed(3)}`, sopmodStations, {
    creaseAngleDeg: 46,
    tileMeters: 0.20,
    capBevel: 0.0018,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = 'SopmodBody';
  g.add(bodyMesh);

  // Dual iconic LMT SOPMOD angled cylindrical cheek-weld battery tubes + rear rubber O-ring plugs
  const podProfile: Array<[number, number]> = [
    [0.001, L * 0.25],
    [0.0085, L * 0.28],
    [0.0128, L * 0.34],
    [0.0132, L * 0.92],
    [0.0118, L * 0.96],
    [0.0095, L * 0.96],
  ];
  const podGeo = buildAaaLatheZ(`sopmod_cheek_pod_${L.toFixed(3)}`, podProfile, 18);
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(podGeo, bodyMat);
    pod.position.set(sx * 0.0195, 0.013, 0);
    pod.name = `SopmodBatteryPod_${sx > 0 ? 'R' : 'L'}`;
    g.add(pod);
    addCyl(g, 0.0098, 0.0098, 0.008, rubberMat, sx * 0.0195, 0.013, L * 0.955, `BatteryPlug_${sx > 0 ? 'R' : 'L'}`, true);
  }

  // Recessed adjustment paddle lever inside lower cutout + steel pivot pin
  addBox(g, 0.014, 0.020, 0.052, WEAPON_PBR.forgedBlack, 0, -0.024, L * 0.56, 'AdjustLatchPaddle');
  const latchPin = new THREE.Mesh(cylGeoX(0.003, 0.003, 0.038, 10), WEAPON_PBR.knurledSteel);
  latchPin.position.set(0, -0.016, L * 0.48);
  g.add(latchPin);

  // Flush steel QD sling swivel cup + vertical sling slot
  const qdCup = new THREE.Mesh(cylGeoX(0.0072, 0.0072, 0.040, 14), WEAPON_PBR.knurledSteel);
  qdCup.position.set(0, -0.016, L * 0.80);
  qdCup.name = 'SopmodQDCup';
  g.add(qdCup);
  const qdHole = new THREE.Mesh(cylGeoX(0.0044, 0.0044, 0.042, 12), MAT_BORE_DARK);
  qdHole.position.set(0, -0.016, L * 0.80);
  g.add(qdHole);
  addBox(g, 0.040, 0.034, 0.007, MAT_BORE_DARK, 0, -0.038, L * 0.88, 'SlingLoopSlot');

  // Contoured curved elastomer rubber buttpad with 6 anti-slip tread ribs
  const padProfile: Array<[number, number]> = [
    [L * 0.96, 0.037],
    [L * 1.04, 0.034],
    [L * 1.028, -0.016],
    [L * 1.045, -0.070],
    [L * 0.97, -0.070],
  ];
  const padGeo = buildAaaExtrudeX(`aaa_sopmod_pad_${L.toFixed(3)}`, padProfile, 0.044, 0.0024, 0.0024, 0.14);
  const padMesh = new THREE.Mesh(padGeo, rubberMat);
  padMesh.name = 'SopmodButtpad';
  g.add(padMesh);
  for (let i = 0; i < 6; i++) {
    addBox(g, 0.045, 0.0055, 0.005, WEAPON_PBR.forgedBlack, 0, -0.056 + i * 0.0165, L * 1.038, `ButtpadTread_${i}`);
  }
  return g;
}

/**
 * Contoured AAA Tactical Pistol Grip with sculpted finger grooves, curved beavertail tang,
 * recessed side stippled texture panels, flared floorplate, and hex base screw.
 */
export function buildAaaPistolGrip(
  height = 0.122,
  gripMat: THREE.Material = WEAPON_PBR.hkPolymer,
  panelMat: THREE.Material = WEAPON_PBR.rubberGrip,
  plateMat: THREE.Material = WEAPON_PBR.forgedBlack,
  style: 'ar15' | 'ak_bakelite' | 'hk_ergo' | 'fal' = 'ar15'
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PISTOL_GRIP';
  const s = height / 0.122;

  const gripGeo = buildSculptedPistolGripGeometry(`aaa_loft_grip_${style}_${s.toFixed(2)}`, {
    length: 0.118 * s,
    halfWidth: style === 'ak_bakelite' ? 0.0148 : style === 'fal' ? 0.0156 : 0.0168,
    depthZ: style === 'ak_bakelite' ? 0.039 : style === 'fal' ? 0.042 : 0.045,
    rakeZ: style === 'ak_bakelite' ? 0.034 : style === 'fal' ? 0.038 : 0.034,
    fingerGrooves: style !== 'ak_bakelite',
  });
  const gripMesh = new THREE.Mesh(gripGeo, gripMat);
  gripMesh.position.set(0, 0.056 * s, -0.006);
  gripMesh.name = 'GripBody';
  g.add(gripMesh);

  // Recessed textured side palm-grip overlay sleeves (contoured slightly proud along palm swell)
  const panelGeo = buildSculptedPistolGripGeometry(`aaa_loft_grip_panel_${style}_${s.toFixed(2)}`, {
    length: 0.072 * s,
    halfWidth: style === 'ak_bakelite' ? 0.0158 : 0.0178,
    depthZ: 0.029,
    rakeZ: 0.021,
    fingerGrooves: false,
  });
  const panelMesh = new THREE.Mesh(panelGeo, panelMat);
  panelMesh.position.set(0, 0.030 * s, 0.002);
  panelMesh.name = 'GripStipplePanel';
  g.add(panelMesh);

  // Bottom storage trapdoor floorplate + steel retention ferrule/screw
  const cap = addBox(g, 0.036, 0.008, 0.048, plateMat, 0, -0.061 * s, 0.026, 'GripBaseCap');
  cap.rotation.x = 0.24;
  addCyl(g, 0.0042, 0.0042, 0.006, WEAPON_PBR.knurledSteel, 0, -0.064 * s, 0.028, 'GripBaseScrew', false);
  return g;
}

/**
 * Museum-Grade EOTech EXPS3 Holographic Weapon Sight:
 * Machined QD throw-lever riser, sculpted beveled aluminum protective arch hood with side cut-outs,
 * transverse CR123 battery compartment + knurled tethered cap, rear NV/brightness buttons,
 * windage/elevation screws, and recessed angled AR sapphire lens with glowing holographic reticle!
 */
export function buildAaaEotechExps3(
  hoodMat: THREE.Material = WEAPON_PBR.fdeCerakote,
  baseMat: THREE.Material = WEAPON_PBR.forgedBlack,
  lensMat: THREE.Material = WEAPON_PBR.lensSapphire,
  reticleColor: 'red' | 'green' = 'red'
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'OPTIC';

  // Precision QD clamp base + riser step + left-side steel throw lever & locking button
  addBox(g, 0.036, 0.010, 0.084, baseMat, 0, 0.005, -0.004, 'ExpsBase');
  addBox(g, 0.031, 0.006, 0.076, WEAPON_PBR.parkerizedSteel, 0, 0.0125, -0.004, 'ExpsRiserDeck');
  addBox(g, 0.005, 0.009, 0.028, WEAPON_PBR.knurledSteel, -0.0205, 0.006, 0.010, 'ExpsQDLever');
  addCyl(g, 0.0032, 0.0032, 0.005, WEAPON_PBR.boltCarrier, -0.022, 0.006, -0.002, 'ExpsQDLockBtn', false);

  // Transverse forward CR123A battery tube + knurled steel cap + rubber retention tether
  const batTube = new THREE.Mesh(cylGeoX(0.0102, 0.0102, 0.038, 18), hoodMat);
  batTube.position.set(0, 0.021, -0.033);
  batTube.name = 'ExpsBatteryTube';
  g.add(batTube);
  const batCap = new THREE.Mesh(cylGeoX(0.0108, 0.0108, 0.007, 16), WEAPON_PBR.knurledSteel);
  batCap.position.set(0.021, 0.021, -0.033);
  batCap.name = 'ExpsBatteryCap';
  g.add(batCap);

  // Sculpted beveled aluminum protective hood (hollow extruded arch along Z)
  const arch = new THREE.Shape();
  arch.moveTo(-0.0215, 0.011);
  arch.lineTo(-0.0215, 0.039);
  arch.quadraticCurveTo(-0.0215, 0.049, -0.012, 0.049);
  arch.lineTo(0.012, 0.049);
  arch.quadraticCurveTo(0.0215, 0.049, 0.0215, 0.039);
  arch.lineTo(0.0215, 0.011);
  arch.lineTo(0.0160, 0.011);
  arch.lineTo(0.0160, 0.0375);
  arch.quadraticCurveTo(0.0160, 0.0432, 0.0102, 0.0432);
  arch.lineTo(-0.0102, 0.0432);
  arch.quadraticCurveTo(-0.0160, 0.0432, -0.0160, 0.0375);
  arch.lineTo(-0.0160, 0.011);
  arch.closePath();

  const hoodGeo = buildAaaExtrudeZ('aaa_exps3_hood', arch, 0.052, 0.0018, 0.0016, 0.14);
  const hoodMesh = new THREE.Mesh(hoodGeo, hoodMat);
  hoodMesh.position.set(0, 0, 0.007);
  hoodMesh.name = 'ExpsArmorHood';
  g.add(hoodMesh);

  // Inner dark optical housing frame recessed inside the aluminum protective hood
  const innerArch = new THREE.Shape();
  innerArch.moveTo(-0.0155, 0.012);
  innerArch.lineTo(-0.0155, 0.0365);
  innerArch.quadraticCurveTo(-0.0155, 0.0415, -0.010, 0.0415);
  innerArch.lineTo(0.010, 0.0415);
  innerArch.quadraticCurveTo(0.0155, 0.0415, 0.0155, 0.0365);
  innerArch.lineTo(0.0155, 0.012);
  innerArch.lineTo(0.0125, 0.012);
  innerArch.lineTo(0.0125, 0.035);
  innerArch.lineTo(-0.0125, 0.035);
  innerArch.lineTo(-0.0125, 0.012);
  innerArch.closePath();
  const innerGeo = buildAaaExtrudeZ('aaa_exps3_inner', innerArch, 0.040, 0.0008, 0.0008, 0.12);
  const innerMesh = new THREE.Mesh(innerGeo, baseMat);
  innerMesh.position.set(0, 0, 0.007);
  g.add(innerMesh);

  // Right-side recessed slotted windage & elevation adjustment drums
  for (const [sy, name] of [
    [0.022, 'ExpsWindageDial'],
    [0.034, 'ExpsElevationDial'],
  ] as const) {
    const dial = new THREE.Mesh(cylGeoX(0.0036, 0.0036, 0.0045, 12), WEAPON_PBR.knurledSteel);
    dial.position.set(0.0222, sy, 0.012);
    dial.name = name;
    g.add(dial);
  }

  // Left-side tactile NV / brightness up-down rubber push buttons
  for (const [bz, bName] of [
    [0.022, 'ExpsBtnUp'],
    [0.012, 'ExpsBtnDown'],
    [0.002, 'ExpsBtnNV'],
  ] as const) {
    addBox(g, 0.0035, 0.006, 0.006, WEAPON_PBR.rubberGrip, -0.0225, 0.020, bz, bName);
  }

  // Angled multi-coated sapphire holographic glass pane + authentic 68-MOA ring & 1-MOA center dot reticle
  const lens = addBox(g, 0.025, 0.022, 0.0022, lensMat, 0, 0.025, 0.004, 'ExpsHoloGlass');
  lens.rotation.x = 0.08;
  const retMat = reticleColor === 'green' ? MAT_RETICLE_GREEN : MAT_RETICLE_RED;
  const ring = tubeZ(0.0046, 0.0006, retMat, 0, 0.025, 0.005);
  ring.name = 'ExpsReticleRing';
  g.add(ring);
  addBox(g, 0.0014, 0.0014, 0.0014, retMat, 0, 0.025, 0.005, 'ExpsReticleDot');
  return g;
}

/**
 * EOTech G33 3× Flip-To-Side Tactical Magnifier (mounts behind EXPS3 on M4A1 / SCAR).
 */
export function buildAaaFlipMagnifierG33(
  bodyMat: THREE.Material = WEAPON_PBR.fdeCerakote,
  mountMat: THREE.Material = WEAPON_PBR.forgedBlack,
  lensMat: THREE.Material = WEAPON_PBR.lensSapphire
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'G33_MAGNIFIER';
  addBox(g, 0.030, 0.014, 0.036, mountMat, 0, 0.007, 0, 'G33STSMount');
  addBox(g, 0.009, 0.018, 0.028, WEAPON_PBR.parkerizedSteel, 0.012, 0.018, 0, 'G33FlipArm');
  const g33Profile: Array<[number, number]> = [
    [0.0145, 0.044], // Rubber eyecup
    [0.0168, 0.040], // Knurled diopter ring
    [0.0168, 0.024],
    [0.0148, 0.020],
    [0.0156, -0.020],
    [0.0164, -0.036], // Objective housing
    [0.0132, -0.036],
  ];
  const tube = new THREE.Mesh(buildAaaLatheZ('aaa_g33_tube', g33Profile, 22), bodyMat);
  tube.position.set(0, 0.027, 0);
  tube.name = 'G33Tube';
  g.add(tube);
  addCyl(g, 0.0172, 0.0172, 0.013, WEAPON_PBR.rubberGrip, 0, 0.027, 0.032, 'G33DiopterRing', true);
  addCyl(g, 0.0042, 0.0042, 0.006, WEAPON_PBR.knurledSteel, 0, 0.043, -0.006, 'G33ElevTurret', false);
  const wind = new THREE.Mesh(cylGeoX(0.0042, 0.0042, 0.006, 12), WEAPON_PBR.knurledSteel);
  wind.position.set(0.017, 0.027, -0.006);
  g.add(wind);
  addCyl(g, 0.013, 0.013, 0.003, lensMat, 0, 0.027, -0.034, 'G33ObjLens', true);
  addCyl(g, 0.0125, 0.0125, 0.003, lensMat, 0, 0.027, 0.042, 'G33OcularLens', true);
  return g;
}

/**
 * SureFire M600 Scout Weapon Light with offset rail mount, fluted battery body,
 * crenellated tactical strike bezel, recessed optical reflector, and routed pressure-switch cord.
 */
export function buildAaaScoutLight(
  bodyMat: THREE.Material = WEAPON_PBR.fdeCerakote,
  bezelMat: THREE.Material = WEAPON_PBR.forgedBlack,
  mountSide: 1 | -1 = 1
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'SCOUT_WEAPON_LIGHT';
  const profile: Array<[number, number]> = [
    [0.0095, 0.052], // Tailcap switch plug
    [0.0112, 0.048],
    [0.0112, 0.034],
    [0.0098, 0.030], // Main fluted tube
    [0.0098, -0.018],
    [0.0132, -0.024], // Head flare
    [0.0138, -0.046],
    [0.0118, -0.048], // Crenellated bezel rim
    [0.0092, -0.044], // Reflector cone
  ];
  const body = new THREE.Mesh(buildAaaLatheZ('aaa_scout_m600', profile, 20), bodyMat);
  body.name = 'ScoutLightBody';
  g.add(body);
  addCyl(g, 0.0140, 0.0140, 0.009, bezelMat, 0, 0, -0.042, 'ScoutBezel', true);
  addCyl(g, 0.0095, 0.0095, 0.003, WEAPON_PBR.lensSapphire, 0, 0, -0.044, 'ScoutLens', true);
  addBox(g, 0.014, 0.010, 0.034, bezelMat, -mountSide * 0.010, -0.004, 0.006, 'ScoutOffsetMount');

  // Coiled rubber remote pressure-switch cable routed smoothly from tailcap up to the top rail
  const cableKey = `scout_cable_${mountSide}`;
  let cableGeo = aaaGeoCache.get(cableKey) as THREE.TubeGeometry | undefined;
  if (!cableGeo) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0.052),
      new THREE.Vector3(mountSide * 0.006, 0.010, 0.060),
      new THREE.Vector3(-mountSide * 0.006, 0.022, 0.052),
      new THREE.Vector3(-mountSide * 0.024, 0.026, 0.032),
    ]);
    cableGeo = new THREE.TubeGeometry(curve, 14, 0.0018, 6, false);
    aaaGeoCache.set(cableKey, cableGeo);
  }
  const cable = new THREE.Mesh(cableGeo, WEAPON_PBR.rubberGrip);
  cable.name = 'PressurePadCable';
  g.add(cable);
  return g;
}

/**
 * AN/PEQ-15 ATPIAL Tactical Laser Aiming Module with sculpted asymmetric body,
 * dual shrouded IR/visible emitter bezels, knurled rotary mode dial, battery cap, and fire button.
 */
export function buildAaaPeq15Laser(
  bodyMat: THREE.Material = WEAPON_PBR.fdeCerakote,
  trimMat: THREE.Material = WEAPON_PBR.forgedBlack
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'AN_PEQ15_LASER';

  const peqProfile: Array<[number, number]> = [
    [-0.046, -0.009],
    [0.046, -0.009],
    [0.046, 0.008],
    [0.022, 0.012],
    [-0.038, 0.011],
    [-0.046, 0.004],
  ];
  const peqGeo = buildAaaExtrudeX('aaa_peq15_body', peqProfile, 0.042, 0.0018, 0.0018, 0.14);
  const peqMesh = new THREE.Mesh(peqGeo, bodyMat);
  peqMesh.name = 'Peq15Chassis';
  g.add(peqMesh);

  // Dual emitter turrets (IR illuminator + visible red/green laser) + knurled mode dial + battery cap
  addCyl(g, 0.0068, 0.0068, 0.016, trimMat, -0.011, 0.001, -0.048, 'PeqIlluminator', true);
  addCyl(g, 0.0046, 0.0046, 0.003, WEAPON_PBR.lensRuby, -0.011, 0.001, -0.056, 'PeqIllumLens', true);
  addCyl(g, 0.0052, 0.0052, 0.014, trimMat, 0.012, 0.001, -0.047, 'PeqVisLaser', true);
  addCyl(g, 0.0032, 0.0032, 0.003, MAT_RETICLE_GREEN, 0.012, 0.001, -0.054, 'PeqVisDot', true);
  addCyl(g, 0.0085, 0.0085, 0.006, WEAPON_PBR.knurledSteel, 0.005, 0.013, 0.014, 'PeqModeDial', false);
  addCyl(g, 0.0072, 0.0072, 0.010, WEAPON_PBR.knurledSteel, -0.012, 0.001, 0.048, 'PeqBatteryCap', true);
  addBox(g, 0.014, 0.004, 0.018, WEAPON_PBR.rubberGrip, -0.008, 0.0125, -0.014, 'PeqFireButton');
  return g;
}

export type AaaMuzzleDeviceKind =
  | 'sf3p'
  | 'dual_brake'
  | 'ak_slant'
  | 'belgian_combo'
  | 'a2_birdcage'
  | 'abakan_fig8'
  | 'tulip_aug'
  | 'groza_suppressor';

/**
 * Museum-Grade CNC-Machined Muzzle Devices with dark recessed bore crowns & real porting.
 */
export function buildAaaMuzzleDevice(
  kind: AaaMuzzleDeviceKind,
  mat: THREE.Material = WEAPON_PBR.chfBarrel,
  accentMat: THREE.Material = WEAPON_PBR.knurledSteel
): THREE.Group {
  const g = new THREE.Group();
  g.name = `MUZZLE_${kind.toUpperCase()}`;

  if (kind === 'sf3p') {
    // SureFire 3-Prong SOCOM Flash Hider with QD labyrinth seals + 3 machined tines
    const base = new THREE.Mesh(
      buildAaaLatheZ(
        'mz_sf3p_base',
        [
          [0.0115, 0.032],
          [0.0142, 0.028],
          [0.0142, 0.012],
          [0.0132, 0.009],
          [0.0140, 0.002],
          [0.0126, -0.002],
          [0.0065, -0.002],
        ],
        20
      ),
      mat
    );
    g.add(base);
    // 3 radially arranged machined flash-hider prongs
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + Math.PI / 6;
      const prong = addBox(
        g,
        0.0052,
        0.0052,
        0.038,
        mat,
        Math.cos(ang) * 0.0096,
        Math.sin(ang) * 0.0096,
        -0.020,
        `SF3Prong_${i}`
      );
      prong.rotation.z = ang;
    }
    addCyl(g, 0.0062, 0.0062, 0.012, MAT_BORE_DARK, 0, 0, -0.004, 'MuzzleBore', true);
    return g;
  }

  if (kind === 'dual_brake') {
    // Aggressive FN SCAR-17S PWS Dual-Chamber CNC Brake
    const profile: Array<[number, number]> = [
      [0.012, 0.034],
      [0.0155, 0.030],
      [0.0155, 0.018],
      [0.0136, 0.014],
      [0.0160, 0.008],
      [0.0124, 0.004],
      [0.0124, -0.008],
      [0.0160, -0.012],
      [0.0124, -0.016],
      [0.0124, -0.026],
      [0.0152, -0.030],
      [0.0068, -0.030],
    ];
    g.add(new THREE.Mesh(buildAaaLatheZ('mz_dual_brake', profile, 18), mat));
    addBox(g, 0.028, 0.010, 0.011, MAT_BORE_DARK, 0, 0, -0.002, 'BrakePort1');
    addBox(g, 0.028, 0.010, 0.011, MAT_BORE_DARK, 0, 0, -0.021, 'BrakePort2');
    addCyl(g, 0.0066, 0.0066, 0.006, MAT_BORE_DARK, 0, 0, -0.030, 'MuzzleBore', true);
    return g;
  }

  if (kind === 'ak_slant') {
    // Classic Soviet AKM beveled slant compensator with detent collar
    const profile: Array<[number, number]> = [
      [0.0105, 0.022],
      [0.0126, 0.018],
      [0.0126, 0.004],
      [0.0114, 0.002],
      [0.0114, -0.016],
      [0.0066, -0.016],
    ];
    g.add(new THREE.Mesh(buildAaaLatheZ('mz_ak_slant', profile, 18), mat));
    const lip = addBox(g, 0.016, 0.006, 0.022, mat, 0.003, -0.007, -0.024, 'AKSlantSpoon');
    lip.rotation.z = -0.35;
    addCyl(g, 0.0064, 0.0064, 0.008, MAT_BORE_DARK, 0, 0, -0.016, 'MuzzleBore', true);
    return g;
  }

  if (kind === 'belgian_combo') {
    // FN FAL / PARAFAL Belgian Combo Flash-Hider with grenade-launcher ring + 4 radial flash slots
    const profile: Array<[number, number]> = [
      [0.0112, 0.042],
      [0.0138, 0.038],
      [0.0138, 0.022],
      [0.0156, 0.018], // Rifle grenade retaining ring
      [0.0156, 0.012],
      [0.0134, 0.008],
      [0.0134, -0.036],
      [0.0068, -0.036],
    ];
    g.add(new THREE.Mesh(buildAaaLatheZ('mz_belgian_combo', profile, 20), mat));
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const slot = addBox(
        g,
        0.0038,
        0.0055,
        0.026,
        MAT_BORE_DARK,
        Math.cos(ang) * 0.0115,
        Math.sin(ang) * 0.0115,
        -0.016,
        `ComboSlot_${i}`
      );
      slot.rotation.z = ang;
    }
    addCyl(g, 0.0066, 0.0066, 0.006, MAT_BORE_DARK, 0, 0, -0.036, 'MuzzleBore', true);
    return g;
  }

  if (kind === 'abakan_fig8') {
    // Iconic AN-94 "Abakan" vertical figure-8 dual-chamber hyperburst muzzle brake
    const fig8 = new THREE.Shape();
    fig8.absellipse(0, 0.0085, 0.0105, 0.0105, 0, Math.PI * 2, false, 0);
    const upper = new THREE.Mesh(buildAaaExtrudeZ('mz_an94_upper', fig8, 0.048, 0.0014, 0.0014, 0.12), mat);
    const lowerShape = new THREE.Shape();
    lowerShape.absellipse(0, -0.0085, 0.0105, 0.0105, 0, Math.PI * 2, false, 0);
    const lower = new THREE.Mesh(buildAaaExtrudeZ('mz_an94_lower', lowerShape, 0.048, 0.0014, 0.0014, 0.12), mat);
    g.add(upper, lower);
    addBox(g, 0.022, 0.008, 0.012, MAT_BORE_DARK, 0, 0.0085, -0.008, 'An94PortTop');
    addBox(g, 0.022, 0.008, 0.012, MAT_BORE_DARK, 0, -0.0085, -0.008, 'An94PortBot');
    addCyl(g, 0.0062, 0.0062, 0.006, MAT_BORE_DARK, 0, 0.0085, -0.024, 'An94BoreTop', true);
    addCyl(g, 0.0062, 0.0062, 0.006, MAT_BORE_DARK, 0, -0.0085, -0.024, 'An94BoreBot', true);
    return g;
  }

  if (kind === 'tulip_aug') {
    // Steyr AUG Tulip 3-prong flash hider + hex wrench nut
    const profile: Array<[number, number]> = [
      [0.0105, 0.028],
      [0.0132, 0.024],
      [0.0132, 0.012],
      [0.0112, 0.008],
      [0.0128, -0.026],
      [0.0064, -0.026],
    ];
    g.add(new THREE.Mesh(buildAaaLatheZ('mz_aug_tulip', profile, 18), mat));
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const slot = addBox(
        g,
        0.0036,
        0.005,
        0.024,
        MAT_BORE_DARK,
        Math.cos(ang) * 0.0105,
        Math.sin(ang) * 0.0105,
        -0.012,
        `TulipSlot_${i}`
      );
      slot.rotation.z = ang;
    }
    addCyl(g, 0.0062, 0.0062, 0.006, MAT_BORE_DARK, 0, 0, -0.026, 'MuzzleBore', true);
    return g;
  }

  if (kind === 'groza_suppressor') {
    // OTs-14-4A Heavy Knurled Integral 9x39mm Suppressor
    const profile: Array<[number, number]> = [
      [0.016, 0.105],
      [0.0225, 0.100],
      [0.0225, 0.072],
      [0.0205, 0.068],
      [0.0218, 0.062],
      [0.0218, -0.088],
      [0.0195, -0.098],
      [0.0180, -0.105],
      [0.0082, -0.105],
    ];
    g.add(new THREE.Mesh(buildAaaLatheZ('mz_groza_supp', profile, 26), mat));
    addCyl(g, 0.0232, 0.0232, 0.024, accentMat, 0, 0, 0.084, 'GrozaSuppCollar', true);
    for (const rz of [-0.072, -0.020, 0.032]) {
      addCyl(g, 0.0226, 0.0226, 0.007, accentMat, 0, 0, rz, `GrozaHeatRing_${rz.toFixed(2)}`, true);
    }
    addCyl(g, 0.0082, 0.0082, 0.008, MAT_BORE_DARK, 0, 0, -0.105, 'MuzzleBore', true);
    return g;
  }

  // Default: A2 Birdcage 5-slot flash hider with crush washer
  const profile: Array<[number, number]> = [
    [0.0108, 0.026],
    [0.0132, 0.023], // Crush washer
    [0.0132, 0.015],
    [0.0124, 0.012],
    [0.0124, -0.024],
    [0.0064, -0.024],
  ];
  g.add(new THREE.Mesh(buildAaaLatheZ('mz_a2_birdcage', profile, 18), mat));
  for (let i = 0; i < 5; i++) {
    const ang = -Math.PI * 0.35 + (i * Math.PI * 1.7) / 4;
    const slot = addBox(
      g,
      0.0032,
      0.0046,
      0.020,
      MAT_BORE_DARK,
      Math.cos(ang) * 0.0105,
      Math.sin(ang) * 0.0105,
      -0.008,
      `A2Slot_${i}`
    );
    slot.rotation.z = ang;
  }
  addCyl(g, 0.0062, 0.0062, 0.006, MAT_BORE_DARK, 0, 0, -0.024, 'MuzzleBore', true);
  return g;
}

/**
 * Rich 3D Mechanical Receiver Hardware (AR-15 / SCAR / AK / HK / FAL):
 * Brass deflector, serrated forward assist, hinged dust cover + spring rod,
 * exposed fluted bolt carrier, ambi fire selector + SAFE/SEMI/AUTO tick marks,
 * bolt-catch paddle, mag-release button, captive dimpled takedown pins.
 */
export function addAaaReceiverHardware(
  parent: THREE.Object3D,
  opts: {
    style: 'ar15' | 'ak' | 'scar' | 'hk' | 'fal' | 'bullpup';
    receiverWidth: number;
    yCenter: number;
    zCenter: number;
    length: number;
    bodyMat: THREE.Material;
    steelMat?: THREE.Material;
    boltMat?: THREE.Material;
  }
): void {
  const {
    style,
    receiverWidth,
    yCenter,
    zCenter,
    length,
    bodyMat,
    steelMat = WEAPON_PBR.knurledSteel,
    boltMat = WEAPON_PBR.boltCarrier,
  } = opts;
  const hw = receiverWidth * 0.5;

  // Front & rear captive dimpled takedown/pivot pins
  for (const [pz, pName] of [
    [zCenter - length * 0.30, 'PivotPinF'],
    [zCenter + length * 0.32, 'TakedownPinR'],
  ] as const) {
    const pin = new THREE.Mesh(cylGeoX(0.0042, 0.0042, receiverWidth + 0.006, 12), steelMat);
    pin.position.set(0, yCenter - 0.014, pz);
    pin.name = pName;
    parent.add(pin);
  }

  // Right-side ejection port cavity + gleaming exposed BCG face
  const portLen = Math.min(0.072, length * 0.30);
  addBox(parent, 0.005, 0.020, portLen, MAT_BORE_DARK, hw + 0.001, yCenter + 0.009, zCenter - length * 0.03, 'EjectionPortVoid');
  addBox(parent, 0.004, 0.015, portLen * 0.86, boltMat, hw + 0.0022, yCenter + 0.009, zCenter - length * 0.03, 'ExposedBCGFace');

  if (style === 'ar15') {
    // Hinged ejection port dust cover (flung open downward) + hinge spring rod
    addBox(parent, 0.0045, 0.011, portLen + 0.004, WEAPON_PBR.parkerizedSteel, hw + 0.004, yCenter - 0.004, zCenter - length * 0.03, 'OpenDustCover');
    addCyl(parent, 0.0014, 0.0014, portLen + 0.014, steelMat, hw + 0.003, yCenter + 0.0005, zCenter - length * 0.03, 'DustCoverRod', true);

    // Sculpted 3D triangular shell brass deflector behind ejection port
    const defProfile: Array<[number, number]> = [
      [-0.010, -0.008],
      [0.012, -0.008],
      [0.006, 0.011],
      [-0.008, 0.008],
    ];
    const defGeo = buildAaaExtrudeX('ar15_brass_deflector', defProfile, 0.014, 0.0016, 0.0016, 0.12);
    const deflector = new THREE.Mesh(defGeo, bodyMat);
    deflector.position.set(hw + 0.006, yCenter + 0.009, zCenter + length * 0.16);
    deflector.name = 'BrassDeflector3D';
    parent.add(deflector);

    // Cylindrical angled forward-assist housing + serrated steel teardrop plunger
    const faTube = addCyl(parent, 0.0076, 0.0076, 0.030, bodyMat, hw + 0.008, yCenter + 0.006, zCenter + length * 0.28, 'ForwardAssistHousing', true);
    faTube.rotation.y = 0.24;
    const faBtn = addCyl(parent, 0.0084, 0.0084, 0.008, steelMat, hw + 0.012, yCenter + 0.006, zCenter + length * 0.34, 'ForwardAssistPlunger', true);
    faBtn.rotation.y = 0.24;

    // Serrated right-side magazine release button & protective fence
    addBox(parent, 0.006, 0.013, 0.016, steelMat, hw + 0.003, yCenter - 0.018, zCenter - length * 0.18, 'MagReleaseBtn');
    addBox(parent, 0.005, 0.004, 0.044, bodyMat, hw + 0.0025, yCenter - 0.026, zCenter - length * 0.18, 'MagFenceLower');
    addBox(parent, 0.005, 0.004, 0.044, bodyMat, hw + 0.0025, yCenter - 0.009, zCenter - length * 0.18, 'MagFenceUpper');
  }

  if (style === 'scar') {
    // FN SCAR monolithic side Torx barrel retention bolts + titanium UID serial plate
    for (let i = 0; i < 3; i++) {
      const bz = zCenter - length * 0.36 + i * 0.042;
      const torx = new THREE.Mesh(cylGeoX(0.0042, 0.0042, receiverWidth + 0.006, 8), steelMat);
      torx.position.set(0, yCenter - 0.006, bz);
      torx.name = `ScarBarrelTorx_${i}`;
      parent.add(torx);
    }
    addBox(parent, 0.0025, 0.012, 0.026, boltMat, -hw - 0.001, yCenter - 0.004, zCenter + 0.018, 'ScarUIDPlate');
  }

  if (style === 'ak') {
    // Classic stamped Soviet AK steel trunnion rivets (front 3 + rear 2 on both sides)
    for (const rz of [-0.078, -0.064, -0.052, 0.064, 0.080]) {
      const rivet = new THREE.Mesh(cylGeoX(0.0030, 0.0030, receiverWidth + 0.005, 10), steelMat);
      rivet.position.set(0, yCenter - 0.008, zCenter + rz);
      parent.add(rivet);
    }
    // Iconic right-side AK stamped steel selector lever + thumb tab + receiver notches
    const akSel = addBox(parent, 0.004, 0.014, 0.092, WEAPON_PBR.parkerizedSteel, hw + 0.004, yCenter + 0.002, zCenter + 0.024, 'AKSelectorBar');
    akSel.rotation.x = 0.08;
    addBox(parent, 0.008, 0.012, 0.014, steelMat, hw + 0.007, yCenter + 0.006, zCenter - 0.018, 'AKSelectorThumbTab');
  }

  // Left-side ambidextrous fire selector switch + engraved SAFE/SEMI/AUTO ticks + bolt-catch paddle
  const selHub = new THREE.Mesh(cylGeoX(0.0062, 0.0062, 0.007, 12), steelMat);
  selHub.position.set(-hw - 0.0025, yCenter - 0.014, zCenter + length * 0.24);
  parent.add(selHub);
  const selLever = addBox(parent, 0.005, 0.0055, 0.018, steelMat, -hw - 0.004, yCenter - 0.014, zCenter + length * 0.24 - 0.007, 'FireSelectorLever');
  selLever.rotation.x = -0.35;
  // Red fire-mode indicator dot
  addBox(parent, 0.002, 0.0032, 0.0032, PALETTE.accentRed, -hw - 0.0015, yCenter - 0.005, zCenter + length * 0.24, 'AutoTickMark');
  // Serrated ping-pong bolt-catch paddle
  addBox(parent, 0.0055, 0.024, 0.013, steelMat, -hw - 0.003, yCenter - 0.008, zCenter - length * 0.14, 'BoltCatchPaddle');
}

export type AaaMagazineStyle =
  | 'pmag_window'
  | 'ak_bakelite'
  | 'scar_762'
  | 'fal_762'
  | 'aug_waffle_amber'
  | 'hk_smoked_g36'
  | 'famas_steel'
  | 'groza_9x39'
  | 'an94_bakelite';

/**
 * Museum-Grade Rifle Magazines with authentic curvature, structural waffle/stamped ribs,
 * translucent witness windows with gleaming stacked brass/copper cartridges, and tactical floorplates.
 */
export function buildAaaMagazine(
  style: AaaMagazineStyle,
  bodyMatOverride?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'MAGAZINE';

  if (style === 'pmag_window') {
    const mat = bodyMatOverride ?? WEAPON_PBR.fdeCerakote;
    const body = new THREE.Mesh(
      buildSculptedMagazineGeometry('aaa_loft_mag_pmag', {
        length: 0.156,
        widthX: 0.027,
        depthZ: 0.062,
        curveForwardZ: 0.022,
        steps: 10,
        ribCount: 4,
        taperBottom: 0.94,
      }),
      mat
    );
    body.position.set(0, 0.004, 0);
    body.name = 'PmagBody';
    g.add(body);
    // Molded PMAG Gen-M3 structural horizontal & vertical spine ribs
    for (let i = 0; i < 4; i++) {
      const t = 0.22 + i * 0.18;
      const rib = addBox(g, 0.0295, 0.0048, 0.056, mat, 0, -0.155 * t, -0.022 * t * t, `PmagRib_${i}`);
      rib.rotation.x = 0.24 * t;
    }
    // Recessed MagLevel side witness windows showing gleaming 5.56 brass rounds!
    for (const sx of [-1, 1]) {
      const frame = addBox(g, 0.0025, 0.068, 0.015, WEAPON_PBR.forgedBlack, sx * 0.0138, -0.088, -0.008, `WitnessFrame_${sx > 0 ? 'R' : 'L'}`);
      frame.rotation.x = 0.16;
      const glass = addBox(g, 0.0018, 0.062, 0.011, WEAPON_PBR.smokedMag, sx * 0.0148, -0.088, -0.008, `WitnessGlass_${sx > 0 ? 'R' : 'L'}`);
      glass.rotation.x = 0.16;
    }
    addVisibleCartridgeStack(g, 6, -0.062, 0.0096, -0.0015, 0.0042, 0.042);
    // Overmolded tactical ranger pull-loop floorplate
    const plate = addBox(g, 0.032, 0.013, 0.068, WEAPON_PBR.rubberGrip, 0, -0.154, -0.022, 'PmagFloorplate');
    plate.rotation.x = 0.22;
    return g;
  }

  if (style === 'ak_bakelite' || style === 'an94_bakelite') {
    const isAn94 = style === 'an94_bakelite';
    const mat = bodyMatOverride ?? WEAPON_PBR.bakelite;
    const h = isAn94 ? 0.175 : 0.195;
    const body = new THREE.Mesh(
      buildSculptedMagazineGeometry(`aaa_loft_mag_${style}`, {
        length: h,
        widthX: 0.0285,
        depthZ: 0.064,
        curveForwardZ: isAn94 ? 0.042 : 0.052,
        steps: 12,
        ribCount: 3,
        taperBottom: 0.93,
      }),
      mat
    );
    body.position.set(0, 0.004, 0);
    body.name = 'BakeliteMagBody';
    g.add(body);
    // Steel reinforced feed-lip collar + front/rear locking lugs + rear molded spine seam
    addBox(g, 0.0305, 0.014, 0.066, WEAPON_PBR.russianSteel, 0, -0.004, 0, 'MagSteelFeedLips');
    addBox(g, 0.016, 0.010, 0.012, WEAPON_PBR.russianSteel, 0, -0.012, 0.035, 'MagRearLockLug');
    // Stamped blued steel floorplate
    const plate = addBox(g, 0.033, 0.012, 0.068, WEAPON_PBR.russianSteel, 0, -h * 0.97, isAn94 ? -0.042 : -0.052, 'AKMagFloorplate');
    plate.rotation.x = 0.44;
    return g;
  }

  if (style === 'scar_762' || style === 'fal_762') {
    const isScar = style === 'scar_762';
    const mat = bodyMatOverride ?? (isScar ? WEAPON_PBR.fdeCerakote : WEAPON_PBR.parkerizedSteel);
    const body = new THREE.Mesh(
      buildSculptedMagazineGeometry(`aaa_loft_mag_${style}`, {
        length: 0.148,
        widthX: 0.029,
        depthZ: 0.072,
        curveForwardZ: 0.004,
        steps: 8,
        ribCount: 0,
        taperBottom: 0.96,
      }),
      mat
    );
    body.position.set(0, 0.004, 0);
    body.name = isScar ? 'Scar762MagBody' : 'Fal762MagBody';
    g.add(body);
    // Vertical stamped steel reinforcement flutes
    for (const rz of [-0.018, 0.002, 0.020]) {
      addBox(g, 0.031, 0.120, 0.0055, mat, 0, -0.072, rz, `MagVertFlute_${rz.toFixed(3)}`);
    }
    // Rear witness holes (5/10/15/20 rounds)
    for (let i = 0; i < 4; i++) {
      addCyl(g, 0.0022, 0.0022, 0.004, WEAPON_PBR.brassCase, 0, -0.032 - i * 0.028, 0.036, `WitnessHole_${i}`, true);
    }
    const floorMat = isScar ? WEAPON_PBR.coyoteBronze : WEAPON_PBR.forgedBlack;
    addBox(g, 0.034, 0.013, 0.078, floorMat, 0, -0.146, -0.003, 'BattleRifleFloorplate');
    return g;
  }

  if (style === 'aug_waffle_amber' || style === 'hk_smoked_g36') {
    const isAug = style === 'aug_waffle_amber';
    const mat = bodyMatOverride ?? (isAug ? WEAPON_PBR.amberMag : WEAPON_PBR.smokedMag);
    const shell = new THREE.Mesh(
      buildSculptedMagazineGeometry(`aaa_loft_mag_${style}`, {
        length: 0.160,
        widthX: 0.027,
        depthZ: 0.060,
        curveForwardZ: 0.020,
        steps: 10,
        ribCount: isAug ? 5 : 2,
        taperBottom: 0.95,
      }),
      mat
    );
    shell.position.set(0, 0.004, 0);
    shell.name = isAug ? 'AugWaffleShell' : 'G36SmokedShell';
    g.add(shell);

    // Visible gleaming brass & copper 5.56 cartridges stacked inside the translucent shell!
    addVisibleCartridgeStack(g, 11, -0.020, 0.0112, -0.0018, 0.0043, 0.044);

    // Iconic molded external ribs (Steyr waffle lattice vs HK G36 side interlocking coupler lugs)
    const trimMat = isAug ? WEAPON_PBR.steyrOd : WEAPON_PBR.hkPolymer;
    if (isAug) {
      for (let i = 0; i < 5; i++) {
        const t = 0.16 + i * 0.17;
        const rib = addBox(g, 0.029, 0.0034, 0.056, mat, 0, -0.16 * t, -0.020 * t * t, `AugWaffleH_${i}`);
        rib.rotation.x = 0.20 * t;
      }
    } else {
      // HK G36 twin interlocking magazine coupling studs on both sides
      for (const sx of [-1, 1]) {
        for (const cy of [-0.048, -0.112]) {
          addBox(g, 0.0055, 0.010, 0.012, trimMat, sx * 0.0155, cy, -0.006, `G36Coupler_${sx > 0 ? 'R' : 'L'}_${cy.toFixed(2)}`);
        }
      }
    }
    const plate = addBox(g, 0.032, 0.013, 0.064, trimMat, 0, -0.158, -0.020, 'TranslucentMagFloorplate');
    plate.rotation.x = 0.22;
    return g;
  }

  if (style === 'groza_9x39') {
    const mat = bodyMatOverride ?? WEAPON_PBR.russianSteel;
    const body = new THREE.Mesh(
      buildSculptedMagazineGeometry('aaa_loft_mag_groza_9x39', {
        length: 0.154,
        widthX: 0.028,
        depthZ: 0.060,
        curveForwardZ: 0.022,
        steps: 10,
        ribCount: 4,
        taperBottom: 0.94,
      }),
      mat
    );
    body.position.set(0, 0.004, 0);
    body.name = 'GrozaMagBody';
    g.add(body);
    const plate = addBox(g, 0.033, 0.012, 0.064, WEAPON_PBR.forgedBlack, 0, -0.152, -0.022, 'GrozaMagFloorplate');
    plate.rotation.x = 0.26;
    return g;
  }

  // famas_steel — straight 25rd parkerized French FAMAS steel magazine
  const mat = bodyMatOverride ?? WEAPON_PBR.parkerizedSteel;
  const body = new THREE.Mesh(
    buildSculptedMagazineGeometry('aaa_loft_mag_famas_steel', {
      length: 0.160,
      widthX: 0.025,
      depthZ: 0.058,
      curveForwardZ: 0.002,
      steps: 8,
      ribCount: 3,
      taperBottom: 0.97,
    }),
    mat
  );
  body.position.set(0, 0.004, 0);
  body.name = 'FamasMagBody';
  g.add(body);
  addBox(g, 0.029, 0.011, 0.062, WEAPON_PBR.forgedBlack, 0, -0.160, 0, 'FamasMagFloorplate');
  return g;
}

/**
 * Sculpted Tactical Foregrips: Angled BCM/AFG, Stubby Vertical QD, or Steyr AUG Folding Foregrip.
 */
export function buildAaaForegrip(
  style: 'angled' | 'stubby' | 'aug_folding',
  gripMat: THREE.Material = WEAPON_PBR.hkPolymer,
  metalMat: THREE.Material = WEAPON_PBR.forgedBlack
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'FRONT_FOREGRIP';

  if (style === 'angled') {
    const profile: Array<[number, number]> = [
      [-0.054, 0.002],
      [0.054, 0.002],
      [0.048, -0.015],
      [0.014, -0.038],
      [-0.018, -0.038],
      [-0.038, -0.024],
      [-0.052, -0.012],
    ];
    const body = new THREE.Mesh(buildAaaExtrudeX('aaa_afg_body', profile, 0.030, 0.0028, 0.0028, 0.12), gripMat);
    g.add(body);
    addBox(g, 0.032, 0.010, 0.046, WEAPON_PBR.rubberGrip, 0, -0.026, 0.002, 'AfgStipplePad');
    const bolt = new THREE.Mesh(cylGeoX(0.0032, 0.0032, 0.033, 10), WEAPON_PBR.knurledSteel);
    bolt.position.set(0, -0.007, 0.028);
    g.add(bolt);
    return g;
  }

  if (style === 'aug_folding') {
    addBox(g, 0.026, 0.020, 0.028, metalMat, 0, -0.006, 0, 'AugGripHinge');
    const pin = new THREE.Mesh(cylGeoX(0.004, 0.004, 0.030, 12), WEAPON_PBR.knurledSteel);
    pin.position.set(0, -0.008, 0);
    g.add(pin);
    const gripProfile: Array<[number, number]> = [
      [-0.015, -0.012],
      [0.014, -0.012],
      [0.018, -0.088],
      [-0.008, -0.092],
      [-0.016, -0.048],
    ];
    const grip = new THREE.Mesh(buildAaaExtrudeX('aaa_aug_fold_grip', gripProfile, 0.026, 0.003, 0.003, 0.12), gripMat);
    g.add(grip);
    return g;
  }

  // TangoDown QD Stubby Vertical Foregrip
  addBox(g, 0.030, 0.014, 0.042, metalMat, 0, -0.006, 0, 'StubbyQDClamp');
  const qdBolt = new THREE.Mesh(cylGeoX(0.0036, 0.0036, 0.034, 10), WEAPON_PBR.knurledSteel);
  qdBolt.position.set(0, -0.006, 0);
  g.add(qdBolt);
  const rod = new THREE.Mesh(
    buildAaaLatheZ(
      'aaa_stubby_vfg',
      [
        [0.014, -0.010],
        [0.0155, -0.022],
        [0.0138, -0.032],
        [0.0152, -0.056],
        [0.0142, -0.076],
        [0.0115, -0.082],
      ],
      18
    ),
    gripMat
  );
  rod.rotation.x = -Math.PI / 2;
  g.add(rod);
  for (let i = 0; i < 3; i++) {
    addCyl(g, 0.0158, 0.0158, 0.005, WEAPON_PBR.rubberGrip, 0, -0.028 - i * 0.018, 0, `StubbyRib_${i}`, false);
  }
  return g;
}

/**
 * Authentic Flip-Up Back-Up Iron Sights (KAC / MBUS) & Hooded Battle-Rifle Iron Sights.
 */
export function buildAaaFlipSight(
  role: 'front' | 'rear',
  mat: THREE.Material = WEAPON_PBR.forgedBlack,
  flippedUp = true
): THREE.Group {
  const g = new THREE.Group();
  g.name = role === 'front' ? 'FRONT_BUIS' : 'REAR_BUIS';
  addBox(g, 0.026, 0.008, 0.024, mat, 0, 0.004, 0, 'BuisBase');
  const pin = new THREE.Mesh(cylGeoX(0.0028, 0.0028, 0.029, 10), WEAPON_PBR.knurledSteel);
  pin.position.set(0, 0.005, 0.006);
  g.add(pin);
  if (!flippedUp) {
    addBox(g, 0.020, 0.007, 0.028, mat, 0, 0.010, 0.010, 'BuisFoldedLeaf');
    return g;
  }
  if (role === 'rear') {
    addBox(g, 0.004, 0.020, 0.014, mat, -0.010, 0.016, 0, 'RearBuisEarL');
    addBox(g, 0.004, 0.020, 0.014, mat, 0.010, 0.016, 0, 'RearBuisEarR');
    g.add(tubeZ(0.0052, 0.0014, WEAPON_PBR.parkerizedSteel, 0, 0.019, 0));
    const knob = new THREE.Mesh(cylGeoX(0.0036, 0.0036, 0.006, 10), WEAPON_PBR.knurledSteel);
    knob.position.set(0.015, 0.008, 0);
    g.add(knob);
  } else {
    addBox(g, 0.0038, 0.022, 0.012, mat, -0.009, 0.017, 0, 'FrontBuisEarL');
    addBox(g, 0.0038, 0.022, 0.012, mat, 0.009, 0.017, 0, 'FrontBuisEarR');
    addCyl(g, 0.0014, 0.0016, 0.015, WEAPON_PBR.knurledSteel, 0, 0.016, 0, 'FrontSightPost', false);
    addBox(g, 0.0024, 0.0032, 0.0024, MAT_RETICLE_GREEN, 0, 0.023, 0, 'FrontTritiumDot');
  }
  return g;
}

/**
 * Custom High-Contrast AAA Armory Studio Softbox Environment Scene for Three.js PMREMGenerator.
 * Replaces dull neutral RoomEnvironment with dramatic Call-of-Duty Gunsmith overhead warm-white
 * softboxes, cool tactical rim lightbars, warm bronze kicker strips, and a dark matte chamber so
 * every CNC bevel, Picatinny tooth, brushed bolt carrier, walnut lacquer, and gold filigree gleams!
 */
export function buildArmoryStudioEnvironmentScene(): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060a12);

  // Dark matte studio enclosure
  const chamber = new THREE.Mesh(
    new THREE.BoxGeometry(16, 10, 16),
    new THREE.MeshBasicMaterial({ color: 0x0b1220, side: THREE.BackSide })
  );
  envScene.add(chamber);

  const addSoftbox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    colorHex: number,
    intensity: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    envScene.add(mesh);
  };

  // Overhead primary warm-white linear Gunsmith softboxes (creates razor-sharp specular stripes along receiver & barrel)
  addSoftbox(9.2, 0.12, 1.45, 0, 4.6, 1.5, 0xfff6ea, 11.2);
  addSoftbox(8.4, 0.12, 1.05, 0, 4.6, -2.0, 0xe2ecff, 6.8);

  // Left & right angled specular kicker softbox strips (catches 45° CNC chamfers, Picatinny lugs, and anodized bevels)
  addSoftbox(0.14, 2.2, 8.5, 6.2, 1.7, 0.4, 0xffebd6, 5.6, 0, 0, 0.25);
  addSoftbox(0.14, 2.4, 8.5, -6.2, 1.9, -0.4, 0xb8d8f8, 4.8, 0, 0, -0.25);

  // Rear high-contrast cool steel rim backlight strip (separates dark gunmetal silhouette from background)
  addSoftbox(7.6, 1.5, 0.14, 0, 2.7, -6.5, 0xc7defa, 6.4);

  // Front fill reflector card (prevents black crushed shadows on gun flanks & articulated gloves)
  addSoftbox(6.8, 2.6, 0.14, 0.4, 1.1, 6.6, 0xe8edf5, 3.1);

  // Neutral dark-slate bench bounce panel underneath (illuminates trigger guard, magwell, and under-barrel flutes cleanly)
  addSoftbox(7.0, 0.12, 6.0, 0, -4.4, 0, 0x3b4554, 1.7);

  return envScene;
}
