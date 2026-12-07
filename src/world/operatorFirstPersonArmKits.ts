import * as THREE from 'three';

/**
 * OPERATION ZERO — SEVEN-OPERATOR FIRST-PERSON ARM, GLOVE & FOREARM KIT SYSTEM
 *
 * Provides 7 genuinely distinct first-person operator identities layered directly onto
 * the 33-bone ZBrush-sculpted `Soldier.glb` skinned arms:
 *   1. `char_vanguard_default` — Vanguard MK-IX Aegis (Obsidian kintsugi, Sovereign Gold knuckles/plates, cyan emitter)
 *   2. `char_kuro_oni_omega`   — Kuro-Oni MK-X Shogun (Obsidian & crimson lacquered Japanese Kote bands, crimson finger armor)
 *   3. `char_foundry_hazard`   — Foundry Hazard Spec (Industrial gunmetal + bolted burnt-amber plates, warm amber vents/knuckles)
 *   4. `char_cobalt_spectre`   — Cobalt Spectre (Streamlined midnight-navy & cobalt recon shells, cyan micro-piping, stealth gloves)
 *   5. `char_crimson_apex`     — Apex Striker Chassis (Athletic matte crimson-red & carbon split guards, crimson/black gloves)
 *   6. `char_cyber_ronin_99`   — Cyber-Ronin 1999 (Faceted synth-violet cyber armor, glowing turquoise channels, magenta inlays)
 *   7. `char_emerald_phantom`  — Bio-Viper Operative (Organic emerald carapace, glowing acid-lime capillary veins & glove piping)
 *
 * All 3D forearm gauntlets are mathematically calibrated against the live `LeftForeArm` /
 * `RightForeArm` surface bounds and camera-facing local normal (`[-0.968, -0.048, -0.247]`)
 * so sculpted armor plates wrap cleanly over the matte undersleeve with zero clipping.
 */

export type FirstPersonOperatorId =
  | 'char_vanguard_default'
  | 'char_kuro_oni_omega'
  | 'char_foundry_hazard'
  | 'char_cobalt_spectre'
  | 'char_crimson_apex'
  | 'char_cyber_ronin_99'
  | 'char_emerald_phantom';

export const ALL_SEVEN_FP_OPERATOR_IDS: readonly FirstPersonOperatorId[] = [
  'char_vanguard_default',
  'char_kuro_oni_omega',
  'char_foundry_hazard',
  'char_cobalt_spectre',
  'char_crimson_apex',
  'char_cyber_ronin_99',
  'char_emerald_phantom',
] as const;

export function normalizeFirstPersonOperatorId(
  skinId?: string,
  fallbackStyle?: 'vanguard' | 'kuro_oni'
): FirstPersonOperatorId {
  if (!skinId) {
    return fallbackStyle === 'kuro_oni' ? 'char_kuro_oni_omega' : 'char_vanguard_default';
  }
  switch (skinId) {
    case 'char_vanguard_default':
    case 'char_kuro_oni_omega':
    case 'char_foundry_hazard':
    case 'char_cobalt_spectre':
    case 'char_crimson_apex':
    case 'char_cyber_ronin_99':
    case 'char_emerald_phantom':
      return skinId;
    case 'char_bio_viper':
      return 'char_emerald_phantom';
    default:
      return fallbackStyle === 'kuro_oni' ? 'char_kuro_oni_omega' : 'char_vanguard_default';
  }
}

export interface OperatorFpArmPbrSuite {
  operatorId: FirstPersonOperatorId;
  albedoMap: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  metalnessMap: THREE.Texture;
  emissiveMap: THREE.Texture;
}

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

interface OperatorFpPaletteSpec {
  id: FirstPersonOperatorId;
  label: string;
  baseFillHex: string;
  sleeveRgb: RgbTuple;
  sleeveRough: number;
  sleeveMetal: number;
  sleeveRibAmp: number;
  gloveBaseRgb: RgbTuple;
  glovePalmRgb: RgbTuple;
  gloveRough: number;
  knuckleRgb: RgbTuple;
  knuckleRough: number;
  knuckleMetal: number;
  fingerPlateRgb: RgbTuple;
  fingerPlateRough: number;
  fingerPlateMetal: number;
  armorMainRgb: RgbTuple;
  armorMainRough: number;
  armorMainMetal: number;
  armorEdgeRgb: RgbTuple;
  armorEdgeRough: number;
  armorEdgeMetal: number;
  hardwareRgb: RgbTuple;
  emissivePipingRgb: RgbTuple | null;
  emissiveIntensity: number;
  kitTag: string;
}

export const OPERATOR_FP_PALETTE_SPECS: Record<FirstPersonOperatorId, OperatorFpPaletteSpec> = {
  char_vanguard_default: {
    id: 'char_vanguard_default',
    label: 'Vanguard MK-IX Aegis',
    baseFillHex: '#0e121a',
    sleeveRgb: { r: 22, g: 26, b: 34 },
    sleeveRough: 238,
    sleeveMetal: 10,
    sleeveRibAmp: 0.07,
    gloveBaseRgb: { r: 28, g: 33, b: 42 },
    glovePalmRgb: { r: 20, g: 24, b: 31 },
    gloveRough: 222,
    knuckleRgb: { r: 230, g: 180, b: 58 },
    knuckleRough: 76,
    knuckleMetal: 228,
    fingerPlateRgb: { r: 220, g: 168, b: 52 },
    fingerPlateRough: 80,
    fingerPlateMetal: 220,
    armorMainRgb: { r: 17, g: 21, b: 29 },
    armorMainRough: 162,
    armorMainMetal: 52,
    armorEdgeRgb: { r: 234, g: 184, b: 56 },
    armorEdgeRough: 68,
    armorEdgeMetal: 226,
    hardwareRgb: { r: 78, g: 88, b: 102 },
    emissivePipingRgb: null,
    emissiveIntensity: 0.0,
    kitTag: 'VANGUARD_AEGIS_VAMBRACE',
  },
  char_kuro_oni_omega: {
    id: 'char_kuro_oni_omega',
    label: 'Kuro-Oni MK-X Shogun',
    baseFillHex: '#140a0e',
    sleeveRgb: { r: 22, g: 16, b: 20 },
    sleeveRough: 238,
    sleeveMetal: 10,
    sleeveRibAmp: 0.09,
    gloveBaseRgb: { r: 26, g: 18, b: 22 },
    glovePalmRgb: { r: 18, g: 13, b: 16 },
    gloveRough: 220,
    knuckleRgb: { r: 156, g: 22, b: 34 },
    knuckleRough: 86,
    knuckleMetal: 186,
    fingerPlateRgb: { r: 138, g: 18, b: 30 },
    fingerPlateRough: 92,
    fingerPlateMetal: 174,
    armorMainRgb: { r: 24, g: 14, b: 18 },
    armorMainRough: 168,
    armorMainMetal: 48,
    armorEdgeRgb: { r: 218, g: 168, b: 56 },
    armorEdgeRough: 70,
    armorEdgeMetal: 222,
    hardwareRgb: { r: 66, g: 58, b: 64 },
    emissivePipingRgb: null,
    emissiveIntensity: 0.0,
    kitTag: 'KURO_ONI_KOTE_GAUNTLET',
  },
  char_foundry_hazard: {
    id: 'char_foundry_hazard',
    label: 'Foundry Hazard Spec',
    baseFillHex: '#181a1e',
    sleeveRgb: { r: 30, g: 33, b: 38 },
    sleeveRough: 240,
    sleeveMetal: 10,
    sleeveRibAmp: 0.12,
    gloveBaseRgb: { r: 34, g: 35, b: 38 },
    glovePalmRgb: { r: 24, g: 25, b: 28 },
    gloveRough: 226,
    knuckleRgb: { r: 216, g: 108, b: 34 },
    knuckleRough: 114,
    knuckleMetal: 148,
    fingerPlateRgb: { r: 204, g: 98, b: 30 },
    fingerPlateRough: 122,
    fingerPlateMetal: 138,
    armorMainRgb: { r: 36, g: 40, b: 46 },
    armorMainRough: 176,
    armorMainMetal: 68,
    armorEdgeRgb: { r: 218, g: 112, b: 34 },
    armorEdgeRough: 104,
    armorEdgeMetal: 158,
    hardwareRgb: { r: 92, g: 96, b: 102 },
    emissivePipingRgb: { r: 240, g: 144, b: 28 },
    emissiveIntensity: 0.42,
    kitTag: 'FOUNDRY_HAZARD_VAMBRACE',
  },
  char_cobalt_spectre: {
    id: 'char_cobalt_spectre',
    label: 'Cobalt Spectre',
    baseFillHex: '#0c1322',
    sleeveRgb: { r: 19, g: 30, b: 56 },
    sleeveRough: 234,
    sleeveMetal: 14,
    sleeveRibAmp: 0.1,
    gloveBaseRgb: { r: 22, g: 35, b: 64 },
    glovePalmRgb: { r: 15, g: 23, b: 42 },
    gloveRough: 218,
    knuckleRgb: { r: 44, g: 88, b: 176 },
    knuckleRough: 94,
    knuckleMetal: 164,
    fingerPlateRgb: { r: 38, g: 76, b: 156 },
    fingerPlateRough: 102,
    fingerPlateMetal: 154,
    armorMainRgb: { r: 22, g: 38, b: 78 },
    armorMainRough: 164,
    armorMainMetal: 62,
    armorEdgeRgb: { r: 44, g: 210, b: 238 },
    armorEdgeRough: 74,
    armorEdgeMetal: 194,
    hardwareRgb: { r: 74, g: 96, b: 132 },
    emissivePipingRgb: { r: 34, g: 211, b: 238 },
    emissiveIntensity: 0.62,
    kitTag: 'COBALT_SPECTRE_RECON_VAMBRACE',
  },
  char_crimson_apex: {
    id: 'char_crimson_apex',
    label: 'Apex Striker Chassis',
    baseFillHex: '#15161a',
    sleeveRgb: { r: 26, g: 28, b: 33 },
    sleeveRough: 238,
    sleeveMetal: 12,
    sleeveRibAmp: 0.11,
    gloveBaseRgb: { r: 40, g: 20, b: 24 },
    glovePalmRgb: { r: 22, g: 23, b: 28 },
    gloveRough: 216,
    knuckleRgb: { r: 172, g: 26, b: 36 },
    knuckleRough: 112,
    knuckleMetal: 134,
    fingerPlateRgb: { r: 46, g: 48, b: 56 },
    fingerPlateRough: 106,
    fingerPlateMetal: 168,
    armorMainRgb: { r: 28, g: 30, b: 36 },
    armorMainRough: 172,
    armorMainMetal: 52,
    armorEdgeRgb: { r: 168, g: 26, b: 36 },
    armorEdgeRough: 102,
    armorEdgeMetal: 140,
    hardwareRgb: { r: 74, g: 76, b: 84 },
    emissivePipingRgb: null,
    emissiveIntensity: 0.0,
    kitTag: 'APEX_STRIKER_SPLIT_GUARD',
  },
  char_cyber_ronin_99: {
    id: 'char_cyber_ronin_99',
    label: 'Cyber-Ronin 1999',
    baseFillHex: '#160f26',
    sleeveRgb: { r: 34, g: 22, b: 60 },
    sleeveRough: 234,
    sleeveMetal: 14,
    sleeveRibAmp: 0.09,
    gloveBaseRgb: { r: 74, g: 28, b: 86 },
    glovePalmRgb: { r: 26, g: 18, b: 46 },
    gloveRough: 212,
    knuckleRgb: { r: 134, g: 46, b: 142 },
    knuckleRough: 90,
    knuckleMetal: 166,
    fingerPlateRgb: { r: 152, g: 52, b: 138 },
    fingerPlateRough: 94,
    fingerPlateMetal: 154,
    armorMainRgb: { r: 40, g: 26, b: 78 },
    armorMainRough: 160,
    armorMainMetal: 64,
    armorEdgeRgb: { r: 46, g: 232, b: 226 },
    armorEdgeRough: 68,
    armorEdgeMetal: 196,
    hardwareRgb: { r: 86, g: 78, b: 118 },
    emissivePipingRgb: { r: 45, g: 232, b: 226 },
    emissiveIntensity: 0.85,
    kitTag: 'CYBER_RONIN_SYNTH_GAUNTLET',
  },
  char_emerald_phantom: {
    id: 'char_emerald_phantom',
    label: 'Bio-Viper Operative',
    baseFillHex: '#0b1912',
    sleeveRgb: { r: 18, g: 52, b: 34 },
    sleeveRough: 236,
    sleeveMetal: 12,
    sleeveRibAmp: 0.11,
    gloveBaseRgb: { r: 20, g: 48, b: 32 },
    glovePalmRgb: { r: 14, g: 30, b: 21 },
    gloveRough: 218,
    knuckleRgb: { r: 34, g: 108, b: 64 },
    knuckleRough: 104,
    knuckleMetal: 142,
    fingerPlateRgb: { r: 40, g: 118, b: 70 },
    fingerPlateRough: 106,
    fingerPlateMetal: 132,
    armorMainRgb: { r: 18, g: 62, b: 38 },
    armorMainRough: 164,
    armorMainMetal: 58,
    armorEdgeRgb: { r: 118, g: 244, b: 74 },
    armorEdgeRough: 78,
    armorEdgeMetal: 130,
    hardwareRgb: { r: 58, g: 82, b: 68 },
    emissivePipingRgb: { r: 116, g: 245, b: 72 },
    emissiveIntensity: 0.82,
    kitTag: 'BIO_VIPER_CARAPACE_GAUNTLET',
  },
};

