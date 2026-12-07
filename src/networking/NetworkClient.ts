import { io, Socket } from 'socket.io-client';
import { BotDifficulty, CustomMatchRules, GameMode, MatchState, TeamId } from '../../shared/constants';
import {
  CombatEliminationRewardPayload,
  DirectMessageEntry,
  GlobalChatMessage,
  HitConfirmationPayload,
  KillFeedEntry,
  MatchEndedSettlementSummary,
  OperativeDiscoveryFilter,
  OperativeDiscoveryResponse,
  PartyChatMessage,
  PartyInviteEntry,
  PartySquadInviteEntry,
  PartyStateSnapshot,
  PersonalizedGiftRealtimePayload,
  PlayerFirePayload,
  PlayerInputPayload,
  RoomSummary,
  SocialNotificationEvent,
  SocialStatePayload,
  SOCKET_EVENTS,
  WeaponFiredBroadcastPayload,
  WorldSnapshotPayload,
} from '../../shared/protocol';
import {
  type BotMatchLaunchPayload,
  type BotMatchReadyPayload,
  type MatchmakingAlertSeverity,
  type MatchmakingProposal,
  type MatchmakingQueueJoinPayload,
  type MatchmakingSessionSnapshot,
} from '../../shared/matchmaking';
import { Vec3Like, WeaponId } from '../../shared/weapons';
import { SOCKET_BASE_URL } from './apiConfig';

export interface LobbyDetailPayload {
  roomId: string;
  name: string;
  mapId: string;
  mapName: string;
  mode: GameMode;
  matchState?: MatchState;
  hostId: string;
  maxPlayers: number;
  fragLimit: number;
  durationSec: number;
  isPrivate?: boolean;
  customRules?: CustomMatchRules;
  teamNames?: { alpha: string; omega: string };
  players: Array<{
    id: string;
    name: string;
    team: string;
    isBot: boolean;
    botDifficulty?: BotDifficulty;
    kills: number;
    deaths: number;
    score: number;
    ready?: boolean;
  }>;
}

