import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import { GameMode } from '../shared/constants.ts';
import {
  type DirectMessageEntry,
  type FriendEntry,
  type FriendRequestEntry,
  type GlobalChatMessage,
  type OperativeDiscoveryFilter,
  type OperativeDiscoveryResponse,
  type PartyInviteEntry,
  type PlayerPresenceStatus,
  type RecommendedOperativeEntry,
  SOCKET_EVENTS,
  type SocialStatePayload,
} from '../shared/protocol.ts';
import type { IdentityStore } from './IdentityStore.ts';

export interface SocialReportRecord {
  id: string;
  reporterPlayerId: string;
  targetPlayerId: string;
  reason: string;
  timestamp: number;
}

interface SocialStorageFile {
  version: number;
  friendships: Record<string, Record<string, number>>; // playerId -> { friendPlayerId: sinceTimestamp }
  friendRequests: FriendRequestEntry[];
  directMessages: DirectMessageEntry[];
  globalMessages?: GlobalChatMessage[];
  recentTeammates?: Record<string, Record<string, number>>;
  blockedByPlayer: Record<string, string[]>;
  mutedByPlayer: Record<string, string[]>;
  reports: SocialReportRecord[];
}

export function sanitizeChatText(raw: unknown, maxLen = 240): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]*>?/gm, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export class SocialManager {
  private readonly storagePath: string;
  private readonly io: SocketIOServer | null;
  private readonly identityStore: IdentityStore;

  private friendships = new Map<string, Map<string, number>>();
  private friendRequests: FriendRequestEntry[] = [];
  private directMessages: DirectMessageEntry[] = [];
  private globalMessages: GlobalChatMessage[] = [];
  private partyInvites: PartyInviteEntry[] = [];
  private blockedByPlayer = new Map<string, Set<string>>();
  private mutedByPlayer = new Map<string, Set<string>>();
  private reports: SocialReportRecord[] = [];
  private recentTeammates = new Map<string, Map<string, number>>();

  private playerToSockets = new Map<string, Set<string>>();
  private socketToPlayer = new Map<string, string>();
  private playerCurrentRoom = new Map<string, string>();
  private lastGlobalMsgByPlayer = new Map<string, { text: string; ts: number }>();

  constructor(
    ioOrIdentityStore: SocketIOServer | IdentityStore,
    identityStoreOrPath?: IdentityStore | string,
    customStoragePath?: string
  ) {
    if ('getByPlayerId' in ioOrIdentityStore) {
      this.io = null;
      this.identityStore = ioOrIdentityStore;
      this.storagePath =
        (typeof identityStoreOrPath === 'string' ? identityStoreOrPath : undefined) ||
        path.resolve(process.cwd(), 'data', 'social.json');
    } else {
      this.io = ioOrIdentityStore;
      this.identityStore = identityStoreOrPath as IdentityStore;
      this.storagePath =
        customStoragePath || path.resolve(process.cwd(), 'data', 'social.json');
    }
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storagePath)) return;
      const raw = fs.readFileSync(this.storagePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<SocialStorageFile>;
      if (parsed.friendships && typeof parsed.friendships === 'object') {
        for (const [pid, mapObj] of Object.entries(parsed.friendships)) {
          const inner = new Map<string, number>();
          if (mapObj && typeof mapObj === 'object') {
            for (const [fid, ts] of Object.entries(mapObj)) {
              inner.set(fid, Number(ts) || Date.now());
            }
          }
          this.friendships.set(pid, inner);
        }
      }
      if (Array.isArray(parsed.friendRequests)) {
        this.friendRequests = parsed.friendRequests.slice(-500);
      }
      if (Array.isArray(parsed.directMessages)) {
        this.directMessages = parsed.directMessages.slice(-1000);
      }
      if (Array.isArray(parsed.globalMessages)) {
        this.globalMessages = parsed.globalMessages.slice(-120);
      }
      if (parsed.recentTeammates && typeof parsed.recentTeammates === 'object') {
        for (const [pid, mapObj] of Object.entries(parsed.recentTeammates)) {
          const inner = new Map<string, number>();
          if (mapObj && typeof mapObj === 'object') {
            for (const [tid, ts] of Object.entries(mapObj)) {
              inner.set(tid, Number(ts) || Date.now());
            }
          }
          this.recentTeammates.set(pid, inner);
        }
      }
      if (parsed.blockedByPlayer && typeof parsed.blockedByPlayer === 'object') {
        for (const [pid, arr] of Object.entries(parsed.blockedByPlayer)) {
          if (Array.isArray(arr)) {
            this.blockedByPlayer.set(pid, new Set(arr));
          }
        }
      }
      if (parsed.mutedByPlayer && typeof parsed.mutedByPlayer === 'object') {
        for (const [pid, arr] of Object.entries(parsed.mutedByPlayer)) {
          if (Array.isArray(arr)) {
            this.mutedByPlayer.set(pid, new Set(arr));
          }
        }
      }
      if (Array.isArray(parsed.reports)) {
        this.reports = parsed.reports.slice(-300);
      }
    } catch (err) {
      console.warn('[SocialManager] Failed to load social store:', err);
    }
  }

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private isWritingAsync = false;
  private pendingWrite = false;

  private buildStoragePayload(): SocialStorageFile {
    const friendshipsObj: Record<string, Record<string, number>> = {};
    for (const [pid, fMap] of this.friendships.entries()) {
      friendshipsObj[pid] = Object.fromEntries(fMap.entries());
    }
    const recentTeammatesObj: Record<string, Record<string, number>> = {};
    for (const [pid, tMap] of this.recentTeammates.entries()) {
      recentTeammatesObj[pid] = Object.fromEntries(tMap.entries());
    }
    const blockedObj: Record<string, string[]> = {};
    for (const [pid, set] of this.blockedByPlayer.entries()) {
      blockedObj[pid] = Array.from(set);
    }
    const mutedObj: Record<string, string[]> = {};
    for (const [pid, set] of this.mutedByPlayer.entries()) {
      mutedObj[pid] = Array.from(set);
    }
    return {
      version: 2,
      friendships: friendshipsObj,
      friendRequests: this.friendRequests.slice(-500),
      directMessages: this.directMessages.slice(-1000),
      globalMessages: this.globalMessages.slice(-120),
      recentTeammates: recentTeammatesObj,
      blockedByPlayer: blockedObj,
      mutedByPlayer: mutedObj,
      reports: this.reports.slice(-300),
    };
  }

  public flushSync(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      const dir = path.dirname(this.storagePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload = this.buildStoragePayload();
      const tmp = `${this.storagePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tmp, this.storagePath);
    } catch (err) {
      console.warn('[SocialManager] Failed to flush social store:', err);
    }
  }

  private saveToDisk(): void {
    if (this.lastGlobalMsgByPlayer.size > 400) {
      const cutoff = Date.now() - 60_000;
      for (const [k, v] of this.lastGlobalMsgByPlayer.entries()) {
        if (v.ts < cutoff) this.lastGlobalMsgByPlayer.delete(k);
      }
    }
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.writeAsync();
    }, 120);
    if (typeof this.saveTimer.unref === 'function') {
      this.saveTimer.unref();
    }
  }

  private async writeAsync(): Promise<void> {
    if (this.isWritingAsync) {
      this.pendingWrite = true;
      return;
    }
    this.isWritingAsync = true;
    try {
      const dir = path.dirname(this.storagePath);
      await fs.promises.mkdir(dir, { recursive: true });
      const payload = this.buildStoragePayload();
      const tmp = `${this.storagePath}.tmp`;
      await fs.promises.writeFile(tmp, JSON.stringify(payload, null, 2), 'utf8');
      await fs.promises.rename(tmp, this.storagePath);
    } catch (err) {
      console.warn('[SocialManager] Failed to persist social store:', err);
    } finally {
      this.isWritingAsync = false;
      if (this.pendingWrite) {
        this.pendingWrite = false;
        void this.writeAsync();
      }
    }
  }

  public registerOnlineSocket(socketId: string, playerId: string, roomId?: string | null): void {
    this.bindSocketPlayer(socketId, playerId);
    if (roomId !== undefined) {
      this.setPlayerRoom(playerId, roomId || undefined);
    }
  }

  public unregisterSocket(socketId: string): void {
    this.unbindSocket(socketId);
  }

  public getSocketsForPlayer(playerId: string): string[] {
    const set = this.playerToSockets.get(playerId);
    return set ? Array.from(set) : [];
  }

  public bindSocketPlayer(socketId: string, playerId: string): void {
    const prevPlayerId = this.socketToPlayer.get(socketId);
    if (prevPlayerId && prevPlayerId !== playerId) {
      const prevSet = this.playerToSockets.get(prevPlayerId);
      prevSet?.delete(socketId);
    }
    this.socketToPlayer.set(socketId, playerId);
    let set = this.playerToSockets.get(playerId);
    if (!set) {
      set = new Set();
      this.playerToSockets.set(playerId, set);
    }
    set.add(socketId);
    this.notifyFriendsPresence(playerId);
  }

  public unbindSocket(socketId: string): void {
    const playerId = this.socketToPlayer.get(socketId);
    this.socketToPlayer.delete(socketId);
    if (playerId) {
      const set = this.playerToSockets.get(playerId);
      if (set) {
        set.delete(socketId);
        if (set.size === 0) {
          this.playerToSockets.delete(playerId);
          this.playerCurrentRoom.delete(playerId);
        }
      }
      this.notifyFriendsPresence(playerId);
    }
  }

  public setPlayerRoom(playerId: string, roomId?: string): void {
    if (!roomId) {
      this.playerCurrentRoom.delete(playerId);
    } else {
      this.playerCurrentRoom.set(playerId, roomId);
    }
    this.notifyFriendsPresence(playerId);
  }

  public isPlayerOnline(playerId: string): boolean {
    const set = this.playerToSockets.get(playerId);
    return Boolean(set && set.size > 0);
  }

  private resolveCallsign(playerId: string): string {
    const rec = this.identityStore.getByPlayerId(playerId);
    return rec ? rec.displayUsername : `OP_${playerId.slice(-6).toUpperCase()}`;
  }

  public isBlockedEitherWay(playerA: string, playerB: string): boolean {
    return (
      Boolean(this.blockedByPlayer.get(playerA)?.has(playerB)) ||
      Boolean(this.blockedByPlayer.get(playerB)?.has(playerA))
    );
  }

  public isMutedBy(viewerPlayerId: string, senderPlayerId: string): boolean {
    return Boolean(this.mutedByPlayer.get(viewerPlayerId)?.has(senderPlayerId));
  }

  public getSocialStateForPlayer(playerId: string): SocialStatePayload {
    return this.buildSocialState(playerId);
  }

  public buildClientState(
    playerId: string,
    presenceResolver?: (pid: string) => { online: boolean; roomId?: string | null }
  ): SocialStatePayload {
    const state = this.buildSocialState(playerId);
    if (presenceResolver) {
      state.friends = state.friends.map((f) => {
        const pres = presenceResolver(f.playerId);
        return {
          ...f,
          online: pres.online,
          currentRoomId: pres.roomId || undefined,
        };
      });
    }
    return state;
  }

  public buildSocialState(playerId: string): SocialStatePayload {
    const now = Date.now();
    this.partyInvites = this.partyInvites.filter(
      (inv) => inv.expiresAt > now && inv.status === 'pending'
    );

    const blockedSet = this.blockedByPlayer.get(playerId) || new Set<string>();
    const mutedSet = this.mutedByPlayer.get(playerId) || new Set<string>();

    const friendMap = this.friendships.get(playerId) || new Map<string, number>();
    const friends: FriendEntry[] = [];
    for (const [fid, sinceTs] of friendMap.entries()) {
      if (blockedSet.has(fid)) continue;
      friends.push({
        playerId: fid,
        callsign: this.resolveCallsign(fid),
        online: this.isPlayerOnline(fid),
        currentRoomId: this.playerCurrentRoom.get(fid),
        sinceTimestamp: sinceTs,
      });
    }
    friends.sort(
      (a, b) => Number(b.online) - Number(a.online) || a.callsign.localeCompare(b.callsign)
    );

    const incomingRequests = this.friendRequests.filter(
      (r) =>
        r.toPlayerId === playerId &&
        r.status === 'pending' &&
        !this.isBlockedEitherWay(playerId, r.fromPlayerId)
    );
    const outgoingRequests = this.friendRequests.filter(
      (r) => r.fromPlayerId === playerId && r.status === 'pending'
    );

    const directMessages = this.directMessages
      .filter(
        (m) =>
          (m.fromPlayerId === playerId || m.toPlayerId === playerId) &&
          !this.isBlockedEitherWay(m.fromPlayerId, m.toPlayerId)
      )
      .slice(-120);

    const visibleGlobal = this.globalMessages
      .filter(
        (m) =>
          !blockedSet.has(m.senderPlayerId) && !mutedSet.has(m.senderPlayerId)
      )
      .slice(-80);

    const partyInvites = this.partyInvites.filter(
      (inv) =>
        inv.toPlayerId === playerId &&
        inv.status === 'pending' &&
        inv.expiresAt > now &&
        !this.isBlockedEitherWay(playerId, inv.fromPlayerId)
    );

    return {
      playerId,
      callsign: this.resolveCallsign(playerId),
      globalMessages: visibleGlobal,
      friends,
      incomingRequests,
      outgoingRequests,
      directMessages,
      partyInvites,
      blockedPlayerIds: Array.from(blockedSet),
      mutedPlayerIds: Array.from(mutedSet),
    };
  }

  public emitSocialStateToPlayer(playerId: string): void {
    if (!this.io) return;
    const sockets = this.playerToSockets.get(playerId);
    if (!sockets || sockets.size === 0) return;
    const state = this.buildSocialState(playerId);
    for (const sid of sockets) {
      this.io.to(sid).emit(SOCKET_EVENTS.SOCIAL_STATE_RESPONSE, state);
      this.io.to(sid).emit(SOCKET_EVENTS.SOCIAL_STATE, state);
    }
  }

  private notifyFriendsPresence(playerId: string): void {
    const friendMap = this.friendships.get(playerId);
    if (!friendMap) return;
    for (const fid of friendMap.keys()) {
      this.emitSocialStateToPlayer(fid);
    }
  }

  public postGlobalMessage(
    senderPlayerId: string,
    rawText: unknown
  ): {
    ok: boolean;
    message?: string;
    entry?: GlobalChatMessage;
    chatMessage?: GlobalChatMessage & { senderId: string };
  } {
    return this.sendGlobalMessage(senderPlayerId, rawText);
  }

  public postGlobalChat(
    senderPlayerId: string,
    rawText: unknown
  ): {
    ok: boolean;
    message?: string;
    entry?: GlobalChatMessage;
    chatMessage?: GlobalChatMessage & { senderId: string };
  } {
    return this.sendGlobalMessage(senderPlayerId, rawText);
  }

  public sendGlobalMessage(
    senderPlayerId: string,
    rawText: unknown
  ): {
    ok: boolean;
    message?: string;
    entry?: GlobalChatMessage;
    chatMessage?: GlobalChatMessage & { senderId: string };
  } {
    const clean = sanitizeChatText(rawText, 240);
    if (!clean) {
      return { ok: false, message: 'Message cannot be empty.' };
    }

    const now = Date.now();
    const prev = this.lastGlobalMsgByPlayer.get(senderPlayerId);
    if (prev) {
      if (now - prev.ts < 800) {
        return { ok: false, message: 'Sending messages too quickly. Please wait a moment.' };
      }
      if (prev.text.toLowerCase() === clean.toLowerCase() && now - prev.ts < 8000) {
        return { ok: false, message: 'Duplicate message blocked by spam filter.' };
      }
    }

    const entry: GlobalChatMessage = {
      id: `gmsg_${now}_${crypto.randomBytes(3).toString('hex')}`,
      senderPlayerId,
      senderCallsign: this.resolveCallsign(senderPlayerId),
      text: clean,
      timestamp: now,
    };

    this.lastGlobalMsgByPlayer.set(senderPlayerId, { text: clean, ts: now });
    this.globalMessages.push(entry);
    if (this.globalMessages.length > 120) {
      this.globalMessages.shift();
    }
    this.saveToDisk();

    if (this.io) {
      for (const [recipientPid, socketIds] of this.playerToSockets.entries()) {
        if (
          this.isBlockedEitherWay(senderPlayerId, recipientPid) ||
          this.isMutedBy(recipientPid, senderPlayerId)
        ) {
          continue;
        }
        for (const sid of socketIds) {
          this.io.to(sid).emit(SOCKET_EVENTS.SOCIAL_GLOBAL_CHAT_BROADCAST, entry);
        }
      }
    }

    return {
      ok: true,
      entry,
      chatMessage: { ...entry, senderId: entry.senderPlayerId },
    };
  }

  public searchPlayers(
    queryOrRequester: string,
    requesterOrQuery?: unknown
  ): Array<{
    playerId: string;
    callsign: string;
    username: string;
    online: boolean;
    isFriend: boolean;
    requestPending: boolean;
  }> {
    // Support both searchPlayers(requesterPlayerId, query) and searchPlayers(query, requesterPlayerId)
    let requesterPlayerId = queryOrRequester;
    let query = typeof requesterOrQuery === 'string' ? requesterOrQuery : '';
    if (
      typeof requesterOrQuery === 'string' &&
      this.identityStore.getByPlayerId(requesterOrQuery) &&
      !this.identityStore.getByPlayerId(queryOrRequester)
    ) {
      requesterPlayerId = requesterOrQuery;
      query = queryOrRequester;
    }

    const q = query.trim().toLowerCase();
    const all = this.identityStore.listAllIdentities();
    const myFriends = this.friendships.get(requesterPlayerId) || new Map<string, number>();

    return all
      .filter((rec) => {
        if (rec.playerId === requesterPlayerId) return false;
        if (this.isBlockedEitherWay(requesterPlayerId, rec.playerId)) return false;
        if (!q) return true;
        return (
          rec.normalizedUsername.includes(q) ||
          rec.playerId.toLowerCase().includes(q)
        );
      })
      .slice(0, 25)
      .map((rec) => ({
        playerId: rec.playerId,
        callsign: rec.displayUsername,
        username: rec.displayUsername,
        online: this.isPlayerOnline(rec.playerId),
        isFriend: myFriends.has(rec.playerId),
        requestPending: this.friendRequests.some(
          (r) =>
            r.status === 'pending' &&
            ((r.fromPlayerId === requesterPlayerId && r.toPlayerId === rec.playerId) ||
              (r.fromPlayerId === rec.playerId && r.toPlayerId === requesterPlayerId))
        ),
      }));
  }

  public sendFriendRequest(
    fromPlayerId: string,
    targetIdentifier: unknown
  ): { ok: boolean; code: string; message: string; targetPlayerId?: string } {
    const targetRaw = typeof targetIdentifier === 'string' ? targetIdentifier.trim() : '';
    if (!targetRaw) {
      return { ok: false, code: 'INVALID_TARGET', message: 'Enter a valid Callsign or Player ID.' };
    }

    const targetRecord =
      this.identityStore.getByPlayerId(targetRaw) ||
      this.identityStore.getByUsername(targetRaw);

    if (!targetRecord) {
      return {
        ok: false,
        code: 'PLAYER_NOT_FOUND',
        message: `No registered operator found matching "${targetRaw}".`,
      };
    }

    const toPlayerId = targetRecord.playerId;
    if (toPlayerId === fromPlayerId) {
      return {
        ok: false,
        code: 'CANNOT_FRIEND_SELF',
        message: 'You cannot send a friend request to yourself.',
      };
    }

    if (this.isBlockedEitherWay(fromPlayerId, toPlayerId)) {
      return {
        ok: false,
        code: 'BLOCKED',
        message: 'Unable to send friend request to this operator.',
      };
    }

    if (this.friendships.get(fromPlayerId)?.has(toPlayerId)) {
      return {
        ok: false,
        code: 'ALREADY_FRIENDS',
        message: `${targetRecord.displayUsername} is already on your Friends list.`,
      };
    }

    // Handle simultaneous reciprocal requests cleanly: if target already requested us, auto-accept both!
    const reciprocalPending = this.friendRequests.find(
      (r) =>
        r.status === 'pending' &&
        r.fromPlayerId === toPlayerId &&
        r.toPlayerId === fromPlayerId
    );
    if (reciprocalPending) {
      const accepted = this.respondFriendRequest(fromPlayerId, reciprocalPending.id, 'accept');
      return {
        ok: accepted.ok,
        code: 'MUTUAL_ACCEPTED',
        message: `Mutual request detected — you are now friends with ${targetRecord.displayUsername}!`,
        targetPlayerId: toPlayerId,
      };
    }

    const existingPending = this.friendRequests.find(
      (r) =>
        r.status === 'pending' &&
        r.fromPlayerId === fromPlayerId &&
        r.toPlayerId === toPlayerId
    );
    if (existingPending) {
      return {
        ok: false,
        code: 'ALREADY_REQUESTED',
        message: 'You have already sent a friend request to this operator.',
      };
    }

    const reqEntry: FriendRequestEntry = {
      id: `freq_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      fromPlayerId,
      fromCallsign: this.resolveCallsign(fromPlayerId),
      toPlayerId,
      toCallsign: targetRecord.displayUsername,
      status: 'pending',
      timestamp: Date.now(),
    };

    this.friendRequests.push(reqEntry);
    this.saveToDisk();

    this.emitSocialStateToPlayer(fromPlayerId);
    this.emitSocialStateToPlayer(toPlayerId);

    return {
      ok: true,
      code: 'REQUEST_SENT',
      message: `Friend request sent to ${targetRecord.displayUsername}.`,
      targetPlayerId: toPlayerId,
    };
  }

  public respondFriendRequest(
    responderPlayerId: string,
    requestIdOrFromPlayerId: string,
    actionOrAccept: 'accept' | 'reject' | boolean
  ): { ok: boolean; message: string; otherPlayerId?: string } {
    const reqEntry = this.friendRequests.find(
      (r) =>
        (r.id === requestIdOrFromPlayerId || r.fromPlayerId === requestIdOrFromPlayerId) &&
        r.toPlayerId === responderPlayerId &&
        r.status === 'pending'
    );
    if (!reqEntry) {
      return { ok: false, message: 'Friend request not found or already resolved.' };
    }

    const isAccept = actionOrAccept === true || actionOrAccept === 'accept';
    reqEntry.status = isAccept ? 'accepted' : 'rejected';
    if (isAccept) {
      const now = Date.now();
      if (!this.friendships.has(reqEntry.fromPlayerId)) {
        this.friendships.set(reqEntry.fromPlayerId, new Map());
      }
      if (!this.friendships.has(reqEntry.toPlayerId)) {
        this.friendships.set(reqEntry.toPlayerId, new Map());
      }
      this.friendships.get(reqEntry.fromPlayerId)!.set(reqEntry.toPlayerId, now);
      this.friendships.get(reqEntry.toPlayerId)!.set(reqEntry.fromPlayerId, now);
    }

    this.saveToDisk();
    this.emitSocialStateToPlayer(reqEntry.fromPlayerId);
    this.emitSocialStateToPlayer(reqEntry.toPlayerId);

    return {
      ok: true,
      message: isAccept
        ? `You are now friends with ${reqEntry.fromCallsign}.`
        : 'Friend request declined.',
      otherPlayerId: reqEntry.fromPlayerId,
    };
  }

  public cancelFriendRequest(
    actorPlayerId: string,
    requestId: string
  ): { ok: boolean; message: string; targetPlayerId?: string } {
    const idx = this.friendRequests.findIndex(
      (r) =>
        r.id === requestId &&
        r.fromPlayerId === actorPlayerId &&
        r.status === 'pending'
    );
    if (idx === -1) {
      return { ok: false, message: 'Outgoing friend request not found.' };
    }
    const [removed] = this.friendRequests.splice(idx, 1);
    this.saveToDisk();
    this.emitSocialStateToPlayer(actorPlayerId);
    this.emitSocialStateToPlayer(removed.toPlayerId);
    return {
      ok: true,
      message: `Cancelled friend request to ${removed.toCallsign}.`,
      targetPlayerId: removed.toPlayerId,
    };
  }

  public markDirectMessagesRead(actorPlayerId: string, peerPlayerId: string): number {
    let marked = 0;
    for (const dm of this.directMessages) {
      if (dm.fromPlayerId === peerPlayerId && dm.toPlayerId === actorPlayerId && !dm.read) {
        dm.read = true;
        marked++;
      }
    }
    if (marked > 0) {
      this.saveToDisk();
    }
    return marked;
  }

  public recordRecentTeammates(playerIds: string[]): void {
    const unique = Array.from(new Set(playerIds.filter(Boolean)));
    if (unique.length < 2) return;
    const now = Date.now();
    for (const pid of unique) {
      if (!this.recentTeammates.has(pid)) {
        this.recentTeammates.set(pid, new Map());
      }
      const map = this.recentTeammates.get(pid)!;
      for (const other of unique) {
        if (other === pid) continue;
        map.set(other, now);
      }
      // Cap at 40 most recent teammates per player
      if (map.size > 40) {
        const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 40);
        this.recentTeammates.set(pid, new Map(sorted));
      }
    }
    this.saveToDisk();
  }

  public discoverOperatives(
    requesterPlayerId: string,
    opts: {
      filter?: OperativeDiscoveryFilter;
      query?: string;
      page?: number;
      pageSize?: number;
      getPresence?: (playerId: string) => PlayerPresenceStatus;
      getProfileMeta?: (playerId: string) => { level: number; operatorId: string };
    } = {}
  ): OperativeDiscoveryResponse {
    const filter: OperativeDiscoveryFilter = opts.filter || 'recommended';
    const query = String(opts.query || '').trim().toLowerCase();
    const page = Math.max(1, Math.floor(Number(opts.page) || 1));
    const pageSize = Math.max(4, Math.min(30, Math.floor(Number(opts.pageSize) || 12)));

    const myFriends = this.friendships.get(requesterPlayerId) || new Map<string, number>();
    const myRecent = this.recentTeammates.get(requesterPlayerId) || new Map<string, number>();
    const requesterMeta = opts.getProfileMeta?.(requesterPlayerId) || { level: 1, operatorId: 'char_vanguard_default' };
    const all = this.identityStore.listAllIdentities();

    const entries: RecommendedOperativeEntry[] = [];

    for (const rec of all) {
      if (rec.playerId === requesterPlayerId) continue;
      if (this.isBlockedEitherWay(requesterPlayerId, rec.playerId)) continue;

      if (query) {
        const matchesName = rec.normalizedUsername.includes(query) || rec.displayUsername.toLowerCase().includes(query);
        const matchesId = rec.playerId.toLowerCase().includes(query);
        if (!matchesName && !matchesId) continue;
      }

      const online = this.isPlayerOnline(rec.playerId);
      const presence: PlayerPresenceStatus = opts.getPresence
        ? opts.getPresence(rec.playerId)
        : online
        ? 'online'
        : 'offline';

      const isFriend = myFriends.has(rec.playerId);
      const incoming = this.friendRequests.find(
        (r) => r.status === 'pending' && r.fromPlayerId === rec.playerId && r.toPlayerId === requesterPlayerId
      );
      const outgoing = this.friendRequests.find(
        (r) => r.status === 'pending' && r.fromPlayerId === requesterPlayerId && r.toPlayerId === rec.playerId
      );

      let relationship: RecommendedOperativeEntry['relationship'] = 'none';
      let pendingRequestId: string | undefined;
      if (isFriend) {
        relationship = 'friend';
      } else if (incoming) {
        relationship = 'incoming_request';
        pendingRequestId = incoming.id;
      } else if (outgoing) {
        relationship = 'outgoing_request';
        pendingRequestId = outgoing.id;
      }

      const recentTs = myRecent.get(rec.playerId) || 0;
      const recentTeammate = recentTs > 0;

      if (filter === 'online' && !online) continue;
      if (filter === 'recent_teammates' && !recentTeammate) continue;
      if (filter === 'recommended' && isFriend && !query) continue;

      // Compute mutual friends count deterministically
      const theirFriends = this.friendships.get(rec.playerId);
      let mutualFriendsCount = 0;
      if (theirFriends) {
        for (const fid of myFriends.keys()) {
          if (theirFriends.has(fid)) mutualFriendsCount++;
        }
      }

      const meta = opts.getProfileMeta?.(rec.playerId) || {
        level: 1,
        operatorId: 'char_vanguard_default',
      };

      // Deterministic recommendation scoring
      let score = 10;
      const reasons: string[] = [];
      if (online) {
        score += 45;
        reasons.push(presence === 'in_lobby' || presence === 'online' ? 'Online now' : `Active (${presence.replace('_', ' ')})`);
      }
      if (recentTeammate) {
        score += 35;
        reasons.push('Recent teammate');
      }
      if (mutualFriendsCount > 0) {
        score += Math.min(40, mutualFriendsCount * 20);
        reasons.push(`${mutualFriendsCount} mutual friend${mutualFriendsCount > 1 ? 's' : ''}`);
      }
      if (Math.abs(meta.level - requesterMeta.level) <= 5) {
        score += 12;
        if (reasons.length === 0) reasons.push('Similar career level');
      }
      if (reasons.length === 0) {
        reasons.push('Active Operation Zero operative');
      }

      entries.push({
        playerId: rec.playerId,
        callsign: rec.displayUsername,
        level: meta.level,
        operatorId: meta.operatorId,
        presence,
        online,
        mutualFriendsCount,
        recentTeammate,
        relationship,
        pendingRequestId,
        recommendationReason: reasons[0],
        score,
      });
    }

    // Deterministic sorting: score desc -> online desc -> callsign asc -> playerId asc
    entries.sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.online) - Number(a.online) ||
        a.callsign.localeCompare(b.callsign) ||
        a.playerId.localeCompare(b.playerId)
    );

    const totalCount = entries.length;
    const startIdx = (page - 1) * pageSize;
    const paged = entries.slice(startIdx, startIdx + pageSize);

    return {
      filter,
      query,
      page,
      pageSize,
      totalCount,
      hasMore: startIdx + paged.length < totalCount,
      operatives: paged,
    };
  }

  public removeFriend(playerId: string, friendPlayerId: string): { ok: boolean; message: string } {
    this.friendships.get(playerId)?.delete(friendPlayerId);
    this.friendships.get(friendPlayerId)?.delete(playerId);
    this.saveToDisk();
    this.emitSocialStateToPlayer(playerId);
    this.emitSocialStateToPlayer(friendPlayerId);
    return { ok: true, message: 'Removed operator from Friends list.' };
  }

  public sendDirectMessage(
    fromPlayerId: string,
    toPlayerId: string,
    rawText: unknown
  ): {
    ok: boolean;
    message?: string;
    entry?: DirectMessageEntry;
    dm?: DirectMessageEntry & { senderId: string; recipientId: string };
  } {
    const clean = sanitizeChatText(rawText, 280);
    if (!clean) {
      return { ok: false, message: 'Direct message cannot be empty.' };
    }
    if (this.isBlockedEitherWay(fromPlayerId, toPlayerId)) {
      return { ok: false, message: 'Cannot send message to this operator.' };
    }
    const isFriend = Boolean(this.friendships.get(fromPlayerId)?.has(toPlayerId));
    if (!isFriend) {
      return {
        ok: false,
        message: 'Direct messages can only be sent to accepted Friends.',
      };
    }

    const entry: DirectMessageEntry = {
      id: `dm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      fromPlayerId,
      fromCallsign: this.resolveCallsign(fromPlayerId),
      toPlayerId,
      toCallsign: this.resolveCallsign(toPlayerId),
      text: clean,
      timestamp: Date.now(),
      read: false,
    };

    this.directMessages.push(entry);
    if (this.directMessages.length > 1000) {
      this.directMessages.shift();
    }
    this.saveToDisk();

    if (this.io) {
      for (const pid of [fromPlayerId, toPlayerId]) {
        const sids = this.playerToSockets.get(pid);
        if (!sids) continue;
        for (const sid of sids) {
          this.io.to(sid).emit(SOCKET_EVENTS.SOCIAL_DM_RECEIVE, entry);
        }
      }
    }

    return {
      ok: true,
      entry,
      dm: {
        ...entry,
        senderId: entry.fromPlayerId,
        recipientId: entry.toPlayerId,
      },
    };
  }

  public createPartyInvite(
    fromPlayerId: string,
    toPlayerId: string,
    roomId: string,
    roomName: string,
    mode: string,
    mapId: string
  ): { ok: boolean; message: string; invite?: PartyInviteEntry } {
    return this.sendPartyInvite({
      fromPlayerId,
      toPlayerId,
      roomId,
      roomName,
      mode: mode as GameMode,
      mapId,
    });
  }

  public sendPartyInvite(opts: {
    fromPlayerId: string;
    toPlayerId: string;
    roomId: string;
    roomName: string;
    mode: GameMode | string;
    mapId?: string;
    mapName?: string;
  }): { ok: boolean; message: string; invite?: PartyInviteEntry } {
    const { fromPlayerId, toPlayerId, roomId, roomName, mode } = opts;
    const mapId = opts.mapId || opts.mapName || 'neon_foundry';
    if (fromPlayerId === toPlayerId) {
      return { ok: false, message: 'Cannot invite yourself.' };
    }
    if (this.isBlockedEitherWay(fromPlayerId, toPlayerId)) {
      return { ok: false, message: 'Cannot invite this operator.' };
    }

    const now = Date.now();
    this.partyInvites = this.partyInvites.filter(
      (i) => i.expiresAt > now && i.status === 'pending'
    );

    const duplicate = this.partyInvites.find(
      (i) =>
        i.fromPlayerId === fromPlayerId &&
        i.toPlayerId === toPlayerId &&
        i.roomId === roomId &&
        i.status === 'pending'
    );
    if (duplicate) {
      return { ok: false, message: 'An active room invite is already pending for this friend.' };
    }

    const invite: PartyInviteEntry = {
      id: `pinv_${now}_${crypto.randomBytes(3).toString('hex')}`,
      fromPlayerId,
      fromCallsign: this.resolveCallsign(fromPlayerId),
      toPlayerId,
      roomId,
      roomName,
      mode: mode as GameMode,
      mapId,
      expiresAt: now + 60_000,
      status: 'pending',
    };

    this.partyInvites.push(invite);
    this.emitSocialStateToPlayer(toPlayerId);
    this.emitSocialStateToPlayer(fromPlayerId);
    return {
      ok: true,
      message: `Room invitation sent to ${this.resolveCallsign(toPlayerId)}.`,
      invite,
    };
  }

  public respondPartyInvite(
    responderPlayerId: string,
    inviteId: string,
    actionOrAccept: 'accept' | 'decline' | boolean
  ): { ok: boolean; message: string; invite?: PartyInviteEntry } {
    const now = Date.now();
    const inv = this.partyInvites.find(
      (i) => i.id === inviteId && i.toPlayerId === responderPlayerId
    );
    if (!inv || inv.status !== 'pending') {
      return { ok: false, message: 'Party invitation is no longer active.' };
    }
    if (now > inv.expiresAt) {
      inv.status = 'expired';
      this.emitSocialStateToPlayer(responderPlayerId);
      return { ok: false, message: 'Party invitation has expired.' };
    }

    const isAccept = actionOrAccept === true || actionOrAccept === 'accept';
    inv.status = isAccept ? 'accepted' : 'declined';
    this.emitSocialStateToPlayer(responderPlayerId);
    this.emitSocialStateToPlayer(inv.fromPlayerId);

    return {
      ok: true,
      message: isAccept
        ? `Joining ${inv.roomName} (${inv.roomId})...`
        : 'Invitation declined.',
      invite: inv,
    };
  }

  public performModeration(opts: {
    actorPlayerId: string;
    targetPlayerId: string;
    action: 'block' | 'unblock' | 'mute' | 'unmute' | 'report';
    reason?: string;
  }): { ok: boolean; message: string } {
    return this.applyModerationAction(opts);
  }

  public updateModeration(
    actorPlayerId: string,
    targetPlayerId: string,
    action: 'block' | 'unblock' | 'mute' | 'unmute' | 'report',
    reason?: string
  ): { ok: boolean; message: string } {
    return this.applyModerationAction({ actorPlayerId, targetPlayerId, action, reason });
  }

  public applyModerationAction(opts: {
    actorPlayerId: string;
    targetPlayerId: string;
    action: 'block' | 'unblock' | 'mute' | 'unmute' | 'report';
    reason?: string;
  }): { ok: boolean; message: string } {
    const { actorPlayerId, targetPlayerId, action, reason } = opts;
    if (!targetPlayerId || actorPlayerId === targetPlayerId) {
      return { ok: false, message: 'Invalid moderation target.' };
    }

    if (action === 'block') {
      if (!this.blockedByPlayer.has(actorPlayerId)) {
        this.blockedByPlayer.set(actorPlayerId, new Set());
      }
      this.blockedByPlayer.get(actorPlayerId)!.add(targetPlayerId);
      this.friendships.get(actorPlayerId)?.delete(targetPlayerId);
      this.friendships.get(targetPlayerId)?.delete(actorPlayerId);
      this.saveToDisk();
      this.emitSocialStateToPlayer(actorPlayerId);
      this.emitSocialStateToPlayer(targetPlayerId);
      return { ok: true, message: 'Operator blocked.' };
    }

    if (action === 'unblock') {
      this.blockedByPlayer.get(actorPlayerId)?.delete(targetPlayerId);
      this.saveToDisk();
      this.emitSocialStateToPlayer(actorPlayerId);
      return { ok: true, message: 'Operator unblocked.' };
    }

    if (action === 'mute') {
      if (!this.mutedByPlayer.has(actorPlayerId)) {
        this.mutedByPlayer.set(actorPlayerId, new Set());
      }
      this.mutedByPlayer.get(actorPlayerId)!.add(targetPlayerId);
      this.saveToDisk();
      this.emitSocialStateToPlayer(actorPlayerId);
      return { ok: true, message: 'Operator muted in Global Chat.' };
    }

    if (action === 'unmute') {
      this.mutedByPlayer.get(actorPlayerId)?.delete(targetPlayerId);
      this.saveToDisk();
      this.emitSocialStateToPlayer(actorPlayerId);
      return { ok: true, message: 'Operator unmuted.' };
    }

    if (action === 'report') {
      this.reports.push({
        id: `rep_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        reporterPlayerId: actorPlayerId,
        targetPlayerId,
        reason: sanitizeChatText(reason || 'Unsportsmanlike conduct', 160),
        timestamp: Date.now(),
      });
      this.saveToDisk();
      return { ok: true, message: 'Report logged for moderation review.' };
    }

    return { ok: false, message: 'Unknown moderation action.' };
  }

  public getGlobalChatMessagesForAdmin(): GlobalChatMessage[] {
    return [...this.globalMessages].slice(-120).reverse();
  }

  public deleteGlobalChatMessageByAdmin(messageId: string): boolean {
    const before = this.globalMessages.length;
    this.globalMessages = this.globalMessages.filter((m) => m.id !== messageId);
    if (this.globalMessages.length < before) {
      this.saveToDisk();
      return true;
    }
    return false;
  }

  public getOnlinePresenceForAdmin(): Array<{
    playerId: string;
    callsign: string;
    socketCount: number;
  }> {
    const list: Array<{ playerId: string; callsign: string; socketCount: number }> = [];
    for (const [playerId, sockets] of this.playerToSockets.entries()) {
      if (sockets.size > 0) {
        list.push({
          playerId,
          callsign: this.resolveCallsign(playerId),
          socketCount: sockets.size,
        });
      }
    }
    return list;
  }
}

