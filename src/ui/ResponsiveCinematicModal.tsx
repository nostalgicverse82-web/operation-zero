import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  useResponsivePresentation,
  type PresentationMetrics,
} from './ResponsivePresentationEngine';

export interface ResponsiveCinematicModalProps {
  /** Accent border & glow tone */
  accent?: 'amber' | 'cyan' | 'emerald' | 'rose' | 'violet';
  /** Test ID applied to the outer modal container */
  testId?: string;
  /** Accessible dialog label */
  ariaLabel: string;
  /** z-index utility class (default z-[140]) */
  zIndexClass?: string;
  /** Optional compact top badge/header row */
  header?: React.ReactNode;
  /** Hero/visual column (left pane in compact landscape, top block in portrait/desktop) */
  hero?: React.ReactNode;
  /** Primary scrollable content body (right pane in compact landscape, middle block in portrait/desktop) */
  body: React.ReactNode;
  /** Pinned action bar (always visible without scrolling in EVERY orientation) */
  footer: React.ReactNode;
  /** Triggered on keyboard Enter/Space or connected Gamepad A/Cross press */
  onPrimaryConfirm?: () => void;
  /** Triggered on Escape or connected Gamepad B/Circle press when allowed */
  onDismiss?: () => void;
  /** Optional reduced motion preference from SettingsManager */
  reducedMotion?: boolean;
  /** Optional class override for the card surface */
  cardClassName?: string;
  /** Expand modal to full-viewport 100dvh presentation (default true) */
  fullViewport?: boolean;
  /** Optional render prop exposing live presentation metrics */
  onMetricsChange?: (metrics: PresentationMetrics) => void;
}

const ACCENT_RING: Record<NonNullable<ResponsiveCinematicModalProps['accent']>, string> = {
  amber: 'border-amber-400/55 shadow-[0_0_52px_rgba(245,158,11,0.22)]',
  cyan: 'border-cyan-400/55 shadow-[0_0_52px_rgba(6,182,212,0.22)]',
  emerald: 'border-emerald-400/55 shadow-[0_0_52px_rgba(16,185,129,0.22)]',
  rose: 'border-rose-400/55 shadow-[0_0_52px_rgba(244,63,94,0.22)]',
  violet: 'border-violet-400/55 shadow-[0_0_52px_rgba(139,92,246,0.24)]',
};

/**
 * Universal orientation-adaptive cinematic modal shell.
 *
 * Guarantees that:
 * 1. The modal strictly fits inside `100dvh` minus safe-area insets on every phone, tablet, and desktop.
 * 2. On compact mobile landscape (e.g. 800x360, 844x390, 915x412), it uses a side-by-side two-column
 *    split so the visual/headline sits on the left while scrollable details + the pinned action bar
 *    sit on the right — the primary CTA ("Thank You" / "Continue") is ALWAYS visible and tappable
 *    without scrolling or rotating the device.
 * 3. Touch/pointer events are isolated so gameplay controls behind the modal cannot receive pass-through taps.
 * 4. Keyboard (Enter) and connected Gamepad (A/Cross & B/Circle) confirmation work cleanly.
 */
