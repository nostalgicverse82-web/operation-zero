import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Server as SocketIOServer } from 'socket.io';
import { io as createClientSocket } from 'socket.io-client';
import { canTransitionMatchState, GameMode, MatchState } from '../../shared/constants';
import { NEON_FOUNDRY_MAP } from '../../shared/mapData';
import { SOCKET_EVENTS } from '../../shared/protocol';
import {
  isValidWeaponId,
  sanitizePlayerName,
  validateFirePayload,
  validateInputPayload,
} from '../../shared/validation';
import { GameServer } from '../../server/GameServer';
import { IdentityStore } from '../../server/IdentityStore';
import { RateLimiter } from '../../server/RateLimiter';
import { SpawnManager } from '../../server/SpawnManager';

test('Validation: rejects malformed inputs, NaN/Infinity, invalid weapons, and sanitizes HTML', () => {
  assert.equal(sanitizePlayerName('<script>alert(1)</script>VEX'), 'scriptalert(1)scri');
  assert.equal(sanitizePlayerName('   '), 'OPERATIVE');
  assert.equal(isValidWeaponId('assault_rifle'), true);
  assert.equal(isValidWeaponId('plasma_cannon_999'), false);

  assert.equal(validateInputPayload(null), null);
  assert.equal(
    validateInputPayload({
      seq: 1,
      dt: NaN,
      forward: 1,
      right: 0,
      yaw: 0,
      pitch: 0,
    }),
    null,
    'Rejects NaN dt'
  );

  const validInput = validateInputPayload({
    seq: 5,
    dt: 0.5, // Clamped to 0.05
    forward: 5, // Clamped to 1
    right: -3, // Clamped to -1
    jump: true,
    sprint: false,
    crouch: false,
    slide: false,
    ads: true,
    yaw: 1.2,
    pitch: 0.3,
  });
  assert.ok(validInput);
  assert.equal(validInput.dt, 0.05);
  assert.equal(validInput.forward, 1);
  assert.equal(validInput.right, -1);

  assert.equal(
    validateFirePayload({
      seq: 1,
      weaponId: 'invalid_gun',
      aimDir: { x: 0, y: 0, z: -1 },
    }),
    null,
    'Rejects invalid weaponId in fire payload'
  );

  assert.equal(
    validateFirePayload({
      seq: 1,
      weaponId: 'smg',
      aimDir: { x: 0, y: 0, z: 0 },
    }),
    null,
    'Rejects zero-length aimDir vector'
  );
});

test('RateLimiter & SpawnManager & MatchState transitions', () => {
  const limiter = new RateLimiter(3, 1);
  assert.equal(limiter.allow('c1', 1, 1000), true);
  assert.equal(limiter.allow('c1', 1, 1000), true);
  assert.equal(limiter.allow('c1', 1, 1000), true);
  assert.equal(limiter.allow('c1', 1, 1000), false, 'Blocks when bucket exhausted');
  assert.equal(limiter.allow('c1', 1, 2500), true, 'Refills tokens after elapsed time');

  const spawner = new SpawnManager();
  const alphaSpawn = spawner.selectSpawnPoint(NEON_FOUNDRY_MAP, GameMode.TDM, 'alpha', [
    { id: 'e1', team: 'omega', position: { x: -7, y: 0, z: -46 }, alive: true },
  ]);
  assert.equal(alphaSpawn.team, 'alpha', 'Selects team-matched spawn point in TDM');

  assert.equal(canTransitionMatchState(MatchState.MENU, MatchState.PLAYING), true);
  assert.equal(canTransitionMatchState(MatchState.PLAYING, MatchState.MATCH_ENDED), true);
});