// ============================================================================
// LAZY PER-OPERATOR 1024x1024 PBR SUITE CACHE + SHARED ZBRUSH NORMAL MAP
// ============================================================================
const pbrSuiteCache = new Map<FirstPersonOperatorId, OperatorFpArmPbrSuite>();
let sharedFpNormalTex: THREE.Texture | null = null;
let sharedRawDiffuseImg: HTMLImageElement | null = null;
let sharedRawDiffuseLoaded = false;
const pendingDiffuseCallbacks: Array<() => void> = [];

function make1x1DataTex(r: number, g: number, b: number, cs: THREE.ColorSpace): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat);
  tex.flipY = false;
  tex.colorSpace = cs;
  tex.needsUpdate = true;
  return tex;
}

function getSharedFpNormalTexture(): THREE.Texture {
  if (sharedFpNormalTex) return sharedFpNormalTex;
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    sharedFpNormalTex = make1x1DataTex(128, 128, 255, THREE.NoColorSpace);
    return sharedFpNormalTex;
  }
  const loader = new THREE.TextureLoader();
  const tex = loader.load('/models/vanguard_normal.jpg');
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  sharedFpNormalTex = tex;
  return tex;
}

function ensureRawDiffuseImageLoaded(onReady: () => void): void {
  if (sharedRawDiffuseLoaded && sharedRawDiffuseImg) {
    onReady();
    return;
  }
  pendingDiffuseCallbacks.push(onReady);
  if (sharedRawDiffuseImg) return;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  sharedRawDiffuseImg = img;
  img.onload = () => {
    sharedRawDiffuseLoaded = true;
    const cbs = pendingDiffuseCallbacks.splice(0, pendingDiffuseCallbacks.length);
    for (const cb of cbs) cb();
  };
  img.src = '/models/vanguard_diffuse_raw.jpg';
}

