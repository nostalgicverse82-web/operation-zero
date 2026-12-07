import crypto from 'node:crypto';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import { GameMode, type TeamId } from '../shared/constants.ts';
import {
  areMapPreferencesDirectlyCompatible,
  getCompatibleMapsForMode,
  getMatchmakingAlertSeverity,
  isMapCompatibleWithMode,
  LIVE_MATCHMAKING_MODES,
  MATCHMAKING_MAP_PROFILES,
  MATCHMAKING_MODE_CONFIGS,
  type MatchmakingDiagnosticsSnapshot,
  MatchmakingPhase,
  type MatchmakingPlayerEntry,
  type MatchmakingProposal,
  type MatchmakingQueueJoinPayload,
  type MatchmakingRegionId,
  type MatchmakingSessionSnapshot,
  resolveMatchMapFromPreferences,
  scoreCrossQueueCompatibility,
} from '../shared/matchmaking.ts';
import { SOCKET_EVENTS } from '../shared/protocol.ts';
import {
  canAccessMap,
  isDeveloperOnlyMap,
  resolveMapAccessRole,
} from '../shared/mapAccessPolicy.ts';
import { isValidGameMode, isValidWeaponId, sanitizePlayerName } from '../shared/validation.ts';
import type { WeaponId } from '../shared/weapons.ts';
import type { GameServer } from './GameServer.ts';
import type { IdentityStore } from './IdentityStore.ts';
import type { PartyManager } from './PartyManager.ts';
import { RateLimiter } from './RateLimiter.ts';

export interface QueueMember {
  socketId: string;
  playerKey: string; // Unique authoritative identity key (identityPlayerId || socketId)
  playerId: string;
  displayName: string;
  level: number;
  operatorId: string;
  weaponId: WeaponId;
  weaponSkin: string;
  partyId: string | null;
  isPartyLeader: boolean;
  isDeveloper?: boolean;
  disconnectedAtMs?: number | null;
}

export interface QueueGroupEntry {
  queueId: string;
  requestId: string;
  correlationId: string;
  version: number;
  mode: GameMode;
  mapPreference: string;
  regionId: MatchmakingRegionId;
  queuedAtMs: number;
  lastBroadcastAtMs?: number;
  members: QueueMember[];
  timeoutNotified: boolean;
  longWaitNotified: boolean;
  activeProposalId: string | null;
}

interface ActiveProposalRecord {
  proposalId: string;
  correlationId: string;
  kind: 'cross_map' | 'cross_mode';
  proposedMode: GameMode;
  proposedMapId: string;
  proposedMapName: string;
  compatibilityScore: number;
  reason: string;
  regionId: MatchmakingRegionId;
  createdAtMs: number;
  expiresAtMs: number;
  queueIds: [string, string];
  acceptedQueueIds: Set<string>;
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'invalidated';
}

export interface FormingMatchSession {
  matchId: string;
  correlationId: string;
  version: number;
  roomId: string | null;
  mode: GameMode;
  regionId: MatchmakingRegionId;
  assignedMapId: string;
  assignedMapName: string;
  phase: MatchmakingPhase;
  phaseStartedAtMs: number;
  countdownEndsAtMs: number;
  groups: QueueGroupEntry[];
  roster: MatchmakingPlayerEntry[];
  loadedSocketIds: Set<string>;
  teamNames: { alpha: string; omega: string };
}

export interface MatchmakingServiceOptions {
  queueTimeoutSec?: number;
  minPrepWindowSec?: number;
  lowPopGraceSec?: number;
  longWaitWarningSec?: number;
  proposalDiscoverySec?: number;
  proposalExpirySec?: number;
  reconnectGraceMs?: number;
  formingStageDelayMs?: number;
  balancingStageDelayMs?: number;
  allocatingStageDelayMs?: number;
  readyCountdownSec?: number;
  defaultRegionId?: MatchmakingRegionId;
  defaultRegionLabel?: string;
  isDeveloperSession?: (sessionToken?: string) => boolean;
  isDeveloperPlayerId?: (playerId: string) => boolean;
  partyManager?: PartyManager;
  getSocketsForPlayer?: (playerId: string) => string[];
  onPartyTicketChanged?: (partyId: string, ticketId: string | null, status: 'party_lobby' | 'searching' | 'match_forming' | 'in_match') => void;
}

/**
 * Authoritative Real-Human Matchmaking Service.
 *
 * Guarantees:
 * - Zero bots in live matchmaking queues or allocated live matches.
 * - Single shared atomic ticket for parties (whether launched from Party Room or Matchmaking Hub).
 * - Mandatory 15-second minimum matchmaking preparation window before launching.
 * - Long-wait warning at 20s and explicit-consent Smart Alternative Match Proposals (cross-map / cross-mode).
 * - Strict developer-only map lock enforcement (cyberia_1999 never proposed or allocated to non-devs).
 * - Mobile reconnect grace window + monotonic state versions to prevent stale state regressions.
 * - Race-safe cancellation via unique queueId + immediate removal from queues, proposals & forming sessions.
 */
export class MatchmakingService {
  private readonly io: SocketIOServer;
  private readonly gameServer: GameServer;
  private readonly identityStore?: IdentityStore;
  private readonly partyManager?: PartyManager;
  private readonly getSocketsForPlayer?: (playerId: string) => string[];
  private readonly onPartyTicketChanged?: MatchmakingServiceOptions['onPartyTicketChanged'];
  private readonly rateLimiter = new RateLimiter(24, 12);

  private readonly queueTimeoutSec: number;
  private readonly minPrepWindowSec: number;
  private readonly lowPopGraceSec: number;
  private readonly longWaitWarningSec: number;
  private readonly proposalDiscoverySec: number;
  private readonly proposalExpirySec: number;
  private readonly reconnectGraceMs: number;
  private readonly formingStageDelayMs: number;
  private readonly balancingStageDelayMs: number;
  private readonly allocatingStageDelayMs: number;
  private readonly readyCountdownSec: number;
  private readonly defaultRegionId: MatchmakingRegionId;
  private readonly defaultRegionLabel: string;
  private readonly isDeveloperSession?: (sessionToken?: string) => boolean;
  private readonly isDeveloperPlayerId?: (playerId: string) => boolean;

  // Authoritative state maps
  private waitingGroups = new Map<string, QueueGroupEntry>(); // queueId -> group
  private formingMatches = new Map<string, FormingMatchSession>(); // matchId -> forming/loading match
  private activeProposals = new Map<string, ActiveProposalRecord>(); // proposalId -> proposal
  private declinedPairCooldown = new Map<string, number>(); // sorted pair key -> cooldownUntilMs
  private socketToQueueId = new Map<string, string>();
  private socketToMatchId = new Map<string, string>();
  private playerKeyToSocketId = new Map<string, string>();
  private playerKeyToQueueId = new Map<string, string>();
  private playerKeyToMatchId = new Map<string, string>();
  private partyIdToQueueId = new Map<string, string>();
  private cancelledQueueIds = new Set<string>();
  private tickTimer: NodeJS.Timeout | null = null;

  // Sanitized diagnostics counters & bounded event ring buffer
  private counters = {
    totalTicketsCreated: 0,
    totalMatchesFormed: 0,
    totalProposalsOffered: 0,
    totalProposalsAccepted: 0,
    totalProposalsDeclined: 0,
    totalProposalsExpired: 0,
    disconnectsInQueue: 0,
    reconnectsRecovered: 0,
    duplicateRejections: 0,
    failedTransitions: 0,
  };
  private recentEvents: Array<{ ts: number; correlationId: string; kind: string; detail: string }> = [];

  constructor(
    io: SocketIOServer,
    gameServer: GameServer,
    identityStore?: IdentityStore,
    options: MatchmakingServiceOptions = {}
  ) {
    this.io = io;
    this.gameServer = gameServer;
    this.identityStore = identityStore;
    this.partyManager = options.partyManager;
    this.getSocketsForPlayer = options.getSocketsForPlayer;
    this.onPartyTicketChanged = options.onPartyTicketChanged;
    this.queueTimeoutSec = options.queueTimeoutSec ?? 90;
    this.minPrepWindowSec = Math.max(0, options.minPrepWindowSec ?? 15);
    this.lowPopGraceSec = Math.max(0, options.lowPopGraceSec ?? 15);
    this.longWaitWarningSec = Math.max(1, options.longWaitWarningSec ?? 20);
    this.proposalDiscoverySec = Math.max(1, options.proposalDiscoverySec ?? 20);
    this.proposalExpirySec = Math.max(5, options.proposalExpirySec ?? 15);
    this.reconnectGraceMs = Math.max(0, options.reconnectGraceMs ?? 8000);
    this.formingStageDelayMs = options.formingStageDelayMs ?? 900;
    this.balancingStageDelayMs = options.balancingStageDelayMs ?? 1100;
    this.allocatingStageDelayMs = options.allocatingStageDelayMs ?? 900;
    this.readyCountdownSec = options.readyCountdownSec ?? 4;
    this.defaultRegionId = options.defaultRegionId ?? 'local_lan';
    this.defaultRegionLabel = options.defaultRegionLabel ?? 'LOCAL / CENTRAL SERVER';
    this.isDeveloperSession = options.isDeveloperSession;
    this.isDeveloperPlayerId = options.isDeveloperPlayerId;
  }

  private recordDiagnosticEvent(correlationId: string, kind: string, detail: string): void {
    this.recentEvents.push({ ts: Date.now(), correlationId, kind, detail });
    if (this.recentEvents.length > 80) {
      this.recentEvents.shift();
    }
  }

