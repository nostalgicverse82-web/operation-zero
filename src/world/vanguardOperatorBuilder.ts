import * as THREE from 'three';

/**
 * OPERATION ZERO — BESPOKE VANGUARD MK-IX SPECIAL-FORCES OPERATOR BUILDER
 *
 * Authors high-detail vertex-sculpted anatomical & tactical equipment geometries
 * with baked 3D vertex Ambient Occlusion (AO) and multi-channel procedural PBR
 * texture maps (Ripstop Fabric Weave, 1000D Cordura MOLLE, Bead-Blasted Ballistic
 * Composite, Full-Grain Tactical Leather, and Dichroic Gold-Iridium Ballistic Visor).
 *
 * All geometries and textures are generated once and cached at module scope for
 * zero per-frame garbage collection and smooth performance across desktop and mobile.
 */

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash2(x: number, y: number): number {
  return fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453123);
}

function smoothNoise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x: number, y: number, octaves = 4): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * smoothNoise2(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

function buildNormalAndRoughnessFromHeight(
  size: number,
  repeatX: number,
  repeatY: number,
  strength: number,
  baseRoughness: number,
  roughnessContrast: number,
  evalHeight: (u: number, v: number, x: number, y: number) => number
): { normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture } {
  const normData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = evalHeight(x / size, y / size, x, y);
    }
  }

  const sampleH = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hC = sampleH(x, y);
      const hL = sampleH(x - 1, y);
      const hR = sampleH(x + 1, y);
      const hD = sampleH(x, y - 1);
      const hU = sampleH(x, y + 1);

      const dx = (hL - hR) * strength;
      const dy = (hD - hU) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      normData[idx] = Math.max(0, Math.min(255, Math.round((dx * invLen * 0.5 + 0.5) * 255)));
      normData[idx + 1] = Math.max(0, Math.min(255, Math.round((dy * invLen * 0.5 + 0.5) * 255)));
      normData[idx + 2] = Math.max(0, Math.min(255, Math.round((dz * invLen * 0.5 + 0.5) * 255)));
      normData[idx + 3] = 255;

      const rVal = Math.max(
        0.05,
        Math.min(0.98, baseRoughness + (0.5 - hC) * roughnessContrast)
      );
      const rByte = Math.round(rVal * 255);
      roughData[idx] = rByte;
      roughData[idx + 1] = rByte;
      roughData[idx + 2] = rByte;
      roughData[idx + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(
    normData,
    size,
    size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(
    roughData,
    size,
    size,
    THREE.RGBAFormat,
    THREE.UnsignedByteType
  );
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.generateMipmaps = true;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.needsUpdate = true;

  return { normalMap, roughnessMap };
}

// 1. Ripstop NyCo Combat Uniform Fabric (Smooth organic cloth folds + fine textile weave + stitched seam)
const ripstopMaps = buildNormalAndRoughnessFromHeight(
  256,
  3,
  3,
  2.2,
  0.76,
  0.14,
  (u, v) => {
    // Fine sinusoidal ripstop micro-weave (no blocky modulo grid steps)
    const microWeave =
      Math.sin(u * Math.PI * 64) * Math.cos(v * Math.PI * 64) * 0.035 +
      Math.sin(u * Math.PI * 16) * Math.sin(v * Math.PI * 16) * 0.025;
    // Soft diagonal & horizontal tension folds in combat trousers/sleeves
    const fold1 = Math.sin((u * 2 + v * 3) * Math.PI * 2 + Math.cos(u * Math.PI * 2) * 0.7) * 0.22;
    const fold2 = Math.cos((v * 4 - u * 1.5) * Math.PI * 2) * 0.14;
    const micro = fbm2(u * 10, v * 10, 3) * 0.12;
    // Tailored double-stitched seam along u=0.5
    const seamDist = Math.abs(u - 0.5);
    const seamTrough = seamDist < 0.012 ? -0.22 : 0;
    return 0.5 + microWeave + fold1 + fold2 + micro + seamTrough;
  }
);

// 2. 1000D Cordura Ballistic Nylon & PALS/MOLLE Webbing
const corduraMaps = buildNormalAndRoughnessFromHeight(
  128,
  4,
  4,
  2.6,
  0.74,
  0.2,
  (u, v, x, y) => {
    const pebble = fbm2(u * 32, v * 32, 3) * 0.35;
    const weave = Math.sin(x * Math.PI * 0.5) * Math.cos(y * Math.PI * 0.5) * 0.14;
    const strapChannel = Math.abs(((v * 4) % 1) - 0.5) > 0.42 ? -0.25 : 0.08;
    const barTack =
      Math.abs(((u * 6) % 1) - 0.5) < 0.04 && Math.abs(((v * 4) % 1) - 0.5) < 0.38
        ? 0.22 * Math.sin(y * Math.PI)
        : 0;
    return 0.5 + pebble + weave + strapChannel + barTack;
  }
);

// 3. Bead-Blasted Ballistic Composite & Anodized Alloy Armor (with micro-scratches & panel grooves)
const armorCompositeMaps = buildNormalAndRoughnessFromHeight(
  192,
  3,
  3,
  2.2,
  0.42,
  0.22,
  (u, v) => {
    const grain = fbm2(u * 28, v * 28, 4) * 0.24;
    // Subtle directional micro-scratches
    const scratch1 = Math.pow(
      Math.max(0, Math.sin((u * 18 + v * 7 + fbm2(u * 6, v * 6, 2)) * Math.PI * 2)),
      14
    );
    const scratch2 = Math.pow(
      Math.max(0, Math.cos((u * 11 - v * 19 + fbm2(u * 5, v * 5, 2)) * Math.PI * 2)),
      16
    );
    return 0.55 + grain - scratch1 * 0.22 - scratch2 * 0.18;
  }
);

// 4. Full-Grain Tactical Leather (Gloves & Combat Boots)
const tacticalLeatherMaps = buildNormalAndRoughnessFromHeight(
  128,
  4,
  4,
  2.3,
  0.56,
  0.18,
  (u, v) => {
    const n1 = fbm2(u * 22, v * 22, 4);
    const pores = 1.0 - Math.abs(fbm2(u * 30 + n1, v * 30 - n1, 3) * 2.0 - 1.0);
    return 0.35 + Math.pow(pores, 1.7) * 0.45;
  }
);

// 5. Dichroic Gold-Iridium Ballistic Visor Albedo (Deep smoked obsidian lens with crisp gold-amber horizon reflection)
const visorDichroicTex = (() => {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      const centeredX = (u - 0.5) * 2;
      const radial = Math.min(1, Math.hypot(centeredX * 0.9, (v - 0.5) * 1.4));
      // Concentrated warm gold-amber horizon reflection band across dark smoked glass
      const horizon = Math.exp(-Math.pow((v - 0.54) * 6.5, 2));
      const specArc = Math.exp(-Math.pow((u - 0.42) * 3.8, 2) - Math.pow((v - 0.58) * 6.0, 2));
      const edgeDarken = Math.max(0.2, 1.0 - Math.pow(radial, 1.6) * 0.72);

      const r = Math.min(
        255,
        Math.round((18 + horizon * 215 + specArc * 65) * edgeDarken)
      );
      const g = Math.min(
        255,
        Math.round((14 + horizon * 142 + specArc * 48) * edgeDarken)
      );
      const b = Math.min(
        255,
        Math.round((12 + horizon * 28 + specArc * 24) * edgeDarken)
      );

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(10, r);
      data[idx + 1] = Math.max(8, g);
      data[idx + 2] = Math.max(8, b);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
})();

/**
 * Applies baked 3D vertex Ambient Occlusion + subtle bevel edge highlighting to a BufferGeometry.
 * Darkens deep creases/recesses and slightly lifts grazing ridge normals so PBR lighting has
 * authentic contact shadow depth even under neutral lighting.
 */
function bakeVertexAmbientOcclusion(
  geo: THREE.BufferGeometry,
  evalAo: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number
): THREE.BufferGeometry {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm ? norm.getX(i) : 0;
    const ny = norm ? norm.getY(i) : 1;
    const nz = norm ? norm.getZ(i) : 0;

    const ao = Math.max(0.28, Math.min(1.08, evalAo(x, y, z, nx, ny, nz)));
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao;
    colors[i * 3 + 2] = ao;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/**
 * Generates a sculpted 3D anatomical limb/torso segment with angular harmonic cross-sections,
 * muscle bellies, and realistic fabric tension folds (replacing primitive CylinderGeometry).
 */
function createSculptedOrganicLimbGeo(opts: {
  length: number;
  yTop: number;
  radialSegs: number;
  heightSegs: number;
  profileFn: (
    t: number, // 0 at top -> 1 at bottom
    theta: number // -PI .. +PI (0 = +X, -PI/2 = -Z front, +PI/2 = +Z back)
  ) => { rx: number; rz: number; dx?: number; dz?: number; foldBoost?: number };
}): THREE.BufferGeometry {
  const { length, yTop, radialSegs, heightSegs, profileFn } = opts;
  const geo = new THREE.CylinderGeometry(1, 1, length, radialSegs, heightSegs, false);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i); // +length/2 .. -length/2
    const vz = pos.getZ(i);

    const t = Math.max(0, Math.min(1, 0.5 - vy / length));
    const rHoriz = Math.hypot(vx, vz);
    const theta = Math.atan2(vz, vx);
    const prof = profileFn(t, theta);

    const yOut = yTop - t * length;
    if (rHoriz < 1e-4) {
      // Cap center vertex
      pos.setXYZ(i, prof.dx ?? 0, yOut, prof.dz ?? 0);
    } else {
      const cosT = vx / rHoriz;
      const sinT = vz / rHoriz;
      const fold = prof.foldBoost ?? 0;
      const xOut = cosT * (prof.rx + fold) + (prof.dx ?? 0);
      const zOut = sinT * (prof.rz + fold) + (prof.dz ?? 0);
      pos.setXYZ(i, xOut, yOut, zOut);
    }
  }

  return bakeVertexAmbientOcclusion(geo, (x, y, z, nx, ny, nz) => {
    const t = Math.max(0, Math.min(1, (yTop - y) / length));
    const jointCrease = Math.exp(-Math.pow((t - 0.92) * 9, 2)) * 0.22;
    const innerSide = Math.max(0, -Math.abs(nx) + 0.35) * 0.12;
    const upwardFacing = ny * 0.08;
    return 0.92 - jointCrease - innerSide + upwardFacing;
  });
}

