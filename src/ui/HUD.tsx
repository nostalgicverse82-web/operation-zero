import { getWeaponOptic } from '../../shared/weaponOptics';
import React, { useEffect, useState } from 'react';
import {
  GAME_MODE_CATALOG,
  GameMode,
  GUN_GAME_PROGRESSION,
  StanceState,
} from '../../shared/constants';
import { ReticleAimState } from '../../shared/physics';
import {
  HardpointStatusPayload,
  KillFeedEntry,
  PlayerSnapshotState,
} from '../../shared/protocol';
import type { InMatchRewardNotification } from '../../shared/economy';
import { type TeamId } from '../../shared/constants';
import { type ProjectedTeamNameplate, TEAM_VISUAL_PALETTES } from '../world/TeamNameplates';
import {
  type DirectionalGunfireArc,
  type RadarOrientationMode,
  type TacticalRadarActorInput,
} from '../world/TacticalRadarMath';
import { DirectionalGunfireOverlay } from './DirectionalGunfireOverlay';
import { TacticalMinimap } from './TacticalMinimap';
import {
  DEFAULT_LOADOUT_PRESETS,
  type LoadoutPresetId,
  WeaponId,
  WEAPONS,
} from '../../shared/weapons';
import { AudioManager } from '../core/AudioManager';
import { AdaptiveGraphicsManager } from '../performance/AdaptiveGraphicsManager';
import {
  GameSettings,
  getActiveLoadoutPreset,
  getActiveLoadoutSlots,
  getActiveTouchLayout,
} from '../core/SettingsManager';
import {
  ActiveInputScheme,
  ControllerFamily,
  getControllerButtonGlyph,
} from '../input/InputManager';
import { COSMETIC_CATALOG } from '../progression/ProgressionManager';
import { CrosshairSvg } from './CrosshairPreview';
import { WeaponSilhouetteIcon } from './Icons';
import { TouchControlsOverlay } from './TouchControlsOverlay';
import {
  readLiveViewportMetrics,
  subscribeMobileViewport,
} from '../mobile/MobileViewportManager';

export type ExplicitMovementState =
  | 'IDLE'
  | 'WALKING'
  | 'SPRINTING'
  | 'SLIDING'
  | 'CROUCHING'
  | 'JUMPING'
  | 'FALLING';

export interface HudTelemetry {
  mode: GameMode;
  roomId: string;
  mapName?: string;
  health: number;
  ghostHealth: number;
  maxHealth: number;
  alive: boolean;
  respawnRemainingSec: number;
  stance: StanceState;
  movementState?: ExplicitMovementState;
  speed: number;
  isGrounded: boolean;
  weaponId: WeaponId;
  ammo: number;
  reserveAmmo: number;
  isReloading: boolean;
  isAds: boolean;
  kills: number;
  deaths: number;
  score: number;
  gunGameTier: number;
  gunGameTotalStages?: number;
  gunGameNextWeaponId?: WeaponId;
  gunGamePromotionUntilMs?: number;
  shotsFired: number;
  shotsHit: number;
  pelletsFired?: number;
  pelletsHit?: number;
  headshotKills?: number;
  currentStreak?: number;
  damageDealt?: number;
  lastKillerName?: string;
  lastKillerWeapon?: WeaponId;
  trainingDrill?: 'free' | 'timed_30s' | 'headshot_precision';
  drillTimeLeftSec?: number;
  drillScore?: number;
  drillBestScore?: number;
  timeRemainingSec: number;
  teamScores: { alpha: number; omega: number };
  teamNames?: { alpha: string; omega: string };
  hardpoint: HardpointStatusPayload | null;
  hitmarkerType: 'none' | 'body' | 'headshot' | 'kill' | 'blocked';
  aimState?: ReticleAimState;
  aimHeadshot?: boolean;
  aimDistance?: number;
  damageFlashAlpha: number;
  recoilBloom: number;
  killFeed: KillFeedEntry[];
  scoreboardOpen: boolean;
  players: PlayerSnapshotState[];
  fps: number;
  frameTimeMs: number;
  maxFrameTimeMs?: number;
  simStepMs?: number;
  predictionErrorDist?: number;
  lastShotStatus?: string;
  drawCalls?: number;
  triangles?: number;
  sceneObjects?: number;
  activeEffects?: number;
  rttMs: number;
  jitterMs?: number;
  packetLossPct?: number;
  adaptiveTier?: string;
  snapshotRateHz: number;
  pointerLocked: boolean;
  combatCallout?: {
    id: string;
    isHeadshot: boolean;
    victimName: string;
    ammoGranted: number;
    ammoFull: boolean;
    expiresAtMs: number;
  } | null;
  rewardNotifications?: InMatchRewardNotification[];
  teamNameplates?: ProjectedTeamNameplate[];
  mapId?: string;
  localPlayerId?: string;
  localTeam?: TeamId;
  localPos?: { x: number; y: number; z: number };
  localYaw?: number;
  radarActors?: TacticalRadarActorInput[];
  radarNowMs?: number;
  gunfireArcs?: DirectionalGunfireArc[];
}

interface HUDProps {
  hud: HudTelemetry;
  settings: GameSettings;
  onUpdateSettings?: (next: GameSettings) => void;
  activeInputScheme: ActiveInputScheme;
  activeControllerFamily?: ControllerFamily;
  activeControllerShortLabel?: string;
  isPaused: boolean;
  isFullscreen?: boolean;
  connected?: boolean;
  isRoomHost?: boolean;
  scopeZoomIndex?: number;
  onCycleScopeZoom?: () => void;
  matchEndedData: {
    winnerLabel: string;
    mode: GameMode;
    teamScores: { alpha: number; omega: number };
    teamNames?: { alpha: string; omega: string };
    standings: Array<{
      id: string;
      name: string;
      team: string;
      kills: number;
      deaths: number;
      score: number;
    }>;
  } | null;
  onResume: () => void;
  onRestartMatch: () => void;
  onRedeployPlayer?: () => void;
  onReconnect?: () => void;
  onReturnToTitle: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleFullscreen?: () => void;
  onOpenHudEditor?: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onDeployUltraWeapon?: (weaponId: WeaponId, skinId: string) => void;
  liveArmoryOpen?: boolean;
  onOpenLiveArmory?: () => void;
  onCloseLiveArmory?: (resumeToGameplay: boolean) => void;
  onSelectTrainingDrill?: (drill: 'free' | 'timed_30s' | 'headshot_precision') => void;
  onLockPointerRequest: () => void;
}

