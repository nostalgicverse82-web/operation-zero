import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Box,
  Check,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  computeEquivalentDiamondPrice,
  type CratePoolItem,
  type CrateVisualVariant,
  type CurrencyRatioConfig,
  DEFAULT_CURRENCY_RATIO_CONFIG,
  DEFAULT_ECONOMY_REWARD_CONFIG,
  type EconomyOverviewStats,
  type EconomyRewardConfig,
  FIVE_WEAPON_VAULT_PRICE_DIAMONDS,
  SPECIAL_SKIN_MAX_DIAMONDS,
  SPECIAL_SKIN_MIN_DIAMONDS,
  type SupplyCrateDefinition,
} from '../../shared/economy';
import { type WeaponId } from '../../shared/weapons';
import {
  COSMETIC_CATALOG,
  MARKETPLACE_SUPPLY_BUNDLES,
} from '../progression/ProgressionManager';
import { CrateOpeningModal } from './CrateOpeningModal';
import { CratePreview3D } from './CratePreview3D';
import { WeaponPreview3D } from './WeaponPreview3D';

export interface DeveloperEconomyStudioProps {
  sessionToken: string;
  initialSubTab?: 'pricing' | 'overview' | 'rewards' | 'crates';
  marketplaceCatalog?: {
    overrides?: Record<
      string,
      {
        creditCost: number;
        diamondCost: number;
        costCoins?: number;
        costDiamonds?: number;
        currencyMode: 'coins' | 'diamonds' | 'both' | 'preview_only';
        available?: boolean;
      }
    >;
  };
  onCatalogMutated?: () => void;
}

type StudioSubTab = 'pricing' | 'overview' | 'rewards' | 'crates';

/**
 * PHASE E, F & K — OWNER MARKETPLACE ECONOMY STUDIO, OVERVIEW, REWARD CONFIG & CRATE CREATOR
 * Strictly Owner-authenticated via Bearer sessionToken against /api/developer/* endpoints.
 */
