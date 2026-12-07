import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, ShoppingBag } from 'lucide-react';
import { WEAPONS, WeaponId } from '../../../shared/weapons';
import { AudioManager } from '../../core/AudioManager';
import {
  COSMETIC_CATALOG,
  CosmeticCategory,
  PlayerProfileData,
  ProgressionManager,
  PurchaseCurrency,
} from '../../progression/ProgressionManager';
import { isActiveCatalogueCosmetic } from '../../progression/weaponFinishCatalog';
import { MobileShowcase3D } from './MobileShowcase3D';
import { getOperatorDossierMeta } from './mobileCameraFraming';

export interface MobileLockerProps {
  profile: PlayerProfileData;
  selectedWeapon: WeaponId;
  lockerCategory: CosmeticCategory;
  setLockerCategory: (cat: CosmeticCategory) => void;
  lockerPreviewCharSkinId: string;
  setLockerPreviewCharSkinId: (id: string) => void;
  armoryPreviewSkinId: string;
  setArmoryPreviewSkinId: (id: string) => void;
  onUnlockOrEquipCosmetic: (id: string) => void;
  onPurchaseWithCurrency?: (
    id: string,
    currency: PurchaseCurrency,
    targetWeaponId?: WeaponId
  ) => void;
  onEquipSkinForWeapon?: (weaponId: WeaponId, skinId: string) => void;
  onOpenMarketplace: () => void;
  viewportWidth: number;
  viewportHeight: number;
  isLandscape: boolean;
}

