import * as THREE from 'three';

/**
 * Procedural PBR Micro-Surface Bump/Roughness Textures & Custom GLSL Shaders
 * for Project 54 Ultra Legendary Weapons.
 *
 * Works seamlessly in both browser (Canvas 2D) and Node unit-test environments
 * by generating deterministic procedural DataTextures on the CPU.
 */

export type SurfacePatternType =
  | 'carbon_fiber'
  | 'damascus_steel'
  | 'obsidian_fracture'
  | 'dragon_scales'
  | 'royal_filigree'
  | 'machined_titanium'
  | 'hex_honeycomb'
  | 'stippled_polymer'
  | 'knurled_metal'
  | 'bead_blasted_alloy'
  | 'blued_steel'
  | 'walnut_wood'
  | 'matte_rubber'
  | 'parkerized_steel'
  | 'checkered_grip'
  | 'hangar_deck_plate';

export type SurfacePatternKind = SurfacePatternType;

const textureCache = new Map<SurfacePatternType, THREE.DataTexture>();
const normalTextureCache = new Map<SurfacePatternType, THREE.DataTexture>();
const roughnessTextureCache = new Map<SurfacePatternType, THREE.DataTexture>();
let cachedSparkTexture: THREE.DataTexture | null = null;
let cachedContactShadowTexture: THREE.DataTexture | null = null;

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash2d(x: number, y: number): number {
  return fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453123);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy);
  const b = hash2d(ix + 1, iy);
  const c = hash2d(ix, iy + 1);
  const d = hash2d(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    val += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function evaluatePatternHeight(pattern: SurfacePatternType, x: number, y: number, size: number): number {
  const wx = ((x % size) + size) % size;
  const wy = ((y % size) + size) % size;
  const u = wx / size;
  const v = wy / size;

  if (pattern === 'carbon_fiber') {
    const cellX = Math.floor(wx / 4) % 4;
    const cellY = Math.floor(wy / 4) % 4;
    const localX = (wx % 4) / 4;
    const localY = (wy % 4) / 4;
    const warp = (cellX + cellY) % 4 < 2;
    const profile = warp
      ? Math.sin(localX * Math.PI) * (0.85 + 0.15 * Math.cos(localY * Math.PI * 4))
      : Math.sin(localY * Math.PI) * (0.85 + 0.15 * Math.cos(localX * Math.PI * 4));
    return 0.25 + profile * 0.7;
  }
  if (pattern === 'damascus_steel') {
    const n = fbm(u * 8, v * 8, 4);
    const swirl = Math.sin((u * 14 + v * 6 + n * 4.5) * Math.PI * 2);
    return 0.5 + 0.45 * swirl;
  }
  if (pattern === 'obsidian_fracture') {
    const n1 = fbm(u * 10, v * 10, 4);
    const ridge = 1.0 - Math.abs(fbm(u * 14 + n1, v * 14 - n1, 3) * 2.0 - 1.0);
    return Math.pow(ridge, 2.2);
  }
  if (pattern === 'dragon_scales') {
    const row = Math.floor(v * 16);
    const offsetU = (u * 16 + (row % 2) * 0.5) % 1;
    const offsetV = (v * 16) % 1;
    const dx = offsetU - 0.5;
    const dy = offsetV - 0.65;
    const dist = Math.sqrt(dx * dx * 1.4 + dy * dy);
    return dist < 0.52 ? Math.cos(dist * Math.PI * 0.9) * (0.4 + 0.6 * offsetV) : 0.12;
  }
  if (pattern === 'royal_filigree') {
    const wave1 = Math.sin(u * Math.PI * 16) * Math.cos(v * Math.PI * 16);
    const wave2 = Math.sin((u + v) * Math.PI * 24);
    const n = fbm(u * 12, v * 12, 3);
    return 0.5 + 0.28 * wave1 + 0.18 * wave2 + (n - 0.5) * 0.15;
  }
  if (pattern === 'hex_honeycomb') {
    const gx = u * 18;
    const gy = v * 18 * 1.1547;
    const row = Math.floor(gy);
    const fx = (gx + (row % 2) * 0.5) % 1 - 0.5;
    const fy = (gy % 1) - 0.5;
    const d = Math.max(Math.abs(fx), Math.abs(fx) * 0.5 + Math.abs(fy) * 0.866);
    return d > 0.42 ? 0.15 : 0.78 - d * 0.4;
  }
  if (pattern === 'stippled_polymer') {
    // High-frequency tactical pistol-grip & polymer handguard stippling
    const grain = hash2d(wx, wy) * 0.45 + smoothNoise(u * 38, v * 38) * 0.55;
    const microGrid = Math.abs(Math.sin(u * Math.PI * 28) * Math.sin(v * Math.PI * 28));
    return 0.25 + grain * 0.48 + microGrid * 0.24;
  }
  if (pattern === 'knurled_metal') {
    // Precision 45-degree diamond knurling for scope turrets, suppressor collars, charging knobs
    const d1 = Math.abs(fract((u + v) * 20) - 0.5) * 2.0;
    const d2 = Math.abs(fract((u - v + 4) * 20) - 0.5) * 2.0;
    const pyramid = Math.min(d1, d2);
    return 0.12 + pyramid * 0.85;
  }
  if (pattern === 'bead_blasted_alloy') {
    // Fine Type-III hard-anodized CNC receiver aluminum with subtle bead-blast grain & crisp panel seams
    const bead = hash2d(wx * 1.3, wy * 1.3) * 0.14 + fbm(u * 18, v * 18, 3) * 0.16;
    const microMill = Math.sin(v * Math.PI * 48) * 0.04;
    const seamX = Math.abs(fract(u * 2) - 0.5) < 0.014 ? -0.28 : 0;
    const seamY = Math.abs(fract(v * 2) - 0.5) < 0.014 ? -0.28 : 0;
    return 0.62 + bead + microMill + seamX + seamY;
  }
  if (pattern === 'blued_steel') {
    // Cold-hammer-forged longitudinal brushed gunmetal / blued steel
    const longitudinal = smoothNoise(u * 8, v * 58) * 0.22 + Math.sin(v * Math.PI * 72) * 0.06;
    const wear = fbm(u * 6, v * 6, 3) * 0.16;
    return 0.52 + longitudinal + wear;
  }
  if (pattern === 'walnut_wood') {
    // Authentic oiled walnut stock & AK handguard wood grain with subtle fibrous pores
    const warp = fbm(u * 4.5, v * 16.0, 4) * 1.85;
    const ring = 0.5 + 0.5 * Math.sin((u * 10.0 + warp) * Math.PI * 2);
    const pore = smoothNoise(u * 44, v * 8) * 0.18;
    return 0.28 + ring * 0.52 + pore;
  }
  if (pattern === 'matte_rubber') {
    // Ribbed recoil pad / overmolded elastomer micro-grain
    const ribs = 0.5 + 0.5 * Math.sin(v * Math.PI * 24);
    const crumb = hash2d(wx, wy) * 0.22;
    return 0.22 + ribs * 0.52 + crumb;
  }
  if (pattern === 'parkerized_steel') {
    // Matte zinc-phosphate military parkerized finish: fine crystalline micro-pitting + subtle forged sheen variation
    const crystals = hash2d(wx * 1.7, wy * 1.7) * 0.22 + smoothNoise(u * 42, v * 42) * 0.20;
    const forging = fbm(u * 9, v * 9, 3) * 0.14;
    return 0.44 + crystals + forging;
  }
  if (pattern === 'checkered_grip') {
    // Precision 24-LPI diamond checkering for walnut rifle stocks, 1911/revolver panels, and pump forends
    const c1 = Math.abs(fract((u + v) * 26) - 0.5) * 2.0;
    const c2 = Math.abs(fract((u - v + 4) * 26) - 0.5) * 2.0;
    const diamond = Math.min(c1, c2);
    const woodPore = smoothNoise(u * 30, v * 10) * 0.12;
    return 0.16 + diamond * 0.72 + woodPore;
  }
  if (pattern === 'hangar_deck_plate') {
    // Architectural beveled metallic floor tiles with drainage grooves & subtle anti-slip tread
    const tileU = fract(u * 2);
    const tileV = fract(v * 2);
    const edgeDist = Math.min(tileU, 1 - tileU, tileV, 1 - tileV);
    const groove = edgeDist < 0.025 ? -0.45 : edgeDist < 0.05 ? -0.14 : 0;
    const tread = ((Math.floor(u * 32) + Math.floor(v * 32)) % 2 === 0 ? 0.05 : -0.05) *
      (Math.abs(fract(u * 32) - 0.5) < 0.22 ? 1 : 0);
    const grain = fbm(u * 12, v * 12, 3) * 0.14;
    return Math.max(0.05, Math.min(0.98, 0.68 + groove + tread + grain));
  }
  // 'machined_titanium': CNC brushed micro-grooves + panel seams
  const brush = Math.sin(v * Math.PI * 64) * 0.12;
  const seamX = Math.abs((u * 4) % 1 - 0.5) < 0.03 ? -0.35 : 0;
  const seamY = Math.abs((v * 4) % 1 - 0.5) < 0.03 ? -0.35 : 0;
  return 0.65 + brush + seamX + seamY;
}

let proceduralTextureSize: 64 | 128 = 128;

export function setProceduralTextureResolution(size: 64 | 128): void {
  proceduralTextureSize = size === 64 ? 64 : 128;
}

export function getProceduralTextureCacheStats(): {
  count: number;
  resolution: number;
  estimatedBytes: number;
} {
  const count =
    textureCache.size +
    normalTextureCache.size +
    roughnessTextureCache.size +
    (cachedSparkTexture ? 1 : 0) +
    (cachedContactShadowTexture ? 1 : 0);
  const perMapBytes = proceduralTextureSize * proceduralTextureSize * 4 * 1.33; // includes mip chain
  return {
    count,
    resolution: proceduralTextureSize,
    estimatedBytes: Math.round(count * perMapBytes),
  };
}

export function getSurfaceBumpTexture(pattern: SurfacePatternType): THREE.DataTexture {
  const cached = textureCache.get(pattern);
  if (cached) return cached;

  const size = proceduralTextureSize;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = evaluatePatternHeight(pattern, x, y, size);
      const byte = Math.max(0, Math.min(255, Math.round(h * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.repeat.set(
    pattern === 'hangar_deck_plate' ? 4 : pattern === 'walnut_wood' ? 3 : 3,
    pattern === 'hangar_deck_plate' ? 4 : pattern === 'walnut_wood' ? 3 : 3
  );
  tex.needsUpdate = true;
  textureCache.set(pattern, tex);
  return tex;
}

/**
 * Generates a physically-calibrated roughness modulation map (valleys rougher, ridges slightly smoother)
 * so firearm receivers, barrels, polymer grips, wood stocks, and hangar tiles exhibit authentic PBR light break-up.
 */
export function getSurfaceRoughnessTexture(pattern: SurfacePatternType): THREE.DataTexture {
  const cached = roughnessTextureCache.get(pattern);
  if (cached) return cached;

  const size = proceduralTextureSize;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = evaluatePatternHeight(pattern, x, y, size);
      // Higher ridges catch crisper speculars (lower multiplier), recesses trap micro-occlusion (higher multiplier)
      const variation =
        pattern === 'stippled_polymer' || pattern === 'matte_rubber' || pattern === 'checkered_grip'
          ? 0.86 + (1 - h) * 0.14
          : pattern === 'bead_blasted_alloy' || pattern === 'blued_steel' || pattern === 'parkerized_steel'
            ? 0.78 + (1 - h) * 0.22
            : 0.72 + (1 - h) * 0.28;
      const byte = Math.max(0, Math.min(255, Math.round(variation * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.repeat.set(
    pattern === 'hangar_deck_plate' ? 4 : pattern === 'walnut_wood' ? 3 : 3,
    pattern === 'hangar_deck_plate' ? 4 : pattern === 'walnut_wood' ? 3 : 3
  );
  tex.needsUpdate = true;
  roughnessTextureCache.set(pattern, tex);
  return tex;
}

/**
 * Generates a true RGB tangent-space normal map from the procedural surface heightfield
 * so angled light grazes across carbon-fiber weaves, Damascus steel, scales, knurling, stippling, and CNC grooves.
 */
export function getSurfaceNormalTexture(pattern: SurfacePatternType): THREE.DataTexture {
  const cached = normalTextureCache.get(pattern);
  if (cached) return cached;

  const size = proceduralTextureSize;
  const data = new Uint8Array(size * size * 4);
  const strength =
    pattern === 'obsidian_fracture' || pattern === 'knurled_metal' || pattern === 'checkered_grip'
      ? 1.45
      : pattern === 'dragon_scales'
        ? 1.22
        : pattern === 'walnut_wood'
          ? 0.95
          : pattern === 'stippled_polymer' || pattern === 'matte_rubber'
            ? 1.35
            : pattern === 'bead_blasted_alloy' || pattern === 'blued_steel' || pattern === 'parkerized_steel'
              ? 0.98
              : 1.15;

  // Pre-evaluate and 3x3 Gaussian-filter heightfield so Ultra Legendary normals stay smooth with zero pixel static
  const rawH = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      rawH[y * size + x] = evaluatePatternHeight(pattern, x, y, size);
    }
  }
  const sampleRaw = (ix: number, iy: number): number => {
    const wx = ((ix % size) + size) % size;
    const wy = ((iy % size) + size) % size;
    return rawH[wy * size + wx];
  };
  const smoothH = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      smoothH[y * size + x] =
        (sampleRaw(x - 1, y - 1) +
          2 * sampleRaw(x, y - 1) +
          sampleRaw(x + 1, y - 1) +
          2 * sampleRaw(x - 1, y) +
          4 * sampleRaw(x, y) +
          2 * sampleRaw(x + 1, y) +
          sampleRaw(x - 1, y + 1) +
          2 * sampleRaw(x, y + 1) +
          sampleRaw(x + 1, y + 1)) *
        (1 / 16);
    }
  }
  const sampleSmooth = (ix: number, iy: number): number => {
    const wx = ((ix % size) + size) % size;
    const wy = ((iy % size) + size) % size;
    return smoothH[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = sampleSmooth(x - 1, y);
      const hR = sampleSmooth(x + 1, y);
      const hD = sampleSmooth(x, y - 1);
      const hU = sampleSmooth(x, y + 1);

      const dx = (hL - hR) * strength;
      const dy = (hD - hU) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const nx = dx * invLen * 0.5 + 0.5;
      const ny = dy * invLen * 0.5 + 0.5;
      const nz = dz * invLen * 0.5 + 0.5;

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(nx * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 255)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(nz * 255)));
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.repeat.set(
    pattern === 'hangar_deck_plate' ? 4 : 2,
    pattern === 'hangar_deck_plate' ? 4 : 2
  );
  tex.needsUpdate = true;
  normalTextureCache.set(pattern, tex);
  return tex;
}

/**
 * Generates a soft radial dark AO contact shadow texture for grounding operators and weapon cradles.
 */
export function getContactShadowTexture(): THREE.DataTexture {
  if (cachedContactShadowTexture) return cachedContactShadowTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const ny = ((y + 0.5) / size) * 2 - 1;
      const r = Math.sqrt(nx * nx + ny * ny);
      const alpha = Math.pow(Math.max(0, 1 - r), 2.1) * 0.82;
      const idx = (y * size + x) * 4;
      data[idx] = 2;
      data[idx + 1] = 4;
      data[idx + 2] = 8;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.needsUpdate = true;
  cachedContactShadowTexture = tex;
  return tex;
}

/**
 * Generates a 64x64 RGBA radial soft-glow + star-flare particle sprite texture
 * so THREE.Points render as luminous circular sparks/embers instead of blocky squares.
 */
export function getRadialSparkParticleTexture(): THREE.DataTexture {
  if (cachedSparkTexture) return cachedSparkTexture;

  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size * 2 - 1;
      const ny = (y + 0.5) / size * 2 - 1;
      const r = Math.sqrt(nx * nx + ny * ny);
      const radial = Math.max(0, 1.0 - r);
      const softCore = Math.pow(radial, 2.2);
      // Subtle 4-point star flare + hot white-hot center
      const crossX = Math.exp(-Math.abs(ny) * 9.0) * Math.max(0, 1.0 - Math.abs(nx));
      const crossY = Math.exp(-Math.abs(nx) * 9.0) * Math.max(0, 1.0 - Math.abs(ny));
      const intensity = Math.min(1.0, softCore * 0.88 + (crossX + crossY) * 0.28);
      const coreBoost = Math.min(1.0, intensity * 1.25);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(coreBoost * 255);
      data[idx + 1] = Math.round(coreBoost * 255);
      data[idx + 2] = Math.round(coreBoost * 255);
      data[idx + 3] = Math.round(intensity * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.needsUpdate = true;
  cachedSparkTexture = tex;
  return tex;
}

export const getProceduralSurfaceTexture = getSurfaceBumpTexture;

export interface RichPbrMaterialOptions {
  metalness?: number;
  roughness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  emissiveHex?: number;
  emissiveIntensity?: number;
  pattern?: SurfacePatternType;
  bumpScale?: number;
  normalScale?: number;
  iridescence?: number;
}

const richPbrMaterialCache = new Map<string, THREE.MeshPhysicalMaterial>();
const crystalMaterialCache = new Map<string, THREE.MeshPhysicalMaterial>();

export function createRichPbrMaterial(
  colorHex: number,
  options?: RichPbrMaterialOptions
): THREE.MeshPhysicalMaterial {
  const pattern = options?.pattern ?? 'machined_titanium';
  const metalness = options?.metalness ?? 0.88;
  const roughness = options?.roughness ?? 0.17;
  const clearcoat = options?.clearcoat ?? 0.82;
  const clearcoatRoughness = options?.clearcoatRoughness ?? 0.1;
  const emissiveHex = options?.emissiveHex ?? 0x000000;
  const emissiveIntensity = options?.emissiveIntensity ?? 0;
  const bumpScale = options?.bumpScale ?? 0.012;
  const nScale = options?.normalScale ?? 0.42;

  // Cache static non-emissive PBR armor materials so all 54 weapons share compiled GPU shader programs
  const isCacheable = emissiveIntensity === 0;
  const cacheKey = isCacheable
    ? `${colorHex}_${pattern}_${metalness.toFixed(2)}_${roughness.toFixed(2)}_${clearcoat.toFixed(2)}_${bumpScale.toFixed(3)}_${nScale.toFixed(2)}`
    : '';
  if (isCacheable) {
    const hit = richPbrMaterialCache.get(cacheKey);
    if (hit) return hit;
  }

  const normTex = getSurfaceNormalTexture(pattern);
  const cleanNormalScale = Math.min(nScale, 0.16);
  const iridescence =
    options?.iridescence ??
    (pattern === 'royal_filigree' || pattern === 'dragon_scales' ? 0.24 : 0.10);
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness,
    roughness,
    clearcoat,
    clearcoatRoughness,
    anisotropy: metalness >= 0.7 ? 0.45 : 0.15,
    iridescence,
    iridescenceIOR: 1.38,
    emissive: new THREE.Color(emissiveHex),
    emissiveIntensity,
    normalMap: normTex,
    normalScale: new THREE.Vector2(cleanNormalScale, cleanNormalScale),
    envMapIntensity: 0.94,
  });
  if (isCacheable) {
    mat.userData.__sharedUltraMat = true;
    richPbrMaterialCache.set(cacheKey, mat);
  }
  return mat;
}

export function createFacetedCrystalMaterial(
  colorHex: number,
  opacityOrEmissive: number = 0.34,
  maybeOpacity?: number
): THREE.MeshPhysicalMaterial {
  const isSecondArgOpacity = opacityOrEmissive <= 1.0 && maybeOpacity === undefined;
  const opacity = isSecondArgOpacity ? opacityOrEmissive : (maybeOpacity ?? 0.38);
  const emissiveHex = isSecondArgOpacity ? colorHex : opacityOrEmissive;
  const cacheKey = `${colorHex}_${emissiveHex}_${opacity.toFixed(3)}`;
  const cached = crystalMaterialCache.get(cacheKey);
  if (cached) return cached;

  const col = new THREE.Color(colorHex);
  const em = new THREE.Color(emissiveHex);
  const mat = new THREE.MeshPhysicalMaterial({
    color: col,
    emissive: em,
    emissiveIntensity: 0.42,
    metalness: 0.14,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.30,
    iridescenceIOR: 1.45,
    reflectivity: 1.0,
    transparent: true,
    opacity,
    depthWrite: false,
    normalMap: getSurfaceNormalTexture('obsidian_fracture'),
    normalScale: new THREE.Vector2(0.18, 0.18),
    envMapIntensity: 1.12,
  });
  mat.userData.__sharedUltraMat = true;
  crystalMaterialCache.set(cacheKey, mat);
  return mat;
}

export type ReactorShaderStyle = 'plasma' | 'singularity' | 'magma' | 'bio_venom';

/**
 * Advanced Volumetric Swirling Plasma / Singularity / Magma ShaderMaterial
 * with Fresnel rim brilliance, multi-octave plasma filaments, and animated core displacement.
 */
export function createMasterReactorShaderMaterial(
  arg1: ReactorShaderStyle | number,
  arg2: number,
  arg3?: number,
  arg4?: ReactorShaderStyle
): THREE.ShaderMaterial {
  let style: ReactorShaderStyle = 'plasma';
  let primaryHex = 0x00f5ff;
  let secondaryHex = 0xfbbf24;
  let rimHex = 0x00f5ff;

  if (typeof arg1 === 'string') {
    style = arg1;
    primaryHex = arg2;
    secondaryHex = arg3 ?? arg2;
    rimHex = arg2;
  } else {
    primaryHex = arg1;
    secondaryHex = arg2;
    rimHex = arg3 ?? arg1;
    style = arg4 ?? 'plasma';
  }

  const modeVal =
    style === 'singularity' ? 1.0 : style === 'magma' ? 2.0 : style === 'bio_venom' ? 3.0 : 0.0;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(primaryHex) },
      uColorB: { value: new THREE.Color(secondaryHex) },
      uColorRim: { value: new THREE.Color(rimHex) },
      uMode: { value: modeVal },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform float uMode;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        float pulse = sin(position.x * 24.0 + uTime * 5.2) * cos(position.y * 24.0 - uTime * 4.4) * sin(position.z * 20.0 + uTime * 3.8);
        float dispAmp = uMode == 1.0 ? 0.0014 : 0.0022;
        vec3 displaced = position + normal * (pulse * dispAmp);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorRim;
      uniform float uMode;
      void main() {
        float ndotv = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - ndotv, 1.75);
        float swirl1 = sin(vLocalPos.x * 32.0 - vLocalPos.y * 24.0 + uTime * 5.8);
        float swirl2 = cos(vLocalPos.y * 36.0 + vLocalPos.z * 28.0 - uTime * 4.8);
        float swirl3 = sin((vLocalPos.x + vLocalPos.z) * 44.0 + uTime * 7.2);
        float filament = 0.5 + 0.5 * sin((swirl1 + swirl2 + swirl3 * 0.5) * 3.14159 + uTime * 3.4);
        float hotArc = pow(max(0.0, sin(vLocalPos.y * 52.0 + swirl1 * 2.5 - uTime * 6.5)), 4.0);

        vec3 baseCol;
        if (uMode == 1.0) {
          // Event-Horizon Singularity: pitch-black dark-matter center with blazing accretion corona & lensing arcs
          float coreDark = smoothstep(0.16, 0.70, fresnel + filament * 0.30);
          baseCol = mix(vec3(0.015, 0.008, 0.04), mix(uColorB, uColorA, filament), coreDark);
          baseCol += uColorRim * (pow(fresnel, 1.3) * 2.8 + hotArc * 1.4);
        } else if (uMode == 2.0) {
          // Molten Magma: dark volcanic obsidian crust islands floating over white-hot lava fissures
          float crack = smoothstep(0.32, 0.82, filament);
          vec3 lavaHot = mix(uColorA * 1.8, vec3(1.0, 0.95, 0.75), pow(crack, 3.0) * 0.65);
          baseCol = mix(uColorB * 0.28, lavaHot, crack) + uColorRim * (fresnel * 1.55 + hotArc * 0.9);
        } else {
          // Plasma / Bio-Venom: high-contrast swirling energy filaments + white-hot core arcs
          baseCol = mix(uColorA, uColorB, filament) * (1.6 + 0.85 * swirl1) + uColorRim * fresnel * 1.95 + vec3(0.85, 0.96, 1.0) * hotArc * 0.75;
        }
        gl_FragColor = vec4(baseCol, 0.97);
      }
    `,
    transparent: true,
  });
}

