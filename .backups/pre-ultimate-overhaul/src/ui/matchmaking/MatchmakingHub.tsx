import React, { useEffect, useMemo, useState } from 'react';
import {
  type BotDifficulty,
  GameMode,
} from '../../../shared/constants';
import {
  type BotMatchLaunchPayload,
  type BotTeamArrangement,
  getCompatibleMapsForMode,
  isMapCompatibleWithMode,
  LIVE_MATCHMAKING_MODES,
  MATCHMAKING_MAP_PROFILES,
  MATCHMAKING_MODE_CONFIGS,
  MatchmakingPhase,
  type MatchmakingRegionId,
  type MatchmakingServerInfo,
  type MatchmakingSessionSnapshot,
} from '../../../shared/matchmaking';
import type { WeaponId } from '../../../shared/weapons';
import { AudioManager } from '../../core/AudioManager';
import type { GameSettings } from '../../core/SettingsManager';
import type { ActiveInputScheme, ControllerFamily } from '../../input/InputManager';
import type { LobbyDetailPayload } from '../../networking/NetworkClient';
import { apiUrl } from '../../networking/apiConfig';
import type { PlayerProfileData } from '../../progression/ProgressionManager';
import { AdaptiveControlsBriefing } from './AdaptiveControlsBriefing';
import { getMapVisualAsset, getOperatorDisplayName } from './mapArtwork';

export type MatchmakingFlowStep =
  | 'online_hub'
  | 'mode_select'
  | 'map_config'
  | 'queue_active'
  | 'bot_config';

interface MatchmakingHubProps {
  initialStep?: MatchmakingFlowStep;
  initialMode?: GameMode;
  selectedMapId: string;
  selectedWeapon: WeaponId;
  settings: GameSettings;
  profile: PlayerProfileData;
  activeInputScheme: ActiveInputScheme;
  activeControllerFamily?: ControllerFamily;
  activeControllerShortLabel?: string;
  connected: boolean;
  rttMs: number;
  currentLobby: LobbyDetailPayload | null;
  localPlayerSocketId: string;
  mmSnapshot: MatchmakingSessionSnapshot | null;
  mmError: { code: string; message: string } | null;
  onClearMmError: () => void;
  onStartQueue: (opts: {
    mode: GameMode;
    mapPreference: string;
    regionId: MatchmakingRegionId;
    partyRoomId?: string;
  }) => void;
  onCancelQueue: (reason?: string) => void;
  onLaunchBotMatch: (payload: BotMatchLaunchPayload) => void;
  onOpenPrivateMatch: () => void;
  onOpenPartyRoom: () => void;
  onStartTraining: () => void;
  onReturnToLobby: () => void;
}

const RECENT_MODE_STORAGE_KEY = 'oz_recent_online_mode_v1';

const BOT_DIFFICULTY_PROFILES: Array<{
  id: Exclude<BotDifficulty, 'beginner'>;
  label: string;
  fireCadence: string;
  accuracy: string;
  mobility: string;
  summary: string;
}> = [
  {
    id: 'easy',
    label: 'Easy',
    fireCadence: '880ms cadence',
    accuracy: 'Wide spread (0.13)',
    mobility: '78% pace',
    summary: 'Relaxed target tracking and slower reaction fire for warm-up.',
  },
  {
    id: 'normal',
    label: 'Normal',
    fireCadence: '650ms cadence',
    accuracy: 'Balanced spread (0.085)',
    mobility: '85% pace',
    summary: 'Standard strafing, cover flanking, and steady combat pressure.',
  },
  {
    id: 'hard',
    label: 'Hard',
    fireCadence: '450ms cadence',
    accuracy: 'Tight spread (0.055)',
    mobility: '94% pace',
    summary: 'Fast target acquisition, aggressive flanking, and sharp burst control.',
  },
  {
    id: 'expert',
    label: 'Expert',
    fireCadence: '310ms cadence',
    accuracy: 'Precision spread (0.028)',
    mobility: '100% pace',
    summary: 'Competitive AI speed, immediate sightline punishment, and relentless flanks.',
  },
];

const QUEUE_MILESTONES: Array<{ id: string; label: string; phases: MatchmakingPhase[] }> = [
  {
    id: 'search',
    label: 'Searching',
    phases: [
      MatchmakingPhase.QUEUE_REQUESTED,
      MatchmakingPhase.SEARCHING,
      MatchmakingPhase.PLAYER_FOUND,
      MatchmakingPhase.MATCH_FORMING,
      MatchmakingPhase.TEAM_BALANCING,
      MatchmakingPhase.SERVER_ALLOCATING,
      MatchmakingPhase.MATCH_READY,
      MatchmakingPhase.LOADING,
      MatchmakingPhase.IN_MATCH,
    ],
  },
  {
    id: 'found',
    label: 'Operatives Found',
    phases: [
      MatchmakingPhase.PLAYER_FOUND,
      MatchmakingPhase.MATCH_FORMING,
      MatchmakingPhase.TEAM_BALANCING,
      MatchmakingPhase.SERVER_ALLOCATING,
      MatchmakingPhase.MATCH_READY,
      MatchmakingPhase.LOADING,
      MatchmakingPhase.IN_MATCH,
    ],
  },
  {
    id: 'teams',
    label: 'Teams Formed',
    phases: [
      MatchmakingPhase.TEAM_BALANCING,
      MatchmakingPhase.SERVER_ALLOCATING,
      MatchmakingPhase.MATCH_READY,
      MatchmakingPhase.LOADING,
      MatchmakingPhase.IN_MATCH,
    ],
  },
  {
    id: 'server',
    label: 'Server Ready',
    phases: [
      MatchmakingPhase.SERVER_ALLOCATING,
      MatchmakingPhase.MATCH_READY,
      MatchmakingPhase.LOADING,
      MatchmakingPhase.IN_MATCH,
    ],
  },
  {
    id: 'deploy',
    label: 'Match Ready',
    phases: [MatchmakingPhase.MATCH_READY, MatchmakingPhase.LOADING, MatchmakingPhase.IN_MATCH],
  },
];

function isPhaseActiveQueue(phase?: MatchmakingPhase): boolean {
  if (!phase) return false;
  return (
    phase === MatchmakingPhase.QUEUE_REQUESTED ||
    phase === MatchmakingPhase.SEARCHING ||
    phase === MatchmakingPhase.PLAYER_FOUND ||
    phase === MatchmakingPhase.MATCH_FORMING ||
    phase === MatchmakingPhase.TEAM_BALANCING ||
    phase === MatchmakingPhase.SERVER_ALLOCATING ||
    phase === MatchmakingPhase.MATCH_READY
  );
}

