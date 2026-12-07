import * as THREE from 'three';
import type { RemasteredOperatorChassis } from './fiveOperatorsSkinnedAssets';

export type OperatorFaceChassis = 'vanguard' | 'kuro_oni' | RemasteredOperatorChassis;

/**
 * OPERATION ZERO — COMPLETE 3D HUMAN FACE & FACIAL ANIMATION RIG (ALL 7 OPERATORS)
 *
 * Constructs seven genuinely distinct, anatomically sculpted 3D human heads
 * underneath the helmets of ALL SEVEN playable operators:
 *   1. `vanguard`: Commander Marcus Vance — veteran frontline assault commander (strong square jaw, weathered olive-tan skin, brow scar, slate-blue eyes, crisp commander fade)
 *   2. `kuro_oni`: Kenji Sato — elite cyber-shogun veteran (sculpted angular cheekbones, warm East-Asian complexion, dark-amber eyes, swept shogun hair, cheek scar)
 *   3. `foundry_hazard`: Weathered heavy industrial specialist (square jaw, stubble, cheek scar, amber-hazel eyes)
 *   4. `cobalt_spectre`: Sleek sharp-featured recon specialist (high cheekbones, steel-blue eyes, cool fair-medium tone)
 *   5. `crimson_apex`: Athletic aggressive striker (angular jaw, rich warm bronze-brown skin, dark brown eyes)
 *   6. `cyber_ronin`: Neo-Tokyo cyber-samurai operative (East Asian facial structure, almond eyes, subtle temple seam)
 *   7. `bio_viper`: Lean bio-hazmat stealth human operative (gaunt cheekbones, pale-olive skin, green-hazel eyes)
 *
 * Coordinate convention:
 *   Mounted directly under `rig.headGroup` (world rest `[0.0003, 1.5506, 0.0430]`).
 *   Character front faces `-Z`. Helmet interior cavity spans approximately:
 *     X: [-0.098 .. +0.098], Y: [-0.02 .. +0.235], Z: [-0.155 .. +0.115] in headGroup local space.
 *   All 7 sculpted human heads are strictly sized inside these cavity bounds
 *   (max |X| <= 0.078, max Y <= 0.214, min Z >= -0.109) so nose, brows, ears, and hair
 *   NEVER penetrate the helmet shell or visor when HELMET ON / VISOR ON.
 *
 * Note on asset pipeline honesty:
 *   Generated parametrically via Three.js BufferGeometry & procedural 1024x1024 PBR
 *   skin/eye canvas textures (no offline Blender DCC binary available in this environment).
 */

export interface OperatorFaceProfile {
  chassis: OperatorFaceChassis;
  identityTag: string;
  // Cranial & facial sculptural proportions (meters, relative to headGroup local center)
  headWidth: number; // half-width rx (~0.068..0.072)
  headDepthFront: number; // anterior depth (~0.075..0.080)
  headDepthBack: number; // posterior cranium (~0.082..0.087)
  jawWidth: number; // 0.72..0.90 of headWidth
  chinProminence: number; // +forward projection
  chinHeight: number; // vertical chin length tweak
  browProminence: number; // supraorbital ridge protrusion
  cheekboneProminence: number; // zygomatic arch fullness
  cheekHollow: number; // buccal contour depth
  noseLength: number; // vertical length
  noseProjection: number; // anterior tip protrusion
  noseWidth: number; // alae width
  noseBridgeHeight: number; // dorsal bridge height
  lipFullness: number; // vermilion prominence
  mouthWidth: number; // oral commissure half-width
  eyeSpacing: number; // half interpupillary distance (~0.0265..0.0295)
  eyeDepthZ: number; // orbital socket Z depth
  eyeTiltZ: number; // subtle outer-canthus tilt (rad)
  // Material & pigmentation
  skinBaseRgb: [number, number, number];
  skinWarmRgb: [number, number, number]; // cheeks / nose / ears undertone
  skinShadowRgb: [number, number, number]; // orbital / under-jaw / nostril AO
  lipRgb: [number, number, number];
  irisOuterHex: string;
  irisInnerHex: string;
  hairHex: string;
  browHex: string;
  stubbleStrength: number; // 0..1
  hasCheekScar?: boolean;
  hasTempleCyberSeam?: boolean;
  hasTempleBioPatch?: boolean;
  hairStyle:
    | 'commander_fade'
    | 'swept_shogun'
    | 'buzz_fade'
    | 'swept_crop'
    | 'high_fade'
    | 'side_part_crop'
    | 'receding_tactical';
}

export const OPERATOR_FACE_PROFILES: Record<OperatorFaceChassis, OperatorFaceProfile> = {
  vanguard: {
    chassis: 'vanguard',
    identityTag: 'MARCUS_VANGUARD_HUMAN_HEAD',
    headWidth: 0.0705,
    headDepthFront: 0.0775,
    headDepthBack: 0.0845,
    jawWidth: 0.86,
    chinProminence: 0.0086,
    chinHeight: 0.0022,
    browProminence: 0.0092,
    cheekboneProminence: 0.0076,
    cheekHollow: 0.0042,
    noseLength: 1.02,
    noseProjection: 0.0185,
    noseWidth: 0.0132,
    noseBridgeHeight: 0.0084,
    lipFullness: 0.0052,
    mouthWidth: 0.0218,
    eyeSpacing: 0.0278,
    eyeDepthZ: -0.0715,
    eyeTiltZ: 0.008,
    skinBaseRgb: [194, 152, 122],
    skinWarmRgb: [204, 146, 114],
    skinShadowRgb: [128, 92, 72],
    lipRgb: [152, 98, 86],
    irisOuterHex: '#243c54',
    irisInnerHex: '#6ea2cc',
    hairHex: '#251e18',
    browHex: '#221c16',
    stubbleStrength: 0.42,
    hasCheekScar: true,
    hairStyle: 'commander_fade',
  },
  kuro_oni: {
    chassis: 'kuro_oni',
    identityTag: 'KENJI_KURO_ONI_HUMAN_HEAD',
    headWidth: 0.0685,
    headDepthFront: 0.0755,
    headDepthBack: 0.0835,
    jawWidth: 0.78,
    chinProminence: 0.0076,
    chinHeight: 0.0018,
    browProminence: 0.0078,
    cheekboneProminence: 0.0092,
    cheekHollow: 0.0050,
    noseLength: 0.98,
    noseProjection: 0.0168,
    noseWidth: 0.0124,
    noseBridgeHeight: 0.0074,
    lipFullness: 0.0050,
    mouthWidth: 0.0204,
    eyeSpacing: 0.0282,
    eyeDepthZ: -0.0706,
    eyeTiltZ: 0.052,
    skinBaseRgb: [202, 166, 134],
    skinWarmRgb: [210, 158, 126],
    skinShadowRgb: [134, 102, 78],
    lipRgb: [156, 102, 90],
    irisOuterHex: '#2b180e',
    irisInnerHex: '#945824',
    hairHex: '#111218',
    browHex: '#13141a',
    stubbleStrength: 0.14,
    hasCheekScar: true,
    hairStyle: 'swept_shogun',
  },
  foundry_hazard: {
    chassis: 'foundry_hazard',
    identityTag: 'VANCE_FOUNDRY_HUMAN_HEAD',
    headWidth: 0.0715,
    headDepthFront: 0.078,
    headDepthBack: 0.085,
    jawWidth: 0.88,
    chinProminence: 0.0085,
    chinHeight: 0.002,
    browProminence: 0.0088,
    cheekboneProminence: 0.0058,
    cheekHollow: 0.0032,
    noseLength: 1.04,
    noseProjection: 0.0185,
    noseWidth: 0.0145,
    noseBridgeHeight: 0.0082,
    lipFullness: 0.0058,
    mouthWidth: 0.022,
    eyeSpacing: 0.0285,
    eyeDepthZ: -0.0725,
    eyeTiltZ: -0.02,
    skinBaseRgb: [182, 134, 102], // Weathered olive-tan complexion
    skinWarmRgb: [194, 126, 94],
    skinShadowRgb: [122, 84, 62],
    lipRgb: [148, 92, 78],
    irisOuterHex: '#5c4620',
    irisInnerHex: '#b38332', // Warm amber-hazel eyes
    hairHex: '#2b2420',
    browHex: '#261f1b',
    stubbleStrength: 0.65,
    hasCheekScar: true,
    hairStyle: 'buzz_fade',
  },
  cobalt_spectre: {
    chassis: 'cobalt_spectre',
    identityTag: 'KOWALSKI_COBALT_HUMAN_HEAD',
    headWidth: 0.068,
    headDepthFront: 0.0765,
    headDepthBack: 0.0835,
    jawWidth: 0.78,
    chinProminence: 0.0075,
    chinHeight: 0.001,
    browProminence: 0.0068,
    cheekboneProminence: 0.0072,
    cheekHollow: 0.0046,
    noseLength: 1.02,
    noseProjection: 0.019,
    noseWidth: 0.0124,
    noseBridgeHeight: 0.0088,
    lipFullness: 0.0052,
    mouthWidth: 0.0205,
    eyeSpacing: 0.0278,
    eyeDepthZ: -0.0718,
    eyeTiltZ: 0.015,
    skinBaseRgb: [204, 162, 136], // Cool fair-medium complexion
    skinWarmRgb: [212, 152, 128],
    skinShadowRgb: [144, 108, 88],
    lipRgb: [164, 108, 98],
    irisOuterHex: '#284a6e',
    irisInnerHex: '#5ca0d3', // Sharp steel-blue eyes
    hairHex: '#25262e',
    browHex: '#2c2c34',
    stubbleStrength: 0.12,
    hairStyle: 'swept_crop',
  },
  crimson_apex: {
    chassis: 'crimson_apex',
    identityTag: 'COLE_APEX_HUMAN_HEAD',
    headWidth: 0.0705,
    headDepthFront: 0.0785,
    headDepthBack: 0.085,
    jawWidth: 0.84,
    chinProminence: 0.008,
    chinHeight: 0.0015,
    browProminence: 0.0082,
    cheekboneProminence: 0.0074,
    cheekHollow: 0.0038,
    noseLength: 0.96,
    noseProjection: 0.0168,
    noseWidth: 0.0162,
    noseBridgeHeight: 0.0068,
    lipFullness: 0.0076,
    mouthWidth: 0.023,
    eyeSpacing: 0.029,
    eyeDepthZ: -0.073,
    eyeTiltZ: 0.0,
    skinBaseRgb: [122, 79, 54], // Rich warm deep-bronze / medium-dark brown skin
    skinWarmRgb: [138, 84, 56],
    skinShadowRgb: [76, 46, 30],
    lipRgb: [104, 62, 48],
    irisOuterHex: '#2a1a10',
    irisInnerHex: '#5e3c22', // Intense dark brown eyes
    hairHex: '#141212',
    browHex: '#151212',
    stubbleStrength: 0.32,
    hairStyle: 'high_fade',
  },
  cyber_ronin: {
    chassis: 'cyber_ronin',
    identityTag: 'TAKAHASHI_RONIN_HUMAN_HEAD',
    headWidth: 0.0695,
    headDepthFront: 0.0755,
    headDepthBack: 0.084,
    jawWidth: 0.76,
    chinProminence: 0.0062,
    chinHeight: -0.001,
    browProminence: 0.0054,
    cheekboneProminence: 0.0082,
    cheekHollow: 0.0034,
    noseLength: 0.98,
    noseProjection: 0.0162,
    noseWidth: 0.0136,
    noseBridgeHeight: 0.0064,
    lipFullness: 0.0058,
    mouthWidth: 0.020,
    eyeSpacing: 0.0282,
    eyeDepthZ: -0.0715,
    eyeTiltZ: 0.075, // Subtle East Asian almond upward outer canthus
    skinBaseRgb: [206, 168, 138], // Light warm East Asian skin tone
    skinWarmRgb: [212, 158, 128],
    skinShadowRgb: [148, 114, 88],
    lipRgb: [164, 110, 96],
    irisOuterHex: '#1b1512',
    irisInnerHex: '#3e2c20', // Deep dark-espresso eyes
    hairHex: '#161620',
    browHex: '#181820',
    stubbleStrength: 0.05,
    hasTempleCyberSeam: true,
    hairStyle: 'side_part_crop',
  },
  bio_viper: {
    chassis: 'bio_viper',
    identityTag: 'KANE_VIPER_HUMAN_HEAD',
    headWidth: 0.0668,
    headDepthFront: 0.076,
    headDepthBack: 0.083,
    jawWidth: 0.73,
    chinProminence: 0.0078,
    chinHeight: 0.0025,
    browProminence: 0.0076,
    cheekboneProminence: 0.008,
    cheekHollow: 0.0062, // Lean gaunt recon cheeks
    noseLength: 1.05,
    noseProjection: 0.0182,
    noseWidth: 0.012,
    noseBridgeHeight: 0.0084,
    lipFullness: 0.0046,
    mouthWidth: 0.0198,
    eyeSpacing: 0.0272,
    eyeDepthZ: -0.0712,
    eyeTiltZ: 0.01,
    skinBaseRgb: [184, 158, 134], // Muted pale-olive human complexion (NOT alien green!)
    skinWarmRgb: [188, 148, 122],
    skinShadowRgb: [124, 102, 84],
    lipRgb: [144, 102, 92],
    irisOuterHex: '#2a4a2e',
    irisInnerHex: '#6a9e52', // Piercing human green-hazel eyes
    hairHex: '#20221f',
    browHex: '#222420',
    stubbleStrength: 0.22,
    hasTempleBioPatch: true,
    hairStyle: 'receding_tactical',
  },
};

