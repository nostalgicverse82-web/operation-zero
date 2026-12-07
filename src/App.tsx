import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CustomMatchRules,
  DEFAULT_MATCH_RULES,
  GameMode,
  GUN_GAME_PROGRESSION,
  SERVER_CONFIG,
  StanceState,
  TeamId,
} from '../shared/constants';
import {
  getMapById,
  NEON_FOUNDRY_MAP,
  TRAINING_SPAWN_POOL,
  TRAINING_TARGETS,
} from '../shared/mapData';
import {
  cloneKinematicState,
  computeCloseRangeAimAssist,
  createInitialKinematicState,
  evaluateCloseRangeAutoFire,
  evaluateTargetAcquisition,
  getStanceEyeHeight,
  getStanceHeight,
  PlayerHitboxTarget,
  raycastPlayerHitboxes,
  raycastWorld,
  ReticleAimState,
  stepPlayerMovement,
} from '../shared/physics';
import {
  CombatEliminationRewardPayload,
  FriendEntry,
  HardpointStatusPayload,
  KillFeedEntry,
  MatchEndedSettlementSummary,
  PartySquadInviteEntry,
  PartyStateSnapshot,
  PersonalizedGiftRealtimePayload,
  PlayerSnapshotState,
  PostMatchMissionDelta,
  RoomSummary,
  SocialNotificationEvent,
} from '../shared/protocol';
import type { InMatchRewardNotification } from '../shared/economy';
import {
  computeVisibleTeamNameplates,
  type ProjectedTeamNameplate,
} from './world/TeamNameplates';
import {
  generateRandomizedGunGameSequence,
  getNextGunGameWeapon,
  getWeaponViewmodelConfig,
  Vec3Like,
  WEAPONS,
  WeaponId,
} from '../shared/weapons';
import { CombatSystem } from '../server/CombatSystem';
import { createInitialWeaponState, WeaponSystem } from '../server/WeaponSystem';
import { AudioManager, resolveFootstepSurface } from './core/AudioManager';
import {
  GameSettings,
  getActiveLoadoutSlots,
  getCalibratedTouchRadiansPerPx,
  SettingsManager,
} from './core/SettingsManager';
import { AdaptiveGraphicsManager } from './performance/AdaptiveGraphicsManager';
import { AssetStreamingManager } from './performance/AssetStreamingManager';
import { releaseSharedPreviewRendererForGameplay } from './ui/WeaponPreview3D';
import { pruneWeaponGeometryCache } from './world/weaponParts';
import {
  exitMobileFullscreen,
  MobileViewportMetrics,
  readLiveViewportMetrics,
  requestMobileFullscreenLandscape,
  subscribeMobileViewport,
} from './mobile/MobileViewportManager';
import { EffectsPool } from './gameplay/EffectsPool';
import {
  ActiveInputScheme,
  ControllerFamily,
  GamepadConnectionWatcher,
  GamepadManager,
  HapticsManager,
  SharedTouchInput,
} from './input/InputManager';
import { GyroManager } from './input/GyroEngine';
import {
  DEFAULT_LUMORA_MOTION_GUN_CONFIG,
  resolveMotionAimAuthority,
} from './input/LumoraMotionGun';
import { LobbyDetailPayload, NetworkClient } from './networking/NetworkClient';
import { apiUrl } from './networking/apiConfig';
import {
  DEFAULT_PUBLIC_FALLBACK_MAP_ID,
  isDeveloperOnlyMap,
} from '../shared/mapAccessPolicy';
import {
  type BotMatchLaunchPayload,
  type BotMatchReadyPayload,
  MATCHMAKING_MAP_PROFILES,
  MatchmakingPhase,
  type MatchmakingRegionId,
  type MatchmakingSessionSnapshot,
} from '../shared/matchmaking';
import {
  PlayerProfileData,
  ProgressionManager,
} from './progression/ProgressionManager';
import { ExplicitMovementState, HUD, HudTelemetry } from './ui/HUD';
import { MainMenu, MenuPanel } from './ui/MainMenu';
import { PersonalizedGiftModal } from './ui/PersonalizedGiftModal';
import {
  ProgressionCelebrationOverlay,
  type ProgressionCelebrationEvent,
} from './ui/ProgressionCelebrationOverlay';
import { ControllerConnectionOverlay } from './ui/ControllerConnectionOverlay';
import {
  computeGunfireDirectionalArcs,
  type GunfireThreatEvent,
  type GunfireThreatTier,
} from './world/TacticalRadarMath';
import {
  MatchmakingHub,
  type MatchmakingFlowStep,
} from './ui/matchmaking/MatchmakingHub';
import {
  type LoadingMilestone,
  type MatchLoadingContext,
  MatchLoadingScreen,
} from './ui/matchmaking/MatchLoadingScreen';
import {
  PostMatchProgressionScreen,
  type PostMatchScreenData,
} from './ui/PostMatchProgressionScreen';
import { SocialNotificationStack } from './ui/SocialNotificationStack';
import { classifyWeaponActionFamily } from '../shared/weapons';
import {
  CustomHudEditorModal,
  PortraitOrientationGate,
} from './ui/TouchControlsOverlay';
import { DevPerformanceOverlay } from './ui/DevPerformanceOverlay';
import { attachAndroidLifecycleHandlers } from './mobile/AndroidNativeBridge';
import { ArenaBuilder } from './world/ArenaBuilder';
import { MapSurfaceParticleSystem } from './world/MapSurfaceParticleSystem';
import {
  ActorAnimRuntime,
  CharacterAnimator,
  createInitialActorAnimRuntime,
} from './world/CharacterAnimator';
import {
  applyCharacterSkinToRig,
  CharacterModelRig,
  createCharacterModel,
  createWeaponModel,
  disposeCharacterRig,
  updateAnimatedCharacterSuit,
  updateCharacterWeaponProp,
  WeaponViewmodelRig,
} from './world/ProceduralModels';
import {
  createInitialThirdPersonCameraState,
  getOperatorBoundingMetrics,
  ThirdPersonCameraRig,
} from './world/ThirdPersonCameraRig';
import { computeAdsContainerPosition } from './world/weaponSights';
import {
  applyOperatorStyleToFirstPersonHands,
  calibrateWeaponRigHands,
  type HandFingerPoseName,
  resolveWeaponWeightClass,
  updateFirstPersonHandsAnimation,
} from './world/weaponGripSystem';
import {
  collectReloadEventsBetween,
  createEvaluatedReloadFrame,
  evaluateWeaponReloadFrame,
} from './world/weaponReloadProfiles';
import {
  createFirstPersonAnimOutput,
  createFirstPersonAnimState,
  resolveWeaponRecoilProfile,
  stepFirstPersonAnimController,
} from './world/firstPersonAnimController';
import { updateAnimatedWeaponSkinOnGroup } from './world/weaponSkinSystem';
import { getWeaponOptic, isScopedOptic } from '../shared/weaponOptics';

// Module-scoped scratch vectors for zero-GC per-frame updates
const _camForward = new THREE.Vector3();
const _localFootPos = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

interface RemoteActorVisual {
  id: string;
  name: string;
  team: TeamId;
  rig: CharacterModelRig;
  anim: ActorAnimRuntime;
  targetPos: Vec3Like;
  targetVelocity?: Vec3Like;
  currentPos: Vec3Like;
  targetYaw: number;
  currentYaw: number;
  stance: StanceState;
  alive: boolean;
  hitFlashTimer: number;
  lastFlashMode?: 0 | 1 | 2;
  koTimer: number;
  walkPhase: number;
  equippedWeaponId?: WeaponId;
  characterSkin?: string;
  weaponSkin?: string;
  isReloading?: boolean;
  isAds?: boolean;
  isSprinting?: boolean;
  pitch?: number;
}

