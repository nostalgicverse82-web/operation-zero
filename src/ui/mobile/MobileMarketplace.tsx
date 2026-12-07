import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Gift,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  ALL_WEAPONS_LIST,
  WEAPONS,
  WeaponId,
} from '../../../shared/weapons';
import { AudioManager } from '../../core/AudioManager';
import {
  COSMETIC_CATALOG,
  MARKETPLACE_SUPPLY_BUNDLES,
  PlayerProfileData,
  ProgressionManager,
  PurchaseCurrency,
} from '../../progression/ProgressionManager';
import { isActiveCatalogueCosmetic } from '../../progression/weaponFinishCatalog';
import {
  getUltraLegendarySkinForWeapon,
  getWeaponSkinPalette,
} from '../../world/weaponSkinSystem';
import { MobileShowcase3D } from './MobileShowcase3D';
import {
  filterCatalogBySearch,
  getOperatorDossierMeta,
} from './mobileCameraFraming';
import { SupplyCratesMarketplacePanel } from '../SupplyCratesMarketplacePanel';

export type MarketplaceTabId =
  | 'all'
  | 'ultra_legendary'
  | 'weapon_skin'
  | 'character_skin'
  | 'crates'
  | 'special_offers'
  | 'banners_emblems'
  | 'bundles'
  | 'redeem_code';

export interface AuthoritativeMarketplaceState {
  overrides: Record<
    string,
    { costCoins: number; costDiamonds: number; currencyMode: string }
  >;
  offers: Array<{
    offerId: string;
    title: string;
    subtitle: string;
    description: string;
    bannerTheme: string;
    badgeText: string;
    itemIds: string[];
    discountPercent: number;
    durationPreset: string;
    expiresAtMs: number | null;
    active: boolean;
    paused: boolean;
    terminated: boolean;
  }>;
}

export interface MobileMarketplaceProps {
  profile: PlayerProfileData;
  selectedWeapon: WeaponId;
  onSelectWeapon: (w: WeaponId) => void;
  marketplaceTab: MarketplaceTabId;
  setMarketplaceTab: (tab: MarketplaceTabId) => void;
  marketplacePreviewMode: 'weapon' | 'character' | 'crate';
  setMarketplacePreviewMode: (mode: 'weapon' | 'character' | 'crate') => void;
  marketplaceSelectedCharSkinId: string;
  setMarketplaceSelectedCharSkinId: (id: string) => void;
  marketplaceSelectedItemId: string;
  setMarketplaceSelectedItemId: (id: string) => void;
  armoryPreviewSkinId: string;
  setArmoryPreviewSkinId: (id: string) => void;
  marketplaceFeedback: string | null;
  setMarketplaceFeedback: (msg: string | null) => void;
  isDeveloperAccess: boolean;
  devUltraAccess: boolean;
  setDevUltraAccess: (v: boolean) => void;
  authoritativeMarketplace: AuthoritativeMarketplaceState;
  onUnlockOrEquipCosmetic: (id: string) => void;
  onPurchaseWithCurrency?: (
    id: string,
    currency: PurchaseCurrency,
    targetWeaponId?: WeaponId,
    expectedPrice?: number
  ) => void;
  onEquipSkinForWeapon?: (weaponId: WeaponId, skinId: string) => void;
  onUnlockAllUltraLegendaries?: () => void;
  onPurchaseSupplyBundle?: (bundleId: string) => void;
  redeemCodeInput: string;
  setRedeemCodeInput: (v: string) => void;
  redeemSubmitting: boolean;
  redeemStatus: {
    ok: boolean;
    reason?: string;
    message: string;
    rewardCoins?: number;
    rewardDiamonds?: number;
    rewardCosmeticIds?: string[];
  } | null;
  onSubmitRedeemCode: (e: React.FormEvent) => void;
  viewportWidth: number;
  viewportHeight: number;
  isLandscape: boolean;
  sessionToken?: string | null;
  onServerWalletSynced?: (wallet: any, feedbackMsg?: string) => void;
  onOpenFounders100?: () => void;
  foundersRemainingSlots?: number;
}

const MARKET_TABS: Array<{ id: MarketplaceTabId; label: string }> = [
  { id: 'all', label: 'All Items' },
  { id: 'character_skin', label: 'Operator Suits' },
  { id: 'ultra_legendary', label: 'Ultra (92)' },
  { id: 'weapon_skin', label: 'Gun Skins' },
  { id: 'crates', label: 'Crates' },
  { id: 'special_offers', label: 'Offers' },
  { id: 'banners_emblems', label: 'Emblems' },
  { id: 'bundles', label: 'Exchange' },
  { id: 'redeem_code', label: 'Redeem' },
];

const INITIAL_PAGE_SIZE = 24;