export interface OperatorFaceAnimState {
  blinkTimer: number;
  nextBlinkInterval: number;
  blinkDuration: number;
  doubleBlinkQueued: boolean;
  saccadeTimer: number;
  gazeYaw: number;
  gazePitch: number;
  targetGazeYaw: number;
  targetGazePitch: number;
  squintWeight: number;
  browTension: number;
  jawTension: number;
  lastUpdateFrame: number;
  skippedWhileHiddenCount: number;
}

export interface OperatorHumanHeadRig {
  chassis: OperatorFaceChassis;
  identityTag: string;
  root: THREE.Group;
  headMesh: THREE.Mesh;
  leftEar: THREE.Mesh;
  rightEar: THREE.Mesh;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  leftUpperLid: THREE.Mesh;
  rightUpperLid: THREE.Mesh;
  leftLowerLid: THREE.Mesh;
  rightLowerLid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  hairMesh: THREE.Mesh;
  jawAccentGroup: THREE.Group;
  skinMat: THREE.MeshStandardMaterial;
  animState: OperatorFaceAnimState;
}

interface FaceTextureBundle {
  skinAlbedo: THREE.Texture;
  skinRoughness: THREE.Texture;
  skinNormal: THREE.Texture;
  eyeAlbedo: THREE.Texture;
  hairAlbedo: THREE.Texture;
}

const HEAD_CENTER_Y = 0.104;
const HEAD_CENTER_Z = -0.014;
const EYE_Y = 0.0975;
const EYEBALL_RADIUS = 0.0114;

const cachedHeadGeos = new Map<OperatorFaceChassis, THREE.BufferGeometry>();
const cachedHairGeos = new Map<OperatorFaceChassis, THREE.BufferGeometry>();
const cachedFaceTextures = new Map<OperatorFaceChassis, FaceTextureBundle>();
let cachedEarGeoLeft: THREE.BufferGeometry | null = null;
let cachedEarGeoRight: THREE.BufferGeometry | null = null;
let cachedEyeballGeo: THREE.BufferGeometry | null = null;
let cachedUpperLidGeo: THREE.BufferGeometry | null = null;
let cachedLowerLidGeo: THREE.BufferGeometry | null = null;
let cachedBrowGeoLeft: THREE.BufferGeometry | null = null;
let cachedBrowGeoRight: THREE.BufferGeometry | null = null;

