import crypto from 'node:crypto';
import { GameMode } from '../shared/constants.ts';
import {
  isMapCompatibleWithMode,
  LIVE_MATCHMAKING_MODES,
  MATCHMAKING_MODE_CONFIGS,
} from '../shared/matchmaking.ts';
import { isDeveloperOnlyMap } from '../shared/mapAccessPolicy.ts';
import type {
  PartyChatMessage,
  PartyLifecycleStatus,
  PartyMemberState,
  PartySquadInviteEntry,
  PartyStateSnapshot,
  PlayerPresenceStatus,
} from '../shared/protocol.ts';
import { sanitizeChatText } from './SocialManager.ts';

export const MAX_PARTY_SIZE = 8;
export const PARTY_INVITE_TTL_MS = 10 * 60 * 1000;

export interface PartyMemberProfileInput {
  playerId: string;
  callsign: string;
  level?: number;
  operatorId?: string;
  weaponId?: string;
  weaponSkin?: string;
  online?: boolean;
  presence?: PlayerPresenceStatus;
}

interface InternalPartyRecord {
  partyId: string;
  leaderPlayerId: string;
  mode: GameMode;
  mapPreference: string;
  maxSize: number;
  members: Map<string, PartyMemberState>;
  chatMessages: PartyChatMessage[];
  version: number;
  partyStatus: PartyLifecycleStatus;
  activeTicketId: string | null;
  correlationId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PartyActionResult {
  ok: boolean;
  code?: string;
  message?: string;
  party?: PartyStateSnapshot | null;
  invite?: PartySquadInviteEntry;
  chatMessage?: PartyChatMessage;
  affectedPlayerIds?: string[];
  newLeaderPlayerId?: string;
  kickedPlayerId?: string;
  navigationHint?: 'none' | 'enter_party_room' | 'enter_waiting_screen';
}

/**
 * Authoritative Server-Side Party Manager (up to 8 real players).
 *
 * Guarantees:
 * - Strictly 1..8 real players; zero fake/placeholder slots.
 * - Server-authoritative leader permissions (invite, kick, transfer, mode/map config, launch).
 * - Automatic leader promotion on leader leave/disconnect.
 * - Real-time ready validation & mode party-size compatibility enforcement (never splits a party).
 * - Isolated Party Chat separate from Global Chat.
 * - Full invite lifecycle handling offline/in-match/in-party/full/duplicate/expired/revoked/blocked states.
 */
export class PartyManager {
  private parties = new Map<string, InternalPartyRecord>();
  private playerToPartyId = new Map<string, string>();
  private invites = new Map<string, PartySquadInviteEntry>();
  private lastChatByPlayer = new Map<string, number>();

  public getPartyById(partyId: string): PartyStateSnapshot | null {
    const party = this.parties.get(partyId);
    if (!party) return null;
    return this.buildSnapshot(party);
  }

  public getPartyForPlayer(playerId: string): PartyStateSnapshot | null {
    const partyId = this.playerToPartyId.get(playerId);
    if (!partyId) return null;
    const party = this.parties.get(partyId);
    if (!party) {
      this.playerToPartyId.delete(playerId);
      return null;
    }
    return this.buildSnapshot(party);
  }

