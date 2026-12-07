import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { Server as SocketIOServer } from 'socket.io';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import { GameMode } from '../../shared/constants.ts';
import {
  type BotMatchReadyPayload,
  canTransitionMatchmakingPhase,
  getCompatibleMapsForMode,
  isMapCompatibleWithMode,
  MatchmakingPhase,
  type MatchmakingSessionSnapshot,
  resolveMatchMapFromPreferences,
} from '../../shared/matchmaking.ts';
import { SOCKET_EVENTS } from '../../shared/protocol.ts';
import { GameServer } from '../GameServer.ts';
import { MatchmakingService } from '../MatchmakingService.ts';

function waitForEvent<T>(
  socket: ClientSocket,
  event: string,
  predicate?: (payload: T) => boolean,
  timeoutMs = 5000
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for socket event "${event}" after ${timeoutMs}ms`));
    }, timeoutMs);

    const handler = (payload: T) => {
      if (!predicate || predicate(payload)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(payload);
      }
    };

    socket.on(event, handler);
  });
}

async function connectClient(port: number): Promise<ClientSocket> {
  const socket = ioClient(`http://127.0.0.1:${port}`, {
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Client connect timeout')), 4000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
  return socket;
}

describe('Shared Matchmaking Contracts', () => {
  it('enforces strict map-mode compatibility across all 4 maps and 6 PvP modes', () => {
    const hardpointMaps = getCompatibleMapsForMode(GameMode.HARDPOINT);
    assert.deepEqual(
      hardpointMaps.map((m) => m.id),
      ['neon_foundry']
    );
    assert.equal(isMapCompatibleWithMode('cyberia_1999', GameMode.HARDPOINT), false);
    assert.equal(isMapCompatibleWithMode('cyberia_1999', GameMode.SHOTGUN_ARENA), false);
    assert.equal(isMapCompatibleWithMode('cyberia_1999', GameMode.SNIPER_ARENA), true);
    assert.equal(getCompatibleMapsForMode(GameMode.TDM).length, 4);
  });

  it('resolves authoritative map from player preferences safely', () => {
    assert.equal(
      resolveMatchMapFromPreferences(GameMode.TDM, ['dustline_outpost', 'any']).id,
      'dustline_outpost'
    );
    assert.equal(
      resolveMatchMapFromPreferences(GameMode.HARDPOINT, ['cyberia_1999', 'dustline_outpost']).id,
      'neon_foundry'
    );
    const anyResolved = resolveMatchMapFromPreferences(GameMode.SHOTGUN_ARENA, ['any', 'any']);
    assert.equal(isMapCompatibleWithMode(anyResolved.id, GameMode.SHOTGUN_ARENA), true);
  });

  it('validates legal and illegal matchmaking phase transitions', () => {
    assert.equal(
      canTransitionMatchmakingPhase(MatchmakingPhase.IDLE, MatchmakingPhase.QUEUE_REQUESTED),
      true
    );
    assert.equal(
      canTransitionMatchmakingPhase(MatchmakingPhase.SEARCHING, MatchmakingPhase.PLAYER_FOUND),
      true
    );
    assert.equal(
      canTransitionMatchmakingPhase(MatchmakingPhase.SEARCHING, MatchmakingPhase.IN_MATCH),
      false
    );
    assert.equal(
      canTransitionMatchmakingPhase(MatchmakingPhase.LOADING, MatchmakingPhase.IN_MATCH),
      true
    );
  });
});