function gauss2(dx: number, dy: number, sx: number, sy: number): number {
  const nx = dx / sx;
  const ny = dy / sy;
  return Math.exp(-(nx * nx + ny * ny));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Builds a continuous, anatomically sculpted 3D human head + face + neck BufferGeometry
 * (~4,100 vertices, 72 radial × 56 vertical segments) with real recessed eye sockets,
 * nasal bridge/tip/nostril wings, zygomatic cheekbones, upper/lower sculpted lips,
 * chin, defined mandibular jawline, and seamless neck extending down into the torso collar.
 */
export function buildSculptedHumanHeadGeometry(
  profile: OperatorFaceProfile
): THREE.BufferGeometry {
  const existing = cachedHeadGeos.get(profile.chassis);
  if (existing) return existing;

  const segsU = 72;
  const segsV = 56;
  const ringStride = segsU + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const yTop = HEAD_CENTER_Y + 0.102; // +0.206 (crown of skull)
  const yChin = 0.008 - profile.chinHeight; // chin apex
  const yNeckBase = -0.096; // deep inside torso gorget collar (zero neck gap!)

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV; // 0 = crown, ~0.72 = chin, 1.0 = lower neck base

    // Non-uniform vertical sampling: pack higher resolution into the facial region (brow -> chin)
    let y: number;
    if (v <= 0.14) {
      // Crown dome
      const tc = v / 0.14;
      y = THREE.MathUtils.lerp(yTop, HEAD_CENTER_Y + 0.056, Math.pow(tc, 1.35));
    } else if (v <= 0.78) {
      // Dense facial sculpting zone: forehead -> brow -> eyes -> nose -> mouth -> chin
      const tf = (v - 0.14) / 0.64;
      y = THREE.MathUtils.lerp(HEAD_CENTER_Y + 0.056, yChin, tf);
    } else {
      // Continuous anatomical neck descending smoothly into the armor collar
      const tn = (v - 0.78) / 0.22;
      y = THREE.MathUtils.lerp(yChin, yNeckBase, tn);
    }

    // Normalized vertical cranial coordinate (-1 at chin, +1 at crown)
    const yc = (y - HEAD_CENTER_Y) / 0.102;

    // Base ellipsoidal cranium cross-section vs continuous neck cylinder transition
    const isNeckZone = y < yChin + 0.024;
    const neckBlend = isNeckZone ? smoothstep(yChin + 0.024, yChin - 0.016, y) : 0;

    // Cranial dome envelope
    const domeCos = Math.sqrt(Math.max(0.0004, 1 - Math.min(0.996, yc * yc * 0.96)));
    let baseRx = profile.headWidth * domeCos;
    let baseRzFront = profile.headDepthFront * domeCos;
    let baseRzBack = profile.headDepthBack * domeCos;

    // Jawline taper below cheekbones (y < 0.075)
    if (y < 0.075 && y >= yChin - 0.012) {
      const jawT = smoothstep(0.075, yChin, y);
      const jawScale = THREE.MathUtils.lerp(1.0, profile.jawWidth * 0.62, Math.pow(jawT, 1.35));
      baseRx = Math.max(baseRx, profile.headWidth * jawScale);
      baseRzFront = Math.max(
        baseRzFront,
        profile.headDepthFront * THREE.MathUtils.lerp(0.95, 0.78, jawT)
      );
      baseRzBack = Math.max(
        baseRzBack,
        profile.headDepthBack * THREE.MathUtils.lerp(0.92, 0.56, jawT)
      );
    }

    // Neck cylinder dimensions (slightly flares toward trapezius at base for seamless collar lock)
    const neckDepthT = smoothstep(yChin, yNeckBase, y);
    const neckRx = THREE.MathUtils.lerp(0.044, 0.054, neckDepthT);
    const neckRz = THREE.MathUtils.lerp(0.046, 0.056, neckDepthT);

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU; // 0.5 = front (-Z), 0 & 1 = back (+Z)
      // Angle phi: 0 = front (-Z), +PI/2 = right (+X), -PI/2 = left (-X), +/-PI = back (+Z)
      const phi = (u - 0.5) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi); // +1 front, -1 back

      const frontMask = Math.max(0, cosP);
      const backMask = Math.max(0, -cosP);

      // Blend cranial & jaw cross-section with continuous neck
      const craniumRx = baseRx;
      const craniumRz = cosP >= 0 ? baseRzFront : baseRzBack;

      let rx = THREE.MathUtils.lerp(craniumRx, neckRx, neckBlend);
      let rz = THREE.MathUtils.lerp(craniumRz, neckRz, neckBlend);

      // Posterior skull occiput fullness + sub-occipital nape curve
      if (backMask > 0.1 && !isNeckZone) {
        const occiput = gauss2(y - (HEAD_CENTER_Y + 0.01), backMask - 1.0, 0.052, 0.75);
        rz += occiput * 0.009 * (1 - neckBlend);
      }

      // Base surface point before facial anatomical sculpting
      let x = sinP * rx;
      let z = HEAD_CENTER_Z - cosP * rz;

      // Shift neck slightly posterior so the throat sits naturally under the chin (anatomical submental angle)
      if (neckBlend > 0.01) {
        z += neckBlend * 0.014;
        // Subtle sternocleidomastoid muscle ridges along front-sides of neck
        const scm =
          gauss2(Math.abs(sinP) - 0.52, y - (yChin - 0.042), 0.24, 0.042) * frontMask * neckBlend;
        x += Math.sign(sinP) * scm * 0.0032;
        z -= scm * 0.0024;
        // Subtle laryngeal prominence (Adam's apple) on anterior midline
        const larynx = gauss2(sinP, y - (yChin - 0.030), 0.16, 0.014) * frontMask * neckBlend;
        z -= larynx * 0.0035;
      }

      // =======================================================================
      // ANATOMICAL FACIAL SCULPTING (Front hemisphere: cosP > 0, above neck)
      // =======================================================================
      const faceWeight = smoothstep(0.05, 0.45, cosP) * (1 - neckBlend);
      if (faceWeight > 0.001) {
        const ax = Math.abs(x);
        let dz = 0; // negative = projects forward (-Z), positive = recesses inward (+Z)
        let dx = 0;

        // 1. Forehead subtle flattening & temporal hollows
        const templeHollow = gauss2(ax - 0.056, y - 0.132, 0.015, 0.022);
        dx -= Math.sign(x) * templeHollow * 0.0032;

        // 2. Supraorbital Brow Ridge & Glabella
        const browArchY = 0.116 - 0.004 * Math.pow((ax - 0.022) / 0.032, 2);
        const browRidge =
          gauss2(ax - 0.024, y - browArchY, 0.024, 0.0095) +
          gauss2(ax, y - 0.114, 0.012, 0.0085) * 0.65;
        dz -= browRidge * profile.browProminence;

        // 3. Recessed Orbital Eye Sockets (deep concave sockets so eyeballs sit INSIDE the skull!)
        const eyeX = profile.eyeSpacing;
        const eyeY = EYE_Y + (ax - eyeX) * Math.sin(profile.eyeTiltZ) * 0.45;
        const orbitalCavity = gauss2(ax - eyeX, y - eyeY, 0.0155, 0.0108);
        dz += orbitalCavity * 0.0148;

        // Subtle infraorbital rim / tear-trough ledge beneath eye socket
        const lowerRim = gauss2(ax - eyeX, y - (EYE_Y - 0.013), 0.018, 0.0055);
        dz -= lowerRim * 0.0022;

        // 4. Sculpted 3D Nose: Nasion -> Dorsal Bridge -> Tip -> Alae (Nostril Wings) -> Nostrils
        const noseTipY = 0.068 - (profile.noseLength - 1.0) * 0.014;
        const nasionY = 0.104;
        if (y >= noseTipY - 0.018 && y <= nasionY + 0.016) {
          // Dorsal ridge profile from nasion down to tip
          const tNose = THREE.MathUtils.clamp((nasionY - y) / (nasionY - noseTipY || 0.036), 0, 1);
          const ridgeHalfW = THREE.MathUtils.lerp(0.0062, profile.noseWidth * 0.68, Math.pow(tNose, 0.85));
          const bridgeEnv =
            Math.exp(-Math.pow(ax / ridgeHalfW, 2.2)) *
            smoothstep(nasionY + 0.012, nasionY - 0.002, y) *
            smoothstep(noseTipY - 0.010, noseTipY + 0.003, y);
          const bridgeProj = THREE.MathUtils.lerp(
            profile.noseBridgeHeight,
            profile.noseProjection,
            Math.pow(tNose, 1.15)
          );
          dz -= bridgeEnv * bridgeProj;

          // Rounded nasal tip lobule
          const tipBall = gauss2(ax, y - noseTipY, profile.noseWidth * 0.56, 0.0072);
          dz -= tipBall * (profile.noseProjection * 0.42);

          // Flared nasal alae (nostril wings)
          const ala = gauss2(ax - profile.noseWidth * 0.72, y - (noseTipY - 0.0025), 0.0058, 0.0054);
          dz -= ala * 0.0078;
          dx += Math.sign(x) * ala * 0.0022;

          // Recessed nostril openings directly underneath alae
          const nostrilPit = gauss2(
            ax - profile.noseWidth * 0.44,
            y - (noseTipY - 0.0068),
            0.0036,
            0.0026
          );
          dz += nostrilPit * 0.0075;
        }

        // 5. Philtrum groove beneath nose septum
        const philtrum = gauss2(ax, y - 0.053, 0.0038, 0.0065);
        dz += philtrum * 0.0024;

        // 6. Zygomatic Cheekbones & Athletic Buccal Cheek Hollow
        const cheekBone = gauss2(ax - 0.044, y - 0.078, 0.018, 0.015);
        dz -= cheekBone * profile.cheekboneProminence;
        dx += Math.sign(x) * cheekBone * (profile.cheekboneProminence * 0.65);

        const buccalHollow = gauss2(ax - 0.040, y - 0.048, 0.016, 0.015);
        dz += buccalHollow * profile.cheekHollow;
        dx -= Math.sign(x) * buccalHollow * (profile.cheekHollow * 0.55);

        // 7. Sculpted 3D Mouth: Upper Lip (Cupid's bow) + Recessed Mouth Seam + Fuller Lower Lip + Labiomental Crease
        const mouthY = 0.0415;
        const mouthHalfW = profile.mouthWidth;
        const lipSpan = Math.exp(-Math.pow(ax / mouthHalfW, 2.6));
        if (Math.abs(y - mouthY) < 0.026 && lipSpan > 0.01) {
          // Subtle Cupid's bow dip at center of upper lip
          const cupidsDip = 1.0 - 0.16 * Math.exp(-Math.pow(ax / 0.0045, 2));
          const upperLip =
            Math.exp(-Math.pow((y - (mouthY + 0.0048)) / 0.0038, 2)) * lipSpan * cupidsDip;
          const mouthSeam = Math.exp(-Math.pow((y - mouthY) / 0.0019, 2)) * lipSpan;
          const lowerLip =
            Math.exp(-Math.pow((y - (mouthY - 0.0052)) / 0.0042, 2)) *
            Math.exp(-Math.pow(ax / (mouthHalfW * 0.88), 2.4));
          const labiomental =
            Math.exp(-Math.pow((y - (mouthY - 0.0135)) / 0.0045, 2)) *
            Math.exp(-Math.pow(ax / (mouthHalfW * 0.9), 2));

          dz -= upperLip * (profile.lipFullness * 1.05);
          dz += mouthSeam * 0.0048;
          dz -= lowerLip * (profile.lipFullness * 1.15);
          dz += labiomental * 0.0042;
        }

        // 8. Sculpted Chin Eminence & Mandibular Jawline
        const chinPad = gauss2(ax, y - (yChin + 0.011), 0.016, 0.011);
        dz -= chinPad * profile.chinProminence;

        // Defined lateral jaw angle (gonial corner)
        const jawCorner = gauss2(ax - profile.headWidth * profile.jawWidth * 0.84, y - 0.036, 0.015, 0.015);
        dx += Math.sign(x) * jawCorner * 0.0048;

        x += dx * faceWeight;
        z += dz * faceWeight;
      }

      // Clamp strict helmet interior safety envelope (guaranteed zero helmet/visor penetration!)
      if (y > 0.015) {
        z = Math.max(-0.108, Math.min(0.088, z));
        x = THREE.MathUtils.clamp(x, -0.076, 0.076);
      }

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * ringStride + iu;
      const b = (iv + 1) * ringStride + iu;
      const c = (iv + 1) * ringStride + (iu + 1);
      const d = iv * ringStride + (iu + 1);
      // Outward-facing CCW winding
      indices.push(a, c, b, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.name = `${profile.identityTag}_GEO`;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  cachedHeadGeos.set(profile.chassis, geo);
  return geo;
}

/**
 * Builds a contoured anatomical outer ear (pinna) with curved helix rim, recessed concha,
 * and earlobe — never a flat disc or cylinder.
 */
function getSculptedEarGeometry(side: -1 | 1): THREE.BufferGeometry {
  if (side < 0 && cachedEarGeoLeft) return cachedEarGeoLeft;
  if (side > 0 && cachedEarGeoRight) return cachedEarGeoRight;

  const segsU = 14;
  const segsV = 16;
  const geo = new THREE.SphereGeometry(1, segsU, segsV);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    // Sculpted C-shaped pinna silhouette (taller vertically, thinner laterally, swept back)
    const earH = 0.027;
    const earD = 0.015;
    const earT = 0.0068;

    const y = uy * earH;
    // Slight ear lobe narrow at bottom, wider upper helix
    const lobeScale = uy < -0.25 ? THREE.MathUtils.lerp(0.86, 0.62, (-uy - 0.25) / 0.75) : 1.0;
    const z = uz * earD * lobeScale + uy * 0.003;

    // Outer face vs inner face
    let x = ux * earT;
    const isOuterFace = side * ux > 0;
    if (isOuterFace) {
      // Recessed concha hollow in center-front, raised helix rim along posterior/top edge
      const concha = gauss2(uz + 0.15, uy + 0.05, 0.48, 0.52);
      const helixRim = Math.exp(-Math.pow(Math.hypot(uz - 0.22, uy - 0.12) - 0.72, 2) / 0.06);
      x += side * (-concha * 0.0036 + helixRim * 0.0022);
    }

    // Sweep ear slightly rearward (+Z) to sit flush against temple
    const sweepZ = side * x * 0.45;
    pos.setXYZ(i, x, y, z + sweepZ);
  }

  geo.computeVertexNormals();
  if (side < 0) cachedEarGeoLeft = geo;
  else cachedEarGeoRight = geo;
  return geo;
}

