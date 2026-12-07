import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Lock,
  LogOut,
  MessageSquare,
  Play,
  Radio,
  Send,
  Shield,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GameMode } from '../../shared/constants';
import { isDeveloperOnlyMap } from '../../shared/mapAccessPolicy';
import {
  getCompatibleMapsForMode,
  LIVE_MATCHMAKING_MODES,
  MATCHMAKING_MODE_CONFIGS,
} from '../../shared/matchmaking';
import {
  FriendEntry,
  OperativeDiscoveryResponse,
  PartySquadInviteEntry,
  PartyStateSnapshot,
} from '../../shared/protocol';
import { NetworkClient } from '../networking/NetworkClient';

export interface PartyLobbyPageProps {
  networkClient: NetworkClient | null;
  sessionToken?: string;
  localPlayerId: string;
  localCallsign: string;
  party: PartyStateSnapshot | null;
  incomingInvites: PartySquadInviteEntry[];
  friends: FriendEntry[];
  isDeveloperMapAccess?: boolean;
  partyError?: string | null;
  onClearPartyError?: () => void;
  onOpenMatchmaking?: () => void;
  onClose?: () => void;
}

const OPERATOR_LABELS: Record<string, string> = {
  char_vanguard_default: 'VANGUARD MK-IX',
  char_kuro_oni: 'KURO-ONI MK-X',
  char_foundry_hazard: 'FOUNDRY HAZARD',
  char_cobalt_spectre: 'COBALT SPECTRE',
  char_apex_striker: 'APEX STRIKER',
  char_cyber_ronin: 'CYBER-RONIN 1999',
  char_bio_viper: 'BIO-VIPER',
};

const OPERATOR_ACCENTS: Record<string, string> = {
  char_vanguard_default: 'from-cyan-500/30 to-slate-900 border-cyan-400/50 text-cyan-200',
  char_kuro_oni: 'from-rose-600/30 to-slate-900 border-rose-400/50 text-rose-200',
  char_foundry_hazard: 'from-amber-500/30 to-slate-900 border-amber-400/50 text-amber-200',
  char_cobalt_spectre: 'from-blue-500/30 to-slate-900 border-blue-400/50 text-blue-200',
  char_apex_striker: 'from-emerald-500/30 to-slate-900 border-emerald-400/50 text-emerald-200',
  char_cyber_ronin: 'from-fuchsia-500/30 to-slate-900 border-fuchsia-400/50 text-fuchsia-200',
  char_bio_viper: 'from-lime-500/30 to-slate-900 border-lime-400/50 text-lime-200',
};

const MAX_SLOTS = 8;