  public getPendingInvitesForPlayer(playerId: string): PartySquadInviteEntry[] {
    this.pruneExpiredInvites();
    const out: PartySquadInviteEntry[] = [];
    for (const inv of this.invites.values()) {
      if (inv.toPlayerId === playerId && inv.status === 'pending') {
        out.push({ ...inv });
      }
    }
    return out.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public createParty(leader: PartyMemberProfileInput, mode: GameMode = GameMode.TDM): PartyActionResult {
    const existingId = this.playerToPartyId.get(leader.playerId);
    if (existingId && this.parties.has(existingId)) {
      return {
        ok: true,
        party: this.buildSnapshot(this.parties.get(existingId)!),
        affectedPlayerIds: [leader.playerId],
      };
    }

    const safeMode = LIVE_MATCHMAKING_MODES.some((cfg) => cfg.id === mode) ? mode : GameMode.TDM;
    const now = Date.now();
    const partyId = `pty_${crypto.randomBytes(5).toString('hex')}`;
    const member: PartyMemberState = {
      playerId: leader.playerId,
      callsign: leader.callsign,
      level: leader.level || 1,
      operatorId: leader.operatorId || 'char_vanguard_default',
      weaponId: leader.weaponId || 'assault_rifle',
      weaponSkin: leader.weaponSkin,
      online: leader.online ?? true,
      presence: leader.presence || 'in_party',
      ready: true, // Leader defaults ready; can toggle anytime
      isLeader: true,
      joinedAtMs: now,
    };

    const record: InternalPartyRecord = {
      partyId,
      leaderPlayerId: leader.playerId,
      mode: safeMode,
      mapPreference: 'any',
      maxSize: MAX_PARTY_SIZE,
      members: new Map([[leader.playerId, member]]),
      chatMessages: [],
      version: 1,
      partyStatus: 'party_lobby',
      activeTicketId: null,
      correlationId: `ptycorr_${crypto.randomBytes(4).toString('hex')}`,
      createdAtMs: now,
      updatedAtMs: now,
    };

    this.parties.set(partyId, record);
    this.playerToPartyId.set(leader.playerId, partyId);

    return {
      ok: true,
      party: this.buildSnapshot(record),
      affectedPlayerIds: [leader.playerId],
    };
  }

  public sendInvite(opts: {
    actor: PartyMemberProfileInput;
    target: PartyMemberProfileInput;
    isBlocked?: boolean;
    targetInMatch?: boolean;
  }): PartyActionResult {
    this.pruneExpiredInvites();

    if (opts.actor.playerId === opts.target.playerId) {
      return { ok: false, code: 'SELF_INVITE', message: 'You cannot invite yourself to a party.' };
    }
    if (opts.isBlocked) {
      return { ok: false, code: 'BLOCKED', message: 'Unable to send party invite to this player.' };
    }
    if (!opts.target.online) {
      return { ok: false, code: 'TARGET_OFFLINE', message: `${opts.target.callsign} is currently offline.` };
    }
    if (opts.targetInMatch || opts.target.presence === 'in_match') {
      return { ok: false, code: 'TARGET_IN_MATCH', message: `${opts.target.callsign} is currently in an active match.` };
    }

    // Auto-create party for actor if they aren't in one yet
    let partyId = this.playerToPartyId.get(opts.actor.playerId);
    if (!partyId || !this.parties.has(partyId)) {
      const created = this.createParty(opts.actor);
      if (!created.ok || !created.party) return created;
      partyId = created.party.partyId;
    }

    const party = this.parties.get(partyId)!;
    if (party.leaderPlayerId !== opts.actor.playerId) {
      return {
        ok: false,
        code: 'NOT_LEADER',
        message: 'Only the party leader can send party invitations.',
      };
    }

    if (party.members.has(opts.target.playerId)) {
      return {
        ok: false,
        code: 'ALREADY_IN_PARTY',
        message: `${opts.target.callsign} is already in your party.`,
      };
    }

    const targetPartyId = this.playerToPartyId.get(opts.target.playerId);
    if (targetPartyId && this.parties.has(targetPartyId)) {
      return {
        ok: false,
        code: 'TARGET_IN_ANOTHER_PARTY',
        message: `${opts.target.callsign} is already in another party.`,
      };
    }

    if (party.members.size >= party.maxSize) {
      return {
        ok: false,
        code: 'PARTY_FULL',
        message: `Party is full (${party.maxSize}/${party.maxSize} operatives).`,
      };
    }

    // Prevent duplicate pending invites
    for (const existing of this.invites.values()) {
      if (
        existing.partyId === party.partyId &&
        existing.toPlayerId === opts.target.playerId &&
        existing.status === 'pending'
      ) {
        return {
          ok: false,
          code: 'DUPLICATE_INVITE',
          message: `An active party invite is already pending for ${opts.target.callsign}.`,
        };
      }
    }

    const now = Date.now();
    const invite: PartySquadInviteEntry = {
      inviteId: `pinv_${now}_${crypto.randomBytes(4).toString('hex')}`,
      partyId: party.partyId,
      fromPlayerId: opts.actor.playerId,
      fromCallsign: opts.actor.callsign,
      toPlayerId: opts.target.playerId,
      toCallsign: opts.target.callsign,
      mode: party.mode,
      mapPreference: party.mapPreference,
      memberCount: party.members.size,
      maxSize: party.maxSize,
      createdAtMs: now,
      expiresAtMs: now + PARTY_INVITE_TTL_MS,
      status: 'pending',
    };

    this.invites.set(invite.inviteId, invite);
    party.updatedAtMs = now;

    return {
      ok: true,
      invite,
      party: this.buildSnapshot(party),
      affectedPlayerIds: [...Array.from(party.members.keys()), opts.target.playerId],
    };
  }

  public revokeInvite(actorPlayerId: string, inviteId: string): PartyActionResult {
    const invite = this.invites.get(inviteId);
    if (!invite || invite.status !== 'pending') {
      return { ok: false, code: 'INVITE_NOT_FOUND', message: 'Party invite is no longer active.' };
    }
    const party = this.parties.get(invite.partyId);
    if (!party || party.leaderPlayerId !== actorPlayerId) {
      return { ok: false, code: 'NOT_LEADER', message: 'Only the party leader can revoke invitations.' };
    }
    invite.status = 'revoked';
    party.updatedAtMs = Date.now();
    return {
      ok: true,
      invite: { ...invite },
      party: this.buildSnapshot(party),
      affectedPlayerIds: [...Array.from(party.members.keys()), invite.toPlayerId],
    };
  }

  public respondToInvite(
    actor: PartyMemberProfileInput,
    inviteId: string,
    accept: boolean
  ): PartyActionResult {
    this.pruneExpiredInvites();
    const invite = this.invites.get(inviteId);
    if (!invite) {
      return { ok: false, code: 'INVITE_NOT_FOUND', message: 'Party invite not found.' };
    }
    if (invite.toPlayerId !== actor.playerId) {
      return { ok: false, code: 'UNAUTHORIZED', message: 'This invite belongs to another player.' };
    }
    if (invite.status !== 'pending') {
      return {
        ok: false,
        code: `INVITE_${invite.status.toUpperCase()}`,
        message: `This party invite has already been ${invite.status}.`,
      };
    }

    const party = this.parties.get(invite.partyId);
    if (!party) {
      invite.status = 'expired';
      return { ok: false, code: 'PARTY_DISSOLVED', message: 'That party no longer exists.' };
    }

    if (!accept) {
      invite.status = 'declined';
      return {
        ok: true,
        invite: { ...invite },
        party: this.getPartyForPlayer(actor.playerId),
        affectedPlayerIds: [...Array.from(party.members.keys()), actor.playerId],
      };
    }

    if (party.members.size >= party.maxSize) {
      invite.status = 'expired';
      return {
        ok: false,
        code: 'PARTY_FULL',
        message: `Party is already full (${party.maxSize}/${party.maxSize}).`,
      };
    }

    // Leave any previous party cleanly before joining the new one
    const prevAffected: string[] = [];
    const existingPartyId = this.playerToPartyId.get(actor.playerId);
    if (existingPartyId && existingPartyId !== party.partyId) {
      const left = this.leaveParty(actor.playerId);
      if (left.affectedPlayerIds) prevAffected.push(...left.affectedPlayerIds);
    }

    const now = Date.now();
    invite.status = 'accepted';
    party.members.set(actor.playerId, {
      playerId: actor.playerId,
      callsign: actor.callsign,
      level: actor.level || 1,
      operatorId: actor.operatorId || 'char_vanguard_default',
      weaponId: actor.weaponId || 'assault_rifle',
      weaponSkin: actor.weaponSkin,
      online: true,
      presence: 'in_party',
      ready: false, // Newly joined members must explicitly ready up
      isLeader: false,
      joinedAtMs: now,
    });
    this.playerToPartyId.set(actor.playerId, party.partyId);
    party.updatedAtMs = now;

    party.version += 1;
    party.updatedAtMs = Date.now();
    return {
      ok: true,
      invite: { ...invite },
      party: this.buildSnapshot(party, 'enter_party_room'),
      affectedPlayerIds: Array.from(new Set([...prevAffected, ...Array.from(party.members.keys())])),
      navigationHint: 'enter_party_room',
    };
  }

  public setMemberReady(actorPlayerId: string, ready: boolean): PartyActionResult {
    const partyId = this.playerToPartyId.get(actorPlayerId);
    if (!partyId) {
      return { ok: false, code: 'NOT_IN_PARTY', message: 'You are not in a party.' };
    }
    const party = this.parties.get(partyId);
    if (!party) return { ok: false, code: 'NOT_IN_PARTY', message: 'Party not found.' };
    const member = party.members.get(actorPlayerId);
    if (!member) return { ok: false, code: 'NOT_IN_PARTY', message: 'Member not found.' };

    member.ready = Boolean(ready);
    party.version += 1;
    party.updatedAtMs = Date.now();
    return {
      ok: true,
      party: this.buildSnapshot(party),
      affectedPlayerIds: Array.from(party.members.keys()),
    };
  }

  public updateConfig(
    actorPlayerId: string,
    opts: { mode?: GameMode; mapPreference?: string; allowDeveloperOnlyMaps?: boolean }
  ): PartyActionResult {
    const partyId = this.playerToPartyId.get(actorPlayerId);
    if (!partyId) return { ok: false, code: 'NOT_IN_PARTY', message: 'You are not in a party.' };
    const party = this.parties.get(partyId);
    if (!party) return { ok: false, code: 'NOT_IN_PARTY', message: 'Party not found.' };
    if (party.leaderPlayerId !== actorPlayerId) {
      return {
        ok: false,
        code: 'NOT_LEADER',
        message: 'Only the party leader can change mode or map preference.',
      };
    }

    if (opts.mode && LIVE_MATCHMAKING_MODES.some((cfg) => cfg.id === opts.mode)) {
      party.mode = opts.mode;
      if (party.mapPreference !== 'any' && !isMapCompatibleWithMode(party.mapPreference, party.mode)) {
        party.mapPreference = 'any';
      }
    }
    if (typeof opts.mapPreference === 'string') {
      if (isDeveloperOnlyMap(opts.mapPreference) && !opts.allowDeveloperOnlyMaps) {
        return {
          ok: false,
          code: 'MAP_RESTRICTED_UNDER_CONSTRUCTION',
          message: 'Neo-Cyberia 1999 is under construction and restricted to developer testing.',
        };
      }
      if (opts.mapPreference === 'any' || isMapCompatibleWithMode(opts.mapPreference, party.mode)) {
        party.mapPreference = opts.mapPreference;
      }
    }

    party.version += 1;
    party.updatedAtMs = Date.now();
    return {
      ok: true,
      party: this.buildSnapshot(party),
      affectedPlayerIds: Array.from(party.members.keys()),
    };
  }

  public kickMember(actorPlayerId: string, targetPlayerId: string): PartyActionResult {
    const partyId = this.playerToPartyId.get(actorPlayerId);
    if (!partyId) return { ok: false, code: 'NOT_IN_PARTY', message: 'You are not in a party.' };
    const party = this.parties.get(partyId);
    if (!party) return { ok: false, code: 'NOT_IN_PARTY', message: 'Party not found.' };
    if (party.leaderPlayerId !== actorPlayerId) {
      return { ok: false, code: 'NOT_LEADER', message: 'Only the party leader can kick members.' };
    }
    if (actorPlayerId === targetPlayerId) {
      return { ok: false, code: 'CANNOT_KICK_SELF', message: 'Use Leave Party to exit the squad.' };
    }
    if (!party.members.has(targetPlayerId)) {
      return { ok: false, code: 'MEMBER_NOT_FOUND', message: 'Operative is not in this party.' };
    }

    party.members.delete(targetPlayerId);
    this.playerToPartyId.delete(targetPlayerId);
    party.updatedAtMs = Date.now();

    return {
      ok: true,
      kickedPlayerId: targetPlayerId,
      party: this.buildSnapshot(party),
      affectedPlayerIds: [...Array.from(party.members.keys()), targetPlayerId],
    };
  }

  public transferLeadership(actorPlayerId: string, targetPlayerId: string): PartyActionResult {
    const partyId = this.playerToPartyId.get(actorPlayerId);
    if (!partyId) return { ok: false, code: 'NOT_IN_PARTY', message: 'You are not in a party.' };
    const party = this.parties.get(partyId);
    if (!party) return { ok: false, code: 'NOT_IN_PARTY', message: 'Party not found.' };
    if (party.leaderPlayerId !== actorPlayerId) {
      return { ok: false, code: 'NOT_LEADER', message: 'Only the party leader can transfer leadership.' };
    }
    const nextLeader = party.members.get(targetPlayerId);
    if (!nextLeader) {
      return { ok: false, code: 'MEMBER_NOT_FOUND', message: 'Target operative is not in your party.' };
    }

    const prevLeader = party.members.get(actorPlayerId);
    if (prevLeader) prevLeader.isLeader = false;
    nextLeader.isLeader = true;
    party.leaderPlayerId = targetPlayerId;
    party.updatedAtMs = Date.now();

    return {
      ok: true,
      newLeaderPlayerId: targetPlayerId,
      party: this.buildSnapshot(party),
      affectedPlayerIds: Array.from(party.members.keys()),
    };
  }

  public leaveParty(playerId: string): PartyActionResult {
    const partyId = this.playerToPartyId.get(playerId);
    if (!partyId) {
      return { ok: true, party: null, affectedPlayerIds: [playerId] };
    }
    const party = this.parties.get(partyId);
    this.playerToPartyId.delete(playerId);
    if (!party) {
      return { ok: true, party: null, affectedPlayerIds: [playerId] };
    }

    party.members.delete(playerId);
    const remainingIds = Array.from(party.members.keys());
    const affected = [...remainingIds, playerId];

    if (party.members.size === 0) {
      this.parties.delete(partyId);
      for (const inv of this.invites.values()) {
        if (inv.partyId === partyId && inv.status === 'pending') {
          inv.status = 'expired';
        }
      }
      return { ok: true, party: null, affectedPlayerIds: affected };
    }

    let newLeaderPlayerId: string | undefined;
    if (party.leaderPlayerId === playerId) {
      const sorted = Array.from(party.members.values()).sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.joinedAtMs - b.joinedAtMs;
      });
      const promoted = sorted[0];
      promoted.isLeader = true;
      party.leaderPlayerId = promoted.playerId;
      newLeaderPlayerId = promoted.playerId;
    }