// ============================================================================
// CACHED SCULPTED ANATOMICAL & TACTICAL GEOMETRIES
// ============================================================================

// 1. Sculpted Athletic Human Upper Torso & Combat Shirt (y = 0.72 .. 1.375, with broad biacromial shoulder shelf & smooth trapezius slope)
export const sculptedVanguardTorsoGeo = (() => {
  return createSculptedOrganicLimbGeo({
    length: 0.655,
    yTop: 1.375,
    radialSegs: 18,
    heightSegs: 14,
    profileFn: (t, theta) => {
      // t=0: base of neck (y=1.375, rx=0.066, rz=0.058)
      // t=0.11: broad biacromial shoulder/clavicle shelf (y=1.303, rx=0.194, rz=0.106)
      // t=0.68: athletic waist (y=0.93, rx=0.144, rz=0.098)
      // t=1.0: hips (y=0.72, rx=0.156, rz=0.106)
      let baseRx: number;
      let baseRz: number;
      if (t < 0.11) {
        const s = Math.sin((t / 0.11) * (Math.PI * 0.5));
        baseRx = THREE.MathUtils.lerp(0.066, 0.194, s);
        baseRz = THREE.MathUtils.lerp(0.058, 0.106, s);
      } else if (t < 0.24) {
        const u = (t - 0.11) / 0.13;
        baseRx = THREE.MathUtils.lerp(0.194, 0.182, u * u);
        baseRz = THREE.MathUtils.lerp(0.106, 0.114, u);
      } else if (t < 0.72) {
        const u = (t - 0.24) / 0.48;
        const smooth = u * u * (3 - 2 * u);
        baseRx = THREE.MathUtils.lerp(0.182, 0.144, smooth);
        baseRz = THREE.MathUtils.lerp(0.114, 0.098, smooth);
      } else {
        const u = (t - 0.72) / 0.28;
        baseRx = THREE.MathUtils.lerp(0.144, 0.156, u);
        baseRz = THREE.MathUtils.lerp(0.098, 0.106, u);
      }

      // Pectoral & latissimus dorsi muscular definition
      const frontAngle = Math.cos(theta + Math.PI / 2); // +1 at front (-Z)
      const backAngle = Math.cos(theta - Math.PI / 2); // +1 at back (+Z)
      const pecBulge =
        frontAngle > 0.2 && t > 0.1 && t < 0.46
          ? Math.sin(((t - 0.1) / 0.36) * Math.PI) *
            Math.pow(frontAngle, 1.5) *
            (1 - Math.exp(-Math.pow(Math.cos(theta) * 6, 2)) * 0.45) *
            0.016
          : 0;
      const latBulge =
        backAngle > 0.1 && t > 0.12 && t < 0.56
          ? Math.sin(((t - 0.12) / 0.44) * Math.PI) * Math.pow(backAngle, 1.4) * 0.014
          : 0;

      // Subtle vertical/diagonal shirt tuck folds above tactical belt (no horizontal tire rings!)
      const shirtDrape =
        t > 0.55 && t < 0.88
          ? Math.sin(theta * 6 + t * 3.5) *
            Math.sin(((t - 0.55) / 0.33) * Math.PI) *
            0.0035
          : 0;

      return {
        rx: baseRx,
        rz: baseRz + pecBulge + latBulge,
        dz: -0.004,
        foldBoost: shirtDrape,
      };
    },
  });
})();

