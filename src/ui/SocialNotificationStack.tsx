import React from 'react';
import { Bell, Check, Crown, MessageSquare, UserPlus, Users, X } from 'lucide-react';
import { SocialNotificationEvent } from '../../shared/protocol';

export interface SocialNotificationStackProps {
  notifications: SocialNotificationEvent[];
  onDismiss: (id: string) => void;
  onAcceptPartyInvite?: (inviteId: string) => void;
  onDeclinePartyInvite?: (inviteId: string) => void;
  onOpenPartyLobby?: () => void;
}

export const SocialNotificationStack: React.FC<SocialNotificationStackProps> = ({
  notifications,
  onDismiss,
  onAcceptPartyInvite,
  onDeclinePartyInvite,
  onOpenPartyLobby,
}) => {
  if (!notifications || notifications.length === 0) return null;

  return (
    <div
      data-testid="social-notification-stack"
      className="fixed top-[52px] lg:top-[64px] right-2 sm:right-4 z-50 w-[min(340px,calc(100vw-16px))] space-y-2 pointer-events-none"
    >
      {notifications.slice(0, 3).map((evt) => {
        const icon =
          evt.kind === 'party_invite' ? (
            <Users className="w-4 h-4 text-[#FFD21F]" />
          ) : evt.kind === 'party_leader_transferred' ? (
            <Crown className="w-4 h-4 text-[#FFD21F]" />
          ) : evt.kind === 'direct_message' ? (
            <MessageSquare className="w-4 h-4 text-[#00F0FF]" />
          ) : evt.kind === 'friend_request' || evt.kind === 'friend_accepted' ? (
            <UserPlus className="w-4 h-4 text-emerald-400" />
          ) : (
            <Bell className="w-4 h-4 text-[#00F0FF]" />
          );

        return (
          <div
            key={evt.id}
            className="pointer-events-auto rounded-md bg-[#0B1020] border border-[#00F0FF]/50 shadow-[0_12px_32px_rgba(0,0,0,0.85)] p-3 text-white space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <div className="mt-0.5 shrink-0">{icon}</div>
                <div className="min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-wider text-white truncate">
                    {evt.title}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug break-words mt-0.5">
                    {evt.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => onDismiss(evt.id)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {evt.kind === 'party_invite' && evt.inviteId && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onAcceptPartyInvite?.(evt.inviteId!);
                    onDismiss(evt.id);
                    onOpenPartyLobby?.();
                  }}
                  className="flex-1 min-h-[34px] rounded bg-[#FFD21F] hover:bg-[#ffe14d] text-slate-950 font-black text-[10px] uppercase flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  ACCEPT PARTY
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeclinePartyInvite?.(evt.inviteId!);
                    onDismiss(evt.id);
                  }}
                  className="min-h-[34px] px-3 rounded bg-white/5 hover:bg-white/15 text-slate-300 font-bold text-[10px] uppercase cursor-pointer"
                >
                  DECLINE
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
