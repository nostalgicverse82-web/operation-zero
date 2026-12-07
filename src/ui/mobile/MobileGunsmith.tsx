import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Crosshair,
  Play,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  ALL_WEAPONS_LIST,
  WEAPONS,
  WeaponCategory,
  WeaponId,
} from '../../../shared/weapons';
import { getWeaponOpticConfig } from '../../../shared/weaponOptics';
import { AudioManager } from '../../core/AudioManager';
import {
  COSMETIC_CATALOG,
  PlayerProfileData,
  ProgressionManager,
  PurchaseCurrency,
} from '../../progression/ProgressionManager';
import { isActiveCatalogueCosmetic } from '../../progression/weaponFinishCatalog';
import { getWeaponSkinPalette } from '../../world/weaponSkinSystem';
import {
  CameraPresetId,
  computeNormalizedWeaponStats,
  computeShowroomWeaponStats,
} from '../WeaponPreview3D';
import { MobileShowcase3D } from './MobileShowcase3D';
import { filterCatalogBySearch } from './mobileCameraFraming';

export type MobileGunsmithTabId =
  | 'stats'
  | 'factory'
  | 'ultra'
  | 'optics'
  | 'attachments'
  | 'slot';

export interface MobileGunsmithProps {
  profile: PlayerProfileData;
  selectedWeapon: WeaponId;
  onSelectWeapon: (w: WeaponId) => void;
  activePresetSlots: WeaponId[];
  onAssignWeaponToSlot: (slotIndex: number, weaponId: WeaponId) => void;
  onEquipSkinForWeapon?: (weaponId: WeaponId, skinId: string) => void;
  onPurchaseWithCurrency?: (
    id: string,
    currency: PurchaseCurrency,
    targetWeaponId?: WeaponId
  ) => void;
  onUnlockOrEquipCosmetic: (id: string) => void;
  onUnlockAllUltraLegendaries?: () => void;
  onOpenArmory: () => void;
  onOpenMarketplace: () => void;
  onStartTraining: () => void;
  isDeveloperAccess: boolean;
  viewportWidth: number;
  viewportHeight: number;
  isLandscape: boolean;
}

const GUNSMITH_TABS: Array<{ id: MobileGunsmithTabId; label: string }> = [
  { id: 'stats', label: 'Stats' },
  { id: 'factory', label: 'Factory' },
  { id: 'ultra', label: 'Ultra Finishes' },
  { id: 'optics', label: 'Optics' },
  { id: 'attachments', label: 'Rig & Parts' },
  { id: 'slot', label: 'Slot & Actions' },
];

const WEAPON_PICKER_CATEGORIES: Array<'All' | WeaponCategory> = [
  'All',
  'Rifle',
  'SMG',
  'Sniper',
  'Shotgun',
  'DMR',
  'LMG',
  'Pistol',
  'Launcher',
  'Bow',
  'Experimental',
];