function buildOperatorFpArmPbrSuite(operatorId: FirstPersonOperatorId): OperatorFpArmPbrSuite {
  const spec = OPERATOR_FP_PALETTE_SPECS[operatorId];

  // Headless Node / unit-test deterministic fallback (distinct per-operator RGB signatures)
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    const em = spec.emissivePipingRgb ?? { r: 0, g: 0, b: 0 };
    return {
      operatorId,
      albedoMap: make1x1DataTex(
        spec.armorMainRgb.r,
        spec.armorMainRgb.g,
        spec.armorMainRgb.b,
        THREE.SRGBColorSpace
      ),
      normalMap: getSharedFpNormalTexture(),
      roughnessMap: make1x1DataTex(
        spec.armorMainRough,
        spec.armorMainRough,
        spec.armorMainRough,
        THREE.NoColorSpace
      ),
      metalnessMap: make1x1DataTex(
        spec.armorMainMetal,
        spec.armorMainMetal,
        spec.armorMainMetal,
        THREE.NoColorSpace
      ),
      emissiveMap: make1x1DataTex(em.r, em.g, em.b, THREE.SRGBColorSpace),
    };
  }

  const size = 1024;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = size;
  metalCanvas.height = size;
  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  aCtx.fillStyle = spec.baseFillHex;
  aCtx.fillRect(0, 0, size, size);

  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#dadada';
  rCtx.fillRect(0, 0, size, size);

  const mCtx = metalCanvas.getContext('2d')!;
  mCtx.fillStyle = '#181818';
  mCtx.fillRect(0, 0, size, size);

  const eCtx = emissiveCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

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

  const emissiveTex = new THREE.CanvasTexture(emissiveCanvas);
  emissiveTex.flipY = false;
  emissiveTex.colorSpace = THREE.SRGBColorSpace;
  emissiveTex.anisotropy = 4;

  const suite: OperatorFpArmPbrSuite = {
    operatorId,
    albedoMap: albedoTex,
    normalMap: getSharedFpNormalTexture(),
    roughnessMap: roughTex,
    metalnessMap: metalTex,
    emissiveMap: emissiveTex,
  };

  ensureRawDiffuseImageLoaded(() => {
    if (!sharedRawDiffuseImg) return;
    aCtx.drawImage(sharedRawDiffuseImg, 0, 0, size, size);
    const src = aCtx.getImageData(0, 0, size, size).data;
    const outA = aCtx.createImageData(size, size);
    const outR = rCtx.createImageData(size, size);
    const outM = mCtx.createImageData(size, size);
    const outE = eCtx.createImageData(size, size);
    const dstA = outA.data;
    const dstR = outR.data;
    const dstM = outM.data;
    const dstE = outE.data;

    const emPipe = spec.emissivePipingRgb;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      const weaveY = y % 3 === 0 ? 0.95 : 1.03;
      const ribY = 1 + Math.sin(v * Math.PI * 110) * spec.sleeveRibAmp;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const idx = (y * size + x) * 4;
        const r = src[idx];
        const g = src[idx + 1];
        const b = src[idx + 2];

        const weave = x % 3 === 0 ? weaveY * 0.96 : weaveY;
        const grain = (((x * 73 + y * 151) & 15) - 7.5) * 0.42;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        const isRedStripe = r - g >= 52 && r > g * 1.48 && Math.abs(g - b) <= 22 && r >= 82;
        const isTanArmor = !isRedStripe && r - b > 16 && r > 58;
        const isMetalHardware = !isRedStripe && !isTanArmor && lum > 72 && b >= r + 6;

        // Verified exact Soldier.glb ZBrush glove UV regions:
        // Dorsal (+X) back-of-hand & 5 fingers live in u: 0.672..0.832, v: 0.880..0.985
        // Palmar (-X) inner palm & finger grip pads live in u: 0.855..0.996, v: 0.875..0.996
        const isGloveUv = u >= 0.665 && v >= 0.874;
        const isDorsalGlove = isGloveUv && u <= 0.836;
        const isPalmarGlove = isGloveUv && u >= 0.852;

        // Dorsal metacarpal knuckle bar across index-pinky (v: 0.892..0.919)
        const isKnuckleBar =
          isDorsalGlove && u >= 0.698 && u <= 0.816 && v >= 0.892 && v <= 0.919;

        // Sculpted articulated dorsal phalanx bands (tightened thumb band to v: 0.893..0.912 so thumb tip stays matte leather!)
        const isDorsalFingerProxBand =
          isDorsalGlove &&
          ((u >= 0.708 && u <= 0.731 && v >= 0.934 && v <= 0.948) || // Index 1
            (u >= 0.740 && u <= 0.761 && v >= 0.938 && v <= 0.952) || // Middle 1
            (u >= 0.770 && u <= 0.790 && v >= 0.924 && v <= 0.940) || // Ring 1
            (u >= 0.798 && u <= 0.816 && v >= 0.903 && v <= 0.919) || // Pinky 1
            (u >= 0.680 && u <= 0.702 && v >= 0.893 && v <= 0.911)); // Thumb proximal dorsal shield ONLY
        const isDorsalFingerMidBand =
          isDorsalGlove &&
          ((u >= 0.709 && u <= 0.730 && v >= 0.955 && v <= 0.966) || // Index 2
            (u >= 0.741 && u <= 0.760 && v >= 0.959 && v <= 0.970) || // Middle 2
            (u >= 0.771 && u <= 0.789 && v >= 0.946 && v <= 0.960) || // Ring 2
            (u >= 0.799 && u <= 0.815 && v >= 0.926 && v <= 0.940)); // Pinky 2

        // Controlled dorsal edge piping (only for Bio-Viper, Cyber-Ronin, Cobalt, Foundry)
        const isDorsalPiping =
          isDorsalGlove &&
          emPipe !== null &&
          ((u >= 0.696 && u <= 0.816 && Math.abs(v - 0.890) < 0.0024) ||
            (u >= 0.696 && u <= 0.816 && Math.abs(v - 0.921) < 0.002) ||
            (u >= 0.678 && u <= 0.703 && Math.abs(v - 0.913) < 0.002));

        const isFabric = !isRedStripe && !isTanArmor && !isMetalHardware && !isGloveUv && lum > 22;

        let nr = spec.gloveBaseRgb.r;
        let ng = spec.gloveBaseRgb.g;
        let nb = spec.gloveBaseRgb.b;
        let rough = spec.gloveRough;
        let metal = 10;
        let er = 0;
        let eg = 0;
        let eb = 0;

        if (isDorsalPiping && emPipe) {
          nr = emPipe.r;
          ng = emPipe.g;
          nb = emPipe.b;
          rough = 74;
          metal = 42;
          er = Math.round(emPipe.r * spec.emissiveIntensity);
          eg = Math.round(emPipe.g * spec.emissiveIntensity);
          eb = Math.round(emPipe.b * spec.emissiveIntensity);
        } else if (isKnuckleBar) {
          const segGap = Math.abs(((u - 0.698) / 0.0295) % 1 - 0.5) > 0.42;
          const kShade = Math.max(0.76, Math.min(1.22, ((lum + 26) / 76) * (segGap ? 0.58 : 1.08)));
          nr = Math.min(255, Math.round(spec.knuckleRgb.r * kShade + grain));
          ng = Math.min(255, Math.round(spec.knuckleRgb.g * kShade + grain));
          nb = Math.min(255, Math.round(spec.knuckleRgb.b * kShade + grain));
          rough = segGap ? 196 : spec.knuckleRough;
          metal = segGap ? 36 : spec.knuckleMetal;
        } else if (isDorsalFingerProxBand || isDorsalFingerMidBand) {
          const pShade = Math.max(0.78, Math.min(1.22, ((lum + 28) / 74) * 1.05));
          nr = Math.min(255, Math.round(spec.fingerPlateRgb.r * pShade + grain));
          ng = Math.min(255, Math.round(spec.fingerPlateRgb.g * pShade + grain));
          nb = Math.min(255, Math.round(spec.fingerPlateRgb.b * pShade + grain));
          rough = spec.fingerPlateRough;
          metal = spec.fingerPlateMetal;
        } else if (isPalmarGlove) {
          const stipple = (x & 3) === 0 && (y & 3) === 0 ? 0.9 : 1.03;
          const stitchLine = y % 18 === 0 && x % 5 < 2 ? 1.15 : 1.0;
          const pShade = Math.max(0.72, Math.min(1.22, ((lum + 24) / 56) * stipple * stitchLine));
          nr = Math.min(255, Math.round(spec.glovePalmRgb.r * pShade + grain));
          ng = Math.min(255, Math.round(spec.glovePalmRgb.g * pShade + grain));
          nb = Math.min(255, Math.round(spec.glovePalmRgb.b * pShade + grain));
          rough = 230;
          metal = 6;
        } else if (isGloveUv) {
          const stitchLine = y % 14 === 0 && x % 4 < 2 ? 1.15 : 1.0;
          const gShade = Math.max(0.74, Math.min(1.24, ((lum + 26) / 56) * weave * stitchLine));
          nr = Math.min(255, Math.round(spec.gloveBaseRgb.r * gShade + grain));
          ng = Math.min(255, Math.round(spec.gloveBaseRgb.g * gShade + grain));
          nb = Math.min(255, Math.round(spec.gloveBaseRgb.b * gShade + grain));
          rough = spec.gloveRough;
          metal = 10;
        } else if (isRedStripe) {
          const shade = Math.max(0.76, Math.min(1.14, (lum + 22) / 142));
          nr = Math.min(255, Math.round(spec.armorEdgeRgb.r * shade));
          ng = Math.min(255, Math.round(spec.armorEdgeRgb.g * shade));
          nb = Math.min(255, Math.round(spec.armorEdgeRgb.b * shade));
          rough = spec.armorEdgeRough;
          metal = spec.armorEdgeMetal;
          if (emPipe && (operatorId === 'char_cyber_ronin_99' || operatorId === 'char_emerald_phantom')) {
            er = Math.round(emPipe.r * 0.45);
            eg = Math.round(emPipe.g * 0.45);
            eb = Math.round(emPipe.b * 0.45);
          }
        } else if (isTanArmor) {
          // Matte structured undersleeve panel beneath the sculpted 3D gauntlet (prevents shiny sleeve glare)
          if (lum >= 118) {
            const normShade = 0.80 + ((lum - 118) / 112) * 0.22;
            nr = Math.min(255, Math.round(spec.armorMainRgb.r * normShade * ribY + grain));
            ng = Math.min(255, Math.round(spec.armorMainRgb.g * normShade * ribY + grain));
            nb = Math.min(255, Math.round(spec.armorMainRgb.b * normShade * ribY + grain));
            rough = spec.armorMainRough;
            metal = spec.armorMainMetal;
          } else if (lum >= 104) {
            const edgeShade = 0.86 + Math.sin(((lum - 104) / 14) * Math.PI) * 0.2;
            nr = Math.min(255, Math.round(spec.armorEdgeRgb.r * edgeShade));
            ng = Math.min(255, Math.round(spec.armorEdgeRgb.g * edgeShade));
            nb = Math.min(255, Math.round(spec.armorEdgeRgb.b * edgeShade));
            rough = spec.armorEdgeRough;
            metal = spec.armorEdgeMetal;
          } else {
            const dScale = Math.max(0.55, lum / 104);
            nr = Math.round(spec.sleeveRgb.r * 0.72 * dScale);
            ng = Math.round(spec.sleeveRgb.g * 0.72 * dScale);
            nb = Math.round(spec.sleeveRgb.b * 0.72 * dScale);
            rough = 224;
            metal = 12;
          }
        } else if (isMetalHardware) {
          const mShade = Math.max(0.68, Math.min(1.22, lum / 84));
          nr = Math.min(255, Math.round(spec.hardwareRgb.r * mShade));
          ng = Math.min(255, Math.round(spec.hardwareRgb.g * mShade));
          nb = Math.min(255, Math.round(spec.hardwareRgb.b * mShade));
          rough = 86;
          metal = 196;
        } else if (isFabric) {
          const cShade = Math.max(0.66, Math.min(1.20, ((lum + 14) / 54) * weave * ribY));
          nr = Math.min(255, Math.round(spec.sleeveRgb.r * cShade + grain * 0.5));
          ng = Math.min(255, Math.round(spec.sleeveRgb.g * cShade + grain * 0.5));
          nb = Math.min(255, Math.round(spec.sleeveRgb.b * cShade + grain * 0.5));
          rough = x % 3 === 0 || y % 3 === 0 ? Math.min(248, spec.sleeveRough + 8) : spec.sleeveRough;
          metal = spec.sleeveMetal;
        } else {
          const dShade = Math.max(0.72, Math.min(1.22, ((lum + 22) / 50) * weave));
          nr = Math.min(255, Math.round(spec.sleeveRgb.r * 1.05 * dShade + grain));
          ng = Math.min(255, Math.round(spec.sleeveRgb.g * 1.05 * dShade + grain));
          nb = Math.min(255, Math.round(spec.sleeveRgb.b * 1.05 * dShade + grain));
          rough = 228;
          metal = 10;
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

        dstE[idx] = er;
        dstE[idx + 1] = eg;
        dstE[idx + 2] = eb;
        dstE[idx + 3] = 255;
      }
    }

    aCtx.putImageData(outA, 0, 0);
    rCtx.putImageData(outR, 0, 0);
    mCtx.putImageData(outM, 0, 0);
    eCtx.putImageData(outE, 0, 0);

    albedoTex.needsUpdate = true;
    roughTex.needsUpdate = true;
    metalTex.needsUpdate = true;
    emissiveTex.needsUpdate = true;
  });

  return suite;
}

