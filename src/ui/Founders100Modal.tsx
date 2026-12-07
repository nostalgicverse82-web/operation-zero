import React, { useState } from 'react';
import { Award, CheckCircle2, ChevronRight, Lock, Shield, Sparkles, X } from 'lucide-react';
import {
  FOUNDERS_100_CATEGORIES,
  type Founders100ClaimRecord,
  type Founders100StatusPayload,
} from '../../shared/economy';
import { type WeaponId } from '../../shared/weapons';
import { FullscreenCinematicOverlay } from './FullscreenCinematicOverlay';
import { WeaponPreview3D } from './WeaponPreview3D';

export interface Founders100ModalProps {
  open: boolean;
  status: Founders100StatusPayload | null;
  claiming: boolean;
  errorMessage?: string | null;
  onClaim: () => Promise<Founders100ClaimRecord | null>;
  onEquipWeapon?: (weaponId: WeaponId, skinId: string) => void;
  onClose: () => void;
}

/**
 * PHASE C — OPERATION ZERO: FOUNDERS 100 LAUNCH CAMPAIGN UI
 * Displays live 100-slot counter, transparent eligibility rules, 5 guaranteed weapon categories
 * (Rifle, Marksman Rifle, Sub-Machine Gun, Shotgun, Sniper), and fullscreen 5-weapon interactive 3D reveals.
 */
