import React, { useEffect, useState } from 'react';
import { GameMode, type TeamId } from '../../../shared/constants';
import {
  MATCHMAKING_MAP_PROFILES,
  MATCHMAKING_MODE_CONFIGS,
} from '../../../shared/matchmaking';
import type { GameSettings } from '../../core/SettingsManager';
import type { ActiveInputScheme, ControllerFamily } from '../../input/InputManager';
import { AdaptiveControlsBriefing } from './AdaptiveControlsBriefing';
import { getMapVisualAsset, getOperatorDisplayName } from './mapArtwork';

export interface LoadingMilestone {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'done' | 'error';
}

export interface LoadingRosterMember {
  id: string;
  displayName: string;
  team: TeamId;
  operatorId: string;
  isBot: boolean;
  level?: number;
}

export interface MatchLoadingContext {
  kind: 'live' | 'bot';
  roomId: string;
  matchId?: string;
  mode: GameMode;
  mapId: string;
  mapName: string;
  teamNames: { alpha: string; omega: string };
  roster: LoadingRosterMember[];
  botDifficulty?: string;
}

interface MatchLoadingScreenProps {
  context: MatchLoadingContext;
  milestones: LoadingMilestone[];
  connected: boolean;
  rttMs: number;
  settings: GameSettings;
  activeInputScheme: ActiveInputScheme;
  activeControllerFamily?: ControllerFamily;
  activeControllerShortLabel?: string;
  stalledMessage?: string | null;
  onAbortToLobby: () => void;
}

const TACTICAL_TIPS: Record<GameMode, string[]> = {
  [GameMode.TDM]: [
    'Hold crossfires with teammates to trade eliminations immediately.',
    'Use elevated catwalks and flank routes to break defensive setups.',
    'Reload behind hard cover — watch your teammate positions before pushing.',
  ],
  [GameMode.FFA]: [
    'Keep moving after every elimination; gunshots reveal your sector to nearby operatives.',
    'Chain sprint-to-slide hops across open lanes to disrupt enemy tracking.',
    'Control mid-arena sightlines without overexposing your back.',
  ],
  [GameMode.GUN_GAME]: [
    'Every confirmed elimination advances your weapon immediately — adapt your range.',
    'Close the gap on shotgun tiers and hold long angles on precision tiers.',
    'Pre-aim corners to secure clean opening shots on unfamiliar weapons.',
  ],
  [GameMode.HARDPOINT]: [
    'Rotate early to the next reactor zone before the current timer expires.',
    'Contesting the active zone halts opponent scoring immediately.',
    'Anchor the perimeter sightlines rather than clustering inside the center.',
  ],
  [GameMode.SNIPER_ARENA]: [
    'Aim at head height across long corridors before peeking.',
    'Reposition immediately after firing to avoid counter-snipes.',
    'Use slide peeks to clear tight angles with minimal exposure.',
  ],
  [GameMode.SHOTGUN_ARENA]: [
    'Use slide-hops and cover pockets to close distance rapidly.',
    'Center-mass shots maximize pellet count at close-to-mid range.',
    'Keep shells topped off between engagements.',
  ],
  [GameMode.TRAINING]: [
    'Test recoil patterns, sensitivity, and slide timing before entering live queues.',
  ],
};

