import * as THREE from 'three';

/**
 * OPERATION ZERO — AAA FIREARM PBR MICRO-SURFACE & MATERIAL LAB
 *
 * Generates genuine synchronized multi-channel procedural PBR DataTextures
 * (sRGB Albedo + Sobel Tangent-Space Normal + Linear Roughness + Linear Metalness)
 * and calibrated `MeshPhysicalMaterial` presets for real-time AAA firearm rendering.
 *
 * 100% deterministic CPU DataTextures (zero external URLs, Node unit-test safe,
 * shared & cached per material class to avoid per-frame allocations or GPU bloat).
 */

export type WeaponSurfaceKind =
  | 'forged_anodized_black'
  | 'stamped_russian_steel'
  | 'chf_barrel_steel'
  | 'brushed_bolt_carrier'
  | 'parkerized_battle_steel'
  | 'figured_walnut_wood'
  | 'laminated_birch_wood'
  | 'bakelite_marbled_orange'
  | 'fde_cerakote_alloy'
  | 'coyote_bronze_anodized'
  | 'steyr_od_polymer'
  | 'hk_charcoal_polymer'
  | 'xm8_tactical_grey_polymer'
  | 'tula_plum_polymer'
  | 'stippled_rubber_grip'
  | 'knurled_ordnance_steel'
  | 'brass_cartridge_case'
  | 'copper_bullet_jacket'
  | 'smoked_translucent_mag'
  | 'amber_translucent_mag'
  | 'optic_lens_emerald'
  | 'optic_lens_ruby'
  | 'optic_lens_sapphire'
  // Ultra Legendary AAA Surface Classes
  | 'ultra_volcanic_obsidian'
  | 'ultra_damascus_forged'
  | 'ultra_celestial_pearl'
  | 'ultra_royal_gold_filigree'
  | 'ultra_forged_carbon_twill'
  | 'ultra_crimson_urushi_lacquer'
  | 'ultra_abyssal_chitin'
  | 'ultra_porcelain_kitsune'
  | 'ultra_storm_indigo_steel'
  | 'ultra_hammered_copper_coil'
  | 'ultra_halcyon_emerald';

interface PbrMapTriple {
  albedo: THREE.DataTexture;
  normal: THREE.DataTexture;
  roughness: THREE.DataTexture;
}

const mapCache = new Map<WeaponSurfaceKind, PbrMapTriple>();
const materialCache = new Map<WeaponSurfaceKind, THREE.MeshPhysicalMaterial>();