/**
 * Builds a contoured 3D eyebrow ridge hugging the supraorbital arch.
 */
function getSculptedBrowGeometry(side: -1 | 1): THREE.BufferGeometry {
  if (side < 0 && cachedBrowGeoLeft) return cachedBrowGeoLeft;
  if (side > 0 && cachedBrowGeoRight) return cachedBrowGeoRight;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.010, 0.1145, -0.0908),
    new THREE.Vector3(side * 0.023, 0.1180, -0.0875),
    new THREE.Vector3(side * 0.036, 0.1165, -0.0802),
    new THREE.Vector3(side * 0.045, 0.1120, -0.0702),
  ]);

  const segs = 12;
  const radSegs = 6;
  const frames = curve.computeFrenetFrames(segs, false);
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Thicker at medial head, tapering smoothly to lateral tail
    const taper = Math.sin(Math.pow(t, 0.75) * Math.PI * 0.92 + 0.08);
    const rx = 0.0029 * (0.48 + 0.75 * taper);
    const rz = 0.0020 * (0.48 + 0.75 * taper);

    for (let r = 0; r < radSegs; r++) {
      const a = (r / radSegs) * Math.PI * 2;
      positions.push(
        pt.x + N.x * Math.cos(a) * rx + B.x * Math.sin(a) * rz,
        pt.y + N.y * Math.cos(a) * rx + B.y * Math.sin(a) * rz,
        pt.z + N.z * Math.cos(a) * rx + B.z * Math.sin(a) * rz
      );
    }
    if (i < segs) {
      const r0 = i * radSegs;
      const r1 = (i + 1) * radSegs;
      for (let r = 0; r < radSegs; r++) {
        const rn = (r + 1) % radSegs;
        indices.push(r0 + r, r1 + rn, r1 + r, r0 + r, r0 + rn, r1 + rn);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  if (side < 0) cachedBrowGeoLeft = geo;
  else cachedBrowGeoRight = geo;
  return geo;
}

/**
 * Builds an articulated upper or lower spherical-shell eyelid that wraps cleanly
 * around the 3D eyeball and rotates smoothly during natural blinking & combat squint.
 */
function getEyelidShellGeometry(isUpper: boolean): THREE.BufferGeometry {
  if (isUpper && cachedUpperLidGeo) return cachedUpperLidGeo;
  if (!isUpper && cachedLowerLidGeo) return cachedLowerLidGeo;

  const r = EYEBALL_RADIUS + 0.0012;
  // Build front-facing hemispherical hood centered around -Z axis
  const segsU = 18;
  const segsV = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Elevation angles (0 = horizontal gaze along -Z, +PI/2 = top of eyeball)
  // Upper eyelid rests naturally across the top ~15% of the iris (0.21 rad) for alert, natural tactical gaze
  const elevStart = isUpper ? 1.42 : -0.25;
  const elevEnd = isUpper ? 0.21 : -1.32;
  const yawHalf = 1.12;

  for (let iv = 0; iv <= segsV; iv++) {
    const tv = iv / segsV;
    const elev = THREE.MathUtils.lerp(elevStart, elevEnd, tv);
    const cosE = Math.cos(elev);
    const sinE = Math.sin(elev);
    // Slight thickening at the lash margin edge for realistic eyelid rim
    const lidEdgeBulge = isUpper
      ? tv > 0.80
        ? 0.0009
        : 0
      : tv < 0.20
        ? 0.0007
        : 0;

    for (let iu = 0; iu <= segsU; iu++) {
      const tu = iu / segsU;
      const yaw = (tu - 0.5) * 2 * yawHalf;
      const sinY = Math.sin(yaw);
      const cosY = Math.cos(yaw);
      const rad = r + lidEdgeBulge;
      positions.push(sinY * cosE * rad, sinE * rad, -cosY * cosE * rad);
      uvs.push(tu, tv);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      // Outward-facing CCW winding (normals point toward -Z, away from eyeball center!)
      indices.push(a, c, b, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  if (isUpper) cachedUpperLidGeo = geo;
  else cachedLowerLidGeo = geo;
  return geo;
}

/**
 * Builds a close-cropped, anatomically fitted tactical hair cap distinct per operator.
 * Properly reveals the entire forehead, supraorbital brow ridge, eyebrows, and ears
 * while curving naturally down over the occiput to the nape, staying strictly inside
 * the helmet cavity so hair never clips through helmets.
 */
function buildTacticalHairGeometry(profile: OperatorFaceProfile): THREE.BufferGeometry {
  const existing = cachedHairGeos.get(profile.chassis);
  if (existing) return existing;

  const segsU = 48;
  const segsV = 20;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rxBase = profile.headWidth + 0.0022;
  const rzFrontBase = profile.headDepthFront + 0.0018;
  const rzBackBase = profile.headDepthBack + 0.0026;

  for (let iv = 0; iv <= segsV; iv++) {
    const tv = iv / segsV; // 0 = crown apex, 1 = anatomical hairline edge

    for (let iu = 0; iu <= segsU; iu++) {
      const tu = iu / segsU;
      const phi = (tu - 0.5) * Math.PI * 2; // 0 = front (-Z), +/-PI/2 = sides, +/-PI = back (+Z)
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const frontMask = Math.max(0, cosP);
      const backMask = Math.max(0, -cosP);
      const sideMask = Math.abs(sinP);

      // Anatomically accurate hairline boundary angle `maxTheta(phi)`:
      // - Front forehead (cosP = +1): ~58 deg -> y ≈ 0.157 (cleanly ~4cm above eyebrows!)
      // - Temple recession / corner (|phi| ~ 55 deg): slightly higher M-recession
      // - Above ears (|phi| ~ 90 deg): ~84 deg -> y ≈ 0.115 (clears top of ears cleanly!)
      // - Back occiput / nape (cosP = -1): ~118 deg -> y ≈ 0.056 (covers back of skull to nape)
      let frontMaxTheta = 0.378 * Math.PI;
      let sideMaxTheta = 0.495 * Math.PI;
      let backMaxTheta = 0.68 * Math.PI;
      let crownLift = 0.0034;

      if (profile.hairStyle === 'commander_fade') {
        // Vanguard Commander: crisp military crew fade with contoured temples & subtle crown texture
        const templeRecess = Math.exp(-Math.pow((sideMask - 0.56) / 0.20, 2)) * frontMask;
        frontMaxTheta = 0.382 * Math.PI - templeRecess * 0.045;
        sideMaxTheta = 0.455 * Math.PI;
        backMaxTheta = 0.62 * Math.PI;
        crownLift = 0.0044;
      } else if (profile.hairStyle === 'swept_shogun') {
        // Kuro-Oni Shogun: sleek swept-back dark samurai crown with defined side-temple contour
        const templeRecess = Math.exp(-Math.pow((sideMask - 0.58) / 0.22, 2)) * frontMask;
        frontMaxTheta = 0.392 * Math.PI - templeRecess * 0.042;
        sideMaxTheta = 0.485 * Math.PI;
        backMaxTheta = 0.72 * Math.PI;
        crownLift = 0.0056 + backMask * 0.0020;
      } else if (profile.hairStyle === 'swept_crop') {
        // Cobalt Spectre: crisp swept-top short recon cut
        frontMaxTheta = 0.388 * Math.PI - Math.max(0, sinP) * 0.028 * frontMask;
        crownLift = 0.0052 + Math.max(0, sinP) * 0.0018;
      } else if (profile.hairStyle === 'side_part_crop') {
        // Cyber-Ronin: sharp asymmetric neo-tactical side-part crop
        const asym = Math.sin(phi - 0.55) * 0.044 * frontMask;
        frontMaxTheta = 0.395 * Math.PI + asym;
        crownLift = 0.0050 + Math.max(0, Math.sin(phi + 0.4)) * 0.0018;
      } else if (profile.hairStyle === 'high_fade') {
        // Apex Striker: tight athletic high-and-tight military fade
        frontMaxTheta = 0.368 * Math.PI;
        sideMaxTheta = 0.435 * Math.PI;
        backMaxTheta = 0.59 * Math.PI;
        crownLift = 0.0048;
      } else if (profile.hairStyle === 'receding_tactical') {
        // Bio-Viper: lean tactical close-crop with defined temple recession
        const templeRecess = Math.exp(-Math.pow((sideMask - 0.55) / 0.22, 2)) * frontMask;
        frontMaxTheta = 0.368 * Math.PI - templeRecess * 0.075;
        sideMaxTheta = 0.47 * Math.PI;
        crownLift = 0.0032;
      } else {
        // Foundry Hazard: rugged military buzz cut
        frontMaxTheta = 0.372 * Math.PI;
        sideMaxTheta = 0.48 * Math.PI;
        crownLift = 0.0032;
      }

      // Smoothly interpolate maxTheta from front -> side -> back
      const maxTheta =
        cosP >= 0
          ? THREE.MathUtils.lerp(sideMaxTheta, frontMaxTheta, Math.pow(frontMask, 0.85))
          : THREE.MathUtils.lerp(sideMaxTheta, backMaxTheta, Math.pow(backMask, 0.85));

      // Natural short sideburn taper just in front of the ear (|phi| ~ 72 deg)
      const sideburn = Math.exp(-Math.pow((Math.abs(phi) - 1.22) / 0.13, 2)) * 0.075;
      const theta = tv * (maxTheta + sideburn);
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Taper thickness smoothly to 0 right at the hairline edge (tv -> 1) so hair blends cleanly into skin
      const edgeTaper = smoothstep(1.0, 0.74, tv);
      const strandWave =
        (Math.sin(phi * 26 + tv * 5) * 0.0008 + Math.cos(phi * 13 - tv * 9) * 0.00045) *
        sinT *
        edgeTaper;
      const thickness = (0.0009 + crownLift * Math.max(0, cosT)) * edgeTaper + strandWave;

      const rx = rxBase + thickness;
      const rz = (cosP >= 0 ? rzFrontBase : rzBackBase) + thickness;

      let x = sinP * sinT * rx;
      let y = HEAD_CENTER_Y + cosT * (0.1005 + crownLift * 0.55 * edgeTaper);
      let z = HEAD_CENTER_Z - cosP * sinT * rz;

      // Strict helmet interior safety cap
      x = THREE.MathUtils.clamp(x, -0.076, 0.076);
      y = Math.min(0.212, y);
      z = Math.max(-0.094, Math.min(0.089, z));

      positions.push(x, y, z);
      uvs.push(tu, tv);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      indices.push(a, c, b, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.name = `${profile.identityTag}_HAIR_GEO`;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  cachedHairGeos.set(profile.chassis, geo);
  return geo;
}

/**
 * Generates procedural 1024×1024 PBR Skin textures (Albedo with subsurface warmth,
 * orbital/nostril AO, lip pigment, stubble/scars/implants; Matte Skin Roughness map;
 * Micro-pore Skin Normal map) plus a 256×256 fibrous Iris/Sclera Eye texture.
 */
function getOperatorFaceTextures(profile: OperatorFaceProfile): FaceTextureBundle {
  const existing = cachedFaceTextures.get(profile.chassis);
  if (existing) return existing;

  // Fallback textures for Node.js unit test environments without HTMLCanvasElement
  if (typeof document === 'undefined') {
    const mk1x1 = (r: number, g: number, b: number, cs: THREE.ColorSpace) => {
      const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat);
      t.colorSpace = cs;
      t.needsUpdate = true;
      return t;
    };
    const bundle: FaceTextureBundle = {
      skinAlbedo: mk1x1(
        profile.skinBaseRgb[0],
        profile.skinBaseRgb[1],
        profile.skinBaseRgb[2],
        THREE.SRGBColorSpace
      ),
      skinRoughness: mk1x1(164, 164, 164, THREE.NoColorSpace),
      skinNormal: mk1x1(128, 128, 255, THREE.NoColorSpace),
      eyeAlbedo: mk1x1(225, 222, 215, THREE.SRGBColorSpace),
      hairAlbedo: mk1x1(38, 34, 30, THREE.SRGBColorSpace),
    };
    cachedFaceTextures.set(profile.chassis, bundle);
    return bundle;
  }

  // 1. 512x512 Skin Albedo, Roughness & Micro-Pore Normal Canvas (fast crisp load on mobile & desktop)
  // NOTE: CanvasTexture.flipY is explicitly set to FALSE below so py=0 (v=0) maps to CROWN
  // and py=size-1 (v=1) maps to NECK BASE, matching buildSculptedHumanHeadGeometry UVs 1:1!
  const size = 512;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const nImg = nCtx.createImageData(size, size);
  const aData = aImg.data;
  const rData = rImg.data;
  const nData = nImg.data;

  // Calibrate base skin luminance (~0.68x) for ACESFilmic studio lighting so skin reads rich, warm & sculptural (never chalky)
  const lumCal = 0.68;
  const br = profile.skinBaseRgb[0] * lumCal;
  const bg = profile.skinBaseRgb[1] * lumCal;
  const bb = profile.skinBaseRgb[2] * lumCal;
  const wr = profile.skinWarmRgb[0] * (lumCal * 1.03);
  const wg = profile.skinWarmRgb[1] * (lumCal * 0.99);
  const wb = profile.skinWarmRgb[2] * (lumCal * 0.96);
  const sr = profile.skinShadowRgb[0] * 0.62;
  const sg = profile.skinShadowRgb[1] * 0.60;
  const sb = profile.skinShadowRgb[2] * 0.60;
  const lr = profile.lipRgb[0] * 0.68;
  const lg = profile.lipRgb[1] * 0.64;
  const lb = profile.lipRgb[2] * 0.64;

  // Exact v-coordinates matching buildSculptedHumanHeadGeometry (y = 0.160 at v=0.14 -> y = 0.008 at v=0.78):
  // Eyebrows (y=0.116): v=0.325 | Eyes (y=0.0975): v=0.403 | Nose tip (y=0.068): v=0.527
  // Nostrils (y=0.061): v=0.556 | Lips (y=0.0415): v=0.639 | Chin (y=0.008): v=0.780
  for (let py = 0; py < size; py++) {
    const v = py / (size - 1);
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1); // 0.5 = front center (-Z)
      const du = u - 0.5;
      const adu = Math.abs(du);
      const idx = (py * size + px) * 4;

      // Deterministic organic skin pore & melanin micro-variation
      const h1 = Math.sin(px * 0.43 + py * 0.71) * Math.cos(px * 0.29 - py * 0.53);
      const h2 = Math.sin(px * 1.13 - py * 0.97) * 0.5;
      const poreNoise = h1 * 0.65 + h2 * 0.35;

      let r = br + poreNoise * 4.5;
      let g = bg + poreNoise * 3.8;
      let b = bb + poreNoise * 3.2;
      // Natural matte human skin roughness (0.64..0.78 -> 163..199; never glossy plastic!)
      let rough = 180 + poreNoise * 9;

      // Warm vascular/subsurface glow on cheeks, nose tip, and ears
      const cheekWarm = gauss2(adu - 0.090, v - 0.495, 0.055, 0.072);
      const noseWarm = gauss2(adu, v - 0.525, 0.030, 0.050);
      const warmW = Math.min(0.72, cheekWarm * 0.56 + noseWarm * 0.50);
      r = THREE.MathUtils.lerp(r, wr, warmW);
      g = THREE.MathUtils.lerp(g, wg, warmW);
      b = THREE.MathUtils.lerp(b, wb, warmW);

      // Subtle natural T-zone specular (nose bridge / forehead slightly smoother, still matte-natural)
      const tZone = gauss2(adu, v - 0.34, 0.042, 0.14);
      rough -= tZone * 14;

      // Subtle soft buzz-cut fade transition along the upper hairline so hair blends organically into forehead/temples
      const hairlineV = 0.238 + adu * 0.21;
      if (v < hairlineV + 0.028) {
        const hFade = smoothstep(hairlineV + 0.028, hairlineV - 0.032, v) * 0.58;
        const hFollicle = ((px * 53 + py * 29) & 3) === 0 ? 1.0 : 0.65;
        const hf = hFade * hFollicle;
        r = THREE.MathUtils.lerp(r, sr * 0.30, hf);
        g = THREE.MathUtils.lerp(g, sg * 0.30, hf);
        b = THREE.MathUtils.lerp(b, sb * 0.30, hf);
      }

      // Feathered realistic painted eyebrows along the supraorbital arch (v = 0.320..0.345)
      const browArchCenterV = 0.328 + Math.pow((adu - 0.068) / 0.055, 2) * 0.014;
      const browSpan =
        smoothstep(0.015, 0.028, adu) * smoothstep(0.128, 0.095, adu);
      const browHeight = Math.exp(-Math.pow((v - browArchCenterV) / 0.0135, 2));
      const browHairGrain = 0.72 + 0.28 * Math.sin(px * 2.1 + py * 0.7);
      const browMask = browSpan * browHeight * browHairGrain;
      if (browMask > 0.02) {
        const bCol = new THREE.Color(profile.browHex);
        r = THREE.MathUtils.lerp(r, bCol.r * 255 * 0.72, browMask * 0.88);
        g = THREE.MathUtils.lerp(g, bCol.g * 255 * 0.72, browMask * 0.88);
        b = THREE.MathUtils.lerp(b, bCol.b * 255 * 0.72, browMask * 0.88);
        rough = Math.min(232, rough + browMask * 38);
      }

      // Sculpted brow-bone shadow, temple shading & zygomatic cheek hollow AO
      const browArchShadow = gauss2(adu - 0.068, v - 0.360, 0.050, 0.024);
      const cheekHollowAO = gauss2(adu - 0.118, v - 0.585, 0.044, 0.068);
      const templeShade = gauss2(adu - 0.165, v - 0.355, 0.048, 0.075);
      const contourAO = Math.min(0.75, browArchShadow * 0.58 + cheekHollowAO * 0.38 + templeShade * 0.34);
      r = THREE.MathUtils.lerp(r, sr, contourAO);
      g = THREE.MathUtils.lerp(g, sg, contourAO);
      b = THREE.MathUtils.lerp(b, sb, contourAO);

      // Deep realistic orbital eye socket AO shadow (frames eyeballs & lids naturally!)
      const eyeSocketAO = gauss2(adu - 0.066, v - 0.403, 0.044, 0.042);
      r = THREE.MathUtils.lerp(r, sr * 0.86, eyeSocketAO * 0.78);
      g = THREE.MathUtils.lerp(g, sg * 0.86, eyeSocketAO * 0.78);
      b = THREE.MathUtils.lerp(b, sb * 0.86, eyeSocketAO * 0.78);

      // Sculpted nose-side contour, under-nose shadow & nasolabial crease shading
      const noseSideShade = gauss2(adu - 0.027, v - 0.485, 0.015, 0.058);
      const underNoseAO = gauss2(adu, v - 0.562, 0.026, 0.016);
      const nasolabial = gauss2(adu - (0.036 + (v - 0.55) * 0.35), v - 0.595, 0.012, 0.042);
      const noseFaceAO = Math.min(0.68, noseSideShade * 0.42 + underNoseAO * 0.46 + nasolabial * 0.28);
      r = THREE.MathUtils.lerp(r, sr, noseFaceAO);
      g = THREE.MathUtils.lerp(g, sg, noseFaceAO);
      b = THREE.MathUtils.lerp(b, sb, noseFaceAO);

      // Nostril interior darkening
      const nostrilDark = gauss2(adu - 0.017, v - 0.556, 0.0095, 0.0095);
      r = THREE.MathUtils.lerp(r, sr * 0.28, nostrilDark * 0.92);
      g = THREE.MathUtils.lerp(g, sg * 0.28, nostrilDark * 0.92);
      b = THREE.MathUtils.lerp(b, sb * 0.28, nostrilDark * 0.92);

      // Sculpted realistic natural lip pigment & crisp mouth seam shadow (aligned to v = 0.639!)
      const lipMask =
        gauss2(adu, v - 0.639, 0.046, 0.024) *
        (1 - 0.22 * gauss2(adu, v - 0.616, 0.010, 0.008));
      const mouthSeam = gauss2(adu, v - 0.639, 0.044, 0.0052);
      r = THREE.MathUtils.lerp(r, lr, lipMask * 0.84);
      g = THREE.MathUtils.lerp(g, lg, lipMask * 0.84);
      b = THREE.MathUtils.lerp(b, lb, lipMask * 0.84);
      r = THREE.MathUtils.lerp(r, sr * 0.32, mouthSeam * 0.82);
      g = THREE.MathUtils.lerp(g, sg * 0.32, mouthSeam * 0.82);
      b = THREE.MathUtils.lerp(b, sb * 0.32, mouthSeam * 0.82);
      rough = THREE.MathUtils.lerp(rough, 140, lipMask * 0.48);

      // Subtle labiomental crease under lower lip + submental under-jaw & lower-neck AO
      const chinCrease = gauss2(adu, v - 0.688, 0.036, 0.014);
      r = THREE.MathUtils.lerp(r, sr, chinCrease * 0.46);
      g = THREE.MathUtils.lerp(g, sg, chinCrease * 0.46);
      b = THREE.MathUtils.lerp(b, sb, chinCrease * 0.46);

      const underJawAO = smoothstep(0.74, 0.87, v) * (1 - smoothstep(0.92, 0.99, v)) * (1 - adu * 1.15);
      if (underJawAO > 0) {
        r = THREE.MathUtils.lerp(r, sr * 0.82, underJawAO * 0.64);
        g = THREE.MathUtils.lerp(g, sg * 0.82, underJawAO * 0.64);
        b = THREE.MathUtils.lerp(b, sb * 0.82, underJawAO * 0.64);
      }

      // Realistic 5-o'clock beard/jaw stubble (per operator, aligned to lower face v=0.57..0.82)
      if (profile.stubbleStrength > 0.02 && v > 0.56 && v < 0.83 && adu < 0.22) {
        const jawRegion =
          smoothstep(0.57, 0.62, v) *
          smoothstep(0.82, 0.75, v) *
          smoothstep(0.21, 0.14, adu);
        const lipClear = 1 - Math.min(1, lipMask * 1.5);
        const follicle = ((px * 37 + py * 91) & 7) === 0 ? 1.0 : 0.48;
        const stub = jawRegion * lipClear * profile.stubbleStrength * follicle * 0.42;
        r *= 1 - stub * 0.82;
        g *= 1 - stub * 0.85;
        b *= 1 - stub * 0.80;
        rough = Math.min(228, rough + stub * 45);
      }

      // Operator-specific realistic character details
      if (profile.hasCheekScar) {
        // Weathered diagonal battle scar across right cheekbone (Foundry Hazard)
        const sDist = Math.abs((u - 0.585) * 0.85 + (v - 0.515) * 0.52);
        const sLen = Math.hypot(u - 0.585, v - 0.515);
        if (sDist < 0.0055 && sLen < 0.052) {
          const scarW = (1 - sDist / 0.0055) * (1 - sLen / 0.052);
          r = THREE.MathUtils.lerp(r, Math.min(255, br * 1.15), scarW * 0.65);
          g = THREE.MathUtils.lerp(g, bg * 0.78, scarW * 0.65);
          b = THREE.MathUtils.lerp(b, bb * 0.76, scarW * 0.65);
        }
      }

      if (profile.hasTempleCyberSeam) {
        // Subtle matte titanium subdermal neural seam on Cyber-Ronin cheekbones/temples
        const seamDist = Math.abs((adu - 0.142) - (v - 0.45) * 0.35);
        if (seamDist < 0.0026 && v > 0.34 && v < 0.58) {
          const sw = 1 - seamDist / 0.0026;
          r = THREE.MathUtils.lerp(r, 72, sw * 0.75);
          g = THREE.MathUtils.lerp(g, 80, sw * 0.75);
          b = THREE.MathUtils.lerp(b, 96, sw * 0.75);
          rough = THREE.MathUtils.lerp(rough, 102, sw * 0.75);
        }
      }

      if (profile.hasTempleBioPatch) {
        // Subtle matte bio-telemetry dermal micro-nodes on Bio-Viper temple
        const d1 = Math.hypot(u - 0.635, v - 0.405);
        const d2 = Math.hypot(u - 0.650, v - 0.430);
        if (d1 < 0.007 || d2 < 0.006) {
          r = 46;
          g = 64;
          b = 54;
          rough = 110;
        }
      }

      aData[idx] = Math.max(0, Math.min(255, Math.round(r)));
      aData[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      aData[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      aData[idx + 3] = 255;

      const rv = Math.max(108, Math.min(232, Math.round(rough)));
      rData[idx] = rv;
      rData[idx + 1] = rv;
      rData[idx + 2] = rv;
      rData[idx + 3] = 255;

      // Subtle skin pore tangent-space normal perturbation
      const nx = Math.round(128 + poreNoise * 14);
      const ny = Math.round(128 + Math.cos(px * 0.57 + py * 0.41) * 12);
      nData[idx] = Math.max(92, Math.min(164, nx));
      nData[idx + 1] = Math.max(92, Math.min(164, ny));
      nData[idx + 2] = 252;
      nData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);

  const skinAlbedo = new THREE.CanvasTexture(aCanvas);
  skinAlbedo.flipY = false;
  skinAlbedo.colorSpace = THREE.SRGBColorSpace;
  skinAlbedo.anisotropy = 4;

  const skinRoughness = new THREE.CanvasTexture(rCanvas);
  skinRoughness.flipY = false;
  skinRoughness.colorSpace = THREE.NoColorSpace;

  const skinNormal = new THREE.CanvasTexture(nCanvas);
  skinNormal.flipY = false;
  skinNormal.colorSpace = THREE.NoColorSpace;

  // 2. 256x256 Procedural Realistic Human Eyeball Texture (Sclera + Limbal Ring + Fibrous Iris + Pupil)
  // NOTE: SphereGeometry U spans 360 deg (2*PI) while V spans 180 deg (PI), so we draw the iris
  // with 0.5 horizontal U-scale (`scale(0.5, 1.0)`) so the iris & pupil project as a TRUE CIRCLE
  // on the 3D eyeball centered at UV (0.5, 0.5) facing -Z!
  const eSize = 256;
  const eCanvas = document.createElement('canvas');
  eCanvas.width = eSize;
  eCanvas.height = eSize;
  const eCtx = eCanvas.getContext('2d')!;

  // Natural warm off-white sclera (calibrated slightly muted so studio key lights don't blow it out)
  eCtx.fillStyle = '#c8beb6';
  eCtx.fillRect(0, 0, eSize, eSize);

  const cx = eSize * 0.5;
  const cy = eSize * 0.5;

  eCtx.save();
  eCtx.translate(cx, cy);
  eCtx.scale(0.5, 1.0); // Compensate 2:1 equirectangular sphere UV aspect ratio

  // Soft sclera tonal falloff around the iris
  const scleraGrad = eCtx.createRadialGradient(0, 0, eSize * 0.14, 0, 0, eSize * 0.48);
  scleraGrad.addColorStop(0, '#dad2ca');
  scleraGrad.addColorStop(0.55, '#cec2b8');
  scleraGrad.addColorStop(1, '#a98d86');
  eCtx.fillStyle = scleraGrad;
  eCtx.beginPath();
  eCtx.arc(0, 0, eSize * 0.52, 0, Math.PI * 2);
  eCtx.fill();

  // Anatomically proportional iris (~26 deg radius = ~14.5% of 180 deg V-span) & crisp pupil
  const irisR = eSize * 0.155;
  const pupilR = eSize * 0.072;

  // Dark limbal ring framing the iris
  eCtx.beginPath();
  eCtx.arc(0, 0, irisR + 3, 0, Math.PI * 2);
  eCtx.fillStyle = '#0e1116';
  eCtx.fill();

  // Radial colored iris base
  const irisGrad = eCtx.createRadialGradient(0, 0, pupilR * 0.9, 0, 0, irisR);
  irisGrad.addColorStop(0, profile.irisInnerHex);
  irisGrad.addColorStop(0.58, profile.irisInnerHex);
  irisGrad.addColorStop(0.90, profile.irisOuterHex);
  irisGrad.addColorStop(1, '#0e1116');
  eCtx.beginPath();
  eCtx.arc(0, 0, irisR, 0, Math.PI * 2);
  eCtx.fillStyle = irisGrad;
  eCtx.fill();

  // Fibrous iris trabeculae radial striations
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    eCtx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.20)' : 'rgba(8,10,14,0.28)';
    eCtx.lineWidth = 1.25;
    eCtx.beginPath();
    eCtx.moveTo(Math.cos(ang) * (pupilR + 1.5), Math.sin(ang) * (pupilR + 1.5));
    eCtx.lineTo(Math.cos(ang) * (irisR - 1.5), Math.sin(ang) * (irisR - 1.5));
    eCtx.stroke();
  }

  // Crisp deep black pupil
  eCtx.beginPath();
  eCtx.arc(0, 0, pupilR, 0, Math.PI * 2);
  eCtx.fillStyle = '#050608';
  eCtx.fill();

  // Subtle realistic corneal catchlight glint on upper-left iris border (gives life & focus)
  eCtx.beginPath();
  eCtx.arc(-pupilR * 0.55, -pupilR * 0.55, pupilR * 0.28, 0, Math.PI * 2);
  eCtx.fillStyle = 'rgba(255, 252, 245, 0.72)';
  eCtx.fill();
  eCtx.restore();

  // Subtle realistic upper-eyelid cast shadow across the upper edge of the eyeball
  const lidShadowGrad = eCtx.createLinearGradient(0, cy - irisR * 1.4, 0, cy + irisR * 0.15);
  lidShadowGrad.addColorStop(0, 'rgba(14, 10, 12, 0.56)');
  lidShadowGrad.addColorStop(0.55, 'rgba(14, 10, 12, 0.14)');
  lidShadowGrad.addColorStop(1, 'rgba(14, 10, 12, 0.0)');
  eCtx.fillStyle = lidShadowGrad;
  eCtx.fillRect(0, 0, eSize, eSize);

  const eyeAlbedo = new THREE.CanvasTexture(eCanvas);
  eyeAlbedo.colorSpace = THREE.SRGBColorSpace;
  eyeAlbedo.anisotropy = 4;

  // 3. 256x256 Procedural Tactical Hair Strand & Fade Albedo Texture
  const hSize = 256;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = hSize;
  hCanvas.height = hSize;
  const hCtx = hCanvas.getContext('2d')!;
  const baseHairCol = new THREE.Color(profile.hairHex);
  const hr = Math.round(baseHairCol.r * 255);
  const hg = Math.round(baseHairCol.g * 255);
  const hb = Math.round(baseHairCol.b * 255);
  hCtx.fillStyle = `rgb(${hr},${hg},${hb})`;
  hCtx.fillRect(0, 0, hSize, hSize);
  // Paint fine directional hair strands with subtle tonal highlights and tapered root fade
  for (let i = 0; i < 650; i++) {
    const x0 = ((i * 73) % hSize);
    const bright = i % 3 === 0 ? 1.38 : i % 2 === 0 ? 0.72 : 1.12;
    const srC = Math.min(255, Math.round(hr * bright + 12));
    const sgC = Math.min(255, Math.round(hg * bright + 10));
    const sbC = Math.min(255, Math.round(hb * bright + 10));
    hCtx.strokeStyle = `rgba(${srC},${sgC},${sbC},0.48)`;
    hCtx.lineWidth = 1.1;
    hCtx.beginPath();
    hCtx.moveTo(x0, 0);
    hCtx.lineTo(x0 + Math.sin(i * 0.4) * 5, hSize);
    hCtx.stroke();
  }
  const hairAlbedo = new THREE.CanvasTexture(hCanvas);
  hairAlbedo.flipY = false;
  hairAlbedo.colorSpace = THREE.SRGBColorSpace;

  const bundle: FaceTextureBundle = {
    skinAlbedo,
    skinRoughness,
    skinNormal,
    eyeAlbedo,
    hairAlbedo,
  };
  cachedFaceTextures.set(profile.chassis, bundle);
  return bundle;
}

function getSharedEyeballGeometry(): THREE.BufferGeometry {
  if (!cachedEyeballGeo) {
    // Rotate sphere so UV (0.5, 0.5) points directly forward (-Z)
    const geo = new THREE.SphereGeometry(EYEBALL_RADIUS, 24, 18);
    geo.rotateY(Math.PI / 2);
    cachedEyeballGeo = geo;
  }
  return cachedEyeballGeo;
}

/**
 * Instantiates a complete sculpted 3D human head, ears, eyeballs, blinking eyelids,
 * eyebrows, and close-cropped tactical hair rig mounted directly on `rig.headGroup`.
 */
export function createOperatorHumanHeadRig(
  chassis: OperatorFaceChassis
): OperatorHumanHeadRig {
  const profile = OPERATOR_FACE_PROFILES[chassis];
  const textures = getOperatorFaceTextures(profile);

  const root = new THREE.Group();
  root.name = `${chassis.toUpperCase()}_HUMAN_HEAD_RIG`;

  const warmSkinSheen = new THREE.Color().setRGB(
    Math.min(1, (profile.skinWarmRgb[0] * 1.12 + 16) / 255),
    Math.min(1, (profile.skinWarmRgb[1] * 0.94 + 8) / 255),
    Math.min(1, (profile.skinWarmRgb[2] * 0.84 + 4) / 255),
    THREE.SRGBColorSpace
  );

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.skinAlbedo,
    roughnessMap: textures.skinRoughness,
    normalMap: textures.skinNormal,
    normalScale: new THREE.Vector2(1.24, 1.24),
    roughness: 1.0,
    metalness: 0.0,
    sheen: 0.24,
    sheenRoughness: 0.62,
    sheenColor: warmSkinSheen,
    clearcoat: 0.05,
    clearcoatRoughness: 0.55,
    envMapIntensity: 0.28, // Lifelike human skin with subtle subsurface rim sheen (never plastic)
  });
  skinMat.userData.customEnvIntensity = 0.28;

  // Dedicated eyelid material properly converted from sRGB -> Linear so lids blend organically
  // with orbital socket skin tone instead of blowing out bright white under studio key lights!
  const lidBase = new THREE.Color().setRGB(
    (profile.skinShadowRgb[0] * 0.62) / 255,
    (profile.skinShadowRgb[1] * 0.58) / 255,
    (profile.skinShadowRgb[2] * 0.56) / 255,
    THREE.SRGBColorSpace
  );
  const lidMat = new THREE.MeshPhysicalMaterial({
    color: lidBase,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.18,
    sheenRoughness: 0.66,
    sheenColor: warmSkinSheen,
    envMapIntensity: 0.2,
  });
  lidMat.userData.customEnvIntensity = 0.2;

  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0xeae7e1,
    map: textures.eyeAlbedo,
    roughness: 0.14,
    metalness: 0.0,
    ior: 1.4,
    clearcoat: 0.72,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.44,
  });
  eyeMat.userData.customEnvIntensity = 0.44;

  const hairSheenColor = new THREE.Color(profile.hairHex).lerp(new THREE.Color(0xffffff), 0.28);
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.hairAlbedo,
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.42,
    sheenRoughness: 0.48,
    sheenColor: hairSheenColor,
    envMapIntensity: 0.34,
  });
  hairMat.userData.customEnvIntensity = 0.34;

  const browMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(profile.browHex),
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.24,
  });

  // 1. Sculpted 3D Head, Face & Continuous Neck
  const headGeo = buildSculptedHumanHeadGeometry(profile);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.name = `${chassis.toUpperCase()}_SCULPTED_HUMAN_HEAD`;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  root.add(headMesh);

  // 2. Sculpted 3D Outer Ears (Left & Right Pinnae)
  const leftEar = new THREE.Mesh(getSculptedEarGeometry(-1), skinMat);
  leftEar.name = `${chassis.toUpperCase()}_LEFT_EAR`;
  leftEar.position.set(-(profile.headWidth + 0.001), 0.084, -0.008);
  leftEar.castShadow = true;
  leftEar.receiveShadow = true;

  const rightEar = new THREE.Mesh(getSculptedEarGeometry(1), skinMat);
  rightEar.name = `${chassis.toUpperCase()}_RIGHT_EAR`;
  rightEar.position.set(profile.headWidth + 0.001, 0.084, -0.008);
  rightEar.castShadow = true;
  rightEar.receiveShadow = true;
  root.add(leftEar, rightEar);

  // 3. Individual 3D Eyeballs seated cleanly INSIDE recessed orbital sockets + Articulated Eyelids
  const eyeGeo = getSharedEyeballGeometry();
  const upperLidGeo = getEyelidShellGeometry(true);
  const lowerLidGeo = getEyelidShellGeometry(false);
  const seatedEyeZ = profile.eyeDepthZ + 0.0028;

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.name = `${chassis.toUpperCase()}_LEFT_EYEBALL`;
  leftEye.position.set(-profile.eyeSpacing, EYE_Y, seatedEyeZ);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.name = `${chassis.toUpperCase()}_RIGHT_EYEBALL`;
  rightEye.position.set(profile.eyeSpacing, EYE_Y, seatedEyeZ);

  const leftUpperLid = new THREE.Mesh(upperLidGeo, lidMat);
  leftUpperLid.name = `${chassis.toUpperCase()}_LEFT_UPPER_EYELID`;
  leftUpperLid.position.copy(leftEye.position);
  leftUpperLid.rotation.z = -profile.eyeTiltZ;

  const rightUpperLid = new THREE.Mesh(upperLidGeo, lidMat);
  rightUpperLid.name = `${chassis.toUpperCase()}_RIGHT_UPPER_EYELID`;
  rightUpperLid.position.copy(rightEye.position);
  rightUpperLid.rotation.z = profile.eyeTiltZ;

  const leftLowerLid = new THREE.Mesh(lowerLidGeo, lidMat);
  leftLowerLid.name = `${chassis.toUpperCase()}_LEFT_LOWER_EYELID`;
  leftLowerLid.position.copy(leftEye.position);
  leftLowerLid.rotation.z = -profile.eyeTiltZ;

  const rightLowerLid = new THREE.Mesh(lowerLidGeo, lidMat);
  rightLowerLid.name = `${chassis.toUpperCase()}_RIGHT_LOWER_EYELID`;
  rightLowerLid.position.copy(rightEye.position);
  rightLowerLid.rotation.z = profile.eyeTiltZ;

  root.add(leftEye, rightEye, leftUpperLid, rightUpperLid, leftLowerLid, rightLowerLid);

  // 4. Sculpted 3D Eyebrows
  const leftBrow = new THREE.Mesh(getSculptedBrowGeometry(-1), browMat);
  leftBrow.name = `${chassis.toUpperCase()}_LEFT_EYEBROW`;
  const rightBrow = new THREE.Mesh(getSculptedBrowGeometry(1), browMat);
  rightBrow.name = `${chassis.toUpperCase()}_RIGHT_EYEBROW`;
  root.add(leftBrow, rightBrow);

  // 5. Close-Cropped Tactical Hair Cap (fitted cleanly inside helmet cavity)
  const hairMesh = new THREE.Mesh(buildTacticalHairGeometry(profile), hairMat);
  hairMesh.name = `${chassis.toUpperCase()}_TACTICAL_HAIR`;
  hairMesh.castShadow = true;
  hairMesh.receiveShadow = true;
  root.add(hairMesh);

  // 6. Subtle lower-jaw breathing/tension anchor
  const jawAccentGroup = new THREE.Group();
  jawAccentGroup.name = `${chassis.toUpperCase()}_JAW_MICRO_RIG`;
  root.add(jawAccentGroup);

  // Deterministic initial blink offset per operator so multiple operators never blink in robotic unison
  const seed =
    chassis === 'vanguard'
      ? 0.25
      : chassis === 'kuro_oni'
        ? 1.55
        : chassis === 'foundry_hazard'
          ? 0.4
          : chassis === 'cobalt_spectre'
            ? 1.1
            : chassis === 'crimson_apex'
              ? 1.9
              : chassis === 'cyber_ronin'
                ? 2.5
                : 0.8;

  const animState: OperatorFaceAnimState = {
    blinkTimer: seed,
    nextBlinkInterval: 3.1 + (seed % 1.4),
    blinkDuration: 0.21,
    doubleBlinkQueued: false,
    saccadeTimer: 0.6 + seed * 0.4,
    gazeYaw: 0,
    gazePitch: 0,
    targetGazeYaw: 0,
    targetGazePitch: 0,
    squintWeight: 0,
    browTension: 0,
    jawTension: 0,
    lastUpdateFrame: 0,
    skippedWhileHiddenCount: 0,
  };

  return {
    chassis,
    identityTag: profile.identityTag,
    root,
    headMesh,
    leftEar,
    rightEar,
    leftEye,
    rightEye,
    leftUpperLid,
    rightUpperLid,
    leftLowerLid,
    rightLowerLid,
    leftBrow,
    rightBrow,
    hairMesh,
    jawAccentGroup,
    skinMat,
    animState,
  };
}

