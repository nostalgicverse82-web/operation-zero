import { WEAPONS, type WeaponId } from '../../shared/weapons';
import {
  COSMETIC_CATALOG,
  type CosmeticItem,
} from './ProgressionManager';

/**
 * OPERATION ZERO — PHASE 1 CANONICAL WEAPON FINISH CATALOGUE (92 WEAPONS × 2 FINISHES = 184 ACTIVE VARIANTS)
 *
 * Every weapon in the 92-weapon catalogue exposes EXACTLY TWO active selectable finishes:
 *   1. FACTORY (`wrap_factory_slate`) — Authentic, restrained, multi-material factory finish
 *   2. SPECIAL (`ultra_*`)            — That weapon's single canonical dedicated Special / Ultra Legendary finish
 *
 * The 10 redundant generic multi-weapon `wrap_*` skins are safely ARCHIVED here:
 * - They remain valid in `COSMETIC_CATALOG` and `WEAPON_SKIN_PALETTES` so existing player ownership,
 *   saved profiles, legacy equipped wraps, and historical bundle records are NEVER deleted or broken.
 * - They are excluded from active browsing/selection in Marketplace, Gunsmith, Locker, and Armory
 *   unless a player is viewing an archived owned legacy record.
 */

export const FACTORY_FINISH_ID = 'wrap_factory_slate' as const;

export interface ArchivedWeaponFinishRecord {
  id: string;
  name: string;
  archivedInPhase: 'phase_1_asset_reconstruction';
  reason: string;
  fallbackFinishId: typeof FACTORY_FINISH_ID;
  preservedForOwnership: true;
  rollbackSupported: true;
}

export const ARCHIVED_LEGACY_WEAPON_FINISHES: readonly ArchivedWeaponFinishRecord[] = [
  {
    id: 'wrap_hypernova_plasma',
    name: 'Hypernova Plasma [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_emerald_viper',
    name: 'Emerald Bio-Viper [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_dragonfire_magma',
    name: 'Dragonfire Magma [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_void_phantom',
    name: 'Abyssal Void Phantom [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_frostbyte_zero',
    name: 'Cryo Frostbyte Zero [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_bloodmoon_ronin',
    name: 'Bloodmoon Ronin [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_aurora_synth',
    name: 'Synthwave 1999 [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_neon_pulse',
    name: 'Cobalt Ion Pulse [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_violet_ion',
    name: 'Nebula Amethyst [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
  {
    id: 'wrap_solar_gold',
    name: 'Imperial Sovereign [Animated]',
    archivedInPhase: 'phase_1_asset_reconstruction',
    reason: 'Redundant generic multi-weapon wrap superseded by 92 weapon-specific Special finishes.',
    fallbackFinishId: FACTORY_FINISH_ID,
    preservedForOwnership: true,
    rollbackSupported: true,
  },
] as const;

export const ARCHIVED_LEGACY_WEAPON_FINISH_IDS = new Set<string>(
  ARCHIVED_LEGACY_WEAPON_FINISHES.map((r) => r.id)
);

export function isArchivedLegacyWeaponFinish(skinId: string | undefined | null): boolean {
  if (!skinId) return false;
  return ARCHIVED_LEGACY_WEAPON_FINISH_IDS.has(skinId);
}

/**
 * Returns true if a cosmetic item belongs in active browsing/selection UIs
 * (Marketplace, Gunsmith, Locker, Armory finish strip).
 * Archived legacy generic wraps return false here while remaining safely resolvable
 * by ID for ownership, history, and legacy equipped states.
 */
export function isActiveCatalogueCosmetic(item: CosmeticItem | undefined | null): boolean {
  if (!item) return false;
  if (item.archived) return false;
  if (item.category === 'weapon_skin' && isArchivedLegacyWeaponFinish(item.id)) {
    return false;
  }
  return true;
}

const SPECIAL_FINISH_BY_WEAPON: Partial<Record<WeaponId, CosmeticItem>> = {};
let factoryFinishCached: CosmeticItem | null = null;

function ensureFinishIndex(): void {
  if (factoryFinishCached) return;
  for (const item of COSMETIC_CATALOG) {
    if (item.category !== 'weapon_skin') continue;
    if (item.id === FACTORY_FINISH_ID) {
      factoryFinishCached = item;
    } else if (item.rarity === 'ultra_legendary' && item.targetWeaponId) {
      SPECIAL_FINISH_BY_WEAPON[item.targetWeaponId] = item;
    }
  }
}

export function getFactoryFinishItem(): CosmeticItem {
  ensureFinishIndex();
  if (!factoryFinishCached) {
    throw new Error(`Factory finish '${FACTORY_FINISH_ID}' missing from COSMETIC_CATALOG`);
  }
  return factoryFinishCached;
}

export function getCanonicalSpecialFinishForWeapon(weaponId: WeaponId): CosmeticItem | null {
  ensureFinishIndex();
  return SPECIAL_FINISH_BY_WEAPON[weaponId] ?? null;
}

/**
 * Returns EXACTLY TWO active finishes for any weapon in the 92-weapon catalogue:
 *   [Factory (`wrap_factory_slate`), Special (`ultra_*`)]
 * Ordered Factory first, Special second for clean 2-finish browsing.
 */
export function getActiveWeaponFinishesForWeapon(weaponId: WeaponId): CosmeticItem[] {
  const factory = getFactoryFinishItem();
  const special = getCanonicalSpecialFinishForWeapon(weaponId);
  return special ? [factory, special] : [factory];
}

export interface WeaponFinishManifestEntry {
  weaponId: WeaponId;
  weaponName: string;
  category: string;
  factoryFinishId: typeof FACTORY_FINISH_ID;
  specialFinishId: string;
  specialFinishName: string;
  activeFinishCount: 2;
}

/**
 * Generates the auditable 92-weapon × 2-finish manifest (184 active finish variants).
 */
export function buildWeaponFinishManifest(): WeaponFinishManifestEntry[] {
  ensureFinishIndex();
  const allIds = Object.keys(WEAPONS) as WeaponId[];
  return allIds.map((weaponId) => {
    const def = WEAPONS[weaponId];
    const special = SPECIAL_FINISH_BY_WEAPON[weaponId];
    return {
      weaponId,
      weaponName: def.name,
      category: def.category,
      factoryFinishId: FACTORY_FINISH_ID,
      specialFinishId: special?.id ?? '',
      specialFinishName: special?.name ?? 'MISSING',
      activeFinishCount: 2,
    };
  });
}