// 2. Sculpted Tactical Pelvis & Trouser Seat with Inseam Crotch Saddle (y = 0.88 .. 0.66)
export const sculptedPelvisGeo = (() => {
  return createSculptedOrganicLimbGeo({
    length: 0.22,
    yTop: 0.88,
    radialSegs: 16,
    heightSegs: 9,
    profileFn: (t, theta) => {
      const hipCurve = Math.sin(t * Math.PI) * 0.015;
      const gluteContour =
        Math.sin(theta) > 0.15 ? Math.pow(Math.sin(theta), 1.5) * Math.sin(t * Math.PI) * 0.022 : 0;
      // Crotch saddle indentation at bottom center (cos(theta) ~ 0)
      const centerPinch =
        t > 0.62 ? Math.pow((t - 0.62) / 0.38, 1.5) * Math.pow(Math.sin(theta), 2) * 0.022 : 0;
      const drape = Math.sin(theta * 4 + t * 4) * 0.0025;
      return {
        rx: 0.166 + hipCurve - (t > 0.78 ? (t - 0.78) * 0.05 : 0),
        rz: 0.116 + hipCurve * 0.6 + gluteContour - centerPinch,
        dz: 0.004,
        foldBoost: drape,
      };
    },
  });
})();

// 3. Sculpted Crye G4 Tactical Trouser Thigh (hip y=0 -> knee y=-0.37) with Quadriceps, Hamstrings & Tailored Seam Drape
export function createSculptedThighGeo(sideSign: number): THREE.BufferGeometry {
  return createSculptedOrganicLimbGeo({
    length: 0.375,
    yTop: 0.018,
    radialSegs: 14,
    heightSegs: 10,
    profileFn: (t, theta) => {
      // Lean athletic human thigh inside tailored Crye G4 combat trousers
      const baseR = THREE.MathUtils.lerp(0.08, 0.06, Math.pow(t, 0.86));
      const anterior = Math.max(0, -Math.sin(theta));
      const outer = Math.max(0, sideSign * Math.cos(theta));
      const hamstring = Math.max(0, Math.sin(theta));

      const quadBelly = Math.sin(t * Math.PI * 0.9) * Math.pow(anterior, 1.35) * 0.011;
      const vastusLat = Math.sin(t * Math.PI * 0.85) * Math.pow(outer, 1.45) * 0.009;
      const hamBelly = Math.sin(t * Math.PI * 0.8) * Math.pow(hamstring, 1.45) * 0.008;

      // Subtle diagonal fabric tension lines
      const diagonalDrape =
        Math.sin(theta * 3 * sideSign + t * 5.5) * Math.sin(t * Math.PI) * 0.0028;

      return {
        rx: baseR * 0.96 + vastusLat,
        rz: baseR * 1.02 + quadBelly + hamBelly,
        dz: -quadBelly * 0.25,
        foldBoost: diagonalDrape,
      };
    },
  });
}

