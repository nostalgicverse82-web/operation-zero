import * as THREE from 'three';
import type { WeaponViewmodelRig } from './ProceduralModels';
import {
  getSurfaceBumpTexture,
  getSurfaceNormalTexture,
  getSurfaceRoughnessTexture,
  SurfacePatternType,
} from './ultraMaterialsAndTextures';
import { buildArticulatedTacticalHand, resolveWeaponGripAnchors } from './weaponGripSystem';
import type { WeaponId } from '../../shared/weapons';

export type WeaponMaterialZone =
  | 'receiver_metal'
  | 'barrel_steel'
  | 'polymer'
  | 'rubber'
  | 'wood'
  | 'accent_metal'
  | 'optic_glass'
  | 'emissive';

/**
 * Reusable viewmodel part library for OPERATION ZERO.
 *
 * Conventions (match the existing createWeaponModel rigs):
 *  - Weapon local space: -Z is forward (muzzle), +Z is toward the shooter, +Y is up.
 *  - Units are metres at viewmodel scale; the viewmodel container applies the 0.76 scale.
 *  - Geometry and materials are cached at module level and shared by every weapon.
 *    Rigs MUST NOT dispose shared resources when a single weapon is removed.
 */

const geoCache = new Map<string, THREE.BufferGeometry>();

/**
 * Builds a CNC-chamfered 3D BoxGeometry with 45-degree beveled edges and 3-way corner chamfers
 * so every receiver, slide, magazine, handguard, rail, and stock catches realistic specular edge highlights.
 */
export function buildChamferedBoxGeometry(w: number, h: number, l: number): THREE.BoxGeometry {
  // Micro-hardware pins, rail teeth, and sub-6mm trim parts gain zero visual benefit from 108-tri chamfers
  if (Math.max(w, h, l) < 0.032 || Math.min(w, h, l) < 0.006) {
    return new THREE.BoxGeometry(w, h, l, 1, 1, 1);
  }
  const g = new THREE.BoxGeometry(w, h, l, 3, 3, 3);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const hl = l * 0.5;
  const chamfer = Math.min(w, h, l) * 0.115;
  const innerSpan = 0.39;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    const nx = hw > 1e-6 ? vx / hw : 0;
    const ny = hh > 1e-6 ? vy / hh : 0;
    const nz = hl > 1e-6 ? vz / hl : 0;

    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);

    const onBoundaryX = ax > 0.9;
    const onBoundaryY = ay > 0.9;
    const onBoundaryZ = az > 0.9;
    const boundaryCount = (onBoundaryX ? 1 : 0) + (onBoundaryY ? 1 : 0) + (onBoundaryZ ? 1 : 0);

    let outX = onBoundaryX ? Math.sign(nx) * hw : Math.sign(nx) * Math.max(0, hw - chamfer);
    let outY = onBoundaryY ? Math.sign(ny) * hh : Math.sign(ny) * Math.max(0, hh - chamfer);
    let outZ = onBoundaryZ ? Math.sign(nz) * hl : Math.sign(nz) * Math.max(0, hl - chamfer);

    if (!onBoundaryX && ax < 0.05) outX = 0;
    if (!onBoundaryY && ay < 0.05) outY = 0;
    if (!onBoundaryZ && az < 0.05) outZ = 0;

    if (boundaryCount >= 2) {
      const inset = chamfer * (boundaryCount === 3 ? 0.62 : 0.48);
      if (onBoundaryX) outX -= Math.sign(nx) * Math.min(inset, hw * innerSpan);
      if (onBoundaryY) outY -= Math.sign(ny) * Math.min(inset, hh * innerSpan);
      if (onBoundaryZ) outZ -= Math.sign(nz) * Math.min(inset, hl * innerSpan);
    }

    pos.setXYZ(i, outX, outY, outZ);
  }

  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/**
 * Cached CNC LatheGeometry rotated so the axis runs along Z (weapon barrel/optic axis).
 * Profile points are [radius, zCoord] pairs ordered from rear (+Z) to front (-Z) or vice versa.
 */
export function latheGeoZ(
  cacheKey: string,
  profileRZ: Array<[number, number]>,
  segs = 22
): THREE.LatheGeometry {
  const key = `lz:${cacheKey}:${segs}`;
  let g = geoCache.get(key) as THREE.LatheGeometry | undefined;
  if (!g) {
    const pts = profileRZ.map(([r, z]) => new THREE.Vector2(Math.max(0.0005, r), z));
    g = new THREE.LatheGeometry(pts, segs);
    // Rotate +Y lathe axis onto +Z weapon axis
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    geoCache.set(key, g);
  }
  return g;
}

/**
 * Cached CNC ExtrudeGeometry from a 2D side-profile shape in the (Z, Y) plane,
 * extruded symmetrically along X with clean metallic bevels.
 */
export function extrudeSideProfileX(
  cacheKey: string,
  pointsZY: Array<[number, number]>,
  thicknessX: number,
  bevelSize = 0.0028,
  bevelThickness = 0.0028
): THREE.ExtrudeGeometry {
  const key = `ex:${cacheKey}:${thicknessX.toFixed(4)}:${bevelSize.toFixed(4)}`;
  let g = geoCache.get(key) as THREE.ExtrudeGeometry | undefined;
  if (!g) {
    const shape = new THREE.Shape();
    pointsZY.forEach(([z, y], idx) => {
      if (idx === 0) shape.moveTo(z, y);
      else shape.lineTo(z, y);
    });
    shape.closePath();
    const coreDepth = Math.max(0.002, thicknessX - bevelThickness * 2);
    g = new THREE.ExtrudeGeometry(shape, {
      depth: coreDepth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize,
      bevelThickness,
    });
    // Center extrusion along Z, then rotate +Y by -PI/2 so shape-X becomes +Z and extrusion-Z becomes +X
    g.translate(0, 0, -coreDepth * 0.5);
    g.rotateY(-Math.PI / 2);
    g.computeVertexNormals();
    // Triplanar world-scale box UVs so micro-PBR normal/albedo/roughness maps stay sharp on every bevel & top/bottom face
    const uvAttr = g.getAttribute('uv');
    const posAttr = g.getAttribute('position');
    const normAttr = g.getAttribute('normal');
    if (uvAttr && posAttr && normAttr) {
      const invScale = 1 / 0.22;
      for (let i = 0; i < posAttr.count; i++) {
        const px = posAttr.getX(i);
        const py = posAttr.getY(i);
        const pz = posAttr.getZ(i);
        const ax = Math.abs(normAttr.getX(i));
        const ay = Math.abs(normAttr.getY(i));
        const az = Math.abs(normAttr.getZ(i));
        if (ax >= ay && ax >= az) {
          uvAttr.setXY(i, pz * invScale, py * invScale);
        } else if (ay >= ax && ay >= az) {
          uvAttr.setXY(i, px * invScale, pz * invScale);
        } else {
          uvAttr.setXY(i, px * invScale, py * invScale);
        }
      }
      uvAttr.needsUpdate = true;
    }
    geoCache.set(key, g);
  }
  return g;
}

function boxGeo(w: number, h: number, l: number): THREE.BoxGeometry {
  const key = `b:${w}:${h}:${l}`;
  let g = geoCache.get(key) as THREE.BoxGeometry | undefined;
  if (!g) {
    g = buildChamferedBoxGeometry(w, h, l);
    geoCache.set(key, g);
  }
  return g;
}

function cylGeo(rTop: number, rBottom: number, len: number, segs: number): THREE.CylinderGeometry {
  const smoothSegs = Math.max(segs, 20);
  const key = `c:${rTop}:${rBottom}:${len}:${smoothSegs}`;
  let g = geoCache.get(key) as THREE.CylinderGeometry | undefined;
  if (!g) {
    g = new THREE.CylinderGeometry(rTop, rBottom, len, smoothSegs);
    g.rotateX(Math.PI / 2);
    geoCache.set(key, g);
  }
  return g;
}

export function cylGeoX(rTop: number, rBottom: number, len: number, segs = 14): THREE.CylinderGeometry {
  const smoothSegs = Math.max(segs, 14);
  const key = `cx:${rTop}:${rBottom}:${len}:${smoothSegs}`;
  let g = geoCache.get(key) as THREE.CylinderGeometry | undefined;
  if (!g) {
    g = new THREE.CylinderGeometry(rTop, rBottom, len, smoothSegs);
    g.rotateZ(Math.PI / 2);
    geoCache.set(key, g);
  }
  return g;
}

export function sphereGeo(r: number, wSegs = 14, hSegs = 12): THREE.SphereGeometry {
  const key = `s:${r}:${wSegs}:${hSegs}`;
  let g = geoCache.get(key) as THREE.SphereGeometry | undefined;
  if (!g) {
    g = new THREE.SphereGeometry(r, wSegs, hSegs);
    geoCache.set(key, g);
  }
  return g;
}

export function cylGeoY(rTop: number, rBottom: number, len: number, segs = 16): THREE.CylinderGeometry {
  const smoothSegs = Math.max(segs, 16);
  const key = `cy:${rTop}:${rBottom}:${len}:${smoothSegs}`;
  let g = geoCache.get(key) as THREE.CylinderGeometry | undefined;
  if (!g) {
    g = new THREE.CylinderGeometry(rTop, rBottom, len, smoothSegs);
    geoCache.set(key, g);
  }
  return g;
}

function torusGeo(r: number, tube: number, rSegs = 12, tSegs = 24): THREE.TorusGeometry {
  const key = `t:${r}:${tube}:${rSegs}:${tSegs}`;
  let g = geoCache.get(key) as THREE.TorusGeometry | undefined;
  if (!g) {
    g = new THREE.TorusGeometry(r, tube, rSegs, tSegs);
    geoCache.set(key, g);
  }
  return g;
}

export function octGeo(r: number): THREE.OctahedronGeometry {
  const key = `o:${r}`;
  let g = geoCache.get(key) as THREE.OctahedronGeometry | undefined;
  if (!g) {
    g = new THREE.OctahedronGeometry(r, 0);
    geoCache.set(key, g);
  }
  return g;
}

export function flashConeGeo(r: number, h?: number, segs = 10): THREE.ConeGeometry {
  const radius = h === undefined ? r * 1.15 : r;
  const height = h === undefined ? r * 3.2 : h;
  const key = `fc:${radius}:${height}:${segs}`;
  let g = geoCache.get(key) as THREE.ConeGeometry | undefined;
  if (!g) {
    g = new THREE.ConeGeometry(radius, height, segs);
    if (h !== undefined) {
      g.rotateX(-Math.PI / 2);
    }
    geoCache.set(key, g);
  }
  return g;
}

function makeWeaponPbrMat(
  color: number,
  roughness: number,
  metalness: number,
  pattern: SurfacePatternType = 'bead_blasted_alloy',
  normalStrength = 0.28,
  bumpScale = 0.005,
  zone: WeaponMaterialZone = 'receiver_metal',
  envMapIntensity?: number
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    bumpMap: getSurfaceBumpTexture(pattern),
    bumpScale,
    normalMap: getSurfaceNormalTexture(pattern),
    normalScale: new THREE.Vector2(normalStrength, normalStrength),
    roughnessMap: getSurfaceRoughnessTexture(pattern),
    envMapIntensity:
      envMapIntensity ??
      (zone === 'rubber' || zone === 'polymer' ? 0.36 : zone === 'wood' ? 0.45 : 0.78),
  });
  mat.userData.__materialZone = zone;
  mat.userData.__surfacePattern = pattern;
  return mat;
}

