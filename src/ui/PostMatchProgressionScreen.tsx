import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  FastForward,
  Gem,
  Home,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { GameMode } from '../../shared/constants';
import {
  MatchEndedSettlementSummary,
  PostMatchMissionDelta,
} from '../../shared/protocol';
import { WEAPONS, WeaponId } from '../../shared/weapons';
import { AudioManager } from '../core/AudioManager';
import { COSMETIC_CATALOG, ProgressionManager } from '../progression/ProgressionManager';
import { WeaponPreview3D } from './WeaponPreview3D';

export interface PostMatchStandingEntry {
  id: string;
  name: string;
  team: string;
  kills: number;
  deaths: number;
  score: number;
}

export interface PostMatchScreenData {
  roomId?: string;
  mode: GameMode;
  mapId?: string;
  mapName: string;
  winnerLabel: string;
  teamScores: { alpha: number; omega: number };
  teamNames?: { alpha: string; omega: string };
  standings: PostMatchStandingEntry[];
  localPlayerSocketId: string;
  localPlayerName: string;
  won: boolean;
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  score: number;
  placement: number;
  settlement: MatchEndedSettlementSummary;
  missionDeltas: PostMatchMissionDelta[];
  unlockedCosmeticIds: string[];
  equippedWeaponId: WeaponId;
  equippedCharacterSkinId: string;
}

export interface PostMatchProgressionScreenProps {
  data: PostMatchScreenData;
  reducedMotion?: boolean;
  onContinueToLobby: () => void;
  onPlayAgain: () => void;
}

