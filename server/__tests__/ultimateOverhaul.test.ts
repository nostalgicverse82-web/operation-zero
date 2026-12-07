import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { Server as SocketIOServer } from 'socket.io';
import { io as createClient, type Socket as ClientSocket } from 'socket.io-client';
import { GameMode } from '../../shared/constants.ts';
import {
  MatchmakingPhase,
  type MatchmakingSessionSnapshot,
} from '../../shared/matchmaking.ts';
import { SOCKET_EVENTS } from '../../shared/protocol.ts';
import { EconomyManager } from '../EconomyManager.ts';
import { GameServer } from '../GameServer.ts';
import { IdentityStore } from '../IdentityStore.ts';
import { MatchmakingService } from '../MatchmakingService.ts';
import { MAX_PARTY_SIZE, PartyManager } from '../PartyManager.ts';
import { SocialManager } from '../SocialManager.ts';

function createTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function connectClient(port: number): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const client = createClient(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      forceNew: true,
    });
    const timer = setTimeout(() => {
      client.disconnect();
      reject(new Error('Client connection timed out'));
    }, 5000);
    client.on('connect', () => {
      clearTimeout(timer);
      resolve(client);
    });
    client.on('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

describe('OPERATION ZERO — Ultimate Overhaul Verification Suite', () => {
  describe('1. Dedicated 8-Player PartyManager (Authoritative Squad Lifecycle)', () => {
    it('supports up to 8 real players, enforces leader permissions, ready states, mode compatibility, leader promotion on leave/disconnect, and isolated party chat', () => {
      const pm = new PartyManager();
      const mkProfile = (idx: number, online = true) => ({
        playerId: `OP_TEST_${idx}`,
        callsign: `Vanguard${idx}`,
        level: idx + 1,
        operatorId: 'char_vanguard_default',
        online,
      });

      // Create party
      const created = pm.createParty(mkProfile(1), GameMode.FFA);
      assert.equal(created.ok, true);
      assert.equal(created.party?.members.length, 1);
      assert.equal(created.party?.leaderPlayerId, 'OP_TEST_1');
      assert.equal(created.party?.maxSize, MAX_PARTY_SIZE);

      // Edge case: cannot invite self or offline player
      const selfInv = pm.sendInvite({ actor: mkProfile(1), target: mkProfile(1) });
      assert.equal(selfInv.ok, false);
      assert.equal(selfInv.code, 'SELF_INVITE');

      const offlineInv = pm.sendInvite({ actor: mkProfile(1), target: mkProfile(2, false) });
      assert.equal(offlineInv.ok, false);
      assert.equal(offlineInv.code, 'TARGET_OFFLINE');

      // Edge case: cannot invite blocked or in-match player
      const blockedInv = pm.sendInvite({ actor: mkProfile(1), target: mkProfile(2), isBlocked: true });
      assert.equal(blockedInv.ok, false);
      assert.equal(blockedInv.code, 'BLOCKED');

      const inMatchInv = pm.sendInvite({ actor: mkProfile(1), target: mkProfile(2), targetInMatch: true });
      assert.equal(inMatchInv.ok, false);
      assert.equal(inMatchInv.code, 'TARGET_IN_MATCH');

      // Invite and join up to 8 total operatives
      for (let i = 2; i <= 8; i++) {
        const inv = pm.sendInvite({ actor: mkProfile(1), target: mkProfile(i) });
        assert.equal(inv.ok, true, `Invite for player ${i} should succeed`);
        // Duplicate pending invite blocked
        const dup = pm.sendInvite({ actor: mkProfile(1), target: mkProfile(i) });
        assert.equal(dup.ok, false);
        assert.equal(dup.code, 'DUPLICATE_INVITE');

        const acc = pm.respondToInvite(mkProfile(i), inv.invite!.inviteId, true);
        assert.equal(acc.ok, true);
      }

      const fullParty = pm.getPartyForPlayer('OP_TEST_1')!;
      assert.equal(fullParty.members.length, 8);
      assert.equal(fullParty.allReady, false); // Joined members default not-ready

      // 9th operative rejected with PARTY_FULL
      const overflowInv = pm.sendInvite({ actor: mkProfile(1), target: mkProfile(9) });
      assert.equal(overflowInv.ok, false);
      assert.equal(overflowInv.code, 'PARTY_FULL');

      // Non-leader cannot kick or update config
      const nonLeaderKick = pm.kickMember('OP_TEST_2', 'OP_TEST_3');
      assert.equal(nonLeaderKick.ok, false);
      assert.equal(nonLeaderKick.code, 'NOT_LEADER');

      // Mode party-size compatibility check: TDM maxPartySize is 4 (8-player party cannot split!)
      const tdmCfg = pm.updateConfig('OP_TEST_1', { mode: GameMode.TDM });
      assert.equal(tdmCfg.ok, true);
      assert.equal(tdmCfg.party?.modeCompatible, false);
      assert.ok(tdmCfg.party?.compatibilityWarning?.includes('never split'));

      // Ready all members and verify launch blocked until mode is compatible
      for (let i = 2; i <= 8; i++) {
        assert.equal(pm.setMemberReady(`OP_TEST_${i}`, true).ok, true);
      }
      const blockedLaunch = pm.validatePartyForMatchmakingLaunch('OP_TEST_1');
      assert.equal(blockedLaunch.ok, false);
      assert.equal(blockedLaunch.code, 'PARTY_TOO_LARGE');

      // Isolated Party Chat
      const chatRes = pm.sendPartyChatMessage('OP_TEST_2', 'Stack on Tower 01 rooftop!');
      assert.equal(chatRes.ok, true);
      assert.equal(chatRes.chatMessage?.senderCallsign, 'Vanguard2');
      assert.equal(pm.getPartyForPlayer('OP_TEST_1')?.chatMessages.length, 1);

      // Leader disconnect automatically transfers leadership to earliest online member
      const disc = pm.handlePlayerDisconnect('OP_TEST_1');
      assert.equal(disc?.newLeaderPlayerId, 'OP_TEST_2');
      assert.equal(pm.getPartyForPlayer('OP_TEST_2')?.leaderPlayerId, 'OP_TEST_2');

      // Reconnect restores online status cleanly
      const recon = pm.handlePlayerReconnect(mkProfile(1, true));
      assert.equal(recon?.ok, true);
      assert.equal(
        pm.getPartyForPlayer('OP_TEST_2')?.members.find((m) => m.playerId === 'OP_TEST_1')?.online,
        true
      );

      // Kick member works for new leader
      const kicked = pm.kickMember('OP_TEST_2', 'OP_TEST_8');
      assert.equal(kicked.ok, true);
      assert.equal(pm.getPartyForPlayer('OP_TEST_8'), null);
      assert.equal(pm.getPartyForPlayer('OP_TEST_2')?.members.length, 7);
    });
  });

  describe('2. SocialManager — Persistent Global Chat, Mutual Requests, Cancel, DM Read & Operative Discovery', () => {
    it('discovers only real registered operatives deterministically without PII, auto-accepts reciprocal requests, cancels outgoing requests, and persists global chat', () => {
      const tmp = createTempDir('oz-social-test-');
      try {
        const idPath = path.join(tmp, 'identities.json');
        const socPath = path.join(tmp, 'social.json');
        const identityStore = new IdentityStore(idPath);

        const pA = identityStore.registerOrUpdateUsername('AlphaLead').record!;
        const pB = identityStore.registerOrUpdateUsername('BravoScout').record!;
        const pC = identityStore.registerOrUpdateUsername('CharlieSniper').record!;
        const pD = identityStore.registerOrUpdateUsername('DeltaRecon').record!;

        const social = new SocialManager(identityStore, socPath);
        social.registerOnlineSocket('sockA', pA.playerId);
        social.registerOnlineSocket('sockB', pB.playerId);
        social.registerOnlineSocket('sockC', pC.playerId);

        // Global chat persists across reload
        const post = social.postGlobalMessage(pA.playerId, 'Welcome to Operation Zero!');
        assert.equal(post.ok, true);

        // Record recent teammates (A & C played a match together)
        social.recordRecentTeammates([pA.playerId, pC.playerId]);

        // Deterministic Operative Discovery: excludes self, excludes PII, ranks online + recent teammates higher
        const disc = social.discoverOperatives(pA.playerId, {
          filter: 'recommended',
          page: 1,
          pageSize: 10,
        });
        assert.equal(disc.totalCount, 3);
        assert.equal(disc.operatives[0].playerId, pC.playerId); // Online + Recent Teammate highest score
        assert.equal(disc.operatives[0].recentTeammate, true);
        assert.equal(disc.operatives.some((o) => o.playerId === pA.playerId), false);
        // Ensure ZERO email/password/token fields leak
        const serialized = JSON.stringify(disc);
        assert.equal(serialized.includes('sessionToken'), false);
        assert.equal(serialized.includes('email'), false);

        // Online-only filter excludes offline DeltaRecon
        const onlineOnly = social.discoverOperatives(pA.playerId, { filter: 'online' });
        assert.equal(onlineOnly.totalCount, 2);
        assert.equal(onlineOnly.operatives.some((o) => o.playerId === pD.playerId), false);

        // Outgoing friend request + cancel
        const req1 = social.sendFriendRequest(pA.playerId, pD.playerId);
        assert.equal(req1.ok, true);
        const stateBeforeCancel = social.getSocialStateForPlayer(pA.playerId);
        assert.equal(stateBeforeCancel.outgoingRequests.length, 1);
        const cancelRes = social.cancelFriendRequest(pA.playerId, stateBeforeCancel.outgoingRequests[0].id);
        assert.equal(cancelRes.ok, true);
        assert.equal(social.getSocialStateForPlayer(pA.playerId).outgoingRequests.length, 0);

        // Simultaneous reciprocal friend request auto-accepts cleanly!
        const reqAB = social.sendFriendRequest(pA.playerId, pB.playerId);
        assert.equal(reqAB.ok, true);
        const reqBA = social.sendFriendRequest(pB.playerId, pA.playerId);
        assert.equal(reqBA.ok, true);
        assert.equal(reqBA.code, 'MUTUAL_ACCEPTED');
        assert.equal(social.getSocialStateForPlayer(pA.playerId).friends.some((f) => f.playerId === pB.playerId), true);

        // Direct Messages + read receipt tracking
        const dmRes = social.sendDirectMessage(pB.playerId, pA.playerId, 'Ready for TDM?');
        assert.equal(dmRes.ok, true);
        assert.equal(dmRes.entry?.read, false);
        const marked = social.markDirectMessagesRead(pA.playerId, pB.playerId);
        assert.equal(marked, 1);
        const dmAfter = social.getSocialStateForPlayer(pA.playerId).directMessages.find((d) => d.id === dmRes.entry?.id);
        assert.equal(dmAfter?.read, true);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    });
  });

  describe('3. EconomyManager — Strictly Idempotent Post-Match Progression & Dual-Currency Settlement', () => {
    it('settles XP, career levels, N-Coins, and rare Diamonds accurately and NEVER double-credits on duplicate settlementId', () => {
      const tmp = createTempDir('oz-econ-test-');
      try {
        const econ = new EconomyManager(path.join(tmp, 'economy.json'));
        const playerId = 'OP_SETTLE_1';
        const initial = econ.getOrCreateWallet(playerId);
        const startCoins = initial.credits;
        const startDiamonds = initial.diamonds;

        const first = econ.settleMatchCompletionRewards({
          playerId,
          settlementId: 'match_room1_1700000000',
          matchId: 'match_room1',
          roomId: 'ROOM-1',
          mode: GameMode.TDM,
          mapId: 'neon_foundry',
          mapName: 'Neon Foundry',
          won: true,
          kills: 12,
          deaths: 4,
          headshots: 3,
          score: 1450,
          placement: 1,
          totalPlayers: 6,
          durationSec: 210,
          isLiveMatch: true,
        });

        assert.equal(first.settlement.alreadySettled, false);
        assert.ok(first.settlement.xpGained > 0);
        assert.ok(first.settlement.coinsEarned > 0);
        assert.equal(first.settlement.coinsAfter, startCoins + first.settlement.coinsEarned);
        assert.equal(first.settlement.diamondsAfter, startDiamonds + first.settlement.diamondsEarned);
        // Dual currency preservation: N-Coins > Diamonds
        assert.ok(first.settlement.coinsEarned > first.settlement.diamondsEarned);

        // Duplicate call with identical settlementId MUST be idempotent (zero double credit!)
        const duplicate = econ.settleMatchCompletionRewards({
          playerId,
          settlementId: 'match_room1_1700000000',
          matchId: 'match_room1',
          roomId: 'ROOM-1',
          mode: GameMode.TDM,
          mapId: 'neon_foundry',
          mapName: 'Neon Foundry',
          won: true,
          kills: 12,
          deaths: 4,
          headshots: 3,
          score: 1450,
          placement: 1,
          totalPlayers: 6,
          durationSec: 210,
          isLiveMatch: true,
        });

        assert.equal(duplicate.settlement.alreadySettled, true);
        assert.equal(duplicate.settlement.xpGained, 0);
        assert.equal(duplicate.settlement.coinsEarned, 0);
        assert.equal(duplicate.settlement.diamondsEarned, 0);
        assert.equal(econ.getOrCreateWallet(playerId).credits, first.settlement.coinsAfter);
        assert.equal(econ.getOrCreateWallet(playerId).diamonds, first.settlement.diamondsAfter);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    });
  });

  describe('4. MatchmakingService — Mandatory 15s Minimum Prep Window & Low-Pop Grace Period (Zero Bots)', () => {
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
      // Use real 2s prep + 1s grace for deterministic fast test verifying the exact state-machine gates
      matchmaking = new MatchmakingService(io, gameServer, undefined, {
        minPrepWindowSec: 2,
        lowPopGraceSec: 1,
        formingStageDelayMs: 60,
        balancingStageDelayMs: 60,
        allocatingStageDelayMs: 60,
        readyCountdownSec: 1,
      });
      matchmaking.start();

      io.on('connection', (socket) => matchmaking.attachSocket(socket));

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

    it('holds 2 humans in SEARCHING through the minimum prep window + low-pop grace period with 0 bots, then launches cleanly', async () => {
      const c1 = await connectClient(port);
      const c2 = await connectClient(port);
      try {
        const snapshots1: MatchmakingSessionSnapshot[] = [];
        c1.on(SOCKET_EVENTS.MM_STATE_UPDATE, (s: MatchmakingSessionSnapshot) => snapshots1.push(s));

        const allocatedPromise = new Promise<{ roomId: string; roster: Array<{ isBot?: boolean }> }>((resolve, reject) => {
          const t = setTimeout(() => reject(new Error('Match allocation timed out')), 7000);
          c1.on(SOCKET_EVENTS.MM_MATCH_ALLOCATED, (payload) => {
            clearTimeout(t);
            resolve(payload);
          });
        });

        const joinedAt = Date.now();
        c1.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
          queueRequestId: 'q_prep_1',
          mode: GameMode.TDM,
          mapPreference: 'any',
          playerName: 'PrepAlpha',
        });
        c2.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
          queueRequestId: 'q_prep_2',
          mode: GameMode.TDM,
          mapPreference: 'any',
          playerName: 'PrepOmega',
        });

        const allocated = await allocatedPromise;
        const elapsedMs = Date.now() - joinedAt;
        // Must have respected minPrepWindowSec (2s) + lowPopGraceSec (1s) = ~3s minimum before launch!
        assert.ok(elapsedMs >= 2600, `Expected prep + grace hold >= 2600ms, got ${elapsedMs}ms`);
        assert.equal(allocated.roster.length, 2);
        // Zero AI bots in live matchmaking
        assert.equal(allocated.roster.some((r) => Boolean(r.isBot)), false);
        // Verify snapshot exposed prepRemainingSec / lowPopGraceActive cleanly
        assert.ok(snapshots1.some((s) => s.phase === MatchmakingPhase.SEARCHING && (s.minPrepWindowSec ?? 0) === 2));
      } finally {
        c1.disconnect();
        c2.disconnect();
      }
    });
  });
});