export const HUD: React.FC<HUDProps> = ({
  hud,
  settings,
  onUpdateSettings,
  activeInputScheme,
  activeControllerFamily = 'xbox',
  activeControllerShortLabel = 'CONTROLLER',
  isPaused,
  isFullscreen = false,
  connected = true,
  isRoomHost = false,
  scopeZoomIndex = 0,
  onCycleScopeZoom,
  matchEndedData,
  onResume,
  onRestartMatch,
  onRedeployPlayer,
  onReconnect,
  onReturnToTitle,
  onToggleMute,
  onTogglePause,
  onToggleFullscreen,
  onOpenHudEditor,
  onSelectWeapon,
  onDeployUltraWeapon,
  liveArmoryOpen = false,
  onOpenLiveArmory,
  onCloseLiveArmory,
  onSelectTrainingDrill,
  onLockPointerRequest,
}) => {
  const [mobileWeaponPickerOpen, setMobileWeaponPickerOpen] = useState(false);
  const [mobileUtilityDrawerOpen, setMobileUtilityDrawerOpen] = useState(false);
  const [mobileRadarVisible, setMobileRadarVisible] = useState(true);
  const [minimapOrientation, setMinimapOrientation] =
    useState<RadarOrientationMode>('player_facing');
  const [minimapZoomIndex, setMinimapZoomIndex] = useState(0);
  const [mobileDevTelemetryOpen, setMobileDevTelemetryOpen] = useState(false);
  const [fallbackArmoryOpen, setFallbackArmoryOpen] = useState(false);
  const [liveArmorySearch, setLiveArmorySearch] = useState('');
  const [liveArmoryCategory, setLiveArmoryCategory] = useState<string>('ALL');
  const [loadedThumbs, setLoadedThumbs] = useState<Record<string, boolean>>({});
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(
    () => readLiveViewportMetrics().isMobileViewport
  );

  useEffect(() => {
    return subscribeMobileViewport(null, (metrics) => {
      setIsMobileViewport((prev) =>
        prev === metrics.isMobileViewport ? prev : metrics.isMobileViewport
      );
    });
  }, []);

  const isLiveArmoryOpen = onOpenLiveArmory ? Boolean(liveArmoryOpen) : fallbackArmoryOpen;

  const handleOpenArmory = () => {
    setMobileWeaponPickerOpen(false);
    if (onOpenLiveArmory) {
      onOpenLiveArmory();
    } else {
      setFallbackArmoryOpen(true);
    }
  };

  const handleCloseArmory = (resumeToGameplay: boolean = true) => {
    if (onCloseLiveArmory) {
      onCloseLiveArmory(resumeToGameplay);
    } else {
      setFallbackArmoryOpen(false);
    }
  };

  useEffect(() => {
    if (isPaused || matchEndedData) {
      setMobileWeaponPickerOpen(false);
      setMobileUtilityDrawerOpen(false);
    }
    if (matchEndedData) {
      setFallbackArmoryOpen(false);
    }
  }, [isPaused, matchEndedData]);

  // Fullscreen is only toggled via explicit user button in Settings or Pause menu (G9).

  const weapon = WEAPONS[hud.weaponId] || WEAPONS.assault_rifle;
  const ultraLegendarySkins = COSMETIC_CATALOG.filter(
    (c) => c.rarity === 'ultra_legendary' && c.targetWeaponId
  );
  const activeUltraSkin = ultraLegendarySkins.find((c) => c.targetWeaponId === weapon.id);
  const activePreset = getActiveLoadoutPreset(settings);
  const activeLoadoutSlotIds = getActiveLoadoutSlots(settings);
  const activeLoadoutWeapons = activeLoadoutSlotIds.map(
    (id) => WEAPONS[id] || WEAPONS.assault_rifle
  );
  const allPresets =
    Array.isArray(settings.loadoutPresets) && settings.loadoutPresets.length > 0
      ? settings.loadoutPresets
      : DEFAULT_LOADOUT_PRESETS;

  const optic = getWeaponOptic(weapon);
  const isRingScope = optic.kind === 'magnified';
  const zoomLevels = weapon.scopeZoomLevels || [2, 4, 8];
  const currentZoomMag = zoomLevels[scopeZoomIndex % zoomLevels.length] || zoomLevels[0] || 4;

  const minutes = Math.floor(hud.timeRemainingSec / 60);
  const seconds = hud.timeRemainingSec % 60;
  const formattedTime = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  const accuracy =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 100;

  const modeMeta =
    GAME_MODE_CATALOG[hud.mode] || GAME_MODE_CATALOG[GameMode.FFA];

  const activeMapName = hud.mapName || 'NEON FOUNDRY';
  const movementLabel: ExplicitMovementState =
    hud.movementState ||
    (!hud.isGrounded
      ? 'JUMPING'
      : hud.stance === StanceState.SLIDING
      ? 'SLIDING'
      : hud.stance === StanceState.CROUCHING
      ? 'CROUCHING'
      : hud.speed > 7.8
      ? 'SPRINTING'
      : hud.speed > 0.4
      ? 'WALKING'
      : 'IDLE');

  // Dynamic crosshair bloom calculation
  const dynamicSpreadOffset = settings.crosshair.dynamicSpread
    ? Math.min(
        18,
        hud.speed * 0.55 +
          (!hud.isGrounded ? 6 : 0) +
          hud.recoilBloom * 28 -
          (hud.isAds ? 3.5 : 0)
      )
    : 0;

  // Reactive mobile / touch HUD detection (supports narrow & wide Android phones like 800x360, 915x412, 1080x480)
  const showTouchOverlay =
    !isPaused &&
    !isLiveArmoryOpen &&
    !matchEndedData &&
    (settings.touch.displayMode === 'always' ||
      (settings.touch.displayMode === 'auto' &&
        (activeInputScheme === 'touch' || isMobileViewport)));

  const weaponSwitchingLocked =
    hud.mode === GameMode.GUN_GAME ||
    hud.mode === GameMode.SNIPER_ARENA ||
    hud.mode === GameMode.SHOTGUN_ARENA;

  const activeTouchLayout = getActiveTouchLayout(settings.touch);

  const handleSelectLoadoutPresetInHud = (presetId: LoadoutPresetId) => {
    if (!onUpdateSettings) return;
    const nextSettings: GameSettings = {
      ...settings,
      activeLoadoutPresetId: presetId,
    };
    onUpdateSettings(nextSettings);
    const nextSlots = getActiveLoadoutSlots(nextSettings);
    if (!weaponSwitchingLocked && nextSlots[0]) {
      onSelectWeapon(nextSlots[0]);
    }
    AudioManager.playUiClick();
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden safe-area-pad">
      {/* Phase H: Floating 3D World Team Nameplates (Strict LOS Occluded, Blue vs Red Team Identity) */}
      {!isPaused &&
        !isLiveArmoryOpen &&
        !matchEndedData &&
        Array.isArray(hud.teamNameplates) &&
        hud.teamNameplates.length > 0 && (
          <div
            data-testid="hud-world-nameplates"
            className="fixed inset-0 pointer-events-none z-10 overflow-hidden"
          >
            {hud.teamNameplates.map((plate) => {
              const palette = TEAM_VISUAL_PALETTES[plate.team] || TEAM_VISUAL_PALETTES.omega;
              return (
                <div
                  key={plate.id}
                  data-testid={`world-nameplate-${plate.id}`}
                  data-team={plate.team}
                  style={{
                    left: `${plate.screenXNorm * 100}%`,
                    top: `${plate.screenYNorm * 100}%`,
                    opacity: plate.opacity,
                    transform: `translate(-50%, -100%) scale(${plate.scale})`,
                  }}
                  className="absolute flex flex-col items-center gap-0.5 will-change-transform"
                >
                  <div
                    style={{
                      backgroundColor: plate.bgRgba,
                      borderColor: plate.borderHex,
                    }}
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border shadow-md backdrop-blur-[1px]"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: plate.primaryHex }}
                    />
                    <span
                      className={`font-mono text-[9px] font-black uppercase tracking-wider leading-none ${palette.textClass}`}
                    >
                      {plate.isFriendly ? 'ALLY' : plate.teamLabel}
                    </span>
                    <span className="font-display font-bold text-[10px] text-white uppercase tracking-wide leading-none max-w-[96px] truncate">
                      {plate.name}
                    </span>
                  </div>
                  {!plate.simplified && (
                    <div className="w-16 h-1 rounded-full bg-slate-950/90 border border-white/15 overflow-hidden">
                      <div
                        className="h-full transition-all duration-100"
                        style={{
                          width: `${Math.max(0, Math.min(100, plate.healthPct))}%`,
                          backgroundColor: plate.healthBarHex,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

      {/* Phase A: Non-Intrusive In-Match Economy Reward Notification Stack */}
      {!isPaused &&
        !isLiveArmoryOpen &&
        !matchEndedData &&
        Array.isArray(hud.rewardNotifications) &&
        hud.rewardNotifications.length > 0 && (
          <div
            data-testid="hud-reward-notifications"
            className="fixed top-20 right-3 sm:right-5 z-30 pointer-events-none flex flex-col items-end gap-1.5 max-w-[260px]"
          >
            {hud.rewardNotifications.slice(-4).map((notif) => {
              const isRare = notif.kind === 'rare_diamonds';
              const isExpert = notif.kind === 'expert_elim';
              const isHeadshot = notif.kind === 'headshot' || notif.kind === 'bonus_coins';
              const isLimit = notif.kind === 'daily_limit';
              return (
                <div
                  key={notif.id}
                  data-testid={`hud-reward-toast-${notif.kind}`}
                  className={`px-2.5 py-1.5 rounded-[3px] border backdrop-blur-sm shadow-lg flex items-center gap-2 transition-all ${
                    isRare
                      ? 'bg-gradient-to-r from-cyan-950/95 via-sky-900/95 to-amber-950/95 border-cyan-300 shadow-[0_0_16px_rgba(0,240,255,0.45)]'
                      : isExpert
                      ? 'bg-purple-950/90 border-fuchsia-400/75'
                      : isHeadshot
                      ? 'bg-amber-950/90 border-amber-400/75'
                      : isLimit
                      ? 'bg-slate-950/90 border-rose-500/60'
                      : 'bg-slate-950/88 border-white/20'
                  }`}
                >
                  <div className="text-right">
                    <div
                      className={`font-display font-black text-[11px] uppercase tracking-wider leading-tight ${
                        isRare
                          ? 'text-cyan-200'
                          : isExpert
                          ? 'text-fuchsia-200'
                          : isHeadshot
                          ? 'text-[#FFD21F]'
                          : isLimit
                          ? 'text-rose-300'
                          : 'text-white'
                      }`}
                    >
                      {notif.title}
                    </div>
                    {notif.subtitle && (
                      <div className="font-mono text-[9px] text-slate-300 uppercase leading-tight">
                        {notif.subtitle}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0 font-mono font-black text-[11px]">
                    {notif.coinsDelta > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-[#FFD21F]">
                        +{notif.coinsDelta} N
                      </span>
                    )}
                    {notif.diamondsDelta > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-cyan-400/25 border border-cyan-300 text-cyan-200">
                        +{notif.diamondsDelta} ♦
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      {/* Subtle Soft-Red Directional Gunfire / Incoming Fire Edge Arcs */}
      {hud.alive && hud.gunfireArcs && hud.gunfireArcs.length > 0 && (
        <DirectionalGunfireOverlay arcs={hud.gunfireArcs} />
      )}

      {/* Peripheral Low-HP / Damage Vignette */}
      {(hud.damageFlashAlpha > 0.02 || hud.health <= hud.maxHealth * 0.3) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            opacity: Math.max(
              hud.damageFlashAlpha,
              hud.health <= hud.maxHealth * 0.3 && hud.alive ? 0.38 : 0
            ),
            background:
              'radial-gradient(circle, rgba(0,0,0,0) 52%, rgba(239,68,68,0.65) 100%)',
          }}
        />
      )}

      {/* Reflex / holo sight reticle: drawn at the screen centre, aligned with the sight window */}
      {hud.isAds && hud.alive && (optic.kind === 'reflex' || optic.kind === 'holo') && (
        <div
          data-testid="optic-reticle"
          className="fixed inset-0 pointer-events-none flex items-center justify-center z-20"
        >
          {optic.kind === 'holo' && (
            <div className="absolute w-9 h-9 rounded-full border border-cyan-300/80" />
          )}
          <div className="w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_6px_2px_rgba(34,211,238,0.7)]" />
        </div>
      )}

      {/* Telescopic Sniper Scope Reticle Overlay (with Configurable Zoom 2x / 4x / 8x) */}
      {hud.isAds && (Boolean(weapon.hasScope) || weapon.archetype === 'sniper_rifle') && hud.alive && (
        <div
          data-testid="sniper-scope-overlay"
          className="fixed inset-0 pointer-events-none flex items-center justify-center z-25"
          style={{
            background: isRingScope
              ? 'radial-gradient(circle, transparent 33%, rgba(4, 7, 13, 0.9) 60%)'
              : 'radial-gradient(circle, transparent 27%, rgba(4, 7, 13, 0.96) 55%)',
          }}
        >
          <div className={`${isRingScope ? "w-[min(74dvh,300px)] h-[min(74dvh,300px)] md:w-[380px] md:h-[380px] border-cyan-300/70" : "w-[min(76dvh,320px)] h-[min(76dvh,320px)] md:w-[440px] md:h-[440px] border-amber-400/70"} rounded-full border-2 relative flex items-center justify-center shadow-[0_0_60px_rgba(0,0,0,0.95)]`}>
            {/* Horizontal & Vertical Mil-Dot Crosshair Lines */}
            <div className="w-full h-px bg-amber-400/55 absolute" />
            <div className="h-full w-px bg-amber-400/55 absolute" />
            {/* Rangefinder Mil-Ticks */}
            <div className="w-24 h-2 border-x border-amber-400/70 absolute" />
            <div className="w-48 h-3 border-x border-amber-400/60 absolute" />
            <div className="h-24 w-2 border-y border-amber-400/70 absolute" />
            <div className="h-48 w-3 border-y border-amber-400/60 absolute" />
            {/* Scope Telemetry Readouts */}
            <div className="absolute top-5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded bg-slate-950/85 border border-amber-400/40 font-mono text-[10px] text-amber-300 tracking-wider uppercase whitespace-nowrap">
              {weapon.name} // OPTIC {currentZoomMag}X
            </div>
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 pointer-events-auto">
              <span className="px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700 font-mono text-[10px] text-cyan-300 tabular-nums">
                RNG: {Math.round(hud.aimDistance || 0)}M
              </span>
              {onCycleScopeZoom && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="scope-zoom-cycle-btn"
                  data-touch-ui="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onCycleScopeZoom();
                  }}
                  className="px-2.5 py-0.5 rounded bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400 text-amber-200 font-mono font-bold text-[10px] tracking-wider uppercase cursor-pointer"
                >
                  [V] ZOOM: {currentZoomMag}X
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MOBILE LANDSCAPE HUD LAYOUT (when showTouchOverlay)
          Mobile-first, uncluttered layout: <= 12% top bar height, full central sightline,
          collapsible utility/telemetry popover, and zero desktop HUD interference.
         ===================================================================== */}
      {showTouchOverlay ? (
        <>
          {/* MOBILE COMPACT TOP BAR (Safe-area aware, <= 44px tall, zero desktop clutter) */}
          <div
            data-testid="mobile-compact-topbar"
            className="fixed z-40 flex items-start justify-between gap-1.5 pointer-events-none"
            style={{
              top: 'max(6px, env(safe-area-inset-top, 0px))',
              left: 'max(8px, env(safe-area-inset-left, 0px))',
              right: 'max(8px, env(safe-area-inset-right, 0px))',
            }}
          >
            {/* Top-Left: Slim Pause + Compact HP/Armor Bar + Optional Radar + Non-Blocking Kill Feed */}
            <div className="flex flex-col items-start gap-1 min-w-0 shrink">
              <div className="flex items-center gap-1.5 pointer-events-auto" data-touch-ui="true">
                {!activeTouchLayout.pause.hidden && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Pause Game"
                    data-testid="mobile-pause-btn"
                    data-touch-ui="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      onTogglePause();
                    }}
                    style={{ opacity: activeTouchLayout.pause.opacity ?? 0.92 }}
                    className="min-w-[38px] min-h-[38px] bg-[#090B14]/88 border border-[#FFD21F]/60 hover:border-[#FFD21F] active:scale-95 rounded-md flex items-center justify-center text-xs font-mono font-bold text-[#FFD21F] cursor-pointer shrink-0 shadow"
                  >
                    ||
                  </button>
                )}

                {!activeTouchLayout.vitality.hidden && (
                  <div
                    style={{ opacity: activeTouchLayout.vitality.opacity ?? 0.94 }}
                    className="bg-[#090B14]/82 border border-white/15 px-2 py-1 rounded-md min-w-[108px] sm:min-w-[132px] space-y-1 shadow"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-1">
                        <span className="text-[8px] font-mono text-slate-400 font-semibold">HP</span>
                        <span
                          data-testid="hud-health"
                          className={`text-xs font-mono font-bold tabular-nums leading-none ${
                            hud.health <= hud.maxHealth * 0.3 ? 'text-rose-400' : 'text-white'
                          }`}
                        >
                          {Math.round(hud.health)}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-0.5 w-11">
                        {[0, 1, 2, 3, 4].map((seg) => (
                          <div
                            key={seg}
                            className={`h-1 rounded-[1px] ${
                              hud.health > seg * 20 ? 'bg-[#16DDF0]' : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-black/80 rounded-[1px] overflow-hidden relative">
                      <div
                        className="absolute inset-y-0 left-0 bg-amber-400/55 transition-all duration-300"
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, (hud.ghostHealth / Math.max(1, hud.maxHealth)) * 100)
                          )}%`,
                        }}
                      />
                      <div
                        className={`absolute inset-y-0 left-0 transition-all duration-75 ${
                          hud.health <= hud.maxHealth * 0.3
                            ? 'bg-rose-500'
                            : 'bg-gradient-to-r from-[#16DDF0] to-[#FFD21F]'
                        }`}
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {mobileRadarVisible && (
                  <TacticalMinimap
                    mapId={hud.mapId}
                    mode={hud.mode}
                    localPlayerId={hud.localPlayerId || 'local_player'}
                    localTeam={hud.localTeam || 'alpha'}
                    localPos={hud.localPos || { x: 0, y: 0, z: 0 }}
                    localYaw={hud.localYaw || 0}
                    actors={hud.radarActors || []}
                    hardpoint={hud.hardpoint}
                    nowMs={hud.radarNowMs || Date.now()}
                    orientationMode={minimapOrientation}
                    zoomIndex={minimapZoomIndex}
                    compactMobile={true}
                  />
                )}
              </div>

              {/* Compact Non-Blocking Kill Feed (max 2 recent entries, zero pill clutter) */}
              {settings.showKillFeed && hud.killFeed.length > 0 && !mobileWeaponPickerOpen && (
                <div className="flex flex-col items-start gap-0.5 pointer-events-none pl-0.5">
                  {hud.killFeed.slice(0, 2).map((entry) => (
                    <div
                      key={entry.id}
                      className="bg-[#090B14]/72 px-1.5 py-0.5 rounded text-[9px] font-mono flex items-center gap-1"
                    >
                      <span className="text-[#FFD21F] font-semibold truncate max-w-[72px]">
                        {entry.killerName}
                      </span>
                      <span className="text-slate-400">
                        {WEAPONS[entry.weaponId]?.shortCode || 'WPN'}
                      </span>
                      <span className="text-rose-300 font-semibold truncate max-w-[72px]">
                        {entry.victimName}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top-Center: Single Minimal Match Timer & Score Strip */}
            <div className="flex items-center pointer-events-auto shrink-0" data-touch-ui="true">
              <div className="bg-[#090B14]/82 border border-white/15 px-2.5 py-1 rounded-md flex items-center gap-1.5 text-[10px] font-mono tabular-nums whitespace-nowrap shadow">
                <span className="text-[9px] font-display font-bold text-[#FFD21F] uppercase">
                  {modeMeta.shortCode}
                </span>
                <span className="text-white/25">·</span>
                <span className="text-[11px] font-bold text-white">{formattedTime}</span>
                {hud.mode === GameMode.TDM || hud.mode === GameMode.HARDPOINT ? (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="text-sky-400 font-bold" data-testid="hud-mobile-blue-score">
                      {hud.teamScores.alpha}
                    </span>
                    <span className="text-slate-500">:</span>
                    <span className="text-red-400 font-bold" data-testid="hud-mobile-red-score">
                      {hud.teamScores.omega}
                    </span>
                  </>
                ) : hud.mode === GameMode.GUN_GAME ? (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="text-amber-300 font-bold" data-testid="hud-gungame-status-mobile">
                      {(hud.gunGameTier || 0) + 1}/{hud.gunGameTotalStages || 18}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-white/25">·</span>
                    <span className="text-white font-bold">{hud.kills}</span>
                    <span className="text-slate-400 text-[9px]">ELIM</span>
                  </>
                )}
              </div>
            </div>

            {/* Top-Right: Compact Equipped Weapon + Ammo Chip & Collapsible Utility Drawer */}
            <div className="relative flex flex-col items-end gap-1 pointer-events-auto" data-touch-ui="true">
              <div className="flex items-center gap-1.5">
                {!activeTouchLayout.ammo.hidden && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Equipped weapon ${weapon.name}, tap to switch weapon`}
                    aria-expanded={mobileWeaponPickerOpen}
                    data-testid="mobile-weapon-selector-btn"
                    data-touch-ui="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      setMobileUtilityDrawerOpen(false);
                      if (!weaponSwitchingLocked) {
                        setMobileWeaponPickerOpen((prev) => !prev);
                        AudioManager.playUiClick();
                      }
                    }}
                    style={{ opacity: activeTouchLayout.ammo.opacity ?? 0.94 }}
                    className={`min-h-[38px] bg-[#090B14]/86 rounded-md px-2.5 py-1 border transition-colors flex items-center gap-2 text-left cursor-pointer active:scale-[0.98] shadow ${
                      mobileWeaponPickerOpen
                        ? 'border-[#FFD21F]'
                        : hud.ammo === 0
                        ? 'border-rose-400/80'
                        : 'border-white/20 hover:border-[#FFD21F]/70'
                    }`}
                  >
                    <div className="hidden xs:flex sm:flex items-center justify-center w-7 h-5 shrink-0 text-[#16DDF0]/90">
                      <WeaponSilhouetteIcon
                        weaponId={weapon.id}
                        className="w-7 h-4 object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div
                        data-testid="mobile-equipped-weapon-name"
                        className="text-[10px] font-display font-bold text-white uppercase leading-tight whitespace-nowrap"
                      >
                        {weapon.shortCode || weapon.name}
                      </div>
                      <div className="text-[8px] font-mono text-slate-400 leading-none mt-0.5 whitespace-nowrap">
                        {hud.isReloading
                          ? 'RELOADING...'
                          : weaponSwitchingLocked
                          ? 'LOCKED'
                          : 'SWAP ▾'}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums pl-2 border-l border-white/15">
                      <span
                        data-testid="hud-ammo"
                        className={`text-sm font-bold leading-none ${
                          hud.ammo === 0
                            ? 'text-rose-400'
                            : hud.ammo <= Math.max(1, Math.floor(weapon.magazineSize * 0.3))
                            ? 'text-amber-300'
                            : 'text-[#FFD21F]'
                        }`}
                      >
                        {hud.ammo}
                      </span>
                      <span className="text-[9px] text-slate-400">/{hud.reserveAmmo}</span>
                    </div>
                  </button>
                )}

                {/* Collapsible Utility Menu Toggle (replaces 5 permanent cluttered top-right buttons) */}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Toggle Mobile HUD Utilities"
                  aria-expanded={mobileUtilityDrawerOpen}
                  data-testid="mobile-utility-toggle-btn"
                  data-touch-ui="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    setMobileWeaponPickerOpen(false);
                    setMobileUtilityDrawerOpen((prev) => !prev);
                    AudioManager.playUiClick();
                  }}
                  className={`min-w-[38px] min-h-[38px] rounded-md border flex items-center justify-center text-xs font-mono font-bold cursor-pointer active:scale-95 transition-colors shadow ${
                    mobileUtilityDrawerOpen
                      ? 'bg-[#FFD21F] text-[#090B14] border-white'
                      : 'bg-[#090B14]/86 text-slate-200 border-white/20 hover:border-[#FFD21F]'
                  }`}
                >
                  ⚙
                </button>
              </div>

              {/* Optional Collapsible Mobile Utility & Dev Telemetry Drawer */}
              {mobileUtilityDrawerOpen && (
                <div
                  data-testid="mobile-utility-drawer"
                  data-touch-ui="true"
                  onClick={(e) => e.stopPropagation()}
                  className="mt-1 w-48 rounded-lg bg-[#090B14]/95 border border-white/20 p-2 shadow-2xl space-y-1.5"
                >
                  <div className="grid grid-cols-2 gap-1">
                    {onOpenHudEditor && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="mobile-edit-hud-btn"
                        onClick={() => {
                          setMobileUtilityDrawerOpen(false);
                          onOpenHudEditor();
                        }}
                        className="min-h-[34px] px-2 rounded bg-white/8 hover:bg-white/15 border border-[#FFD21F]/40 text-[#FFD21F] font-mono font-bold text-[10px] cursor-pointer"
                      >
                        Edit HUD
                      </button>
                    )}
                    {onToggleFullscreen && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-testid="hud-fullscreen-btn"
                        onClick={() => onToggleFullscreen()}
                        className="min-h-[34px] px-2 rounded bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 font-mono text-[10px] cursor-pointer"
                      >
                        {isFullscreen ? 'Exit FS' : 'Fullscreen'}
                      </button>
                    )}
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => onToggleMute()}
                      className="min-h-[34px] px-2 rounded bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 font-mono text-[10px] cursor-pointer"
                    >
                      {settings.muted ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        setMobileUtilityDrawerOpen(false);
                        onRestartMatch();
                      }}
                      className="min-h-[34px] px-2 rounded bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 font-mono text-[10px] cursor-pointer"
                    >
                      Respawn
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1 pt-1 border-t border-white/10">
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setMobileRadarVisible((v) => !v)}
                      className={`min-h-[32px] px-2 rounded border font-mono text-[10px] cursor-pointer ${
                        mobileRadarVisible
                          ? 'bg-[#16DDF0]/20 border-[#16DDF0]/60 text-[#16DDF0]'
                          : 'bg-white/5 border-white/15 text-slate-300'
                      }`}
                    >
                      Radar {mobileRadarVisible ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="hud-ultra-guns-btn"
                      onClick={() => {
                        setMobileUtilityDrawerOpen(false);
                        handleOpenArmory();
                        AudioManager.playUiClick();
                      }}
                      className="min-h-[32px] px-2 rounded border border-amber-400/50 bg-amber-500/15 text-amber-200 font-mono font-bold text-[10px] cursor-pointer"
                    >
                      Armory
                    </button>
                  </div>

                  {hud.mode === GameMode.TRAINING && onSelectTrainingDrill && (
                    <div className="flex items-center gap-1 pt-1 border-t border-white/10">
                      {(
                        [
                          { id: 'free', label: 'Free' },
                          { id: 'timed_30s', label: '30s' },
                          { id: 'headshot_precision', label: 'HS' },
                        ] as const
                      ).map((d) => {
                        const active = (hud.trainingDrill || 'free') === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            tabIndex={-1}
                            onClick={() => onSelectTrainingDrill(d.id)}
                            className={`flex-1 min-h-[28px] rounded border font-mono text-[9px] cursor-pointer ${
                              active
                                ? 'bg-[#FFD21F] border-[#FFD21F] text-[#090B14] font-bold'
                                : 'bg-white/5 border-white/15 text-slate-300'
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Developer-Only Expandable Telemetry (Hidden by default for clean mobile gameplay) */}
                  <div className="pt-1 border-t border-white/10">
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="mobile-dev-telemetry-toggle"
                      onClick={() => setMobileDevTelemetryOpen((v) => !v)}
                      className="w-full flex items-center justify-between px-1 py-1 text-[9px] font-mono text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      <span>Dev Telemetry</span>
                      <span>{mobileDevTelemetryOpen ? '▲' : '▼'}</span>
                    </button>
                    {mobileDevTelemetryOpen && (
                      <div
                        data-testid="hud-diagnostics"
                        className="mt-1 px-1.5 py-1 rounded bg-black/60 border border-white/10 text-[9px] font-mono tabular-nums text-slate-300 flex items-center justify-between"
                      >
                        <span className="text-emerald-400 font-semibold">{hud.fps} FPS</span>
                        <span>{hud.speed.toFixed(1)} m/s</span>
                        <span data-testid="hud-movement-state" className="text-amber-300">
                          {movementLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* EXPANDABLE MOBILE WEAPON PICKER OVERLAY (Landscape-Safe, Tap Outside or Close to Dismiss) */}
          {mobileWeaponPickerOpen && (
            <div
              data-testid="mobile-weapon-picker-backdrop"
              data-touch-ui="true"
              onClick={(e) => {
                e.stopPropagation();
                setMobileWeaponPickerOpen(false);
              }}
              className="fixed inset-0 z-50 bg-slate-950/60 pointer-events-auto flex items-start justify-end p-2.5 pt-14 safe-area-pad"
            >
              <div
                data-testid="mobile-weapon-picker-panel"
                data-touch-ui="true"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[min(94vw,540px)] max-h-[calc(100dvh-4.2rem)] rounded-xl border border-cyan-400/60 bg-slate-950/96 shadow-[0_20px_50px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden"
              >
                {/* Picker Header + Active Loadout Preset Switcher */}
                <div className="shrink-0 px-3 py-2 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[9px] font-mono text-cyan-400 uppercase tracking-wider">
                      ACTIVE LOADOUT // {activePreset.code} — {activePreset.name}
                    </div>
                    <div className="text-xs font-display font-bold text-white">
                      TAP WEAPON TO EQUIP IMMEDIATELY
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="mobile-weapon-picker-close-btn"
                    data-touch-ui="true"
                    onClick={() => setMobileWeaponPickerOpen(false)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-mono text-[10px] uppercase cursor-pointer shrink-0"
                  >
                    Close ✕
                  </button>
                </div>

                {/* Quick 10-Preset Horizontal Strip */}
                {onUpdateSettings && (
                  <div className="shrink-0 px-2.5 py-1.5 bg-slate-950 border-b border-slate-800/80 flex items-center gap-1 overflow-x-auto">
                    {allPresets.map((preset, idx) => {
                      const isPresetActive = preset.id === activePreset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`mobile-picker-preset-${idx + 1}`}
                          data-touch-ui="true"
                          onClick={() => handleSelectLoadoutPresetInHud(preset.id)}
                          className={`px-2 py-1 rounded border font-mono text-[9px] uppercase whitespace-nowrap shrink-0 cursor-pointer transition ${
                            isPresetActive
                              ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          {idx + 1 < 10 ? `0${idx + 1}` : idx + 1} · {preset.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 4 Loadout Weapon Cards Grid (2x2 in Landscape) */}
                <div className="flex-1 min-h-0 overflow-y-auto p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeLoadoutWeapons.map((w, slotIdx) => {
                    const isEquipped = w.id === hud.weaponId;
                    const rpm = Math.round(60000 / w.fireIntervalMs);
                    return (
                      <button
                        key={`${w.id}-${slotIdx}`}
                        type="button"
                        data-testid={`mobile-weapon-card-slot-${slotIdx + 1}`}
                        data-weapon-id={w.id}
                        data-touch-ui="true"
                        onClick={() => {
                          onSelectWeapon(w.id);
                          AudioManager.playUiClick();
                          setMobileWeaponPickerOpen(false);
                        }}
                        className={`p-2.5 rounded-lg border text-left transition flex flex-col justify-between gap-1.5 cursor-pointer active:scale-[0.99] ${
                          isEquipped
                            ? 'bg-cyan-950/65 border-cyan-400 shadow-[0_0_16px_rgba(6,182,212,0.3)]'
                            : 'bg-slate-900/90 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 font-mono text-[9px] text-cyan-300">
                                SLOT {slotIdx + 1}
                              </span>
                              <span className="text-[9px] font-mono text-slate-400 uppercase">
                                {w.category} · {(w.fireMode || (w.Automatic ? 'auto' : 'semi')).toUpperCase()}
                              </span>
                            </div>
                            <div className="text-sm font-display font-bold text-white truncate mt-0.5">
                              {w.name}
                            </div>
                          </div>
                          {isEquipped && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-slate-950 font-mono font-bold text-[8px] uppercase shrink-0">
                              EQUIPPED
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 py-1 px-2 rounded bg-slate-950/80 border border-slate-800/80">
                          <WeaponSilhouetteIcon weaponId={w.id} className="w-20 h-7 shrink-0" />
                          <div className="grid grid-cols-2 gap-x-2.5 gap-y-0.5 text-[9px] font-mono tabular-nums text-right">
                            <span className="text-slate-400">
                              DMG <strong className="text-white">{w.bodyDamage}</strong>
                            </span>
                            <span className="text-slate-400">
                              RPM <strong className="text-cyan-300">{rpm}</strong>
                            </span>
                            <span className="text-slate-400">
                              MAG <strong className="text-white">{w.magazineSize}</strong>
                            </span>
                            <span className="text-slate-400">
                              RNG <strong className="text-slate-200">{w.maxRange}m</strong>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[8px] font-mono text-slate-400">
                          <span>RLD: {w.reloadDurationSec.toFixed(1)}s</span>
                          <span>
                            {w.hasScope
                              ? `SCOPE (${(w.scopeZoomLevels || [2, 4, 8]).join('x/')}x)`
                              : w.suppressed
                              ? 'SUPPRESSED'
                              : `ADS ${w.adsFov}°`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        /* =====================================================================
           DESKTOP HUD LAYOUT (Preserved Full Tactical Layout)
           ===================================================================== */
        <>
          {/* TOP BAR: Circular Radar Mini-Map, Match Timer / Score & Top-Right Kill Feed + Utility Controls */}
          <div className="flex items-start justify-between p-4 md:p-6">
            {/* Top-Left Circular Radar Mini-Map + Match Status Cluster (Ref Screenshot 20) */}
            <div className="flex items-start gap-3">
              <TacticalMinimap
                mapId={hud.mapId}
                mode={hud.mode}
                localPlayerId={hud.localPlayerId || 'local_player'}
                localTeam={hud.localTeam || 'alpha'}
                localPos={hud.localPos || { x: 0, y: 0, z: 0 }}
                localYaw={hud.localYaw || 0}
                actors={hud.radarActors || []}
                hardpoint={hud.hardpoint}
                nowMs={hud.radarNowMs || Date.now()}
                orientationMode={minimapOrientation}
                onToggleOrientation={() =>
                  setMinimapOrientation((prev) =>
                    prev === 'player_facing' ? 'north_up' : 'player_facing'
                  )
                }
                zoomIndex={minimapZoomIndex}
                onCycleZoom={() => setMinimapZoomIndex((idx) => (idx + 1) % 3)}
                compactMobile={false}
              />

              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-4 hud-surface px-4 py-2 rounded">
                  <div>
                    <span className="text-[10px] font-mono text-slate-400 block">
                      {activeMapName}
                    </span>
                    <span className="text-sm font-display font-bold text-cyan-300 uppercase">
                      {modeMeta.name}
                    </span>
                  </div>

                  <div className="h-7 w-px bg-slate-800" />

                  <div>
                    <span className="text-[10px] font-mono text-slate-400 block">TIMER</span>
                    <span className="text-xl font-mono font-bold tabular-nums text-white">
                      {formattedTime}
                    </span>
                  </div>

                {hud.mode === GameMode.TDM || hud.mode === GameMode.HARDPOINT ? (
                  <>
                    <div className="h-7 w-px bg-slate-800" />
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <div>
                        <span className="text-[10px] text-sky-400 font-bold block uppercase truncate max-w-[110px]">
                          {hud.teamNames?.alpha || 'BLUE TEAM'}
                        </span>
                        <span className="text-lg font-bold text-sky-200" data-testid="hud-desktop-blue-score">
                          {hud.teamScores.alpha}
                        </span>
                      </div>
                      <span className="text-slate-600">:</span>
                      <div>
                        <span className="text-[10px] text-red-400 font-bold block uppercase truncate max-w-[110px]">
                          {hud.teamNames?.omega || 'RED TEAM'}
                        </span>
                        <span className="text-lg font-bold text-red-200" data-testid="hud-desktop-red-score">
                          {hud.teamScores.omega}
                        </span>
                      </div>
                    </div>
                  </>
                ) : hud.mode === GameMode.GUN_GAME ? (
                  <>
                    <div className="h-7 w-px bg-slate-800" />
                    <div className="flex items-center gap-4 font-mono tabular-nums" data-testid="hud-gungame-status-desktop">
                      <div>
                        <span className="text-[10px] text-amber-400 block">GUN GAME STAGE</span>
                        <span className="text-lg font-bold text-white" data-testid="hud-gungame-stage">
                          {(hud.gunGameTier || 0) + 1} / {hud.gunGameTotalStages || GUN_GAME_PROGRESSION.length}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-cyan-400 block">NEXT WEAPON</span>
                        <span className="text-sm font-bold text-cyan-200 uppercase" data-testid="hud-gungame-next-weapon">
                          {WEAPONS[hud.gunGameNextWeaponId || 'smg']?.name || 'FINAL STAGE'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">ELIMINATIONS</span>
                        <span className="text-lg font-bold text-amber-300">{hud.kills}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="h-7 w-px bg-slate-800" />
                    <div className="flex items-center gap-4 font-mono tabular-nums">
                      <div>
                        <span className="text-[10px] text-slate-400 block">ELIMINATIONS</span>
                        <span className="text-lg font-bold text-white">{hud.kills}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">ACCURACY</span>
                        <span className="text-lg font-bold text-cyan-300">{accuracy}%</span>
                      </div>
                      {(hud.currentStreak ?? 0) >= 2 && (
                        <div>
                          <span className="text-[10px] text-amber-400 block">STREAK</span>
                          <span className="text-lg font-bold text-amber-300">
                            {hud.currentStreak}X{' '}
                            {(hud.currentStreak ?? 0) >= 5
                              ? 'RAMPAGE'
                              : (hud.currentStreak ?? 0) === 4
                              ? 'OVERKILL'
                              : (hud.currentStreak ?? 0) === 3
                              ? 'TRIPLE'
                              : 'DOUBLE'}
                          </span>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Training Range Timed Drill Selector & Precision Ballistic Telemetry */}
              {hud.mode === GameMode.TRAINING && onSelectTrainingDrill && (
                <div className="hud-surface px-3 py-1.5 rounded flex flex-wrap items-center gap-2 text-[11px] font-mono pointer-events-auto">
                  <span className="text-slate-400 uppercase">DRILL:</span>
                  {(
                    [
                      { id: 'free', label: 'FREE PRACTICE' },
                      { id: 'timed_30s', label: '30S BLITZ' },
                      { id: 'headshot_precision', label: 'HEADSHOT ONLY' },
                    ] as const
                  ).map((d) => {
                    const active = (hud.trainingDrill || 'free') === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectTrainingDrill(d.id);
                        }}
                        className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                            : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                  {hud.trainingDrill === 'timed_30s' && (
                    <span className="text-amber-300 font-bold tabular-nums ml-1">
                      DRILL: {Math.ceil(hud.drillTimeLeftSec || 0)}S · HITS: {hud.drillScore || 0} (BEST:{' '}
                      {hud.drillBestScore || 0})
                    </span>
                  )}
                  {weapon.archetype === 'shotgun' && (hud.pelletsFired || 0) > 0 && (
                    <span className="text-slate-300 tabular-nums ml-1">
                      PELLETS: {hud.pelletsHit || 0}/{hud.pelletsFired || 0}
                    </span>
                  )}
                </div>
              )}

              {/* Hardpoint Objective Banner */}
              {hud.mode === GameMode.HARDPOINT && hud.hardpoint && (
                <div className="hud-surface-accent px-4 py-1.5 rounded flex items-center justify-between gap-4 text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    <span className="text-white font-bold">{hud.hardpoint.zoneName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`uppercase font-bold ${
                        hud.hardpoint.contested
                          ? 'text-amber-400'
                          : hud.hardpoint.ownerLabel !== 'UNCONTROLLED'
                          ? 'text-cyan-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {hud.hardpoint.contested
                        ? 'CONTESTED'
                        : hud.hardpoint.ownerLabel}
                    </span>
                    <span className="text-slate-400 tabular-nums">
                      ROTATES {hud.hardpoint.rotateInSec}s
                    </span>
                  </div>
                </div>
              )}
              </div>
            </div>

            {/* Top-Right Utility Controls & Kill Feed */}
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2 pointer-events-auto">
                <span
                  data-testid="hud-active-input-badge"
                  className="px-2 py-1 hud-surface rounded text-[10px] font-mono text-slate-400 uppercase hidden sm:inline-block"
                >
                  INPUT:{' '}
                  <strong className="text-cyan-300">
                    {activeInputScheme === 'gamepad'
                      ? `${activeControllerShortLabel} [${getControllerButtonGlyph(
                          activeControllerFamily,
                          settings.controller.bindings.reloadButton
                        )} RLD · ${getControllerButtonGlyph(
                          activeControllerFamily,
                          settings.controller.bindings.fireButton
                        )} FIRE]`
                      : activeInputScheme === 'touch'
                      ? 'TOUCH'
                      : 'KB+M'}
                  </strong>
                </span>

                {!hud.pointerLocked &&
                  activeInputScheme === 'keyboard_mouse' &&
                  !isPaused &&
                  !matchEndedData && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onLockPointerRequest();
                      }}
                      className="px-3 py-1.5 hud-surface-accent text-xs font-mono text-cyan-200 hover:text-white rounded cursor-pointer"
                    >
                      Lock Mouse Look
                    </button>
                  )}

                {onToggleFullscreen && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Toggle Fullscreen"
                    data-testid="hud-fullscreen-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleFullscreen();
                    }}
                    className={`w-9 h-9 hud-surface hover:border-cyan-400 rounded flex items-center justify-center text-xs font-mono cursor-pointer ${
                      isFullscreen ? 'text-cyan-300 border-cyan-400/50' : 'text-slate-200'
                    }`}
                  >
                    FS
                  </button>
                )}

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={settings.muted ? 'Unmute Audio' : 'Mute Audio'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMute();
                  }}
                  className="w-9 h-9 hud-surface hover:border-cyan-400 rounded flex items-center justify-center text-xs font-mono text-slate-200 cursor-pointer"
                >
                  {settings.muted ? 'MUTE' : 'SND'}
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Reset / Respawn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestartMatch();
                  }}
                  className="w-9 h-9 hud-surface hover:border-cyan-400 rounded flex items-center justify-center text-xs font-mono text-slate-200 cursor-pointer"
                >
                  RST
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Pause Game"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTogglePause();
                  }}
                  className="w-9 h-9 hud-surface hover:border-cyan-400 rounded flex items-center justify-center text-xs font-mono text-slate-200 cursor-pointer"
                >
                  ESC
                </button>
              </div>

              {/* Compact Kill Feed */}
              {settings.showKillFeed && (
                <div className="flex flex-col items-end gap-1 mt-1">
                  {hud.killFeed.slice(0, 4).map((entry) => (
                    <div
                      key={entry.id}
                      className="hud-surface px-3 py-1 rounded text-xs font-mono flex items-center gap-2"
                    >
                      <span className="text-cyan-300 font-semibold">{entry.killerName}</span>
                      <span className="text-slate-400">
                        [{WEAPONS[entry.weaponId]?.shortCode || 'WPN'}]
                      </span>
                      {entry.isHeadshot && (
                        <span className="text-amber-400 font-bold">HS</span>
                      )}
                      <span className="text-rose-300 font-semibold">{entry.victimName}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Optional Performance & Network Diagnostics */}
              {(settings.showDiagnostics || settings.showFps || settings.showPing) && (
                <div
                  data-testid="hud-diagnostics"
                  className="hud-surface px-3 py-1.5 rounded text-[11px] font-mono tabular-nums text-slate-300 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 max-w-lg"
                >
                  {(settings.showDiagnostics || settings.showFps) && (
                    <span className="text-emerald-400 font-semibold">FPS: {hud.fps}</span>
                  )}
                  {settings.showDiagnostics && (
                    <>
                      <span>AVG: {hud.frameTimeMs.toFixed(1)}ms</span>
                      <span>MAX: {(hud.maxFrameTimeMs ?? hud.frameTimeMs).toFixed(1)}ms</span>
                      <span>SIM: {(hud.simStepMs ?? 0.2).toFixed(2)}ms</span>
                      <span>CALLS: {hud.drawCalls ?? 0}</span>
                      <span>TRIS: {hud.triangles ?? 0}</span>
                      <span>OBJ: {hud.sceneObjects ?? 0}</span>
                      <span>FX: {hud.activeEffects ?? 0}</span>
                      <span>ACTORS: {hud.players.length}</span>
                      <span>ERR: {(hud.predictionErrorDist ?? 0).toFixed(2)}m</span>
                      <span>AIM: {(hud.aimState ?? 'normal').toUpperCase()}</span>
                      {hud.lastShotStatus && <span>SHOT: {hud.lastShotStatus}</span>}
                    </>
                  )}
                  {(settings.showDiagnostics || settings.showPing) && (
                    <>
                      <span>RTT: {hud.rttMs}ms</span>
                      {hud.jitterMs !== undefined && <span>JIT: {hud.jitterMs}ms</span>}
                      {hud.packetLossPct !== undefined && <span>LOSS: {hud.packetLossPct}%</span>}
                    </>
                  )}
                  {settings.showDiagnostics && (() => {
                    const liveDiag = AdaptiveGraphicsManager.getDiagnosticsSnapshot();
                    return (
                      <>
                        <span>
                          BUF: {liveDiag.internalBufferWidth}×{liveDiag.internalBufferHeight}
                        </span>
                        <span>HZ: ~{liveDiag.measuredRefreshHz}</span>
                        <span>TGT: {liveDiag.effectiveFpsTarget}</span>
                        <span>SNAP: {hud.snapshotRateHz}Hz</span>
                        {hud.adaptiveTier && (
                          <span className="text-amber-300 uppercase">PERF: {hud.adaptiveTier}</span>
                        )}
                        <span className="text-cyan-300 uppercase">
                          {liveDiag.metrics.bottleneckDiagnosis}
                        </span>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* GUN GAME WEAPON PROMOTION BANNER */}
          {hud.mode === GameMode.GUN_GAME &&
            hud.gunGamePromotionUntilMs &&
            hud.gunGamePromotionUntilMs > Date.now() && (
              <div
                data-testid="hud-gungame-promotion-banner"
                className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none px-4 py-2 rounded border-2 border-[#FFD21F] bg-[#090B14]/92 shadow-[0_0_24px_rgba(255,210,31,0.45)] flex items-center gap-3 font-mono"
              >
                <span className="px-2 py-0.5 rounded bg-[#FFD21F] text-[#090B14] font-bold text-xs uppercase">
                  STAGE {(hud.gunGameTier || 0) + 1} PROMOTED
                </span>
                <div>
                  <div className="text-xs font-display font-bold text-white uppercase">
                    {weapon.name} EQUIPPED
                  </div>
                  <div className="text-[10px] text-cyan-300 uppercase">
                    NEXT STAGE: {WEAPONS[hud.gunGameNextWeaponId || 'smg']?.name || 'VICTORY'}
                  </div>
                </div>
              </div>
            )}

          {/* BOTTOM PERIMETER CLUSTERS: Left Operator/Armor/HP/Shield | Center Movement Meter | Right S1-S4 Loadout & Ammo Telemetry */}
          <div className="fixed bottom-4 left-4 right-4 md:bottom-6 md:left-6 md:right-6 z-30 flex flex-wrap items-end justify-between gap-3 pointer-events-none">
            {/* Bottom-Left: Operator Badge + Segmented Armor + HP + Shield (Ref Screenshot 20) */}
            <div className="hud-surface p-4 rounded-lg min-w-[270px] space-y-2 border border-[#16DDF0]/40 bg-[#090B14]/90">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-[#FFD21F] text-[#090B14] font-mono font-bold text-[10px]">
                    LVL 300
                  </span>
                  <span className="font-display font-bold text-sm text-white uppercase tracking-wider">
                    {settings.playerName || 'Developer'}
                  </span>
                </div>
                <span
                  data-testid="hud-movement-state"
                  className="px-2 py-0.5 rounded bg-slate-900 border border-[#16DDF0]/45 text-[10px] font-mono font-bold text-[#16DDF0] tracking-wider uppercase"
                >
                  {movementLabel}
                </span>
              </div>

              {/* Segmented Armor Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-[#16DDF0] font-bold">ARMOR</span>
                  <span className="text-slate-300">5 / 5 PLATES</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[0, 1, 2, 3, 4].map((seg) => (
                    <div
                      key={seg}
                      className={`h-1.5 rounded-[1px] ${
                        hud.health > seg * 20
                          ? 'bg-[#16DDF0] shadow-[0_0_6px_rgba(22,221,240,0.5)]'
                          : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-3 pt-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-mono text-[#FFD21F] font-bold">HP:</span>
                  <span
                    data-testid="hud-health"
                    className={`text-3xl font-mono font-bold tabular-nums leading-none ${
                      hud.health <= hud.maxHealth * 0.3 ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    {Math.round(hud.health)}
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    / {hud.maxHealth}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-[#16DDF0] uppercase">
                  SHIELD: 100%
                </span>
              </div>

              {/* Continuous Health Bar with Trailing Damage Ghost Bar */}
              <div className="w-full h-2.5 bg-slate-900 rounded overflow-hidden relative border border-slate-800">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-400/60 transition-all duration-300"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (hud.ghostHealth / Math.max(1, hud.maxHealth)) * 100)
                    )}%`,
                  }}
                />
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-75 ${
                    hud.health <= hud.maxHealth * 0.3
                      ? 'bg-rose-500'
                      : 'bg-gradient-to-r from-[#16DDF0] to-[#FFD21F]'
                  }`}
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (hud.health / Math.max(1, hud.maxHealth)) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Bottom-Center: MOVEMENT METER (SPEED, slide-hop, m/s) matching Ref Screenshot 20 */}
            <div
              data-testid="hud-movement-meter"
              className="hud-surface px-4 py-2.5 rounded-lg min-w-[240px] border border-[#16DDF0]/40 bg-[#090B14]/90 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-3 font-mono text-[10px]">
                <span className="text-[#16DDF0] font-bold uppercase tracking-wider">
                  MOVEMENT METER
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#FFD21F]/15 border border-[#FFD21F]/50 text-[#FFD21F] font-bold lowercase">
                  {hud.stance === StanceState.SLIDING ? 'slide-hop' : movementLabel.toLowerCase()}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] font-mono text-slate-300 uppercase">SPEED</span>
                <div className="flex-1 h-2 bg-slate-900 rounded overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-[#16DDF0] to-[#FFD21F] transition-all duration-75"
                    style={{ width: `${Math.min(100, (hud.speed / 12) * 100)}%` }}
                  />
                </div>
                <span className="text-xs font-mono font-bold text-white tabular-nums">
                  {hud.speed.toFixed(1)} m/s
                </span>
              </div>
            </div>

            {/* Bottom-Right: LOADOUT SELECTOR (S1-S4) & AMMO TELEMETRY (Compact so 1P rifle & right hand stay unobstructed) */}
            <div className="flex flex-col items-end gap-1">
              <div className="text-[9px] font-mono font-bold text-[#16DDF0] uppercase tracking-wider">
                LOADOUT SELECTOR
              </div>
              {/* 4-Slot Weapon Bar with [Key] binding from Active Loadout Preset */}
              <div className="flex items-center gap-1 pointer-events-auto">
                {activeLoadoutWeapons.map((w, idx) => {
                  const isSelected = w.id === hud.weaponId;
                  return (
                    <button
                      key={`${w.id}-${idx}`}
                      type="button"
                      tabIndex={-1}
                      disabled={weaponSwitchingLocked && !isSelected}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (!weaponSwitchingLocked) {
                          onSelectWeapon(w.id);
                        }
                      }}
                      className={`px-1.5 py-0.5 rounded border text-left transition-colors flex flex-col items-start gap-0.5 min-w-[48px] ${
                        isSelected
                          ? 'bg-[#FFD21F]/20 border-2 border-[#FFD21F] text-white cursor-pointer shadow-[0_0_10px_rgba(255,210,31,0.35)]'
                          : weaponSwitchingLocked
                          ? 'hud-surface text-slate-600 opacity-50 cursor-not-allowed'
                          : 'hud-surface text-slate-300 hover:text-white cursor-pointer'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between text-[8px] font-mono">
                        <span className={isSelected ? 'text-[#FFD21F] font-bold' : 'text-slate-400'}>
                          S{idx + 1}
                        </span>
                        <span className="font-bold">{w.shortCode}</span>
                      </div>
                      <WeaponSilhouetteIcon weaponId={w.id} className="w-9 h-2.5 opacity-90" />
                    </button>
                  );
                })}
                {!weaponSwitchingLocked && (
                  <button
                    type="button"
                    tabIndex={-1}
                    data-testid="hud-ultra-guns-btn"
                    style={{ pointerEvents: 'auto' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      if (isLiveArmoryOpen) {
                        handleCloseArmory(true);
                      } else {
                        handleOpenArmory();
                      }
                      AudioManager.playUiClick();
                    }}
                    className="pointer-events-auto relative z-30 px-2 py-1 rounded border border-amber-400/90 bg-gradient-to-r from-amber-500/30 via-fuchsia-600/30 to-cyan-500/30 hover:from-amber-400 hover:to-amber-300 hover:text-slate-950 text-amber-200 font-mono font-bold text-[8px] uppercase tracking-wider cursor-pointer shadow-[0_0_14px_rgba(251,191,36,0.4)] transition-all"
                  >
                    ✦ {ultraLegendarySkins.length} ULTRA [U]
                  </button>
                )}
              </div>

              {/* Active Weapon & AMMO TELEMETRY Readout */}
              <div className="hud-surface px-3 py-2 rounded-lg max-w-[275px] border border-[#16DDF0]/40 bg-[#090B14]/88 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <span className="text-[8px] font-mono text-[#16DDF0] uppercase block font-bold">
                    {weapon.category} · {(weapon.fireMode || (weapon.Automatic ? 'auto' : 'semi')).toUpperCase()}
                  </span>
                  <span className="text-sm font-display font-bold text-white block leading-tight">
                    {weapon.name}
                  </span>
                  {activeUltraSkin && (
                    <span
                      data-testid="hud-active-ultra-skin-badge"
                      className="inline-flex items-center gap-1 mt-0.5 px-1 py-0.5 rounded bg-amber-500/20 border border-amber-400/70 text-[7.5px] font-mono font-bold text-amber-300 uppercase tracking-tight truncate max-w-[162px]"
                    >
                      ✦ {activeUltraSkin.name.split('—')[1]?.trim() || activeUltraSkin.name}
                    </span>
                  )}
                  <WeaponSilhouetteIcon weaponId={weapon.id} className="w-16 h-5 mt-1" />
                </div>

                <div className="text-right font-mono tabular-nums shrink-0">
                  <span className="text-[8px] text-[#FFD21F] font-bold block">
                    {hud.isReloading ? 'RELOADING...' : 'AMMO TELEMETRY'}
                  </span>
                  <div className="flex items-baseline justify-end gap-1">
                    <span
                      data-testid="hud-ammo"
                      className={`text-2xl font-bold leading-none ${
                        hud.ammo === 0 ? 'text-rose-400' : 'text-white'
                      }`}
                    >
                      {hud.ammo}
                    </span>
                    <span className="text-xs text-slate-400">/ {hud.reserveAmmo}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* IN-GAME 92 ULTRA LEGENDARY GUNS QUICK-SWITCHER DRAWER (LIVE ARENA ARMORY) */}
      {isLiveArmoryOpen && !weaponSwitchingLocked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Live Arena Armory — 92 Ultra Legendary Weapons"
          data-testid="hud-ultra-guns-backdrop"
          data-touch-ui="true"
          style={{ pointerEvents: 'auto', cursor: 'default' }}
          onClick={(e) => {
            e.stopPropagation();
            handleCloseArmory(true);
          }}
          className="fixed inset-0 z-[85] bg-slate-950/82 backdrop-blur-sm pointer-events-auto flex items-center justify-center p-2.5 sm:p-4 safe-area-pad"
        >
          <div
            data-testid="hud-ultra-guns-drawer"
            data-touch-ui="true"
            style={{ cursor: 'default', overscrollBehavior: 'contain' }}
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="w-full max-w-5xl max-h-[88dvh] rounded-xl border-2 border-amber-400/85 bg-slate-950/96 shadow-[0_24px_64px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="shrink-0 px-4 py-3 bg-gradient-to-r from-amber-950/85 via-slate-900 to-fuchsia-950/85 border-b border-amber-500/40 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono font-bold text-amber-300 uppercase tracking-widest">
                  <span>
                    ✦ LIVE ARENA ARMORY // {ultraLegendarySkins.length} ULTRA LEGENDARY SKINS
                  </span>
                  <span
                    data-testid="hud-ultra-guns-sim-status"
                    className={`px-2 py-0.5 rounded border text-[9px] ${
                      hud.mode === GameMode.TRAINING
                        ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-300'
                        : 'bg-cyan-950/90 border-cyan-400/60 text-cyan-300'
                    }`}
                  >
                    {hud.mode === GameMode.TRAINING
                      ? '⏸ TRAINING SIMULATION PAUSED'
                      : '🌐 LIVE MATCH · LOCAL INPUT PAUSED'}
                  </span>
                </div>
                <h3 className="text-sm sm:text-lg font-display font-bold text-white uppercase tracking-wide mt-0.5">
                  SELECT ANY ULTRA LEGENDARY WEAPON TO DEPLOY IMMEDIATELY IN HANDS
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hud.mode === GameMode.TRAINING && (
                  <button
                    type="button"
                    data-testid="hud-ultra-guns-pause-menu-btn"
                    data-touch-ui="true"
                    onClick={() => {
                      AudioManager.playUiClick();
                      handleCloseArmory(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-mono font-bold text-xs uppercase cursor-pointer"
                  >
                    Pause Settings
                  </button>
                )}
                <button
                  type="button"
                  data-testid="hud-ultra-guns-resume-btn"
                  data-touch-ui="true"
                  onClick={() => {
                    AudioManager.playUiConfirm();
                    handleCloseArmory(true);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-xs sm:text-sm uppercase tracking-wider cursor-pointer shadow-[0_0_16px_rgba(6,182,212,0.4)]"
                >
                  Resume Combat [U / Esc]
                </button>
                <button
                  type="button"
                  data-testid="hud-ultra-guns-close-btn"
                  data-touch-ui="true"
                  onClick={() => {
                    AudioManager.playUiClick();
                    handleCloseArmory(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/60 text-amber-200 font-mono font-bold text-xs uppercase cursor-pointer"
                >
                  CLOSE ✕
                </button>
              </div>
            </div>

            {/* Search & Category Filter Bar + Currently Equipped Readout */}
            <div className="shrink-0 px-4 py-2.5 bg-slate-900/95 border-b border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <input
                    type="text"
                    data-testid="hud-ultra-guns-search"
                    value={liveArmorySearch}
                    onChange={(e) => setLiveArmorySearch(e.target.value)}
                    placeholder="Search 92 Ultra Legendary guns by name, weapon, or category..."
                    className="w-full max-w-md px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-amber-400 text-xs font-mono text-white outline-none"
                  />
                  {liveArmorySearch && (
                    <button
                      type="button"
                      onClick={() => setLiveArmorySearch('')}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono text-slate-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div
                  data-testid="hud-ultra-guns-equipped-banner"
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/50 text-[11px] font-mono text-amber-200 flex items-center gap-1.5"
                >
                  <span>IN HANDS:</span>
                  <strong className="text-white">{weapon.name}</strong>
                  {activeUltraSkin && (
                    <span className="text-cyan-300">
                      ({activeUltraSkin.name.split('—')[1]?.trim() || activeUltraSkin.name})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {[
                  'ALL',
                  'Rifle',
                  'SMG',
                  'Shotgun',
                  'Sniper',
                  'DMR',
                  'LMG',
                  'Pistol',
                  'Launcher',
                  'Experimental',
                ].map((cat) => {
                  const isActiveCat = liveArmoryCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      data-testid={`hud-ultra-guns-cat-${cat.toLowerCase()}`}
                      onClick={() => setLiveArmoryCategory(cat)}
                      className={`px-2.5 py-1 rounded font-mono text-[10px] uppercase whitespace-nowrap cursor-pointer transition-colors ${
                        isActiveCat
                          ? 'bg-amber-400 text-slate-950 font-bold'
                          : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-amber-400/50'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable 92 Weapon Cards Grid */}
            <div
              data-testid="hud-ultra-guns-grid"
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5"
            >
              {ultraLegendarySkins.map((skin, idx) => {
                const wId = skin.targetWeaponId!;
                const wDef = WEAPONS[wId];
                if (!wDef) return null;
                if (liveArmoryCategory !== 'ALL' && wDef.category !== liveArmoryCategory) {
                  return null;
                }
                const q = liveArmorySearch.trim().toLowerCase();
                if (
                  q &&
                  !skin.name.toLowerCase().includes(q) &&
                  !wDef.name.toLowerCase().includes(q) &&
                  !wId.toLowerCase().includes(q) &&
                  !wDef.category.toLowerCase().includes(q)
                ) {
                  return null;
                }
                const isEquipped = hud.weaponId === wId;
                const skinTitle = skin.name.split('—')[1]?.trim() || skin.name;
                const thumbLoaded = Boolean(loadedThumbs[skin.id]);
                const thumbFailed = Boolean(failedThumbs[skin.id]);

                return (
                  <button
                    key={skin.id}
                    type="button"
                    data-testid={`hud-ultra-gun-card-${wId}`}
                    data-skin-id={skin.id}
                    data-weapon-number={idx + 1}
                    data-touch-ui="true"
                    onClick={() => {
                      if (onDeployUltraWeapon) {
                        onDeployUltraWeapon(wId, skin.id);
                      } else {
                        onSelectWeapon(wId);
                      }
                      AudioManager.playUiConfirm();
                    }}
                    className={`p-2.5 rounded-lg border text-left transition-all flex items-center gap-2.5 cursor-pointer active:scale-[0.98] ${
                      isEquipped
                        ? 'bg-gradient-to-r from-amber-950/85 via-slate-900 to-fuchsia-950/70 border-2 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.45)]'
                        : 'bg-slate-900/90 border-slate-800 hover:border-amber-400/75 hover:bg-slate-900'
                    }`}
                  >
                    {/* Instant Styled Placeholder + High-Resolution Thumbnail */}
                    <div
                      className="relative w-16 h-12 rounded overflow-hidden border border-amber-400/45 shrink-0 flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${skin.primaryHex || '#0f172a'} 0%, ${
                          skin.secondaryHex || '#1e1b4b'
                        } 60%, ${skin.accentHex || '#f59e0b'} 100%)`,
                      }}
                    >
                      {(!skin.previewImageUrl || !thumbLoaded || thumbFailed) && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/55 px-1">
                          <WeaponSilhouetteIcon weaponId={wId} className="w-14 h-6 opacity-90" />
                        </div>
                      )}
                      {skin.previewImageUrl && !thumbFailed && (
                        <img
                          src={skin.previewImageUrl}
                          alt={skin.name}
                          loading="lazy"
                          onLoad={() =>
                            setLoadedThumbs((prev) =>
                              prev[skin.id] ? prev : { ...prev, [skin.id]: true }
                            )
                          }
                          onError={() =>
                            setFailedThumbs((prev) =>
                              prev[skin.id] ? prev : { ...prev, [skin.id]: true }
                            )
                          }
                          className={`relative z-10 w-full h-full object-cover transition-opacity duration-200 ${
                            thumbLoaded ? 'opacity-100' : 'opacity-0'
                          }`}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9px] font-mono font-bold text-amber-400 uppercase">
                          #{idx + 1} · {wDef.category}
                        </span>
                        {isEquipped ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono font-bold text-[8px] uppercase">
                            IN HANDS
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-amber-400/35 text-amber-200 font-mono text-[8px] uppercase">
                            DEPLOY
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-display font-bold text-white truncate">
                        {wDef.name}
                      </div>
                      <div className="text-[10px] font-mono text-cyan-300 truncate">
                        ✦ {skinTitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CENTER CUSTOMIZABLE CROSSHAIR, SMART AIM FEEDBACK & SERVER-CONFIRMED HITMARKER */}
      {hud.alive && !isPaused && !isLiveArmoryOpen && !matchEndedData && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center"
          style={{ width: 96, height: 96 }}
        >
          <CrosshairSvg
            config={settings.crosshair}
            dynamicOffset={Math.max(0, dynamicSpreadOffset)}
            aimState={hud.aimState || 'normal'}
            aimHeadshot={Boolean(hud.aimHeadshot)}
            hitmarkerType={hud.hitmarkerType === 'blocked' ? 'none' : hud.hitmarkerType}
            sizePx={96}
          />

          {/* Smart Range / Target Acquisition Micro-Readout (Positioned above reticle so opponent chest & weapon stay 100% clear) */}
          {hud.aimState === 'out_of_range' &&
            (settings.crosshair.rangeIndicatorFeedback ?? true) && (
              <div className="absolute -top-6 px-2 py-0.5 bg-slate-950/80 border border-slate-600/80 rounded text-[9px] font-mono text-slate-300 whitespace-nowrap tracking-wider">
                OUT OF EFFECTIVE RANGE · {Math.round(hud.aimDistance || 0)}M
              </div>
            )}

          {hud.aimState === 'target_acquired' &&
            (settings.crosshair.targetAcquisitionFeedback ?? true) &&
            !hud.isReloading && (
              <div
                className={`absolute -top-6 px-2 py-0.5 bg-slate-950/75 border rounded text-[9px] font-mono whitespace-nowrap tracking-wider ${
                  hud.aimHeadshot
                    ? 'border-amber-400/70 text-amber-300'
                    : 'border-rose-500/70 text-rose-300'
                }`}
              >
                {hud.aimHeadshot ? 'CRITICAL LOCK' : 'TARGET ACQUIRED'} ·{' '}
                {Math.round(hud.aimDistance || 0)}M
              </div>
            )}

          {/* Headshots-only body shot blocked cue */}
          {hud.hitmarkerType === 'blocked' && (
            <div className="absolute -top-6 px-2 py-0.5 bg-amber-950/90 border border-amber-400/70 rounded text-[10px] font-mono text-amber-300 whitespace-nowrap">
              HEADSHOTS ONLY
            </div>
          )}

          {/* Fast-depleting Reload Progress Cue near Center Gaze */}
          {hud.isReloading && (
            <div className="absolute top-16 px-2 py-0.5 bg-slate-950/90 border border-amber-400/60 rounded text-[10px] font-mono text-amber-300 tracking-wider">
              RELOADING...
            </div>
          )}

          {/* Authoritative Elimination / Headshot & +30 AMMO Reserve Resupply Callout (non-obstructive above/below reticle) */}
          {hud.combatCallout && hud.combatCallout.expiresAtMs > Date.now() && (
            <>
              <div
                key={`elim-${hud.combatCallout.id}`}
                data-testid="hud-elimination-banner"
                className={`absolute -top-14 sm:-top-16 px-3 py-1 rounded border backdrop-blur-sm whitespace-nowrap flex items-center gap-2 shadow-lg transition-all duration-150 ${
                  hud.combatCallout.isHeadshot
                    ? 'bg-rose-950/90 border-amber-400/80 text-amber-200 shadow-amber-500/20'
                    : 'bg-slate-950/88 border-cyan-400/70 text-cyan-100 shadow-cyan-500/20'
                }`}
              >
                <span
                  className={`text-[11px] sm:text-xs font-display font-black uppercase tracking-[0.18em] ${
                    hud.combatCallout.isHeadshot ? 'text-amber-300' : 'text-cyan-300'
                  }`}
                >
                  {hud.combatCallout.isHeadshot ? 'HEADSHOT!' : 'ELIMINATION'}
                </span>
                {hud.combatCallout.victimName && (
                  <span className="text-[10px] font-mono text-slate-200 border-l border-white/20 pl-2 max-w-[120px] truncate">
                    {hud.combatCallout.victimName}
                  </span>
                )}
              </div>

              <div
                key={`ammo-${hud.combatCallout.id}`}
                data-testid="hud-ammo-reward-badge"
                className={`absolute ${
                  hud.isReloading ? 'top-24' : 'top-16'
                } px-2.5 py-0.5 rounded border backdrop-blur-sm whitespace-nowrap font-mono font-bold text-[10px] sm:text-[11px] tracking-wider tabular-nums shadow-md ${
                  hud.combatCallout.ammoFull
                    ? 'bg-slate-950/85 border-slate-500/70 text-slate-300'
                    : 'bg-emerald-950/90 border-emerald-400/80 text-emerald-300 shadow-emerald-500/20'
                }`}
              >
                {hud.combatCallout.ammoFull
                  ? 'AMMO FULL'
                  : `+${hud.combatCallout.ammoGranted} AMMO`}
              </div>
            </>
          )}
        </div>
      )}

      {/* DEATH / RESPAWN OVERLAY WITH VERIFIED COMBAT SUMMARY */}
      {!hud.alive && !matchEndedData && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div className="hud-surface border-rose-500/60 px-6 py-4 md:px-8 md:py-6 rounded-lg text-center space-y-2">
            <div className="text-xs font-mono text-rose-400">OPERATIVE ELIMINATED</div>
            <div className="text-2xl md:text-3xl font-display font-bold text-white tabular-nums">
              RESPAWNING IN {Math.max(1, Math.ceil(hud.respawnRemainingSec))}s
            </div>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-center gap-4 text-xs font-mono text-slate-300">
              {hud.lastKillerName && (
                <span>
                  ATTACKER: <strong className="text-rose-300">{hud.lastKillerName}</strong>
                  {hud.lastKillerWeapon
                    ? ` [${WEAPONS[hud.lastKillerWeapon]?.shortCode || 'WPN'}]`
                    : ''}
                </span>
              )}
              <span>
                DMG DEALT: <strong className="text-cyan-300">{Math.round(hud.damageDealt || 0)}</strong>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* SCOREBOARD OVERLAY [TAB] */}
      {hud.scoreboardOpen && !isPaused && !matchEndedData && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none px-4">
          <div className="hud-surface w-full max-w-2xl rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <div>
                <div className="text-xs font-mono text-cyan-400">
                  LIVE TACTICAL TELEMETRY · {modeMeta.name.toUpperCase()}
                </div>
                <h2 className="text-xl font-display font-bold text-white">
                  {activeMapName} · {hud.roomId}
                </h2>
              </div>
              <div className="text-xs font-mono text-slate-400">RTT {hud.rttMs} ms</div>
            </div>
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2">OPERATIVE</th>
                  <th className="py-2">TEAM</th>
                  <th className="py-2">KILLS</th>
                  <th className="py-2">DEATHS</th>
                  <th className="py-2">ASSISTS</th>
                  <th className="py-2 text-right">SCORE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {hud.players
                  .slice()
                  .sort((a, b) => b.score - a.score || b.kills - a.kills)
                  .map((p) => (
                    <tr key={p.id} className="text-slate-200">
                      <td className="py-2 font-semibold text-white">{p.name}</td>
                      <td
                        className={`py-2 uppercase font-semibold ${
                          p.team === 'alpha'
                            ? 'text-sky-400'
                            : p.team === 'omega'
                            ? 'text-red-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {p.team === 'alpha'
                          ? hud.teamNames?.alpha || 'BLUE TEAM'
                          : p.team === 'omega'
                          ? hud.teamNames?.omega || 'RED TEAM'
                          : p.team}
                      </td>
                      <td className="py-2">{p.kills}</td>
                      <td className="py-2">{p.deaths}</td>
                      <td className="py-2">{p.assists || 0}</td>
                      <td className="py-2 text-right font-bold text-white">{p.score}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MULTIPLAYER DISCONNECTION / RECONNECTING BANNER */}
      {!connected && hud.mode !== GameMode.TRAINING && (
        <div
          data-testid="hud-disconnect-banner"
          className="fixed top-14 left-1/2 -translate-x-1/2 z-[75] pointer-events-auto w-[min(92vw,440px)] rounded-lg border border-amber-500/60 bg-slate-950/95 px-4 py-3 shadow-2xl flex items-center justify-between gap-3"
        >
          <div>
            <div className="font-mono text-[11px] font-bold text-amber-400 uppercase tracking-wider">
              Connection Lost · Reconnecting...
            </div>
            <div className="text-[11px] text-slate-300">
              Attempting to restore link to room <span className="font-mono text-white">{hud.roomId}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onReconnect && (
              <button
                type="button"
                onClick={onReconnect}
                className="px-2.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono font-bold text-[11px] cursor-pointer"
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={onReturnToTitle}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-mono text-[11px] cursor-pointer"
            >
              Lobby
            </button>
          </div>
        </div>
      )}

      {/* TOUCHSCREEN MULTI-TOUCH OVERLAY (Hidden while Pause Modal or Match End is open) */}
      <TouchControlsOverlay
        settings={settings}
        visible={showTouchOverlay && !isPaused && !matchEndedData}
        isReloading={hud.isReloading}
        needsReload={hud.ammo <= Math.max(1, Math.floor(weapon.magazineSize * 0.3)) && hud.reserveAmmo > 0}
        isAds={hud.isAds}
        weaponSwitchingLocked={weaponSwitchingLocked}
        onRequestFullscreenLandscape={onToggleFullscreen}
        onSwapWeapon={() => {
          if (weaponSwitchingLocked) return;
          const slots = activeLoadoutWeapons.map((w) => w.id);
          if (slots.length === 0) return;
          const curIdx = slots.indexOf(hud.weaponId);
          const nextIdx = curIdx >= 0 ? (curIdx + 1) % slots.length : 0;
          const nextWId = slots[nextIdx] === hud.weaponId && slots.length > 1 ? slots[(nextIdx + 1) % slots.length] : slots[nextIdx];
          if (nextWId) {
            onSelectWeapon(nextWId);
          }
        }}
      />

      {/* PAUSE MODAL (Viewport-Safe 3-Region Responsive Modal: Sticky Header + Scrollable Body + Sticky Action Footer) */}
      {isPaused && !isLiveArmoryOpen && !matchEndedData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tactical Pause Menu"
          data-testid="pause-modal-backdrop"
          className="fixed inset-0 z-[80] bg-slate-950/85 backdrop-blur-sm pointer-events-auto flex items-center justify-center p-2 sm:p-4 safe-area-pad"
        >
          <div
            data-testid="pause-modal-card"
            className="hud-surface-accent w-full max-w-[min(92vw,520px)] max-h-[calc(100vh-1rem)] flex flex-col overflow-hidden rounded-xl border border-cyan-500/40 bg-slate-950/95 shadow-[0_24px_64px_rgba(0,0,0,0.92)]"
            style={{
              maxHeight: 'calc(100dvh - 1rem)',
              overscrollBehavior: 'contain',
            }}
          >
            {/* 1. STICKY HEADER */}
            <div
              data-testid="pause-modal-header"
              className="shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5 sm:py-3.5 border-b border-slate-800/90 bg-slate-900/90"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-mono text-cyan-400 uppercase tracking-wider truncate">
                  <span>OPERATION ZERO · {hud.mode === GameMode.TRAINING ? 'LOCAL SIM' : 'LIVE MATCH'}</span>
                  <span className="text-slate-600">|</span>
                  <span className="text-slate-300 truncate">{activeMapName}</span>
                  {hud.mode !== GameMode.TRAINING && (
                    <>
                      <span className="text-slate-600">|</span>
                      <span className="text-cyan-300 font-bold">{hud.roomId}</span>
                    </>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-display font-bold text-white tracking-wide leading-tight">
                  MISSION PAUSED
                </h2>
              </div>

              <button
                type="button"
                data-testid="pause-header-resume-btn"
                aria-label="Close pause menu and resume combat"
                onClick={onResume}
                className="shrink-0 min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 border border-cyan-500/40 font-mono font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>RESUME</span>
                <span aria-hidden="true" className="text-sm leading-none">✕</span>
              </button>
            </div>

            {/* 2. SCROLLABLE MIDDLE CONTENT */}
            <div
              data-testid="pause-modal-body"
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-4 space-y-3"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              {/* Compact Match Telemetry Strip */}
              <div className="grid grid-cols-4 gap-2 text-center font-mono tabular-nums text-[11px]">
                <div className="p-2 bg-slate-900/90 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">ELIMS</span>
                  <span className="text-sm sm:text-base font-bold text-white">{hud.kills}</span>
                </div>
                <div className="p-2 bg-slate-900/90 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">ACCURACY</span>
                  <span className="text-sm sm:text-base font-bold text-cyan-300">{accuracy}%</span>
                </div>
                <div className="p-2 bg-slate-900/90 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">SCORE</span>
                  <span className="text-sm sm:text-base font-bold text-white">{hud.score}</span>
                </div>
                <div className="p-2 bg-slate-900/90 rounded-lg border border-slate-800">
                  <span className="text-slate-400 block text-[10px]">
                    {hud.mode === GameMode.TRAINING ? 'FPS' : 'NET RTT'}
                  </span>
                  <span className="text-sm sm:text-base font-bold text-emerald-400">
                    {hud.mode === GameMode.TRAINING ? hud.fps : `${hud.rttMs}ms`}
                  </span>
                </div>
              </div>

              {/* Touch & Camera Sensitivity Controls */}
              {onUpdateSettings && (
                <div className="p-3 bg-slate-900/85 border border-slate-800 rounded-lg space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-mono text-[11px] text-cyan-400">
                    <span>
                      {activeInputScheme === 'touch'
                        ? 'CAMERA & TOUCH SENSITIVITY'
                        : 'CAMERA SENSITIVITY'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          mouseSensitivity: 1.0,
                          adsSensitivity: 0.7,
                          touch: {
                            ...settings.touch,
                            touchLookSensitivity: 1.25,
                            touchHorizontalSensitivity: 1.0,
                            touchVerticalSensitivity: 1.0,
                            touchAdsSensitivity: 0.65,
                            touchInvertY: false,
                          },
                        })
                      }
                      className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                    >
                      Reset Defaults
                    </button>
                  </div>

                  {activeInputScheme === 'touch' && (
                    <>
                      <div>
                        <label
                          htmlFor="pause-touch-sens"
                          className="flex justify-between text-slate-300 text-[11px]"
                        >
                          <span>Touch Look Sensitivity</span>
                          <span className="font-mono text-cyan-300 tabular-nums">
                            {settings.touch.touchLookSensitivity.toFixed(2)}x
                          </span>
                        </label>
                        <input
                          id="pause-touch-sens"
                          type="range"
                          min={0.4}
                          max={4.0}
                          step={0.05}
                          value={settings.touch.touchLookSensitivity}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              touch: {
                                ...settings.touch,
                                touchLookSensitivity: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-cyan-400"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="pause-ads-sens"
                          className="flex justify-between text-slate-300 text-[11px]"
                        >
                          <span>Touch ADS Sensitivity</span>
                          <span className="font-mono text-cyan-300 tabular-nums">
                            {settings.touch.touchAdsSensitivity.toFixed(2)}x
                          </span>
                        </label>
                        <input
                          id="pause-ads-sens"
                          type="range"
                          min={0.2}
                          max={1.5}
                          step={0.05}
                          value={settings.touch.touchAdsSensitivity}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              touch: {
                                ...settings.touch,
                                touchAdsSensitivity: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full accent-cyan-400"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label
                      htmlFor="pause-mouse-sens"
                      className="flex justify-between text-slate-300 text-[11px]"
                    >
                      <span>Desktop Mouse Sensitivity</span>
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {settings.mouseSensitivity.toFixed(2)}x
                      </span>
                    </label>
                    <input
                      id="pause-mouse-sens"
                      type="range"
                      min={0.2}
                      max={3.5}
                      step={0.05}
                      value={settings.mouseSensitivity}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          mouseSensitivity: Number(e.target.value),
                        })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
              )}

              {/* Quick Auto Aim & Close-Range Auto Fire Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900/90 border border-amber-500/30 text-xs font-mono text-amber-200 cursor-pointer">
                  <span>Auto Aim (Short-Range)</span>
                  <input
                    type="checkbox"
                    data-testid="pause-toggle-auto-aim"
                    checked={settings.autoAim ?? true}
                    onChange={(e) =>
                      onUpdateSettings?.({
                        ...settings,
                        autoAim: e.target.checked,
                      })
                    }
                    className="accent-amber-400"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900/90 border border-amber-500/30 text-xs font-mono text-amber-200 cursor-pointer">
                  <span>Close-Range Auto Fire</span>
                  <input
                    type="checkbox"
                    data-testid="pause-toggle-auto-fire"
                    checked={settings.autoFire ?? true}
                    onChange={(e) =>
                      onUpdateSettings?.({
                        ...settings,
                        autoFire: e.target.checked,
                        touch: {
                          ...settings.touch,
                          autoFireMode: e.target.checked
                            ? settings.touch.autoFireMode === 'off'
                              ? 'close_range'
                              : settings.touch.autoFireMode
                            : 'off',
                        },
                      })
                    }
                    className="accent-amber-400"
                  />
                </label>
              </div>

              {/* Quick Tactical Controls & HUD Customization */}
              <div className={`grid grid-cols-1 ${activeInputScheme === 'touch' && onOpenHudEditor ? 'sm:grid-cols-2' : ''} gap-2`}>
                {activeInputScheme === 'touch' && onOpenHudEditor && (
                  <button
                    type="button"
                    data-testid="pause-edit-hud-btn"
                    onClick={onOpenHudEditor}
                    className="w-full py-2 px-3 bg-cyan-950/70 hover:bg-cyan-900/70 text-cyan-200 font-mono text-xs rounded-lg border border-cyan-500/40 cursor-pointer text-center"
                  >
                    Customize Mobile HUD Layout
                  </button>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className="flex-1 py-2 px-2.5 bg-slate-900 hover:bg-slate-800 text-slate-200 font-mono text-xs rounded-lg border border-slate-700 cursor-pointer"
                  >
                    {settings.muted ? 'Audio: Muted' : 'Audio: Active'}
                  </button>
                  {onToggleFullscreen && (
                    <button
                      type="button"
                      onClick={onToggleFullscreen}
                      className="flex-1 py-2 px-2.5 bg-slate-900 hover:bg-slate-800 text-slate-200 font-mono text-xs rounded-lg border border-slate-700 cursor-pointer"
                    >
                      {isFullscreen ? 'Exit Full' : 'Fullscreen'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 3. STICKY FOOTER ACTION AREA */}
            <div
              data-testid="pause-modal-footer"
              className="shrink-0 px-4 py-2.5 sm:px-5 sm:py-3.5 border-t border-slate-800/90 bg-slate-900/95 space-y-2"
            >
              {!weaponSwitchingLocked && (
                <button
                  type="button"
                  data-testid="pause-open-ultra-armory-btn"
                  onClick={() => {
                    AudioManager.playUiClick();
                    handleOpenArmory();
                  }}
                  className="w-full py-2 bg-gradient-to-r from-amber-500/25 via-fuchsia-600/25 to-cyan-500/25 hover:from-amber-400 hover:to-amber-300 hover:text-slate-950 text-amber-200 border border-amber-400/75 font-mono font-bold text-xs uppercase rounded-lg cursor-pointer transition-all"
                >
                  ✦ Open Live Arena Armory ({ultraLegendarySkins.length} Ultra Legendary Guns) [U]
                </button>
              )}

              <button
                type="button"
                data-testid="pause-resume-btn"
                onClick={onResume}
                className="w-full py-2.5 sm:py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm sm:text-base rounded-lg shadow-[0_0_20px_rgba(6,182,212,0.3)] cursor-pointer"
              >
                Resume Combat [Esc / P / Start]
              </button>

              <div className="grid grid-cols-2 gap-2">
                {hud.mode === GameMode.TRAINING ? (
                  <button
                    type="button"
                    data-testid="pause-restart-btn"
                    onClick={onRestartMatch}
                    className="w-full py-2 px-2.5 bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs rounded-lg border border-slate-700 cursor-pointer truncate"
                  >
                    Restart Training
                  </button>
                ) : isRoomHost ? (
                  <button
                    type="button"
                    data-testid="pause-restart-btn"
                    onClick={onRestartMatch}
                    className="w-full py-2 px-2.5 bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs rounded-lg border border-slate-700 cursor-pointer truncate"
                  >
                    Restart Match (Host)
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="pause-restart-btn"
                    onClick={onRedeployPlayer || onResume}
                    className="w-full py-2 px-2.5 bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs rounded-lg border border-slate-700 cursor-pointer truncate"
                  >
                    Redeploy Operative
                  </button>
                )}

                <button
                  type="button"
                  data-testid="pause-leave-btn"
                  onClick={onReturnToTitle}
                  className="w-full py-2 px-2.5 bg-slate-900 hover:bg-rose-950/70 text-rose-300 font-mono text-xs rounded-lg border border-rose-500/35 cursor-pointer truncate"
                >
                  Leave Match / Lobby
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MATCH ENDED / VICTORY MODAL (Viewport-Safe Responsive Flex Layout) */}
      {matchEndedData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Match Results"
          className="fixed inset-0 z-[80] bg-slate-950/88 backdrop-blur-sm pointer-events-auto flex items-center justify-center p-2 sm:p-4 safe-area-pad"
        >
          <div
            className="hud-surface-accent w-full max-w-[min(92vw,540px)] max-h-[calc(100vh-1rem)] flex flex-col overflow-hidden rounded-xl border border-cyan-500/40 bg-slate-950/95 shadow-2xl"
            style={{
              maxHeight: 'calc(100dvh - 1rem)',
              overscrollBehavior: 'contain',
            }}
          >
            <div className="shrink-0 text-center px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-800/80 bg-slate-900/90">
              <div className="text-xs font-mono text-cyan-400">
                MATCH COMPLETE · {activeMapName}
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-white mt-0.5">
                WINNER: {matchEndedData.winnerLabel}
              </h2>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6 sm:py-4 space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums text-xs">
                <div className="p-2 bg-slate-900 rounded border border-slate-800">
                  <span className="text-slate-400 block">YOUR ELIMS</span>
                  <span className="text-base sm:text-lg font-bold text-white">{hud.kills}</span>
                </div>
                <div className="p-2 bg-slate-900 rounded border border-slate-800">
                  <span className="text-slate-400 block">ACCURACY</span>
                  <span className="text-base sm:text-lg font-bold text-cyan-300">{accuracy}%</span>
                </div>
                <div className="p-2 bg-slate-900 rounded border border-slate-800">
                  <span className="text-slate-400 block">FINAL SCORE</span>
                  <span className="text-base sm:text-lg font-bold text-white">{hud.score}</span>
                </div>
              </div>

              <div>
                <table className="w-full text-left text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-1.5">OPERATIVE</th>
                      <th className="py-1.5">K</th>
                      <th className="py-1.5">D</th>
                      <th className="py-1.5 text-right">SCORE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {matchEndedData.standings.map((s) => (
                      <tr key={s.id} className="text-slate-200">
                        <td className="py-1.5 font-semibold text-white">{s.name}</td>
                        <td className="py-1.5">{s.kills}</td>
                        <td className="py-1.5">{s.deaths}</td>
                        <td className="py-1.5 text-right font-bold">{s.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-3 px-4 py-3 sm:px-6 sm:py-4 border-t border-slate-800/80 bg-slate-900/95">
              {(hud.mode === GameMode.TRAINING || isRoomHost) && (
                <button
                  type="button"
                  data-start="true"
                  onClick={onRestartMatch}
                  className="flex-1 py-2.5 sm:py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold rounded-lg cursor-pointer"
                >
                  Play Again
                </button>
              )}
              <button
                type="button"
                onClick={onReturnToTitle}
                className="flex-1 py-2.5 sm:py-3 bg-slate-800 hover:bg-slate-700 text-white font-mono text-xs rounded-lg border border-slate-700 cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