    party.updatedAtMs = Date.now();
    return {
      ok: true,
      party: this.buildSnapshot(party),
      newLeaderPlayerId,
      affectedPlayerIds: affected,
    };
  }

  public handlePlayerDisconnect(playerId: string): PartyActionResult | null {
    const partyId = this.playerToPartyId.get(playerId);
    if (!partyId) return null;
    const party = this.parties.get(partyId);
    if (!party) return null;
    const member = party.members.get(playerId);
    if (!member) return null;

    member.online = false;
    member.presence = 'offline';
    member.ready = false;

    let newLeaderPlayerId: string | undefined;
    if (party.leaderPlayerId === playerId && party.members.size > 1) {
      const onlineReplacement = Array.from(party.members.values())
        .filter((m) => m.playerId !== playerId && m.online)
        .sort((a, b) => a.joinedAtMs - b.joinedAtMs)[0];
      if (onlineReplacement) {
        member.isLeader = false;
        onlineReplacement.isLeader = true;
        party.leaderPlayerId = onlineReplacement.playerId;
        newLeaderPlayerId = onlineReplacement.playerId;
      }
    }

    party.updatedAtMs = Date.now();
    return {
      ok: true,
      party: this.buildSnapshot(party),
      newLeaderPlayerId,
      affectedPlayerIds: Array.from(party.members.keys()),
    };
  }

