import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useResponsivePresentation } from './ResponsivePresentationEngine';

export interface FullscreenCinematicOverlayProps {
  open: boolean;
  testId?: string;
  ariaLabel: string;
  accentHex?: string;
  zIndexClass?: string;
  topBar?: React.ReactNode;
  bottomBar?: React.ReactNode;
  children: React.ReactNode;
  onPrimaryConfirm?: () => void;
  onDismiss?: () => void;
  reducedMotion?: boolean;
  showFullscreenToggle?: boolean;
  className?: string;
}

/**
 * Full-Viewport Cinematic Overlay Shell (`100vw × 100dvh`).
 *
 * Guarantees:
 * - True full-screen presentation across desktop, tablet, mobile portrait, and mobile landscape
 *   without requiring device rotation or clipping inside boxed cards.
 * - Safe-area inset compliance (`env(safe-area-inset-*)`).
 * - Strict pointer & touch isolation so gameplay controls beneath cannot receive pass-through taps.
 * - Keyboard (Enter / Escape) + connected Gamepad (A/Cross & B/Circle) support.
 * - Optional user-gesture Fullscreen API toggle with graceful fallback in restricted iframes / iOS Safari.
 */
export const FullscreenCinematicOverlay: React.FC<FullscreenCinematicOverlayProps> = ({
  open,
  testId,
  ariaLabel,
  accentHex = '#f59e0b',
  zIndexClass = 'z-[160]',
  topBar,
  bottomBar,
  children,
  onPrimaryConfirm,
  onDismiss,
  reducedMotion = false,
  showFullscreenToggle = true,
  className = '',
}) => {
  const metrics = useResponsivePresentation(reducedMotion);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const confirmRef = useRef(onPrimaryConfirm);
  const dismissRef = useRef(onDismiss);
  confirmRef.current = onPrimaryConfirm;
  dismissRef.current = onDismiss;

  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);

  const canUseFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.fullscreenEnabled) &&
    typeof HTMLElement !== 'undefined';

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    onFsChange();
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [open]);

  const toggleNativeFullscreen = useCallback(async () => {
    try {
      if (typeof document === 'undefined') return;
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (rootRef.current?.requestFullscreen) {
        await rootRef.current.requestFullscreen();
      } else if (document.documentElement?.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Graceful fallback when iframe or iOS blocks native Fullscreen API
    }
  }, []);

  // Lock body scroll while active
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Keyboard + Gamepad navigation while active
  useEffect(() => {
    if (!open) return;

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
        if (target && target.tagName === 'BUTTON') return;
        e.preventDefault();
        e.stopPropagation();
        confirmRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);

    let rafId = 0;
    let prevConfirmHeld = true;
    let prevDismissHeld = true;
    const pollGamepad = () => {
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
      rafId = window.requestAnimationFrame(pollGamepad);
    };

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(pollGamepad);
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [open]);

  if (!open) return null;

  const stopPassThrough = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const overlayNode = (
    <div
      ref={rootRef}
      data-testid={testId}
      data-fullscreen-cinematic="true"
      data-layout-mode={metrics.layoutMode}
      data-orientation={metrics.orientation}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onPointerDown={stopPassThrough}
      onTouchStart={stopPassThrough}
      onMouseDown={stopPassThrough}
      className={`fixed inset-0 ${zIndexClass} w-screen flex flex-col bg-[#03060f] text-white select-none overflow-hidden ${className}`}
      style={{
        height: 'var(--oz-vh, 100dvh)',
        maxHeight: '100dvh',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
        touchAction: 'manipulation',
      }}
    >
      {/* Full-viewport atmospheric backdrop glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at 50% 42%, ${accentHex}2a 0%, rgba(6,11,24,0.85) 55%, #03060f 100%)`,
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.22) 1px, transparent 1px)',
          backgroundSize: '42px 42px',
        }}
      />

      {/* Top Navigation / Status Bar */}
      {(topBar || (showFullscreenToggle && canUseFullscreen)) && (
        <div className="relative z-20 shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2 sm:py-2.5 bg-[#050914]/94 border-b border-white/10">
          <div className="flex-1 min-w-0">{topBar}</div>
          {showFullscreenToggle && canUseFullscreen && (
            <button
              type="button"
              onClick={() => void toggleNativeFullscreen()}
              title={isNativeFullscreen ? 'Exit browser fullscreen' : 'Enter browser fullscreen'}
              aria-label={isNativeFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="p-2 rounded-[3px] bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              {isNativeFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      )}

      {/* Main Full-Viewport Stage */}
      <div className="relative z-10 flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden">
        {children}
      </div>

      {/* Pinned Safe-Area Bottom Action Bar */}
      {bottomBar && (
        <div
          className="relative z-20 shrink-0 px-3 sm:px-5 py-2.5 sm:py-3 bg-[#050914]/96 border-t border-white/10"
          data-testid={testId ? `${testId}-footer` : undefined}
        >
          {bottomBar}
        </div>
      )}
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(overlayNode, document.body);
  }
  return overlayNode;
};