// Calibrated physical firearm material library (distinct blued steel, Type-III anodized aluminum,
// matte stippled polymer, overmolded elastomer rubber, oiled walnut wood, diamond-knurled hardware)
const matSteelDark = makeWeaponPbrMat(0x1b222c, 0.32, 0.9, 'blued_steel', 0.28, 0.005, 'barrel_steel');
const matKnurledSteel = makeWeaponPbrMat(0x232b36, 0.36, 0.88, 'knurled_metal', 0.42, 0.008, 'barrel_steel');
const matWoodLight = makeWeaponPbrMat(0x633219, 0.64, 0.04, 'walnut_wood', 0.34, 0.006, 'wood');
const matOliveDrab = makeWeaponPbrMat(0x495b3f, 0.66, 0.14, 'bead_blasted_alloy', 0.24, 0.004, 'receiver_metal');
const matBrassGold = makeWeaponPbrMat(0xcfa13a, 0.24, 0.94, 'machined_titanium', 0.26, 0.005, 'accent_metal', 0.92);
const matNeonCyan = new THREE.MeshStandardMaterial({
  color: 0x22d3ee,
  emissive: 0x22d3ee,
  emissiveIntensity: 1.25,
  roughness: 0.22,
  metalness: 0.35,
});
matNeonCyan.userData.__materialZone = 'emissive';
const matNeonGreen = new THREE.MeshStandardMaterial({
  color: 0x4ade80,
  emissive: 0x4ade80,
  emissiveIntensity: 1.25,
  roughness: 0.22,
  metalness: 0.35,
});
matNeonGreen.userData.__materialZone = 'emissive';
const matNeonRed = new THREE.MeshStandardMaterial({
  color: 0xf43f5e,
  emissive: 0xf43f5e,
  emissiveIntensity: 1.25,
  roughness: 0.22,
  metalness: 0.35,
});
matNeonRed.userData.__materialZone = 'emissive';
const matNeonOrange = new THREE.MeshStandardMaterial({
  color: 0xf97316,
  emissive: 0xf97316,
  emissiveIntensity: 1.25,
  roughness: 0.22,
  metalness: 0.35,
});
matNeonOrange.userData.__materialZone = 'emissive';
const matOpticGlass = new THREE.MeshPhysicalMaterial({
  color: 0x0b1624,
  emissive: 0x16a394,
  emissiveIntensity: 0.22,
  roughness: 0.04,
  metalness: 0.14,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  ior: 1.5,
  reflectivity: 0.95,
  envMapIntensity: 1.25,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});
matOpticGlass.userData.__materialZone = 'optic_glass';
matOpticGlass.userData.customEnvIntensity = 1.25;

const matMuzzleBore = new THREE.MeshStandardMaterial({
  color: 0x050608,
  roughness: 0.98,
  metalness: 0.02,
  envMapIntensity: 0.05,
});
matMuzzleBore.userData.__materialZone = 'barrel_steel';
matMuzzleBore.userData.customEnvIntensity = 0.05;

/** Shared tactical & custom Cerakote/anodized PBR material palette with genuine physical material separation. */
export const PALETTE = {
  // Cold-hammer-forged & parkerized steels
  steel: makeWeaponPbrMat(0x364152, 0.30, 0.90, 'blued_steel', 0.28, 0.005, 'barrel_steel'),
  gunmetal: makeWeaponPbrMat(0x28313f, 0.33, 0.88, 'blued_steel', 0.28, 0.005, 'barrel_steel'),
  steelDark: matSteelDark,
  darkSteel: matSteelDark,
  bluedSteel: makeWeaponPbrMat(0x202733, 0.28, 0.92, 'blued_steel', 0.30, 0.006, 'barrel_steel'),
  knurledSteel: matKnurledSteel,
  brushed: makeWeaponPbrMat(0x9aa6b8, 0.22, 0.94, 'blued_steel', 0.24, 0.004, 'barrel_steel', 0.92),
  chrome: makeWeaponPbrMat(0xd4dce6, 0.14, 0.96, 'machined_titanium', 0.18, 0.003, 'barrel_steel', 1.0),
  titaniumSilver: makeWeaponPbrMat(0x8b98a9, 0.26, 0.91, 'machined_titanium', 0.26, 0.005, 'barrel_steel', 0.88),

  // Type-III hard-anodized CNC aluminum receivers & Cerakote coatings
  receiver: makeWeaponPbrMat(0x2b3442, 0.39, 0.78, 'bead_blasted_alloy', 0.26, 0.005, 'receiver_metal'),
  anodizedAluminum: makeWeaponPbrMat(0x353f4e, 0.36, 0.82, 'bead_blasted_alloy', 0.24, 0.005, 'receiver_metal'),
  fdeTan: makeWeaponPbrMat(0xb39162, 0.64, 0.14, 'bead_blasted_alloy', 0.24, 0.004, 'receiver_metal'),
  coyoteBrown: makeWeaponPbrMat(0x7c5432, 0.52, 0.34, 'bead_blasted_alloy', 0.26, 0.005, 'receiver_metal'),
  oliveDrab: matOliveDrab,
  olive: matOliveDrab,
  arcticAlloy: makeWeaponPbrMat(0xcbd5e1, 0.34, 0.72, 'bead_blasted_alloy', 0.22, 0.004, 'receiver_metal'),
  cobaltAnodized: makeWeaponPbrMat(0x2558b8, 0.30, 0.82, 'bead_blasted_alloy', 0.26, 0.005, 'receiver_metal'),
  crimsonAnodized: makeWeaponPbrMat(0xb92229, 0.30, 0.80, 'bead_blasted_alloy', 0.26, 0.005, 'receiver_metal'),
  emeraldTactical: makeWeaponPbrMat(0x1f6b41, 0.56, 0.24, 'bead_blasted_alloy', 0.24, 0.004, 'receiver_metal'),
  tealAnodized: makeWeaponPbrMat(0x137d78, 0.30, 0.80, 'bead_blasted_alloy', 0.26, 0.005, 'receiver_metal'),
  purpleCyber: makeWeaponPbrMat(0x6934c4, 0.32, 0.78, 'hex_honeycomb', 0.28, 0.005, 'receiver_metal'),
  medWhite: makeWeaponPbrMat(0xe6edf5, 0.44, 0.16, 'bead_blasted_alloy', 0.18, 0.003, 'receiver_metal'),
  hazardOrange: makeWeaponPbrMat(0xd96818, 0.48, 0.22, 'bead_blasted_alloy', 0.20, 0.004, 'receiver_metal'),
  accentRed: makeWeaponPbrMat(0xc93232, 0.44, 0.26, 'bead_blasted_alloy', 0.22, 0.004, 'receiver_metal'),

  // Matte stippled & glass-filled nylon polymers (NON-glossy!)
  polymer: makeWeaponPbrMat(0x181d24, 0.80, 0.05, 'stippled_polymer', 0.36, 0.007, 'polymer'),
  polymerSlate: makeWeaponPbrMat(0x232a34, 0.76, 0.06, 'stippled_polymer', 0.34, 0.006, 'polymer'),
  plumPolymer: makeWeaponPbrMat(0x4b233c, 0.72, 0.07, 'stippled_polymer', 0.32, 0.006, 'polymer'),
  bakeliteOrange: makeWeaponPbrMat(0x6d2c15, 0.54, 0.07, 'walnut_wood', 0.24, 0.004, 'polymer'),
  carbon: makeWeaponPbrMat(0x141922, 0.38, 0.42, 'carbon_fiber', 0.38, 0.008, 'polymer'),
  shellHull: makeWeaponPbrMat(0xb82424, 0.62, 0.06, 'stippled_polymer', 0.22, 0.004, 'polymer'),
  shellRed: makeWeaponPbrMat(0xb82424, 0.62, 0.06, 'stippled_polymer', 0.22, 0.004, 'polymer'),

  // Matte overmolded elastomer rubber & ballistic fabrics (highest roughness, zero chrome look)
  rubber: makeWeaponPbrMat(0x11151b, 0.90, 0.02, 'matte_rubber', 0.40, 0.008, 'rubber'),
  glove: makeWeaponPbrMat(0x202733, 0.74, 0.08, 'stippled_polymer', 0.28, 0.005, 'polymer'),
  sleeve: makeWeaponPbrMat(0x181f2c, 0.82, 0.06, 'carbon_fiber', 0.24, 0.005, 'polymer'),

  // Oiled walnut wood stocks & handguards
  woodDark: makeWeaponPbrMat(0x5e2b12, 0.64, 0.03, 'walnut_wood', 0.36, 0.007, 'wood'),
  woodLight: matWoodLight,
  wood: matWoodLight,

  // Precision machined brass / bronze / copper / gold accents (used intentionally for shells, bolts, coils, trim)
  brass: matBrassGold,
  copper: makeWeaponPbrMat(0xb86b3a, 0.28, 0.92, 'blued_steel', 0.24, 0.004, 'accent_metal', 0.9),
  gold: matBrassGold,
  goldCerakote: makeWeaponPbrMat(0xd69e2e, 0.26, 0.90, 'machined_titanium', 0.28, 0.005, 'accent_metal', 0.9),

  // Cold-hammer-forged, parkerized, and nitrocarburized firearm steels
  parkerized: makeWeaponPbrMat(0x232933, 0.48, 0.80, 'parkerized_steel', 0.30, 0.006, 'receiver_metal', 0.68),
  teniferSlide: makeWeaponPbrMat(0x1b212a, 0.36, 0.86, 'parkerized_steel', 0.26, 0.005, 'receiver_metal', 0.78),
  stainlessMatch: makeWeaponPbrMat(0xb2bcc8, 0.26, 0.94, 'blued_steel', 0.22, 0.004, 'barrel_steel', 0.94),
  odGreenPolymer: makeWeaponPbrMat(0x3b4836, 0.78, 0.06, 'stippled_polymer', 0.32, 0.006, 'polymer', 0.36),
  fdePolymer: makeWeaponPbrMat(0x9b8462, 0.76, 0.06, 'stippled_polymer', 0.32, 0.006, 'polymer', 0.38),
  walnutOiled: makeWeaponPbrMat(0x552a14, 0.62, 0.03, 'walnut_wood', 0.38, 0.007, 'wood', 0.44),
  walnutCheckered: makeWeaponPbrMat(0x4c2411, 0.72, 0.03, 'checkered_grip', 0.42, 0.008, 'wood', 0.38),
  birchLaminate: makeWeaponPbrMat(0x744422, 0.64, 0.03, 'walnut_wood', 0.36, 0.007, 'wood', 0.44),

  // Emissives & coated optics
  neonCyan: matNeonCyan,
  neonGreen: matNeonGreen,
  neonRed: matNeonRed,
  neonOrange: matNeonOrange,
  glass: matOpticGlass,
  glassBlue: matOpticGlass,
};

