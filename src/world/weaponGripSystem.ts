import * as THREE from 'three';
import { classifyWeaponActionFamily, WEAPONS, WeaponId } from '../../shared/weapons';
import { PALETTE, accentMat } from './weaponParts';
import {
  getSurfaceNormalTexture,
  getSurfaceRoughnessTexture,
} from './ultraMaterialsAndTextures';
import {
  applyOperatorThemeToSkinnedFpArm,
  createVanguardSkinnedFpArm,
  poseSkinnedFpFingers,
  solveSkinnedFpArmIK,
  type VanguardSkinnedFpArmRig,
} from './vanguardFirstPersonArmsAsset';
import {
  resolveOperatorWeaponGrip,
  resolveTriggerFingerState,
  type ResolvedOperatorWeaponGrip,
  type WeaponFinishTier,
} from './operatorGripAdaptation';
import type { TriggerFingerState } from './weaponGripProfiles';

/**
 * OPERATION ZERO — PROJECT HUMAN COMBAT
 * Canonical 92-Weapon Grip Anchor Registry, 5-Finger Articulated Hand Anatomy,
 * Mechanical Reload/Action Profiles, and Analytical Two-Bone Arm IK Solver.
 */

export type WeaponMechanicalProfile =
  | 'pistol'
  | 'auto_pistol'
  | 'revolver'
  | 'smg'
  | 'compact_smg'
  | 'top_loader_smg'
  | 'bullpup_rifle'
  | 'assault_rifle'
  | 'rock_lock_rifle'
  | 'battle_rifle'
  | 'marksman_rifle'
  | 'bolt_sniper'
  | 'semi_sniper'
  | 'pump_shotgun'
  | 'lever_shotgun'
  | 'break_shotgun'
  | 'tube_shotgun'
  | 'auto_shotgun'
  | 'lmg_box'
  | 'hmg_belt'
  | 'rotary_minigun'
  | 'crossbow'
  | 'grenade_launcher'
  | 'rotary_launcher'
  | 'rocket_launcher'
  | 'medical_pistol'
  | 'medical_sniper'
  | 'shield_weapon'
  | 'energy_rifle'
  | 'flamethrower';

export type SupportGripStyle =
  | 'c_clamp_handguard'
  | 'vertical_foregrip'
  | 'angled_foregrip'
  | 'pistol_two_hand_cup'
  | 'pump_forend'
  | 'lever_underbarrel'
  | 'sniper_forend'
  | 'heavy_barrel_shroud'
  | 'chainsaw_top_bar'
  | 'launcher_foregrip'
  | 'crossbow_forend';

export type WeaponWeightClass = 'light' | 'medium' | 'heavy' | 'titan';

export type HandFingerPoseName =
  | 'resting_grip'
  | 'relaxed_open'
  | 'trigger_ready'
  | 'firing'
  | 'reload_mag_grab'
  | 'reload_drum_grab'
  | 'reload_shell_insert'
  | 'reload_bolt_rack'
  | 'reload_bolt_slap'
  | 'ads'
  | 'sprint'
  | 'inspect'
  | 'support_c_clamp'
  | 'support_vertical_grip'
  | 'support_pistol_cup'
  | 'support_top_bar';

export interface WeaponGripAnchorConfig {
  weaponId: WeaponId;
  mechanicalProfile: WeaponMechanicalProfile;
  supportStyle: SupportGripStyle;
  weightClass: WeaponWeightClass;
  /** Primary (Right) hand palm center in weapon local space */
  primaryGripPos: THREE.Vector3;
  /** Primary (Right) hand Euler rotation in weapon local space */
  primaryGripRot: THREE.Euler;
  /** Trigger shoe reference in weapon local space */
  triggerPos: THREE.Vector3;
  /** Support (Left) hand palm center in weapon local space */
  supportGripPos: THREE.Vector3;
  /** Support (Left) hand Euler rotation in weapon local space */
  supportGripRot: THREE.Euler;
  /** Magazine grab point in weapon local space */
  magazineAnchorPos: THREE.Vector3;
  /** Bolt / charging handle / pump grab point in weapon local space */
  boltAnchorPos: THREE.Vector3;
  /** Buttstock shoulder pocket seat point (`ShoulderStockSocket`) in weapon local space */
  shoulderStockPos: THREE.Vector3;
  /** Barrel muzzle origin (`MuzzleReference`) in weapon local space */
  muzzlePos: THREE.Vector3;
  /** Iron sight / optic alignment origin (`SightReference`) in weapon local space */
  sightPos: THREE.Vector3;
  /** Weight multiplier affecting sway, recoil absorption, and transition speed */
  handlingWeight: number;
  /** Whether this weapon uses a shared archetype profile, modified profile, or bespoke override */
  profileAssignmentType: 'shared_archetype' | 'modified_archetype' | 'weapon_specific';
}

export interface FingerChainNodes {
  proximal: THREE.Group;
  intermediate: THREE.Group;
  distal: THREE.Group;
}

export interface ArticulatedHandRig {
  root: THREE.Group;
  side: 'left' | 'right';
  wristGroup: THREE.Group;
  palmGroup: THREE.Group;
  forearmGroup: THREE.Group;
  forearmAxis?: THREE.Group;
  elbowGuard?: THREE.Group;
  upperArmSleeve?: THREE.Group;
  shoulderAnchor?: THREE.Vector3;
  forearmLength?: number;
  upperArmLength?: number;
  lastElbowBendRad?: number;
  thumb: FingerChainNodes;
  index: FingerChainNodes;
  middle: FingerChainNodes;
  ring: FingerChainNodes;
  pinky: FingerChainNodes;
  basePosition: THREE.Vector3;
  baseRotation: THREE.Euler;
  supportStyle: SupportGripStyle;
  skinnedArm?: VanguardSkinnedFpArmRig;
}

// ============================================================================
// SHARED ANATOMICAL HAND & OPERATOR VAMBRACE GEOMETRIES (Zero per-frame allocation)
// True human tactical-gloved proportions matched 1:1 to M416 weapon local space
// (Palm wider than wrist; sculpted metacarpal arch; ovoid tapered forearm; zero pipe tubes)
// ============================================================================
function createSculptedPalmGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Contoured anatomical palm profile: narrower carpal heel -> wider arched metacarpal knuckle ridge
  // X = palm thickness (-0.014..+0.014 = 0.028), Y = palm knuckle span (-0.038..+0.038 = 0.076)
  shape.moveTo(-0.012, -0.036);
  shape.quadraticCurveTo(-0.0145, 0.0, -0.012, 0.036);
  shape.quadraticCurveTo(0.0, 0.040, 0.0125, 0.035);
  shape.quadraticCurveTo(0.0155, 0.0, 0.0125, -0.035);
  shape.quadraticCurveTo(0.0, -0.039, -0.012, -0.036);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.0045,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

const sharedPalmCoreGeo = createSculptedPalmGeometry();
const sharedThenarPadGeo = new THREE.SphereGeometry(0.020, 12, 10);
const sharedHypothenarPadGeo = new THREE.SphereGeometry(0.016, 10, 8);
const sharedMetacarpalKnuckleGeo = new THREE.SphereGeometry(0.0098, 10, 8);
const sharedFingerJointGeo = new THREE.SphereGeometry(1, 8, 8);
const sharedKnuckleGuardGeo = new THREE.BoxGeometry(0.072, 0.010, 0.019, 2, 2, 2);
const sharedDorsalPlateGeo = new THREE.BoxGeometry(0.062, 0.009, 0.052, 2, 2, 2);
const sharedDorsalCrestGeo = new THREE.BoxGeometry(0.008, 0.0075, 0.044, 1, 1, 1);
const sharedOniMonDiamondGeo = new THREE.OctahedronGeometry(0.012, 0);
const sharedKnucklePodGeo = new THREE.BoxGeometry(0.013, 0.0068, 0.018, 2, 1, 2);
const sharedPhalanxPlateGeo = new THREE.BoxGeometry(0.0115, 0.0056, 0.015, 2, 1, 2);
const sharedThumbShieldGeo = new THREE.BoxGeometry(0.018, 0.0075, 0.024, 2, 1, 2);

// Smoothly contoured anatomical forearm lathe (narrow carpal wrist -> organic extensor fullness -> elbow)
function createAnatomicalForearmLathe(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.025, 0.0), // slim flexible wrist gusset meeting palm
    new THREE.Vector2(0.029, 0.030), // carpal cuff transition
    new THREE.Vector2(0.036, 0.085), // lower forearm armor flare
    new THREE.Vector2(0.043, 0.175), // mid-forearm extensor swell
    new THREE.Vector2(0.049, 0.295), // upper forearm mass
    new THREE.Vector2(0.051, 0.405), // elbow collar
    new THREE.Vector2(0.048, 0.445),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  // Rotate lathe axis (+Y) to align along local +Z (wrist z=0 -> elbow z=0.445)
  geo.rotateX(Math.PI / 2);
  return geo;
}

// Sculpted tapered Vanguard dorsal vambrace armor shield (narrow at wrist, flared along forearm)
function createTaperedVambraceShellGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // X = half-width across dorsal arm, Y = length along arm (mapped to Z via rotateX)
  shape.moveTo(-0.022, 0.045);
  shape.lineTo(0.022, 0.045);
  shape.quadraticCurveTo(0.036, 0.175, 0.041, 0.365);
  shape.lineTo(0.024, 0.395);
  shape.lineTo(-0.024, 0.395);
  shape.lineTo(-0.041, 0.365);
  shape.quadraticCurveTo(-0.036, 0.175, -0.022, 0.045);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.0055,
    bevelSize: 0.0045,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

// Ovoid-ready wrist & tapered forearm geometries (wrist narrower than palm; muscular taper to elbow)
const sharedWristCuffGeo = new THREE.CylinderGeometry(0.0255, 0.0315, 0.038, 18);
const sharedWristTrimGeo = new THREE.CylinderGeometry(0.0312, 0.0332, 0.0048, 18);
const sharedForearmSleeveGeo = createAnatomicalForearmLathe();
const sharedVanguardVambraceShellGeo = createTaperedVambraceShellGeo();
const sharedForearmVambraceGeo = new THREE.CylinderGeometry(0.0355, 0.0425, 0.074, 16);
const sharedForearmRingTrimGeo = new THREE.CylinderGeometry(0.0365, 0.0432, 0.0044, 16);
const sharedForearmPadGeo = new THREE.BoxGeometry(0.062, 0.018, 0.245, 2, 2, 2);
const sharedForearmSideShieldGeo = new THREE.BoxGeometry(0.014, 0.034, 0.320, 2, 2, 2);
const sharedForearmCrestGeo = new THREE.BoxGeometry(0.0046, 0.0068, 0.330, 1, 1, 1);
const sharedVanguardChevronGeo = new THREE.BoxGeometry(0.030, 0.0038, 0.0062, 1, 1, 1);
const sharedKuroLamePlateGeo = new THREE.BoxGeometry(0.058, 0.015, 0.054, 2, 1, 1);
const sharedKuroLameGoldEdgeGeo = new THREE.BoxGeometry(0.060, 0.0048, 0.056, 1, 1, 1);
const sharedKuroSideBladeGeo = new THREE.ConeGeometry(0.015, 0.175, 4);
const sharedElbowGuardGeo = new THREE.CylinderGeometry(0.0475, 0.0515, 0.088, 16);
const sharedElbowCapGeo = new THREE.BoxGeometry(0.058, 0.026, 0.082, 2, 2, 2);
const sharedUpperArmSleeveGeo = new THREE.CylinderGeometry(0.0495, 0.0555, 0.36, 16);
const sharedUpperArmPlateGeo = new THREE.BoxGeometry(0.064, 0.024, 0.30, 2, 1, 2);
const sharedWatchStrapGeo = new THREE.CylinderGeometry(0.0305, 0.0330, 0.024, 18);
const sharedWatchBezelGeo = new THREE.CylinderGeometry(0.0165, 0.0185, 0.0095, 8);
const sharedWatchScreenGeo = new THREE.CylinderGeometry(0.0120, 0.0130, 0.0065, 8);
const sharedForearmBevelPlateGeo = new THREE.BoxGeometry(0.026, 0.0085, 0.315, 2, 1, 2);

