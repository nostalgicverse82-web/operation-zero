import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LIVE_MATCHMAKING_MODES,
  MATCHMAKING_MAP_PROFILES,
  MATCHMAKING_MODE_CONFIGS,
  MatchmakingPhase,
  type MatchmakingSessionSnapshot,
} from '../../../shared/matchmaking';
import { isDeveloperOnlyMap } from '../../../shared/mapAccessPolicy';
import type { GameSettings } from '../../core/SettingsManager';
import type { ActiveInputScheme, ControllerFamily } from '../../input/InputManager';
import type { PlayerProfileData } from '../../progression/ProgressionManager';
import {
  ControllerHardwareDiagram,
  KeyboardMouseDiagram,
  MobileChassisDiagram,
} from './ControlsHardwareDiagrams';
import { getMapVisualAsset, getOperatorDisplayName } from './mapArtwork';
import {
  getInitialSlideIndexForInputScheme,
  getWeaponCategorySummaries,
  REAL_OPERATOR_SHOWCASE,
  TRAINING_MODE_CONFIG,
  WAITING_SHOWCASE_SLIDES,
  type WaitingShowcaseSlideDef,
} from './WaitingShowcaseData';

export interface FullScreenWaitingExperienceProps {
  mmSnapshot: MatchmakingSessionSnapshot;
  mmError: { code: string; message: string; recoverable?: boolean; severity?: string } | null;
  settings: GameSettings;
  profile: PlayerProfileData;
  activeInputScheme: ActiveInputScheme;
  activeControllerFamily: ControllerFamily;
  activeControllerShortLabel: string;
  connected: boolean;
  rttMs: number;
  isDeveloperMapAccess: boolean;
  activeParty?: {
    partyId: string;
    leaderPlayerId: string;
    members: Array<{
      playerId: string;
      callsign: string;
      level: number;
      ready: boolean;
      online: boolean;
      operatorId?: string;
    }>;
    maxSize: number;
  } | null;
  onCancelQueue: (reason?: string) => void;
  onClearMmError: () => void;
  onRespondProposal?: (proposalId: string, accept: boolean) => void;
}

function formatElapsedMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getPhaseDisplayLabel(phase: MatchmakingPhase, countdownSec: number): string {
  switch (phase) {
    case MatchmakingPhase.QUEUE_REQUESTED:
      return 'VALIDATING TICKET';
    case MatchmakingPhase.SEARCHING:
      return 'SEARCHING OPERATIVES';
    case MatchmakingPhase.PLAYER_FOUND:
      return 'OPERATIVES CONFIRMED';
    case MatchmakingPhase.MATCH_FORMING:
      return 'FORMING MATCH';
    case MatchmakingPhase.TEAM_BALANCING:
      return 'BALANCING SQUADS';
    case MatchmakingPhase.SERVER_ALLOCATING:
      return 'ALLOCATING ARENA';
    case MatchmakingPhase.MATCH_READY:
      return countdownSec > 0 ? `DEPLOYING IN ${countdownSec}S` : 'DEPLOYING NOW';
    case MatchmakingPhase.LOADING:
      return 'LOADING ARENA';
    default:
      return phase;
  }
}