export const MatchLoadingScreen: React.FC<MatchLoadingScreenProps> = ({
  context,
  milestones,
  connected,
  rttMs,
  settings,
  activeInputScheme,
  activeControllerFamily,
  activeControllerShortLabel,
  stalledMessage,
  onAbortToLobby,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);

  const mapAsset = getMapVisualAsset(context.mapId);
  const mapProfile = MATCHMAKING_MAP_PROFILES[context.mapId];
  const modeCfg = MATCHMAKING_MODE_CONFIGS[context.mode];
  const tips = TACTICAL_TIPS[context.mode] || TACTICAL_TIPS[GameMode.TDM];

  useEffect(() => {
    const id = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % tips.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [tips.length]);

  const doneCount = milestones.filter((m) => m.status === 'done').length;
  const totalCount = Math.max(1, milestones.length);
  const progressPct = Math.round((doneCount / totalCount) * 100);
  const activeStep = milestones.find((m) => m.status === 'active') || milestones[milestones.length - 1];

  const isTeamMode = modeCfg?.isTeamBased;
  const alphaRoster = context.roster.filter((r) => r.team === 'alpha');
  const omegaRoster = context.roster.filter((r) => r.team === 'omega');

  return (
    <div
      data-testid="match-loading-screen"
      className="fixed inset-0 z-[90] flex flex-col bg-[#070a12] text-slate-100 overflow-y-auto"
    >
      {/* Full-bleed Map Backdrop with Controlled Contrast Scrim */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {!imgFailed ? (
          <img
            src={mapAsset.imageUrl}
            alt={context.mapName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover opacity-35 scale-[1.03] motion-safe:animate-[ozSlowPan_18s_ease-in-out_infinite_alternate]"
          />
        ) : (
          <div className="w-full h-full opacity-50" style={{ background: mapAsset.fallbackGradient }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#070a12]/90 via-[#070a12]/70 to-[#070a12]" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 flex flex-col justify-between gap-5">
        {/* Top Briefing Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-300">
              <span className={context.kind === 'live' ? 'text-cyan-300 font-semibold' : 'text-amber-300 font-semibold'}>
                {context.kind === 'live' ? 'Live Multiplayer Deployment' : 'AI Practice Deployment'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{modeCfg?.name || context.mode}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Room {context.roomId}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
              {context.mapName}
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              {modeCfg?.objective || mapProfile?.environmentDescription}
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-slate-300">
            <div className="text-right">
              <div className={connected ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                {connected ? 'Server Connected' : 'Reconnecting'}
              </div>
              <div className="text-slate-400 tabular-nums">
                Ping {rttMs} ms · {mapProfile?.dimensionsLabel || 'Tactical Arena'}
              </div>
            </div>
            {stalledMessage && (
              <button
                type="button"
                onClick={onAbortToLobby}
                className="px-4 py-2 min-h-[40px] rounded border border-rose-400/60 bg-rose-950/60 hover:bg-rose-900/70 text-rose-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Return to Lobby
              </button>
            )}
          </div>
        </div>

        {/* Center Grid: Roster + Adaptive Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Authoritative Roster / Teams */}
          <div className="lg:col-span-5 rounded-lg border border-slate-700/70 bg-[#0b101c]/90 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h2 className="text-sm font-semibold text-white">
                {isTeamMode ? 'Confirmed Team Formation' : 'Confirmed Match Roster'}
              </h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {context.roster.length} {context.kind === 'live' ? 'Humans' : 'Combatants'}
              </span>
            </div>

            {isTeamMode ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <div className="text-xs font-mono font-semibold text-cyan-300 pb-1 border-b border-cyan-500/30">
                    {context.teamNames.alpha} ({alphaRoster.length})
                  </div>
                  {alphaRoster.map((p) => (
                    <div
                      key={p.id}
                      className="rounded border border-slate-800 bg-slate-900/70 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {p.displayName}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {getOperatorDisplayName(p.operatorId)}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-300 shrink-0">
                        {p.isBot ? 'AI Bot' : `Lv ${p.level || 1}`}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-mono font-semibold text-amber-300 pb-1 border-b border-amber-500/30">
                    {context.teamNames.omega} ({omegaRoster.length})
                  </div>
                  {omegaRoster.map((p) => (
                    <div
                      key={p.id}
                      className="rounded border border-slate-800 bg-slate-900/70 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {p.displayName}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {getOperatorDisplayName(p.operatorId)}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-300 shrink-0">
                        {p.isBot ? 'AI Bot' : `Lv ${p.level || 1}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {context.roster.map((p) => (
                  <div
                    key={p.id}
                    className="rounded border border-slate-800 bg-slate-900/70 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {p.displayName}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {getOperatorDisplayName(p.operatorId)}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-300 shrink-0">
                      {p.isBot ? `AI · ${context.botDifficulty || 'Normal'}` : `Lv ${p.level || 1}`}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-300">
              <span className="text-amber-300 font-medium">Tactical Briefing: </span>
              {tips[tipIndex]}
            </div>
          </div>

          {/* Adaptive Controls Reminder */}
          <div className="lg:col-span-7">
            <AdaptiveControlsBriefing
              settings={settings}
              activeInputScheme={activeInputScheme}
              activeControllerFamily={activeControllerFamily ?? 'generic'}
              activeControllerShortLabel={activeControllerShortLabel ?? 'Controller'}
              mode={context.mode}
              compact
            />
          </div>
        </div>

        {/* Bottom Real Initialization Milestone Tracker */}
        <div className="rounded-lg border border-slate-700/70 bg-[#0b101c]/95 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium text-white">
              {stalledMessage ? (
                <span className="text-amber-300">{stalledMessage}</span>
              ) : (
                <span>{activeStep?.label || 'Synchronizing match session...'}</span>
              )}
            </div>
            <div className="text-xs font-mono text-cyan-300 tabular-nums">
              {doneCount} / {totalCount} Initialization Stages ({progressPct}%)
            </div>
          </div>

          {/* Real Milestone Progress Bar */}
          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-amber-400 transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${Math.max(0.05, progressPct / 100)})` }}
            />
          </div>

          {/* Individual Real Stage Readouts */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-1">
            {milestones.map((m) => (
              <div
                key={m.id}
                className={`rounded border px-2.5 py-1.5 text-[11px] font-mono truncate ${
                  m.status === 'done'
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                    : m.status === 'active'
                    ? 'border-cyan-400/60 bg-cyan-950/40 text-cyan-200'
                    : m.status === 'error'
                    ? 'border-rose-500/60 bg-rose-950/40 text-rose-200'
                    : 'border-slate-800 bg-slate-900/50 text-slate-500'
                }`}
              >
                {m.status === 'done' ? '✓ ' : m.status === 'active' ? '▸ ' : '· '}
                {m.label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