export interface FaceAnimationInput {
  dt: number;
  elapsedSec: number;
  /** True only when face can actually be seen (helmet OFF or visor OFF and within LOD range). */
  isFaceVisible: boolean;
  isAds?: boolean;
  isFiring?: boolean;
  isSprinting?: boolean;
  aimPitch?: number;
}

/**
 * Updates natural blinking, realistic eye gaze micro-saccades, and restrained combat
 * brow/eyelid tension. Automatically skips ALL CPU work whenever the face is concealed
 * behind an opaque helmet & visor or beyond distant LOD distance (mobile CPU optimization).
 */
export function updateOperatorFaceAnimation(
  faceRig: OperatorHumanHeadRig,
  input: FaceAnimationInput
): boolean {
  const st = faceRig.animState;
  if (!input.isFaceVisible) {
    st.skippedWhileHiddenCount += 1;
    return false;
  }

  const dt = Math.min(0.05, Math.max(0.001, input.dt));
  const damp = 1 - Math.exp(-14 * dt);

  // 1. Natural Periodic Blinking (crisp ~85ms close, ~125ms open, occasional natural double-blink)
  st.blinkTimer += dt;
  let blinkAmount = 0;
  if (st.blinkTimer >= st.nextBlinkInterval) {
    const bt = st.blinkTimer - st.nextBlinkInterval;
    if (bt < st.blinkDuration) {
      const closeDur = st.blinkDuration * 0.40;
      blinkAmount =
        bt < closeDur
          ? smoothstep(0, closeDur, bt)
          : 1 - smoothstep(closeDur, st.blinkDuration, bt);
    } else {
      st.blinkTimer = 0;
      const hash = Math.abs(Math.sin(input.elapsedSec * 7.13 + st.lastUpdateFrame * 0.37));
      if (!st.doubleBlinkQueued && hash > 0.84) {
        st.doubleBlinkQueued = true;
        st.nextBlinkInterval = 0.28;
      } else {
        st.doubleBlinkQueued = false;
        st.nextBlinkInterval = 2.9 + hash * 2.4;
      }
    }
  }

  // 2. Natural Eye Gaze Micro-Saccades (restrained tactical focus, zero cartoonish rolling)
  st.saccadeTimer -= dt;
  if (st.saccadeTimer <= 0) {
    const hA = Math.sin(input.elapsedSec * 3.71 + st.lastUpdateFrame * 0.19);
    const hB = Math.cos(input.elapsedSec * 2.39 + st.lastUpdateFrame * 0.13);
    const focusLock = input.isAds || input.isFiring ? 0.25 : 1.0;
    st.targetGazeYaw = hA * 0.085 * focusLock;
    st.targetGazePitch = THREE.MathUtils.clamp((input.aimPitch ?? 0) * 0.18 + hB * 0.035 * focusLock, -0.10, 0.10);
    st.saccadeTimer = 1.4 + Math.abs(hA) * 2.2;
  }
  const gazeDamp = 1 - Math.exp(-18 * dt);
  st.gazeYaw = THREE.MathUtils.lerp(st.gazeYaw, st.targetGazeYaw, gazeDamp);
  st.gazePitch = THREE.MathUtils.lerp(st.gazePitch, st.targetGazePitch, gazeDamp);

  faceRig.leftEye.rotation.set(st.gazePitch, st.gazeYaw, 0);
  faceRig.rightEye.rotation.set(st.gazePitch, st.gazeYaw, 0);

  // 3. Restrained Combat Squint & Brow Tension (ADS / Fire / Sprint)
  const targetSquint = input.isFiring ? 0.34 : input.isAds ? 0.22 : input.isSprinting ? 0.12 : 0.0;
  const targetBrow = input.isFiring ? 0.45 : input.isAds ? 0.28 : 0.05;
  st.squintWeight = THREE.MathUtils.lerp(st.squintWeight, targetSquint, damp);
  st.browTension = THREE.MathUtils.lerp(st.browTension, targetBrow, damp);
  st.jawTension = THREE.MathUtils.lerp(
    st.jawTension,
    input.isFiring ? 0.32 : Math.sin(input.elapsedSec * 1.45) * 0.04,
    damp
  );

  // Rotate upper eyelids downward (-X rotates front-top of lid down toward -Y around +X? Let's verify!)
  // Right-hand rule on +X axis: thumb along +X, fingers curl from +Y -> +Z -> -Y -> -Z.
  // A point on the front-top of the eyelid is at (0, +y, -z).
  // Rotating by +alpha around +X: y' = y*cos(a) - (-z)*sin(a) = y*cos + z*sin (moves UP!).
  // Rotating by -alpha around +X: y' = y*cos(a) + (-z)*sin(a) = y*cos - z*sin (moves DOWN to close the eye!).
  const upperCloseAngle = -(blinkAmount * 0.56 + st.squintWeight * 0.14);
  const lowerRiseAngle = blinkAmount * 0.12 + st.squintWeight * 0.16;

  faceRig.leftUpperLid.rotation.x = upperCloseAngle;
  faceRig.rightUpperLid.rotation.x = upperCloseAngle;
  faceRig.leftLowerLid.rotation.x = lowerRiseAngle;
  faceRig.rightLowerLid.rotation.x = lowerRiseAngle;

  // Subtle knitted brow drop (millimeter-scale realistic tension)
  const browDropY = -st.browTension * 0.0022;
  faceRig.leftBrow.position.y = browDropY;
  faceRig.rightBrow.position.y = browDropY;
  faceRig.leftBrow.rotation.z = st.browTension * 0.05;
  faceRig.rightBrow.rotation.z = -st.browTension * 0.05;

  faceRig.jawAccentGroup.position.y = -st.jawTension * 0.0016;
  st.lastUpdateFrame += 1;
  return true;
}
