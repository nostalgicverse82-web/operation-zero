import { type BotDifficulty } from './constants.ts';
import { WEAPONS, type WeaponCategory, type WeaponId } from './weapons.ts';

/**
 * OPERATION ZERO — AUTHORITATIVE ECONOMY, MARKETPLACE, CRATES & FOUNDERS 100 SHARED SCHEMA
 * Single source of truth used by server/EconomyManager.ts, server/GameServer.ts, server.ts, and client UI.
 */

export type RewardEnvironment = 'training' | 'normal_bot' | 'expert_bot' | 'live_match';

export type HeadshotBonusOutcome = 'none' | 'bonus_coins' | 'rare_diamonds';

export interface EconomyRewardConfig {
  training: {
    normalKillCoins: number;
    normalKillDiamonds: number;
    headshotKillCoins: number;
    headshotKillDiamonds: 0; // Permanently disabled in Training Range
  };
  normalBot: {
    baseKillCoins: number;
    headshotBonusCoins: number;
    headshotBonusDiamonds: number;
    headshotCoinChancePct: number; // Default 75
    headshotDiamondChancePct: number; // Default 25
  };
  expertBot: {
    baseKillCoins: number;
    headshotBonusCoins: number;
    headshotBonusDiamonds: number;
    headshotCoinChancePct: number; // Default 75
    headshotDiamondChancePct: number; // Default 25
  };
  dailyLimits: {
    aiMatchMaxCoinsPerDay: number;
    aiMatchMaxDiamondsPerDay: number;
    trainingMaxCoinsPerDay: number;
  };
  antiFarming: {
    minKillIntervalMs: number;
    maxRewardsPerMinute: number;
  };
  updatedAt: number;
  updatedBy: string;
}

export const DEFAULT_ECONOMY_REWARD_CONFIG: EconomyRewardConfig = {
  training: {
    normalKillCoins: 0,
    normalKillDiamonds: 0,
    headshotKillCoins: 10,
    headshotKillDiamonds: 0,
  },
  normalBot: {
    baseKillCoins: 10,
    headshotBonusCoins: 50,
    headshotBonusDiamonds: 5,
    headshotCoinChancePct: 75,
    headshotDiamondChancePct: 25,
  },
  expertBot: {
    baseKillCoins: 100,
    headshotBonusCoins: 100,
    headshotBonusDiamonds: 10,
    headshotCoinChancePct: 75,
    headshotDiamondChancePct: 25,
  },
  dailyLimits: {
    aiMatchMaxCoinsPerDay: 12_000,
    aiMatchMaxDiamondsPerDay: 250,
    trainingMaxCoinsPerDay: 1_500,
  },
  antiFarming: {
    minKillIntervalMs: 350,
    maxRewardsPerMinute: 45,
  },
  updatedAt: 0,
  updatedBy: 'System Default',
};

export const SPECIAL_SKIN_MIN_DIAMONDS = 6_000;
export const SPECIAL_SKIN_MAX_DIAMONDS = 10_000;
export const FIVE_WEAPON_VAULT_PRICE_DIAMONDS = 3_000;

/**
 * Configurable economic value relationship for ordinary dual-currency cosmetics.
 * Default anchor: 1,800 N-Coins ≡ 700 Diamonds (Diamonds are scarce premium currency, ~2.57x denser value).
 * Premium Special weapon finishes remain strictly separate (6,000–10,000 Diamonds ONLY).
 */
export interface CurrencyRatioConfig {
  baseOrdinaryCoins: number;
  baseOrdinaryDiamonds: number;
  updatedAt: number;
  updatedBy: string;
}

export const DEFAULT_CURRENCY_RATIO_CONFIG: CurrencyRatioConfig = {
  baseOrdinaryCoins: 1_800,
  baseOrdinaryDiamonds: 700,
  updatedAt: 0,
  updatedBy: 'System Default',
};