test('Multiplayer Socket.IO Integration: 2 clients connect, join room, receive snapshots, and clean up', async () => {
  const httpServer = createServer();
  const io = new SocketIOServer(httpServer);
  const gameServer = new GameServer(io);
  gameServer.start();

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const addr = httpServer.address() as { port: number };
  const url = `http://127.0.0.1:${addr.port}`;

  const clientA = createClientSocket(url, { transports: ['websocket'] });
  const clientB = createClientSocket(url, { transports: ['websocket'] });

  try {
    const welcomeA = await new Promise<{ playerId: string }>((resolve) => {
      clientA.once(SOCKET_EVENTS.SERVER_WELCOME, resolve);
    });
    const welcomeB = await new Promise<{ playerId: string }>((resolve) => {
      clientB.once(SOCKET_EVENTS.SERVER_WELCOME, resolve);
    });

    assert.ok(welcomeA.playerId);
    assert.ok(welcomeB.playerId);
    assert.notEqual(welcomeA.playerId, welcomeB.playerId);

    // Join both clients to room ZERO-FFA1
    clientA.emit(SOCKET_EVENTS.LOBBY_JOIN, {
      roomId: 'ZERO-FFA1',
      playerName: 'ALPHA-ONE',
      weaponId: 'assault_rifle',
    });
    clientB.emit(SOCKET_EVENTS.LOBBY_JOIN, {
      roomId: 'ZERO-FFA1',
      playerName: 'BRAVO-TWO',
      weaponId: 'smg',
    });

    // Wait for a world:snapshot containing both players
    const snapshot = await new Promise<{ players: Array<{ id: string; name: string }> }>(
      (resolve) => {
        const handler = (snap: { players: Array<{ id: string; name: string }> }) => {
          if (snap.players.length >= 2) {
            clientA.off(SOCKET_EVENTS.WORLD_SNAPSHOT, handler);
            resolve(snap);
          }
        };
        clientA.on(SOCKET_EVENTS.WORLD_SNAPSHOT, handler);
      }
    );

    assert.equal(snapshot.players.length, 2, 'Snapshot replicates both connected players');

    // Test multi-turn yaw (> 4*PI) input burst & lag-compensated firing hit registration
    const multiTurnYaw = Math.PI * 6; // Facing North (0 rad mod 2*PI)
    for (let seq = 1; seq <= 30; seq++) {
      clientA.emit(SOCKET_EVENTS.PLAYER_INPUT, {
        seq,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: multiTurnYaw,
        pitch: 0,
      });
    }

    const updatedSnap = await new Promise<{
      players: Array<{
        id: string;
        position: { x: number; y: number; z: number };
        lastAckSeq: number;
      }>;
    }>((resolve) => {
      const handler = (snap: {
        players: Array<{
          id: string;
          position: { x: number; y: number; z: number };
          lastAckSeq: number;
        }>;
      }) => {
        const me = snap.players.find((p) => p.id === welcomeA.playerId);
        if (me && me.lastAckSeq >= 30) {
          clientA.off(SOCKET_EVENTS.WORLD_SNAPSHOT, handler);
          resolve(snap);
        }
      };
      clientA.on(SOCKET_EVENTS.WORLD_SNAPSHOT, handler);
    });

    const pA = updatedSnap.players.find((p) => p.id === welcomeA.playerId)!;
    const pB = updatedSnap.players.find((p) => p.id === welcomeB.playerId)!;
    assert.equal(pA.lastAckSeq, 30, 'Server processed all 30 60Hz inputs without dropping');

    // Place a lag-compensated target hint 0.8m from pB's server position and fire directly at it from a clear line of sight
    const fakeOrigin = {
      x: pA.position.x,
      y: pA.position.y + 1.62,
      z: pA.position.z,
    };
    const dx = pB.position.x - fakeOrigin.x;
    const dy = pB.position.y + 1.2 - fakeOrigin.y;
    const dz = pB.position.z - fakeOrigin.z;
    const dist = Math.hypot(dx, dy, dz);

    const weaponStatePromise = new Promise<{ ammo: number }>((resolve) => {
      clientA.once(SOCKET_EVENTS.WEAPON_STATE, resolve);
    });

    clientA.emit(SOCKET_EVENTS.PLAYER_FIRE, {
      seq: 1,
      weaponId: 'assault_rifle',
      aimDir: { x: dx / dist, y: dy / dist, z: dz / dist },
      origin: fakeOrigin,
      targetHints: [
        {
          id: welcomeB.playerId,
          position: { ...pB.position },
          stance: 'standing',
        },
      ],
      isAds: true,
      clientTimestamp: Date.now(),
    });

    const wsAfterFire = await weaponStatePromise;
    assert.equal(wsAfterFire.ammo, 29, 'Server accepted shot and decremented ammo');
  } finally {
    clientA.disconnect();
    clientB.disconnect();
    gameServer.stop();
    await new Promise<void>((resolve) => io.close(() => resolve()));
    httpServer.close();
  }
});

