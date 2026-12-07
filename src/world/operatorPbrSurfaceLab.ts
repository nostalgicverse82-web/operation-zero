import * as THREE from 'three';

/**
 * OPERATION ZERO — Procedural PBR Surface, Tangent-Space Normal & Ultra-Accurate Blending Lab
 *
 * Synthesizes genuine multi-channel PBR surface tiles (Albedo + Sobel Tangent-Space Normal +
 * Calibrated Roughness + Calibrated Metalness) for all 7 Operators' sculpted armor plates,
 * fabrics, lacquers, and bio-chitin carapaces, plus C2-continuous pose & quaternion blending
 * utilities shared across CharacterAnimator and unit tests.
 */

export type OperatorSurfaceStyle =
  | 'forged_gunmetal'
  | 'rust_ceramic'
  | 'brushed_steel'
  | 'midnight_carbon'
  | 'obsidian_stealth'
  | 'crimson_anodized'
  | 'urushi_lacquer'
  | 'sovereign_gold'
  | 'synth_violet_lacquer'
  | 'cyber_teal_trim'
  | 'bio_chitin'
  | 'bio_vein_shell'
  | 'ripstop_fabric'
  | 'tactical_leather'
  | 'emissive_core';

export interface SwatchTileRect {
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
}

/**
 * Canonical 8-swatch bottom strip layout used by the 5 remastered operators (v = [0.80..0.99]).
 * Each swatch occupies a 1/8th horizontal tile with safe texel padding so anisotropic filtering
 * and mipmaps never bleed across adjacent armor materials.
 */
export const OPERATOR_SWATCH_TILE_RECTS: readonly SwatchTileRect[] = [
  { uMin: 0.000, uMax: 0.125, vMin: 0.80, vMax: 0.99 },
  { uMin: 0.125, uMax: 0.250, vMin: 0.80, vMax: 0.99 },
  { uMin: 0.250, uMax: 0.375, vMin: 0.80, vMax: 0.99 },
  { uMin: 0.375, uMax: 0.500, vMin: 0.80, vMax: 0.99 },
  { uMin: 0.500, uMax: 0.625, vMin: 0.80, vMax: 0.99 },
  { uMin: 0.625, uMax: 0.750, vMin: 0.80, vMax: 0.99 },
  { uMin: 0.750, uMax: 0.875, vMin: 0.80, vMax: 0.99 },
  { uMin: 0.875, uMax: 1.000, vMin: 0.80, vMax: 0.99 },
] as const;

/**
 * Maps local normalized [0..1] x [0..1] geometry coordinates cleanly inside a swatch tile
 * with mip-safe inset margin so every sculpted armor shell displays full brushed metal,
 * carbon weave, seam bevel AO, and tangent-space normal relief without neighbor bleeding.
 */
export function computeSwatchTileUv(
  swatchIdx: number,
  localU: number,
  localV: number,
  rects: readonly SwatchTileRect[] = OPERATOR_SWATCH_TILE_RECTS
): [number, number] {
  const safeIdx = Math.max(0, Math.min(rects.length - 1, Math.floor(swatchIdx)));
  const rect = rects[safeIdx];
  const padU = (rect.uMax - rect.uMin) * 0.09;
  const padV = (rect.vMax - rect.vMin) * 0.07;
  const cu = Math.max(0, Math.min(1, Number.isFinite(localU) ? localU : 0.5));
  const cv = Math.max(0, Math.min(1, Number.isFinite(localV) ? localV : 0.5));
  const u = rect.uMin + padU + cu * (rect.uMax - rect.uMin - padU * 2);
  const v = rect.vMin + padV + cv * (rect.vMax - rect.vMin - padV * 2);
  return [u, v];
}

