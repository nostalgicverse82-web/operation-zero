import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { type BotDifficulty } from '../shared/constants.ts';
import {
  computeCrateLiveOdds,
  computeEquivalentDiamondPrice,
  type CrateAvailabilitySummary,
  type CrateOpenResultPayload,
  type CratePoolItem,
  type CurrencyRatioConfig,
  DEFAULT_CURRENCY_RATIO_CONFIG,
  DEFAULT_ECONOMY_REWARD_CONFIG,
  type EconomyAuditEventType,
  type EconomyAuditLogEntry,
  type EconomyOverviewStats,
  type EconomyRewardConfig,
  FIVE_WEAPON_VAULT_PRICE_DIAMONDS,
  FOUNDERS_100_CATEGORIES,
  FOUNDERS_100_MAX_SLOTS,
  type Founders100ClaimRecord,
  type Founders100GrantedWeapon,
  type Founders100StatusPayload,
  getWeaponsForFoundersCategory,
  type HeadshotBonusOutcome,
  type RewardEnvironment,
  type SupplyCrateDefinition,
  validateCurrencyRatioConfig,
  validateDualCurrencyRelationship,
  validateEconomyRewardConfig,
  validateSpecialSkinDiamondPrice,
  validateSupplyCrateDefinition,
} from '../shared/economy.ts';
import { WEAPONS, type WeaponId } from '../shared/weapons.ts';
import {
  type AccountEntitlements,
  COSMETIC_CATALOG,
  createDefaultProfile,
  MARKETPLACE_SUPPLY_BUNDLES,
  type PlayerProfileData,
  ProgressionManager,
  STARTER_UNLOCKED_COSMETIC_IDS,
} from '../src/progression/ProgressionManager.ts';

export interface MarketplaceItemPriceOverride {
  itemId: string;
  creditCost: number;
  diamondCost: number;
  currencyMode: 'coins' | 'diamonds' | 'both' | 'preview_only';
  available: boolean;
  updatedAtMs: number;
  updatedBy: string;
}

export interface MarketplaceOfferCampaign {
  campaignId: string;
  title: string;
  subtitle: string;
  description: string;
  bannerTheme:
    | 'cyber_cyan'
    | 'crimson_overlord'
    | 'solar_gold'
    | 'emerald_matrix'
    | 'violet_mythic';
  badgeText: string;
  itemIds: string[];
  discountPercent: number;
  overrideCoinPrice?: number;
  overrideDiamondPrice?: number;
  durationPreset: 'permanent' | '24h' | '7d' | '30d' | 'custom';
  startsAtMs: number;
  expiresAtMs: number | null;
  active: boolean;
  maxClaims?: number;
  claimsCount: number;
  createdAtMs: number;
  createdBy: string;
}

export interface RedeemCampaignRecord {
  id: string;
  name: string;
  codeHash: string;
  codePreview: string;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardXp: number;
  rewardCosmeticId?: string;
  maxClaims: number;
  claimedByPlayerIds: string[];
  createdAt: number;
  expiresAt: number;
  active: boolean;
}

export interface RedemptionAuditEntry {
  id: string;
  campaignId: string;
  playerId: string;
  timestamp: number;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardXp: number;
  rewardCosmeticId?: string;
}

export interface ServerPlayerEconomyRecord {
  playerId: string;
  credits: number;
  diamonds: number;
  xp: number;
  level: number;
  unlockedCosmetics: string[];
  equipped: {
    character_skin: string;
    weapon_skin: string;
    emblem: string;
    banner: string;
  };
  weaponSkinsByWeapon: Record<string, string>;
  claimedBundles: string[];
  processedTransactions: string[];
  redeemedCampaignIds: string[];
  entitlements?: AccountEntitlements;
  registrationBonusClaimed?: boolean;
  registrationBonusClaimedAtMs?: number;
  founders100Claimed?: boolean;
  founderNumber?: number;
  badges?: string[];
  updatedAt: number;
}

interface DailyRewardUsageRecord {
  aiCoins: number;
  aiDiamonds: number;
  trainingCoins: number;
  updatedAt: number;
}

interface EconomyLifetimeMetrics {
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
  failedTransactionsCount: number;
  suspiciousFlagsCount: number;
}

interface Founders100StorageState {
  active: boolean;
  activatedAtMs: number;
  maxSlots: number;
  eligiblePlayerIds: string[];
  claims: Founders100ClaimRecord[];
}

interface EconomyStorageFile {
  version: number;
  wallets: Record<string, ServerPlayerEconomyRecord>;
  campaigns: RedeemCampaignRecord[];
  redemptionLogs: RedemptionAuditEntry[];
  itemPriceOverrides?: Record<string, MarketplaceItemPriceOverride>;
  offerCampaigns?: MarketplaceOfferCampaign[];
  rewardConfig?: EconomyRewardConfig;
  currencyRatioConfig?: CurrencyRatioConfig;
  economyAuditLogs?: EconomyAuditLogEntry[];
  lifetimeMetrics?: EconomyLifetimeMetrics;
  dailyRewardUsage?: Record<string, DailyRewardUsageRecord>;
  founders100?: Founders100StorageState;
  supplyCrates?: SupplyCrateDefinition[];
}

export function hashSixDigitCode(code: string): string {
  return crypto.createHash('sha256').update(`oz_redeem_v1:${code.trim()}`).digest('hex');
}

function createEmptyLifetimeMetrics(): EconomyLifetimeMetrics {
  return {
    totalCoinsIssued: 0,
    totalDiamondsIssued: 0,
    normalBotCoinsIssued: 0,
    normalBotDiamondsIssued: 0,
    normalBotKillsRewarded: 0,
    normalBotHeadshotsRewarded: 0,
    expertBotCoinsIssued: 0,
    expertBotDiamondsIssued: 0,
    expertBotKillsRewarded: 0,
    expertBotHeadshotsRewarded: 0,
    trainingHeadshotCoinsIssued: 0,
    trainingHeadshotsRewarded: 0,
    trainingBodyKillsZeroReward: 0,
    weaponSkinPurchasesCount: 0,
    weaponSkinDiamondsSpent: 0,
    crateOpensCount: 0,
    crateDiamondsSpent: 0,
    failedTransactionsCount: 0,
    suspiciousFlagsCount: 0,
  };
}

function getUtcDateKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export class EconomyManager {
  private readonly storagePath: string;
  private wallets = new Map<string, ServerPlayerEconomyRecord>();
  private campaigns = new Map<string, RedeemCampaignRecord>();
  private redemptionLogs: RedemptionAuditEntry[] = [];
  private itemPriceOverrides = new Map<string, MarketplaceItemPriceOverride>();
  private offerCampaigns = new Map<string, MarketplaceOfferCampaign>();
  private rewardConfig: EconomyRewardConfig = structuredClone(DEFAULT_ECONOMY_REWARD_CONFIG);
  private currencyRatioConfig: CurrencyRatioConfig = structuredClone(DEFAULT_CURRENCY_RATIO_CONFIG);
  private economyAuditLogs: EconomyAuditLogEntry[] = [];
  private lifetimeMetrics: EconomyLifetimeMetrics = createEmptyLifetimeMetrics();
  private dailyRewardUsage = new Map<string, DailyRewardUsageRecord>();
  private founders100: Founders100StorageState = {
    active: true,
    activatedAtMs: Date.now(),
    maxSlots: FOUNDERS_100_MAX_SLOTS,
    eligiblePlayerIds: [],
    claims: [],
  };
  private supplyCrates = new Map<string, SupplyCrateDefinition>();
  private processedKillRewardKeys = new Set<string>();
  private lastKillRewardTimeByPlayer = new Map<string, number>();
  private killRewardWindowByPlayer = new Map<string, number[]>();
  private activeTrainingSessions = new Map<
    string,
    {
      sessionId: string;
      playerId: string;
      createdAt: number;
      lastSeenAt: number;
      rewardedSpawns: Set<string>;
    }
  >();
  private crateTxReplayCache = new Map<string, CrateOpenResultPayload>();
  private activeLocks = new Set<string>();
  private attemptBuckets = new Map<string, { count: number; resetAt: number }>();

  constructor(customStoragePath?: string) {
    this.storagePath =
      customStoragePath || path.resolve(process.cwd(), 'data', 'economy.json');
    this.loadFromDisk();
    this.seedDefaultOfferCampaignsIfEmpty();
    this.seedDefaultSupplyCratesIfEmpty();
  }

  private seedDefaultOfferCampaignsIfEmpty(): void {
    if (this.offerCampaigns.size > 0) return;
    const now = Date.now();
    const defaultCampaign: MarketplaceOfferCampaign = {
      campaignId: 'offer_cyberia_launch_spotlight',
      title: 'NEO-CYBERIA 1999 // SYNDICATE FLASH DROP',
      subtitle: 'OWNER SPECIAL OFFER CAMPAIGN',
      description:
        'Limited-time 40% tactical discount on select Neo-Cyberia 1999 operator suits and animated weapon finishes.',
      bannerTheme: 'cyber_cyan',
      badgeText: '40% OFF LIMITED DROP',
      itemIds: [
        'char_cyber_ronin_99',
        'char_emerald_phantom',
        'wrap_aurora_synth',
        'wrap_neon_pulse',
      ],
      discountPercent: 40,
      durationPreset: '7d',
      startsAtMs: now - 60_000,
      expiresAtMs: now + 7 * 24 * 3600 * 1000,
      active: true,
      maxClaims: 500,
      claimsCount: 0,
      createdAtMs: now,
      createdBy: 'Sufiyan (Owner)',
    };
    this.offerCampaigns.set(defaultCampaign.campaignId, defaultCampaign);
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storagePath)) return;
      const raw = fs.readFileSync(this.storagePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<EconomyStorageFile>;
      if (parsed.wallets && typeof parsed.wallets === 'object') {
        for (const [pid, w] of Object.entries(parsed.wallets)) {
          if (w && typeof w === 'object') {
            w.credits =
              typeof w.credits === 'number' && Number.isFinite(w.credits) && w.credits >= 0
                ? Math.floor(w.credits)
                : 0;
            w.diamonds =
              typeof w.diamonds === 'number' && Number.isFinite(w.diamonds) && w.diamonds >= 0
                ? Math.floor(w.diamonds)
                : 0;
            w.xp =
              typeof w.xp === 'number' && Number.isFinite(w.xp) && w.xp >= 0
                ? Math.floor(w.xp)
                : 0;
            this.wallets.set(pid, w);
          }
        }
      }
      if (Array.isArray(parsed.campaigns)) {
        for (const c of parsed.campaigns) {
          if (c && typeof c.id === 'string' && c.id !== 'camp_launch_zero') {
            this.campaigns.set(c.id, c);
          }
        }
      }
      if (Array.isArray(parsed.redemptionLogs)) {
        this.redemptionLogs = parsed.redemptionLogs.slice(-500);
      }
      if (parsed.currencyRatioConfig && typeof parsed.currencyRatioConfig === 'object') {
        const mergedRatio: CurrencyRatioConfig = {
          ...structuredClone(DEFAULT_CURRENCY_RATIO_CONFIG),
          ...parsed.currencyRatioConfig,
        };
        if (validateCurrencyRatioConfig(mergedRatio).ok) {
          this.currencyRatioConfig = mergedRatio;
        }
      }
      if (parsed.itemPriceOverrides && typeof parsed.itemPriceOverrides === 'object') {
        for (const [itemId, ov] of Object.entries(parsed.itemPriceOverrides)) {
          if (ov && typeof ov === 'object') {
            const catItem = COSMETIC_CATALOG.find((c) => c.id === itemId);
            const isSpecial =
              catItem?.category === 'weapon_skin' && catItem?.rarity === 'ultra_legendary';
            // Auto-repair legacy inverted dual-currency overrides (Diamonds >= N-Coins on ordinary products)
            if (
              !isSpecial &&
              ov.currencyMode === 'both' &&
              ov.creditCost > 0 &&
              ov.diamondCost >= ov.creditCost
            ) {
              ov.diamondCost = computeEquivalentDiamondPrice(
                ov.creditCost,
                this.currencyRatioConfig
              );
            }
            this.itemPriceOverrides.set(itemId, ov);
          }
        }
      }
      if (Array.isArray(parsed.offerCampaigns)) {
        for (const oc of parsed.offerCampaigns) {
          if (oc && typeof oc.campaignId === 'string') {
            this.offerCampaigns.set(oc.campaignId, oc);
          }
        }
      }
      if (parsed.rewardConfig && typeof parsed.rewardConfig === 'object') {
        const merged: EconomyRewardConfig = {
          ...structuredClone(DEFAULT_ECONOMY_REWARD_CONFIG),
          ...parsed.rewardConfig,
          training: {
            ...DEFAULT_ECONOMY_REWARD_CONFIG.training,
            ...(parsed.rewardConfig.training || {}),
            headshotKillDiamonds: 0,
            normalKillDiamonds: 0,
          },
          normalBot: {
            ...DEFAULT_ECONOMY_REWARD_CONFIG.normalBot,
            ...(parsed.rewardConfig.normalBot || {}),
          },
          expertBot: {
            ...DEFAULT_ECONOMY_REWARD_CONFIG.expertBot,
            ...(parsed.rewardConfig.expertBot || {}),
          },
          dailyLimits: {
            ...DEFAULT_ECONOMY_REWARD_CONFIG.dailyLimits,
            ...(parsed.rewardConfig.dailyLimits || {}),
          },
          antiFarming: {
            ...DEFAULT_ECONOMY_REWARD_CONFIG.antiFarming,
            ...(parsed.rewardConfig.antiFarming || {}),
          },
        };
        if (validateEconomyRewardConfig(merged).ok) {
          this.rewardConfig = merged;
        }
      }
      if (Array.isArray(parsed.economyAuditLogs)) {
        this.economyAuditLogs = parsed.economyAuditLogs.slice(-2000);
      }
      if (parsed.lifetimeMetrics && typeof parsed.lifetimeMetrics === 'object') {
        this.lifetimeMetrics = {
          ...createEmptyLifetimeMetrics(),
          ...parsed.lifetimeMetrics,
        };
      }
      if (parsed.dailyRewardUsage && typeof parsed.dailyRewardUsage === 'object') {
        for (const [key, val] of Object.entries(parsed.dailyRewardUsage)) {
          if (val && typeof val === 'object') {
            this.dailyRewardUsage.set(key, val);
          }
        }
      }
      if (parsed.founders100 && typeof parsed.founders100 === 'object') {
        this.founders100 = {
          active: parsed.founders100.active !== false,
          activatedAtMs: parsed.founders100.activatedAtMs || Date.now(),
          maxSlots: parsed.founders100.maxSlots || FOUNDERS_100_MAX_SLOTS,
          eligiblePlayerIds: Array.isArray(parsed.founders100.eligiblePlayerIds)
            ? parsed.founders100.eligiblePlayerIds
            : [],
          claims: Array.isArray(parsed.founders100.claims) ? parsed.founders100.claims : [],
        };
      }
      if (Array.isArray(parsed.supplyCrates)) {
        for (const crate of parsed.supplyCrates) {
          if (crate && typeof crate.crateId === 'string') {
            this.supplyCrates.set(crate.crateId, crate);
          }
        }
      }
    } catch (err) {
      console.warn('[EconomyManager] Failed to load economy store:', err);
    }
  }

  private seedDefaultSupplyCratesIfEmpty(): void {
    if (this.supplyCrates.size > 0) return;
    const now = Date.now();
    const resolveSkin = (id: string): CratePoolItem | null => {
      const c = COSMETIC_CATALOG.find((x) => x.id === id);
      if (!c) return null;
      return {
        itemId: c.id,
        itemType: c.category === 'character_skin' ? 'character_skin' : c.category === 'emblem' ? 'emblem' : c.category === 'banner' ? 'banner' : 'weapon_skin',
        label: c.name,
        weaponId: c.targetWeaponId,
        rarity: c.rarity,
        weightPct: 20,
      };
    };

    const preferredVaultIds = [
      'ultra_m416_sovereign_plasma',
      'ultra_ak47_imperial_jade_dragon',
      'ultra_mk14_mecha_titan',
      'ultra_m870_hellfire_cerberus',
      'ultra_kriss_cryo_frostbite',
    ];
    const vaultItems: CratePoolItem[] = [];
    for (const id of preferredVaultIds) {
      const resolved = resolveSkin(id);
      if (resolved) vaultItems.push({ ...resolved, weightPct: 20 });
    }
    if (vaultItems.length < 5) {
      for (const c of COSMETIC_CATALOG) {
        if (vaultItems.length >= 5) break;
        if (
          c.category === 'weapon_skin' &&
          c.rarity === 'ultra_legendary' &&
          !vaultItems.some((v) => v.itemId === c.id)
        ) {
          vaultItems.push({
            itemId: c.id,
            itemType: 'weapon_skin',
            label: c.name,
            weaponId: c.targetWeaponId,
            rarity: c.rarity,
            weightPct: 20,
          });
        }
      }
    }

    const fiveWeaponVault: SupplyCrateDefinition = {
      crateId: 'crate_five_weapon_vault',
      name: 'FIVE-WEAPON VAULT',
      subtitle: 'CURATED SPECIAL WEAPON COLLECTION',
      description:
        'Guaranteed 1 of 5 Owner-curated Special weapon finishes. Already-owned finishes are excluded automatically and odds redistribute equally among remaining skins.',
      visualVariant: 'five_weapon_vault',
      isFiveWeaponVault: true,
      priceDiamonds: FIVE_WEAPON_VAULT_PRICE_DIAMONDS,
      priceCoins: 0,
      currencyMode: 'diamonds',
      accentHex: '#f59e0b',
      badgeText: '5-SKIN VAULT · 20% EACH',
      items: vaultItems,
      excludeOwnedAndRedistribute: true,
      active: true,
      paused: false,
      ended: false,
      startsAtMs: now - 60_000,
      endsAtMs: null,
      totalOpens: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: 'Sufiyan (Owner)',
    };

    const operatorSkins = COSMETIC_CATALOG.filter(
      (c) => c.category === 'character_skin' && c.id !== 'char_vanguard_default'
    ).slice(0, 5);
    const opWeight = operatorSkins.length > 0 ? Math.round((100 / operatorSkins.length) * 100) / 100 : 20;
    const opItems: CratePoolItem[] = operatorSkins.map((c, idx) => ({
      itemId: c.id,
      itemType: 'character_skin',
      label: c.name,
      rarity: c.rarity,
      weightPct:
        idx === operatorSkins.length - 1
          ? Math.round((100 - opWeight * (operatorSkins.length - 1)) * 100) / 100
          : opWeight,
    }));

    const operatorCrate: SupplyCrateDefinition = {
      crateId: 'crate_operator_collection',
      name: 'OPERATOR COLLECTION CRATE',
      subtitle: 'TACTICAL CHASSIS ARMOR DROP',
      description:
        'Unlocks a guaranteed full-body tactical Operator Suit from the curated Vanguard/Spectre/Ronin roster. Owned suits are excluded with equal odds redistribution.',
      visualVariant: 'operator_collection',
      isFiveWeaponVault: false,
      priceDiamonds: 2200,
      priceCoins: 0,
      currencyMode: 'diamonds',
      accentHex: '#38bdf8',
      badgeText: 'OPERATOR ARMOR DROP',
      items: opItems,
      excludeOwnedAndRedistribute: true,
      active: true,
      paused: false,
      ended: false,
      startsAtMs: now - 60_000,
      endsAtMs: null,
      totalOpens: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: 'Sufiyan (Owner)',
    };

    const mixedSpecialSkins = COSMETIC_CATALOG.filter(
      (c) =>
        c.category === 'weapon_skin' &&
        c.rarity === 'ultra_legendary' &&
        !vaultItems.some((v) => v.itemId === c.id)
    ).slice(0, 4);
    const limitedItems: CratePoolItem[] = mixedSpecialSkins.map((c) => ({
      itemId: c.id,
      itemType: 'weapon_skin',
      label: c.name,
      weaponId: c.targetWeaponId,
      rarity: c.rarity,
      weightPct: 25,
    }));

    const limitedCrate: SupplyCrateDefinition = {
      crateId: 'crate_limited_drop',
      name: 'SPECIAL LIMITED DROP CRATE',
      subtitle: 'HIGH-TIER ARSENAL RESERVE',
      description:
        'Limited-edition armored reserve crate containing 4 rotating Special weapon finishes with transparent 25% base drop odds.',
      visualVariant: 'limited_drop',
      isFiveWeaponVault: false,
      priceDiamonds: 3500,
      priceCoins: 0,
      currencyMode: 'diamonds',
      accentHex: '#a855f7',
      badgeText: 'LIMITED EDITION',
      items: limitedItems,
      excludeOwnedAndRedistribute: true,
      active: true,
      paused: false,
      ended: false,
      startsAtMs: now - 60_000,
      endsAtMs: null,
      totalOpens: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: 'Sufiyan (Owner)',
    };

    const emblemsAndBanners = COSMETIC_CATALOG.filter(
      (c) => (c.category === 'emblem' || c.category === 'banner') && c.creditCost > 0
    ).slice(0, 4);
    const standardItems: CratePoolItem[] = emblemsAndBanners.map((c) => ({
      itemId: c.id,
      itemType: c.category === 'emblem' ? 'emblem' : 'banner',
      label: c.name,
      rarity: c.rarity,
      weightPct: 25,
    }));

    const standardCrate: SupplyCrateDefinition = {
      crateId: 'crate_standard_supply',
      name: 'STANDARD SUPPLY CRATE',
      subtitle: 'TACTICAL INSIGNIA & CALLCARDS',
      description:
        'Standard field requisition crate purchasable with N-Coins. Grants tactical emblems and animated player callcard banners.',
      visualVariant: 'standard_supply',
      isFiveWeaponVault: false,
      priceDiamonds: 0,
      priceCoins: 1500,
      currencyMode: 'coins',
      accentHex: '#22c55e',
      badgeText: 'N-COINS CRATE',
      items: standardItems,
      excludeOwnedAndRedistribute: true,
      active: true,
      paused: false,
      ended: false,
      startsAtMs: now - 60_000,
      endsAtMs: null,
      totalOpens: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: 'Sufiyan (Owner)',
    };

    const advancedPool: CratePoolItem[] = [
      ...(operatorSkins[0]
        ? [{ itemId: operatorSkins[0].id, itemType: 'character_skin' as const, label: operatorSkins[0].name, rarity: operatorSkins[0].rarity, weightPct: 20 }]
        : []),
      ...(mixedSpecialSkins[0]
        ? [{ itemId: mixedSpecialSkins[0].id, itemType: 'weapon_skin' as const, label: mixedSpecialSkins[0].name, weaponId: mixedSpecialSkins[0].targetWeaponId, rarity: mixedSpecialSkins[0].rarity, weightPct: 15 }]
        : []),
      ...(emblemsAndBanners[0]
        ? [{ itemId: emblemsAndBanners[0].id, itemType: (emblemsAndBanners[0].category === 'emblem' ? 'emblem' : 'banner') as 'emblem' | 'banner', label: emblemsAndBanners[0].name, rarity: emblemsAndBanners[0].rarity, weightPct: 35 }]
        : []),
      ...(emblemsAndBanners[1]
        ? [{ itemId: emblemsAndBanners[1].id, itemType: (emblemsAndBanners[1].category === 'emblem' ? 'emblem' : 'banner') as 'emblem' | 'banner', label: emblemsAndBanners[1].name, rarity: emblemsAndBanners[1].rarity, weightPct: 30 }]
        : []),
    ];
    if (advancedPool.length === 4) {
      const advancedCrate: SupplyCrateDefinition = {
        crateId: 'crate_advanced_supply',
        name: 'ADVANCED MIXED CRATE',
        subtitle: 'MIXED WEAPON, OPERATOR & INSIGNIA POOL',
        description:
          'Mixed-tier tactical crate combining a Special weapon finish (15%), Operator Suit (20%), and rare insignia/banners (65%) with exact disclosed odds.',
        visualVariant: 'advanced_supply',
        isFiveWeaponVault: false,
        priceDiamonds: 1400,
        priceCoins: 0,
        currencyMode: 'diamonds',
        accentHex: '#06b6d4',
        badgeText: 'MIXED COLLECTION',
        items: advancedPool,
        excludeOwnedAndRedistribute: true,
        active: true,
        paused: false,
        ended: false,
        startsAtMs: now - 60_000,
        endsAtMs: null,
        totalOpens: 0,
        createdAt: now,
        updatedAt: now,
        createdBy: 'Sufiyan (Owner)',
      };
      this.supplyCrates.set(advancedCrate.crateId, advancedCrate);
    }

    this.supplyCrates.set(fiveWeaponVault.crateId, fiveWeaponVault);
    if (opItems.length > 0) this.supplyCrates.set(operatorCrate.crateId, operatorCrate);
    if (limitedItems.length > 0) this.supplyCrates.set(limitedCrate.crateId, limitedCrate);
    if (standardItems.length > 0) this.supplyCrates.set(standardCrate.crateId, standardCrate);
    this.saveToDisk();
  }

  private appendEconomyAuditLog(entry: Omit<EconomyAuditLogEntry, 'logId' | 'timestamp'>): EconomyAuditLogEntry {
    const full: EconomyAuditLogEntry = {
      logId: `eco_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: Date.now(),
      ...entry,
    };
    this.economyAuditLogs.push(full);
    if (this.economyAuditLogs.length > 2500) {
      this.economyAuditLogs = this.economyAuditLogs.slice(-2000);
    }
    return full;
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.storagePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const walletObj: Record<string, ServerPlayerEconomyRecord> = {};
      for (const [k, v] of this.wallets.entries()) {
        walletObj[k] = v;
      }
      const overrideObj: Record<string, MarketplaceItemPriceOverride> = {};
      for (const [k, v] of this.itemPriceOverrides.entries()) {
        overrideObj[k] = v;
      }
      const dailyObj: Record<string, DailyRewardUsageRecord> = {};
      const cutoff = Date.now() - 14 * 24 * 3600 * 1000;
      for (const [k, v] of this.dailyRewardUsage.entries()) {
        if (v.updatedAt >= cutoff) dailyObj[k] = v;
      }
      const payload: EconomyStorageFile = {
        version: 3,
        wallets: walletObj,
        campaigns: Array.from(this.campaigns.values()),
        redemptionLogs: this.redemptionLogs.slice(-500),
        itemPriceOverrides: overrideObj,
        offerCampaigns: Array.from(this.offerCampaigns.values()),
        currencyRatioConfig: this.currencyRatioConfig,
        rewardConfig: this.rewardConfig,
        economyAuditLogs: this.economyAuditLogs.slice(-2000),
        lifetimeMetrics: this.lifetimeMetrics,
        dailyRewardUsage: dailyObj,
        founders100: this.founders100,
        supplyCrates: Array.from(this.supplyCrates.values()),
      };
      const tmp = `${this.storagePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmp, this.storagePath);
    } catch (err) {
      console.warn('[EconomyManager] Failed to persist economy store:', err);
    }
  }

  public getWallet(playerId: string): ServerPlayerEconomyRecord {
    return this.getOrCreateWallet(playerId);
  }

  public getOrCreateWallet(
    playerId: string,
    initialClientProfile?: Partial<PlayerProfileData>
  ): ServerPlayerEconomyRecord {
    const base = createDefaultProfile();
    const existing = this.wallets.get(playerId);
    if (existing) {
      let addedStarter = false;
      for (const defId of STARTER_UNLOCKED_COSMETIC_IDS) {
        if (!existing.unlockedCosmetics.includes(defId)) {
          existing.unlockedCosmetics.push(defId);
          addedStarter = true;
        }
      }
      if (!existing.weaponSkinsByWeapon) {
        existing.weaponSkinsByWeapon = {};
      }
      if (!existing.entitlements) {
        existing.entitlements = {
          unlimitedCoins: false,
          unlimitedDiamonds: false,
          fullInventoryUnlock: false,
        };
      }
      this.pruneExpiredWalletEntitlements(existing);
      if (addedStarter) {
        this.saveToDisk();
      }
      return existing;
    }

    // Section 3.1: Guests and new Standard accounts receive ONLY starter cosmetics on the server by default (NOT all 92 Ultra Legendary skins)
    const ultraSet = new Set(
      COSMETIC_CATALOG.filter((c) => c.rarity === 'ultra_legendary').map((c) => c.id)
    );
    const clientValidNonUltra = Array.isArray(initialClientProfile?.unlockedCosmetics)
      ? initialClientProfile.unlockedCosmetics.filter(
          (id) => !ultraSet.has(id) && COSMETIC_CATALOG.some((c) => c.id === id)
        )
      : [];

    // Brand-new wallets ALWAYS start at 0 N-Coins and 0 Diamonds server-side.
    // Client-supplied currency balances are never trusted. Registered email accounts
    // receive their atomic one-time 1,000 N-Coins + 100 Diamonds bonus via
    // grantOneTimeRegistrationBonus(). Existing persisted wallets are never wiped.
    const record: ServerPlayerEconomyRecord = {
      playerId,
      credits: 0,
      diamonds: 0,
      xp:
        typeof initialClientProfile?.xp === 'number' &&
        Number.isFinite(initialClientProfile.xp) &&
        initialClientProfile.xp >= 0 &&
        initialClientProfile.xp <= 100000
          ? Math.floor(initialClientProfile.xp)
          : 0,
      level: 1,
      unlockedCosmetics: Array.from(
        new Set([...STARTER_UNLOCKED_COSMETIC_IDS, ...clientValidNonUltra])
      ),
      equipped: {
        character_skin:
          initialClientProfile?.equipped?.character_skin || base.equipped.character_skin,
        weapon_skin:
          initialClientProfile?.equipped?.weapon_skin &&
          !ultraSet.has(initialClientProfile.equipped.weapon_skin)
            ? initialClientProfile.equipped.weapon_skin
            : base.equipped.weapon_skin,
        emblem: initialClientProfile?.equipped?.emblem || base.equipped.emblem,
        banner: initialClientProfile?.equipped?.banner || base.equipped.banner,
      },
      weaponSkinsByWeapon: {},
      claimedBundles: Array.isArray(initialClientProfile?.claimedBundles)
        ? [...initialClientProfile.claimedBundles]
        : [],
      processedTransactions: [],
      redeemedCampaignIds: [],
      entitlements: {
        unlimitedCoins: false,
        unlimitedDiamonds: false,
        fullInventoryUnlock: false,
      },
      registrationBonusClaimed: false,
      updatedAt: Date.now(),
    };
    record.level = ProgressionManager.computeLevelFromXp(record.xp, 2, record.level || 1);
    this.wallets.set(playerId, record);
    this.saveToDisk();
    return record;
  }

  /**
   * Atomically grants the one-time Email Registration Bonus (1,000 N-Coins + 100 Diamonds).
   * Strictly idempotent: subsequent calls for the same playerId return granted=false without mutating balances.
   */
  public grantOneTimeRegistrationBonus(
    playerId: string,
    coins = 1000,
    diamonds = 100
  ): { granted: boolean; wallet: ServerPlayerEconomyRecord } {
    const wallet = this.getOrCreateWallet(playerId);
    if (wallet.registrationBonusClaimed) {
      return { granted: false, wallet };
    }
    const safeCoins = Math.max(0, Math.floor(coins));
    const safeDiamonds = Math.max(0, Math.floor(diamonds));
    wallet.credits =
      (Number.isFinite(wallet.credits) && wallet.credits >= 0 ? Math.floor(wallet.credits) : 0) +
      safeCoins;
    wallet.diamonds =
      (Number.isFinite(wallet.diamonds) && wallet.diamonds >= 0 ? Math.floor(wallet.diamonds) : 0) +
      safeDiamonds;
    wallet.registrationBonusClaimed = true;
    wallet.registrationBonusClaimedAtMs = Date.now();
    wallet.updatedAt = Date.now();
    this.saveToDisk();
    return { granted: true, wallet };
  }

  private pruneExpiredWalletEntitlements(wallet: ServerPlayerEconomyRecord): void {
    if (!wallet.entitlements) return;
    const now = Date.now();
    if (
      wallet.entitlements.unlimitedCoinsExpiresAtMs &&
      now > wallet.entitlements.unlimitedCoinsExpiresAtMs
    ) {
      wallet.entitlements.unlimitedCoins = false;
      wallet.entitlements.unlimitedCoinsExpiresAtMs = undefined;
    }
    if (
      wallet.entitlements.unlimitedDiamondsExpiresAtMs &&
      now > wallet.entitlements.unlimitedDiamondsExpiresAtMs
    ) {
      wallet.entitlements.unlimitedDiamonds = false;
      wallet.entitlements.unlimitedDiamondsExpiresAtMs = undefined;
    }
    if (
      wallet.entitlements.fullInventoryExpiresAtMs &&
      now > wallet.entitlements.fullInventoryExpiresAtMs
    ) {
      wallet.entitlements.fullInventoryUnlock = false;
      wallet.entitlements.fullInventoryExpiresAtMs = undefined;
    }
  }

  public setPlayerEntitlements(
    playerId: string,
    patch: Partial<AccountEntitlements>
  ): ServerPlayerEconomyRecord {
    const wallet = this.getOrCreateWallet(playerId);
    const cur: AccountEntitlements = wallet.entitlements || {
      unlimitedCoins: false,
      unlimitedDiamonds: false,
      fullInventoryUnlock: false,
    };
    wallet.entitlements = {
      ...cur,
      ...patch,
    };
    if (wallet.entitlements.fullInventoryUnlock) {
      const base = createDefaultProfile();
      for (const c of COSMETIC_CATALOG) {
        if (!wallet.unlockedCosmetics.includes(c.id)) {
          wallet.unlockedCosmetics.push(c.id);
        }
      }
      wallet.weaponSkinsByWeapon = {
        ...(base.weaponSkinsByWeapon || {}),
        ...(wallet.weaponSkinsByWeapon || {}),
      };
    }
    wallet.updatedAt = Date.now();
    this.saveToDisk();
    return wallet;
  }

  public getEffectiveItemPricing(itemId: string): {
    creditCost: number;
    diamondCost: number;
    costCoins: number;
    costDiamonds: number;
    baseCreditCost: number;
    baseDiamondCost: number;
    originalCoins: number;
    originalDiamonds: number;
    currencyMode: 'coins' | 'diamonds' | 'both' | 'preview_only';
    available: boolean;
    discountPercent: number;
    activeOfferCampaign?: MarketplaceOfferCampaign;
  } {
    const item = COSMETIC_CATALOG.find((c) => c.id === itemId);
    const isSpecialWeaponSkin =
      item?.category === 'weapon_skin' && item?.rarity === 'ultra_legendary';
    const baseCredit = isSpecialWeaponSkin ? 0 : item ? Math.max(0, item.creditCost) : 0;
    const baseDiamond = item
      ? Math.max(
          0,
          item.diamondCost > 0
            ? item.diamondCost
            : computeEquivalentDiamondPrice(baseCredit, this.currencyRatioConfig)
        )
      : 0;
    const defaultMode: 'coins' | 'diamonds' | 'both' | 'preview_only' = isSpecialWeaponSkin
      ? 'diamonds'
      : item?.currencyMode || 'both';

    const override = this.itemPriceOverrides.get(itemId);
    let creditCost = isSpecialWeaponSkin
      ? 0
      : override
        ? Math.max(0, override.creditCost)
        : baseCredit;
    let diamondCost = override ? Math.max(0, override.diamondCost) : baseDiamond;
    if (isSpecialWeaponSkin && (diamondCost < 6000 || diamondCost > 10000)) {
      diamondCost = Math.max(6000, Math.min(10000, baseDiamond || 6500));
    }
    let currencyMode: 'coins' | 'diamonds' | 'both' | 'preview_only' = isSpecialWeaponSkin
      ? override?.currencyMode === 'preview_only'
        ? 'preview_only'
        : 'diamonds'
      : override
        ? override.currencyMode
        : defaultMode;
    const available = override ? override.available !== false : true;

    const now = Date.now();
    let matchedOffer: MarketplaceOfferCampaign | undefined;
    for (const camp of this.offerCampaigns.values()) {
      if (
        camp.active &&
        camp.startsAtMs <= now &&
        (camp.expiresAtMs === null || camp.expiresAtMs > now) &&
        (!camp.maxClaims || camp.claimsCount < camp.maxClaims) &&
        camp.itemIds.includes(itemId)
      ) {
        if (
          !matchedOffer ||
          camp.discountPercent > matchedOffer.discountPercent ||
          (camp.discountPercent === matchedOffer.discountPercent &&
            camp.createdAtMs >= matchedOffer.createdAtMs)
        ) {
          matchedOffer = camp;
        }
      }
    }

    let discountPercent = 0;
    if (matchedOffer) {
      discountPercent = Math.max(0, Math.min(95, matchedOffer.discountPercent || 0));
      if (!isSpecialWeaponSkin) {
        if (typeof matchedOffer.overrideCoinPrice === 'number' && matchedOffer.overrideCoinPrice >= 0) {
          creditCost = Math.floor(matchedOffer.overrideCoinPrice);
        } else if (discountPercent > 0 && creditCost > 0) {
          creditCost = Math.max(1, Math.floor(creditCost * (1 - discountPercent / 100)));
        }
      }
      if (
        typeof matchedOffer.overrideDiamondPrice === 'number' &&
        matchedOffer.overrideDiamondPrice >= 0
      ) {
        diamondCost = Math.floor(matchedOffer.overrideDiamondPrice);
      } else if (discountPercent > 0 && diamondCost > 0) {
        diamondCost = Math.max(1, Math.floor(diamondCost * (1 - discountPercent / 100)));
      }
      if (isSpecialWeaponSkin) {
        diamondCost = Math.max(6000, Math.min(10000, diamondCost));
        currencyMode = 'diamonds';
      } else if (currencyMode === 'preview_only') {
        currencyMode = 'both';
      }
    }

    const origCoins = isSpecialWeaponSkin ? 0 : override ? override.creditCost : baseCredit;
    const origDiamonds = isSpecialWeaponSkin
      ? Math.max(6000, Math.min(10000, override ? override.diamondCost : baseDiamond))
      : override
        ? override.diamondCost
        : baseDiamond;

    return {
      creditCost,
      diamondCost,
      costCoins: creditCost,
      costDiamonds: diamondCost,
      baseCreditCost: origCoins,
      baseDiamondCost: origDiamonds,
      originalCoins: origCoins,
      originalDiamonds: origDiamonds,
      currencyMode,
      available,
      discountPercent,
      activeOfferCampaign: matchedOffer,
    };
  }

  public setItemPriceOverride(opts: {
    itemId: string;
    creditCost?: number;
    diamondCost?: number;
    costCoins?: number;
    costDiamonds?: number;
    currencyMode?: 'coins' | 'diamonds' | 'both' | 'preview_only';
    available?: boolean;
    updatedBy?: string;
  }): { ok: boolean; message: string; override?: MarketplaceItemPriceOverride } {
    const item = COSMETIC_CATALOG.find((c) => c.id === opts.itemId);
    const bundle = MARKETPLACE_SUPPLY_BUNDLES.find((b) => b.id === opts.itemId);
    if (!item && !bundle) {
      return { ok: false, message: 'Product ID not found in Marketplace catalog.' };
    }
    const isSpecialWeaponSkin =
      item?.category === 'weapon_skin' && item?.rarity === 'ultra_legendary';
    const rawCoins = opts.creditCost ?? opts.costCoins ?? 0;
    const rawDiamonds = opts.diamondCost ?? opts.costDiamonds ?? 0;
    if (Number(rawCoins) < 0 || Number(rawDiamonds) < 0) {
      return { ok: false, message: 'Prices cannot be negative.' };
    }
    const creditCost = isSpecialWeaponSkin
      ? 0
      : Math.max(0, Math.min(10_000_000, Math.floor(Number(rawCoins) || 0)));
    const diamondCost = Math.max(
      0,
      Math.min(10_000_000, Math.floor(Number(rawDiamonds) || 0))
    );
    let currencyMode = opts.currencyMode || (isSpecialWeaponSkin ? 'diamonds' : 'both');

    const ratioCheck = validateDualCurrencyRelationship({
      creditCost,
      diamondCost,
      currencyMode,
      isSpecialWeaponSkin,
    });
    if (!ratioCheck.ok) {
      return { ok: false, message: ratioCheck.message || 'Invalid currency price relationship.' };
    }
    if (isSpecialWeaponSkin) {
      currencyMode = currencyMode === 'preview_only' ? 'preview_only' : 'diamonds';
    }

    const prevPricing = this.getEffectiveItemPricing(opts.itemId);
    const override: MarketplaceItemPriceOverride = {
      itemId: opts.itemId,
      creditCost,
      diamondCost,
      currencyMode,
      available: opts.available !== false,
      updatedAtMs: Date.now(),
      updatedBy: opts.updatedBy || 'Owner',
    };
    this.itemPriceOverrides.set(opts.itemId, override);
    this.appendEconomyAuditLog({
      playerId: opts.updatedBy || 'Owner',
      eventType: 'OWNER_PRICE_UPDATE',
      rewardCategory: opts.itemId,
      deltaCoins: creditCost - prevPricing.baseCreditCost,
      deltaDiamonds: diamondCost - prevPricing.baseDiamondCost,
      prevCoins: prevPricing.baseCreditCost,
      newCoins: creditCost,
      prevDiamonds: prevPricing.baseDiamondCost,
      newDiamonds: diamondCost,
      transactionId: `price_${opts.itemId}_${Date.now()}`,
      validationResult: 'accepted',
      reason: `Owner updated ${item?.name || bundle?.name || opts.itemId} to ${creditCost} N / ${diamondCost} D (${currencyMode})`,
    });
    this.saveToDisk();
    return {
      ok: true,
      message: isSpecialWeaponSkin
        ? `Updated Special finish ${item?.name}: ${diamondCost.toLocaleString()} Diamonds ONLY.`
        : `Updated price for ${item?.name || bundle?.name || opts.itemId}: ${creditCost.toLocaleString()} N-Coins / ${diamondCost.toLocaleString()} Diamonds (${currencyMode.toUpperCase()}).`,
      override,
    };
  }

  public resetItemPriceOverride(itemId: string): boolean {
    const existed = this.itemPriceOverrides.delete(itemId);
    if (existed) this.saveToDisk();
    return existed;
  }

  public listItemPriceOverrides(): MarketplaceItemPriceOverride[] {
    return Array.from(this.itemPriceOverrides.values());
  }

  public createOrUpdateOfferCampaign(opts: {
    campaignId?: string;
    title: string;
    subtitle?: string;
    description?: string;
    bannerTheme?: MarketplaceOfferCampaign['bannerTheme'];
    badgeText?: string;
    itemIds: string[];
    discountPercent?: number;
    overrideCoinPrice?: number;
    overrideDiamondPrice?: number;
    durationPreset?: MarketplaceOfferCampaign['durationPreset'];
    customDurationHours?: number;
    maxClaims?: number;
    active?: boolean;
    createdBy?: string;
  }): { ok: boolean; message: string; campaign?: MarketplaceOfferCampaign; offerId: string } {
    const title = (opts.title || '').trim();
    if (title.length < 3) {
      return { ok: false, message: 'Campaign title must be at least 3 characters.', offerId: '' };
    }
    const validItems = Array.from(
      new Set(
        (opts.itemIds || []).filter(
          (id) =>
            COSMETIC_CATALOG.some((c) => c.id === id) ||
            MARKETPLACE_SUPPLY_BUNDLES.some((b) => b.id === id)
        )
      )
    );
    if (validItems.length === 0) {
      return {
        ok: false,
        message: 'Select at least 1 valid weapon skin, operator suit, or bundle for the campaign.',
        offerId: '',
      };
    }
    const now = Date.now();
    const preset = opts.durationPreset || '7d';
    let expiresAtMs: number | null = null;
    if (preset === '24h') expiresAtMs = now + 24 * 3600 * 1000;
    else if (preset === '7d') expiresAtMs = now + 7 * 24 * 3600 * 1000;
    else if (preset === '30d') expiresAtMs = now + 30 * 24 * 3600 * 1000;
    else if (preset === 'custom') {
      const hrs = Math.max(1, Math.min(8760, Number(opts.customDurationHours) || 48));
      expiresAtMs = now + hrs * 3600 * 1000;
    }

    const discountPercent = Math.max(0, Math.min(95, Math.floor(Number(opts.discountPercent) || 0)));
    const existing = opts.campaignId ? this.offerCampaigns.get(opts.campaignId) : undefined;
    const campaign: MarketplaceOfferCampaign = {
      campaignId: existing?.campaignId || `offer_${now}_${crypto.randomBytes(3).toString('hex')}`,
      title: title.slice(0, 80),
      subtitle: (opts.subtitle || 'SPECIAL MARKETPLACE OFFER').trim().slice(0, 80),
      description: (
        opts.description || 'Limited-time promotional offer configured by the Game Owner.'
      )
        .trim()
        .slice(0, 280),
      bannerTheme: opts.bannerTheme || 'cyber_cyan',
      badgeText: (opts.badgeText || `${discountPercent || 25}% OFF SPECIAL OFFER`).trim().slice(0, 40),
      itemIds: validItems,
      discountPercent,
      overrideCoinPrice:
        typeof opts.overrideCoinPrice === 'number' && opts.overrideCoinPrice >= 0
          ? Math.floor(opts.overrideCoinPrice)
          : undefined,
      overrideDiamondPrice:
        typeof opts.overrideDiamondPrice === 'number' && opts.overrideDiamondPrice >= 0
          ? Math.floor(opts.overrideDiamondPrice)
          : undefined,
      durationPreset: preset,
      startsAtMs: existing?.startsAtMs || now,
      expiresAtMs,
      active: opts.active !== false,
      maxClaims:
        typeof opts.maxClaims === 'number' && opts.maxClaims > 0
          ? Math.floor(opts.maxClaims)
          : undefined,
      claimsCount: existing?.claimsCount || 0,
      createdAtMs: existing?.createdAtMs || now,
      createdBy: opts.createdBy || 'Sufiyan (Owner)',
    };
    this.offerCampaigns.set(campaign.campaignId, campaign);
    this.saveToDisk();
    return {
      ok: true,
      message: `Special Offer Campaign "${campaign.title}" is now live across the Marketplace!`,
      campaign,
      offerId: campaign.campaignId,
    };
  }

  public controlOfferCampaign(
    campaignId: string,
    action: 'pause' | 'resume' | 'terminate' | 'extend_24h' | 'extend_7d' | 'delete'
  ): { ok: boolean; message: string; campaigns: MarketplaceOfferCampaign[] } {
    const camp = this.offerCampaigns.get(campaignId);
    if (!camp) {
      return {
        ok: false,
        message: 'Offer campaign not found.',
        campaigns: this.listOfferCampaigns(true),
      };
    }
    const now = Date.now();
    if (action === 'delete') {
      this.offerCampaigns.delete(campaignId);
    } else if (action === 'pause') {
      camp.active = false;
    } else if (action === 'resume') {
      camp.active = true;
      if (camp.expiresAtMs !== null && camp.expiresAtMs <= now) {
        camp.expiresAtMs = now + 7 * 24 * 3600 * 1000;
      }
    } else if (action === 'terminate') {
      camp.active = false;
      camp.expiresAtMs = now;
    } else if (action === 'extend_24h') {
      const base = camp.expiresAtMs && camp.expiresAtMs > now ? camp.expiresAtMs : now;
      camp.expiresAtMs = base + 24 * 3600 * 1000;
      camp.active = true;
    } else if (action === 'extend_7d') {
      const base = camp.expiresAtMs && camp.expiresAtMs > now ? camp.expiresAtMs : now;
      camp.expiresAtMs = base + 7 * 24 * 3600 * 1000;
      camp.active = true;
    }
    this.saveToDisk();
    return {
      ok: true,
      message: `Campaign "${camp.title}" updated (${action}).`,
      campaigns: this.listOfferCampaigns(true),
    };
  }

  public listOfferCampaigns(includeInactive = false): MarketplaceOfferCampaign[] {
    const now = Date.now();
    return Array.from(this.offerCampaigns.values())
      .filter((c) => {
        if (includeInactive) return true;
        if (!c.active) return false;
        if (c.expiresAtMs !== null && c.expiresAtMs <= now) return false;
        if (c.maxClaims && c.claimsCount >= c.maxClaims) return false;
        return true;
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public getAuthoritativeMarketplaceCatalog() {
    const overridesObj: Record<
      string,
      MarketplaceItemPriceOverride & { costCoins: number; costDiamonds: number }
    > = {};
    for (const [k, v] of this.itemPriceOverrides.entries()) {
      overridesObj[k] = {
        ...v,
        costCoins: v.creditCost,
        costDiamonds: v.diamondCost,
      };
    }
    const allOffers = this.listOfferCampaigns(true).map((o) => ({
      ...o,
      offerId: o.campaignId,
      paused: !o.active,
      terminated: !o.active && o.expiresAtMs !== null && o.expiresAtMs <= Date.now(),
    }));
    const activeOffers = this.listOfferCampaigns(false).map((o) => ({
      ...o,
      offerId: o.campaignId,
      paused: false,
      terminated: false,
    }));
    return {
      overrides: overridesObj,
      offers: allOffers,
      priceOverrides: overridesObj,
      activeOffers,
      allOffers,
    };
  }

  private checkRateLimit(key: string, maxAttempts: number, windowMs: number): boolean {
    const now = Date.now();
    if (this.attemptBuckets.size > 250) {
      for (const [k, b] of this.attemptBuckets.entries()) {
        if (now >= b.resetAt) {
          this.attemptBuckets.delete(k);
        }
      }
    }
    const bucket = this.attemptBuckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      this.attemptBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (bucket.count >= maxAttempts) {
      return false;
    }
    bucket.count += 1;
    return true;
  }

  /**
   * Authoritative cosmetic unlock or equip.
   * Rejects any client-supplied price or reward overrides and enforces idempotency via transactionId.
   * Supports 5-tier server-verified entitlements (free_access, unlimited_wallet, creator, owner).
   */
  public purchaseOrEquipCosmetic(opts: {
    playerId: string;
    cosmeticId: string;
    currency: 'coins' | 'credits' | 'diamonds';
    targetWeaponId?: string;
    transactionId?: string;
    accountTier?: 'standard' | 'free_access' | 'unlimited_wallet' | 'creator' | 'owner';
    freeAccessEligible?: boolean;
    equipImmediately?: boolean;
    expectedPrice?: number;
  }): {
    ok: boolean;
    code:
      | 'EQUIPPED'
      | 'PURCHASED_AND_EQUIPPED'
      | 'IDEMPOTENT_REPLAY'
      | 'INVALID_PRODUCT'
      | 'INSUFFICIENT_FUNDS'
      | 'LEVEL_LOCKED'
      | 'PRICE_CHANGED'
      | 'CONCURRENT_LOCK';
    status: string;
    message: string;
    currentPrice?: number;
    wallet: ServerPlayerEconomyRecord;
  } {
    const {
      playerId,
      cosmeticId,
      currency,
      targetWeaponId,
      transactionId,
      accountTier = 'standard',
      freeAccessEligible = true,
      equipImmediately = true,
      expectedPrice,
    } = opts;
    const wallet = this.getOrCreateWallet(playerId);

    if (this.activeLocks.has(playerId)) {
      return {
        ok: false,
        code: 'CONCURRENT_LOCK',
        status: 'concurrent_lock',
        message: 'Another transaction is currently in progress.',
        wallet,
      };
    }

    this.activeLocks.add(playerId);
    try {
      if (transactionId && wallet.processedTransactions.includes(transactionId)) {
        return {
          ok: true,
          code: 'IDEMPOTENT_REPLAY',
          status: 'idempotent_replay',
          message: 'Transaction already processed.',
          wallet,
        };
      }

      const item = COSMETIC_CATALOG.find((c) => c.id === cosmeticId);
      if (!item) {
        return {
          ok: false,
          code: 'INVALID_PRODUCT',
          status: 'invalid_product',
          message: 'Requested cosmetic item does not exist in authoritative catalog.',
          wallet,
        };
      }

      // Creators, Owners, and accounts with fullInventoryUnlock automatically own all 92 weapons, 92 Ultra skins, and 7 operator suits
      const isCreatorOrOwner = accountTier === 'creator' || accountTier === 'owner';
      const hasFullInventory =
        isCreatorOrOwner || Boolean(wallet.entitlements?.fullInventoryUnlock);
      const hasUnlimitedCoins =
        isCreatorOrOwner ||
        accountTier === 'unlimited_wallet' ||
        Boolean(wallet.entitlements?.unlimitedCoins);
      const hasUnlimitedDiamonds =
        isCreatorOrOwner ||
        accountTier === 'unlimited_wallet' ||
        Boolean(wallet.entitlements?.unlimitedDiamonds);

      const pricing = this.getEffectiveItemPricing(cosmeticId);
      const isFreeClaim =
        accountTier === 'free_access' &&
        freeAccessEligible &&
        (item.rarity !== 'ultra_legendary' || pricing.currencyMode !== 'preview_only');

      // Already owned or Full Inventory entitlement -> equip immediately for free
      if (wallet.unlockedCosmetics.includes(cosmeticId) || hasFullInventory) {
        if (!wallet.unlockedCosmetics.includes(cosmeticId)) {
          wallet.unlockedCosmetics.push(cosmeticId);
        }
        if (equipImmediately) {
          if (item.category !== 'weapon_skin') {
            wallet.equipped[item.category] = cosmeticId;
          } else if (item.targetWeaponId) {
            wallet.weaponSkinsByWeapon[item.targetWeaponId] = cosmeticId;
          } else if (targetWeaponId) {
            wallet.weaponSkinsByWeapon[targetWeaponId] = cosmeticId;
            wallet.equipped.weapon_skin = cosmeticId;
          } else {
            wallet.equipped.weapon_skin = cosmeticId;
          }
        }
        if (transactionId) {
          wallet.processedTransactions = [
            ...wallet.processedTransactions.slice(-199),
            transactionId,
          ];
        }
        wallet.updatedAt = Date.now();
        this.saveToDisk();
        return {
          ok: true,
          code: 'EQUIPPED',
          status: 'equipped',
          message: `${item.name} equipped.`,
          wallet,
        };
      }

      const isSpecialWeaponSkin =
        item.category === 'weapon_skin' && item.rarity === 'ultra_legendary';
      const prevCoins = wallet.credits;
      const prevDiamonds = wallet.diamonds;
      let spentCoins = 0;
      let spentDiamonds = 0;

      if (!pricing.available || pricing.currencyMode === 'preview_only') {
        this.lifetimeMetrics.failedTransactionsCount += 1;
        this.appendEconomyAuditLog({
          playerId,
          eventType: 'FAILED_TRANSACTION',
          rewardCategory: cosmeticId,
          deltaCoins: 0,
          deltaDiamonds: 0,
          prevCoins,
          newCoins: wallet.credits,
          prevDiamonds,
          newDiamonds: wallet.diamonds,
          transactionId: transactionId || `fail_${Date.now()}`,
          validationResult: 'rejected',
          reason: 'Item currently unavailable or preview-only.',
        });
        return {
          ok: false,
          code: 'LEVEL_LOCKED',
          status: 'level_locked',
          message: 'This cosmetic is currently unavailable for purchase.',
          wallet,
        };
      }

      // PHASE B HARD RULE: Special weapon skins are DIAMONDS ONLY — never allow N-Coins or silent currency conversion
      if (isSpecialWeaponSkin && !isFreeClaim && currency !== 'diamonds') {
        this.lifetimeMetrics.failedTransactionsCount += 1;
        this.appendEconomyAuditLog({
          playerId,
          eventType: 'FAILED_TRANSACTION',
          rewardCategory: cosmeticId,
          deltaCoins: 0,
          deltaDiamonds: 0,
          prevCoins,
          newCoins: wallet.credits,
          prevDiamonds,
          newDiamonds: wallet.diamonds,
          transactionId: transactionId || `fail_${Date.now()}`,
          validationResult: 'rejected',
          reason: 'Attempted to purchase Diamond-only Special weapon skin with N-Coins.',
        });
        return {
          ok: false,
          code: 'INVALID_PRODUCT',
          status: 'invalid_product',
          message: `${item.name} is purchasable with Diamonds ONLY (${pricing.diamondCost.toLocaleString()} Diamonds). N-Coins are not accepted.`,
          wallet,
        };
      }

      if (isFreeClaim) {
        // Level 2 Free Access Member claims eligible Marketplace item for 0 cost
      } else if (currency === 'diamonds') {
        if (pricing.currencyMode === 'coins') {
          this.lifetimeMetrics.failedTransactionsCount += 1;
          return {
            ok: false,
            code: 'INVALID_PRODUCT',
            status: 'invalid_product',
            message: `${item.name} is currently configured for N-Coins purchase only.`,
            wallet,
          };
        }
        const dCost = Math.max(0, pricing.diamondCost);
        if (
          typeof expectedPrice === 'number' &&
          Number.isFinite(expectedPrice) &&
          Math.floor(expectedPrice) !== dCost
        ) {
          return {
            ok: false,
            code: 'PRICE_CHANGED',
            status: 'price_changed',
            currentPrice: dCost,
            message: `Price updated to ${dCost.toLocaleString()} Diamonds. Please review and confirm.`,
            wallet,
          };
        }
        if (!hasUnlimitedDiamonds) {
          if (wallet.diamonds < dCost) {
            this.lifetimeMetrics.failedTransactionsCount += 1;
            this.appendEconomyAuditLog({
              playerId,
              eventType: 'FAILED_TRANSACTION',
              rewardCategory: cosmeticId,
              deltaCoins: 0,
              deltaDiamonds: 0,
              prevCoins,
              newCoins: wallet.credits,
              prevDiamonds,
              newDiamonds: wallet.diamonds,
              transactionId: transactionId || `fail_${Date.now()}`,
              validationResult: 'rejected',
              reason: `Insufficient Diamonds (needed ${dCost}, had ${wallet.diamonds}).`,
            });
            return {
              ok: false,
              code: 'INSUFFICIENT_FUNDS',
              status: 'insufficient_funds',
              message: `Insufficient Diamonds (Requires ${dCost.toLocaleString()} Diamonds).`,
              wallet,
            };
          }
          wallet.diamonds -= dCost;
          spentDiamonds = dCost;
        }
      } else {
        if (pricing.currencyMode === 'diamonds') {
          this.lifetimeMetrics.failedTransactionsCount += 1;
          return {
            ok: false,
            code: 'INVALID_PRODUCT',
            status: 'invalid_product',
            message: `${item.name} is currently configured for Diamonds purchase only.`,
            wallet,
          };
        }
        const cCost = Math.max(0, pricing.creditCost);
        if (
          typeof expectedPrice === 'number' &&
          Number.isFinite(expectedPrice) &&
          Math.floor(expectedPrice) !== cCost
        ) {
          return {
            ok: false,
            code: 'PRICE_CHANGED',
            status: 'price_changed',
            currentPrice: cCost,
            message: `Price updated to ${cCost.toLocaleString()} N-Coins. Please review and confirm.`,
            wallet,
          };
        }
        if (cCost === 0 && wallet.level < item.requiredLevel && !hasUnlimitedCoins) {
          return {
            ok: false,
            code: 'LEVEL_LOCKED',
            status: 'level_locked',
            message: `Requires Operative Level ${item.requiredLevel}.`,
            wallet,
          };
        }
        if (!hasUnlimitedCoins) {
          if (wallet.credits < cCost) {
            this.lifetimeMetrics.failedTransactionsCount += 1;
            return {
              ok: false,
              code: 'INSUFFICIENT_FUNDS',
              status: 'insufficient_funds',
              message: `Insufficient N-Coins (Requires ${cCost.toLocaleString()} N-Coins).`,
              wallet,
            };
          }
          wallet.credits -= cCost;
          spentCoins = cCost;
        }
      }

      if (pricing.activeOfferCampaign) {
        pricing.activeOfferCampaign.claimsCount += 1;
      }

      wallet.unlockedCosmetics.push(cosmeticId);
      // Level 2 Free Access claims unlock into inventory without forcing auto-equip if equipImmediately is false
      if (equipImmediately && !isFreeClaim) {
        if (item.category !== 'weapon_skin') {
          wallet.equipped[item.category] = cosmeticId;
        }
        if (item.category === 'weapon_skin' && (item.targetWeaponId || targetWeaponId)) {
          wallet.weaponSkinsByWeapon[(item.targetWeaponId || targetWeaponId)!] = cosmeticId;
        } else if (item.category === 'weapon_skin') {
          wallet.equipped.weapon_skin = cosmeticId;
        }
      }
      if (transactionId) {
        wallet.processedTransactions = [...wallet.processedTransactions.slice(-199), transactionId];
      }
      if (isSpecialWeaponSkin) {
        this.lifetimeMetrics.weaponSkinPurchasesCount += 1;
        this.lifetimeMetrics.weaponSkinDiamondsSpent += spentDiamonds;
      }
      this.appendEconomyAuditLog({
        playerId,
        eventType: 'MARKETPLACE_PURCHASE',
        rewardCategory: cosmeticId,
        deltaCoins: -spentCoins,
        deltaDiamonds: -spentDiamonds,
        prevCoins,
        newCoins: wallet.credits,
        prevDiamonds,
        newDiamonds: wallet.diamonds,
        transactionId: transactionId || `buy_${cosmeticId}_${Date.now()}`,
        validationResult: 'accepted',
        reason: `Purchased ${item.name} (${spentCoins} N / ${spentDiamonds} D)`,
      });
      wallet.updatedAt = Date.now();
      this.saveToDisk();

      return {
        ok: true,
        code: 'PURCHASED_AND_EQUIPPED',
        status: 'purchased_and_equipped',
        message: isFreeClaim
          ? `Claimed ${item.name} via Free Access Pass (0 Cost)!`
          : pricing.activeOfferCampaign
          ? `Unlocked ${item.name} via Special Offer (${pricing.discountPercent}% OFF)!`
          : `Unlocked and equipped ${item.name}!`,
        wallet,
      };
    } finally {
      this.activeLocks.delete(playerId);
    }
  }

  /**
   * Authoritative Supply Bundle / Currency Vault purchase.
   * Enforces one-time claim limits on supply crates, prevents reverse N-Coin -> Diamond arbitrage,
   * and guarantees idempotency.
   */
  public purchaseSupplyBundle(opts: {
    playerId: string;
    bundleId: string;
    transactionId?: string;
    accountTier?: 'standard' | 'free_access' | 'unlimited_wallet' | 'creator' | 'owner';
    freeAccessEligible?: boolean;
  }): {
    ok: boolean;
    code:
      | 'PURCHASED'
      | 'IDEMPOTENT_REPLAY'
      | 'INVALID_BUNDLE'
      | 'ALREADY_CLAIMED'
      | 'INSUFFICIENT_FUNDS'
      | 'CONCURRENT_LOCK';
    status: string;
    message: string;
    wallet: ServerPlayerEconomyRecord;
  } {
    const {
      playerId,
      bundleId,
      transactionId,
      accountTier = 'standard',
      freeAccessEligible = true,
    } = opts;
    const wallet = this.getOrCreateWallet(playerId);

    if (this.activeLocks.has(playerId)) {
      return {
        ok: false,
        code: 'CONCURRENT_LOCK',
        status: 'concurrent_lock',
        message: 'Another transaction is currently in progress.',
        wallet,
      };
    }

    this.activeLocks.add(playerId);
    try {
      if (transactionId && wallet.processedTransactions.includes(transactionId)) {
        return {
          ok: true,
          code: 'IDEMPOTENT_REPLAY',
          status: 'idempotent_replay',
          message: 'Bundle transaction already processed.',
          wallet,
        };
      }

      const bundle = MARKETPLACE_SUPPLY_BUNDLES.find((b) => b.id === bundleId);
      if (!bundle) {
        return {
          ok: false,
          code: 'INVALID_BUNDLE',
          status: 'invalid_bundle',
          message: 'Requested supply bundle does not exist.',
          wallet,
        };
      }

      if (bundle.oneTimeOnly && wallet.claimedBundles.includes(bundle.id)) {
        return {
          ok: false,
          code: 'ALREADY_CLAIMED',
          status: 'already_claimed',
          message: `${bundle.name} is a one-time supply drop and has already been claimed on this account.`,
          wallet,
        };
      }

      const isCreatorOrOwner = accountTier === 'creator' || accountTier === 'owner';
      const hasUnlimitedCoins =
        isCreatorOrOwner ||
        accountTier === 'unlimited_wallet' ||
        Boolean(wallet.entitlements?.unlimitedCoins);
      const hasUnlimitedDiamonds =
        isCreatorOrOwner ||
        accountTier === 'unlimited_wallet' ||
        Boolean(wallet.entitlements?.unlimitedDiamonds);
      const isFreeClaim = accountTier === 'free_access' && freeAccessEligible;

      if (!isFreeClaim) {
        if (bundle.costType === 'diamonds') {
          if (!hasUnlimitedDiamonds) {
            if (wallet.diamonds < bundle.costAmount) {
              return {
                ok: false,
                code: 'INSUFFICIENT_FUNDS',
                status: 'insufficient_funds',
                message: `Insufficient Diamonds (Requires ${bundle.costAmount.toLocaleString()} Diamonds).`,
                wallet,
              };
            }
            wallet.diamonds -= bundle.costAmount;
          }
        } else {
          if (!hasUnlimitedCoins) {
            if (wallet.credits < bundle.costAmount) {
              return {
                ok: false,
                code: 'INSUFFICIENT_FUNDS',
                status: 'insufficient_funds',
                message: `Insufficient N-Coins (Requires ${bundle.costAmount.toLocaleString()} N-Coins).`,
                wallet,
              };
            }
            wallet.credits -= bundle.costAmount;
          }
        }
      }

      wallet.credits += Math.max(0, bundle.rewardCoins);
      wallet.diamonds += Math.max(0, bundle.rewardDiamonds);
      wallet.xp += Math.max(0, bundle.rewardXp);
      wallet.level = ProgressionManager.computeLevelFromXp(wallet.xp, 2, wallet.level);

      if (bundle.bonusCosmeticId) {
        if (!wallet.unlockedCosmetics.includes(bundle.bonusCosmeticId)) {
          wallet.unlockedCosmetics.push(bundle.bonusCosmeticId);
        }
        const bonusItem = COSMETIC_CATALOG.find((c) => c.id === bundle.bonusCosmeticId);
        if (bonusItem) {
          wallet.equipped[bonusItem.category] = bonusItem.id;
        }
      }

      if (bundle.bonusSecondaryCosmeticId) {
        if (!wallet.unlockedCosmetics.includes(bundle.bonusSecondaryCosmeticId)) {
          wallet.unlockedCosmetics.push(bundle.bonusSecondaryCosmeticId);
        }
        const bonusSec = COSMETIC_CATALOG.find(
          (c) => c.id === bundle.bonusSecondaryCosmeticId
        );
        if (bonusSec) {
          wallet.equipped[bonusSec.category] = bonusSec.id;
        }
      }

      if (bundle.oneTimeOnly && !wallet.claimedBundles.includes(bundle.id)) {
        wallet.claimedBundles.push(bundle.id);
      }

      if (transactionId) {
        wallet.processedTransactions = [...wallet.processedTransactions.slice(-199), transactionId];
      }
      wallet.updatedAt = Date.now();
      this.saveToDisk();

      return {
        ok: true,
        code: 'PURCHASED',
        status: 'purchased',
        message: `Claimed ${bundle.name}!`,
        wallet,
      };
    } finally {
      this.activeLocks.delete(playerId);
    }
  }

  /**
   * Redeems a 6-digit promotional code with strict server-side rate-limiting,
   * SHA-256 hash lookup, expiration validation, per-account one-time claim,
   * and total campaign claim cap (e.g., first 50 users).
   */
  public redeemPromotionalCode(opts: {
    playerId: string;
    code?: unknown;
    rawCode?: unknown;
    username?: string;
    transactionId?: string;
    clientIp?: string;
  }): {
    ok: boolean;
    code:
      | 'REDEEMED'
      | 'INVALID_FORMAT'
      | 'INVALID_CODE'
      | 'INACTIVE_CODE'
      | 'EXPIRED_CODE'
      | 'ALREADY_REDEEMED'
      | 'CLAIM_LIMIT_REACHED'
      | 'RATE_LIMITED';
    status: string;
    message: string;
    rewards?: {
      coins: number;
      diamonds: number;
      xp: number;
      cosmeticId?: string;
      campaignName: string;
      remainingClaims: number;
    };
    granted?: {
      credits: number;
      diamonds: number;
      xp: number;
      cosmeticId?: string;
    };
    wallet: ServerPlayerEconomyRecord;
  } {
    const { playerId, clientIp = 'local' } = opts;
    const rawCodeVal = opts.code !== undefined ? opts.code : opts.rawCode;
    const wallet = this.getOrCreateWallet(playerId);

    if (
      !this.checkRateLimit(`redeem_ip:${clientIp}`, 12, 60_000) ||
      !this.checkRateLimit(`redeem_pid:${playerId}`, 10, 60_000)
    ) {
      return {
        ok: false,
        code: 'RATE_LIMITED',
        status: 'rate_limited',
        message: 'Too many redemption attempts. Please wait 60 seconds before trying again.',
        wallet,
      };
    }

    const cleanCode = typeof rawCodeVal === 'string' ? rawCodeVal.trim() : '';
    if (!/^\d{6}$/.test(cleanCode)) {
      return {
        ok: false,
        code: 'INVALID_FORMAT',
        status: 'invalid_format',
        message: 'Redeem code must be an exact 6-digit numeric code (e.g. 849204).',
        wallet,
      };
    }

    const targetHash = hashSixDigitCode(cleanCode);
    const campaign = Array.from(this.campaigns.values()).find(
      (c) => c.codeHash === targetHash
    );

    if (!campaign) {
      return {
        ok: false,
        code: 'INVALID_CODE',
        status: 'invalid_code',
        message: 'Invalid 6-digit promotional code. Please check the digits and try again.',
        wallet,
      };
    }

    if (!campaign.active) {
      return {
        ok: false,
        code: 'INACTIVE_CODE',
        status: 'inactive',
        message: 'This promotional campaign has been deactivated by the administrator.',
        wallet,
      };
    }

    if (Date.now() > campaign.expiresAt) {
      return {
        ok: false,
        code: 'EXPIRED_CODE',
        status: 'expired',
        message: 'This promotional code has expired.',
        wallet,
      };
    }

    if (
      campaign.claimedByPlayerIds.includes(playerId) ||
      wallet.redeemedCampaignIds.includes(campaign.id)
    ) {
      return {
        ok: false,
        code: 'ALREADY_REDEEMED',
        status: 'already_claimed',
        message: 'You have already redeemed this promotional code on your account.',
        wallet,
      };
    }

    if (campaign.claimedByPlayerIds.length >= campaign.maxClaims) {
      return {
        ok: false,
        code: 'CLAIM_LIMIT_REACHED',
        status: 'exhausted',
        message: `All ${campaign.maxClaims} available claims for this promotional code have been exhausted.`,
        wallet,
      };
    }

    // Atomic redemption grant
    campaign.claimedByPlayerIds.push(playerId);
    wallet.redeemedCampaignIds.push(campaign.id);
    wallet.credits += Math.max(0, campaign.rewardCoins);
    wallet.diamonds += Math.max(0, campaign.rewardDiamonds);
    wallet.xp += Math.max(0, campaign.rewardXp);
    wallet.level = ProgressionManager.computeLevelFromXp(wallet.xp, 2, wallet.level);

    if (campaign.rewardCosmeticId) {
      if (!wallet.unlockedCosmetics.includes(campaign.rewardCosmeticId)) {
        wallet.unlockedCosmetics.push(campaign.rewardCosmeticId);
      }
      const item = COSMETIC_CATALOG.find((c) => c.id === campaign.rewardCosmeticId);
      if (item) {
        wallet.equipped[item.category] = item.id;
      }
    }

    wallet.updatedAt = Date.now();
    this.redemptionLogs.push({
      id: `red_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      campaignId: campaign.id,
      playerId,
      timestamp: Date.now(),
      rewardCoins: campaign.rewardCoins,
      rewardDiamonds: campaign.rewardDiamonds,
      rewardXp: campaign.rewardXp,
      rewardCosmeticId: campaign.rewardCosmeticId,
    });
    this.saveToDisk();

    const remainingClaims = Math.max(
      0,
      campaign.maxClaims - campaign.claimedByPlayerIds.length
    );

    return {
      ok: true,
      code: 'REDEEMED',
      status: 'redeemed',
      message: `Redeemed "${campaign.name}"! (+${campaign.rewardCoins.toLocaleString()} N-Coins, +${campaign.rewardDiamonds.toLocaleString()} Diamonds, +${campaign.rewardXp} XP)`,
      rewards: {
        coins: campaign.rewardCoins,
        diamonds: campaign.rewardDiamonds,
        xp: campaign.rewardXp,
        cosmeticId: campaign.rewardCosmeticId,
        campaignName: campaign.name,
        remainingClaims,
      },
      granted: {
        credits: campaign.rewardCoins,
        diamonds: campaign.rewardDiamonds,
        xp: campaign.rewardXp,
        cosmeticId: campaign.rewardCosmeticId,
      },
      wallet,
    };
  }

  /**
   * Owner/Admin-only campaign generator.
   * Generates a cryptographically random unique 6-digit code (or uses a custom 6-digit code)
   * with configurable maxClaims (e.g. first 50 users), expiration, and rewards.
   */
  public createPromotionalCampaign(opts: {
    name?: string;
    label?: string;
    customCode?: string;
    customSixDigitCode?: string;
    code?: string;
    rewardCoins?: number;
    grantCredits?: number;
    rewardDiamonds?: number;
    grantDiamonds?: number;
    rewardXp?: number;
    grantXp?: number;
    rewardCosmeticId?: string;
    rewardCosmeticIds?: string[];
    grantCosmeticIds?: string[];
    maxClaims: number;
    expiresInHours?: number | null;
    expiresAtMs?: number | null;
  }): {
    ok: boolean;
    message: string;
    plainCode?: string;
    campaign?: RedeemCampaignRecord;
  } {
    const rawCustom = opts.customCode || opts.customSixDigitCode || opts.code || '';
    let plainCode = rawCustom ? rawCustom.trim() : '';
    if (plainCode) {
      if (!/^\d{6}$/.test(plainCode)) {
        return {
          ok: false,
          message: 'Custom promotional code must be exactly 6 numeric digits.',
        };
      }
      const existingHash = hashSixDigitCode(plainCode);
      if (Array.from(this.campaigns.values()).some((c) => c.codeHash === existingHash)) {
        return {
          ok: false,
          message: 'A campaign with this 6-digit code already exists.',
        };
      }
    } else {
      for (let attempt = 0; attempt < 50; attempt++) {
        const candidate = String(crypto.randomInt(100000, 1000000));
        const h = hashSixDigitCode(candidate);
        if (!Array.from(this.campaigns.values()).some((c) => c.codeHash === h)) {
          plainCode = candidate;
          break;
        }
      }
    }

    if (!plainCode) {
      return { ok: false, message: 'Failed to generate unique 6-digit code.' };
    }

    const now = Date.now();
    const hours = Math.max(1, Math.min(8760, Number(opts.expiresInHours) || 168));
    const maxClaims = Math.max(1, Math.min(10000, Math.floor(Number(opts.maxClaims) || 50)));
    const rewardCoins = Math.max(
      0,
      Math.min(250000, Math.floor(Number(opts.rewardCoins ?? opts.grantCredits) || 0))
    );
    const rewardDiamonds = Math.max(
      0,
      Math.min(250000, Math.floor(Number(opts.rewardDiamonds ?? opts.grantDiamonds) || 0))
    );
    const rewardXp = Math.max(
      0,
      Math.min(50000, Math.floor(Number(opts.rewardXp ?? opts.grantXp) || 0))
    );
    const cosmeticCandidate =
      opts.rewardCosmeticId ||
      (Array.isArray(opts.grantCosmeticIds) ? opts.grantCosmeticIds[0] : undefined);

    const campaign: RedeemCampaignRecord = {
      id: `camp_${now}_${crypto.randomBytes(3).toString('hex')}`,
      name: (opts.name || opts.label || 'LIMITED TACTICAL DROP').trim().slice(0, 64),
      codeHash: hashSixDigitCode(plainCode),
      codePreview: `${plainCode.slice(0, 2)}••${plainCode.slice(4, 6)}`,
      rewardCoins,
      rewardDiamonds,
      rewardXp,
      rewardCosmeticId:
        cosmeticCandidate &&
        COSMETIC_CATALOG.some((c) => c.id === cosmeticCandidate)
          ? cosmeticCandidate
          : undefined,
      maxClaims,
      claimedByPlayerIds: [],
      createdAt: now,
      expiresAt:
        typeof opts.expiresAtMs === 'number' && opts.expiresAtMs > now
          ? opts.expiresAtMs
          : now + hours * 3600 * 1000,
      active: true,
    };

    this.campaigns.set(campaign.id, campaign);
    this.saveToDisk();

    return {
      ok: true,
      message: `Created 6-digit campaign "${campaign.name}" (Max ${maxClaims} claims).`,
      plainCode,
      campaign,
    };
  }

  public setCampaignActive(campaignId: string, active: boolean): boolean {
    const camp = this.campaigns.get(campaignId);
    if (!camp) return false;
    camp.active = Boolean(active);
    this.saveToDisk();
    return true;
  }

  public resetPlayerProgression(playerId: string): ServerPlayerEconomyRecord {
    const wallet = this.getOrCreateWallet(playerId);
    wallet.xp = 0;
    wallet.level = 1;
    wallet.updatedAt = Date.now();
    this.saveToDisk();
    return wallet;
  }

  public listCampaignsForAdmin(): Array<
    Omit<RedeemCampaignRecord, 'codeHash'> & { claimCount: number }
  > {
    return Array.from(this.campaigns.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((c) => ({
        id: c.id,
        name: c.name,
        codePreview: c.codePreview,
        rewardCoins: c.rewardCoins,
        rewardDiamonds: c.rewardDiamonds,
        rewardXp: c.rewardXp,
        rewardCosmeticId: c.rewardCosmeticId,
        maxClaims: c.maxClaims,
        claimedByPlayerIds: c.claimedByPlayerIds,
        claimCount: c.claimedByPlayerIds.length,
        createdAt: c.createdAt,
        expiresAt: c.expiresAt,
        active: c.active,
      }));
  }

  // =========================================================================
  // PHASE A — SERVER-AUTHORITATIVE 3-ENVIRONMENT COMBAT REWARD ENGINE
  // =========================================================================

  public getCurrencyRatioConfig(): CurrencyRatioConfig {
    return structuredClone(this.currencyRatioConfig);
  }

  public updateCurrencyRatioConfig(
    nextConfig: Partial<CurrencyRatioConfig>,
    updatedBy: string
  ): { ok: boolean; message: string; config: CurrencyRatioConfig } {
    const normalized: CurrencyRatioConfig = {
      baseOrdinaryCoins: Math.floor(
        Number(nextConfig.baseOrdinaryCoins ?? this.currencyRatioConfig.baseOrdinaryCoins)
      ),
      baseOrdinaryDiamonds: Math.floor(
        Number(nextConfig.baseOrdinaryDiamonds ?? this.currencyRatioConfig.baseOrdinaryDiamonds)
      ),
      updatedAt: Date.now(),
      updatedBy: updatedBy || 'Owner',
    };
    const check = validateCurrencyRatioConfig(normalized);
    if (!check.ok) {
      return {
        ok: false,
        message: check.errors.join(' '),
        config: this.getCurrencyRatioConfig(),
      };
    }
    this.currencyRatioConfig = normalized;
    this.appendEconomyAuditLog({
      playerId: updatedBy || 'Owner',
      eventType: 'OWNER_REWARD_CONFIG_UPDATE',
      rewardCategory: 'currency_ratio_config',
      deltaCoins: normalized.baseOrdinaryCoins,
      deltaDiamonds: normalized.baseOrdinaryDiamonds,
      prevCoins: 0,
      newCoins: normalized.baseOrdinaryCoins,
      prevDiamonds: 0,
      newDiamonds: normalized.baseOrdinaryDiamonds,
      transactionId: `ratio_${Date.now()}`,
      validationResult: 'accepted',
      reason: `Owner updated ordinary currency value anchor to ${normalized.baseOrdinaryCoins} N-Coins = ${normalized.baseOrdinaryDiamonds} Diamonds.`,
    });
    this.saveToDisk();
    return {
      ok: true,
      message: `Currency anchor saved: ${normalized.baseOrdinaryCoins.toLocaleString()} N-Coins = ${normalized.baseOrdinaryDiamonds.toLocaleString()} Diamonds.`,
      config: this.getCurrencyRatioConfig(),
    };
  }

  public getRewardConfig(): EconomyRewardConfig {
    return structuredClone(this.rewardConfig);
  }

  public updateRewardConfig(
    nextConfig: EconomyRewardConfig,
    updatedBy: string
  ): { ok: boolean; message: string; config: EconomyRewardConfig } {
    const normalized: EconomyRewardConfig = {
      training: {
        normalKillCoins: Math.floor(Number(nextConfig.training?.normalKillCoins ?? 0)),
        normalKillDiamonds: 0,
        headshotKillCoins: Math.floor(Number(nextConfig.training?.headshotKillCoins ?? 10)),
        headshotKillDiamonds: 0,
      },
      normalBot: {
        baseKillCoins: Math.floor(Number(nextConfig.normalBot?.baseKillCoins ?? 10)),
        headshotBonusCoins: Math.floor(Number(nextConfig.normalBot?.headshotBonusCoins ?? 50)),
        headshotBonusDiamonds: Math.floor(Number(nextConfig.normalBot?.headshotBonusDiamonds ?? 5)),
        headshotCoinChancePct: Number(nextConfig.normalBot?.headshotCoinChancePct ?? 75),
        headshotDiamondChancePct: Number(nextConfig.normalBot?.headshotDiamondChancePct ?? 25),
      },
      expertBot: {
        baseKillCoins: Math.floor(Number(nextConfig.expertBot?.baseKillCoins ?? 100)),
        headshotBonusCoins: Math.floor(Number(nextConfig.expertBot?.headshotBonusCoins ?? 100)),
        headshotBonusDiamonds: Math.floor(Number(nextConfig.expertBot?.headshotBonusDiamonds ?? 10)),
        headshotCoinChancePct: Number(nextConfig.expertBot?.headshotCoinChancePct ?? 75),
        headshotDiamondChancePct: Number(nextConfig.expertBot?.headshotDiamondChancePct ?? 25),
      },
      dailyLimits: {
        aiMatchMaxCoinsPerDay: Math.floor(
          Number(nextConfig.dailyLimits?.aiMatchMaxCoinsPerDay ?? 12_000)
        ),
        aiMatchMaxDiamondsPerDay: Math.floor(
          Number(nextConfig.dailyLimits?.aiMatchMaxDiamondsPerDay ?? 250)
        ),
        trainingMaxCoinsPerDay: Math.floor(
          Number(nextConfig.dailyLimits?.trainingMaxCoinsPerDay ?? 1_500)
        ),
      },
      antiFarming: {
        minKillIntervalMs: Math.max(
          100,
          Math.floor(Number(nextConfig.antiFarming?.minKillIntervalMs ?? 350))
        ),
        maxRewardsPerMinute: Math.max(
          5,
          Math.floor(Number(nextConfig.antiFarming?.maxRewardsPerMinute ?? 45))
        ),
      },
      updatedAt: Date.now(),
      updatedBy: updatedBy || 'Owner',
    };

    const validation = validateEconomyRewardConfig(normalized);
    if (!validation.ok) {
      return {
        ok: false,
        message: validation.message || 'Invalid economy reward configuration.',
        config: this.getRewardConfig(),
      };
    }

    this.rewardConfig = normalized;
    this.appendEconomyAuditLog({
      playerId: updatedBy || 'Owner',
      eventType: 'OWNER_REWARD_CONFIG_UPDATE',
      rewardCategory: 'reward_config',
      deltaCoins: 0,
      deltaDiamonds: 0,
      prevCoins: 0,
      newCoins: 0,
      prevDiamonds: 0,
      newDiamonds: 0,
      transactionId: `cfg_${Date.now()}`,
      validationResult: 'accepted',
      reason: `Updated reward config (Training HS=${normalized.training.headshotKillCoins}N, Normal=${normalized.normalBot.baseKillCoins}N, Expert=${normalized.expertBot.baseKillCoins}N)`,
    });
    this.saveToDisk();
    return {
      ok: true,
      message: 'Economy reward configuration saved and live across all match servers.',
      config: this.getRewardConfig(),
    };
  }

  public startTrainingSession(playerId: string): {
    sessionId: string;
    playerId: string;
    createdAt: number;
  } {
    const now = Date.now();
    // Prune stale sessions older than 6 hours
    if (this.activeTrainingSessions.size > 500) {
      for (const [sid, s] of this.activeTrainingSessions.entries()) {
        if (now - s.lastSeenAt > 6 * 3600 * 1000) {
          this.activeTrainingSessions.delete(sid);
        }
      }
    }
    const sessionId = `tr_${now}_${crypto.randomBytes(6).toString('hex')}`;
    this.activeTrainingSessions.set(sessionId, {
      sessionId,
      playerId,
      createdAt: now,
      lastSeenAt: now,
      rewardedSpawns: new Set<string>(),
    });
    return { sessionId, playerId, createdAt: now };
  }

  public reportTrainingElimination(opts: {
    playerId: string;
    sessionId: string;
    botSpawnId: string;
    killEventId: string;
    isHeadshot: boolean;
  }) {
    const sess = this.activeTrainingSessions.get(opts.sessionId);
    if (!sess || sess.playerId !== opts.playerId) {
      this.lifetimeMetrics.suspiciousFlagsCount += 1;
      const wallet = this.getOrCreateWallet(opts.playerId);
      this.appendEconomyAuditLog({
        playerId: opts.playerId,
        eventType: 'SUSPICIOUS_FARMING_FLAG',
        matchId: opts.sessionId,
        botDifficulty: 'none',
        killType: opts.isHeadshot ? 'headshot' : 'body',
        rewardEnvironment: 'training',
        rewardCategory: 'training_session_invalid',
        deltaCoins: 0,
        deltaDiamonds: 0,
        prevCoins: wallet.credits,
        newCoins: wallet.credits,
        prevDiamonds: wallet.diamonds,
        newDiamonds: wallet.diamonds,
        transactionId: opts.killEventId || `tr_bad_${Date.now()}`,
        validationResult: 'flagged',
        reason: 'Invalid or mismatched Training Range session token.',
      });
      return {
        ok: false,
        status: 'invalid_session' as const,
        message: 'Invalid Training Range session.',
        coinsGranted: 0,
        diamondsGranted: 0,
        baseCoins: 0,
        bonusType: 'none' as HeadshotBonusOutcome,
        bonusCoins: 0,
        bonusDiamonds: 0,
        dailyLimitReached: false,
        wallet,
      };
    }

    sess.lastSeenAt = Date.now();
    if (sess.rewardedSpawns.has(opts.botSpawnId)) {
      const wallet = this.getOrCreateWallet(opts.playerId);
      return {
        ok: false,
        status: 'duplicate_event' as const,
        message: 'Bot spawn already rewarded.',
        coinsGranted: 0,
        diamondsGranted: 0,
        baseCoins: 0,
        bonusType: 'none' as HeadshotBonusOutcome,
        bonusCoins: 0,
        bonusDiamonds: 0,
        dailyLimitReached: false,
        wallet,
      };
    }
    sess.rewardedSpawns.add(opts.botSpawnId);
    if (sess.rewardedSpawns.size > 1000) {
      const first = sess.rewardedSpawns.values().next().value;
      if (first) sess.rewardedSpawns.delete(first);
    }

    return this.processEliminationReward({
      playerId: opts.playerId,
      matchId: opts.sessionId,
      environment: 'training',
      botDifficulty: 'easy',
      isHeadshot: opts.isHeadshot,
      botSpawnId: opts.botSpawnId,
      killEventId: opts.killEventId,
      victimIsBot: true,
    });
  }

  /**
   * Authoritative elimination reward engine enforcing the 3 distinct environments:
   *  1. Training Range: body = 0N/0D, headshot = +10N / 0D (Diamonds permanently disabled).
   *  2. Normal Bot Match: +10N guaranteed; headshot rolls ONCE (75% +50N | 25% +5D).
   *  3. Expert Bot Match (validated against server-known botDifficulty === 'expert'):
   *     +100N guaranteed; headshot rolls ONCE (75% +100N | 25% +10D).
   */
  public processEliminationReward(opts: {
    playerId: string;
    matchId: string;
    environment: RewardEnvironment;
    botDifficulty?: BotDifficulty;
    isHeadshot: boolean;
    botSpawnId: string;
    killEventId: string;
    victimIsBot: boolean;
    skipRateLimitForBatchTest?: boolean;
    rngRoll01?: number;
  }): {
    ok: boolean;
    status:
      | 'rewarded'
      | 'zero_reward'
      | 'duplicate_event'
      | 'daily_limit_reached'
      | 'rate_limited'
      | 'difficulty_mismatch';
    message: string;
    environment: RewardEnvironment;
    coinsGranted: number;
    diamondsGranted: number;
    baseCoins: number;
    bonusType: HeadshotBonusOutcome;
    bonusCoins: number;
    bonusDiamonds: number;
    isExpert: boolean;
    dailyLimitReached: boolean;
    transactionId: string;
    wallet: ServerPlayerEconomyRecord;
  } {
    const wallet = this.getOrCreateWallet(opts.playerId);
    const now = Date.now();
    const txId = `rew_${opts.matchId}_${opts.killEventId}`;
    const dedupEventKey = `${opts.matchId}:evt:${opts.killEventId}`;
    const dedupSpawnKey = `${opts.matchId}:spawn:${opts.botSpawnId}`;

    // 1. Server-side difficulty spoofing defense: Expert rewards REQUIRE server-verified 'expert' bot
    if (opts.environment === 'expert_bot' && opts.botDifficulty !== 'expert') {
      this.lifetimeMetrics.suspiciousFlagsCount += 1;
      this.appendEconomyAuditLog({
        playerId: opts.playerId,
        eventType: 'SUSPICIOUS_FARMING_FLAG',
        matchId: opts.matchId,
        botDifficulty: opts.botDifficulty || 'none',
        killType: opts.isHeadshot ? 'headshot' : 'body',
        rewardEnvironment: opts.environment,
        rewardCategory: 'difficulty_spoof_rejected',
        deltaCoins: 0,
        deltaDiamonds: 0,
        prevCoins: wallet.credits,
        newCoins: wallet.credits,
        prevDiamonds: wallet.diamonds,
        newDiamonds: wallet.diamonds,
        transactionId: txId,
        validationResult: 'flagged',
        reason: `Rejected Expert Bot reward claim for non-Expert difficulty (${opts.botDifficulty || 'unknown'}).`,
      });
      this.saveToDisk();
      return {
        ok: false,
        status: 'difficulty_mismatch',
        message: 'Server rejected Expert reward: victim bot difficulty is not Expert.',
        environment: opts.environment,
        coinsGranted: 0,
        diamondsGranted: 0,
        baseCoins: 0,
        bonusType: 'none',
        bonusCoins: 0,
        bonusDiamonds: 0,
        isExpert: false,
        dailyLimitReached: false,
        transactionId: txId,
        wallet,
      };
    }

    // 2. Duplicate kill / duplicate bot spawn protection
    if (
      this.processedKillRewardKeys.has(dedupEventKey) ||
      this.processedKillRewardKeys.has(dedupSpawnKey)
    ) {
      return {
        ok: false,
        status: 'duplicate_event',
        message: 'Duplicate elimination event rejected.',
        environment: opts.environment,
        coinsGranted: 0,
        diamondsGranted: 0,
        baseCoins: 0,
        bonusType: 'none',
        bonusCoins: 0,
        bonusDiamonds: 0,
        isExpert: opts.environment === 'expert_bot',
        dailyLimitReached: false,
        transactionId: txId,
        wallet,
      };
    }

    // 3. Anti-farming rate limit & burst detector
    if (!opts.skipRateLimitForBatchTest) {
      const lastTs = this.lastKillRewardTimeByPlayer.get(opts.playerId) || 0;
      const win = (this.killRewardWindowByPlayer.get(opts.playerId) || []).filter(
        (t) => now - t < 60_000
      );
      if (
        (lastTs > 0 && now - lastTs < this.rewardConfig.antiFarming.minKillIntervalMs) ||
        win.length >= this.rewardConfig.antiFarming.maxRewardsPerMinute
      ) {
        this.lifetimeMetrics.suspiciousFlagsCount += 1;
        this.appendEconomyAuditLog({
          playerId: opts.playerId,
          eventType: 'SUSPICIOUS_FARMING_FLAG',
          matchId: opts.matchId,
          botDifficulty: opts.botDifficulty || 'none',
          killType: opts.isHeadshot ? 'headshot' : 'body',
          rewardEnvironment: opts.environment,
          rewardCategory: 'anti_farming_rate_limit',
          deltaCoins: 0,
          deltaDiamonds: 0,
          prevCoins: wallet.credits,
          newCoins: wallet.credits,
          prevDiamonds: wallet.diamonds,
          newDiamonds: wallet.diamonds,
          transactionId: txId,
          validationResult: 'flagged',
          reason: `Rapid kill reward burst detected (${win.length}/min, delta=${now - lastTs}ms).`,
        });
        return {
          ok: false,
          status: 'rate_limited',
          message: 'Elimination reward rate limit triggered.',
          environment: opts.environment,
          coinsGranted: 0,
          diamondsGranted: 0,
          baseCoins: 0,
          bonusType: 'none',
          bonusCoins: 0,
          bonusDiamonds: 0,
          isExpert: opts.environment === 'expert_bot',
          dailyLimitReached: false,
          transactionId: txId,
          wallet,
        };
      }
      win.push(now);
      this.killRewardWindowByPlayer.set(opts.playerId, win);
      this.lastKillRewardTimeByPlayer.set(opts.playerId, now);
    }

    this.processedKillRewardKeys.add(dedupEventKey);
    this.processedKillRewardKeys.add(dedupSpawnKey);
    if (this.processedKillRewardKeys.size > 12_000) {
      const iterator = this.processedKillRewardKeys.values();
      for (let i = 0; i < 2000; i++) {
        const nextVal = iterator.next().value;
        if (!nextVal) break;
        this.processedKillRewardKeys.delete(nextVal);
      }
    }

    const prevCoins = wallet.credits;
    const prevDiamonds = wallet.diamonds;
    let baseCoins = 0;
    let bonusCoins = 0;
    let bonusDiamonds = 0;
    let bonusType: HeadshotBonusOutcome = 'none';
    const isExpert = opts.environment === 'expert_bot' && opts.botDifficulty === 'expert';

    const rollPct =
      typeof opts.rngRoll01 === 'number' && Number.isFinite(opts.rngRoll01)
        ? Math.max(0, Math.min(0.999999, opts.rngRoll01)) * 100
        : (crypto.randomInt(0, 100_000) / 100_000) * 100;

    if (opts.environment === 'training') {
      if (opts.isHeadshot) {
        baseCoins = Math.max(0, this.rewardConfig.training.headshotKillCoins);
      } else {
        baseCoins = Math.max(0, this.rewardConfig.training.normalKillCoins);
      }
      // Diamonds are permanently disabled in Training Range
      bonusCoins = 0;
      bonusDiamonds = 0;
      bonusType = 'none';
    } else if (isExpert) {
      baseCoins = Math.max(0, this.rewardConfig.expertBot.baseKillCoins);
      if (opts.isHeadshot) {
        if (rollPct < this.rewardConfig.expertBot.headshotCoinChancePct) {
          bonusType = 'bonus_coins';
          bonusCoins = Math.max(0, this.rewardConfig.expertBot.headshotBonusCoins);
        } else {
          bonusType = 'rare_diamonds';
          bonusDiamonds = Math.max(0, this.rewardConfig.expertBot.headshotBonusDiamonds);
        }
      }
    } else {
      // Normal Bot Match or Live Match standard elimination
      baseCoins = Math.max(0, this.rewardConfig.normalBot.baseKillCoins);
      if (opts.isHeadshot) {
        if (rollPct < this.rewardConfig.normalBot.headshotCoinChancePct) {
          bonusType = 'bonus_coins';
          bonusCoins = Math.max(0, this.rewardConfig.normalBot.headshotBonusCoins);
        } else {
          bonusType = 'rare_diamonds';
          bonusDiamonds = Math.max(0, this.rewardConfig.normalBot.headshotBonusDiamonds);
        }
      }
    }

    let coinsToGrant = baseCoins + bonusCoins;
    let diamondsToGrant = bonusDiamonds;
    let dailyLimitReached = false;

    // 4. Enforce Owner-configurable daily limits for Training & AI Bot matches
    const dayKey = `${opts.playerId}:${getUtcDateKey(now)}`;
    const usage = this.dailyRewardUsage.get(dayKey) || {
      aiCoins: 0,
      aiDiamonds: 0,
      trainingCoins: 0,
      updatedAt: now,
    };

    if (opts.environment === 'training') {
      const remaining = Math.max(
        0,
        this.rewardConfig.dailyLimits.trainingMaxCoinsPerDay - usage.trainingCoins
      );
      if (coinsToGrant > remaining) {
        coinsToGrant = remaining;
        dailyLimitReached = true;
      }
      usage.trainingCoins += coinsToGrant;
    } else if (opts.victimIsBot) {
      const remCoins = Math.max(
        0,
        this.rewardConfig.dailyLimits.aiMatchMaxCoinsPerDay - usage.aiCoins
      );
      const remDiamonds = Math.max(
        0,
        this.rewardConfig.dailyLimits.aiMatchMaxDiamondsPerDay - usage.aiDiamonds
      );
      if (coinsToGrant > remCoins) {
        coinsToGrant = remCoins;
        dailyLimitReached = true;
      }
      if (diamondsToGrant > remDiamonds) {
        diamondsToGrant = remDiamonds;
        dailyLimitReached = true;
      }
      usage.aiCoins += coinsToGrant;
      usage.aiDiamonds += diamondsToGrant;
    }
    usage.updatedAt = now;
    this.dailyRewardUsage.set(dayKey, usage);

    // Zero-reward normal body kill in Training Range
    if (coinsToGrant === 0 && diamondsToGrant === 0) {
      if (opts.environment === 'training' && !opts.isHeadshot) {
        this.lifetimeMetrics.trainingBodyKillsZeroReward += 1;
      }
      this.appendEconomyAuditLog({
        playerId: opts.playerId,
        eventType:
          opts.environment === 'training' ? 'TRAINING_HEADSHOT_REWARD' : 'ELIMINATION_REWARD',
        matchId: opts.matchId,
        botDifficulty: opts.botDifficulty || 'none',
        killType: opts.isHeadshot ? 'headshot' : 'body',
        rewardEnvironment: opts.environment,
        rewardCategory: dailyLimitReached ? 'daily_limit_capped' : 'zero_reward_body_kill',
        deltaCoins: 0,
        deltaDiamonds: 0,
        prevCoins,
        newCoins: wallet.credits,
        prevDiamonds,
        newDiamonds: wallet.diamonds,
        transactionId: txId,
        validationResult: dailyLimitReached ? 'capped' : 'accepted',
        reason: dailyLimitReached
          ? 'Daily AI/Training reward limit reached.'
          : 'Training Range body-shot elimination awards 0 N-Coins and 0 Diamonds.',
      });
      return {
        ok: true,
        status: dailyLimitReached ? 'daily_limit_reached' : 'zero_reward',
        message: dailyLimitReached
          ? 'Daily reward cap reached.'
          : 'Training Range body-shot elimination awards 0 N-Coins and 0 Diamonds.',
        environment: opts.environment,
        coinsGranted: 0,
        diamondsGranted: 0,
        baseCoins: 0,
        bonusType: 'none',
        bonusCoins: 0,
        bonusDiamonds: 0,
        isExpert,
        dailyLimitReached,
        transactionId: txId,
        wallet,
      };
    }

    // Atomic wallet update
    wallet.credits += coinsToGrant;
    wallet.diamonds += diamondsToGrant;
    wallet.xp += opts.isHeadshot ? 65 : 45;
    wallet.level = ProgressionManager.computeLevelFromXp(wallet.xp, 2, wallet.level);
    wallet.updatedAt = now;

    // Update lifetime overview telemetry
    this.lifetimeMetrics.totalCoinsIssued += coinsToGrant;
    this.lifetimeMetrics.totalDiamondsIssued += diamondsToGrant;
    if (opts.environment === 'training') {
      this.lifetimeMetrics.trainingHeadshotCoinsIssued += coinsToGrant;
      this.lifetimeMetrics.trainingHeadshotsRewarded += 1;
    } else if (isExpert) {
      this.lifetimeMetrics.expertBotCoinsIssued += coinsToGrant;
      this.lifetimeMetrics.expertBotDiamondsIssued += diamondsToGrant;
      this.lifetimeMetrics.expertBotKillsRewarded += 1;
      if (opts.isHeadshot) this.lifetimeMetrics.expertBotHeadshotsRewarded += 1;
    } else {
      this.lifetimeMetrics.normalBotCoinsIssued += coinsToGrant;
      this.lifetimeMetrics.normalBotDiamondsIssued += diamondsToGrant;
      this.lifetimeMetrics.normalBotKillsRewarded += 1;
      if (opts.isHeadshot) this.lifetimeMetrics.normalBotHeadshotsRewarded += 1;
    }

    this.appendEconomyAuditLog({
      playerId: opts.playerId,
      eventType:
        opts.environment === 'training' ? 'TRAINING_HEADSHOT_REWARD' : 'ELIMINATION_REWARD',
      matchId: opts.matchId,
      botDifficulty: opts.botDifficulty || 'none',
      killType: opts.isHeadshot ? 'headshot' : 'body',
      rewardEnvironment: opts.environment,
      rewardCategory:
        bonusType === 'rare_diamonds'
          ? 'rare_diamond_headshot_drop'
          : bonusType === 'bonus_coins'
            ? 'headshot_coin_bonus'
            : opts.environment === 'training'
              ? 'training_headshot'
              : 'base_elimination',
      deltaCoins: coinsToGrant,
      deltaDiamonds: diamondsToGrant,
      prevCoins,
      newCoins: wallet.credits,
      prevDiamonds,
      newDiamonds: wallet.diamonds,
      transactionId: txId,
      validationResult: dailyLimitReached ? 'capped' : 'accepted',
      reason: `${opts.environment} ${opts.isHeadshot ? 'HEADSHOT' : 'KILL'} -> +${coinsToGrant} N-Coins${diamondsToGrant > 0 ? `, +${diamondsToGrant} Diamonds` : ''}`,
    });

    if (!opts.skipRateLimitForBatchTest) {
      this.saveToDisk();
    }

    return {
      ok: true,
      status: 'rewarded',
      message: `Rewarded +${coinsToGrant} N-Coins${diamondsToGrant > 0 ? ` and +${diamondsToGrant} Diamonds` : ''}.`,
      environment: opts.environment,
      coinsGranted: coinsToGrant,
      diamondsGranted: diamondsToGrant,
      baseCoins: Math.min(baseCoins, coinsToGrant),
      bonusType:
        bonusType === 'rare_diamonds' && diamondsToGrant === 0
          ? 'none'
          : bonusType,
      bonusCoins: Math.max(0, coinsToGrant - Math.min(baseCoins, coinsToGrant)),
      bonusDiamonds: diamondsToGrant,
      isExpert,
      dailyLimitReached,
      transactionId: txId,
      wallet,
    };
  }

  // =========================================================================
  // PHASE C — FIRST 100 PLAYERS LAUNCH CAMPAIGN ("OPERATION ZERO — FOUNDERS 100")
  // =========================================================================

  public markAccountFounders100Eligible(playerId: string): void {
    if (!playerId) return;
    if (!this.founders100.active) return;
    if (!this.founders100.eligiblePlayerIds.includes(playerId)) {
      this.founders100.eligiblePlayerIds.push(playerId);
      this.saveToDisk();
    }
  }

  public getFounders100Status(playerId?: string | null): Founders100StatusPayload {
    const claimedCount = this.founders100.claims.length;
    const maxSlots = this.founders100.maxSlots || FOUNDERS_100_MAX_SLOTS;
    const remainingSlots = Math.max(0, maxSlots - claimedCount);
    const existingClaim = playerId
      ? this.founders100.claims.find((c) => c.playerId === playerId)
      : undefined;

    let eligible = false;
    let ineligibleReason: string | undefined;

    if (!playerId) {
      ineligibleReason = 'Sign in or register a new account to check Founders 100 eligibility.';
    } else if (existingClaim) {
      eligible = false;
    } else if (!this.founders100.active) {
      ineligibleReason = 'The Founders 100 Launch Campaign is currently inactive.';
    } else if (remainingSlots <= 0) {
      ineligibleReason = 'All 100 Founders slots have been claimed.';
    } else if (!this.founders100.eligiblePlayerIds.includes(playerId)) {
      ineligibleReason =
        'Reserved exclusively for the first 100 eligible first-time new accounts registered during the Founders 100 launch campaign.';
    } else {
      eligible = true;
    }

    return {
      active: this.founders100.active,
      totalSlots: maxSlots,
      claimedCount,
      remainingSlots,
      eligible,
      alreadyClaimed: Boolean(existingClaim),
      ineligibleReason,
      claimRecord: existingClaim,
      eligibilityDisclosure:
        'Tracked server-side across the first 100 eligible first-time registered OPERATION ZERO accounts (web browsers cannot verify external app-store download counts).',
    };
  }

  public claimFounders100Reward(opts: {
    playerId: string;
    username: string;
    transactionId?: string;
  }): {
    ok: boolean;
    status:
      | 'claimed'
      | 'already_claimed'
      | 'sold_out'
      | 'not_eligible'
      | 'inactive'
      | 'concurrent_lock';
    message: string;
    claimRecord?: Founders100ClaimRecord;
    campaignStatus: Founders100StatusPayload;
    wallet: ServerPlayerEconomyRecord;
  } {
    const { playerId, username } = opts;
    const wallet = this.getOrCreateWallet(playerId);

    if (this.activeLocks.has(playerId)) {
      return {
        ok: false,
        status: 'concurrent_lock',
        message: 'Another reward claim is currently in progress.',
        campaignStatus: this.getFounders100Status(playerId),
        wallet,
      };
    }

    this.activeLocks.add(playerId);
    try {
      const existing = this.founders100.claims.find((c) => c.playerId === playerId);
      if (existing || wallet.founders100Claimed) {
        return {
          ok: false,
          status: 'already_claimed',
          message: 'Your account has already claimed the Founders 100 Launch Reward.',
          claimRecord: existing,
          campaignStatus: this.getFounders100Status(playerId),
          wallet,
        };
      }

      if (!this.founders100.active) {
        return {
          ok: false,
          status: 'inactive',
          message: 'Founders 100 Launch Campaign is not active.',
          campaignStatus: this.getFounders100Status(playerId),
          wallet,
        };
      }

      if (!this.founders100.eligiblePlayerIds.includes(playerId)) {
        return {
          ok: false,
          status: 'not_eligible',
          message:
            'Only newly registered first-time accounts created during the Founders 100 launch window are eligible.',
          campaignStatus: this.getFounders100Status(playerId),
          wallet,
        };
      }

      const maxSlots = this.founders100.maxSlots || FOUNDERS_100_MAX_SLOTS;
      if (this.founders100.claims.length >= maxSlots) {
        return {
          ok: false,
          status: 'sold_out',
          message: 'All 100 Founders slots have already been claimed.',
          campaignStatus: this.getFounders100Status(playerId),
          wallet,
        };
      }

      // Select exactly 5 server-random weapons — strictly 1 from each of the 5 required categories
      const grantedWeapons: Founders100GrantedWeapon[] = [];
      for (const catSpec of FOUNDERS_100_CATEGORIES) {
        const pool = getWeaponsForFoundersCategory(catSpec.weaponCategory);
        if (pool.length === 0) {
          throw new Error(`No weapons found for Founders 100 category: ${catSpec.weaponCategory}`);
        }
        const chosenWeaponId = pool[crypto.randomInt(0, pool.length)];
        const weaponDef = WEAPONS[chosenWeaponId];
        const specialSkin = COSMETIC_CATALOG.find(
          (c) =>
            c.category === 'weapon_skin' &&
            c.rarity === 'ultra_legendary' &&
            c.targetWeaponId === chosenWeaponId
        );
        const skinId = specialSkin?.id || 'wrap_factory_slate';
        const skinName = specialSkin?.name || `${weaponDef.name} — Factory Standard`;

        if (specialSkin && !wallet.unlockedCosmetics.includes(specialSkin.id)) {
          wallet.unlockedCosmetics.push(specialSkin.id);
        }
        if (specialSkin) {
          wallet.weaponSkinsByWeapon[chosenWeaponId] = specialSkin.id;
        }

        grantedWeapons.push({
          slotKey: catSpec.slotKey,
          categoryLabel: catSpec.displayLabel,
          weaponId: chosenWeaponId,
          weaponName: weaponDef.name,
          skinId,
          skinName,
        });
      }

      const founderNumber = this.founders100.claims.length + 1;
      const txId = opts.transactionId || `f100_${founderNumber}_${Date.now()}`;
      const record: Founders100ClaimRecord = {
        playerId,
        username: username || playerId,
        founderNumber,
        claimedAt: Date.now(),
        transactionId: txId,
        weapons: grantedWeapons,
      };

      this.founders100.claims.push(record);
      wallet.founders100Claimed = true;
      wallet.founderNumber = founderNumber;
      wallet.badges = Array.from(new Set([...(wallet.badges || []), 'founders_100']));
      wallet.updatedAt = Date.now();

      this.appendEconomyAuditLog({
        playerId,
        eventType: 'FOUNDERS_100_CLAIM',
        rewardCategory: `founder_#${founderNumber}`,
        deltaCoins: 0,
        deltaDiamonds: 0,
        prevCoins: wallet.credits,
        newCoins: wallet.credits,
        prevDiamonds: wallet.diamonds,
        newDiamonds: wallet.diamonds,
        transactionId: txId,
        validationResult: 'accepted',
        reason: `Founder #${founderNumber}/100 claimed 5 category weapons: ${grantedWeapons.map((w) => `${w.categoryLabel}=${w.weaponId}`).join(', ')}`,
      });
      this.saveToDisk();

      return {
        ok: true,
        status: 'claimed',
        message: `WELCOME TO THE FIRST 100 OPERATIVES! Founder #${founderNumber} unlocked 5 custom weapons across all 5 tactical categories.`,
        claimRecord: record,
        campaignStatus: this.getFounders100Status(playerId),
        wallet,
      };
    } finally {
      this.activeLocks.delete(playerId);
    }
  }

  // =========================================================================
  // PHASE F & G — REAL 3D SUPPLY CRATES & FIVE-WEAPON VAULT
  // =========================================================================

  public listSupplyCrates(includeInactive = false): SupplyCrateDefinition[] {
    const now = Date.now();
    return Array.from(this.supplyCrates.values())
      .filter((c) => {
        if (includeInactive) return true;
        if (!c.active || c.ended) return false;
        if (c.endsAtMs && now > c.endsAtMs) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.isFiveWeaponVault && !b.isFiveWeaponVault) return -1;
        if (!a.isFiveWeaponVault && b.isFiveWeaponVault) return 1;
        return a.createdAt - b.createdAt;
      });
  }

  public getSupplyCratesForPlayer(
    playerId?: string | null,
    includeInactive = false
  ): CrateAvailabilitySummary[] {
    const owned = playerId ? this.getOrCreateWallet(playerId).unlockedCosmetics : [];
    return this.listSupplyCrates(includeInactive).map((crate) =>
      computeCrateLiveOdds(crate, owned)
    );
  }

  public openSupplyCrate(opts: {
    playerId: string;
    crateId: string;
    transactionId?: string;
    accountTier?: 'standard' | 'free_access' | 'unlimited_wallet' | 'creator' | 'owner';
    rngRoll01?: number;
  }): CrateOpenResultPayload {
    const { playerId, crateId, accountTier = 'standard' } = opts;
    const txId = (opts.transactionId || `crate_${crateId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).trim();
    const wallet = this.getOrCreateWallet(playerId);

    // Idempotent replay check
    const cachedReplay = this.crateTxReplayCache.get(`${playerId}:${txId}`);
    if (cachedReplay) {
      return {
        ...cachedReplay,
        status: 'duplicate_tx',
        wallet,
      };
    }
    if (wallet.processedTransactions.includes(txId)) {
      return {
        ok: true,
        status: 'duplicate_tx',
        message: 'Supply crate transaction already processed.',
        transactionId: txId,
        crateId,
        newBalanceCoins: wallet.credits,
        newBalanceDiamonds: wallet.diamonds,
        wallet,
      };
    }

    if (this.activeLocks.has(playerId)) {
      return {
        ok: false,
        status: 'error',
        message: 'Another crate or marketplace transaction is already in progress.',
        wallet,
      };
    }

    this.activeLocks.add(playerId);
    const prevCoins = wallet.credits;
    const prevDiamonds = wallet.diamonds;
    const prevUnlocked = [...wallet.unlockedCosmetics];
    const prevWeaponSkins = { ...wallet.weaponSkinsByWeapon };

    try {
      const crate = this.supplyCrates.get(crateId);
      if (!crate) {
        this.lifetimeMetrics.failedTransactionsCount += 1;
        return {
          ok: false,
          status: 'invalid_crate',
          message: 'Requested supply crate does not exist.',
          wallet,
        };
      }

      const availability = computeCrateLiveOdds(crate, wallet.unlockedCosmetics);
      if (availability.allOwned && crate.excludeOwnedAndRedistribute) {
        this.lifetimeMetrics.failedTransactionsCount += 1;
        return {
          ok: false,
          status: 'all_owned',
          message: 'You already own every item in this supply crate.',
          crateId: crate.crateId,
          crateName: crate.name,
          wallet,
        };
      }
      if (!availability.purchasable) {
        this.lifetimeMetrics.failedTransactionsCount += 1;
        return {
          ok: false,
          status: 'crate_unavailable',
          message: availability.unavailableReason || 'Supply crate is currently unavailable.',
          crateId: crate.crateId,
          crateName: crate.name,
          wallet,
        };
      }

      const isCreatorOrOwner = accountTier === 'creator' || accountTier === 'owner';
      const hasUnlimitedDiamonds =
        isCreatorOrOwner ||
        accountTier === 'unlimited_wallet' ||
        Boolean(wallet.entitlements?.unlimitedDiamonds);
      const hasUnlimitedCoins =
        isCreatorOrOwner ||
        accountTier === 'unlimited_wallet' ||
        Boolean(wallet.entitlements?.unlimitedCoins);

      let paidDiamonds = 0;
      let paidCoins = 0;
      if (crate.currencyMode === 'diamonds') {
        const price = Math.max(0, Math.floor(crate.priceDiamonds));
        if (!hasUnlimitedDiamonds) {
          if (wallet.diamonds < price) {
            this.lifetimeMetrics.failedTransactionsCount += 1;
            this.appendEconomyAuditLog({
              playerId,
              eventType: 'FAILED_TRANSACTION',
              rewardCategory: crate.crateId,
              deltaCoins: 0,
              deltaDiamonds: 0,
              prevCoins,
              newCoins: wallet.credits,
              prevDiamonds,
              newDiamonds: wallet.diamonds,
              transactionId: txId,
              validationResult: 'rejected',
              reason: `Insufficient Diamonds to open ${crate.name} (requires ${price}, has ${wallet.diamonds}).`,
            });
            return {
              ok: false,
              status: 'insufficient_funds',
              message: `Insufficient Diamonds (Requires ${price.toLocaleString()} Diamonds).`,
              crateId: crate.crateId,
              crateName: crate.name,
              wallet,
            };
          }
          wallet.diamonds -= price;
          paidDiamonds = price;
        }
      } else {
        const price = Math.max(0, Math.floor(crate.priceCoins));
        if (!hasUnlimitedCoins) {
          if (wallet.credits < price) {
            this.lifetimeMetrics.failedTransactionsCount += 1;
            return {
              ok: false,
              status: 'insufficient_funds',
              message: `Insufficient N-Coins (Requires ${price.toLocaleString()} N-Coins).`,
              crateId: crate.crateId,
              crateName: crate.name,
              wallet,
            };
          }
          wallet.credits -= price;
          paidCoins = price;
        }
      }

      // Server-authoritative RNG selection from live eligible items
      const eligible = availability.itemsWithOdds.filter((i) => i.effectiveProbabilityPct > 0);
      const totalProb = eligible.reduce((s, i) => s + i.effectiveProbabilityPct, 0);
      const roll =
        typeof opts.rngRoll01 === 'number' && Number.isFinite(opts.rngRoll01)
          ? Math.max(0, Math.min(0.999999, opts.rngRoll01)) * totalProb
          : (crypto.randomInt(0, 100_000) / 100_000) * totalProb;

      let cursor = 0;
      let wonItem = eligible[eligible.length - 1];
      for (const candidate of eligible) {
        cursor += candidate.effectiveProbabilityPct;
        if (roll < cursor) {
          wonItem = candidate;
          break;
        }
      }

      // Grant item to player wallet
      if (!wallet.unlockedCosmetics.includes(wonItem.itemId)) {
        wallet.unlockedCosmetics.push(wonItem.itemId);
      }
      const catalogItem = COSMETIC_CATALOG.find((c) => c.id === wonItem.itemId);
      if (catalogItem?.category === 'weapon_skin' && catalogItem.targetWeaponId) {
        wallet.weaponSkinsByWeapon[catalogItem.targetWeaponId] = catalogItem.id;
      }

      wallet.processedTransactions = [...wallet.processedTransactions.slice(-199), txId];
      wallet.updatedAt = Date.now();
      crate.totalOpens += 1;
      this.lifetimeMetrics.crateOpensCount += 1;
      this.lifetimeMetrics.crateDiamondsSpent += paidDiamonds;

      this.appendEconomyAuditLog({
        playerId,
        eventType: 'CRATE_OPEN',
        rewardCategory: `${crate.crateId}:${wonItem.itemId}`,
        deltaCoins: -paidCoins,
        deltaDiamonds: -paidDiamonds,
        prevCoins,
        newCoins: wallet.credits,
        prevDiamonds,
        newDiamonds: wallet.diamonds,
        transactionId: txId,
        validationResult: 'accepted',
        reason: `Opened ${crate.name} -> Won ${wonItem.label} (${wonItem.effectiveProbabilityPct}% odds)`,
      });

      this.saveToDisk();

      const result: CrateOpenResultPayload = {
        ok: true,
        status: 'opened',
        message: `CONGRATULATIONS, OPERATIVE! Unlocked ${wonItem.label} from ${crate.name}.`,
        transactionId: txId,
        crateId: crate.crateId,
        crateName: crate.name,
        visualVariant: crate.visualVariant,
        pricePaidDiamonds: paidDiamonds,
        pricePaidCoins: paidCoins,
        wonItem,
        newBalanceCoins: wallet.credits,
        newBalanceDiamonds: wallet.diamonds,
        wallet,
      };
      this.crateTxReplayCache.set(`${playerId}:${txId}`, result);
      if (this.crateTxReplayCache.size > 400) {
        const firstKey = this.crateTxReplayCache.keys().next().value;
        if (firstKey) this.crateTxReplayCache.delete(firstKey);
      }
      return result;
    } catch (err) {
      // Atomic rollback on unexpected error
      wallet.credits = prevCoins;
      wallet.diamonds = prevDiamonds;
      wallet.unlockedCosmetics = prevUnlocked;
      wallet.weaponSkinsByWeapon = prevWeaponSkins;
      this.lifetimeMetrics.failedTransactionsCount += 1;
      return {
        ok: false,
        status: 'error',
        message: err instanceof Error ? err.message : 'Crate transaction rolled back due to server error.',
        wallet,
      };
    } finally {
      this.activeLocks.delete(playerId);
    }
  }

  public createOrUpdateSupplyCrate(opts: {
    crateId?: string;
    name: string;
    subtitle?: string;
    description?: string;
    visualVariant: SupplyCrateDefinition['visualVariant'];
    isFiveWeaponVault: boolean;
    priceDiamonds: number;
    priceCoins: number;
    currencyMode: 'diamonds' | 'coins';
    accentHex?: string;
    badgeText?: string;
    items: CratePoolItem[];
    excludeOwnedAndRedistribute?: boolean;
    active?: boolean;
    startsAtMs?: number | null;
    endsAtMs?: number | null;
    createdBy: string;
  }): { ok: boolean; message: string; crate?: SupplyCrateDefinition } {
    const check = validateSupplyCrateDefinition({
      name: opts.name,
      priceDiamonds: opts.priceDiamonds,
      priceCoins: opts.priceCoins,
      currencyMode: opts.currencyMode,
      isFiveWeaponVault: opts.isFiveWeaponVault,
      items: opts.items,
    });
    if (!check.ok) {
      return { ok: false, message: check.message || 'Invalid crate configuration.' };
    }

    // Validate every referenced item exists in authoritative catalog
    const enrichedItems: CratePoolItem[] = [];
    for (const item of opts.items) {
      const cat = COSMETIC_CATALOG.find((c) => c.id === item.itemId);
      if (!cat) {
        return {
          ok: false,
          message: `Reward item "${item.itemId}" does not exist in authoritative cosmetic catalog.`,
        };
      }
      if (opts.isFiveWeaponVault && cat.category !== 'weapon_skin') {
        return {
          ok: false,
          message: `Five-Weapon Vault can only contain weapon skins ("${cat.name}" is ${cat.category}).`,
        };
      }
      enrichedItems.push({
        itemId: cat.id,
        itemType:
          cat.category === 'character_skin'
            ? 'character_skin'
            : cat.category === 'emblem'
              ? 'emblem'
              : cat.category === 'banner'
                ? 'banner'
                : 'weapon_skin',
        label: item.label?.trim() || cat.name,
        weaponId: cat.targetWeaponId,
        rarity: cat.rarity,
        weightPct: Math.round(item.weightPct * 100) / 100,
      });
    }

    const now = Date.now();
    const existing = opts.crateId ? this.supplyCrates.get(opts.crateId) : undefined;
    const crateId =
      existing?.crateId ||
      (opts.crateId?.trim() || `crate_${now}_${crypto.randomBytes(3).toString('hex')}`);

    const crate: SupplyCrateDefinition = {
      crateId,
      name: opts.name.trim().slice(0, 64),
      subtitle: (opts.subtitle || 'OWNER SUPPLY CRATE').trim().slice(0, 80),
      description: (opts.description || 'Owner-curated 3D tactical supply crate.').trim().slice(0, 320),
      visualVariant: opts.visualVariant || 'standard_supply',
      isFiveWeaponVault: Boolean(opts.isFiveWeaponVault),
      priceDiamonds:
        opts.currencyMode === 'diamonds' ? Math.max(1, Math.floor(opts.priceDiamonds)) : 0,
      priceCoins: opts.currencyMode === 'coins' ? Math.max(1, Math.floor(opts.priceCoins)) : 0,
      currencyMode: opts.currencyMode,
      accentHex: opts.accentHex || '#f59e0b',
      badgeText: (opts.badgeText || (opts.isFiveWeaponVault ? '5-SKIN VAULT' : '3D SUPPLY CRATE')).slice(0, 36),
      items: enrichedItems,
      excludeOwnedAndRedistribute: opts.excludeOwnedAndRedistribute !== false,
      active: opts.active !== false,
      paused: existing?.paused ?? false,
      ended: false,
      startsAtMs: opts.startsAtMs ?? existing?.startsAtMs ?? now - 60_000,
      endsAtMs: opts.endsAtMs ?? existing?.endsAtMs ?? null,
      totalOpens: existing?.totalOpens ?? 0,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      createdBy: opts.createdBy || 'Owner',
    };

    this.supplyCrates.set(crate.crateId, crate);
    this.appendEconomyAuditLog({
      playerId: opts.createdBy || 'Owner',
      eventType: 'OWNER_CRATE_UPDATE',
      rewardCategory: crate.crateId,
      deltaCoins: 0,
      deltaDiamonds: 0,
      prevCoins: 0,
      newCoins: 0,
      prevDiamonds: 0,
      newDiamonds: 0,
      transactionId: `crate_cfg_${crate.crateId}_${now}`,
      validationResult: 'accepted',
      reason: `${existing ? 'Updated' : 'Created'} crate "${crate.name}" (${crate.currencyMode === 'diamonds' ? `${crate.priceDiamonds}D` : `${crate.priceCoins}N`}, ${crate.items.length} items)`,
    });
    this.saveToDisk();

    return {
      ok: true,
      message: `${existing ? 'Updated' : 'Published'} 3D crate "${crate.name}" successfully.`,
      crate,
    };
  }

  public controlSupplyCrate(
    crateId: string,
    action: 'pause' | 'resume' | 'end' | 'delete',
    actor: string
  ): { ok: boolean; message: string; crate?: SupplyCrateDefinition } {
    const crate = this.supplyCrates.get(crateId);
    if (!crate) return { ok: false, message: 'Crate not found.' };
    if (action === 'pause') {
      crate.paused = true;
    } else if (action === 'resume') {
      crate.paused = false;
      crate.active = true;
      crate.ended = false;
    } else if (action === 'end') {
      crate.ended = true;
      crate.active = false;
    } else if (action === 'delete') {
      this.supplyCrates.delete(crateId);
    }
    crate.updatedAt = Date.now();
    this.appendEconomyAuditLog({
      playerId: actor || 'Owner',
      eventType: 'OWNER_CRATE_UPDATE',
      rewardCategory: crateId,
      deltaCoins: 0,
      deltaDiamonds: 0,
      prevCoins: 0,
      newCoins: 0,
      prevDiamonds: 0,
      newDiamonds: 0,
      transactionId: `crate_ctrl_${crateId}_${Date.now()}`,
      validationResult: 'accepted',
      reason: `Crate action ${action.toUpperCase()} on ${crate.name}`,
    });
    this.saveToDisk();
    return {
      ok: true,
      message: `Crate "${crate.name}" ${action}d.`,
      crate: action === 'delete' ? undefined : crate,
    };
  }

  // =========================================================================
  // PHASE K — ECONOMY OVERVIEW TELEMETRY & IMMUTABLE AUDIT LOGS
  // =========================================================================

  public getEconomyOverviewStats(): EconomyOverviewStats {
    const claimed = this.founders100.claims.length;
    const remaining = Math.max(0, (this.founders100.maxSlots || FOUNDERS_100_MAX_SLOTS) - claimed);
    const recentAuditLogs = [...this.economyAuditLogs].reverse().slice(0, 80);
    const recentSuspiciousLogs = this.economyAuditLogs
      .filter((e) => e.eventType === 'SUSPICIOUS_FARMING_FLAG' || e.validationResult === 'flagged')
      .reverse()
      .slice(0, 40);

    return {
      ...this.lifetimeMetrics,
      founders100ClaimedCount: claimed,
      founders100RemainingSlots: remaining,
      recentAuditLogs,
      recentSuspiciousLogs,
    };
  }

  public listEconomyAuditLogs(opts?: {
    playerId?: string;
    eventType?: EconomyAuditEventType;
    limit?: number;
  }): EconomyAuditLogEntry[] {
    let list = [...this.economyAuditLogs].reverse();
    if (opts?.playerId) {
      const q = opts.playerId.trim().toLowerCase();
      list = list.filter((e) => e.playerId.toLowerCase().includes(q));
    }
    if (opts?.eventType) {
      list = list.filter((e) => e.eventType === opts.eventType);
    }
    const lim = Math.max(1, Math.min(500, opts?.limit || 100));
    return list.slice(0, lim);
  }

  /**
   * Authoritative, strictly idempotent Post-Match Reward Settlement.
   * Keyed by unique `settlementId` inside `wallet.processedTransactions` so duplicate calls,
   * reconnects, or re-opening the post-match summary NEVER double-credit XP, N-Coins, or Diamonds.
   * Preserves dual-currency balance: N-Coins = common earned currency, Diamonds = rare milestone bonus.
   */
  public settleMatchCompletionRewards(opts: {
    settlementId: string;
    matchId: string;
    roomId: string;
    playerId: string;
    mode: string;
    mapId: string;
    mapName: string;
    won: boolean;
    placement: number;
    totalPlayers: number;
    kills: number;
    deaths: number;
    headshots?: number;
    score: number;
    durationSec: number;
    isLiveMatch?: boolean;
  }): {
    wallet: ServerPlayerEconomyRecord;
    settlement: {
      settlementId: string;
      matchId: string;
      roomId: string;
      mode: string;
      mapId: string;
      mapName: string;
      won: boolean;
      placement: number;
      totalPlayers: number;
      kills: number;
      deaths: number;
      headshots: number;
      score: number;
      accuracy: number;
      durationSec: number;
      xpBefore: number;
      xpAfter: number;
      xpGained: number;
      levelBefore: number;
      levelAfter: number;
      coinsBefore: number;
      coinsAfter: number;
      coinsEarned: number;
      diamondsBefore: number;
      diamondsAfter: number;
      diamondsEarned: number;
      alreadySettled: boolean;
      missionsCompleted: never[];
      unlockedCosmeticIds: string[];
      settledAtMs: number;
    };
  } {
    const wallet = this.getOrCreateWallet(opts.playerId);
    const txKey = `match_settle:${opts.settlementId}`;
    const alreadySettled = wallet.processedTransactions.includes(txKey);

    const safeKills = Math.max(0, Math.min(200, Math.floor(opts.kills || 0)));
    const safeDeaths = Math.max(0, Math.min(200, Math.floor(opts.deaths || 0)));
    const safeHeadshots = Math.max(0, Math.min(safeKills, Math.floor(opts.headshots || 0)));
    const safeScore = Math.max(0, Math.min(100000, Math.floor(opts.score || 0)));
    const safeDuration = Math.max(10, Math.floor(opts.durationSec || 10));

    const xpBefore = wallet.xp;
    const levelBefore = ProgressionManager.computeLevelFromXp(xpBefore);
    const coinsBefore = wallet.credits;
    const diamondsBefore = wallet.diamonds;

    if (alreadySettled) {
      return {
        wallet: structuredClone(wallet),
        settlement: {
          settlementId: opts.settlementId,
          matchId: opts.matchId,
          roomId: opts.roomId,
          mode: opts.mode,
          mapId: opts.mapId,
          mapName: opts.mapName,
          won: Boolean(opts.won),
          placement: Math.max(1, opts.placement || 1),
          totalPlayers: Math.max(1, opts.totalPlayers || 1),
          kills: safeKills,
          deaths: safeDeaths,
          headshots: safeHeadshots,
          score: safeScore,
          accuracy: 0,
          durationSec: safeDuration,
          xpBefore,
          xpAfter: xpBefore,
          xpGained: 0,
          levelBefore,
          levelAfter: levelBefore,
          coinsBefore,
          coinsAfter: coinsBefore,
          coinsEarned: 0,
          diamondsBefore,
          diamondsAfter: diamondsBefore,
          diamondsEarned: 0,
          alreadySettled: true,
          missionsCompleted: [],
          unlockedCosmeticIds: [],
          settledAtMs: Date.now(),
        },
      };
    }

    const liveBonusMult = opts.isLiveMatch ? 1.25 : 1.0;
    const xpGained = Math.round(
      (120 + safeKills * 35 + safeHeadshots * 15 + (opts.won ? 180 : 45) + Math.floor(safeScore / 25)) *
        liveBonusMult
    );
    const coinsEarned = Math.round(
      (60 + safeKills * 16 + safeHeadshots * 8 + (opts.won ? 110 : 25)) * liveBonusMult
    );
    // Preserve rarity: Diamonds are strictly rare milestone drops (0..3 per full completed match)
    let diamondsEarned = 0;
    if (opts.won && safeKills >= 3) {
      diamondsEarned = opts.isLiveMatch ? 3 : 2;
    } else if (safeKills >= 6) {
      diamondsEarned = 1;
    }

    wallet.xp = xpBefore + xpGained;
    wallet.level = ProgressionManager.computeLevelFromXp(wallet.xp);
    wallet.credits = coinsBefore + coinsEarned;
    wallet.diamonds = diamondsBefore + diamondsEarned;
    wallet.processedTransactions.push(txKey);
    if (wallet.processedTransactions.length > 500) {
      wallet.processedTransactions = wallet.processedTransactions.slice(-500);
    }
    wallet.updatedAt = Date.now();

    this.lifetimeMetrics.totalCoinsIssued += coinsEarned;
    this.lifetimeMetrics.totalDiamondsIssued += diamondsEarned;
    this.appendEconomyAuditLog({
      playerId: opts.playerId,
      eventType: 'ELIMINATION_REWARD',
      rewardCategory: opts.isLiveMatch ? 'live_match_completion' : 'match_completion',
      deltaCoins: coinsEarned,
      deltaDiamonds: diamondsEarned,
      prevCoins: coinsBefore,
      newCoins: wallet.credits,
      prevDiamonds: diamondsBefore,
      newDiamonds: wallet.diamonds,
      transactionId: txKey,
      validationResult: 'accepted',
      reason: `Post-match settlement (${opts.mode} on ${opts.mapName}, ${opts.won ? 'WIN' : 'COMPLETE'}, ${safeKills}K/${safeDeaths}D, +${xpGained}XP)`,
    });
    this.saveToDisk();

    return {
      wallet: structuredClone(wallet),
      settlement: {
        settlementId: opts.settlementId,
        matchId: opts.matchId,
        roomId: opts.roomId,
        mode: opts.mode,
        mapId: opts.mapId,
        mapName: opts.mapName,
        won: Boolean(opts.won),
        placement: Math.max(1, opts.placement || 1),
        totalPlayers: Math.max(1, opts.totalPlayers || 1),
        kills: safeKills,
        deaths: safeDeaths,
        headshots: safeHeadshots,
        score: safeScore,
        accuracy: 0,
        durationSec: safeDuration,
        xpBefore,
        xpAfter: wallet.xp,
        xpGained,
        levelBefore,
        levelAfter: wallet.level,
        coinsBefore,
        coinsAfter: wallet.credits,
        coinsEarned,
        diamondsBefore,
        diamondsAfter: wallet.diamonds,
        diamondsEarned,
        alreadySettled: false,
        missionsCompleted: [],
        unlockedCosmeticIds: [],
        settledAtMs: wallet.updatedAt,
      },
    };
  }
}
