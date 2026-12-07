import { getWeaponOptic, isScopedOptic } from './weaponOptics.ts';
import {
  type AccentTone,
  type CatalogueEntry,
  type Delivery,
  type FireModeSpec,
  type ModelFamily,
  WEAPON_CATALOGUE,
} from './weaponCatalogue.ts';

export const LEGACY_WEAPON_IDS = [
  'assault_rifle',
  'heavy_assault_rifle',
  'burst_rifle',
  'precision_rifle',
  'heavy_rifle',
  'smg',
  'mp40_smg',
  'lightweight_smg',
  'suppressed_smg',
  'high_cap_smg',
  'sniper_rifle',
  'precision_bolt_sniper',
  'semi_auto_sniper',
  'heavy_marksman_rifle',
  'shotgun',
  'compact_shotgun',
  'combat_shotgun',
  'tactical_shotgun',
  'defensive_shotgun',
  'service_pistol',
  'heavy_pistol',
  'fast_draw_pistol',
  'suppressed_pistol',
  'plasma_rifle',
  'pulse_smg',
  'energy_marksman_rifle',
  'pulse_sidearm',
] as const;

export const FIRST_BATCH_CATALOGUE_IDS = [
  'ak47',
  'm4a1',
  'an94',
  'famas',
  'mp5',
  'vss',
  'm1014',
  'charge_buster',
  'awm',
  'desert_eagle',
  'usp',
  'flamethrower',
  'heatgun_plasma',
  'treatment_laser_gun',
  'treatment_gun',
  'shield_gun',
  'crossbow',
  'fgl24',
] as const;

export const REMAINING_CATALOGUE_IDS = [
  // Batch 2: Rifles & SMGs (16 new IDs; mp40_smg is in LEGACY_WEAPON_IDS)
  'aug',
  'g36',
  'groza',
  'kingfisher',
  'm7',
  'parafal',
  'scar',
  'xm8',
  'bizon',
  'cg15',
  'mac10',
  'p90',
  'skorp',
  'thompson',
  'ump',
  'vector',
  // Batch 3: Shotguns & Snipers (11)
  'm1887',
  'm590',
  'mag7',
  'spas12',
  'trogon',
  'hawk',
  'kar98k',
  'm24',
  'm82b',
  'vsk94',
  'treatment_sniper',
  // Batch 4: DMRs & LMGs (11)
  'ac80',
  'm14',
  'sks',
  'svd_dragunov',
  'winchester',
  'woodpecker',
  'gatling',
  'kord',
  'm249',
  'm60',
  'rpk',
  // Batch 5: Pistols & Launchers (9)
  'g18',
  'hand_cannon',
  'm1873',
  'm1917',
  'm500',
  'mini_uzi',
  'm79',
  'mgl140',
  'rgs50',
] as const;

export const CATALOGUE_WEAPON_IDS = [
  ...FIRST_BATCH_CATALOGUE_IDS,
  ...REMAINING_CATALOGUE_IDS,
] as const;

export const ALL_CATALOGUE_WEAPON_IDS = [
  ...FIRST_BATCH_CATALOGUE_IDS,
  'mp40_smg',
  ...REMAINING_CATALOGUE_IDS,
] as const;

export type LegacyWeaponId = (typeof LEGACY_WEAPON_IDS)[number];
export type FirstBatchCatalogueWeaponId = (typeof FIRST_BATCH_CATALOGUE_IDS)[number];
export type CatalogueWeaponId = (typeof CATALOGUE_WEAPON_IDS)[number];

export type WeaponId = LegacyWeaponId | CatalogueWeaponId;

export type WeaponCategory =
  | 'Rifle'
  | 'SMG'
  | 'Shotgun'
  | 'Sniper'
  | 'DMR'
  | 'LMG'
  | 'Pistol'
  | 'Launcher'
  | 'Bow'
  | 'Experimental';

export type WeaponArchetype =
  | 'assault_rifle'
  | 'smg'
  | 'sniper_rifle'
  | 'shotgun'
  | 'pistol'
  | 'experimental';

export type FireMode = FireModeSpec;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface WeaponViewmodelConfig {
  hipOffset: Vec3Like;
  adsOffset: Vec3Like;
  sprintOffset: Vec3Like;
  sprintRot: Vec3Like;
  reloadOffsetY: number;
  reloadPitch: number;
  recoilKickScale: number;
}

export const DEFAULT_VIEWMODEL_CONFIG: WeaponViewmodelConfig = {
  hipOffset: { x: 0.22, y: -0.155, z: -0.45 },
  adsOffset: { x: 0.0, y: -0.068, z: -0.3 },
  sprintOffset: { x: 0.22, y: -0.155, z: -0.45 },
  sprintRot: { x: -0.18, y: 0.16, z: 0 },
  reloadOffsetY: -0.2,
  reloadPitch: 0.22,
  recoilKickScale: 1.0,
};

/**
 * Returns the normalized first-person viewmodel scale for a weapon so pistols occupy ~22%
 * of screen width, SMGs ~30%, rifles/shotguns ~36%, and snipers/LMGs/launchers ~40-42%
 * at the default 75° horizontal/vertical FOV.
 */
export function getWeaponViewmodelScale(weapon?: WeaponDefinition): number {
  if (!weapon) return 0.7;
  if (weapon.category === 'Pistol' || weapon.archetype === 'pistol') return 0.56;
  if (weapon.category === 'SMG' || weapon.archetype === 'smg') return 0.65;
  if (weapon.category === 'Sniper' || weapon.category === 'DMR') return 0.66;
  if (weapon.category === 'LMG') return 0.68;
  if (weapon.category === 'Launcher' || weapon.category === 'Bow') return 0.68;
  if (weapon.category === 'Shotgun' || weapon.archetype === 'shotgun') return 0.69;
  return 0.7;
}

export interface WeaponChargeConfig {
  maxChargeSec: number;
  maxDamageMultiplier: number;
  minSpreadMultiplier: number;
}

export interface WeaponProjectileConfig {
  speed: number;
  gravity: number;
  lifetimeSec: number;
  explosionRadius?: number;
  explosionEdgeDamage?: number;
  selfDamageMultiplier?: number;
  backblastRadius?: number;
  backblastDamage?: number;
  altDirectDamage?: number;
}

export interface WeaponHeatConfig {
  heatPerShot: number;
  coolPerSec: number;
  overheatLockoutSec: number;
  coneHalfAngleRad: number;
  coneRays: number;
  burnDamagePerTick?: number;
  burnTickIntervalMs?: number;
  burnDurationSec?: number;
}

export interface WeaponShieldConfig {
  arcDeg: number;
  rangeM: number;
  maxPool: number;
  maxDurationSec: number;
  cooldownSec: number;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  shortCode: string;
  category: WeaponCategory;
  archetype?: WeaponArchetype;
  family?: ModelFamily;
  delivery?: Delivery;
  roleDescription: string;
  slot: 1 | 2 | 3 | 4;
  Automatic: boolean;
  fireMode?: FireMode;
  burstCount?: number;
  burstIntervalMs?: number;
  burstCooldownMs?: number;
  suppressed?: boolean;
  hasScope?: boolean;
  scopeZoomLevels?: number[];
  magazineSize: number;
  reserveAmmo: number;
  bodyDamage: number;
  headshotDamage: number;
  pelletsPerShot: number;
  fireIntervalMs: number;
  rpm: number;
  reloadDurationSec: number;
  switchDurationSec: number;
  falloffStartDist: number;
  falloffEndDist: number;
  minDamageRatio: number;
  maxRange: number;
  hipSpreadRad: number;
  adsSpreadRad: number;
  slideSpreadMultiplier: number;
  moveSpeedMultiplier: number;
  recoilPitchRad: number;
  recoilYawRad: number;
  recoilKickback: number;
  adsFov: number;
  accentColor: string;
  tracerColor: number;
  viewmodel?: Partial<WeaponViewmodelConfig>;
  chargeConfig?: WeaponChargeConfig;
  projectileConfig?: WeaponProjectileConfig;
  heatConfig?: WeaponHeatConfig;
  healAmount?: number;
  shieldConfig?: WeaponShieldConfig;
}

export function getWeaponViewmodelConfig(weapon?: WeaponDefinition): WeaponViewmodelConfig {
  const archDefaultHip: Vec3Like =
    weapon?.category === 'Pistol' || weapon?.archetype === 'pistol'
      ? { x: 0.18, y: -0.142, z: -0.39 }
      : weapon?.category === 'SMG' || weapon?.archetype === 'smg'
      ? { x: 0.2, y: -0.148, z: -0.42 }
      : weapon?.category === 'Sniper' || weapon?.category === 'DMR' || weapon?.category === 'LMG'
      ? { x: 0.22, y: -0.158, z: -0.49 }
      : DEFAULT_VIEWMODEL_CONFIG.hipOffset;
  if (!weapon?.viewmodel) {
    return {
      ...DEFAULT_VIEWMODEL_CONFIG,
      hipOffset: archDefaultHip,
      sprintOffset: archDefaultHip,
    };
  }
  const hipOffset = weapon.viewmodel.hipOffset ?? archDefaultHip;
  return {
    hipOffset,
    adsOffset: weapon.viewmodel.adsOffset ?? DEFAULT_VIEWMODEL_CONFIG.adsOffset,
    sprintOffset: weapon.viewmodel.sprintOffset ?? hipOffset,
    sprintRot: weapon.viewmodel.sprintRot ?? DEFAULT_VIEWMODEL_CONFIG.sprintRot,
    reloadOffsetY: weapon.viewmodel.reloadOffsetY ?? DEFAULT_VIEWMODEL_CONFIG.reloadOffsetY,
    reloadPitch: weapon.viewmodel.reloadPitch ?? DEFAULT_VIEWMODEL_CONFIG.reloadPitch,
    recoilKickScale: weapon.viewmodel.recoilKickScale ?? DEFAULT_VIEWMODEL_CONFIG.recoilKickScale,
  };
}