const TEX_SIZE = 256;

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
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hexToRgb01(hex: number): [number, number, number] {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

interface SurfaceSample {
  r: number;
  g: number;
  b: number;
  height: number;
  roughMul: number; // 0..1 linear roughness multiplier
}

function sampleSurfacePixel(
  kind: WeaponSurfaceKind,
  x: number,
  y: number,
  size: number,
  out: SurfaceSample
): void {
  const u = x / size;
  const v = y / size;

  switch (kind) {
    case 'figured_walnut_wood':
    case 'laminated_birch_wood': {
      const isBirch = kind === 'laminated_birch_wood';
      // Deep oiled rifle-stock wood grain with subtle pore micro-relief along the stock & handguard
      const warp = fbm(u * 2.6, v * 7.8, 4) * 1.24;
      const ring = 0.5 + 0.5 * Math.sin((v * (isBirch ? 15 : 11.2) + warp) * Math.PI * 2);
      const fineFiber = smoothNoise(u * 10, v * 58);
      const pore = Math.max(0, smoothNoise(u * 22, v * 96) - 0.72) * 1.4;
      const grain = clamp01(ring * 0.70 + fineFiber * 0.30);
      const darkHex = isBirch ? 0x451f0c : 0x2a1207;
      const lightHex = isBirch ? 0x8f5023 : 0x6e3616;
      const [dr, dg, db] = hexToRgb01(darkHex);
      const [lr, lg, lb] = hexToRgb01(lightHex);
      out.r = clamp01(lerp(dr, lr, grain) - pore * 0.05);
      out.g = clamp01(lerp(dg, lg, grain) - pore * 0.04);
      out.b = clamp01(lerp(db, lb, grain) - pore * 0.03);
      out.height = clamp01(0.46 + grain * 0.24 - pore * 0.22);
      out.roughMul = clamp01(0.74 + (1 - grain) * 0.18 + pore * 0.14);
      return;
    }

    case 'bakelite_marbled_orange': {
      // Iconic Soviet AG-4S marbled glass-fiber Bakelite resin swirls with authentic phenolic depth
      const w1 = fbm(u * 4.0, v * 4.0, 3);
      const w2 = fbm(u * 7.4 + w1 * 1.7, v * 7.4 - w1 * 1.5, 3);
      const swirl = clamp01(0.5 + 0.5 * Math.sin((u * 4.8 + v * 2.7 + w2 * 3.2) * Math.PI * 2));
      const glassFleck = hash2d(x * 1.9, y * 1.9) * 0.06;
      const [dr, dg, db] = hexToRgb01(0x4b1908);
      const [mr, mg, mb] = hexToRgb01(0x8c3311);
      const [lr, lg, lb] = hexToRgb01(0xb84819);
      const t = clamp01(swirl * 0.68 + w2 * 0.32);
      if (t < 0.55) {
        const k = t / 0.55;
        out.r = clamp01(lerp(dr, mr, k) + glassFleck * 0.5);
        out.g = clamp01(lerp(dg, mg, k) + glassFleck * 0.25);
        out.b = lerp(db, mb, k);
      } else {
        const k = (t - 0.55) / 0.45;
        out.r = clamp01(lerp(mr, lr, k) + glassFleck * 0.5);
        out.g = clamp01(lerp(mg, lg, k) + glassFleck * 0.25);
        out.b = lerp(mb, lb, k);
      }
      out.height = clamp01(0.46 + swirl * 0.18 + glassFleck);
      out.roughMul = clamp01(0.64 + (1 - swirl) * 0.22);
      return;
    }

    case 'stamped_russian_steel':
    case 'parkerized_battle_steel': {
      const isRussian = kind === 'stamped_russian_steel';
      const patina = fbm(u * 10, v * 10, 4);
      const microPit = hash2d(x * 1.3, y * 1.3) * 0.16 + smoothNoise(u * 48, v * 48) * 0.22;
      const scratch = Math.pow(Math.max(0, smoothNoise(u * 8, v * 72) - 0.74) * 3.8, 2) * 0.35;
      const edgeWear = Math.max(0, 0.08 - Math.min(u, 1 - u, v, 1 - v)) * 6.0;
      const baseHex = isRussian ? 0x1d232d : 0x262d37;
      const wearHex = isRussian ? 0x4c5868 : 0x55606e;
      const [br, bg, bb] = hexToRgb01(baseHex);
      const [wr, wg, wb] = hexToRgb01(wearHex);
      const wearMix = clamp01(patina * 0.22 + scratch * 0.65 + edgeWear * 0.35);
      out.r = lerp(br, wr, wearMix);
      out.g = lerp(bg, wg, wearMix);
      out.b = lerp(bb, wb, wearMix);
      out.height = clamp01(0.48 + microPit - scratch * 0.25 + patina * 0.16);
      out.roughMul = clamp01(0.84 - wearMix * 0.26 + microPit * 0.12);
      return;
    }

    case 'forged_anodized_black':
    case 'fde_cerakote_alloy':
    case 'coyote_bronze_anodized': {
      const isFde = kind === 'fde_cerakote_alloy';
      const isBronze = kind === 'coyote_bronze_anodized';
      // Authentic matte military H-265 FDE Cerakote, deep Type-III DD RIS II bronze, and MIL-A-8625 forged anodized black
      const baseHex = isFde ? 0x6f593b : isBronze ? 0x5c3e24 : 0x222934;
      const hiHex = isFde ? 0x876e4b : isBronze ? 0x7e5835 : 0x3f4c5e;
      const bead = hash2d(x * 1.7, y * 1.7) * (isFde ? 0.14 : 0.11) + fbm(u * 22, v * 22, 3) * 0.19;
      const mill = Math.sin(v * Math.PI * 84) * (isFde ? 0.018 : 0.042);
      const edgeRub = Math.max(0, 0.055 - Math.min(u, 1 - u, v, 1 - v)) * 6.5;
      const seam =
        Math.abs(fract(u * 2) - 0.5) < 0.008 || Math.abs(fract(v * 2) - 0.5) < 0.008 ? -0.34 : 0;
      const [br, bg, bb] = hexToRgb01(baseHex);
      const [hr, hg, hb] = hexToRgb01(hiHex);
      const t = clamp01(bead * 1.15 + mill + edgeRub * 0.28 + (seam < 0 ? -0.32 : 0));
      out.r = clamp01(lerp(br, hr, t));
      out.g = clamp01(lerp(bg, hg, t));
      out.b = clamp01(lerp(bb, hb, t));
      out.height = clamp01(0.55 + bead + mill + seam);
      out.roughMul = clamp01(
        (isFde ? 0.86 : 0.78) + (1 - bead) * 0.16 - edgeRub * 0.18 - (seam < 0 ? -0.14 : 0)
      );
      return;
    }

    case 'chf_barrel_steel':
    case 'brushed_bolt_carrier': {
      const isBolt = kind === 'brushed_bolt_carrier';
      const brush = smoothNoise(u * 6, v * 90) * 0.28 + Math.sin(v * Math.PI * 110) * 0.06;
      const patina = fbm(u * 7, v * 7, 3) * 0.18;
      const baseHex = isBolt ? 0xb4becb : 0x1c232f;
      const hiHex = isBolt ? 0xe0e7f0 : 0x384559;
      const [br, bg, bb] = hexToRgb01(baseHex);
      const [hr, hg, hb] = hexToRgb01(hiHex);
      const t = clamp01(brush * 0.72 + patina * 0.35);
      out.r = lerp(br, hr, t);
      out.g = lerp(bg, hg, t);
      out.b = lerp(bb, hb, t);
      out.height = clamp01(0.5 + brush + patina * 0.4);
      out.roughMul = clamp01((isBolt ? 0.68 : 0.76) + (1 - t) * 0.24);
      return;
    }

    case 'steyr_od_polymer':
    case 'hk_charcoal_polymer':
    case 'xm8_tactical_grey_polymer':
    case 'tula_plum_polymer': {
      const baseHex =
        kind === 'steyr_od_polymer'
          ? 0x3d4b37
          : kind === 'xm8_tactical_grey_polymer'
          ? 0x454e59
          : kind === 'tula_plum_polymer'
          ? 0x442136
          : 0x1a1f27;
      const hiHex =
        kind === 'steyr_od_polymer'
          ? 0x4d5d46
          : kind === 'xm8_tactical_grey_polymer'
          ? 0x596472
          : kind === 'tula_plum_polymer'
          ? 0x5c2f4a
          : 0x28303b;
      const pebble = hash2d(x, y) * 0.18 + smoothNoise(u * 36, v * 36) * 0.42;
      const mold = fbm(u * 6, v * 6, 3) * 0.12;
      const [br, bg, bb] = hexToRgb01(baseHex);
      const [hr, hg, hb] = hexToRgb01(hiHex);
      const t = clamp01(pebble * 0.45 + mold);
      out.r = lerp(br, hr, t);
      out.g = lerp(bg, hg, t);
      out.b = lerp(bb, hb, t);
      out.height = clamp01(0.44 + pebble * 0.24 + mold * 0.5);
      out.roughMul = clamp01(0.86 + (1 - pebble) * 0.12);
      return;
    }

    case 'stippled_rubber_grip': {
      const dotX = Math.abs(fract(u * 36) - 0.5) * 2;
      const dotY = Math.abs(fract(v * 36) - 0.5) * 2;
      const stipple = Math.max(0, 1 - Math.hypot(dotX, dotY) * 1.15);
      const grain = hash2d(x, y) * 0.24;
      const h = clamp01(0.22 + stipple * 0.62 + grain);
      out.r = 0.065 + h * 0.04;
      out.g = 0.075 + h * 0.045;
      out.b = 0.092 + h * 0.05;
      out.height = h;
      out.roughMul = clamp01(0.88 + (1 - h) * 0.12);
      return;
    }

    case 'knurled_ordnance_steel': {
      const d1 = Math.abs(fract((u + v) * 24) - 0.5) * 2;
      const d2 = Math.abs(fract((u - v + 4) * 24) - 0.5) * 2;
      const pyr = Math.min(d1, d2);
      out.r = 0.12 + pyr * 0.14;
      out.g = 0.15 + pyr * 0.16;
      out.b = 0.19 + pyr * 0.18;
      out.height = clamp01(0.10 + pyr * 0.88);
      out.roughMul = clamp01(0.66 + (1 - pyr) * 0.34);
      return;
    }

    case 'brass_cartridge_case':
    case 'copper_bullet_jacket': {
      const isBrass = kind === 'brass_cartridge_case';
      const spin = smoothNoise(u * 10, v * 72) * 0.24;
      const [br, bg, bb] = hexToRgb01(isBrass ? 0xb5882a : 0xa15129);
      const [hr, hg, hb] = hexToRgb01(isBrass ? 0xe8c460 : 0xd67c47);
      out.r = lerp(br, hr, 0.45 + spin);
      out.g = lerp(bg, hg, 0.45 + spin);
      out.b = lerp(bb, hb, 0.45 + spin);
      out.height = clamp01(0.5 + spin * 0.8);
      out.roughMul = clamp01(0.68 + (1 - spin) * 0.24);
      return;
    }

    case 'smoked_translucent_mag':
    case 'amber_translucent_mag': {
      const isAmber = kind === 'amber_translucent_mag';
      const waffleX = Math.abs(fract(u * 8) - 0.5) < 0.1 ? 1 : 0;
      const waffleY = Math.abs(fract(v * 12) - 0.5) < 0.1 ? 1 : 0;
      const rib = Math.max(waffleX, waffleY);
      const micro = smoothNoise(u * 32, v * 32) * 0.12;
      const [br, bg, bb] = hexToRgb01(isAmber ? 0x6b532f : 0x232933);
      const [rr, rg, rb] = hexToRgb01(isAmber ? 0x8c7042 : 0x343d4b);
      out.r = lerp(br, rr, rib * 0.65 + micro);
      out.g = lerp(bg, rg, rib * 0.65 + micro);
      out.b = lerp(bb, rb, rib * 0.65 + micro);
      out.height = clamp01(0.32 + rib * 0.55 + micro);
      out.roughMul = clamp01(0.52 + rib * 0.28);
      return;
    }

    case 'ultra_volcanic_obsidian': {
      const n1 = fbm(u * 8, v * 8, 4);
      const ridge = 1.0 - Math.abs(fbm(u * 14 + n1 * 1.4, v * 14 - n1 * 1.4, 3) * 2 - 1);
      const crack = Math.pow(ridge, 3.0);
      out.r = clamp01(0.065 + crack * 0.24);
      out.g = clamp01(0.052 + crack * 0.08);
      out.b = clamp01(0.050 + crack * 0.04);
      out.height = clamp01(0.82 - crack * 0.72 + n1 * 0.14);
      out.roughMul = clamp01(0.58 + crack * 0.36);
      return;
    }

    case 'ultra_damascus_forged': {
      const n = fbm(u * 7, v * 7, 4);
      const band = 0.5 + 0.5 * Math.sin((u * 16 + v * 7 + n * 4.8) * Math.PI * 2);
      out.r = lerp(0.11, 0.34, band);
      out.g = lerp(0.13, 0.38, band);
      out.b = lerp(0.16, 0.44, band);
      out.height = clamp01(0.30 + band * 0.62);
      out.roughMul = clamp01(0.56 + (1 - band) * 0.34);
      return;
    }

    case 'ultra_celestial_pearl': {
      const weave = Math.sin(u * Math.PI * 24) * Math.cos(v * Math.PI * 24) * 0.08;
      const sheen = fbm(u * 8, v * 8, 3);
      out.r = clamp01(0.86 + sheen * 0.11 + weave * 0.3);
      out.g = clamp01(0.90 + sheen * 0.08 + weave * 0.3);
      out.b = clamp01(0.95 + sheen * 0.05);
      out.height = clamp01(0.55 + weave * 2.2 + sheen * 0.18);
      out.roughMul = clamp01(0.54 + (1 - sheen) * 0.22);
      return;
    }

    case 'ultra_royal_gold_filigree': {
      const scroll =
        0.5 +
        0.28 * Math.sin(u * Math.PI * 16) * Math.cos(v * Math.PI * 16) +
        0.22 * Math.sin((u + v) * Math.PI * 24);
      const n = fbm(u * 10, v * 10, 3);
      const h = clamp01(scroll * 0.8 + n * 0.2);
      out.r = lerp(0.68, 0.99, h);
      out.g = lerp(0.48, 0.80, h);
      out.b = lerp(0.11, 0.28, h);
      out.height = h;
      out.roughMul = clamp01(0.45 + (1 - h) * 0.42);
      return;
    }

    case 'ultra_forged_carbon_twill': {
      const cellX = Math.floor(x / 6) % 4;
      const cellY = Math.floor(y / 6) % 4;
      const lx = (x % 6) / 6;
      const ly = (y % 6) / 6;
      const warp = (cellX + cellY) % 4 < 2;
      const weave = warp ? Math.sin(lx * Math.PI) : Math.sin(ly * Math.PI);
      const tone = 0.07 + weave * 0.14;
      out.r = tone;
      out.g = tone * 1.04;
      out.b = tone * 1.14;
      out.height = clamp01(0.22 + weave * 0.72);
      out.roughMul = clamp01(0.52 + (1 - weave) * 0.36);
      return;
    }

    case 'ultra_crimson_urushi_lacquer': {
      const n = fbm(u * 8, v * 8, 3);
      const filigree = Math.max(0, Math.sin(u * Math.PI * 18) * Math.cos(v * Math.PI * 18));
      out.r = clamp01(0.48 + n * 0.18 + filigree * 0.16);
      out.g = clamp01(0.05 + n * 0.04 + filigree * 0.06);
      out.b = clamp01(0.07 + n * 0.04 + filigree * 0.04);
      out.height = clamp01(0.50 + filigree * 0.38 + n * 0.12);
      out.roughMul = clamp01(0.42 + (1 - filigree) * 0.26);
      return;
    }

    case 'ultra_abyssal_chitin': {
      const row = Math.floor(v * 14);
      const ou = (u * 14 + (row % 2) * 0.5) % 1;
      const ov = (v * 14) % 1;
      const d = Math.hypot((ou - 0.5) * 1.25, ov - 0.62);
      const scale = d < 0.52 ? Math.cos(d * Math.PI * 0.9) * (0.45 + 0.55 * ov) : 0.12;
      out.r = lerp(0.02, 0.08, scale);
      out.g = lerp(0.11, 0.42, scale);
      out.b = lerp(0.18, 0.54, scale);
      out.height = clamp01(scale);
      out.roughMul = clamp01(0.48 + (1 - scale) * 0.36);
      return;
    }

    case 'ultra_porcelain_kitsune': {
      const petal =
        0.5 + 0.5 * Math.sin((u * 10 + Math.cos(v * Math.PI * 8) * 0.35) * Math.PI * 2);
      const hairline = fbm(u * 12, v * 12, 3);
      const blush = Math.pow(petal, 5.0) * 0.22;
      out.r = clamp01(0.93 + blush * 0.25);
      out.g = clamp01(0.91 - blush * 0.45);
      out.b = clamp01(0.95 - blush * 0.12);
      out.height = clamp01(0.56 + petal * 0.22 + hairline * 0.12);
      out.roughMul = clamp01(0.46 + hairline * 0.22);
      return;
    }

    case 'ultra_storm_indigo_steel': {
      const n = fbm(u * 10, v * 10, 4);
      const arc = Math.pow(Math.max(0, 1 - Math.abs(Math.sin((u * 8 + n * 2.5) * Math.PI))), 6);
      out.r = clamp01(0.08 + n * 0.08 + arc * 0.18);
      out.g = clamp01(0.16 + n * 0.12 + arc * 0.42);
      out.b = clamp01(0.38 + n * 0.20 + arc * 0.46);
      out.height = clamp01(0.45 + n * 0.30 + arc * 0.24);
      out.roughMul = clamp01(0.55 + (1 - n) * 0.28);
      return;
    }

    case 'ultra_hammered_copper_coil': {
      const rib = 0.5 + 0.5 * Math.sin(v * Math.PI * 36);
      const dimple = fbm(u * 16, v * 16, 3);
      out.r = lerp(0.56, 0.90, rib * 0.65 + dimple * 0.35);
      out.g = lerp(0.28, 0.52, rib * 0.65 + dimple * 0.35);
      out.b = lerp(0.08, 0.20, rib * 0.65 + dimple * 0.35);
      out.height = clamp01(0.22 + rib * 0.66 + dimple * 0.12);
      out.roughMul = clamp01(0.50 + (1 - rib) * 0.34);
      return;
    }

    case 'ultra_halcyon_emerald': {
      // Deep marine-graphite & iridescent emerald kingfisher scale/feather lamellar micro-relief
      const sx = u * 18;
      const sy = v * 14 + ((Math.floor(sx) & 1) * 0.5);
      const fx = sx - Math.floor(sx) - 0.5;
      const fy = sy - Math.floor(sy) - 0.5;
      const dist = Math.hypot(fx * 1.1, fy);
      const scaleRidge = clamp01(1.0 - dist * 1.45);
      const grain = fbm(u * 14, v * 14, 4);
      const edgeLip = Math.pow(clamp01(1.0 - Math.abs(dist - 0.42) * 8.0), 2);
      out.r = clamp01(0.03 + scaleRidge * 0.05 + edgeLip * 0.10 + grain * 0.03);
      out.g = clamp01(0.19 + scaleRidge * 0.28 + edgeLip * 0.24 + grain * 0.08);
      out.b = clamp01(0.18 + scaleRidge * 0.24 + edgeLip * 0.26 + grain * 0.09);
      out.height = clamp01(0.28 + scaleRidge * 0.48 + edgeLip * 0.16 + grain * 0.08);
      out.roughMul = clamp01(0.42 + (1 - scaleRidge) * 0.36);
      return;
    }

    case 'optic_lens_emerald':
    case 'optic_lens_ruby':
    case 'optic_lens_sapphire':
    default: {
      const [lr, lg, lb] = hexToRgb01(
        kind === 'optic_lens_ruby'
          ? 0x2b0b16
          : kind === 'optic_lens_sapphire'
          ? 0x0a1c30
          : 0x09241e
      );
      out.r = lr;
      out.g = lg;
      out.b = lb;
      out.height = 0.5;
      out.roughMul = 0.5;
      return;
    }
  }
}

export function getWeaponSurfaceMaps(kind: WeaponSurfaceKind): PbrMapTriple {
  const existing = mapCache.get(kind);
  if (existing) return existing;

  const size = TEX_SIZE;
  const albedoData = new Uint8Array(size * size * 4);
  const roughData = new Uint8Array(size * size * 4);
  const normalData = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  const s: SurfaceSample = { r: 0, g: 0, b: 0, height: 0.5, roughMul: 0.8 };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      sampleSurfacePixel(kind, x, y, size, s);
      const idx = (y * size + x) * 4;
      albedoData[idx] = Math.round(clamp01(s.r) * 255);
      albedoData[idx + 1] = Math.round(clamp01(s.g) * 255);
      albedoData[idx + 2] = Math.round(clamp01(s.b) * 255);
      albedoData[idx + 3] = 255;

      const rb = Math.round(clamp01(s.roughMul) * 255);
      roughData[idx] = rb;
      roughData[idx + 1] = rb;
      roughData[idx + 2] = rb;
      roughData[idx + 3] = 255;

      heights[y * size + x] = s.height;
    }
  }

  // Band-limit height field with a 3x3 tileable Gaussian pre-filter so Sobel normals stay silky-smooth with zero pixel speckle
  const rawAt = (ix: number, iy: number): number => {
    const wx = ((ix % size) + size) % size;
    const wy = ((iy % size) + size) % size;
    return heights[wy * size + wx];
  };
  const smoothHeights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      smoothHeights[y * size + x] =
        (rawAt(x - 1, y - 1) +
          2 * rawAt(x, y - 1) +
          rawAt(x + 1, y - 1) +
          2 * rawAt(x - 1, y) +
          4 * rawAt(x, y) +
          2 * rawAt(x + 1, y) +
          rawAt(x - 1, y + 1) +
          2 * rawAt(x, y + 1) +
          rawAt(x + 1, y + 1)) *
        (1 / 16);
    }
  }

  // Sobel 3x3 tangent-space normal map generation (band-limited for machined satin realism, zero TV-static aliasing)
  const normalStrength =
    kind === 'knurled_ordnance_steel' ||
    kind === 'stippled_rubber_grip' ||
    kind === 'ultra_volcanic_obsidian'
      ? 1.18
      : kind === 'ultra_royal_gold_filigree' ||
        kind === 'ultra_abyssal_chitin' ||
        kind === 'ultra_halcyon_emerald' ||
        kind === 'ultra_damascus_forged'
      ? 0.92
      : 0.68;

  const at = (ix: number, iy: number): number => {
    const wx = ((ix % size) + size) % size;
    const wy = ((iy % size) + size) % size;
    return smoothHeights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);

      const dx = ((tr + 2 * r + br) - (tl + 2 * l + bl)) * -normalStrength;
      const dy = ((bl + 2 * b + br) - (tl + 2 * t + tr)) * -normalStrength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      normalData[idx] = Math.round(clamp01(dx * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 1] = Math.round(clamp01(dy * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 2] = Math.round(clamp01(dz * invLen * 0.5 + 0.5) * 255);
      normalData[idx + 3] = 255;
    }
  }

  const repeat =
    kind === 'figured_walnut_wood' ||
    kind === 'laminated_birch_wood' ||
    kind === 'bakelite_marbled_orange'
      ? 1.5
      : 2;

  const configureTex = (data: Uint8Array<ArrayBuffer>, isSrgb: boolean): THREE.DataTexture => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    if (isSrgb) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  const triple: PbrMapTriple = {
    albedo: configureTex(albedoData, true),
    normal: configureTex(normalData, false),
    roughness: configureTex(roughData, false),
  };
  mapCache.set(kind, triple);
  return triple;
}

