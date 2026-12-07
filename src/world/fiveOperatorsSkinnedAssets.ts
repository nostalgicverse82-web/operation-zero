import * as THREE from 'three';
import { getVanguardSkinnedGeometries } from './vanguardSkinnedAsset';
import type { CharacterChassisType } from './ProceduralModels';
import {
  computeSwatchTileUv,
  OPERATOR_SWATCH_TILE_RECTS,
  OperatorSurfaceStyle,
  paintOperatorNormalOnlySwatchTile,
  paintOperatorPbrSwatchTile,
} from './operatorPbrSurfaceLab';

/**
 * OPERATION ZERO — FIVE OPERATOR MASTER REMASTER
 *
 * Builds genuinely distinct, reference-accurate sculpted 57-bone SkinnedMesh rigs
 * and bespoke 1024x1024 PBR material suites (albedo, tangent-space normal, roughness,
 * metalness, and restrained emissives) for the five remaining OPERATION ZERO operators:
 *   1. `foundry_hazard`  (char_foundry_hazard — Foundry Hazard Spec)
 *   2. `cobalt_spectre`  (char_cobalt_spectre — Cobalt Spectre)
 *   3. `crimson_apex`    (char_crimson_apex   — Apex Striker Chassis)
 *   4. `cyber_ronin`     (char_cyber_ronin_99 — Cyber-Ronin 1999 [Animated])
 *   5. `bio_viper`       (char_emerald_phantom — Bio-Viper Operative [Animated])
 *
 * All five operators share the exact 53 canonical humanoid bones (`0..52`, preserving
 * ZBrush-sculpted 5-finger gloves, limbs, and boots from Soldier.glb) plus 4 articulated
 * accessory bones (`53..56`: Front/Left/Right/Back Kusazuri tassets parented to hipsBone)
 * and are lazily constructed and cached on first request for mobile memory efficiency.
 */

export type RemasteredOperatorChassis =
  | 'foundry_hazard'
  | 'cobalt_spectre'
  | 'crimson_apex'
  | 'cyber_ronin'
  | 'bio_viper';

export const REMASTERED_OPERATOR_CHASSIS_LIST: RemasteredOperatorChassis[] = [
  'foundry_hazard',
  'cobalt_spectre',
  'crimson_apex',
  'cyber_ronin',
  'bio_viper',
];

export const ACCESSORY_BONE_INDEX = {
  TASSET_FRONT: 53,
  TASSET_LEFT: 54,
  TASSET_RIGHT: 55,
  TASSET_BACK: 56,
} as const;

export const ACCESSORY_BONE_WORLD_REST = {
  tassetFrontBone: [0.0, 0.96, -0.142] as [number, number, number],
  tassetLeftBone: [-0.172, 0.96, -0.008] as [number, number, number],
  tassetRightBone: [0.172, 0.96, -0.008] as [number, number, number],
  tassetBackBone: [0.0, 0.96, 0.142] as [number, number, number],
};

// Shared 57-bone humanoid bone indices matching ProceduralModels.ts vanguardBoneNodes[0..52] + [53..56]
const BONE = {
  BODY: 0,
  HEAD: 1,
  L_THIGH: 2,
  L_SHIN: 3,
  L_FOOT: 4,
  R_THIGH: 5,
  R_SHIN: 6,
  R_FOOT: 7,
  L_ARM: 8,
  L_FOREARM: 9,
  L_WRIST: 10,
  R_ARM: 26,
  R_FOREARM: 27,
  R_WRIST: 28,
  HIPS: 44,
  SPINE: 45,
  SPINE1: 46,
  SPINE2: 47,
  NECK: 48,
  L_CLAV: 49,
  R_CLAV: 50,
  L_TOE: 51,
  R_TOE: 52,
  TASSET_FRONT: 53,
  TASSET_LEFT: 54,
  TASSET_RIGHT: 55,
  TASSET_BACK: 56,
} as const;

// 8 collision-free PBR material swatches in bottom UV strip v=[0.81..0.99]
// (Base Soldier.glb UVs are remapped cleanly into v=[0.00..0.78])
const SWATCH_UV: Record<number, [number, number]> = {
  0: [0.06, 0.90], // Primary armor plate
  1: [0.18, 0.90], // Secondary accent armor / colored plates
  2: [0.31, 0.90], // Brushed metallic trim / hardware / crest
  3: [0.43, 0.90], // Dark tactical undersuit / matte cloth
  4: [0.56, 0.90], // Deep charcoal / obsidian armor accent
  5: [0.68, 0.90], // Rubber / leather / belt / strap
  6: [0.81, 0.90], // Edge piping / secondary trim
  7: [0.93, 0.90], // Dark recessed visor/vent backing
};

interface SkinnedPartSpec {
  pos: Float32Array | number[];
  nrm: Float32Array | number[];
  idx: Uint16Array | Uint32Array | number[];
  uv: [number, number];
  /** Optional per-vertex UV array mapped inside the swatch's dedicated tile for rich PBR micro-texture + tangent-space normal relief */
  uvs?: Float32Array | number[];
  bone0: number;
  weight0: number; // 0..1
  bone1?: number;
  weight1?: number; // 0..1
  perVertexBones?: Uint16Array;
  perVertexWeights?: Float32Array;
}

export interface OperatorSkinnedGeometryBundle {
  bodyGeo: THREE.BufferGeometry;
  helmetGeo: THREE.BufferGeometry | null;
  visorGeo: THREE.BufferGeometry | null;
  emissiveGeo: THREE.BufferGeometry | null;
  helmetEmissiveGeo: THREE.BufferGeometry | null;
  vertexCount: number;
  triangleCount: number;
}

interface OperatorPbrTextures {
  albedoMap: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  metalnessMap: THREE.Texture;
}

export interface OperatorSkinnedMaterials {
  bodyMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshPhysicalMaterial | null;
  emissiveMat: THREE.MeshPhysicalMaterial | null;
}

const cachedGeometriesByChassis = new Map<RemasteredOperatorChassis, OperatorSkinnedGeometryBundle>();
const cachedTexturesByChassis = new Map<RemasteredOperatorChassis, OperatorPbrTextures>();

export function isRemasteredOperatorChassis(
  chassis: CharacterChassisType | string
): chassis is RemasteredOperatorChassis {
  return (
    chassis === 'foundry_hazard' ||
    chassis === 'cobalt_spectre' ||
    chassis === 'crimson_apex' ||
    chassis === 'cyber_ronin' ||
    chassis === 'bio_viper'
  );
}

// ============================================================================
// SCULPTED PARAMETRIC MESH GENERATORS (Watertight, Beveled, Smooth Normals)
// ============================================================================

/**
 * Builds a contoured curved armor shell band (ellipsoidal cross-section, closed thickness,
 * top/bottom radius taper, optional central V-ridge sculpting).
 * Angle 0 = -Z (front), +/-PI/2 = +/-X (sides), PI = +Z (back).
 */
function createCurvedArmorShell(opts: {
  radiusXTop: number;
  radiusZTop: number;
  radiusXBot: number;
  radiusZBot: number;
  height: number;
  thickness: number;
  angleStart: number;
  angleEnd: number;
  yCenter: number;
  xOffset?: number;
  zOffset?: number;
  pitchX?: number;
  yawY?: number;
  rollZ?: number;
  segs?: number;
  rows?: number;
  bulge?: number;
  ridge?: number;
  swatch: number;
  bone0: number;
  weight0?: number;
  bone1?: number;
  weight1?: number;
}): SkinnedPartSpec {
  const segs = opts.segs ?? 14;
  const rows = opts.rows ?? 3;
  const bulge = opts.bulge ?? 0.0;
  const ridge = opts.ridge ?? 0.0;
  const halfT = opts.thickness * 0.5;
  const halfH = opts.height * 0.5;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build outer surface (rows+1 x segs+1) + inner surface (rows+1 x segs+1)
  const ringStride = segs + 1;
  const sideVertCount = (rows + 1) * ringStride;

  for (let side = 0; side < 2; side++) {
    const dir = side === 0 ? 1 : -1;
    for (let r = 0; r <= rows; r++) {
      const ty = r / rows; // 0 = top, 1 = bottom
      const y = halfH - ty * opts.height;
      const sinV = Math.sin(ty * Math.PI);
      const rxBase = THREE.MathUtils.lerp(opts.radiusXTop, opts.radiusXBot, ty);
      const rzBase = THREE.MathUtils.lerp(opts.radiusZTop, opts.radiusZBot, ty);

      for (let i = 0; i <= segs; i++) {
        const tu = i / segs;
        const ang = opts.angleStart + (opts.angleEnd - opts.angleStart) * tu;
        const sinA = Math.sin(ang);
        const cosA = Math.cos(ang);
        const edgePinch = Math.sin(tu * Math.PI);
        const centerRidge = ridge * Math.max(0, 1 - Math.abs(tu - 0.5) * 3.2) * sinV;
        const localBulge = bulge * sinV * (0.35 + 0.65 * edgePinch) + centerRidge;
        // Subtle bevel pinch at outer edges so plates read as milled/chamfered armor
        const bevelT = dir > 0 ? halfT * (0.68 + 0.32 * sinV * (0.5 + 0.5 * edgePinch)) : -halfT;

        const rx = rxBase + localBulge + bevelT;
        const rz = rzBase + localBulge + bevelT;
        positions.push(sinA * rx, y, -cosA * rz);
        const [su, sv] = computeSwatchTileUv(opts.swatch, tu, ty);
        uvs.push(su, sv);
      }
    }
  }

  // Outer surface faces (outward-facing CCW)
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < segs; i++) {
      const a = r * ringStride + i;
      const b = (r + 1) * ringStride + i;
      const c = (r + 1) * ringStride + (i + 1);
      const d = r * ringStride + (i + 1);
      indices.push(a, c, b, a, d, c);
    }
  }

  // Inner surface faces (inward-facing opposite winding)
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < segs; i++) {
      const a = sideVertCount + r * ringStride + i;
      const b = sideVertCount + (r + 1) * ringStride + i;
      const c = sideVertCount + (r + 1) * ringStride + (i + 1);
      const d = sideVertCount + r * ringStride + (i + 1);
      indices.push(a, b, c, a, c, d);
    }
  }

  // Top (+Y) & Bottom (-Y) perimeter rims
  for (let i = 0; i < segs; i++) {
    // Top rim (r=0)
    const ot0 = i;
    const ot1 = i + 1;
    const it0 = sideVertCount + i;
    const it1 = sideVertCount + i + 1;
    indices.push(it0, ot1, ot0, it0, it1, ot1);

    // Bottom rim (r=rows)
    const ob0 = rows * ringStride + i;
    const ob1 = rows * ringStride + i + 1;
    const ib0 = sideVertCount + rows * ringStride + i;
    const ib1 = sideVertCount + rows * ringStride + i + 1;
    indices.push(ob0, ib1, ib0, ob0, ob1, ib1);
  }

  // Left & Right side caps (if not full 360 loop)
  if (Math.abs(opts.angleEnd - opts.angleStart) < Math.PI * 1.98) {
    for (let r = 0; r < rows; r++) {
      // Start edge (i=0)
      const o0 = r * ringStride;
      const o1 = (r + 1) * ringStride;
      const in0 = sideVertCount + r * ringStride;
      const in1 = sideVertCount + (r + 1) * ringStride;
      indices.push(in0, o1, in1, in0, o0, o1);

      // End edge (i=segs)
      const eo0 = r * ringStride + segs;
      const eo1 = (r + 1) * ringStride + segs;
      const ein0 = sideVertCount + r * ringStride + segs;
      const ein1 = sideVertCount + (r + 1) * ringStride + segs;
      indices.push(eo0, ein1, eo1, eo0, ein0, ein1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const m = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(opts.pitchX ?? 0, opts.yawY ?? 0, opts.rollZ ?? 0, 'XYZ')
  );
  m.setPosition(opts.xOffset ?? 0, opts.yCenter, opts.zOffset ?? 0);
  geo.applyMatrix4(m);
  geo.computeVertexNormals();

  return {
    pos: geo.attributes.position.array as Float32Array,
    nrm: geo.attributes.normal.array as Float32Array,
    idx: geo.index!.array as Uint16Array,
    uv: SWATCH_UV[opts.swatch] ?? SWATCH_UV[0],
    uvs: new Float32Array(uvs),
    bone0: opts.bone0,
    weight0: opts.weight0 ?? 1.0,
    bone1: opts.bone1 ?? 0,
    weight1: opts.weight1 ?? 0.0,
  };
}

/**
 * Builds a multi-profile sculpted helmet shell (smooth dome, contoured temple, jaw & nape)
 * using explicit vertical profile slices for genuine non-primitive helmet geometry.
 */
function createLoftedHelmetDome(opts: {
  center: [number, number, number];
  /** Vertical rings from top crown to base nape: [yRel, rx, rzFront, rzBack, jawPinch] */
  rings: Array<[number, number, number, number, number?]>;
  segs?: number;
  crestRidge?: number;
  browDrop?: number;
  /** Optional open face aperture so toggling VISOR OFF reveals the sculpted 3D human face cleanly inside the helmet */
  faceAperture?: {
    yawHalf: number;
    ringStart: number;
    ringEnd: number;
  };
  swatch: number;
  bone0?: number;
}): SkinnedPartSpec {
  const segs = opts.segs ?? 24;
  const rings = opts.rings;
  const crestRidge = opts.crestRidge ?? 0;
  const browDrop = opts.browDrop ?? 0;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Apex pole
  const topRing = rings[0];
  positions.push(opts.center[0], opts.center[1] + topRing[0] + 0.014, opts.center[2]);
  {
    const [au, av] = computeSwatchTileUv(opts.swatch, 0.5, 0.04);
    uvs.push(au, av);
  }

  for (let r = 0; r < rings.length; r++) {
    const [yRel, rx, rzFront, rzBack, jawPinch = 0] = rings[r];
    const tv = (r + 1) / (rings.length + 1);
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang); // +1 = front (-Z), -1 = back (+Z)
      const rz = cosA >= 0 ? rzFront : rzBack;
      const frontMask = Math.max(0, cosA);
      const xScale = 1 - jawPinch * frontMask * Math.abs(sinA);
      const ridgeBoost =
        crestRidge * Math.exp(-Math.pow(sinA * 4.5, 2)) * (1 - Math.abs(r / rings.length - 0.35));
      const yBrow =
        browDrop !== 0 && r >= Math.floor(rings.length * 0.45) && r <= Math.floor(rings.length * 0.72)
          ? -browDrop * Math.pow(frontMask, 2.2)
          : 0;

      const vx = opts.center[0] + sinA * rx * xScale;
      const vy = opts.center[1] + yRel + ridgeBoost + yBrow;
      const vz = opts.center[2] - cosA * (rz + ridgeBoost * 0.55);
      positions.push(vx, vy, vz);
      // Mirror symmetric U across left/right helmet hemispheres for crisp seamless PBR surface grain
      const tu = Math.abs((i / segs) * 2 - 1);
      const [su, sv] = computeSwatchTileUv(opts.swatch, tu, tv);
      uvs.push(su, sv);
    }
  }

  // Bottom closing center vertex (sealed inside neck)
  const botRing = rings[rings.length - 1];
  const botPoleIdx = 1 + rings.length * segs;
  positions.push(opts.center[0], opts.center[1] + botRing[0] - 0.01, opts.center[2] + 0.008);
  {
    const [bu, bv] = computeSwatchTileUv(opts.swatch, 0.5, 0.96);
    uvs.push(bu, bv);
  }

  // Top cap fan (outward +Y)
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    indices.push(0, 1 + next, 1 + i);
  }

  // Body quads (outward-facing CCW; skip front facial aperture quads when faceAperture is specified so VISOR OFF reveals real 3D eyes/face!)
  const cosAp = opts.faceAperture ? Math.cos(opts.faceAperture.yawHalf) : 2.0;
  for (let r = 0; r < rings.length - 1; r++) {
    const row0 = 1 + r * segs;
    const row1 = 1 + (r + 1) * segs;
    const inApRow =
      opts.faceAperture !== undefined &&
      r >= opts.faceAperture.ringStart &&
      r < opts.faceAperture.ringEnd;
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs;
      if (inApRow) {
        const midAng = ((i + 0.5) / segs) * Math.PI * 2;
        if (Math.cos(midAng) > cosAp) {
          continue;
        }
      }
      indices.push(row0 + i, row1 + next, row1 + i);
      indices.push(row0 + i, row0 + next, row1 + next);
    }
  }

  // Bottom cap fan (outward -Y; only when not open-face, so neck enters cleanly without a bottom cap cutting through throat!)
  if (!opts.faceAperture) {
    const lastRow = 1 + (rings.length - 1) * segs;
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs;
      indices.push(lastRow + i, lastRow + next, botPoleIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return {
    pos: geo.attributes.position.array as Float32Array,
    nrm: geo.attributes.normal.array as Float32Array,
    idx: geo.index!.array as Uint16Array,
    uv: SWATCH_UV[opts.swatch] ?? SWATCH_UV[0],
    uvs: new Float32Array(uvs),
    bone0: opts.bone0 ?? BONE.HEAD,
    weight0: 1.0,
  };
}

/**
 * Adds a seamless dark padded helmet interior liner shell (back/crown/temples) so helmets
 * look thick and solid when inspected closely or with VISOR OFF, never paper-thin shells.
 */
function addHelmetInteriorLiner(
  helmetParts: SkinnedPartSpec[],
  center: [number, number, number],
  rx: number,
  rz: number
): void {
  helmetParts.push(
    createCurvedArmorShell({
      radiusXTop: rx * 0.88,
      radiusZTop: rz * 0.88,
      radiusXBot: rx * 0.92,
      radiusZBot: rz * 0.92,
      height: 0.145,
      thickness: 0.008,
      angleStart: 1.08,
      angleEnd: Math.PI * 2 - 1.08,
      yCenter: center[1] + 0.015,
      zOffset: center[2] + 0.006,
      segs: 14,
      rows: 2,
      swatch: 3, // Matte dark ballistic liner fabric
      bone0: BONE.HEAD,
    })
  );
}

/**
 * Adds genuinely constructed multi-part 3D tactical boots per operator weighted properly across
 * SHIN (ankle flex collar), FOOT (heel counter, instep upper, straps), and TOE (lugged sole + toe cap).
 */
function addConstructedTacticalBoots(
  parts: SkinnedPartSpec[],
  opts: {
    style: 'foundry_heavy' | 'cobalt_stealth' | 'crimson_athletic' | 'cyber_tabi' | 'bio_organic';
    upperSwatch: number;
    soleSwatch: number;
    accentSwatch: number;
  }
): void {
  for (const s of [-1, 1]) {
    const isLeft = s < 0;
    const shinBone = isLeft ? BONE.L_SHIN : BONE.R_SHIN;
    const footBone = isLeft ? BONE.L_FOOT : BONE.R_FOOT;
    const toeBone = isLeft ? BONE.L_TOE : BONE.R_TOE;
    const fx = s * 0.102;
    const toeX = s * 0.120;
    const toeYaw = s * -0.15;

    // 1. Seamless Ankle Flex Collar & Upper Boot Shaft (bridges shin greave into boot with zero ankle gap)
    parts.push(
      createCurvedArmorShell({
        radiusXTop: opts.style === 'foundry_heavy' ? 0.068 : 0.061,
        radiusZTop: opts.style === 'foundry_heavy' ? 0.072 : 0.065,
        radiusXBot: opts.style === 'foundry_heavy' ? 0.065 : 0.058,
        radiusZBot: opts.style === 'foundry_heavy' ? 0.070 : 0.063,
        height: 0.095,
        thickness: 0.011,
        angleStart: -Math.PI,
        angleEnd: Math.PI,
        yCenter: 0.196,
        xOffset: fx,
        zOffset: 0.016,
        segs: 14,
        rows: 2,
        swatch: opts.upperSwatch,
        bone0: shinBone,
        weight0: 0.65,
        bone1: footBone,
        weight1: 0.35,
      }),
      // 2. Sculpted Heel Counter & Achilles Guard
      createCurvedArmorShell({
        radiusXTop: 0.056,
        radiusZTop: 0.062,
        radiusXBot: 0.060,
        radiusZBot: 0.068,
        height: 0.092,
        thickness: 0.012,
        angleStart: Math.PI - 1.25,
        angleEnd: Math.PI + 1.25,
        yCenter: 0.088,
        xOffset: fx,
        zOffset: 0.022,
        segs: 10,
        rows: 2,
        swatch: opts.style === 'crimson_athletic' ? opts.accentSwatch : opts.upperSwatch,
        bone0: footBone,
      }),
      // 3. Thick Lugged Rear Heel Outsole Block
      createChamferedPlate({
        w: opts.style === 'foundry_heavy' ? 0.094 : 0.084,
        h: opts.style === 'foundry_heavy' ? 0.036 : 0.028,
        d: 0.105,
        pos: [fx, 0.020, 0.032],
        rot: [0, toeYaw * 0.5, 0],
        taperTop: 0.94,
        taperBot: 1.04,
        swatch: opts.soleSwatch,
        bone0: footBone,
      }),
      // 4. Sculpted Midfoot Vamp & Lace / Buckle Bridge
      createChamferedPlate({
        w: opts.style === 'foundry_heavy' ? 0.088 : 0.080,
        h: 0.066,
        d: 0.122,
        pos: [s * 0.109, 0.078, -0.040],
        rot: [0.34, toeYaw, 0],
        taperTop: 0.84,
        taperBot: 1.02,
        archZ: 0.008,
        swatch: opts.upperSwatch,
        bone0: footBone,
        weight0: 0.72,
        bone1: toeBone,
        weight1: 0.28,
      }),
      // 5. Forefoot Lugged Rubber Outsole
      createChamferedPlate({
        w: opts.style === 'foundry_heavy' ? 0.098 : 0.088,
        h: opts.style === 'foundry_heavy' ? 0.030 : 0.024,
        d: 0.118,
        pos: [toeX, 0.016, -0.102],
        rot: [0, toeYaw, 0],
        taperTop: 0.92,
        taperBot: 1.04,
        swatch: opts.soleSwatch,
        bone0: toeBone,
        weight0: 0.75,
        bone1: footBone,
        weight1: 0.25,
      })
    );

    // 6. Operator-specific Toe Cap & Strap / Tabi Architecture
    if (opts.style === 'cyber_tabi') {
      // Authentic Split-Toe Cyber-Tabi Forefoot (distinct medial hallux pod + lateral 4-toe pod)
      parts.push(
        createChamferedPlate({
          w: 0.034,
          h: 0.044,
          d: 0.078,
          pos: [toeX - s * 0.022, 0.040, -0.128],
          rot: [0.14, toeYaw, 0],
          taperTop: 0.78,
          taperBot: 0.96,
          swatch: opts.upperSwatch,
          bone0: toeBone,
        }),
        createChamferedPlate({
          w: 0.052,
          h: 0.044,
          d: 0.076,
          pos: [toeX + s * 0.020, 0.040, -0.124],
          rot: [0.14, toeYaw, 0],
          taperTop: 0.82,
          taperBot: 0.96,
          swatch: opts.upperSwatch,
          bone0: toeBone,
        }),
        createChamferedPlate({
          w: 0.088,
          h: 0.016,
          d: 0.024,
          pos: [s * 0.106, 0.124, -0.028],
          rot: [0.22, toeYaw, 0],
          swatch: opts.accentSwatch, // Cyan tabi strap lock
          bone0: footBone,
        })
      );
    } else {
      // Reinforced Armored / Contoured Toe Cap + Instep Strap / Buckle
      parts.push(
        createChamferedPlate({
          w: opts.style === 'foundry_heavy' ? 0.092 : 0.082,
          h: opts.style === 'foundry_heavy' ? 0.052 : 0.044,
          d: 0.086,
          pos: [toeX, 0.042, -0.124],
          rot: [0.16, toeYaw, 0],
          taperTop: 0.76,
          taperBot: 0.98,
          archZ: 0.006,
          swatch: opts.style === 'foundry_heavy' ? opts.accentSwatch : opts.upperSwatch,
          bone0: toeBone,
          weight0: 0.82,
          bone1: footBone,
          weight1: 0.18,
        }),
        createChamferedPlate({
          w: 0.086,
          h: 0.018,
          d: 0.028,
          pos: [s * 0.105, 0.132, -0.024],
          rot: [0.20, toeYaw, 0],
          swatch: opts.accentSwatch, // Tactical ankle retention strap
          bone0: footBone,
        })
      );
    }
  }
}

/**
 * Adds seamless tactical glove wrist-cuff collars (bridging forearm bracer to wrist with zero gap)
 * and contoured dorsal metacarpal knuckle-guard shells weighted to L_WRIST / R_WRIST while leaving
 * all 5 individual ZBrush-sculpted articulated fingers completely unobstructed!
 */
function addTacticalGloveWristAndKnuckleDetail(
  parts: SkinnedPartSpec[],
  opts: {
    cuffSwatch: number;
    knuckleSwatch: number;
    accentSwatch: number;
  }
): void {
  for (const s of [-1, 1]) {
    const isLeft = s < 0;
    const foreBone = isLeft ? BONE.L_FOREARM : BONE.R_FOREARM;
    const wristBone = isLeft ? BONE.L_WRIST : BONE.R_WRIST;

    parts.push(
      // Contoured neoprene/leather tactical wrist-cuff bridge collar (y=0.925..0.980)
      createCurvedArmorShell({
        radiusXTop: 0.048,
        radiusZTop: 0.052,
        radiusXBot: 0.044,
        radiusZBot: 0.048,
        height: 0.058,
        thickness: 0.009,
        angleStart: -Math.PI,
        angleEnd: Math.PI,
        yCenter: 0.952,
        xOffset: s * 0.192,
        zOffset: 0.027,
        segs: 12,
        rows: 2,
        swatch: opts.cuffSwatch,
        bone0: foreBone,
        weight0: 0.55,
        bone1: wristBone,
        weight1: 0.45,
      }),
      // Tactical wrist strap buckle band
      createCurvedArmorShell({
        radiusXTop: 0.047,
        radiusZTop: 0.051,
        radiusXBot: 0.047,
        radiusZBot: 0.051,
        height: 0.015,
        thickness: 0.008,
        angleStart: isLeft ? -Math.PI * 0.85 : 0.15,
        angleEnd: isLeft ? -0.15 : Math.PI * 0.85,
        yCenter: 0.930,
        xOffset: s * 0.192,
        zOffset: 0.027,
        segs: 10,
        rows: 1,
        swatch: opts.accentSwatch,
        bone0: wristBone,
        weight0: 0.82,
        bone1: foreBone,
        weight1: 0.18,
      }),
      // Sculpted dorsal metacarpal armored knuckle guard shell (strictly on back of hand, never fusing fingers!)
      createChamferedPlate({
        w: 0.016,
        h: 0.042,
        d: 0.068,
        pos: [s * 0.212, 0.855, 0.024],
        rot: [0, 0, s * -0.06],
        taperTop: 0.92,
        taperBot: 0.88,
        swatch: opts.knuckleSwatch,
        bone0: wristBone,
      })
    );
  }
}

/**
 * Adds seamless dorsal back armor, spine armor plates, rear hip utility pouches,
 * and elbow flex guards so Back & Side close-ups show complete, gap-free construction.
 */
function addSeamlessBackAndJointArmor(
  parts: SkinnedPartSpec[],
  opts: {
    primarySwatch: number;
    secondarySwatch: number;
    accentSwatch: number;
    fabricSwatch: number;
  }
): void {
  // Articulated thoracic & lumbar spine armor column (3 overlapping plates)
  for (let i = 0; i < 3; i++) {
    const ySpine = 1.385 - i * 0.072;
    const b0 = i === 0 ? BONE.SPINE2 : i === 1 ? BONE.SPINE1 : BONE.SPINE;
    const b1 = i === 0 ? BONE.SPINE1 : i === 1 ? BONE.SPINE : BONE.HIPS;
    parts.push(
      createChamferedPlate({
        w: 0.092 - i * 0.008,
        h: 0.062,
        d: 0.026,
        pos: [0, ySpine, 0.152 - i * 0.008],
        rot: [0.06, 0, 0],
        taperTop: 1.08,
        taperBot: 0.86,
        swatch: i === 1 ? opts.accentSwatch : opts.primarySwatch,
        bone0: b0,
        weight0: 0.78,
        bone1: b1,
        weight1: 0.22,
      })
    );
  }

  // Rear lumbar tactical equipment pouches & posterior neck collar gasket
  parts.push(
    createCurvedArmorShell({
      radiusXTop: 0.082,
      radiusZTop: 0.084,
      radiusXBot: 0.112,
      radiusZBot: 0.106,
      height: 0.056,
      thickness: 0.012,
      angleStart: -Math.PI,
      angleEnd: Math.PI,
      yCenter: 1.498,
      zOffset: 0.028,
      segs: 16,
      rows: 2,
      swatch: opts.fabricSwatch, // Seamless matte collar gasket sealing human neck into armor!
      bone0: BONE.NECK,
      weight0: 0.55,
      bone1: BONE.SPINE2,
      weight1: 0.45,
    })
  );

  for (const s of [-1, 1]) {
    const isLeft = s < 0;
    const armBone = isLeft ? BONE.L_ARM : BONE.R_ARM;
    const foreBone = isLeft ? BONE.L_FOREARM : BONE.R_FOREARM;
    const shinBone = isLeft ? BONE.L_SHIN : BONE.R_SHIN;
    parts.push(
      // Rear lumbar pouch on hips
      createChamferedPlate({
        w: 0.072,
        h: 0.074,
        d: 0.032,
        pos: [s * 0.092, 1.088, 0.148],
        rot: [0, s * 0.24, 0],
        taperTop: 0.95,
        taperBot: 0.90,
        swatch: opts.secondarySwatch,
        bone0: BONE.HIPS,
      }),
      // Articulated rear elbow flex guard bridging upper arm to forearm
      createCurvedArmorShell({
        radiusXTop: 0.062,
        radiusZTop: 0.066,
        radiusXBot: 0.058,
        radiusZBot: 0.062,
        height: 0.068,
        thickness: 0.011,
        angleStart: Math.PI - 0.95,
        angleEnd: Math.PI + 0.95,
        yCenter: 1.202,
        xOffset: s * 0.192,
        zOffset: 0.030,
        segs: 10,
        rows: 2,
        swatch: opts.secondarySwatch,
        bone0: foreBone,
        weight0: 0.65,
        bone1: armBone,
        weight1: 0.35,
      }),
      // Posterior calf armor contour plate
      createCurvedArmorShell({
        radiusXTop: 0.074,
        radiusZTop: 0.078,
        radiusXBot: 0.058,
        radiusZBot: 0.062,
        height: 0.210,
        thickness: 0.011,
        angleStart: Math.PI - 0.95,
        angleEnd: Math.PI + 0.95,
        yCenter: 0.380,
        xOffset: s * 0.098,
        zOffset: 0.008,
        segs: 10,
        rows: 2,
        swatch: opts.secondarySwatch,
        bone0: shinBone,
      })
    );
  }
}

/**
 * Builds a smooth double-curved optical helmet visor shell (Cobalt Spectre / Apex Striker / Bio-Viper).
 */
function createDoubleCurvedVisor(opts: {
  center: [number, number, number];
  radiusX: number;
  radiusY: number;
  radiusZ: number;
  yawSpan: number; // total horizontal span in rad
  pitchTop: number; // upper elevation rad
  pitchBot: number; // lower elevation rad (negative)
  segsU?: number;
  segsV?: number;
  chinTaper?: number;
  swatch?: number;
}): SkinnedPartSpec {
  const segsU = opts.segsU ?? 18;
  const segsV = opts.segsV ?? 12;
  const chinTaper = opts.chinTaper ?? 0.25;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const swatchIdx = opts.swatch ?? 7;

  for (let iv = 0; iv <= segsV; iv++) {
    const tv = iv / segsV; // 0 = top, 1 = bottom
    const phi = THREE.MathUtils.lerp(opts.pitchTop, opts.pitchBot, tv);
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);
    const taper = 1 - chinTaper * Math.pow(tv, 1.8);

    for (let iu = 0; iu <= segsU; iu++) {
      const tu = iu / segsU;
      const theta = (tu - 0.5) * opts.yawSpan * taper;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const vx = opts.center[0] + sinT * cosPhi * opts.radiusX;
      const vy = opts.center[1] + sinPhi * opts.radiusY;
      const vz = opts.center[2] - cosT * cosPhi * opts.radiusZ;
      positions.push(vx, vy, vz);
      const [su, sv] = computeSwatchTileUv(swatchIdx, tu, tv);
      uvs.push(su, sv);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      // Outward-facing CCW winding toward -Z (front of operator face)
      indices.push(a, c, b, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return {
    pos: geo.attributes.position.array as Float32Array,
    nrm: geo.attributes.normal.array as Float32Array,
    idx: geo.index!.array as Uint16Array,
    uv: SWATCH_UV[swatchIdx],
    uvs: new Float32Array(uvs),
    bone0: BONE.HEAD,
    weight0: 1.0,
  };
}

/**
 * Builds a sculpted beveled armor slab / pectoral plate / canister / thigh holster
 * with tapered edges and smooth outward-facing normals.
 */
function createChamferedPlate(opts: {
  w: number;
  h: number;
  d: number;
  pos: [number, number, number];
  rot?: [number, number, number];
  taperTop?: number;
  taperBot?: number;
  archZ?: number;
  swatch: number;
  bone0: number;
  weight0?: number;
  bone1?: number;
  weight1?: number;
}): SkinnedPartSpec {
  const geo = new THREE.BoxGeometry(opts.w, opts.h, opts.d, 3, 3, 2);
  const posAttr = geo.attributes.position;
  const taperTop = opts.taperTop ?? 1.0;
  const taperBot = opts.taperBot ?? 1.0;
  const archZ = opts.archZ ?? 0.0;

  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    const yn = y / (opts.h * 0.5 || 1); // -1..1
    const xn = x / (opts.w * 0.5 || 1); // -1..1
    const zn = z / (opts.d * 0.5 || 1); // -1..1

    // Width taper from bottom to top
    const tScale = THREE.MathUtils.lerp(taperBot, taperTop, (yn + 1) * 0.5);
    x *= tScale;

    // Chamfer outer corners for crisp industrial/tactical bevel highlights
    if (Math.abs(xn) > 0.72 && Math.abs(zn) > 0.72) {
      x *= 0.88;
      z *= 0.84;
    }
    if (Math.abs(yn) > 0.72 && Math.abs(zn) > 0.72) {
      y *= 0.90;
      z *= 0.85;
    }

    // Subtle wrap curvature around torso/limb
    z += archZ * xn * xn;

    posAttr.setXYZ(i, x, y, z);
  }

  const srcUvAttr = geo.attributes.uv as THREE.BufferAttribute;
  const tileUvs = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const [su, sv] = computeSwatchTileUv(opts.swatch, srcUvAttr.getX(i), srcUvAttr.getY(i));
    tileUvs[i * 2] = su;
    tileUvs[i * 2 + 1] = sv;
  }

  const m = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(opts.rot?.[0] ?? 0, opts.rot?.[1] ?? 0, opts.rot?.[2] ?? 0, 'XYZ')
  );
  m.setPosition(opts.pos[0], opts.pos[1], opts.pos[2]);
  geo.applyMatrix4(m);
  geo.computeVertexNormals();

  return {
    pos: geo.attributes.position.array as Float32Array,
    nrm: geo.attributes.normal.array as Float32Array,
    idx: geo.index!.array as Uint16Array,
    uv: SWATCH_UV[opts.swatch] ?? SWATCH_UV[0],
    uvs: tileUvs,
    bone0: opts.bone0,
    weight0: opts.weight0 ?? 1.0,
    bone1: opts.bone1 ?? 0,
    weight1: opts.weight1 ?? 0.0,
  };
}

