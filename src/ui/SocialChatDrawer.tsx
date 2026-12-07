import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Loader2,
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
  OperativeDiscoveryFilter,
  OperativeDiscoveryResponse,
  PartyInviteEntry,
  PartySquadInviteEntry,
  RecommendedOperativeEntry,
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
  partySquadInvites?: PartySquadInviteEntry[];
  activePartyId?: string | null;
  onJoinRoom?: (roomId: string) => void;
  onJoinInvitedRoom?: (roomId: string) => void;
  onOpenPartyLobby?: () => void;
}

type SocialTab = 'global' | 'friends' | 'dm' | 'invites';

const DISCOVERY_FILTERS: Array<{ id: OperativeDiscoveryFilter; label: string }> = [
  { id: 'recommended', label: 'RECOMMENDED' },
  { id: 'online', label: 'ONLINE' },
  { id: 'all', label: 'ALL PLAYERS' },
  { id: 'recent_teammates', label: 'RECENT SQUAD' },
];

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
  partySquadInvites = [],
  activePartyId,
  onJoinRoom,
  onJoinInvitedRoom,
  onOpenPartyLobby,
}) => {
  const effectivePlayerName = playerName || localPlayerName || 'OPERATIVE';
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SocialTab>('global');
  const [hasUnreadDot, setHasUnreadDot] = useState(false);
  const [isConnected, setIsConnected] = useState(Boolean(networkClient?.connected));
  const [keyboardOffsetPx, setKeyboardOffsetPx] = useState(0);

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
  const [discoveryFilter, setDiscoveryFilter] = useState<OperativeDiscoveryFilter>('recommended');
  const [discoveryPage, setDiscoveryPage] = useState(1);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [discoveryData, setDiscoveryData] = useState<OperativeDiscoveryResponse>({
    filter: 'recommended',
    query: '',
    page: 1,
    pageSize: 10,
    totalCount: 0,
    hasMore: false,
    operatives: [],
  });
  const [statusFeedback, setStatusFeedback] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);

  const isOpenRef = useRef(isOpen);
  const activeTabRef = useRef(activeTab);
  const lastSeenReqCountRef = useRef(0);
  const lastSeenInviteCountRef = useRef(0);
  const globalScrollRef = useRef<HTMLDivElement | null>(null);
  const dmScrollRef = useRef<HTMLDivElement | null>(null);

  const pushFeedback = useCallback((text: string, kind: 'info' | 'error' = 'info') => {
    setStatusFeedback({ kind, text });
    window.setTimeout(() => {
      setStatusFeedback((curr) => (curr?.text === text ? null : curr));
    }, 3600);
  }, []);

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

  // Adapt drawer bottom cleanly when mobile virtual keyboard opens, without ever hiding MobileBottomNav
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const updateKeyboard = () => {
      const diff = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffsetPx(diff > 80 ? Math.round(diff) : 0);
    };
    updateKeyboard();
    vv.addEventListener('resize', updateKeyboard);
    vv.addEventListener('scroll', updateKeyboard);
    return () => {
      vv.removeEventListener('resize', updateKeyboard);
      vv.removeEventListener('scroll', updateKeyboard);
    };
  }, []);

  const fetchDiscovery = useCallback(
    (filter: OperativeDiscoveryFilter, query: string, page: number) => {
      if (!networkClient || !sessionToken) return;
      setDiscoveryLoading(true);
      networkClient.requestOperativeDiscovery(sessionToken, {
        filter,
        query: query.trim(),
        page,
        pageSize: 8,
      });
    },
    [networkClient, sessionToken]
  );

  // Sync social state & real-time discovery/errors from NetworkClient
  useEffect(() => {
    if (!networkClient) return;
    setIsConnected(networkClient.connected);

    const cb = (networkClient as unknown as { callbacks: Record<string, unknown> }).callbacks;
    if (!cb) return;

    const prevOnSocialState = cb.onSocialState as ((s: SocialStatePayload) => void) | undefined;
    const prevOnGlobalChat = cb.onGlobalChatMessage as ((m: GlobalChatMessage) => void) | undefined;
    const prevOnDm = cb.onDirectMessage as ((m: DirectMessageEntry) => void) | undefined;
    const prevOnPartyInvite = cb.onPartyInvite as ((i: PartyInviteEntry) => void) | undefined;
    const prevOnDiscovery = cb.onOperativeDiscovery as ((d: OperativeDiscoveryResponse) => void) | undefined;
    const prevOnChatError = cb.onSocialChatError as
      | ((e: { channel: string; code: string; message: string }) => void)
      | undefined;

    cb.onSocialState = (state: SocialStatePayload) => {
      prevOnSocialState?.(state);
      if (!state) return;
      setIsConnected(true);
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
        setHasUnreadDot(true);
      }
      lastSeenReqCountRef.current = newReqCount;
      lastSeenInviteCountRef.current = newInvCount;
    };

    cb.onGlobalChatMessage = (msg: GlobalChatMessage) => {
      prevOnGlobalChat?.(msg);
      setSocialState((prev) => {
        if (
          prev.blockedPlayerIds.includes(msg.senderPlayerId) ||
          prev.mutedPlayerIds.includes(msg.senderPlayerId)
        ) {
          return prev;
        }
        if (prev.globalMessages.some((m) => m.id === msg.id)) return prev;
        return {
          ...prev,
          globalMessages: [...prev.globalMessages, msg].slice(-100),
        };
      });
      if (!isOpenRef.current || activeTabRef.current !== 'global') {
        if ((msg.senderCallsign || '').toLowerCase() !== effectivePlayerName.toLowerCase()) {
          setHasUnreadDot(true);
        }
      }
    };

    cb.onDirectMessage = (dm: DirectMessageEntry) => {
      prevOnDm?.(dm);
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
          directMessages: [...prev.directMessages, dm].slice(-150),
        };
      });
      if (!isOpenRef.current || activeTabRef.current !== 'dm') {
        if ((dm.fromCallsign || '').toLowerCase() !== effectivePlayerName.toLowerCase()) {
          setHasUnreadDot(true);
        }
      }
    };

    cb.onPartyInvite = (invite: PartyInviteEntry) => {
      prevOnPartyInvite?.(invite);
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

    cb.onOperativeDiscovery = (resp: OperativeDiscoveryResponse) => {
      prevOnDiscovery?.(resp);
      setDiscoveryLoading(false);
      if (resp) {
        setDiscoveryData(resp);
      }
    };

    cb.onSocialChatError = (err: { channel: string; code: string; message: string }) => {
      prevOnChatError?.(err);
      if (err?.message) {
        pushFeedback(err.message, 'error');
      }
    };

    if (sessionToken) {
      networkClient.requestSocialState(sessionToken);
    }

    return () => {
      cb.onSocialState = prevOnSocialState;
      cb.onGlobalChatMessage = prevOnGlobalChat;
      cb.onDirectMessage = prevOnDm;
      cb.onPartyInvite = prevOnPartyInvite;
      cb.onOperativeDiscovery = prevOnDiscovery;
      cb.onSocialChatError = prevOnChatError;
    };
  }, [networkClient, sessionToken, effectivePlayerName, playerId, pushFeedback]);

  // Auto-load discovery when opening Friends tab or changing filters/query/page
  useEffect(() => {
    if (!isOpen || activeTab !== 'friends' || !sessionToken || !networkClient) return;
    const handle = window.setTimeout(() => {
      fetchDiscovery(discoveryFilter, friendSearchQuery, discoveryPage);
    }, friendSearchQuery.trim() ? 220 : 0);
    return () => window.clearTimeout(handle);
  }, [isOpen, activeTab, discoveryFilter, friendSearchQuery, discoveryPage, sessionToken, networkClient, fetchDiscovery]);

  // Auto-scroll Global Chat to newest message
  useEffect(() => {
    if (isOpen && activeTab === 'global' && globalScrollRef.current) {
      globalScrollRef.current.scrollTop = globalScrollRef.current.scrollHeight;
    }
  }, [isOpen, activeTab, socialState.globalMessages.length]);

  const activeDmFriend =
    socialState.friends.find((f) => f.playerId === selectedDmFriendId) ||
    socialState.friends[0] ||
    null;

  const activeDmThread = useMemo(() => {
    if (!activeDmFriend) return [];
    return socialState.directMessages.filter(
      (m) =>
        m.fromPlayerId === activeDmFriend.playerId || m.toPlayerId === activeDmFriend.playerId
    );
  }, [activeDmFriend, socialState.directMessages]);

  // Unread DM counters per friend
  const unreadDmByFriend = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const dm of socialState.directMessages) {
      if (dm.toPlayerId === socialState.playerId && !dm.read) {
        counts[dm.fromPlayerId] = (counts[dm.fromPlayerId] || 0) + 1;
      }
    }
    return counts;
  }, [socialState.directMessages, socialState.playerId]);

  const totalUnreadDmCount = useMemo(
    () => Object.values(unreadDmByFriend).reduce((sum, n) => sum + n, 0),
    [unreadDmByFriend]
  );

  // Mark DM thread read when viewing it
  useEffect(() => {
    if (!isOpen || activeTab !== 'dm' || !activeDmFriend || !sessionToken || !networkClient) return;
    if ((unreadDmByFriend[activeDmFriend.playerId] || 0) > 0) {
      networkClient.markDirectMessagesRead(sessionToken, activeDmFriend.playerId);
    }
  }, [isOpen, activeTab, activeDmFriend, unreadDmByFriend, sessionToken, networkClient]);

  // Auto-scroll DM thread
  useEffect(() => {
    if (isOpen && activeTab === 'dm' && dmScrollRef.current) {
      dmScrollRef.current.scrollTop = dmScrollRef.current.scrollHeight;
    }
  }, [isOpen, activeTab, activeDmThread.length]);

  const totalPendingInvites = partySquadInvites.length + socialState.partyInvites.length;

  const handleToggleDrawer = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) {
      setHasUnreadDot(false);
      if (sessionToken && networkClient) {
        networkClient.requestSocialState(sessionToken);
        networkClient.requestPartyState(sessionToken);
      }
    }
  };

  const submitGlobalMessage = () => {
    if (!globalInput.trim() || !sessionToken || !networkClient) return;
    networkClient.sendGlobalChat(sessionToken, globalInput.trim());
    setGlobalInput('');
  };

  const submitDirectMessage = () => {
    if (!dmInput.trim() || !activeDmFriend || !sessionToken || !networkClient) return;
    networkClient.sendDirectMessage(sessionToken, activeDmFriend.playerId, dmInput.trim());
    setDmInput('');
  };

  const handleSendFriendRequest = (targetQueryOrId: string, label?: string) => {
    if (!sessionToken || !networkClient) return;
    networkClient.sendFriendRequest(sessionToken, targetQueryOrId);
    pushFeedback(`Friend request transmitted to ${label || targetQueryOrId}.`);
    window.setTimeout(() => fetchDiscovery(discoveryFilter, friendSearchQuery, discoveryPage), 250);
  };

  const handleCancelFriendRequest = (requestId: string) => {
    if (!sessionToken || !networkClient) return;
    networkClient.cancelFriendRequest(sessionToken, requestId);
    pushFeedback('Outgoing friend request cancelled.');
    window.setTimeout(() => fetchDiscovery(discoveryFilter, friendSearchQuery, discoveryPage), 250);
  };

  const handleInviteFriendToParty = (targetPlayerId: string, callsign: string) => {
    if (!sessionToken || !networkClient) return;
    networkClient.sendPartySquadInvite(sessionToken, targetPlayerId);
    pushFeedback(`Squad Party invite dispatched to ${callsign}.`);
  };

  const handleInviteFriendToRoom = (friendPlayerId: string, friendName: string) => {
    if (!sessionToken || !networkClient) return;
    const roomId = currentRoomId || currentLobby?.roomId || 'ZERO-FFA1';
    const roomName = currentLobby?.name || 'Neon Foundry · Tactical Room';
    networkClient.sendPartyInvite(sessionToken, {
      toPlayerId: friendPlayerId,
      roomId,
      roomName,
      mode: currentLobby?.mode || selectedMode,
      mapName: currentLobby?.mapName || selectedMapName,
    });
    pushFeedback(`Room invite dispatched to ${friendName} (${roomId}).`);
  };

  const handleAcceptJoinRoom = (roomCode: string) => {
    if (onJoinRoom) {
      onJoinRoom(roomCode);
    } else if (onJoinInvitedRoom) {
      onJoinInvitedRoom(roomCode);
    }
  };

  const renderDiscoveryAction = (op: RecommendedOperativeEntry) => {
    if (op.relationship === 'friend') {
      return (
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleInviteFriendToParty(op.playerId, op.callsign)}
            className="min-h-[30px] px-2 rounded bg-[#FFD21F] hover:bg-[#ffe14d] text-slate-950 font-black text-[10px] uppercase cursor-pointer"
          >
            PARTY
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedDmFriendId(op.playerId);
              setActiveTab('dm');
            }}
            className="min-h-[30px] px-2 rounded bg-[#00F0FF]/15 border border-[#00F0FF]/45 text-[#00F0FF] font-black text-[10px] uppercase cursor-pointer"
          >
            DM
          </button>
        </div>
      );
    }

    if (op.relationship === 'incoming_request' && op.pendingRequestId) {
      return (
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (!sessionToken || !networkClient) return;
              networkClient.respondFriendRequest(sessionToken, op.pendingRequestId!, true);
              window.setTimeout(() => fetchDiscovery(discoveryFilter, friendSearchQuery, discoveryPage), 250);
            }}
            className="min-h-[30px] px-2 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] uppercase cursor-pointer"
          >
            ACCEPT
          </button>
          <button
            type="button"
            onClick={() => {
              if (!sessionToken || !networkClient) return;
              networkClient.respondFriendRequest(sessionToken, op.pendingRequestId!, false);
              window.setTimeout(() => fetchDiscovery(discoveryFilter, friendSearchQuery, discoveryPage), 250);
            }}
            className="min-h-[30px] px-2 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-[10px] uppercase cursor-pointer"
          >
            DECLINE
          </button>
        </div>
      );
    }

    if (op.relationship === 'outgoing_request' && op.pendingRequestId) {
      return (
        <button
          type="button"
          onClick={() => handleCancelFriendRequest(op.pendingRequestId!)}
          className="min-h-[30px] px-2.5 rounded bg-amber-500/15 hover:bg-rose-500/20 border border-amber-400/40 hover:border-rose-400/50 text-amber-200 hover:text-rose-200 font-black text-[10px] uppercase cursor-pointer shrink-0"
        >
          CANCEL REQ
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => handleSendFriendRequest(op.playerId, op.callsign)}
        className="min-h-[30px] px-2.5 rounded bg-[#FFD21F] hover:bg-[#ffe14d] text-slate-950 font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer shrink-0"
      >
        <UserPlus className="w-3 h-3" />
        ADD
      </button>
    );
  };

  // Safe mobile bottom clearance so MobileBottomNav is NEVER covered or hidden
  const mobileBottomStyle =
    keyboardOffsetPx > 0
      ? { bottom: `${keyboardOffsetPx + 6}px` }
      : undefined;

  return (
    <div className="relative inline-flex items-center pointer-events-auto">
      {/* Compact Icon Button on Mobile (< 1024px), Full Label Button on Desktop (>= 1024px) */}
      <button
        type="button"
        data-testid="chat-social-toggle-btn"
        onClick={handleToggleDrawer}
        aria-label="Comms & Social"
        className="relative inline-flex items-center justify-center gap-1.5 min-h-[30px] lg:min-h-[38px] px-2 lg:px-3.5 py-1 lg:py-2 rounded-[2px] bg-[#13172B] hover:bg-[#1b213d] border border-[#00F0FF]/60 text-white shadow-[0_0_12px_rgba(0,240,255,0.18)] transition-all cursor-pointer shrink-0 whitespace-nowrap"
        title="Global Chat, Recommended Operatives, Friends, DMs & Party Invites"
      >
        <MessageSquare className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#00F0FF] shrink-0" />
        <span className="hidden lg:inline text-[14px] font-display font-bold tracking-wider uppercase text-white">
          COMMS &amp; SOCIAL
        </span>
        {(hasUnreadDot || totalPendingInvites > 0 || totalUnreadDmCount > 0 || socialState.incomingRequests.length > 0) && (
          <span
            data-testid="unread-red-dot"
            aria-label="Unread activity"
            className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#FF2A85] ring-2 ring-[#0B0D19] shadow-[0_0_8px_#FF2A85]"
          />
        )}
      </button>

      {/* Expandable Social & Chat Drawer — Strictly sized above MobileBottomNav on mobile */}
      {isOpen && (
        <div
          data-testid="social-chat-drawer"
          style={mobileBottomStyle}
          className="fixed top-[46px] lg:top-[56px] bottom-[calc(64px+env(safe-area-inset-bottom,0px))] lg:bottom-auto lg:h-[min(560px,calc(100dvh-76px))] left-2 right-2 lg:left-auto lg:right-3 z-40 lg:w-[460px] max-w-[calc(100vw-16px)] rounded-[2px] bg-[#090C18] border border-[#16DDF0]/55 shadow-[0_18px_52px_rgba(0,0,0,0.94)] flex flex-col overflow-hidden pointer-events-auto"
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 bg-[#12182C] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquare className="w-4 h-4 text-[#00F0FF] shrink-0" />
              <span className="text-xs font-black tracking-widest uppercase text-white truncate">
                OPERATION ZERO · COMMS LINK
              </span>
              <span
                className={`text-[9px] font-mono px-1.5 py-0.5 rounded uppercase shrink-0 ${
                  isConnected
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                }`}
              >
                {isConnected ? 'LIVE' : 'SYNC'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenPartyLobby && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenPartyLobby();
                  }}
                  className="px-2 py-1 rounded bg-[#FFD21F]/15 hover:bg-[#FFD21F]/25 border border-[#FFD21F]/45 text-[#FFD21F] text-[10px] font-black uppercase tracking-wider cursor-pointer"
                >
                  {activePartyId ? 'MY PARTY' : 'PARTY'}
                </button>
              )}
              <button
                type="button"
                aria-label="Close Comms Link"
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Sub-Navigation Tabs */}
          <div className="grid grid-cols-4 bg-[#0D1224] border-b border-white/10 text-[10px] font-black uppercase tracking-wider shrink-0">
            {(
              [
                { id: 'global', label: 'GLOBAL' },
                {
                  id: 'friends',
                  label: `FRIENDS (${socialState.friends.length})`,
                  badge: socialState.incomingRequests.length,
                },
                {
                  id: 'dm',
                  label: 'DIRECT',
                  badge: totalUnreadDmCount,
                },
                {
                  id: 'invites',
                  label: `INVITES`,
                  badge: totalPendingInvites,
                },
              ] as Array<{ id: SocialTab; label: string; badge?: number }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`social-tab-${t.id}`}
                onClick={() => setActiveTab(t.id)}
                className={`relative min-h-[38px] py-2 px-1 text-center border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                  activeTab === t.id
                    ? 'border-[#FFD21F] text-[#FFD21F] bg-[#141B33]'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <span>{t.label}</span>
                {Boolean(t.badge && t.badge > 0) && (
                  <span className="px-1.5 py-0.2 rounded bg-[#FF2A85] text-white text-[9px] font-black leading-tight">
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Status / Error Feedback Banner */}
          {statusFeedback && (
            <div
              className={`px-3 py-1.5 border-b text-[11px] font-bold flex items-center gap-1.5 shrink-0 ${
                statusFeedback.kind === 'error'
                  ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
                  : 'bg-cyan-950/90 border-cyan-500/35 text-cyan-200'
              }`}
            >
              {statusFeedback.kind === 'error' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
              <span className="truncate">{statusFeedback.text}</span>
            </div>
          )}

          {/* TAB 1: GLOBAL CHAT */}
          {activeTab === 'global' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div ref={globalScrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
                {socialState.globalMessages.length === 0 ? (
                  <div className="text-center py-10 text-xs text-slate-400">
                    Global tactical channel online. Transmit your message below.
                  </div>
                ) : (
                  socialState.globalMessages.map((msg) => {
                    const isSelf =
                      msg.senderPlayerId === socialState.playerId ||
                      msg.senderCallsign.toLowerCase() === effectivePlayerName.toLowerCase();
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-md p-2.5 text-xs border ${
                          isSelf
                            ? 'bg-[#122038] border-[#00F0FF]/35'
                            : 'bg-[#12172A] border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="font-black text-[#00F0FF] truncate">
                            {msg.senderCallsign}
                            {isSelf ? ' (YOU)' : ''}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[10px] font-mono text-slate-500">
                              {new Date(msg.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {!isSelf && sessionToken && (
                              <>
                                <button
                                  type="button"
                                  title="Add Friend"
                                  onClick={() =>
                                    handleSendFriendRequest(msg.senderPlayerId, msg.senderCallsign)
                                  }
                                  className="p-1 text-slate-400 hover:text-[#FFD21F] cursor-pointer"
                                >
                                  <UserPlus className="w-3.5 h-3.5" />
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
                                  className="p-1 text-slate-400 hover:text-amber-400 cursor-pointer"
                                >
                                  <VolumeX className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Block Operator"
                                  onClick={() =>
                                    networkClient?.sendModerationAction(sessionToken, {
                                      targetPlayerId: msg.senderPlayerId,
                                      action: 'block',
                                      reason: 'Global chat moderation',
                                    })
                                  }
                                  className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  <ShieldAlert className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <p className="text-slate-100 break-words leading-snug whitespace-pre-wrap">
                          {msg.text}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitGlobalMessage();
                }}
                className="p-2.5 bg-[#12182C] border-t border-white/10 flex items-end gap-2 shrink-0"
              >
                <textarea
                  rows={1}
                  data-testid="global-chat-input"
                  value={globalInput}
                  onChange={(e) => setGlobalInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      submitGlobalMessage();
                    }
                  }}
                  maxLength={240}
                  placeholder={
                    sessionToken
                      ? 'Transmit to Global Comms... (Enter to send)'
                      : 'Sign in or register callsign to chat'
                  }
                  disabled={!sessionToken}
                  className="flex-1 min-h-[40px] max-h-[84px] px-3 py-2 rounded bg-[#090C18] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF] resize-none"
                />
                <button
                  type="submit"
                  data-testid="global-chat-send-btn"
                  disabled={!sessionToken || !globalInput.trim()}
                  className="min-h-[40px] px-3.5 rounded bg-[#FFD21F] hover:bg-[#ffe14d] disabled:opacity-40 text-slate-950 font-black text-xs uppercase flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  SEND
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: FRIENDS & RECOMMENDED OPERATIVES DISCOVERY */}
          {activeTab === 'friends' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {/* Search Bar + Direct Add */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setDiscoveryPage(1);
                  fetchDiscovery(discoveryFilter, friendSearchQuery, 1);
                }}
                className="space-y-1.5"
              >
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400">
                  SEARCH OPERATIVES BY CALLSIGN OR ID
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    data-testid="friend-search-input"
                    value={friendSearchQuery}
                    onChange={(e) => {
                      setFriendSearchQuery(e.target.value);
                      setDiscoveryPage(1);
                    }}
                    placeholder="Callsign or OP_ID..."
                    className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded bg-[#13182E] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
                  />
                  <button
                    type="submit"
                    className="min-h-[38px] px-2.5 rounded bg-[#00F0FF]/15 hover:bg-[#00F0FF]/25 border border-[#00F0FF]/45 text-[#00F0FF] text-xs font-black uppercase flex items-center gap-1 cursor-pointer"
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
                    className="min-h-[38px] px-2.5 rounded bg-[#FFD21F] hover:bg-[#ffe14d] text-slate-950 text-xs font-black uppercase cursor-pointer"
                  >
                    + ADD
                  </button>
                </div>
              </form>

              {/* Incoming Friend Requests */}
              {socialState.incomingRequests.length > 0 && (
                <div className="rounded-md bg-[#161B31] border border-[#FF2A85]/45 p-2.5 space-y-1.5">
                  <div className="text-[10px] font-black text-[#FF2A85] uppercase tracking-wider">
                    INCOMING FRIEND REQUESTS ({socialState.incomingRequests.length})
                  </div>
                  {socialState.incomingRequests.map((req: FriendRequestEntry) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 py-1 border-b border-white/5 last:border-0"
                    >
                      <span className="text-xs font-bold text-white truncate">{req.fromCallsign}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            sessionToken &&
                            networkClient?.respondFriendRequest(sessionToken, req.id, true)
                          }
                          className="min-h-[30px] px-2.5 rounded bg-emerald-500 text-slate-950 font-black text-[10px] uppercase flex items-center gap-0.5 cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> ACCEPT
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sessionToken &&
                            networkClient?.respondFriendRequest(sessionToken, req.id, false)
                          }
                          className="min-h-[30px] px-2.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold text-[10px] uppercase cursor-pointer"
                        >
                          DECLINE
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Outgoing Pending Friend Requests (Cancelable) */}
              {socialState.outgoingRequests.length > 0 && (
                <div className="rounded-md bg-[#12172A] border border-amber-400/30 p-2.5 space-y-1.5">
                  <div className="text-[10px] font-black text-amber-300 uppercase tracking-wider">
                    SENT REQUESTS ({socialState.outgoingRequests.length})
                  </div>
                  {socialState.outgoingRequests.map((req: FriendRequestEntry) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 py-1 border-b border-white/5 last:border-0"
                    >
                      <span className="text-xs font-bold text-slate-200 truncate">
                        {req.toCallsign}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCancelFriendRequest(req.id)}
                        className="min-h-[28px] px-2 rounded bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/40 text-slate-300 hover:text-rose-200 text-[10px] font-black uppercase cursor-pointer"
                      >
                        CANCEL
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* RECOMMENDED OPERATIVES — Real Player Discovery */}
              <div
                data-testid="recommended-operatives-section"
                className="rounded-md bg-[#101628] border border-[#00F0FF]/30 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-black text-[#00F0FF] uppercase tracking-wider">
                    <Compass className="w-3.5 h-3.5" />
                    RECOMMENDED OPERATIVES ({discoveryData.totalCount})
                  </div>
                  {discoveryLoading && <Loader2 className="w-3.5 h-3.5 text-[#00F0FF] animate-spin" />}
                </div>

                {/* Filter Chips */}
                <div className="flex flex-wrap items-center gap-1 pb-0.5">
                  {DISCOVERY_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      data-testid={`discovery-filter-${f.id}`}
                      onClick={() => {
                        setDiscoveryFilter(f.id);
                        setDiscoveryPage(1);
                      }}
                      className={`px-2 py-1 rounded text-[9px] font-black uppercase tracking-wider shrink-0 cursor-pointer border ${
                        discoveryFilter === f.id
                          ? 'bg-[#00F0FF] text-slate-950 border-[#00F0FF]'
                          : 'bg-[#161D35] text-slate-300 border-white/10 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Real Operative Cards */}
                {discoveryData.operatives.length === 0 ? (
                  <div className="rounded bg-[#0A0E1C] border border-white/5 p-3 text-center text-[11px] text-slate-400">
                    {discoveryLoading
                      ? 'Scanning live operative registry...'
                      : 'No matching registered operatives found in this filter.'}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {discoveryData.operatives.map((op) => (
                      <div
                        key={op.playerId}
                        className="rounded bg-[#151C32] border border-white/10 px-2.5 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                op.online ? 'bg-emerald-400' : 'bg-slate-600'
                              }`}
                            />
                            <span className="text-xs font-black text-white truncate">
                              {op.callsign}
                            </span>
                            <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-white/5 text-[#FFD21F] shrink-0">
                              LV.{op.level}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            {op.recommendationReason}
                            {op.mutualFriendsCount > 0 ? ` · ${op.mutualFriendsCount} mutual` : ''}
                          </div>
                        </div>
                        {renderDiscoveryAction(op)}
                      </div>
                    ))}
                  </div>
                )}

                {/* Pagination */}
                {(discoveryData.page > 1 || discoveryData.hasMore) && (
                  <div className="flex items-center justify-between pt-1 text-[10px] font-mono text-slate-400">
                    <button
                      type="button"
                      disabled={discoveryData.page <= 1}
                      onClick={() => setDiscoveryPage((p) => Math.max(1, p - 1))}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 text-white flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3 h-3" /> PREV
                    </button>
                    <span>PAGE {discoveryData.page}</span>
                    <button
                      type="button"
                      disabled={!discoveryData.hasMore}
                      onClick={() => setDiscoveryPage((p) => p + 1)}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-35 text-white flex items-center gap-1 cursor-pointer"
                    >
                      NEXT <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {/* Verified Friends List */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#00F0FF]" />
                  VERIFIED FRIENDS ({socialState.friends.length})
                </div>
                {socialState.friends.length === 0 ? (
                  <div className="rounded-md bg-[#12172A] border border-white/5 p-3.5 text-center text-xs text-slate-400">
                    No friends added yet. Add operatives from Recommended Operatives above.
                  </div>
                ) : (
                  socialState.friends.map((fr) => (
                    <div
                      key={fr.playerId}
                      className="rounded-md bg-[#13182E] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white flex items-center gap-1.5 truncate">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              fr.online ? 'bg-emerald-400' : 'bg-slate-600'
                            }`}
                          />
                          <span className="truncate">{fr.callsign}</span>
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
                          className="min-h-[30px] px-2 rounded bg-[#00F0FF]/15 hover:bg-[#00F0FF]/25 border border-[#00F0FF]/40 text-[#00F0FF] text-[10px] font-black uppercase cursor-pointer"
                        >
                          DM
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInviteFriendToParty(fr.playerId, fr.callsign)}
                          className="min-h-[30px] px-2 rounded bg-[#FFD21F] hover:bg-[#ffe14d] text-slate-950 text-[10px] font-black uppercase cursor-pointer"
                        >
                          PARTY
                        </button>
                        {currentRoomId && (
                          <button
                            type="button"
                            onClick={() => handleInviteFriendToRoom(fr.playerId, fr.callsign)}
                            className="min-h-[30px] px-2 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] font-black uppercase cursor-pointer"
                          >
                            ROOM
                          </button>
                        )}
                        <button
                          type="button"
                          title="Remove Friend"
                          onClick={() =>
                            sessionToken && networkClient?.removeFriend(sessionToken, fr.playerId)
                          }
                          className="min-h-[30px] px-1.5 rounded bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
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
                <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-400">
                  Add a friend in the Friends tab to open a private Direct Message channel.
                </div>
              ) : (
                <>
                  <div className="px-2.5 py-2 bg-[#12182C] border-b border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                    {socialState.friends.map((fr) => {
                      const unread = unreadDmByFriend[fr.playerId] || 0;
                      return (
                        <button
                          key={fr.playerId}
                          type="button"
                          onClick={() => setSelectedDmFriendId(fr.playerId)}
                          className={`min-h-[32px] px-2.5 py-1 rounded text-[10px] font-black uppercase shrink-0 flex items-center gap-1.5 cursor-pointer ${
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
                          <span>{fr.callsign}</span>
                          {unread > 0 && (
                            <span className="px-1 rounded bg-[#FF2A85] text-white text-[9px]">
                              {unread}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div ref={dmScrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
                    {activeDmThread.length === 0 ? (
                      <div className="text-center py-8 text-xs text-slate-400">
                        Encrypted direct channel with {activeDmFriend?.callsign}.
                      </div>
                    ) : (
                      activeDmThread.map((dm) => {
                        const isMe =
                          dm.fromPlayerId === socialState.playerId ||
                          dm.fromCallsign.toLowerCase() === effectivePlayerName.toLowerCase();
                        return (
                          <div
                            key={dm.id}
                            className={`rounded-md p-2.5 text-xs max-w-[85%] ${
                              isMe
                                ? 'ml-auto bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-white'
                                : 'mr-auto bg-[#13182E] border border-white/10 text-slate-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-0.5 text-[10px]">
                              <span className="font-black text-[#00F0FF]">{dm.fromCallsign}</span>
                              <span className="font-mono text-slate-400">
                                {new Date(dm.timestamp).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                                {isMe && dm.read ? ' · READ' : ''}
                              </span>
                            </div>
                            <p className="break-words whitespace-pre-wrap">{dm.text}</p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitDirectMessage();
                    }}
                    className="p-2.5 bg-[#12182C] border-t border-white/10 flex items-center gap-2 shrink-0"
                  >
                    <input
                      type="text"
                      value={dmInput}
                      onChange={(e) => setDmInput(e.target.value)}
                      maxLength={280}
                      placeholder={
                        activeDmFriend
                          ? `Message @${activeDmFriend.callsign}...`
                          : 'Select a friend...'
                      }
                      className="flex-1 min-h-[40px] px-3 py-2 rounded bg-[#090C18] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F0FF]"
                    />
                    <button
                      type="submit"
                      disabled={!activeDmFriend || !dmInput.trim()}
                      className="min-h-[40px] px-3.5 rounded bg-[#FFD21F] hover:bg-[#ffe14d] disabled:opacity-40 text-slate-950 font-black text-xs uppercase cursor-pointer"
                    >
                      SEND
                    </button>
                  </form>
                </>
              )}
            </div>
          )}

          {/* TAB 4: SQUAD PARTY INVITES & ROOM INVITES */}
          {activeTab === 'invites' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {/* 8-Player Squad Party Invitations */}
              <div className="space-y-2">
                <div className="text-[10px] font-black text-[#FFD21F] uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  SQUAD PARTY INVITATIONS ({partySquadInvites.length})
                </div>
                {partySquadInvites.length === 0 ? (
                  <div className="rounded-md bg-[#12172A] border border-white/5 p-3.5 text-center text-xs text-slate-400">
                    No active 8-player squad party invitations.
                  </div>
                ) : (
                  partySquadInvites.map((inv) => (
                    <div
                      key={inv.inviteId}
                      className="rounded-md bg-[#151C33] border border-[#FFD21F]/50 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#FFD21F]">
                          PARTY INVITE · {inv.fromCallsign}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-cyan-950 text-[#00F0FF] font-mono text-[10px] font-bold">
                          {inv.memberCount}/{inv.maxSize} SQUAD
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        Mode: <span className="text-white font-bold">{inv.mode}</span> · Map:{' '}
                        <span className="text-white font-bold">{inv.mapPreference}</span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (sessionToken && networkClient) {
                              networkClient.respondPartySquadInvite(sessionToken, inv.inviteId, true);
                            }
                            setIsOpen(false);
                            onOpenPartyLobby?.();
                          }}
                          className="flex-1 min-h-[38px] rounded bg-[#FFD21F] hover:bg-[#ffe14d] text-slate-950 font-black text-xs uppercase cursor-pointer"
                        >
                          ACCEPT &amp; JOIN PARTY
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sessionToken &&
                            networkClient?.respondPartySquadInvite(sessionToken, inv.inviteId, false)
                          }
                          className="min-h-[38px] px-3 rounded bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs uppercase cursor-pointer"
                        >
                          DECLINE
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* 6-Digit Room Invitations */}
              <div className="space-y-2">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#00F0FF]" />
                  6-DIGIT ROOM INVITATIONS ({socialState.partyInvites.length})
                </div>
                {socialState.partyInvites.length === 0 ? (
                  <div className="rounded-md bg-[#12172A] border border-white/5 p-3.5 text-center text-xs text-slate-400">
                    No pending custom room invitations.
                  </div>
                ) : (
                  socialState.partyInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-md bg-[#13182E] border border-[#00F0FF]/40 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#00F0FF]">
                          ROOM INVITE · {inv.fromCallsign}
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
                          className="flex-1 min-h-[38px] rounded bg-[#00F0FF] hover:bg-[#4ff7ff] text-slate-950 font-black text-xs uppercase cursor-pointer"
                        >
                          ACCEPT &amp; JOIN ROOM
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sessionToken &&
                            networkClient?.respondPartyInvite(sessionToken, inv.id, false)
                          }
                          className="min-h-[38px] px-3 rounded bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs uppercase cursor-pointer"
                        >
                          DECLINE
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