export const MatchmakingHub: React.FC<MatchmakingHubProps> = ({
  initialStep = 'online_hub',
  initialMode = GameMode.TDM,
  selectedMapId,
  selectedWeapon,
  settings,
  profile,
  activeInputScheme,
  activeControllerFamily,
  activeControllerShortLabel,
  connected,
  rttMs,
  currentLobby,
  localPlayerSocketId,
  mmSnapshot,
  mmError,
  onClearMmError,
  onStartQueue,
  onCancelQueue,
  onLaunchBotMatch,
  onOpenPrivateMatch,
  onOpenPartyRoom,
  onStartTraining,
  onReturnToLobby,
}) => {
  const safeInitialMode =
    initialMode === GameMode.TRAINING ? GameMode.TDM : initialMode;

  const [step, setStep] = useState<MatchmakingFlowStep>(
    isPhaseActiveQueue(mmSnapshot?.phase) ? 'queue_active' : initialStep
  );
  const [chosenMode, setChosenMode] = useState<GameMode>(safeInitialMode);
  const [mapPreference, setMapPreference] = useState<string>('any');
  const [showAdvancedNet, setShowAdvancedNet] = useState(false);
  const [showBriefingDrawer, setShowBriefingDrawer] = useState(false);
  const [serverInfo, setServerInfo] = useState<MatchmakingServerInfo | null>(null);
  const [elapsedQueueSec, setElapsedQueueSec] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [timeoutDismissed, setTimeoutDismissed] = useState(false);

  // Dedicated Bot Mode state (completely separate from Live Matchmaking)
  const [botMode, setBotMode] = useState<GameMode>(safeInitialMode);
  const [botMapId, setBotMapId] = useState<string>(
    isMapCompatibleWithMode(selectedMapId, safeInitialMode) ? selectedMapId : 'neon_foundry'
  );
  const [botCount, setBotCount] = useState<number>(3);
  const [botDifficulty, setBotDifficulty] =
    useState<Exclude<BotDifficulty, 'beginner'>>('normal');
  const [botTeamArrangement, setBotTeamArrangement] =
    useState<BotTeamArrangement>('balanced');
  const [botSubmitting, setBotSubmitting] = useState(false);

  // Recently played mode from localStorage (honest persistence, defaults to null if never played)
  const [recentMode, setRecentMode] = useState<GameMode | null>(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_MODE_STORAGE_KEY) as GameMode | null;
      return saved && MATCHMAKING_MODE_CONFIGS[saved]?.isLiveQueueEligible ? saved : null;
    } catch {
      return null;
    }
  });

  // Fetch real /api/server-info on open and every 5 seconds while in hub/config
  useEffect(() => {
    let active = true;
    const loadInfo = async () => {
      try {
        const res = await fetch(apiUrl('/api/server-info'));
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setServerInfo({
          regionId: data.regionId === 'public_primary' ? 'public_primary' : 'local_lan',
          regionLabel: data.regionLabel || 'LOCAL / LAN SERVER',
          networkKind: data.networkKind === 'public' ? 'public' : 'lan',
          endpointHost: data.endpointHost || window.location.host,
          lanUrls: Array.isArray(data.lanUrls) ? data.lanUrls : [],
          status:
            data.status === 'maintenance'
              ? 'maintenance'
              : data.status === 'running'
              ? 'healthy'
              : 'degraded',
          tickRate: Number(data.tickRate) || 30,
          onlineHumanCount: Number(data.onlineHumanCount) || 0,
          queueCountsByMode: data.queueCountsByMode || {},
        });
      } catch {
        // leave null on offline error
      }
    };
    void loadInfo();
    const timer = window.setInterval(() => {
      void loadInfo();
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Keep UI synchronized with authoritative backend MatchmakingPhase
  useEffect(() => {
    if (!mmSnapshot) return;
    if (isPhaseActiveQueue(mmSnapshot.phase)) {
      setStep('queue_active');
      setChosenMode(mmSnapshot.mode);
    } else if (
      mmSnapshot.phase === MatchmakingPhase.CANCELLED ||
      mmSnapshot.phase === MatchmakingPhase.FAILED
    ) {
      if (step === 'queue_active') {
        setStep('map_config');
      }
    }
  }, [mmSnapshot, step]);

  // Live queue elapsed timer derived from real server queuedSinceMs
  useEffect(() => {
    if (step !== 'queue_active' || !mmSnapshot?.queuedSinceMs) {
      setElapsedQueueSec(0);
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((Date.now() - (mmSnapshot.queuedSinceMs || Date.now())) / 1000));
      setElapsedQueueSec(diff);
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 500);
    return () => window.clearInterval(id);
  }, [step, mmSnapshot?.queuedSinceMs]);

  // Ensure selected mapPreference remains valid when mode changes
  const compatibleLiveMaps = useMemo(
    () => getCompatibleMapsForMode(chosenMode),
    [chosenMode]
  );
  useEffect(() => {
    if (mapPreference !== 'any' && !isMapCompatibleWithMode(mapPreference, chosenMode)) {
      setMapPreference('any');
    }
  }, [chosenMode, mapPreference]);

  const compatibleBotMaps = useMemo(
    () => getCompatibleMapsForMode(botMode),
    [botMode]
  );
  useEffect(() => {
    if (!isMapCompatibleWithMode(botMapId, botMode)) {
      setBotMapId(compatibleBotMaps[0]?.id || 'neon_foundry');
    }
    if (botMode !== GameMode.TDM && botTeamArrangement !== 'ffa') {
      setBotTeamArrangement('ffa');
    } else if (botMode === GameMode.TDM && botTeamArrangement === 'ffa') {
      setBotTeamArrangement('balanced');
    }
  }, [botMode, botMapId, compatibleBotMaps, botTeamArrangement]);

  const humanPartyMembers = useMemo(() => {
    if (!currentLobby) return [];
    return currentLobby.players.filter((p) => !p.isBot);
  }, [currentLobby]);

  const isInParty = humanPartyMembers.length > 1;
  const isPartyLeader =
    !isInParty ||
    !currentLobby ||
    currentLobby.hostId === 'system' ||
    currentLobby.hostId === localPlayerSocketId;

  const selectedModeCfg = MATCHMAKING_MODE_CONFIGS[chosenMode];
  const recommendedMode = isInParty ? MATCHMAKING_MODE_CONFIGS[GameMode.TDM] : MATCHMAKING_MODE_CONFIGS[GameMode.TDM];
  const onlineHumanCount = mmSnapshot?.onlineHumanCount ?? serverInfo?.onlineHumanCount ?? (connected ? 1 : 0);
  const activeRegionId: MatchmakingRegionId = serverInfo?.regionId || 'local_lan';
  const activeRegionLabel = serverInfo?.regionLabel || 'LOCAL / LAN SERVER';

  const handleConfirmStartQueue = () => {
    if (!connected) return;
    onClearMmError();
    setTimeoutDismissed(false);
    try {
      window.localStorage.setItem(RECENT_MODE_STORAGE_KEY, chosenMode);
      setRecentMode(chosenMode);
    } catch {
      // ignore storage errors
    }
    AudioManager.playQueueStart();
    setStep('queue_active');
    onStartQueue({
      mode: chosenMode,
      mapPreference,
      regionId: activeRegionId,
      partyRoomId: isInParty && currentLobby ? currentLobby.roomId : undefined,
    });
  };

  const handleBackNavigation = () => {
    AudioManager.playUiClick();
    onClearMmError();
    if (step === 'queue_active') {
      onCancelQueue('Player navigated back to configuration.');
      setStep('map_config');
      return;
    }
    if (step === 'map_config') {
      setStep('mode_select');
      return;
    }
    if (step === 'mode_select' || step === 'bot_config') {
      setStep('online_hub');
      return;
    }
    onReturnToLobby();
  };

  const handleReturnLobbySafe = () => {
    AudioManager.playUiClick();
    if (isPhaseActiveQueue(mmSnapshot?.phase)) {
      onCancelQueue('Player returned to Lobby.');
    }
    onReturnToLobby();
  };

  const handleLaunchBotPractice = () => {
    if (!connected || botSubmitting) return;
    setBotSubmitting(true);
    AudioManager.playMatchConfirmed();
    onLaunchBotMatch({
      mode: botMode,
      mapId: botMapId,
      botCount,
      botDifficulty,
      teamArrangement: botMode === GameMode.TDM ? botTeamArrangement : 'ffa',
      weaponId: selectedWeapon,
      characterSkin: profile.equipped?.character_skin || 'char_vanguard_default',
      weaponSkin: profile.equipped?.weapon_skin || 'wrap_factory_slate',
      playerName: settings.playerName,
      sessionToken: settings.sessionToken,
    });
    window.setTimeout(() => setBotSubmitting(false), 1800);
  };

  const formatTimer = (sec: number): string => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const queuePreviewMapId =
    mmSnapshot?.assignedMapId ||
    (mapPreference !== 'any' ? mapPreference : compatibleLiveMaps[0]?.id || 'neon_foundry');
  const queuePreviewMap =
    MATCHMAKING_MAP_PROFILES[queuePreviewMapId] || MATCHMAKING_MAP_PROFILES.neon_foundry;
  const queuePreviewAsset = getMapVisualAsset(queuePreviewMap.id);

  const currentPhase = mmSnapshot?.phase || MatchmakingPhase.SEARCHING;
  const isTeamsRevealed =
    currentPhase === MatchmakingPhase.TEAM_BALANCING ||
    currentPhase === MatchmakingPhase.SERVER_ALLOCATING ||
    currentPhase === MatchmakingPhase.MATCH_READY ||
    currentPhase === MatchmakingPhase.LOADING;

  const rosterList = mmSnapshot?.roster || [];
  const alphaPlayers = rosterList.filter((r) => r.team === 'alpha');
  const omegaPlayers = rosterList.filter((r) => r.team === 'omega');

  return (
    <div
      data-testid="matchmaking-hub"
      data-step={step}
      className="fixed inset-0 z-[70] flex flex-col bg-[#080b14] text-slate-100 overflow-hidden"
    >
      {/* Top Navigation & Step Breadcrumb Bar (Clean, Single-Line Controls) */}
      <header className="shrink-0 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-14 sm:h-16 border-b border-slate-800/90 bg-[#0b0f1b]/95">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            data-testid="mm-back-btn"
            onClick={handleBackNavigation}
            className="px-3.5 py-2 min-h-[40px] rounded border border-slate-700 hover:border-cyan-400/70 bg-slate-900/90 text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            ← {step === 'online_hub' ? 'Lobby' : 'Back'}
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wide text-white truncate">
              {step === 'online_hub' && 'Online Play'}
              {step === 'mode_select' && 'Select Game Mode'}
              {step === 'map_config' && `${selectedModeCfg.name} · Map Setup`}
              {step === 'queue_active' && 'Live Matchmaking'}
              {step === 'bot_config' && 'Play With Bots'}
            </h1>
          </div>
        </div>

        {/* Live Connection & Step Telemetry */}
        <div className="flex items-center gap-3 sm:gap-5 text-xs font-mono shrink-0">
          <div className="hidden md:flex items-center gap-2 text-slate-300">
            <span
              className={`w-2 h-2 rounded-full ${
                connected ? 'bg-emerald-400' : 'bg-rose-500'
              }`}
            />
            <span>{connected ? 'Connected' : 'Offline'}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="tabular-nums">{connected ? `${rttMs} ms` : '—'}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="tabular-nums text-cyan-300">{onlineHumanCount} Online</span>
          </div>

          <button
            type="button"
            data-testid="mm-controls-toggle-btn"
            onClick={() => {
              AudioManager.playUiClick();
              setShowBriefingDrawer((prev) => !prev);
            }}
            className={`px-3 py-2 min-h-[40px] rounded border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              showBriefingDrawer
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 hover:border-slate-500 bg-slate-900/80 text-slate-200'
            }`}
          >
            Controls Guide
          </button>

          {step !== 'online_hub' && (
            <button
              type="button"
              data-testid="mm-return-lobby-btn"
              onClick={handleReturnLobbySafe}
              className="hidden sm:inline-flex items-center px-3 py-2 min-h-[40px] rounded border border-slate-700 hover:border-amber-400/70 bg-slate-900/80 text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Return to Lobby
            </button>
          )}
        </div>
      </header>

      {/* Error Notice Bar (Server-Authoritative Errors) */}
      {mmError && (
        <div
          role="alert"
          data-testid="mm-error-banner"
          className="shrink-0 bg-rose-950/90 border-b border-rose-500/50 px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3 text-xs text-rose-100"
        >
          <div>
            <strong className="font-semibold">{mmError.code}:</strong> {mmError.message}
          </div>
          <button
            type="button"
            onClick={onClearMmError}
            className="px-2.5 py-1 rounded border border-rose-400/50 hover:bg-rose-900/60 text-rose-100 font-medium cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Collapsible Adaptive Controls Guide Drawer (Accessible at Any Matchmaking Stage) */}
      {showBriefingDrawer && (
        <div className="shrink-0 border-b border-slate-800 bg-[#0a0e19] px-4 sm:px-6 lg:px-8 py-4 max-h-[52vh] overflow-y-auto">
          <div className="max-w-[1380px] mx-auto">
            <AdaptiveControlsBriefing
              settings={settings}
              activeInputScheme={activeInputScheme}
              activeControllerFamily={activeControllerFamily}
              activeControllerShortLabel={activeControllerShortLabel}
              mode={step === 'bot_config' ? botMode : chosenMode}
            />
          </div>
        </div>
      )}

      {/* Main Scrollable Stage Viewport */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="w-full max-w-[1380px] mx-auto space-y-6">
          {/* ============================================================== */}
          {/* STAGE 1: ONLINE PLAY LANDING PAGE                              */}
          {/* ============================================================== */}
          {step === 'online_hub' && (
            <div data-testid="mm-stage-online-hub" className="space-y-6">
              {/* Primary Two-Track Hero: Live Multiplayer vs Play With Bots */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Track A: LIVE MULTIPLAYER (Real Humans Only) */}
                <div className="lg:col-span-7 relative rounded-xl border border-cyan-400/45 bg-[#0d1424] overflow-hidden flex flex-col justify-between">
                  <div className="absolute inset-0 pointer-events-none">
                    {!brokenImages.neon_foundry && (
                      <img
                        src={getMapVisualAsset('neon_foundry').imageUrl}
                        alt="Live Multiplayer Arena"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, neon_foundry: true }))
                        }
                        className="w-full h-full object-cover opacity-28"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#090e1a] via-[#090e1a]/88 to-[#090e1a]/50" />
                  </div>

                  <div className="relative z-10 p-6 sm:p-7 flex flex-col justify-between h-full gap-6">
                    <div className="space-y-3">
                      <div className="text-xs font-mono text-cyan-300 tracking-wide">
                        Real Operatives Only · Zero AI Bots · Server-Authoritative Teams
                      </div>
                      <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                        Live Multiplayer
                      </h2>
                      <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                        Choose your combat mode, set your compatible map preference, and match
                        exclusively with real connected operatives on the active server. Empty
                        queues never inject bots.
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-300 pt-1">
                        <span className="tabular-nums">
                          {onlineHumanCount} Human {onlineHumanCount === 1 ? 'Operative' : 'Operatives'} Online
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span>{activeRegionLabel}</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="tabular-nums">Ping {connected ? `${rttMs} ms` : 'Offline'}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        data-testid="enter-live-multiplayer-btn"
                        disabled={!connected}
                        onClick={() => {
                          AudioManager.playUiConfirm();
                          setStep('mode_select');
                        }}
                        className="px-6 py-3 min-h-[46px] rounded-md bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
                      >
                        Select Mode &amp; Matchmake →
                      </button>

                      {recentMode && (
                        <button
                          type="button"
                          data-testid="resume-recent-mode-btn"
                          disabled={!connected}
                          onClick={() => {
                            AudioManager.playUiClick();
                            setChosenMode(recentMode);
                            setStep('map_config');
                          }}
                          className="px-4 py-3 min-h-[46px] rounded-md border border-cyan-400/50 hover:border-cyan-300 bg-cyan-950/40 text-cyan-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Recent: {MATCHMAKING_MODE_CONFIGS[recentMode].name}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Track B: PLAY WITH BOTS (Visually Distinct Dedicated AI Practice) */}
                <div className="lg:col-span-5 relative rounded-xl border border-amber-400/40 bg-[#15111c] overflow-hidden flex flex-col justify-between">
                  <div className="absolute inset-0 pointer-events-none">
                    {!brokenImages.dustline_outpost && (
                      <img
                        src={getMapVisualAsset('dustline_outpost').imageUrl}
                        alt="Bot Practice Arena"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, dustline_outpost: true }))
                        }
                        className="w-full h-full object-cover opacity-22"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#110e17] via-[#110e17]/88 to-[#110e17]/55" />
                  </div>

                  <div className="relative z-10 p-6 sm:p-7 flex flex-col justify-between h-full gap-6">
                    <div className="space-y-3">
                      <div className="text-xs font-mono text-amber-300 tracking-wide">
                        Dedicated AI Practice · Isolated From Live Queue
                      </div>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                        Play With Bots
                      </h2>
                      <p className="text-sm text-slate-300 leading-relaxed">
                        Launch an instant private tactical match against configurable AI opponents.
                        Customize mode, map, bot count, difficulty tier, and team arrangement
                        without mixing AI into live player queues.
                      </p>
                      <div className="text-xs font-mono text-slate-400">
                        1–7 AI Combatants · Easy to Expert Difficulty · Instant Launch
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        data-testid="enter-bot-mode-btn"
                        disabled={!connected}
                        onClick={() => {
                          AudioManager.playUiConfirm();
                          setStep('bot_config');
                        }}
                        className="px-5 py-3 min-h-[46px] rounded-md border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 text-amber-100 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Configure Bot Match →
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          AudioManager.playUiClick();
                          onStartTraining();
                        }}
                        className="px-4 py-3 min-h-[46px] rounded-md border border-slate-700 hover:border-slate-500 bg-slate-900/70 text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Training Range
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Secondary Operations Row: Private Match, Party Matchmaking, Recommended Mode, Server Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Private Match */}
                <button
                  type="button"
                  data-testid="open-private-match-btn"
                  onClick={() => {
                    AudioManager.playUiClick();
                    onOpenPrivateMatch();
                  }}
                  className="text-left rounded-lg border border-slate-800 hover:border-cyan-400/50 bg-[#0d1220] p-4 space-y-2 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-mono text-slate-400">Custom Room Code</div>
                  <div className="font-display text-lg font-bold text-white">Private Match</div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Create a passwordless 6-digit invite room with custom rules, health, and gravity.
                  </p>
                </button>

                {/* Party Status & Matchmaking */}
                <div className="rounded-lg border border-slate-800 bg-[#0d1220] p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="text-xs font-mono text-cyan-300">
                      Squad &amp; Party ({Math.max(1, humanPartyMembers.length)} / 4)
                    </div>
                    <div className="font-display text-lg font-bold text-white">
                      {isInParty ? 'Active Party Ready' : 'Solo Operative'}
                    </div>
                    <div className="text-xs text-slate-400">
                      {isInParty
                        ? humanPartyMembers.map((m) => m.name).join(', ')
                        : `${settings.playerName} · Invite friends to queue together on the same team.`}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="open-party-room-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      onOpenPartyRoom();
                    }}
                    className="self-start px-3.5 py-2 min-h-[38px] rounded border border-slate-700 hover:border-cyan-400/60 bg-slate-900 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    {isInParty ? 'Manage Party' : 'Invite Friends / Party'}
                  </button>
                </div>

                {/* Recommended Mode */}
                <button
                  type="button"
                  onClick={() => {
                    AudioManager.playUiClick();
                    setChosenMode(recommendedMode.id);
                    setStep('map_config');
                  }}
                  className="text-left rounded-lg border border-slate-800 hover:border-amber-400/50 bg-[#0d1220] p-4 space-y-2 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-mono text-amber-300">Recommended Mode</div>
                  <div className="font-display text-lg font-bold text-white">
                    {recommendedMode.name}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {recommendedMode.playerFormat} · {recommendedMode.teamStructure}
                  </p>
                </button>

                {/* Real Server & LAN Connection Info */}
                <div className="rounded-lg border border-slate-800 bg-[#0d1220] p-4 space-y-2">
                  <div className="text-xs font-mono text-slate-400">Server Connection</div>
                  <div className="font-display text-base font-bold text-white truncate">
                    {activeRegionLabel}
                  </div>
                  <div className="text-xs font-mono text-slate-300 space-y-1">
                    <div className="truncate">
                      Host: <span className="text-cyan-300">{serverInfo?.endpointHost || window.location.host}</span>
                    </div>
                    <div className="tabular-nums text-slate-400">
                      {serverInfo?.networkKind === 'public' ? 'Public Online' : 'LAN / Local Network'} ·{' '}
                      {serverInfo?.tickRate || 30}Hz · {connected ? `${rttMs} ms` : 'Disconnected'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* STAGE 2: DEDICATED GAME MODE SELECTION PAGE                    */}
          {/* ============================================================== */}
          {step === 'mode_select' && (
            <div data-testid="mm-stage-mode-select" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 Columns: Six Live Mode Selection Cards */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white">
                      Choose Combat Mode
                    </h2>
                    <p className="text-xs text-slate-400">
                      Select your mode before reviewing compatible maps and entering the live human queue.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    6 Live Modes Available
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {LIVE_MATCHMAKING_MODES.map((m) => {
                    const selected = chosenMode === m.id;
                    const queuedCount =
                      mmSnapshot?.queueCountsByMode?.[m.id] ??
                      serverInfo?.queueCountsByMode?.[m.id] ??
                      0;
                    const partyBlocked = isInParty && humanPartyMembers.length > m.maxPartySize;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`mode-card-${m.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setChosenMode(m.id);
                        }}
                        className={`text-left rounded-lg border p-4 transition-colors cursor-pointer flex flex-col justify-between gap-3 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                          selected
                            ? 'border-cyan-400 bg-cyan-950/30 shadow-[0_0_24px_rgba(6,182,212,0.14)]'
                            : 'border-slate-800 hover:border-slate-600 bg-[#0d1220]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-cyan-300">
                              {m.shortCode}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {m.supportedMapIds.length}{' '}
                              {m.supportedMapIds.length === 1 ? 'Map' : 'Maps'}
                              {queuedCount > 0 ? ` · ${queuedCount} Queued` : ''}
                            </span>
                          </div>
                          <div className="font-display text-lg font-bold text-white">
                            {m.name}
                          </div>
                          <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                            {m.description}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                          <span className="truncate">{m.teamStructure}</span>
                          <span className="shrink-0 tabular-nums">
                            {Math.round(m.defaultDurationSec / 60)}m
                          </span>
                        </div>
                        {partyBlocked && (
                          <div className="text-[11px] text-amber-300">
                            Max party size {m.maxPartySize} (your party has {humanPartyMembers.length})
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Practice Flow Note for TRN */}
                <div className="rounded-lg border border-slate-800/90 bg-[#0b101b] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-300">
                    <strong className="text-white">Training Range (TRN)</strong> is reserved for solo
                    ballistics practice rather than live matchmaking.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      AudioManager.playUiClick();
                      onStartTraining();
                    }}
                    className="px-3.5 py-2 min-h-[38px] rounded border border-slate-700 hover:border-amber-400/60 text-xs font-semibold text-amber-200 cursor-pointer whitespace-nowrap"
                  >
                    Open Training Range
                  </button>
                </div>
              </div>

              {/* Right 5 Columns: Selected Mode Rules & Briefing Panel */}
              <aside className="lg:col-span-5 rounded-xl border border-slate-700/80 bg-[#0d1322] p-5 sm:p-6 space-y-5">
                <div className="space-y-1.5 border-b border-slate-800 pb-4">
                  <div className="text-xs font-mono text-cyan-300">
                    Selected Mode · {selectedModeCfg.shortCode}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {selectedModeCfg.name}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {selectedModeCfg.description}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded border border-slate-800 bg-slate-900/60 p-3">
                    <dt className="text-slate-400">Player Format</dt>
                    <dd className="text-white font-semibold mt-0.5">{selectedModeCfg.playerFormat}</dd>
                  </div>
                  <div className="rounded border border-slate-800 bg-slate-900/60 p-3">
                    <dt className="text-slate-400">Team Structure</dt>
                    <dd className="text-white font-semibold mt-0.5">{selectedModeCfg.teamStructure}</dd>
                  </div>
                  <div className="rounded border border-slate-800 bg-slate-900/60 p-3">
                    <dt className="text-slate-400">Score Limit</dt>
                    <dd className="text-white font-semibold mt-0.5 tabular-nums">
                      {selectedModeCfg.defaultScoreLimit} pts
                    </dd>
                  </div>
                  <div className="rounded border border-slate-800 bg-slate-900/60 p-3">
                    <dt className="text-slate-400">Match Duration</dt>
                    <dd className="text-white font-semibold mt-0.5 tabular-nums">
                      {Math.round(selectedModeCfg.defaultDurationSec / 60)} minutes
                    </dd>
                  </div>
                </dl>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <div className="text-slate-400 font-medium">Match Objective</div>
                    <p className="text-slate-200 mt-0.5 leading-relaxed">{selectedModeCfg.objective}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Recommended Playstyle</div>
                    <p className="text-slate-200 mt-0.5 leading-relaxed">
                      {selectedModeCfg.recommendedPlaystyle}
                    </p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Compatible Maps</div>
                    <p className="text-cyan-200 mt-0.5">
                      {compatibleLiveMaps.map((m) => m.name).join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    data-testid="continue-to-maps-btn"
                    disabled={isInParty && humanPartyMembers.length > selectedModeCfg.maxPartySize}
                    onClick={() => {
                      AudioManager.playUiConfirm();
                      setStep('map_config');
                    }}
                    className="w-full py-3.5 min-h-[48px] rounded-md bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer"
                  >
                    Continue to Map &amp; Queue Setup →
                  </button>
                </div>
              </aside>
            </div>
          )}

          {/* ============================================================== */}
          {/* STAGE 3: MAP SELECTION & MATCHMAKING CONFIGURATION             */}
          {/* ============================================================== */}
          {step === 'map_config' && (
            <div data-testid="mm-stage-map-config" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 8 Columns: Compatible Maps Grid */}
              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white">
                      Compatible Maps for {selectedModeCfg.name}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Map choice acts as your matchmaking preference — the server assigns the final
                      compatible map once all operatives are matched.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setMapPreference('any');
                    }}
                    data-testid="map-pref-any"
                    className={`px-3.5 py-2 min-h-[38px] rounded border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mapPreference === 'any'
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    Any Compatible Map ({compatibleLiveMaps.length})
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {compatibleLiveMaps.map((m) => {
                    const selected = mapPreference === m.id;
                    const asset = getMapVisualAsset(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        data-testid={`map-card-${m.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setMapPreference(m.id);
                        }}
                        className={`text-left rounded-lg border overflow-hidden transition-colors cursor-pointer flex flex-col focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                          selected
                            ? 'border-cyan-400 bg-[#101a2e]'
                            : 'border-slate-800 hover:border-slate-600 bg-[#0d1220]'
                        }`}
                      >
                        <div className="relative w-full aspect-[16/9] bg-slate-950 overflow-hidden">
                          {!brokenImages[m.id] ? (
                            <img
                              src={asset.imageUrl}
                              alt={m.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => ({ ...prev, [m.id]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              className="w-full h-full"
                              style={{ background: asset.fallbackGradient }}
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0d1220] via-transparent to-transparent" />
                          <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                            <span className="font-display text-lg font-bold text-white drop-shadow">
                              {m.name}
                            </span>
                            <span className="font-mono text-[11px] text-slate-200 bg-black/60 px-2 py-0.5 rounded tabular-nums">
                              {m.dimensionsLabel}
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {m.environmentDescription}
                          </p>
                          <div className="text-[11px] font-mono text-slate-400 pt-1.5 border-t border-slate-800/80">
                            {m.sizeCategory} · {m.suitablePlayersLabel} ·{' '}
                            <span className="text-cyan-300">{m.tacticalCharacteristics[0]}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 4 Columns: Matchmaking Configuration Summary & Queue Launch */}
              <aside className="lg:col-span-4 rounded-xl border border-slate-700/80 bg-[#0d1322] p-5 space-y-4">
                <div className="border-b border-slate-800 pb-3">
                  <div className="text-xs font-mono text-cyan-300">Live Queue Configuration</div>
                  <h3 className="font-display text-xl font-bold text-white mt-0.5">
                    Deployment Summary
                  </h3>
                </div>

                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Game Mode</dt>
                    <dd className="text-white font-semibold">{selectedModeCfg.name}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Map Preference</dt>
                    <dd className="text-cyan-200 font-semibold">
                      {mapPreference === 'any'
                        ? 'Any Compatible Map'
                        : MATCHMAKING_MAP_PROFILES[mapPreference]?.name || mapPreference}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Squad Size</dt>
                    <dd className="text-white font-semibold tabular-nums">
                      {Math.max(1, humanPartyMembers.length)} / {selectedModeCfg.maxPartySize}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Server Region</dt>
                    <dd className="text-white font-semibold">{activeRegionLabel}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Connection Quality</dt>
                    <dd
                      className={`font-mono font-semibold tabular-nums ${
                        !connected
                          ? 'text-rose-400'
                          : rttMs <= 60
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                      }`}
                    >
                      {connected ? `${rttMs} ms (${rttMs <= 60 ? 'Healthy' : 'Moderate'})` : 'Offline'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Live Queue Rule</dt>
                    <dd className="text-cyan-300 font-medium">Real Humans Only (No Bots)</dd>
                  </div>
                </dl>

                {/* Collapsible Advanced Server / LAN Details */}
                <div className="border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    aria-expanded={showAdvancedNet}
                    onClick={() => setShowAdvancedNet((v) => !v)}
                    className="w-full flex items-center justify-between text-xs font-medium text-slate-300 hover:text-white cursor-pointer py-1"
                  >
                    <span>Advanced Server &amp; LAN Info</span>
                    <span className="font-mono text-slate-400">{showAdvancedNet ? '−' : '+'}</span>
                  </button>
                  {showAdvancedNet && (
                    <div className="mt-2 rounded border border-slate-800 bg-slate-950/70 p-3 space-y-1.5 text-[11px] font-mono text-slate-300">
                      <div>Endpoint: {serverInfo?.endpointHost || window.location.host}</div>
                      <div>
                        Type: {serverInfo?.networkKind === 'public' ? 'Public Online' : 'Local Network (LAN)'}
                      </div>
                      <div>Input: {activeInputScheme.toUpperCase()} (Cross-Input Enabled)</div>
                      {serverInfo && serverInfo.lanUrls.length > 0 && serverInfo.networkKind === 'lan' && (
                        <div className="pt-1 border-t border-slate-800 text-cyan-300 break-all">
                          LAN Reachable: {serverInfo.lanUrls[0]}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {!isPartyLeader && (
                  <p className="text-xs text-amber-300">
                    Only the party leader can start matchmaking for your squad.
                  </p>
                )}

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    data-testid="start-live-queue-btn"
                    disabled={!connected || !isPartyLeader}
                    onClick={handleConfirmStartQueue}
                    className="w-full py-3.5 min-h-[48px] rounded-md bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer"
                  >
                    Start Live Matchmaking
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('mode_select')}
                    className="w-full py-2.5 min-h-[42px] rounded-md border border-slate-700 hover:border-slate-500 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    Change Game Mode
                  </button>
                </div>
              </aside>
            </div>
          )}

          {/* ============================================================== */}
          {/* STAGE 4: LIVE MATCHMAKING OPERATIONS TERMINAL                  */}
          {/* ============================================================== */}
          {step === 'queue_active' && (
            <div data-testid="mm-stage-queue-active" className="space-y-5">
              {/* 3-Column Operations Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* LEFT PANEL: MATCH INFORMATION */}
                <section className="lg:col-span-3 rounded-xl border border-slate-800 bg-[#0c1220] p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="text-xs font-mono text-cyan-300">Match Information</div>
                    <div>
                      <h2 className="font-display text-2xl font-bold text-white">
                        {selectedModeCfg.name}
                      </h2>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        {selectedModeCfg.description}
                      </p>
                    </div>

                    <dl className="space-y-2 pt-2 border-t border-slate-800 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Map</dt>
                        <dd className="text-white font-semibold text-right">
                          {mmSnapshot?.assignedMapName ||
                            (mapPreference === 'any'
                              ? 'Any Compatible'
                              : MATCHMAKING_MAP_PROFILES[mapPreference]?.name || mapPreference)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Party Size</dt>
                        <dd className="text-white font-semibold tabular-nums">
                          {Math.max(1, humanPartyMembers.length)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Region</dt>
                        <dd className="text-white font-semibold text-right">
                          {mmSnapshot?.regionLabel || activeRegionLabel}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Queue State</dt>
                        <dd className="text-cyan-300 font-mono font-semibold">{currentPhase}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-400">Elapsed</dt>
                        <dd className="text-white font-mono tabular-nums">
                          {formatTimer(elapsedQueueSec)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Quick Actions while Searching */}
                  {currentPhase === MatchmakingPhase.SEARCHING && (
                    <div className="space-y-2 pt-3 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          onCancelQueue('Changing game mode');
                          setStep('mode_select');
                        }}
                        className="w-full py-2 min-h-[38px] rounded border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 cursor-pointer"
                      >
                        Change Mode
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCancelQueue('Changing map preference');
                          setStep('map_config');
                        }}
                        className="w-full py-2 min-h-[38px] rounded border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 cursor-pointer"
                      >
                        Change Map Preference
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCancelQueue('Opening Party Room');
                          onOpenPartyRoom();
                        }}
                        className="w-full py-2 min-h-[38px] rounded border border-cyan-500/40 hover:border-cyan-400 text-xs font-medium text-cyan-200 cursor-pointer"
                      >
                        Invite Party
                      </button>
                    </div>
                  )}
                </section>

                {/* CENTER PANEL: ENVIRONMENT PREVIEW + RADAR SCAN / TEAM FORMATION */}
                <section className="lg:col-span-5 relative rounded-xl border border-slate-700/80 bg-[#0b101d] overflow-hidden min-h-[320px] flex flex-col justify-between">
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    {!brokenImages[queuePreviewMap.id] ? (
                      <img
                        src={queuePreviewAsset.imageUrl}
                        alt={queuePreviewMap.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [queuePreviewMap.id]: true }))
                        }
                        className="w-full h-full object-cover opacity-55 motion-safe:animate-[ozSlowPan_22s_ease-in-out_infinite_alternate]"
                      />
                    ) : (
                      <div
                        className="w-full h-full opacity-70"
                        style={{ background: queuePreviewAsset.fallbackGradient }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080c16] via-[#080c16]/45 to-[#080c16]/75" />
                  </div>

                  {/* Top Map Header */}
                  <div className="relative z-10 p-5 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-cyan-300">
                        {isTeamsRevealed ||
                        currentPhase === MatchmakingPhase.PLAYER_FOUND ||
                        currentPhase === MatchmakingPhase.MATCH_FORMING
                          ? 'Assigned Arena'
                          : mapPreference !== 'any'
                          ? 'Preferred Arena'
                          : 'Compatible Arena Preview'}
                      </div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                        {queuePreviewMap.name}
                      </h3>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {queuePreviewMap.dimensionsLabel} · {queuePreviewMap.tacticalCharacteristics[0]}
                      </p>
                    </div>
                    {mmSnapshot?.countdownSec ? (
                      <div
                        data-testid="mm-countdown-badge"
                        className="rounded-lg border border-amber-400/70 bg-amber-500/20 px-3.5 py-2 text-center"
                      >
                        <div className="text-[10px] font-mono text-amber-200">DEPLOY IN</div>
                        <div className="font-display text-2xl font-bold text-amber-300 tabular-nums leading-none">
                          {mmSnapshot.countdownSec}s
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Center Visual: Radar Scan when Searching OR Team Formation when Balanced */}
                  <div className="relative z-10 px-5 py-4 flex-1 flex flex-col items-center justify-center">
                    {!isTeamsRevealed ? (
                      <div className="flex flex-col items-center text-center space-y-3">
                        <div className="relative w-24 h-24 rounded-full border border-cyan-400/45 bg-cyan-950/25 flex items-center justify-center">
                          <div className="absolute inset-4 rounded-full border border-cyan-400/30 pointer-events-none" />
                          <div className="absolute inset-0 rounded-full border-t-2 border-cyan-300 motion-safe:animate-spin [animation-duration:2.4s] pointer-events-none" />
                          <span className="relative z-10 font-mono text-sm font-bold text-cyan-200 tabular-nums">
                            {mmSnapshot?.humansFound || rosterList.length || 1}/
                            {mmSnapshot?.minPlayersRequired || selectedModeCfg.minHumanPlayers}+
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div
                            data-testid="mm-status-headline"
                            className="font-display text-lg font-bold tracking-wide text-white"
                          >
                            {currentPhase === MatchmakingPhase.PLAYER_FOUND
                              ? 'OPERATIVES CONFIRMED'
                              : currentPhase === MatchmakingPhase.MATCH_FORMING
                              ? 'FORMING LIVE MATCH'
                              : 'SEARCHING FOR OPERATIVES'}
                          </div>
                          <p className="text-xs text-slate-300 max-w-sm">
                            {mmSnapshot?.statusMessage &&
                            mmSnapshot.statusMessage.toUpperCase() !== 'SEARCHING FOR OPERATIVES'
                              ? mmSnapshot.statusMessage
                              : 'Scanning live server queues for real connected operatives. AI bots are never added to live matchmaking.'}
                          </p>
                        </div>

                        {/* Queue Timeout Honest Choice (Never auto-switches to bots!) */}
                        {mmSnapshot?.queueTimeoutReached && !timeoutDismissed && (
                          <div
                            data-testid="mm-timeout-prompt"
                            className="mt-2 rounded-lg border border-amber-400/50 bg-[#121622]/95 p-3 text-left max-w-sm space-y-2"
                          >
                            <div className="text-xs font-semibold text-amber-200">
                              No other human operatives matched yet
                            </div>
                            <p className="text-[11px] text-slate-300">
                              Live matchmaking will never add bots. Keep waiting for real players or
                              choose another mode.
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setTimeoutDismissed(true)}
                                className="px-3 py-1.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 text-xs font-semibold cursor-pointer"
                              >
                                Keep Searching
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onCancelQueue('Timeout — player switched mode');
                                  setStep('mode_select');
                                }}
                                className="px-3 py-1.5 rounded border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                              >
                                Mode Selection
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div data-testid="mm-team-formation" className="w-full space-y-3">
                        <div className="text-center">
                          <div className="font-display text-xl font-bold text-amber-300">
                            {currentPhase === MatchmakingPhase.MATCH_READY
                              ? 'MATCH CONFIRMED · PREPARING DEPLOYMENT'
                              : 'AUTHORITATIVE TEAM FORMATION'}
                          </div>
                          <p className="text-xs text-slate-300 mt-0.5">
                            {mmSnapshot?.statusMessage}
                          </p>
                        </div>

                        {selectedModeCfg.isTeamBased ? (
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-lg border border-cyan-400/45 bg-[#091524]/90 p-3 space-y-1.5">
                              <div className="text-xs font-mono font-bold text-cyan-300">
                                {mmSnapshot?.teamNames.alpha || 'TEAM ALPHA'} ({alphaPlayers.length})
                              </div>
                              {alphaPlayers.map((p) => (
                                <div key={p.socketId} className="text-xs text-white truncate">
                                  {p.displayName}
                                </div>
                              ))}
                            </div>
                            <div className="rounded-lg border border-amber-400/45 bg-[#1a130b]/90 p-3 space-y-1.5">
                              <div className="text-xs font-mono font-bold text-amber-300">
                                {mmSnapshot?.teamNames.omega || 'TEAM OMEGA'} ({omegaPlayers.length})
                              </div>
                              {omegaPlayers.map((p) => (
                                <div key={p.socketId} className="text-xs text-white truncate">
                                  {p.displayName}
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-lg border border-cyan-400/35 bg-[#091221]/90 p-3 text-center text-xs text-slate-200">
                            {rosterList.length} Confirmed Solo Operatives · Free-For-All Rules Active
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bottom Tactical Characteristics */}
                  <div className="relative z-10 px-5 py-3 border-t border-slate-800/70 bg-black/45 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-300">
                    {queuePreviewMap.tacticalCharacteristics.map((trait) => (
                      <span key={trait}>{trait}</span>
                    ))}
                  </div>
                </section>

                {/* RIGHT PANEL: AUTHORITATIVE OPERATIVE ROSTER (REAL HUMANS ONLY) */}
                <section
                  data-testid="mm-operative-roster"
                  className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0c1220] p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                      <div>
                        <h3 className="text-sm font-semibold text-white">Operative Roster</h3>
                        <p className="text-[11px] text-slate-400">
                          Verified human operatives only · 0 AI bots
                        </p>
                      </div>
                      <span className="font-mono text-xs text-cyan-300 tabular-nums">
                        {rosterList.length} / {mmSnapshot?.maxPlayers || selectedModeCfg.maxPlayers}
                      </span>
                    </div>

                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                      {rosterList.map((player) => {
                        const initials = player.displayName.slice(0, 2).toUpperCase();
                        const teamLabel =
                          player.team === 'alpha'
                            ? 'Alpha'
                            : player.team === 'omega'
                            ? 'Omega'
                            : 'Solo';
                        return (
                          <div
                            key={player.socketId}
                            data-testid={`roster-player-${player.socketId}`}
                            className="rounded-lg border border-slate-800 bg-slate-900/75 px-3 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-md border border-cyan-400/40 bg-cyan-950/60 flex items-center justify-center font-mono text-xs font-bold text-cyan-200 shrink-0">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">
                                  {player.displayName}
                                  {player.partyId ? ' · Party' : ''}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {getOperatorDisplayName(player.operatorId)} · Lv {player.level}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div
                                className={`text-[11px] font-mono font-semibold ${
                                  player.team === 'alpha'
                                    ? 'text-cyan-300'
                                    : player.team === 'omega'
                                    ? 'text-amber-300'
                                    : 'text-slate-300'
                                }`}
                              >
                                {teamLabel}
                              </div>
                              <div className="text-[10px] font-mono text-emerald-300">
                                {player.connectionStatus === 'connected' ? 'Ready' : 'Syncing'}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {/* Honest Open Human Slots (Never populated with fake names!) */}
                      {rosterList.length < (mmSnapshot?.minPlayersRequired || 2) && (
                        <div className="rounded-lg border border-dashed border-slate-700/80 bg-slate-950/40 px-3 py-3 text-xs text-slate-400 text-center">
                          Awaiting{' '}
                          {(mmSnapshot?.minPlayersRequired || 2) - rosterList.length} more real{' '}
                          {(mmSnapshot?.minPlayersRequired || 2) - rosterList.length === 1
                            ? 'operative'
                            : 'operatives'}{' '}
                          to begin match formation
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
                    Need instant solo practice? Cancel search and choose{' '}
                    <strong className="text-amber-300">Play With Bots</strong> from Online Play.
                  </div>
                </section>
              </div>

              {/* BOTTOM PANEL: MILESTONE PROGRESS + CANCEL SEARCH */}
              <section className="rounded-xl border border-slate-700/80 bg-[#0c1220] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono">
                    <span className="text-cyan-300 font-semibold">
                      {mmSnapshot?.humansFound || rosterList.length} Human{' '}
                      {(mmSnapshot?.humansFound || rosterList.length) === 1 ? 'Operative' : 'Operatives'} Found
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      Minimum Required: {mmSnapshot?.minPlayersRequired || selectedModeCfg.minHumanPlayers}
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      Ping: {connected ? `${rttMs} ms` : 'Offline'}
                    </span>
                  </div>

                  {/* Milestone-driven progress stepper (no fake %) */}
                  <div className="grid grid-cols-5 gap-2">
                    {QUEUE_MILESTONES.map((ms) => {
                      const reached = ms.phases.includes(currentPhase);
                      return (
                        <div
                          key={ms.id}
                          className={`rounded border px-2 py-1.5 text-[11px] font-mono text-center truncate ${
                            reached
                              ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                              : 'border-slate-800 bg-slate-900/60 text-slate-500'
                          }`}
                        >
                          {ms.label}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    data-testid="cancel-matchmaking-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      onCancelQueue('Cancelled by operative.');
                      setStep('map_config');
                    }}
                    className="px-5 py-3 min-h-[44px] rounded-md border border-rose-500/70 bg-rose-950/60 hover:bg-rose-900/70 text-rose-100 text-xs font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel Search
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* DEDICATED PLAY WITH BOTS FLOW (ISOLATED AI PRACTICE)           */}
          {/* ============================================================== */}
          {step === 'bot_config' && (
            <div data-testid="mm-stage-bot-config" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-5">
                {/* Distinct Header Banner */}
                <div className="rounded-lg border border-amber-400/45 bg-amber-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono font-semibold text-amber-300">
                      AI Practice Mode · Isolated From Live Human Matchmaking
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Opponents are server-driven AI bots clearly labeled as AI combatants. They
                      never enter live player queues.
                    </p>
                  </div>
                </div>

                {/* 1. Bot Match Mode */}
                <div className="space-y-2.5">
                  <h2 className="text-sm font-semibold text-white">1. Select Practice Mode</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {LIVE_MATCHMAKING_MODES.map((m) => {
                      const active = botMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`bot-mode-${m.id}`}
                          onClick={() => {
                            AudioManager.playUiClick();
                            setBotMode(m.id);
                          }}
                          className={`text-left rounded-lg border px-3.5 py-3 transition-colors cursor-pointer ${
                            active
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : 'border-slate-800 hover:border-slate-600 bg-[#0d1220] text-slate-300'
                          }`}
                        >
                          <div className="font-mono text-[11px] text-amber-300 font-bold">
                            {m.shortCode}
                          </div>
                          <div className="font-display text-sm font-bold truncate">{m.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Bot Match Map */}
                <div className="space-y-2.5">
                  <h2 className="text-sm font-semibold text-white">
                    2. Select Arena Map (Guaranteed)
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {compatibleBotMaps.map((m) => {
                      const active = botMapId === m.id;
                      const asset = getMapVisualAsset(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`bot-map-${m.id}`}
                          onClick={() => {
                            AudioManager.playUiClick();
                            setBotMapId(m.id);
                          }}
                          className={`text-left rounded-lg border overflow-hidden transition-colors cursor-pointer flex items-center gap-3 p-2.5 ${
                            active
                              ? 'border-amber-400 bg-amber-500/10'
                              : 'border-slate-800 hover:border-slate-600 bg-[#0d1220]'
                          }`}
                        >
                          <div className="w-24 aspect-[16/10] rounded overflow-hidden shrink-0 bg-slate-950">
                            {!brokenImages[m.id] ? (
                              <img
                                src={asset.imageUrl}
                                alt={m.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenImages((prev) => ({ ...prev, [m.id]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full" style={{ background: asset.fallbackGradient }} />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-sm font-bold text-white truncate">
                              {m.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {m.dimensionsLabel} · {m.sizeCategory}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Bot Count, Difficulty & Team Arrangement */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-slate-800 bg-[#0d1220] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label htmlFor="bot-count-slider" className="text-xs font-semibold text-white">
                        AI Opponents Count
                      </label>
                      <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                        {botCount} {botCount === 1 ? 'Bot' : 'Bots'}
                      </span>
                    </div>
                    <input
                      id="bot-count-slider"
                      data-testid="bot-count-slider"
                      type="range"
                      min={1}
                      max={7}
                      value={botCount}
                      onChange={(e) => setBotCount(Number(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] font-mono text-slate-500">
                      <span>1 Bot</span>
                      <span>4 Bots</span>
                      <span>7 Bots</span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0d1220] p-4 space-y-2.5">
                    <div className="text-xs font-semibold text-white">Team Arrangement</div>
                    {botMode === GameMode.TDM ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setBotTeamArrangement('balanced')}
                          className={`py-2 px-2.5 min-h-[40px] rounded border text-xs font-semibold cursor-pointer ${
                            botTeamArrangement === 'balanced'
                              ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          Balanced Teams
                        </button>
                        <button
                          type="button"
                          onClick={() => setBotTeamArrangement('solo_vs_bots')}
                          className={`py-2 px-2.5 min-h-[40px] rounded border text-xs font-semibold cursor-pointer ${
                            botTeamArrangement === 'solo_vs_bots'
                              ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          1 vs All Bots
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        {MATCHMAKING_MODE_CONFIGS[botMode].name} uses individual Free-For-All combat
                        against all {botCount} AI bots.
                      </p>
                    )}
                  </div>
                </div>

                {/* 4. AI Difficulty (Real Server Cadence / Spread / Mobility) */}
                <div className="space-y-2.5">
                  <h2 className="text-sm font-semibold text-white">3. AI Combat Difficulty</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {BOT_DIFFICULTY_PROFILES.map((d) => {
                      const active = botDifficulty === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          data-testid={`bot-diff-${d.id}`}
                          onClick={() => {
                            AudioManager.playUiClick();
                            setBotDifficulty(d.id);
                          }}
                          className={`text-left rounded-lg border p-3 transition-colors cursor-pointer space-y-1.5 ${
                            active
                              ? 'border-amber-400 bg-amber-500/15'
                              : 'border-slate-800 hover:border-slate-600 bg-[#0d1220]'
                          }`}
                        >
                          <div className="font-display text-sm font-bold text-white">{d.label}</div>
                          <div className="text-[11px] font-mono text-amber-200/90">
                            {d.fireCadence} · {d.mobility}
                          </div>
                          <p className="text-[11px] text-slate-400 leading-snug">{d.summary}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right 4 Columns: Bot Practice Launch Card */}
              <aside className="lg:col-span-4 rounded-xl border border-amber-400/40 bg-[#12101a] p-5 space-y-4">
                <div className="border-b border-slate-800 pb-3">
                  <div className="text-xs font-mono text-amber-300">Bot Match Summary</div>
                  <h3 className="font-display text-xl font-bold text-white mt-0.5">
                    AI Practice Deployment
                  </h3>
                </div>

                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Mode</dt>
                    <dd className="text-white font-semibold">
                      {MATCHMAKING_MODE_CONFIGS[botMode].name}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Arena Map</dt>
                    <dd className="text-amber-200 font-semibold">
                      {MATCHMAKING_MAP_PROFILES[botMapId]?.name || botMapId}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">AI Combatants</dt>
                    <dd className="text-white font-semibold tabular-nums">{botCount} AI Bots</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">AI Difficulty</dt>
                    <dd className="text-amber-300 font-semibold capitalize">{botDifficulty}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Arrangement</dt>
                    <dd className="text-white font-semibold">
                      {botMode !== GameMode.TDM
                        ? 'Free For All'
                        : botTeamArrangement === 'solo_vs_bots'
                        ? '1 vs All Bots'
                        : 'Balanced Teams'}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  data-testid="launch-bot-match-btn"
                  disabled={!connected || botSubmitting}
                  onClick={handleLaunchBotPractice}
                  className="w-full py-3.5 min-h-[48px] rounded-md bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer"
                >
                  {botSubmitting ? 'Preparing Bot Arena...' : 'Start Bot Match →'}
                </button>
              </aside>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
