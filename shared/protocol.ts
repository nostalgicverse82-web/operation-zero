import {
  type BotDifficulty,
  type CustomMatchRules,
  type GameMode,
  type MatchState,
  type StanceState,
  type TeamId,
} from './constants.ts';
import { type Vec3Like, type WeaponId } from './weapons.ts';

export const SOCKET_EVENTS = {
  // Client -> Server
  PLAYER_JOIN: 'player:join',
  PLAYER_INPUT: 'player:input',
  PLAYER_LOOK: 'player:look',
  PLAYER_FIRE: 'player:fire',
  PLAYER_RELOAD: 'player:reload',
  PLAYER_SELECT_WEAPON: 'player:selectWeapon',
  PLAYER_UPDATE_COSMETICS: 'player:updateCosmetics',
  PLAYER_RESPAWN_REQUEST: 'player:respawnRequest',
  LOBBY_CREATE: 'lobby:create',
  LOBBY_JOIN: 'lobby:join',
  LOBBY_LEAVE: 'lobby:leave',
  LOBBY_LIST: 'lobby:list',
  LOBBY_ADD_BOT: 'lobby:addBot',
  LOBBY_SWITCH_TEAM: 'lobby:switchTeam',
  LOBBY_UPDATE_RULES: 'lobby:updateRules',
  LOBBY_UPDATE_TEAM_NAMES: 'lobby:updateTeamNames',
  IDENTITY_SYNC: 'identity:sync',
  MATCH_READY: 'match:ready',
  MATCH_START_REQUEST: 'match:startRequest',
  SCOREBOARD_REQUEST: 'scoreboard:request',
  PING_CHECK: 'net:ping',

  // Economy & Social Client -> Server
  ECONOMY_REQUEST: 'economy:request',
  ECONOMY_SYNC_REQUEST: 'economy:syncRequest',
  ECONOMY_PURCHASE: 'economy:purchase',
  ECONOMY_PURCHASE_COSMETIC: 'economy:purchaseCosmetic',
  ECONOMY_PURCHASE_BUNDLE: 'economy:purchaseBundle',
  ECONOMY_REDEEM: 'economy:redeem',
  ECONOMY_REDEEM_CODE: 'economy:redeemCode',
  SOCIAL_REQUEST_STATE: 'social:requestState',
  SOCIAL_STATE_REQUEST: 'social:stateRequest',
  SOCIAL_GLOBAL_CHAT_SEND: 'social:globalChatSend',
  SOCIAL_DIRECT_MESSAGE_SEND: 'social:directMessageSend',
  SOCIAL_DM_SEND: 'social:dmSend',
  SOCIAL_FRIEND_REQUEST: 'social:friendRequest',
  SOCIAL_FRIEND_REQUEST_SEND: 'social:friendRequestSend',
  SOCIAL_FRIEND_RESPOND: 'social:friendRespond',
  SOCIAL_FRIEND_REQUEST_RESPOND: 'social:friendRequestRespond',
  SOCIAL_FRIEND_REMOVE: 'social:friendRemove',
  SOCIAL_SEARCH_PLAYERS: 'social:searchPlayers',
  SOCIAL_PLAYER_SEARCH: 'social:playerSearch',
  SOCIAL_PARTY_INVITE_SEND: 'social:partyInviteSend',
  SOCIAL_PARTY_INVITE_RESPOND: 'social:partyInviteRespond',
  SOCIAL_MODERATION_ACTION: 'social:moderationAction',

  // Server -> Client
  SERVER_WELCOME: 'server:welcome',
  SERVER_ERROR: 'server:error',
  PLAYER_JOINED: 'player:joined',
  PLAYER_LEFT: 'player:left',
  WORLD_SNAPSHOT: 'world:snapshot',
  PLAYER_DAMAGED: 'player:damaged',
  PLAYER_DIED: 'player:died',
  PLAYER_RESPAWNED: 'player:respawned',
  WEAPON_STATE: 'weapon:state',
  WEAPON_HIT_CONFIRMED: 'weapon:hitConfirmed',
  WEAPON_FIRED_BROADCAST: 'weapon:firedBroadcast',
  MATCH_STATE: 'match:state',
  MATCH_COUNTDOWN: 'match:countdown',
  MATCH_ENDED: 'match:ended',
  LOBBY_UPDATED: 'lobby:updated',
  LOBBY_LIST_RESPONSE: 'lobby:listResponse',
  SCOREBOARD_UPDATED: 'scoreboard:updated',
  PONG_RESPONSE: 'net:pong',

  // Economy & Social Server -> Client
  ECONOMY_STATE: 'economy:state',
  ECONOMY_STATE_UPDATE: 'economy:stateUpdate',
  ECONOMY_ACTION_RESULT: 'economy:actionResult',
  SOCIAL_STATE: 'social:state',
  SOCIAL_STATE_RESPONSE: 'social:stateResponse',
  SOCIAL_GLOBAL_MESSAGE: 'social:globalMessage',
  SOCIAL_GLOBAL_CHAT_BROADCAST: 'social:globalChatBroadcast',
  SOCIAL_DIRECT_MESSAGE: 'social:directMessage',
  SOCIAL_DM_RECEIVE: 'social:dmReceive',
  SOCIAL_SEARCH_RESULTS: 'social:searchResults',
  SOCIAL_PLAYER_SEARCH_RESPONSE: 'social:playerSearchResponse',
  SOCIAL_PARTY_INVITE_RECEIVE: 'social:partyInviteReceive',
  SOCIAL_PARTY_INVITE_JOINED: 'social:partyInviteJoined',

  // Personalized Gifts, Combat Rewards & Owner Command Realtime
  GIFT_RECEIVED: 'gift:received',
  GIFT_UPDATED: 'gift:updated',
  COMBAT_ELIMINATION_REWARD: 'combat:eliminationReward',
  OWNER_SUBSCRIBE: 'owner:subscribe',
  OWNER_DIRECTORY_UPDATE: 'owner:directoryUpdate',
  OWNER_TELEMETRY_EVENT: 'owner:telemetryEvent',

  // Authoritative Real-Human Matchmaking & Dedicated Bot Match Protocol
  MM_QUEUE_JOIN: 'mm:queueJoin',
  MM_QUEUE_CANCEL: 'mm:queueCancel',
  MM_QUEUE_STATUS_REQUEST: 'mm:queueStatusRequest',
  MM_CLIENT_LOADED: 'mm:clientLoaded',
  MM_STATE_UPDATE: 'mm:stateUpdate',
  MM_PLAYER_FOUND: 'mm:playerFound',
  MM_TEAMS_ASSIGNED: 'mm:teamsAssigned',
  MM_MATCH_ALLOCATED: 'mm:matchAllocated',
  MM_QUEUE_CANCELLED: 'mm:queueCancelled',
  MM_ERROR: 'mm:error',
  MM_PROPOSAL_OFFER: 'mm:proposalOffer',
  MM_PROPOSAL_RESPOND: 'mm:proposalRespond',
  MM_PROPOSAL_RESOLVED: 'mm:proposalResolved',
  MM_RECONNECT_SYNC: 'mm:reconnectSync',
  BOT_MATCH_LAUNCH: 'bot:matchLaunch',
  BOT_MATCH_READY: 'bot:matchReady',

  // Enhanced Social Discovery, Read Receipts & Real-Time Notifications
  SOCIAL_DISCOVERY_REQUEST: 'social:discoveryRequest',
  SOCIAL_DISCOVERY_RESPONSE: 'social:discoveryResponse',
  SOCIAL_FRIEND_REQUEST_CANCEL: 'social:friendRequestCancel',
  SOCIAL_DM_MARK_READ: 'social:dmMarkRead',
  SOCIAL_NOTIFICATION: 'social:notification',
  SOCIAL_CHAT_ERROR: 'social:chatError',

  // Dedicated Up-to-8-Player Party System
  PARTY_STATE_REQUEST: 'party:stateRequest',
  PARTY_CREATE: 'party:create',
  PARTY_LEAVE: 'party:leave',
  PARTY_INVITE_SEND: 'party:inviteSend',
  PARTY_INVITE_RESPOND: 'party:inviteRespond',
  PARTY_INVITE_REVOKE: 'party:inviteRevoke',
  PARTY_SET_READY: 'party:setReady',
  PARTY_UPDATE_CONFIG: 'party:updateConfig',
  PARTY_KICK_MEMBER: 'party:kickMember',
  PARTY_TRANSFER_LEADER: 'party:transferLeader',
  PARTY_CHAT_SEND: 'party:chatSend',
  PARTY_LAUNCH_MATCHMAKING: 'party:launchMatchmaking',
  PARTY_STATE_UPDATE: 'party:stateUpdate',
  PARTY_INVITE_RECEIVED: 'party:inviteReceived',
  PARTY_CHAT_MESSAGE: 'party:chatMessage',
  PARTY_CHAT_RECEIVE: 'party:chatMessage',
  PARTY_ACTION_ERROR: 'party:actionError',
} as const;