  public start(): void {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => {
      this.tick(Date.now());
    }, 250);
  }

  public stop(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  public attachSocket(socket: Socket): void {
    socket.on(SOCKET_EVENTS.MM_QUEUE_JOIN, (raw: unknown) => {
      if (!this.rateLimiter.allow(`${socket.id}:mm_join`, 4)) {
        this.emitError(socket, 'RATE_LIMITED', 'Too many matchmaking requests. Please wait a moment.');
        return;
      }
      this.handleQueueJoin(socket, raw);
    });

    socket.on(SOCKET_EVENTS.MM_QUEUE_CANCEL, (raw: unknown) => {
      if (!this.rateLimiter.allow(`${socket.id}:mm_cancel`, 2)) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const reason =
        typeof obj.reason === 'string' && obj.reason.trim()
          ? obj.reason.trim().slice(0, 64)
          : 'Player cancelled matchmaking.';
      this.cancelSocket(socket.id, reason);
    });

    socket.on(SOCKET_EVENTS.MM_QUEUE_STATUS_REQUEST, () => {
      this.emitCurrentStatusToSocket(socket);
    });

    socket.on(SOCKET_EVENTS.MM_CLIENT_LOADED, (raw: unknown) => {
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const matchId = typeof obj.matchId === 'string' ? obj.matchId.trim() : '';
      this.handleClientLoaded(socket, matchId);
    });

    socket.on(SOCKET_EVENTS.MM_PROPOSAL_RESPOND, (raw: unknown) => {
      if (!this.rateLimiter.allow(`${socket.id}:mm_prop`, 4)) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const proposalId = typeof obj.proposalId === 'string' ? obj.proposalId.trim() : '';
      const accept = Boolean(obj.accept);
      this.handleProposalResponse(socket, proposalId, accept);
    });

    socket.on(SOCKET_EVENTS.MM_RECONNECT_SYNC, (raw: unknown) => {
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const token =
        typeof obj.sessionToken === 'string'
          ? obj.sessionToken
          : typeof socket.handshake?.auth?.sessionToken === 'string'
          ? socket.handshake.auth.sessionToken
          : undefined;
      if (token && this.identityStore) {
        const account = this.identityStore.validateSession(token);
        if (account) {
          this.reattachPlayerSocket(account.playerId, socket);
          return;
        }
      }
      this.emitCurrentStatusToSocket(socket);
    });

    socket.on('disconnect', () => {
      this.handleSocketDisconnect(socket.id);
    });
  }

  public getOnlineHumanCount(): number {
    return this.gameServer.getConnectedHumanCount();
  }

  public getQueueCountsByMode(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const cfg of LIVE_MATCHMAKING_MODES) {
      counts[cfg.id] = 0;
    }
    for (const group of this.waitingGroups.values()) {
      counts[group.mode] = (counts[group.mode] || 0) + group.members.length;
    }
    for (const match of this.formingMatches.values()) {
      if (match.phase !== MatchmakingPhase.IN_MATCH) {
        counts[match.mode] = (counts[match.mode] || 0) + match.roster.length;
      }
    }
    return counts;
  }

  public getRegionInfo(): { regionId: MatchmakingRegionId; regionLabel: string } {
    return {
      regionId: this.defaultRegionId,
      regionLabel: this.defaultRegionLabel,
    };
  }

  private resolveSocketMember(
    socket: Socket,
    raw: Record<string, unknown>,
    partyId: string | null,
    isPartyLeader: boolean
  ): QueueMember {
    const token =
      typeof raw.sessionToken === 'string'
        ? raw.sessionToken
        : typeof socket.handshake?.auth?.sessionToken === 'string'
        ? socket.handshake.auth.sessionToken
        : undefined;

    let playerId = socket.id;
    let displayName = sanitizePlayerName(raw.playerName);
    let level = Math.max(1, Math.min(999, Math.floor(Number(raw.level) || 1)));

    if (token && this.identityStore) {
      const account = this.identityStore.validateSession(token);
      if (account) {
        playerId = account.playerId;
        displayName = account.displayUsername;
      }
    }

    const weaponId: WeaponId = isValidWeaponId(raw.weaponId) ? raw.weaponId : 'assault_rifle';
    const operatorId =
      typeof raw.characterSkin === 'string' && raw.characterSkin.trim()
        ? raw.characterSkin.trim().slice(0, 48)
        : 'char_vanguard_default';
    const weaponSkin =
      typeof raw.weaponSkin === 'string' && raw.weaponSkin.trim()
        ? raw.weaponSkin.trim().slice(0, 48)
        : 'wrap_factory_slate';

    const isDeveloper = Boolean(token && this.isDeveloperSession?.(token));

    return {
      socketId: socket.id,
      playerKey: playerId,
      playerId,
      displayName,
      level,
      operatorId,
      weaponId,
      weaponSkin,
      partyId,
      isPartyLeader,
      isDeveloper,
    };
  }

  public handleQueueJoin(socket: Socket, raw: unknown): void {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<MatchmakingQueueJoinPayload> &
      Record<string, unknown>;

    const mode = obj.mode as GameMode;
    if (!isValidGameMode(mode) || !MATCHMAKING_MODE_CONFIGS[mode]?.isLiveQueueEligible) {
      this.emitError(
        socket,
        'INVALID_MODE',
        'Selected game mode is not eligible for Live Human Matchmaking.'
      );
      return;
    }

    const modeCfg = MATCHMAKING_MODE_CONFIGS[mode];
    const mapPreference =
      typeof obj.mapPreference === 'string' && obj.mapPreference.trim()
        ? obj.mapPreference.trim()
        : 'any';

    if (!isMapCompatibleWithMode(mapPreference, mode)) {
      this.emitError(
        socket,
        'INVALID_MAP',
        `Map "${mapPreference}" is not compatible with ${modeCfg.name}.`
      );
      return;
    }

    // Server-authoritative developer-only map lock check (never trust client flags)
    if (mapPreference !== 'any' && isDeveloperOnlyMap(mapPreference)) {
      const callerToken =
        typeof obj.sessionToken === 'string'
          ? obj.sessionToken
          : typeof socket.handshake?.auth?.sessionToken === 'string'
          ? socket.handshake.auth.sessionToken
          : undefined;
      const callerDev = Boolean(callerToken && this.isDeveloperSession?.(callerToken));
      const accessCheck = canAccessMap(
        mapPreference,
        resolveMapAccessRole({
          isAuthenticated: Boolean(callerToken && this.identityStore?.validateSession(callerToken)) || callerDev,
          isDeveloper: callerDev,
        })
      );
      if (!accessCheck.allowed) {
        this.emitError(
          socket,
          accessCheck.code || 'MAP_UNDER_CONSTRUCTION',
          accessCheck.message ||
            'This battlefield is currently under construction and unavailable for public play.'
        );
        return;
      }
    }

    const regionId: MatchmakingRegionId =
      obj.regionId === 'local_lan' || obj.regionId === 'public_primary'
        ? obj.regionId
        : this.defaultRegionId;

    // Prevent duplicate queue submissions for the same socket or same authenticated player
    const existingQueueId = this.socketToQueueId.get(socket.id);
    if (existingQueueId && this.waitingGroups.has(existingQueueId)) {
      const existingGroup = this.waitingGroups.get(existingQueueId)!;
      if (existingGroup.mode === mode && existingGroup.mapPreference === mapPreference) {
        // Idempotent re-sync
        this.emitGroupSnapshot(existingGroup, MatchmakingPhase.SEARCHING, 'SEARCHING FOR OPERATIVES');
        return;
      }
      this.counters.duplicateRejections += 1;
      this.emitError(
        socket,
        'DUPLICATE_QUEUE_REQUEST',
        'You are already in an active matchmaking queue. Cancel first to change mode.'
      );
      return;
    }

    const existingMatchId = this.socketToMatchId.get(socket.id);
    if (existingMatchId && this.formingMatches.has(existingMatchId)) {
      this.counters.duplicateRejections += 1;
      this.emitError(
        socket,
        'ALREADY_IN_MATCH_FORMATION',
        'You are already assigned to a forming live match.'
      );
      return;
    }

    // Converge PartyManager parties even when launched from MatchmakingHub (fixes Bug 2!)
    const selfCandidate = this.resolveSocketMember(socket, obj, null, false);
    if (this.partyManager) {
      const activeParty =
        (typeof obj.partyId === 'string' && obj.partyId.trim()
          ? this.partyManager.getPartyById(obj.partyId.trim())
          : null) || this.partyManager.getPartyForPlayer(selfCandidate.playerId);

      if (activeParty && activeParty.members.some((m) => m.playerId === selfCandidate.playerId)) {
        if (activeParty.leaderPlayerId !== selfCandidate.playerId) {
          this.emitError(
            socket,
            'PARTY_LEADER_REQUIRED',
            'Only the party leader can start matchmaking for your party.'
          );
          return;
        }
        // Sync party config first with server-authoritative developer map check
        const cfgRes = this.partyManager.updateConfig(selfCandidate.playerId, {
          mode,
          mapPreference,
          allowDeveloperOnlyMaps: Boolean(selfCandidate.isDeveloper),
        });
        if (!cfgRes.ok) {
          this.emitError(socket, cfgRes.code || 'PARTY_CONFIG_FAILED', cfgRes.message || 'Unable to update party config.');
          return;
        }
        const validation = this.partyManager.validatePartyForMatchmakingLaunch(selfCandidate.playerId);
        if (!validation.ok || !validation.party) {
          this.emitError(
            socket,
            validation.code || 'PARTY_NOT_READY',
            validation.message || 'Party is not ready for matchmaking.'
          );
          return;
        }
        const resolvedMembers: Array<{
          socketId: string;
          playerId: string;
          displayName: string;
          level: number;
          operatorId: string;
          weaponId: WeaponId;
          weaponSkin: string;
          isPartyLeader: boolean;
          isDeveloper?: boolean;
        }> = [];
        for (const pm of validation.party.members) {
          const memberSockIds =
            pm.playerId === selfCandidate.playerId
              ? [socket.id]
              : this.getSocketsForPlayer?.(pm.playerId) || [];
          const activeSockId = memberSockIds.find((sid) => this.io.sockets.sockets.has(sid));
          if (!activeSockId) {
            this.emitError(
              socket,
              'MEMBER_DISCONNECTED',
              `${pm.callsign} is not currently connected to the matchmaking server.`
            );
            return;
          }
          resolvedMembers.push({
            socketId: activeSockId,
            playerId: pm.playerId,
            displayName: pm.callsign,
            level: pm.level || 1,
            operatorId: pm.operatorId || 'char_vanguard_default',
            weaponId: (isValidWeaponId(pm.weaponId) ? pm.weaponId : 'assault_rifle') as WeaponId,
            weaponSkin: pm.weaponSkin || 'wrap_factory_slate',
            isPartyLeader: pm.isLeader,
            isDeveloper:
              pm.playerId === selfCandidate.playerId
                ? Boolean(selfCandidate.isDeveloper)
                : Boolean(this.isDeveloperPlayerId?.(pm.playerId)),
          });
        }
        const partyEnqueue = this.enqueuePartyFromPartyManager({
          partyId: validation.party.partyId,
          mode,
          mapPreference,
          regionId,
          members: resolvedMembers,
        });
        if (!partyEnqueue.ok) {
          this.emitError(
            socket,
            partyEnqueue.code || 'PARTY_QUEUE_FAILED',
            partyEnqueue.message || 'Unable to enqueue party.'
          );
        }
        return;
      }
    }

    // Build atomic party group if caller leads a valid human custom party room
    const partyRoomId =
      typeof obj.partyRoomId === 'string' && obj.partyRoomId.trim()
        ? obj.partyRoomId.trim().toUpperCase()
        : null;

    let members: QueueMember[] = [];
    if (partyRoomId) {
      const partyInfo = this.gameServer.getHumanPartyMembers(partyRoomId);
      if (partyInfo && partyInfo.members.length > 0) {
        if (partyInfo.hostId !== 'system' && partyInfo.hostId !== socket.id) {
          this.emitError(
            socket,
            'PARTY_LEADER_REQUIRED',
            'Only the party leader can start matchmaking for the party.'
          );
          return;
        }
        if (partyInfo.members.length > modeCfg.maxPartySize) {
          this.emitError(
            socket,
            'PARTY_TOO_LARGE',
            `${modeCfg.name} supports a maximum party size of ${modeCfg.maxPartySize}.`
          );
          return;
        }
        const partyId = `party_${partyRoomId}`;
        for (const pm of partyInfo.members) {
          const memberSocket = this.io.sockets.sockets.get(pm.socketId);
          if (!memberSocket) continue;
          if (
            this.socketToQueueId.has(pm.socketId) ||
            this.socketToMatchId.has(pm.socketId)
          ) {
            this.counters.duplicateRejections += 1;
            this.emitError(
              socket,
              'PARTY_MEMBER_ALREADY_QUEUED',
              `${pm.name} is already in another matchmaking session.`
            );
            return;
          }
          members.push({
            socketId: pm.socketId,
            playerKey: pm.identityPlayerId || pm.socketId,
            playerId: pm.identityPlayerId || pm.socketId,
            displayName: pm.name,
            level: pm.socketId === socket.id ? Math.max(1, Math.floor(Number(obj.level) || 1)) : 1,
            operatorId: pm.characterSkin || 'char_vanguard_default',
            weaponId: pm.weaponId || 'assault_rifle',
            weaponSkin: pm.weaponSkin || 'wrap_factory_slate',
            partyId,
            isPartyLeader: pm.socketId === partyInfo.hostId,
            disconnectedAtMs: null,
          });
        }
      }
    }

    if (members.length === 0) {
      const selfMember = selfCandidate;
      // Guard against same authenticated account queueing from two tabs simultaneously
      const priorSock = this.playerKeyToSocketId.get(selfMember.playerKey);
      if (priorSock && priorSock !== socket.id && (this.socketToQueueId.has(priorSock) || this.socketToMatchId.has(priorSock))) {
        this.counters.duplicateRejections += 1;
        this.emitError(
          socket,
          'ACCOUNT_ALREADY_QUEUED',
          'This operator account is already searching in another active session.'
        );
        return;
      }
      members = [selfMember];
    }

    const queueId = `q_${crypto.randomBytes(6).toString('hex')}`;
    const correlationId = `mm_${crypto.randomBytes(4).toString('hex')}`;
    const requestId =
      typeof obj.queueRequestId === 'string' && obj.queueRequestId.trim()
        ? obj.queueRequestId.trim().slice(0, 64)
        : queueId;

    const group: QueueGroupEntry = {
      queueId,
      requestId,
      correlationId,
      version: 1,
      mode,
      mapPreference,
      regionId,
      queuedAtMs: Date.now(),
      members,
      timeoutNotified: false,
      longWaitNotified: false,
      activeProposalId: null,
    };

    this.waitingGroups.set(queueId, group);
    this.counters.totalTicketsCreated += 1;
    for (const m of members) {
      this.socketToQueueId.set(m.socketId, queueId);
      this.playerKeyToSocketId.set(m.playerKey, m.socketId);
      this.playerKeyToQueueId.set(m.playerKey, queueId);
    }
    this.recordDiagnosticEvent(
      correlationId,
      'TICKET_CREATED',
      `${queueId} mode=${mode} map=${mapPreference} members=${members.length}`
    );

    // Acknowledge QUEUE_REQUESTED -> SEARCHING cleanly
    this.emitGroupSnapshot(group, MatchmakingPhase.QUEUE_REQUESTED, 'Validating operative session...');
    this.emitGroupSnapshot(
      group,
      MatchmakingPhase.SEARCHING,
      'SEARCHING FOR OPERATIVES'
    );

    // Immediately evaluate if compatible real humans are already waiting
    this.tryFormMatchesForMode(mode, regionId, Date.now());
  }

  public enqueuePartyFromPartyManager(opts: {
    partyId: string;
    mode: GameMode;
    mapPreference: string;
    regionId?: MatchmakingRegionId;
    members: Array<{
      socketId: string;
      playerId: string;
      displayName: string;
      level: number;
      operatorId: string;
      weaponId: WeaponId;
      weaponSkin: string;
      isPartyLeader: boolean;
      isDeveloper?: boolean;
    }>;
  }): { ok: boolean; code?: string; message?: string; queueId?: string } {
    const modeCfg = MATCHMAKING_MODE_CONFIGS[opts.mode];
    if (!isValidGameMode(opts.mode) || !modeCfg?.isLiveQueueEligible) {
      return {
        ok: false,
        code: 'INVALID_MODE',
        message: 'Selected game mode is not eligible for Live Human Matchmaking.',
      };
    }
    const mapPreference = opts.mapPreference?.trim() || 'any';
    if (!isMapCompatibleWithMode(mapPreference, opts.mode)) {
      return {
        ok: false,
        code: 'INVALID_MAP',
        message: `Map "${mapPreference}" is not compatible with ${modeCfg.name}.`,
      };
    }
    if (mapPreference !== 'any' && isDeveloperOnlyMap(mapPreference)) {
      const allDev = opts.members.length > 0 && opts.members.every((m) => m.isDeveloper === true);
      if (!allDev) {
        const check = canAccessMap(mapPreference, 'player');
        return {
          ok: false,
          code: check.code || 'MAP_UNDER_CONSTRUCTION',
          message:
            check.message ||
            'This battlefield is currently under construction and unavailable for public play.',
        };
      }
    }
    if (opts.members.length === 0) {
      return { ok: false, code: 'EMPTY_PARTY', message: 'No online party members available to queue.' };
    }
    if (opts.members.length > modeCfg.maxPartySize) {
      return {
        ok: false,
        code: 'PARTY_TOO_LARGE',
        message: `${modeCfg.name} supports a maximum party size of ${modeCfg.maxPartySize}. Parties are never split.`,
      };
    }

    // Idempotency guard: if this party already has an active shared ticket, re-sync all members instead of duplicating!
    const existingPartyQueueId = this.partyIdToQueueId.get(opts.partyId);
    if (existingPartyQueueId && this.waitingGroups.has(existingPartyQueueId)) {
      const existingGroup = this.waitingGroups.get(existingPartyQueueId)!;
      this.emitGroupSnapshot(existingGroup, MatchmakingPhase.SEARCHING, 'SEARCHING FOR OPERATIVES');
      return { ok: true, queueId: existingPartyQueueId };
    }

    const regionId: MatchmakingRegionId = opts.regionId || this.defaultRegionId;
    const queueMembers: QueueMember[] = [];
    for (const pm of opts.members) {
      if (!this.io.sockets.sockets.has(pm.socketId)) {
        return {
          ok: false,
          code: 'MEMBER_DISCONNECTED',
          message: `${pm.displayName} is not connected to the matchmaking server.`,
        };
      }
      if (this.socketToQueueId.has(pm.socketId) || this.socketToMatchId.has(pm.socketId)) {
        this.counters.duplicateRejections += 1;
        return {
          ok: false,
          code: 'PARTY_MEMBER_ALREADY_QUEUED',
          message: `${pm.displayName} is already in an active matchmaking session.`,
        };
      }
      queueMembers.push({
        socketId: pm.socketId,
        playerKey: pm.playerId,
        playerId: pm.playerId,
        displayName: pm.displayName,
        level: Math.max(1, Math.floor(pm.level || 1)),
        operatorId: pm.operatorId || 'char_vanguard_default',
        weaponId: pm.weaponId || 'assault_rifle',
        weaponSkin: pm.weaponSkin || 'wrap_factory_slate',
        partyId: opts.partyId,
        isPartyLeader: pm.isPartyLeader,
        isDeveloper: Boolean(pm.isDeveloper),
        disconnectedAtMs: null,
      });
    }

    const queueId = `q_${crypto.randomBytes(6).toString('hex')}`;
    const correlationId = `mm_${crypto.randomBytes(4).toString('hex')}`;
    const group: QueueGroupEntry = {
      queueId,
      requestId: queueId,
      correlationId,
      version: 1,
      mode: opts.mode,
      mapPreference,
      regionId,
      queuedAtMs: Date.now(),
      members: queueMembers,
      timeoutNotified: false,
      longWaitNotified: false,
      activeProposalId: null,
    };

    this.waitingGroups.set(queueId, group);
    this.partyIdToQueueId.set(opts.partyId, queueId);
    this.counters.totalTicketsCreated += 1;
    for (const m of queueMembers) {
      this.socketToQueueId.set(m.socketId, queueId);
      this.playerKeyToSocketId.set(m.playerKey, m.socketId);
      this.playerKeyToQueueId.set(m.playerKey, queueId);
    }

    this.onPartyTicketChanged?.(opts.partyId, queueId, 'searching');
    this.recordDiagnosticEvent(
      correlationId,
      'PARTY_TICKET_CREATED',
      `${queueId} party=${opts.partyId} mode=${opts.mode} map=${mapPreference} members=${queueMembers.length}`
    );

    this.emitGroupSnapshot(group, MatchmakingPhase.QUEUE_REQUESTED, 'Validating party deployment...');
    this.emitGroupSnapshot(group, MatchmakingPhase.SEARCHING, 'SEARCHING FOR OPERATIVES');
    this.tryFormMatchesForMode(opts.mode, regionId, Date.now());
    return { ok: true, queueId };
  }

  public cancelSocket(socketId: string, reason = 'Cancelled by operative'): boolean {
    const queueId = this.socketToQueueId.get(socketId);
    if (queueId) {
      const group = this.waitingGroups.get(queueId);
      if (group?.activeProposalId) {
        this.invalidateProposal(group.activeProposalId, 'A queued operative cancelled matchmaking.');
      }
      this.cancelledQueueIds.add(queueId);
      this.waitingGroups.delete(queueId);
      if (group) {
        const partyIds = new Set<string>();
        for (const m of group.members) {
          this.socketToQueueId.delete(m.socketId);
          this.playerKeyToSocketId.delete(m.playerKey);
          this.playerKeyToQueueId.delete(m.playerKey);
          if (m.partyId) partyIds.add(m.partyId);
          const sock = this.io.sockets.sockets.get(m.socketId);
          if (sock) {
            sock.emit(SOCKET_EVENTS.MM_QUEUE_CANCELLED, { queueId, reason });
            sock.emit(
              SOCKET_EVENTS.MM_STATE_UPDATE,
              this.buildIdleSnapshot(group.mode, group.mapPreference, group.regionId, MatchmakingPhase.CANCELLED, reason)
            );
          }
        }
        for (const pid of partyIds) {
          this.partyIdToQueueId.delete(pid);
          this.onPartyTicketChanged?.(pid, null, 'party_lobby');
        }
        this.recordDiagnosticEvent(group.correlationId, 'TICKET_CANCELLED', `${queueId} reason=${reason}`);
      }
      return true;
    }

    const matchId = this.socketToMatchId.get(socketId);
    if (matchId) {
      const session = this.formingMatches.get(matchId);
      if (session) {
        this.removeSocketFromFormingMatch(session, socketId, reason);
        return true;
      }
      this.socketToMatchId.delete(socketId);
    }
    return false;
  }

  private removeSocketFromFormingMatch(
    session: FormingMatchSession,
    socketId: string,
    reason: string
  ): void {
    // Identify which group the leaving socket belongs to (keep party atomic!)
    const leavingGroup = session.groups.find((g) => g.members.some((m) => m.socketId === socketId));
    const removedSocketIds = new Set<string>(
      leavingGroup ? leavingGroup.members.map((m) => m.socketId) : [socketId]
    );

    if (leavingGroup) {
      this.cancelledQueueIds.add(leavingGroup.queueId);
      for (const m of leavingGroup.members) {
        this.socketToMatchId.delete(m.socketId);
        this.playerKeyToSocketId.delete(m.playerKey);
        const sock = this.io.sockets.sockets.get(m.socketId);
        if (sock) {
          sock.emit(SOCKET_EVENTS.MM_QUEUE_CANCELLED, {
            queueId: leavingGroup.queueId,
            matchId: session.matchId,
            reason,
          });
          sock.emit(
            SOCKET_EVENTS.MM_STATE_UPDATE,
            this.buildIdleSnapshot(
              session.mode,
              leavingGroup.mapPreference,
              session.regionId,
              MatchmakingPhase.CANCELLED,
              reason
            )
          );
        }
      }
    } else {
      this.socketToMatchId.delete(socketId);
    }

    session.groups = session.groups.filter((g) => g !== leavingGroup);
    session.roster = session.roster.filter((r) => !removedSocketIds.has(r.socketId));
    for (const sid of removedSocketIds) {
      session.loadedSocketIds.delete(sid);
    }

    const modeCfg = MATCHMAKING_MODE_CONFIGS[session.mode];
    if (
      session.phase !== MatchmakingPhase.IN_MATCH &&
      session.roster.length < modeCfg.minHumanPlayers
    ) {
      // Drop below minimum human threshold: dissolve forming match and return remaining humans cleanly to SEARCHING!
      this.formingMatches.delete(session.matchId);
      if (session.roomId) {
        this.gameServer.cleanupEmptyMatchmakingRoom(session.roomId);
      }
      for (const remainingGroup of session.groups) {
        // Re-enqueue remaining real humans with original queue timestamp preserved
        this.waitingGroups.set(remainingGroup.queueId, remainingGroup);
        for (const m of remainingGroup.members) {
          this.socketToMatchId.delete(m.socketId);
          this.socketToQueueId.set(m.socketId, remainingGroup.queueId);
        }
        this.emitGroupSnapshot(
          remainingGroup,
          MatchmakingPhase.SEARCHING,
          'An operative left during match formation. Returning to live search...'
        );
      }
      return;
    }

    // Enough humans remain — rebalance teams & notify remaining roster
    if (session.phase !== MatchmakingPhase.IN_MATCH) {
      this.assignAuthoritativeTeams(session);
      this.broadcastMatchSession(session, 'Roster updated after operative departure.');
    }
  }

  public handleSocketDisconnect(socketId: string): void {
    const queueId = this.socketToQueueId.get(socketId);
    if (queueId && this.waitingGroups.has(queueId)) {
      const group = this.waitingGroups.get(queueId)!;
      this.counters.disconnectsInQueue += 1;
      if (this.reconnectGraceMs > 0) {
        const member = group.members.find((m) => m.socketId === socketId);
        if (member) {
          member.disconnectedAtMs = Date.now();
          this.recordDiagnosticEvent(
            group.correlationId,
            'MEMBER_DISCONNECT_GRACE',
            `${member.displayName} (${queueId}) holding ${this.reconnectGraceMs}ms grace`
          );
          this.emitGroupSnapshot(
            group,
            MatchmakingPhase.SEARCHING,
            `${member.displayName} connection interrupted — holding squad slot briefly...`
          );
          return;
        }
      }
      this.cancelSocket(socketId, 'Connection lost during matchmaking.');
      return;
    }

    const matchId = this.socketToMatchId.get(socketId);
    if (matchId && this.formingMatches.has(matchId)) {
      this.counters.disconnectsInQueue += 1;
      this.cancelSocket(socketId, 'Connection lost during matchmaking.');
    }
  }

  public reattachPlayerSocket(playerId: string, newSocket: Socket): boolean {
    if (!playerId) return false;

    const queueId = this.playerKeyToQueueId.get(playerId);
    if (queueId && this.waitingGroups.has(queueId)) {
      const group = this.waitingGroups.get(queueId)!;
      const member = group.members.find((m) => m.playerKey === playerId || m.playerId === playerId);
      if (member) {
        const oldSocketId = member.socketId;
        if (oldSocketId !== newSocket.id) {
          this.socketToQueueId.delete(oldSocketId);
          member.socketId = newSocket.id;
          this.socketToQueueId.set(newSocket.id, queueId);
          this.playerKeyToSocketId.set(member.playerKey, newSocket.id);
        }
        member.disconnectedAtMs = null;
        this.counters.reconnectsRecovered += 1;
        this.recordDiagnosticEvent(
          group.correlationId,
          'RECONNECT_RECOVERED',
          `${member.displayName} reattached to ${queueId}`
        );
        this.emitGroupSnapshot(group, MatchmakingPhase.SEARCHING, 'Reconnected — synchronized with live queue.');
        return true;
      }
    }

    const matchId = this.playerKeyToMatchId.get(playerId);
    if (matchId && this.formingMatches.has(matchId)) {
      const session = this.formingMatches.get(matchId)!;
      let rebound = false;
      for (const g of session.groups) {
        for (const m of g.members) {
          if (m.playerKey === playerId || m.playerId === playerId) {
            if (m.socketId !== newSocket.id) {
              this.socketToMatchId.delete(m.socketId);
              m.socketId = newSocket.id;
              this.socketToMatchId.set(newSocket.id, matchId);
              this.playerKeyToSocketId.set(m.playerKey, newSocket.id);
            }
            m.disconnectedAtMs = null;
            rebound = true;
          }
        }
      }
      for (const r of session.roster) {
        if (r.playerId === playerId) {
          r.socketId = newSocket.id;
          r.connectionStatus = 'connected';
          rebound = true;
        }
      }
      if (rebound) {
        this.counters.reconnectsRecovered += 1;
        newSocket.emit(
          SOCKET_EVENTS.MM_STATE_UPDATE,
          this.buildMatchSnapshot(session, 'Reconnected — synchronized with active match.')
        );
        return true;
      }
    }

    this.emitCurrentStatusToSocket(newSocket);
    return false;
  }

  public handleClientLoaded(socket: Socket, matchId: string): void {
    const mappedMatchId = matchId || this.socketToMatchId.get(socket.id) || '';
    const session = this.formingMatches.get(mappedMatchId);
    if (!session || !session.roomId) return;
    if (!session.roster.some((r) => r.socketId === socket.id)) return;

    session.loadedSocketIds.add(socket.id);

    // Join the allocated authoritative live room on the GameServer
    const member = this.findMemberInSession(session, socket.id);
    const entry = session.roster.find((r) => r.socketId === socket.id);
    if (member && entry) {
      this.gameServer.joinMatchedHumanToRoom(socket, session.roomId, {
        playerName: member.displayName,
        weaponId: member.weaponId,
        characterSkin: member.operatorId,
        weaponSkin: member.weaponSkin,
        forcedTeam: entry.team,
      });
    }

    // Mark session IN_MATCH once all players have entered the allocated room
    if (session.loadedSocketIds.size >= session.roster.length) {
      session.phase = MatchmakingPhase.IN_MATCH;
      session.version += 1;
      this.broadcastMatchSession(session, 'All operatives deployed. Match live.');
      const partyIds = new Set<string>();
      for (const r of session.roster) {
        this.socketToMatchId.delete(r.socketId);
        this.playerKeyToSocketId.delete(r.playerId);
        this.playerKeyToMatchId.delete(r.playerId);
        if (r.partyId) partyIds.add(r.partyId);
      }
      for (const pid of partyIds) {
        this.partyIdToQueueId.delete(pid);
        this.onPartyTicketChanged?.(pid, null, 'in_match');
      }
      this.formingMatches.delete(session.matchId);
    }
  }

  private findMemberInSession(session: FormingMatchSession, socketId: string): QueueMember | null {
    for (const g of session.groups) {
      const found = g.members.find((m) => m.socketId === socketId);
      if (found) return found;
    }
    return null;
  }

  public tick(nowMs: number): void {
    // 1. Prune expired disconnect grace windows & trigger 20s long-wait / timeout notices (NEVER add bots!)
    for (const group of Array.from(this.waitingGroups.values())) {
      let shouldCancel = false;
      for (const m of group.members) {
        const isConnected = this.io.sockets.sockets.has(m.socketId);
        if (isConnected) {
          m.disconnectedAtMs = null;
        } else {
          if (!m.disconnectedAtMs) {
            m.disconnectedAtMs = nowMs;
          }
          if (nowMs - m.disconnectedAtMs >= this.reconnectGraceMs) {
            shouldCancel = true;
            break;
          }
        }
      }
      if (shouldCancel) {
        this.cancelSocket(group.members[0].socketId, 'A queued operative disconnected beyond the reconnect grace window.');
        continue;
      }

      const elapsedSec = Math.floor((nowMs - group.queuedAtMs) / 1000);
      if (!group.longWaitNotified && elapsedSec >= this.longWaitWarningSec) {
        group.longWaitNotified = true;
        this.recordDiagnosticEvent(
          group.correlationId,
          'LONG_WAIT_WARNING',
          `${group.queueId} reached ${elapsedSec}s`
        );
        this.emitGroupSnapshot(
          group,
          MatchmakingPhase.SEARCHING,
          'GAME IS TAKING LONGER THAN EXPECTED — scanning compatible queues & arenas...'
        );
      }

      if (!group.timeoutNotified && elapsedSec >= this.queueTimeoutSec) {
        group.timeoutNotified = true;
        this.emitGroupSnapshot(
          group,
          MatchmakingPhase.SEARCHING,
          'Extended queue time — still searching for real operatives. You may continue waiting or accept a compatible alternative.'
        );
      }
    }

    // 2. Expire stale pending cross-queue proposals cleanly and restore original queues
    for (const proposal of Array.from(this.activeProposals.values())) {
      if (proposal.status === 'pending' && nowMs >= proposal.expiresAtMs) {
        this.expireProposal(proposal, nowMs);
      }
    }

    // 3. Try forming primary compatible matches across each live mode + region bucket
    const buckets = new Set<string>();
    for (const group of this.waitingGroups.values()) {
      buckets.add(`${group.mode}::${group.regionId}`);
    }
    for (const bucket of buckets) {
      const [mode, regionId] = bucket.split('::') as [GameMode, MatchmakingRegionId];
      this.tryFormMatchesForMode(mode, regionId, nowMs);
    }

    // 4. Smart Cross-Queue Alternative Proposal Discovery (for groups waiting >= proposalDiscoverySec)
    this.evaluateCrossQueueProposals(nowMs);

    // 5. Advance active forming matches through authoritative milestones
    for (const session of Array.from(this.formingMatches.values())) {
      this.advanceFormingMatch(session, nowMs);
    }
  }

  private getPairKey(qA: string, qB: string): string {
    return qA < qB ? `${qA}::${qB}` : `${qB}::${qA}`;
  }

  private evaluateCrossQueueProposals(nowMs: number): void {
    const eligible = Array.from(this.waitingGroups.values())
      .filter(
        (g) =>
          !g.activeProposalId &&
          !this.cancelledQueueIds.has(g.queueId) &&
          g.members.every((m) => this.io.sockets.sockets.has(m.socketId))
      )
      .sort((a, b) => a.queuedAtMs - b.queuedAtMs);

    if (eligible.length < 2) return;

    for (let i = 0; i < eligible.length; i++) {
      const a = eligible[i];
      if (a.activeProposalId) continue;
      const waitA = Math.max(0, Math.floor((nowMs - a.queuedAtMs) / 1000));
      let bestMatch: {
        b: QueueGroupEntry;
        result: ReturnType<typeof scoreCrossQueueCompatibility>;
      } | null = null;

      for (let j = i + 1; j < eligible.length; j++) {
        const b = eligible[j];
        if (b.activeProposalId) continue;
        const waitB = Math.max(0, Math.floor((nowMs - b.queuedAtMs) / 1000));
        // Require at least one ticket to have waited >= proposalDiscoverySec
        if (Math.max(waitA, waitB) < this.proposalDiscoverySec) continue;

        const pairKey = this.getPairKey(a.queueId, b.queueId);
        const cooldownUntil = this.declinedPairCooldown.get(pairKey) || 0;
        if (nowMs < cooldownUntil) continue;

        const res = scoreCrossQueueCompatibility(
          {
            queueId: a.queueId,
            mode: a.mode,
            mapPreference: a.mapPreference,
            regionId: a.regionId,
            memberCount: a.members.length,
            isParty: a.members.length > 1 || Boolean(a.members[0]?.partyId),
            allDeveloper: a.members.length > 0 && a.members.every((m) => m.isDeveloper === true),
            waitAgeSec: waitA,
          },
          {
            queueId: b.queueId,
            mode: b.mode,
            mapPreference: b.mapPreference,
            regionId: b.regionId,
            memberCount: b.members.length,
            isParty: b.members.length > 1 || Boolean(b.members[0]?.partyId),
            allDeveloper: b.members.length > 0 && b.members.every((m) => m.isDeveloper === true),
            waitAgeSec: waitB,
          }
        );

        if (res.compatible && res.proposedMode && res.proposedMapId && res.proposedMapName) {
          if (!bestMatch || res.score > bestMatch.result.score) {
            bestMatch = { b, result: res };
          }
        }
      }

      if (bestMatch && bestMatch.result.proposedMode && bestMatch.result.proposedMapId && bestMatch.result.proposedMapName) {
        const b = bestMatch.b;
        const proposalId = `prop_${crypto.randomBytes(5).toString('hex')}`;
        const correlationId = `pcorr_${crypto.randomBytes(4).toString('hex')}`;
        const record: ActiveProposalRecord = {
          proposalId,
          correlationId,
          kind: bestMatch.result.kind || 'cross_map',
          proposedMode: bestMatch.result.proposedMode,
          proposedMapId: bestMatch.result.proposedMapId,
          proposedMapName: bestMatch.result.proposedMapName,
          compatibilityScore: bestMatch.result.score,
          reason: bestMatch.result.reason,
          regionId: a.regionId,
          createdAtMs: nowMs,
          expiresAtMs: nowMs + this.proposalExpirySec * 1000,
          queueIds: [a.queueId, b.queueId],
          acceptedQueueIds: new Set<string>(),
          status: 'pending',
        };

        this.activeProposals.set(proposalId, record);
        a.activeProposalId = proposalId;
        b.activeProposalId = proposalId;
        this.counters.totalProposalsOffered += 1;
        this.recordDiagnosticEvent(
          correlationId,
          'PROPOSAL_OFFERED',
          `${proposalId} ${record.kind} ${record.proposedMode}@${record.proposedMapId} score=${record.compatibilityScore}`
        );

        for (const grp of [a, b]) {
          const clientProposal = this.buildClientProposalForGroup(record, grp.queueId);
          for (const m of grp.members) {
            const sock = this.io.sockets.sockets.get(m.socketId);
            sock?.emit(SOCKET_EVENTS.MM_PROPOSAL_OFFER, clientProposal);
          }
          this.emitGroupSnapshot(
            grp,
            MatchmakingPhase.SEARCHING,
            `Alternative match available: ${MATCHMAKING_MODE_CONFIGS[record.proposedMode].name} on ${record.proposedMapName}`
          );
        }
      }
    }
  }

  public handleProposalResponse(socket: Socket, proposalId: string, accept: boolean): void {
    const proposal = this.activeProposals.get(proposalId);
    if (!proposal || proposal.status !== 'pending') {
      this.counters.failedTransitions += 1;
      this.emitError(socket, 'PROPOSAL_EXPIRED', 'That match proposal is no longer active. Continuing primary search.');
      return;
    }

    const queueId = this.socketToQueueId.get(socket.id);
    if (!queueId || !proposal.queueIds.includes(queueId)) {
      this.counters.failedTransitions += 1;
      this.emitError(socket, 'PROPOSAL_UNAUTHORIZED', 'You are not a participant in that match proposal.');
      return;
    }

    const nowMs = Date.now();
    if (nowMs >= proposal.expiresAtMs) {
      this.expireProposal(proposal, nowMs);
      return;
    }

    // If caller is in a multi-player party, require party leader to accept/decline for the squad
    const callerGroup = this.waitingGroups.get(queueId);
    if (callerGroup && callerGroup.members.length > 1) {
      const callerMember = callerGroup.members.find((m) => m.socketId === socket.id);
      if (callerMember && !callerMember.isPartyLeader) {
        this.emitError(
          socket,
          'PARTY_LEADER_REQUIRED',
          'Only the party leader can accept or decline alternative match proposals.'
        );
        return;
      }
    }

    if (!accept) {
      proposal.status = 'declined';
      this.activeProposals.delete(proposal.proposalId);
      this.declinedPairCooldown.set(
        this.getPairKey(proposal.queueIds[0], proposal.queueIds[1]),
        nowMs + 45_000
      );
      this.counters.totalProposalsDeclined += 1;
      this.recordDiagnosticEvent(
        proposal.correlationId,
        'PROPOSAL_DECLINED',
        `${proposal.proposalId} declined by ${queueId}`
      );
      for (const qid of proposal.queueIds) {
        const grp = this.waitingGroups.get(qid);
        if (!grp) continue;
        grp.activeProposalId = null;
        for (const m of grp.members) {
          this.io.sockets.sockets.get(m.socketId)?.emit(SOCKET_EVENTS.MM_PROPOSAL_RESOLVED, {
            proposalId: proposal.proposalId,
            status: 'declined',
            message: 'Alternative match declined — continuing original queue search.',
          });
        }
        this.emitGroupSnapshot(
          grp,
          MatchmakingPhase.SEARCHING,
          'Continuing primary search with your original mode & map preferences...'
        );
      }
      return;
    }

    // Explicit acceptance by this queue
    proposal.acceptedQueueIds.add(queueId);

    // Check if ALL participating queues have accepted
    const allAccepted = proposal.queueIds.every((qid) => proposal.acceptedQueueIds.has(qid));
    if (!allAccepted) {
      for (const qid of proposal.queueIds) {
        const grp = this.waitingGroups.get(qid);
        if (!grp) continue;
        this.emitGroupSnapshot(
          grp,
          MatchmakingPhase.SEARCHING,
          qid === queueId
            ? 'Alternative match accepted — awaiting confirmation from other operatives...'
            : 'Other operatives accepted the alternative match — confirm to deploy!'
        );
      }
      return;
    }

    // Re-validate BOTH tickets atomically before merging
    const groupA = this.waitingGroups.get(proposal.queueIds[0]);
    const groupB = this.waitingGroups.get(proposal.queueIds[1]);
    const valid =
      Boolean(groupA && groupB) &&
      !this.cancelledQueueIds.has(proposal.queueIds[0]) &&
      !this.cancelledQueueIds.has(proposal.queueIds[1]) &&
      groupA!.members.every((m) => this.io.sockets.sockets.has(m.socketId)) &&
      groupB!.members.every((m) => this.io.sockets.sockets.has(m.socketId));

    const allDev =
      valid &&
      [...groupA!.members, ...groupB!.members].every((m) => m.isDeveloper === true);

    if (!valid || (!allDev && isDeveloperOnlyMap(proposal.proposedMapId))) {
      this.invalidateProposal(proposal.proposalId, 'One of the queued tickets changed before confirmation.');
      return;
    }

    proposal.status = 'accepted';
    this.activeProposals.delete(proposal.proposalId);
    groupA!.activeProposalId = null;
    groupB!.activeProposalId = null;
    this.counters.totalProposalsAccepted += 1;
    this.recordDiagnosticEvent(
      proposal.correlationId,
      'PROPOSAL_ACCEPTED_MERGED',
      `${proposal.proposalId} merged ${groupA!.queueId}+${groupB!.queueId} into ${proposal.proposedMode}@${proposal.proposedMapId}`
    );

    for (const grp of [groupA!, groupB!]) {
      for (const m of grp.members) {
        this.io.sockets.sockets.get(m.socketId)?.emit(SOCKET_EVENTS.MM_PROPOSAL_RESOLVED, {
          proposalId: proposal.proposalId,
          status: 'accepted',
          proposedMode: proposal.proposedMode,
          proposedMapId: proposal.proposedMapId,
          proposedMapName: proposal.proposedMapName,
          message: `All operatives accepted ${MATCHMAKING_MODE_CONFIGS[proposal.proposedMode].name} on ${proposal.proposedMapName}!`,
        });
      }
    }

    this.createFormingMatchSession(
      [groupA!, groupB!],
      proposal.proposedMode,
      proposal.regionId,
      { id: proposal.proposedMapId, name: proposal.proposedMapName },
      nowMs
    );
  }

  private expireProposal(proposal: ActiveProposalRecord, nowMs: number): void {
    proposal.status = 'expired';
    this.activeProposals.delete(proposal.proposalId);
    this.declinedPairCooldown.set(
      this.getPairKey(proposal.queueIds[0], proposal.queueIds[1]),
      nowMs + 25_000
    );
    this.counters.totalProposalsExpired += 1;
    this.recordDiagnosticEvent(proposal.correlationId, 'PROPOSAL_EXPIRED', `${proposal.proposalId}`);
    for (const qid of proposal.queueIds) {
      const grp = this.waitingGroups.get(qid);
      if (!grp) continue;
      grp.activeProposalId = null;
      for (const m of grp.members) {
        this.io.sockets.sockets.get(m.socketId)?.emit(SOCKET_EVENTS.MM_PROPOSAL_RESOLVED, {
          proposalId: proposal.proposalId,
          status: 'expired',
          message: 'Alternative match offer expired — continuing your primary search.',
        });
      }
      this.emitGroupSnapshot(
        grp,
        MatchmakingPhase.SEARCHING,
        'Alternative offer expired — continuing primary search...'
      );
    }
  }

  private invalidateProposal(proposalId: string, reason: string): void {
    const proposal = this.activeProposals.get(proposalId);
    if (!proposal) return;
    proposal.status = 'invalidated';
    this.activeProposals.delete(proposalId);
    for (const qid of proposal.queueIds) {
      const grp = this.waitingGroups.get(qid);
      if (!grp) continue;
      grp.activeProposalId = null;
      for (const m of grp.members) {
        this.io.sockets.sockets.get(m.socketId)?.emit(SOCKET_EVENTS.MM_PROPOSAL_RESOLVED, {
          proposalId,
          status: 'invalidated',
          message: reason,
        });
      }
      this.emitGroupSnapshot(grp, MatchmakingPhase.SEARCHING, reason);
    }
  }

  private buildClientProposalForGroup(
    proposal: ActiveProposalRecord,
    viewerQueueId: string
  ): MatchmakingProposal {
    const participants = proposal.queueIds
      .map((qid) => {
        const g = this.waitingGroups.get(qid);
        if (!g) return null;
        return {
          queueId: g.queueId,
          partyId: g.members[0]?.partyId || null,
          memberCount: g.members.length,
          originalMode: g.mode,
          originalMapPreference: g.mapPreference,
          accepted: proposal.acceptedQueueIds.has(g.queueId),
          displayNames: g.members.map((m) => m.displayName),
        };
      })
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    const totalHumans = participants.reduce((acc, p) => acc + p.memberCount, 0);
    const yourQueueAccepted = proposal.acceptedQueueIds.has(viewerQueueId);
    const waitingOnOthers = yourQueueAccepted && proposal.acceptedQueueIds.size < proposal.queueIds.length;

    return {
      proposalId: proposal.proposalId,
      proposedMode: proposal.proposedMode,
      proposedMapId: proposal.proposedMapId,
      proposedMapName: proposal.proposedMapName,
      kind: proposal.kind,
      compatibilityScore: proposal.compatibilityScore,
      reason: proposal.reason,
      createdAtMs: proposal.createdAtMs,
      expiresAtMs: proposal.expiresAtMs,
      totalHumans,
      participants,
      yourQueueAccepted,
      waitingOnOthers,
      status: proposal.status,
    };
  }

  private getTargetPlayersForMode(mode: GameMode): number {
    const modeCfg = MATCHMAKING_MODE_CONFIGS[mode];
    if (!modeCfg) return 2;
    return Math.min(modeCfg.maxPlayers, Math.max(modeCfg.minHumanPlayers, Math.min(6, modeCfg.maxPlayers)));
  }

  private tryFormMatchesForMode(mode: GameMode, regionId: MatchmakingRegionId, nowMs: number): void {
    const modeCfg = MATCHMAKING_MODE_CONFIGS[mode];
    if (!modeCfg || !modeCfg.isLiveQueueEligible) return;

    const candidates = Array.from(this.waitingGroups.values())
      .filter((g) => g.mode === mode && g.regionId === regionId && !this.cancelledQueueIds.has(g.queueId))
      .sort((a, b) => a.queuedAtMs - b.queuedAtMs);

    if (candidates.length === 0) return;

    const minPrepMs = this.minPrepWindowSec * 1000;
    const lowPopGraceMs = this.lowPopGraceSec * 1000;
    const targetPlayers = this.getTargetPlayersForMode(mode);

    // Emit live 1Hz telemetry to queued groups while searching or in prep/grace hold
    const broadcastBucketHeartbeat = (
      groups: QueueGroupEntry[],
      humansInBucket: number,
      prepRemSec: number,
      lowPopActive: boolean,
      lowPopRemSec: number,
      statusMessage: string
    ) => {
      for (const g of groups) {
        if (!g.lastBroadcastAtMs || nowMs - g.lastBroadcastAtMs >= 950) {
          g.lastBroadcastAtMs = nowMs;
          const msg =
            g.longWaitNotified && humansInBucket < modeCfg.minHumanPlayers
              ? 'GAME IS TAKING LONGER THAN EXPECTED — scanning compatible queues & arenas...'
              : statusMessage;
          this.emitGroupSnapshot(g, MatchmakingPhase.SEARCHING, msg, {
            queuedHumansInBucket: humansInBucket,
            prepRemainingSec: prepRemSec,
            lowPopGraceActive: lowPopActive,
            lowPopGraceRemainingSec: lowPopRemSec,
            targetPlayers,
            bucketRoster: groups.flatMap((grp) => grp.members),
          });
        }
      }
    };

    // Pack ONLY groups whose map preferences are directly compatible (never silently force conflicting specific maps!)
    const seed = candidates[0];
    const seedDev = seed.members.every((m) => m.isDeveloper === true);
    const compatibleCohort: QueueGroupEntry[] = [seed];
    let selectedCount = seed.members.length;
    let lockedMapPref = seed.mapPreference;

    for (let i = 1; i < candidates.length; i++) {
      const group = candidates[i];
      if (selectedCount + group.members.length > modeCfg.maxPlayers) continue;
      const bothDev = seedDev && group.members.every((m) => m.isDeveloper === true);
      if (!areMapPreferencesDirectlyCompatible(lockedMapPref, group.mapPreference, mode, bothDev)) {
        continue;
      }
      if (lockedMapPref === 'any' && group.mapPreference !== 'any') {
        lockedMapPref = group.mapPreference;
      }
      compatibleCohort.push(group);
      selectedCount += group.members.length;
      if (selectedCount >= modeCfg.maxPlayers) break;
    }

    // Heartbeat for non-cohort candidates (e.g. different specific map waiting for primary or cross-map proposal)
    const cohortIds = new Set(compatibleCohort.map((g) => g.queueId));
    const nonCohort = candidates.filter((g) => !cohortIds.has(g.queueId));
    for (const g of nonCohort) {
      const ageMs = Math.max(0, nowMs - g.queuedAtMs);
      const prepRem = Math.max(0, Math.ceil((minPrepMs - ageMs) / 1000));
      broadcastBucketHeartbeat(
        [g],
        g.members.length,
        prepRem,
        false,
        0,
        prepRem > 0
          ? `Searching for operatives on ${g.mapPreference === 'any' ? 'Any Map' : MATCHMAKING_MAP_PROFILES[g.mapPreference]?.name || g.mapPreference} · Minimum wait (${prepRem}s)...`
          : g.longWaitNotified
          ? 'GAME IS TAKING LONGER THAN EXPECTED — checking compatible operatives on other maps...'
          : `Searching for real operatives (${g.members.length}/${modeCfg.minHumanPlayers} minimum required)...`
      );
    }

    if (selectedCount < modeCfg.minHumanPlayers) {
      const oldestAgeMs = Math.max(0, nowMs - compatibleCohort[0].queuedAtMs);
      const prepRemSec = Math.max(0, Math.ceil((minPrepMs - oldestAgeMs) / 1000));
      broadcastBucketHeartbeat(
        compatibleCohort,
        selectedCount,
        prepRemSec,
        false,
        0,
        prepRemSec > 0
          ? `Searching for operatives · Minimum wait complete in ${prepRemSec}s...`
          : `Searching for real operatives (${selectedCount}/${modeCfg.minHumanPlayers} minimum required)...`
      );
      return;
    }

    // For team-based TDM, verify we have at least 2 distinct sides without ever splitting a party
    if (modeCfg.isTeamBased && compatibleCohort.length === 1 && compatibleCohort[0].members.length > 1) {
      const oldestAgeMs = Math.max(0, nowMs - compatibleCohort[0].queuedAtMs);
      const prepRemSec = Math.max(0, Math.ceil((minPrepMs - oldestAgeMs) / 1000));
      broadcastBucketHeartbeat(
        compatibleCohort,
        selectedCount,
        prepRemSec,
        false,
        0,
        'Squad locked — searching for opposing human operatives...'
      );
      return;
    }

    // Enforce server-authoritative minimum 15-second preparation window before launching!
    const oldestQueuedAtMs = compatibleCohort[0].queuedAtMs;
    const oldestAgeMs = Math.max(0, nowMs - oldestQueuedAtMs);
    if (oldestAgeMs < minPrepMs) {
      const prepRemSec = Math.max(1, Math.ceil((minPrepMs - oldestAgeMs) / 1000));
      broadcastBucketHeartbeat(
        compatibleCohort,
        selectedCount,
        prepRemSec,
        false,
        0,
        `${selectedCount}/${modeCfg.maxPlayers} operatives confirmed — minimum wait complete in ${prepRemSec}s...`
      );
      return;
    }

    // Enforce configurable low-population grace period when only minimal players have joined
    const totalHoldMs = minPrepMs + lowPopGraceMs;
    if (selectedCount < targetPlayers && oldestAgeMs < totalHoldMs) {
      const graceRemSec = Math.max(1, Math.ceil((totalHoldMs - oldestAgeMs) / 1000));
      broadcastBucketHeartbeat(
        compatibleCohort,
        selectedCount,
        0,
        true,
        graceRemSec,
        `${selectedCount}/${modeCfg.maxPlayers} operatives ready — scanning for additional operatives (${graceRemSec}s grace)...`
      );
      return;
    }

    const preferences = compatibleCohort.map((g) => g.mapPreference);
    const allSelectedAreDeveloper =
      compatibleCohort.length > 0 &&
      compatibleCohort.every((g) => g.members.length > 0 && g.members.every((m) => m.isDeveloper === true));
    const resolvedMap = resolveMatchMapFromPreferences(mode, preferences, {
      allowDeveloperOnlyMaps: allSelectedAreDeveloper,
    });

    this.createFormingMatchSession(
      compatibleCohort,
      mode,
      regionId,
      { id: resolvedMap.id, name: resolvedMap.name },
      nowMs
    );
  }

  private createFormingMatchSession(
    selectedGroups: QueueGroupEntry[],
    mode: GameMode,
    regionId: MatchmakingRegionId,
    resolvedMap: { id: string; name: string },
    nowMs: number
  ): void {
    // Invalidate any pending proposals attached to selected groups & remove from waiting queues atomically
    for (const g of selectedGroups) {
      if (g.activeProposalId) {
        this.invalidateProposal(g.activeProposalId, 'Match found in primary queue.');
      }
      this.waitingGroups.delete(g.queueId);
    }

    const matchId = `mm_${crypto.randomBytes(6).toString('hex')}`;
    const correlationId = `mcorr_${crypto.randomBytes(4).toString('hex')}`;
    const roster: MatchmakingPlayerEntry[] = [];
    const partyIds = new Set<string>();

    for (const g of selectedGroups) {
      for (const m of g.members) {
        this.socketToQueueId.delete(m.socketId);
        this.playerKeyToQueueId.delete(m.playerKey);
        this.socketToMatchId.set(m.socketId, matchId);
        this.playerKeyToMatchId.set(m.playerKey, matchId);
        if (m.partyId) partyIds.add(m.partyId);
        roster.push({
          socketId: m.socketId,
          playerId: m.playerId,
          displayName: m.displayName,
          level: m.level,
          operatorId: m.operatorId,
          team: 'none',
          partyId: m.partyId,
          isPartyLeader: m.isPartyLeader,
          connectionStatus: 'connected',
          ready: true,
          isBot: false,
        });
      }
    }

    for (const pid of partyIds) {
      this.onPartyTicketChanged?.(pid, matchId, 'match_forming');
    }

    const session: FormingMatchSession = {
      matchId,
      correlationId,
      version: 1,
      roomId: null,
      mode,
      regionId,
      assignedMapId: resolvedMap.id,
      assignedMapName: resolvedMap.name,
      phase: MatchmakingPhase.PLAYER_FOUND,
      phaseStartedAtMs: nowMs,
      countdownEndsAtMs: 0,
      groups: selectedGroups,
      roster,
      loadedSocketIds: new Set<string>(),
      teamNames: { alpha: 'TEAM ALPHA', omega: 'TEAM OMEGA' },
    };

    this.formingMatches.set(matchId, session);
    this.counters.totalMatchesFormed += 1;
    this.recordDiagnosticEvent(
      correlationId,
      'MATCH_FORMED',
      `${matchId} ${mode}@${resolvedMap.id} humans=${roster.length}`
    );

    for (const r of session.roster) {
      const sock = this.io.sockets.sockets.get(r.socketId);
      sock?.emit(SOCKET_EVENTS.MM_PLAYER_FOUND, {
        matchId,
        humansFound: session.roster.length,
        roster: session.roster,
      });
    }
    this.broadcastMatchSession(
      session,
      `${session.roster.length} real operatives confirmed. Forming match...`
    );
  }

  private assignAuthoritativeTeams(session: FormingMatchSession): void {
    const modeCfg = MATCHMAKING_MODE_CONFIGS[session.mode];
    if (!modeCfg.isTeamBased) {
      for (const r of session.roster) {
        r.team = 'none';
      }
      return;
    }

    // Keep parties intact: sort groups largest-first and greedily place on smaller team (max 4 per side)
    let alphaCount = 0;
    let omegaCount = 0;
    const sortedGroups = [...session.groups].sort((a, b) => b.members.length - a.members.length);

    for (const g of sortedGroups) {
      const targetTeam: TeamId =
        alphaCount <= omegaCount && alphaCount + g.members.length <= 4
          ? 'alpha'
          : omegaCount + g.members.length <= 4
          ? 'omega'
          : 'alpha';

      for (const m of g.members) {
        const entry = session.roster.find((r) => r.socketId === m.socketId);
        if (entry) {
          entry.team = targetTeam;
          if (targetTeam === 'alpha') alphaCount++;
          else omegaCount++;
        }
      }
    }
  }

  private advanceFormingMatch(session: FormingMatchSession, nowMs: number): void {
    const elapsed = nowMs - session.phaseStartedAtMs;

    if (session.phase === MatchmakingPhase.PLAYER_FOUND && elapsed >= this.formingStageDelayMs) {
      session.phase = MatchmakingPhase.MATCH_FORMING;
      session.version += 1;
      session.phaseStartedAtMs = nowMs;
      this.broadcastMatchSession(session, 'Locking operative cohort & map parameters...');
      return;
    }

    if (session.phase === MatchmakingPhase.MATCH_FORMING && elapsed >= this.formingStageDelayMs) {
      session.phase = MatchmakingPhase.TEAM_BALANCING;
      session.version += 1;
      session.phaseStartedAtMs = nowMs;
      this.assignAuthoritativeTeams(session);
      for (const r of session.roster) {
        const sock = this.io.sockets.sockets.get(r.socketId);
        sock?.emit(SOCKET_EVENTS.MM_TEAMS_ASSIGNED, {
          matchId: session.matchId,
          teamNames: session.teamNames,
          roster: session.roster,
        });
      }
      this.broadcastMatchSession(session, 'Authoritative squad & team assignments locked.');
      return;
    }

    if (session.phase === MatchmakingPhase.TEAM_BALANCING && elapsed >= this.balancingStageDelayMs) {
      session.phase = MatchmakingPhase.SERVER_ALLOCATING;
      session.version += 1;
      session.phaseStartedAtMs = nowMs;
      this.broadcastMatchSession(session, 'Allocating dedicated live match instance...');

      const allowDevMaps =
        session.groups.length > 0 &&
        session.groups.every((g) => g.members.length > 0 && g.members.every((m) => m.isDeveloper === true));
      const room = this.gameServer.allocateLiveMatchRoom({
        matchId: session.matchId,
        mode: session.mode,
        mapId: session.assignedMapId,
        maxPlayers: MATCHMAKING_MODE_CONFIGS[session.mode].maxPlayers,
        teamNames: session.teamNames,
        allowDeveloperOnlyMaps: allowDevMaps,
      });
      session.roomId = room.roomId;
      return;
    }

    if (
      session.phase === MatchmakingPhase.SERVER_ALLOCATING &&
      session.roomId &&
      elapsed >= this.allocatingStageDelayMs
    ) {
      session.phase = MatchmakingPhase.MATCH_READY;
      session.version += 1;
      session.phaseStartedAtMs = nowMs;
      session.countdownEndsAtMs = nowMs + this.readyCountdownSec * 1000;
      for (const r of session.roster) {
        const sock = this.io.sockets.sockets.get(r.socketId);
        sock?.emit(SOCKET_EVENTS.MM_MATCH_ALLOCATED, {
          matchId: session.matchId,
          roomId: session.roomId,
          mode: session.mode,
          mapId: session.assignedMapId,
          mapName: session.assignedMapName,
          roster: session.roster,
          teamNames: session.teamNames,
          countdownSec: this.readyCountdownSec,
        });
      }
      this.broadcastMatchSession(session, 'Match confirmed! Deployment countdown active.');
      return;
    }

    if (session.phase === MatchmakingPhase.MATCH_READY) {
      const remainingSec = Math.max(0, Math.ceil((session.countdownEndsAtMs - nowMs) / 1000));
      if (nowMs >= session.countdownEndsAtMs) {
        session.phase = MatchmakingPhase.LOADING;
        session.version += 1;
        session.phaseStartedAtMs = nowMs;
        this.broadcastMatchSession(session, 'Loading tactical arena and synchronizing operatives...');
      } else {
        this.broadcastMatchSession(session, `Deployment in ${remainingSec}s...`);
      }
      return;
    }

    // Safety cleanup if LOADING stalls for >30s
    if (session.phase === MatchmakingPhase.LOADING && elapsed > 30_000) {
      const partyIds = new Set<string>();
      for (const r of session.roster) {
        this.socketToMatchId.delete(r.socketId);
        this.playerKeyToSocketId.delete(r.playerId);
        this.playerKeyToMatchId.delete(r.playerId);
        if (r.partyId) partyIds.add(r.partyId);
      }
      for (const pid of partyIds) {
        this.partyIdToQueueId.delete(pid);
        this.onPartyTicketChanged?.(pid, null, 'party_lobby');
      }
      this.formingMatches.delete(session.matchId);
    }
  }

  private emitCurrentStatusToSocket(socket: Socket): void {
    const queueId = this.socketToQueueId.get(socket.id);
    if (queueId && this.waitingGroups.has(queueId)) {
      const group = this.waitingGroups.get(queueId)!;
      this.emitGroupSnapshot(group, MatchmakingPhase.SEARCHING, 'SEARCHING FOR OPERATIVES');
      return;
    }

    const matchId = this.socketToMatchId.get(socket.id);
    if (matchId && this.formingMatches.has(matchId)) {
      const session = this.formingMatches.get(matchId)!;
      socket.emit(
        SOCKET_EVENTS.MM_STATE_UPDATE,
        this.buildMatchSnapshot(session, 'Synchronized with active match formation.')
      );
      return;
    }

    socket.emit(
      SOCKET_EVENTS.MM_STATE_UPDATE,
      this.buildIdleSnapshot(GameMode.TDM, 'any', this.defaultRegionId, MatchmakingPhase.IDLE, 'Ready to queue.')
    );
  }

  private emitGroupSnapshot(
    group: QueueGroupEntry,
    phase: MatchmakingPhase,
    statusMessage: string,
    liveMeta?: {
      queuedHumansInBucket?: number;
      prepRemainingSec?: number;
      lowPopGraceActive?: boolean;
      lowPopGraceRemainingSec?: number;
      targetPlayers?: number;
      bucketRoster?: QueueMember[];
    }
  ): void {
    group.version += 1;
    const modeCfg = MATCHMAKING_MODE_CONFIGS[group.mode];
    const allGroupDev = group.members.length > 0 && group.members.every((m) => m.isDeveloper === true);
    const compatible = getCompatibleMapsForMode(group.mode, { includeDeveloperOnly: allGroupDev });
    const previewMap =
      group.mapPreference !== 'any'
        ? compatible.find((m) => m.id === group.mapPreference) || compatible[0]
        : compatible[0];

    const rosterSource = liveMeta?.bucketRoster && liveMeta.bucketRoster.length > 0 ? liveMeta.bucketRoster : group.members;
    const roster: MatchmakingPlayerEntry[] = rosterSource.map((m) => ({
      socketId: m.socketId,
      playerId: m.playerId,
      displayName: m.displayName,
      level: m.level,
      operatorId: m.operatorId,
      team: 'none',
      partyId: m.partyId,
      isPartyLeader: m.isPartyLeader,
      connectionStatus: m.disconnectedAtMs ? 'reconnecting' : 'connected',
      ready: true,
      isBot: false,
    }));

    const nowMs = Date.now();
    const elapsedMs = Math.max(0, nowMs - group.queuedAtMs);
    const computedPrepRemaining =
      liveMeta?.prepRemainingSec ??
      Math.max(0, Math.ceil((this.minPrepWindowSec * 1000 - elapsedMs) / 1000));

    const proposalRecord = group.activeProposalId ? this.activeProposals.get(group.activeProposalId) || null : null;
    const clientProposal =
      proposalRecord && proposalRecord.status === 'pending'
        ? this.buildClientProposalForGroup(proposalRecord, group.queueId)
        : null;

    const partyId = group.members[0]?.partyId || null;

    const snapshot: MatchmakingSessionSnapshot = {
      phase,
      version: group.version,
      correlationId: group.correlationId,
      queueId: group.queueId,
      matchId: null,
      roomId: null,
      partyId,
      partySize: group.members.length,
      isPartyTicket: Boolean(partyId || group.members.length > 1),
      mode: group.mode,
      mapPreference: group.mapPreference,
      assignedMapId: group.mapPreference === 'any' ? null : previewMap.id,
      assignedMapName: group.mapPreference === 'any' ? null : previewMap.name,
      regionId: group.regionId,
      regionLabel: this.defaultRegionLabel,
      humansFound: liveMeta?.queuedHumansInBucket ?? roster.length,
      minPlayersRequired: modeCfg.minHumanPlayers,
      targetPlayers: liveMeta?.targetPlayers ?? this.getTargetPlayersForMode(group.mode),
      maxPlayers: modeCfg.maxPlayers,
      queuedHumansInBucket: liveMeta?.queuedHumansInBucket ?? roster.length,
      minPrepWindowSec: this.minPrepWindowSec,
      prepRemainingSec: computedPrepRemaining,
      lowPopGraceActive: Boolean(liveMeta?.lowPopGraceActive),
      lowPopGraceRemainingSec: liveMeta?.lowPopGraceRemainingSec ?? 0,
      longWaitWarningActive: group.longWaitNotified,
      longWaitMessage: group.longWaitNotified
        ? 'GAME IS TAKING LONGER THAN EXPECTED — checking compatible operatives & arenas.'
        : undefined,
      alternativeProposal: clientProposal,
      alertSeverity: getMatchmakingAlertSeverity(undefined, group.longWaitNotified),
      roster,
      teamNames: { alpha: 'TEAM ALPHA', omega: 'TEAM OMEGA' },
      countdownSec: 0,
      queuedSinceMs: group.queuedAtMs,
      queueTimeoutSec: this.queueTimeoutSec,
      queueTimeoutReached: group.timeoutNotified,
      onlineHumanCount: this.getOnlineHumanCount(),
      queueCountsByMode: this.getQueueCountsByMode(),
      statusMessage,
      serverTimeMs: nowMs,
    };

    for (const m of group.members) {
      const sock = this.io.sockets.sockets.get(m.socketId);
      sock?.emit(SOCKET_EVENTS.MM_STATE_UPDATE, snapshot);
    }
  }

  private buildMatchSnapshot(
    session: FormingMatchSession,
    statusMessage: string
  ): MatchmakingSessionSnapshot {
    const modeCfg = MATCHMAKING_MODE_CONFIGS[session.mode];
    const countdownSec =
      session.phase === MatchmakingPhase.MATCH_READY
        ? Math.max(0, Math.ceil((session.countdownEndsAtMs - Date.now()) / 1000))
        : 0;

    return {
      phase: session.phase,
      version: session.version,
      correlationId: session.correlationId,
      queueId: session.groups[0]?.queueId ?? null,
      matchId: session.matchId,
      roomId: session.roomId,
      partyId: session.groups[0]?.members[0]?.partyId ?? null,
      partySize: session.groups[0]?.members.length ?? 1,
      isPartyTicket: session.groups.some((g) => g.members.length > 1 || Boolean(g.members[0]?.partyId)),
      mode: session.mode,
      mapPreference: session.groups[0]?.mapPreference ?? 'any',
      assignedMapId: session.assignedMapId,
      assignedMapName: session.assignedMapName,
      regionId: session.regionId,
      regionLabel: this.defaultRegionLabel,
      humansFound: session.roster.length,
      minPlayersRequired: modeCfg.minHumanPlayers,
      targetPlayers: this.getTargetPlayersForMode(session.mode),
      maxPlayers: modeCfg.maxPlayers,
      queuedHumansInBucket: session.roster.length,
      minPrepWindowSec: this.minPrepWindowSec,
      prepRemainingSec: 0,
      lowPopGraceActive: false,
      lowPopGraceRemainingSec: 0,
      longWaitWarningActive: false,
      alternativeProposal: null,
      alertSeverity: 'info',
      roster: session.roster.map((r) => ({ ...r })),
      teamNames: { ...session.teamNames },
      countdownSec,
      queuedSinceMs: session.groups[0]?.queuedAtMs ?? null,
      queueTimeoutSec: this.queueTimeoutSec,
      queueTimeoutReached: false,
      onlineHumanCount: this.getOnlineHumanCount(),
      queueCountsByMode: this.getQueueCountsByMode(),
      statusMessage,
      serverTimeMs: Date.now(),
    };
  }

  private broadcastMatchSession(session: FormingMatchSession, statusMessage: string): void {
    const snapshot = this.buildMatchSnapshot(session, statusMessage);
    for (const r of session.roster) {
      const sock = this.io.sockets.sockets.get(r.socketId);
      sock?.emit(SOCKET_EVENTS.MM_STATE_UPDATE, snapshot);
    }
  }

  private buildIdleSnapshot(
    mode: GameMode,
    mapPreference: string,
    regionId: MatchmakingRegionId,
    phase: MatchmakingPhase,
    statusMessage: string
  ): MatchmakingSessionSnapshot {
    const modeCfg = MATCHMAKING_MODE_CONFIGS[mode] || MATCHMAKING_MODE_CONFIGS[GameMode.TDM];
    return {
      phase,
      version: 0,
      queueId: null,
      matchId: null,
      roomId: null,
      partyId: null,
      partySize: 1,
      isPartyTicket: false,
      mode,
      mapPreference,
      assignedMapId: null,
      assignedMapName: null,
      regionId,
      regionLabel: this.defaultRegionLabel,
      humansFound: 0,
      minPlayersRequired: modeCfg.minHumanPlayers,
      targetPlayers: this.getTargetPlayersForMode(mode),
      maxPlayers: modeCfg.maxPlayers,
      queuedHumansInBucket: 0,
      minPrepWindowSec: this.minPrepWindowSec,
      prepRemainingSec: 0,
      lowPopGraceActive: false,
      lowPopGraceRemainingSec: 0,
      longWaitWarningActive: false,
      alternativeProposal: null,
      alertSeverity: 'info',
      roster: [],
      teamNames: { alpha: 'TEAM ALPHA', omega: 'TEAM OMEGA' },
      countdownSec: 0,
      queuedSinceMs: null,
      queueTimeoutSec: this.queueTimeoutSec,
      queueTimeoutReached: false,
      onlineHumanCount: this.getOnlineHumanCount(),
      queueCountsByMode: this.getQueueCountsByMode(),
      statusMessage,
      serverTimeMs: Date.now(),
    };
  }

  /**
   * Sanitized Owner/Developer Matchmaking Diagnostics Snapshot.
   * Exposes ZERO session tokens, passwords, emails, or private messages.
   */
  public getDiagnosticsSnapshot(): MatchmakingDiagnosticsSnapshot {
    const nowMs = Date.now();
    return {
      generatedAtMs: nowMs,
      onlineHumanCount: this.getOnlineHumanCount(),
      activeTickets: Array.from(this.waitingGroups.values()).map((g) => ({
        queueId: g.queueId,
        correlationId: g.correlationId,
        mode: g.mode,
        mapPreference: g.mapPreference,
        regionId: g.regionId,
        partyId: g.members[0]?.partyId || null,
        memberCount: g.members.length,
        memberCallsigns: g.members.map((m) => m.displayName),
        ageSec: Math.max(0, Math.floor((nowMs - g.queuedAtMs) / 1000)),
        longWaitWarningActive: g.longWaitNotified,
        activeProposalId: g.activeProposalId,
      })),
      activeParties: this.partyManager?.getDiagnosticsSummary() || [],
      activeProposals: Array.from(this.activeProposals.values()).map((p) => ({
        proposalId: p.proposalId,
        kind: p.kind,
        proposedMode: p.proposedMode,
        proposedMapId: p.proposedMapId,
        compatibilityScore: p.compatibilityScore,
        expiresInSec: Math.max(0, Math.ceil((p.expiresAtMs - nowMs) / 1000)),
        acceptedCount: p.acceptedQueueIds.size,
        totalParticipants: p.queueIds.length,
        status: p.status,
      })),
      formingMatches: Array.from(this.formingMatches.values()).map((s) => ({
        matchId: s.matchId,
        roomId: s.roomId,
        mode: s.mode,
        assignedMapId: s.assignedMapId,
        phase: s.phase,
        rosterCount: s.roster.length,
        loadedCount: s.loadedSocketIds.size,
      })),
      counters: { ...this.counters },
      recentEvents: this.recentEvents.slice(-30).reverse(),
    };
  }

  private emitError(socket: Socket, code: string, message: string, recoverable = true): void {
    socket.emit(SOCKET_EVENTS.MM_ERROR, {
      code,
      message,
      recoverable,
      severity: getMatchmakingAlertSeverity(code, false),
    });
  }
}