export function computeEquivalentDiamondPrice(
  coinsPrice: number,
  ratio: Pick<CurrencyRatioConfig, 'baseOrdinaryCoins' | 'baseOrdinaryDiamonds'> = DEFAULT_CURRENCY_RATIO_CONFIG
): number {
  const safeCoins = Math.max(0, Math.floor(Number(coinsPrice) || 0));
  if (safeCoins === 0) return 0;
  const anchorCoins = Math.max(2, Math.floor(ratio.baseOrdinaryCoins || 1_800));
  const anchorDiamonds = Math.max(1, Math.min(anchorCoins - 1, Math.floor(ratio.baseOrdinaryDiamonds || 700)));
  const raw = (safeCoins * anchorDiamonds) / anchorCoins;
  const rounded = Math.max(10, Math.round(raw / 10) * 10);
  // Strictly preserve scarcity invariant: ordinary Diamond price is always numerically lower than N-Coins price
  return Math.min(safeCoins - 1, rounded);
}

export function validateCurrencyRatioConfig(
  cfg: Partial<CurrencyRatioConfig>
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const coins = Number(cfg.baseOrdinaryCoins);
  const diamonds = Number(cfg.baseOrdinaryDiamonds);
  if (!Number.isFinite(coins) || coins < 100 || coins > 100_000) {
    errors.push('Base ordinary N-Coins anchor must be between 100 and 100,000.');
  }
  if (!Number.isFinite(diamonds) || diamonds < 10 || diamonds > 50_000) {
    errors.push('Base ordinary Diamonds anchor must be between 10 and 50,000.');
  }
  if (Number.isFinite(coins) && Number.isFinite(diamonds) && diamonds >= coins) {
    errors.push(
      'Diamonds are the scarce premium currency: base Diamonds anchor must be strictly lower than base N-Coins anchor.'
    );
  }
  return { ok: errors.length === 0, errors };
}

export function validateDualCurrencyRelationship(opts: {
  creditCost: number;
  diamondCost: number;
  currencyMode: 'coins' | 'diamonds' | 'both' | 'preview_only';
  isSpecialWeaponSkin: boolean;
}): { ok: boolean; message?: string } {
  const { creditCost, diamondCost, currencyMode, isSpecialWeaponSkin } = opts;
  if (isSpecialWeaponSkin) {
    if (currencyMode === 'coins' || currencyMode === 'both') {
      return {
        ok: false,
        message: 'Special weapon finishes are Diamonds ONLY (6,000–10,000 Diamonds).',
      };
    }
    return validateSpecialSkinDiamondPrice(diamondCost);
  }
  if (currencyMode === 'both' && creditCost > 0 && diamondCost > 0 && diamondCost >= creditCost) {
    return {
      ok: false,
      message: `Inverted currency relationship blocked: Diamonds (${diamondCost.toLocaleString()}) must be strictly lower than N-Coins (${creditCost.toLocaleString()}) for dual-currency products (default anchor: 1,800 N-Coins = 700 Diamonds).`,
    };
  }
  return { ok: true };
}

/**
 * Deterministic, varied 6,000–10,000 Diamond pricing for all 92 Special weapon finishes.
 * Preserves category prestige (Snipers/Experimental/Rifles span upper band, Pistols/SMGs span lower-mid band)
 * while guaranteeing every single purchasable Special weapon finish lies strictly within [6000, 10000] Diamonds.
 */
