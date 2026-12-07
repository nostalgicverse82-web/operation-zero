import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import crypto from 'node:crypto';
import os from 'os';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { fileURLToPath } from 'url';
import { ServerCapacityGuard } from './server/CapacityGuard.ts';
import { EconomyManager } from './server/EconomyManager.ts';
import { verifyFirebaseIdToken } from './server/FirebaseAuthVerifier.ts';
import { GameServer } from './server/GameServer.ts';
import { IdentityStore } from './server/IdentityStore.ts';
import { MatchmakingService } from './server/MatchmakingService.ts';
import { PartyManager, type PartyMemberProfileInput } from './server/PartyManager.ts';
import { PlatformStore, type ReportCategory, type ReportPriority, type ReportStatus } from './server/PlatformStore.ts';
import { RateLimiter } from './server/RateLimiter.ts';
import { SocialManager } from './server/SocialManager.ts';
import { GameMode } from './shared/constants.ts';
import {
  buildMapAccessManifestForRole,
  canAccessMap,
  isDeveloperOnlyMap,
  resolveMapAccessRole,
} from './shared/mapAccessPolicy.ts';
import { getMapById } from './shared/mapData.ts';
import {
  SOCKET_EVENTS,
  type OperativeDiscoveryFilter,
  type PlayerPresenceStatus,
  type SocialNotificationEvent,
} from './shared/protocol.ts';
import { isValidWeaponId } from './shared/validation.ts';
import type { WeaponId } from './shared/weapons.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getLanIpAddresses(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    const netList = nets[name];
    if (!netList) continue;
    for (const net of netList) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips.length > 0 ? ips : ['127.0.0.1'];
}

function extractBearerOrToken(req: express.Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (typeof req.query.token === 'string') {
    return req.query.token.trim();
  }
  if (req.body && typeof req.body.sessionToken === 'string') {
    return req.body.sessionToken.trim();
  }
  return undefined;
}