export interface ServerWalletState {
  playerId?: string;
  credits: number;
  diamonds: number;
  xp: number;
  level: number;
  unlockedCosmetics: string[];
  equipped: {
    character_skin: string;
    weapon_skin: string;
    emblem: string;
    banner: string;
  };
  weaponSkinsByWeapon: Record<string, string>;
  claimedBundles: string[];
  founders100Claimed?: boolean;
  founderNumber?: number;
  badges?: string[];
  entitlements?: {
    unlimitedCoins: boolean;
    unlimitedDiamonds: boolean;
    fullInventoryUnlock: boolean;
    unlimitedCoinsExpiresAtMs?: number;
    unlimitedDiamondsExpiresAtMs?: number;
    fullInventoryExpiresAtMs?: number;
  };
}

export interface PlayerInputPayload {
  seq: number;
  dt: number;
  forward: number; // -1 to 1
  right: number; // -1 to 1
  jump: boolean;
  sprint: boolean;
  crouch: boolean;
  slide: boolean;
  ads: boolean;
  yaw: number;
  pitch: number;
}

export interface PlayerFireTargetHint {
  id: string;
  position: Vec3Like;
  stance: StanceState;
}

export interface PlayerFirePayload {
  seq: number;
  weaponId: WeaponId;
  aimDir: Vec3Like;
  origin?: Vec3Like;
  targetHints?: PlayerFireTargetHint[];
  isAds: boolean;
  clientTimestamp: number;
}