const CATALOGUE_BY_ID = new Map<string, CatalogueEntry>(
  WEAPON_CATALOGUE.map((entry) => [entry.id, entry])
);

const ACCENT_HEX_MAP: Record<AccentTone, { css: string; hex: number }> = {
  cyan: { css: '#06b6d4', hex: 0x22d3ee },
  blue: { css: '#0284c7', hex: 0x38bdf8 },
  violet: { css: '#9333ea', hex: 0xa78bfa },
  teal: { css: '#14b8a6', hex: 0x2dd4bf },
};

/**
 * Generates a full WeaponDefinition directly from a CatalogueEntry in shared/weaponCatalogue.ts
 * so damage, magazine/reserve, cadence, reload, spread, range, falloff, recoil, and movement speed
 * have a single source of truth.
 */
export function buildCatalogueWeaponDefinition(
  id: CatalogueWeaponId,
  overrides: Partial<WeaponDefinition> = {}
): WeaponDefinition {
  const entry = CATALOGUE_BY_ID.get(id);
  if (!entry) {
    throw new Error(`Missing weaponCatalogue entry for ${id}`);
  }
  const u = entry.tune;
  const accentInfo = ACCENT_HEX_MAP[entry.accent] || ACCENT_HEX_MAP.cyan;

  // Map catalogue category & family to real UI category, archetype, and default slot
  let category: WeaponCategory = 'Rifle';
  let archetype: WeaponArchetype = 'assault_rifle';
  let slot: 1 | 2 | 3 | 4 = 1;
  let minDamageRatio = 0.6;
  let adsFov = 54;
  let switchDurationSec = 0.25;
  let slideSpreadMultiplier = 0.85;

  if (entry.family === 'bow') {
    category = 'Bow';
    archetype = 'experimental';
    slot = 3;
    minDamageRatio = 0.85;
    adsFov = 56;
    switchDurationSec = 0.28;
    slideSpreadMultiplier = 0.9;
  } else if (entry.category === 'LAUNCHER') {
    category = 'Launcher';
    archetype = 'experimental';
    slot = 4;
    minDamageRatio = 0.8;
    adsFov = 58;
    switchDurationSec = 0.32;
    slideSpreadMultiplier = 0.95;
  } else if (entry.category === 'LMG') {
    category = 'LMG';
    archetype = 'assault_rifle';
    slot = 1;
    minDamageRatio = 0.65;
    adsFov = 56;
    switchDurationSec = 0.34;
    slideSpreadMultiplier = 1.0;
  } else if (entry.category === 'DMR') {
    category = 'DMR';
    archetype = 'sniper_rifle';
    slot = 3;
    minDamageRatio = 0.84;
    adsFov = 36;
    switchDurationSec = 0.32;
    slideSpreadMultiplier = 1.1;
  } else if (entry.family === 'energy' || entry.family === 'support' || entry.family === 'flame') {
    category =
      entry.category === 'SHOTGUN'
        ? 'Shotgun'
        : entry.category === 'SNIPER'
        ? 'Sniper'
        : entry.category === 'PISTOL'
        ? 'Pistol'
        : 'Experimental';
    archetype =
      entry.category === 'SHOTGUN'
        ? 'shotgun'
        : entry.category === 'SNIPER'
        ? 'sniper_rifle'
        : entry.category === 'PISTOL'
        ? 'pistol'
        : 'experimental';
    slot = entry.category === 'PISTOL' ? 4 : entry.category === 'SHOTGUN' ? 3 : 1;
    minDamageRatio = 0.72;
    adsFov = 56;
  } else if (entry.category === 'SMG') {
    category = 'SMG';
    archetype = 'smg';
    slot = 2;
    minDamageRatio = 0.48;
    adsFov = 62;
    switchDurationSec = 0.2;
    slideSpreadMultiplier = 0.65;
  } else if (entry.category === 'SHOTGUN') {
    category = 'Shotgun';
    archetype = 'shotgun';
    slot = 3;
    minDamageRatio = 0.32;
    adsFov = 62;
    switchDurationSec = 0.28;
    slideSpreadMultiplier = 0.88;
  } else if (entry.category === 'SNIPER') {
    category = 'Sniper';
    archetype = 'sniper_rifle';
    slot = 3;
    minDamageRatio = 0.86;
    adsFov = 24;
    switchDurationSec = 0.35;
    slideSpreadMultiplier = 1.15;
  } else if (entry.category === 'PISTOL') {
    category = 'Pistol';
    archetype = 'pistol';
    slot = 4;
    minDamageRatio = 0.55;
    adsFov = 64;
    switchDurationSec = 0.16;
    slideSpreadMultiplier = 0.72;
  }

  const isAuto = u.mode === 'auto' || u.mode === 'beam';
  const shortCode = entry.name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);

  return {
    id,
    name: entry.name,
    shortCode,
    category,
    archetype,
    family: entry.family,
    delivery: entry.delivery,
    roleDescription: entry.role,
    slot,
    Automatic: isAuto,
    fireMode: u.mode,
    magazineSize: u.mag,
    reserveAmmo: u.reserve,
    bodyDamage: u.body,
    headshotDamage: u.head,
    pelletsPerShot: u.pellets,
    fireIntervalMs: u.intervalMs,
    rpm: Math.max(1, Math.round(60000 / u.intervalMs)),
    reloadDurationSec: u.reloadSec,
    switchDurationSec,
    falloffStartDist: u.falloffStart,
    falloffEndDist: u.falloffEnd,
    minDamageRatio,
    maxRange: u.range,
    hipSpreadRad: u.hip,
    adsSpreadRad: u.ads,
    slideSpreadMultiplier,
    moveSpeedMultiplier: u.move,
    recoilPitchRad: u.recoilPitch,
    recoilYawRad: Math.round(u.recoilPitch * 0.28 * 10000) / 10000,
    recoilKickback: Math.min(0.14, Math.max(0.025, Math.round(u.recoilPitch * 2.2 * 1000) / 1000)),
    adsFov,
    accentColor: accentInfo.css,
    tracerColor: accentInfo.hex,
    ...overrides,
  };
}