let cachedVanguardFiligreeAlbedo: THREE.CanvasTexture | null = null;
function getVanguardFiligreeArmorTexture(): THREE.CanvasTexture | null {
  if (cachedVanguardFiligreeAlbedo) return cachedVanguardFiligreeAlbedo;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Deep obsidian-carbon armor plate base (85% sleek dark obsidian, 15% delicate gold Kintsugi filigree)
  ctx.fillStyle = '#0c1018';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle machined armor panel seam lines
  ctx.strokeStyle = '#06080c';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.beginPath();
  ctx.moveTo(0, 92);
  ctx.lineTo(256, 92);
  ctx.moveTo(0, 174);
  ctx.lineTo(256, 174);
  ctx.stroke();

  // Subtle dark brushed carbon highlight variation
  ctx.fillStyle = 'rgba(32, 42, 58, 0.20)';
  ctx.fillRect(10, 10, 236, 78);
  ctx.fillRect(10, 98, 236, 70);

  // Delicate etched 24K gold Kintsugi filigree veins matching Vanguard MK-IX Aegis reference
  ctx.strokeStyle = '#d9a938';
  ctx.lineWidth = 1.65;
  const veins: Array<Array<[number, number]>> = [
    [
      [14, 34],
      [54, 48],
      [88, 38],
      [136, 66],
      [196, 52],
      [242, 68],
    ],
    [
      [24, 128],
      [78, 138],
      [126, 118],
      [182, 148],
      [234, 132],
    ],
    [
      [18, 212],
      [68, 198],
      [118, 224],
      [176, 202],
      [238, 218],
    ],
    [
      [88, 38],
      [104, 82],
      [78, 138],
    ],
    [
      [176, 202],
      [164, 162],
      [182, 148],
    ],
  ];
  for (const path of veins) {
    ctx.beginPath();
    path.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }
  // Fine gold specular nodes along vein forks
  ctx.fillStyle = '#f6d57a';
  for (const [fx, fy] of [
    [54, 48],
    [136, 66],
    [78, 138],
    [182, 148],
    [118, 224],
  ]) {
    ctx.fillRect(fx - 1.5, fy - 1.5, 3, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  cachedVanguardFiligreeAlbedo = tex;
  return tex;
}

export interface OperatorFirstPersonHandTheme {
  chassisStyle: 'vanguard' | 'kuro_oni' | 'standard';
  sleeveColor: number;
  sleeveRoughness: number;
  sleeveMetalness: number;
  armorColor: number;
  armorRoughness: number;
  armorMetalness: number;
  secondaryArmorColor: number;
  trimColor: number;
  trimRoughness: number;
  trimMetalness: number;
  gloveColor: number;
  leatherColor: number;
  emissiveColor: number;
  emissiveIntensity: number;
}

export const FP_OPERATOR_HAND_THEMES: Record<string, OperatorFirstPersonHandTheme> = {
  char_vanguard_default: {
    chassisStyle: 'vanguard',
    sleeveColor: 0x0a0d13,
    sleeveRoughness: 0.88,
    sleeveMetalness: 0.08,
    armorColor: 0x10141e,
    armorRoughness: 0.28,
    armorMetalness: 0.78,
    secondaryArmorColor: 0x171d29,
    trimColor: 0xe6b83c,
    trimRoughness: 0.16,
    trimMetalness: 0.94,
    gloveColor: 0x222936,
    leatherColor: 0x171d27,
    emissiveColor: 0x22d3ee,
    emissiveIntensity: 2.25,
  },
  char_kuro_oni_omega: {
    chassisStyle: 'kuro_oni',
    sleeveColor: 0x0a0608,
    sleeveRoughness: 0.84,
    sleeveMetalness: 0.12,
    armorColor: 0xa61626,
    armorRoughness: 0.22,
    armorMetalness: 0.80,
    secondaryArmorColor: 0x150a0f,
    trimColor: 0xe0b03c,
    trimRoughness: 0.16,
    trimMetalness: 0.94,
    gloveColor: 0x11090d,
    leatherColor: 0x1a0d13,
    emissiveColor: 0xff223e,
    emissiveIntensity: 2.35,
  },
  char_foundry_hazard: {
    chassisStyle: 'standard',
    sleeveColor: 0x16181c,
    sleeveRoughness: 0.84,
    sleeveMetalness: 0.08,
    armorColor: 0x323740,
    armorRoughness: 0.42,
    armorMetalness: 0.62,
    secondaryArmorColor: 0x1f232a,
    trimColor: 0xb85c26,
    trimRoughness: 0.36,
    trimMetalness: 0.66,
    gloveColor: 0x1b1d20,
    leatherColor: 0x24262b,
    emissiveColor: 0xf59e0b,
    emissiveIntensity: 1.45,
  },
  char_cobalt_spectre: {
    chassisStyle: 'vanguard',
    sleeveColor: 0x0d121d,
    sleeveRoughness: 0.78,
    sleeveMetalness: 0.12,
    armorColor: 0x1d2d52,
    armorRoughness: 0.32,
    armorMetalness: 0.64,
    secondaryArmorColor: 0x141922,
    trimColor: 0x22d3ee,
    trimRoughness: 0.24,
    trimMetalness: 0.78,
    gloveColor: 0x121824,
    leatherColor: 0x1a2232,
    emissiveColor: 0x22d3ee,
    emissiveIntensity: 1.55,
  },
  char_crimson_apex: {
    chassisStyle: 'vanguard',
    sleeveColor: 0x14161b,
    sleeveRoughness: 0.76,
    sleeveMetalness: 0.14,
    armorColor: 0x23262e,
    armorRoughness: 0.34,
    armorMetalness: 0.62,
    secondaryArmorColor: 0x17191f,
    trimColor: 0x9e1c26,
    trimRoughness: 0.30,
    trimMetalness: 0.58,
    gloveColor: 0x16181d,
    leatherColor: 0x201518,
    emissiveColor: 0xdc2626,
    emissiveIntensity: 1.35,
  },
  char_cyber_ronin_99: {
    chassisStyle: 'kuro_oni',
    sleeveColor: 0x130f22,
    sleeveRoughness: 0.80,
    sleeveMetalness: 0.10,
    armorColor: 0x3a2768,
    armorRoughness: 0.30,
    armorMetalness: 0.66,
    secondaryArmorColor: 0x171228,
    trimColor: 0x38b2ac,
    trimRoughness: 0.24,
    trimMetalness: 0.80,
    gloveColor: 0x161326,
    leatherColor: 0x201b36,
    emissiveColor: 0xec4899,
    emissiveIntensity: 1.85,
  },
  char_emerald_phantom: {
    chassisStyle: 'standard',
    sleeveColor: 0x0d1511,
    sleeveRoughness: 0.72,
    sleeveMetalness: 0.14,
    armorColor: 0x184e34,
    armorRoughness: 0.32,
    armorMetalness: 0.56,
    secondaryArmorColor: 0x0f1714,
    trimColor: 0x2d6b4a,
    trimRoughness: 0.28,
    trimMetalness: 0.68,
    gloveColor: 0x111e17,
    leatherColor: 0x182b21,
    emissiveColor: 0x65f048,
    emissiveIntensity: 1.75,
  },
  char_bio_viper: {
    chassisStyle: 'standard',
    sleeveColor: 0x0d1511,
    sleeveRoughness: 0.72,
    sleeveMetalness: 0.14,
    armorColor: 0x184e34,
    armorRoughness: 0.32,
    armorMetalness: 0.56,
    secondaryArmorColor: 0x0f1714,
    trimColor: 0x2d6b4a,
    trimRoughness: 0.28,
    trimMetalness: 0.68,
    gloveColor: 0x111e17,
    leatherColor: 0x182b21,
    emissiveColor: 0x65f048,
    emissiveIntensity: 1.75,
  },
};

export function applyOperatorStyleToFirstPersonHands(
  root: THREE.Object3D | null | undefined,
  operatorSkinId?: string,
  weaponId?: WeaponId,
  finishTier?: WeaponFinishTier
): void {
  if (!root) return;
  const key =
    operatorSkinId && FP_OPERATOR_HAND_THEMES[operatorSkinId]
      ? operatorSkinId
      : 'char_vanguard_default';
  const theme = FP_OPERATOR_HAND_THEMES[key];
  const resolvedWeaponId = weaponId ?? (root.userData?.__weaponId as WeaponId | undefined);
  const resolvedFinish: WeaponFinishTier =
    finishTier ?? (root.userData?.__finishTier as WeaponFinishTier | undefined) ?? 'factory';
  const adaptedGrip: ResolvedOperatorWeaponGrip | undefined = resolvedWeaponId
    ? resolveOperatorWeaponGrip(resolvedWeaponId, key, resolvedFinish)
    : undefined;

  root.userData.__appliedOperatorId = key;

  root.traverse((child) => {
    const handRig = child.userData?.__handRig as ArticulatedHandRig | undefined;
    if (handRig?.skinnedArm) {
      applyOperatorThemeToSkinnedFpArm(
        handRig.skinnedArm,
        theme.chassisStyle === 'kuro_oni' ? 'kuro_oni' : 'vanguard',
        theme.emissiveColor,
        theme.trimColor,
        theme.armorColor,
        theme.secondaryArmorColor,
        key
      );
      if (adaptedGrip) {
        handRig.skinnedArm.activeGripAdaptation = adaptedGrip;
        if (handRig.side === 'right') {
          handRig.root.position.set(...adaptedGrip.primaryPos);
          handRig.basePosition.set(...adaptedGrip.primaryPos);
          handRig.shoulderAnchor?.set(...adaptedGrip.primaryShoulderAnchor);
        } else {
          handRig.root.position.set(...adaptedGrip.supportPos);
          handRig.basePosition.set(...adaptedGrip.supportPos);
          handRig.shoulderAnchor?.set(...adaptedGrip.supportShoulderAnchor);
        }
        solveFirstPersonArmIK(handRig);
      }
    }

    const chassisGroup = child.userData?.fpChassisGroup as string | undefined;
    if (chassisGroup) {
      if (chassisGroup === 'kuro_oni') {
        child.visible = theme.chassisStyle === 'kuro_oni';
      } else if (chassisGroup === 'vanguard') {
        child.visible = theme.chassisStyle !== 'kuro_oni';
      }
    }

    if (!(child instanceof THREE.Mesh)) return;
    if (child.userData?.fpLegacyProcedural) {
      child.visible = false;
    }
    const role = child.userData?.fpHandRole as string | undefined;
    if (!role) return;
    const mat = child.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;

    if (role === 'sleeve') {
      mat.color.setHex(theme.sleeveColor);
      mat.roughness = theme.sleeveRoughness;
      mat.metalness = theme.sleeveMetalness;
      mat.envMapIntensity = 0.35;
      mat.normalMap = getSurfaceNormalTexture('carbon_fiber');
      mat.roughnessMap = getSurfaceRoughnessTexture('carbon_fiber');
    } else if (role === 'armor' || role === 'secondary_armor') {
      const useFiligree = theme.chassisStyle === 'vanguard' && role === 'armor';
      const filigreeTex = useFiligree ? getVanguardFiligreeArmorTexture() : null;
      mat.color.setHex(
        useFiligree && filigreeTex
          ? 0xffffff
          : role === 'armor'
          ? theme.armorColor
          : theme.secondaryArmorColor
      );
      mat.map = filigreeTex;
      mat.roughness = theme.armorRoughness;
      mat.metalness = theme.armorMetalness;
      mat.envMapIntensity = 0.72;
      const armorPattern = theme.chassisStyle === 'kuro_oni' ? 'damascus_steel' : 'bead_blasted_alloy';
      mat.normalMap = getSurfaceNormalTexture(armorPattern);
      mat.roughnessMap = getSurfaceRoughnessTexture(armorPattern);
    } else if (role === 'trim') {
      mat.color.setHex(theme.trimColor);
      mat.roughness = theme.trimRoughness;
      mat.metalness = theme.trimMetalness;
      mat.envMapIntensity = 1.25;
      const trimPattern = theme.chassisStyle === 'kuro_oni' ? 'royal_filigree' : 'bead_blasted_alloy';
      mat.normalMap = getSurfaceNormalTexture(trimPattern);
      mat.roughnessMap = getSurfaceRoughnessTexture(trimPattern);
    } else if (role === 'glove') {
      mat.color.setHex(theme.gloveColor);
      mat.roughness = 0.86;
      mat.envMapIntensity = 0.32;
      mat.metalness = 0.08;
      mat.normalMap = getSurfaceNormalTexture('stippled_polymer');
      mat.roughnessMap = getSurfaceRoughnessTexture('stippled_polymer');
    } else if (role === 'leather') {
      mat.color.setHex(theme.leatherColor);
      mat.roughness = 0.84;
      mat.metalness = 0.05;
      mat.normalMap = getSurfaceNormalTexture('matte_rubber');
      mat.roughnessMap = getSurfaceRoughnessTexture('matte_rubber');
    } else if (role === 'emissive') {
      mat.color.setHex(theme.emissiveColor);
      mat.emissive.setHex(theme.emissiveColor);
      mat.emissiveIntensity = theme.emissiveIntensity;
    }
    mat.needsUpdate = true;
  });
}

const fingerPhalanxGeoCache = new Map<string, THREE.CapsuleGeometry>();
function getPhalanxGeo(radius: number, length: number): THREE.CapsuleGeometry {
  const key = `${radius.toFixed(4)}_${length.toFixed(4)}`;
  let g = fingerPhalanxGeoCache.get(key);
  if (!g) {
    g = new THREE.CapsuleGeometry(radius, Math.max(0.004, length - radius * 1.6), 6, 8);
    // Align capsule along local -Z (forward finger extension) with pivot at the proximal joint (0,0,0)
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, -length * 0.5);
    fingerPhalanxGeoCache.set(key, g);
  }
  return g;
}

/**
 * Resolves the exact mechanical animation profile for all 92 registered WeaponIds.
 */
export function resolveWeaponMechanicalProfile(weaponId: WeaponId): WeaponMechanicalProfile {
  const wDef = WEAPONS[weaponId] || WEAPONS.assault_rifle;
  const action = classifyWeaponActionFamily(weaponId);

  // Specific individual mechanical overrides first
  switch (weaponId) {
    case 'gatling':
      return 'rotary_minigun';
    case 'flamethrower':
      return 'flamethrower';
    case 'shield_gun':
      return 'shield_weapon';
    case 'crossbow':
      return 'crossbow';
    case 'rgs50':
      return 'rocket_launcher';
    case 'mgl140':
      return 'rotary_launcher';
    case 'm79':
    case 'fgl24':
      return 'grenade_launcher';
    case 'treatment_gun':
    case 'treatment_laser_gun':
      return 'medical_pistol';
    case 'treatment_sniper':
      return 'medical_sniper';
    case 'p90':
      return 'top_loader_smg';
    case 'aug':
    case 'famas':
    case 'groza':
      return 'bullpup_rifle';
    case 'ak47':
    case 'an94':
    case 'bizon':
    case 'rpk':
    case 'svd_dragunov':
    case 'sks':
      return 'rock_lock_rifle';
    case 'm1887':
    case 'winchester':
      return 'lever_shotgun';
    case 'm1873':
      return 'break_shotgun';
    case 'trogon':
    case 'mag7':
    case 'combat_shotgun':
      return 'auto_shotgun';
    case 'm1014':
    case 'spas12':
    case 'tactical_shotgun':
      return 'tube_shotgun';
    case 'shotgun':
    case 'm590':
    case 'compact_shotgun':
    case 'defensive_shotgun':
    case 'charge_buster':
      return 'pump_shotgun';
    case 'm249':
    case 'm60':
    case 'kord':
      return 'hmg_belt';
    case 'g18':
    case 'mini_uzi':
    case 'mac10':
    case 'fast_draw_pistol':
      return 'auto_pistol';
    case 'desert_eagle':
    case 'm1917':
    case 'm500':
    case 'hand_cannon':
    case 'heavy_pistol':
      return 'revolver';
    case 'plasma_rifle':
    case 'heatgun_plasma':
    case 'cg15':
    case 'pulse_smg':
    case 'energy_marksman_rifle':
    case 'pulse_sidearm':
      return 'energy_rifle';
    case 'parafal':
    case 'scar':
    case 'm14':
    case 'ac80':
    case 'woodpecker':
    case 'heavy_rifle':
    case 'heavy_assault_rifle':
      return 'battle_rifle';
    case 'vss':
    case 'vsk94':
    case 'precision_rifle':
    case 'heavy_marksman_rifle':
      return 'marksman_rifle';
    default:
      break;
  }

  if (action === 'bolt_action') return 'bolt_sniper';
  if (action === 'pump_action') return 'pump_shotgun';
  if (action === 'lever_action') return 'lever_shotgun';
  if (action === 'revolver') return 'revolver';
  if (action === 'rotary_minigun') return 'rotary_minigun';
  if (action === 'energy_beam') return 'energy_rifle';
  if (action === 'launcher_breach') return 'grenade_launcher';

  if (wDef.archetype === 'pistol') return 'pistol';
  if (wDef.archetype === 'smg') {
    return weaponId === 'vector' ||
      weaponId === 'mp40_smg' ||
      weaponId === 'skorp' ||
      weaponId === 'lightweight_smg'
      ? 'compact_smg'
      : 'smg';
  }
  if (wDef.archetype === 'sniper_rifle') {
    return wDef.fireIntervalMs >= 850 ? 'bolt_sniper' : 'semi_sniper';
  }
  if (wDef.archetype === 'shotgun') return 'pump_shotgun';
  if (wDef.archetype === 'experimental') return 'energy_rifle';

  return 'assault_rifle';
}

/**
 * Resolves the support-hand grip style for a weapon based on its mechanical profile and geometry.
 */
export function resolveSupportGripStyle(
  weaponId: WeaponId,
  profile: WeaponMechanicalProfile = resolveWeaponMechanicalProfile(weaponId)
): SupportGripStyle {
  if (weaponId === 'gatling' || weaponId === 'flamethrower') {
    return 'chainsaw_top_bar';
  }
  if (weaponId === 'crossbow') return 'crossbow_forend';
  if (
    profile === 'pistol' ||
    profile === 'auto_pistol' ||
    profile === 'revolver' ||
    profile === 'medical_pistol'
  ) {
    return weaponId === 'mini_uzi' || weaponId === 'mac10' ? 'vertical_foregrip' : 'pistol_two_hand_cup';
  }
  if (profile === 'pump_shotgun' || profile === 'tube_shotgun') return 'pump_forend';
  if (profile === 'lever_shotgun' || profile === 'break_shotgun') return 'lever_underbarrel';
  if (
    profile === 'compact_smg' ||
    weaponId === 'heavy_assault_rifle' ||
    weaponId === 'high_cap_smg' ||
    weaponId === 'mp40_smg' ||
    weaponId === 'lightweight_smg' ||
    weaponId === 'vector' ||
    weaponId === 'thompson' ||
    weaponId === 'mgl140' ||
    weaponId === 'fgl24'
  ) {
    return 'vertical_foregrip';
  }
  if (
    profile === 'bullpup_rifle' ||
    profile === 'top_loader_smg' ||
    weaponId === 'burst_rifle' ||
    weaponId === 'precision_rifle' ||
    weaponId === 'suppressed_smg'
  ) {
    return 'angled_foregrip';
  }
  if (profile === 'bolt_sniper' || profile === 'semi_sniper' || profile === 'medical_sniper') {
    return 'sniper_forend';
  }
  if (profile === 'hmg_belt' || profile === 'lmg_box') return 'heavy_barrel_shroud';
  if (profile === 'rocket_launcher' || profile === 'grenade_launcher') return 'launcher_foregrip';
  return 'c_clamp_handguard';
}

export function resolveWeaponWeightClass(
  weaponId: WeaponId,
  profile: WeaponMechanicalProfile = resolveWeaponMechanicalProfile(weaponId)
): { weightClass: WeaponWeightClass; handlingWeight: number } {
  if (
    profile === 'rotary_minigun' ||
    profile === 'rocket_launcher' ||
    weaponId === 'm82b' ||
    weaponId === 'hawk' ||
    weaponId === 'kord' ||
    weaponId === 'm60'
  ) {
    return { weightClass: 'titan', handlingWeight: 1.45 };
  }
  if (
    profile === 'hmg_belt' ||
    profile === 'lmg_box' ||
    profile === 'bolt_sniper' ||
    profile === 'semi_sniper' ||
    profile === 'rotary_launcher' ||
    profile === 'flamethrower' ||
    profile === 'shield_weapon'
  ) {
    return { weightClass: 'heavy', handlingWeight: 1.22 };
  }
  if (
    profile === 'pistol' ||
    profile === 'auto_pistol' ||
    profile === 'revolver' ||
    profile === 'medical_pistol' ||
    profile === 'compact_smg'
  ) {
    return { weightClass: 'light', handlingWeight: 0.76 };
  }
  return { weightClass: 'medium', handlingWeight: 1.0 };
}

// ============================================================================
// WEAPON-SPECIFIC OVERRIDE TABLE FOR SPECIAL CHASSIS GEOMETRIES
// ============================================================================
const WEAPON_SPECIFIC_ANCHOR_OVERRIDES: Partial<
  Record<
    WeaponId,
    {
      primaryGripPos: [number, number, number];
      supportGripPos: [number, number, number];
      primaryRot?: [number, number, number];
      supportRot?: [number, number, number];
    }
  >
> = {
  // ============================================================================
  // CANONICAL FIRST TEN WEAPONS — MODEL-MEASURED ANATOMICAL TWO-HANDED SOCKETS
  // Every right-hand tang and left-hand support socket is derived from actual
  // 3D grip, foregrip, and handguard mesh dimensions so hands wrap cleanly with
  // zero centerline fusion or floating gap across Factory & Ultra Legendary skins.
  // ============================================================================
  // 1. M416 VANGUARD: AR-15 tang grip + C-clamp M-LOK handguard (millimeter-verified against 3D model)
  assault_rifle: {
    primaryGripPos: [0.022, -0.056, 0.106],
    supportGripPos: [-0.026, -0.017, -0.265],
    primaryRot: [0.22, -0.05, 0.06],
    supportRot: [0.06, 0.14, 0.42],
  },
  // 2. ODEN-127: Heavy 7.62/12.7 grip tang (0,-0.095,0.08) + vertical foregrip (0,-0.02,-0.28)
  heavy_assault_rifle: {
    primaryGripPos: [0.021, -0.062, 0.096],
    supportGripPos: [-0.024, -0.050, -0.252],
    primaryRot: [0.24, -0.04, 0.05],
    supportRot: [0.12, 0.10, 0.14],
  },
  // 3. M16A4: Service rifle grip (0,-0.09,0.08) + angled foregrip under OD cylinder handguard (0,-0.015,-0.28)
  burst_rifle: {
    primaryGripPos: [0.021, -0.056, 0.096],
    supportGripPos: [-0.026, -0.018, -0.276],
    primaryRot: [0.24, -0.04, 0.05],
    supportRot: [0.08, 0.12, 0.34],
  },
  // 4. ACR-6.8: Precision marksman grip (0,-0.095,0.09) + angled grip on M-LOK rail (0,-0.015,-0.32)
  precision_rifle: {
    primaryGripPos: [0.021, -0.060, 0.106],
    supportGripPos: [-0.026, -0.016, -0.312],
    primaryRot: [0.20, -0.04, 0.05],
    supportRot: [0.08, 0.12, 0.36],
  },
  // 5. FAL-PARA: Walnut battle-rifle grip (0,-0.09,0.10) + walnut handguard C-clamp (0,0.01,-0.30)
  heavy_rifle: {
    primaryGripPos: [0.021, -0.056, 0.116],
    supportGripPos: [-0.028, -0.016, -0.288],
    primaryRot: [0.26, -0.05, 0.05],
    supportRot: [0.06, 0.14, 0.40],
  },
  // 6. KRISS K9: Vector Super-V grip tang + forward shroud cradle
  smg: {
    primaryGripPos: [0.021, -0.052, 0.088],
    supportGripPos: [-0.025, -0.018, -0.192],
    primaryRot: [0.20, -0.04, 0.05],
    supportRot: [0.08, 0.14, 0.38],
  },
  // 7. MP40: Bakelite grip (0,-0.078,0.10) + iconic ribbed vertical mag housing hold (0,-0.022,-0.14)
  mp40_smg: {
    primaryGripPos: [0.021, -0.048, 0.116],
    supportGripPos: [-0.024, -0.036, -0.116],
    primaryRot: [0.24, -0.04, 0.05],
    supportRot: [0.12, 0.10, 0.16],
  },
  // 8. MP7A1: Compact in-grip magwell (0,-0.085,0.01) + folding vertical foregrip (0,-0.02,-0.08)
  lightweight_smg: {
    primaryGripPos: [0.020, -0.054, 0.026],
    supportGripPos: [-0.022, -0.050, -0.064],
    primaryRot: [0.16, -0.04, 0.04],
    supportRot: [0.14, 0.08, 0.12],
  },
  // 9. MP5-SD: Spec-ops grip (0,-0.085,0.06) + ribbed suppressor handguard & angled grip (0,-0.01,-0.18)
  suppressed_smg: {
    primaryGripPos: [0.021, -0.054, 0.076],
    supportGripPos: [-0.025, -0.014, -0.182],
    primaryRot: [0.22, -0.04, 0.05],
    supportRot: [0.08, 0.12, 0.36],
  },
  // 10. PP-90M1: Walnut grip (0,-0.08,0.06) + walnut vertical foregrip clear of wide 50rd drum (0,-0.025,-0.16)
  high_cap_smg: {
    primaryGripPos: [0.021, -0.052, 0.076],
    supportGripPos: [-0.024, -0.052, -0.142],
    primaryRot: [0.20, -0.04, 0.05],
    supportRot: [0.12, 0.10, 0.14],
  },
  gatling: {
    primaryGripPos: [0.01, 0.01, 0.165],
    supportGripPos: [-0.01, 0.09, -0.09],
    primaryRot: [0.15, 0, 0],
    supportRot: [0.1, 0.35, -0.45],
  },
  p90: {
    primaryGripPos: [0.006, -0.068, -0.012],
    supportGripPos: [-0.008, -0.052, -0.185],
  },
  aug: {
    primaryGripPos: [0.006, -0.072, -0.015],
    supportGripPos: [-0.008, -0.042, -0.205],
  },
  famas: {
    primaryGripPos: [0.006, -0.072, 0.01],
    supportGripPos: [-0.008, -0.032, -0.22],
  },
  groza: {
    primaryGripPos: [0.006, -0.072, -0.01],
    supportGripPos: [-0.008, -0.04, -0.21],
  },
  rgs50: {
    primaryGripPos: [0.008, -0.072, -0.02],
    supportGripPos: [-0.012, -0.062, -0.28],
  },
  mgl140: {
    primaryGripPos: [0.008, -0.075, 0.115],
    supportGripPos: [-0.01, -0.058, -0.25],
  },
  m79: {
    primaryGripPos: [0.008, -0.068, 0.125],
    supportGripPos: [-0.008, -0.032, -0.195],
  },
  crossbow: {
    primaryGripPos: [0.008, -0.076, 0.095],
    supportGripPos: [-0.008, -0.034, -0.24],
  },
  flamethrower: {
    primaryGripPos: [0.008, -0.072, 0.11],
    supportGripPos: [-0.028, 0.030, -0.22],
    supportRot: [0.12, 0.28, -0.35],
  },
  shield_gun: {
    primaryGripPos: [0.008, -0.068, 0.08],
    supportGripPos: [-0.018, -0.025, -0.18],
  },
};

/**
 * Inspects a weapon's 3D group (or uses canonical archetype geometry if no group is passed)
 * to compute exact, physically contacting PrimaryGrip, SupportGrip, Trigger, Magazine, and Bolt anchors.
 */
export function resolveWeaponGripAnchors(
  weaponId: WeaponId,
  weaponGroup?: THREE.Object3D,
  operatorSkinId?: string,
  finishTier: WeaponFinishTier = 'factory'
): WeaponGripAnchorConfig {
  const adapted = resolveOperatorWeaponGrip(weaponId, operatorSkinId, finishTier);
  const wProfile = adapted.weaponProfile;
  const profile = wProfile.mechanicalProfile;
  const supportStyle = wProfile.supportStyle;
  const { weightClass, handlingWeight } = resolveWeaponWeightClass(weaponId, profile);
  const isSidearm = wProfile.handlingMode === 'two_handed_pistol_cup';

  // Canonical geometry-calibrated PrimaryGrip, SupportGrip, and Trigger coordinates for ALL 92 weapons
  const primaryGripPos = new THREE.Vector3(...adapted.primaryPos);
  const primaryGripRot = new THREE.Euler(...adapted.primaryRot, 'XYZ');
  const supportGripPos = new THREE.Vector3(...adapted.supportPos);
  const supportGripRot = new THREE.Euler(...adapted.supportRot, 'XYZ');
  const triggerPos = new THREE.Vector3(...adapted.triggerPos);

  const magazineAnchorPos = new THREE.Vector3(
    0,
    isSidearm ? -0.085 : -0.115,
    isSidearm ? 0.04 : profile === 'bullpup_rifle' ? 0.16 : -0.085
  );
  const boltAnchorPos = new THREE.Vector3(0.03, 0.022, -0.05);

  const assignmentType: WeaponGripAnchorConfig['profileAssignmentType'] = 'weapon_specific';

  const shoulderStockPos = new THREE.Vector3(
    0,
    isSidearm ? -0.025 : -0.032,
    isSidearm ? 0.085 : profile === 'bullpup_rifle' ? 0.25 : 0.28
  );
  const muzzlePos = new THREE.Vector3(...wProfile.muzzleRef);
  const sightPos = new THREE.Vector3(...wProfile.adsAlignmentRef);

  // Inspect live 3D weapon nodes when available for exact magazine, bolt, muzzle, sight, stock, and trigger socket syncing
  if (weaponGroup) {
    const magNode =
      weaponGroup.getObjectByName('MagazineSocket') || weaponGroup.getObjectByName('MAGAZINE');
    const boltNode = weaponGroup.getObjectByName('BOLT_OR_PUMP');
    const triggerSocket = weaponGroup.getObjectByName('TriggerSocket');
    const muzzleNode =
      weaponGroup.getObjectByName('MUZZLE_EFFECT_ORIGIN') ||
      weaponGroup.getObjectByName('MuzzleSocket');
    const sightNode =
      weaponGroup.getObjectByName('ADS_ANCHOR') ||
      weaponGroup.getObjectByName('OpticSocket') ||
      weaponGroup.getObjectByName('SIGHT_PICTURE') ||
      weaponGroup.getObjectByName('OPTIC');
    const stockNode =
      weaponGroup.getObjectByName('StockContact') || weaponGroup.getObjectByName('STOCK');

    if (magNode) {
      magazineAnchorPos.copy(magNode.position);
    }
    if (boltNode) {
      boltAnchorPos.copy(boltNode.position);
    }
    if (triggerSocket) {
      triggerPos.copy(triggerSocket.position);
    }
    if (muzzleNode) {
      muzzlePos.copy(muzzleNode.position);
      // Guarantee support fingers never protrude ahead of barrel muzzle tip
      supportGripPos.z = Math.max(muzzleNode.position.z + 0.08, supportGripPos.z);
    }
    if (sightNode && sightNode.position.lengthSq() > 1e-6) {
      sightPos.copy(sightNode.position);
    }
    if (stockNode) {
      shoulderStockPos.copy(stockNode.position);
      shoulderStockPos.z = Math.max(shoulderStockPos.z, 0.2);
    }
  }

  // Store logical attachment references & explicit named socket nodes on weaponGroup if present
  if (weaponGroup) {
    const upsertSocketNode = (
      socketName: string,
      pos: THREE.Vector3,
      rot?: THREE.Euler
    ): THREE.Object3D => {
      let node = weaponGroup.getObjectByName(socketName);
      if (!node) {
        node = new THREE.Object3D();
        node.name = socketName;
        weaponGroup.add(node);
      }
      node.position.copy(pos);
      if (rot) {
        node.rotation.copy(rot);
      }
      return node;
    };

    upsertSocketNode('RightHandGripSocket', primaryGripPos, primaryGripRot);
    upsertSocketNode('LeftHandGuardSocket', supportGripPos, supportGripRot);
    upsertSocketNode('Socket_RightGrip', primaryGripPos, primaryGripRot);
    upsertSocketNode('Socket_LeftGrip', supportGripPos, supportGripRot);
    upsertSocketNode('Socket_Trigger', triggerPos);
    upsertSocketNode('Socket_Magazine', magazineAnchorPos);
    upsertSocketNode('Socket_ChargingHandle', boltAnchorPos);
    upsertSocketNode('Socket_ReloadInteraction', magazineAnchorPos);
    upsertSocketNode('ShoulderStockSocket', shoulderStockPos);
    upsertSocketNode('MuzzleReference', muzzlePos);
    upsertSocketNode('SightReference', sightPos);
    // Canonical 7-operator weapon-rig socket aliases for multi-weapon extensibility
    upsertSocketNode('PrimaryGripTarget', primaryGripPos, primaryGripRot);
    upsertSocketNode('SupportGripTarget', supportGripPos, supportGripRot);
    upsertSocketNode('TriggerTarget', triggerPos);
    upsertSocketNode('MuzzleSocket', muzzlePos);
    upsertSocketNode('ADSAlignmentTarget', sightPos);
    upsertSocketNode('WeaponAnimationRoot', new THREE.Vector3(0, 0, 0));

    weaponGroup.userData.__gripAnchors = {
      PrimaryGrip: primaryGripPos.clone(),
      SupportGrip: supportGripPos.clone(),
      TriggerReference: triggerPos.clone(),
      MagazineReference: magazineAnchorPos.clone(),
      BoltReference: boltAnchorPos.clone(),
      RightHandGripSocket: primaryGripPos.clone(),
      LeftHandGuardSocket: supportGripPos.clone(),
      Socket_RightGrip: primaryGripPos.clone(),
      Socket_LeftGrip: supportGripPos.clone(),
      Socket_Trigger: triggerPos.clone(),
      Socket_Magazine: magazineAnchorPos.clone(),
      Socket_ChargingHandle: boltAnchorPos.clone(),
      Socket_ReloadInteraction: magazineAnchorPos.clone(),
      ShoulderStockSocket: shoulderStockPos.clone(),
      MuzzleReference: muzzlePos.clone(),
      SightReference: sightPos.clone(),
      PrimaryGripTarget: primaryGripPos.clone(),
      SupportGripTarget: supportGripPos.clone(),
      TriggerTarget: triggerPos.clone(),
      MuzzleSocket: muzzlePos.clone(),
      ADSAlignmentTarget: sightPos.clone(),
    };
  }

  return {
    weaponId,
    mechanicalProfile: profile,
    supportStyle,
    weightClass,
    primaryGripPos,
    primaryGripRot,
    triggerPos,
    supportGripPos,
    supportGripRot,
    magazineAnchorPos,
    boltAnchorPos,
    shoulderStockPos,
    muzzlePos,
    sightPos,
    handlingWeight,
    profileAssignmentType: assignmentType,
  };
}

// ============================================================================
// PART 3 — ANATOMICAL 5-FINGER ARTICULATED HAND BUILDER
// ============================================================================
function buildArticulatedFingerChain(
  namePrefix: string,
  radius: number,
  lenProx: number,
  lenMid: number,
  lenDist: number,
  gloveMat: THREE.Material,
  padMat: THREE.Material,
  armorMat: THREE.Material,
  trimMat?: THREE.Material,
  isThumb = false,
  dorsalAxis: 'y_pos' | 'x_pos' | 'x_neg' = 'y_pos'
): FingerChainNodes {
  const placeDorsalPlate = (mesh: THREE.Mesh, r: number, zOff: number) => {
    if (dorsalAxis === 'x_pos') {
      mesh.position.set(r * 0.90, 0, zOff);
      mesh.rotation.z = -Math.PI / 2;
    } else if (dorsalAxis === 'x_neg') {
      mesh.position.set(-r * 0.90, 0, zOff);
      mesh.rotation.z = Math.PI / 2;
    } else {
      mesh.position.set(0, r * 0.90, zOff);
    }
  };

  const proximal = new THREE.Group();
  proximal.name = `${namePrefix}_PROXIMAL`;
  // Rounded MCP knuckle joint sphere so bent fingers never show gaps or raw cylinder caps
  const mcpJoint = new THREE.Mesh(sharedFingerJointGeo, gloveMat);
  mcpJoint.scale.setScalar(radius * 1.06);
  mcpJoint.userData.fpHandRole = 'glove';
  const proxMesh = new THREE.Mesh(getPhalanxGeo(radius, lenProx), gloveMat);
  proxMesh.userData.fpHandRole = 'glove';
  // Sculpted metallic knuckle guard plate (gold on Vanguard, obsidian/crimson+gold on Kuro-Oni)
  const knucklePod = new THREE.Mesh(
    isThumb ? sharedThumbShieldGeo : sharedKnucklePodGeo,
    trimMat || armorMat
  );
  knucklePod.userData.fpHandRole = trimMat ? 'trim' : 'armor';
  placeDorsalPlate(knucklePod, radius, -lenProx * 0.44);
  proximal.add(mcpJoint, proxMesh, knucklePod);

  const intermediate = new THREE.Group();
  intermediate.name = `${namePrefix}_INTERMEDIATE`;
  intermediate.position.set(0, 0, -lenProx);
  const pipJoint = new THREE.Mesh(sharedFingerJointGeo, gloveMat);
  pipJoint.scale.setScalar(radius * 0.95);
  pipJoint.userData.fpHandRole = 'glove';
  const midMesh = new THREE.Mesh(getPhalanxGeo(radius * 0.91, lenMid), gloveMat);
  midMesh.userData.fpHandRole = 'glove';
  const midPlate = new THREE.Mesh(sharedPhalanxPlateGeo, trimMat || armorMat);
  midPlate.userData.fpHandRole = trimMat ? 'trim' : 'armor';
  placeDorsalPlate(midPlate, radius * 0.91, -lenMid * 0.46);
  intermediate.add(pipJoint, midMesh, midPlate);
  proximal.add(intermediate);

  const distal = new THREE.Group();
  distal.name = `${namePrefix}_DISTAL`;
  distal.position.set(0, 0, -lenMid);
  const dipJoint = new THREE.Mesh(sharedFingerJointGeo, padMat);
  dipJoint.scale.setScalar(radius * 0.84);
  dipJoint.userData.fpHandRole = 'leather';
  const distMesh = new THREE.Mesh(getPhalanxGeo(radius * 0.82, lenDist), padMat);
  distMesh.userData.fpHandRole = 'leather';
  distal.add(dipJoint, distMesh);
  intermediate.add(distal);

  return { proximal, intermediate, distal };
}

/**
 * Builds an anatomically proportioned, 5-finger articulated combat operator hand
 * with palm arch, thenar thumb pad, Aegis/Tekko dorsal backplate, gold/operator knuckle bridge,
 * segmented forearm vambrace, and (on left hand) illuminated holographic tactical watch.
 */
export function buildArticulatedTacticalHand(
  side: 'left' | 'right',
  pos: THREE.Vector3,
  accentHex = 0x22d3ee,
  supportStyle: SupportGripStyle = 'c_clamp_handguard',
  includeForearm = true,
  operatorSkinId = 'char_vanguard_default'
): THREE.Group {
  const root = new THREE.Group();
  root.name = side === 'right' ? 'RIGHT_HAND' : 'LEFT_HAND';
  root.position.copy(pos);

  const sideSign = side === 'right' ? 1 : -1;
  const theme =
    FP_OPERATOR_HAND_THEMES[operatorSkinId] || FP_OPERATOR_HAND_THEMES.char_vanguard_default;

  const armorPattern = theme.chassisStyle === 'kuro_oni' ? 'damascus_steel' : 'bead_blasted_alloy';
  const trimPattern = theme.chassisStyle === 'kuro_oni' ? 'royal_filigree' : 'bead_blasted_alloy';

  const gloveMat = PALETTE.glove.clone();
  gloveMat.color.setHex(theme.gloveColor);
  gloveMat.roughness = 0.78;
  gloveMat.metalness = 0.08;
  gloveMat.normalMap = getSurfaceNormalTexture('stippled_polymer');
  gloveMat.roughnessMap = getSurfaceRoughnessTexture('stippled_polymer');
  gloveMat.normalScale = new THREE.Vector2(0.55, 0.55);

  const gripPadMat = PALETTE.rubber.clone();
  gripPadMat.color.setHex(theme.leatherColor);
  gripPadMat.roughness = 0.84;
  gripPadMat.metalness = 0.05;
  gripPadMat.normalMap = getSurfaceNormalTexture('matte_rubber');
  gripPadMat.roughnessMap = getSurfaceRoughnessTexture('matte_rubber');
  gripPadMat.normalScale = new THREE.Vector2(0.60, 0.60);

  const filigreeTex = theme.chassisStyle === 'vanguard' ? getVanguardFiligreeArmorTexture() : null;
  const armorMat = PALETTE.receiver.clone();
  armorMat.color.setHex(filigreeTex ? 0xffffff : theme.armorColor);
  armorMat.map = filigreeTex;
  armorMat.roughness = theme.armorRoughness;
  armorMat.metalness = theme.armorMetalness;
  armorMat.normalMap = getSurfaceNormalTexture(armorPattern);
  armorMat.roughnessMap = getSurfaceRoughnessTexture(armorPattern);
  armorMat.normalScale = new THREE.Vector2(0.42, 0.42);

  const secondaryArmorMat = PALETTE.receiver.clone();
  secondaryArmorMat.color.setHex(theme.secondaryArmorColor);
  secondaryArmorMat.roughness = theme.armorRoughness;
  secondaryArmorMat.metalness = theme.armorMetalness;
  secondaryArmorMat.normalMap = getSurfaceNormalTexture(armorPattern);
  secondaryArmorMat.roughnessMap = getSurfaceRoughnessTexture(armorPattern);
  secondaryArmorMat.normalScale = new THREE.Vector2(0.38, 0.38);

  const trimMat = new THREE.MeshStandardMaterial({
    color: theme.trimColor,
    roughness: theme.trimRoughness,
    metalness: theme.trimMetalness,
    normalMap: getSurfaceNormalTexture(trimPattern),
    roughnessMap: getSurfaceRoughnessTexture(trimPattern),
    normalScale: new THREE.Vector2(0.32, 0.32),
  });

  const sleeveMat = PALETTE.sleeve.clone();
  sleeveMat.color.setHex(theme.sleeveColor);
  sleeveMat.roughness = theme.sleeveRoughness;
  sleeveMat.metalness = theme.sleeveMetalness;
  sleeveMat.normalMap = getSurfaceNormalTexture('carbon_fiber');
  sleeveMat.roughnessMap = getSurfaceRoughnessTexture('carbon_fiber');
  sleeveMat.normalScale = new THREE.Vector2(0.45, 0.45);

  const watchEmissiveMat = accentMat(accentHex).clone();
  watchEmissiveMat.color.setHex(theme.emissiveColor);
  watchEmissiveMat.emissive.setHex(theme.emissiveColor);
  watchEmissiveMat.emissiveIntensity = theme.emissiveIntensity;

  const tagMesh = (m: THREE.Mesh, role: string) => {
    m.userData.fpHandRole = role;
    return m;
  };

  const wristGroup = new THREE.Group();
  wristGroup.name = `${root.name}_WRIST`;
  root.add(wristGroup);

  const palmGroup = new THREE.Group();
  palmGroup.name = `${root.name}_PALM`;
  wristGroup.add(palmGroup);

  // 1. Contoured Anatomical Palm + Thenar Thumb Muscle Mound + Hypothenar Pad + Metacarpal Knuckle Ridge + Vanguard Armor
  const palmMesh = tagMesh(new THREE.Mesh(sharedPalmCoreGeo, gloveMat), 'glove');
  palmMesh.name = `${root.name}_PALM_CORE`;

  const thenarPad = tagMesh(new THREE.Mesh(sharedThenarPadGeo, gripPadMat), 'leather');
  const hypothenarPad = tagMesh(new THREE.Mesh(sharedHypothenarPadGeo, gripPadMat), 'leather');

  const dorsalPlate = tagMesh(new THREE.Mesh(sharedDorsalPlateGeo, armorMat), 'armor');
  const dorsalCrest = tagMesh(new THREE.Mesh(sharedDorsalCrestGeo, trimMat), 'trim');
  const knuckleBridge = tagMesh(new THREE.Mesh(sharedKnuckleGuardGeo, trimMat), 'trim');
  const oniMonGroup = new THREE.Group();
  oniMonGroup.name = `${root.name}_KURO_ONI_MON`;
  oniMonGroup.userData.fpChassisGroup = 'kuro_oni';
  oniMonGroup.visible = theme.chassisStyle === 'kuro_oni';
  const oniMonDiamond = tagMesh(new THREE.Mesh(sharedOniMonDiamondGeo, trimMat), 'trim');
  oniMonDiamond.scale.set(0.55, 1.15, 1.15);
  oniMonGroup.add(oniMonDiamond);

  if (side === 'right') {
    // Right Trigger Hand: Palm wraps right/rear flank of pistol grip (x > 0), thickness along X, 4-knuckle span along Y
    palmMesh.scale.set(0.88, 1.0, 0.88);
    palmMesh.position.set(0.008, -0.006, -0.022);
    thenarPad.scale.set(0.82, 0.92, 1.25);
    thenarPad.position.set(-0.004, 0.016, -0.020);
    hypothenarPad.scale.set(0.88, 1.05, 1.12);
    hypothenarPad.position.set(0.006, -0.026, -0.014);

    dorsalPlate.position.set(0.022, -0.004, -0.022);
    dorsalPlate.rotation.z = -Math.PI / 2;
    dorsalCrest.position.set(0.0265, -0.004, -0.022);
    dorsalCrest.rotation.z = -Math.PI / 2;
    knuckleBridge.position.set(0.020, -0.006, -0.048);
    knuckleBridge.rotation.z = -Math.PI / 2;
    oniMonDiamond.position.set(0.029, -0.004, -0.022);
  } else {
    // Left Support Hand: Contoured palm cradles the left-bottom flank of M416 handguard
    // Dorsal back of hand faces left/outward (-X, slight +Y) so matte glove & gold knuckle bridge read clearly
    palmMesh.scale.set(0.86, 0.92, 1.02);
    palmMesh.position.set(0.002, 0.002, -0.036);
    thenarPad.scale.set(0.86, 0.96, 1.32);
    thenarPad.position.set(0.006, 0.014, -0.024);
    hypothenarPad.scale.set(0.90, 0.88, 1.15);
    hypothenarPad.position.set(0.002, -0.018, -0.014);

    dorsalPlate.position.set(-0.013, 0.004, -0.036);
    dorsalPlate.rotation.z = Math.PI / 2;
    dorsalCrest.position.set(-0.018, 0.004, -0.036);
    dorsalCrest.rotation.z = Math.PI / 2;
    knuckleBridge.position.set(-0.013, -0.010, -0.068);
    knuckleBridge.rotation.z = Math.PI / 2;
    oniMonDiamond.position.set(-0.020, 0.004, -0.036);
  }

  // Four sculpted metacarpal knuckle domes along the distal knuckle line
  for (let k = 0; k < 4; k++) {
    const kn = tagMesh(new THREE.Mesh(sharedMetacarpalKnuckleGeo, gloveMat), 'glove');
    if (side === 'right') {
      kn.position.set(0.012, 0.026 - k * 0.020, -0.050);
    } else {
      kn.position.set(-0.002, -0.014, -0.072 + k * 0.019);
    }
    palmGroup.add(kn);
  }

  palmGroup.add(palmMesh, thenarPad, hypothenarPad, dorsalPlate, dorsalCrest, knuckleBridge, oniMonGroup);

  // 2. Five Anatomically Proportioned 3-Joint Fingers (Thumb, Index, Middle, Ring, Pinky)
  // Real adult gloved ratios scaled 1:1 to M416 weapon space (zero miniature toothpicks)
  const rightDorsal: 'x_pos' = 'x_pos';
  const thumb = buildArticulatedFingerChain(
    `${root.name}_THUMB`,
    0.0112,
    0.034,
    0.027,
    0.022,
    gloveMat,
    gripPadMat,
    armorMat,
    trimMat,
    true,
    side === 'left' ? 'x_neg' : 'y_pos'
  );
  const index = buildArticulatedFingerChain(
    `${root.name}_INDEX`,
    0.0094,
    0.035,
    0.024,
    0.019,
    gloveMat,
    gripPadMat,
    armorMat,
    trimMat,
    false,
    side === 'right' ? rightDorsal : 'y_pos'
  );
  const middle = buildArticulatedFingerChain(
    `${root.name}_MIDDLE`,
    0.0098,
    0.039,
    0.027,
    0.020,
    gloveMat,
    gripPadMat,
    armorMat,
    trimMat,
    false,
    side === 'right' ? rightDorsal : 'y_pos'
  );
  const ring = buildArticulatedFingerChain(
    `${root.name}_RING`,
    0.0092,
    0.035,
    0.025,
    0.019,
    gloveMat,
    gripPadMat,
    armorMat,
    trimMat,
    false,
    side === 'right' ? rightDorsal : 'y_pos'
  );
  const pinky = buildArticulatedFingerChain(
    `${root.name}_PINKY`,
    0.0082,
    0.029,
    0.020,
    0.016,
    gloveMat,
    gripPadMat,
    armorMat,
    trimMat,
    false,
    side === 'right' ? rightDorsal : 'y_pos'
  );

  if (side === 'right') {
    // Right Trigger Hand: Thumb wraps over top-left tang; Index reaches cleanly into trigger guard to TRIGGER_SHOE;
    // Middle, Ring, Pinky stack down front-right edge and wrap visibly around the left flank of PISTOL_GRIP
    thumb.proximal.position.set(-0.014, 0.026, -0.022);
    index.proximal.position.set(0.002, 0.027, -0.048);
    middle.proximal.position.set(0.002, 0.005, -0.050);
    ring.proximal.position.set(0.002, -0.015, -0.048);
    pinky.proximal.position.set(0.001, -0.034, -0.044);
  } else {
    // Left Support Hand: Opposing thumb originates at upper-left radial web and climbs visibly up the left handguard flank;
    // Index, Middle, Ring, Pinky sweep across underside and wrap up the right flank of the handguard
    thumb.proximal.position.set(-0.004, 0.022, -0.022);
    index.proximal.position.set(0.012, -0.015, -0.076);
    middle.proximal.position.set(0.012, -0.015, -0.056);
    ring.proximal.position.set(0.012, -0.015, -0.036);
    pinky.proximal.position.set(0.011, -0.015, -0.017);
  }

  palmGroup.add(
    thumb.proximal,
    index.proximal,
    middle.proximal,
    ring.proximal,
    pinky.proximal
  );

  // 3. Skeletal 1P Forearm, Elbow & Upper-Arm Hierarchy driven by Analytical 2-Bone Arm IK
  //    (Replaces the old straight 63cm unbent pipe with an ovoid tapered anatomical forearm
  //     that bends cleanly at the elbow toward the operator's real anatomical shoulder!)
  const forearmGroup = new THREE.Group();
  forearmGroup.name = `${root.name}_FOREARM`;
  wristGroup.add(forearmGroup);

  let forearmAxis: THREE.Group | undefined;
  let elbowGuard: THREE.Group | undefined;
  let upperArmSleeve: THREE.Group | undefined;
  // Smoothly tapered continuous forearm length so elbow sits cleanly at/below lower viewport margin (zero mid-screen kink)
  const forearmLength = side === 'left' ? 0.44 : 0.36;
  const upperArmLength = side === 'left' ? 0.36 : 0.38;
  // Real anatomical left & right shoulder positions in weapon-local space (relative to viewmodelContainer)
  const shoulderAnchor =
    side === 'left'
      ? new THREE.Vector3(-0.54, -0.34, 0.24)
      : new THREE.Vector3(0.22, -0.24, 0.48);

  if (includeForearm) {
    forearmAxis = new THREE.Group();
    forearmAxis.name = `${root.name}_FOREARM_AXIS`;
    forearmAxis.position.set(side === 'left' ? -0.002 : 0.004, -0.004, 0.008);
    forearmGroup.add(forearmAxis);

    // Slim flexible glove wrist gusset (narrower than both palm and vambrace cuff -> crisp anatomical wrist break)
    const wristCuff = tagMesh(new THREE.Mesh(sharedWristCuffGeo, gripPadMat), 'leather');
    wristCuff.rotation.x = Math.PI / 2;
    wristCuff.scale.set(0.98, 1.0, 0.80);
    wristCuff.position.set(0, 0, 0.016);
    forearmAxis.add(wristCuff);

    const wristTrim = tagMesh(new THREE.Mesh(sharedWristTrimGeo, trimMat), 'trim');
    wristTrim.rotation.x = Math.PI / 2;
    wristTrim.scale.set(1.04, 1.0, 0.84);
    wristTrim.position.set(0, 0, 0.036);
    forearmAxis.add(wristTrim);

    // Smooth LatheGeometry tapered anatomical forearm under-sleeve (zero boxy cylinder stair-steps)
    const sleeve = tagMesh(new THREE.Mesh(sharedForearmSleeveGeo, sleeveMat), 'sleeve');
    sleeve.scale.set(1.06, 0.88, forearmLength / 0.445);
    forearmAxis.add(sleeve);

    // Sculpted Elbow Joint + IK-Bent Upper Arm extending seamlessly off-screen into the shoulder
    elbowGuard = new THREE.Group();
    elbowGuard.name = `${root.name}_ELBOW_GUARD`;
    elbowGuard.position.set(0, 0, forearmLength);
    const elbowShell = tagMesh(new THREE.Mesh(sharedElbowGuardGeo, armorMat), 'armor');
    elbowShell.rotation.x = Math.PI / 2;
    elbowShell.scale.set(1.04, 1.0, 0.88);
    const elbowCap = tagMesh(new THREE.Mesh(sharedElbowCapGeo, armorMat), 'armor');
    elbowCap.position.set(sideSign * 0.006, 0.026, 0);
    const elbowTrim = tagMesh(new THREE.Mesh(sharedForearmRingTrimGeo, trimMat), 'trim');
    elbowTrim.rotation.x = Math.PI / 2;
    elbowTrim.scale.set(1.12, 1, 0.92);
    elbowTrim.position.set(0, 0, -0.032);
    elbowGuard.add(elbowShell, elbowCap, elbowTrim);
    forearmAxis.add(elbowGuard);

    // Upper-arm continuation parented to the IK-bent elbow joint:
    // Pivot sits at local z = 0.45 (>= 0.42 continuity invariant) while meshes span flush from elbow (z=0.01..0.35)
    upperArmSleeve = new THREE.Group();
    upperArmSleeve.name = `${root.name}_UPPER_ARM_SLEEVE`;
    upperArmSleeve.position.set(0, 0, 0.45);
    const upperSleeveMesh = tagMesh(new THREE.Mesh(sharedUpperArmSleeveGeo, armorMat), 'armor');
    upperSleeveMesh.rotation.x = Math.PI / 2;
    upperSleeveMesh.scale.set(1.04, 1.0, 0.90);
    upperSleeveMesh.position.set(0, 0, -0.27);
    const upperArmorPlate = tagMesh(new THREE.Mesh(sharedUpperArmPlateGeo, secondaryArmorMat), 'secondary_armor');
    upperArmorPlate.position.set(sideSign * 0.008, 0.028, -0.28);
    const upperGoldEdge = tagMesh(new THREE.Mesh(sharedForearmCrestGeo, trimMat), 'trim');
    upperGoldEdge.scale.set(0.80, 0.72, 0.85);
    upperGoldEdge.position.set(sideSign * 0.034, 0.030, -0.28);
    upperArmSleeve.add(upperSleeveMesh, upperArmorPlate, upperGoldEdge);
    elbowGuard.add(upperArmSleeve);

    // ========================================================================
    // CHASSIS A: VANGUARD MK-IX AEGIS (Sculpted Continuous Tapered Filigree Vambrace + Titanium Bevel + Cyan Node)
    // ========================================================================
    const vanguardForearmGroup = new THREE.Group();
    vanguardForearmGroup.name = `${root.name}_VANGUARD_VAMBRACE`;
    vanguardForearmGroup.userData.fpChassisGroup = 'vanguard';
    vanguardForearmGroup.visible = theme.chassisStyle !== 'kuro_oni';
    forearmAxis.add(vanguardForearmGroup);

    // Continuous tapered obsidian-filigree dorsal armor shell conforming tightly to the anatomical forearm lathe
    const vgDorsalShell = tagMesh(new THREE.Mesh(sharedVanguardVambraceShellGeo, armorMat), 'armor');
    vgDorsalShell.position.set(sideSign * 0.002, 0.034, 0);
    vgDorsalShell.scale.set(1.0, 1.0, forearmLength / 0.44);

    // Sleek satin-titanium outer angled bevel fairing matching the Vanguard MK-IX Aegis reference
    const vgOuterBevelMat = new THREE.MeshStandardMaterial({
      color: 0x6c7c92,
      roughness: 0.28,
      metalness: 0.84,
      envMapIntensity: 1.15,
    });
    const vgOuterBevelSpine = new THREE.Mesh(sharedForearmBevelPlateGeo, vgOuterBevelMat);
    vgOuterBevelSpine.position.set(sideSign * 0.028, 0.032, 0.215);
    vgOuterBevelSpine.rotation.set(0.06, sideSign * 0.055, -sideSign * 0.42);

    const vgSideShield = tagMesh(
      new THREE.Mesh(sharedForearmSideShieldGeo, secondaryArmorMat),
      'secondary_armor'
    );
    vgSideShield.position.set(sideSign * 0.039, 0.004, 0.215);
    vgSideShield.rotation.y = sideSign * 0.055;

    // Fine 24K gold edge fillets framing the sculpted obsidian plate (never bulky blocks)
    const vgGoldSpineRail = tagMesh(new THREE.Mesh(sharedForearmCrestGeo, trimMat), 'trim');
    vgGoldSpineRail.position.set(sideSign * 0.031, 0.036, 0.215);
    vgGoldSpineRail.rotation.set(0.06, sideSign * 0.055, -sideSign * 0.42);

    const vgInnerGoldRail = tagMesh(new THREE.Mesh(sharedForearmCrestGeo, trimMat), 'trim');
    vgInnerGoldRail.scale.set(0.85, 0.72, 0.92);
    vgInnerGoldRail.position.set(-sideSign * 0.026, 0.034, 0.215);
    vgInnerGoldRail.rotation.set(0.06, -sideSign * 0.05, sideSign * 0.36);

    const vgTelemetryStrip = tagMesh(
      new THREE.Mesh(sharedForearmCrestGeo, watchEmissiveMat),
      'emissive'
    );
    vgTelemetryStrip.scale.set(0.68, 0.75, 0.16);
    vgTelemetryStrip.position.set(sideSign * 0.016, 0.044, 0.145);

    vanguardForearmGroup.add(
      vgDorsalShell,
      vgSideShield,
      vgOuterBevelSpine,
      vgGoldSpineRail,
      vgInnerGoldRail,
      vgTelemetryStrip
    );

    for (let ch = 0; ch < 2; ch++) {
      const chevron = tagMesh(new THREE.Mesh(sharedVanguardChevronGeo, trimMat), 'trim');
      chevron.position.set(sideSign * 0.004, 0.042, 0.115 + ch * 0.125);
      chevron.rotation.y = sideSign * 0.20;
      vanguardForearmGroup.add(chevron);
    }

    // ========================================================================
    // CHASSIS B: KURO-ONI MK-X SHOGUN (4-Tier Imperial Crimson & Gold Oda-Gote Samurai Gauntlet)
    // ========================================================================
    const kuroForearmGroup = new THREE.Group();
    kuroForearmGroup.name = `${root.name}_KURO_ONI_GAUNTLET`;
    kuroForearmGroup.userData.fpChassisGroup = 'kuro_oni';
    kuroForearmGroup.visible = theme.chassisStyle === 'kuro_oni';
    forearmAxis.add(kuroForearmGroup);

    for (let lame = 0; lame < 4; lame++) {
      const zLame = 0.052 + lame * 0.056;
      const scaleL = 0.96 + lame * 0.085;
      const lamePlate = tagMesh(
        new THREE.Mesh(sharedKuroLamePlateGeo, lame % 2 === 0 ? armorMat : secondaryArmorMat),
        lame % 2 === 0 ? 'armor' : 'secondary_armor'
      );
      lamePlate.scale.set(scaleL, 1, 1);
      lamePlate.position.set(sideSign * 0.005, 0.032, zLame);
      lamePlate.rotation.x = -0.10;

      const lameGoldEdge = tagMesh(new THREE.Mesh(sharedKuroLameGoldEdgeGeo, trimMat), 'trim');
      lameGoldEdge.scale.set(scaleL * 1.03, 1, 1);
      lameGoldEdge.position.set(sideSign * 0.005, 0.038, zLame - 0.019);

      const innerCuffBand = tagMesh(
        new THREE.Mesh(sharedForearmRingTrimGeo, lame % 2 === 0 ? trimMat : armorMat),
        lame % 2 === 0 ? 'trim' : 'armor'
      );
      innerCuffBand.rotation.x = Math.PI / 2;
      innerCuffBand.scale.set(scaleL, 1, scaleL * 0.84);
      innerCuffBand.position.set(0, 0, zLame);

      kuroForearmGroup.add(lamePlate, lameGoldEdge, innerCuffBand);
    }

    const kuroOuterBlade = tagMesh(new THREE.Mesh(sharedKuroSideBladeGeo, armorMat), 'armor');
    kuroOuterBlade.scale.set(0.60, 1.0, 1.15);
    kuroOuterBlade.rotation.x = -Math.PI / 2 + 0.14;
    kuroOuterBlade.position.set(sideSign * 0.044, 0.012, 0.142);

    const kuroBladeGoldMount = tagMesh(new THREE.Mesh(sharedForearmCrestGeo, trimMat), 'trim');
    kuroBladeGoldMount.position.set(sideSign * 0.038, 0.012, 0.135);

    const kuroPlasmaVein = tagMesh(
      new THREE.Mesh(sharedForearmCrestGeo, watchEmissiveMat),
      'emissive'
    );
    kuroPlasmaVein.scale.set(0.40, 1.02, 0.85);
    kuroPlasmaVein.position.set(sideSign * 0.005, 0.040, 0.135);

    kuroForearmGroup.add(kuroOuterBlade, kuroBladeGoldMount, kuroPlasmaVein);

    if (side === 'left') {
      // Sculpted Octagonal Tactical Wrist Tech Node (Cyan LED module on Vanguard, Crimson Oni Emitter on Kuro-Oni)
      const watchNode = new THREE.Group();
      watchNode.name = 'LEFT_HAND_WRIST_TECH_NODE';

      const watchBand = tagMesh(new THREE.Mesh(sharedWatchStrapGeo, gripPadMat), 'leather');
      watchBand.rotation.x = Math.PI / 2;
      watchBand.scale.set(1.04, 1.0, 0.82);
      watchBand.position.set(0, 0, 0.044);

      const watchBezel = tagMesh(new THREE.Mesh(sharedWatchBezelGeo, trimMat), 'trim');
      watchBezel.position.set(-0.014, 0.038, 0.048);
      watchBezel.rotation.set(0.06, 0, 0.30);

      const watchScreen = tagMesh(
        new THREE.Mesh(sharedWatchScreenGeo, watchEmissiveMat),
        'emissive'
      );
      watchScreen.position.set(-0.0155, 0.043, 0.048);
      watchScreen.rotation.set(0.06, 0, 0.30);

      watchNode.add(watchBand, watchBezel, watchScreen);
      forearmAxis.add(watchNode);
    }
  }

  // Mount the real 33-bone ZBrush-sculpted THREE.SkinnedMesh first-person arm & 5-fingered glove
  let skinnedArm: VanguardSkinnedFpArmRig | undefined;
  if (includeForearm) {
    skinnedArm = createVanguardSkinnedFpArm(
      side,
      theme.chassisStyle === 'kuro_oni' ? 'kuro_oni' : 'vanguard',
      theme.emissiveColor,
      operatorSkinId
    );
    root.add(skinnedArm.container);

    // Hide legacy procedural tube/capsule meshes while keeping structural rig/test nodes intact
    wristGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.userData.fpLegacyProcedural = true;
        obj.visible = false;
      }
    });
  }

  const handRig: ArticulatedHandRig = {
    root,
    side,
    wristGroup,
    palmGroup,
    forearmGroup,
    forearmAxis,
    elbowGuard,
    upperArmSleeve,
    shoulderAnchor,
    forearmLength,
    upperArmLength,
    lastElbowBendRad: 0,
    thumb,
    index,
    middle,
    ring,
    pinky,
    basePosition: pos.clone(),
    baseRotation: new THREE.Euler(0, 0, 0, 'XYZ'),
    supportStyle,
    skinnedArm,
  };
  root.userData.__handRig = handRig;
  root.userData.handJoints = {
    wrist: wristGroup,
    palm: palmGroup,
    forearm: forearmGroup,
    forearmAxis,
    elbow: elbowGuard,
    upperArm: upperArmSleeve,
    skinnedArm,
    fingers: {
      thumb,
      index,
      middle,
      ring,
      pinky,
    },
  };

  // Apply default physical weapon-holding finger curvature & solve 2-bone 1P arm IK immediately
  applyHandFingerPose(
    handRig,
    side === 'right' ? 'trigger_ready' : mapSupportStyleToPose(supportStyle),
    0
  );
  solveFirstPersonArmIK(handRig);

  return root;
}