export const MobileMarketplace: React.FC<MobileMarketplaceProps> = ({
  profile,
  selectedWeapon,
  onSelectWeapon,
  marketplaceTab,
  setMarketplaceTab,
  marketplacePreviewMode,
  setMarketplacePreviewMode,
  marketplaceSelectedCharSkinId,
  setMarketplaceSelectedCharSkinId,
  marketplaceSelectedItemId,
  setMarketplaceSelectedItemId,
  armoryPreviewSkinId,
  setArmoryPreviewSkinId,
  marketplaceFeedback,
  setMarketplaceFeedback,
  isDeveloperAccess,
  devUltraAccess,
  setDevUltraAccess,
  authoritativeMarketplace,
  onUnlockOrEquipCosmetic,
  onPurchaseWithCurrency,
  onEquipSkinForWeapon,
  onUnlockAllUltraLegendaries,
  onPurchaseSupplyBundle,
  redeemCodeInput,
  setRedeemCodeInput,
  redeemSubmitting,
  redeemStatus,
  onSubmitRedeemCode,
  viewportWidth,
  viewportHeight,
  isLandscape,
  sessionToken,
  onServerWalletSynced,
  onOpenFounders100,
  foundersRemainingSlots,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [detailsExpanded, setDetailsExpanded] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(INITIAL_PAGE_SIZE);
    setDetailsExpanded(false);
  }, [marketplaceTab, searchQuery]);

  const operatorSuits = useMemo(
    () => COSMETIC_CATALOG.filter((c) => c.category === 'character_skin'),
    []
  );

  // Ensure selected character skin always resolves to a real operator suit
  const resolvedCharSkinId = useMemo(() => {
    if (operatorSuits.some((s) => s.id === marketplaceSelectedCharSkinId)) {
      return marketplaceSelectedCharSkinId;
    }
    const equipped = profile.equipped?.character_skin;
    if (equipped && operatorSuits.some((s) => s.id === equipped)) {
      return equipped;
    }
    return operatorSuits[0]?.id || 'char_vanguard_default';
  }, [marketplaceSelectedCharSkinId, operatorSuits, profile.equipped?.character_skin]);

  const selectedCatalogItem = useMemo(() => {
    if (marketplacePreviewMode === 'character') {
      return (
        operatorSuits.find((c) => c.id === resolvedCharSkinId) ||
        operatorSuits[0] ||
        COSMETIC_CATALOG[0]
      );
    }
    return (
      COSMETIC_CATALOG.find((c) => c.id === marketplaceSelectedItemId) ||
      COSMETIC_CATALOG.find((c) => c.id === 'ultra_m416_sovereign_plasma') ||
      COSMETIC_CATALOG[0]
    );
  }, [marketplacePreviewMode, resolvedCharSkinId, operatorSuits, marketplaceSelectedItemId]);

  const stageWeaponId: WeaponId =
    selectedCatalogItem?.rarity === 'ultra_legendary' && selectedCatalogItem.targetWeaponId
      ? selectedCatalogItem.targetWeaponId
      : selectedWeapon;
  const stageWeapon = WEAPONS[stageWeaponId] || WEAPONS.assault_rifle;

  const activePreviewSkinId = useMemo(() => {
    if (
      selectedCatalogItem?.category === 'weapon_skin' &&
      ProgressionManager.isSkinCompatibleWithWeapon(selectedCatalogItem.id, stageWeaponId)
    ) {
      return selectedCatalogItem.id;
    }
    if (
      armoryPreviewSkinId &&
      ProgressionManager.isSkinCompatibleWithWeapon(armoryPreviewSkinId, stageWeaponId)
    ) {
      return armoryPreviewSkinId;
    }
    return ProgressionManager.getEffectiveSkinForWeapon(profile, stageWeaponId);
  }, [selectedCatalogItem, stageWeaponId, armoryPreviewSkinId, profile]);

  const activePreviewPalette = getWeaponSkinPalette(activePreviewSkinId);

  const activeOffers = useMemo(
    () =>
      authoritativeMarketplace.offers.filter(
        (o) =>
          o.active &&
          !o.paused &&
          !o.terminated &&
          (!o.expiresAtMs || o.expiresAtMs > Date.now())
      ),
    [authoritativeMarketplace.offers]
  );

  const getItemPricing = (item: (typeof COSMETIC_CATALOG)[number]) => {
    const ov = authoritativeMarketplace.overrides[item.id];
    const activeOffer = activeOffers.find(
      (o) => Array.isArray(o.itemIds) && o.itemIds.includes(item.id)
    );
    const baseCoins = ov ? ov.costCoins : item.creditCost;
    const baseDiamonds = ov ? ov.costDiamonds : item.diamondCost || 0;
    const discountMult = activeOffer
      ? Math.max(0.05, (100 - activeOffer.discountPercent) / 100)
      : 1;
    return {
      activeOffer,
      baseCoins,
      baseDiamonds,
      effCoins: Math.max(0, Math.round(baseCoins * discountMult)),
      effDiamonds: Math.max(0, Math.round(baseDiamonds * discountMult)),
    };
  };

  const filteredCatalog = useMemo(() => {
    const base = COSMETIC_CATALOG.filter((item) => {
      if (!isActiveCatalogueCosmetic(item)) return false;
      if (
        item.category === 'weapon_skin' &&
        item.rarity !== 'ultra_legendary' &&
        !ProgressionManager.isSkinCompatibleWithWeapon(item.id, selectedWeapon)
      ) {
        return false;
      }
      if (marketplaceTab === 'all') return true;
      if (marketplaceTab === 'ultra_legendary') return item.rarity === 'ultra_legendary';
      if (marketplaceTab === 'weapon_skin') return item.category === 'weapon_skin';
      if (marketplaceTab === 'character_skin') return item.category === 'character_skin';
      if (marketplaceTab === 'banners_emblems') {
        return item.category === 'emblem' || item.category === 'banner';
      }
      if (marketplaceTab === 'special_offers') {
        return item.rarity === 'ultra_legendary' || item.rarity === 'mythic' || item.animated;
      }
      return false;
    }).sort((a, b) => {
      // Keep Operator Suits first in 'all' if user is previewing character, otherwise Ultra Legendary first
      const aScore = a.category === 'character_skin' ? 0 : a.rarity === 'ultra_legendary' ? 1 : 2;
      const bScore = b.category === 'character_skin' ? 0 : b.rarity === 'ultra_legendary' ? 1 : 2;
      return aScore - bScore;
    });

    return filterCatalogBySearch(base, searchQuery);
  }, [marketplaceTab, selectedWeapon, searchQuery]);

  const filteredBundles = useMemo(() => {
    const base = MARKETPLACE_SUPPLY_BUNDLES.filter((b) => {
      if (marketplaceTab === 'ultra_legendary') return false;
      if (marketplaceTab === 'all' || marketplaceTab === 'bundles') return true;
      if (marketplaceTab === 'crates') return b.oneTimeOnly;
      if (marketplaceTab === 'special_offers') return !b.oneTimeOnly;
      return false;
    });
    return filterCatalogBySearch(base, searchQuery);
  }, [marketplaceTab, searchQuery]);

  const isSelectedUltra = selectedCatalogItem?.rarity === 'ultra_legendary';
  const isSelectedUnlocked = selectedCatalogItem
    ? profile.unlockedCosmetics.includes(selectedCatalogItem.id)
    : false;
  const isSelectedEquipped = selectedCatalogItem
    ? selectedCatalogItem.category === 'weapon_skin'
      ? ProgressionManager.getEffectiveSkinForWeapon(
          profile,
          selectedCatalogItem.targetWeaponId || selectedWeapon
        ) === selectedCatalogItem.id
      : profile.equipped[selectedCatalogItem.category] === selectedCatalogItem.id
    : false;

  const selectedPricing = selectedCatalogItem ? getItemPricing(selectedCatalogItem) : null;
  const operatorDossier =
    marketplacePreviewMode === 'character'
      ? getOperatorDossierMeta(resolvedCharSkinId)
      : null;

  const handleSelectTab = (tabId: MarketplaceTabId) => {
    AudioManager.playUiClick();
    setMarketplaceTab(tabId);
    if (tabId === 'character_skin') {
      setMarketplacePreviewMode('character');
      const eqSuit = profile.equipped?.character_skin || 'char_vanguard_default';
      setMarketplaceSelectedCharSkinId(eqSuit);
      setMarketplaceSelectedItemId(eqSuit);
    } else if (tabId === 'ultra_legendary') {
      setMarketplacePreviewMode('weapon');
      const ultraId =
        getUltraLegendarySkinForWeapon(selectedWeapon) || 'ultra_m416_sovereign_plasma';
      const ultraItem = COSMETIC_CATALOG.find((c) => c.id === ultraId);
      if (ultraItem?.targetWeaponId) {
        onSelectWeapon(ultraItem.targetWeaponId);
      }
      setMarketplaceSelectedItemId(ultraId);
      setArmoryPreviewSkinId(ultraId);
    } else if (tabId === 'weapon_skin') {
      setMarketplacePreviewMode('weapon');
    } else if (tabId === 'crates' || tabId === 'bundles') {
      setMarketplacePreviewMode('crate');
    }
  };

  const handlePreviewItem = (item: (typeof COSMETIC_CATALOG)[number]) => {
    AudioManager.playUiClick();
    setMarketplaceSelectedItemId(item.id);
    if (item.category === 'character_skin') {
      setMarketplaceSelectedCharSkinId(item.id);
      setMarketplacePreviewMode('character');
    } else if (item.category === 'weapon_skin') {
      if (item.targetWeaponId) {
        onSelectWeapon(item.targetWeaponId);
      }
      setArmoryPreviewSkinId(item.id);
      setMarketplacePreviewMode('weapon');
    } else {
      setMarketplacePreviewMode('weapon');
    }
  };

  const handlePrimaryAction = (currency: PurchaseCurrency = 'coins') => {
    if (!selectedCatalogItem) return;
    AudioManager.playUiConfirm();
    if (isSelectedUltra) {
      const targetWep = selectedCatalogItem.targetWeaponId || selectedWeapon;
      onSelectWeapon(targetWep);
      setArmoryPreviewSkinId(selectedCatalogItem.id);
      setMarketplacePreviewMode('weapon');
      if (isSelectedUnlocked) {
        onEquipSkinForWeapon?.(targetWep, selectedCatalogItem.id);
        setMarketplaceFeedback(
          `Equipped ${selectedCatalogItem.name} on ${selectedCatalogItem.targetWeaponLabel}.`
        );
        return;
      }
      if (isDeveloperAccess) {
        onUnlockAllUltraLegendaries?.();
        onEquipSkinForWeapon?.(targetWep, selectedCatalogItem.id);
        setMarketplaceFeedback(
          `Equipped ${selectedCatalogItem.name} on ${selectedCatalogItem.targetWeaponLabel}.`
        );
        return;
      }
      // Phase B: Special weapon skins are strictly Diamonds-only (6,000–10,000 Diamonds)
      const ultraCost = selectedPricing?.effDiamonds ?? selectedCatalogItem.diamondCost ?? 6000;
      const playerDiamonds = profile.diamonds ?? 0;
      if (playerDiamonds < ultraCost) {
        setMarketplaceFeedback(
          `Insufficient Diamonds: requires ${ultraCost.toLocaleString()} Diamonds (balance: ${playerDiamonds.toLocaleString()} Diamonds).`
        );
        return;
      }
      if (onPurchaseWithCurrency) {
        onPurchaseWithCurrency(selectedCatalogItem.id, 'diamonds', targetWep, ultraCost);
      } else {
        setMarketplaceFeedback(`Requires ${ultraCost.toLocaleString()} Diamonds.`);
      }
      return;
    }

    if (isSelectedUnlocked) {
      if (selectedCatalogItem.category === 'weapon_skin' && onEquipSkinForWeapon) {
        onEquipSkinForWeapon(
          selectedCatalogItem.targetWeaponId || selectedWeapon,
          selectedCatalogItem.id
        );
      } else {
        onUnlockOrEquipCosmetic(selectedCatalogItem.id);
      }
      setMarketplaceFeedback(`Equipped ${selectedCatalogItem.name}.`);
      return;
    }

    const expectedCost =
      currency === 'diamonds'
        ? selectedPricing?.effDiamonds ?? selectedCatalogItem.diamondCost ?? 0
        : selectedPricing?.effCoins ?? selectedCatalogItem.creditCost;
    const currentBalance = currency === 'diamonds' ? profile.diamonds ?? 0 : profile.credits;
    if (currentBalance < expectedCost) {
      setMarketplaceFeedback(
        `Insufficient ${currency === 'diamonds' ? 'Diamonds' : 'N-Coins'}: requires ${expectedCost.toLocaleString()} ${currency === 'diamonds' ? 'Diamonds' : 'N-Coins'}.`
      );
      return;
    }

    if (onPurchaseWithCurrency) {
      onPurchaseWithCurrency(
        selectedCatalogItem.id,
        currency,
        selectedCatalogItem.category === 'weapon_skin'
          ? selectedCatalogItem.targetWeaponId || selectedWeapon
          : undefined,
        expectedCost
      );
    } else {
      onUnlockOrEquipCosmetic(selectedCatalogItem.id);
    }
  };

  const showcaseTitle =
    marketplacePreviewMode === 'character'
      ? selectedCatalogItem?.name || 'Vanguard Mk-IX'
      : marketplacePreviewMode === 'crate'
      ? 'Syndicate Supply Cache'
      : `${stageWeapon.name}`;

  const showcaseSubtitle =
    marketplacePreviewMode === 'character'
      ? `${operatorDossier?.teamIdentity || 'SPECIAL OPS'} · ${operatorDossier?.role || 'Operator'}`
      : marketplacePreviewMode === 'crate'
      ? '3D Supply Crate & Currency Exchange'
      : `${selectedCatalogItem?.category === 'weapon_skin' ? selectedCatalogItem.name : activePreviewPalette.shortLabel} · ${stageWeapon.category}`;

  const showcaseBadge =
    marketplacePreviewMode === 'character'
      ? isSelectedEquipped
        ? 'EQUIPPED'
        : isSelectedUnlocked
        ? 'OWNED'
        : `${selectedPricing?.effCoins ?? 0} N`
      : isSelectedUltra
      ? 'ULTRA 3D'
      : selectedCatalogItem?.rarity?.toUpperCase() || 'TACTICAL';

  const showcaseSection = marketplaceTab !== 'redeem_code' && (
    <MobileShowcase3D
      testId="mobile-marketplace-showcase"
      subject={marketplacePreviewMode}
      weaponId={stageWeaponId}
      characterSkinId={resolvedCharSkinId}
      skinId={activePreviewSkinId}
      skinAccentHex={activePreviewPalette.previewAccentCss}
      title={showcaseTitle}
      subtitle={showcaseSubtitle}
      badgeText={showcaseBadge}
      badgeTone={
        isSelectedEquipped
          ? 'emerald'
          : isSelectedUltra
          ? 'gold'
          : marketplacePreviewMode === 'character'
          ? 'cyan'
          : 'gold'
      }
      viewportWidth={viewportWidth}
      viewportHeight={viewportHeight}
      isLandscape={isLandscape}
      fillHeight={isLandscape}
    />
  );

  const visibleCatalogItems = filteredCatalog.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredCatalog.length - visibleCatalogItems.length);

  const headerControls = (
    <div className="shrink-0 bg-[#0d1220] border-b border-white/12 px-2.5 pt-1.5 pb-1.5 space-y-1.5 z-20">
      {/* Search Input Row */}
      {marketplaceTab !== 'redeem_code' && (
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search marketplace items"
              data-testid="mobile-marketplace-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search operators, skins, 92 weapons..."
              className="w-full h-[34px] pl-8 pr-8 rounded-[3px] bg-[#090B14] border border-white/15 focus:border-[#FFD21F] font-sans text-[12px] text-white placeholder:text-slate-500 outline-none"
            />
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {onOpenFounders100 && (
            <button
              type="button"
              data-testid="mobile-founders-100-btn"
              onClick={() => {
                AudioManager.playUiConfirm();
                onOpenFounders100();
              }}
              className="h-[34px] px-2.5 rounded-[3px] border border-[#FFD21F]/70 bg-gradient-to-r from-[#2c2107] to-[#13223b] text-[#FFD21F] font-mono text-[10px] font-black uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              ★ F100 {typeof foundersRemainingSlots === 'number' ? `(${foundersRemainingSlots})` : ''}
            </button>
          )}
          {(marketplaceTab === 'ultra_legendary' || marketplaceTab === 'all') && isDeveloperAccess && (
            <button
              type="button"
              data-testid="marketplace-dev-mode-toggle-btn"
              onClick={() => {
                AudioManager.playUiConfirm();
                const next = !devUltraAccess;
                setDevUltraAccess(next);
                if (next) {
                  onUnlockAllUltraLegendaries?.();
                  setMarketplaceFeedback('Developer Ultra Access enabled.');
                } else {
                  setMarketplaceFeedback('Standard Diamond Store Mode active.');
                }
              }}
              className={`h-[34px] px-2.5 rounded-[3px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                isDeveloperAccess
                  ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-300'
                  : 'bg-[#141c2e] border-white/15 text-slate-300'
              }`}
            >
              {isDeveloperAccess ? 'DEV ON' : 'STORE'}
            </button>
          )}
        </div>
      )}

      {/* Horizontally Scrollable Category Tabs */}
      <div
        role="tablist"
        aria-label="Marketplace Categories"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar oz-mobile-scroll-x pb-0.5"
      >
        {MARKET_TABS.map((tab) => {
          const isActive = marketplaceTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`marketplace-tab-${tab.id}`}
              onClick={() => handleSelectTab(tab.id)}
              className={`min-h-[32px] px-2.5 rounded-[3px] border font-display font-bold text-[11px] uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                  : tab.id === 'ultra_legendary'
                  ? 'bg-[#131d32] text-[#16DDF0] border-[#16DDF0]/45'
                  : 'bg-[#111725] text-slate-300 border-white/12'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      data-testid="mobile-marketplace-page"
      className="flex-1 min-h-0 w-full h-full flex flex-col bg-[#090B14] text-[#F1F4F8] overflow-hidden"
    >
      {/* Hidden authoritative balances for compatibility */}
      <span data-testid="marketplace-ncoins-balance" className="sr-only">
        {profile.credits}
      </span>
      <span data-testid="marketplace-diamonds-balance" className="sr-only">
        {profile.diamonds ?? 38500}
      </span>

      {/* Portrait Header: Search + Category Tabs on top */}
      {!isLandscape && headerControls}

      {/* Feedback Banner */}
      {marketplaceFeedback && (
        <div
          data-testid="marketplace-feedback-banner"
          className="shrink-0 px-3 py-1.5 bg-emerald-950/90 border-b border-emerald-400/40 text-emerald-200 font-mono text-[11px] flex items-center justify-between gap-2"
        >
          <span className="truncate">{marketplaceFeedback}</span>
          <button
            type="button"
            onClick={() => setMarketplaceFeedback(null)}
            className="text-emerald-300 font-bold uppercase text-[10px] shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Area: Portrait vertical stack vs Landscape 2-column split */}
      <div
        className={`flex-1 min-h-0 w-full flex ${
          isLandscape ? 'flex-row' : 'flex-col'
        } overflow-hidden`}
      >
        {/* Left column in Landscape: Full-height 3D Showcase */}
        {isLandscape && showcaseSection && (
          <div className="w-[48%] h-full shrink-0 border-r border-white/12 flex flex-col">
            {showcaseSection}
          </div>
        )}

        {/* Right column (Landscape) / Full vertical body (Portrait) */}
        <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          {isLandscape && headerControls}
          <div className="flex-1 min-h-0 oz-mobile-scroll">
            {/* In Portrait, 3D Showcase sits right at the top of the scroll container */}
            {!isLandscape && showcaseSection}

            <div className="p-2.5 space-y-3 pb-4">
              {/* Redeem Code Tab */}
              {marketplaceTab === 'redeem_code' ? (
                <form
                  onSubmit={onSubmitRedeemCode}
                  data-testid="marketplace-redeem-panel"
                  className="oz-mobile-panel p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Gift className="w-4 h-4 text-[#FFD21F]" />
                      <h3 className="font-display font-bold text-[15px] text-white uppercase">
                        Redeem 6-Digit Code
                      </h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-[2px] bg-[#16DDF0]/15 border border-[#16DDF0]/40 font-mono text-[10px] text-[#16DDF0] font-bold">
                      1 CLAIM / ACCOUNT
                    </span>
                  </div>
                  <p className="text-[12px] text-slate-300 leading-relaxed">
                    Enter a 6-digit promotional supply drop code to claim N-Coins, Diamonds, or
                    exclusive cosmetics.
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    data-testid="redeem-code-input"
                    value={redeemCodeInput}
                    onChange={(e) =>
                      setRedeemCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="849204"
                    className="w-full h-[46px] px-3.5 bg-[#090B14] border border-white/20 focus:border-[#FFD21F] rounded-[3px] font-mono text-[18px] tracking-[0.28em] text-white outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="redeem-code-submit-btn"
                    disabled={redeemSubmitting}
                    className="w-full min-h-[46px] oz-mobile-cta text-[14px] uppercase tracking-wider cursor-pointer"
                  >
                    {redeemSubmitting ? 'VERIFYING...' : 'REDEEM SUPPLY CODE'}
                  </button>
                  <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
                    <span>
                      Launch Drop:{' '}
                      <button
                        type="button"
                        onClick={() => setRedeemCodeInput('849204')}
                        className="text-[#16DDF0] underline font-bold cursor-pointer"
                      >
                        849204
                      </button>
                    </span>
                    <span>Server Verified</span>
                  </div>
                  {redeemStatus && (
                    <div
                      data-testid="redeem-code-status"
                      className={`p-2.5 rounded-[3px] border font-mono text-[12px] ${
                        redeemStatus.ok
                          ? 'bg-emerald-950/85 border-emerald-400 text-emerald-200'
                          : 'bg-rose-950/85 border-rose-500 text-rose-200'
                      }`}
                    >
                      {redeemStatus.message}
                    </div>
                  )}
                </form>
              ) : (
                <>
                  {/* Expandable Selected Item Details / Operator Dossier */}
                  {selectedCatalogItem && marketplacePreviewMode !== 'crate' && (
                    <div
                      data-testid="mobile-marketplace-details-card"
                      className="oz-mobile-panel overflow-hidden"
                    >
                      <button
                        type="button"
                        data-testid="mobile-marketplace-details-toggle"
                        aria-expanded={detailsExpanded}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setDetailsExpanded((v) => !v);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display font-bold text-[13px] text-white uppercase truncate">
                              {selectedCatalogItem.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-[2px] bg-[#181F2E] border border-white/15 font-mono text-[9px] text-[#16DDF0] uppercase shrink-0">
                              {isSelectedUltra
                                ? 'ULTRA'
                                : (selectedCatalogItem.rarity || 'TACTICAL').toUpperCase()}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {selectedCatalogItem.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] font-mono text-[#FFD21F] uppercase shrink-0">
                          <span>{detailsExpanded ? 'Hide' : 'Details'}</span>
                          {detailsExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </button>

                      {detailsExpanded && (
                        <div
                          data-testid="mobile-marketplace-details-body"
                          className="px-3 pb-3 pt-2 border-t border-white/10 space-y-2.5 text-[12px]"
                        >
                          <p className="text-slate-200 leading-relaxed">
                            {selectedCatalogItem.description}
                          </p>
                          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                            <div className="p-2 rounded-[2px] bg-[#090B14] border border-white/10">
                              <span className="text-slate-400 text-[9px] block uppercase">
                                Ownership
                              </span>
                              <span
                                className={
                                  isSelectedEquipped
                                    ? 'text-emerald-400 font-bold'
                                    : isSelectedUnlocked
                                    ? 'text-[#16DDF0] font-bold'
                                    : 'text-[#FFD21F] font-bold'
                                }
                              >
                                {isSelectedEquipped
                                  ? 'EQUIPPED'
                                  : isSelectedUnlocked
                                  ? 'OWNED'
                                  : isSelectedUltra
                                  ? `DIAMONDS ONLY (${(selectedPricing?.effDiamonds ?? selectedCatalogItem.diamondCost ?? 6000).toLocaleString()} ♦)`
                                  : 'LOCKED'}
                              </span>
                            </div>
                            <div className="p-2 rounded-[2px] bg-[#090B14] border border-white/10">
                              <span className="text-slate-400 text-[9px] block uppercase">
                                {operatorDossier ? 'Team Identity' : 'Category'}
                              </span>
                              <span className="text-white font-bold uppercase truncate block">
                                {operatorDossier
                                  ? operatorDossier.teamIdentity
                                  : selectedCatalogItem.targetWeaponLabel ||
                                    selectedCatalogItem.category.replace('_', ' ')}
                              </span>
                            </div>
                          </div>

                          {operatorDossier && (
                            <div className="space-y-2">
                              <div>
                                <div className="font-mono text-[10px] text-[#16DDF0] uppercase font-bold mb-1">
                                  Visual Features
                                </div>
                                <ul className="space-y-1 text-[11px] text-slate-300">
                                  {operatorDossier.visualFeatures.map((feat) => (
                                    <li key={feat} className="flex items-center gap-1.5">
                                      <span className="w-1 h-1 rounded-full bg-[#FFD21F] shrink-0" />
                                      <span>{feat}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <div className="font-mono text-[10px] text-slate-400 uppercase font-bold mb-1">
                                  Standard Equipment
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {operatorDossier.equipment.map((eq) => (
                                    <span
                                      key={eq}
                                      className="px-2 py-0.5 rounded-[2px] bg-[#181F2E] border border-white/12 font-mono text-[10px] text-slate-200"
                                    >
                                      {eq}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Active Special Offers Strip */}
                  {(marketplaceTab === 'all' || marketplaceTab === 'special_offers') &&
                    activeOffers.length > 0 && (
                      <div className="space-y-1.5">
                        {activeOffers.map((off) => (
                          <div
                            key={off.offerId}
                            className="p-2.5 rounded-[3px] border border-[#FFD21F]/70 bg-[#1a1526] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <Tag className="w-3.5 h-3.5 text-[#FFD21F] shrink-0" />
                                <span className="font-display font-bold text-[12px] text-white uppercase truncate">
                                  {off.title}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-[2px] bg-[#FFD21F] text-[#090B14] font-mono text-[9px] font-black shrink-0">
                                  -{off.discountPercent}%
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300 truncate mt-0.5">
                                {off.subtitle}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Operator Suits Selector Strip / Grid when in Operator Suits tab */}
                  {marketplaceTab === 'character_skin' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          All {filteredCatalog.length} Operators · Tap to Preview
                        </span>
                        <span className="font-mono text-[10px] text-[#16DDF0]">
                          Preview Never Auto-Equips
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {filteredCatalog.map((suit) => {
                          const isUnlocked = profile.unlockedCosmetics.includes(suit.id);
                          const isEquipped = profile.equipped?.character_skin === suit.id;
                          const isSelected = resolvedCharSkinId === suit.id;
                          const meta = getOperatorDossierMeta(suit.id);
                          const pricing = getItemPricing(suit);
                          return (
                            <button
                              key={suit.id}
                              type="button"
                              data-testid={`mobile-operator-card-${suit.id}`}
                              onClick={() => handlePreviewItem(suit)}
                              className={`p-2.5 text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors ${
                                isSelected ? 'oz-mobile-card-active' : 'oz-mobile-card'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="w-3.5 h-3.5 rounded-[2px] border border-white/30 shrink-0"
                                    style={{ backgroundColor: suit.primaryHex }}
                                  />
                                  <span
                                    className="w-2.5 h-3.5 rounded-[2px] border border-white/25 shrink-0"
                                    style={{ backgroundColor: suit.accentHex }}
                                  />
                                </div>
                                <span
                                  className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[9px] font-bold uppercase shrink-0 ${
                                    isEquipped
                                      ? 'bg-[#FFD21F] text-[#090B14]'
                                      : isUnlocked
                                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                                      : 'bg-[#090B14] text-amber-300 border border-amber-400/35'
                                  }`}
                                >
                                  {isEquipped
                                    ? 'EQUIPPED'
                                    : isUnlocked
                                    ? 'OWNED'
                                    : `${pricing.effCoins} N`}
                                </span>
                              </div>
                              <div>
                                <div className="font-display font-bold text-[13px] text-white uppercase leading-tight truncate">
                                  {suit.name.split(' [')[0]}
                                </div>
                                <div className="font-mono text-[9px] text-slate-400 truncate mt-0.5">
                                  {meta.teamIdentity}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Weapon Quick Selector Strip when browsing Gun Skins */}
                  {marketplaceTab === 'weapon_skin' && (
                    <div className="space-y-1.5">
                      <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Preview Skin on Weapon
                      </span>
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar oz-mobile-scroll-x pb-0.5">
                        {ALL_WEAPONS_LIST.slice(0, 20).map((w) => {
                          const isCur = stageWeaponId === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => {
                                AudioManager.playUiClick();
                                onSelectWeapon(w.id);
                                setMarketplacePreviewMode('weapon');
                              }}
                              className={`min-h-[32px] px-2.5 rounded-[3px] border font-display font-bold text-[11px] uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                                isCur
                                  ? 'bg-[#16DDF0] text-[#090B14] border-[#16DDF0]'
                                  : 'bg-[#111725] text-slate-300 border-white/12'
                              }`}
                            >
                              {w.shortCode || w.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* General Catalog Grid (Weapons, Ultra Legendaries, All Items, Emblems/Banners) */}
                  {marketplaceTab !== 'character_skin' && visibleCatalogItems.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          {filteredCatalog.length} Item{filteredCatalog.length === 1 ? '' : 's'}
                        </span>
                        {marketplaceTab === 'ultra_legendary' && (
                          <span className="font-mono text-[10px] text-[#16DDF0] uppercase">
                            Diamonds Only · 6,000–10,000 ♦
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {visibleCatalogItems.map((item) => {
                          const isUltra = item.rarity === 'ultra_legendary';
                          const isUnlocked = profile.unlockedCosmetics.includes(item.id);
                          const isEquipped =
                            item.category === 'weapon_skin'
                              ? ProgressionManager.getEffectiveSkinForWeapon(
                                  profile,
                                  item.targetWeaponId || selectedWeapon
                                ) === item.id
                              : profile.equipped[item.category] === item.id;
                          const isSelected = selectedCatalogItem?.id === item.id;
                          const pricing = getItemPricing(item);

                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-testid={`marketplace-item-${item.id}`}
                              onClick={() => handlePreviewItem(item)}
                              className={`p-2.5 text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors ${
                                isSelected ? 'oz-mobile-card-active' : 'oz-mobile-card'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1">
                                  <div className="flex items-center gap-1">
                                    <span
                                      className="w-3 h-3 rounded-[2px] border border-white/25"
                                      style={{ backgroundColor: item.primaryHex }}
                                    />
                                    <span
                                      className="w-3 h-3 rounded-[2px] border border-white/25"
                                      style={{ backgroundColor: item.accentHex }}
                                    />
                                  </div>
                                  <span
                                    className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[9px] font-bold uppercase shrink-0 ${
                                      isEquipped
                                        ? 'bg-emerald-500 text-[#090B14]'
                                        : isUltra
                                        ? 'bg-[#16DDF0]/20 text-[#16DDF0] border border-[#16DDF0]/50'
                                        : isUnlocked
                                        ? 'bg-slate-800 text-emerald-300'
                                        : 'bg-[#090B14] text-[#FFD21F]'
                                    }`}
                                  >
                                    {isEquipped
                                      ? 'EQUIPPED'
                                      : isUnlocked
                                      ? 'OWNED'
                                      : isUltra
                                      ? `💎 ${pricing.effDiamonds.toLocaleString()}`
                                      : `${pricing.effCoins} N`}
                                  </span>
                                </div>

                                <div className="font-display font-bold text-[12px] text-white uppercase leading-snug line-clamp-1">
                                  {item.name}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400 truncate">
                                  {item.targetWeaponLabel
                                    ? item.targetWeaponLabel
                                    : item.category === 'character_skin'
                                    ? 'Operator Suit'
                                    : item.category.replace('_', ' ')}
                                </div>
                              </div>

                              <div className="flex items-center justify-between pt-1.5 border-t border-white/10 font-mono text-[10px]">
                                <span className="text-slate-400 uppercase truncate">
                                  {isSelected ? 'Previewing' : 'Tap to Inspect'}
                                </span>
                                {isUltra && !isUnlocked ? (
                                  <span className="text-[#16DDF0] font-bold shrink-0">
                                    ♦ ONLY
                                  </span>
                                ) : pricing.effDiamonds > 0 && !isUnlocked ? (
                                  <span className="text-[#16DDF0] font-bold shrink-0">
                                    {pricing.effDiamonds} 💎
                                  </span>
                                ) : null}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {remainingCount > 0 && (
                        <button
                          type="button"
                          data-testid="mobile-marketplace-load-more"
                          onClick={() => setVisibleCount((c) => c + 24)}
                          className="w-full min-h-[44px] rounded-[3px] bg-[#111725] border border-white/15 text-[#16DDF0] font-display font-bold text-[12px] uppercase tracking-wider cursor-pointer"
                        >
                          Show More ({remainingCount} Remaining)
                        </button>
                      )}
                    </div>
                  )}

                  {/* Phase F & G: Real 3D Supply Crates & Five-Weapon Vault */}
                  {marketplaceTab === 'crates' && (
                    <SupplyCratesMarketplacePanel
                      sessionToken={sessionToken}
                      playerDiamonds={profile.diamonds ?? 0}
                      playerCoins={profile.credits}
                      unlockedCosmetics={profile.unlockedCosmetics}
                      compactMobile={true}
                      onWalletUpdated={(wallet) => onServerWalletSynced?.(wallet)}
                      onEquipWonItem={(itemId, wepId) => {
                        if (wepId) {
                          onSelectWeapon(wepId);
                          onEquipSkinForWeapon?.(wepId, itemId);
                        } else {
                          onUnlockOrEquipCosmetic(itemId);
                        }
                      }}
                    />
                  )}

                  {/* Supply Crates & Exchange Bundles */}
                  {filteredBundles.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <span className="font-mono text-[10px] font-bold text-[#FFD21F] uppercase tracking-wider block">
                        Supply Crates &amp; Currency Exchange
                      </span>
                      <div className="space-y-2">
                        {filteredBundles.map((bundle) => {
                          const isClaimed =
                            bundle.oneTimeOnly &&
                            (profile.claimedBundles || []).includes(bundle.id);
                          return (
                            <div
                              key={bundle.id}
                              data-testid={`marketplace-bundle-${bundle.id}`}
                              onClick={() => setMarketplacePreviewMode('crate')}
                              className="oz-mobile-card p-3 flex items-center justify-between gap-3 cursor-pointer"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5 text-[#FFD21F] shrink-0" />
                                  <span className="font-display font-bold text-[13px] text-white uppercase truncate">
                                    {bundle.name}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
                                  {bundle.description}
                                </p>
                              </div>
                              <button
                                type="button"
                                data-testid={`buy-bundle-${bundle.id}`}
                                disabled={isClaimed}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isClaimed) return;
                                  AudioManager.playUiConfirm();
                                  setMarketplacePreviewMode('crate');
                                  onPurchaseSupplyBundle?.(bundle.id);
                                  setMarketplaceFeedback(`Processed ${bundle.name}.`);
                                }}
                                className={`min-h-[42px] px-3 rounded-[3px] font-display font-bold text-[11px] uppercase whitespace-nowrap shrink-0 ${
                                  isClaimed
                                    ? 'bg-slate-800 text-slate-400 cursor-not-allowed'
                                    : 'oz-mobile-cta cursor-pointer'
                                }`}
                              >
                                {isClaimed
                                  ? 'CLAIMED'
                                  : bundle.costType === 'diamonds'
                                  ? `${bundle.costAmount} 💎`
                                  : `${bundle.costAmount} N`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Empty search state */}
                  {filteredCatalog.length === 0 && filteredBundles.length === 0 && (
                    <div className="oz-mobile-panel p-6 text-center space-y-2">
                      <div className="font-display font-bold text-[14px] text-white uppercase">
                        No Matching Items
                      </div>
                      <p className="text-[12px] text-slate-400">
                        Try clearing your search or switching marketplace categories.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setMarketplaceTab('all');
                        }}
                        className="min-h-[40px] px-4 rounded-[3px] bg-[#FFD21F] text-[#090B14] font-display font-bold text-[12px] uppercase cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Sticky Bottom Primary Action Bar (Equip / Purchase / Preview Status) */}
          {marketplaceTab !== 'redeem_code' && selectedCatalogItem && marketplacePreviewMode !== 'crate' && (
            <div
              data-testid="mobile-marketplace-sticky-cta"
              className="shrink-0 px-3 py-2 bg-[#0d1220] border-t border-white/15 flex items-center justify-between gap-2 z-20"
            >
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[9px] text-[#16DDF0] uppercase font-bold truncate">
                  {isSelectedEquipped
                    ? 'CURRENTLY EQUIPPED'
                    : isSelectedUnlocked
                    ? 'OWNED IN INVENTORY'
                    : isSelectedUltra
                    ? 'SPECIAL FINISH · DIAMONDS ONLY'
                    : 'SELECTED ITEM'}
                </div>
                <div className="font-display font-bold text-[13px] text-white uppercase truncate">
                  {selectedCatalogItem.name}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!isSelectedUnlocked &&
                  !isSelectedUltra &&
                  selectedPricing &&
                  selectedPricing.effDiamonds > 0 && (
                    <button
                      type="button"
                      data-testid="mobile-marketplace-buy-diamonds-btn"
                      onClick={() => handlePrimaryAction('diamonds')}
                      className={`min-h-[44px] px-3 rounded-[3px] font-display font-black text-[11px] uppercase whitespace-nowrap cursor-pointer ${
                        (profile.diamonds ?? 0) < selectedPricing.effDiamonds
                          ? 'bg-slate-800 text-cyan-300/80 border border-cyan-500/35'
                          : 'bg-[#16DDF0] text-[#090B14]'
                      }`}
                    >
                      {selectedPricing.effDiamonds.toLocaleString()} Diamonds
                    </button>
                  )}

                <button
                  type="button"
                  data-testid="marketplace-primary-cta-btn"
                  onClick={() => handlePrimaryAction(isSelectedUltra ? 'diamonds' : 'coins')}
                  className={`min-h-[44px] px-3.5 rounded-[3px] font-display font-black text-[11px] uppercase tracking-wider whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer ${
                    isSelectedEquipped
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/60'
                      : isSelectedUltra && !isSelectedUnlocked && !isDeveloperAccess
                      ? (profile.diamonds ?? 0) <
                        (selectedPricing?.effDiamonds ?? selectedCatalogItem.diamondCost ?? 6000)
                        ? 'bg-slate-800 text-cyan-300/80 border border-cyan-500/35'
                        : 'bg-[#16DDF0] text-[#090B14] border border-cyan-300'
                      : !isSelectedUnlocked &&
                        profile.credits < (selectedPricing?.effCoins ?? selectedCatalogItem.creditCost)
                      ? 'bg-slate-800 text-amber-300/80 border border-amber-400/35'
                      : 'oz-mobile-cta'
                  }`}
                >
                  {isSelectedEquipped ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>EQUIPPED</span>
                    </>
                  ) : isSelectedUnlocked ? (
                    <span>EQUIP NOW</span>
                  ) : isSelectedUltra ? (
                    isDeveloperAccess ? (
                      <span>DEV EQUIP</span>
                    ) : (
                      <span>
                        {(selectedPricing?.effDiamonds ?? selectedCatalogItem.diamondCost ?? 6000).toLocaleString()}{' '}
                        Diamonds
                      </span>
                    )
                  ) : (
                    <span>
                      {(selectedPricing?.effCoins ?? selectedCatalogItem.creditCost).toLocaleString()}{' '}
                      N-Coins
                    </span>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