  public handlePlayerReconnect(profile: PartyMemberProfileInput): PartyActionResult | null {
    const partyId = this.playerToPartyId.get(profile.playerId);
    if (!partyId) return null;
    const party = this.parties.get(partyId);
    if (!party) return null;
    const member = party.members.get(profile.playerId);
    if (!member) return null;

    member.online = true;
    member.presence = 'in_party';
    member.callsign = profile.callsign || member.callsign;
    if (profile.level) member.level = profile.level;
    if (profile.operatorId) member.operatorId = profile.operatorId;
    if (profile.weaponId) member.weaponId = profile.weaponId;
    party.updatedAtMs = Date.now();

    return {
      ok: true,
      party: this.buildSnapshot(party),
      affectedPlayerIds: Array.from(party.members.keys()),
    };
  }

  public sendPartyChatMessage(actorPlayerId: string, rawText: unknown): PartyActionResult {
    const partyId = this.playerToPartyId.get(actorPlayerId);
    if (!partyId) {
      return { ok: false, code: 'NOT_IN_PARTY', message: 'Join or create a party to use Party Chat.' };
    }
    const party = this.parties.get(partyId);
    if (!party) return { ok: false, code: 'NOT_IN_PARTY', message: 'Party not found.' };
    const member = party.members.get(actorPlayerId);
    if (!member) return { ok: false, code: 'UNAUTHORIZED', message: 'Not a member of this party.' };

    const clean = sanitizeChatText(rawText, 240);
    if (!clean) {
      return { ok: false, code: 'EMPTY_MESSAGE', message: 'Message cannot be empty.' };
    }
    const now = Date.now();
    const lastTs = this.lastChatByPlayer.get(actorPlayerId) || 0;
    if (now - lastTs < 650) {
      return { ok: false, code: 'RATE_LIMITED', message: 'Please wait a moment before sending another party message.' };
    }
    this.lastChatByPlayer.set(actorPlayerId, now);

    const msg: PartyChatMessage = {
      id: `pmsg_${now}_${crypto.randomBytes(3).toString('hex')}`,
      partyId: party.partyId,
      senderPlayerId: actorPlayerId,
      senderCallsign: member.callsign,
      text: clean,
      timestamp: now,
    };
    party.chatMessages.push(msg);
    if (party.chatMessages.length > 80) {
      party.chatMessages.shift();
    }
    party.updatedAtMs = now;

    return {
      ok: true,
      chatMessage: msg,
      party: this.buildSnapshot(party),
      affectedPlayerIds: Array.from(party.members.keys()),
    };
  }