/**
 * Builds a tapered curved blade / crescent horn / capillary vein ribbon along a 3D spline.
 */
function createSculptedTubeRibbon(opts: {
  points: Array<[number, number, number]>;
  rxBase: number;
  rzBase: number;
  rxTip: number;
  rzTip: number;
  segs?: number;
  radialSegs?: number;
  midBulge?: number;
  swatch: number;
  bone0: number;
  weight0?: number;
  bone1?: number;
  weight1?: number;
}): SkinnedPartSpec {
  const segs = opts.segs ?? 14;
  const radialSegs = opts.radialSegs ?? 8;
  const midBulge = opts.midBulge ?? 0.0;
  const curve = new THREE.CatmullRomCurve3(
    opts.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
  );
  const frames = curve.computeFrenetFrames(segs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const bulge = 1 + midBulge * Math.sin(t * Math.PI);
    const rx = THREE.MathUtils.lerp(opts.rxBase, opts.rxTip, t) * bulge;
    const rz = THREE.MathUtils.lerp(opts.rzBase, opts.rzTip, t) * bulge;

    for (let r = 0; r < radialSegs; r++) {
      const a = (r / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      positions.push(
        pt.x + N.x * cosA * rx + B.x * sinA * rz,
        pt.y + N.y * cosA * rx + B.y * sinA * rz,
        pt.z + N.z * cosA * rx + B.z * sinA * rz
      );
      const [su, sv] = computeSwatchTileUv(opts.swatch, r / radialSegs, t);
      uvs.push(su, sv);
    }

    if (i < segs) {
      const row0 = i * radialSegs;
      const row1 = (i + 1) * radialSegs;
      for (let r = 0; r < radialSegs; r++) {
        const rn = (r + 1) % radialSegs;
        indices.push(row0 + r, row1 + r, row1 + rn);
        indices.push(row0 + r, row1 + rn, row0 + rn);
      }
    }
  }

  // Close start & end tips cleanly
  const startCenter = positions.length / 3;
  const p0 = curve.getPointAt(0);
  positions.push(p0.x, p0.y, p0.z);
  {
    const [su0, sv0] = computeSwatchTileUv(opts.swatch, 0.5, 0.05);
    uvs.push(su0, sv0);
  }
  for (let r = 0; r < radialSegs; r++) {
    const rn = (r + 1) % radialSegs;
    indices.push(startCenter, rn, r);
  }
  const endCenter = positions.length / 3;
  const p1 = curve.getPointAt(1);
  positions.push(p1.x, p1.y, p1.z);
  {
    const [su1, sv1] = computeSwatchTileUv(opts.swatch, 0.5, 0.95);
    uvs.push(su1, sv1);
  }
  const lastRow = segs * radialSegs;
  for (let r = 0; r < radialSegs; r++) {
    const rn = (r + 1) % radialSegs;
    indices.push(endCenter, lastRow + r, lastRow + rn);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return {
    pos: geo.attributes.position.array as Float32Array,
    nrm: geo.attributes.normal.array as Float32Array,
    idx: geo.index!.array as Uint16Array,
    uv: SWATCH_UV[opts.swatch] ?? SWATCH_UV[0],
    uvs: new Float32Array(uvs),
    bone0: opts.bone0,
    weight0: opts.weight0 ?? 1.0,
    bone1: opts.bone1 ?? 0,
    weight1: opts.weight1 ?? 0.0,
  };
}

/**
 * Builds a contoured cylindrical canister / collar ring / wrist cuff / respirator filter.
 */
function createContouredCylinder(opts: {
  rTop: number;
  rBot: number;
  height: number;
  pos: [number, number, number];
  rot?: [number, number, number];
  segs?: number;
  swatch: number;
  bone0: number;
  weight0?: number;
  bone1?: number;
  weight1?: number;
}): SkinnedPartSpec {
  const geo = new THREE.CylinderGeometry(opts.rTop, opts.rBot, opts.height, opts.segs ?? 14, 1, false);
  const srcUvAttr = geo.attributes.uv as THREE.BufferAttribute;
  const tileUvs = new Float32Array(geo.attributes.position.count * 2);
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const [su, sv] = computeSwatchTileUv(opts.swatch, srcUvAttr.getX(i), srcUvAttr.getY(i));
    tileUvs[i * 2] = su;
    tileUvs[i * 2 + 1] = sv;
  }
  const m = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(opts.rot?.[0] ?? 0, opts.rot?.[1] ?? 0, opts.rot?.[2] ?? 0, 'XYZ')
  );
  m.setPosition(opts.pos[0], opts.pos[1], opts.pos[2]);
  geo.applyMatrix4(m);
  geo.computeVertexNormals();

  return {
    pos: geo.attributes.position.array as Float32Array,
    nrm: geo.attributes.normal.array as Float32Array,
    idx: geo.index!.array as Uint16Array,
    uv: SWATCH_UV[opts.swatch] ?? SWATCH_UV[0],
    uvs: tileUvs,
    bone0: opts.bone0,
    weight0: opts.weight0 ?? 1.0,
    bone1: opts.bone1 ?? 0,
    weight1: opts.weight1 ?? 0.0,
  };
}

// ============================================================================
// BASE HUMANOID BODY EXTRACTOR + MERGER
// Preserves ZBrush-sculpted anatomical body, 5-finger gloved hands, and boots
// while stripping the Vanguard helmet above y > 1.545 and applying per-operator
// anatomical silhouette refinement.
// ============================================================================

interface SilhouetteSculptFn {
  (x: number, y: number, z: number, primaryBone: number): [number, number, number];
}

