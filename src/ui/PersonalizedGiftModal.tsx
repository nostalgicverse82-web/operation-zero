import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PersonalizedGiftRealtimePayload } from '../../shared/protocol';
import { WEAPONS } from '../../shared/weapons';
import { AudioManager } from '../core/AudioManager';
import { COSMETIC_CATALOG } from '../progression/ProgressionManager';
import { ResponsiveCinematicModal } from './ResponsiveCinematicModal';
import { useResponsivePresentation } from './ResponsivePresentationEngine';

export type PersonalizedGiftViewModel = PersonalizedGiftRealtimePayload & {
  title?: string;
};

interface RewardRow {
  key: string;
  badge: string;
  label: string;
  detail: string;
  tone: 'amber' | 'cyan' | 'emerald' | 'violet' | 'rose';
}

interface PersonalizedGiftModalProps {
  gift: PersonalizedGiftViewModel;
  sessionToken: string;
  alreadyClaimed?: boolean;
  reducedMotion?: boolean;
  onClaimed?: (result: {
    gift: PersonalizedGiftViewModel;
    wallet?: Record<string, unknown>;
  }) => void;
  onClose: () => void;
}

const THEME_ACCENTS: Record<
  string,
  {
    modalAccent: 'amber' | 'cyan' | 'emerald' | 'rose' | 'violet';
    badgeBg: string;
    badgeText: string;
    titleText: string;
    btnGradient: string;
    label: string;
  }
> = {
  owner_gold: {
    modalAccent: 'amber',
    badgeBg: 'bg-amber-500/15 border-amber-400/50',
    badgeText: 'text-amber-300',
    titleText: 'text-amber-100',
    btnGradient:
      'from-amber-500 via-yellow-400 to-amber-500 text-slate-950 hover:from-amber-400 hover:to-yellow-300',
    label: 'OWNER PERSONALIZED DISPATCH',
  },
  neon_vip: {
    modalAccent: 'cyan',
    badgeBg: 'bg-cyan-500/15 border-cyan-400/50',
    badgeText: 'text-cyan-300',
    titleText: 'text-cyan-100',
    btnGradient:
      'from-cyan-500 via-sky-400 to-cyan-500 text-slate-950 hover:from-cyan-400 hover:to-sky-300',
    label: 'VIP COMMAND DROP',
  },
  shogun_crimson: {
    modalAccent: 'rose',
    badgeBg: 'bg-rose-500/15 border-rose-400/50',
    badgeText: 'text-rose-300',
    titleText: 'text-rose-100',
    btnGradient:
      'from-rose-500 via-amber-400 to-rose-500 text-slate-950 hover:from-rose-400 hover:to-amber-300',
    label: 'SHOGUN HONOR GIFT',
  },
  cyber_emerald: {
    modalAccent: 'emerald',
    badgeBg: 'bg-emerald-500/15 border-emerald-400/50',
    badgeText: 'text-emerald-300',
    titleText: 'text-emerald-100',
    btnGradient:
      'from-emerald-500 via-teal-400 to-emerald-500 text-slate-950 hover:from-emerald-400 hover:to-teal-300',
    label: 'TACTICAL SUPPLY GRANT',
  },
};

function resolveTheme(occasionTheme?: string) {
  const key = String(occasionTheme || '').toLowerCase();
  if (key.includes('vip') || key.includes('cyan') || key.includes('neon')) {
    return THEME_ACCENTS.neon_vip;
  }
  if (key.includes('shogun') || key.includes('crimson') || key.includes('oni')) {
    return THEME_ACCENTS.shogun_crimson;
  }
  if (key.includes('emerald') || key.includes('tactical')) {
    return THEME_ACCENTS.cyber_emerald;
  }
  return THEME_ACCENTS.owner_gold;
}