interface WeaponSurfaceSpec {
  metalness: number;
  roughness: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  anisotropy?: number;
  iridescence?: number;
  iridescenceIOR?: number;
  normalScale: number;
  envMapIntensity: number;
  transparent?: boolean;
  opacity?: number;
  depthWrite?: boolean;
  emissiveHex?: number;
  emissiveIntensity?: number;
  zone:
    | 'receiver_metal'
    | 'barrel_steel'
    | 'polymer'
    | 'rubber'
    | 'wood'
    | 'accent_metal'
    | 'cartridge_brass'
    | 'cartridge_copper'
    | 'optic_glass';
}

const SURFACE_SPECS: Record<WeaponSurfaceKind, WeaponSurfaceSpec> = {
  forged_anodized_black: {
    metalness: 0.87,
    roughness: 0.29,
    clearcoat: 0.14,
    clearcoatRoughness: 0.32,
    anisotropy: 0.42,
    normalScale: 0.22,
    envMapIntensity: 1.24,
    zone: 'receiver_metal',
  },
  stamped_russian_steel: {
    metalness: 0.88,
    roughness: 0.34,
    clearcoat: 0.16,
    clearcoatRoughness: 0.30,
    anisotropy: 0.32,
    normalScale: 0.26,
    envMapIntensity: 1.20,
    zone: 'receiver_metal',
  },
  parkerized_battle_steel: {
    metalness: 0.82,
    roughness: 0.40,
    clearcoat: 0.10,
    clearcoatRoughness: 0.42,
    normalScale: 0.24,
    envMapIntensity: 1.10,
    zone: 'receiver_metal',
  },
  chf_barrel_steel: {
    metalness: 0.94,
    roughness: 0.23,
    anisotropy: 0.60,
    normalScale: 0.20,
    envMapIntensity: 1.36,
    zone: 'barrel_steel',
  },
  brushed_bolt_carrier: {
    metalness: 0.97,
    roughness: 0.15,
    anisotropy: 0.74,
    normalScale: 0.16,
    envMapIntensity: 1.52,
    zone: 'barrel_steel',
  },
  figured_walnut_wood: {
    metalness: 0.02,
    roughness: 0.44,
    clearcoat: 0.42,
    clearcoatRoughness: 0.26,
    normalScale: 0.22,
    envMapIntensity: 0.58,
    zone: 'wood',
  },
  laminated_birch_wood: {
    metalness: 0.02,
    roughness: 0.46,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28,
    normalScale: 0.22,
    envMapIntensity: 0.56,
    zone: 'wood',
  },
  bakelite_marbled_orange: {
    metalness: 0.07,
    roughness: 0.34,
    clearcoat: 0.50,
    clearcoatRoughness: 0.22,
    normalScale: 0.18,
    envMapIntensity: 0.68,
    zone: 'polymer',
  },
  fde_cerakote_alloy: {
    metalness: 0.14,
    roughness: 0.62,
    clearcoat: 0.04,
    clearcoatRoughness: 0.54,
    normalScale: 0.22,
    envMapIntensity: 0.66,
    zone: 'receiver_metal',
  },
  coyote_bronze_anodized: {
    metalness: 0.72,
    roughness: 0.34,
    clearcoat: 0.16,
    clearcoatRoughness: 0.30,
    anisotropy: 0.42,
    normalScale: 0.22,
    envMapIntensity: 1.15,
    zone: 'receiver_metal',
  },
  steyr_od_polymer: {
    metalness: 0.04,
    roughness: 0.72,
    normalScale: 0.20,
    envMapIntensity: 0.38,
    zone: 'polymer',
  },
  hk_charcoal_polymer: {
    metalness: 0.04,
    roughness: 0.75,
    normalScale: 0.20,
    envMapIntensity: 0.36,
    zone: 'polymer',
  },
  xm8_tactical_grey_polymer: {
    metalness: 0.06,
    roughness: 0.66,
    clearcoat: 0.10,
    clearcoatRoughness: 0.46,
    normalScale: 0.18,
    envMapIntensity: 0.44,
    zone: 'polymer',
  },
  tula_plum_polymer: {
    metalness: 0.06,
    roughness: 0.64,
    clearcoat: 0.14,
    clearcoatRoughness: 0.42,
    normalScale: 0.19,
    envMapIntensity: 0.46,
    zone: 'polymer',
  },
  stippled_rubber_grip: {
    metalness: 0.02,
    roughness: 0.92,
    normalScale: 0.36,
    envMapIntensity: 0.22,
    zone: 'rubber',
  },
  knurled_ordnance_steel: {
    metalness: 0.90,
    roughness: 0.32,
    normalScale: 0.32,
    envMapIntensity: 0.95,
    zone: 'barrel_steel',
  },
  brass_cartridge_case: {
    metalness: 0.95,
    roughness: 0.22,
    anisotropy: 0.48,
    normalScale: 0.24,
    envMapIntensity: 1.12,
    zone: 'cartridge_brass',
  },
  copper_bullet_jacket: {
    metalness: 0.94,
    roughness: 0.24,
    anisotropy: 0.45,
    normalScale: 0.24,
    envMapIntensity: 1.05,
    zone: 'cartridge_copper',
  },
  smoked_translucent_mag: {
    metalness: 0.08,
    roughness: 0.26,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
    normalScale: 0.36,
    envMapIntensity: 0.78,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    zone: 'polymer',
  },
  amber_translucent_mag: {
    metalness: 0.06,
    roughness: 0.28,
    clearcoat: 0.62,
    clearcoatRoughness: 0.20,
    normalScale: 0.38,
    envMapIntensity: 0.78,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    zone: 'polymer',
  },
  optic_lens_emerald: {
    metalness: 0.12,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.72,
    iridescenceIOR: 1.38,
    normalScale: 0.0,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    emissiveHex: 0x10b981,
    emissiveIntensity: 0.22,
    zone: 'optic_glass',
  },
  optic_lens_ruby: {
    metalness: 0.12,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.78,
    iridescenceIOR: 1.42,
    normalScale: 0.0,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    emissiveHex: 0xef4444,
    emissiveIntensity: 0.22,
    zone: 'optic_glass',
  },
  optic_lens_sapphire: {
    metalness: 0.14,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.72,
    iridescenceIOR: 1.35,
    normalScale: 0.0,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: 0.40,
    depthWrite: false,
    emissiveHex: 0x38bdf8,
    emissiveIntensity: 0.20,
    zone: 'optic_glass',
  },
  // Ultra Legendary AAA Surface Classes
  ultra_volcanic_obsidian: {
    metalness: 0.88,
    roughness: 0.20,
    clearcoat: 0.88,
    clearcoatRoughness: 0.10,
    normalScale: 0.68,
    envMapIntensity: 1.42,
    zone: 'receiver_metal',
  },
  ultra_damascus_forged: {
    metalness: 0.96,
    roughness: 0.16,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
    anisotropy: 0.64,
    normalScale: 0.54,
    envMapIntensity: 1.50,
    zone: 'receiver_metal',
  },
  ultra_celestial_pearl: {
    metalness: 0.52,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.52,
    iridescenceIOR: 1.44,
    normalScale: 0.36,
    envMapIntensity: 1.44,
    zone: 'receiver_metal',
  },
  ultra_royal_gold_filigree: {
    metalness: 0.97,
    roughness: 0.12,
    clearcoat: 0.90,
    clearcoatRoughness: 0.06,
    anisotropy: 0.58,
    iridescence: 0.26,
    normalScale: 0.58,
    envMapIntensity: 1.60,
    zone: 'accent_metal',
  },
  ultra_forged_carbon_twill: {
    metalness: 0.46,
    roughness: 0.24,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    normalScale: 0.58,
    envMapIntensity: 1.32,
    zone: 'receiver_metal',
  },
  ultra_crimson_urushi_lacquer: {
    metalness: 0.56,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.34,
    normalScale: 0.42,
    envMapIntensity: 1.48,
    zone: 'receiver_metal',
  },
  ultra_abyssal_chitin: {
    metalness: 0.78,
    roughness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    iridescence: 0.72,
    iridescenceIOR: 1.48,
    normalScale: 0.64,
    envMapIntensity: 1.46,
    zone: 'receiver_metal',
  },
  ultra_porcelain_kitsune: {
    metalness: 0.18,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.30,
    normalScale: 0.38,
    envMapIntensity: 1.38,
    zone: 'receiver_metal',
  },
  ultra_storm_indigo_steel: {
    metalness: 0.92,
    roughness: 0.16,
    clearcoat: 0.88,
    clearcoatRoughness: 0.08,
    anisotropy: 0.52,
    iridescence: 0.40,
    normalScale: 0.50,
    envMapIntensity: 1.50,
    zone: 'receiver_metal',
  },
  ultra_hammered_copper_coil: {
    metalness: 0.97,
    roughness: 0.14,
    clearcoat: 0.78,
    clearcoatRoughness: 0.10,
    anisotropy: 0.62,
    normalScale: 0.58,
    envMapIntensity: 1.56,
    zone: 'accent_metal',
  },
  ultra_halcyon_emerald: {
    metalness: 0.90,
    roughness: 0.20,
    clearcoat: 0.86,
    clearcoatRoughness: 0.11,
    anisotropy: 0.48,
    iridescence: 0.68,
    iridescenceIOR: 1.44,
    normalScale: 0.56,
    envMapIntensity: 1.52,
    zone: 'receiver_metal',
  },
};