export interface WeaponFiredBroadcastPayload {
  shooterId: string;
  weaponId: WeaponId;
  origin: Vec3Like;
  rayEndpoints: Vec3Like[];
  aimDir?: Vec3Like;
  yaw?: number;
  pitch?: number;
}

export interface PlayerSnapshotState {
  id: string;
  name: string;
  team: TeamId;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
  position: Vec3Like;
  velocity: Vec3Like;
  yaw: number;
  pitch: number;
  aimYaw?: number;
  aimPitch?: number;
  stance: StanceState;
  isGrounded: boolean;
  isSprinting: boolean;
  isAds: boolean;
  slideTimer?: number;
  slideCooldownTimer?: number;
  slideDirection?: Vec3Like;
  health: number;
  maxHealth: number;
  alive: boolean;
  weaponId: WeaponId;
  characterSkin?: string;
  weaponSkin?: string;
  ammo: number;
  reserveAmmo: number;
  isReloading: boolean;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  gunGameTier?: number;
  gunGameStage?: number;
  gunGameTotalStages?: number;
  gunGameNextWeaponId?: WeaponId;
  lastAckSeq: number;
  spawnProtected: boolean;
  ready?: boolean;
}

export interface HardpointStatusPayload {
  zoneId: string;
  zoneName: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  ownerLabel: string;
  contested: boolean;
  rotateInSec: number;
}

export interface WorldSnapshotPayload {
  seq: number;
  serverTime: number;
  roomId: string;
  mapId?: string;
  matchState: MatchState;
  mode: GameMode;
  timeRemainingSec: number;
  teamScores: { alpha: number; omega: number };
  teamNames?: { alpha: string; omega: string };
  players: PlayerSnapshotState[];
  customRules?: CustomMatchRules;
  hardpoint?: HardpointStatusPayload;
}

export interface RoomSummary {
  roomId: string;
  name: string;
  mapId: string;
  mapName: string;
  mode: GameMode;
  matchState: MatchState;
  playerCount: number;
  maxPlayers: number;
  hostId: string;
  fragLimit: number;
  durationSec: number;
  isPrivate?: boolean;
  customRules?: CustomMatchRules;
  teamNames?: { alpha: string; omega: string };
}

export interface HitConfirmationPayload {
  shotSeq: number;
  targetId: string;
  targetName: string;
  damageTotal: number;
  headshotCount: number;
  pelletHits: number;
  killed: boolean;
  hitPosition: Vec3Like;
  blockedByHeadshotsOnly?: boolean;
}

export interface KillFeedEntry {
  id: string;
  killerId: string;
  killerName: string;
  killerTeam: TeamId;
  victimId: string;
  victimName: string;
  victimTeam: TeamId;
  weaponId: WeaponId;
  isHeadshot: boolean;
  timestamp: number;
}

