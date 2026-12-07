import React, { useEffect, useState } from 'react';
import { ServerWalletState } from '../../shared/protocol';
import { AudioManager } from '../core/AudioManager';
import { apiUrl } from '../networking/apiConfig';
import {
  PersonalizedGiftModal,
  type PersonalizedGiftViewModel,
} from './PersonalizedGiftModal';

export interface PublishedAnnouncement {
  announcementId: string;
  title: string;
  category: 'update' | 'patch_notes' | 'maintenance' | 'security' | 'event' | 'promo';
  summary: string;
  body: string;
  pinned: boolean;
  published: boolean;
  authorName: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PlayerPublicReport {
  reportId: string;
  reporterPlayerId: string;
  reporterUsername: string;
  reportedPlayerId?: string;
  reportedUsername?: string;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  publicResolutionNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

interface NewsAndReportModalProps {
  isOpen: boolean;
  initialTab?: 'news' | 'reports' | 'gifts' | 'account_security';
  sessionToken?: string;
  playerId?: string;
  username?: string;
  email?: string | null;
  emailVerified?: boolean;
  accountType?: 'registered' | 'guest' | 'owner';
  isOwner?: boolean;
  currentRoomId?: string | null;
  onClose: () => void;
  onOpenAccountGate: (
    mode: 'entry_choice' | 'login' | 'signup' | 'upgrade_guest' | 'verify_email'
  ) => void;
  onSignOut: () => void;
  onOpenDeveloperConsole?: () => void;
  onAnnouncementsSeen?: (latestId: string) => void;
  onGiftClaimed?: (gift: any, wallet?: ServerWalletState) => void;
}

export const NewsAndReportCenterModal: React.FC<NewsAndReportModalProps> = ({
  isOpen,
  initialTab = 'news',
  sessionToken = '',
  playerId = '',
  username = 'OPERATOR',
  email = null,
  emailVerified = false,
  accountType = 'guest',
  isOwner = false,
  currentRoomId = null,
  onClose,
  onOpenAccountGate,
  onSignOut,
  onOpenDeveloperConsole,
  onAnnouncementsSeen,
  onGiftClaimed,
}) => {
  const [tab, setTab] = useState<'news' | 'reports' | 'gifts' | 'account_security'>(initialTab);
  const [announcements, setAnnouncements] = useState<PublishedAnnouncement[]>([]);
  const [myReports, setMyReports] = useState<PlayerPublicReport[]>([]);
  const [pendingGifts, setPendingGifts] = useState<PersonalizedGiftViewModel[]>([]);
  const [allGifts, setAllGifts] = useState<PersonalizedGiftViewModel[]>([]);
  const [activeOpeningGift, setActiveOpeningGift] = useState<PersonalizedGiftViewModel | null>(null);
  const [myGiftRequests, setMyGiftRequests] = useState<any[]>([]);
  const [activeSessions, setActiveSessions] = useState<
    Array<{
      sessionId: string;
      deviceLabel: string;
      ipHint: string;
      createdAtMs: number;
      lastActiveAtMs: number;
      isCurrent: boolean;
    }>
  >([]);

  // Report submission form
  const [repCategory, setRepCategory] = useState('cheating');
  const [repTargetUser, setRepTargetUser] = useState('');
  const [repSubject, setRepSubject] = useState('');
  const [repDescription, setRepDescription] = useState('');
  const [repStatusMsg, setRepStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [repSubmitting, setRepSubmitting] = useState(false);

  // Gift Request submission form
  const [giftReqItem, setGiftReqItem] = useState('2,500 N-Coins + 150 Diamonds Starter Boost');
  const [giftReqReason, setGiftReqReason] = useState('');
  const [giftReqFeedback, setGiftReqFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [giftReqSubmitting, setGiftReqSubmitting] = useState(false);

  // Password change form
  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [secFeedback, setSecFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [exportedJsonPreview, setExportedJsonPreview] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setRepStatusMsg(null);
      setSecFeedback(null);
      setGiftReqFeedback(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/announcements')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.announcements)) {
          setAnnouncements(d.announcements);
          if (d.announcements.length > 0 && onAnnouncementsSeen) {
            onAnnouncementsSeen(d.announcements[0].announcementId);
          }
        }
      })
      .catch(() => {});

    if (sessionToken) {
      fetch(apiUrl('/api/reports/my'), {
        headers: { Authorization: `Bearer ${sessionToken}` },
      })
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d?.reports)) {
            setMyReports(d.reports);
          }
        })
        .catch(() => {});