export const MobileGunsmith: React.FC<MobileGunsmithProps> = ({
  profile,
  selectedWeapon,
  onSelectWeapon,
  activePresetSlots,
  onAssignWeaponToSlot,
  onEquipSkinForWeapon,
  onPurchaseWithCurrency,
  onUnlockOrEquipCosmetic,
  onUnlockAllUltraLegendaries,
  onOpenArmory,
  onOpenMarketplace,
  onStartTraining,
  isDeveloperAccess,
  viewportWidth,
  viewportHeight,
  isLandscape,
}) => {
  const [activeTab, setActiveTab] = useState<MobileGunsmithTabId>('stats');
  const [previewSkinOverride, setPreviewSkinOverride] = useState<string | null>(null);
  const [weaponPickerOpen, setWeaponPickerOpen] = useState<boolean>(false);
  const [weaponSearch, setWeaponSearch] = useState<string>('');
  const [weaponCategory, setWeaponCategory] = useState<'All' | WeaponCategory>('All');
  const [showcasePreset, setShowcasePreset] = useState<CameraPresetId>('tactical');

  const weaponDef = WEAPONS[selectedWeapon] || WEAPONS.assault_rifle;
  const equippedSkinId = ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon);
  const effectiveSkinId =
    previewSkinOverride &&
    ProgressionManager.isSkinCompatibleWithWeapon(previewSkinOverride, selectedWeapon)
      ? previewSkinOverride
      : equippedSkinId;

  const activeSkinItem = COSMETIC_CATALOG.find((c) => c.id === effectiveSkinId);
  const activePalette = getWeaponSkinPalette(effectiveSkinId);
  const opticCfg = getWeaponOpticConfig(selectedWeapon);
  const equippedSlotIdx = activePresetSlots.indexOf(selectedWeapon);

  const showroomStats = useMemo(
    () => computeShowroomWeaponStats(selectedWeapon),
    [selectedWeapon]
  );
  const normalizedStats = useMemo(
    () => computeNormalizedWeaponStats(selectedWeapon),
    [selectedWeapon]
  );

  const compatibleSkins = useMemo(
    () =>
      COSMETIC_CATALOG.filter(
        (c) =>
          c.category === 'weapon_skin' &&
          isActiveCatalogueCosmetic(c) &&
          ProgressionManager.isSkinCompatibleWithWeapon(c.id, selectedWeapon)
      ),
    [selectedWeapon]
  );

  const factoryAndStandardSkins = useMemo(
    () => compatibleSkins.filter((c) => c.rarity !== 'ultra_legendary'),
    [compatibleSkins]
  );

  const ultraSkins = useMemo(
    () => compatibleSkins.filter((c) => c.rarity === 'ultra_legendary' || c.animated),
    [compatibleSkins]
  );

  const pickerWeapons = useMemo(() => {
    const byCat = ALL_WEAPONS_LIST.filter(
      (w) => weaponCategory === 'All' || w.category === weaponCategory
    );
    return filterCatalogBySearch(
      byCat.map((w) => ({
        ...w,
        description: `${w.category} ${w.shortCode} ${w.fireMode}`,
      })),
      weaponSearch
    );
  }, [weaponCategory, weaponSearch]);

  const handleApplyOrPurchaseSkin = (skinId: string) => {
    AudioManager.playUiConfirm();
    setPreviewSkinOverride(skinId);
    if (skinId === 'wrap_factory_slate') {
      onEquipSkinForWeapon?.(selectedWeapon, 'wrap_factory_slate');
      return;
    }
    const item = COSMETIC_CATALOG.find((c) => c.id === skinId);
    if (!item) return;
    const isUnlocked = profile.unlockedCosmetics.includes(item.id);
    if (isUnlocked) {
      onEquipSkinForWeapon?.(selectedWeapon, item.id);
    } else if (item.rarity === 'ultra_legendary') {
      if (isDeveloperAccess) {
        onUnlockAllUltraLegendaries?.();
        onEquipSkinForWeapon?.(selectedWeapon, item.id);
      }
    } else if (onPurchaseWithCurrency) {
      onPurchaseWithCurrency(item.id, 'coins', selectedWeapon);
    } else {
      onUnlockOrEquipCosmetic(item.id);
    }
  };

  const showcaseBlock = (
    <MobileShowcase3D
      testId="mobile-gunsmith-showcase"
      subject="weapon"
      weaponId={selectedWeapon}
      skinId={effectiveSkinId}
      skinAccentHex={activeSkinItem?.accentHex || activePalette.previewAccentCss}
      title={weaponDef.name}
      subtitle={`${weaponDef.category} · ${activeSkinItem?.name || 'Factory Remastered'}`}
      badgeText={equippedSlotIdx !== -1 ? `SLOT ${equippedSlotIdx + 1}` : weaponDef.fireMode}
      badgeTone={equippedSlotIdx !== -1 ? 'gold' : 'cyan'}
      initialPreset={showcasePreset}
      showCallouts={activeTab === 'attachments'}
      viewportWidth={viewportWidth}
      viewportHeight={viewportHeight}
      isLandscape={isLandscape}
      fillHeight={isLandscape}
    />
  );

  const weaponHeaderBar = (
    <div className="shrink-0 px-2.5 py-1.5 bg-[#0d1220] border-b border-white/12 flex items-center justify-between gap-2 z-20">
      <button
        type="button"
        data-testid="mobile-gunsmith-weapon-picker-btn"
        onClick={() => {
          AudioManager.playUiClick();
          setWeaponPickerOpen(true);
        }}
        className="min-h-[38px] flex-1 min-w-0 px-2.5 py-1 rounded-[3px] bg-[#141c2e] border border-white/15 hover:border-[#FFD21F]/60 flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="min-w-0">
          <div className="font-mono text-[9px] text-[#16DDF0] uppercase font-bold">
            GUNSMITH · {weaponDef.category}
          </div>
          <div className="font-display font-bold text-[13px] text-white uppercase truncate">
            {weaponDef.name}
          </div>
        </div>
        <div className="flex items-center gap-1 text-[10px] font-mono text-[#FFD21F] uppercase shrink-0">
          <span>Change</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </div>
      </button>

      {/* Quick Loadout Slot Indicator Pills */}
      <div className="flex items-center gap-1 shrink-0">
        {activePresetSlots.map((slotWId, idx) => {
          const isCur = slotWId === selectedWeapon;
          return (
            <button
              key={`gs-slot-${idx}`}
              type="button"
              aria-label={`Select loadout slot ${idx + 1}`}
              onClick={() => {
                AudioManager.playUiClick();
                setPreviewSkinOverride(null);
                onSelectWeapon(slotWId);
              }}
              className={`w-8 h-[38px] rounded-[3px] border font-mono text-[10px] font-bold cursor-pointer ${
                isCur
                  ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                  : 'bg-[#111725] text-slate-300 border-white/12'
              }`}
            >
              S{idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      data-testid="mobile-gunsmith-page"
      className="flex-1 min-h-0 w-full h-full flex flex-col bg-[#090B14] text-[#F1F4F8] overflow-hidden relative"
    >
      {!isLandscape && weaponHeaderBar}

      {/* Main Content: Portrait stack vs Landscape 2-column split */}
      <div
        className={`flex-1 min-h-0 w-full flex ${
          isLandscape ? 'flex-row' : 'flex-col'
        } overflow-hidden`}
      >
        {/* 2. Large 3D Weapon Showcase */}
        {isLandscape ? (
          <div className="w-[48%] h-full shrink-0 border-r border-white/12 flex flex-col">
            {showcaseBlock}
          </div>
        ) : (
          showcaseBlock
        )}

        {/* 3. Tabbed Lower Control Deck (Single Focused Section at a Time) */}
        <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden bg-[#0b101d]">
          {isLandscape && weaponHeaderBar}
          {/* Section Tab Bar */}
          <div
            role="tablist"
            aria-label="Gunsmith Sections"
            className="shrink-0 px-2 py-1.5 bg-[#0e1424] border-b border-white/12 flex items-center gap-1.5 overflow-x-auto no-scrollbar oz-mobile-scroll-x"
          >
            {GUNSMITH_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`mobile-gunsmith-tab-${tab.id}`}
                  onClick={() => {
                    AudioManager.playUiClick();
                    setActiveTab(tab.id);
                    if (tab.id === 'optics') {
                      setShowcasePreset('optic');
                    } else if (showcasePreset === 'optic' || showcasePreset === 'ads') {
                      setShowcasePreset('tactical');
                    }
                  }}
                  className={`min-h-[34px] px-3 rounded-[3px] border font-display font-bold text-[11px] uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                      : 'bg-[#141c2e] text-slate-300 border-white/12'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Active Tab Panel Body */}
          <div
            data-testid={`mobile-gunsmith-panel-${activeTab}`}
            className="flex-1 min-h-0 oz-mobile-scroll p-2.5 space-y-2.5"
          >
            {activeTab === 'stats' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {showroomStats.map((stat) => (
                    <div
                      key={stat.id}
                      className="oz-mobile-card p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] text-slate-400 uppercase truncate">
                          {stat.label}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-white tabular-nums">
                          {stat.valueText}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#090B14] rounded-[1px] overflow-hidden border border-white/10">
                        <div
                          className="h-full bg-gradient-to-r from-[#16DDF0] to-[#FFD21F]"
                          style={{ width: `${stat.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="oz-mobile-panel p-2.5 grid grid-cols-3 gap-2 font-mono text-[10px]">
                  {normalizedStats.slice(0, 3).map((ns) => (
                    <div key={ns.id} className="min-w-0">
                      <span className="text-slate-400 block uppercase">{ns.label}</span>
                      <span className="text-white font-bold tabular-nums block">
                        {ns.valueText}
                      </span>
                      <span className="text-[#16DDF0] text-[9px] truncate block">
                        {ns.subText}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'factory' && (
              <div className="space-y-2">
                {/* Factory Original Reset Card */}
                <div
                  className={`p-3 flex items-center justify-between gap-2 ${
                    effectiveSkinId === 'wrap_factory_slate'
                      ? 'oz-mobile-card-active'
                      : 'oz-mobile-card'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-display font-bold text-[13px] text-white uppercase">
                      Factory Remastered Finish
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      Original machined alloy &amp; polymer finish
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="mobile-gunsmith-apply-factory"
                    onClick={() => handleApplyOrPurchaseSkin('wrap_factory_slate')}
                    className={`min-h-[40px] px-3 rounded-[3px] font-display font-bold text-[11px] uppercase shrink-0 cursor-pointer ${
                      equippedSkinId === 'wrap_factory_slate'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                        : 'oz-mobile-cta'
                    }`}
                  >
                    {equippedSkinId === 'wrap_factory_slate' ? 'APPLIED' : 'APPLY'}
                  </button>
                </div>

                {factoryAndStandardSkins
                  .filter((s) => s.id !== 'wrap_factory_slate')
                  .map((item) => {
                    const isUnlocked = profile.unlockedCosmetics.includes(item.id);
                    const isEquipped = equippedSkinId === item.id;
                    const isPreview = effectiveSkinId === item.id;
                    const pal = getWeaponSkinPalette(item.id);
                    return (
                      <div
                        key={item.id}
                        data-testid={`workshop-skin-${item.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setPreviewSkinOverride(item.id);
                        }}
                        className={`p-2.5 flex items-center justify-between gap-2 cursor-pointer ${
                          isPreview ? 'oz-mobile-card-active' : 'oz-mobile-card'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-3.5 h-3.5 rounded-[2px] border border-white/25 shrink-0"
                              style={{ backgroundColor: pal.previewPrimaryCss }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-[2px] border border-white/25 shrink-0"
                              style={{ backgroundColor: pal.previewAccentCss }}
                            />
                            <span className="font-display font-bold text-[13px] text-white uppercase truncate">
                              {item.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {item.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApplyOrPurchaseSkin(item.id);
                          }}
                          className={`min-h-[40px] px-3 rounded-[3px] font-display font-bold text-[11px] uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                            isEquipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                              : isUnlocked
                              ? 'bg-[#16DDF0] text-[#090B14]'
                              : 'oz-mobile-cta'
                          }`}
                        >
                          {isEquipped ? 'APPLIED' : isUnlocked ? 'APPLY' : `${item.creditCost} N`}
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}

            {activeTab === 'ultra' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[#16DDF0] uppercase font-bold">
                    Animated &amp; Ultra Legendary Finishes
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      AudioManager.playUiClick();
                      onOpenMarketplace();
                    }}
                    className="font-mono text-[10px] text-[#FFD21F] underline uppercase cursor-pointer"
                  >
                    Marketplace →
                  </button>
                </div>

                {ultraSkins.map((item) => {
                  const isUltra = item.rarity === 'ultra_legendary';
                  const isUnlocked = profile.unlockedCosmetics.includes(item.id);
                  const isEquipped = equippedSkinId === item.id;
                  const isPreview = effectiveSkinId === item.id;
                  const pal = getWeaponSkinPalette(item.id);
                  return (
                    <div
                      key={item.id}
                      data-testid={`workshop-skin-${item.id}`}
                      onClick={() => {
                        AudioManager.playUiClick();
                        setPreviewSkinOverride(item.id);
                      }}
                      className={`p-2.5 flex items-center justify-between gap-2 cursor-pointer ${
                        isPreview ? 'oz-mobile-card-active' : 'oz-mobile-card'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#16DDF0] shrink-0" />
                          <span className="font-display font-bold text-[13px] text-white uppercase truncate">
                            {item.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span
                            className="w-3 h-3 rounded-[2px] border border-white/25"
                            style={{ backgroundColor: pal.previewPrimaryCss }}
                          />
                          <span
                            className="w-3 h-3 rounded-[2px] border border-white/25"
                            style={{ backgroundColor: pal.previewSecondaryCss }}
                          />
                          <span
                            className="w-3 h-3 rounded-[2px] border border-white/25"
                            style={{ backgroundColor: pal.previewAccentCss }}
                          />
                          <span className="font-mono text-[10px] text-slate-400 truncate">
                            {isUltra ? 'Ultra Legendary 3D' : 'Animated Finish'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApplyOrPurchaseSkin(item.id);
                        }}
                        className={`min-h-[40px] px-3 rounded-[3px] font-display font-bold text-[11px] uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                          isEquipped
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                            : isUnlocked
                            ? 'bg-[#16DDF0] text-[#090B14]'
                            : isUltra && !isDeveloperAccess
                            ? 'bg-[#111725] text-slate-300 border border-white/20'
                            : 'oz-mobile-cta'
                        }`}
                      >
                        {isEquipped
                          ? 'APPLIED'
                          : isUnlocked
                          ? 'APPLY'
                          : isUltra
                          ? isDeveloperAccess
                            ? 'DEV APPLY'
                            : 'PREVIEW'
                          : `${item.creditCost} N`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'optics' && (
              <div className="space-y-2.5">
                <div className="oz-mobile-card p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Crosshair className="w-4 h-4 text-[#16DDF0]" />
                      <span className="font-display font-bold text-[14px] text-white uppercase">
                        {opticCfg.kind.replace('_', ' ')} Optic System
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-[2px] bg-[#16DDF0]/15 border border-[#16DDF0]/50 font-mono text-[10px] text-[#16DDF0] font-bold">
                      {opticCfg.zoomFov}° ADS FOV
                    </span>
                  </div>
                  <p className="text-[12px] text-slate-300 leading-relaxed">
                    Precision rail-mounted sight picture calibrated to {weaponDef.name}&apos;s
                    ballistic profile ({weaponDef.maxRange}m max effective range).
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setShowcasePreset('optic');
                      }}
                      className="min-h-[42px] rounded-[3px] bg-[#111725] border border-[#16DDF0]/50 text-[#16DDF0] font-display font-bold text-[12px] uppercase cursor-pointer"
                    >
                      Optic Close-Up
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setShowcasePreset('ads');
                      }}
                      className="min-h-[42px] rounded-[3px] bg-[#FFD21F] text-[#090B14] font-display font-bold text-[12px] uppercase cursor-pointer"
                    >
                      Inspect ADS Sight
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'attachments' && (
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['RECEIVER', 'Upper & Lower CNC Alloy'],
                  ['BARREL', 'Chrome-Lined Shroud & Muzzle'],
                  ['OPTIC RAIL', `${opticCfg.kind.replace('_', ' ')} (${opticCfg.zoomFov}°)`],
                  ['MAGAZINE', `${weaponDef.magazineSize} Rd Detachable Feed`],
                  ['BOLT / ACTION', `${weaponDef.fireMode} Reciprocating`],
                  ['STOCK RIG', 'Recoil-Dampened Cheek Riser'],
                ].map(([part, desc]) => (
                  <div key={part} className="oz-mobile-card p-2.5 space-y-0.5">
                    <div className="flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-400">
                      <Check className="w-3 h-3 shrink-0" />
                      <span className="truncate">{part}</span>
                    </div>
                    <div className="text-[11px] text-slate-300 leading-snug">{desc}</div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'slot' && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <span className="font-mono text-[10px] text-slate-400 uppercase font-bold block">
                    Assign {weaponDef.name} to Active Loadout Slot
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {[0, 1, 2, 3].map((slotIdx) => {
                      const curId = activePresetSlots[slotIdx];
                      const curWep = WEAPONS[curId];
                      const isAssigned = curId === selectedWeapon;
                      return (
                        <button
                          key={`assign-slot-${slotIdx}`}
                          type="button"
                          data-testid={`mobile-gunsmith-assign-slot-${slotIdx + 1}`}
                          onClick={() => {
                            AudioManager.playUiConfirm();
                            onAssignWeaponToSlot(slotIdx, selectedWeapon);
                          }}
                          className={`min-h-[54px] p-2.5 text-left flex flex-col justify-center cursor-pointer ${
                            isAssigned ? 'oz-mobile-card-active' : 'oz-mobile-card'
                          }`}
                        >
                          <span className="font-mono text-[10px] font-bold text-[#FFD21F] uppercase">
                            Slot {slotIdx + 1} {isAssigned ? '· EQUIPPED' : ''}
                          </span>
                          <span className="font-display font-bold text-[12px] text-white uppercase truncate">
                            {curWep?.name || curId}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      AudioManager.playUiClick();
                      onOpenArmory();
                    }}
                    className="min-h-[46px] px-3 rounded-[3px] bg-[#181F2E] border border-white/20 text-white font-display font-bold text-[12px] uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5 text-[#16DDF0]" />
                    <span>Open Armory</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      AudioManager.playUiConfirm();
                      onStartTraining();
                    }}
                    className="min-h-[46px] px-3 oz-mobile-cta text-[12px] uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Test in Range</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Searchable 92-Weapon Picker Sheet */}
      {weaponPickerOpen && (
        <div
          data-testid="mobile-gunsmith-weapon-sheet"
          className="fixed inset-0 z-50 bg-black/80 flex flex-col justify-end"
          onClick={() => setWeaponPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[82dvh] bg-[#0d1220] border-t-2 border-[#FFD21F] rounded-t-md flex flex-col overflow-hidden"
          >
            <div className="px-3 py-2.5 border-b border-white/12 flex items-center justify-between gap-2">
              <span className="font-display font-bold text-[14px] text-white uppercase">
                Select Weapon ({pickerWeapons.length}/{ALL_WEAPONS_LIST.length})
              </span>
              <button
                type="button"
                aria-label="Close weapon picker"
                onClick={() => setWeaponPickerOpen(false)}
                className="w-9 h-9 rounded-[3px] bg-[#181F2E] flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 space-y-2 border-b border-white/10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  aria-label="Search 92 weapons"
                  value={weaponSearch}
                  onChange={(e) => setWeaponSearch(e.target.value)}
                  placeholder="Search all 92 weapons..."
                  className="w-full h-[38px] pl-8 pr-3 rounded-[3px] bg-[#090B14] border border-white/15 focus:border-[#FFD21F] text-[12px] text-white outline-none"
                />
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar oz-mobile-scroll-x">
                {WEAPON_PICKER_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setWeaponCategory(cat)}
                    className={`min-h-[30px] px-2.5 rounded-[2px] font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                      weaponCategory === cat
                        ? 'bg-[#FFD21F] text-[#090B14]'
                        : 'bg-[#141c2e] text-slate-300 border border-white/12'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-0 oz-mobile-scroll p-2.5 grid grid-cols-2 gap-2">
              {pickerWeapons.map((w) => {
                const isCur = w.id === selectedWeapon;
                const slotIdx = activePresetSlots.indexOf(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    data-testid={`mobile-gunsmith-pick-${w.id}`}
                    onClick={() => {
                      AudioManager.playUiClick();
                      setPreviewSkinOverride(null);
                      onSelectWeapon(w.id);
                      setWeaponPickerOpen(false);
                    }}
                    className={`p-2.5 text-left flex flex-col justify-between gap-1 cursor-pointer ${
                      isCur ? 'oz-mobile-card-active' : 'oz-mobile-card'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[9px] text-[#16DDF0] uppercase">
                        {w.category}
                      </span>
                      {slotIdx !== -1 && (
                        <span className="px-1.5 py-0.5 rounded-[2px] bg-[#FFD21F] text-[#090B14] font-mono text-[9px] font-black">
                          S{slotIdx + 1}
                        </span>
                      )}
                    </div>
                    <div className="font-display font-bold text-[12px] text-white uppercase truncate">
                      {w.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