export function mapSupportStyleToPose(style: SupportGripStyle): HandFingerPoseName {
  switch (style) {
    case 'vertical_foregrip':
    case 'launcher_foregrip':
      return 'support_vertical_grip';
    case 'pistol_two_hand_cup':
      return 'support_pistol_cup';
    case 'chainsaw_top_bar':
      return 'support_top_bar';
    default:
      return 'support_c_clamp';
  }
}

/**
 * Sets deliberate, non-intersecting 3-joint finger curl angles on an ArticulatedHandRig.
 *
 * @param triggerSqueeze 0..1 normalized index-finger trigger pull during firing
 */
export function applyHandFingerPose(
  rig: ArticulatedHandRig,
  pose: HandFingerPoseName,
  triggerSqueeze = 0,
  dt?: number,
  triggerStateOverride?: TriggerFingerState
): void {
  if (rig.skinnedArm) {
    poseSkinnedFpFingers(rig.skinnedArm, pose, triggerSqueeze, dt, triggerStateOverride);
  }
  if (pose === 'relaxed_open') {
    // Natural, anatomical open-hand posture when weapon is holstered / unarmed (zero invisible-gun fist)
    const s = rig.side === 'right' ? 1 : -1;
    rig.palmGroup.rotation.set(0.04, s * 0.08, -s * 0.12);
    rig.thumb.proximal.rotation.set(0.14, s * 0.22, s * 0.18);
    rig.thumb.intermediate.rotation.set(0.10, s * 0.14, 0);
    rig.thumb.distal.rotation.set(0.08, s * 0.08, 0);

    const cascade: Array<[FingerChainNodes, number, number]> = [
      [rig.index, 0.18, -0.04],
      [rig.middle, 0.24, -0.01],
      [rig.ring, 0.30, 0.02],
      [rig.pinky, 0.36, 0.05],
    ];
    for (const [f, curl, spread] of cascade) {
      f.proximal.rotation.set(0.06, s * curl, spread * s);
      f.intermediate.rotation.set(0.04, s * curl * 0.85, 0);
      f.distal.rotation.set(0.02, s * curl * 0.65, 0);
    }
    return;
  }

  if (rig.side === 'right') {
    // Primary (Right) Trigger Hand Finger Articulation
    // Fingers extend along -Z; positive Y rotation curls them left (-X) around the front of the grip!
    const isFiring = pose === 'firing' || triggerSqueeze > 0.02;
    const squeeze = isFiring ? Math.max(0.35, triggerSqueeze) : 0;
    const isSprint = pose === 'sprint';
    const isInspect = pose === 'inspect';

    rig.palmGroup.rotation.set(0, 0, 0);

    // Thumb wraps cleanly over top-left tang of PISTOL_GRIP right beneath the fire selector
    rig.thumb.proximal.rotation.set(0.10, 0.56, 0.14);
    rig.thumb.intermediate.rotation.set(0.08, 0.38, 0);
    rig.thumb.distal.rotation.set(0.06, 0.24, 0);

    // Index finger: rests cleanly inside trigger guard on TRIGGER_SHOE, or pulls rearward independently when firing
    if (isSprint) {
      // Authentic trigger discipline: index straight along right receiver frame above trigger guard
      rig.index.proximal.rotation.set(0.08, 0.06, 0);
      rig.index.intermediate.rotation.set(0.02, 0.10, 0);
      rig.index.distal.rotation.set(0, 0.08, 0);
    } else {
      rig.index.proximal.rotation.set(0.04 + squeeze * 0.06, 0.14 + squeeze * 0.22, -0.04);
      rig.index.intermediate.rotation.set(0.02 + squeeze * 0.06, 1.12 + squeeze * 0.46, 0);
      rig.index.distal.rotation.set(0.02 + squeeze * 0.04, 0.42 + squeeze * 0.30, 0);
    }

    // Middle, Ring, and Pinky wrap firmly around the frontstrap and visibly around the left flank of PISTOL_GRIP
    const gripTightness = isFiring ? 1.03 : isInspect ? 0.88 : 1.0;
    rig.middle.proximal.rotation.set(0.05, 0.78 * gripTightness, 0);
    rig.middle.intermediate.rotation.set(0, 1.02 * gripTightness, 0);
    rig.middle.distal.rotation.set(0, 0.80 * gripTightness, 0);

    rig.ring.proximal.rotation.set(0.07, 0.82 * gripTightness, 0);
    rig.ring.intermediate.rotation.set(0, 1.04 * gripTightness, 0);
    rig.ring.distal.rotation.set(0, 0.82 * gripTightness, 0);

    rig.pinky.proximal.rotation.set(0.09, 0.86 * gripTightness, 0);
    rig.pinky.intermediate.rotation.set(0, 1.06 * gripTightness, 0);
    rig.pinky.distal.rotation.set(0, 0.84 * gripTightness, 0);
    return;
  }

  // Support (Left) Hand Finger Articulation
  if (pose === 'reload_mag_grab') {
    // Hand rotates vertically to grasp magazine body between thumb (left) and 4 fingers (right)
    rig.palmGroup.rotation.set(0.24, -0.22, -0.42);
    rig.thumb.proximal.rotation.set(0.32, -0.44, -0.30);
    rig.thumb.intermediate.rotation.set(0.20, -0.34, 0);
    rig.thumb.distal.rotation.set(0.14, -0.22, 0);

    for (const [f, spread] of [
      [rig.index, -0.05],
      [rig.middle, -0.02],
      [rig.ring, 0.02],
      [rig.pinky, 0.05],
    ] as const) {
      f.proximal.rotation.set(0.22, -1.15, spread);
      f.intermediate.rotation.set(0.75, -0.18, 0);
      f.distal.rotation.set(0.55, -0.12, 0);
    }
    return;
  }

  if (pose === 'reload_bolt_rack') {
    // Hooked index + middle finger pinch pose for charging handle / sniper bolt / pump rack
    rig.palmGroup.rotation.set(0.16, 0.22, 0.14);
    rig.thumb.proximal.rotation.set(0.38, -0.45, -0.22);
    rig.thumb.intermediate.rotation.set(0.28, -0.34, 0);
    rig.thumb.distal.rotation.set(0.20, -0.22, 0);

    rig.index.proximal.rotation.set(0.38, -1.05, 0);
    rig.index.intermediate.rotation.set(0.92, -0.15, 0);
    rig.index.distal.rotation.set(0.72, -0.10, 0);

    rig.middle.proximal.rotation.set(0.42, -1.08, 0);
    rig.middle.intermediate.rotation.set(0.95, -0.15, 0);
    rig.middle.distal.rotation.set(0.74, -0.10, 0);

    rig.ring.proximal.rotation.set(0.48, -1.18, 0);
    rig.ring.intermediate.rotation.set(1.05, -0.20, 0);
    rig.ring.distal.rotation.set(0.82, -0.12, 0);

    rig.pinky.proximal.rotation.set(0.52, -1.20, 0);
    rig.pinky.intermediate.rotation.set(1.08, -0.20, 0);
    rig.pinky.distal.rotation.set(0.84, -0.12, 0);
    return;
  }

  if (pose === 'support_vertical_grip') {
    // Vertical Foregrip Wrap: Palm rotates vertically on left of foregrip, fingers wrap around front
    rig.palmGroup.rotation.set(0.14, -0.12, -0.46);
    rig.thumb.proximal.rotation.set(0.34, -0.52, -0.20);
    rig.thumb.intermediate.rotation.set(0.24, -0.42, 0);
    rig.thumb.distal.rotation.set(0.16, -0.28, 0);

    for (const f of [rig.index, rig.middle, rig.ring, rig.pinky]) {
      f.proximal.rotation.set(0.16, -1.18, 0);
      f.intermediate.rotation.set(0.88, -0.22, 0);
      f.distal.rotation.set(0.68, -0.16, 0);
    }
    return;
  }

  if (pose === 'support_pistol_cup') {
    // Two-Handed Pistol High-Thumbs Forward Grip: Left palm cups left side of grip over right fingers
    rig.palmGroup.rotation.set(0.16, 0.08, -0.34);
    rig.thumb.proximal.rotation.set(0.06, -0.14, -0.12);
    rig.thumb.intermediate.rotation.set(0.02, -0.10, 0);
    rig.thumb.distal.rotation.set(0, -0.06, 0);

    for (const f of [rig.index, rig.middle, rig.ring, rig.pinky]) {
      f.proximal.rotation.set(0.18, -1.18, 0);
      f.intermediate.rotation.set(0.82, -0.22, 0);
      f.distal.rotation.set(0.62, -0.16, 0);
    }
    return;
  }

  if (pose === 'support_top_bar') {
    // Minigun / Flamethrower Overhand Top-Handle Bar Grip
    rig.palmGroup.rotation.set(-0.32, 0.20, 0.78);
    rig.thumb.proximal.rotation.set(-0.42, -0.38, 0.22);
    rig.thumb.intermediate.rotation.set(-0.36, -0.30, 0);
    rig.thumb.distal.rotation.set(-0.24, -0.22, 0);

    for (const f of [rig.index, rig.middle, rig.ring, rig.pinky]) {
      f.proximal.rotation.set(-0.55, -0.85, 0);
      f.intermediate.rotation.set(-0.72, -0.20, 0);
      f.distal.rotation.set(-0.52, -0.12, 0);
    }
    return;
  }

  // Default C-Clamp / Handguard Support Grip (Validated on M416 Vanguard):
  // Palm cradles left-bottom flank of M-LOK handguard; opposing thumb sweeps visibly up & forward along
  // the upper-left handguard rail with gold thumb guard visible; 4 articulated fingers sweep under the
  // handguard (+X via ry < 0) and curl cleanly up the right flank (+Y via rx > 0) with zero clipping.
  rig.palmGroup.rotation.set(0.04, 0.04, 0.02);
  rig.thumb.proximal.rotation.set(0.42, -0.14, -0.10);
  rig.thumb.intermediate.rotation.set(0.10, -0.22, -0.06);
  rig.thumb.distal.rotation.set(-0.18, -0.26, 0);

  rig.index.proximal.rotation.set(0.14, -1.22, 0.04);
  rig.index.intermediate.rotation.set(0.94, 0.04, 0.06);
  rig.index.distal.rotation.set(0.76, 0.04, 0.04);

  rig.middle.proximal.rotation.set(0.12, -1.26, 0.02);
  rig.middle.intermediate.rotation.set(0.98, 0.04, 0.05);
  rig.middle.distal.rotation.set(0.80, 0.04, 0.04);

  rig.ring.proximal.rotation.set(0.10, -1.28, 0.0);
  rig.ring.intermediate.rotation.set(1.00, 0.04, 0.04);
  rig.ring.distal.rotation.set(0.82, 0.04, 0.04);

  rig.pinky.proximal.rotation.set(0.08, -1.30, -0.02);
  rig.pinky.intermediate.rotation.set(1.02, 0.04, 0.04);
  rig.pinky.distal.rotation.set(0.84, 0.04, 0.04);
}