export interface NetworkCallbacks {
  onWelcome?: (data: { playerId: string; rooms: RoomSummary[] }) => void;
  onRoomList?: (rooms: RoomSummary[]) => void;
  onLobbyUpdated?: (lobby: LobbyDetailPayload) => void;
  onSnapshot?: (snapshot: WorldSnapshotPayload) => void;
  onWeaponState?: (state: {
    weaponId: WeaponId;
    ammo: number;
    reserveAmmo: number;
    isReloading: boolean;
    gunGameStage?: number;
    gunGameNextWeaponId?: WeaponId;
    promotedWeapon?: boolean;
  }) => void;
  onHitConfirmed?: (hit: HitConfirmationPayload) => void;
  onWeaponFiredBroadcast?: (data: WeaponFiredBroadcastPayload) => void;
  onPlayerDamaged?: (data: {
    targetId: string;
    attackerId: string;
    attackerPosition: Vec3Like;
    damage: number;
    isHeadshot: boolean;
    remainingHealth: number;
  }) => void;
  onPlayerDied?: (entry: KillFeedEntry) => void;
  onPlayerRespawned?: (data: {
    playerId: string;
    position: Vec3Like;
    yaw: number;
    health: number;
  }) => void;
  onMatchState?: (data: {
    roomId: string;
    matchState: MatchState;
    mode?: GameMode;
    mapId?: string;
  }) => void;
  onCountdown?: (data: { roomId: string; secondsRemaining: number }) => void;
  onMatchEnded?: (data: {
    roomId: string;
    mode: GameMode;
    mapId?: string;
    mapName?: string;
    winnerLabel: string;
    teamScores: { alpha: number; omega: number };
    standings: Array<{
      id: string;
      name: string;
      team: string;
      kills: number;
      deaths: number;
      score: number;
    }>;
    nextMatchInSec: number;
    settlement?: MatchEndedSettlementSummary;
  }) => void;
  onSocialState?: (state: SocialStatePayload) => void;
  onGlobalChatMessage?: (msg: GlobalChatMessage) => void;
  onDirectMessage?: (dm: DirectMessageEntry) => void;
  onPartyInvite?: (invite: PartyInviteEntry) => void;
  onPlayerSearchResults?: (results: Array<{ playerId: string; username: string; online: boolean }>) => void;
  onOperativeDiscovery?: (response: OperativeDiscoveryResponse) => void;
  onSocialNotification?: (notification: SocialNotificationEvent) => void;
  onSocialChatError?: (err: { channel: string; code: string; message: string }) => void;
  onPartyStateUpdate?: (payload: {
    party: PartyStateSnapshot | null;
    incomingInvites: PartySquadInviteEntry[];
  }) => void;
  onPartyInviteReceived?: (invite: PartySquadInviteEntry) => void;
  onPartyChatMessage?: (msg: PartyChatMessage) => void;
  onPartyActionError?: (err: { code: string; message: string }) => void;
  onEconomyStateUpdate?: (wallet: {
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
    entitlements?: {
      unlimitedCoins: boolean;
      unlimitedDiamonds: boolean;
      fullInventoryUnlock: boolean;
      unlimitedCoinsExpiresAtMs?: number;
      unlimitedDiamondsExpiresAtMs?: number;
      fullInventoryExpiresAtMs?: number;
    };
  }) => void;
  onCombatEliminationReward?: (payload: CombatEliminationRewardPayload) => void;
  onGiftReceived?: (gift: PersonalizedGiftRealtimePayload) => void;
  onOwnerDirectoryUpdate?: (evt: { eventType: string; playerId?: string; timestamp: number }) => void;
  onMatchmakingState?: (snapshot: MatchmakingSessionSnapshot) => void;
  onMatchmakingPlayerFound?: (data: {
    matchId: string;
    humansFound: number;
    roster: MatchmakingSessionSnapshot['roster'];
  }) => void;
  onMatchmakingTeamsAssigned?: (data: {
    matchId: string;
    teamNames: { alpha: string; omega: string };
    roster: MatchmakingSessionSnapshot['roster'];
  }) => void;
  onMatchmakingAllocated?: (data: {
    matchId: string;
    roomId: string;
    mode: GameMode;
    mapId: string;
    mapName: string;
    roster: MatchmakingSessionSnapshot['roster'];
    teamNames: { alpha: string; omega: string };
    countdownSec: number;
  }) => void;
  onMatchmakingCancelled?: (data: { queueId?: string; matchId?: string; reason: string }) => void;
  onMatchmakingError?: (err: {
    code: string;
    message: string;
    recoverable?: boolean;
    severity?: MatchmakingAlertSeverity;
  }) => void;
  onMatchmakingProposalOffer?: (proposal: MatchmakingProposal) => void;
  onMatchmakingProposalResolved?: (data: {
    proposalId: string;
    status: string;
    message: string;
    proposedMode?: GameMode;
    proposedMapId?: string;
    proposedMapName?: string;
  }) => void;
  onBotMatchReady?: (payload: BotMatchReadyPayload) => void;
  onError?: (err: { code: string; message: string }) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export class NetworkClient {
  private socket: Socket | null = null;
  private callbacks: NetworkCallbacks = {};
  private pingInterval: number | null = null;
  public serverEndpoint = '';
  public playerId = '';
  public connected = false;
  public rttMs = 12;
  public jitterMs = 2;
  public packetLossPct = 0;
  public snapshotRateHz = 30;
  private snapshotCounter = 0;
  private lastRateWindowMs = performance.now();
  private expectedSnapshotsPerSec = 30;

  public connect(callbacks: NetworkCallbacks, customServerUrl?: string): void {
    this.callbacks = callbacks;
    if (customServerUrl !== undefined) {
      this.serverEndpoint = customServerUrl.trim();
    }
    if (this.socket) {
      this.socket.disconnect();
    }

    const endpoint = this.serverEndpoint || SOCKET_BASE_URL || undefined;
    const savedSessionToken =
      typeof window !== 'undefined'
        ? window.localStorage.getItem('oz_session_token_v1') || undefined
        : undefined;
    const socketOpts = {
      reconnectionAttempts: 12,
      reconnectionDelay: 1200,
      reconnectionDelayMax: 15000,
      randomizationFactor: 0.7,
      timeout: 6000,
      auth: savedSessionToken ? { sessionToken: savedSessionToken } : undefined,
    };
    const socket = endpoint ? io(endpoint, socketOpts) : io(socketOpts);
    this.socket = socket;

    socket.on('connect', () => {
      this.connected = true;
      this.playerId = socket.id || '';
      this.callbacks.onConnectionChange?.(true);
    });

    socket.on('disconnect', () => {
      this.connected = false;
      this.callbacks.onConnectionChange?.(false);
    });

    socket.on(SOCKET_EVENTS.SERVER_WELCOME, (data) => {
      this.playerId = data.playerId;
      this.callbacks.onWelcome?.(data);
    });

    socket.on(SOCKET_EVENTS.LOBBY_LIST_RESPONSE, (rooms: RoomSummary[]) => {
      this.callbacks.onRoomList?.(rooms);
    });

    socket.on(SOCKET_EVENTS.LOBBY_UPDATED, (lobby: LobbyDetailPayload) => {
      this.callbacks.onLobbyUpdated?.(lobby);
    });

    socket.on(SOCKET_EVENTS.WORLD_SNAPSHOT, (snapshot: WorldSnapshotPayload) => {
      this.snapshotCounter++;
      const now = performance.now();
      if (now - this.lastRateWindowMs >= 1000) {
        const measuredHz = Math.round(
          (this.snapshotCounter * 1000) / (now - this.lastRateWindowMs)
        );
        this.snapshotRateHz = measuredHz;
        const missed = Math.max(0, this.expectedSnapshotsPerSec - measuredHz);
        const lossSample = Math.min(100, Math.round((missed / this.expectedSnapshotsPerSec) * 100));
        this.packetLossPct = Math.round(this.packetLossPct * 0.75 + lossSample * 0.25);
        this.snapshotCounter = 0;
        this.lastRateWindowMs = now;
      }
      this.callbacks.onSnapshot?.(snapshot);
    });

    socket.on(SOCKET_EVENTS.WEAPON_STATE, (state) => {
      this.callbacks.onWeaponState?.(state);
    });

    socket.on(SOCKET_EVENTS.WEAPON_HIT_CONFIRMED, (hit: HitConfirmationPayload) => {
      this.callbacks.onHitConfirmed?.(hit);
    });

    socket.on(SOCKET_EVENTS.WEAPON_FIRED_BROADCAST, (data: WeaponFiredBroadcastPayload) => {
      this.callbacks.onWeaponFiredBroadcast?.(data);
    });

    socket.on(SOCKET_EVENTS.PLAYER_DAMAGED, (data) => {
      this.callbacks.onPlayerDamaged?.(data);
    });

    socket.on(SOCKET_EVENTS.PLAYER_DIED, (entry: KillFeedEntry) => {
      this.callbacks.onPlayerDied?.(entry);
    });

    socket.on(SOCKET_EVENTS.PLAYER_RESPAWNED, (data) => {
      this.callbacks.onPlayerRespawned?.(data);
    });

    socket.on(SOCKET_EVENTS.MATCH_STATE, (data) => {
      this.callbacks.onMatchState?.(data);
    });

    socket.on(SOCKET_EVENTS.MATCH_COUNTDOWN, (data) => {
      this.callbacks.onCountdown?.(data);
    });

    socket.on(SOCKET_EVENTS.MATCH_ENDED, (data) => {
      this.callbacks.onMatchEnded?.(data);
    });

    socket.on(SOCKET_EVENTS.SOCIAL_STATE_RESPONSE, (state: SocialStatePayload) => {
      this.callbacks.onSocialState?.(state);
    });

    socket.on(SOCKET_EVENTS.SOCIAL_GLOBAL_CHAT_BROADCAST, (msg: GlobalChatMessage) => {
      this.callbacks.onGlobalChatMessage?.(msg);
    });

    socket.on(SOCKET_EVENTS.SOCIAL_DM_RECEIVE, (dm: DirectMessageEntry) => {
      this.callbacks.onDirectMessage?.(dm);
    });

    socket.on(SOCKET_EVENTS.SOCIAL_PARTY_INVITE_RECEIVE, (invite: PartyInviteEntry) => {
      this.callbacks.onPartyInvite?.(invite);
    });

    socket.on(
      SOCKET_EVENTS.SOCIAL_PLAYER_SEARCH_RESPONSE,
      (payload: { results: Array<{ playerId: string; username: string; online: boolean }> }) => {
        this.callbacks.onPlayerSearchResults?.(payload?.results || []);
      }
    );

    socket.on(SOCKET_EVENTS.SOCIAL_DISCOVERY_RESPONSE, (payload: OperativeDiscoveryResponse) => {
      this.callbacks.onOperativeDiscovery?.(payload);
    });

    socket.on(SOCKET_EVENTS.SOCIAL_NOTIFICATION, (evt: SocialNotificationEvent) => {
      this.callbacks.onSocialNotification?.(evt);
    });

    socket.on(
      SOCKET_EVENTS.SOCIAL_CHAT_ERROR,
      (err: { channel: string; code: string; message: string }) => {
        this.callbacks.onSocialChatError?.(err);
      }
    );

    socket.on(
      SOCKET_EVENTS.PARTY_STATE_UPDATE,
      (payload: { party: PartyStateSnapshot | null; incomingInvites: PartySquadInviteEntry[] }) => {
        this.callbacks.onPartyStateUpdate?.(payload);
      }
    );

    socket.on(SOCKET_EVENTS.PARTY_INVITE_RECEIVED, (invite: PartySquadInviteEntry) => {
      this.callbacks.onPartyInviteReceived?.(invite);
    });

    socket.on(SOCKET_EVENTS.PARTY_CHAT_RECEIVE, (msg: PartyChatMessage) => {
      this.callbacks.onPartyChatMessage?.(msg);
    });

    socket.on(SOCKET_EVENTS.PARTY_ACTION_ERROR, (err: { code: string; message: string }) => {
      this.callbacks.onPartyActionError?.(err);
    });

    socket.on(SOCKET_EVENTS.ECONOMY_STATE_UPDATE, (wallet) => {
      this.callbacks.onEconomyStateUpdate?.(wallet);
    });

    socket.on(
      SOCKET_EVENTS.COMBAT_ELIMINATION_REWARD,
      (payload: CombatEliminationRewardPayload) => {
        this.callbacks.onCombatEliminationReward?.(payload);
      }
    );

    socket.on(
      SOCKET_EVENTS.GIFT_RECEIVED,
      (gift: PersonalizedGiftRealtimePayload) => {
        this.callbacks.onGiftReceived?.(gift);
      }
    );

    socket.on(
      SOCKET_EVENTS.OWNER_DIRECTORY_UPDATE,
      (evt: { eventType: string; playerId?: string; timestamp: number }) => {
        this.callbacks.onOwnerDirectoryUpdate?.(evt);
      }
    );

    socket.on(SOCKET_EVENTS.MM_STATE_UPDATE, (snapshot: MatchmakingSessionSnapshot) => {
      this.callbacks.onMatchmakingState?.(snapshot);
    });

    socket.on(SOCKET_EVENTS.MM_PLAYER_FOUND, (data) => {
      this.callbacks.onMatchmakingPlayerFound?.(data);
    });

    socket.on(SOCKET_EVENTS.MM_TEAMS_ASSIGNED, (data) => {
      this.callbacks.onMatchmakingTeamsAssigned?.(data);
    });

    socket.on(SOCKET_EVENTS.MM_MATCH_ALLOCATED, (data) => {
      this.callbacks.onMatchmakingAllocated?.(data);
    });

    socket.on(SOCKET_EVENTS.MM_QUEUE_CANCELLED, (data) => {
      this.callbacks.onMatchmakingCancelled?.(data);
    });

    socket.on(SOCKET_EVENTS.MM_ERROR, (err) => {
      this.callbacks.onMatchmakingError?.(err);
    });

    socket.on(SOCKET_EVENTS.MM_PROPOSAL_OFFER, (proposal: MatchmakingProposal) => {
      this.callbacks.onMatchmakingProposalOffer?.(proposal);
    });

    socket.on(SOCKET_EVENTS.MM_PROPOSAL_RESOLVED, (data) => {
      this.callbacks.onMatchmakingProposalResolved?.(data);
    });

    socket.on(SOCKET_EVENTS.BOT_MATCH_READY, (payload: BotMatchReadyPayload) => {
      this.callbacks.onBotMatchReady?.(payload);
    });

    socket.on(SOCKET_EVENTS.SERVER_ERROR, (err) => {
      this.callbacks.onError?.(err);
    });

    socket.on(SOCKET_EVENTS.PONG_RESPONSE, (data: { clientTs: number }) => {
      const rtt = Math.max(1, Math.round(Date.now() - data.clientTs));
      const delta = Math.abs(rtt - this.rttMs);
      this.jitterMs = Math.max(1, Math.round(this.jitterMs * 0.7 + delta * 0.3));
      this.rttMs = Math.round(this.rttMs * 0.7 + rtt * 0.3);
    });

    if (this.pingInterval) window.clearInterval(this.pingInterval);
    this.pingInterval = window.setInterval(() => {
      if (this.connected && this.socket) {
        this.socket.emit(SOCKET_EVENTS.PING_CHECK, Date.now());
      }
    }, 2000);
  }

  public reconnect(customServerUrl?: string): void {
    this.connect(this.callbacks, customServerUrl ?? this.serverEndpoint);
  }

  public requestRoomList(): void {
    this.socket?.emit(SOCKET_EVENTS.LOBBY_LIST);
  }

  public syncIdentity(sessionToken: string, playerName: string, characterSkin?: string, weaponSkin?: string): void {
    this.socket?.emit(SOCKET_EVENTS.IDENTITY_SYNC, {
      sessionToken,
      playerName,
      characterSkin,
      weaponSkin,
    });
  }

  public requestEconomySync(sessionToken: string, xp?: number): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.ECONOMY_SYNC_REQUEST, { sessionToken, xp });
  }

  public requestSocialState(sessionToken: string): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_STATE_REQUEST, { sessionToken });
  }

  public subscribeOwnerCommand(sessionToken: string): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.OWNER_SUBSCRIBE, { sessionToken });
  }

  public sendGlobalChat(sessionToken: string, text: string): void {
    if (!sessionToken || !text.trim()) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_GLOBAL_CHAT_SEND, { sessionToken, text });
  }

  public sendDirectMessage(sessionToken: string, toPlayerId: string, text: string): void {
    if (!sessionToken || !toPlayerId || !text.trim()) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_DM_SEND, { sessionToken, toPlayerId, text });
  }

  public searchPlayers(sessionToken: string, query: string): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_PLAYER_SEARCH, { sessionToken, query });
  }

  public sendFriendRequest(sessionToken: string, targetQueryOrId: string): void {
    if (!sessionToken || !targetQueryOrId.trim()) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_FRIEND_REQUEST_SEND, { sessionToken, targetQueryOrId });
  }

  public respondFriendRequest(sessionToken: string, requestId: string, accept: boolean): void {
    if (!sessionToken || !requestId) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_FRIEND_REQUEST_RESPOND, { sessionToken, requestId, accept });
  }

  public removeFriend(sessionToken: string, friendPlayerId: string): void {
    if (!sessionToken || !friendPlayerId) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_FRIEND_REMOVE, { sessionToken, friendPlayerId });
  }

  public sendPartyInvite(
    sessionToken: string,
    opts: {
      toPlayerId: string;
      roomId: string;
      roomName: string;
      mode: string;
      mapName: string;
    }
  ): void {
    if (!sessionToken || !opts.toPlayerId || !opts.roomId) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_PARTY_INVITE_SEND, { sessionToken, ...opts });
  }

  public respondPartyInvite(sessionToken: string, inviteId: string, accept: boolean): void {
    if (!sessionToken || !inviteId) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_PARTY_INVITE_RESPOND, { sessionToken, inviteId, accept });
  }

  public sendModerationAction(
    sessionToken: string,
    opts: {
      targetPlayerId: string;
      action: 'block' | 'unblock' | 'mute' | 'unmute' | 'report';
      reason?: string;
    }
  ): void {
    if (!sessionToken || !opts.targetPlayerId) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_MODERATION_ACTION, { sessionToken, ...opts });
  }

  public requestOperativeDiscovery(
    sessionToken: string,
    opts: { filter?: OperativeDiscoveryFilter; query?: string; page?: number; pageSize?: number } = {}
  ): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_DISCOVERY_REQUEST, { sessionToken, ...opts });
  }

  public cancelFriendRequest(sessionToken: string, requestId: string): void {
    if (!sessionToken || !requestId) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_FRIEND_REQUEST_CANCEL, { sessionToken, requestId });
  }

  public markDirectMessagesRead(sessionToken: string, peerPlayerId: string): void {
    if (!sessionToken || !peerPlayerId) return;
    this.socket?.emit(SOCKET_EVENTS.SOCIAL_DM_MARK_READ, { sessionToken, peerPlayerId });
  }

  // Dedicated 8-Player Party System Emitters
  public requestPartyState(sessionToken: string): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_STATE_REQUEST, { sessionToken });
  }

  public createParty(sessionToken: string, mode: GameMode = GameMode.TDM): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_CREATE, { sessionToken, mode });
  }

  public leaveParty(sessionToken: string): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_LEAVE, { sessionToken });
  }

  public sendPartySquadInvite(sessionToken: string, toPlayerId: string): void {
    if (!sessionToken || !toPlayerId) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_INVITE_SEND, { sessionToken, toPlayerId });
  }

  public respondPartySquadInvite(sessionToken: string, inviteId: string, accept: boolean): void {
    if (!sessionToken || !inviteId) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_INVITE_RESPOND, { sessionToken, inviteId, accept });
  }

  public revokePartySquadInvite(sessionToken: string, inviteId: string): void {
    if (!sessionToken || !inviteId) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_INVITE_REVOKE, { sessionToken, inviteId });
  }

  public setPartyReady(sessionToken: string, ready: boolean): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_SET_READY, { sessionToken, ready });
  }

  public updatePartyConfig(
    sessionToken: string,
    opts: { mode?: GameMode; mapPreference?: string }
  ): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_UPDATE_CONFIG, { sessionToken, ...opts });
  }

  public kickPartyMember(sessionToken: string, targetPlayerId: string): void {
    if (!sessionToken || !targetPlayerId) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_KICK_MEMBER, { sessionToken, targetPlayerId });
  }

  public transferPartyLeader(sessionToken: string, targetPlayerId: string): void {
    if (!sessionToken || !targetPlayerId) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_TRANSFER_LEADER, { sessionToken, targetPlayerId });
  }

  public sendPartyChatMessage(sessionToken: string, text: string): void {
    if (!sessionToken || !text.trim()) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_CHAT_SEND, { sessionToken, text });
  }

  public launchPartyMatchmaking(sessionToken: string): void {
    if (!sessionToken) return;
    this.socket?.emit(SOCKET_EVENTS.PARTY_LAUNCH_MATCHMAKING, { sessionToken });
  }

  public createRoom(opts: {
    name: string;
    mode: GameMode;
    mapId?: string;
    playerName: string;
    sessionToken?: string;
    weaponId: WeaponId;
    characterSkin?: string;
    weaponSkin?: string;
    maxPlayers?: number;
    isPrivate?: boolean;
    fragLimit?: number;
    durationSec?: number;
    customRules?: CustomMatchRules;
    teamAlphaName?: string;
    teamOmegaName?: string;
  }): void {
    this.socket?.emit(SOCKET_EVENTS.LOBBY_CREATE, opts);
  }

  public joinRoom(
    roomId: string,
    playerName: string,
    weaponId: WeaponId,
    mapId?: string,
    sessionToken?: string,
    characterSkin?: string,
    weaponSkin?: string
  ): void {
    this.socket?.emit(SOCKET_EVENTS.LOBBY_JOIN, {
      roomId,
      playerName,
      weaponId,
      mapId,
      sessionToken,
      characterSkin,
      weaponSkin,
    });
  }

  public leaveRoom(): void {
    this.socket?.emit(SOCKET_EVENTS.LOBBY_LEAVE);
  }

  public addBotToCurrentRoom(difficulty?: BotDifficulty): void {
    this.socket?.emit(SOCKET_EVENTS.LOBBY_ADD_BOT, { difficulty });
  }

  public switchTeam(team?: TeamId): void {
    this.socket?.emit(SOCKET_EVENTS.LOBBY_SWITCH_TEAM, { team });
  }

  public toggleReady(ready?: boolean): void {
    this.socket?.emit(SOCKET_EVENTS.MATCH_READY, { ready });
  }

  public updateTeamNames(teamAlphaName: string, teamOmegaName: string): void {
    this.socket?.emit(SOCKET_EVENTS.LOBBY_UPDATE_TEAM_NAMES, {
      teamAlphaName,
      teamOmegaName,
    });
  }

  public updateRoomRules(opts: {
    mapId?: string;
    mode?: GameMode;
    fragLimit?: number;
    durationSec?: number;
    customRules?: CustomMatchRules;
    teamAlphaName?: string;
    teamOmegaName?: string;
  }): void {
    this.socket?.emit(SOCKET_EVENTS.LOBBY_UPDATE_RULES, opts);
  }

  public requestStartMatch(countdown = false): void {
    this.socket?.emit(SOCKET_EVENTS.MATCH_START_REQUEST, { countdown });
  }

  public joinMatchmakingQueue(payload: MatchmakingQueueJoinPayload): void {
    this.socket?.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, payload);
  }

  public cancelMatchmakingQueue(reason?: string): void {
    this.socket?.emit(SOCKET_EVENTS.MM_QUEUE_CANCEL, { reason });
  }

  public requestMatchmakingStatus(): void {
    this.socket?.emit(SOCKET_EVENTS.MM_QUEUE_STATUS_REQUEST);
  }

  public notifyMatchmakingClientLoaded(matchId: string): void {
    this.socket?.emit(SOCKET_EVENTS.MM_CLIENT_LOADED, { matchId });
  }

  public respondMatchmakingProposal(proposalId: string, accept: boolean): void {
    if (!proposalId) return;
    this.socket?.emit(SOCKET_EVENTS.MM_PROPOSAL_RESPOND, { proposalId, accept });
  }

  public requestReconnectSync(sessionToken?: string): void {
    this.socket?.emit(SOCKET_EVENTS.MM_RECONNECT_SYNC, { sessionToken });
  }

  public launchDedicatedBotMatch(payload: BotMatchLaunchPayload): void {
    this.socket?.emit(SOCKET_EVENTS.BOT_MATCH_LAUNCH, payload);
  }

  public sendInput(input: PlayerInputPayload): void {
    if (!this.connected) return;
    this.socket?.emit(SOCKET_EVENTS.PLAYER_INPUT, input);
  }

  public sendFire(fire: PlayerFirePayload): void {
    if (!this.connected) return;
    this.socket?.emit(SOCKET_EVENTS.PLAYER_FIRE, fire);
  }

  public sendReload(): void {
    if (!this.connected) return;
    this.socket?.emit(SOCKET_EVENTS.PLAYER_RELOAD);
  }

  public sendSelectWeapon(weaponId: WeaponId, weaponSkin?: string): void {
    if (!this.connected) return;
    this.socket?.emit(SOCKET_EVENTS.PLAYER_SELECT_WEAPON, { weaponId, weaponSkin });
  }

  public sendRespawnRequest(force = false): void {
    if (!this.connected) return;
    this.socket?.emit(SOCKET_EVENTS.PLAYER_RESPAWN_REQUEST, { force });
  }

  public disconnect(): void {
    if (this.pingInterval) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    this.socket?.disconnect();
    this.socket = null;
    this.connected = false;
  }
}