export const ResponsiveCinematicModal: React.FC<ResponsiveCinematicModalProps> = ({
  accent = 'amber',
  testId,
  ariaLabel,
  zIndexClass = 'z-[140]',
  header,
  hero,
  body,
  footer,
  onPrimaryConfirm,
  onDismiss,
  reducedMotion,
  cardClassName = '',
  fullViewport = true,
  onMetricsChange,
}) => {
  const metrics = useResponsivePresentation(reducedMotion);
  const confirmRef = useRef(onPrimaryConfirm);
  const dismissRef = useRef(onDismiss);
  confirmRef.current = onPrimaryConfirm;
  dismissRef.current = onDismiss;

  useEffect(() => {
    onMetricsChange?.(metrics);
  }, [metrics, onMetricsChange]);

  // Keyboard + Gamepad A/Cross & B/Circle support while modal is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Escape' && dismissRef.current) {
        e.preventDefault();
        e.stopPropagation();
        dismissRef.current();
      } else if (e.key === 'Enter' && confirmRef.current) {
        // Avoid double-triggering if user focused a button and pressed Enter natively
        if (target && target.tagName === 'BUTTON') return;
        e.preventDefault();
        e.stopPropagation();
        confirmRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);

    // Lightweight Gamepad edge-triggered confirm/dismiss watcher (respects initial held state)
    let rafId = 0;
    let prevConfirmHeld = true;
    let prevDismissHeld = true;
    const pollModalGamepad = () => {
      try {
        const pads =
          typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
            ? navigator.getGamepads()
            : [];
        let confirmHeld = false;
        let dismissHeld = false;
        for (const pad of pads) {
          if (!pad || !pad.connected) continue;
          if (pad.buttons[0]?.pressed) confirmHeld = true;
          if (pad.buttons[1]?.pressed) dismissHeld = true;
        }
        if (confirmHeld && !prevConfirmHeld && confirmRef.current) {
          confirmRef.current();
        } else if (dismissHeld && !prevDismissHeld && dismissRef.current) {
          dismissRef.current();
        }
        prevConfirmHeld = confirmHeld;
        prevDismissHeld = dismissHeld;
      } catch {
        // Ignore restricted gamepad contexts
      }
      rafId = window.requestAnimationFrame(pollModalGamepad);
    };
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(pollModalGamepad);
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const stopPassThrough = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const useTwoColumnLandscape = metrics.isCompactLandscape && Boolean(hero);

  const modalNode = (
    <div
      data-testid={testId}
      data-fullscreen-cinematic={fullViewport ? 'true' : undefined}
      data-layout-mode={metrics.layoutMode}
      data-orientation={metrics.orientation}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onPointerDown={stopPassThrough}
      onTouchStart={stopPassThrough}
      onMouseDown={stopPassThrough}
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-slate-950/95 backdrop-blur-md select-none overflow-hidden`}
      style={{
        height: 'var(--oz-vh, 100dvh)',
        maxHeight: '100dvh',
        paddingTop: fullViewport
          ? 'env(safe-area-inset-top, 0px)'
          : `max(${metrics.outerPadY}px, env(safe-area-inset-top, 0px))`,
        paddingBottom: fullViewport
          ? 'env(safe-area-inset-bottom, 0px)'
          : `max(${metrics.outerPadY}px, env(safe-area-inset-bottom, 0px))`,
        paddingLeft: fullViewport
          ? 'env(safe-area-inset-left, 0px)'
          : `max(${metrics.outerPadX}px, env(safe-area-inset-left, 0px))`,
        paddingRight: fullViewport
          ? 'env(safe-area-inset-right, 0px)'
          : `max(${metrics.outerPadX}px, env(safe-area-inset-right, 0px))`,
        touchAction: 'manipulation',
      }}
    >
      <div
        className={`relative w-full flex flex-col bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 overflow-hidden ${
          fullViewport
            ? 'h-full border-0 rounded-none'
            : `h-auto rounded-2xl border ${ACCENT_RING[accent]}`
        } ${metrics.reducedMotion ? '' : 'transition-all duration-200'} ${cardClassName}`}
        style={{
          maxWidth: fullViewport ? '100vw' : `${metrics.maxModalWidthPx}px`,
          maxHeight: '100%',
        }}
      >
        {/* Pinned Top Header */}
        {header && (
          <div className="shrink-0">{header}</div>
        )}

        {/* Adaptive Body Region */}
        {useTwoColumnLandscape ? (
          <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] overflow-hidden">
            {/* Left Showcase / Visual Pane */}
            <div className="min-h-0 overflow-y-auto overscroll-contain border-r border-slate-800/80 p-3 flex flex-col justify-center">
              {hero}
            </div>
            {/* Right Scrollable Details + Pinned Action Footer */}
            <div className="min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3">
                {body}
              </div>
              <div
                className="shrink-0 border-t border-slate-800/80 bg-slate-950/95 px-3 py-2"
                data-testid={testId ? `${testId}-footer` : undefined}
              >
                {footer}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${
                metrics.isCompactLandscape
                  ? 'p-3 space-y-2.5'
                  : metrics.isCompactPortrait
                  ? 'p-4 space-y-3'
                  : 'p-5 sm:p-6 space-y-4'
              }`}
            >
              {hero && <div>{hero}</div>}
              {body}
            </div>
            {/* Pinned Safe-Area Action Bar — NEVER scrolls out of viewport */}
            <div
              className={`shrink-0 border-t border-slate-800/85 bg-slate-950/95 ${
                metrics.isCompactLandscape ? 'px-3 py-2' : 'px-4 py-3 sm:px-6'
              }`}
              data-testid={testId ? `${testId}-footer` : undefined}
            >
              {footer}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