export const FullScreenWaitingExperience: React.FC<FullScreenWaitingExperienceProps> = ({
  mmSnapshot,
  mmError,
  settings,
  profile,
  activeInputScheme,
  activeControllerFamily,
  activeControllerShortLabel,
  connected,
  rttMs,
  isDeveloperMapAccess,
  activeParty,
  onCancelQueue,
  onClearMmError,
  onRespondProposal,
}) => {
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(() =>
    getInitialSlideIndexForInputScheme(activeInputScheme)
  );
  const [isPaused, setIsPaused] = useState(false);
  const [slideProgressPct, setSlideProgressPct] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const openingShownRef = useRef(false);

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Clock offset so elapsed timer stays accurate against authoritative server timestamps
  const serverClockOffsetMsRef = useRef(0);
  useEffect(() => {
    if (typeof mmSnapshot.serverTimeMs === 'number' && mmSnapshot.serverTimeMs > 0) {
      serverClockOffsetMsRef.current = mmSnapshot.serverTimeMs - Date.now();
    }
  }, [mmSnapshot.serverTimeMs]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  // Isolated slide auto-rotation timer — NEVER resets when mmSnapshot heartbeats arrive!
  const currentSlide: WaitingShowcaseSlideDef =
    WAITING_SHOWCASE_SLIDES[activeSlideIndex] || WAITING_SHOWCASE_SLIDES[0];

  useEffect(() => {
    if (isPaused || reducedMotion) {
      setSlideProgressPct(0);
      return;
    }
    const isOpeningControls = !openingShownRef.current && activeSlideIndex <= 2;
    const durationMs = isOpeningControls ? 3500 : currentSlide.durationMs;
    const startedAt = Date.now();
    setSlideProgressPct(0);

    const tickId = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setSlideProgressPct(pct);
      if (elapsed >= durationMs) {
        openingShownRef.current = true;
        setActiveSlideIndex((prev) => (prev + 1) % WAITING_SHOWCASE_SLIDES.length);
      }
    }, 100);

    return () => window.clearInterval(tickId);
  }, [activeSlideIndex, isPaused, reducedMotion, currentSlide.durationMs]);

  // Keyboard shortcuts for slide navigation while waiting (left/right arrows, space pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        openingShownRef.current = true;
        setActiveSlideIndex((prev) => (prev + 1) % WAITING_SHOWCASE_SLIDES.length);
      } else if (e.key === 'ArrowLeft') {
        openingShownRef.current = true;
        setActiveSlideIndex(
          (prev) => (prev - 1 + WAITING_SHOWCASE_SLIDES.length) % WAITING_SHOWCASE_SLIDES.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const serverAlignedNowMs = nowMs + serverClockOffsetMsRef.current;
  const elapsedSec = mmSnapshot.queuedSinceMs
    ? Math.max(0, Math.floor((serverAlignedNowMs - mmSnapshot.queuedSinceMs) / 1000))
    : 0;

  const modeCfg = MATCHMAKING_MODE_CONFIGS[mmSnapshot.mode] || MATCHMAKING_MODE_CONFIGS.tdm;
  const mapLabel =
    mmSnapshot.assignedMapName ||
    (mmSnapshot.mapPreference === 'any'
      ? 'ANY COMPATIBLE MAP'
      : MATCHMAKING_MAP_PROFILES[mmSnapshot.mapPreference]?.name || mmSnapshot.mapPreference.toUpperCase());

  const prepRem = Math.max(0, mmSnapshot.prepRemainingSec || 0);
  const lowPopRem = Math.max(0, mmSnapshot.lowPopGraceRemainingSec || 0);
  const partySize = activeParty?.members.length || mmSnapshot.partySize || 1;
  const localMemberInParty = activeParty?.members.find(
    (m) => m.callsign.toLowerCase() === (settings.playerName || '').toLowerCase()
  );
  const isPartyLeader =
    !activeParty ||
    !localMemberInParty ||
    activeParty.leaderPlayerId === localMemberInParty.playerId;

  const weaponCategorySummaries = useMemo(() => getWeaponCategorySummaries(), []);
  const unlockedCosmeticsSet = useMemo(
    () => new Set(profile.unlockedCosmetics || ['char_vanguard_default']),
    [profile.unlockedCosmetics]
  );

  const proposal = mmSnapshot.alternativeProposal;
  const proposalRemainingSec = proposal
    ? Math.max(0, Math.ceil((proposal.expiresAtMs - serverAlignedNowMs) / 1000))
    : 0;

  const goPrev = () => {
    openingShownRef.current = true;
    setActiveSlideIndex(
      (prev) => (prev - 1 + WAITING_SHOWCASE_SLIDES.length) % WAITING_SHOWCASE_SLIDES.length
    );
  };
  const goNext = () => {
    openingShownRef.current = true;
    setActiveSlideIndex((prev) => (prev + 1) % WAITING_SHOWCASE_SLIDES.length);
  };
  const jumpToSlide = (idx: number) => {
    openingShownRef.current = true;
    setActiveSlideIndex(Math.max(0, Math.min(WAITING_SHOWCASE_SLIDES.length - 1, idx)));
  };

  // Unambiguous countdown label (never vague "15s")
  const countdownBadge = useMemo(() => {
    if (mmSnapshot.phase === MatchmakingPhase.MATCH_READY && mmSnapshot.countdownSec > 0) {
      return {
        label: `DEPLOYING IN ${mmSnapshot.countdownSec}S`,
        tone: 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200',
      };
    }
    if (mmSnapshot.phase === MatchmakingPhase.SEARCHING && prepRem > 0) {
      return {
        label: `MINIMUM WAIT COMPLETE IN ${prepRem}S`,
        tone: 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200',
      };
    }
    if (mmSnapshot.phase === MatchmakingPhase.SEARCHING && mmSnapshot.lowPopGraceActive && lowPopRem > 0) {
      return {
        label: `EXPANDED SEARCH WINDOW ${lowPopRem}S`,
        tone: 'border-amber-400/60 bg-amber-500/15 text-amber-200',
      };
    }
    return {
      label: getPhaseDisplayLabel(mmSnapshot.phase, mmSnapshot.countdownSec),
      tone: 'border-slate-600 bg-slate-800/80 text-slate-200',
    };
  }, [mmSnapshot.phase, mmSnapshot.countdownSec, mmSnapshot.lowPopGraceActive, prepRem, lowPopRem]);

  const renderSlideStage = () => {
    const s = currentSlide;

    // 01, 02, 03 — Full-Screen Visual Hardware Controls Showcase
    if (s.id === 'controls_pc' || s.id === 'controls_controller' || s.id === 'controls_mobile') {
      return (
        <div className="w-full h-full flex flex-col justify-center gap-3 sm:gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] text-cyan-300 font-bold">
                LIVE HARDWARE CONTROLS · {s.index < 10 ? `0${s.index}` : s.index} / {WAITING_SHOWCASE_SLIDES.length}
              </div>
              <h2 className="text-lg sm:text-2xl lg:text-3xl font-black uppercase tracking-tight text-white mt-0.5">
                {s.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">{s.subtitle}</p>
            </div>
            {/* Direct Input-Device Preview Switcher without leaving queue */}
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Control Hardware Platform">
              {[
                { idx: 0, label: 'PC KEYBOARD', active: activeInputScheme === 'keyboard_mouse' },
                { idx: 1, label: 'CONTROLLER', active: activeInputScheme === 'gamepad' },
                { idx: 2, label: 'MOBILE TOUCH', active: activeInputScheme === 'touch' },
              ].map((btn) => {
                const selected = activeSlideIndex === btn.idx;
                return (
                  <button
                    key={btn.label}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-testid={`waiting-controls-tab-${btn.idx}`}
                    onClick={() => jumpToSlide(btn.idx)}
                    className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded border font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                      selected
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                        : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    {btn.label}
                    {btn.active ? ' ●' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center">
            <div className="w-full max-w-5xl">
              {s.id === 'controls_pc' && <KeyboardMouseDiagram settings={settings} />}
              {s.id === 'controls_controller' && (
                <ControllerHardwareDiagram
                  family={activeControllerFamily}
                  shortLabel={activeControllerShortLabel}
                  isControllerActive={activeInputScheme === 'gamepad'}
                />
              )}
              {s.id === 'controls_mobile' && <MobileChassisDiagram settings={settings} />}
            </div>
          </div>
        </div>
      );
    }

    // 04 — Seven Real Tactical Operators
    if (s.id === 'operators') {
      return (
        <div className="w-full h-full flex flex-col justify-center gap-4">
          <div>
            <div className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] text-purple-300 font-bold">
              OPERATIVE ROSTER · 7 ARTICULATED FIRST-PERSON RIGS
            </div>
            <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tight text-white mt-0.5">
              {s.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">{s.subtitle}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {REAL_OPERATOR_SHOWCASE.map((op) => {
              const owned = unlockedCosmeticsSet.has(op.id);
              const equipped = profile.equipped?.character_skin === op.id;
              return (
                <div
                  key={op.id}
                  className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-3 sm:p-4 flex flex-col justify-between gap-2"
                  style={{ borderTopColor: op.accentHex, borderTopWidth: '3px' }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                        {op.rarity}
                      </span>
                      <span
                        className={`font-mono text-[9px] px-1.5 py-0.5 rounded uppercase font-bold ${
                          equipped
                            ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                            : owned
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {equipped ? 'EQUIPPED' : owned ? 'OWNED' : 'LOCKED'}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-black uppercase text-white mt-1.5">
                      {op.name}
                    </div>
                    <p className="text-[10px] sm:text-xs text-slate-400 mt-1 line-clamp-2">
                      {op.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // 05 — 92-Weapon Ballistic Arsenal
    if (s.id === 'weapons') {
      return (
        <div className="w-full h-full flex flex-col justify-center gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] text-amber-300 font-bold">
                LIVE ARMORY CATALOGUE · FACTORY &amp; ULTRA LEGENDARY FINISHES
              </div>
              <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tight text-white mt-0.5">
                {s.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">{s.subtitle}</p>
            </div>
            <div className="font-mono text-[11px] text-amber-200 bg-amber-500/15 border border-amber-400/40 px-3 py-1 rounded">
              YOUR ACTIVE OPERATOR: {getOperatorDisplayName(profile.equipped?.character_skin).toUpperCase()}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
            {weaponCategorySummaries.map((cat) => (
              <div
                key={cat.category}
                className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-3 sm:p-4 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-amber-300 font-bold">
                    {cat.category}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{cat.count} MODELS</span>
                </div>
                <div>
                  <div className="text-sm sm:text-base font-black text-white uppercase">
                    {cat.featured.name}
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2 font-mono text-[10px]">
                    <div className="bg-slate-950/80 rounded p-1.5 border border-slate-800">
                      <div className="text-slate-500">DMG</div>
                      <div className="text-white font-bold tabular-nums">
                        {cat.featured.bodyDamage}
                        {cat.featured.pelletsPerShot > 1 ? `×${cat.featured.pelletsPerShot}` : ''}
                      </div>
                    </div>
                    <div className="bg-slate-950/80 rounded p-1.5 border border-slate-800">
                      <div className="text-slate-500">RPM</div>
                      <div className="text-white font-bold tabular-nums">{cat.featured.rpm}</div>
                    </div>
                    <div className="bg-slate-950/80 rounded p-1.5 border border-slate-800">
                      <div className="text-slate-500">MAG</div>
                      <div className="text-white font-bold tabular-nums">{cat.featured.magazineSize}</div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // 06, 07, 08, 09 — Full-Bleed Map Intelligence Briefings
    if (s.mapId && MATCHMAKING_MAP_PROFILES[s.mapId]) {
      const mapProfile = MATCHMAKING_MAP_PROFILES[s.mapId];
      const visual = getMapVisualAsset(s.mapId);
      const isDevLocked = isDeveloperOnlyMap(s.mapId) && !isDeveloperMapAccess;

      return (
        <div
          className="relative w-full h-full rounded-2xl overflow-hidden border border-slate-700/80 flex flex-col justify-end p-4 sm:p-8"
          style={{ background: visual.fallbackGradient }}
        >
          <img
            src={visual.imageUrl}
            alt={mapProfile.name}
            className="absolute inset-0 w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050810] via-[#050810]/70 to-transparent" />

          <div className="relative z-10 max-w-4xl space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2.5 py-1 rounded font-mono text-[10px] font-bold uppercase tracking-widest border"
                style={{
                  color: visual.accentHex,
                  borderColor: `${visual.accentHex}80`,
                  backgroundColor: `${visual.accentHex}20`,
                }}
              >
                ARENA INTEL · {mapProfile.sizeCategory.toUpperCase()} ({mapProfile.dimensionsLabel})
              </span>
              {isDevLocked ? (
                <span className="px-2.5 py-1 rounded font-mono text-[10px] font-bold uppercase tracking-widest bg-amber-500/20 border border-amber-400/60 text-amber-200">
                  UNDER CONSTRUCTION · COMING SOON
                </span>
              ) : isDeveloperOnlyMap(s.mapId) ? (
                <span className="px-2.5 py-1 rounded font-mono text-[10px] font-bold uppercase tracking-widest bg-purple-500/25 border border-purple-400 text-purple-100">
                  DEVELOPER TESTING ACCESS VERIFIED
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded font-mono text-[10px] font-bold uppercase tracking-widest bg-emerald-500/20 border border-emerald-400/50 text-emerald-200">
                  LIVE ROTATION ACTIVE · {mapProfile.suitablePlayersLabel.toUpperCase()}
                </span>
              )}
            </div>

            <div>
              <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-white">
                {mapProfile.name}
              </h2>
              <p className="text-xs sm:text-base text-slate-200 mt-1 max-w-2xl">
                {isDevLocked
                  ? 'This 1200m × 1200m cyberpunk megacity expansion is currently under active construction and locked from public matchmaking until official launch.'
                  : mapProfile.environmentDescription}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 pt-1">
              {mapProfile.tacticalCharacteristics.map((tip) => (
                <div
                  key={tip}
                  className="rounded-lg bg-slate-950/80 border border-slate-700/80 px-3 py-2.5 text-xs text-slate-100 font-medium"
                >
                  <span className="text-cyan-400 font-mono mr-1.5">▸</span>
                  {tip}
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    // 11 — Live Combat Game Modes
    if (s.id === 'modes') {
      return (
        <div className="w-full h-full flex flex-col justify-center gap-4">
          <div>
            <div className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] text-emerald-300 font-bold">
              MULTIPLAYER FORMATS &amp; PARTY LIMITS
            </div>
            <h2 className="text-xl sm:text-3xl font-black uppercase tracking-tight text-white mt-0.5">
              {s.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">{s.subtitle}</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {[...LIVE_MATCHMAKING_MODES, TRAINING_MODE_CONFIG].slice(0, 6).map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-slate-700/80 bg-slate-900/85 p-3 sm:p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-black uppercase text-white">{m.name}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
                    {m.shortCode}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-cyan-300">
                  {m.playerFormat} · Max Party: {m.maxPartySize}
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-2">{m.objective}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // Structured Tactical Feature Showcases (10, 12, 13, 14, 15, 16, 17, 18, 19)
    const featureCardsBySlide: Record<
      string,
      Array<{ tag: string; heading: string; body: string }>
    > = {
      movement: [
        {
          tag: 'MOMENTUM',
          heading: 'Tactical Slide & Crouch Ducts',
          body: 'Trigger Slide while sprinting to carry speed under low-clearance reactor ducts and around hard corners with reduced silhouette.',
        },
        {
          tag: 'SLIDE-HOPPING',
          heading: 'Jump-Cancel Transitions',
          body: 'Chain Jump right before slide friction decays to maintain horizontal velocity across Dustline courtyards and Skyport bridges.',
        },
        {
          tag: 'GUNPLAY',
          heading: 'ADS Sight Alignment',
          body: 'Snap into Aim Down Sights out of movement to tighten projectile spread and confirm high-multiplier headshots.',
        },
      ],
      tactics: [
        {
          tag: 'NEON FOUNDRY',
          heading: 'Control Catwalks & Low Ducts',
          body: 'Hold elevated smelter catwalks to suppress the central reactor, and use slide ducts to flank entrenched Hardpoint anchors.',
        },
        {
          tag: 'DUSTLINE OUTPOST',
          heading: 'Watchtower High Ground',
          body: 'Contest the central ramp tower early; use shipping-crate flank lanes to break long sniper locks across the compound.',
        },
        {
          tag: 'SKYPORT TERMINAL',
          heading: 'Bridge Crossfires',
          body: 'Rotate across the upper boarding bridge to catch concourse pushes below, keeping cover pillars between sightlines.',
        },
      ],
      progression: [
        {
          tag: 'CAREER XP',
          heading: 'Earned in Completed Combat',
          body: 'Career Level XP, match victory bonuses, and daily missions settle server-side at match completion — never from idle waiting.',
        },
        {
          tag: 'WALLET',
          heading: 'N-Coins & Diamonds',
          body: 'Eliminations, precision headshots, and milestone level-ups credit your authoritative server wallet directly.',
        },
        {
          tag: 'YOUR STATUS',
          heading: `Level ${profile.level || 1} Operative`,
          body: `${(profile.credits || 0).toLocaleString()} N-Coins · ${(profile.diamonds || 0).toLocaleString()} Diamonds currently synced.`,
        },
      ],
      social: [
        {
          tag: 'DISCOVERY',
          heading: 'Find Real Operatives',
          body: 'Search operatives by callsign, review online presence, and send or accept friend requests in real time.',
        },
        {
          tag: 'MESSAGING',
          heading: 'Direct Messages & Read State',
          body: 'Coordinate loadouts and match times with persistent DMs, unread badges, and instant invite notifications.',
        },
        {
          tag: 'SAFETY',
          heading: 'Block & Moderation Controls',
          body: 'Mute or block disruptive accounts at any time with server-enforced invite and message filtering.',
        },
      ],
      party: [
        {
          tag: 'SYNCHRONIZED TICKET',
          heading: 'One Ticket for the Entire Squad',
          body: 'When the Party Leader launches matchmaking, every party member automatically transitions together on one shared ticket.',
        },
        {
          tag: '4V4 INTEGRITY',
          heading: 'Parties Are Never Split',
          body: 'Squads up to 4 stay on the same side in 4v4 TDM. Larger 5–8 player parties are guided cleanly to Custom Rooms.',
        },
        {
          tag: 'RECONNECT SAFE',
          heading: 'Mobile Wi-Fi Recovery',
          body: 'Brief network blips hold your squad slot and automatically resynchronize your party and matchmaking phase upon reconnect.',
        },
      ],
      gunsmith: [
        {
          tag: 'LOADOUTS S1–S4',
          heading: 'Four Instant Combat Presets',
          body: 'Configure Assault, CQC SMG/Shotgun, Marksman, and Specialist presets and switch cleanly between engagements.',
        },
        {
          tag: 'OPTICS & BARRELS',
          heading: 'Calibrated Sight Geometry',
          body: 'Each optic and muzzle profile aligns directly with your active weapon and first-person operator hand rig.',
        },
        {
          tag: 'FINISHES',
          heading: 'Factory & Ultra Skins',
          body: 'Equip authentic factory finishes or weapon-matched Ultra Legendary skins without altering weapon balance.',
        },
      ],
      training: [
        {
          tag: 'ZERO LATENCY',
          heading: 'Offline Ballistic Range',
          body: 'Test all unlocked weapons, spray patterns, and ADS transitions instantly in the calibrated Neon Foundry range.',
        },
        {
          tag: 'MOVING TARGETS',
          heading: 'Tracking & Flick Drills',
          body: 'Practice headshot tracking against stationary and strafing range targets before entering live PvP.',
        },
        {
          tag: 'SENSITIVITY',
          heading: 'Tune Mouse, Stick & Touch',
          body: 'Dial in DPI, controller deadzones, and mobile touch HUD button layout without risking match stats.',
        },
      ],
      server_fairplay: [
        {
          tag: '30HZ AUTHORITY',
          heading: 'Server-Verified Combat',
          body: 'Movement bounds, ammo pools, hit validation, and post-match economy settlements are enforced on the Node.js game server.',
        },
        {
          tag: 'ZERO HIDDEN BOTS',
          heading: '100% Real Human Live Queues',
          body: 'Live PvP matchmaking never silently injects AI bots. Practice Bots remain clearly separated in their dedicated mode.',
        },
        {
          tag: 'TRANSPARENT TELEMETRY',
          heading: 'Honest Queue Counts',
          body: 'Every player count, elapsed timer, and countdown displayed here comes directly from the authoritative matchmaking service.',
        },
      ],
      smart_queue: [
        {
          tag: '0–15 SECONDS',
          heading: 'Minimum Preparation Window',
          body: 'Live queues hold a 15-second preparation window to pack fuller human lobbies before launching.',
        },
        {
          tag: '20+ SECONDS',
          heading: 'Long-Wait Discovery',
          body: 'If your primary map or mode is quiet, the server notifies you cleanly and scans compatible human queues.',
        },
        {
          tag: 'EXPLICIT CONSENT',
          heading: 'Smart Alternative Proposals',
          body: 'You are never silently forced onto another map or mode — both sides must explicitly click Accept Match to merge.',
        },
      ],
    };

    const cards = featureCardsBySlide[s.id] || [];
    return (
      <div className="w-full h-full flex flex-col justify-center gap-5">
        <div className="max-w-3xl">
          <div
            className="font-mono text-[10px] sm:text-xs uppercase tracking-[0.22em] font-bold"
            style={{ color: s.accentHex }}
          >
            {s.category} · BRIEFING {s.index < 10 ? `0${s.index}` : s.index} / {WAITING_SHOWCASE_SLIDES.length}
          </div>
          <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
            {s.title}
          </h2>
          <p className="text-xs sm:text-base text-slate-300 mt-1">{s.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
          {cards.map((c) => (
            <div
              key={c.heading}
              className="rounded-xl border border-slate-700/80 bg-slate-900/85 p-4 sm:p-5 flex flex-col gap-2"
              style={{ borderLeftColor: s.accentHex, borderLeftWidth: '3px' }}
            >
              <div
                className="font-mono text-[10px] uppercase tracking-widest font-bold"
                style={{ color: s.accentHex }}
              >
                {c.tag}
              </div>
              <div className="text-sm sm:text-base font-black uppercase text-white">{c.heading}</div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{c.body}</p>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="fullscreen-waiting-experience"
      className="fixed inset-0 z-50 h-[100dvh] w-full flex flex-col overflow-hidden bg-[#050810] text-slate-100 select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 12%, rgba(34,211,238,0.12), transparent 42%), radial-gradient(circle at 82% 85%, rgba(168,85,247,0.10), transparent 45%)',
      }}
    >
      {/* 1. PERSISTENT TOP MATCHMAKING STATUS BAR (Compact 2-row on mobile, 1-row on desktop) */}
      <header
        data-testid="waiting-status-bar"
        className="shrink-0 border-b border-slate-800/90 bg-[#070c17]/95 backdrop-blur-md px-2.5 sm:px-5 py-1.5 sm:py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 sm:gap-2"
      >
        {/* Row 1 (Mobile) / Left (Desktop): Identity + Party + Timer/Cancel on mobile */}
        <div className="flex items-center justify-between lg:justify-start gap-1.5 sm:gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-cyan-400 animate-pulse shrink-0" />
            <span className="font-mono text-[10.5px] sm:text-xs font-black uppercase tracking-wider text-white truncate max-w-[110px] sm:max-w-none">
              {settings.playerName || 'OPERATIVE'}
            </span>
            <span className="font-mono text-[9.5px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-cyan-300 font-bold uppercase shrink-0">
              {partySize > 1 ? `PARTY ${partySize}/${activeParty?.maxSize || 4}` : 'SOLO'}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-2 min-w-0">
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-white font-bold uppercase truncate">
              {modeCfg.name} · {mapLabel}
            </span>
            <span
              data-testid="waiting-humans-count"
              className="font-mono text-[11px] px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 font-bold whitespace-nowrap"
            >
              {mmSnapshot.humansFound} CONFIRMED · MIN {mmSnapshot.minPlayersRequired} / TARGET{' '}
              {mmSnapshot.targetPlayers || mmSnapshot.maxPlayers} / MAX {mmSnapshot.maxPlayers}
            </span>
          </div>

          {/* Mobile inline Timer + Cancel so Row 1 stays crisp */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <span className="font-mono text-[11px] font-black text-white bg-slate-900 border border-slate-700 px-2 py-1 rounded tabular-nums">
              {formatElapsedMmSs(elapsedSec)}
            </span>
            <button
              type="button"
              onClick={() => onCancelQueue('user_cancelled')}
              className="min-h-[32px] px-2.5 py-1 rounded border border-rose-500/70 bg-rose-600/20 hover:bg-rose-600/35 text-rose-100 font-mono text-[10px] font-black uppercase tracking-wider cursor-pointer"
            >
              CANCEL
            </button>
          </div>
        </div>

        {/* Row 2 (Mobile) / Right (Desktop): Mode/Map/Humans (mobile) + Countdown + Desktop Timer/Region/Cancel */}
        <div className="flex items-center justify-between lg:justify-end gap-1.5 sm:gap-2.5 min-w-0">
          <div className="flex lg:hidden items-center gap-1.5 min-w-0 overflow-hidden">
            <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-white font-bold uppercase truncate">
              {modeCfg.shortCode || modeCfg.name} · {mapLabel}
            </span>
            <span className="font-mono text-[9.5px] px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 font-bold shrink-0">
              {mmSnapshot.humansFound}/{mmSnapshot.maxPlayers}
            </span>
          </div>

          <span
            data-testid="waiting-countdown-badge"
            className={`font-mono text-[9.5px] sm:text-[11px] px-2 sm:px-2.5 py-0.5 sm:py-1 rounded border font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${countdownBadge.tone}`}
          >
            {countdownBadge.label}
          </span>

          <span
            data-testid="waiting-elapsed-timer"
            className="hidden lg:inline-block font-mono text-sm font-black text-white bg-slate-900 border border-slate-700 px-2.5 py-1 rounded tabular-nums"
          >
            {formatElapsedMmSs(elapsedSec)}
          </span>

          <span className="hidden xl:inline-flex items-center gap-1.5 font-mono text-[10px] text-slate-400 bg-slate-900/80 border border-slate-800 px-2 py-1 rounded">
            <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-rose-400'}`} />
            {mmSnapshot.regionLabel} · {rttMs}ms
          </span>

          <button
            type="button"
            data-testid="cancel-matchmaking-btn"
            onClick={() => onCancelQueue('user_cancelled')}
            className="hidden lg:inline-flex items-center min-h-[36px] px-4 py-1.5 rounded border border-rose-500/70 bg-rose-600/20 hover:bg-rose-600/35 text-rose-100 font-mono text-xs font-black uppercase tracking-wider cursor-pointer transition-colors"
          >
            CANCEL MATCHMAKING
          </button>
        </div>
      </header>

      {/* 2. SEVERITY-TYPED ALERT / LONG-WAIT BANNER (Amber Warning for 20s Wait — Never Fatal Red!) */}
      {(mmSnapshot.longWaitWarningActive || mmError) && (
        <div className="shrink-0 px-3 sm:px-5 pt-2 flex flex-col gap-1.5">
          {mmSnapshot.longWaitWarningActive && !proposal && (
            <div
              data-testid="waiting-long-wait-banner"
              className="rounded-lg border border-amber-400/60 bg-amber-500/15 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 text-xs font-mono text-amber-100 font-bold">
                <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
                <span>
                  {mmSnapshot.longWaitMessage ||
                    'GAME IS TAKING LONGER THAN EXPECTED — scanning compatible operatives & arenas.'}
                </span>
              </div>
              <span className="font-mono text-[10px] text-amber-200/90 uppercase">
                LIVE REAL-HUMAN QUEUE · ZERO HIDDEN BOTS
              </span>
            </div>
          )}

          {mmError && (
            <div
              data-testid="waiting-error-banner"
              className={`rounded-lg border px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-mono ${
                mmError.severity === 'fatal'
                  ? 'border-rose-500/70 bg-rose-950/70 text-rose-100'
                  : 'border-amber-500/60 bg-amber-950/60 text-amber-100'
              }`}
            >
              <span>
                <strong className="uppercase mr-1.5">[{mmError.code}]</strong>
                {mmError.message}
              </span>
              <button
                type="button"
                onClick={onClearMmError}
                className="px-2 py-0.5 rounded border border-current/30 text-[10px] uppercase cursor-pointer"
              >
                DISMISS
              </button>
            </div>
          )}
        </div>
      )}

      {/* 3. SMART CROSS-QUEUE ALTERNATIVE MATCH PROPOSAL OVERLAY (Explicit Both-Sides Consent) */}
      {proposal && proposal.status === 'pending' && (
        <div
          data-testid="smart-proposal-banner"
          className="shrink-0 mx-3 sm:mx-5 mt-2 rounded-xl border-2 border-cyan-400/80 bg-[#081525]/95 p-3 sm:p-4 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-cyan-500/25 border border-cyan-300/60 font-mono text-[10px] font-black uppercase text-cyan-100">
                ALTERNATIVE MATCH AVAILABLE · {proposal.compatibilityScore}% MATCH
              </span>
              <span className="font-mono text-[10px] text-amber-300 font-bold uppercase">
                EXPIRES IN {proposalRemainingSec}S
              </span>
            </div>
            <div className="text-sm sm:text-base font-black text-white uppercase">
              {MATCHMAKING_MODE_CONFIGS[proposal.proposedMode]?.name || proposal.proposedMode} ON{' '}
              {proposal.proposedMapName} ({proposal.totalHumans} OPERATIVES READY)
            </div>
            <div className="text-xs text-slate-300">{proposal.reason}</div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {proposal.yourQueueAccepted ? (
              <span className="px-3 py-2 rounded-lg border border-emerald-400/60 bg-emerald-500/20 font-mono text-xs font-bold text-emerald-100 uppercase">
                ACCEPTED · AWAITING OTHER OPERATIVES...
              </span>
            ) : !isPartyLeader ? (
              <span className="px-3 py-2 rounded-lg border border-slate-600 bg-slate-800/80 font-mono text-xs text-slate-200 uppercase">
                AWAITING PARTY LEADER DECISION...
              </span>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="proposal-accept-btn"
                  onClick={() => onRespondProposal?.(proposal.proposalId, true)}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono text-xs font-black uppercase tracking-wider cursor-pointer transition-colors"
                >
                  ACCEPT MATCH
                </button>
                <button
                  type="button"
                  data-testid="proposal-decline-btn"
                  onClick={() => onRespondProposal?.(proposal.proposalId, false)}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-600 bg-slate-900 hover:bg-slate-800 text-slate-100 font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  KEEP SEARCHING
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* 4. FULL-VIEWPORT CENTRAL CINEMATIC INTELLIGENCE STAGE (One Rich Segment at a Time) */}
      <main
        data-testid="waiting-showcase-stage"
        className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 lg:px-10 py-3 sm:py-5 flex items-center justify-center"
      >
        <div className="w-full max-w-6xl h-full flex flex-col justify-center">
          {renderSlideStage()}
        </div>
      </main>

      {/* 5. BOTTOM CINEMATIC SLIDE NAVIGATION & PROGRESS BAR */}
      <footer
        data-testid="waiting-slide-controls"
        className="shrink-0 border-t border-slate-800/90 bg-[#070c17]/95 backdrop-blur-md px-3 sm:px-5 py-2.5 space-y-2"
      >
        {/* Smooth Slide Auto-Rotation Progress Line */}
        <div className="w-full h-1 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full transition-all duration-100"
            style={{
              width: isPaused || reducedMotion ? '100%' : `${slideProgressPct}%`,
              backgroundColor: currentSlide.accentHex,
              opacity: isPaused ? 0.35 : 0.9,
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Slide Counter + Quick Category Jumps */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            <span
              data-testid="waiting-slide-counter"
              className="font-mono text-[11px] font-black text-cyan-300 bg-cyan-500/10 border border-cyan-400/40 px-2 py-0.5 rounded"
            >
              {currentSlide.index < 10 ? `0${currentSlide.index}` : currentSlide.index} /{' '}
              {WAITING_SHOWCASE_SLIDES.length}
            </span>
            <span className="font-mono text-[10px] sm:text-xs text-slate-200 font-bold uppercase truncate max-w-[180px] sm:max-w-[300px]">
              {currentSlide.title}
            </span>

            <div className="hidden lg:flex items-center gap-1 ml-2">
              {[
                { label: 'CONTROLS', idx: getInitialSlideIndexForInputScheme(activeInputScheme) },
                { label: 'OPERATORS', idx: 3 },
                { label: 'ARSENAL', idx: 4 },
                { label: 'MAPS', idx: 5 },
                { label: 'MODES', idx: 10 },
                { label: 'SMART QUEUE', idx: 18 },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => jumpToSlide(q.idx)}
                  className="px-2 py-0.5 rounded border border-slate-700/80 bg-slate-900/90 hover:border-cyan-400/60 text-slate-300 hover:text-white font-mono text-[9.5px] font-bold uppercase cursor-pointer transition-colors"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Prev / Pause / Next Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="waiting-slide-prev"
              onClick={goPrev}
              className="min-h-[34px] px-2.5 sm:px-3 py-1 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200 font-mono text-[10px] font-bold uppercase cursor-pointer"
            >
              ◀ PREV
            </button>
            <button
              type="button"
              data-testid="waiting-slide-pause"
              onClick={() => setIsPaused((p) => !p)}
              className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded border font-mono text-[10px] font-bold uppercase cursor-pointer ${
                isPaused
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
              }`}
            >
              {isPaused ? '▶ RESUME' : '❚❚ PAUSE'}
            </button>
            <button
              type="button"
              data-testid="waiting-slide-next"
              onClick={goNext}
              className="min-h-[34px] px-2.5 sm:px-3 py-1 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200 font-mono text-[10px] font-bold uppercase cursor-pointer"
            >
              NEXT ▶
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