export const MAT = PALETTE;

const accentCache = new Map<number, THREE.MeshStandardMaterial>();
const glassCache = new Map<number, THREE.MeshPhysicalMaterial>();
const flashCache = new Map<number, { core: THREE.MeshBasicMaterial; outer: THREE.MeshBasicMaterial }>();

export const flashCoreMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.95,
  depthWrite: false,
});

export function flashOuterMat(hex: number): THREE.MeshBasicMaterial {
  let mats = flashCache.get(hex);
  if (!mats) {
    mats = {
      core: flashCoreMat,
      outer: new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    };
    flashCache.set(hex, mats);
  }
  return mats.outer;
}

/** Controlled accent emissive. intensity is intentionally modest so weapons never read as neon toys. */
export function accentMat(hex: number, _intensity = 1.1): THREE.MeshStandardMaterial {
  let m = accentCache.get(hex);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 1.1,
      roughness: 0.25,
      metalness: 0.4,
    });
    accentCache.set(hex, m);
  }
  return m;
}

export const emissiveMat = accentMat;

export function glassMat(hex: number): THREE.MeshPhysicalMaterial {
  let m = glassCache.get(hex);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({
      color: 0x0b1220,
      emissive: hex,
      emissiveIntensity: 0.28,
      roughness: 0.04,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      ior: 1.5,
      reflectivity: 0.95,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.68,
    });
    m.userData.__materialZone = 'optic_glass';
    m.userData.customEnvIntensity = 1.35;
    glassCache.set(hex, m);
  }
  return m;
}

export const opticGlassMat = glassMat;

export function box(
  w: number,
  h: number,
  l: number,
  mat: THREE.Material,
  x?: number,
  y?: number,
  z?: number
): THREE.Mesh;
export function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  l: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  name?: string
): THREE.Mesh;
export function box(
  arg1: THREE.Object3D | number,
  arg2: number,
  arg3: number,
  arg4: number | THREE.Material,
  arg5?: THREE.Material | number,
  arg6?: number,
  arg7?: number,
  arg8?: number,
  arg9?: string
): THREE.Mesh {
  if (typeof arg1 === 'number') {
    const m = new THREE.Mesh(boxGeo(arg1, arg2, arg3), arg4 as THREE.Material);
    m.position.set((arg5 as number) ?? 0, arg6 ?? 0, arg7 ?? 0);
    return m;
  }
  const m = new THREE.Mesh(boxGeo(arg2, arg3, arg4 as number), arg5 as THREE.Material);
  m.position.set(arg6 ?? 0, arg7 ?? 0, arg8 ?? 0);
  if (arg9) m.name = arg9;
  arg1.add(m);
  return m;
}

export function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  name?: string
): THREE.Mesh {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.position.set(x, y, z);
  if (name) m.name = name;
  parent.add(m);
  return m;
}

export function addCyl(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  len: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  name?: string,
  alongZ = true
): THREE.Mesh {
  const geo = alongZ ? cylGeo(rTop, rBot, len, 12) : cylGeoY(rTop, rBot, len, 12);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (name) m.name = name;
  parent.add(m);
  return m;
}

/** Standalone cylinder along Z (barrel-aligned). */
export function cyl(
  rTop: number,
  rBottom: number,
  len: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  segs = 12
): THREE.Mesh {
  const m = new THREE.Mesh(cylGeo(rTop, rBottom, len, segs), mat);
  m.position.set(x, y, z);
  return m;
}

/** Torus ring lying in XY plane (for hooded sights, coils, rings along Z). */
export function tubeZ(
  r: number,
  tube: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const m = new THREE.Mesh(torusGeo(r, tube, 8, 16), mat);
  m.position.set(x, y, z);
  return m;
}

/** Cylinder whose axis runs along Z and attaches to parent. */
export function cylZ(
  parent: THREE.Object3D,
  r: number,
  len: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segs = 12,
  name?: string
): THREE.Mesh {
  const m = new THREE.Mesh(cylGeo(r, r, len, segs), mat);
  m.position.set(x, y, z);
  if (name) m.name = name;
  parent.add(m);
  return m;
}