  public validatePartyForMatchmakingLaunch(actorPlayerId: string): {
    ok: boolean;
    code?: string;
    message?: string;
    party?: PartyStateSnapshot;
  } {
    const party = this.getPartyForPlayer(actorPlayerId);
    if (!party) {
      return { ok: false, code: 'NOT_IN_PARTY', message: 'No active party found.' };
    }
    if (party.leaderPlayerId !== actorPlayerId) {
      return { ok: false, code: 'NOT_LEADER', message: 'Only the party leader can launch matchmaking.' };
    }
    const offlineMembers = party.members.filter((m) => !m.online);
    if (offlineMembers.length > 0) {
      return {
        ok: false,
        code: 'MEMBER_OFFLINE',
        message: `${offlineMembers[0].callsign} is offline. Wait for reconnection or remove them before launching.`,
      };
    }
    if (!party.allReady) {
      return {
        ok: false,
        code: 'NOT_ALL_READY',
        message: 'All party members must mark READY before launching matchmaking.',
      };
    }
    if (!party.modeCompatible) {
      return {
        ok: false,
        code: 'PARTY_TOO_LARGE',
        message: party.compatibilityWarning || 'Party size exceeds the selected game mode limit.',
      };
    }
    return { ok: true, party };
  }

  public attachTicketToParty(
    partyId: string,
    ticketId: string | null,
    status: PartyLifecycleStatus = 'searching'
  ): PartyActionResult {
    const party = this.parties.get(partyId);
    if (!party) return { ok: false, code: 'NOT_IN_PARTY', message: 'Party not found.' };
    party.activeTicketId = ticketId;
    party.partyStatus = status;
    party.version += 1;
    party.updatedAtMs = Date.now();
    return {
      ok: true,
      party: this.buildSnapshot(
        party,
        status === 'searching' || status === 'match_forming' ? 'enter_waiting_screen' : 'none'
      ),
      affectedPlayerIds: Array.from(party.members.keys()),
    };
  }

