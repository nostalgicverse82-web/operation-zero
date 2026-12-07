import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { io as createClientSocket, type Socket as ClientSocket } from 'socket.io-client';
import { GameMode } from '../../shared/constants';
import {
  areMapPreferencesDirectlyCompatible,
  getMatchmakingAlertSeverity,
  MatchmakingPhase,
  type MatchmakingProposal,
  type MatchmakingSessionSnapshot,
  scoreCrossQueueCompatibility,
} from '../../shared/matchmaking';
import { SOCKET_EVENTS, type PartyStateSnapshot } from '../../shared/protocol';
import type { WeaponId } from '../../shared/weapons';
import { GameServer } from '../../server/GameServer';
import type { IdentityStore } from '../../server/IdentityStore';
import { MatchmakingService } from '../../server/MatchmakingService';
import { PartyManager } from '../../server/PartyManager';
import {
  buildMatchmakingScenarioCatalog,
  REQUIRED_20_CATEGORIES,
  runScenarioRuleCheck,
} from './matchmakingScenarioCatalog';

interface TestHarness {
  url: string;
  io: SocketIOServer;
  gameServer: GameServer;
  partyManager: PartyManager;
  matchmakingService: MatchmakingService;
  playerToSockets: Map<string, Set<string>>;
  socketToPlayer: Map<string, { playerId: string; callsign: string; isDev: boolean }>;
  close: () => Promise<void>;
  connectPlayer: (opts: {
    playerId: string;
    callsign: string;
    isDev?: boolean;
  }) => Promise<ClientSocket>;
}