export const WEAPONS: Record<WeaponId, WeaponDefinition> = {
  // ============================================================================
  // CATEGORY 1: ASSAULT RIFLES
  // ============================================================================
  assault_rifle: {
    id: 'assault_rifle',
    name: 'M416 VANGUARD',
    shortCode: 'M416',
    category: 'Rifle',
    archetype: 'assault_rifle',
    family: 'rifle',
    delivery: 'hitscan',
    roleDescription: 'Versatile Mid-Range Automatic',
    slot: 1,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 30,
    reserveAmmo: 120,
    bodyDamage: 25,
    headshotDamage: 38,
    pelletsPerShot: 1,
    fireIntervalMs: 125,
    rpm: 480,
    reloadDurationSec: 1.9,
    switchDurationSec: 0.25,
    falloffStartDist: 40,
    falloffEndDist: 80,
    minDamageRatio: 0.56,
    maxRange: 150,
    hipSpreadRad: 0.022,
    adsSpreadRad: 0.0035,
    slideSpreadMultiplier: 0.85,
    moveSpeedMultiplier: 0.96,
    recoilPitchRad: 0.016,
    recoilYawRad: 0.005,
    recoilKickback: 0.045,
    adsFov: 56,
    accentColor: '#06b6d4',
    tracerColor: 0x22d3ee,
    viewmodel: {
      hipOffset: { x: 0.145, y: -0.118, z: -0.325 },
      adsOffset: { x: 0.0, y: -0.052, z: -0.29 },
      recoilKickScale: 1.0,
    },
  },
  heavy_assault_rifle: {
    id: 'heavy_assault_rifle',
    name: 'ODEN-127',
    shortCode: 'ODEN',
    category: 'Rifle',
    archetype: 'assault_rifle',
    roleDescription: 'High-Caliber Stopping Power Rifle',
    slot: 1,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 25,
    reserveAmmo: 100,
    bodyDamage: 32,
    headshotDamage: 52,
    pelletsPerShot: 1,
    fireIntervalMs: 145,
    rpm: 414,
    reloadDurationSec: 2.15,
    switchDurationSec: 0.28,
    falloffStartDist: 45,
    falloffEndDist: 90,
    minDamageRatio: 0.65,
    maxRange: 160,
    hipSpreadRad: 0.025,
    adsSpreadRad: 0.004,
    slideSpreadMultiplier: 0.9,
    moveSpeedMultiplier: 0.92,
    recoilPitchRad: 0.021,
    recoilYawRad: 0.006,
    recoilKickback: 0.056,
    adsFov: 52,
    accentColor: '#0ea5e9',
    tracerColor: 0x38bdf8,
  },
  burst_rifle: {
    id: 'burst_rifle',
    name: 'M16A4',
    shortCode: 'M16A4',
    category: 'Rifle',
    archetype: 'assault_rifle',
    roleDescription: 'High-Velocity 3-Round Tactical Burst',
    slot: 1,
    Automatic: false,
    fireMode: 'burst',
    burstCount: 3,
    burstIntervalMs: 75,
    burstCooldownMs: 240,
    magazineSize: 30,
    reserveAmmo: 120,
    bodyDamage: 27,
    headshotDamage: 46,
    pelletsPerShot: 1,
    fireIntervalMs: 105,
    rpm: 571,
    reloadDurationSec: 1.85,
    switchDurationSec: 0.24,
    falloffStartDist: 48,
    falloffEndDist: 95,
    minDamageRatio: 0.68,
    maxRange: 165,
    hipSpreadRad: 0.016,
    adsSpreadRad: 0.0018,
    slideSpreadMultiplier: 0.8,
    moveSpeedMultiplier: 0.96,
    recoilPitchRad: 0.012,
    recoilYawRad: 0.0035,
    recoilKickback: 0.038,
    adsFov: 48,
    accentColor: '#38bdf8',
    tracerColor: 0x7dd3fc,
  },
  precision_rifle: {
    id: 'precision_rifle',
    name: 'ACR-6.8',
    shortCode: 'ACR',
    category: 'Rifle',
    archetype: 'assault_rifle',
    roleDescription: 'Competition Low-Drift Precision Rifle',
    slot: 1,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 28,
    reserveAmmo: 112,
    bodyDamage: 26,
    headshotDamage: 44,
    pelletsPerShot: 1,
    fireIntervalMs: 118,
    rpm: 508,
    reloadDurationSec: 1.8,
    switchDurationSec: 0.23,
    falloffStartDist: 44,
    falloffEndDist: 88,
    minDamageRatio: 0.62,
    maxRange: 160,
    hipSpreadRad: 0.018,
    adsSpreadRad: 0.002,
    slideSpreadMultiplier: 0.8,
    moveSpeedMultiplier: 0.97,
    recoilPitchRad: 0.012,
    recoilYawRad: 0.003,
    recoilKickback: 0.04,
    adsFov: 50,
    accentColor: '#22d3ee',
    tracerColor: 0x67e8f9,
  },
  heavy_rifle: {
    id: 'heavy_rifle',
    name: 'FAL-PARA',
    shortCode: 'FAL',
    category: 'Rifle',
    archetype: 'assault_rifle',
    roleDescription: 'Sustained-Fire Defensive Battle Rifle',
    slot: 1,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 36,
    reserveAmmo: 144,
    bodyDamage: 29,
    headshotDamage: 48,
    pelletsPerShot: 1,
    fireIntervalMs: 135,
    rpm: 444,
    reloadDurationSec: 2.3,
    switchDurationSec: 0.29,
    falloffStartDist: 46,
    falloffEndDist: 92,
    minDamageRatio: 0.64,
    maxRange: 160,
    hipSpreadRad: 0.024,
    adsSpreadRad: 0.0038,
    slideSpreadMultiplier: 0.9,
    moveSpeedMultiplier: 0.91,
    recoilPitchRad: 0.018,
    recoilYawRad: 0.0055,
    recoilKickback: 0.052,
    adsFov: 52,
    accentColor: '#0284c7',
    tracerColor: 0x38bdf8,
  },

  // ============================================================================
  // CATEGORY 2: SUBMACHINE GUNS (SMGs)
  // ============================================================================
  smg: {
    id: 'smg',
    name: 'KRISS K9',
    shortCode: 'KRISS',
    category: 'SMG',
    archetype: 'smg',
    roleDescription: 'High-Mobility Slide & CQC Shredder',
    slot: 2,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 40,
    reserveAmmo: 160,
    bodyDamage: 18,
    headshotDamage: 22,
    pelletsPerShot: 1,
    fireIntervalMs: 100,
    rpm: 600,
    reloadDurationSec: 1.55,
    switchDurationSec: 0.2,
    falloffStartDist: 20,
    falloffEndDist: 50,
    minDamageRatio: 0.45,
    maxRange: 110,
    hipSpreadRad: 0.026,
    adsSpreadRad: 0.008,
    slideSpreadMultiplier: 0.65,
    moveSpeedMultiplier: 1.02,
    recoilPitchRad: 0.013,
    recoilYawRad: 0.008,
    recoilKickback: 0.032,
    adsFov: 64,
    accentColor: '#a855f7',
    tracerColor: 0xc084fc,
    viewmodel: {
      hipOffset: { x: 0.21, y: -0.15, z: -0.42 },
      adsOffset: { x: 0.0, y: -0.061, z: -0.26 },
      recoilKickScale: 0.88,
    },
  },
  mp40_smg: {
    id: 'mp40_smg',
    name: 'MP40',
    shortCode: 'MP40',
    category: 'SMG',
    archetype: 'smg',
    roleDescription: 'Hard-Hitting Tactical Submachine Gun',
    slot: 2,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 32,
    reserveAmmo: 128,
    bodyDamage: 22,
    headshotDamage: 32,
    pelletsPerShot: 1,
    fireIntervalMs: 115,
    rpm: 522,
    reloadDurationSec: 1.6,
    switchDurationSec: 0.21,
    falloffStartDist: 24,
    falloffEndDist: 56,
    minDamageRatio: 0.5,
    maxRange: 115,
    hipSpreadRad: 0.022,
    adsSpreadRad: 0.006,
    slideSpreadMultiplier: 0.68,
    moveSpeedMultiplier: 1.01,
    recoilPitchRad: 0.014,
    recoilYawRad: 0.006,
    recoilKickback: 0.036,
    adsFov: 62,
    accentColor: '#9333ea',
    tracerColor: 0xd8b4fe,
  },
  lightweight_smg: {
    id: 'lightweight_smg',
    name: 'MP7A1',
    shortCode: 'MP7',
    category: 'SMG',
    archetype: 'smg',
    roleDescription: 'Featherweight Maximum Sprint-Slide PDW',
    slot: 2,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 36,
    reserveAmmo: 144,
    bodyDamage: 17,
    headshotDamage: 24,
    pelletsPerShot: 1,
    fireIntervalMs: 92,
    rpm: 652,
    reloadDurationSec: 1.35,
    switchDurationSec: 0.18,
    falloffStartDist: 18,
    falloffEndDist: 45,
    minDamageRatio: 0.44,
    maxRange: 105,
    hipSpreadRad: 0.02,
    adsSpreadRad: 0.007,
    slideSpreadMultiplier: 0.55,
    moveSpeedMultiplier: 1.06,
    recoilPitchRad: 0.011,
    recoilYawRad: 0.007,
    recoilKickback: 0.026,
    adsFov: 65,
    accentColor: '#c084fc',
    tracerColor: 0xe9d5ff,
  },
  suppressed_smg: {
    id: 'suppressed_smg',
    name: 'MP5-SD',
    shortCode: 'MP5-SD',
    category: 'SMG',
    archetype: 'smg',
    roleDescription: 'Integrally Suppressed Stealth Flanker',
    slot: 2,
    Automatic: true,
    fireMode: 'auto',
    suppressed: true,
    magazineSize: 34,
    reserveAmmo: 136,
    bodyDamage: 19,
    headshotDamage: 28,
    pelletsPerShot: 1,
    fireIntervalMs: 96,
    rpm: 625,
    reloadDurationSec: 1.48,
    switchDurationSec: 0.2,
    falloffStartDist: 20,
    falloffEndDist: 48,
    minDamageRatio: 0.48,
    maxRange: 110,
    hipSpreadRad: 0.02,
    adsSpreadRad: 0.0055,
    slideSpreadMultiplier: 0.62,
    moveSpeedMultiplier: 1.03,
    recoilPitchRad: 0.01,
    recoilYawRad: 0.005,
    recoilKickback: 0.025,
    adsFov: 63,
    accentColor: '#8b5cf6',
    tracerColor: 0xa78bfa,
  },
  high_cap_smg: {
    id: 'high_cap_smg',
    name: 'PP-90M1',
    shortCode: 'PP-90',
    category: 'SMG',
    archetype: 'smg',
    roleDescription: '50-Round Drum Objective Control SMG',
    slot: 2,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 50,
    reserveAmmo: 150,
    bodyDamage: 19,
    headshotDamage: 26,
    pelletsPerShot: 1,
    fireIntervalMs: 98,
    rpm: 612,
    reloadDurationSec: 1.85,
    switchDurationSec: 0.23,
    falloffStartDist: 22,
    falloffEndDist: 52,
    minDamageRatio: 0.48,
    maxRange: 112,
    hipSpreadRad: 0.025,
    adsSpreadRad: 0.0075,
    slideSpreadMultiplier: 0.7,
    moveSpeedMultiplier: 1.0,
    recoilPitchRad: 0.013,
    recoilYawRad: 0.0075,
    recoilKickback: 0.032,
    adsFov: 62,
    accentColor: '#7c3aed',
    tracerColor: 0xc4b5fd,
  },

  // ============================================================================
  // CATEGORY 3: SNIPER & MARKSMAN RIFLES
  // ============================================================================
  sniper_rifle: {
    id: 'sniper_rifle',
    name: 'DSR-50 LANCE',
    shortCode: 'DSR-50',
    category: 'Sniper',
    archetype: 'sniper_rifle',
    roleDescription: 'Precision Long-Range One-Shot Headshot',
    slot: 3,
    Automatic: false,
    fireMode: 'semi',
    hasScope: true,
    scopeZoomLevels: [2, 4, 8],
    magazineSize: 3,
    reserveAmmo: 18,
    bodyDamage: 75,
    headshotDamage: 100,
    pelletsPerShot: 1,
    fireIntervalMs: 1000,
    rpm: 60,
    reloadDurationSec: 2.6,
    switchDurationSec: 0.35,
    falloffStartDist: 120,
    falloffEndDist: 180,
    minDamageRatio: 0.85,
    maxRange: 220,
    hipSpreadRad: 0.075,
    adsSpreadRad: 0.0004,
    slideSpreadMultiplier: 1.15,
    moveSpeedMultiplier: 0.9,
    recoilPitchRad: 0.055,
    recoilYawRad: 0.01,
    recoilKickback: 0.11,
    adsFov: 28,
    accentColor: '#f59e0b',
    tracerColor: 0xfbbf24,
    viewmodel: {
      hipOffset: { x: 0.22, y: -0.158, z: -0.49 },
      adsOffset: { x: 0.0, y: -0.076, z: -0.28 },
      recoilKickScale: 1.25,
    },
  },
  precision_bolt_sniper: {
    id: 'precision_bolt_sniper',
    name: 'CHEYTAC M200',
    shortCode: 'M200',
    category: 'Sniper',
    archetype: 'sniper_rifle',
    roleDescription: 'Heavy Anti-Materiel Bolt-Action Sniper',
    slot: 3,
    Automatic: false,
    fireMode: 'semi',
    hasScope: true,
    scopeZoomLevels: [4, 8, 12],
    magazineSize: 5,
    reserveAmmo: 25,
    bodyDamage: 92,
    headshotDamage: 150,
    pelletsPerShot: 1,
    fireIntervalMs: 1120,
    rpm: 54,
    reloadDurationSec: 2.75,
    switchDurationSec: 0.38,
    falloffStartDist: 140,
    falloffEndDist: 200,
    minDamageRatio: 0.92,
    maxRange: 240,
    hipSpreadRad: 0.08,
    adsSpreadRad: 0.0002,
    slideSpreadMultiplier: 1.2,
    moveSpeedMultiplier: 0.87,
    recoilPitchRad: 0.068,
    recoilYawRad: 0.01,
    recoilKickback: 0.135,
    adsFov: 22,
    accentColor: '#d97706',
    tracerColor: 0xfde047,
  },
  semi_auto_sniper: {
    id: 'semi_auto_sniper',
    name: 'M110 SASS',
    shortCode: 'M110',
    category: 'Sniper',
    archetype: 'sniper_rifle',
    roleDescription: 'Rapid Two-Tap Semi-Automatic Sniper',
    slot: 3,
    Automatic: false,
    fireMode: 'semi',
    hasScope: true,
    scopeZoomLevels: [2, 4, 6],
    magazineSize: 8,
    reserveAmmo: 40,
    bodyDamage: 56,
    headshotDamage: 110,
    pelletsPerShot: 1,
    fireIntervalMs: 380,
    rpm: 158,
    reloadDurationSec: 2.2,
    switchDurationSec: 0.3,
    falloffStartDist: 95,
    falloffEndDist: 160,
    minDamageRatio: 0.85,
    maxRange: 200,
    hipSpreadRad: 0.048,
    adsSpreadRad: 0.0008,
    slideSpreadMultiplier: 1.05,
    moveSpeedMultiplier: 0.92,
    recoilPitchRad: 0.036,
    recoilYawRad: 0.007,
    recoilKickback: 0.08,
    adsFov: 30,
    accentColor: '#eab308',
    tracerColor: 0xfacc15,
  },
  heavy_marksman_rifle: {
    id: 'heavy_marksman_rifle',
    name: 'MK14 EBR',
    shortCode: 'MK14',
    category: 'Sniper',
    archetype: 'sniper_rifle',
    roleDescription: 'Designated Marksman Counter-Sniper',
    slot: 4,
    Automatic: false,
    fireMode: 'semi',
    hasScope: true,
    scopeZoomLevels: [2, 4],
    magazineSize: 12,
    reserveAmmo: 60,
    bodyDamage: 48,
    headshotDamage: 102,
    pelletsPerShot: 1,
    fireIntervalMs: 280,
    rpm: 214,
    reloadDurationSec: 2.0,
    switchDurationSec: 0.28,
    falloffStartDist: 75,
    falloffEndDist: 140,
    minDamageRatio: 0.8,
    maxRange: 185,
    hipSpreadRad: 0.035,
    adsSpreadRad: 0.001,
    slideSpreadMultiplier: 0.95,
    moveSpeedMultiplier: 0.94,
    recoilPitchRad: 0.028,
    recoilYawRad: 0.005,
    recoilKickback: 0.065,
    adsFov: 36,
    accentColor: '#fbbf24',
    tracerColor: 0xfde68a,
  },

  // ============================================================================
  // CATEGORY 4: SHOTGUNS
  // ============================================================================
  shotgun: {
    id: 'shotgun',
    name: 'M870 BREACHER',
    shortCode: 'M870',
    category: 'Shotgun',
    archetype: 'shotgun',
    roleDescription: '13-Pellet Close-Quarters Devastator',
    slot: 4,
    Automatic: false,
    fireMode: 'semi',
    magazineSize: 2,
    reserveAmmo: 24,
    bodyDamage: 10, // 10 per pellet * 13 pellets = 130 max body damage
    headshotDamage: 14, // 14 per pellet * 13 pellets = 182 max headshot damage
    pelletsPerShot: 13,
    fireIntervalMs: 600,
    rpm: 100,
    reloadDurationSec: 2.1,
    switchDurationSec: 0.28,
    falloffStartDist: 5,
    falloffEndDist: 15,
    minDamageRatio: 0.3,
    maxRange: 40,
    hipSpreadRad: 0.068,
    adsSpreadRad: 0.044,
    slideSpreadMultiplier: 0.9,
    moveSpeedMultiplier: 0.98,
    recoilPitchRad: 0.048,
    recoilYawRad: 0.012,
    recoilKickback: 0.095,
    adsFov: 62,
    accentColor: '#ef4444',
    tracerColor: 0xf87171,
    viewmodel: {
      hipOffset: { x: 0.23, y: -0.155, z: -0.44 },
      adsOffset: { x: 0.0, y: -0.052, z: -0.3 },
      recoilKickScale: 1.15,
    },
  },
  compact_shotgun: {
    id: 'compact_shotgun',
    name: 'SUPER-SHORTY',
    shortCode: 'SHORTY',
    category: 'Shotgun',
    archetype: 'shotgun',
    roleDescription: 'Fast-Handling CQB Entry Scattergun',
    slot: 2,
    Automatic: false,
    fireMode: 'semi',
    magazineSize: 5,
    reserveAmmo: 30,
    bodyDamage: 9,
    headshotDamage: 13,
    pelletsPerShot: 11,
    fireIntervalMs: 500,
    rpm: 120,
    reloadDurationSec: 1.75,
    switchDurationSec: 0.22,
    falloffStartDist: 5,
    falloffEndDist: 14,
    minDamageRatio: 0.28,
    maxRange: 36,
    hipSpreadRad: 0.072,
    adsSpreadRad: 0.048,
    slideSpreadMultiplier: 0.8,
    moveSpeedMultiplier: 1.04,
    recoilPitchRad: 0.044,
    recoilYawRad: 0.014,
    recoilKickback: 0.085,
    adsFov: 64,
    accentColor: '#f43f5e',
    tracerColor: 0xfda4af,
  },
  combat_shotgun: {
    id: 'combat_shotgun',
    name: 'AA-12 DRUM',
    shortCode: 'AA-12',
    category: 'Shotgun',
    archetype: 'shotgun',
    roleDescription: 'Drum-Fed Rapid Follow-Up Buckshot',
    slot: 2,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 8,
    reserveAmmo: 32,
    bodyDamage: 8,
    headshotDamage: 12,
    pelletsPerShot: 10,
    fireIntervalMs: 360,
    rpm: 166,
    reloadDurationSec: 2.3,
    switchDurationSec: 0.28,
    falloffStartDist: 6,
    falloffEndDist: 16,
    minDamageRatio: 0.3,
    maxRange: 38,
    hipSpreadRad: 0.065,
    adsSpreadRad: 0.042,
    slideSpreadMultiplier: 0.88,
    moveSpeedMultiplier: 0.96,
    recoilPitchRad: 0.038,
    recoilYawRad: 0.012,
    recoilKickback: 0.08,
    adsFov: 60,
    accentColor: '#dc2626',
    tracerColor: 0xf87171,
  },
  tactical_shotgun: {
    id: 'tactical_shotgun',
    name: 'KSG-12',
    shortCode: 'KSG-12',
    category: 'Shotgun',
    archetype: 'shotgun',
    roleDescription: 'Choke-Bored Tight Grouping Shotgun',
    slot: 4,
    Automatic: false,
    fireMode: 'semi',
    magazineSize: 6,
    reserveAmmo: 30,
    bodyDamage: 10,
    headshotDamage: 15,
    pelletsPerShot: 11,
    fireIntervalMs: 560,
    rpm: 107,
    reloadDurationSec: 1.95,
    switchDurationSec: 0.25,
    falloffStartDist: 7,
    falloffEndDist: 20,
    minDamageRatio: 0.35,
    maxRange: 44,
    hipSpreadRad: 0.052,
    adsSpreadRad: 0.028,
    slideSpreadMultiplier: 0.85,
    moveSpeedMultiplier: 0.99,
    recoilPitchRad: 0.046,
    recoilYawRad: 0.01,
    recoilKickback: 0.09,
    adsFov: 58,
    accentColor: '#e11d48',
    tracerColor: 0xfb7185,
  },
  defensive_shotgun: {
    id: 'defensive_shotgun',
    name: 'SAIGA-12K',
    shortCode: 'SAIGA',
    category: 'Shotgun',
    archetype: 'shotgun',
    roleDescription: 'Heavy Zone-Denial Anchor Scattergun',
    slot: 3,
    Automatic: false,
    fireMode: 'semi',
    magazineSize: 6,
    reserveAmmo: 30,
    bodyDamage: 10,
    headshotDamage: 15,
    pelletsPerShot: 13,
    fireIntervalMs: 650,
    rpm: 92,
    reloadDurationSec: 2.25,
    switchDurationSec: 0.29,
    falloffStartDist: 6,
    falloffEndDist: 17,
    minDamageRatio: 0.32,
    maxRange: 40,
    hipSpreadRad: 0.064,
    adsSpreadRad: 0.038,
    slideSpreadMultiplier: 0.92,
    moveSpeedMultiplier: 0.96,
    recoilPitchRad: 0.052,
    recoilYawRad: 0.013,
    recoilKickback: 0.105,
    adsFov: 60,
    accentColor: '#be123c',
    tracerColor: 0xf43f5e,
  },

  // ============================================================================
  // CATEGORY 5: PISTOLS & SIDEARMS
  // ============================================================================
  service_pistol: {
    id: 'service_pistol',
    name: 'M9A3 BERETTA',
    shortCode: 'M9A3',
    category: 'Pistol',
    archetype: 'pistol',
    roleDescription: 'Fast-Swap Precision Tactical Sidearm',
    slot: 4,
    Automatic: false,
    fireMode: 'semi',
    magazineSize: 15,
    reserveAmmo: 75,
    bodyDamage: 26,
    headshotDamage: 52,
    pelletsPerShot: 1,
    fireIntervalMs: 140,
    rpm: 428,
    reloadDurationSec: 1.15,
    switchDurationSec: 0.14,
    falloffStartDist: 20,
    falloffEndDist: 48,
    minDamageRatio: 0.58,
    maxRange: 100,
    hipSpreadRad: 0.015,
    adsSpreadRad: 0.0025,
    slideSpreadMultiplier: 0.7,
    moveSpeedMultiplier: 1.05,
    recoilPitchRad: 0.015,
    recoilYawRad: 0.004,
    recoilKickback: 0.032,
    adsFov: 64,
    accentColor: '#10b981',
    tracerColor: 0x34d399,
  },
  heavy_pistol: {
    id: 'heavy_pistol',
    name: 'PYTHON .357',
    shortCode: 'PYTHON',
    category: 'Pistol',
    archetype: 'pistol',
    roleDescription: 'High-Caliber Magnum Hand Cannon',
    slot: 3,
    Automatic: false,
    fireMode: 'semi',
    magazineSize: 8,
    reserveAmmo: 48,
    bodyDamage: 52,
    headshotDamage: 104,
    pelletsPerShot: 1,
    fireIntervalMs: 280,
    rpm: 214,
    reloadDurationSec: 1.4,
    switchDurationSec: 0.18,
    falloffStartDist: 28,
    falloffEndDist: 65,
    minDamageRatio: 0.7,
    maxRange: 120,
    hipSpreadRad: 0.022,
    adsSpreadRad: 0.0015,
    slideSpreadMultiplier: 0.8,
    moveSpeedMultiplier: 1.02,
    recoilPitchRad: 0.038,
    recoilYawRad: 0.007,
    recoilKickback: 0.072,
    adsFov: 60,
    accentColor: '#059669',
    tracerColor: 0x6ee7b7,
  },
  fast_draw_pistol: {
    id: 'fast_draw_pistol',
    name: 'M93R RAFICA',
    shortCode: 'M93R',
    category: 'Pistol',
    archetype: 'pistol',
    roleDescription: 'Automatic Compensated Machine-Pistol',
    slot: 3,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 22,
    reserveAmmo: 88,
    bodyDamage: 18,
    headshotDamage: 32,
    pelletsPerShot: 1,
    fireIntervalMs: 85,
    rpm: 705,
    reloadDurationSec: 1.1,
    switchDurationSec: 0.12,
    falloffStartDist: 15,
    falloffEndDist: 38,
    minDamageRatio: 0.48,
    maxRange: 90,
    hipSpreadRad: 0.022,
    adsSpreadRad: 0.006,
    slideSpreadMultiplier: 0.65,
    moveSpeedMultiplier: 1.07,
    recoilPitchRad: 0.012,
    recoilYawRad: 0.0065,
    recoilKickback: 0.026,
    adsFov: 65,
    accentColor: '#34d399',
    tracerColor: 0xa7f3d0,
  },
  suppressed_pistol: {
    id: 'suppressed_pistol',
    name: 'MK23 SOCOM',
    shortCode: 'MK23',
    category: 'Pistol',
    archetype: 'pistol',
    roleDescription: 'Spec-Ops Suppressed Precision Sidearm',
    slot: 4,
    Automatic: false,
    fireMode: 'semi',
    suppressed: true,
    magazineSize: 16,
    reserveAmmo: 80,
    bodyDamage: 28,
    headshotDamage: 56,
    pelletsPerShot: 1,
    fireIntervalMs: 145,
    rpm: 414,
    reloadDurationSec: 1.15,
    switchDurationSec: 0.14,
    falloffStartDist: 22,
    falloffEndDist: 52,
    minDamageRatio: 0.6,
    maxRange: 105,
    hipSpreadRad: 0.013,
    adsSpreadRad: 0.0018,
    slideSpreadMultiplier: 0.68,
    moveSpeedMultiplier: 1.05,
    recoilPitchRad: 0.012,
    recoilYawRad: 0.003,
    recoilKickback: 0.026,
    adsFov: 62,
    accentColor: '#14b8a6',
    tracerColor: 0x5eead4,
  },

  // ============================================================================
  // CATEGORY 6: EXPERIMENTAL ENERGY WEAPONS
  // ============================================================================
  plasma_rifle: {
    id: 'plasma_rifle',
    name: 'HYPERION-X',
    shortCode: 'HYPERION',
    category: 'Experimental',
    archetype: 'experimental',
    roleDescription: 'Directed-Energy Thermal Plasma Rifle',
    slot: 1,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 32,
    reserveAmmo: 128,
    bodyDamage: 27,
    headshotDamage: 46,
    pelletsPerShot: 1,
    fireIntervalMs: 115,
    rpm: 522,
    reloadDurationSec: 1.95,
    switchDurationSec: 0.25,
    falloffStartDist: 50,
    falloffEndDist: 100,
    minDamageRatio: 0.75,
    maxRange: 165,
    hipSpreadRad: 0.016,
    adsSpreadRad: 0.002,
    slideSpreadMultiplier: 0.78,
    moveSpeedMultiplier: 0.96,
    recoilPitchRad: 0.013,
    recoilYawRad: 0.004,
    recoilKickback: 0.038,
    adsFov: 54,
    accentColor: '#ec4899',
    tracerColor: 0xf472b6,
  },
  pulse_smg: {
    id: 'pulse_smg',
    name: 'VOLT-PDW',
    shortCode: 'VOLT',
    category: 'Experimental',
    archetype: 'experimental',
    roleDescription: 'Overclocked Magnetic-Pulse CQB SMG',
    slot: 2,
    Automatic: true,
    fireMode: 'auto',
    magazineSize: 42,
    reserveAmmo: 168,
    bodyDamage: 19,
    headshotDamage: 28,
    pelletsPerShot: 1,
    fireIntervalMs: 92,
    rpm: 652,
    reloadDurationSec: 1.45,
    switchDurationSec: 0.19,
    falloffStartDist: 22,
    falloffEndDist: 55,
    minDamageRatio: 0.55,
    maxRange: 115,
    hipSpreadRad: 0.021,
    adsSpreadRad: 0.006,
    slideSpreadMultiplier: 0.62,
    moveSpeedMultiplier: 1.03,
    recoilPitchRad: 0.011,
    recoilYawRad: 0.006,
    recoilKickback: 0.028,
    adsFov: 62,
    accentColor: '#d946ef',
    tracerColor: 0xe879f9,
  },
  energy_marksman_rifle: {
    id: 'energy_marksman_rifle',
    name: 'ARCLIGHT DMR',
    shortCode: 'ARCLIGHT',
    category: 'Experimental',
    archetype: 'experimental',
    roleDescription: 'Focused Particle-Beam Scoped Marksman',
    slot: 3,
    Automatic: false,
    fireMode: 'semi',
    hasScope: true,
    scopeZoomLevels: [2, 4, 6],
    magazineSize: 10,
    reserveAmmo: 50,
    bodyDamage: 54,
    headshotDamage: 108,
    pelletsPerShot: 1,
    fireIntervalMs: 320,
    rpm: 187,
    reloadDurationSec: 2.0,
    switchDurationSec: 0.28,
    falloffStartDist: 90,
    falloffEndDist: 160,
    minDamageRatio: 0.88,
    maxRange: 205,
    hipSpreadRad: 0.032,
    adsSpreadRad: 0.0003,
    slideSpreadMultiplier: 0.9,
    moveSpeedMultiplier: 0.93,
    recoilPitchRad: 0.028,
    recoilYawRad: 0.004,
    recoilKickback: 0.06,
    adsFov: 30,
    accentColor: '#f43f5e',
    tracerColor: 0xfb7185,
  },
  pulse_sidearm: {
    id: 'pulse_sidearm',
    name: 'ION-TALON',
    shortCode: 'TALON',
    category: 'Experimental',
    archetype: 'experimental',
    roleDescription: 'Arc-Capacitor High-Velocity Sidearm',
    slot: 4,
    Automatic: false,
    fireMode: 'semi',
    magazineSize: 14,
    reserveAmmo: 70,
    bodyDamage: 30,
    headshotDamage: 60,
    pelletsPerShot: 1,
    fireIntervalMs: 155,
    rpm: 387,
    reloadDurationSec: 1.2,
    switchDurationSec: 0.14,
    falloffStartDist: 30,
    falloffEndDist: 70,
    minDamageRatio: 0.72,
    maxRange: 115,
    hipSpreadRad: 0.014,
    adsSpreadRad: 0.0018,
    slideSpreadMultiplier: 0.68,
    moveSpeedMultiplier: 1.05,
    recoilPitchRad: 0.014,
    recoilYawRad: 0.0035,
    recoilKickback: 0.03,
    adsFov: 62,
    accentColor: '#06b6d4',
    tracerColor: 0x22d3ee,
  },

  // ============================================================================
  // CATALOGUE FIRST-BATCH & SPECIAL-MECHANICS WEAPONS (Generated from weaponCatalogue.ts)
  // ============================================================================
  ak47: buildCatalogueWeaponDefinition('ak47', {
    shortCode: 'AK-47',
    viewmodel: {
      hipOffset: { x: 0.23, y: -0.155, z: -0.44 },
      adsOffset: { x: 0.0, y: -0.054, z: -0.3 },
      recoilKickScale: 1.12,
    },
  }),
  m4a1: buildCatalogueWeaponDefinition('m4a1', {
    shortCode: 'M4A1',
    viewmodel: {
      hipOffset: { x: 0.22, y: -0.152, z: -0.43 },
      adsOffset: { x: 0.0, y: -0.056, z: -0.29 },
      recoilKickScale: 0.95,
    },
  }),
  an94: buildCatalogueWeaponDefinition('an94', {
    shortCode: 'AN-94',
    burstCount: 2,
    burstIntervalMs: 82,
    burstCooldownMs: 280,
    viewmodel: {
      hipOffset: { x: 0.23, y: -0.155, z: -0.44 },
      adsOffset: { x: 0.0, y: -0.055, z: -0.29 },
      recoilKickScale: 0.9,
    },
  }),
  famas: buildCatalogueWeaponDefinition('famas', {
    shortCode: 'FAMAS',
    burstCount: 3,
    burstIntervalMs: 68,
    burstCooldownMs: 240,
    viewmodel: {
      hipOffset: { x: 0.22, y: -0.158, z: -0.41 },
      adsOffset: { x: 0.0, y: -0.068, z: -0.27 },
      recoilKickScale: 0.88,
    },
  }),
  mp5: buildCatalogueWeaponDefinition('mp5', {
    shortCode: 'MP5',
    viewmodel: {
      hipOffset: { x: 0.21, y: -0.148, z: -0.41 },
      adsOffset: { x: 0.0, y: -0.058, z: -0.27 },
      recoilKickScale: 0.85,
    },
  }),
  vss: buildCatalogueWeaponDefinition('vss', {
    shortCode: 'VSS',
    suppressed: true,
    hasScope: true,
    scopeZoomLevels: [2, 4],
    adsFov: 36,
    viewmodel: {
      hipOffset: { x: 0.22, y: -0.155, z: -0.44 },
      adsOffset: { x: 0.0, y: -0.068, z: -0.28 },
      recoilKickScale: 0.82,
    },
  }),
  m1014: buildCatalogueWeaponDefinition('m1014', {
    shortCode: 'M1014',
    viewmodel: {
      hipOffset: { x: 0.23, y: -0.155, z: -0.44 },
      adsOffset: { x: 0.0, y: -0.053, z: -0.3 },
      recoilKickScale: 1.1,
    },
  }),
  charge_buster: buildCatalogueWeaponDefinition('charge_buster', {
    shortCode: 'CHG-BST',
    chargeConfig: {
      maxChargeSec: 0.6,
      maxDamageMultiplier: 1.4,
      minSpreadMultiplier: 0.75,
    },
    viewmodel: {
      hipOffset: { x: 0.23, y: -0.156, z: -0.43 },
      adsOffset: { x: 0.0, y: -0.056, z: -0.29 },
      recoilKickScale: 1.18,
    },
  }),
  awm: buildCatalogueWeaponDefinition('awm', {
    shortCode: 'AWM',
    hasScope: true,
    scopeZoomLevels: [4, 8, 12],
    adsFov: 22,
    viewmodel: {
      hipOffset: { x: 0.24, y: -0.16, z: -0.46 },
      adsOffset: { x: 0.0, y: -0.078, z: -0.28 },
      recoilKickScale: 1.3,
    },
  }),
  desert_eagle: buildCatalogueWeaponDefinition('desert_eagle', {
    shortCode: 'DEAGLE',
    viewmodel: {
      hipOffset: { x: 0.19, y: -0.145, z: -0.38 },
      adsOffset: { x: 0.0, y: -0.048, z: -0.25 },
      recoilKickScale: 1.22,
    },
  }),
  usp: buildCatalogueWeaponDefinition('usp', {
    shortCode: 'USP',
    suppressed: true,
    viewmodel: {
      hipOffset: { x: 0.18, y: -0.142, z: -0.37 },
      adsOffset: { x: 0.0, y: -0.046, z: -0.25 },
      recoilKickScale: 0.85,
    },
  }),
  flamethrower: buildCatalogueWeaponDefinition('flamethrower', {
    shortCode: 'FLAME',
    heatConfig: {
      heatPerShot: 0.035,
      coolPerSec: 0.4,
      overheatLockoutSec: 1.4,
      coneHalfAngleRad: 0.26,
      coneRays: 7,
      burnDamagePerTick: 3,
      burnTickIntervalMs: 300,
      burnDurationSec: 1.5,
    },
    viewmodel: {
      hipOffset: { x: 0.22, y: -0.158, z: -0.41 },
      adsOffset: { x: 0.0, y: -0.054, z: -0.28 },
      recoilKickScale: 0.65,
    },
  }),
  heatgun_plasma: buildCatalogueWeaponDefinition('heatgun_plasma', {
    shortCode: 'PLASMA',
    heatConfig: {
      heatPerShot: 0.045,
      coolPerSec: 0.35,
      overheatLockoutSec: 1.6,
      coneHalfAngleRad: 0.22,
      coneRays: 7,
    },
    projectileConfig: {
      speed: 35,
      gravity: 2.0,
      lifetimeSec: 3.0,
      explosionRadius: 1.8,
      explosionEdgeDamage: 25,
      selfDamageMultiplier: 0.5,
      altDirectDamage: 55,
    },
    viewmodel: {
      hipOffset: { x: 0.23, y: -0.158, z: -0.43 },
      adsOffset: { x: 0.0, y: -0.056, z: -0.29 },
      recoilKickScale: 0.75,
    },
  }),
  treatment_laser_gun: buildCatalogueWeaponDefinition('treatment_laser_gun', {
    shortCode: 'TRT-LSR',
    healAmount: 6,
    viewmodel: {
      hipOffset: { x: 0.22, y: -0.152, z: -0.43 },
      adsOffset: { x: 0.0, y: -0.054, z: -0.29 },
      recoilKickScale: 0.6,
    },
  }),
  treatment_gun: buildCatalogueWeaponDefinition('treatment_gun', {
    shortCode: 'TRT-GUN',
    healAmount: 20,
    viewmodel: {
      hipOffset: { x: 0.18, y: -0.142, z: -0.37 },
      adsOffset: { x: 0.0, y: -0.046, z: -0.25 },
      recoilKickScale: 0.7,
    },
  }),
  shield_gun: buildCatalogueWeaponDefinition('shield_gun', {
    shortCode: 'SHD-GUN',
    shieldConfig: {
      arcDeg: 110,
      rangeM: 2.0,
      maxPool: 100,
      maxDurationSec: 4.0,
      cooldownSec: 3.0,
    },
    viewmodel: {
      hipOffset: { x: 0.23, y: -0.158, z: -0.42 },
      adsOffset: { x: 0.0, y: -0.058, z: -0.28 },
      recoilKickScale: 0.75,
    },
  }),
  crossbow: buildCatalogueWeaponDefinition('crossbow', {
    shortCode: 'XBOW',
    suppressed: true,
    projectileConfig: {
      speed: 90,
      gravity: 9.8,
      lifetimeSec: 4.0,
    },
    viewmodel: {
      hipOffset: { x: 0.22, y: -0.155, z: -0.43 },
      adsOffset: { x: 0.0, y: -0.054, z: -0.28 },
      recoilKickScale: 0.9,
    },
  }),
  fgl24: buildCatalogueWeaponDefinition('fgl24', {
    shortCode: 'FGL-24',
    projectileConfig: {
      speed: 30,
      gravity: 9.8,
      lifetimeSec: 4.0,
      explosionRadius: 4.2,
      explosionEdgeDamage: 24,
      selfDamageMultiplier: 0.5,
    },
    viewmodel: {
      hipOffset: { x: 0.22, y: -0.156, z: -0.41 },
      adsOffset: { x: 0.0, y: -0.056, z: -0.28 },
      recoilKickScale: 1.2,
    },
  }),

  // ============================================================================
  // BATCHES 2–5: REMAINING 47 CATALOGUE WEAPONS
  // ============================================================================
  aug: buildCatalogueWeaponDefinition('aug', { shortCode: 'AUG', adsFov: 38 }),
  g36: buildCatalogueWeaponDefinition('g36', { shortCode: 'G36' }),
  groza: buildCatalogueWeaponDefinition('groza', { shortCode: 'GROZA' }),
  kingfisher: buildCatalogueWeaponDefinition('kingfisher', { shortCode: 'K-FISH' }),
  m7: buildCatalogueWeaponDefinition('m7', { shortCode: 'M7' }),
  parafal: buildCatalogueWeaponDefinition('parafal', { shortCode: 'PFAL' }),
  scar: buildCatalogueWeaponDefinition('scar', { shortCode: 'SCAR' }),
  xm8: buildCatalogueWeaponDefinition('xm8', { shortCode: 'XM8' }),
  bizon: buildCatalogueWeaponDefinition('bizon', { shortCode: 'BIZON' }),
  cg15: buildCatalogueWeaponDefinition('cg15', { shortCode: 'CG-15' }),
  mac10: buildCatalogueWeaponDefinition('mac10', { shortCode: 'MAC-10' }),
  p90: buildCatalogueWeaponDefinition('p90', { shortCode: 'P90' }),
  skorp: buildCatalogueWeaponDefinition('skorp', { shortCode: 'SKORP' }),
  thompson: buildCatalogueWeaponDefinition('thompson', { shortCode: 'THOMP' }),
  ump: buildCatalogueWeaponDefinition('ump', { shortCode: 'UMP' }),
  vector: buildCatalogueWeaponDefinition('vector', { shortCode: 'VECTOR' }),
  m1887: buildCatalogueWeaponDefinition('m1887', { shortCode: 'M1887' }),
  m590: buildCatalogueWeaponDefinition('m590', { shortCode: 'M590' }),
  mag7: buildCatalogueWeaponDefinition('mag7', { shortCode: 'MAG-7' }),
  spas12: buildCatalogueWeaponDefinition('spas12', { shortCode: 'SPAS12' }),
  trogon: buildCatalogueWeaponDefinition('trogon', { shortCode: 'TROGON' }),
  hawk: buildCatalogueWeaponDefinition('hawk', { shortCode: 'HAWK', adsFov: 28 }),
  kar98k: buildCatalogueWeaponDefinition('kar98k', { shortCode: 'KAR98K', adsFov: 24 }),
  m24: buildCatalogueWeaponDefinition('m24', { shortCode: 'M24', adsFov: 24 }),
  m82b: buildCatalogueWeaponDefinition('m82b', { shortCode: 'M82B', adsFov: 22 }),
  vsk94: buildCatalogueWeaponDefinition('vsk94', {
    shortCode: 'VSK-94',
    suppressed: true,
    adsFov: 30,
  }),
  treatment_sniper: buildCatalogueWeaponDefinition('treatment_sniper', {
    shortCode: 'TRT-SNP',
    healAmount: 45,
    adsFov: 26,
  }),
  ac80: buildCatalogueWeaponDefinition('ac80', { shortCode: 'AC-80', adsFov: 36 }),
  m14: buildCatalogueWeaponDefinition('m14', { shortCode: 'M14' }),
  sks: buildCatalogueWeaponDefinition('sks', { shortCode: 'SKS' }),
  svd_dragunov: buildCatalogueWeaponDefinition('svd_dragunov', { shortCode: 'SVD', adsFov: 32 }),
  winchester: buildCatalogueWeaponDefinition('winchester', { shortCode: 'WINCH', adsFov: 38 }),
  woodpecker: buildCatalogueWeaponDefinition('woodpecker', { shortCode: 'W-PECK' }),
  gatling: buildCatalogueWeaponDefinition('gatling', { shortCode: 'GATLING' }),
  kord: buildCatalogueWeaponDefinition('kord', { shortCode: 'KORD' }),
  m249: buildCatalogueWeaponDefinition('m249', { shortCode: 'M249' }),
  m60: buildCatalogueWeaponDefinition('m60', { shortCode: 'M60' }),
  rpk: buildCatalogueWeaponDefinition('rpk', { shortCode: 'RPK' }),
  g18: buildCatalogueWeaponDefinition('g18', { shortCode: 'G18' }),
  hand_cannon: buildCatalogueWeaponDefinition('hand_cannon', { shortCode: 'H-CAN' }),
  m1873: buildCatalogueWeaponDefinition('m1873', { shortCode: 'M1873' }),
  m1917: buildCatalogueWeaponDefinition('m1917', { shortCode: 'M1917' }),
  m500: buildCatalogueWeaponDefinition('m500', { shortCode: 'M500' }),
  mini_uzi: buildCatalogueWeaponDefinition('mini_uzi', { shortCode: 'M-UZI' }),
  m79: buildCatalogueWeaponDefinition('m79', {
    shortCode: 'M79',
    projectileConfig: {
      speed: 38,
      gravity: 9.8,
      lifetimeSec: 4.0,
      explosionRadius: 4.6,
      explosionEdgeDamage: 28,
      selfDamageMultiplier: 0.5,
    },
  }),
  mgl140: buildCatalogueWeaponDefinition('mgl140', {
    shortCode: 'MGL140',
    projectileConfig: {
      speed: 28,
      gravity: 9.8,
      lifetimeSec: 4.0,
      explosionRadius: 3.8,
      explosionEdgeDamage: 22,
      selfDamageMultiplier: 0.5,
    },
  }),
  rgs50: buildCatalogueWeaponDefinition('rgs50', {
    shortCode: 'RGS-50',
    projectileConfig: {
      speed: 60,
      gravity: 2.0,
      lifetimeSec: 4.5,
      explosionRadius: 5.2,
      explosionEdgeDamage: 34,
      selfDamageMultiplier: 0.5,
      backblastRadius: 1.5,
      backblastDamage: 25,
    },
  }),
};