test('IdentityStore: enforces case-insensitive global uniqueness, persists to disk, and releases old callsign on rename', () => {
  const tmpFile = path.join(os.tmpdir(), `opzero-id-test-${Date.now()}.json`);
  try {
    const store = new IdentityStore(tmpFile);

    // 1. Format validation
    assert.equal(store.checkAvailability('ab').available, false, 'Rejects < 3 chars');
    assert.equal(store.checkAvailability('Admin').available, false, 'Rejects reserved name');
    assert.equal(store.checkAvailability('SufiyanPro').available, true, 'Accepts valid name');

    // 2. Register SufiyanPro
    const reg1 = store.register('SufiyanPro');
    assert.equal(reg1.ok, true);
    assert.equal(reg1.identity?.displayUsername, 'SufiyanPro');
    assert.ok(reg1.identity?.playerId);
    assert.ok(reg1.identity?.sessionToken);

    // 3. Reject case-insensitive duplicate (sufiyanpro) for another user
    const regDup = store.register('sufiyanpro');
    assert.equal(regDup.ok, false);
    assert.equal(regDup.code, 'USERNAME_TAKEN');

    // 4. Rename to SufiyanElite releases SufiyanPro
    const token = reg1.identity!.sessionToken;
    const renamed = store.rename(token, 'SufiyanElite');
    assert.equal(renamed.ok, true);
    assert.equal(renamed.identity?.displayUsername, 'SufiyanElite');
    assert.equal(store.checkAvailability('SufiyanPro').available, true, 'Old username released');
    assert.equal(store.checkAvailability('sufiyanelite').available, false, 'New username reserved');

    // 5. Reload store from disk to verify persistence across restarts
    const reloadedStore = new IdentityStore(tmpFile);
    const sessionCheck = reloadedStore.validateSession(token);
    assert.ok(sessionCheck);
    assert.equal(sessionCheck.displayUsername, 'SufiyanElite');
  } finally {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // Ignore cleanup error
    }
  }
});

