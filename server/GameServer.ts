import { Server as SocketIOServer, type Socket } from 'socket.io';
import {
  type BotDifficulty,
  canTransitionMatchState,
  type CustomMatchRules,
  DEFAULT_MATCH_RULES,
  GAME_MODE_CATALOG,
  GameMode,
  HARDPOINT_ZONES,
  MatchState,
  SERVER_CONFIG,
  type TeamId,
} from '../shared/constants.ts';
import {
  type ArenaMapDefinition,
  getMapById,
  selectNextCyberiaBotWaypoint,
} from '../shared/mapData.ts';
import {
  canAccessMap,
  DEFAULT_PUBLIC_FALLBACK_MAP_ID,
  isDeveloperOnlyMap,
  resolveMapAccessRole,
} from '../shared/mapAccessPolicy.ts';
import {
  createInitialKinematicState,
  type KinematicPlayerState,
  raycastWorld,
  stepPlayerMovement,
} from '../shared/physics.ts';
import {
  type BotMatchReadyPayload,
  type BotMatchRosterEntry,
  type BotTeamArrangement,
  isMapCompatibleWithMode,
  MATCHMAKING_MODE_CONFIGS,
} from '../shared/matchmaking.ts';
import {
  type HardpointStatusPayload,
  type PlayerSnapshotState,
  type RoomSummary,
  SOCKET_EVENTS,
  type WorldSnapshotPayload,
} from '../shared/protocol.ts';
import {
  clampNumber,
  isValidGameMode,
  isValidWeaponId,
  sanitizePlayerName,
  sanitizeRoomName,
  sanitizeTeamName,
  validateCustomMatchRules,
  validateFirePayload,
  validateInputPayload,
} from '../shared/validation.ts';
import {
  generateRandomizedGunGameSequence,
  getNextGunGameWeapon,
  WEAPONS,
  type WeaponId,
} from '../shared/weapons.ts';
import { CombatSystem } from './CombatSystem.ts';
import { type EconomyManager } from './EconomyManager.ts';
import { type IdentityStore } from './IdentityStore.ts';
import { ProjectileSystem } from './ProjectileSystem.ts';
import { RateLimiter } from './RateLimiter.ts';
import { SpawnManager } from './SpawnManager.ts';
import { createInitialWeaponState, type PlayerWeaponState, WeaponSystem } from './WeaponSystem.ts';

export interface ServerPlayer {
  id: string;
  socketId: string | null;
  identityPlayerId?: string;
  name: string;
  team: TeamId;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  botArchetype?: 'strafer' | 'charger' | 'flanker';
  botPhaseTimer: number;
  kinematic: KinematicPlayerState;
  weaponState: PlayerWeaponState;
  health: number;
  maxHealth: number;
  alive: boolean;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  gunGameStage: number;
  hardpointPoints?: number;
  characterSkin?: string;
  weaponSkin?: string;
  lastAckSeq: number;
  spawnProtectedUntilMs: number;
  respawnAtMs: number;
  lastDamagedAtMs: number;
  ready: boolean;
}

export interface DisconnectedPlayerSnapshot {
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  gunGameStage: number;
  team: TeamId;
  disconnectedAtMs: number;
}

export interface GameRoom {
  roomId: string;
  name: string;
  map: ArenaMapDefinition;
  mode: GameMode;
  matchState: MatchState;
  maxPlayers: number;
  hostId: string;
  friendlyFire: boolean;
  fragLimit: number;
  durationSec: number;
  matchStartMs: number;
  stateEndsAtMs: number;
  teamScores: { alpha: number; omega: number };
  teamNames: { alpha: string; omega: string };
  players: Map<string, ServerPlayer>;
  snapshotSeq: number;
  isPersistentPublicRoom: boolean;
  isPrivate: boolean;
  isLiveMatchmaking?: boolean;
  isBotPracticeRoom?: boolean;
  customRules: CustomMatchRules;
  hardpointIndex: number;
  hardpointNextRotateMs: number;
  hardpointScoreAccumSec: number;
  hardpointOwnerLabel: string;
  hardpointContested: boolean;
  projectileSystem: ProjectileSystem;
  gunGameSequence: WeaponId[];
  processedEliminationKeys: Set<string>;
  disconnectedPlayers: Map<string, DisconnectedPlayerSnapshot>;
}

export class GameServer {
  private rooms = new Map<string, GameRoom>();
  private socketToRoom = new Map<string, string>();
  private socketToIdentityId = new Map<string, string>();
  private rateLimiter = new RateLimiter(360, 260);
  private spawnManager = new SpawnManager();
  private tickTimer: NodeJS.Timeout | null = null;
  private lastTickTimeMs = performance.now();
  private accumulatorMs = 0;

  private readonly io: SocketIOServer;
  private readonly identityStore?: IdentityStore;
  private readonly economyManager?: EconomyManager;
  private readonly isDeveloperSession?: (sessionToken?: string) => boolean;
  private onMatchFinishedPlayers?: (playerIds: string[]) => void;

  constructor(
    io: SocketIOServer,
    identityStore?: IdentityStore,
    economyManager?: EconomyManager,
    options?: { isDeveloperSession?: (sessionToken?: string) => boolean }
  ) {
    this.io = io;
    this.identityStore = identityStore;
    this.economyManager = economyManager;
    this.isDeveloperSession = options?.isDeveloperSession;
    this.seedDefaultRooms();
    this.setupSocketHandlers();
  }

  private extractSocketSessionToken(socket: Socket, rawPayload?: Record<string, unknown>): string | undefined {
    if (rawPayload && typeof rawPayload.sessionToken === 'string' && rawPayload.sessionToken.trim()) {
      return rawPayload.sessionToken.trim();
    }
    const hsToken = socket.handshake?.auth?.sessionToken;
    if (typeof hsToken === 'string' && hsToken.trim()) {
      return hsToken.trim();
    }
    return undefined;
  }

  private resolveSocketMapRole(socket: Socket, rawPayload?: Record<string, unknown>) {
    const token = this.extractSocketSessionToken(socket, rawPayload);
    const identity = token && this.identityStore ? this.identityStore.validateSession(token) : null;
    const isDeveloper = Boolean(token && this.isDeveloperSession?.(token));
    return resolveMapAccessRole({
      isAuthenticated: Boolean(identity) || isDeveloper,
      isDeveloper,
    });
  }