const sharedLeftThighGeo = createSculptedThighGeo(-1);
const sharedRightThighGeo = createSculptedThighGeo(1);

// 4. Sculpted Crye G4 Tactical Trouser Calf & Shin (knee y=0 -> boot blousing y=-0.32)
export function createSculptedCalfGeo(sideSign: number): THREE.BufferGeometry {
  return createSculptedOrganicLimbGeo({
    length: 0.32,
    yTop: 0.01,
    radialSegs: 14,
    heightSegs: 10,
    profileFn: (t, theta) => {
      // Calf gastrocnemius curve at upper-back (t ~ 0.30, +Z), tapering to ankle blousing over combat boot collar
      const baseR =
        t < 0.36
          ? THREE.MathUtils.lerp(0.058, 0.064, Math.sin((t / 0.36) * (Math.PI / 2)))
          : THREE.MathUtils.lerp(0.064, 0.052, (t - 0.36) / 0.64);

      const posterior = Math.max(0, Math.sin(theta));
      const gastroc =
        t > 0.08 && t < 0.64
          ? Math.sin(((t - 0.08) / 0.56) * Math.PI) * Math.pow(posterior, 1.45) * 0.014
          : 0;
      // Clean trouser blousing overhang where pants tuck into top of combat boot (t = 0.72 .. 0.94)
      const blouseBulge =
        t > 0.72
          ? Math.sin(((t - 0.72) / 0.24) * Math.PI) * 0.0065 +
            Math.sin(theta * 5 * sideSign + t * 4) * 0.002
          : 0;

      return {
        rx: baseR * 0.96 + blouseBulge,
        rz: baseR * 1.0 + gastroc * 0.6 + blouseBulge,
        dz: gastroc * 0.45,
      };
    },
  });
}

const sharedLeftCalfGeo = createSculptedCalfGeo(-1);
const sharedRightCalfGeo = createSculptedCalfGeo(1);

// 5. Sculpted Combat Shirt Upper Arm Sleeve (Deltoid, Bicep, Tricep & Tailored Sleeve Drape)
export function createSculptedUpperArmGeo(sideSign: number): THREE.BufferGeometry {
  return createSculptedOrganicLimbGeo({
    length: 0.295,
    yTop: 0.012,
    radialSegs: 12,
    heightSegs: 9,
    profileFn: (t, theta) => {
      const baseR = THREE.MathUtils.lerp(0.056, 0.046, Math.pow(t, 0.85));
      const outer = Math.max(0, sideSign * Math.cos(theta));
      const anterior = Math.max(0, -Math.sin(theta));
      const posterior = Math.max(0, Math.sin(theta));

      // Lateral deltoid cap (t = 0 .. 0.52)
      const deltoid =
        t < 0.52 ? Math.sin((t / 0.52) * Math.PI) * Math.pow(outer, 1.25) * 0.01 : 0;
      // Bicep belly (t = 0.22 .. 0.86)
      const bicep =
        t > 0.22 && t < 0.86
          ? Math.sin(((t - 0.22) / 0.64) * Math.PI) * Math.pow(anterior, 1.45) * 0.009
          : 0;
      // Tricep horseshoe (t = 0.18 .. 0.78)
      const tricep =
        t > 0.18 && t < 0.78
          ? Math.sin(((t - 0.18) / 0.6) * Math.PI) * Math.pow(posterior, 1.45) * 0.008
          : 0;
      const sleeveDrape = Math.sin(theta * 4 * sideSign + t * 5) * 0.002;

      return {
        rx: baseR + deltoid,
        rz: baseR * 1.02 + bicep + tricep,
        dx: sideSign * deltoid * 0.25,
        dz: -bicep * 0.3 + tricep * 0.2,
        foldBoost: sleeveDrape,
      };
    },
  });
}