describe('MatchmakingService + GameServer Authoritative Integration', () => {
  let httpServer: http.Server;
  let io: SocketIOServer;
  let gameServer: GameServer;
  let matchmaking: MatchmakingService;
  let port = 0;

  before(async () => {
    httpServer = http.createServer();
    io = new SocketIOServer(httpServer, {
      cors: { origin: '*' },
      transports: ['websocket'],
    });
    gameServer = new GameServer(io);
    gameServer.start();
    matchmaking = new MatchmakingService(io, gameServer, undefined, {
      queueTimeoutSec: 1,
      minPrepWindowSec: 0,
      lowPopGraceSec: 0,
      formingStageDelayMs: 60,
      balancingStageDelayMs: 60,
      allocatingStageDelayMs: 60,
      readyCountdownSec: 1,
      defaultRegionId: 'local_lan',
      defaultRegionLabel: 'TEST LAN SERVER',
    });
    matchmaking.start();

    io.on('connection', (socket) => {
      matchmaking.attachSocket(socket);
    });

    await new Promise<void>((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        port = typeof addr === 'object' && addr ? addr.port : 0;
        resolve();
      });
    });
  });

  after(async () => {
    matchmaking.stop();
    gameServer.stop();
    await new Promise<void>((resolve) => io.close(() => resolve()));
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  it('keeps a solo human in honest SEARCHING with 0 bots, fires timeout notice without bot injection, and cancels race-safely', async () => {
    const c1 = await connectClient(port);
    try {
      const searchPromise = waitForEvent<MatchmakingSessionSnapshot>(
        c1,
        SOCKET_EVENTS.MM_STATE_UPDATE,
        (s) => s.phase === MatchmakingPhase.SEARCHING
      );

      c1.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
        queueRequestId: 'qr_solo_1',
        mode: GameMode.TDM,
        mapPreference: 'any',
        regionId: 'local_lan',
        playerName: 'SoloHawk',
        weaponId: 'assault_rifle',
      });

      const searching = await searchPromise;
      assert.equal(searching.humansFound, 1);
      assert.equal(searching.roster.length, 1);
      assert.equal(searching.roster[0].displayName, 'SoloHawk');
      assert.equal(searching.roster[0].isBot, false);
      assert.equal(searching.roomId, null);

      // Conflicting duplicate queue attempt (switching modes while already queued) must be rejected
      const dupErrPromise = waitForEvent<{ code: string; message: string }>(
        c1,
        SOCKET_EVENTS.MM_ERROR
      );
      c1.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
        queueRequestId: 'qr_solo_dup',
        mode: GameMode.FFA,
        mapPreference: 'any',
        regionId: 'local_lan',
        playerName: 'SoloHawk',
        weaponId: 'assault_rifle',
      });
      const dupErr = await dupErrPromise;
      assert.equal(dupErr.code, 'DUPLICATE_QUEUE_REQUEST');

      // Wait for queueTimeoutSec (1s) -> must stay SEARCHING with queueTimeoutReached=true and ZERO bots
      const timeoutSnap = await waitForEvent<MatchmakingSessionSnapshot>(
        c1,
        SOCKET_EVENTS.MM_STATE_UPDATE,
        (s) => s.phase === MatchmakingPhase.SEARCHING && s.queueTimeoutReached === true,
        3500
      );
      assert.equal(timeoutSnap.humansFound, 1);
      assert.equal(timeoutSnap.roomId, null);

      // Cancel search cleanly
      const cancelPromise = waitForEvent<{ reason: string }>(
        c1,
        SOCKET_EVENTS.MM_QUEUE_CANCELLED
      );
      c1.emit(SOCKET_EVENTS.MM_QUEUE_CANCEL, { reason: 'user_cancelled' });
      const cancelled = await cancelPromise;
      assert.equal(cancelled.reason, 'user_cancelled');
      assert.equal(matchmaking.getQueueCountsByMode()[GameMode.TDM] || 0, 0);
    } finally {
      c1.disconnect();
    }
  });

  it('matches two real humans into balanced TDM teams, blocks LOBBY_ADD_BOT on live matchmaking rooms, and completes MM_CLIENT_LOADED', async () => {
    const c1 = await connectClient(port);
    const c2 = await connectClient(port);
    try {
      const c1LoadingPromise = waitForEvent<MatchmakingSessionSnapshot>(
        c1,
        SOCKET_EVENTS.MM_STATE_UPDATE,
        (s) => s.phase === MatchmakingPhase.LOADING,
        6000
      );
      const c2LoadingPromise = waitForEvent<MatchmakingSessionSnapshot>(
        c2,
        SOCKET_EVENTS.MM_STATE_UPDATE,
        (s) => s.phase === MatchmakingPhase.LOADING,
        6000
      );

      c1.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
        queueRequestId: 'qr_pair_1',
        mode: GameMode.TDM,
        mapPreference: 'skyport_terminal',
        regionId: 'local_lan',
        playerName: 'AlphaLead',
        weaponId: 'assault_rifle',
      });
      c2.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
        queueRequestId: 'qr_pair_2',
        mode: GameMode.TDM,
        mapPreference: 'any',
        regionId: 'local_lan',
        playerName: 'OmegaLead',
        weaponId: 'smg',
      });

      const [snap1, snap2] = await Promise.all([c1LoadingPromise, c2LoadingPromise]);
      assert.ok(snap1.matchId);
      assert.equal(snap1.matchId, snap2.matchId);
      assert.ok(snap1.roomId);
      assert.equal(snap1.roomId, snap2.roomId);
      assert.equal(snap1.assignedMapId, 'skyport_terminal');
      assert.equal(snap1.roster.length, 2);
      assert.ok(snap1.roster.every((r) => r.isBot === false));

      const teams = new Set(snap1.roster.map((r) => r.team));
      assert.deepEqual(teams, new Set(['alpha', 'omega']));

      // Both clients finish loading and join the live room
      const c1InMatchPromise = waitForEvent<MatchmakingSessionSnapshot>(
        c1,
        SOCKET_EVENTS.MM_STATE_UPDATE,
        (s) => s.phase === MatchmakingPhase.IN_MATCH,
        4000
      );
      const c2InMatchPromise = waitForEvent<MatchmakingSessionSnapshot>(
        c2,
        SOCKET_EVENTS.MM_STATE_UPDATE,
        (s) => s.phase === MatchmakingPhase.IN_MATCH,
        4000
      );

      c1.emit(SOCKET_EVENTS.MM_CLIENT_LOADED, { matchId: snap1.matchId });
      c2.emit(SOCKET_EVENTS.MM_CLIENT_LOADED, { matchId: snap2.matchId });
      await Promise.all([c1InMatchPromise, c2InMatchPromise]);

      // Attempt to inject a bot into the live matchmaking room -> MUST BE REJECTED
      const botRejectPromise = waitForEvent<{ code: string; message: string }>(
        c1,
        SOCKET_EVENTS.SERVER_ERROR,
        (err) => err.code === 'LIVE_MATCH_NO_BOTS'
      );
      c1.emit(SOCKET_EVENTS.LOBBY_ADD_BOT, { difficulty: 'hard' });
      const rejected = await botRejectPromise;
      assert.equal(rejected.code, 'LIVE_MATCH_NO_BOTS');
    } finally {
      c1.disconnect();
      c2.disconnect();
    }
  });

  it('preserves party members on the same team in TDM when matched against another human', async () => {
    const p1 = await connectClient(port);
    const p2 = await connectClient(port);
    const solo = await connectClient(port);
    try {
      // Create private party room for p1 and p2
      const roomCreatedPromise = waitForEvent<{ roomId: string }>(
        p1,
        SOCKET_EVENTS.LOBBY_UPDATED
      );
      p1.emit(SOCKET_EVENTS.LOBBY_CREATE, {
        name: 'SquadAlpha',
        mode: GameMode.TDM,
        mapId: 'neon_foundry',
        playerName: 'PartyHost',
        weaponId: 'assault_rifle',
        isPrivate: true,
      });
      const partyLobby = await roomCreatedPromise;

      const p2JoinedPromise = waitForEvent<{ players: Array<{ id: string }> }>(
        p2,
        SOCKET_EVENTS.LOBBY_UPDATED,
        (l) => l.players.length === 2
      );
      p2.emit(SOCKET_EVENTS.LOBBY_JOIN, {
        roomId: partyLobby.roomId,
        playerName: 'PartyMate',
        weaponId: 'smg',
      });
      await p2JoinedPromise;

      // Queue party + solo human together
      const teamsPromise = waitForEvent<{
        matchId: string;
        roster: Array<{ socketId: string; team: string; partyId: string | null }>;
      }>(p1, SOCKET_EVENTS.MM_TEAMS_ASSIGNED, undefined, 6000);

      p1.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
        queueRequestId: 'qr_party_1',
        mode: GameMode.TDM,
        mapPreference: 'neon_foundry',
        regionId: 'local_lan',
        partyRoomId: partyLobby.roomId,
        playerName: 'PartyHost',
        weaponId: 'assault_rifle',
      });
      solo.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
        queueRequestId: 'qr_solo_vs_party',
        mode: GameMode.TDM,
        mapPreference: 'neon_foundry',
        regionId: 'local_lan',
        playerName: 'SoloChallenger',
        weaponId: 'assault_rifle',
      });

      const assigned = await teamsPromise;
      const hostEntry = assigned.roster.find((r) => r.socketId === p1.id);
      const mateEntry = assigned.roster.find((r) => r.socketId === p2.id);
      const soloEntry = assigned.roster.find((r) => r.socketId === solo.id);
      assert.ok(hostEntry && mateEntry && soloEntry);
      assert.equal(hostEntry.team, mateEntry.team, 'Party members must never be split');
      assert.notEqual(soloEntry.team, hostEntry.team, 'Solo opponent should face the party');
    } finally {
      p1.disconnect();
      p2.disconnect();
      solo.disconnect();
    }
  });

  it('recovers cleanly when a player disconnects mid-formation and returns survivor to SEARCHING', async () => {
    const c1 = await connectClient(port);
    const c2 = await connectClient(port);
    try {
      const foundPromise = waitForEvent<MatchmakingSessionSnapshot>(
        c1,
        SOCKET_EVENTS.MM_STATE_UPDATE,
        (s) =>
          s.phase === MatchmakingPhase.PLAYER_FOUND ||
          s.phase === MatchmakingPhase.MATCH_FORMING,
        4000
      );

      c1.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
        queueRequestId: 'qr_drop_1',
        mode: GameMode.FFA,
        mapPreference: 'any',
        regionId: 'local_lan',
        playerName: 'SurvivorOne',
        weaponId: 'assault_rifle',
      });
      c2.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
        queueRequestId: 'qr_drop_2',
        mode: GameMode.FFA,
        mapPreference: 'any',
        regionId: 'local_lan',
        playerName: 'DropperTwo',
        weaponId: 'assault_rifle',
      });

      await foundPromise;

      const returnToSearchPromise = waitForEvent<MatchmakingSessionSnapshot>(
        c1,
        SOCKET_EVENTS.MM_STATE_UPDATE,
        (s) => s.phase === MatchmakingPhase.SEARCHING && s.humansFound === 1,
        4000
      );

      // c2 drops abruptly during formation
      c2.disconnect();

      const recovered = await returnToSearchPromise;
      assert.equal(recovered.phase, MatchmakingPhase.SEARCHING);
      assert.equal(recovered.roomId, null);

      c1.emit(SOCKET_EVENTS.MM_QUEUE_CANCEL, { reason: 'test_cleanup' });
    } finally {
      c1.disconnect();
      c2.disconnect();
    }
  });

  it('launches isolated Dedicated Bot Mode matches with configured difficulty, count, and team arrangement without affecting live queues', async () => {
    const c1 = await connectClient(port);
    try {
      const botReadyPromise = waitForEvent<BotMatchReadyPayload>(
        c1,
        SOCKET_EVENTS.BOT_MATCH_READY,
        undefined,
        5000
      );

      c1.emit(SOCKET_EVENTS.BOT_MATCH_LAUNCH, {
        mode: GameMode.TDM,
        mapId: 'dustline_outpost',
        botCount: 3,
        botDifficulty: 'hard',
        teamArrangement: 'solo_vs_bots',
        playerName: 'BotTester',
        weaponId: 'assault_rifle',
      });

      const ready = await botReadyPromise;
      assert.ok(ready.roomId.startsWith('BOT-'));
      assert.equal(ready.mapId, 'dustline_outpost');
      assert.equal(ready.botCount, 3);
      assert.equal(ready.botDifficulty, 'hard');
      assert.equal(ready.teamArrangement, 'solo_vs_bots');
      assert.equal(ready.roster.length, 4);

      const humans = ready.roster.filter((p) => !p.isBot);
      const bots = ready.roster.filter((p) => p.isBot);
      assert.equal(humans.length, 1);
      assert.equal(bots.length, 3);
      assert.equal(humans[0].team, 'alpha');
      assert.ok(bots.every((b) => b.team === 'omega'));

      // Live matchmaking queues must remain untouched (zero bots leaked)
      const liveCounts = matchmaking.getQueueCountsByMode();
      assert.equal(liveCounts[GameMode.TDM] || 0, 0);
    } finally {
      c1.disconnect();
    }
  });
});