export const Founders100Modal: React.FC<Founders100ModalProps> = ({
  open,
  status,
  claiming,
  errorMessage,
  onClaim,
  onEquipWeapon,
  onClose,
}) => {
  const [revealRecord, setRevealRecord] = useState<Founders100ClaimRecord | null>(null);
  const [revealIndex, setRevealIndex] = useState<number>(0);
  const [showSummary, setShowSummary] = useState<boolean>(false);

  if (!open) return null;

  const activeClaim = revealRecord || status?.claimRecord || null;
  const remaining = status?.remainingSlots ?? 100;
  const total = status?.totalSlots ?? 100;
  const claimed = status?.claimedCount ?? 0;

  const handleClaimClick = async () => {
    const rec = await onClaim();
    if (rec && rec.weapons.length > 0) {
      setRevealRecord(rec);
      setRevealIndex(0);
      setShowSummary(false);
    }
  };

  // Fullscreen Sequential 5-weapon 3D Reveal Flow right after claiming
  if (revealRecord && !showSummary) {
    const currentWeapon = revealRecord.weapons[revealIndex];
    const isLast = revealIndex >= revealRecord.weapons.length - 1;
    return (
      <FullscreenCinematicOverlay
        open={true}
        testId="founders100-reveal-stage"
        ariaLabel={`Founders 100 Weapon Reveal ${revealIndex + 1} of 5`}
        accentHex="#f59e0b"
        onPrimaryConfirm={() => {
          if (isLast) setShowSummary(true);
          else setRevealIndex((i) => i + 1);
        }}
        onDismiss={() => setShowSummary(true)}
        topBar={
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Award className="w-5 h-5 text-amber-400 shrink-0" />
              <span className="text-xs sm:text-sm font-display font-black uppercase tracking-wider text-amber-300 truncate">
                WELCOME TO THE FIRST 100 OPERATIVES · FOUNDER #{revealRecord.founderNumber}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowSummary(true)}
              className="px-3 py-1.5 text-[11px] font-mono uppercase bg-white/10 hover:bg-white/20 text-slate-200 rounded-[3px] cursor-pointer shrink-0"
            >
              Skip to All 5
            </button>
          </div>
        }
        bottomBar={
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-mono uppercase text-amber-400">
                WEAPON {revealIndex + 1} OF 5 · {currentWeapon.categoryLabel.toUpperCase()}
              </div>
              <h3 className="text-lg sm:text-2xl font-display font-black text-white uppercase truncate">
                {currentWeapon.weaponName}
              </h3>
              <div className="text-xs font-mono text-cyan-300 truncate">
                {currentWeapon.skinName}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onEquipWeapon && (
                <button
                  type="button"
                  onClick={() => onEquipWeapon(currentWeapon.weaponId, currentWeapon.skinId)}
                  className="min-h-[42px] px-4 py-2 text-xs font-mono font-bold uppercase bg-white/10 hover:bg-white/20 text-white rounded-[3px] cursor-pointer"
                >
                  Equip Now
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isLast) setShowSummary(true);
                  else setRevealIndex((i) => i + 1);
                }}
                data-testid="founders100-next-reveal-btn"
                className="min-h-[42px] px-5 py-2 text-xs font-display font-black uppercase bg-gradient-to-r from-amber-400 to-yellow-300 text-[#050811] rounded-[3px] flex items-center gap-1 cursor-pointer"
              >
                {isLast ? 'View All 5 Weapons' : `Reveal Weapon ${revealIndex + 2}/5`}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        }
      >
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="shrink-0 grid grid-cols-5 gap-1.5 px-4 sm:px-6 pt-3">
            {revealRecord.weapons.map((w, idx) => (
              <button
                key={w.slotKey}
                type="button"
                onClick={() => setRevealIndex(idx)}
                className={`py-2 px-2 text-[10px] sm:text-xs font-mono uppercase border rounded-[3px] transition-all cursor-pointer truncate ${
                  idx === revealIndex
                    ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-bold'
                    : idx < revealIndex
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-slate-400'
                }`}
              >
                {idx + 1}. {w.categoryLabel}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-h-0 w-full">
            <WeaponPreview3D
              key={`${currentWeapon.weaponId}:${currentWeapon.skinId}`}
              weaponId={currentWeapon.weaponId}
              skinId={currentWeapon.skinId}
              previewSubject="weapon"
              initialAnimMode="turntable"
            />
          </div>
        </div>
      </FullscreenCinematicOverlay>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[130] bg-[#040711]/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      data-testid="founders100-modal"
    >
      <div className="relative w-full max-w-4xl bg-gradient-to-b from-[#0d162c] to-[#060a14] border border-amber-400/45 rounded-[4px] shadow-[0_0_80px_rgba(251,191,36,0.18)] overflow-hidden my-auto">
        {/* Hero Header */}
        <div className="relative px-5 sm:px-7 py-5 bg-gradient-to-r from-[#17120a] via-[#121c33] to-[#0b1324] border-b border-amber-400/30">
          <button
            type="button"
            onClick={onClose}
            data-testid="founders100-close-btn"
            className="absolute top-3 right-3 p-1.5 text-slate-400 hover:text-white bg-white/5 hover:bg-white/15 rounded-[2px] cursor-pointer"
            aria-label="Close Founders 100 campaign"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-2 py-0.5 text-[10px] font-mono font-black uppercase bg-amber-400 text-[#050811] rounded-[2px]">
              LAUNCH CAMPAIGN
            </span>
            <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-400/35 rounded-[2px]">
              {remaining} / {total} SLOTS REMAINING
            </span>
            {activeClaim && (
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 rounded-[2px] flex items-center gap-1">
                <Award className="w-3 h-3" />
                FOUNDER #{activeClaim.founderNumber} BADGE ACTIVE
              </span>
            )}
          </div>

          <h2 className="text-xl sm:text-3xl font-display font-black uppercase tracking-tight text-white">
            OPERATION ZERO — FOUNDERS 100
          </h2>
          <p className="text-xs sm:text-sm font-mono text-amber-300/90 mt-0.5">
            WELCOME TO THE FIRST 100 OPERATIVES · 5 SERVER-SELECTED WEAPONS ACROSS 5 CATEGORIES
          </p>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Slot Progress Bar */}
          <div className="p-3.5 bg-[#080e1e] border border-white/10 rounded-[2px] space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300 uppercase">Founders 100 Launch Allocation</span>
              <span className="text-amber-300 font-bold">
                {claimed} Claimed · {remaining} Remaining of {total}
              </span>
            </div>
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-cyan-400 transition-all"
                style={{ width: `${Math.min(100, Math.round((claimed / Math.max(1, total)) * 100))}%` }}
              />
            </div>
            <p className="text-[11px] font-mono text-slate-400 leading-relaxed">
              {status?.eligibilityDisclosure ||
                'Awarded atomically server-side to the first 100 eligible first-time registered OPERATION ZERO accounts. Each Founder receives 5 random weapons — strictly 1 from every required weapon category — plus the permanent Founders 100 Badge.'}
            </p>
          </div>

          {/* 5 Guaranteed Categories Grid */}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
              GUARANTEED 5-CATEGORY ARSENAL DROP (1 RANDOM WEAPON PER CATEGORY)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {FOUNDERS_100_CATEGORIES.map((cat) => {
                const won = activeClaim?.weapons.find((w) => w.slotKey === cat.slotKey);
                return (
                  <div
                    key={cat.slotKey}
                    className={`p-3 rounded-[2px] border flex flex-col justify-between gap-2 ${
                      won
                        ? 'bg-emerald-950/30 border-emerald-400/45'
                        : 'bg-[#0a1224] border-white/12'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-mono font-bold uppercase text-amber-300">
                        {cat.displayLabel}
                      </span>
                      {won ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      )}
                    </div>
                    {won ? (
                      <div className="space-y-1">
                        <div className="text-xs font-display font-black text-white uppercase leading-tight">
                          {won.weaponName}
                        </div>
                        <div className="text-[10px] font-mono text-cyan-300 truncate">
                          {won.skinName}
                        </div>
                        {onEquipWeapon && (
                          <button
                            type="button"
                            onClick={() => onEquipWeapon(won.weaponId, won.skinId)}
                            className="mt-1 w-full py-1 text-[10px] font-mono font-bold uppercase bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/30 rounded-[2px] cursor-pointer"
                          >
                            Equip
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="text-[11px] font-mono text-slate-400">
                        1 Random {cat.displayLabel} + Special Finish
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-950/50 border border-red-500/40 text-xs font-mono text-red-200 rounded-[2px]">
              {errorMessage}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
              {status?.alreadyClaimed ? (
                <>
                  <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Claimed as <strong className="text-amber-300">Founder #{activeClaim?.founderNumber}</strong>. All 5 weapons are permanently in your inventory.
                  </span>
                </>
              ) : status?.eligible ? (
                <>
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-emerald-300 font-bold">
                    Your new account is ELIGIBLE for the Founders 100 Launch Drop!
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-slate-400">
                    {status?.ineligibleReason || 'Sign up with a new account to check Founders 100 eligibility.'}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeClaim && (
                <button
                  type="button"
                  onClick={() => {
                    setRevealRecord(activeClaim);
                    setRevealIndex(0);
                    setShowSummary(false);
                  }}
                  className="px-3.5 py-2 text-xs font-mono font-bold uppercase bg-white/10 hover:bg-white/20 text-amber-300 rounded-[2px] cursor-pointer"
                >
                  Inspect 5 Weapons in 3D
                </button>
              )}
              {status?.eligible && !status?.alreadyClaimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={handleClaimClick}
                  data-testid="founders100-claim-btn"
                  className="px-5 py-2.5 text-xs font-display font-black uppercase bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-110 text-[#050811] rounded-[2px] cursor-pointer disabled:opacity-60"
                >
                  {claiming ? 'Unsealing 5 Weapons...' : 'Claim 5 Founders Weapons'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-mono font-bold uppercase bg-white/10 hover:bg-white/20 text-white rounded-[2px] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