const sharedLeftUpperArmGeo = createSculptedUpperArmGeo(-1);
const sharedRightUpperArmGeo = createSculptedUpperArmGeo(1);

// 6. Sculpted Combat Shirt Forearm & Tapered Wrist Cuff (Brachioradialis Muscle & Cuff Taper)
export function createSculptedForearmGeo(sideSign: number): THREE.BufferGeometry {
  return createSculptedOrganicLimbGeo({
    length: 0.275,
    yTop: 0.008,
    radialSegs: 12,
    heightSegs: 9,
    profileFn: (t, theta) => {
      const swell = t < 0.38 ? Math.sin((t / 0.38) * (Math.PI / 2)) * 0.007 : 0;
      const baseR = THREE.MathUtils.lerp(0.046, 0.035, Math.pow(t, 0.9)) + swell;
      const cuffGather =
        t > 0.76
          ? Math.sin(((t - 0.76) / 0.24) * Math.PI) * 0.004 +
            Math.sin(theta * 4 * sideSign) * 0.0015
          : 0;
      return {
        rx: baseR * 0.95 + cuffGather,
        rz: baseR * 1.02 + cuffGather,
        dz: -0.006 * t,
      };
    },
  });
}

const sharedLeftForearmGeo = createSculptedForearmGeo(-1);
const sharedRightForearmGeo = createSculptedForearmGeo(1);

/**
 * Generates a 3D compound-curved, beveled tactical armor/equipment plate with baked vertex AO.
 */
export function createSculptedTacticalPlateGeo(opts: {
  widthTop: number;
  widthMid: number;
  widthBot: number;
  height: number;
  thickness: number;
  curveX: number;
  curveY: number;
  cornerCut?: number;
  archBot?: number;
  segsX?: number;
  segsY?: number;
  ribCount?: number;
  ribDepth?: number;
}): THREE.BufferGeometry {
  const segsX = Math.max(4, Math.min(10, Math.round((opts.segsX ?? 16) * 0.5)));
  const segsY = Math.max(4, Math.min(10, Math.round((opts.segsY ?? 16) * 0.5)));
  const geo = new THREE.BoxGeometry(1, 1, opts.thickness, segsX, segsY, 1);
  const pos = geo.attributes.position;
  const cornerCut = opts.cornerCut ?? 0.2;
  const archBot = opts.archBot ?? 0;
  const ribCount = opts.ribCount ?? 0;
  const ribDepth = opts.ribDepth ?? 0.003;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    const nx = ux * 2;
    const ny = uy * 2;

    const halfW =
      ny >= 0
        ? THREE.MathUtils.lerp(opts.widthMid * 0.5, opts.widthTop * 0.5, ny)
        : THREE.MathUtils.lerp(opts.widthMid * 0.5, opts.widthBot * 0.5, -ny);

    const absX = Math.abs(nx);
    const absY = Math.abs(ny);
    const cornerOverlap = Math.max(0, absX + absY - (2 - cornerCut * 2));
    const cornerScale = 1 - cornerOverlap * 0.3;

    const x = nx * halfW * cornerScale;
    let y = ny * (opts.height * 0.5) * cornerScale;
    if (archBot !== 0 && ny < 0) {
      y += (1 - nx * nx) * archBot * (-ny);
    }

    const radialEdge = Math.min(1, Math.hypot(nx * 0.88, ny * 0.88));
    const bevelFactor = 1 - Math.pow(Math.max(0, (radialEdge - 0.68) / 0.32), 1.6) * 0.6;
    const bendZ = nx * nx * opts.curveX + ny * ny * opts.curveY;
    const frontBulge = uz < 0 ? -(1 - radialEdge * radialEdge) * opts.thickness * 0.26 : 0;
    const ribOffset =
      uz < 0 && ribCount > 0 && absX < 0.78 && absY < 0.78
        ? Math.sin(ny * Math.PI * ribCount) * -ribDepth
        : 0;
    const z = uz * bevelFactor + bendZ + frontBulge + ribOffset;

    pos.setXYZ(i, x, y, z);
  }

  return bakeVertexAmbientOcclusion(geo, (x, y, z, nx, ny, nz) => {
    const edgeHighlight = Math.abs(nx) * 0.06 + Math.max(0, ny) * 0.08;
    const backShadow = nz > 0.2 ? -0.25 : 0;
    return 0.94 + edgeHighlight + backShadow;
  });
}