const STAGE_DURATIONS_MS = [1100, 1250, 1450, 1200, 1050, 1400] as const;

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export const PostMatchProgressionScreen: React.FC<PostMatchProgressionScreenProps> = ({
  data,
  reducedMotion = false,
  onContinueToLobby,
  onPlayAgain,
}) => {
  const prefersReducedMotion = useMemo(() => {
    if (reducedMotion) return true;
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  }, [reducedMotion]);

  const hasMissions = data.missionDeltas.length > 0;
  const hasUnlocks = data.unlockedCosmeticIds.length > 0;

  // Stages: 1 Summary -> 2 XP -> 3 Level Bar -> 4 Currencies -> 5 Missions -> 6 3D Unlock -> 7 Complete
  const [stage, setStage] = useState<number>(prefersReducedMotion ? 7 : 1);
  const [skipped, setSkipped] = useState<boolean>(prefersReducedMotion);
  const [showScoreboard, setShowScoreboard] = useState(false);

  // Animated counters
  const [displayXpGained, setDisplayXpGained] = useState<number>(
    prefersReducedMotion ? data.settlement.xpGained : 0
  );
  const [displayTotalXp, setDisplayTotalXp] = useState<number>(
    prefersReducedMotion ? data.settlement.xpAfter : data.settlement.xpBefore
  );
  const [displayCoinsEarned, setDisplayCoinsEarned] = useState<number>(
    prefersReducedMotion ? data.settlement.coinsEarned : 0
  );
  const [displayDiamondsEarned, setDisplayDiamondsEarned] = useState<number>(
    prefersReducedMotion ? data.settlement.diamondsEarned : 0
  );
  const [leveledUpFlash, setLeveledUpFlash] = useState<boolean>(false);

  const lastAnnouncedLevelRef = useRef<number>(data.settlement.levelBefore);

  const handleSkip = () => {
    setSkipped(true);
    setStage(7);
    setDisplayXpGained(data.settlement.xpGained);
    setDisplayTotalXp(data.settlement.xpAfter);
    setDisplayCoinsEarned(data.settlement.coinsEarned);
    setDisplayDiamondsEarned(data.settlement.diamondsEarned);
  };

  // Stage progression timer
  useEffect(() => {
    if (skipped || stage >= 7) return;

    const advanceStage = () => {
      setStage((prev) => {
        if (prev === 4 && !hasMissions) {
          return hasUnlocks ? 6 : 7;
        }
        if (prev === 5 && !hasUnlocks) {
          return 7;
        }
        return Math.min(7, prev + 1);
      });
    };

    const delay = STAGE_DURATIONS_MS[Math.min(stage - 1, STAGE_DURATIONS_MS.length - 1)] ?? 1100;
    const timer = window.setTimeout(advanceStage, delay);
    return () => window.clearTimeout(timer);
  }, [stage, skipped, hasMissions, hasUnlocks]);

  // Stage 2: Count up XP gained (0 -> actual)
  useEffect(() => {
    if (skipped || stage < 2) return;
    if (stage > 2) {
      setDisplayXpGained(data.settlement.xpGained);
      return;
    }
    const target = data.settlement.xpGained;
    const startMs = performance.now();
    const duration = 950;
    let rafId = 0;

    const frame = (now: number) => {
      const p = easeOutCubic((now - startMs) / duration);
      setDisplayXpGained(Math.round(target * p));
      if (p < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        AudioManager.playUiClick();
      }
    };
    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [stage, skipped, data.settlement.xpGained]);

  // Stage 3: Animate Career XP Bar from xpBefore -> xpAfter (multi-level safe)
  useEffect(() => {
    if (skipped || stage < 3) return;
    if (stage > 3) {
      setDisplayTotalXp(data.settlement.xpAfter);
      return;
    }
    const startXp = data.settlement.xpBefore;
    const endXp = data.settlement.xpAfter;
    const startMs = performance.now();
    const duration = 1200;
    let rafId = 0;

    const frame = (now: number) => {
      const p = easeOutCubic((now - startMs) / duration);
      const currentXp = Math.round(startXp + (endXp - startXp) * p);
      setDisplayTotalXp(currentXp);

      const curLevel = ProgressionManager.computeLevelFromXp(currentXp, 2, data.settlement.levelBefore);
      if (curLevel > lastAnnouncedLevelRef.current) {
        lastAnnouncedLevelRef.current = curLevel;
        setLeveledUpFlash(true);
        AudioManager.playUiConfirm();
        window.setTimeout(() => setLeveledUpFlash(false), 1200);
      }

      if (p < 1) {
        rafId = window.requestAnimationFrame(frame);
      }
    };
    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [stage, skipped, data.settlement.xpBefore, data.settlement.xpAfter, data.settlement.levelBefore]);

  // Stage 4: Animate N-Coins & Diamonds separately (0 -> actual)
  useEffect(() => {
    if (skipped || stage < 4) return;
    if (stage > 4) {
      setDisplayCoinsEarned(data.settlement.coinsEarned);
      setDisplayDiamondsEarned(data.settlement.diamondsEarned);
      return;
    }
    const startMs = performance.now();
    const duration = 950;
    let rafId = 0;

    const frame = (now: number) => {
      const p = easeOutCubic((now - startMs) / duration);
      setDisplayCoinsEarned(Math.round(data.settlement.coinsEarned * p));
      setDisplayDiamondsEarned(Math.round(data.settlement.diamondsEarned * p));
      if (p < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        AudioManager.playUiClick();
      }
    };
    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [stage, skipped, data.settlement.coinsEarned, data.settlement.diamondsEarned]);

  const xpProgress = useMemo(
    () => ProgressionManager.getXpProgressForLevel(displayTotalXp, undefined, 2),
    [displayTotalXp]
  );

  const accuracyPct =
    data.shotsFired > 0 ? Math.min(100, Math.round((data.shotsHit / data.shotsFired) * 100)) : 0;
  const kdRatio = data.deaths > 0 ? (data.kills / data.deaths).toFixed(2) : `${data.kills}.00`;
  const levelsGained = Math.max(0, data.settlement.levelAfter - data.settlement.levelBefore);

  // Resolve first unlocked cosmetic for Stage 6 3D preview
  const featuredUnlock = useMemo(() => {
    if (data.unlockedCosmeticIds.length === 0) return null;
    const id = data.unlockedCosmeticIds[0];
    return COSMETIC_CATALOG.find((c) => c.id === id) || null;
  }, [data.unlockedCosmeticIds]);

  const unlockWeaponId: WeaponId = useMemo(() => {
    if (featuredUnlock?.targetWeaponId && WEAPONS[featuredUnlock.targetWeaponId as WeaponId]) {
      return featuredUnlock.targetWeaponId as WeaponId;
    }
    return data.equippedWeaponId;
  }, [featuredUnlock, data.equippedWeaponId]);

  const outcomeTitle = data.won ? 'VICTORY' : 'MATCH COMPLETE';
  const outcomeAccent = data.won ? 'text-[#FFD21F]' : 'text-[#00F0FF]';

  return (
    <div
      data-testid="post-match-progression-screen"
      className="fixed inset-0 z-50 bg-[#060913] text-white overflow-y-auto flex flex-col"
    >
      {/* Top Bar: Mode, Map & Skip Animation Control */}
      <div className="sticky top-0 z-20 bg-[#080D1B] border-b border-white/10 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Trophy className={`w-5 h-5 shrink-0 ${outcomeAccent}`} />
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400 truncate">
              OPERATION ZERO · AFTER-ACTION REPORT
            </div>
            <div className="text-xs sm:text-sm font-black uppercase tracking-wider text-white truncate">
              {data.mode.replace('_', ' ')} · {data.mapName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {stage < 7 && (
            <button
              type="button"
              data-testid="post-match-skip-btn"
              onClick={handleSkip}
              className="min-h-[38px] px-3 rounded bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#FFD21F]" />
              SKIP ANIMATION
            </button>
          )}
        </div>
      </div>

      {/* Main Content Container */}
      <div className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* STAGE 1: MATCH RESULT & COMBAT SUMMARY */}
        <section
          data-testid="post-match-stage-summary"
          className="rounded-md bg-[#0B1122] border border-white/12 p-4 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-slate-400">
                WINNER: {data.winnerLabel}
              </div>
              <h1
                className={`font-display text-3xl sm:text-5xl font-black uppercase tracking-wider leading-none mt-1 ${outcomeAccent}`}
              >
                {outcomeTitle}
              </h1>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <div className="px-3 py-1.5 rounded bg-[#121A32] border border-white/10">
                PLACEMENT <span className="font-black text-[#FFD21F]">#{data.placement}</span>
              </div>
              {(data.mode === GameMode.TDM || data.mode === GameMode.HARDPOINT) && (
                <div className="px-3 py-1.5 rounded bg-[#121A32] border border-white/10">
                  <span className="text-cyan-300 font-black">{data.teamScores.alpha}</span>
                  <span className="text-slate-500 mx-1.5">VS</span>
                  <span className="text-rose-300 font-black">{data.teamScores.omega}</span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[
              { label: 'ELIMINATIONS', value: String(data.kills), color: 'text-white' },
              { label: 'DEATHS', value: String(data.deaths), color: 'text-slate-300' },
              { label: 'K/D RATIO', value: kdRatio, color: 'text-[#00F0FF]' },
              { label: 'ACCURACY', value: `${accuracyPct}%`, color: 'text-emerald-300' },
              { label: 'MATCH SCORE', value: String(data.score), color: 'text-[#FFD21F]' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded bg-[#070B16] border border-white/10 px-3 py-2.5"
              >
                <div className="text-[10px] font-mono text-slate-400 uppercase">{stat.label}</div>
                <div className={`text-lg sm:text-xl font-black font-mono mt-0.5 ${stat.color}`}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          {/* Toggleable Full Match Standings */}
          <div>
            <button
              type="button"
              onClick={() => setShowScoreboard((v) => !v)}
              className="text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer"
            >
              {showScoreboard ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {showScoreboard ? 'HIDE FULL SCOREBOARD' : `VIEW FULL SCOREBOARD (${data.standings.length} OPERATIVES)`}
            </button>
            {showScoreboard && (
              <div className="mt-2.5 rounded border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#12192E] text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">OPERATIVE</th>
                      <th className="py-2 px-3">KILLS</th>
                      <th className="py-2 px-3">DEATHS</th>
                      <th className="py-2 px-3 text-right">SCORE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 bg-[#080D1B]">
                    {data.standings.map((row, idx) => {
                      const isMe = row.id === data.localPlayerSocketId;
                      return (
                        <tr key={row.id} className={isMe ? 'bg-[#00F0FF]/10 text-white' : 'text-slate-300'}>
                          <td className="py-2 px-3 font-bold">#{idx + 1}</td>
                          <td className="py-2 px-3 font-black">
                            {row.name}
                            {isMe ? ' (YOU)' : ''}
                          </td>
                          <td className="py-2 px-3 text-emerald-300">{row.kills}</td>
                          <td className="py-2 px-3 text-rose-300">{row.deaths}</td>
                          <td className="py-2 px-3 text-right text-[#FFD21F] font-bold">{row.score}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* STAGES 2 & 3: ANIMATED XP BREAKDOWN + CAREER LEVEL PROGRESSION BAR */}
        <section
          data-testid="post-match-stage-xp"
          className={`rounded-md border p-4 sm:p-6 space-y-4 transition-opacity duration-300 ${
            stage >= 2 ? 'opacity-100' : 'opacity-35'
          } ${
            leveledUpFlash || (stage >= 3 && levelsGained > 0)
              ? 'bg-[#12162A] border-[#FFD21F]/70'
              : 'bg-[#0B1122] border-[#00F0FF]/35'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Award className="w-5 h-5 text-[#00F0FF]" />
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                  CAREER EXPERIENCE EARNED
                </div>
                <div
                  data-testid="post-match-xp-counter"
                  className="text-2xl sm:text-3xl font-black font-mono text-[#00F0FF]"
                >
                  +{displayXpGained.toLocaleString()} XP
                </div>
              </div>
            </div>

            {levelsGained > 0 && stage >= 3 && (
              <div
                data-testid="post-match-level-up-badge"
                className="px-3.5 py-2 rounded bg-[#FFD21F] text-slate-950 font-black text-xs uppercase tracking-widest flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                LEVEL UP! LV.{data.settlement.levelBefore} → LV.{data.settlement.levelAfter}
              </div>
            )}
          </div>

          {/* Career XP Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-black text-white">
                CAREER LEVEL {xpProgress.currentLevel}
              </span>
              <span className="text-slate-300">
                {xpProgress.xpIntoLevel.toLocaleString()} /{' '}
                {xpProgress.xpRequiredForNextLevel.toLocaleString()} XP ({xpProgress.progressPct}%)
              </span>
            </div>
            <div className="w-full h-3.5 rounded-sm bg-[#060913] border border-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#00F0FF] via-[#38bdf8] to-[#FFD21F] transition-all duration-150"
                style={{ width: `${xpProgress.progressPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* STAGE 4: DUAL-CURRENCY REWARD COUNT-UPS (SEPARATE N-COINS & DIAMONDS) */}
        <section
          data-testid="post-match-stage-currencies"
          className={`grid grid-cols-1 sm:grid-cols-2 gap-3.5 transition-opacity duration-300 ${
            stage >= 4 ? 'opacity-100' : 'opacity-35'
          }`}
        >
          {/* N-COINS (Common Currency) */}
          <div className="rounded-md bg-[#0B1122] border border-[#FFD21F]/45 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded bg-[#FFD21F]/15 border border-[#FFD21F]/45 flex items-center justify-center shrink-0">
                <Coins className="w-6 h-6 text-[#FFD21F]" />
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                  N-COINS EARNED
                </div>
                <div
                  data-testid="post-match-coins-counter"
                  className="text-2xl font-black font-mono text-[#FFD21F]"
                >
                  +{displayCoinsEarned.toLocaleString()}
                </div>
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-slate-400">
              <div>BALANCE</div>
              <div className="text-white font-bold">
                {data.settlement.coinsAfter.toLocaleString()}
              </div>
            </div>
          </div>

          {/* DIAMONDS (Rare Currency) */}
          <div className="rounded-md bg-[#0B1122] border border-[#00F0FF]/45 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded bg-[#00F0FF]/15 border border-[#00F0FF]/45 flex items-center justify-center shrink-0">
                <Gem className="w-6 h-6 text-[#00F0FF]" />
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                  DIAMONDS {data.settlement.diamondsEarned > 0 ? '· RARE BONUS' : '· MILESTONE CURRENCY'}
                </div>
                <div
                  data-testid="post-match-diamonds-counter"
                  className="text-2xl font-black font-mono text-[#00F0FF]"
                >
                  +{displayDiamondsEarned.toLocaleString()}
                </div>
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-slate-400">
              <div>BALANCE</div>
              <div className="text-white font-bold">
                {data.settlement.diamondsAfter.toLocaleString()}
              </div>
            </div>
          </div>
        </section>

        {/* STAGE 5: MISSION & CHALLENGE PROGRESS */}
        {hasMissions && (
          <section
            data-testid="post-match-stage-missions"
            className={`rounded-md bg-[#0B1122] border border-emerald-500/35 p-4 sm:p-5 space-y-3 transition-opacity duration-300 ${
              stage >= 5 ? 'opacity-100' : 'opacity-35'
            }`}
          >
            <div className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-2">
              <Target className="w-4 h-4" />
              MISSION PROGRESS ({data.missionDeltas.length})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {data.missionDeltas.map((m) => {
                const progressVal = m.progressAfter ?? m.newProgress;
                const coinReward = m.rewardCoins ?? m.rewardCredits;
                const pct = Math.min(100, Math.round((progressVal / Math.max(1, m.target)) * 100));
                return (
                  <div
                    key={m.missionId || m.id}
                    className={`rounded p-3 border space-y-1.5 ${
                      m.completedNow
                        ? 'bg-emerald-950/50 border-emerald-400/60'
                        : 'bg-[#070B16] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-black text-white truncate">{m.title}</span>
                      {m.completedNow ? (
                        <span className="text-[10px] font-black text-emerald-300 flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> COMPLETED
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {progressVal}/{m.target}
                        </span>
                      )}
                    </div>
                    <div className="w-full h-2 rounded-sm bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          m.completedNow ? 'bg-emerald-400' : 'bg-[#00F0FF]'
                        }`}
                        style={{ width: `${stage >= 5 ? pct : 0}%` }}
                      />
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Reward: +{m.rewardXp} XP · +{coinReward} N-Coins
                      {m.rewardDiamonds ? ` · +${m.rewardDiamonds} Diamonds` : ''}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* STAGE 6: 3D UNLOCK REVEAL (OPERATOR OR WEAPON FINISH) */}
        {hasUnlocks && featuredUnlock && stage >= 6 && (
          <section
            data-testid="post-match-stage-unlock"
            className="rounded-md bg-[#0B1122] border border-[#FFD21F]/60 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#FFD21F]">
                <Sparkles className="w-4 h-4" />
                NEW ASSET UNLOCKED · {featuredUnlock.name}
              </div>
              <span className="px-2 py-0.5 rounded bg-[#FFD21F]/15 text-[#FFD21F] font-mono text-[10px] uppercase font-bold">
                {featuredUnlock.rarity}
              </span>
            </div>
            <div className="w-full h-[240px] sm:h-[280px] rounded overflow-hidden border border-white/10 bg-[#050811]">
              <WeaponPreview3D
                weaponId={unlockWeaponId}
                previewSubject={featuredUnlock.category === 'character_skin' ? 'character' : 'weapon'}
                skinId={featuredUnlock.category === 'weapon_skin' ? featuredUnlock.id : undefined}
                characterSkinId={
                  featuredUnlock.category === 'character_skin'
                    ? featuredUnlock.id
                    : data.equippedCharacterSkinId
                }
                initialAnimMode="turntable"
                cinematicCameraSweep
                hideControls
              />
            </div>
          </section>
        )}
      </div>

      {/* STAGE 7: STICKY BOTTOM ACTIONS */}
      <div className="sticky bottom-0 z-20 bg-[#080D1B] border-t border-white/10 px-4 sm:px-6 py-3.5 pb-[calc(14px+env(safe-area-inset-bottom,0px))]">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="text-[11px] font-mono text-slate-400">
            {data.settlement.alreadySettled
              ? 'Rewards verified & persisted on server.'
              : 'All match progression & currency rewards settled cleanly.'}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-testid="post-match-play-again-btn"
              onClick={onPlayAgain}
              className="flex-1 sm:flex-none min-h-[48px] px-5 rounded bg-[#141D36] hover:bg-[#1c284a] border border-[#00F0FF]/50 text-[#00F0FF] font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              PLAY AGAIN
            </button>
            <button
              type="button"
              data-testid="post-match-continue-btn"
              onClick={onContinueToLobby}
              className="flex-1 sm:flex-none min-h-[48px] px-6 rounded bg-[#FFD21F] hover:bg-[#ffe14d] text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              CONTINUE TO LOBBY
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