// Deterministic fast 2D value noise (zero allocations, repeatable across platforms)
function hash2i(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2i(ix, iy, seed);
  const b = hash2i(ix + 1, iy, seed);
  const c = hash2i(ix, iy + 1, seed);
  const d = hash2i(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += smoothNoise2D(x * freq, y * freq, seed + i * 19) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export interface PbrSwatchTileSpec {
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  albedoHex: string;
  /** Neutral grayscale roughness byte [0..255] (e.g., 48 = glossy, 224 = matte fabric) */
  baseRoughnessByte: number;
  /** Neutral grayscale metalness byte [0..255] (e.g., 10 = dielectric, 235 = raw metal) */
  baseMetalnessByte: number;
  style: OperatorSurfaceStyle;
  accentHex?: string;
  seed?: number;
  normalStrength?: number;
}

export interface PureTileSampleResult {
  height: number;
  albedoMul: number;
  accentMix: number;
  roughDelta: number;
  metalDelta: number;
}

/**
 * Pure per-texel surface evaluator used to generate synchronized Albedo, Height (-> Tangent Normal),
 * Roughness, and Metalness variation for each tactical material class.
 */
export function evaluateOperatorSurfaceTexel(
  style: OperatorSurfaceStyle,
  u: number,
  v: number,
  seed: number
): PureTileSampleResult {
  // Subtle machined edge-bevel frame around every plate's outer 8% border
  const edgeDist = Math.min(u, 1 - u, v, 1 - v);
  const bevelBand = edgeDist < 0.085 ? edgeDist / 0.085 : 1.0;
  const bevelRim = edgeDist > 0.035 && edgeDist < 0.095 ? Math.sin(((edgeDist - 0.035) / 0.06) * Math.PI) : 0;
  const edgeAo = 0.78 + 0.22 * smoothstep01(edgeDist / 0.11);

  // Subtle corner fastener / hex-bolt dimples for rigid armored plates
  const cornerDist = Math.min(
    Math.hypot(u - 0.14, v - 0.14),
    Math.hypot(u - 0.86, v - 0.14),
    Math.hypot(u - 0.14, v - 0.86),
    Math.hypot(u - 0.86, v - 0.86)
  );
  const rivet = cornerDist < 0.036 ? 1 - cornerDist / 0.036 : 0;

  let height = 0.5;
  let albedoMul = 1.0;
  let accentMix = 0.0;
  let roughDelta = 0;
  let metalDelta = 0;

  switch (style) {
    case 'forged_gunmetal': {
      const brush = fbm2D(u * 6, v * 46, seed, 3);
      const pit = fbm2D(u * 22, v * 22, seed + 41, 2);
      const seam = Math.abs(v - 0.5) < 0.016 ? 1 - Math.abs(v - 0.5) / 0.016 : 0;
      const wear = bevelRim * (0.45 + 0.55 * pit);
      height = 0.52 + (brush - 0.5) * 0.14 + (pit - 0.5) * 0.10 - seam * 0.34 - (1 - bevelBand) * 0.24 + rivet * 0.18;
      albedoMul = edgeAo * (0.93 + brush * 0.14 - seam * 0.24) + wear * 0.18;
      accentMix = wear * 0.32;
      roughDelta = Math.round((0.5 - brush) * 26 - wear * 28 + seam * 38);
      metalDelta = Math.round(wear * 32 - seam * 40);
      break;
    }
    case 'rust_ceramic': {
      const grain = fbm2D(u * 28, v * 28, seed, 3);
      const mottle = fbm2D(u * 9, v * 9, seed + 17, 2);
      const rib = Math.sin(v * Math.PI * 10) * 0.5 + 0.5;
      const groove = rib > 0.92 ? (rib - 0.92) / 0.08 : 0;
      height = 0.54 + (grain - 0.5) * 0.16 - groove * 0.28 - (1 - bevelBand) * 0.22 + rivet * 0.20;
      albedoMul = edgeAo * (0.88 + mottle * 0.20 + (grain - 0.5) * 0.08 - groove * 0.22) + bevelRim * 0.14;
      accentMix = bevelRim * 0.24 + (mottle > 0.68 ? (mottle - 0.68) * 0.45 : 0);
      roughDelta = Math.round((grain - 0.5) * 34 - bevelRim * 24 + groove * 32);
      metalDelta = Math.round(bevelRim * 40 - groove * 18);
      break;
    }
    case 'brushed_steel':
    case 'sovereign_gold': {
      const fineStreak = fbm2D(u * 4, v * 68, seed, 3);
      const microAniso = Math.sin((v * 58 + fineStreak * 2.4) * Math.PI) * 0.5 + 0.5;
      height = 0.55 + (fineStreak - 0.5) * 0.12 + (microAniso - 0.5) * 0.06 - (1 - bevelBand) * 0.24 + rivet * 0.16;
      albedoMul = edgeAo * (0.90 + fineStreak * 0.18 + microAniso * 0.07) + bevelRim * 0.15;
      accentMix = bevelRim * 0.30;
      roughDelta = Math.round((0.5 - fineStreak) * 24 - bevelRim * 16);
      metalDelta = Math.round(bevelRim * 14);
      break;
    }
    case 'midnight_carbon': {
      // Sleek, low-aliasing aerospace 2x2 diagonal carbon-fiber weave with subtle specular depth
      const cellX = Math.floor(u * 20);
      const cellY = Math.floor(v * 20);
      const diag = (cellX + cellY) % 4;
      const warp = diag < 2 ? 1 : 0;
      const fx = (u * 20) % 1;
      const fy = (v * 20) % 1;
      const fiberCrown = warp ? Math.sin(fx * Math.PI) : Math.sin(fy * Math.PI);
      const panelCut = Math.abs(u - 0.5) < 0.011 ? 1 : 0;
      height = 0.50 + fiberCrown * 0.11 + (warp ? 0.03 : -0.03) - panelCut * 0.24 - (1 - bevelBand) * 0.18;
      albedoMul = edgeAo * (0.93 + fiberCrown * 0.08 + (warp ? 0.035 : -0.025) - panelCut * 0.16) + bevelRim * 0.12;
      accentMix = bevelRim * 0.18;
      roughDelta = Math.round((warp ? -14 : 12) + (0.5 - fiberCrown) * 14);
      metalDelta = Math.round((warp ? 12 : -8) + bevelRim * 18);
      break;
    }
    case 'obsidian_stealth': {
      const micro = fbm2D(u * 24, v * 24, seed, 2);
      // Angular stealth facet panel seam
      const diagSeam = Math.abs((u - 0.5) * 0.72 + (v - 0.5) * 0.55) < 0.014 ? 1 : 0;
      height = 0.52 + (micro - 0.5) * 0.10 - diagSeam * 0.30 - (1 - bevelBand) * 0.22;
      albedoMul = edgeAo * (0.91 + micro * 0.12 - diagSeam * 0.22) + bevelRim * 0.16;
      accentMix = bevelRim * 0.18;
      roughDelta = Math.round((micro - 0.5) * 22 - bevelRim * 20 + diagSeam * 35);
      metalDelta = Math.round(bevelRim * 26 - diagSeam * 25);
      break;
    }
    case 'crimson_anodized': {
      const brush = fbm2D(u * 8, v * 52, seed, 3);
      const chevron = Math.abs(Math.abs(u - 0.5) * 0.9 + (v - 0.5) * 0.6 - 0.18) < 0.014 ? 1 : 0;
      height = 0.54 + (brush - 0.5) * 0.12 - chevron * 0.30 - (1 - bevelBand) * 0.24 + rivet * 0.18;
      albedoMul = edgeAo * (0.91 + brush * 0.15 - chevron * 0.24) + bevelRim * 0.16;
      accentMix = bevelRim * 0.26;
      roughDelta = Math.round((0.5 - brush) * 24 - bevelRim * 22 + chevron * 30);
      metalDelta = Math.round(bevelRim * 28 - chevron * 24);
      break;
    }
    case 'urushi_lacquer': {
      // Deep lacquered samurai armor with subtle lamellar horizontal lacing ridge & gold micro-flake
      const flake = fbm2D(u * 38, v * 38, seed, 2);
      const lamellar = Math.sin(v * Math.PI * 6) * 0.5 + 0.5;
      const ridge = lamellar > 0.84 ? (lamellar - 0.84) / 0.16 : 0;
      const groove = lamellar < 0.14 ? (0.14 - lamellar) / 0.14 : 0;
      height = 0.54 + (flake - 0.5) * 0.08 + ridge * 0.18 - groove * 0.30 - (1 - bevelBand) * 0.20;
      albedoMul = edgeAo * (0.92 + flake * 0.12 + ridge * 0.10 - groove * 0.28) + bevelRim * 0.14;
      accentMix = ridge * 0.16 + bevelRim * 0.20;
      roughDelta = Math.round((flake - 0.5) * 18 - ridge * 16 + groove * 44);
      metalDelta = Math.round(ridge * 18 - groove * 24 + bevelRim * 22);
      break;
    }
    case 'synth_violet_lacquer': {
      // Sleek Cyber-Ronin synth-lacquer with subtle engraved hexagonal micro-etch & lamellar grooves
      const hx = u * 18;
      const hy = v * 18;
      const hexPattern = Math.abs(Math.sin(hx * Math.PI) * Math.sin((hy + (Math.floor(hx) % 2) * 0.5) * Math.PI));
      const lamellar = Math.sin(v * Math.PI * 6) * 0.5 + 0.5;
      const groove = lamellar < 0.11 ? (0.11 - lamellar) / 0.11 : 0;
      height = 0.52 + hexPattern * 0.07 - groove * 0.26 - (1 - bevelBand) * 0.20;
      albedoMul = edgeAo * (0.94 + hexPattern * 0.07 - groove * 0.20) + bevelRim * 0.14;
      accentMix = (hexPattern > 0.90 ? 0.12 : 0) + bevelRim * 0.22;
      roughDelta = Math.round((0.5 - hexPattern) * 14 - bevelRim * 18 + groove * 30);
      metalDelta = Math.round(hexPattern * 12 + bevelRim * 22 - groove * 18);
      break;
    }
    case 'cyber_teal_trim': {
      const streak = fbm2D(u * 5, v * 42, seed, 2);
      const tick = Math.sin(u * Math.PI * 16) > 0.85 ? 1 : 0;
      height = 0.55 + (streak - 0.5) * 0.10 - tick * 0.18 - (1 - bevelBand) * 0.20;
      albedoMul = edgeAo * (0.92 + streak * 0.14 - tick * 0.16) + bevelRim * 0.16;
      accentMix = bevelRim * 0.25;
      roughDelta = Math.round((0.5 - streak) * 18 - bevelRim * 18);
      metalDelta = Math.round(bevelRim * 16);
      break;
    }
    case 'bio_chitin': {
      // Sleek, deep organic emerald biomechanical carapace with sweeping muscle contours (zero noisy checker sparkle)
      const warp = fbm2D(u * 5, v * 5, seed, 2) * 0.22;
      const muscle = Math.sin((u * 6 + warp * 5.2) * Math.PI) * 0.5 + 0.5;
      const cellular = fbm2D(u * 14, v * 14, seed + 53, 2);
      const groove = Math.sin((v * 5 + warp * 3.0) * Math.PI) * 0.5 + 0.5;
      height = 0.52 + (muscle - 0.5) * 0.14 + (cellular - 0.5) * 0.06 + (groove - 0.5) * 0.05 - (1 - bevelBand) * 0.15;
      albedoMul = edgeAo * (0.89 + muscle * 0.11 + (cellular - 0.5) * 0.06) + bevelRim * 0.08;
      accentMix = muscle > 0.86 ? (muscle - 0.86) * 0.26 : 0;
      roughDelta = Math.round((0.5 - muscle) * 20 + (cellular - 0.5) * 12);
      metalDelta = Math.round((muscle - 0.5) * 16 + bevelRim * 12);
      break;
    }
    case 'bio_vein_shell': {
      const warp = fbm2D(u * 7, v * 7, seed, 2);
      const veinWave = Math.abs(Math.sin((u * 4 + warp * 1.8) * Math.PI));
      const vein = veinWave < 0.14 ? 1 - veinWave / 0.14 : 0;
      height = 0.50 + vein * 0.22 + (warp - 0.5) * 0.08;
      albedoMul = 0.90 + vein * 0.18;
      accentMix = vein * 0.65;
      roughDelta = Math.round(-vein * 30);
      metalDelta = Math.round(vein * 16);
      break;
    }
    case 'ripstop_fabric': {
      // Tactile NyCo ripstop / braided silk grid with subtle diagonal weave
      const gx = (u * 48) % 1;
      const gy = (v * 48) % 1;
      const ripLine = gx < 0.16 || gy < 0.16 ? 1 : 0;
      const thread = ((Math.floor(u * 96) + Math.floor(v * 96)) & 1) ? 1 : -1;
      const clothFold = fbm2D(u * 6, v * 12, seed, 2);
      height = 0.50 + ripLine * 0.18 + thread * 0.05 + (clothFold - 0.5) * 0.14;
      albedoMul = (0.90 + clothFold * 0.16 + ripLine * 0.07 + thread * 0.03) * (0.86 + 0.14 * edgeAo);
      accentMix = 0;
      roughDelta = Math.round((0.5 - clothFold) * 16 - ripLine * 10);
      metalDelta = 0;
      break;
    }
    case 'tactical_leather': {
      // Pebbled combat leather & ribbed grip texture with seam stitch line
      const pebble = fbm2D(u * 34, v * 34, seed, 3);
      const stitchBand = Math.abs(edgeDist - 0.10) < 0.012 && Math.sin((u + v) * 90) > 0.1 ? 1 : 0;
      height = 0.50 + (pebble - 0.5) * 0.24 + stitchBand * 0.20 - (1 - bevelBand) * 0.16;
      albedoMul = edgeAo * (0.89 + pebble * 0.18) + stitchBand * 0.14;
      accentMix = stitchBand * 0.35;
      roughDelta = Math.round((0.5 - pebble) * 28 - stitchBand * 22);
      metalDelta = 0;
      break;
    }
    case 'emissive_core': {
      const scan = Math.sin(v * Math.PI * 24) * 0.5 + 0.5;
      height = 0.54 + (scan - 0.5) * 0.14;
      albedoMul = 0.94 + scan * 0.16;
      accentMix = scan * 0.35;
      roughDelta = -12;
      metalDelta = 12;
      break;
    }
  }

  return {
    height: Math.max(0, Math.min(1, height)),
    albedoMul: Math.max(0.42, Math.min(1.38, albedoMul)),
    accentMix: Math.max(0, Math.min(1, accentMix)),
    roughDelta,
    metalDelta,
  };
}

/**
 * Synthesizes synchronized Albedo, Tangent-Space Normal (via 3x3 Sobel filter over heightfield),
 * Roughness, and Metalness inside a rectangular tile on the 1024x1024 operator canvas maps.
 */
export function paintOperatorPbrSwatchTile(
  aCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  mCtx: CanvasRenderingContext2D,
  nCtx: CanvasRenderingContext2D | null,
  canvasSize: number,
  spec: PbrSwatchTileSpec
): void {
  const x0 = Math.max(0, Math.floor(spec.uMin * canvasSize));
  const y0 = Math.max(0, Math.floor(spec.vMin * canvasSize));
  const x1 = Math.min(canvasSize, Math.ceil(spec.uMax * canvasSize));
  const y1 = Math.min(canvasSize, Math.ceil(spec.vMax * canvasSize));
  const w = Math.max(1, x1 - x0);
  const h = Math.max(1, y1 - y0);

  const [baseR, baseG, baseB] = parseHexRgb(spec.albedoHex);
  const [accR, accG, accB] = spec.accentHex
    ? parseHexRgb(spec.accentHex)
    : [Math.min(255, baseR + 42), Math.min(255, baseG + 42), Math.min(255, baseB + 46)];
  const seed = spec.seed ?? 137;
  const normalStrength = spec.normalStrength ?? 2.35;

  const imgA = aCtx.createImageData(w, h);
  const imgR = rCtx.createImageData(w, h);
  const imgM = mCtx.createImageData(w, h);
  const heights = new Float32Array(w * h);

  const dA = imgA.data;
  const dR = imgR.data;
  const dM = imgM.data;

  for (let py = 0; py < h; py++) {
    const lv = h > 1 ? py / (h - 1) : 0.5;
    for (let px = 0; px < w; px++) {
      const lu = w > 1 ? px / (w - 1) : 0.5;
      const sample = evaluateOperatorSurfaceTexel(spec.style, lu, lv, seed);
      heights[py * w + px] = sample.height;

      const idx = (py * w + px) * 4;
      const rMix = baseR * (1 - sample.accentMix) + accR * sample.accentMix;
      const gMix = baseG * (1 - sample.accentMix) + accG * sample.accentMix;
      const bMix = baseB * (1 - sample.accentMix) + accB * sample.accentMix;

      dA[idx] = clampByte(rMix * sample.albedoMul);
      dA[idx + 1] = clampByte(gMix * sample.albedoMul);
      dA[idx + 2] = clampByte(bMix * sample.albedoMul);
      dA[idx + 3] = 255;

      const roughByte = clampByte(spec.baseRoughnessByte + sample.roughDelta);
      dR[idx] = roughByte;
      dR[idx + 1] = roughByte;
      dR[idx + 2] = roughByte;
      dR[idx + 3] = 255;

      const metalByte = clampByte(spec.baseMetalnessByte + sample.metalDelta);
      dM[idx] = metalByte;
      dM[idx + 1] = metalByte;
      dM[idx + 2] = metalByte;
      dM[idx + 3] = 255;
    }
  }

  aCtx.putImageData(imgA, x0, y0);
  rCtx.putImageData(imgR, x0, y0);
  mCtx.putImageData(imgM, x0, y0);

  if (nCtx) {
    paintHeightFieldToNormalCanvas(nCtx, heights, x0, y0, w, h, normalStrength);
  }
}

/**
 * Paints ONLY the tangent-space normal map tile for an operator swatch (used when the async
 * base normal image `/models/vanguard_normal.jpg` finishes loading and needs swatch normals
 * preserved cleanly in the swatch strip).
 */
export function paintOperatorNormalOnlySwatchTile(
  nCtx: CanvasRenderingContext2D,
  canvasSize: number,
  spec: Pick<PbrSwatchTileSpec, 'uMin' | 'uMax' | 'vMin' | 'vMax' | 'style' | 'seed' | 'normalStrength'>
): void {
  const x0 = Math.max(0, Math.floor(spec.uMin * canvasSize));
  const y0 = Math.max(0, Math.floor(spec.vMin * canvasSize));
  const x1 = Math.min(canvasSize, Math.ceil(spec.uMax * canvasSize));
  const y1 = Math.min(canvasSize, Math.ceil(spec.vMax * canvasSize));
  const w = Math.max(1, x1 - x0);
  const h = Math.max(1, y1 - y0);
  const seed = spec.seed ?? 137;
  const normalStrength = spec.normalStrength ?? 2.35;

  const heights = new Float32Array(w * h);
  for (let py = 0; py < h; py++) {
    const lv = h > 1 ? py / (h - 1) : 0.5;
    for (let px = 0; px < w; px++) {
      const lu = w > 1 ? px / (w - 1) : 0.5;
      heights[py * w + px] = evaluateOperatorSurfaceTexel(spec.style, lu, lv, seed).height;
    }
  }
  paintHeightFieldToNormalCanvas(nCtx, heights, x0, y0, w, h, normalStrength);
}

/**
 * Converts a scalar heightfield into a genuine OpenGL tangent-space normal map via 3x3 Sobel
 * gradient evaluation, ensuring crisp specular catchlights along armor bevels and surface grain.
 */
export function paintHeightFieldToNormalCanvas(
  nCtx: CanvasRenderingContext2D,
  heights: Float32Array,
  x0: number,
  y0: number,
  w: number,
  h: number,
  strength = 2.35
): void {
  const imgN = nCtx.createImageData(w, h);
  const dN = imgN.data;

  const sampleH = (px: number, py: number) => {
    const cx = px < 0 ? 0 : px >= w ? w - 1 : px;
    const cy = py < 0 ? 0 : py >= h ? h - 1 : py;
    return heights[cy * w + cx];
  };

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const tl = sampleH(px - 1, py - 1);
      const t = sampleH(px, py - 1);
      const tr = sampleH(px + 1, py - 1);
      const l = sampleH(px - 1, py);
      const r = sampleH(px + 1, py);
      const bl = sampleH(px - 1, py + 1);
      const b = sampleH(px, py + 1);
      const br = sampleH(px + 1, py + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;

      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (py * w + px) * 4;
      dN[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      dN[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      dN[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      dN[idx + 3] = 255;
    }
  }

  nCtx.putImageData(imgN, x0, y0);
}

/**
 * Synthesizes a genuine woven silk + gold-embroidered trim tangent-space normal tile
 * for Kuro-Oni MK-X Shogun's Jinbaori battle cloak (u=[0.46..0.98], v=[0.81..0.99]).
 */
export function paintJinbaoriCloakNormalTile(
  nCtx: CanvasRenderingContext2D,
  canvasSize: number
): void {
  const x0 = Math.floor(0.46 * canvasSize);
  const y0 = Math.floor(0.81 * canvasSize);
  const w = Math.ceil(0.52 * canvasSize);
  const h = Math.ceil(0.18 * canvasSize);
  const heights = new Float32Array(w * h);

  for (let py = 0; py < h; py++) {
    const lv = py / Math.max(1, h - 1);
    for (let px = 0; px < w; px++) {
      const lu = px / Math.max(1, w - 1);
      // Heavy woven Japanese silk twill + subtle vertical drape ripples + raised gold border embroidery
      const weave = ((px + py) % 3 === 0 ? 0.08 : -0.04) + ((px - py + 1024) % 4 === 0 ? 0.04 : 0);
      const drapeFold = Math.sin(lu * Math.PI * 10 + lv * 1.4) * 0.14;
      const borderRaised = lu < 0.035 || lu > 0.965 || lv > 0.94 ? 0.24 : 0;
      const diamondEmbroidery =
        lv > 0.55 && Math.abs(((px + py) % 18) - 9) <= 1 ? 0.10 : 0;
      heights[py * w + px] = Math.max(
        0,
        Math.min(1, 0.5 + weave + drapeFold + borderRaised + diamondEmbroidery)
      );
    }
  }
  paintHeightFieldToNormalCanvas(nCtx, heights, x0, y0, w, h, 1.9);
}

// ============================================================================
// ULTRA-ACCURATE ANIMATION & SKELETAL BLENDING MATH UTILITIES
// ============================================================================

/** C1-continuous Hermite smoothstep clamped to [0..1]. */
export function smoothstep01(t: number): number {
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return x * x * (3 - 2 * x);
}

/** C2-continuous Quintic smootherstep clamped to [0..1] (zero acceleration jerk at endpoints). */
export function smootherstep01(t: number): number {
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Frame-rate-independent exponential scalar damping (identical curve at 30fps, 60fps, and 144fps). */
export function dampScalar(current: number, target: number, lambda: number, dt: number): number {
  if (!Number.isFinite(current)) return target;
  if (!Number.isFinite(target)) return current;
  const alpha = 1 - Math.exp(-Math.max(0, lambda) * Math.max(0, dt));
  return current + (target - current) * alpha;
}

/** Shortest-arc angular damping in radians — prevents +/-2*PI wrap pops during sharp turns or recoil. */
export function dampAngleShortest(
  current: number,
  target: number,
  lambda: number,
  dt: number
): number {
  if (!Number.isFinite(current)) return target;
  if (!Number.isFinite(target)) return current;
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const alpha = 1 - Math.exp(-Math.max(0, lambda) * Math.max(0, dt));
  return current + diff * alpha;
}

// Reusable scratch objects for zero-allocation quaternion-backed Euler blending
const _blendCurQuat = new THREE.Quaternion();
const _blendTgtQuat = new THREE.Quaternion();
const _blendTgtEuler = new THREE.Euler(0, 0, 0, 'XYZ');

/**
 * Smooth shortest-arc Quaternion-SLERP backed Euler blending for 3D limb & weapon bones.
 * Eliminates raw Euler component gimbal wobble during Sprint <-> ADS <-> Reload <-> Inspect
 * transitions with zero per-frame garbage collection allocations.
 */
export function slerpDampEuler(
  targetEuler: THREE.Euler,
  desiredX: number,
  desiredY: number,
  desiredZ: number,
  lambda: number,
  dt: number
): void {
  const alpha = 1 - Math.exp(-Math.max(0, lambda) * Math.max(0, dt));
  if (alpha >= 0.9995) {
    targetEuler.set(desiredX, desiredY, desiredZ, targetEuler.order);
    return;
  }
  _blendCurQuat.setFromEuler(targetEuler);
  _blendTgtEuler.set(desiredX, desiredY, desiredZ, targetEuler.order);
  _blendTgtQuat.setFromEuler(_blendTgtEuler);
  _blendCurQuat.slerp(_blendTgtQuat, alpha);
  targetEuler.setFromQuaternion(_blendCurQuat, targetEuler.order);
}