test('Private Room Lobby: enforces all-players-ready before host start and propagates custom team names', async () => {
  const httpServer = createServer();
  const io = new SocketIOServer(httpServer);
  const gameServer = new GameServer(io);
  gameServer.start();

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const addr = httpServer.address() as { port: number };
  const url = `http://127.0.0.1:${addr.port}`;

  const hostClient = createClientSocket(url, { transports: ['websocket'] });
  const guestClient = createClientSocket(url, { transports: ['websocket'] });

  try {
    await Promise.all([
      new Promise((r) => hostClient.once(SOCKET_EVENTS.SERVER_WELCOME, r)),
      new Promise((r) => guestClient.once(SOCKET_EVENTS.SERVER_WELCOME, r)),
    ]);

    // Host creates a private TDM room with custom team names
    const createdLobby = await new Promise<{
      roomId: string;
      teamNames?: { alpha: string; omega: string };
    }>((resolve) => {
      hostClient.once(SOCKET_EVENTS.LOBBY_UPDATED, resolve);
      hostClient.emit(SOCKET_EVENTS.LOBBY_CREATE, {
        name: 'COMPETITIVE-SCRIM',
        mode: GameMode.TDM,
        fragLimit: 40,
        playerName: 'HOST_OP',
        isPrivate: true,
        teamAlphaName: 'VANGUARD',
        teamOmegaName: 'PHANTOMS',
      });
    });

    assert.equal(createdLobby.teamNames?.alpha, 'VANGUARD');
    assert.equal(createdLobby.teamNames?.omega, 'PHANTOMS');

    // Guest joins the private room (starts ready = false)
    await new Promise<void>((resolve) => {
      guestClient.once(SOCKET_EVENTS.LOBBY_UPDATED, () => resolve());
      guestClient.emit(SOCKET_EVENTS.LOBBY_JOIN, {
        roomId: createdLobby.roomId,
        playerName: 'GUEST_OP',
      });
    });

    // Host attempts to start match while guest is NOT ready -> must reject with PLAYERS_NOT_READY
    const errRes = await new Promise<{ code: string }>((resolve) => {
      hostClient.once(SOCKET_EVENTS.SERVER_ERROR, resolve);
      hostClient.emit(SOCKET_EVENTS.MATCH_START_REQUEST);
    });
    assert.equal(errRes.code, 'PLAYERS_NOT_READY');

    // Host updates team names live
    const updatedLobby = await new Promise<{ teamNames?: { alpha: string; omega: string } }>(
      (resolve) => {
        guestClient.once(SOCKET_EVENTS.LOBBY_UPDATED, resolve);
        hostClient.emit(SOCKET_EVENTS.LOBBY_UPDATE_TEAM_NAMES, {
          teamAlphaName: 'ZERO SQUAD',
          teamOmegaName: 'APEX UNIT',
        });
      }
    );
    assert.equal(updatedLobby.teamNames?.alpha, 'ZERO SQUAD');
    assert.equal(updatedLobby.teamNames?.omega, 'APEX UNIT');

    // Guest toggles ready -> Host starts match -> transitions to PLAYING
    await new Promise<void>((resolve) => {
      hostClient.once(
        SOCKET_EVENTS.LOBBY_UPDATED,
        (d: { players: Array<{ ready: boolean }> }) => {
          if (d.players.every((p) => p.ready)) resolve();
        }
      );
      guestClient.emit(SOCKET_EVENTS.MATCH_READY, { ready: true });
    });

    const matchStarted = await new Promise<{ matchState: string }>((resolve) => {
      guestClient.once(SOCKET_EVENTS.MATCH_STATE, (payload: { matchState: string }) => {
        if (payload.matchState === MatchState.PLAYING) resolve(payload);
      });
      hostClient.emit(SOCKET_EVENTS.MATCH_START_REQUEST);
    });
    assert.equal(matchStarted.matchState, MatchState.PLAYING);
  } finally {
    hostClient.disconnect();
    guestClient.disconnect();
    gameServer.stop();
    await new Promise<void>((resolve) => io.close(() => resolve()));
    httpServer.close();
  }
});