export const DeveloperEconomyStudio: React.FC<DeveloperEconomyStudioProps> = ({
  sessionToken,
  initialSubTab = 'pricing',
  marketplaceCatalog,
  onCatalogMutated,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>(initialSubTab);
  const [statusBanner, setStatusBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Overview, Reward Config & Crates state
  const [overview, setOverview] = useState<EconomyOverviewStats | null>(null);
  const [rewardDraft, setRewardDraft] = useState<EconomyRewardConfig>(
    structuredClone(DEFAULT_ECONOMY_REWARD_CONFIG)
  );
  const [currencyRatioDraft, setCurrencyRatioDraft] = useState<CurrencyRatioConfig>(
    structuredClone(DEFAULT_CURRENCY_RATIO_CONFIG)
  );
  const [crates, setCrates] = useState<SupplyCrateDefinition[]>([]);
  const [auditFilter, setAuditFilter] = useState<string>('ALL');

  // Split-workspace Marketplace Pricing Studio state
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [selectedProductId, setSelectedProductId] = useState<string>('ultra_m416_sovereign_plasma');
  const [editCoins, setEditCoins] = useState<number>(0);
  const [editDiamonds, setEditDiamonds] = useState<number>(6500);
  const [editCurrencyMode, setEditCurrencyMode] = useState<
    'coins' | 'diamonds' | 'both' | 'preview_only'
  >('diamonds');
  const [editAvailable, setEditAvailable] = useState<boolean>(true);
  const [savingPrice, setSavingPrice] = useState<boolean>(false);

  // Crate Creator Studio state
  const [editCrateId, setEditCrateId] = useState<string>('');
  const [crateName, setCrateName] = useState<string>('FIVE-WEAPON VAULT');
  const [crateSubtitle, setCrateSubtitle] = useState<string>('CURATED SPECIAL WEAPON COLLECTION');
  const [crateDesc, setCrateDesc] = useState<string>(
    'Guaranteed 1 of 5 Owner-curated Special weapon finishes with equal odds redistribution.'
  );
  const [crateVariant, setCrateVariant] = useState<CrateVisualVariant>('five_weapon_vault');
  const [crateIsVault, setCrateIsVault] = useState<boolean>(true);
  const [crateCurrency, setCrateCurrency] = useState<'diamonds' | 'coins'>('diamonds');
  const [cratePriceDiamonds, setCratePriceDiamonds] = useState<number>(
    FIVE_WEAPON_VAULT_PRICE_DIAMONDS
  );
  const [cratePriceCoins, setCratePriceCoins] = useState<number>(0);
  const [crateAccent, setCrateAccent] = useState<string>('#f59e0b');
  const [crateExcludeOwned, setCrateExcludeOwned] = useState<boolean>(true);
  const [cratePool, setCratePool] = useState<CratePoolItem[]>([]);
  const [addPoolItemId, setAddPoolItemId] = useState<string>('ultra_m416_sovereign_plasma');
  const [testAnimModalOpen, setTestAnimModalOpen] = useState<boolean>(false);

  const fetchEconomyStudioData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/developer/economy/overview', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const data = await res.json();
      if (data?.ok) {
        setOverview(data.overview || null);
        if (data.rewardConfig) setRewardDraft(data.rewardConfig);
        if (data.currencyRatioConfig) setCurrencyRatioDraft(data.currencyRatioConfig);
        if (Array.isArray(data.crates)) {
          setCrates(data.crates);
          if (cratePool.length === 0 && data.crates.length > 0) {
            loadCrateIntoEditor(data.crates[0]);
          }
        }
      }
    } catch {
      setStatusBanner({ ok: false, text: 'Failed to load Owner Economy Studio data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchEconomyStudioData();
  }, [sessionToken]);

  const loadCrateIntoEditor = (c: SupplyCrateDefinition) => {
    setEditCrateId(c.crateId);
    setCrateName(c.name);
    setCrateSubtitle(c.subtitle);
    setCrateDesc(c.description);
    setCrateVariant(c.visualVariant);
    setCrateIsVault(c.isFiveWeaponVault);
    setCrateCurrency(c.currencyMode);
    setCratePriceDiamonds(c.priceDiamonds);
    setCratePriceCoins(c.priceCoins);
    setCrateAccent(c.accentHex || '#f59e0b');
    setCrateExcludeOwned(c.excludeOwnedAndRedistribute);
    setCratePool(c.items.map((i) => ({ ...i })));
  };

  // Unified searchable product catalogue (92 Special skins, 7 Operators, Emblems, Banners, Bundles, Crates)
  const catalogEntries = useMemo(() => {
    const overrides = marketplaceCatalog?.overrides || {};
    const items = [
      ...COSMETIC_CATALOG.filter((c) => !c.archived && c.finishTier !== 'archived_legacy').map(
        (c) => {
          const ov = overrides[c.id];
          const isSpecial = c.category === 'weapon_skin' && c.rarity === 'ultra_legendary';
          return {
            id: c.id,
            name: c.name,
            category: isSpecial ? 'special_weapon' : c.category,
            rarity: c.rarity,
            isSpecialWeapon: isSpecial,
            targetWeaponId: c.targetWeaponId,
            defaultCoins: isSpecial ? 0 : c.creditCost,
            defaultDiamonds: c.diamondCost || 0,
            currentCoins: isSpecial ? 0 : (ov?.creditCost ?? ov?.costCoins ?? c.creditCost),
            currentDiamonds: ov?.diamondCost ?? ov?.costDiamonds ?? c.diamondCost ?? 0,
            currencyMode: (ov?.currencyMode || (isSpecial ? 'diamonds' : 'both')) as
              | 'coins'
              | 'diamonds'
              | 'both'
              | 'preview_only',
            available: ov?.available !== false,
            hasOverride: Boolean(ov),
          };
        }
      ),
      ...MARKETPLACE_SUPPLY_BUNDLES.map((b) => {
        const ov = overrides[b.id];
        return {
          id: b.id,
          name: b.name,
          category: 'bundle',
          rarity: 'tactical',
          isSpecialWeapon: false,
          targetWeaponId: undefined as WeaponId | undefined,
          defaultCoins: b.costType === 'coins' ? b.costAmount : 0,
          defaultDiamonds: b.costType === 'diamonds' ? b.costAmount : 0,
          currentCoins: ov?.creditCost ?? (b.costType === 'coins' ? b.costAmount : 0),
          currentDiamonds: ov?.diamondCost ?? (b.costType === 'diamonds' ? b.costAmount : 0),
          currencyMode: (ov?.currencyMode || b.costType) as
            | 'coins'
            | 'diamonds'
            | 'both'
            | 'preview_only',
          available: ov?.available !== false,
          hasOverride: Boolean(ov),
        };
      }),
    ];
    return items;
  }, [marketplaceCatalog]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogEntries.filter((p) => {
      if (catFilter !== 'ALL' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        (p.targetWeaponId || '').toLowerCase().includes(q)
      );
    });
  }, [catalogEntries, catFilter, searchQuery]);

  const selectedProduct =
    catalogEntries.find((p) => p.id === selectedProductId) || catalogEntries[0];

  const handleSelectProduct = (entry: (typeof catalogEntries)[number]) => {
    setSelectedProductId(entry.id);
    setEditCoins(entry.currentCoins);
    setEditDiamonds(entry.currentDiamonds);
    setEditCurrencyMode(entry.currencyMode);
    setEditAvailable(entry.available);
    setStatusBanner(null);
  };

  const handleSaveProductPrice = async (reset = false) => {
    if (!selectedProduct) return;
    setSavingPrice(true);
    setStatusBanner(null);
    try {
      const res = await fetch('/api/developer/marketplace/price', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify(
          reset
            ? { itemId: selectedProduct.id, reset: true }
            : {
                itemId: selectedProduct.id,
                creditCost: selectedProduct.isSpecialWeapon ? 0 : editCoins,
                diamondCost: editDiamonds,
                currencyMode: selectedProduct.isSpecialWeapon
                  ? editCurrencyMode === 'preview_only'
                    ? 'preview_only'
                    : 'diamonds'
                  : editCurrencyMode,
                available: editAvailable,
              }
        ),
      });
      const data = await res.json();
      setStatusBanner({ ok: Boolean(data.ok), text: data.message || 'Price updated.' });
      if (data.ok) {
        onCatalogMutated?.();
        void fetchEconomyStudioData();
      }
    } catch {
      setStatusBanner({ ok: false, text: 'Server request failed. Price was NOT saved.' });
    } finally {
      setSavingPrice(false);
    }
  };

  const handleSaveCurrencyRatio = async () => {
    setStatusBanner(null);
    try {
      const res = await fetch('/api/developer/economy/currency-ratio', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          baseOrdinaryCoins: currencyRatioDraft.baseOrdinaryCoins,
          baseOrdinaryDiamonds: currencyRatioDraft.baseOrdinaryDiamonds,
        }),
      });
      const data = await res.json();
      setStatusBanner({ ok: Boolean(data.ok), text: data.message || 'Currency anchor updated.' });
      if (data.ok && data.config) {
        setCurrencyRatioDraft(data.config);
        onCatalogMutated?.();
      }
    } catch {
      setStatusBanner({ ok: false, text: 'Failed to save currency anchor.' });
    }
  };

  const handleSaveRewardConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    try {
      const res = await fetch('/api/developer/economy/reward-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify(rewardDraft),
      });
      const data = await res.json();
      setStatusBanner({ ok: Boolean(data.ok), text: data.message || 'Reward config updated.' });
      if (data.ok && data.config) {
        setRewardDraft(data.config);
        void fetchEconomyStudioData();
      }
    } catch {
      setStatusBanner({ ok: false, text: 'Network error while saving reward configuration.' });
    }
  };

  const crateOddsSum = useMemo(
    () => Math.round(cratePool.reduce((acc, i) => acc + (Number(i.weightPct) || 0), 0) * 100) / 100,
    [cratePool]
  );

  const handleAddPoolItem = () => {
    if (!addPoolItemId || cratePool.some((i) => i.itemId === addPoolItemId)) return;
    const cat = COSMETIC_CATALOG.find((c) => c.id === addPoolItemId);
    if (!cat) return;
    const next = [
      ...cratePool,
      {
        itemId: cat.id,
        itemType: (cat.category === 'character_skin'
          ? 'character_skin'
          : cat.category === 'emblem'
            ? 'emblem'
            : cat.category === 'banner'
              ? 'banner'
              : 'weapon_skin') as CratePoolItem['itemType'],
        label: cat.name,
        weaponId: cat.targetWeaponId,
        rarity: cat.rarity,
        weightPct: crateIsVault ? 20 : 10,
      },
    ];
    setCratePool(next);
  };

  const handleEqualizeOdds = () => {
    if (cratePool.length === 0) return;
    const each = Math.round((100 / cratePool.length) * 100) / 100;
    setCratePool(
      cratePool.map((item, idx) => ({
        ...item,
        weightPct:
          idx === cratePool.length - 1
            ? Math.round((100 - each * (cratePool.length - 1)) * 100) / 100
            : each,
      }))
    );
  };

  const handleSaveCrate = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    try {
      const res = await fetch('/api/developer/crates/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          crateId: editCrateId || undefined,
          name: crateName,
          subtitle: crateSubtitle,
          description: crateDesc,
          visualVariant: crateVariant,
          isFiveWeaponVault: crateIsVault,
          currencyMode: crateCurrency,
          priceDiamonds: cratePriceDiamonds,
          priceCoins: cratePriceCoins,
          accentHex: crateAccent,
          excludeOwnedAndRedistribute: crateExcludeOwned,
          items: cratePool,
          active: true,
        }),
      });
      const data = await res.json();
      setStatusBanner({ ok: Boolean(data.ok), text: data.message || 'Crate saved.' });
      if (data.ok && Array.isArray(data.crates)) {
        setCrates(data.crates);
        if (data.crate) setEditCrateId(data.crate.crateId);
        void fetchEconomyStudioData();
      }
    } catch {
      setStatusBanner({ ok: false, text: 'Failed to save crate configuration.' });
    }
  };

  const handleControlCrate = async (crateId: string, action: 'pause' | 'resume' | 'end' | 'delete') => {
    try {
      const res = await fetch('/api/developer/crates/control', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ crateId, action }),
      });
      const data = await res.json();
      setStatusBanner({ ok: Boolean(data.ok), text: data.message || 'Crate updated.' });
      if (data.ok && Array.isArray(data.crates)) {
        setCrates(data.crates);
      }
    } catch {
      setStatusBanner({ ok: false, text: 'Crate control request failed.' });
    }
  };

  return (
    <div className="space-y-4" data-testid="developer-economy-studio">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'pricing' as const, label: '3D Marketplace Economy Studio', icon: Sparkles },
            { id: 'overview' as const, label: 'Economy Overview & Audit', icon: BarChart3 },
            { id: 'rewards' as const, label: 'Reward Config (3 Envs)', icon: Sliders },
            { id: 'crates' as const, label: '3D Crate Creator Studio', icon: Box },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setStatusBanner(null);
                }}
                data-testid={`eco-studio-tab-${t.id}`}
                className={`px-3 py-1.5 text-[11px] font-mono font-bold uppercase rounded-[2px] flex items-center gap-1.5 cursor-pointer ${
                  subTab === t.id
                    ? 'bg-amber-400 text-[#050811]'
                    : 'bg-[#0b1326] text-slate-300 border border-white/15 hover:border-white/35'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => void fetchEconomyStudioData()}
          className="px-2.5 py-1.5 text-[11px] font-mono uppercase bg-white/10 hover:bg-white/20 text-slate-200 rounded-[2px] flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {statusBanner && (
        <div
          className={`px-3.5 py-2.5 text-xs font-mono rounded-[2px] border ${
            statusBanner.ok
              ? 'bg-emerald-950/50 border-emerald-400/40 text-emerald-200'
              : 'bg-red-950/50 border-red-400/40 text-red-200'
          }`}
        >
          {statusBanner.text}
        </div>
      )}

      {/* SUB-TAB 1: LARGE SPLIT-WORKSPACE MARKETPLACE ECONOMY STUDIO WITH REAL 3D PREVIEW */}
      {subTab === 'pricing' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4" data-testid="studio-pricing-split">
          {/* LEFT: Searchable & Filterable Product Catalogue */}
          <div className="xl:col-span-6 p-4 bg-[#0b1122] border border-cyan-500/35 rounded-[3px] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-display font-black uppercase text-white">
                PRODUCT CATALOGUE ({filteredProducts.length} ITEMS)
              </h3>
              <span className="text-[10px] font-mono text-amber-300">
                SPECIAL WEAPON SKINS: 6,000–10,000 ♦ ONLY
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search weapon, skin, operator, bundle..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                />
              </div>
              {[
                { id: 'ALL', label: 'All' },
                { id: 'special_weapon', label: 'Special (92)' },
                { id: 'character_skin', label: 'Operators (7)' },
                { id: 'emblem', label: 'Emblems' },
                { id: 'banner', label: 'Banners' },
                { id: 'bundle', label: 'Bundles' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCatFilter(f.id)}
                  className={`px-2 py-1 text-[10px] font-mono font-bold uppercase rounded-[2px] cursor-pointer ${
                    catFilter === f.id
                      ? 'bg-cyan-500 text-[#050811]'
                      : 'bg-[#070b16] text-slate-300 border border-white/15'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
              {filteredProducts.map((entry) => {
                const isSel = entry.id === selectedProduct?.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectProduct(entry)}
                    className={`w-full text-left p-2.5 rounded-[2px] border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                      isSel
                        ? 'bg-amber-500/15 border-amber-400'
                        : 'bg-[#070b16] border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-display font-bold text-white uppercase truncate">
                        {entry.name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 flex items-center gap-2">
                        <span>{entry.category.replace('_', ' ').toUpperCase()}</span>
                        <span>·</span>
                        <span className="text-cyan-300">{entry.currencyMode.toUpperCase()}</span>
                        {entry.hasOverride && (
                          <span className="text-amber-300 font-bold">OVERRIDDEN</span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 text-xs font-mono">
                      {!entry.isSpecialWeapon && entry.currentCoins > 0 && (
                        <div className="text-amber-300">{entry.currentCoins.toLocaleString()} N</div>
                      )}
                      {entry.currentDiamonds > 0 && (
                        <div className="text-cyan-300 font-bold">
                          {entry.currentDiamonds.toLocaleString()} ♦
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Live Real 3D Preview + Authoritative Pricing Editor */}
          <div className="xl:col-span-6 p-4 bg-[#0b1122] border border-amber-400/35 rounded-[3px] flex flex-col gap-4">
            {selectedProduct && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-amber-400">
                      LIVE 3D ASSET INSPECTOR &amp; PRICE EDITOR
                    </div>
                    <h3 className="text-base font-display font-black uppercase text-white">
                      {selectedProduct.name}
                    </h3>
                    <div className="text-[10px] font-mono text-slate-400">
                      ID: {selectedProduct.id} · Rarity: {selectedProduct.rarity.toUpperCase()}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-white/10 text-cyan-300 rounded-[2px]">
                    {selectedProduct.isSpecialWeapon ? 'DIAMONDS ONLY' : selectedProduct.currencyMode}
                  </span>
                </div>

                {/* Actual 3D Model Preview Stage */}
                <div
                  className="w-full h-[250px] bg-[#060a14] border border-white/15 rounded-[2px] overflow-hidden"
                  data-testid="studio-live-3d-preview"
                >
                  {selectedProduct.category === 'character_skin' ? (
                    <WeaponPreview3D
                      weaponId="assault_rifle"
                      previewSubject="character"
                      characterSkinId={selectedProduct.id}
                      initialAnimMode="idle"
                      controlledCharView="orbit"
                    />
                  ) : selectedProduct.targetWeaponId || selectedProduct.category === 'weapon_skin' ? (
                    <WeaponPreview3D
                      weaponId={selectedProduct.targetWeaponId || 'assault_rifle'}
                      skinId={selectedProduct.id}
                      previewSubject="weapon"
                      initialAnimMode="turntable"
                    />
                  ) : (
                    <CratePreview3D variant="standard_supply" interactive compact />
                  )}
                </div>

                {/* Pricing Controls + Economic Value Ratio Guard */}
                <div className="p-2.5 bg-[#070d1b] border border-cyan-500/25 rounded-[2px] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <div className="text-slate-300">
                    Ordinary Value Anchor:{' '}
                    <span className="text-amber-300 font-bold">
                      {currencyRatioDraft.baseOrdinaryCoins.toLocaleString()} N-Coins
                    </span>{' '}
                    ={' '}
                    <span className="text-cyan-300 font-bold">
                      {currencyRatioDraft.baseOrdinaryDiamonds.toLocaleString()} Diamonds
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={100}
                      max={100000}
                      value={currencyRatioDraft.baseOrdinaryCoins}
                      onChange={(e) =>
                        setCurrencyRatioDraft((p) => ({
                          ...p,
                          baseOrdinaryCoins: Number(e.target.value),
                        }))
                      }
                      title="Anchor N-Coins"
                      className="w-20 px-1.5 py-0.5 bg-[#040812] border border-amber-400/35 text-amber-200 text-[11px] rounded-[2px]"
                    />
                    <span className="text-slate-500">:</span>
                    <input
                      type="number"
                      min={10}
                      max={50000}
                      value={currencyRatioDraft.baseOrdinaryDiamonds}
                      onChange={(e) =>
                        setCurrencyRatioDraft((p) => ({
                          ...p,
                          baseOrdinaryDiamonds: Number(e.target.value),
                        }))
                      }
                      title="Anchor Diamonds"
                      className="w-16 px-1.5 py-0.5 bg-[#040812] border border-cyan-400/35 text-cyan-200 text-[11px] rounded-[2px]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveCurrencyRatio()}
                      className="px-2 py-0.5 bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 rounded-[2px] cursor-pointer"
                    >
                      Save Ratio
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-mono text-amber-300 uppercase">
                      N-COINS PRICE {selectedProduct.isSpecialWeapon && '(LOCKED: DIAMONDS ONLY)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={selectedProduct.isSpecialWeapon}
                      value={selectedProduct.isSpecialWeapon ? 0 : editCoins}
                      onChange={(e) => setEditCoins(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#070b16] border border-amber-400/35 text-xs font-mono text-white rounded-[2px] disabled:opacity-45"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[11px] font-mono text-cyan-300 uppercase">
                        DIAMONDS PRICE {selectedProduct.isSpecialWeapon && '(6,000–10,000 ♦)'}
                      </label>
                      {!selectedProduct.isSpecialWeapon && editCoins > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditDiamonds(
                              computeEquivalentDiamondPrice(editCoins, currencyRatioDraft)
                            )
                          }
                          className="text-[10px] font-mono text-cyan-300 hover:text-white underline cursor-pointer"
                        >
                          Auto-Calc ({computeEquivalentDiamondPrice(editCoins, currencyRatioDraft)} ♦)
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min={selectedProduct.isSpecialWeapon ? SPECIAL_SKIN_MIN_DIAMONDS : 0}
                      max={selectedProduct.isSpecialWeapon ? SPECIAL_SKIN_MAX_DIAMONDS : 1000000}
                      value={editDiamonds}
                      onChange={(e) => setEditDiamonds(Number(e.target.value))}
                      data-testid="studio-edit-diamonds-input"
                      className="w-full px-3 py-2 bg-[#070b16] border border-cyan-400/40 text-xs font-mono text-white rounded-[2px]"
                    />
                  </div>
                </div>
                {!selectedProduct.isSpecialWeapon &&
                  editCurrencyMode === 'both' &&
                  editCoins > 0 &&
                  editDiamonds >= editCoins && (
                    <div className="px-3 py-2 bg-rose-500/15 border border-rose-400/50 rounded-[2px] text-[11px] font-mono text-rose-200 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-300" />
                      <span>
                        Inverted currency warning: Diamonds ({editDiamonds.toLocaleString()}) must be
                        strictly lower than N-Coins ({editCoins.toLocaleString()}). Click Auto-Calc to
                        apply the {currencyRatioDraft.baseOrdinaryCoins}:{currencyRatioDraft.baseOrdinaryDiamonds} anchor.
                      </span>
                    </div>
                  )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-mono text-slate-300 uppercase">
                      CURRENCY MODE
                    </label>
                    <select
                      value={selectedProduct.isSpecialWeapon ? (editCurrencyMode === 'preview_only' ? 'preview_only' : 'diamonds') : editCurrencyMode}
                      onChange={(e) =>
                        setEditCurrencyMode(
                          e.target.value as 'coins' | 'diamonds' | 'both' | 'preview_only'
                        )
                      }
                      className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                    >
                      <option value="diamonds">Diamonds ONLY</option>
                      {!selectedProduct.isSpecialWeapon && <option value="coins">N-Coins ONLY</option>}
                      {!selectedProduct.isSpecialWeapon && <option value="both">Both Currencies</option>}
                      <option value="preview_only">Preview Only (Disabled)</option>
                    </select>
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-xs font-mono text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editAvailable}
                        onChange={(e) => setEditAvailable(e.target.checked)}
                      />
                      Available in Public Marketplace
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    disabled={savingPrice}
                    onClick={() => void handleSaveProductPrice(false)}
                    data-testid="studio-save-price-btn"
                    className="flex-1 py-2.5 px-4 bg-gradient-to-r from-amber-400 to-yellow-300 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {savingPrice ? 'Publishing...' : 'Save & Publish Live Price'}
                  </button>
                  <button
                    type="button"
                    disabled={savingPrice}
                    onClick={() => void handleSaveProductPrice(true)}
                    className="py-2.5 px-3 bg-white/10 hover:bg-white/20 text-slate-200 font-mono text-xs uppercase rounded-[2px] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore Default
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: GENUINE BACKEND ECONOMY OVERVIEW & AUDIT LOG */}
      {subTab === 'overview' && (
        <div className="space-y-4" data-testid="studio-economy-overview">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total N-Coins Issued', value: overview?.totalCoinsIssued ?? 0, tone: 'text-amber-300' },
              { label: 'Total Diamonds Issued', value: overview?.totalDiamondsIssued ?? 0, tone: 'text-cyan-300' },
              { label: 'Normal Bot Kills / Coins', value: `${overview?.normalBotKillsRewarded ?? 0} / ${overview?.normalBotCoinsIssued ?? 0}N`, tone: 'text-emerald-300' },
              { label: 'Expert Bot Kills / Diamonds', value: `${overview?.expertBotKillsRewarded ?? 0} / ${overview?.expertBotDiamondsIssued ?? 0}♦`, tone: 'text-purple-300' },
              { label: 'Training Headshots Rewarded', value: `${overview?.trainingHeadshotsRewarded ?? 0} (${overview?.trainingHeadshotCoinsIssued ?? 0}N)`, tone: 'text-slate-200' },
              { label: 'Weapon Skin Purchases', value: `${overview?.weaponSkinPurchasesCount ?? 0} (${overview?.weaponSkinDiamondsSpent ?? 0}♦)`, tone: 'text-cyan-300' },
              { label: '3D Supply Crate Opens', value: `${overview?.crateOpensCount ?? 0} (${overview?.crateDiamondsSpent ?? 0}♦)`, tone: 'text-amber-300' },
              { label: 'Founders 100 Claims / Flags', value: `${overview?.founders100ClaimedCount ?? 0}/100 · ${overview?.suspiciousFlagsCount ?? 0} Flags`, tone: 'text-rose-300' },
            ].map((card) => (
              <div key={card.label} className="p-3 bg-[#0b1122] border border-white/12 rounded-[2px]">
                <div className="text-[10px] font-mono uppercase text-slate-400">{card.label}</div>
                <div className={`text-base sm:text-lg font-mono font-black mt-1 ${card.tone}`}>
                  {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
                </div>
              </div>
            ))}
          </div>

          {/* Audit Log Viewer */}
          <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[3px] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-display font-black uppercase text-white">
                  IMMUTABLE ECONOMY AUDIT LOG
                </h3>
              </div>
              <div className="flex flex-wrap gap-1">
                {['ALL', 'ELIMINATION_REWARD', 'TRAINING_HEADSHOT_REWARD', 'MARKETPLACE_PURCHASE', 'CRATE_OPEN', 'FOUNDERS_100_CLAIM', 'SUSPICIOUS_FARMING_FLAG', 'FAILED_TRANSACTION'].map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setAuditFilter(f)}
                      className={`px-2 py-0.5 text-[10px] font-mono uppercase rounded-[2px] cursor-pointer ${
                        auditFilter === f
                          ? 'bg-cyan-500 text-[#050811] font-bold'
                          : 'bg-[#070b16] text-slate-400 border border-white/10'
                      }`}
                    >
                      {f.replace(/_/g, ' ')}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
              {(overview?.recentAuditLogs || [])
                .filter((e) => auditFilter === 'ALL' || e.eventType === auditFilter)
                .map((log) => (
                  <div
                    key={log.logId}
                    className="p-2.5 bg-[#070b16] border border-white/10 rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 text-[9px] font-bold uppercase rounded-[2px] ${
                            log.validationResult === 'flagged' || log.validationResult === 'rejected'
                              ? 'bg-red-500/20 text-red-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {log.eventType}
                        </span>
                        <span className="text-white font-bold">{log.playerId}</span>
                        {log.rewardEnvironment && (
                          <span className="text-slate-400">[{log.rewardEnvironment}]</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {log.reason || log.rewardCategory} · TX: {log.transactionId}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-amber-300 mr-2">
                        {log.deltaCoins >= 0 ? `+${log.deltaCoins}` : log.deltaCoins} N
                      </span>
                      <span className="text-cyan-300">
                        {log.deltaDiamonds >= 0 ? `+${log.deltaDiamonds}` : log.deltaDiamonds} ♦
                      </span>
                      <div className="text-[10px] text-slate-500">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                ))}
              {(overview?.recentAuditLogs || []).length === 0 && (
                <div className="p-6 text-center text-xs font-mono text-slate-400">
                  No server economy audit events recorded yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: REWARD CONFIGURATION WORKSPACE (3 ENVIRONMENTS + DAILY LIMITS) */}
      {subTab === 'rewards' && (
        <form
          onSubmit={handleSaveRewardConfig}
          className="grid grid-cols-1 lg:grid-cols-3 gap-4"
          data-testid="studio-reward-config-form"
        >
          {/* Training Range */}
          <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[3px] space-y-3">
            <h3 className="text-sm font-display font-black uppercase text-emerald-300">
              1. TRAINING RANGE
            </h3>
            <div className="space-y-2 text-xs font-mono">
              <label className="block">
                <span className="text-slate-400">Normal / Body Kill (N-Coins)</span>
                <input
                  type="number"
                  min={0}
                  value={rewardDraft.training.normalKillCoins}
                  onChange={(e) =>
                    setRewardDraft({
                      ...rewardDraft,
                      training: { ...rewardDraft.training, normalKillCoins: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Confirmed Headshot (N-Coins)</span>
                <input
                  type="number"
                  min={0}
                  value={rewardDraft.training.headshotKillCoins}
                  onChange={(e) =>
                    setRewardDraft({
                      ...rewardDraft,
                      training: { ...rewardDraft.training, headshotKillCoins: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                />
              </label>
              <div className="p-2.5 bg-red-950/30 border border-red-400/30 text-[11px] text-red-200 rounded-[2px]">
                Training Range Diamonds are permanently locked to 0.
              </div>
              <label className="block">
                <span className="text-slate-400">Daily Training N-Coins Cap</span>
                <input
                  type="number"
                  min={0}
                  value={rewardDraft.dailyLimits.trainingMaxCoinsPerDay}
                  onChange={(e) =>
                    setRewardDraft({
                      ...rewardDraft,
                      dailyLimits: {
                        ...rewardDraft.dailyLimits,
                        trainingMaxCoinsPerDay: Number(e.target.value),
                      },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                />
              </label>
            </div>
          </div>

          {/* Normal Bot Match */}
          <div className="p-4 bg-[#0b1122] border border-cyan-500/30 rounded-[3px] space-y-3">
            <h3 className="text-sm font-display font-black uppercase text-cyan-300">
              2. NORMAL BOT MATCH
            </h3>
            <div className="space-y-2 text-xs font-mono">
              <label className="block">
                <span className="text-slate-400">Base Elimination (N-Coins)</span>
                <input
                  type="number"
                  min={0}
                  value={rewardDraft.normalBot.baseKillCoins}
                  onChange={(e) =>
                    setRewardDraft({
                      ...rewardDraft,
                      normalBot: { ...rewardDraft.normalBot, baseKillCoins: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-slate-400">HS Bonus Coins</span>
                  <input
                    type="number"
                    min={0}
                    value={rewardDraft.normalBot.headshotBonusCoins}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        normalBot: {
                          ...rewardDraft.normalBot,
                          headshotBonusCoins: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400">HS Coin Chance %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rewardDraft.normalBot.headshotCoinChancePct}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        normalBot: {
                          ...rewardDraft.normalBot,
                          headshotCoinChancePct: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400">HS Bonus Diamonds</span>
                  <input
                    type="number"
                    min={0}
                    value={rewardDraft.normalBot.headshotBonusDiamonds}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        normalBot: {
                          ...rewardDraft.normalBot,
                          headshotBonusDiamonds: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400">HS Diamond Chance %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rewardDraft.normalBot.headshotDiamondChancePct}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        normalBot: {
                          ...rewardDraft.normalBot,
                          headshotDiamondChancePct: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
              </div>
              <div className="text-[11px] text-slate-400">
                Sum:{' '}
                <strong
                  className={
                    Math.abs(
                      rewardDraft.normalBot.headshotCoinChancePct +
                        rewardDraft.normalBot.headshotDiamondChancePct -
                        100
                    ) < 0.01
                      ? 'text-emerald-300'
                      : 'text-red-400'
                  }
                >
                  {rewardDraft.normalBot.headshotCoinChancePct +
                    rewardDraft.normalBot.headshotDiamondChancePct}
                  %
                </strong>{' '}
                (must equal 100%)
              </div>
            </div>
          </div>

          {/* Expert Bot Match + Daily AI Limits */}
          <div className="p-4 bg-[#0b1122] border border-amber-400/35 rounded-[3px] space-y-3">
            <h3 className="text-sm font-display font-black uppercase text-amber-300">
              3. EXPERT BOT MATCH &amp; DAILY CAPS
            </h3>
            <div className="space-y-2 text-xs font-mono">
              <label className="block">
                <span className="text-slate-400">Base Expert Elimination (N-Coins)</span>
                <input
                  type="number"
                  min={0}
                  value={rewardDraft.expertBot.baseKillCoins}
                  onChange={(e) =>
                    setRewardDraft({
                      ...rewardDraft,
                      expertBot: { ...rewardDraft.expertBot, baseKillCoins: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full px-3 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-slate-400">Expert HS Coins</span>
                  <input
                    type="number"
                    min={0}
                    value={rewardDraft.expertBot.headshotBonusCoins}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        expertBot: {
                          ...rewardDraft.expertBot,
                          headshotBonusCoins: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400">HS Coin Chance %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rewardDraft.expertBot.headshotCoinChancePct}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        expertBot: {
                          ...rewardDraft.expertBot,
                          headshotCoinChancePct: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400">Expert HS Diamonds</span>
                  <input
                    type="number"
                    min={0}
                    value={rewardDraft.expertBot.headshotBonusDiamonds}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        expertBot: {
                          ...rewardDraft.expertBot,
                          headshotBonusDiamonds: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400">HS Diamond Chance %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rewardDraft.expertBot.headshotDiamondChancePct}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        expertBot: {
                          ...rewardDraft.expertBot,
                          headshotDiamondChancePct: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="text-slate-400">Daily AI Coins Cap</span>
                  <input
                    type="number"
                    min={0}
                    value={rewardDraft.dailyLimits.aiMatchMaxCoinsPerDay}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        dailyLimits: {
                          ...rewardDraft.dailyLimits,
                          aiMatchMaxCoinsPerDay: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400">Daily AI Diamonds Cap</span>
                  <input
                    type="number"
                    min={0}
                    value={rewardDraft.dailyLimits.aiMatchMaxDiamondsPerDay}
                    onChange={(e) =>
                      setRewardDraft({
                        ...rewardDraft,
                        dailyLimits: {
                          ...rewardDraft.dailyLimits,
                          aiMatchMaxDiamondsPerDay: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 flex justify-end">
            <button
              type="submit"
              data-testid="studio-save-reward-config-btn"
              className="px-6 py-2.5 bg-gradient-to-r from-amber-400 to-yellow-300 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Save &amp; Apply Server Reward Rules
            </button>
          </div>
        </form>
      )}

      {/* SUB-TAB 4: 3D CRATE CREATOR STUDIO */}
      {subTab === 'crates' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4" data-testid="studio-crate-creator">
          {/* Left: Existing Crates List + 3D Preview */}
          <div className="xl:col-span-5 space-y-3">
            <div className="p-3 bg-[#0b1122] border border-white/15 rounded-[3px] space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-display font-black uppercase text-white">
                  ACTIVE &amp; DRAFT CRATES ({crates.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditCrateId('');
                    setCrateName('NEW SUPPLY CRATE');
                    setCrateIsVault(false);
                    setCratePool([]);
                  }}
                  className="px-2 py-1 text-[10px] font-mono uppercase bg-cyan-500 text-[#050811] font-bold rounded-[2px] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> New Crate
                </button>
              </div>
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                {crates.map((c) => (
                  <div
                    key={c.crateId}
                    className={`p-2 rounded-[2px] border flex items-center justify-between gap-2 text-xs font-mono ${
                      editCrateId === c.crateId
                        ? 'bg-amber-500/15 border-amber-400'
                        : 'bg-[#070b16] border-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadCrateIntoEditor(c)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-white font-bold truncate">{c.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {c.currencyMode === 'diamonds' ? `${c.priceDiamonds} ♦` : `${c.priceCoins} N`} ·{' '}
                        {c.items.length} items · {c.paused ? 'PAUSED' : c.ended ? 'ENDED' : 'LIVE'}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void handleControlCrate(c.crateId, c.paused ? 'resume' : 'pause')
                        }
                        className="px-1.5 py-0.5 text-[10px] bg-white/10 hover:bg-white/20 text-slate-200 rounded-[2px] cursor-pointer"
                      >
                        {c.paused ? 'Resume' : 'Pause'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleControlCrate(c.crateId, 'end')}
                        className="px-1.5 py-0.5 text-[10px] bg-red-500/20 hover:bg-red-500/35 text-red-200 rounded-[2px] cursor-pointer"
                      >
                        End
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 bg-[#0b1122] border border-amber-400/30 rounded-[3px] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase text-amber-300">
                  LIVE 3D CRATE PREVIEW
                </span>
                <button
                  type="button"
                  disabled={cratePool.length === 0}
                  onClick={() => setTestAnimModalOpen(true)}
                  className="px-2 py-1 text-[10px] font-mono font-bold uppercase bg-amber-400 text-[#050811] rounded-[2px] flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Play className="w-3 h-3" /> Test Opening Animation
                </button>
              </div>
              <div className="w-full h-[220px] bg-[#060a14] border border-white/10 rounded-[2px] overflow-hidden">
                <CratePreview3D variant={crateVariant} accentHex={crateAccent} interactive compact />
              </div>
            </div>
          </div>

          {/* Right: Crate Configuration & Reward Pool Builder */}
          <form
            onSubmit={handleSaveCrate}
            className="xl:col-span-7 p-4 bg-[#0b1122] border border-cyan-500/35 rounded-[3px] space-y-3"
          >
            <h3 className="text-sm font-display font-black uppercase text-white">
              CRATE CONFIGURATION &amp; PROBABILITY EDITOR
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <label className="block">
                <span className="text-slate-400">Crate Name</span>
                <input
                  type="text"
                  required
                  value={crateName}
                  onChange={(e) => setCrateName(e.target.value)}
                  className="mt-1 w-full px-3 py-1.5 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">3D Model Theme</span>
                <select
                  value={crateVariant}
                  onChange={(e) => setCrateVariant(e.target.value as CrateVisualVariant)}
                  className="mt-1 w-full px-3 py-1.5 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                >
                  <option value="five_weapon_vault">Five-Weapon Vault (Gold/Obsidian)</option>
                  <option value="standard_supply">Standard Supply Crate (Emerald Tactical)</option>
                  <option value="advanced_supply">Advanced Mixed Crate (Cyan Industrial)</option>
                  <option value="operator_collection">Operator Collection Crate (Cobalt Armor)</option>
                  <option value="limited_drop">Special Limited Drop (Mythic Violet)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-slate-400">Currency</span>
                <select
                  value={crateCurrency}
                  onChange={(e) => setCrateCurrency(e.target.value as 'diamonds' | 'coins')}
                  className="mt-1 w-full px-3 py-1.5 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                >
                  <option value="diamonds">Diamonds</option>
                  <option value="coins">N-Coins</option>
                </select>
              </label>
              <label className="block">
                <span className="text-slate-400">
                  Price ({crateCurrency === 'diamonds' ? 'Diamonds' : 'N-Coins'})
                </span>
                <input
                  type="number"
                  min={1}
                  value={crateCurrency === 'diamonds' ? cratePriceDiamonds : cratePriceCoins}
                  onChange={(e) =>
                    crateCurrency === 'diamonds'
                      ? setCratePriceDiamonds(Number(e.target.value))
                      : setCratePriceCoins(Number(e.target.value))
                  }
                  className="mt-1 w-full px-3 py-1.5 bg-[#070b16] border border-white/20 text-white rounded-[2px]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-300">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={crateIsVault}
                  onChange={(e) => setCrateIsVault(e.target.checked)}
                />
                Five-Weapon Vault Mode (Exact 5 Weapon Skins)
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={crateExcludeOwned}
                  onChange={(e) => setCrateExcludeOwned(e.target.checked)}
                />
                Exclude Owned &amp; Redistribute Odds
              </label>
            </div>

            {/* Add Reward Pool Item */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
              <select
                value={addPoolItemId}
                onChange={(e) => setAddPoolItemId(e.target.value)}
                className="flex-1 min-w-[200px] px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
              >
                {COSMETIC_CATALOG.filter(
                  (c) => !c.archived && c.finishTier !== 'archived_legacy'
                ).map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.category.toUpperCase()}] {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddPoolItem}
                className="px-3 py-1.5 bg-cyan-500 text-[#050811] text-xs font-mono font-bold uppercase rounded-[2px] cursor-pointer"
              >
                + Add Item
              </button>
              <button
                type="button"
                onClick={handleEqualizeOdds}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-amber-300 text-xs font-mono uppercase rounded-[2px] cursor-pointer"
              >
                Equalize to 100%
              </button>
            </div>

            {/* Pool List */}
            <div className="space-y-1.5 max-h-[210px] overflow-y-auto">
              {cratePool.map((it, idx) => (
                <div
                  key={it.itemId}
                  className="p-2 bg-[#070b16] border border-white/10 rounded-[2px] flex items-center justify-between gap-2 text-xs font-mono"
                >
                  <span className="text-white truncate flex-1">{it.label}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      step="0.01"
                      min={0.01}
                      max={100}
                      value={it.weightPct}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCratePool((prev) =>
                          prev.map((row, rIdx) => (rIdx === idx ? { ...row, weightPct: val } : row))
                        );
                      }}
                      className="w-20 px-2 py-1 bg-[#0b1326] border border-white/20 text-right text-amber-300 rounded-[2px]"
                    />
                    <span className="text-slate-400">%</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCratePool((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      className="p-1 text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <div className="text-xs font-mono flex items-center gap-1.5">
                {Math.abs(crateOddsSum - 100) <= 0.05 ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                )}
                <span>
                  Probability Total:{' '}
                  <strong
                    className={
                      Math.abs(crateOddsSum - 100) <= 0.05 ? 'text-emerald-300' : 'text-red-400'
                    }
                  >
                    {crateOddsSum}%
                  </strong>{' '}
                  (required: 100%)
                </span>
              </div>
              <button
                type="submit"
                className="px-5 py-2 bg-gradient-to-r from-amber-400 to-yellow-300 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Publish 3D Crate
              </button>
            </div>
          </form>

          {/* Owner Test Animation Preview Modal */}
          <CrateOpeningModal
            open={testAnimModalOpen}
            result={
              testAnimModalOpen && cratePool[0]
                ? {
                    ok: true,
                    status: 'opened',
                    message: 'Owner 3D Crate Animation Preview',
                    transactionId: 'OWNER_PREVIEW',
                    crateId: editCrateId || 'preview',
                    crateName,
                    visualVariant: crateVariant,
                    wonItem: {
                      ...cratePool[0],
                      owned: false,
                      effectiveProbabilityPct: cratePool[0].weightPct,
                    },
                  }
                : null
            }
            crateVariant={crateVariant}
            crateAccentHex={crateAccent}
            onClose={() => setTestAnimModalOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