// 7. Sculpted Ops-Core FAST High-Cut Ballistic Helmet Shell (High-cut ear arches, occipital nape, raised crown vent channels)
const sharedOpsCoreHelmetShellGeo = (() => {
  const geo = new THREE.SphereGeometry(0.136, 20, 14);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const r = Math.hypot(x, y, z) || 1;
    const nx = x / r;
    const ny = y / r;
    const nz = z / r;

    // Only keep upper & rear cranial shell; trim out face opening (nz < -0.32 and ny < 0.24) and high-cut ear arches
    // Instead of deleting vertices, we sculpt the lower rim into a smooth high-cut ballistic helmet contour!
    if (ny < -0.38) {
      y = -0.38 * 0.136;
    }

    // High-cut ear arch on sides (|nx| > 0.65, nz between -0.35 and +0.25)
    const earZone =
      Math.max(0, Math.abs(nx) - 0.58) *
      Math.exp(-Math.pow((nz + 0.05) * 3.2, 2));
    if (ny < 0.12 && earZone > 0) {
      y = Math.max(y, (-0.18 + earZone * 0.55) * 0.136);
    }

    // Brow line cut above visor (nz < -0.45, ny < 0.26)
    if (nz < -0.42 && ny < 0.28) {
      const browArch = (1 - nx * nx * 0.65) * 0.24;
      y = Math.max(y, browArch * 0.136);
    }

    // Raised central crown ridge & twin ventilation channels on top of helmet (ny > 0.35)
    let crownRelief = 0;
    if (ny > 0.32) {
      const absX = Math.abs(nx);
      if (absX < 0.24) {
        crownRelief = 0.0045;
      } else if (absX > 0.28 && absX < 0.44) {
        crownRelief = 0.0025;
      }
    }

    // Slight elongated cranial proportion (narrower temple-to-temple, deeper front-to-back)
    x = x * 0.94 + nx * crownRelief;
    y = y * 0.96 + ny * crownRelief + 0.022;
    z = z * 1.07 + nz * crownRelief + 0.008;

    pos.setXYZ(i, x, y, z);
  }

  return bakeVertexAmbientOcclusion(geo, (_x, y, _z, _nx, ny, _nz) => {
    return 0.88 + Math.max(0, ny) * 0.14 + (y > 0.06 ? 0.04 : -0.06);
  });
})();

// 8. Sculpted Half-Face Ballistic Mandible & Cheek-Weld Respirator Guard (Replaces primitive cylinder!)
const sharedSculptedMandibleGeo = (() => {
  return createSculptedTacticalPlateGeo({
    widthTop: 0.195,
    widthMid: 0.182,
    widthBot: 0.105,
    height: 0.092,
    thickness: 0.024,
    curveX: 0.068,
    curveY: 0.018,
    cornerCut: 0.28,
    segsX: 24,
    segsY: 16,
  });
})();

// 9. Sculpted Low-Profile Crye AirFlex Combat Knee Pad Cap
const sharedSculptedKneeCapGeo = (() => {
  return createSculptedTacticalPlateGeo({
    widthTop: 0.088,
    widthMid: 0.104,
    widthBot: 0.078,
    height: 0.108,
    thickness: 0.02,
    curveX: 0.032,
    curveY: 0.022,
    cornerCut: 0.28,
    ribCount: 2,
    ribDepth: 0.0025,
  });
})();

// 10. Sculpted 3D Trouser Side Cargo Pocket with Flap
const sharedCargoPocketGeo = (() => {
  return createSculptedTacticalPlateGeo({
    widthTop: 0.092,
    widthMid: 0.098,
    widthBot: 0.09,
    height: 0.145,
    thickness: 0.026,
    curveX: 0.02,
    curveY: 0.008,
    cornerCut: 0.16,
    ribCount: 1,
    ribDepth: 0.003,
  });
})();

// 11. Sculpted 3D JPC SAPI Front Ballistic Plate Carrier Bag (Full Pectoral Breadth)
const sharedJpcFrontPlateGeo = (() => {
  return createSculptedTacticalPlateGeo({
    widthTop: 0.245,
    widthMid: 0.328,
    widthBot: 0.278,
    height: 0.295,
    thickness: 0.032,
    curveX: 0.048,
    curveY: 0.018,
    cornerCut: 0.22,
    segsX: 24,
    segsY: 24,
  });
})();

// 12. Sculpted 3D JPC SAPI Rear Ballistic Plate Carrier Bag
const sharedJpcRearPlateGeo = (() => {
  return createSculptedTacticalPlateGeo({
    widthTop: 0.235,
    widthMid: 0.312,
    widthBot: 0.268,
    height: 0.295,
    thickness: 0.036,
    curveX: -0.044,
    curveY: -0.016,
    cornerCut: 0.22,
  });
})();

// 13. Sculpted Deltoid Shoulder Armor Pad (Follows natural upper-arm anatomy with deep wrap-around contour)
const sharedDeltoidPadGeo = (() => {
  return createSculptedTacticalPlateGeo({
    widthTop: 0.112,
    widthMid: 0.136,
    widthBot: 0.102,
    height: 0.155,
    thickness: 0.018,
    curveX: 0.056,
    curveY: 0.024,
    cornerCut: 0.26,
    archBot: 0.012,
  });
})();