async function createMatchmakingTestHarness(opts?: {
  minPrepWindowSec?: number;
  longWaitWarningSec?: number;
  proposalDiscoverySec?: number;
  proposalExpirySec?: number;
  reconnectGraceMs?: number;
  lowPopGraceSec?: number;
}): Promise<TestHarness> {
  const httpServer = createServer();
  const io = new SocketIOServer(httpServer, { transports: ['websocket'] });
  const gameServer = new GameServer(io);
  gameServer.start();

  const partyManager = new PartyManager();
  const playerToSockets = new Map<string, Set<string>>();
  const socketToPlayer = new Map<string, { playerId: string; callsign: string; isDev: boolean }>();
  const playerMetaByToken = new Map<
    string,
    { id: string; username: string; displayName: string; isDeveloper: boolean }
  >();

  // Lightweight session resolver matching IdentityStore.validateSession()
  const mockIdentityStore = {
    validateSession: (token?: string) => {
      if (!token) return null;
      const meta = playerMetaByToken.get(token);
      if (!meta) return null;
      return {
        playerId: meta.id,
        username: meta.username,
        callsign: meta.displayName,
        role: meta.isDeveloper ? 'owner' : 'player',
        level: 5,
        equipped: { character_skin: 'char_vanguard_default', weapon_skin: 'wrap_factory_slate' },
      };
    },
  } as unknown as IdentityStore;

  const getSocketsForPlayer = (playerId: string): string[] =>
    Array.from(playerToSockets.get(playerId) || []);

  const emitPartyToPlayer = (
    playerId: string,
    navigationHint?: 'none' | 'enter_party_room' | 'enter_waiting_screen'
  ) => {
    const snap = partyManager.getPartyForPlayer(playerId);
    const enriched =
      snap && navigationHint && navigationHint !== 'none'
        ? { ...snap, navigationHint }
        : snap;
    const invites = partyManager.getPendingInvitesForPlayer(playerId);
    for (const sid of getSocketsForPlayer(playerId)) {
      io.to(sid).emit(SOCKET_EVENTS.PARTY_STATE_UPDATE, {
        party: enriched,
        incomingInvites: invites,
      });
    }
  };

  const matchmakingService = new MatchmakingService(io, gameServer, mockIdentityStore, {
    minPrepWindowSec: opts?.minPrepWindowSec ?? 1,
    lowPopGraceSec: opts?.lowPopGraceSec ?? 1,
    longWaitWarningSec: opts?.longWaitWarningSec ?? 2,
    proposalDiscoverySec: opts?.proposalDiscoverySec ?? 2,
    proposalExpirySec: opts?.proposalExpirySec ?? 4,
    reconnectGraceMs: opts?.reconnectGraceMs ?? 2500,
    formingStageDelayMs: 120,
    balancingStageDelayMs: 120,
    allocatingStageDelayMs: 120,
    readyCountdownSec: 1,
    partyManager,
    getSocketsForPlayer,
    isDeveloperSession: (token) => Boolean(token && playerMetaByToken.get(token)?.isDeveloper),
    isDeveloperPlayerId: (pid) => pid.startsWith('dev_'),
    onPartyTicketChanged: (partyId, ticketId, status) => {
      if (ticketId) {
        const res = partyManager.attachTicketToParty(partyId, ticketId, status);
        if (res.affectedPlayerIds) {
          for (const pid of res.affectedPlayerIds) {
            emitPartyToPlayer(pid, status === 'searching' ? 'enter_waiting_screen' : 'none');
          }
        }
      } else {
        const res = partyManager.clearTicketFromParty(partyId);
        if (res.affectedPlayerIds) {
          for (const pid of res.affectedPlayerIds) {
            emitPartyToPlayer(pid, 'none');
          }
        }
      }
    },
  });
  matchmakingService.start();

  io.on('connection', (socket) => {
    const playerId = String(socket.handshake.auth?.playerId || socket.id);
    const callsign = String(socket.handshake.auth?.callsign || 'OPERATIVE');
    const isDev = Boolean(socket.handshake.auth?.isDev);
    socketToPlayer.set(socket.id, { playerId, callsign, isDev });
    let set = playerToSockets.get(playerId);
    if (!set) {
      set = new Set();
      playerToSockets.set(playerId, set);
    }
    set.add(socket.id);
    partyManager.handlePlayerReconnect({
      playerId,
      callsign,
      level: 5,
      operatorId: 'char_vanguard_default',
      online: true,
    });

    matchmakingService.attachSocket(socket);

    socket.on(SOCKET_EVENTS.PARTY_CREATE, (payload: { mode?: GameMode }) => {
      const res = partyManager.createParty(
        { playerId, callsign, level: 5, operatorId: 'char_vanguard_default', online: true },
        payload?.mode || GameMode.TDM
      );
      if (res.affectedPlayerIds) {
        for (const pid of res.affectedPlayerIds) emitPartyToPlayer(pid, 'enter_party_room');
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_INVITE_SEND, (payload: { targetPlayerId: string }) => {
      const targetId = String(payload?.targetPlayerId || '');
      const targetSids = getSocketsForPlayer(targetId);
      const targetMeta = targetSids[0] ? socketToPlayer.get(targetSids[0]) : null;
      const res = partyManager.sendInvite({
        actor: { playerId, callsign, level: 5, operatorId: 'char_vanguard_default', online: true },
        target: {
          playerId: targetId,
          callsign: targetMeta?.callsign || targetId,
          online: targetSids.length > 0,
        },
      });
      if (!res.ok) {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, { code: res.code, message: res.message });
        return;
      }
      if (res.invite) {
        for (const sid of targetSids) {
          io.to(sid).emit(SOCKET_EVENTS.PARTY_INVITE_RECEIVED, { invite: res.invite });
        }
      }
      for (const pid of res.affectedPlayerIds || [playerId, targetId]) {
        emitPartyToPlayer(pid);
      }
    });

    socket.on(
      SOCKET_EVENTS.PARTY_INVITE_RESPOND,
      (payload: { inviteId: string; accept: boolean }) => {
        const res = partyManager.respondToInvite(
          { playerId, callsign, level: 4, operatorId: 'char_kuro_oni', online: true },
          String(payload?.inviteId || ''),
          Boolean(payload?.accept)
        );
        if (!res.ok) {
          socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, { code: res.code, message: res.message });
          return;
        }
        const hint = payload?.accept ? 'enter_party_room' : 'none';
        for (const pid of res.affectedPlayerIds || [playerId]) {
          emitPartyToPlayer(pid, hint);
        }
      }
    );

    socket.on(
      SOCKET_EVENTS.PARTY_UPDATE_CONFIG,
      (payload: { mode?: GameMode; mapPreference?: string }) => {
        const res = partyManager.updateConfig(playerId, {
          mode: payload?.mode,
          mapPreference: payload?.mapPreference,
          allowDeveloperOnlyMaps: isDev,
        });
        if (!res.ok) {
          socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, { code: res.code, message: res.message });
          return;
        }
        for (const pid of res.affectedPlayerIds || [playerId]) emitPartyToPlayer(pid);
      }
    );

    socket.on(SOCKET_EVENTS.PARTY_SET_READY, (payload: { ready: boolean }) => {
      const res = partyManager.setMemberReady(playerId, Boolean(payload?.ready));
      if (res.affectedPlayerIds) {
        for (const pid of res.affectedPlayerIds) emitPartyToPlayer(pid);
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_LAUNCH_MATCHMAKING, () => {
      const check = partyManager.validatePartyForMatchmakingLaunch(playerId);
      if (!check.ok || !check.party) {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, { code: check.code, message: check.message });
        return;
      }
      const memberEntries = check.party.members.map((m) => ({
        playerId: m.playerId,
        socketId: getSocketsForPlayer(m.playerId)[0] || '',
        displayName: m.callsign,
        level: m.level,
        operatorId: m.operatorId,
        weaponId: (m.weaponId || 'assault_rifle') as WeaponId,
        weaponSkin: m.weaponSkin || 'wrap_factory_slate',
        isPartyLeader: m.isLeader,
        isDeveloper: m.playerId.startsWith('dev_'),
      }));
      const enq = matchmakingService.enqueuePartyFromPartyManager({
        partyId: check.party.partyId,
        mode: check.party.mode,
        mapPreference: check.party.mapPreference,
        regionId: 'local_lan',
        members: memberEntries,
      });
      if (!enq.ok) {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, { code: enq.code, message: enq.message });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_STATE_REQUEST, () => {
      matchmakingService.reattachPlayerSocket(playerId, socket);
      emitPartyToPlayer(playerId);
    });

    socket.on(SOCKET_EVENTS.MM_RECONNECT_SYNC, () => {
      matchmakingService.reattachPlayerSocket(playerId, socket);
    });

    socket.on('disconnect', () => {
      const meta = socketToPlayer.get(socket.id);
      socketToPlayer.delete(socket.id);
      if (meta) {
        const s = playerToSockets.get(meta.playerId);
        s?.delete(socket.id);
        if (s && s.size === 0) {
          playerToSockets.delete(meta.playerId);
          partyManager.handlePlayerDisconnect(meta.playerId);
        }
      }
    });
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const addr = httpServer.address() as { port: number };
  const url = `http://127.0.0.1:${addr.port}`;

  const createdClients: ClientSocket[] = [];
  const connectPlayer = async (p: { playerId: string; callsign: string; isDev?: boolean }) => {
    playerMetaByToken.set(`tok_${p.playerId}`, {
      id: p.playerId,
      username: p.callsign.toLowerCase(),
      displayName: p.callsign,
      isDeveloper: Boolean(p.isDev),
    });
    const client = createClientSocket(url, {
      transports: ['websocket'],
      reconnection: false,
      auth: { playerId: p.playerId, callsign: p.callsign, isDev: Boolean(p.isDev) },
    });
    createdClients.push(client);
    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve());
      client.once('connect_error', reject);
    });
    return client;
  };

  return {
    url,
    io,
    gameServer,
    partyManager,
    matchmakingService,
    playerToSockets,
    socketToPlayer,
    connectPlayer,
    close: async () => {
      for (const c of createdClients) {
        if (c.connected) c.disconnect();
      }
      matchmakingService.stop();
      gameServer.stop();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    },
  };
}