/** Tapered cylinder along Z (rTop is the -Z / forward end after the pre-rotation). */
export function coneZ(
  parent: THREE.Object3D,
  rFront: number,
  rBack: number,
  len: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segs = 12
): THREE.Mesh {
  const m = new THREE.Mesh(cylGeo(rBack, rFront, len, segs), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function group(parent: THREE.Object3D, name: string, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function createPicatinnyRail(
  length: number,
  ribs = 10,
  mat: THREE.Material = PALETTE.darkSteel
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PICATINNY_RAIL';
  // Chamfered dovetail base + crisp machined cross-lugs
  addBox(g, 0.019, 0.0045, length, mat, 0, 0, 0, 'RailBase');
  addBox(g, 0.023, 0.0024, length, mat, 0, 0.0026, 0, 'RailDovetail');
  const clampedRibs = Math.max(2, Math.min(28, ribs));
  const step = length / clampedRibs;
  for (let i = 0; i < clampedRibs; i++) {
    const z = -length / 2 + step * (i + 0.5);
    addBox(g, 0.0245, 0.0036, step * 0.54, mat, 0, 0.005, z, `RailSlot_${i}`);
  }
  return g;
}

/**
 * Ergonomic extruded tactical pistol grip with beavertail tang, subtle finger swell, and stippled grip panels.
 */
export function createErgonomicPistolGrip(
  height = 0.12,
  mat: THREE.Material = PALETTE.polymer,
  accentMatOverride?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PISTOL_GRIP';
  const scaleY = height / 0.12;
  const profile: Array<[number, number]> = [
    [-0.024, 0.056 * scaleY],
    [0.032, 0.058 * scaleY],
    [0.044, 0.044 * scaleY], // Beavertail tang
    [0.028, 0.014 * scaleY],
    [0.038, -0.052 * scaleY],
    [0.014, -0.062 * scaleY],
    [-0.014, -0.054 * scaleY],
    [-0.026, -0.016 * scaleY], // Finger groove swell
    [-0.018, 0.024 * scaleY],
  ];
  const gripGeo = extrudeSideProfileX(`ergo_grip_${scaleY.toFixed(2)}`, profile, 0.036, 0.0032, 0.0032);
  const gripMesh = new THREE.Mesh(gripGeo, mat);
  gripMesh.name = 'GripBody';
  g.add(gripMesh);

  // Overmolded rubber front/backstrap texture pads on tactical polymer grips + bottom storage floorplate
  const strapMat =
    mat === PALETTE.bakeliteOrange || mat === PALETTE.wood || mat === PALETTE.woodDark
      ? mat
      : PALETTE.rubber;
  addBox(g, 0.038, 0.068 * scaleY, 0.014, strapMat, 0, -0.004 * scaleY, 0.024, 'GripBackstrap');
  addBox(g, 0.038, 0.062 * scaleY, 0.012, strapMat, 0, -0.008 * scaleY, -0.016, 'GripFrontstrap');
  addBox(
    g,
    0.039,
    0.009,
    0.054,
    accentMatOverride ?? PALETTE.steelDark,
    0,
    -0.058 * scaleY,
    0.012,
    'GripBaseCap'
  );
  return g;
}

export function createStandardStock(
  length = 0.24,
  mat: THREE.Material = PALETTE.polymer
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'STOCK_ASSEMBLY';
  // Machined mil-spec buffer tube + knurled castle nut + receiver endplate
  addBox(g, 0.038, 0.042, 0.012, PALETTE.steelDark, 0, 0.008, 0.006, 'ReceiverEndPlate');
  addCyl(g, 0.0185, 0.0185, 0.018, PALETTE.knurledSteel, 0, 0.012, 0.019, 'CastleNut', true);
  addCyl(g, 0.0155, 0.0155, length * 0.84, PALETTE.anodizedAluminum, 0, 0.012, length * 0.44, 'BufferTube', true);

  // Extruded beveled SOPMOD / crane tactical buttstock profile
  const L = length;
  const stockProfile: Array<[number, number]> = [
    [L * 0.14, 0.034],
    [L * 0.98, 0.038],
    [L * 1.0, -0.062],
    [L * 0.78, -0.058],
    [L * 0.42, -0.022],
    [L * 0.16, -0.014],
  ];
  const stockGeo = extrudeSideProfileX(`sopmod_stock_${L.toFixed(3)}`, stockProfile, 0.042, 0.0035, 0.0035);
  const stockBody = new THREE.Mesh(stockGeo, mat);
  stockBody.name = 'StockBody';
  g.add(stockBody);

  // Dual lateral cheek-weld battery storage pods + matte cheek saddle
  for (const sx of [-1, 1]) {
    addCyl(g, 0.0125, 0.0115, L * 0.62, mat, sx * 0.020, 0.016, L * 0.56, `CheekPod_${sx > 0 ? 'R' : 'L'}`, true);
  }
  addBox(g, 0.048, 0.016, L * 0.64, PALETTE.rubber, 0, 0.038, L * 0.58, 'CheekWeld');

  // Adjustment latch lever + flush steel QD sling cup
  addBox(g, 0.024, 0.018, 0.048, PALETTE.steelDark, 0, -0.026, L * 0.52, 'StockAdjustLatch');
  const qdCup = new THREE.Mesh(cylGeoX(0.0075, 0.0075, 0.047, 14), PALETTE.steel);
  qdCup.name = 'StockQDSlingCup';
  qdCup.position.set(0, -0.008, L * 0.84);
  g.add(qdCup);

  // Ribbed matte elastomer recoil buttpad (zero chrome reflection)
  addBox(g, 0.048, 0.106, 0.022, PALETTE.rubber, 0, -0.012, L + 0.011, 'RubberButtpad');
  for (let i = 0; i < 4; i++) {
    addBox(g, 0.050, 0.007, 0.006, PALETTE.steelDark, 0, -0.046 + i * 0.023, L + 0.021, `ButtpadRib_${i}`);
  }
  return g;
}

export function createSkeletonStock(
  length = 0.24,
  mat: THREE.Material = PALETTE.darkSteel
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'STOCK_ASSEMBLY';
  // CNC folding knuckle hinge with steel hinge pin
  addBox(g, 0.036, 0.046, 0.028, PALETTE.steel, 0, 0.004, 0.014, 'HingeBlock');
  addCyl(g, 0.0055, 0.0055, 0.052, PALETTE.knurledSteel, -0.018, 0.004, 0.014, 'HingePin', false);
  // Dual chamfered struts + central reinforcement web + rubberized cheek rest
  addBox(g, 0.016, 0.016, length, mat, 0, 0.024, length * 0.5, 'UpperStrut');
  addBox(g, 0.024, 0.012, length * 0.58, PALETTE.rubber, 0, 0.034, length * 0.52, 'SkeletonCheekPad');
  const lower = addBox(g, 0.014, 0.013, length * 0.98, mat, 0, -0.024, length * 0.5, 'LowerStrut');
  lower.rotation.x = 0.16;
  addBox(g, 0.012, 0.046, 0.016, PALETTE.steelDark, 0, 0.0, length * 0.62, 'CenterCrossBrace');
  addBox(g, 0.042, 0.104, 0.022, PALETTE.rubber, 0, -0.01, length + 0.008, 'Buttpad');
  return g;
}

export function createFoldedStock(
  length = 0.2,
  mat: THREE.Material = PALETTE.steel
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'STOCK_ASSEMBLY';
  addBox(g, 0.044, 0.048, 0.028, PALETTE.darkSteel, 0, 0.005, 0.012, 'RearCap');
  addCyl(g, 0.0055, 0.0055, length, mat, -0.024, 0.008, length * 0.46, 'WireRodL', true);
  addCyl(g, 0.0055, 0.0055, length, mat, 0.024, 0.008, length * 0.46, 'WireRodR', true);
  addBox(g, 0.046, 0.098, 0.02, PALETTE.rubber, 0, -0.008, length * 0.92, 'ButtPlate');
  return g;
}

export function createReflexSight(mat: THREE.Material = PALETTE.darkSteel): THREE.Group {
  const g = new THREE.Group();
  g.name = 'OPTIC';
  // Machined low-profile Picatinny clamp deck + cross-bolt
  addBox(g, 0.032, 0.009, 0.056, PALETTE.steelDark, 0, 0.0045, 0, 'ReflexBase');
  addBox(g, 0.028, 0.005, 0.048, PALETTE.anodizedAluminum, 0, 0.010, 0.002, 'ReflexDeckStep');
  addCyl(g, 0.0038, 0.0038, 0.036, PALETTE.knurledSteel, 0, 0.0045, 0.012, 'ClampCrossBolt', false);

  // Sculpted beveled open RMR/Deltapoint protective hood arch via ExtrudeGeometry
  const hoodKey = 'rmr_reflex_hood_arch';
  let hoodGeo = geoCache.get(hoodKey) as THREE.ExtrudeGeometry | undefined;
  if (!hoodGeo) {
    const arch = new THREE.Shape();
    arch.moveTo(-0.0168, 0.010);
    arch.lineTo(-0.0168, 0.028);
    arch.quadraticCurveTo(-0.0168, 0.0355, -0.0085, 0.0355);
    arch.lineTo(0.0085, 0.0355);
    arch.quadraticCurveTo(0.0168, 0.0355, 0.0168, 0.028);
    arch.lineTo(0.0168, 0.010);
    arch.lineTo(0.0126, 0.010);
    arch.lineTo(0.0126, 0.0268);
    arch.quadraticCurveTo(0.0126, 0.0312, 0.0072, 0.0312);
    arch.lineTo(-0.0072, 0.0312);
    arch.quadraticCurveTo(-0.0126, 0.0312, -0.0126, 0.0268);
    arch.lineTo(-0.0126, 0.010);
    arch.closePath();

    hoodGeo = new THREE.ExtrudeGeometry(arch, {
      depth: 0.020,
      bevelEnabled: true,
      bevelThickness: 0.0014,
      bevelSize: 0.0012,
      bevelSegments: 2,
      curveSegments: 8,
    });
    hoodGeo.translate(0, 0, -0.010);
    geoCache.set(hoodKey, hoodGeo);
  }
  const hoodMesh = new THREE.Mesh(hoodGeo, mat);
  hoodMesh.name = 'ReflexHoodArch';
  hoodMesh.position.set(0, 0, -0.008);
  g.add(hoodMesh);

  // Micro emitter housing + knurled windage & elevation adjustment screws
  addBox(g, 0.010, 0.007, 0.014, PALETTE.steelDark, 0, 0.013, 0.014, 'EmitterHousing');
  const windScrew = new THREE.Mesh(cylGeoX(0.0028, 0.0028, 0.004, 10), PALETTE.knurledSteel);
  windScrew.name = 'WindageDial';
  windScrew.position.set(0.0165, 0.011, 0.008);
  const elevScrew = new THREE.Mesh(cylGeoY(0.0028, 0.0028, 0.0035, 10), PALETTE.knurledSteel);
  elevScrew.name = 'ElevationDial';
  elevScrew.position.set(0.007, 0.0135, 0.014);
  g.add(windScrew, elevScrew);

  // Anti-reflective coated lens + crisp floating dot
  addBox(g, 0.024, 0.020, 0.0022, PALETTE.glass, 0, 0.0215, -0.008, 'ReflexLens');
  addBox(g, 0.0024, 0.0024, 0.0028, PALETTE.neonRed, 0, 0.0215, -0.007, 'ReticleDot');
  return g;
}

export function createHoloSight(mat: THREE.Material = PALETTE.darkSteel): THREE.Group {
  const g = new THREE.Group();
  g.name = 'OPTIC';
  // Precision QD riser deck + cantilevered CR123A battery housing with knurled cap (EOTech EXPS3 silhouette)
  addBox(g, 0.036, 0.010, 0.076, PALETTE.steelDark, 0, 0.005, 0.0, 'HoloBase');
  addBox(g, 0.030, 0.006, 0.070, PALETTE.anodizedAluminum, 0, 0.012, 0.0, 'HoloRiserStep');
  addCyl(g, 0.0092, 0.0086, 0.038, mat, 0, 0.019, -0.029, 'BatteryCompartment', true);
  addCyl(g, 0.0098, 0.0098, 0.008, PALETTE.knurledSteel, 0, 0.019, -0.049, 'BatteryCap', true);
  addBox(g, 0.0055, 0.0085, 0.024, PALETTE.knurledSteel, -0.020, 0.0065, 0.012, 'QDThrowLever');

  // Sculpted chamfered protective armored hood via ExtrudeGeometry (clean arched EOTech profile, zero sharp cube edges)
  const hoodKey = 'eotech_exps3_hood_arch';
  let hoodGeo = geoCache.get(hoodKey) as THREE.ExtrudeGeometry | undefined;
  if (!hoodGeo) {
    const outer = new THREE.Shape();
    outer.moveTo(-0.0205, 0.010);
    outer.lineTo(-0.0205, 0.036);
    outer.quadraticCurveTo(-0.0205, 0.0445, -0.0125, 0.0445);
    outer.lineTo(0.0125, 0.0445);
    outer.quadraticCurveTo(0.0205, 0.0445, 0.0205, 0.036);
    outer.lineTo(0.0205, 0.010);
    outer.lineTo(0.0152, 0.010);
    outer.lineTo(0.0152, 0.0345);
    outer.quadraticCurveTo(0.0152, 0.0392, 0.0105, 0.0392);
    outer.lineTo(-0.0105, 0.0392);
    outer.quadraticCurveTo(-0.0152, 0.0392, -0.0152, 0.0345);
    outer.lineTo(-0.0152, 0.010);
    outer.closePath();

    hoodGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.046,
      bevelEnabled: true,
      bevelThickness: 0.0018,
      bevelSize: 0.0014,
      bevelSegments: 2,
      curveSegments: 8,
    });
    hoodGeo.translate(0, 0, -0.023);
    geoCache.set(hoodKey, hoodGeo);
  }
  const hoodMesh = new THREE.Mesh(hoodGeo, mat);
  hoodMesh.name = 'HoloHoodArch';
  hoodMesh.position.set(0, 0, 0.005);
  g.add(hoodMesh);

  // Recessed steel windage & elevation adjustment screws on right hood flank
  const windScrew = new THREE.Mesh(cylGeoX(0.0032, 0.0032, 0.004, 10), PALETTE.knurledSteel);
  windScrew.position.set(0.021, 0.023, 0.008);
  const elevScrew = new THREE.Mesh(cylGeoX(0.0032, 0.0032, 0.004, 10), PALETTE.knurledSteel);
  elevScrew.position.set(0.021, 0.033, 0.008);
  g.add(windScrew, elevScrew);

  // Recessed coated holographic optical window + crisp reticle dot
  addBox(g, 0.029, 0.023, 0.0022, PALETTE.glass, 0, 0.026, -0.003, 'HoloWindow');
  addBox(g, 0.0028, 0.0028, 0.003, PALETTE.neonCyan, 0, 0.026, -0.002, 'HoloRingDot');
  return g;
}

export function createIronSights(mat: THREE.Material = PALETTE.darkSteel): THREE.Group {
  const g = new THREE.Group();
  g.name = 'OPTIC';
  // Rear flip-up aperture base, protective ears, circular peep ring, and windage knob
  addBox(g, 0.028, 0.010, 0.026, mat, 0, 0.005, 0.08, 'RearBase');
  addBox(g, 0.0045, 0.019, 0.016, mat, -0.0105, 0.015, 0.08, 'RearEarL');
  addBox(g, 0.0045, 0.019, 0.016, mat, 0.0105, 0.015, 0.08, 'RearEarR');
  const peepAperture = new THREE.Mesh(torusGeo(0.0052, 0.0014, 10, 20), PALETTE.steelDark);
  peepAperture.name = 'RearPeepAperture';
  peepAperture.position.set(0, 0.0175, 0.08);
  g.add(peepAperture);
  const windKnob = new THREE.Mesh(cylGeoX(0.0034, 0.0034, 0.006, 10), PALETTE.knurledSteel);
  windKnob.name = 'RearWindageKnob';
  windKnob.position.set(0.016, 0.008, 0.08);
  g.add(windKnob);
  // Front protected tritium sight tower
  addBox(g, 0.022, 0.012, 0.022, mat, 0, 0.006, -0.14, 'FrontSightBase');
  addBox(g, 0.0038, 0.017, 0.014, mat, -0.0085, 0.0155, -0.14, 'FrontWingL');
  addBox(g, 0.0038, 0.017, 0.014, mat, 0.0085, 0.0155, -0.14, 'FrontWingR');
  addBox(g, 0.0034, 0.013, 0.005, PALETTE.neonGreen, 0, 0.0165, -0.14, 'TritiumFrontPost');
  return g;
}

/**
 * Precision CNC-turned variable-power telescopic rifle scope (LatheGeometry main tube +
 * flared sunshade objective bell + ocular fast-focus ring + dual cantilever rings + knurled turrets + AR lenses).
 */
export function createScopeSight(mat: THREE.Material = PALETTE.darkSteel): THREE.Group {
  const g = new THREE.Group();
  g.name = 'OPTIC';

  // Cantilever rail mount base + dual machined scope rings with steel clamping hardware
  addBox(g, 0.026, 0.009, 0.145, PALETTE.steelDark, 0, 0.0045, -0.005, 'ScopeRailBridge');
  for (const [rz, rName] of [
    [-0.06, 'ScopeRingFront'],
    [0.05, 'ScopeRingRear'],
  ] as const) {
    addBox(g, 0.032, 0.024, 0.020, PALETTE.steel, 0, 0.016, rz, rName);
    const ringCollar = new THREE.Mesh(cylGeo(0.0195, 0.0195, 0.022, 22), PALETTE.steelDark);
    ringCollar.name = `${rName}Collar`;
    ringCollar.position.set(0, 0.030, rz);
    g.add(ringCollar);
    // Clamping cross-bolt
    const bolt = new THREE.Mesh(cylGeoX(0.0038, 0.0038, 0.036, 10), PALETTE.brushed);
    bolt.position.set(0, 0.008, rz);
    g.add(bolt);
  }

  // Turned 1-piece scope housing via LatheGeometry (ocular -> power ring -> 30mm tube -> saddle -> flared objective)
  const scopeProfile: Array<[number, number]> = [
    [0.0195, 0.132], // Ocular rear rim
    [0.0212, 0.128], // Rubber eyecup lip
    [0.0212, 0.095], // Ocular housing
    [0.0195, 0.088],
    [0.0182, 0.084], // Magnification throw ring
    [0.0182, 0.066],
    [0.0158, 0.062], // Main 30mm tube rear
    [0.0158, 0.012],
    [0.0185, 0.008], // Turret saddle reinforcement
    [0.0185, -0.028],
    [0.0158, -0.032], // Main 30mm tube front
    [0.0158, -0.082],
    [0.0245, -0.118], // Flared objective bell
    [0.0248, -0.168], // Integrated sunshade
    [0.0215, -0.168], // Inner baffle recess
  ];
  const scopeMesh = new THREE.Mesh(latheGeoZ('precision_scope_tube', scopeProfile, 24), mat);
  scopeMesh.name = 'ScopeTube';
  scopeMesh.position.set(0, 0.030, 0);
  g.add(scopeMesh);

  // Knurled magnification throw ring + elevation, windage, and parallax turrets
  addCyl(g, 0.0192, 0.0192, 0.016, PALETTE.knurledSteel, 0, 0.030, 0.075, 'MagThrowRing', true);
  addBox(g, 0.005, 0.010, 0.006, PALETTE.steelDark, -0.018, 0.038, 0.075, 'ThrowLever');
  addCyl(g, 0.0088, 0.0094, 0.018, PALETTE.knurledSteel, 0, 0.052, -0.01, 'ElevationTurret', false);
  const windage = new THREE.Mesh(cylGeoX(0.0082, 0.0088, 0.016, 16), PALETTE.knurledSteel);
  windage.name = 'WindageTurret';
  windage.position.set(0.022, 0.030, -0.01);
  g.add(windage);
  const parallax = new THREE.Mesh(cylGeoX(0.0076, 0.0082, 0.014, 16), PALETTE.knurledSteel);
  parallax.name = 'ParallaxTurret';
  parallax.position.set(-0.021, 0.030, -0.01);
  g.add(parallax);

  // Multi-coated optical objective & ocular lenses
  addCyl(g, 0.021, 0.021, 0.004, PALETTE.glass, 0, 0.030, -0.164, 'ObjectiveLens', true);
  addCyl(g, 0.0175, 0.0175, 0.004, PALETTE.glass, 0, 0.030, 0.130, 'OcularLens', true);
  return g;
}

/**
 * CNC-turned quick-detach suppressor with knurled locking collar, stepped heat-dissipation flutes, and recessed bore cap.
 */
export function createSuppressor(
  radius = 0.02,
  length = 0.18,
  mat: THREE.Material = PALETTE.darkSteel
): THREE.Group {
  const g = new THREE.Group();
  const half = length * 0.5;
  const profile: Array<[number, number]> = [
    [radius * 0.72, half],
    [radius * 1.08, half - 0.004],
    [radius * 1.08, half - 0.024],
    [radius * 0.96, half - 0.028],
    [radius * 1.0, half - 0.034],
    [radius * 1.0, -half + 0.014],
    [radius * 0.92, -half + 0.006],
    [radius * 0.88, -half],
    [radius * 0.35, -half],
  ];
  const body = new THREE.Mesh(
    latheGeoZ(`suppressor_${radius.toFixed(3)}_${length.toFixed(3)}`, profile, 22),
    mat
  );
  body.name = 'SuppressorBody';
  g.add(body);
  addCyl(g, radius * 1.1, radius * 1.1, 0.022, PALETTE.knurledSteel, 0, 0, half - 0.014, 'MountCollar', true);
  addCyl(g, radius * 1.03, radius * 1.03, 0.006, PALETTE.steel, 0, 0, -half + 0.022, 'HeatRingF', true);
  addCyl(g, radius * 1.03, radius * 1.03, 0.006, PALETTE.steel, 0, 0, half * 0.12, 'HeatRingM', true);
  return g;
}

/**
 * Machined dual-chamber tactical muzzle brake with hex wrench flats, angled side baffle ports, and dark recessed bore.
 */
export function createMuzzleBrake(mat: THREE.Material = PALETTE.darkSteel): THREE.Group {
  const g = new THREE.Group();
  const profile: Array<[number, number]> = [
    [0.0125, 0.030],
    [0.0152, 0.026], // Rear crush washer + wrench shoulder
    [0.0152, 0.016],
    [0.0138, 0.013],
    [0.0155, 0.006], // First baffle wall
    [0.0122, 0.002],
    [0.0122, -0.008],
    [0.0155, -0.012], // Second baffle wall
    [0.0122, -0.016],
    [0.0122, -0.024],
    [0.0148, -0.028], // Front crown
    [0.0065, -0.028], // Bore recess
  ];
  const mesh = new THREE.Mesh(latheGeoZ('muzzle_brake_dual', profile, 18), mat);
  mesh.name = 'BrakeBody';
  g.add(mesh);
  // Recessed darkened lateral gas ports
  addBox(g, 0.028, 0.009, 0.010, PALETTE.rubber, 0, 0, -0.003, 'BrakeBaffle1');
  addBox(g, 0.028, 0.009, 0.010, PALETTE.rubber, 0, 0, -0.020, 'BrakeBaffle2');
  return g;
}

export function createForegrip(mat: THREE.Material = PALETTE.polymer): THREE.Group {
  const g = new THREE.Group();
  g.name = 'FRONT_FOREGRIP';
  addBox(g, 0.030, 0.015, 0.044, PALETTE.steelDark, 0, -0.006, 0, 'GripClamp');
  const clampBolt = new THREE.Mesh(cylGeoX(0.0036, 0.0036, 0.034, 10), PALETTE.knurledSteel);
  clampBolt.position.set(0, -0.007, 0);
  g.add(clampBolt);
  const rod = addCyl(g, 0.0145, 0.0125, 0.088, mat, 0, -0.052, 0, 'VerticalGrip', false);
  rod.rotation.x = 0.08;
  for (let i = 0; i < 3; i++) {
    const rib = addCyl(g, 0.0152, 0.0152, 0.008, PALETTE.rubber, 0, -0.032 - i * 0.022, 0.001, `GripRib_${i}`, false);
    rib.rotation.x = 0.08;
  }
  return g;
}

export function createAngledGrip(mat: THREE.Material = PALETTE.polymer): THREE.Group {
  const g = new THREE.Group();
  const profile: Array<[number, number]> = [
    [-0.052, 0.0],
    [0.052, 0.0],
    [0.048, -0.016],
    [0.014, -0.036],
    [-0.018, -0.036],
    [-0.048, -0.014],
  ];
  const geo = extrudeSideProfileX('angled_foregrip', profile, 0.030, 0.003, 0.003);
  const body = new THREE.Mesh(geo, mat);
  body.name = 'AngledBase';
  g.add(body);
  addBox(g, 0.032, 0.012, 0.042, PALETTE.rubber, 0, -0.024, 0.0, 'AngledGripPad');
  return g;
}

/**
 * Extruded curved rifle/SMG magazine with structural horizontal polymer ribs,
 * subtle brass cartridge witness window, and matte tactical floorplate (no arbitrary gold baseplate).
 */
export function createCurvedMag(
  width = 0.028,
  height = 0.16,
  depth = 0.062,
  curveRad = 0.18,
  mat: THREE.Material = PALETTE.polymer
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'MAGAZINE';
  const shiftZ = -Math.sin(curveRad) * height * 0.28;
  const hd = depth * 0.5;
  const magProfile: Array<[number, number]> = [
    [-hd, 0],
    [hd, 0],
    [hd + shiftZ * 0.35, -height * 0.45],
    [hd + shiftZ, -height * 0.96],
    [-hd + shiftZ, -height * 0.94],
    [-hd + shiftZ * 0.35, -height * 0.45],
  ];
  const magGeo = extrudeSideProfileX(
    `curved_mag_${width.toFixed(3)}_${height.toFixed(3)}_${depth.toFixed(3)}_${curveRad.toFixed(2)}`,
    magProfile,
    width,
    0.0024,
    0.0024
  );
  const magBody = new THREE.Mesh(magGeo, mat);
  magBody.name = 'MagBody';
  g.add(magBody);

  // Molded horizontal waffle/PMAG grip ribs matching magazine material (no harsh black stripes on Bakelite)
  const ribMat = mat === PALETTE.polymer || mat === PALETTE.polymerSlate ? PALETTE.rubber : mat;
  for (let i = 0; i < 3; i++) {
    const t = 0.28 + i * 0.22;
    const rib = addBox(
      g,
      width + 0.0028,
      0.006,
      depth * 0.86,
      ribMat,
      0,
      -height * t,
      shiftZ * t,
      `MagRib_${i}`
    );
    rib.rotation.x = curveRad * (0.4 + t * 0.6);
  }

  // Subtle brass ammunition witness strip on modern windowed polymer PMAGs
  if (mat === PALETTE.polymer || mat === PALETTE.polymerSlate || mat === PALETTE.fdeTan) {
    const witness = addBox(
      g,
      width + 0.0018,
      height * 0.36,
      0.011,
      PALETTE.brass,
      0,
      -height * 0.52,
      shiftZ * 0.52 + depth * 0.08,
      'MagWitnessStrip'
    );
    witness.rotation.x = curveRad * 0.65;
  }

  // Matte overmolded tactical ranger floorplate (realistic dark rubber/polymer, NOT bright gold)
  const plate = addBox(
    g,
    width + 0.005,
    0.014,
    depth + 0.008,
    PALETTE.rubber,
    0,
    -height * 0.97,
    shiftZ * 1.02,
    'MagBaseplate'
  );
  plate.rotation.x = curveRad;
  return g;
}

export function createDrumMag(
  radius = 0.075,
  length = 0.06,
  mat: THREE.Material = PALETTE.darkSteel
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'MAGAZINE';
  addBox(g, 0.032, 0.048, 0.056, mat, 0, -0.022, 0, 'DrumFeedNeck');
  addCyl(g, radius, radius, length, mat, 0, -radius - 0.02, 0, 'DrumBody', true);
  addCyl(g, radius * 0.86, radius * 0.86, length + 0.004, PALETTE.polymer, 0, -radius - 0.02, 0, 'DrumFacePlate', true);
  addCyl(g, radius * 0.34, radius * 0.34, length + 0.009, PALETTE.knurledSteel, 0, -radius - 0.02, 0, 'DrumWinderKey', true);
  // Radial drum reinforcement ribs
  for (let i = 0; i < 4; i++) {
    const rib = addBox(g, radius * 1.75, 0.008, length + 0.006, PALETTE.steelDark, 0, -radius - 0.02, 0, `DrumRib_${i}`);
    rib.rotation.z = (i * Math.PI) / 4;
  }
  return g;
}

export function createTacticalLaser(
  mat: THREE.Material = PALETTE.polymer,
  beamMat: THREE.Material = PALETTE.neonGreen
): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.032, 0.020, 0.074, mat, 0, 0, 0, 'LaserBox');
  addCyl(g, 0.0055, 0.0055, 0.014, PALETTE.knurledSteel, -0.008, 0.001, -0.040, 'IlluminatorBezel', true);
  addCyl(g, 0.0045, 0.0045, 0.012, beamMat, 0.008, 0.001, -0.039, 'LaserEmitter', true);
  addCyl(g, 0.007, 0.007, 0.006, PALETTE.knurledSteel, 0, 0.012, 0.012, 'LaserModeDial', false);
  return g;
}