// ============================================================================
// FIRST-PERSON ANALYTICAL TWO-BONE ARM IK SOLVER (Zero per-frame allocation)
// Solves exact Wrist -> Elbow -> Shoulder articulation in weapon-local space so
// forearm enters cleanly from the operator's real anatomical shoulder with natural elbow bend.
// ============================================================================
const _fpWS = new THREE.Vector3();
const _fpU = new THREE.Vector3();
const _fpPole = new THREE.Vector3();
const _fpPolePerp = new THREE.Vector3();
const _fpElbowPos = new THREE.Vector3();
const _fpZF = new THREE.Vector3();
const _fpXF = new THREE.Vector3();
const _fpYF = new THREE.Vector3();
const _fpZU = new THREE.Vector3();
const _fpXU = new THREE.Vector3();
const _fpYU = new THREE.Vector3();
const _fpUpHint = new THREE.Vector3();
const _fpMatF = new THREE.Matrix4();
const _fpMatU = new THREE.Matrix4();
const _fpQuatF = new THREE.Quaternion();
const _fpQuatU = new THREE.Quaternion();
const _fpQuatParent = new THREE.Quaternion();
const _fpQuatParentInv = new THREE.Quaternion();
const _fpQuatFInv = new THREE.Quaternion();

const _fpReloadPalmEuler = new THREE.Euler();