export const MobileLocker: React.FC<MobileLockerProps> = ({
  profile,
  selectedWeapon,
  lockerCategory,
  setLockerCategory,
  lockerPreviewCharSkinId,
  setLockerPreviewCharSkinId,
  armoryPreviewSkinId,
  setArmoryPreviewSkinId,
  onUnlockOrEquipCosmetic,
  onPurchaseWithCurrency,
  onEquipSkinForWeapon,
  onOpenMarketplace,
  viewportWidth,
  viewportHeight,
  isLandscape,
}) => {
  const [selectedFlatCosmeticId, setSelectedFlatCosmeticId] = useState<string>('');
  const [detailsOpen, setDetailsOpen] = useState<boolean>(false);

  const equippedWeapon = WEAPONS[selectedWeapon] || WEAPONS.assault_rifle;

  const operatorItems = useMemo(
    () => COSMETIC_CATALOG.filter((c) => c.category === 'character_skin'),
    []
  );

  const effectiveCharSkinId = useMemo(() => {
    if (operatorItems.some((o) => o.id === lockerPreviewCharSkinId)) {
      return lockerPreviewCharSkinId;
    }
    const eq = profile.equipped?.character_skin;
    if (eq && operatorItems.some((o) => o.id === eq)) {
      return eq;
    }
    return operatorItems[0]?.id || 'char_vanguard_default';
  }, [lockerPreviewCharSkinId, operatorItems, profile.equipped?.character_skin]);

  const effectiveWeaponSkinId = useMemo(() => {
    if (
      armoryPreviewSkinId &&
      ProgressionManager.isSkinCompatibleWithWeapon(armoryPreviewSkinId, selectedWeapon)
    ) {
      return armoryPreviewSkinId;
    }
    return ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon);
  }, [armoryPreviewSkinId, profile, selectedWeapon]);

  const lockerItems = useMemo(
    () =>
      COSMETIC_CATALOG.filter(
        (c) =>
          c.category === lockerCategory &&
          isActiveCatalogueCosmetic(c) &&
          (c.category !== 'weapon_skin' ||
            ProgressionManager.isSkinCompatibleWithWeapon(c.id, selectedWeapon))
      ),
    [lockerCategory, selectedWeapon]
  );

  const inspectedItem = useMemo(() => {
    if (lockerCategory === 'character_skin') {
      return operatorItems.find((c) => c.id === effectiveCharSkinId) || operatorItems[0];
    }
    if (lockerCategory === 'weapon_skin') {
      return (
        lockerItems.find((c) => c.id === effectiveWeaponSkinId) ||
        lockerItems[0]
      );
    }
    return (
      lockerItems.find((c) => c.id === selectedFlatCosmeticId) ||
      lockerItems.find((c) => c.id === profile.equipped[lockerCategory]) ||
      lockerItems[0]
    );
  }, [
    lockerCategory,
    operatorItems,
    effectiveCharSkinId,
    lockerItems,
    effectiveWeaponSkinId,
    selectedFlatCosmeticId,
    profile.equipped,
  ]);

  const isInspectedUnlocked = inspectedItem
    ? profile.unlockedCosmetics.includes(inspectedItem.id)
    : false;
  const isInspectedEquipped = inspectedItem
    ? inspectedItem.category === 'weapon_skin'
      ? ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon) === inspectedItem.id
      : profile.equipped[inspectedItem.category] === inspectedItem.id
    : false;

  const dossier =
    lockerCategory === 'character_skin'
      ? getOperatorDossierMeta(effectiveCharSkinId)
      : null;

  const counts = useMemo(
    () => ({
      character_skin: operatorItems.length,
      weapon_skin: COSMETIC_CATALOG.filter(
        (c) =>
          c.category === 'weapon_skin' &&
          isActiveCatalogueCosmetic(c) &&
          ProgressionManager.isSkinCompatibleWithWeapon(c.id, selectedWeapon)
      ).length,
      emblem: COSMETIC_CATALOG.filter((c) => c.category === 'emblem').length,
      banner: COSMETIC_CATALOG.filter((c) => c.category === 'banner').length,
    }),
    [operatorItems.length, selectedWeapon]
  );

  const handleEquipOrUnlock = () => {
    if (!inspectedItem) return;
    AudioManager.playUiConfirm();
    if (isInspectedUnlocked) {
      if (inspectedItem.category === 'weapon_skin' && onEquipSkinForWeapon) {
        onEquipSkinForWeapon(selectedWeapon, inspectedItem.id);
      } else {
        onUnlockOrEquipCosmetic(inspectedItem.id);
      }
      return;
    }
    if (inspectedItem.rarity === 'ultra_legendary') return;
    if (onPurchaseWithCurrency) {
      onPurchaseWithCurrency(
        inspectedItem.id,
        'coins',
        inspectedItem.category === 'weapon_skin' ? selectedWeapon : undefined
      );
    } else {
      onUnlockOrEquipCosmetic(inspectedItem.id);
    }
  };

  const showcaseSection =
    lockerCategory === 'character_skin' || lockerCategory === 'weapon_skin' ? (
      <MobileShowcase3D
        testId="mobile-locker-showcase"
        subject={lockerCategory === 'character_skin' ? 'character' : 'weapon'}
        weaponId={selectedWeapon}
        characterSkinId={effectiveCharSkinId}
        skinId={effectiveWeaponSkinId}
        skinAccentHex={inspectedItem?.accentHex}
        title={
          lockerCategory === 'character_skin'
            ? inspectedItem?.name || 'Operator Chassis'
            : equippedWeapon.name
        }
        subtitle={
          lockerCategory === 'character_skin'
            ? `${dossier?.teamIdentity || 'SPECIAL OPS'} · ${dossier?.role || 'Operator'}`
            : inspectedItem?.name || 'Factory Remastered'
        }
        badgeText={isInspectedEquipped ? 'EQUIPPED' : isInspectedUnlocked ? 'OWNED' : 'LOCKED'}
        badgeTone={isInspectedEquipped ? 'emerald' : isInspectedUnlocked ? 'cyan' : 'gold'}
        viewportWidth={viewportWidth}
        viewportHeight={viewportHeight}
        isLandscape={isLandscape}
        fillHeight={isLandscape}
      />
    ) : (
      <div
        data-testid="mobile-locker-flat-preview"
        className={`w-full ${
          isLandscape ? 'h-full' : 'h-[168px]'
        } shrink-0 bg-gradient-to-br from-[#0e1528] via-[#131d34] to-[#090B14] border-b border-white/12 p-4 flex flex-col items-center justify-center text-center gap-2`}
      >
        <div
          className="w-16 h-16 rounded-[3px] border-2 flex items-center justify-center shadow-lg"
          style={{
            background: `linear-gradient(135deg, ${inspectedItem?.primaryHex || '#181F2E'}, ${
              inspectedItem?.accentHex || '#FFD21F'
            })`,
            borderColor: inspectedItem?.accentHex || '#FFD21F',
          }}
        >
          <span className="font-display font-black text-xl text-[#090B14]">
            {(inspectedItem?.name || 'OZ').slice(0, 2).toUpperCase()}
          </span>
        </div>
        <div>
          <div className="font-display font-bold text-[15px] text-white uppercase">
            {inspectedItem?.name}
          </div>
          <div className="font-mono text-[10px] text-slate-300 mt-0.5 max-w-xs">
            {inspectedItem?.description}
          </div>
        </div>
      </div>
    );

  const categoryBar = (
    <div className="shrink-0 px-2.5 py-1.5 bg-[#0d1220] border-b border-white/12 flex items-center gap-1.5 overflow-x-auto no-scrollbar oz-mobile-scroll-x z-20">
      {(
        [
          ['character_skin', `Operator Chassis (${counts.character_skin})`],
          ['weapon_skin', `Weapon Finishes (${counts.weapon_skin})`],
          ['emblem', `Emblems (${counts.emblem})`],
          ['banner', `Banners (${counts.banner})`],
        ] as Array<[CosmeticCategory, string]>
      ).map(([cat, label]) => {
        const isActive = lockerCategory === cat;
        return (
          <button
            key={cat}
            type="button"
            data-testid={`locker-tab-${cat}`}
            onClick={() => {
              AudioManager.playUiClick();
              setLockerCategory(cat);
            }}
            className={`min-h-[32px] px-2.5 rounded-[3px] border font-display font-bold text-[11px] uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                : 'bg-[#111725] text-slate-300 border-white/12'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      data-testid="mobile-locker-page"
      className="flex-1 min-h-0 w-full h-full flex flex-col bg-[#090B14] text-[#F1F4F8] overflow-hidden"
    >
      {!isLandscape && categoryBar}

      {/* Main Content: Portrait stack vs Landscape 2-column split */}
      <div
        className={`flex-1 min-h-0 w-full flex ${
          isLandscape ? 'flex-row' : 'flex-col'
        } overflow-hidden`}
      >
        {isLandscape && (
          <div className="w-[48%] h-full shrink-0 border-r border-white/12 flex flex-col">
            {showcaseSection}
          </div>
        )}

        <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
          {isLandscape && categoryBar}
          <div className="flex-1 min-h-0 oz-mobile-scroll">
            {!isLandscape && showcaseSection}

            <div className="p-2.5 space-y-2.5 pb-4">
              {/* Expandable Item Details */}
              {inspectedItem && (
                <div className="oz-mobile-panel overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={detailsOpen}
                    onClick={() => setDetailsOpen((v) => !v)}
                    className="w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-[13px] text-white uppercase truncate">
                        {inspectedItem.name}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 truncate">
                        {inspectedItem.description}
                      </div>
                    </div>
                    {detailsOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#FFD21F] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#FFD21F] shrink-0" />
                    )}
                  </button>
                  {detailsOpen && (
                    <div className="px-3 pb-3 pt-2 border-t border-white/10 space-y-2 text-[11px] text-slate-300">
                      <p>{inspectedItem.description}</p>
                      {dossier && (
                        <div className="flex flex-wrap gap-1">
                          {dossier.visualFeatures.map((f) => (
                            <span
                              key={f}
                              className="px-2 py-0.5 rounded-[2px] bg-[#181F2E] border border-white/10 font-mono text-[10px]"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="font-mono text-[10px] text-slate-400">
                        Cosmetics are purely visual and never alter weapon stats or hitboxes.
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Responsive Inventory Grid (Preview Only on Tap) */}
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-slate-400 uppercase font-bold">
                  Tap Card to Preview
                </span>
                <button
                  type="button"
                  onClick={() => {
                    AudioManager.playUiClick();
                    onOpenMarketplace();
                  }}
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-[#FFD21F] font-bold uppercase cursor-pointer"
                >
                  <ShoppingBag className="w-3 h-3" />
                  <span>Marketplace</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {lockerItems.map((item) => {
                  const isUnlocked = profile.unlockedCosmetics.includes(item.id);
                  const isEquipped =
                    item.category === 'weapon_skin'
                      ? ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon) ===
                        item.id
                      : profile.equipped[item.category] === item.id;
                  const isSelected = inspectedItem?.id === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`locker-item-${item.id}`}
                      onClick={() => {
                        AudioManager.playUiClick();
                        if (item.category === 'character_skin') {
                          setLockerPreviewCharSkinId(item.id);
                        } else if (item.category === 'weapon_skin') {
                          setArmoryPreviewSkinId(item.id);
                        } else {
                          setSelectedFlatCosmeticId(item.id);
                        }
                      }}
                      className={`p-2.5 text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors ${
                        isSelected ? 'oz-mobile-card-active' : 'oz-mobile-card'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <span
                            className="w-3.5 h-3.5 rounded-[2px] border border-white/25"
                            style={{ backgroundColor: item.primaryHex }}
                          />
                          <span
                            className="w-3 h-3.5 rounded-[2px] border border-white/25"
                            style={{ backgroundColor: item.accentHex }}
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
                          {isEquipped ? 'EQUIPPED' : isUnlocked ? 'OWNED' : `${item.creditCost} N`}
                        </span>
                      </div>
                      <div className="font-display font-bold text-[12px] text-white uppercase leading-tight line-clamp-1">
                        {item.name.split(' [')[0]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sticky Bottom Locker Equip Bar */}
          {inspectedItem && (
            <div
              data-testid="mobile-locker-sticky-cta"
              className="shrink-0 px-3 py-2 bg-[#0d1220] border-t border-white/15 flex items-center justify-between gap-2 z-20"
            >
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[9px] text-[#16DDF0] uppercase font-bold truncate">
                  {isInspectedEquipped
                    ? 'ACTIVE IN LOADOUT'
                    : isInspectedUnlocked
                    ? 'OWNED · READY TO EQUIP'
                    : 'LOCKED ITEM'}
                </div>
                <div className="font-display font-bold text-[13px] text-white uppercase truncate">
                  {inspectedItem.name}
                </div>
              </div>

              <button
                type="button"
                data-testid={`locker-equip-btn-${inspectedItem.id}`}
                onClick={handleEquipOrUnlock}
                className={`min-h-[44px] px-4 rounded-[3px] font-display font-black text-[12px] uppercase tracking-wider whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                  isInspectedEquipped
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/60'
                    : !isInspectedUnlocked && inspectedItem.rarity === 'ultra_legendary'
                    ? 'bg-[#181F2E] text-slate-300 border border-white/20'
                    : 'oz-mobile-cta'
                }`}
              >
                {isInspectedEquipped ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>EQUIPPED</span>
                  </>
                ) : isInspectedUnlocked ? (
                  <span>
                    EQUIP {lockerCategory === 'character_skin' ? 'OPERATOR' : 'ITEM'}
                  </span>
                ) : inspectedItem.rarity === 'ultra_legendary' ? (
                  <span>PREVIEW ONLY</span>
                ) : (
                  <span>UNLOCK {inspectedItem.creditCost} N</span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