function waitForEvent<T>(
  socket: ClientSocket,
  event: string,
  predicate: (payload: T) => boolean = () => true,
  timeoutMs = 5000
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for event '${event}' after ${timeoutMs}ms`));
    }, timeoutMs);
    const handler = (payload: T) => {
      if (predicate(payload)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(payload);
      }
    };
    socket.on(event, handler);
  });
}

test('Bug Test 1: Player A invites Player B -> Player B accepts -> BOTH synchronize into shared Party Room with identical partyId & version', async () => {
  const h = await createMatchmakingTestHarness();
  try {
    const clientA = await h.connectPlayer({ playerId: 'p_alpha', callsign: 'ALPHA_ONE' });
    const clientB = await h.connectPlayer({ playerId: 'p_bravo', callsign: 'BRAVO_TWO' });

    const createdP = waitForEvent<{ party: PartyStateSnapshot }>(
      clientA,
      SOCKET_EVENTS.PARTY_STATE_UPDATE,
      (d) => Boolean(d.party && d.party.members.length === 1)
    );
    clientA.emit(SOCKET_EVENTS.PARTY_CREATE, { mode: GameMode.TDM });
    const created = await createdP;
    assert.ok(created.party.partyId);

    const inviteRecP = waitForEvent<{ invite: { inviteId: string } }>(
      clientB,
      SOCKET_EVENTS.PARTY_INVITE_RECEIVED
    );
    clientA.emit(SOCKET_EVENTS.PARTY_INVITE_SEND, { targetPlayerId: 'p_bravo' });
    const { invite } = await inviteRecP;
    assert.ok(invite.inviteId);

    const syncAP = waitForEvent<{ party: PartyStateSnapshot }>(
      clientA,
      SOCKET_EVENTS.PARTY_STATE_UPDATE,
      (d) => Boolean(d.party && d.party.members.length === 2)
    );
    const syncBP = waitForEvent<{ party: PartyStateSnapshot }>(
      clientB,
      SOCKET_EVENTS.PARTY_STATE_UPDATE,
      (d) => Boolean(d.party && d.party.members.length === 2)
    );
    clientB.emit(SOCKET_EVENTS.PARTY_INVITE_RESPOND, { inviteId: invite.inviteId, accept: true });

    const [syncA, syncB] = await Promise.all([syncAP, syncBP]);
    assert.equal(syncA.party.partyId, syncB.party.partyId);
    assert.equal(syncA.party.members.length, 2);
    assert.equal(syncB.party.members.length, 2);
    assert.equal(syncA.party.version, syncB.party.version);
    assert.equal(syncA.party.navigationHint, 'enter_party_room');
    assert.equal(syncB.party.navigationHint, 'enter_party_room');
  } finally {
    await h.close();
  }
});

test('Bug Test 2: Shared Party Ticket launches BOTH players into synchronized waiting screen (from Party Room AND from Matchmaking Hub) with atomic cancel', async () => {
  const h = await createMatchmakingTestHarness();
  try {
    const clientA = await h.connectPlayer({ playerId: 'p_lead', callsign: 'LEADER_A' });
    const clientB = await h.connectPlayer({ playerId: 'p_wing', callsign: 'WINGMAN_B' });

    const createdP = waitForEvent(clientA, SOCKET_EVENTS.PARTY_STATE_UPDATE);
    clientA.emit(SOCKET_EVENTS.PARTY_CREATE, { mode: GameMode.TDM });
    await createdP;

    const invP = waitForEvent<{ invite: { inviteId: string } }>(
      clientB,
      SOCKET_EVENTS.PARTY_INVITE_RECEIVED
    );
    clientA.emit(SOCKET_EVENTS.PARTY_INVITE_SEND, { targetPlayerId: 'p_wing' });
    const { invite } = await invP;

    const joinedP = waitForEvent<{ party: PartyStateSnapshot }>(
      clientA,
      SOCKET_EVENTS.PARTY_STATE_UPDATE,
      (d) => d.party?.members.length === 2
    );
    clientB.emit(SOCKET_EVENTS.PARTY_INVITE_RESPOND, { inviteId: invite.inviteId, accept: true });
    const { party } = await joinedP;

    // Both ready
    const readyP = waitForEvent<{ party: PartyStateSnapshot }>(
      clientA,
      SOCKET_EVENTS.PARTY_STATE_UPDATE,
      (d) => Boolean(d.party?.allReady)
    );
    clientB.emit(SOCKET_EVENTS.PARTY_SET_READY, { ready: true });
    await readyP;

    // 2A: Launch from Party Room -> BOTH receive identical shared queueId
    const mmAP = waitForEvent<MatchmakingSessionSnapshot>(
      clientA,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => s.phase === MatchmakingPhase.SEARCHING
    );
    const mmBP = waitForEvent<MatchmakingSessionSnapshot>(
      clientB,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => s.phase === MatchmakingPhase.SEARCHING
    );
    clientA.emit(SOCKET_EVENTS.PARTY_LAUNCH_MATCHMAKING, {});
    const [mmA, mmB] = await Promise.all([mmAP, mmBP]);

    assert.equal(mmA.queueId, mmB.queueId, 'Both party members must share ONE ticket ID');
    assert.equal(mmA.isPartyTicket, true);
    assert.equal(mmA.partyId, party.partyId);
    assert.equal(mmA.humansFound, 2);
    assert.equal(mmB.humansFound, 2);

    // Cancel from leader cancels for BOTH members cleanly
    const cancelAP = waitForEvent<MatchmakingSessionSnapshot>(
      clientA,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => s.phase === MatchmakingPhase.CANCELLED
    );
    const cancelBP = waitForEvent<MatchmakingSessionSnapshot>(
      clientB,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => s.phase === MatchmakingPhase.CANCELLED
    );
    clientA.emit(SOCKET_EVENTS.MM_QUEUE_CANCEL, { queueId: mmA.queueId, reason: 'user_cancelled' });
    await Promise.all([cancelAP, cancelBP]);

    // 2B: Launch via MM_QUEUE_JOIN with partyId + sessionToken (Live Matchmaking Hub path) -> ALSO synchronizes BOTH
    const mm2AP = waitForEvent<MatchmakingSessionSnapshot>(
      clientA,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => s.phase === MatchmakingPhase.SEARCHING && s.queueId !== mmA.queueId
    );
    const mm2BP = waitForEvent<MatchmakingSessionSnapshot>(
      clientB,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => s.phase === MatchmakingPhase.SEARCHING && s.queueId !== mmA.queueId
    );
    clientA.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.TDM,
      mapPreference: 'dustline_outpost',
      partyId: party.partyId,
      sessionToken: 'tok_p_lead',
      playerName: 'LEADER_A',
      weaponId: 'assault_rifle',
    });
    const [mm2A, mm2B] = await Promise.all([mm2AP, mm2BP]);
    assert.equal(mm2A.queueId, mm2B.queueId);
    assert.equal(mm2A.mapPreference, 'dustline_outpost');
    assert.equal(mm2B.mapPreference, 'dustline_outpost');
  } finally {
    await h.close();
  }
});

test('Smart Queue Engine: 20s amber warning + cross-map proposal requires BOTH acceptances before merging', async () => {
  const h = await createMatchmakingTestHarness({
    minPrepWindowSec: 1,
    longWaitWarningSec: 1,
    proposalDiscoverySec: 1,
    proposalExpirySec: 5,
  });
  try {
    const clientA = await h.connectPlayer({ playerId: 'solo_dust', callsign: 'DUST_OP' });
    const clientB = await h.connectPlayer({ playerId: 'solo_sky', callsign: 'SKY_OP' });

    const propAP = waitForEvent<MatchmakingProposal>(
      clientA,
      SOCKET_EVENTS.MM_PROPOSAL_OFFER,
      () => true,
      6000
    );
    const propBP = waitForEvent<MatchmakingProposal>(
      clientB,
      SOCKET_EVENTS.MM_PROPOSAL_OFFER,
      () => true,
      6000
    );
    const warnAP = waitForEvent<MatchmakingSessionSnapshot>(
      clientA,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => Boolean(s.longWaitWarningActive && s.alertSeverity === 'warning'),
      6000
    );

    clientA.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.TDM,
      mapPreference: 'dustline_outpost',
      sessionToken: 'tok_solo_dust',
      playerName: 'DUST_OP',
      weaponId: 'assault_rifle',
    });
    clientB.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.TDM,
      mapPreference: 'skyport_terminal',
      sessionToken: 'tok_solo_sky',
      playerName: 'SKY_OP',
      weaponId: 'smg',
    });

    const [warnA, offerA, offerB] = await Promise.all([warnAP, propAP, propBP]);
    assert.equal(warnA.longWaitWarningActive, true);
    assert.equal(warnA.alertSeverity, 'warning');
    assert.equal(offerA.proposalId, offerB.proposalId);
    assert.equal(offerA.kind, 'cross_map');
    assert.notEqual(offerA.proposedMapId, 'cyberia_1999');

    // Player A accepts, Player B accepts -> match merges into MATCH_FORMING / MATCH_READY
    const formingAP = waitForEvent<MatchmakingSessionSnapshot>(
      clientA,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) =>
        s.phase === MatchmakingPhase.MATCH_FORMING ||
        s.phase === MatchmakingPhase.TEAM_BALANCING ||
        s.phase === MatchmakingPhase.MATCH_READY,
      5000
    );
    const formingBP = waitForEvent<MatchmakingSessionSnapshot>(
      clientB,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) =>
        s.phase === MatchmakingPhase.MATCH_FORMING ||
        s.phase === MatchmakingPhase.TEAM_BALANCING ||
        s.phase === MatchmakingPhase.MATCH_READY,
      5000
    );

    clientA.emit(SOCKET_EVENTS.MM_PROPOSAL_RESPOND, {
      proposalId: offerA.proposalId,
      accept: true,
    });
    clientB.emit(SOCKET_EVENTS.MM_PROPOSAL_RESPOND, {
      proposalId: offerB.proposalId,
      accept: true,
    });

    const [fA, fB] = await Promise.all([formingAP, formingBP]);
    assert.equal(fA.matchId, fB.matchId);
    assert.equal(fA.humansFound, 2);
    assert.equal(fA.assignedMapId, offerA.proposedMapId);
  } finally {
    await h.close();
  }
});

test('Smart Queue Proposal Decline restores original queues without merging', async () => {
  const h = await createMatchmakingTestHarness({
    minPrepWindowSec: 1,
    longWaitWarningSec: 1,
    proposalDiscoverySec: 1,
    proposalExpirySec: 5,
  });
  try {
    const clientA = await h.connectPlayer({ playerId: 'dec_a', callsign: 'DEC_A' });
    const clientB = await h.connectPlayer({ playerId: 'dec_b', callsign: 'DEC_B' });

    const propAP = waitForEvent<MatchmakingProposal>(
      clientA,
      SOCKET_EVENTS.MM_PROPOSAL_OFFER,
      () => true,
      6000
    );
    const propBP = waitForEvent<MatchmakingProposal>(
      clientB,
      SOCKET_EVENTS.MM_PROPOSAL_OFFER,
      () => true,
      6000
    );

    clientA.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.FFA,
      mapPreference: 'neon_foundry',
      sessionToken: 'tok_dec_a',
      playerName: 'DEC_A',
      weaponId: 'assault_rifle',
    });
    clientB.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.FFA,
      mapPreference: 'dustline_outpost',
      sessionToken: 'tok_dec_b',
      playerName: 'DEC_B',
      weaponId: 'smg',
    });

    const [offerA, offerB] = await Promise.all([propAP, propBP]);
    const resAP = waitForEvent<{ proposalId: string; status: string }>(
      clientA,
      SOCKET_EVENTS.MM_PROPOSAL_RESOLVED
    );
    const resBP = waitForEvent<{ proposalId: string; status: string }>(
      clientB,
      SOCKET_EVENTS.MM_PROPOSAL_RESOLVED
    );

    clientA.emit(SOCKET_EVENTS.MM_PROPOSAL_RESPOND, {
      proposalId: offerA.proposalId,
      accept: true,
    });
    clientB.emit(SOCKET_EVENTS.MM_PROPOSAL_RESPOND, {
      proposalId: offerB.proposalId,
      accept: false,
    });

    const [resA, resB] = await Promise.all([resAP, resBP]);
    assert.equal(resA.status, 'declined');
    assert.equal(resB.status, 'declined');

    const diag = h.matchmakingService.getDiagnosticsSnapshot();
    assert.equal(diag.activeTickets.length, 2, 'Both operatives remain in original queues');
    assert.equal(diag.counters.totalProposalsDeclined, 1);
  } finally {
    await h.close();
  }
});

test('Smart Queue Proposal Expiry restores both operatives cleanly into original queues', async () => {
  const h = await createMatchmakingTestHarness({
    minPrepWindowSec: 1,
    longWaitWarningSec: 1,
    proposalDiscoverySec: 1,
    proposalExpirySec: 1,
  });
  try {
    const clientA = await h.connectPlayer({ playerId: 'exp_a', callsign: 'EXP_A' });
    const clientB = await h.connectPlayer({ playerId: 'exp_b', callsign: 'EXP_B' });

    const propAP = waitForEvent<MatchmakingProposal>(
      clientA,
      SOCKET_EVENTS.MM_PROPOSAL_OFFER,
      () => true,
      5000
    );
    const resAP = waitForEvent<{ proposalId: string; status: string }>(
      clientA,
      SOCKET_EVENTS.MM_PROPOSAL_RESOLVED,
      () => true,
      9000
    );
    const resBP = waitForEvent<{ proposalId: string; status: string }>(
      clientB,
      SOCKET_EVENTS.MM_PROPOSAL_RESOLVED,
      () => true,
      9000
    );

    clientA.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.TDM,
      mapPreference: 'neon_foundry',
      sessionToken: 'tok_exp_a',
      playerName: 'EXP_A',
      weaponId: 'assault_rifle',
    });
    clientB.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.TDM,
      mapPreference: 'skyport_terminal',
      sessionToken: 'tok_exp_b',
      playerName: 'EXP_B',
      weaponId: 'smg',
    });

    await propAP;
    // Neither responds -> let 1s proposal expiry fire
    const [resA, resB] = await Promise.all([resAP, resBP]);
    assert.equal(resA.status, 'expired');
    assert.equal(resB.status, 'expired');
    const diag = h.matchmakingService.getDiagnosticsSnapshot();
    assert.equal(diag.activeTickets.length, 2);
    assert.equal(diag.counters.totalProposalsExpired, 1);
  } finally {
    await h.close();
  }
});

test('Neo-Cyberia 1999 developer-only lock, 5-player 4v4 party protection, reconnect recovery, and diagnostics sanitization', async () => {
  const h = await createMatchmakingTestHarness({ reconnectGraceMs: 4000 });
  try {
    // 1) Non-dev cannot select cyberia_1999 in party config or queue
    const normalClient = await h.connectPlayer({ playerId: 'std_user', callsign: 'STD_OP' });
    const normCreatedP = waitForEvent(normalClient, SOCKET_EVENTS.PARTY_STATE_UPDATE);
    normalClient.emit(SOCKET_EVENTS.PARTY_CREATE, { mode: GameMode.TDM });
    await normCreatedP;

    const errP = waitForEvent<{ code: string }>(normalClient, SOCKET_EVENTS.PARTY_ACTION_ERROR);
    normalClient.emit(SOCKET_EVENTS.PARTY_UPDATE_CONFIG, { mapPreference: 'cyberia_1999' });
    const partyErr = await errP;
    assert.equal(partyErr.code, 'MAP_RESTRICTED_UNDER_CONSTRUCTION');

    const mmErrP = waitForEvent<{ code: string }>(normalClient, SOCKET_EVENTS.MM_ERROR);
    normalClient.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.TDM,
      mapPreference: 'cyberia_1999',
      sessionToken: 'tok_std_user',
      playerName: 'STD_OP',
      weaponId: 'assault_rifle',
    });
    const mmErr = await mmErrP;
    assert.ok(
      mmErr.code === 'MAP_UNDER_CONSTRUCTION' || mmErr.code.includes('MAP_RESTRICTED'),
      `Expected MAP_UNDER_CONSTRUCTION/MAP_RESTRICTED code, got ${mmErr.code}`
    );

    // 2) Developer account CAN configure cyberia_1999
    const devClient = await h.connectPlayer({
      playerId: 'dev_owner',
      callsign: 'DEV_OWNER',
      isDev: true,
    });
    const devCreatedP = waitForEvent(devClient, SOCKET_EVENTS.PARTY_STATE_UPDATE);
    devClient.emit(SOCKET_EVENTS.PARTY_CREATE, { mode: GameMode.TDM });
    await devCreatedP;
    const devCfgP = waitForEvent<{ party: PartyStateSnapshot }>(
      devClient,
      SOCKET_EVENTS.PARTY_STATE_UPDATE,
      (d) => d.party?.mapPreference === 'cyberia_1999'
    );
    devClient.emit(SOCKET_EVENTS.PARTY_UPDATE_CONFIG, { mapPreference: 'cyberia_1999' });
    const devCfg = await devCfgP;
    assert.equal(devCfg.party.mapPreference, 'cyberia_1999');

    // 3) Reconnect recovery during active queue
    const mobClient1 = await h.connectPlayer({ playerId: 'mob_rec', callsign: 'MOBILE_OP' });
    const queuedP = waitForEvent<MatchmakingSessionSnapshot>(
      mobClient1,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => s.phase === MatchmakingPhase.SEARCHING
    );
    mobClient1.emit(SOCKET_EVENTS.MM_QUEUE_JOIN, {
      mode: GameMode.FFA,
      mapPreference: 'dustline_outpost',
      sessionToken: 'tok_mob_rec',
      playerName: 'MOBILE_OP',
      weaponId: 'smg',
    });
    const queued = await queuedP;

    // Drop socket and reconnect with new socket for same playerId
    mobClient1.disconnect();
    await new Promise((r) => setTimeout(r, 120));
    const mobClient2 = await h.connectPlayer({ playerId: 'mob_rec', callsign: 'MOBILE_OP' });
    const recoveredP = waitForEvent<MatchmakingSessionSnapshot>(
      mobClient2,
      SOCKET_EVENTS.MM_STATE_UPDATE,
      (s) => s.queueId === queued.queueId && s.phase === MatchmakingPhase.SEARCHING
    );
    mobClient2.emit(SOCKET_EVENTS.MM_RECONNECT_SYNC, {});
    const recovered = await recoveredP;
    assert.equal(recovered.queueId, queued.queueId);

    // 4) Diagnostics snapshot is strictly sanitized (zero secrets/tokens/passwords/emails)
    const diag = h.matchmakingService.getDiagnosticsSnapshot();
    const serialized = JSON.stringify(diag).toLowerCase();
    assert.equal(serialized.includes('password'), false);
    assert.equal(serialized.includes('sessiontoken'), false);
    assert.equal(serialized.includes('@gmail'), false);
    assert.ok(diag.counters.reconnectsRecovered >= 1);

    // 5) 5-player party rejected cleanly in 4v4 TDM without splitting
    const pm = new PartyManager();
    pm.createParty({ playerId: 'p1', callsign: 'P1', online: true }, GameMode.TDM);
    for (let i = 2; i <= 5; i++) {
      const inv = pm.sendInvite({
        actor: { playerId: 'p1', callsign: 'P1', online: true },
        target: { playerId: `p${i}`, callsign: `P${i}`, online: true },
      });
      pm.respondToInvite(
        { playerId: `p${i}`, callsign: `P${i}`, online: true },
        inv.invite!.inviteId,
        true
      );
      pm.setMemberReady(`p${i}`, true);
    }
    const launch5 = pm.validatePartyForMatchmakingLaunch('p1');
    assert.equal(launch5.ok, false);
    assert.equal(launch5.code, 'PARTY_TOO_LARGE');
  } finally {
    await h.close();
  }
});

test('1,040-Scenario Catalog Integrity (MM-0001..MM-1040 across all 20 categories) & Pure Rule Verification', () => {
  const catalog = buildMatchmakingScenarioCatalog();
  assert.equal(catalog.length, 1040, 'Catalog must contain 1,040 distinct scenarios (>= 1,000)');

  const ids = new Set<string>();
  const titles = new Set<string>();
  const byCategory = new Map<string, number>();

  let ruleChecksExecuted = 0;
  for (let i = 0; i < catalog.length; i++) {
    const s = catalog[i];
    const expectedId = `MM-${String(i + 1).padStart(4, '0')}`;
    assert.equal(s.id, expectedId, `Sequential ID mismatch at index ${i}`);
    assert.equal(ids.has(s.id), false, `Duplicate ID ${s.id}`);
    ids.add(s.id);
    assert.equal(titles.has(s.title), false, `Duplicate title ${s.title}`);
    titles.add(s.title);

    // Verify all 14 required fields are populated
    assert.ok(s.title.length > 5);
    assert.ok(s.preconditions.length > 5);
    assert.ok(s.playerDeviceArrangement.length > 3);
    assert.ok(s.networkCondition.length > 3);
    assert.ok(s.mode.length > 1);
    assert.ok(s.mapPreferences.length > 1);
    assert.ok(s.partyState.length > 3);
    assert.ok(s.actionSequence.length > 5);
    assert.ok(s.expectedServerState.length > 5);
    assert.ok(s.expectedClientStates.length > 5);
    assert.ok(s.expectedVisualFeedback.length > 5);
    assert.ok(s.failureHandling.length > 5);
    assert.ok(s.cleanupExpectation.length > 5);

    byCategory.set(s.category, (byCategory.get(s.category) || 0) + 1);

    if (s.ruleCheck) {
      assert.equal(
        runScenarioRuleCheck(s),
        true,
        `Pure rule assertion failed for scenario ${s.id}: ${s.title}`
      );
      ruleChecksExecuted++;
    }
  }

  for (const cat of REQUIRED_20_CATEGORIES) {
    const count = byCategory.get(cat.id) || 0;
    assert.ok(count >= 50, `Category ${cat.id} must have >= 50 scenarios (found ${count})`);
  }

  // Direct pure helper checks
  assert.equal(
    areMapPreferencesDirectlyCompatible('dustline_outpost', 'skyport_terminal', GameMode.TDM),
    false
  );
  assert.equal(
    areMapPreferencesDirectlyCompatible('any', 'dustline_outpost', GameMode.TDM),
    true
  );
  assert.equal(getMatchmakingAlertSeverity(undefined, true), 'warning');
  const blockedCyberia = scoreCrossQueueCompatibility(
    {
      queueId: 'q1',
      mode: GameMode.TDM,
      mapPreference: 'cyberia_1999',
      regionId: 'local_lan',
      memberCount: 1,
      isParty: false,
      allDeveloper: false,
      waitAgeSec: 25,
    },
    {
      queueId: 'q2',
      mode: GameMode.TDM,
      mapPreference: 'dustline_outpost',
      regionId: 'local_lan',
      memberCount: 1,
      isParty: false,
      allDeveloper: false,
      waitAgeSec: 25,
    }
  );
  assert.ok(!blockedCyberia.compatible || blockedCyberia.proposedMapId !== 'cyberia_1999');
  assert.ok(
    ruleChecksExecuted >= 200,
    `Expected >=200 executable pure rule checks (got ${ruleChecksExecuted})`
  );
});
