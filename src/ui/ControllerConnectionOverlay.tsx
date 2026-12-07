import React, { useEffect, useRef, useState } from 'react';
import { AudioManager } from '../core/AudioManager';
import {
  GamepadConnectionWatcher,
  type GamepadConnectionEvent,
} from '../input/InputManager';
import { ControllerDiagramSvg } from './ControllerDiagrams';
import { useResponsivePresentation } from './ResponsivePresentationEngine';

export interface ControllerConnectionOverlayProps {
  reducedMotion?: boolean;
  onControllerDisconnected?: () => void;
  onControllerConnected?: (event: GamepadConnectionEvent) => void;
}

const DISPLAY_DURATION_MS = 2700;

/**
 * Non-blocking 2.7-second controller connection & disconnection banner.
 * Uses authentic model-specific SVG diagrams and adapts cleanly to mobile & desktop safe-areas
 * without pausing or obscuring active gameplay.
 */
export const ControllerConnectionOverlay: React.FC<ControllerConnectionOverlayProps> = ({
  reducedMotion = false,
  onControllerDisconnected,
  onControllerConnected,
}) => {
  const metrics = useResponsivePresentation(reducedMotion);
  const [activeEvent, setActiveEvent] = useState<GamepadConnectionEvent | null>(null);
  const [exiting, setExiting] = useState(false);
  const timerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const onDisconnectRef = useRef(onControllerDisconnected);
  const onConnectRef = useRef(onControllerConnected);
  onDisconnectRef.current = onControllerDisconnected;
  onConnectRef.current = onControllerConnected;

  useEffect(() => {
    const clearTimers = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };

    const unsub = GamepadConnectionWatcher.subscribe((ev) => {
      clearTimers();
      setExiting(false);
      setActiveEvent(ev);

      if (ev.type === 'connected') {
        AudioManager.playControllerConnect();
        onConnectRef.current?.(ev);
      } else {
        AudioManager.playControllerDisconnect();
        onDisconnectRef.current?.();
      }

      timerRef.current = window.setTimeout(() => {
        setExiting(true);
        exitTimerRef.current = window.setTimeout(() => {
          setActiveEvent(null);
          setExiting(false);
        }, 240);
      }, DISPLAY_DURATION_MS);
    });

    return () => {
      unsub();
      clearTimers();
    };
  }, []);

  if (!activeEvent) return null;

  const isConnected = activeEvent.type === 'connected';
  const isCompact = metrics.isCompactLandscape || metrics.isCompactPortrait;

  return (
    <div
      data-testid="controller-connection-overlay"
      data-event-type={activeEvent.type}
      data-controller-family={activeEvent.identity.family}
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[170] pointer-events-none flex justify-center"
      style={{
        paddingTop: `max(${isCompact ? 8 : 16}px, env(safe-area-inset-top, 0px))`,
        paddingLeft: `max(12px, env(safe-area-inset-left, 0px))`,
        paddingRight: `max(12px, env(safe-area-inset-right, 0px))`,
      }}
    >
      <div
        className={`pointer-events-auto relative w-full max-w-md rounded-xl border backdrop-blur-md shadow-2xl overflow-hidden ${
          metrics.reducedMotion ? '' : 'transition-all duration-200'
        } ${
          exiting ? 'opacity-0 -translate-y-2 scale-[0.98]' : 'opacity-100 translate-y-0 scale-100'
        } ${
          isConnected
            ? 'border-cyan-400/60 bg-slate-950/92 shadow-cyan-500/20'
            : 'border-rose-500/60 bg-slate-950/92 shadow-rose-500/20'
        }`}
      >
        <div className={`flex items-center gap-3 ${isCompact ? 'px-3 py-2' : 'px-4 py-3'}`}>
          <div className="w-14 shrink-0 flex items-center justify-center">
            <ControllerDiagramSvg family={activeEvent.identity.family} compact />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`inline-block w-2 h-2 rounded-full shrink-0 ${
                  isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                }`}
              />
              <span
                className={`font-mono text-[10px] font-bold uppercase tracking-widest ${
                  isConnected ? 'text-cyan-300' : 'text-rose-300'
                }`}
              >
                {isConnected ? 'CONTROLLER CONNECTED' : 'CONTROLLER DISCONNECTED'}
              </span>
              <span className="ml-auto px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[9px] text-slate-300 shrink-0">
                PAD {activeEvent.index + 1}
              </span>
            </div>

            <div className="flex items-center gap-1.5 mt-0.5">
              <div
                data-testid="controller-connection-name"
                className="font-display font-bold text-xs sm:text-sm text-white truncate"
              >
                {activeEvent.identity.displayName}
              </div>
              {isConnected && activeEvent.identity.modelProfileSource === 'user_confirmed' && (
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 font-mono text-[8px] font-bold text-cyan-300 shrink-0">
                  USER-CONFIRMED
                </span>
              )}
            </div>

            <div className="font-mono text-[10px] text-slate-400 truncate">
              {isConnected
                ? `${activeEvent.capability.hapticSummary} · ${activeEvent.identity.shortLabel} PROMPTS ACTIVE`
                : 'Controller inputs cleared · Keyboard / Touch controls restored'}
            </div>
          </div>

          <button
            type="button"
            aria-label="Dismiss controller notification"
            onClick={() => setActiveEvent(null)}
            className="min-w-[32px] min-h-[32px] rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-400 hover:text-white font-mono text-[10px] cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Visual Progress Accent Bar */}
        <div className="h-0.5 w-full bg-slate-900">
          <div
            className={`h-full ${
              isConnected
                ? 'bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-300'
                : 'bg-gradient-to-r from-rose-500 to-amber-400'
            }`}
            style={{ width: '100%' }}
          />
        </div>
      </div>
    </div>
  );
};