// 14. Sculpted Lowa Zephyr Tactical Combat Boot Upper & Lugged Sole
const sharedBootUpperGeo = (() => {
  const geo = new THREE.BoxGeometry(0.096, 0.095, 0.215, 8, 6, 10);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) / 0.096; // -0.5 .. +0.5
    const uy = pos.getY(i) / 0.095; // -0.5 .. +0.5
    const uz = pos.getZ(i) / 0.215; // -0.5 (toe) .. +0.5 (heel)

    const nx = ux * 2; // -1 .. +1
    const ny = uy * 2; // -1 .. +1
    const tFront = 0.5 - uz; // 0 at heel (+Z) -> 1 at toe (-Z)

    // Anatomical foot width: narrow heel, wider ball of foot (tFront ~ 0.68), rounded toe box
    const widthProfile =
      tFront < 0.65
        ? THREE.MathUtils.lerp(0.036, 0.047, tFront / 0.65)
        : THREE.MathUtils.lerp(0.047, 0.028, Math.pow((tFront - 0.65) / 0.35, 1.5));

    // Instep & ankle slope: high at ankle collar (tFront < 0.42), sloping down over instep to rounded toe cap
    const topHeight =
      tFront < 0.38
        ? 0.052
        : THREE.MathUtils.lerp(0.052, 0.018, Math.pow((tFront - 0.38) / 0.62, 0.82));
    const botHeight = -0.042;

    const radial = Math.min(1, Math.hypot(nx * 0.85, ny * 0.85));
    const roundness = 1 - Math.pow(Math.max(0, radial - 0.55) / 0.45, 1.8) * 0.26;

    const x = nx * widthProfile * roundness;
    const y = THREE.MathUtils.lerp(botHeight, topHeight, uy + 0.5) * roundness;
    const z = uz * 0.215 - 0.035;

    pos.setXYZ(i, x, y, z);
  }

  return bakeVertexAmbientOcclusion(geo, (_x, y, _z, _nx, ny) => {
    return 0.84 + Math.max(0, ny) * 0.14 + (y < -0.025 ? -0.18 : 0.05);
  });
})();

const sharedBootLugSoleGeo = (() => {
  const geo = new THREE.BoxGeometry(0.102, 0.022, 0.224, 8, 2, 10);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) / 0.102;
    const uy = pos.getY(i) / 0.022;
    const uz = pos.getZ(i) / 0.224;
    const nx = ux * 2;
    const tFront = 0.5 - uz;

    const widthProfile =
      tFront < 0.65
        ? THREE.MathUtils.lerp(0.039, 0.05, tFront / 0.65)
        : THREE.MathUtils.lerp(0.05, 0.031, Math.pow((tFront - 0.65) / 0.35, 1.45));

    // Arch cutout under midfoot (tFront ~ 0.38 .. 0.55) + Vibram lug teeth on bottom (uy < 0)
    const archLift =
      uy < 0 && tFront > 0.34 && tFront < 0.56
        ? Math.sin(((tFront - 0.34) / 0.22) * Math.PI) * 0.005
        : 0;
    const lugTooth =
      uy < 0 && Math.abs(nx) > 0.35 && Math.sin(tFront * Math.PI * 16) > 0.2 ? -0.003 : 0;
    const toeUpsweep = tFront > 0.82 ? Math.pow((tFront - 0.82) / 0.18, 1.8) * 0.009 : 0;

    const x = nx * widthProfile;
    const y = uy * 0.022 - 0.044 + archLift + lugTooth + toeUpsweep;
    const z = uz * 0.224 - 0.035;

    pos.setXYZ(i, x, y, z);
  }

  return bakeVertexAmbientOcclusion(geo, (_x, y) => (y < -0.045 ? 0.65 : 0.88));
})();

export interface VanguardOperatorMaterials {
  armorMat: THREE.MeshPhysicalMaterial;
  secondaryPlateMat: THREE.MeshPhysicalMaterial;
  trimMetallicMat: THREE.MeshPhysicalMaterial;
  suitMat: THREE.MeshPhysicalMaterial;
  vestPolymerMat: THREE.MeshStandardMaterial;
  bootLeatherMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  gunmetalHardwareMat: THREE.MeshStandardMaterial;
  visorGlassMat: THREE.MeshPhysicalMaterial;
  visorHudEmissiveMat: THREE.MeshStandardMaterial;
  reactorCoreGlowMat: THREE.MeshBasicMaterial;
}

