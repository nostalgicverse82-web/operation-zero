import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Crosshair,
  Info,
  Lock,
  Radio,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  type BotDifficulty,
  GameMode,
  GAME_MODE_CATALOG,
} from '../../../shared/constants';
import {
  DEFAULT_PUBLIC_FALLBACK_MAP_ID,
  isDeveloperOnlyMap,
  MAP_ACCESS_POLICY,
} from '../../../shared/mapAccessPolicy';
import {
  type BotMatchLaunchPayload,
  type BotTeamArrangement,
  getCompatibleMapsForMode,
  isMapCompatibleWithMode,
  LIVE_MATCHMAKING_MODES,
  MATCHMAKING_MAP_LIST,
  MATCHMAKING_MAP_PROFILES,
  MATCHMAKING_MODE_CONFIGS,
  MatchmakingPhase,
  type MatchmakingRegionId,
  type MatchmakingServerInfo,
  type MatchmakingSessionSnapshot,
} from '../../../shared/matchmaking';
import type { LobbyDetailPayload } from '../../networking/NetworkClient';
import { apiUrl } from '../../networking/apiConfig';
import { WEAPONS, type WeaponId } from '../../../shared/weapons';
import { AudioManager } from '../../core/AudioManager';
import type { GameSettings } from '../../core/SettingsManager';
import type { ActiveInputScheme, ControllerFamily } from '../../input/InputManager';
import { type PlayerProfileData } from '../../progression/ProgressionManager';
import { NeoCyberiaLockedModal } from '../NeoCyberiaLockedModal';
import { AdaptiveControlsBriefing } from './AdaptiveControlsBriefing';
import { FullScreenWaitingExperience } from './FullScreenWaitingExperience';

export type MatchmakingHubStep =
  | 'online_hub'
  | 'mode_select'
  | 'map_config'
  | 'queue_active'
  | 'bot_match'
  | 'controls_guide';

export type MatchmakingFlowStep = MatchmakingHubStep;

export interface ActivePartySummaryForMatchmaking {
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
}

export interface MatchmakingHubProps {
  initialStep?: MatchmakingHubStep;
  initialMode?: GameMode;
  selectedMapId: string;
  selectedWeapon: WeaponId;
  settings: GameSettings;
  profile: PlayerProfileData;
  activeInputScheme: ActiveInputScheme;
  activeControllerFamily: ControllerFamily;
  activeControllerShortLabel: string;
  connected: boolean;
  rttMs: number;
  currentLobby: LobbyDetailPayload | null;
  localPlayerSocketId: string;
  mmSnapshot: MatchmakingSessionSnapshot | null;
  mmError: { code: string; message: string; recoverable?: boolean; severity?: string } | null;
  activeParty?: ActivePartySummaryForMatchmaking | null;
  /** Strictly server-verified developer map access flag (false for guests & standard users). */
  isDeveloperMapAccess?: boolean;
  onClearMmError: () => void;
  onRespondProposal?: (proposalId: string, accept: boolean) => void;
  onStartQueue: (opts: {
    mode: GameMode;
    mapPreference: string;
    regionId: MatchmakingRegionId;
    partyRoomId?: string;
    partyId?: string;
  }) => void;
  onCancelQueue: (reason?: string) => void;
  onLaunchBotMatch: (payload: BotMatchLaunchPayload) => void;
  onOpenPrivateMatch: () => void;
  onOpenPartyRoom: () => void;
  onStartTraining: () => void;
  onReturnToLobby: () => void;
}

function getMapVisualAccent(mapId: string): {
  gradient: string;
  border: string;
  badge: string;
  shortName: string;
  envTag: string;
} {
  switch (mapId) {
    case 'neon_foundry':
      return {
        gradient: 'from-[#1a1529] via-[#12263a] to-[#2c190a]',
        border: 'border-amber-500/40',
        badge: 'text-amber-300',
        shortName: 'NEON FOUNDRY',
        envTag: 'Industrial · 120m',
      };
    case 'dustline_outpost':
      return {
        gradient: 'from-[#291c11] via-[#3d2916] to-[#1c1917]',
        border: 'border-orange-400/40',
        badge: 'text-orange-300',
        shortName: 'DUSTLINE',
        envTag: 'Desert · 120m',
      };
    case 'skyport_terminal':
      return {
        gradient: 'from-[#0c2339] via-[#0f344d] to-[#0b1727]',
        border: 'border-sky-400/45',
        badge: 'text-sky-300',
        shortName: 'SKYPORT',
        envTag: 'Orbital · 120m',
      };
    case 'cyberia_1999':
      return {
        gradient: 'from-[#140d2a] via-[#102442] to-[#2b102d]',
        border: 'border-amber-400/40',
        badge: 'text-amber-300',
        shortName: 'NEO-CYBERIA',
        envTag: 'Megacity · 1200m',
      };
    default:
      return {
        gradient: 'from-slate-900 via-slate-800 to-slate-950',
        border: 'border-slate-600/50',
        badge: 'text-slate-300',
        shortName: mapId.toUpperCase(),
        envTag: 'Arena',
      };
  }
}