function constantTimeSecretEquals(provided: string, expected: string): boolean {
  if (!expected || expected.length < 16 || !provided) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = createServer(app);
  const PORT = Number(process.env.PORT) || 3000;
  const ADMIN_SECRET = typeof process.env.ADMIN_SECRET === 'string' ? process.env.ADMIN_SECRET.trim() : '';

  const HOST = (process.env.HOST || '0.0.0.0').trim() || '0.0.0.0';
  const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const isOriginAllowed = (origin: string | undefined): boolean => {
    if (!origin) return true; // Same-origin or non-browser client
    if (configuredOrigins.includes(origin)) return true;
    // Allow explicit LAN/local development origins when not locked down in production
    if (process.env.NODE_ENV !== 'production') {
      if (
        /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/i.test(
          origin
        )
      ) {
        return true;
      }
    }
    const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (appUrl && origin === appUrl) return true;
    return configuredOrigins.length === 0 && process.env.NODE_ENV !== 'production';
  };

  // Security & configurable CORS headers
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    if (origin && isOriginAllowed(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Secret');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  const dataDir = process.env.OZ_DATA_DIR ? path.resolve(process.env.OZ_DATA_DIR) : '';
  const identityStore = new IdentityStore(dataDir ? path.join(dataDir, 'identities.json') : undefined);
  const economyManager = new EconomyManager(dataDir ? path.join(dataDir, 'economy.json') : undefined);
  const socialManager = new SocialManager(
    identityStore,
    dataDir ? path.join(dataDir, 'social.json') : undefined
  );
  const platformStore = new PlatformStore({
    identityStore,
    economyManager,
    socialManager,
    customFilePath: dataDir ? path.join(dataDir, 'platform_db.json') : undefined,
    bootstrapDefaultOwner: true,
  });
  const apiLimiter = new RateLimiter(30, 15);
  const authLimiter = new RateLimiter(15, 5);
  const redeemLimiter = new RateLimiter(8, 2);
  const socialSocketLimiter = new RateLimiter(24, 8);

  const isAuthorizedAdminOrOwner = (req: express.Request, bodySecret?: unknown): boolean => {
    const ownerCheck = platformStore.verifyOwnerSession(extractBearerOrToken(req));
    if (ownerCheck.authorized) return true;
    const providedSecret = String(
      req.headers['x-admin-secret'] || req.query.adminSecret || bodySecret || ''
    ).trim();
    return constantTimeSecretEquals(providedSecret, ADMIN_SECRET);
  };

  const capacityGuard = new ServerCapacityGuard();
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS policy'));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    maxHttpBufferSize: 64 * 1024,
  });

  // Admission cap protecting worker memory & event loop under reconnect storms
  io.use((socket, next) => {
    const admission = capacityGuard.tryAcquireSocket();
    if (!admission.allowed) {
      const err = new Error(
        `Server worker at capacity (${admission.reason}). Retry in ${admission.retryAfterSec || 2}s.`
      );
      next(err);
      return;
    }
    socket.once('disconnect', () => {
      capacityGuard.releaseSocket();
    });
    next();
  });

  const OWNER_COMMAND_ROOM = 'owner_command_room';

  const broadcastOwnerDirectoryUpdate = (eventType: string, playerId?: string) => {
    io.to(OWNER_COMMAND_ROOM).emit(SOCKET_EVENTS.OWNER_DIRECTORY_UPDATE, {
      eventType,
      playerId,
      timestamp: Date.now(),
    });
  };

  const emitWalletUpdateToPlayer = (playerId: string) => {
    const wallet = economyManager.getOrCreateWallet(playerId);
    const sockIds = socialManager.getSocketsForPlayer(playerId);
    for (const sid of sockIds) {
      io.to(sid).emit(SOCKET_EVENTS.ECONOMY_STATE_UPDATE, wallet);
    }
  };

  const pushGiftRealtimeToRecipient = (gift?: ReturnType<typeof platformStore.listAllGiftsForAdmin>[number]) => {
    if (!gift) return;
    const sockIds = socialManager.getSocketsForPlayer(gift.recipientPlayerId);
    if (sockIds.length > 0) {
      const updated = platformStore.markPersonalizedGiftDelivered(gift.giftId) || gift;
      for (const sid of sockIds) {
        io.to(sid).emit(SOCKET_EVENTS.GIFT_RECEIVED, updated);
      }
    }
    broadcastOwnerDirectoryUpdate('gift_dispatched', gift.recipientPlayerId);
  };

  const isPublicCloudDeployment = Boolean(
    process.env.K_SERVICE ||
      (process.env.APP_URL && !/^https?:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.)/i.test(process.env.APP_URL))
  );
  const isServerVerifiedDeveloperToken = (token?: string): boolean => {
    if (!token || typeof token !== 'string') return false;
    return platformStore.verifyOwnerSession(token).authorized;
  };

  const gameServer = new GameServer(io, identityStore, economyManager, {
    isDeveloperSession: isServerVerifiedDeveloperToken,
  });
  gameServer.setOnMatchFinishedPlayers((playerIds) => {
    socialManager.recordRecentTeammates(playerIds);
  });
  gameServer.start();
  const partyManager = new PartyManager();
  const isDeveloperPlayerId = (playerId: string): boolean => {
    const rec = identityStore.getByPlayerId(playerId);
    return Boolean(rec?.sessionToken && isServerVerifiedDeveloperToken(rec.sessionToken));
  };
  let emitPartyStateToPlayers: (
    playerIds: string[],
    navigationHint?: 'none' | 'enter_party_room' | 'enter_waiting_screen'
  ) => void = () => {};

  const matchmakingService = new MatchmakingService(io, gameServer, identityStore, {
    defaultRegionId: isPublicCloudDeployment ? 'public_primary' : 'local_lan',
    defaultRegionLabel: isPublicCloudDeployment ? 'PUBLIC CENTRAL SERVER' : 'LOCAL / CENTRAL SERVER',
    isDeveloperSession: isServerVerifiedDeveloperToken,
    isDeveloperPlayerId,
    partyManager,
    getSocketsForPlayer: (pid) => socialManager.getSocketsForPlayer(pid),
    onPartyTicketChanged: (partyId, ticketId, status) => {
      const res = ticketId
        ? partyManager.attachTicketToParty(partyId, ticketId, status)
        : partyManager.clearTicketFromParty(partyId);
      if (res.ok && res.affectedPlayerIds) {
        emitPartyStateToPlayers(
          res.affectedPlayerIds,
          status === 'searching' || status === 'match_forming' ? 'enter_waiting_screen' : 'none'
        );
      }
    },
  });
  matchmakingService.start();

  const resolvePlayerPresence = (playerId: string): PlayerPresenceStatus => {
    if (!socialManager.isPlayerOnline(playerId)) return 'offline';
    const party = partyManager.getPartyForPlayer(playerId);
    if (party) return 'in_party';
    return 'online';
  };

  const resolveProfileMeta = (playerId: string): { level: number; operatorId: string } => {
    const wallet = economyManager.getOrCreateWallet(playerId);
    return {
      level: Math.max(1, wallet.level || 1),
      operatorId: wallet.equipped?.character_skin || 'char_vanguard_default',
    };
  };

  const buildPartyProfileInput = (playerId: string): PartyMemberProfileInput | null => {
    const rec = identityStore.getByPlayerId(playerId);
    if (!rec) return null;
    const wallet = economyManager.getOrCreateWallet(playerId);
    return {
      playerId,
      callsign: rec.displayUsername,
      level: Math.max(1, wallet.level || 1),
      operatorId: wallet.equipped?.character_skin || 'char_vanguard_default',
      weaponId: 'assault_rifle',
      weaponSkin: wallet.equipped?.weapon_skin || 'wrap_factory_slate',
      online: socialManager.isPlayerOnline(playerId),
      presence: resolvePlayerPresence(playerId),
    };
  };

  emitPartyStateToPlayers = (
    playerIds: string[],
    navigationHint?: 'none' | 'enter_party_room' | 'enter_waiting_screen'
  ) => {
    const unique = Array.from(new Set(playerIds.filter(Boolean)));
    for (const pid of unique) {
      const sockIds = socialManager.getSocketsForPlayer(pid);
      if (sockIds.length === 0) continue;
      const partySnap = partyManager.getPartyForPlayer(pid);
      const payload = {
        party:
          partySnap && navigationHint
            ? { ...partySnap, navigationHint }
            : partySnap,
        incomingInvites: partyManager.getPendingInvitesForPlayer(pid),
      };
      for (const sid of sockIds) {
        io.to(sid).emit(SOCKET_EVENTS.PARTY_STATE_UPDATE, payload);
      }
    }
  };

  const emitSocialNotification = (
    playerId: string,
    evt: Omit<SocialNotificationEvent, 'id' | 'timestamp'>
  ) => {
    const sockIds = socialManager.getSocketsForPlayer(playerId);
    if (sockIds.length === 0) return;
    const notification: SocialNotificationEvent = {
      id: `snot_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: Date.now(),
      ...evt,
    };
    for (const sid of sockIds) {
      io.to(sid).emit(SOCKET_EVENTS.SOCIAL_NOTIFICATION, notification);
    }
  };

  // Attach Economy, Gift, Owner Command, Matchmaking & Social Socket.IO handlers
  io.on('connection', (socket) => {
    matchmakingService.attachSocket(socket);
    const resolveSocketIdentity = (rawPayload?: unknown) => {
      const obj = (rawPayload && typeof rawPayload === 'object' ? rawPayload : {}) as Record<string, unknown>;
      const token =
        typeof obj.sessionToken === 'string'
          ? obj.sessionToken
          : typeof socket.handshake?.auth?.sessionToken === 'string'
          ? socket.handshake.auth.sessionToken
          : undefined;
      if (!token) return null;
      return identityStore.validateSession(token);
    };

    const emitSocialStateToPlayer = (playerId: string) => {
      const state = socialManager.getSocialStateForPlayer(playerId);
      const sockIds = socialManager.getSocketsForPlayer(playerId);
      for (const sid of sockIds) {
        io.to(sid).emit(SOCKET_EVENTS.SOCIAL_STATE_RESPONSE, state);
      }
    };

    let boundPlayerId: string | null = null;
    const bindIdentityToSocket = (playerId: string) => {
      boundPlayerId = playerId;
      socialManager.registerOnlineSocket(socket.id, playerId);
      const profile = buildPartyProfileInput(playerId);
      if (profile) {
        const reconnected = partyManager.handlePlayerReconnect(profile);
        if (reconnected?.affectedPlayerIds) {
          emitPartyStateToPlayers(reconnected.affectedPlayerIds);
        }
      }
    };

    const initialIdentity = resolveSocketIdentity();
    if (initialIdentity) {
      bindIdentityToSocket(initialIdentity.playerId);
    }

    socket.on(SOCKET_EVENTS.OWNER_SUBSCRIBE, (raw: unknown) => {
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const token =
        typeof obj.sessionToken === 'string'
          ? obj.sessionToken
          : typeof socket.handshake?.auth?.sessionToken === 'string'
          ? socket.handshake.auth.sessionToken
          : '';
      const check = platformStore.verifyOwnerSession(token);
      if (check.authorized) {
        socket.join(OWNER_COMMAND_ROOM);
        socket.emit(SOCKET_EVENTS.OWNER_TELEMETRY_EVENT, {
          ok: true,
          subscribed: true,
          timestamp: Date.now(),
        });
      }
    });

    socket.on(SOCKET_EVENTS.ECONOMY_SYNC_REQUEST, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const wallet = economyManager.getOrCreateWallet(identity.playerId, {
        xp: typeof obj.xp === 'number' ? obj.xp : undefined,
      });
      socket.emit(SOCKET_EVENTS.ECONOMY_STATE_UPDATE, wallet);
    });

    socket.on(SOCKET_EVENTS.ECONOMY_PURCHASE_COSMETIC, async (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) {
        socket.emit(SOCKET_EVENTS.ECONOMY_ACTION_RESULT, {
          ok: false,
          status: 'invalid_session',
          message: 'Active operator session required.',
        });
        return;
      }
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const result = await economyManager.purchaseOrEquipCosmetic({
        playerId: identity.playerId,
        cosmeticId: String(obj.cosmeticId || ''),
        currency: obj.currency === 'diamonds' ? 'diamonds' : 'coins',
        targetWeaponId: typeof obj.targetWeaponId === 'string' ? obj.targetWeaponId : undefined,
        transactionId: String(obj.transactionId || `tx_${Date.now()}`),
        expectedPrice: typeof obj.expectedPrice === 'number' ? obj.expectedPrice : undefined,
      });
      socket.emit(SOCKET_EVENTS.ECONOMY_ACTION_RESULT, result);
      if (result.wallet) {
        socket.emit(SOCKET_EVENTS.ECONOMY_STATE_UPDATE, result.wallet);
      }
    });

    socket.on(SOCKET_EVENTS.ECONOMY_PURCHASE_BUNDLE, async (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) {
        socket.emit(SOCKET_EVENTS.ECONOMY_ACTION_RESULT, {
          ok: false,
          status: 'invalid_session',
          message: 'Active operator session required.',
        });
        return;
      }
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const result = await economyManager.purchaseSupplyBundle({
        playerId: identity.playerId,
        bundleId: String(obj.bundleId || ''),
        transactionId: String(obj.transactionId || `tx_${Date.now()}`),
      });
      socket.emit(SOCKET_EVENTS.ECONOMY_ACTION_RESULT, result);
      if (result.wallet) {
        socket.emit(SOCKET_EVENTS.ECONOMY_STATE_UPDATE, result.wallet);
      }
    });

    socket.on(SOCKET_EVENTS.ECONOMY_REDEEM_CODE, async (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) {
        socket.emit(SOCKET_EVENTS.ECONOMY_ACTION_RESULT, {
          ok: false,
          status: 'invalid_session',
          message: 'Active operator session required.',
        });
        return;
      }
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const result = await economyManager.redeemPromotionalCode({
        playerId: identity.playerId,
        username: identity.displayUsername,
        rawCode: String(obj.code || ''),
        transactionId: String(obj.transactionId || `rdm_${Date.now()}`),
      });
      socket.emit(SOCKET_EVENTS.ECONOMY_ACTION_RESULT, result);
      if (result.wallet) {
        socket.emit(SOCKET_EVENTS.ECONOMY_STATE_UPDATE, result.wallet);
      }
    });

    // Social System Events (Rate-Limited)
    socket.on(SOCKET_EVENTS.SOCIAL_STATE_REQUEST, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:state`, 1)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      bindIdentityToSocket(identity.playerId);
      socket.emit(SOCKET_EVENTS.SOCIAL_STATE_RESPONSE, socialManager.getSocialStateForPlayer(identity.playerId));
      socket.emit(SOCKET_EVENTS.PARTY_STATE_UPDATE, {
        party: partyManager.getPartyForPlayer(identity.playerId),
        incomingInvites: partyManager.getPendingInvitesForPlayer(identity.playerId),
      });
    });

    socket.on(SOCKET_EVENTS.SOCIAL_GLOBAL_CHAT_SEND, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:chat`, 2)) {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'global',
          code: 'RATE_LIMITED',
          message: 'Sending messages too quickly. Please wait a moment.',
        });
        return;
      }
      if (!platformStore.getConfig().globalChatEnabled) {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'global',
          code: 'CHAT_DISABLED',
          message: 'Global chat is currently disabled by server administrators.',
        });
        return;
      }
      const identity = resolveSocketIdentity(raw);
      if (!identity) {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'global',
          code: 'UNAUTHORIZED',
          message: 'Active operator session required to send chat messages.',
        });
        return;
      }
      const auth = platformStore.authenticateSession(identity.sessionToken);
      if (!auth.authenticated || auth.account?.status === 'muted') {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'global',
          code: 'ACCOUNT_MUTED',
          message: 'Your account is currently muted from Global Chat.',
        });
        return;
      }

      bindIdentityToSocket(identity.playerId);
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = socialManager.postGlobalMessage(identity.playerId, obj.text);
      if (res.ok && res.entry) {
        // Filter out recipients who blocked or muted the sender
        for (const [sid, s] of io.sockets.sockets.entries()) {
          const recipientToken =
            typeof s.handshake?.auth?.sessionToken === 'string'
              ? s.handshake.auth.sessionToken
              : undefined;
          const recipient = recipientToken ? identityStore.validateSession(recipientToken) : null;
          if (
            recipient &&
            (socialManager.isBlockedEitherWay(identity.playerId, recipient.playerId) ||
              socialManager.isMutedBy(recipient.playerId, identity.playerId))
          ) {
            continue;
          }
          io.to(sid).emit(SOCKET_EVENTS.SOCIAL_GLOBAL_CHAT_BROADCAST, res.entry);
        }
      } else {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'global',
          code: 'MESSAGE_REJECTED',
          message: res.message || 'Unable to send global message.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.SOCIAL_DM_SEND, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:dm`, 2)) {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'dm',
          code: 'RATE_LIMITED',
          message: 'Sending direct messages too quickly. Please wait a moment.',
        });
        return;
      }
      const identity = resolveSocketIdentity(raw);
      if (!identity) {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'dm',
          code: 'UNAUTHORIZED',
          message: 'Active operator session required.',
        });
        return;
      }
      bindIdentityToSocket(identity.playerId);
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const toPlayerId = String(obj.toPlayerId || '');
      const res = socialManager.sendDirectMessage(identity.playerId, toPlayerId, obj.text);
      if (res.ok && res.entry) {
        const senderSockets = socialManager.getSocketsForPlayer(identity.playerId);
        const recipientSockets = socialManager.getSocketsForPlayer(toPlayerId);
        for (const sid of [...senderSockets, ...recipientSockets]) {
          io.to(sid).emit(SOCKET_EVENTS.SOCIAL_DM_RECEIVE, res.entry);
        }
        emitSocialNotification(toPlayerId, {
          kind: 'direct_message',
          title: `DM from ${identity.displayUsername}`,
          message: res.entry.text.slice(0, 96),
          actorPlayerId: identity.playerId,
          actorCallsign: identity.displayUsername,
        });
      } else {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'dm',
          code: 'DM_REJECTED',
          message: res.message || 'Direct message could not be delivered.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.SOCIAL_DM_MARK_READ, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const peerPlayerId = String(obj.peerPlayerId || '');
      if (!peerPlayerId) return;
      const marked = socialManager.markDirectMessagesRead(identity.playerId, peerPlayerId);
      if (marked > 0) {
        emitSocialStateToPlayer(identity.playerId);
      }
    });

    socket.on(SOCKET_EVENTS.SOCIAL_PLAYER_SEARCH, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:search`, 1)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const results = socialManager.searchPlayers(String(obj.query || ''), identity.playerId);
      socket.emit(SOCKET_EVENTS.SOCIAL_PLAYER_SEARCH_RESPONSE, { results });
    });

    socket.on(SOCKET_EVENTS.SOCIAL_DISCOVERY_REQUEST, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:disc`, 1)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      bindIdentityToSocket(identity.playerId);
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const rawFilter = String(obj.filter || 'recommended');
      const filter: OperativeDiscoveryFilter =
        rawFilter === 'online' || rawFilter === 'all' || rawFilter === 'recent_teammates'
          ? rawFilter
          : 'recommended';
      const response = socialManager.discoverOperatives(identity.playerId, {
        filter,
        query: typeof obj.query === 'string' ? obj.query : '',
        page: typeof obj.page === 'number' ? obj.page : 1,
        pageSize: typeof obj.pageSize === 'number' ? obj.pageSize : 12,
        getPresence: resolvePlayerPresence,
        getProfileMeta: resolveProfileMeta,
      });
      socket.emit(SOCKET_EVENTS.SOCIAL_DISCOVERY_RESPONSE, response);
    });

    socket.on(SOCKET_EVENTS.SOCIAL_FRIEND_REQUEST_SEND, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:freq`, 2)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = socialManager.sendFriendRequest(identity.playerId, String(obj.targetQueryOrId || ''));
      emitSocialStateToPlayer(identity.playerId);
      if (res.targetPlayerId) {
        emitSocialStateToPlayer(res.targetPlayerId);
        if (res.ok) {
          emitSocialNotification(res.targetPlayerId, {
            kind: res.code === 'MUTUAL_ACCEPTED' ? 'friend_accepted' : 'friend_request',
            title:
              res.code === 'MUTUAL_ACCEPTED'
                ? 'Friend Request Accepted'
                : 'New Friend Request',
            message:
              res.code === 'MUTUAL_ACCEPTED'
                ? `You and ${identity.displayUsername} are now friends.`
                : `${identity.displayUsername} sent you a friend request.`,
            actorPlayerId: identity.playerId,
            actorCallsign: identity.displayUsername,
          });
        }
      }
      if (!res.ok) {
        socket.emit(SOCKET_EVENTS.SOCIAL_CHAT_ERROR, {
          channel: 'friends',
          code: res.code || 'FRIEND_REQUEST_FAILED',
          message: res.message,
        });
      }
    });

    socket.on(SOCKET_EVENTS.SOCIAL_FRIEND_REQUEST_CANCEL, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:fcanc`, 1)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = socialManager.cancelFriendRequest(identity.playerId, String(obj.requestId || ''));
      emitSocialStateToPlayer(identity.playerId);
      if (res.targetPlayerId) {
        emitSocialStateToPlayer(res.targetPlayerId);
      }
    });

    socket.on(SOCKET_EVENTS.SOCIAL_FRIEND_REQUEST_RESPOND, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:fresp`, 1)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const accept = Boolean(obj.accept);
      const res = socialManager.respondFriendRequest(
        identity.playerId,
        String(obj.requestId || ''),
        accept
      );
      emitSocialStateToPlayer(identity.playerId);
      if (res.otherPlayerId) {
        emitSocialStateToPlayer(res.otherPlayerId);
        if (res.ok && accept) {
          emitSocialNotification(res.otherPlayerId, {
            kind: 'friend_accepted',
            title: 'Friend Request Accepted',
            message: `${identity.displayUsername} accepted your friend request.`,
            actorPlayerId: identity.playerId,
            actorCallsign: identity.displayUsername,
          });
        }
      }
    });

    socket.on(SOCKET_EVENTS.SOCIAL_FRIEND_REMOVE, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:frem`, 2)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const friendId = String(obj.friendPlayerId || '');
      socialManager.removeFriend(identity.playerId, friendId);
      emitSocialStateToPlayer(identity.playerId);
      emitSocialStateToPlayer(friendId);
    });

    socket.on(SOCKET_EVENTS.SOCIAL_PARTY_INVITE_SEND, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:pinv`, 2)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const toPlayerId = String(obj.toPlayerId || '');
      const res = socialManager.sendPartyInvite({
        fromPlayerId: identity.playerId,
        toPlayerId,
        roomId: String(obj.roomId || ''),
        roomName: String(obj.roomName || 'Tactical Room'),
        mode: String(obj.mode || 'FFA'),
        mapName: String(obj.mapName || 'Neon Foundry'),
      });
      if (res.ok && res.invite) {
        const targetSockets = socialManager.getSocketsForPlayer(toPlayerId);
        for (const sid of targetSockets) {
          io.to(sid).emit(SOCKET_EVENTS.SOCIAL_PARTY_INVITE_RECEIVE, res.invite);
        }
        emitSocialStateToPlayer(toPlayerId);
      }
    });

    socket.on(SOCKET_EVENTS.SOCIAL_PARTY_INVITE_RESPOND, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:presp`, 1)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      socialManager.respondPartyInvite(
        identity.playerId,
        String(obj.inviteId || ''),
        Boolean(obj.accept)
      );
      emitSocialStateToPlayer(identity.playerId);
    });

    socket.on(SOCKET_EVENTS.SOCIAL_MODERATION_ACTION, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`soc:${socket.id}:mod`, 2)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const action = String(obj.action || '') as 'block' | 'unblock' | 'mute' | 'unmute' | 'report';
      const targetPlayerId = String(obj.targetPlayerId || '');
      socialManager.performModeration({
        actorPlayerId: identity.playerId,
        targetPlayerId,
        action,
        reason: typeof obj.reason === 'string' ? obj.reason : undefined,
      });
      emitSocialStateToPlayer(identity.playerId);
    });

    // ================= DEDICATED 8-PLAYER PARTY SYSTEM EVENTS =================
    socket.on(SOCKET_EVENTS.PARTY_STATE_REQUEST, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      bindIdentityToSocket(identity.playerId);
      // Reattach reconnected mobile/desktop sockets to any active shared matchmaking ticket
      matchmakingService.reattachPlayerSocket(identity.playerId, socket);
      socket.emit(SOCKET_EVENTS.PARTY_STATE_UPDATE, {
        party: partyManager.getPartyForPlayer(identity.playerId),
        incomingInvites: partyManager.getPendingInvitesForPlayer(identity.playerId),
      });
    });

    socket.on(SOCKET_EVENTS.PARTY_CREATE, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`pty:${socket.id}:create`, 2)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      bindIdentityToSocket(identity.playerId);
      const profile = buildPartyProfileInput(identity.playerId);
      if (!profile) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const mode = (obj.mode as GameMode) || GameMode.TDM;
      const res = partyManager.createParty(profile, mode);
      if (res.ok && res.affectedPlayerIds) {
        emitPartyStateToPlayers(res.affectedPlayerIds);
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'PARTY_CREATE_FAILED',
          message: res.message || 'Unable to create party.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_LEAVE, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const res = partyManager.leaveParty(identity.playerId);
      if (res.affectedPlayerIds) {
        emitPartyStateToPlayers(res.affectedPlayerIds);
      }
      if (res.newLeaderPlayerId) {
        emitSocialNotification(res.newLeaderPlayerId, {
          kind: 'party_leader_transferred',
          title: 'Party Leadership Transferred',
          message: 'You are now the Party Leader.',
          actorPlayerId: identity.playerId,
          actorCallsign: identity.displayUsername,
          partyId: res.party?.partyId,
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_INVITE_SEND, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`pty:${socket.id}:inv`, 2)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      bindIdentityToSocket(identity.playerId);
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const targetPlayerId = String(obj.toPlayerId || '').trim();
      const actorProfile = buildPartyProfileInput(identity.playerId);
      const targetProfile = buildPartyProfileInput(targetPlayerId);
      if (!actorProfile || !targetProfile) {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: 'PLAYER_NOT_FOUND',
          message: 'Target operative could not be found.',
        });
        return;
      }
      const res = partyManager.sendInvite({
        actor: actorProfile,
        target: targetProfile,
        isBlocked: socialManager.isBlockedEitherWay(identity.playerId, targetPlayerId),
      });
      if (res.ok && res.invite && res.affectedPlayerIds) {
        emitPartyStateToPlayers(res.affectedPlayerIds);
        const targetSockets = socialManager.getSocketsForPlayer(targetPlayerId);
        for (const sid of targetSockets) {
          io.to(sid).emit(SOCKET_EVENTS.PARTY_INVITE_RECEIVED, res.invite);
        }
        emitSocialNotification(targetPlayerId, {
          kind: 'party_invite',
          title: 'Party Invitation',
          message: `${identity.displayUsername} invited you to join their squad (${res.invite.memberCount}/${res.invite.maxSize}).`,
          actorPlayerId: identity.playerId,
          actorCallsign: identity.displayUsername,
          inviteId: res.invite.inviteId,
          partyId: res.invite.partyId,
        });
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'PARTY_INVITE_FAILED',
          message: res.message || 'Unable to send party invite.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_INVITE_REVOKE, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = partyManager.revokeInvite(identity.playerId, String(obj.inviteId || ''));
      if (res.ok && res.affectedPlayerIds) {
        emitPartyStateToPlayers(res.affectedPlayerIds);
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'REVOKE_FAILED',
          message: res.message || 'Could not revoke invitation.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_INVITE_RESPOND, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      bindIdentityToSocket(identity.playerId);
      const profile = buildPartyProfileInput(identity.playerId);
      if (!profile) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = partyManager.respondToInvite(profile, String(obj.inviteId || ''), Boolean(obj.accept));
      if (res.ok && res.affectedPlayerIds) {
        emitPartyStateToPlayers(
          res.affectedPlayerIds,
          Boolean(obj.accept) ? 'enter_party_room' : 'none'
        );
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'INVITE_RESPONSE_FAILED',
          message: res.message || 'Unable to respond to party invitation.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_SET_READY, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = partyManager.setMemberReady(identity.playerId, Boolean(obj.ready));
      if (res.ok && res.affectedPlayerIds) {
        emitPartyStateToPlayers(res.affectedPlayerIds);
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'READY_FAILED',
          message: res.message || 'Unable to update ready state.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_UPDATE_CONFIG, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const requestedMapPref = typeof obj.mapPreference === 'string' ? obj.mapPreference.trim() : undefined;
      const token =
        typeof obj.sessionToken === 'string'
          ? obj.sessionToken
          : typeof socket.handshake?.auth?.sessionToken === 'string'
          ? socket.handshake.auth.sessionToken
          : undefined;
      const isDev = isServerVerifiedDeveloperToken(token);
      if (requestedMapPref && requestedMapPref !== 'any' && isDeveloperOnlyMap(requestedMapPref)) {
        const access = canAccessMap(
          requestedMapPref,
          resolveMapAccessRole({ isAuthenticated: true, isDeveloper: isDev })
        );
        if (!access.allowed) {
          socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
            code: access.code || 'MAP_UNDER_CONSTRUCTION',
            message:
              access.message ||
              'This battlefield is currently under construction and unavailable for public play.',
          });
          return;
        }
      }
      const res = partyManager.updateConfig(identity.playerId, {
        mode: typeof obj.mode === 'string' ? (obj.mode as GameMode) : undefined,
        mapPreference: requestedMapPref,
        allowDeveloperOnlyMaps: isDev,
      });
      if (res.ok && res.affectedPlayerIds) {
        emitPartyStateToPlayers(res.affectedPlayerIds);
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'CONFIG_FAILED',
          message: res.message || 'Unable to update party configuration.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_KICK_MEMBER, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = partyManager.kickMember(identity.playerId, String(obj.targetPlayerId || ''));
      if (res.ok && res.affectedPlayerIds) {
        emitPartyStateToPlayers(res.affectedPlayerIds);
        if (res.kickedPlayerId) {
          emitSocialNotification(res.kickedPlayerId, {
            kind: 'party_kicked',
            title: 'Removed from Party',
            message: `${identity.displayUsername} removed you from the squad.`,
            actorPlayerId: identity.playerId,
            actorCallsign: identity.displayUsername,
          });
        }
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'KICK_FAILED',
          message: res.message || 'Unable to kick member.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_TRANSFER_LEADER, (raw: unknown) => {
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = partyManager.transferLeadership(identity.playerId, String(obj.targetPlayerId || ''));
      if (res.ok && res.affectedPlayerIds) {
        emitPartyStateToPlayers(res.affectedPlayerIds);
        if (res.newLeaderPlayerId) {
          emitSocialNotification(res.newLeaderPlayerId, {
            kind: 'party_leader_transferred',
            title: 'You Are Now Party Leader',
            message: `${identity.displayUsername} transferred squad leadership to you.`,
            actorPlayerId: identity.playerId,
            actorCallsign: identity.displayUsername,
            partyId: res.party?.partyId,
          });
        }
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'TRANSFER_FAILED',
          message: res.message || 'Unable to transfer leadership.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_CHAT_SEND, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`pty:${socket.id}:chat`, 2)) {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: 'RATE_LIMITED',
          message: 'Please wait a moment before sending another party message.',
        });
        return;
      }
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const res = partyManager.sendPartyChatMessage(identity.playerId, obj.text);
      if (res.ok && res.chatMessage && res.affectedPlayerIds) {
        for (const pid of res.affectedPlayerIds) {
          const sids = socialManager.getSocketsForPlayer(pid);
          for (const sid of sids) {
            io.to(sid).emit(SOCKET_EVENTS.PARTY_CHAT_RECEIVE, res.chatMessage);
          }
        }
        emitPartyStateToPlayers(res.affectedPlayerIds);
      } else {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: res.code || 'PARTY_CHAT_FAILED',
          message: res.message || 'Unable to send party message.',
        });
      }
    });

    socket.on(SOCKET_EVENTS.PARTY_LAUNCH_MATCHMAKING, (raw: unknown) => {
      if (!socialSocketLimiter.allow(`pty:${socket.id}:launch`, 3)) return;
      const identity = resolveSocketIdentity(raw);
      if (!identity) return;
      const validation = partyManager.validatePartyForMatchmakingLaunch(identity.playerId);
      if (!validation.ok || !validation.party) {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: validation.code || 'PARTY_LAUNCH_BLOCKED',
          message: validation.message || 'Party is not ready for matchmaking.',
        });
        return;
      }

      const party = validation.party;
      const queueMembers: Array<{
        socketId: string;
        playerId: string;
        displayName: string;
        level: number;
        operatorId: string;
        weaponId: WeaponId;
        weaponSkin: string;
        isPartyLeader: boolean;
        isDeveloper: boolean;
      }> = [];

      const rawObj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const leaderToken =
        typeof rawObj.sessionToken === 'string'
          ? rawObj.sessionToken
          : typeof socket.handshake?.auth?.sessionToken === 'string'
          ? socket.handshake.auth.sessionToken
          : undefined;
      const leaderIsDev = isServerVerifiedDeveloperToken(leaderToken);

      for (const m of party.members) {
        const sids = socialManager.getSocketsForPlayer(m.playerId);
        const primarySid = sids[sids.length - 1];
        if (!primarySid) {
          socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
            code: 'MEMBER_OFFLINE',
            message: `${m.callsign} does not have an active server connection.`,
          });
          return;
        }
        const wallet = economyManager.getOrCreateWallet(m.playerId);
        const safeWeaponId: WeaponId = isValidWeaponId(m.weaponId) ? m.weaponId : 'assault_rifle';
        const memberSock = io.sockets.sockets.get(primarySid);
        const memberHsToken =
          typeof memberSock?.handshake?.auth?.sessionToken === 'string'
            ? memberSock.handshake.auth.sessionToken
            : undefined;
        const memberIsDev =
          m.playerId === identity.playerId
            ? leaderIsDev
            : isServerVerifiedDeveloperToken(memberHsToken);
        queueMembers.push({
          socketId: primarySid,
          playerId: m.playerId,
          displayName: m.callsign,
          level: Math.max(1, wallet.level || m.level || 1),
          operatorId: wallet.equipped?.character_skin || m.operatorId || 'char_vanguard_default',
          weaponId: safeWeaponId,
          weaponSkin: wallet.equipped?.weapon_skin || m.weaponSkin || 'wrap_factory_slate',
          isPartyLeader: m.isLeader,
          isDeveloper: memberIsDev,
        });
      }

      const enqueueRes = matchmakingService.enqueuePartyFromPartyManager({
        partyId: party.partyId,
        mode: party.mode,
        mapPreference: party.mapPreference,
        members: queueMembers,
      });

      if (!enqueueRes.ok) {
        socket.emit(SOCKET_EVENTS.PARTY_ACTION_ERROR, {
          code: enqueueRes.code || 'MATCHMAKING_LAUNCH_FAILED',
          message: enqueueRes.message || 'Unable to launch party matchmaking.',
        });
      }
    });

    socket.on('disconnect', () => {
      socialSocketLimiter.removeClient(`soc:${socket.id}:`);
      socialSocketLimiter.removeClient(`pty:${socket.id}:`);
      socialManager.unregisterSocket(socket.id);
      if (boundPlayerId && !socialManager.isPlayerOnline(boundPlayerId)) {
        const disconnected = partyManager.handlePlayerDisconnect(boundPlayerId);
        if (disconnected?.affectedPlayerIds) {
          emitPartyStateToPlayers(disconnected.affectedPlayerIds);
          if (disconnected.newLeaderPlayerId) {
            emitSocialNotification(disconnected.newLeaderPlayerId, {
              kind: 'party_leader_transferred',
              title: 'Party Leader Disconnected',
              message: 'Leadership automatically transferred to you.',
              partyId: disconnected.party?.partyId,
            });
          }
        }
      }
    });
  });

  app.get('/api/health', (_req, res) => {
    const metrics = capacityGuard.getHealthMetrics(platformStore.getConfig().maintenanceMode);
    res.status(metrics.status === 'degraded' ? 503 : 200).json(metrics);
  });

  // Player Identity & Global Uniqueness Endpoints
  app.get('/api/identity/session', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({
        authenticated: false,
        message: 'No active operator session found.',
      });
      return;
    }
    const { account, wallet, profile } = auth;
    const effectiveTier = platformStore.getEffectiveTier(account);
    res.json({
      authenticated: true,
      valid: true,
      playerId: account.playerId,
      username: account.username,
      displayName: account.displayName || account.username,
      normalizedUsername: account.normalizedUsername,
      email: account.email,
      emailVerified: account.emailVerified,
      accountType: account.accountType,
      role: account.role,
      tier: effectiveTier,
      tierExpiresAtMs: account.tierExpiresAtMs,
      unlimitedWallet: Boolean(account.unlimitedWallet),
      isOwner: account.role === 'owner' && platformStore.isOwnerEmail(account.normalizedEmail),
      isCreator: effectiveTier === 'creator' || effectiveTier === 'owner',
      status: account.status,
      sessionToken: token,
      wallet,
      profile,
      pendingGifts: platformStore.listPendingGiftsForPlayer(account.playerId),
    });
  });

  app.post('/api/identity/check', (req, res) => {
    const clientIp = req.ip || 'local';
    if (!apiLimiter.allow(`check:${clientIp}`, 1)) {
      res.status(429).json({
        valid: false,
        available: false,
        code: 'RATE_LIMITED',
        message: 'Too many availability checks. Please wait a moment.',
      });
      return;
    }
    const { username, sessionToken, excludePlayerId } = (req.body || {}) as {
      username?: unknown;
      sessionToken?: unknown;
      excludePlayerId?: unknown;
    };
    const existing = identityStore.validateSession(sessionToken);
    const exId =
      existing?.playerId || (typeof excludePlayerId === 'string' ? excludePlayerId : undefined);
    const result = identityStore.checkAvailability(username, exId);
    res.json(result);
  });

  app.post('/api/identity/register', (req, res) => {
    const clientIp = req.ip || 'local';
    if (!apiLimiter.allow(`reg:${clientIp}`, 2)) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Too many registration attempts. Please wait a moment.',
      });
      return;
    }
    const { username, existingToken } = (req.body || {}) as {
      username?: unknown;
      existingToken?: unknown;
    };
    const result = identityStore.registerOrUpdateUsername(username, existingToken);
    if (!result.ok || !result.record) {
      const status = result.reason === 'USERNAME_TAKEN' ? 409 : 400;
      res.status(status).json({
        ok: false,
        code: result.reason,
        reason: result.reason,
        message: result.message,
      });
      return;
    }
    const wallet = economyManager.getOrCreateWallet(result.record.playerId);
    platformStore.authenticateSession(result.record.sessionToken);
    res.status(201).json({
      ok: true,
      playerId: result.record.playerId,
      username: result.record.displayUsername,
      normalizedUsername: result.record.normalizedUsername,
      sessionToken: result.record.sessionToken,
      wallet,
    });
  });

  app.post('/api/identity/rename', (req, res) => {
    const clientIp = req.ip || 'local';
    if (!apiLimiter.allow(`rename:${clientIp}`, 2)) {
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        message: 'Too many rename attempts. Please wait a moment.',
      });
      return;
    }
    const token = extractBearerOrToken(req);
    const { username, newUsername } = (req.body || {}) as {
      username?: unknown;
      newUsername?: unknown;
    };
    const result = identityStore.rename(token, username || newUsername);
    if (!result.ok || !result.identity) {
      const status =
        result.code === 'USERNAME_TAKEN'
          ? 409
          : result.code === 'INVALID_SESSION'
          ? 401
          : 400;
      res.status(status).json({
        ok: false,
        code: result.code,
        message: result.message,
      });
      return;
    }

    gameServer.syncPlayerRename(result.identity.playerId, result.identity.displayUsername);

    res.json({
      ok: true,
      playerId: result.identity.playerId,
      username: result.identity.displayUsername,
      normalizedUsername: result.identity.normalizedUsername,
      sessionToken: result.identity.sessionToken,
    });
  });

  // ================= COMPLETE ACCOUNT & GUEST AUTHENTICATION ENDPOINTS (PARTS 3, 4, 5, 6) =================
  app.post('/api/auth/signup', (req, res) => {
    const clientIp = req.ip || 'local';
    const authSlot = capacityGuard.tryAcquireAuthSlot();
    if (!authSlot.allowed) {
      res.setHeader('Retry-After', String(authSlot.retryAfterSec || 2));
      res.status(503).json({
        ok: false,
        reason: 'SERVER_BUSY',
        message: 'Authentication service busy. Please retry in a moment.',
      });
      return;
    }
    try {
      if (!authLimiter.allow(`signup:${clientIp}`, 2)) {
        res.status(429).json({
          ok: false,
          reason: 'RATE_LIMITED',
          message: 'Too many signup attempts. Please wait a moment.',
        });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const result = platformStore.registerAccount({
        email: body.email,
        username: body.username,
        password: body.password,
        confirmPassword: body.confirmPassword,
        acceptTerms: body.acceptTerms !== false,
        deviceLabel: typeof body.deviceLabel === 'string' ? body.deviceLabel : 'Web Client',
        ipHint: clientIp,
        userAgent: String(req.headers['user-agent'] || 'Browser'),
      });
      if (result.ok && result.account) {
        economyManager.markAccountFounders100Eligible(result.account.playerId);
        broadcastOwnerDirectoryUpdate('account_registered', result.account.playerId);
      }
      res.status(result.ok ? 201 : 400).json(result);
    } finally {
      capacityGuard.releaseAuthSlot();
    }
  });

  app.post('/api/auth/verify-email', (req, res) => {
    const clientIp = req.ip || 'local';
    if (!authLimiter.allow(`verify:${clientIp}`, 2)) {
      res.status(429).json({
        ok: false,
        reason: 'RATE_LIMITED',
        message: 'Too many verification attempts. Please wait a moment.',
      });
      return;
    }
    const token = extractBearerOrToken(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.verifyEmail({
      sessionToken: token,
      email: typeof body.email === 'string' ? body.email : undefined,
      codeOrToken: String(body.code || body.token || body.codeOrToken || ''),
    });
    res.status(result.ok ? 200 : 400).json({
      ...result,
      isOwner: Boolean(
        result.account?.role === 'owner' &&
          platformStore.isOwnerEmail(result.account?.normalizedEmail)
      ),
    });
  });

  app.post('/api/auth/resend-verification', (req, res) => {
    const clientIp = req.ip || 'local';
    if (!authLimiter.allow(`resend:${clientIp}`, 3)) {
      res.status(429).json({
        ok: false,
        reason: 'RATE_LIMITED',
        message: 'Too many verification code requests. Please wait a moment.',
      });
      return;
    }
    const token = extractBearerOrToken(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.resendVerificationCode({
      sessionToken: token,
      email: typeof body.email === 'string' ? body.email : undefined,
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/auth/login', (req, res) => {
    const clientIp = req.ip || 'local';
    const authSlot = capacityGuard.tryAcquireAuthSlot();
    if (!authSlot.allowed) {
      res.setHeader('Retry-After', String(authSlot.retryAfterSec || 2));
      res.status(503).json({
        ok: false,
        reason: 'SERVER_BUSY',
        message: 'Login service under peak load. Please retry in a moment.',
      });
      return;
    }
    try {
      if (!authLimiter.allow(`login:${clientIp}`, 1)) {
        res.status(429).json({
          ok: false,
          reason: 'RATE_LIMITED',
          message: 'Too many login attempts. Please wait a few seconds.',
        });
        return;
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const result = platformStore.loginAccount({
        identifier: body.identifier || body.email || body.username,
        password: body.password,
        rememberMe: body.rememberMe !== false,
        deviceLabel: typeof body.deviceLabel === 'string' ? body.deviceLabel : 'Web Client',
        ipHint: clientIp,
        userAgent: String(req.headers['user-agent'] || 'Browser'),
      });
      if (result.ok && result.account) {
        broadcastOwnerDirectoryUpdate('account_login', result.account.playerId);
      }
      res.status(result.ok ? 200 : 401).json({
        ...result,
        isOwner: Boolean(
          result.account?.role === 'owner' &&
            platformStore.isOwnerEmail(result.account?.normalizedEmail)
        ),
      });
    } finally {
      capacityGuard.releaseAuthSlot();
    }
  });

  app.get('/api/auth/owner-setup-status', (_req, res) => {
    res.json({
      ok: true,
      needsPasswordSetup: platformStore.isOwnerPasswordSetupRequired(),
    });
  });

  app.post('/api/auth/owner-first-setup', (req, res) => {
    const clientIp = req.ip || 'local';
    if (!authLimiter.allow(`owner_setup:${clientIp}`, 1)) {
      res.status(429).json({
        ok: false,
        reason: 'RATE_LIMITED',
        message: 'Too many setup attempts. Please wait a few seconds.',
      });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.completeFirstTimeOwnerPasswordSetup({
      email: body.email,
      newPassword: body.newPassword || body.password,
      rememberMe: body.rememberMe !== false,
      deviceLabel: typeof body.deviceLabel === 'string' ? body.deviceLabel : 'Owner Console',
      ipHint: clientIp,
      userAgent: String(req.headers['user-agent'] || 'Browser'),
    });
    if (result.ok && result.account) {
      broadcastOwnerDirectoryUpdate('owner_setup_completed', result.account.playerId);
    }
    const statusCode = result.ok
      ? 200
      : result.reason === 'SETUP_ALREADY_COMPLETED'
      ? 403
      : 400;
    res.status(statusCode).json(result);
  });

  app.post('/api/auth/guest', (req, res) => {
    const clientIp = req.ip || 'local';
    if (!authLimiter.allow(`guest:${clientIp}`, 1)) {
      res.status(429).json({
        ok: false,
        reason: 'RATE_LIMITED',
        message: 'Too many guest session requests. Please wait a moment.',
      });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.createGuestSession({
      preferredCallsign: body.callsign || body.username,
      deviceLabel: typeof body.deviceLabel === 'string' ? body.deviceLabel : 'Guest Client',
      ipHint: clientIp,
      userAgent: String(req.headers['user-agent'] || 'Browser'),
    });
    if (result.ok && result.account) {
      broadcastOwnerDirectoryUpdate('guest_created', result.account.playerId);
    }
    res.status(result.ok ? 201 : 400).json(result);
  });

  app.post('/api/auth/upgrade-guest', (req, res) => {
    const token = extractBearerOrToken(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.upgradeGuestToRegisteredAccount({
      guestSessionToken: token || body.guestSessionToken,
      email: body.email,
      username: body.username,
      password: body.password,
      confirmPassword: body.confirmPassword,
      deviceLabel: typeof body.deviceLabel === 'string' ? body.deviceLabel : 'Upgraded Client',
      ipHint: req.ip || 'local',
      userAgent: String(req.headers['user-agent'] || 'Browser'),
    });
    if (result.ok && result.account) {
      economyManager.markAccountFounders100Eligible(result.account.playerId);
      gameServer.syncPlayerRename(result.account.playerId, result.account.username);
      broadcastOwnerDirectoryUpdate('guest_upgraded', result.account.playerId);
    }
    res.status(result.ok ? 200 : 400).json(result);
  });

  // Exchange a client Firebase ID token for an authoritative Operation Zero session
  app.post('/api/auth/firebase/exchange', async (req, res) => {
    const clientIp = req.ip || 'local';
    if (!authLimiter.allow(`fb_auth:${clientIp}`, 2)) {
      res.status(429).json({
        ok: false,
        reason: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Wait a moment and try again.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const idToken = typeof body.idToken === 'string' ? body.idToken : '';
    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified.ok) {
      res.status(401).json({
        ok: false,
        reason: verified.code,
        message: verified.message,
      });
      return;
    }

    const guestToken = extractBearerOrToken(req) ||
      (typeof body.guestSessionToken === 'string' ? body.guestSessionToken : undefined);

    const result = platformStore.authenticateWithFirebaseIdentity({
      firebaseUid: verified.identity.uid,
      email: verified.identity.email,
      emailVerified: verified.identity.emailVerified,
      provider: verified.identity.provider,
      preferredUsername:
        typeof body.preferredUsername === 'string'
          ? body.preferredUsername
          : verified.identity.displayName,
      guestSessionToken: guestToken,
      deviceLabel:
        typeof body.deviceLabel === 'string' ? body.deviceLabel : 'Firebase Tactical Client',
      ipHint: clientIp,
      userAgent: String(req.headers['user-agent'] || 'Browser'),
    });

    if (result.ok && result.account) {
      if (result.isNewAccount || result.linkedExisting) {
        economyManager.markAccountFounders100Eligible(result.account.playerId);
      }
      broadcastOwnerDirectoryUpdate(
        result.isNewAccount ? 'firebase_signup' : 'firebase_login',
        result.account.playerId
      );
    }

    res.status(result.ok ? 200 : 400).json(result);
  });

  // Link a Firebase identity to an existing signed-in Operation Zero session (e.g. Guest upgrade)
  app.post('/api/auth/firebase/link', async (req, res) => {
    const token = extractBearerOrToken(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const idToken = typeof body.idToken === 'string' ? body.idToken : '';
    if (!token) {
      res.status(401).json({ ok: false, message: 'Active session required to link Firebase.' });
      return;
    }
    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified.ok) {
      res.status(401).json({
        ok: false,
        reason: verified.code,
        message: verified.message,
      });
      return;
    }
    const result = platformStore.authenticateWithFirebaseIdentity({
      firebaseUid: verified.identity.uid,
      email: verified.identity.email,
      emailVerified: verified.identity.emailVerified,
      provider: verified.identity.provider,
      preferredUsername:
        typeof body.preferredUsername === 'string'
          ? body.preferredUsername
          : verified.identity.displayName,
      guestSessionToken: token,
      deviceLabel:
        typeof body.deviceLabel === 'string' ? body.deviceLabel : 'Firebase Linked Client',
      ipHint: req.ip || 'local',
      userAgent: String(req.headers['user-agent'] || 'Browser'),
    });
    if (result.ok && result.account) {
      broadcastOwnerDirectoryUpdate('firebase_linked', result.account.playerId);
    }
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerOrToken(req);
    const ok = platformStore.logoutSession(token);
    res.json({ ok, message: 'Signed out cleanly.' });
  });

  app.post('/api/auth/logout-all', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    const revokedCount = platformStore.logoutAllSessionsForPlayer(auth.account.playerId);
    res.json({
      ok: true,
      revokedCount,
      message: `Signed out of ${revokedCount} active session(s).`,
    });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const clientIp = req.ip || 'local';
    const body = (req.body || {}) as Record<string, unknown>;
    const emailKey = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!authLimiter.allow(`forgot:${clientIp}`, 3) || (emailKey && !authLimiter.allow(`forgot_em:${emailKey}`, 3))) {
      res.status(429).json({
        ok: false,
        reason: 'RATE_LIMITED',
        message: 'Too many password reset requests. Please wait before trying again.',
      });
      return;
    }
    const result = platformStore.requestPasswordReset(body.email);
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const clientIp = req.ip || 'local';
    const body = (req.body || {}) as Record<string, unknown>;
    const emailKey = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!authLimiter.allow(`reset:${clientIp}`, 3) || (emailKey && !authLimiter.allow(`reset_em:${emailKey}`, 3))) {
      res.status(429).json({
        ok: false,
        reason: 'RATE_LIMITED',
        message: 'Too many password reset confirmation attempts. Please wait a moment.',
      });
      return;
    }
    const result = platformStore.confirmPasswordReset({
      email: body.email,
      codeOrToken: body.code || body.token || body.codeOrToken,
      newPassword: body.newPassword || body.password,
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/auth/change-password', (req, res) => {
    const token = extractBearerOrToken(req);
    if (!token) {
      res.status(401).json({ ok: false, message: 'Session token required.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.changePassword({
      sessionToken: token,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.get('/api/auth/sessions', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    res.json({
      ok: true,
      sessions: platformStore.listActiveSessionsForPlayer(
        auth.account.playerId,
        auth.session?.sessionId
      ),
    });
  });

  app.post('/api/auth/sessions/revoke', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const ok = platformStore.revokeSessionById(
      auth.account.playerId,
      String(body.sessionId || '')
    );
    res.json({
      ok,
      sessions: platformStore.listActiveSessionsForPlayer(
        auth.account.playerId,
        auth.session?.sessionId
      ),
    });
  });

  app.get('/api/auth/export', (req, res) => {
    const token = extractBearerOrToken(req);
    if (!token) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    const exported = platformStore.exportAccountData(token);
    if (!exported) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    res.json({ ok: true, data: exported });
  });

  app.post('/api/auth/delete-account', (req, res) => {
    const token = extractBearerOrToken(req);
    if (!token) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const ok = platformStore.requestAccountDeletion(
      token,
      typeof body.reason === 'string' ? body.reason : undefined
    );
    res.status(ok ? 200 : 400).json({
      ok,
      message: ok ? 'Account deactivated and all sessions revoked.' : 'Could not delete account.',
    });
  });

  // ================= CLOUD PROFILE, REPORTS, ANNOUNCEMENTS & DIAGNOSTICS =================
  app.post('/api/profile/sync', (req, res) => {
    const token = extractBearerOrToken(req);
    if (!token) {
      res.status(401).json({ ok: false, message: 'Session token required.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const synced = platformStore.syncCloudProfile(token, body);
    res.status(synced.ok ? 200 : 401).json(synced);
  });

  app.get('/api/announcements', (_req, res) => {
    res.json({
      ok: true,
      announcements: platformStore.listPublishedAnnouncements(),
    });
  });

  app.get('/api/social/discovery', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, message: 'Active operator session required.' });
      return;
    }
    const rawFilter = typeof req.query.filter === 'string' ? req.query.filter : 'recommended';
    const filter: OperativeDiscoveryFilter =
      rawFilter === 'online' || rawFilter === 'all' || rawFilter === 'recent_teammates'
        ? rawFilter
        : 'recommended';
    const query = typeof req.query.query === 'string' ? req.query.query : '';
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 12;
    const discovery = socialManager.discoverOperatives(identity.playerId, {
      filter,
      query,
      page,
      pageSize,
      getPresence: resolvePlayerPresence,
      getProfileMeta: resolveProfileMeta,
    });
    res.json({ ok: true, ...discovery });
  });

  app.get('/api/reports/my', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    res.json({
      ok: true,
      reports: platformStore.listReportsForPlayer(auth.account.playerId),
    });
  });

  app.post('/api/reports', (req, res) => {
    const token = extractBearerOrToken(req);
    if (!token) {
      res.status(401).json({ ok: false, message: 'Sign in required to submit a report.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.submitPlayerReport({
      sessionToken: token,
      reportedPlayerId: typeof body.reportedPlayerId === 'string' ? body.reportedPlayerId : undefined,
      reportedUsername: typeof body.reportedUsername === 'string' ? body.reportedUsername : undefined,
      category: (body.category as ReportCategory) || 'cheating',
      subject: String(body.subject || ''),
      description: String(body.description || ''),
      roomId: typeof body.roomId === 'string' ? body.roomId : undefined,
      matchMode: typeof body.matchMode === 'string' ? body.matchMode : undefined,
    });
    res.status(result.ok ? 201 : 400).json(result);
  });

  app.post('/api/diagnostics/error', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rec = platformStore.reportError({
      source:
        body.source === 'backend' || body.source === 'websocket' || body.source === 'webgl'
          ? body.source
          : 'frontend',
      severity:
        body.severity === 'warning' || body.severity === 'fatal' ? body.severity : 'error',
      message: String(body.message || 'Client error'),
      stack: typeof body.stack === 'string' ? body.stack : undefined,
      route: typeof body.route === 'string' ? body.route : undefined,
      playerId: typeof body.playerId === 'string' ? body.playerId : undefined,
      userAgent: String(req.headers['user-agent'] || 'Browser'),
    });
    res.status(201).json({ ok: true, errorId: rec.errorId });
  });

  // ================= OWNER-ONLY DEVELOPER CONTROL CENTER ENDPOINTS (PARTS 7–21) =================
  const requireOwnerMiddleware: express.RequestHandler = (req, res, next) => {
    const token = extractBearerOrToken(req);
    const check = platformStore.verifyOwnerSession(token);
    if (!check.authorized || !check.account) {
      res.status(403).json({
        ok: false,
        authorized: false,
        reason: check.reason || 'FORBIDDEN',
        message:
          check.message ||
          'Access denied. Only the verified Owner account may access Developer Command Center.',
      });
      return;
    }
    (req as unknown as { ownerAccount: typeof check.account }).ownerAccount = check.account;
    next();
  };

  app.get('/api/developer/verify', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    res.json({
      ok: true,
      authorized: true,
      owner: {
        playerId: ownerAccount.playerId,
        username: ownerAccount.username,
        email: ownerAccount.email,
        role: ownerAccount.role,
      },
    });
  });

  app.get('/api/developer/dashboard', requireOwnerMiddleware, (_req, res) => {
    const liveMetrics = gameServer.getAdminMetrics();
    const overview = platformStore.getDeveloperOverview(liveMetrics) as Record<string, any>;
    const rooms = gameServer.listRoomsForAdmin();
    const users = platformStore.searchUsersForAdmin('');
    res.json({
      ok: true,
      overview,
      metrics: {
        totalUsers: overview.totalAccounts ?? users.length,
        registeredUsers: overview.totalRegistered ?? 0,
        guestUsers: overview.totalGuests ?? 0,
        onlinePlayers: overview.onlinePlayers ?? 0,
        activeRooms: overview.activeRoomsCount ?? rooms.length,
        openReports: overview.openReportsCount ?? 0,
        bannedUsers: overview.bannedOrSuspendedCount ?? 0,
        unresolvedErrors: overview.unresolvedErrorsCount ?? 0,
        totalCoinsInCirculation: overview.economy?.totalCoinsInCirculation ?? 0,
        totalDiamondsInCirculation: overview.economy?.totalDiamondsInCirculation ?? 0,
      },
      users,
      onlinePresence: socialManager.getOnlinePresenceForAdmin(),
      rooms,
      liveRooms: rooms,
      campaigns: economyManager.listCampaignsForAdmin(),
      reports: platformStore.listAllReportsForOwner(),
      giftRequests: platformStore.listAllGiftRequestsForOwner(),
      personalizedGifts: platformStore.listAllGiftsForAdmin().slice(0, 100),
      announcements: platformStore.listPublishedAnnouncements(),
      globalChat: socialManager.getGlobalChatMessagesForAdmin(),
      auditLogs: platformStore.listAuditLogs().slice(0, 100),
      moderationActions: platformStore.listModerationActions().slice(0, 100),
      errors: platformStore.listErrorReports().slice(0, 100),
      walletLedger: platformStore.listWalletLedger().slice(0, 100),
      marketplaceCatalog: economyManager.getAuthoritativeMarketplaceCatalog(),
    });
  });

  app.get('/api/developer/matchmaking/diagnostics', requireOwnerMiddleware, (_req, res) => {
    res.json({
      ok: true,
      diagnostics: matchmakingService.getDiagnosticsSnapshot(),
    });
  });

  app.get('/api/marketplace/catalog', (_req, res) => {
    res.json({
      ok: true,
      ...economyManager.getAuthoritativeMarketplaceCatalog(),
    });
  });

  app.post('/api/developer/marketplace/price', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const itemId = String(body.itemId || '').trim();
    if (body.reset === true) {
      const ok = economyManager.resetItemPriceOverride(itemId);
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: 'MARKETPLACE_PRICE_RESET',
        targetType: 'marketplace_item',
        targetId: itemId,
        reason: `Reset item price override for ${itemId}`,
      });
      res.json({
        ok,
        message: `Reset ${itemId} to default catalog price.`,
        marketplaceCatalog: economyManager.getAuthoritativeMarketplaceCatalog(),
      });
      return;
    }
    const modeRaw = String(body.currencyMode || 'both');
    const validModes = ['coins', 'diamonds', 'both', 'preview_only'] as const;
    const currencyMode = (validModes.includes(modeRaw as (typeof validModes)[number])
      ? modeRaw
      : 'both') as (typeof validModes)[number];
    const result = economyManager.setItemPriceOverride({
      itemId,
      creditCost: Number(body.creditCost) || 0,
      diamondCost: Number(body.diamondCost) || 0,
      currencyMode,
      available: body.available !== false,
      updatedBy: ownerAccount.displayName || ownerAccount.username || 'Sufiyan',
    });
    if (result.ok) {
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: 'MARKETPLACE_PRICE_UPDATED',
        targetType: 'marketplace_item',
        targetId: itemId,
        reason: result.message,
        details: {
          creditCost: result.override?.creditCost,
          diamondCost: result.override?.diamondCost,
          currencyMode: result.override?.currencyMode,
          available: result.override?.available,
        },
      });
    }
    res.status(result.ok ? 200 : 400).json({
      ...result,
      marketplaceCatalog: economyManager.getAuthoritativeMarketplaceCatalog(),
    });
  });

  app.post('/api/developer/marketplace/offers/save', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const themeRaw = String(body.bannerTheme || 'cyber_cyan');
    const validThemes = [
      'cyber_cyan',
      'crimson_overlord',
      'solar_gold',
      'emerald_matrix',
      'violet_mythic',
    ] as const;
    const bannerTheme = (validThemes.includes(themeRaw as (typeof validThemes)[number])
      ? themeRaw
      : 'cyber_cyan') as (typeof validThemes)[number];
    const presetRaw = String(body.durationPreset || '7d');
    const validPresets = ['permanent', '24h', '7d', '30d', 'custom'] as const;
    const durationPreset = (validPresets.includes(presetRaw as (typeof validPresets)[number])
      ? presetRaw
      : '7d') as (typeof validPresets)[number];

    const result = economyManager.createOrUpdateOfferCampaign({
      campaignId: typeof body.campaignId === 'string' ? body.campaignId : undefined,
      title: String(body.title || ''),
      subtitle: typeof body.subtitle === 'string' ? body.subtitle : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      bannerTheme,
      badgeText: typeof body.badgeText === 'string' ? body.badgeText : undefined,
      itemIds: Array.isArray(body.itemIds) ? body.itemIds.map((x) => String(x)) : [],
      discountPercent: Number(body.discountPercent) || 0,
      overrideCoinPrice:
        typeof body.overrideCoinPrice === 'number' ? body.overrideCoinPrice : undefined,
      overrideDiamondPrice:
        typeof body.overrideDiamondPrice === 'number' ? body.overrideDiamondPrice : undefined,
      durationPreset,
      customDurationHours:
        typeof body.customDurationHours === 'number' ? body.customDurationHours : undefined,
      maxClaims: typeof body.maxClaims === 'number' ? body.maxClaims : undefined,
      active: body.active !== false,
      createdBy: ownerAccount.displayName || ownerAccount.username || 'Sufiyan (Owner)',
    });
    if (result.ok && result.campaign) {
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: 'MARKETPLACE_OFFER_SAVED',
        targetType: 'offer_campaign',
        targetId: result.campaign.campaignId,
        reason: result.message,
        details: {
          title: result.campaign.title,
          discountPercent: result.campaign.discountPercent,
          itemCount: result.campaign.itemIds.length,
          durationPreset: result.campaign.durationPreset,
        },
      });
    }
    res.status(result.ok ? 201 : 400).json({
      ...result,
      marketplaceCatalog: economyManager.getAuthoritativeMarketplaceCatalog(),
    });
  });

  app.post('/api/developer/marketplace/offers/control', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const campaignId = String(body.campaignId || '');
    const actionRaw = String(body.action || 'pause');
    const validActions = [
      'pause',
      'resume',
      'terminate',
      'extend_24h',
      'extend_7d',
      'delete',
    ] as const;
    const action = (validActions.includes(actionRaw as (typeof validActions)[number])
      ? actionRaw
      : 'pause') as (typeof validActions)[number];
    const result = economyManager.controlOfferCampaign(campaignId, action);
    if (result.ok) {
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: `MARKETPLACE_OFFER_${action.toUpperCase()}`,
        targetType: 'offer_campaign',
        targetId: campaignId,
        reason: result.message,
      });
    }
    res.status(result.ok ? 200 : 400).json({
      ...result,
      marketplaceCatalog: economyManager.getAuthoritativeMarketplaceCatalog(),
    });
  });

  // =========================================================================
  // PHASE E, F, J & K — OWNER ECONOMY OVERVIEW, REWARD CONFIG, AUDIT & CRATE STUDIO
  // =========================================================================

  app.get('/api/developer/economy/overview', requireOwnerMiddleware, (_req, res) => {
    res.json({
      ok: true,
      overview: economyManager.getEconomyOverviewStats(),
      rewardConfig: economyManager.getRewardConfig(),
      currencyRatioConfig: economyManager.getCurrencyRatioConfig(),
      crates: economyManager.listSupplyCrates(true),
      founders100: economyManager.getFounders100Status(null),
    });
  });

  app.put('/api/developer/economy/currency-ratio', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const result = economyManager.updateCurrencyRatioConfig(
      {
        baseOrdinaryCoins: Number(body.baseOrdinaryCoins),
        baseOrdinaryDiamonds: Number(body.baseOrdinaryDiamonds),
      },
      ownerAccount.displayName || ownerAccount.username || 'Sufiyan (Owner)'
    );
    if (result.ok) {
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: 'ECONOMY_CURRENCY_RATIO_UPDATED',
        targetType: 'economy_config',
        targetId: 'currency_ratio_config',
        reason: result.message,
        details: result.config as unknown as Record<string, unknown>,
      });
    }
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.get('/api/developer/economy/audit-logs', requireOwnerMiddleware, (req, res) => {
    const playerId = typeof req.query.playerId === 'string' ? req.query.playerId : undefined;
    const eventType = typeof req.query.eventType === 'string' ? req.query.eventType : undefined;
    const limit = Number(req.query.limit) || 120;
    res.json({
      ok: true,
      logs: economyManager.listEconomyAuditLogs({
        playerId,
        eventType: eventType as Parameters<typeof economyManager.listEconomyAuditLogs>[0] extends { eventType?: infer T } ? T : never,
        limit,
      }),
    });
  });

  app.put('/api/developer/economy/reward-config', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const result = economyManager.updateRewardConfig(
      body as unknown as Parameters<typeof economyManager.updateRewardConfig>[0],
      ownerAccount.displayName || ownerAccount.username || 'Sufiyan (Owner)'
    );
    if (result.ok) {
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: 'ECONOMY_REWARD_CONFIG_UPDATED',
        targetType: 'economy_config',
        targetId: 'reward_config',
        reason: result.message,
        details: result.config as unknown as Record<string, unknown>,
      });
    }
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.get('/api/developer/crates', requireOwnerMiddleware, (_req, res) => {
    res.json({
      ok: true,
      crates: economyManager.listSupplyCrates(true),
    });
  });

  app.post('/api/developer/crates/save', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const validVariants = [
      'standard_supply',
      'advanced_supply',
      'five_weapon_vault',
      'operator_collection',
      'limited_drop',
    ] as const;
    const variantRaw = String(body.visualVariant || 'standard_supply');
    const visualVariant = (validVariants.includes(variantRaw as (typeof validVariants)[number])
      ? variantRaw
      : 'standard_supply') as (typeof validVariants)[number];

    const result = economyManager.createOrUpdateSupplyCrate({
      crateId: typeof body.crateId === 'string' ? body.crateId : undefined,
      name: String(body.name || ''),
      subtitle: typeof body.subtitle === 'string' ? body.subtitle : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      visualVariant,
      isFiveWeaponVault: Boolean(body.isFiveWeaponVault),
      priceDiamonds: Number(body.priceDiamonds) || 0,
      priceCoins: Number(body.priceCoins) || 0,
      currencyMode: body.currencyMode === 'coins' ? 'coins' : 'diamonds',
      accentHex: typeof body.accentHex === 'string' ? body.accentHex : undefined,
      badgeText: typeof body.badgeText === 'string' ? body.badgeText : undefined,
      items: Array.isArray(body.items) ? body.items : [],
      excludeOwnedAndRedistribute: body.excludeOwnedAndRedistribute !== false,
      active: body.active !== false,
      startsAtMs: typeof body.startsAtMs === 'number' ? body.startsAtMs : undefined,
      endsAtMs: typeof body.endsAtMs === 'number' ? body.endsAtMs : null,
      createdBy: ownerAccount.displayName || ownerAccount.username || 'Sufiyan (Owner)',
    });

    if (result.ok && result.crate) {
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: 'SUPPLY_CRATE_SAVED',
        targetType: 'supply_crate',
        targetId: result.crate.crateId,
        reason: result.message,
        details: {
          name: result.crate.name,
          isFiveWeaponVault: result.crate.isFiveWeaponVault,
          priceDiamonds: result.crate.priceDiamonds,
          priceCoins: result.crate.priceCoins,
          itemCount: result.crate.items.length,
        },
      });
    }
    res.status(result.ok ? 200 : 400).json({
      ...result,
      crates: economyManager.listSupplyCrates(true),
    });
  });

  app.post('/api/developer/crates/control', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const crateId = String(body.crateId || '');
    const actionRaw = String(body.action || 'pause');
    const validActions = ['pause', 'resume', 'end', 'delete'] as const;
    const action = (validActions.includes(actionRaw as (typeof validActions)[number])
      ? actionRaw
      : 'pause') as (typeof validActions)[number];
    const result = economyManager.controlSupplyCrate(
      crateId,
      action,
      ownerAccount.displayName || ownerAccount.username || 'Sufiyan (Owner)'
    );
    if (result.ok) {
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: `SUPPLY_CRATE_${action.toUpperCase()}`,
        targetType: 'supply_crate',
        targetId: crateId,
        reason: result.message,
      });
    }
    res.status(result.ok ? 200 : 400).json({
      ...result,
      crates: economyManager.listSupplyCrates(true),
    });
  });

  app.get('/api/developer/users', requireOwnerMiddleware, (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 50;
    const accountType = typeof req.query.accountType === 'string' ? req.query.accountType : 'all';
    const tier = typeof req.query.tier === 'string' ? req.query.tier : 'all';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const sortRaw = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'lastSeen';
    const validSorts = ['lastSeen', 'created', 'coins', 'level', 'username'] as const;
    const sortBy = (validSorts.includes(sortRaw as (typeof validSorts)[number])
      ? sortRaw
      : 'lastSeen') as (typeof validSorts)[number];
    const result = platformStore.searchDirectoryForOwner({
      q,
      page,
      pageSize,
      accountType,
      tier,
      status,
      sortBy,
    });
    res.json({
      ok: true,
      ...result,
    });
  });

  const handleResolveRecipient = (req: express.Request, res: express.Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawQuery =
      typeof body.query === 'string'
        ? body.query
        : typeof body.identifier === 'string'
        ? body.identifier
        : typeof req.query.q === 'string'
        ? req.query.q
        : typeof req.query.query === 'string'
        ? req.query.query
        : '';
    const result = platformStore.resolveRecipientForOwner(rawQuery);
    res.status(result.status === 'invalid' ? 400 : 200).json(result);
  };

  app.get('/api/developer/recipients/resolve', requireOwnerMiddleware, handleResolveRecipient);
  app.post('/api/developer/recipients/resolve', requireOwnerMiddleware, handleResolveRecipient);

  app.post('/api/developer/users/assign-tier', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const tierRaw = String(body.tier || 'standard');
    const validTiers = ['standard', 'free_access', 'unlimited_wallet', 'creator', 'owner'] as const;
    const tier = (validTiers.includes(tierRaw as (typeof validTiers)[number])
      ? tierRaw
      : 'standard') as (typeof validTiers)[number];
    const presetRaw = String(body.durationPreset || 'permanent');
    const validPresets = ['permanent', '24h', '7d', '30d', '90d', 'custom'] as const;
    const durationPreset = (validPresets.includes(presetRaw as (typeof validPresets)[number])
      ? presetRaw
      : 'permanent') as (typeof validPresets)[number];

    const customDaysNum = typeof body.customDays === 'number' ? body.customDays : undefined;
    const customExpiresAtMs =
      typeof body.customExpiresAtMs === 'number'
        ? body.customExpiresAtMs
        : customDaysNum
        ? Date.now() + customDaysNum * 86_400_000
        : undefined;

    const targetId = String(body.targetPlayerId || '');
    const result = platformStore.assignAccountTierByOwner({
      ownerAccount,
      targetPlayerId: targetId,
      tier,
      durationPreset,
      customExpiresAtMs,
      unlimitedCoins:
        typeof body.unlimitedCoins === 'boolean' ? body.unlimitedCoins : undefined,
      unlimitedDiamonds:
        typeof body.unlimitedDiamonds === 'boolean' ? body.unlimitedDiamonds : undefined,
      fullInventoryUnlock:
        typeof body.fullInventoryUnlock === 'boolean' ? body.fullInventoryUnlock : undefined,
      customPermissions: Array.isArray(body.customPermissions)
        ? body.customPermissions.map((p) => String(p))
        : undefined,
      reason: typeof body.reason === 'string' ? body.reason : undefined,
    });
    if (result.ok && result.account) {
      emitWalletUpdateToPlayer(result.account.playerId);
      broadcastOwnerDirectoryUpdate('tier_assigned', result.account.playerId);
    }
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/developer/gifts/create', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const durRaw = String(body.entitlementDurationPreset || 'permanent');
    const validDurs = ['permanent', '24h', '7d', '30d', '90d', 'custom'] as const;
    const entitlementDurationPreset = (validDurs.includes(durRaw as (typeof validDurs)[number])
      ? durRaw
      : 'permanent') as (typeof validDurs)[number];
    const occRaw = String(body.occasionTheme || 'special_drop');
    const validOcc = [
      'special_drop',
      'celebration',
      'seasonal_reward',
      'legendary_delivery',
      'anniversary',
      'welcome_gift',
      'custom_occasion',
      'tournament_champion',
      'vip_honor',
      'creator_tribute',
    ] as const;
    const occasionTheme = (validOcc.includes(occRaw as (typeof validOcc)[number])
      ? occRaw
      : 'special_drop') as (typeof validOcc)[number];

    const result = platformStore.createPersonalizedGift({
      senderAccount: ownerAccount,
      recipientIdentifier: String(
        body.recipientPlayerId || body.recipientIdentifier || body.recipient || ''
      ),
      title: typeof body.title === 'string' ? body.title : undefined,
      headline: typeof body.headline === 'string' ? body.headline : undefined,
      senderDisplayName:
        typeof body.senderDisplayName === 'string' ? body.senderDisplayName : undefined,
      occasionTheme,
      message: String(body.message || 'A personalized gift from Sufiyan!'),
      rewardCoins: Number(body.rewardCoins) || 0,
      rewardDiamonds: Number(body.rewardDiamonds) || 0,
      rewardXp: Number(body.rewardXp) || 0,
      rewardCosmeticId: typeof body.rewardCosmeticId === 'string' ? body.rewardCosmeticId : undefined,
      rewardCosmeticIds: Array.isArray(body.rewardCosmeticIds)
        ? body.rewardCosmeticIds.map((x) => String(x))
        : undefined,
      grantUnlimitedCoins: Boolean(body.grantUnlimitedCoins),
      grantUnlimitedDiamonds: Boolean(body.grantUnlimitedDiamonds),
      grantFullInventory: Boolean(body.grantFullInventory),
      entitlementDurationPreset,
      entitlementDurationHours:
        typeof body.entitlementDurationHours === 'number'
          ? body.entitlementDurationHours
          : undefined,
      expiresInHours:
        typeof body.expiresInHours === 'number' ? body.expiresInHours : undefined,
      idempotencyKey:
        typeof body.idempotencyKey === 'string' ? body.idempotencyKey : undefined,
    });
    if (result.ok && result.gift && !result.deduplicated) {
      pushGiftRealtimeToRecipient(result.gift);
    }
    res.status(result.ok ? 201 : 400).json({
      ...result,
      personalizedGifts: platformStore.listAllGiftsForAdmin().slice(0, 100),
    });
  });

  app.post('/api/developer/gift-requests/resolve', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const statusRaw = String(body.status || 'Approved');
    const statusMap: Record<string, 'Pending' | 'Approved' | 'Declined' | 'AlternativeGranted' | 'ClarificationRequested'> = {
      pending: 'Pending',
      Pending: 'Pending',
      approved: 'Approved',
      Approved: 'Approved',
      declined: 'Declined',
      Declined: 'Declined',
      granted_alternative: 'AlternativeGranted',
      AlternativeGranted: 'AlternativeGranted',
      clarification_requested: 'ClarificationRequested',
      ClarificationRequested: 'ClarificationRequested',
    };
    const status = statusMap[statusRaw] || 'Approved';
    const note =
      typeof body.ownerResponseNote === 'string'
        ? body.ownerResponseNote
        : typeof body.ownerNote === 'string'
        ? body.ownerNote
        : undefined;
    const grantCoins =
      typeof body.grantCoins === 'number'
        ? body.grantCoins
        : typeof body.rewardCoins === 'number'
        ? body.rewardCoins
        : undefined;
    const grantDiamonds =
      typeof body.grantDiamonds === 'number'
        ? body.grantDiamonds
        : typeof body.rewardDiamonds === 'number'
        ? body.rewardDiamonds
        : undefined;
    const result = platformStore.resolveGiftRequestByOwner({
      ownerAccount,
      requestId: String(body.requestId || ''),
      status,
      ownerResponseNote: note,
      grantCoins,
      grantDiamonds,
      grantXp: typeof body.grantXp === 'number' ? body.grantXp : undefined,
      grantCosmeticId: typeof body.grantCosmeticId === 'string' ? body.grantCosmeticId : undefined,
    });
    if (result.ok && result.dispatchedGift) {
      pushGiftRealtimeToRecipient(result.dispatchedGift);
    }
    res.status(result.ok ? 200 : 400).json({
      ...result,
      giftRequests: platformStore.listAllGiftRequestsForOwner(),
      personalizedGifts: platformStore.listAllGiftsForAdmin().slice(0, 100),
    });
  });

  const handleOwnerUserModeration = (req: express.Request, res: express.Response) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const rawAction = String(body.actionType || body.action || 'warn');
    if (rawAction === 'unlock_all_items') {
      const targetId = String(body.targetPlayerId || '');
      platformStore.unlockFullCatalogueForAccount(targetId);
      if (targetId) {
        emitWalletUpdateToPlayer(targetId);
        broadcastOwnerDirectoryUpdate('user_unlock_all', targetId);
      }
      res.json({
        ok: true,
        message: 'Unlocked all 92 weapons, 92 Ultra skins, and 7 operator suits for operative.',
      });
      return;
    }
    const actionAliasMap: Record<string, Parameters<typeof platformStore.moderateUserByOwner>[0]['actionType']> = {
      force_rename: 'reset_username',
      suspend_24h: 'suspend',
      mute_24h: 'mute',
      revoke_sessions: 'force_logout',
    };
    const mappedAction = (actionAliasMap[rawAction] || rawAction) as Parameters<typeof platformStore.moderateUserByOwner>[0]['actionType'];
    const result = platformStore.moderateUserByOwner({
      ownerAccount,
      targetPlayerId: String(body.targetPlayerId || ''),
      actionType: mappedAction,
      reason: String(body.reason || 'Owner moderation'),
      durationSec:
        typeof body.durationSec === 'number'
          ? body.durationSec
          : rawAction === 'suspend_24h' || rawAction === 'mute_24h'
          ? 86400
          : undefined,
      newUsername: typeof body.newUsername === 'string' ? body.newUsername : undefined,
    });
    if (result.ok && result.target && mappedAction === 'reset_username') {
      gameServer.syncPlayerRename(result.target.playerId, result.target.username);
    }
    if (result.ok && result.target) {
      broadcastOwnerDirectoryUpdate('user_moderated', result.target.playerId);
    }
    res.status(result.ok ? 200 : 400).json(result);
  };

  app.post('/api/developer/users/moderate', requireOwnerMiddleware, handleOwnerUserModeration);
  app.post('/api/developer/users/action', requireOwnerMiddleware, handleOwnerUserModeration);

  const handleOwnerWalletAdjust = (req: express.Request, res: express.Response) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const targetId = String(body.targetPlayerId || '');
    const result = platformStore.adjustWalletByOwner({
      ownerAccount,
      targetPlayerId: targetId,
      deltaCoins: Number(body.deltaCoins) || 0,
      deltaDiamonds: Number(body.deltaDiamonds) || 0,
      cosmeticIdToGrant: typeof body.cosmeticIdToGrant === 'string' ? body.cosmeticIdToGrant : undefined,
      reason: String(body.reason || 'Owner economy grant'),
    });
    if (result.ok && targetId) {
      emitWalletUpdateToPlayer(targetId);
      broadcastOwnerDirectoryUpdate('wallet_adjusted', targetId);
    }
    res.status(result.ok ? 200 : 400).json(result);
  };

  app.post('/api/developer/users/wallet', requireOwnerMiddleware, handleOwnerWalletAdjust);
  app.post('/api/developer/wallet/grant', requireOwnerMiddleware, handleOwnerWalletAdjust);

  app.post('/api/developer/rooms/control', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const action = String(body.action || 'close');
    const roomId = String(body.roomId || '');
    if (action === 'remove_player') {
      const playerId = String(body.playerId || '');
      const r = gameServer.removePlayerFromRoomByAdmin(roomId, playerId);
      platformStore.appendAuditLog({
        actorPlayerId: ownerAccount.playerId,
        actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
        action: 'ROOM_REMOVE_PLAYER',
        targetType: 'room',
        targetId: roomId,
        reason: String(body.reason || `Removed player ${playerId}`),
      });
      res.status(r.ok ? 200 : 400).json({ ...r, rooms: gameServer.listRoomsForAdmin() });
      return;
    }
    const r = gameServer.closeOrResetRoomByAdmin(roomId);
    platformStore.appendAuditLog({
      actorPlayerId: ownerAccount.playerId,
      actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
      action: 'ROOM_CLOSE_OR_RESET',
      targetType: 'room',
      targetId: roomId,
      reason: String(body.reason || 'Owner room reset/closure'),
    });
    res.status(r.ok ? 200 : 400).json({ ...r, rooms: gameServer.listRoomsForAdmin() });
  });

  app.post('/api/developer/reports/update', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.updateReportByOwner({
      ownerAccount,
      reportId: String(body.reportId || ''),
      status: body.status as ReportStatus | undefined,
      priority: body.priority as ReportPriority | undefined,
      internalNote: typeof body.internalNote === 'string' ? body.internalNote : undefined,
      publicResolutionNote:
        typeof body.publicResolutionNote === 'string' ? body.publicResolutionNote : undefined,
    });
    res.status(result.ok ? 200 : 400).json({
      ...result,
      reports: platformStore.listAllReportsForOwner(),
    });
  });

  app.post('/api/developer/chat/delete', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const messageId = String(body.messageId || '');
    const ok = socialManager.deleteGlobalChatMessageByAdmin(messageId);
    platformStore.appendAuditLog({
      actorPlayerId: ownerAccount.playerId,
      actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
      action: 'CHAT_MESSAGE_DELETE',
      targetType: 'chat_message',
      targetId: messageId,
      reason: String(body.reason || 'Moderated global chat message'),
    });
    res.json({
      ok,
      globalChat: socialManager.getGlobalChatMessagesForAdmin(),
    });
  });

  app.post('/api/developer/campaigns/create', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const customCodeStr =
      typeof body.customSixDigitCode === 'string'
        ? body.customSixDigitCode
        : typeof body.customCode === 'string'
        ? body.customCode
        : undefined;
    const created = economyManager.createPromotionalCampaign({
      name: String(body.name || 'OPERATION ZERO CAMPAIGN'),
      customSixDigitCode: customCodeStr,
      rewardCoins: Number(body.rewardCoins) || 0,
      rewardDiamonds: Number(body.rewardDiamonds) || 0,
      rewardXp: Number(body.rewardXp) || 0,
      rewardCosmeticIds: Array.isArray(body.rewardCosmeticIds)
        ? body.rewardCosmeticIds.map((c) => String(c))
        : [],
      maxClaims: Math.max(1, Number(body.maxClaims) || 50),
      expiresInHours: typeof body.expiresInHours === 'number' ? body.expiresInHours : undefined,
    });
    if (!created.ok) {
      res.status(400).json({ ok: false, message: created.message });
      return;
    }
    platformStore.appendAuditLog({
      actorPlayerId: ownerAccount.playerId,
      actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
      action: 'REDEEM_CAMPAIGN_CREATED',
      targetType: 'campaign',
      targetId: created.campaign?.id || 'campaign',
      reason: String(body.name || 'Promotional 6-Digit Campaign'),
      details: {
        codeHint: created.campaign?.codePreview,
        maxClaims: created.campaign?.maxClaims,
        rewardCoins: created.campaign?.rewardCoins,
        rewardDiamonds: created.campaign?.rewardDiamonds,
      },
    });
    res.status(201).json({
      ok: true,
      message: `Promotional campaign created!`,
      plainCode: created.plainCode,
      campaign: created.campaign,
      campaigns: economyManager.listCampaignsForAdmin(),
    });
  });

  app.post('/api/developer/campaigns/toggle', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const campaignId = String(body.campaignId || '');
    const active = Boolean(body.active);
    const ok = economyManager.setCampaignActive(campaignId, active);
    platformStore.appendAuditLog({
      actorPlayerId: ownerAccount.playerId,
      actorEmail: ownerAccount.email || platformStore.getOwnerEmail(),
      action: active ? 'REDEEM_CAMPAIGN_ENABLED' : 'REDEEM_CAMPAIGN_DISABLED',
      targetType: 'campaign',
      targetId: campaignId,
      reason: `Set campaign active=${active}`,
    });
    res.json({
      ok,
      campaigns: economyManager.listCampaignsForAdmin(),
    });
  });

  const handleOwnerPublishAnnouncement = (req: express.Request, res: express.Response) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.publishOrUpdateAnnouncementByOwner({
      ownerAccount,
      announcementId: typeof body.announcementId === 'string' ? body.announcementId : undefined,
      title: String(body.title || ''),
      category: (body.category as 'update' | 'patch_notes' | 'maintenance' | 'security' | 'event' | 'promo') || 'update',
      summary: String(body.summary || ''),
      body: String(body.body || ''),
      pinned: Boolean(body.pinned),
      published: body.published !== false,
    });
    res.status(result.ok ? 201 : 400).json({
      ...result,
      announcements: platformStore.listPublishedAnnouncements(),
    });
  };

  app.post('/api/developer/announcements', requireOwnerMiddleware, handleOwnerPublishAnnouncement);
  app.post('/api/developer/announcements/save', requireOwnerMiddleware, handleOwnerPublishAnnouncement);

  app.post('/api/developer/announcements/delete', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const ok = platformStore.deleteAnnouncementByOwner(
      ownerAccount,
      String(body.announcementId || '')
    );
    res.json({
      ok,
      announcements: platformStore.listPublishedAnnouncements(),
    });
  });

  app.post('/api/developer/config', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = platformStore.updateConfigByOwner(
      ownerAccount,
      body.patch && typeof body.patch === 'object' ? body.patch : body,
      typeof body.reason === 'string' ? body.reason : 'Owner updated server configuration'
    );
    res.json({ ok: true, config: updated });
  });

  app.post('/api/developer/errors/resolve', requireOwnerMiddleware, (req, res) => {
    const ownerAccount = (req as unknown as { ownerAccount: NonNullable<ReturnType<typeof platformStore.verifyOwnerSession>['account']> }).ownerAccount;
    const body = (req.body || {}) as Record<string, unknown>;
    const ok = platformStore.resolveErrorReportByOwner(ownerAccount, String(body.errorId || ''));
    res.json({ ok, errors: platformStore.listErrorReports() });
  });

  // ================= CREATOR STUDIO (LEVEL 4 CREATOR + LEVEL 5 OWNER) & PLAYER GIFTS =================
  app.get('/api/creator/dashboard', (req, res) => {
    const token = extractBearerOrToken(req);
    const check = platformStore.verifyCreatorOrOwnerSession(token);
    if (!check.authorized || !check.account) {
      res.status(403).json({
        ok: false,
        authorized: false,
        message: check.message || 'Creator Studio access denied.',
      });
      return;
    }
    res.json({
      ok: true,
      authorized: true,
      isOwner: check.isOwner,
      tier: check.tier,
      creator: {
        playerId: check.account.playerId,
        username: check.account.username,
        displayName: check.account.displayName || check.account.username,
        tier: check.tier,
      },
      quotas: platformStore.getConfig().creatorQuotas,
      campaigns: economyManager.listCampaignsForAdmin(),
      gifts: platformStore.listAllGiftsForAdmin().slice(0, 50),
      myActivity: platformStore
        .listAuditLogs()
        .filter((l) => l.actorPlayerId === check.account!.playerId)
        .slice(0, 50),
    });
  });

  app.post('/api/creator/campaigns/create', (req, res) => {
    const token = extractBearerOrToken(req);
    const check = platformStore.verifyCreatorOrOwnerSession(token);
    if (!check.authorized || !check.account) {
      res.status(403).json({ ok: false, message: check.message || 'Forbidden.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const created = platformStore.createCampaignByCreatorOrOwner({
      actorAccount: check.account,
      name: String(body.name || 'CREATOR DROP'),
      customCode: typeof body.customSixDigitCode === 'string' ? body.customSixDigitCode : undefined,
      rewardCoins: Number(body.rewardCoins) || 0,
      rewardDiamonds: Number(body.rewardDiamonds) || 0,
      rewardXp: Number(body.rewardXp) || 0,
      rewardCosmeticId:
        typeof body.rewardCosmeticId === 'string'
          ? body.rewardCosmeticId
          : Array.isArray(body.rewardCosmeticIds) && body.rewardCosmeticIds[0]
          ? String(body.rewardCosmeticIds[0])
          : undefined,
      maxClaims: Math.max(1, Number(body.maxClaims) || 25),
      expiresInHours: typeof body.expiresInHours === 'number' ? body.expiresInHours : undefined,
    });
    res.status(created.ok ? 201 : 400).json({
      ...created,
      campaigns: economyManager.listCampaignsForAdmin(),
    });
  });

  app.post('/api/creator/gifts/create', (req, res) => {
    const token = extractBearerOrToken(req);
    const check = platformStore.verifyCreatorOrOwnerSession(token);
    if (!check.authorized || !check.account) {
      res.status(403).json({ ok: false, message: check.message || 'Forbidden.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.createPersonalizedGift({
      senderAccount: check.account,
      recipientIdentifier: String(body.recipientIdentifier || body.recipient || ''),
      title: typeof body.title === 'string' ? body.title : undefined,
      message: String(body.message || 'Special Creator Gift Drop!'),
      rewardCoins: Number(body.rewardCoins) || 0,
      rewardDiamonds: Number(body.rewardDiamonds) || 0,
      rewardXp: Number(body.rewardXp) || 0,
      rewardCosmeticId: typeof body.rewardCosmeticId === 'string' ? body.rewardCosmeticId : undefined,
    });
    if (result.ok && result.gift && !result.deduplicated) {
      pushGiftRealtimeToRecipient(result.gift);
    }
    res.status(result.ok ? 201 : 400).json({
      ...result,
      gifts: platformStore.listAllGiftsForAdmin().slice(0, 50),
    });
  });

  app.get('/api/gifts/pending', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    const pendingGifts = platformStore.listPendingGiftsForPlayer(auth.account.playerId);
    const allGifts = platformStore.listAllGiftsForPlayer(auth.account.playerId);
    res.json({
      ok: true,
      pendingGifts,
      gifts: pendingGifts,
      allGifts,
    });
  });

  app.post('/api/gifts/open', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const giftId = String(body.giftId || '').trim();
    const result = platformStore.markPersonalizedGiftOpened(auth.account.playerId, giftId);
    if (result.ok) {
      broadcastOwnerDirectoryUpdate('gift_opened', auth.account.playerId);
    }
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/gifts/claim', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = platformStore.claimPersonalizedGift({
      playerId: auth.account.playerId,
      giftId: typeof body.giftId === 'string' ? body.giftId : undefined,
      claimCode: typeof body.claimCode === 'string' ? body.claimCode : undefined,
    });
    if (result.ok) {
      emitWalletUpdateToPlayer(auth.account.playerId);
      broadcastOwnerDirectoryUpdate('gift_claimed', auth.account.playerId);
    }
    const pendingGifts = platformStore.listPendingGiftsForPlayer(auth.account.playerId);
    res.status(result.ok ? 200 : 400).json({
      ...result,
      pendingGifts,
      gifts: pendingGifts,
      allGifts: platformStore.listAllGiftsForPlayer(auth.account.playerId),
    });
  });

  app.get('/api/gift-requests/my', (req, res) => {
    const token = extractBearerOrToken(req);
    const auth = platformStore.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      res.status(401).json({ ok: false, message: 'Unauthorized.' });
      return;
    }
    res.json({
      ok: true,
      requests: platformStore.listGiftRequestsForPlayer(auth.account.playerId),
      pendingGifts: platformStore.listPendingGiftsForPlayer(auth.account.playerId),
    });
  });

  app.post('/api/gift-requests', (req, res) => {
    const token = extractBearerOrToken(req);
    if (!token) {
      res.status(401).json({ ok: false, message: 'Sign in required to submit a gift request.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const catRaw = String(body.requestedCategory || 'weapon_skin');
    const validCats = ['weapon_skin', 'character_skin', 'currency', 'bundle', 'other'] as const;
    const requestedCategory = (validCats.includes(catRaw as (typeof validCats)[number])
      ? catRaw
      : 'weapon_skin') as (typeof validCats)[number];
    const requestedItemName = String(
      body.requestedItemName || body.requestedItemOrCurrency || ''
    );
    const result = platformStore.submitGiftRequest({
      sessionToken: token,
      requestedCategory,
      requestedItemId: typeof body.requestedItemId === 'string' ? body.requestedItemId : undefined,
      requestedItemName,
      requestedCoins: typeof body.requestedCoins === 'number' ? body.requestedCoins : undefined,
      requestedDiamonds:
        typeof body.requestedDiamonds === 'number' ? body.requestedDiamonds : undefined,
      reason: String(body.reason || ''),
    });
    if (result.ok) {
      broadcastOwnerDirectoryUpdate('gift_request_created');
    }
    res.status(result.ok ? 201 : 400).json(result);
  });

  // Authoritative Economy & Redeem Code REST Endpoints
  app.get('/api/economy/state', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, message: 'Unauthorized session.' });
      return;
    }
    const wallet = economyManager.getOrCreateWallet(identity.playerId);
    res.json({ ok: true, wallet });
  });

  app.post('/api/economy/purchase-cosmetic', async (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, status: 'invalid_session', message: 'Active operator session required.' });
      return;
    }
    const auth = platformStore.authenticateSession(token);
    const accountTier = auth.account ? platformStore.getEffectiveTier(auth.account) : 'standard';
    const body = (req.body || {}) as Record<string, unknown>;
    const cosmeticId = String(body.cosmeticId || '');
    const disabledFree = platformStore.getConfig().freeAccessDisabledItemIds || [];
    const result = await economyManager.purchaseOrEquipCosmetic({
      playerId: identity.playerId,
      cosmeticId,
      currency: body.currency === 'diamonds' ? 'diamonds' : 'coins',
      targetWeaponId: typeof body.targetWeaponId === 'string' ? body.targetWeaponId : undefined,
      transactionId: String(body.transactionId || `tx_${Date.now()}`),
      accountTier,
      freeAccessEligible: !disabledFree.includes(cosmeticId),
      expectedPrice: typeof body.expectedPrice === 'number' ? body.expectedPrice : undefined,
    });
    res.status(result.ok ? 200 : result.code === 'PRICE_CHANGED' ? 409 : 400).json(result);
  });

  app.post('/api/economy/purchase-bundle', async (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, status: 'invalid_session', message: 'Active operator session required.' });
      return;
    }
    const auth = platformStore.authenticateSession(token);
    const accountTier = auth.account ? platformStore.getEffectiveTier(auth.account) : 'standard';
    const body = (req.body || {}) as Record<string, unknown>;
    const bundleId = String(body.bundleId || '');
    const disabledFree = platformStore.getConfig().freeAccessDisabledItemIds || [];
    const result = await economyManager.purchaseSupplyBundle({
      playerId: identity.playerId,
      bundleId,
      transactionId: String(body.transactionId || `tx_${Date.now()}`),
      accountTier,
      freeAccessEligible: !disabledFree.includes(bundleId),
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/economy/redeem', async (req, res) => {
    const clientIp = req.ip || 'local';
    if (!redeemLimiter.allow(`redeem_ip:${clientIp}`, 1)) {
      res.status(429).json({
        ok: false,
        status: 'rate_limited',
        message: 'Too many code redemption attempts. Please wait a few seconds.',
      });
      return;
    }
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, status: 'invalid_session', message: 'Active operator session required.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = await economyManager.redeemPromotionalCode({
      playerId: identity.playerId,
      username: identity.displayUsername,
      rawCode: String(body.code || ''),
      transactionId: String(body.transactionId || `rdm_${Date.now()}`),
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  // PHASE A — Server-Authoritative Training Range Session & Headshot Reward Endpoints
  app.post('/api/economy/training/session', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, message: 'Active operator session required.' });
      return;
    }
    const session = economyManager.startTrainingSession(identity.playerId);
    res.json({ ok: true, ...session });
  });

  app.post('/api/economy/training/elimination', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, message: 'Active operator session required.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const sessionId = String(body.sessionId || '').trim();
    const botSpawnId = String(body.botSpawnId || '').trim();
    const killEventId = String(body.killEventId || `tr_${Date.now()}`).trim();
    const isHeadshot = Boolean(body.isHeadshot);
    if (!sessionId || !botSpawnId) {
      res.status(400).json({ ok: false, message: 'Missing training sessionId or botSpawnId.' });
      return;
    }
    const result = economyManager.reportTrainingElimination({
      playerId: identity.playerId,
      sessionId,
      botSpawnId,
      killEventId,
      isHeadshot,
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  // PHASE C — First 100 Players Launch Campaign ("OPERATION ZERO — FOUNDERS 100")
  app.get('/api/campaign/founders-100', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = token ? identityStore.validateSession(token) : null;
    const status = economyManager.getFounders100Status(identity?.playerId || null);
    res.json({ ok: true, ...status });
  });

  app.post('/api/campaign/founders-100/claim', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, status: 'invalid_session', message: 'Sign in required to claim Founders 100.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const result = economyManager.claimFounders100Reward({
      playerId: identity.playerId,
      username: identity.displayUsername,
      transactionId: typeof body.transactionId === 'string' ? body.transactionId : undefined,
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  // PHASE F & G — Real 3D Supply Crates & Five-Weapon Vault Endpoints
  app.get('/api/marketplace/crates', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = token ? identityStore.validateSession(token) : null;
    const crates = economyManager.getSupplyCratesForPlayer(identity?.playerId || null, false);
    res.json({ ok: true, crates });
  });

  app.post('/api/marketplace/crates/open', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = identityStore.validateSession(token);
    if (!identity) {
      res.status(401).json({ ok: false, status: 'invalid_session', message: 'Active operator session required.' });
      return;
    }
    const auth = platformStore.authenticateSession(token);
    const accountTier = auth.account ? platformStore.getEffectiveTier(auth.account) : 'standard';
    const body = (req.body || {}) as Record<string, unknown>;
    const crateId = String(body.crateId || '').trim();
    const transactionId = String(body.transactionId || `crate_${Date.now()}`).trim();
    const result = economyManager.openSupplyCrate({
      playerId: identity.playerId,
      crateId,
      transactionId,
      accountTier,
    });
    res.status(result.ok ? 200 : 400).json({
      ...result,
      crates: economyManager.getSupplyCratesForPlayer(identity.playerId, false),
    });
  });

  // Owner / Admin Promotional Campaign Management Endpoints (Protected by server-side ADMIN_SECRET or Owner Session)
  app.get('/api/admin/campaigns', (req, res) => {
    if (!isAuthorizedAdminOrOwner(req)) {
      res.status(403).json({ ok: false, message: 'Invalid owner authorization key.' });
      return;
    }
    res.json({
      ok: true,
      campaigns: economyManager.listCampaignsForAdmin(),
    });
  });

  app.post('/api/admin/campaigns', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    if (!isAuthorizedAdminOrOwner(req, body.adminSecret)) {
      res.status(403).json({ ok: false, message: 'Invalid owner authorization key.' });
      return;
    }
    const created = economyManager.createPromotionalCampaign({
      name: String(body.name || 'OPERATION ZERO CAMPAIGN'),
      customSixDigitCode: typeof body.customSixDigitCode === 'string' ? body.customSixDigitCode : undefined,
      rewardCoins: Number(body.rewardCoins) || 0,
      rewardDiamonds: Number(body.rewardDiamonds) || 0,
      rewardXp: Number(body.rewardXp) || 0,
      rewardCosmeticIds: Array.isArray(body.rewardCosmeticIds)
        ? body.rewardCosmeticIds.map((c) => String(c))
        : [],
      maxClaims: Math.max(1, Number(body.maxClaims) || 50),
      expiresInHours: typeof body.expiresInHours === 'number' ? body.expiresInHours : undefined,
    });
    if (!created.ok) {
      res.status(400).json({ ok: false, message: created.message });
      return;
    }
    res.status(201).json({
      ok: true,
      plainCode: created.plainCode,
      campaign: created.campaign,
      campaigns: economyManager.listCampaignsForAdmin(),
    });
  });

  app.post('/api/admin/campaigns/toggle', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    if (!isAuthorizedAdminOrOwner(req, body.adminSecret)) {
      res.status(403).json({ ok: false, message: 'Invalid owner authorization key.' });
      return;
    }
    const ok = economyManager.setCampaignActive(String(body.campaignId || ''), Boolean(body.active));
    res.json({
      ok,
      campaigns: economyManager.listCampaignsForAdmin(),
    });
  });

  // Production Health Check & Android Play Store Digital Asset Links
  app.get('/api/health', (_req, res) => {
    const region = matchmakingService.getRegionInfo();
    res.json({
      ok: true,
      service: 'operation-zero-server',
      status: platformStore.getConfig().maintenanceMode ? 'maintenance' : 'healthy',
      regionId: region.regionId,
      regionLabel: region.regionLabel,
      tickRate: 30,
      uptimeSec: Math.round(process.uptime()),
      onlineHumanCount: matchmakingService.getOnlineHumanCount(),
    });
  });

  // Authoritative Matchmaking Info endpoint polled by MatchmakingHub
  app.get('/api/matchmaking/info', (req, res) => {
    const lanAddresses = getLanIpAddresses();
    const region = matchmakingService.getRegionInfo();
    const requestHost =
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : req.headers.host) || `localhost:${PORT}`;
    res.json({
      ok: true,
      info: {
        regionId: region.regionId,
        regionLabel: region.regionLabel,
        networkKind: region.regionId === 'public_primary' ? 'public' : 'lan',
        endpointHost: requestHost,
        lanUrls: process.env.NODE_ENV === 'production' ? [] : lanAddresses.map((ip) => `http://${ip}:${PORT}`),
        status: platformStore.getConfig().maintenanceMode ? 'maintenance' : 'healthy',
        tickRate: 30,
        onlineHumanCount: matchmakingService.getOnlineHumanCount(),
        queueCountsByMode: matchmakingService.getQueueCountsByMode(),
      },
    });
  });

  // Authoritative Map Access Policy Endpoint (verifies developer session strictly server-side)
  app.get('/api/maps/access', (req, res) => {
    const token = extractBearerOrToken(req);
    const identity = token ? identityStore.validateSession(token) : null;
    const isDeveloper = isServerVerifiedDeveloperToken(token);
    const role = resolveMapAccessRole({
      isAuthenticated: Boolean(identity) || isDeveloper,
      isDeveloper,
    });
    res.json({
      ok: true,
      role,
      isDeveloper,
      maps: buildMapAccessManifestForRole(role),
    });
  });

  // Protected Map Configuration Endpoint — enforces 403 for unauthorized access to cyberia_1999
  app.get('/api/maps/:mapId/config', (req, res) => {
    const mapId = String(req.params.mapId || '').trim();
    const token = extractBearerOrToken(req);
    const identity = token ? identityStore.validateSession(token) : null;
    const isDeveloper = isServerVerifiedDeveloperToken(token);
    const role = resolveMapAccessRole({
      isAuthenticated: Boolean(identity) || isDeveloper,
      isDeveloper,
    });
    const accessCheck = canAccessMap(mapId, role);
    if (!accessCheck.allowed) {
      res.status(accessCheck.code === 'UNKNOWN_MAP' ? 404 : 403).json({
        ok: false,
        code: accessCheck.code || 'MAP_UNDER_CONSTRUCTION',
        message:
          accessCheck.message ||
          'This battlefield is currently under construction and unavailable for public play.',
      });
      return;
    }
    const mapDef = getMapById(mapId);
    res.json({
      ok: true,
      map: {
        id: mapDef.id,
        name: mapDef.name,
        subtitle: mapDef.subtitle,
        sizeX: mapDef.sizeX,
        sizeZ: mapDef.sizeZ,
        access: accessCheck.policy?.access || 'public',
        releaseStatus: accessCheck.policy?.releaseStatus || 'live',
      },
    });
  });

  // Android Play Store Trusted Web Activity / App Links Verification
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const packageName = (process.env.ANDROID_PACKAGE_NAME || 'gg.operationzero.fps').trim();
    const fingerprints = (process.env.ANDROID_SHA256_CERT_FINGERPRINTS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    res.setHeader('Content-Type', 'application/json');
    res.json(
      fingerprints.length > 0
        ? [
            {
              relation: ['delegate_permission/common.handle_all_urls'],
              target: {
                namespace: 'android_app',
                package_name: packageName,
                sha256_cert_fingerprints: fingerprints,
              },
            },
          ]
        : []
    );
  });

  // API endpoint for LAN discovery, Matchmaking & Server Browser metadata
  app.get('/api/server-info', (req, res) => {
    const lanAddresses = getLanIpAddresses();
    const region = matchmakingService.getRegionInfo();
    const requestHost =
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim()
        : req.headers.host) || `localhost:${PORT}`;
    res.json({
      title: 'OPERATION ZERO',
      version: '1.0.0',
      status: platformStore.getConfig().maintenanceMode ? 'maintenance' : 'running',
      port: PORT,
      lanAddresses: process.env.NODE_ENV === 'production' ? [] : lanAddresses,
      lanUrls: process.env.NODE_ENV === 'production' ? [] : lanAddresses.map((ip) => `http://${ip}:${PORT}`),
      endpointHost: requestHost,
      regionId: region.regionId,
      regionLabel: region.regionLabel,
      networkKind: region.regionId === 'public_primary' ? 'public' : 'lan',
      tickRate: 30,
      onlineHumanCount: matchmakingService.getOnlineHumanCount(),
      queueCountsByMode: matchmakingService.getQueueCountsByMode(),
      registeredOperators: identityStore.getTotalRegisteredCount(),
      rooms: gameServer.getRoomSummaries(),
      config: platformStore.getConfig(),
    });
  });

  let viteMiddlewares: express.RequestHandler | null = null;
  let viteInitPromise: Promise<void> | null = null;

  if (process.env.NODE_ENV !== 'production') {
    viteInitPromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      const disableHmr = process.env.DISABLE_HMR === 'true';
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: !disableHmr,
          watch: disableHmr
            ? null
            : {
                ignored: ['**/node_modules/**', '**/.git/**', '**/.playwright-cli/**', '**/data/**'],
              },
        },
        appType: 'spa',
      });
      viteMiddlewares = vite.middlewares;
    })();

    app.use(async (req, res, next) => {
      if (!viteMiddlewares && viteInitPromise) {
        await viteInitPromise;
      }
      if (viteMiddlewares) {
        viteMiddlewares(req, res, next);
      } else {
        next();
      }
    });
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    const lanIps = getLanIpAddresses();
    console.log(`[OPERATION ZERO] Authoritative Server listening on http://${HOST}:${PORT}`);
    console.log(`[OPERATION ZERO] LAN Join URLs: ${lanIps.map((ip) => `http://${ip}:${PORT}`).join(', ')}`);
  });

  let shuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[OPERATION ZERO] Received ${signal}, shutting down cleanly...`);
    gameServer.stop();
    io.close(() => {
      httpServer.close(() => {
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(0), 2500).unref();
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start Operation Zero server:', err);
  process.exit(1);
});