function mergeBaseAndParts(
  chassis: RemasteredOperatorChassis,
  parts: SkinnedPartSpec[],
  sculptBase?: SilhouetteSculptFn
): THREE.BufferGeometry {
  const vgBody = getVanguardSkinnedGeometries().bodyGeo;
  const srcPos = vgBody.attributes.position as THREE.BufferAttribute;
  const srcNrm = vgBody.attributes.normal as THREE.BufferAttribute;
  const srcUv = vgBody.attributes.uv as THREE.BufferAttribute;
  const srcIdx = vgBody.index!;
  const srcSkinIdx = vgBody.attributes.skinIndex as THREE.BufferAttribute;
  const srcSkinW = vgBody.attributes.skinWeight as THREE.BufferAttribute;

  // 1. Filter out Vanguard helmet triangles (vertices strongly weighted to HEAD above neck y > 1.545)
  const keepVert = new Uint8Array(srcPos.count);
  for (let i = 0; i < srcPos.count; i++) {
    const y = srcPos.getY(i);
    const b0 = srcSkinIdx.getX(i);
    const w0 = srcSkinW.getX(i);
    // Pure ZBrush Soldier.glb anatomical humanoid base ends at vertex index 7324;
    // indices 7325..13146 are Vanguard-specific appended overlays (cape, chest plates, gauntlets, helmet).
    const isVanguardAppendedOverlay = i > 7324;
    const isVanguardHelmet = y > 1.545 && (b0 === BONE.HEAD || (b0 === BONE.NECK && y > 1.575 && w0 > 0.35));
    keepVert[i] = isVanguardAppendedOverlay || isVanguardHelmet ? 0 : 1;
  }

  const remap = new Int32Array(srcPos.count).fill(-1);
  const keptBaseIndices: number[] = [];
  let baseKeepVCount = 0;

  for (let t = 0; t < srcIdx.count; t += 3) {
    const a = srcIdx.getX(t);
    const b = srcIdx.getX(t + 1);
    const c = srcIdx.getX(t + 2);
    if (keepVert[a] && keepVert[b] && keepVert[c]) {
      for (const v of [a, b, c]) {
        if (remap[v] === -1) {
          remap[v] = baseKeepVCount++;
        }
        keptBaseIndices.push(remap[v]);
      }
    }
  }

  // Count total vertices & indices across kept base + sculpted parts
  let totalVerts = baseKeepVCount;
  let totalIndices = keptBaseIndices.length;
  for (const p of parts) {
    totalVerts += p.pos.length / 3;
    totalIndices += p.idx.length;
  }

  const outPos = new Float32Array(totalVerts * 3);
  const outNrm = new Float32Array(totalVerts * 3);
  const outUv = new Float32Array(totalVerts * 2);
  const outSkinIdx = new Uint16Array(totalVerts * 4);
  const outSkinW = new Float32Array(totalVerts * 4);
  const outIdx = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  // Copy kept base body vertices (with optional subtle silhouette sculpting & v -> v * 0.78 UV remap)
  for (let i = 0; i < srcPos.count; i++) {
    const ni = remap[i];
    if (ni === -1) continue;

    let x = srcPos.getX(i);
    let y = srcPos.getY(i);
    let z = srcPos.getZ(i);
    const b0 = srcSkinIdx.getX(i);

    if (sculptBase) {
      [x, y, z] = sculptBase(x, y, z, b0);
    }

    outPos[ni * 3] = x;
    outPos[ni * 3 + 1] = y;
    outPos[ni * 3 + 2] = z;

    outNrm[ni * 3] = srcNrm.getX(i);
    outNrm[ni * 3 + 1] = srcNrm.getY(i);
    outNrm[ni * 3 + 2] = srcNrm.getZ(i);

    outUv[ni * 2] = srcUv.getX(i);
    outUv[ni * 2 + 1] = srcUv.getY(i) * 0.78;

    outSkinIdx[ni * 4] = b0;
    outSkinIdx[ni * 4 + 1] = srcSkinIdx.getY(i);
    outSkinIdx[ni * 4 + 2] = srcSkinIdx.getZ(i);
    outSkinIdx[ni * 4 + 3] = srcSkinIdx.getW(i);

    outSkinW[ni * 4] = srcSkinW.getX(i);
    outSkinW[ni * 4 + 1] = srcSkinW.getY(i);
    outSkinW[ni * 4 + 2] = srcSkinW.getZ(i);
    outSkinW[ni * 4 + 3] = srcSkinW.getW(i);
  }

  for (let i = 0; i < keptBaseIndices.length; i++) {
    outIdx[i] = keptBaseIndices[i];
  }

  // Append sculpted operator parts
  let vCursor = baseKeepVCount;
  let iCursor = keptBaseIndices.length;

  for (const p of parts) {
    const pvCount = p.pos.length / 3;
    const w0 = p.weight0;
    const w1 = p.weight1 ?? 0;
    const wSum = w0 + w1 || 1;
    const nw0 = w0 / wSum;
    const nw1 = w1 / wSum;

    for (let v = 0; v < pvCount; v++) {
      const vi = vCursor + v;
      outPos[vi * 3] = p.pos[v * 3];
      outPos[vi * 3 + 1] = p.pos[v * 3 + 1];
      outPos[vi * 3 + 2] = p.pos[v * 3 + 2];

      outNrm[vi * 3] = p.nrm[v * 3];
      outNrm[vi * 3 + 1] = p.nrm[v * 3 + 1];
      outNrm[vi * 3 + 2] = p.nrm[v * 3 + 2];

      if (p.uvs) {
        outUv[vi * 2] = p.uvs[v * 2];
        outUv[vi * 2 + 1] = p.uvs[v * 2 + 1];
      } else {
        outUv[vi * 2] = p.uv[0];
        outUv[vi * 2 + 1] = p.uv[1];
      }

      if (p.perVertexBones && p.perVertexWeights) {
        outSkinIdx[vi * 4] = p.perVertexBones[v * 4];
        outSkinIdx[vi * 4 + 1] = p.perVertexBones[v * 4 + 1];
        outSkinIdx[vi * 4 + 2] = p.perVertexBones[v * 4 + 2];
        outSkinIdx[vi * 4 + 3] = p.perVertexBones[v * 4 + 3];
        outSkinW[vi * 4] = p.perVertexWeights[v * 4];
        outSkinW[vi * 4 + 1] = p.perVertexWeights[v * 4 + 1];
        outSkinW[vi * 4 + 2] = p.perVertexWeights[v * 4 + 2];
        outSkinW[vi * 4 + 3] = p.perVertexWeights[v * 4 + 3];
      } else {
        outSkinIdx[vi * 4] = p.bone0;
        outSkinIdx[vi * 4 + 1] = p.bone1 ?? 0;
        outSkinIdx[vi * 4 + 2] = 0;
        outSkinIdx[vi * 4 + 3] = 0;
        outSkinW[vi * 4] = nw0;
        outSkinW[vi * 4 + 1] = nw1;
        outSkinW[vi * 4 + 2] = 0;
        outSkinW[vi * 4 + 3] = 0;
      }
    }

    for (let k = 0; k < p.idx.length; k++) {
      outIdx[iCursor + k] = p.idx[k] + vCursor;
    }

    vCursor += pvCount;
    iCursor += p.idx.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.name = `${chassis.toUpperCase()}_SKINNED_BODY_GEO`;
  geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(outNrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(outSkinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(outSkinW, 4));
  geo.setIndex(new THREE.BufferAttribute(outIdx, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function mergeAuxiliaryParts(name: string, parts: SkinnedPartSpec[]): THREE.BufferGeometry | null {
  if (parts.length === 0) return null;
  let totalVerts = 0;
  let totalIndices = 0;
  for (const p of parts) {
    totalVerts += p.pos.length / 3;
    totalIndices += p.idx.length;
  }

  const outPos = new Float32Array(totalVerts * 3);
  const outNrm = new Float32Array(totalVerts * 3);
  const outUv = new Float32Array(totalVerts * 2);
  const outSkinIdx = new Uint16Array(totalVerts * 4);
  const outSkinW = new Float32Array(totalVerts * 4);
  const outIdx = totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let vCursor = 0;
  let iCursor = 0;
  for (const p of parts) {
    const pvCount = p.pos.length / 3;
    const w0 = p.weight0;
    const w1 = p.weight1 ?? 0;
    const wSum = w0 + w1 || 1;
    const nw0 = w0 / wSum;
    const nw1 = w1 / wSum;

    for (let v = 0; v < pvCount; v++) {
      const vi = vCursor + v;
      outPos[vi * 3] = p.pos[v * 3];
      outPos[vi * 3 + 1] = p.pos[v * 3 + 1];
      outPos[vi * 3 + 2] = p.pos[v * 3 + 2];

      outNrm[vi * 3] = p.nrm[v * 3];
      outNrm[vi * 3 + 1] = p.nrm[v * 3 + 1];
      outNrm[vi * 3 + 2] = p.nrm[v * 3 + 2];

      if (p.uvs) {
        outUv[vi * 2] = p.uvs[v * 2];
        outUv[vi * 2 + 1] = p.uvs[v * 2 + 1];
      } else {
        outUv[vi * 2] = p.uv[0];
        outUv[vi * 2 + 1] = p.uv[1];
      }

      if (p.perVertexBones && p.perVertexWeights) {
        outSkinIdx[vi * 4] = p.perVertexBones[v * 4];
        outSkinIdx[vi * 4 + 1] = p.perVertexBones[v * 4 + 1];
        outSkinIdx[vi * 4 + 2] = p.perVertexBones[v * 4 + 2];
        outSkinIdx[vi * 4 + 3] = p.perVertexBones[v * 4 + 3];
        outSkinW[vi * 4] = p.perVertexWeights[v * 4];
        outSkinW[vi * 4 + 1] = p.perVertexWeights[v * 4 + 1];
        outSkinW[vi * 4 + 2] = p.perVertexWeights[v * 4 + 2];
        outSkinW[vi * 4 + 3] = p.perVertexWeights[v * 4 + 3];
      } else {
        outSkinIdx[vi * 4] = p.bone0;
        outSkinIdx[vi * 4 + 1] = p.bone1 ?? 0;
        outSkinIdx[vi * 4 + 2] = 0;
        outSkinIdx[vi * 4 + 3] = 0;
        outSkinW[vi * 4] = nw0;
        outSkinW[vi * 4 + 1] = nw1;
        outSkinW[vi * 4 + 2] = 0;
        outSkinW[vi * 4 + 3] = 0;
      }
    }

    for (let k = 0; k < p.idx.length; k++) {
      outIdx[iCursor + k] = p.idx[k] + vCursor;
    }

    vCursor += pvCount;
    iCursor += p.idx.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.name = name;
  geo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(outNrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(outUv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(outSkinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(outSkinW, 4));
  geo.setIndex(new THREE.BufferAttribute(outIdx, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// ============================================================================
// OPERATOR 1: FOUNDRY HAZARD SPEC (`foundry_hazard`)
// Reference: Matte charcoal/gunmetal heavy segmented helmet + dual-canister
// jaw respirator with warm amber intake vents, chamfered gunmetal chest cuirass
// with burnt rust-orange underside straps/plates, heavy layered pauldrons,
// segmented rust-orange/charcoal forearm bracers, heavy belt + groin codpiece,
// prominent rust-orange outer thigh plates with dark trim, dark knee pads.
// ============================================================================
function buildFoundryHazardGeometry(): OperatorSkinnedGeometryBundle {
  const parts: SkinnedPartSpec[] = [];
  const helmetParts: SkinnedPartSpec[] = [];
  const visorParts: SkinnedPartSpec[] = [];
  const emissiveParts: SkinnedPartSpec[] = [];
  const helmetEmissiveParts: SkinnedPartSpec[] = [];

  // 1. Segmented Industrial Combat Helmet (toggleable helmet shell + open ocular viewport for VISOR OFF reveal)
  helmetParts.push(
    createLoftedHelmetDome({
      center: [0, 1.655, 0.025],
      rings: [
        [0.148, 0.068, 0.088, 0.085, 0.0],
        [0.122, 0.110, 0.132, 0.128, 0.0],
        [0.072, 0.126, 0.146, 0.144, 0.04],
        [0.012, 0.125, 0.144, 0.142, 0.08],
        [-0.048, 0.112, 0.132, 0.126, 0.14],
        [-0.105, 0.095, 0.108, 0.106, 0.18],
      ],
      segs: 24,
      crestRidge: 0.014,
      browDrop: 0.018,
      faceAperture: { yawHalf: 1.02, ringStart: 2, ringEnd: 5 },
      swatch: 0, // Weathered gunmetal steel
      bone0: BONE.HEAD,
    })
  );
  addHelmetInteriorLiner(helmetParts, [0, 1.655, 0.025], 0.120, 0.138);

  // Armored dark brow shield (helmet) + recessed dark ocular visor shield (toggleable visor!)
  helmetParts.push(
    createCurvedArmorShell({
      radiusXTop: 0.126,
      radiusZTop: 0.148,
      radiusXBot: 0.124,
      radiusZBot: 0.146,
      height: 0.046,
      thickness: 0.014,
      angleStart: -1.15,
      angleEnd: 1.15,
      yCenter: 1.692,
      zOffset: 0.022,
      bulge: 0.006,
      swatch: 4, // Deep charcoal armored plate
      bone0: BONE.HEAD,
    })
  );
  visorParts.push(
    createDoubleCurvedVisor({
      center: [0, 1.652, 0.018],
      radiusX: 0.120,
      radiusY: 0.116,
      radiusZ: 0.138,
      yawSpan: 1.72,
      pitchTop: 0.34,
      pitchBot: -0.22,
      segsU: 18,
      segsV: 10,
      chinTaper: 0.24,
      swatch: 7,
    })
  );

  // Side armored ear-comms pods + cheek guards + jaw respirator canisters
  for (const s of [-1, 1]) {
    helmetParts.push(
      createContouredCylinder({
        rTop: 0.036,
        rBot: 0.040,
        height: 0.024,
        pos: [s * 0.128, 1.652, 0.022],
        rot: [0, 0, Math.PI / 2],
        segs: 12,
        swatch: 2, // Brushed dark steel hardware
        bone0: BONE.HEAD,
      }),
      // Dual mechanical respirator filter canisters on left/right jaw
      createContouredCylinder({
        rTop: 0.024,
        rBot: 0.028,
        height: 0.056,
        pos: [s * 0.054, 1.578, -0.106],
        rot: [0.42, s * -0.44, 0],
        segs: 12,
        swatch: 0,
        bone0: BONE.HEAD,
      }),
      createContouredCylinder({
        rTop: 0.018,
        rBot: 0.018,
        height: 0.012,
        pos: [s * 0.068, 1.568, -0.128],
        rot: [0.42, s * -0.44, 0],
        segs: 10,
        swatch: 1, // Burnt rust-orange accent ring
        bone0: BONE.HEAD,
      })
    );
    // Warm amber respirator cheek intake vent slits (helmet emissive - hidden when HELMET OFF)
    helmetEmissiveParts.push(
      createChamferedPlate({
        w: 0.026,
        h: 0.008,
        d: 0.008,
        pos: [s * 0.046, 1.592, -0.130],
        rot: [0.12, s * -0.42, s * 0.18],
        swatch: 1,
        bone0: BONE.HEAD,
      })
    );
  }

  // Central respirator snout & burnt-orange nose bridge guard
  helmetParts.push(
    createChamferedPlate({
      w: 0.058,
      h: 0.062,
      d: 0.052,
      pos: [0, 1.588, -0.118],
      rot: [0.18, 0, 0],
      taperTop: 0.72,
      taperBot: 1.05,
      swatch: 4,
      bone0: BONE.HEAD,
    }),
    createChamferedPlate({
      w: 0.044,
      h: 0.032,
      d: 0.024,
      pos: [0, 1.616, -0.122],
      rot: [0.22, 0, 0],
      taperTop: 0.65,
      taperBot: 1.0,
      swatch: 1, // Rust-orange nose bridge accent matching ref
      bone0: BONE.HEAD,
    })
  );
  helmetEmissiveParts.push(
    createContouredCylinder({
      rTop: 0.011,
      rBot: 0.011,
      height: 0.008,
      pos: [0, 1.576, -0.144],
      rot: [Math.PI / 2 + 0.18, 0, 0],
      segs: 10,
      swatch: 1,
      bone0: BONE.HEAD,
    })
  );

  // 2. Heavy Armored Collar Gorget & Chamfered Gunmetal Chest Cuirass with Burnt-Orange Sub-Plates
  parts.push(
    // Heavy protective collar ring
    createCurvedArmorShell({
      radiusXTop: 0.118,
      radiusZTop: 0.116,
      radiusXBot: 0.146,
      radiusZBot: 0.138,
      height: 0.072,
      thickness: 0.024,
      angleStart: -Math.PI * 0.92,
      angleEnd: Math.PI * 0.92,
      yCenter: 1.505,
      zOffset: 0.022,
      swatch: 0,
      bone0: BONE.SPINE2,
      weight0: 0.75,
      bone1: BONE.NECK,
      weight1: 0.25,
    }),
    // Burnt-orange under-collar accent trim
    createCurvedArmorShell({
      radiusXTop: 0.132,
      radiusZTop: 0.128,
      radiusXBot: 0.156,
      radiusZBot: 0.146,
      height: 0.024,
      thickness: 0.018,
      angleStart: -1.18,
      angleEnd: 1.18,
      yCenter: 1.482,
      zOffset: 0.018,
      swatch: 1,
      bone0: BONE.SPINE2,
    }),
    // Sculpted heavy gunmetal front chest cuirass
    createCurvedArmorShell({
      radiusXTop: 0.186,
      radiusZTop: 0.168,
      radiusXBot: 0.172,
      radiusZBot: 0.158,
      height: 0.205,
      thickness: 0.028,
      angleStart: -1.18,
      angleEnd: 1.18,
      yCenter: 1.385,
      zOffset: 0.020,
      bulge: 0.014,
      ridge: 0.010,
      swatch: 0,
      bone0: BONE.SPINE2,
      weight0: 0.8,
      bone1: BONE.SPINE1,
      weight1: 0.2,
    }),
    // Heavy armored dorsal backplate & thermal pack
    createCurvedArmorShell({
      radiusXTop: 0.184,
      radiusZTop: 0.162,
      radiusXBot: 0.168,
      radiusZBot: 0.150,
      height: 0.230,
      thickness: 0.026,
      angleStart: Math.PI - 1.12,
      angleEnd: Math.PI + 1.12,
      yCenter: 1.380,
      zOffset: 0.022,
      bulge: 0.012,
      swatch: 0,
      bone0: BONE.SPINE2,
      weight0: 0.78,
      bone1: BONE.SPINE1,
      weight1: 0.22,
    })
  );

  // Subtle warm amber horizontal chest status slit (matches ref upper sternum)
  emissiveParts.push(
    createChamferedPlate({
      w: 0.044,
      h: 0.008,
      d: 0.008,
      pos: [0, 1.456, -0.156],
      rot: [-0.14, 0, 0],
      swatch: 1,
      bone0: BONE.SPINE2,
    })
  );

  // Burnt-orange chest flank armor brackets & strap buckles (left & right)
  for (const s of [-1, 1]) {
    parts.push(
      createChamferedPlate({
        w: 0.048,
        h: 0.125,
        d: 0.026,
        pos: [s * 0.145, 1.355, -0.120],
        rot: [0.06, s * -0.58, s * 0.24],
        taperTop: 0.85,
        taperBot: 1.05,
        swatch: 1, // Burnt rust-orange underside plate
        bone0: BONE.SPINE2,
        weight0: 0.65,
        bone1: BONE.SPINE1,
        weight1: 0.35,
      })
    );
  }

  // Segmented charcoal abdominal plates (3 tiers on Spine1 / Spine)
  for (let row = 0; row < 3; row++) {
    const yRow = 1.245 - row * 0.048;
    const boneA = row === 0 ? BONE.SPINE1 : BONE.SPINE;
    const boneB = row === 0 ? BONE.SPINE : BONE.HIPS;
    parts.push(
      createCurvedArmorShell({
        radiusXTop: 0.166 - row * 0.005,
        radiusZTop: 0.152 - row * 0.004,
        radiusXBot: 0.162 - row * 0.005,
        radiusZBot: 0.148 - row * 0.004,
        height: 0.038,
        thickness: 0.018,
        angleStart: -0.95,
        angleEnd: 0.95,
        yCenter: yRow,
        zOffset: 0.012,
        bulge: 0.006,
        swatch: 4,
        bone0: boneA,
        weight0: 0.72,
        bone1: boneB,
        weight1: 0.28,
      })
    );
  }

  // Heavy utility belt + tactical buckle + matte charcoal groin codpiece
  parts.push(
    createCurvedArmorShell({
      radiusXTop: 0.184,
      radiusZTop: 0.158,
      radiusXBot: 0.184,
      radiusZBot: 0.158,
      height: 0.058,
      thickness: 0.022,
      angleStart: -Math.PI,
      angleEnd: Math.PI,
      yCenter: 1.078,
      zOffset: 0.005,
      swatch: 5, // Heavy tactical belt
      bone0: BONE.HIPS,
    }),
    createChamferedPlate({
      w: 0.072,
      h: 0.056,
      d: 0.024,
      pos: [0, 1.078, -0.162],
      swatch: 2, // Steel buckle
      bone0: BONE.HIPS,
    }),
    createChamferedPlate({
      w: 0.125,
      h: 0.135,
      d: 0.036,
      pos: [0, 0.985, -0.152],
      rot: [0.10, 0, 0],
      taperTop: 1.08,
      taperBot: 0.48,
      archZ: 0.012,
      swatch: 0, // Gunmetal codpiece
      bone0: BONE.HIPS,
    })
  );

  // 3. Heavy Layered Shoulder Pauldrons (gunmetal top + rust-orange under-cap + amber slit) & Forearm Bracers
  for (const s of [-1, 1]) {
    const isLeft = s < 0;
    const armBone = isLeft ? BONE.L_ARM : BONE.R_ARM;
    const foreBone = isLeft ? BONE.L_FOREARM : BONE.R_FOREARM;
    const thighBone = isLeft ? BONE.L_THIGH : BONE.R_THIGH;
    const shinBone = isLeft ? BONE.L_SHIN : BONE.R_SHIN;

    // Outer gunmetal shoulder pauldron
    parts.push(
      createCurvedArmorShell({
        radiusXTop: 0.088,
        radiusZTop: 0.098,
        radiusXBot: 0.102,
        radiusZBot: 0.108,
        height: 0.152,
        thickness: 0.022,
        angleStart: isLeft ? -Math.PI * 0.96 : 0.04,
        angleEnd: isLeft ? -0.04 : Math.PI * 0.96,
        yCenter: 1.438,
        xOffset: s * 0.186,
        zOffset: 0.026,
        rollZ: s * -0.14,
        bulge: 0.014,
        swatch: 0,
        bone0: armBone,
        weight0: 0.85,
        bone1: isLeft ? BONE.L_CLAV : BONE.R_CLAV,
        weight1: 0.15,
      }),
      // Burnt rust-orange lower deltoid guard underneath pauldron
      createCurvedArmorShell({
        radiusXTop: 0.084,
        radiusZTop: 0.090,
        radiusXBot: 0.080,
        radiusZBot: 0.086,
        height: 0.068,
        thickness: 0.016,
        angleStart: isLeft ? -Math.PI * 0.90 : 0.10,
        angleEnd: isLeft ? -0.10 : Math.PI * 0.90,
        yCenter: 1.334,
        xOffset: s * 0.194,
        zOffset: 0.026,
        bulge: 0.006,
        swatch: 1, // Rust-orange
        bone0: armBone,
      }),
      // Segmented rust-orange + dark charcoal forearm bracers
      createCurvedArmorShell({
        radiusXTop: 0.064,
        radiusZTop: 0.068,
        radiusXBot: 0.056,
        radiusZBot: 0.060,
        height: 0.185,
        thickness: 0.014,
        angleStart: isLeft ? -Math.PI * 0.98 : 0.02,
        angleEnd: isLeft ? -0.02 : Math.PI * 0.98,
        yCenter: 1.072,
        xOffset: s * 0.192,
        zOffset: 0.028,
        swatch: 1, // Rust-orange base bracer
        bone0: foreBone,
      }),
      createChamferedPlate({
        w: 0.036,
        h: 0.158,
        d: 0.066,
        pos: [s * 0.246, 1.074, 0.026],
        taperTop: 1.05,
        taperBot: 0.85,
        swatch: 0, // Heavy gunmetal outer forearm shield
        bone0: foreBone,
      }),
      // Prominent burnt rust-orange outer thigh armor plate/holster with dark steel frame (Signature Foundry detail!)
      createCurvedArmorShell({
        radiusXTop: 0.114,
        radiusZTop: 0.118,
        radiusXBot: 0.102,
        radiusZBot: 0.106,
        height: 0.255,
        thickness: 0.022,
        angleStart: isLeft ? -Math.PI * 0.85 : 0.12,
        angleEnd: isLeft ? -0.12 : Math.PI * 0.85,
        yCenter: 0.805,
        xOffset: s * 0.104,
        zOffset: 0.002,
        bulge: 0.010,
        swatch: 1, // Burnt rust-orange thigh armor
        bone0: thighBone,
      }),
      createChamferedPlate({
        w: 0.034,
        h: 0.220,
        d: 0.088,
        pos: [s * 0.202, 0.802, -0.016],
        rot: [0, s * 0.22, s * -0.04],
        taperTop: 1.06,
        taperBot: 0.84,
        swatch: 4, // Dark steel outer holster bevel
        bone0: thighBone,
      }),
      // Heavy charcoal armored knee pad
      createCurvedArmorShell({
        radiusXTop: 0.084,
        radiusZTop: 0.092,
        radiusXBot: 0.078,
        radiusZBot: 0.084,
        height: 0.118,
        thickness: 0.020,
        angleStart: -0.95,
        angleEnd: 0.95,
        yCenter: 0.562,
        xOffset: s * 0.098,
        zOffset: -0.012,
        bulge: 0.014,
        swatch: 0,
        bone0: shinBone,
        weight0: 0.85,
        bone1: thighBone,
        weight1: 0.15,
      })
    );

    // Warm amber micro-vent slit on upper shoulder pauldron + heavy industrial brace strut & knee axle bolt
    emissiveParts.push(
      createChamferedPlate({
        w: 0.014,
        h: 0.010,
        d: 0.028,
        pos: [s * 0.268, 1.462, -0.028],
        rot: [0, s * -0.35, s * -0.22],
        swatch: 1,
        bone0: armBone,
      })
    );
    parts.push(
      // Hydraulic deltoid piston strut anchoring pauldron to bicep
      createContouredCylinder({
        rTop: 0.011,
        rBot: 0.011,
        height: 0.115,
        pos: [s * 0.258, 1.385, 0.056],
        rot: [0.06, 0, s * -0.10],
        segs: 10,
        swatch: 2, // Brushed dark steel piston
        bone0: armBone,
      }),
      // Dual braided respirator intake hoses curving from collar ports to upper chest pack
      createSculptedTubeRibbon({
        points: [
          [s * 0.088, 1.505, -0.095],
          [s * 0.132, 1.482, -0.052],
          [s * 0.146, 1.454, 0.068],
          [s * 0.112, 1.440, 0.155],
        ],
        rxBase: 0.012,
        rzBase: 0.012,
        rxTip: 0.011,
        rzTip: 0.011,
        segs: 12,
        radialSegs: 8,
        swatch: 5, // Ribbed industrial rubber conduit
        bone0: BONE.SPINE2,
      }),
      // Armored knee-hinge machined steel axle bolt + outer shin stabilizer piston
      createContouredCylinder({
        rTop: 0.018,
        rBot: 0.018,
        height: 0.026,
        pos: [s * 0.168, 0.562, -0.008],
        rot: [0, 0, Math.PI / 2],
        segs: 10,
        swatch: 2,
        bone0: shinBone,
      }),
      createContouredCylinder({
        rTop: 0.010,
        rBot: 0.012,
        height: 0.190,
        pos: [s * 0.164, 0.398, 0.014],
        rot: [0.04, 0, s * -0.04],
        segs: 8,
        swatch: 2,
        bone0: shinBone,
      })
    );
  }

  // Heavy Dorsal Thermal Reactor Backpack & Twin Finned Heat-Sink Exhausts (Foundry Hero Silhouette!)
  parts.push(
    createChamferedPlate({
      w: 0.228,
      h: 0.236,
      d: 0.078,
      pos: [0, 1.384, 0.186],
      rot: [0.05, 0, 0],
      taperTop: 0.92,
      taperBot: 0.84,
      swatch: 0, // Weathered gunmetal reactor housing
      bone0: BONE.SPINE2,
      weight0: 0.85,
      bone1: BONE.SPINE1,
      weight1: 0.15,
    })
  );
  for (const s of [-1, 1]) {
    parts.push(
      createContouredCylinder({
        rTop: 0.032,
        rBot: 0.036,
        height: 0.165,
        pos: [s * 0.072, 1.396, 0.214],
        rot: [0.08, 0, s * 0.06],
        segs: 12,
        swatch: 2, // Machined steel pressurized coolant canister
        bone0: BONE.SPINE2,
      }),
      createContouredCylinder({
        rTop: 0.038,
        rBot: 0.038,
        height: 0.024,
        pos: [s * 0.072, 1.464, 0.218],
        rot: [0.08, 0, s * 0.06],
        segs: 12,
        swatch: 1, // Burnt rust-orange exhaust collar
        bone0: BONE.SPINE2,
      })
    );
    emissiveParts.push(
      createChamferedPlate({
        w: 0.020,
        h: 0.056,
        d: 0.010,
        pos: [s * 0.072, 1.388, 0.248],
        rot: [0.06, 0, 0],
        swatch: 1, // Warm amber dorsal thermal vent glow
        bone0: BONE.SPINE2,
      })
    );
  }

  // Constructed heavy industrial boots, tactical glove wrist/knuckle details & seamless back/joint armor
  addConstructedTacticalBoots(parts, {
    style: 'foundry_heavy',
    upperSwatch: 5,
    soleSwatch: 4,
    accentSwatch: 0,
  });
  addTacticalGloveWristAndKnuckleDetail(parts, {
    cuffSwatch: 5,
    knuckleSwatch: 0,
    accentSwatch: 1,
  });
  addSeamlessBackAndJointArmor(parts, {
    primarySwatch: 0,
    secondarySwatch: 4,
    accentSwatch: 1,
    fabricSwatch: 3,
  });

  // Slight heavy armored build enhancement on torso/shoulders of base body (hands & boots untouched)
  const bodyGeo = mergeBaseAndParts('foundry_hazard', parts, (x, y, z, b0) => {
    if (b0 === BONE.SPINE2 || b0 === BONE.SPINE1 || b0 === BONE.SPINE) {
      return [x * 1.05, y, z * 1.04];
    }
    return [x, y, z];
  });
  const helmetGeo = mergeAuxiliaryParts('FOUNDRY_HAZARD_SKINNED_HELMET_GEO', helmetParts);
  const visorGeo = mergeAuxiliaryParts('FOUNDRY_HAZARD_SKINNED_VISOR_GEO', visorParts);
  const emissiveGeo = mergeAuxiliaryParts('FOUNDRY_HAZARD_SKINNED_EMISSIVE_GEO', emissiveParts);
  const helmetEmissiveGeo = mergeAuxiliaryParts(
    'FOUNDRY_HAZARD_SKINNED_HELMET_EMISSIVE_GEO',
    helmetEmissiveParts
  );

  return {
    bodyGeo,
    helmetGeo,
    visorGeo,
    emissiveGeo,
    helmetEmissiveGeo,
    vertexCount: bodyGeo.attributes.position.count + (helmetGeo?.attributes.position.count ?? 0),
    triangleCount:
      bodyGeo.index!.count / 3 + (helmetGeo?.index ? helmetGeo.index.count / 3 : 0),
  };
}

// ============================================================================
// OPERATOR 2: COBALT SPECTRE (`cobalt_spectre`)
// Reference: Sleek aerodynamic dark-navy helmet with glossy jet-black full-face
// mirror visor + subtle cyan cheek slits; slim athletic midnight-navy armor over
// black undersuit; dual angled obsidian pectoral plates; 4-row segmented ab flex
// plates; streamlined curved navy pauldrons & forearm guards; streamlined thigh
// & shin shells; matte black stealth combat boots. Zero heavy bulk.
// ============================================================================
function buildCobaltSpectreGeometry(): OperatorSkinnedGeometryBundle {
  const parts: SkinnedPartSpec[] = [];
  const helmetParts: SkinnedPartSpec[] = [];
  const visorParts: SkinnedPartSpec[] = [];
  const helmetEmissiveParts: SkinnedPartSpec[] = [];

  // 1. Sleek Aerodynamic Smooth Recon Helmet (with open face viewport when VISOR OFF)
  helmetParts.push(
    createLoftedHelmetDome({
      center: [0, 1.652, 0.026],
      rings: [
        [0.142, 0.066, 0.082, 0.086, 0.0],
        [0.114, 0.104, 0.118, 0.124, 0.0],
        [0.062, 0.116, 0.126, 0.134, 0.04],
        [0.002, 0.114, 0.124, 0.130, 0.10],
        [-0.056, 0.100, 0.112, 0.116, 0.18],
        [-0.104, 0.084, 0.094, 0.096, 0.22],
      ],
      segs: 28,
      crestRidge: 0.004,
      faceAperture: { yawHalf: 0.96, ringStart: 2, ringEnd: 5 },
      swatch: 0, // Deep midnight-navy satin armor
      bone0: BONE.HEAD,
    })
  );
  addHelmetInteriorLiner(helmetParts, [0, 1.652, 0.026], 0.110, 0.124);

  // Glossy jet-black full-face curved mirror visor (signature Cobalt Spectre look)
  visorParts.push(
    createDoubleCurvedVisor({
      center: [0, 1.646, 0.018],
      radiusX: 0.118,
      radiusY: 0.126,
      radiusZ: 0.134,
      yawSpan: 1.88,
      pitchTop: 0.72,
      pitchBot: -0.66,
      segsU: 20,
      segsV: 14,
      chinTaper: 0.34,
    })
  );

  // Crisp subtle cyan cheek accent slits bordering visor sides (helmet emissive)
  for (const s of [-1, 1]) {
    helmetEmissiveParts.push(
      createSculptedTubeRibbon({
        points: [
          [s * 0.095, 1.676, -0.056],
          [s * 0.098, 1.635, -0.068],
          [s * 0.072, 1.592, -0.092],
        ],
        rxBase: 0.0038,
        rzBase: 0.0038,
        rxTip: 0.0028,
        rzTip: 0.0028,
        segs: 8,
        radialSegs: 6,
        swatch: 2,
        bone0: BONE.HEAD,
      })
    );
  }

  // 2. Slim Form-Fitting Midnight-Navy Collar + Dual Angled Obsidian Pectoral Plates + 4-Row Abs
  parts.push(
    createCurvedArmorShell({
      radiusXTop: 0.092,
      radiusZTop: 0.094,
      radiusXBot: 0.118,
      radiusZBot: 0.112,
      height: 0.058,
      thickness: 0.014,
      angleStart: -Math.PI * 0.9,
      angleEnd: Math.PI * 0.9,
      yCenter: 1.508,
      zOffset: 0.024,
      swatch: 0,
      bone0: BONE.NECK,
      weight0: 0.55,
      bone1: BONE.SPINE2,
      weight1: 0.45,
    }),
    // Midnight-navy fitted chest frame underneath the dual obsidian pec plates
    createCurvedArmorShell({
      radiusXTop: 0.168,
      radiusZTop: 0.148,
      radiusXBot: 0.150,
      radiusZBot: 0.136,
      height: 0.215,
      thickness: 0.018,
      angleStart: -Math.PI * 0.95,
      angleEnd: Math.PI * 0.95,
      yCenter: 1.385,
      zOffset: 0.020,
      bulge: 0.008,
      swatch: 0, // Deep midnight navy
      bone0: BONE.SPINE2,
      weight0: 0.8,
      bone1: BONE.SPINE1,
      weight1: 0.2,
    })
  );

  // Dual angled matte obsidian pectoral plates (distinctive Cobalt Spectre chest geometry!)
  for (const s of [-1, 1]) {
    parts.push(
      createChamferedPlate({
        w: 0.118,
        h: 0.128,
        d: 0.026,
        pos: [s * 0.072, 1.402, -0.132],
        rot: [-0.08, s * -0.26, s * -0.10],
        taperTop: 0.88,
        taperBot: 0.80,
        archZ: 0.012,
        swatch: 4, // Matte obsidian-black pec plates
        bone0: BONE.SPINE2,
      })
    );
  }

  // 4-row contoured curved stealth abdominal flex-armor shells (sleek body-hugging bands + center seam)
  for (let row = 0; row < 4; row++) {
    const yRow = 1.298 - row * 0.044;
    const boneA = row < 2 ? BONE.SPINE1 : BONE.SPINE;
    const boneB = row < 2 ? BONE.SPINE : BONE.HIPS;
    const w0 = row < 2 ? 0.74 : 0.68;
    const w1 = 1 - w0;
    const radX = 0.148 - row * 0.0055;
    const radZ = 0.132 - row * 0.003;
    // Left and right contoured oblique flex shells wrapping seamlessly around the abdomen
    for (const s of [-1, 1]) {
      parts.push(
        createCurvedArmorShell({
          radiusXTop: radX,
          radiusZTop: radZ,
          radiusXBot: radX - 0.004,
          radiusZBot: radZ - 0.002,
          height: 0.036,
          thickness: 0.013,
          angleStart: s < 0 ? -0.74 : 0.05,
          angleEnd: s < 0 ? -0.05 : 0.74,
          yCenter: yRow,
          zOffset: 0.008 + row * 0.001,
          bulge: 0.005,
          swatch: 4,
          bone0: boneA,
          weight0: w0,
          bone1: boneB,
          weight1: w1,
        })
      );
    }
    // Recessed midnight-navy flank flex collar connecting abdominal shells into the obliques
    parts.push(
      createCurvedArmorShell({
        radiusXTop: radX + 0.004,
        radiusZTop: radZ - 0.004,
        radiusXBot: radX,
        radiusZBot: radZ - 0.006,
        height: 0.030,
        thickness: 0.010,
        angleStart: -1.18,
        angleEnd: 1.18,
        yCenter: yRow - 0.002,
        zOffset: 0.012,
        bulge: 0.002,
        swatch: 0,
        bone0: boneA,
        weight0: w0,
        bone1: boneB,
        weight1: w1,
      })
    );
  }

  // Sleek midnight-navy pelvic contour plate
  parts.push(
    createChamferedPlate({
      w: 0.105,
      h: 0.115,
      d: 0.026,
      pos: [0, 1.032, -0.134],
      rot: [0.08, 0, 0],
      taperTop: 1.05,
      taperBot: 0.48,
      swatch: 0,
      bone0: BONE.HIPS,
    })
  );

  // 3. Slim Curved Navy Shoulder Pauldrons, Sleek Forearm Guards, Contoured Thigh & Shin Shells
  for (const s of [-1, 1]) {
    const isLeft = s < 0;
    const armBone = isLeft ? BONE.L_ARM : BONE.R_ARM;
    const foreBone = isLeft ? BONE.L_FOREARM : BONE.R_FOREARM;
    const thighBone = isLeft ? BONE.L_THIGH : BONE.R_THIGH;
    const shinBone = isLeft ? BONE.L_SHIN : BONE.R_SHIN;

    parts.push(
      // Slim contoured curved midnight-navy shoulder cap
      createCurvedArmorShell({
        radiusXTop: 0.074,
        radiusZTop: 0.080,
        radiusXBot: 0.078,
        radiusZBot: 0.082,
        height: 0.132,
        thickness: 0.012,
        angleStart: isLeft ? -Math.PI * 0.88 : 0.12,
        angleEnd: isLeft ? -0.12 : Math.PI * 0.88,
        yCenter: 1.432,
        xOffset: s * 0.184,
        zOffset: 0.026,
        bulge: 0.008,
        swatch: 0,
        bone0: armBone,
        weight0: 0.85,
        bone1: isLeft ? BONE.L_CLAV : BONE.R_CLAV,
        weight1: 0.15,
      }),
      // Streamlined navy forearm guard
      createCurvedArmorShell({
        radiusXTop: 0.054,
        radiusZTop: 0.058,
        radiusXBot: 0.046,
        radiusZBot: 0.050,
        height: 0.190,
        thickness: 0.010,
        angleStart: isLeft ? -Math.PI * 0.90 : 0.10,
        angleEnd: isLeft ? -0.10 : Math.PI * 0.90,
        yCenter: 1.072,
        xOffset: s * 0.192,
        zOffset: 0.026,
        bulge: 0.005,
        swatch: 0,
        bone0: foreBone,
      }),
      // Streamlined midnight-navy contoured thigh armor shell
      createCurvedArmorShell({
        radiusXTop: 0.100,
        radiusZTop: 0.106,
        radiusXBot: 0.084,
        radiusZBot: 0.088,
        height: 0.285,
        thickness: 0.012,
        angleStart: isLeft ? -Math.PI * 0.85 : -0.45,
        angleEnd: isLeft ? 0.45 : Math.PI * 0.85,
        yCenter: 0.800,
        xOffset: s * 0.098,
        zOffset: -0.002,
        bulge: 0.006,
        swatch: 0,
        bone0: thighBone,
      }),
      // Sleek dark obsidian knee cap
      createCurvedArmorShell({
        radiusXTop: 0.072,
        radiusZTop: 0.078,
        radiusXBot: 0.068,
        radiusZBot: 0.074,
        height: 0.098,
        thickness: 0.012,
        angleStart: -0.82,
        angleEnd: 0.82,
        yCenter: 0.562,
        xOffset: s * 0.098,
        zOffset: -0.014,
        bulge: 0.008,
        swatch: 4,
        bone0: shinBone,
        weight0: 0.85,
        bone1: thighBone,
        weight1: 0.15,
      }),
      // Streamlined midnight-navy shin shell
      createCurvedArmorShell({
        radiusXTop: 0.074,
        radiusZTop: 0.078,
        radiusXBot: 0.062,
        radiusZBot: 0.068,
        height: 0.235,
        thickness: 0.011,
        angleStart: -1.10,
        angleEnd: 1.10,
        yCenter: 0.378,
        xOffset: s * 0.098,
        zOffset: -0.008,
        bulge: 0.005,
        swatch: 0,
        bone0: shinBone,
      })
    );
  }

  // Cobalt Spectre Hero Stealth Tech Micro-Details:
  // Twin angled dorsal recon micro-antennas + optical stealth comms pack + forearm wrist-nav bezel + dual stealth thigh mag holsters
  const cobaltEmissiveParts: SkinnedPartSpec[] = [];
  parts.push(
    createChamferedPlate({
      w: 0.148,
      h: 0.168,
      d: 0.044,
      pos: [0, 1.402, 0.168],
      rot: [0.04, 0, 0],
      taperTop: 0.84,
      taperBot: 0.68,
      swatch: 4, // Matte obsidian stealth comms pack
      bone0: BONE.SPINE2,
    }),
    // Left forearm holographic tactical wrist-nav bezel
    createChamferedPlate({
      w: 0.024,
      h: 0.062,
      d: 0.042,
      pos: [-0.236, 1.074, 0.018],
      rot: [0, 0.12, 0.08],
      swatch: 2,
      bone0: BONE.L_FOREARM,
    })
  );
  cobaltEmissiveParts.push(
    // Crisp cyan sternum recon core micro-slit
    createChamferedPlate({
      w: 0.012,
      h: 0.046,
      d: 0.008,
      pos: [0, 1.402, -0.148],
      rot: [-0.08, 0, 0],
      swatch: 6,
      bone0: BONE.SPINE2,
    }),
    // Left forearm wrist-nav cyan telemetry screen
    createChamferedPlate({
      w: 0.008,
      h: 0.044,
      d: 0.028,
      pos: [-0.246, 1.074, 0.018],
      rot: [0, 0.12, 0.08],
      swatch: 6,
      bone0: BONE.L_FOREARM,
    })
  );
  for (const s of [-1, 1]) {
    parts.push(
      // Twin swept-back aerospace stealth recon antennas behind collar
      createSculptedTubeRibbon({
        points: [
          [s * 0.066, 1.472, 0.158],
          [s * 0.094, 1.568, 0.186],
          [s * 0.106, 1.662, 0.214],
        ],
        rxBase: 0.0065,
        rzBase: 0.0095,
        rxTip: 0.0022,
        rzTip: 0.0032,
        segs: 8,
        radialSegs: 6,
        swatch: 2, // Brushed titanium-blue recon antenna
        bone0: BONE.SPINE2,
      }),
      // Streamlined stealth thigh mag-holster pods
      createChamferedPlate({
        w: 0.026,
        h: 0.138,
        d: 0.068,
        pos: [s * 0.190, 0.818, -0.006],
        rot: [0, s * 0.16, s * -0.04],
        taperTop: 0.96,
        taperBot: 0.82,
        swatch: 4,
        bone0: s < 0 ? BONE.L_THIGH : BONE.R_THIGH,
      })
    );
  }

  // Constructed stealth recon boots, tactical gloves & seamless back armor
  addConstructedTacticalBoots(parts, {
    style: 'cobalt_stealth',
    upperSwatch: 5,
    soleSwatch: 4,
    accentSwatch: 0,
  });
  addTacticalGloveWristAndKnuckleDetail(parts, {
    cuffSwatch: 5,
    knuckleSwatch: 4,
    accentSwatch: 0,
  });
  addSeamlessBackAndJointArmor(parts, {
    primarySwatch: 0,
    secondarySwatch: 4,
    accentSwatch: 2,
    fabricSwatch: 3,
  });

  // Slightly slimmer, sleeker athletic stealth silhouette on torso & thighs (hands/boots 100% locked)
  const bodyGeo = mergeBaseAndParts('cobalt_spectre', parts, (x, y, z, b0) => {
    if (b0 === BONE.SPINE2 || b0 === BONE.SPINE1 || b0 === BONE.SPINE || b0 === BONE.HIPS) {
      return [x * 0.94, y, z * 0.93];
    }
    if (b0 === BONE.L_THIGH || b0 === BONE.R_THIGH) {
      const cx = b0 === BONE.L_THIGH ? -0.098 : 0.098;
      return [cx + (x - cx) * 0.94, y, z * 0.94];
    }
    return [x, y, z];
  });
  const helmetGeo = mergeAuxiliaryParts('COBALT_SPECTRE_SKINNED_HELMET_GEO', helmetParts);
  const visorGeo = mergeAuxiliaryParts('COBALT_SPECTRE_SKINNED_VISOR_GEO', visorParts);
  const emissiveGeo = mergeAuxiliaryParts('COBALT_SPECTRE_SKINNED_EMISSIVE_GEO', cobaltEmissiveParts);
  const helmetEmissiveGeo = mergeAuxiliaryParts(
    'COBALT_SPECTRE_SKINNED_HELMET_EMISSIVE_GEO',
    helmetEmissiveParts
  );

  return {
    bodyGeo,
    helmetGeo,
    visorGeo,
    emissiveGeo,
    helmetEmissiveGeo,
    vertexCount: bodyGeo.attributes.position.count + (helmetGeo?.attributes.position.count ?? 0),
    triangleCount:
      bodyGeo.index!.count / 3 + (helmetGeo?.index ? helmetGeo.index.count / 3 : 0),
  };
}

// ============================================================================
// OPERATOR 3: APEX STRIKER CHASSIS (`crimson_apex`)
// Reference: Athletic aggressive silhouette; sleek dark-charcoal helmet with
// glossy dark curved full-face visor & crimson jaw/ear trim; layered angular
// V-tapered crimson shoulder pauldrons & upper chest chevron harness over dark
// carbon-weave segmented abs; sleek dark forearm vambraces with crimson cuff
// trim; dark front thighs with distinctive crimson outer-thigh plates; matte
// dark knee caps & black/crimson shin greaves.
// ============================================================================
function buildCrimsonApexGeometry(): OperatorSkinnedGeometryBundle {
  const parts: SkinnedPartSpec[] = [];
  const helmetParts: SkinnedPartSpec[] = [];
  const visorParts: SkinnedPartSpec[] = [];

  // 1. Sleek Dark-Charcoal Combat Helmet with Crimson Jaw & Ear Trim (open viewport when VISOR OFF)
  helmetParts.push(
    createLoftedHelmetDome({
      center: [0, 1.655, 0.024],
      rings: [
        [0.146, 0.068, 0.086, 0.088, 0.0],
        [0.118, 0.108, 0.122, 0.126, 0.0],
        [0.065, 0.120, 0.132, 0.136, 0.05],
        [0.004, 0.118, 0.130, 0.132, 0.10],
        [-0.054, 0.104, 0.118, 0.118, 0.16],
        [-0.104, 0.088, 0.098, 0.098, 0.20],
      ],
      segs: 26,
      crestRidge: 0.006,
      faceAperture: { yawHalf: 0.96, ringStart: 2, ringEnd: 5 },
      swatch: 0, // Matte dark charcoal-titanium
      bone0: BONE.HEAD,
    }),
    // Crimson lower jaw / chin trim armor
    createCurvedArmorShell({
      radiusXTop: 0.114,
      radiusZTop: 0.128,
      radiusXBot: 0.096,
      radiusZBot: 0.110,
      height: 0.058,
      thickness: 0.014,
      angleStart: -1.35,
      angleEnd: 1.35,
      yCenter: 1.588,
      zOffset: 0.022,
      bulge: 0.004,
      swatch: 1, // Signature Apex Crimson
      bone0: BONE.HEAD,
    })
  );
  addHelmetInteriorLiner(helmetParts, [0, 1.655, 0.024], 0.114, 0.128);

  // Glossy dark smoked full-face curved visor
  visorParts.push(
    createDoubleCurvedVisor({
      center: [0, 1.648, 0.016],
      radiusX: 0.120,
      radiusY: 0.124,
      radiusZ: 0.136,
      yawSpan: 1.82,
      pitchTop: 0.68,
      pitchBot: -0.58,
      segsU: 20,
      segsV: 14,
      chinTaper: 0.36,
    })
  );

  // Crimson ear-pod side accents
  for (const s of [-1, 1]) {
    helmetParts.push(
      createChamferedPlate({
        w: 0.020,
        h: 0.066,
        d: 0.058,
        pos: [s * 0.120, 1.646, 0.026],
        rot: [0.12, 0, s * -0.08],
        taperTop: 0.85,
        taperBot: 0.92,
        swatch: 1,
        bone0: BONE.HEAD,
      })
    );
  }

  // 2. Angular V-Tapered Crimson Chest Chevron Harness + Central Dark Sternum + Carbon Abs
  parts.push(
    // Dark carbon-charcoal torso base carapace
    createCurvedArmorShell({
      radiusXTop: 0.172,
      radiusZTop: 0.152,
      radiusXBot: 0.152,
      radiusZBot: 0.138,
      height: 0.220,
      thickness: 0.018,
      angleStart: -Math.PI * 0.95,
      angleEnd: Math.PI * 0.95,
      yCenter: 1.385,
      zOffset: 0.020,
      bulge: 0.008,
      swatch: 0,
      bone0: BONE.SPINE2,
      weight0: 0.8,
      bone1: BONE.SPINE1,
      weight1: 0.2,
    }),
    // Central dark sternum plate
    createChamferedPlate({
      w: 0.095,
      h: 0.118,
      d: 0.026,
      pos: [0, 1.382, -0.142],
      rot: [-0.06, 0, 0],
      taperTop: 1.15,
      taperBot: 0.68,
      swatch: 4, // Deep matte charcoal core
      bone0: BONE.SPINE2,
    })
  );

  // Layered angular crimson upper-chest V-chevron & lower rib chevrons (left & right)
  for (const s of [-1, 1]) {
    parts.push(
      // Upper crimson pectoral chevron
      createChamferedPlate({
        w: 0.118,
        h: 0.092,
        d: 0.028,
        pos: [s * 0.088, 1.425, -0.128],
        rot: [-0.08, s * -0.34, s * -0.30],
        taperTop: 1.05,
        taperBot: 0.82,
        swatch: 1, // Apex Crimson
        bone0: BONE.SPINE2,
      }),
      // Lower crimson diagonal rib plate
      createChamferedPlate({
        w: 0.102,
        h: 0.056,
        d: 0.024,
        pos: [s * 0.104, 1.326, -0.118],
        rot: [0.06, s * -0.45, s * 0.34],
        taperTop: 0.92,
        taperBot: 0.72,
        swatch: 1,
        bone0: BONE.SPINE2,
        weight0: 0.65,
        bone1: BONE.SPINE1,
        weight1: 0.35,
      }),
      // Rear crimson shoulder-blade plates
      createChamferedPlate({
        w: 0.106,
        h: 0.128,
        d: 0.024,
        pos: [s * 0.086, 1.418, 0.156],
        rot: [0.06, s * 0.28, s * 0.16],
        taperTop: 1.10,
        taperBot: 0.70,
        swatch: 1,
        bone0: BONE.SPINE2,
      })
    );
  }

  // Segmented carbon-weave abdominal flex armor + sleek crimson-trimmed belt
  for (let row = 0; row < 3; row++) {
    parts.push(
      createCurvedArmorShell({
        radiusXTop: 0.156 - row * 0.005,
        radiusZTop: 0.140 - row * 0.004,
        radiusXBot: 0.150 - row * 0.005,
        radiusZBot: 0.136 - row * 0.004,
        height: 0.040,
        thickness: 0.015,
        angleStart: -0.92,
        angleEnd: 0.92,
        yCenter: 1.258 - row * 0.048,
        zOffset: 0.014,
        bulge: 0.006,
        swatch: 4,
        bone0: row === 0 ? BONE.SPINE1 : BONE.SPINE,
        weight0: 0.72,
        bone1: row === 0 ? BONE.SPINE : BONE.HIPS,
        weight1: 0.28,
      })
    );
  }
  parts.push(
    createCurvedArmorShell({
      radiusXTop: 0.168,
      radiusZTop: 0.146,
      radiusXBot: 0.168,
      radiusZBot: 0.146,
      height: 0.042,
      thickness: 0.016,
      angleStart: -Math.PI,
      angleEnd: Math.PI,
      yCenter: 1.084,
      zOffset: 0.008,
      swatch: 0,
      bone0: BONE.HIPS,
    })
  );

  // 3. Angular Crimson Pauldrons, Dark Forearm Vambraces + Crimson Cuffs, Crimson Outer Thigh Plates, Black/Crimson Greaves
  for (const s of [-1, 1]) {
    const isLeft = s < 0;
    const armBone = isLeft ? BONE.L_ARM : BONE.R_ARM;
    const foreBone = isLeft ? BONE.L_FOREARM : BONE.R_FOREARM;
    const thighBone = isLeft ? BONE.L_THIGH : BONE.R_THIGH;
    const shinBone = isLeft ? BONE.L_SHIN : BONE.R_SHIN;

    parts.push(
      // Angular V-tapered crimson shoulder pauldron
      createCurvedArmorShell({
        radiusXTop: 0.086,
        radiusZTop: 0.092,
        radiusXBot: 0.094,
        radiusZBot: 0.096,
        height: 0.144,
        thickness: 0.018,
        angleStart: isLeft ? -Math.PI * 0.92 : 0.08,
        angleEnd: isLeft ? -0.08 : Math.PI * 0.92,
        yCenter: 1.440,
        xOffset: s * 0.186,
        zOffset: 0.026,
        rollZ: s * -0.16,
        bulge: 0.012,
        ridge: 0.008,
        swatch: 1, // Apex Crimson pauldrons
        bone0: armBone,
        weight0: 0.85,
        bone1: isLeft ? BONE.L_CLAV : BONE.R_CLAV,
        weight1: 0.15,
      }),
      // Sleek dark forearm vambrace + crimson wrist cuff ring
      createCurvedArmorShell({
        radiusXTop: 0.058,
        radiusZTop: 0.062,
        radiusXBot: 0.050,
        radiusZBot: 0.054,
        height: 0.185,
        thickness: 0.012,
        angleStart: isLeft ? -Math.PI * 0.94 : 0.06,
        angleEnd: isLeft ? -0.06 : Math.PI * 0.94,
        yCenter: 1.076,
        xOffset: s * 0.192,
        zOffset: 0.026,
        swatch: 0,
        bone0: foreBone,
      }),
      createCurvedArmorShell({
        radiusXTop: 0.052,
        radiusZTop: 0.056,
        radiusXBot: 0.050,
        radiusZBot: 0.054,
        height: 0.028,
        thickness: 0.013,
        angleStart: -Math.PI,
        angleEnd: Math.PI,
        yCenter: 0.978,
        xOffset: s * 0.192,
        zOffset: 0.026,
        swatch: 1, // Crimson wrist cuff
        bone0: foreBone,
      }),
      // Angular dark front thigh armor
      createCurvedArmorShell({
        radiusXTop: 0.104,
        radiusZTop: 0.110,
        radiusXBot: 0.088,
        radiusZBot: 0.094,
        height: 0.270,
        thickness: 0.014,
        angleStart: -0.78,
        angleEnd: 0.78,
        yCenter: 0.802,
        xOffset: s * 0.098,
        zOffset: -0.004,
        bulge: 0.008,
        swatch: 0,
        bone0: thighBone,
      }),
      // Distinctive Crimson outer-thigh angular speed plate
      createChamferedPlate({
        w: 0.032,
        h: 0.250,
        d: 0.098,
        pos: [s * 0.194, 0.804, -0.008],
        rot: [0, s * 0.18, s * -0.06],
        taperTop: 1.08,
        taperBot: 0.76,
        swatch: 1, // Apex Crimson outer thigh plate
        bone0: thighBone,
      }),
      // Matte dark knee cap
      createCurvedArmorShell({
        radiusXTop: 0.076,
        radiusZTop: 0.084,
        radiusXBot: 0.070,
        radiusZBot: 0.078,
        height: 0.102,
        thickness: 0.015,
        angleStart: -0.88,
        angleEnd: 0.88,
        yCenter: 0.562,
        xOffset: s * 0.098,
        zOffset: -0.014,
        bulge: 0.010,
        swatch: 4,
        bone0: shinBone,
        weight0: 0.85,
        bone1: thighBone,
        weight1: 0.15,
      }),
      // Sculpted black shin greave + crimson upper/outer accent trim
      createCurvedArmorShell({
        radiusXTop: 0.078,
        radiusZTop: 0.084,
        radiusXBot: 0.064,
        radiusZBot: 0.070,
        height: 0.240,
        thickness: 0.013,
        angleStart: -1.08,
        angleEnd: 1.08,
        yCenter: 0.376,
        xOffset: s * 0.098,
        zOffset: -0.008,
        bulge: 0.006,
        swatch: 0,
        bone0: shinBone,
      }),
      createCurvedArmorShell({
        radiusXTop: 0.081,
        radiusZTop: 0.086,
        radiusXBot: 0.076,
        radiusZBot: 0.080,
        height: 0.038,
        thickness: 0.014,
        angleStart: isLeft ? -Math.PI * 0.82 : 0.18,
        angleEnd: isLeft ? -0.18 : Math.PI * 0.82,
        yCenter: 0.478,
        xOffset: s * 0.098,
        zOffset: -0.006,
        swatch: 1, // Crimson upper shin collar
        bone0: shinBone,
      })
    );
  }

  // Apex Striker Hero Aero-Chassis Micro-Details:
  // Twin aerodynamic dorsal booster cowls + machined titanium clavicle clasps + tactical hip mag-pouches + subtle crimson chest core
  const apexEmissiveParts: SkinnedPartSpec[] = [];
  for (const s of [-1, 1]) {
    parts.push(
      // Swept dorsal aero-booster fin cowls on upper back
      createChamferedPlate({
        w: 0.042,
        h: 0.165,
        d: 0.068,
        pos: [s * 0.072, 1.438, 0.184],
        rot: [0.18, s * 0.20, s * -0.18],
        taperTop: 0.62,
        taperBot: 1.12,
        swatch: 1, // Apex Crimson aero fin
        bone0: BONE.SPINE2,
      }),
      // Machined titanium clavicle harness clasps framing sternum
      createChamferedPlate({
        w: 0.036,
        h: 0.022,
        d: 0.022,
        pos: [s * 0.088, 1.494, -0.096],
        rot: [0.42, s * -0.22, s * -0.18],
        swatch: 2, // Brushed titanium fastener
        bone0: BONE.SPINE2,
      }),
      // Tactical angled mag-pouch rigs on waist belt flanks
      createChamferedPlate({
        w: 0.048,
        h: 0.078,
        d: 0.032,
        pos: [s * 0.148, 1.084, -0.082],
        rot: [0, s * -0.68, 0],
        taperTop: 0.94,
        taperBot: 0.90,
        swatch: 4,
        bone0: BONE.HIPS,
      })
    );
  }
  apexEmissiveParts.push(
    // Subtle restrained crimson sternum V-core indicator
    createChamferedPlate({
      w: 0.032,
      h: 0.008,
      d: 0.008,
      pos: [0, 1.388, -0.156],
      rot: [-0.06, 0, 0],
      swatch: 6,
      bone0: BONE.SPINE2,
    })
  );

  // Constructed athletic combat boots, gloves & seamless back armor
  addConstructedTacticalBoots(parts, {
    style: 'crimson_athletic',
    upperSwatch: 5,
    soleSwatch: 4,
    accentSwatch: 1,
  });
  addTacticalGloveWristAndKnuckleDetail(parts, {
    cuffSwatch: 5,
    knuckleSwatch: 0,
    accentSwatch: 1,
  });
  addSeamlessBackAndJointArmor(parts, {
    primarySwatch: 0,
    secondarySwatch: 4,
    accentSwatch: 1,
    fabricSwatch: 3,
  });

  // Athletic V-taper silhouette
  const bodyGeo = mergeBaseAndParts('crimson_apex', parts, (x, y, z, b0) => {
    if (b0 === BONE.SPINE || b0 === BONE.HIPS) {
      return [x * 0.95, y, z * 0.94];
    }
    return [x, y, z];
  });
  const helmetGeo = mergeAuxiliaryParts('CRIMSON_APEX_SKINNED_HELMET_GEO', helmetParts);
  const visorGeo = mergeAuxiliaryParts('CRIMSON_APEX_SKINNED_VISOR_GEO', visorParts);
  const emissiveGeo = mergeAuxiliaryParts('CRIMSON_APEX_SKINNED_EMISSIVE_GEO', apexEmissiveParts);

  return {
    bodyGeo,
    helmetGeo,
    visorGeo,
    emissiveGeo,
    helmetEmissiveGeo: null,
    vertexCount: bodyGeo.attributes.position.count + (helmetGeo?.attributes.position.count ?? 0),
    triangleCount:
      bodyGeo.index!.count / 3 + (helmetGeo?.index ? helmetGeo.index.count / 3 : 0),
  };
}

// ============================================================================
// OPERATOR 4: CYBER-RONIN 1999 [ANIMATED] (`cyber_ronin`)
// Reference: Iconic futuristic Kabuto samurai helmet (deep-purple dome, brushed
// metallic silver crescent Maedate crest, flared Fukigaeshi ear wings with
// magenta square runes, layered Shikoro neck guard, dark faceplate with sharp
// glowing magenta V optic slit); layered violet Do chest cuirass with cyan/teal
// piping & gorget; 3-tier lamellar Sode shoulder guards; black braided Obi sash;
// 4 articulated Kusazuri waist/thigh tasset panels weighted to dedicated
// accessory bones 53..56 (zero thigh penetration!); Kote bracers, Suneate
// greaves, split-toe cyber-tabi footwear.
// ============================================================================
function buildCyberRoninGeometry(): OperatorSkinnedGeometryBundle {
  const parts: SkinnedPartSpec[] = [];
  const helmetParts: SkinnedPartSpec[] = [];
  const visorParts: SkinnedPartSpec[] = [];
  const emissiveParts: SkinnedPartSpec[] = [];
  const helmetEmissiveParts: SkinnedPartSpec[] = [];

  // 1. Futuristic Samurai Kabuto Helmet (deep-purple dome + 3-tier Shikoro neck guard; open front when VISOR/MENPO OFF)
  helmetParts.push(
    createLoftedHelmetDome({
      center: [0, 1.662, 0.024],
      rings: [
        [0.146, 0.072, 0.090, 0.094, 0.0],
        [0.118, 0.112, 0.128, 0.136, 0.0],
        [0.068, 0.126, 0.142, 0.150, 0.04],
        [0.012, 0.122, 0.136, 0.144, 0.10],
        [-0.044, 0.104, 0.116, 0.120, 0.18],
        [-0.098, 0.088, 0.098, 0.098, 0.22],
      ],
      segs: 26,
      crestRidge: 0.010,
      browDrop: 0.016,
      faceAperture: { yawHalf: 1.02, ringStart: 2, ringEnd: 5 },
      swatch: 0, // Deep synth-violet samurai armor
      bone0: BONE.HEAD,
    }),
    // Front Mabizashi Kabuto brow visor brim with cyan edge
    createCurvedArmorShell({
      radiusXTop: 0.124,
      radiusZTop: 0.144,
      radiusXBot: 0.136,
      radiusZBot: 0.164,
      height: 0.032,
      thickness: 0.010,
      angleStart: -1.18,
      angleEnd: 1.18,
      yCenter: 1.696,
      zOffset: 0.020,
      pitchX: 0.16,
      swatch: 0,
      bone0: BONE.HEAD,
    }),
    createCurvedArmorShell({
      radiusXTop: 0.136,
      radiusZTop: 0.163,
      radiusXBot: 0.138,
      radiusZBot: 0.166,
      height: 0.008,
      thickness: 0.009,
      angleStart: -1.18,
      angleEnd: 1.18,
      yCenter: 1.682,
      zOffset: 0.019,
      pitchX: 0.16,
      swatch: 6, // Turquoise/cyan metallic piping
      bone0: BONE.HEAD,
    })
  );
  addHelmetInteriorLiner(helmetParts, [0, 1.662, 0.024], 0.118, 0.134);

  // Dark angular Menpo tactical faceplate (toggleable via VISOR ON / OFF!)
  visorParts.push(
    createCurvedArmorShell({
      radiusXTop: 0.106,
      radiusZTop: 0.128,
      radiusXBot: 0.086,
      radiusZBot: 0.108,
      height: 0.108,
      thickness: 0.016,
      angleStart: -1.05,
      angleEnd: 1.05,
      yCenter: 1.620,
      zOffset: 0.020,
      bulge: 0.008,
      ridge: 0.010,
      swatch: 4, // Dark obsidian faceplate
      bone0: BONE.HEAD,
    })
  );

  // 3-tier layered Shikoro Kabuto neck guard flaring outward on sides & back
  for (let tier = 0; tier < 3; tier++) {
    const rScale = 1 + tier * 0.10;
    helmetParts.push(
      createCurvedArmorShell({
        radiusXTop: 0.124 * rScale,
        radiusZTop: 0.138 * rScale,
        radiusXBot: 0.138 * rScale,
        radiusZBot: 0.152 * rScale,
        height: 0.034,
        thickness: 0.010,
        angleStart: 1.25,
        angleEnd: Math.PI * 2 - 1.25,
        yCenter: 1.634 - tier * 0.030,
        zOffset: 0.026,
        swatch: tier === 2 ? 6 : 0, // Bottom edge cyan trim
        bone0: BONE.HEAD,
      })
    );
  }

  // Brushed metallic silver Crescent Maedate Forehead Crest (Iconic silhouette!)
  for (const s of [-1, 1]) {
    helmetParts.push(
      createSculptedTubeRibbon({
        points: [
          [s * 0.012, 1.724, -0.130],
          [s * 0.044, 1.758, -0.134],
          [s * 0.072, 1.816, -0.126],
          [s * 0.082, 1.882, -0.112],
          [s * 0.068, 1.936, -0.100],
        ],
        rxBase: 0.017,
        rzBase: 0.006,
        rxTip: 0.0025,
        rzTip: 0.002,
        segs: 14,
        radialSegs: 6,
        midBulge: 0.25,
        swatch: 2, // Brushed metallic silver
        bone0: BONE.HEAD,
      }),
      // Flared Fukigaeshi Kabuto ear wings
      createChamferedPlate({
        w: 0.056,
        h: 0.068,
        d: 0.014,
        pos: [s * 0.138, 1.698, -0.026],
        rot: [-0.14, s * -0.58, s * -0.42],
        taperTop: 1.10,
        taperBot: 0.85,
        swatch: 0,
        bone0: BONE.HEAD,
      })
    );
    // Glowing magenta square rune on each Fukigaeshi ear wing + sharp magenta V optic slit (helmet emissives)
    helmetEmissiveParts.push(
      createChamferedPlate({
        w: 0.018,
        h: 0.018,
        d: 0.008,
        pos: [s * 0.146, 1.702, -0.035],
        rot: [-0.14, s * -0.58, s * -0.42],
        swatch: 1,
        bone0: BONE.HEAD,
      }),
      // Left/Right arms of the sharp glowing magenta V optic visor slit
      createSculptedTubeRibbon({
        points: [
          [s * 0.066, 1.662, -0.106],
          [s * 0.038, 1.652, -0.126],
          [s * 0.010, 1.630, -0.136],
        ],
        rxBase: 0.0055,
        rzBase: 0.0045,
        rxTip: 0.0042,
        rzTip: 0.004,
        segs: 8,
        radialSegs: 6,
        swatch: 1,
        bone0: BONE.HEAD,
      }),
      // Cheek micro-optic dot
      createContouredCylinder({
        rTop: 0.006,
        rBot: 0.006,
        height: 0.006,
        pos: [s * 0.044, 1.594, -0.118],
        rot: [Math.PI / 2, s * -0.32, 0],
        segs: 8,
        swatch: 1,
        bone0: BONE.HEAD,
      })
    );
  }
  // Silver forehead crest medallion boss
  helmetParts.push(
    createContouredCylinder({
      rTop: 0.024,
      rBot: 0.028,
      height: 0.016,
      pos: [0, 1.744, -0.128],
      rot: [Math.PI / 2 - 0.18, 0, 0],
      segs: 12,
      swatch: 2,
      bone0: BONE.HEAD,
    })
  );

  // 2. Layered Deep-Violet Do Chest Cuirass with Turquoise/Cyan Piping & Collar Gorget
  parts.push(
    // Turquoise/cyan collar gorget (matches ref bright teal collar guard)
    createCurvedArmorShell({
      radiusXTop: 0.112,
      radiusZTop: 0.114,
      radiusXBot: 0.134,
      radiusZBot: 0.132,
      height: 0.056,
      thickness: 0.018,
      angleStart: -1.15,
      angleEnd: 1.15,
      yCenter: 1.498,
      zOffset: 0.018,
      bulge: 0.008,
      swatch: 6, // Cyan-teal metallic gorget
      bone0: BONE.SPINE2,
      weight0: 0.72,
      bone1: BONE.NECK,
      weight1: 0.28,
    }),
    // Deep-violet sculpted Do upper chest cuirass
    createCurvedArmorShell({
      radiusXTop: 0.178,
      radiusZTop: 0.158,
      radiusXBot: 0.166,
      radiusZBot: 0.150,
      height: 0.178,
      thickness: 0.024,
      angleStart: -Math.PI * 0.92,
      angleEnd: Math.PI * 0.92,
      yCenter: 1.402,
      zOffset: 0.020,
      bulge: 0.014,
      ridge: 0.008,
      swatch: 0, // Deep violet lacquer armor
      bone0: BONE.SPINE2,
      weight0: 0.8,
      bone1: BONE.SPINE1,
      weight1: 0.2,
    }),
    // Turquoise/cyan metallic edge trim band framing Do cuirass
    createCurvedArmorShell({
      radiusXTop: 0.182,
      radiusZTop: 0.163,
      radiusXBot: 0.179,
      radiusZBot: 0.160,
      height: 0.016,
      thickness: 0.014,
      angleStart: -1.18,
      angleEnd: 1.18,
      yCenter: 1.474,
      zOffset: 0.020,
      swatch: 6,
      bone0: BONE.SPINE2,
    }),
    createCurvedArmorShell({
      radiusXTop: 0.172,
      radiusZTop: 0.156,
      radiusXBot: 0.170,
      radiusZBot: 0.154,
      height: 0.015,
      thickness: 0.014,
      angleStart: -1.14,
      angleEnd: 1.14,
      yCenter: 1.322,
      zOffset: 0.018,
      swatch: 6,
      bone0: BONE.SPINE1,
    }),
    // Dark lower abdominal lamellar armor plates
    createCurvedArmorShell({
      radiusXTop: 0.162,
      radiusZTop: 0.146,
      radiusXBot: 0.156,
      radiusZBot: 0.142,
      height: 0.135,
      thickness: 0.018,
      angleStart: -1.02,
      angleEnd: 1.02,
      yCenter: 1.242,
      zOffset: 0.014,
      bulge: 0.006,
      swatch: 4,
      bone0: BONE.SPINE1,
      weight0: 0.55,
      bone1: BONE.SPINE,
      weight1: 0.45,
    })
  );

  // Subtle magenta horizontal chest micro-slit
  emissiveParts.push(
    createChamferedPlate({
      w: 0.054,
      h: 0.007,
      d: 0.008,
      pos: [0, 1.348, -0.154],
      swatch: 1,
      bone0: BONE.SPINE2,
    })
  );

  // Traditional Black Braided Obi Waist Sash + Front Knot
  parts.push(
    createCurvedArmorShell({
      radiusXTop: 0.178,
      radiusZTop: 0.156,
      radiusXBot: 0.184,
      radiusZBot: 0.162,
      height: 0.084,
      thickness: 0.026,
      angleStart: -Math.PI,
      angleEnd: Math.PI,
      yCenter: 1.102,
      zOffset: 0.006,
      bulge: 0.010,
      swatch: 5, // Matte black braided obi cloth
      bone0: BONE.HIPS,
    }),
    createChamferedPlate({
      w: 0.088,
      h: 0.064,
      d: 0.044,
      pos: [-0.018, 1.094, -0.164],
      rot: [0.06, -0.12, 0.14],
      swatch: 5,
      bone0: BONE.HIPS,
    })
  );

  // 3. FOUR ARTICULATED KUSAZURI WAIST/THIGH TASSET PANELS
  // Weighted to dedicated accessory bones 53..56 (TASSET_FRONT, LEFT, RIGHT, BACK)
  // so CharacterAnimator dynamically flares them outward with zero thigh clipping!
  const kusazuriSpecs: Array<{
    bone: number;
    angleStart: number;
    angleEnd: number;
    radX: number;
    radZ: number;
  }> = [
    { bone: BONE.TASSET_FRONT, angleStart: -0.52, angleEnd: 0.52, radX: 0.194, radZ: 0.178 },
    { bone: BONE.TASSET_LEFT, angleStart: -Math.PI * 0.78, angleEnd: -0.62, radX: 0.214, radZ: 0.184 },
    { bone: BONE.TASSET_RIGHT, angleStart: 0.62, angleEnd: Math.PI * 0.78, radX: 0.214, radZ: 0.184 },
    { bone: BONE.TASSET_BACK, angleStart: Math.PI - 0.58, angleEnd: Math.PI + 0.58, radX: 0.196, radZ: 0.178 },
  ];

  for (const ks of kusazuriSpecs) {
    // 4 overlapping lamellar rows hanging from y=1.02 down to y=0.75 (flaring gracefully outward)
    for (let tier = 0; tier < 4; tier++) {
      const yTop = 1.018 - tier * 0.062;
      const flareTop = 1 + tier * 0.055;
      const flareBot = 1 + (tier + 1) * 0.055;
      const tassetW = tier === 0 ? 0.55 : 0.92; // Smooth blend from hips at top hinge to full tasset bone below
      parts.push(
        createCurvedArmorShell({
          radiusXTop: ks.radX * flareTop,
          radiusZTop: ks.radZ * flareTop,
          radiusXBot: ks.radX * flareBot,
          radiusZBot: ks.radZ * flareBot,
          height: 0.056,
          thickness: 0.014,
          angleStart: ks.angleStart,
          angleEnd: ks.angleEnd,
          yCenter: yTop - 0.028,
          zOffset: 0.002,
          segs: 10,
          rows: 2,
          swatch: 0, // Deep violet Kusazuri lamellar plate
          bone0: ks.bone,
          weight0: tassetW,
          bone1: BONE.HIPS,
          weight1: 1 - tassetW,
        }),
        // Turquoise/cyan trim piping strip along bottom edge of each Kusazuri tier
        createCurvedArmorShell({
          radiusXTop: ks.radX * flareBot + 0.002,
          radiusZTop: ks.radZ * flareBot + 0.002,
          radiusXBot: ks.radX * flareBot + 0.003,
          radiusZBot: ks.radZ * flareBot + 0.003,
          height: 0.011,
          thickness: 0.013,
          angleStart: ks.angleStart,
          angleEnd: ks.angleEnd,
          yCenter: yTop - 0.056,
          zOffset: 0.002,
          segs: 10,
          rows: 1,
          swatch: 6, // Cyan-teal border
          bone0: ks.bone,
          weight0: tassetW,
          bone1: BONE.HIPS,
          weight1: 1 - tassetW,
        })
      );
    }
  }

  // 4. 3-Tier Lamellar Sode Shoulder Guards, Kote Forearm Bracers, Suneate Knee & Shin Greaves
  for (const s of [-1, 1]) {
    const isLeft = s < 0;
    const armBone = isLeft ? BONE.L_ARM : BONE.R_ARM;
    const foreBone = isLeft ? BONE.L_FOREARM : BONE.R_FOREARM;
    const thighBone = isLeft ? BONE.L_THIGH : BONE.R_THIGH;
    const shinBone = isLeft ? BONE.L_SHIN : BONE.R_SHIN;

    // 3-tier lamellar Sode shoulder plates with cyan borders
    for (let tier = 0; tier < 3; tier++) {
      const ySode = 1.472 - tier * 0.056;
      const rx = 0.088 + tier * 0.008;
      const rz = 0.098 + tier * 0.008;
      parts.push(
        createCurvedArmorShell({
          radiusXTop: rx,
          radiusZTop: rz,
          radiusXBot: rx + 0.008,
          radiusZBot: rz + 0.008,
          height: 0.048,
          thickness: 0.015,
          angleStart: isLeft ? -Math.PI * 0.94 : 0.06,
          angleEnd: isLeft ? -0.06 : Math.PI * 0.94,
          yCenter: ySode,
          xOffset: s * (0.184 + tier * 0.008),
          zOffset: 0.026,
          rollZ: s * -0.14,
          swatch: 0,
          bone0: armBone,
          weight0: tier === 0 ? 0.8 : 0.95,
          bone1: isLeft ? BONE.L_CLAV : BONE.R_CLAV,
          weight1: tier === 0 ? 0.2 : 0.05,
        }),
        createCurvedArmorShell({
          radiusXTop: rx + 0.008,
          radiusZTop: rz + 0.008,
          radiusXBot: rx + 0.009,
          radiusZBot: rz + 0.009,
          height: 0.010,
          thickness: 0.014,
          angleStart: isLeft ? -Math.PI * 0.94 : 0.06,
          angleEnd: isLeft ? -0.06 : Math.PI * 0.94,
          yCenter: ySode - 0.024,
          xOffset: s * (0.184 + tier * 0.008),
          zOffset: 0.026,
          rollZ: s * -0.14,
          swatch: 6, // Cyan piping
          bone0: armBone,
        })
      );
    }

    // Violet/cyan Kote forearm bracer
    parts.push(
      createCurvedArmorShell({
        radiusXTop: 0.062,
        radiusZTop: 0.066,
        radiusXBot: 0.052,
        radiusZBot: 0.056,
        height: 0.192,
        thickness: 0.014,
        angleStart: isLeft ? -Math.PI * 0.95 : 0.05,
        angleEnd: isLeft ? -0.05 : Math.PI * 0.95,
        yCenter: 1.074,
        xOffset: s * 0.192,
        zOffset: 0.026,
        swatch: 0,
        bone0: foreBone,
      }),
      createCurvedArmorShell({
        radiusXTop: 0.064,
        radiusZTop: 0.068,
        radiusXBot: 0.064,
        radiusZBot: 0.068,
        height: 0.014,
        thickness: 0.014,
        angleStart: -Math.PI,
        angleEnd: Math.PI,
        yCenter: 1.158,
        xOffset: s * 0.192,
        zOffset: 0.026,
        swatch: 6,
        bone0: foreBone,
      }),
      createCurvedArmorShell({
        radiusXTop: 0.054,
        radiusZTop: 0.058,
        radiusXBot: 0.054,
        radiusZBot: 0.058,
        height: 0.014,
        thickness: 0.014,
        angleStart: -Math.PI,
        angleEnd: Math.PI,
        yCenter: 0.986,
        xOffset: s * 0.192,
        zOffset: 0.026,
        swatch: 6,
        bone0: foreBone,
      }),
      // Suneate violet/cyan knee cap & shin greave
      createCurvedArmorShell({
        radiusXTop: 0.082,
        radiusZTop: 0.088,
        radiusXBot: 0.074,
        radiusZBot: 0.080,
        height: 0.098,
        thickness: 0.016,
        angleStart: -0.92,
        angleEnd: 0.92,
        yCenter: 0.566,
        xOffset: s * 0.098,
        zOffset: -0.014,
        bulge: 0.010,
        swatch: 0,
        bone0: shinBone,
        weight0: 0.85,
        bone1: thighBone,
        weight1: 0.15,
      }),
      createCurvedArmorShell({
        radiusXTop: 0.080,
        radiusZTop: 0.084,
        radiusXBot: 0.064,
        radiusZBot: 0.070,
        height: 0.255,
        thickness: 0.015,
        angleStart: -1.16,
        angleEnd: 1.16,
        yCenter: 0.376,
        xOffset: s * 0.098,
        zOffset: -0.008,
        bulge: 0.006,
        swatch: 0,
        bone0: shinBone,
      }),
      createCurvedArmorShell({
        radiusXTop: 0.082,
        radiusZTop: 0.086,
        radiusXBot: 0.080,
        radiusZBot: 0.084,
        height: 0.018,
        thickness: 0.016,
        angleStart: -1.18,
        angleEnd: 1.18,
        yCenter: 0.496,
        xOffset: s * 0.098,
        zOffset: -0.008,
        swatch: 6, // Cyan Suneate upper collar
        bone0: shinBone,
      }),
      createCurvedArmorShell({
        radiusXTop: 0.066,
        radiusZTop: 0.072,
        radiusXBot: 0.064,
        radiusZBot: 0.070,
        height: 0.018,
        thickness: 0.015,
        angleStart: -1.25,
        angleEnd: 1.25,
        yCenter: 0.254,
        xOffset: s * 0.098,
        zOffset: -0.005,
        swatch: 6, // Cyan ankle strap above cyber-tabi
        bone0: shinBone,
      })
    );
  }

  // 5. Cyber-Ronin Iconic Dorsal Slung Cyber-Katana (Saya Scabbard + Brushed Silver Tsuba + Braided Tsuka Hilt) + Dorsal Synth Power Core
  parts.push(
    // Lacquered deep-violet/obsidian curved katana scabbard (saya) angled across backplate
    createSculptedTubeRibbon({
      points: [
        [-0.145, 1.505, 0.178],
        [-0.042, 1.385, 0.184],
        [0.068, 1.258, 0.186],
        [0.176, 1.118, 0.182],
      ],
      rxBase: 0.015,
      rzBase: 0.022,
      rxTip: 0.013,
      rzTip: 0.019,
      segs: 12,
      radialSegs: 8,
      swatch: 4, // Deep obsidian lacquered saya
      bone0: BONE.SPINE2,
      weight0: 0.78,
      bone1: BONE.SPINE1,
      weight1: 0.22,
    }),
    // Brushed metallic silver Tsuba handguard disc
    createContouredCylinder({
      rTop: 0.036,
      rBot: 0.036,
      height: 0.010,
      pos: [-0.158, 1.520, 0.176],
      rot: [0.12, 0.15, 0.72],
      segs: 14,
      swatch: 2, // Brushed silver Tsuba
      bone0: BONE.SPINE2,
    }),
    // Braided black/cyan Tsuka katana hilt rising cleanly behind left shoulder
    createSculptedTubeRibbon({
      points: [
        [-0.162, 1.525, 0.175],
        [-0.220, 1.592, 0.170],
        [-0.278, 1.662, 0.164],
      ],
      rxBase: 0.014,
      rzBase: 0.018,
      rxTip: 0.013,
      rzTip: 0.017,
      segs: 8,
      radialSegs: 8,
      swatch: 5, // Braided silk Tsuka-ito wrap
      bone0: BONE.SPINE2,
    }),
    // Cyan metallic Kashira pommel cap
    createContouredCylinder({
      rTop: 0.016,
      rBot: 0.016,
      height: 0.018,
      pos: [-0.284, 1.670, 0.163],
      rot: [0.12, 0.15, 0.72],
      segs: 10,
      swatch: 6,
      bone0: BONE.SPINE2,
    })
  );
  // Glowing magenta synth-energy spine core strip along dorsal scabbard rail
  emissiveParts.push(
    createSculptedTubeRibbon({
      points: [
        [-0.128, 1.488, 0.196],
        [-0.028, 1.372, 0.202],
        [0.080, 1.244, 0.204],
      ],
      rxBase: 0.0042,
      rzBase: 0.0042,
      rxTip: 0.0032,
      rzTip: 0.0032,
      segs: 10,
      radialSegs: 6,
      swatch: 1,
      bone0: BONE.SPINE2,
      weight0: 0.78,
      bone1: BONE.SPINE1,
      weight1: 0.22,
    })
  );

  // Constructed split-toe cyber-tabi boots, kote gloves & seamless back armor
  addConstructedTacticalBoots(parts, {
    style: 'cyber_tabi',
    upperSwatch: 4,
    soleSwatch: 5,
    accentSwatch: 6,
  });
  addTacticalGloveWristAndKnuckleDetail(parts, {
    cuffSwatch: 5,
    knuckleSwatch: 0,
    accentSwatch: 6,
  });
  addSeamlessBackAndJointArmor(parts, {
    primarySwatch: 0,
    secondarySwatch: 4,
    accentSwatch: 6,
    fabricSwatch: 3,
  });

  // Slight hakama-inspired drape fullness on thighs
  const bodyGeo = mergeBaseAndParts('cyber_ronin', parts, (x, y, z, b0) => {
    if (b0 === BONE.L_THIGH || b0 === BONE.R_THIGH) {
      const cx = b0 === BONE.L_THIGH ? -0.098 : 0.098;
      return [cx + (x - cx) * 1.07, y, z * 1.06];
    }
    return [x, y, z];
  });
  const helmetGeo = mergeAuxiliaryParts('CYBER_RONIN_SKINNED_HELMET_GEO', helmetParts);
  const visorGeo = mergeAuxiliaryParts('CYBER_RONIN_SKINNED_VISOR_GEO', visorParts);
  const emissiveGeo = mergeAuxiliaryParts('CYBER_RONIN_SKINNED_EMISSIVE_GEO', emissiveParts);
  const helmetEmissiveGeo = mergeAuxiliaryParts(
    'CYBER_RONIN_SKINNED_HELMET_EMISSIVE_GEO',
    helmetEmissiveParts
  );

  return {
    bodyGeo,
    helmetGeo,
    visorGeo,
    emissiveGeo,
    helmetEmissiveGeo,
    vertexCount: bodyGeo.attributes.position.count + (helmetGeo?.attributes.position.count ?? 0),
    triangleCount:
      bodyGeo.index!.count / 3 + (helmetGeo?.index ? helmetGeo.index.count / 3 : 0),
  };
}

// ============================================================================
// OPERATOR 5: BIO-VIPER OPERATIVE [ANIMATED] (`bio_viper`)
// Reference: Sculpted organic-biomechanical deep emerald-green exoskeleton
// helmet with recessed dark visor slit & contoured brow/jaw; anatomically
// contoured emerald muscle-plate carapace over dark sinewy undersuit channels;
// restrained bright lime-emerald bioluminescent capillary veins tracing collar,
// chest flanks, ribs, forearm outer edges, outer thighs, shins & boot insteps;
// smooth sculpted emerald deltoids, reinforced forearms, contoured emerald
// thigh/calf greaves, dark boots with emerald instep pods.
// ============================================================================
function buildBioViperGeometry(): OperatorSkinnedGeometryBundle {
  const parts: SkinnedPartSpec[] = [];
  const helmetParts: SkinnedPartSpec[] = [];
  const visorParts: SkinnedPartSpec[] = [];
  const emissiveParts: SkinnedPartSpec[] = [];
  const helmetEmissiveParts: SkinnedPartSpec[] = [];

  // 1. Sculpted Organic-Biomechanical Deep Emerald Exoskeleton Helmet (open front when VISOR OFF)
  helmetParts.push(
    createLoftedHelmetDome({
      center: [0, 1.652, 0.025],
      rings: [
        [0.144, 0.068, 0.088, 0.090, 0.0],
        [0.116, 0.106, 0.124, 0.128, 0.0],
        [0.064, 0.118, 0.132, 0.136, 0.06],
        [0.004, 0.112, 0.126, 0.128, 0.14],
        [-0.052, 0.096, 0.114, 0.112, 0.22],
        [-0.102, 0.082, 0.094, 0.094, 0.25],
      ],
      segs: 28,
      crestRidge: 0.010,
      browDrop: 0.020,
      faceAperture: { yawHalf: 0.94, ringStart: 2, ringEnd: 5 },
      swatch: 0, // Deep emerald biomechanical carapace
      bone0: BONE.HEAD,
    }),
    // Sculpted organic jaw/mandible carapace
    createCurvedArmorShell({
      radiusXTop: 0.104,
      radiusZTop: 0.122,
      radiusXBot: 0.082,
      radiusZBot: 0.106,
      height: 0.064,
      thickness: 0.016,
      angleStart: -1.18,
      angleEnd: 1.18,
      yCenter: 1.588,
      zOffset: 0.022,
      bulge: 0.010,
      ridge: 0.008,
      swatch: 0,
      bone0: BONE.HEAD,
    })
  );
  addHelmetInteriorLiner(helmetParts, [0, 1.652, 0.025], 0.112, 0.126);

  // Recessed dark biomechanical visor slit (smooth curved dark lens)
  visorParts.push(
    createDoubleCurvedVisor({
      center: [0, 1.652, 0.020],
      radiusX: 0.116,
      radiusY: 0.118,
      radiusZ: 0.132,
      yawSpan: 1.62,
      pitchTop: 0.42,
      pitchBot: -0.34,
      segsU: 18,
      segsV: 10,
      chinTaper: 0.44,
    })
  );

  // Restrained lime-emerald temple capillary traces on helmet (helmet emissive)
  for (const s of [-1, 1]) {
    helmetEmissiveParts.push(
      createSculptedTubeRibbon({
        points: [
          [s * 0.082, 1.712, -0.062],
          [s * 0.102, 1.662, -0.052],
          [s * 0.072, 1.608, -0.088],
        ],
        rxBase: 0.0036,
        rzBase: 0.0036,
        rxTip: 0.0024,
        rzTip: 0.0024,
        segs: 8,
        radialSegs: 6,
        swatch: 1,
        bone0: BONE.HEAD,
      })
    );
  }

  // 2. Anatomically Contoured Biomechanical Emerald Muscle-Plate Carapace (Pecs, Serratus, Abs, Pelvis)
  for (const s of [-1, 1]) {
    parts.push(
      // Sculpted organic emerald pectoral muscle plate
      createCurvedArmorShell({
        radiusXTop: 0.168,
        radiusZTop: 0.152,
        radiusXBot: 0.162,
        radiusZBot: 0.148,
        height: 0.132,
        thickness: 0.022,
        angleStart: s < 0 ? -1.16 : 0.08,
        angleEnd: s < 0 ? -0.08 : 1.16,
        yCenter: 1.404,
        zOffset: 0.022,
        bulge: 0.018,
        segs: 12,
        rows: 4,
        swatch: 0,
        bone0: BONE.SPINE2,
      }),
      // Sculpted dorsal latissimus biomechanical back plate
      createCurvedArmorShell({
        radiusXTop: 0.166,
        radiusZTop: 0.146,
        radiusXBot: 0.152,
        radiusZBot: 0.138,
        height: 0.185,
        thickness: 0.018,
        angleStart: s < 0 ? Math.PI + 0.12 : Math.PI - 1.08,
        angleEnd: s < 0 ? Math.PI + 1.08 : Math.PI - 0.12,
        yCenter: 1.388,
        zOffset: 0.022,
        bulge: 0.014,
        swatch: 0,
        bone0: BONE.SPINE2,
        weight0: 0.78,
        bone1: BONE.SPINE1,
        weight1: 0.22,
      })
    );

    // Restrained lime-emerald bioluminescent capillary veins tracing collarbone, chest flank & ribs
    emissiveParts.push(
      createSculptedTubeRibbon({
        points: [
          [s * 0.048, 1.494, -0.104],
          [s * 0.118, 1.454, -0.118],
          [s * 0.146, 1.374, -0.102],
          [s * 0.114, 1.288, -0.104],
          [s * 0.072, 1.162, -0.116],
        ],
        rxBase: 0.0046,
        rzBase: 0.0042,
        rxTip: 0.0032,
        rzTip: 0.0030,
        segs: 14,
        radialSegs: 6,
        swatch: 1,
        bone0: BONE.SPINE2,
        weight0: 0.55,
        bone1: BONE.SPINE1,
        weight1: 0.45,
      })
    );
  }

  // Sculpted biomechanical 3-tier abdominal muscle plates + contoured emerald pelvic shield
  for (let row = 0; row < 3; row++) {
    const yRow = 1.288 - row * 0.052;
    const boneA = row === 0 ? BONE.SPINE1 : BONE.SPINE;
    const boneB = row === 0 ? BONE.SPINE : BONE.HIPS;
    for (const s of [-1, 1]) {
      parts.push(
        createChamferedPlate({
          w: 0.062 - row * 0.004,
          h: 0.044,
          d: 0.022,
          pos: [s * (0.042 - row * 0.003), yRow, -0.130 + row * 0.003],
          rot: [0.02, s * -0.16, 0],
          taperTop: 0.96,
          taperBot: 0.86,
          archZ: 0.010,
          swatch: 0,
          bone0: boneA,
          weight0: 0.72,
          bone1: boneB,
          weight1: 0.28,
        })
      );
    }
  }
  parts.push(
    createChamferedPlate({
      w: 0.112,
      h: 0.130,
      d: 0.028,
      pos: [0, 1.030, -0.134],
      rot: [0.08, 0, 0],
      taperTop: 1.08,
      taperBot: 0.44,
      archZ: 0.012,
      swatch: 0,
      bone0: BONE.HIPS,
    })
  );

  // 3. Smooth Sculpted Emerald Deltoids, Forearm Bio-Plates, Thigh/Calf Carapace & Boot Instep Pods + Capillary Veins
  for (const s of [-1, 1]) {
    const isLeft = s < 0;
    const armBone = isLeft ? BONE.L_ARM : BONE.R_ARM;
    const foreBone = isLeft ? BONE.L_FOREARM : BONE.R_FOREARM;
    const thighBone = isLeft ? BONE.L_THIGH : BONE.R_THIGH;
    const shinBone = isLeft ? BONE.L_SHIN : BONE.R_SHIN;
    const footBone = isLeft ? BONE.L_FOOT : BONE.R_FOOT;

    parts.push(
      // Smooth organically contoured emerald deltoid muscle cap
      createCurvedArmorShell({
        radiusXTop: 0.076,
        radiusZTop: 0.084,
        radiusXBot: 0.080,
        radiusZBot: 0.084,
        height: 0.146,
        thickness: 0.016,
        angleStart: isLeft ? -Math.PI * 0.90 : 0.10,
        angleEnd: isLeft ? -0.10 : Math.PI * 0.90,
        yCenter: 1.434,
        xOffset: s * 0.184,
        zOffset: 0.026,
        bulge: 0.014,
        segs: 14,
        rows: 4,
        swatch: 0,
        bone0: armBone,
        weight0: 0.85,
        bone1: isLeft ? BONE.L_CLAV : BONE.R_CLAV,
        weight1: 0.15,
      }),
      // Reinforced emerald forearm carapace
      createCurvedArmorShell({
        radiusXTop: 0.058,
        radiusZTop: 0.062,
        radiusXBot: 0.048,
        radiusZBot: 0.052,
        height: 0.195,
        thickness: 0.013,
        angleStart: isLeft ? -Math.PI * 0.92 : 0.08,
        angleEnd: isLeft ? -0.08 : Math.PI * 0.92,
        yCenter: 1.076,
        xOffset: s * 0.192,
        zOffset: 0.026,
        bulge: 0.008,
        swatch: 0,
        bone0: foreBone,
      }),
      // Contoured emerald thigh carapace
      createCurvedArmorShell({
        radiusXTop: 0.104,
        radiusZTop: 0.110,
        radiusXBot: 0.088,
        radiusZBot: 0.092,
        height: 0.295,
        thickness: 0.015,
        angleStart: isLeft ? -Math.PI * 0.88 : -0.45,
        angleEnd: isLeft ? 0.45 : Math.PI * 0.88,
        yCenter: 0.798,
        xOffset: s * 0.098,
        zOffset: -0.002,
        bulge: 0.012,
        segs: 14,
        rows: 4,
        swatch: 0,
        bone0: thighBone,
      }),
      // Dark articulated biomechanical knee cap
      createCurvedArmorShell({
        radiusXTop: 0.072,
        radiusZTop: 0.080,
        radiusXBot: 0.068,
        radiusZBot: 0.074,
        height: 0.094,
        thickness: 0.013,
        angleStart: -0.82,
        angleEnd: 0.82,
        yCenter: 0.562,
        xOffset: s * 0.098,
        zOffset: -0.014,
        bulge: 0.008,
        swatch: 4,
        bone0: shinBone,
        weight0: 0.85,
        bone1: thighBone,
        weight1: 0.15,
      }),
      // Contoured emerald calf/shin greave
      createCurvedArmorShell({
        radiusXTop: 0.076,
        radiusZTop: 0.082,
        radiusXBot: 0.062,
        radiusZBot: 0.068,
        height: 0.245,
        thickness: 0.014,
        angleStart: -1.16,
        angleEnd: 1.16,
        yCenter: 0.376,
        xOffset: s * 0.098,
        zOffset: -0.008,
        bulge: 0.009,
        swatch: 0,
        bone0: shinBone,
      }),
      // Sculpted emerald boot instep pod
      createChamferedPlate({
        w: 0.066,
        h: 0.036,
        d: 0.095,
        pos: [s * 0.098, 0.094, -0.048],
        rot: [0.28, 0, 0],
        taperTop: 0.85,
        taperBot: 1.0,
        swatch: 0,
        bone0: footBone,
      })
    );

    // Thin bright lime-emerald bioluminescent capillary veins on outer forearm, outer thigh, shin & boot instep
    emissiveParts.push(
      createSculptedTubeRibbon({
        points: [
          [s * 0.244, 1.158, 0.018],
          [s * 0.248, 1.076, 0.012],
          [s * 0.236, 0.996, 0.016],
        ],
        rxBase: 0.0040,
        rzBase: 0.0036,
        rxTip: 0.0028,
        rzTip: 0.0028,
        segs: 8,
        radialSegs: 6,
        swatch: 1,
        bone0: foreBone,
      }),
      createSculptedTubeRibbon({
        points: [
          [s * 0.172, 0.922, -0.056],
          [s * 0.194, 0.798, -0.048],
          [s * 0.168, 0.654, -0.046],
        ],
        rxBase: 0.0052,
        rzBase: 0.0044,
        rxTip: 0.0034,
        rzTip: 0.0032,
        segs: 10,
        radialSegs: 6,
        swatch: 1,
        bone0: thighBone,
      }),
      createSculptedTubeRibbon({
        points: [
          [s * 0.158, 0.484, -0.046],
          [s * 0.154, 0.376, -0.054],
          [s * 0.136, 0.264, -0.048],
        ],
        rxBase: 0.0046,
        rzBase: 0.0040,
        rxTip: 0.0030,
        rzTip: 0.0030,
        segs: 10,
        radialSegs: 6,
        swatch: 1,
        bone0: shinBone,
      }),
      createChamferedPlate({
        w: 0.014,
        h: 0.012,
        d: 0.036,
        pos: [s * 0.098, 0.106, -0.068],
        rot: [0.34, 0, 0],
        swatch: 1,
        bone0: footBone,
      })
    );
  }

  // 4. Bio-Viper Hero Organic Micro-Details:
  // Articulated 5-segment dorsal biomechanical vertebral spine ridge + pulsing acid-lime bio-core nodes + predatory cranial gill ridges
  for (let vIdx = 0; vIdx < 5; vIdx++) {
    const yV = 1.462 - vIdx * 0.068;
    const b0 = vIdx < 2 ? BONE.SPINE2 : vIdx < 4 ? BONE.SPINE1 : BONE.SPINE;
    const b1 = vIdx < 2 ? BONE.SPINE1 : vIdx < 4 ? BONE.SPINE : BONE.HIPS;
    parts.push(
      createChamferedPlate({
        w: 0.044 - vIdx * 0.003,
        h: 0.048,
        d: 0.036,
        pos: [0, yV, 0.166 - vIdx * 0.005],
        rot: [-0.22, 0, 0],
        taperTop: 0.64,
        taperBot: 1.12,
        swatch: 6, // Emerald ridge highlight chitin
        bone0: b0,
        weight0: 0.80,
        bone1: b1,
        weight1: 0.20,
      })
    );
    emissiveParts.push(
      createContouredCylinder({
        rTop: 0.0085,
        rBot: 0.0085,
        height: 0.012,
        pos: [0, yV - 0.006, 0.184 - vIdx * 0.005],
        rot: [Math.PI / 2 - 0.18, 0, 0],
        segs: 8,
        swatch: 1, // Acid-lime dorsal bio-node
        bone0: b0,
        weight0: 0.80,
        bone1: b1,
        weight1: 0.20,
      })
    );
  }
  for (const s of [-1, 1]) {
    // Swept-back organic cranial crest fins on Bio-Viper helmet temples (hidden when HELMET OFF)
    helmetParts.push(
      createSculptedTubeRibbon({
        points: [
          [s * 0.088, 1.716, -0.048],
          [s * 0.114, 1.724, 0.042],
          [s * 0.098, 1.698, 0.142],
        ],
        rxBase: 0.014,
        rzBase: 0.010,
        rxTip: 0.004,
        rzTip: 0.004,
        segs: 10,
        radialSegs: 6,
        swatch: 6,
        bone0: BONE.HEAD,
      })
    );
  }

  // Constructed organic exo-boots, tactical gloves & seamless back armor
  addConstructedTacticalBoots(parts, {
    style: 'bio_organic',
    upperSwatch: 5,
    soleSwatch: 4,
    accentSwatch: 0,
  });
  addTacticalGloveWristAndKnuckleDetail(parts, {
    cuffSwatch: 5,
    knuckleSwatch: 0,
    accentSwatch: 6,
  });
  addSeamlessBackAndJointArmor(parts, {
    primarySwatch: 0,
    secondarySwatch: 4,
    accentSwatch: 6,
    fabricSwatch: 3,
  });

  // Athletic sculpted nanosuit proportions
  const bodyGeo = mergeBaseAndParts('bio_viper', parts, (x, y, z, b0) => {
    if (b0 === BONE.SPINE || b0 === BONE.HIPS) {
      return [x * 0.94, y, z * 0.94];
    }
    return [x, y, z];
  });
  const helmetGeo = mergeAuxiliaryParts('BIO_VIPER_SKINNED_HELMET_GEO', helmetParts);
  const visorGeo = mergeAuxiliaryParts('BIO_VIPER_SKINNED_VISOR_GEO', visorParts);
  const emissiveGeo = mergeAuxiliaryParts('BIO_VIPER_SKINNED_EMISSIVE_GEO', emissiveParts);
  const helmetEmissiveGeo = mergeAuxiliaryParts(
    'BIO_VIPER_SKINNED_HELMET_EMISSIVE_GEO',
    helmetEmissiveParts
  );

  return {
    bodyGeo,
    helmetGeo,
    visorGeo,
    emissiveGeo,
    helmetEmissiveGeo,
    vertexCount: bodyGeo.attributes.position.count + (helmetGeo?.attributes.position.count ?? 0),
    triangleCount:
      bodyGeo.index!.count / 3 + (helmetGeo?.index ? helmetGeo.index.count / 3 : 0),
  };
}

// ============================================================================
// LAZY ON-DEMAND GEOMETRY CACHE
// ============================================================================
export function getRemasteredOperatorGeometries(
  chassis: RemasteredOperatorChassis
): OperatorSkinnedGeometryBundle {
  const existing = cachedGeometriesByChassis.get(chassis);
  if (existing) return existing;

  let bundle: OperatorSkinnedGeometryBundle;
  switch (chassis) {
    case 'foundry_hazard':
      bundle = buildFoundryHazardGeometry();
      break;
    case 'cobalt_spectre':
      bundle = buildCobaltSpectreGeometry();
      break;
    case 'crimson_apex':
      bundle = buildCrimsonApexGeometry();
      break;
    case 'cyber_ronin':
      bundle = buildCyberRoninGeometry();
      break;
    case 'bio_viper':
      bundle = buildBioViperGeometry();
      break;
  }

  cachedGeometriesByChassis.set(chassis, bundle);
  return bundle;
}

// ============================================================================
// BESPOKE 1024x1024 PBR MATERIAL SUITES (True Physical Material Separation)
// Distinct Matte Fabric vs Satin Polymer/Composite vs Painted Metal vs Brushed
// Steel vs Glossy Dark Visor vs Restrained Controlled Emissives.
// ============================================================================

interface SwatchDef {
  albedo: string;
  roughByte: number;
  metalByte: number;
  style: OperatorSurfaceStyle;
  accent?: string;
  normalStrength?: number;
}

interface OperatorTexturePalette {
  baseArmorRgb: [number, number, number];
  baseArmorRough: number;
  baseArmorMetal: number;
  fabricRgb: [number, number, number];
  fabricRough: number;
  leatherRgb: [number, number, number];
  leatherRough: number;
  hardwareRgb: [number, number, number];
  hardwareRough: number;
  hardwareMetal: number;
  accentZoneRgb: [number, number, number];
  accentZoneRough: number;
  accentZoneMetal: number;
  swatches: SwatchDef[];
  visorColor?: number;
  visorEmissive?: number;
  visorEmissiveIntensity?: number;
  visorIridescence?: number;
  emissiveColor?: number;
  emissiveGlow?: number;
  emissiveIntensity?: number;
  bodyClearcoat: number;
  bodyClearcoatRoughness: number;
  bodySheen: number;
  bodySheenColor: number;
  bodyIridescence?: number;
  bodyIridescenceIOR?: number;
  bodyEnvIntensity: number;
}

const OPERATOR_TEXTURE_PALETTES: Record<RemasteredOperatorChassis, OperatorTexturePalette> = {
  foundry_hazard: {
    baseArmorRgb: [48, 54, 62], // Weathered gunmetal steel
    baseArmorRough: 126, // 0.49 satin-weathered metal
    baseArmorMetal: 158, // 0.62 industrial steel
    fabricRgb: [22, 24, 28], // Heavy black matte ripstop undersuit
    fabricRough: 230, // 0.90 matte fabric
    leatherRgb: [24, 24, 26], // Heavy matte black combat boots & gloves
    leatherRough: 184,
    hardwareRgb: [84, 92, 104],
    hardwareRough: 72,
    hardwareMetal: 218,
    accentZoneRgb: [192, 96, 38], // Burnt rust-orange industrial armor coating
    accentZoneRough: 108,
    accentZoneMetal: 114,
    swatches: [
      { albedo: '#343a44', roughByte: 118, metalByte: 162, style: 'forged_gunmetal', accent: '#626d7e', normalStrength: 2.6 }, // 0: Weathered gunmetal
      { albedo: '#bf6028', roughByte: 108, metalByte: 112, style: 'rust_ceramic', accent: '#e38340', normalStrength: 2.5 }, // 1: Burnt rust-orange
      { albedo: '#5e6878', roughByte: 68, metalByte: 220, style: 'brushed_steel', accent: '#8e9bb0', normalStrength: 2.2 }, // 2: Machined steel hardware
      { albedo: '#17191e', roughByte: 232, metalByte: 10, style: 'ripstop_fabric', accent: '#242832', normalStrength: 2.0 }, // 3: Black tactical fabric
      { albedo: '#242932', roughByte: 132, metalByte: 106, style: 'forged_gunmetal', accent: '#424b5a', normalStrength: 2.4 }, // 4: Dark charcoal plate
      { albedo: '#1b1d22', roughByte: 192, metalByte: 22, style: 'tactical_leather', accent: '#2f333c', normalStrength: 2.2 }, // 5: Heavy utility belt / rubber
      { albedo: '#d47634', roughByte: 94, metalByte: 144, style: 'rust_ceramic', accent: '#f29b4b', normalStrength: 2.3 }, // 6: Copper-orange trim
      { albedo: '#0d0f14', roughByte: 64, metalByte: 74, style: 'obsidian_stealth', accent: '#222836', normalStrength: 1.8 }, // 7: Recessed dark brow vent
    ],
    visorColor: 0x0b0e14,
    visorEmissive: 0x241404,
    visorEmissiveIntensity: 0.16,
    visorIridescence: 0.35,
    emissiveColor: 0xffad38,
    emissiveGlow: 0xf59e0b,
    emissiveIntensity: 1.65,
    bodyClearcoat: 0.18,
    bodyClearcoatRoughness: 0.38,
    bodySheen: 0.16,
    bodySheenColor: 0x6b5c4d,
    bodyEnvIntensity: 0.72,
  },
  cobalt_spectre: {
    baseArmorRgb: [30, 46, 82], // Deep midnight-navy recon composite
    baseArmorRough: 112, // 0.44 satin composite
    baseArmorMetal: 102, // 0.40 refined sheen
    fabricRgb: [16, 19, 27], // Stealth matte black undersuit
    fabricRough: 228,
    leatherRgb: [18, 20, 26], // Matte black stealth boots & gloves
    leatherRough: 180,
    hardwareRgb: [62, 78, 112],
    hardwareRough: 66,
    hardwareMetal: 206,
    accentZoneRgb: [24, 38, 68],
    accentZoneRough: 106,
    accentZoneMetal: 108,
    swatches: [
      { albedo: '#1f3159', roughByte: 106, metalByte: 102, style: 'midnight_carbon', accent: '#365696', normalStrength: 2.5 }, // 0: Deep midnight navy carbon
      { albedo: '#284178', roughByte: 98, metalByte: 120, style: 'midnight_carbon', accent: '#4870bd', normalStrength: 2.4 }, // 1: Secondary cobalt navy
      { albedo: '#647ea8', roughByte: 66, metalByte: 214, style: 'brushed_steel', accent: '#98b4de', normalStrength: 2.2 }, // 2: Brushed titanium-blue hardware
      { albedo: '#11141c', roughByte: 230, metalByte: 10, style: 'ripstop_fabric', accent: '#1b2030', normalStrength: 2.0 }, // 3: Stealth matte fabric
      { albedo: '#151a24', roughByte: 104, metalByte: 82, style: 'obsidian_stealth', accent: '#2a354a', normalStrength: 2.3 }, // 4: Matte obsidian pec plates
      { albedo: '#14171f', roughByte: 188, metalByte: 24, style: 'tactical_leather', accent: '#262d3d', normalStrength: 2.1 }, // 5: Rubberized stealth grip (fixed grayscale!)
      { albedo: '#38bdf8', roughByte: 64, metalByte: 168, style: 'cyber_teal_trim', accent: '#7dd3fc', normalStrength: 2.1 }, // 6: Crisp cyan accent
      { albedo: '#080b12', roughByte: 20, metalByte: 222, style: 'obsidian_stealth', accent: '#1b2c44', normalStrength: 1.4 }, // 7: Jet-black visor backing
    ],
    visorColor: 0x0c1424,
    visorEmissive: 0x0b2238,
    visorEmissiveIntensity: 0.18,
    visorIridescence: 0.58,
    emissiveColor: 0x67e8f9,
    emissiveGlow: 0x22d3ee,
    emissiveIntensity: 1.6,
    bodyClearcoat: 0.34,
    bodyClearcoatRoughness: 0.22,
    bodySheen: 0.20,
    bodySheenColor: 0x3b6ca8,
    bodyEnvIntensity: 0.78,
  },
  crimson_apex: {
    baseArmorRgb: [32, 35, 42], // Matte dark carbon-charcoal
    baseArmorRough: 118, // 0.46 satin composite
    baseArmorMetal: 92, // 0.36
    fabricRgb: [18, 19, 23], // Dark carbon-weave undersuit
    fabricRough: 224,
    leatherRgb: [19, 20, 24], // Sleek dark combat boots & gloves
    leatherRough: 178,
    hardwareRgb: [78, 84, 96],
    hardwareRough: 66,
    hardwareMetal: 214,
    accentZoneRgb: [178, 28, 40], // Satin-anodized Apex Crimson
    accentZoneRough: 94,
    accentZoneMetal: 112,
    swatches: [
      { albedo: '#242832', roughByte: 114, metalByte: 92, style: 'midnight_carbon', accent: '#3c4354', normalStrength: 2.5 }, // 0: Carbon dark charcoal
      { albedo: '#a81c28', roughByte: 92, metalByte: 116, style: 'crimson_anodized', accent: '#df3342', normalStrength: 2.5 }, // 1: Apex Crimson plates
      { albedo: '#767e8e', roughByte: 64, metalByte: 216, style: 'brushed_steel', accent: '#a8b2c4', normalStrength: 2.2 }, // 2: Dark titanium hardware
      { albedo: '#14161b', roughByte: 228, metalByte: 12, style: 'ripstop_fabric', accent: '#212530', normalStrength: 2.0 }, // 3: Carbon-weave undersuit
      { albedo: '#181b22', roughByte: 124, metalByte: 76, style: 'obsidian_stealth', accent: '#2d3240', normalStrength: 2.3 }, // 4: Deep charcoal sternum/abs
      { albedo: '#16181e', roughByte: 188, metalByte: 22, style: 'tactical_leather', accent: '#2a2e38', normalStrength: 2.1 }, // 5: Matte rubber / gloves
      { albedo: '#d42638', roughByte: 82, metalByte: 138, style: 'crimson_anodized', accent: '#ff4b5e', normalStrength: 2.2 }, // 6: Bright crimson edge trim
      { albedo: '#090a0e', roughByte: 20, metalByte: 216, style: 'obsidian_stealth', accent: '#241418', normalStrength: 1.4 }, // 7: Smoked visor backing
    ],
    visorColor: 0x101118,
    visorEmissive: 0x26090e,
    visorEmissiveIntensity: 0.16,
    visorIridescence: 0.45,
    emissiveColor: 0xff3b4e,
    emissiveGlow: 0xe11d48,
    emissiveIntensity: 1.6,
    bodyClearcoat: 0.36,
    bodyClearcoatRoughness: 0.20,
    bodySheen: 0.18,
    bodySheenColor: 0x8f2d38,
    bodyEnvIntensity: 0.78,
  },
  cyber_ronin: {
    baseArmorRgb: [62, 42, 108], // Deep cyber-violet samurai lacquer
    baseArmorRough: 102, // 0.40 satin lacquer
    baseArmorMetal: 112, // 0.44
    fabricRgb: [22, 18, 36], // Deep dark-indigo hakama cloth
    fabricRough: 234, // 0.92 matte fabric
    leatherRgb: [20, 18, 28], // Dark cyber-tabi & gloves
    leatherRough: 184,
    hardwareRgb: [176, 186, 206], // Brushed silver samurai hardware
    hardwareRough: 48,
    hardwareMetal: 238,
    accentZoneRgb: [46, 188, 180], // Turquoise-cyan metallic piping
    accentZoneRough: 68,
    accentZoneMetal: 194,
    swatches: [
      { albedo: '#3e2970', roughByte: 98, metalByte: 114, style: 'synth_violet_lacquer', accent: '#6848b3', normalStrength: 2.6 }, // 0: Deep cyber-violet lacquer
      { albedo: '#e048f5', roughByte: 58, metalByte: 148, style: 'emissive_core', accent: '#ff85ff', normalStrength: 2.0 }, // 1: Magenta accent
      { albedo: '#cdd6e6', roughByte: 50, metalByte: 238, style: 'brushed_steel', accent: '#f0f5ff', normalStrength: 2.2 }, // 2: Brushed silver Maedate crest
      { albedo: '#181428', roughByte: 232, metalByte: 10, style: 'ripstop_fabric', accent: '#292244', normalStrength: 2.1 }, // 3: Dark indigo hakama cloth
      { albedo: '#1b1a28', roughByte: 108, metalByte: 88, style: 'urushi_lacquer', accent: '#312f48', normalStrength: 2.4 }, // 4: Dark Menpo faceplate / saya
      { albedo: '#14141d', roughByte: 214, metalByte: 14, style: 'ripstop_fabric', accent: '#262636', normalStrength: 2.3 }, // 5: Braided black Obi sash / tsuka
      { albedo: '#38bdb6', roughByte: 68, metalByte: 196, style: 'cyber_teal_trim', accent: '#6ff0e8', normalStrength: 2.3 }, // 6: Turquoise/cyan metallic trim
      { albedo: '#120d1e', roughByte: 76, metalByte: 88, style: 'obsidian_stealth', accent: '#2b1c42', normalStrength: 1.8 }, // 7: Recessed dark eye slot
    ],
    visorColor: 0x161326,
    visorEmissive: 0x240b30,
    visorEmissiveIntensity: 0.18,
    visorIridescence: 0.65,
    emissiveColor: 0xff45c4,
    emissiveGlow: 0xec4899,
    emissiveIntensity: 1.75,
    bodyClearcoat: 0.44,
    bodyClearcoatRoughness: 0.16,
    bodySheen: 0.24,
    bodySheenColor: 0x7c5cd6,
    bodyIridescence: 0.36,
    bodyIridescenceIOR: 1.38,
    bodyEnvIntensity: 0.82,
  },
  bio_viper: {
    baseArmorRgb: [20, 70, 44], // Deep emerald-jade biomechanical exoskeleton
    baseArmorRough: 88, // 0.35 sculpted organic chitin sheen
    baseArmorMetal: 108, // 0.42 biomechanical carapace specular
    fabricRgb: [9, 14, 12], // Pitch-dark sinewy undersuit channels
    fabricRough: 222, // 0.87 matte ribbed sinew
    leatherRgb: [11, 16, 14], // Dark anatomical tactical gloves & boots
    leatherRough: 184,
    hardwareRgb: [36, 62, 50],
    hardwareRough: 76,
    hardwareMetal: 174,
    accentZoneRgb: [30, 102, 62],
    accentZoneRough: 88,
    accentZoneMetal: 112,
    swatches: [
      { albedo: '#124229', roughByte: 102, metalByte: 96, style: 'bio_chitin', accent: '#236e46', normalStrength: 1.65 }, // 0: Deep emerald bio-carapace
      { albedo: '#76eb44', roughByte: 58, metalByte: 76, style: 'bio_vein_shell', accent: '#b8ff8a', normalStrength: 1.5 }, // 1: Lime-emerald bio-vein
      { albedo: '#214d38', roughByte: 82, metalByte: 168, style: 'brushed_steel', accent: '#367557', normalStrength: 1.85 }, // 2: Dark viridian joint alloy
      { albedo: '#09100d', roughByte: 224, metalByte: 14, style: 'ripstop_fabric', accent: '#13211a', normalStrength: 1.8 }, // 3: Pitch-dark sinewy undersuit
      { albedo: '#0e1814', roughByte: 118, metalByte: 68, style: 'bio_chitin', accent: '#1b3027', normalStrength: 1.6 }, // 4: Dark knee/joint chitin
      { albedo: '#0d1411', roughByte: 186, metalByte: 22, style: 'tactical_leather', accent: '#1a2922', normalStrength: 1.85 }, // 5: Matte dark boot/glove grip
      { albedo: '#1b5d3b', roughByte: 96, metalByte: 112, style: 'bio_chitin', accent: '#349460', normalStrength: 1.7 }, // 6: Emerald ridge highlight
      { albedo: '#070e0b', roughByte: 20, metalByte: 210, style: 'obsidian_stealth', accent: '#122e20', normalStrength: 1.35 }, // 7: Recessed dark visor lens
    ],
    visorColor: 0x091610,
    visorEmissive: 0x0e2c1a,
    visorEmissiveIntensity: 0.22,
    visorIridescence: 0.56,
    emissiveColor: 0x9bf54c,
    emissiveGlow: 0x65f048,
    emissiveIntensity: 1.85,
    bodyClearcoat: 0.34,
    bodyClearcoatRoughness: 0.26,
    bodySheen: 0.2,
    bodySheenColor: 0x22a86b,
    bodyIridescence: 0.3,
    bodyIridescenceIOR: 1.42,
    bodyEnvIntensity: 0.72,
  },
};

function createFallbackTex(
  r: number,
  g: number,
  b: number,
  colorSpace: THREE.ColorSpace
): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat);
  tex.flipY = false;
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getRemasteredOperatorTextures(
  chassis: RemasteredOperatorChassis
): OperatorPbrTextures {
  const existing = cachedTexturesByChassis.get(chassis);
  if (existing) return existing;

  const pal = OPERATOR_TEXTURE_PALETTES[chassis];
  const textures: OperatorPbrTextures = {
    albedoMap: createFallbackTex(
      pal.baseArmorRgb[0],
      pal.baseArmorRgb[1],
      pal.baseArmorRgb[2],
      THREE.SRGBColorSpace
    ),
    normalMap: createFallbackTex(128, 128, 255, THREE.NoColorSpace),
    roughnessMap: createFallbackTex(
      pal.baseArmorRough,
      pal.baseArmorRough,
      pal.baseArmorRough,
      THREE.NoColorSpace
    ),
    metalnessMap: createFallbackTex(
      pal.baseArmorMetal,
      pal.baseArmorMetal,
      pal.baseArmorMetal,
      THREE.NoColorSpace
    ),
  };
  cachedTexturesByChassis.set(chassis, textures);

  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    const size = 1024;
    const baseHeight = Math.round(size * 0.78); // v=[0.00..0.78]
    const chassisSeed =
      chassis === 'foundry_hazard'
        ? 101
        : chassis === 'cobalt_spectre'
        ? 211
        : chassis === 'crimson_apex'
        ? 307
        : chassis === 'cyber_ronin'
        ? 409
        : 521;

    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const metalCanvas = document.createElement('canvas');
    metalCanvas.width = size;
    metalCanvas.height = size;
    const normalCanvas = document.createElement('canvas');
    normalCanvas.width = size;
    normalCanvas.height = size;

    const aCtx = albedoCanvas.getContext('2d')!;
    const rCtx = roughCanvas.getContext('2d')!;
    const mCtx = metalCanvas.getContext('2d')!;
    const nCtx = normalCanvas.getContext('2d')!;

    aCtx.fillStyle = pal.swatches[0].albedo;
    aCtx.fillRect(0, 0, size, size);
    const r0 = pal.swatches[0].roughByte;
    rCtx.fillStyle = `rgb(${r0},${r0},${r0})`;
    rCtx.fillRect(0, 0, size, size);
    const m0 = pal.swatches[0].metalByte;
    mCtx.fillStyle = `rgb(${m0},${m0},${m0})`;
    mCtx.fillRect(0, 0, size, size);
    nCtx.fillStyle = 'rgb(128, 128, 255)';
    nCtx.fillRect(0, 0, size, size);

    const paintSwatches = (includeNormals: boolean) => {
      const count = pal.swatches.length;
      for (let i = 0; i < count; i++) {
        const sw = pal.swatches[i];
        const rect = OPERATOR_SWATCH_TILE_RECTS[i] ?? {
          uMin: i / count,
          uMax: (i + 1) / count,
          vMin: 0.80,
          vMax: 1.0,
        };
        paintOperatorPbrSwatchTile(aCtx, rCtx, mCtx, includeNormals ? nCtx : null, size, {
          uMin: rect.uMin,
          uMax: rect.uMax,
          vMin: 0.80,
          vMax: 1.0,
          albedoHex: sw.albedo,
          baseRoughnessByte: sw.roughByte,
          baseMetalnessByte: sw.metalByte,
          style: sw.style,
          accentHex: sw.accent,
          seed: chassisSeed + i * 37,
          normalStrength: sw.normalStrength ?? 2.4,
        });
      }
    };

    const paintSwatchNormalsOnly = () => {
      const count = pal.swatches.length;
      for (let i = 0; i < count; i++) {
        const sw = pal.swatches[i];
        const rect = OPERATOR_SWATCH_TILE_RECTS[i] ?? {
          uMin: i / count,
          uMax: (i + 1) / count,
          vMin: 0.80,
          vMax: 1.0,
        };
        paintOperatorNormalOnlySwatchTile(nCtx, size, {
          uMin: rect.uMin,
          uMax: rect.uMax,
          vMin: 0.80,
          vMax: 1.0,
          style: sw.style,
          seed: chassisSeed + i * 37,
          normalStrength: sw.normalStrength ?? 2.4,
        });
      }
    };

    paintSwatches(true);

    const albedoTex = new THREE.CanvasTexture(albedoCanvas);
    albedoTex.flipY = false;
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    albedoTex.anisotropy = 8;

    const roughTex = new THREE.CanvasTexture(roughCanvas);
    roughTex.flipY = false;
    roughTex.colorSpace = THREE.NoColorSpace;
    roughTex.anisotropy = 4;

    const metalTex = new THREE.CanvasTexture(metalCanvas);
    metalTex.flipY = false;
    metalTex.colorSpace = THREE.NoColorSpace;
    metalTex.anisotropy = 4;

    const normalTex = new THREE.CanvasTexture(normalCanvas);
    normalTex.flipY = false;
    normalTex.colorSpace = THREE.NoColorSpace;
    normalTex.anisotropy = 8;

    textures.albedoMap = albedoTex;
    textures.roughnessMap = roughTex;
    textures.metalnessMap = metalTex;
    textures.normalMap = normalTex;

    // Load ZBrush tangent-space normal map into v=[0.00..0.78] while preserving rich Sobel swatch normals in v=[0.80..1.00]
    const nrmImg = new Image();
    nrmImg.crossOrigin = 'anonymous';
    nrmImg.onload = () => {
      nCtx.fillStyle = 'rgb(128, 128, 255)';
      nCtx.fillRect(0, 0, size, baseHeight + 4);
      nCtx.drawImage(nrmImg, 0, 0, size, baseHeight);
      paintSwatchNormalsOnly();
      normalTex.needsUpdate = true;
    };
    nrmImg.src = '/models/vanguard_normal.jpg';

    // Synthesize high-detail base body albedo/roughness/metalness from Soldier.glb UV islands
    const rawImg = new Image();
    rawImg.crossOrigin = 'anonymous';
    rawImg.onload = () => {
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = size;
      srcCanvas.height = size;
      const sCtx = srcCanvas.getContext('2d')!;
      sCtx.drawImage(rawImg, 0, 0, size, size);
      const src = sCtx.getImageData(0, 0, size, size).data;

      const outA = aCtx.createImageData(size, baseHeight);
      const outR = rCtx.createImageData(size, baseHeight);
      const outM = mCtx.createImageData(size, baseHeight);
      const dstA = outA.data;
      const dstR = outR.data;
      const dstM = outM.data;

      for (let y = 0; y < baseHeight; y++) {
        const vOrig = y / baseHeight;
        const srcY = Math.min(size - 1, Math.floor(vOrig * size));
        const weaveY = y % 3 === 0 ? 0.94 : 1.03;

        for (let x = 0; x < size; x++) {
          const uOrig = x / size;
          const sIdx = (srcY * size + x) * 4;
          const idx = (y * size + x) * 4;

          const r = src[sIdx];
          const g = src[sIdx + 1];
          const b = src[sIdx + 2];
          const weave = x % 3 === 0 ? weaveY * 0.95 : weaveY;
          const grain = (((x * 73 + y * 151) & 15) - 7.5) * 0.35;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          const isRedStripe = r - g >= 52 && r > g * 1.48 && Math.abs(g - b) <= 22 && r >= 82;
          const isTanArmor = !isRedStripe && r - b > 16 && r > 58;
          const isGloveKnuckleZone =
            isTanArmor && uOrig >= 0.675 && uOrig <= 0.815 && vOrig >= 0.895 && vOrig <= 0.935;
          const isTrueMetal = !isRedStripe && !isTanArmor && lum > 72 && b >= r + 6;
          const isCloth = !isRedStripe && !isTanArmor && !isTrueMetal && lum > 22;

          let nr: number;
          let ng: number;
          let nb: number;
          let rough: number;
          let metal: number;

          if (isRedStripe || isGloveKnuckleZone) {
            const shade = Math.max(0.68, Math.min(1.18, lum / 140));
            nr = Math.min(255, Math.round(pal.accentZoneRgb[0] * shade));
            ng = Math.min(255, Math.round(pal.accentZoneRgb[1] * shade));
            nb = Math.min(255, Math.round(pal.accentZoneRgb[2] * shade));
            rough = pal.accentZoneRough;
            metal = pal.accentZoneMetal;
          } else if (isTanArmor) {
            if (lum >= 116) {
              const shade = 0.78 + ((lum - 116) / 112) * 0.26;
              nr = Math.min(255, Math.max(8, Math.round(pal.baseArmorRgb[0] * shade + grain)));
              ng = Math.min(255, Math.max(8, Math.round(pal.baseArmorRgb[1] * shade + grain)));
              nb = Math.min(255, Math.max(8, Math.round(pal.baseArmorRgb[2] * shade + grain)));
              rough = pal.baseArmorRough;
              metal = pal.baseArmorMetal;
            } else {
              const dark = Math.max(0.45, lum / 116);
              nr = Math.round(pal.fabricRgb[0] * dark);
              ng = Math.round(pal.fabricRgb[1] * dark);
              nb = Math.round(pal.fabricRgb[2] * dark);
              rough = 196;
              metal = 18;
            }
          } else if (isTrueMetal) {
            const mShade = Math.max(0.58, Math.min(1.22, lum / 86));
            nr = Math.min(255, Math.round(pal.hardwareRgb[0] * mShade));
            ng = Math.min(255, Math.round(pal.hardwareRgb[1] * mShade));
            nb = Math.min(255, Math.round(pal.hardwareRgb[2] * mShade));
            rough = pal.hardwareRough;
            metal = pal.hardwareMetal;
          } else if (isCloth) {
            const cShade = Math.max(0.48, Math.min(1.28, (lum / 52) * weave));
            nr = Math.min(255, Math.round(pal.fabricRgb[0] * cShade));
            ng = Math.min(255, Math.round(pal.fabricRgb[1] * cShade));
            nb = Math.min(255, Math.round(pal.fabricRgb[2] * cShade));
            rough = pal.fabricRough;
            metal = 8;
          } else {
            const dShade = Math.max(0.46, Math.min(1.26, (lum / 36) * weave));
            nr = Math.min(255, Math.round(pal.leatherRgb[0] * dShade));
            ng = Math.min(255, Math.round(pal.leatherRgb[1] * dShade));
            nb = Math.min(255, Math.round(pal.leatherRgb[2] * dShade));
            rough = pal.leatherRough;
            metal = 18;
          }

          dstA[idx] = nr;
          dstA[idx + 1] = ng;
          dstA[idx + 2] = nb;
          dstA[idx + 3] = 255;

          dstR[idx] = rough;
          dstR[idx + 1] = rough;
          dstR[idx + 2] = rough;
          dstR[idx + 3] = 255;

          dstM[idx] = metal;
          dstM[idx + 1] = metal;
          dstM[idx + 2] = metal;
          dstM[idx + 3] = 255;
        }
      }

      aCtx.putImageData(outA, 0, 0);
      rCtx.putImageData(outR, 0, 0);
      mCtx.putImageData(outM, 0, 0);
      paintSwatches(false);

      albedoTex.needsUpdate = true;
      roughTex.needsUpdate = true;
      metalTex.needsUpdate = true;
    };
    rawImg.src = '/models/vanguard_diffuse_raw.jpg';
  }

  return textures;
}

export function createRemasteredOperatorMaterials(
  chassis: RemasteredOperatorChassis
): OperatorSkinnedMaterials {
  const maps = getRemasteredOperatorTextures(chassis);
  const pal = OPERATOR_TEXTURE_PALETTES[chassis];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: maps.albedoMap,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(1.22, 1.22),
    roughnessMap: maps.roughnessMap,
    metalnessMap: maps.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
    clearcoat: pal.bodyClearcoat,
    clearcoatRoughness: pal.bodyClearcoatRoughness,
    sheen: pal.bodySheen,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(pal.bodySheenColor),
    iridescence: pal.bodyIridescence ?? 0,
    iridescenceIOR: pal.bodyIridescenceIOR ?? 1.3,
    specularIntensity: 1.0,
    envMapIntensity: pal.bodyEnvIntensity,
  });
  bodyMat.userData.customEnvIntensity = bodyMat.envMapIntensity;

  const visorMat =
    pal.visorColor !== undefined
      ? new THREE.MeshPhysicalMaterial({
          color: pal.visorColor,
          emissive: new THREE.Color(pal.visorEmissive ?? 0x000000),
          emissiveIntensity: pal.visorEmissiveIntensity ?? 0.14,
          roughness: 0.04,
          metalness: 0.78,
          clearcoat: 1.0,
          clearcoatRoughness: 0.025,
          iridescence: pal.visorIridescence ?? 0.42,
          iridescenceIOR: 1.48,
          ior: 1.54,
          reflectivity: 0.98,
          envMapIntensity: 1.55,
        })
      : null;
  if (visorMat) {
    visorMat.userData.customEnvIntensity = 1.55;
  }

  const emissiveMat =
    pal.emissiveColor !== undefined
      ? new THREE.MeshPhysicalMaterial({
          color: pal.emissiveColor,
          emissive: new THREE.Color(pal.emissiveGlow ?? pal.emissiveColor),
          emissiveIntensity: pal.emissiveIntensity ?? 1.6,
          roughness: 0.14,
          metalness: 0.38,
          clearcoat: 0.92,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.0,
        })
      : null;
  if (emissiveMat) {
    emissiveMat.userData.customEnvIntensity = 1.0;
  }

  return { bodyMat, visorMat, emissiveMat };
}

export interface RemasteredOperatorSkinnedRigParts {
  meshes: THREE.SkinnedMesh[];
  bodyMesh: THREE.SkinnedMesh;
  helmetMesh: THREE.SkinnedMesh | null;
  visorMesh: THREE.SkinnedMesh | THREE.Mesh | null;
  bodyEmissiveMesh: THREE.SkinnedMesh | null;
  helmetEmissiveMesh: THREE.SkinnedMesh | null;
  bodyMat: THREE.MeshStandardMaterial;
  emissiveMat: THREE.MeshPhysicalMaterial | null;
}

/**
 * Lazily instantiates the 57-bone SkinnedMesh rig with separately toggleable body,
 * helmet, visor/faceplate, body-emissive, and helmet-emissive SkinnedMeshes bound
 * to the rig's shared `extendedSkeleton` (53 humanoid bones + 4 Kusazuri accessory bones).
 */
export function instantiateRemasteredOperatorSkinnedMeshes(
  chassis: RemasteredOperatorChassis,
  extendedSkeleton: THREE.Skeleton,
  bodyGroup: THREE.Group
): RemasteredOperatorSkinnedRigParts {
  const bundle = getRemasteredOperatorGeometries(chassis);
  const mats = createRemasteredOperatorMaterials(chassis);
  const tag = chassis.toUpperCase();
  const meshes: THREE.SkinnedMesh[] = [];

  const bodyMesh = new THREE.SkinnedMesh(bundle.bodyGeo, mats.bodyMat);
  bodyMesh.name = `${tag}_SKINNED_BODY`;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.frustumCulled = false;
  bodyMesh.bind(extendedSkeleton, new THREE.Matrix4());
  bodyGroup.add(bodyMesh);
  meshes.push(bodyMesh);

  let helmetMesh: THREE.SkinnedMesh | null = null;
  if (bundle.helmetGeo) {
    helmetMesh = new THREE.SkinnedMesh(bundle.helmetGeo, mats.bodyMat);
    helmetMesh.name = `${tag}_SKINNED_HELMET`;
    helmetMesh.castShadow = true;
    helmetMesh.receiveShadow = true;
    helmetMesh.frustumCulled = false;
    helmetMesh.bind(extendedSkeleton, new THREE.Matrix4());
    bodyGroup.add(helmetMesh);
    meshes.push(helmetMesh);
  }

  let visorMesh: THREE.SkinnedMesh | null = null;
  if (bundle.visorGeo && mats.visorMat) {
    visorMesh = new THREE.SkinnedMesh(bundle.visorGeo, mats.visorMat);
    visorMesh.name = `${tag}_SKINNED_VISOR`;
    visorMesh.castShadow = false;
    visorMesh.receiveShadow = true;
    visorMesh.frustumCulled = false;
    visorMesh.bind(extendedSkeleton, new THREE.Matrix4());
    bodyGroup.add(visorMesh);
    meshes.push(visorMesh);
  }

  let bodyEmissiveMesh: THREE.SkinnedMesh | null = null;
  if (bundle.emissiveGeo && mats.emissiveMat) {
    bodyEmissiveMesh = new THREE.SkinnedMesh(bundle.emissiveGeo, mats.emissiveMat);
    bodyEmissiveMesh.name = `${tag}_SKINNED_EMISSIVE`;
    bodyEmissiveMesh.castShadow = false;
    bodyEmissiveMesh.receiveShadow = false;
    bodyEmissiveMesh.frustumCulled = false;
    bodyEmissiveMesh.bind(extendedSkeleton, new THREE.Matrix4());
    bodyGroup.add(bodyEmissiveMesh);
    meshes.push(bodyEmissiveMesh);
  }

  let helmetEmissiveMesh: THREE.SkinnedMesh | null = null;
  if (bundle.helmetEmissiveGeo && mats.emissiveMat) {
    helmetEmissiveMesh = new THREE.SkinnedMesh(bundle.helmetEmissiveGeo, mats.emissiveMat);
    helmetEmissiveMesh.name = `${tag}_SKINNED_HELMET_EMISSIVE`;
    helmetEmissiveMesh.castShadow = false;
    helmetEmissiveMesh.receiveShadow = false;
    helmetEmissiveMesh.frustumCulled = false;
    helmetEmissiveMesh.bind(extendedSkeleton, new THREE.Matrix4());
    bodyGroup.add(helmetEmissiveMesh);
    meshes.push(helmetEmissiveMesh);
  }

  return {
    meshes,
    bodyMesh,
    helmetMesh,
    visorMesh,
    bodyEmissiveMesh,
    helmetEmissiveMesh,
    bodyMat: mats.bodyMat,
    emissiveMat: mats.emissiveMat,
  };
}