export function createHandRig(
  rightPos: THREE.Vector3,
  leftPos: THREE.Vector3
): { right: THREE.Group; left: THREE.Group } {
  const right = buildTriggerHand(rightPos.z, rightPos.y);
  right.position.x = rightPos.x;
  const left = buildSupportHand(leftPos.z, leftPos.y, 0x22d3ee);
  left.position.x = leftPos.x;
  return { right, left };
}

export function createMuzzleOrigin(x: number, y: number, z: number): THREE.Group {
  return makeMuzzleFlash(0x22d3ee, 0.058, z, y);
}

/**
 * Adds authentic flush-mounted firearm mechanical detailing to a receiver:
 * horizontal captive takedown pins, recessed ejection port + dust cover, angled brass deflector,
 * teardrop forward assist, fire selector switch, bolt catch paddle, and magazine release button.
 */
export function addReceiverDetails(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  width: number,
  length: number
): void {
  const halfW = width * 0.5;
  // Horizontal X-aligned captive steel front & rear takedown pins
  const pinF = new THREE.Mesh(cylGeoX(0.0036, 0.0036, width + 0.005, 12), PALETTE.steelDark);
  pinF.name = 'TakedownPinF';
  pinF.position.set(x, y - 0.016, z - length * 0.28);
  const pinR = new THREE.Mesh(cylGeoX(0.0036, 0.0036, width + 0.005, 12), PALETTE.steelDark);
  pinR.name = 'TakedownPinR';
  pinR.position.set(x, y - 0.016, z + length * 0.30);
  parent.add(pinF, pinR);

  // Right-side recessed ejection port + hinged dust cover + angled brass deflector + forward assist
  addBox(parent, 0.005, 0.018, Math.min(0.068, length * 0.28), PALETTE.rubber, x + halfW + 0.001, y + 0.008, z - length * 0.02, 'EjectionPortRecess');
  addBox(parent, 0.004, 0.006, Math.min(0.072, length * 0.30), PALETTE.steelDark, x + halfW + 0.003, y - 0.003, z - length * 0.02, 'DustCover');
  addBox(parent, 0.010, 0.016, 0.016, PALETTE.receiver, x + halfW + 0.004, y + 0.008, z + length * 0.14, 'BrassDeflector');
  const fa = addCyl(parent, 0.0055, 0.0065, 0.024, PALETTE.knurledSteel, x + halfW + 0.004, y + 0.003, z + length * 0.24, 'ForwardAssist', true);
  fa.rotation.y = 0.28;

  // Ambidextrous fire selector switch + left-side bolt catch paddle + right-side magazine release
  const selL = addBox(parent, 0.005, 0.007, 0.020, PALETTE.knurledSteel, x - halfW - 0.002, y - 0.014, z + length * 0.24, 'FireSelectorL');
  selL.rotation.x = -0.35;
  addBox(parent, 0.005, 0.018, 0.012, PALETTE.steelDark, x - halfW - 0.002, y - 0.004, z - length * 0.06, 'BoltCatchPaddle');
  addBox(parent, 0.005, 0.011, 0.016, PALETTE.knurledSteel, x + halfW + 0.002, y - 0.014, z - length * 0.10, 'MagReleaseBtn');

  // Subtle machined upper/lower receiver seam line
  addBox(parent, width + 0.002, 0.003, length * 0.78, PALETTE.steelDark, x, y - 0.005, z, 'ReceiverSeamLine');
}