function buildRewardRows(gift: PersonalizedGiftViewModel): RewardRow[] {
  const rows: RewardRow[] = [];
  const coins = Math.max(0, Math.floor(Number(gift.rewardCoins || 0)));
  const diamonds = Math.max(0, Math.floor(Number(gift.rewardDiamonds || 0)));
  const xp = Math.max(0, Math.floor(Number(gift.rewardXp || 0)));

  if (coins > 0) {
    rows.push({
      key: 'coins',
      badge: 'N-COINS',
      label: `+${coins.toLocaleString()} Neon Credits`,
      detail: 'Server-verified currency balance',
      tone: 'amber',
    });
  }
  if (diamonds > 0) {
    rows.push({
      key: 'diamonds',
      badge: 'DIAMONDS',
      label: `+${diamonds.toLocaleString()} Diamonds`,
      detail: 'Premium vault currency',
      tone: 'cyan',
    });
  }
  if (xp > 0) {
    rows.push({
      key: 'xp',
      badge: 'XP',
      label: `+${xp.toLocaleString()} Career XP`,
      detail: 'Progression experience boost',
      tone: 'emerald',
    });
  }
  if (gift.grantUnlimitedCoins) {
    rows.push({
      key: 'ent:coins',
      badge: 'VIP',
      label: '∞ Unlimited N-Coins',
      detail: `Duration: ${(gift.entitlementDurationPreset || 'permanent').toUpperCase()}`,
      tone: 'amber',
    });
  }
  if (gift.grantUnlimitedDiamonds) {
    rows.push({
      key: 'ent:diamonds',
      badge: 'VIP',
      label: '∞ Unlimited Diamonds',
      detail: `Duration: ${(gift.entitlementDurationPreset || 'permanent').toUpperCase()}`,
      tone: 'cyan',
    });
  }
  if (gift.grantFullInventory) {
    rows.push({
      key: 'ent:full_inv',
      badge: 'ARSENAL',
      label: 'Full 92/92 Arsenal Unlock',
      detail: `Duration: ${(gift.entitlementDurationPreset || 'permanent').toUpperCase()}`,
      tone: 'violet',
    });
  }

  for (const cosId of gift.rewardCosmeticIds || []) {
    const cosmetic = COSMETIC_CATALOG.find((c) => c.id === cosId);
    const weapon = WEAPONS[cosId as keyof typeof WEAPONS];
    if (cosmetic) {
      rows.push({
        key: `c:${cosId}`,
        badge: cosmetic.rarity ? cosmetic.rarity.toUpperCase() : 'COSMETIC',
        label: cosmetic.name,
        detail: `${cosmetic.category.replace(/_/g, ' ').toUpperCase()} — Permanent Unlock`,
        tone:
          cosmetic.rarity === 'mythic' || cosmetic.rarity === 'apex'
            ? 'rose'
            : 'violet',
      });
    } else if (weapon) {
      rows.push({
        key: `w:${cosId}`,
        badge: 'WEAPON',
        label: weapon.name,
        detail: `${weapon.category.toUpperCase()} — Armory Unlock`,
        tone: 'emerald',
      });
    } else {
      rows.push({
        key: `c:${cosId}`,
        badge: 'ITEM',
        label: cosId,
        detail: 'Permanent Account Unlock',
        tone: 'violet',
      });
    }
  }
  return rows;
}

const ROW_TONE_CLASSES: Record<RewardRow['tone'], string> = {
  amber: 'border-amber-500/40 bg-amber-950/35 text-amber-200',
  cyan: 'border-cyan-500/40 bg-cyan-950/35 text-cyan-200',
  emerald: 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200',
  violet: 'border-violet-500/40 bg-violet-950/35 text-violet-200',
  rose: 'border-rose-500/40 bg-rose-950/35 text-rose-200',
};

function pulseGentleHaptic(ms = 18): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore restricted vibration APIs
  }
}

