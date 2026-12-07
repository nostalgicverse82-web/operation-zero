import React from 'react';
import { Award, CheckCircle2, Shield, Sparkles, TrendingUp, X } from 'lucide-react';
import { FullscreenCinematicOverlay } from './FullscreenCinematicOverlay';
import { WeaponPreview3D } from './WeaponPreview3D';

export type ProgressionCelebrationEvent =
  | {
      kind: 'welcome';
      username: string;
      level: number;
      tierLabel: string;
      characterSkinId: string;
      isNewAccount?: boolean;
    }
  | {
      kind: 'level_up';
      username: string;
      previousLevel: number;
      newLevel: number;
      xpGained: number;
      xpToNextLevel: number;
      rewardCoins: number;
      rewardDiamonds: number;
      unlocks?: string[];
    }
  | {
      kind: 'mission_complete';
      missionTitle: string;
      missionDescription: string;
      conditionLabel: string;
      progressText: string;
      rewardCoins: number;
      rewardDiamonds: number;
      rewardXp: number;
    };

export interface ProgressionCelebrationOverlayProps {
  event: ProgressionCelebrationEvent | null;
  onDismiss: () => void;
  reducedMotion?: boolean;
}

/**
 * Full-Viewport Cinematic Overlay for Verified Account & Progression Milestones:
 * - Welcome (session-once with real operative username, selected 3D Operator, and level)
 * - Level-Up (verified level increase: prev -> new level, XP gained, XP to next level, rewards)
 * - Mission Completion (verified completion: title, description, condition, progress, rewards)
 */