// Optics are the single source of truth for scopes: scoped optics (magnified / sniper) enable the scope
// overlay + FOV zoom and hide the viewmodel while aiming; iron / reflex / holo sights stay visible.
for (const weaponDef of Object.values(WEAPONS)) {
  const optic = getWeaponOptic(weaponDef);
  if (isScopedOptic(optic)) {
    weaponDef.hasScope = true;
    if (optic.zoomLevels && optic.zoomLevels.length > 0) weaponDef.scopeZoomLevels = [...optic.zoomLevels];
  } else {
    weaponDef.hasScope = false;
    delete weaponDef.scopeZoomLevels;
  }
}

export const WEAPON_LIST: WeaponDefinition[] = [
  WEAPONS.assault_rifle,
  WEAPONS.smg,
  WEAPONS.sniper_rifle,
  WEAPONS.shotgun,
];

export const ALL_WEAPONS_LIST: WeaponDefinition[] = Object.values(WEAPONS);

export const WEAPON_CATEGORIES: Array<{
  id: WeaponCategory;
  label: string;
  shortLabel: string;
}> = [
  { id: 'Rifle', label: 'Assault Rifles', shortLabel: 'ASSAULT' },
  { id: 'SMG', label: 'Submachine Guns', shortLabel: 'SMG' },
  { id: 'Shotgun', label: 'Tactical Shotguns', shortLabel: 'SHOTGUN' },
  { id: 'Sniper', label: 'Sniper Rifles', shortLabel: 'SNIPER' },
  { id: 'DMR', label: 'Designated Marksman', shortLabel: 'DMR' },
  { id: 'LMG', label: 'Light Machine Guns', shortLabel: 'LMG' },
  { id: 'Pistol', label: 'Pistols & Sidearms', shortLabel: 'PISTOL' },
  { id: 'Launcher', label: 'Heavy Launchers', shortLabel: 'LAUNCHER' },
  { id: 'Bow', label: 'Crossbows & Bows', shortLabel: 'BOW' },
  { id: 'Experimental', label: 'Special & Energy', shortLabel: 'SPECIAL' },
];