      fetch(apiUrl('/api/gifts/pending'), {
        headers: { Authorization: `Bearer ${sessionToken}` },
      })
        .then((r) => r.json())
        .then((d) => {
          const pending = Array.isArray(d?.pendingGifts)
            ? d.pendingGifts
            : Array.isArray(d?.gifts)
            ? d.gifts
            : [];
          setPendingGifts(pending);
          if (Array.isArray(d?.allGifts)) {
            setAllGifts(d.allGifts);
          }
        })
        .catch(() => {});

      fetch(apiUrl('/api/gift-requests/my'), {
        headers: { Authorization: `Bearer ${sessionToken}` },
      })
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d?.requests)) {
            setMyGiftRequests(d.requests);
          }
        })
        .catch(() => {});

      fetch(apiUrl('/api/auth/sessions'), {
        headers: { Authorization: `Bearer ${sessionToken}` },
      })
        .then((r) => r.json())
        .then((d) => {
          if (Array.isArray(d?.sessions)) {
            setActiveSessions(d.sessions);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, sessionToken, tab]);

  if (!isOpen) return null;

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken || repSubmitting) return;
    setRepSubmitting(true);
    setRepStatusMsg(null);
    try {
      const resp = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          category: repCategory,
          reportedUsername: repTargetUser.trim() || undefined,
          subject: repSubject.trim(),
          description: repDescription.trim(),
          roomId: currentRoomId || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setRepStatusMsg({ ok: false, text: data.message || 'Could not submit report.' });
      } else {
        AudioManager.playUiConfirm();
        setRepStatusMsg({ ok: true, text: data.message });
        setRepSubject('');
        setRepDescription('');
        setRepTargetUser('');
        if (data.report) {
          setMyReports((prev) => [data.report, ...prev]);
        }
      }
    } catch {
      setRepStatusMsg({ ok: false, text: 'Network error while submitting report.' });
    } finally {
      setRepSubmitting(false);
    }
  };

  const handleSubmitGiftRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken || giftReqSubmitting) return;
    setGiftReqSubmitting(true);
    setGiftReqFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/gift-requests'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          requestedItemName: giftReqItem.trim(),
          requestedItemOrCurrency: giftReqItem.trim(),
          reason: giftReqReason.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setGiftReqFeedback({ ok: false, text: data.message || 'Could not submit gift request.' });
      } else {
        AudioManager.playUiConfirm();
        setGiftReqFeedback({ ok: true, text: data.message });
        setGiftReqReason('');
        if (data.request) {
          setMyGiftRequests((prev) => [data.request, ...prev]);
        }
      }
    } catch {
      setGiftReqFeedback({ ok: false, text: 'Network error submitting gift request.' });
    } finally {
      setGiftReqSubmitting(false);
    }
  };

  const handleClaimGift = async (giftId: string) => {
    if (!sessionToken) return;
    try {
      const resp = await fetch('/api/gifts/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ giftId }),
      });
      const data = await resp.json();
      if (data?.ok) {
        AudioManager.playUiConfirm();
        setPendingGifts((prev) => prev.filter((g) => g.giftId !== giftId));
        if (onGiftClaimed && data.gift) {
          onGiftClaimed(data.gift, data.wallet);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionToken) return;
    setSecFeedback(null);
    try {
      const resp = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ currentPassword: curPassword, newPassword }),
      });
      const data = await resp.json();
      setSecFeedback({ ok: Boolean(data.ok), text: data.message || 'Updated.' });
      if (data.ok) {
        setCurPassword('');
        setNewPassword('');
      }
    } catch {
      setSecFeedback({ ok: false, text: 'Network error.' });
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    if (!sessionToken) return;
    try {
      const resp = await fetch('/api/auth/sessions/revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ sessionId }),
      });
      const data = await resp.json();
      if (Array.isArray(data.sessions)) {
        setActiveSessions(data.sessions);
      }
    } catch {
      // ignore
    }
  };

  const handleExportAccountData = async () => {
    if (!sessionToken) return;
    try {
      const resp = await fetch('/api/auth/export', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const data = await resp.json();
      if (data?.ok && data.data) {
        setExportedJsonPreview(JSON.stringify(data.data, null, 2));
      }
    } catch {
      // ignore
    }
  };

  return (
    <div
      data-testid="news-and-report-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-sm pointer-events-auto select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[94dvh] bg-[#0b0e1a] border-2 border-cyan-400/50 rounded-[2px] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2 sm:py-3.5 bg-[#070912] border-b border-white/15 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar min-w-0">
            <button
              type="button"
              data-testid="center-tab-news"
              onClick={() => setTab('news')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-[2px] font-display font-bold text-[10px] sm:text-xs tracking-wider uppercase cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === 'news'
                  ? 'bg-cyan-500 text-[#05070e]'
                  : 'bg-[#12172a] text-slate-300 hover:text-white border border-white/15'
              }`}
            >
              NEWS &amp; UPDATES ({announcements.length})
            </button>
            <button
              type="button"
              data-testid="center-tab-reports"
              onClick={() => setTab('reports')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-[2px] font-display font-bold text-[10px] sm:text-xs tracking-wider uppercase cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === 'reports'
                  ? 'bg-cyan-500 text-[#05070e]'
                  : 'bg-[#12172a] text-slate-300 hover:text-white border border-white/15'
              }`}
            >
              REPORT &amp; SUPPORT ({myReports.length})
            </button>
            <button
              type="button"
              data-testid="center-tab-gifts"
              onClick={() => setTab('gifts')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-[2px] font-display font-bold text-[10px] sm:text-xs tracking-wider uppercase cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === 'gifts'
                  ? 'bg-[#FFD21F] text-[#05070e]'
                  : 'bg-[#12172a] text-[#FFD21F] hover:text-white border border-[#FFD21F]/40'
              }`}
            >
              GIFTS &amp; REQUESTS ({pendingGifts.length})
            </button>
            <button
              type="button"
              data-testid="center-tab-account"
              onClick={() => setTab('account_security')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-[2px] font-display font-bold text-[10px] sm:text-xs tracking-wider uppercase cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                tab === 'account_security'
                  ? 'bg-[#facc15] text-[#05070e]'
                  : 'bg-[#12172a] text-slate-300 hover:text-white border border-white/15'
              }`}
            >
              ACCOUNT &amp; SECURITY
            </button>
          </div>

          <button
            type="button"
            data-testid="close-news-report-modal-btn"
            onClick={onClose}
            className="px-2.5 sm:px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/20 text-[10px] sm:text-xs font-mono font-bold text-white rounded-[2px] cursor-pointer shrink-0"
          >
            CLOSE [X]
          </button>
        </div>

        {/* Body Content */}
        <div className="p-3 sm:p-5 overflow-y-auto space-y-4 sm:space-y-5 flex-1 min-h-0">
          {/* TAB 1: NEWS & UPDATES */}
          {tab === 'news' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-widest">
                    OFFICIAL COMMAND DISPATCHES
                  </div>
                  <h2 className="text-xl font-display font-bold text-white">
                    OPERATION ZERO — UPDATE &amp; NEWS FEED
                  </h2>
                </div>
              </div>

              {announcements.length === 0 ? (
                <div className="p-6 text-center text-xs font-mono text-slate-400 bg-[#101424] border border-white/10">
                  No announcements published yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {announcements.map((ann) => (
                    <div
                      key={ann.announcementId}
                      className={`p-4 rounded-[2px] border ${
                        ann.pinned
                          ? 'bg-[#141128] border-[#facc15]/60'
                          : 'bg-[#101424] border-white/15'
                      } space-y-2`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {ann.pinned && (
                            <span className="px-2 py-0.5 bg-[#facc15] text-[#05070e] text-[10px] font-mono font-black uppercase">
                              PINNED
                            </span>
                          )}
                          <span className="px-2 py-0.5 bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-[10px] font-mono uppercase">
                            {ann.category.replace('_', ' ')}
                          </span>
                          <h3 className="text-base font-display font-bold text-white">
                            {ann.title}
                          </h3>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          {new Date(ann.createdAtMs).toLocaleDateString()} · {ann.authorName}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-cyan-200">{ann.summary}</p>
                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                        {ann.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PLAYER REPORTS & SUPPORT */}
          {tab === 'reports' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Submit Report Form */}
              <form
                onSubmit={handleSubmitReport}
                className="p-4 bg-[#101424] border border-white/15 rounded-[2px] space-y-3.5"
              >
                <div>
                  <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-widest">
                    FAIR PLAY &amp; TECHNICAL SUPPORT
                  </div>
                  <h3 className="text-lg font-display font-bold text-white">
                    SUBMIT INCIDENT / SUPPORT REPORT
                  </h3>
                </div>

                {repStatusMsg && (
                  <div
                    className={`p-3 rounded-[2px] text-xs font-mono border ${
                      repStatusMsg.ok
                        ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                        : 'bg-rose-950/70 border-rose-400/60 text-rose-200'
                    }`}
                  >
                    {repStatusMsg.text}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-xs font-mono text-slate-300">CATEGORY</label>
                  <select
                    data-testid="report-category-select"
                    value={repCategory}
                    onChange={(e) => setRepCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#070912] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                  >
                    <option value="cheating">Cheating / Aimbot / Speedhack</option>
                    <option value="abusive_chat">Abusive Chat / Toxicity</option>
                    <option value="offensive_username">Offensive Callsign / Username</option>
                    <option value="exploit_bug">Map or Weapon Exploit / Bug</option>
                    <option value="harassment">Harassment / Griefing</option>
                    <option value="payment_issue">Marketplace / Currency / Redeem Issue</option>
                    <option value="account_problem">Account / Login / Sync Problem</option>
                    <option value="technical_crash">Performance / Crash / WebGL Issue</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-mono text-slate-300">
                    REPORTED CALLSIGN (OPTIONAL)
                  </label>
                  <input
                    data-testid="report-target-input"
                    type="text"
                    value={repTargetUser}
                    onChange={(e) => setRepTargetUser(e.target.value)}
                    placeholder="e.g. SuspectCallsign_01"
                    className="w-full px-3 py-2 bg-[#070912] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-mono text-slate-300">SUBJECT</label>
                  <input
                    data-testid="report-subject-input"
                    type="text"
                    required
                    maxLength={140}
                    value={repSubject}
                    onChange={(e) => setRepSubject(e.target.value)}
                    placeholder="Brief summary of the issue"
                    className="w-full px-3 py-2 bg-[#070912] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-mono text-slate-300">
                    DETAILED DESCRIPTION
                  </label>
                  <textarea
                    data-testid="report-description-input"
                    required
                    rows={4}
                    maxLength={1500}
                    value={repDescription}
                    onChange={(e) => setRepDescription(e.target.value)}
                    placeholder="Provide match details, room code, or steps to reproduce..."
                    className="w-full px-3 py-2 bg-[#070912] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                  />
                </div>

                <button
                  type="submit"
                  data-testid="report-submit-btn"
                  disabled={repSubmitting}
                  className="w-full py-2.5 bg-cyan-500 hover:bg-cyan-400 text-[#05070e] font-display font-black text-xs tracking-wider uppercase rounded-[2px] cursor-pointer"
                >
                  {repSubmitting ? 'TRANSMITTING...' : 'TRANSMIT REPORT TO COMMAND'}
                </button>
              </form>

              {/* My Submitted Reports Status List */}
              <div className="p-4 bg-[#101424] border border-white/15 rounded-[2px] space-y-3">
                <div>
                  <div className="text-[11px] font-mono text-slate-400 uppercase tracking-widest">
                    TICKET TRACKER
                  </div>
                  <h3 className="text-lg font-display font-bold text-white">
                    MY SUBMITTED REPORTS ({myReports.length})
                  </h3>
                </div>

                {myReports.length === 0 ? (
                  <div className="p-6 text-center text-xs font-mono text-slate-400 border border-white/10">
                    You have not submitted any reports yet.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {myReports.map((r) => (
                      <div
                        key={r.reportId}
                        className="p-3 bg-[#070912] border border-white/15 rounded-[2px] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-bold text-white">
                            {r.subject}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-[2px] ${
                              r.status === 'Resolved'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                : r.status === 'Rejected'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                            }`}
                          >
                            {r.status.toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          ID: {r.reportId} · Category: {r.category}
                          {r.reportedUsername ? ` · Target: ${r.reportedUsername}` : ''}
                        </div>
                        <p className="text-xs text-slate-300">{r.description}</p>
                        {r.publicResolutionNote && (
                          <div className="p-2 bg-cyan-950/50 border border-cyan-400/40 text-[11px] font-mono text-cyan-200">
                            COMMAND RESPONSE: {r.publicResolutionNote}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: PERSONALIZED GIFTS & REQUEST A GIFT */}
          {tab === 'gifts' && (
            <div className="space-y-5">
              {/* Pending Personalized Gifts Inbox */}
              <div className="p-4 bg-[#101424] border border-[#FFD21F]/50 rounded-[2px] space-y-3">
                <div>
                  <div className="text-[11px] font-mono text-[#FFD21F] uppercase tracking-widest">
                    PERSONALIZED GIFT INBOX
                  </div>
                  <h3 className="text-lg font-display font-bold text-white">
                    GIFTS FROM SUFIYAN &amp; CREATORS ({pendingGifts.length})
                  </h3>
                </div>

                {pendingGifts.length === 0 ? (
                  <div className="p-4 text-xs font-mono text-slate-400 bg-[#070912] border border-white/10">
                    No unclaimed personalized gifts right now. Submit a Gift Request below!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pendingGifts.map((g) => (
                      <div
                        key={g.giftId}
                        className="p-3.5 bg-[#070912] border border-[#FFD21F]/60 rounded-[2px] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-display font-bold text-[#FFD21F]">
                              {g.headline || g.title} · FROM{' '}
                              {g.senderDisplayName?.toUpperCase() || 'SUFIYAN'}
                            </span>
                            <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-500/20 border border-amber-400/40 text-amber-200 rounded-[2px]">
                              {g.status || 'PENDING'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-200">{g.message}</p>
                          <div className="text-xs font-mono text-cyan-300 tabular-nums">
                            Reward: +{(g.rewardCoins || 0).toLocaleString()} N-Coins · +
                            {(g.rewardDiamonds || 0).toLocaleString()} Diamonds
                            {g.rewardXp ? ` · +${g.rewardXp.toLocaleString()} XP` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`claim-gift-btn-${g.giftId}`}
                          onClick={() => setActiveOpeningGift(g)}
                          className="px-4 py-2 bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#05070e] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                        >
                          OPEN &amp; CLAIM GIFT
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {allGifts.filter((g) => g.claimed || g.status === 'EXPIRED').length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                      CLAIMED / PAST GIFT HISTORY
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {allGifts
                        .filter((g) => g.claimed || g.status === 'EXPIRED')
                        .map((g) => (
                          <div
                            key={g.giftId}
                            className="px-3 py-2 bg-[#070912]/70 border border-white/10 rounded-[2px] flex items-center justify-between gap-2 text-xs font-mono"
                          >
                            <span className="text-slate-300 truncate">
                              {g.headline || g.title} ({g.senderDisplayName})
                            </span>
                            <span
                              className={`px-1.5 py-0.5 text-[10px] uppercase rounded ${
                                g.status === 'EXPIRED'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              {g.status || 'CLAIMED'}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Request a Gift Form + History */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <form
                  onSubmit={handleSubmitGiftRequest}
                  className="p-4 bg-[#101424] border border-white/15 rounded-[2px] space-y-3"
                >
                  <div>
                    <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-widest">
                      DIRECT PLAYER SERVICE
                    </div>
                    <h3 className="text-base font-display font-bold text-white uppercase">
                      REQUEST A FREE GIFT FROM SUFIYAN
                    </h3>
                  </div>

                  {giftReqFeedback && (
                    <div
                      className={`p-3 rounded-[2px] text-xs font-mono border ${
                        giftReqFeedback.ok
                          ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                          : 'bg-rose-950/70 border-rose-400/60 text-rose-200'
                      }`}
                    >
                      {giftReqFeedback.text}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-xs font-mono text-slate-300">
                      REQUESTED REWARD / ITEM / CURRENCY
                    </label>
                    <input
                      data-testid="gift-request-item-input"
                      type="text"
                      required
                      value={giftReqItem}
                      onChange={(e) => setGiftReqItem(e.target.value)}
                      className="w-full px-3 py-2 bg-[#070912] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-mono text-slate-300">
                      PERSONAL NOTE TO SUFIYAN
                    </label>
                    <textarea
                      data-testid="gift-request-reason-input"
                      rows={3}
                      required
                      value={giftReqReason}
                      onChange={(e) => setGiftReqReason(e.target.value)}
                      placeholder="Share why you are requesting this reward..."
                      className="w-full px-3 py-2 bg-[#070912] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                    />
                  </div>

                  <button
                    type="submit"
                    data-testid="gift-request-submit-btn"
                    disabled={giftReqSubmitting}
                    className="w-full py-2.5 bg-cyan-500 hover:bg-cyan-400 text-[#05070e] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    {giftReqSubmitting ? 'SENDING REQUEST...' : 'SUBMIT GIFT REQUEST'}
                  </button>
                </form>

                <div className="p-4 bg-[#101424] border border-white/15 rounded-[2px] space-y-3">
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    MY GIFT REQUESTS ({myGiftRequests.length})
                  </h3>
                  {myGiftRequests.length === 0 ? (
                    <div className="p-4 text-xs font-mono text-slate-400 border border-white/10">
                      No gift requests submitted yet.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {myGiftRequests.map((req) => (
                        <div
                          key={req.requestId}
                          className="p-3 bg-[#070912] border border-white/15 rounded-[2px] space-y-1 text-xs font-mono"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-white font-bold">
                              {req.requestedItemName || req.requestedItemOrCurrency}
                            </span>
                            <span className="text-cyan-300 uppercase">{req.status}</span>
                          </div>
                          <div className="text-slate-400">{req.reason}</div>
                          {(req.ownerResponseNote || req.ownerNote) && (
                            <div className="text-[#FFD21F]">
                              Sufiyan Note: {req.ownerResponseNote || req.ownerNote}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeOpeningGift && sessionToken && (
            <PersonalizedGiftModal
              gift={activeOpeningGift}
              sessionToken={sessionToken}
              onClaimed={({ gift, wallet }) => {
                setPendingGifts((prev) =>
                  prev.filter((item) => item.giftId !== gift.giftId)
                );
                setAllGifts((prev) =>
                  prev.map((item) =>
                    item.giftId === gift.giftId
                      ? { ...item, claimed: true, status: 'CLAIMED' }
                      : item
                  )
                );
                if (onGiftClaimed) {
                  onGiftClaimed(gift, wallet as ServerWalletState | undefined);
                }
              }}
              onClose={() => setActiveOpeningGift(null)}
            />
          )}

          {/* TAB 3: ACCOUNT & SECURITY */}
          {tab === 'account_security' && (
            <div className="space-y-5">
              {/* Account Overview Banner */}
              <div className="p-4 bg-[#11162a] border border-cyan-500/40 rounded-[2px] flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-display font-bold text-white">{username}</span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded-[2px] ${
                        isOwner
                          ? 'bg-[#facc15] text-[#05070e]'
                          : accountType === 'guest'
                          ? 'bg-slate-700 text-slate-200'
                          : 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                      }`}
                    >
                      {isOwner
                        ? 'OWNER · DEVELOPER CLEARANCE'
                        : accountType === 'guest'
                        ? 'TEMPORARY GUEST ACCOUNT'
                        : 'REGISTERED CLOUD ACCOUNT'}
                    </span>
                    {accountType !== 'guest' && (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded-[2px] ${
                          emailVerified
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                        }`}
                      >
                        {emailVerified ? 'EMAIL VERIFIED ✓' : 'UNVERIFIED EMAIL'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono text-slate-400">
                    Player ID: <span className="text-slate-200">{playerId}</span>
                    {email ? ` · Email: ${email}` : ' · No email linked yet'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {accountType === 'guest' && (
                    <button
                      type="button"
                      data-testid="upgrade-guest-account-btn"
                      onClick={() => {
                        onClose();
                        onOpenAccountGate('upgrade_guest');
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#05070e] font-display font-black text-xs tracking-wider uppercase rounded-[2px] cursor-pointer"
                    >
                      UPGRADE GUEST ACCOUNT (KEEP ALL XP &amp; ITEMS)
                    </button>
                  )}

                  {accountType !== 'guest' && !emailVerified && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAccountGate('verify_email');
                      }}
                      className="px-3.5 py-2 bg-cyan-500 text-[#05070e] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                    >
                      VERIFY EMAIL NOW
                    </button>
                  )}

                  {isOwner && onOpenDeveloperConsole && (
                    <button
                      type="button"
                      data-testid="open-developer-console-from-security-btn"
                      onClick={() => {
                        onClose();
                        onOpenDeveloperConsole();
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-cyan-400 to-emerald-400 text-[#05070e] font-display font-black text-xs tracking-wider uppercase rounded-[2px] cursor-pointer"
                    >
                      OPEN DEVELOPER COMMAND CENTER (/developer)
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="switch-or-signout-btn"
                    onClick={onSignOut}
                    className="px-3.5 py-2 bg-rose-900/70 hover:bg-rose-800 border border-rose-500/60 text-white font-display font-bold text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    SIGN OUT / SWITCH ACCOUNT
                  </button>
                </div>
              </div>

              {secFeedback && (
                <div
                  className={`p-3 rounded-[2px] text-xs font-mono border ${
                    secFeedback.ok
                      ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                      : 'bg-rose-950/70 border-rose-400/60 text-rose-200'
                  }`}
                >
                  {secFeedback.text}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Password Update */}
                <form
                  onSubmit={handleChangePassword}
                  className="p-4 bg-[#101424] border border-white/15 rounded-[2px] space-y-3"
                >
                  <h3 className="text-sm font-display font-bold text-white uppercase">
                    CHANGE OPERATOR PASSWORD
                  </h3>
                  {accountType === 'guest' ? (
                    <p className="text-xs text-slate-400">
                      Upgrade your Guest session to a Registered Account first to enable password
                      protection.
                    </p>
                  ) : (
                    <>
                      <input
                        type="password"
                        required
                        value={curPassword}
                        onChange={(e) => setCurPassword(e.target.value)}
                        placeholder="Current Password"
                        className="w-full px-3 py-2 bg-[#070912] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New Password (8+ chars, letters + numbers)"
                        className="w-full px-3 py-2 bg-[#070912] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#05070e] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                      >
                        UPDATE PASSWORD
                      </button>
                    </>
                  )}
                </form>

                {/* Active Device Sessions */}
                <div className="p-4 bg-[#101424] border border-white/15 rounded-[2px] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-display font-bold text-white uppercase">
                      ACTIVE DEVICE SESSIONS ({activeSessions.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleExportAccountData}
                      className="text-[11px] font-mono text-cyan-400 hover:underline cursor-pointer"
                    >
                      EXPORT ACCOUNT JSON
                    </button>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {activeSessions.map((s) => (
                      <div
                        key={s.sessionId}
                        className="p-2.5 bg-[#070912] border border-white/10 rounded-[2px] flex items-center justify-between text-xs font-mono"
                      >
                        <div>
                          <div className="text-white font-bold">
                            {s.deviceLabel}{' '}
                            {s.isCurrent && (
                              <span className="text-emerald-400 text-[10px]">(THIS DEVICE)</span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            IP: {s.ipHint} · Active:{' '}
                            {new Date(s.lastActiveAtMs).toLocaleTimeString()}
                          </div>
                        </div>
                        {!s.isCurrent && (
                          <button
                            type="button"
                            onClick={() => handleRevokeSession(s.sessionId)}
                            className="px-2.5 py-1 bg-rose-900/60 hover:bg-rose-800 text-rose-200 text-[10px] rounded-[2px] cursor-pointer"
                          >
                            REVOKE
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {exportedJsonPreview && (
                <div className="p-3 bg-[#070912] border border-cyan-500/40 rounded-[2px] space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-cyan-300">
                    <span>EXPORTED OPERATOR ACCOUNT DATA (JSON)</span>
                    <button
                      type="button"
                      onClick={() => setExportedJsonPreview(null)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      [CLOSE PREVIEW]
                    </button>
                  </div>
                  <pre className="text-[10px] font-mono text-slate-300 max-h-40 overflow-auto">
                    {exportedJsonPreview}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
