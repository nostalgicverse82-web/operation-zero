import crypto from 'node:crypto';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import { GameMode, type TeamId } from '../shared/constants.ts';
import {
  getCompatibleMapsForMode,
  isMapCompatibleWithMode,
  LIVE_MATCHMAKING_MODES,
  MATCHMAKING_MODE_CONFIGS,
  MatchmakingPhase,
  type MatchmakingPlayerEntry,
  type MatchmakingQueueJoinPayload,
  type MatchmakingRegionId,
  type MatchmakingSessionSnapshot,
  resolveMatchMapFromPreferences,
} from '../shared/matchmaking.ts';
import { SOCKET_EVENTS } from '../shared/protocol.ts';
import { isValidGameMode, isValidWeaponId, sanitizePlayerName } from '../shared/validation.ts';
import type { WeaponId } from '../shared/weapons.ts';
import type { GameServer } from './GameServer.ts';
import type { IdentityStore } from './IdentityStore.ts';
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
}

export interface QueueGroupEntry {
  queueId: string;
  requestId: string;
  mode: GameMode;
  mapPreference: string;
  regionId: MatchmakingRegionId;
  queuedAtMs: number;
  members: QueueMember[];
  timeoutNotified: boolean;
}

export interface FormingMatchSession {
  matchId: string;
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
  formingStageDelayMs?: number;
  balancingStageDelayMs?: number;
  allocatingStageDelayMs?: number;
  readyCountdownSec?: number;
  defaultRegionId?: MatchmakingRegionId;
  defaultRegionLabel?: string;
}

/**
 * Authoritative Real-Human Matchmaking Service.
 *
 * Guarantees:
 * - Zero bots in live matchmaking queues or allocated live matches.
 * - Server-authoritative player validation, party grouping, team balancing, and map resolution.
 * - Race-safe cancellation via unique queueId + immediate removal from queues & forming sessions.
 * - Clean disconnect & reconnect state recovery.
 */
export class MatchmakingService {
  private readonly io: SocketIOServer;
  private readonly gameServer: GameServer;
  private readonly identityStore?: IdentityStore;
  private readonly rateLimiter = new RateLimiter(24, 12);

  private readonly queueTimeoutSec: number;
  private readonly formingStageDelayMs: number;
  private readonly balancingStageDelayMs: number;
  private readonly allocatingStageDelayMs: number;
  private readonly readyCountdownSec: number;
  private readonly defaultRegionId: MatchmakingRegionId;
  private readonly defaultRegionLabel: string;

  // Authoritative state maps
  private waitingGroups = new Map<string, QueueGroupEntry>(); // queueId -> group
  private formingMatches = new Map<string, FormingMatchSession>(); // matchId -> forming/loading match
  private socketToQueueId = new Map<string, string>();
  private socketToMatchId = new Map<string, string>();
  private playerKeyToSocketId = new Map<string, string>();
  private cancelledQueueIds = new Set<string>();
  private tickTimer: NodeJS.Timeout | null = null;

  constructor(
    io: SocketIOServer,
    gameServer: GameServer,
    identityStore?: IdentityStore,
    options: MatchmakingServiceOptions = {}
  ) {
    this.io = io;
    this.gameServer = gameServer;
    this.identityStore = identityStore;
    this.queueTimeoutSec = options.queueTimeoutSec ?? 90;
    this.formingStageDelayMs = options.formingStageDelayMs ?? 900;
    this.balancingStageDelayMs = options.balancingStageDelayMs ?? 1100;
    this.allocatingStageDelayMs = options.allocatingStageDelayMs ?? 900;
    this.readyCountdownSec = options.readyCountdownSec ?? 4;
    this.defaultRegionId = options.defaultRegionId ?? 'local_lan';
    this.defaultRegionLabel = options.defaultRegionLabel ?? 'LOCAL / CENTRAL SERVER';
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
      this.emitError(
        socket,
        'DUPLICATE_QUEUE_REQUEST',
        'You are already in an active matchmaking queue. Cancel first to change mode.'
      );
      return;
    }

    const existingMatchId = this.socketToMatchId.get(socket.id);
    if (existingMatchId && this.formingMatches.has(existingMatchId)) {
      this.emitError(
        socket,
        'ALREADY_IN_MATCH_FORMATION',
        'You are already assigned to a forming live match.'
      );
      return;
    }