export const PersonalizedGiftModal: React.FC<PersonalizedGiftModalProps> = ({
  gift,
  sessionToken,
  alreadyClaimed = false,
  reducedMotion = false,
  onClaimed,
  onClose,
}) => {
  const metrics = useResponsivePresentation(reducedMotion);
  const initialClaimed = alreadyClaimed || Boolean(gift.claimed) || gift.status === 'CLAIMED';

  const [stage, setStage] = useState<'arrival' | 'burst' | 'revealed'>(
    initialClaimed || metrics.reducedMotion ? 'revealed' : 'arrival'
  );
  const [revealedCount, setRevealedCount] = useState<number>(
    initialClaimed || metrics.reducedMotion ? 99 : 0
  );
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(initialClaimed);
  const [errorMsg, setErrorMsg] = useState('');
  const theme = resolveTheme(gift.occasionTheme);
  const rewardRows = useMemo(() => buildRewardRows(gift), [gift]);
  const targetCoins = Math.max(0, Math.floor(Number(gift.rewardCoins || 0)));
  const targetDiamonds = Math.max(0, Math.floor(Number(gift.rewardDiamonds || 0)));
  const headlineText = gift.headline || gift.title || 'Special Command Gift';
  const senderText = gift.senderDisplayName || 'COMMAND';

  const [displayCoins, setDisplayCoins] = useState(
    initialClaimed || metrics.reducedMotion ? targetCoins : Math.round(targetCoins * 0.25)
  );
  const [displayDiamonds, setDisplayDiamonds] = useState(
    initialClaimed || metrics.reducedMotion ? targetDiamonds : Math.round(targetDiamonds * 0.25)
  );

  const claimingLockRef = useRef(false);
  const openedMarkedRef = useRef(false);

  // Mark gift as OPENED on the server once when first viewed (idempotent)
  useEffect(() => {
    if (openedMarkedRef.current || initialClaimed || !sessionToken || !gift.giftId) return;
    openedMarkedRef.current = true;
    fetch('/api/gifts/open', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({ giftId: gift.giftId }),
    }).catch(() => {
      // Non-fatal; claim route also accepts PENDING/DELIVERED/OPENED gifts
    });
  }, [gift.giftId, initialClaimed, sessionToken]);

  // Fast, smooth cinematic stage progression
  useEffect(() => {
    if (initialClaimed || metrics.reducedMotion) {
      setStage('revealed');
      setRevealedCount(rewardRows.length);
      setDisplayCoins(targetCoins);
      setDisplayDiamonds(targetDiamonds);
      return;
    }

    AudioManager.playGiftArrival();
    const t1 = window.setTimeout(() => {
      setStage('burst');
      AudioManager.playGiftBurst();
    }, 240);
    const t2 = window.setTimeout(() => {
      setStage('revealed');
    }, 520);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [initialClaimed, gift.giftId, metrics.reducedMotion, rewardRows.length, targetCoins, targetDiamonds]);

  // Sequential item reveal chimes
  useEffect(() => {
    if (stage !== 'revealed' || initialClaimed || metrics.reducedMotion) return;
    if (revealedCount >= rewardRows.length) return;
    const t = window.setTimeout(() => {
      const next = revealedCount + 1;
      setRevealedCount(next);
      const item = rewardRows[next - 1];
      if (item) {
        const tier =
          item.badge === 'N-COINS' || item.badge === 'DIAMONDS' || item.badge === 'XP'
            ? 'currency'
            : item.badge === 'VIP' || item.badge === 'ARSENAL'
            ? 'entitlement'
            : item.badge.includes('ULTRA') || item.badge.includes('LEGENDARY')
            ? 'legendary'
            : 'cosmetic';
        AudioManager.playGiftItemReveal(tier);
      }
    }, 110);
    return () => window.clearTimeout(t);
  }, [stage, revealedCount, rewardRows, initialClaimed, metrics.reducedMotion]);

  // Smooth wall-clock currency roll-up with deterministic snap-to-target fallback
  useEffect(() => {
    if (initialClaimed || metrics.reducedMotion || (targetCoins === 0 && targetDiamonds === 0)) {
      setDisplayCoins(targetCoins);
      setDisplayDiamonds(targetDiamonds);
      return;
    }
    const start = performance.now();
    const durationMs = 460;
    const step = () => {
      const progress = Math.min(1, (performance.now() - start) / durationMs);
      const eased = 0.25 + 0.75 * (1 - Math.pow(1 - progress, 3));
      setDisplayCoins(Math.round(targetCoins * eased));
      setDisplayDiamonds(Math.round(targetDiamonds * eased));
    };
    step();
    const interval = window.setInterval(step, 32);
    const doneTimer = window.setTimeout(() => {
      window.clearInterval(interval);
      setDisplayCoins(targetCoins);
      setDisplayDiamonds(targetDiamonds);
    }, durationMs + 30);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(doneTimer);
    };
  }, [gift.giftId, initialClaimed, targetCoins, targetDiamonds, metrics.reducedMotion]);

  const handleThankYouAndClaim = useCallback(async () => {
    if (claimed) {
      AudioManager.playUiConfirm();
      pulseGentleHaptic(14);
      onClose();
      return;
    }

    if (claimingLockRef.current) return;
    claimingLockRef.current = true;
    setClaiming(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/gifts/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ giftId: gift.giftId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        const errText =
          data?.message || data?.error || 'Could not claim gift right now. Please try again.';
        setErrorMsg(errText);
        setClaiming(false);
        claimingLockRef.current = false;
        return;
      }

      const claimedGift: PersonalizedGiftViewModel = {
        ...gift,
        ...(data.gift || {}),
        claimed: true,
        status: 'CLAIMED',
      };

      setClaimed(true);
      setClaiming(false);
      setStage('revealed');
      setRevealedCount(rewardRows.length);
      setDisplayCoins(targetCoins);
      setDisplayDiamonds(targetDiamonds);
      AudioManager.playRewardReveal();
      pulseGentleHaptic(22);

      onClaimed?.({
        gift: claimedGift,
        wallet: data.wallet as Record<string, unknown> | undefined,
      });
    } catch {
      setErrorMsg('Network error while claiming gift. Check connection and try again.');
      setClaiming(false);
      claimingLockRef.current = false;
    }
  }, [claimed, gift, onClaimed, onClose, rewardRows.length, sessionToken, targetCoins, targetDiamonds]);

  const handleDismiss = useCallback(() => {
    if (claiming) return;
    AudioManager.playModalClose();
    onClose();
  }, [claiming, onClose]);

  const isCompact = metrics.isCompactLandscape;

  const headerNode = (
    <div
      className={`border-b border-slate-800/80 bg-slate-900/85 flex items-center justify-between gap-2 ${
        isCompact ? 'px-3 py-1.5' : 'px-4 py-2.5 sm:px-5'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`px-2 py-0.5 rounded border font-mono font-bold tracking-wider uppercase truncate ${
            isCompact ? 'text-[9px]' : 'text-[10px]'
          } ${theme.badgeBg} ${theme.badgeText}`}
        >
          {theme.label}
        </span>
        {claimed && (
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 font-mono text-[9px] font-bold text-emerald-300 uppercase shrink-0">
            CLAIMED
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        disabled={claiming}
        aria-label="Close Gift"
        data-testid="close-personalized-gift-btn"
        className="min-w-[36px] min-h-[32px] px-2.5 py-1 rounded border border-slate-700/90 bg-slate-900/90 hover:bg-slate-800 active:scale-95 text-[10px] font-mono text-slate-300 hover:text-white cursor-pointer disabled:opacity-40 shrink-0"
      >
        LATER
      </button>
    </div>
  );

  const heroNode = (
    <div
      className={`flex flex-col items-center text-center ${
        isCompact ? 'gap-1.5' : 'gap-2.5'
      }`}
    >
      <div
        className={`relative flex items-center justify-center rounded-2xl border transition-all duration-300 ${
          isCompact ? 'w-12 h-12' : 'w-16 h-16'
        } ${
          stage === 'arrival'
            ? 'scale-95 border-amber-400/40 bg-amber-950/35'
            : stage === 'burst'
            ? 'scale-105 border-amber-300 bg-amber-500/25 shadow-[0_0_28px_rgba(251,191,36,0.45)]'
            : 'scale-100 border-amber-400/55 bg-slate-900/90 shadow-[0_0_24px_rgba(245,158,11,0.22)]'
        }`}
      >
        <svg
          viewBox="0 0 48 48"
          className={isCompact ? 'w-7 h-7' : 'w-9 h-9'}
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="8"
            y="20"
            width="32"
            height="20"
            rx="3"
            stroke="#fbbf24"
            strokeWidth="2.4"
            fill="rgba(251,191,36,0.12)"
          />
          <rect
            x="6"
            y="14"
            width="36"
            height="7"
            rx="2"
            stroke="#fde68a"
            strokeWidth="2.2"
            fill="rgba(251,191,36,0.2)"
          />
          <path d="M24 14V40" stroke="#fbbf24" strokeWidth="2.4" />
          <path
            d="M24 14C20 14 14 11 14 8C14 6 16 5 18.5 6C21 7 23 10.5 24 14Z"
            stroke="#fde68a"
            strokeWidth="2"
            fill="rgba(251,191,36,0.2)"
          />
          <path
            d="M24 14C28 14 34 11 34 8C34 6 32 5 29.5 6C27 7 25 10.5 24 14Z"
            stroke="#fde68a"
            strokeWidth="2"
            fill="rgba(251,191,36,0.2)"
          />
        </svg>
      </div>

      <div className="space-y-0.5 max-w-md">
        <div className="font-mono text-[10px] tracking-[0.2em] text-slate-400 uppercase">
          FROM <span className="text-white font-bold">{senderText}</span>
        </div>
        <h2
          className={`font-display font-black tracking-tight leading-tight ${
            isCompact ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
          } ${theme.titleText}`}
        >
          {headlineText}
        </h2>
      </div>

      {gift.message && (
        <div
          className={`w-full rounded-xl border border-slate-700/75 bg-slate-900/75 text-slate-200 italic leading-snug ${
            isCompact ? 'px-2.5 py-1.5 text-[11px] line-clamp-3' : 'px-3.5 py-2.5 text-xs sm:text-sm'
          }`}
        >
          “{gift.message}”
        </div>
      )}
    </div>
  );

  const bodyNode = (
    <div className={isCompact ? 'space-y-2' : 'space-y-3'}>
      {(targetCoins > 0 || targetDiamonds > 0) && (
        <div className="grid grid-cols-2 gap-2">
          {targetCoins > 0 && (
            <div
              className={`rounded-xl border border-amber-500/40 bg-amber-950/30 text-center ${
                isCompact ? 'px-2.5 py-1.5' : 'px-3 py-2.5'
              }`}
            >
              <div className="font-mono text-[9px] text-amber-300/80 uppercase tracking-wider">
                NEON CREDITS
              </div>
              <div
                className={`font-display font-black text-amber-300 tabular-nums ${
                  isCompact ? 'text-base' : 'text-xl'
                }`}
              >
                +{displayCoins.toLocaleString()} N
              </div>
            </div>
          )}
          {targetDiamonds > 0 && (
            <div
              className={`rounded-xl border border-cyan-500/40 bg-cyan-950/30 text-center ${
                isCompact ? 'px-2.5 py-1.5' : 'px-3 py-2.5'
              }`}
            >
              <div className="font-mono text-[9px] text-cyan-300/80 uppercase tracking-wider">
                DIAMONDS
              </div>
              <div
                className={`font-display font-black text-cyan-300 tabular-nums ${
                  isCompact ? 'text-base' : 'text-xl'
                }`}
              >
                +{displayDiamonds.toLocaleString()} ◈
              </div>
            </div>
          )}
        </div>
      )}

      {rewardRows.length > 0 && (
        <div className="space-y-1.5" data-testid="personalized-gift-rewards-list">
          <div className="flex items-center justify-between font-mono text-[9px] text-slate-400 uppercase tracking-wider">
            <span>INCLUDED REWARDS ({rewardRows.length})</span>
            {stage !== 'revealed' && <span className="text-amber-300">DECRYPTING...</span>}
          </div>
          <div className="space-y-1.5">
            {rewardRows.map((row, idx) => {
              const visible = stage === 'revealed' && idx < Math.max(revealedCount, 1);
              return (
                <div
                  key={row.key}
                  className={`flex items-center justify-between gap-2 rounded-lg border transition-all duration-200 ${
                    isCompact ? 'px-2.5 py-1.5' : 'px-3 py-2'
                  } ${ROW_TONE_CLASSES[row.tone]} ${
                    visible || metrics.reducedMotion
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-40 translate-y-0.5'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-white truncate">{row.label}</div>
                    {!isCompact && (
                      <div className="font-mono text-[10px] text-slate-300/80 truncate">
                        {row.detail}
                      </div>
                    )}
                  </div>
                  <span className="px-1.5 py-0.5 rounded bg-slate-950/75 border border-white/15 font-mono text-[9px] font-bold shrink-0">
                    {row.badge}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="px-3 py-2 rounded-lg bg-rose-950/70 border border-rose-500/50 font-mono text-[11px] text-rose-200"
        >
          {errorMsg}
        </div>
      )}
    </div>
  );

  const footerNode = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        data-testid="claim-personalized-gift-btn"
        disabled={claiming}
        onClick={handleThankYouAndClaim}
        className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl font-display font-black uppercase tracking-wider shadow-lg transition-transform active:scale-[0.98] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 ${
          isCompact ? 'text-xs' : 'text-sm'
        } ${
          claimed
            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/25'
            : `bg-gradient-to-r ${theme.btnGradient}`
        }`}
      >
        <span data-testid="gift-thank-you-btn">
          {claiming
            ? 'CLAIMING REWARDS...'
            : claimed
            ? 'THANK YOU — CONTINUE'
            : 'THANK YOU & CLAIM GIFT'}
        </span>
      </button>
    </div>
  );

  return (
    <ResponsiveCinematicModal
      accent={theme.modalAccent}
      testId="personalized-gift-modal"
      ariaLabel={headlineText}
      zIndexClass="z-[150]"
      header={headerNode}
      hero={heroNode}
      body={bodyNode}
      footer={footerNode}
      onPrimaryConfirm={handleThankYouAndClaim}
      onDismiss={handleDismiss}
      reducedMotion={reducedMotion}
    />
  );
};
