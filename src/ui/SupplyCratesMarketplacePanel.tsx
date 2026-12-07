import React, { useEffect, useState } from 'react';
import { Check, Lock, Package, RefreshCw, Sparkles, Shield } from 'lucide-react';
import {
  type CrateAvailabilitySummary,
  type CrateOpenResultPayload,
} from '../../shared/economy';
import { type WeaponId } from '../../shared/weapons';
import { CrateOpeningModal } from './CrateOpeningModal';
import { CratePreview3D } from './CratePreview3D';

export interface SupplyCratesMarketplacePanelProps {
  sessionToken?: string | null;
  playerDiamonds: number;
  playerCoins: number;
  unlockedCosmetics: string[];
  onWalletUpdated?: (wallet: unknown) => void;
  onEquipWonItem?: (itemId: string, weaponId?: WeaponId) => void;
  compactMobile?: boolean;
}

let persistedOpenModalSession: {
  result: CrateOpenResultPayload;
  crateVariant?: CrateAvailabilitySummary['crate']['visualVariant'];
  crateAccentHex?: string;
} | null = null;

/**
 * PHASE F & G — REAL 3D SUPPLY CRATES & FIVE-WEAPON VAULT STOREFRONT
 * Displays live server-authoritative supply crates, interactive 3D crate geometry,
 * real-time adjusted drop probabilities (owned items excluded & redistributed),
 * and launches the 5-step cinematic 3D opening sequence on confirmed purchase.
 */
