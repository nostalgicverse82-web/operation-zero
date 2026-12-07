import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DirectMessageEntry,
  FriendRequestEntry,
  GlobalChatMessage,
  PartyInviteEntry,
  SocialStatePayload,
} from '../../shared/protocol';
import { LobbyDetailPayload, NetworkClient } from '../networking/NetworkClient';

export interface SocialChatDrawerProps {
  networkClient: NetworkClient | null;
  sessionToken?: string;
  playerId?: string;
  playerName?: string;
  localPlayerName?: string;
  currentRoomId?: string | null;
  currentLobby?: LobbyDetailPayload | null;
  selectedMapName?: string;
  selectedMode?: string;
  onJoinRoom?: (roomId: string) => void;
  onJoinInvitedRoom?: (roomId: string) => void;
}

type SocialTab = 'global' | 'friends' | 'dm' | 'invites';

export const SocialChatDrawer: React.FC<SocialChatDrawerProps> = ({
  networkClient,
  sessionToken,
  playerId = 'LOCAL_OPERATOR',
  playerName,
  localPlayerName,
  currentRoomId,
  currentLobby,
  selectedMapName = 'Neon Foundry',
  selectedMode = 'FFA',
  onJoinRoom,
  onJoinInvitedRoom,
}) => {
  const effectivePlayerName = playerName || localPlayerName || 'OPERATIVE';
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SocialTab>('global');
  const [hasUnreadDot, setHasUnreadDot] = useState(false);

  const [socialState, setSocialState] = useState<SocialStatePayload>({
    playerId,
    callsign: effectivePlayerName,
    globalMessages: [],
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    directMessages: [],
    partyInvites: [],
    blockedPlayerIds: [],
    mutedPlayerIds: [],
  });

  const [globalInput, setGlobalInput] = useState('');
  const [dmInput, setDmInput] = useState('');
  const [selectedDmFriendId, setSelectedDmFriendId] = useState<string | null>(null);
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<
    Array<{ playerId: string; username?: string; callsign?: string; online: boolean }>
  >([]);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const isOpenRef = useRef(isOpen);
  const activeTabRef = useRef(activeTab);
  const lastSeenReqCountRef = useRef(0);
  const lastSeenInviteCountRef = useRef(0);

  useEffect(() => {
    isOpenRef.current = isOpen;
    if (isOpen) {
      setHasUnreadDot(false);
    }
  }, [isOpen]);

  useEffect(() => {
    activeTabRef.current = activeTab;
    if (isOpen) {
      setHasUnreadDot(false);
    }
  }, [activeTab, isOpen]);

  useEffect(() => {
    if (!networkClient) return;

    const cb = (networkClient as unknown as { callbacks: Record<string, unknown> }).callbacks;
    if (!cb) return;

    cb.onSocialState = (state: SocialStatePayload) => {
      if (!state) return;
      setSocialState({
        playerId: state.playerId || playerId,
        callsign: state.callsign || effectivePlayerName,
        globalMessages: Array.isArray(state.globalMessages) ? state.globalMessages : [],
        friends: Array.isArray(state.friends) ? state.friends : [],
        incomingRequests: Array.isArray(state.incomingRequests) ? state.incomingRequests : [],
        outgoingRequests: Array.isArray(state.outgoingRequests) ? state.outgoingRequests : [],
        directMessages: Array.isArray(state.directMessages) ? state.directMessages : [],
        partyInvites: Array.isArray(state.partyInvites) ? state.partyInvites : [],
        blockedPlayerIds: Array.isArray(state.blockedPlayerIds) ? state.blockedPlayerIds : [],
        mutedPlayerIds: Array.isArray(state.mutedPlayerIds) ? state.mutedPlayerIds : [],
      });
      const newReqCount = state.incomingRequests?.length || 0;
      const newInvCount = state.partyInvites?.length || 0;
      if (
        !isOpenRef.current &&
        (newReqCount > lastSeenReqCountRef.current || newInvCount > lastSeenInviteCountRef.current)
      ) {
        // Strict rule: NO sound, NO popup, ONLY red dot
        setHasUnreadDot(true);
      }
      lastSeenReqCountRef.current = newReqCount;
      lastSeenInviteCountRef.current = newInvCount;
    };

    cb.onGlobalChatMessage = (msg: GlobalChatMessage) => {
      setSocialState((prev) => {
        if (
          prev.blockedPlayerIds.includes(msg.senderPlayerId) ||
          prev.mutedPlayerIds.includes(msg.senderPlayerId)
        ) {
          return prev;
        }
        const exists = prev.globalMessages.some((m) => m.id === msg.id);
        if (exists) return prev;
        return {
          ...prev,
          globalMessages: [...prev.globalMessages, msg].slice(-60),
        };
      });
      if (!isOpenRef.current || activeTabRef.current !== 'global') {
        if ((msg.senderCallsign || '').toLowerCase() !== effectivePlayerName.toLowerCase()) {
          // Strict rule: NO sound, NO toast, ONLY red dot
          setHasUnreadDot(true);
        }
      }
    };

    cb.onDirectMessage = (dm: DirectMessageEntry) => {
      setSocialState((prev) => {
        if (
          prev.blockedPlayerIds.includes(dm.fromPlayerId) ||
          prev.mutedPlayerIds.includes(dm.fromPlayerId)
        ) {
          return prev;
        }
        if (prev.directMessages.some((m) => m.id === dm.id)) return prev;
        return {
          ...prev,
          directMessages: [...prev.directMessages, dm].slice(-120),
        };
      });
      if (!isOpenRef.current || activeTabRef.current !== 'dm') {
        if ((dm.fromCallsign || '').toLowerCase() !== effectivePlayerName.toLowerCase()) {
          setHasUnreadDot(true);
        }
      }
    };

    cb.onPartyInvite = (invite: PartyInviteEntry) => {
      setSocialState((prev) => {
        if (prev.blockedPlayerIds.includes(invite.fromPlayerId)) return prev;
        const filtered = prev.partyInvites.filter((i) => i.id !== invite.id);
        return {
          ...prev,
          partyInvites: [invite, ...filtered],
        };
      });
      if (!isOpenRef.current || activeTabRef.current !== 'invites') {
        setHasUnreadDot(true);
      }
    };

    cb.onPlayerSearchResults = (
      results: Array<{ playerId: string; username?: string; callsign?: string; online: boolean }>
    ) => {
      setSearchResults(results || []);
    };

    if (sessionToken) {
      networkClient.requestSocialState(sessionToken);
    }

    return () => {
      delete cb.onSocialState;
      delete cb.onGlobalChatMessage;
      delete cb.onDirectMessage;
      delete cb.onPartyInvite;
      delete cb.onPlayerSearchResults;
    };
  }, [networkClient, sessionToken, effectivePlayerName, playerId]);

  const handleToggleDrawer = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) {
      setHasUnreadDot(false);
      if (sessionToken && networkClient) {
        networkClient.requestSocialState(sessionToken);
      }
    }
  };

  const handleSendGlobalMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalInput.trim() || !sessionToken || !networkClient) return;
    networkClient.sendGlobalChat(sessionToken, globalInput.trim());
    setGlobalInput('');
  };

  const handleSendDirectMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dmInput.trim() || !activeDmFriend || !sessionToken || !networkClient) return;
    networkClient.sendDirectMessage(sessionToken, activeDmFriend.playerId, dmInput.trim());
    setDmInput('');
  };

  const handleSearchPlayers = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendSearchQuery.trim() || !sessionToken || !networkClient) return;
    networkClient.searchPlayers(sessionToken, friendSearchQuery.trim());
  };

  const handleSendFriendRequest = (targetQueryOrId: string) => {
    if (!sessionToken || !networkClient) return;
    networkClient.sendFriendRequest(sessionToken, targetQueryOrId);
    setStatusFeedback(`Friend request transmitted to ${targetQueryOrId}.`);
    setTimeout(() => setStatusFeedback(null), 3000);
  };

  const handleInviteFriendToRoom = (friendPlayerId: string, friendName: string) => {
    if (!sessionToken || !networkClient) return;
    const roomId = currentRoomId || currentLobby?.roomId || 'ZERO-FFA1';
    const roomName = currentLobby?.name || 'Neon Foundry · Free For All 01';
    networkClient.sendPartyInvite(sessionToken, {
      toPlayerId: friendPlayerId,
      roomId,
      roomName,
      mode: currentLobby?.mode || selectedMode,
      mapName: currentLobby?.mapName || selectedMapName,
    });
    setStatusFeedback(`Party invite dispatched to ${friendName} (${roomId}).`);
    setTimeout(() => setStatusFeedback(null), 3000);
  };

  const activeDmFriend =
    socialState.friends.find((f) => f.playerId === selectedDmFriendId) ||
    socialState.friends[0] ||
    null;

  const activeDmThread = activeDmFriend
    ? socialState.directMessages.filter(
        (m) =>
          m.fromPlayerId === activeDmFriend.playerId || m.toPlayerId === activeDmFriend.playerId
      )
    : [];

  const handleAcceptJoinRoom = (roomCode: string) => {
    if (onJoinRoom) {
      onJoinRoom(roomCode);
    } else if (onJoinInvitedRoom) {
      onJoinInvitedRoom(roomCode);
    }
  };

  return (
    <div className="relative inline-flex items-center pointer-events-auto">
      {/* Compact Icon Button on Mobile (< 640px), Full Label Button on Desktop (>= 640px) */}
      <button
        type="button"
        data-testid="chat-social-toggle-btn"
        onClick={handleToggleDrawer}
        aria-label="Comms & Social"
        className="relative inline-flex items-center justify-center gap-1.5 min-h-[28px] lg:min-h-[38px] px-2 lg:px-3.5 py-1 lg:py-2 rounded-[2px] bg-[#13172B]/95 hover:bg-[#1b213d] border border-[#00F0FF]/60 text-white shadow-[0_0_12px_rgba(0,240,255,0.18)] transition-all cursor-pointer shrink-0 whitespace-nowrap"
        title="Global Chat, Friends & Party Invites"
      >
        <MessageSquare className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#00F0FF] shrink-0" />
        <span className="hidden lg:inline text-[14px] font-display font-bold tracking-wider uppercase text-white">
          COMMS &amp; SOCIAL
        </span>
        {hasUnreadDot && (
          <span
            data-testid="unread-red-dot"
            aria-label="Unread activity"
            className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#FF2A85] ring-2 ring-[#0B0D19] shadow-[0_0_8px_#FF2A85]"
          />
        )}
      </button>

      {/* Expandable Social & Chat Drawer Docked Below Top Navbar */}
      {isOpen && (
        <div
          data-testid="social-chat-drawer"
          className="fixed top-[42px] lg:top-[54px] left-1.5 right-1.5 lg:left-auto lg:right-3 z-50 lg:w-[440px] max-w-[98vw] h-[min(440px,calc(100dvh-50px))] rounded-[2px] bg-[#090B14]/98 border border-[#16DDF0]/50 shadow-[0_16px_48px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden pointer-events-auto backdrop-blur-md"
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 bg-[#13172B] border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00F0FF]" />
              <span className="text-xs font-black tracking-widest uppercase text-white">
                OPERATION ZERO · COMMS LINK
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="grid grid-cols-4 bg-[#0f1324] border-b border-white/10 text-[10px] font-black uppercase tracking-wider">
            {(
              [
                { id: 'global', label: 'GLOBAL CHAT' },
                {
                  id: 'friends',
                  label: `FRIENDS (${socialState.friends.length})`,
                  dot: socialState.incomingRequests.length > 0,
                },
                { id: 'dm', label: 'DIRECT MSG' },
                {
                  id: 'invites',
                  label: `INVITES (${socialState.partyInvites.length})`,
                  dot: socialState.partyInvites.length > 0,
                },
              ] as Array<{ id: SocialTab; label: string; dot?: boolean }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`social-tab-${t.id}`}
                onClick={() => setActiveTab(t.id)}
                className={`relative py-2 px-1.5 text-center border-b-2 transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'border-[#FFD600] text-[#FFD600] bg-[#13172B]'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
                {t.dot && (
                  <span className="inline-block ml-1 w-1.5 h-1.5 rounded-full bg-[#FF2A85] align-middle" />
                )}
              </button>
            ))}
          </div>

          {statusFeedback && (
            <div className="px-3 py-1.5 bg-cyan-950/80 border-b border-cyan-500/30 text-[11px] font-bold text-cyan-200">
              {statusFeedback}
            </div>
          )}

          {/* TAB 1: GLOBAL CHAT */}
          {activeTab === 'global' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {socialState.globalMessages.length === 0 ? (
                  <div className="text-center py-10 text-xs text-slate-500">
                    Global tactical channel online. Transmit your message below.
                  </div>
                ) : (
                  socialState.globalMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-lg bg-[#13172B]/90 border border-white/10 p-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="font-black text-[#00F0FF]">{msg.senderCallsign}</span>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono text-slate-500">
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {msg.senderCallsign.toLowerCase() !==
                            effectivePlayerName.toLowerCase() &&
                            sessionToken && (
                              <>
                                <button
                                  type="button"
                                  title="Add Friend"
                                  onClick={() => handleSendFriendRequest(msg.senderPlayerId)}
                                  className="p-0.5 text-slate-400 hover:text-[#FFD600] cursor-pointer"
                                >
                                  <UserPlus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Mute Operator"
                                  onClick={() =>
                                    networkClient?.sendModerationAction(sessionToken, {
                                      targetPlayerId: msg.senderPlayerId,
                                      action: 'mute',
                                    })
                                  }
                                  className="p-0.5 text-slate-400 hover:text-amber-400 cursor-pointer"
                                >
                                  <VolumeX className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  title="Block & Report Operator"
                                  onClick={() =>
                                    networkClient?.sendModerationAction(sessionToken, {
                                      targetPlayerId: msg.senderPlayerId,
                                      action: 'block',
                                      reason: 'Global chat moderation',
                                    })
                                  }
                                  className="p-0.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  <ShieldAlert className="w-3 h-3" />
                                </button>
                              </>
                            )}
                        </div>
                      </div>
                      <p className="text-slate-200 break-words leading-snug">{msg.text}</p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSendGlobalMessage}
                className="p-2.5 bg-[#13172B] border-t border-white/10 flex items-center gap-2"
              >
                <input
                  type="text"
                  data-testid="global-chat-input"
                  value={globalInput}
                  onChange={(e) => setGlobalInput(e.target.value)}
                  maxLength={220}
                  placeholder={
                    sessionToken
                      ? 'Transmit to Global Comms...'
                      : 'Register callsign in Profile to chat'
                  }
                  disabled={!sessionToken}
                  className="flex-1 px-3 py-2 rounded bg-[#0B0D19] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
                />
                <button
                  type="submit"
                  data-testid="global-chat-send-btn"
                  disabled={!sessionToken || !globalInput.trim()}
                  className="px-3 py-2 rounded bg-[#FFD600] hover:bg-[#ffe033] disabled:opacity-40 text-slate-950 font-black text-xs uppercase flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  SEND
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: FRIENDS & SEARCH */}
          {activeTab === 'friends' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {/* Search & Add Friend */}
              <form onSubmit={handleSearchPlayers} className="space-y-1.5">
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400">
                  FIND OPERATOR BY CALLSIGN OR ID
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    data-testid="friend-search-input"
                    value={friendSearchQuery}
                    onChange={(e) => setFriendSearchQuery(e.target.value)}
                    placeholder="Enter Callsign or OP_ID..."
                    className="flex-1 px-2.5 py-1.5 rounded bg-[#13172B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded bg-[#00F0FF]/20 hover:bg-[#00F0FF]/30 border border-[#00F0FF]/50 text-[#00F0FF] text-xs font-black uppercase flex items-center gap-1 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    FIND
                  </button>
                  <button
                    type="button"
                    data-testid="friend-add-direct-btn"
                    onClick={() => {
                      if (friendSearchQuery.trim()) {
                        handleSendFriendRequest(friendSearchQuery.trim());
                      }
                    }}
                    className="px-2.5 py-1.5 rounded bg-[#FFD600] hover:bg-[#ffe033] text-slate-950 text-xs font-black uppercase cursor-pointer"
                  >
                    + ADD
                  </button>
                </div>
              </form>

              {searchResults.length > 0 && (
                <div className="rounded-lg bg-[#13172B] border border-white/10 p-2 space-y-1.5">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    SEARCH RESULTS
                  </div>
                  {searchResults.map((r) => (
                    <div
                      key={r.playerId}
                      className="flex items-center justify-between gap-2 py-1 border-b border-white/5 last:border-0"
                    >
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              r.online ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                          />
                          {r.username || r.callsign || r.playerId}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">{r.playerId}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSendFriendRequest(r.playerId)}
                        className="px-2 py-1 rounded bg-[#FFD600] text-slate-950 font-black text-[10px] uppercase cursor-pointer"
                      >
                        ADD FRIEND
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Incoming Friend Requests */}
              {socialState.incomingRequests.length > 0 && (
                <div className="rounded-lg bg-[#13172B] border border-[#FF2A85]/40 p-2.5 space-y-1.5">
                  <div className="text-[10px] font-black text-[#FF2A85] uppercase tracking-wider">
                    INCOMING FRIEND REQUESTS ({socialState.incomingRequests.length})
                  </div>
                  {socialState.incomingRequests.map((req: FriendRequestEntry) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 py-1 border-b border-white/5 last:border-0"
                    >
                      <span className="text-xs font-bold text-white">{req.fromCallsign}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            sessionToken &&
                            networkClient?.respondFriendRequest(sessionToken, req.id, true)
                          }
                          className="px-2 py-1 rounded bg-emerald-500 text-slate-950 font-black text-[10px] uppercase flex items-center gap-0.5 cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> ACCEPT
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sessionToken &&
                            networkClient?.respondFriendRequest(sessionToken, req.id, false)
                          }
                          className="px-2 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-[10px] uppercase cursor-pointer"
                        >
                          DECLINE
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Friends List */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#00F0FF]" />
                  VERIFIED FRIENDS ({socialState.friends.length})
                </div>
                {socialState.friends.length === 0 ? (
                  <div className="rounded-lg bg-[#13172B]/60 border border-white/5 p-4 text-center text-xs text-slate-500">
                    No operatives added yet. Search a callsign above to add friends and send room
                    invites.
                  </div>
                ) : (
                  socialState.friends.map((fr) => (
                    <div
                      key={fr.playerId}
                      className="rounded-lg bg-[#13172B] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white flex items-center gap-1.5 truncate">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              fr.online ? 'bg-emerald-400' : 'bg-slate-600'
                            }`}
                          />
                          {fr.callsign}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {fr.online
                            ? fr.currentRoomId
                              ? `In Room ${fr.currentRoomId}`
                              : 'Online in Lobby'
                            : 'Offline'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDmFriendId(fr.playerId);
                            setActiveTab('dm');
                          }}
                          className="px-2 py-1 rounded bg-[#00F0FF]/15 hover:bg-[#00F0FF]/25 border border-[#00F0FF]/40 text-[#00F0FF] text-[10px] font-black uppercase cursor-pointer"
                        >
                          DM
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInviteFriendToRoom(fr.playerId, fr.callsign)}
                          className="px-2 py-1 rounded bg-[#FFD600] hover:bg-[#ffe033] text-slate-950 text-[10px] font-black uppercase cursor-pointer"
                        >
                          INVITE
                        </button>
                        <button
                          type="button"
                          title="Remove Friend"
                          onClick={() =>
                            sessionToken && networkClient?.removeFriend(sessionToken, fr.playerId)
                          }
                          className="p-1 rounded bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DIRECT MESSAGES */}
          {activeTab === 'dm' && (
            <div className="flex-1 flex flex-col min-h-0">
              {socialState.friends.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-500">
                  Add a friend in the Friends tab to open an encrypted Direct Message channel.
                </div>
              ) : (
                <>
                  <div className="px-2.5 py-1.5 bg-[#13172B] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {socialState.friends.map((fr) => (
                      <button
                        key={fr.playerId}
                        type="button"
                        onClick={() => setSelectedDmFriendId(fr.playerId)}
                        className={`px-2.5 py-1 rounded text-[10px] font-black uppercase shrink-0 flex items-center gap-1 cursor-pointer ${
                          activeDmFriend?.playerId === fr.playerId
                            ? 'bg-[#00F0FF] text-slate-950'
                            : 'bg-white/5 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            fr.online ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                        {fr.callsign}
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {activeDmThread.length === 0 ? (
                      <div className="text-center py-8 text-xs text-slate-500">
                        Encrypted direct channel with {activeDmFriend?.callsign}.
                      </div>
                    ) : (
                      activeDmThread.map((dm) => {
                        const isMe =
                          dm.fromCallsign.toLowerCase() === effectivePlayerName.toLowerCase();
                        return (
                          <div
                            key={dm.id}
                            className={`rounded-lg p-2 text-xs max-w-[85%] ${
                              isMe
                                ? 'ml-auto bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-white'
                                : 'mr-auto bg-[#13172B] border border-white/10 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px]">
                              <span className="font-black text-[#00F0FF]">{dm.fromCallsign}</span>
                              <span className="font-mono text-slate-500">
                                {new Date(dm.timestamp).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="break-words">{dm.text}</p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form
                    onSubmit={handleSendDirectMessage}
                    className="p-2.5 bg-[#13172B] border-t border-white/10 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={dmInput}
                      onChange={(e) => setDmInput(e.target.value)}
                      maxLength={220}
                      placeholder={
                        activeDmFriend
                          ? `Message @${activeDmFriend.callsign}...`
                          : 'Select a friend...'
                      }
                      className="flex-1 px-3 py-2 rounded bg-[#0B0D19] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
                    />
                    <button
                      type="submit"
                      disabled={!activeDmFriend || !dmInput.trim()}
                      className="px-3 py-2 rounded bg-[#FFD600] hover:bg-[#ffe033] disabled:opacity-40 text-slate-950 font-black text-xs uppercase cursor-pointer"
                    >
                      SEND
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* TAB 4: PARTY / ROOM INVITES */}
          {activeTab === 'invites' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#FFD600]" />
                ACTIVE PARTY & 6-DIGIT ROOM INVITATIONS
              </div>
              {socialState.partyInvites.length === 0 ? (
                <div className="rounded-lg bg-[#13172B]/60 border border-white/5 p-6 text-center text-xs text-slate-500">
                  No pending room invitations. Friends can invite you directly to any public or
                  6-digit private room.
                </div>
              ) : (
                socialState.partyInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-lg bg-[#13172B] border border-[#FFD600]/45 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#FFD600]">
                        INVITE FROM {inv.fromCallsign}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-cyan-950 text-[#00F0FF] font-mono text-[10px] font-bold">
                        ROOM: {inv.roomId}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {inv.roomName} · <span className="text-white font-bold">{inv.mode}</span> ·{' '}
                      {inv.mapId}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (sessionToken && networkClient) {
                            networkClient.respondPartyInvite(sessionToken, inv.id, true);
                          }
                          handleAcceptJoinRoom(inv.roomId);
                          setIsOpen(false);
                        }}
                        className="flex-1 py-1.5 rounded bg-[#FFD600] hover:bg-[#ffe033] text-slate-950 font-black text-xs uppercase cursor-pointer"
                      >
                        ACCEPT & JOIN ROOM
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          sessionToken &&
                          networkClient?.respondPartyInvite(sessionToken, inv.id, false)
                        }
                        className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs uppercase cursor-pointer"
                      >
                        DECLINE
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