export type LoadoutPresetId =
  | 'preset_01'
  | 'preset_02'
  | 'preset_03'
  | 'preset_04'
  | 'preset_05'
  | 'preset_06'
  | 'preset_07'
  | 'preset_08'
  | 'preset_09'
  | 'preset_10';

export interface LoadoutPreset {
  id: LoadoutPresetId;
  code: string;
  name: string;
  role: string;
  slots: [WeaponId, WeaponId, WeaponId, WeaponId];
  isCustom?: boolean;
}

export const DEFAULT_LOADOUT_PRESETS: LoadoutPreset[] = [
  {
    id: 'preset_01',
    code: 'PRESET 01',
    name: 'ASSAULT',
    role: 'Balanced All-Range Frontline',
    slots: ['assault_rifle', 'mp40_smg', 'shotgun', 'service_pistol'],
  },
  {
    id: 'preset_02',
    code: 'PRESET 02',
    name: 'CLOSE QUARTERS',
    role: 'Maximum Speed & CQB Entry',
    slots: ['smg', 'shotgun', 'compact_shotgun', 'fast_draw_pistol'],
  },
  {
    id: 'preset_03',
    code: 'PRESET 03',
    name: 'LONG-RANGE PRECISION',
    role: 'Long-Lane Overwatch & Marksman',
    slots: ['sniper_rifle', 'precision_bolt_sniper', 'precision_rifle', 'heavy_pistol'],
  },
  {
    id: 'preset_04',
    code: 'PRESET 04',
    name: 'HEAVY ASSAULT',
    role: 'High-Caliber Stopping Power',
    slots: ['heavy_assault_rifle', 'combat_shotgun', 'heavy_marksman_rifle', 'heavy_pistol'],
  },
  {
    id: 'preset_05',
    code: 'PRESET 05',
    name: 'RUN AND GUN',
    role: 'High-Mobility Slide & Sprint Kit',
    slots: ['lightweight_smg', 'smg', 'compact_shotgun', 'fast_draw_pistol'],
  },
  {
    id: 'preset_06',
    code: 'PRESET 06',
    name: 'SNIPER SUPPORT',
    role: 'Counter-Sniper & Flank Defense',
    slots: ['semi_auto_sniper', 'mp40_smg', 'tactical_shotgun', 'service_pistol'],
  },
  {
    id: 'preset_07',
    code: 'PRESET 07',
    name: 'TACTICAL',
    role: 'Precision Burst & Suppressed Stealth',
    slots: ['burst_rifle', 'suppressed_smg', 'semi_auto_sniper', 'suppressed_pistol'],
  },
  {
    id: 'preset_08',
    code: 'PRESET 08',
    name: 'DEFENSIVE',
    role: 'Sustained Hardpoint & Lane Lockdown',
    slots: ['heavy_rifle', 'high_cap_smg', 'defensive_shotgun', 'heavy_marksman_rifle'],
  },
  {
    id: 'preset_09',
    code: 'PRESET 09',
    name: 'EXPERIMENTAL',
    role: 'Directed-Energy & Particle Prototype Kit',
    slots: ['plasma_rifle', 'pulse_smg', 'energy_marksman_rifle', 'pulse_sidearm'],
  },
  {
    id: 'preset_10',
    code: 'PRESET 10',
    name: 'CUSTOM',
    role: 'User-Customizable 4-Slot Armory Kit',
    slots: ['assault_rifle', 'smg', 'sniper_rifle', 'shotgun'],
    isCustom: true,
  },
];