/**
 * Returns a cached AAA `MeshPhysicalMaterial` backed by synchronized procedural
 * sRGB Albedo + Sobel Normal + Linear Roughness DataTextures.
 */
export function getWeaponPbrMaterial(kind: WeaponSurfaceKind): THREE.MeshPhysicalMaterial {
  const cached = materialCache.get(kind);
  if (cached) return cached;

  const spec = SURFACE_SPECS[kind];
  const isLens = spec.zone === 'optic_glass';
  const maps = isLens ? null : getWeaponSurfaceMaps(kind);

  const mat = new THREE.MeshPhysicalMaterial({
    color: isLens ? 0x0a1622 : 0xffffff,
    map: maps ? maps.albedo : null,
    normalMap: maps ? maps.normal : null,
    normalScale: new THREE.Vector2(spec.normalScale, spec.normalScale),
    roughnessMap: maps ? maps.roughness : null,
    roughness: spec.roughness,
    metalness: spec.metalness,
    clearcoat: spec.clearcoat ?? 0,
    clearcoatRoughness: spec.clearcoatRoughness ?? 0.25,
    anisotropy: spec.anisotropy ?? 0,
    iridescence: spec.iridescence ?? 0,
    iridescenceIOR: spec.iridescenceIOR ?? 1.38,
    envMapIntensity: spec.envMapIntensity,
    transparent: spec.transparent ?? false,
    opacity: spec.opacity ?? 1,
    depthWrite: spec.depthWrite ?? true,
    emissive: new THREE.Color(spec.emissiveHex ?? 0x000000),
    emissiveIntensity: spec.emissiveIntensity ?? 0,
  });

  mat.userData.__materialZone = spec.zone;
  mat.userData.__weaponSurfaceKind = kind;
  mat.userData.customEnvIntensity = spec.envMapIntensity;
  mat.userData.__sharedUltraMat = true;

  materialCache.set(kind, mat);
  return mat;
}