    // Build atomic party group if caller leads a valid human party room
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
          });
        }
      }
    }

    if (members.length === 0) {
      const selfMember = this.resolveSocketMember(socket, obj, null, false);
      // Guard against same authenticated account queueing from two tabs simultaneously
      const priorSock = this.playerKeyToSocketId.get(selfMember.playerKey);
      if (priorSock && priorSock !== socket.id && (this.socketToQueueId.has(priorSock) || this.socketToMatchId.has(priorSock))) {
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
    const requestId =
      typeof obj.queueRequestId === 'string' && obj.queueRequestId.trim()
        ? obj.queueRequestId.trim().slice(0, 64)
        : queueId;

    const group: QueueGroupEntry = {
      queueId,
      requestId,
      mode,
      mapPreference,
      regionId,
      queuedAtMs: Date.now(),
      members,
      timeoutNotified: false,
    };

    this.waitingGroups.set(queueId, group);
    for (const m of members) {
      this.socketToQueueId.set(m.socketId, queueId);
      this.playerKeyToSocketId.set(m.playerKey, m.socketId);
    }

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

  public cancelSocket(socketId: string, reason = 'Cancelled by operative'): boolean {
    const queueId = this.socketToQueueId.get(socketId);
    if (queueId) {
      const group = this.waitingGroups.get(queueId);
      this.cancelledQueueIds.add(queueId);
      this.waitingGroups.delete(queueId);
      if (group) {
        for (const m of group.members) {
          this.socketToQueueId.delete(m.socketId);
          this.playerKeyToSocketId.delete(m.playerKey);
          const sock = this.io.sockets.sockets.get(m.socketId);
          if (sock) {
            sock.emit(SOCKET_EVENTS.MM_QUEUE_CANCELLED, { queueId, reason });
            sock.emit(
              SOCKET_EVENTS.MM_STATE_UPDATE,
              this.buildIdleSnapshot(group.mode, group.mapPreference, group.regionId, MatchmakingPhase.CANCELLED, reason)
            );
          }
        }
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
    this.cancelSocket(socketId, 'Connection lost during matchmaking.');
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

    // Mark session IN_MATCH once players begin entering the allocated room
    if (session.loadedSocketIds.size >= session.roster.length) {
      session.phase = MatchmakingPhase.IN_MATCH;
      this.broadcastMatchSession(session, 'All operatives deployed. Match live.');
      // Release matchmaking tracking now that GameServer owns the active match room
      for (const r of session.roster) {
        this.socketToMatchId.delete(r.socketId);
        this.playerKeyToSocketId.delete(r.playerId);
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
    // 1. Prune disconnected sockets & handle queue timeout notices cleanly (NEVER add bots!)
    for (const group of Array.from(this.waitingGroups.values())) {
      const aliveMembers = group.members.filter((m) => this.io.sockets.sockets.has(m.socketId));
      if (aliveMembers.length !== group.members.length) {
        this.cancelSocket(group.members[0].socketId, 'A party member disconnected from matchmaking.');
        continue;
      }

      const elapsedSec = Math.floor((nowMs - group.queuedAtMs) / 1000);
      if (!group.timeoutNotified && elapsedSec >= this.queueTimeoutSec) {
        group.timeoutNotified = true;
        this.emitGroupSnapshot(
          group,
          MatchmakingPhase.SEARCHING,
          'Extended queue time — still searching for real operatives. You may continue waiting or switch modes.'
        );
      }
    }

    // 2. Try forming matches across each live mode + region bucket
    const buckets = new Set<string>();
    for (const group of this.waitingGroups.values()) {
      buckets.add(`${group.mode}::${group.regionId}`);
    }
    for (const bucket of buckets) {
      const [mode, regionId] = bucket.split('::') as [GameMode, MatchmakingRegionId];
      this.tryFormMatchesForMode(mode, regionId, nowMs);
    }

    // 3. Advance active forming matches through authoritative milestones
    for (const session of Array.from(this.formingMatches.values())) {
      this.advanceFormingMatch(session, nowMs);
    }
  }

  private tryFormMatchesForMode(mode: GameMode, regionId: MatchmakingRegionId, nowMs: number): void {
    const modeCfg = MATCHMAKING_MODE_CONFIGS[mode];
    if (!modeCfg || !modeCfg.isLiveQueueEligible) return;

    const candidates = Array.from(this.waitingGroups.values())
      .filter((g) => g.mode === mode && g.regionId === regionId && !this.cancelledQueueIds.has(g.queueId))
      .sort((a, b) => a.queuedAtMs - b.queuedAtMs);

    const totalHumans = candidates.reduce((acc, g) => acc + g.members.length, 0);
    if (totalHumans < modeCfg.minHumanPlayers) return;

    // Pack compatible party groups without ever splitting a party or exceeding maxPlayers / team cap
    const selectedGroups: QueueGroupEntry[] = [];
    let selectedCount = 0;

    for (const group of candidates) {
      if (selectedCount + group.members.length <= modeCfg.maxPlayers) {
        selectedGroups.push(group);
        selectedCount += group.members.length;
      }
      if (selectedCount >= modeCfg.maxPlayers) break;
    }

    if (selectedCount < modeCfg.minHumanPlayers) return;

    // For team-based TDM, verify we have at least 2 distinct sides or >= 2 humans that can be placed across Alpha/Omega without splitting a party
    if (modeCfg.isTeamBased && selectedGroups.length === 1 && selectedGroups[0].members.length > 1) {
      // A single party alone cannot play TDM against itself; wait for opposing real humans!
      return;
    }

    // Remove selected groups from waiting queue atomically
    for (const g of selectedGroups) {
      this.waitingGroups.delete(g.queueId);
    }

    const preferences = selectedGroups.map((g) => g.mapPreference);
    const resolvedMap = resolveMatchMapFromPreferences(mode, preferences);
    const matchId = `mm_${crypto.randomBytes(6).toString('hex')}`;

    const roster: MatchmakingPlayerEntry[] = [];
    for (const g of selectedGroups) {
      for (const m of g.members) {
        this.socketToQueueId.delete(m.socketId);
        this.socketToMatchId.set(m.socketId, matchId);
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

    const session: FormingMatchSession = {
      matchId,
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

    // Emit dedicated PLAYER_FOUND event + authoritative state snapshot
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
      session.phaseStartedAtMs = nowMs;
      this.broadcastMatchSession(session, 'Locking operative cohort & map parameters...');
      return;
    }

    if (session.phase === MatchmakingPhase.MATCH_FORMING && elapsed >= this.formingStageDelayMs) {
      session.phase = MatchmakingPhase.TEAM_BALANCING;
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
      session.phaseStartedAtMs = nowMs;
      this.broadcastMatchSession(session, 'Allocating dedicated live match instance...');

      // Allocate real room on GameServer with allowBots = false
      const room = this.gameServer.allocateLiveMatchRoom({
        matchId: session.matchId,
        mode: session.mode,
        mapId: session.assignedMapId,
        maxPlayers: MATCHMAKING_MODE_CONFIGS[session.mode].maxPlayers,
        teamNames: session.teamNames,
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
        session.phaseStartedAtMs = nowMs;
        this.broadcastMatchSession(session, 'Loading tactical arena and synchronizing operatives...');
      } else {
        // Keep countdown ticking smoothly for clients
        this.broadcastMatchSession(session, `Deployment in ${remainingSec}s...`);
      }
      return;
    }

    // Safety cleanup if LOADING stalls for >30s
    if (session.phase === MatchmakingPhase.LOADING && elapsed > 30_000) {
      for (const r of session.roster) {
        this.socketToMatchId.delete(r.socketId);
        this.playerKeyToSocketId.delete(r.playerId);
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
    statusMessage: string
  ): void {
    const modeCfg = MATCHMAKING_MODE_CONFIGS[group.mode];
    const compatible = getCompatibleMapsForMode(group.mode);
    const previewMap =
      group.mapPreference !== 'any'
        ? compatible.find((m) => m.id === group.mapPreference) || compatible[0]
        : compatible[0];

    const roster: MatchmakingPlayerEntry[] = group.members.map((m) => ({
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
    }));

    const snapshot: MatchmakingSessionSnapshot = {
      phase,
      queueId: group.queueId,
      matchId: null,
      roomId: null,
      mode: group.mode,
      mapPreference: group.mapPreference,
      assignedMapId: group.mapPreference === 'any' ? null : previewMap.id,
      assignedMapName: group.mapPreference === 'any' ? null : previewMap.name,
      regionId: group.regionId,
      regionLabel: this.defaultRegionLabel,
      humansFound: roster.length,
      minPlayersRequired: modeCfg.minHumanPlayers,
      maxPlayers: modeCfg.maxPlayers,
      roster,
      teamNames: { alpha: 'TEAM ALPHA', omega: 'TEAM OMEGA' },
      countdownSec: 0,
      queuedSinceMs: group.queuedAtMs,
      queueTimeoutSec: this.queueTimeoutSec,
      queueTimeoutReached: group.timeoutNotified,
      onlineHumanCount: this.getOnlineHumanCount(),
      queueCountsByMode: this.getQueueCountsByMode(),
      statusMessage,
      serverTimeMs: Date.now(),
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
      queueId: session.groups[0]?.queueId ?? null,
      matchId: session.matchId,
      roomId: session.roomId,
      mode: session.mode,
      mapPreference: session.groups[0]?.mapPreference ?? 'any',
      assignedMapId: session.assignedMapId,
      assignedMapName: session.assignedMapName,
      regionId: session.regionId,
      regionLabel: this.defaultRegionLabel,
      humansFound: session.roster.length,
      minPlayersRequired: modeCfg.minHumanPlayers,
      maxPlayers: modeCfg.maxPlayers,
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
      queueId: null,
      matchId: null,
      roomId: null,
      mode,
      mapPreference,
      assignedMapId: null,
      assignedMapName: null,
      regionId,
      regionLabel: this.defaultRegionLabel,
      humansFound: 0,
      minPlayersRequired: modeCfg.minHumanPlayers,
      maxPlayers: modeCfg.maxPlayers,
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

  private emitError(socket: Socket, code: string, message: string, recoverable = true): void {
    socket.emit(SOCKET_EVENTS.MM_ERROR, { code, message, recoverable });
  }
}