export const ProgressionCelebrationOverlay: React.FC<ProgressionCelebrationOverlayProps> = ({
  event,
  onDismiss,
  reducedMotion = false,
}) => {
  if (!event) return null;

  const accentHex =
    event.kind === 'welcome'
      ? '#06b6d4'
      : event.kind === 'level_up'
      ? '#f59e0b'
      : '#10b981';

  const headerLabel =
    event.kind === 'welcome'
      ? 'OPERATION ZERO · OPERATIVE BRIEFING'
      : event.kind === 'level_up'
      ? 'CAREER RANK PROMOTION · SERVER VERIFIED'
      : 'MISSION DIRECTIVE COMPLETED · REWARDS CREDITED';

  return (
    <FullscreenCinematicOverlay
      open={true}
      testId={`progression-celebration-${event.kind}`}
      ariaLabel={headerLabel}
      accentHex={accentHex}
      reducedMotion={reducedMotion}
      onPrimaryConfirm={onDismiss}
      onDismiss={onDismiss}
      topBar={
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs sm:text-sm font-display font-black uppercase tracking-wider text-white truncate">
              {headerLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            data-testid="progression-celebration-close-btn"
            aria-label="Close celebration"
            className="p-2 text-slate-300 hover:text-white bg-white/5 hover:bg-white/15 border border-white/10 rounded-[3px] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      }
      bottomBar={
        <div className="max-w-4xl mx-auto flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onDismiss}
            data-testid="progression-celebration-continue-btn"
            className="w-full sm:w-auto min-h-[44px] px-8 py-2.5 text-xs sm:text-sm font-display font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-110 text-[#050811] rounded-[3px] cursor-pointer"
          >
            {event.kind === 'welcome'
              ? 'ENTER COMMAND LOBBY'
              : event.kind === 'level_up'
              ? 'CONTINUE DEPLOYMENT'
              : 'COLLECT & CONTINUE'}
          </button>
        </div>
      }
    >
      {event.kind === 'welcome' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 px-5 sm:px-10 py-4 sm:py-6 overflow-y-auto">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-4">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 bg-cyan-500/15 border border-cyan-400/45 text-cyan-300 font-mono text-[11px] font-bold uppercase tracking-widest rounded-[2px]">
              <Shield className="w-3.5 h-3.5" />
              {event.isNewAccount ? 'NEW OPERATIVE ENLISTED' : 'WELCOME BACK, OPERATIVE'}
            </div>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-display font-black uppercase tracking-tight text-white leading-[0.98]">
              {event.username}
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
              <span className="px-3 py-1.5 bg-amber-400/15 border border-amber-400/45 text-amber-300 font-bold rounded-[2px]">
                LEVEL {event.level}
              </span>
              <span className="px-3 py-1.5 bg-white/10 border border-white/15 text-slate-200 font-bold uppercase rounded-[2px]">
                {event.tierLabel}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-mono text-slate-300 max-w-lg leading-relaxed">
              Your 92-weapon arsenal, active operator suit, server-verified wallet, and tactical
              loadouts are synchronized and ready for deployment.
            </p>
          </div>
          <div className="lg:col-span-6 min-h-[260px] lg:min-h-0 h-full rounded-[4px] border border-cyan-400/20 bg-slate-950/40 overflow-hidden">
            <WeaponPreview3D
              weaponId="assault_rifle"
              previewSubject="character"
              characterSkinId={event.characterSkinId || 'char_vanguard_default'}
              initialAnimMode="celebrate"
              controlledCharView="orbit"
              hideControls={true}
            />
          </div>
        </div>
      )}

      {event.kind === 'level_up' && (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-6 py-8 overflow-y-auto">
          <div className="max-w-2xl w-full space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-amber-400/15 border border-amber-400/60 text-amber-300 font-mono text-xs font-black uppercase tracking-[0.22em] rounded-full">
              <TrendingUp className="w-4 h-4" />
              LEVEL UP · {event.username}
            </div>

            <div className="flex items-center justify-center gap-5 sm:gap-8">
              <div className="text-center">
                <div className="text-[10px] font-mono uppercase text-slate-400">PREVIOUS</div>
                <div className="text-4xl sm:text-6xl font-display font-black text-slate-400">
                  LVL {event.previousLevel}
                </div>
              </div>
              <div className="text-2xl sm:text-4xl font-display font-black text-amber-400">→</div>
              <div className="text-center">
                <div className="text-[10px] font-mono uppercase text-amber-300">NEW RANK</div>
                <div className="text-5xl sm:text-7xl font-display font-black text-transparent bg-clip-text bg-gradient-to-b from-white via-amber-200 to-amber-400">
                  LVL {event.newLevel}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-xs">
              <div className="p-3 bg-slate-900/80 border border-white/15 rounded-[3px]">
                <div className="text-[10px] text-slate-400 uppercase">XP Gained</div>
                <div className="text-base font-black text-emerald-300">
                  +{event.xpGained.toLocaleString()} XP
                </div>
              </div>
              <div className="p-3 bg-slate-900/80 border border-white/15 rounded-[3px]">
                <div className="text-[10px] text-slate-400 uppercase">To Next Level</div>
                <div className="text-base font-black text-white">
                  {event.xpToNextLevel.toLocaleString()} XP
                </div>
              </div>
              <div className="p-3 bg-amber-950/35 border border-amber-400/40 rounded-[3px]">
                <div className="text-[10px] text-amber-300/80 uppercase">N-Coins Bonus</div>
                <div className="text-base font-black text-amber-300">
                  +{event.rewardCoins.toLocaleString()} N-Coins
                </div>
              </div>
              <div className="p-3 bg-cyan-950/35 border border-cyan-400/40 rounded-[3px]">
                <div className="text-[10px] text-cyan-300/80 uppercase">Diamonds Bonus</div>
                <div className="text-base font-black text-cyan-300">
                  +{event.rewardDiamonds.toLocaleString()} Diamonds
                </div>
              </div>
            </div>

            {event.unlocks && event.unlocks.length > 0 && (
              <div className="p-3.5 bg-slate-900/70 border border-white/12 rounded-[3px] text-left">
                <div className="text-[10px] font-mono uppercase text-amber-300 mb-1.5">
                  NEW UNLOCKS AVAILABLE
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {event.unlocks.map((u) => (
                    <span
                      key={u}
                      className="px-2.5 py-1 text-xs font-mono bg-white/10 text-white rounded-[2px]"
                    >
                      {u}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {event.kind === 'mission_complete' && (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-6 py-8 overflow-y-auto">
          <div className="max-w-2xl w-full space-y-5">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-500/15 border border-emerald-400/60 text-emerald-300 font-mono text-xs font-black uppercase tracking-[0.22em] rounded-full">
              <CheckCircle2 className="w-4 h-4" />
              MISSION ACCOMPLISHED
            </div>
            <h1 className="text-3xl sm:text-5xl font-display font-black uppercase tracking-tight text-white">
              {event.missionTitle}
            </h1>
            <p className="text-xs sm:text-sm font-mono text-slate-300 max-w-xl mx-auto">
              {event.missionDescription}
            </p>

            <div className="inline-flex items-center gap-3 px-4 py-2 bg-slate-900/85 border border-emerald-400/35 rounded-[3px] font-mono text-xs">
              <Award className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-slate-300">{event.conditionLabel}</span>
              <span className="text-emerald-300 font-bold">{event.progressText}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
              <div className="p-3.5 bg-amber-950/35 border border-amber-400/40 rounded-[3px]">
                <div className="text-[10px] text-amber-300/80 uppercase">N-Coins Credited</div>
                <div className="text-xl font-display font-black text-amber-300">
                  +{event.rewardCoins.toLocaleString()} N-Coins
                </div>
              </div>
              <div className="p-3.5 bg-cyan-950/35 border border-cyan-400/40 rounded-[3px]">
                <div className="text-[10px] text-cyan-300/80 uppercase">Diamonds Credited</div>
                <div className="text-xl font-display font-black text-cyan-300">
                  +{event.rewardDiamonds.toLocaleString()} Diamonds
                </div>
              </div>
              <div className="p-3.5 bg-emerald-950/35 border border-emerald-400/40 rounded-[3px]">
                <div className="text-[10px] text-emerald-300/80 uppercase">Career XP</div>
                <div className="text-xl font-display font-black text-emerald-300">
                  +{event.rewardXp.toLocaleString()} XP
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </FullscreenCinematicOverlay>
  );
};