export function getOperatorFpArmPbrSuite(
  operatorId: FirstPersonOperatorId
): OperatorFpArmPbrSuite {
  let suite = pbrSuiteCache.get(operatorId);
  if (!suite) {
    suite = buildOperatorFpArmPbrSuite(operatorId);
    pbrSuiteCache.set(operatorId, suite);
  }
  return suite;
}

export function getCachedFpPbrOperatorIds(): FirstPersonOperatorId[] {
  return Array.from(pbrSuiteCache.keys());
}

export function disposeOperatorFpArmPbrSuite(operatorId?: FirstPersonOperatorId): void {
  if (operatorId) {
    const s = pbrSuiteCache.get(operatorId);
    if (s) {
      s.albedoMap.dispose();
      s.roughnessMap.dispose();
      s.metalnessMap.dispose();
      s.emissiveMap.dispose();
      pbrSuiteCache.delete(operatorId);
    }
    return;
  }
  for (const s of pbrSuiteCache.values()) {
    s.albedoMap.dispose();
    s.roughnessMap.dispose();
    s.metalnessMap.dispose();
    s.emissiveMap.dispose();
  }
  pbrSuiteCache.clear();
}

// ============================================================================
// SHARED SCULPTED GEOMETRIES FOR ALL 7 CAMERA-FACING FOREARM GAUNTLET KITS
// Calibrated to exact LeftForeArm/RightForeArm surface bounds (x: -0.072..+0.072)
// ============================================================================

function createCurvedArmorArcGeo(
  rTop: number,
  rBottom: number,
  height: number,
  arcRad: number,
  radialSegs = 14
): THREE.BufferGeometry {
  // Open-ended curved tapered armor half-shell hugging the camera-facing forearm contour
  const geo = new THREE.CylinderGeometry(
    rTop,
    rBottom,
    height,
    radialSegs,
    2,
    false,
    -arcRad * 0.5,
    arcRad
  );
  geo.computeVertexNormals();
  return geo;
}

function createSculptedLathe(pts: Array<[number, number]>, segs = 20): THREE.BufferGeometry {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segs);
  geo.computeVertexNormals();
  return geo;
}

function createBeveledPlateGeo(
  thicknessX: number,
  lengthY: number,
  widthZ: number,
  bevel = 0.0028,
  taperTop = 0.82
): THREE.BufferGeometry {
  const hw = Math.max(0.002, widthZ * 0.5 - bevel);
  const hl = Math.max(0.002, lengthY * 0.5 - bevel);
  const s = new THREE.Shape();
  s.moveTo(-hw * 0.88, -hl);
  s.lineTo(hw * 0.88, -hl);
  s.quadraticCurveTo(hw, -hl * 0.45, hw, 0);
  s.quadraticCurveTo(hw * 0.96, hl * 0.5, hw * taperTop, hl);
  s.lineTo(-hw * taperTop, hl);
  s.quadraticCurveTo(-hw * 0.96, hl * 0.5, -hw, 0);
  s.quadraticCurveTo(-hw, -hl * 0.45, -hw * 0.88, -hl);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.002, thicknessX - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateY(Math.PI / 2);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function createAngularCyberFacetGeo(
  thicknessX: number,
  lengthY: number,
  widthZ: number,
  bevel = 0.0025
): THREE.BufferGeometry {
  const hw = widthZ * 0.5 - bevel;
  const hl = lengthY * 0.5 - bevel;
  const s = new THREE.Shape();
  s.moveTo(-hw * 0.66, -hl);
  s.lineTo(hw * 0.66, -hl);
  s.lineTo(hw, -hl * 0.32);
  s.lineTo(hw * 0.9, hl * 0.48);
  s.lineTo(hw * 0.54, hl);
  s.lineTo(-hw * 0.54, hl);
  s.lineTo(-hw * 0.9, hl * 0.48);
  s.lineTo(-hw, -hl * 0.32);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.002, thicknessX - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function createVanguardKintsugiCanvasTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#1b2230';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(512, 168);
  ctx.moveTo(0, 340);
  ctx.lineTo(512, 300);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < 512; y += 8) {
    for (let x = y % 16 === 0 ? 0 : 4; x < 512; x += 8) {
      ctx.fillRect(x, y, 3, 2);
    }
  }
  ctx.strokeStyle = '#f2c144';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const veins: Array<Array<[number, number]>> = [
    [[24, 36], [96, 118], [76, 210], [168, 278], [136, 392], [218, 476]],
    [[96, 118], [198, 146], [284, 88], [372, 118], [468, 62]],
    [[168, 278], [296, 302], [386, 232], [478, 266]],
    [[296, 302], [338, 412], [448, 456]],
    [[30, 344], [116, 326], [136, 392]],
    [[284, 88], [262, 188], [326, 248]],
  ];
  for (const v of veins) {
    ctx.beginPath();
    ctx.moveTo(v[0][0], v[0][1]);
    for (let i = 1; i < v.length; i++) ctx.lineTo(v[i][0], v[i][1]);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ffe078';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(198, 146); ctx.lineTo(244, 214);
  ctx.moveTo(386, 232); ctx.lineTo(426, 152);
  ctx.moveTo(76, 210); ctx.lineTo(22, 254);
  ctx.moveTo(338, 412); ctx.lineTo(268, 474);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.0);
  tex.needsUpdate = true;
  return tex;
}

function createCarbonWeaveCanvasTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#15171d';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#242832' : '#101218';
      ctx.fillRect(x, y, 7, 3);
      ctx.fillStyle = alt ? '#12141a' : '#282d38';
      ctx.fillRect(x, y + 4, 7, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

function createBioViperCarapaceTex(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#14442a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#092214';
  ctx.lineWidth = 4;
  for (let y = 16; y < 256; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(64, y + 14, 128, y);
    ctx.quadraticCurveTo(192, y - 14, 256, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#74ff52';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(36, 0);
  ctx.bezierCurveTo(68, 84, 24, 172, 58, 256);
  ctx.moveTo(196, 0);
  ctx.bezierCurveTo(164, 96, 212, 168, 176, 256);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 1.2);
  tex.needsUpdate = true;
  return tex;
}

let cachedKintsugiTex: THREE.CanvasTexture | null | undefined;
let cachedCarbonTex: THREE.CanvasTexture | null | undefined;
let cachedBioTex: THREE.CanvasTexture | null | undefined;

export function getVambraceKintsugiTex(): THREE.CanvasTexture | null {
  if (cachedKintsugiTex === undefined) cachedKintsugiTex = createVanguardKintsugiCanvasTex();
  return cachedKintsugiTex;
}
function getCarbonWeaveTex(): THREE.CanvasTexture | null {
  if (cachedCarbonTex === undefined) cachedCarbonTex = createCarbonWeaveCanvasTex();
  return cachedCarbonTex;
}
function getBioViperTex(): THREE.CanvasTexture | null {
  if (cachedBioTex === undefined) cachedBioTex = createBioViperCarapaceTex();
  return cachedBioTex;
}

// Surface-hugging forearm carapace & beveled armor plate geometries (calibrated to actual ~0.068 forearm radius)
const KIT_GEOS = {
  // Contoured outer forearm sleeve shell clearing the 0.068 skinned mesh cleanly
  outerCarapaceShell: createSculptedLathe([
    [0.072, 0.018],
    [0.075, 0.056],
    [0.073, 0.112],
    [0.068, 0.158],
    [0.063, 0.194],
    [0.058, 0.214],
  ]),
  wristCuffSleeve: new THREE.CylinderGeometry(0.056, 0.062, 0.044, 20),
  wristCuffRing: new THREE.TorusGeometry(0.0585, 0.0046, 10, 24),
  wristCuffRingLower: new THREE.TorusGeometry(0.063, 0.0042, 10, 24),

  // 1. Vanguard MK-IX Aegis
  vanguardTitaniumRail: createBeveledPlateGeo(0.014, 0.178, 0.018, 0.0024, 0.84),
  vanguardGoldRib: createBeveledPlateGeo(0.009, 0.172, 0.011, 0.0016, 0.86),
  vanguardCyanChannel: createBeveledPlateGeo(0.008, 0.152, 0.010, 0.0014, 0.9),
  wristEmitterBezel: new THREE.CylinderGeometry(0.019, 0.021, 0.009, 10),
  wristEmitterCore: new THREE.CylinderGeometry(0.014, 0.015, 0.007, 10),
  forearmStrip: createBeveledPlateGeo(0.007, 0.052, 0.011, 0.0012),

  // 2. Kuro-Oni MK-X Shogun — overlapping curved Japanese Kote horizontal armor lamellae
  koteBandArc: createCurvedArmorArcGeo(0.074, 0.078, 0.036, Math.PI * 1.15, 16),
  koteGoldTrimArc: createCurvedArmorArcGeo(0.0765, 0.0785, 0.0065, Math.PI * 1.17, 16),
  kotePlateFront: createBeveledPlateGeo(0.014, 0.036, 0.068, 0.0026, 0.94),
  koteGoldLip: createBeveledPlateGeo(0.0155, 0.0065, 0.070, 0.0014, 0.96),
  koteSlit: createBeveledPlateGeo(0.007, 0.062, 0.010, 0.0012),
  koteRivet: new THREE.CylinderGeometry(0.0032, 0.0034, 0.005, 8),

  // 3. Foundry Hazard Spec — heavy industrial bolted burnt-orange hazard plate + clamps + amber vents
  foundryOrangeShield: createBeveledPlateGeo(0.017, 0.136, 0.062, 0.0032, 0.82),
  foundrySideBumper: createBeveledPlateGeo(0.014, 0.118, 0.036, 0.0026, 0.84),
  foundryClampTorus: new THREE.TorusGeometry(0.072, 0.0068, 8, 20),
  foundryAmberVent: createBeveledPlateGeo(0.009, 0.034, 0.014, 0.0014),
  foundryBolt: new THREE.CylinderGeometry(0.0042, 0.0042, 0.0065, 6),

  // 4. Cobalt Spectre — aerodynamic sculpted cobalt recon plate + crisp cyan micro-piping + strapped cuffs
  cobaltAeroShield: createBeveledPlateGeo(0.014, 0.168, 0.058, 0.003, 0.72),
  cobaltUpperFin: createBeveledPlateGeo(0.012, 0.148, 0.030, 0.0024, 0.7),
  cobaltCyanPiping: createBeveledPlateGeo(0.007, 0.164, 0.008, 0.0012, 0.9),
  cobaltStrapRing: new THREE.TorusGeometry(0.061, 0.0052, 8, 22),
  cobaltBuckle: createBeveledPlateGeo(0.010, 0.018, 0.024, 0.0018),

  // 5. Apex Striker Chassis — athletic split matte-crimson & carbon forearm guards
  apexCrimsonUpper: createBeveledPlateGeo(0.015, 0.088, 0.056, 0.0028, 0.78),
  apexCrimsonLower: createBeveledPlateGeo(0.015, 0.078, 0.054, 0.0028, 0.86),
  apexCarbonSpine: createBeveledPlateGeo(0.013, 0.172, 0.022, 0.002, 0.86),
  apexVentSlot: createBeveledPlateGeo(0.009, 0.016, 0.034, 0.0014),

  // 6. Cyber-Ronin 1999 — faceted angular synth-violet armor + glowing turquoise energy rails + magenta core
  cyberFacetMain: createAngularCyberFacetGeo(0.016, 0.162, 0.064, 0.0028),
  cyberFacetUpper: createAngularCyberFacetGeo(0.013, 0.132, 0.036, 0.0022),
  cyberGlowRail: createBeveledPlateGeo(0.0085, 0.166, 0.0095, 0.0014),
  cyberMagentaCore: createAngularCyberFacetGeo(0.010, 0.062, 0.026, 0.0016),

  // 7. Bio-Viper Operative — sculpted organic emerald carapace ribs + glowing acid-lime capillary veins
  bioRibPlate: createBeveledPlateGeo(0.015, 0.044, 0.064, 0.0036, 0.8),
  bioUpperRidge: createBeveledPlateGeo(0.013, 0.148, 0.028, 0.003, 0.74),
  bioCapillaryVein: createBeveledPlateGeo(0.0085, 0.160, 0.0095, 0.0016),
};

export interface BuiltOperatorForearmKit {
  operatorId: FirstPersonOperatorId;
  root: THREE.Group;
  wristNode?: THREE.Group;
}

/**
 * Constructs a genuinely distinct, camera-facing 3D forearm gauntlet & wrist cuff kit
 * for one of the 7 OPERATION ZERO operators. Mounted strictly on `forearmBone` (never `handBone`).
 *
 * Coordinate convention verified on live Soldier.glb arm IK:
 * - `+Y`: elbow (0.0) -> wrist (0.23)
 * - LeftForeArm camera-facing normal: `-X` (`-0.968`) and `-Z` (`-0.247`), worldUp: `-Z` (`-0.643`)
 * - RightForeArm camera-facing normal: `-X` / `+Z`
 */
export function buildOperatorForearmKit(
  operatorId: FirstPersonOperatorId,
  side: 'left' | 'right',
  emissiveOverrideHex?: number,
  trimOverrideHex?: number
): BuiltOperatorForearmKit {
  const sideLabel = side === 'left' ? 'LEFT_HAND' : 'RIGHT_HAND';
  // Left forearm faces camera on (-X, -Z); Right forearm faces camera on (+X, +Z) / (-X, +Z)
  const camX = -1; // Primary camera-facing surface is -X on LeftForeArm
  const upperZ = side === 'left' ? -1 : 1; // Radial / thumb / world-up ridge
  const root = new THREE.Group();
  root.userData.fpOperatorKitId = operatorId;
  root.userData.fpKitTag = OPERATOR_FP_PALETTE_SPECS[operatorId].kitTag;

  if (operatorId === 'char_vanguard_default') {
    root.name = `${sideLabel}_VANGUARD_VAMBRACE_ARMOR`;
    const emissiveHex = emissiveOverrideHex ?? 0x22d3ee;
    const trimHex = trimOverrideHex ?? 0xd8a838;

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: trimHex,
      roughness: 0.26,
      metalness: 0.88,
      clearcoat: 0.35,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.05,
    });
    const carapaceMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: getVambraceKintsugiTex(),
      roughness: 0.4,
      metalness: 0.34,
      clearcoat: 0.3,
      clearcoatRoughness: 0.24,
      sheen: 0.18,
      sheenRoughness: 0.64,
      envMapIntensity: 0.84,
    });
    const cuffMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f131b,
      roughness: 0.56,
      metalness: 0.24,
      sheen: 0.24,
      sheenRoughness: 0.68,
      envMapIntensity: 0.7,
    });
    const titaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0xc2cedd,
      roughness: 0.24,
      metalness: 0.9,
      clearcoat: 0.26,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.14,
    });
    const emissiveMat = new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 2.2,
      roughness: 0.16,
      metalness: 0.25,
    });

    const carapace = new THREE.Mesh(KIT_GEOS.outerCarapaceShell, carapaceMat);
    carapace.name = `${sideLabel}_VAMBRACE_CARAPACE`;
    carapace.position.set(0, 0.002, 0.008);
    carapace.scale.set(1.0, 1.0, 1.04);
    carapace.userData.fpHandRole = 'fp_carapace';

    const cuff = new THREE.Mesh(KIT_GEOS.wristCuffSleeve, cuffMat);
    cuff.name = `${sideLabel}_VAMBRACE_WRIST_CUFF`;
    cuff.position.set(0, 0.218, 0.004);
    cuff.scale.set(1.0, 1.0, 1.02);
    cuff.userData.fpHandRole = 'fp_cuff';

    const ringA = new THREE.Mesh(KIT_GEOS.wristCuffRing, goldMat);
    ringA.name = `${sideLabel}_VAMBRACE_CUFF_GOLD_A`;
    ringA.position.set(0, 0.236, 0.004);
    ringA.rotation.x = Math.PI / 2;
    ringA.userData.fpHandRole = 'trim';

    const ringB = new THREE.Mesh(KIT_GEOS.wristCuffRingLower, goldMat);
    ringB.name = `${sideLabel}_VAMBRACE_CUFF_GOLD_B`;
    ringB.position.set(0, 0.196, 0.004);
    ringB.rotation.x = Math.PI / 2;
    ringB.userData.fpHandRole = 'trim';

    // Raised brushed-titanium upper dorsal rail + glowing cyan energy channel facing the player camera!
    const spineRail = new THREE.Mesh(KIT_GEOS.vanguardTitaniumRail, titaniumMat);
    spineRail.name = `${sideLabel}_VAMBRACE_TITANIUM_RAIL`;
    spineRail.position.set(camX * 0.056, 0.118, upperZ * 0.044);
    spineRail.rotation.set(0, upperZ * 0.66, 0);
    spineRail.userData.fpHandRole = 'fp_rail';

    const cyanVent = new THREE.Mesh(KIT_GEOS.vanguardCyanChannel, emissiveMat);
    cyanVent.name = `${sideLabel}_VAMBRACE_CYAN_VENT`;
    cyanVent.position.set(camX * 0.068, 0.12, upperZ * 0.024);
    cyanVent.rotation.set(0, upperZ * 0.34, 0);
    cyanVent.userData.fpHandRole = 'emissive';

    const goldRib = new THREE.Mesh(KIT_GEOS.vanguardGoldRib, goldMat);
    goldRib.name = `${sideLabel}_VAMBRACE_GOLD_RIB`;
    goldRib.position.set(camX * 0.072, 0.116, upperZ * -0.006);
    goldRib.rotation.set(0, upperZ * -0.08, 0);
    goldRib.userData.fpHandRole = 'trim';

    const dorsalGoldSeam = new THREE.Mesh(KIT_GEOS.vanguardGoldRib, goldMat);
    dorsalGoldSeam.name = `${sideLabel}_VAMBRACE_DORSAL_SEAM`;
    dorsalGoldSeam.position.set(camX * 0.066, 0.116, upperZ * -0.032);
    dorsalGoldSeam.rotation.set(0, upperZ * -0.44, 0);
    dorsalGoldSeam.userData.fpHandRole = 'trim';

    root.add(carapace, cuff, ringA, ringB, spineRail, cyanVent, goldRib, dorsalGoldSeam);

    let wristNode: THREE.Group | undefined;
    if (side === 'left') {
      wristNode = new THREE.Group();
      wristNode.name = 'LEFT_HAND_SKINNED_WRIST_TECH_NODE';
      // Positioned cleanly on the camera-facing upper-radial wrist cuff (Reference Image 2!)
      wristNode.position.set(camX * 0.054, 0.214, upperZ * 0.028);
      wristNode.rotation.set(0.24, -0.42, Math.PI / 2);

      const bezel = new THREE.Mesh(KIT_GEOS.wristEmitterBezel, goldMat);
      bezel.name = 'LEFT_HAND_WRIST_BEZEL';
      bezel.userData.fpHandRole = 'trim';
      const screen = new THREE.Mesh(KIT_GEOS.wristEmitterCore, emissiveMat);
      screen.name = 'LEFT_HAND_WRIST_SCREEN';
      screen.position.set(0, 0.0048, 0);
      screen.userData.fpHandRole = 'emissive';
      wristNode.add(bezel, screen);

      const strip = new THREE.Mesh(KIT_GEOS.forearmStrip, emissiveMat);
      strip.name = 'LEFT_HAND_FOREARM_EMITTER_STRIP';
      strip.position.set(camX * 0.066, 0.168, upperZ * 0.032);
      strip.rotation.set(0, upperZ * 0.48, 0);
      strip.userData.fpHandRole = 'emissive';

      root.add(wristNode, strip);
    }

    return { operatorId, root, wristNode };
  }

  if (operatorId === 'char_kuro_oni_omega') {
    root.name = `${sideLabel}_KURO_ONI_KOTE_ARMOR`;
    const emissiveHex = emissiveOverrideHex ?? 0xff2a3a;
    const trimHex = trimOverrideHex ?? 0xd8a83a;

    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: 0x110b0e,
      roughness: 0.42,
      metalness: 0.36,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.84,
    });
    const crimsonLacquerMat = new THREE.MeshPhysicalMaterial({
      color: 0xa61524,
      roughness: 0.22,
      metalness: 0.76,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.06,
    });
    const goldEdgeMat = new THREE.MeshPhysicalMaterial({
      color: trimHex,
      roughness: 0.22,
      metalness: 0.9,
      clearcoat: 0.38,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.08,
    });
    const crimsonSlitMat = new THREE.MeshStandardMaterial({
      color: emissiveHex,
      emissive: emissiveHex,
      emissiveIntensity: 1.9,
      roughness: 0.18,
      metalness: 0.25,
    });

    const shell = new THREE.Mesh(KIT_GEOS.outerCarapaceShell, obsidianMat);
    shell.name = `${sideLabel}_KOTE_SHELL`;
    shell.position.set(0, 0.002, 0.008);
    shell.scale.set(0.98, 1.0, 1.02);
    shell.userData.fpHandRole = 'fp_kote_base';

    const cuff = new THREE.Mesh(KIT_GEOS.wristCuffSleeve, obsidianMat);
    cuff.name = `${sideLabel}_KOTE_WRIST_CUFF`;
    cuff.position.set(0, 0.218, 0.004);
    cuff.userData.fpHandRole = 'fp_kote_base';

    const cuffRing = new THREE.Mesh(KIT_GEOS.wristCuffRing, crimsonLacquerMat);
    cuffRing.name = `${sideLabel}_KOTE_CUFF_RING`;
    cuffRing.position.set(0, 0.236, 0.004);
    cuffRing.rotation.x = Math.PI / 2;
    cuffRing.userData.fpHandRole = 'fp_kote_lacquer';

    root.add(shell, cuff, cuffRing);

    // 4 unmistakable overlapping Japanese Kote horizontal crimson-lacquer armor bands facing the camera!
    for (let tier = 0; tier < 4; tier++) {
      const yBase = 0.062 + tier * 0.043;
      const taper = 1.0 - tier * 0.055;
      const xBase = camX * (0.072 - tier * 0.0036);

      const bandArc = new THREE.Mesh(KIT_GEOS.koteBandArc, crimsonLacquerMat);
      bandArc.name = `${sideLabel}_KOTE_BAND_${tier}`;
      bandArc.position.set(0, yBase, 0.006);
      bandArc.scale.set(taper, 1.0, taper * 1.04);
      // Orient arc opening directly toward camera (-X, -Z on left arm)
      bandArc.rotation.y = side === 'left' ? -Math.PI * 0.58 : -Math.PI * 0.42;
      bandArc.userData.fpHandRole = 'fp_kote_lacquer';

      const trimArc = new THREE.Mesh(KIT_GEOS.koteGoldTrimArc, goldEdgeMat);
      trimArc.name = `${sideLabel}_KOTE_TRIM_${tier}`;
      trimArc.position.set(0, yBase + 0.017, 0.006);
      trimArc.scale.set(taper, 1.0, taper * 1.04);
      trimArc.rotation.y = bandArc.rotation.y;
      trimArc.userData.fpHandRole = 'trim';

      const rivetA = new THREE.Mesh(KIT_GEOS.koteRivet, goldEdgeMat);
      rivetA.position.set(xBase - camX * -0.004, yBase, upperZ * 0.022);
      rivetA.rotation.z = Math.PI / 2;
      const rivetB = new THREE.Mesh(KIT_GEOS.koteRivet, goldEdgeMat);
      rivetB.position.set(xBase - camX * -0.004, yBase, upperZ * -0.018);
      rivetB.rotation.z = Math.PI / 2;

      root.add(bandArc, trimArc, rivetA, rivetB);
    }

    const slit = new THREE.Mesh(KIT_GEOS.koteSlit, crimsonSlitMat);
    slit.name = `${sideLabel}_KOTE_EMITTER`;
    slit.position.set(camX * 0.056, 0.168, upperZ * 0.042);
    slit.rotation.set(0, upperZ * 0.62, 0);
    slit.userData.fpHandRole = 'emissive';
    root.add(slit);

    return { operatorId, root };
  }

  if (operatorId === 'char_foundry_hazard') {
    root.name = `${sideLabel}_FOUNDRY_HAZARD_GAUNTLET`;

    const gunmetalMat = new THREE.MeshPhysicalMaterial({
      color: 0x343a44,
      roughness: 0.42,
      metalness: 0.68,
      clearcoat: 0.14,
      clearcoatRoughness: 0.42,
      envMapIntensity: 0.88,
    });
    const darkSteelMat = new THREE.MeshPhysicalMaterial({
      color: 0x1c2026,
      roughness: 0.54,
      metalness: 0.48,
      sheen: 0.16,
      sheenRoughness: 0.74,
      envMapIntensity: 0.74,
    });
    const hazardOrangeMat = new THREE.MeshPhysicalMaterial({
      color: 0xd46722,
      roughness: 0.32,
      metalness: 0.48,
      clearcoat: 0.36,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.9,
    });
    const steelBoltMat = new THREE.MeshPhysicalMaterial({
      color: 0x9aa2b0,
      roughness: 0.26,
      metalness: 0.9,
      clearcoat: 0.22,
      clearcoatRoughness: 0.22,
    });
    const warmAmberVentMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.85,
      roughness: 0.22,
      metalness: 0.2,
    });

    const shell = new THREE.Mesh(KIT_GEOS.outerCarapaceShell, darkSteelMat);
    shell.name = `${sideLabel}_FOUNDRY_SHELL`;
    shell.position.set(0, 0.002, 0.008);
    shell.scale.set(1.0, 1.0, 1.04);

    const cuff = new THREE.Mesh(KIT_GEOS.wristCuffSleeve, gunmetalMat);
    cuff.name = `${sideLabel}_FOUNDRY_WRIST_CLAMP`;
    cuff.position.set(0, 0.218, 0.004);

    const orangeBand = new THREE.Mesh(KIT_GEOS.wristCuffRing, hazardOrangeMat);
    orangeBand.name = `${sideLabel}_FOUNDRY_HAZARD_BAND`;
    orangeBand.position.set(0, 0.232, 0.004);
    orangeBand.rotation.x = Math.PI / 2;

    const clampLower = new THREE.Mesh(KIT_GEOS.foundryClampTorus, gunmetalMat);
    clampLower.name = `${sideLabel}_FOUNDRY_CLAMP_LOWER`;
    clampLower.position.set(0, 0.062, 0.006);
    clampLower.rotation.x = Math.PI / 2;
    clampLower.scale.set(1.04, 1.06, 1.0);

    const clampUpper = new THREE.Mesh(KIT_GEOS.foundryClampTorus, gunmetalMat);
    clampUpper.name = `${sideLabel}_FOUNDRY_CLAMP_UPPER`;
    clampUpper.position.set(0, 0.184, 0.006);
    clampUpper.rotation.x = Math.PI / 2;
    clampUpper.scale.set(0.92, 0.96, 1.0);

    // Bold bolted burnt-orange industrial hazard shield directly facing the player camera!
    const dorsalPlate = new THREE.Mesh(KIT_GEOS.foundryOrangeShield, hazardOrangeMat);
    dorsalPlate.name = `${sideLabel}_FOUNDRY_ORANGE_PLATE`;
    dorsalPlate.position.set(camX * 0.072, 0.124, upperZ * 0.006);
    dorsalPlate.rotation.set(0, upperZ * 0.12, 0.04);

    // Heavy gunmetal armored upper bumper along radial ridge
    const sideGuard = new THREE.Mesh(KIT_GEOS.foundrySideBumper, gunmetalMat);
    sideGuard.name = `${sideLabel}_FOUNDRY_SIDE_GUARD`;
    sideGuard.position.set(camX * 0.052, 0.128, upperZ * 0.048);
    sideGuard.rotation.set(0, upperZ * 0.76, 0.03);

    // Dual glowing warm-amber thermal vents clearly visible along camera-facing upper bezel
    const ventA = new THREE.Mesh(KIT_GEOS.foundryAmberVent, warmAmberVentMat);
    ventA.name = `${sideLabel}_FOUNDRY_AMBER_VENT_A`;
    ventA.position.set(camX * 0.061, 0.168, upperZ * 0.038);
    ventA.rotation.set(0, upperZ * 0.56, 0);

    const ventB = new THREE.Mesh(KIT_GEOS.foundryAmberVent, warmAmberVentMat);
    ventB.name = `${sideLabel}_FOUNDRY_AMBER_VENT_B`;
    ventB.position.set(camX * 0.064, 0.088, upperZ * 0.038);
    ventB.rotation.set(0, upperZ * 0.56, 0);

    root.add(
      shell,
      cuff,
      orangeBand,
      clampLower,
      clampUpper,
      dorsalPlate,
      sideGuard,
      ventA,
      ventB
    );

    // Four machined steel industrial hex bolts locking the burnt-orange shield
    for (const [by, bz] of [
      [0.074, 0.022],
      [0.074, -0.012],
      [0.174, 0.022],
      [0.174, -0.012],
    ]) {
      const bolt = new THREE.Mesh(KIT_GEOS.foundryBolt, steelBoltMat);
      bolt.position.set(camX * 0.08, by, upperZ * bz);
      bolt.rotation.z = Math.PI / 2;
      root.add(bolt);
    }

    return { operatorId, root };
  }

  if (operatorId === 'char_cobalt_spectre') {
    root.name = `${sideLabel}_COBALT_SPECTRE_GAUNTLET`;

    const cobaltPlateMat = new THREE.MeshPhysicalMaterial({
      color: 0x224494,
      roughness: 0.24,
      metalness: 0.72,
      clearcoat: 0.56,
      clearcoatRoughness: 0.14,
      iridescence: 0.22,
      iridescenceIOR: 1.42,
      envMapIntensity: 1.04,
    });
    const deepNavyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e182e,
      roughness: 0.5,
      metalness: 0.34,
      clearcoat: 0.18,
      clearcoatRoughness: 0.36,
      sheen: 0.24,
      sheenRoughness: 0.62,
      envMapIntensity: 0.78,
    });
    const brushedSteelMat = new THREE.MeshPhysicalMaterial({
      color: 0x8ca2c2,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.24,
      clearcoatRoughness: 0.2,
    });
    const cyanPipeMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.95,
      roughness: 0.16,
      metalness: 0.3,
    });

    const shell = new THREE.Mesh(KIT_GEOS.outerCarapaceShell, deepNavyMat);
    shell.name = `${sideLabel}_COBALT_SHELL`;
    shell.position.set(0, 0.002, 0.008);
    shell.scale.set(0.99, 1.0, 1.03);

    // Streamlined sculpted metallic cobalt-blue outer recon armor facing camera
    const aeroPlate = new THREE.Mesh(KIT_GEOS.cobaltAeroShield, cobaltPlateMat);
    aeroPlate.name = `${sideLabel}_COBALT_AERO_PLATE`;
    aeroPlate.position.set(camX * 0.071, 0.12, upperZ * 0.004);
    aeroPlate.rotation.set(0, upperZ * 0.1, 0.04);

    // Contoured lateral stealth fin along upper radial ridge
    const sideFin = new THREE.Mesh(KIT_GEOS.cobaltUpperFin, cobaltPlateMat);
    sideFin.name = `${sideLabel}_COBALT_SIDE_FIN`;
    sideFin.position.set(camX * 0.052, 0.118, upperZ * 0.046);
    sideFin.rotation.set(0, upperZ * 0.72, 0.03);

    // Controlled electric-cyan recon micro-piping crease directly facing player!
    const cyanPipeA = new THREE.Mesh(KIT_GEOS.cobaltCyanPiping, cyanPipeMat);
    cyanPipeA.name = `${sideLabel}_COBALT_CYAN_PIPING`;
    cyanPipeA.position.set(camX * 0.068, 0.122, upperZ * 0.028);
    cyanPipeA.rotation.set(0, upperZ * 0.42, 0.04);

    const cyanPipeB = new THREE.Mesh(KIT_GEOS.cobaltCyanPiping, cyanPipeMat);
    cyanPipeB.name = `${sideLabel}_COBALT_CYAN_PIPING_LOWER`;
    cyanPipeB.position.set(camX * 0.068, 0.118, upperZ * -0.022);
    cyanPipeB.rotation.set(0, upperZ * -0.34, 0.04);

    // Twin sleek strapped wrist cuffs + brushed steel buckle
    const strapA = new THREE.Mesh(KIT_GEOS.cobaltStrapRing, deepNavyMat);
    strapA.name = `${sideLabel}_COBALT_WRIST_STRAP_A`;
    strapA.position.set(0, 0.228, 0.004);
    strapA.rotation.x = Math.PI / 2;

    const strapB = new THREE.Mesh(KIT_GEOS.cobaltStrapRing, cobaltPlateMat);
    strapB.name = `${sideLabel}_COBALT_WRIST_STRAP_B`;
    strapB.position.set(0, 0.204, 0.004);
    strapB.rotation.x = Math.PI / 2;
    strapB.scale.set(1.05, 1.05, 1.0);

    const buckle = new THREE.Mesh(KIT_GEOS.cobaltBuckle, brushedSteelMat);
    buckle.position.set(camX * 0.062, 0.216, upperZ * -0.008);
    buckle.rotation.set(0, upperZ * -0.14, 0);

    root.add(shell, aeroPlate, sideFin, cyanPipeA, cyanPipeB, strapA, strapB, buckle);

    if (side === 'left') {
      const reconBar = new THREE.Mesh(KIT_GEOS.forearmStrip, cyanPipeMat);
      reconBar.name = 'LEFT_HAND_COBALT_RECON_BAR';
      reconBar.position.set(camX * 0.056, 0.218, upperZ * 0.028);
      reconBar.rotation.set(0, upperZ * 0.52, 0);
      root.add(reconBar);
    }

    return { operatorId, root };
  }

  if (operatorId === 'char_crimson_apex') {
    root.name = `${sideLabel}_APEX_STRIKER_GAUNTLET`;

    const carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: getCarbonWeaveTex(),
      roughness: 0.46,
      metalness: 0.24,
      clearcoat: 0.34,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.74,
    });
    const crimsonArmorMat = new THREE.MeshPhysicalMaterial({
      color: 0xb01b26,
      roughness: 0.3,
      metalness: 0.48,
      clearcoat: 0.52,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.9,
    });
    const darkTrimMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1d24,
      roughness: 0.42,
      metalness: 0.62,
      clearcoat: 0.2,
      clearcoatRoughness: 0.34,
    });
    const microRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.2,
    });

    const underShell = new THREE.Mesh(KIT_GEOS.outerCarapaceShell, carbonMat);
    underShell.name = `${sideLabel}_APEX_CARBON_SHELL`;
    underShell.position.set(0, 0.002, 0.008);
    underShell.scale.set(0.99, 1.0, 1.03);

    const cuff = new THREE.Mesh(KIT_GEOS.wristCuffSleeve, darkTrimMat);
    cuff.name = `${sideLabel}_APEX_WRIST_CUFF`;
    cuff.position.set(0, 0.218, 0.004);

    const crimsonCuffRing = new THREE.Mesh(KIT_GEOS.wristCuffRing, crimsonArmorMat);
    crimsonCuffRing.name = `${sideLabel}_APEX_CUFF_CRIMSON_RING`;
    crimsonCuffRing.position.set(0, 0.234, 0.004);
    crimsonCuffRing.rotation.x = Math.PI / 2;

    // Athletic matte-crimson split upper & lower forearm plates framed by a bold dark-carbon spine facing camera!
    const upperPlate = new THREE.Mesh(KIT_GEOS.apexCrimsonUpper, crimsonArmorMat);
    upperPlate.name = `${sideLabel}_APEX_CRIMSON_PLATE_UPPER`;
    upperPlate.position.set(camX * 0.068, 0.16, upperZ * 0.02);
    upperPlate.rotation.set(0, upperZ * 0.32, 0.04);

    const lowerPlate = new THREE.Mesh(KIT_GEOS.apexCrimsonLower, crimsonArmorMat);
    lowerPlate.name = `${sideLabel}_APEX_CRIMSON_PLATE_LOWER`;
    lowerPlate.position.set(camX * 0.074, 0.074, upperZ * 0.018);
    lowerPlate.rotation.set(0, upperZ * 0.28, 0.03);

    const carbonSpine = new THREE.Mesh(KIT_GEOS.apexCarbonSpine, darkTrimMat);
    carbonSpine.name = `${sideLabel}_APEX_CARBON_SPINE`;
    carbonSpine.position.set(camX * 0.072, 0.118, upperZ * -0.02);
    carbonSpine.rotation.set(0, upperZ * -0.32, 0.03);

    // Dark recessed ventilation louvers between upper & lower crimson plates
    const ventA = new THREE.Mesh(KIT_GEOS.apexVentSlot, darkTrimMat);
    ventA.position.set(camX * 0.076, 0.116, upperZ * 0.018);
    ventA.rotation.set(0, upperZ * 0.3, 0);

    root.add(underShell, cuff, crimsonCuffRing, upperPlate, lowerPlate, carbonSpine, ventA);

    if (side === 'left') {
      const microDot = new THREE.Mesh(KIT_GEOS.foundryAmberVent, microRedMat);
      microDot.name = 'LEFT_HAND_APEX_STATUS_PIP';
      microDot.position.set(camX * 0.056, 0.216, upperZ * 0.028);
      microDot.rotation.set(0, upperZ * 0.52, 0);
      microDot.scale.set(0.6, 0.5, 0.6);
      root.add(microDot);
    }

    return { operatorId, root };
  }

  if (operatorId === 'char_cyber_ronin_99') {
    root.name = `${sideLabel}_CYBER_RONIN_GAUNTLET`;

    const synthVioletMat = new THREE.MeshPhysicalMaterial({
      color: 0x4d2d94,
      roughness: 0.24,
      metalness: 0.72,
      clearcoat: 0.72,
      clearcoatRoughness: 0.1,
      iridescence: 0.58,
      iridescenceIOR: 1.48,
      iridescenceThicknessRange: [160, 440],
      envMapIntensity: 1.06,
    });
    const deepIndigoMat = new THREE.MeshPhysicalMaterial({
      color: 0x160f28,
      roughness: 0.44,
      metalness: 0.38,
      clearcoat: 0.38,
      clearcoatRoughness: 0.24,
      sheen: 0.22,
      sheenRoughness: 0.56,
      envMapIntensity: 0.8,
    });
    const magentaMat = new THREE.MeshPhysicalMaterial({
      color: 0xc936a4,
      emissive: 0xec4899,
      emissiveIntensity: 0.78,
      roughness: 0.24,
      metalness: 0.56,
      clearcoat: 0.5,
      clearcoatRoughness: 0.14,
    });
    const turquoiseGlowMat = new THREE.MeshStandardMaterial({
      color: 0x2de8e0,
      emissive: 0x2de8e0,
      emissiveIntensity: 2.1,
      roughness: 0.16,
      metalness: 0.25,
    });

    const underShell = new THREE.Mesh(KIT_GEOS.outerCarapaceShell, deepIndigoMat);
    underShell.name = `${sideLabel}_CYBER_SHELL`;
    underShell.position.set(0, 0.002, 0.008);
    underShell.scale.set(0.99, 1.0, 1.03);

    // Faceted angular synth-violet main cyber-gauntlet facing the camera!
    const mainFacet = new THREE.Mesh(KIT_GEOS.cyberFacetMain, synthVioletMat);
    mainFacet.name = `${sideLabel}_CYBER_FACET_MAIN`;
    mainFacet.position.set(camX * 0.072, 0.122, upperZ * 0.006);
    mainFacet.rotation.set(0, upperZ * 0.14, 0.04);

    const sideFacet = new THREE.Mesh(KIT_GEOS.cyberFacetUpper, synthVioletMat);
    sideFacet.name = `${sideLabel}_CYBER_FACET_SIDE`;
    sideFacet.position.set(camX * 0.052, 0.122, upperZ * 0.048);
    sideFacet.rotation.set(0, upperZ * 0.78, 0.03);

    // High-contrast glowing turquoise cyber channels framing the violet facet ridges!
    const glowRailA = new THREE.Mesh(KIT_GEOS.cyberGlowRail, turquoiseGlowMat);
    glowRailA.name = `${sideLabel}_CYBER_TURQUOISE_RAIL_A`;
    glowRailA.position.set(camX * 0.068, 0.124, upperZ * 0.034);
    glowRailA.rotation.set(0, upperZ * 0.48, 0.04);

    const glowRailB = new THREE.Mesh(KIT_GEOS.cyberGlowRail, turquoiseGlowMat);
    glowRailB.name = `${sideLabel}_CYBER_TURQUOISE_RAIL_B`;
    glowRailB.position.set(camX * 0.070, 0.122, upperZ * -0.022);
    glowRailB.rotation.set(0, upperZ * -0.32, 0.04);

    // Recessed magenta cyber inlay core right in the center of the camera-facing gauntlet
    const magentaCore = new THREE.Mesh(KIT_GEOS.cyberMagentaCore, magentaMat);
    magentaCore.name = `${sideLabel}_CYBER_MAGENTA_CORE`;
    magentaCore.position.set(camX * 0.080, 0.132, upperZ * 0.006);
    magentaCore.rotation.set(0, upperZ * 0.14, 0.04);

    const cuff = new THREE.Mesh(KIT_GEOS.wristCuffSleeve, deepIndigoMat);
    cuff.position.set(0, 0.218, 0.004);

    const glowRing = new THREE.Mesh(KIT_GEOS.wristCuffRing, turquoiseGlowMat);
    glowRing.name = `${sideLabel}_CYBER_CUFF_TURQUOISE_RING`;
    glowRing.position.set(0, 0.234, 0.004);
    glowRing.rotation.x = Math.PI / 2;

    root.add(
      underShell,
      mainFacet,
      sideFacet,
      glowRailA,
      glowRailB,
      magentaCore,
      cuff,
      glowRing
    );

    return { operatorId, root };
  }

  // 7. char_emerald_phantom — Bio-Viper Operative
  root.name = `${sideLabel}_BIO_VIPER_GAUNTLET`;

  const emeraldCarapaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: getBioViperTex(),
    roughness: 0.28,
    metalness: 0.38,
    clearcoat: 0.76,
    clearcoatRoughness: 0.12,
    iridescence: 0.68,
    iridescenceIOR: 1.54,
    iridescenceThicknessRange: [180, 480],
    envMapIntensity: 0.94,
  });
  const darkEmeraldMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c2818,
    roughness: 0.48,
    metalness: 0.26,
    clearcoat: 0.32,
    clearcoatRoughness: 0.26,
    iridescence: 0.34,
    iridescenceIOR: 1.46,
    envMapIntensity: 0.78,
  });
  const acidLimeMat = new THREE.MeshStandardMaterial({
    color: 0x65f048,
    emissive: 0x65f048,
    emissiveIntensity: 2.0,
    roughness: 0.18,
    metalness: 0.18,
  });

  const bioShell = new THREE.Mesh(KIT_GEOS.outerCarapaceShell, emeraldCarapaceMat);
  bioShell.name = `${sideLabel}_BIO_VIPER_SHELL`;
  bioShell.position.set(0, 0.002, 0.008);
  bioShell.scale.set(1.0, 1.0, 1.04);

  const bioCuff = new THREE.Mesh(KIT_GEOS.wristCuffSleeve, darkEmeraldMat);
  bioCuff.name = `${sideLabel}_BIO_VIPER_WRIST_SEAL`;
  bioCuff.position.set(0, 0.218, 0.004);

  const bioRing = new THREE.Mesh(KIT_GEOS.wristCuffRing, acidLimeMat);
  bioRing.name = `${sideLabel}_BIO_VIPER_LIME_SEAL`;
  bioRing.position.set(0, 0.234, 0.004);
  bioRing.rotation.x = Math.PI / 2;

  // 3 sculpted organic segmented emerald carapace ribs directly facing the camera!
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(KIT_GEOS.bioRibPlate, emeraldCarapaceMat);
    rib.name = `${sideLabel}_BIO_CARAPACE_RIB_${i}`;
    rib.position.set(camX * (0.074 - i * 0.003), 0.068 + i * 0.052, upperZ * 0.006);
    rib.rotation.set(0, upperZ * 0.14, 0.05);
    root.add(rib);
  }

  const upperRidge = new THREE.Mesh(KIT_GEOS.bioUpperRidge, emeraldCarapaceMat);
  upperRidge.name = `${sideLabel}_BIO_UPPER_RIDGE`;
  upperRidge.position.set(camX * 0.054, 0.124, upperZ * 0.046);
  upperRidge.rotation.set(0, upperZ * 0.72, 0.03);

  // Twin recessed glowing acid-lime capillary veins running visibly along the camera-facing carapace!
  const veinA = new THREE.Mesh(KIT_GEOS.bioCapillaryVein, acidLimeMat);
  veinA.name = `${sideLabel}_BIO_CAPILLARY_VEIN_A`;
  veinA.position.set(camX * 0.068, 0.128, upperZ * 0.032);
  veinA.rotation.set(0, upperZ * 0.48, 0.04);

  const veinB = new THREE.Mesh(KIT_GEOS.bioCapillaryVein, acidLimeMat);
  veinB.name = `${sideLabel}_BIO_CAPILLARY_VEIN_B`;
  veinB.position.set(camX * 0.070, 0.124, upperZ * -0.022);
  veinB.rotation.set(0, upperZ * -0.32, 0.04);

  root.add(bioShell, bioCuff, bioRing, upperRidge, veinA, veinB);

  return { operatorId, root };
}