export function computeDefaultSpecialSkinDiamondPrice(
  weaponId: string,
  category?: WeaponCategory
): number {
  let hash = 2166136261;
  for (let i = 0; i < weaponId.length; i++) {
    hash ^= weaponId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normalized = (hash >>> 0) % 17; // 0..16 in 250-diamond steps
  const categoryBias =
    category === 'Sniper' || category === 'Experimental' || category === 'Launcher'
      ? 1000
      : category === 'Rifle' || category === 'DMR' || category === 'LMG'
        ? 500
        : category === 'Shotgun' || category === 'Bow'
          ? 250
          : 0;
  const raw = SPECIAL_SKIN_MIN_DIAMONDS + categoryBias + normalized * 200;
  const rounded = Math.round(raw / 100) * 100;
  return Math.max(SPECIAL_SKIN_MIN_DIAMONDS, Math.min(SPECIAL_SKIN_MAX_DIAMONDS, rounded));
}

export function validateSpecialSkinDiamondPrice(price: number): {
  ok: boolean;
  message?: string;
} {
  if (!Number.isFinite(price) || !Number.isInteger(price)) {
    return { ok: false, message: 'Special weapon skin price must be a whole Diamond integer.' };
  }
  if (price < SPECIAL_SKIN_MIN_DIAMONDS || price > SPECIAL_SKIN_MAX_DIAMONDS) {
    return {
      ok: false,
      message: `Special weapon skins must be priced between ${SPECIAL_SKIN_MIN_DIAMONDS.toLocaleString()} and ${SPECIAL_SKIN_MAX_DIAMONDS.toLocaleString()} Diamonds ONLY.`,
    };
  }
  return { ok: true };
}

export function validateEconomyRewardConfig(cfg: EconomyRewardConfig): {
  ok: boolean;
  message?: string;
} {
  if (cfg.training.headshotKillDiamonds !== 0 || cfg.training.normalKillDiamonds !== 0) {
    return { ok: false, message: 'Training Range Diamond rewards are permanently disabled (must be 0).' };
  }
  const normalSum = Math.round((cfg.normalBot.headshotCoinChancePct + cfg.normalBot.headshotDiamondChancePct) * 100) / 100;
  if (Math.abs(normalSum - 100) > 0.01) {
    return {
      ok: false,
      message: `Normal Bot headshot bonus probabilities must equal 100% (currently ${normalSum}%).`,
    };
  }
  const expertSum = Math.round((cfg.expertBot.headshotCoinChancePct + cfg.expertBot.headshotDiamondChancePct) * 100) / 100;
  if (Math.abs(expertSum - 100) > 0.01) {
    return {
      ok: false,
      message: `Expert Bot headshot bonus probabilities must equal 100% (currently ${expertSum}%).`,
    };
  }
  if (
    cfg.training.normalKillCoins < 0 ||
    cfg.training.headshotKillCoins < 0 ||
    cfg.normalBot.baseKillCoins < 0 ||
    cfg.normalBot.headshotBonusCoins < 0 ||
    cfg.normalBot.headshotBonusDiamonds < 0 ||
    cfg.expertBot.baseKillCoins < 0 ||
    cfg.expertBot.headshotBonusCoins < 0 ||
    cfg.expertBot.headshotBonusDiamonds < 0
  ) {
    return { ok: false, message: 'Reward amounts cannot be negative.' };
  }
  if (
    cfg.dailyLimits.aiMatchMaxCoinsPerDay < 0 ||
    cfg.dailyLimits.aiMatchMaxDiamondsPerDay < 0 ||
    cfg.dailyLimits.trainingMaxCoinsPerDay < 0
  ) {
    return { ok: false, message: 'Daily reward limits cannot be negative.' };
  }
  return { ok: true };
}

/**
 * Founders 100 Launch Campaign — 5 Required Distinct Weapon Categories
 */
export interface Founders100CategorySpec {
  slotKey: 'rifle' | 'marksman_rifle' | 'smg' | 'shotgun' | 'sniper';
  displayLabel: string;
  weaponCategory: WeaponCategory;
}

export const FOUNDERS_100_CATEGORIES: readonly Founders100CategorySpec[] = [
  { slotKey: 'rifle', displayLabel: 'Rifle', weaponCategory: 'Rifle' },
  { slotKey: 'marksman_rifle', displayLabel: 'Marksman Rifle', weaponCategory: 'DMR' },
  { slotKey: 'smg', displayLabel: 'Sub-Machine Gun', weaponCategory: 'SMG' },
  { slotKey: 'shotgun', displayLabel: 'Shotgun', weaponCategory: 'Shotgun' },
  { slotKey: 'sniper', displayLabel: 'Sniper', weaponCategory: 'Sniper' },
] as const;

export const FOUNDERS_100_MAX_SLOTS = 100;

export interface Founders100GrantedWeapon {
  slotKey: Founders100CategorySpec['slotKey'];
  categoryLabel: string;
  weaponId: WeaponId;
  weaponName: string;
  skinId: string;
  skinName: string;
}

export interface Founders100ClaimRecord {
  playerId: string;
  username: string;
  founderNumber: number; // 1..100
  claimedAt: number;
  transactionId: string;
  weapons: Founders100GrantedWeapon[];
}

export interface Founders100StatusPayload {
  active: boolean;
  totalSlots: number;
  claimedCount: number;
  remainingSlots: number;
  eligible: boolean;
  alreadyClaimed: boolean;
  ineligibleReason?: string;
  claimRecord?: Founders100ClaimRecord;
  eligibilityDisclosure: string;
}

/**
 * Real 3D Supply Crates & Five-Weapon Vault Schema
 */
export type CrateVisualVariant =
  | 'standard_supply'
  | 'advanced_supply'
  | 'five_weapon_vault'
  | 'operator_collection'
  | 'limited_drop';

export type CrateItemType = 'weapon_skin' | 'character_skin' | 'emblem' | 'banner';

export interface CratePoolItem {
  itemId: string;
  itemType: CrateItemType;
  label: string;
  weaponId?: WeaponId;
  rarity: string;
  weightPct: number; // Configured base probability (all items must sum to 100)
}

export interface SupplyCrateDefinition {
  crateId: string;
  name: string;
  subtitle: string;
  description: string;
  visualVariant: CrateVisualVariant;
  isFiveWeaponVault: boolean;
  priceDiamonds: number;
  priceCoins: number;
  currencyMode: 'diamonds' | 'coins';
  accentHex: string;
  badgeText: string;
  items: CratePoolItem[];
  excludeOwnedAndRedistribute: boolean;
  active: boolean;
  paused: boolean;
  ended: boolean;
  startsAtMs?: number | null;
  endsAtMs?: number | null;
  totalOpens: number;
  createdAt: number;
  updatedAt: number;
  createdBy: string;
}

export interface ComputedCrateOddsItem extends CratePoolItem {
  owned: boolean;
  effectiveProbabilityPct: number;
}

export interface CrateAvailabilitySummary {
  crate: SupplyCrateDefinition;
  itemsWithOdds: ComputedCrateOddsItem[];
  eligibleCount: number;
  ownedCount: number;
  allOwned: boolean;
  purchasable: boolean;
  unavailableReason?: string;
}

export interface CrateOpenResultPayload {
  ok: boolean;
  status:
    | 'opened'
    | 'duplicate_tx'
    | 'insufficient_funds'
    | 'all_owned'
    | 'crate_unavailable'
    | 'invalid_crate'
    | 'error';
  message: string;
  transactionId?: string;
  crateId?: string;
  crateName?: string;
  visualVariant?: CrateVisualVariant;
  pricePaidDiamonds?: number;
  pricePaidCoins?: number;
  wonItem?: ComputedCrateOddsItem;
  newBalanceCoins?: number;
  newBalanceDiamonds?: number;
  wallet?: unknown;
}

/**
 * Computes exact live probabilities for a crate given the player's currently owned cosmetic IDs.
 * - For Five-Weapon Vault (or any crate with `excludeOwnedAndRedistribute: true`), owned items
 *   receive 0% and remaining eligible items share 100% proportionally (or equally when weights match, e.g. 20% -> 25% -> 33.33% -> 50% -> 100%).
 * - If all items are owned, `allOwned = true` and `purchasable = false`.
 */
export function computeCrateLiveOdds(
  crate: SupplyCrateDefinition,
  ownedCosmeticIds: readonly string[],
  nowMs = Date.now()
): CrateAvailabilitySummary {
  const ownedSet = new Set(ownedCosmeticIds);
  const rawItems = crate.items || [];
  const ownedFlags = rawItems.map((it) => ownedSet.has(it.itemId));
  const ownedCount = ownedFlags.filter(Boolean).length;
  const eligibleItems = rawItems.filter((_, i) => !ownedFlags[i]);
  const eligibleCount = eligibleItems.length;
  const allOwned = rawItems.length > 0 && eligibleCount === 0;

  let itemsWithOdds: ComputedCrateOddsItem[];
  if (crate.excludeOwnedAndRedistribute) {
    const eligibleWeightSum = eligibleItems.reduce((acc, it) => acc + Math.max(0, it.weightPct), 0);
    itemsWithOdds = rawItems.map((it, idx) => {
      const owned = ownedFlags[idx];
      if (owned || eligibleCount === 0) {
        return { ...it, owned, effectiveProbabilityPct: 0 };
      }
      const pct =
        eligibleWeightSum > 0
          ? (Math.max(0, it.weightPct) / eligibleWeightSum) * 100
          : 100 / eligibleCount;
      return {
        ...it,
        owned: false,
        effectiveProbabilityPct: Math.round(pct * 100) / 100,
      };
    });
  } else {
    const totalWeight = rawItems.reduce((acc, it) => acc + Math.max(0, it.weightPct), 0);
    itemsWithOdds = rawItems.map((it, idx) => ({
      ...it,
      owned: ownedFlags[idx],
      effectiveProbabilityPct:
        totalWeight > 0
          ? Math.round(((Math.max(0, it.weightPct) / totalWeight) * 100) * 100) / 100
          : 0,
    }));
  }

  let unavailableReason: string | undefined;
  if (!crate.active || crate.ended) {
    unavailableReason = 'This supply crate has ended.';
  } else if (crate.paused) {
    unavailableReason = 'This supply crate is temporarily paused.';
  } else if (crate.startsAtMs && nowMs < crate.startsAtMs) {
    unavailableReason = 'This supply crate is not active yet.';
  } else if (crate.endsAtMs && nowMs > crate.endsAtMs) {
    unavailableReason = 'This supply crate offer has expired.';
  } else if (crate.excludeOwnedAndRedistribute && allOwned) {
    unavailableReason = 'You already own every weapon skin in this vault.';
  } else if (rawItems.length === 0) {
    unavailableReason = 'Crate reward pool is empty.';
  }

  return {
    crate,
    itemsWithOdds,
    eligibleCount,
    ownedCount,
    allOwned,
    purchasable: !unavailableReason,
    unavailableReason,
  };
}

export function validateSupplyCrateDefinition(crate: {
  name: string;
  priceDiamonds: number;
  priceCoins: number;
  currencyMode: 'diamonds' | 'coins';
  isFiveWeaponVault: boolean;
  items: CratePoolItem[];
}): { ok: boolean; message?: string } {
  if (!crate.name || crate.name.trim().length < 2) {
    return { ok: false, message: 'Crate name must be at least 2 characters.' };
  }
  if (crate.currencyMode === 'diamonds' && (!Number.isFinite(crate.priceDiamonds) || crate.priceDiamonds <= 0)) {
    return { ok: false, message: 'Diamond crate price must be a positive number.' };
  }
  if (crate.currencyMode === 'coins' && (!Number.isFinite(crate.priceCoins) || crate.priceCoins <= 0)) {
    return { ok: false, message: 'N-Coins crate price must be a positive number.' };
  }
  if (!Array.isArray(crate.items) || crate.items.length === 0) {
    return { ok: false, message: 'Crate must contain at least 1 reward item.' };
  }
  if (crate.isFiveWeaponVault && crate.items.length !== 5) {
    return { ok: false, message: 'Five-Weapon Vault must contain exactly 5 selected weapon skins.' };
  }
  const seen = new Set<string>();
  let totalPct = 0;
  for (const item of crate.items) {
    if (!item.itemId) {
      return { ok: false, message: 'Every crate pool item must have a valid itemId.' };
    }
    if (seen.has(item.itemId)) {
      return { ok: false, message: `Duplicate item "${item.itemId}" in crate reward pool.` };
    }
    seen.add(item.itemId);
    if (!Number.isFinite(item.weightPct) || item.weightPct <= 0) {
      return { ok: false, message: `Probability for "${item.label || item.itemId}" must be > 0%.` };
    }
    totalPct += item.weightPct;
  }
  if (Math.abs(totalPct - 100) > 0.05) {
    return {
      ok: false,
      message: `Crate probabilities must total exactly 100% (currently ${totalPct.toFixed(2)}%).`,
    };
  }
  return { ok: true };
}

/**
 * Immutable Economy Audit Log Record
 */
export type EconomyAuditEventType =
  | 'ELIMINATION_REWARD'
  | 'TRAINING_HEADSHOT_REWARD'
  | 'MARKETPLACE_PURCHASE'
  | 'CRATE_OPEN'
  | 'FOUNDERS_100_CLAIM'
  | 'BUNDLE_PURCHASE'
  | 'PROMO_REDEEM'
  | 'OWNER_REWARD_CONFIG_UPDATE'
  | 'OWNER_PRICE_UPDATE'
  | 'OWNER_CRATE_UPDATE'
  | 'SUSPICIOUS_FARMING_FLAG'
  | 'FAILED_TRANSACTION';

export interface EconomyAuditLogEntry {
  logId: string;
  playerId: string;
  eventType: EconomyAuditEventType;
  matchId?: string;
  botDifficulty?: BotDifficulty | 'none';
  killType?: 'body' | 'headshot' | 'none';
  rewardEnvironment?: RewardEnvironment;
  rewardCategory: string;
  deltaCoins: number;
  deltaDiamonds: number;
  prevCoins: number;
  newCoins: number;
  prevDiamonds: number;
  newDiamonds: number;
  transactionId: string;
  timestamp: number;
  validationResult: 'accepted' | 'rejected' | 'capped' | 'flagged';
  reason?: string;
}

export interface EconomyOverviewStats {
  totalCoinsIssued: number;
  totalDiamondsIssued: number;
  normalBotCoinsIssued: number;
  normalBotDiamondsIssued: number;
  normalBotKillsRewarded: number;
  normalBotHeadshotsRewarded: number;
  expertBotCoinsIssued: number;
  expertBotDiamondsIssued: number;
  expertBotKillsRewarded: number;
  expertBotHeadshotsRewarded: number;
  trainingHeadshotCoinsIssued: number;
  trainingHeadshotsRewarded: number;
  trainingBodyKillsZeroReward: number;
  weaponSkinPurchasesCount: number;
  weaponSkinDiamondsSpent: number;
  crateOpensCount: number;
  crateDiamondsSpent: number;
  founders100ClaimedCount: number;
  founders100RemainingSlots: number;
  failedTransactionsCount: number;
  suspiciousFlagsCount: number;
  recentAuditLogs: EconomyAuditLogEntry[];
  recentSuspiciousLogs: EconomyAuditLogEntry[];
}

export interface InMatchRewardNotification {
  id: string;
  kind:
    | 'elimination'
    | 'headshot'
    | 'bonus_coins'
    | 'rare_diamonds'
    | 'expert_elim'
    | 'multi_kill'
    | 'streak'
    | 'match_victory'
    | 'daily_limit';
  title: string;
  subtitle?: string;
  coinsDelta: number;
  diamondsDelta: number;
  isHeadshot?: boolean;
  isExpert?: boolean;
  createdAtMs: number;
  expiresAtMs: number;
}

/**
 * Utility: lists all weapon IDs belonging to one of the 5 Founders 100 categories.
 */
export function getWeaponsForFoundersCategory(category: WeaponCategory): WeaponId[] {
  return (Object.keys(WEAPONS) as WeaponId[]).filter(
    (id) => WEAPONS[id]?.category === category
  );
}