export interface GlobalChatMessage {
  id: string;
  senderPlayerId: string;
  senderCallsign: string;
  text: string;
  timestamp: number;
}

export interface DirectMessageEntry {
  id: string;
  fromPlayerId: string;
  fromCallsign: string;
  toPlayerId: string;
  toCallsign: string;
  text: string;
  timestamp: number;
  read: boolean;
}

export interface FriendEntry {
  playerId: string;
  callsign: string;
  online: boolean;
  currentRoomId?: string;
  sinceTimestamp: number;
}

export interface FriendRequestEntry {
  id: string;
  fromPlayerId: string;
  fromCallsign: string;
  toPlayerId: string;
  toCallsign: string;
  status: 'pending' | 'accepted' | 'rejected';
  timestamp: number;
}

export interface PartyInviteEntry {
  id: string;
  fromPlayerId: string;
  fromCallsign: string;
  toPlayerId: string;
  roomId: string;
  roomName: string;
  mode: GameMode;
  mapId: string;
  expiresAt: number;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
}

export interface SocialStatePayload {
  playerId: string;
  callsign: string;
  globalMessages: GlobalChatMessage[];
  friends: FriendEntry[];
  incomingRequests: FriendRequestEntry[];
  outgoingRequests: FriendRequestEntry[];
  directMessages: DirectMessageEntry[];
  partyInvites: PartyInviteEntry[];
  blockedPlayerIds: string[];
  mutedPlayerIds: string[];
}

export interface CombatEliminationRewardPayload {
  eventId: string;
  killerId: string;
  victimId: string;
  victimName: string;
  weaponId: WeaponId;
  isHeadshot: boolean;
  ammoGranted: number;
  ammoFull: boolean;
  newReserve: number;
  maxReserve: number;
  timestamp: number;
  economyReward?: {
    environment: 'training' | 'normal_bot' | 'expert_bot' | 'live_match';
    coinsGranted: number;
    diamondsGranted: number;
    baseCoins: number;
    bonusType: 'none' | 'bonus_coins' | 'rare_diamonds';
    bonusCoins: number;
    bonusDiamonds: number;
    isExpert: boolean;
    dailyLimitReached: boolean;
    transactionId: string;
    newCoins: number;
    newDiamonds: number;
    streak?: number;
  };
}

export interface OwnerDirectoryUserDto {
  userId: string;
  playerId: string;
  username: string;
  displayName: string;
  email: string;
  maskedEmail: string;
  accountType: 'guest' | 'registered';
  role: string;
  tier: string;
  status: string;
  coins: number;
  nCoins: number;
  credits: number;
  diamonds: number;
  unlimitedWallet: boolean;
  unlimitedCoins: boolean;
  unlimitedDiamonds: boolean;
  fullInventoryUnlock: boolean;
  entitlements: {
    unlimitedCoins: boolean;
    unlimitedDiamonds: boolean;
    fullInventoryUnlock: boolean;
    unlimitedCoinsExpiresAtMs?: number;
    unlimitedDiamondsExpiresAtMs?: number;
    fullInventoryExpiresAtMs?: number;
  };
  level: number;
  xp: number;
  careerKills: number;
  careerMatches: number;
  inventoryCount: number;
  registrationBonusClaimed: boolean;
  emailVerified: boolean;
  firebaseUid?: string | null;
  authProvider: 'firebase_email' | 'firebase_google' | 'local' | 'guest';
  createdAtMs: number;
  lastLoginAtMs: number;
  lastSeenAtMs: number;
  activeSessionCount: number;
  online: boolean;
}

export interface RecipientResolveResponse {
  ok: boolean;
  status: 'resolved' | 'not_found' | 'ambiguous' | 'invalid';
  query: string;
  matchedBy?: 'playerId' | 'username' | 'email';
  recipient?: OwnerDirectoryUserDto;
  candidates?: OwnerDirectoryUserDto[];
  error?: string;
}

export interface PersonalizedGiftRealtimePayload {
  giftId: string;
  recipientPlayerId: string;
  recipientUsername: string;
  senderDisplayName: string;
  occasionTheme: string;
  headline: string;
  message: string;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardXp: number;
  rewardCosmeticIds: string[];
  grantUnlimitedCoins?: boolean;
  grantUnlimitedDiamonds?: boolean;
  grantFullInventory?: boolean;
  entitlementDurationPreset?: string;
  entitlementExpiresAtMs?: number;
  status: 'PENDING' | 'DELIVERED' | 'OPENED' | 'CLAIMED' | 'EXPIRED';
  createdAtMs: number;
  deliveredAtMs?: number;
  openedAtMs?: number;
  claimedAtMs?: number;
  expiresAtMs?: number;
  claimed: boolean;
}