interface TrainingBotState {
  id: string;
  name: string;
  archetype: 'stationary' | 'strafer' | 'charger' | 'flanker';
  basePosition: Vec3Like;
  patrolAmplitude: Vec3Like;
  patrolSpeed: number;
  position: Vec3Like;
  yaw: number;
  pitch: number;
  stance: StanceState;
  health: number;
  maxHealth: number;
  alive: boolean;
  respawnAtMs: number;
  phase: number;
  windupTimer: number;
  attackCooldown: number;
  weaponId: WeaponId;
  secondaryWeaponId: WeaponId;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadRemainingSec: number;
  isAds: boolean;
  switchCooldownSec: number;
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [settings, setSettings] = useState<GameSettings>(() => SettingsManager.load());
  const [profile, setProfile] = useState<PlayerProfileData>(() => {
    const loaded = ProgressionManager.load();
    if (autostart && typeof window !== 'undefined') {
      const opParam = new URLSearchParams(window.location.search).get('operator');
      if (opParam && opParam.startsWith('char_')) {
        return {
          ...loaded,
          equipped: {
            ...loaded.equipped,
            character_skin: opParam,
          },
        };
      }
    }
    return loaded;
  });
  const [bootComplete, setBootComplete] = useState<boolean>(() => {
    if (autostart) return true;
    if (typeof window !== 'undefined') {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
      if (window.sessionStorage.getItem('oz_boot_intro_played') === '1') return true;
    }
    return false;
  });
  const [shellState, setShellState] = useState<'title' | 'playing' | 'paused' | 'gameover'>(
    autostart ? 'playing' : 'title'
  );
  const [activeMenuPanel, setActiveMenuPanel] = useState<MenuPanel>('none');
  const rawAutostartMapId =
    autostart && typeof window !== 'undefined'
      ? getMapById(new URLSearchParams(window.location.search).get('map') || undefined).id
      : DEFAULT_PUBLIC_FALLBACK_MAP_ID;
  // Never allow unverified URL parameter autostart into developer-only Neo-Cyberia 1999
  const initialAutostartMapId = isDeveloperOnlyMap(rawAutostartMapId)
    ? DEFAULT_PUBLIC_FALLBACK_MAP_ID
    : rawAutostartMapId;
  const [selectedMapId, setSelectedMapId] = useState<string>(initialAutostartMapId);
  const [isDeveloperMapAccess, setIsDeveloperMapAccess] = useState<boolean>(false);
  const isDeveloperMapAccessRef = useRef<boolean>(false);
  const [mapLoadDurationMs, setMapLoadDurationMs] = useState<number>(0);
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('assault_rifle');
  const [selectedMode, setSelectedMode] = useState<GameMode>(GameMode.FFA);
  const [customRules, setCustomRules] = useState<CustomMatchRules>(() => ({
    ...DEFAULT_MATCH_RULES,
  }));
  const [activeInputScheme, setActiveInputScheme] =
    useState<ActiveInputScheme>('keyboard_mouse');
  const [hudEditorOpen, setHudEditorOpen] = useState<boolean>(false);
  const [liveArmoryOpen, setLiveArmoryOpen] = useState<boolean>(false);
  const [mobileViewport, setMobileViewport] = useState<MobileViewportMetrics>(() =>
    readLiveViewportMetrics()
  );
  const mobileViewportRef = useRef<MobileViewportMetrics>(mobileViewport);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(mobileViewport.isFullscreen);
  const [scopeZoomIndex, setScopeZoomIndex] = useState<number>(0);
  const [portraitDismissed, setPortraitDismissed] = useState<boolean>(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(
    mobileViewport.isPortraitMobile
  );
  const portraitGateActiveRef = useRef<boolean>(false);

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [currentLobby, setCurrentLobby] = useState<LobbyDetailPayload | null>(null);
  const [connected, setConnected] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Next-Gen Multiplayer Matchmaking & Real Match Loading State
  const [matchmakingOpen, setMatchmakingOpen] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('matchmaking') === '1';
    } catch {
      return false;
    }
  });
  const [matchmakingInitialStep, setMatchmakingInitialStep] =
    useState<MatchmakingFlowStep>('online_hub');
  const [matchmakingInitialMode, setMatchmakingInitialMode] = useState<GameMode>(GameMode.TDM);
  const [mmSnapshot, setMmSnapshot] = useState<MatchmakingSessionSnapshot | null>(null);
  const [mmError, setMmError] = useState<{ code: string; message: string } | null>(null);
  const [loadingContext, setLoadingContext] = useState<MatchLoadingContext | null>(null);
  const [loadingMilestones, setLoadingMilestones] = useState<LoadingMilestone[]>([]);
  const [loadingStalledMsg, setLoadingStalledMsg] = useState<string | null>(null);

  const loadingContextRef = useRef<MatchLoadingContext | null>(null);
  const loadingRunIdRef = useRef<number>(0);
  const loadingStallTimerRef = useRef<number | null>(null);
  const lastCountdownSecRef = useRef<number | null>(null);
  const activeLoadingMatchIdRef = useRef<string | null>(null);
  const preloadArenaForMapRef = useRef<((mapId: string) => void) | null>(null);
  const pendingNetworkLoadResolveRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    loadingContextRef.current = loadingContext;
  }, [loadingContext]);

  const [celebrationEvent, setCelebrationEvent] =
    useState<ProgressionCelebrationEvent | null>(null);
  const lastVerifiedLevelRef = useRef<number | null>(null);
  const [activeParty, setActiveParty] = useState<PartyStateSnapshot | null>(null);
  const lastPartySyncRef = useRef<{ partyId: string; version: number; memberCount: number } | null>(null);
  const lastMmSyncRef = useRef<{ ticketKey: string; version: number } | null>(null);
  const [partySquadInvites, setPartySquadInvites] = useState<PartySquadInviteEntry[]>([]);
  const [partyActionError, setPartyActionError] = useState<string | null>(null);
  const [socialFriends, setSocialFriends] = useState<FriendEntry[]>([]);
  const [socialNotifications, setSocialNotifications] = useState<SocialNotificationEvent[]>([]);
  const [postMatchScreenData, setPostMatchScreenData] = useState<PostMatchScreenData | null>(null);

  // Trigger lobby Level-Up cinematic ONLY when outside active combat & gameover
  // (During active matches, ZERO level-up / mission / unlock modals interrupt combat —
  //  all match progression animates inside PostMatchProgressionScreen after match end!)
  useEffect(() => {
    const curLevel = profile.level || 1;
    if (lastVerifiedLevelRef.current === null) {
      lastVerifiedLevelRef.current = curLevel;
      return;
    }
    if (curLevel > lastVerifiedLevelRef.current) {
      const prevLevel = lastVerifiedLevelRef.current;
      lastVerifiedLevelRef.current = curLevel;
      if (shellStateRef.current === 'title') {
        setCelebrationEvent({
          kind: 'level_up',
          username: settings.playerName || 'OPERATIVE',
          previousLevel: prevLevel,
          newLevel: curLevel,
          xpGained: Math.max(250, (curLevel - prevLevel) * 500),
          xpToNextLevel: Math.max(500, curLevel * 600),
          rewardCoins: (curLevel - prevLevel) * 150,
          rewardDiamonds: (curLevel - prevLevel) * 25,
        });
      }
    } else if (curLevel < lastVerifiedLevelRef.current) {
      lastVerifiedLevelRef.current = curLevel;
    }
  }, [profile.level, settings.playerName]);
  const [matchEndedData, setMatchEndedData] = useState<{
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
  } | null>(null);

  const [hud, setHud] = useState<HudTelemetry>({
    mode: GameMode.TRAINING,
    roomId: 'TRAINING-01',
    health: 100,
    ghostHealth: 100,
    maxHealth: 100,
    alive: true,
    respawnRemainingSec: 0,
    stance: StanceState.STANDING,
    speed: 0,
    isGrounded: true,
    weaponId: 'assault_rifle',
    ammo: 30,
    reserveAmmo: 120,
    isReloading: false,
    isAds: false,
    kills: 0,
    deaths: 0,
    score: 0,
    gunGameTier: 0,
    shotsFired: 0,
    shotsHit: 0,
    timeRemainingSec: 480,
    teamScores: { alpha: 0, omega: 0 },
    teamNames: { alpha: 'TEAM ALPHA', omega: 'TEAM OMEGA' },
    hardpoint: null,
    hitmarkerType: 'none',
    damageFlashAlpha: 0,
    recoilBloom: 0,
    killFeed: [],
    scoreboardOpen: false,
    players: [],
    fps: 60,
    frameTimeMs: 16.6,
    rttMs: 10,
    snapshotRateHz: 30,
    pointerLocked: false,
  });

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const netRef = useRef<NetworkClient | null>(null);
  const settingsRef = useRef<GameSettings>(settings);
  const profileRef = useRef<PlayerProfileData>(profile);
  const customRulesRef = useRef<CustomMatchRules>(customRules);
  const shellStateRef = useRef(shellState);
  const liveArmoryOpenRef = useRef<boolean>(liveArmoryOpen);
  const activeSchemeRef = useRef<ActiveInputScheme>(activeInputScheme);
  const selectedMapIdRef = useRef<string>(selectedMapId);
  const selectedWeaponRef = useRef<WeaponId>(selectedWeapon);
  const scopeZoomIndexRef = useRef<number>(scopeZoomIndex);
  // Player-facing gameplay is strictly First-Person Only for this release;
  // internal 3P rig architecture remains preserved for future re-enablement via __ozTest only.
  const [cameraPerspective, setCameraPerspective] = useState<'1p' | '3p'>('1p');
  const cameraPerspectiveRef = useRef<'1p' | '3p'>(cameraPerspective);
  const [, setWeaponHolstered] = useState<boolean>(false);
  const [realtimeGiftQueue, setRealtimeGiftQueue] = useState<PersonalizedGiftRealtimePayload[]>([]);
  const [inMatchGiftOpened, setInMatchGiftOpened] = useState<boolean>(false);
  const giftModalOpenRef = useRef<boolean>(false);
  const [activeControllerFamily, setActiveControllerFamily] = useState<ControllerFamily>('xbox');
  const [activeControllerShortLabel, setActiveControllerShortLabel] = useState<string>('CONTROLLER');
  const processedElimRewardIdsRef = useRef<Set<string>>(new Set());

  const giftModalActive =
    realtimeGiftQueue.length > 0 &&
    Boolean(settings.sessionToken) &&
    (shellState !== 'playing' || inMatchGiftOpened);

  useEffect(() => {
    giftModalOpenRef.current = giftModalActive;
    if (giftModalActive) {
      SharedTouchInput.clearAll();
      GamepadManager.clearInputState();
      simRef.current.keysHeld.clear();
      simRef.current.mouseDown = false;
      simRef.current.rightMouseDown = false;
      if (document.pointerLockElement) {
        try {
          document.exitPointerLock();
        } catch {
          // Ignore pointer lock exit failure
        }
      }
    }
  }, [giftModalActive]);

  useEffect(() => {
    if (realtimeGiftQueue.length === 0 && inMatchGiftOpened) {
      setInMatchGiftOpened(false);
    }
  }, [realtimeGiftQueue.length, inMatchGiftOpened]);

  useEffect(() => {
    cameraPerspectiveRef.current = cameraPerspective;
  }, [cameraPerspective]);

  useEffect(() => {
    scopeZoomIndexRef.current = scopeZoomIndex;
  }, [scopeZoomIndex]);

  const cycleScopeZoom = useCallback(() => {
    setScopeZoomIndex((prev) => {
      const next = (prev + 1) % 3;
      scopeZoomIndexRef.current = next;
      return next;
    });
    AudioManager.playScopeZoom();
  }, []);

  useEffect(() => {
    selectedMapIdRef.current = selectedMapId;
  }, [selectedMapId]);

  // Verify authoritative developer map access from server whenever session token changes.
  // Never derived from editable localStorage flags.
  useEffect(() => {
    let active = true;
    const token = settings.sessionToken;
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    fetch(apiUrl('/api/maps/access'), { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const verifiedDev = Boolean(data?.ok && data.isDeveloper === true);
        isDeveloperMapAccessRef.current = verifiedDev;
        setIsDeveloperMapAccess(verifiedDev);
        if (!verifiedDev && isDeveloperOnlyMap(selectedMapIdRef.current)) {
          selectedMapIdRef.current = DEFAULT_PUBLIC_FALLBACK_MAP_ID;
          setSelectedMapId(DEFAULT_PUBLIC_FALLBACK_MAP_ID);
          simRef.current.mapId = DEFAULT_PUBLIC_FALLBACK_MAP_ID;
        }
      })
      .catch(() => {
        if (!active) return;
        isDeveloperMapAccessRef.current = false;
        setIsDeveloperMapAccess(false);
      });
    return () => {
      active = false;
    };
  }, [settings.sessionToken]);

  // Android Capacitor / TWA lifecycle, hardware Back button & reconnect handlers
  useEffect(() => {
    return attachAndroidLifecycleHandlers({
      onBackButton: () => {
        if (shellStateRef.current === 'playing') {
          setShellState('paused');
          return true;
        }
        if (matchmakingOpen) {
          setMatchmakingOpen(false);
          return true;
        }
        if (activeMenuPanel !== 'none') {
          setActiveMenuPanel('none');
          return true;
        }
        return false;
      },
      onAppBackground: () => {
        AudioManager.stopMapAmbience();
      },
      onAppResume: () => {
        if (shellStateRef.current === 'playing') {
          AudioManager.startMapAmbience(selectedMapIdRef.current);
        }
        if (netRef.current && !netRef.current.connected) {
          netRef.current.reconnect();
        }
      },
      onNetworkOnline: () => {
        if (netRef.current && !netRef.current.connected) {
          netRef.current.reconnect();
        }
      },
    });
  }, [matchmakingOpen, activeMenuPanel]);

  useEffect(() => {
    selectedWeaponRef.current = selectedWeapon;
  }, [selectedWeapon]);

  useEffect(() => {
    shellStateRef.current = shellState;
    document.body.dataset.state = shellState;
    if (shellState === 'playing') {
      AudioManager.startMapAmbience(selectedMapIdRef.current);
    } else {
      AudioManager.stopMapAmbience();
    }
    if (shellState !== 'playing' && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore pointer lock release errors
      }
    }
    if (shellState === 'title') {
      liveArmoryOpenRef.current = false;
      setLiveArmoryOpen(false);
    }
  }, [shellState]);

  useEffect(() => {
    liveArmoryOpenRef.current = liveArmoryOpen;
    document.body.dataset.liveArmory = liveArmoryOpen ? 'open' : 'closed';
    if (liveArmoryOpen && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore pointer lock release errors
      }
    }
  }, [liveArmoryOpen]);

  useEffect(() => {
    settingsRef.current = settings;
    SettingsManager.save(settings);
    AdaptiveGraphicsManager.syncFromSettings(settings);
    AudioManager.configure(settings);
  }, [settings]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    customRulesRef.current = customRules;
  }, [customRules]);

  const updateInputScheme = useCallback((scheme: ActiveInputScheme) => {
    if (activeSchemeRef.current !== scheme) {
      activeSchemeRef.current = scheme;
      setActiveInputScheme(scheme);
    }
  }, []);

  useEffect(() => {
    let wasPortrait = mobileViewportRef.current.isPortraitMobile;
    const unsubscribe = subscribeMobileViewport(canvasMountRef.current, (metrics) => {
      mobileViewportRef.current = metrics;
      setMobileViewport((prev) =>
        prev.width === metrics.width &&
        prev.height === metrics.height &&
        prev.isPortraitMobile === metrics.isPortraitMobile &&
        prev.isMobileViewport === metrics.isMobileViewport &&
        prev.isFullscreen === metrics.isFullscreen &&
        prev.safeArea.top === metrics.safeArea.top &&
        prev.safeArea.bottom === metrics.safeArea.bottom &&
        prev.safeArea.left === metrics.safeArea.left &&
        prev.safeArea.right === metrics.safeArea.right
          ? prev
          : metrics
      );
      if (metrics.isPortraitMobile && !wasPortrait) {
        setPortraitDismissed(false);
      }
      wasPortrait = metrics.isPortraitMobile;
      setIsPortraitMobile(metrics.isPortraitMobile);
      setIsFullscreen(metrics.isFullscreen);
    });
    return unsubscribe;
  }, []);

  const [portraitGateStatus, setPortraitGateStatus] = useState<string | null>(null);

  useEffect(() => {
    const active = isPortraitMobile && !portraitDismissed && !hudEditorOpen;
    portraitGateActiveRef.current = active;
    if (!isPortraitMobile) {
      setPortraitGateStatus(null);
    }
    if (active) {
      SharedTouchInput.clearAll();
      simRef.current.keysHeld.clear();
      simRef.current.mouseDown = false;
      simRef.current.rightMouseDown = false;
    }
  }, [isPortraitMobile, portraitDismissed, hudEditorOpen]);

  const requestImmersionAndLandscape = useCallback(async () => {
    const res = await requestMobileFullscreenLandscape(true);
    if (res.fallbackRequired && res.reason) {
      setPortraitGateStatus(res.reason);
    } else {
      setPortraitGateStatus(null);
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        await exitMobileFullscreen();
      } else {
        await requestMobileFullscreenLandscape(true);
      }
    } catch {
      // Ignore fullscreen toggle errors
    }
  }, []);

  // Mutable simulation state stored in ref so 60Hz loop never triggers React re-mounts
  const simRef = useRef({
    mode: GameMode.TRAINING as GameMode,
    roomId: 'TRAINING-01',
    mapId: initialAutostartMapId,
    rules: { ...DEFAULT_MATCH_RULES } as CustomMatchRules,
    kinematic: (() => {
      let base =
        initialAutostartMapId === 'dustline_outpost'
          ? { x: -20, y: 0, z: -28, yaw: -Math.PI * 0.8 }
          : initialAutostartMapId === 'skyport_terminal'
          ? { x: -18, y: 0, z: -30, yaw: -Math.PI * 0.82 }
          : { x: 0, y: 0, z: -32, yaw: Math.PI };
      let initPitch = 0;
      if (autostart && typeof window !== 'undefined') {
        const qs = new URLSearchParams(window.location.search);
        const px = parseFloat(qs.get('x') || '');
        const py = parseFloat(qs.get('y') || '');
        const pz = parseFloat(qs.get('z') || '');
        const pyaw = parseFloat(qs.get('yaw') || '');
        const ppitch = parseFloat(qs.get('pitch') || '');
        base = {
          x: Number.isFinite(px) ? px : base.x,
          y: Number.isFinite(py) ? py : base.y,
          z: Number.isFinite(pz) ? pz : base.z,
          yaw: Number.isFinite(pyaw) ? pyaw : base.yaw,
        };
        if (Number.isFinite(ppitch)) initPitch = Math.max(-1.2, Math.min(1.2, ppitch));
      }
      const k = createInitialKinematicState(base);
      if (initPitch !== 0) k.pitch = initPitch;
      return k;
    })(),
    weaponState: createInitialWeaponState('assault_rifle'),
    health: 100,
    ghostHealth: 100,
    maxHealth: 100,
    alive: true,
    respawnAtMs: 0,
    kills: 0,
    deaths: 0,
    score: 0,
    gunGameTier: 0,
    gunGameSequence: generateRandomizedGunGameSequence() as WeaponId[],
    gunGameTotalStages: 18,
    gunGameNextWeaponId: 'smg' as WeaponId,
    gunGamePromotionUntilMs: 0,
    shotsFired: 0,
    shotsHit: 0,
    pelletsFired: 0,
    pelletsHit: 0,
    headshotKills: 0,
    currentStreak: 0,
    damageDealt: 0,
    lastKillerName: '' as string,
    lastKillerWeapon: 'assault_rifle' as WeaponId,
    trainingDrill: 'free' as 'free' | 'timed_30s' | 'headshot_precision',
    drillTimeLeftSec: 0,
    drillScore: 0,
    drillBestScore: 0,
    inputSeq: 0,
    shotSeq: 0,
    pendingInputs: [] as Array<{
      seq: number;
      dt: number;
      forward: number;
      right: number;
      jump: boolean;
      sprint: boolean;
      crouch: boolean;
      slide: boolean;
      ads: boolean;
      yaw: number;
      pitch: number;
    }>,
    timeRemainingSec: 480,
    matchStartMs: Date.now(),
    teamScores: { alpha: 0, omega: 0 },
    teamNames: { alpha: 'BLUE TEAM', omega: 'RED TEAM' },
    hardpoint: null as HardpointStatusPayload | null,
    hitmarkerType: 'none' as 'none' | 'body' | 'headshot' | 'kill' | 'blocked',
    hitmarkerTimer: 0,
    combatCallout: null as {
      id: string;
      isHeadshot: boolean;
      victimName: string;
      ammoGranted: number;
      ammoFull: boolean;
      expiresAtMs: number;
    } | null,
    trainingSessionId: null as string | null,
    trainingSpawnSeq: 0,
    rewardNotifications: [] as InMatchRewardNotification[],
    teamNameplates: [] as ProjectedTeamNameplate[],
    actorLastShotAtMs: new Map<string, number>(),
    gunfireThreatEvents: [] as GunfireThreatEvent[],
    damageFlashAlpha: 0,
    cameraTrauma: 0,
    hitstopTimer: 0,
    recoilPitchOffset: 0,
    recoilYawOffset: 0,
    weaponKickZ: 0,
    lastFirePerfMs: 0,
    muzzleFlashTimer: 0,
    weaponSwitchAnimTimer: 0,
    inspectTimer: 0,
    isWeaponHolstered: false,
    lastShiftPressMs: 0,
    lastWPressMs: 0,
    lastWReleaseMs: 0,
    doubleTapSprintActive: false,
    walkBobPhase: 0,
    killFeed: [] as KillFeedEntry[],
    scoreboardOpen: false,
    serverPlayers: [] as PlayerSnapshotState[],
    trainingBots: [] as TrainingBotState[],
    keysHeld: new Set<string>(),
    mouseDown: false,
    rightMouseDown: false,
    justPressedJump: false,
    justPressedSlide: false,
    justPressedFire: false,
    pointerLocked: false,
    physAccumSec: 0,
    prevPosition: { x: 0, y: 0, z: -32 },
    predictionErrorOffset: { x: 0, y: 0, z: 0 },
    predictionErrorDist: 0,
    simStepMs: 0.12,
    aimState: 'normal' as ReticleAimState,
    aimHeadshot: false,
    aimDistance: 0,
    aimTargetId: null as string | null,
    lastShotStatus: 'READY',
    fps: 60,
    frameTimeMs: 16.6,
    maxFrameTimeMs: 16.6,
  });
  if (typeof window !== 'undefined') {
    (window as unknown as { __ozSim?: typeof simRef.current }).__ozSim = simRef.current;
  }

  // Helper to initialize / reset training range bots
  const resetTrainingBots = useCallback(() => {
    const maxHp = customRulesRef.current.maxHealth || 100;
    const botLoadoutPairs: Array<[WeaponId, WeaponId]> = [
      ['ak47', 'm1014'],
      ['m4a1', 'mp40_smg'],
      ['scar', 'spas12'],
      ['awm', 'groza'],
      ['ump', 'm1887'],
      ['famas', 'desert_eagle'],
    ];
    simRef.current.trainingBots = TRAINING_TARGETS.map((def, idx) => {
      const [primaryId, secondaryId] = botLoadoutPairs[idx % botLoadoutPairs.length];
      const magCap = Math.min(8, WEAPONS[primaryId]?.magazineSize || 6);
      return {
        id: def.id,
        name: def.name,
        archetype: def.archetype,
        basePosition: { ...def.basePosition },
        patrolAmplitude: { ...def.patrolAmplitude },
        patrolSpeed: def.patrolSpeed,
        position: { ...def.basePosition },
        yaw: 0,
        pitch: 0,
        stance: StanceState.STANDING,
        health: maxHp,
        maxHealth: maxHp,
        alive: true,
        respawnAtMs: 0,
        phase: Math.random() * Math.PI * 2,
        windupTimer: 0,
        attackCooldown: 0.9 + (idx % 3) * 0.45,
        weaponId: primaryId,
        secondaryWeaponId: secondaryId,
        ammo: magCap,
        maxAmmo: magCap,
        isReloading: false,
        reloadRemainingSec: 0,
        isAds: idx % 2 === 0,
        switchCooldownSec: 6.5 + (idx % 4) * 2.2,
      };
    });
  }, []);

  const requestPointerLock = useCallback(() => {
    if (activeSchemeRef.current === 'touch') return;
    if (liveArmoryOpenRef.current) return;
    const mount = canvasMountRef.current;
    if (!mount) return;
    const canvas = mount.querySelector('canvas');
    if (canvas && canvas.requestPointerLock) {
      try {
        const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Ignore pointer lock rejection in automated/iframe browsers
      }
    }
  }, []);

  const openLiveArmory = useCallback(() => {
    const sim = simRef.current;
    if (
      sim.mode === GameMode.GUN_GAME ||
      sim.mode === GameMode.SNIPER_ARENA ||
      sim.mode === GameMode.SHOTGUN_ARENA
    ) {
      return;
    }
    sim.keysHeld.clear();
    sim.mouseDown = false;
    sim.rightMouseDown = false;
    sim.justPressedFire = false;
    sim.justPressedJump = false;
    sim.justPressedSlide = false;
    sim.doubleTapSprintActive = false;
    sim.kinematic.isAds = false;
    sim.kinematic.isSprinting = false;
    sim.kinematic.velocity.x = 0;
    sim.kinematic.velocity.z = 0;
    sim.pointerLocked = false;
    SharedTouchInput.clearAll();
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // ignore
    }
    liveArmoryOpenRef.current = true;
    setLiveArmoryOpen(true);
    if (sim.mode === GameMode.TRAINING) {
      shellStateRef.current = 'paused';
      setShellState('paused');
    }
    setHud((prev) => ({
      ...prev,
      pointerLocked: false,
      isAds: false,
      speed: 0,
    }));
  }, []);

  const closeLiveArmory = useCallback(
    (resumeToGameplay: boolean = true) => {
      const sim = simRef.current;
      sim.keysHeld.clear();
      sim.mouseDown = false;
      sim.rightMouseDown = false;
      sim.justPressedFire = false;
      sim.justPressedJump = false;
      sim.justPressedSlide = false;
      sim.doubleTapSprintActive = false;
      SharedTouchInput.clearAll();
      liveArmoryOpenRef.current = false;
      setLiveArmoryOpen(false);
      if (resumeToGameplay) {
        for (const bot of sim.trainingBots) {
          bot.windupTimer = 0;
          bot.attackCooldown = Math.max(bot.attackCooldown, 1.15);
        }
        shellStateRef.current = 'playing';
        setShellState('playing');
        requestPointerLock();
      } else if (sim.mode === GameMode.TRAINING) {
        shellStateRef.current = 'paused';
        setShellState('paused');
      }
    },
    [requestPointerLock]
  );

  const mpSpawnTimerRef = useRef<number | null>(null);

  const startTrainingRange = useCallback(() => {
    if (mpSpawnTimerRef.current !== null) {
      window.clearTimeout(mpSpawnTimerRef.current);
      mpSpawnTimerRef.current = null;
    }
    // Leave any active multiplayer room so server snapshots never conflict with Training Range
    netRef.current?.leaveRoom();
    SharedTouchInput.clearAll();
    const sim = simRef.current;
    const rules = { ...customRulesRef.current };
    const mapDef = getMapById(selectedMapIdRef.current);
    const validWeaponId: WeaponId = WEAPONS[selectedWeaponRef.current]
      ? selectedWeaponRef.current
      : 'assault_rifle';
    sim.mode = GameMode.TRAINING;
    sim.roomId = 'TRAINING-RANGE';
    sim.mapId = mapDef.id;
    sim.rules = rules;
    sim.kinematic = createInitialKinematicState({
      x: 0,
      y: 0,
      z: -32,
      yaw: Math.PI,
    });
    sim.prevPosition = { ...sim.kinematic.position };
    sim.predictionErrorOffset = { x: 0, y: 0, z: 0 };
    sim.predictionErrorDist = 0;
    sim.physAccumSec = 0;
    sim.weaponState = createInitialWeaponState(validWeaponId);
    sim.weaponSwitchAnimTimer = 0;
    sim.inspectTimer = 0;
    sim.recoilPitchOffset = 0;
    sim.recoilYawOffset = 0;
    sim.weaponKickZ = 0;
    sim.lastFirePerfMs = 0;
    sim.cameraTrauma = 0;
    sim.hitstopTimer = 0;
    sim.health = rules.maxHealth;
    sim.ghostHealth = rules.maxHealth;
    sim.maxHealth = rules.maxHealth;
    sim.alive = true;
    sim.kills = 0;
    sim.deaths = 0;
    sim.score = 0;
    sim.gunGameTier = 0;
    sim.shotsFired = 0;
    sim.shotsHit = 0;
    sim.pelletsFired = 0;
    sim.pelletsHit = 0;
    sim.headshotKills = 0;
    sim.currentStreak = 0;
    sim.damageDealt = 0;
    sim.trainingDrill = 'free';
    sim.drillTimeLeftSec = 0;
    sim.drillScore = 0;
    sim.matchStartMs = Date.now();
    sim.timeRemainingSec = 600;
    sim.killFeed = [];
    sim.hardpoint = null;
    sim.rewardNotifications = [];
    sim.teamNameplates = [];
    sim.trainingSessionId = null;
    sim.trainingSpawnSeq += 1;
    sim.keysHeld.clear();
    sim.mouseDown = false;
    sim.rightMouseDown = false;
    resetTrainingBots();
    // Phase A: Register an authoritative Training Range session on the backend
    if (settingsRef.current.sessionToken) {
      fetch('/api/economy/training/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settingsRef.current.sessionToken}`,
        },
        body: JSON.stringify({ mapId: mapDef.id }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok && typeof d.sessionId === 'string') {
            simRef.current.trainingSessionId = d.sessionId;
          }
        })
        .catch(() => {});
    }
    setErrorBanner(null);
    setMatchEndedData(null);
    setBootComplete(true);
    const liveMetrics = readLiveViewportMetrics();
    if (liveMetrics.isPortraitMobile) {
      setIsPortraitMobile(true);
      setPortraitDismissed(false);
    }
    const isMobileEntry =
      liveMetrics.isMobileViewport ||
      activeSchemeRef.current === 'touch' ||
      settingsRef.current.touch.displayMode === 'always';
    if (isMobileEntry) {
      void requestMobileFullscreenLandscape(false);
    }
    const urlForce3p =
      typeof window !== 'undefined' &&
      ['3p', 'third'].includes(new URLSearchParams(window.location.search).get('camera') || '');
    const initialCamMode: '1p' | '3p' = urlForce3p ? '3p' : '1p';
    cameraPerspectiveRef.current = initialCamMode;
    setCameraPerspective(initialCamMode);
    setShellState('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (!isMobileEntry) {
      requestPointerLock();
    }
  }, [resetTrainingBots, requestPointerLock]);

  const startMultiplayerMode = useCallback(
    (
      mode: GameMode,
      targetRoomId?: string,
      options?: {
        skipRoomJoin?: boolean;
        mapIdOverride?: string;
        botDifficulty?: CustomMatchRules['botDifficulty'];
      }
    ) => {
      if (mpSpawnTimerRef.current !== null) {
        window.clearTimeout(mpSpawnTimerRef.current);
        mpSpawnTimerRef.current = null;
      }
      const sim = simRef.current;
      const defaultRoomByMode: Record<GameMode, string> = {
        [GameMode.FFA]: 'ZERO-FFA1',
        [GameMode.TDM]: 'ZERO-TDM1',
        [GameMode.GUN_GAME]: 'ZERO-GG01',
        [GameMode.HARDPOINT]: 'ZERO-HP01',
        [GameMode.SNIPER_ARENA]: 'ZERO-SNP1',
        [GameMode.SHOTGUN_ARENA]: 'ZERO-SG01',
        [GameMode.TRAINING]: 'TRAINING-RANGE',
      };
      const roomId = targetRoomId || defaultRoomByMode[mode] || 'ZERO-FFA1';
      const fallbackWeapon: WeaponId = WEAPONS[selectedWeaponRef.current]
        ? selectedWeaponRef.current
        : 'assault_rifle';
      if (mode === GameMode.GUN_GAME) {
        sim.gunGameSequence = generateRandomizedGunGameSequence();
        sim.gunGameTotalStages = 18;
        sim.gunGameNextWeaponId = getNextGunGameWeapon(sim.gunGameSequence, 1);
        sim.gunGamePromotionUntilMs = 0;
      }
      const initialWeapon: WeaponId =
        mode === GameMode.SNIPER_ARENA
          ? WEAPONS[fallbackWeapon]?.category === 'Sniper'
            ? fallbackWeapon
            : 'sniper_rifle'
          : mode === GameMode.SHOTGUN_ARENA
          ? WEAPONS[fallbackWeapon]?.category === 'Shotgun'
            ? fallbackWeapon
            : 'shotgun'
          : mode === GameMode.GUN_GAME
          ? getNextGunGameWeapon(sim.gunGameSequence, 0)
          : fallbackWeapon;

      const curMapId = options?.mapIdOverride || selectedMapIdRef.current;
      if (options?.mapIdOverride && options.mapIdOverride !== selectedMapIdRef.current) {
        selectedMapIdRef.current = options.mapIdOverride;
        setSelectedMapId(options.mapIdOverride);
      }
      const mapDef = getMapById(curMapId);
      const sp = mapDef.spawns[0] || { x: -7, y: 0, z: -48, yaw: Math.PI };

      sim.mode = mode;
      sim.roomId = roomId;
      sim.mapId = mapDef.id;
      sim.rules = {
        ...customRulesRef.current,
        ...(options?.botDifficulty ? { botDifficulty: options.botDifficulty } : {}),
      };
      sim.kinematic = createInitialKinematicState({
        x: sp.x,
        y: sp.y,
        z: sp.z,
        yaw: sp.yaw,
      });
      sim.prevPosition = { ...sim.kinematic.position };
      sim.predictionErrorOffset = { x: 0, y: 0, z: 0 };
      sim.predictionErrorDist = 0;
      sim.physAccumSec = 0;
      sim.weaponState = createInitialWeaponState(initialWeapon);
      sim.weaponSwitchAnimTimer = 0;
      sim.inspectTimer = 0;
      sim.recoilPitchOffset = 0;
      sim.recoilYawOffset = 0;
      sim.weaponKickZ = 0;
      sim.cameraTrauma = 0;
      sim.hitstopTimer = 0;
      sim.health = sim.rules.maxHealth;
      sim.ghostHealth = sim.rules.maxHealth;
      sim.maxHealth = sim.rules.maxHealth;
      sim.alive = true;
      sim.kills = 0;
      sim.deaths = 0;
      sim.score = 0;
      sim.gunGameTier = 0;
      sim.shotsFired = 0;
      sim.shotsHit = 0;
      sim.pendingInputs = [];
      sim.keysHeld.clear();
      sim.mouseDown = false;
      sim.rightMouseDown = false;

      // Join room only when not already placed into an allocated matchmaking or dedicated bot room
      if (!options?.skipRoomJoin) {
        if (!targetRoomId && (mode === GameMode.SNIPER_ARENA || mode === GameMode.SHOTGUN_ARENA)) {
          netRef.current?.createRoom({
            name: mode === GameMode.SNIPER_ARENA ? 'Sniper Arena Official' : 'Shotgun Breacher Official',
            mode,
            mapId: curMapId,
            playerName: settingsRef.current.playerName,
            sessionToken: settingsRef.current.sessionToken,
            weaponId: initialWeapon,
            characterSkin: profileRef.current.equipped?.character_skin || 'char_vanguard_default',
            weaponSkin: ProgressionManager.getEffectiveSkinForWeapon(profileRef.current, initialWeapon),
            fragLimit: 20,
            customRules: sim.rules,
          });
        } else {
          netRef.current?.joinRoom(
            roomId,
            settingsRef.current.playerName,
            initialWeapon,
            curMapId,
            settingsRef.current.sessionToken,
            profileRef.current.equipped?.character_skin || 'char_vanguard_default',
            ProgressionManager.getEffectiveSkinForWeapon(profileRef.current, initialWeapon)
          );
        }
      }

      setErrorBanner(null);
      setMatchEndedData(null);
      setBootComplete(true);
      setMatchmakingOpen(false);
      AudioManager.playMatchLaunch();
      HapticsManager.trigger('match_start', settingsRef.current);

      const liveMetrics = readLiveViewportMetrics();
      if (liveMetrics.isPortraitMobile) {
        setIsPortraitMobile(true);
        setPortraitDismissed(false);
      }
      const isMobileEntry =
        liveMetrics.isMobileViewport ||
        activeSchemeRef.current === 'touch' ||
        settingsRef.current.touch.displayMode === 'always';
      if (isMobileEntry) {
        void requestMobileFullscreenLandscape(false);
      }
      setShellState('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      if (!isMobileEntry) {
        requestPointerLock();
      }
    },
    [requestPointerLock]
  );

  const clearLoadingTimers = useCallback(() => {
    if (loadingStallTimerRef.current !== null) {
      window.clearTimeout(loadingStallTimerRef.current);
      loadingStallTimerRef.current = null;
    }
    pendingNetworkLoadResolveRef.current = null;
  }, []);

  const abortMatchLoading = useCallback(() => {
    loadingRunIdRef.current += 1;
    clearLoadingTimers();
    activeLoadingMatchIdRef.current = null;
    setLoadingContext(null);
    setLoadingMilestones([]);
    setLoadingStalledMsg(null);
    netRef.current?.cancelMatchmakingQueue('aborted_loading');
    netRef.current?.leaveRoom();
    setCurrentLobby(null);
    setMmSnapshot(null);
    setMatchmakingOpen(false);
    setShellState('title');
  }, [clearLoadingTimers]);

  const runRealMatchLoadingPipeline = useCallback(
    async (
      ctx: MatchLoadingContext,
      opts: {
        liveMatchId?: string;
        botDifficulty?: CustomMatchRules['botDifficulty'];
      }
    ) => {
      const runId = ++loadingRunIdRef.current;
      clearLoadingTimers();
      setLoadingStalledMsg(null);
      setLoadingContext(ctx);
      setMatchmakingOpen(false);

      const initialMilestones: LoadingMilestone[] = [
        { id: 'session', label: 'Session Verified', status: 'active' },
        {
          id: 'server',
          label: ctx.kind === 'bot' ? 'Bot Room Ready' : 'Server Allocated',
          status: 'pending',
        },
        { id: 'map', label: 'Arena Geometry', status: 'pending' },
        { id: 'assets', label: 'Loadout & Rig', status: 'pending' },
        { id: 'network', label: 'Network Synced', status: 'pending' },
        { id: 'ready', label: 'Gameplay Ready', status: 'pending' },
      ];
      setLoadingMilestones(initialMilestones);

      const updateStep = (id: string, status: LoadingMilestone['status']) => {
        if (loadingRunIdRef.current !== runId) return;
        setLoadingMilestones((prev) =>
          prev.map((m) => (m.id === id ? { ...m, status } : m))
        );
      };

      const nextFrame = () =>
        new Promise<void>((resolve) => {
          window.requestAnimationFrame(() => resolve());
        });

      const pauseMs = (ms: number) =>
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, ms);
        });

      loadingStallTimerRef.current = window.setTimeout(() => {
        if (loadingRunIdRef.current === runId) {
          setLoadingStalledMsg(
            'Initialization is taking longer than expected. You can wait for the server or safely return to the Lobby.'
          );
        }
      }, 10000);

      try {
        // 1. Session validation
        if (!netRef.current?.connected) {
          updateStep('session', 'error');
          setLoadingStalledMsg(
            'Connection to the multiplayer server was interrupted while preparing the match.'
          );
          return;
        }
        await nextFrame();
        if (loadingRunIdRef.current !== runId) return;
        updateStep('session', 'done');

        // 2. Match server / room allocation verification
        updateStep('server', 'active');
        selectedMapIdRef.current = ctx.mapId;
        setSelectedMapId(ctx.mapId);
        simRef.current.mapId = ctx.mapId;
        simRef.current.mode = ctx.mode;
        simRef.current.roomId = ctx.roomId;
        simRef.current.teamNames = { ...ctx.teamNames };
        await nextFrame();
        if (loadingRunIdRef.current !== runId) return;
        updateStep('server', 'done');

        // 3. Genuine 3D Arena build for the authoritative assigned map
        updateStep('map', 'active');
        await nextFrame();
        if (loadingRunIdRef.current !== runId) return;
        preloadArenaForMapRef.current?.(ctx.mapId);
        await nextFrame();
        if (loadingRunIdRef.current !== runId) return;
        updateStep('map', 'done');

        // 4. Weapons & Operator Rig preload slice
        updateStep('assets', 'active');
        AssetStreamingManager.drainTasksWithinBudget(14);
        await nextFrame();
        if (loadingRunIdRef.current !== runId) return;
        updateStep('assets', 'done');

        // 5. Authoritative network handshake / room synchronization
        updateStep('network', 'active');
        if (opts.liveMatchId) {
          await new Promise<void>((resolve) => {
            let settled = false;
            const finish = () => {
              if (settled) return;
              settled = true;
              if (pendingNetworkLoadResolveRef.current === finish) {
                pendingNetworkLoadResolveRef.current = null;
              }
              resolve();
            };
            pendingNetworkLoadResolveRef.current = finish;
            netRef.current?.notifyMatchmakingClientLoaded(opts.liveMatchId!);
            // Fallback safeguard if server snapshot already arrived synchronously
            window.setTimeout(finish, 900);
          });
        } else {
          // Dedicated bot room was already joined by BOT_MATCH_LAUNCH; confirm snapshot/frame
          await pauseMs(220);
        }
        if (loadingRunIdRef.current !== runId) return;
        updateStep('network', 'done');

        // 6. Final ready reveal (brief legible confirmation before unlocking camera)
        updateStep('ready', 'active');
        await pauseMs(280);
        if (loadingRunIdRef.current !== runId) return;
        updateStep('ready', 'done');
        await pauseMs(180);
        if (loadingRunIdRef.current !== runId) return;

        clearLoadingTimers();
        activeLoadingMatchIdRef.current = null;
        setLoadingContext(null);
        setLoadingMilestones([]);
        setLoadingStalledMsg(null);
        startMultiplayerMode(ctx.mode, ctx.roomId, {
          skipRoomJoin: true,
          mapIdOverride: ctx.mapId,
          botDifficulty: opts.botDifficulty,
        });
      } catch {
        if (loadingRunIdRef.current === runId) {
          setLoadingStalledMsg(
            'Unable to finish loading match assets. Please return to the Lobby and retry.'
          );
        }
      }
    },
    [clearLoadingTimers, startMultiplayerMode]
  );

  const beginLiveMatchLoading = useCallback(
    (snapshot: MatchmakingSessionSnapshot) => {
      if (!snapshot.matchId || !snapshot.roomId || !snapshot.assignedMapId) return;
      if (activeLoadingMatchIdRef.current === snapshot.matchId) return;
      activeLoadingMatchIdRef.current = snapshot.matchId;

      const mapProfile = MATCHMAKING_MAP_PROFILES[snapshot.assignedMapId];
      const ctx: MatchLoadingContext = {
        kind: 'live',
        roomId: snapshot.roomId,
        matchId: snapshot.matchId,
        mode: snapshot.mode,
        mapId: snapshot.assignedMapId,
        mapName: mapProfile?.name || getMapById(snapshot.assignedMapId).name,
        teamNames: snapshot.teamNames || { alpha: 'TEAM ALPHA', omega: 'TEAM OMEGA' },
        roster: snapshot.roster.map((entry) => ({
          id: entry.socketId,
          displayName: entry.displayName,
          team: entry.team,
          operatorId: entry.operatorId,
          isBot: false,
          level: entry.level,
        })),
      };
      void runRealMatchLoadingPipeline(ctx, { liveMatchId: snapshot.matchId });
    },
    [runRealMatchLoadingPipeline]
  );

  const beginBotMatchLoading = useCallback(
    (payload: BotMatchReadyPayload) => {
      const matchKey = `bot_${payload.roomId}`;
      if (activeLoadingMatchIdRef.current === matchKey) return;
      activeLoadingMatchIdRef.current = matchKey;

      const mapProfile = MATCHMAKING_MAP_PROFILES[payload.mapId];
      const ctx: MatchLoadingContext = {
        kind: 'bot',
        roomId: payload.roomId,
        mode: payload.mode,
        mapId: payload.mapId,
        mapName: payload.mapName || mapProfile?.name || getMapById(payload.mapId).name,
        teamNames: payload.teamNames || { alpha: 'TEAM ALPHA', omega: 'TEAM OMEGA' },
        roster: payload.roster.map((p) => ({
          id: p.id,
          displayName: p.displayName,
          team: p.team,
          operatorId: p.operatorId || 'char_vanguard_default',
          isBot: Boolean(p.isBot),
          level: p.level,
        })),
        botDifficulty: payload.botDifficulty,
      };
      void runRealMatchLoadingPipeline(ctx, { botDifficulty: payload.botDifficulty });
    },
    [runRealMatchLoadingPipeline]
  );

  const openMatchmakingFlow = useCallback(
    (mode: GameMode, step: MatchmakingFlowStep = 'online_hub') => {
      const safeMode = mode === GameMode.TRAINING ? GameMode.TDM : mode;
      setMatchmakingInitialMode(safeMode);
      setMatchmakingInitialStep(step);
      setMmError(null);
      setMatchmakingOpen(true);
      AudioManager.playMatchmakingOpen();
      netRef.current?.requestMatchmakingStatus();
    },
    []
  );

  // Initialize Training bots if autostarted
  useEffect(() => {
    resetTrainingBots();
  }, [resetTrainingBots]);

  // Connect Socket.IO client once
  useEffect(() => {
    const net = new NetworkClient();
    netRef.current = net;

    net.connect({
      onConnectionChange: (isConn) => {
        setConnected(isConn);
        if (isConn) {
          net.requestMatchmakingStatus();
        }
      },
      onWelcome: (data) => {
        setRooms(data.rooms || []);
        if (settingsRef.current.sessionToken) {
          net.syncIdentity(
            settingsRef.current.sessionToken,
            settingsRef.current.playerName,
            profileRef.current.equipped?.character_skin || 'char_vanguard_default',
            ProgressionManager.getEffectiveSkinForWeapon(profileRef.current, selectedWeaponRef.current)
          );
          net.requestEconomySync(settingsRef.current.sessionToken, profileRef.current.xp);
          // Re-sync authoritative party & matchmaking state immediately after connect/reconnect
          net.requestPartyState(settingsRef.current.sessionToken);
          net.requestReconnectSync(settingsRef.current.sessionToken);
        } else {
          net.requestMatchmakingStatus();
        }
      },
      onMatchmakingState: (snapshot) => {
        const ticketKey = snapshot.matchId || snapshot.queueId || 'idle';
        const snapVersion = typeof snapshot.version === 'number' ? snapshot.version : 0;
        const prevSync = lastMmSyncRef.current;
        if (
          prevSync &&
          ticketKey !== 'idle' &&
          prevSync.ticketKey === ticketKey &&
          snapVersion > 0 &&
          snapVersion < prevSync.version
        ) {
          // Ignore stale out-of-order snapshot so newer matchmaking state never regresses
          return;
        }
        lastMmSyncRef.current = { ticketKey, version: snapVersion };
        setMmSnapshot(snapshot);

        // BUG 2 FIX: Synchronize ALL party members automatically into the Full-Screen Waiting Experience
        const isActiveWaitingPhase =
          snapshot.phase === MatchmakingPhase.QUEUE_REQUESTED ||
          snapshot.phase === MatchmakingPhase.SEARCHING ||
          snapshot.phase === MatchmakingPhase.PLAYER_FOUND ||
          snapshot.phase === MatchmakingPhase.MATCH_FORMING ||
          snapshot.phase === MatchmakingPhase.TEAM_BALANCING ||
          snapshot.phase === MatchmakingPhase.SERVER_ALLOCATING ||
          snapshot.phase === MatchmakingPhase.MATCH_READY;

        if (isActiveWaitingPhase && shellStateRef.current === 'title' && !loadingContextRef.current) {
          setActiveMenuPanel('none');
          setMatchmakingInitialStep('online_hub');
          setMatchmakingOpen(true);
        }

        if (
          typeof snapshot.countdownSec === 'number' &&
          snapshot.countdownSec > 0 &&
          snapshot.countdownSec !== lastCountdownSecRef.current
        ) {
          lastCountdownSecRef.current = snapshot.countdownSec;
          AudioManager.playCountdownTick();
        } else if (typeof snapshot.countdownSec !== 'number') {
          lastCountdownSecRef.current = null;
        }
        if (snapshot.phase === MatchmakingPhase.LOADING && snapshot.roomId) {
          beginLiveMatchLoading(snapshot);
        } else if (snapshot.phase === MatchmakingPhase.IN_MATCH) {
          pendingNetworkLoadResolveRef.current?.();
        } else if (
          snapshot.phase === MatchmakingPhase.CANCELLED ||
          snapshot.phase === MatchmakingPhase.IDLE
        ) {
          activeLoadingMatchIdRef.current = null;
          lastMmSyncRef.current = null;
        }
      },
      onMatchmakingPlayerFound: () => {
        AudioManager.playPlayerFound();
      },
      onMatchmakingTeamsAssigned: () => {
        AudioManager.playTeamFormed();
      },
      onMatchmakingAllocated: () => {
        AudioManager.playMatchConfirmed();
      },
      onMatchmakingCancelled: () => {
        lastCountdownSecRef.current = null;
        activeLoadingMatchIdRef.current = null;
        lastMmSyncRef.current = null;
      },
      onMatchmakingError: (err) => {
        setMmError(err);
      },
      onMatchmakingProposalOffer: () => {
        AudioManager.playPlayerFound();
      },
      onBotMatchReady: (payload) => {
        AudioManager.playMatchConfirmed();
        beginBotMatchLoading(payload);
      },
      onEconomyStateUpdate: (wallet) => {
        setProfile((prev) => ProgressionManager.syncFromServerWallet(prev, wallet));
      },
      onCombatEliminationReward: (payload: CombatEliminationRewardPayload) => {
        if (!payload?.eventId) return;
        const seen = processedElimRewardIdsRef.current;
        if (seen.has(payload.eventId)) return;
        seen.add(payload.eventId);
        if (seen.size > 300) {
          const oldest = seen.values().next().value;
          if (oldest !== undefined) seen.delete(oldest);
        }
        const sim = simRef.current;
        const slot = sim.weaponState.slots[payload.weaponId];
        if (slot) {
          slot.reserve = payload.newReserve;
        }
        sim.combatCallout = {
          id: payload.eventId,
          isHeadshot: Boolean(payload.isHeadshot),
          victimName: payload.victimName || '',
          ammoGranted: payload.ammoGranted,
          ammoFull: Boolean(payload.ammoFull),
          expiresAtMs: Date.now() + 1900,
        };
        if (payload.isHeadshot) {
          AudioManager.playHeadshotElimination();
        }
        AudioManager.playAmmoReward(Boolean(payload.ammoFull));

        // Phase A: Server-Authoritative In-Match Reward Notifications
        if (payload.economyReward) {
          const er = payload.economyReward;
          const nowTs = Date.now();
          const nextToasts: InMatchRewardNotification[] = [];
          if (er.dailyLimitReached) {
            nextToasts.push({
              id: `rew_cap_${payload.eventId}`,
              kind: 'daily_limit',
              title: 'DAILY MATCH CAP REACHED',
              subtitle: 'Live PvP rewards remain active',
              coinsDelta: 0,
              diamondsDelta: 0,
              createdAtMs: nowTs,
              expiresAtMs: nowTs + 3000,
            });
          } else {
            if (er.baseCoins > 0) {
              nextToasts.push({
                id: `rew_base_${payload.eventId}`,
                kind: er.isExpert ? 'expert_elim' : 'elimination',
                title: er.isExpert ? 'EXPERT ELIMINATION' : 'ELIMINATION REWARD',
                subtitle: payload.victimName || undefined,
                coinsDelta: er.baseCoins,
                diamondsDelta: 0,
                createdAtMs: nowTs,
                expiresAtMs: nowTs + 2600,
              });
            }
            if (er.bonusType === 'rare_diamonds' && er.bonusDiamonds > 0) {
              nextToasts.push({
                id: `rew_dia_${payload.eventId}`,
                kind: 'rare_diamonds',
                title: 'RARE DIAMOND DROP!',
                subtitle: er.isExpert ? 'EXPERT HEADSHOT BONUS' : 'HEADSHOT BONUS',
                coinsDelta: 0,
                diamondsDelta: er.bonusDiamonds,
                createdAtMs: nowTs,
                expiresAtMs: nowTs + 3600,
              });
            } else if (er.bonusType === 'bonus_coins' && er.bonusCoins > 0) {
              nextToasts.push({
                id: `rew_hbc_${payload.eventId}`,
                kind: 'bonus_coins',
                title: 'HEADSHOT BONUS REWARD',
                subtitle: er.isExpert ? 'EXPERT PRECISION' : 'CONFIRMED HEADSHOT',
                coinsDelta: er.bonusCoins,
                diamondsDelta: 0,
                createdAtMs: nowTs,
                expiresAtMs: nowTs + 2900,
              });
            }
            if (typeof er.streak === 'number' && er.streak >= 3 && er.streak % 3 === 0) {
              nextToasts.push({
                id: `rew_stk_${payload.eventId}`,
                kind: 'streak',
                title: `${er.streak}x STREAK BONUS`,
                coinsDelta: 0,
                diamondsDelta: 0,
                createdAtMs: nowTs,
                expiresAtMs: nowTs + 2400,
              });
            }
          }
          if (nextToasts.length > 0) {
            sim.rewardNotifications = [
              ...sim.rewardNotifications.filter((n) => n.expiresAtMs > nowTs),
              ...nextToasts,
            ].slice(-4);
          }
        }
      },
      onGiftReceived: (gift: PersonalizedGiftRealtimePayload) => {
        if (!gift?.giftId) return;
        setRealtimeGiftQueue((prev) =>
          prev.some((g) => g.giftId === gift.giftId) ? prev : [...prev, gift]
        );
      },
      onRoomList: (list) => {
        setRooms(list || []);
      },
      onLobbyUpdated: (lobby) => {
        setCurrentLobby(lobby);
        if (lobby.teamNames) {
          simRef.current.teamNames = { ...lobby.teamNames };
        }
        if (lobby.customRules) {
          simRef.current.rules = { ...lobby.customRules };
          simRef.current.maxHealth = lobby.customRules.maxHealth;
        }
        net.requestRoomList();
      },
      onMatchState: (data) => {
        if (loadingContextRef.current || activeLoadingMatchIdRef.current) {
          if (data.matchState === 'PLAYING') {
            pendingNetworkLoadResolveRef.current?.();
          }
          return;
        }
        if (data.matchState === 'PLAYING' && shellStateRef.current === 'title') {
          if (data.mapId) {
            setSelectedMapId(data.mapId);
            selectedMapIdRef.current = data.mapId;
          }
          HapticsManager.trigger('match_start', settingsRef.current);
          startMultiplayerMode(data.mode || GameMode.FFA, data.roomId);
        }
      },
      onError: (err) => {
        setErrorBanner(`${err.code}: ${err.message}`);
      },
      onWeaponState: (wState) => {
        const sim = simRef.current;
        const weaponChanged = sim.weaponState.currentWeaponId !== wState.weaponId;
        sim.weaponState.currentWeaponId = wState.weaponId;
        sim.weaponState.slots[wState.weaponId] = {
          ammo: wState.ammo,
          reserve: wState.reserveAmmo,
        };
        sim.weaponState.isReloading = wState.isReloading;
        if (typeof wState.gunGameStage === 'number') {
          sim.gunGameTier = wState.gunGameStage;
        }
        if (wState.gunGameNextWeaponId) {
          sim.gunGameNextWeaponId = wState.gunGameNextWeaponId;
        }
        if (weaponChanged || wState.promotedWeapon) {
          sim.weaponSwitchAnimTimer = 0.24;
          sim.inspectTimer = 0;
          AudioManager.playWeaponSwitch();
          if (wState.promotedWeapon) {
            sim.gunGamePromotionUntilMs = Date.now() + 2600;
          }
        }
      },
      onHitConfirmed: (hit) => {
        const sim = simRef.current;
        if (hit.blockedByHeadshotsOnly) {
          sim.hitmarkerType = 'blocked';
          sim.hitmarkerTimer = 0.25;
          sim.lastShotStatus = 'HEADSHOTS_ONLY_BLOCKED';
          return;
        }
        sim.shotsHit += 1;
        sim.pelletsHit += hit.pelletHits || 1;
        sim.damageDealt += hit.damageTotal || 0;
        setProfile((prev) => ProgressionManager.recordShot(prev, true));
        if (hit.killed) {
          sim.currentStreak += 1;
          if (hit.headshotCount > 0) sim.headshotKills += 1;
          sim.hitmarkerType = 'kill';
          sim.hitmarkerTimer = 0.28;
          sim.hitstopTimer = 0.045;
          sim.lastShotStatus = 'KILL_CONFIRMED';
          AudioManager.playElimination();
          HapticsManager.trigger('elimination', settingsRef.current);
          HapticsManager.pulseKill(
            settingsRef.current.controller.vibrationEnabled,
            settingsRef.current.controller.vibrationIntensity
          );
          setProfile((prev) =>
            ProgressionManager.recordElimination(
              prev,
              sim.weaponState.currentWeaponId,
              hit.headshotCount > 0,
              sim.kills + 1
            )
          );
        } else if (hit.headshotCount > 0) {
          sim.hitmarkerType = 'headshot';
          sim.hitmarkerTimer = 0.2;
          sim.lastShotStatus = 'HEADSHOT_HIT';
          AudioManager.playHitmarker(true);
        } else {
          sim.hitmarkerType = 'body';
          sim.hitmarkerTimer = 0.16;
          sim.lastShotStatus = 'HIT_CONFIRMED';
          AudioManager.playHitmarker(false);
        }
      },
      onPlayerDamaged: (dmg) => {
        const sim = simRef.current;
        if (dmg.targetId === net.playerId) {
          sim.health = dmg.remainingHealth;
          sim.damageFlashAlpha = 0.55;
          sim.cameraTrauma = Math.min(1.0, sim.cameraTrauma + 0.42);
          const attackerSnap = sim.serverPlayers.find((p) => p.id === dmg.attackerId);
          if (attackerSnap) {
            const nowHitMs = Date.now();
            sim.actorLastShotAtMs.set(attackerSnap.id, nowHitMs);
            sim.gunfireThreatEvents.push({
              id: `dmg_${nowHitMs}_${Math.random().toString(36).slice(2, 6)}`,
              sourcePos: { ...attackerSnap.position },
              shooterId: attackerSnap.id,
              tier: 'damage_hit',
              createdAtMs: nowHitMs,
              expiresAtMs: nowHitMs + 1350,
            });
            if (sim.gunfireThreatEvents.length > 32) {
              sim.gunfireThreatEvents.splice(0, sim.gunfireThreatEvents.length - 32);
            }
          }
          AudioManager.playDamageTaken();
          HapticsManager.trigger('damage_taken', settingsRef.current);
          HapticsManager.pulseDamage(
            settingsRef.current.controller.vibrationEnabled,
            settingsRef.current.controller.vibrationIntensity
          );
        }
      },
      onPlayerDied: (entry) => {
        const sim = simRef.current;
        sim.killFeed = [entry, ...sim.killFeed].slice(0, 6);
        if (entry.victimId === net.playerId) {
          sim.alive = false;
          sim.health = 0;
          sim.currentStreak = 0;
          sim.lastKillerName = entry.killerName;
          sim.lastKillerWeapon = entry.weaponId;
          const respSec =
            sim.rules?.respawnDelaySec || SERVER_CONFIG.RESPAWN_DELAY_SEC;
          sim.respawnAtMs = Date.now() + respSec * 1000;
        }
      },
      onPlayerRespawned: (resp) => {
        const sim = simRef.current;
        if (resp.playerId === net.playerId) {
          sim.kinematic = createInitialKinematicState({
            x: resp.position.x,
            y: resp.position.y,
            z: resp.position.z,
            yaw: resp.yaw,
          });
          sim.prevPosition = { ...sim.kinematic.position };
          sim.predictionErrorOffset = { x: 0, y: 0, z: 0 };
          sim.predictionErrorDist = 0;
          sim.pendingInputs = [];
          WeaponSystem.resetAllAmmo(sim.weaponState);
          sim.health = resp.health;
          sim.ghostHealth = resp.health;
          sim.alive = true;
          sim.respawnAtMs = 0;
        }
      },
      onMatchEnded: (data) => {
        const sim = simRef.current;
        setMatchEndedData(data);
        setShellState('gameover');
        const myStandingIdx = data.standings.findIndex((s) => s.id === net.playerId);
        const myStanding = myStandingIdx >= 0 ? data.standings[myStandingIdx] : undefined;
        const topStanding = data.standings[0];
        let won = false;
        if (data.mode === GameMode.TDM && myStanding) {
          const alphaScore = data.teamScores?.alpha ?? 0;
          const omegaScore = data.teamScores?.omega ?? 0;
          won =
            (myStanding.team === 'alpha' && alphaScore > omegaScore) ||
            (myStanding.team === 'omega' && omegaScore > alphaScore);
        } else {
          won = Boolean(myStanding && topStanding && myStanding.id === topStanding.id);
        }

        const prevProfile = profileRef.current;
        const resolvedMapName = data.mapName || getMapById(data.mapId || sim.mapId).name;
        const updatedProfile = ProgressionManager.recordMatchEnd(prevProfile, {
          mode: data.mode,
          mapName: resolvedMapName,
          won,
          kills: myStanding?.kills ?? sim.kills,
          deaths: myStanding?.deaths ?? sim.deaths,
          headshots: sim.headshotKills,
          shotsFired: sim.shotsFired,
          shotsHit: sim.shotsHit,
          score: myStanding?.score ?? sim.score,
          durationSec: Math.max(10, (Date.now() - sim.matchStartMs) / 1000),
        });

        // Compute mission deltas & newly unlocked cosmetics cleanly
        const missionDeltas: PostMatchMissionDelta[] = [];
        for (const afterCh of updatedProfile.challenges || []) {
          const beforeCh = (prevProfile.challenges || []).find((c) => c.id === afterCh.id);
          const beforeProg = beforeCh?.progress ?? 0;
          if (afterCh.progress > beforeProg || (afterCh.completed && !beforeCh?.completed)) {
            missionDeltas.push({
              id: afterCh.id,
              missionId: afterCh.id,
              title: afterCh.title,
              description: afterCh.description || afterCh.title,
              previousProgress: beforeProg,
              newProgress: afterCh.progress,
              progressBefore: beforeProg,
              progressAfter: afterCh.progress,
              target: afterCh.target,
              completedNow: Boolean(afterCh.completed && !beforeCh?.completed),
              rewardXp: afterCh.rewardXp,
              rewardCredits: afterCh.rewardCredits,
              rewardCoins: afterCh.rewardCredits,
              rewardDiamonds: 0,
            });
          }
        }

        const prevUnlockedSet = new Set(prevProfile.unlockedCosmetics || []);
        const unlockedCosmeticIds = (updatedProfile.unlockedCosmetics || []).filter(
          (id) => !prevUnlockedSet.has(id)
        );

        const localXpGained = Math.max(0, (updatedProfile.xp || 0) - (prevProfile.xp || 0));
        const localCoinsEarned = Math.max(
          0,
          (updatedProfile.credits || 0) - (prevProfile.credits || 0)
        );
        const localDiamondsEarned = Math.max(
          0,
          (updatedProfile.diamonds || 0) - (prevProfile.diamonds || 0)
        );

        const settlement: MatchEndedSettlementSummary = data.settlement || {
          settlementId: `local_${data.roomId}_${Date.now()}`,
          matchId: data.roomId,
          roomId: data.roomId,
          mode: data.mode,
          mapId: data.mapId || sim.mapId,
          mapName: resolvedMapName,
          won,
          placement: myStandingIdx >= 0 ? myStandingIdx + 1 : data.standings.length || 1,
          totalPlayers: data.standings.length || 1,
          kills: myStanding?.kills ?? sim.kills,
          deaths: myStanding?.deaths ?? sim.deaths,
          headshots: sim.headshotKills,
          score: myStanding?.score ?? sim.score,
          accuracy:
            sim.shotsFired > 0 ? Math.min(100, Math.round((sim.shotsHit / sim.shotsFired) * 100)) : 0,
          durationSec: Math.max(10, Math.round((Date.now() - sim.matchStartMs) / 1000)),
          alreadySettled: false,
          xpGained: localXpGained,
          xpBefore: prevProfile.xp || 0,
          xpAfter: updatedProfile.xp || 0,
          levelBefore: prevProfile.level || 1,
          levelAfter: updatedProfile.level || 1,
          coinsEarned: localCoinsEarned,
          coinsBefore: prevProfile.credits || 0,
          coinsAfter: updatedProfile.credits || 0,
          diamondsEarned: localDiamondsEarned,
          diamondsBefore: prevProfile.diamonds || 0,
          diamondsAfter: updatedProfile.diamonds || 0,
          missionsCompleted: missionDeltas,
          unlockedCosmeticIds,
          settledAtMs: Date.now(),
        };

        setProfile(updatedProfile);
        setPostMatchScreenData({
          roomId: data.roomId,
          mode: data.mode,
          mapId: data.mapId || sim.mapId,
          mapName: resolvedMapName,
          winnerLabel: data.winnerLabel,
          teamScores: data.teamScores,
          teamNames: sim.teamNames,
          standings: data.standings,
          localPlayerSocketId: net.playerId || '',
          localPlayerName: settingsRef.current.playerName || 'OPERATIVE',
          won,
          kills: myStanding?.kills ?? sim.kills,
          deaths: myStanding?.deaths ?? sim.deaths,
          headshots: sim.headshotKills,
          shotsFired: sim.shotsFired,
          shotsHit: sim.shotsHit,
          score: myStanding?.score ?? sim.score,
          placement: myStandingIdx >= 0 ? myStandingIdx + 1 : data.standings.length || 1,
          settlement,
          missionDeltas,
          unlockedCosmeticIds:
            settlement.unlockedCosmeticIds && settlement.unlockedCosmeticIds.length > 0
              ? settlement.unlockedCosmeticIds
              : unlockedCosmeticIds,
          equippedWeaponId: selectedWeaponRef.current,
          equippedCharacterSkinId:
            updatedProfile.equipped?.character_skin || 'char_vanguard_default',
        });
      },
      onSocialState: (state) => {
        if (Array.isArray(state?.friends)) {
          setSocialFriends(state.friends);
        }
      },
      onPartyStateUpdate: ({ party, incomingInvites }) => {
        const prev = lastPartySyncRef.current;
        if (party) {
          const nextVer = typeof party.version === 'number' ? party.version : 0;
          if (prev && prev.partyId === party.partyId && nextVer > 0 && nextVer < prev.version) {
            // Monotonic guard: ignore stale out-of-order party snapshot
            return;
          }
          const memberJoined =
            Boolean(prev && prev.partyId === party.partyId && party.members.length > prev.memberCount) ||
            (!prev && party.members.length > 1);
          lastPartySyncRef.current = {
            partyId: party.partyId,
            version: nextVer,
            memberCount: party.members.length,
          };

          // BUG 1 FIX: Synchronize BOTH inviter and invitee into the shared Party Room on invite accept
          if (
            shellStateRef.current === 'title' &&
            !loadingContextRef.current &&
            (party.navigationHint === 'enter_party_room' || memberJoined) &&
            party.partyStatus !== 'searching' &&
            party.partyStatus !== 'match_forming'
          ) {
            setMatchmakingOpen(false);
            setActiveMenuPanel('friends_lobby');
          } else if (
            shellStateRef.current === 'title' &&
            !loadingContextRef.current &&
            (party.navigationHint === 'enter_waiting_screen' ||
              party.partyStatus === 'searching' ||
              party.partyStatus === 'match_forming')
          ) {
            setActiveMenuPanel('none');
            setMatchmakingInitialStep('online_hub');
            setMatchmakingOpen(true);
          }
        } else {
          lastPartySyncRef.current = null;
        }

        setActiveParty(party || null);
        setPartySquadInvites(Array.isArray(incomingInvites) ? incomingInvites : []);
      },
      onPartyInviteReceived: (invite) => {
        setPartySquadInvites((prev) => [
          invite,
          ...prev.filter((i) => i.inviteId !== invite.inviteId),
        ]);
      },
      onPartyChatMessage: (msg) => {
        setActiveParty((prev) => {
          if (!prev || prev.partyId !== msg.partyId) return prev;
          if (prev.chatMessages.some((c) => c.id === msg.id)) return prev;
          return {
            ...prev,
            chatMessages: [...prev.chatMessages, msg].slice(-80),
          };
        });
      },
      onPartyActionError: (err) => {
        if (err?.message) {
          setPartyActionError(err.message);
        }
      },
      onSocialNotification: (evt) => {
        // Never interrupt active live combat with non-essential social toasts
        if (shellStateRef.current === 'playing') return;
        setSocialNotifications((prev) => [evt, ...prev.filter((n) => n.id !== evt.id)].slice(0, 4));
        window.setTimeout(() => {
          setSocialNotifications((prev) => prev.filter((n) => n.id !== evt.id));
        }, 7000);
      },
      onSnapshot: (snap) => {
        const sim = simRef.current;
        if (pendingNetworkLoadResolveRef.current && snap.players?.some((p) => p.id === net.playerId)) {
          pendingNetworkLoadResolveRef.current();
        }
        if (sim.mode === GameMode.TRAINING) return;

        if (snap.mapId && snap.mapId !== sim.mapId) {
          sim.mapId = snap.mapId;
        }
        sim.timeRemainingSec = snap.timeRemainingSec;
        sim.teamScores = snap.teamScores;
        if (snap.teamNames) {
          sim.teamNames = { ...snap.teamNames };
        }
        sim.hardpoint = snap.hardpoint || null;
        sim.serverPlayers = snap.players;

        const me = snap.players.find((p) => p.id === net.playerId);
        if (me) {
          sim.health = me.health;
          sim.maxHealth = me.maxHealth || sim.maxHealth;
          sim.alive = me.alive;
          sim.kills = me.kills;
          sim.deaths = me.deaths;
          sim.score = me.score;
          const nextStage = me.gunGameStage ?? me.gunGameTier ?? 0;
          if (sim.mode === GameMode.GUN_GAME && nextStage > sim.gunGameTier) {
            sim.gunGamePromotionUntilMs = Date.now() + 2600;
          }
          sim.gunGameTier = nextStage;
          if (me.gunGameTotalStages) {
            sim.gunGameTotalStages = me.gunGameTotalStages;
          }
          if (me.gunGameNextWeaponId) {
            sim.gunGameNextWeaponId = me.gunGameNextWeaponId;
          }
          if (me.weaponId && me.weaponId !== sim.weaponState.currentWeaponId) {
            sim.weaponState.currentWeaponId = me.weaponId;
            sim.weaponState.slots[me.weaponId] = {
              ammo: me.ammo,
              reserve: me.reserveAmmo,
            };
            sim.weaponState.isReloading = false;
            sim.weaponSwitchAnimTimer = 0.24;
            AudioManager.playWeaponSwitch();
          }

          // Client-side prediction reconciliation against authoritative server state
          sim.pendingInputs = sim.pendingInputs.filter((inp) => inp.seq > me.lastAckSeq);
          const reconciled = createInitialKinematicState({
            x: me.position.x,
            y: me.position.y,
            z: me.position.z,
            yaw: sim.kinematic.yaw,
          });
          reconciled.velocity = { ...me.velocity };
          reconciled.stance = me.stance;
          reconciled.isGrounded = me.isGrounded;
          reconciled.isSprinting = me.isSprinting;
          reconciled.isAds = me.isAds;
          reconciled.slideTimer = me.slideTimer ?? 0;
          reconciled.slideCooldownTimer = me.slideCooldownTimer ?? 0;
          reconciled.slideDirection = me.slideDirection
            ? { ...me.slideDirection }
            : { ...sim.kinematic.slideDirection };
          reconciled.pitch = sim.kinematic.pitch;

          const activeMap = getMapById(sim.mapId);
          const wMult = WEAPONS[sim.weaponState.currentWeaponId].moveSpeedMultiplier;
          for (const pending of sim.pendingInputs) {
            stepPlayerMovement(reconciled, pending, activeMap, wMult, sim.rules);
          }

          const errDist = Math.hypot(
            reconciled.position.x - sim.kinematic.position.x,
            reconciled.position.y - sim.kinematic.position.y,
            reconciled.position.z - sim.kinematic.position.z
          );
          sim.predictionErrorDist = errDist;

          if (errDist > 12.0) {
            // Hard snap only on major respawn/map-reset (> 12m), preserving client-authoritative look angles
            const curYaw = sim.kinematic.yaw;
            const curPitch = sim.kinematic.pitch;
            sim.kinematic = cloneKinematicState(reconciled);
            sim.kinematic.yaw = curYaw;
            sim.kinematic.pitch = curPitch;
            sim.prevPosition = { ...reconciled.position };
            sim.predictionErrorOffset = { x: 0, y: 0, z: 0 };
          } else if (errDist > 0.22) {
            // Smooth visual error offset: camera stays 100% continuous and glides onto reconciled trajectory
            const curVisualX = sim.kinematic.position.x + sim.predictionErrorOffset.x;
            const curVisualY = sim.kinematic.position.y + sim.predictionErrorOffset.y;
            const curVisualZ = sim.kinematic.position.z + sim.predictionErrorOffset.z;

            sim.kinematic.position = { ...reconciled.position };
            sim.kinematic.velocity = { ...reconciled.velocity };
            sim.kinematic.stance = reconciled.stance;
            sim.kinematic.isGrounded = reconciled.isGrounded;
            sim.kinematic.slideTimer = reconciled.slideTimer;
            sim.kinematic.slideCooldownTimer = reconciled.slideCooldownTimer;
            sim.kinematic.slideDirection = { ...reconciled.slideDirection };
            sim.prevPosition = { ...reconciled.position };

            sim.predictionErrorOffset = {
              x: Math.max(-3.5, Math.min(3.5, curVisualX - reconciled.position.x)),
              y: Math.max(-1.8, Math.min(1.8, curVisualY - reconciled.position.y)),
              z: Math.max(-3.5, Math.min(3.5, curVisualZ - reconciled.position.z)),
            };
          }
        }
      },
    });

    return () => {
      net.disconnect();
    };
  }, []);

  // Main Three.js WebGLRenderer & 60 FPS Simulation Lifecycle (Mounted Once!)
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    if ((window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl === undefined) {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) {
          (window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl = true;
        } else {
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param));
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          (window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl =
            /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        }
      } catch {
        (window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl = true;
      }
    }
    const isSoftwareGl = Boolean(
      (window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl
    );

    AdaptiveGraphicsManager.syncFromSettings(settingsRef.current);
    const initialAdaptiveProfile = AdaptiveGraphicsManager.getActiveProfile();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && initialAdaptiveProfile.antialias,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialAdaptiveProfile.toneMappingExposure;

    const getViewportSize = () => {
      const vv = window.visualViewport;
      const w = Math.max(
        1,
        Math.round(mount.clientWidth || vv?.width || window.innerWidth || 1280)
      );
      const h = Math.max(
        1,
        Math.round(mount.clientHeight || vv?.height || window.innerHeight || 720)
      );
      return { w, h };
    };
    const initViewport = getViewportSize();

    // Probe real WebGL capabilities from the created context & finalize initial profile
    AdaptiveGraphicsManager.initializeWithContext(renderer.getContext(), settingsRef.current);
    const liveInitialProfile = AdaptiveGraphicsManager.getActiveProfile();
    const initialDpr = AdaptiveGraphicsManager.computeEffectivePixelRatio(
      initViewport.w,
      initViewport.h,
      false
    );
    renderer.setPixelRatio(isSoftwareGl ? 1 : initialDpr);
    // Pass updateStyle=false and let .oz-game-canvas fill 100% of the dynamic viewport container
    // so inline CSS pixel heights can NEVER freeze at stale pre-rotation/pre-fullscreen values!
    renderer.domElement.className = 'oz-game-canvas';
    renderer.setSize(initViewport.w, initViewport.h, false);
    renderer.shadowMap.enabled = !isSoftwareGl && liveInitialProfile.shadowsEnabled;
    renderer.shadowMap.type =
      liveInitialProfile.shadowType === 'basic'
        ? THREE.BasicShadowMap
        : liveInitialProfile.shadowType === 'pcf'
          ? THREE.PCFShadowMap
          : THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate =
      renderer.shadowMap.enabled && liveInitialProfile.shadowUpdateIntervalFrames <= 1;

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    let resyncViewportAfterRestore: (() => void) | null = null;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setErrorBanner('WebGL graphics context lost. Attempting automatic restoration...');
    };
    const onContextRestored = () => {
      setErrorBanner(null);
      resyncViewportAfterRestore?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const initialMap = getMapById(simRef.current.mapId);
    const skyBgHex = initialMap.theme?.skyBgHex ?? 0x090d16;
    scene.background = new THREE.Color(skyBgHex);
    scene.fog = new THREE.FogExp2(skyBgHex, initialMap.theme?.fogDensity ?? 0.0115);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      settingsRef.current.fov,
      initViewport.w / initViewport.h,
      0.1,
      2400
    );
    camera.rotation.order = 'YXZ';
    camera.position.set(0, 1.62, -32);
    camera.rotation.set(0, Math.PI, 0, 'YXZ');
    scene.add(camera);

    const viewmodelContainer = new THREE.Group();
    viewmodelContainer.position.set(0.23, -0.155, -0.44);
    viewmodelContainer.rotation.set(0, 0.045, 0);
    viewmodelContainer.scale.setScalar(0.76);
    camera.add(viewmodelContainer);

    // Camera-mounted studio key, rim & soft fill lights so 1P armor filigree, matte gloves, gold knuckles & CNC metal bevels read crisply
    const vmKeyLight = new THREE.DirectionalLight(0xfffbeb, 1.72);
    vmKeyLight.position.set(0.58, 1.18, 0.78);
    camera.add(vmKeyLight);
    const vmRimLight = new THREE.PointLight(0x67e8f9, 1.05, 2.4, 1.45);
    vmRimLight.position.set(-0.38, 0.28, -0.32);
    camera.add(vmRimLight);
    const vmFillLight = new THREE.PointLight(0xe2ecff, 0.55, 2.2, 1.6);
    vmFillLight.position.set(-0.22, -0.14, 0.52);
    camera.add(vmFillLight);

    const disposeWeaponRigResources = (rig: WeaponViewmodelRig) => {
      rig.group.traverse((node) => {
        if ((node as THREE.Mesh).isMesh) {
          const mesh = node as THREE.Mesh;
          if (mesh.geometry && !mesh.geometry.userData?.sharedCached) {
            mesh.geometry.dispose();
          }
        }
      });
    };

    const weaponModels = new Map<WeaponId, WeaponViewmodelRig>();
    const getOrCreateWeaponModel = (id: WeaponId): WeaponViewmodelRig => {
      let existing = weaponModels.get(id);
      if (existing) {
        // Refresh LRU order on access
        weaponModels.delete(id);
        weaponModels.set(id, existing);
        return existing;
      }
      existing = createWeaponModel(id);
      existing.group.visible = false;
      viewmodelContainer.add(existing.group);
      weaponModels.set(id, existing);

      // Evict least-recently-used inactive weapon models when exceeding device VRAM budget
      const maxCached = Math.max(
        3,
        AdaptiveGraphicsManager.getActiveProfile().weaponCacheMaxEntries
      );
      if (weaponModels.size > maxCached) {
        const activeLoadout = new Set(getActiveLoadoutSlots(settingsRef.current));
        const currentActiveId = simRef.current.weaponState.currentWeaponId;
        for (const [cachedId, cachedRig] of weaponModels.entries()) {
          if (weaponModels.size <= maxCached) break;
          if (cachedId === id || cachedId === currentActiveId) continue;
          if (activeLoadout.has(cachedId) && weaponModels.size <= maxCached + 2) continue;
          viewmodelContainer.remove(cachedRig.group);
          disposeWeaponRigResources(cachedRig);
          weaponModels.delete(cachedId);
        }
      }
      return existing;
    };

    const scheduleLoadoutWeaponPreload = () => {
      const slots = getActiveLoadoutSlots(settingsRef.current);
      const currentId = simRef.current.weaponState.currentWeaponId || slots[0] || 'assault_rifle';
      const activeRig = getOrCreateWeaponModel(currentId);
      activeRig.group.visible = true;
      for (const id of slots) {
        if (id === currentId || weaponModels.has(id)) continue;
        AssetStreamingManager.scheduleBackgroundTask(`preload_weapon_${id}`, 'normal', () => {
          if (unmounted || shellStateRef.current === 'title') return;
          if (!weaponModels.has(id)) {
            const rig = getOrCreateWeaponModel(id);
            rig.group.visible = simRef.current.weaponState.currentWeaponId === id;
          }
        });
      }
    };

    const hemiLight = new THREE.HemisphereLight(
      initialMap.theme?.hemiSkyHex ?? 0x38bdf8,
      initialMap.theme?.hemiGroundHex ?? 0x0f172a,
      0.85
    );
    hemiLight.position.set(0, 45, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      initialMap.theme?.keyLightHex ?? 0xfffbeb,
      1.65
    );
    keyLight.position.set(32, 55, 24);
    const initialShadowSize = AdaptiveGraphicsManager.getEffectiveShadowMapSize(false) || 512;
    keyLight.castShadow = !isSoftwareGl && liveInitialProfile.shadowsEnabled;
    keyLight.shadow.mapSize.set(initialShadowSize, initialShadowSize);
    const d = 58;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 130;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    AdaptiveGraphicsManager.applyToMainRenderer(
      renderer,
      keyLight,
      initViewport.w,
      initViewport.h,
      isSoftwareGl
    );

    const rimLight = new THREE.DirectionalLight(
      initialMap.theme?.rimLightHex ?? 0xa855f7,
      0.55
    );
    rimLight.position.set(-35, 28, -32);
    scene.add(rimLight);

    let currentArenaMapId: string | null = null;
    let currentArenaQualityBucket: string | null = null;
    let lastSyncedGraphicsSig = `${settingsRef.current.graphicsQuality}|${settingsRef.current.adaptiveDynamicResolution}|${settingsRef.current.renderScale}|${settingsRef.current.shadowResolution}|${settingsRef.current.shadowsEnabled}|${settingsRef.current.textureQuality}|${settingsRef.current.effectsQuality}|${settingsRef.current.animationQuality}|${settingsRef.current.environmentLod}|${settingsRef.current.particleDensity}|${settingsRef.current.manualProcessorProfile}|${settingsRef.current.customDeviceModelNote}`;
    let arena: ReturnType<typeof ArenaBuilder.buildArena> | null = null;
    let collisionDebug: ReturnType<typeof ArenaBuilder.buildCollisionDebugGroup> | null = null;
    let collisionDebugMapId: string | null = null;
    const effectsPool = new EffectsPool(scene);
    effectsPool.setPerformanceProfile(
      liveInitialProfile.effectsPoolTier,
      AdaptiveGraphicsManager.getParticleBudgetScale()
    );
    const surfaceParticles = new MapSurfaceParticleSystem(
      liveInitialProfile.rank <= 1 || isSoftwareGl
    );
    scene.add(surfaceParticles.group);
    AudioManager.setMaxVoices(liveInitialProfile.maxAudioVoices);

    const ensureCollisionDebugLoaded = (mapId: string) => {
      if (collisionDebug && collisionDebugMapId === mapId) return collisionDebug;
      if (collisionDebug) {
        collisionDebug.dispose();
        scene.remove(collisionDebug.group);
        collisionDebug = null;
      }
      const nextMap = getMapById(mapId);
      collisionDebug = ArenaBuilder.buildCollisionDebugGroup(nextMap);
      collisionDebugMapId = mapId;
      collisionDebug.group.visible = true;
      scene.add(collisionDebug.group);
      return collisionDebug;
    };

    const ensureArenaLoaded = (
      requestedMapId: string,
      qualityBucket: string,
      graphicsQuality: GameSettings['graphicsQuality']
    ) => {
      // Secondary client-side defense-in-depth (server remains authoritative)
      const mapId =
        isDeveloperOnlyMap(requestedMapId) && !isDeveloperMapAccessRef.current
          ? DEFAULT_PUBLIC_FALLBACK_MAP_ID
          : requestedMapId;
      if (arena && currentArenaMapId === mapId && currentArenaQualityBucket === qualityBucket) {
        return;
      }
      const loadStartMs = performance.now();
      const mapChanged = currentArenaMapId !== mapId;
      currentArenaMapId = mapId;
      currentArenaQualityBucket = qualityBucket;
      const nextMap = getMapById(mapId);
      if (arena) {
        arena.dispose();
        arena = null;
      }
      if (mapId === 'cyberia_1999' && isDeveloperMapAccessRef.current) {
        void ArenaBuilder.preloadMapVisuals('cyberia_1999');
      }
      arena = ArenaBuilder.buildArena(scene, renderer, nextMap, graphicsQuality, isSoftwareGl);
      setMapLoadDurationMs(Math.max(1, performance.now() - loadStartMs));
      AssetStreamingManager.acquireAsset({
        id: `arena_${mapId}`,
        category: 'map_arena',
        priority: 'high',
        estimatedBytes: qualityBucket === 'low' ? 14 * 1024 * 1024 : 24 * 1024 * 1024,
        disposalPolicy: 'manual',
        disposeFn: () => {
          if (arena && currentArenaMapId === mapId) {
            arena.dispose();
            arena = null;
            currentArenaMapId = null;
          }
        },
      });
      if (mapChanged) {
        surfaceParticles.clear();
      }
      if (mapChanged && collisionDebug) {
        collisionDebug.dispose();
        scene.remove(collisionDebug.group);
        collisionDebug = null;
        collisionDebugMapId = null;
        if (settingsRef.current.showCollisionDebug) {
          ensureCollisionDebugLoaded(mapId);
        }
      }
      const nextSkyHex = nextMap.theme?.skyBgHex ?? 0x090d16;
      const nextFogHex = nextMap.theme?.fogHex ?? nextSkyHex;
      scene.background = new THREE.Color(nextSkyHex);
      scene.fog = new THREE.FogExp2(nextFogHex, nextMap.theme?.fogDensity ?? 0.0115);
      hemiLight.color.setHex(nextMap.theme?.hemiSkyHex ?? 0x38bdf8);
      hemiLight.groundColor.setHex(nextMap.theme?.hemiGroundHex ?? 0x0f172a);
      keyLight.color.setHex(nextMap.theme?.keyLightHex ?? 0xfffbeb);
      rimLight.color.setHex(nextMap.theme?.rimLightHex ?? 0xa855f7);
      if (mapId === 'dustline_outpost') {
        hemiLight.intensity = 1.08;
        keyLight.intensity = 1.95;
        keyLight.position.set(-42, 52, 30);
        rimLight.intensity = 0.56;
      } else if (mapId === 'skyport_terminal') {
        hemiLight.intensity = 0.88;
        keyLight.intensity = 1.48;
        keyLight.position.set(28, 62, -26);
        rimLight.intensity = 0.58;
      } else if (mapId === 'neon_foundry') {
        hemiLight.intensity = 0.94;
        keyLight.intensity = 1.72;
        keyLight.position.set(32, 55, 24);
        rimLight.intensity = 0.58;
      } else {
        // Preserve default / Neo-Cyberia 1999 lighting untouched
        hemiLight.intensity = 0.85;
        keyLight.intensity = 1.65;
        keyLight.position.set(32, 55, 24);
        rimLight.intensity = 0.55;
      }
      if (shellStateRef.current === 'playing') {
        AudioManager.startMapAmbience(mapId);
      }
      const vpAfterMap = getViewportSize();
      AdaptiveGraphicsManager.applyToMainRenderer(
        renderer,
        keyLight,
        vpAfterMap.w,
        vpAfterMap.h,
        isSoftwareGl
      );
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      AdaptiveGraphicsManager.notifySceneTransition();
    };

    preloadArenaForMapRef.current = (mapId: string) => {
      releaseSharedPreviewRendererForGameplay();
      AssetStreamingManager.setSceneScope('gameplay');
      const perf = AdaptiveGraphicsManager.getActiveProfile();
      ensureArenaLoaded(mapId, perf.arenaQualityBucket, settingsRef.current.graphicsQuality);
      scheduleLoadoutWeaponPreload();
    };

    if (netRef.current) {
      const prevCb = netRef.current;
      prevCb['callbacks'].onWeaponFiredBroadcast = (shot) => {
        if (shot.shooterId === netRef.current?.playerId) return;
        const shooterActor = remoteActors.get(shot.shooterId);
        if (shooterActor) {
          shooterActor.anim.fireTimer = 0.14;
          shooterActor.anim.postFireCycleTimer = 0.55;
          if (typeof shot.yaw === 'number' && Number.isFinite(shot.yaw)) {
            shooterActor.targetYaw = shot.yaw;
            shooterActor.currentYaw = shot.yaw;
            shooterActor.rig.root.rotation.y = shot.yaw;
          }
          if (typeof shot.pitch === 'number' && Number.isFinite(shot.pitch)) {
            shooterActor.pitch = shot.pitch;
          }
        }
        const w = WEAPONS[shot.weaponId] || WEAPONS.assault_rifle;
        const explosionRadius = w.projectileConfig?.explosionRadius ?? 0;
        const isProjectileWeapon =
          w.delivery === 'explosive_projectile' ||
          w.delivery === 'projectile' ||
          explosionRadius > 0;
        const muzzleStart = shot.aimDir
          ? {
              x: shot.origin.x + shot.aimDir.x * 0.48,
              y: shot.origin.y - 0.12 + shot.aimDir.y * 0.48,
              z: shot.origin.z + shot.aimDir.z * 0.48,
            }
          : shot.origin;
        for (const ep of shot.rayEndpoints) {
          if (isProjectileWeapon) {
            effectsPool.spawnProjectileLaunch(
              muzzleStart,
              ep,
              w.id,
              explosionRadius,
              w.tracerColor
            );
            if (explosionRadius > 0) {
              const dist = Math.hypot(
                ep.x - camera.position.x,
                ep.y - camera.position.y,
                ep.z - camera.position.z
              );
              AudioManager.playExplosion(dist, w.id === 'rgs50');
            }
          } else {
            if (settingsRef.current.tracersEnabled) {
              effectsPool.spawnTracer(muzzleStart, ep, w.tracerColor);
            }
            if (settingsRef.current.particlesEnabled) {
              effectsPool.spawnSurfaceImpact(ep, { x: 0, y: 1, z: 0 }, 'metal', 5);
            }
          }
        }
        const simNow = simRef.current;
        const shotNowMs = Date.now();
        simNow.actorLastShotAtMs.set(shot.shooterId, shotNowMs);
        const shooterSnap = simNow.serverPlayers.find((p) => p.id === shot.shooterId);
        const localSnap = simNow.serverPlayers.find((p) => p.id === netRef.current?.playerId);
        const isTeamMatch =
          simNow.mode === GameMode.TDM || simNow.mode === GameMode.HARDPOINT;
        const isFriendlyShot =
          isTeamMatch &&
          shooterSnap &&
          localSnap &&
          shooterSnap.team === localSnap.team;
        if (!isFriendlyShot && simNow.alive) {
          const lp = simNow.kinematic.position;
          const distToShooter = Math.hypot(
            shot.origin.x - lp.x,
            shot.origin.z - lp.z
          );
          if (distToShooter <= 48) {
            // Check closest distance from any shot ray segment to local player head for near-miss vs incoming
            let minRayDist = Number.POSITIVE_INFINITY;
            for (const ep of shot.rayEndpoints) {
              const vx = ep.x - shot.origin.x;
              const vy = ep.y - shot.origin.y;
              const vz = ep.z - shot.origin.z;
              const lenSq = vx * vx + vy * vy + vz * vz;
              if (lenSq > 0.01) {
                const t = Math.max(
                  0,
                  Math.min(
                    1,
                    ((lp.x - shot.origin.x) * vx +
                      (lp.y + 1.4 - shot.origin.y) * vy +
                      (lp.z - shot.origin.z) * vz) /
                      lenSq
                  )
                );
                const px = shot.origin.x + vx * t;
                const py = shot.origin.y + vy * t;
                const pz = shot.origin.z + vz * t;
                const d = Math.hypot(px - lp.x, py - (lp.y + 1.4), pz - lp.z);
                if (d < minRayDist) minRayDist = d;
              }
            }
            const tier: GunfireThreatTier =
              minRayDist <= 2.4
                ? 'near_miss'
                : minRayDist <= 6.5
                ? 'incoming_fire'
                : 'nearby_gunfire';
            simNow.gunfireThreatEvents.push({
              id: `shot_${shotNowMs}_${Math.random().toString(36).slice(2, 6)}`,
              sourcePos: { ...shot.origin },
              shooterId: shot.shooterId,
              tier,
              createdAtMs: shotNowMs,
              expiresAtMs: shotNowMs + (tier === 'near_miss' ? 950 : 750),
              distanceMeters: distToShooter,
            });
            if (simNow.gunfireThreatEvents.length > 32) {
              simNow.gunfireThreatEvents.splice(0, simNow.gunfireThreatEvents.length - 32);
            }
          }
        }
      };
    }

    const remoteActors = new Map<string, RemoteActorVisual>();

    // Local Player 3D Operator Rig for Third-Person Tactical Camera Perspective (created lazily ONLY in 3P mode)
    let localCharSkinId = profileRef.current.equipped?.character_skin || 'char_vanguard_default';
    let localCharWeaponId: WeaponId = simRef.current.weaponState.currentWeaponId || 'assault_rifle';
    let localCharWeaponSkin = ProgressionManager.getEffectiveSkinForWeapon(
      profileRef.current,
      localCharWeaponId
    );
    let localPlayerRig: CharacterModelRig | null = null;
    const ensureLocalPlayerRig = (): CharacterModelRig => {
      if (localPlayerRig) return localPlayerRig;
      localCharSkinId = profileRef.current.equipped?.character_skin || 'char_vanguard_default';
      localCharWeaponId = simRef.current.weaponState.currentWeaponId || 'assault_rifle';
      localCharWeaponSkin = ProgressionManager.getEffectiveSkinForWeapon(
        profileRef.current,
        localCharWeaponId
      );
      localPlayerRig = createCharacterModel('alpha', 'strafer', localCharSkinId);
      updateCharacterWeaponProp(localPlayerRig, localCharWeaponId, localCharWeaponSkin);
      localPlayerRig.root.visible = false;
      scene.add(localPlayerRig.root);
      return localPlayerRig;
    };
    const localPlayerAnim = createInitialActorAnimRuntime();
    const tpCameraState = createInitialThirdPersonCameraState();

    const releaseGameplaySceneResources = () => {
      if (arena) {
        const prevMapId = currentArenaMapId;
        arena.dispose();
        arena = null;
        currentArenaMapId = null;
        currentArenaQualityBucket = null;
        if (prevMapId) {
          AssetStreamingManager.markAssetDisposed(`arena_${prevMapId}`);
        }
      }
      surfaceParticles.clear();
      if (collisionDebug) {
        collisionDebug.dispose();
        scene.remove(collisionDebug.group);
        collisionDebug = null;
        collisionDebugMapId = null;
      }
      if (localPlayerRig) {
        scene.remove(localPlayerRig.root);
        disposeCharacterRig(localPlayerRig);
        localPlayerRig = null;
      }
      for (const [, actor] of remoteActors.entries()) {
        scene.remove(actor.rig.root);
        disposeCharacterRig(actor.rig);
      }
      remoteActors.clear();
      for (const [, cachedRig] of weaponModels.entries()) {
        viewmodelContainer.remove(cachedRig.group);
        disposeWeaponRigResources(cachedRig);
      }
      weaponModels.clear();
      AssetStreamingManager.setSceneScope('lobby');
      const activeProf = AdaptiveGraphicsManager.getActiveProfile();
      pruneWeaponGeometryCache(activeProf.rank <= 1 ? 16 : 36);
      renderer.renderLists?.dispose?.();
    };

    const syncActorMesh = (
      id: string,
      name: string,
      team: TeamId,
      pos: Vec3Like,
      yaw: number,
      stance: StanceState,
      alive: boolean,
      archetype: 'stationary' | 'strafer' | 'charger' | 'flanker' = 'strafer',
      weaponId: WeaponId = 'assault_rifle',
      isReloading: boolean = false,
      isAds: boolean = false,
      isSprinting: boolean = false,
      pitch: number = 0,
      characterSkin?: string,
      weaponSkin?: string,
      velocity?: Vec3Like
    ) => {
      let actor = remoteActors.get(id);
      if (!actor) {
        const rig = createCharacterModel(team, archetype, characterSkin);
        scene.add(rig.root);
        actor = {
          id,
          name,
          team,
          rig,
          anim: createInitialActorAnimRuntime(),
          targetPos: { ...pos },
          targetVelocity: velocity ? { ...velocity } : { x: 0, y: 0, z: 0 },
          currentPos: { ...pos },
          targetYaw: yaw,
          currentYaw: yaw,
          stance,
          alive,
          hitFlashTimer: 0,
          koTimer: 0,
          walkPhase: 0,
          characterSkin,
        };
        remoteActors.set(id, actor);
      }

      if (actor.team !== team || (characterSkin && actor.characterSkin !== characterSkin)) {
        actor.team = team;
        if (characterSkin) actor.characterSkin = characterSkin;
        applyCharacterSkinToRig(actor.rig, actor.characterSkin, team);
      }

      if (actor.equippedWeaponId !== weaponId || actor.weaponSkin !== weaponSkin) {
        if (actor.equippedWeaponId !== undefined && actor.equippedWeaponId !== weaponId) {
          actor.anim.switchTimer = 0.42;
        }
        actor.equippedWeaponId = weaponId;
        actor.weaponSkin = weaponSkin;
        updateCharacterWeaponProp(actor.rig, weaponId, weaponSkin);
      }

      const snapDist = Math.hypot(
        pos.x - actor.currentPos.x,
        pos.y - actor.currentPos.y,
        pos.z - actor.currentPos.z
      );
      if ((!actor.alive && alive) || snapDist > 14.0) {
        actor.currentPos = { ...pos };
        actor.currentYaw = yaw;
        actor.koTimer = 0;
      } else if (actor.alive && !alive) {
        actor.koTimer = 0.35;
      }

      actor.targetPos = { ...pos };
      actor.targetVelocity = velocity ? { ...velocity } : { x: 0, y: 0, z: 0 };
      actor.targetYaw = yaw;
      actor.stance = stance;
      actor.alive = alive;
      actor.isReloading = isReloading;
      actor.isAds = isAds;
      actor.isSprinting = isSprinting;
      actor.pitch = pitch;
      return actor;
    };

    const switchEquippedWeapon = (wId: WeaponId) => {
      const sim = simRef.current;
      if (
        sim.mode === GameMode.GUN_GAME ||
        sim.mode === GameMode.SNIPER_ARENA ||
        sim.mode === GameMode.SHOTGUN_ARENA
      ) {
        return;
      }
      if (!sim.weaponState.slots[wId] && WEAPONS[wId]) {
        sim.weaponState.slots[wId] = {
          ammo: WEAPONS[wId].magazineSize,
          reserve: WEAPONS[wId].reserveAmmo,
        };
      }
      if (WeaponSystem.selectWeapon(sim.weaponState, wId, Date.now())) {
        sim.isWeaponHolstered = false;
        setWeaponHolstered(false);
        sim.weaponSwitchAnimTimer = 0.22;
        sim.inspectTimer = 0;
        AudioManager.playWeaponSwitch(wId);
        setSelectedWeapon(wId);
        const slot = sim.weaponState.slots[wId] || {
          ammo: WEAPONS[wId].magazineSize,
          reserve: WEAPONS[wId].reserveAmmo,
        };
        setHud((prev) => ({
          ...prev,
          weaponId: wId,
          ammo: slot.ammo,
          reserveAmmo: slot.reserve,
          isReloading: false,
        }));
        if (sim.mode !== GameMode.TRAINING) {
          const wSkin = ProgressionManager.getEffectiveSkinForWeapon(profileRef.current, wId);
          netRef.current?.sendSelectWeapon(wId, wSkin);
        }
      }
    };

    const triggerReload = () => {
      const sim = simRef.current;
      if (WeaponSystem.startReload(sim.weaponState, Date.now(), sim.rules)) {
        sim.inspectTimer = 0;
        AudioManager.playReload('start', sim.weaponState.currentWeaponId);
        if (sim.mode !== GameMode.TRAINING) {
          netRef.current?.sendReload();
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      updateInputScheme('keyboard_mouse');
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'SELECT' || activeTag === 'TEXTAREA') {
        return;
      }

      if (e.code === 'F3') {
        e.preventDefault();
        setSettings((prev) => ({
          ...prev,
          showCollisionDebug: !prev.showCollisionDebug,
        }));
        return;
      }

      const state = shellStateRef.current;
      if (state === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          AudioManager.playUiConfirm();
          startTrainingRange();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (e.repeat) return;
        e.preventDefault();
        if (liveArmoryOpenRef.current) {
          closeLiveArmory(true);
          return;
        }
        setShellState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
        return;
      }

      const kb = settingsRef.current.keybinds;
      const ultraArmoryKey = kb.ultraArmory || 'KeyU';
      if (e.code === ultraArmoryKey) {
        if (e.repeat) return;
        e.preventDefault();
        if (liveArmoryOpenRef.current) {
          closeLiveArmory(true);
        } else {
          openLiveArmory();
        }
        return;
      }

      if (e.code === 'KeyM') {
        if (e.repeat) return;
        setSettings((prev) => ({ ...prev, muted: !prev.muted }));
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        simRef.current.scoreboardOpen = true;
        return;
      }

      if (state !== 'playing' || liveArmoryOpenRef.current) return;

      const sim = simRef.current;

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (!sim.keysHeld.has(e.code)) {
        if (e.code === kb.jump) {
          sim.justPressedJump = true;
        }
        if (e.code === kb.slide) {
          sim.justPressedSlide = true;
        }
        // Double-Tap Forward Sprint: pressing bound forward key twice within doubleTapSprintWindowMs engages sprint while forward stays held
        if (e.code === kb.forward) {
          const nowW = Date.now();
          const windowMs = Math.max(220, settingsRef.current.doubleTapSprintWindowMs || 260);
          const frameCompMs = Math.min(450, Math.round((sim.frameTimeMs || 16) * 1.5));
          const sincePress = sim.lastWPressMs > 0 ? nowW - sim.lastWPressMs : Infinity;
          const sinceRelease = sim.lastWReleaseMs > 0 ? nowW - sim.lastWReleaseMs : Infinity;
          if (
            (settingsRef.current.doubleTapSprint ?? true) &&
            (sinceRelease <= windowMs + frameCompMs || sincePress <= windowMs + frameCompMs)
          ) {
            sim.doubleTapSprintActive = true;
          }
          sim.lastWPressMs = nowW;
        }
        // Single-Press Sprint Slide + Sprint:
        // Pressing bound sprint key once while grounded and moving forward/sprinting initiates an immediate momentum slide
        if (e.code === kb.sprint || (kb.sprint === 'ShiftLeft' && e.code === 'ShiftRight')) {
          const nowMs = Date.now();
          const hSpeed = Math.hypot(sim.kinematic.velocity.x, sim.kinematic.velocity.z);
          const forwardHeld = sim.keysHeld.has(kb.forward);
          if (
            (settingsRef.current.shiftSlideEnabled ?? true) &&
            sim.kinematic.isGrounded &&
            sim.kinematic.stance !== StanceState.SLIDING &&
            (hSpeed >= 5.5 || (forwardHeld && (sim.doubleTapSprintActive || hSpeed >= 3.2)))
          ) {
            if (hSpeed < 6.4) {
              // Ensure entry velocity reaches slide entry threshold when sprinting forward on low-FPS clients
              const yaw = sim.kinematic.yaw;
              sim.kinematic.velocity.x = -Math.sin(yaw) * 6.8;
              sim.kinematic.velocity.z = -Math.cos(yaw) * 6.8;
            }
            sim.justPressedSlide = true;
          }
          sim.lastShiftPressMs = nowMs;
        }
        if (e.code === kb.inspect) {
          sim.inspectTimer = 1.35;
        }
      }
      sim.keysHeld.add(e.code);

      const activeSlots = getActiveLoadoutSlots(settingsRef.current);
      if (e.code === kb.weapon1) switchEquippedWeapon(activeSlots[0]);
      else if (e.code === kb.weapon2) switchEquippedWeapon(activeSlots[1]);
      else if (e.code === kb.weapon3) switchEquippedWeapon(activeSlots[2]);
      else if (e.code === kb.weapon4) switchEquippedWeapon(activeSlots[3]);
      else if (e.code === 'KeyV') {
        if (sim.kinematic.isAds && WEAPONS[sim.weaponState.currentWeaponId]?.hasScope) {
          cycleScopeZoom();
        }
      } else if (e.code === kb.reload) {
        if (sim.isWeaponHolstered) {
          sim.isWeaponHolstered = false;
          setWeaponHolstered(false);
        }
        triggerReload();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keysHeld.delete(e.code);
      const kb = settingsRef.current.keybinds;
      if (e.code === kb.forward) {
        simRef.current.lastWReleaseMs = Date.now();
        simRef.current.doubleTapSprintActive = false;
      }
      if (e.code === 'Tab') {
        simRef.current.scoreboardOpen = false;
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (shellStateRef.current !== 'playing' || liveArmoryOpenRef.current) return;
      if (SharedTouchInput.isRecentTouch(900)) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        typeof target.closest === 'function' &&
        target.closest(
          'button, input, select, a, [role="dialog"], [data-touch-ui="true"], [data-testid^="touch-"]'
        )
      ) {
        return;
      }

      updateInputScheme('keyboard_mouse');

      if (document.pointerLockElement !== renderer.domElement) {
        requestPointerLock();
      }

      if (e.button === 0) {
        if (simRef.current.isWeaponHolstered) {
          simRef.current.isWeaponHolstered = false;
          simRef.current.weaponSwitchAnimTimer = 0.18;
          setWeaponHolstered(false);
        }
        simRef.current.mouseDown = true;
        simRef.current.justPressedFire = true;
      } else if (e.button === 2) {
        if (simRef.current.isWeaponHolstered) {
          simRef.current.isWeaponHolstered = false;
          simRef.current.weaponSwitchAnimTimer = 0.18;
          setWeaponHolstered(false);
        }
        if (settingsRef.current.toggleAds) {
          simRef.current.rightMouseDown = !simRef.current.rightMouseDown;
        } else {
          simRef.current.rightMouseDown = true;
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) simRef.current.mouseDown = false;
      else if (e.button === 2 && !settingsRef.current.toggleAds) {
        simRef.current.rightMouseDown = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (shellStateRef.current === 'playing' && !liveArmoryOpenRef.current) {
        e.preventDefault();
      }
    };

    let lastPointerLockAcquireMs = 0;

    const onMouseMove = (e: MouseEvent) => {
      if (shellStateRef.current !== 'playing' || liveArmoryOpenRef.current) return;
      const isLocked = document.pointerLockElement === renderer.domElement;
      if (
        !isLocked &&
        !simRef.current.mouseDown &&
        !simRef.current.rightMouseDown
      ) {
        return;
      }
      // Guard against synthetic browser cursor-warp spikes fired immediately upon acquiring Pointer Lock
      if (
        isLocked &&
        (performance.now() - lastPointerLockAcquireMs < 120 ||
          Math.abs(e.movementX) > 220 ||
          Math.abs(e.movementY) > 220)
      ) {
        return;
      }

      const sim = simRef.current;
      const cfg = settingsRef.current;
      const baseSens = 0.0022 * cfg.mouseSensitivity;
      const sens = sim.kinematic.isAds ? baseSens * cfg.adsSensitivity : baseSens;
      const xSign = cfg.invertX ? -1 : 1;
      const ySign = cfg.invertY ? 1 : -1;

      sim.kinematic.yaw -= e.movementX * sens * cfg.horizontalSensMultiplier * xSign;
      sim.kinematic.pitch = Math.max(
        -Math.PI / 2 + 0.03,
        Math.min(
          Math.PI / 2 - 0.03,
          sim.kinematic.pitch + e.movementY * sens * cfg.verticalSensMultiplier * ySign
        )
      );
    };

    const onWheel = (e: WheelEvent) => {
      if (shellStateRef.current !== 'playing' || liveArmoryOpenRef.current) return;
      const order = getActiveLoadoutSlots(settingsRef.current);
      const curIdx = Math.max(0, order.indexOf(simRef.current.weaponState.currentWeaponId));
      const nextIdx = (curIdx + (e.deltaY > 0 ? 1 : 3)) % 4;
      switchEquippedWeapon(order[nextIdx]);
    };

    const onTouchStart = () => {
      updateInputScheme('touch');
    };

    // Precision Orientation-Aware Gyroscope Engine (Controller + Mobile Phone Gyro)
    GyroManager.attach();

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === renderer.domElement;
      if (locked && !simRef.current.pointerLocked) {
        lastPointerLockAcquireMs = performance.now();
      }
      simRef.current.pointerLocked = locked;
    };

    const onWindowBlur = () => {
      simRef.current.keysHeld.clear();
      simRef.current.mouseDown = false;
      simRef.current.rightMouseDown = false;
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        onWindowBlur();
      } else {
        syncRendererViewport();
      }
    };

    const syncRendererViewport = () => {
      const vv = window.visualViewport;
      const w = Math.max(
        1,
        Math.round(vv?.width || window.innerWidth || mount.clientWidth || 1280)
      );
      const h = Math.max(
        1,
        Math.round(vv?.height || window.innerHeight || mount.clientHeight || 720)
      );
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      AdaptiveGraphicsManager.applyToMainRenderer(renderer, keyLight, w, h, isSoftwareGl);
      renderer.setSize(w, h, false);
      if (shellStateRef.current !== 'title') {
        renderer.render(scene, camera);
      }
    };
    resyncViewportAfterRestore = syncRendererViewport;

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('wheel', onWheel);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    const unsubscribeRendererViewport = subscribeMobileViewport(mount, syncRendererViewport);

    let frameId = 0;
    let unmounted = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        let polls = 0;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (unmounted) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          polls++;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED && polls < 60) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(() => {
              if (!unmounted) cb();
            }, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(() => {
          if (!unmounted) cb();
        }, 80);
      }
    }

    let lastFramePerf = performance.now();
    let lastHudSyncPerf = 0;
    let lastRenderPerf = 0;
    let lastRendererDiagPerf = 0;
    let lastTitleGamepadPollPerf = 0;
    let renderFrameCounter = 0;
    let lastShellStateForStreaming: 'title' | 'playing' | 'paused' | 'gameover' = 'title';
    const activeRemoteIdsScratch = new Set<string>();
    const liveEnemyTargetsScratch: PlayerHitboxTarget[] = [];
    let lastTargetAcqPerf = 0;
    let lastAutoFirePerf = 0;
    let cachedAutoFireShouldFire = false;
    let pendingProfileShotsFired = 0;
    let pendingProfileShotsHit = 0;
    let lastShotFlushPerf = 0;

    const flushPendingShotStats = (nowMsPerf: number, force = false) => {
      if (pendingProfileShotsFired === 0 && pendingProfileShotsHit === 0) return;
      if (!force && nowMsPerf - lastShotFlushPerf < 1800) return;
      const firedDelta = pendingProfileShotsFired;
      const hitDelta = pendingProfileShotsHit;
      pendingProfileShotsFired = 0;
      pendingProfileShotsHit = 0;
      lastShotFlushPerf = nowMsPerf;
      setProfile((prev) => ProgressionManager.recordShotsBatch(prev, firedDelta, hitDelta));
    };

    // First-person animation controller & zero-allocation scratch vectors for shell ejection / HUD caching
    const fpAnimState = createFirstPersonAnimState(simRef.current.weaponState.currentWeaponId);
    const fpAnimOut = createFirstPersonAnimOutput();
    const fpReloadEval = createEvaluatedReloadFrame();
    let lastFpCalibratedWeaponId: WeaponId | null = null;
    let prevReloadActive = false;
    let prevReloadWeaponId: WeaponId = simRef.current.weaponState.currentWeaponId;
    let prevReloadProg = -1;
    let lastTrainingScoreboardSig = '';
    let cachedTrainingScoreboard: PlayerSnapshotState[] = [];
    const _shellOrigin = new THREE.Vector3();
    const _shellRight = new THREE.Vector3();
    const _shellUp = new THREE.Vector3();
    const _shellFwd = new THREE.Vector3();
    const _shellCamQuat = new THREE.Quaternion();

    function tick() {
      if (unmounted) return;
      try {

      const nowPerf = performance.now();
      const rawDt = (nowPerf - lastFramePerf) / 1000;
      lastFramePerf = nowPerf;

      const dt = Math.max(0.001, Math.min(0.05, rawDt));
      const nowMs = Date.now();
      const sim = simRef.current;
      const cfg = settingsRef.current;

      const frameMs = rawDt * 1000;
      AdaptiveGraphicsManager.recordRafDelta(frameMs);
      sim.frameTimeMs = sim.frameTimeMs * 0.85 + frameMs * 0.15;
      sim.maxFrameTimeMs = Math.max(frameMs, sim.maxFrameTimeMs * 0.985);
      sim.fps = Math.min(240, Math.max(1, Math.round(1000 / Math.max(1, sim.frameTimeMs))));

      // Sync user graphics settings into AdaptiveGraphicsManager immediately when changed
      const graphicsSig = `${cfg.graphicsQuality}|${cfg.resolutionTarget || 'auto'}|${cfg.fpsCap}|${cfg.adaptiveDynamicResolution}|${cfg.renderScale}|${cfg.shadowResolution}|${cfg.shadowsEnabled}|${cfg.textureQuality}|${cfg.effectsQuality}|${cfg.animationQuality}|${cfg.environmentLod}|${cfg.particleDensity}|${cfg.manualProcessorProfile}|${cfg.customDeviceModelNote}`;
      if (graphicsSig !== lastSyncedGraphicsSig) {
        lastSyncedGraphicsSig = graphicsSig;
        const nextProf = AdaptiveGraphicsManager.syncFromSettings(cfg);
        const vp = getViewportSize();
        AdaptiveGraphicsManager.applyToMainRenderer(
          renderer,
          keyLight,
          vp.w,
          vp.h,
          isSoftwareGl
        );
        // Disable extra viewmodel fill point light on safe_mobile / stable_60 to trim fragment shader light loops
        vmFillLight.visible = nextProf.rank >= 1;
        effectsPool.setPerformanceProfile(
          nextProf.effectsPoolTier,
          AdaptiveGraphicsManager.getParticleBudgetScale()
        );
        AudioManager.setMaxVoices(nextProf.maxAudioVoices);
      }

      const activePerfProfile = AdaptiveGraphicsManager.getActiveProfile();

      // Strictly on-demand scene asset lifecycle:
      // While on the Title/Lobby screen, release gameplay arena/actors/viewmodels so 4GB Android & PC GPUs
      // never waste RAM or WebGL draw calls on an occluded map.
      if (shellStateRef.current === 'title') {
        flushPendingShotStats(nowPerf, true);
        if (lastShellStateForStreaming !== 'title' || arena !== null) {
          releaseGameplaySceneResources();
          lastShellStateForStreaming = 'title';
        }
        viewmodelContainer.visible = false;
        AssetStreamingManager.drainTasksWithinBudget(2.5);
        // Light 25Hz gamepad poll for menu navigation while completely skipping hidden 3D arena work
        if (nowPerf - lastTitleGamepadPollPerf >= 40) {
          lastTitleGamepadPollPerf = nowPerf;
          const gpTitle = GamepadManager.pollFrame(
            cfg.controller,
            cfg.adsSensitivity,
            false,
            0.04
          );
          if (gpTitle.hadActivity) {
            updateInputScheme('gamepad');
          }
        }
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
        return;
      }

      // Entering active gameplay from Title/Lobby: hand off WebGL context from WeaponPreview3D and load only what is needed
      if (lastShellStateForStreaming === 'title') {
        lastShellStateForStreaming = shellStateRef.current;
        releaseSharedPreviewRendererForGameplay();
        AssetStreamingManager.setSceneScope('gameplay');
        scheduleLoadoutWeaponPreload();
      }

      const frameCpuStart = performance.now();

      // Drain queued secondary loadout weapons across frames within a strict CPU time slice
      AssetStreamingManager.drainTasksWithinBudget(activePerfProfile.rank <= 1 ? 2.5 : 4.5);

      // Lazily build / rebuild the 3D Arena ONLY while in gameplay and only when map or quality bucket changes
      ensureArenaLoaded(sim.mapId, activePerfProfile.arenaQualityBucket, cfg.graphicsQuality);

      // Sync GyroManager & Poll Gamepad API every frame (supports menu nav & 3D combat)
      const activeWeaponDef = WEAPONS[sim.weaponState.currentWeaponId];
      const isScopedWeapon =
        sim.kinematic.isAds &&
        (activeWeaponDef?.archetype === 'sniper_rifle' || activeWeaponDef?.family === 'dmr');
      GyroManager.updateConfig(
        cfg.controller.gyro,
        cfg.touch.gyroMode,
        cfg.touch.gyroSensitivity
      );
      const gp = GamepadManager.pollFrame(
        cfg.controller,
        cfg.adsSensitivity,
        sim.kinematic.isAds,
        dt,
        isScopedWeapon
      );
      if (gp.hadActivity) {
        updateInputScheme('gamepad');
      }
      if (SharedTouchInput.active) {
        updateInputScheme('touch');
        SharedTouchInput.active = false;
      }

      if (gp.pauseJustPressed) {
        setShellState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
      }

      if (arena) {
        const animTimeSec = frameCpuStart * 0.001;
        for (const lightObj of arena.animatedLights) {
          const ud = lightObj.userData;
          if (ud?.isCyberiaSkyrail) {
            lightObj.position.x += dt * 16.5;
            if (lightObj.position.x > 168) lightObj.position.x = 76;
          } else if (ud?.animType === 'oscillate_x') {
            const baseX = typeof ud.baseX === 'number' ? ud.baseX : 0;
            const ampX = typeof ud.ampX === 'number' ? ud.ampX : 16;
            const speed = typeof ud.speed === 'number' ? ud.speed : 0.14;
            const phase = typeof ud.phase === 'number' ? ud.phase : 0;
            lightObj.position.x = baseX + Math.sin(animTimeSec * speed + phase) * ampX;
          } else if (ud?.animType === 'spin_z') {
            lightObj.rotation.z += dt * (typeof ud.speed === 'number' ? ud.speed : 1.6);
          } else if (ud?.animType === 'spin_y' || ud?.animType === 'radar_sweep') {
            lightObj.rotation.y += dt * (typeof ud.speed === 'number' ? ud.speed : 0.65);
          } else if (ud?.animType === 'spin_tilt') {
            const speedY = typeof ud.speedY === 'number' ? ud.speedY : 0.65;
            const speedX = typeof ud.speedX === 'number' ? ud.speedX : 0.25;
            const tiltAmp = typeof ud.tiltAmp === 'number' ? ud.tiltAmp : 0.24;
            const phase = typeof ud.phase === 'number' ? ud.phase : 0;
            lightObj.rotation.y += dt * speedY;
            lightObj.rotation.x = Math.sin(animTimeSec * speedX + phase) * tiltAmp;
            lightObj.rotation.z = Math.cos(animTimeSec * speedX * 0.8 + phase) * tiltAmp * 0.65;
          } else if (ud?.animType === 'scroll_uv') {
            const tex = ud.texture as THREE.Texture | undefined;
            if (tex) {
              const sx = typeof ud.speedX === 'number' ? ud.speedX : 0.02;
              const sy = typeof ud.speedY === 'number' ? ud.speedY : 0.08;
              tex.offset.x = (tex.offset.x + dt * sx) % 1;
              tex.offset.y = (tex.offset.y + dt * sy) % 1;
            }
          } else if (ud?.animType === 'orbit_sky') {
            const rx = typeof ud.radiusX === 'number' ? ud.radiusX : 84;
            const rz = typeof ud.radiusZ === 'number' ? ud.radiusZ : 74;
            const baseY = typeof ud.baseY === 'number' ? ud.baseY : 28;
            const bobAmp = typeof ud.bobAmp === 'number' ? ud.bobAmp : 1.2;
            const spd = typeof ud.speed === 'number' ? ud.speed : 0.16;
            const phase = typeof ud.phase === 'number' ? ud.phase : 0;
            const bankRad = typeof ud.bankRad === 'number' ? ud.bankRad : 0.22;
            const ang = animTimeSec * spd + phase;
            const nx = Math.cos(ang) * rx;
            const nz = Math.sin(ang) * rz;
            const tx = -Math.sin(ang) * rx;
            const tz = Math.cos(ang) * rz;
            lightObj.position.set(nx, baseY + Math.sin(ang * 2.0) * bobAmp, nz);
            lightObj.rotation.set(0, Math.atan2(tx, tz), bankRad);
            const rotors = ud.rotors as
              | Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }>
              | undefined;
            if (rotors) {
              for (const r of rotors) {
                r.obj.rotation[r.axis] += dt * r.speed;
              }
            }
          } else if (ud?.animType === 'hover_bob') {
            const baseY = typeof ud.baseY === 'number' ? ud.baseY : 10.5;
            const amp = typeof ud.amp === 'number' ? ud.amp : 0.6;
            const spd = typeof ud.speed === 'number' ? ud.speed : 1.8;
            const phase = typeof ud.phase === 'number' ? ud.phase : 0;
            lightObj.position.y = baseY + Math.sin(animTimeSec * spd + phase) * amp;
          } else if (ud?.animType === 'wind_flutter') {
            const baseRy = typeof ud.baseRy === 'number' ? ud.baseRy : 0;
            const amp = typeof ud.amp === 'number' ? ud.amp : 0.24;
            const spd = typeof ud.speed === 'number' ? ud.speed : 4.8;
            const phase = typeof ud.phase === 'number' ? ud.phase : 0;
            lightObj.rotation.y =
              baseRy +
              Math.sin(animTimeSec * spd + phase) * amp +
              Math.sin(animTimeSec * spd * 1.9 + phase) * amp * 0.35;
          } else if (ud?.animType === 'sand_streamer') {
            const spd = typeof ud.speed === 'number' ? ud.speed : 6.0;
            const boundX = typeof ud.boundX === 'number' ? ud.boundX : 52;
            const baseY = typeof ud.baseY === 'number' ? ud.baseY : 0.3;
            const phase = typeof ud.phase === 'number' ? ud.phase : 0;
            let nx = lightObj.position.x + dt * spd;
            if (nx > boundX) nx = -boundX;
            lightObj.position.x = nx;
            lightObj.position.y = baseY + Math.sin(animTimeSec * 2.4 + phase) * 0.08;
          } else if (ud?.animType === 'pulse_light' && lightObj instanceof THREE.Light) {
            const baseI = typeof ud.baseIntensity === 'number' ? ud.baseIntensity : 3.2;
            const amp = typeof ud.amp === 'number' ? ud.amp : 0.6;
            const spd = typeof ud.speed === 'number' ? ud.speed : 2.2;
            lightObj.intensity = baseI + Math.sin(animTimeSec * spd) * amp;
          } else if (ud?.animType === 'strobe_beacon') {
            const spd = typeof ud.speed === 'number' ? ud.speed : 3.2;
            const phase = typeof ud.phase === 'number' ? ud.phase : 0;
            const pulse = 0.5 + 0.5 * Math.sin(animTimeSec * spd + phase);
            const s = 0.72 + pulse * 0.58;
            lightObj.scale.setScalar(s);
          } else if (ud?.animType === 'runway_chase') {
            const nodes = ud.nodes as THREE.Mesh[] | undefined;
            if (nodes) {
              const spd = typeof ud.speed === 'number' ? ud.speed : 5.5;
              const stride = typeof ud.stride === 'number' ? ud.stride : 6;
              const head = (animTimeSec * spd) % stride;
              for (const n of nodes) {
                const idx = typeof n.userData?.chaseIndex === 'number' ? n.userData.chaseIndex : 0;
                const d = Math.min(Math.abs(idx - head), stride - Math.abs(idx - head));
                const active = d < 1.15;
                n.scale.set(active ? 1.35 : 0.7, active ? 1.5 : 0.7, active ? 1.35 : 0.7);
              }
            }
          } else if (ud?.animType === 'shuttle_patrol') {
            const minZ = typeof ud.minZ === 'number' ? ud.minZ : -95;
            const maxZ = typeof ud.maxZ === 'number' ? ud.maxZ : 95;
            const spd = typeof ud.speed === 'number' ? ud.speed : 14.0;
            lightObj.position.z += dt * spd;
            if (lightObj.position.z > maxZ) lightObj.position.z = minZ;
          } else if (
            (ud?.animType === 'rising_embers' || ud?.animType === 'rising_steam') &&
            lightObj instanceof THREE.Points
          ) {
            const posAttr = lightObj.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
            if (posAttr) {
              const arr = posAttr.array as Float32Array;
              const seeds = ud.seeds as Float32Array | undefined;
              const minY = typeof ud.minY === 'number' ? ud.minY : 1.0;
              const maxY = typeof ud.maxY === 'number' ? ud.maxY : 12.2;
              const riseSpeed = typeof ud.riseSpeed === 'number' ? ud.riseSpeed : 0.85;
              const count = posAttr.count;
              for (let i = 0; i < count; i++) {
                const idx = i * 3;
                const s = seeds ? seeds[i] : 0.5;
                let ny = arr[idx + 1] + dt * riseSpeed * (0.65 + s * 0.7);
                if (ny > maxY) ny = minY;
                arr[idx + 1] = ny;
              }
              posAttr.needsUpdate = true;
            }
          } else if (ud?.animType === 'foundry_sparks' && lightObj instanceof THREE.Points) {
            const posAttr = lightObj.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
            if (posAttr) {
              const arr = posAttr.array as Float32Array;
              const seeds = ud.seeds as Float32Array | undefined;
              const minY = typeof ud.minY === 'number' ? ud.minY : 0.25;
              const maxY = typeof ud.maxY === 'number' ? ud.maxY : 5.4;
              const fallSpeed = typeof ud.fallSpeed === 'number' ? ud.fallSpeed : 2.8;
              const count = posAttr.count;
              for (let i = 0; i < count; i++) {
                const idx = i * 3;
                const s = seeds ? seeds[i] : 0.5;
                let ny = arr[idx + 1] - dt * fallSpeed * (0.6 + s * 0.8);
                if (ny < minY) ny = maxY;
                arr[idx + 1] = ny;
              }
              posAttr.needsUpdate = true;
            }
          } else if (ud?.animType === 'desert_dust' && lightObj instanceof THREE.Points) {
            const posAttr = lightObj.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
            if (posAttr) {
              const arr = posAttr.array as Float32Array;
              const seeds = ud.seeds as Float32Array | undefined;
              const windX = typeof ud.windSpeedX === 'number' ? ud.windSpeedX : 2.1;
              const boundX = typeof ud.boundX === 'number' ? ud.boundX : 54;
              const count = posAttr.count;
              for (let i = 0; i < count; i++) {
                const idx = i * 3;
                const s = seeds ? seeds[i] : 0.5;
                let nx = arr[idx] + dt * windX * (0.7 + s * 0.6);
                if (nx > boundX) nx = -boundX;
                arr[idx] = nx;
              }
              posAttr.needsUpdate = true;
            }
          } else {
            lightObj.rotation.y += dt * 0.65;
          }
        }
      }

      if (
        shellStateRef.current === 'playing' &&
        !liveArmoryOpenRef.current &&
        !portraitGateActiveRef.current &&
        !giftModalOpenRef.current
      ) {
        const isThirdPerson = cameraPerspectiveRef.current === '3p';
        viewmodelContainer.visible = sim.alive && !isThirdPerson;
        if (localPlayerRig) {
          localPlayerRig.root.visible = sim.alive && isThirdPerson;
        }

        if (sim.hitstopTimer > 0) {
          sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
        }
        const simDt = sim.hitstopTimer > 0 ? dt * 0.15 : dt;

        // 1. Apply Keyboard Arrow Look + Controller Stick Look + Touch Drag Look
        const lookRate = 1.9 * dt;
        if (sim.keysHeld.has('ArrowLeft')) sim.kinematic.yaw += lookRate;
        if (sim.keysHeld.has('ArrowRight')) sim.kinematic.yaw -= lookRate;
        if (sim.keysHeld.has('ArrowUp')) {
          sim.kinematic.pitch = Math.min(Math.PI / 2 - 0.04, sim.kinematic.pitch + lookRate * 0.8);
        }
        if (sim.keysHeld.has('ArrowDown')) {
          sim.kinematic.pitch = Math.max(
            -Math.PI / 2 + 0.04,
            sim.kinematic.pitch - lookRate * 0.8
          );
        }

        if (gp.connected) {
          sim.kinematic.yaw += gp.lookYawDelta || 0;
          sim.kinematic.pitch = Math.max(
            -Math.PI / 2 + 0.03,
            Math.min(Math.PI / 2 - 0.03, sim.kinematic.pitch + (gp.lookPitchDelta || 0))
          );
          sim.scoreboardOpen = gp.scoreboardHeld || sim.keysHeld.has('Tab');
          if (gp.reloadJustPressed) triggerReload();
          if (gp.swapWeaponJustPressed) {
            const order = getActiveLoadoutSlots(settingsRef.current);
            const curIdx = Math.max(0, order.indexOf(sim.weaponState.currentWeaponId));
            switchEquippedWeapon(order[(curIdx + 1) % 4]);
          }
        }

        // Apply Precision Gyroscope Aiming (isolated cleanly from Controller Motion Gun Mode unless user chooses 'both')
        const lumoraCfgLive = cfg.controller.lumoraMotionGun || DEFAULT_LUMORA_MOTION_GUN_CONFIG;
        const motionAuthority = resolveMotionAimAuthority(
          lumoraCfgLive.motionAimSourceMode,
          lumoraCfgLive.enabled && lumoraCfgLive.coordinationMode !== 'standard_right_stick',
          gp.connected,
          Boolean(cfg.controller.gyro?.enabled || cfg.touch.gyroMode !== 'off')
        );
        if (motionAuthority.allowPhoneGyro) {
          const gyroAim = GyroManager.stepFrame({
            isPlaying: true,
            isMenuOpen: false,
            isAds: sim.kinematic.isAds,
            isScoped: isScopedWeapon,
            dtSec: dt,
          });
          if (gyroAim.yawRad !== 0 || gyroAim.pitchRad !== 0) {
            sim.kinematic.yaw -= gyroAim.yawRad;
            sim.kinematic.pitch = Math.max(
              -Math.PI / 2 + 0.03,
              Math.min(Math.PI / 2 - 0.03, sim.kinematic.pitch + gyroAim.pitchRad)
            );
          }
        }

        // Apply High-Precision Calibrated Touch Drag Look Delta (Quarter-Viewport = 90° Base)
        const touchLook = SharedTouchInput.consumeFrameLook();
        if (touchLook.dx !== 0 || touchLook.dy !== 0) {
          const baseRadPerPx = getCalibratedTouchRadiansPerPx(window.innerWidth);
          const adsMult = sim.kinematic.isAds ? cfg.touch.touchAdsSensitivity : 1.0;
          const yawSens =
            baseRadPerPx *
            cfg.touch.touchLookSensitivity *
            (cfg.touch.touchHorizontalSensitivity ?? 1.0) *
            adsMult;
          const pitchSens =
            baseRadPerPx *
            cfg.touch.touchLookSensitivity *
            (cfg.touch.touchVerticalSensitivity ?? 1.0) *
            adsMult *
            0.85;
          const invertYSign = cfg.touch.touchInvertY ? -1 : 1;
          sim.kinematic.yaw -= touchLook.dx * yawSens;
          sim.kinematic.pitch = Math.max(
            -Math.PI / 2 + 0.03,
            Math.min(
              Math.PI / 2 - 0.03,
              sim.kinematic.pitch - touchLook.dy * pitchSens * invertYSign
            )
          );
        }

        if (SharedTouchInput.reloadJustPressed) {
          SharedTouchInput.reloadJustPressed = false;
          triggerReload();
        }
        if (SharedTouchInput.swapJustPressed) {
          SharedTouchInput.swapJustPressed = false;
          const order = getActiveLoadoutSlots(settingsRef.current);
          const curIdx = Math.max(0, order.indexOf(sim.weaponState.currentWeaponId));
          switchEquippedWeapon(order[(curIdx + 1) % 4]);
        }

        // 2. Gather unified movement input across Keyboard + Controller + Touch (strictly honoring custom keybinds)
        const kb = cfg.keybinds;
        const kbForward =
          (sim.keysHeld.has(kb.forward) ? 1 : 0) -
          (sim.keysHeld.has(kb.backward) ? 1 : 0);
        const kbRight =
          (sim.keysHeld.has(kb.right) ? 1 : 0) -
          (sim.keysHeld.has(kb.left) ? 1 : 0);

        const forward = Math.max(
          -1,
          Math.min(1, kbForward + gp.moveForward + SharedTouchInput.moveForward)
        );
        const right = Math.max(
          -1,
          Math.min(1, kbRight + gp.moveRight + SharedTouchInput.moveRight)
        );
        const jump =
          sim.justPressedJump ||
          sim.keysHeld.has(kb.jump) ||
          gp.jumpJustPressed ||
          gp.jumpHeld ||
          SharedTouchInput.jumpJustPressed ||
          SharedTouchInput.jumpHeld;
        if (kbForward <= 0) {
          sim.doubleTapSprintActive = false;
        }
        const sprint =
          sim.doubleTapSprintActive ||
          sim.keysHeld.has(kb.sprint) ||
          (kb.sprint === 'ShiftLeft' && sim.keysHeld.has('ShiftRight')) ||
          gp.sprintHeld ||
          SharedTouchInput.sprint;
        const crouch =
          sim.keysHeld.has(kb.crouch) ||
          gp.slideCrouchHeld ||
          SharedTouchInput.slideHeld ||
          SharedTouchInput.crouchToggled;
        const slide =
          sim.justPressedSlide ||
          sim.keysHeld.has(kb.slide) ||
          gp.slideJustPressed ||
          SharedTouchInput.slideJustPressed;
        const ads =
          sim.rightMouseDown ||
          gp.adsHeld ||
          SharedTouchInput.adsToggled ||
          SharedTouchInput.adsHeld;

        sim.justPressedJump = false;
        sim.justPressedSlide = false;
        SharedTouchInput.jumpJustPressed = false;
        SharedTouchInput.slideJustPressed = false;

        // Normalize yaw into [-PI, PI] every frame so periodic angle never overflows
        sim.kinematic.yaw = Math.atan2(
          Math.sin(sim.kinematic.yaw),
          Math.cos(sim.kinematic.yaw)
        );
        sim.kinematic.isAds = ads;

        if (sim.alive) {
          const simStartPerf = performance.now();
          const prevStance = sim.kinematic.stance;
          const prevGrounded = sim.kinematic.isGrounded;
          const prevVelY = sim.kinematic.velocity.y;
          const activeWeapon = WEAPONS[sim.weaponState.currentWeaponId];
          const activeMap = getMapById(sim.mapId);

          // Fixed 60Hz timestep accumulator so high-FPS (144-240Hz) clients step physics & emit network inputs at a steady 60Hz
          const FIXED_STEP = 1 / 60;
          sim.physAccumSec = Math.min(0.1, sim.physAccumSec + simDt);
          let jumpPending = jump;
          let slidePending = slide;

          // If running in single-frame test or software-GL mode where physAccumSec is slightly under FIXED_STEP on first tick, ensure at least 1 step when dt >= 0.014
          if (sim.physAccumSec < FIXED_STEP && simDt >= 0.014) {
            sim.physAccumSec = FIXED_STEP;
          }

          while (sim.physAccumSec >= FIXED_STEP) {
            sim.physAccumSec -= FIXED_STEP;
            sim.prevPosition = { ...sim.kinematic.position };
            sim.inputSeq++;

            const inputPacket = {
              seq: sim.inputSeq,
              dt: FIXED_STEP,
              forward,
              right,
              jump: jumpPending,
              sprint,
              crouch,
              slide: slidePending,
              ads,
              yaw: sim.kinematic.yaw,
              pitch: sim.kinematic.pitch,
            };

            stepPlayerMovement(
              sim.kinematic,
              inputPacket,
              activeMap,
              activeWeapon.moveSpeedMultiplier,
              sim.rules
            );

            // Preserve held jump/slide across multiple substeps, clear edge triggers
            jumpPending =
              sim.keysHeld.has(kb.jump) ||
              gp.jumpHeld ||
              SharedTouchInput.jumpHeld;
            slidePending =
              sim.keysHeld.has(kb.slide) ||
              SharedTouchInput.slideHeld;

            if (sim.mode !== GameMode.TRAINING) {
              sim.pendingInputs.push(inputPacket);
              if (sim.pendingInputs.length > 90) sim.pendingInputs.shift();
              netRef.current?.sendInput(inputPacket);
            }
          }

          sim.simStepMs = performance.now() - simStartPerf;

          // Decay visual prediction error offset smoothly without snapping
          const errDecay = Math.exp(-16 * dt);
          sim.predictionErrorOffset.x *= errDecay;
          sim.predictionErrorOffset.y *= errDecay;
          sim.predictionErrorOffset.z *= errDecay;
          if (Math.abs(sim.predictionErrorOffset.x) < 0.001) sim.predictionErrorOffset.x = 0;
          if (Math.abs(sim.predictionErrorOffset.y) < 0.001) sim.predictionErrorOffset.y = 0;
          if (Math.abs(sim.predictionErrorOffset.z) < 0.001) sim.predictionErrorOffset.z = 0;

          // Movement audio, dust effects & challenge feedback
          if (prevGrounded && !sim.kinematic.isGrounded && sim.kinematic.velocity.y > 4) {
            AudioManager.playJump();
            if (prevStance === StanceState.SLIDING) {
              setProfile((prev) => ProgressionManager.recordSlideHop(prev));
            }
          }
          if (!prevGrounded && sim.kinematic.isGrounded) {
            const landSurface = resolveFootstepSurface(
              sim.mapId,
              sim.kinematic.position.y,
              sim.kinematic.position.x,
              sim.kinematic.position.z
            );
            AudioManager.playLand(Math.abs(prevVelY), landSurface);
            HapticsManager.trigger('jump_land', cfg);
            if (cfg.particlesEnabled) {
              if (activePerfProfile.rank > 0) {
                effectsPool.spawnMovementDust(sim.kinematic.position, 6);
              }
              surfaceParticles.emitLandingImpact(
                sim.kinematic.position,
                prevVelY,
                sim.mapId,
                landSurface
              );
            }
          }
          if (prevStance !== StanceState.SLIDING && sim.kinematic.stance === StanceState.SLIDING) {
            AudioManager.playSlide();
            HapticsManager.trigger('slide_start', cfg);
            if (cfg.particlesEnabled) {
              effectsPool.spawnMovementDust(sim.kinematic.position, 8);
            }
          }
          if (
            cfg.particlesEnabled &&
            sim.alive &&
            sim.kinematic.isGrounded &&
            sim.kinematic.stance === StanceState.SLIDING
          ) {
            const slideSurface = resolveFootstepSurface(
              sim.mapId,
              sim.kinematic.position.y,
              sim.kinematic.position.x,
              sim.kinematic.position.z
            );
            surfaceParticles.emitSlideTrail(
              sim.kinematic.position,
              sim.kinematic.velocity,
              sim.mapId,
              slideSurface,
              dt
            );
          }
          // Footsteps are triggered strictly phase-locked from CharacterAnimator footContactEvent below.

          if (WeaponSystem.tickReload(sim.weaponState, nowMs, sim.rules)) {
            AudioManager.playReload('complete', sim.weaponState.currentWeaponId);
            HapticsManager.trigger('reload_complete', cfg);
            sim.lastShotStatus = 'RELOAD_COMPLETE';
          }

          // Compute interpolated camera position before target-acquisition & firing so shots originate from exact rendered eye point
          const interpAlpha = Math.max(0, Math.min(1, sim.physAccumSec / FIXED_STEP));
          const renderPosX =
            sim.prevPosition.x +
            (sim.kinematic.position.x - sim.prevPosition.x) * interpAlpha +
            sim.predictionErrorOffset.x;
          const renderPosZ =
            sim.prevPosition.z +
            (sim.kinematic.position.z - sim.prevPosition.z) * interpAlpha +
            sim.predictionErrorOffset.z;
          const renderBaseY =
            sim.prevPosition.y +
            (sim.kinematic.position.y - sim.prevPosition.y) * interpAlpha +
            sim.predictionErrorOffset.y;

          const targetEyeY = getStanceEyeHeight(sim.kinematic.stance);
          const targetWorldY = renderBaseY + targetEyeY;
          const eyeDamp = 1 - Math.exp(-20 * dt);
          camera.position.x = renderPosX;
          camera.position.z = renderPosZ;
          camera.position.y =
            Math.abs(targetWorldY - camera.position.y) > 1.2
              ? targetWorldY
              : camera.position.y + (targetWorldY - camera.position.y) * eyeDamp;

          // Evaluate Smart Aiming Feedback, Subtle Short-Range Auto Aim & Close-Range Auto Fire
          const eyeOrigin: Vec3Like = {
            x: camera.position.x,
            y: camera.position.y,
            z: camera.position.z,
          };

          const mySnapshot =
            sim.mode === GameMode.TRAINING
              ? undefined
              : sim.serverPlayers.find((p) => p.id === netRef.current?.playerId);
          const myTeam: TeamId = mySnapshot?.team || 'none';
          liveEnemyTargetsScratch.length = 0;
          if (sim.mode === GameMode.TRAINING) {
            for (let bi = 0; bi < sim.trainingBots.length; bi++) {
              const b = sim.trainingBots[bi];
              if (b.alive && b.health > 0) {
                liveEnemyTargetsScratch.push({
                  id: b.id,
                  position: b.position,
                  stance: b.stance,
                  alive: b.alive,
                });
              }
            }
          } else {
            for (const a of remoteActors.values()) {
              if (
                a.alive &&
                !(
                  sim.mode === GameMode.TDM &&
                  !sim.rules.friendlyFire &&
                  myTeam !== 'none' &&
                  a.team === myTeam
                )
              ) {
                liveEnemyTargetsScratch.push({
                  id: a.id,
                  position: a.currentPos,
                  stance: a.stance,
                  alive: a.alive,
                });
              }
            }
          }

          const manualLookActive =
            touchLook.dx !== 0 ||
            touchLook.dy !== 0 ||
            Math.abs(gp.lookYawDelta || 0) > 1e-4 ||
            Math.abs(gp.lookPitchDelta || 0) > 1e-4 ||
            sim.keysHeld.has('ArrowLeft') ||
            sim.keysHeld.has('ArrowRight') ||
            sim.keysHeld.has('ArrowUp') ||
            sim.keysHeld.has('ArrowDown');

          if ((cfg.autoAim ?? true) && liveEnemyTargetsScratch.length > 0) {
            const aimAssist = computeCloseRangeAimAssist(
              true,
              eyeOrigin,
              sim.kinematic.yaw,
              sim.kinematic.pitch,
              dt,
              liveEnemyTargetsScratch,
              activeMap,
              {
                isAds: sim.kinematic.isAds,
                manualLookActive,
                lockedTargetId: sim.aimTargetId,
                maxRange: sim.kinematic.isAds ? 28.0 : 19.5,
                optimalRange: sim.kinematic.isAds ? 16.0 : 11.5,
                maxConeDeg: sim.kinematic.isAds ? 14.5 : 12.5,
                maxTurnRateRadPerSec: sim.kinematic.isAds ? 1.55 : 1.28,
              }
            );
            if (aimAssist.deltaYaw !== 0 || aimAssist.deltaPitch !== 0) {
              sim.kinematic.yaw = Math.atan2(
                Math.sin(sim.kinematic.yaw + aimAssist.deltaYaw),
                Math.cos(sim.kinematic.yaw + aimAssist.deltaYaw)
              );
              sim.kinematic.pitch = Math.max(
                -Math.PI / 2 + 0.03,
                Math.min(Math.PI / 2 - 0.03, sim.kinematic.pitch + aimAssist.deltaPitch)
              );
            }
          }

          _euler.set(sim.kinematic.pitch, sim.kinematic.yaw, 0, 'YXZ');
          _camForward.set(0, 0, -1).applyEuler(_euler).normalize();
          const centerAimDir: Vec3Like = {
            x: _camForward.x,
            y: _camForward.y,
            z: _camForward.z,
          };

          // Throttle HUD target-acquisition raycasts to ~30Hz (33ms) unless actively locked or no enemies exist
          if (liveEnemyTargetsScratch.length === 0) {
            sim.aimState = 'normal';
            sim.aimHeadshot = false;
            sim.aimDistance = 0;
            sim.aimTargetId = null;
          } else if (nowPerf - lastTargetAcqPerf >= 33) {
            lastTargetAcqPerf = nowPerf;
            const acq = evaluateTargetAcquisition(
              eyeOrigin,
              centerAimDir,
              activeWeapon.falloffEndDist,
              activeWeapon.maxRange,
              liveEnemyTargetsScratch,
              activeMap
            );
            sim.aimState = acq.state;
            sim.aimHeadshot = acq.isHeadshot;
            sim.aimDistance = acq.distance;
            sim.aimTargetId = acq.targetId;
          }

          const autoFireMode = cfg.touch?.autoFireMode || 'close_range';
          const hasLoadedAmmo =
            !sim.weaponState.isReloading &&
            (sim.weaponState.slots[activeWeapon.id]?.ammo ?? 0) > 0;
          const closeRangeAutoFireEnabled =
            Boolean(cfg.autoFire ?? true) && autoFireMode === 'close_range' && hasLoadedAmmo;
          if (!closeRangeAutoFireEnabled || liveEnemyTargetsScratch.length === 0) {
            cachedAutoFireShouldFire = false;
          } else if (nowPerf - lastAutoFirePerf >= 33) {
            lastAutoFirePerf = nowPerf;
            const minSafeAutoFireDist =
              (activeWeapon.projectileConfig?.explosionRadius ?? 0) > 0 ? 3.5 : 0;
            const closeAutoFire = evaluateCloseRangeAutoFire(
              true,
              eyeOrigin,
              centerAimDir,
              liveEnemyTargetsScratch,
              activeMap,
              {
                maxAutoFireDist: 9.5,
                weaponEffectiveRange: activeWeapon.maxRange,
                minSafeDistance: minSafeAutoFireDist,
              }
            );
            cachedAutoFireShouldFire = closeAutoFire.shouldFire;
          }

          const autoTargetFire =
            autoFireMode === 'auto_target' &&
            sim.aimState === 'target_acquired' &&
            hasLoadedAmmo;
          const holdToFireTouch =
            autoFireMode === 'hold_to_fire' && SharedTouchInput.fireHeld;

          const wantsFire =
            sim.justPressedFire ||
            gp.fireJustPressed ||
            SharedTouchInput.fireJustPressed ||
            cachedAutoFireShouldFire ||
            autoTargetFire ||
            holdToFireTouch ||
            ((sim.mouseDown || gp.fireHeld || SharedTouchInput.fireHeld) &&
              activeWeapon.Automatic);
          sim.justPressedFire = false;
          SharedTouchInput.fireJustPressed = false;

          if (wantsFire) {
            const check = WeaponSystem.canFire(
              sim.weaponState,
              activeWeapon.id,
              sim.shotSeq + 1,
              nowMs,
              sim.rules
            );

            if (check.allowed) {
              sim.shotSeq++;
              sim.lastShotStatus = 'FIRED_OK';
              WeaponSystem.consumeAmmoForShot(
                sim.weaponState,
                sim.shotSeq,
                nowMs,
                sim.rules
              );
              AudioManager.playWeaponFire(activeWeapon.id);
              HapticsManager.triggerWeaponFire(activeWeapon.id, cfg);
              HapticsManager.pulseShot(
                activeWeapon.id,
                cfg.controller.vibrationEnabled,
                cfg.controller.vibrationIntensity
              );
              sim.shotsFired += 1;
              sim.pelletsFired += activeWeapon.pelletsPerShot;
              sim.muzzleFlashTimer = 0.045;

              // Aim direction = exactly what the crosshair/camera shows at the moment of the shot
              // (pitch + current recoil offset). The NEW kick is applied afterwards, so it can
              // never pull the shot away from the crosshair.
              _euler.set(
                sim.kinematic.pitch + sim.recoilPitchOffset,
                sim.kinematic.yaw + sim.recoilYawOffset,
                0,
                'YXZ'
              );
              _camForward.set(0, 0, -1).applyEuler(_euler).normalize();

              const vmCfgForShot = getWeaponViewmodelConfig(activeWeapon);
              const recoilProfForShot = resolveWeaponRecoilProfile(activeWeapon.id);
              sim.recoilPitchOffset += activeWeapon.recoilPitchRad;
              sim.recoilYawOffset += (Math.random() - 0.5) * activeWeapon.recoilYawRad * 2;
              sim.weaponKickZ = activeWeapon.recoilKickback * vmCfgForShot.recoilKickScale;
              sim.lastFirePerfMs = nowPerf;
              sim.cameraTrauma = Math.min(0.6, sim.cameraTrauma + activeWeapon.recoilKickback * 2);

              // Eject pooled 3D brass / 12G shell casing from the weapon ejection port in 1P mode
              if (
                cameraPerspectiveRef.current !== '3p' &&
                cfg.particlesEnabled &&
                recoilProfForShot.ejectsBrassShell
              ) {
                camera.getWorldQuaternion(_shellCamQuat);
                _shellRight.set(1, 0, 0).applyQuaternion(_shellCamQuat);
                _shellUp.set(0, 1, 0).applyQuaternion(_shellCamQuat);
                _shellFwd.set(0, 0, -1).applyQuaternion(_shellCamQuat);
                const [ejX, ejY, ejZ] = recoilProfForShot.ejectionPortOffset;
                const baseOffX = sim.kinematic.isAds ? 0.04 : 0.19;
                const baseOffY = sim.kinematic.isAds ? -0.05 : -0.14;
                const baseOffZ = 0.36;
                _shellOrigin
                  .copy(camera.position)
                  .addScaledVector(_shellRight, baseOffX + ejX)
                  .addScaledVector(_shellUp, baseOffY + ejY)
                  .addScaledVector(_shellFwd, baseOffZ - ejZ);
                effectsPool.spawnShellCasing(
                  _shellOrigin,
                  _shellRight,
                  _shellUp,
                  _shellFwd,
                  activeWeapon.category === 'Shotgun'
                );
              }
              const aimDir: Vec3Like = {
                x: _camForward.x,
                y: _camForward.y,
                z: _camForward.z,
              };

              if (sim.mode === GameMode.TRAINING) {
                const shooterEntity = {
                  id: 'local_player',
                  name: cfg.playerName,
                  team: 'none' as TeamId,
                  position: { x: renderPosX, y: renderBaseY, z: renderPosZ },
                  stance: sim.kinematic.stance,
                  health: sim.health,
                  maxHealth: sim.maxHealth,
                  alive: true,
                  spawnProtectedUntilMs: 0,
                  kills: sim.kills,
                  deaths: sim.deaths,
                  score: sim.score,
                  respawnAtMs: 0,
                };

                const botEntities = sim.trainingBots.map((b) => ({
                  id: b.id,
                  name: b.name,
                  team: 'omega' as TeamId,
                  position: b.position,
                  stance: b.stance,
                  health: b.health,
                  maxHealth: b.maxHealth,
                  alive: b.alive,
                  spawnProtectedUntilMs: 0,
                  kills: 0,
                  deaths: 0,
                  score: 0,
                  respawnAtMs: b.respawnAtMs,
                }));

                const outcome = CombatSystem.resolveAuthoritativeShot(
                  shooterEntity,
                  [shooterEntity, ...botEntities],
                  activeWeapon.id,
                  aimDir,
                  sim.kinematic.isAds,
                  sim.shotSeq,
                  activeMap,
                  GameMode.FFA,
                  false,
                  nowMs,
                  2500,
                  sim.rules,
                  eyeOrigin
                );

                const prevLocalHealth = sim.health;
                sim.kills = shooterEntity.kills;
                sim.score = shooterEntity.score;
                sim.health = shooterEntity.health;

                if (shooterEntity.health < prevLocalHealth) {
                  sim.damageFlashAlpha = Math.min(1, sim.damageFlashAlpha + 0.68);
                  sim.cameraTrauma = Math.min(0.95, sim.cameraTrauma + 0.48);
                  HapticsManager.pulseDamage(
                    cfg.controller.vibrationEnabled,
                    cfg.controller.vibrationIntensity
                  );
                  if (shooterEntity.health <= 0 || !shooterEntity.alive) {
                    sim.deaths += 1;
                    sim.currentStreak = 0;
                    sim.lastShotStatus = 'EXPLOSIVE_SELF_ELIMINATION';
                    // Respawn player at default training spawn with full HP after self-elimination
                    sim.kinematic.position = { x: 0, y: 0, z: -32 };
                    sim.kinematic.velocity = { x: 0, y: 0, z: 0 };
                    sim.health = sim.maxHealth;
                    sim.ghostHealth = sim.maxHealth;
                  }
                }

                const explosionRadius = activeWeapon.projectileConfig?.explosionRadius ?? 0;
                const isProjectileWeapon =
                  activeWeapon.delivery === 'explosive_projectile' ||
                  activeWeapon.delivery === 'projectile' ||
                  explosionRadius > 0;

                for (const ep of outcome.rayEndpoints) {
                  if (isProjectileWeapon) {
                    effectsPool.spawnProjectileLaunch(
                      outcome.origin,
                      ep,
                      activeWeapon.id,
                      explosionRadius,
                      activeWeapon.tracerColor
                    );
                    if (explosionRadius > 0) {
                      const distToPlayer = Math.hypot(
                        ep.x - eyeOrigin.x,
                        ep.y - eyeOrigin.y,
                        ep.z - eyeOrigin.z
                      );
                      AudioManager.playExplosion(distToPlayer, activeWeapon.id === 'rgs50');
                      const shakeFactor = Math.max(0, 1 - distToPlayer / 24);
                      if (shakeFactor > 0) {
                        sim.cameraTrauma = Math.min(
                          0.85,
                          sim.cameraTrauma + shakeFactor * (activeWeapon.id === 'rgs50' ? 0.52 : 0.36)
                        );
                      }
                    }
                  } else {
                    if (cfg.tracersEnabled && !activeWeapon.suppressed) {
                      effectsPool.spawnTracer(outcome.origin, ep, activeWeapon.tracerColor);
                    }
                    if (cfg.particlesEnabled) {
                      const isFloorImpact = ep.y <= 0.08;
                      effectsPool.spawnSurfaceImpact(
                        ep,
                        { x: 0, y: 1, z: 0 },
                        isFloorImpact ? 'floor' : 'metal',
                        activePerfProfile.rank <= 1 ? 4 : 8
                      );
                    }
                  }
                }

                for (const bEnt of botEntities) {
                  const bot = sim.trainingBots.find((tb) => tb.id === bEnt.id);
                  if (bot) {
                    bot.health = bEnt.health;
                    bot.alive = bEnt.alive;
                    bot.respawnAtMs = bEnt.respawnAtMs;
                  }
                }

                if (outcome.hitsByTarget.length === 0) {
                  pendingProfileShotsFired += 1;
                }

                for (const hit of outcome.hitsByTarget) {
                  if (hit.targetId === 'local_player') {
                    continue;
                  }
                  if (hit.blockedByHeadshotsOnly) {
                    sim.hitmarkerType = 'blocked';
                    sim.hitmarkerTimer = 0.25;
                    sim.lastShotStatus = 'HEADSHOTS_ONLY_BLOCKED';
                    continue;
                  }
                  sim.shotsHit += 1;
                  sim.pelletsHit += hit.pelletHits || 1;
                  sim.damageDealt += hit.damageTotal || 0;
                  if (sim.trainingDrill === 'timed_30s') {
                    sim.drillScore += 1;
                    sim.drillBestScore = Math.max(sim.drillBestScore, sim.drillScore);
                  }
                  pendingProfileShotsFired += 1;
                  pendingProfileShotsHit += 1;
                  const vis = remoteActors.get(hit.targetId);
                  if (vis) vis.hitFlashTimer = 0.06;

                  if (hit.killed) {
                    flushPendingShotStats(nowPerf, true);
                    const isHeadshotKill = hit.headshotCount > 0;
                    sim.currentStreak += 1;
                    if (isHeadshotKill) sim.headshotKills += 1;
                    sim.hitmarkerType = 'kill';
                    sim.hitmarkerTimer = 0.28;
                    sim.hitstopTimer = 0.045;
                    sim.lastShotStatus = 'KILL_CONFIRMED';

                    // Authoritative +30 AMMO reserve reward on confirmed Training Range bot elimination
                    const ammoReward = WeaponSystem.grantEliminationReserveAmmo(
                      sim.weaponState,
                      30
                    );
                    sim.combatCallout = {
                      id: `tr_elim_${nowMs}_${hit.targetId}`,
                      isHeadshot: isHeadshotKill,
                      victimName: hit.targetName || 'TRAINING BOT',
                      ammoGranted: ammoReward.ammoGranted,
                      ammoFull: ammoReward.ammoFull,
                      expiresAtMs: Date.now() + 1900,
                    };

                    if (isHeadshotKill) {
                      AudioManager.playHeadshotElimination();
                    } else {
                      AudioManager.playElimination();
                    }
                    AudioManager.playAmmoReward(ammoReward.ammoFull);
                    HapticsManager.pulseKill(
                      cfg.controller.vibrationEnabled,
                      cfg.controller.vibrationIntensity
                    );
                    effectsPool.spawnImpactBurst(hit.hitPosition, 0xef4444, 20);
                    setProfile((prev) =>
                      ProgressionManager.recordElimination(
                        prev,
                        activeWeapon.id,
                        isHeadshotKill,
                        sim.kills
                      )
                    );

                    // Phase A: Server-Authoritative Training Range Reward (Headshot = +10 N-Coins, Normal = 0, Diamonds = ALWAYS 0)
                    const activeToken = settingsRef.current.sessionToken;
                    if (activeToken && sim.trainingSessionId) {
                      const killedBot = sim.trainingBots.find((tb) => tb.id === hit.targetId);
                      const spawnNonce = killedBot ? killedBot.respawnAtMs : nowMs;
                      const killEventId = `tr_elim_${sim.trainingSpawnSeq}_${hit.targetId}_${nowMs}`;
                      fetch('/api/economy/training/elimination', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${activeToken}`,
                        },
                        body: JSON.stringify({
                          sessionId: sim.trainingSessionId,
                          botSpawnId: `${hit.targetId}_${sim.trainingSpawnSeq}_${spawnNonce}`,
                          killEventId,
                          isHeadshot: isHeadshotKill,
                        }),
                      })
                        .then((r) => r.json())
                        .then((d) => {
                          if (d?.wallet) {
                            setProfile((prev) =>
                              ProgressionManager.syncFromServerWallet(prev, d.wallet)
                            );
                          }
                          const rew = d?.reward;
                          if (rew && rew.coinsGranted > 0) {
                            const ts = Date.now();
                            simRef.current.rewardNotifications = [
                              ...simRef.current.rewardNotifications.filter((n) => n.expiresAtMs > ts),
                              {
                                id: `tr_rew_${killEventId}`,
                                kind: 'headshot' as const,
                                title: 'HEADSHOT! TRAINING REWARD',
                                subtitle: hit.targetName || 'TRAINING BOT',
                                coinsDelta: rew.coinsGranted,
                                diamondsDelta: 0,
                                createdAtMs: ts,
                                expiresAtMs: ts + 2500,
                              },
                            ].slice(-4);
                          } else if (rew?.dailyLimitReached) {
                            const ts = Date.now();
                            simRef.current.rewardNotifications = [
                              ...simRef.current.rewardNotifications.filter((n) => n.expiresAtMs > ts),
                              {
                                id: `tr_cap_${killEventId}`,
                                kind: 'daily_limit' as const,
                                title: 'DAILY TRAINING LIMIT REACHED',
                                coinsDelta: 0,
                                diamondsDelta: 0,
                                createdAtMs: ts,
                                expiresAtMs: ts + 2800,
                              },
                            ].slice(-4);
                          }
                        })
                        .catch(() => {});
                    }
                  } else if (hit.headshotCount > 0) {
                    sim.hitmarkerType = 'headshot';
                    sim.hitmarkerTimer = 0.2;
                    sim.lastShotStatus = 'HEADSHOT_HIT';
                    AudioManager.playHitmarker(true);
                  } else {
                    sim.hitmarkerType = 'body';
                    sim.hitmarkerTimer = 0.16;
                    sim.lastShotStatus = 'HIT_CONFIRMED';
                    AudioManager.playHitmarker(false);
                  }
                }

                for (const elim of outcome.eliminations) {
                  sim.killFeed = [elim, ...sim.killFeed].slice(0, 5);
                }
              } else {
                const targetHints = Array.from(remoteActors.values())
                  .filter((a) => a.alive)
                  .map((a) => ({
                    id: a.id,
                    position: { ...a.currentPos },
                    stance: a.stance,
                  }));

                netRef.current?.sendFire({
                  seq: sim.shotSeq,
                  weaponId: activeWeapon.id,
                  aimDir,
                  origin: eyeOrigin,
                  targetHints,
                  isAds: sim.kinematic.isAds,
                  clientTimestamp: nowMs,
                });
                const origin = {
                  x: eyeOrigin.x + _camForward.x * 0.4,
                  y: eyeOrigin.y - 0.08,
                  z: eyeOrigin.z + _camForward.z * 0.4,
                };
                const maxShotDist = activeWeapon.maxRange || 90;
                const mpWallHit = raycastWorld(eyeOrigin, aimDir, maxShotDist, activeMap);
                const mpMaxDist = mpWallHit ? mpWallHit.distance : maxShotDist;
                const mpPlayerHit = raycastPlayerHitboxes(
                  eyeOrigin,
                  aimDir,
                  mpMaxDist,
                  liveEnemyTargetsScratch
                );
                const end = mpPlayerHit
                  ? mpPlayerHit.point
                  : mpWallHit
                  ? mpWallHit.point
                  : {
                      x: eyeOrigin.x + aimDir.x * maxShotDist,
                      y: eyeOrigin.y + aimDir.y * maxShotDist,
                      z: eyeOrigin.z + aimDir.z * maxShotDist,
                    };
                const explosionRadius = activeWeapon.projectileConfig?.explosionRadius ?? 0;
                const isProjectileWeapon =
                  activeWeapon.delivery === 'explosive_projectile' ||
                  activeWeapon.delivery === 'projectile' ||
                  explosionRadius > 0;
                if (isProjectileWeapon) {
                  effectsPool.spawnProjectileLaunch(
                    origin,
                    end,
                    activeWeapon.id,
                    explosionRadius,
                    activeWeapon.tracerColor
                  );
                  if (explosionRadius > 0) {
                    const distToPlayer = Math.hypot(
                      end.x - eyeOrigin.x,
                      end.y - eyeOrigin.y,
                      end.z - eyeOrigin.z
                    );
                    AudioManager.playExplosion(distToPlayer, activeWeapon.id === 'rgs50');
                  }
                } else if (cfg.tracersEnabled && !activeWeapon.suppressed) {
                  effectsPool.spawnTracer(origin, end, activeWeapon.tracerColor);
                }
              }
            } else if (check.reason === 'EMPTY_MAGAZINE') {
              sim.lastShotStatus = 'EMPTY_MAGAZINE';
              AudioManager.playEmptyClick();
              triggerReload();
            } else if (check.reason) {
              sim.lastShotStatus = check.reason;
            }
          }
        } else {
          sim.aimState = 'normal';
          sim.aimHeadshot = false;
          sim.aimDistance = 0;
          sim.aimTargetId = null;

          if (sim.mode === GameMode.TRAINING && nowMs >= sim.respawnAtMs) {
            sim.alive = true;
            sim.health = sim.maxHealth;
            sim.ghostHealth = sim.maxHealth;
            sim.kinematic = createInitialKinematicState({ x: 0, y: 0, z: -32, yaw: Math.PI });
            sim.prevPosition = { ...sim.kinematic.position };
            WeaponSystem.resetAllAmmo(sim.weaponState);
          } else if (sim.mode !== GameMode.TRAINING && nowMs >= sim.respawnAtMs) {
            netRef.current?.sendRespawnRequest();
          }
        }

        if (sim.mode === GameMode.TRAINING) {
          sim.timeRemainingSec = Math.max(
            0,
            600 - Math.floor((nowMs - sim.matchStartMs) / 1000)
          );
          if (sim.trainingDrill === 'timed_30s') {
            sim.drillTimeLeftSec = Math.max(0, sim.drillTimeLeftSec - dt);
            if (sim.drillTimeLeftSec === 0) {
              sim.drillBestScore = Math.max(sim.drillBestScore, sim.drillScore);
              sim.drillScore = 0;
              sim.drillTimeLeftSec = 30;
              resetTrainingBots();
            }
          }

          for (let botIdx = 0; botIdx < sim.trainingBots.length; botIdx++) {
            const bot = sim.trainingBots[botIdx];
            if (!bot.alive) {
              if (nowMs >= bot.respawnAtMs) {
                bot.alive = true;
                bot.health = bot.maxHealth;
                // Select a non-repeating, unobstructed spawn point from TRAINING_SPAWN_POOL away from the player and other bots
                let bestSpawn = TRAINING_SPAWN_POOL[0];
                let bestScore = -Infinity;
                for (const cand of TRAINING_SPAWN_POOL) {
                  const distFromPrev = Math.hypot(
                    cand.x - bot.basePosition.x,
                    cand.z - bot.basePosition.z
                  );
                  if (distFromPrev < 1.5) continue;
                  const distToPlayer = Math.hypot(
                    cand.x - sim.kinematic.position.x,
                    cand.z - sim.kinematic.position.z
                  );
                  let minOtherBotDist = Infinity;
                  for (const other of sim.trainingBots) {
                    if (other.id === bot.id || !other.alive) continue;
                    const d = Math.hypot(cand.x - other.position.x, cand.z - other.position.z);
                    if (d < minOtherBotDist) minOtherBotDist = d;
                  }
                  const overlapPenalty = minOtherBotDist < 4.5 ? (4.5 - minOtherBotDist) * 30 : 0;
                  const playerPenalty = distToPlayer < 9.0 ? (9.0 - distToPlayer) * 20 : 0;
                  const score =
                    Math.min(36, distToPlayer) -
                    overlapPenalty -
                    playerPenalty +
                    (Math.random() * 4 - 2);
                  if (score > bestScore) {
                    bestScore = score;
                    bestSpawn = cand;
                  }
                }
                bot.basePosition = { ...bestSpawn };
                bot.position = { ...bestSpawn };
                bot.ammo = bot.maxAmmo;
                bot.isReloading = false;
                bot.reloadRemainingSec = 0;
              }
            } else {
              bot.phase += simDt * bot.patrolSpeed;
              if (bot.archetype === 'strafer') {
                bot.position.x =
                  bot.basePosition.x + Math.sin(bot.phase) * bot.patrolAmplitude.x;
                bot.position.z = bot.basePosition.z;
              } else if (bot.archetype === 'flanker') {
                bot.position.x =
                  bot.basePosition.x + Math.cos(bot.phase * 0.8) * bot.patrolAmplitude.x;
                bot.position.z =
                  bot.basePosition.z + Math.sin(bot.phase) * bot.patrolAmplitude.z;
              } else if (bot.archetype === 'charger') {
                bot.position.x =
                  bot.basePosition.x + Math.sin(bot.phase) * bot.patrolAmplitude.x;
                bot.position.z =
                  bot.basePosition.z + Math.cos(bot.phase) * bot.patrolAmplitude.z;
              }
              const dx = sim.kinematic.position.x - bot.position.x;
              const dz = sim.kinematic.position.z - bot.position.z;
              const distH = Math.max(1, Math.hypot(dx, dz));
              bot.yaw = Math.atan2(-dx, -dz);
              bot.pitch = Math.atan2(-(sim.kinematic.position.y - bot.position.y), distH);

              // Training bot combat animation cycle: periodic weapon swap, two-handed ADS, firing bursts, and left-hand magazine reload
              bot.switchCooldownSec -= simDt;
              if (bot.switchCooldownSec <= 0 && !bot.isReloading) {
                const prevPrimary = bot.weaponId;
                bot.weaponId = bot.secondaryWeaponId;
                bot.secondaryWeaponId = prevPrimary;
                bot.maxAmmo = Math.min(8, WEAPONS[bot.weaponId]?.magazineSize || 6);
                bot.ammo = bot.maxAmmo;
                bot.switchCooldownSec = 8.5 + Math.random() * 4.0;
                bot.attackCooldown = 0.65;
              }

              if (bot.isReloading) {
                bot.reloadRemainingSec -= simDt;
                if (bot.reloadRemainingSec <= 0) {
                  bot.isReloading = false;
                  bot.reloadRemainingSec = 0;
                  bot.ammo = bot.maxAmmo;
                  bot.attackCooldown = 0.45;
                }
              } else {
                bot.attackCooldown -= simDt;
                bot.isAds = Math.sin(bot.phase * 0.7) > -0.25;
                if (bot.attackCooldown <= 0) {
                  if (bot.ammo > 0) {
                    bot.ammo -= 1;
                    const botWep = WEAPONS[bot.weaponId] || WEAPONS.assault_rifle;
                    const fireInterval = Math.max(
                      0.22,
                      Math.min(1.1, 60 / Math.max(60, botWep.rpm || 450))
                    );
                    bot.attackCooldown =
                      bot.ammo === 0 ? 0.25 : fireInterval * (botWep.Automatic ? 1.35 : 1.75);
                    const botActor = remoteActors.get(bot.id);
                    const muzzleOrigin = {
                      x: bot.position.x - Math.sin(bot.yaw) * 0.65,
                      y: bot.position.y + 1.24,
                      z: bot.position.z - Math.cos(bot.yaw) * 0.65,
                    };
                    const dirToPlayer = {
                      x: (sim.kinematic.position.x - muzzleOrigin.x) / distH,
                      y: (sim.kinematic.position.y + 1.2 - muzzleOrigin.y) / distH,
                      z: (sim.kinematic.position.z - muzzleOrigin.z) / distH,
                    };
                    const dirLen = Math.max(
                      1e-4,
                      Math.hypot(dirToPlayer.x, dirToPlayer.y, dirToPlayer.z)
                    );
                    dirToPlayer.x /= dirLen;
                    dirToPlayer.y /= dirLen;
                    dirToPlayer.z /= dirLen;
                    const botArenaMap = getMapById(sim.mapId);
                    const losWallHit = raycastWorld(
                      muzzleOrigin,
                      dirToPlayer,
                      distH,
                      botArenaMap
                    );
                    const hasLineOfSight =
                      !losWallHit || losWallHit.distance >= distH - 0.85;
                    if (hasLineOfSight && botActor) {
                      botActor.anim.fireTimer = 0.14;
                      botActor.anim.postFireCycleTimer = 0.55;
                      const botShotNowMs = Date.now();
                      sim.actorLastShotAtMs.set(bot.id, botShotNowMs);
                      if (distH <= 48) {
                        sim.gunfireThreatEvents.push({
                          id: `botshot_${botShotNowMs}_${Math.random().toString(36).slice(2, 6)}`,
                          sourcePos: { ...muzzleOrigin },
                          shooterId: bot.id,
                          tier: distH <= 18 ? 'incoming_fire' : 'nearby_gunfire',
                          createdAtMs: botShotNowMs,
                          expiresAtMs: botShotNowMs + 800,
                          distanceMeters: distH,
                        });
                        if (sim.gunfireThreatEvents.length > 32) {
                          sim.gunfireThreatEvents.splice(0, sim.gunfireThreatEvents.length - 32);
                        }
                      }
                    }
                    if (hasLineOfSight && cfg.tracersEnabled && distH < 52) {
                      const spreadX = (Math.random() - 0.5) * 1.1;
                      const tracerEnd = {
                        x: muzzleOrigin.x + dirToPlayer.x * Math.min(18, distH) + spreadX,
                        y: muzzleOrigin.y + dirToPlayer.y * Math.min(18, distH) + (Math.random() - 0.5) * 0.4,
                        z: muzzleOrigin.z + dirToPlayer.z * Math.min(18, distH),
                      };
                      effectsPool.spawnTracer(muzzleOrigin, tracerEnd, botWep.tracerColor);
                    }
                  } else {
                    bot.isReloading = true;
                    bot.reloadRemainingSec = Math.max(
                      1.35,
                      Math.min(2.2, WEAPONS[bot.weaponId]?.reloadDurationSec || 1.8)
                    );
                  }
                }
              }
            }

            const botTeam: TeamId = botIdx % 2 === 0 ? 'alpha' : 'omega';
            const botSkinId =
              botTeam === 'alpha' ? 'char_vanguard_default' : 'char_kuro_oni_omega';
            const botWeaponSkin = ProgressionManager.getEffectiveSkinForWeapon(
              profileRef.current,
              bot.weaponId
            );
            syncActorMesh(
              bot.id,
              bot.name,
              botTeam,
              bot.position,
              bot.yaw,
              bot.stance,
              bot.alive,
              bot.archetype,
              bot.weaponId,
              bot.isReloading,
              bot.isAds,
              false,
              bot.pitch,
              botSkinId,
              botWeaponSkin
            );
          }
        } else {
          activeRemoteIdsScratch.clear();
          for (const sp of sim.serverPlayers) {
            if (sp.id === netRef.current?.playerId) continue;
            activeRemoteIdsScratch.add(sp.id);
            syncActorMesh(
              sp.id,
              sp.name,
              sp.team,
              sp.position,
              sp.aimYaw ?? sp.yaw,
              sp.stance,
              sp.alive,
              'strafer',
              sp.weaponId,
              sp.isReloading,
              sp.isAds,
              sp.isSprinting,
              sp.aimPitch ?? sp.pitch,
              sp.characterSkin,
              sp.weaponSkin && sp.weaponSkin !== 'skin_factory'
                ? sp.weaponSkin
                : ProgressionManager.getEffectiveSkinForWeapon(profileRef.current, sp.weaponId),
              sp.velocity
            );
          }
          for (const [id, actor] of remoteActors.entries()) {
            if (!activeRemoteIdsScratch.has(id)) {
              scene.remove(actor.rig.root);
              disposeCharacterRig(actor.rig);
              remoteActors.delete(id);
            }
          }
        }

        const interpFactor = 1 - Math.exp(-20 * dt);
        for (const actor of remoteActors.values()) {
          const prevX = actor.currentPos.x;
          const prevZ = actor.currentPos.z;
          const vel = actor.targetVelocity || { x: 0, y: 0, z: 0 };
          const leadX = actor.targetPos.x + vel.x * 0.022;
          const leadY = actor.targetPos.y;
          const leadZ = actor.targetPos.z + vel.z * 0.022;
          actor.currentPos.x += (leadX - actor.currentPos.x) * interpFactor;
          actor.currentPos.y += (leadY - actor.currentPos.y) * interpFactor;
          actor.currentPos.z += (leadZ - actor.currentPos.z) * interpFactor;

          // Shortest-arc yaw interpolation so remote characters never spin 360 degrees when crossing +-PI
          const yawDiff = Math.atan2(
            Math.sin(actor.targetYaw - actor.currentYaw),
            Math.cos(actor.targetYaw - actor.currentYaw)
          );
          actor.currentYaw = Math.atan2(
            Math.sin(actor.currentYaw + yawDiff * interpFactor),
            Math.cos(actor.currentYaw + yawDiff * interpFactor)
          );

          const vx = (actor.currentPos.x - prevX) / Math.max(0.004, dt);
          const vz = (actor.currentPos.z - prevZ) / Math.max(0.004, dt);
          const moveDelta = Math.hypot(actor.currentPos.x - prevX, actor.currentPos.z - prevZ);
          const horizSpeed = moveDelta / Math.max(0.004, dt);
          actor.walkPhase += moveDelta * 4.5 + dt * 1.4;

          actor.rig.root.position.set(
            actor.currentPos.x,
            actor.currentPos.y,
            actor.currentPos.z
          );
          actor.rig.root.rotation.y = actor.currentYaw;

          if (!actor.alive && actor.koTimer > 0) {
            actor.koTimer = Math.max(0, actor.koTimer - dt);
          }

          const distSqToCam =
            (actor.currentPos.x - sim.kinematic.position.x) *
              (actor.currentPos.x - sim.kinematic.position.x) +
            (actor.currentPos.z - sim.kinematic.position.z) *
              (actor.currentPos.z - sim.kinematic.position.z);
          const actorLod = AdaptiveGraphicsManager.getRemoteActorLod(
            distSqToCam,
            renderFrameCounter,
            actor.id.length
          );

          if (actorLod.shouldUpdateAnimation) {
            const animDt =
              actorLod.tier === 'full'
                ? dt
                : actorLod.tier === 'throttled'
                  ? Math.min(0.08, dt * 2)
                  : Math.min(0.12, dt * Math.max(2, activePerfProfile.distantAnimSkipFrames));
            CharacterAnimator.updateActorAnimation(actor.rig, actor.anim, {
              dt: animDt,
              alive: actor.alive,
              koTimer: actor.koTimer,
              stance: actor.stance,
              worldY: actor.currentPos.y,
              horizSpeed,
              velocityX: vel.x !== 0 || vel.z !== 0 ? vel.x : vx,
              velocityY: vel.y,
              velocityZ: vel.x !== 0 || vel.z !== 0 ? vel.z : vz,
              yaw: actor.currentYaw,
              isSprinting: Boolean(actor.isSprinting) || horizSpeed > 8.0,
              isReloading: Boolean(actor.isReloading),
              isAds: Boolean(actor.isAds),
              pitch: actor.pitch ?? 0,
              weaponId: actor.equippedWeaponId,
            });
          }
          if (actorLod.shouldUpdateCosmetics) {
            updateAnimatedCharacterSuit(actor.rig, nowPerf * 0.001);
          }

          if (actor.weaponSkin && actor.rig.gunProp && actor.alive) {
            if (
              actorLod.shouldUpdateCosmetics ||
              actor.rig.gunProp.userData.__appliedWeaponSkinId !== actor.weaponSkin
            ) {
              updateAnimatedWeaponSkinOnGroup(
                actor.rig.gunProp,
                actor.weaponSkin,
                nowPerf * 0.001
              );
            }
          }

          const isTargetLocked =
            actor.alive &&
            sim.aimState === 'target_acquired' &&
            sim.aimTargetId === actor.id &&
            (cfg.crosshair.targetHighlight ?? true);

          if (actor.hitFlashTimer > 0) {
            actor.hitFlashTimer = Math.max(0, actor.hitFlashTimer - dt);
          }
          const desiredFlashMode: 0 | 1 | 2 =
            actor.hitFlashTimer > 0 ? 1 : isTargetLocked ? 2 : 0;
          if (actor.lastFlashMode !== desiredFlashMode) {
            actor.lastFlashMode = desiredFlashMode;
            if (desiredFlashMode === 1) {
              for (const mat of actor.rig.hitFlashMaterials) {
                mat.emissive.setHex(0xffffff);
                mat.emissiveIntensity = 1.4;
              }
            } else if (desiredFlashMode === 2) {
              for (const mat of actor.rig.hitFlashMaterials) {
                mat.emissive.setHex(0xef4444);
                mat.emissiveIntensity = 0.09;
              }
            } else {
              for (const mat of actor.rig.hitFlashMaterials) {
                mat.emissive.setHex(0x000000);
                mat.emissiveIntensity = 0;
              }
            }
          }
        }

        const recoilDamp = 1 - Math.exp(-14 * dt);
        sim.recoilPitchOffset *= 1 - recoilDamp;
        sim.recoilYawOffset *= 1 - recoilDamp;
        sim.weaponKickZ *= 1 - recoilDamp;
        sim.cameraTrauma = Math.max(0, sim.cameraTrauma - dt * 2.4);

        const shakeScale = cfg.reducedMotion ? 0 : sim.cameraTrauma * sim.cameraTrauma * 0.025;
        const shakePitch = (Math.random() - 0.5) * shakeScale;
        const shakeYaw = (Math.random() - 0.5) * shakeScale;
        const slideRoll =
          !cfg.reducedMotion && sim.kinematic.stance === StanceState.SLIDING ? -0.045 : 0;

        // Update Local Player 3D Character Rig ONLY when in 3P mode (eliminates 53-bone rig CPU cost during 1P gameplay)
        const desiredSkinId = profileRef.current.equipped?.character_skin || 'char_vanguard_default';
        const desiredWepId = sim.weaponState.currentWeaponId || 'assault_rifle';
        const desiredWepSkin = ProgressionManager.getEffectiveSkinForWeapon(
          profileRef.current,
          desiredWepId
        );
        const localHorizSpeed = Math.hypot(sim.kinematic.velocity.x, sim.kinematic.velocity.z);
        const isLocalRigVisibleNow = sim.alive && cameraPerspectiveRef.current === '3p';

        if (isLocalRigVisibleNow) {
          const rig3p = ensureLocalPlayerRig();
          if (localCharSkinId !== desiredSkinId) {
            localCharSkinId = desiredSkinId;
            applyCharacterSkinToRig(rig3p, localCharSkinId, 'alpha');
          }
          if (localCharWeaponId !== desiredWepId || localCharWeaponSkin !== desiredWepSkin) {
            if (localCharWeaponId !== desiredWepId) {
              localPlayerAnim.switchTimer = 0.42;
            }
            localCharWeaponId = desiredWepId;
            localCharWeaponSkin = desiredWepSkin;
            updateCharacterWeaponProp(rig3p, localCharWeaponId, localCharWeaponSkin);
          }
          if (sim.muzzleFlashTimer > 0) {
            localPlayerAnim.fireTimer = Math.max(localPlayerAnim.fireTimer, 0.12);
            localPlayerAnim.postFireCycleTimer = 0.45;
          }
          rig3p.root.position.set(
            sim.kinematic.position.x,
            sim.kinematic.position.y,
            sim.kinematic.position.z
          );
          rig3p.root.rotation.y = sim.kinematic.yaw;
          CharacterAnimator.updateActorAnimation(rig3p, localPlayerAnim, {
            dt,
            alive: sim.alive,
            koTimer: sim.alive ? 0 : 0.3,
            stance: sim.kinematic.stance,
            worldY: sim.kinematic.position.y,
            horizSpeed: localHorizSpeed,
            velocityX: sim.kinematic.velocity.x,
            velocityY: sim.kinematic.velocity.y,
            velocityZ: sim.kinematic.velocity.z,
            yaw: sim.kinematic.yaw,
            isGrounded: sim.kinematic.isGrounded,
            isRunning: localHorizSpeed > 5.4 && !sim.kinematic.isSprinting,
            isSprinting: Boolean(sim.kinematic.isSprinting),
            isReloading: Boolean(sim.weaponState.isReloading),
            isInspecting: sim.inspectTimer > 0,
            isAds: Boolean(sim.kinematic.isAds) && !sim.isWeaponHolstered,
            pitch: sim.kinematic.pitch,
            aimPitch: sim.kinematic.pitch,
            weaponId: localCharWeaponId,
            isUnarmed: sim.isWeaponHolstered,
          });
          // Phase-locked surface-dependent footsteps driven by CharacterAnimator stride crossings in 3P
          if (
            sim.kinematic.isGrounded &&
            sim.kinematic.stance !== StanceState.SLIDING &&
            localPlayerAnim.footContactEvent
          ) {
            const stepSurface = resolveFootstepSurface(
              sim.mapId,
              sim.kinematic.position.y,
              sim.kinematic.position.x,
              sim.kinematic.position.z
            );
            AudioManager.playFootstep(
              Boolean(sim.kinematic.isSprinting),
              stepSurface,
              localPlayerAnim.footContactEvent,
              true
            );
            if (cfg.particlesEnabled) {
              surfaceParticles.emitFootstep(
                sim.kinematic.position,
                sim.kinematic.velocity,
                sim.mapId,
                stepSurface,
                Boolean(sim.kinematic.isSprinting),
                localPlayerAnim.footContactEvent
              );
            }
          }
          if (rig3p.gunProp) {
            rig3p.gunProp.visible = !sim.isWeaponHolstered;
          }
          updateAnimatedCharacterSuit(rig3p, nowPerf * 0.001);
          if (rig3p.gunProp && localCharWeaponSkin && !sim.isWeaponHolstered) {
            updateAnimatedWeaponSkinOnGroup(
              rig3p.gunProp,
              localCharWeaponSkin,
              nowPerf * 0.001
            );
          }
        }

        // Strictly keep localPlayerRig hidden in 1P mode (CharacterAnimator sets rig.root.visible = true when alive)
        if (localPlayerRig) {
          localPlayerRig.root.visible = isLocalRigVisibleNow;
        }

        const activeWeapon = WEAPONS[sim.weaponState.currentWeaponId] || WEAPONS.assault_rifle;
        let adsTargetFov = activeWeapon.adsFov;
        if (
          activeWeapon.hasScope &&
          activeWeapon.scopeZoomLevels &&
          activeWeapon.scopeZoomLevels.length > 0
        ) {
          const zMult =
            activeWeapon.scopeZoomLevels[
              scopeZoomIndexRef.current % activeWeapon.scopeZoomLevels.length
            ] || 4;
          adsTargetFov = Math.max(10, Math.min(45, Math.round(cfg.fov / (zMult * 0.65))));
        }

        if (cameraPerspectiveRef.current === '3p') {
          _localFootPos.set(
            sim.kinematic.position.x,
            sim.kinematic.position.y,
            sim.kinematic.position.z
          );
          const opMetrics = getOperatorBoundingMetrics(localCharSkinId);
          ThirdPersonCameraRig.update(camera, tpCameraState, {
            dt,
            playerPos: _localFootPos,
            velocityY: sim.kinematic.velocity.y,
            horizSpeed: localHorizSpeed,
            yaw: sim.kinematic.yaw + sim.recoilYawOffset + shakeYaw,
            pitch: sim.kinematic.pitch + sim.recoilPitchOffset + shakePitch,
            eyeHeight: getStanceEyeHeight(sim.kinematic.stance),
            isGrounded: sim.kinematic.isGrounded,
            isSprinting: Boolean(sim.kinematic.isSprinting),
            isAds: Boolean(sim.kinematic.isAds),
            isSliding: sim.kinematic.stance === StanceState.SLIDING,
            mapId: sim.mapId,
            characterHeight: opMetrics.height,
            characterRadius: opMetrics.radius,
            baseFov: cfg.fov,
          });
          const tpTargetFov = sim.kinematic.isAds
            ? Math.max(58, adsTargetFov)
            : cfg.fov + (cfg.reducedMotion ? 0 : tpCameraState.fovOffsetDeg);
          if (Math.abs(camera.fov - tpTargetFov) > 0.05) {
            camera.fov = THREE.MathUtils.damp(camera.fov, tpTargetFov, 14, dt);
            camera.updateProjectionMatrix();
          }
        } else {
          if (tpCameraState.initialized) {
            tpCameraState.initialized = false;
            camera.position.set(
              sim.kinematic.position.x,
              sim.kinematic.position.y + getStanceEyeHeight(sim.kinematic.stance),
              sim.kinematic.position.z
            );
            camera.rotation.z = slideRoll;
          }
          camera.rotation.order = 'YXZ';
          camera.rotation.y = sim.kinematic.yaw + sim.recoilYawOffset + shakeYaw;
          camera.rotation.x = sim.kinematic.pitch + sim.recoilPitchOffset + shakePitch;
          camera.rotation.z = THREE.MathUtils.damp(camera.rotation.z, slideRoll, 12, dt);

          const targetFov = sim.kinematic.isAds ? adsTargetFov : cfg.fov;
          if (Math.abs(camera.fov - targetFov) > 0.05) {
            camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 16, dt);
            camera.updateProjectionMatrix();
          } else if (camera.fov !== targetFov) {
            camera.fov = targetFov;
            camera.updateProjectionMatrix();
          }
        }

        // Step pure allocation-free First-Person Weapon & Hand Animation Controller once per frame
        const curReloadProgFrame = sim.weaponState.isReloading
          ? 1 -
            Math.min(
              1,
              Math.max(0, sim.weaponState.reloadEndTimeMs - nowMs) /
                Math.max(
                  150,
                  activeWeapon.reloadDurationSec * 1000 * (sim.rules.reloadMultiplier || 1.0)
                )
            )
          : 0;
        const sinceShotSecFrame = sim.lastFirePerfMs > 0 ? (nowPerf - sim.lastFirePerfMs) / 1000 : 99;
        stepFirstPersonAnimController(
          fpAnimState,
          {
            dt,
            nowSec: nowPerf * 0.001,
            weaponId: sim.weaponState.currentWeaponId,
            horizSpeed: localHorizSpeed,
            velX: sim.kinematic.velocity.x,
            velY: sim.kinematic.velocity.y,
            velZ: sim.kinematic.velocity.z,
            yaw: sim.kinematic.yaw,
            pitch: sim.kinematic.pitch,
            isGrounded: sim.kinematic.isGrounded,
            isSprinting: Boolean(sim.kinematic.isSprinting),
            isCrouching: sim.kinematic.stance === StanceState.CROUCHING,
            isSliding: sim.kinematic.stance === StanceState.SLIDING,
            isAds: Boolean(sim.kinematic.isAds),
            isReloading: Boolean(sim.weaponState.isReloading),
            reloadProgress: curReloadProgFrame,
            isFiring: !sim.isWeaponHolstered && (sim.muzzleFlashTimer > 0 || sim.weaponKickZ > 0.008),
            weaponKickZ: sim.weaponKickZ,
            recoilPitchOffset: sim.recoilPitchOffset,
            weaponSwitchRemainingSec: sim.weaponSwitchAnimTimer,
            weaponSwitchDurationSec: 0.24,
            inspectRemainingSec: sim.inspectTimer,
            isHolstered: sim.isWeaponHolstered,
            reducedMotion: Boolean(cfg.reducedMotion),
            sinceFireSec: sinceShotSecFrame,
            animationDetailTier:
              activePerfProfile.rank <= 1
                ? 'reduced'
                : activePerfProfile.rank === 2
                ? 'balanced'
                : 'full',
          },
          fpAnimOut
        );

        // In 1P mode, drive surface-dependent footsteps directly from lightweight stride crossings
        if (
          !isLocalRigVisibleNow &&
          sim.alive &&
          sim.kinematic.isGrounded &&
          sim.kinematic.stance !== StanceState.SLIDING &&
          fpAnimOut.footstepEvent
        ) {
          const stepSurface = resolveFootstepSurface(
            sim.mapId,
            sim.kinematic.position.y,
            sim.kinematic.position.x,
            sim.kinematic.position.z
          );
          AudioManager.playFootstep(
            Boolean(sim.kinematic.isSprinting),
            stepSurface,
            fpAnimOut.footstepEvent,
            true
          );
          if (cfg.particlesEnabled) {
            surfaceParticles.emitFootstep(
              sim.kinematic.position,
              sim.kinematic.velocity,
              sim.mapId,
              stepSurface,
              Boolean(sim.kinematic.isSprinting),
              fpAnimOut.footstepEvent
            );
          }
        }

        // First-Person Weapon Viewmodel Component Animation (Muzzle Flash + Magazine Reload + Bolt/Pump/Revolver/Rotary/Crossbow/Energy Action)
        getOrCreateWeaponModel(sim.weaponState.currentWeaponId);
        for (const [id, entry] of weaponModels.entries()) {
          const isEquipped = id === sim.weaponState.currentWeaponId;
          const actionFamily = classifyWeaponActionFamily(id);
          const isShotgunArch = actionFamily === 'pump_action';
          const isLeverAction = actionFamily === 'lever_action';
          const isRevolver = actionFamily === 'revolver';
          const isBoltSniper = actionFamily === 'bolt_action';
          const isCrossbow = id === 'crossbow';
          const isEnergyBeam = actionFamily === 'energy_beam';
          const isLauncherBreach = actionFamily === 'launcher_breach' && !isCrossbow;
          entry.group.visible =
            isEquipped && !(sim.kinematic.isAds && Boolean(activeWeapon.hasScope));
          if (isEquipped) {
            const activeSkinId = ProgressionManager.getEffectiveSkinForWeapon(
              profileRef.current,
              id
            );
            const activeFinishTier =
              activeSkinId && activeSkinId !== 'wrap_factory_slate' ? 'special' : 'factory';
            // Immediate hand-grip recalibration on weapon, operator, or finish change so no stale grip offset ever leaks
            if (
              lastFpCalibratedWeaponId !== id ||
              entry.group.userData.__appliedOperatorHandSkin !== desiredSkinId ||
              entry.group.userData.__appliedFinishTier !== activeFinishTier
            ) {
              lastFpCalibratedWeaponId = id;
              entry.group.userData.__appliedOperatorHandSkin = desiredSkinId;
              entry.group.userData.__appliedFinishTier = activeFinishTier;
              applyOperatorStyleToFirstPersonHands(entry.group, desiredSkinId, id, activeFinishTier);
              calibrateWeaponRigHands(
                id,
                entry.group,
                entry.baseLeftHandPos,
                desiredSkinId,
                activeFinishTier
              );
              entry.group.userData.__savedHandRestTransforms = false;
            }
            updateAnimatedWeaponSkinOnGroup(entry.group, activeSkinId, nowPerf * 0.001);

            if (sim.muzzleFlashTimer > 0) {
              sim.muzzleFlashTimer = Math.max(0, sim.muzzleFlashTimer - dt);
              entry.muzzleFlash.visible = !isCrossbow;
              entry.muzzleFlash.rotation.z = Math.random() * Math.PI;
            } else {
              entry.muzzleFlash.visible = false;
            }

            if (actionFamily === 'rotary_minigun' && sim.weaponKickZ > 0.002) {
              let barrelAsm = entry.group.userData.__cachedBarrelAssembly as THREE.Object3D | null | undefined;
              if (barrelAsm === undefined) {
                barrelAsm = entry.group.getObjectByName('BARREL_ASSEMBLY') ?? null;
                entry.group.userData.__cachedBarrelAssembly = barrelAsm;
              }
              if (barrelAsm) {
                barrelAsm.rotation.z += dt * 32;
              }
            }

            // Reload lifecycle tracking & clean interruption recovery (weapon switch, sprint, death, holster)
            let activeReloadLeftHandPose: HandFingerPoseName | undefined;
            let activeReloadPalmRollZ: number | undefined;
            let activeReloadPalmPitchX: number | undefined;

            if (
              prevReloadActive &&
              (!sim.weaponState.isReloading ||
                prevReloadWeaponId !== id ||
                sim.isWeaponHolstered ||
                !sim.alive)
            ) {
              // Ensure previous weapon rig (if still cached) resets magazine/bolt/left-hand cleanly on cancel
              const prevEntry = weaponModels.get(prevReloadWeaponId);
              if (prevEntry) {
                prevEntry.magazineMesh.position.copy(prevEntry.baseMagPos);
                prevEntry.magazineMesh.rotation.set(0, 0, 0);
                prevEntry.magazineMesh.visible = true;
                prevEntry.boltOrPumpMesh.position.copy(prevEntry.baseBoltPos);
                prevEntry.boltOrPumpMesh.rotation.set(0, 0, 0);
                prevEntry.leftHandGroup.position.copy(prevEntry.baseLeftHandPos);
              }
              prevReloadActive = false;
              prevReloadProg = -1;
            }

            if (sim.weaponState.isReloading && !sim.isWeaponHolstered && sim.alive) {
              const totalReloadMs = Math.max(
                150,
                activeWeapon.reloadDurationSec * 1000 * (sim.rules.reloadMultiplier || 1.0)
              );
              const remainingMs = Math.max(0, sim.weaponState.reloadEndTimeMs - nowMs);
              const rProg = 1 - Math.min(1, remainingMs / totalReloadMs);

              if (!prevReloadActive || prevReloadWeaponId !== id || rProg < prevReloadProg - 0.15) {
                prevReloadActive = true;
                prevReloadWeaponId = id;
                prevReloadProg = -0.001;
              }

              // Dispatch synchronized mid-reload mechanical audio cues once per threshold crossing
              const firedEvents = collectReloadEventsBetween(id, prevReloadProg, rProg);
              for (let ei = 0; ei < firedEvents.length; ei++) {
                const cue = firedEvents[ei].audioCue;
                if (cue !== 'start' && cue !== 'complete') {
                  AudioManager.playReload(cue, id);
                }
              }
              prevReloadProg = rProg;

              if (
                evaluateWeaponReloadFrame(
                  id,
                  rProg,
                  entry.baseMagPos,
                  entry.baseBoltPos,
                  entry.baseLeftHandPos,
                  fpReloadEval
                )
              ) {
                // Universal 92-Weapon 5-Stage Reload Choreography (canonical 10 bespoke + 82 weapon-specific profiles)
                entry.magazineMesh.visible = fpReloadEval.magVisible;
                entry.magazineMesh.position.set(
                  entry.baseMagPos.x + fpReloadEval.magOffsetX,
                  entry.baseMagPos.y + fpReloadEval.magOffsetY,
                  entry.baseMagPos.z + fpReloadEval.magOffsetZ
                );
                entry.magazineMesh.rotation.set(
                  fpReloadEval.magRotX,
                  fpReloadEval.magRotY,
                  fpReloadEval.magRotZ
                );

                entry.boltOrPumpMesh.position.set(
                  entry.baseBoltPos.x + fpReloadEval.boltOffsetX,
                  entry.baseBoltPos.y + fpReloadEval.boltOffsetY,
                  entry.baseBoltPos.z + fpReloadEval.boltOffsetZ
                );
                entry.boltOrPumpMesh.rotation.set(
                  fpReloadEval.boltRotX,
                  fpReloadEval.boltRotY,
                  fpReloadEval.boltRotZ
                );

                entry.leftHandGroup.position.set(
                  fpReloadEval.leftHandTargetX,
                  fpReloadEval.leftHandTargetY,
                  fpReloadEval.leftHandTargetZ
                );
                activeReloadLeftHandPose = fpReloadEval.leftHandPose;
                activeReloadPalmRollZ = fpReloadEval.leftHandPalmRollZ;
                activeReloadPalmPitchX = fpReloadEval.leftHandPalmPitchX;
              } else if (isShotgunArch || isLeverAction) {
                // Shotgun / Lever-Action: shell insertion pulse + final pump/lever rack
                const pumpCycle = rProg > 0.78 ? Math.sin(((rProg - 0.78) / 0.22) * Math.PI) : 0;
                entry.boltOrPumpMesh.position.z = entry.baseBoltPos.z + pumpCycle * 0.075;
                entry.boltOrPumpMesh.rotation.set(
                  isLeverAction ? pumpCycle * 0.68 : 0,
                  0,
                  0
                );
                entry.leftHandGroup.position.z =
                  entry.baseLeftHandPos.z + pumpCycle * 0.075 + Math.sin(rProg * Math.PI * 3) * 0.03;
                entry.leftHandGroup.position.y =
                  entry.baseLeftHandPos.y - Math.abs(Math.sin(rProg * Math.PI * 3)) * 0.045;
              } else if (isRevolver) {
                // Revolver / MGL-140 / M32 / RG-6: swing-out cylinder reload + snap shut
                const swing =
                  rProg < 0.2 ? rProg / 0.2 : rProg > 0.78 ? Math.max(0, (1 - rProg) / 0.22) : 1;
                entry.magazineMesh.position.x = entry.baseMagPos.x - swing * 0.036;
                entry.magazineMesh.rotation.z = swing * 0.72;
                entry.leftHandGroup.position.x = entry.baseLeftHandPos.x - swing * 0.04;
                entry.leftHandGroup.position.y =
                  entry.baseLeftHandPos.y - Math.sin(rProg * Math.PI) * 0.05;
              } else if (isCrossbow) {
                // Crossbow: draw bowstring sled back to catch (0..0.55) then seat carbon bolt into flight track (0.55..1.0)
                const stringDraw =
                  rProg < 0.55 ? Math.sin((rProg / 0.55) * (Math.PI * 0.5)) : 1.0;
                const boltInsert =
                  rProg >= 0.55 ? 1 - Math.min(1, (rProg - 0.55) / 0.45) : 1.0;
                entry.boltOrPumpMesh.position.z = entry.baseBoltPos.z + stringDraw * 0.12;
                entry.magazineMesh.position.y = entry.baseMagPos.y + boltInsert * 0.045;
                entry.magazineMesh.position.z = entry.baseMagPos.z - boltInsert * 0.14;
                entry.leftHandGroup.position.z =
                  entry.baseLeftHandPos.z + stringDraw * 0.11 - boltInsert * 0.06;
              } else if (isLauncherBreach) {
                entry.magazineMesh.visible = true;
                if (id === 'rgs50') {
                  // RGS-50 Rocket Launcher: bring fresh fin-stabilized rocket warhead up from below (0..0.32),
                  // align with front muzzle and slide warhead rearward into launcher tube (0.32..0.82), then lock latch (0.82..1.0)
                  let warheadOffsetY = 0;
                  let warheadOffsetZ = 0;
                  let warheadPitch = 0;
                  if (rProg < 0.32) {
                    const p = rProg / 0.32;
                    warheadOffsetY = -0.18 * (1 - p);
                    warheadOffsetZ = -0.22;
                    warheadPitch = 0.35 * (1 - p);
                  } else if (rProg < 0.84) {
                    const p = (rProg - 0.32) / 0.52;
                    const smoothP = p * p * (3 - 2 * p);
                    warheadOffsetY = 0;
                    warheadOffsetZ = -0.22 * (1 - smoothP);
                    warheadPitch = 0;
                  }
                  entry.magazineMesh.position.set(
                    entry.baseMagPos.x,
                    entry.baseMagPos.y + warheadOffsetY,
                    entry.baseMagPos.z + warheadOffsetZ
                  );
                  entry.magazineMesh.rotation.set(warheadPitch, 0, 0);
                  const latchPulse = rProg >= 0.82 ? Math.sin(((rProg - 0.82) / 0.18) * Math.PI) : 0;
                  entry.boltOrPumpMesh.position.z = entry.baseBoltPos.z + latchPulse * 0.04;
                  entry.leftHandGroup.position.set(
                    entry.baseLeftHandPos.x,
                    entry.baseLeftHandPos.y + warheadOffsetY * 0.8,
                    entry.baseLeftHandPos.z + warheadOffsetZ * 0.75
                  );
                } else {
                  // Break-open / Side-swing 40mm Grenade Launcher (M79, FGL24):
                  // Tilt barrel open (0..0.22), slide fresh 40mm shell into chamber (0.22..0.76), snap breech shut (0.76..1.0)
                  const breachOpen =
                    rProg < 0.22
                      ? rProg / 0.22
                      : rProg > 0.76
                      ? Math.max(0, (1 - rProg) / 0.24)
                      : 1.0;
                  const shellSlide =
                    rProg < 0.22
                      ? 1.0
                      : rProg < 0.74
                      ? 1.0 - (rProg - 0.22) / 0.52
                      : 0;
                  entry.boltOrPumpMesh.position.z = entry.baseBoltPos.z + breachOpen * 0.045;
                  entry.boltOrPumpMesh.rotation.x = -breachOpen * 0.44;
                  entry.magazineMesh.position.set(
                    entry.baseMagPos.x,
                    entry.baseMagPos.y - shellSlide * 0.095,
                    entry.baseMagPos.z + shellSlide * 0.12
                  );
                  entry.magazineMesh.rotation.set(shellSlide * 0.28, 0, 0);
                  entry.leftHandGroup.position.set(
                    entry.baseLeftHandPos.x,
                    entry.baseLeftHandPos.y - shellSlide * 0.075,
                    entry.baseLeftHandPos.z + shellSlide * 0.09
                  );
                }
              } else {
                // Weapon-family-accurate Magazine Detachment (0..0.38), Fresh Magazine Seat + Lock Snap (0.38..0.75), Charging Handle Rack / HK Bolt Slap (0.75..1.0)
                const isBullpup =
                  id === 'aug' ||
                  id === 'famas' ||
                  id === 'groza' ||
                  id === 'kord';
                const isTopMagP90 = id === 'p90';
                const isRockAndLock =
                  id === 'ak47' ||
                  id === 'an94' ||
                  id === 'bizon' ||
                  id === 'rpk' ||
                  id === 'svd_dragunov' ||
                  id === 'sks';

                const magPhase = rProg < 0.75 ? rProg / 0.75 : 1;
                const magDrop = rProg < 0.75 ? Math.sin(magPhase * Math.PI) : 0;
                const seatSnap =
                  rProg >= 0.6 && rProg < 0.75
                    ? Math.sin(((rProg - 0.6) / 0.15) * Math.PI)
                    : 0;
                const boltPull =
                  rProg >= 0.75 ? Math.sin(((rProg - 0.75) / 0.25) * Math.PI) : 0;

                if (isTopMagP90) {
                  // P90 horizontal top-mounted magazine lifts upward and slides rearward
                  entry.magazineMesh.position.y =
                    entry.baseMagPos.y + magDrop * 0.095 - seatSnap * 0.015;
                  entry.magazineMesh.position.z = entry.baseMagPos.z + magDrop * 0.075;
                  entry.magazineMesh.rotation.x = magDrop * 0.18;
                } else {
                  entry.magazineMesh.position.y =
                    entry.baseMagPos.y - magDrop * 0.185 + seatSnap * 0.018;
                  entry.magazineMesh.position.z =
                    entry.baseMagPos.z +
                    (isBullpup ? 0.045 : isRockAndLock ? -0.04 : 0.03) * magDrop;
                  entry.magazineMesh.rotation.x =
                    (isRockAndLock ? 0.36 : isBullpup ? -0.22 : 0.14) * magDrop;
                }

                entry.boltOrPumpMesh.position.z = entry.baseBoltPos.z + boltPull * 0.078;
                entry.boltOrPumpMesh.rotation.z = isBoltSniper ? -boltPull * 0.85 : 0;

                if (rProg < 0.75) {
                  // Left support hand tracks the actual magazine well (including rear bullpup magwell!)
                  const targetHandX = entry.baseMagPos.x - 0.016;
                  const targetHandY = entry.magazineMesh.position.y - 0.02;
                  const targetHandZ = entry.magazineMesh.position.z;
                  entry.leftHandGroup.position.x = THREE.MathUtils.lerp(
                    entry.baseLeftHandPos.x,
                    targetHandX,
                    magDrop
                  );
                  entry.leftHandGroup.position.y = THREE.MathUtils.lerp(
                    entry.baseLeftHandPos.y,
                    targetHandY,
                    magDrop
                  );
                  entry.leftHandGroup.position.z = THREE.MathUtils.lerp(
                    entry.baseLeftHandPos.z,
                    targetHandZ,
                    magDrop
                  );
                } else {
                  // Left support hand reaches to charging handle / bolt release and racks it
                  entry.leftHandGroup.position.x = THREE.MathUtils.lerp(
                    entry.baseLeftHandPos.x,
                    entry.baseBoltPos.x - 0.02,
                    boltPull
                  );
                  entry.leftHandGroup.position.y = THREE.MathUtils.lerp(
                    entry.baseLeftHandPos.y,
                    entry.baseBoltPos.y - 0.01,
                    boltPull
                  );
                  entry.leftHandGroup.position.z = THREE.MathUtils.lerp(
                    entry.baseLeftHandPos.z,
                    entry.baseBoltPos.z + 0.075,
                    boltPull
                  );
                }
              }
            } else {
              // Post-shot mechanical cycling animations (Shotgun Pump Fore-End Rack, 4-Stage Sniper Bolt Lift-Pull-Push-Lock, Lever-Action Loop, Revolver Cylinder Index, Launcher Warhead Launch)
              const fireKick = Math.min(0.068, sim.weaponKickZ * 1.38);
              const sinceFireSec = sim.lastFirePerfMs > 0 ? (nowPerf - sim.lastFirePerfMs) / 1000 : 99;
              entry.magazineMesh.position.copy(entry.baseMagPos);
              entry.magazineMesh.rotation.set(0, 0, 0);
              const curSlotAmmo =
                sim.weaponState.slots[id]?.ammo ?? activeWeapon.magazineSize;
              // On RGS-50, when the rocket has been fired (ammo === 0), the protruding warhead is gone until reload!
              if (id === 'rgs50') {
                entry.magazineMesh.visible = curSlotAmmo > 0;
              } else {
                entry.magazineMesh.visible = true;
              }

              if (isShotgunArch && sinceFireSec < 0.52) {
                // Shotgun Pump Cycle: 0..0.11s recoil -> 0.11..0.30s pump pull back -> 0.30..0.48s pump push forward
                const pumpPhase =
                  sinceFireSec < 0.1
                    ? 0
                    : sinceFireSec < 0.3
                    ? Math.sin(((sinceFireSec - 0.1) / 0.2) * (Math.PI * 0.5))
                    : Math.cos(((sinceFireSec - 0.3) / 0.22) * (Math.PI * 0.5));
                const pumpStrokeZ = Math.max(0, pumpPhase) * 0.092;
                entry.boltOrPumpMesh.position.set(
                  entry.baseBoltPos.x,
                  entry.baseBoltPos.y,
                  entry.baseBoltPos.z + pumpStrokeZ + fireKick * 0.35
                );
                entry.boltOrPumpMesh.rotation.set(0, 0, 0);
                entry.leftHandGroup.position.set(
                  entry.baseLeftHandPos.x,
                  entry.baseLeftHandPos.y - pumpPhase * 0.012,
                  entry.baseLeftHandPos.z + pumpStrokeZ
                );
              } else if (isBoltSniper && sinceFireSec < 0.72) {
                // 4-Stage Bolt-Action Sniper Cycle:
                // 0.10..0.24s lift bolt handle -> 0.24..0.44s pull bolt rearward -> 0.44..0.60s push forward -> 0.60..0.72s lock handle down
                let boltLift = 0;
                let boltSlide = 0;
                if (sinceFireSec >= 0.1 && sinceFireSec < 0.24) {
                  boltLift = (sinceFireSec - 0.1) / 0.14;
                } else if (sinceFireSec >= 0.24 && sinceFireSec < 0.44) {
                  boltLift = 1;
                  boltSlide = Math.sin(((sinceFireSec - 0.24) / 0.2) * (Math.PI * 0.5));
                } else if (sinceFireSec >= 0.44 && sinceFireSec < 0.6) {
                  boltLift = 1;
                  boltSlide = Math.cos(((sinceFireSec - 0.44) / 0.16) * (Math.PI * 0.5));
                } else if (sinceFireSec >= 0.6 && sinceFireSec < 0.72) {
                  boltLift = 1 - (sinceFireSec - 0.6) / 0.12;
                }
                entry.boltOrPumpMesh.position.set(
                  entry.baseBoltPos.x,
                  entry.baseBoltPos.y,
                  entry.baseBoltPos.z + boltSlide * 0.082 + fireKick * 0.4
                );
                entry.boltOrPumpMesh.rotation.set(0, 0, -boltLift * 0.95);
                entry.leftHandGroup.position.copy(entry.baseLeftHandPos);
              } else if (isLeverAction && sinceFireSec < 0.48) {
                const leverPhase =
                  sinceFireSec > 0.08 ? Math.sin(((sinceFireSec - 0.08) / 0.4) * Math.PI) : 0;
                entry.boltOrPumpMesh.position.set(
                  entry.baseBoltPos.x,
                  entry.baseBoltPos.y - leverPhase * 0.018,
                  entry.baseBoltPos.z + leverPhase * 0.045
                );
                entry.boltOrPumpMesh.rotation.set(leverPhase * 0.78, 0, 0);
                entry.leftHandGroup.position.copy(entry.baseLeftHandPos);
              } else if (isRevolver) {
                // 6-Chamber Revolving Drum (MGL-140 / Revolvers): index 60 degrees per shotFired
                const shotsFired = Math.max(0, activeWeapon.magazineSize - curSlotAmmo);
                const stepTransition =
                  sinceFireSec < 0.22 ? 1 - sinceFireSec / 0.22 : 0;
                const cylAngle = (shotsFired - stepTransition) * (Math.PI / 3);
                entry.magazineMesh.rotation.set(0, 0, cylAngle);
                entry.boltOrPumpMesh.position.set(
                  entry.baseBoltPos.x,
                  entry.baseBoltPos.y,
                  entry.baseBoltPos.z + fireKick
                );
                entry.leftHandGroup.position.copy(entry.baseLeftHandPos);
              } else {
                const stringSnapZ = isCrossbow ? -fireKick * 1.9 : fireKick;
                const energyPulseY =
                  isEnergyBeam && fireKick > 0.002
                    ? Math.sin(nowPerf * 0.055) * 0.0035
                    : 0;
                entry.boltOrPumpMesh.position.set(
                  entry.baseBoltPos.x,
                  entry.baseBoltPos.y + energyPulseY,
                  entry.baseBoltPos.z + stringSnapZ
                );
                entry.boltOrPumpMesh.rotation.set(0, 0, 0);
                entry.leftHandGroup.position.copy(entry.baseLeftHandPos);
              }
            }

            // Animate 5-finger articulated trigger & support hands (index trigger squeeze, mag grab, bolt rack, sprint/ADS tension)
            const curReloadProg = curReloadProgFrame;
            // Toggle 1P holstered / unarmed relaxed open-hand posture vs equipped rifle grip (O(1) cached lookup)
            let rHand = entry.group.userData.__cachedRightHand as THREE.Object3D | null | undefined;
            if (rHand === undefined) {
              rHand = entry.group.getObjectByName('RIGHT_HAND') ?? null;
              entry.group.userData.__cachedRightHand = rHand;
            }
            if (!entry.group.userData.__savedHandRestTransforms && rHand) {
              entry.group.userData.__savedHandRestTransforms = true;
              entry.group.userData.__baseLeftHandRot = entry.leftHandGroup.rotation.clone();
              entry.group.userData.__baseRightHandPos = rHand.position.clone();
              entry.group.userData.__baseRightHandRot = rHand.rotation.clone();
            }
            if (sim.isWeaponHolstered) {
              for (const child of entry.group.children) {
                if (child.name !== 'LEFT_HAND' && child.name !== 'RIGHT_HAND') {
                  if (child.userData.__preHolsterVisible === undefined) {
                    child.userData.__preHolsterVisible = child.visible;
                  }
                  child.visible = false;
                } else {
                  child.visible = true;
                }
              }
              entry.leftHandGroup.position.set(-0.22, -0.05, -0.18);
              entry.leftHandGroup.rotation.set(-0.18, 0.32, -0.22);
              if (rHand) {
                rHand.position.set(0.04, -0.05, -0.18);
                rHand.rotation.set(-0.18, -0.32, 0.22);
              }
            } else if (entry.group.userData.__savedHandRestTransforms) {
              for (const child of entry.group.children) {
                if (
                  child.name !== 'LEFT_HAND' &&
                  child.name !== 'RIGHT_HAND' &&
                  child.name !== 'MUZZLE_EFFECT_ORIGIN' &&
                  child.userData.__preHolsterVisible !== undefined
                ) {
                  child.visible = child.userData.__preHolsterVisible;
                  delete child.userData.__preHolsterVisible;
                }
              }
              if (entry.group.userData.__baseLeftHandRot) {
                entry.leftHandGroup.rotation.copy(entry.group.userData.__baseLeftHandRot);
              }
              if (rHand && entry.group.userData.__baseRightHandPos && entry.group.userData.__baseRightHandRot) {
                rHand.position.copy(entry.group.userData.__baseRightHandPos);
                rHand.rotation.copy(entry.group.userData.__baseRightHandRot);
              }
            }

            updateFirstPersonHandsAnimation(id, entry.group, {
              isFiring: !sim.isWeaponHolstered && (sim.muzzleFlashTimer > 0 || sim.weaponKickZ > 0.008),
              fireKickNormalized: sim.isWeaponHolstered ? 0 : Math.min(1, sim.weaponKickZ * 22),
              isReloading: !sim.isWeaponHolstered && sim.weaponState.isReloading,
              reloadProgress: curReloadProg,
              isAds: !sim.isWeaponHolstered && sim.kinematic.isAds,
              isSprinting: Boolean(sim.kinematic.isSprinting),
              isInspecting: sim.inspectTimer > 0,
              isHolstered: sim.isWeaponHolstered,
              triggerSqueeze: fpAnimOut.triggerSqueeze,
              wristRecoilPitch: fpAnimOut.wristRecoilPitch,
              elbowDriveBack: fpAnimOut.elbowDriveBack,
              leftHandReloadRollZ: activeReloadPalmRollZ ?? fpAnimOut.leftHandReloadRollZ,
              leftHandReloadPitchX: activeReloadPalmPitchX ?? fpAnimOut.leftHandReloadPitchX,
              leftHandReloadPose: activeReloadLeftHandPose,
              dt,
            });
          }
        }

        if (sim.weaponSwitchAnimTimer > 0) {
          sim.weaponSwitchAnimTimer = Math.max(0, sim.weaponSwitchAnimTimer - dt);
        }
        if (sim.inspectTimer > 0) {
          sim.inspectTimer = Math.max(0, sim.inspectTimer - dt);
        }

        const speed2d = localHorizSpeed;
        if (sim.kinematic.isGrounded && speed2d > 0.5) {
          sim.walkBobPhase += speed2d * dt * 1.9;
        }

        const vmCfg = getWeaponViewmodelConfig(activeWeapon);
        // ADS alignment comes from the rig's sight anchor (open sights are placed per model), so every weapon
        // lines its sight up with the camera axis without hand-tuned offsets. Scoped optics hide the viewmodel.
        const activeOptic = getWeaponOptic(activeWeapon);
        const activeRig = weaponModels.get(sim.weaponState.currentWeaponId);
        const aspectFactor =
          camera.aspect < 1.0 ? Math.max(0.68, Math.min(1.0, camera.aspect * 1.15)) : 1.0;
        const vmScale = (activeRig?.viewmodelScale ?? 0.72) * (camera.aspect < 1.0 ? 0.88 : 1.0);
        viewmodelContainer.scale.setScalar(vmScale);
        const adsPose =
          activeRig && !isScopedOptic(activeOptic)
            ? computeAdsContainerPosition(activeRig, activeOptic)
            : null;
        const targetVmX = sim.kinematic.isAds
          ? (adsPose?.x ?? vmCfg.adsOffset.x) + fpAnimOut.posOffsetX * 0.25
          : (sim.kinematic.isSprinting ? vmCfg.sprintOffset.x : vmCfg.hipOffset.x) * aspectFactor +
            fpAnimOut.posOffsetX;
        const targetVmY = sim.kinematic.isAds
          ? (adsPose?.y ?? vmCfg.adsOffset.y) + fpAnimOut.posOffsetY * 0.28
          : (sim.weaponState.isReloading
              ? vmCfg.reloadOffsetY
              : sim.kinematic.isSprinting
              ? vmCfg.sprintOffset.y
              : vmCfg.hipOffset.y) + fpAnimOut.posOffsetY;
        const targetVmZ =
          (sim.kinematic.isAds
            ? adsPose?.z ?? vmCfg.adsOffset.z
            : sim.kinematic.isSprinting
            ? vmCfg.sprintOffset.z
            : vmCfg.hipOffset.z) + fpAnimOut.posOffsetZ;

        viewmodelContainer.position.x = THREE.MathUtils.damp(
          viewmodelContainer.position.x,
          targetVmX,
          18,
          dt
        );
        viewmodelContainer.position.y = THREE.MathUtils.damp(
          viewmodelContainer.position.y,
          targetVmY,
          18,
          dt
        );
        viewmodelContainer.position.z = THREE.MathUtils.damp(
          viewmodelContainer.position.z,
          targetVmZ,
          18,
          dt
        );
        viewmodelContainer.rotation.y = THREE.MathUtils.damp(
          viewmodelContainer.rotation.y,
          (sim.kinematic.isAds
            ? 0
            : sim.inspectTimer > 0
            ? 0.35
            : sim.kinematic.isSprinting
            ? vmCfg.sprintRot.y
            : 0.195) + fpAnimOut.rotOffsetY,
          15,
          dt
        );
        viewmodelContainer.rotation.x = THREE.MathUtils.damp(
          viewmodelContainer.rotation.x,
          (sim.weaponState.isReloading
            ? vmCfg.reloadPitch
            : sim.kinematic.isSprinting && !sim.kinematic.isAds
            ? vmCfg.sprintRot.x
            : sim.kinematic.isAds
            ? 0
            : -0.022) + fpAnimOut.rotOffsetX,
          15,
          dt
        );
        viewmodelContainer.rotation.z = THREE.MathUtils.damp(
          viewmodelContainer.rotation.z,
          (sim.kinematic.isSprinting && !sim.kinematic.isAds ? vmCfg.sprintRot.z : 0) +
            fpAnimOut.rotOffsetZ,
          14,
          dt
        );
        effectsPool.update(dt);
        surfaceParticles.update(dt);
      } else if (shellStateRef.current === 'paused' || liveArmoryOpenRef.current) {
        // Keep active 3D weapon viewmodel synced in hands while paused or browsing Live Arena Armory
        viewmodelContainer.visible = sim.alive;
        getOrCreateWeaponModel(sim.weaponState.currentWeaponId);
        for (const [id, entry] of weaponModels.entries()) {
          const isEquipped = id === sim.weaponState.currentWeaponId;
          entry.group.visible = isEquipped;
          if (isEquipped) {
            const activeSkinId = ProgressionManager.getEffectiveSkinForWeapon(
              profileRef.current,
              id
            );
            updateAnimatedWeaponSkinOnGroup(entry.group, activeSkinId, nowPerf * 0.001);
            entry.muzzleFlash.visible = false;
            entry.magazineMesh.position.copy(entry.baseMagPos);
            entry.magazineMesh.rotation.set(0, 0, 0);
            entry.boltOrPumpMesh.position.copy(entry.baseBoltPos);
            entry.boltOrPumpMesh.rotation.set(0, 0, 0);
            entry.leftHandGroup.position.copy(entry.baseLeftHandPos);
          }
        }
        const pausedActiveWeapon =
          WEAPONS[sim.weaponState.currentWeaponId] || WEAPONS.assault_rifle;
        const pausedVmCfg = getWeaponViewmodelConfig(pausedActiveWeapon);
        const pausedRig = weaponModels.get(sim.weaponState.currentWeaponId);
        viewmodelContainer.scale.setScalar(pausedRig?.viewmodelScale ?? 0.72);
        viewmodelContainer.position.set(
          pausedVmCfg.hipOffset.x,
          pausedVmCfg.hipOffset.y,
          pausedVmCfg.hipOffset.z
        );
        viewmodelContainer.rotation.set(-0.022, 0.195, 0);

        const dtMs = dt * 1000;
        if (sim.mode === GameMode.TRAINING) {
          // Offline Training Range pause: freeze all match, reload, and respawn timers completely
          sim.matchStartMs += dtMs;
          if (!sim.alive && sim.respawnAtMs > 0) {
            sim.respawnAtMs += dtMs;
          }
          if (sim.weaponState.isReloading) {
            sim.weaponState.reloadEndTimeMs += dtMs;
          }
          for (const bot of sim.trainingBots) {
            if (!bot.alive && bot.respawnAtMs > 0) {
              bot.respawnAtMs += dtMs;
            }
          }
        } else {
          // Online Multiplayer pause / Live Arena Armory: keep local controls disabled while continuing live world snapshot updates
          activeRemoteIdsScratch.clear();
          for (const sp of sim.serverPlayers) {
            if (sp.id === netRef.current?.playerId) continue;
            activeRemoteIdsScratch.add(sp.id);
            syncActorMesh(
              sp.id,
              sp.name,
              sp.team,
              sp.position,
              sp.aimYaw ?? sp.yaw,
              sp.stance,
              sp.alive,
              'strafer',
              sp.weaponId,
              sp.isReloading,
              sp.isAds,
              sp.isSprinting,
              sp.aimPitch ?? sp.pitch,
              sp.characterSkin,
              sp.weaponSkin && sp.weaponSkin !== 'skin_factory'
                ? sp.weaponSkin
                : ProgressionManager.getEffectiveSkinForWeapon(profileRef.current, sp.weaponId)
            );
          }
          for (const [id, actor] of remoteActors.entries()) {
            if (!activeRemoteIdsScratch.has(id)) {
              scene.remove(actor.rig.root);
              disposeCharacterRig(actor.rig);
              remoteActors.delete(id);
            }
          }
          effectsPool.update(dt);
          surfaceParticles.update(dt);
        }
      }

      if (sim.hitmarkerTimer > 0) {
        sim.hitmarkerTimer = Math.max(0, sim.hitmarkerTimer - dt);
        if (sim.hitmarkerTimer === 0) sim.hitmarkerType = 'none';
      }
      if (sim.damageFlashAlpha > 0) {
        sim.damageFlashAlpha = Math.max(0, sim.damageFlashAlpha - dt * 2.2);
      }
      if (sim.ghostHealth > sim.health) {
        sim.ghostHealth = Math.max(sim.health, sim.ghostHealth - dt * 32);
      } else {
        sim.ghostHealth = sim.health;
      }

      if (cfg.showCollisionDebug) {
        const dbg = ensureCollisionDebugLoaded(sim.mapId);
        dbg.group.visible = true;
        const stanceH = getStanceHeight(sim.kinematic.stance);
        dbg.playerColliderMesh.scale.set(1, stanceH, 1);
        dbg.playerColliderMesh.position.set(
          sim.kinematic.position.x,
          sim.kinematic.position.y + stanceH * 0.5,
          sim.kinematic.position.z
        );
      } else if (collisionDebug) {
        collisionDebug.group.visible = false;
      }

      // Guard camera & player transforms against any non-finite arithmetic
      if (
        !Number.isFinite(sim.kinematic.position.x) ||
        !Number.isFinite(sim.kinematic.position.y) ||
        !Number.isFinite(sim.kinematic.position.z)
      ) {
        sim.kinematic.position = { x: 0, y: 0, z: -32 };
        sim.kinematic.velocity = { x: 0, y: 0, z: 0 };
      }

      // Enforce strict 1P vs 3P visibility right before rendering so localPlayerRig never obstructs 1P camera
      const showLocalThirdPersonRig =
        shellStateRef.current === 'playing' &&
        !liveArmoryOpenRef.current &&
        sim.alive &&
        cameraPerspectiveRef.current === '3p';
      if (localPlayerRig) {
        localPlayerRig.root.visible = showLocalThirdPersonRig;
      }
      if (shellStateRef.current === 'playing' && !liveArmoryOpenRef.current) {
        viewmodelContainer.visible = sim.alive && !showLocalThirdPersonRig;
      }

      const fpsPolicy = AdaptiveGraphicsManager.getEffectiveFpsPolicy();
      const effectiveFpsCap = fpsPolicy.effectiveCap;
      const minFrameGapMs = effectiveFpsCap > 0 ? 1000 / effectiveFpsCap - 0.6 : 0;
      const shouldRenderThisTick =
        !liveArmoryOpenRef.current &&
        (minFrameGapMs <= 0 || nowPerf - lastRenderPerf >= minFrameGapMs);

      if (shouldRenderThisTick) {
        renderFrameCounter++;
        lastRenderPerf = nowPerf;
        if (renderer.shadowMap.enabled && !renderer.shadowMap.autoUpdate) {
          renderer.shadowMap.needsUpdate =
            AdaptiveGraphicsManager.shouldUpdateShadowMap(renderFrameCounter);
        }
        renderer.render(scene, camera);
        if (nowPerf - lastRendererDiagPerf >= 500) {
          lastRendererDiagPerf = nowPerf;
          const vpDiag = getViewportSize();
          AdaptiveGraphicsManager.recordRendererInfo(renderer, vpDiag.w, vpDiag.h);
        }
      }

      // Periodically flush batched shot stats without stalling automatic fire
      flushPendingShotStats(nowPerf, shellStateRef.current !== 'playing');

      // Feed real frame timing + measured CPU work + network/streaming telemetry into AdaptiveGraphicsManager
      const measuredCpuWorkMs = performance.now() - frameCpuStart;
      if (shellStateRef.current === 'playing' && !liveArmoryOpenRef.current) {
        const adaptiveOutcome = AdaptiveGraphicsManager.recordFrame(frameMs, dt, {
          cpuMs: measuredCpuWorkMs,
          isAssetLoading: AssetStreamingManager.isActivelyStreaming(),
          networkRttMs: sim.mode === GameMode.TRAINING ? 0 : (netRef.current?.rttMs ?? 0),
          networkJitterMs: sim.mode === GameMode.TRAINING ? 0 : (netRef.current?.jitterMs ?? 0),
          packetLossPct: sim.mode === GameMode.TRAINING ? 0 : (netRef.current?.packetLossPct ?? 0),
        });
        if (
          adaptiveOutcome.renderScaleChanged ||
          adaptiveOutcome.profileChanged ||
          adaptiveOutcome.particleScaleChanged
        ) {
          const activeProf = AdaptiveGraphicsManager.getActiveProfile();
          vmFillLight.visible = activeProf.rank >= 1;
          if (adaptiveOutcome.renderScaleChanged || adaptiveOutcome.profileChanged) {
            const vp = getViewportSize();
            AdaptiveGraphicsManager.applyToMainRenderer(
              renderer,
              keyLight,
              vp.w,
              vp.h,
              isSoftwareGl
            );
          }
          effectsPool.setPerformanceProfile(
            activeProf.effectsPoolTier,
            AdaptiveGraphicsManager.getParticleBudgetScale()
          );
          AudioManager.setMaxVoices(activeProf.maxAudioVoices);
        }
      }

      const hudIntervalMs = activePerfProfile.hudSyncIntervalMs || 66;
      if (nowPerf - lastHudSyncPerf >= hudIntervalMs) {
        lastHudSyncPerf = nowPerf;
        const curWId = WEAPONS[sim.weaponState.currentWeaponId]
          ? sim.weaponState.currentWeaponId
          : 'assault_rifle';
        const slot = sim.weaponState.slots[curWId] || {
          ammo: WEAPONS[curWId].magazineSize,
          reserve: WEAPONS[curWId].reserveAmmo,
        };
        let scoreboardPlayers: PlayerSnapshotState[];
        if (sim.mode === GameMode.TRAINING) {
          const aliveBotCount = sim.trainingBots.reduce((acc, b) => acc + (b.alive ? 1 : 0), 0);
          const sbSig = `${sim.kills}|${sim.deaths}|${sim.score}|${curWId}|${aliveBotCount}|${sim.scoreboardOpen ? '1' : '0'}`;
          if (sbSig !== lastTrainingScoreboardSig || cachedTrainingScoreboard.length === 0 || sim.scoreboardOpen) {
            lastTrainingScoreboardSig = sbSig;
            cachedTrainingScoreboard = [
              {
                id: 'local_player',
                name: cfg.playerName,
                team: 'alpha',
                position: sim.kinematic.position,
                velocity: sim.kinematic.velocity,
                yaw: sim.kinematic.yaw,
                pitch: sim.kinematic.pitch,
                stance: sim.kinematic.stance,
                isGrounded: sim.kinematic.isGrounded,
                isSprinting: sim.kinematic.isSprinting,
                isAds: sim.kinematic.isAds,
                health: sim.health,
                maxHealth: sim.maxHealth,
                alive: sim.alive,
                weaponId: curWId,
                ammo: slot.ammo,
                reserveAmmo: slot.reserve,
                isReloading: sim.weaponState.isReloading,
                kills: sim.kills,
                deaths: sim.deaths,
                assists: 0,
                score: sim.score,
                lastAckSeq: 0,
                spawnProtected: false,
              },
              ...sim.trainingBots.map((b) => ({
                id: b.id,
                name: b.name,
                team: 'omega' as TeamId,
                isBot: true,
                position: b.position,
                velocity: { x: 0, y: 0, z: 0 },
                yaw: b.yaw,
                pitch: 0,
                stance: b.stance,
                isGrounded: true,
                isSprinting: false,
                isAds: false,
                health: b.health,
                maxHealth: b.maxHealth,
                alive: b.alive,
                weaponId: 'assault_rifle' as WeaponId,
                ammo: 30,
                reserveAmmo: 120,
                isReloading: false,
                kills: 0,
                deaths: 0,
                assists: 0,
                score: 0,
                lastAckSeq: 0,
                spawnProtected: false,
              })),
            ];
          }
          scoreboardPlayers = cachedTrainingScoreboard;
        } else {
          scoreboardPlayers = sim.serverPlayers;
        }

        const hSpeed2d = Math.hypot(sim.kinematic.velocity.x, sim.kinematic.velocity.z);
        const explicitMoveState: ExplicitMovementState = !sim.kinematic.isGrounded
          ? sim.kinematic.velocity.y >= 0
            ? 'JUMPING'
            : 'FALLING'
          : sim.kinematic.stance === StanceState.SLIDING
          ? 'SLIDING'
          : sim.kinematic.stance === StanceState.CROUCHING
          ? 'CROUCHING'
          : sim.kinematic.isSprinting && hSpeed2d > 4.0
          ? 'SPRINTING'
          : hSpeed2d > 0.35
          ? 'WALKING'
          : 'IDLE';

        // Phase H: Project Floating 3D World Team Nameplates with strict LOS wall-occlusion check
        const localPlayerId =
          sim.mode === GameMode.TRAINING ? 'local_player' : netRef.current?.playerId || '';
        const localPlayerSnap = scoreboardPlayers.find((p) => p.id === localPlayerId);
        const localTeam = (localPlayerSnap?.team === 'omega' ? 'omega' : 'alpha') as TeamId;
        const activeMapDef = getMapById(sim.mapId);
        const npScratch = new THREE.Vector3();
        const camForwardScratch = new THREE.Vector3();
        camera.getWorldDirection(camForwardScratch);
        sim.teamNameplates = computeVisibleTeamNameplates({
          mode: sim.mode,
          map: activeMapDef,
          localTeam,
          localPlayerId,
          camera: {
            eyePos: {
              x: camera.position.x,
              y: camera.position.y,
              z: camera.position.z,
            },
            forward: {
              x: camForwardScratch.x,
              y: camForwardScratch.y,
              z: camForwardScratch.z,
            },
            projectToNdc: (worldPos) => {
              npScratch.set(worldPos.x, worldPos.y, worldPos.z).project(camera);
              return { x: npScratch.x, y: npScratch.y, z: npScratch.z };
            },
          },
          actors: scoreboardPlayers.map((p) => ({
            id: p.id,
            name: p.name,
            team: (p.team === 'alpha' || p.team === 'omega' ? p.team : 'omega') as TeamId,
            position: p.position,
            health: p.health,
            maxHealth: p.maxHealth,
            alive: p.alive,
            isCrouching: p.stance === StanceState.CROUCHING || p.stance === StanceState.SLIDING,
          })),
        });
        const activeRewardToasts = sim.rewardNotifications.filter((n) => n.expiresAtMs > nowMs);
        if (activeRewardToasts.length !== sim.rewardNotifications.length) {
          sim.rewardNotifications = activeRewardToasts;
        }

        const wallNowMs = Date.now();
        if (sim.gunfireThreatEvents.length > 0) {
          sim.gunfireThreatEvents = sim.gunfireThreatEvents.filter(
            (ev) => ev.expiresAtMs > wallNowMs
          );
        }
        const liveGunfireArcs = computeGunfireDirectionalArcs({
          events: sim.gunfireThreatEvents,
          localPos: sim.kinematic.position,
          localYaw: sim.kinematic.yaw,
          nowMs: wallNowMs,
        });
        const liveRadarActors = scoreboardPlayers.map((p) => ({
          id: p.id,
          name: p.name,
          team: (p.team === 'alpha' || p.team === 'omega' ? p.team : 'omega') as TeamId,
          position: p.position,
          yaw: p.yaw,
          alive: p.alive,
          lastUnsuppressedShotAtMs: sim.actorLastShotAtMs.get(p.id),
        }));

        setHud({
          mode: sim.mode,
          roomId: sim.roomId,
          mapId: sim.mapId,
          mapName: activeMapDef.name,
          localPlayerId,
          localTeam,
          localPos: { ...sim.kinematic.position },
          localYaw: sim.kinematic.yaw,
          radarActors: liveRadarActors,
          radarNowMs: wallNowMs,
          gunfireArcs: liveGunfireArcs,
          health: sim.health,
          ghostHealth: sim.ghostHealth,
          maxHealth: sim.maxHealth,
          alive: sim.alive,
          respawnRemainingSec: Math.max(0, (sim.respawnAtMs - nowMs) / 1000),
          stance: sim.kinematic.stance,
          movementState: explicitMoveState,
          speed: hSpeed2d,
          isGrounded: sim.kinematic.isGrounded,
          weaponId: curWId,
          ammo: slot.ammo,
          reserveAmmo: slot.reserve,
          isReloading: sim.weaponState.isReloading,
          isAds: sim.kinematic.isAds,
          kills: sim.kills,
          deaths: sim.deaths,
          score: sim.score,
          gunGameTier: sim.gunGameTier,
          gunGameTotalStages: sim.gunGameTotalStages,
          gunGameNextWeaponId: sim.gunGameNextWeaponId,
          gunGamePromotionUntilMs: sim.gunGamePromotionUntilMs,
          shotsFired: sim.shotsFired,
          shotsHit: sim.shotsHit,
          pelletsFired: sim.pelletsFired,
          pelletsHit: sim.pelletsHit,
          headshotKills: sim.headshotKills,
          currentStreak: sim.currentStreak,
          damageDealt: sim.damageDealt,
          lastKillerName: sim.lastKillerName,
          lastKillerWeapon: sim.lastKillerWeapon,
          trainingDrill: sim.trainingDrill,
          drillTimeLeftSec: sim.drillTimeLeftSec,
          drillScore: sim.drillScore,
          drillBestScore: sim.drillBestScore,
          timeRemainingSec: sim.timeRemainingSec,
          teamScores: { ...sim.teamScores },
          teamNames: { ...sim.teamNames },
          hardpoint: sim.hardpoint,
          hitmarkerType: sim.hitmarkerType,
          aimState: sim.aimState,
          aimHeadshot: sim.aimHeadshot,
          aimDistance: sim.aimDistance,
          damageFlashAlpha: sim.damageFlashAlpha,
          recoilBloom: sim.recoilPitchOffset,
          killFeed: sim.killFeed,
          scoreboardOpen: sim.scoreboardOpen,
          players: scoreboardPlayers,
          fps: sim.fps,
          frameTimeMs: sim.frameTimeMs,
          maxFrameTimeMs: sim.maxFrameTimeMs,
          simStepMs: sim.simStepMs,
          predictionErrorDist: sim.predictionErrorDist,
          lastShotStatus: sim.lastShotStatus,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          sceneObjects: scene.children.length,
          activeEffects:
            effectsPool.getPoolDiagnostics().activeParticles +
            effectsPool.getPoolDiagnostics().activeProjectiles,
          rttMs: netRef.current?.rttMs || 8,
          jitterMs: netRef.current?.jitterMs ?? 2,
          packetLossPct: netRef.current?.packetLossPct ?? 0,
          adaptiveTier: activePerfProfile.effectsPoolTier,
          snapshotRateHz: netRef.current?.snapshotRateHz || 30,
          pointerLocked: sim.pointerLocked,
          combatCallout:
            sim.combatCallout && sim.combatCallout.expiresAtMs > Date.now()
              ? sim.combatCallout
              : null,
          rewardNotifications: activeRewardToasts,
          teamNameplates: sim.teamNameplates,
        });
      }

      } catch (err) {
        console.error('[OperationZero] Frame error recovered:', err);
        const sim = simRef.current;
        if (
          !Number.isFinite(sim.kinematic.position.x) ||
          !Number.isFinite(sim.kinematic.position.y) ||
          !Number.isFinite(sim.kinematic.position.z)
        ) {
          sim.kinematic.position = { x: 0, y: 0, z: -32 };
          sim.kinematic.velocity = { x: 0, y: 0, z: 0 };
        }
        if (!Number.isFinite(sim.kinematic.yaw)) sim.kinematic.yaw = Math.PI;
        if (!Number.isFinite(sim.kinematic.pitch)) sim.kinematic.pitch = 0;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    // Register test & performance inspection hooks ONCE outside tick() (eliminates 60-144Hz per-frame closure GC churn!)
    const getGameTestState = () => {
      const sim = simRef.current;
      const cfg = settingsRef.current;
      const activeProf = AdaptiveGraphicsManager.getActiveProfile();
      return {
        shellState: shellStateRef.current,
        mode: sim.mode,
        mapId: sim.mapId,
        fov: camera.fov,
        weaponId: sim.weaponState.currentWeaponId,
        ammo:
          sim.weaponState.slots[sim.weaponState.currentWeaponId]?.ammo ??
          WEAPONS.assault_rifle.magazineSize,
        health: sim.health,
        kills: sim.kills,
        gunGameStage: sim.gunGameTier,
        gunGameNextWeaponId: sim.gunGameNextWeaponId,
        adaptiveTier: activeProf.effectsPoolTier,
        adaptiveProfileId: activeProf.id,
        effectivePixelRatio: renderer.getPixelRatio(),
        shadowMapEnabled: renderer.shadowMap.enabled,
        shadowMapSize: keyLight.shadow.mapSize.width,
        shotsFired: sim.shotsFired,
        shotsHit: sim.shotsHit,
        lastShotStatus: sim.lastShotStatus,
        aimState: sim.aimState,
        aimHeadshot: sim.aimHeadshot,
        aimDistance: sim.aimDistance,
        aimTargetId: sim.aimTargetId,
        predictionErrorDist: sim.predictionErrorDist,
        stance: sim.kinematic.stance,
        isSprinting: sim.kinematic.isSprinting,
        doubleTapSprintActive: sim.doubleTapSprintActive,
        showCollisionDebug: Boolean(cfg.showCollisionDebug),
        isAds: sim.kinematic.isAds,
        yaw: sim.kinematic.yaw,
        pitch: sim.kinematic.pitch,
        position: { ...sim.kinematic.position },
        cameraPos: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        cameraRot: { x: camera.rotation.x, y: camera.rotation.y, z: camera.rotation.z },
        cameraPerspective: cameraPerspectiveRef.current,
        localCharacterSkin: localCharSkinId,
        localPlayerRigVisible: Boolean(localPlayerRig?.root.visible),
        viewmodelVisible: viewmodelContainer.visible,
        isWeaponHolstered: sim.isWeaponHolstered,
        localAnimState: localPlayerAnim.state,
        localLocomotionSubState: localPlayerAnim.locomotionSubState,
        localTurnBankRoll: localPlayerAnim.turnBankRoll,
        localMoveDirForward: localPlayerAnim.moveDirForward,
        localMoveDirRight: localPlayerAnim.moveDirRight,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        actors: remoteActors.size,
      };
    };

    (window as unknown as Record<string, unknown>).__gameTest = {
      getState: getGameTestState,
      setCameraPerspective: (mode: '1p' | '3p') => {
        cameraPerspectiveRef.current = mode;
        setCameraPerspective(mode);
      },
      setWeaponHolstered: (holstered: boolean) => {
        simRef.current.isWeaponHolstered = Boolean(holstered);
        simRef.current.weaponSwitchAnimTimer = 0.18;
        setWeaponHolstered(Boolean(holstered));
      },
      setCharacterSkin: (skinId: string) => {
        setProfile((prev) => {
          const next = {
            ...prev,
            equipped: {
              ...prev.equipped,
              character_skin: skinId,
            },
          };
          profileRef.current = next;
          return next;
        });
      },
      setWeaponSkin: (weaponId: WeaponId, skinId: string) => {
        setProfile((prev) => {
          const next = ProgressionManager.equipWeaponSkinForWeapon(prev, weaponId, skinId);
          profileRef.current = next;
          return next;
        });
      },
      aimAtNearestEnemy: (headshot = false) => {
        const sim = simRef.current;
        const eyeY = sim.kinematic.position.y + getStanceEyeHeight(sim.kinematic.stance);
        const eyeOrigin = {
          x: sim.kinematic.position.x,
          y: eyeY,
          z: sim.kinematic.position.z,
        };
        const activeMap = getMapById(sim.mapId);
        let targetPos: { x: number; y: number; z: number } | null = null;
        if (sim.mode === GameMode.TRAINING) {
          const firstBot = sim.trainingBots.find((b) => b.alive);
          if (firstBot) {
            targetPos = {
              x: firstBot.position.x,
              y: firstBot.position.y + (headshot ? 1.56 : 1.05),
              z: firstBot.position.z,
            };
          }
        } else {
          let fallbackPos: { x: number; y: number; z: number } | null = null;
          for (const actor of remoteActors.values()) {
            if (!actor.alive) continue;
            const cand = {
              x: actor.currentPos.x,
              y: actor.currentPos.y + (headshot ? 1.56 : 1.05),
              z: actor.currentPos.z,
            };
            if (!fallbackPos) fallbackPos = cand;
            const dx = cand.x - eyeOrigin.x;
            const dy = cand.y - eyeOrigin.y;
            const dz = cand.z - eyeOrigin.z;
            const dist = Math.hypot(dx, dy, dz);
            if (dist > 0.1) {
              const wallHit = raycastWorld(
                eyeOrigin,
                { x: dx / dist, y: dy / dist, z: dz / dist },
                dist,
                activeMap
              );
              if (!wallHit || wallHit.distance >= dist - 0.15) {
                targetPos = cand;
                break;
              }
            }
          }
          if (!targetPos) targetPos = fallbackPos;
        }
        if (!targetPos) return false;
        const dx = targetPos.x - sim.kinematic.position.x;
        const dy = targetPos.y - eyeY;
        const dz = targetPos.z - sim.kinematic.position.z;
        const distXZ = Math.hypot(dx, dz);
        sim.kinematic.yaw = Math.atan2(-dx, -dz);
        sim.kinematic.pitch = Math.atan2(dy, Math.max(0.01, distXZ));
        sim.recoilPitchOffset = 0;
        sim.recoilYawOffset = 0;
        return true;
      },
    };
    (window as unknown as Record<string, unknown>).render_game_to_text = () =>
      JSON.stringify(getGameTestState());
    (window as unknown as Record<string, unknown>).__ozPerformance = {
      getDiagnostics: () => AdaptiveGraphicsManager.getDiagnosticsSnapshot(),
      getRendererInfo: () => ({
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        pixelRatio: renderer.getPixelRatio(),
        shadowMapEnabled: renderer.shadowMap.enabled,
        shadowMapSize: keyLight.shadow.mapSize.width,
        weaponCacheSize: weaponModels.size,
        arenaLoaded: arena !== null,
        localRigLoaded: localPlayerRig !== null,
        collisionDebugLoaded: collisionDebug !== null,
        assetBudget: AssetStreamingManager.getSnapshot(),
      }),
      getSceneBreakdown: () => {
        const groups: Array<{ name: string; calls: number; tris: number; hidden: boolean }> = [];
        for (const child of scene.children) {
          let calls = 0;
          let tris = 0;
          child.traverse((obj: THREE.Object3D) => {
            const m = obj as THREE.Mesh & { isInstancedMesh?: boolean; count?: number };
            if (!m.isMesh) return;
            let vis = true;
            let p: THREE.Object3D | null = obj;
            while (p) {
              if (!p.visible) { vis = false; break; }
              p = p.parent;
            }
            if (!vis) return;
            calls++;
            const g = m.geometry;
            const bt = g?.index ? g.index.count / 3 : (g?.attributes?.position?.count || 0) / 3;
            tris += Math.round(bt * (m.isInstancedMesh ? (m.count || 1) : 1));
          });
          groups.push({
            name: child.name || child.type,
            calls,
            tris,
            hidden: !child.visible,
          });
        }
        groups.sort((a, b) => b.calls - a.calls);
        return {
          totalSceneChildren: scene.children.length,
          rendererCalls: renderer.info.render.calls,
          rendererTris: renderer.info.render.triangles,
          topGroups: groups.slice(0, 15),
        };
      },
      getViewportState: () => {
        const rect = renderer.domElement.getBoundingClientRect();
        const mountRect = mount ? mount.getBoundingClientRect() : rect;
        return {
          windowW: window.innerWidth,
          windowH: window.innerHeight,
          mountW: Math.round(mountRect.width),
          mountH: Math.round(mountRect.height),
          canvasCssW: Math.round(rect.width),
          canvasCssH: Math.round(rect.height),
          canvasBufW: renderer.domElement.width,
          canvasBufH: renderer.domElement.height,
          cameraAspect: Number(camera.aspect.toFixed(4)),
          isMobileViewport: mobileViewportRef.current.isMobileViewport,
          isPortraitMobile: mobileViewportRef.current.isPortraitMobile,
          portraitGateActive: portraitGateActiveRef.current,
        };
      },
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      unmounted = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      GyroManager.detach();
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      unsubscribeRendererViewport();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      preloadArenaForMapRef.current = null;
      releaseGameplaySceneResources();
      effectsPool.dispose();
      surfaceParticles.dispose();
      renderer.dispose();
    };
  }, [requestPointerLock, startTrainingRange, updateInputScheme]);

  const isMobileGameplayMode =
    settings.touch.displayMode === 'always' ||
    (settings.touch.displayMode === 'auto' &&
      (activeInputScheme === 'touch' || mobileViewport.isMobileViewport));

  return (
    <main
      className="fixed inset-0 w-full h-full overflow-hidden bg-[#090B14]"
      style={{ height: 'var(--oz-vh, 100dvh)' }}
    >
      {/* Isolated WebGL Canvas Mount Container */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 z-0 w-full h-full overflow-hidden"
        style={{ touchAction: 'none' }}
      />

      {/* Title Screen & Main Menu Shell */}
      {shellState === 'title' && !matchmakingOpen && !loadingContext && (
        <MainMenu
          bootComplete={bootComplete}
          onFinishBoot={() => {
            try {
              window.sessionStorage.setItem('oz_boot_intro_played', '1');
            } catch {
              // ignore
            }
            setBootComplete(true);
          }}
          activePanel={activeMenuPanel}
          setActivePanel={setActiveMenuPanel}
          selectedMapId={selectedMapId}
          isDeveloperMapAccess={isDeveloperMapAccess}
          onSelectMap={(mapId) => {
            if (isDeveloperOnlyMap(mapId) && !isDeveloperMapAccessRef.current) {
              return;
            }
            setSelectedMapId(mapId);
            simRef.current.mapId = mapId;
          }}
          selectedWeapon={selectedWeapon}
          onSelectWeapon={(w) => {
            setSelectedWeapon(w);
            simRef.current.weaponState = createInitialWeaponState(w);
            setSettings((prev) => {
              const curSlots = getActiveLoadoutSlots(prev);
              if (curSlots.includes(w)) return prev;
              const nextPresets = (prev.loadoutPresets || []).map((p) =>
                p.id === prev.activeLoadoutPresetId
                  ? {
                      ...p,
                      slots: [w, p.slots[1], p.slots[2], p.slots[3]] as [
                        WeaponId,
                        WeaponId,
                        WeaponId,
                        WeaponId,
                      ],
                    }
                  : p
              );
              return { ...prev, loadoutPresets: nextPresets };
            });
          }}
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          customRules={customRules}
          onUpdateCustomRules={(nextRules) => {
            setCustomRules(nextRules);
            if (currentLobby) {
              netRef.current?.updateRoomRules({ customRules: nextRules });
            }
          }}
          settings={settings}
          onUpdateSettings={setSettings}
          profile={profile}
          onUnlockOrEquipCosmetic={(id) => {
            setProfile((prev) => {
              const res = ProgressionManager.unlockOrEquipCosmetic(prev, id);
              if (settings.sessionToken) {
                fetch('/api/economy/purchase-cosmetic', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${settings.sessionToken}`,
                  },
                  body: JSON.stringify({
                    cosmeticId: id,
                    currency: 'coins',
                    transactionId: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                  }),
                })
                  .then((r) => r.json())
                  .then((d) => {
                    if (d?.wallet) {
                      setProfile((cur) => ProgressionManager.syncFromServerWallet(cur, d.wallet));
                    }
                  })
                  .catch(() => {});
                netRef.current?.syncIdentity(
                  settings.sessionToken,
                  settings.playerName,
                  res.profile.equipped.character_skin,
                  res.profile.equipped.weapon_skin
                );
              }
              return res.profile;
            });
          }}
          onPurchaseWithCurrency={(id, currency, targetWeaponId, expectedPrice) => {
            setProfile((prev) => {
              const res = ProgressionManager.unlockOrEquipCosmetic(
                prev,
                id,
                currency,
                targetWeaponId
              );
              if (settings.sessionToken) {
                fetch('/api/economy/purchase-cosmetic', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${settings.sessionToken}`,
                  },
                  body: JSON.stringify({
                    cosmeticId: id,
                    currency,
                    targetWeaponId,
                    expectedPrice,
                    transactionId: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                  }),
                })
                  .then((r) => r.json())
                  .then((d) => {
                    if (d?.wallet) {
                      setProfile((cur) => ProgressionManager.syncFromServerWallet(cur, d.wallet));
                    }
                    if (d && d.ok === false && d.message) {
                      setErrorBanner(String(d.message));
                    }
                  })
                  .catch(() => {});
                netRef.current?.syncIdentity(
                  settings.sessionToken,
                  settings.playerName,
                  res.profile.equipped.character_skin,
                  res.profile.equipped.weapon_skin
                );
              }
              return res.profile;
            });
          }}
          onEquipSkinForWeapon={(weaponId, skinId) => {
            setProfile((prev) => {
              const next = ProgressionManager.equipWeaponSkinForWeapon(prev, weaponId, skinId);
              if (settings.sessionToken) {
                fetch('/api/economy/purchase-cosmetic', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${settings.sessionToken}`,
                  },
                  body: JSON.stringify({
                    cosmeticId: skinId,
                    currency: 'coins',
                    targetWeaponId: weaponId,
                    transactionId: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                  }),
                }).catch(() => {});
                netRef.current?.syncIdentity(
                  settings.sessionToken,
                  settings.playerName,
                  next.equipped.character_skin,
                  ProgressionManager.getEffectiveSkinForWeapon(next, weaponId)
                );
              }
              return next;
            });
          }}
          onUnlockAllUltraLegendaries={() => {
            setProfile((prev) => {
              const next = ProgressionManager.unlockAndEquipAllUltraLegendaries(prev);
              if (settings.sessionToken) {
                netRef.current?.syncIdentity(
                  settings.sessionToken,
                  settings.playerName,
                  next.equipped.character_skin,
                  next.equipped.weapon_skin
                );
              }
              return next;
            });
          }}
          onPurchaseSupplyBundle={(bundleId) => {
            setProfile((prev) => {
              const res = ProgressionManager.purchaseSupplyBundle(prev, bundleId);
              if (settings.sessionToken) {
                fetch('/api/economy/purchase-bundle', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${settings.sessionToken}`,
                  },
                  body: JSON.stringify({
                    bundleId,
                    transactionId: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                  }),
                })
                  .then((r) => r.json())
                  .then((d) => {
                    if (d?.wallet) {
                      setProfile((cur) => ProgressionManager.syncFromServerWallet(cur, d.wallet));
                    }
                  })
                  .catch(() => {});
              }
              return res.profile;
            });
          }}
          onServerWalletSynced={(wallet) => {
            setProfile((prev) => ProgressionManager.syncFromServerWallet(prev, wallet));
          }}
          networkClient={netRef.current}
          onResetProfile={() => setProfile(ProgressionManager.resetCareer())}
          activeInputScheme={activeInputScheme}
          rooms={rooms}
          currentLobby={currentLobby}
          connected={connected}
          rttMs={netRef.current?.rttMs || 10}
          errorBanner={errorBanner}
          onClearError={() => setErrorBanner(null)}
          onStartTraining={startTrainingRange}
          onQuickPlayMultiplayer={(mode) => openMatchmakingFlow(mode, 'online_hub')}
          onCreateRoom={(opts) => {
            netRef.current?.createRoom({
              name: opts.name,
              mode: opts.mode,
              mapId: opts.mapId || selectedMapId,
              playerName: settings.playerName,
              sessionToken: settings.sessionToken,
              weaponId: selectedWeapon,
              characterSkin: profile.equipped?.character_skin || 'char_vanguard_default',
              weaponSkin: ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon),
              fragLimit: opts.fragLimit,
              durationSec: opts.durationSec,
              customRules: opts.customRules || customRules,
              isPrivate: opts.isPrivate,
              teamAlphaName: opts.teamAlphaName,
              teamOmegaName: opts.teamOmegaName,
            });
          }}
          onJoinRoom={(roomId) => {
            netRef.current?.joinRoom(
              roomId,
              settings.playerName,
              selectedWeapon,
              selectedMapId,
              settings.sessionToken,
              profile.equipped?.character_skin || 'char_vanguard_default',
              ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)
            );
            setActiveMenuPanel('friends_lobby');
          }}
          onLeaveLobby={() => {
            netRef.current?.leaveRoom();
            setCurrentLobby(null);
          }}
          onAddBotToRoom={(diff) =>
            netRef.current?.addBotToCurrentRoom(diff || customRules.botDifficulty)
          }
          onSwitchTeam={(targetTeam) => netRef.current?.switchTeam(targetTeam)}
          onToggleReady={() => netRef.current?.toggleReady()}
          onUpdateRoomRules={(opts) => netRef.current?.updateRoomRules(opts)}
          onUpdateTeamNames={(alpha, omega) => netRef.current?.updateTeamNames(alpha, omega)}
          onEnterLobbyMatch={() => {
            if (currentLobby) {
              if (currentLobby.hostId !== 'system') {
                // Request authoritative match start from server; server validates all players ready and broadcasts MATCH_STATE -> PLAYING
                netRef.current?.requestStartMatch(false);
              } else {
                startMultiplayerMode(currentLobby.mode, currentLobby.roomId);
              }
            }
          }}
          onRefreshRooms={() => netRef.current?.requestRoomList()}
          onOpenHudEditor={() => setHudEditorOpen(true)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          localPlayerSocketId={netRef.current?.playerId || ''}
          onSyncIdentity={(token, name) =>
            netRef.current?.syncIdentity(
              token,
              name,
              profile.equipped?.character_skin || 'char_vanguard_default',
              ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)
            )
          }
          activeParty={activeParty}
          partySquadInvites={partySquadInvites}
          partyActionError={partyActionError}
          socialFriends={socialFriends}
          onClearPartyError={() => setPartyActionError(null)}
          onOpenMatchmaking={() => {
            setActiveMenuPanel('none');
            setMatchmakingInitialStep('online_hub');
            setMatchmakingOpen(true);
          }}
        />
      )}

      {/* Next-Gen Multiplayer Matchmaking & Dedicated Bot Mode Hub */}
      {shellState === 'title' && matchmakingOpen && !loadingContext && (
        <MatchmakingHub
          initialStep={matchmakingInitialStep}
          initialMode={matchmakingInitialMode}
          selectedMapId={selectedMapId}
          selectedWeapon={selectedWeapon}
          settings={settings}
          profile={profile}
          activeInputScheme={activeInputScheme}
          activeControllerFamily={activeControllerFamily}
          activeControllerShortLabel={activeControllerShortLabel}
          connected={connected}
          rttMs={netRef.current?.rttMs || 10}
          currentLobby={currentLobby}
          localPlayerSocketId={netRef.current?.playerId || ''}
          mmSnapshot={mmSnapshot}
          mmError={mmError}
          isDeveloperMapAccess={isDeveloperMapAccess}
          activeParty={
            activeParty
              ? {
                  partyId: activeParty.partyId,
                  leaderPlayerId: activeParty.leaderPlayerId,
                  members: activeParty.members.map((m) => ({
                    playerId: m.playerId,
                    callsign: m.callsign,
                    level: m.level,
                    ready: m.ready,
                    online: m.online,
                    operatorId: m.operatorId,
                  })),
                  maxSize: activeParty.maxSize,
                }
              : null
          }
          onClearMmError={() => setMmError(null)}
          onRespondProposal={(proposalId, accept) => {
            netRef.current?.respondMatchmakingProposal(proposalId, accept);
          }}
          onStartQueue={({ mode, mapPreference, regionId, partyRoomId, partyId }) => {
            setMmError(null);
            const fallbackWeapon: WeaponId = WEAPONS[selectedWeaponRef.current]
              ? selectedWeaponRef.current
              : 'assault_rifle';
            // Single atomic path: when leader has an active PartyManager party, pass partyId so server atomically updates config & enqueues whole squad
            netRef.current?.joinMatchmakingQueue({
              queueRequestId: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
              mode,
              mapPreference,
              regionId: regionId as MatchmakingRegionId,
              partyRoomId,
              partyId: partyId || activeParty?.partyId || undefined,
              playerName: settingsRef.current.playerName,
              sessionToken: settingsRef.current.sessionToken,
              weaponId: fallbackWeapon,
              characterSkin: profileRef.current.equipped?.character_skin || 'char_vanguard_default',
              weaponSkin: ProgressionManager.getEffectiveSkinForWeapon(
                profileRef.current,
                fallbackWeapon
              ),
              level: profileRef.current.level || 1,
            });
          }}
          onCancelQueue={(reason) => {
            netRef.current?.cancelMatchmakingQueue(reason || 'user_cancelled');
          }}
          onLaunchBotMatch={(payload: BotMatchLaunchPayload) => {
            setMmError(null);
            netRef.current?.launchDedicatedBotMatch(payload);
          }}
          onOpenPrivateMatch={() => {
            setMatchmakingOpen(false);
            setActiveMenuPanel('custom_games');
          }}
          onOpenPartyRoom={() => {
            setMatchmakingOpen(false);
            setActiveMenuPanel('friends_lobby');
          }}
          onStartTraining={() => {
            setMatchmakingOpen(false);
            startTrainingRange();
          }}
          onReturnToLobby={() => {
            setMatchmakingOpen(false);
          }}
        />
      )}

      {/* Dedicated Match Loading Screen (Real Milestones, Map Artwork, Roster & Controls) */}
      {loadingContext && (
        <MatchLoadingScreen
          context={loadingContext}
          milestones={loadingMilestones}
          connected={connected}
          rttMs={netRef.current?.rttMs || 10}
          settings={settings}
          activeInputScheme={activeInputScheme}
          activeControllerFamily={activeControllerFamily}
          activeControllerShortLabel={activeControllerShortLabel}
          stalledMessage={loadingStalledMsg}
          onAbortToLobby={abortMatchLoading}
        />
      )}

      {/* Active Gameplay HUD, Scoreboard, Pause & Match Results Shell */}
      {shellState !== 'title' && (
        <HUD
          hud={hud}
          settings={settings}
          onUpdateSettings={setSettings}
          activeInputScheme={activeInputScheme}
          activeControllerFamily={activeControllerFamily}
          activeControllerShortLabel={activeControllerShortLabel}
          isPaused={shellState === 'paused'}
          liveArmoryOpen={liveArmoryOpen}
          onOpenLiveArmory={openLiveArmory}
          onCloseLiveArmory={(resume) => closeLiveArmory(resume)}
          matchEndedData={postMatchScreenData ? null : matchEndedData}
          onResume={() => {
            closeLiveArmory(true);
          }}
          onRestartMatch={() => {
            liveArmoryOpenRef.current = false;
            setLiveArmoryOpen(false);
            setPostMatchScreenData(null);
            if (simRef.current.mode === GameMode.TRAINING) {
              startTrainingRange();
            } else {
              netRef.current?.requestStartMatch();
              setMatchEndedData(null);
              setShellState('playing');
              requestPointerLock();
            }
          }}
          onReturnToTitle={() => {
            liveArmoryOpenRef.current = false;
            setLiveArmoryOpen(false);
            clearLoadingTimers();
            activeLoadingMatchIdRef.current = null;
            setLoadingContext(null);
            setLoadingMilestones([]);
            setLoadingStalledMsg(null);
            netRef.current?.cancelMatchmakingQueue('return_to_lobby');
            netRef.current?.leaveRoom();
            setCurrentLobby(null);
            setMmSnapshot(null);
            setMmError(null);
            setMatchmakingOpen(false);
            setMatchEndedData(null);
            setPostMatchScreenData(null);
            setShellState('title');
          }}
          onToggleMute={() => setSettings((prev) => ({ ...prev, muted: !prev.muted }))}
          onTogglePause={() => {
            if (liveArmoryOpenRef.current) {
              closeLiveArmory(true);
            } else {
              setShellState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
            }
          }}
          onDeployUltraWeapon={(wId, skinId) => {
            if (!WEAPONS[wId]) return;
            const sim = simRef.current;
            const updatedProfile = ProgressionManager.equipWeaponSkinForWeapon(
              profileRef.current,
              wId,
              skinId
            );
            profileRef.current = updatedProfile;
            setProfile(updatedProfile);
            sim.weaponState.slots[wId] = {
              ammo: WEAPONS[wId].magazineSize,
              reserve: WEAPONS[wId].reserveAmmo,
            };
            sim.weaponState.isReloading = false;
            sim.weaponState.reloadEndTimeMs = 0;
            if (WeaponSystem.selectWeapon(sim.weaponState, wId, Date.now())) {
              sim.weaponSwitchAnimTimer = 0.22;
              sim.inspectTimer = 0;
              for (const bot of sim.trainingBots) {
                bot.windupTimer = 0;
                bot.attackCooldown = Math.max(bot.attackCooldown, 1.25);
              }
              AudioManager.playWeaponSwitch();
              selectedWeaponRef.current = wId;
              setSelectedWeapon(wId);
              const slot = sim.weaponState.slots[wId] || {
                ammo: WEAPONS[wId].magazineSize,
                reserve: WEAPONS[wId].reserveAmmo,
              };
              setHud((prev) => ({
                ...prev,
                weaponId: wId,
                ammo: slot.ammo,
                reserveAmmo: slot.reserve,
                isReloading: false,
              }));
              if (sim.mode !== GameMode.TRAINING) {
                netRef.current?.sendSelectWeapon(wId, skinId);
                closeLiveArmory(true);
              }
            }
          }}
          onSelectWeapon={(wId) => {
            const sim = simRef.current;
            if (!sim.weaponState.slots[wId] && WEAPONS[wId]) {
              sim.weaponState.slots[wId] = {
                ammo: WEAPONS[wId].magazineSize,
                reserve: WEAPONS[wId].reserveAmmo,
              };
            }
            if (WeaponSystem.selectWeapon(sim.weaponState, wId, Date.now())) {
              sim.weaponSwitchAnimTimer = 0.22;
              sim.inspectTimer = 0;
              AudioManager.playWeaponSwitch();
              setSelectedWeapon(wId);
              setSettings((prev) => {
                const curSlots = getActiveLoadoutSlots(prev);
                if (curSlots.includes(wId)) return prev;
                const nextPresets = (prev.loadoutPresets || []).map((p) =>
                  p.id === prev.activeLoadoutPresetId
                    ? {
                        ...p,
                        slots: [wId, p.slots[1], p.slots[2], p.slots[3]] as [
                          WeaponId,
                          WeaponId,
                          WeaponId,
                          WeaponId,
                        ],
                      }
                    : p
                );
                return { ...prev, loadoutPresets: nextPresets };
              });
              const slot = sim.weaponState.slots[wId] || {
                ammo: WEAPONS[wId].magazineSize,
                reserve: WEAPONS[wId].reserveAmmo,
              };
              setHud((prev) => ({
                ...prev,
                weaponId: wId,
                ammo: slot.ammo,
                reserveAmmo: slot.reserve,
                isReloading: false,
              }));
              if (sim.mode !== GameMode.TRAINING) {
                const wSkin = ProgressionManager.getEffectiveSkinForWeapon(profileRef.current, wId);
                netRef.current?.sendSelectWeapon(wId, wSkin);
              }
            }
          }}
          onSelectTrainingDrill={(drill) => {
            const sim = simRef.current;
            sim.trainingDrill = drill;
            if (drill === 'timed_30s') {
              sim.drillTimeLeftSec = 30;
              sim.drillScore = 0;
              sim.rules = { ...customRulesRef.current, headshotsOnly: false };
              resetTrainingBots();
            } else if (drill === 'headshot_precision') {
              sim.drillTimeLeftSec = 0;
              sim.rules = { ...customRulesRef.current, headshotsOnly: true };
              resetTrainingBots();
            } else {
              sim.drillTimeLeftSec = 0;
              sim.rules = { ...customRulesRef.current };
              resetTrainingBots();
            }
          }}
          onLockPointerRequest={requestPointerLock}
          onOpenHudEditor={() => setHudEditorOpen(true)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          scopeZoomIndex={scopeZoomIndex}
          onCycleScopeZoom={cycleScopeZoom}
        />
      )}

      {/* Player-facing gameplay is strictly First-Person Only (third-person camera and bare-hands
          status/toggle pills are hidden to keep desktop & mobile viewports clean; underlying 3P
          character rig & holster animation state remain preserved internally). */}

      {/* Interactive Drag-and-Resize Custom Mobile HUD Editor Modal */}
      {hudEditorOpen && (
        <CustomHudEditorModal
          settings={settings}
          onSaveSettings={setSettings}
          onClose={() => setHudEditorOpen(false)}
          onTestLayoutInRange={(next) => {
            setSettings(next);
            setHudEditorOpen(false);
            if (shellState !== 'playing') {
              startTrainingRange();
            }
          }}
        />
      )}

      {/* Mobile Portrait Orientation Gate — active gameplay only; never blocks Lobby, News, Settings, or Gift opening! */}
      {shellState === 'playing' &&
        isPortraitMobile &&
        !portraitDismissed &&
        !hudEditorOpen &&
        !giftModalActive &&
        settings.autoOrientationHandling !== false && (
          <PortraitOrientationGate
            inActiveMatch={true}
            reducedMotion={settings.reducedMotion}
            statusMessage={portraitGateStatus}
            onEnterLandscape={requestImmersionAndLandscape}
            onDismissFallback={() => setPortraitDismissed(true)}
          />
        )}

      {/* Non-Blocking In-Match Real-Time Gift Arrival Banner (opens cleanly in same orientation) */}
      {realtimeGiftQueue.length > 0 &&
        shellState === 'playing' &&
        !inMatchGiftOpened &&
        Boolean(settings.sessionToken) && (
          <div
            data-testid="inmatch-gift-banner"
            className="fixed inset-x-0 top-0 z-[135] pointer-events-none flex justify-center"
            style={{
              paddingTop: 'max(10px, env(safe-area-inset-top, 0px))',
              paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
              paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
            }}
          >
            <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-xl border border-amber-400/70 bg-slate-950/92 backdrop-blur-md shadow-[0_0_28px_rgba(245,158,11,0.3)] max-w-md w-full">
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[9px] text-amber-300 uppercase tracking-widest font-bold">
                  PERSONALIZED GIFT RECEIVED
                </div>
                <div className="font-display font-bold text-xs text-white truncate">
                  {realtimeGiftQueue[0].headline || 'Special Gift'} · From{' '}
                  {realtimeGiftQueue[0].senderDisplayName || 'COMMAND'}
                </div>
              </div>
              <button
                type="button"
                data-testid="open-inmatch-gift-btn"
                onClick={() => {
                  AudioManager.playUiConfirm();
                  setInMatchGiftOpened(true);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-display font-black text-[11px] uppercase tracking-wider cursor-pointer shrink-0"
              >
                OPEN GIFT
              </button>
            </div>
          </div>
        )}

      {/* Real-Time Online Personalized Gift Opening Modal (100% usable in landscape & portrait) */}
      {giftModalActive && (
        <PersonalizedGiftModal
          key={realtimeGiftQueue[0].giftId}
          gift={realtimeGiftQueue[0]}
          sessionToken={settings.sessionToken!}
          reducedMotion={settings.reducedMotion}
          onClaimed={({ wallet }) => {
            if (wallet && typeof wallet === 'object') {
              setProfile((prev) =>
                ProgressionManager.syncFromServerWallet(prev, wallet as any)
              );
            }
            setInMatchGiftOpened(false);
            setRealtimeGiftQueue((prev) => prev.slice(1));
          }}
          onClose={() => {
            setInMatchGiftOpened(false);
            setRealtimeGiftQueue((prev) => prev.slice(1));
          }}
        />
      )}

      {/* Fullscreen 7-Stage Cinematic Post-Match Progression Screen */}
      {shellState === 'gameover' && postMatchScreenData && (
        <PostMatchProgressionScreen
          data={postMatchScreenData}
          reducedMotion={settings.reducedMotion}
          onPlayAgain={() => {
            liveArmoryOpenRef.current = false;
            setLiveArmoryOpen(false);
            setPostMatchScreenData(null);
            if (simRef.current.mode === GameMode.TRAINING) {
              startTrainingRange();
            } else {
              netRef.current?.requestStartMatch();
              setMatchEndedData(null);
              setShellState('playing');
              requestPointerLock();
            }
          }}
          onContinueToLobby={() => {
            liveArmoryOpenRef.current = false;
            setLiveArmoryOpen(false);
            clearLoadingTimers();
            activeLoadingMatchIdRef.current = null;
            setLoadingContext(null);
            setLoadingMilestones([]);
            setLoadingStalledMsg(null);
            netRef.current?.cancelMatchmakingQueue('return_to_lobby');
            netRef.current?.leaveRoom();
            setCurrentLobby(null);
            setMmSnapshot(null);
            setMmError(null);
            setMatchmakingOpen(false);
            setMatchEndedData(null);
            setPostMatchScreenData(null);
            setShellState('title');
          }}
        />
      )}

      {/* Real-Time Non-Blocking Social Notification Stack (Lobby/Menu Only — Never Blocks Combat) */}
      {shellState === 'title' && (
        <SocialNotificationStack
          notifications={socialNotifications}
          onDismiss={(id) => setSocialNotifications((prev) => prev.filter((n) => n.id !== id))}
          onAcceptPartyInvite={(inviteId) => {
            if (settings.sessionToken) {
              netRef.current?.respondPartySquadInvite(settings.sessionToken, inviteId, true);
            }
          }}
          onDeclinePartyInvite={(inviteId) => {
            if (settings.sessionToken) {
              netRef.current?.respondPartySquadInvite(settings.sessionToken, inviteId, false);
            }
          }}
          onOpenPartyLobby={() => {
            setMatchmakingOpen(false);
            setActiveMenuPanel('friends_lobby');
          }}
        />
      )}

      {/* Internal Developer-Only Live Performance Diagnostics Overlay */}
      <DevPerformanceOverlay
        visible={shellState === 'playing' && Boolean(settings.showFps)}
        isDeveloperAccess={isDeveloperMapAccess}
        activeMapId={selectedMapId}
        mapLoadDurationMs={mapLoadDurationMs}
        fps={hud.fps}
        rttMs={netRef.current?.rttMs || 0}
        packetLossPct={netRef.current?.packetLossPct || 0}
      />

      {/* Fullscreen Verified Progression Celebration Overlay (Welcome / Lobby Level-Up / Mission) */}
      <ProgressionCelebrationOverlay
        event={shellState === 'title' ? celebrationEvent : null}
        reducedMotion={settings.reducedMotion}
        onDismiss={() => setCelebrationEvent(null)}
      />

      {/* Global 2.6-Second Controller Connection / Disconnection Notification Overlay */}
      <ControllerConnectionOverlay
        reducedMotion={settings.reducedMotion}
        onControllerConnected={(ev) => {
          GamepadConnectionWatcher.setUserConfirmedModels(settingsRef.current.controller.userConfirmedModels);
          setActiveControllerFamily(ev.identity.family);
          setActiveControllerShortLabel(ev.identity.shortLabel);
          updateInputScheme('gamepad');
          // Auto-restore saved per-controller hardware profile if available (never overwrites Touch or KBM)
          const saved =
            settingsRef.current.controller.savedControllerProfiles?.[ev.identity.hardwareKey];
          if (saved) {
            const nextSettings: GameSettings = {
              ...settingsRef.current,
              controller: {
                ...settingsRef.current.controller,
                leftInnerDeadzone: saved.leftInnerDeadzone,
                leftOuterDeadzone: saved.leftOuterDeadzone,
                rightInnerDeadzone: saved.rightInnerDeadzone,
                rightOuterDeadzone: saved.rightOuterDeadzone,
                stickSensitivity: saved.stickSensitivity,
                horizontalStickMultiplier: saved.horizontalStickMultiplier,
                verticalStickMultiplier: saved.verticalStickMultiplier,
                adsStickMultiplier: saved.adsStickMultiplier,
                scopeStickMultiplier: saved.scopeStickMultiplier,
                responseCurve: saved.responseCurve,
                invertControllerY: saved.invertControllerY,
                triggerThreshold: saved.triggerThreshold,
                vibrationEnabled: saved.vibrationEnabled,
                vibrationIntensity: saved.vibrationIntensity,
                bindings: { ...saved.bindings },
              },
            };
            settingsRef.current = nextSettings;
            setSettings(nextSettings);
            SettingsManager.save(nextSettings);
          }
        }}
        onControllerDisconnected={() => {
          SharedTouchInput.clearAll();
          GamepadManager.clearInputState();
          simRef.current.keysHeld.clear();
          simRef.current.mouseDown = false;
          simRef.current.rightMouseDown = false;
          updateInputScheme(
            mobileViewportRef.current.isTouchCapable ? 'touch' : 'keyboard_mouse'
          );
        }}
      />
    </main>
  );
}