  public clearTicketFromParty(partyId: string): PartyActionResult {
    const party = this.parties.get(partyId);
    if (!party) return { ok: false, code: 'NOT_IN_PARTY', message: 'Party not found.' };
    party.activeTicketId = null;
    party.partyStatus = 'party_lobby';
    party.version += 1;
    party.updatedAtMs = Date.now();
    return {
      ok: true,
      party: this.buildSnapshot(party, 'none'),
      affectedPlayerIds: Array.from(party.members.keys()),
    };
  }

  public getDiagnosticsSummary() {
    const list: Array<{
      partyId: string;
      leaderCallsign: string;
      partyStatus: string;
      mode: GameMode;
      mapPreference: string;
      memberCount: number;
      maxSize: number;
      allReady: boolean;
      activeTicketId: string | null;
      version: number;
    }> = [];
    for (const party of this.parties.values()) {
      const snap = this.buildSnapshot(party);
      const leader = party.members.get(party.leaderPlayerId);
      list.push({
        partyId: party.partyId,
        leaderCallsign: leader?.callsign || 'Unknown',
        partyStatus: party.partyStatus,
        mode: party.mode,
        mapPreference: party.mapPreference,
        memberCount: snap.members.length,
        maxSize: party.maxSize,
        allReady: snap.allReady,
        activeTicketId: party.activeTicketId,
        version: party.version,
      });
    }
    return list;
  }