export function solveFirstPersonArmIK(
  rig: ArticulatedHandRig,
  elbowDriveBack = 0,
  extraPalmRollZ = 0,
  extraPalmPitchX = 0,
  activeHandPose?: HandFingerPoseName,
  dt?: number
): void {
  if (!rig.forearmAxis || !rig.elbowGuard || !rig.shoulderAnchor) return;
  const L1 = rig.forearmLength ?? 0.30; // Wrist -> Elbow
  const L2 = rig.upperArmLength ?? 0.36; // Elbow -> Shoulder

  // Compute chord from live wrist position to anatomical shoulder in weapon local space
  _fpWS.subVectors(rig.shoulderAnchor, rig.root.position);
  const rawD = _fpWS.length();
  const maxReach = (L1 + L2) * 0.992;
  const minReach = Math.abs(L1 - L2) + 0.04;
  const d = THREE.MathUtils.clamp(rawD, minReach, maxReach);

  if (rawD > 1e-5) {
    _fpU.copy(_fpWS).divideScalar(rawD);
  } else {
    _fpU.set(rig.side === 'left' ? -0.4 : 0.4, -0.5, 0.75).normalize();
  }

  // Law of cosines for elbow projection along chord and drop along anatomical pole vector
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));

  if (rig.side === 'left') {
    _fpPole.set(-0.56, -0.81, 0.16).normalize();
    _fpUpHint.set(-0.22, 0.96, 0.16).normalize();
  } else {
    _fpPole.set(0.58, -0.78, 0.22).normalize();
    _fpUpHint.set(0.22, 0.96, 0.16).normalize();
  }

  const dotP = _fpPole.dot(_fpU);
  _fpPolePerp.copy(_fpPole).addScaledVector(_fpU, -dotP);
  if (_fpPolePerp.lengthSq() < 1e-5) {
    _fpPolePerp.set(rig.side === 'left' ? -0.5 : 0.5, -0.85, 0).normalize();
  } else {
    _fpPolePerp.normalize();
  }

  // Solved Elbow position in weapon space
  _fpElbowPos
    .copy(rig.root.position)
    .addScaledVector(_fpU, a)
    .addScaledVector(_fpPolePerp, h);

  // Forearm (+Z) points from Wrist -> Elbow; Upper Arm (+Z) points from Elbow -> Shoulder
  _fpZF.subVectors(_fpElbowPos, rig.root.position).normalize();
  _fpZU.subVectors(rig.shoulderAnchor, _fpElbowPos).normalize();

  // Compute exact interior elbow bend angle (radians, 0 = straight, PI/2 = 90 deg bend)
  const cosBend = THREE.MathUtils.clamp(_fpZF.dot(_fpZU), -1, 1);
  rig.lastElbowBendRad = Math.acos(cosBend);

  // Construct right-handed orthonormal basis for forearmAxis (dorsal +Y facing upward-outward toward camera)
  _fpXF.crossVectors(_fpUpHint, _fpZF);
  if (_fpXF.lengthSq() < 1e-5) _fpXF.set(1, 0, 0);
  else _fpXF.normalize();
  _fpYF.crossVectors(_fpZF, _fpXF).normalize();
  _fpMatF.makeBasis(_fpXF, _fpYF, _fpZF);
  _fpQuatF.setFromRotationMatrix(_fpMatF);

  // Convert into forearmGroup's parent (handRoot * wristGroup) local space so wrist pitch/recoil never detaches elbow!
  _fpQuatParent.copy(rig.root.quaternion).multiply(rig.wristGroup.quaternion);
  _fpQuatParentInv.copy(_fpQuatParent).invert();
  rig.forearmAxis.quaternion.copy(_fpQuatParentInv).multiply(_fpQuatF);

  // Construct right-handed basis for upper arm at elbowGuard (local child of forearmAxis)
  _fpXU.crossVectors(_fpUpHint, _fpZU);
  if (_fpXU.lengthSq() < 1e-5) _fpXU.set(1, 0, 0);
  else _fpXU.normalize();
  _fpYU.crossVectors(_fpZU, _fpXU).normalize();
  _fpMatU.makeBasis(_fpXU, _fpYU, _fpZU);
  _fpQuatU.setFromRotationMatrix(_fpMatU);

  _fpQuatFInv.copy(_fpQuatF).invert();
  rig.elbowGuard.quaternion.copy(_fpQuatFInv).multiply(_fpQuatU);

  if (rig.skinnedArm) {
    const recoilDeltaX = rig.wristGroup.rotation.x - rig.baseRotation.x;
    const hasPalmExtra =
      Math.abs(extraPalmRollZ) > 1e-4 ||
      Math.abs(extraPalmPitchX) > 1e-4 ||
      (rig.side === 'left' && Math.abs(rig.palmGroup.rotation.z) > 0.08);
    if (hasPalmExtra) {
      _fpReloadPalmEuler.set(
        rig.palmGroup.rotation.x + extraPalmPitchX,
        rig.palmGroup.rotation.y,
        rig.palmGroup.rotation.z + extraPalmRollZ
      );
    }
    solveSkinnedFpArmIK(
      rig.skinnedArm,
      rig.root.position,
      rig.root.position,
      recoilDeltaX,
      hasPalmExtra ? _fpReloadPalmEuler : undefined,
      rig.supportStyle,
      elbowDriveBack,
      activeHandPose,
      dt
    );
  }
}

