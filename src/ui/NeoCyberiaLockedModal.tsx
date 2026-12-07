import React, { useEffect } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import { MAP_ACCESS_POLICY } from '../../shared/mapAccessPolicy';
import { AudioManager } from '../core/AudioManager';

export interface NeoCyberiaLockedModalProps {
  open: boolean;
  onClose: () => void;
}

export const NeoCyberiaLockedModal: React.FC<NeoCyberiaLockedModalProps> = ({
  open,
  onClose,
}) => {
  const policy = MAP_ACCESS_POLICY.cyberia_1999;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cyberia-locked-modal-title"
      data-testid="cyberia-under-construction-modal"
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          AudioManager.playUiClick();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-amber-400/45 bg-gradient-to-b from-[#0f162c] via-[#0b1020] to-[#080c17] shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Top Atmospheric Megacity Banner */}
        <div className="relative px-5 pt-5 pb-4 bg-gradient-to-br from-[#171235] via-[#0f2544] to-[#2c1230] border-b border-amber-400/25">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300">
                  UNDER CONSTRUCTION · PUBLIC PLAY LOCKED
                </div>
                <h2
                  id="cyberia-locked-modal-title"
                  className="font-display font-black text-xl text-white uppercase tracking-wide leading-tight mt-0.5"
                >
                  {policy.displayName}
                </h2>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close modal"
              data-testid="cyberia-modal-close-icon"
              onClick={() => {
                AudioManager.playUiClick();
                onClose();
              }}
              className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-700 bg-slate-900/80 hover:border-slate-500 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="font-display font-bold text-sm uppercase tracking-wider text-cyan-200">
              {policy.underConstructionHeadline}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {policy.underConstructionDescription}
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-3 space-y-1.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              ENVIRONMENT ENGINEERING SCOPE
            </div>
            <div className="font-mono text-[11px] text-slate-200 leading-relaxed">
              {(policy.underConstructionTags || []).join(' · ')}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-950/25 px-3 py-2.5 text-[11px] font-mono text-amber-200/90">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              Available live arenas today: <strong>Neon Foundry</strong>,{' '}
              <strong>Dustline Outpost</strong>, and <strong>Skyport Terminal</strong>.
            </span>
          </div>

          <button
            type="button"
            data-testid="cyberia-modal-dismiss-btn"
            onClick={() => {
              AudioManager.playUiClick();
              onClose();
            }}
            className="w-full min-h-[44px] rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-sm uppercase tracking-wider cursor-pointer transition-colors"
          >
            RETURN TO LIVE ARENAS
          </button>
        </div>
      </div>
    </div>
  );
};