export type PlayerPresenceStatus =
  | 'online'
  | 'in_lobby'
  | 'in_party'
  | 'searching'
  | 'in_match'
  | 'away'
  | 'offline';

export type OperativeDiscoveryFilter = 'recommended' | 'online' | 'all' | 'recent_teammates';

export interface RecommendedOperativeEntry {
  playerId: string;
  callsign: string;
  level: number;
  operatorId: string;
  presence: PlayerPresenceStatus;
  online: boolean;
  mutualFriendsCount: number;
  recentTeammate: boolean;
  relationship: 'none' | 'friend' | 'incoming_request' | 'outgoing_request' | 'blocked';
  pendingRequestId?: string;
  recommendationReason: string;
  score: number;
}

export interface OperativeDiscoveryResponse {
  filter: OperativeDiscoveryFilter;
  query: string;
  page: number;
  pageSize: number;
  totalCount: number;
  hasMore: boolean;
  operatives: RecommendedOperativeEntry[];
}

export interface PartyMemberState {
  playerId: string;
  callsign: string;
  level: number;
  operatorId: string;
  weaponId: string;
  weaponSkin?: string;
  online: boolean;
  presence: PlayerPresenceStatus;
  ready: boolean;
  isLeader: boolean;
  joinedAtMs: number;
}

export interface PartyChatMessage {
  id: string;
  partyId: string;
  senderPlayerId: string;
  senderCallsign: string;
  text: string;
  timestamp: number;
}

export interface PartySquadInviteEntry {
  inviteId: string;
  partyId: string;
  fromPlayerId: string;
  fromCallsign: string;
  toPlayerId: string;
  toCallsign: string;
  mode: GameMode;
  mapPreference: string;
  memberCount: number;
  maxSize: number;
  createdAtMs: number;
  expiresAtMs: number;
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked';
}

export type PartyLifecycleStatus =
  | 'idle'
  | 'party_lobby'
  | 'searching'
  | 'match_forming'
  | 'in_match';

export interface PartyStateSnapshot {
  partyId: string;
  leaderPlayerId: string;
  mode: GameMode;
  mapPreference: string;
  maxSize: number;
  members: PartyMemberState[];
  pendingInvites: PartySquadInviteEntry[];
  chatMessages: PartyChatMessage[];
  allReady: boolean;
  modeCompatible: boolean;
  compatibilityWarning?: string;
  version: number;
  partyStatus: PartyLifecycleStatus;
  activeTicketId?: string | null;
  navigationHint?: 'none' | 'enter_party_room' | 'enter_waiting_screen';
  correlationId?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SocialNotificationEvent {
  id: string;
  kind:
    | 'friend_request'
    | 'friend_accepted'
    | 'direct_message'
    | 'party_invite'
    | 'party_ready'
    | 'party_leader'
    | 'party_leader_transferred'
    | 'party_kicked'
    | 'system';
  title: string;
  message: string;
  actorPlayerId?: string;
  actorCallsign?: string;
  fromPlayerId?: string;
  fromCallsign?: string;
  inviteId?: string;
  partyId?: string;
  timestamp: number;
}

export interface PostMatchMissionDelta {
  id: string;
  missionId?: string;
  title: string;
  description?: string;
  previousProgress: number;
  newProgress: number;
  progressBefore?: number;
  progressAfter?: number;
  target: number;
  completedNow: boolean;
  rewardXp: number;
  rewardCredits: number;
  rewardCoins?: number;
  rewardDiamonds?: number;
}

export interface MatchEndedSettlementSummary {
  settlementId: string;
  matchId: string;
  roomId: string;
  mode: GameMode;
  mapId: string;
  mapName: string;
  won: boolean;
  placement: number;
  totalPlayers: number;
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  accuracy: number;
  durationSec: number;
  xpBefore: number;
  xpAfter: number;
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
  coinsBefore: number;
  coinsAfter: number;
  coinsEarned: number;
  diamondsBefore: number;
  diamondsAfter: number;
  diamondsEarned: number;
  alreadySettled: boolean;
  missionsCompleted: PostMatchMissionDelta[];
  unlockedCosmeticIds: string[];
  settledAtMs: number;
}