/**
 * Calibrates a weapon viewmodel's first-person RIGHT_HAND and LEFT_HAND groups
 * against the resolved WeaponGripAnchorConfig so palms, thumbs, and fingers physically
 * contact the grip and handguard with zero floating gap or cosmetic clipping.
 */
export function calibrateWeaponRigHands(
  weaponId: WeaponId,
  weaponGroup: THREE.Group,
  baseLeftHandPos?: THREE.Vector3,
  operatorSkinId?: string,
  finishTier: WeaponFinishTier = 'factory'
): WeaponGripAnchorConfig {
  const effectiveOp =
    operatorSkinId ?? (weaponGroup.userData?.__appliedOperatorId as string | undefined);
  const adapted = resolveOperatorWeaponGrip(weaponId, effectiveOp, finishTier);
  const anchors = resolveWeaponGripAnchors(weaponId, weaponGroup, effectiveOp, finishTier);
  weaponGroup.userData.__weaponId = weaponId;
  weaponGroup.userData.__finishTier = finishTier;
  weaponGroup.userData.__adaptedGrip = adapted;

  const rightHandObj = weaponGroup.getObjectByName('RIGHT_HAND') as THREE.Group | undefined;
  const leftHandObj = weaponGroup.getObjectByName('LEFT_HAND') as THREE.Group | undefined;

  if (rightHandObj) {
    rightHandObj.position.copy(anchors.primaryGripPos);
    const rRig = rightHandObj.userData.__handRig as ArticulatedHandRig | undefined;
    if (rRig) {
      rRig.basePosition.copy(anchors.primaryGripPos);
      rRig.baseRotation.copy(anchors.primaryGripRot);
      rRig.wristGroup.rotation.copy(anchors.primaryGripRot);
      rRig.shoulderAnchor?.set(...adapted.primaryShoulderAnchor);
      if (rRig.skinnedArm) {
        rRig.skinnedArm.activeGripAdaptation = adapted;
      }
      applyHandFingerPose(rRig, 'trigger_ready', 0, undefined, 'ready');
      solveFirstPersonArmIK(rRig);
    }
  }

  if (leftHandObj) {
    leftHandObj.position.copy(anchors.supportGripPos);
    if (baseLeftHandPos) {
      baseLeftHandPos.copy(anchors.supportGripPos);
    }
    const lRig = leftHandObj.userData.__handRig as ArticulatedHandRig | undefined;
    if (lRig) {
      lRig.supportStyle = anchors.supportStyle;
      lRig.basePosition.copy(anchors.supportGripPos);
      lRig.baseRotation.copy(anchors.supportGripRot);
      lRig.wristGroup.rotation.copy(anchors.supportGripRot);
      lRig.shoulderAnchor?.set(...adapted.supportShoulderAnchor);
      if (lRig.skinnedArm) {
        lRig.skinnedArm.activeGripAdaptation = adapted;
      }
      applyHandFingerPose(lRig, mapSupportStyleToPose(anchors.supportStyle), 0);
      solveFirstPersonArmIK(lRig);
    }
  }

  weaponGroup.userData.__gripAnchorConfig = anchors;
  return anchors;
}

export interface FirstPersonHandsAnimState {
  isFiring: boolean;
  fireKickNormalized: number;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  isSprinting: boolean;
  isInspecting: boolean;
  isHolstered?: boolean;
  /** Optional smoothed 0..1 trigger pull from FirstPersonAnimController */
  triggerSqueeze?: number;
  /** Optional explicit Phase 2 3-state trigger finger state ('ready' | 'firing' | 'release') */
  triggerState?: TriggerFingerState;
  /** Optional weapon-category-specific wrist recoil pitch impulse (radians) */
  wristRecoilPitch?: number;
  /** Optional weapon-category-specific elbow driveback impulse (meters) */
  elbowDriveBack?: number;
  /** Optional left-hand palm roll/pitch during category-specific or weapon-specific reload */
  leftHandReloadRollZ?: number;
  leftHandReloadPitchX?: number;
  /** Optional explicit weapon-specific left-hand finger/palm pose during reload */
  leftHandReloadPose?: HandFingerPoseName;
  /** Optional frame delta time (seconds) enabling smooth finger & hand-pose blending */
  dt?: number;
}

interface CachedFpHandNodes {
  rightHand?: THREE.Object3D;
  leftHand?: THREE.Object3D;
  triggerMesh?: THREE.Object3D;
}

/**
 * Updates first-person 5-finger articulation, trigger-shoe synchronization, wrist recoil absorption,
 * and real-time 2-bone 1P arm IK during firing, reloading, ADS, sprinting, inspection, and holster states.
 * Uses O(1) cached node refs on `weaponGroup.userData` to avoid per-frame scene-graph traversals.
 */