/**
 * Calculates single-hit or single-pellet damage after distance falloff.
 * Distinguishes body damage and headshot damage explicitly.
 */
export function calculateWeaponDamage(
  weapon: WeaponDefinition,
  distance: number,
  isHeadshot: boolean
): number {
  if (distance > weapon.maxRange) return 0;

  const base = isHeadshot ? weapon.headshotDamage : weapon.bodyDamage;
  if (distance <= weapon.falloffStartDist) {
    return base;
  }

  if (distance >= weapon.falloffEndDist) {
    return Math.max(1, Math.round(base * weapon.minDamageRatio));
  }

  const t =
    (distance - weapon.falloffStartDist) /
    Math.max(0.001, weapon.falloffEndDist - weapon.falloffStartDist);
  const multiplier = 1 - t * (1 - weapon.minDamageRatio);
  return Math.max(1, Math.round(base * multiplier));
}

/**
 * Deterministic PRNG (Mulberry32) so client and server generate identical pellet cones
 * for a given shot sequence number.
 */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic FNV-1a hash of weapon ID so different weapons in the same slot
 * never share identical pellet/spread PRNG seeds (Finding #7).
 */
export function hashWeaponId(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Generates uniform cone-distributed ray directions for weapons (1 ray for rifles/SMG/sniper,
 * N stratified disk rays for shotguns, or cone fan rays for cone_beam weapons).
 */
export function generateShotDirections(
  aimDir: Vec3Like,
  weapon: WeaponDefinition,
  isAds: boolean,
  isSliding: boolean,
  shotSequence: number,
  spreadScale = 1.0
): Vec3Like[] {
  const len = Math.hypot(aimDir.x, aimDir.y, aimDir.z);
  const fx = len > 1e-6 ? aimDir.x / len : 0;
  const fy = len > 1e-6 ? aimDir.y / len : 0;
  const fz = len > 1e-6 ? aimDir.z / len : -1;

  // Orthonormal basis around forward vector (fx, fy, fz)
  let upX = 0;
  let upY = 1;
  let upZ = 0;
  if (Math.abs(fy) > 0.99) {
    upX = 1;
    upY = 0;
    upZ = 0;
  }
  // right = cross(forward, up)
  let rx = fy * upZ - fz * upY;
  let ry = fz * upX - fx * upZ;
  let rz = fx * upY - fy * upX;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  rx /= rLen;
  ry /= rLen;
  rz /= rLen;

  // trueUp = cross(right, forward)
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  // Cone-beam weapons (flamethrower, heatgun_plasma) cast a bounded fan of rays across their cone angle
  if (weapon.delivery === 'cone_beam' && weapon.heatConfig) {
    const coneHalf = weapon.heatConfig.coneHalfAngleRad;
    const raysCount = Math.max(3, Math.min(9, weapon.heatConfig.coneRays || 7));
    const directions: Vec3Like[] = [{ x: fx, y: fy, z: fz }];
    for (let i = 1; i < raysCount; i++) {
      const angle = ((i - 1) / (raysCount - 1)) * Math.PI * 2;
      const r = coneHalf * (i % 2 === 0 ? 0.55 : 0.95);
      const offsetX = Math.cos(angle) * r;
      const offsetY = Math.sin(angle) * r;
      const dx = fx + rx * offsetX + ux * offsetY;
      const dy = fy + ry * offsetX + uy * offsetY;
      const dz = fz + rz * offsetX + uz * offsetY;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      directions.push({ x: dx / dLen, y: dy / dLen, z: dz / dLen });
    }
    return directions;
  }

  let spread = (isAds ? weapon.adsSpreadRad : weapon.hipSpreadRad) * Math.max(0.1, spreadScale);
  if (isSliding) {
    spread *= weapon.slideSpreadMultiplier;
  }

  const rng = createSeededRandom((shotSequence * 7919 + hashWeaponId(weapon.id)) >>> 0);
  const directions: Vec3Like[] = [];
  const count = weapon.pelletsPerShot;

  for (let i = 0; i < count; i++) {
    let radius: number;
    let theta: number;

    if (count > 1) {
      // Stratified uniform disk distribution for shotgun pellets (1 center + N-1 ring/outer)
      if (i === 0) {
        radius = spread * 0.15 * Math.sqrt(rng());
        theta = rng() * Math.PI * 2;
      } else {
        const ringFrac = (i - 1) / (count - 1);
        const rBase = Math.sqrt((i - 0.5) / count);
        radius = spread * (0.75 * rBase + 0.25 * Math.sqrt(rng()));
        theta = (ringFrac + rng() * (1 / count)) * Math.PI * 2;
      }
    } else {
      // Single bullet uniform disk spread
      radius = spread * Math.sqrt(rng());
      theta = rng() * Math.PI * 2;
    }

    const offsetX = Math.cos(theta) * radius;
    const offsetY = Math.sin(theta) * radius;

    const dx = fx + rx * offsetX + ux * offsetY;
    const dy = fy + ry * offsetX + uy * offsetY;
    const dz = fz + rz * offsetX + uz * offsetY;
    const dLen = Math.hypot(dx, dy, dz) || 1;

    directions.push({
      x: dx / dLen,
      y: dy / dLen,
      z: dz / dLen,
    });
  }

  return directions;
}

export type WeaponActionFamily =
  | 'bolt_action'
  | 'pump_action'
  | 'lever_action'
  | 'revolver'
  | 'rotary_minigun'
  | 'pistol_slide'
  | 'launcher_breach'
  | 'energy_beam'
  | 'standard_magazine';

export function classifyWeaponActionFamily(weaponId: WeaponId): WeaponActionFamily {
  const w = WEAPONS[weaponId] || WEAPONS.assault_rifle;
  if (weaponId === 'gatling') return 'rotary_minigun';
  if (weaponId === 'm1887' || weaponId === 'winchester') return 'lever_action';
  if (
    weaponId === 'm500' ||
    weaponId === 'm1873' ||
    weaponId === 'm1917' ||
    weaponId === 'mgl140'
  ) {
    return 'revolver';
  }
  if (
    weaponId === 'm79' ||
    weaponId === 'rgs50' ||
    weaponId === 'fgl24' ||
    weaponId === 'crossbow'
  ) {
    return 'launcher_breach';
  }
  if (
    w.delivery === 'cone_beam' ||
    w.delivery === 'support_heal' ||
    w.delivery === 'shield' ||
    weaponId === 'shield_gun' ||
    weaponId === 'treatment_laser_gun' ||
    weaponId === 'heatgun_plasma' ||
    weaponId === 'charge_buster' ||
    weaponId === 'plasma_rifle' ||
    weaponId === 'pulse_smg' ||
    weaponId === 'energy_marksman_rifle' ||
    weaponId === 'pulse_sidearm'
  ) {
    return 'energy_beam';
  }
  if (
    weaponId === 'sniper_rifle' ||
    weaponId === 'awm' ||
    weaponId === 'kar98k' ||
    weaponId === 'm24' ||
    weaponId === 'vsk94' ||
    weaponId === 'treatment_sniper' ||
    weaponId === 'precision_bolt_sniper'
  ) {
    return 'bolt_action';
  }
  if (
    weaponId === 'shotgun' ||
    weaponId === 'm590' ||
    weaponId === 'mag7' ||
    weaponId === 'spas12' ||
    weaponId === 'compact_shotgun' ||
    weaponId === 'tactical_shotgun' ||
    weaponId === 'defensive_shotgun'
  ) {
    return 'pump_action';
  }
  if (w.archetype === 'pistol') {
    return 'pistol_slide';
  }
  return 'standard_magazine';
}

export const ALL_92_WEAPON_IDS: ReadonlyArray<WeaponId> = Object.keys(WEAPONS) as WeaponId[];

/**
 * Generates a complete randomized weapon progression sequence containing all 92 registered weapons
 * without duplicates using a Fisher-Yates shuffle. Supports an optional deterministic numeric seed
 * for reproducible testing.
 */
export function generateRandomizedGunGameSequence(seed?: number): WeaponId[] {
  const pool: WeaponId[] = [...ALL_92_WEAPON_IDS];
  let s = typeof seed === 'number' && Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 0;
  const useSeed = typeof seed === 'number' && Number.isFinite(seed);

  const nextRand = (): number => {
    if (!useSeed) return Math.random();
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool;
}

/**
 * Resolves the weapon ID for a given 0-based Gun Game stage from the match's weapon sequence.
 */
export function getNextGunGameWeapon(
  sequence: ReadonlyArray<WeaponId> | undefined,
  stage: number
): WeaponId {
  const activeSeq =
    sequence && sequence.length > 0 ? sequence : ALL_92_WEAPON_IDS;
  const safeStage = Math.max(0, Math.floor(Number.isFinite(stage) ? stage : 0));
  return activeSeq[safeStage % activeSeq.length] || 'assault_rifle';
}


