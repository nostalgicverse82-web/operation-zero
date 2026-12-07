import React, { useEffect, useState } from 'react';
import {
  BotDifficulty,
  CustomMatchRules,
  GAME_MODE_CATALOG,
  GameMode,
  TeamId,
} from '../../shared/constants';
import { RoomSummary, ServerWalletState } from '../../shared/protocol';
import {
  ALL_WEAPONS_LIST,
  DEFAULT_LOADOUT_PRESETS,
  WEAPON_CATEGORIES,
  WEAPON_LIST,
  WeaponCategory,
  WeaponId,
  WEAPONS,
} from '../../shared/weapons';
import { AudioManager } from '../core/AudioManager';
import {
  GameSettings,
  getActiveLoadoutPreset,
  GraphicsQuality,
  KeybindConfig,
  MAX_PRESET_NAME_LEN,
  MobileGraphicsProfile,
  sanitizePresetName,
  THEME_CATALOG,
  ThemeId,
} from '../core/SettingsManager';
import { ActiveInputScheme } from '../input/InputManager';
import { AdaptiveGraphicsManager } from '../performance/AdaptiveGraphicsManager';
import { isDeveloperOnlyMap } from '../../shared/mapAccessPolicy';
import { NeoCyberiaLockedModal } from './NeoCyberiaLockedModal';
import { LobbyDetailPayload, NetworkClient } from '../networking/NetworkClient';
import {
  COSMETIC_CATALOG,
  CosmeticCategory,
  MARKETPLACE_SUPPLY_BUNDLES,
  PlayerProfileData,
  ProgressionManager,
  PurchaseCurrency,
} from '../progression/ProgressionManager';
import { isActiveCatalogueCosmetic } from '../progression/weaponFinishCatalog';
import {
  getUltraLegendarySkinForWeapon,
  getWeaponSkinPalette,
} from '../world/weaponSkinSystem';
import { ControllerSettingsPanel } from './ControllerSettingsPanel';
import { CrosshairEditorPanel } from './CrosshairPreview';
import { CustomMatchSettingsPanel } from './CustomMatchSettingsPanel';
import { OperationZeroEmblem, WeaponSilhouetteIcon } from './Icons';
import { PartyLobbyPage } from './PartyLobbyPage';
import { SocialChatDrawer } from './SocialChatDrawer';
import type { FriendEntry, PartySquadInviteEntry, PartyStateSnapshot } from '../../shared/protocol';
import { TouchSettingsPanel } from './TouchControlsOverlay';
import {
  WeaponPreview3D,
  computeNormalizedWeaponStats,
  computeShowroomWeaponStats,
} from './WeaponPreview3D';
import { getWeaponOpticConfig } from '../../shared/weaponOptics';
import {
  AccountGateModal,
  AccountGateView,
  AuthenticatedAccountInfo,
} from './AccountGateModal';
import { DeveloperConsole } from './DeveloperConsole';
import { NewsAndReportCenterModal } from './NewsAndReportCenter';
import { StartupIntroOverlay } from './StartupIntroOverlay';
import { AnimationLabDrawer } from './AnimationLabDrawer';
import { DeviceIntelligencePanel } from './DeviceIntelligencePanel';
import { DeviceConsentModal } from './DeviceConsentModal';
import { ResponsiveCinematicModal } from './ResponsiveCinematicModal';
import { DeviceConsentManager } from '../performance/DeviceConsentManager';
import { requestMobileFullscreenLandscape } from '../mobile/MobileViewportManager';
import { usePWAInstall } from '../mobile/usePWAInstall';
import {
  acknowledgeActiveCelebration,
  buildLevelUpCelebrationEvent,
  CelebrationEvent,
  CelebrationQueueState,
  createCelebrationQueueState,
  enqueueCelebrationEvents,
  loadSeenCelebrationKeys,
  saveSeenCelebrationKeys,
} from '../progression/CelebrationQueue';
import { MobileBottomNav } from './mobile/MobileBottomNav';
import { MobileMarketplace } from './mobile/MobileMarketplace';
import { MobileGunsmith } from './mobile/MobileGunsmith';
import { MobileLocker } from './mobile/MobileLocker';
import { SupplyCratesMarketplacePanel } from './SupplyCratesMarketplacePanel';
import { Founders100Modal } from './Founders100Modal';
import type { Founders100ClaimRecord, Founders100StatusPayload } from '../../shared/economy';

function getPageTransitionClass(panel: string): string {
  switch (panel) {
    case 'none':
      return 'oz-trans-lobby';
    case 'armory':
    case 'gunsmith':
    case 'locker':
    case 'loadout':
      return 'oz-trans-armory';
    case 'store':
    case 'marketplace':
    case 'crates':
      return 'oz-trans-store';
    case 'missions':
    case 'challenges':
    case 'ranks':
    case 'leaderboard':
    case 'multiplayer':
    case 'lobby':
      return 'oz-trans-tactical';
    default:
      return 'oz-trans-dossier';
  }
}


export type MenuPanel =
  | 'none'
  | 'prematch_deploy'
  | 'play_modes'
  | 'friends_lobby'
  | 'server_browser'
  | 'custom_games'
  | 'lan_guide'
  | 'loadout'
  | 'armory'
  | 'workshop'
  | 'locker'
  | 'marketplace'
  | 'challenges'
  | 'profile'
  | 'leaderboards'
  | 'settings'
  | 'controls'
  | 'credits';

export type SettingsTabId =
  | 'general'
  | 'appearance'
  | 'controls'
  | 'keybindings'
  | 'audio'
  | 'video'
  | 'device_intel'
  | 'crosshair'
  | 'controller'
  | 'touch'
  | 'accessibility'
  | 'gameplay';

interface MainMenuProps {
  bootComplete: boolean;
  onFinishBoot: () => void;
  activePanel: MenuPanel;
  setActivePanel: (panel: MenuPanel) => void;
  selectedMapId: string;
  onSelectMap: (mapId: string) => void;
  selectedWeapon: WeaponId;
  onSelectWeapon: (w: WeaponId) => void;
  selectedMode: GameMode;
  onSelectMode: (m: GameMode) => void;
  customRules: CustomMatchRules;
  onUpdateCustomRules: (r: CustomMatchRules) => void;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  profile: PlayerProfileData;
  onUnlockOrEquipCosmetic: (id: string) => void;
  onPurchaseWithCurrency?: (
    id: string,
    currency: PurchaseCurrency,
    targetWeaponId?: WeaponId,
    expectedPrice?: number
  ) => void;
  onEquipSkinForWeapon?: (weaponId: WeaponId, skinId: string) => void;
  onUnlockAllUltraLegendaries?: () => void;
  onPurchaseSupplyBundle?: (bundleId: string) => void;
  onServerWalletSynced?: (wallet: ServerWalletState, feedbackMsg?: string) => void;
  onResetProfile: () => void;
  activeInputScheme: ActiveInputScheme;
  rooms: RoomSummary[];
  currentLobby: LobbyDetailPayload | null;
  connected: boolean;
  rttMs: number;
  errorBanner: string | null;
  onClearError: () => void;
  onStartTraining: () => void;
  onQuickPlayMultiplayer: (mode: GameMode) => void;
  onCreateRoom: (opts: {
    name: string;
    mode: GameMode;
    mapId?: string;
    fragLimit: number;
    durationSec?: number;
    customRules?: CustomMatchRules;
    isPrivate?: boolean;
    teamAlphaName?: string;
    teamOmegaName?: string;
  }) => void;
  onJoinRoom: (roomId: string) => void;
  onLeaveLobby: () => void;
  onAddBotToRoom: (difficulty?: BotDifficulty) => void;
  onSwitchTeam: (targetTeam?: TeamId) => void;
  onToggleReady: () => void;
  onEnterLobbyMatch: () => void;
  onRefreshRooms: () => void;
  onUpdateRoomRules?: (opts: {
    mapId?: string;
    mode?: GameMode;
    fragLimit?: number;
    durationSec?: number;
    customRules?: CustomMatchRules;
    teamAlphaName?: string;
    teamOmegaName?: string;
  }) => void;
  onUpdateTeamNames?: (alpha: string, omega: string) => void;
  localPlayerSocketId?: string;
  onSyncIdentity?: (sessionToken: string, playerName: string) => void;
  onOpenHudEditor?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  networkClient?: NetworkClient | null;
  activeParty?: PartyStateSnapshot | null;
  partySquadInvites?: PartySquadInviteEntry[];
  partyActionError?: string | null;
  socialFriends?: FriendEntry[];
  onClearPartyError?: () => void;
  onOpenMatchmaking?: () => void;
  isDeveloperMapAccess?: boolean;
}

const MAP_CATALOG = [
  {
    id: 'neon_foundry',
    name: 'NEON FOUNDRY',
    range: 'Medium / Mixed Sightlines',
    players: 'Up to 8 Operatives (4v4 / FFA)',
    dimensions: '96m × 96m',
    available: true,
    description:
      'Industrial smelting arena with elevated reactor core, sniper catwalks, and low-clearance slide ducts.',
  },
  {
    id: 'dustline_outpost',
    name: 'DUSTLINE OUTPOST',
    range: 'Long / Open Lanes',
    players: 'Up to 8 Operatives (4v4 / FFA)',
    dimensions: '110m × 110m',
    available: true,
    description:
      'Arid frontier refinery and fortified logistics compound with central watchtower, dual ramps, and sniper ridges.',
  },
  {
    id: 'skyport_terminal',
    name: 'SKYPORT TERMINAL',
    range: 'Close–Medium Vertical',
    players: 'Up to 8 Operatives (4v4 / FFA)',
    dimensions: '104m × 104m',
    available: true,
    description:
      'High-altitude orbital transit concourse with central boarding bridge, departure gate decks, and slide-under scanners.',
  },
  {
    id: 'cyberia_1999',
    name: 'NEO-CYBERIA 1999',
    range: 'Massive 1200m × 1200m Tokyo Cyber-Megacity',
    players: 'Up to 8 Operatives (4v4 / FFA)',
    dimensions: '1200m × 1200m',
    available: true,
    description:
      'Living Tokyo-inspired 1999 cyberpunk megacity (1,200m × 1,200m, 10 interconnected districts) featuring 4-floor Cyberia Central Tower 01 + rooftop helipad, Shinto Electric Market (Akihabara-style), Tokyo Scramble Crossroads, Neon Nightlife Quarter, Old Cyberia Residential houses, Skyrail Transit viaduct, Industrial Yard & Waterfront Canal.',
  },
] as const;

export const MainMenu: React.FC<MainMenuProps> = ({
  bootComplete,
  onFinishBoot,
  activePanel,
  setActivePanel,
  selectedMapId,
  onSelectMap,
  selectedWeapon,
  onSelectWeapon,
  selectedMode,
  onSelectMode,
  customRules,
  onUpdateCustomRules,
  settings,
  onUpdateSettings,
  profile,
  onUnlockOrEquipCosmetic,
  onPurchaseWithCurrency,
  onEquipSkinForWeapon,
  onUnlockAllUltraLegendaries,
  onPurchaseSupplyBundle,
  onServerWalletSynced,
  onResetProfile,
  activeInputScheme,
  rooms,
  currentLobby,
  connected,
  rttMs,
  errorBanner,
  onClearError,
  onStartTraining,
  onQuickPlayMultiplayer,
  onCreateRoom,
  onJoinRoom,
  onLeaveLobby,
  onAddBotToRoom,
  onSwitchTeam,
  onToggleReady,
  onEnterLobbyMatch,
  onRefreshRooms,
  onUpdateRoomRules,
  onUpdateTeamNames,
  localPlayerSocketId = '',
  onSyncIdentity,
  onOpenHudEditor,
  networkClient = null,
  activeParty = null,
  partySquadInvites = [],
  partyActionError = null,
  socialFriends = [],
  onClearPartyError,
  onOpenMatchmaking,
  isDeveloperMapAccess = false,
}) => {
  const [showCyberiaLockedModal, setShowCyberiaLockedModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('general');
  const [lockerCategory, setLockerCategory] = useState<CosmeticCategory>('character_skin');
  const [lockerPreviewCharSkinId, setLockerPreviewCharSkinId] = useState<string>('');
  const [marketplaceTab, setMarketplaceTab] = useState<
    | 'all'
    | 'ultra_legendary'
    | 'weapon_skin'
    | 'character_skin'
    | 'crates'
    | 'special_offers'
    | 'banners_emblems'
    | 'bundles'
    | 'redeem_code'
  >('all');
  const [marketplaceSearchQuery, setMarketplaceSearchQuery] = useState<string>('');
  const [marketplaceFeedback, setMarketplaceFeedback] = useState<string | null>(null);
  const [marketplacePreviewMode, setMarketplacePreviewMode] = useState<
    'weapon' | 'character' | 'crate'
  >('weapon');
  const [marketplaceSelectedCharSkinId, setMarketplaceSelectedCharSkinId] =
    useState<string>('char_vanguard_default');
  const [marketplaceSelectedItemId, setMarketplaceSelectedItemId] =
    useState<string>('ultra_m416_sovereign_plasma');
  const [devUltraAccess, setDevUltraAccess] = useState<boolean>(false);
  const [deployStageView, setDeployStageView] = useState<'map_hologram' | 'weapon'>('map_hologram');
  const [lobbyStageMode, setLobbyStageMode] = useState<'operator' | 'weapon'>('operator');

  // 6-Digit Promotional Redeem Code state
  const [redeemCodeInput, setRedeemCodeInput] = useState<string>('');
  const [redeemSubmitting, setRedeemSubmitting] = useState<boolean>(false);
  const [redeemStatus, setRedeemStatus] = useState<{
    ok: boolean;
    reason?: string;
    message: string;
    rewardCoins?: number;
    rewardDiamonds?: number;
    rewardCosmeticIds?: string[];
  } | null>(null);

  // Owner / Admin Promotional Campaign Generator state
  const [showAdminGenerator, setShowAdminGenerator] = useState<boolean>(false);
  const [adminSecretInput, setAdminSecretInput] = useState<string>('');
  const [adminCustomCode, setAdminCustomCode] = useState<string>('');
  const [adminCampaignTitle, setAdminCampaignTitle] = useState<string>('CYBERIA SYNDICATE DROP');
  const [adminMaxClaims, setAdminMaxClaims] = useState<number>(50);
  const [adminRewardCoins, setAdminRewardCoins] = useState<number>(5000);
  const [adminRewardDiamonds, setAdminRewardDiamonds] = useState<number>(2500);
  const [adminRewardCosmetic, setAdminRewardCosmetic] = useState<string>('');
  const [adminExpiresHours, setAdminExpiresHours] = useState<number>(168);
  const [adminGeneratedCode, setAdminGeneratedCode] = useState<string | null>(null);
  const [adminStatusMsg, setAdminStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [adminCampaignList, setAdminCampaignList] = useState<
    Array<{
      campaignId: string;
      codeHint: string;
      title: string;
      maxClaims: number;
      claimedCount: number;
      active: boolean;
      rewardCoins: number;
      rewardDiamonds: number;
    }>
  >([]);

  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [newRoomName, setNewRoomName] = useState('FOUNDRY-SECTOR-1');
  const [newRoomMode, setNewRoomMode] = useState<GameMode>(GameMode.TDM);
  const [newRoomFragLimit, setNewRoomFragLimit] = useState(40);
  const [botDiffSelect, setBotDiffSelect] = useState<BotDifficulty>('normal');
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [lanInfo, setLanInfo] = useState<{ port: number; lanAddresses: string[] }>({
    port: 3000,
    lanAddresses: ['127.0.0.1'],
  });
  const [listeningKey, setListeningKey] = useState<keyof KeybindConfig | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [armoryCategory, setArmoryCategory] = useState<'All' | WeaponCategory>('Rifle');
  const [armorySearchQuery, setArmorySearchQuery] = useState<string>('');
  const [armorySortBy, setArmorySortBy] = useState<'default' | 'name' | 'damage' | 'rpm' | 'range'>(
    'default'
  );
  const [armoryFilterOpen, setArmoryFilterOpen] = useState<boolean>(false);
  const [armoryPreviewSkinId, setArmoryPreviewSkinId] = useState<string>('');
  const [editingSlotIndex, setEditingSlotIndex] = useState<number>(0);
  const [presetRenameDraft, setPresetRenameDraft] = useState<string>('');

  // First-visit unique identity modal & callsign rename state (do not block Home Hub on initial load)
  const [showWelcomeIdentityModal, setShowWelcomeIdentityModal] = useState<boolean>(false);
  const [welcomeUsernameDraft, setWelcomeUsernameDraft] = useState<string>(() =>
    settings.hasRegisteredUsername ? settings.playerName : ''
  );
  const [welcomeAvailability, setWelcomeAvailability] = useState<{
    checking: boolean;
    available: boolean | null;
    reason?: string;
    message?: string;
  }>({ checking: false, available: null });
  const [welcomeSubmitting, setWelcomeSubmitting] = useState<boolean>(false);

  const [renameCallsignDraft, setRenameCallsignDraft] = useState<string>(settings.playerName);
  const [renameStatusMsg, setRenameStatusMsg] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [renameSubmitting, setRenameSubmitting] = useState<boolean>(false);

  // Account System, News/Report Center & Owner Developer Console State
  const [accountInfo, setAccountInfo] = useState<{
    accountType: 'registered' | 'guest' | 'owner';
    role: 'player' | 'creator' | 'owner';
    tier: 'standard' | 'free_access' | 'unlimited_wallet' | 'creator' | 'owner';
    isOwner: boolean;
    isCreator: boolean;
    email: string | null;
    emailVerified: boolean;
  }>({
    accountType: 'guest',
    role: 'player',
    tier: 'standard',
    isOwner: false,
    isCreator: false,
    email: null,
    emailVerified: false,
  });
  const [accountGateOpen, setAccountGateOpen] = useState<boolean>(false);
  const [accountGateView, setAccountGateView] = useState<AccountGateView>('entry_choice');
  const [newsReportModalOpen, setNewsReportModalOpen] = useState<boolean>(false);
  const [newsReportTab, setNewsReportTab] = useState<
    'news' | 'reports' | 'gifts' | 'account_security'
  >('news');
  const [developerConsoleOpen, setDeveloperConsoleOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.pathname.startsWith('/developer') ||
      new URLSearchParams(window.location.search).get('dev') === '1'
    );
  });
  const [hasUnreadAnnouncements, setHasUnreadAnnouncements] = useState<boolean>(false);
  const [activeGiftReveal, setActiveGiftReveal] = useState<any | null>(null);
  const [giftRevealStage, setGiftRevealStage] = useState<1 | 2 | 3>(1);
  const [authoritativeMarketplace, setAuthoritativeMarketplace] = useState<{
    overrides: Record<
      string,
      { costCoins: number; costDiamonds: number; currencyMode: string }
    >;
    offers: Array<{
      offerId: string;
      title: string;
      subtitle: string;
      description: string;
      bannerTheme: string;
      badgeText: string;
      itemIds: string[];
      discountPercent: number;
      durationPreset: string;
      expiresAtMs: number | null;
      active: boolean;
      paused: boolean;
      terminated: boolean;
    }>;
  }>({ overrides: {}, offers: [] });
  const [armoryPreviewMode, setArmoryPreviewMode] = useState<'stand' | 'operator'>('stand');
  const [armoryPreviewOperatorId, setArmoryPreviewOperatorId] = useState<string | null>(null);
  const [foundersModalOpen, setFoundersModalOpen] = useState<boolean>(false);
  const [foundersStatus, setFoundersStatus] = useState<Founders100StatusPayload | null>(null);
  const [foundersClaiming, setFoundersClaiming] = useState<boolean>(false);
  const [foundersError, setFoundersError] = useState<string | null>(null);
  const [replayStartupIntroActive, setReplayStartupIntroActive] = useState<boolean>(false);
  const [devAnimationLabOpen, setDevAnimationLabOpen] = useState<boolean>(false);
  const [celebrationQueue, setCelebrationQueue] = useState<CelebrationQueueState>(() =>
    createCelebrationQueueState(loadSeenCelebrationKeys())
  );
  const activeCelebration: CelebrationEvent | null = celebrationQueue.active;
  const lastPlayedCelebrationIdRef = React.useRef<string | null>(null);
  const transitionDemoTimersRef = React.useRef<number[]>([]);

  const pushCelebrations = React.useCallback((incoming: CelebrationEvent[]) => {
    setCelebrationQueue((prev) => {
      const next = enqueueCelebrationEvents(prev, incoming);
      saveSeenCelebrationKeys(next.seenKeys);
      return next;
    });
  }, []);

  const dismissActiveCelebration = React.useCallback(() => {
    AudioManager.playModalClose();
    setCelebrationQueue((prev) => {
      const next = acknowledgeActiveCelebration(prev);
      saveSeenCelebrationKeys(next.seenKeys);
      return next;
    });
  }, []);

  const prevLevelRef = React.useRef<number>(profile.level);
  const prevCompletedChallengesRef = React.useRef<Set<string>>(
    new Set(profile.challenges.filter((c) => c.completed).map((c) => c.id))
  );
  const prevUnlockedCosmeticsRef = React.useRef<Set<string>>(
    new Set(profile.unlockedCosmetics || [])
  );
  const prevActivePanelRef = React.useRef<MenuPanel>(activePanel);

  // Subtle living lobby ambient bed while navigating menu; cleans up when entering combat
  useEffect(() => {
    AudioManager.startLobbyAmbience();
    return () => {
      AudioManager.stopLobbyAmbience();
      transitionDemoTimersRef.current.forEach((id) => window.clearTimeout(id));
      transitionDemoTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (prevActivePanelRef.current !== activePanel) {
      prevActivePanelRef.current = activePanel;
      if (!settings.reducedMotion) {
        AudioManager.playPageTransition();
      }
    }
  }, [activePanel, settings.reducedMotion]);

  useEffect(() => {
    fetch('/api/marketplace/catalog')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok) {
          setAuthoritativeMarketplace({
            overrides: d.overrides || {},
            offers: Array.isArray(d.offers) ? d.offers : [],
          });
        }
      })
      .catch(() => {});
  }, [activePanel, developerConsoleOpen]);

  const fetchFounders100Status = React.useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (settings.sessionToken) {
        headers.Authorization = `Bearer ${settings.sessionToken}`;
      }
      const res = await fetch('/api/campaign/founders-100', { headers });
      const data = await res.json();
      if (data?.ok) {
        const parsed = (data.status || data.campaignStatus || data) as Founders100StatusPayload;
        if (typeof parsed.totalSlots === 'number') {
          setFoundersStatus(parsed);
        }
      }
    } catch {
      // Keep previous status if offline
    }
  }, [settings.sessionToken]);

  useEffect(() => {
    fetchFounders100Status();
  }, [fetchFounders100Status, activePanel]);

  const handleClaimFounders100 = React.useCallback(async (): Promise<Founders100ClaimRecord | null> => {
    setFoundersClaiming(true);
    setFoundersError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.sessionToken) {
        headers.Authorization = `Bearer ${settings.sessionToken}`;
      }
      const res = await fetch('/api/campaign/founders-100/claim', {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      });
      const data = await res.json();
      const nextStatus = (data?.campaignStatus || data?.status) as Founders100StatusPayload | undefined;
      if (!data?.ok) {
        setFoundersError(data?.message || data?.error || 'Could not claim Founders 100 drop.');
        if (nextStatus && typeof nextStatus.totalSlots === 'number') setFoundersStatus(nextStatus);
        return null;
      }
      if (nextStatus && typeof nextStatus.totalSlots === 'number') setFoundersStatus(nextStatus);
      if (data.wallet && onServerWalletSynced) {
        onServerWalletSynced(data.wallet, data.message || 'Founders 100 reward claimed!');
      }
      return (data.claimRecord as Founders100ClaimRecord) || null;
    } catch {
      setFoundersError('Network error while claiming Founders 100 reward.');
      return null;
    } finally {
      setFoundersClaiming(false);
    }
  }, [settings.sessionToken, onServerWalletSynced]);

  // Authoritative level-up detection (supports multi-level jumps & deduplication)
  useEffect(() => {
    if (profile.level > prevLevelRef.current) {
      pushCelebrations([buildLevelUpCelebrationEvent(prevLevelRef.current, profile.level, false)]);
    }
    prevLevelRef.current = profile.level;
  }, [profile.level, pushCelebrations]);

  // Authoritative mission completion detection (queues ALL newly completed missions without dropping extras)
  useEffect(() => {
    const prevSet = prevCompletedChallengesRef.current;
    const newlyCompletedList = profile.challenges.filter(
      (c) => c.completed && !prevSet.has(c.id)
    );
    if (newlyCompletedList.length > 0) {
      const events: CelebrationEvent[] = newlyCompletedList.map((c) => ({
        eventKey: `mission:${c.id}`,
        kind: 'mission_complete',
        badge: 'MISSION COMPLETED · AUTHORITATIVE REWARD',
        title: c.title,
        subtitle: c.description,
        rewardText: `+${c.rewardXp} XP  ·  +${c.rewardCredits} N-COINS`,
      }));
      pushCelebrations(events);
    }
    prevCompletedChallengesRef.current = new Set(
      profile.challenges.filter((c) => c.completed).map((c) => c.id)
    );
  }, [profile.challenges, pushCelebrations]);

  // Authoritative cosmetic / weapon unlock detection (1–3 items; skips bulk dev grant)
  useEffect(() => {
    const prevSet = prevUnlockedCosmeticsRef.current;
    const curList = profile.unlockedCosmetics || [];
    const newlyAdded = curList.filter((id) => !prevSet.has(id));
    if (newlyAdded.length >= 1 && newlyAdded.length <= 3) {
      const unlockEvents: CelebrationEvent[] = [];
      for (const itemId of newlyAdded) {
        const catalogEntry = COSMETIC_CATALOG.find((c) => c.id === itemId);
        if (!catalogEntry) continue;
        const isSuit = catalogEntry.category === 'character_skin';
        unlockEvents.push({
          eventKey: `unlock:${catalogEntry.id}`,
          kind: isSuit ? 'operator_unlock' : 'skin_unlock',
          badge: `${(catalogEntry.rarity || 'legendary').replace('_', ' ').toUpperCase()} UNLOCKED`,
          title: catalogEntry.name,
          subtitle: catalogEntry.description,
          rewardText: isSuit
            ? '3D OPERATOR EXOSUIT ADDED TO LOCKER'
            : `3D WEAPON COSMETIC READY IN ARMORY${
                catalogEntry.targetWeaponLabel ? ` · ${catalogEntry.targetWeaponLabel}` : ''
              }`,
          cosmeticId: catalogEntry.id,
          weaponId: catalogEntry.targetWeaponId || selectedWeapon,
          isCharacterSuit: isSuit,
        });
      }
      if (unlockEvents.length > 0) {
        pushCelebrations(unlockEvents);
      }
    }
    prevUnlockedCosmeticsRef.current = new Set(curList);
  }, [profile.unlockedCosmetics, selectedWeapon, pushCelebrations]);

  // Synchronized celebration sound trigger (fires exactly once per unique eventKey)
  useEffect(() => {
    if (!activeCelebration) {
      lastPlayedCelebrationIdRef.current = null;
      return;
    }
    if (lastPlayedCelebrationIdRef.current === activeCelebration.eventKey) return;
    lastPlayedCelebrationIdRef.current = activeCelebration.eventKey;

    if (activeCelebration.kind === 'level_up' || activeCelebration.kind === 'rank_promotion') {
      AudioManager.playLevelUpCelebration();
    } else if (activeCelebration.kind === 'mission_complete') {
      AudioManager.playMissionComplete();
    } else {
      AudioManager.playRewardReveal();
    }
  }, [activeCelebration]);

  const [accountWelcomeBanner, setAccountWelcomeBanner] = useState<{
    badge: string;
    headline: string;
    subtext: string;
    isOwner: boolean;
  } | null>(null);

  useEffect(() => {
    if (!accountWelcomeBanner) return;
    const t = window.setTimeout(
      () => setAccountWelcomeBanner(null),
      settings.reducedMotion ? 1200 : 4400
    );
    return () => window.clearTimeout(t);
  }, [accountWelcomeBanner, settings.reducedMotion]);

  // Auto-advance queued non-preview level-up notifications gently only if reduced motion is enabled
  useEffect(() => {
    if (!activeCelebration || !settings.reducedMotion) return;
    const t = window.setTimeout(() => dismissActiveCelebration(), 2200);
    return () => window.clearTimeout(t);
  }, [activeCelebration, settings.reducedMotion, dismissActiveCelebration]);

  useEffect(() => {
    if (!activeGiftReveal) return;
    setGiftRevealStage(1);
    const t1 = window.setTimeout(() => setGiftRevealStage(2), settings.reducedMotion ? 300 : 1200);
    const t2 = window.setTimeout(() => setGiftRevealStage(3), settings.reducedMotion ? 600 : 2400);
    const t3 = window.setTimeout(
      () => setActiveGiftReveal(null),
      settings.reducedMotion ? 2200 : 7500
    );
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [activeGiftReveal, settings.reducedMotion]);

  // Lobby Host Team Names draft state
  const [teamAlphaDraft, setTeamAlphaDraft] = useState<string>('TEAM ALPHA');
  const [teamOmegaDraft, setTeamOmegaDraft] = useState<string>('TEAM OMEGA');

  useEffect(() => {
    if (currentLobby?.teamNames) {
      setTeamAlphaDraft(currentLobby.teamNames.alpha || 'TEAM ALPHA');
      setTeamOmegaDraft(currentLobby.teamNames.omega || 'TEAM OMEGA');
    }
  }, [currentLobby?.roomId, currentLobby?.teamNames?.alpha, currentLobby?.teamNames?.omega]);

  const [armoryPreviewWeaponId, setArmoryPreviewWeaponId] = useState<WeaponId>(selectedWeapon);
  const [armorySlotModalOpen, setArmorySlotModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (activePanel === 'armory') {
      setArmoryPreviewWeaponId(selectedWeapon);
      setArmorySlotModalOpen(false);
    }
  }, [activePanel]);

  // Check for unread announcements (unobtrusive red dot only, zero popups/sounds)
  useEffect(() => {
    fetch('/api/announcements')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.announcements) && d.announcements.length > 0) {
          const latestId = d.announcements[0].announcementId;
          try {
            const seenId = window.localStorage.getItem('oz_last_seen_announcement');
            if (seenId !== latestId) {
              setHasUnreadAnnouncements(true);
            }
          } catch {
            // ignore storage restriction
          }
        }
      })
      .catch(() => {});
  }, []);

  // Validate existing session token on mount
  useEffect(() => {
    if (settings.sessionToken) {
      fetch(`/api/identity/session?token=${encodeURIComponent(settings.sessionToken)}`)
        .then((r) => r.json())
        .then((data) => {
          if ((data?.authenticated || data?.valid) && data.username) {
            setShowWelcomeIdentityModal(false);
            setRenameCallsignDraft(data.username);
            setAccountInfo({
              accountType: data.accountType || 'guest',
              role: data.role || 'player',
              tier: data.tier || (data.isOwner ? 'owner' : 'standard'),
              isOwner: Boolean(data.isOwner),
              isCreator: Boolean(data.isCreator || data.tier === 'creator'),
              email: data.email || null,
              emailVerified: Boolean(data.emailVerified),
            });
            if (Array.isArray(data.pendingGifts) && data.pendingGifts.length > 0) {
              setActiveGiftReveal(data.pendingGifts[0]);
            }
            if (
              settings.playerName !== data.username ||
              settings.playerId !== data.playerId ||
              !settings.hasRegisteredUsername
            ) {
              onUpdateSettings({
                ...settings,
                playerId: data.playerId,
                playerName: data.username,
                hasRegisteredUsername: true,
              });
            }
            onSyncIdentity?.(settings.sessionToken || '', data.username);
            if (data.wallet && onServerWalletSynced) {
              onServerWalletSynced(data.wallet);
            }
          }
        })
        .catch(() => {});
    }
  }, []);

  // Synchronize Cloud Profile when authenticated
  useEffect(() => {
    if (!settings.sessionToken) return;
    const timer = window.setTimeout(() => {
      fetch('/api/profile/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.sessionToken}`,
        },
        body: JSON.stringify({
          level: profile.level,
          xp: profile.xp,
          equippedWeaponId: selectedWeapon,
          equippedCharacterSkin: profile.equipped?.character_skin || 'char_vanguard_default',
          equippedWeaponSkin: profile.equipped?.weapon_skin || 'wrap_factory_slate',
          careerKills: profile.eliminations,
          careerDeaths: profile.deaths,
          careerMatches: profile.totalMatches,
          careerWins: profile.wins,
          careerHeadshots: profile.headshots,
          loadoutsJson: settings.loadoutPresets || [],
        }),
      }).catch(() => {});
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    settings.sessionToken,
    profile.level,
    profile.xp,
    profile.eliminations,
    profile.totalMatches,
    selectedWeapon,
  ]);

  const handleAccountAuthenticated = (
    info: AuthenticatedAccountInfo,
    openDevAfter = false
  ) => {
    const resolvedTier = (info as any).tier || (info.isOwner ? 'owner' : 'standard');
    const isElevated = Boolean(
      info.isOwner || (info as any).isCreator || resolvedTier === 'creator' || resolvedTier === 'owner'
    );
    setDevUltraAccess(isElevated);
    setAccountInfo({
      accountType: info.accountType,
      role: info.role,
      tier: resolvedTier,
      isOwner: info.isOwner,
      isCreator: Boolean((info as any).isCreator || resolvedTier === 'creator'),
      email: info.email,
      emailVerified: info.emailVerified,
    });
    setRenameCallsignDraft(info.username);
    onUpdateSettings({
      ...settings,
      playerId: info.playerId,
      playerName: info.username,
      sessionToken: info.sessionToken,
      hasRegisteredUsername: true,
    });
    onSyncIdentity?.(info.sessionToken, info.username);
    if (info.wallet && onServerWalletSynced) {
      onServerWalletSynced(info.wallet);
    } else if (info.accountType === 'guest' && onServerWalletSynced) {
      onServerWalletSynced({
        playerId: info.playerId,
        credits: 2500,
        diamonds: 50,
        xp: 0,
        level: 1,
        unlockedCosmetics: [
          'char_default_vanguard',
          'char_vanguard_default',
          'skin_cobalt_grid',
          'wrap_factory_slate',
          'emblem_zero_prime',
          'banner_neon_grid',
        ],
        equipped: {
          character_skin: 'char_vanguard_default',
          weapon_skin: 'wrap_factory_slate',
          emblem: 'emblem_zero_prime',
          banner: 'banner_neon_grid',
        },
        weaponSkinsByWeapon: {},
        claimedBundles: [],
        entitlements: {
          unlimitedCoins: false,
          unlimitedDiamonds: false,
          fullInventoryUnlock: false,
        },
      });
    }
    setAccountGateOpen(false);
    const uname = (info.username || 'OPERATIVE').toUpperCase();
    if (info.isOwner) {
      setAccountWelcomeBanner({
        badge: 'OWNER ACCESS GRANTED',
        headline: `WELCOME BACK, ${uname}`,
        subtext: 'COMMAND AUTHORITY ONLINE · ALL 92 WEAPONS & OWNER CONTROLS ACTIVE',
        isOwner: true,
      });
    } else if (accountGateView === 'signup' || accountGateView === 'upgrade_guest') {
      setAccountWelcomeBanner({
        badge: 'OPERATIVE CREATED',
        headline: `WELCOME, ${uname}`,
        subtext: 'PERMANENT OPERATIVE DOSSIER INITIALIZED · CLOUD PROGRESSION ACTIVE',
        isOwner: false,
      });
    } else if (info.accountType === 'guest') {
      setAccountWelcomeBanner({
        badge: 'TACTICAL GUEST ACCESS',
        headline: `WELCOME, ${uname}`,
        subtext: 'TEMPORARY CALLSIGN ACTIVE · UPGRADE ANYTIME TO SAVE CAREER PROGRESS',
        isOwner: false,
      });
    } else {
      setAccountWelcomeBanner({
        badge: 'ACCESS GRANTED',
        headline: `WELCOME BACK, ${uname}`,
        subtext: 'CLOUD PROFILE SYNCHRONIZED · READY FOR DEPLOYMENT',
        isOwner: false,
      });
    }
    AudioManager.playWelcomeReveal();
    if (openDevAfter && isElevated) {
      setDeveloperConsoleOpen(true);
    }
  };

  const handleSignOutAccount = async () => {
    if (settings.sessionToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${settings.sessionToken}` },
        });
      } catch {
        // ignore
      }
    }
    setDevUltraAccess(false);
    setAccountInfo({
      accountType: 'guest',
      role: 'player',
      tier: 'standard',
      isOwner: false,
      isCreator: false,
      email: null,
      emailVerified: false,
    });
    onUpdateSettings({
      ...settings,
      sessionToken: '',
      hasRegisteredUsername: false,
    });
    setNewsReportModalOpen(false);
    setDeveloperConsoleOpen(false);
    setAccountGateView('entry_choice');
    setAccountGateOpen(true);
  };


  // Debounced availability check while typing in the Welcome Identity Modal
  useEffect(() => {
    if (!showWelcomeIdentityModal) return;
    const trimmed = welcomeUsernameDraft.trim();
    if (!trimmed) {
      setWelcomeAvailability({ checking: false, available: null });
      return;
    }
    setWelcomeAvailability((prev) => ({ ...prev, checking: true }));
    const timer = window.setTimeout(() => {
      fetch('/api/identity/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: trimmed,
          excludePlayerId: settings.playerId || undefined,
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          setWelcomeAvailability({
            checking: false,
            available: Boolean(data.available),
            reason: data.reason,
            message: data.message,
          });
        })
        .catch(() => {
          setWelcomeAvailability({
            checking: false,
            available: /^[A-Za-z0-9_]{3,16}$/.test(trimmed),
          });
        });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [welcomeUsernameDraft, showWelcomeIdentityModal, settings.playerId]);

  const handleRegisterFirstVisitUsername = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = welcomeUsernameDraft.trim();
    if (!trimmed || welcomeSubmitting) return;
    setWelcomeSubmitting(true);
    try {
      const resp = await fetch('/api/identity/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: trimmed,
          existingToken: settings.sessionToken || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setWelcomeAvailability({
          checking: false,
          available: false,
          reason: data.reason || 'USERNAME_TAKEN',
          message: data.message || 'Username unavailable. Please try another callsign.',
        });
        setWelcomeSubmitting(false);
        return;
      }
      AudioManager.playUiConfirm();
      const nextSettings: GameSettings = {
        ...settings,
        playerId: data.playerId,
        sessionToken: data.sessionToken,
        playerName: data.username,
        hasRegisteredUsername: true,
      };
      onUpdateSettings(nextSettings);
      setRenameCallsignDraft(data.username);
      onSyncIdentity?.(data.sessionToken, data.username);
      if (data.wallet && onServerWalletSynced) {
        onServerWalletSynced(data.wallet);
      }
      setShowWelcomeIdentityModal(false);
    } catch {
      // Fallback if offline
      if (/^[A-Za-z0-9_]{3,16}$/.test(trimmed)) {
        onUpdateSettings({
          ...settings,
          playerName: trimmed,
          hasRegisteredUsername: true,
        });
        setRenameCallsignDraft(trimmed);
        setShowWelcomeIdentityModal(false);
      }
    } finally {
      setWelcomeSubmitting(false);
    }
  };

  const handleRenameCallsign = async () => {
    const trimmed = renameCallsignDraft.trim();
    if (!trimmed || renameSubmitting) return;
    setRenameSubmitting(true);
    setRenameStatusMsg(null);
    try {
      const endpoint = settings.sessionToken ? '/api/identity/rename' : '/api/identity/register';
      const bodyPayload = settings.sessionToken
        ? { sessionToken: settings.sessionToken, username: trimmed, newUsername: trimmed }
        : { username: trimmed };
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setRenameStatusMsg({
          ok: false,
          text: data.message || 'Callsign could not be updated.',
        });
        setRenameSubmitting(false);
        return;
      }
      AudioManager.playUiConfirm();
      const nextToken = data.sessionToken || settings.sessionToken;
      const nextPlayerId = data.playerId || settings.playerId;
      onUpdateSettings({
        ...settings,
        playerId: nextPlayerId,
        sessionToken: nextToken,
        playerName: data.username,
        hasRegisteredUsername: true,
      });
      setRenameCallsignDraft(data.username);
      onSyncIdentity?.(nextToken, data.username);
      setRenameStatusMsg({
        ok: true,
        text: `Callsign updated to ${data.username} across all active lobbies.`,
      });
    } catch {
      setRenameStatusMsg({
        ok: false,
        text: 'Network error while verifying callsign uniqueness.',
      });
    } finally {
      setRenameSubmitting(false);
    }
  };

  const handleRedeemPromotionalCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = redeemCodeInput.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setRedeemStatus({
        ok: false,
        reason: 'INVALID_FORMAT',
        message: 'Promotional codes must be exactly 6 digits (0–9).',
      });
      return;
    }
    setRedeemSubmitting(true);
    setRedeemStatus(null);
    try {
      const resp = await fetch('/api/economy/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken: settings.sessionToken,
          playerId: settings.playerId || 'LOCAL_OPERATOR',
          code: cleaned,
          transactionId: `redeem_${cleaned}_${Date.now()}`,
        }),
      });
      const data = await resp.json();
      if (!data.ok) {
        setRedeemStatus({
          ok: false,
          reason: data.reason,
          message: data.message || 'Redeem code could not be claimed.',
        });
        setRedeemSubmitting(false);
        return;
      }
      AudioManager.playUiConfirm();
      if (data.wallet && onServerWalletSynced) {
        onServerWalletSynced(data.wallet, data.message);
      }
      setRedeemStatus({
        ok: true,
        reason: 'SUCCESS',
        message: data.message,
        rewardCoins: data.rewardCoins,
        rewardDiamonds: data.rewardDiamonds,
        rewardCosmeticIds: data.rewardCosmeticIds,
      });
      setRedeemCodeInput('');
    } catch {
      setRedeemStatus({
        ok: false,
        reason: 'NETWORK_ERROR',
        message: 'Unable to reach authoritative economy server.',
      });
    } finally {
      setRedeemSubmitting(false);
    }
  };

  const handleFetchAdminCampaigns = async (secretOverride?: string) => {
    const secret = (secretOverride ?? adminSecretInput).trim();
    if (!secret) return;
    try {
      const resp = await fetch('/api/admin/campaigns', {
        headers: { 'x-admin-secret': secret },
      });
      const data = await resp.json();
      if (resp.ok && data.ok && Array.isArray(data.campaigns)) {
        setAdminCampaignList(data.campaigns);
      } else {
        setAdminStatusMsg({
          ok: false,
          text: data.message || 'Invalid Owner Admin Secret.',
        });
      }
    } catch {
      setAdminStatusMsg({ ok: false, text: 'Failed to load campaigns.' });
    }
  };

  const handleCreateAdminCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const secret = adminSecretInput.trim();
    if (!secret) {
      setAdminStatusMsg({ ok: false, text: 'Enter ADMIN_SECRET to generate promotional codes.' });
      return;
    }
    setAdminStatusMsg(null);
    setAdminGeneratedCode(null);
    try {
      const expiresAtMs =
        adminExpiresHours > 0 ? Date.now() + adminExpiresHours * 3600 * 1000 : null;
      const resp = await fetch('/api/admin/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': secret,
        },
        body: JSON.stringify({
          customCode: adminCustomCode.trim() || undefined,
          title: adminCampaignTitle.trim() || 'OPERATION ZERO SUPPLY DROP',
          maxClaims: adminMaxClaims,
          rewardCoins: adminRewardCoins,
          rewardDiamonds: adminRewardDiamonds,
          rewardCosmeticIds: adminRewardCosmetic ? [adminRewardCosmetic] : [],
          expiresAtMs,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setAdminStatusMsg({
          ok: false,
          text: data.message || 'Could not create campaign.',
        });
        return;
      }
      AudioManager.playUiConfirm();
      setAdminGeneratedCode(data.rawCode);
      setAdminStatusMsg({
        ok: true,
        text: `Created 6-digit campaign code ${data.rawCode} (Max ${data.campaign.maxClaims} claims).`,
      });
      setAdminCustomCode('');
      handleFetchAdminCampaigns(secret);
    } catch {
      setAdminStatusMsg({ ok: false, text: 'Network error creating campaign.' });
    }
  };

  const handleToggleAdminCampaign = async (campaignId: string, active: boolean) => {
    const secret = adminSecretInput.trim();
    if (!secret) return;
    try {
      const resp = await fetch('/api/admin/campaigns/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-secret': secret,
        },
        body: JSON.stringify({ campaignId, active }),
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        handleFetchAdminCampaigns(secret);
      }
    } catch {
      // ignore
    }
  };

  const activePreset = getActiveLoadoutPreset(settings);

  // Prioritize signature catalogue weapons in Default sort so RIFLE opens with M4A1, AK47, SCAR, GROZA, FAMAS, XM8 matching the reference UI while keeping all 92 weapons accessible
  const SHOWROOM_WEAPON_PRIORITY: ReadonlyArray<WeaponId> = [
    'm4a1',
    'ak47',
    'scar',
    'groza',
    'famas',
    'xm8',
    'an94',
    'aug',
    'g36',
    'parafal',
    'kingfisher',
    'm7',
    'assault_rifle',
    'svd_dragunov',
    'woodpecker',
    'sks',
    'm14',
    'ac80',
    'vss',
    'm249',
    'm60',
    'kord',
    'gatling',
    'rpk',
    'mp40_smg',
    'ump',
    'mp5',
    'vector',
    'p90',
    'thompson',
    'bizon',
    'mac10',
    'cg15',
    'm1887',
    'm1014',
    'spas12',
    'mag7',
    'trogon',
    'charge_buster',
    'awm',
    'kar98k',
    'm82b',
    'm24',
    'vsk94',
    'desert_eagle',
    'usp',
    'g18',
    'm500',
    'm1917',
    'fgl24',
    'm79',
    'mgl140',
    'rgs50',
    'crossbow',
  ];

  const filteredArmoryWeapons = ALL_WEAPONS_LIST.filter((w) => {
    const q = armorySearchQuery.trim().toLowerCase();
    if (q.length > 0) {
      return (
        w.name.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q) ||
        w.shortCode.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q) ||
        w.roleDescription.toLowerCase().includes(q)
      );
    }
    return armoryCategory === 'All' || w.category === armoryCategory;
  }).sort((a, b) => {
    if (armorySortBy === 'name') return a.name.localeCompare(b.name);
    if (armorySortBy === 'damage') {
      const dmgA = a.bodyDamage * (a.pelletsPerShot || 1);
      const dmgB = b.bodyDamage * (b.pelletsPerShot || 1);
      return dmgB - dmgA;
    }
    if (armorySortBy === 'rpm') return b.rpm - a.rpm;
    if (armorySortBy === 'range') return b.maxRange - a.maxRange;
    const prioA = SHOWROOM_WEAPON_PRIORITY.indexOf(a.id);
    const prioB = SHOWROOM_WEAPON_PRIORITY.indexOf(b.id);
    if (prioA !== -1 && prioB !== -1) return prioA - prioB;
    if (prioA !== -1) return -1;
    if (prioB !== -1) return 1;
    return 0;
  });

  const getCardShortTitle = (w: (typeof ALL_WEAPONS_LIST)[number]): string => {
    const upperCode = (w.shortCode || '').toUpperCase();
    if (w.id === 'm4a1') return 'M4A1';
    if (w.id === 'ak47') return 'AK47';
    if (w.id === 'scar') return 'SCAR';
    if (w.id === 'groza') return 'GROZA';
    if (w.id === 'famas') return 'FAMAS';
    if (w.id === 'xm8') return 'XM8';
    if (w.id === 'an94') return 'AN94';
    if (w.id === 'aug') return 'AUG';
    if (w.id === 'g36') return 'G36';
    if (w.id === 'parafal') return 'PARAFAL';
    if (w.id === 'kingfisher') return 'KINGFISHER';
    if (w.id === 'm7') return 'M7';
    if (w.id === 'mp40_smg') return 'MP40';
    if (w.id === 'svd_dragunov') return 'SVD';
    if (w.id === 'assault_rifle') return 'M416';
    if (w.id === 'sniper_rifle') return 'DSR-50';
    if (w.id === 'shotgun') return 'M870';
    if (w.id === 'smg') return 'KRISS K9';
    if (upperCode && upperCode.length >= 2 && upperCode.length <= 12) {
      return upperCode;
    }
    return w.name.split(' ')[0].toUpperCase();
  };

  useEffect(() => {
    const targetWId = activePanel === 'armory' ? armoryPreviewWeaponId : selectedWeapon;
    setArmoryPreviewSkinId((prev) => {
      if (!prev) return '';
      return ProgressionManager.isSkinCompatibleWithWeapon(prev, targetWId) ? prev : '';
    });
    setMarketplaceSelectedItemId((prev) => {
      const item = COSMETIC_CATALOG.find((c) => c.id === prev);
      if (
        item &&
        item.category === 'weapon_skin' &&
        !ProgressionManager.isSkinCompatibleWithWeapon(item.id, targetWId)
      ) {
        return (
          getUltraLegendarySkinForWeapon(targetWId) ||
          ProgressionManager.getEffectiveSkinForWeapon(profile, targetWId)
        );
      }
      return prev;
    });
  }, [selectedWeapon, armoryPreviewWeaponId, activePanel, profile]);

  const selectLoadoutPreset = (presetId: typeof settings.activeLoadoutPresetId) => {
    const presets = settings.loadoutPresets?.length
      ? settings.loadoutPresets
      : DEFAULT_LOADOUT_PRESETS;
    const found = presets.find((p) => p.id === presetId) || presets[0];
    AudioManager.playUiConfirm();
    onUpdateSettings({
      ...settings,
      activeLoadoutPresetId: found.id,
    });
    setPresetRenameDraft(sanitizePresetName(found.name, 'CUSTOM'));
    onSelectWeapon(found.slots[editingSlotIndex] || found.slots[0]);
  };

  const assignWeaponToActivePresetSlot = (slotIdx: number, weaponId: WeaponId) => {
    const basePresets = settings.loadoutPresets?.length
      ? settings.loadoutPresets
      : DEFAULT_LOADOUT_PRESETS;
    const nextPresets = basePresets.map((p) => {
      if (p.id !== activePreset.id) return p;
      const nextSlots = [...p.slots] as [WeaponId, WeaponId, WeaponId, WeaponId];
      const existingIdx = nextSlots.indexOf(weaponId);
      if (existingIdx !== -1 && existingIdx !== slotIdx) {
        // Swap slots so a loadout preset never contains duplicate weapons
        nextSlots[existingIdx] = nextSlots[slotIdx];
      }
      nextSlots[slotIdx] = weaponId;
      return { ...p, slots: nextSlots };
    });
    AudioManager.playUiConfirm();
    setEditingSlotIndex(slotIdx);
    onUpdateSettings({
      ...settings,
      loadoutPresets: nextPresets,
    });
    onSelectWeapon(weaponId);
  };

  const renameActivePreset = () => {
    const clamped = sanitizePresetName(presetRenameDraft, activePreset.name);
    if (!clamped) return;
    const basePresets = settings.loadoutPresets?.length
      ? settings.loadoutPresets
      : DEFAULT_LOADOUT_PRESETS;
    const nextPresets = basePresets.map((p) =>
      p.id === activePreset.id ? { ...p, name: clamped } : p
    );
    AudioManager.playUiConfirm();
    onUpdateSettings({
      ...settings,
      loadoutPresets: nextPresets,
    });
    setPresetRenameDraft(clamped);
  };

  const duplicateToCustomPreset = () => {
    const basePresets = settings.loadoutPresets?.length
      ? settings.loadoutPresets
      : DEFAULT_LOADOUT_PRESETS;
    const customLabel = sanitizePresetName(
      activePreset.id === 'preset_10' ? 'CUSTOM' : `${activePreset.name} CUSTOM`,
      'CUSTOM'
    );
    const nextPresets = basePresets.map((p) =>
      p.id === 'preset_10'
        ? {
            ...p,
            name: customLabel,
            slots: [...activePreset.slots] as [WeaponId, WeaponId, WeaponId, WeaponId],
          }
        : p
    );
    AudioManager.playUiConfirm();
    onUpdateSettings({
      ...settings,
      activeLoadoutPresetId: 'preset_10',
      loadoutPresets: nextPresets,
    });
    setPresetRenameDraft(customLabel);
  };

  const restoreDefaultPresets = () => {
    AudioManager.playUiConfirm();
    onUpdateSettings({
      ...settings,
      activeLoadoutPresetId: 'preset_10',
      loadoutPresets: DEFAULT_LOADOUT_PRESETS.map((p) => ({
        ...p,
        slots: [...p.slots] as [WeaponId, WeaponId, WeaponId, WeaponId],
      })),
    });
    setPresetRenameDraft('CUSTOM');
    onSelectWeapon('assault_rifle');
  };

  useEffect(() => {
    fetch('/api/server-info')
      .then((r) => r.json())
      .then((data) => {
        if (data && Array.isArray(data.lanAddresses)) {
          setLanInfo({ port: data.port || 3000, lanAddresses: data.lanAddresses });
        }
      })
      .catch(() => {});
  }, []);

  const isStartupIntroShowing = !bootComplete || replayStartupIntroActive;

  useEffect(() => {
    if (isStartupIntroShowing && settings.reducedMotion && !replayStartupIntroActive) {
      onFinishBoot();
    }
  }, [isStartupIntroShowing, replayStartupIntroActive, settings.reducedMotion, onFinishBoot]);

  useEffect(() => {
    if (!listeningKey) return;
    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningKey(null);
        return;
      }
      onUpdateSettings({
        ...settings,
        keybinds: {
          ...settings.keybinds,
          [listeningKey]: e.code,
        },
      });
      setListeningKey(null);
      AudioManager.playUiConfirm();
    };
    window.addEventListener('keydown', handleKey, { capture: true });
    return () => window.removeEventListener('keydown', handleKey, { capture: true });
  }, [listeningKey, settings, onUpdateSettings]);

  const equippedWeapon = WEAPONS[selectedWeapon];
  const completedChallengesCount = profile.challenges.filter((c) => c.completed).length;

  const openPanel = (panel: MenuPanel) => {
    AudioManager.playUiClick();
    const nextPanel = activePanel === panel ? 'none' : panel;
    setActivePanel(nextPanel);
    if (panel === 'server_browser') {
      onRefreshRooms();
    }
  };

  const copyTextWithFallback = (text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => setCopyStatus(`Copied ${label}: ${text}`))
        .catch(() => setCopyStatus(`Manual Copy (${label}): ${text}`));
    } else {
      setCopyStatus(`Manual Copy (${label}): ${text}`);
    }
  };

  const [deviceConsentDecided, setDeviceConsentDecided] = useState<boolean>(() =>
    DeviceConsentManager.hasDecided()
  );
  const [fullscreenNotice, setFullscreenNotice] = useState<string | null>(null);
  const pwaInstall = usePWAInstall();

  const triggerFullscreenLandscape = async () => {
    const res = await requestMobileFullscreenLandscape(true);
    if (res.fallbackRequired && res.reason) {
      setFullscreenNotice(res.reason);
      window.setTimeout(() => {
        setFullscreenNotice((prev) => (prev === res.reason ? null : prev));
      }, 4500);
    } else {
      setFullscreenNotice(null);
    }
  };

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        void triggerFullscreenLandscape();
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // Ignore fullscreen restriction in embedded frames
    }
  };

  const NAV_SECTIONS: Array<{ key: MenuPanel; label: string }> = [
    { key: 'none', label: 'PLAY' },
    { key: 'loadout', label: 'LOADOUT' },
    { key: 'armory', label: '3D ARMORY' },
    { key: 'marketplace', label: 'MARKETPLACE' },
    { key: 'workshop', label: 'WORKSHOP' },
    { key: 'locker', label: 'LOCKER' },
    { key: 'challenges', label: 'CHALLENGES' },
    { key: 'profile', label: 'PROFILE' },
    { key: 'leaderboards', label: 'RANKS' },
    { key: 'custom_games', label: 'CUSTOM' },
    { key: 'server_browser', label: 'SERVERS' },
    { key: 'friends_lobby', label: 'FRIENDS' },
    { key: 'settings', label: 'SETTINGS' },
  ];

  const MOBILE_DRAWER_DESTINATIONS: Array<{ key: MenuPanel; label: string; sub: string }> = [
    { key: 'none', label: 'PLAY HUB', sub: 'Deploy & Quick Play' },
    { key: 'prematch_deploy', label: 'PRE-MATCH SETUP', sub: 'Arena & Primary Gun' },
    { key: 'play_modes', label: 'MODES & MAPS', sub: '7 Modes · 4 Arenas' },
    { key: 'loadout', label: 'LOADOUT', sub: '10 Presets · 4 Slots' },
    { key: 'armory', label: '3D ARMORY', sub: `${ALL_WEAPONS_LIST.length} 3D Weapons` },
    { key: 'marketplace', label: 'MARKETPLACE', sub: 'N-Coins & Diamonds Store' },
    { key: 'workshop', label: '3D WORKSHOP', sub: 'Optics & Finishes' },
    { key: 'locker', label: 'LOCKER & SKINS', sub: '3D Finishes & Emblems' },
    { key: 'challenges', label: 'CHALLENGES', sub: `${completedChallengesCount}/${profile.challenges.length} Done` },
    { key: 'profile', label: 'PROFILE', sub: `LVL ${profile.level} Career` },
    { key: 'leaderboards', label: 'LEADERBOARDS', sub: 'Standings & Records' },
    { key: 'custom_games', label: 'CUSTOM GAMES', sub: 'Rule Configurator' },
    { key: 'server_browser', label: 'SERVER BROWSER', sub: 'Live Rooms' },
    { key: 'friends_lobby', label: 'FRIENDS LOBBY', sub: 'Party & Room Code' },
    { key: 'settings', label: 'SETTINGS & TOUCH', sub: 'Sensitivity & HUD' },
  ];

  const PAGE_HEADER_TITLES: Record<MenuPanel, string> = {
    none: 'LOBBY',
    armory: 'ARMORY',
    marketplace: 'MARKETPLACE',
    loadout: 'LOADOUT',
    workshop: 'GUNSMITH',
    locker: 'LOCKER',
    prematch_deploy: 'DEPLOY',
    play_modes: 'MODES',
    server_browser: 'SERVERS',
    friends_lobby: 'PARTY',
    custom_games: 'CUSTOM',
    lan_guide: 'LAN GUIDE',
    challenges: 'MISSIONS',
    profile: 'PROFILE',
    leaderboards: 'RANKS',
    settings: 'SETTINGS',
    controls: 'CONTROLS',
    credits: 'CREDITS',
  };

  const homeShowroomStats = computeShowroomWeaponStats(selectedWeapon);
  const homeSelectedShortTitle = getCardShortTitle(equippedWeapon);
  const homeOpticInfo = getWeaponOpticConfig(selectedWeapon);
  const activeMapMetaHome =
    MAP_CATALOG.find((m) => m.id === selectedMapId) || MAP_CATALOG[0];

  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1920,
    h: typeof window !== 'undefined' ? window.innerHeight : 1080,
  }));

  useEffect(() => {
    const handleViewportResize = () => {
      setViewportSize({
        w: window.innerWidth,
        h: window.innerHeight,
      });
    };
    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('orientationchange', handleViewportResize);
    return () => {
      window.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('orientationchange', handleViewportResize);
    };
  }, []);

  // Native 1:1 responsive viewport on mobile/tablet (< 1024px or short landscape <= 560px) for crisp touch ergonomics;
  // optional proportional scale only on wide desktop windows between 1024px and 1440px.
  const isMobileViewport = viewportSize.w < 1024 || viewportSize.h <= 560;
  const isMobileLandscape = isMobileViewport && viewportSize.w > viewportSize.h;
  const isMobilePortrait = isMobileViewport && !isMobileLandscape;
  const [mobileViewFocus, setMobileViewFocus] = useState<'split' | 'preview' | 'catalogue'>('split');
  const [mobileLoadoutAssignWeaponId, setMobileLoadoutAssignWeaponId] = useState<WeaponId | null>(null);

  useEffect(() => {
    setMobileViewFocus('split');
  }, [activePanel]);

  const isCompactViewport = isMobileViewport;
  const REF_PC_WIDTH = 1440;
  const REF_PC_HEIGHT = 810;
  const rawScale = Math.min(viewportSize.w / REF_PC_WIDTH, viewportSize.h / REF_PC_HEIGHT);
  const pcScale = isCompactViewport ? 1 : Math.min(1, Math.max(0.78, rawScale));
  const virtualRootStyle: React.CSSProperties =
    !isCompactViewport && pcScale < 0.999
      ? {
          width: `${Math.ceil(viewportSize.w / pcScale)}px`,
          height: `${Math.ceil(viewportSize.h / pcScale)}px`,
          transform: `scale(${pcScale.toFixed(5)})`,
          transformOrigin: 'top left',
          touchAction: 'pan-y',
        }
      : {
          width: '100%',
          height: 'var(--oz-vh, 100dvh)',
          touchAction: 'pan-y',
        };

  if (isStartupIntroShowing) {
    const activeIntroSuitId = profile.equipped?.character_skin || 'char_vanguard_default';
    return (
      <StartupIntroOverlay
        operatorSkinId={activeIntroSuitId}
        weaponId={selectedWeapon}
        weaponSkinId={ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)}
        profileReady={Boolean(profile && profile.level >= 1)}
        onComplete={() => {
          setReplayStartupIntroActive(false);
          onFinishBoot();
        }}
      />
    );
  }

  return (
    <div
      className={`oz-menu-root oz-showroom-page ${isMobileViewport ? 'oz-mobile-root' : ''} fixed top-0 left-0 z-30 pointer-events-auto overflow-hidden flex flex-col justify-between p-0 bg-[#0d0a16]/90`}
      style={virtualRootStyle}
      data-active-page={activePanel}
      data-mobile-viewport={isMobileViewport ? (isMobileLandscape ? 'landscape' : 'portrait') : 'desktop'}
      data-pc-scale={pcScale.toFixed(3)}
      data-ref-resolution={`${REF_PC_WIDTH}x${REF_PC_HEIGHT}`}
    >
      {/* Dynamic Viewport Backdrop Scrim: Translucent Dark Violet-Obsidian Showroom over 3D Arena on Home Hub, Solid Showroom on Subpages */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none transition-colors duration-200"
        style={{
          background:
            activePanel === 'none'
              ? 'radial-gradient(circle at 62% 48%, rgba(28, 19, 48, 0.72) 0%, rgba(13, 10, 22, 0.92) 72%, rgba(8, 6, 14, 0.97) 100%)'
              : '#0d0a16',
        }}
      />

      {/* FIRST-VISIT WELCOME & UNIQUE OPERATOR CALLSIGN REGISTRATION MODAL */}
      {showWelcomeIdentityModal && (
        <div
          data-testid="welcome-identity-modal"
          className="fixed inset-0 z-50 bg-[#08060e]/95 flex items-center justify-center p-4 pointer-events-auto"
        >
          <form
            onSubmit={handleRegisterFirstVisitUsername}
            className="w-full max-w-md bg-[#140f24] border-2 border-[#facc15] rounded-[2px] p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[2px] bg-gradient-to-br from-amber-400 to-orange-600 p-1 flex items-center justify-center shrink-0">
                <OperationZeroEmblem className="w-8 h-8" />
              </div>
              <div>
                <div className="text-[11px] font-mono tracking-widest text-[#facc15] uppercase">
                  AUTHORITATIVE OPERATOR REGISTRY
                </div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
                  WELCOME, OPERATOR
                </h2>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Choose your permanent unique callsign to continue. Your callsign is reserved across
              all multiplayer lobbies, scoreboards, and match records.
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="welcome-username-input"
                className="block text-[11px] font-mono text-slate-300"
              >
                OPERATOR CALLSIGN (3–16 CHARACTERS)
              </label>
              <input
                id="welcome-username-input"
                data-testid="welcome-username-input"
                type="text"
                maxLength={16}
                autoFocus
                value={welcomeUsernameDraft}
                onChange={(e) => setWelcomeUsernameDraft(e.target.value)}
                placeholder="e.g. ZeroVanguard_01"
                className="w-full px-3.5 py-2.5 bg-[#09070f] border border-white/20 focus:border-[#facc15] rounded-[2px] font-mono text-sm text-white outline-none"
              />
              <div className="flex items-center justify-between text-[11px] font-mono pt-0.5">
                <span className="text-slate-400">Letters, numbers, and underscores (_)</span>
                {welcomeUsernameDraft.trim().length > 0 && (
                  <span
                    data-testid="welcome-username-status"
                    className={
                      welcomeAvailability.checking
                        ? 'text-slate-400'
                        : welcomeAvailability.available
                        ? 'text-emerald-400 font-bold'
                        : 'text-rose-400 font-bold'
                    }
                  >
                    {welcomeAvailability.checking
                      ? 'CHECKING...'
                      : welcomeAvailability.available
                      ? 'AVAILABLE ✓'
                      : welcomeAvailability.message || 'UNAVAILABLE'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="submit"
                data-testid="welcome-register-btn"
                disabled={
                  welcomeSubmitting ||
                  welcomeUsernameDraft.trim().length < 3 ||
                  welcomeAvailability.available === false
                }
                className={`w-full py-2.5 px-4 rounded-[2px] font-display font-bold text-sm tracking-wider uppercase transition-colors ${
                  welcomeSubmitting ||
                  welcomeUsernameDraft.trim().length < 3 ||
                  welcomeAvailability.available === false
                    ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                    : 'bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#09070f] cursor-pointer shadow-lg'
                }`}
              >
                {welcomeSubmitting ? 'REGISTERING CALLSIGN...' : 'REGISTER & CONTINUE'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= UNIFIED TOP COMMAND BAR ================= */}
      <header
        className={`oz-global-header w-full ${
          isMobileLandscape
            ? 'h-[36px] min-h-[36px] px-2'
            : 'h-[44px] sm:h-[52px] min-h-[44px] sm:min-h-[52px] px-1.5 sm:px-3.5'
        } bg-gradient-to-r from-[#09070f] via-[#140e24] to-[#09070f] border-b border-white/15 flex items-center justify-between gap-1 sm:gap-2.5 pointer-events-auto shrink-0 z-30 select-none overflow-hidden`}
      >
        {/* Left: Operator Square Avatar + Level Badge + Callsign + Gold N-Coins + Cyan Diamonds */}
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink">
          <button
            type="button"
            data-testid="header-callsign-badge"
            onClick={() => {
              AudioManager.playUiClick();
              setRenameCallsignDraft(settings.playerName);
              setActivePanel('profile');
            }}
            title="View Operator Profile & Callsign"
            className="flex items-center gap-1 sm:gap-2 min-h-[30px] sm:min-h-[38px] px-1.5 sm:px-3 py-0.5 sm:py-1 bg-black/65 hover:bg-black/85 border border-white/20 hover:border-[#facc15]/70 rounded-[2px] shrink min-w-0 cursor-pointer transition-colors"
          >
            <div className="relative w-5 h-5 sm:w-8 sm:h-8 bg-gradient-to-br from-amber-500/35 via-[#18122b] to-purple-900/70 border border-amber-400/80 flex items-center justify-center shrink-0">
              <OperationZeroEmblem className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
              <span className="absolute -bottom-0.5 -right-0.5 px-0.5 sm:px-1 bg-black/95 text-[7px] sm:text-[9px] font-mono font-bold text-[#facc15] leading-tight border border-amber-400/60">
                {profile.level}
              </span>
            </div>
            <span className="font-display font-bold text-[10px] sm:text-[15px] text-white truncate max-w-[46px] min-[375px]:max-w-[66px] sm:max-w-[160px]">
              {settings.playerName}
            </span>
          </button>

          {/* Gold N-Coin Counter */}
          <button
            type="button"
            data-testid="header-ncoin-badge"
            onClick={() => {
              AudioManager.playUiClick();
              setActivePanel('marketplace');
            }}
            title="N-Coins Balance — Click to Open Marketplace"
            className="flex items-center gap-1 sm:gap-1.5 min-h-[30px] sm:min-h-[38px] px-1.5 sm:px-3.5 py-0.5 sm:py-1.5 rounded-[2px] bg-black/65 hover:bg-black/85 border border-white/15 hover:border-[#facc15]/70 shrink-0 cursor-pointer transition-colors"
          >
            <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-gradient-to-br from-yellow-300 to-amber-500 text-[#09070f] font-display font-black text-[9px] sm:text-[10px] flex items-center justify-center shadow-sm">
              N
            </span>
            <span className="font-mono text-[10px] sm:text-[15px] font-bold text-white tabular-nums">
              {profile.entitlements?.unlimitedCoins ||
              accountInfo.tier === 'unlimited_wallet' ||
              accountInfo.isOwner ||
              accountInfo.isCreator
                ? '∞'
                : profile.credits}
            </span>
          </button>

          {/* Cyan Diamond Counter */}
          <button
            type="button"
            data-testid="header-diamond-badge"
            onClick={() => {
              AudioManager.playUiClick();
              setActivePanel('marketplace');
            }}
            title="Diamonds Balance — Click to Open Marketplace"
            className="flex items-center gap-1 sm:gap-1.5 min-h-[30px] sm:min-h-[38px] px-1.5 sm:px-3.5 py-0.5 sm:py-1.5 rounded-[2px] bg-black/65 hover:bg-black/85 border border-white/15 hover:border-cyan-400/70 shrink-0 cursor-pointer transition-colors"
          >
            <span
              className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 bg-gradient-to-br from-cyan-300 to-sky-500 rotate-45 inline-block shrink-0"
              aria-hidden="true"
            />
            <span className="font-mono text-[10px] sm:text-[15px] font-bold text-white tabular-nums">
              {profile.entitlements?.unlimitedDiamonds ||
              accountInfo.tier === 'unlimited_wallet' ||
              accountInfo.isOwner ||
              accountInfo.isCreator
                ? '∞'
                : profile.diamonds ?? 38500}
            </span>
            <span className="hidden min-[380px]:inline text-[#facc15] font-bold text-[11px] sm:text-[15px] leading-none">+</span>
          </button>

          {/* OPERATION ZERO — FOUNDERS 100 Launch Campaign Quick Trigger */}
          <button
            type="button"
            data-testid="header-founders-100-btn"
            onClick={() => {
              AudioManager.playUiConfirm();
              fetchFounders100Status();
              setFoundersModalOpen(true);
            }}
            title="OPERATION ZERO — FOUNDERS 100 Launch Campaign (First 100 Accounts)"
            className="hidden sm:inline-flex items-center gap-1 min-h-[30px] sm:min-h-[38px] px-2 xl:px-2.5 py-1 rounded-[2px] bg-gradient-to-r from-[#2c2107] via-[#172038] to-[#0f2536] hover:brightness-115 border border-[#FFD21F]/70 text-[#FFD21F] font-display font-bold text-[11px] sm:text-[12px] uppercase tracking-wider shrink-0 whitespace-nowrap cursor-pointer transition-all"
          >
            <span>★</span>
            <span className="2xl:hidden">
              {foundersStatus?.alreadyClaimed || profile.founders100Claimed
                ? `#${foundersStatus?.claimRecord?.founderNumber ?? profile.founderNumber ?? ''}`
                : 'F100'}
            </span>
            <span className="hidden 2xl:inline">
              {foundersStatus?.alreadyClaimed || profile.founders100Claimed
                ? `FOUNDER #${foundersStatus?.claimRecord?.founderNumber ?? profile.founderNumber ?? ''}`
                : `FOUNDERS 100 (${foundersStatus?.remainingSlots ?? 100}/100)`}
            </span>
          </button>
        </div>

        {/* Right: Docked COMMS & SOCIAL + Desktop Shortcuts + Page Title + Close/Menu Button */}
        <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0 min-w-0">
          {/* Docked COMMS & SOCIAL Button in Top Navigation Bar */}
          <SocialChatDrawer
            networkClient={networkClient ?? null}
            sessionToken={settings.sessionToken || ''}
            playerId={settings.playerId || 'LOCAL_OPERATOR'}
            playerName={settings.playerName}
            currentRoomId={currentLobby?.roomId || null}
            partySquadInvites={partySquadInvites}
            activePartyId={activeParty?.partyId || null}
            onJoinRoom={(code) => {
              onJoinRoom(code);
              setActivePanel('friends_lobby');
            }}
            onOpenPartyLobby={() => setActivePanel('friends_lobby')}
          />

          {/* Player News / Update Center & Incident Support Button */}
          <button
            type="button"
            data-testid="header-news-support-btn"
            onClick={() => {
              AudioManager.playUiClick();
              setNewsReportTab('news');
              setNewsReportModalOpen(true);
            }}
            title="News, Patch Notes & Incident Report Center"
            className="hidden lg:inline-flex relative items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3 py-1.5 bg-black/65 hover:bg-black/85 border border-white/20 hover:border-cyan-400/70 rounded-[2px] font-display text-[12px] sm:text-[14px] text-cyan-200 font-bold tracking-wider uppercase cursor-pointer whitespace-nowrap"
          >
            <span>NEWS</span>
            {hasUnreadAnnouncements && (
              <span
                data-testid="news-unread-red-dot"
                className="w-2.5 h-2.5 rounded-full bg-rose-500 border border-black"
                aria-label="Unread game update"
              />
            )}
          </button>

          {/* Account Authentication / Guest Upgrade / Cloud Account Status Button */}
          <button
            type="button"
            data-testid="header-account-gate-btn"
            onClick={() => {
              AudioManager.playUiClick();
              if (settings.sessionToken && accountInfo.accountType !== 'guest') {
                setNewsReportTab('account_security');
                setNewsReportModalOpen(true);
              } else {
                setAccountGateView('entry_choice');
                setAccountGateOpen(true);
              }
            }}
            title="Account Authentication, Cloud Sync & Guest Upgrade"
            className={`hidden lg:inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-[2px] font-display text-[12px] sm:text-[14px] font-bold tracking-wider uppercase cursor-pointer whitespace-nowrap ${
              accountInfo.accountType !== 'guest' && settings.sessionToken
                ? 'bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-400/60 text-emerald-200'
                : 'bg-[#1f1635] hover:bg-[#2a1d47] border border-[#facc15]/70 text-[#facc15]'
            }`}
          >
            <span>
              {accountInfo.accountType !== 'guest' && settings.sessionToken
                ? 'CLOUD ✓'
                : 'ACCOUNT'}
            </span>
          </button>

          {/* Safe Development Animation Preview Lab Toggle Button */}
          <button
            type="button"
            data-testid="header-animation-lab-btn"
            onClick={() => {
              AudioManager.playUiClick();
              setDevAnimationLabOpen((prev) => !prev);
            }}
            title="Toggle Safe Animation Preview Mode (Startup Intro, Welcome, Level-Up, Mission Complete, Unlock Reveal)"
            className={`hidden lg:inline-flex items-center gap-1 min-h-[30px] sm:min-h-[36px] px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-[2px] font-display font-bold text-[10px] sm:text-[12px] tracking-wider uppercase cursor-pointer whitespace-nowrap transition-colors ${
              devAnimationLabOpen
                ? 'bg-[#FFD21F] text-[#050811] border border-white'
                : 'bg-[#140f24] hover:bg-[#1f1738] border border-cyan-400/50 text-cyan-200'
            }`}
          >
            <span>🎬</span>
            <span className="hidden sm:inline">ANIM LAB</span>
          </button>

          {/* Owner Command Center & Creator Studio Button */}
          {(accountInfo.isOwner || accountInfo.isCreator) && (
            <button
              type="button"
              data-testid="header-developer-console-btn"
              onClick={() => {
                AudioManager.playUiClick();
                setDeveloperConsoleOpen(true);
              }}
              title="Open Owner Command Center or Creator Studio (/developer)"
              className="inline-flex items-center min-h-[30px] sm:min-h-[36px] px-1.5 sm:px-3 py-1 sm:py-1.5 bg-gradient-to-r from-cyan-400 to-emerald-400 text-[#050811] font-display font-black text-[10px] sm:text-[13px] tracking-wider uppercase rounded-[2px] cursor-pointer whitespace-nowrap shadow shrink-0"
            >
              <span className="lg:hidden">{accountInfo.isOwner ? 'DEV' : 'STUDIO'}</span>
              <span className="hidden lg:inline">
                {accountInfo.isOwner ? 'DEV COMMAND' : 'CREATOR STUDIO'}
              </span>
            </button>
          )}

          {onOpenHudEditor && (
            <button
              type="button"
              data-testid="mobile-menu-hud-editor-btn"
              onClick={() => {
                AudioManager.playUiClick();
                onOpenHudEditor();
              }}
              className="hidden xl:inline-flex items-center min-h-[38px] px-3 py-1.5 bg-[#1b142e] hover:bg-[#261c40] border border-purple-400/60 rounded-[2px] font-display text-[13px] text-purple-100 font-bold tracking-wider uppercase cursor-pointer whitespace-nowrap"
            >
              HUD EDITOR
            </button>
          )}

          <button
            type="button"
            data-testid="mobile-sensitivity-shortcut"
            onClick={() => {
              AudioManager.playUiClick();
              setSettingsTab('touch');
              setActivePanel('settings');
              setMobileNavOpen(false);
            }}
            className="hidden xl:inline-flex items-center min-h-[38px] px-2.5 py-1.5 bg-black/65 hover:bg-black/85 border border-white/20 hover:border-[#facc15]/70 rounded-[2px] font-mono text-[13px] text-[#facc15] font-bold cursor-pointer whitespace-nowrap"
          >
            SENS {settings.touch.touchLookSensitivity.toFixed(1)}x
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle Fullscreen"
            data-testid="mobile-fullscreen-btn"
            className="hidden lg:inline-flex items-center min-h-[38px] px-2.5 py-1.5 bg-black/65 hover:bg-black/85 border border-white/20 rounded-[2px] font-mono text-[13px] font-bold text-slate-100 cursor-pointer"
          >
            FS
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            data-testid="menu-fullscreen-btn"
            className="sr-only"
          >
            FULLSCREEN
          </button>

          {/* Golden-Orange Emblem Badge + Bold Uppercase Page Title / LOBBY Button */}
          <button
            type="button"
            onClick={() => {
              AudioManager.playUiClick();
              if (activePanel !== 'none') {
                setActivePanel('none');
              }
            }}
            className="hidden sm:flex items-center gap-1.5 min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-[2px] bg-[#140f24] hover:bg-[#1e1636] border border-[#facc15]/50 cursor-pointer transition-colors"
            title={activePanel !== 'none' ? 'Return to Lobby' : 'Active Command Hub'}
          >
            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-[2px] bg-gradient-to-br from-amber-400 to-orange-600 p-0.5 flex items-center justify-center shadow-sm shrink-0">
              <OperationZeroEmblem className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-[13px] sm:text-[15px] tracking-wider text-white uppercase whitespace-nowrap">
              {PAGE_HEADER_TITLES[activePanel] || 'LOBBY'}
            </span>
          </button>

          {/* Subpage Return to Lobby Button */}
          {activePanel !== 'none' && (
            <button
              type="button"
              data-testid="mobile-panel-back-btn"
              aria-label="Close page and return to lobby"
              onClick={() => {
                AudioManager.playUiClick();
                setActivePanel('none');
              }}
              className="min-h-[30px] sm:min-h-[38px] px-2 sm:px-3 py-1 sm:py-1.5 flex items-center justify-center gap-1 bg-[#1b142e] hover:bg-[#271d42] border border-[#facc15]/60 text-white font-display font-bold text-[11px] sm:text-[14px] rounded-[2px] transition-colors cursor-pointer shrink-0"
            >
              <span>LOBBY</span>
              <svg
                viewBox="0 0 24 24"
                className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
              >
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          )}

          {/* Always-Accessible Navigation Menu Toggle Button */}
          <button
            type="button"
            data-testid="mobile-menu-toggle"
            aria-label="Open Navigation Menu"
            onClick={() => {
              AudioManager.playUiClick();
              setMobileNavOpen((prev) => !prev);
            }}
            className="min-h-[30px] sm:min-h-[38px] px-2 sm:px-3.5 py-1 sm:py-1.5 bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#09070f] font-display font-black text-[11px] sm:text-[14px] rounded-[2px] shadow cursor-pointer flex items-center gap-1 sm:gap-1.5 shrink-0"
          >
            <svg
              className="w-3.5 h-3.5 sm:w-4 sm:h-4"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <line x1="2" y1="4" x2="14" y2="4" />
              <line x1="2" y1="8" x2="14" y2="8" />
              <line x1="2" y1="12" x2="14" y2="12" />
            </svg>
            <span className="hidden min-[360px]:inline">MENU</span>
          </button>
        </div>
      </header>

      {/* SLIDE-OUT MOBILE NAVIGATION DRAWER */}
      {mobileNavOpen && (
        <div
          data-testid="mobile-nav-drawer"
          className="fixed inset-0 z-50 bg-black/85 flex justify-end pointer-events-auto"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-full max-w-sm h-full bg-[#0d0a16] border-l border-[#facc15]/50 p-4 overflow-y-auto flex flex-col justify-between gap-4 shadow-2xl safe-area-pad"
            style={{ touchAction: 'pan-y' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-3.5">
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-[2px] bg-gradient-to-br from-amber-400 to-orange-600 p-0.5 flex items-center justify-center">
                    <OperationZeroEmblem className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono text-[#facc15]">
                      TACTICAL COMMAND DRAWER
                    </div>
                    <div className="text-base font-display font-bold text-white">
                      ALL GAME DESTINATIONS
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="close-mobile-drawer-btn"
                  onClick={() => setMobileNavOpen(false)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-[#18122b] border border-white/20 text-sm font-mono font-bold text-white cursor-pointer"
                >
                  Close [X]
                </button>
              </div>

              {/* Instant Play + News + Cloud Account Quick Actions */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid="drawer-play-training-btn"
                  onClick={() => {
                    AudioManager.playUiConfirm();
                    setMobileNavOpen(false);
                    onStartTraining();
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-[2px] bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#facc15] text-[#09070f] font-display font-black text-[13px] tracking-wider uppercase flex items-center justify-center gap-1.5 shadow cursor-pointer"
                >
                  <span>▶ PLAY RANGE</span>
                </button>
                <button
                  type="button"
                  data-testid="drawer-quick-play-btn"
                  onClick={() => {
                    AudioManager.playUiConfirm();
                    setMobileNavOpen(false);
                    onQuickPlayMultiplayer(
                      selectedMode === GameMode.TRAINING ? GameMode.FFA : selectedMode
                    );
                  }}
                  className="min-h-[42px] px-3 py-2 rounded-[2px] bg-gradient-to-r from-purple-700 to-indigo-700 border border-[#facc15]/60 text-white font-display font-black text-[13px] tracking-wider uppercase flex items-center justify-center gap-1.5 shadow cursor-pointer"
                >
                  <span>⚡ QUICK MATCH</span>
                </button>
                <button
                  type="button"
                  data-testid="drawer-news-btn"
                  onClick={() => {
                    AudioManager.playUiClick();
                    setMobileNavOpen(false);
                    setNewsReportTab('news');
                    setNewsReportModalOpen(true);
                  }}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] bg-[#140f24] border border-cyan-400/50 text-cyan-200 font-display font-bold text-[12px] tracking-wider uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>📰 NEWS &amp; UPDATES</span>
                </button>
                <button
                  type="button"
                  data-testid="drawer-account-btn"
                  onClick={() => {
                    AudioManager.playUiClick();
                    setMobileNavOpen(false);
                    if (settings.sessionToken && accountInfo.accountType !== 'guest') {
                      setNewsReportTab('account_security');
                      setNewsReportModalOpen(true);
                    } else {
                      setAccountGateView('entry_choice');
                      setAccountGateOpen(true);
                    }
                  }}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-[2px] bg-[#140f24] border border-[#facc15]/50 text-[#facc15] font-display font-bold text-[12px] tracking-wider uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {accountInfo.accountType !== 'guest' && settings.sessionToken
                      ? '☁️ CLOUD ACCOUNT'
                      : '👤 ACCOUNT SYNC'}
                  </span>
                </button>
                {(accountInfo.isOwner || accountInfo.isCreator) && (
                  <button
                    type="button"
                    data-testid="drawer-developer-console-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setMobileNavOpen(false);
                      setDeveloperConsoleOpen(true);
                    }}
                    className="col-span-2 min-h-[38px] px-3 py-1.5 rounded-[2px] bg-gradient-to-r from-cyan-400 to-emerald-400 text-[#050811] font-display font-black text-[12px] tracking-wider uppercase flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  >
                    <span>👑 {accountInfo.isOwner ? 'OWNER DEV COMMAND CENTER' : 'CREATOR STUDIO'}</span>
                  </button>
                )}
                {isMobileViewport && (
                  <button
                    type="button"
                    data-testid="drawer-fullscreen-landscape-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setMobileNavOpen(false);
                      void triggerFullscreenLandscape();
                    }}
                    className="col-span-2 min-h-[36px] px-3 py-1.5 rounded-[2px] bg-[#140f24] border border-cyan-400/50 text-cyan-200 font-display font-bold text-[12px] tracking-wider uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>⛶ FULLSCREEN LANDSCAPE MODE</span>
                  </button>
                )}
                {pwaInstall.isInstallable && !pwaInstall.isInstalled && (
                  <button
                    type="button"
                    data-testid="drawer-pwa-install-btn"
                    onClick={() => {
                      AudioManager.playUiConfirm();
                      void pwaInstall.install();
                    }}
                    className="col-span-2 min-h-[36px] px-3 py-1.5 rounded-[2px] bg-emerald-950/70 border border-emerald-400/60 text-emerald-200 font-display font-bold text-[12px] tracking-wider uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>📲 INSTALL OPERATION ZERO APP</span>
                  </button>
                )}
              </div>

              {/* Operative Callsign & Status Strip */}
              <div className="p-2.5 rounded-[2px] bg-[#140f24] border border-white/15 space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="mobile-callsign-input" className="text-slate-400 text-[12px]">
                    CALLSIGN:
                  </label>
                  <input
                    id="mobile-callsign-input"
                    type="text"
                    maxLength={18}
                    value={settings.playerName}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        playerName: e.target.value.toUpperCase(),
                      })
                    }
                    className="bg-[#09070f] border border-white/20 focus:border-[#facc15] rounded-[2px] px-2.5 py-1.5 text-sm font-mono text-white w-44 outline-none"
                  />
                </div>
                <div className="flex items-center justify-between text-[12px] pt-1 border-t border-white/10">
                  <span className="text-[#facc15]">LVL {profile.level}</span>
                  <span className="text-amber-300">{profile.credits} CR</span>
                  <span className="text-slate-300">
                    {activeInputScheme === 'touch' ? 'TOUCH' : 'KB+M'}
                  </span>
                  <span className={connected ? 'text-emerald-400' : 'text-amber-400'}>
                    {connected ? `${rttMs}ms` : 'LOCAL'}
                  </span>
                </div>
              </div>

              {/* Quick Touch Camera Sensitivity & Custom HUD Editor Control inside Drawer */}
              <div className="p-3 rounded-[2px] bg-[#18122b] border border-[#facc15]/40 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#facc15] text-[12px]">
                    QUICK CAMERA LOOK SENSITIVITY
                  </span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {settings.touch.touchLookSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  aria-label="Quick Touch Look Sensitivity"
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
                  className="w-full accent-[#facc15]"
                />
                <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[11px] font-mono">
                  <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] bg-[#120d1d] border border-white/15 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="drawer-toggle-auto-aim"
                      checked={settings.autoAim ?? true}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          autoAim: e.target.checked,
                        })
                      }
                      className="accent-[#facc15]"
                    />
                    <span>AUTO AIM</span>
                  </label>
                  <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] bg-[#120d1d] border border-white/15 text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="drawer-toggle-auto-fire"
                      checked={settings.autoFire ?? true}
                      onChange={(e) =>
                        onUpdateSettings({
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
                      className="accent-[#facc15]"
                    />
                    <span>AUTO FIRE</span>
                  </label>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  {onOpenHudEditor && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileNavOpen(false);
                        onOpenHudEditor();
                      }}
                      className="flex-1 py-2 px-2.5 rounded-[2px] bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#09070f] font-mono font-bold text-xs cursor-pointer"
                    >
                      Customize HUD
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsTab('touch');
                      setActivePanel('settings');
                      setMobileNavOpen(false);
                    }}
                    className="flex-1 py-2 px-2.5 rounded-[2px] bg-[#120d1d] border border-white/20 font-mono text-xs text-[#facc15] cursor-pointer"
                  >
                    Touch Settings
                  </button>
                </div>
              </div>

              {/* 14 Destination Cards */}
              <div className="grid grid-cols-2 gap-2">
                {MOBILE_DRAWER_DESTINATIONS.map((dest) => {
                  const isSel = activePanel === dest.key;
                  return (
                    <button
                      key={dest.key}
                      type="button"
                      data-testid={`mobile-nav-${dest.key}`}
                      onClick={() => {
                        AudioManager.playUiClick();
                        if (dest.key === 'settings') {
                          setSettingsTab('touch');
                        }
                        setActivePanel(dest.key);
                        if (dest.key === 'server_browser') onRefreshRooms();
                        setMobileNavOpen(false);
                      }}
                      className={`min-h-[50px] p-2.5 rounded-[2px] border text-left transition-colors cursor-pointer flex flex-col justify-center ${
                        isSel
                          ? 'bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#09070f] border-white font-bold'
                          : 'bg-[#140f24] border-white/15 text-slate-200 hover:border-[#facc15]/60'
                      }`}
                    >
                      <span className="font-display font-bold text-[14px] leading-tight">
                        {dest.label}
                      </span>
                      <span
                        className={`text-[11px] font-mono truncate mt-0.5 ${
                          isSel ? 'text-[#140e00]' : 'text-[#facc15]/85'
                        }`}
                      >
                        {dest.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="w-full py-2.5 rounded-[2px] bg-[#140f24] border border-[#facc15]/40 font-mono text-xs text-[#facc15] cursor-pointer"
            >
              Toggle Fullscreen Landscape Mode
            </button>
          </div>
        </div>
      )}

      {/* Error Notification Banner if any */}
      {errorBanner && (
        <div
          role="alert"
          className="pointer-events-auto self-center bg-[#1c0f1e] border border-rose-500/80 px-4 py-2 rounded-[2px] flex items-center gap-4 text-xs text-rose-200 mt-1 z-40"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={onClearError}
            className="px-2.5 py-0.5 text-xs font-mono bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 rounded-[2px] text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* SAFE DEVELOPMENT ANIMATION & EXPERIENCE LAB DRAWER (Zero State Mutation) */}
      {devAnimationLabOpen && (
        <AnimationLabDrawer
          activeCharacterSkinId={profile.equipped?.character_skin || 'char_vanguard_default'}
          activeWeaponId={selectedWeapon}
          activeWeaponSkinId={ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)}
          onClose={() => setDevAnimationLabOpen(false)}
          onPreviewStartupIntro={() => {
            AudioManager.playUiConfirm();
            setReplayStartupIntroActive(true);
          }}
          onPreviewWelcome={() => {
            AudioManager.playWelcomeReveal();
            setAccountWelcomeBanner({
              badge: accountInfo.isOwner
                ? 'OWNER AUTHORITY VERIFIED · PREVIEW'
                : 'OPERATIVE SESSION · PREVIEW',
              headline: `WELCOME BACK, ${(settings.playerName || 'OPERATIVE').toUpperCase()}`,
              subtext:
                'Safe Animation Preview: 3D Operator Showcase & Command Hub Welcome Sequence.',
              isOwner: Boolean(accountInfo.isOwner),
            });
          }}
          onPreviewLevelUp={() => {
            pushCelebrations([
              buildLevelUpCelebrationEvent(profile.level, profile.level + 2, true),
            ]);
          }}
          onPreviewMissionComplete={() => {
            const sampleChallenge = profile.challenges[0] || {
              title: 'ARENA VANGUARD SUPREMACY',
              description: 'Eliminate 10 opposing operatives with Assault Rifles or SMGs.',
              rewardXp: 750,
              rewardCredits: 1200,
            };
            pushCelebrations([
              {
                eventKey: `preview:mission:${Date.now()}`,
                kind: 'mission_complete',
                badge: 'MISSION COMPLETED · SAFE PREVIEW',
                title: sampleChallenge.title,
                subtitle: sampleChallenge.description,
                rewardText: `+${sampleChallenge.rewardXp} XP  ·  +${sampleChallenge.rewardCredits} N-COINS (PREVIEW ONLY)`,
                isPreviewOnly: true,
              },
            ]);
          }}
          onPreviewOperatorUnlock={() => {
            const kuroEntry = COSMETIC_CATALOG.find((c) => c.id === 'char_kuro_oni_omega');
            pushCelebrations([
              {
                eventKey: `preview:operator:${Date.now()}`,
                kind: 'operator_unlock',
                badge: 'MYTHIC OPERATOR UNLOCKED · SAFE PREVIEW',
                title: kuroEntry?.name || 'KURO-ONI MK-X SHOGUN',
                subtitle:
                  kuroEntry?.description ||
                  'Obsidian & Imperial Crimson Cyber-Shogun Exosuit with 3D Kabuto & Odachi.',
                rewardText: '3D OPERATOR EXOSUIT SHOWCASE (ZERO UNLOCK MUTATION)',
                cosmeticId: 'char_kuro_oni_omega',
                weaponId: selectedWeapon,
                isCharacterSuit: true,
                isPreviewOnly: true,
              },
            ]);
          }}
          onPreviewSkinUnlock={() => {
            const ultraSkin = getUltraLegendarySkinForWeapon(selectedWeapon);
            const skinEntry = COSMETIC_CATALOG.find((c) => c.id === ultraSkin);
            pushCelebrations([
              {
                eventKey: `preview:skin:${Date.now()}`,
                kind: 'skin_unlock',
                badge: 'ULTRA LEGENDARY FINISH · SAFE PREVIEW',
                title: skinEntry?.name || `${WEAPONS[selectedWeapon].name} · SOVEREIGN PLASMA`,
                subtitle:
                  skinEntry?.description ||
                  'Individually crafted Ultra Legendary finish with animated energy accents.',
                rewardText: '3D FIREARM FINISH SHOWCASE (ZERO INVENTORY MUTATION)',
                cosmeticId: ultraSkin,
                weaponId: selectedWeapon,
                isCharacterSuit: false,
                isPreviewOnly: true,
              },
            ]);
          }}
          onPreviewTransitionDemo={() => {
            transitionDemoTimersRef.current.forEach((id) => window.clearTimeout(id));
            transitionDemoTimersRef.current = [];
            const seq: MenuPanel[] = ['armory', 'marketplace', 'challenges', 'none'];
            seq.forEach((panel, idx) => {
              const t = window.setTimeout(() => {
                setActivePanel(panel);
              }, idx * 850);
              transitionDemoTimersRef.current.push(t);
            });
          }}
        />
      )}

      {/* ================= MAIN FULL-BLEED VIEWPORT BODY (Immediately Below Top Navbar) ================= */}
      <div className="oz-main-body w-full flex-1 min-h-0 flex flex-col justify-stretch overflow-hidden">
        {/* ================= PERSISTENT LIVING COMMAND LOBBY HUB ================= */}
        {/* Kept mounted & paused while visiting subpages so the 3D Living Lobby rig never resets or recreates */}
        <div
          data-testid="home-full-viewport-grid"
          aria-hidden={activePanel !== 'none'}
          className={`${
            activePanel === 'none'
              ? 'oz-trans-lobby flex-1 min-h-0 w-full h-full flex flex-row overflow-hidden relative select-none'
              : 'hidden'
          }`}
        >
            {/* COLUMN 1: LEFT ANGLED GOLDEN-YELLOW NAVIGATION SIDEBAR (Hidden on Mobile Portrait so 3D Stage & Deck use 100% width; Compact on Mobile Landscape; Full on Desktop) */}
            {!isMobilePortrait && (
            <aside
              aria-label="Lobby Navigation Rail"
              className={`flex oz-left-rail ${
                isMobileViewport
                  ? 'w-[10.5vw] min-w-[76px] max-w-[102px]'
                  : 'w-[112px] lg:w-[150px] min-w-[100px] lg:min-w-[150px]'
              } h-full flex-col justify-between bg-[#0a0812]/95 border-r border-white/10 shrink-0 z-20`}
            >
              <div
                className="flex-1 min-h-0 overflow-y-auto no-scrollbar py-1 lg:py-1.5 space-y-0.5 lg:space-y-1"
                style={{ touchAction: 'pan-y' }}
              >
                {(
                  [
                    { key: 'none' as MenuPanel, line1: 'LOBBY', line2: 'DEPLOY HUB' },
                    { key: 'armory' as MenuPanel, line1: 'ARMORY', line2: '92 WEAPONS' },
                    { key: 'marketplace' as MenuPanel, line1: 'MARKETPLACE', line2: 'N-COINS & GEMS', testId: 'home-open-marketplace-btn' },
                    { key: 'loadout' as MenuPanel, line1: 'LOADOUT', line2: '10 PRESETS', testId: 'home-open-loadout-btn' },
                    { key: 'workshop' as MenuPanel, line1: 'GUNSMITH', line2: 'OPTICS & SKINS' },
                    { key: 'locker' as MenuPanel, line1: 'LOCKER', line2: 'COSMETICS' },
                    { key: 'friends_lobby' as MenuPanel, line1: 'PARTY', line2: 'ROOM CODE' },
                    { key: 'custom_games' as MenuPanel, line1: 'CUSTOM', line2: 'MATCH RULES', testId: 'home-open-custom-rules-btn' },
                    { key: 'server_browser' as MenuPanel, line1: 'SERVERS', line2: 'LIVE ROOMS' },
                    { key: 'challenges' as MenuPanel, line1: 'MISSIONS', line2: `${completedChallengesCount}/${profile.challenges.length} DONE` },
                    { key: 'profile' as MenuPanel, line1: 'PROFILE', line2: `LVL ${profile.level}` },
                    { key: 'leaderboards' as MenuPanel, line1: 'RANKS', line2: 'STANDINGS' },
                    { key: 'settings' as MenuPanel, line1: 'SETTINGS', line2: 'TOUCH & HUD' },
                  ]
                ).map((item) => {
                  const isActive = activePanel === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      data-testid={item.testId || `nav-${item.key}-btn`}
                      onClick={() => {
                        AudioManager.playUiConfirm();
                        if (item.key === 'server_browser') onRefreshRooms();
                        setActivePanel(item.key);
                      }}
                      className={`relative w-full ${
                        isMobileViewport ? 'min-h-[28px] px-1.5 py-0.5' : 'min-h-[46px] px-3 py-1.5'
                      } text-left font-display uppercase transition-all cursor-pointer flex flex-col justify-center ${
                        isActive
                          ? 'text-[#140e00] font-extrabold shadow-md'
                          : 'text-slate-200 hover:text-white font-bold hover:bg-white/5'
                      }`}
                      style={
                        isActive
                          ? {
                              background:
                                'linear-gradient(90deg, #f59e0b 0%, #facc15 88%, rgba(250,204,21,0) 100%)',
                              clipPath: 'polygon(0 0, 100% 0, 91% 100%, 0% 100%)',
                            }
                          : undefined
                      }
                    >
                      <span
                        className={`${
                          isMobileViewport ? 'text-[10px]' : 'text-[14px]'
                        } font-bold leading-tight tracking-wider block truncate`}
                      >
                        {item.line1}
                      </span>
                      <span
                        className={`${
                          isMobileViewport ? 'text-[8px]' : 'text-[11px]'
                        } font-mono leading-tight tracking-wide block truncate mt-0.5 ${
                          isActive ? 'text-[#241900] font-bold' : 'text-slate-400'
                        }`}
                      >
                        {item.line2}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bottom-Pinned Golden-Yellow Angled "ARMORY" Button */}
              <div className={`${isMobileViewport ? 'p-1' : 'p-2'} shrink-0 border-t border-white/10 bg-[#08060e]`}>
                <button
                  type="button"
                  data-testid="home-open-armory-btn"
                  onClick={() => {
                    AudioManager.playUiConfirm();
                    setActivePanel('armory');
                  }}
                  className={`w-full ${
                    isMobileViewport
                      ? 'min-h-[28px] px-1.5 py-1 text-[10px] gap-1'
                      : 'min-h-[44px] px-3 py-2 text-[14px] gap-2'
                  } bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#facc15] hover:brightness-110 text-[#120d00] font-display font-black tracking-wider uppercase flex items-center justify-center shadow-lg cursor-pointer`}
                  style={{
                    clipPath: 'polygon(7% 0, 100% 0, 100% 100%, 0% 100%)',
                  }}
                >
                  <svg
                    viewBox="0 0 24 16"
                    className={isMobileViewport ? 'w-3.5 h-2.5 shrink-0' : 'w-5 h-3.5 shrink-0'}
                    fill="currentColor"
                  >
                    <path d="M2 4h18v4h-6l-2 2H8L6 15H2l2-6H2V4z" />
                  </svg>
                  <span>ARMORY</span>
                </button>
              </div>
            </aside>
            )}

            {/* COLUMN 2: ACTIVE LOADOUT 4-SLOT WEAPON STACK + QUICK GUNS LIST (Hidden on Mobile Portrait; Compact on Mobile Landscape; Full on Desktop) */}
            {!isMobilePortrait && (
            <div
              aria-label="Active Loadout Weapon Slots"
              className={`block ${
                isMobileViewport
                  ? 'w-[16.5vw] min-w-[112px] max-w-[144px] p-1 space-y-1'
                  : 'w-[138px] lg:w-[180px] min-w-[130px] lg:min-w-[180px] p-1.5 lg:p-2 space-y-1.5 lg:space-y-2'
              } h-full overflow-y-auto no-scrollbar bg-[#110d1b]/95 border-r border-white/10 shrink-0 z-20`}
              style={{ touchAction: 'pan-y' }}
            >
              {/* Active Preset Header Badge */}
              <button
                type="button"
                onClick={() => openPanel('loadout')}
                className={`w-full ${
                  isMobileViewport ? 'px-1.5 py-1' : 'px-2.5 py-2'
                } rounded-[2px] bg-[#1d1630] hover:bg-[#271d40] border border-[#facc15]/50 text-left cursor-pointer transition-colors`}
              >
                <span className={`${isMobileViewport ? 'text-[9px]' : 'text-[11px]'} font-mono text-[#facc15] font-bold uppercase block leading-none`}>
                  LOADOUT
                </span>
                <span className={`font-display font-bold ${isMobileViewport ? 'text-[11px]' : 'text-[14px]'} text-white uppercase truncate block mt-0.5`}>
                  {activePreset.name}
                </span>
              </button>

              {/* 4 Weapon Cards for Active Preset Slots 1..4 */}
              {activePreset.slots.map((slotWId, idx) => {
                const sw = WEAPONS[slotWId] || WEAPONS.assault_rifle;
                const isSelected = sw.id === selectedWeapon;
                const cardTitle = getCardShortTitle(sw);
                return (
                  <button
                    key={`home-slot-${idx}`}
                    type="button"
                    data-testid={isMobileViewport ? `mobile-lobby-slot-${idx + 1}` : undefined}
                    title={`Slot ${idx + 1}: ${sw.name}`}
                    onClick={() => {
                      AudioManager.playUiConfirm();
                      setEditingSlotIndex(idx);
                      onSelectWeapon(sw.id);
                    }}
                    className={`relative w-full ${
                      isMobileViewport ? 'h-[54px] p-1.5' : 'h-[98px] lg:h-[106px] p-2.5'
                    } rounded-[2px] border transition-all cursor-pointer overflow-hidden flex flex-col justify-between text-left ${
                      isSelected
                        ? 'border-2 border-[#facc15] bg-gradient-to-b from-[#2b223d] via-[#1c162b] to-[#2e2319] shadow-[0_0_14px_rgba(250,204,21,0.38)]'
                        : 'border-white/20 bg-gradient-to-b from-[#1d172b]/95 to-[#120e1c]/95 hover:border-white/40'
                    }`}
                  >
                    <span
                      className={`font-display font-bold ${
                        isMobileViewport ? 'text-[11px]' : 'text-[14px]'
                      } leading-none tracking-wide uppercase z-10 truncate max-w-full ${
                        isSelected ? 'text-white' : 'text-slate-100'
                      }`}
                    >
                      {cardTitle}
                    </span>

                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className={isMobileViewport ? '-rotate-[18deg] scale-95' : '-rotate-[24deg] scale-125'}>
                        <WeaponSilhouetteIcon
                          weaponId={sw.id}
                          className={isMobileViewport ? 'w-20 h-8' : 'w-28 h-12'}
                        />
                      </div>
                    </div>

                    <div className="w-full flex items-center justify-between z-10 mt-auto">
                      <span className={`font-mono ${isMobileViewport ? 'text-[9px]' : 'text-[11px]'} font-bold text-slate-300 uppercase truncate`}>
                        {isMobileViewport ? sw.name : `SLOT ${idx + 1}`}
                      </span>
                      <span className={`font-display font-bold ${isMobileViewport ? 'text-[11px]' : 'text-[14px]'} text-[#facc15] leading-none drop-shadow shrink-0`}>
                        S{idx + 1}
                      </span>
                    </div>
                  </button>
                );
              })}

              {/* Signature Weapon Quick-Select Cards */}
              <div className="pt-1.5 border-t border-white/15 space-y-1">
                <span className={`${isMobileViewport ? 'text-[9px]' : 'text-[11px]'} font-mono font-bold text-[#facc15] uppercase block px-0.5`}>
                  QUICK GUNS
                </span>
                {WEAPON_LIST.map((w) => {
                  const active = w.id === selectedWeapon;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      data-testid={`prematch-weapon-${w.id}`}
                      onClick={() => {
                        AudioManager.playUiConfirm();
                        onSelectWeapon(w.id);
                      }}
                      className={`w-full ${
                        isMobileViewport ? 'min-h-[28px] px-1.5 py-0.5' : 'min-h-[38px] px-2.5 py-1.5'
                      } rounded-[2px] border text-left transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                        active
                          ? 'bg-[#2b223d] border-2 border-[#facc15] text-white'
                          : 'bg-[#151022] border-white/15 text-slate-200 hover:border-white/40'
                      }`}
                    >
                      <span className={`font-display font-bold ${isMobileViewport ? 'text-[11px]' : 'text-[14px]'} truncate`}>
                        {w.shortCode}
                      </span>
                      <span className={`font-mono font-bold ${isMobileViewport ? 'text-[10px]' : 'text-[12px]'} text-[#facc15] shrink-0`}>
                        S{w.slot}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            )}

            {/* COLUMN 3: DEDICATED UPPER 3D SHOWROOM STAGE + SEPARATE NON-OVERLAPPING BOTTOM TELEMETRY & DEPLOY DECK */}
            <div className="flex-1 min-w-0 h-full flex flex-col justify-between overflow-hidden bg-[#140f21]/90">

              {/* DEDICATED PERSISTENT 3D OPERATOR & WEAPON INSPECTION STAGE */}
              <div className="relative flex-1 min-h-[135px] sm:min-h-[160px] w-full overflow-hidden">
                <WeaponPreview3D
                  weaponId={selectedWeapon}
                  previewSubject={lobbyStageMode === 'operator' ? 'character' : 'weapon'}
                  characterSkinId={profile.equipped.character_skin || 'char_vanguard_default'}
                  holdWeaponByDefault={true}
                  lobbyShowcase={true}
                  showCallouts={lobbyStageMode === 'weapon'}
                  paused={
                    activePanel !== 'none' ||
                    isStartupIntroShowing ||
                    !deviceConsentDecided ||
                    devAnimationLabOpen ||
                    Boolean(activeCelebration) ||
                    Boolean(accountWelcomeBanner) ||
                    Boolean(activeGiftReveal)
                  }
                  className="w-full h-full border-0 rounded-none"
                  skinId={ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)}
                  skinAccentHex={
                    COSMETIC_CATALOG.find(
                      (c) =>
                        c.id ===
                        ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)
                    )?.accentHex
                  }
                  showroom={true}
                />

                {/* Centered "OPERATION ZERO" Hero Title & Equipped Weapon Subtitle (Desktop Only so Mobile 3D Stage & Toolbar remain unobstructed) */}
                {!isMobileViewport && (
                  <div className="pointer-events-none absolute top-1 sm:top-2.5 inset-x-0 z-10 flex flex-col items-center justify-center text-center px-4">
                    <div className="font-display font-black text-base sm:text-xl lg:text-4xl tracking-[0.14em] text-white uppercase drop-shadow-[0_2px_16px_rgba(0,0,0,0.9)] leading-none">
                      OPERATION ZERO
                    </div>
                    <div className="mt-0.5 font-display font-bold text-[9px] sm:text-xs lg:text-sm tracking-[0.16em] text-[#FFD21F] uppercase drop-shadow">
                      • {homeSelectedShortTitle} - {equippedWeapon.name} •
                    </div>
                  </div>
                )}

                {/* Top-Left Weapon Identity Badge + Stage Mode Toggle (OPERATOR vs WEAPON) inside 3D Stage */}
                <div className="pointer-events-none absolute top-1 sm:top-2.5 left-2 sm:left-3 z-10 flex flex-col items-start gap-1">
                  <div className="pointer-events-auto inline-flex items-center gap-1.5">
                    <span className="text-white/90 text-xs sm:text-base leading-none">•</span>
                    <h1 className="font-display font-bold text-sm sm:text-lg lg:text-2xl text-white tracking-wider uppercase leading-none drop-shadow">
                      {homeSelectedShortTitle}
                    </h1>
                    <span className="hidden xl:inline-block px-2 py-0.5 rounded-[2px] bg-black/75 border border-[#FFD21F]/40 font-mono text-[11px] font-bold text-[#FFD21F] truncate">
                      {equippedWeapon.name} · HOLD
                    </span>
                  </div>
                  <div className="pointer-events-auto inline-flex items-center rounded-[2px] bg-black/80 border border-white/20 p-0.5">
                    <button
                      type="button"
                      data-testid="lobby-stage-operator-btn"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setLobbyStageMode('operator');
                      }}
                      className={`px-2 py-0.5 rounded-[1px] font-mono text-[9px] sm:text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                        lobbyStageMode === 'operator'
                          ? 'bg-[#FFD21F] text-[#090B14]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      OPERATOR
                    </button>
                    <button
                      type="button"
                      data-testid="lobby-stage-weapon-btn"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setLobbyStageMode('weapon');
                      }}
                      className={`px-2 py-0.5 rounded-[1px] font-mono text-[9px] sm:text-[10px] font-bold uppercase cursor-pointer transition-colors ${
                        lobbyStageMode === 'weapon'
                          ? 'bg-[#16DDF0] text-[#090B14]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      WEAPON RIG
                    </button>
                  </div>
                </div>

                {/* Bottom-Right Immersive Landscape Quick Button (Mobile Portrait Only, Clear of Top-Right 3D Toolbar) */}
                {isMobilePortrait && (
                  <div className="pointer-events-auto absolute bottom-2 right-2 z-10 flex flex-col items-end gap-1">
                    {fullscreenNotice && (
                      <div
                        data-testid="portrait-fullscreen-notice"
                        className="max-w-[220px] px-2 py-1 rounded bg-black/90 border border-amber-400/55 text-[9px] font-mono text-amber-200 text-right leading-snug"
                      >
                        {fullscreenNotice}
                      </div>
                    )}
                    <button
                      type="button"
                      data-testid="portrait-fullscreen-landscape-btn"
                      onClick={() => {
                        AudioManager.playUiClick();
                        void triggerFullscreenLandscape();
                      }}
                      className="min-h-[30px] px-2.5 py-1 rounded-[2px] bg-black/85 hover:bg-black border border-cyan-400/60 text-cyan-200 font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer shadow-md"
                    >
                      ⛶ LANDSCAPE
                    </button>
                  </div>
                )}

                {/* Left Operator Suit Crest & 4 Hexagonal Perk Callouts (Desktop Reference Match) */}
                {lobbyStageMode === 'operator' && (
                  <div className="pointer-events-none hidden lg:flex flex-col items-start gap-2.5 absolute left-5 top-[18%] z-10 w-[220px]">
                    <div className="flex flex-col items-center text-center w-full">
                      {/* Winged Gold Tactical Crest */}
                      <svg className="w-12 h-8 text-[#FFD21F] drop-shadow-[0_0_8px_rgba(255,210,31,0.45)]" viewBox="0 0 64 40" fill="currentColor">
                        <path d="M32 6L24 18L8 10L16 24L4 22L18 32H46L60 22L48 24L56 10L40 18L32 6ZM32 20L36 28H28L32 20Z" />
                      </svg>
                      <div className="mt-1 font-display font-extrabold text-[17px] leading-tight tracking-wider text-white uppercase drop-shadow">
                        { COSMETIC_CATALOG.find((c) => c.id === (profile.equipped.character_skin || 'char_vanguard_default'))?.name || 'VANGUARD MK-IX AEGIS [TEAM 1]' }
                      </div>
                      <span className="mt-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-[#f59e0b] to-[#FFD21F] text-[#090B14] font-display font-black text-[10px] tracking-widest uppercase shadow">
                        ULTRA LEGENDARY
                      </span>
                    </div>

                    <div className="mt-2 flex flex-col gap-2 w-full pl-2">
                      {[
                        { label: 'Reactive Core', icon: 'M12 2L15 8L21 9L16.5 14L18 20L12 17L6 20L7.5 14L3 9L9 8L12 2Z' },
                        { label: 'Animated Armor', icon: 'M12 3L4 7V13C4 17.5 7.5 21.5 12 23C16.5 21.5 20 17.5 20 13V7L12 3Z' },
                        { label: 'Energy Tracer', icon: 'M13 2L4 14H11L9 22L20 10H13L13 2Z' },
                        { label: 'Custom VFX', icon: 'M12 4V20M4 12H20M6.3 6.3L17.7 17.7M17.7 6.3L6.3 17.7' },
                      ].map((perk) => (
                        <div key={perk.label} className="flex items-center gap-2.5">
                          <div
                            className="w-8 h-8 flex items-center justify-center bg-[#111725]/90 border border-[#FFD21F]/65 text-[#FFD21F] shadow-[0_0_10px_rgba(255,210,31,0.2)] shrink-0"
                            style={{
                              clipPath: 'polygon(25% 5%, 75% 5%, 98% 50%, 75% 95%, 25% 95%, 2% 50%)',
                            }}
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d={perk.icon} strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </div>
                          <span className="font-sans font-semibold text-xs text-[#F1F4F8] tracking-wide drop-shadow">
                            {perk.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Right Holographic Weapon Blueprint & Receiver Telemetry Card (Desktop Reference Match) */}
                {lobbyStageMode === 'operator' && (
                  <div className="pointer-events-none hidden lg:flex flex-col items-end gap-2.5 absolute right-5 top-[22%] z-10 w-[265px]">
                    <div className="w-full rounded-[3px] bg-[#0b1322]/85 backdrop-blur-md border border-[#16DDF0]/45 p-2.5 shadow-[0_0_24px_rgba(22,221,240,0.16)]">
                      <div className="flex items-center gap-1.5 border-b border-[#16DDF0]/25 pb-1 mb-2">
                        <span className="w-2 h-2 rounded-full bg-[#FFD21F]" />
                        <span className="font-display font-bold text-[11px] tracking-wider text-[#FFD21F] uppercase truncate">
                          {equippedWeapon.name}
                        </span>
                      </div>
                      <div className="relative h-[88px] flex items-center justify-center bg-[#070d19]/90 border border-[#16DDF0]/20 rounded-[2px] overflow-hidden px-3">
                        <WeaponSilhouetteIcon
                          weaponId={selectedWeapon}
                          className="w-48 h-16 text-[#16DDF0] opacity-90 drop-shadow-[0_0_8px_rgba(22,221,240,0.55)]"
                        />
                        <div className="absolute bottom-1.5 left-2 font-mono text-[8px] text-[#16DDF0]/80 leading-tight">
                          <div>CALIBER: MIL-SPEC PLASMA</div>
                          <div>OPTIC: HOLOGRAPHIC RDS</div>
                        </div>
                      </div>
                    </div>

                    <div className="w-[235px] rounded-[3px] bg-[#0d1320]/90 border border-[#FFD21F]/45 p-2 shadow-lg">
                      <div className="flex items-center justify-between text-[9px] font-mono text-[#AAB6C8] mb-1">
                        <span className="text-[#FFD21F] font-bold uppercase">SOVEREIGN CORE RECEIVER</span>
                        <span className="text-[#16DDF0]">MK-IX</span>
                      </div>
                      <div className="h-[54px] rounded-[2px] bg-gradient-to-r from-[#141a29] via-[#1e2738] to-[#141a29] border border-white/10 flex items-center justify-between px-3 relative overflow-hidden">
                        <div className="w-12 h-2.5 rounded-sm bg-[#00f0ff]/85 shadow-[0_0_12px_#00f0ff]" />
                        <WeaponSilhouetteIcon
                          weaponId={selectedWeapon}
                          className="w-32 h-11 text-[#FFD21F] scale-125 opacity-95"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* DEDICATED NON-OVERLAPPING BOTTOM DECK: Weapon Stats + Arena/Mode Pills + Quick-Launch Cards */}
              <div
                className="shrink-0 bg-[#0d0a18]/95 border-t border-white/15 px-2 sm:px-4 py-1 sm:py-2 space-y-1 sm:space-y-2 z-10"
                style={{ touchAction: 'pan-y' }}
              >
                {/* Mobile Portrait 4-Slot Quick Switcher (Replaces Hidden Column 2 Loadout Sidebar on Portrait Phones) */}
                {isMobilePortrait && (
                  <div
                    data-testid="mobile-portrait-loadout-strip"
                    className="grid grid-cols-4 gap-1"
                  >
                    {activePreset.slots.map((slotWId, idx) => {
                      const sw = WEAPONS[slotWId] || WEAPONS.assault_rifle;
                      const isSelected = sw.id === selectedWeapon;
                      return (
                        <button
                          key={`mob-slot-${idx}`}
                          type="button"
                          data-testid={`mobile-lobby-slot-${idx + 1}`}
                          onClick={() => {
                            AudioManager.playUiConfirm();
                            setEditingSlotIndex(idx);
                            onSelectWeapon(sw.id);
                          }}
                          className={`min-h-[32px] px-1.5 py-1 rounded-[2px] border font-display font-bold text-[10px] uppercase truncate cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#facc15] text-[#09070f] border-[#facc15] shadow-sm'
                              : 'bg-black/80 text-slate-200 border-white/20 hover:border-white/40'
                          }`}
                        >
                          S{idx + 1} · {getCardShortTitle(sw)}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* ROW 1: TELEMETRY STAT BARS ON LEFT + ARENA/MODE SELECTOR ON RIGHT */}
                <div
                  className={`flex ${
                    isMobileLandscape ? 'flex-row items-center' : 'flex-col lg:flex-row lg:items-end'
                  } justify-between gap-1 sm:gap-2`}
                >
                  {/* Stat Progress Bars (Compact 4-stat row on Mobile Portrait & Landscape; full 8-stat grid on Desktop) */}
                  <div
                    className={`${
                      isMobileLandscape
                        ? 'w-[42%] shrink-0 grid grid-cols-4 gap-x-2 py-1 px-2'
                        : isMobilePortrait
                        ? 'w-full grid grid-cols-4 gap-x-2 gap-y-1 p-1.5'
                        : 'w-full lg:w-[430px] lg:max-w-[50%] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-x-2.5 sm:gap-x-4 gap-y-1 p-1.5 sm:p-2.5'
                    } bg-black/65 rounded-[2px] border border-white/10`}
                  >
                    {(isMobileViewport ? homeShowroomStats.slice(0, 4) : homeShowroomStats).map(
                      (stat) => (
                        <div key={stat.id} className="flex flex-col gap-0.5 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-display text-[10px] sm:text-[12px] lg:text-[13px] text-white font-bold tracking-wide leading-tight truncate">
                              {stat.label}
                            </span>
                          </div>
                          <div className="w-full h-[4px] sm:h-[5px] bg-[#2a2438] rounded-[2px] overflow-hidden border border-white/15">
                            <div
                              className="h-full bg-gradient-to-r from-[#00F0FF] to-white rounded-[1px] transition-all duration-200"
                              style={{ width: `${stat.pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    )}
                  </div>

                  {/* Mode & Arena Setup Stack */}
                  <div
                    className={`flex ${
                      isMobileLandscape
                        ? 'flex-row items-center justify-end gap-1.5 flex-1 min-w-0'
                        : 'flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between lg:justify-end gap-1 sm:gap-1.5 shrink-0 min-w-0'
                    }`}
                  >
                    {/* Arena Map Quick-Select Pills (Preserves select-map-* testids) */}
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {MAP_CATALOG.map((mp) => {
                        const isDevLocked = isDeveloperOnlyMap(mp.id) && !isDeveloperMapAccess;
                        const isSelectedMap = !isDevLocked && selectedMapId === mp.id;
                        return (
                          <button
                            key={mp.id}
                            type="button"
                            data-testid={`select-map-${mp.id}`}
                            onClick={() => {
                              if (isDevLocked) {
                                AudioManager.playUiClick();
                                setShowCyberiaLockedModal(true);
                                return;
                              }
                              AudioManager.playUiConfirm();
                              onSelectMap(mp.id);
                            }}
                            className={`${
                              isMobileLandscape ? 'min-h-[24px] px-1.5 py-0.5 text-[10px]' : 'min-h-[26px] sm:min-h-[30px] px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[12px]'
                            } rounded-[2px] border font-display font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0 ${
                              isDevLocked
                                ? 'bg-amber-950/60 text-amber-200/90 border-amber-400/50 hover:border-amber-300'
                                : isSelectedMap
                                ? 'bg-[#facc15] text-[#09070f] border-[#facc15] shadow-sm'
                                : 'bg-black/80 text-slate-200 border-white/25 hover:border-white/55 hover:text-white'
                            }`}
                          >
                            {isDevLocked ? `🔒 ${mp.name.split(' ')[0]}` : mp.name.split(' ')[0]}
                          </button>
                        );
                      })}
                    </div>

                    {/* Game Mode Quick-Select Pills (Preserves home-mode-* testids) */}
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {(Object.keys(GAME_MODE_CATALOG) as GameMode[]).map((mKey) => {
                        const mMeta = GAME_MODE_CATALOG[mKey];
                        const isSelMode = selectedMode === mKey;
                        return (
                          <button
                            key={`home-mode-${mKey}`}
                            type="button"
                            data-testid={`home-mode-${mKey}`}
                            onClick={() => {
                              AudioManager.playUiConfirm();
                              onSelectMode(mKey);
                            }}
                            className={`${
                              isMobileLandscape ? 'min-h-[24px] px-1.5 py-0.5 text-[10px]' : 'min-h-[26px] sm:min-h-[30px] px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10px] sm:text-[12px]'
                            } rounded-[2px] border font-mono font-bold uppercase transition-colors cursor-pointer shrink-0 ${
                              isSelMode
                                ? 'bg-purple-600 text-white border-[#facc15]'
                                : 'bg-black/75 text-slate-200 border-white/20 hover:border-white/50 hover:text-white'
                            }`}
                          >
                            {mMeta.shortCode}
                          </button>
                        );
                      })}
                    </div>

                    {!isMobileLandscape && (
                      <button
                        type="button"
                        onClick={() => openPanel('prematch_deploy')}
                        className="hidden sm:flex min-w-[190px] h-[34px] px-3 rounded-[2px] border bg-[#262038]/95 hover:bg-[#322a49] border-[#facc15]/75 text-white font-display font-bold text-[13px] tracking-wider uppercase items-center justify-between gap-2 transition-all cursor-pointer shadow-lg"
                      >
                        <span className="truncate">{activeMapMetaHome.name}</span>
                        <span className="text-[#facc15] font-mono font-bold text-[12px] shrink-0">
                          {GAME_MODE_CATALOG[selectedMode].shortCode} ▾
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                {/* ROW 2: BOTTOM HORIZONTAL SHOWROOM ACTION & LAUNCH CAROUSEL */}
                <div className="w-full grid grid-cols-2 sm:grid-cols-5 gap-1 sm:gap-2">
                  {/* Card 1: Glowing Ice-Blue "Gunsmith" Card */}
                  <button
                    type="button"
                    onClick={() => openPanel('workshop')}
                    className={`relative w-full min-w-0 ${
                      isMobileLandscape ? 'h-[36px]' : 'h-[38px] sm:h-[56px]'
                    } rounded-[2px] border-2 border-[#7dd3fc] bg-gradient-to-b from-[#38bdf8]/35 via-[#1e3a8a]/55 to-[#7dd3fc]/40 shadow-[0_0_15px_rgba(125,211,252,0.35)] hover:brightness-110 flex flex-col items-center justify-center gap-0.5 px-2 cursor-pointer overflow-hidden`}
                  >
                    <WeaponSilhouetteIcon
                      weaponId={selectedWeapon}
                      variant="blueprint"
                      className={`${isMobileLandscape ? 'hidden' : 'hidden sm:block'} w-14 h-4 opacity-95 shrink-0`}
                    />
                    <span className="font-display font-bold text-[12px] sm:text-[14px] lg:text-[16px] text-white uppercase tracking-wider drop-shadow leading-none whitespace-nowrap">
                      GUNSMITH
                    </span>
                  </button>

                  {/* Card 2: Party & Co-Op Room Card */}
                  <button
                    type="button"
                    onClick={() => openPanel('friends_lobby')}
                    className={`relative w-full min-w-0 ${
                      isMobileLandscape ? 'h-[36px]' : 'h-[38px] sm:h-[56px]'
                    } rounded-[2px] border border-white/25 hover:border-[#facc15] bg-[#161321]/95 flex flex-col justify-center px-2 sm:px-2.5 py-0.5 sm:py-1 text-left cursor-pointer transition-colors overflow-hidden`}
                  >
                    <span className="font-mono text-[8px] sm:text-[10px] font-bold text-purple-300 uppercase tracking-wider truncate block leading-none">
                      CO-OP / PVP
                    </span>
                    <span className="font-display font-bold text-[12px] sm:text-[14px] lg:text-[16px] text-white uppercase leading-tight truncate block">
                      PARTY ROOM
                    </span>
                  </button>

                  {/* Card 3: Quick Play Live Match Card */}
                  <button
                    type="button"
                    data-testid="quick-play-ffa-btn"
                    onClick={() => {
                      AudioManager.playUiConfirm();
                      onQuickPlayMultiplayer(
                        selectedMode === GameMode.TRAINING ? GameMode.FFA : selectedMode
                      );
                    }}
                    className={`relative w-full min-w-0 ${
                      isMobileLandscape ? 'h-[36px]' : 'h-[38px] sm:h-[56px]'
                    } rounded-[2px] border border-[#facc15]/65 hover:border-[#facc15] bg-gradient-to-b from-[#261c3d]/95 to-[#161124]/95 flex flex-col justify-center px-2 sm:px-2.5 py-0.5 sm:py-1 text-left cursor-pointer transition-all overflow-hidden`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[8px] sm:text-[10px] text-[#facc15] font-bold uppercase truncate leading-none">
                        LIVE MATCH
                      </span>
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400 shrink-0" />
                    </div>
                    <span className="font-display font-bold text-[12px] sm:text-[14px] lg:text-[16px] text-white uppercase leading-tight truncate block">
                      QUICK ({GAME_MODE_CATALOG[selectedMode === GameMode.TRAINING ? GameMode.FFA : selectedMode].shortCode})
                    </span>
                  </button>

                  {/* Card 4: Team Deathmatch 4v4 Card */}
                  <button
                    type="button"
                    data-testid="quick-play-tdm-btn"
                    onClick={() => {
                      AudioManager.playUiConfirm();
                      onQuickPlayMultiplayer(GameMode.TDM);
                    }}
                    className={`relative w-full min-w-0 ${
                      isMobileLandscape ? 'h-[36px]' : 'h-[38px] sm:h-[56px]'
                    } rounded-[2px] border border-white/25 hover:border-[#facc15] bg-[#161321]/95 flex flex-col justify-center px-2 sm:px-2.5 py-0.5 sm:py-1 text-left cursor-pointer transition-colors overflow-hidden`}
                  >
                    <span className="font-mono text-[8px] sm:text-[10px] font-bold text-cyan-300 uppercase tracking-wider truncate block leading-none">
                      4V4 SQUAD
                    </span>
                    <span className="font-display font-bold text-[12px] sm:text-[14px] lg:text-[16px] text-white uppercase leading-tight truncate block">
                      TEAM TDM
                    </span>
                  </button>

                  {/* Card 5: Primary Golden-Yellow Free Fire "COMBAT RANGE START >>" Button */}
                  <button
                    type="button"
                    data-start="true"
                    data-testid="play-training-btn"
                    onClick={() => {
                      AudioManager.playUiConfirm();
                      onStartTraining();
                    }}
                    className={`col-span-2 sm:col-span-1 relative w-full min-w-0 ${
                      isMobileLandscape ? 'h-[36px]' : 'h-[40px] sm:h-[56px]'
                    } rounded-[2px] bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#facc15] hover:brightness-110 active:scale-[0.99] text-[#120d00] flex flex-col items-center justify-center px-2.5 cursor-pointer shadow-[0_0_20px_rgba(250,204,21,0.45)] transition-all overflow-hidden`}
                  >
                    <span className="font-mono font-bold text-[8px] sm:text-[10px] text-[#291d00] tracking-wider uppercase leading-none truncate max-w-full">
                      COMBAT RANGE
                    </span>
                    <span className="font-display font-black text-[13px] sm:text-[15px] lg:text-[18px] tracking-wider uppercase leading-tight truncate max-w-full">
                      START &gt;&gt;
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

        {/* ================= TRUE FULL-VIEWPORT DEDICATED PAGES ================= */}
        {activePanel !== 'none' && (
          <div
            key={`dedicated-panel-${activePanel}`}
            data-testid={`dedicated-page-${activePanel}`}
            className={`oz-armory-shell ${getPageTransitionClass(activePanel)} w-full flex-1 min-h-0 flex flex-row bg-[#0d0a16] p-0 overflow-hidden text-slate-100 pointer-events-auto`}
          >
            {/* LEFT ANGLED GOLDEN-YELLOW NAVIGATION / SUB-TAB RAIL FOR NON-ARMORY PAGES (Hidden on Mobile Portrait & Mobile Reconstructed Pages; Full on Desktop) */}
            {activePanel !== 'armory' &&
              !isMobilePortrait &&
              !(
                isMobileViewport &&
                (activePanel === 'marketplace' ||
                  activePanel === 'workshop' ||
                  activePanel === 'locker')
              ) && (
              <aside
                aria-label="Page Section Rail"
                className={`flex oz-left-rail ${
                  isMobileViewport
                    ? 'w-[10.5vw] min-w-[76px] max-w-[102px]'
                    : 'w-[112px] lg:w-[150px] min-w-[100px] lg:min-w-[150px]'
                } h-full flex-col justify-between bg-[#0a0812]/95 border-r border-white/10 shrink-0 z-20 select-none`}
              >
                <div
                  className="flex-1 min-h-0 overflow-y-auto no-scrollbar py-1 lg:py-1.5 space-y-0.5 lg:space-y-1"
                  style={{ touchAction: 'pan-y' }}
                >
                  {(activePanel === 'settings' || activePanel === 'controls') ? (
                    (
                      [
                        ['general', 'GENERAL', 'IDENTITY'],
                        ['appearance', 'THEME', 'COLORS'],
                        ['controls', 'MOUSE', 'SENSITIVITY'],
                        ['keybindings', 'KEYBINDS', 'CONTROLS'],
                        ['audio', 'AUDIO', 'SYNTH SFX'],
                        ['video', 'VIDEO', 'FPS & GFX'],
                        ['crosshair', 'RETICLE', 'CROSSHAIR'],
                        ['controller', 'GAMEPAD', 'HAPTICS'],
                        ['touch', 'TOUCH HUD', 'MOBILE'],
                        ['accessibility', 'ACCESS', 'COMFORT'],
                        ['gameplay', 'GAMEPLAY', 'TRACERS'],
                      ] as Array<[SettingsTabId, string, string]>
                    ).map(([tId, line1, line2]) => {
                      const isActive = settingsTab === tId;
                      return (
                        <button
                          key={tId}
                          type="button"
                          onClick={() => {
                            AudioManager.playUiClick();
                            setSettingsTab(tId);
                          }}
                          className={`relative w-full ${
                            isMobileViewport ? 'min-h-[28px] px-1.5 py-0.5' : 'min-h-[46px] px-3 py-1.5'
                          } text-left font-display uppercase transition-all cursor-pointer flex flex-col justify-center ${
                            isActive
                              ? 'text-[#140e00] font-extrabold shadow-md'
                              : 'text-slate-200 hover:text-white font-bold hover:bg-white/5'
                          }`}
                          style={
                            isActive
                              ? {
                                  background:
                                    'linear-gradient(90deg, #f59e0b 0%, #facc15 88%, rgba(250,204,21,0) 100%)',
                                  clipPath: 'polygon(0 0, 100% 0, 91% 100%, 0% 100%)',
                                }
                              : undefined
                          }
                        >
                          <span className={`${isMobileViewport ? 'text-[10px]' : 'text-[14px]'} font-bold leading-tight tracking-wider block truncate`}>
                            {line1}
                          </span>
                          <span
                            className={`${isMobileViewport ? 'text-[8px]' : 'text-[11px]'} font-mono leading-tight block truncate mt-0.5 ${
                              isActive ? 'text-[#241900] font-bold' : 'text-slate-400'
                            }`}
                          >
                            {line2}
                          </span>
                        </button>
                      );
                    })
                  ) : activePanel === 'locker' ? (
                    (
                      [
                        ['weapon_skin', 'WEAPON', 'FINISHES'],
                        ['character_skin', 'OPERATOR', 'CHASSIS'],
                        ['emblem', 'EMBLEMS', 'INSIGNIA'],
                        ['banner', 'BANNERS', 'CALLCARDS'],
                      ] as Array<[CosmeticCategory, string, string]>
                    ).map(([cat, line1, line2]) => {
                      const isActive = lockerCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            AudioManager.playUiClick();
                            setLockerCategory(cat);
                          }}
                          className={`relative w-full ${
                            isMobileViewport ? 'min-h-[30px] px-1.5 py-0.5' : 'min-h-[48px] px-3 py-1.5'
                          } text-left font-display uppercase transition-all cursor-pointer flex flex-col justify-center ${
                            isActive
                              ? 'text-[#140e00] font-extrabold shadow-md'
                              : 'text-slate-200 hover:text-white font-bold hover:bg-white/5'
                          }`}
                          style={
                            isActive
                              ? {
                                  background:
                                    'linear-gradient(90deg, #f59e0b 0%, #facc15 88%, rgba(250,204,21,0) 100%)',
                                  clipPath: 'polygon(0 0, 100% 0, 91% 100%, 0% 100%)',
                                }
                              : undefined
                          }
                        >
                          <span className={`${isMobileViewport ? 'text-[10px]' : 'text-[14px]'} font-bold leading-tight tracking-wider block truncate`}>
                            {line1}
                          </span>
                          <span
                            className={`${isMobileViewport ? 'text-[8px]' : 'text-[11px]'} font-mono leading-tight block truncate mt-0.5 ${
                              isActive ? 'text-[#241900] font-bold' : 'text-slate-400'
                            }`}
                          >
                            {line2}
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    (
                      [
                        ['loadout', 'LOADOUT', '10 PRESETS'],
                        ['armory', 'ARMORY', '92 WEAPONS'],
                        ['marketplace', 'MARKETPLACE', 'N-COINS & GEMS'],
                        ['workshop', 'GUNSMITH', '3D OPTICS'],
                        ['locker', 'LOCKER', 'SKINS'],
                        ['prematch_deploy', 'DEPLOY', 'ARENA SETUP'],
                        ['play_modes', 'MODES', '7 MODES'],
                        ['friends_lobby', 'PARTY', 'ROOM CODE'],
                        ['server_browser', 'SERVERS', 'LIVE ROOMS'],
                        ['custom_games', 'CUSTOM', 'SANDBOX'],
                        ['challenges', 'MISSIONS', 'DAILY XP'],
                        ['profile', 'PROFILE', 'CAREER'],
                        ['leaderboards', 'RANKS', 'RECORDS'],
                        ['settings', 'SETTINGS', 'CONTROLS'],
                      ] as Array<[MenuPanel, string, string]>
                    ).map(([pKey, line1, line2]) => {
                      const isActive = activePanel === pKey;
                      return (
                        <button
                          key={pKey}
                          type="button"
                          data-testid={`nav-${pKey}-btn`}
                          onClick={() => {
                            AudioManager.playUiClick();
                            if (pKey === 'server_browser') onRefreshRooms();
                            setActivePanel(pKey);
                          }}
                          className={`relative w-full ${
                            isMobileViewport ? 'min-h-[28px] px-1.5 py-0.5' : 'min-h-[46px] px-3 py-1.5'
                          } text-left font-display uppercase transition-all cursor-pointer flex flex-col justify-center ${
                            isActive
                              ? 'text-[#140e00] font-extrabold shadow-md'
                              : 'text-slate-200 hover:text-white font-bold hover:bg-white/5'
                          }`}
                          style={
                            isActive
                              ? {
                                  background:
                                    'linear-gradient(90deg, #f59e0b 0%, #facc15 88%, rgba(250,204,21,0) 100%)',
                                  clipPath: 'polygon(0 0, 100% 0, 91% 100%, 0% 100%)',
                                }
                              : undefined
                          }
                        >
                          <span className={`${isMobileViewport ? 'text-[10px]' : 'text-[14px]'} font-bold leading-tight tracking-wider block truncate`}>
                            {line1}
                          </span>
                          <span
                            className={`${isMobileViewport ? 'text-[8px]' : 'text-[11px]'} font-mono leading-tight block truncate mt-0.5 ${
                              isActive ? 'text-[#241900] font-bold' : 'text-slate-400'
                            }`}
                          >
                            {line2}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Bottom Pinned Golden-Yellow Angled CTA in Left Rail */}
                <div className={`${isMobileViewport ? 'p-1' : 'p-2'} shrink-0 border-t border-white/10 bg-[#08060e]`}>
                  <button
                    type="button"
                    onClick={() => {
                      AudioManager.playUiConfirm();
                      setActivePanel('none');
                    }}
                    className={`w-full ${
                      isMobileViewport
                        ? 'min-h-[28px] px-1.5 py-1 text-[10px]'
                        : 'min-h-[44px] px-3 py-2 text-[14px]'
                    } bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#facc15] hover:brightness-110 text-[#120d00] font-display font-black tracking-wider uppercase flex items-center justify-center gap-1 shadow-lg cursor-pointer`}
                    style={{
                      clipPath: 'polygon(7% 0, 100% 0, 100% 100%, 0% 100%)',
                    }}
                  >
                    <span>&lt; LOBBY</span>
                  </button>
                </div>
              </aside>
            )}

            {/* SINGLE-SCROLL MAIN PAGE BODY (Full-viewport side-by-side container for Armory, Marketplace & Gunsmith) */}
            <div
              data-testid="dedicated-page-scroll-body"
              className={
                activePanel === 'armory' ||
                activePanel === 'marketplace' ||
                activePanel === 'workshop' ||
                (isMobileViewport && activePanel === 'locker')
                  ? 'oz-armory-body flex-1 min-h-0 w-full h-full overflow-hidden flex flex-col bg-[#0d0a16]'
                  : 'oz-page-scroll-body flex-1 min-h-0 w-full h-full overflow-y-auto overflow-x-hidden bg-[#140f21] p-2.5 sm:p-3.5 lg:p-5 space-y-3 sm:space-y-4'
              }
            >

              {/* SCREEN: PRE-MATCH DEPLOYMENT CONFIGURATOR (Split-Screen 3D Map/Weapon Hologram Stage) */}
              {activePanel === 'prematch_deploy' &&
                (() => {
                  const selectedMapMeta =
                    MAP_CATALOG.find((m) => m.id === selectedMapId) || MAP_CATALOG[0];
                  return (
                    <div
                      data-testid="deploy-configurator-page"
                      className="oz-split grid grid-cols-12 gap-4 items-start text-sm"
                    >
                      {/* LEFT COLUMN: Step 1 (4 Playable Combat Arenas) + Step 2 (10 Presets & 4 Slots) */}
                      <div className="col-span-6 space-y-4">
                        <div>
                          <div className="font-mono text-[13px] text-[#FFD600] font-bold tracking-wider uppercase mb-2">
                            STEP 1 · SELECT COMBAT ARENA ({isDeveloperMapAccess ? MAP_CATALOG.length : MAP_CATALOG.length - 1} LIVE PLAYABLE)
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            {MAP_CATALOG.map((mp) => {
                              const isDevLocked = isDeveloperOnlyMap(mp.id) && !isDeveloperMapAccess;
                              const isSel = !isDevLocked && selectedMapId === mp.id;
                              return (
                                <button
                                  key={mp.id}
                                  type="button"
                                  data-testid={`deploy-map-card-${mp.id}`}
                                  onClick={() => {
                                    if (isDevLocked) {
                                      AudioManager.playUiClick();
                                      setShowCyberiaLockedModal(true);
                                      return;
                                    }
                                    AudioManager.playUiConfirm();
                                    onSelectMap(mp.id);
                                    setDeployStageView('map_hologram');
                                  }}
                                  className={`p-3.5 rounded-[2px] border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                                    isDevLocked
                                      ? 'border-amber-400/50 bg-[#181326]/90 text-slate-300 hover:border-amber-300'
                                      : isSel
                                      ? 'border-2 border-[#FFD600] bg-gradient-to-b from-[#231b38] via-[#171229] to-[#241b16] shadow-[0_0_16px_rgba(255,214,0,0.28)] text-white'
                                      : 'bg-[#13172B]/90 border-white/15 text-slate-300 hover:border-white/35'
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-1 mb-1">
                                      <span className="font-display font-bold text-[16px] text-white uppercase tracking-wide">
                                        {isDevLocked ? `🔒 ${mp.name}` : mp.name}
                                      </span>
                                      <span
                                        className={`text-[10px] font-mono px-2 py-0.5 rounded-[2px] uppercase ${
                                          isDevLocked
                                            ? 'bg-amber-950/90 text-amber-300 border border-amber-400/50'
                                            : isSel
                                            ? 'bg-[#FFD600] text-[#09070f] font-extrabold'
                                            : 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                                        }`}
                                      >
                                        {isDevLocked
                                          ? 'UNDER CONSTRUCTION'
                                          : isSel
                                          ? 'SELECTED'
                                          : isDeveloperOnlyMap(mp.id)
                                          ? 'DEV ACCESS'
                                          : 'PLAYABLE'}
                                      </span>
                                    </div>
                                    <div className="text-[12px] font-mono text-[#00F0FF] mb-1">
                                      {isDevLocked ? 'Flagship Megacity · Construction Active' : mp.range}
                                    </div>
                                    <p className="text-[13px] text-slate-300/95 leading-snug line-clamp-2">
                                      {mp.description}
                                    </p>
                                  </div>
                                  <div className="pt-1.5 border-t border-white/10 flex items-center justify-between font-mono text-[11px] text-slate-400">
                                    <span>SCALE: <strong className="text-white">{mp.dimensions}</strong></span>
                                    <span className="text-[#FFD600]">{isDevLocked ? 'LOCKED' : mp.players}</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Step 2: Select Loadout Preset & Primary Weapon */}
                        <div className="pt-3 border-t border-white/15 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-mono text-[13px] text-[#FFD600] font-bold tracking-wider uppercase">
                              STEP 2 · SELECT TACTICAL LOADOUT PRESET (10 PRESETS ·{' '}
                              {ALL_WEAPONS_LIST.length} WEAPONS)
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                setActivePanel('armory');
                              }}
                              className="px-3 py-1.5 rounded-[2px] bg-[#13172B] border border-[#00F0FF]/45 text-[12px] font-mono font-bold text-[#00F0FF] hover:bg-[#00F0FF]/15 cursor-pointer"
                            >
                              Open Full {ALL_WEAPONS_LIST.length}-Weapon 3D Armory →
                            </button>
                          </div>

                          <div className="grid grid-cols-2 min-[400px]:grid-cols-3 sm:grid-cols-5 gap-1.5">
                            {(settings.loadoutPresets?.length
                              ? settings.loadoutPresets
                              : DEFAULT_LOADOUT_PRESETS
                            ).map((preset, idx) => {
                              const isPresetSel = activePreset.id === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => selectLoadoutPreset(preset.id)}
                                  className={`p-2 rounded-[2px] border text-left font-mono text-[11px] cursor-pointer transition-colors ${
                                    isPresetSel
                                      ? 'bg-[#FFD600] text-[#09070f] border-[#FFD600] font-bold shadow-sm'
                                      : 'bg-[#13172B] text-slate-300 border-white/15 hover:border-white/35'
                                  }`}
                                >
                                  <div className="text-[10px] opacity-80">
                                    P{String(idx + 1).padStart(2, '0')}
                                  </div>
                                  <div className="font-display font-bold text-[12px] truncate uppercase">
                                    {preset.name}
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {activePreset.slots.map((wId, idx) => {
                              const w = WEAPONS[wId] || WEAPONS.assault_rifle;
                              const active = w.id === selectedWeapon;
                              return (
                                <button
                                  key={`${w.id}-${idx}`}
                                  type="button"
                                  onClick={() => {
                                    AudioManager.playUiConfirm();
                                    setEditingSlotIndex(idx);
                                    onSelectWeapon(w.id);
                                    setDeployStageView('weapon');
                                  }}
                                  className={`relative h-[88px] sm:h-[108px] p-2.5 sm:p-3 rounded-[2px] border text-left transition-all cursor-pointer overflow-hidden flex flex-col justify-between ${
                                    active
                                      ? 'border-2 border-[#FFD600] bg-gradient-to-b from-[#2b223d] via-[#1c162b] to-[#2e2319] text-white shadow-[0_0_12px_rgba(255,214,0,0.28)]'
                                      : 'bg-[#13172B] border-white/15 text-slate-300 hover:border-white/35'
                                  }`}
                                >
                                  <div className="flex items-center justify-between z-10">
                                    <span className="font-display font-bold text-[14px] sm:text-[16px] text-white uppercase">
                                      {getCardShortTitle(w)}
                                    </span>
                                    <span className="font-mono text-[10px] sm:text-[11px] text-[#00F0FF] font-bold">
                                      {Math.round(60000 / w.fireIntervalMs)} RPM
                                    </span>
                                  </div>
                                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                    <div className="-rotate-[18deg] scale-110 sm:scale-125">
                                      <WeaponSilhouetteIcon weaponId={w.id} className="w-24 h-10 sm:w-28 sm:h-12" />
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between z-10 mt-auto">
                                    <span className="text-[10px] sm:text-[11px] font-mono text-slate-300 truncate">
                                      {w.name}
                                    </span>
                                    <span className="font-display font-bold text-[14px] sm:text-[15px] text-[#FFD600]">
                                      S{idx + 1}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* RIGHT COLUMN: Sticky 3D Map Hologram / Weapon Pedestal Stage + Deploy Action Bar */}
                      <div className="col-span-6 order-first lg:order-none lg:sticky lg:top-0 space-y-2.5 sm:space-y-3">
                        <div className="relative rounded-[2px] border border-white/15 overflow-hidden bg-[#0B0D19]">
                          {/* Top Stage Banner & View Switcher */}
                          <div className="absolute top-2.5 left-3 right-12 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                            <div className="px-3.5 py-1.5 rounded-[2px] bg-black/80 border border-[#00F0FF]/50 font-display font-bold text-[14px] text-white uppercase tracking-wider">
                              {deployStageView === 'map_hologram' ? (
                                <>
                                  MAP PREVIEW:{' '}
                                  <span className="text-[#FFD600]">{selectedMapMeta.name}</span>
                                </>
                              ) : (
                                <>
                                  LOADOUT RIG:{' '}
                                  <span className="text-[#FFD600]">{equippedWeapon.name}</span>
                                </>
                              )}
                            </div>
                            <div className="pointer-events-auto flex items-center gap-1 bg-black/80 p-1 rounded-[2px] border border-white/15">
                              <button
                                type="button"
                                onClick={() => setDeployStageView('map_hologram')}
                                className={`px-3 py-1 rounded-[2px] font-mono text-[11px] uppercase cursor-pointer ${
                                  deployStageView === 'map_hologram'
                                    ? 'bg-[#00F0FF] text-slate-950 font-bold'
                                    : 'text-slate-300 hover:text-white'
                                }`}
                              >
                                3D Arena Hologram
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeployStageView('weapon')}
                                className={`px-3 py-1 rounded-[2px] font-mono text-[11px] uppercase cursor-pointer ${
                                  deployStageView === 'weapon'
                                    ? 'bg-[#FFD600] text-slate-950 font-bold'
                                    : 'text-slate-300 hover:text-white'
                                }`}
                              >
                                3D Weapon Rig
                              </button>
                            </div>
                          </div>

                          <WeaponPreview3D
                            weaponId={selectedWeapon}
                            previewSubject={deployStageView}
                            mapId={selectedMapId}
                            skinId={ProgressionManager.getEffectiveSkinForWeapon(
                              profile,
                              selectedWeapon
                            )}
                            skinAccentHex={
                              COSMETIC_CATALOG.find(
                                (c) =>
                                  c.id ===
                                  ProgressionManager.getEffectiveSkinForWeapon(
                                    profile,
                                    selectedWeapon
                                  )
                              )?.accentHex
                            }
                            showroom={true}
                            className="h-[200px] sm:h-[320px] lg:h-[380px] xl:h-[420px] border-0"
                          />

                          {/* Lower-Left Map Telemetry Overlay */}
                          <div className="absolute bottom-3 left-3 z-20 p-3 rounded-[2px] bg-black/80 border border-white/15 font-mono text-[12px] space-y-0.5 pointer-events-none">
                            <div className="text-[#FFD600] font-bold uppercase">MAP TELEMETRY</div>
                            <div className="text-slate-300">
                              Dimensions: <strong className="text-white">{selectedMapMeta.dimensions}</strong>
                            </div>
                            <div className="text-slate-300">
                              Capacity: <strong className="text-[#00F0FF]">{selectedMapMeta.players}</strong>
                            </div>
                            <div className="text-slate-300">
                              Loadout: <strong className="text-white">{activePreset.name}</strong>
                            </div>
                          </div>
                        </div>

                        {/* Sticky Bottom Deploy Action Buttons */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              AudioManager.playUiConfirm();
                              onStartTraining();
                            }}
                            className="min-h-[50px] py-3 px-4 rounded-[2px] bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#FFD600] hover:brightness-110 text-[#09070f] font-display font-black text-[15px] uppercase tracking-wider cursor-pointer shadow-[0_0_18px_rgba(255,214,0,0.35)]"
                          >
                            DEPLOY TRAINING RANGE ({selectedMapMeta.name})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              AudioManager.playUiConfirm();
                              onQuickPlayMultiplayer(
                                selectedMode === GameMode.TRAINING ? GameMode.FFA : selectedMode
                              );
                            }}
                            className="min-h-[50px] py-3 px-4 rounded-[2px] bg-gradient-to-r from-[#FF2A85] via-[#f59e0b] to-[#FFD600] hover:brightness-110 text-[#09070f] font-display font-black text-[15px] uppercase tracking-wider cursor-pointer shadow-[0_0_18px_rgba(255,42,133,0.35)]"
                          >
                            DEPLOY MULTIPLAYER (
                            {
                              GAME_MODE_CATALOG[
                                selectedMode === GameMode.TRAINING ? GameMode.FFA : selectedMode
                              ].shortCode
                            }
                            )
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

              {/* SCREEN: MODES & MAPS SELECTOR (Split-Screen 3D Tactical Mode Hologram Stage) */}
              {activePanel === 'play_modes' &&
                (() => {
                  const activeModeMeta = GAME_MODE_CATALOG[selectedMode];
                  return (
                    <div
                      data-testid="modes-selector-page"
                      className="oz-split grid grid-cols-12 gap-4 items-start text-sm"
                    >
                      {/* LEFT COLUMN: All 7 Game Modes + 4 Playable Arena Maps */}
                      <div className="col-span-6 space-y-4">
                        <div>
                          <div className="font-mono text-[13px] text-[#FFD600] font-bold tracking-wider uppercase mb-2">
                            SELECT GAME MODE (ALL 7 MODES FULLY IMPLEMENTED)
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            {(Object.keys(GAME_MODE_CATALOG) as GameMode[]).map((mKey) => {
                              const meta = GAME_MODE_CATALOG[mKey];
                              const isSel = selectedMode === mKey;
                              return (
                                <button
                                  key={mKey}
                                  type="button"
                                  data-testid={`mode-card-${mKey}`}
                                  onClick={() => {
                                    AudioManager.playUiConfirm();
                                    onSelectMode(mKey);
                                  }}
                                  className={`p-3.5 rounded-[2px] border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                                    isSel
                                      ? 'border-2 border-[#FFD600] bg-gradient-to-b from-[#231b38] via-[#171229] to-[#241b16] shadow-[0_0_16px_rgba(255,214,0,0.28)] text-white'
                                      : 'bg-[#13172B]/90 border-white/15 text-slate-300 hover:border-white/35'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-display font-bold text-[16px] text-white uppercase tracking-wide">
                                      {meta.name} ({meta.shortCode})
                                    </span>
                                    <span
                                      className={`font-mono text-[11px] px-2 py-0.5 rounded-[2px] uppercase ${
                                        isSel
                                          ? 'bg-[#FFD600] text-[#09070f] font-extrabold'
                                          : 'bg-black/70 text-[#00F0FF] border border-[#00F0FF]/40'
                                      }`}
                                    >
                                      {isSel ? 'SELECTED' : meta.shortCode}
                                    </span>
                                  </div>
                                  <p className="text-[13px] text-slate-300/95 leading-snug">
                                    {meta.description}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-white/15">
                          <div className="font-mono text-[13px] text-[#FFD600] font-bold tracking-wider uppercase mb-2">
                            ARENA MAP CATALOGUE ({isDeveloperMapAccess ? MAP_CATALOG.length : MAP_CATALOG.length - 1} LIVE PLAYABLE)
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {MAP_CATALOG.map((mp) => {
                              const isDevLocked = isDeveloperOnlyMap(mp.id) && !isDeveloperMapAccess;
                              const isSel = !isDevLocked && selectedMapId === mp.id;
                              return (
                                <button
                                  key={mp.id}
                                  type="button"
                                  onClick={() => {
                                    if (isDevLocked) {
                                      AudioManager.playUiClick();
                                      setShowCyberiaLockedModal(true);
                                      return;
                                    }
                                    AudioManager.playUiConfirm();
                                    onSelectMap(mp.id);
                                  }}
                                  className={`p-2.5 sm:p-3 rounded-[2px] border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                                    isDevLocked
                                      ? 'border-amber-400/50 bg-[#181326] text-amber-100 hover:border-amber-300'
                                      : isSel
                                      ? 'border-2 border-[#FFD600] bg-[#1e1736] text-white'
                                      : 'bg-[#13172B] border-white/15 text-slate-300 hover:border-white/35'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="font-display font-bold text-[13px] sm:text-[14px] text-white uppercase truncate">
                                      {isDevLocked ? `🔒 ${mp.name}` : mp.name}
                                    </span>
                                    {isSel && (
                                      <span className="px-1.5 py-0.5 rounded-[2px] bg-[#FFD600] text-[#09070f] font-mono text-[10px] font-bold">
                                        SELECTED
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-mono text-[#00F0FF] truncate">
                                    {isDevLocked ? 'UNDER CONSTRUCTION' : mp.dimensions}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* RIGHT COLUMN: Sticky 3D Tactical Mode Hologram Pedestal Stage */}
                      <div className="col-span-6 order-first lg:order-none lg:sticky lg:top-0 space-y-2.5 sm:space-y-3">
                        <div className="relative rounded-[2px] border border-white/15 overflow-hidden bg-[#0B0D19]">
                          {/* Top Mode Inspection Banner */}
                          <div className="absolute top-2.5 left-3 right-12 z-20 pointer-events-none">
                            <div className="inline-block px-3.5 py-1.5 rounded-[2px] bg-black/80 border border-[#00F0FF]/50 font-display font-bold text-[14px] text-white uppercase tracking-wider">
                              MODE INSPECTION:{' '}
                              <span className="text-[#FFD600]">{activeModeMeta.name}</span>
                            </div>
                          </div>

                          <WeaponPreview3D
                            weaponId={selectedWeapon}
                            previewSubject="mode_hologram"
                            modeId={selectedMode}
                            showroom={true}
                            className="h-[340px] sm:h-[380px] xl:h-[420px] border-0"
                          />

                          {/* Rules & Telemetry Overlay */}
                          <div className="absolute top-14 left-3 z-20 p-3 rounded-[2px] bg-black/80 border border-white/15 font-mono text-[12px] space-y-1 max-w-[260px] pointer-events-none">
                            <div className="text-[#00F0FF] font-bold uppercase tracking-wider">
                              RULES &amp; TELEMETRY
                            </div>
                            <div className="text-slate-300">
                              SCORE / ELIM LIMIT:{' '}
                              <strong className="text-white">
                                {activeModeMeta.defaultScoreLimit}
                              </strong>
                            </div>
                            <div className="text-slate-300">
                              MATCH DURATION:{' '}
                              <strong className="text-white">
                                {Math.round(activeModeMeta.defaultDurationSec / 60)}:00
                              </strong>
                            </div>
                            <div className="text-slate-300">
                              ROOM CAPACITY: <strong className="text-[#FFD600]">Up to 8 Operatives</strong>
                            </div>
                            <div className="text-slate-300">
                              SERVER TICK: <strong className="text-[#00F0FF]">30 Hz Authoritative</strong>
                            </div>
                          </div>
                        </div>

                        {/* Sticky Bottom Launch & Customize Action Bar */}
                        <div className="grid grid-cols-3 gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              AudioManager.playUiConfirm();
                              if (selectedMode === GameMode.TRAINING) {
                                onStartTraining();
                              } else {
                                onQuickPlayMultiplayer(selectedMode);
                              }
                            }}
                            className="col-span-2 min-h-[50px] py-3 px-4 rounded-[2px] bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#FFD600] hover:brightness-110 text-[#09070f] font-display font-black text-[15px] uppercase tracking-wider cursor-pointer shadow-[0_0_18px_rgba(255,214,0,0.35)]"
                          >
                            LAUNCH SELECTED MODE ({activeModeMeta.shortCode}) &gt;&gt;
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              AudioManager.playUiConfirm();
                              setActivePanel('custom_games');
                            }}
                            className="min-h-[50px] py-3 px-4 rounded-[2px] bg-[#13172B] hover:bg-[#1c223d] border-2 border-[#f59e0b] text-[#FFD600] font-display font-bold text-[15px] uppercase tracking-wider cursor-pointer"
                          >
                            CUSTOMIZE
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

              {/* SCREEN: SERVER BROWSER */}
              {activePanel === 'server_browser' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>
                      Displaying live authoritative rooms hosted on this server instance.
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="px-3 py-1 font-mono text-cyan-300 border border-cyan-500/40 rounded hover:bg-cyan-500/10 cursor-pointer"
                    >
                      Refresh List
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-xs font-mono text-slate-400">
                          <th className="py-2 pr-3">ROOM CODE</th>
                          <th className="py-2 pr-3">NAME</th>
                          <th className="py-2 pr-3">MODE</th>
                          <th className="py-2 pr-3">PLAYERS</th>
                          <th className="py-2 pr-3">PING</th>
                          <th className="py-2 text-right">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 font-mono text-xs">
                        {rooms.map((r) => (
                          <tr key={r.roomId} className="hover:bg-slate-800/40">
                            <td className="py-2.5 pr-3 text-cyan-300 font-semibold">{r.roomId}</td>
                            <td className="py-2.5 pr-3 font-sans text-slate-200">{r.name}</td>
                            <td className="py-2.5 pr-3 uppercase text-slate-300">{r.mode}</td>
                            <td className="py-2.5 pr-3 tabular-nums">
                              {r.playerCount} / {r.maxPlayers}
                            </td>
                            <td className="py-2.5 pr-3 tabular-nums text-emerald-400">
                              {rttMs} ms
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  AudioManager.playUiConfirm();
                                  onJoinRoom(r.roomId);
                                }}
                                className="px-3 py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold rounded cursor-pointer"
                              >
                                Join
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SCREEN: FRIENDS / PARTY LOBBY (REDESIGNED COMPETITIVE MULTIPLAYER LOBBY) */}
              {activePanel === 'friends_lobby' && (
                <div className="space-y-4 text-xs" data-testid="multiplayer-lobby-panel">
                  {currentLobby ? (
                    (() => {
                      const isHost = Boolean(
                        localPlayerSocketId && currentLobby.hostId === localPlayerSocketId
                      );
                      const localPlayerEntry = currentLobby.players.find(
                        (p) => p.id === localPlayerSocketId
                      );
                      const localReady = localPlayerEntry ? localPlayerEntry.ready !== false : true;
                      const humanCombatants = currentLobby.players.filter(
                        (p) => !p.isBot && p.team !== 'spectator'
                      );
                      const unreadyHumans = humanCombatants.filter((p) => !p.ready);
                      const allHumansReady =
                        humanCombatants.length > 0 && unreadyHumans.length === 0;
                      const alphaName = currentLobby.teamNames?.alpha || 'TEAM ALPHA';
                      const omegaName = currentLobby.teamNames?.omega || 'TEAM OMEGA';
                      const alphaPlayers = currentLobby.players.filter((p) => p.team === 'alpha');
                      const omegaPlayers = currentLobby.players.filter((p) => p.team === 'omega');
                      const spectatorPlayers = currentLobby.players.filter(
                        (p) => p.team === 'spectator'
                      );
                      const activeMapMeta =
                        MAP_CATALOG.find((m) => m.id === currentLobby.mapId) || MAP_CATALOG[0];

                      return (
                        <div className="space-y-4">
                          {/* Top Lobby Header Bar */}
                          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-900/95 border border-cyan-500/45 rounded-lg">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  data-testid="lobby-room-code"
                                  className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-xs font-mono text-cyan-300 font-bold tracking-wider"
                                >
                                  ROOM CODE: {currentLobby.roomId}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300 uppercase">
                                  {GAME_MODE_CATALOG[currentLobby.mode]?.name ||
                                    currentLobby.mode.toUpperCase()}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-emerald-300">
                                  PING {rttMs}ms
                                </span>
                              </div>
                              <div className="text-base font-display font-bold text-white pt-0.5">
                                {currentLobby.name} · {activeMapMeta.name}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400">
                                Target Score: {currentLobby.fragLimit} · Duration:{' '}
                                {Math.round((currentLobby.durationSec || 480) / 60)}:00 · Players:{' '}
                                {currentLobby.players.length}/{currentLobby.maxPlayers}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                data-testid="lobby-copy-code-btn"
                                onClick={() =>
                                  copyTextWithFallback(currentLobby.roomId, 'Room Code')
                                }
                                className="px-2.5 py-1.5 font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded cursor-pointer"
                              >
                                Copy Code
                              </button>
                              <button
                                type="button"
                                data-testid="lobby-copy-link-btn"
                                onClick={() =>
                                  copyTextWithFallback(
                                    `${window.location.origin}/?room=${currentLobby.roomId}`,
                                    'Join Link'
                                  )
                                }
                                className="px-2.5 py-1.5 font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded cursor-pointer"
                              >
                                Copy Link
                              </button>
                              <button
                                type="button"
                                data-testid="lobby-spectate-btn"
                                onClick={() => onSwitchTeam('spectator')}
                                className={`px-2.5 py-1.5 font-mono rounded border cursor-pointer ${
                                  localPlayerEntry?.team === 'spectator'
                                    ? 'bg-purple-500 text-slate-950 border-purple-300 font-bold'
                                    : 'bg-slate-800 hover:bg-slate-700 text-purple-200 border-purple-500/40'
                                }`}
                              >
                                Spectate ({spectatorPlayers.length})
                              </button>
                              <button
                                type="button"
                                data-testid="lobby-leave-btn"
                                onClick={onLeaveLobby}
                                className="px-2.5 py-1.5 font-mono bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-500/40 rounded cursor-pointer"
                              >
                                Leave Lobby
                              </button>
                            </div>
                          </div>

                          {copyStatus && (
                            <div className="text-[11px] font-mono text-emerald-400">
                              {copyStatus}
                            </div>
                          )}

                          {/* Main 12-Col Competitive Lobby Layout: Left/Center Teams (8 cols) + Right Map/Rules/Actions (4 cols) */}
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
                            {/* Left/Center: Ready/Start Bar + Two Large Team Panels (Team Alpha & Team Omega) */}
                            <div className="lg:col-span-8 space-y-2.5">
                              {/* Ready & Start Match Bar (Above the Fold) */}
                              <div className="p-3 rounded-lg bg-slate-900/95 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    data-testid="lobby-ready-btn"
                                    onClick={() => {
                                      AudioManager.playUiConfirm();
                                      onToggleReady();
                                    }}
                                    className={`px-3.5 py-2 rounded font-display font-bold text-xs tracking-wider uppercase cursor-pointer transition-colors ${
                                      localReady
                                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                    }`}
                                  >
                                    {localReady ? 'READY · CLICK TO UNREADY' : 'MARK READY'}
                                  </button>

                                  <span
                                    data-testid="lobby-readiness-status"
                                    className={`font-mono text-[11px] ${
                                      allHumansReady ? 'text-emerald-400' : 'text-amber-300'
                                    }`}
                                  >
                                    {allHumansReady
                                      ? 'ALL OPERATIVES READY'
                                      : `WAITING FOR READY: ${unreadyHumans.map((u) => u.name).join(', ')}`}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  data-testid="lobby-start-match-btn"
                                  disabled={currentLobby.isPrivate && !allHumansReady}
                                  onClick={() => {
                                    AudioManager.playUiConfirm();
                                    onEnterLobbyMatch();
                                  }}
                                  className={`px-4 py-2 rounded font-display font-bold text-xs tracking-wider uppercase transition-colors ${
                                    currentLobby.isPrivate && !allHumansReady
                                      ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                                      : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer shadow-lg'
                                  }`}
                                >
                                  Start Match / Deploy
                                </button>
                              </div>

                              {/* Host-Editable Custom Team Names Bar */}
                              {isHost && (
                                <div
                                  data-testid="host-team-names-editor"
                                  className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-wrap items-center gap-2"
                                >
                                  <span className="font-mono text-[10px] text-cyan-400 font-bold uppercase">
                                    HOST TEAM NAMES:
                                  </span>
                                  <input
                                    type="text"
                                    data-testid="team-alpha-name-input"
                                    maxLength={20}
                                    value={teamAlphaDraft}
                                    onChange={(e) => setTeamAlphaDraft(e.target.value)}
                                    placeholder="TEAM ALPHA"
                                    className="px-2.5 py-1 bg-slate-950 border border-cyan-500/40 rounded font-mono text-xs text-cyan-200 w-36"
                                  />
                                  <span className="font-mono text-slate-500 text-[10px]">VS</span>
                                  <input
                                    type="text"
                                    data-testid="team-omega-name-input"
                                    maxLength={20}
                                    value={teamOmegaDraft}
                                    onChange={(e) => setTeamOmegaDraft(e.target.value)}
                                    placeholder="TEAM OMEGA"
                                    className="px-2.5 py-1 bg-slate-950 border border-rose-500/40 rounded font-mono text-xs text-rose-200 w-36"
                                  />
                                  <button
                                    type="button"
                                    data-testid="save-team-names-btn"
                                    onClick={() => {
                                      AudioManager.playUiConfirm();
                                      onUpdateTeamNames?.(teamAlphaDraft, teamOmegaDraft);
                                    }}
                                    className="px-3 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 font-mono text-[10px] text-cyan-200 font-bold cursor-pointer"
                                  >
                                    Apply Team Names
                                  </button>
                                </div>
                              )}

                              {/* Two Side-by-Side Team Cards */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {/* TEAM ALPHA PANEL */}
                                <div
                                  data-testid="lobby-team-alpha-panel"
                                  className="p-3 rounded-lg bg-slate-950/90 border border-cyan-500/45 space-y-2"
                                >
                                  <div className="flex items-center justify-between pb-2 border-b border-cyan-500/25">
                                    <div>
                                      <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider">
                                        STRIKE FORCE 01
                                      </div>
                                      <div
                                        data-testid="lobby-team-alpha-title"
                                        className="font-display font-bold text-sm text-white"
                                      >
                                        {alphaName} ({alphaPlayers.length}/4)
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      data-testid="lobby-join-alpha-btn"
                                      onClick={() => {
                                        AudioManager.playUiConfirm();
                                        onSwitchTeam('alpha');
                                      }}
                                      className="px-2.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/60 font-mono text-[10px] text-cyan-200 font-bold uppercase cursor-pointer"
                                    >
                                      Join {alphaName}
                                    </button>
                                  </div>

                                  <div className="space-y-1.5">
                                    {Array.from({ length: 4 }).map((_, idx) => {
                                      const p = alphaPlayers[idx];
                                      if (!p) {
                                        return (
                                          <div
                                            key={`alpha-empty-${idx}`}
                                            className="px-3 py-2 rounded bg-slate-900/45 border border-slate-800/70 flex items-center justify-between font-mono text-[11px] text-slate-500"
                                          >
                                            <span>SLOT 0{idx + 1} · OPEN</span>
                                            <span>AVAILABLE</span>
                                          </div>
                                        );
                                      }
                                      const isMe = p.id === localPlayerSocketId;
                                      return (
                                        <div
                                          key={p.id}
                                          data-testid={`lobby-player-card-${p.name}`}
                                          className={`px-3 py-2 rounded border font-mono text-[11px] space-y-1 ${
                                            isMe
                                              ? 'bg-cyan-950/55 border-cyan-400 text-white'
                                              : 'bg-slate-900/90 border-slate-800 text-slate-200'
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                                              <span className="font-bold text-white break-all">
                                                {p.name}
                                              </span>
                                            </div>
                                            <span
                                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                                                p.ready !== false
                                                  ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                                                  : 'bg-amber-950/90 text-amber-300 border border-amber-500/40'
                                              }`}
                                            >
                                              {p.ready !== false ? 'READY' : 'NOT READY'}
                                            </span>
                                          </div>
                                          {(p.id === currentLobby.hostId || isMe || p.isBot) && (
                                            <div className="flex items-center gap-1.5 pl-3.5">
                                              {p.id === currentLobby.hostId && (
                                                <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-400/50 text-[9px] text-amber-300 font-bold">
                                                  HOST
                                                </span>
                                              )}
                                              {isMe && (
                                                <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-[9px] text-cyan-300">
                                                  YOU
                                                </span>
                                              )}
                                              {p.isBot && (
                                                <span className="text-[9px] text-slate-400">
                                                  [BOT]
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* TEAM OMEGA PANEL */}
                                <div
                                  data-testid="lobby-team-omega-panel"
                                  className="p-3 rounded-lg bg-slate-950/90 border border-rose-500/45 space-y-2"
                                >
                                  <div className="flex items-center justify-between pb-2 border-b border-rose-500/25">
                                    <div>
                                      <div className="text-[10px] font-mono text-rose-400 uppercase tracking-wider">
                                        STRIKE FORCE 02
                                      </div>
                                      <div
                                        data-testid="lobby-team-omega-title"
                                        className="font-display font-bold text-sm text-white"
                                      >
                                        {omegaName} ({omegaPlayers.length}/4)
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      data-testid="lobby-join-omega-btn"
                                      onClick={() => {
                                        AudioManager.playUiConfirm();
                                        onSwitchTeam('omega');
                                      }}
                                      className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/60 font-mono text-[10px] text-rose-200 font-bold uppercase cursor-pointer"
                                    >
                                      Join {omegaName}
                                    </button>
                                  </div>

                                  <div className="space-y-1.5">
                                    {Array.from({ length: 4 }).map((_, idx) => {
                                      const p = omegaPlayers[idx];
                                      if (!p) {
                                        return (
                                          <div
                                            key={`omega-empty-${idx}`}
                                            className="px-3 py-2 rounded bg-slate-900/45 border border-slate-800/70 flex items-center justify-between font-mono text-[11px] text-slate-500"
                                          >
                                            <span>SLOT 0{idx + 1} · OPEN</span>
                                            <span>AVAILABLE</span>
                                          </div>
                                        );
                                      }
                                      const isMe = p.id === localPlayerSocketId;
                                      return (
                                        <div
                                          key={p.id}
                                          data-testid={`lobby-player-card-${p.name}`}
                                          className={`px-3 py-2 rounded border font-mono text-[11px] space-y-1 ${
                                            isMe
                                              ? 'bg-rose-950/55 border-rose-400 text-white'
                                              : 'bg-slate-900/90 border-slate-800 text-slate-200'
                                          }`}
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
                                              <span className="font-bold text-white break-all">
                                                {p.name}
                                              </span>
                                            </div>
                                            <span
                                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                                                p.ready !== false
                                                  ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                                                  : 'bg-amber-950/90 text-amber-300 border border-amber-500/40'
                                              }`}
                                            >
                                              {p.ready !== false ? 'READY' : 'NOT READY'}
                                            </span>
                                          </div>
                                          {(p.id === currentLobby.hostId || isMe || p.isBot) && (
                                            <div className="flex items-center gap-1.5 pl-3.5">
                                              {p.id === currentLobby.hostId && (
                                                <span className="px-1.5 py-0.2 rounded bg-amber-500/20 border border-amber-400/50 text-[9px] text-amber-300 font-bold">
                                                  HOST
                                                </span>
                                              )}
                                              {isMe && (
                                                <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-[9px] text-rose-300">
                                                  YOU
                                                </span>
                                              )}
                                              {p.isBot && (
                                                <span className="text-[9px] text-slate-400">
                                                  [BOT]
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Right Column: Selected Map Preview Card, Mode/Score Selector & Bot Controls */}
                            <div className="lg:col-span-4 space-y-3">
                              {/* Map Preview & Selector Card */}
                              <div className="p-3.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-mono text-cyan-400 uppercase font-bold">
                                    SELECTED ARENA MAP
                                  </span>
                                  <span className="text-[10px] font-mono text-emerald-400">
                                    {activeMapMeta.players}
                                  </span>
                                </div>
                                <div className="p-3 rounded bg-gradient-to-br from-cyan-950/50 via-slate-900 to-slate-950 border border-cyan-500/35">
                                  <div className="font-display font-bold text-base text-white">
                                    {activeMapMeta.name}
                                  </div>
                                  <div className="text-[10px] font-mono text-cyan-300 mt-0.5">
                                    {activeMapMeta.range}
                                  </div>
                                  <p className="text-[11px] text-slate-300 mt-1.5 leading-snug">
                                    {activeMapMeta.description}
                                  </p>
                                </div>

                                {isHost && (
                                  <div className="space-y-2 pt-1">
                                    <div>
                                      <label
                                        htmlFor="lobby-map-select"
                                        className="block text-[10px] font-mono text-slate-400 mb-1"
                                      >
                                        CHANGE ARENA MAP (HOST)
                                      </label>
                                      <select
                                        id="lobby-map-select"
                                        data-testid="lobby-map-select"
                                        value={currentLobby.mapId}
                                        onChange={(e) => {
                                          const nextMap = e.target.value;
                                          onSelectMap(nextMap);
                                          onUpdateRoomRules?.({ mapId: nextMap });
                                        }}
                                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-xs"
                                      >
                                        {MAP_CATALOG.map((mp) => (
                                          <option key={mp.id} value={mp.id}>
                                            {mp.name}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    <div>
                                      <label
                                        htmlFor="lobby-mode-select"
                                        className="block text-[10px] font-mono text-slate-400 mb-1"
                                      >
                                        MATCH MODE (HOST)
                                      </label>
                                      <select
                                        id="lobby-mode-select"
                                        data-testid="lobby-mode-select"
                                        value={currentLobby.mode}
                                        onChange={(e) => {
                                          const nextMode = e.target.value as GameMode;
                                          onSelectMode(nextMode);
                                          onUpdateRoomRules?.({ mode: nextMode });
                                        }}
                                        className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-xs"
                                      >
                                        <option value={GameMode.TDM}>Team Deathmatch (4v4)</option>
                                        <option value={GameMode.FFA}>Free For All</option>
                                        <option value={GameMode.HARDPOINT}>Hardpoint</option>
                                        <option value={GameMode.GUN_GAME}>Gun Game</option>
                                        <option value={GameMode.SNIPER_ARENA}>Sniper Arena</option>
                                        <option value={GameMode.SHOTGUN_ARENA}>
                                          Shotgun Arena
                                        </option>
                                      </select>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Combat Bot AI Controls */}
                              <div className="p-3.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2.5">
                                <div className="font-mono text-[10px] text-cyan-400 uppercase font-bold">
                                  AI COMBAT OPERATIVES
                                </div>
                                <div className="flex items-center gap-2">
                                  <select
                                    id="lobby-bot-diff"
                                    aria-label="Bot AI Difficulty"
                                    value={botDiffSelect}
                                    onChange={(e) =>
                                      setBotDiffSelect(e.target.value as BotDifficulty)
                                    }
                                    className="flex-1 px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded text-white font-mono text-xs"
                                  >
                                    <option value="beginner">Beginner Bot</option>
                                    <option value="easy">Easy Bot</option>
                                    <option value="normal">Normal Bot</option>
                                    <option value="hard">Hard Bot</option>
                                    <option value="expert">Expert Bot</option>
                                  </select>
                                  <button
                                    type="button"
                                    data-testid="lobby-add-bot-btn"
                                    onClick={() => onAddBotToRoom(botDiffSelect)}
                                    className="px-3 py-1.5 font-mono bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/40 rounded cursor-pointer whitespace-nowrap"
                                  >
                                    + Add Bot
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-5">
                      <PartyLobbyPage
                        networkClient={networkClient ?? null}
                        sessionToken={settings.sessionToken || ''}
                        localPlayerId={settings.playerId || localPlayerSocketId || 'LOCAL_OPERATOR'}
                        localCallsign={settings.playerName || 'OPERATIVE'}
                        party={activeParty}
                        incomingInvites={partySquadInvites}
                        friends={socialFriends}
                        isDeveloperMapAccess={isDeveloperMapAccess}
                        partyError={partyActionError}
                        onClearPartyError={onClearPartyError}
                        onOpenMatchmaking={onOpenMatchmaking}
                      />

                      <div className="border-t border-white/10 pt-4">
                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-3">
                          CUSTOM 6-DIGIT PRIVATE ROOMS
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-3 p-4 bg-slate-900/80 border border-slate-800 rounded">
                        <h3 className="text-sm font-bold font-display text-white">
                          Join Private Room by 6-Digit Code
                        </h3>
                        <label htmlFor="room-code-input" className="block text-slate-400">
                          Enter 6-Digit Room Code (e.g. 482910) or Public Code (ZERO-FFA1)
                        </label>
                        <input
                          id="room-code-input"
                          data-testid="room-code-input"
                          type="text"
                          value={roomCodeInput}
                          onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                          placeholder="482910"
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded text-sm font-mono text-white"
                        />
                        <button
                          type="button"
                          data-testid="join-room-code-btn"
                          onClick={() => {
                            if (roomCodeInput.trim()) {
                              onJoinRoom(roomCodeInput.trim());
                            }
                          }}
                          className="w-full py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold font-mono rounded cursor-pointer"
                        >
                          Join Room
                        </button>
                      </div>

                      <div className="space-y-3 p-4 bg-slate-900/80 border border-slate-800 rounded">
                        <h3 className="text-sm font-bold font-display text-white">
                          Create Private Room (Max 8 Players · 4v4 Team Lobby)
                        </h3>
                        <div className="space-y-2">
                          <label htmlFor="new-room-name" className="block text-slate-400">
                            Room Name
                          </label>
                          <input
                            id="new-room-name"
                            type="text"
                            value={newRoomName}
                            onChange={(e) => setNewRoomName(e.target.value)}
                            className="w-full px-3 py-1.5 bg-slate-950 border border-slate-700 rounded font-mono text-white"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label htmlFor="new-room-mode" className="block text-slate-400">
                              Mode
                            </label>
                            <select
                              id="new-room-mode"
                              value={newRoomMode}
                              onChange={(e) => setNewRoomMode(e.target.value as GameMode)}
                              className="w-full px-2 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
                            >
                              <option value={GameMode.TDM}>Team Deathmatch (4v4)</option>
                              <option value={GameMode.FFA}>Free For All (Max 8)</option>
                              <option value={GameMode.GUN_GAME}>Gun Game</option>
                              <option value={GameMode.HARDPOINT}>Hardpoint</option>
                              <option value={GameMode.SNIPER_ARENA}>Sniper Arena</option>
                              <option value={GameMode.SHOTGUN_ARENA}>Shotgun Arena</option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor="new-room-frags" className="block text-slate-400">
                              Score Limit
                            </label>
                            <input
                              id="new-room-frags"
                              type="number"
                              min={4}
                              max={150}
                              value={newRoomFragLimit}
                              onChange={(e) => setNewRoomFragLimit(Number(e.target.value))}
                              className="w-full px-2 py-1.5 bg-slate-950 border border-slate-700 rounded font-mono text-white"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid="create-private-room-btn"
                          onClick={() =>
                            onCreateRoom({
                              name: newRoomName,
                              mode: newRoomMode,
                              mapId: selectedMapId,
                              fragLimit: newRoomFragLimit,
                              customRules,
                              isPrivate: true,
                              teamAlphaName: teamAlphaDraft,
                              teamOmegaName: teamOmegaDraft,
                            })
                          }
                          className="w-full py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold font-mono rounded cursor-pointer"
                        >
                          Create 6-Digit Private Room
                        </button>
                      </div>
                    </div>
                      </div>
                    </div>
                  )}

                  {/* LAN Host Endpoints */}
                  <div className="p-3 bg-slate-950/80 border border-slate-800 rounded font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-400">
                      LOCAL LAN JOIN ENDPOINTS:{' '}
                      <strong className="text-cyan-300">
                        {lanInfo.lanAddresses
                          .map((ip) => `http://${ip}:${lanInfo.port}`)
                          .join(' · ')}
                      </strong>
                    </span>
                    <span className="text-slate-500">
                      Local / Server-Backed Party System Active
                    </span>
                  </div>
                </div>
              )}

              {/* SCREEN: CUSTOM GAMES */}
              {activePanel === 'custom_games' && (
                <CustomMatchSettingsPanel
                  mode={selectedMode}
                  fragLimit={GAME_MODE_CATALOG[selectedMode].defaultScoreLimit}
                  durationSec={GAME_MODE_CATALOG[selectedMode].defaultDurationSec}
                  rules={customRules}
                  onSaveConfig={(cfg) => {
                    onSelectMode(cfg.mode);
                    onUpdateCustomRules(cfg.rules);
                  }}
                  onCreateAndLaunchCustomMatch={(cfg) => {
                    onSelectMode(cfg.mode);
                    onUpdateCustomRules(cfg.rules);
                    onCreateRoom({
                      name: cfg.name,
                      mode: cfg.mode,
                      fragLimit: cfg.fragLimit,
                      durationSec: cfg.durationSec,
                      customRules: cfg.rules,
                    });
                    setActivePanel('friends_lobby');
                  }}
                />
              )}

              {/* SCREEN: DEDICATED LOADOUT MANAGEMENT PAGE (WITH 3D SHOWROOM SLOT PREVIEW) */}
              {activePanel === 'loadout' && (
                <div className="space-y-3 text-sm">
                  {/* Full-Viewport 12-Column Split: Left 5 Cols (10 Loadout Presets + 4 Weapon Slot Cards) + Right 7 Cols (Live 3D Showroom Studio + Telemetry) */}
                  <div className="oz-split grid grid-cols-12 gap-4 items-start">
                    {/* Left 5 Columns: 10 Loadout Presets + Active Preset's 4 Weapon Slots */}
                    <div
                      className={`col-span-5 space-y-3 ${
                        isMobileViewport && mobileViewFocus === 'preview' ? 'hidden' : ''
                      }`}
                    >
                      <div className="p-3 bg-[#120e1f] border border-white/15 rounded-[2px] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono text-[13px] text-[#facc15] font-bold tracking-wider block">
                              10 TACTICAL LOADOUT PRESETS
                            </span>
                            <span className="text-[13px] text-slate-300">
                              • {activePreset.name} — {activePreset.role}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              data-testid="open-3d-armory-btn"
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                setActivePanel('armory');
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-[2px] bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#09070f] font-display font-black text-[13px] uppercase cursor-pointer shadow-sm"
                            >
                              3D Armory ({ALL_WEAPONS_LIST.length})
                            </button>
                            <button
                              type="button"
                              data-testid="loadout-duplicate-custom-btn"
                              onClick={duplicateToCustomPreset}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-[2px] bg-[#1b142e] hover:bg-[#261c40] border border-white/20 font-mono font-bold text-[11px] text-[#facc15] cursor-pointer"
                            >
                              Copy→P10
                            </button>
                            <button
                              type="button"
                              data-testid="loadout-restore-defaults-btn"
                              onClick={restoreDefaultPresets}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-[2px] bg-[#1b142e] hover:bg-[#261c40] border border-white/20 font-mono font-bold text-[11px] text-amber-300 cursor-pointer"
                            >
                              Defaults
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 min-[400px]:grid-cols-3 sm:grid-cols-5 gap-1.5">
                          {(settings.loadoutPresets?.length
                            ? settings.loadoutPresets
                            : DEFAULT_LOADOUT_PRESETS
                          ).map((preset, idx) => {
                            const isSel = activePreset.id === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`loadout-preset-${preset.id}`}
                                onClick={() => selectLoadoutPreset(preset.id)}
                                className={`p-2 rounded-[2px] border text-left transition-colors cursor-pointer ${
                                  isSel
                                    ? 'border-2 border-[#facc15] bg-gradient-to-b from-[#2b223d] to-[#1c162b] text-white shadow-[0_0_10px_rgba(250,204,21,0.28)]'
                                    : 'bg-[#0d0a16] border-white/15 text-slate-400 hover:border-white/35 hover:text-slate-200'
                                }`}
                              >
                                <div className="flex items-center justify-between font-mono text-[10px]">
                                  <span className={isSel ? 'text-[#facc15] font-bold' : 'text-slate-500'}>
                                    P{String(idx + 1).padStart(2, '0')}
                                  </span>
                                  {isSel && (
                                    <span className="px-1 rounded-[2px] bg-[#facc15] text-[#09070f] font-bold">
                                      ON
                                    </span>
                                  )}
                                </div>
                                <div className="font-display font-bold text-[12px] sm:text-[13px] text-white truncate mt-0.5 uppercase">
                                  {preset.name}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Rename Active Preset Row */}
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                          <input
                            type="text"
                            maxLength={MAX_PRESET_NAME_LEN}
                            data-testid="loadout-rename-input"
                            value={presetRenameDraft}
                            onChange={(e) =>
                              setPresetRenameDraft(e.target.value.slice(0, MAX_PRESET_NAME_LEN))
                            }
                            placeholder={`Rename ${activePreset.name}...`}
                            className="min-h-[38px] px-3 py-1.5 bg-[#09070f] border border-white/20 focus:border-[#facc15] rounded-[2px] font-mono text-[13px] text-white flex-1 min-w-[140px] outline-none"
                          />
                          <button
                            type="button"
                            data-testid="loadout-rename-save-btn"
                            onClick={renameActivePreset}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-[2px] bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#09070f] font-display font-bold text-[13px] uppercase cursor-pointer"
                          >
                            Save Name
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[12px] sm:text-[13px] text-[#facc15] font-bold">
                          ACTIVE PRESET 4-WEAPON SLOTS
                        </span>
                        <span className="font-mono text-[11px] sm:text-[12px] text-amber-300 font-semibold">
                          ASSIGNING TO: SLOT {editingSlotIndex + 1}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {activePreset.slots.map((wId, idx) => {
                          const w = WEAPONS[wId] || WEAPONS.assault_rifle;
                          const isEditingSlot = editingSlotIndex === idx;
                          const isEquipped = selectedWeapon === w.id;
                          return (
                            <button
                              key={`${activePreset.id}-slot-${idx}`}
                              type="button"
                              data-testid={`loadout-slot-${idx + 1}`}
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                setEditingSlotIndex(idx);
                                onSelectWeapon(w.id);
                              }}
                              className={`relative h-[88px] sm:h-[112px] p-2.5 sm:p-3 rounded-[2px] border text-left transition-all cursor-pointer overflow-hidden flex flex-col justify-between ${
                                isEditingSlot
                                  ? 'border-2 border-[#facc15] bg-gradient-to-b from-[#2b223d] via-[#1c162b] to-[#2e2319] shadow-[0_0_14px_rgba(250,204,21,0.3)] text-white'
                                  : 'bg-[#120e1f] border-white/15 text-slate-300 hover:border-white/35'
                              }`}
                            >
                              <div className="flex items-center justify-between z-10">
                                <span className="font-display font-bold text-[14px] sm:text-[16px] text-white uppercase tracking-wide">
                                  {getCardShortTitle(w)}
                                </span>
                                {isEquipped && (
                                  <span className="text-[9px] sm:text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-[#facc15] text-[#09070f] font-bold">
                                    ACTIVE
                                  </span>
                                )}
                              </div>

                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <div className="-rotate-[24deg] scale-110 sm:scale-125">
                                  <WeaponSilhouetteIcon weaponId={w.id} className="w-24 h-10 sm:w-28 sm:h-12" />
                                </div>
                              </div>

                              <div className="flex items-center justify-between z-10 mt-auto">
                                <span className="text-[10px] sm:text-[11px] font-mono text-slate-300 truncate">
                                  {w.name}
                                </span>
                                <span className="font-display font-bold text-[14px] sm:text-[15px] text-[#facc15]">
                                  S{idx + 1}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* MOBILE QUICK WEAPON INSPECT & EXPLICIT SLOT ASSIGNMENT STRIP */}
                      {isMobileViewport && (
                        <div className="p-2.5 rounded-[2px] bg-[#111725] border border-white/15 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] text-[#16DDF0] font-bold uppercase">
                              QUICK WEAPON PREVIEW ({ALL_WEAPONS_LIST.length} WEAPONS)
                            </span>
                            <button
                              type="button"
                              data-testid="loadout-open-slot-assign-modal-btn"
                              onClick={() => {
                                AudioManager.playUiClick();
                                setMobileLoadoutAssignWeaponId(selectedWeapon);
                              }}
                              className="min-h-[28px] px-2.5 py-0.5 rounded-[2px] bg-[#FFD21F] text-[#090B14] font-display font-black text-[11px] uppercase cursor-pointer"
                            >
                              ASSIGN {getCardShortTitle(equippedWeapon)} TO S1–S4
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                            {ALL_WEAPONS_LIST.map((w) => {
                              const isPreview = w.id === selectedWeapon;
                              const inSlotIdx = activePreset.slots.indexOf(w.id);
                              return (
                                <button
                                  key={`mob-loadout-w-${w.id}`}
                                  type="button"
                                  onClick={() => {
                                    // Preview weapon without silently overwriting any slot!
                                    AudioManager.playUiClick();
                                    onSelectWeapon(w.id);
                                  }}
                                  className={`min-h-[30px] px-2.5 py-1 rounded-[2px] border font-display font-bold text-[11px] uppercase shrink-0 cursor-pointer flex items-center gap-1 ${
                                    isPreview
                                      ? 'bg-[#16DDF0] text-[#090B14] border-[#16DDF0]'
                                      : 'bg-[#181F2E] text-slate-200 border-white/15'
                                  }`}
                                >
                                  <span>{getCardShortTitle(w)}</span>
                                  {inSlotIdx !== -1 && (
                                    <span className="px-1 rounded bg-[#FFD21F] text-[#090B14] text-[9px] font-mono font-bold">
                                      S{inSlotIdx + 1}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Explicit 4-Slot Assignment Modal for Mobile Loadout */}
                      {mobileLoadoutAssignWeaponId && (
                        <div
                          data-testid="loadout-slot-assign-modal"
                          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
                          onClick={() => setMobileLoadoutAssignWeaponId(null)}
                        >
                          <div
                            className="w-full max-w-md bg-[#111725] border-2 border-[#FFD21F] rounded-[4px] p-4 space-y-3 shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-between border-b border-white/15 pb-2">
                              <div>
                                <div className="font-display font-bold text-base text-[#FFD21F] uppercase">
                                  ASSIGN {WEAPONS[mobileLoadoutAssignWeaponId]?.name} TO SLOT
                                </div>
                                <div className="font-mono text-[11px] text-slate-300">
                                  Choose which slot (S1–S4) in {activePreset.name} will carry this weapon.
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setMobileLoadoutAssignWeaponId(null)}
                                className="px-2.5 py-1 rounded bg-white/10 font-mono text-xs text-white cursor-pointer"
                              >
                                CLOSE
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {[0, 1, 2, 3].map((sIdx) => {
                                const curWId = activePreset.slots[sIdx];
                                const curW = WEAPONS[curWId];
                                const isCurrent = curWId === mobileLoadoutAssignWeaponId;
                                return (
                                  <button
                                    key={`loadout-assign-s-${sIdx}`}
                                    type="button"
                                    data-testid={`loadout-assign-slot-${sIdx + 1}`}
                                    onClick={() => {
                                      assignWeaponToActivePresetSlot(sIdx, mobileLoadoutAssignWeaponId);
                                      setMobileLoadoutAssignWeaponId(null);
                                    }}
                                    className={`p-2.5 rounded-[2px] border text-left cursor-pointer flex flex-col justify-between gap-1 ${
                                      isCurrent
                                        ? 'border-2 border-[#FFD21F] bg-[#FFD21F]/15 text-white'
                                        : 'border-white/20 bg-[#181F2E] hover:border-[#16DDF0] text-slate-200'
                                    }`}
                                  >
                                    <span className="font-mono text-[10px] text-[#FFD21F] font-bold">
                                      SLOT S{sIdx + 1}
                                    </span>
                                    <span className="font-display font-bold text-sm text-white truncate">
                                      {curW?.name || curWId}
                                    </span>
                                    <span className="font-mono text-[10px] text-slate-400">
                                      {isCurrent ? 'CURRENTLY EQUIPPED' : 'TAP TO REPLACE'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right 7 Columns: Real-Time 3D Showroom Studio for Selected Slot + Telemetry */}
                    <div
                      className={`col-span-7 order-first lg:order-none lg:sticky lg:top-0 space-y-2.5 ${
                        isMobileViewport && mobileViewFocus === 'catalogue' ? 'hidden' : ''
                      }`}
                    >
                      <div className="relative rounded-[2px] border border-white/15 overflow-hidden bg-[#140f21]">
                        <WeaponPreview3D
                          weaponId={selectedWeapon}
                          className="oz-preview-stage h-[195px] sm:h-[280px] lg:h-[340px] xl:h-[390px]"
                          skinId={ProgressionManager.getEffectiveSkinForWeapon(
                            profile,
                            selectedWeapon
                          )}
                          skinAccentHex={
                            COSMETIC_CATALOG.find(
                              (c) =>
                                c.id ===
                                ProgressionManager.getEffectiveSkinForWeapon(
                                  profile,
                                  selectedWeapon
                                )
                            )?.accentHex
                          }
                          showroom={true}
                        />
                      </div>

                      {/* Selected Slot Ballistics Summary Card */}
                      <div className="p-3.5 rounded-[2px] bg-[#120e1f] border border-white/15 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-mono text-[#facc15] uppercase font-bold block">
                              SLOT [{editingSlotIndex + 1}] TELEMETRY · {equippedWeapon.category}
                            </span>
                            <div className="font-display font-bold text-[18px] text-white">
                              • {equippedWeapon.name}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActivePanel('armory');
                              }}
                              className="min-h-[44px] h-[44px] px-4 rounded-[2px] bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#09070f] font-display font-bold text-[15px] uppercase cursor-pointer"
                            >
                              Swap in 3D Armory →
                            </button>
                            <button
                              type="button"
                              data-testid="loadout-test-in-range-btn"
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                onStartTraining();
                              }}
                              className="min-h-[44px] h-[44px] px-4 rounded-[2px] bg-gradient-to-r from-pink-500 to-amber-400 text-[#09070f] font-display font-black text-[15px] uppercase cursor-pointer"
                            >
                              Test in Range &gt;&gt;
                            </button>
                          </div>
                        </div>
                        <p className="text-[13px] text-slate-300 leading-snug">
                          {equippedWeapon.roleDescription}
                        </p>
                        <div className="grid grid-cols-5 gap-2 pt-2 border-t border-white/10 font-mono text-[12px]">
                          <div>
                            <span className="text-slate-400 text-[10px] block">DMG (B/H)</span>
                            <span className="text-white font-bold">
                              {equippedWeapon.pelletsPerShot > 1
                                ? `${equippedWeapon.bodyDamage}×${equippedWeapon.pelletsPerShot}`
                                : `${equippedWeapon.bodyDamage}/${equippedWeapon.headshotDamage}`}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">FIRE RATE</span>
                            <span className="text-white font-bold">
                              {Math.round(60000 / equippedWeapon.fireIntervalMs)} RPM
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">MAX RANGE</span>
                            <span className="text-[#facc15] font-bold">{equippedWeapon.maxRange}m</span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">MAG / RES</span>
                            <span className="text-white font-bold">
                              {equippedWeapon.magazineSize}/{equippedWeapon.reserveAmmo}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 text-[10px] block">RELOAD</span>
                            <span className="text-white font-bold">
                              {equippedWeapon.reloadDurationSec}s
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SCREEN: DEDICATED FULL-VIEWPORT 3D WEAPON ARMORY & INSPECTION STUDIO (Exact Free Fire 3-Column Layout on Mobile & Desktop) */}
              {activePanel === 'armory' &&
                (() => {
                  const armoryWeaponId = armoryPreviewWeaponId || selectedWeapon;
                  const armoryWeaponDef = WEAPONS[armoryWeaponId] || equippedWeapon;
                  const equippedSlotIndex = activePreset.slots.indexOf(armoryWeaponId);
                  const selectedFilteredIndex = filteredArmoryWeapons.findIndex(
                    (w) => w.id === armoryWeaponId
                  );
                  const equippedSkinForWeapon = ProgressionManager.getEffectiveSkinForWeapon(
                    profile,
                    armoryWeaponId
                  );
                  const validArmoryPreviewSkinId =
                    armoryPreviewSkinId &&
                    ProgressionManager.isSkinCompatibleWithWeapon(
                      armoryPreviewSkinId,
                      armoryWeaponId
                    )
                      ? armoryPreviewSkinId
                      : null;
                  const effectiveArmorySkinId = validArmoryPreviewSkinId || equippedSkinForWeapon;
                  const activeSkin = COSMETIC_CATALOG.find((c) => c.id === effectiveArmorySkinId);
                  const activePalette = getWeaponSkinPalette(effectiveArmorySkinId);
                  const weaponSkins = COSMETIC_CATALOG.filter(
                    (c) =>
                      c.category === 'weapon_skin' &&
                      c.id !== 'wrap_factory_slate' &&
                      isActiveCatalogueCosmetic(c) &&
                      ProgressionManager.isSkinCompatibleWithWeapon(c.id, armoryWeaponId)
                  );
                  const isPreviewSkinUnlocked =
                    effectiveArmorySkinId === 'wrap_factory_slate' ||
                    profile.unlockedCosmetics.includes(effectiveArmorySkinId);
                  const isPreviewSkinEquipped = equippedSkinForWeapon === effectiveArmorySkinId;
                  const showroomStats = computeShowroomWeaponStats(armoryWeaponId);
                  const opticInfo = getWeaponOpticConfig(armoryWeaponId);

                  const SHOWROOM_CATEGORIES: Array<{
                    id: 'All' | WeaponCategory;
                    line1: string;
                    line2?: string;
                  }> = [
                    { id: 'Rifle', line1: 'RIFLE' },
                    { id: 'DMR', line1: 'MARKSMAN', line2: 'RIFLE' },
                    { id: 'LMG', line1: 'MACHINE', line2: 'GUN' },
                    { id: 'SMG', line1: 'SUB-MACHINE', line2: 'GUN' },
                    { id: 'Shotgun', line1: 'SHOTGUN' },
                    { id: 'Sniper', line1: 'SNIPER' },
                    { id: 'Pistol', line1: 'PISTOL' },
                    { id: 'Launcher', line1: 'LAUNCHER' },
                    { id: 'Bow', line1: 'CROSSBOW' },
                    { id: 'Experimental', line1: 'SPECIAL' },
                    { id: 'All', line1: `ALL (${ALL_WEAPONS_LIST.length})` },
                  ];

                  const selectedShortTitle = getCardShortTitle(armoryWeaponDef);

                  const cycleArmoryWeapon = (delta: number) => {
                    if (filteredArmoryWeapons.length === 0) return;
                    AudioManager.playUiClick();
                    const baseIdx = selectedFilteredIndex === -1 ? 0 : selectedFilteredIndex;
                    const nextIdx =
                      (baseIdx + delta + filteredArmoryWeapons.length) %
                      filteredArmoryWeapons.length;
                    setArmoryPreviewWeaponId(filteredArmoryWeapons[nextIdx].id);
                  };

                  return (
                    <div
                      data-testid="armory-3d-studio-page"
                      className="w-full h-full flex-1 min-h-0 flex flex-col bg-[#0d0a16] text-slate-100 select-none overflow-hidden"
                    >
                      {/* ================= COLLAPSIBLE SEARCH & SORT DRAWER (Preserves Full 92-Weapon Search & Sort) ================= */}
                      <div
                        className={`${
                          armoryFilterOpen || armorySearchQuery.trim().length > 0
                            ? 'flex'
                            : 'hidden'
                        } oz-armory-filters px-4 py-2 bg-[#120d1d]/95 border-b border-white/10 flex-wrap items-center justify-between gap-2 shrink-0 z-20`}
                      >
                        <div className="relative flex-1 min-w-[200px]">
                          <input
                            type="search"
                            aria-label="Search 92 weapons in 3D Armory"
                            data-testid="armory-search-input"
                            value={armorySearchQuery}
                            onChange={(e) => setArmorySearchQuery(e.target.value)}
                            placeholder="Search all 92 weapons by name, code, or category..."
                            className="w-full min-h-[38px] pl-3 pr-16 py-1.5 bg-black/70 border border-white/20 focus:border-[#facc15] rounded font-mono text-[13px] text-white outline-none"
                          />
                          {armorySearchQuery.trim().length > 0 && (
                            <button
                              type="button"
                              data-testid="armory-search-clear-btn"
                              onClick={() => setArmorySearchQuery('')}
                              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-mono text-[12px] text-[#facc15] cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <label className="flex items-center gap-1.5 font-mono text-[12px] text-slate-300">
                            <span>SORT:</span>
                            <select
                              aria-label="Sort Armory Weapons"
                              data-testid="armory-sort-select"
                              value={armorySortBy}
                              onChange={(e) =>
                                setArmorySortBy(
                                  e.target.value as
                                    | 'default'
                                    | 'name'
                                    | 'damage'
                                    | 'rpm'
                                    | 'range'
                                )
                              }
                              className="min-h-[36px] px-2.5 py-1 bg-black/70 border border-white/20 rounded font-mono text-[12px] text-[#facc15] outline-none cursor-pointer"
                            >
                              <option value="default">Recommended</option>
                              <option value="name">Name (A–Z)</option>
                              <option value="damage">Damage (High→Low)</option>
                              <option value="rpm">Fire Rate (RPM)</option>
                              <option value="range">Max Range (m)</option>
                            </select>
                          </label>
                          <span
                            data-testid="armory-result-count"
                            className="px-2.5 py-1 rounded bg-black/70 border border-white/15 font-mono text-[12px] text-[#facc15] font-bold tabular-nums"
                          >
                            {filteredArmoryWeapons.length}/{ALL_WEAPONS_LIST.length}
                          </span>
                        </div>
                      </div>

                      {/* ================= MAIN 3-COLUMN FREE FIRE ARMORY WORKSPACE (Mobile & Desktop) ================= */}
                      <div className="flex-1 min-h-0 w-full flex flex-row overflow-hidden relative">
                        {/* COLUMN 1: LEFT CATEGORY RAIL + GOLDEN "GALLERY" BUTTON (~9-12% width on Mobile, 150px on Desktop) */}
                        <aside
                          aria-label="Weapon Categories"
                          className={`flex oz-left-rail ${
                            isMobileViewport
                              ? 'w-[10.5vw] min-w-[76px] max-w-[102px]'
                              : 'w-[112px] lg:w-[150px] min-w-[100px] lg:min-w-[150px]'
                          } h-full flex-col justify-between bg-[#0a0812]/95 border-r border-white/10 shrink-0 z-20 select-none`}
                        >
                          <div
                            className="flex-1 min-h-0 overflow-y-auto no-scrollbar py-1 lg:py-1.5 space-y-0.5"
                            style={{ touchAction: 'pan-y' }}
                          >
                            {SHOWROOM_CATEGORIES.map((cat) => {
                              const isActive =
                                armoryCategory === cat.id && armorySearchQuery.trim().length === 0;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  data-testid={`armory-cat-${cat.id.toLowerCase()}`}
                                  onClick={() => {
                                    AudioManager.playUiConfirm();
                                    setArmoryCategory(cat.id);
                                    setArmorySearchQuery('');
                                    const matching = ALL_WEAPONS_LIST.filter(
                                      (w) => cat.id === 'All' || w.category === cat.id
                                    );
                                    if (
                                      matching.length > 0 &&
                                      !matching.some((w) => w.id === armoryWeaponId)
                                    ) {
                                      const equippedInCat = activePreset.slots
                                        .map((id) => matching.find((w) => w.id === id))
                                        .find(Boolean);
                                      const bestMatch =
                                        equippedInCat ||
                                        SHOWROOM_WEAPON_PRIORITY.map((id) =>
                                          matching.find((w) => w.id === id)
                                        ).find(Boolean) ||
                                        matching[0];
                                      if (bestMatch) setArmoryPreviewWeaponId(bestMatch.id);
                                    }
                                  }}
                                  className={`relative w-full ${
                                    isMobileViewport
                                      ? 'min-h-[28px] px-1.5 py-0.5'
                                      : 'min-h-[46px] px-3 py-1.5'
                                  } text-left font-display uppercase transition-all cursor-pointer flex flex-col justify-center ${
                                    isActive
                                      ? 'text-[#140e00] font-extrabold shadow-md'
                                      : 'text-slate-300/85 hover:text-white font-semibold hover:bg-white/5'
                                  }`}
                                  style={
                                    isActive
                                      ? {
                                          background:
                                            'linear-gradient(90deg, #f59e0b 0%, #facc15 88%, rgba(250,204,21,0) 100%)',
                                          clipPath: 'polygon(0 0, 100% 0, 91% 100%, 0% 100%)',
                                        }
                                      : undefined
                                  }
                                >
                                  <span
                                    className={`${
                                      isMobileViewport ? 'text-[10px]' : 'text-[14px]'
                                    } font-bold leading-tight tracking-wider block truncate`}
                                  >
                                    {cat.line1}
                                  </span>
                                  {cat.line2 && (
                                    <span
                                      className={`${
                                        isMobileViewport ? 'text-[8px]' : 'text-[11px]'
                                      } leading-tight tracking-wider block truncate`}
                                    >
                                      {cat.line2}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {/* Bottom Pinned Golden-Yellow Angled "GALLERY" Button */}
                          <div className={`${isMobileViewport ? 'p-1' : 'p-2'} shrink-0 border-t border-white/10 bg-[#08060e]`}>
                            <button
                              type="button"
                              data-testid="armory-gallery-all-btn"
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                setArmoryCategory('All');
                                setArmorySearchQuery('');
                              }}
                              className={`w-full ${
                                isMobileViewport
                                  ? 'min-h-[28px] h-[28px] px-1.5 py-0.5 text-[10px] gap-1'
                                  : 'min-h-[44px] h-[44px] px-3 py-1.5 text-[14px] gap-1.5'
                              } bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#facc15] hover:brightness-110 text-[#120d00] font-display font-black tracking-wider uppercase flex items-center justify-center shadow-lg cursor-pointer`}
                              style={{
                                clipPath: 'polygon(7% 0, 100% 0, 100% 100%, 0% 100%)',
                              }}
                            >
                              <svg
                                viewBox="0 0 24 16"
                                className={isMobileViewport ? 'w-3.5 h-2.5 shrink-0' : 'w-5 h-3.5 shrink-0'}
                                fill="currentColor"
                              >
                                <path d="M2 4h18v4h-6l-2 2H8L6 15H2l2-6H2V4z" />
                              </svg>
                              <span>GALLERY</span>
                            </button>
                          </div>
                        </aside>

                        {/* COLUMN 2: VERTICAL WEAPON THUMBNAIL CARD STACK (~18-23% width on Mobile, 180px on Desktop) */}
                        <div
                          aria-label="Weapon Collection Stack"
                          className={`block ${
                            isMobileViewport
                              ? 'w-[20.5vw] min-w-[136px] max-w-[180px] p-1 space-y-1'
                              : 'w-[138px] lg:w-[180px] min-w-[130px] lg:min-w-[180px] p-1.5 lg:p-2 space-y-1.5 lg:space-y-2'
                          } h-full overflow-y-auto no-scrollbar bg-[#110d1b]/95 border-r border-white/10 shrink-0 z-20`}
                          style={{ touchAction: 'pan-y' }}
                        >
                          {filteredArmoryWeapons.length === 0 ? (
                            <div
                              data-testid="armory-empty-state"
                              className="p-2.5 rounded bg-black/60 border border-white/15 text-center space-y-2 my-2"
                            >
                              <div className="font-display font-bold text-[12px] text-white">
                                No Match
                              </div>
                              <button
                                type="button"
                                data-testid="armory-reset-filters-btn"
                                onClick={() => {
                                  AudioManager.playUiConfirm();
                                  setArmoryCategory('All');
                                  setArmorySearchQuery('');
                                }}
                                className="w-full min-h-[32px] py-1 px-2 rounded bg-[#facc15] text-slate-950 font-mono font-bold text-[11px] cursor-pointer"
                              >
                                Reset
                              </button>
                            </div>
                          ) : (
                            filteredArmoryWeapons.map((w) => {
                              const isSelected = w.id === armoryWeaponId;
                              const slotIdx = activePreset.slots.indexOf(w.id);
                              const cardTitle = getCardShortTitle(w);
                              return (
                                <button
                                  key={w.id}
                                  type="button"
                                  data-testid={`armory-weapon-${w.id}`}
                                  title={w.name}
                                  onClick={() => {
                                    AudioManager.playUiClick();
                                    setArmoryPreviewWeaponId(w.id);
                                  }}
                                  className={`relative w-full ${
                                    isMobileViewport ? 'h-[58px] p-1.5' : 'h-[106px] p-2.5'
                                  } rounded-[2px] border transition-all cursor-pointer overflow-hidden flex flex-col justify-between text-left ${
                                    isSelected
                                      ? 'border-2 border-[#facc15] bg-gradient-to-b from-[#2b223d] via-[#1c162b] to-[#2e2319] shadow-[0_0_12px_rgba(250,204,21,0.35)]'
                                      : 'border-white/15 bg-gradient-to-b from-[#1d172b]/95 to-[#120e1c]/95 hover:border-white/35'
                                  }`}
                                >
                                  {/* Top Row: Short Weapon Code + Equipped Slot Badge on Mobile */}
                                  <div className="w-full flex items-center justify-between gap-1 z-10">
                                    <span
                                      className={`font-display font-bold ${
                                        isMobileViewport ? 'text-[11px]' : 'text-[15px]'
                                      } leading-none tracking-wide uppercase truncate max-w-full ${
                                        isSelected ? 'text-white' : 'text-slate-200/90'
                                      }`}
                                    >
                                      {cardTitle}
                                    </span>
                                    {isMobileViewport && slotIdx !== -1 && (
                                      <span className="px-1 py-0.2 rounded-[1px] bg-[#facc15] text-[#09070f] font-mono font-bold text-[8px] leading-none shrink-0">
                                        S{slotIdx + 1}
                                      </span>
                                    )}
                                  </div>

                                  {/* Diagonal Detailed Multi-Tone Weapon Render */}
                                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                    <div
                                      className={
                                        isMobileViewport
                                          ? '-rotate-[18deg] scale-95'
                                          : '-rotate-[24deg] scale-125'
                                      }
                                    >
                                      <WeaponSilhouetteIcon
                                        weaponId={w.id}
                                        className={isMobileViewport ? 'w-20 h-8' : 'w-28 h-12'}
                                      />
                                    </div>
                                  </div>

                                  {/* Bottom Row: Weapon Full Name / Category + Slot Badge */}
                                  <div className="w-full flex items-center justify-between z-10 mt-auto">
                                    <span
                                      className={`font-mono ${
                                        isMobileViewport
                                          ? 'text-[8px] text-slate-300 max-w-[115px]'
                                          : 'text-[10px] text-slate-400 max-w-[110px]'
                                      } truncate`}
                                    >
                                      {isMobileViewport ? w.name : w.category}
                                    </span>
                                    {!isMobileViewport && slotIdx !== -1 ? (
                                      <span className="font-display font-bold text-[14px] text-[#facc15] leading-none drop-shadow">
                                        S{slotIdx + 1}
                                      </span>
                                    ) : isSelected ? (
                                      <span
                                        className={`font-display font-bold ${
                                          isMobileViewport ? 'text-[10px]' : 'text-[13px]'
                                        } text-[#facc15] leading-none`}
                                      >
                                        ★
                                      </span>
                                    ) : null}
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>

                        {/* COLUMN 3: RIGHT MAIN 3D SHOWROOM STAGE + DEDICATED NON-OVERLAPPING BOTTOM DECK */}
                        <div className="flex-1 min-w-0 h-full relative flex flex-col justify-between overflow-hidden bg-[#140f21]">
                          {/* TOP HEADER ROW: "• M4A1" Title + Active Skin Pill on Left, Search Toggle on Right */}
                          <div
                            className={`shrink-0 relative z-10 flex items-center justify-between px-2.5 sm:px-4 ${
                              isMobileViewport
                                ? 'py-0.5 h-[28px] gap-1 overflow-hidden'
                                : 'pt-1.5 sm:pt-2.5 pb-1'
                            } bg-gradient-to-b from-[#0a0812]/90 to-transparent`}
                          >
                            {/* Top-Left Weapon Title with Diamond Bullet & Short White Underline */}
                            <div
                              className={`min-w-0 flex items-center gap-1.5 ${
                                isMobileViewport ? 'flex-nowrap overflow-hidden' : 'flex-wrap'
                              }`}
                            >
                              <div
                                className={`flex items-center gap-1 sm:gap-2 ${
                                  isMobileViewport ? 'flex-nowrap min-w-0' : 'flex-wrap'
                                }`}
                              >
                                <span className="text-white/90 text-xs sm:text-sm leading-none shrink-0">
                                  •
                                </span>
                                <h3
                                  data-testid="armory-selected-weapon-name"
                                  className="font-display font-bold text-sm sm:text-xl lg:text-3xl text-white tracking-wider uppercase leading-none drop-shadow shrink-0"
                                >
                                  {selectedShortTitle}
                                </h3>
                                <span
                                  className={`inline-block px-1.5 sm:px-2 py-0.5 rounded bg-black/55 border border-white/15 font-mono text-[9px] sm:text-[12px] text-slate-200 truncate ${
                                    isMobileViewport ? 'max-w-[110px]' : 'max-w-[160px] sm:max-w-none'
                                  }`}
                                >
                                  {armoryWeaponDef.name} · {opticInfo.kind.replace('_', ' ').toUpperCase()}
                                </span>
                                {/* Active Skin Name & Animated Status Badge */}
                                <span
                                  data-testid="armory-active-skin-badge"
                                  className={`px-1.5 sm:px-2 py-0.5 rounded-[2px] border font-mono text-[9px] sm:text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 truncate ${
                                    isMobileViewport ? 'max-w-[125px]' : 'max-w-[200px] sm:max-w-full'
                                  } ${
                                    activePalette.rarity === 'ultra_legendary'
                                      ? 'bg-gradient-to-r from-[#f59e0b]/25 via-[#00f0ff]/25 to-[#facc15]/25 border-[#00F0FF] text-[#FFD600] shadow-[0_0_14px_rgba(0,240,255,0.45)]'
                                      : 'bg-black/80'
                                  }`}
                                  style={
                                    activePalette.rarity === 'ultra_legendary'
                                      ? undefined
                                      : {
                                          borderColor: activePalette.previewAccentCss,
                                          color:
                                            effectiveArmorySkinId === 'wrap_factory_slate'
                                              ? '#e2e8f0'
                                              : activePalette.previewAccentCss,
                                        }
                                  }
                                >
                                  {activePalette.rarity === 'ultra_legendary'
                                    ? '✦ ULTRA:'
                                    : activePalette.animated
                                    ? '⚡ ANIM:'
                                    : 'FINISH:'}{' '}
                                  {activeSkin?.name || 'Factory Remastered'}
                                </span>
                              </div>

                              {/* Subtle Prev / Next Stepper Pills + Unlock / Preview All 92 Ultra Legendaries Quick Action */}
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  data-testid="armory-prev-weapon-btn"
                                  onClick={() => cycleArmoryWeapon(-1)}
                                  aria-label="Previous weapon in Armory"
                                  className="min-h-[20px] sm:min-h-[26px] px-1.5 sm:px-2 py-0.5 rounded bg-black/65 hover:bg-black/85 border border-white/20 font-mono font-bold text-[9px] sm:text-[11px] text-slate-200 hover:text-[#facc15] cursor-pointer"
                                >
                                  &lt; Prev
                                </button>
                                <button
                                  type="button"
                                  data-testid="armory-next-weapon-btn"
                                  onClick={() => cycleArmoryWeapon(1)}
                                  aria-label="Next weapon in Armory"
                                  className="min-h-[20px] sm:min-h-[26px] px-1.5 sm:px-2 py-0.5 rounded bg-black/65 hover:bg-black/85 border border-white/20 font-mono font-bold text-[9px] sm:text-[11px] text-slate-200 hover:text-[#facc15] cursor-pointer"
                                >
                                  Next &gt;
                                </button>
                                {(accountInfo.isOwner || accountInfo.isCreator) && (
                                  <button
                                    type="button"
                                    data-testid="armory-unlock-all-ultra-btn"
                                    onClick={() => {
                                      AudioManager.playUiConfirm();
                                      onUnlockAllUltraLegendaries?.();
                                      const ultraId = getUltraLegendarySkinForWeapon(armoryWeaponId);
                                      if (ultraId) {
                                        setArmoryPreviewSkinId(ultraId);
                                      } else {
                                        setArmoryPreviewWeaponId('assault_rifle');
                                        setArmoryPreviewSkinId('ultra_m416_sovereign_plasma');
                                      }
                                    }}
                                    className="min-h-[20px] sm:min-h-[26px] px-1.5 sm:px-2 py-0.5 rounded-[2px] border border-[#00F0FF] bg-gradient-to-r from-[#f59e0b]/30 via-[#00f0ff]/30 to-[#facc15]/30 hover:brightness-110 font-display font-bold text-[9px] sm:text-[11px] text-[#FFD600] tracking-wider uppercase cursor-pointer shadow-[0_0_12px_rgba(0,240,255,0.35)]"
                                  >
                                    ⚡ UNLOCK ALL 92 ULTRA
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Top-Right Preview Mode Selector (WEAPON STAND vs HOLD ON OPERATOR) + Search Toggle */}
                            <div className="shrink-0 flex items-center gap-1.5">
                              <div
                                role="group"
                                aria-label="Armory 3D Preview Mode"
                                className="flex items-center rounded-[2px] border border-white/25 bg-black/70 p-0.5"
                              >
                                <button
                                  type="button"
                                  data-testid="armory-mode-weapon-stand"
                                  title="Inspect weapon isolated on the 3D Armory Stand"
                                  onClick={() => {
                                    AudioManager.playUiClick();
                                    setArmoryPreviewMode('stand');
                                  }}
                                  className={`px-2 sm:px-2.5 py-1 rounded-[1px] font-display font-bold text-[9px] sm:text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                                    armoryPreviewMode === 'stand'
                                      ? 'bg-[#facc15] text-slate-950 shadow-[0_0_10px_rgba(250,204,21,0.4)]'
                                      : 'text-slate-300 hover:text-white'
                                  }`}
                                >
                                  WEAPON STAND
                                </button>
                                <button
                                  type="button"
                                  data-testid="armory-mode-hold-operator"
                                  title="Preview your active Operator holding this exact weapon & skin (Does not equip automatically)"
                                  onClick={() => {
                                    AudioManager.playUiClick();
                                    setArmoryPreviewMode('operator');
                                  }}
                                  className={`px-2 sm:px-2.5 py-1 rounded-[1px] font-display font-bold text-[9px] sm:text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                                    armoryPreviewMode === 'operator'
                                      ? 'bg-[#00F0FF] text-slate-950 shadow-[0_0_12px_rgba(0,240,255,0.45)]'
                                      : 'text-slate-300 hover:text-white'
                                  }`}
                                >
                                  HOLD ON OPERATOR
                                </button>
                              </div>

                              <button
                                type="button"
                                data-testid="armory-search-toggle-btn"
                                title="Search & Sort All 92 Weapons"
                                onClick={() => {
                                  AudioManager.playUiClick();
                                  setArmoryFilterOpen((prev) => !prev);
                                }}
                                className={`w-7 h-7 sm:w-8 sm:h-8 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                                  armoryFilterOpen || armorySearchQuery.trim().length > 0
                                    ? 'bg-[#facc15] text-slate-950 border-[#facc15]'
                                    : 'bg-black/55 text-white/90 border-white/25 hover:text-white hover:border-white/50'
                                }`}
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.2"
                                >
                                  <circle cx="11" cy="11" r="7" />
                                  <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
                                </svg>
                              </button>
                            </div>
                          </div>

                          {/* DEDICATED LARGE 3D WEAPON / OPERATOR-HOLDING SHOWCASE STAGE (Fills all remaining height & width of Column 3) */}
                          <div className="relative flex-1 min-h-[150px] w-full overflow-hidden z-0">
                            {(() => {
                              const equippedOpId =
                                profile.equipped?.character_skin || 'char_vanguard_default';
                              const activePreviewOpId = armoryPreviewOperatorId || equippedOpId;
                              const activePreviewOpName = (
                                COSMETIC_CATALOG.find((c) => c.id === activePreviewOpId)?.name ||
                                'VANGUARD MK-IX AEGIS'
                              ).toUpperCase();
                              const operatorSwitchChoices: Array<{ id: string; label: string }> = [
                                { id: 'char_vanguard_default', label: 'VANGUARD' },
                                { id: 'char_kuro_oni_omega', label: 'KURO-ONI' },
                              ];
                              if (
                                equippedOpId !== 'char_vanguard_default' &&
                                equippedOpId !== 'char_kuro_oni_omega'
                              ) {
                                const eqName =
                                  COSMETIC_CATALOG.find((c) => c.id === equippedOpId)?.name ||
                                  'EQUIPPED';
                                operatorSwitchChoices.push({
                                  id: equippedOpId,
                                  label: eqName.split(' ')[0].toUpperCase(),
                                });
                              }

                              return (
                                <>
                                  <WeaponPreview3D
                                    weaponId={armoryWeaponId}
                                    className="w-full h-full border-0 rounded-none"
                                    skinId={effectiveArmorySkinId}
                                    skinAccentHex={activeSkin?.accentHex}
                                    showroom={true}
                                    showCallouts={armoryPreviewMode === 'stand'}
                                    previewSubject={
                                      armoryPreviewMode === 'operator' ? 'character' : 'weapon'
                                    }
                                    characterSkinId={activePreviewOpId}
                                    holdWeaponByDefault={armoryPreviewMode === 'operator'}
                                  />
                                  {armoryPreviewMode === 'operator' && (
                                    <div
                                      data-testid="armory-operator-hold-banner"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onTouchStart={(e) => e.stopPropagation()}
                                      className="absolute bottom-2 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
                                    >
                                      <div className="flex items-center gap-2 px-2.5 py-1 rounded-[2px] bg-black/80 border border-[#00F0FF]/50 text-[10px] font-mono text-cyan-200">
                                        <span className="text-[#00F0FF] font-bold">
                                          HOLD ON OPERATOR:
                                        </span>
                                        <span>
                                          {activePreviewOpName} ·{' '}
                                          {armoryWeaponDef.name.toUpperCase()} ·{' '}
                                          {(activeSkin?.name || 'FACTORY').toUpperCase()} (PREVIEW
                                          ONLY)
                                        </span>
                                      </div>

                                      <div
                                        role="group"
                                        aria-label="Preview Operator Switcher"
                                        className="pointer-events-auto flex items-center gap-1 rounded-[2px] bg-black/80 border border-white/20 p-0.5"
                                      >
                                        <span className="px-1.5 text-[9px] font-mono uppercase tracking-wider text-slate-400">
                                          OPERATOR:
                                        </span>
                                        {operatorSwitchChoices.map((op) => {
                                          const isSelected = activePreviewOpId === op.id;
                                          return (
                                            <button
                                              key={op.id}
                                              type="button"
                                              data-testid={`armory-preview-op-${op.id}`}
                                              title={`Preview ${op.label} holding this weapon (Does not change equipped operator)`}
                                              onClick={() => {
                                                AudioManager.playUiClick();
                                                setArmoryPreviewOperatorId(op.id);
                                              }}
                                              className={`px-2 py-0.5 rounded-[1px] font-display font-bold text-[9px] sm:text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                                                isSelected
                                                  ? 'bg-[#00F0FF] text-slate-950'
                                                  : 'text-slate-300 hover:text-white hover:bg-white/10'
                                              }`}
                                            >
                                              {op.label}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                          </div>

                          {/* DEDICATED NON-OVERLAPPING BOTTOM DECK: STATS + EQUIP ACTIONS + SKIN CAROUSEL */}
                          <div
                            onPointerDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                            className={`shrink-0 relative ${
                              armorySlotModalOpen ? 'z-50' : 'z-10'
                            } bg-[#0d0a18]/98 border-t border-white/15 ${
                              isMobileViewport
                                ? 'px-2 py-1 space-y-1'
                                : 'px-2.5 sm:px-4 py-1.5 sm:py-2 space-y-1.5 sm:space-y-2'
                            }`}
                            style={{ touchAction: 'pan-y' }}
                          >
                            {/* ROW 1: STAT BARS ON LEFT + SLOT PILLS & "EQUIP WEAPON" / "EQUIP SKIN" ON RIGHT */}
                            <div
                              className={`flex ${
                                isMobileViewport
                                  ? 'flex-row items-center justify-between gap-1.5'
                                  : 'flex-col sm:flex-row sm:items-end justify-between gap-1.5 sm:gap-4'
                              }`}
                            >
                              {/* Lower-Left Stat Progress Bars */}
                              <div
                                data-testid="armory-stats-grid"
                                className={`${
                                  isMobileViewport
                                    ? 'flex-1 min-w-0 grid grid-cols-4 gap-x-2 gap-y-0.5 p-1'
                                    : 'w-full sm:w-[360px] lg:w-[430px] grid grid-cols-2 gap-x-3 sm:gap-x-4 gap-y-1 p-1.5 sm:p-2'
                                } bg-black/55 rounded border border-white/10`}
                              >
                                {(isMobileViewport ? showroomStats.slice(0, 4) : showroomStats).map(
                                  (stat) => (
                                    <div
                                      key={stat.id}
                                      data-testid={`armory-stat-${stat.id}`}
                                      className="flex flex-col gap-0.5 min-w-0"
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span
                                          className={`font-display ${
                                            isMobileViewport
                                              ? 'text-[9px]'
                                              : 'text-[10px] sm:text-[11px] lg:text-[13px]'
                                          } text-slate-100 font-bold tracking-wide leading-tight truncate`}
                                        >
                                          {stat.label}
                                        </span>
                                        <span className="sr-only">{stat.valueText}</span>
                                      </div>
                                      <div className="w-full h-[4px] sm:h-[5px] bg-[#2a2438]/95 rounded-[1px] overflow-hidden border border-white/15">
                                        <div
                                          className="h-full bg-white rounded-[1px] transition-all duration-200"
                                          style={{ width: `${stat.pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  )
                                )}
                              </div>

                              {/* Lower-Right Framed "EQUIP WEAPON" + "EQUIP SKIN" + Compact Slot Selector */}
                              <div
                                className={`flex ${
                                  isMobileViewport
                                    ? 'flex-row items-center gap-1'
                                    : 'flex-wrap sm:flex-col items-center sm:items-end justify-between sm:justify-end gap-2'
                                } shrink-0`}
                              >
                                {/* Quick 4-Slot Assignment Selector Pills */}
                                <div className="flex items-center gap-1">
                                  {[0, 1, 2, 3].map((sIdx) => {
                                    const isAlreadyInSlot =
                                      activePreset.slots[sIdx] === armoryWeaponId;
                                    return (
                                      <button
                                        key={`equip-slot-${sIdx}`}
                                        type="button"
                                        data-testid={`armory-equip-slot-${sIdx + 1}`}
                                        onClick={() =>
                                          assignWeaponToActivePresetSlot(sIdx, armoryWeaponId)
                                        }
                                        className={`${
                                          isMobileViewport
                                            ? 'min-h-[26px] px-1.5 py-0.5 text-[10px]'
                                            : 'min-h-[30px] px-2.5 py-0.5 text-[12px] sm:text-[13px]'
                                        } rounded-[2px] border font-display font-bold uppercase transition-colors cursor-pointer ${
                                          isAlreadyInSlot
                                            ? 'bg-[#facc15] text-slate-950 border-[#facc15]'
                                            : 'bg-black/75 text-slate-200 border-white/25 hover:border-white/50 hover:text-white'
                                        }`}
                                      >
                                        S{sIdx + 1}
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  {/* Explicit EQUIP WEAPON Button opening 4-Slot Loadout Assignment Modal */}
                                  <button
                                    type="button"
                                    data-testid="armory-equip-weapon-btn"
                                    onClick={() => {
                                      AudioManager.playUiClick();
                                      setArmorySlotModalOpen(true);
                                    }}
                                    className={`${
                                      isMobileViewport
                                        ? 'min-h-[28px] h-[28px] px-2.5 text-[11px]'
                                        : 'min-w-[126px] sm:min-w-[144px] min-h-[38px] sm:min-h-[42px] h-[38px] sm:h-[42px] px-3 sm:px-4 text-[13px] sm:text-[14px]'
                                    } rounded-[2px] border font-display font-bold tracking-wider uppercase flex items-center justify-center transition-all cursor-pointer shadow-lg whitespace-nowrap ${
                                      equippedSlotIndex !== -1
                                        ? 'bg-[#facc15] text-slate-950 border-[#facc15]'
                                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-300'
                                    }`}
                                  >
                                    {equippedSlotIndex !== -1
                                      ? `SLOT ${equippedSlotIndex + 1} · CHANGE`
                                      : 'EQUIP WEAPON'}
                                  </button>

                                  {/* Framed Metallic / Golden Action Button: Equips skin/weapon or previews animated skin */}
                                  <button
                                    type="button"
                                    data-testid="armory-weapon-status-badge"
                                    onClick={() => {
                                      AudioManager.playUiConfirm();
                                      if (!isPreviewSkinUnlocked && activeSkin) {
                                        if (activeSkin.rarity === 'ultra_legendary') {
                                          return;
                                        }
                                        if (onPurchaseWithCurrency) {
                                          onPurchaseWithCurrency(
                                            activeSkin.id,
                                            'coins',
                                            armoryWeaponId
                                          );
                                        } else {
                                          onUnlockOrEquipCosmetic(activeSkin.id);
                                        }
                                        return;
                                      }
                                      if (onEquipSkinForWeapon) {
                                        onEquipSkinForWeapon(armoryWeaponId, effectiveArmorySkinId);
                                      } else {
                                        onUnlockOrEquipCosmetic(effectiveArmorySkinId);
                                      }
                                      if (equippedSlotIndex === -1) {
                                        setArmorySlotModalOpen(true);
                                      }
                                    }}
                                    className={`${
                                      isMobileViewport
                                        ? 'min-h-[28px] h-[28px] px-2.5 text-[11px]'
                                        : 'min-w-[132px] sm:min-w-[152px] min-h-[38px] sm:min-h-[42px] h-[38px] sm:h-[42px] px-3 sm:px-4 text-[13px] sm:text-[14px]'
                                    } rounded-[2px] border font-display font-bold tracking-wider uppercase flex items-center justify-center transition-all cursor-pointer shadow-lg whitespace-nowrap ${
                                      !isPreviewSkinUnlocked
                                        ? activeSkin?.rarity === 'ultra_legendary'
                                          ? 'bg-cyan-500/20 text-[#00F0FF] border-[#00F0FF]'
                                          : 'bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#09070f] border-[#facc15]'
                                        : isPreviewSkinEquipped && equippedSlotIndex !== -1
                                        ? 'bg-[#35323f]/90 hover:bg-[#433f50] border-white/30 text-slate-200'
                                        : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-300'
                                    }`}
                                  >
                                    {!isPreviewSkinUnlocked && activeSkin
                                      ? activeSkin.rarity === 'ultra_legendary'
                                        ? '👁️ PREVIEW'
                                        : `UNLOCK (N ${activeSkin.creditCost})`
                                      : isPreviewSkinEquipped && equippedSlotIndex !== -1
                                      ? 'EQUIPPED'
                                      : 'EQUIP SKIN'}
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* 4-Slot Loadout Assignment Modal */}
                            {armorySlotModalOpen && (
                              <div
                                data-testid="armory-slot-picker-modal"
                                className="pointer-events-auto fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
                              >
                                <div className="w-full max-w-md bg-[#120e1e] border-2 border-[#facc15] rounded-lg p-5 shadow-2xl space-y-4">
                                  <div className="flex items-center justify-between border-b border-white/15 pb-3">
                                    <div>
                                      <h4 className="font-display font-bold text-lg text-[#facc15] uppercase tracking-wider">
                                        Assign {armoryWeaponDef.name} to Loadout Slot
                                      </h4>
                                      <p className="font-mono text-xs text-slate-300">
                                        Select which of your 4 active loadout slots will carry this weapon.
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      data-testid="armory-slot-modal-close"
                                      onClick={() => setArmorySlotModalOpen(false)}
                                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 font-mono text-xs text-white cursor-pointer"
                                    >
                                      ESC
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2.5">
                                    {[0, 1, 2, 3].map((sIdx) => {
                                      const slotWId = activePreset.slots[sIdx];
                                      const slotW = WEAPONS[slotWId];
                                      const isCurrent = slotWId === armoryWeaponId;
                                      return (
                                        <button
                                          key={`modal-slot-${sIdx}`}
                                          type="button"
                                          data-testid={`armory-modal-slot-${sIdx + 1}`}
                                          onClick={() => {
                                            assignWeaponToActivePresetSlot(sIdx, armoryWeaponId);
                                            setArmorySlotModalOpen(false);
                                          }}
                                          className={`p-3 rounded border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                                            isCurrent
                                              ? 'border-2 border-[#facc15] bg-[#facc15]/15 text-white'
                                              : 'border-white/20 bg-black/60 hover:border-cyan-400 text-slate-200'
                                          }`}
                                        >
                                          <span className="font-mono text-[11px] text-[#facc15] font-bold uppercase">
                                            SLOT {sIdx + 1} (KEY {sIdx + 1})
                                          </span>
                                          <span className="font-display font-bold text-sm text-white truncate">
                                            {slotW?.name || slotWId}
                                          </span>
                                          <span className="font-mono text-[10px] text-slate-400">
                                            {isCurrent
                                              ? 'CURRENTLY ASSIGNED'
                                              : equippedSlotIndex !== -1
                                              ? `SWAP WITH SLOT ${equippedSlotIndex + 1}`
                                              : `REPLACE ${slotW?.name || slotWId}`}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* BOTTOM HORIZONTAL SKIN & ACTION CAROUSEL: [Gunsmith] + [Factory Original] + [Scrollable Multi-Color Animated Skins] + [🛒 OBTAIN >>] */}
                            <div
                              data-testid="armory-skin-carousel"
                              className="w-full flex items-stretch gap-1.5 sm:gap-2 pt-0.5"
                            >
                              {/* Card 1: Glowing Ice-Blue "Gunsmith" Card */}
                              <button
                                type="button"
                                data-testid="armory-open-workshop-btn"
                                onClick={() => {
                                  AudioManager.playUiConfirm();
                                  onSelectWeapon(armoryWeaponId);
                                  setActivePanel('workshop');
                                }}
                                className={`relative ${
                                  isMobileViewport
                                    ? 'w-[72px] h-[36px] p-1'
                                    : 'w-[96px] sm:w-[108px] lg:w-[122px] h-[56px] lg:h-[64px] p-1.5'
                                } shrink-0 rounded-[2px] border-2 border-[#7dd3fc] bg-gradient-to-b from-[#38bdf8]/35 via-[#1e3a8a]/55 to-[#7dd3fc]/40 shadow-[0_0_15px_rgba(125,211,252,0.35)] hover:brightness-110 flex flex-col items-center justify-between cursor-pointer overflow-hidden`}
                              >
                                <div className="flex-1 w-full flex items-center justify-center">
                                  <WeaponSilhouetteIcon
                                    weaponId={armoryWeaponId}
                                    variant="blueprint"
                                    className={
                                      isMobileViewport
                                        ? 'w-12 h-4 opacity-90'
                                        : 'w-18 h-6 lg:w-24 lg:h-8 opacity-90'
                                    }
                                  />
                                </div>
                                <span
                                  className={`font-display font-bold ${
                                    isMobileViewport ? 'text-[10px]' : 'text-[12px] sm:text-[13px]'
                                  } text-white drop-shadow leading-none truncate max-w-full`}
                                >
                                  Gunsmith
                                </span>
                              </button>

                              {/* Card 2: Factory Remastered Original Finish Card */}
                              {(() => {
                                const isFactorySelected =
                                  effectiveArmorySkinId === 'wrap_factory_slate';
                                return (
                                  <button
                                    key="skin-factory-default"
                                    type="button"
                                    data-testid="armory-skin-wrap_factory_slate"
                                    title="Factory Remastered (Keep Original Custom Gun Finish)"
                                    onClick={() => {
                                      AudioManager.playUiConfirm();
                                      setArmoryPreviewSkinId('wrap_factory_slate');
                                      if (onEquipSkinForWeapon) {
                                        onEquipSkinForWeapon(armoryWeaponId, 'wrap_factory_slate');
                                      } else {
                                        onUnlockOrEquipCosmetic('wrap_factory_slate');
                                      }
                                    }}
                                    className={`relative ${
                                      isMobileViewport
                                        ? 'w-[76px] h-[36px] p-1'
                                        : 'w-[100px] sm:w-[114px] lg:w-[128px] h-[56px] lg:h-[64px] p-1.5'
                                    } shrink-0 rounded-[2px] border transition-all flex flex-col items-center justify-between cursor-pointer overflow-hidden ${
                                      isFactorySelected
                                        ? 'border-2 border-[#facc15] bg-[#161321]/95 shadow-[0_0_12px_rgba(250,204,21,0.3)]'
                                        : 'border-white/15 bg-[#120f1d]/90 hover:border-white/35'
                                    }`}
                                  >
                                    {!isMobileViewport && (
                                      <span className="font-mono text-[9px] text-slate-300 uppercase tracking-wider leading-none self-start">
                                        ORIGINAL
                                      </span>
                                    )}
                                    <WeaponSilhouetteIcon
                                      weaponId={armoryWeaponId}
                                      variant="default"
                                      className={
                                        isMobileViewport
                                          ? 'w-14 h-4'
                                          : 'w-18 h-5 lg:w-24 lg:h-7'
                                      }
                                    />
                                    <span
                                      className={`font-display font-bold ${
                                        isMobileViewport ? 'text-[9px]' : 'text-[11px] sm:text-[12px]'
                                      } text-white uppercase leading-none truncate max-w-full`}
                                    >
                                      FACTORY
                                    </span>
                                    {isFactorySelected && (
                                      <div
                                        className="absolute bottom-0 right-0 w-3 h-3 bg-[#facc15]"
                                        style={{
                                          clipPath: 'polygon(100% 0, 100% 100%, 0 100%)',
                                        }}
                                      />
                                    )}
                                  </button>
                                );
                              })()}

                              {/* Middle Scrollable Strip: Ultra Legendary 3D Animated Skins + Universal Animated Skins */}
                              <div className="flex-1 min-w-0 flex items-stretch gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
                                {weaponSkins.map((skin) => {
                                  const isSkinSelected = effectiveArmorySkinId === skin.id;
                                  const isUnlocked = profile.unlockedCosmetics.includes(skin.id);
                                  const pal = getWeaponSkinPalette(skin.id);
                                  const isUltra = skin.rarity === 'ultra_legendary';
                                  return (
                                    <button
                                      key={skin.id}
                                      type="button"
                                      data-testid={`armory-skin-${skin.id}`}
                                      title={`${skin.name} — ${skin.description}`}
                                      onClick={() => {
                                        AudioManager.playUiConfirm();
                                        setArmoryPreviewSkinId(skin.id);
                                        if (isUnlocked) {
                                          if (onEquipSkinForWeapon) {
                                            onEquipSkinForWeapon(armoryWeaponId, skin.id);
                                          } else {
                                            onUnlockOrEquipCosmetic(skin.id);
                                          }
                                        }
                                      }}
                                      className={`relative ${
                                        isMobileViewport
                                          ? 'w-[92px] h-[36px] p-1'
                                          : 'w-[124px] lg:w-[144px] h-[56px] lg:h-[64px] p-1.5'
                                      } shrink-0 rounded-[2px] border transition-all flex flex-col items-center justify-between cursor-pointer overflow-hidden ${
                                        isSkinSelected
                                          ? 'border-2 border-[#00F0FF] bg-gradient-to-b from-[#2b1f3d]/95 via-[#162238]/95 to-[#2e2319]/95 shadow-[0_0_16px_rgba(0,240,255,0.45)]'
                                          : isUltra
                                          ? 'border border-[#00F0FF]/70 bg-gradient-to-r from-[#f59e0b]/15 via-[#00f0ff]/15 to-[#facc15]/15 hover:border-[#FFD600]'
                                          : 'border-white/15 bg-[#120f1d]/90 hover:border-white/40'
                                      }`}
                                    >
                                      {/* Top Row: Ultra Legendary / Animated Badge + Owned/Price Status */}
                                      <div className="w-full flex items-center justify-between gap-1 text-[8px] sm:text-[9px] font-mono leading-none">
                                        <span
                                          className={`font-bold uppercase truncate ${
                                            isUltra ? 'text-[#00F0FF]' : ''
                                          }`}
                                          style={isUltra ? undefined : { color: pal.previewAccentCss }}
                                        >
                                          {isUltra
                                            ? `✦ ${skin.targetWeaponLabel || 'ULTRA'}`
                                            : pal.animated
                                            ? '⚡ ANIM'
                                            : 'SKIN'}
                                        </span>
                                        <span
                                          className={
                                            isUnlocked
                                              ? 'text-emerald-400 font-bold'
                                              : 'text-amber-300 font-bold'
                                          }
                                        >
                                          {isUnlocked ? 'OWNED' : isUltra ? 'PREVIEW' : `${skin.creditCost}N`}
                                        </span>
                                      </div>

                                      {/* Distinct 3-Color Weapon Silhouette */}
                                      {!isMobileViewport && (
                                        <WeaponSilhouetteIcon
                                          weaponId={skin.targetWeaponId || selectedWeapon}
                                          variant="custom"
                                          accentColorOverride={pal.previewAccentCss}
                                          secondaryColorOverride={pal.previewSecondaryCss}
                                          bodyColorOverride={pal.previewPrimaryCss}
                                          className="w-18 h-5 lg:w-24 lg:h-7"
                                        />
                                      )}

                                      {/* Bottom Skin Short Name */}
                                      <span
                                        className={`font-display font-bold ${
                                          isMobileViewport ? 'text-[9px]' : 'text-[11px] lg:text-[12px]'
                                        } text-white uppercase leading-none truncate max-w-full`}
                                      >
                                        {pal.shortLabel}
                                      </span>

                                      {/* Diagonal Corner Accent */}
                                      <div
                                        className="absolute bottom-0 right-0 w-2.5 h-2.5"
                                        style={{
                                          backgroundColor: isSkinSelected
                                            ? '#00F0FF'
                                            : pal.previewAccentCss,
                                          clipPath: 'polygon(100% 0, 100% 100%, 0 100%)',
                                        }}
                                      />
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Right Card: Dark Framed Golden-Yellow "🛒 OBTAIN >>" Marketplace Action Card */}
                              <button
                                type="button"
                                data-testid="armory-open-marketplace-btn"
                                onClick={() => {
                                  AudioManager.playUiConfirm();
                                  setMarketplaceTab('weapon_skin');
                                  setActivePanel('marketplace');
                                }}
                                className={`relative ${
                                  isMobileViewport
                                    ? 'w-[76px] h-[36px] px-1.5 gap-1'
                                    : 'w-[108px] sm:w-[118px] lg:w-[136px] h-[56px] lg:h-[64px] px-2 gap-1.5'
                                } shrink-0 rounded-[2px] border border-[#facc15]/50 hover:border-[#facc15] bg-gradient-to-b from-[#1e172e]/95 to-[#120f1d]/95 flex items-center justify-center cursor-pointer transition-colors overflow-hidden shadow-md`}
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  className={
                                    isMobileViewport
                                      ? 'w-3 h-3 text-[#facc15] shrink-0'
                                      : 'w-4 h-4 text-[#facc15] shrink-0'
                                  }
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                >
                                  <circle cx="9" cy="20" r="1.5" fill="currentColor" />
                                  <circle cx="17" cy="20" r="1.5" fill="currentColor" />
                                  <path
                                    d="M3 4h2l2.4 11.2a1 1 0 001 .8h9.2a1 1 0 001-.8L20 7H6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                                <span
                                  className={`font-display font-bold ${
                                    isMobileViewport ? 'text-[10px]' : 'text-[13px] sm:text-[14px]'
                                  } text-[#facc15] tracking-wider uppercase underline underline-offset-4 truncate`}
                                >
                                  OBTAIN &gt;&gt;
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

              {/* SCREEN: DEDICATED 3D WEAPON FINISH & HARDWARE WORKSHOP (Mobile-First on Mobile Viewports; Preserved Desktop Layout on Desktop) */}
              {activePanel === 'workshop' &&
                (isMobileViewport ? (
                  <MobileGunsmith
                    profile={profile}
                    selectedWeapon={selectedWeapon}
                    onSelectWeapon={onSelectWeapon}
                    activePresetSlots={activePreset.slots}
                    onAssignWeaponToSlot={assignWeaponToActivePresetSlot}
                    onEquipSkinForWeapon={onEquipSkinForWeapon}
                    onPurchaseWithCurrency={onPurchaseWithCurrency}
                    onUnlockOrEquipCosmetic={onUnlockOrEquipCosmetic}
                    onUnlockAllUltraLegendaries={onUnlockAllUltraLegendaries}
                    onOpenArmory={() => setActivePanel('armory')}
                    onOpenMarketplace={() => setActivePanel('marketplace')}
                    onStartTraining={onStartTraining}
                    isDeveloperAccess={
                      devUltraAccess ||
                      accountInfo.isOwner ||
                      accountInfo.isCreator ||
                      accountInfo.role === 'owner' ||
                      accountInfo.accountType === 'owner' ||
                      Boolean(profile.entitlements?.fullInventoryUnlock)
                    }
                    viewportWidth={viewportSize.w}
                    viewportHeight={viewportSize.h}
                    isLandscape={isMobileLandscape}
                  />
                ) : (
                <div
                  className="flex-1 min-h-0 w-full h-full flex flex-col-reverse sm:flex-row overflow-hidden text-sm bg-[#0d0a16]"
                  data-testid="workshop-3d-page"
                >
                  {/* 45% LEFT (Desktop & Landscape) / BOTTOM (Portrait) SCROLLABLE PANEL: 3D Animated & Remastered Finishes + Verified 3D Rig Subassemblies */}
                  <div
                    className={`${
                      isMobileViewport && mobileViewFocus === 'preview'
                        ? 'hidden'
                        : isMobileViewport && mobileViewFocus === 'catalogue'
                        ? 'w-full flex-1 h-full'
                        : 'w-full sm:w-[46%] lg:w-[45%] flex-1 sm:h-full'
                    } min-h-0 overflow-y-auto p-2.5 sm:p-3.5 space-y-3 border-r-0 sm:border-r border-white/10 bg-[#110d1e]`}
                  >
                    <div className="p-3 sm:p-3.5 rounded-[2px] bg-[#13172B]/90 border border-white/15 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display font-bold text-[15px] text-[#FFD600] uppercase tracking-wider">
                          3D ULTRA LEGENDARY &amp; ANIMATED FINISHES
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid="workshop-unlock-all-ultra-btn"
                            onClick={() => {
                              AudioManager.playUiConfirm();
                              onUnlockAllUltraLegendaries?.();
                            }}
                            className="px-2.5 py-1 rounded-[2px] border border-[#00F0FF] bg-gradient-to-r from-[#f59e0b]/25 via-[#00f0ff]/25 to-[#facc15]/25 font-display font-bold text-[12px] text-[#FFD600] uppercase cursor-pointer"
                          >
                            ⚡ Unlock All 92 Ultra Legendaries
                          </button>
                          <button
                            type="button"
                            onClick={() => setActivePanel('marketplace')}
                            className="text-[12px] font-mono font-bold text-[#00F0FF] hover:underline cursor-pointer"
                          >
                            Open Marketplace →
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5 lg:max-h-[380px] lg:overflow-y-auto pr-1">
                        {COSMETIC_CATALOG.filter(
                          (c) =>
                            c.category === 'weapon_skin' &&
                            isActiveCatalogueCosmetic(c) &&
                            ProgressionManager.isSkinCompatibleWithWeapon(c.id, selectedWeapon)
                        ).map((item) => {
                          const isUnlocked = profile.unlockedCosmetics.includes(item.id);
                          const isEquipped =
                            ProgressionManager.getEffectiveSkinForWeapon(
                              profile,
                              selectedWeapon
                            ) === item.id;
                          const pal = getWeaponSkinPalette(item.id);
                          const isUltra = item.rarity === 'ultra_legendary';
                          return (
                            <div
                              key={item.id}
                              data-testid={`workshop-skin-${item.id}`}
                              onClick={() => {
                                AudioManager.playUiClick();
                                if (isUnlocked && onEquipSkinForWeapon) {
                                  onEquipSkinForWeapon(selectedWeapon, item.id);
                                }
                              }}
                              className={`p-3 rounded-[2px] border flex items-center justify-between gap-2.5 cursor-pointer transition-all ${
                                isEquipped
                                  ? 'bg-[#1c1632] border-2 border-[#FFD600] shadow-[0_0_12px_rgba(255,214,0,0.2)]'
                                  : isUltra
                                  ? 'bg-gradient-to-r from-[#1c1632]/95 via-[#0f2238]/90 to-[#1c1632]/95 border border-[#00F0FF]/70 hover:border-[#FFD600]'
                                  : 'bg-[#0B0D19]/90 border-white/15 hover:border-white/30'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {isUltra && (
                                    <span className="px-2 py-0.5 rounded-[2px] border border-[#00F0FF] bg-gradient-to-r from-[#f59e0b]/30 via-[#00f0ff]/30 to-[#facc15]/30 font-mono text-[10px] font-bold text-[#FFD600] uppercase tracking-wider">
                                      ✦ ULTRA LEGENDARY · {item.targetWeaponLabel}
                                    </span>
                                  )}
                                  <span
                                    className="w-4 h-4 rounded-xs border border-white/30 shrink-0"
                                    style={{ backgroundColor: pal.previewPrimaryCss }}
                                  />
                                  <span
                                    className="w-4 h-4 rounded-xs border border-white/30 shrink-0"
                                    style={{ backgroundColor: pal.previewSecondaryCss }}
                                  />
                                  <span
                                    className="w-4 h-4 rounded-xs border border-white/30 shrink-0"
                                    style={{ backgroundColor: pal.previewAccentCss }}
                                  />
                                  <span className="font-display font-bold text-[15px] text-white truncate">
                                    {item.name}
                                  </span>
                                </div>
                                <p className="text-[13px] text-slate-300 mt-1 leading-snug line-clamp-2">
                                  {item.description}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  AudioManager.playUiConfirm();
                                  if (isUnlocked && onEquipSkinForWeapon) {
                                    onEquipSkinForWeapon(selectedWeapon, item.id);
                                  } else if (onPurchaseWithCurrency) {
                                    onPurchaseWithCurrency(item.id, 'coins', selectedWeapon);
                                  } else {
                                    onUnlockOrEquipCosmetic(item.id);
                                  }
                                }}
                                className={`min-h-[42px] h-[42px] px-3.5 rounded-[2px] font-display font-bold text-[14px] uppercase shrink-0 cursor-pointer flex items-center justify-center ${
                                  isEquipped
                                    ? 'bg-[#FFD600] text-slate-950'
                                    : isUnlocked
                                    ? 'bg-[#0B0D19] hover:bg-slate-800 text-[#00F0FF] border border-[#00F0FF]/50'
                                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                }`}
                              >
                                {isEquipped
                                  ? 'APPLIED'
                                  : isUnlocked
                                  ? 'APPLY FINISH'
                                  : `UNLOCK (${item.creditCost} N)`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-3 sm:p-3.5 rounded-[2px] bg-[#13172B]/90 border border-white/15 space-y-2">
                      <span className="font-display font-bold text-[14px] text-slate-200 uppercase tracking-wider block">
                        VERIFIED 3D RIG SUBASSEMBLIES ({equippedWeapon.shortCode})
                      </span>
                      <div className="grid grid-cols-2 gap-2 font-mono text-[12px]">
                        {[
                          ['RECEIVER', 'Upper & Lower Receiver'],
                          ['BARREL_ASSEMBLY', 'Barrel, Muzzle & Shroud'],
                          ['OPTIC / SIGHT_PICTURE', 'Flush Rail & Reticle'],
                          ['MAGAZINE', 'Detachable Feed System'],
                          ['BOLT OR PUMP', 'Reciprocating Action'],
                          ['STOCK ASSEMBLY', 'Buttstock & Cheek Riser'],
                        ].map(([node, desc]) => (
                          <div
                            key={node}
                            className="p-2.5 rounded-[2px] bg-[#0B0D19]/90 border border-white/10"
                          >
                            <span className="text-emerald-400 font-bold text-[12px] block">
                              ✓ {node}
                            </span>
                            <span className="text-slate-300 text-[11px]">{desc}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 55% RIGHT (Desktop & Landscape) / TOP (Portrait) STICKY 3D STAGE: Weapon Selector Pills at Top + Full-Bleed 3D Rifle Stage + Bottom Telemetry & Action Bar */}
                  <div
                    className={`${
                      isMobileViewport && mobileViewFocus === 'catalogue'
                        ? 'hidden'
                        : isMobileViewport && mobileViewFocus === 'preview'
                        ? 'w-full flex-1 h-full'
                        : 'w-full sm:w-[54%] lg:w-[55%] h-[36%] min-h-[185px] max-h-[245px] sm:max-h-none sm:h-full'
                    } shrink-0 flex flex-col justify-between bg-[#0B0D19] relative overflow-hidden border-b sm:border-b-0 border-white/15`}
                  >
                    <div className="relative flex-1 min-h-0 w-full overflow-hidden">
                      {/* Top Overlay Inside Right 3D Stage: Weapon Title + Weapon Selector Pills */}
                      <div className="absolute top-2 left-2.5 right-2.5 z-20 space-y-1.5 pointer-events-none">
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[2px] bg-black/85 border border-[#00F0FF]/50 font-display font-bold text-[12px] sm:text-[13px] text-white uppercase tracking-wider">
                          WEAPON PREVIEW:{' '}
                          <span className="text-[#FFD600]">
                            {equippedWeapon.name} ({equippedWeapon.category})
                          </span>
                        </div>

                        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 pointer-events-auto">
                          {activePreset.slots.map((slotWId, sIdx) => {
                            const slotW = WEAPONS[slotWId] || WEAPONS.assault_rifle;
                            const isActive = slotW.id === selectedWeapon;
                            return (
                              <button
                                key={`workshop-slot-${sIdx}`}
                                type="button"
                                onClick={() => {
                                  AudioManager.playUiClick();
                                  onSelectWeapon(slotW.id);
                                }}
                                className={`min-h-[28px] px-2.5 py-0.5 rounded-[2px] border font-display font-bold text-[11px] sm:text-[12px] uppercase shrink-0 cursor-pointer ${
                                  isActive
                                    ? 'bg-[#FFD600] text-[#09070f] border-[#FFD600]'
                                    : 'bg-[#13172B]/90 text-slate-200 border-white/20 hover:border-[#00F0FF]/60'
                                }`}
                              >
                                S{sIdx + 1}: {getCardShortTitle(slotW)}
                              </button>
                            );
                          })}
                          {ALL_WEAPONS_LIST.slice(0, 14).map((w) => {
                            if (activePreset.slots.includes(w.id)) return null;
                            const isSel = w.id === selectedWeapon;
                            return (
                              <button
                                key={`ws-w-${w.id}`}
                                type="button"
                                onClick={() => {
                                  AudioManager.playUiClick();
                                  onSelectWeapon(w.id);
                                }}
                                className={`min-h-[28px] px-2.5 py-0.5 rounded-[2px] border font-display font-bold text-[11px] sm:text-[12px] uppercase shrink-0 cursor-pointer ${
                                  isSel
                                    ? 'bg-[#FFD600] text-[#09070f] border-[#FFD600]'
                                    : 'bg-[#13172B]/80 text-slate-300 border-white/15 hover:border-white/40'
                                }`}
                              >
                                {getCardShortTitle(w)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <WeaponPreview3D
                        weaponId={selectedWeapon}
                        initialPreset="tactical"
                        initialAnimMode="turntable"
                        showroom={true}
                        showCallouts={true}
                        className="w-full h-full border-0 rounded-none"
                        skinId={ProgressionManager.getEffectiveSkinForWeapon(
                          profile,
                          selectedWeapon
                        )}
                        skinAccentHex={
                          COSMETIC_CATALOG.find(
                            (c) =>
                              c.id ===
                              ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)
                          )?.accentHex
                        }
                      />
                    </div>

                    {/* Sticky Bottom Telemetry & Dual Action CTA Bar */}
                    <div className="shrink-0 px-3 py-2 bg-[#13172B] border-t border-white/15 flex items-center justify-between gap-2 z-20">
                      <div className="hidden sm:flex items-center gap-4 font-mono">
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase block">
                            OPTIC SYSTEM
                          </span>
                          <span className="text-[14px] font-display font-bold text-[#00F0FF] uppercase">
                            {getWeaponOpticConfig(selectedWeapon).kind.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="h-7 w-px bg-white/15" />
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase block">
                            ADS ZOOM
                          </span>
                          <span className="text-[14px] font-display font-bold text-white">
                            {getWeaponOpticConfig(selectedWeapon).zoomFov}° FOV
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            AudioManager.playUiClick();
                            setActivePanel('armory');
                          }}
                          className="min-h-[38px] sm:min-h-[42px] h-[38px] sm:h-[42px] px-3.5 sm:px-4 rounded-[2px] bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#FFD600] hover:brightness-110 text-[#09070f] font-display font-black text-[13px] sm:text-[14px] uppercase tracking-wider cursor-pointer shadow-[0_0_16px_rgba(255,214,0,0.35)]"
                        >
                          SWAP IN 3D ARMORY
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            AudioManager.playUiConfirm();
                            onStartTraining();
                          }}
                          className="min-h-[38px] sm:min-h-[42px] h-[38px] sm:h-[42px] px-3.5 sm:px-4 rounded-[2px] bg-gradient-to-r from-[#ec4899] via-[#f43f5e] to-[#fbbf24] hover:brightness-110 text-white font-display font-black text-[13px] sm:text-[14px] uppercase tracking-wider cursor-pointer shadow-[0_0_16px_rgba(236,72,153,0.4)]"
                        >
                          TEST IN RANGE &gt;&gt;
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                ))}

              {/* SCREEN: LOCKER & COSMETICS (Mobile-First on Mobile Viewports; Preserved Desktop Split-Screen Pedestal Stage on Desktop) */}
              {activePanel === 'locker' &&
                (isMobileViewport ? (
                  <MobileLocker
                    profile={profile}
                    selectedWeapon={selectedWeapon}
                    lockerCategory={lockerCategory}
                    setLockerCategory={setLockerCategory}
                    lockerPreviewCharSkinId={lockerPreviewCharSkinId}
                    setLockerPreviewCharSkinId={setLockerPreviewCharSkinId}
                    armoryPreviewSkinId={armoryPreviewSkinId}
                    setArmoryPreviewSkinId={setArmoryPreviewSkinId}
                    onUnlockOrEquipCosmetic={onUnlockOrEquipCosmetic}
                    onPurchaseWithCurrency={onPurchaseWithCurrency}
                    onEquipSkinForWeapon={onEquipSkinForWeapon}
                    onOpenMarketplace={() => setActivePanel('marketplace')}
                    viewportWidth={viewportSize.w}
                    viewportHeight={viewportSize.h}
                    isLandscape={isMobileLandscape}
                  />
                ) : (() => {
                  const effectiveCharSkinId =
                    lockerPreviewCharSkinId ||
                    profile.equipped.character_skin ||
                    'char_default_vanguard';
                  const activeCharSkinItem =
                    COSMETIC_CATALOG.find((c) => c.id === effectiveCharSkinId) ||
                    COSMETIC_CATALOG.find((c) => c.category === 'character_skin');
                  const validLockerPreviewSkinId =
                    armoryPreviewSkinId &&
                    ProgressionManager.isSkinCompatibleWithWeapon(
                      armoryPreviewSkinId,
                      selectedWeapon
                    )
                      ? armoryPreviewSkinId
                      : null;
                  const effectiveWeaponSkinId =
                    validLockerPreviewSkinId ||
                    ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon);
                  const activeWeaponSkinItem = COSMETIC_CATALOG.find(
                    (c) => c.id === effectiveWeaponSkinId
                  );
                  const lockerItems = COSMETIC_CATALOG.filter(
                    (c) =>
                      c.category === lockerCategory &&
                      isActiveCatalogueCosmetic(c) &&
                      (c.category !== 'weapon_skin' ||
                        ProgressionManager.isSkinCompatibleWithWeapon(c.id, selectedWeapon))
                  );
                  const charCount = COSMETIC_CATALOG.filter(
                    (c) => c.category === 'character_skin'
                  ).length;
                  const weapSkinCount = COSMETIC_CATALOG.filter(
                    (c) =>
                      c.category === 'weapon_skin' &&
                      isActiveCatalogueCosmetic(c) &&
                      ProgressionManager.isSkinCompatibleWithWeapon(c.id, selectedWeapon)
                  ).length;
                  const emblemCount = COSMETIC_CATALOG.filter(
                    (c) => c.category === 'emblem'
                  ).length;
                  const bannerCount = COSMETIC_CATALOG.filter(
                    (c) => c.category === 'banner'
                  ).length;

                  const inspectedItem =
                    lockerCategory === 'character_skin'
                      ? activeCharSkinItem
                      : activeWeaponSkinItem || lockerItems[0];
                  const isInspectedUnlocked = inspectedItem
                    ? profile.unlockedCosmetics.includes(inspectedItem.id)
                    : true;
                  const isInspectedEquipped = inspectedItem
                    ? inspectedItem.category === 'weapon_skin'
                      ? ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon) ===
                        inspectedItem.id
                      : profile.equipped[inspectedItem.category] === inspectedItem.id
                    : false;

                  return (
                    <div className="space-y-3 text-sm" data-testid="locker-page">
                      {/* Top Category Tabs + Wallet Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15">
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap lg:flex-wrap max-w-full">
                          {(
                            [
                              ['character_skin', `CHARACTER CHASSIS (${charCount})`],
                              ['weapon_skin', `3D WEAPON FINISHES (${weapSkinCount})`],
                              ['emblem', `EMBLEMS (${emblemCount})`],
                              ['banner', `CALLCARD BANNERS (${bannerCount})`],
                            ] as Array<[CosmeticCategory, string]>
                          ).map(([cat, label]) => (
                            <button
                              key={cat}
                              type="button"
                              data-testid={`locker-tab-${cat}`}
                              onClick={() => {
                                AudioManager.playUiClick();
                                setLockerCategory(cat);
                              }}
                              className={`min-h-[34px] sm:min-h-[38px] px-3 py-1 rounded-[2px] font-display font-bold text-[12px] sm:text-[13px] uppercase tracking-wider shrink-0 cursor-pointer transition-colors ${
                                lockerCategory === cat
                                  ? 'bg-[#FFD600] text-[#09070f] shadow-sm'
                                  : 'bg-[#13172B] text-slate-300 border border-white/15 hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          {(accountInfo.isOwner || accountInfo.isCreator) && (
                            <button
                              type="button"
                              data-testid="locker-unlock-all-ultra-btn"
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                onUnlockAllUltraLegendaries?.();
                                setLockerCategory('weapon_skin');
                                const ultraId = getUltraLegendarySkinForWeapon(selectedWeapon);
                                if (ultraId) setArmoryPreviewSkinId(ultraId);
                              }}
                              className="min-h-[34px] sm:min-h-[38px] px-2.5 sm:px-3 py-1 rounded-[2px] border border-[#00F0FF] bg-gradient-to-r from-[#f59e0b]/25 via-[#00f0ff]/25 to-[#facc15]/25 font-display font-bold text-[11px] sm:text-[12px] text-[#FFD600] uppercase cursor-pointer"
                            >
                              ⚡ UNLOCK ALL 92 ULTRA LEGENDARIES
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setActivePanel('marketplace')}
                            className="min-h-[34px] sm:min-h-[38px] px-3 py-1 rounded-[2px] bg-[#FFD600] text-[#09070f] font-display font-bold text-[12px] sm:text-[13px] uppercase cursor-pointer"
                          >
                            🛒 MARKETPLACE
                          </button>
                        </div>
                      </div>

                      {/* Split-Screen Locker Workspace */}
                      <div className="oz-split grid grid-cols-12 gap-3.5 items-start">
                        {/* LEFT COLUMN: Cosmetic Card Grid */}
                        <div
                          className={`col-span-6 space-y-2.5 ${
                            isMobileViewport && mobileViewFocus === 'preview' ? 'hidden' : ''
                          }`}
                        >
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 max-h-[280px] lg:max-h-[520px] overflow-y-auto pr-1">
                            {lockerItems.map((item) => {
                              const isUnlocked = profile.unlockedCosmetics.includes(item.id);
                              const isEquipped =
                                item.category === 'weapon_skin'
                                  ? ProgressionManager.getEffectiveSkinForWeapon(
                                      profile,
                                      selectedWeapon
                                    ) === item.id
                                  : profile.equipped[item.category] === item.id;
                              const isPreviewing =
                                item.category === 'character_skin'
                                  ? effectiveCharSkinId === item.id
                                  : effectiveWeaponSkinId === item.id;
                              const isUltra = item.rarity === 'ultra_legendary';

                              return (
                                <div
                                  key={item.id}
                                  data-testid={`locker-item-${item.id}`}
                                  onClick={() => {
                                    AudioManager.playUiClick();
                                    if (item.category === 'character_skin') {
                                      setLockerPreviewCharSkinId(item.id);
                                    } else if (item.category === 'weapon_skin') {
                                      setArmoryPreviewSkinId(item.id);
                                    }
                                  }}
                                  className={`p-3 rounded-[2px] border flex flex-col justify-between gap-2 transition-all cursor-pointer ${
                                    isEquipped || isPreviewing
                                      ? 'border-2 border-[#FFD600] bg-gradient-to-b from-[#231b38] via-[#171229] to-[#241b16] shadow-[0_0_14px_rgba(255,214,0,0.25)]'
                                      : isUltra
                                      ? 'border border-[#00F0FF]/70 bg-gradient-to-b from-[#1e1738] to-[#0f1c2e] hover:border-[#FFD600]'
                                      : 'bg-[#13172B]/90 border-white/15 hover:border-white/35'
                                  }`}
                                >
                                  <div>
                                    {isUltra && (
                                      <div className="mb-1 flex items-center justify-between gap-1">
                                        <span className="px-2 py-0.5 rounded-[2px] border border-[#00F0FF] bg-gradient-to-r from-[#f59e0b]/30 via-[#00f0ff]/30 to-[#facc15]/30 font-mono text-[10px] font-bold text-[#FFD600] uppercase">
                                          ✦ ULTRA LEGENDARY
                                        </span>
                                        <span className="font-mono text-[10px] text-[#00F0FF] font-bold">
                                          {item.targetWeaponLabel}
                                        </span>
                                      </div>
                                    )}
                                    <div className="flex items-center justify-between gap-1 mb-1">
                                      <span className="font-display font-bold text-[15px] text-white uppercase truncate">
                                        {item.name}
                                      </span>
                                      <span
                                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] uppercase shrink-0 ${
                                          isEquipped
                                            ? 'bg-[#FFD600] text-[#09070f] font-extrabold'
                                            : isUnlocked
                                            ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                                            : 'bg-slate-900 text-amber-300 border border-amber-500/35'
                                        }`}
                                      >
                                        {isEquipped ? 'EQUIPPED' : isUnlocked ? 'OWNED' : 'LOCKED'}
                                      </span>
                                    </div>
                                    <p className="text-slate-300/95 text-[13px] leading-snug line-clamp-2">
                                      {item.description}
                                    </p>
                                  </div>

                                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className="w-4 h-4 rounded-sm border border-white/30"
                                        style={{ backgroundColor: item.primaryHex }}
                                      />
                                      {item.secondaryHex && (
                                        <span
                                          className="w-4 h-4 rounded-sm border border-white/30"
                                          style={{ backgroundColor: item.secondaryHex }}
                                        />
                                      )}
                                      <span
                                        className="w-4 h-4 rounded-sm border border-white/30"
                                        style={{ backgroundColor: item.accentHex }}
                                      />
                                    </div>

                                    <div
                                      className="flex items-center gap-1.5"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      {!isUnlocked &&
                                        item.rarity !== 'ultra_legendary' &&
                                        item.diamondCost &&
                                        onPurchaseWithCurrency && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              AudioManager.playUiConfirm();
                                              onPurchaseWithCurrency(
                                                item.id,
                                                'diamonds',
                                                item.category === 'weapon_skin'
                                                  ? selectedWeapon
                                                  : undefined
                                              );
                                            }}
                                            className="min-h-[40px] h-[40px] px-3 rounded-[2px] font-display font-bold text-[13px] bg-[#00F0FF] hover:brightness-110 text-slate-950 cursor-pointer flex items-center justify-center"
                                          >
                                            💎 {item.diamondCost}
                                          </button>
                                        )}
                                      <button
                                        type="button"
                                        data-testid={`locker-equip-btn-${item.id}`}
                                        onClick={() => {
                                          AudioManager.playUiConfirm();
                                          if (item.category === 'character_skin') {
                                            setLockerPreviewCharSkinId(item.id);
                                          } else if (item.category === 'weapon_skin') {
                                            setArmoryPreviewSkinId(item.id);
                                          }
                                          if (!isUnlocked && item.rarity === 'ultra_legendary') {
                                            return;
                                          }
                                          if (
                                            isUnlocked &&
                                            item.category === 'weapon_skin' &&
                                            onEquipSkinForWeapon
                                          ) {
                                            onEquipSkinForWeapon(selectedWeapon, item.id);
                                          } else if (!isUnlocked && onPurchaseWithCurrency) {
                                            onPurchaseWithCurrency(
                                              item.id,
                                              'coins',
                                              item.category === 'weapon_skin'
                                                ? selectedWeapon
                                                : undefined
                                            );
                                          } else {
                                            onUnlockOrEquipCosmetic(item.id);
                                          }
                                        }}
                                        className={`min-h-[40px] h-[40px] px-3.5 rounded-[2px] font-display font-bold text-[14px] uppercase cursor-pointer flex items-center justify-center ${
                                          isEquipped
                                            ? 'bg-slate-800 text-slate-300 border border-white/15'
                                            : isUnlocked
                                            ? 'bg-[#FFD600] hover:brightness-110 text-[#09070f]'
                                            : item.rarity === 'ultra_legendary'
                                            ? 'bg-cyan-500/20 text-[#00F0FF] border border-[#00F0FF]/50'
                                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                        }`}
                                      >
                                        {isEquipped
                                          ? 'EQUIPPED'
                                          : isUnlocked
                                          ? 'Equip'
                                          : item.rarity === 'ultra_legendary'
                                          ? '👁️ PREVIEW 3D'
                                          : `N ${item.creditCost}`}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="text-[12px] font-mono text-slate-400">
                            Cosmetics are purely visual and never alter weapon damage, speed, or
                            hitboxes. Equipped Operator Suits render on your in-match character
                            model.
                          </div>
                        </div>

                        {/* RIGHT COLUMN: Sticky 3D Character Operator / Weapon Pedestal Stage (Top on mobile portrait) */}
                        <div
                          className={`col-span-6 order-first sm:order-none sm:sticky sm:top-0 space-y-2.5 ${
                            isMobileViewport && mobileViewFocus === 'catalogue' ? 'hidden' : ''
                          }`}
                        >
                          <div className="relative rounded-[2px] border border-white/15 overflow-hidden bg-[#0B0D19]">
                            <div className="px-3 py-1.5 bg-[#0e1224] border-b border-white/10 space-y-1">
                              <div className="font-display font-bold text-[13px] sm:text-[14px] text-white uppercase tracking-wider">
                                {lockerCategory === 'character_skin' ? (
                                  <>
                                    OPERATOR PREVIEW:{' '}
                                    <span className="text-[#FFD600]">
                                      {activeCharSkinItem?.name || 'Vanguard'}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    WEAPON FINISH PREVIEW:{' '}
                                    <span className="text-[#FFD600]">{equippedWeapon.name}</span>
                                  </>
                                )}
                              </div>
                              {lockerCategory === 'character_skin' && (
                                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap pb-0.5">
                                  {COSMETIC_CATALOG.filter(
                                    (c) => c.category === 'character_skin'
                                  ).map((suit) => {
                                    const isSelSuit = effectiveCharSkinId === suit.id;
                                    return (
                                      <button
                                        key={`locker-suit-pill-${suit.id}`}
                                        type="button"
                                        onClick={() => {
                                          AudioManager.playUiClick();
                                          setLockerPreviewCharSkinId(suit.id);
                                        }}
                                        className={`min-h-[24px] px-2 py-0.5 rounded-[2px] font-display text-[10px] font-bold uppercase shrink-0 cursor-pointer transition-all ${
                                          isSelSuit
                                            ? 'bg-[#FFD21F] text-[#090B14]'
                                            : 'bg-[#090B14]/90 text-[#16DDF0] border border-[#16DDF0]/40 hover:border-[#FFD21F]'
                                        }`}
                                      >
                                        {suit.name.split(' [')[0]}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <WeaponPreview3D
                              weaponId={selectedWeapon}
                              previewSubject={
                                lockerCategory === 'character_skin' ? 'character' : 'weapon'
                              }
                              characterSkinId={effectiveCharSkinId}
                              skinId={effectiveWeaponSkinId}
                              skinAccentHex={activeWeaponSkinItem?.accentHex}
                              showroom={true}
                              showCallouts={lockerCategory !== 'character_skin'}
                              className="h-[170px] sm:h-[185px] lg:h-[380px] xl:h-[420px] border-0"
                            />
                          </div>

                          {/* Sticky Bottom Locker Action Buttons */}
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (!inspectedItem) return;
                                AudioManager.playUiConfirm();
                                if (isInspectedUnlocked) {
                                  if (
                                    inspectedItem.category === 'weapon_skin' &&
                                    onEquipSkinForWeapon
                                  ) {
                                    onEquipSkinForWeapon(selectedWeapon, inspectedItem.id);
                                  } else {
                                    onUnlockOrEquipCosmetic(inspectedItem.id);
                                  }
                                } else if (onPurchaseWithCurrency) {
                                  onPurchaseWithCurrency(
                                    inspectedItem.id,
                                    'coins',
                                    inspectedItem.category === 'weapon_skin'
                                      ? selectedWeapon
                                      : undefined
                                  );
                                } else {
                                  onUnlockOrEquipCosmetic(inspectedItem.id);
                                }
                              }}
                              className="min-h-[42px] sm:min-h-[46px] py-2 px-3 rounded-[2px] bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#FFD600] hover:brightness-110 text-[#09070f] font-display font-black text-[13px] sm:text-[15px] uppercase tracking-wider cursor-pointer shadow-[0_0_18px_rgba(255,214,0,0.35)]"
                            >
                              {isInspectedEquipped
                                ? '✓ CURRENTLY EQUIPPED'
                                : isInspectedUnlocked
                                ? `EQUIP ${
                                    lockerCategory === 'character_skin' ? 'CHASSIS' : 'FINISH'
                                  }`
                                : `UNLOCK WITH N ${inspectedItem?.creditCost ?? 0}`}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                setActivePanel('marketplace');
                              }}
                              className="min-h-[42px] sm:min-h-[46px] py-2 px-3 rounded-[2px] bg-gradient-to-r from-[#FF2A85] via-[#f59e0b] to-[#FFD600] hover:brightness-110 text-[#09070f] font-display font-black text-[13px] sm:text-[15px] uppercase tracking-wider cursor-pointer shadow-[0_0_18px_rgba(255,42,133,0.35)]"
                            >
                              OPEN MARKETPLACE &gt;&gt;
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })())}

              {/* SCREEN: DEDICATED N-COIN & DIAMOND MARKETPLACE (Mobile-First on Mobile Viewports; Preserved Desktop Layout on Desktop) */}
              {activePanel === 'marketplace' &&
                (isMobileViewport ? (
                  <MobileMarketplace
                    profile={profile}
                    selectedWeapon={selectedWeapon}
                    onSelectWeapon={onSelectWeapon}
                    marketplaceTab={marketplaceTab}
                    setMarketplaceTab={setMarketplaceTab}
                    marketplacePreviewMode={marketplacePreviewMode}
                    setMarketplacePreviewMode={setMarketplacePreviewMode}
                    marketplaceSelectedCharSkinId={marketplaceSelectedCharSkinId}
                    setMarketplaceSelectedCharSkinId={setMarketplaceSelectedCharSkinId}
                    marketplaceSelectedItemId={marketplaceSelectedItemId}
                    setMarketplaceSelectedItemId={setMarketplaceSelectedItemId}
                    armoryPreviewSkinId={armoryPreviewSkinId}
                    setArmoryPreviewSkinId={setArmoryPreviewSkinId}
                    marketplaceFeedback={marketplaceFeedback}
                    setMarketplaceFeedback={setMarketplaceFeedback}
                    isDeveloperAccess={
                      devUltraAccess ||
                      accountInfo.isOwner ||
                      accountInfo.isCreator ||
                      accountInfo.role === 'owner' ||
                      accountInfo.accountType === 'owner' ||
                      Boolean(profile.entitlements?.fullInventoryUnlock)
                    }
                    devUltraAccess={devUltraAccess}
                    setDevUltraAccess={setDevUltraAccess}
                    authoritativeMarketplace={authoritativeMarketplace}
                    onUnlockOrEquipCosmetic={onUnlockOrEquipCosmetic}
                    onPurchaseWithCurrency={onPurchaseWithCurrency}
                    onEquipSkinForWeapon={onEquipSkinForWeapon}
                    onUnlockAllUltraLegendaries={onUnlockAllUltraLegendaries}
                    onPurchaseSupplyBundle={onPurchaseSupplyBundle}
                    redeemCodeInput={redeemCodeInput}
                    setRedeemCodeInput={setRedeemCodeInput}
                    redeemSubmitting={redeemSubmitting}
                    redeemStatus={redeemStatus}
                    onSubmitRedeemCode={handleRedeemPromotionalCode}
                    viewportWidth={viewportSize.w}
                    viewportHeight={viewportSize.h}
                    isLandscape={isMobileLandscape}
                    sessionToken={settings.sessionToken || null}
                    onServerWalletSynced={onServerWalletSynced}
                    onOpenFounders100={() => {
                      fetchFounders100Status();
                      setFoundersModalOpen(true);
                    }}
                    foundersRemainingSlots={foundersStatus?.remainingSlots}
                  />
                ) : (() => {
                  const isDeveloperAccess =
                    devUltraAccess ||
                    accountInfo.isOwner ||
                    accountInfo.isCreator ||
                    accountInfo.role === 'owner' ||
                    accountInfo.accountType === 'owner' ||
                    Boolean(profile.entitlements?.fullInventoryUnlock);

                  const rawSelectedCatalogItem = COSMETIC_CATALOG.find(
                    (c) => c.id === marketplaceSelectedItemId
                  );
                  const selectedCatalogItem =
                    rawSelectedCatalogItem ||
                    COSMETIC_CATALOG.find((c) => c.id === 'ultra_m416_sovereign_plasma') ||
                    COSMETIC_CATALOG[0];

                  const marketplaceStageWeaponId: WeaponId =
                    selectedCatalogItem?.rarity === 'ultra_legendary' &&
                    selectedCatalogItem.targetWeaponId
                      ? selectedCatalogItem.targetWeaponId
                      : selectedWeapon;
                  const marketplaceStageWeapon =
                    WEAPONS[marketplaceStageWeaponId] || equippedWeapon;

                  const validMarketplacePreviewSkinId =
                    armoryPreviewSkinId &&
                    ProgressionManager.isSkinCompatibleWithWeapon(
                      armoryPreviewSkinId,
                      marketplaceStageWeaponId
                    )
                      ? armoryPreviewSkinId
                      : null;
                  const activePreviewSkinId =
                    selectedCatalogItem?.category === 'weapon_skin' &&
                    ProgressionManager.isSkinCompatibleWithWeapon(
                      selectedCatalogItem.id,
                      marketplaceStageWeaponId
                    )
                      ? selectedCatalogItem.id
                      : validMarketplacePreviewSkinId ||
                        ProgressionManager.getEffectiveSkinForWeapon(
                          profile,
                          marketplaceStageWeaponId
                        );
                  const activePreviewPalette = getWeaponSkinPalette(activePreviewSkinId);

                  const isSelectedUltra = selectedCatalogItem?.rarity === 'ultra_legendary';
                  const isSelectedCatalogUnlocked = selectedCatalogItem
                    ? profile.unlockedCosmetics.includes(selectedCatalogItem.id)
                    : false;
                  const isRealOwnerOrCreator =
                    accountInfo.isOwner ||
                    accountInfo.isCreator ||
                    accountInfo.role === 'owner' ||
                    accountInfo.accountType === 'owner';
                  const isSelectedCatalogEquipped = selectedCatalogItem
                    ? selectedCatalogItem.category === 'weapon_skin'
                      ? ProgressionManager.getEffectiveSkinForWeapon(
                          profile,
                          selectedCatalogItem.targetWeaponId || selectedWeapon
                        ) === selectedCatalogItem.id
                      : profile.equipped[selectedCatalogItem.category] === selectedCatalogItem.id
                    : false;

                  const activeCatalogUniverse = COSMETIC_CATALOG.filter((item) => {
                    if (!isActiveCatalogueCosmetic(item)) return false;
                    if (
                      item.category === 'weapon_skin' &&
                      item.rarity !== 'ultra_legendary' &&
                      !ProgressionManager.isSkinCompatibleWithWeapon(item.id, selectedWeapon)
                    ) {
                      return false;
                    }
                    return true;
                  });
                  const mpTabCounts = {
                    all: activeCatalogUniverse.length,
                    ultra_legendary: activeCatalogUniverse.filter(
                      (i) => i.rarity === 'ultra_legendary'
                    ).length,
                    weapon_skin: activeCatalogUniverse.filter((i) => i.category === 'weapon_skin')
                      .length,
                    character_skin: activeCatalogUniverse.filter(
                      (i) => i.category === 'character_skin'
                    ).length,
                    banners_emblems: activeCatalogUniverse.filter(
                      (i) => i.category === 'emblem' || i.category === 'banner'
                    ).length,
                    special_offers: activeCatalogUniverse.filter(
                      (i) => i.rarity === 'ultra_legendary' || i.rarity === 'mythic' || i.animated
                    ).length,
                    bundles: MARKETPLACE_SUPPLY_BUNDLES.length,
                  };
                  const mpSearchNorm = marketplaceSearchQuery.trim().toLowerCase();

                  const filteredCatalog = activeCatalogUniverse
                    .filter((item) => {
                      if (marketplaceTab === 'ultra_legendary' && item.rarity !== 'ultra_legendary')
                        return false;
                      if (marketplaceTab === 'weapon_skin' && item.category !== 'weapon_skin')
                        return false;
                      if (marketplaceTab === 'character_skin' && item.category !== 'character_skin')
                        return false;
                      if (
                        marketplaceTab === 'banners_emblems' &&
                        item.category !== 'emblem' &&
                        item.category !== 'banner'
                      )
                        return false;
                      if (
                        marketplaceTab === 'special_offers' &&
                        item.rarity !== 'ultra_legendary' &&
                        item.rarity !== 'mythic' &&
                        !item.animated
                      )
                        return false;
                      if (
                        marketplaceTab !== 'all' &&
                        marketplaceTab !== 'ultra_legendary' &&
                        marketplaceTab !== 'weapon_skin' &&
                        marketplaceTab !== 'character_skin' &&
                        marketplaceTab !== 'banners_emblems' &&
                        marketplaceTab !== 'special_offers'
                      ) {
                        return false;
                      }
                      if (mpSearchNorm) {
                        const hay = `${item.name} ${item.description} ${item.targetWeaponLabel || ''} ${item.category}`.toLowerCase();
                        if (!hay.includes(mpSearchNorm)) return false;
                      }
                      return true;
                    })
                    .sort((a, b) => {
                      const aUltra = a.rarity === 'ultra_legendary' ? 0 : 1;
                      const bUltra = b.rarity === 'ultra_legendary' ? 0 : 1;
                      return aUltra - bUltra;
                    });

                  const filteredBundles = MARKETPLACE_SUPPLY_BUNDLES.filter((b) => {
                    if (marketplaceTab === 'ultra_legendary') return false;
                    if (marketplaceTab === 'all' || marketplaceTab === 'bundles') return true;
                    if (marketplaceTab === 'crates') return b.oneTimeOnly;
                    if (marketplaceTab === 'special_offers') return !b.oneTimeOnly;
                    return false;
                  });

                  // Sort weapon selector pills so the 92 Ultra Legendary weapons appear first
                  const sortedMarketplaceWeapons = [...ALL_WEAPONS_LIST].sort((a, b) => {
                    const aHasUltra = getUltraLegendarySkinForWeapon(a.id) ? 0 : 1;
                    const bHasUltra = getUltraLegendarySkinForWeapon(b.id) ? 0 : 1;
                    return aHasUltra - bHasUltra;
                  });

                  return (
                    <div
                      className="flex-1 min-h-0 w-full h-full flex flex-col-reverse sm:flex-row overflow-hidden text-sm bg-[#0d0a16]"
                      data-testid="marketplace-page"
                    >
                      {/* Screen-reader / test-accessible authoritative balances (visually displayed in Top Navbar) */}
                      <span data-testid="marketplace-ncoins-balance" className="sr-only">
                        {profile.credits}
                      </span>
                      <span data-testid="marketplace-diamonds-balance" className="sr-only">
                        {profile.diamonds ?? 38500}
                      </span>

                      {/* 45% LEFT (Desktop & Landscape) / BOTTOM (Portrait) PANEL: Category Filter Pills at Top + Scrollable Product Catalog */}
                      <div
                        className={`${
                          isMobileViewport && mobileViewFocus === 'preview'
                            ? 'hidden'
                            : isMobileViewport && mobileViewFocus === 'catalogue'
                            ? 'w-full flex-1 h-full'
                            : 'w-full sm:w-[46%] lg:w-[45%] flex-1 sm:h-full'
                        } min-h-0 flex flex-col overflow-hidden border-r-0 sm:border-r border-white/10 bg-[#110d1e]`}
                      >
                        {/* Category Filter Pills Header inside Top of Catalogue Panel (Single-row horizontal scroll on mobile) */}
                        <div className="shrink-0 p-2 sm:p-2.5 bg-[#13172B] border-b border-white/15 flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap lg:flex-wrap">
                          {(
                            [
                              ['all', `ALL ITEMS (${mpTabCounts.all})`],
                              ['ultra_legendary', `✦ ULTRA LEGENDARY (${mpTabCounts.ultra_legendary})`],
                              ['weapon_skin', `GUN SKINS (${mpTabCounts.weapon_skin})`],
                              ['character_skin', `OPERATOR SUITS (${mpTabCounts.character_skin})`],
                              ['crates', 'SUPPLY CRATES'],
                              ['special_offers', 'SPECIAL OFFERS'],
                              ['banners_emblems', `EMBLEMS & BANNERS (${mpTabCounts.banners_emblems})`],
                              ['bundles', `EXCHANGE PACKS (${mpTabCounts.bundles})`],
                              ['redeem_code', '🎁 REDEEM CODE'],
                            ] as const
                          ).map(([tabId, label]) => (
                            <button
                              key={tabId}
                              type="button"
                              data-testid={`marketplace-tab-${tabId}`}
                              onClick={() => {
                                AudioManager.playUiClick();
                                setMarketplaceTab(tabId);
                                if (tabId === 'ultra_legendary') {
                                  setMarketplacePreviewMode('weapon');
                                  const ultraId =
                                    getUltraLegendarySkinForWeapon(selectedWeapon) ||
                                    'ultra_m416_sovereign_plasma';
                                  const ultraItem = COSMETIC_CATALOG.find((c) => c.id === ultraId);
                                  if (ultraItem?.targetWeaponId) {
                                    onSelectWeapon(ultraItem.targetWeaponId);
                                  }
                                  setMarketplaceSelectedItemId(ultraId);
                                  setArmoryPreviewSkinId(ultraId);
                                }
                                if (tabId === 'weapon_skin') setMarketplacePreviewMode('weapon');
                                if (tabId === 'character_skin') {
                                  setMarketplacePreviewMode('character');
                                  const eqSuit =
                                    profile.equipped.character_skin || 'char_vanguard_default';
                                  setMarketplaceSelectedCharSkinId(eqSuit);
                                  setMarketplaceSelectedItemId(eqSuit);
                                }
                                if (tabId === 'crates' || tabId === 'bundles')
                                  setMarketplacePreviewMode('crate');
                              }}
                              className={`min-h-[32px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-[2px] font-display font-bold text-[12px] sm:text-[13px] uppercase tracking-wider shrink-0 cursor-pointer transition-all ${
                                marketplaceTab === tabId
                                  ? 'bg-[#FFD600] text-[#09070f] shadow-[0_0_12px_rgba(255,214,0,0.35)]'
                                  : tabId === 'ultra_legendary'
                                  ? 'border border-[#00F0FF] bg-gradient-to-r from-[#f59e0b]/25 via-[#00f0ff]/25 to-[#facc15]/25 text-[#FFD600] hover:brightness-110 shadow-[0_0_10px_rgba(0,240,255,0.3)]'
                                  : 'bg-[#0B0D19] text-slate-300 border border-white/15 hover:border-[#00F0FF]/50 hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          ))}

                          <button
                            type="button"
                            data-testid="marketplace-founders-100-btn"
                            onClick={() => {
                              AudioManager.playUiConfirm();
                              fetchFounders100Status();
                              setFoundersModalOpen(true);
                            }}
                            className="min-h-[32px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-[2px] border border-[#FFD600] bg-gradient-to-r from-[#2c2107] via-[#1a223b] to-[#0e2638] text-[#FFD600] font-display font-black text-[11px] sm:text-[12px] uppercase tracking-wider shrink-0 cursor-pointer hover:brightness-110"
                          >
                            ★ FOUNDERS 100 ({foundersStatus?.remainingSlots ?? 100}/100)
                          </button>

                          {isRealOwnerOrCreator && (
                            <>
                              <button
                                type="button"
                                data-testid="marketplace-dev-mode-toggle-btn"
                                onClick={() => {
                                  AudioManager.playUiConfirm();
                                  const nextMode = !devUltraAccess;
                                  setDevUltraAccess(nextMode);
                                  if (nextMode) {
                                    onUnlockAllUltraLegendaries?.();
                                    setMarketplaceFeedback(
                                      '👑 Owner Dev Access Active: All 92 Special Skins unlocked for testing.'
                                    );
                                  } else {
                                    setMarketplaceFeedback(
                                      '💎 Standard Player Store View: Special weapon skins priced in Diamonds (6,000–10,000 ♦).'
                                    );
                                  }
                                }}
                                className={`min-h-[32px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-[2px] border font-display font-bold text-[11px] sm:text-[12px] uppercase tracking-wider shrink-0 cursor-pointer transition-all ${
                                  isDeveloperAccess
                                    ? 'border-emerald-400 bg-emerald-950/90 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                                    : 'border-amber-400/70 bg-amber-950/80 text-amber-300'
                                }`}
                              >
                                {isDeveloperAccess ? '👑 DEV UNLOCKED' : '💎 PLAYER STORE VIEW'}
                              </button>

                              <button
                                type="button"
                                data-testid="marketplace-unlock-all-ultra-btn"
                                onClick={() => {
                                  AudioManager.playUiConfirm();
                                  setDevUltraAccess(true);
                                  onUnlockAllUltraLegendaries?.();
                                  setMarketplaceTab('ultra_legendary');
                                  setMarketplacePreviewMode('weapon');
                                  const ultraId =
                                    getUltraLegendarySkinForWeapon(selectedWeapon) ||
                                    'ultra_m416_sovereign_plasma';
                                  const ultraItem = COSMETIC_CATALOG.find((c) => c.id === ultraId);
                                  if (ultraItem?.targetWeaponId) {
                                    onSelectWeapon(ultraItem.targetWeaponId);
                                  }
                                  setMarketplaceSelectedItemId(ultraId);
                                  setArmoryPreviewSkinId(ultraId);
                                  setMarketplaceFeedback(
                                    '👑 Owner Access: Unlocked & Equipped All 92 Ultra Legendary 3D Weapon Skins!'
                                  );
                                }}
                                className="min-h-[32px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 rounded-[2px] border-2 border-[#00F0FF] bg-gradient-to-r from-[#f59e0b] via-[#00f0ff] to-[#facc15] text-[#09070f] font-display font-black text-[11px] sm:text-[12px] uppercase tracking-wider shrink-0 cursor-pointer shadow-[0_0_14px_rgba(0,240,255,0.45)]"
                              >
                                ⚡ EQUIP ALL 92 (OWNER)
                              </button>
                            </>
                          )}
                        </div>

                        {/* Search Bar (preserves current 3D selection while filtering) */}
                        {marketplaceTab !== 'redeem_code' && marketplaceTab !== 'crates' && (
                          <div className="shrink-0 px-3 py-2 bg-[#0e1222] border-b border-white/10 flex items-center gap-2">
                            <input
                              type="search"
                              value={marketplaceSearchQuery}
                              onChange={(e) => setMarketplaceSearchQuery(e.target.value)}
                              data-testid="marketplace-search-input"
                              placeholder="Search 92 weapons, operator suits, finishes, banners..."
                              className="flex-1 h-8 px-3 rounded-[2px] bg-[#080b16] border border-white/15 focus:border-[#FFD600] text-xs font-mono text-white placeholder:text-slate-500 outline-none"
                            />
                            {marketplaceSearchQuery.trim() && (
                              <button
                                type="button"
                                onClick={() => setMarketplaceSearchQuery('')}
                                className="px-2.5 h-8 rounded-[2px] bg-white/10 hover:bg-white/20 text-[11px] font-mono text-slate-200 cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                            <span className="text-[11px] font-mono text-slate-400 shrink-0">
                              {filteredCatalog.length} shown
                            </span>
                          </div>
                        )}

                        {marketplaceFeedback && (
                          <div
                            data-testid="marketplace-feedback-banner"
                            className="shrink-0 mx-3 mt-2 px-3 py-1.5 rounded-[2px] bg-emerald-950/85 border border-emerald-400/60 text-emerald-200 font-mono text-[13px] flex items-center justify-between"
                          >
                            <span>{marketplaceFeedback}</span>
                            <button
                              type="button"
                              onClick={() => setMarketplaceFeedback(null)}
                              className="text-[12px] text-emerald-300 hover:text-white underline cursor-pointer"
                            >
                              Dismiss
                            </button>
                          </div>
                        )}

                        {/* Scrollable Left Body: 6-Digit Promotional Redeem Code OR 2-Column Product Catalogue */}
                        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
                          {marketplaceTab === 'redeem_code' ? (
                            <div className="space-y-4" data-testid="marketplace-redeem-panel">
                              {/* Player 6-Digit Redeem Code Box */}
                              <form
                                onSubmit={handleRedeemPromotionalCode}
                                className="p-4 rounded-[2px] bg-[#13172B] border-2 border-[#FFD600]/60 space-y-3 shadow-lg"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <span className="text-[11px] font-mono text-[#FFD600] uppercase tracking-widest font-bold block">
                                      SERVER-AUTHORITATIVE PROMOTIONAL SUPPLY DROP
                                    </span>
                                    <h3 className="text-[18px] font-display font-bold text-white uppercase">
                                      REDEEM 6-DIGIT PROMO CODE
                                    </h3>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-[2px] bg-[#00F0FF]/15 border border-[#00F0FF]/40 font-mono text-[11px] text-[#00F0FF] font-bold">
                                    1 CLAIM / ACCOUNT
                                  </span>
                                </div>

                                <p className="text-[13px] text-slate-300 leading-relaxed">
                                  Enter a valid 6-digit promotional supply code to receive N-Coins,
                                  Diamonds, or exclusive Mythic cosmetics. Each code is capped (e.g.
                                  first 50 operatives) and verified on the server.
                                </p>

                                <div className="flex flex-row items-center gap-2">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    data-testid="redeem-code-input"
                                    value={redeemCodeInput}
                                    onChange={(e) =>
                                      setRedeemCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))
                                    }
                                    placeholder="849204"
                                    className="flex-1 min-h-[44px] h-[44px] px-3.5 py-2 bg-[#0B0D19] border border-white/25 focus:border-[#FFD600] rounded-[2px] font-mono text-[16px] tracking-[0.25em] text-white outline-none"
                                  />
                                  <button
                                    type="submit"
                                    data-testid="redeem-code-submit-btn"
                                    disabled={redeemSubmitting}
                                    className="min-h-[44px] h-[44px] px-5 rounded-[2px] bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#FFD600] hover:brightness-110 text-[#09070f] font-display font-black text-[15px] uppercase tracking-wider cursor-pointer shadow-md"
                                  >
                                    {redeemSubmitting ? 'VERIFYING...' : 'REDEEM CODE >>'}
                                  </button>
                                </div>

                                <div className="flex items-center justify-between text-[12px] font-mono text-slate-400">
                                  <span>
                                    Launch Promo Code (First 50 Operatives):{' '}
                                    <button
                                      type="button"
                                      onClick={() => setRedeemCodeInput('849204')}
                                      className="text-[#00F0FF] hover:underline font-bold cursor-pointer"
                                    >
                                      849204
                                    </button>
                                  </span>
                                  <span>Separate from 6-Digit Party Room Codes</span>
                                </div>

                                {redeemStatus && (
                                  <div
                                    data-testid="redeem-code-status"
                                    className={`p-3 rounded-[2px] border font-mono text-[13px] space-y-1 ${
                                      redeemStatus.ok
                                        ? 'bg-emerald-950/85 border-emerald-400 text-emerald-200'
                                        : 'bg-rose-950/85 border-rose-500 text-rose-200'
                                    }`}
                                  >
                                    <div className="font-bold">{redeemStatus.message}</div>
                                    {redeemStatus.ok && (
                                      <div className="text-[12px] text-emerald-300">
                                        Granted: +{redeemStatus.rewardCoins || 0} N-Coins · +
                                        {redeemStatus.rewardDiamonds || 0} Diamonds
                                        {redeemStatus.rewardCosmeticIds?.length
                                          ? ` · Unlocked: ${redeemStatus.rewardCosmeticIds.join(', ')}`
                                          : ''}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </form>

                              {/* Owner / Admin Campaign Generator Section */}
                              <div className="p-3.5 rounded-[2px] bg-[#13172B]/90 border border-white/15 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <span className="font-mono text-[11px] text-[#00F0FF] uppercase font-bold block">
                                      OWNER / ADMIN CAMPAIGN MANAGEMENT
                                    </span>
                                    <span className="text-[12px] text-slate-400">
                                      Generate limited-claim 6-digit promotional codes (Requires
                                      server ADMIN_SECRET)
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    data-testid="toggle-admin-generator-btn"
                                    onClick={() => setShowAdminGenerator((prev) => !prev)}
                                    className="min-h-[36px] px-3 py-1 rounded-[2px] bg-[#0B0D19] border border-white/20 font-mono font-bold text-[12px] text-[#FFD600] cursor-pointer"
                                  >
                                    {showAdminGenerator ? 'Hide Generator ▲' : 'Owner Code Generator ▼'}
                                  </button>
                                </div>

                                {showAdminGenerator && (
                                  <form
                                    onSubmit={handleCreateAdminCampaign}
                                    data-testid="admin-campaign-generator-form"
                                    className="space-y-2.5 pt-2 border-t border-white/10"
                                  >
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="block font-mono text-[11px] text-slate-300 mb-1">
                                          OWNER ADMIN SECRET
                                        </label>
                                        <div className="flex gap-1">
                                          <input
                                            type="password"
                                            data-testid="admin-secret-input"
                                            value={adminSecretInput}
                                            onChange={(e) => setAdminSecretInput(e.target.value)}
                                            placeholder="Enter ADMIN_SECRET"
                                            className="w-full px-2.5 py-1.5 bg-[#0B0D19] border border-white/20 rounded-[2px] font-mono text-[13px] text-white"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => handleFetchAdminCampaigns()}
                                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/20 rounded-[2px] font-mono text-[12px] text-[#00F0FF] shrink-0 cursor-pointer"
                                          >
                                            Load
                                          </button>
                                        </div>
                                      </div>

                                      <div>
                                        <label className="block font-mono text-[11px] text-slate-300 mb-1">
                                          6-DIGIT CODE (BLANK = RANDOM)
                                        </label>
                                        <input
                                          type="text"
                                          maxLength={6}
                                          data-testid="admin-custom-code-input"
                                          value={adminCustomCode}
                                          onChange={(e) =>
                                            setAdminCustomCode(
                                              e.target.value.replace(/\D/g, '').slice(0, 6)
                                            )
                                          }
                                          placeholder="Auto-Generate 6 Digits"
                                          className="w-full px-2.5 py-1.5 bg-[#0B0D19] border border-white/20 rounded-[2px] font-mono text-[13px] text-white"
                                        />
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-4 gap-2">
                                      <div>
                                        <label className="block font-mono text-[11px] text-slate-300 mb-1">
                                          MAX CLAIMS
                                        </label>
                                        <input
                                          type="number"
                                          min={1}
                                          max={10000}
                                          data-testid="admin-max-claims-input"
                                          value={adminMaxClaims}
                                          onChange={(e) => setAdminMaxClaims(Number(e.target.value))}
                                          className="w-full px-2 py-1.5 bg-[#0B0D19] border border-white/20 rounded-[2px] font-mono text-[13px] text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block font-mono text-[11px] text-slate-300 mb-1">
                                          N-COINS REWARD
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          max={500000}
                                          value={adminRewardCoins}
                                          onChange={(e) =>
                                            setAdminRewardCoins(Number(e.target.value))
                                          }
                                          className="w-full px-2 py-1.5 bg-[#0B0D19] border border-white/20 rounded-[2px] font-mono text-[13px] text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block font-mono text-[11px] text-slate-300 mb-1">
                                          DIAMONDS REWARD
                                        </label>
                                        <input
                                          type="number"
                                          min={0}
                                          max={500000}
                                          value={adminRewardDiamonds}
                                          onChange={(e) =>
                                            setAdminRewardDiamonds(Number(e.target.value))
                                          }
                                          className="w-full px-2 py-1.5 bg-[#0B0D19] border border-white/20 rounded-[2px] font-mono text-[13px] text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block font-mono text-[11px] text-slate-300 mb-1">
                                          EXPIRES (HOURS)
                                        </label>
                                        <input
                                          type="number"
                                          min={1}
                                          max={8760}
                                          value={adminExpiresHours}
                                          onChange={(e) =>
                                            setAdminExpiresHours(Number(e.target.value))
                                          }
                                          className="w-full px-2 py-1.5 bg-[#0B0D19] border border-white/20 rounded-[2px] font-mono text-[13px] text-white"
                                        />
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="block font-mono text-[11px] text-slate-300 mb-1">
                                          CAMPAIGN TITLE
                                        </label>
                                        <input
                                          type="text"
                                          maxLength={60}
                                          value={adminCampaignTitle}
                                          onChange={(e) => setAdminCampaignTitle(e.target.value)}
                                          className="w-full px-2.5 py-1.5 bg-[#0B0D19] border border-white/20 rounded-[2px] font-mono text-[13px] text-white"
                                        />
                                      </div>
                                      <div>
                                        <label className="block font-mono text-[11px] text-slate-300 mb-1">
                                          BONUS COSMETIC UNLOCK (OPTIONAL)
                                        </label>
                                        <select
                                          value={adminRewardCosmetic}
                                          onChange={(e) => setAdminRewardCosmetic(e.target.value)}
                                          className="w-full px-2 py-1.5 bg-[#0B0D19] border border-white/20 rounded-[2px] font-mono text-[13px] text-white"
                                        >
                                          <option value="">None (Currency Only)</option>
                                          {COSMETIC_CATALOG.map((c) => (
                                            <option key={c.id} value={c.id}>
                                              {c.name} ({c.category})
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>

                                    <button
                                      type="submit"
                                      data-testid="admin-generate-code-btn"
                                      className="w-full min-h-[44px] h-[44px] px-4 rounded-[2px] bg-[#00F0FF] hover:brightness-110 text-slate-950 font-display font-bold text-[15px] uppercase tracking-wider cursor-pointer"
                                    >
                                      GENERATE 6-DIGIT CAMPAIGN CODE
                                    </button>

                                    {adminGeneratedCode && (
                                      <div
                                        data-testid="admin-generated-code-banner"
                                        className="p-2.5 rounded-[2px] bg-emerald-950/90 border border-emerald-400 font-mono text-[13px] text-emerald-200 flex items-center justify-between"
                                      >
                                        <span>
                                          NEW 6-DIGIT CODE:{' '}
                                          <strong className="text-[16px] text-white tracking-widest">
                                            {adminGeneratedCode}
                                          </strong>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            copyTextWithFallback(adminGeneratedCode, 'Promo Code')
                                          }
                                          className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold text-[12px] cursor-pointer"
                                        >
                                          Copy
                                        </button>
                                      </div>
                                    )}

                                    {adminStatusMsg && (
                                      <div
                                        className={`font-mono text-[12px] ${
                                          adminStatusMsg.ok ? 'text-emerald-400' : 'text-rose-400'
                                        }`}
                                      >
                                        {adminStatusMsg.text}
                                      </div>
                                    )}

                                    {adminCampaignList.length > 0 && (
                                      <div className="space-y-1.5 pt-2 border-t border-white/10">
                                        <div className="font-mono text-[11px] text-slate-400 uppercase">
                                          ACTIVE &amp; HISTORICAL CAMPAIGNS
                                        </div>
                                        {adminCampaignList.map((cp) => (
                                          <div
                                            key={cp.campaignId}
                                            className="p-2 rounded-[2px] bg-[#0B0D19] border border-white/10 flex items-center justify-between gap-2 font-mono text-[11px]"
                                          >
                                            <div>
                                              <span className="text-white font-bold">
                                                {cp.title}
                                              </span>{' '}
                                              <span className="text-slate-400">({cp.codeHint})</span>
                                              <div className="text-[#00F0FF]">
                                                Claims: {cp.claimedCount} / {cp.maxClaims} · +
                                                {cp.rewardCoins} N · +{cp.rewardDiamonds} 💎
                                              </div>
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleToggleAdminCampaign(cp.campaignId, !cp.active)
                                              }
                                              className={`px-2.5 py-1 rounded-[2px] font-bold cursor-pointer ${
                                                cp.active
                                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                                                  : 'bg-rose-950 text-rose-300 border border-rose-500/40'
                                              }`}
                                            >
                                              {cp.active ? 'ACTIVE' : 'DISABLED'}
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </form>
                                )}
                              </div>
                            </div>
                          ) : (
                            /* SCROLLABLE LEFT CATALOGUE: Live Special Offers + 92 Ultra Legendary Guns & Cosmetics + Supply Bundles */
                            <div className="space-y-3 pr-0.5">
                              {/* Live Special Offers Banner Section (Driven by Owner Campaign Studio) */}
                              {(marketplaceTab === 'special_offers' || marketplaceTab === 'all') &&
                                authoritativeMarketplace.offers.filter(
                                  (o) =>
                                    o.active &&
                                    !o.paused &&
                                    !o.terminated &&
                                    (!o.expiresAtMs || o.expiresAtMs > Date.now())
                                ).length > 0 && (
                                  <div
                                    data-testid="marketplace-special-offers-section"
                                    className="space-y-2"
                                  >
                                    {authoritativeMarketplace.offers
                                      .filter(
                                        (o) =>
                                          o.active &&
                                          !o.paused &&
                                          !o.terminated &&
                                          (!o.expiresAtMs || o.expiresAtMs > Date.now())
                                      )
                                      .map((off) => (
                                        <div
                                          key={off.offerId}
                                          className="p-3 rounded-[2px] border-2 border-[#FFD21F] bg-gradient-to-r from-[#23190b] via-[#121c36] to-[#1a132c] flex flex-wrap items-center justify-between gap-2 shadow-[0_0_20px_rgba(255,210,31,0.2)]"
                                        >
                                          <div className="space-y-0.5">
                                            <div className="flex items-center gap-2">
                                              <span className="px-2 py-0.5 bg-[#FFD21F] text-[#050811] font-mono font-black text-[10px] uppercase">
                                                -{off.discountPercent}% · {off.badgeText}
                                              </span>
                                              <span className="font-display font-black text-sm text-white uppercase">
                                                {off.title}
                                              </span>
                                            </div>
                                            <div className="text-xs font-mono text-cyan-300">
                                              {off.subtitle} — {off.description}
                                            </div>
                                          </div>
                                          <span className="px-2 py-1 bg-black/70 border border-white/15 font-mono text-[10px] text-[#FFD21F] uppercase">
                                            {off.expiresAtMs
                                              ? `ENDS ${new Date(off.expiresAtMs).toLocaleDateString()}`
                                              : 'LIMITED SPECIAL'}
                                          </span>
                                        </div>
                                      ))}
                                  </div>
                                )}

                              {/* Phase F & G: Real 3D Supply Crates & Five-Weapon Vault */}
                              {marketplaceTab === 'crates' && (
                                <SupplyCratesMarketplacePanel
                                  sessionToken={settings.sessionToken || null}
                                  playerDiamonds={profile.diamonds ?? 0}
                                  playerCoins={profile.credits}
                                  unlockedCosmetics={profile.unlockedCosmetics}
                                  onWalletUpdated={(wallet) => {
                                    if (onServerWalletSynced && wallet) {
                                      onServerWalletSynced(wallet as ServerWalletState);
                                    }
                                  }}
                                  onEquipWonItem={(itemId, wepId) => {
                                    if (wepId) {
                                      onSelectWeapon(wepId);
                                      onEquipSkinForWeapon?.(wepId, itemId);
                                      setArmoryPreviewSkinId(itemId);
                                      setMarketplacePreviewMode('weapon');
                                    } else {
                                      onUnlockOrEquipCosmetic(itemId);
                                    }
                                    setMarketplaceFeedback(`Equipped newly unboxed ${itemId}!`);
                                  }}
                                />
                              )}

                              {/* Ultra Legendary / Special Weapon Skins Banner */}
                              {filteredCatalog.some((c) => c.rarity === 'ultra_legendary') && (
                                <div
                                  data-testid="marketplace-ultra-vault-banner"
                                  className="p-2.5 rounded-[2px] border border-[#00F0FF]/70 bg-gradient-to-r from-[#1e1738] via-[#0e1b2e] to-[#211810] flex flex-wrap items-center justify-between gap-2"
                                >
                                  <div>
                                    <div className="font-display font-bold text-[14px] text-[#FFD600] uppercase tracking-wider">
                                      ✦ SPECIAL / ULTRA LEGENDARY 3D WEAPON FINISHES (92 WEAPONS)
                                    </div>
                                    <div className="font-mono text-[11px] text-[#00F0FF]">
                                      💎 DIAMONDS ONLY (6,000–10,000 ♦) · N-COINS NOT ACCEPTED · LIVE 3D INSPECT
                                    </div>
                                  </div>
                                  <span className="px-2.5 py-1 rounded-[2px] bg-cyan-950/90 border border-[#00F0FF] font-mono text-[11px] font-bold text-[#00F0FF] uppercase">
                                    💎 DIAMONDS ONLY
                                  </span>
                                </div>
                              )}

                              {/* Responsive Product Cards for Cosmetics & All 92 Ultra Legendary Guns */}
                              {filteredCatalog.length > 0 && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {filteredCatalog.map((item) => {
                                    const isUltra = item.rarity === 'ultra_legendary';
                                    const ov = authoritativeMarketplace.overrides[item.id];
                                    const activeOffer = authoritativeMarketplace.offers.find(
                                      (o) =>
                                        o.active &&
                                        !o.paused &&
                                        !o.terminated &&
                                        (!o.expiresAtMs || o.expiresAtMs > Date.now()) &&
                                        Array.isArray(o.itemIds) &&
                                        o.itemIds.includes(item.id)
                                    );
                                    const baseCoins = ov ? ov.costCoins : item.creditCost;
                                    const baseDiamonds = ov
                                      ? ov.costDiamonds
                                      : item.diamondCost || 0;
                                    const discountMult = activeOffer
                                      ? Math.max(0.05, (100 - activeOffer.discountPercent) / 100)
                                      : 1;
                                    const effCoins = Math.max(0, Math.round(baseCoins * discountMult));
                                    const effDiamonds = Math.max(
                                      0,
                                      Math.round(baseDiamonds * discountMult)
                                    );
                                    const isUnlocked = profile.unlockedCosmetics.includes(item.id);
                                    const isEquipped =
                                      item.category === 'weapon_skin'
                                        ? ProgressionManager.getEffectiveSkinForWeapon(
                                            profile,
                                            item.targetWeaponId || selectedWeapon
                                          ) === item.id
                                        : profile.equipped[item.category] === item.id;
                                    const isSelectedCard = marketplaceSelectedItemId === item.id;

                                    const handleSelectAndPreviewItem = () => {
                                      AudioManager.playUiClick();
                                      setMarketplaceSelectedItemId(item.id);
                                      if (item.category === 'weapon_skin') {
                                        if (item.targetWeaponId) {
                                          onSelectWeapon(item.targetWeaponId);
                                        }
                                        setArmoryPreviewSkinId(item.id);
                                        setMarketplacePreviewMode('weapon');
                                      } else if (item.category === 'character_skin') {
                                        setMarketplaceSelectedCharSkinId(item.id);
                                        setMarketplacePreviewMode('character');
                                      } else {
                                        setMarketplacePreviewMode('weapon');
                                      }
                                    };

                                    return (
                                      <div
                                        key={item.id}
                                        data-testid={`marketplace-item-${item.id}`}
                                        onClick={handleSelectAndPreviewItem}
                                        className={`p-3 rounded-[2px] border flex flex-col justify-between gap-2 transition-all cursor-pointer ${
                                          isSelectedCard || isEquipped
                                            ? 'border-2 border-[#FFD600] bg-gradient-to-b from-[#231b38] via-[#171229] to-[#241b16] shadow-[0_0_15px_rgba(255,214,0,0.28)]'
                                            : isUltra
                                            ? 'border-2 border-[#00F0FF]/80 bg-gradient-to-b from-[#1e1738] via-[#0e1b2e] to-[#211810] hover:border-[#FFD600] shadow-[0_0_12px_rgba(0,240,255,0.22)]'
                                            : 'bg-[#13172B]/95 border-white/15 hover:border-white/35'
                                        }`}
                                      >
                                        <div className="space-y-1.5">
                                          {item.previewImageUrl && (
                                            <div className="relative w-full h-[96px] rounded-[2px] overflow-hidden border border-[#00F0FF]/50 bg-[#070912]">
                                              <img
                                                src={item.previewImageUrl}
                                                alt={item.name}
                                                className="w-full h-full object-cover object-center"
                                              />
                                              <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-[2px] bg-black/85 border border-[#00F0FF] font-mono text-[10px] font-bold text-[#FFD600] uppercase">
                                                ✦ {item.targetWeaponLabel}
                                              </div>
                                              <div className="absolute bottom-1 right-1.5 px-1.5 py-0.5 rounded-[2px] bg-black/85 font-mono text-[9px] text-[#00F0FF] font-bold uppercase">
                                                {isUnlocked
                                                  ? '✓ OWNED'
                                                  : `💎 ${effDiamonds.toLocaleString()} ♦ ONLY`}
                                              </div>
                                            </div>
                                          )}

                                          <div className="flex items-center justify-between gap-1.5">
                                            <span className="font-display font-bold text-[15px] text-white uppercase truncate">
                                              {item.name}
                                            </span>
                                            <span
                                              className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-bold uppercase shrink-0 ${
                                                isUltra
                                                  ? 'border border-[#00F0FF] bg-gradient-to-r from-[#f59e0b]/35 via-[#00f0ff]/35 to-[#facc15]/35 text-[#FFD600] shadow-[0_0_8px_rgba(0,240,255,0.4)]'
                                                  : item.rarity === 'mythic'
                                                  ? 'bg-fuchsia-950 text-fuchsia-300 border border-fuchsia-500/50'
                                                  : item.rarity === 'apex'
                                                  ? 'bg-amber-950 text-amber-300 border border-amber-500/50'
                                                  : 'bg-cyan-950 text-cyan-300 border border-cyan-500/40'
                                              }`}
                                            >
                                              {isUltra
                                                ? 'ULTRA LEGENDARY'
                                                : item.animated
                                                ? 'MYTHIC'
                                                : item.rarity || 'TACTICAL'}
                                            </span>
                                          </div>

                                          <p className="text-[12px] text-slate-300/95 leading-snug line-clamp-2">
                                            {item.description}
                                          </p>
                                        </div>

                                        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                                          {/* 3 Color Swatches */}
                                          <div className="flex items-center gap-1.5">
                                            <span
                                              className="w-4 h-4 rounded-full border border-white/30"
                                              style={{ backgroundColor: item.primaryHex }}
                                            />
                                            {item.secondaryHex && (
                                              <span
                                                className="w-4 h-4 rounded-full border border-white/30"
                                                style={{ backgroundColor: item.secondaryHex }}
                                              />
                                            )}
                                            <span
                                              className="w-4 h-4 rounded-full border border-white/30"
                                              style={{ backgroundColor: item.accentHex }}
                                            />
                                          </div>

                                          {/* Action Buttons: Ultra Legendary = Preview Only (No Purchase Option) + Dev Equip for Developer */}
                                          <div
                                            className="flex items-center gap-1.5"
                                            onClick={(e) => e.stopPropagation()}
                                          >
                                            {isUltra ? (
                                              <>
                                                <button
                                                  type="button"
                                                  data-testid={`marketplace-preview-${item.id}`}
                                                  onClick={() => {
                                                    handleSelectAndPreviewItem();
                                                    setMarketplaceFeedback(
                                                      `👁️ 3D Previewing ${item.name} on ${item.targetWeaponLabel}!`
                                                    );
                                                  }}
                                                  className={`min-h-[38px] h-[38px] px-2.5 rounded-[2px] font-display font-bold text-[12px] uppercase tracking-wider cursor-pointer flex items-center justify-center border ${
                                                    isSelectedCard
                                                      ? 'bg-[#00F0FF] text-slate-950 border-[#00F0FF]'
                                                      : 'bg-[#0B0D19] text-[#00F0FF] border-[#00F0FF]/60 hover:bg-[#00F0FF]/20'
                                                  }`}
                                                >
                                                  👁️ 3D
                                                </button>
                                                {isUnlocked ? (
                                                  <button
                                                    type="button"
                                                    data-testid={`marketplace-equip-${item.id}`}
                                                    onClick={() => {
                                                      AudioManager.playUiConfirm();
                                                      const targetWep =
                                                        item.targetWeaponId || selectedWeapon;
                                                      onSelectWeapon(targetWep);
                                                      setMarketplaceSelectedItemId(item.id);
                                                      setArmoryPreviewSkinId(item.id);
                                                      setMarketplacePreviewMode('weapon');
                                                      onEquipSkinForWeapon?.(targetWep, item.id);
                                                      setMarketplaceFeedback(
                                                        `Equipped ${item.name} on ${item.targetWeaponLabel}!`
                                                      );
                                                    }}
                                                    className={`min-h-[38px] h-[38px] px-3 rounded-[2px] font-display font-bold text-[12px] uppercase tracking-wider cursor-pointer flex items-center justify-center ${
                                                      isEquipped
                                                        ? 'bg-emerald-500 text-slate-950'
                                                        : 'bg-[#00F0FF] hover:brightness-110 text-[#09070f]'
                                                    }`}
                                                  >
                                                    {isEquipped ? '✓ EQUIPPED' : 'EQUIP NOW'}
                                                  </button>
                                                ) : isDeveloperAccess ? (
                                                  <button
                                                    type="button"
                                                    data-testid={`marketplace-equip-${item.id}`}
                                                    onClick={() => {
                                                      AudioManager.playUiConfirm();
                                                      const targetWep =
                                                        item.targetWeaponId || selectedWeapon;
                                                      onSelectWeapon(targetWep);
                                                      setMarketplaceSelectedItemId(item.id);
                                                      setArmoryPreviewSkinId(item.id);
                                                      setMarketplacePreviewMode('weapon');
                                                      onUnlockAllUltraLegendaries?.();
                                                      onEquipSkinForWeapon?.(targetWep, item.id);
                                                      setMarketplaceFeedback(
                                                        `👑 Owner Equipped ${item.name} on ${item.targetWeaponLabel}!`
                                                      );
                                                    }}
                                                    className="min-h-[38px] h-[38px] px-3 rounded-[2px] font-display font-bold text-[12px] uppercase tracking-wider cursor-pointer flex items-center justify-center bg-[#FFD600] hover:brightness-110 text-[#09070f]"
                                                  >
                                                    👑 DEV EQUIP
                                                  </button>
                                                ) : (
                                                  <button
                                                    type="button"
                                                    data-testid={`marketplace-buy-diamonds-${item.id}`}
                                                    onClick={() => {
                                                      const playerDiamonds = profile.diamonds ?? 0;
                                                      const targetWep =
                                                        item.targetWeaponId || selectedWeapon;
                                                      onSelectWeapon(targetWep);
                                                      setMarketplaceSelectedItemId(item.id);
                                                      setArmoryPreviewSkinId(item.id);
                                                      setMarketplacePreviewMode('weapon');
                                                      if (playerDiamonds < effDiamonds) {
                                                        AudioManager.playUiClick();
                                                        setMarketplaceFeedback(
                                                          `Insufficient Diamonds: need ${effDiamonds.toLocaleString()} Diamonds (you have ${playerDiamonds.toLocaleString()} Diamonds).`
                                                        );
                                                        return;
                                                      }
                                                      AudioManager.playUiConfirm();
                                                      onPurchaseWithCurrency?.(
                                                        item.id,
                                                        'diamonds',
                                                        targetWep,
                                                        effDiamonds
                                                      );
                                                    }}
                                                    className={`min-h-[38px] h-[38px] px-3 rounded-[2px] font-display font-black text-[12px] uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1 ${
                                                      (profile.diamonds ?? 0) < effDiamonds
                                                        ? 'bg-slate-800/90 text-cyan-300/80 border border-cyan-500/35 hover:border-cyan-400'
                                                        : 'bg-[#00F0FF] hover:brightness-110 text-[#09070f] shadow-[0_0_10px_rgba(0,240,255,0.3)]'
                                                    }`}
                                                  >
                                                    {activeOffer && (
                                                      <span className="line-through text-[10px] opacity-70">
                                                        {baseDiamonds.toLocaleString()}
                                                      </span>
                                                    )}
                                                    <span>
                                                      {(profile.diamonds ?? 0) < effDiamonds
                                                        ? `NEED ${effDiamonds.toLocaleString()} DIAMONDS`
                                                        : `${effDiamonds.toLocaleString()} DIAMONDS`}
                                                    </span>
                                                  </button>
                                                )}
                                              </>
                                            ) : isUnlocked ? (
                                              <button
                                                type="button"
                                                data-testid={`marketplace-equip-${item.id}`}
                                                onClick={() => {
                                                  AudioManager.playUiConfirm();
                                                  setMarketplaceSelectedItemId(item.id);
                                                  if (item.category === 'weapon_skin') {
                                                    setArmoryPreviewSkinId(item.id);
                                                    setMarketplacePreviewMode('weapon');
                                                    onEquipSkinForWeapon?.(
                                                      selectedWeapon,
                                                      item.id
                                                    );
                                                  } else {
                                                    if (item.category === 'character_skin') {
                                                      setMarketplaceSelectedCharSkinId(item.id);
                                                      setMarketplacePreviewMode('character');
                                                    }
                                                    onUnlockOrEquipCosmetic(item.id);
                                                  }
                                                  setMarketplaceFeedback(
                                                    `Equipped ${item.name}!`
                                                  );
                                                }}
                                                className={`min-h-[40px] h-[40px] px-4 rounded-[2px] font-display font-bold text-[13px] sm:text-[14px] uppercase tracking-wider cursor-pointer flex items-center justify-center ${
                                                  isEquipped
                                                    ? 'bg-emerald-500 text-slate-950'
                                                    : 'bg-[#00F0FF] hover:brightness-110 text-slate-950'
                                                }`}
                                              >
                                                {isEquipped ? '✓ EQUIPPED' : 'EQUIP NOW'}
                                              </button>
                                            ) : (
                                              <>
                                                <button
                                                  type="button"
                                                  data-testid={`marketplace-buy-coins-${item.id}`}
                                                  onClick={() => {
                                                    setMarketplaceSelectedItemId(item.id);
                                                    if (item.category === 'weapon_skin') {
                                                      setArmoryPreviewSkinId(item.id);
                                                      setMarketplacePreviewMode('weapon');
                                                    } else if (item.category === 'character_skin') {
                                                      setMarketplaceSelectedCharSkinId(item.id);
                                                      setMarketplacePreviewMode('character');
                                                    }
                                                    if (profile.credits < effCoins) {
                                                      AudioManager.playUiClick();
                                                      setMarketplaceFeedback(
                                                        `Insufficient N-Coins: need ${effCoins.toLocaleString()} N-Coins (you have ${profile.credits.toLocaleString()} N-Coins).`
                                                      );
                                                      return;
                                                    }
                                                    AudioManager.playUiConfirm();
                                                    if (onPurchaseWithCurrency) {
                                                      onPurchaseWithCurrency(
                                                        item.id,
                                                        'coins',
                                                        item.category === 'weapon_skin'
                                                          ? selectedWeapon
                                                          : undefined,
                                                        effCoins
                                                      );
                                                    } else {
                                                      onUnlockOrEquipCosmetic(item.id);
                                                    }
                                                  }}
                                                  className={`min-h-[40px] h-[40px] px-3 rounded-[2px] font-display font-bold text-[12px] sm:text-[13px] uppercase cursor-pointer flex items-center justify-center gap-1 ${
                                                    profile.credits < effCoins
                                                      ? 'bg-slate-800/90 text-amber-300/80 border border-amber-400/35 hover:border-amber-400'
                                                      : 'bg-[#FFD600] hover:brightness-110 text-[#09070f]'
                                                  }`}
                                                >
                                                  {activeOffer && (
                                                    <span className="line-through text-[10px] opacity-70">
                                                      {baseCoins.toLocaleString()}
                                                    </span>
                                                  )}
                                                  <span>
                                                    {profile.credits < effCoins
                                                      ? `NEED ${effCoins.toLocaleString()} N-COINS`
                                                      : `${effCoins.toLocaleString()} N-COINS`}
                                                  </span>
                                                </button>
                                                {effDiamonds > 0 && (
                                                  <button
                                                    type="button"
                                                    data-testid={`marketplace-buy-diamonds-${item.id}`}
                                                    onClick={() => {
                                                      const playerDiamonds = profile.diamonds ?? 0;
                                                      setMarketplaceSelectedItemId(item.id);
                                                      if (item.category === 'weapon_skin') {
                                                        setArmoryPreviewSkinId(item.id);
                                                        setMarketplacePreviewMode('weapon');
                                                      }
                                                      if (playerDiamonds < effDiamonds) {
                                                        AudioManager.playUiClick();
                                                        setMarketplaceFeedback(
                                                          `Insufficient Diamonds: need ${effDiamonds.toLocaleString()} Diamonds (you have ${playerDiamonds.toLocaleString()} Diamonds).`
                                                        );
                                                        return;
                                                      }
                                                      AudioManager.playUiConfirm();
                                                      onPurchaseWithCurrency?.(
                                                        item.id,
                                                        'diamonds',
                                                        item.category === 'weapon_skin'
                                                          ? selectedWeapon
                                                          : undefined,
                                                        effDiamonds
                                                      );
                                                    }}
                                                    className={`min-h-[40px] h-[40px] px-3 rounded-[2px] font-display font-bold text-[12px] sm:text-[13px] uppercase cursor-pointer flex items-center justify-center gap-1 ${
                                                      (profile.diamonds ?? 0) < effDiamonds
                                                        ? 'bg-slate-800/90 text-cyan-300/80 border border-cyan-500/35 hover:border-cyan-400'
                                                        : 'bg-[#00F0FF] hover:brightness-110 text-[#09070f]'
                                                    }`}
                                                  >
                                                    {activeOffer && (
                                                      <span className="line-through text-[10px] opacity-70">
                                                        {baseDiamonds.toLocaleString()}
                                                      </span>
                                                    )}
                                                    <span>
                                                      {(profile.diamonds ?? 0) < effDiamonds
                                                        ? `NEED ${effDiamonds.toLocaleString()} DIAMONDS`
                                                        : `${effDiamonds.toLocaleString()} DIAMONDS`}
                                                    </span>
                                                  </button>
                                                )}
                                              </>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {/* Supply Crates & One-Way Currency Exchange Packs */}
                              {filteredBundles.length > 0 && (
                                <div className="space-y-2 pt-2 border-t border-white/10">
                                  <div className="font-mono text-[#FFD600] font-bold text-[12px] uppercase tracking-wider">
                                    💎 ONE-WAY DIAMOND EXCHANGE &amp; MYTHIC SUPPLY CRATES
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {filteredBundles.map((bundle) => {
                                      const isClaimed =
                                        bundle.oneTimeOnly &&
                                        (profile.claimedBundles || []).includes(bundle.id);
                                      return (
                                        <div
                                          key={bundle.id}
                                          data-testid={`marketplace-bundle-${bundle.id}`}
                                          onClick={() => {
                                            AudioManager.playUiClick();
                                            setMarketplacePreviewMode('crate');
                                          }}
                                          className="p-3.5 rounded-[2px] bg-gradient-to-b from-[#1a1f38] to-[#13172B] border border-[#FFD600]/35 hover:border-[#FFD600] flex flex-col justify-between gap-2.5 cursor-pointer transition-colors"
                                        >
                                          <div>
                                            <div className="flex items-center justify-between gap-1">
                                              <span className="font-display font-bold text-[16px] text-white uppercase">
                                                {bundle.name}
                                              </span>
                                              <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-500/20 border border-amber-400/40 font-mono text-[10px] text-[#FFD600] font-bold uppercase shrink-0">
                                                {bundle.oneTimeOnly ? '1-TIME CRATE' : 'EXCHANGE'}
                                              </span>
                                            </div>
                                            <p className="text-[13px] text-slate-300 mt-1 leading-snug">
                                              {bundle.description}
                                            </p>
                                          </div>

                                          <button
                                            type="button"
                                            data-testid={`buy-bundle-${bundle.id}`}
                                            disabled={isClaimed}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (isClaimed) return;
                                              AudioManager.playUiConfirm();
                                              setMarketplacePreviewMode('crate');
                                              onPurchaseSupplyBundle?.(bundle.id);
                                              setMarketplaceFeedback(
                                                `Processed ${bundle.name}!`
                                              );
                                            }}
                                            className={`w-full min-h-[42px] h-[42px] px-4 rounded-[2px] font-display font-bold text-[14px] sm:text-[15px] uppercase tracking-wider flex items-center justify-center ${
                                              isClaimed
                                                ? 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed'
                                                : 'bg-gradient-to-r from-[#f59e0b] to-[#FFD600] hover:brightness-110 text-[#09070f] cursor-pointer'
                                            }`}
                                          >
                                            {isClaimed
                                              ? '✓ ALREADY CLAIMED'
                                              : bundle.costType === 'diamonds'
                                              ? `BUY WITH 💎 ${bundle.costAmount}`
                                              : `BUY WITH ${bundle.costAmount} N`}
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 55% RIGHT (Desktop & Landscape) / TOP (Portrait) STICKY 3D STAGE: Dedicated Non-Overlapping Top Bar + Full-Height 3D Stage + Sticky Bottom CTA */}
                      <div
                        className={`${
                          isMobileViewport && mobileViewFocus === 'catalogue'
                            ? 'hidden'
                            : isMobileViewport && mobileViewFocus === 'preview'
                            ? 'w-full flex-1 h-full'
                            : 'w-full sm:w-[54%] lg:w-[55%] h-[37%] min-h-[190px] max-h-[255px] sm:max-h-none sm:h-full'
                        } shrink-0 flex flex-col justify-between bg-[#0B0D19] relative overflow-hidden border-b sm:border-b-0 border-white/15`}
                      >
                        {/* Non-Overlapping Top Preview Header & Single-Row Weapon Selector Strip */}
                        <div className="shrink-0 px-2.5 sm:px-3 py-1.5 bg-[#0e1224] border-b border-white/10 z-20 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-display font-bold text-[12px] sm:text-[13px] text-white uppercase tracking-wider truncate">
                              {marketplacePreviewMode === 'character' ? (
                                <>
                                  OPERATOR PREVIEW:{' '}
                                  <span className="text-[#FFD600]">
                                    {COSMETIC_CATALOG.find(
                                      (c) => c.id === marketplaceSelectedCharSkinId
                                    )?.name || 'Operator Suit'}
                                  </span>
                                </>
                              ) : marketplacePreviewMode === 'crate' ? (
                                <>
                                  SUPPLY CRATE PREVIEW:{' '}
                                  <span className="text-[#FFD600]">MYTHIC SYNDICATE CACHE</span>
                                </>
                              ) : (
                                <>
                                  WEAPON PREVIEW:{' '}
                                  <span className="text-[#FFD600]">
                                    {marketplaceStageWeapon.name} ({activePreviewPalette.shortLabel})
                                  </span>
                                </>
                              )}
                            </div>
                            <span className="hidden sm:inline-block px-2 py-0.5 rounded-[2px] bg-black/70 border border-[#00F0FF]/40 font-mono text-[10px] font-bold text-[#00F0FF] uppercase shrink-0">
                              ✦{' '}
                              {selectedCatalogItem?.rarity === 'ultra_legendary' ||
                              activePreviewPalette.rarity === 'ultra_legendary'
                                ? 'ULTRA LEGENDARY 3D'
                                : selectedCatalogItem?.animated
                                ? 'MYTHIC ANIMATED'
                                : selectedCatalogItem?.rarity?.toUpperCase() || 'TACTICAL SPEC'}
                            </span>
                          </div>

                          {/* Single-Row Horizontal Scroll Selector Pills (Operator Suits when in character mode, Weapons otherwise) */}
                          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar whitespace-nowrap">
                            {marketplacePreviewMode === 'character'
                              ? COSMETIC_CATALOG.filter(
                                  (c) => c.category === 'character_skin'
                                ).map((suit) => {
                                  const isSelSuit = marketplaceSelectedCharSkinId === suit.id;
                                  return (
                                    <button
                                      key={`suit-pill-${suit.id}`}
                                      type="button"
                                      data-testid={`marketplace-suit-pill-${suit.id}`}
                                      onClick={() => {
                                        AudioManager.playUiClick();
                                        setMarketplaceSelectedCharSkinId(suit.id);
                                        setMarketplaceSelectedItemId(suit.id);
                                        setMarketplacePreviewMode('character');
                                      }}
                                      className={`min-h-[26px] px-2.5 py-0.5 rounded-[2px] font-display text-[11px] font-bold uppercase shrink-0 cursor-pointer transition-all ${
                                        isSelSuit
                                          ? 'bg-[#FFD600] text-[#09070f] shadow-[0_0_8px_rgba(255,214,0,0.4)]'
                                          : 'bg-[#0B0D19]/90 text-[#00F0FF] border border-[#00F0FF]/50 hover:border-[#FFD600] hover:text-white'
                                      }`}
                                    >
                                      {suit.name.split(' [')[0]}
                                    </button>
                                  );
                                })
                              : sortedMarketplaceWeapons.map((w) => {
                                  const ultraSkinId = getUltraLegendarySkinForWeapon(w.id);
                                  const isTarget = marketplaceStageWeaponId === w.id;
                                  return (
                                    <button
                                      key={`ultra-pill-${w.id}`}
                                      type="button"
                                      data-testid={`marketplace-weapon-pill-${w.id}`}
                                      onClick={() => {
                                        AudioManager.playUiClick();
                                        onSelectWeapon(w.id);
                                        if (ultraSkinId) {
                                          setArmoryPreviewSkinId(ultraSkinId);
                                          setMarketplaceSelectedItemId(ultraSkinId);
                                        }
                                        setMarketplacePreviewMode('weapon');
                                      }}
                                      className={`min-h-[26px] px-2 py-0.5 rounded-[2px] font-display text-[11px] font-bold uppercase shrink-0 cursor-pointer transition-all ${
                                        isTarget
                                          ? 'bg-[#FFD600] text-[#09070f] shadow-[0_0_8px_rgba(255,214,0,0.4)]'
                                          : ultraSkinId
                                          ? 'bg-[#0B0D19]/90 text-[#00F0FF] border border-[#00F0FF]/50 hover:border-[#FFD600] hover:text-white'
                                          : 'bg-[#0B0D19]/90 text-slate-300 border border-white/15 hover:border-[#00F0FF]/50 hover:text-white'
                                      }`}
                                    >
                                      {ultraSkinId
                                        ? `✦ ${getCardShortTitle(w)}`
                                        : getCardShortTitle(w)}
                                    </button>
                                  );
                                })}
                          </div>
                        </div>

                        <div className="flex-1 min-h-0 relative">
                          <WeaponPreview3D
                            weaponId={marketplaceStageWeaponId}
                            previewSubject={marketplacePreviewMode}
                            characterSkinId={marketplaceSelectedCharSkinId}
                            skinId={activePreviewSkinId}
                            skinAccentHex={activePreviewPalette.previewAccentCss}
                            showroom={true}
                            className="w-full h-full border-0 rounded-none"
                          />
                        </div>

                        {/* Sticky Bottom Primary Action Bar */}
                        <div className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-[#13172B] border-t border-white/15 z-20">
                          <div className="min-w-0">
                            <div className="font-mono text-[10px] sm:text-[11px] text-[#00F0FF] uppercase font-bold truncate">
                              {isSelectedUltra
                                ? 'SPECIAL WEAPON FINISH · DIAMONDS ONLY (6,000–10,000 ♦)'
                                : 'SELECTED STORE ITEM'}
                            </div>
                            <div className="font-display font-bold text-[13px] sm:text-[15px] text-white uppercase truncate">
                              {selectedCatalogItem?.name || marketplaceStageWeapon.name}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                setArmoryPreviewSkinId('wrap_factory_slate');
                                onEquipSkinForWeapon?.(
                                  marketplaceStageWeaponId,
                                  'wrap_factory_slate'
                                );
                                setMarketplaceFeedback(
                                  `Restored Factory Remastered finish on ${marketplaceStageWeapon.name}.`
                                );
                              }}
                              className="min-h-[34px] sm:min-h-[40px] h-[34px] sm:h-[40px] px-2.5 sm:px-3.5 rounded-[2px] bg-[#0B0D19] hover:bg-slate-900 border border-white/20 font-mono font-bold text-[11px] sm:text-[13px] text-slate-200 cursor-pointer"
                            >
                              Factory
                            </button>

                            <button
                              type="button"
                              data-testid="marketplace-primary-cta-btn"
                              onClick={() => {
                                if (!selectedCatalogItem) return;
                                AudioManager.playUiConfirm();
                                if (isSelectedUltra) {
                                  const targetWep =
                                    selectedCatalogItem.targetWeaponId || selectedWeapon;
                                  onSelectWeapon(targetWep);
                                  setArmoryPreviewSkinId(selectedCatalogItem.id);
                                  setMarketplacePreviewMode('weapon');
                                  if (isSelectedCatalogUnlocked) {
                                    onEquipSkinForWeapon?.(targetWep, selectedCatalogItem.id);
                                    setMarketplaceFeedback(
                                      `Equipped ${selectedCatalogItem.name} on ${selectedCatalogItem.targetWeaponLabel}!`
                                    );
                                    return;
                                  }
                                  if (isDeveloperAccess) {
                                    onUnlockAllUltraLegendaries?.();
                                    onEquipSkinForWeapon?.(targetWep, selectedCatalogItem.id);
                                    setMarketplaceFeedback(
                                      `👑 Owner Equipped ${selectedCatalogItem.name} on ${selectedCatalogItem.targetWeaponLabel}!`
                                    );
                                    return;
                                  }
                                  onPurchaseWithCurrency?.(
                                    selectedCatalogItem.id,
                                    'diamonds',
                                    targetWep
                                  );
                                  return;
                                }
                                if (isSelectedCatalogUnlocked) {
                                  if (
                                    selectedCatalogItem.category === 'weapon_skin' &&
                                    onEquipSkinForWeapon
                                  ) {
                                    onEquipSkinForWeapon(selectedWeapon, selectedCatalogItem.id);
                                  } else {
                                    onUnlockOrEquipCosmetic(selectedCatalogItem.id);
                                  }
                                  setMarketplaceFeedback(`Equipped ${selectedCatalogItem.name}!`);
                                } else if (onPurchaseWithCurrency) {
                                  onPurchaseWithCurrency(
                                    selectedCatalogItem.id,
                                    'coins',
                                    selectedCatalogItem.category === 'weapon_skin'
                                      ? selectedWeapon
                                      : undefined
                                  );
                                } else {
                                  onUnlockOrEquipCosmetic(selectedCatalogItem.id);
                                }
                              }}
                              className={`min-h-[34px] sm:min-h-[40px] h-[34px] sm:h-[40px] px-3 sm:px-4 rounded-[2px] font-display font-black text-[12px] sm:text-[14px] uppercase tracking-wider cursor-pointer ${
                                isSelectedUltra && !isSelectedCatalogUnlocked && !isDeveloperAccess
                                  ? 'bg-[#00F0FF] hover:brightness-110 text-[#09070f] shadow-[0_0_18px_rgba(0,240,255,0.4)]'
                                  : 'bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#FFD600] hover:brightness-110 text-[#09070f] shadow-[0_0_18px_rgba(255,214,0,0.4)]'
                              }`}
                            >
                              {isSelectedUltra
                                ? isSelectedCatalogEquipped
                                  ? `✓ EQUIPPED (${selectedCatalogItem?.targetWeaponLabel})`
                                  : isSelectedCatalogUnlocked
                                  ? `EQUIP NOW (${selectedCatalogItem?.targetWeaponLabel})`
                                  : isDeveloperAccess
                                  ? `👑 DEV EQUIP (${selectedCatalogItem?.targetWeaponLabel})`
                                  : `BUY 💎 ${(
                                      authoritativeMarketplace.overrides[selectedCatalogItem?.id || '']
                                        ?.costDiamonds ??
                                      selectedCatalogItem?.diamondCost ??
                                      6000
                                    ).toLocaleString()} ♦`
                                : isSelectedCatalogEquipped
                                ? '✓ EQUIPPED'
                                : isSelectedCatalogUnlocked
                                ? 'EQUIP NOW'
                                : `BUY (${selectedCatalogItem?.creditCost ?? 0} N)`}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })())}

              {/* SCREEN: CHALLENGES */}
              {activePanel === 'challenges' && (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400 font-mono">
                    <span>
                      DAILY RESET DATE (UTC): <strong className="text-white">{profile.dailyResetDateUtc}</strong>
                    </span>
                    <span>
                      PROGRESS INCREMENTS ONLY FROM GENUINE IN-MATCH EVENTS
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {profile.challenges.map((ch) => {
                      const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));
                      return (
                        <div
                          key={ch.id}
                          className={`p-3.5 rounded border space-y-2 ${
                            ch.completed
                              ? 'bg-emerald-950/30 border-emerald-500/50'
                              : 'bg-slate-900/75 border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display font-bold text-sm text-white">
                              {ch.title}
                            </span>
                            <span className="font-mono text-[10px] uppercase text-cyan-300">
                              {ch.category} · +{ch.rewardXp} XP / +{ch.rewardCredits} CR
                            </span>
                          </div>
                          <p className="text-slate-400 text-[11px]">{ch.description}</p>
                          <div className="w-full h-2 bg-slate-950 rounded overflow-hidden border border-slate-800">
                            <div
                              className={`h-full ${
                                ch.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="text-slate-300 tabular-nums">
                              {ch.progress} / {ch.target}
                            </span>
                            <span
                              className={
                                ch.completed ? 'text-emerald-400 font-bold' : 'text-slate-500'
                              }
                            >
                              {ch.completed ? 'COMPLETED' : 'IN PROGRESS'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SCREEN: PROFILE & CAREER STATISTICS */}
              {activePanel === 'profile' && (
                <div className="space-y-4 text-xs">
                  {/* Operator Identity & Unique Callsign Rename Card */}
                  <div className="p-3.5 rounded-lg bg-slate-900/90 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-mono text-cyan-400 uppercase font-bold">
                        REGISTERED OPERATOR IDENTITY · ID: {settings.playerId || 'LOCAL'}
                      </div>
                      <div className="text-base font-display font-bold text-white">
                        CALLSIGN: {settings.playerName}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label="New Operator Callsign"
                        data-testid="profile-rename-input"
                        maxLength={16}
                        value={renameCallsignDraft}
                        onChange={(e) => setRenameCallsignDraft(e.target.value)}
                        className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded font-mono text-xs text-white w-44"
                      />
                      <button
                        type="button"
                        data-testid="profile-rename-btn"
                        disabled={renameSubmitting}
                        onClick={handleRenameCallsign}
                        className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold text-xs cursor-pointer"
                      >
                        {renameSubmitting ? 'Updating...' : 'Change Callsign'}
                      </button>
                    </div>
                    {renameStatusMsg && (
                      <div
                        className={`w-full text-[11px] font-mono ${
                          renameStatusMsg.ok ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {renameStatusMsg.text}
                      </div>
                    )}
                  </div>

                  {/* Cloud Account, Guest Upgrade, Security & Support Quick Actions */}
                  <div className="p-3.5 rounded-lg bg-[#11162a] border border-white/15 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-mono text-[#facc15] uppercase font-bold">
                        CLOUD ACCOUNT &amp; SECURITY STATUS ·{' '}
                        {accountInfo.isOwner
                          ? 'OWNER CLEARANCE'
                          : accountInfo.accountType === 'guest'
                          ? 'GUEST SESSION'
                          : 'REGISTERED ACCOUNT'}
                      </div>
                      <div className="text-xs text-slate-300">
                        {accountInfo.accountType === 'guest'
                          ? 'Playing on a Guest session. Upgrade to a permanent Registered Account to protect your callsign, XP, N-Coins, Diamonds & skins across devices.'
                          : `Signed in as ${accountInfo.email || settings.playerName} (${
                              accountInfo.emailVerified ? 'Verified ✓' : 'Unverified'
                            }).`}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {accountInfo.accountType === 'guest' && (
                        <button
                          type="button"
                          data-testid="profile-upgrade-guest-btn"
                          onClick={() => {
                            setAccountGateView(
                              settings.sessionToken ? 'upgrade_guest' : 'entry_choice'
                            );
                            setAccountGateOpen(true);
                          }}
                          className="px-3.5 py-1.5 rounded bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#050811] font-display font-black text-xs uppercase cursor-pointer"
                        >
                          Upgrade Guest / Create Account
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="profile-open-account-gate-btn"
                        onClick={() => {
                          setAccountGateView('entry_choice');
                          setAccountGateOpen(true);
                        }}
                        className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-white/20 text-white font-mono text-xs cursor-pointer"
                      >
                        Log In / Switch Account
                      </button>
                      <button
                        type="button"
                        data-testid="profile-open-security-btn"
                        onClick={() => {
                          setNewsReportTab('account_security');
                          setNewsReportModalOpen(true);
                        }}
                        className="px-3 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-mono text-xs cursor-pointer"
                      >
                        Security &amp; Sessions
                      </button>
                      {accountInfo.isOwner && (
                        <button
                          type="button"
                          data-testid="profile-open-dev-console-btn"
                          onClick={() => setDeveloperConsoleOpen(true)}
                          className="px-3 py-1.5 rounded bg-emerald-500 text-[#050811] font-display font-black text-xs uppercase cursor-pointer"
                        >
                          Developer Console
                        </button>
                      )}
                    </div>
                  </div>


                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
                    <div className="p-3 bg-slate-900 rounded border border-slate-800">
                      <span className="text-slate-400 block">OPERATIVE LEVEL</span>
                      <span className="text-xl font-bold text-cyan-300">
                        LVL {profile.level} ({profile.xp} XP)
                      </span>
                    </div>
                    <div className="p-3 bg-slate-900 rounded border border-slate-800">
                      <span className="text-slate-400 block">ELIMINATIONS / K/D</span>
                      <span className="text-xl font-bold text-white">
                        {profile.eliminations} (
                        {(profile.eliminations / Math.max(1, profile.deaths)).toFixed(2)})
                      </span>
                    </div>
                    <div className="p-3 bg-slate-900 rounded border border-slate-800">
                      <span className="text-slate-400 block">HEADSHOTS</span>
                      <span className="text-xl font-bold text-amber-300">
                        {profile.headshots}
                      </span>
                    </div>
                    <div className="p-3 bg-slate-900 rounded border border-slate-800">
                      <span className="text-slate-400 block">SHOT ACCURACY</span>
                      <span className="text-xl font-bold text-emerald-300">
                        {profile.shotsFired > 0
                          ? `${Math.round((profile.shotsHit / profile.shotsFired) * 100)}%`
                          : '100%'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums">
                    <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800">
                      <span className="text-slate-400 block">MATCHES / WINS</span>
                      <span className="text-white font-semibold">
                        {profile.totalMatches} / {profile.wins}
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800">
                      <span className="text-slate-400 block">HIGHEST STREAK</span>
                      <span className="text-white font-semibold">{profile.highestStreak}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800">
                      <span className="text-slate-400 block">SLIDE-HOPS</span>
                      <span className="text-white font-semibold">{profile.slideHops}</span>
                    </div>
                    <div className="p-2.5 bg-slate-900/60 rounded border border-slate-800">
                      <span className="text-slate-400 block">TIME PLAYED</span>
                      <span className="text-white font-semibold">
                        {Math.floor(profile.timePlayedSec / 60)}m {profile.timePlayedSec % 60}s
                      </span>
                    </div>
                  </div>

                  {/* Recent Match History */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-cyan-400 font-semibold">
                        RECENT RECORDED MATCHES (LOCAL CAREER STORE)
                      </span>
                      <button
                        type="button"
                        onClick={onResetProfile}
                        className="px-2.5 py-1 bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 rounded font-mono text-rose-200 cursor-pointer"
                      >
                        Reset Local Career Stats
                      </button>
                    </div>
                    {profile.recentMatches.length === 0 ? (
                      <div className="p-3 bg-slate-900/60 border border-slate-800 rounded text-slate-400 font-mono">
                        No matches recorded yet. Deploy into Training Range or Quick Play to log
                        career statistics.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left font-mono text-[11px] tabular-nums">
                          <thead>
                            <tr className="border-b border-slate-800 text-slate-400">
                              <th className="py-1.5">MODE</th>
                              <th className="py-1.5">RESULT</th>
                              <th className="py-1.5">ELIMS</th>
                              <th className="py-1.5">DEATHS</th>
                              <th className="py-1.5">ACCURACY</th>
                              <th className="py-1.5 text-right">SCORE</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {profile.recentMatches.map((m) => (
                              <tr key={m.id}>
                                <td className="py-1.5 uppercase text-cyan-300">{m.mode}</td>
                                <td className="py-1.5 text-white">{m.result}</td>
                                <td className="py-1.5">{m.kills}</td>
                                <td className="py-1.5">{m.deaths}</td>
                                <td className="py-1.5">{m.accuracyPct}%</td>
                                <td className="py-1.5 text-right font-bold">{m.score}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SCREEN: LEADERBOARDS */}
              {activePanel === 'leaderboards' && (
                <div className="space-y-4 text-xs">
                  <div className="p-3 bg-slate-900 border border-amber-500/30 rounded font-mono text-amber-200">
                    <strong>HONEST DATA NOTICE:</strong> Global cross-server cloud leaderboards are
                    unavailable in standalone/LAN mode. Showing real live server room participants
                    and verified local career records below.
                  </div>

                  <div className="space-y-2">
                    <div className="font-mono text-cyan-400 font-semibold">
                      LOCAL OPERATIVE CAREER STANDING
                    </div>
                    <table className="w-full text-left font-mono text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400">
                          <th className="py-2">CALLSIGN</th>
                          <th className="py-2">LEVEL</th>
                          <th className="py-2">CAREER ELIMS</th>
                          <th className="py-2">HEADSHOTS</th>
                          <th className="py-2 text-right">WINS</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="bg-cyan-950/30 text-white">
                          <td className="py-2 font-bold text-cyan-300">{settings.playerName}</td>
                          <td className="py-2">LVL {profile.level}</td>
                          <td className="py-2">{profile.eliminations}</td>
                          <td className="py-2">{profile.headshots}</td>
                          <td className="py-2 text-right font-bold">{profile.wins}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SCREEN: COMPLETE 11-TAB SETTINGS CENTER */}
              {(activePanel === 'settings' || activePanel === 'controls') && (
                <div className="space-y-4 text-xs">
                  {/* Settings Tabs */}
                  <div className="flex flex-wrap items-center gap-1 pb-2.5 border-b border-slate-800">
                    {(
                      [
                        ['general', 'General'],
                        ['appearance', 'Appearance & Theme'],
                        ['controls', 'Controls'],
                        ['keybindings', 'Keybindings'],
                        ['audio', 'Audio'],
                        ['video', 'Video'],
                        ['device_intel', 'Device & Performance'],
                        ['crosshair', 'Crosshair'],
                        ['controller', 'Controller'],
                        ['touch', 'Touch Controls'],
                        ['accessibility', 'Accessibility'],
                        ['gameplay', 'Gameplay'],
                      ] as Array<[SettingsTabId, string]>
                    ).map(([tId, label]) => (
                      <button
                        key={tId}
                        type="button"
                        data-testid={`settings-tab-${tId}`}
                        onClick={() => setSettingsTab(tId)}
                        className={`px-2.5 py-1.5 rounded font-mono transition-colors cursor-pointer ${
                          settingsTab === tId
                            ? 'bg-cyan-500 text-slate-950 font-bold'
                            : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* TAB 1: GENERAL & UNIQUE CALLSIGN REGISTRY */}
                  {settingsTab === 'general' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-3">
                        <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-2">
                          <label htmlFor="gen-name" className="block text-cyan-400 font-mono font-bold">
                            UNIQUE OPERATOR CALLSIGN (GLOBAL REGISTRY)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              id="gen-name"
                              data-testid="rename-callsign-input"
                              type="text"
                              maxLength={16}
                              value={renameCallsignDraft}
                              onChange={(e) => setRenameCallsignDraft(e.target.value)}
                              className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-700 rounded font-mono text-white"
                            />
                            <button
                              type="button"
                              data-testid="rename-callsign-btn"
                              disabled={renameSubmitting}
                              onClick={handleRenameCallsign}
                              className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold cursor-pointer"
                            >
                              {renameSubmitting ? 'Checking...' : 'Update Callsign'}
                            </button>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            3–16 chars · Letters, numbers, and underscores · Globally unique (case-insensitive)
                          </div>
                          {renameStatusMsg && (
                            <div
                              data-testid="rename-callsign-status"
                              className={`text-[11px] font-mono ${
                                renameStatusMsg.ok ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {renameStatusMsg.text}
                            </div>
                          )}
                        </div>

                        <div>
                          <label htmlFor="gen-hudscale" className="flex justify-between text-slate-300">
                            <span>HUD Scale</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(settings.hudScale * 100)}%
                            </span>
                          </label>
                          <input
                            id="gen-hudscale"
                            type="range"
                            min={0.8}
                            max={1.25}
                            step={0.05}
                            value={settings.hudScale}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, hudScale: Number(e.target.value) })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.showFps}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, showFps: e.target.checked })
                            }
                          />
                          <span>Show Live Frame Rate (FPS)</span>
                        </label>
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.showPing}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, showPing: e.target.checked })
                            }
                          />
                          <span>Show Network Ping (RTT ms)</span>
                        </label>
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.showDiagnostics}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, showDiagnostics: e.target.checked })
                            }
                          />
                          <span>Show Full Network &amp; Frame Diagnostics</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* TAB 1B: APPEARANCE & THEME SWITCHER */}
                  {settingsTab === 'appearance' && (
                    <div className="space-y-4" data-testid="theme-switcher-panel">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                        <div>
                          <div className="font-mono font-bold text-cyan-400">
                            TACTICAL INTERFACE THEME &amp; ACCENT CUSTOMIZATION
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Updates menu surfaces, active borders, lobby cards, and HUD accents in real time
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid="reset-theme-default-btn"
                          onClick={() => {
                            AudioManager.playUiConfirm();
                            onUpdateSettings({
                              ...settings,
                              theme: 'zero_cyan',
                              customAccentColor: '#06b6d4',
                            });
                          }}
                          className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 font-mono text-[11px] text-slate-200 cursor-pointer"
                        >
                          Reset to Default (Zero Cyan)
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {[
                          ...Object.values(THEME_CATALOG),
                          {
                            id: 'custom' as ThemeId,
                            name: 'CUSTOM THEME',
                            subtitle: 'Operator-Defined Tactical Accent',
                            accent: settings.customAccentColor || '#06b6d4',
                            accentLight: settings.customAccentColor || '#22d3ee',
                            accentDark: settings.customAccentColor || '#0891b2',
                            accentSurface: '#0f172a',
                            secondary: '#8b5cf6',
                            bgTint: '#090c12',
                          },
                        ].map((th) => {
                          const isSel = (settings.theme || 'zero_cyan') === th.id;
                          const displayAccent =
                            th.id === 'custom'
                              ? settings.customAccentColor || '#06b6d4'
                              : th.accent;
                          return (
                            <button
                              key={th.id}
                              type="button"
                              data-testid={`theme-card-${th.id}`}
                              onClick={() => {
                                AudioManager.playUiConfirm();
                                onUpdateSettings({
                                  ...settings,
                                  theme: th.id as ThemeId,
                                });
                              }}
                              className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                                isSel
                                  ? 'bg-slate-900 border-cyan-400 ring-1 ring-cyan-400/50 text-white'
                                  : 'bg-slate-950/85 border-slate-800 text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <span className="font-display font-bold text-sm text-white">
                                    {th.name}
                                  </span>
                                  <span
                                    className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                                    style={{ backgroundColor: displayAccent }}
                                  />
                                </div>
                                <p className="text-[11px] text-slate-400">{th.subtitle}</p>
                              </div>
                              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 font-mono text-[10px]">
                                <span style={{ color: displayAccent }}>{displayAccent}</span>
                                <span className={isSel ? 'text-cyan-300 font-bold' : 'text-slate-500'}>
                                  {isSel ? 'ACTIVE THEME' : 'SELECT'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Accent Color Picker */}
                      <div className="p-3.5 rounded-lg bg-slate-900/75 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="font-mono font-bold text-white">
                            CUSTOM ACCENT COLOR PICKER
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Select any hex color to activate the Custom Theme with automatic readability clamping
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="Custom Accent Color Picker"
                            data-testid="custom-accent-color-picker"
                            value={settings.customAccentColor || '#06b6d4'}
                            onChange={(e) =>
                              onUpdateSettings({
                                ...settings,
                                theme: 'custom',
                                customAccentColor: e.target.value,
                              })
                            }
                            className="w-9 h-8 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                          />
                          <input
                            type="text"
                            data-testid="custom-accent-color-input"
                            maxLength={7}
                            value={settings.customAccentColor || '#06b6d4'}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (/^#[0-9A-Fa-f]{0,6}$/.test(val)) {
                                onUpdateSettings({
                                  ...settings,
                                  theme: 'custom',
                                  customAccentColor: val,
                                });
                              }
                            }}
                            className="w-24 px-2.5 py-1 bg-slate-950 border border-slate-700 rounded font-mono text-xs text-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: CONTROLS (MOUSE) */}
                  {settingsTab === 'controls' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-3">
                        <div>
                          <label htmlFor="sens-slider" className="flex justify-between text-slate-300">
                            <span>Overall Mouse Look Sensitivity</span>
                            <span className="font-mono tabular-nums">
                              {settings.mouseSensitivity.toFixed(2)}
                            </span>
                          </label>
                          <input
                            id="sens-slider"
                            type="range"
                            min={0.2}
                            max={2.5}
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

                        <div>
                          <label htmlFor="sens-h-slider" className="flex justify-between text-slate-300">
                            <span>Horizontal Sensitivity Multiplier</span>
                            <span className="font-mono tabular-nums">
                              {settings.horizontalSensMultiplier.toFixed(2)}x
                            </span>
                          </label>
                          <input
                            id="sens-h-slider"
                            type="range"
                            min={0.4}
                            max={2.0}
                            step={0.05}
                            value={settings.horizontalSensMultiplier}
                            onChange={(e) =>
                              onUpdateSettings({
                                ...settings,
                                horizontalSensMultiplier: Number(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div>
                          <label htmlFor="sens-v-slider" className="flex justify-between text-slate-300">
                            <span>Vertical Sensitivity Multiplier</span>
                            <span className="font-mono tabular-nums">
                              {settings.verticalSensMultiplier.toFixed(2)}x
                            </span>
                          </label>
                          <input
                            id="sens-v-slider"
                            type="range"
                            min={0.4}
                            max={2.0}
                            step={0.05}
                            value={settings.verticalSensMultiplier}
                            onChange={(e) =>
                              onUpdateSettings({
                                ...settings,
                                verticalSensMultiplier: Number(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div>
                          <label htmlFor="ads-slider" className="flex justify-between text-slate-300">
                            <span>ADS Zoom Sensitivity Multiplier</span>
                            <span className="font-mono tabular-nums">
                              {settings.adsSensitivity.toFixed(2)}
                            </span>
                          </label>
                          <input
                            id="ads-slider"
                            type="range"
                            min={0.2}
                            max={1.5}
                            step={0.05}
                            value={settings.adsSensitivity}
                            onChange={(e) =>
                              onUpdateSettings({
                                ...settings,
                                adsSensitivity: Number(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="p-2.5 rounded bg-slate-900/90 border border-amber-500/35 space-y-2">
                          <div className="font-mono text-amber-400 font-semibold text-[11px]">
                            CLOSE-RANGE AUTO AIM &amp; AUTO FIRE (BALANCED)
                          </div>
                          <label className="flex items-center gap-2 text-amber-200 cursor-pointer">
                            <input
                              type="checkbox"
                              data-testid="toggle-auto-aim"
                              checked={settings.autoAim ?? true}
                              onChange={(e) =>
                                onUpdateSettings({
                                  ...settings,
                                  autoAim: e.target.checked,
                                })
                              }
                            />
                            <span>
                              Auto Aim (Subtle Short-Range Aim Assist · Stops Completely When Off)
                            </span>
                          </label>
                          <label className="flex items-center gap-2 text-amber-200 cursor-pointer">
                            <input
                              type="checkbox"
                              data-testid="toggle-auto-fire"
                              checked={settings.autoFire ?? true}
                              onChange={(e) =>
                                onUpdateSettings({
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
                            />
                            <span>
                              Close-Range Auto Fire (Fires When Visible Enemy Enters Close Range)
                            </span>
                          </label>
                        </div>

                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.invertY}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, invertY: e.target.checked })
                            }
                          />
                          <span>Invert Vertical Mouse Look (Y-Axis)</span>
                        </label>
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.invertX}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, invertX: e.target.checked })
                            }
                          />
                          <span>Invert Horizontal Mouse Look (X-Axis)</span>
                        </label>
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.toggleAds}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, toggleAds: e.target.checked })
                            }
                          />
                          <span>Toggle ADS on Right-Click (Instead of Hold)</span>
                        </label>

                        <div className="pt-2 border-t border-slate-800 space-y-2">
                          <div className="font-mono text-cyan-400 font-semibold text-[11px]">
                            MOVEMENT, SPRINT &amp; SLIDE ERGONOMICS
                          </div>
                          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              data-testid="double-tap-sprint-checkbox"
                              checked={settings.doubleTapSprint ?? true}
                              onChange={(e) =>
                                onUpdateSettings({
                                  ...settings,
                                  doubleTapSprint: e.target.checked,
                                })
                              }
                            />
                            <span>Double-Tap W to Sprint (Hold 2nd Press to Continue Sprinting)</span>
                          </label>

                          <div>
                            <label
                              htmlFor="dt-sprint-window"
                              className="flex justify-between text-slate-300"
                            >
                              <span>Double-Tap W Detection Window</span>
                              <span className="font-mono text-cyan-300 tabular-nums">
                                {settings.doubleTapSprintWindowMs ?? 260} ms
                              </span>
                            </label>
                            <input
                              id="dt-sprint-window"
                              type="range"
                              min={180}
                              max={400}
                              step={10}
                              value={settings.doubleTapSprintWindowMs ?? 260}
                              onChange={(e) =>
                                onUpdateSettings({
                                  ...settings,
                                  doubleTapSprintWindowMs: Number(e.target.value),
                                })
                              }
                              className="w-full accent-cyan-400"
                            />
                          </div>

                          <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              data-testid="shift-slide-checkbox"
                              checked={settings.shiftSlideEnabled ?? true}
                              onChange={(e) =>
                                onUpdateSettings({
                                  ...settings,
                                  shiftSlideEnabled: e.target.checked,
                                })
                              }
                            />
                            <span>Single-Press Shift Initiates Slide When Moving at Speed</span>
                          </label>
                        </div>

                        {onOpenHudEditor && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={onOpenHudEditor}
                              className="w-full py-2 px-3 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-200 font-mono font-bold text-xs uppercase cursor-pointer"
                            >
                              Customize Mobile HUD Layout
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: KEYBINDINGS */}
                  {settingsTab === 'keybindings' && (
                    <div className="space-y-3">
                      <p className="text-slate-400">
                        Click any keybinding below to rebind. Press Escape to cancel.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(Object.keys(settings.keybinds) as Array<keyof KeybindConfig>).map(
                          (action) => (
                            <div
                              key={action}
                              className="flex items-center justify-between px-3 py-2 bg-slate-900 border border-slate-800 rounded"
                            >
                              <span className="uppercase font-mono text-slate-300">{action}</span>
                              <button
                                type="button"
                                onClick={() => setListeningKey(action)}
                                className={`px-3 py-1 font-mono rounded border cursor-pointer ${
                                  listeningKey === action
                                    ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                                    : 'bg-slate-950 text-cyan-300 border-slate-700 hover:border-cyan-400'
                                }`}
                              >
                                {listeningKey === action
                                  ? 'PRESS KEY...'
                                  : settings.keybinds[action]}
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: AUDIO */}
                  {settingsTab === 'audio' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-3">
                        <div>
                          <label htmlFor="vol-master" className="flex justify-between text-slate-300">
                            <span>Master Audio Volume</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(settings.masterVolume * 100)}%
                            </span>
                          </label>
                          <input
                            id="vol-master"
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={settings.masterVolume}
                            onChange={(e) =>
                              onUpdateSettings({
                                ...settings,
                                masterVolume: Number(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div>
                          <label htmlFor="vol-sfx" className="flex justify-between text-slate-300">
                            <span>Combat &amp; Effects Master SFX</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(settings.sfxVolume * 100)}%
                            </span>
                          </label>
                          <input
                            id="vol-sfx"
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={settings.sfxVolume}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div>
                          <label htmlFor="vol-weapon" className="flex justify-between text-slate-300">
                            <span>Weapon Fire &amp; Reload Volume</span>
                            <span className="font-mono tabular-nums">
                              {Math.round((settings.weaponVolume ?? 0.9) * 100)}%
                            </span>
                          </label>
                          <input
                            id="vol-weapon"
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={settings.weaponVolume ?? 0.9}
                            onChange={(e) =>
                              onUpdateSettings({
                                ...settings,
                                weaponVolume: Number(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div>
                          <label htmlFor="vol-move" className="flex justify-between text-slate-300">
                            <span>Footsteps, Jump, Slide &amp; Landing</span>
                            <span className="font-mono tabular-nums">
                              {Math.round((settings.movementVolume ?? 0.75) * 100)}%
                            </span>
                          </label>
                          <input
                            id="vol-move"
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={settings.movementVolume ?? 0.75}
                            onChange={(e) =>
                              onUpdateSettings({
                                ...settings,
                                movementVolume: Number(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label htmlFor="vol-ui" className="flex justify-between text-slate-300">
                            <span>Interface &amp; Hitmarker Volume</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(settings.uiVolume * 100)}%
                            </span>
                          </label>
                          <input
                            id="vol-ui"
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={settings.uiVolume}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, uiVolume: Number(e.target.value) })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div>
                          <label htmlFor="vol-music" className="flex justify-between text-slate-300">
                            <span>Tactical Synth Music Volume</span>
                            <span className="font-mono tabular-nums">
                              {Math.round((settings.musicVolume ?? 0.5) * 100)}%
                            </span>
                          </label>
                          <input
                            id="vol-music"
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={settings.musicVolume ?? 0.5}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div>
                          <label htmlFor="vol-ambient" className="flex justify-between text-slate-300">
                            <span>Foundry Ambient Atmosphere</span>
                            <span className="font-mono tabular-nums">
                              {Math.round((settings.ambientVolume ?? 0.45) * 100)}%
                            </span>
                          </label>
                          <input
                            id="vol-ambient"
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={settings.ambientVolume ?? 0.45}
                            onChange={(e) =>
                              onUpdateSettings({
                                ...settings,
                                ambientVolume: Number(e.target.value),
                              })
                            }
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer pt-2">
                          <input
                            type="checkbox"
                            checked={settings.muted}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, muted: e.target.checked })
                            }
                          />
                          <span>Mute All Audio Synthesizer Output [M]</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* TAB 5: VIDEO */}
                  {settingsTab === 'video' && (() => {
                    AdaptiveGraphicsManager.syncFromSettings(settings);
                    const perfDiag = AdaptiveGraphicsManager.getDiagnosticsSnapshot();
                    return (
                    <div className="space-y-4">
                      {/* Adaptive Performance Engine Status & Quick Controls */}
                      <div className="p-3 rounded-lg border border-cyan-500/35 bg-slate-900/80 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="font-mono font-bold text-cyan-400 text-[11px] flex flex-wrap items-center gap-2">
                            <span>ADAPTIVE PERFORMANCE ENGINE</span>
                            <span
                              data-testid="active-graphics-badge"
                              className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 text-[10px]"
                            >
                              {perfDiag.badge}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300">
                            Detected Hardware:{' '}
                            <span className="text-white font-medium">
                              {perfDiag.deviceCategoryLabel}
                            </span>{' '}
                            · Active Profile:{' '}
                            <span className="text-cyan-300 font-medium">
                              {perfDiag.activeProfileLabel}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            Scale {Math.round(perfDiag.metrics.dynamicRenderScale * 100)}% ·{' '}
                            {perfDiag.shadowsEnabled
                              ? `Shadows ${perfDiag.shadowMapSizeApplied || 1024}px`
                              : 'Shadows Off (High-Contrast Studio Lighting)'}{' '}
                            · WebGL{perfDiag.webglVersion || 2}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid="reset-graphics-auto-btn"
                            onClick={() => {
                              const rec = AdaptiveGraphicsManager.getDetectedProfileId();
                              const isMobileRec =
                                rec === 'safe_mobile' || rec === 'balanced_mobile';
                              onUpdateSettings({
                                ...settings,
                                graphicsQuality: 'auto',
                                adaptiveDynamicResolution: true,
                                renderScale: isMobileRec ? 0.8 : 1.0,
                                fpsCap: 0,
                                particlesEnabled: true,
                                tracersEnabled: true,
                              });
                            }}
                            className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono font-bold text-[11px] cursor-pointer"
                          >
                            Reset to AUTO
                          </button>
                          <button
                            type="button"
                            data-testid="apply-rtx3060-profile-btn"
                            onClick={() =>
                              onUpdateSettings({
                                ...settings,
                                graphicsQuality: 'high',
                                adaptiveDynamicResolution: false,
                                renderScale: 1.0,
                                fpsCap: 165,
                                shadowResolution: 2048,
                                anisotropy: 16,
                                antialiasing: true,
                                shadowsEnabled: true,
                                particlesEnabled: true,
                                tracersEnabled: true,
                              })
                            }
                            className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold text-[11px] cursor-pointer"
                          >
                            Apply PC High (1080p/165Hz)
                          </button>
                        </div>

                        {/* PC GPU & Live Render Diagnostics Strip */}
                        <div
                          data-testid="pc-gpu-diagnostics-card"
                          className="w-full pt-2.5 mt-1 border-t border-slate-800/90 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[10px] font-mono"
                        >
                          <div className="p-2 rounded bg-slate-950/70 border border-slate-800/80">
                            <div className="text-slate-400 uppercase tracking-wider text-[9px]">
                              WebGL GPU Adapter
                            </div>
                            <div
                              data-testid="diag-gpu-renderer"
                              className="text-slate-100 font-semibold truncate mt-0.5"
                              title={perfDiag.gpuRenderer || 'Browser-masked WebGL adapter'}
                            >
                              {perfDiag.gpuRenderer || 'Browser-masked WebGL adapter'}
                            </div>
                            <div className="text-slate-500 text-[9px] mt-0.5">
                              WebGL{perfDiag.webglVersion || 2} · Max Tex {perfDiag.maxTextureSize}px
                            </div>
                          </div>

                          <div className="p-2 rounded bg-slate-950/70 border border-slate-800/80">
                            <div className="text-slate-400 uppercase tracking-wider text-[9px]">
                              Internal Render Buffer
                            </div>
                            <div
                              data-testid="diag-render-buffer"
                              className="text-cyan-300 font-semibold mt-0.5"
                            >
                              {perfDiag.internalBufferWidth}×{perfDiag.internalBufferHeight} px
                            </div>
                            <div className="text-slate-500 text-[9px] mt-0.5">
                              Viewport {perfDiag.viewportWidth}×{perfDiag.viewportHeight} · DPR{' '}
                              {perfDiag.effectivePixelRatio.toFixed(2)}x ·{' '}
                              {Math.round(perfDiag.metrics.dynamicRenderScale * 100)}%
                            </div>
                          </div>

                          <div className="p-2 rounded bg-slate-950/70 border border-slate-800/80">
                            <div className="text-slate-400 uppercase tracking-wider text-[9px]">
                              Frame Pacing
                            </div>
                            <div className="text-emerald-300 font-semibold mt-0.5">
                              {perfDiag.metrics.sampleCount > 0
                                ? `${Math.round(perfDiag.metrics.avgFps)} FPS`
                                : 'Warming up…'}
                            </div>
                            <div className="text-slate-500 text-[9px] mt-0.5">
                              Avg {perfDiag.metrics.avgFrameMs.toFixed(1)}ms · P95{' '}
                              {perfDiag.metrics.p95FrameMs.toFixed(1)}ms
                            </div>
                          </div>

                          <div className="p-2 rounded bg-slate-950/70 border border-slate-800/80">
                            <div className="text-slate-400 uppercase tracking-wider text-[9px]">
                              3D Draw Telemetry
                            </div>
                            <div className="text-amber-300 font-semibold mt-0.5">
                              {perfDiag.drawCalls} calls ·{' '}
                              {(perfDiag.triangles / 1000).toFixed(1)}k tris
                            </div>
                            <div className="text-slate-500 text-[9px] mt-0.5">
                              {perfDiag.geometries} geo · {perfDiag.textures} tex
                            </div>
                          </div>
                        </div>

                        {!perfDiag.isMobile && (
                          <div
                            data-testid="windows-gpu-guidance"
                            className={`w-full px-2.5 py-2 rounded border text-[10px] leading-relaxed ${
                              perfDiag.isLikelyIntegratedOnDesktop
                                ? 'bg-amber-950/40 border-amber-500/40 text-amber-200'
                                : 'bg-slate-950/50 border-slate-800 text-slate-400'
                            }`}
                          >
                            <span className="font-mono font-bold uppercase tracking-wide mr-1.5">
                              {perfDiag.isLikelyIntegratedOnDesktop
                                ? 'Dedicated GPU Notice:'
                                : 'GPU Context Note:'}
                            </span>
                            WebGL automatically requests{' '}
                            <code className="text-cyan-300">powerPreference: &quot;high-performance&quot;</code>
                            , but browsers bind the GPU adapter at startup and cannot hot-switch
                            GPUs from JavaScript.{' '}
                            {perfDiag.isLikelyIntegratedOnDesktop
                              ? 'Integrated or software graphics were detected — on Windows PCs with an NVIDIA/AMD dGPU (e.g. RTX 3060), open Windows Settings → System → Display → Graphics, set your browser to High Performance, and restart the browser.'
                              : 'On hybrid Windows laptops/PCs, verify your browser is assigned to High Performance in Windows Settings → System → Display → Graphics if frame rates drop.'}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-3">
                          <div>
                            <label htmlFor="gfx-quality" className="block text-slate-300 mb-1">
                              Graphics Quality Preset
                            </label>
                            <select
                              id="gfx-quality"
                              data-testid="graphics-quality-select"
                              value={settings.graphicsQuality}
                              onChange={(e) => {
                                const q = e.target.value as GraphicsQuality;
                                const presetMap: Record<
                                  GraphicsQuality,
                                  Partial<GameSettings>
                                > = {
                                  auto: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 1.0,
                                    particlesEnabled: true,
                                  },
                                  ultra_performance: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 0.64,
                                    shadowsEnabled: false,
                                    shadowResolution: 512,
                                    anisotropy: 1,
                                    antialiasing: false,
                                    particlesEnabled: false,
                                    textureQuality: 'low',
                                    effectsQuality: 'low',
                                    animationQuality: 'low',
                                    environmentLod: 'low',
                                  },
                                  safe: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 0.72,
                                    shadowsEnabled: false,
                                    shadowResolution: 512,
                                    anisotropy: 1,
                                    antialiasing: false,
                                    particlesEnabled: true,
                                  },
                                  very_low: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 0.65,
                                    shadowsEnabled: false,
                                    shadowResolution: 512,
                                    anisotropy: 1,
                                    antialiasing: false,
                                    particlesEnabled: false,
                                  },
                                  low: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 0.85,
                                    shadowsEnabled: true,
                                    shadowResolution: 512,
                                    anisotropy: 1,
                                    antialiasing: false,
                                    particlesEnabled: true,
                                  },
                                  medium: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 0.96,
                                    shadowsEnabled: true,
                                    shadowResolution: 1024,
                                    anisotropy: 4,
                                    antialiasing: true,
                                    particlesEnabled: true,
                                  },
                                  high: {
                                    adaptiveDynamicResolution: false,
                                    renderScale: 1.0,
                                    shadowsEnabled: true,
                                    shadowResolution: 2048,
                                    anisotropy: 8,
                                    antialiasing: true,
                                    particlesEnabled: true,
                                  },
                                  ultra: {
                                    adaptiveDynamicResolution: false,
                                    renderScale: 1.0,
                                    shadowsEnabled: true,
                                    shadowResolution: 4096,
                                    anisotropy: 16,
                                    antialiasing: true,
                                    particlesEnabled: true,
                                  },
                                  ultra_smooth_120: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 1.0,
                                    resolutionTarget: '1080p',
                                    fpsCap: 120,
                                    shadowsEnabled: true,
                                    shadowResolution: 1024,
                                    anisotropy: 8,
                                    antialiasing: true,
                                    particlesEnabled: true,
                                    textureQuality: 'high',
                                    effectsQuality: 'medium',
                                    animationQuality: 'high',
                                    environmentLod: 'high',
                                  },
                                  high_perf_90: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 1.0,
                                    resolutionTarget: '1080p',
                                    fpsCap: 90,
                                    shadowsEnabled: true,
                                    shadowResolution: 1024,
                                    anisotropy: 8,
                                    antialiasing: true,
                                    particlesEnabled: true,
                                    textureQuality: 'high',
                                    effectsQuality: 'medium',
                                    animationQuality: 'high',
                                    environmentLod: 'high',
                                  },
                                  stable_60: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 0.85,
                                    resolutionTarget: '720p',
                                    fpsCap: 60,
                                    shadowsEnabled: false,
                                    shadowResolution: 512,
                                    anisotropy: 4,
                                    antialiasing: false,
                                    particlesEnabled: true,
                                    textureQuality: 'medium',
                                    effectsQuality: 'low',
                                    animationQuality: 'medium',
                                    environmentLod: 'low',
                                  },
                                  low_end_stability: {
                                    adaptiveDynamicResolution: true,
                                    renderScale: 0.72,
                                    resolutionTarget: '720p',
                                    fpsCap: 60,
                                    shadowsEnabled: false,
                                    shadowResolution: 512,
                                    anisotropy: 1,
                                    antialiasing: false,
                                    particlesEnabled: false,
                                    textureQuality: 'low',
                                    effectsQuality: 'low',
                                    animationQuality: 'low',
                                    environmentLod: 'low',
                                  },
                                  custom: {},
                                };
                                onUpdateSettings({
                                  ...settings,
                                  graphicsQuality: q,
                                  ...presetMap[q],
                                });
                              }}
                              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-white"
                            >
                              <option value="auto">
                                AUTO — Recommended ({perfDiag.activeProfileLabel})
                              </option>
                              <option value="safe">
                                SAFE — 4GB Mobile Optimized (Max Stability · Visuals Preserved)
                              </option>
                              <option value="low">
                                LOW — Balanced Mobile / Entry Laptop (512px Shadows)
                              </option>
                              <option value="medium">
                                MEDIUM — Flagship Mobile / Standard PC (1024px Shadows)
                              </option>
                              <option value="high">
                                HIGH — Desktop Dedicated GPU (2048px Shadows · 8x Aniso)
                              </option>
                              <option value="ultra">
                                ULTRA — High-End Gaming PC (4096px Shadows · 16x Aniso)
                              </option>
                              <option value="very_low">
                                VERY LOW — Legacy Ultra-Light (65% Scale)
                              </option>
                              <option value="custom">CUSTOM</option>
                            </select>
                          </div>

                          <label className="flex items-center justify-between gap-2 p-2.5 rounded bg-slate-900/70 border border-slate-800 cursor-pointer">
                            <div>
                              <div className="text-slate-200 text-[12px] font-medium">
                                Adaptive Dynamic Resolution
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Automatically scales render resolution during sustained GPU load to protect smooth FPS
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              data-testid="dynamic-resolution-toggle"
                              checked={settings.adaptiveDynamicResolution ?? true}
                              onChange={(e) =>
                                onUpdateSettings({
                                  ...settings,
                                  adaptiveDynamicResolution: e.target.checked,
                                })
                              }
                              className="accent-cyan-400 w-4 h-4 shrink-0"
                            />
                          </label>

                          <div>
                            <label htmlFor="mobile-gfx-profile" className="block text-slate-300 mb-1">
                              Mobile Thermal &amp; Battery Preference
                            </label>
                            <select
                              id="mobile-gfx-profile"
                              value={settings.mobileGraphicsProfile ?? 'balanced'}
                              onChange={(e) => {
                                const mp = e.target.value as MobileGraphicsProfile;
                                const scaleByMobile: Record<MobileGraphicsProfile, number> = {
                                  battery_saver: 0.68,
                                  performance: 0.8,
                                  balanced: 0.9,
                                  quality: 1.0,
                                };
                                onUpdateSettings({
                                  ...settings,
                                  mobileGraphicsProfile: mp,
                                  renderScale: scaleByMobile[mp],
                                  fpsCap: mp === 'battery_saver' ? 30 : settings.fpsCap,
                                });
                              }}
                              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-white"
                            >
                              <option value="battery_saver">Battery Saver (30 FPS Cap · Low Heat)</option>
                              <option value="performance">Performance (Smooth Frame Rate · 80% Scale)</option>
                              <option value="balanced">Balanced (Recommended Mobile Default)</option>
                              <option value="quality">Quality (Maximum Detail · Full Lighting)</option>
                            </select>
                          </div>

                          <div>
                            <label htmlFor="fov-slider" className="flex justify-between text-slate-300">
                              <span>Field of View (FOV)</span>
                              <span className="font-mono tabular-nums">{settings.fov}°</span>
                            </label>
                            <input
                              id="fov-slider"
                              type="range"
                              min={65}
                              max={105}
                              value={settings.fov}
                              onChange={(e) =>
                                onUpdateSettings({ ...settings, fov: Number(e.target.value) })
                              }
                              className="w-full accent-cyan-400"
                            />
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label htmlFor="scale-slider" className="flex justify-between text-slate-300">
                              <span>Render Resolution Scale</span>
                              <span className="font-mono tabular-nums">
                                {Math.round(settings.renderScale * 100)}%
                              </span>
                            </label>
                            <input
                              id="scale-slider"
                              type="range"
                              min={0.55}
                              max={1.0}
                              step={0.05}
                              value={settings.renderScale}
                              onChange={(e) =>
                                onUpdateSettings({
                                  ...settings,
                                  graphicsQuality: 'custom',
                                  adaptiveDynamicResolution: false,
                                  renderScale: Number(e.target.value),
                                })
                              }
                              className="w-full accent-cyan-400"
                            />
                          </div>

                          <div>
                            <label htmlFor="fps-cap-select" className="block text-slate-300 mb-1">
                              Frame Rate Limit (FPS Cap)
                            </label>
                            <select
                              id="fps-cap-select"
                              data-testid="fps-cap-select"
                              value={settings.fpsCap ?? 0}
                              onChange={(e) =>
                                onUpdateSettings({
                                  ...settings,
                                  fpsCap: Number(e.target.value),
                                })
                              }
                              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-white"
                            >
                              <option value={0}>Auto / Uncapped (Profile Target)</option>
                              <option value={30}>30 FPS (4GB Mobile Thermal Saver)</option>
                              <option value={60}>60 FPS</option>
                              <option value={90}>90 FPS</option>
                              <option value={120}>120 FPS</option>
                              <option value={144}>144 FPS</option>
                              <option value={165}>165 FPS</option>
                              <option value={240}>240 FPS</option>
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={toggleFullscreen}
                              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded font-mono text-cyan-300 cursor-pointer"
                            >
                              Toggle Browser Fullscreen
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    );
                  })()}

                  {/* TAB 5B: DEVICE INTELLIGENCE & MANUAL GRAPHICS STUDIO */}
                  {settingsTab === 'device_intel' && (
                    <DeviceIntelligencePanel
                      settings={settings}
                      onUpdateSettings={onUpdateSettings}
                    />
                  )}

                  {/* TAB 6: CROSSHAIR EDITOR */}
                  {settingsTab === 'crosshair' && (
                    <CrosshairEditorPanel
                      settings={settings}
                      onUpdateSettings={onUpdateSettings}
                    />
                  )}

                  {/* TAB 7: CONTROLLER & LUMORA DIAGNOSTICS */}
                  {settingsTab === 'controller' && (
                    <ControllerSettingsPanel
                      settings={settings}
                      onUpdateSettings={onUpdateSettings}
                    />
                  )}

                  {/* TAB 8: TOUCH CONTROLS */}
                  {settingsTab === 'touch' && (
                    <TouchSettingsPanel
                      settings={settings}
                      onUpdateSettings={onUpdateSettings}
                      onTestInTraining={onStartTraining}
                      onOpenCustomHudEditor={onOpenHudEditor}
                    />
                  )}

                  {/* TAB 9: ACCESSIBILITY */}
                  {settingsTab === 'accessibility' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2.5">
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.reducedMotion}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, reducedMotion: e.target.checked })
                            }
                          />
                          <span>Reduced Motion (Minimize Camera Shake &amp; Slide Tilt)</span>
                        </label>
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.reducedFlash}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, reducedFlash: e.target.checked })
                            }
                          />
                          <span>Reduced Muzzle &amp; Damage Flash Intensity</span>
                        </label>
                        <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.leftHandedHud}
                            onChange={(e) =>
                              onUpdateSettings({ ...settings, leftHandedHud: e.target.checked })
                            }
                          />
                          <span>Left-Handed HUD &amp; Touch Orientation</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* TAB 10: GAMEPLAY */}
                  {settingsTab === 'gameplay' && (
                    <div className="space-y-2.5">
                      <label className="flex items-center gap-2 text-amber-300 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="gameplay-toggle-auto-aim"
                          checked={settings.autoAim ?? true}
                          onChange={(e) =>
                            onUpdateSettings({ ...settings, autoAim: e.target.checked })
                          }
                        />
                        <span>
                          Auto Aim — Subtle Short-Range Aim Assistance (Stops Completely When Disabled)
                        </span>
                      </label>
                      <label className="flex items-center gap-2 text-amber-300 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="gameplay-toggle-auto-fire"
                          checked={settings.autoFire ?? true}
                          onChange={(e) =>
                            onUpdateSettings({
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
                        />
                        <span>
                          Close-Range Auto Fire — Balanced Automatic Firing on Visible Close Enemies
                        </span>
                      </label>
                      <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.tracersEnabled}
                          onChange={(e) =>
                            onUpdateSettings({ ...settings, tracersEnabled: e.target.checked })
                          }
                        />
                        <span>Display High-Velocity Projectile Tracers</span>
                      </label>
                      <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.particlesEnabled}
                          onChange={(e) =>
                            onUpdateSettings({ ...settings, particlesEnabled: e.target.checked })
                          }
                        />
                        <span>Display Impact Sparks</span>
                      </label>
                      <label className="flex items-center gap-2 text-cyan-300 cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          data-testid="collision-debug-checkbox"
                          checked={Boolean(settings.showCollisionDebug)}
                          onChange={(e) =>
                            onUpdateSettings({
                              ...settings,
                              showCollisionDebug: e.target.checked,
                            })
                          }
                        />
                        <span>
                          Show Development Collision &amp; Slide Duct Wireframes [F3]
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* SCREEN: CREDITS */}
              {activePanel === 'credits' && (
                <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                  <p className="text-white font-semibold">
                    OPERATION ZERO — Multiplatform Browser Tactical Arena Shooter
                  </p>
                  <p>
                    Engineered with Three.js WebGL PBR rendering, procedural composite 3D geometry,
                    Web Audio API real-time synthesis, Gamepad API + Haptics + Multi-Touch controls,
                    and an authoritative 30 Hz Node.js + Socket.IO multiplayer simulation server.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* MOBILE-FIRST BOTTOM NAVIGATION BAR (Visible on Mobile Portrait & Landscape; hidden on Desktop) */}
      {isMobileViewport && (
        <MobileBottomNav
          activePanel={activePanel}
          onNavigate={(panel) => {
            setMobileNavOpen(false);
            setActivePanel(panel);
          }}
          isLandscape={isMobileLandscape}
        />
      )}

      {/* Preserve legacy dock testids in sr-only so existing automated checks remain 100% compatible */}
      <nav aria-label="Legacy Mobile Quick Navigation" data-testid="mobile-bottom-dock" className="sr-only">
        <button type="button" data-testid="mobile-dock-none-btn" onClick={() => setActivePanel('none')}>LOBBY</button>
        <button type="button" data-testid="mobile-dock-armory-btn" onClick={() => setActivePanel('armory')}>ARMORY</button>
        <button type="button" data-testid="mobile-dock-marketplace-btn" onClick={() => setActivePanel('marketplace')}>STORE</button>
        <button type="button" data-testid="mobile-dock-loadout-btn" onClick={() => setActivePanel('loadout')}>LOADOUT</button>
        <button type="button" data-testid="mobile-dock-menu-btn" onClick={() => setMobileNavOpen((prev) => !prev)}>MENU</button>
        <button type="button" data-testid="mobile-dock-locker-btn" onClick={() => setActivePanel('locker')}>LOCKER</button>
        <button type="button" data-testid="mobile-dock-friends_lobby-btn" onClick={() => setActivePanel('friends_lobby')}>PARTY</button>
        <button type="button" data-testid="mobile-dock-settings-btn" onClick={() => { setSettingsTab('touch'); setActivePanel('settings'); }}>SETTINGS</button>
      </nav>

      {/* Bottom Row: Dynamic Control-Hint Line */}
      <div className="sr-only">
        WASD / Double-Tap W Sprint · Shift Sprint/Slide · C / E Slide · Ctrl Crouch · Space Jump ·
        Click Fire · Right-Click ADS · R Reload · F Inspect · 1-4 Weapons · F3 Collision Debug
      </div>

      {/* THREE-OPTION ACCOUNT AUTHENTICATION & GUEST UPGRADE MODAL */}
      <AccountGateModal
        isOpen={accountGateOpen}
        initialView={accountGateView}
        currentSessionToken={settings.sessionToken}
        currentAccountType={accountInfo.accountType}
        currentUsername={settings.playerName}
        currentEmail={accountInfo.email}
        reducedMotion={settings.reducedMotion}
        connected={connected}
        canDismiss={true}
        onClose={() => setAccountGateOpen(false)}
        onAuthenticated={handleAccountAuthenticated}
      />

      {/* PLAYER NEWS / UPDATE CENTER, REPORT / SUPPORT & ACCOUNT SECURITY MODAL */}
      <NewsAndReportCenterModal
        isOpen={newsReportModalOpen}
        initialTab={newsReportTab}
        sessionToken={settings.sessionToken}
        playerId={settings.playerId}
        username={settings.playerName}
        email={accountInfo.email}
        emailVerified={accountInfo.emailVerified}
        accountType={accountInfo.accountType}
        isOwner={accountInfo.isOwner}
        currentRoomId={currentLobby?.roomId || null}
        onClose={() => setNewsReportModalOpen(false)}
        onOpenAccountGate={(mode) => {
          setAccountGateView(mode);
          setAccountGateOpen(true);
        }}
        onSignOut={handleSignOutAccount}
        onOpenDeveloperConsole={() => setDeveloperConsoleOpen(true)}
        onAnnouncementsSeen={(latestId) => {
          setHasUnreadAnnouncements(false);
          try {
            window.localStorage.setItem('oz_last_seen_announcement', latestId);
          } catch {
            // ignore
          }
        }}
        onGiftClaimed={(gift, wallet) => {
          if (wallet && onServerWalletSynced) {
            onServerWalletSynced(wallet);
          }
          setActiveGiftReveal(gift);
        }}
      />

      {/* MULTI-STAGE PERSONALIZED GIFT REVEAL ANIMATION — ORIENTATION ADAPTIVE */}
      {activeGiftReveal && (
        <ResponsiveCinematicModal
          accent="amber"
          testId="personalized-gift-reveal-overlay"
          ariaLabel={activeGiftReveal.title || 'Special Gift Reveal'}
          zIndexClass="z-[145]"
          reducedMotion={settings.reducedMotion}
          onPrimaryConfirm={() => setActiveGiftReveal(null)}
          onDismiss={() => setActiveGiftReveal(null)}
          header={
            <div className="px-3.5 py-2 border-b border-amber-500/25 bg-slate-900/85 flex items-center justify-between gap-2 text-[10px] font-mono uppercase">
              <span className="text-cyan-300 tracking-[0.18em] truncate">
                YOU RECEIVED A SPECIAL GIFT ·{' '}
                <strong className="text-[#FFD21F]">
                  {(activeGiftReveal.senderDisplayName || 'SUFIYAN').toUpperCase()}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setActiveGiftReveal(null)}
                className="px-2 py-0.5 rounded border border-slate-700 bg-slate-950 text-slate-300 hover:text-white cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>
          }
          hero={
            <div className="text-center space-y-2">
              <h2 className="text-lg sm:text-2xl font-display font-black text-[#FFD21F] uppercase leading-tight">
                {giftRevealStage === 1
                  ? 'YOU RECEIVED A SPECIAL GIFT'
                  : giftRevealStage === 2
                  ? `THANK YOU, ${(activeGiftReveal.recipientUsername || settings.playerName || 'OPERATIVE').toUpperCase()}!`
                  : activeGiftReveal.title || 'SPECIAL GIFT FROM SUFIYAN'}
              </h2>
              <p className="text-xs font-mono text-slate-200 leading-relaxed bg-[#070b16] p-2.5 rounded-lg border border-white/15">
                “{activeGiftReveal.message}”
              </p>
            </div>
          }
          body={
            <div className="p-3 bg-[#050811] border border-emerald-400/40 rounded-lg space-y-1.5 text-xs font-mono">
              <div className="text-sm font-bold text-emerald-400">
                +{activeGiftReveal.rewardCoins?.toLocaleString() || 0} N-COINS · +
                {activeGiftReveal.rewardDiamonds?.toLocaleString() || 0} DIAMONDS
              </div>
              {Array.isArray(activeGiftReveal.rewardCosmeticIds) &&
                activeGiftReveal.rewardCosmeticIds.length > 0 && (
                  <div className="text-cyan-300">
                    Unlocked Cosmetics: {activeGiftReveal.rewardCosmeticIds.join(', ')}
                  </div>
                )}
              {(activeGiftReveal.grantUnlimitedCoins ||
                activeGiftReveal.grantUnlimitedDiamonds ||
                activeGiftReveal.grantFullInventory) && (
                <div className="text-[#FFD21F] font-bold">
                  Special Entitlements:{' '}
                  {[
                    activeGiftReveal.grantUnlimitedCoins && '∞ Unlimited N-Coins',
                    activeGiftReveal.grantUnlimitedDiamonds && '∞ Unlimited Diamonds',
                    activeGiftReveal.grantFullInventory && 'Full 92/92 Arsenal Unlock',
                  ]
                    .filter(Boolean)
                    .join(' + ')}{' '}
                  ({(activeGiftReveal.entitlementDurationPreset || 'permanent').toUpperCase()})
                </div>
              )}
            </div>
          }
          footer={
            <button
              type="button"
              data-testid="dismiss-gift-reveal-btn"
              onClick={() => {
                AudioManager.playUiConfirm();
                setActiveGiftReveal(null);
              }}
              className="w-full min-h-[44px] px-5 py-2.5 bg-[#FFD21F] hover:bg-amber-300 active:scale-[0.98] text-[#050811] font-display font-black text-xs sm:text-sm uppercase tracking-wider rounded-xl cursor-pointer"
            >
              THANK YOU — CLAIM &amp; CONTINUE
            </button>
          }
        />
      )}

      {/* AUTHORITATIVE QUEUED LEVEL-UP / RANK PROMOTION CELEBRATION OVERLAY — ORIENTATION ADAPTIVE */}
      {activeCelebration &&
        (activeCelebration.kind === 'level_up' || activeCelebration.kind === 'rank_promotion') && (
          <ResponsiveCinematicModal
            accent="amber"
            testId="level-up-celebration-overlay"
            ariaLabel={activeCelebration.title}
            zIndexClass="z-[140]"
            reducedMotion={settings.reducedMotion}
            onPrimaryConfirm={dismissActiveCelebration}
            onDismiss={dismissActiveCelebration}
            hero={
              <div className="w-full h-36 sm:h-48 rounded-lg border border-cyan-400/35 bg-[#070b14] overflow-hidden">
                <WeaponPreview3D
                  weaponId={selectedWeapon}
                  skinId={ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)}
                  previewSubject="character"
                  characterSkinId={profile.equipped?.character_skin || 'char_vanguard_default'}
                  holdWeaponByDefault={true}
                  lobbyShowcase={true}
                  cinematicCameraSweep={true}
                  controlledAnimMode="celebrate"
                  hideControls={true}
                  compact={true}
                  className="w-full h-full border-0"
                />
              </div>
            }
            body={
              <div className="space-y-2.5 text-center sm:text-left">
                <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#FFD21F]/20 border border-[#FFD21F] text-[10px] font-mono text-[#FFD21F] tracking-[0.2em] uppercase font-bold">
                  ★ {activeCelebration.badge} ★
                </div>
                <h2 className="text-xl sm:text-3xl font-display font-black text-white uppercase tracking-wider leading-tight">
                  {activeCelebration.title}
                </h2>
                <p className="text-xs font-mono text-cyan-300">{activeCelebration.subtitle}</p>
                <div className="space-y-1 text-left pt-1">
                  <div className="flex items-center justify-between text-[11px] font-mono text-amber-300 gap-2">
                    <span className="truncate">{activeCelebration.rewardText}</span>
                    <span className="shrink-0">
                      {celebrationQueue.pending.length > 0
                        ? `+${celebrationQueue.pending.length} MORE`
                        : '100%'}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-900 rounded overflow-hidden border border-[#FFD21F]/50">
                    <div
                      data-testid="level-up-xp-bar-fill"
                      className="oz-bar-fill-animate h-full bg-gradient-to-r from-cyan-400 via-[#FFD21F] to-amber-300"
                    />
                  </div>
                </div>
              </div>
            }
            footer={
              <button
                type="button"
                data-testid="dismiss-level-up-btn"
                onClick={dismissActiveCelebration}
                className="w-full min-h-[44px] px-6 py-2.5 bg-[#FFD21F] hover:bg-amber-300 active:scale-[0.98] text-[#050811] font-display font-black text-xs sm:text-sm uppercase tracking-wider rounded-xl cursor-pointer"
              >
                {celebrationQueue.pending.length > 0 ? 'NEXT REWARD >>' : 'CONTINUE'}
              </button>
            }
          />
        )}

      {/* AUTHORITATIVE QUEUED MISSION COMPLETED & COSMETIC / WEAPON UNLOCK 3D REVEAL OVERLAY — ORIENTATION ADAPTIVE */}
      {activeCelebration &&
        activeCelebration.kind !== 'level_up' &&
        activeCelebration.kind !== 'rank_promotion' && (
          <ResponsiveCinematicModal
            accent="cyan"
            testId="reward-reveal-celebration-overlay"
            ariaLabel={activeCelebration.title}
            zIndexClass="z-[140]"
            reducedMotion={settings.reducedMotion}
            onPrimaryConfirm={dismissActiveCelebration}
            onDismiss={dismissActiveCelebration}
            hero={
              <div className="w-full h-36 sm:h-48 rounded-lg border border-white/15 bg-[#070b14] overflow-hidden">
                <WeaponPreview3D
                  weaponId={activeCelebration.weaponId || selectedWeapon}
                  skinId={
                    !activeCelebration.isCharacterSuit && activeCelebration.cosmeticId
                      ? activeCelebration.cosmeticId
                      : ProgressionManager.getEffectiveSkinForWeapon(
                          profile,
                          activeCelebration.weaponId || selectedWeapon
                        )
                  }
                  previewSubject={
                    activeCelebration.isCharacterSuit ||
                    activeCelebration.kind === 'mission_complete'
                      ? 'character'
                      : 'weapon'
                  }
                  characterSkinId={
                    activeCelebration.isCharacterSuit && activeCelebration.cosmeticId
                      ? activeCelebration.cosmeticId
                      : profile.equipped?.character_skin || 'char_vanguard_default'
                  }
                  holdWeaponByDefault={true}
                  lobbyShowcase={true}
                  cinematicCameraSweep={true}
                  controlledAnimMode={
                    activeCelebration.isCharacterSuit ||
                    activeCelebration.kind === 'mission_complete'
                      ? 'celebrate'
                      : 'turntable'
                  }
                  hideControls={true}
                  compact={true}
                  className="w-full h-full border-0"
                />
              </div>
            }
            body={
              <div className="space-y-2.5 text-center sm:text-left">
                <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded bg-[#00F0FF]/15 border border-[#00F0FF] text-[10px] font-mono text-[#00F0FF] tracking-[0.2em] uppercase font-bold">
                  ✦ {activeCelebration.badge} ✦
                </div>
                <h2 className="text-xl sm:text-2xl font-display font-black text-white uppercase tracking-wide leading-tight">
                  {activeCelebration.title}
                </h2>
                <p className="text-xs font-mono text-slate-300">{activeCelebration.subtitle}</p>
                {activeCelebration.kind === 'mission_complete' && (
                  <div className="space-y-1 text-left bg-[#070c18] p-2 rounded border border-emerald-400/40">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-emerald-300 font-bold">OBJECTIVE COMPLETED ✓</span>
                      <span className="text-[#FFD21F] font-bold">100%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-900 rounded overflow-hidden border border-emerald-400/50">
                      <div
                        data-testid="mission-complete-progress-bar-fill"
                        className="oz-bar-fill-animate h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-[#FFD21F]"
                      />
                    </div>
                  </div>
                )}
                <div className="py-1.5 px-3 rounded bg-[#FFD21F]/15 border border-[#FFD21F]/50 font-mono text-xs text-[#FFD21F] font-bold">
                  {activeCelebration.rewardText}
                </div>
              </div>
            }
            footer={
              <button
                type="button"
                data-testid="dismiss-reward-reveal-btn"
                onClick={dismissActiveCelebration}
                className="w-full min-h-[44px] px-6 py-2.5 bg-[#00F0FF] hover:bg-cyan-300 active:scale-[0.98] text-[#050811] font-display font-black text-xs sm:text-sm uppercase tracking-wider rounded-xl cursor-pointer"
              >
                {celebrationQueue.pending.length > 0
                  ? `NEXT REWARD (+${celebrationQueue.pending.length})`
                  : 'CLAIM & CONTINUE'}
              </button>
            }
          />
        )}

      {/* ACCOUNT CREATION / RETURNING LOGIN / OWNER ACCESS 3D WELCOME OVERLAY — ORIENTATION ADAPTIVE */}
      {accountWelcomeBanner && (
        <ResponsiveCinematicModal
          accent={accountWelcomeBanner.isOwner ? 'amber' : 'cyan'}
          testId="account-welcome-overlay"
          ariaLabel={accountWelcomeBanner.headline}
          zIndexClass="z-[140]"
          reducedMotion={settings.reducedMotion}
          onPrimaryConfirm={() => setAccountWelcomeBanner(null)}
          onDismiss={() => setAccountWelcomeBanner(null)}
          hero={
            <div className="w-full h-36 sm:h-48 rounded-lg border border-white/15 bg-[#070b14] overflow-hidden">
              <WeaponPreview3D
                weaponId={selectedWeapon}
                skinId={ProgressionManager.getEffectiveSkinForWeapon(profile, selectedWeapon)}
                previewSubject="character"
                characterSkinId={profile.equipped?.character_skin || 'char_vanguard_default'}
                holdWeaponByDefault={true}
                lobbyShowcase={true}
                cinematicCameraSweep={true}
                controlledAnimMode="idle"
                hideControls={true}
                compact={true}
                className="w-full h-full border-0"
              />
            </div>
          }
          body={
            <div className="space-y-2 text-center sm:text-left">
              <span
                data-testid="account-welcome-badge"
                className={`inline-block px-2.5 py-0.5 rounded font-mono font-bold text-[10px] tracking-[0.2em] uppercase ${
                  accountWelcomeBanner.isOwner
                    ? 'bg-[#FFD21F] text-[#050811]'
                    : 'bg-cyan-400/20 border border-cyan-400 text-cyan-200'
                }`}
              >
                {accountWelcomeBanner.badge}
              </span>
              <h2
                data-testid="account-welcome-headline"
                className="text-xl sm:text-3xl font-display font-black text-white uppercase tracking-wide leading-tight"
              >
                {accountWelcomeBanner.headline}
              </h2>
              <p className="text-xs font-mono text-slate-300 leading-relaxed">
                {accountWelcomeBanner.subtext}
              </p>
            </div>
          }
          footer={
            <button
              type="button"
              data-testid="dismiss-account-welcome-btn"
              onClick={() => {
                AudioManager.playUiConfirm();
                setAccountWelcomeBanner(null);
              }}
              className={`w-full min-h-[44px] px-5 py-2.5 font-display font-black text-xs sm:text-sm uppercase tracking-wider rounded-xl active:scale-[0.98] cursor-pointer ${
                accountWelcomeBanner.isOwner
                  ? 'bg-[#FFD21F] hover:bg-amber-300 text-[#050811]'
                  : 'bg-cyan-400 hover:bg-cyan-300 text-[#050811]'
              }`}
            >
              ENTER COMMAND HUB
            </button>
          }
        />
      )}

      {/* ONE-TIME POST-INTRO PERSONALIZED DEVICE OPTIMIZATION CONSENT MODAL */}
      {!isStartupIntroShowing && !deviceConsentDecided && (
        <DeviceConsentModal
          onAllow={() => {
            AdaptiveGraphicsManager.applyConsentDecision('granted');
            setDeviceConsentDecided(true);
          }}
          onDeclineBasic={() => {
            AdaptiveGraphicsManager.applyConsentDecision('declined');
            setDeviceConsentDecided(true);
          }}
        />
      )}

      {/* OPERATION ZERO — FOUNDERS 100 LAUNCH CAMPAIGN MODAL */}
      <Founders100Modal
        open={foundersModalOpen}
        status={foundersStatus}
        claiming={foundersClaiming}
        errorMessage={foundersError}
        onClaim={handleClaimFounders100}
        onEquipWeapon={(weaponId, skinId) => {
          onSelectWeapon(weaponId);
          onEquipSkinForWeapon?.(weaponId, skinId);
          setMarketplaceFeedback(`Equipped Founder weapon ${weaponId.toUpperCase()}!`);
        }}
        onClose={() => setFoundersModalOpen(false)}
      />

      {/* PRIVATE OWNER-ONLY DEVELOPER COMMAND CENTER (/developer) */}
      <DeveloperConsole
        isOpen={developerConsoleOpen}
        sessionToken={settings.sessionToken || ''}
        onClose={() => {
          setDeveloperConsoleOpen(false);
          if (typeof window !== 'undefined' && window.location.pathname.startsWith('/developer')) {
            window.history.replaceState({}, '', '/');
          }
        }}
        onRequestDeveloperLogin={() => {
          setDeveloperConsoleOpen(false);
          setAccountGateView('developer_login');
          setAccountGateOpen(true);
        }}
      />
      {/* NEO-CYBERIA 1999 — UNDER CONSTRUCTION MODAL (Non-Developer Players) */}
      <NeoCyberiaLockedModal
        open={showCyberiaLockedModal}
        onClose={() => setShowCyberiaLockedModal(false)}
      />
    </div>
  );
};