export function addGripTexture(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number
): void {
  for (let i = 0; i < 4; i++) {
    addBox(
      parent,
      w + 0.0022,
      h * 0.13,
      d * 0.80,
      PALETTE.rubber,
      x,
      y - h * 0.30 + i * (h * 0.20),
      z,
      `GripPanel_${i}`
    );
  }
}

/**
 * Cached TubeGeometry along a 3D CatmullRomCurve3 for curved trigger guards, crossbow limbs,
 * lever loops, carry handles, and hydraulic hoses.
 */
export function tubeCurveGeo(
  cacheKey: string,
  points: Array<[number, number, number]>,
  radius: number,
  tubularSegments = 16,
  radialSegments = 8
): THREE.TubeGeometry {
  const key = `tc:${cacheKey}:${radius.toFixed(4)}:${tubularSegments}:${radialSegments}`;
  let g = geoCache.get(key) as THREE.TubeGeometry | undefined;
  if (!g) {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    g = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
    g.computeVertexNormals();
    geoCache.set(key, g);
  }
  return g;
}

/**
 * Authentic curved trigger guard + curved match trigger shoe (named `TRIGGER_SHOE`)
 * with zero blocky rectangular box loops.
 */
export function createTriggerAssembly(
  matGuard: THREE.Material = PALETTE.steelDark,
  matTrigger: THREE.Material = PALETTE.brushed,
  scaleZ = 1.0,
  scaleY = 1.0
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'TRIGGER_ASSEMBLY';
  const guardGeo = tubeCurveGeo(
    `trig_guard_${scaleZ.toFixed(2)}_${scaleY.toFixed(2)}`,
    [
      [0, 0.008 * scaleY, -0.028 * scaleZ],
      [0, -0.015 * scaleY, -0.022 * scaleZ],
      [0, -0.021 * scaleY, 0.002 * scaleZ],
      [0, -0.017 * scaleY, 0.026 * scaleZ],
      [0, 0.004 * scaleY, 0.032 * scaleZ],
    ],
    0.0042,
    14,
    8
  );
  const guard = new THREE.Mesh(guardGeo, matGuard);
  guard.name = 'TRIGGER_GUARD';
  g.add(guard);

  // Curved crescent match trigger blade (named TRIGGER_SHOE for audit & animation hooks)
  const trigProfile: Array<[number, number]> = [
    [-0.002, 0.006 * scaleY],
    [0.005, 0.006 * scaleY],
    [0.009, -0.005 * scaleY],
    [0.003, -0.014 * scaleY],
    [-0.001, -0.012 * scaleY],
    [0.003, -0.004 * scaleY],
  ];
  const trigGeo = extrudeSideProfileX(
    `trigger_shoe_${scaleY.toFixed(2)}`,
    trigProfile,
    0.0055,
    0.0008,
    0.0008
  );
  const trigger = new THREE.Mesh(trigGeo, matTrigger);
  trigger.name = 'TRIGGER_SHOE';
  trigger.position.set(0, 0, 0.004 * scaleZ);
  g.add(trigger);
  return g;
}

/**
 * Sculpted CNC-milled pistol slide with beveled upper facets, recessed ejection port,
 * front & rear angled cocking serrations, chamber barrel hood, and crown barrel.
 */
export function createPistolSlide(
  length = 0.21,
  width = 0.032,
  height = 0.034,
  matSlide: THREE.Material = PALETTE.teniferSlide,
  matBarrel: THREE.Material = PALETTE.steelDark,
  opts?: {
    frontSerrations?: boolean;
    portedTop?: boolean;
    rearSerrations?: number;
    threadedTip?: boolean;
  }
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PISTOL_SLIDE';
  const hl = length * 0.5;
  const hh = height * 0.5;
  // Side-profile beveled slide silhouette (subtle nose taper + rear bevel)
  const slideProfile: Array<[number, number]> = [
    [-hl, -hh],
    [hl, -hh],
    [hl, hh * 0.82],
    [hl - 0.008, hh],
    [-hl + 0.010, hh],
    [-hl, hh * 0.65],
  ];
  const slideGeo = extrudeSideProfileX(
    `pslide_${length.toFixed(3)}_${width.toFixed(3)}_${height.toFixed(3)}`,
    slideProfile,
    width,
    0.0028,
    0.0028
  );
  const slideBody = new THREE.Mesh(slideGeo, matSlide);
  slideBody.name = 'SLIDE_BODY';
  g.add(slideBody);

  // Recessed top-right ejection port + exposed machined steel barrel hood
  addBox(g, width * 0.58, height * 0.42, length * 0.22, PALETTE.brushed, width * 0.24, hh * 0.44, -length * 0.04, 'BARREL_CHAMBER_HOOD');
  addBox(g, 0.003, height * 0.22, length * 0.20, PALETTE.steelDark, width * 0.50, hh * 0.36, -length * 0.04, 'EXTRACTOR_CLAW');

  // Rear cocking serrations (machined vertical grooves on both flanks)
  const rearCount = opts?.rearSerrations ?? 6;
  for (let i = 0; i < rearCount; i++) {
    const zPos = hl - 0.018 - i * 0.0085;
    addBox(g, width + 0.002, height * 0.66, 0.0032, PALETTE.rubber, 0, 0, zPos, `REAR_SERRATION_${i}`);
  }
  if (opts?.frontSerrations) {
    for (let i = 0; i < 4; i++) {
      const zPos = -hl + 0.020 + i * 0.0085;
      addBox(g, width + 0.002, height * 0.58, 0.0030, PALETTE.rubber, 0, 0, zPos, `FRONT_SERRATION_${i}`);
    }
  }
  if (opts?.portedTop) {
    addBox(g, width * 0.52, 0.004, 0.028, PALETTE.rubber, 0, hh + 0.001, -hl + 0.036, 'COMPENSATOR_PORT');
  }

  // Machined barrel crown + recoil spring guide rod protruding under muzzle
  const barrelLen = opts?.threadedTip ? length * 0.96 : length * 0.88;
  addCyl(g, 0.0072, 0.0072, barrelLen, matBarrel, 0, 0.002, opts?.threadedTip ? -0.012 : -0.004, 'BARREL', true);
  if (opts?.threadedTip) {
    addCyl(g, 0.0084, 0.0084, 0.014, PALETTE.knurledSteel, 0, 0.002, -hl - 0.008, 'THREAD_PROTECTOR', true);
  }
  addCyl(g, 0.0042, 0.0042, length * 0.52, PALETTE.steel, 0, -hh * 0.58, -hl * 0.42, 'RECOIL_GUIDE_ROD', true);
  return g;
}

/**
 * Sculpted ergonomic pistol frame with beavertail tang, contoured stippled grip,
 * under-barrel Picatinny dust cover, curved trigger guard + TRIGGER_SHOE, and slide stop/mag release.
 */