export function createVanguardOperatorMaterials(pal: {
  primaryArmorHex: number;
  secondaryPlateHex: number;
  accentHex: number;
  trimHex: number;
  undersuitHex: number;
}): VanguardOperatorMaterials {
  // 1. Ballistic Composite Armor Plates (Bead-blasted carbon-slate composite with crisp edge catch)
  const armorMat = new THREE.MeshPhysicalMaterial({
    color: pal.primaryArmorHex,
    roughness: 0.48,
    metalness: 0.42,
    clearcoat: 0.14,
    clearcoatRoughness: 0.36,
    normalMap: armorCompositeMaps.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: armorCompositeMaps.roughnessMap,
    vertexColors: true,
    envMapIntensity: 0.36,
  });
  armorMat.userData.customEnvIntensity = 0.36;

  // 2. Secondary Tactical Gunmetal Trim & Structural Plates
  const secondaryPlateMat = new THREE.MeshPhysicalMaterial({
    color: pal.secondaryPlateHex,
    roughness: 0.4,
    metalness: 0.54,
    clearcoat: 0.16,
    clearcoatRoughness: 0.3,
    normalMap: armorCompositeMaps.normalMap,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: armorCompositeMaps.roughnessMap,
    vertexColors: true,
    envMapIntensity: 0.44,
  });
  secondaryPlateMat.userData.customEnvIntensity = 0.44;

  // 3. Anodized Brushed Sovereign Gold (Chest insignia, Pauldron borders, Knee chevrons, Cobra buckles & Armor bevels)
  const trimMetallicMat = new THREE.MeshPhysicalMaterial({
    color: pal.trimHex,
    emissive: new THREE.Color(pal.trimHex),
    emissiveIntensity: 0.24,
    roughness: 0.24,
    metalness: 0.84,
    anisotropy: 0.55,
    clearcoat: 0.38,
    clearcoatRoughness: 0.16,
    normalMap: armorCompositeMaps.normalMap,
    normalScale: new THREE.Vector2(0.14, 0.14),
    envMapIntensity: 1.05,
  });
  trimMetallicMat.userData.customEnvIntensity = 1.05;

  // 4. Ripstop NyCo Combat Uniform Fabric (Rich dark tactical charcoal-black cloth with clear 3D form shading & suppressed plastic rim)
  const suitMat = new THREE.MeshPhysicalMaterial({
    color: pal.undersuitHex,
    roughness: 0.84,
    metalness: 0.06,
    specularIntensity: 0.28,
    specularColor: new THREE.Color(0x222938),
    clearcoat: 0,
    normalMap: ripstopMaps.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    vertexColors: true,
    envMapIntensity: 0.16,
  });
  suitMat.userData.customEnvIntensity = 0.16;

  // 5. 1000D Cordura Nylon & MOLLE Webbing (JPC carrier bag, pouches, cargo pockets)
  const vestPolymerMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e2430,
    roughness: 0.76,
    metalness: 0.12,
    specularIntensity: 0.32,
    specularColor: new THREE.Color(0x283244),
    normalMap: corduraMaps.normalMap,
    normalScale: new THREE.Vector2(0.48, 0.48),
    vertexColors: true,
    envMapIntensity: 0.22,
  });
  vestPolymerMat.userData.customEnvIntensity = 0.22;

  // 6. Full-Grain Tactical Leather (Combat Boots & Glove Palms)
  const bootLeatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a202c,
    roughness: 0.54,
    metalness: 0.18,
    specularIntensity: 0.4,
    normalMap: tacticalLeatherMaps.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    vertexColors: true,
    envMapIntensity: 0.25,
  });
  bootLeatherMat.userData.customEnvIntensity = 0.25;

  // 7. Matte Vulcanized Tactical Rubber (Vibram Soles, Knee Pad Surround, Goggle Frame)
  const rubberMat = new THREE.MeshPhysicalMaterial({
    color: 0x12161f,
    roughness: 0.78,
    metalness: 0.08,
    specularIntensity: 0.22,
    normalMap: tacticalLeatherMaps.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    vertexColors: true,
    envMapIntensity: 0.14,
  });
  rubberMat.userData.customEnvIntensity = 0.14;

  // 8. Dark Machined Gunmetal Hardware (Rails, Bolts, Buckles, NVG Shroud)
  const gunmetalHardwareMat = new THREE.MeshStandardMaterial({
    color: 0x222a3a,
    roughness: 0.32,
    metalness: 0.72,
    normalMap: armorCompositeMaps.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    envMapIntensity: 0.58,
  });
  gunmetalHardwareMat.userData.customEnvIntensity = 0.58;

  // 9. Dichroic Gold-Iridium Ballistic Visor Lens
  const visorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: visorDichroicTex,
    emissive: 0xd98a18,
    emissiveMap: visorDichroicTex,
    emissiveIntensity: 0.26,
    roughness: 0.08,
    metalness: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    normalMap: armorCompositeMaps.normalMap,
    normalScale: new THREE.Vector2(0.05, 0.05),
    envMapIntensity: 0.95,
  });
  visorGlassMat.userData.customEnvIntensity = 0.95;

  // 10. Subtle Cyan Optical Telemetry Accent
  const visorHudEmissiveMat = new THREE.MeshStandardMaterial({
    color: pal.accentHex,
    emissive: pal.accentHex,
    emissiveIntensity: 1.85,
    roughness: 0.16,
    metalness: 0.8,
  });

  const reactorCoreGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });

  return {
    armorMat,
    secondaryPlateMat,
    trimMetallicMat,
    suitMat,
    vestPolymerMat,
    bootLeatherMat,
    rubberMat,
    gunmetalHardwareMat,
    visorGlassMat,
    visorHudEmissiveMat,
    reactorCoreGlowMat,
  };
}

export {
  sharedLeftThighGeo,
  sharedRightThighGeo,
  sharedLeftCalfGeo,
  sharedRightCalfGeo,
  sharedLeftUpperArmGeo,
  sharedRightUpperArmGeo,
  sharedLeftForearmGeo,
  sharedRightForearmGeo,
  sharedOpsCoreHelmetShellGeo,
  sharedSculptedMandibleGeo,
  sharedSculptedKneeCapGeo,
  sharedCargoPocketGeo,
  sharedJpcFrontPlateGeo,
  sharedJpcRearPlateGeo,
  sharedDeltoidPadGeo,
  sharedBootUpperGeo,
  sharedBootLugSoleGeo,
};