export function updateFirstPersonHandsAnimation(
  weaponIdOrGroup: WeaponId | THREE.Group,
  groupOrState: THREE.Group | FirstPersonHandsAnimState,
  maybeState?: FirstPersonHandsAnimState
): void {
  const weaponGroup = (
    typeof weaponIdOrGroup === 'string' ? groupOrState : weaponIdOrGroup
  ) as THREE.Group;
  const state = (
    typeof weaponIdOrGroup === 'string' ? maybeState : groupOrState
  ) as FirstPersonHandsAnimState | undefined;
  if (!weaponGroup || typeof weaponGroup.getObjectByName !== 'function' || !state) {
    return;
  }

  let cached = weaponGroup.userData.__fpCachedHandNodes as CachedFpHandNodes | undefined;
  if (!cached) {
    cached = {
      rightHand: weaponGroup.getObjectByName('RIGHT_HAND') || undefined,
      leftHand: weaponGroup.getObjectByName('LEFT_HAND') || undefined,
      triggerMesh: weaponGroup.getObjectByName('TRIGGER_SHOE') || undefined,
    };
    weaponGroup.userData.__fpCachedHandNodes = cached;
  }

  const rRig = cached.rightHand?.userData.__handRig as ArticulatedHandRig | undefined;
  const lRig = cached.leftHand?.userData.__handRig as ArticulatedHandRig | undefined;
  const driveBack = state.isHolstered ? 0 : state.elbowDriveBack ?? state.fireKickNormalized * 0.016;
  const frameDt = state.dt;

  if (rRig) {
    const rPose: HandFingerPoseName = state.isHolstered
      ? 'relaxed_open'
      : state.isFiring
      ? 'firing'
      : state.isSprinting
      ? 'sprint'
      : state.isInspecting
      ? 'inspect'
      : state.isAds
      ? 'ads'
      : 'trigger_ready';
    const fallbackPull = state.isHolstered
      ? 0
      : state.isFiring
      ? Math.min(1, Math.max(0.45, state.fireKickNormalized))
      : Math.min(1, Math.max(0, state.fireKickNormalized * 0.65));
    const triggerPull =
      typeof state.triggerSqueeze === 'number' && !state.isHolstered
        ? Math.max(state.isFiring ? 0.35 : 0, Math.min(1, state.triggerSqueeze))
        : fallbackPull;
    const triggerState: TriggerFingerState =
      state.triggerState ??
      resolveTriggerFingerState(
        state.isFiring,
        triggerPull,
        state.isSprinting,
        state.isReloading,
        state.isHolstered
      );

    applyHandFingerPose(rRig, rPose, triggerPull, frameDt, triggerState);
    // Weapon-category wrist recoil absorption without detaching palm from grip
    const wristPitch =
      typeof state.wristRecoilPitch === 'number'
        ? state.wristRecoilPitch
        : state.fireKickNormalized * 0.065;
    rRig.wristGroup.rotation.x = rRig.baseRotation.x - wristPitch;
    solveFirstPersonArmIK(rRig, driveBack, 0, 0, rPose, frameDt);

    // Synchronize the firearm's physical TRIGGER_SHOE mesh with the index finger squeeze
    const triggerMesh = cached.triggerMesh;
    if (triggerMesh) {
      if (triggerMesh.userData.__baseTriggerRotX === undefined) {
        triggerMesh.userData.__baseTriggerRotX = triggerMesh.rotation.x;
      }
      const baseRotX = triggerMesh.userData.__baseTriggerRotX as number;
      const shoePull =
        triggerState === 'firing' ? Math.max(0.45, triggerPull) : triggerState === 'ready' ? 0.06 : 0;
      triggerMesh.rotation.x = baseRotX + shoePull * 0.44;
    }
  }

  if (lRig) {
    let lPose: HandFingerPoseName = mapSupportStyleToPose(lRig.supportStyle);
    if (state.isHolstered) {
      lPose = 'relaxed_open';
    } else if (state.isReloading) {
      lPose =
        state.leftHandReloadPose ||
        (state.reloadProgress < 0.74 ? 'reload_mag_grab' : 'reload_bolt_rack');
    } else if (state.isInspecting) {
      lPose = 'inspect';
    }
    applyHandFingerPose(lRig, lPose, 0, frameDt);
    const leftWristPitch =
      typeof state.wristRecoilPitch === 'number'
        ? state.wristRecoilPitch * 0.72
        : state.fireKickNormalized * 0.048;
    lRig.wristGroup.rotation.x = lRig.baseRotation.x - leftWristPitch;
    solveFirstPersonArmIK(
      lRig,
      driveBack * 0.75,
      state.isReloading ? state.leftHandReloadRollZ ?? 0 : 0,
      state.isReloading ? state.leftHandReloadPitchX ?? 0 : 0,
      lPose,
      frameDt
    );
  }
}

// ============================================================================
// PART 4 & 6 — ANALYTICAL TWO-BONE ARM IK SOLVER FOR THIRD-PERSON CHARACTERS
// ============================================================================
const _shoulderToTarget = new THREE.Vector3();
const _gunForward = new THREE.Vector3();
const _gunRight = new THREE.Vector3();
const _gunUp = new THREE.Vector3();
const _gunQuat = new THREE.Quaternion();
const _unitU = new THREE.Vector3();
const _poleVec = new THREE.Vector3();
const _polePerp = new THREE.Vector3();
const _uUpper = new THREE.Vector3();
const _uForearm = new THREE.Vector3();
const _axisX = new THREE.Vector3();
const _axisY = new THREE.Vector3();
const _axisZ = new THREE.Vector3();
const _rotMat = new THREE.Matrix4();
const _solvedEuler = new THREE.Euler();

const _forearmMat = new THREE.Matrix4();
const _forearmInvMat = new THREE.Matrix4();
const _targetWristMat = new THREE.Matrix4();
const _localWristMat = new THREE.Matrix4();
const _wristX = new THREE.Vector3();
const _wristY = new THREE.Vector3();
const _wristZ = new THREE.Vector3();
const _wristEuler = new THREE.Euler();
const _palmBackWristTarget = new THREE.Vector3();
const _desiredHandDir = new THREE.Vector3();
const _desiredHandNormal = new THREE.Vector3();

export type ThirdPersonLeftPalmStyle =
  | 'angled_foregrip'
  | 'c_clamp_side'
  | 'cradle_under'
  | 'vertical_wrap'
  | 'chainsaw_top_bar'
  | 'pistol_cup';

export interface ThirdPersonFingerSet {
  /** Thumb [curlX, oppositionYawY, abductionZ] */
  thumb: readonly [number, number, number];
  /** Index curl in ready/idle posture (or support grip) */
  index: number;
  /** Middle, ring, pinky proximal flexion curls */
  middle: number;
  ring: number;
  pinky: number;
  /** Subtle anatomical splay spread (radians) applied across index..pinky */
  splaySpread: number;
  /** Optional firing trigger squeeze curl & safe/sprint straight curl (right hand) */
  indexFire?: number;
  indexSafe?: number;
}

export interface ThirdPersonWeaponGripProfile {
  /** Per-weapon palm contact offset in weapon-local meters relative to PrimaryGrip */
  rightPalmOffset: readonly [number, number, number];
  /** Per-weapon palm contact offset in weapon-local meters relative to SupportGrip */
  leftPalmOffset: readonly [number, number, number];
  /** Anatomical left-hand wrap orientation matching actual forend / foregrip geometry */
  leftPalmStyle: ThirdPersonLeftPalmStyle;
  /** Subtle per-weapon 3P showcase hold offset [dx, dy, dz] so arms sit in 76%-90% natural reach */
  showcaseHoldPosOffset: readonly [number, number, number];
  /** Subtle per-weapon 3P showcase rotation offset [rx, ry, rz] */
  showcaseHoldRotOffset: readonly [number, number, number];
  /** Right pistol-grip 5-finger articulation */
  rightFingers: ThirdPersonFingerSet;
  /** Left support-hand 5-finger articulation */
  leftFingers: ThirdPersonFingerSet;
}

/**
 * Individually calibrated 3P operator grip, palm contact, showcase hold, and 5-finger
 * wrap profiles for the authoritative first 11 rifles (M4A1, AK47, SCAR, GROZA, FAMAS,
 * XM8, AN94, AUG, G36, PARAFAL, KINGFISHER). Each entry is matched to its exact 3D
 * pistol grip, trigger guard, handguard/foregrip geometry, and magazine clearance.
 */
export const FIRST_11_TP_GRIP_PROFILES: Partial<Record<WeaponId, ThirdPersonWeaponGripProfile>> = {
  m4a1: {
    // AR-15 pistol grip + BCM angled foregrip under RIS II quad-rail
    rightPalmOffset: [0.002, -0.004, 0.002],
    leftPalmOffset: [-0.004, -0.006, 0.006],
    leftPalmStyle: 'angled_foregrip',
    showcaseHoldPosOffset: [0.002, 0.012, 0.022],
    showcaseHoldRotOffset: [0.03, 0.24, 0.03],
    rightFingers: {
      thumb: [0.58, 0.36, -0.22],
      index: 0.48,
      indexFire: 0.92,
      indexSafe: 0.14,
      middle: 1.18,
      ring: 1.24,
      pinky: 1.30,
      splaySpread: 0.055,
    },
    leftFingers: {
      thumb: [0.42, -0.34, 0.24],
      index: 0.88,
      middle: 0.98,
      ring: 1.04,
      pinky: 1.10,
      splaySpread: 0.06,
    },
  },
  ak47: {
    // Checkered Bakelite AK grip + palm-swell oiled walnut lower handguard (banana mag clearance)
    rightPalmOffset: [0.002, -0.005, 0.004],
    leftPalmOffset: [-0.004, -0.006, 0.004],
    leftPalmStyle: 'cradle_under',
    showcaseHoldPosOffset: [0.004, 0.010, 0.018],
    showcaseHoldRotOffset: [0.02, 0.22, 0.02],
    rightFingers: {
      thumb: [0.62, 0.38, -0.20],
      index: 0.50,
      indexFire: 0.94,
      indexSafe: 0.16,
      middle: 1.22,
      ring: 1.28,
      pinky: 1.34,
      splaySpread: 0.05,
    },
    leftFingers: {
      thumb: [0.46, -0.30, 0.22],
      index: 0.92,
      middle: 1.00,
      ring: 1.08,
      pinky: 1.14,
      splaySpread: 0.065,
    },
  },
  scar: {
    // Coyote AR grip + TangoDown stubby vertical foregrip under monolithic FDE rail
    rightPalmOffset: [0.002, -0.005, 0.002],
    leftPalmOffset: [-0.005, -0.004, 0.004],
    leftPalmStyle: 'vertical_wrap',
    showcaseHoldPosOffset: [0.002, 0.010, 0.018],
    showcaseHoldRotOffset: [0.02, 0.22, 0.02],
    rightFingers: {
      thumb: [0.60, 0.36, -0.22],
      index: 0.48,
      indexFire: 0.92,
      indexSafe: 0.14,
      middle: 1.20,
      ring: 1.26,
      pinky: 1.32,
      splaySpread: 0.052,
    },
    leftFingers: {
      thumb: [0.74, -0.44, 0.26],
      index: 1.18,
      middle: 1.24,
      ring: 1.28,
      pinky: 1.32,
      splaySpread: 0.045,
    },
  },
  groza: {
    // Forward bullpup Bakelite grip + compact stubby underbarrel vertical foregrip (rear 9x39 mag)
    rightPalmOffset: [0.002, -0.004, 0.002],
    leftPalmOffset: [-0.005, -0.004, 0.006],
    leftPalmStyle: 'vertical_wrap',
    showcaseHoldPosOffset: [-0.014, 0.014, 0.048],
    showcaseHoldRotOffset: [0.04, 0.28, 0.04],
    rightFingers: {
      thumb: [0.62, 0.38, -0.22],
      index: 0.50,
      indexFire: 0.94,
      indexSafe: 0.15,
      middle: 1.22,
      ring: 1.28,
      pinky: 1.34,
      splaySpread: 0.048,
    },
    leftFingers: {
      thumb: [0.76, -0.46, 0.26],
      index: 1.20,
      middle: 1.26,
      ring: 1.30,
      pinky: 1.34,
      splaySpread: 0.042,
    },
  },
  famas: {
    // Compact bullpup grip + oversized winter guard + ribbed tactical forend cradle
    rightPalmOffset: [0.002, -0.005, 0.002],
    leftPalmOffset: [-0.004, -0.006, 0.004],
    leftPalmStyle: 'cradle_under',
    showcaseHoldPosOffset: [-0.006, 0.012, 0.032],
    showcaseHoldRotOffset: [0.03, 0.26, 0.03],
    rightFingers: {
      thumb: [0.58, 0.36, -0.22],
      index: 0.46,
      indexFire: 0.90,
      indexSafe: 0.14,
      middle: 1.18,
      ring: 1.24,
      pinky: 1.30,
      splaySpread: 0.052,
    },
    leftFingers: {
      thumb: [0.46, -0.32, 0.24],
      index: 0.94,
      middle: 1.02,
      ring: 1.08,
      pinky: 1.14,
      splaySpread: 0.06,
    },
  },
  xm8: {
    // Ergonomic HK polymer grip + curved aerodynamic PCAP polymer forend cradle
    rightPalmOffset: [0.002, -0.005, 0.002],
    leftPalmOffset: [-0.004, -0.006, 0.005],
    leftPalmStyle: 'angled_foregrip',
    showcaseHoldPosOffset: [0.002, 0.012, 0.036],
    showcaseHoldRotOffset: [0.03, 0.30, 0.03],
    rightFingers: {
      thumb: [0.56, 0.36, -0.22],
      index: 0.48,
      indexFire: 0.92,
      indexSafe: 0.14,
      middle: 1.16,
      ring: 1.22,
      pinky: 1.28,
      splaySpread: 0.054,
    },
    leftFingers: {
      thumb: [0.44, -0.34, 0.24],
      index: 0.88,
      middle: 0.96,
      ring: 1.04,
      pinky: 1.10,
      splaySpread: 0.062,
    },
  },
  an94: {
    // Tula plum grip + long ribbed polymer under-forend (clearing 15° canted Bakelite mag)
    rightPalmOffset: [0.002, -0.005, 0.003],
    leftPalmOffset: [-0.004, -0.006, 0.006],
    leftPalmStyle: 'cradle_under',
    showcaseHoldPosOffset: [0.004, 0.010, 0.038],
    showcaseHoldRotOffset: [0.02, 0.30, 0.02],
    rightFingers: {
      thumb: [0.60, 0.38, -0.20],
      index: 0.49,
      indexFire: 0.93,
      indexSafe: 0.15,
      middle: 1.20,
      ring: 1.26,
      pinky: 1.32,
      splaySpread: 0.052,
    },
    leftFingers: {
      thumb: [0.46, -0.32, 0.22],
      index: 0.90,
      middle: 0.98,
      ring: 1.06,
      pinky: 1.12,
      splaySpread: 0.062,
    },
  },
  aug: {
    // Bullpup Steyr grip + folding vertical foregrip full-hand wrap (clearing rear amber waffle mag)
    rightPalmOffset: [0.002, -0.004, 0.002],
    leftPalmOffset: [-0.005, -0.004, 0.004],
    leftPalmStyle: 'vertical_wrap',
    showcaseHoldPosOffset: [-0.010, 0.012, 0.038],
    showcaseHoldRotOffset: [0.03, 0.26, 0.03],
    rightFingers: {
      thumb: [0.58, 0.36, -0.22],
      index: 0.48,
      indexFire: 0.92,
      indexSafe: 0.14,
      middle: 1.18,
      ring: 1.24,
      pinky: 1.30,
      splaySpread: 0.050,
    },
    leftFingers: {
      thumb: [0.76, -0.45, 0.26],
      index: 1.20,
      middle: 1.26,
      ring: 1.30,
      pinky: 1.34,
      splaySpread: 0.044,
    },
  },
  g36: {
    // HK ergonomic grip + stubby vertical foregrip under 4-vent polymer handguard
    rightPalmOffset: [0.002, -0.005, 0.002],
    leftPalmOffset: [-0.005, -0.004, 0.006],
    leftPalmStyle: 'vertical_wrap',
    showcaseHoldPosOffset: [0.002, 0.010, 0.032],
    showcaseHoldRotOffset: [0.02, 0.28, 0.03],
    rightFingers: {
      thumb: [0.58, 0.36, -0.22],
      index: 0.48,
      indexFire: 0.92,
      indexSafe: 0.14,
      middle: 1.18,
      ring: 1.24,
      pinky: 1.30,
      splaySpread: 0.052,
    },
    leftFingers: {
      thumb: [0.74, -0.44, 0.26],
      index: 1.18,
      middle: 1.24,
      ring: 1.28,
      pinky: 1.32,
      splaySpread: 0.046,
    },
  },
  parafal: {
    // Steep FAL battle-rifle grip + angled foregrip beneath tapered OD bi-valve handguard
    rightPalmOffset: [0.002, -0.005, 0.003],
    leftPalmOffset: [-0.004, -0.006, 0.006],
    leftPalmStyle: 'angled_foregrip',
    showcaseHoldPosOffset: [0.004, 0.010, 0.040],
    showcaseHoldRotOffset: [0.02, 0.31, 0.02],
    rightFingers: {
      thumb: [0.62, 0.38, -0.20],
      index: 0.50,
      indexFire: 0.94,
      indexSafe: 0.15,
      middle: 1.22,
      ring: 1.28,
      pinky: 1.34,
      splaySpread: 0.052,
    },
    leftFingers: {
      thumb: [0.44, -0.34, 0.24],
      index: 0.88,
      middle: 0.96,
      ring: 1.04,
      pinky: 1.10,
      splaySpread: 0.062,
    },
  },
  kingfisher: {
    // Contoured billet carbine grip + angled handstop under sleek octagonal beak M-LOK handguard
    rightPalmOffset: [0.002, -0.005, 0.002],
    leftPalmOffset: [-0.004, -0.006, 0.006],
    leftPalmStyle: 'angled_foregrip',
    showcaseHoldPosOffset: [0.002, 0.012, 0.024],
    showcaseHoldRotOffset: [0.03, 0.24, 0.03],
    rightFingers: {
      thumb: [0.58, 0.36, -0.22],
      index: 0.48,
      indexFire: 0.92,
      indexSafe: 0.14,
      middle: 1.18,
      ring: 1.24,
      pinky: 1.30,
      splaySpread: 0.054,
    },
    leftFingers: {
      thumb: [0.42, -0.34, 0.24],
      index: 0.88,
      middle: 0.96,
      ring: 1.04,
      pinky: 1.10,
      splaySpread: 0.062,
    },
  },
};