export const SupplyCratesMarketplacePanel: React.FC<SupplyCratesMarketplacePanelProps> = ({
  sessionToken,
  playerDiamonds,
  playerCoins,
  unlockedCosmetics,
  onWalletUpdated,
  onEquipWonItem,
  compactMobile = false,
}) => {
  const [crates, setCrates] = useState<CrateAvailabilitySummary[]>([]);
  const [selectedCrateId, setSelectedCrateId] = useState<string>('crate_five_weapon_vault');
  const [loading, setLoading] = useState<boolean>(true);
  const [opening, setOpening] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [openModalResult, setOpenModalResult] = useState<CrateOpenResultPayload | null>(
    () => persistedOpenModalSession?.result ?? null
  );

  const loadCrates = async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
      const res = await fetch('/api/marketplace/crates', { headers });
      const data = await res.json();
      if (data?.ok && Array.isArray(data.crates)) {
        setCrates(data.crates);
        if (
          data.crates.length > 0 &&
          !data.crates.some((c: CrateAvailabilitySummary) => c.crate.crateId === selectedCrateId)
        ) {
          setSelectedCrateId(data.crates[0].crate.crateId);
        }
      }
    } catch {
      setFeedback({ ok: false, text: 'Unable to load supply crates from server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCrates();
  }, [sessionToken, unlockedCosmetics.length]);

  const activeSummary =
    crates.find((c) => c.crate.crateId === selectedCrateId) || crates[0] || null;

  const handleOpenCrate = async (summary: CrateAvailabilitySummary) => {
    if (!sessionToken) {
      setFeedback({ ok: false, text: 'Sign in or establish an operative session to open crates.' });
      return;
    }
    if (!summary.purchasable || opening) return;

    setOpening(true);
    setFeedback(null);
    const txId = `crate_${summary.crate.crateId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const res = await fetch('/api/marketplace/crates/open', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          crateId: summary.crate.crateId,
          transactionId: txId,
        }),
      });
      const data = (await res.json()) as CrateOpenResultPayload & {
        crates?: CrateAvailabilitySummary[];
      };

      if (data.crates && Array.isArray(data.crates)) {
        setCrates(data.crates);
      }
      if (data.wallet && onWalletUpdated) {
        onWalletUpdated(data.wallet);
      }

      if (data.ok && data.wonItem) {
        persistedOpenModalSession = {
          result: data,
          crateVariant: summary.crate.visualVariant,
          crateAccentHex: summary.crate.accentHex,
        };
        setOpenModalResult(data);
        setFeedback({ ok: true, text: data.message });
      } else {
        setFeedback({ ok: false, text: data.message || 'Crate purchase could not be completed.' });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error while unsealing crate. No currency lost.' });
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="supply-crates-panel">
      {/* Crate Selector Strip */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
          {crates.map((entry) => {
            const isSel = entry.crate.crateId === activeSummary?.crate.crateId;
            return (
              <button
                key={entry.crate.crateId}
                type="button"
                onClick={() => {
                  setSelectedCrateId(entry.crate.crateId);
                  setFeedback(null);
                }}
                data-testid={`crate-select-${entry.crate.crateId}`}
                className={`px-3 py-2 text-left rounded-[2px] border transition-all shrink-0 cursor-pointer ${
                  isSel
                    ? 'bg-amber-500/20 border-amber-400 text-white shadow-[0_0_20px_rgba(245,158,11,0.2)]'
                    : 'bg-[#0a1224] border-white/15 text-slate-300 hover:border-white/35'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[11px] font-display font-black uppercase tracking-wide">
                    {entry.crate.name}
                  </span>
                </div>
                <div className="text-[10px] font-mono mt-0.5 text-cyan-300">
                  {entry.crate.currencyMode === 'diamonds'
                    ? `${entry.crate.priceDiamonds.toLocaleString()} ♦ DIAMONDS`
                    : `${entry.crate.priceCoins.toLocaleString()} N-COINS`}
                </div>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => void loadCrates()}
          className="p-2 bg-[#0a1224] border border-white/15 hover:border-cyan-400/50 text-slate-300 rounded-[2px] cursor-pointer"
          title="Refresh live crate odds"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {feedback && (
        <div
          className={`px-3 py-2 text-xs font-mono rounded-[2px] border ${
            feedback.ok
              ? 'bg-emerald-950/50 border-emerald-400/40 text-emerald-200'
              : 'bg-red-950/50 border-red-400/40 text-red-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!activeSummary ? (
        <div className="p-8 text-center text-xs font-mono text-slate-400 bg-[#080f1f] border border-white/10 rounded-[2px]">
          {loading ? 'Loading 3D Supply Crates...' : 'No active supply crates available.'}
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            compactMobile ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
          }`}
        >
          {/* Left: Real 3D Crate Showcase + Purchase CTA */}
          <div
            className={`${
              compactMobile ? '' : 'lg:col-span-6'
            } bg-gradient-to-b from-[#0d162c] to-[#070c18] border border-amber-400/35 rounded-[3px] overflow-hidden flex flex-col`}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="px-2 py-0.5 text-[10px] font-mono font-black uppercase rounded-[2px] text-[#050811]"
                    style={{ backgroundColor: activeSummary.crate.accentHex || '#f59e0b' }}
                  >
                    {activeSummary.crate.badgeText}
                  </span>
                  {activeSummary.crate.isFiveWeaponVault && (
                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 rounded-[2px]">
                      NO DUPLICATES
                    </span>
                  )}
                </div>
                <h3 className="text-base sm:text-xl font-display font-black text-white uppercase mt-1 truncate">
                  {activeSummary.crate.name}
                </h3>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[10px] font-mono uppercase text-slate-400">PRICE</div>
                <div className="text-sm sm:text-lg font-mono font-black text-cyan-300">
                  {activeSummary.crate.currencyMode === 'diamonds'
                    ? `${activeSummary.crate.priceDiamonds.toLocaleString()} ♦`
                    : `${activeSummary.crate.priceCoins.toLocaleString()} N`}
                </div>
              </div>
            </div>

            {/* Interactive 3D Crate Stage */}
            <div className={`relative w-full ${compactMobile ? 'h-[210px]' : 'h-[270px]'}`}>
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 50% 55%, ${activeSummary.crate.accentHex || '#f59e0b'}28 0%, rgba(7,12,24,0) 70%)`,
                }}
              />
              <CratePreview3D
                variant={activeSummary.crate.visualVariant}
                accentHex={activeSummary.crate.accentHex}
                stage={opening ? 'lock_activate' : 'idle'}
                interactive
                compact={compactMobile}
              />
              <div className="pointer-events-none absolute bottom-2 left-3 px-2 py-0.5 bg-black/60 border border-white/15 rounded-[2px] text-[10px] font-mono text-slate-300">
                DRAG TO INSPECT 3D CRATE · {activeSummary.eligibleCount}/{activeSummary.crate.items.length} ELIGIBLE
              </div>
            </div>

            <div className="p-4 border-t border-white/10 space-y-3 bg-[#060b16]">
              <p className="text-xs font-mono text-slate-300 leading-relaxed">
                {activeSummary.crate.description}
              </p>

              {(() => {
                const isDiamonds = activeSummary.crate.currencyMode === 'diamonds';
                const cost = isDiamonds
                  ? activeSummary.crate.priceDiamonds
                  : activeSummary.crate.priceCoins;
                const hasFunds = isDiamonds ? playerDiamonds >= cost : playerCoins >= cost;
                const disabled = !activeSummary.purchasable || opening || !hasFunds;
                return (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => void handleOpenCrate(activeSummary)}
                    data-testid="open-supply-crate-btn"
                    className={`w-full py-3 px-4 font-display font-black text-xs sm:text-sm uppercase tracking-wider rounded-[2px] flex items-center justify-center gap-2 transition-all ${
                      disabled
                        ? 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed'
                        : 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-[#050811] hover:brightness-110 shadow-[0_0_25px_rgba(251,191,36,0.3)] cursor-pointer'
                    }`}
                  >
                    {activeSummary.allOwned ? (
                      <>
                        <Check className="w-4 h-4" />
                        ALL ITEMS OWNED — VAULT COMPLETE
                      </>
                    ) : !activeSummary.purchasable ? (
                      <>
                        <Lock className="w-4 h-4" />
                        {activeSummary.unavailableReason || 'UNAVAILABLE'}
                      </>
                    ) : !hasFunds ? (
                      <>
                        <Lock className="w-4 h-4" />
                        NEED {cost.toLocaleString()} {isDiamonds ? 'DIAMONDS' : 'N-COINS'}
                      </>
                    ) : opening ? (
                      <>
                        <Sparkles className="w-4 h-4 animate-spin" />
                        VERIFYING SERVER TRANSACTION...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        UNSEAL {activeSummary.crate.name} ({cost.toLocaleString()}{' '}
                        {isDiamonds ? '♦ DIAMONDS' : 'N-COINS'})
                      </>
                    )}
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Right: Live Reward Pool & Dynamic Redistributed Drop Odds */}
          <div
            className={`${
              compactMobile ? '' : 'lg:col-span-6'
            } bg-[#080f1f] border border-white/15 rounded-[3px] p-4 flex flex-col justify-between gap-3`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono uppercase text-amber-400">
                    TRANSPARENT LIVE DROP PROBABILITIES
                  </div>
                  <h4 className="text-sm font-display font-black text-white uppercase">
                    CONTAINED REWARDS ({activeSummary.crate.items.length} ITEMS)
                  </h4>
                </div>
                <span className="px-2 py-0.5 text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 rounded-[2px]">
                  TOTAL: {activeSummary.allOwned ? '0%' : '100%'}
                </span>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {activeSummary.itemsWithOdds.map((item) => (
                  <div
                    key={item.itemId}
                    data-testid={`crate-pool-item-${item.itemId}`}
                    className={`p-2.5 rounded-[2px] border flex items-center justify-between gap-3 ${
                      item.owned
                        ? 'bg-emerald-950/20 border-emerald-400/30 opacity-75'
                        : 'bg-[#0b1428] border-white/12'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-display font-bold text-white uppercase truncate">
                          {item.label}
                        </span>
                        <span className="px-1.5 py-0.5 text-[9px] font-mono uppercase bg-white/10 text-slate-300 rounded-[2px]">
                          {item.itemType.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="w-full max-w-[200px] h-1.5 bg-white/10 rounded-full overflow-hidden mt-1.5">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, item.effectiveProbabilityPct)}%`,
                            backgroundColor: item.owned
                              ? '#10b981'
                              : activeSummary.crate.accentHex || '#f59e0b',
                          }}
                        />
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {item.owned ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 rounded-[2px]">
                          <Check className="w-3 h-3" />
                          OWNED · 0%
                        </span>
                      ) : (
                        <div>
                          <div className="text-sm font-mono font-black text-amber-300">
                            {item.effectiveProbabilityPct}%
                          </div>
                          {item.effectiveProbabilityPct !== item.weightPct && (
                            <div className="text-[9px] font-mono text-cyan-300">
                              Base {item.weightPct}% ↑
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-2.5 bg-[#060b16] border border-white/10 rounded-[2px] flex items-start gap-2 text-[11px] font-mono text-slate-400">
              <Shield className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <span>
                {activeSummary.crate.excludeOwnedAndRedistribute
                  ? 'Owned items are automatically excluded before server RNG selection, redistributing their drop chance across your remaining unowned rewards.'
                  : 'All drop probabilities are evaluated atomically on the server with idempotent transaction protection.'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 4-Stage Cinematic 3D Crate Opening Modal */}
      <CrateOpeningModal
        open={Boolean(openModalResult)}
        result={openModalResult}
        crateVariant={activeSummary?.crate.visualVariant || persistedOpenModalSession?.crateVariant}
        crateAccentHex={activeSummary?.crate.accentHex || persistedOpenModalSession?.crateAccentHex}
        onClose={() => {
          persistedOpenModalSession = null;
          setOpenModalResult(null);
        }}
        onEquipWonItem={onEquipWonItem}
      />
    </div>
  );
};
