import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Gem,
  Loader2,
  Search,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import {
  type OwnerDirectoryUserDto,
  type RecipientResolveResponse,
} from '../../shared/protocol';
import { apiUrl } from '../networking/apiConfig';

interface RecipientResolverProps {
  sessionToken: string;
  label?: string;
  placeholder?: string;
  selectedRecipient: OwnerDirectoryUserDto | null;
  onSelect: (recipient: OwnerDirectoryUserDto | null) => void;
  compact?: boolean;
}

const TIER_STYLES: Record<string, { label: string; cls: string }> = {
  owner: { label: 'L5 OWNER', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40' },
  creator: { label: 'L4 CREATOR', cls: 'bg-purple-500/20 text-purple-300 border-purple-400/40' },
  unlimited_wallet: {
    label: 'L3 UNLIMITED',
    cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
  },
  free_access: {
    label: 'L2 FREE ACCESS',
    cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  },
  standard: { label: 'L1 STANDARD', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/40' },
};

export const RecipientResolver: React.FC<RecipientResolverProps> = ({
  sessionToken,
  label = 'Direct Recipient Lookup (Username, Email, or Player ID)',
  placeholder = 'Type exact username, registered email, or op_... Player ID',
  selectedRecipient,
  onSelect,
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<OwnerDirectoryUserDto[]>([]);
  const [matchedBy, setMatchedBy] = useState<string | null>(null);

  const handleResolve = async () => {
    const cleaned = query.trim();
    if (!cleaned) {
      setErrorMsg('Enter a username, registered email, or Player ID.');
      setCandidates([]);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setCandidates([]);
    setMatchedBy(null);

    try {
      const res = await fetch(apiUrl('/api/developer/recipients/resolve'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ query: cleaned }),
      });
      const data = (await res.json()) as RecipientResolveResponse;
      if (data.ok && data.status === 'resolved' && data.recipient) {
        onSelect(data.recipient);
        setMatchedBy(data.matchedBy || 'exact');
        setCandidates([]);
        setErrorMsg(null);
      } else if (data.status === 'ambiguous' && Array.isArray(data.candidates)) {
        setCandidates(data.candidates);
        setErrorMsg(data.error || 'Multiple matching players found. Select the exact recipient.');
      } else {
        onSelect(null);
        setCandidates([]);
        setErrorMsg(data.error || `PLAYER NOT FOUND: "${cleaned}"`);
      }
    } catch {
      setErrorMsg('Backend lookup failed. Check server connection and retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleResolve();
    }
  };

  const tierInfo = selectedRecipient
    ? TIER_STYLES[selectedRecipient.tier] || TIER_STYLES.standard
    : null;

  return (
    <div className={`rounded-xl border border-slate-700/80 bg-slate-900/85 ${compact ? 'p-3' : 'p-4'} space-y-3`}>
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <UserCheck className="w-3.5 h-3.5 text-cyan-400" />
          {label}
        </label>
        {selectedRecipient && (
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setQuery('');
              setMatchedBy(null);
              setErrorMsg(null);
              setCandidates([]);
            }}
            className="text-[11px] font-semibold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            aria-label="Recipient lookup identifier"
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleResolve()}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          Resolve Recipient
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {candidates.length > 0 && (
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            Select Exact Recipient ({candidates.length} matches)
          </div>
          {candidates.map((c) => {
            const tStyle = TIER_STYLES[c.tier] || TIER_STYLES.standard;
            return (
              <button
                key={c.playerId}
                type="button"
                onClick={() => {
                  onSelect(c);
                  setQuery(c.username);
                  setCandidates([]);
                  setErrorMsg(null);
                  setMatchedBy('disambiguated');
                }}
                className="w-full text-left px-3 py-2 rounded-lg border border-slate-700/80 bg-slate-950/90 hover:border-cyan-400/60 hover:bg-slate-900 transition-colors flex flex-wrap items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <span>{c.username}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${tStyle.cls}`}>
                      {tStyle.label}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono truncate">
                    {c.playerId} · {c.email || 'Guest Account'}
                  </div>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-300 flex items-center gap-2">
                  <span className="text-amber-300">
                    {c.unlimitedCoins ? '∞' : c.coins.toLocaleString()} N
                  </span>
                  <span className="text-cyan-300">
                    {c.unlimitedDiamonds ? '∞' : c.diamonds.toLocaleString()} ♦
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selectedRecipient && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/25 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-black text-white flex flex-wrap items-center gap-2">
                  <span>{selectedRecipient.username}</span>
                  {tierInfo && (
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${tierInfo.cls}`}>
                      {tierInfo.label}
                    </span>
                  )}
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                      selectedRecipient.status === 'active'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {selectedRecipient.status}
                  </span>
                  {selectedRecipient.online && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      ONLINE
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-300 font-mono truncate">
                  ID: {selectedRecipient.playerId} ·{' '}
                  {selectedRecipient.accountType === 'guest'
                    ? 'Guest Account'
                    : selectedRecipient.email || 'Registered'}
                  {matchedBy ? ` · matched via ${matchedBy}` : ''}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-emerald-500/20 text-[11px]">
            <div className="bg-slate-950/70 rounded px-2.5 py-1.5">
              <div className="text-[9px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Coins className="w-3 h-3 text-amber-400" /> N-Coins
              </div>
              <div className="font-mono font-bold text-amber-300 tabular-nums">
                {selectedRecipient.unlimitedCoins
                  ? `∞ (${selectedRecipient.coins.toLocaleString()})`
                  : selectedRecipient.coins.toLocaleString()}
              </div>
            </div>
            <div className="bg-slate-950/70 rounded px-2.5 py-1.5">
              <div className="text-[9px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Gem className="w-3 h-3 text-cyan-400" /> Diamonds
              </div>
              <div className="font-mono font-bold text-cyan-300 tabular-nums">
                {selectedRecipient.unlimitedDiamonds
                  ? `∞ (${selectedRecipient.diamonds.toLocaleString()})`
                  : selectedRecipient.diamonds.toLocaleString()}
              </div>
            </div>
            <div className="bg-slate-950/70 rounded px-2.5 py-1.5">
              <div className="text-[9px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Shield className="w-3 h-3 text-purple-400" /> Inventory
              </div>
              <div className="font-mono font-bold text-purple-200 tabular-nums">
                {selectedRecipient.fullInventoryUnlock
                  ? `ALL (${selectedRecipient.inventoryCount})`
                  : `${selectedRecipient.inventoryCount} items`}
              </div>
            </div>
            <div className="bg-slate-950/70 rounded px-2.5 py-1.5">
              <div className="text-[9px] uppercase tracking-wider text-slate-400">Level / Type</div>
              <div className="font-mono font-bold text-slate-100 tabular-nums">
                LVL {selectedRecipient.level} · {selectedRecipient.accountType.toUpperCase()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