/**
 * Convenience namespace of all cached AAA firearm physical materials for direct use in weapon builders.
 */
export const WEAPON_PBR = {
  get forgedBlack() {
    return getWeaponPbrMaterial('forged_anodized_black');
  },
  get russianSteel() {
    return getWeaponPbrMaterial('stamped_russian_steel');
  },
  get parkerizedSteel() {
    return getWeaponPbrMaterial('parkerized_battle_steel');
  },
  get chfBarrel() {
    return getWeaponPbrMaterial('chf_barrel_steel');
  },
  get boltCarrier() {
    return getWeaponPbrMaterial('brushed_bolt_carrier');
  },
  get walnut() {
    return getWeaponPbrMaterial('figured_walnut_wood');
  },
  get birch() {
    return getWeaponPbrMaterial('laminated_birch_wood');
  },
  get bakelite() {
    return getWeaponPbrMaterial('bakelite_marbled_orange');
  },
  get fdeCerakote() {
    return getWeaponPbrMaterial('fde_cerakote_alloy');
  },
  get coyoteBronze() {
    return getWeaponPbrMaterial('coyote_bronze_anodized');
  },
  get steyrOd() {
    return getWeaponPbrMaterial('steyr_od_polymer');
  },
  get hkPolymer() {
    return getWeaponPbrMaterial('hk_charcoal_polymer');
  },
  get xm8Grey() {
    return getWeaponPbrMaterial('xm8_tactical_grey_polymer');
  },
  get tulaPlum() {
    return getWeaponPbrMaterial('tula_plum_polymer');
  },
  get rubberGrip() {
    return getWeaponPbrMaterial('stippled_rubber_grip');
  },
  get knurledSteel() {
    return getWeaponPbrMaterial('knurled_ordnance_steel');
  },
  get brassCase() {
    return getWeaponPbrMaterial('brass_cartridge_case');
  },
  get copperBullet() {
    return getWeaponPbrMaterial('copper_bullet_jacket');
  },
  get smokedMag() {
    return getWeaponPbrMaterial('smoked_translucent_mag');
  },
  get amberMag() {
    return getWeaponPbrMaterial('amber_translucent_mag');
  },
  get lensEmerald() {
    return getWeaponPbrMaterial('optic_lens_emerald');
  },
  get lensRuby() {
    return getWeaponPbrMaterial('optic_lens_ruby');
  },
  get lensSapphire() {
    return getWeaponPbrMaterial('optic_lens_sapphire');
  },
  // Ultra Legendary AAA PBR surfaces
  get ultraObsidian() {
    return getWeaponPbrMaterial('ultra_volcanic_obsidian');
  },
  get ultraDamascus() {
    return getWeaponPbrMaterial('ultra_damascus_forged');
  },
  get ultraPearl() {
    return getWeaponPbrMaterial('ultra_celestial_pearl');
  },
  get ultraGoldFiligree() {
    return getWeaponPbrMaterial('ultra_royal_gold_filigree');
  },
  get ultraCarbonTwill() {
    return getWeaponPbrMaterial('ultra_forged_carbon_twill');
  },
  get ultraCrimsonLacquer() {
    return getWeaponPbrMaterial('ultra_crimson_urushi_lacquer');
  },
  get ultraAbyssalChitin() {
    return getWeaponPbrMaterial('ultra_abyssal_chitin');
  },
  get ultraPorcelainKitsune() {
    return getWeaponPbrMaterial('ultra_porcelain_kitsune');
  },
  get ultraStormIndigo() {
    return getWeaponPbrMaterial('ultra_storm_indigo_steel');
  },
  get ultraCopperCoil() {
    return getWeaponPbrMaterial('ultra_hammered_copper_coil');
  },
  get ultraHalcyonEmerald() {
    return getWeaponPbrMaterial('ultra_halcyon_emerald');
  },
};