export const PartyLobbyPage: React.FC<PartyLobbyPageProps> = ({
  networkClient,
  sessionToken,
  localPlayerId,
  localCallsign,
  party,
  incomingInvites,
  friends,
  isDeveloperMapAccess = false,
  partyError,
  onClearPartyError,
  onOpenMatchmaking,
  onClose,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  const [discovery, setDiscovery] = useState<OperativeDiscoveryResponse | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const isLeader = Boolean(party && party.leaderPlayerId === localPlayerId);
  const localMember = useMemo(
    () => party?.members.find((m) => m.playerId === localPlayerId) || null,
    [party, localPlayerId]
  );

  // Sync party state on mount
  useEffect(() => {
    if (!networkClient || !sessionToken) return;
    networkClient.requestPartyState(sessionToken);
  }, [networkClient, sessionToken]);

  // Load real online operatives when invite drawer is open
  useEffect(() => {
    if (!showInviteModal || !networkClient || !sessionToken) return;
    const cb = (networkClient as unknown as { callbacks: Record<string, unknown> }).callbacks;
    if (!cb) return;
    const prev = cb.onOperativeDiscovery as ((d: OperativeDiscoveryResponse) => void) | undefined;
    cb.onOperativeDiscovery = (resp: OperativeDiscoveryResponse) => {
      prev?.(resp);
      setDiscovery(resp);
    };
    networkClient.requestOperativeDiscovery(sessionToken, {
      filter: inviteSearch.trim() ? 'all' : 'online',
      query: inviteSearch.trim(),
      page: 1,
      pageSize: 12,
    });
    return () => {
      cb.onOperativeDiscovery = prev;
    };
  }, [showInviteModal, inviteSearch, networkClient, sessionToken]);

  // Auto-scroll party chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [party?.chatMessages.length]);

  const compatibleMaps = useMemo(() => {
    const mode = party?.mode || GameMode.TDM;
    return getCompatibleMapsForMode(mode, { includeDeveloperOnly: true });
  }, [party?.mode]);

  const activeModeCfg = useMemo(() => {
    const mode = party?.mode || GameMode.TDM;
    return MATCHMAKING_MODE_CONFIGS[mode] || MATCHMAKING_MODE_CONFIGS[GameMode.TDM];
  }, [party?.mode]);

  const isFourPlayerTeamMode =
    (party?.mode || GameMode.TDM) === GameMode.TDM ||
    (party?.mode || GameMode.TDM) === GameMode.HARDPOINT;

  const isPartyActivelyQueued = Boolean(
    party &&
      (party.partyStatus === 'searching' ||
        party.partyStatus === 'match_forming' ||
        party.activeTicketId)
  );

  const handleSendPartyChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !networkClient || !sessionToken || !party) return;
    networkClient.sendPartyChatMessage(sessionToken, chatInput.trim());
    setChatInput('');
  };

  const handleLaunchPartyMatchmaking = () => {
    if (!networkClient || !sessionToken || !party) return;
    networkClient.launchPartyMatchmaking(sessionToken);
    onOpenMatchmaking?.();
  };

  const emptySlotCount = Math.max(0, MAX_SLOTS - (party?.members.length || 0));
  const partyMemberIds = new Set((party?.members || []).map((m) => m.playerId));
  const pendingInviteIds = new Set((party?.pendingInvites || []).map((i) => i.toPlayerId));

  const launchBlockedReason = useMemo(() => {
    if (!party) return 'Create or join a party first.';
    if (isPartyActivelyQueued) return 'Party is already queued — open Waiting Room.';
    if (!isLeader) return 'Waiting for Party Leader to launch matchmaking.';
    if (!party.modeCompatible) return party.compatibilityWarning || 'Squad exceeds mode limit.';
    const offline = party.members.find((m) => !m.online);
    if (offline) return `${offline.callsign} is offline.`;
    if (!party.allReady) return 'All squad members must mark READY first.';
    return null;
  }, [party, isLeader, isPartyActivelyQueued]);

  return (
    <div
      data-testid="party-lobby-page"
      className="w-full h-full overflow-y-auto px-3 sm:px-5 pt-3 pb-24 lg:pb-8 text-white"
    >
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Header Bar */}
        <div className="rounded-md bg-[#0C1224] border border-[#00F0FF]/35 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded bg-[#FFD21F]/15 border border-[#FFD21F]/45 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-[#FFD21F]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg sm:text-xl font-black tracking-wider uppercase text-white">
                  SQUAD PARTY LOBBY
                </h2>
                <span className="px-2 py-0.5 rounded bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] font-mono text-[11px] font-bold">
                  {party ? `${party.members.length} / ${MAX_SLOTS} OPERATIVES` : 'SOLO · NOT IN PARTY'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Assemble up to 8 real operatives, coordinate in isolated Party Chat, and deploy into Live Matchmaking together.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!party ? (
              <button
                type="button"
                data-testid="party-create-btn"
                onClick={() => sessionToken && networkClient?.createParty(sessionToken, GameMode.TDM)}
                disabled={!sessionToken}
                className="min-h-[44px] px-4 rounded bg-[#FFD21F] hover:bg-[#ffe14d] disabled:opacity-45 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                CREATE 8-PLAYER PARTY
              </button>
            ) : (
              <>
                {isLeader && (
                  <button
                    type="button"
                    data-testid="party-invite-open-btn"
                    onClick={() => setShowInviteModal((v) => !v)}
                    className="min-h-[44px] px-3.5 rounded bg-[#00F0FF] hover:bg-[#4ff7ff] text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    INVITE
                  </button>
                )}
                <button
                  type="button"
                  data-testid="party-leave-btn"
                  onClick={() => sessionToken && networkClient?.leaveParty(sessionToken)}
                  className="min-h-[44px] px-3.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/45 text-rose-200 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  LEAVE PARTY
                </button>
              </>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Party Lobby"
                className="min-h-[44px] w-[44px] rounded bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Active Synchronized Party Matchmaking Banner */}
        {isPartyActivelyQueued && party && (
          <div
            data-testid="party-active-queue-banner"
            className="rounded-md bg-cyan-950/75 border border-cyan-400/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Radio className="w-4 h-4 text-cyan-300 animate-pulse shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-black uppercase tracking-wider text-cyan-100">
                  SHARED PARTY TICKET ACTIVE · {String(party.partyStatus || 'searching').replace(/_/g, ' ').toUpperCase()}
                </div>
                <div className="text-[11px] font-mono text-cyan-200/80 truncate">
                  All {party.members.length} operatives synchronized on ticket {party.activeTicketId || 'ACTIVE'} · Sync v{party.version ?? 1}
                </div>
              </div>
            </div>
            {onOpenMatchmaking && (
              <button
                type="button"
                data-testid="party-return-waiting-btn"
                onClick={onOpenMatchmaking}
                className="min-h-[38px] px-3.5 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[11px] uppercase tracking-wider cursor-pointer shrink-0"
              >
                OPEN WAITING SCREEN
              </button>
            )}
          </div>
        )}

        {/* Error Banner */}
        {partyError && (
          <div className="rounded-md bg-rose-950/90 border border-rose-500/50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="font-bold">{partyError}</span>
            </div>
            {onClearPartyError && (
              <button
                type="button"
                onClick={onClearPartyError}
                className="p-1 text-rose-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Incoming Squad Party Invitations */}
        {incomingInvites.length > 0 && (
          <div className="rounded-md bg-[#161B31] border border-[#FFD21F]/55 p-3.5 space-y-2">
            <div className="text-[11px] font-black uppercase tracking-wider text-[#FFD21F]">
              INCOMING PARTY INVITATIONS ({incomingInvites.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {incomingInvites.map((inv) => (
                <div
                  key={inv.inviteId}
                  className="rounded bg-[#0C1224] border border-white/10 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">
                      {inv.fromCallsign}&apos;s Squad ({inv.memberCount}/{inv.maxSize})
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {inv.mode} · {inv.mapPreference === 'any' ? 'Any Compatible Map' : inv.mapPreference}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        sessionToken && networkClient?.respondPartySquadInvite(sessionToken, inv.inviteId, true)
                      }
                      className="min-h-[38px] px-3 rounded bg-[#FFD21F] hover:bg-[#ffe14d] text-slate-950 font-black text-[11px] uppercase cursor-pointer"
                    >
                      JOIN
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        sessionToken && networkClient?.respondPartySquadInvite(sessionToken, inv.inviteId, false)
                      }
                      className="min-h-[38px] px-2.5 rounded bg-white/5 hover:bg-white/15 text-slate-300 font-bold text-[11px] uppercase cursor-pointer"
                    >
                      DECLINE
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inline Invite Picker (Leader Only) */}
        {party && isLeader && showInviteModal && (
          <div className="rounded-md bg-[#0E152B] border border-[#00F0FF]/50 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-[#00F0FF]">
                INVITE ONLINE FRIENDS &amp; OPERATIVES
              </span>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={inviteSearch}
              onChange={(e) => setInviteSearch(e.target.value)}
              placeholder="Filter online operatives by callsign..."
              className="w-full min-h-[40px] px-3 rounded bg-[#080C18] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
            />

            {/* Online Friends */}
            {friends.filter((f) => f.online && !partyMemberIds.has(f.playerId)).length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  ONLINE FRIENDS
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {friends
                    .filter((f) => f.online && !partyMemberIds.has(f.playerId))
                    .map((fr) => {
                      const invited = pendingInviteIds.has(fr.playerId);
                      return (
                        <div
                          key={fr.playerId}
                          className="rounded bg-[#131C35] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-white truncate">{fr.callsign}</div>
                            <div className="text-[10px] text-emerald-400">Online</div>
                          </div>
                          <button
                            type="button"
                            disabled={invited}
                            onClick={() =>
                              sessionToken && networkClient?.sendPartySquadInvite(sessionToken, fr.playerId)
                            }
                            className="min-h-[34px] px-2.5 rounded bg-[#FFD21F] disabled:bg-white/10 disabled:text-slate-400 text-slate-950 font-black text-[10px] uppercase cursor-pointer"
                          >
                            {invited ? 'INVITED' : 'INVITE'}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Live Discovered Operatives */}
            {discovery && discovery.operatives.filter((o) => !partyMemberIds.has(o.playerId)).length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  ONLINE REGISTERED OPERATIVES
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {discovery.operatives
                    .filter((o) => !partyMemberIds.has(o.playerId))
                    .slice(0, 9)
                    .map((op) => {
                      const invited = pendingInviteIds.has(op.playerId);
                      return (
                        <div
                          key={op.playerId}
                          className="rounded bg-[#131C35] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-white truncate">
                              {op.callsign}{' '}
                              <span className="text-[10px] font-mono text-[#FFD21F]">LV.{op.level}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {op.online ? op.recommendationReason : 'Offline'}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!op.online || invited}
                            onClick={() =>
                              sessionToken && networkClient?.sendPartySquadInvite(sessionToken, op.playerId)
                            }
                            className="min-h-[34px] px-2.5 rounded bg-[#00F0FF] disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-black text-[10px] uppercase cursor-pointer"
                          >
                            {invited ? 'SENT' : op.online ? 'INVITE' : 'OFFLINE'}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Party Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left/Center: 8-Slot Squad Roster & Config */}
          <div className="lg:col-span-8 space-y-4">
            {/* 4-Operative Tactical Formation Showcase for 4v4 Team Modes */}
            {party && isFourPlayerTeamMode && (
              <div
                data-testid="party-tactical-formation"
                className="rounded-md bg-gradient-to-br from-[#0e172f] via-[#0b1122] to-[#080c17] border border-cyan-500/35 p-3.5 sm:p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-cyan-300" />
                    <span className="text-xs font-black uppercase tracking-wider text-white">
                      4v4 TACTICAL FIRETEAM FORMATION
                    </span>
                    <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 font-mono text-[10px] font-bold text-cyan-200">
                      {Math.min(4, party.members.length)} / 4 ACTIVE
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    SYNC v{party.version ?? 1} · ZERO FAKE SLOTS
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const member = party.members[slotIdx];
                    if (!member) {
                      return (
                        <button
                          key={`formation-open-${slotIdx}`}
                          type="button"
                          onClick={() => isLeader && setShowInviteModal(true)}
                          className="rounded-lg border border-dashed border-slate-700/90 bg-slate-950/60 hover:border-cyan-400/50 p-3 flex flex-col items-center justify-center text-center min-h-[124px] gap-1.5 transition-colors cursor-pointer"
                        >
                          <UserPlus className="w-5 h-5 text-slate-500" />
                          <div className="font-mono text-[10px] font-bold uppercase text-slate-400">
                            FIRETEAM SLOT #{slotIdx + 1}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {isLeader ? 'Invite Operative' : 'Open Slot'}
                          </div>
                        </button>
                      );
                    }
                    const accent =
                      OPERATOR_ACCENTS[member.operatorId] || OPERATOR_ACCENTS.char_vanguard_default;
                    return (
                      <div
                        key={`formation-${member.playerId}`}
                        className={`rounded-lg border bg-gradient-to-b ${accent} p-3 flex flex-col justify-between min-h-[124px]`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[9px] font-bold uppercase opacity-80">
                            ALPHA-{slotIdx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            {member.isLeader && <Crown className="w-3.5 h-3.5 text-[#FFD21F]" />}
                            <span
                              className={`w-2 h-2 rounded-full ${
                                member.online ? 'bg-emerald-400' : 'bg-rose-500'
                              }`}
                            />
                          </div>
                        </div>

                        <div className="my-1.5">
                          <div className="font-display font-black text-sm text-white uppercase truncate">
                            {member.callsign}
                          </div>
                          <div className="font-mono text-[10px] opacity-85 truncate">
                            {OPERATOR_LABELS[member.operatorId] || member.operatorId}
                          </div>
                          <div className="font-mono text-[9px] text-amber-300 mt-0.5">
                            LV.{member.level}
                          </div>
                        </div>

                        <div
                          className={`text-center py-0.5 rounded font-mono text-[9.5px] font-black uppercase border ${
                            member.ready && member.online
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                              : 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                          }`}
                        >
                          {member.ready && member.online ? 'READY' : member.online ? 'NOT READY' : 'OFFLINE'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {party.members.length > 4 && (
                  <div className="rounded border border-amber-400/45 bg-amber-950/60 px-3 py-2 text-[11px] font-mono text-amber-100">
                    <strong>SQUAD SIZE ({party.members.length} OPERATIVES):</strong> 4v4 Live {activeModeCfg.name} supports up to 4 players per squad. To deploy all {party.members.length} players together without splitting, switch to an 8-player Arena/FFA mode or launch a Custom 6-Digit Private Room below.
                  </div>
                )}
              </div>
            )}

            {/* 8 Real Squad Slots */}
            <div className="rounded-md bg-[#0C1224] border border-white/10 p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#00F0FF]" />
                  8-OPERATIVE SQUAD ROSTER
                </div>
                {party && (
                  <span className="text-[11px] font-mono text-slate-400">
                    PARTY ID: {party.partyId.toUpperCase()} · v{party.version ?? 1}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(party?.members || []).map((m) => (
                  <div
                    key={m.playerId}
                    data-testid={`party-member-${m.playerId}`}
                    className={`rounded-md p-3 border flex items-center justify-between gap-2 ${
                      m.isLeader
                        ? 'bg-[#171E38] border-[#FFD21F]/55'
                        : 'bg-[#12182D] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            m.online ? 'bg-emerald-400' : 'bg-rose-500'
                          }`}
                        />
                        {m.isLeader && <Crown className="w-3.5 h-3.5 text-[#FFD21F] shrink-0" />}
                        <span className="text-xs font-black text-white truncate">
                          {m.callsign}
                          {m.playerId === localPlayerId ? ' (YOU)' : ''}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-[#FFD21F] shrink-0">
                          LV.{m.level}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {OPERATOR_LABELS[m.operatorId] || m.operatorId} ·{' '}
                        {m.online ? 'Connected' : 'Disconnected'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`px-2 py-1 rounded text-[10px] font-black uppercase ${
                          m.ready && m.online
                            ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-300'
                            : 'bg-amber-500/15 border border-amber-400/35 text-amber-300'
                        }`}
                      >
                        {m.ready && m.online ? 'READY' : 'NOT READY'}
                      </span>

                      {isLeader && m.playerId !== localPlayerId && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Transfer Party Leadership"
                            onClick={() =>
                              sessionToken &&
                              networkClient?.transferPartyLeader(sessionToken, m.playerId)
                            }
                            className="min-h-[30px] px-1.5 rounded bg-white/5 hover:bg-[#FFD21F]/20 text-slate-300 hover:text-[#FFD21F] cursor-pointer"
                          >
                            <Crown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Kick from Party"
                            onClick={() =>
                              sessionToken && networkClient?.kickPartyMember(sessionToken, m.playerId)
                            }
                            className="min-h-[30px] px-1.5 rounded bg-white/5 hover:bg-rose-500/25 text-slate-300 hover:text-rose-300 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Honest Open Slots (NEVER populated with fake players!) */}
                {Array.from({ length: emptySlotCount }).map((_, idx) => (
                  <button
                    key={`empty-slot-${idx}`}
                    type="button"
                    onClick={() => {
                      if (!party) {
                        if (sessionToken) networkClient?.createParty(sessionToken, GameMode.TDM);
                      } else if (isLeader) {
                        setShowInviteModal(true);
                      }
                    }}
                    className="rounded-md p-3 border border-dashed border-white/15 bg-[#0A0F1F] hover:border-[#00F0FF]/45 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                        OPEN SLOT #{(party?.members.length || 0) + idx + 1}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {party
                          ? isLeader
                            ? 'Click to invite an online friend or operative'
                            : 'Waiting for party leader to invite'
                          : 'Create party to invite up to 7 squadmates'}
                      </div>
                    </div>
                    <UserPlus className="w-4 h-4 text-slate-600 shrink-0" />
                  </button>
                ))}
              </div>

              {/* Pending Outgoing Party Invites */}
              {party && party.pendingInvites.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    PENDING INVITATIONS ({party.pendingInvites.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {party.pendingInvites.map((inv) => (
                      <div
                        key={inv.inviteId}
                        className="px-2.5 py-1.5 rounded bg-[#141B32] border border-amber-400/35 text-xs flex items-center gap-2"
                      >
                        <span className="font-bold text-amber-200">{inv.toCallsign}</span>
                        {isLeader && (
                          <button
                            type="button"
                            onClick={() =>
                              sessionToken &&
                              networkClient?.revokePartySquadInvite(sessionToken, inv.inviteId)
                            }
                            className="text-[10px] font-black uppercase text-rose-300 hover:text-rose-200 cursor-pointer"
                          >
                            REVOKE
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Deployment Configuration + Ready & Launch Controls */}
            {party && (
              <div className="rounded-md bg-[#0C1224] border border-white/10 p-3.5 sm:p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Mode Selector */}
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                      LIVE MODE {isLeader ? '(LEADER CONTROLS)' : '(SET BY LEADER)'}
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {LIVE_MATCHMAKING_MODES.map((cfg) => {
                        const m = cfg.id;
                        const active = party.mode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            disabled={!isLeader}
                            onClick={() =>
                              sessionToken &&
                              networkClient?.updatePartyConfig(sessionToken, { mode: m })
                            }
                            className={`min-h-[40px] px-2.5 py-1.5 rounded text-left border transition-colors ${
                              active
                                ? 'bg-[#00F0FF]/15 border-[#00F0FF] text-white'
                                : 'bg-[#12182D] border-white/10 text-slate-300 hover:text-white'
                            } ${!isLeader ? 'opacity-75 cursor-default' : 'cursor-pointer'}`}
                          >
                            <div className="text-[11px] font-black uppercase">{cfg.name}</div>
                            <div className="text-[9px] font-mono text-slate-400">
                              MAX PARTY {cfg.maxPartySize}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Map Preference */}
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                      MAP PREFERENCE
                    </label>
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        disabled={!isLeader}
                        onClick={() =>
                          sessionToken &&
                          networkClient?.updatePartyConfig(sessionToken, { mapPreference: 'any' })
                        }
                        className={`w-full min-h-[36px] px-3 rounded text-left text-xs font-black uppercase border ${
                          party.mapPreference === 'any'
                            ? 'bg-[#FFD21F]/15 border-[#FFD21F] text-[#FFD21F]'
                            : 'bg-[#12182D] border-white/10 text-slate-300'
                        } ${!isLeader ? 'opacity-75 cursor-default' : 'cursor-pointer'}`}
                      >
                        ANY COMPATIBLE MAP (FASTEST QUEUE)
                      </button>
                      <div className="grid grid-cols-2 gap-1.5">
                        {compatibleMaps.map((mp) => {
                          const lockedDevMap = isDeveloperOnlyMap(mp.id) && !isDeveloperMapAccess;
                          return (
                            <button
                              key={mp.id}
                              type="button"
                              disabled={!isLeader || lockedDevMap}
                              title={
                                lockedDevMap
                                  ? 'Under Construction — Developer access only'
                                  : mp.name
                              }
                              onClick={() =>
                                !lockedDevMap &&
                                sessionToken &&
                                networkClient?.updatePartyConfig(sessionToken, { mapPreference: mp.id })
                              }
                              className={`min-h-[34px] px-2 rounded text-[10px] font-bold uppercase border flex items-center justify-between gap-1 truncate ${
                                lockedDevMap
                                  ? 'bg-slate-950/80 border-amber-500/35 text-amber-300/75 cursor-not-allowed'
                                  : party.mapPreference === mp.id
                                  ? 'bg-[#00F0FF]/15 border-[#00F0FF] text-[#00F0FF]'
                                  : 'bg-[#12182D] border-white/10 text-slate-300'
                              } ${!isLeader && !lockedDevMap ? 'opacity-75 cursor-default' : !lockedDevMap ? 'cursor-pointer' : ''}`}
                            >
                              <span className="truncate">{mp.name}</span>
                              {lockedDevMap && <Lock className="w-3 h-3 shrink-0 text-amber-400" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Party-Size Compatibility Warning */}
                {!party.modeCompatible && party.compatibilityWarning && (
                  <div className="rounded bg-amber-950/80 border border-amber-400/50 p-2.5 text-xs text-amber-100 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{party.compatibilityWarning}</span>
                  </div>
                )}

                {/* Ready Toggle & Launch CTA */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                  {localMember && (
                    <button
                      type="button"
                      data-testid="party-ready-toggle-btn"
                      onClick={() =>
                        sessionToken && networkClient?.setPartyReady(sessionToken, !localMember.ready)
                      }
                      className={`min-h-[48px] px-5 rounded font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer border ${
                        localMember.ready
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 hover:bg-emerald-500/30'
                          : 'bg-[#19223E] border-white/25 text-white hover:border-[#00F0FF]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {localMember.ready ? 'READY · CLICK TO UNREADY' : 'MARK READY'}
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="party-launch-matchmaking-btn"
                    disabled={Boolean(launchBlockedReason)}
                    onClick={handleLaunchPartyMatchmaking}
                    className="flex-1 min-h-[48px] px-5 rounded bg-[#FFD21F] hover:bg-[#ffe14d] disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {launchBlockedReason || 'LAUNCH PARTY MATCHMAKING'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Dedicated Isolated Party Chat */}
          <div className="lg:col-span-4 rounded-md bg-[#0C1224] border border-white/10 flex flex-col min-h-[340px] lg:min-h-[480px] overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#12182C] border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#FFD21F]" />
                <span className="text-xs font-black uppercase tracking-wider text-white">
                  PARTY CHAT (ISOLATED)
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">SQUAD ONLY</span>
            </div>

            <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
              {!party ? (
                <div className="text-center py-12 text-xs text-slate-400">
                  Create or join a party to unlock private squad-only Party Chat.
                </div>
              ) : party.chatMessages.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-400">
                  Squad channel ready for {localCallsign}. Messages here are strictly visible only to your party.
                </div>
              ) : (
                party.chatMessages.map((msg) => {
                  const isSelf = msg.senderPlayerId === localPlayerId;
                  return (
                    <div
                      key={msg.id}
                      className={`rounded p-2 text-xs border ${
                        isSelf
                          ? 'bg-[#FFD21F]/12 border-[#FFD21F]/35'
                          : 'bg-[#131930] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] mb-0.5">
                        <span className="font-black text-[#FFD21F]">{msg.senderCallsign}</span>
                        <span className="font-mono text-slate-500">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-slate-100 break-words whitespace-pre-wrap">{msg.text}</p>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSendPartyChat}
              className="p-2.5 bg-[#12182C] border-t border-white/10 flex items-center gap-2"
            >
              <input
                type="text"
                data-testid="party-chat-input"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={!party || !sessionToken}
                maxLength={240}
                placeholder={party ? 'Message squad party...' : 'Join a party to chat...'}
                className="flex-1 min-h-[40px] px-3 rounded bg-[#080C18] border border-white/15 text-xs text-white focus:outline-none focus:border-[#FFD21F]"
              />
              <button
                type="submit"
                data-testid="party-chat-send-btn"
                disabled={!party || !sessionToken || !chatInput.trim()}
                className="min-h-[40px] px-3 rounded bg-[#FFD21F] hover:bg-[#ffe14d] disabled:opacity-40 text-slate-950 font-black text-xs uppercase flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