export function createPistolFrame(
  length = 0.195,
  gripHeight = 0.118,
  matFrame: THREE.Material = PALETTE.polymer,
  matControls: THREE.Material = PALETTE.steelDark
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PISTOL_FRAME';
  const hl = length * 0.5;
  // Dust cover & rail frame spine
  addBox(g, 0.031, 0.019, length, matFrame, 0, 0, 0, 'FRAME_DUST_COVER');
  // Under-barrel tactical rail slots
  for (let i = 0; i < 3; i++) {
    addBox(g, 0.024, 0.005, 0.008, matControls, 0, -0.011, -hl + 0.018 + i * 0.014, `FRAME_RAIL_${i}`);
  }
  // Contoured ergonomic grip with beavertail & finger swell
  const gh = gripHeight;
  const gripProfile: Array<[number, number]> = [
    [hl - 0.068, 0.006],
    [hl + 0.012, 0.006],
    [hl + 0.026, -0.008], // Beavertail tang
    [hl + 0.010, -0.028],
    [hl + 0.034, -gh],
    [hl - 0.024, -gh - 0.004],
    [hl - 0.044, -gh * 0.55],
    [hl - 0.056, -0.024], // Trigger guard undercut
  ];
  const gripGeo = extrudeSideProfileX(
    `pframe_grip_${length.toFixed(3)}_${gripHeight.toFixed(3)}`,
    gripProfile,
    0.031,
    0.0028,
    0.0028
  );
  const gripMesh = new THREE.Mesh(gripGeo, matFrame);
  gripMesh.name = 'PISTOL_GRIP_FRAME';
  g.add(gripMesh);

  // Side stippled grip panels + controls (slide stop, takedown latch, mag release)
  addBox(g, 0.033, gh * 0.56, 0.038, PALETTE.rubber, 0, -gh * 0.52, hl - 0.012, 'GRIP_SIDE_PANELS');
  addBox(g, 0.004, 0.008, 0.030, matControls, -0.017, 0.004, hl - 0.072, 'SLIDE_STOP_LEVER');
  addBox(g, 0.005, 0.009, 0.012, PALETTE.knurledSteel, -0.016, -0.018, hl - 0.052, 'MAG_RELEASE_BTN');
  const pin = new THREE.Mesh(cylGeoX(0.0026, 0.0026, 0.034, 10), matControls);
  pin.position.set(0, -0.002, hl - 0.062);
  g.add(pin);

  // Curved trigger guard & named TRIGGER_SHOE
  const trig = createTriggerAssembly(matFrame, PALETTE.steel, 0.92, 0.95);
  trig.position.set(0, -0.014, hl - 0.090);
  g.add(trig);
  return g;
}

/**
 * CNC-turned fluted 6-shot revolver cylinder with ratchet star, crane, and recessed charge holes.
 */
export function createRevolverCylinder(
  radius = 0.022,
  length = 0.052,
  mat: THREE.Material = PALETTE.bluedSteel
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'REVOLVER_CYLINDER';
  const hl = length * 0.5;
  const cylProfile: Array<[number, number]> = [
    [radius * 0.72, hl],
    [radius * 0.96, hl - 0.003],
    [radius, hl - 0.006],
    [radius, -hl + 0.006],
    [radius * 0.94, -hl + 0.002],
    [radius * 0.72, -hl],
  ];
  const body = new THREE.Mesh(
    latheGeoZ(`rev_cyl_${radius.toFixed(3)}_${length.toFixed(3)}`, cylProfile, 24),
    mat
  );
  body.name = 'CYLINDER_DRUM';
  g.add(body);
  // 6 machined flutes + brass cartridge rims seated at rear face
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const fx = Math.cos(a) * radius * 0.94;
    const fy = Math.sin(a) * radius * 0.94;
    addCyl(g, radius * 0.16, radius * 0.16, length * 0.62, PALETTE.steelDark, fx, fy, 0.002, `CYL_FLUTE_${i}`, true);
    const cx = Math.cos(a + Math.PI / 6) * radius * 0.58;
    const cy = Math.sin(a + Math.PI / 6) * radius * 0.58;
    addCyl(g, radius * 0.22, radius * 0.22, 0.004, PALETTE.brass, cx, cy, hl + 0.001, `CARTRIDGE_RIM_${i}`, true);
  }
  addCyl(g, radius * 0.24, radius * 0.24, length + 0.012, PALETTE.brushed, 0, 0, 0, 'CYLINDER_ARBOR', true);
  return g;
}

/**
 * Contoured classic wooden rifle/shotgun buttstock (ExtrudeGeometry with comb, pistol-grip wrist,
 * sling swivel stud, and curved steel/rubber buttplate).
 */
export function createClassicWoodStock(
  length = 0.28,
  matWood: THREE.Material = PALETTE.walnutOiled,
  matButtplate: THREE.Material = PALETTE.steelDark,
  dropY = -0.055
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'STOCK_ASSEMBLY';
  const L = length;
  const profile: Array<[number, number]> = [
    [0.0, 0.014],
    [L * 0.22, 0.002], // Narrow wrist grip
    [L * 0.44, 0.014], // Comb nose
    [L * 0.98, 0.006], // Comb heel
    [L, dropY - 0.056], // Toe
    [L * 0.54, dropY - 0.022],
    [L * 0.20, -0.036], // Wrist belly
    [0.0, -0.024],
  ];
  const stockGeo = extrudeSideProfileX(
    `wood_stock_${L.toFixed(3)}_${dropY.toFixed(3)}`,
    profile,
    0.044,
    0.0042,
    0.0042
  );
  const stockMesh = new THREE.Mesh(stockGeo, matWood);
  stockMesh.name = 'WOOD_BUTTSTOCK';
  g.add(stockMesh);
  // Contoured buttplate + lower steel sling stud
  addBox(g, 0.044, 0.114, 0.016, matButtplate, 0, dropY * 0.52 - 0.024, L + 0.006, 'BUTTPLATE');
  addCyl(g, 0.004, 0.004, 0.012, PALETTE.steelDark, 0, dropY - 0.038, L * 0.78, 'SLING_SWIVEL_STUD', false);
  return g;
}

/**
 * Sculpted recurve/compound crossbow prod assembly: swept composite bow limbs, machined cams,
 * taut steel-cable bowstring, front foot stirrup, and loaded carbon bolt with 3-blade broadhead.
 */
export function createCrossbowProd(
  halfSpan = 0.27,
  matLimb: THREE.Material = PALETTE.carbon,
  matCam: THREE.Material = PALETTE.anodizedAluminum
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'CROSSBOW_PROD';
  // CNC central riser yoke
  addBox(g, 0.092, 0.032, 0.052, PALETTE.receiver, 0, 0, 0, 'PROD_RISER_BLOCK');
  for (const sx of [-1, 1]) {
    const limbGeo = tubeCurveGeo(
      `xbow_limb_${sx > 0 ? 'R' : 'L'}_${halfSpan.toFixed(2)}`,
      [
        [sx * 0.038, 0.0, 0.0],
        [sx * halfSpan * 0.48, 0.004, 0.024],
        [sx * halfSpan * 0.82, 0.006, 0.088],
        [sx * halfSpan, 0.004, 0.168],
      ],
      0.0085,
      16,
      8
    );
    const limb = new THREE.Mesh(limbGeo, matLimb);
    limb.name = `PROD_LIMB_${sx > 0 ? 'R' : 'L'}`;
    g.add(limb);

    // Secondary split-limb twin bar
    const limbLower = new THREE.Mesh(limbGeo, matLimb);
    limbLower.position.y = -0.015;
    limbLower.scale.set(1, 0.78, 1);
    g.add(limbLower);

    // Machined eccentric cam pulley at limb tip
    addCyl(g, 0.022, 0.022, 0.014, matCam, sx * halfSpan, -0.004, 0.172, `LIMB_CAM_${sx > 0 ? 'R' : 'L'}`, false);
    addCyl(g, 0.005, 0.005, 0.022, PALETTE.brushed, sx * halfSpan, -0.004, 0.172, `CAM_AXLE_${sx > 0 ? 'R' : 'L'}`, false);

    // Drawn Dacron bowstring anchored back to string latch
    const stringGeo = tubeCurveGeo(
      `xbow_str_${sx > 0 ? 'R' : 'L'}_${halfSpan.toFixed(2)}`,
      [
        [sx * halfSpan, -0.003, 0.172],
        [sx * halfSpan * 0.45, 0.003, 0.255],
        [0, 0.006, 0.335],
      ],
      0.0018,
      8,
      6
    );
    g.add(new THREE.Mesh(stringGeo, PALETTE.brushed));
  }

  // Forward steel foot-cocking stirrup
  const stirrupGeo = tubeCurveGeo(
    'xbow_stirrup',
    [
      [-0.036, -0.004, -0.018],
      [-0.056, -0.008, -0.082],
      [0, -0.010, -0.105],
      [0.056, -0.008, -0.082],
      [0.036, -0.004, -0.018],
    ],
    0.0045,
    14,
    8
  );
  const stirrup = new THREE.Mesh(stirrupGeo, PALETTE.steelDark);
  stirrup.name = 'FOOT_STIRRUP';
  g.add(stirrup);

  // Loaded carbon-fiber bolt seated on rail + 3-blade steel broadhead + matte vanes
  addCyl(g, 0.0038, 0.0038, 0.42, PALETTE.carbon, 0, 0.012, 0.145, 'LOADED_BOLT_SHAFT', true);
  const tip = new THREE.Mesh(cylGeo(0.0006, 0.0085, 0.038, 6), PALETTE.brushed);
  tip.name = 'BROADHEAD_TIP';
  tip.position.set(0, 0.012, -0.072);
  g.add(tip);
  addBox(g, 0.018, 0.0018, 0.036, PALETTE.shellHull, 0, 0.012, 0.31, 'BOLT_FLETCHING_H');
  addBox(g, 0.0018, 0.014, 0.036, PALETTE.shellHull, 0, 0.017, 0.31, 'BOLT_FLETCHING_V');
  return g;
}

/**
 * Attaches canonical named weapon sockets (`WeaponRoot`, `RightHandGrip`, `LeftHandGrip`,
 * `StockContact`, `MuzzleSocket`, `MagazineSocket`, `OpticSocket`) to every weapon rig
 * so 1P arms, 3P operators, Armory HOLD ON OPERATOR, and attachment systems share one exact contract.
 */