/**
 * Helper: Builds visible stacked brass 5.56 / 7.62 cartridges inside a translucent magazine
 * so AUG, G36, and XM8 magazines show authentic gleaming brass casings + copper projectiles!
 */
export function addVisibleCartridgeStack(
  magGroup: THREE.Group,
  count: number,
  topY: number,
  spacingY: number,
  curveShiftZPerStep: number,
  radius = 0.0044,
  length = 0.044
): void {
  const brassMat = WEAPON_PBR.brassCase;
  const copperMat = WEAPON_PBR.copperBullet;
  const caseGeo = new THREE.CylinderGeometry(radius, radius * 1.04, length * 0.72, 10);
  caseGeo.rotateX(Math.PI / 2);
  const tipGeo = new THREE.ConeGeometry(radius * 0.92, length * 0.34, 10);
  tipGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < count; i++) {
    const y = topY - i * spacingY;
    const z = i * curveShiftZPerStep;
    const staggerX = (i % 2 === 0 ? -1 : 1) * radius * 0.55;
    const casing = new THREE.Mesh(caseGeo, brassMat);
    casing.position.set(staggerX, y, z + length * 0.14);
    casing.name = `CartridgeCase_${i}`;
    const bullet = new THREE.Mesh(tipGeo, copperMat);
    bullet.position.set(staggerX, y, z - length * 0.36);
    bullet.name = `CartridgeTip_${i}`;
    magGroup.add(casing, bullet);
  }
}