  private assertSocketCanAccessMap(
    socket: Socket,
    mapId: string,
    rawPayload?: Record<string, unknown>
  ): boolean {
    const role = this.resolveSocketMapRole(socket, rawPayload);
    const check = canAccessMap(mapId, role);
    if (!check.allowed) {
      socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
        code: check.code || 'MAP_UNDER_CONSTRUCTION',
        message:
          check.message ||
          'This battlefield is currently under construction and unavailable for public play.',
      });
      return false;
    }
    return true;
  }

  public setOnMatchFinishedPlayers(cb: (playerIds: string[]) => void): void {
    this.onMatchFinishedPlayers = cb;
  }

  public syncPlayerRename(identityPlayerId: string, newDisplayUsername: string): void {
    const cleanName = sanitizePlayerName(newDisplayUsername);
    for (const room of this.rooms.values()) {
      let updated = false;
      for (const p of room.players.values()) {
        if (p.identityPlayerId === identityPlayerId) {
          p.name = cleanName;
          updated = true;
        }
      }
      if (updated) {
        this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
      }
    }
  }

  private seedDefaultRooms(): void {
    this.createRoomInternal({
      roomId: 'ZERO-FFA1',
      name: 'Neon Foundry · Free For All 01',
      mapId: 'neon_foundry',
      mode: GameMode.FFA,
      maxPlayers: SERVER_CONFIG.MAX_PLAYERS_PER_ROOM,
      hostId: 'system',
      fragLimit: SERVER_CONFIG.FFA_DEFAULT_FRAG_LIMIT,
      durationSec: SERVER_CONFIG.FFA_DEFAULT_DURATION_SEC,
      isPersistentPublicRoom: true,
    });

    this.createRoomInternal({
      roomId: 'ZERO-TDM1',
      name: 'Dustline Outpost · Team Tactical 01',
      mapId: 'dustline_outpost',
      mode: GameMode.TDM,
      maxPlayers: SERVER_CONFIG.MAX_PLAYERS_PER_ROOM,
      hostId: 'system',
      fragLimit: SERVER_CONFIG.TDM_DEFAULT_SCORE_LIMIT,
      durationSec: SERVER_CONFIG.TDM_DEFAULT_DURATION_SEC,
      isPersistentPublicRoom: true,
    });

    this.createRoomInternal({
      roomId: 'ZERO-GG01',
      name: 'Skyport Terminal · Gun Game Ladder',
      mapId: 'skyport_terminal',
      mode: GameMode.GUN_GAME,
      maxPlayers: SERVER_CONFIG.MAX_PLAYERS_PER_ROOM,
      hostId: 'system',
      fragLimit: 8,
      durationSec: 480,
      isPersistentPublicRoom: true,
    });

    this.createRoomInternal({
      roomId: 'ZERO-HP01',
      name: 'Neon Foundry · Hardpoint Control',
      mapId: 'neon_foundry',
      mode: GameMode.HARDPOINT,
      maxPlayers: SERVER_CONFIG.MAX_PLAYERS_PER_ROOM,
      hostId: 'system',
      fragLimit: 100,
      durationSec: 480,
      isPersistentPublicRoom: true,
    });
  }

  private createRoomInternal(opts: {
    roomId: string;
    name: string;
    mapId: string;
    mode: GameMode;
    maxPlayers: number;
    hostId: string;
    fragLimit: number;
    durationSec: number;
    isPersistentPublicRoom?: boolean;
    isPrivate?: boolean;
    isLiveMatchmaking?: boolean;
    isBotPracticeRoom?: boolean;
    customRules?: CustomMatchRules;
  }): GameRoom {
    const map = getMapById(opts.mapId);
    const now = Date.now();
    const rules = opts.customRules ? validateCustomMatchRules(opts.customRules) : { ...DEFAULT_MATCH_RULES };
    const room: GameRoom = {
      roomId: opts.roomId,
      name: opts.name,
      map,
      mode: opts.mode,
      matchState: MatchState.PLAYING,
      maxPlayers: clampNumber(opts.maxPlayers, 2, 12),
      hostId: opts.hostId,
      friendlyFire: rules.friendlyFire,
      fragLimit: opts.fragLimit,
      durationSec: opts.durationSec,
      matchStartMs: now,
      stateEndsAtMs: now + opts.durationSec * 1000,
      teamScores: { alpha: 0, omega: 0 },
      teamNames: { alpha: 'TEAM ALPHA', omega: 'TEAM OMEGA' },
      players: new Map(),
      snapshotSeq: 0,
      isPersistentPublicRoom: Boolean(opts.isPersistentPublicRoom),
      isPrivate: Boolean(opts.isPrivate),
      isLiveMatchmaking: Boolean(opts.isLiveMatchmaking),
      isBotPracticeRoom: Boolean(opts.isBotPracticeRoom),
      customRules: rules,
      hardpointIndex: 0,
      hardpointNextRotateMs: now + 45000,
      hardpointScoreAccumSec: 0,
      hardpointOwnerLabel: 'UNCONTROLLED',
      hardpointContested: false,
      projectileSystem: new ProjectileSystem(),
      gunGameSequence: generateRandomizedGunGameSequence(),
      processedEliminationKeys: new Set<string>(),
      disconnectedPlayers: new Map<string, DisconnectedPlayerSnapshot>(),
    };
    this.rooms.set(room.roomId, room);
    return room;
  }

  private generateUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 64; attempt++) {
      const candidate = String(100000 + Math.floor(Math.random() * 900000));
      if (!this.rooms.has(candidate)) {
        return candidate;
      }
    }
    return String(100000 + (Date.now() % 900000));
  }

  public start(): void {
    if (this.tickTimer) return;
    this.lastTickTimeMs = performance.now();
    this.tickTimer = setInterval(() => {
      const nowPerf = performance.now();
      let frameDeltaMs = nowPerf - this.lastTickTimeMs;
      this.lastTickTimeMs = nowPerf;

      if (frameDeltaMs > 200) {
        frameDeltaMs = 200;
      }

      this.accumulatorMs += frameDeltaMs;
      let steps = 0;
      while (this.accumulatorMs >= SERVER_CONFIG.TICK_INTERVAL_MS && steps < 4) {
        this.tickSimulation(SERVER_CONFIG.TICK_INTERVAL_MS / 1000, Date.now());
        this.accumulatorMs -= SERVER_CONFIG.TICK_INTERVAL_MS;
        steps++;
      }
    }, 10);
  }

  public stop(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  public getRoomSummaries(includePrivate = false): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPrivate && !includePrivate) continue;
      list.push({
        roomId: room.roomId,
        name: room.name,
        mapId: room.map.id,
        mapName: room.map.name,
        mode: room.mode,
        matchState: room.matchState,
        playerCount: room.players.size,
        maxPlayers: room.maxPlayers,
        hostId: room.hostId,
        fragLimit: room.fragLimit,
        durationSec: room.durationSec,
        isPrivate: room.isPrivate,
        customRules: room.customRules,
        teamNames: { ...room.teamNames },
      });
    }
    return list;
  }

  public getConnectedHumanCount(): number {
    return this.io.sockets.sockets.size;
  }

  public getHumanPartyMembers(roomId: string): {
    roomId: string;
    hostId: string;
    members: Array<{
      socketId: string;
      identityPlayerId?: string;
      name: string;
      characterSkin?: string;
      weaponId: WeaponId;
      weaponSkin?: string;
    }>;
  } | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const members: Array<{
      socketId: string;
      identityPlayerId?: string;
      name: string;
      characterSkin?: string;
      weaponId: WeaponId;
      weaponSkin?: string;
    }> = [];
    for (const p of room.players.values()) {
      if (p.isBot || !p.socketId) continue;
      members.push({
        socketId: p.socketId,
        identityPlayerId: p.identityPlayerId,
        name: p.name,
        characterSkin: p.characterSkin,
        weaponId: p.weaponState.currentWeaponId,
        weaponSkin: p.weaponSkin,
      });
    }
    return {
      roomId: room.roomId,
      hostId: room.hostId,
      members,
    };
  }

  public allocateLiveMatchRoom(opts: {
    matchId: string;
    mode: GameMode;
    mapId: string;
    maxPlayers: number;
    teamNames?: { alpha: string; omega: string };
    allowDeveloperOnlyMaps?: boolean;
  }): GameRoom {
    const modeMeta = GAME_MODE_CATALOG[opts.mode] || GAME_MODE_CATALOG[GameMode.FFA];
    const safeMapId =
      isDeveloperOnlyMap(opts.mapId) && opts.allowDeveloperOnlyMaps !== true
        ? DEFAULT_PUBLIC_FALLBACK_MAP_ID
        : opts.mapId;
    const roomId = `MM-${opts.matchId.slice(-6).toUpperCase()}`;
    const room = this.createRoomInternal({
      roomId,
      name: `Live Match · ${modeMeta.shortCode}`,
      mapId: safeMapId,
      mode: opts.mode,
      maxPlayers: opts.maxPlayers,
      hostId: 'matchmaker',
      fragLimit: modeMeta.defaultScoreLimit,
      durationSec: modeMeta.defaultDurationSec,
      isPersistentPublicRoom: false,
      isPrivate: true,
      isLiveMatchmaking: true,
      isBotPracticeRoom: false,
    });
    if (opts.teamNames) {
      room.teamNames = { ...opts.teamNames };
    }
    return room;
  }

  public joinMatchedHumanToRoom(
    socket: Socket,
    roomId: string,
    opts: {
      playerName: string;
      weaponId: WeaponId;
      characterSkin?: string;
      weaponSkin?: string;
      forcedTeam?: TeamId;
    }
  ): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    this.joinPlayerToRoom(
      socket,
      room,
      opts.playerName,
      opts.weaponId,
      opts.characterSkin,
      opts.weaponSkin,
      opts.forcedTeam
    );
  }

  public cleanupEmptyMatchmakingRoom(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room || room.isPersistentPublicRoom) return;
    let humanCount = 0;
    for (const p of room.players.values()) {
      if (!p.isBot) humanCount++;
    }
    if (humanCount === 0) {
      this.rooms.delete(roomId);
    }
  }

  private resolveAuthoritativeName(socket: Socket, rawObj: Record<string, unknown>, fallbackRaw: unknown): string {
    if (this.identityStore) {
      const token =
        typeof rawObj.sessionToken === 'string'
          ? rawObj.sessionToken
          : typeof socket.handshake?.auth?.sessionToken === 'string'
          ? socket.handshake.auth.sessionToken
          : undefined;
      if (token) {
        const record = this.identityStore.validateSession(token);
        if (record) {
          this.socketToIdentityId.set(socket.id, record.playerId);
          return record.displayUsername;
        }
      }
      const mappedId = this.socketToIdentityId.get(socket.id);
      if (mappedId) {
        const record = this.identityStore.getByPlayerId(mappedId);
        if (record) {
          return record.displayUsername;
        }
      }
    }
    return sanitizePlayerName(fallbackRaw);
  }

  private getAllowedWeaponForMode(
    roomOrMode: GameRoom | GameMode,
    requested: WeaponId,
    gunGameStage = 0
  ): WeaponId {
    const mode = typeof roomOrMode === 'string' ? roomOrMode : roomOrMode.mode;
    const sequence =
      typeof roomOrMode === 'string' ? undefined : roomOrMode.gunGameSequence;
    if (mode === GameMode.SNIPER_ARENA) {
      return WEAPONS[requested]?.category === 'Sniper' ? requested : 'sniper_rifle';
    }
    if (mode === GameMode.SHOTGUN_ARENA) {
      return WEAPONS[requested]?.category === 'Shotgun' ? requested : 'shotgun';
    }
    if (mode === GameMode.GUN_GAME) {
      return getNextGunGameWeapon(sequence, gunGameStage);
    }
    return requested;
  }

  private advanceGunGameStageOnElimination(
    room: GameRoom,
    killer: ServerPlayer,
    victimId: string,
    elimKey: string,
    nowMs: number,
    shooterSocket?: Socket
  ): boolean {
    if (room.mode !== GameMode.GUN_GAME) return false;
    if (!victimId || killer.id === victimId) return false;
    if (room.processedEliminationKeys.has(elimKey)) return false;
    room.processedEliminationKeys.add(elimKey);

    killer.gunGameStage = (killer.gunGameStage || 0) + 1;
    const nextWeapon = getNextGunGameWeapon(room.gunGameSequence, killer.gunGameStage);
    killer.weaponState.currentWeaponId = nextWeapon;
    killer.weaponState.isReloading = false;
    killer.weaponState.reloadEndTimeMs = 0;
    killer.weaponState.switchEndTimeMs = nowMs + 120;
    WeaponSystem.resetAllAmmo(killer.weaponState);

    if (!killer.isBot) {
      const sock =
        shooterSocket ||
        (killer.socketId ? this.io.sockets.sockets.get(killer.socketId) : undefined);
      if (sock) {
        this.emitWeaponState(sock, killer, true, room);
      }
    }
    return true;
  }

  private setupSocketHandlers(): void {
    this.io.on('connection', (socket: Socket) => {
      socket.emit(SOCKET_EVENTS.SERVER_WELCOME, {
        playerId: socket.id,
        serverTime: Date.now(),
        rooms: this.getRoomSummaries(),
      });

      socket.on(SOCKET_EVENTS.PING_CHECK, (clientTs: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:ping`, 0.5)) return;
        socket.emit(SOCKET_EVENTS.PONG_RESPONSE, {
          clientTs: typeof clientTs === 'number' ? clientTs : Date.now(),
          serverTs: Date.now(),
        });
      });

      socket.on(SOCKET_EVENTS.LOBBY_LIST, () => {
        if (!this.rateLimiter.allow(`${socket.id}:list`, 1)) return;
        socket.emit(SOCKET_EVENTS.LOBBY_LIST_RESPONSE, this.getRoomSummaries());
      });

      socket.on(SOCKET_EVENTS.LOBBY_CREATE, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:lobby`, 5)) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'RATE_LIMITED',
            message: 'Too many room creation requests.',
          });
          return;
        }
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const roomName = sanitizeRoomName(obj.name);
        const mode =
          isValidGameMode(obj.mode) && obj.mode !== GameMode.TRAINING ? obj.mode : GameMode.FFA;
        const playerName = this.resolveAuthoritativeName(socket, obj, obj.playerName);
        const weaponId = isValidWeaponId(obj.weaponId) ? obj.weaponId : 'assault_rifle';
        const modeMeta = GAME_MODE_CATALOG[mode] || GAME_MODE_CATALOG[GameMode.FFA];
        const fragLimit = clampNumber(
          Number(obj.fragLimit) || modeMeta.defaultScoreLimit,
          4,
          200
        );
        const durationSec = clampNumber(
          Number(obj.durationSec) || modeMeta.defaultDurationSec,
          120,
          1800
        );
        const maxPlayers = clampNumber(
          Number(obj.maxPlayers) || 8,
          2,
          8
        );
        const isPrivate = Boolean(obj.isPrivate);
        const customRules = validateCustomMatchRules(obj.customRules);
        const requestedMap = getMapById(typeof obj.mapId === 'string' ? obj.mapId : 'neon_foundry');
        if (!this.assertSocketCanAccessMap(socket, requestedMap.id, obj)) {
          return;
        }

        const code = this.generateUniqueRoomCode();
        const room = this.createRoomInternal({
          roomId: code,
          name: roomName,
          mapId: requestedMap.id,
          mode,
          maxPlayers,
          hostId: socket.id,
          fragLimit,
          durationSec,
          isPersistentPublicRoom: false,
          isPrivate,
          customRules,
        });

        if (typeof obj.teamAlphaName === 'string') {
          room.teamNames.alpha = sanitizeTeamName(obj.teamAlphaName, 'TEAM ALPHA');
        }
        if (typeof obj.teamOmegaName === 'string') {
          room.teamNames.omega = sanitizeTeamName(obj.teamOmegaName, 'TEAM OMEGA');
        }

        this.joinPlayerToRoom(
          socket,
          room,
          playerName,
          weaponId,
          typeof obj.characterSkin === 'string' ? obj.characterSkin : undefined,
          typeof obj.weaponSkin === 'string' ? obj.weaponSkin : undefined
        );
        this.io.emit(SOCKET_EVENTS.LOBBY_LIST_RESPONSE, this.getRoomSummaries());
      });

      socket.on(SOCKET_EVENTS.LOBBY_JOIN, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:join`, 3)) return;
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const roomId =
          typeof obj.roomId === 'string' ? obj.roomId.trim().toUpperCase() : 'ZERO-FFA1';
        const playerName = this.resolveAuthoritativeName(socket, obj, obj.playerName);
        const weaponId = isValidWeaponId(obj.weaponId) ? obj.weaponId : 'assault_rifle';

        let room = this.rooms.get(roomId);
        if (!room && roomId === 'QUICKPLAY') {
          room = this.rooms.get('ZERO-FFA1');
        }
        if (!room) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'ROOM_NOT_FOUND',
            message: `Room ${roomId} does not exist on this server.`,
          });
          return;
        }
        if (typeof obj.mapId === 'string' && obj.mapId.trim() && (room.hostId === 'system' || room.hostId === socket.id)) {
          const requestedTarget = getMapById(obj.mapId);
          if (!this.assertSocketCanAccessMap(socket, requestedTarget.id, obj)) {
            return;
          }
          room.map = requestedTarget;
        }
        if (!this.assertSocketCanAccessMap(socket, room.map.id, obj)) {
          return;
        }

        this.joinPlayerToRoom(
          socket,
          room,
          playerName,
          weaponId,
          typeof obj.characterSkin === 'string' ? obj.characterSkin : undefined,
          typeof obj.weaponSkin === 'string' ? obj.weaponSkin : undefined
        );
      });

      socket.on(SOCKET_EVENTS.PLAYER_JOIN, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:join`, 3)) return;
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const roomId =
          typeof obj.roomId === 'string' && obj.roomId.trim()
            ? obj.roomId.trim().toUpperCase()
            : 'ZERO-FFA1';
        const playerName = this.resolveAuthoritativeName(socket, obj, obj.name || obj.playerName);
        const weaponId = isValidWeaponId(obj.weaponId) ? obj.weaponId : 'assault_rifle';
        const room = this.rooms.get(roomId) || this.rooms.get('ZERO-FFA1')!;
        if (!this.assertSocketCanAccessMap(socket, room.map.id, obj)) {
          return;
        }
        this.joinPlayerToRoom(
          socket,
          room,
          playerName,
          weaponId,
          typeof obj.characterSkin === 'string' ? obj.characterSkin : undefined,
          typeof obj.weaponSkin === 'string' ? obj.weaponSkin : undefined
        );
      });

      socket.on(SOCKET_EVENTS.IDENTITY_SYNC, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:identity`, 2)) return;
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const resolvedName = this.resolveAuthoritativeName(socket, obj, obj.playerName || obj.name);
        const roomId = this.socketToRoom.get(socket.id);
        if (roomId) {
          const room = this.rooms.get(roomId);
          const player = room?.players.get(socket.id);
          if (room && player) {
            player.name = resolvedName;
            player.identityPlayerId = this.socketToIdentityId.get(socket.id);
            this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
          }
        }
      });

      socket.on(SOCKET_EVENTS.LOBBY_LEAVE, () => {
        this.removePlayerFromCurrentRoom(socket);
      });

      socket.on(SOCKET_EVENTS.LOBBY_ADD_BOT, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:bot`, 4)) return;
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room) return;
        if (room.isLiveMatchmaking) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'LIVE_MATCH_NO_BOTS',
            message: 'AI bots cannot be added to Live Human Matchmaking matches.',
          });
          return;
        }
        if (room.players.size >= room.maxPlayers) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'ROOM_FULL',
            message: 'Room is at maximum capacity.',
          });
          return;
        }
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const diff =
          typeof obj.difficulty === 'string'
            ? (obj.difficulty as BotDifficulty)
            : room.customRules.botDifficulty;
        this.addBotToRoom(room, diff);
      });

      socket.on(SOCKET_EVENTS.BOT_MATCH_LAUNCH, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:bot_launch`, 5)) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'RATE_LIMITED',
            message: 'Please wait a moment before starting another bot match.',
          });
          return;
        }
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const mode =
          isValidGameMode(obj.mode) && obj.mode !== GameMode.TRAINING ? obj.mode : GameMode.TDM;
        const rawMapId = typeof obj.mapId === 'string' ? obj.mapId.trim() : 'neon_foundry';
        if (!this.assertSocketCanAccessMap(socket, rawMapId, obj)) {
          return;
        }
        const effectiveMapId = isMapCompatibleWithMode(rawMapId, mode)
          ? rawMapId
          : MATCHMAKING_MODE_CONFIGS[mode].supportedMapIds.find((id) => !isDeveloperOnlyMap(id)) ||
            DEFAULT_PUBLIC_FALLBACK_MAP_ID;
        const botCount = clampNumber(Math.floor(Number(obj.botCount) || 3), 1, 7);
        const rawDiff = typeof obj.botDifficulty === 'string' ? obj.botDifficulty : 'normal';
        const botDifficulty: BotDifficulty =
          rawDiff === 'beginner' ||
          rawDiff === 'easy' ||
          rawDiff === 'normal' ||
          rawDiff === 'hard' ||
          rawDiff === 'expert'
            ? rawDiff
            : 'normal';
        const rawArr = typeof obj.teamArrangement === 'string' ? obj.teamArrangement : 'balanced';
        const teamArrangement: BotTeamArrangement =
          mode === GameMode.TDM
            ? rawArr === 'solo_vs_bots'
              ? 'solo_vs_bots'
              : 'balanced'
            : 'ffa';

        const playerName = this.resolveAuthoritativeName(socket, obj, obj.playerName);
        const weaponId = isValidWeaponId(obj.weaponId) ? obj.weaponId : 'assault_rifle';
        const modeMeta = GAME_MODE_CATALOG[mode] || GAME_MODE_CATALOG[GameMode.TDM];
        const customRules = validateCustomMatchRules({
          ...(obj.customRules && typeof obj.customRules === 'object' ? obj.customRules : {}),
          botDifficulty,
          autoBalanceTeams: teamArrangement === 'balanced',
        });

        const roomId = `BOT-${this.generateUniqueRoomCode()}`;
        const room = this.createRoomInternal({
          roomId,
          name: `AI Practice · ${modeMeta.shortCode}`,
          mapId: effectiveMapId,
          mode,
          maxPlayers: Math.max(2, botCount + 1),
          hostId: socket.id,
          fragLimit: clampNumber(Number(obj.fragLimit) || modeMeta.defaultScoreLimit, 4, 200),
          durationSec: clampNumber(Number(obj.durationSec) || modeMeta.defaultDurationSec, 120, 1800),
          isPersistentPublicRoom: false,
          isPrivate: true,
          isLiveMatchmaking: false,
          isBotPracticeRoom: true,
          customRules,
        });

        const humanTeam: TeamId = mode === GameMode.TDM ? 'alpha' : 'none';
        this.joinPlayerToRoom(
          socket,
          room,
          playerName,
          weaponId,
          typeof obj.characterSkin === 'string' ? obj.characterSkin : undefined,
          typeof obj.weaponSkin === 'string' ? obj.weaponSkin : undefined,
          humanTeam
        );

        for (let i = 0; i < botCount; i++) {
          let botTeam: TeamId | undefined;
          if (mode === GameMode.TDM) {
            if (teamArrangement === 'solo_vs_bots') {
              botTeam = 'omega';
            } else {
              // Balanced teams: human is on alpha, so first bot goes omega, alternating thereafter
              botTeam = i % 2 === 0 ? 'omega' : 'alpha';
            }
          } else {
            botTeam = 'none';
          }
          this.addBotToRoom(room, botDifficulty, botTeam);
        }

        const roster: BotMatchRosterEntry[] = Array.from(room.players.values()).map((p) => ({
          id: p.id,
          displayName: p.name,
          team: p.team,
          operatorId: p.characterSkin || 'char_vanguard_default',
          isBot: p.isBot,
          botDifficulty: p.botDifficulty,
        }));

        const readyPayload: BotMatchReadyPayload = {
          roomId: room.roomId,
          mode: room.mode,
          mapId: room.map.id,
          mapName: room.map.name,
          botCount,
          botDifficulty,
          teamArrangement,
          teamNames: { ...room.teamNames },
          roster,
        };
        socket.emit(SOCKET_EVENTS.BOT_MATCH_READY, readyPayload);
      });

      socket.on(SOCKET_EVENTS.LOBBY_SWITCH_TEAM, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:team`, 3)) return;
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room) return;
        const player = room.players.get(socket.id);
        if (!player) return;

        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        if (obj.team === 'spectator') {
          player.team = 'spectator';
          this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
          return;
        }

        if (room.mode !== GameMode.TDM) {
          if (player.team === 'spectator') {
            player.team = 'none';
            this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
            return;
          }
          // In non-TDM lobby, still allow visual Alpha/Omega assignment if explicitly requested by UI team cards
          if (obj.team === 'alpha' || obj.team === 'omega') {
            player.team = obj.team;
            this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
            return;
          }
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'TEAM_SWITCH_UNAVAILABLE',
            message: 'Team switching is only available in team-based modes.',
          });
          return;
        }

        const targetTeam: TeamId =
          obj.team === 'alpha' || obj.team === 'omega'
            ? obj.team
            : player.team === 'alpha'
            ? 'omega'
            : 'alpha';

        if (targetTeam === player.team) return;

        let alphaCount = 0;
        let omegaCount = 0;
        for (const p of room.players.values()) {
          if (p.id === player.id) continue;
          if (p.team === 'alpha') alphaCount++;
          else if (p.team === 'omega') omegaCount++;
        }
        const targetCount = targetTeam === 'alpha' ? alphaCount : omegaCount;
        const otherCount = targetTeam === 'alpha' ? omegaCount : alphaCount;
        if (targetCount >= 4) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'TEAM_FULL',
            message: 'Cannot switch teams: Maximum 4 players per team (4v4).',
          });
          return;
        }
        if (room.customRules.autoBalanceTeams && targetCount - otherCount >= 2) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'TEAM_BALANCE_LOCKED',
            message: 'Cannot switch teams: Auto-Balance prevents uneven team sizes.',
          });
          return;
        }

        player.team = targetTeam;
        if (
          !player.characterSkin ||
          player.characterSkin === 'char_vanguard_default' ||
          player.characterSkin === 'char_kuro_oni_omega'
        ) {
          player.characterSkin =
            targetTeam === 'omega' ? 'char_kuro_oni_omega' : 'char_vanguard_default';
        }
        this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
      });

      socket.on(SOCKET_EVENTS.MATCH_READY, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:ready`, 2)) return;
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room) return;
        const player = room.players.get(socket.id);
        if (!player) return;

        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        player.ready = obj.ready !== undefined ? Boolean(obj.ready) : !player.ready;
        if (!player.ready && room.matchState === MatchState.COUNTDOWN) {
          room.matchState = MatchState.LOBBY;
          this.io.to(room.roomId).emit(SOCKET_EVENTS.MATCH_COUNTDOWN, {
            roomId: room.roomId,
            seconds: 0,
            cancelled: true,
          });
        }
        this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
      });

      socket.on(SOCKET_EVENTS.LOBBY_UPDATE_TEAM_NAMES, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:teamNames`, 2)) return;
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room) return;

        if (room.hostId !== 'system' && room.hostId !== socket.id) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'NOT_ROOM_HOST',
            message: 'Only the room host can rename teams.',
          });
          return;
        }

        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        if (obj.teamAlphaName !== undefined || obj.alpha !== undefined) {
          room.teamNames.alpha = sanitizeTeamName(obj.teamAlphaName ?? obj.alpha, 'TEAM ALPHA');
        }
        if (obj.teamOmegaName !== undefined || obj.omega !== undefined) {
          room.teamNames.omega = sanitizeTeamName(obj.teamOmegaName ?? obj.omega, 'TEAM OMEGA');
        }

        this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
      });

      socket.on(SOCKET_EVENTS.LOBBY_UPDATE_RULES, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:rules`, 3)) return;
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room) return;

        if (room.hostId !== 'system' && room.hostId !== socket.id) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'NOT_ROOM_HOST',
            message: 'Only the authorized room host can modify match rules.',
          });
          return;
        }

        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        if (typeof obj.mapId === 'string' && obj.mapId.trim()) {
          const nextMap = getMapById(obj.mapId.trim());
          if (!this.assertSocketCanAccessMap(socket, nextMap.id, obj)) {
            return;
          }
          room.map = nextMap;
        }
        if (isValidGameMode(obj.mode) && obj.mode !== GameMode.TRAINING) {
          const prevMode = room.mode;
          room.mode = obj.mode;
          if (room.mode === GameMode.TDM && prevMode !== GameMode.TDM) {
            let i = 0;
            for (const p of room.players.values()) {
              if (p.team === 'none') {
                p.team = i % 2 === 0 ? 'alpha' : 'omega';
                if (
                  !p.characterSkin ||
                  p.characterSkin === 'char_vanguard_default' ||
                  p.characterSkin === 'char_kuro_oni_omega'
                ) {
                  p.characterSkin =
                    p.team === 'omega' ? 'char_kuro_oni_omega' : 'char_vanguard_default';
                }
                i++;
              }
            }
          }
          if (room.mode === GameMode.GUN_GAME && prevMode !== GameMode.GUN_GAME) {
            room.gunGameSequence = generateRandomizedGunGameSequence();
            room.processedEliminationKeys.clear();
          }
          for (const p of room.players.values()) {
            if (room.mode === GameMode.GUN_GAME && prevMode !== GameMode.GUN_GAME) {
              p.gunGameStage = 0;
            }
            const nextWep = this.getAllowedWeaponForMode(
              room,
              p.weaponState.currentWeaponId,
              p.gunGameStage
            );
            if (p.weaponState.currentWeaponId !== nextWep) {
              p.weaponState.currentWeaponId = nextWep;
              WeaponSystem.resetAllAmmo(p.weaponState);
              if (p.socketId) {
                const pSock = this.io.sockets.sockets.get(p.socketId);
                if (pSock) this.emitWeaponState(pSock, p, false, room);
              }
            }
          }
        }
        if (typeof obj.fragLimit === 'number') {
          room.fragLimit = clampNumber(obj.fragLimit, 4, 200);
        }
        if (typeof obj.durationSec === 'number') {
          room.durationSec = clampNumber(obj.durationSec, 120, 1800);
        }
        if (obj.teamAlphaName !== undefined) {
          room.teamNames.alpha = sanitizeTeamName(obj.teamAlphaName, room.teamNames.alpha);
        }
        if (obj.teamOmegaName !== undefined) {
          room.teamNames.omega = sanitizeTeamName(obj.teamOmegaName, room.teamNames.omega);
        }
        if (obj.customRules) {
          room.customRules = validateCustomMatchRules(obj.customRules);
          room.friendlyFire = room.customRules.friendlyFire;
          for (const p of room.players.values()) {
            p.maxHealth = room.customRules.maxHealth;
            p.health = Math.min(p.health, p.maxHealth);
          }
        }

        this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
      });

      socket.on(SOCKET_EVENTS.MATCH_START_REQUEST, (raw?: unknown) => {
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room) return;
        if (room.hostId !== 'system' && room.hostId !== socket.id) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'NOT_ROOM_HOST',
            message: 'Only the room host can start or restart this multiplayer match.',
          });
          return;
        }
        if (room.matchState === MatchState.COUNTDOWN) {
          return;
        }

        // Enforce readiness for player-hosted rooms
        if (room.hostId !== 'system') {
          const humanPlayers = Array.from(room.players.values()).filter(
            (p) => !p.isBot && p.team !== 'spectator'
          );
          if (humanPlayers.length === 0) {
            socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
              code: 'NO_ACTIVE_PLAYERS',
              message: 'At least one active combatant is required to start the match.',
            });
            return;
          }
          const unreadyPlayer = humanPlayers.find((p) => !p.ready);
          if (unreadyPlayer) {
            socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
              code: 'PLAYERS_NOT_READY',
              message: `All players must be READY before starting (${unreadyPlayer.name} is not ready).`,
            });
            return;
          }
        }

        const useCountdown = Boolean(
          raw && typeof raw === 'object' && (raw as Record<string, unknown>).countdown
        );
        if (useCountdown) {
          const now = Date.now();
          room.matchState = MatchState.COUNTDOWN;
          room.stateEndsAtMs = now + SERVER_CONFIG.COUNTDOWN_SEC * 1000;
          this.io.to(room.roomId).emit(SOCKET_EVENTS.MATCH_COUNTDOWN, {
            roomId: room.roomId,
            seconds: SERVER_CONFIG.COUNTDOWN_SEC,
          });
          this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
          return;
        }

        this.restartRoomMatch(room);
      });

      socket.on(SOCKET_EVENTS.PLAYER_INPUT, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:input`, 1)) return;
        const input = validateInputPayload(raw);
        if (!input) return;

        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room || room.matchState !== MatchState.PLAYING) return;

        const player = room.players.get(socket.id);
        if (!player || !player.alive) return;

        if (input.seq <= player.lastAckSeq) return;
        player.lastAckSeq = input.seq;

        if (Math.hypot(input.forward, input.right) > 0.15 || input.jump) {
          player.spawnProtectedUntilMs = Math.min(player.spawnProtectedUntilMs, Date.now() + 250);
        }

        const weapon = WEAPONS[player.weaponState.currentWeaponId];
        stepPlayerMovement(
          player.kinematic,
          input,
          room.map,
          weapon.moveSpeedMultiplier,
          room.customRules
        );
      });

      socket.on(SOCKET_EVENTS.PLAYER_SELECT_WEAPON, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:weapon`, 2)) return;
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const weaponId = obj.weaponId;
        if (!isValidWeaponId(weaponId)) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'INVALID_WEAPON',
            message: 'Invalid weapon identifier rejected by server.',
          });
          return;
        }

        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room) return;
        const player = room.players.get(socket.id);
        if (!player || !player.alive) return;

        const allowedWeapon = this.getAllowedWeaponForMode(
          room,
          weaponId,
          player.gunGameStage
        );
        if (allowedWeapon !== weaponId) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'WEAPON_RESTRICTED_BY_MODE',
            message: `Weapon selection restricted in ${room.mode.toUpperCase()}.`,
          });
          return;
        }

        if (
          WeaponSystem.selectWeapon(
            player.weaponState,
            allowedWeapon,
            Date.now(),
            room.customRules
          )
        ) {
          if (typeof obj.weaponSkin === 'string') {
            player.weaponSkin = obj.weaponSkin.slice(0, 48);
          }
          this.emitWeaponState(socket, player);
        }
      });

      socket.on(SOCKET_EVENTS.PLAYER_UPDATE_COSMETICS, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:cosmetics`, 2)) return;
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        const player = room?.players.get(socket.id);
        if (!player) return;
        if (typeof obj.characterSkin === 'string') {
          player.characterSkin = obj.characterSkin.slice(0, 48);
        }
        if (typeof obj.weaponSkin === 'string') {
          player.weaponSkin = obj.weaponSkin.slice(0, 48);
        }
      });

      socket.on(SOCKET_EVENTS.PLAYER_RELOAD, () => {
        if (!this.rateLimiter.allow(`${socket.id}:reload`, 2)) return;
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room) return;
        const player = room.players.get(socket.id);
        if (!player || !player.alive) return;

        if (WeaponSystem.startReload(player.weaponState, Date.now(), room.customRules)) {
          this.emitWeaponState(socket, player);
        }
      });

      socket.on(SOCKET_EVENTS.PLAYER_FIRE, (raw: unknown) => {
        if (!this.rateLimiter.allow(`${socket.id}:fire`, 1.5)) return;
        const fireReq = validateFirePayload(raw);
        if (!fireReq) {
          socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
            code: 'INVALID_FIRE_PAYLOAD',
            message: 'Malformed fire request rejected.',
          });
          return;
        }

        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room || room.matchState !== MatchState.PLAYING) return;

        const shooter = room.players.get(socket.id);
        if (!shooter || !shooter.alive || shooter.health <= 0) return;

        const nowMs = Date.now();
        // Route weapon mismatch through WeaponSystem.selectWeapon so switchEndTimeMs is enforced
        if (shooter.weaponState.currentWeaponId !== fireReq.weaponId) {
          const allowedWeapon = this.getAllowedWeaponForMode(
            room,
            fireReq.weaponId,
            shooter.gunGameStage
          );
          if (allowedWeapon === fireReq.weaponId) {
            WeaponSystem.selectWeapon(
              shooter.weaponState,
              fireReq.weaponId,
              nowMs,
              room.customRules
            );
          }
        }

        const check = WeaponSystem.canFire(
          shooter.weaponState,
          fireReq.weaponId,
          fireReq.seq,
          nowMs,
          room.customRules
        );
        if (!check.allowed) {
          this.emitWeaponState(socket, shooter, false, room);
          return;
        }

        WeaponSystem.consumeAmmoForShot(
          shooter.weaponState,
          fireReq.seq,
          nowMs,
          room.customRules
        );
        this.emitWeaponState(socket, shooter, false, room);

        this.processRoomShot(
          room,
          shooter,
          fireReq.weaponId,
          fireReq.aimDir,
          fireReq.isAds,
          fireReq.seq,
          nowMs,
          socket,
          fireReq.origin,
          fireReq.targetHints
        );
      });

      socket.on(SOCKET_EVENTS.PLAYER_RESPAWN_REQUEST, (raw?: unknown) => {
        const roomId = this.socketToRoom.get(socket.id);
        if (!roomId) return;
        const room = this.rooms.get(roomId);
        if (!room || room.matchState !== MatchState.PLAYING) return;
        const player = room.players.get(socket.id);
        if (!player) return;
        const forceRedeploy = Boolean(
          raw && typeof raw === 'object' && (raw as Record<string, unknown>).force
        );
        if (forceRedeploy) {
          if (player.alive) {
            player.deaths += 1;
          }
          this.respawnPlayer(room, player, Date.now());
          return;
        }
        if (!player.alive && Date.now() >= player.respawnAtMs) {
          this.respawnPlayer(room, player, Date.now());
        }
      });

      socket.on('disconnect', () => {
        this.removePlayerFromCurrentRoom(socket);
        this.rateLimiter.removeClient(socket.id);
      });
    });
  }

  private processRoomShot(
    room: GameRoom,
    shooter: ServerPlayer,
    weaponId: WeaponId,
    aimDir: { x: number; y: number; z: number },
    isAds: boolean,
    shotSeq: number,
    nowMs: number,
    shooterSocket?: Socket,
    clientOrigin?: { x: number; y: number; z: number },
    targetHints?: Array<{
      id: string;
      position: { x: number; y: number; z: number };
      stance: ServerPlayer['kinematic']['stance'];
    }>
  ): void {
    const combatantMap = new Map<string, ServerPlayer>();
    const combatEntities = Array.from(room.players.values()).map((p) => {
      combatantMap.set(p.id, p);
      return {
        id: p.id,
        name: p.name,
        team: p.team,
        position: p.kinematic.position,
        yaw: p.kinematic.yaw,
        stance: p.kinematic.stance,
        health: p.health,
        maxHealth: p.maxHealth,
        alive: p.alive,
        spawnProtectedUntilMs: p.spawnProtectedUntilMs,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
        respawnAtMs: p.respawnAtMs,
        shieldActive: p.weaponState.shieldActive,
        shieldHp: p.weaponState.shieldHp,
        shieldArcDeg: WEAPONS[p.weaponState.currentWeaponId]?.shieldConfig?.arcDeg,
      };
    });

    const shooterEntity = combatEntities.find((e) => e.id === shooter.id)!;

    const outcome = CombatSystem.resolveAuthoritativeShot(
      shooterEntity,
      combatEntities,
      weaponId,
      aimDir,
      isAds,
      shotSeq,
      room.map,
      room.mode,
      room.friendlyFire,
      nowMs,
      room.customRules.respawnDelaySec * 1000,
      room.customRules,
      clientOrigin,
      targetHints
    );

    shooter.spawnProtectedUntilMs = shooterEntity.spawnProtectedUntilMs;
    shooter.kills = shooterEntity.kills;
    shooter.score = shooterEntity.score;
    shooter.health = shooterEntity.health;

    // Gun Game weapon progression: advance +1 randomized weapon stage per confirmed non-self elimination
    if (room.mode === GameMode.GUN_GAME && outcome.eliminations.length > 0) {
      for (const elim of outcome.eliminations) {
        if (elim.killerId === shooter.id && elim.victimId !== shooter.id) {
          const elimKey = `${shooter.id}:${elim.victimId}:${shotSeq}`;
          this.advanceGunGameStageOnElimination(
            room,
            shooter,
            elim.victimId,
            elimKey,
            nowMs,
            shooterSocket
          );
        }
      }
    }

    for (const ce of combatEntities) {
      const sp = combatantMap.get(ce.id);
      if (sp) {
        if (ce.health < sp.health) {
          sp.lastDamagedAtMs = nowMs;
        }
        sp.health = ce.health;
        sp.alive = ce.alive;
        sp.deaths = ce.deaths;
        sp.respawnAtMs = ce.respawnAtMs;
        if (ce.shieldHp !== undefined) sp.weaponState.shieldHp = ce.shieldHp;
        if (ce.shieldActive !== undefined) sp.weaponState.shieldActive = ce.shieldActive;
      }
    }

    const aimLen = Math.hypot(aimDir.x, aimDir.y, aimDir.z) || 1;
    const normAim = {
      x: aimDir.x / aimLen,
      y: aimDir.y / aimLen,
      z: aimDir.z / aimLen,
    };
    const shotYaw = Math.atan2(-normAim.x, -normAim.z);
    const shotPitch = Math.max(
      -Math.PI / 2 + 0.03,
      Math.min(Math.PI / 2 - 0.03, Math.atan2(normAim.y, Math.max(1e-5, Math.hypot(normAim.x, normAim.z))))
    );
    shooter.kinematic.yaw = shotYaw;
    shooter.kinematic.pitch = shotPitch;

    const isSuppressed = Boolean(WEAPONS[weaponId]?.suppressed);
    this.io.to(room.roomId).emit(SOCKET_EVENTS.WEAPON_FIRED_BROADCAST, {
      shooterId: shooter.id,
      weaponId,
      origin: outcome.origin,
      rayEndpoints: isSuppressed ? [] : outcome.rayEndpoints,
      aimDir: normAim,
      yaw: shotYaw,
      pitch: shotPitch,
    });

    for (const hit of outcome.hitsByTarget) {
      if (shooterSocket) {
        shooterSocket.emit(SOCKET_EVENTS.WEAPON_HIT_CONFIRMED, hit);
      }
      if (hit.damageTotal > 0) {
        this.io.to(room.roomId).emit(SOCKET_EVENTS.PLAYER_DAMAGED, {
          targetId: hit.targetId,
          attackerId: shooter.id,
          attackerPosition: shooter.kinematic.position,
          damage: hit.damageTotal,
          isHeadshot: hit.headshotCount > 0,
          remainingHealth: combatantMap.get(hit.targetId)?.health ?? 0,
        });
      }
    }

    for (const elim of outcome.eliminations) {
      if (room.mode === GameMode.TDM) {
        if (shooter.team === 'alpha') room.teamScores.alpha += 1;
        else if (shooter.team === 'omega') room.teamScores.omega += 1;
      }

      this.io.to(room.roomId).emit(SOCKET_EVENTS.PLAYER_DIED, elim);

      // Server-authoritative +30 AMMO reserve reward on confirmed valid enemy elimination
      const isSelfKill = elim.victimId === shooter.id;
      const isFriendlyFire =
        room.mode === GameMode.TDM && elim.victimTeam === shooter.team;
      const ammoEventKey = `elim_ammo:${elim.id}`;

      if (
        elim.killerId === shooter.id &&
        !isSelfKill &&
        !isFriendlyFire &&
        !room.processedEliminationKeys.has(ammoEventKey)
      ) {
        room.processedEliminationKeys.add(ammoEventKey);
        if (room.processedEliminationKeys.size > 500) {
          const oldestKey = room.processedEliminationKeys.values().next().value;
          if (oldestKey !== undefined) {
            room.processedEliminationKeys.delete(oldestKey);
          }
        }

        const ammoReward = WeaponSystem.grantEliminationReserveAmmo(
          shooter.weaponState,
          30
        );

        // PHASE A — Server-Authoritative Combat Reward Engine (Normal Bot vs Expert Bot vs Live Match)
        let economyRewardPayload:
          | {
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
            }
          | undefined;

        const killerIdentityId =
          shooter.identityPlayerId || this.socketToIdentityId.get(shooter.id);
        const victimPlayer = room.players.get(elim.victimId);
        if (this.economyManager && !shooter.isBot && killerIdentityId) {
          const victimIsBot = Boolean(victimPlayer?.isBot);
          const serverBotDifficulty = victimIsBot
            ? victimPlayer?.botDifficulty || room.customRules.botDifficulty || 'normal'
            : undefined;
          const environment: 'normal_bot' | 'expert_bot' | 'live_match' = victimIsBot
            ? serverBotDifficulty === 'expert'
              ? 'expert_bot'
              : 'normal_bot'
            : 'live_match';
          const botSpawnId = `${elim.victimId}:life:${victimPlayer?.deaths ?? 1}`;
          const ecoRes = this.economyManager.processEliminationReward({
            playerId: killerIdentityId,
            matchId: room.roomId,
            environment,
            botDifficulty: serverBotDifficulty,
            isHeadshot: Boolean(elim.isHeadshot),
            botSpawnId,
            killEventId: elim.id,
            victimIsBot,
          });
          if (ecoRes.ok) {
            economyRewardPayload = {
              environment: ecoRes.environment,
              coinsGranted: ecoRes.coinsGranted,
              diamondsGranted: ecoRes.diamondsGranted,
              baseCoins: ecoRes.baseCoins,
              bonusType: ecoRes.bonusType,
              bonusCoins: ecoRes.bonusCoins,
              bonusDiamonds: ecoRes.bonusDiamonds,
              isExpert: ecoRes.isExpert,
              dailyLimitReached: ecoRes.dailyLimitReached,
              transactionId: ecoRes.transactionId,
              newCoins: ecoRes.wallet.credits,
              newDiamonds: ecoRes.wallet.diamonds,
              streak: shooter.kills,
            };
            if (shooterSocket) {
              shooterSocket.emit(SOCKET_EVENTS.ECONOMY_STATE_UPDATE, ecoRes.wallet);
            }
          }
        }

        if (shooterSocket) {
          this.emitWeaponState(shooterSocket, shooter, false, room);
          shooterSocket.emit(SOCKET_EVENTS.COMBAT_ELIMINATION_REWARD, {
            eventId: elim.id,
            killerId: shooter.id,
            victimId: elim.victimId,
            victimName: elim.victimName,
            weaponId: ammoReward.weaponId,
            isHeadshot: Boolean(elim.isHeadshot),
            ammoGranted: ammoReward.ammoGranted,
            ammoFull: ammoReward.ammoFull,
            newReserve: ammoReward.newReserve,
            maxReserve: ammoReward.maxReserve,
            timestamp: nowMs,
            economyReward: economyRewardPayload,
          });
        }
      }
    }

    this.checkWinConditions(room, nowMs);
  }

  private joinPlayerToRoom(
    socket: Socket,
    room: GameRoom,
    playerName: string,
    weaponId: WeaponId,
    characterSkin?: string,
    weaponSkin?: string,
    forcedTeam?: TeamId
  ): void {
    const existingRoomId = this.socketToRoom.get(socket.id);
    if (existingRoomId && existingRoomId !== room.roomId) {
      this.removePlayerFromCurrentRoom(socket);
    }

    const identityPlayerId = this.socketToIdentityId.get(socket.id);
    const reconnectKey = (identityPlayerId || playerName).trim().toLowerCase();
    const savedState = room.disconnectedPlayers.get(reconnectKey);
    const now = Date.now();
    const canRestoreReconnect =
      savedState !== undefined &&
      room.matchState === MatchState.PLAYING &&
      now - savedState.disconnectedAtMs <= 120_000;
    if (savedState) {
      room.disconnectedPlayers.delete(reconnectKey);
    }

    const restoredGunGameStage = canRestoreReconnect ? savedState.gunGameStage : 0;
    const effectiveWeapon = this.getAllowedWeaponForMode(room, weaponId, restoredGunGameStage);

    if (room.players.has(socket.id)) {
      const existing = room.players.get(socket.id)!;
      existing.name = playerName;
      if (characterSkin) existing.characterSkin = characterSkin.slice(0, 48);
      if (weaponSkin) existing.weaponSkin = weaponSkin.slice(0, 48);
      socket.emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
      return;
    }

    if (room.players.size >= room.maxPlayers) {
      socket.emit(SOCKET_EVENTS.SERVER_ERROR, {
        code: 'ROOM_FULL',
        message: 'Selected room is full.',
      });
      return;
    }

    const team =
      forcedTeam !== undefined
        ? forcedTeam
        : canRestoreReconnect &&
          room.mode === GameMode.TDM &&
          (savedState.team === 'alpha' || savedState.team === 'omega')
        ? savedState.team
        : this.selectBalancedTeam(room);
    const enemies = Array.from(room.players.values()).map((p) => ({
      id: p.id,
      team: p.team,
      position: p.kinematic.position,
      alive: p.alive,
    }));
    const spawn = this.spawnManager.selectSpawnPoint(room.map, room.mode, team, enemies);
    const maxHp = room.customRules.maxHealth;

    const player: ServerPlayer = {
      id: socket.id,
      socketId: socket.id,
      identityPlayerId,
      name: playerName,
      team,
      isBot: false,
      botPhaseTimer: 0,
      kinematic: createInitialKinematicState(spawn),
      weaponState: createInitialWeaponState(effectiveWeapon),
      health: maxHp,
      maxHealth: maxHp,
      alive: true,
      kills: canRestoreReconnect ? savedState.kills : 0,
      deaths: canRestoreReconnect ? savedState.deaths : 0,
      assists: canRestoreReconnect ? savedState.assists : 0,
      score: canRestoreReconnect ? savedState.score : 0,
      gunGameStage: restoredGunGameStage,
      hardpointPoints: 0,
      characterSkin:
        characterSkin && characterSkin !== 'char_vanguard_default'
          ? characterSkin.slice(0, 48)
          : team === 'omega'
          ? 'char_kuro_oni_omega'
          : 'char_vanguard_default',
      weaponSkin: weaponSkin ? weaponSkin.slice(0, 48) : 'wrap_factory_slate',
      lastAckSeq: 0,
      spawnProtectedUntilMs: now + SERVER_CONFIG.SPAWN_PROTECTION_SEC * 1000,
      respawnAtMs: 0,
      lastDamagedAtMs: 0,
      ready: !(room.isPrivate && room.hostId !== 'system' && room.hostId !== socket.id),
    };

    room.players.set(socket.id, player);
    this.socketToRoom.set(socket.id, room.roomId);
    socket.join(room.roomId);

    this.io.to(room.roomId).emit(SOCKET_EVENTS.PLAYER_JOINED, {
      id: player.id,
      name: player.name,
      team: player.team,
      roomId: room.roomId,
    });
    socket.emit(SOCKET_EVENTS.PLAYER_RESPAWNED, {
      playerId: player.id,
      position: player.kinematic.position,
      yaw: player.kinematic.yaw,
      health: player.health,
    });
    this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
    this.emitWeaponState(socket, player, false, room);
  }

  private addBotToRoom(
    room: GameRoom,
    difficulty: BotDifficulty = 'normal',
    forcedTeam?: TeamId
  ): ServerPlayer {
    const botIndex = room.players.size + 1;
    const archetypes: Array<'strafer' | 'charger' | 'flanker'> = ['strafer', 'charger', 'flanker'];
    const archetype = archetypes[botIndex % archetypes.length];
    const botNames = ['VEX-BOT', 'KRONOS-AI', 'SPECTRE-04', 'TITAN-X', 'ZERO-UNIT', 'NEXUS-7', 'AEGIS-AI'];
    const botId = `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const team = forcedTeam !== undefined ? forcedTeam : this.selectBalancedTeam(room);
    const activeEntities = Array.from(room.players.values()).map((p) => ({
      id: p.id,
      team: p.team,
      position: p.kinematic.position,
      alive: p.alive,
    }));
    const spawn = this.spawnManager.selectSpawnPoint(room.map, room.mode, team, activeEntities);
    const weaponChoices: WeaponId[] = ['assault_rifle', 'smg', 'shotgun'];
    const baseWeapon = weaponChoices[botIndex % weaponChoices.length];
    const weaponId = this.getAllowedWeaponForMode(room, baseWeapon, 0);
    const maxHp = room.customRules.maxHealth;

    const bot: ServerPlayer = {
      id: botId,
      socketId: null,
      name: `${botNames[botIndex % botNames.length]}`,
      team,
      isBot: true,
      botDifficulty: difficulty,
      botArchetype: archetype,
      botPhaseTimer: Math.random() * 10,
      kinematic: createInitialKinematicState(spawn),
      weaponState: createInitialWeaponState(weaponId),
      health: maxHp,
      maxHealth: maxHp,
      alive: true,
      kills: 0,
      deaths: 0,
      assists: 0,
      score: 0,
      gunGameStage: 0,
      characterSkin:
        team === 'omega'
          ? 'char_kuro_oni_omega'
          : team === 'alpha'
          ? 'char_vanguard_default'
          : botIndex % 2 === 0
          ? 'char_kuro_oni_omega'
          : 'char_vanguard_default',
      weaponSkin: 'wrap_factory_slate',
      lastAckSeq: 1,
      spawnProtectedUntilMs: 0,
      respawnAtMs: 0,
      lastDamagedAtMs: 0,
      ready: true,
    };

    room.players.set(bot.id, bot);
    this.io.to(room.roomId).emit(SOCKET_EVENTS.PLAYER_JOINED, {
      id: bot.id,
      name: bot.name,
      team: bot.team,
      isBot: true,
      characterSkin: bot.characterSkin,
      weaponSkin: bot.weaponSkin,
    });
    this.io.to(room.roomId).emit(SOCKET_EVENTS.PLAYER_RESPAWNED, {
      playerId: bot.id,
      position: bot.kinematic.position,
      yaw: bot.kinematic.yaw,
      health: bot.health,
    });
    this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
    return bot;
  }

  private removePlayerFromCurrentRoom(socket: Socket): void {
    const roomId = this.socketToRoom.get(socket.id);
    if (!roomId) return;
    this.socketToRoom.delete(socket.id);
    socket.leave(roomId);

    const room = this.rooms.get(roomId);
    if (!room) return;

    const departing = room.players.get(socket.id);
    if (departing && !departing.isBot && room.matchState === MatchState.PLAYING) {
      const reconnectKey = (departing.identityPlayerId || departing.name).trim().toLowerCase();
      room.disconnectedPlayers.set(reconnectKey, {
        kills: departing.kills,
        deaths: departing.deaths,
        assists: departing.assists,
        score: departing.score,
        gunGameStage: departing.gunGameStage || 0,
        team: departing.team,
        disconnectedAtMs: Date.now(),
      });
    }

    room.players.delete(socket.id);
    this.io.to(room.roomId).emit(SOCKET_EVENTS.PLAYER_LEFT, { playerId: socket.id });

    const remainingHumans = Array.from(room.players.values()).filter((p) => !p.isBot);
    if (remainingHumans.length === 0) {
      if (room.isPersistentPublicRoom) {
        room.players.clear();
        room.teamScores = { alpha: 0, omega: 0 };
        room.matchState = MatchState.PLAYING;
        room.matchStartMs = Date.now();
        room.stateEndsAtMs = Date.now() + room.durationSec * 1000;
      } else {
        this.rooms.delete(room.roomId);
        return;
      }
    } else if (room.hostId === socket.id) {
      room.hostId = remainingHumans[0].id;
    }

    this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
  }

  private selectBalancedTeam(room: GameRoom): TeamId {
    if (room.mode !== GameMode.TDM) return 'none';
    let alphaCount = 0;
    let omegaCount = 0;
    for (const p of room.players.values()) {
      if (p.team === 'alpha') alphaCount++;
      else if (p.team === 'omega') omegaCount++;
    }
    if (alphaCount >= 4 && omegaCount < 4) return 'omega';
    if (omegaCount >= 4 && alphaCount < 4) return 'alpha';
    return alphaCount <= omegaCount ? 'alpha' : 'omega';
  }

  private emitWeaponState(
    socket: Socket,
    player: ServerPlayer,
    promotedWeapon = false,
    room?: GameRoom
  ): void {
    const currentId = player.weaponState.currentWeaponId;
    const slot = player.weaponState.slots[currentId] || {
      ammo: WEAPONS[currentId]?.magazineSize ?? 30,
      reserve: WEAPONS[currentId]?.reserveAmmo ?? 120,
    };
    const isGunGame = room?.mode === GameMode.GUN_GAME;
    socket.emit(SOCKET_EVENTS.WEAPON_STATE, {
      weaponId: currentId,
      ammo: slot.ammo,
      reserveAmmo: slot.reserve,
      isReloading: player.weaponState.isReloading,
      gunGameStage: isGunGame ? player.gunGameStage : undefined,
      gunGameNextWeaponId: isGunGame
        ? getNextGunGameWeapon(room?.gunGameSequence, (player.gunGameStage || 0) + 1)
        : undefined,
      promotedWeapon: promotedWeapon || undefined,
    });
  }

  private respawnPlayer(room: GameRoom, player: ServerPlayer, nowMs: number): void {
    const enemies = Array.from(room.players.values())
      .filter((p) => p.id !== player.id)
      .map((p) => ({
        id: p.id,
        team: p.team,
        position: p.kinematic.position,
        alive: p.alive,
      }));

    const spawn = this.spawnManager.selectSpawnPoint(room.map, room.mode, player.team, enemies);
    player.kinematic = createInitialKinematicState(spawn);
    const allowedWeapon = this.getAllowedWeaponForMode(
      room,
      player.weaponState.currentWeaponId,
      player.gunGameStage
    );
    player.weaponState.currentWeaponId = allowedWeapon;
    WeaponSystem.resetAllAmmo(player.weaponState);
    player.maxHealth = room.customRules.maxHealth;
    player.health = player.maxHealth;
    player.alive = true;
    player.respawnAtMs = 0;
    player.spawnProtectedUntilMs = player.isBot
      ? 0
      : nowMs + SERVER_CONFIG.SPAWN_PROTECTION_SEC * 1000;

    this.io.to(room.roomId).emit(SOCKET_EVENTS.PLAYER_RESPAWNED, {
      playerId: player.id,
      position: player.kinematic.position,
      yaw: player.kinematic.yaw,
      health: player.health,
    });

    if (player.socketId) {
      const sock = this.io.sockets.sockets.get(player.socketId);
      if (sock) {
        this.emitWeaponState(sock, player, false, room);
      }
    }
  }

  private tickSimulation(dtSec: number, nowMs: number): void {
    for (const room of this.rooms.values()) {
      if (room.players.size === 0) continue;

      if (room.matchState === MatchState.PLAYING) {
        if (nowMs >= room.stateEndsAtMs) {
          this.transitionMatchState(room, MatchState.MATCH_ENDED, nowMs);
          continue;
        }

        // Update Hardpoint zone rotation & scoring if mode is HARDPOINT
        if (room.mode === GameMode.HARDPOINT) {
          this.tickHardpointMode(room, dtSec, nowMs);
        }

        // Update players, health regeneration & bots
        const regenMode = room.customRules.healthRegen;
        for (const player of room.players.values()) {
          if (!player.alive) {
            if (player.respawnAtMs > 0 && nowMs >= player.respawnAtMs) {
              this.respawnPlayer(room, player, nowMs);
            }
            continue;
          }

          if (
            regenMode !== 'none' &&
            player.health < player.maxHealth &&
            nowMs - player.lastDamagedAtMs >= (regenMode === 'fast' ? 2000 : 4000)
          ) {
            const rate = regenMode === 'fast' ? 32 : 16;
            player.health = Math.min(player.maxHealth, player.health + rate * dtSec);
          }

          WeaponSystem.tickHeat(player.weaponState, dtSec, nowMs);

          if (
            WeaponSystem.tickReload(player.weaponState, nowMs, room.customRules) &&
            player.socketId
          ) {
            const sock = this.io.sockets.sockets.get(player.socketId);
            if (sock) this.emitWeaponState(sock, player);
          }

          if (player.isBot) {
            this.tickBotAI(room, player, dtSec, nowMs);
          }
        }
      } else if (room.matchState === MatchState.COUNTDOWN) {
        if (nowMs >= room.stateEndsAtMs) {
          this.restartRoomMatch(room);
        }
      } else if (room.matchState === MatchState.MATCH_ENDED) {
        if (nowMs >= room.stateEndsAtMs) {
          this.restartRoomMatch(room);
        }
      }

      room.snapshotSeq++;
      const snapshot = this.buildWorldSnapshot(room, nowMs);
      this.io.to(room.roomId).emit(SOCKET_EVENTS.WORLD_SNAPSHOT, snapshot);
    }
  }

  private tickHardpointMode(room: GameRoom, dtSec: number, nowMs: number): void {
    if (nowMs >= room.hardpointNextRotateMs) {
      room.hardpointIndex = (room.hardpointIndex + 1) % HARDPOINT_ZONES.length;
      room.hardpointNextRotateMs = nowMs + 45000;
    }

    const zone = HARDPOINT_ZONES[room.hardpointIndex];
    const occupants: ServerPlayer[] = [];
    for (const p of room.players.values()) {
      if (!p.alive) continue;
      const dist = Math.hypot(p.kinematic.position.x - zone.x, p.kinematic.position.z - zone.z);
      if (dist <= zone.radius) {
        occupants.push(p);
      }
    }

    if (occupants.length === 0) {
      room.hardpointOwnerLabel = 'UNCONTROLLED';
      room.hardpointContested = false;
    } else if (occupants.length === 1) {
      const holder = occupants[0];
      room.hardpointOwnerLabel = holder.name;
      room.hardpointContested = false;
      room.hardpointScoreAccumSec += dtSec;
      if (room.hardpointScoreAccumSec >= 1.0) {
        room.hardpointScoreAccumSec -= 1.0;
        holder.score += 10;
        holder.hardpointPoints = (holder.hardpointPoints || 0) + 1;
        this.checkWinConditions(room, nowMs);
      }
    } else {
      room.hardpointOwnerLabel = 'CONTESTED';
      room.hardpointContested = true;
    }
  }

  private tickBotAI(room: GameRoom, bot: ServerPlayer, dtSec: number, nowMs: number): void {
    bot.botPhaseTimer += dtSec;
    const diff = bot.botDifficulty || room.customRules.botDifficulty || 'normal';

    // Difficulty parameters
    const fireCadenceMs =
      diff === 'beginner'
        ? 1150
        : diff === 'easy'
        ? 880
        : diff === 'hard'
        ? 450
        : diff === 'expert'
        ? 310
        : 650;
    const dispersion =
      diff === 'beginner'
        ? 0.18
        : diff === 'easy'
        ? 0.13
        : diff === 'hard'
        ? 0.055
        : diff === 'expert'
        ? 0.028
        : 0.085;
    const moveMult =
      diff === 'beginner'
        ? 0.68
        : diff === 'easy'
        ? 0.78
        : diff === 'hard'
        ? 0.94
        : diff === 'expert'
        ? 1.0
        : 0.85;

    let nearestEnemy: ServerPlayer | null = null;
    let minDist = Infinity;
    for (const other of room.players.values()) {
      if (other.id === bot.id || !other.alive) continue;
      if (room.mode === GameMode.TDM && bot.team !== 'none' && other.team === bot.team) continue;
      const d = Math.hypot(
        other.kinematic.position.x - bot.kinematic.position.x,
        other.kinematic.position.z - bot.kinematic.position.z
      );
      if (d < minDist) {
        minDist = d;
        nearestEnemy = other;
      }
    }

    // Automatically reload bot weapon when magazine is depleted
    const activeSlot = bot.weaponState.slots[bot.weaponState.currentWeaponId];
    if (activeSlot && activeSlot.ammo <= 0 && !bot.weaponState.isReloading) {
      if (activeSlot.reserve <= 0) {
        WeaponSystem.resetAllAmmo(bot.weaponState);
      } else {
        WeaponSystem.startReload(bot.weaponState, nowMs, room.customRules);
      }
    }

    let forward = 0.82;
    let right = Math.sin(bot.botPhaseTimer * 1.8) * 0.65;
    let yaw = bot.kinematic.yaw + Math.sin(bot.botPhaseTimer * 0.85) * 0.035;
    let pitch = 0;

    if (nearestEnemy) {
      const dx = nearestEnemy.kinematic.position.x - bot.kinematic.position.x;
      const dy = nearestEnemy.kinematic.position.y - bot.kinematic.position.y;
      const dz = nearestEnemy.kinematic.position.z - bot.kinematic.position.z;
      yaw = Math.atan2(-dx, -dz);
      pitch = Math.atan2(dy, Math.hypot(dx, dz));

      const dist = Math.max(0.1, Math.hypot(dx, dy, dz));
      const aimDir = { x: dx / dist, y: dy / dist, z: dz / dist };
      const origin = {
        x: bot.kinematic.position.x,
        y: bot.kinematic.position.y + 1.55,
        z: bot.kinematic.position.z,
      };
      const wall = raycastWorld(origin, aimDir, dist, room.map);
      const hasLineOfSight = !wall || wall.distance >= dist - 0.5;

      if (room.map.id === 'cyberia_1999' && (!hasLineOfSight || minDist > 34)) {
        const wp = selectNextCyberiaBotWaypoint(
          bot.kinematic.position,
          nearestEnemy.kinematic.position,
          bot.botPhaseTimer
        );
        const wdx = wp.x - bot.kinematic.position.x;
        const wdz = wp.z - bot.kinematic.position.z;
        yaw = Math.atan2(-wdx, -wdz);
        forward = 0.92;
        right = Math.sin(bot.botPhaseTimer * 1.6) * 0.25;
      } else if (!hasLineOfSight) {
        // Flanking navigation when sightline is blocked by cover/walls
        forward = 0.85;
        right = Math.sin(bot.botPhaseTimer * 1.5) >= 0 ? 0.9 : -0.9;
      } else if (bot.botArchetype === 'strafer') {
        forward = minDist > 18 ? 0.8 : minDist < 10 ? -0.5 : 0.15;
        right = Math.sin(bot.botPhaseTimer * 2.6) > 0 ? 1 : -1;
      } else if (bot.botArchetype === 'charger') {
        forward = minDist > 5 ? 1.0 : 0.25;
        right = Math.cos(bot.botPhaseTimer * 1.9) * 0.5;
      } else {
        forward = minDist > 26 ? 0.75 : -0.35;
        right = Math.cos(bot.botPhaseTimer * 1.4);
      }

      if (minDist < 48 && nowMs - bot.weaponState.lastFireTimeMs > fireCadenceMs) {
        if (hasLineOfSight) {
          const jitterAim = {
            x: aimDir.x + (Math.random() - 0.5) * dispersion,
            y: aimDir.y + (Math.random() - 0.5) * (dispersion * 0.75),
            z: aimDir.z + (Math.random() - 0.5) * dispersion,
          };
          bot.lastAckSeq = (bot.lastAckSeq || 0) + 1;
          const seq = bot.lastAckSeq;
          const check = WeaponSystem.canFire(
            bot.weaponState,
            bot.weaponState.currentWeaponId,
            seq,
            nowMs,
            room.customRules
          );
          if (check.allowed) {
            WeaponSystem.consumeAmmoForShot(
              bot.weaponState,
              seq,
              nowMs,
              room.customRules
            );
            this.processRoomShot(
              room,
              bot,
              bot.weaponState.currentWeaponId,
              jitterAim,
              false,
              seq,
              nowMs
            );
          }
        }
      }
    }

    // Forward obstacle probe so bots steer cleanly around walls, crates, and doorways instead of walking into walls
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const probeOrigin = {
      x: bot.kinematic.position.x,
      y: bot.kinematic.position.y + 1.0,
      z: bot.kinematic.position.z,
    };
    const probeDir = { x: -sinY, y: 0, z: -cosY };
    const obstacleHit = raycastWorld(probeOrigin, probeDir, 2.2, room.map);
    if (obstacleHit && obstacleHit.distance < 2.0 && forward > 0) {
      const leftDir = { x: -cosY, y: 0, z: sinY };
      const rightDir = { x: cosY, y: 0, z: -sinY };
      const leftClear = raycastWorld(probeOrigin, leftDir, 2.8, room.map);
      const rightClear = raycastWorld(probeOrigin, rightDir, 2.8, room.map);
      const leftDist = leftClear ? leftClear.distance : 2.8;
      const rightDist = rightClear ? rightClear.distance : 2.8;
      right = rightDist >= leftDist ? 1.0 : -1.0;
      forward = obstacleHit.distance < 1.0 ? -0.35 : 0.35;
      if (!nearestEnemy) {
        yaw += (right > 0 ? -1 : 1) * 1.6 * dtSec;
      }
    }

    bot.lastAckSeq = (bot.lastAckSeq || 0) + 1;
    stepPlayerMovement(
      bot.kinematic,
      {
        seq: bot.lastAckSeq,
        dt: dtSec,
        forward,
        right,
        jump: false,
        sprint: forward > 0.6,
        crouch: false,
        slide: false,
        ads: false,
        yaw,
        pitch,
      },
      room.map,
      moveMult,
      room.customRules
    );
  }

  private checkWinConditions(room: GameRoom, nowMs: number): void {
    if (room.matchState !== MatchState.PLAYING) return;

    if (room.mode === GameMode.TDM) {
      if (
        room.teamScores.alpha >= room.fragLimit ||
        room.teamScores.omega >= room.fragLimit
      ) {
        this.transitionMatchState(room, MatchState.MATCH_ENDED, nowMs);
      }
    } else if (room.mode === GameMode.HARDPOINT) {
      for (const p of room.players.values()) {
        if ((p.hardpointPoints || 0) >= room.fragLimit || p.score >= room.fragLimit * 10) {
          this.transitionMatchState(room, MatchState.MATCH_ENDED, nowMs);
          break;
        }
      }
    } else if (room.mode === GameMode.GUN_GAME) {
      for (const p of room.players.values()) {
        if ((p.gunGameStage || 0) >= room.fragLimit || p.kills >= room.fragLimit) {
          this.transitionMatchState(room, MatchState.MATCH_ENDED, nowMs);
          break;
        }
      }
    } else {
      for (const p of room.players.values()) {
        if (p.kills >= room.fragLimit) {
          this.transitionMatchState(room, MatchState.MATCH_ENDED, nowMs);
          break;
        }
      }
    }
  }

  private transitionMatchState(room: GameRoom, nextState: MatchState, nowMs: number): void {
    if (!canTransitionMatchState(room.matchState, nextState)) return;
    room.matchState = nextState;

    if (nextState === MatchState.MATCH_ENDED) {
      room.stateEndsAtMs = nowMs + SERVER_CONFIG.INTERMISSION_SEC * 1000;
      const standings = Array.from(room.players.values())
        .sort((a, b) =>
          room.mode === GameMode.HARDPOINT
            ? b.score - a.score || b.kills - a.kills || a.deaths - b.deaths
            : room.mode === GameMode.GUN_GAME
            ? (b.gunGameStage || 0) - (a.gunGameStage || 0) || b.kills - a.kills || a.deaths - b.deaths
            : b.kills - a.kills || a.deaths - b.deaths
        )
        .map((p) => ({
          id: p.id,
          name: p.name,
          team: p.team,
          kills: p.kills,
          deaths: p.deaths,
          score: p.score,
        }));

      let winnerLabel = standings[0]?.name || 'DRAW';
      if (room.mode === GameMode.TDM) {
        if (room.teamScores.alpha > room.teamScores.omega) winnerLabel = room.teamNames.alpha;
        else if (room.teamScores.omega > room.teamScores.alpha) winnerLabel = room.teamNames.omega;
        else winnerLabel = 'DRAW MATCH';
      }

      const durationSec = Math.max(10, Math.round((nowMs - room.matchStartMs) / 1000));
      const matchId = `m_${room.roomId}_${room.matchStartMs}`;

      // Record real human teammates for Social Discovery's Recent Teammates filter
      const humanIdentityIds = Array.from(room.players.values())
        .filter((p) => !p.isBot && p.identityPlayerId)
        .map((p) => p.identityPlayerId!);
      if (humanIdentityIds.length >= 2 && this.onMatchFinishedPlayers) {
        this.onMatchFinishedPlayers(humanIdentityIds);
      }

      const basePayload = {
        roomId: room.roomId,
        matchId,
        mode: room.mode,
        mapId: room.map.id,
        mapName: room.map.name,
        winnerLabel,
        teamScores: room.teamScores,
        teamNames: { ...room.teamNames },
        standings,
        nextMatchInSec: SERVER_CONFIG.INTERMISSION_SEC,
      };

      // Settle authoritative idempotent rewards per human player and deliver personalized MATCH_ENDED payload
      const notifiedSocketIds = new Set<string>();
      for (const p of room.players.values()) {
        if (p.isBot || !p.socketId) continue;
        const placementIdx = standings.findIndex((s) => s.id === p.id);
        const placement = placementIdx >= 0 ? placementIdx + 1 : standings.length;
        let won = false;
        if (room.mode === GameMode.TDM) {
          won =
            (p.team === 'alpha' && room.teamScores.alpha > room.teamScores.omega) ||
            (p.team === 'omega' && room.teamScores.omega > room.teamScores.alpha);
        } else {
          won = placement === 1;
        }

        let settlementPayload: Record<string, unknown> | undefined;
        if (this.economyManager && p.identityPlayerId) {
          const settled = this.economyManager.settleMatchCompletionRewards({
            settlementId: `${matchId}_${p.identityPlayerId}`,
            matchId,
            roomId: room.roomId,
            playerId: p.identityPlayerId,
            mode: room.mode,
            mapId: room.map.id,
            mapName: room.map.name,
            won,
            placement,
            totalPlayers: standings.length,
            kills: p.kills,
            deaths: p.deaths,
            score: p.score,
            durationSec,
            isLiveMatch: Boolean(room.isLiveMatchmaking),
          });
          settlementPayload = settled.settlement;
          this.io.to(p.socketId).emit(SOCKET_EVENTS.ECONOMY_STATE_UPDATE, settled.wallet);
        }

        this.io.to(p.socketId).emit(SOCKET_EVENTS.MATCH_ENDED, {
          ...basePayload,
          settlement: settlementPayload,
        });
        notifiedSocketIds.add(p.socketId);
      }

      // Notify any remaining room sockets (e.g., spectators) without duplicate emits
      const roomSockets = this.io.sockets.adapter.rooms.get(room.roomId);
      if (roomSockets) {
        for (const sid of roomSockets) {
          if (!notifiedSocketIds.has(sid)) {
            this.io.to(sid).emit(SOCKET_EVENTS.MATCH_ENDED, basePayload);
          }
        }
      }
    }

    this.io.to(room.roomId).emit(SOCKET_EVENTS.MATCH_STATE, {
      roomId: room.roomId,
      matchState: room.matchState,
    });
  }

  private restartRoomMatch(room: GameRoom): void {
    const now = Date.now();
    room.matchState = MatchState.PLAYING;
    room.matchStartMs = now;
    room.stateEndsAtMs = now + room.durationSec * 1000;
    room.teamScores = { alpha: 0, omega: 0 };
    room.hardpointIndex = 0;
    room.hardpointNextRotateMs = now + 45000;
    room.gunGameSequence = generateRandomizedGunGameSequence();
    room.processedEliminationKeys.clear();
    room.disconnectedPlayers.clear();

    for (const p of room.players.values()) {
      p.kills = 0;
      p.deaths = 0;
      p.assists = 0;
      p.score = 0;
      p.gunGameStage = 0;
      p.hardpointPoints = 0;
      this.respawnPlayer(room, p, now);
    }

    this.io.to(room.roomId).emit(SOCKET_EVENTS.MATCH_STATE, {
      roomId: room.roomId,
      matchState: room.matchState,
      mode: room.mode,
      mapId: room.map.id,
    });
    this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
  }

  private buildRoomDetailPayload(room: GameRoom) {
    return {
      roomId: room.roomId,
      name: room.name,
      mapId: room.map.id,
      mapName: room.map.name,
      mode: room.mode,
      matchState: room.matchState,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      fragLimit: room.fragLimit,
      durationSec: room.durationSec,
      isPrivate: room.isPrivate,
      customRules: room.customRules,
      teamNames: { ...room.teamNames },
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        isBot: p.isBot,
        botDifficulty: p.botDifficulty,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
        ready: p.ready,
      })),
    };
  }

  private buildWorldSnapshot(room: GameRoom, nowMs: number): WorldSnapshotPayload {
    const players: PlayerSnapshotState[] = [];
    for (const p of room.players.values()) {
      const wId = p.weaponState.currentWeaponId;
      const slot = p.weaponState.slots[wId] || {
        ammo: WEAPONS[wId]?.magazineSize ?? 30,
        reserve: WEAPONS[wId]?.reserveAmmo ?? 120,
      };
      const isGunGame = room.mode === GameMode.GUN_GAME;
      const stage = isGunGame ? p.gunGameStage || 0 : 0;
      players.push({
        id: p.id,
        name: p.name,
        team: p.team,
        isBot: p.isBot,
        botDifficulty: p.botDifficulty,
        position: { ...p.kinematic.position },
        velocity: { ...p.kinematic.velocity },
        yaw: p.kinematic.yaw,
        pitch: p.kinematic.pitch,
        aimYaw: p.kinematic.yaw,
        aimPitch: p.kinematic.pitch,
        stance: p.kinematic.stance,
        isGrounded: p.kinematic.isGrounded,
        isSprinting: p.kinematic.isSprinting,
        isAds: p.kinematic.isAds,
        slideTimer: p.kinematic.slideTimer,
        slideCooldownTimer: p.kinematic.slideCooldownTimer,
        slideDirection: { ...p.kinematic.slideDirection },
        health: p.health,
        maxHealth: p.maxHealth,
        alive: p.alive,
        weaponId: wId,
        characterSkin: p.characterSkin || 'char_vanguard_default',
        weaponSkin: p.weaponSkin || 'wrap_factory_slate',
        ammo: slot.ammo,
        reserveAmmo: slot.reserve,
        isReloading: p.weaponState.isReloading,
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists,
        score: p.score,
        gunGameTier: stage,
        gunGameStage: isGunGame ? stage : undefined,
        gunGameTotalStages: isGunGame ? room.fragLimit : undefined,
        gunGameNextWeaponId: isGunGame
          ? getNextGunGameWeapon(room.gunGameSequence, stage + 1)
          : undefined,
        lastAckSeq: p.lastAckSeq,
        spawnProtected: nowMs < p.spawnProtectedUntilMs,
        ready: p.ready,
      });
    }

    const timeRemainingSec = Math.max(0, Math.ceil((room.stateEndsAtMs - nowMs) / 1000));
    let hardpoint: HardpointStatusPayload | undefined;
    if (room.mode === GameMode.HARDPOINT) {
      const z = HARDPOINT_ZONES[room.hardpointIndex];
      hardpoint = {
        zoneId: z.id,
        zoneName: z.name,
        x: z.x,
        y: z.y,
        z: z.z,
        radius: z.radius,
        ownerLabel: room.hardpointOwnerLabel,
        contested: room.hardpointContested,
        rotateInSec: Math.max(0, Math.ceil((room.hardpointNextRotateMs - nowMs) / 1000)),
      };
    }

    return {
      seq: room.snapshotSeq,
      serverTime: nowMs,
      roomId: room.roomId,
      mapId: room.map.id,
      matchState: room.matchState,
      mode: room.mode,
      timeRemainingSec,
      teamScores: { ...room.teamScores },
      teamNames: { ...room.teamNames },
      players,
      customRules: room.customRules,
      hardpoint,
    };
  }

  public getAdminMetrics(): {
    onlineSocketCount: number;
    activeRoomsCount: number;
    activeMatchesCount: number;
  } {
    let activeMatchesCount = 0;
    for (const r of this.rooms.values()) {
      if (r.matchState === MatchState.PLAYING) {
        activeMatchesCount++;
      }
    }
    return {
      onlineSocketCount: this.io.engine?.clientsCount ?? this.socketToRoom.size,
      activeRoomsCount: this.rooms.size,
      activeMatchesCount,
    };
  }

  public listRoomsForAdmin() {
    const result = [];
    for (const room of this.rooms.values()) {
      const playersList = Array.from(room.players.values()).map((p) => ({
        id: p.id,
        identityPlayerId: p.identityPlayerId || null,
        name: p.name,
        team: p.team,
        isBot: p.isBot,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
        health: p.health,
        alive: p.alive,
        weaponId: p.weaponState.currentWeaponId,
      }));
      result.push({
        roomId: room.roomId,
        name: room.name,
        mapId: room.map.id,
        mapName: room.map.name,
        mode: room.mode,
        matchState: room.matchState,
        isPersistentPublicRoom: room.isPersistentPublicRoom,
        isPrivate: room.isPrivate,
        hostId: room.hostId,
        maxPlayers: room.maxPlayers,
        fragLimit: room.fragLimit,
        durationSec: room.durationSec,
        teamScores: { ...room.teamScores },
        playersCount: playersList.length,
        humanCount: playersList.filter((p) => !p.isBot).length,
        botCount: playersList.filter((p) => p.isBot).length,
        players: playersList,
      });
    }
    return result;
  }

  public closeOrResetRoomByAdmin(roomId: string): { ok: boolean; message: string } {
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, message: `Room ${roomId} not found.` };
    }
    if (room.isPersistentPublicRoom) {
      room.matchState = MatchState.LOBBY;
      room.teamScores = { alpha: 0, omega: 0 };
      for (const [pid, p] of room.players.entries()) {
        if (p.isBot) {
          room.players.delete(pid);
        } else {
          p.kills = 0;
          p.deaths = 0;
          p.score = 0;
        }
      }
      this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
      return { ok: true, message: `Persistent room ${roomId} reset to LOBBY state.` };
    }

    for (const p of room.players.values()) {
      if (p.socketId) {
        this.socketToRoom.delete(p.socketId);
      }
    }
    this.rooms.delete(roomId);
    return { ok: true, message: `Custom room ${roomId} closed and removed.` };
  }

  public removePlayerFromRoomByAdmin(roomId: string, playerId: string): { ok: boolean; message: string } {
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, message: `Room ${roomId} not found.` };
    }
    const player = room.players.get(playerId);
    if (!player) {
      return { ok: false, message: `Player ${playerId} not found in room ${roomId}.` };
    }
    room.players.delete(playerId);
    if (player.socketId) {
      this.socketToRoom.delete(player.socketId);
    }
    this.io.to(room.roomId).emit(SOCKET_EVENTS.LOBBY_UPDATED, this.buildRoomDetailPayload(room));
    return { ok: true, message: `Removed ${player.name} from ${roomId}.` };
  }
}