  private pruneExpiredInvites(): void {
    const now = Date.now();
    for (const inv of this.invites.values()) {
      if (inv.status === 'pending' && now >= inv.expiresAtMs) {
        inv.status = 'expired';
      }
    }
  }

  private buildSnapshot(
    party: InternalPartyRecord,
    navigationHint: 'none' | 'enter_party_room' | 'enter_waiting_screen' = 'none'
  ): PartyStateSnapshot {
    this.pruneExpiredInvites();
    const members = Array.from(party.members.values()).sort((a, b) => {
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      return a.joinedAtMs - b.joinedAtMs;
    });

    const modeCfg = MATCHMAKING_MODE_CONFIGS[party.mode] || MATCHMAKING_MODE_CONFIGS[GameMode.TDM];
    const modeCompatible = members.length <= modeCfg.maxPartySize;
    const compatibilityWarning = modeCompatible
      ? undefined
      : `Party size (${members.length}) exceeds ${modeCfg.name}'s maximum squad size (${modeCfg.maxPartySize}). Switch to a Custom Match or reduce squad size to ${modeCfg.maxPartySize} — parties are never split.`;

    const pendingInvites: PartySquadInviteEntry[] = [];
    for (const inv of this.invites.values()) {
      if (inv.partyId === party.partyId && inv.status === 'pending') {
        pendingInvites.push({ ...inv });
      }
    }

    return {
      partyId: party.partyId,
      leaderPlayerId: party.leaderPlayerId,
      mode: party.mode,
      mapPreference: party.mapPreference,
      maxSize: party.maxSize,
      members: members.map((m) => ({ ...m })),
      pendingInvites,
      chatMessages: party.chatMessages.map((c) => ({ ...c })),
      allReady: members.length > 0 && members.every((m) => m.ready && m.online),
      modeCompatible,
      compatibilityWarning,
      version: party.version,
      partyStatus: party.partyStatus,
      activeTicketId: party.activeTicketId,
      navigationHint,
      correlationId: party.correlationId,
      createdAtMs: party.createdAtMs,
      updatedAtMs: party.updatedAtMs,
    };
  }
}