const DEFAULT_TP_GRIP_PROFILE: ThirdPersonWeaponGripProfile = {
  rightPalmOffset: [0.002, -0.004, 0.002],
  leftPalmOffset: [-0.004, -0.006, 0.004],
  leftPalmStyle: 'cradle_under',
  showcaseHoldPosOffset: [0, 0.008, 0.018],
  showcaseHoldRotOffset: [0.02, 0.20, 0.02],
  rightFingers: {
    thumb: [0.60, 0.36, -0.22],
    index: 0.50,
    indexFire: 0.92,
    indexSafe: 0.16,
    middle: 1.18,
    ring: 1.24,
    pinky: 1.30,
    splaySpread: 0.05,
  },
  leftFingers: {
    thumb: [0.46, -0.32, 0.22],
    index: 0.92,
    middle: 1.00,
    ring: 1.06,
    pinky: 1.12,
    splaySpread: 0.058,
  },
};

export function getThirdPersonWeaponGripProfile(
  weaponId: WeaponId,
  supportStyle?: SupportGripStyle
): ThirdPersonWeaponGripProfile {
  const dedicated = FIRST_11_TP_GRIP_PROFILES[weaponId];
  if (dedicated) return dedicated;
  if (supportStyle === 'vertical_foregrip' || supportStyle === 'launcher_foregrip') {
    return {
      ...DEFAULT_TP_GRIP_PROFILE,
      leftPalmOffset: [-0.010, -0.012, 0.012],
      leftPalmStyle: 'vertical_wrap',
      leftFingers: {
        thumb: [0.74, -0.44, 0.26],
        index: 1.18,
        middle: 1.24,
        ring: 1.28,
        pinky: 1.32,
        splaySpread: 0.045,
      },
    };
  }
  if (supportStyle === 'chainsaw_top_bar') {
    return {
      ...DEFAULT_TP_GRIP_PROFILE,
      leftPalmOffset: [-0.008, 0.018, 0.008],
      leftPalmStyle: 'chainsaw_top_bar',
    };
  }
  if (supportStyle === 'pistol_two_hand_cup') {
    return {
      ...DEFAULT_TP_GRIP_PROFILE,
      leftPalmOffset: [-0.012, -0.006, 0.006],
      leftPalmStyle: 'pistol_cup',
      showcaseHoldPosOffset: [0, 0, 0],
      showcaseHoldRotOffset: [0, 0, 0],
    };
  }
  return DEFAULT_TP_GRIP_PROFILE;
}

export interface SolvedArmAngles {
  shoulderPitchX: number;
  shoulderYawY: number;
  shoulderRollZ: number;
  elbowBendX: number;
  elbowRollZ: number;
  wristPitchX: number;
  wristYawY: number;
  wristRollZ: number;
}

/**
 * Solves exact 3D two-bone IK for shoulder, elbow, and wrist rotations so a third-person character's
 * sculpted palm (`wristGroup` at L1=0.25 + L2=0.33, plus palm contact center ~0.043m distal) physically
 * wraps `targetBodyPos` in `bodyGroup` coordinates without overshooting into rails or floating off grips.
 */
export function solveAnalyticalArmPose(
  side: 'left' | 'right',
  shoulderPos: THREE.Vector3,
  targetBodyPos: THREE.Vector3,
  gunRotation: THREE.Euler,
  supportStyle: SupportGripStyle,
  leftPalmStyleOverride?: ThirdPersonLeftPalmStyle
): SolvedArmAngles {
  const L1 = 0.25; // Upper arm length (shoulder -> elbow)
  const L2 = 0.33; // Forearm length (elbow -> wrist joint)
  const sideSign = side === 'right' ? 1 : -1;

  // Compute weapon orthonormal basis in bodyGroup space first so we know exact palm orientation
  // and can back-calculate the anatomical wrist joint target from the desired palm contact point!
  _gunQuat.setFromEuler(gunRotation);
  _gunRight.set(1, 0, 0).applyQuaternion(_gunQuat);
  _gunUp.set(0, 1, 0).applyQuaternion(_gunQuat);
  _gunForward.set(0, 0, 1).applyQuaternion(_gunQuat); // +Z points from muzzle toward buttstock

  const effectiveLeftStyle: ThirdPersonLeftPalmStyle =
    leftPalmStyleOverride ??
    (supportStyle === 'chainsaw_top_bar'
      ? 'chainsaw_top_bar'
      : supportStyle === 'vertical_foregrip' || supportStyle === 'launcher_foregrip'
      ? 'vertical_wrap'
      : supportStyle === 'pistol_two_hand_cup'
      ? 'pistol_cup'
      : supportStyle === 'angled_foregrip'
      ? 'angled_foregrip'
      : 'cradle_under');

  // Back-calculate wrist joint position from desired palm contact center (`targetBodyPos`).
  // On our 3P Soldier/Vanguard rig, palm center sits ~0.042m distal along wrist local -Y,
  // and palmar grip surface sits ~0.015m inward from dorsal surface.
  if (side === 'right') {
    // Right hand distal (-Y) points forward-down toward trigger; dorsal (+X) faces +gunRight
    _desiredHandDir
      .copy(_gunForward)
      .negate()
      .addScaledVector(_gunUp, -0.22)
      .addScaledVector(_gunRight, -0.14)
      .normalize();
    _desiredHandNormal.copy(_gunRight).addScaledVector(_gunUp, 0.10).normalize();
    _palmBackWristTarget
      .copy(targetBodyPos)
      .addScaledVector(_desiredHandDir, -0.040)
      .addScaledVector(_desiredHandNormal, 0.015);
  } else if (effectiveLeftStyle === 'vertical_wrap' || effectiveLeftStyle === 'pistol_cup') {
    // Vertical foregrip / pistol cup: distal wraps forward-right around grip, dorsal (+Z) faces -gunRight
    _desiredHandDir
      .copy(_gunForward)
      .negate()
      .multiplyScalar(0.55)
      .addScaledVector(_gunRight, 0.80)
      .addScaledVector(_gunUp, -0.12)
      .normalize();
    _desiredHandNormal
      .copy(_gunRight)
      .negate()
      .addScaledVector(_gunUp, -0.22)
      .normalize();
    _palmBackWristTarget
      .copy(targetBodyPos)
      .addScaledVector(_desiredHandDir, -0.042)
      .addScaledVector(_desiredHandNormal, 0.017);
  } else if (effectiveLeftStyle === 'chainsaw_top_bar') {
    _desiredHandDir.copy(_gunRight).addScaledVector(_gunForward, -0.45).normalize();
    _desiredHandNormal.copy(_gunUp).addScaledVector(_gunRight, -0.25).normalize();
    _palmBackWristTarget
      .copy(targetBodyPos)
      .addScaledVector(_desiredHandDir, -0.040)
      .addScaledVector(_desiredHandNormal, 0.016);
  } else {
    // Angled foregrip / handguard cradle: palm cups UPWARD (+gunUp) beneath handguard,
    // dorsal (+Z) faces DOWNWARD (-gunUp) & slightly outward (-gunRight) so hand NEVER pierces top rail!
    _desiredHandDir
      .copy(_gunForward)
      .negate()
      .multiplyScalar(0.66)
      .addScaledVector(_gunRight, 0.72)
      .addScaledVector(_gunUp, 0.14)
      .normalize();
    _desiredHandNormal
      .copy(_gunUp)
      .negate()
      .multiplyScalar(0.84)
      .addScaledVector(_gunRight, -0.54)
      .normalize();
    _palmBackWristTarget
      .copy(targetBodyPos)
      .addScaledVector(_desiredHandDir, -0.042)
      .addScaledVector(_desiredHandNormal, 0.018);
  }

  _shoulderToTarget.subVectors(_palmBackWristTarget, shoulderPos);
  const rawDist = _shoulderToTarget.length();
  const maxReach = (L1 + L2) * 0.985;
  const minReach = Math.abs(L1 - L2) + 0.045;
  const d = THREE.MathUtils.clamp(rawDist, minReach, maxReach);

  if (rawDist > 1e-5) {
    _unitU.copy(_shoulderToTarget).divideScalar(rawDist);
  } else {
    _unitU.set(0, -0.7, -0.7).normalize();
  }

  // Law of cosines for distance `a` along S->T chord and elbow offset `h` along pole vector
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));

  // Anatomical elbow pole vector:
  // Right elbow tucks naturally down (-Y), slightly outward (+X), and back (+Z);
  // Left elbow hangs cleanly down (-Y), slightly outward (-X), and back (+Z) so forearm comes up from beneath!
  if (side === 'right') {
    _poleVec.set(0.36, -0.88, 0.30).normalize();
  } else if (effectiveLeftStyle === 'chainsaw_top_bar') {
    _poleVec.set(-0.72, 0.25, 0.28).normalize();
  } else if (effectiveLeftStyle === 'vertical_wrap') {
    _poleVec.set(-0.42, -0.86, 0.28).normalize();
  } else {
    _poleVec.set(-0.28, -0.92, 0.26).normalize();
  }

  // Project pole vector perpendicular to _unitU
  const dotPole = _poleVec.dot(_unitU);
  _polePerp.copy(_poleVec).addScaledVector(_unitU, -dotPole);
  if (_polePerp.lengthSq() < 1e-5) {
    _polePerp.set(sideSign, -1, 0.2).normalize();
  } else {
    _polePerp.normalize();
  }

  // Upper arm unit direction (S -> E) and forearm unit direction (E -> W)
  _uUpper
    .copy(_unitU)
    .multiplyScalar(a)
    .addScaledVector(_polePerp, h)
    .normalize();
  _uForearm
    .copy(_unitU)
    .multiplyScalar(d - a)
    .addScaledVector(_polePerp, -h)
    .normalize();

  // Interior bend angle at the elbow around local +X
  const cosBend = THREE.MathUtils.clamp(_uUpper.dot(_uForearm), -0.995, 0.995);
  const elbowBendX = Math.max(0.08, Math.acos(cosBend));

  // Orthonormal basis for shoulderGroup so local -Y aligns with _uUpper
  // and local +X is the elbow hinge axis (_polePerp x _unitU)
  _axisY.copy(_uUpper).negate();
  _axisX.crossVectors(_polePerp, _unitU).normalize();
  _axisZ.crossVectors(_axisX, _axisY).normalize();
  _axisX.crossVectors(_axisY, _axisZ).normalize();

  _rotMat.makeBasis(_axisX, _axisY, _axisZ);
  _solvedEuler.setFromRotationMatrix(_rotMat, 'XYZ');

  const elbowRollZ = 0;

  // Compute forearm body basis after bending elbow by +elbowBendX around local +X
  const forearmY = _wristY.copy(_uForearm).negate();
  const forearmZ = _wristZ.crossVectors(_axisX, forearmY).normalize();
  const forearmX = _wristX.crossVectors(forearmY, forearmZ).normalize();
  _forearmMat.makeBasis(forearmX, forearmY, forearmZ);
  _forearmInvMat.copy(_forearmMat).transpose();

  // Build exact anatomical wrist orientation aligned with grip/handguard while avoiding harsh kinks
  if (side === 'right') {
    // Right trigger hand: local -Y aligns toward pistol grip / trigger, +X dorsal faces +gunRight
    const targetY = _wristY.copy(_uForearm).lerp(_desiredHandDir, 0.52).negate().normalize();
    const targetX = _wristX.copy(_desiredHandNormal).normalize();
    const targetZ = _wristZ.crossVectors(targetX, targetY).normalize();
    targetX.crossVectors(targetY, targetZ).normalize();
    _targetWristMat.makeBasis(targetX, targetY, targetZ);
  } else {
    // Left support hand: local -Y follows forearm blended with forend wrap, +Z dorsal matches _desiredHandNormal
    const targetY = _wristY.copy(_uForearm).lerp(_desiredHandDir, 0.48).negate().normalize();
    const targetZ = _wristZ.copy(_desiredHandNormal).normalize();
    const targetX = _wristX.crossVectors(targetY, targetZ).normalize();
    targetZ.crossVectors(targetX, targetY).normalize();
    _targetWristMat.makeBasis(targetX, targetY, targetZ);
  }

  _localWristMat.multiplyMatrices(_forearmInvMat, _targetWristMat);
  _wristEuler.setFromRotationMatrix(_localWristMat, 'XYZ');

  const wristPitchX = THREE.MathUtils.clamp(_wristEuler.x, -0.52, 0.52);
  const wristYawY = THREE.MathUtils.clamp(_wristEuler.y, -0.62, 0.62);
  const wristRollZ = THREE.MathUtils.clamp(_wristEuler.z, -0.62, 0.62);

  return {
    shoulderPitchX: _solvedEuler.x,
    shoulderYawY: _solvedEuler.y,
    shoulderRollZ: _solvedEuler.z,
    elbowBendX,
    elbowRollZ,
    wristPitchX,
    wristYawY,
    wristRollZ,
  };
}

/**
 * Computes the exact 1:1 body-space positions of a third-person weapon's PrimaryGrip and SupportGrip
 * given `gunProp`'s current position, rotation, and scale, applying per-weapon calibrated palm contact
 * offsets so the right palm wraps the pistol grip and the left palm cradles the forend/foregrip cleanly.
 */
export function computeThirdPersonGripTargetsInBodySpace(
  weaponId: WeaponId,
  gunPos: THREE.Vector3,
  gunRot: THREE.Euler,
  tpScale: number,
  outPrimaryBodyPos: THREE.Vector3,
  outSupportBodyPos: THREE.Vector3
): WeaponGripAnchorConfig {
  const anchors = resolveWeaponGripAnchors(weaponId);
  const tpProfile = getThirdPersonWeaponGripProfile(weaponId, anchors.supportStyle);
  _gunQuat.setFromEuler(gunRot);

  _gunRight.set(1, 0, 0).applyQuaternion(_gunQuat);
  _gunUp.set(0, 1, 0).applyQuaternion(_gunQuat);
  _gunForward.set(0, 0, 1).applyQuaternion(_gunQuat);

  const effectiveScale = tpScale;

  // Per-weapon calibrated right palm contact center on the pistol grip
  const rX = (anchors.primaryGripPos.x + tpProfile.rightPalmOffset[0]) * effectiveScale;
  const rY = (anchors.primaryGripPos.y + tpProfile.rightPalmOffset[1]) * effectiveScale;
  const rZ = (anchors.primaryGripPos.z + tpProfile.rightPalmOffset[2]) * effectiveScale;

  outPrimaryBodyPos
    .copy(gunPos)
    .addScaledVector(_gunRight, rX)
    .addScaledVector(_gunUp, rY)
    .addScaledVector(_gunForward, rZ);

  // Per-weapon calibrated left palm contact center underneath handguard or on vertical foregrip
  const lX = (anchors.supportGripPos.x + tpProfile.leftPalmOffset[0]) * effectiveScale;
  const lY = (anchors.supportGripPos.y + tpProfile.leftPalmOffset[1]) * effectiveScale;
  const lZ = (anchors.supportGripPos.z + tpProfile.leftPalmOffset[2]) * effectiveScale;

  outSupportBodyPos
    .copy(gunPos)
    .addScaledVector(_gunRight, lX)
    .addScaledVector(_gunUp, lY)
    .addScaledVector(_gunForward, lZ);

  return anchors;
}

export function transformPointFromGunToBodySpace(
  localGunPoint: THREE.Vector3,
  gunPos: THREE.Vector3,
  gunRot: THREE.Euler,
  tpScale: number,
  outBodyPos: THREE.Vector3
): THREE.Vector3 {
  _gunQuat.setFromEuler(gunRot);
  const effectiveScale = tpScale;
  return outBodyPos
    .copy(localGunPoint)
    .multiplyScalar(effectiveScale)
    .applyQuaternion(_gunQuat)
    .add(gunPos);
}