function getCompactModeLabel(mode: GameMode): { title: string; players: string } {
  switch (mode) {
    case GameMode.TDM:
      return { title: 'TEAM DM', players: '4v4' };
    case GameMode.FFA:
      return { title: 'FREE FOR ALL', players: '2–8' };
    case GameMode.GUN_GAME:
      return { title: 'GUN GAME', players: '2–8' };
    case GameMode.HARDPOINT:
      return { title: 'HARDPOINT', players: '2–8' };
    case GameMode.SNIPER_ARENA:
      return { title: 'SNIPER', players: '2–8' };
    case GameMode.SHOTGUN_ARENA:
      return { title: 'SHOTGUN', players: '2–8' };
    default:
      return { title: GAME_MODE_CATALOG[mode]?.shortCode || String(mode), players: '2–8' };
  }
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
  mmSnapshot,
  mmError,
  activeParty,
  isDeveloperMapAccess = false,
  onClearMmError,
  onRespondProposal,
  onStartQueue,
  onCancelQueue,
  onLaunchBotMatch,
  onOpenPrivateMatch,
  onOpenPartyRoom,
  onStartTraining,
  onReturnToLobby,
}) => {
  const [activeTab, setActiveTab] = useState<'live' | 'bot_match' | 'controls'>(
    initialStep === 'bot_match'
      ? 'bot_match'
      : initialStep === 'controls_guide'
      ? 'controls'
      : 'live'
  );
  const [selectedMode, setSelectedMode] = useState<GameMode>(
    LIVE_MATCHMAKING_MODES.some((cfg) => cfg.id === initialMode) ? initialMode : GameMode.TDM
  );

  const initialSafeMapPref =
    selectedMapId &&
    isMapCompatibleWithMode(selectedMapId, initialMode) &&
    (isDeveloperMapAccess || !isDeveloperOnlyMap(selectedMapId))
      ? selectedMapId
      : 'any';

  const [mapPreference, setMapPreference] = useState<string>(initialSafeMapPref);
  const [serverInfo, setServerInfo] = useState<MatchmakingServerInfo | null>(null);
  const [showCyberiaLockedModal, setShowCyberiaLockedModal] = useState(false);
  const [showModeInfoSheet, setShowModeInfoSheet] = useState(false);

  // Dedicated Bot Practice state (strictly isolated from live matchmaking)
  const [botMode, setBotMode] = useState<GameMode>(GameMode.TDM);
  const [botMapId, setBotMapId] = useState<string>(
    selectedMapId && (isDeveloperMapAccess || !isDeveloperOnlyMap(selectedMapId))
      ? selectedMapId
      : DEFAULT_PUBLIC_FALLBACK_MAP_ID
  );
  const [botCount, setBotCount] = useState<number>(5);
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('normal');
  const [botTeamArrangement, setBotTeamArrangement] = useState<BotTeamArrangement>('balanced');

  const isQueueActive = Boolean(
    mmSnapshot &&
      mmSnapshot.phase !== MatchmakingPhase.IDLE &&
      mmSnapshot.phase !== MatchmakingPhase.CANCELLED &&
      mmSnapshot.phase !== MatchmakingPhase.FAILED
  );

  // Compatible maps for selected mode (all 4 shown in card grid; locked state handled per access policy)
  const playableCompatibleMaps = useMemo(
    () => getCompatibleMapsForMode(selectedMode, { includeDeveloperOnly: isDeveloperMapAccess }),
    [selectedMode, isDeveloperMapAccess]
  );

  useEffect(() => {
    if (
      mapPreference !== 'any' &&
      (!isMapCompatibleWithMode(mapPreference, selectedMode) ||
        (!isDeveloperMapAccess && isDeveloperOnlyMap(mapPreference)))
    ) {
      setMapPreference('any');
    }
  }, [selectedMode, mapPreference, isDeveloperMapAccess]);

  const playableBotMaps = useMemo(
    () => getCompatibleMapsForMode(botMode, { includeDeveloperOnly: isDeveloperMapAccess }),
    [botMode, isDeveloperMapAccess]
  );

  useEffect(() => {
    if (
      !isMapCompatibleWithMode(botMapId, botMode) ||
      (!isDeveloperMapAccess && isDeveloperOnlyMap(botMapId))
    ) {
      setBotMapId(playableBotMaps[0]?.id || DEFAULT_PUBLIC_FALLBACK_MAP_ID);
    }
  }, [botMode, botMapId, playableBotMaps, isDeveloperMapAccess]);

  // Fetch authoritative server/queue info
  useEffect(() => {
    let active = true;
    const loadInfo = () => {
      fetch(apiUrl('/api/matchmaking/info'))
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (active && data?.ok && data.info) {
            setServerInfo(data.info as MatchmakingServerInfo);
          }
        })
        .catch(() => {});
    };
    loadInfo();
    const timer = window.setInterval(loadInfo, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const selectedModeCfg =
    MATCHMAKING_MODE_CONFIGS[selectedMode] || MATCHMAKING_MODE_CONFIGS[GameMode.TDM];
  const equippedWeaponMeta = WEAPONS[selectedWeapon] || WEAPONS.assault_rifle;

  // Party compatibility validation
  const partySize = activeParty ? activeParty.members.length : 1;
  const isPartyLeader = !activeParty || activeParty.leaderPlayerId === (settings.playerId || '');
  const partyAllReady = !activeParty || activeParty.members.every((m) => m.ready);
  const partyTooLargeForMode = partySize > selectedModeCfg.maxPartySize;
  const canStartLiveQueue = connected && isPartyLeader && partyAllReady && !partyTooLargeForMode;

  const onlineCount = mmSnapshot?.onlineHumanCount ?? serverInfo?.onlineHumanCount ?? 1;
  const regionLabel = serverInfo?.regionLabel || 'CENTRAL SERVER';

  const handleSelectLiveMap = (mapId: string) => {
    if (isDeveloperOnlyMap(mapId) && !isDeveloperMapAccess) {
      AudioManager.playUiClick();
      setShowCyberiaLockedModal(true);
      return;
    }
    if (!isMapCompatibleWithMode(mapId, selectedMode)) {
      AudioManager.playUiClick();
      return;
    }
    AudioManager.playUiClick();
    setMapPreference(mapId);
  };

  const handleSelectBotMap = (mapId: string) => {
    if (isDeveloperOnlyMap(mapId) && !isDeveloperMapAccess) {
      AudioManager.playUiClick();
      setShowCyberiaLockedModal(true);
      return;
    }
    if (!isMapCompatibleWithMode(mapId, botMode)) {
      AudioManager.playUiClick();
      return;
    }
    AudioManager.playUiClick();
    setBotMapId(mapId);
  };

  const handleStartLiveQueue = () => {
    if (!canStartLiveQueue) return;
    if (mapPreference !== 'any' && isDeveloperOnlyMap(mapPreference) && !isDeveloperMapAccess) {
      setShowCyberiaLockedModal(true);
      return;
    }
    AudioManager.playUiConfirm();
    onClearMmError();
    onStartQueue({
      mode: selectedMode,
      mapPreference,
      regionId: serverInfo?.regionId || 'local_lan',
      partyRoomId: currentLobby?.roomId,
      partyId: activeParty?.partyId,
    });
  };

  const handleLaunchBotPractice = () => {
    if (isDeveloperOnlyMap(botMapId) && !isDeveloperMapAccess) {
      setShowCyberiaLockedModal(true);
      return;
    }
    AudioManager.playUiConfirm();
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
  };

  const isMobileZeroScrollLiveView = !isQueueActive && activeTab === 'live';

  const startButtonLabel = !connected
    ? 'CONNECTING TO SERVER...'
    : !isPartyLeader
    ? 'WAITING FOR PARTY LEADER'
    : !partyAllReady
    ? 'ALL PARTY MEMBERS MUST READY'
    : partyTooLargeForMode
    ? 'PARTY TOO LARGE FOR MODE'
    : 'START LIVE MATCHMAKING';

  // Full-screen cinematic waiting experience replaces narrow queue card + right-hand panels completely
  if (isQueueActive && mmSnapshot) {
    return (
      <FullScreenWaitingExperience
        mmSnapshot={mmSnapshot}
        mmError={mmError}
        profile={profile}
        settings={settings}
        activeInputScheme={activeInputScheme}
        activeControllerFamily={activeControllerFamily}
        activeControllerShortLabel={activeControllerShortLabel}
        connected={connected}
        rttMs={rttMs}
        isDeveloperMapAccess={isDeveloperMapAccess}
        onClearMmError={onClearMmError}
        onCancelQueue={onCancelQueue}
        onRespondProposal={onRespondProposal}
      />
    );
  }

  return (
    <div
      data-testid="matchmaking-hub"
      className="fixed inset-0 h-[100dvh] w-full z-[70] bg-[#060913]/98 text-slate-100 flex flex-col overflow-hidden"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      {/* ====================================================================
          COMPACT TOP HEADER (Mobile Single-Row + Desktop Full Header)
         ==================================================================== */}
      <header className="shrink-0 border-b border-slate-800/90 bg-[#090e1c] px-2 min-[360px]:px-2.5 sm:px-5 py-1.5 sm:py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 min-[360px]:gap-2">
          <div className="flex items-center gap-1.5 min-[360px]:gap-2 min-w-0">
            <button
              type="button"
              data-testid="mm-back-to-lobby-btn"
              onClick={() => {
                AudioManager.playUiClick();
                if (isQueueActive) onCancelQueue('returned_to_lobby');
                onReturnToLobby();
              }}
              className="min-h-[34px] min-[360px]:min-h-[36px] sm:min-h-[40px] px-1.5 min-[360px]:px-2.5 sm:px-3 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 text-[10px] min-[360px]:text-[11px] font-mono font-bold uppercase tracking-wider text-slate-100 flex items-center gap-0.5 min-[360px]:gap-1 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
              <span>LOBBY</span>
            </button>

            <div className="min-w-0">
              <div className="font-display font-black text-[11px] min-[360px]:text-xs sm:text-lg tracking-wider text-white uppercase truncate leading-tight">
                <span className="lg:hidden">{selectedModeCfg.name}</span>
                <span className="hidden lg:inline">OPERATION ZERO · LIVE MATCHMAKING</span>
              </div>
              <div className="font-mono text-[9px] min-[360px]:text-[9.5px] sm:text-[10.5px] text-slate-400 flex items-center gap-1 min-[360px]:gap-1.5 whitespace-nowrap">
                <span className={connected ? 'text-emerald-400 font-bold shrink-0' : 'text-rose-400 font-bold shrink-0'}>
                  {connected ? 'ONLINE' : 'SYNCING'}
                </span>
                <span className="shrink-0">·</span>
                <span className="tabular-nums text-slate-200 shrink-0">{rttMs}ms</span>
                <span className="hidden sm:inline truncate">· {regionLabel}</span>
                <span className="hidden md:inline shrink-0">· {onlineCount} OPERATIVES</span>
              </div>
            </div>
          </div>

          {/* Compact Mode/Bot/Controls Tabs */}
          {!isQueueActive && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="mm-tab-live"
                onClick={() => {
                  AudioManager.playUiClick();
                  setActiveTab('live');
                }}
                className={`min-h-[34px] min-[360px]:min-h-[36px] sm:min-h-[38px] px-1.5 min-[360px]:px-2 sm:px-3 rounded-lg border font-mono text-[9.5px] min-[360px]:text-[10px] sm:text-[11px] font-bold uppercase tracking-wide cursor-pointer whitespace-nowrap ${
                  activeTab === 'live'
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                    : 'bg-slate-900/90 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                LIVE
              </button>
              <button
                type="button"
                data-testid="mm-tab-bots"
                onClick={() => {
                  AudioManager.playUiClick();
                  setActiveTab('bot_match');
                }}
                className={`min-h-[34px] min-[360px]:min-h-[36px] sm:min-h-[38px] px-1.5 min-[360px]:px-2 sm:px-3 rounded-lg border font-mono text-[9.5px] min-[360px]:text-[10px] sm:text-[11px] font-bold uppercase tracking-wide cursor-pointer whitespace-nowrap ${
                  activeTab === 'bot_match'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                    : 'bg-slate-900/90 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                BOTS
              </button>
              <button
                type="button"
                data-testid="mm-tab-controls"
                onClick={() => {
                  AudioManager.playUiClick();
                  setActiveTab('controls');
                }}
                className={`min-h-[34px] min-[360px]:min-h-[36px] sm:min-h-[38px] px-1.5 min-[360px]:px-2 sm:px-3 rounded-lg border font-mono text-[9.5px] min-[360px]:text-[10px] sm:text-[11px] font-bold uppercase tracking-wide cursor-pointer whitespace-nowrap ${
                  activeTab === 'controls'
                    ? 'bg-purple-500/20 border-purple-400 text-purple-100'
                    : 'bg-slate-900/90 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                CTRL
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Error / Warning Alert Banner */}
      {mmError && (
        <div
          role="alert"
          className={`shrink-0 mx-2.5 sm:mx-5 mt-1.5 px-3 py-1.5 rounded-lg border flex items-center justify-between gap-2 ${
            mmError.severity === 'warning'
              ? 'border-amber-500/60 bg-amber-950/75 text-amber-100'
              : mmError.severity === 'info'
              ? 'border-cyan-500/50 bg-cyan-950/70 text-cyan-100'
              : 'border-rose-500/60 bg-rose-950/75 text-rose-100'
          }`}
        >
          <div className="font-mono text-[11px] truncate">
            <strong className="uppercase">{mmError.code}:</strong> {mmError.message}
          </div>
          <button
            type="button"
            onClick={onClearMmError}
            className="min-h-[28px] px-2 rounded border border-current/40 text-[10px] font-mono hover:bg-white/10 cursor-pointer shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* ====================================================================
          MAIN VIEWPORT AREA
          - Mobile Live Matchmaking: strict flex-1 overflow-hidden (ZERO PAGE SCROLL)
          - Desktop / Active Queue / Bot Match / Controls: clean adaptive flow
         ==================================================================== */}
      <div
        data-testid="mm-scroll-container"
        className={
          isMobileZeroScrollLiveView
            ? 'flex-1 min-h-0 overflow-hidden lg:overflow-y-auto px-2.5 py-2 sm:px-4 sm:py-3 lg:p-5 flex flex-col'
            : 'flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5'
        }
      >
        {activeTab === 'controls' ? (
          /* ============================================================
              FULLSCREEN VISUAL HARDWARE CONTROLS GUIDE TAB
             ============================================================ */
          <div className="max-w-5xl mx-auto">
            <AdaptiveControlsBriefing
              settings={settings}
              activeInputScheme={activeInputScheme}
              activeControllerFamily={activeControllerFamily}
              activeControllerShortLabel={activeControllerShortLabel}
            />
          </div>
        ) : activeTab === 'bot_match' ? (
          /* ============================================================
              DEDICATED BOT PRACTICE TAB (STRICTLY ISOLATED FROM LIVE QUEUE)
             ============================================================ */
          <div
            data-testid="mm-bot-practice-panel"
            className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4"
          >
            <div className="lg:col-span-8 space-y-4">
              <div className="rounded-xl border border-amber-500/35 bg-[#0b1222] p-4 space-y-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-widest text-amber-400 font-bold">
                    DEDICATED BOT MATCH · ISOLATED FROM LIVE MATCHMAKING
                  </div>
                  <h2 className="font-display font-black text-xl text-white uppercase mt-0.5">
                    CONFIGURE TACTICAL AI SKIRMISH
                  </h2>
                </div>

                <div>
                  <div className="font-mono text-[10px] text-slate-400 uppercase mb-2">GAME MODE</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {LIVE_MATCHMAKING_MODES.map((cfg) => {
                      const m = cfg.id;
                      const active = botMode === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            AudioManager.playUiClick();
                            setBotMode(m);
                          }}
                          className={`min-h-[48px] text-left p-2.5 rounded-lg border cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-500/15 border-amber-400 text-white'
                              : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="font-display font-bold text-sm uppercase">{cfg.name}</div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {cfg.playerFormat}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="font-mono text-[10px] text-slate-400 uppercase mb-2">
                    SELECT BATTLEFIELD
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {MATCHMAKING_MAP_LIST.map((mp) => {
                      const isDevLocked = isDeveloperOnlyMap(mp.id) && !isDeveloperMapAccess;
                      const isModeSupported = isMapCompatibleWithMode(mp.id, botMode);
                      const active = !isDevLocked && botMapId === mp.id;
                      const style = getMapVisualAccent(mp.id);
                      return (
                        <button
                          key={mp.id}
                          type="button"
                          data-testid={`bot-map-${mp.id}`}
                          onClick={() => handleSelectBotMap(mp.id)}
                          disabled={!isModeSupported && !isDevLocked}
                          className={`text-left p-3 rounded-lg border bg-gradient-to-br ${style.gradient} transition-all ${
                            isDevLocked
                              ? 'border-amber-500/40 opacity-85 cursor-pointer'
                              : !isModeSupported
                              ? 'border-slate-800 opacity-40 cursor-not-allowed'
                              : active
                              ? 'border-amber-400 ring-1 ring-amber-400/60 cursor-pointer'
                              : `${style.border} opacity-85 hover:opacity-100 cursor-pointer`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-base text-white uppercase flex items-center gap-1.5">
                              {isDevLocked && <Lock className="w-3.5 h-3.5 text-amber-300" />}
                              {mp.name}
                            </span>
                            <span className={`font-mono text-[10px] font-bold ${style.badge}`}>
                              {isDevLocked
                                ? 'UNDER CONSTRUCTION'
                                : !isModeSupported
                                ? 'MODE LOCKED'
                                : isDeveloperOnlyMap(mp.id)
                                ? 'DEV ACCESS'
                                : mp.dimensionsLabel}
                            </span>
                          </div>
                          <div className="font-mono text-[10px] text-slate-300 mt-1 line-clamp-2">
                            {isDevLocked
                              ? MAP_ACCESS_POLICY.cyberia_1999.underConstructionHeadline
                              : mp.environmentDescription}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <div className="font-mono text-[10px] text-slate-400 uppercase mb-1.5">
                      AI DIFFICULTY
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(['easy', 'normal', 'hard'] as BotDifficulty[]).map((diff) => (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => setBotDifficulty(diff)}
                          className={`min-h-[40px] rounded border font-mono text-[10px] font-bold uppercase cursor-pointer ${
                            botDifficulty === diff
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          {diff}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] text-slate-400 uppercase mb-1.5">
                      BOT COUNT: {botCount}
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={7}
                      value={botCount}
                      onChange={(e) => setBotCount(Number(e.target.value))}
                      className="w-full accent-amber-400 h-10 cursor-pointer"
                    />
                  </div>
                  {botMode === GameMode.TDM && (
                    <div>
                      <div className="font-mono text-[10px] text-slate-400 uppercase mb-1.5">
                        SQUAD SETUP
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {(
                          [
                            { id: 'balanced', label: 'BALANCED' },
                            { id: 'solo_vs_bots', label: '1 VS ALL' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setBotTeamArrangement(opt.id)}
                            className={`min-h-[40px] rounded border font-mono text-[10px] font-bold cursor-pointer ${
                              botTeamArrangement === opt.id
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-slate-900 border-slate-700 text-slate-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-3">
              <div className="rounded-xl border border-amber-500/40 bg-[#0b1222] p-4 space-y-3">
                <div className="font-mono text-[10px] text-amber-300 uppercase font-bold">
                  READY TO DEPLOY · BOT MATCH
                </div>
                <div className="space-y-1.5 font-mono text-xs text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-500">MODE</span>
                    <span className="text-white font-bold">
                      {MATCHMAKING_MODE_CONFIGS[botMode]?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">MAP</span>
                    <span className="text-white font-bold">
                      {MATCHMAKING_MAP_PROFILES[botMapId]?.name || botMapId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">AI BOTS</span>
                    <span className="text-amber-300 font-bold">
                      {botCount} ({botDifficulty.toUpperCase()})
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="launch-bot-match-btn"
                  onClick={handleLaunchBotPractice}
                  className="w-full min-h-[50px] rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 font-display font-black text-base uppercase tracking-wider cursor-pointer"
                >
                  DEPLOY BOT MATCH
                </button>
                <button
                  type="button"
                  onClick={() => {
                    AudioManager.playUiClick();
                    onStartTraining();
                  }}
                  className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 text-cyan-200 font-mono text-xs font-bold uppercase cursor-pointer"
                >
                  OPEN BALLISTIC TRAINING RANGE
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ============================================================
              UNIFIED LIVE MATCHMAKING VIEW
              - Mobile (< lg): ONE VIEWPORT (100dvh), ZERO VERTICAL SCROLL
              - Desktop (lg+): Spacious 12-Column Tactical Configurator
             ============================================================ */
          <>
            {/* ---------------- MOBILE ONE-SCREEN ZERO-SCROLL LAYOUT (< lg) ---------------- */}
            <div
              data-testid="mm-mobile-one-screen"
              className="lg:hidden flex-1 min-h-0 flex flex-col justify-between gap-1.5 sm:gap-2.5 overflow-hidden"
            >
              {/* 1. COMPACT 3x2 GAME MODE GRID */}
              <section className="shrink-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    GAME MODE
                  </span>
                  <button
                    type="button"
                    data-testid="mm-mobile-mode-info-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setShowModeInfoSheet(true);
                    }}
                    className="flex items-center gap-1 font-mono text-[10px] text-slate-300 hover:text-cyan-200 cursor-pointer py-0.5 px-1.5 rounded border border-slate-800 bg-slate-900/80"
                  >
                    <Info className="w-3 h-3 text-cyan-400" />
                    <span>MODE INTEL</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {LIVE_MATCHMAKING_MODES.map((cfg) => {
                    const m = cfg.id;
                    const selected = selectedMode === m;
                    const compact = getCompactModeLabel(m);
                    const queuedCount =
                      mmSnapshot?.queueCountsByMode?.[m] ??
                      serverInfo?.queueCountsByMode?.[m] ??
                      0;
                    return (
                      <button
                        key={m}
                        type="button"
                        data-testid={`mm-mobile-mode-${m}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setSelectedMode(m);
                        }}
                        className={`min-h-[44px] sm:min-h-[52px] px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between overflow-hidden ${
                          selected
                            ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-[0_0_14px_rgba(6,182,212,0.22)]'
                            : 'bg-[#0c1324] border-slate-800 text-slate-300 active:bg-slate-800'
                        }`}
                      >
                        <span className="font-display font-bold text-[11px] sm:text-xs uppercase leading-none truncate">
                          {compact.title}
                        </span>
                        <div className="flex items-center justify-between gap-1 font-mono text-[9px] leading-none mt-1">
                          <span className={selected ? 'text-cyan-200' : 'text-slate-400'}>
                            {compact.players}
                          </span>
                          <span className={queuedCount > 0 ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                            {queuedCount > 0 ? `${queuedCount}Q` : 'LIVE'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 2. COMPACT 2x2 MAP GRID + ANY COMPATIBLE TOGGLE */}
              <section className="flex-1 min-h-0 flex flex-col gap-1">
                <div className="shrink-0 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    BATTLEFIELD ({playableCompatibleMaps.length} LIVE)
                  </span>
                  <button
                    type="button"
                    data-testid="mm-mobile-map-any"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setMapPreference('any');
                    }}
                    className={`min-h-[28px] px-2 rounded-md border font-mono text-[9.5px] font-bold uppercase cursor-pointer whitespace-nowrap ${
                      mapPreference === 'any'
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    ★ ANY COMPATIBLE
                  </button>
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-1.5">
                  {MATCHMAKING_MAP_LIST.map((mp) => {
                    const isDevLocked = isDeveloperOnlyMap(mp.id) && !isDeveloperMapAccess;
                    const isModeSupported = isMapCompatibleWithMode(mp.id, selectedMode);
                    const isSelected = !isDevLocked && mapPreference === mp.id;
                    const style = getMapVisualAccent(mp.id);
                    return (
                      <button
                        key={mp.id}
                        type="button"
                        data-testid={`mm-mobile-map-${mp.id}`}
                        onClick={() => handleSelectLiveMap(mp.id)}
                        disabled={!isModeSupported && !isDevLocked}
                        className={`relative min-h-0 h-full rounded-lg border bg-gradient-to-br ${style.gradient} px-2.5 py-1.5 text-left flex flex-col justify-between overflow-hidden transition-all ${
                          isDevLocked
                            ? 'border-amber-400/50 cursor-pointer'
                            : !isModeSupported
                            ? 'border-slate-800/80 opacity-40 cursor-not-allowed'
                            : isSelected
                            ? 'border-cyan-400 ring-1 ring-cyan-400/80 cursor-pointer'
                            : `${style.border} cursor-pointer`
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className="font-display font-black text-[12px] sm:text-sm text-white uppercase leading-tight truncate">
                            {style.shortName}
                          </span>
                          {isDevLocked ? (
                            <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          ) : isDeveloperOnlyMap(mp.id) ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                          ) : null}
                        </div>

                        <div className="flex items-center justify-between gap-1 font-mono text-[9px] leading-none">
                          {isDevLocked ? (
                            <span className="text-amber-300 font-bold uppercase truncate">
                              UNDER CONSTRUCTION
                            </span>
                          ) : !isModeSupported ? (
                            <span className="text-slate-400 uppercase truncate">
                              NOT IN {selectedModeCfg.shortCode}
                            </span>
                          ) : (
                            <>
                              <span className="text-slate-300 truncate">{style.envTag}</span>
                              {isSelected && (
                                <span className="text-cyan-300 font-bold shrink-0">ACTIVE</span>
                              )}
                            </>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 3. COMPACT SINGLE-ROW PARTY + SERVER STATUS STRIP */}
              <section className="shrink-0 rounded-lg border border-slate-800 bg-[#0b1222] px-2.5 py-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <div className="min-w-0 font-mono text-[10px] leading-tight">
                    <div className="text-white font-bold truncate">
                      {activeParty
                        ? `PARTY ${activeParty.members.length}/${activeParty.maxSize} · ${
                            partyAllReady ? 'READY' : 'WAIT'
                          }`
                        : `SOLO · ${settings.playerName}`}
                    </div>
                    <div className="text-[9px] text-slate-400 truncate">
                      {onlineCount} online · {rttMs}ms · {mapPreference === 'any' ? 'Any Live Map' : MATCHMAKING_MAP_PROFILES[mapPreference]?.name || mapPreference}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-testid="mm-mobile-party-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      onOpenPartyRoom();
                    }}
                    className="min-h-[34px] px-2 rounded-md border border-cyan-500/45 bg-cyan-950/50 font-mono text-[9.5px] font-bold text-cyan-200 uppercase cursor-pointer"
                  >
                    INVITE
                  </button>
                  <button
                    type="button"
                    data-testid="mm-mobile-custom-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      onOpenPrivateMatch();
                    }}
                    className="min-h-[34px] px-2 rounded-md border border-slate-700 bg-slate-900 font-mono text-[9.5px] font-bold text-slate-200 uppercase cursor-pointer"
                  >
                    CUSTOM
                  </button>
                </div>
              </section>

              {/* 4. PRIMARY ACTION CTA — ALWAYS VISIBLE INSIDE FIRST VIEWPORT */}
              <div className="shrink-0 flex flex-col gap-1">
                {partyTooLargeForMode && (
                  <div className="font-mono text-[9.5px] text-rose-300 text-center truncate">
                    Party size ({partySize}) exceeds {selectedModeCfg.name} max ({selectedModeCfg.maxPartySize}).
                  </div>
                )}
                <button
                  type="button"
                  data-testid="start-live-matchmaking-btn-mobile"
                  disabled={!canStartLiveQueue}
                  onClick={handleStartLiveQueue}
                  className="w-full min-h-[46px] sm:min-h-[50px] rounded-xl bg-[#FFD21F] hover:bg-[#ffe15c] disabled:bg-slate-700 disabled:text-slate-400 active:scale-[0.99] text-[#050811] font-display font-black text-sm sm:text-base uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-2 shadow-[0_6px_24px_rgba(255,210,31,0.2)]"
                >
                  <Crosshair className="w-4 h-4 shrink-0" />
                  <span className="truncate">{startButtonLabel}</span>
                </button>
              </div>
            </div>

            {/* ---------------- DESKTOP MULTI-COLUMN LAYOUT (lg+) ---------------- */}
            <div
              data-testid="mm-unified-live-page"
              className="hidden lg:grid max-w-7xl mx-auto w-full grid-cols-12 gap-4"
            >
              {/* LEFT 8 COLS: Mode Selector + Map Selection */}
              <div className="col-span-8 space-y-4">
                <section className="rounded-xl border border-slate-800 bg-[#0b1222]/95 p-4 space-y-3">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-widest text-cyan-400 font-bold">
                      01 · SELECT GAME MODE
                    </div>
                    <p className="font-mono text-[11px] text-slate-400">
                      Real-human matchmaking · Mandatory 15s prep window · Zero hidden bots
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {LIVE_MATCHMAKING_MODES.map((cfg) => {
                      const m = cfg.id;
                      const selected = selectedMode === m;
                      const queuedCount =
                        mmSnapshot?.queueCountsByMode?.[m] ??
                        serverInfo?.queueCountsByMode?.[m] ??
                        0;
                      const overPartyCap = partySize > cfg.maxPartySize;
                      return (
                        <button
                          key={m}
                          type="button"
                          data-testid={`mm-mode-${m}`}
                          onClick={() => {
                            AudioManager.playUiClick();
                            setSelectedMode(m);
                          }}
                          className={`min-h-[76px] min-w-0 overflow-hidden text-left p-3 rounded-lg border transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                            selected
                              ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.18)]'
                              : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1 min-w-0">
                            <span className="font-display font-bold text-base text-white uppercase leading-tight">
                              {cfg.name}
                            </span>
                            <span className="font-mono text-[10px] text-cyan-300 shrink-0">
                              {cfg.shortCode}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                            <span className={overPartyCap ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                              {cfg.playerFormat} · Max party {cfg.maxPartySize}
                            </span>
                            <span className={queuedCount > 0 ? 'text-emerald-400 font-bold' : 'text-slate-500'}>
                              {queuedCount > 0 ? `${queuedCount}Q` : 'Open'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-slate-950/75 px-3 py-2 flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="text-slate-200">{selectedModeCfg.description}</span>
                    <span className="text-cyan-300 font-bold text-right shrink-0">
                      {selectedModeCfg.objective}
                    </span>
                  </div>
                </section>

                <section className="rounded-xl border border-slate-800 bg-[#0b1222]/95 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-cyan-400 font-bold">
                      02 · SELECT MAP PREFERENCE ({playableCompatibleMaps.length} LIVE COMPATIBLE)
                    </div>
                    <button
                      type="button"
                      data-testid="mm-map-any"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setMapPreference('any');
                      }}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg border font-mono text-[10px] font-bold uppercase cursor-pointer ${
                        mapPreference === 'any'
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      ★ ANY COMPATIBLE MAP (FASTEST)
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {MATCHMAKING_MAP_LIST.map((mp) => {
                      const isDevLocked = isDeveloperOnlyMap(mp.id) && !isDeveloperMapAccess;
                      const isModeSupported = isMapCompatibleWithMode(mp.id, selectedMode);
                      const isSelected = !isDevLocked && mapPreference === mp.id;
                      const style = getMapVisualAccent(mp.id);
                      return (
                        <button
                          key={mp.id}
                          type="button"
                          data-testid={`mm-map-${mp.id}`}
                          onClick={() => handleSelectLiveMap(mp.id)}
                          disabled={!isModeSupported && !isDevLocked}
                          className={`text-left p-3 rounded-lg border bg-gradient-to-br ${style.gradient} transition-all ${
                            isDevLocked
                              ? 'border-amber-400/50 hover:border-amber-300 cursor-pointer'
                              : !isModeSupported
                              ? 'border-slate-800 opacity-40 cursor-not-allowed'
                              : isSelected
                              ? 'border-cyan-400 ring-1 ring-cyan-400/70 cursor-pointer'
                              : `${style.border} hover:border-slate-400 cursor-pointer`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-display font-black text-base text-white uppercase tracking-wide flex items-center gap-1.5">
                              {isDevLocked && <Lock className="w-4 h-4 text-amber-300" />}
                              {mp.name}
                            </div>
                            <span className={`font-mono text-[10px] font-bold ${style.badge}`}>
                              {isDevLocked
                                ? 'UNDER CONSTRUCTION'
                                : !isModeSupported
                                ? `NOT IN ${selectedModeCfg.shortCode}`
                                : isDeveloperOnlyMap(mp.id)
                                ? 'DEV ACCESS · 1200m'
                                : `${mp.sizeCategory.toUpperCase()} · ${mp.dimensionsLabel}`}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 mt-1 leading-snug line-clamp-2">
                            {isDevLocked
                              ? MAP_ACCESS_POLICY.cyberia_1999.underConstructionDescription
                              : mp.environmentDescription}
                          </p>
                          <div className="mt-2 font-mono text-[10px] text-slate-300/90 truncate">
                            {isDevLocked
                              ? (MAP_ACCESS_POLICY.cyberia_1999.underConstructionTags || [])
                                  .slice(0, 3)
                                  .join(' · ')
                              : mp.tacticalCharacteristics.slice(0, 2).join(' · ')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* RIGHT 4 COLS: Party & Squad Status, Server Status & Primary Launch CTA */}
              <div className="col-span-4 space-y-4">
                <section className="rounded-xl border border-slate-800 bg-[#0b1222]/95 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-cyan-400 font-bold">
                      03 · PARTY &amp; SQUAD STATUS
                    </div>
                    <button
                      type="button"
                      data-testid="mm-open-party-btn"
                      onClick={() => {
                        AudioManager.playUiClick();
                        onOpenPartyRoom();
                      }}
                      className="min-h-[34px] px-2.5 rounded border border-cyan-500/50 bg-cyan-950/50 hover:bg-cyan-900/60 font-mono text-[10px] font-bold text-cyan-200 uppercase cursor-pointer"
                    >
                      PARTY LOBBY
                    </button>
                  </div>

                  {activeParty ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="text-slate-300">
                          SQUAD ({activeParty.members.length}/{activeParty.maxSize})
                        </span>
                        <span
                          className={
                            partyAllReady
                              ? 'text-emerald-400 font-bold'
                              : 'text-amber-300 font-bold'
                          }
                        >
                          {partyAllReady ? 'ALL READY' : 'WAITING FOR READY'}
                        </span>
                      </div>
                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        {activeParty.members.map((m) => (
                          <div
                            key={m.playerId}
                            className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 font-mono text-[11px]"
                          >
                            <span className="text-white truncate">
                              {m.playerId === activeParty.leaderPlayerId ? '★ ' : ''}
                              {m.callsign}
                            </span>
                            <span className={m.ready ? 'text-emerald-400' : 'text-amber-300'}>
                              {m.ready ? 'READY' : 'NOT READY'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-3 flex items-center justify-between">
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-white truncate">
                          {settings.playerName} (SOLO)
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          LVL {profile.level} · {equippedWeaponMeta.name}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] font-bold text-emerald-300">
                        READY
                      </span>
                    </div>
                  )}

                  {partyTooLargeForMode && (
                    <div className="rounded-lg border border-rose-500/50 bg-rose-950/50 px-2.5 py-2 font-mono text-[10px] text-rose-200">
                      Your party of {partySize} exceeds {selectedModeCfg.name}&apos;s maximum squad
                      size of {selectedModeCfg.maxPartySize}.
                    </div>
                  )}
                </section>

                <section className="rounded-xl border border-cyan-500/45 bg-[#0b1222] p-4 space-y-3 shadow-[0_0_30px_rgba(6,182,212,0.12)]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-cyan-300 font-bold">
                      LIVE DEPLOYMENT BRIEF
                    </span>
                    <Radio className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="space-y-1.5 font-mono text-xs border-b border-slate-800 pb-3">
                    <div className="flex justify-between">
                      <span className="text-slate-400">MODE</span>
                      <span className="text-white font-bold">{selectedModeCfg.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">MAP</span>
                      <span className="text-cyan-200 font-bold">
                        {mapPreference === 'any'
                          ? 'ANY COMPATIBLE LIVE MAP'
                          : MATCHMAKING_MAP_PROFILES[mapPreference]?.name || mapPreference}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">MATCHMAKING WINDOW</span>
                      <span className="text-amber-300 font-bold">15s MIN PREP + GRACE</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">SERVER / PING</span>
                      <span className="text-emerald-300 font-bold">
                        {regionLabel} · {rttMs} ms
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="start-live-matchmaking-btn"
                    disabled={!canStartLiveQueue}
                    onClick={handleStartLiveQueue}
                    className="w-full min-h-[54px] rounded-lg bg-[#FFD21F] hover:bg-[#ffe15c] disabled:bg-slate-700 disabled:text-slate-400 active:scale-[0.99] text-[#050811] font-display font-black text-lg uppercase tracking-wider cursor-pointer transition-all"
                  >
                    {startButtonLabel}
                  </button>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="mm-open-bot-match-btn"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setActiveTab('bot_match');
                      }}
                      className="min-h-[44px] px-2.5 py-2 rounded-lg border border-amber-500/40 bg-amber-950/35 hover:bg-amber-900/45 font-mono text-[10px] font-bold uppercase text-amber-200 cursor-pointer"
                    >
                      BOT MATCH
                    </button>
                    <button
                      type="button"
                      data-testid="mm-open-custom-btn"
                      onClick={() => {
                        AudioManager.playUiClick();
                        onOpenPrivateMatch();
                      }}
                      className="min-h-[44px] px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 font-mono text-[10px] font-bold uppercase text-slate-200 cursor-pointer"
                    >
                      CUSTOM ROOM
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="mm-open-training-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      onStartTraining();
                    }}
                    className="w-full min-h-[42px] rounded-lg border border-slate-800 bg-slate-950/90 hover:border-slate-600 font-mono text-[10px] font-bold uppercase text-slate-300 cursor-pointer"
                  >
                    SOLO BALLISTIC TRAINING RANGE
                  </button>
                </section>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Compact Mobile Mode Intel Modal / Bottom Sheet */}
      {showModeInfoSheet && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="mm-mode-intel-sheet"
          className="fixed inset-0 z-[110] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModeInfoSheet(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-cyan-500/40 bg-[#0b1222] p-4 space-y-3 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] text-cyan-300 font-bold uppercase tracking-wider">
                  {selectedModeCfg.teamStructure} · {selectedModeCfg.playerFormat}
                </div>
                <h3 className="font-display font-black text-lg text-white uppercase">
                  {selectedModeCfg.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close mode intel"
                onClick={() => setShowModeInfoSheet(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-700 bg-slate-900 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{selectedModeCfg.description}</p>
            <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2.5 font-mono text-[11px] space-y-1">
              <div className="text-cyan-200 font-bold">{selectedModeCfg.objective}</div>
              <div className="text-slate-400">
                Max party {selectedModeCfg.maxPartySize} · 15s min prep window · Zero hidden bots
              </div>
              {selectedModeCfg.restrictedWeaponLabel && (
                <div className="text-amber-300">{selectedModeCfg.restrictedWeaponLabel}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowModeInfoSheet(false)}
              className="w-full min-h-[42px] rounded-lg bg-cyan-500/20 border border-cyan-400 text-cyan-100 font-mono text-xs font-bold uppercase cursor-pointer"
            >
              CLOSE INTEL
            </button>
          </div>
        </div>
      )}

      {/* Neo-Cyberia 1999 Under Construction Locked Modal */}
      <NeoCyberiaLockedModal
        open={showCyberiaLockedModal}
        onClose={() => setShowCyberiaLockedModal(false)}
      />
    </div>
  );
};