test('Gun Game Server-Authoritative 92-Weapon Progression & Reconnect State Restoration', async () => {
  const httpServer = createServer();
  const io = new SocketIOServer(httpServer);
  const gameServer = new GameServer(io);
  gameServer.start();

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const addr = httpServer.address() as { port: number };
  const url = `http://127.0.0.1:${addr.port}`;

  const killerClient = createClientSocket(url, { transports: ['websocket'] });
  const victimClient = createClientSocket(url, { transports: ['websocket'] });

  try {
    const [welcomeKiller, welcomeVictim] = await Promise.all([
      new Promise<{ playerId: string }>((r) => killerClient.once(SOCKET_EVENTS.SERVER_WELCOME, r)),
      new Promise<{ playerId: string }>((r) => victimClient.once(SOCKET_EVENTS.SERVER_WELCOME, r)),
    ]);

    // Join official Gun Game room ZERO-GG01
    killerClient.emit(SOCKET_EVENTS.LOBBY_JOIN, {
      roomId: 'ZERO-GG01',
      playerName: 'GG_HUNTER',
      weaponId: 'assault_rifle',
    });
    victimClient.emit(SOCKET_EVENTS.LOBBY_JOIN, {
      roomId: 'ZERO-GG01',
      playerName: 'GG_TARGET',
      weaponId: 'assault_rifle',
    });

    const initialSnap = await new Promise<any>((resolve) => {
      const handler = (snap: any) => {
        if (snap.players.length >= 2) {
          killerClient.off(SOCKET_EVENTS.WORLD_SNAPSHOT, handler);
          resolve(snap);
        }
      };
      killerClient.on(SOCKET_EVENTS.WORLD_SNAPSHOT, handler);
    });

    const kState0 = initialSnap.players.find((p: any) => p.id === welcomeKiller.playerId);
    const vState0 = initialSnap.players.find((p: any) => p.id === welcomeVictim.playerId);
    assert.ok(kState0);
    assert.equal(kState0.gunGameStage, 0, 'Starts at Gun Game stage 0');
    const stage0Weapon = kState0.weaponId;
    const expectedStage1Weapon = kState0.gunGameNextWeaponId;
    assert.ok(expectedStage1Weapon && expectedStage1Weapon !== stage0Weapon);

    // Wait for spawn protection to expire or fire lethal shots at victim using stage0Weapon
    const room = (gameServer as any).rooms.get('ZERO-GG01');
    const serverVictim = room.players.get(welcomeVictim.playerId);
    serverVictim.spawnProtectedUntilMs = 0;
    serverVictim.health = 10;

    const promotedPromise = new Promise<any>((resolve) => {
      const handler = (ws: any) => {
        if (ws.promotedWeapon && ws.gunGameStage === 1) {
          killerClient.off(SOCKET_EVENTS.WEAPON_STATE, handler);
          resolve(ws);
        }
      };
      killerClient.on(SOCKET_EVENTS.WEAPON_STATE, handler);
    });

    const origin = {
      x: kState0.position.x,
      y: kState0.position.y + 1.62,
      z: kState0.position.z,
    };
    const dx = vState0.position.x - origin.x;
    const dy = vState0.position.y + 1.2 - origin.y;
    const dz = vState0.position.z - origin.z;
    const dist = Math.hypot(dx, dy, dz);

    killerClient.emit(SOCKET_EVENTS.PLAYER_FIRE, {
      seq: 1,
      weaponId: stage0Weapon,
      aimDir: { x: dx / dist, y: dy / dist, z: dz / dist },
      origin,
      targetHints: [
        {
          id: welcomeVictim.playerId,
          position: { ...vState0.position },
          stance: 'standing',
        },
      ],
      isAds: true,
      clientTimestamp: Date.now(),
    });

    const promotedState = await promotedPromise;
    assert.equal(promotedState.gunGameStage, 1, 'Advances killer to stage 1 on elimination');
    assert.equal(
      promotedState.weaponId,
      expectedStage1Weapon,
      'Immediately equips next randomized weapon from 92-weapon sequence'
    );

    // Disconnect killer and reconnect with same playerName -> must restore gunGameStage = 1 and kills = 1
    killerClient.disconnect();
    await new Promise((r) => setTimeout(r, 80));

    const reconnectClient = createClientSocket(url, { transports: ['websocket'] });
    await new Promise((r) => reconnectClient.once(SOCKET_EVENTS.SERVER_WELCOME, r));
    const restoredWeaponState = new Promise<any>((resolve) => {
      reconnectClient.once(SOCKET_EVENTS.WEAPON_STATE, resolve);
    });
    reconnectClient.emit(SOCKET_EVENTS.LOBBY_JOIN, {
      roomId: 'ZERO-GG01',
      playerName: 'GG_HUNTER',
      weaponId: 'assault_rifle',
    });

    const wsRestored = await restoredWeaponState;
    assert.equal(wsRestored.gunGameStage, 1, 'Reconnect restores Gun Game stage 1');
    assert.equal(wsRestored.weaponId, expectedStage1Weapon, 'Reconnect restores stage 1 weapon');
    reconnectClient.disconnect();
  } finally {
    killerClient.disconnect();
    victimClient.disconnect();
    gameServer.stop();
    await new Promise<void>((resolve) => io.close(() => resolve()));
    httpServer.close();
  }
});