export function attachCanonicalWeaponSockets(
  rootGroup: THREE.Group,
  weaponId?: string,
  muzzleFlash?: THREE.Object3D,
  magazineMesh?: THREE.Object3D
): void {
  const cleanId = (weaponId || rootGroup.name.replace(/^weapon_/, '') || 'assault_rifle') as WeaponId;
  const anchorCfg = resolveWeaponGripAnchors(cleanId, rootGroup);

  const ensureSocket = (name: string, pos: THREE.Vector3, rot?: THREE.Euler): THREE.Object3D => {
    let sock = rootGroup.getObjectByName(name);
    if (!sock) {
      sock = new THREE.Object3D();
      sock.name = name;
      rootGroup.add(sock);
    }
    sock.position.copy(pos);
    if (rot) sock.rotation.copy(rot);
    return sock;
  };

  ensureSocket('WeaponRoot', new THREE.Vector3(0, 0, 0));
  ensureSocket('RightHandGrip', anchorCfg.primaryGripPos, anchorCfg.primaryGripRot);
  ensureSocket('LeftHandGrip', anchorCfg.supportGripPos, anchorCfg.supportGripRot);
  ensureSocket('StockContact', anchorCfg.shoulderStockPos);
  ensureSocket('MuzzleSocket', muzzleFlash ? muzzleFlash.position : anchorCfg.muzzlePos);
  ensureSocket('MagazineSocket', magazineMesh ? magazineMesh.position : anchorCfg.magazineAnchorPos);
  ensureSocket('OpticSocket', anchorCfg.sightPos);

  // TriggerSocket aligned to TRIGGER_SHOE local position for Phase 2 index-finger calibration
  const triggerShoe = rootGroup.getObjectByName('TRIGGER_SHOE');
  const triggerPos = new THREE.Vector3(
    0,
    anchorCfg.primaryGripPos.y + 0.036,
    anchorCfg.primaryGripPos.z - 0.044
  );
  if (triggerShoe) {
    rootGroup.updateMatrixWorld(true);
    triggerShoe.getWorldPosition(triggerPos);
    rootGroup.worldToLocal(triggerPos);
  }
  ensureSocket('TriggerSocket', triggerPos);

  // Ensure firearms have a pitch-black recessed muzzle bore cavity so barrels never look like solid metal rods
  const cleanLowerId = cleanId.toLowerCase();
  if (cleanLowerId !== 'crossbow' && !rootGroup.getObjectByName('MUZZLE_BORE_CAVITY')) {
    const barrelParent = rootGroup.getObjectByName('BARREL_ASSEMBLY') || rootGroup;
    const isLauncherOrHeavy =
      cleanLowerId.includes('rpg') ||
      cleanLowerId.includes('launcher') ||
      cleanLowerId.includes('gl') ||
      cleanLowerId.includes('m32') ||
      cleanLowerId.includes('at4') ||
      cleanLowerId.includes('m79');
    const boreR = isLauncherOrHeavy ? 0.019 : 0.0058;
    const borePos = muzzleFlash ? muzzleFlash.position : anchorCfg.muzzlePos;
    const boreMesh = new THREE.Mesh(cylGeo(boreR, boreR * 0.92, 0.018, 16), matMuzzleBore);
    boreMesh.name = 'MUZZLE_BORE_CAVITY';
    boreMesh.position.set(borePos.x, borePos.y, borePos.z + 0.010);
    barrelParent.add(boreMesh);
  }
}

export function finalizeRig(rootGroup: THREE.Group, weaponId: string): WeaponViewmodelRig {
  rootGroup.name = `weapon_${weaponId}`;
  const bodyGroup = rootGroup.getObjectByName('BODY') || rootGroup;
  if (!rootGroup.getObjectByName('TRIGGER_SHOE')) {
    // Position curved trigger assembly directly ahead of the weapon's trigger hand / grip
    const rightHand = rootGroup.getObjectByName('RIGHT_HAND');
    const gripZ = rightHand ? rightHand.position.z : 0.08;
    const gripY = rightHand ? rightHand.position.y : -0.08;
    // Remove legacy blocky TriggerGuard placeholder if present to avoid intersecting the curved guard
    const legacyGuard = bodyGroup.getObjectByName('TriggerGuard');
    if (legacyGuard && legacyGuard.parent) {
      legacyGuard.parent.remove(legacyGuard);
    }
    const trig = createTriggerAssembly(PALETTE.steelDark, PALETTE.brushed, 0.92, 0.92);
    trig.position.set(0, Math.max(-0.048, gripY + 0.052), gripZ - 0.044);
    bodyGroup.add(trig);
  }
  const magazineMesh =
    rootGroup.getObjectByName('MAGAZINE') ||
    addBox(rootGroup, 0.028, 0.08, 0.05, PALETTE.polymer, 0, -0.06, -0.04, 'MAGAZINE');
  const boltOrPumpMesh =
    rootGroup.getObjectByName('BOLT_OR_PUMP') ||
    addBox(rootGroup, 0.02, 0.015, 0.05, PALETTE.brushed, 0.025, 0.02, 0, 'BOLT_OR_PUMP');
  const leftHandGroup =
    (rootGroup.getObjectByName('LEFT_HAND') as THREE.Group) ||
    buildSupportHand(-0.22, -0.032, 0x22d3ee);
  if (!leftHandGroup.parent) rootGroup.add(leftHandGroup);
  let muzzleFlash = rootGroup.getObjectByName('MUZZLE_EFFECT_ORIGIN') as THREE.Group | undefined;
  if (!muzzleFlash) {
    muzzleFlash = makeMuzzleFlash(0x22d3ee, 0.058, -0.55, 0.02);
    rootGroup.add(muzzleFlash);
  }
  muzzleFlash.visible = false;

  return finishRig(rootGroup, muzzleFlash, magazineMesh, boltOrPumpMesh, leftHandGroup, weaponId);
}

export interface HandOptions {
  /** Z of the trigger-hand palm. */
  gripZ: number;
  /** Position of the support hand under the fore-end. */
  foreZ: number;
  foreY?: number;
  accentHex: number;
}

/** First-person tactical hands. Returns the support hand group (animated during reload). */
export function addHands(root: THREE.Object3D, o: HandOptions): THREE.Group {
  const right = buildArticulatedTacticalHand(
    'right',
    new THREE.Vector3(0.008, -0.072, o.gripZ),
    o.accentHex,
    'c_clamp_handguard',
    true
  );
  root.add(right);

  const left = buildArticulatedTacticalHand(
    'left',
    new THREE.Vector3(-0.008, o.foreY ?? -0.028, o.foreZ),
    o.accentHex,
    'c_clamp_handguard',
    true
  );
  root.add(left);
  return left;
}

export function buildTriggerHand(gripZ = 0.095, gripY = -0.076): THREE.Group {
  return buildArticulatedTacticalHand(
    'right',
    new THREE.Vector3(0.008, gripY, gripZ),
    0x38bdf8,
    'c_clamp_handguard',
    true
  );
}

export function buildSupportHand(foreZ = -0.26, foreY = -0.032, accentHex = 0x38bdf8): THREE.Group {
  const style = foreZ >= 0 ? 'pistol_two_hand_cup' : foreY > 0.04 ? 'chainsaw_top_bar' : 'c_clamp_handguard';
  return buildArticulatedTacticalHand(
    'left',
    new THREE.Vector3(-0.008, foreY, foreZ),
    accentHex,
    style,
    true
  );
}

/** Muzzle flash built from shared materials and cached geometries. */
export function makeMuzzleFlash(accentHex: number, scale: number, z: number, y = 0.02): THREE.Group {
  const outer = flashOuterMat(accentHex);
  const g = new THREE.Group();
  g.name = 'MUZZLE_EFFECT_ORIGIN';
  const core = new THREE.Mesh(octGeo(scale), flashCoreMat);
  const plume = new THREE.Mesh(flashConeGeo(scale * 1.15, scale * 3.2, 6), outer);
  plume.position.z = -scale * 1.4;
  g.add(core, plume);
  g.position.set(0, y, z);
  g.visible = false;
  return g;
}

export function buildMuzzleFlash(z: number, y = 0.02, accentHex = 0x38bdf8, scale = 0.058): THREE.Group {
  return makeMuzzleFlash(accentHex, scale, z, y);
}

export function finishRig(
  rootGroup: THREE.Group,
  muzzleFlash: THREE.Group,
  magazineMesh: THREE.Object3D,
  boltOrPumpMesh: THREE.Object3D,
  leftHandGroup: THREE.Group,
  weaponId?: string
): WeaponViewmodelRig {
  if (!rootGroup.getObjectByName('BODY')) {
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'BODY';
    rootGroup.add(bodyGroup);
  }
  if (!rootGroup.getObjectByName('BARREL_ASSEMBLY')) {
    const barrelGroup = new THREE.Group();
    barrelGroup.name = 'BARREL_ASSEMBLY';
    rootGroup.add(barrelGroup);
  }
  if (!rootGroup.getObjectByName('STOCK_ASSEMBLY')) {
    const stockGroup = new THREE.Group();
    stockGroup.name = 'STOCK_ASSEMBLY';
    addBox(stockGroup, 0.036, 0.022, 0.028, PALETTE.polymer, 0, -0.04, 0.085, 'RearFrameCap');
    rootGroup.add(stockGroup);
  }
  if (!rootGroup.getObjectByName('OPTIC')) {
    const opticGroup = new THREE.Group();
    opticGroup.name = 'OPTIC';
    addBox(opticGroup, 0.014, 0.008, 0.014, PALETTE.darkSteel, 0, 0.042, -0.02, 'IronRearNotch');
    rootGroup.add(opticGroup);
  }

  // Attach canonical weapon grip & attachment sockets (replaces old random gold lug padding!)
  attachCanonicalWeaponSockets(rootGroup, weaponId, muzzleFlash, magazineMesh);

  return {
    group: rootGroup,
    muzzleFlash,
    magazineMesh,
    boltOrPumpMesh,
    leftHandGroup,
    baseMagPos: magazineMesh.position.clone(),
    baseBoltPos: boltOrPumpMesh.position.clone(),
    baseLeftHandPos: leftHandGroup.position.clone(),
  };
}

export function getCachedMaterialCount(): number {
  return Object.keys(PALETTE).length + 1 + accentCache.size + glassCache.size + flashCache.size;
}

export function getCachedGeometryCount(): number {
  return geoCache.size;
}

/**
 * Estimates CPU/GPU buffer footprint of cached weapon geometries for AssetStreamingManager.
 */
export function getEstimatedWeaponCacheBytes(): number {
  let bytes = 0;
  for (const geo of geoCache.values()) {
    const pos = geo.getAttribute('position');
    const idx = geo.getIndex();
    bytes += pos ? pos.count * 32 : 2048;
    if (idx) bytes += idx.count * 4;
  }
  return bytes;
}

/**
 * Evicts oldest cached weapon geometries when the cache exceeds the device budget
 * (typically triggered on scene exit like leaving Armory/Marketplace for Gameplay).
 * Note: Only call when switching major scenes so active meshes are never disposed mid-frame.
 */
export function pruneWeaponGeometryCache(maxEntries: number): number {
  const safeCap = Math.max(24, Math.floor(maxEntries));
  if (geoCache.size <= safeCap) return 0;
  let evicted = 0;
  for (const [key, geo] of geoCache.entries()) {
    if (geoCache.size <= safeCap) break;
    // Preserve shared primitives (box/cyl/sph/torus/cone) used across many weapons
    if (
      key.startsWith('box_') ||
      key.startsWith('cyl') ||
      key.startsWith('sph_') ||
      key.startsWith('tor_')
    ) {
      continue;
    }
    try {
      geo.dispose();
    } catch {
      // Ignore disposal errors
    }
    geoCache.delete(key);
    evicted += 1;
  }
  return evicted;
}

/** Test/diagnostic helper: true if every mesh position in the subtree is finite. */
export function hasOnlyFiniteTransforms(root: THREE.Object3D): boolean {
  let ok = true;
  root.traverse((o) => {
    const p = o.position;
    const r = o.rotation;
    if (![p.x, p.y, p.z, r.x, r.y, r.z].every(Number.isFinite)) ok = false;
  });
  return ok;
}
