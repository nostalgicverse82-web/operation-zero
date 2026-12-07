import React, { useEffect, useRef, useState } from 'react';
import {
  AutoFireMode,
  DEFAULT_SETTINGS,
  detectTouchLayoutOverlaps,
  GameSettings,
  getActiveTouchLayout,
  TOUCH_LAYOUT_PRESETS,
  TouchAdsMode,
  TouchButtonPosition,
  TouchControlId,
  TouchLayoutMap,
  TouchPresetId,
} from '../core/SettingsManager';
import { SharedTouchInput } from '../input/InputManager';
import {
  claimControlPointer,
  computeResponsiveTouchGeometry,
  createInitialPointerOwnership,
  MobileViewportMetrics,
  PointerOwnershipState,
  readLiveViewportMetrics,
  releaseControlPointer,
  releasePointerAcrossAllControls,
  subscribeMobileViewport,
} from '../mobile/MobileViewportManager';

export const TOUCH_CONTROL_LABELS: Record<TouchControlId, { label: string; short: string; category: 'action' | 'zone' | 'hud' }> = {
  fire: { label: 'Primary Fire Button', short: 'FIRE', category: 'action' },
  ads: { label: 'ADS / Scope Button', short: 'ADS', category: 'action' },
  jump: { label: 'Jump Button', short: 'JUMP', category: 'action' },
  slide: { label: 'Slide Button', short: 'SLIDE', category: 'action' },
  crouch: { label: 'Crouch Toggle Button', short: 'CROUCH', category: 'action' },
  reload: { label: 'Reload Button', short: 'RLD', category: 'action' },
  swap: { label: 'Swap Weapon Button', short: 'SWAP', category: 'action' },
  joystick: { label: 'Movement Joystick', short: 'MOVE', category: 'zone' },
  lookRegion: { label: 'Camera Look Touch Region', short: 'LOOK ZONE', category: 'zone' },
  weaponSlots: { label: 'Weapon Loadout Bar', short: 'WEAPONS', category: 'hud' },
  pause: { label: 'Pause / Menu Button', short: 'MENU', category: 'hud' },
  scoreboard: { label: 'Scoreboard Button', short: 'RANKS', category: 'hud' },
  vitality: { label: 'Health / Vitality Panel', short: 'HEALTH', category: 'hud' },
  ammo: { label: 'Ammunition Readout', short: 'AMMO', category: 'hud' },
};

export const PRESET_SLOT_META: Array<{ id: TouchPresetId; slotLabel: string; title: string }> = [
  { id: 'classic', slotLabel: 'PRESET 1', title: 'Classic Dual-Thumb' },
  { id: 'competitive', slotLabel: 'PRESET 2', title: 'Competitive Arc' },
  { id: 'claw', slotLabel: 'PRESET 3', title: 'Claw 3/4-Finger' },
  { id: 'custom', slotLabel: 'CUSTOM', title: 'Custom User Layout' },
];

interface PortraitOrientationGateProps {
  reducedMotion?: boolean;
  inActiveMatch?: boolean;
  statusMessage?: string | null;
  onEnterLandscape: () => void;
  onDismissFallback: () => void;
}

export const PortraitOrientationGate: React.FC<PortraitOrientationGateProps> = ({
  reducedMotion = false,
  inActiveMatch = false,
  statusMessage = null,
  onEnterLandscape,
  onDismissFallback,
}) => {
  return (
    <div
      data-testid="portrait-orientation-gate"
      data-touch-ui="true"
      className="fixed inset-0 z-[100] bg-[#060912]/96 backdrop-blur-xl flex flex-col items-center justify-between p-6 text-center select-none overflow-y-auto safe-area-pad"
      style={{ height: 'var(--oz-vh, 100dvh)' }}
    >
      {/* Top Tactical Header */}
      <div className="flex items-center gap-2.5 pt-2">
        <div className="w-2.5 h-2.5 rounded-[2px] bg-[#FFD21F] shadow-[0_0_12px_rgba(255,210,31,0.75)]" />
        <span className="font-display font-bold tracking-[0.22em] text-xs text-[#16DDF0] uppercase">
          OPERATION ZERO // LANDSCAPE COMBAT
        </span>
      </div>

      {/* Center Emblem + Phone Rotation Graphic + Instructions */}
      <div className="max-w-xs w-full my-auto py-4 flex flex-col items-center space-y-5">
        <div className="relative w-28 h-28 rounded-xl border border-[#16DDF0]/45 bg-[#0e1526]/90 shadow-[0_0_36px_rgba(22,221,240,0.16)] flex items-center justify-center">
          <svg
            className={`w-16 h-16 text-[#16DDF0] ${reducedMotion ? '' : 'animate-pulse'}`}
            viewBox="0 0 64 64"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
          >
            {/* Portrait Phone Outline rotating to Landscape */}
            <rect
              x="20"
              y="8"
              width="24"
              height="44"
              rx="4"
              stroke="currentColor"
              strokeOpacity="0.32"
              strokeDasharray="3 3"
            />
            <rect
              x="10"
              y="22"
              width="44"
              height="24"
              rx="4"
              stroke="currentColor"
              fill="rgba(22, 221, 240, 0.14)"
            />
            <circle cx="49" cy="34" r="1.5" fill="currentColor" />
            <path d="M44 12 C52 12 56 16 56 22" stroke="#FFD21F" strokeWidth="2.4" strokeLinecap="round" />
            <polyline points="52 20 56 23 59 19" stroke="#FFD21F" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div className="absolute -bottom-2.5 px-2.5 py-0.5 rounded-[2px] bg-[#FFD21F] text-[#090B14] font-mono font-bold text-[10px] tracking-widest uppercase">
            90° LANDSCAPE
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-display font-bold tracking-wider uppercase text-white leading-tight">
            ROTATE YOUR DEVICE TO LANDSCAPE
          </h1>
          {inActiveMatch ? (
            <p className="text-xs font-mono text-amber-200/95 leading-relaxed">
              Match state is safely preserved and touch input is paused. Turn your phone sideways to resume full-screen combat immediately.
            </p>
          ) : (
            <p className="text-xs font-mono text-slate-300 leading-relaxed">
              OPERATION ZERO plays in widescreen landscape for full visibility and ergonomic two-thumb combat controls.
            </p>
          )}
          {statusMessage && (
            <p
              data-testid="portrait-gate-status"
              className="text-[11px] font-mono text-cyan-200 bg-cyan-950/50 border border-cyan-500/35 rounded px-2.5 py-1.5 leading-snug"
            >
              {statusMessage}
            </p>
          )}
        </div>

        <div className="w-full space-y-2.5 pt-1">
          <button
            type="button"
            data-testid="enter-landscape-btn"
            onClick={onEnterLandscape}
            className="w-full py-3.5 px-5 rounded bg-gradient-to-r from-[#FFD21F] to-[#FFE055] hover:brightness-105 active:scale-[0.99] text-[#090B14] font-display font-black text-sm tracking-widest uppercase shadow-[0_0_24px_rgba(255,210,31,0.38)] transition cursor-pointer"
          >
            FULLSCREEN &amp; LANDSCAPE
          </button>

          <button
            type="button"
            data-testid="portrait-fallback-continue-btn"
            onClick={onDismissFallback}
            className="w-full py-2.5 px-4 rounded border border-slate-700/90 bg-slate-900/85 hover:bg-slate-800 text-slate-300 font-mono text-[11px] tracking-wider uppercase transition cursor-pointer"
          >
            Continue in Current View
          </button>
        </div>
      </div>

      {/* Footer Status */}
      <div className="text-[10px] font-mono text-slate-500 uppercase tracking-widest pb-1">
        AUTO-RESUMES ON ROTATION // SAFE INPUT LOCK ACTIVE
      </div>
    </div>
  );
};

interface TouchControlsOverlayProps {
  settings: GameSettings;
  visible: boolean;
  isReloading?: boolean;
  needsReload?: boolean;
  isAds?: boolean;
  weaponSwitchingLocked?: boolean;
  onRequestFullscreenLandscape?: () => void;
  onOpenHudEditor?: () => void;
  onSwapWeapon?: () => void;
  onReloadWeapon?: () => void;
}

export const TouchControlsOverlay: React.FC<TouchControlsOverlayProps> = ({
  settings,
  visible,
  isReloading = false,
  needsReload = false,
  isAds = false,
  weaponSwitchingLocked = false,
  onSwapWeapon,
  onReloadWeapon,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const joyKnobElemRef = useRef<HTMLDivElement | null>(null);
  const joyBaseElemRef = useRef<HTMLDivElement | null>(null);
  const joySprintBadgeRef = useRef<HTMLDivElement | null>(null);

  const ownershipRef = useRef<PointerOwnershipState>(createInitialPointerOwnership());
  const joyCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPrevRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const firePrevRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const lastSwapPressMsRef = useRef<number>(0);
  const lastReloadPressMsRef = useRef<number>(0);
  const lastCrouchPressMsRef = useRef<number>(0);

  const [viewport, setViewport] = useState<MobileViewportMetrics>(() =>
    readLiveViewportMetrics()
  );

  const [fireActiveVisual, setFireActiveVisual] = useState(false);
  const [adsActiveVisual, setAdsActiveVisual] = useState(false);
  const [jumpActiveVisual, setJumpActiveVisual] = useState(false);
  const [slideActiveVisual, setSlideActiveVisual] = useState(false);
  const [crouchActiveVisual, setCrouchActiveVisual] = useState(false);

  // Live reactive viewport tracking so orientation/fullscreen/resize updates controls immediately
  useEffect(() => {
    const unsub = subscribeMobileViewport(null, (metrics) => {
      setViewport((prev) =>
        prev.width === metrics.width &&
        prev.height === metrics.height &&
        prev.safeArea.top === metrics.safeArea.top &&
        prev.safeArea.right === metrics.safeArea.right &&
        prev.safeArea.bottom === metrics.safeArea.bottom &&
        prev.safeArea.left === metrics.safeArea.left
          ? prev
          : metrics
      );
    });
    return unsub;
  }, []);

  // Non-passive touchmove guard while active gameplay touch controls are visible
  // so Android/iOS browsers never scroll, pull-to-refresh, or rubber-band during combat
  useEffect(() => {
    const el = overlayRef.current;
    if (!visible || !el) return;
    const preventScroll = (ev: TouchEvent) => {
      if (ev.cancelable) {
        ev.preventDefault();
      }
    };
    el.addEventListener('touchmove', preventScroll, { passive: false });
    return () => {
      el.removeEventListener('touchmove', preventScroll);
    };
  }, [visible]);

  useEffect(() => {
    const resetVisuals = () => {
      ownershipRef.current = createInitialPointerOwnership();
      if (joyKnobElemRef.current) {
        joyKnobElemRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
      }
      if (joyBaseElemRef.current) {
        joyBaseElemRef.current.style.borderColor = 'rgba(22, 221, 240, 0.65)';
      }
      if (joySprintBadgeRef.current) {
        joySprintBadgeRef.current.style.opacity = '0';
      }
      setFireActiveVisual(false);
      setAdsActiveVisual(false);
      setJumpActiveVisual(false);
      setSlideActiveVisual(false);
      setCrouchActiveVisual(false);
    };
    const unsub = SharedTouchInput.registerResetListener(resetVisuals);

    // Global zero-finger safety sweep: if all fingers leave the screen or browser loses focus,
    // immediately release any stuck joystick, fire, jump, slide, or look pointer so buttons never auto-run.
    const handleGlobalTouchEndOrCancel = (ev: TouchEvent) => {
      if (ev.touches.length === 0) {
        ownershipRef.current = createInitialPointerOwnership();
        SharedTouchInput.moveForward = 0;
        SharedTouchInput.moveRight = 0;
        SharedTouchInput.sprint = false;
        SharedTouchInput.fireHeld = false;
        SharedTouchInput.jumpHeld = false;
        if (!SharedTouchInput.crouchToggled) {
          SharedTouchInput.slideHeld = false;
        }
        if (settings.touch.adsMode === 'hold') {
          SharedTouchInput.adsHeld = false;
          setAdsActiveVisual(false);
        }
        if (joyKnobElemRef.current) {
          joyKnobElemRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
        }
        if (joySprintBadgeRef.current) {
          joySprintBadgeRef.current.style.opacity = '0';
        }
        setFireActiveVisual(false);
        setJumpActiveVisual(false);
        setSlideActiveVisual(false);
      }
    };

    const handleGlobalPointerCancel = (ev: PointerEvent) => {
      const { next, releasedControls } = releasePointerAcrossAllControls(
        ownershipRef.current,
        ev.pointerId
      );
      if (releasedControls.length === 0) return;
      ownershipRef.current = next;
      for (const ctrl of releasedControls) {
        if (ctrl === 'joystickPointerId') {
          SharedTouchInput.moveForward = 0;
          SharedTouchInput.moveRight = 0;
          SharedTouchInput.sprint = false;
          if (joyKnobElemRef.current) {
            joyKnobElemRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
          }
          if (joySprintBadgeRef.current) {
            joySprintBadgeRef.current.style.opacity = '0';
          }
        } else if (ctrl === 'firePointerId') {
          SharedTouchInput.fireHeld = false;
          setFireActiveVisual(false);
        } else if (ctrl === 'adsPointerId' && settings.touch.adsMode === 'hold') {
          SharedTouchInput.adsHeld = false;
          setAdsActiveVisual(false);
        } else if (ctrl === 'jumpPointerId') {
          SharedTouchInput.jumpHeld = false;
          setJumpActiveVisual(false);
        } else if (ctrl === 'slidePointerId') {
          if (!SharedTouchInput.crouchToggled) {
            SharedTouchInput.slideHeld = false;
          }
          setSlideActiveVisual(false);
        }
      }
    };

    const handleWindowBlurOrVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        SharedTouchInput.clearAll();
      }
    };
    const handleWindowBlur = () => {
      SharedTouchInput.clearAll();
    };

    window.addEventListener('touchend', handleGlobalTouchEndOrCancel, { passive: true });
    window.addEventListener('touchcancel', handleGlobalTouchEndOrCancel, { passive: true });
    window.addEventListener('pointercancel', handleGlobalPointerCancel, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleWindowBlurOrVisibility);

    return () => {
      unsub();
      window.removeEventListener('touchend', handleGlobalTouchEndOrCancel);
      window.removeEventListener('touchcancel', handleGlobalTouchEndOrCancel);
      window.removeEventListener('pointercancel', handleGlobalPointerCancel);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleWindowBlurOrVisibility);
    };
  }, [settings.touch.adsMode]);

  if (!visible) return null;

  const tc = settings.touch;
  const layout = getActiveTouchLayout(tc);
  const isLeftHanded = tc.leftHanded;

  const visibleButtonIds: TouchControlId[] = weaponSwitchingLocked
    ? ['fire', 'ads', 'jump', 'slide', 'crouch', 'reload']
    : ['fire', 'ads', 'jump', 'slide', 'crouch', 'reload', 'swap'];

  // Scale button overrides by user buttonScale cleanly inside the pure responsive solver
  const scaledLayout: TouchLayoutMap = { ...layout };
  for (const id of visibleButtonIds) {
    if (scaledLayout[id]) {
      scaledLayout[id] = {
        ...scaledLayout[id],
        scale: (scaledLayout[id].scale || 1) * (tc.buttonScale || 1),
      };
    }
  }

  const geometry = computeResponsiveTouchGeometry(scaledLayout, viewport, {
    joystickBaseSize: tc.joystickSize,
    leftHanded: isLeftHanded,
    visibleButtonIds,
  });

  const effectiveJoySize = geometry.joystick.diameter;
  const maxRadius = Math.max(28, effectiveJoySize * 0.43);
  const deadzone = Math.max(0.02, Math.min(0.35, tc.joystickDeadzone ?? 0.1));

  const setKnobTransform = (x: number, y: number, isSprinting: boolean) => {
    if (joyKnobElemRef.current) {
      joyKnobElemRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0px)`;
    }
    if (joyBaseElemRef.current) {
      joyBaseElemRef.current.style.borderColor = isSprinting
        ? 'rgba(255, 210, 31, 0.95)'
        : 'rgba(22, 221, 240, 0.65)';
    }
    if (joySprintBadgeRef.current) {
      joySprintBadgeRef.current.style.opacity = isSprinting ? '1' : '0';
    }
  };

  const releaseJoystick = (pointerId?: number) => {
    if (pointerId !== undefined) {
      const { next, released } = releaseControlPointer(
        ownershipRef.current,
        'joystickPointerId',
        pointerId
      );
      if (!released) return;
      ownershipRef.current = next;
    } else {
      ownershipRef.current = { ...ownershipRef.current, joystickPointerId: null };
    }
    setKnobTransform(0, 0, false);
    SharedTouchInput.moveForward = 0;
    SharedTouchInput.moveRight = 0;
    SharedTouchInput.sprint = false;
  };

  const updateJoystickVector = (clientX: number, clientY: number) => {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
    const dx = clientX - joyCenterRef.current.x;
    const dy = clientY - joyCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const nx = dist > 1e-3 ? dx / dist : 0;
    const ny = dist > 1e-3 ? dy / dist : 0;

    const rawMag = clamped / maxRadius;
    if (rawMag < deadzone) {
      setKnobTransform(0, 0, false);
      SharedTouchInput.moveForward = 0;
      SharedTouchInput.moveRight = 0;
      SharedTouchInput.sprint = false;
    } else {
      const normMag = Math.min(1, (rawMag - deadzone) / Math.max(0.1, 1 - deadzone));
      const sprinting = rawMag > 0.82 && -ny > 0.35;
      setKnobTransform(nx * clamped, ny * clamped, sprinting);
      SharedTouchInput.moveRight = nx * normMag;
      SharedTouchInput.moveForward = -ny * normMag;
      SharedTouchInput.sprint = sprinting;
      if (sprinting && SharedTouchInput.crouchToggled) {
        SharedTouchInput.crouchToggled = false;
        setCrouchActiveVisual(false);
      }
    }
  };

  const handleJoystickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const { next, accepted } = claimControlPointer(
      ownershipRef.current,
      'joystickPointerId',
      e.pointerId
    );
    if (!accepted) return;
    ownershipRef.current = next;
    e.stopPropagation();
    SharedTouchInput.markTouchActivity();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointerId
    }
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenterRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoystickVector(e.clientX, e.clientY);
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== ownershipRef.current.joystickPointerId) return;
    e.stopPropagation();
    SharedTouchInput.markTouchActivity();
    updateJoystickVector(e.clientX, e.clientY);
  };

  const handleJoystickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== ownershipRef.current.joystickPointerId) return;
    e.stopPropagation();
    releaseJoystick(e.pointerId);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const { next, accepted } = claimControlPointer(
      ownershipRef.current,
      'lookPointerId',
      e.pointerId
    );
    if (!accepted) return;
    ownershipRef.current = next;
    e.stopPropagation();
    SharedTouchInput.markTouchActivity();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture error
    }
    lookPrevRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== ownershipRef.current.lookPointerId) return;
    e.stopPropagation();
    SharedTouchInput.markTouchActivity();
    const rawDx = e.clientX - lookPrevRef.current.x;
    const rawDy = e.clientY - lookPrevRef.current.y;
    lookPrevRef.current = { x: e.clientX, y: e.clientY };
    // Clamp per-event delta to prevent multi-touch finger index swaps from snapping camera yaw/pitch
    const dx = Math.max(-48, Math.min(48, Number.isFinite(rawDx) ? rawDx : 0));
    const dy = Math.max(-48, Math.min(48, Number.isFinite(rawDy) ? rawDy : 0));
    SharedTouchInput.lookDeltaX += dx;
    SharedTouchInput.lookDeltaY += dy;
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const { next, released } = releaseControlPointer(
      ownershipRef.current,
      'lookPointerId',
      e.pointerId
    );
    if (!released) return;
    ownershipRef.current = next;
    e.stopPropagation();
  };

  const getResolvedBtnStyle = (id: TouchControlId): React.CSSProperties | null => {
    const circle = geometry.buttons[id];
    if (!circle) return null;
    const elemOpacity = circle.opacity * tc.buttonOpacity;
    return {
      left: `${circle.cx}px`,
      top: `${circle.cy}px`,
      width: `${circle.diameter}px`,
      height: `${circle.diameter}px`,
      opacity: Math.max(0.2, Math.min(1, elemOpacity)),
      transform: 'translate(-50%, -50%)',
      touchAction: 'none',
    };
  };

  const lookZone = layout.lookRegion;
  const lookX = isLeftHanded ? 100 - lookZone.xPct : lookZone.xPct;
  const lookW = Math.max(46, Math.min(82, (lookZone.widthPct ?? 56) * (lookZone.scale ?? 1)));
  const lookH = Math.max(52, Math.min(92, (lookZone.heightPct ?? 86) * (lookZone.scale ?? 1)));

  const joyPos = layout.joystick;
  const joyOpacity =
    joyPos.opacity !== undefined ? joyPos.opacity * tc.buttonOpacity : tc.buttonOpacity;

  const effectiveAdsVisual =
    isAds || adsActiveVisual || SharedTouchInput.adsToggled || SharedTouchInput.adsHeld;

  const fireStyle = getResolvedBtnStyle('fire');
  const adsStyle = getResolvedBtnStyle('ads');
  const jumpStyle = getResolvedBtnStyle('jump');
  const slideStyle = getResolvedBtnStyle('slide');
  const crouchStyle = getResolvedBtnStyle('crouch');
  const reloadStyle = getResolvedBtnStyle('reload');
  const swapStyle = getResolvedBtnStyle('swap');

  return (
    <div
      ref={overlayRef}
      data-testid="touch-controls-overlay"
      data-touch-ui="true"
      className="fixed inset-0 z-30 pointer-events-none select-none overflow-hidden"
      style={{ touchAction: 'none' }}
    >
      {/* Dedicated Camera Look & Aim Touch Region (Generous open right-side aim surface) */}
      <div
        aria-label="Touch Look Area"
        data-testid="touch-look-zone"
        data-touch-ui="true"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        onLostPointerCapture={handleLookUp}
        className="fixed pointer-events-auto"
        style={{
          left: `${lookX}%`,
          top: `${Math.max(52, lookZone.yPct)}%`,
          width: `${lookW}%`,
          height: `${lookH}%`,
          transform: 'translate(-50%, -50%)',
          touchAction: 'none',
        }}
      />

      {/* Virtual Movement Joystick (Left-thumb safe-area anchored, responsive diameter) */}
      {!joyPos.hidden && (
        <div
          ref={joyBaseElemRef}
          aria-label="Touch Movement Joystick"
          data-testid="touch-joystick"
          data-touch-ui="true"
          onPointerDown={handleJoystickDown}
          onPointerMove={handleJoystickMove}
          onPointerUp={handleJoystickUp}
          onPointerCancel={(e) => releaseJoystick(e.pointerId)}
          onLostPointerCapture={(e) => releaseJoystick(e.pointerId)}
          className="fixed pointer-events-auto rounded-full border-2 border-[#16DDF0]/65 bg-[#090B14]/65 backdrop-blur-xs flex items-center justify-center shadow-[0_0_20px_rgba(22,221,240,0.18)]"
          style={{
            left: `${geometry.joystick.cx}px`,
            top: `${geometry.joystick.cy}px`,
            width: `${effectiveJoySize}px`,
            height: `${effectiveJoySize}px`,
            opacity: Math.max(0.2, Math.min(1, joyOpacity)),
            transform: 'translate(-50%, -50%)',
            touchAction: 'none',
          }}
        >
          {/* Subtle cardinal direction ticks + inner ring */}
          <div className="absolute inset-3 rounded-full border border-[#16DDF0]/25 pointer-events-none" />
          <div className="absolute top-1.5 w-1.5 h-1.5 rounded-full bg-[#FFD21F]/90 pointer-events-none" />
          <div className="absolute bottom-1.5 w-1 h-1 rounded-full bg-[#16DDF0]/45 pointer-events-none" />
          <div className="absolute left-1.5 w-1 h-1 rounded-full bg-[#16DDF0]/45 pointer-events-none" />
          <div className="absolute right-1.5 w-1 h-1 rounded-full bg-[#16DDF0]/45 pointer-events-none" />

          {/* Sprint Indicator Badge above Joystick */}
          <div
            ref={joySprintBadgeRef}
            className="absolute -top-5 px-2 py-0.5 rounded-[2px] bg-[#FFD21F] text-[#090B14] font-mono font-bold text-[8px] tracking-wider uppercase pointer-events-none transition-opacity duration-100"
            style={{ opacity: 0 }}
          >
            SPRINT
          </div>

          {/* Thumb Knob with MOVE Label */}
          <div
            ref={joyKnobElemRef}
            className="rounded-full bg-gradient-to-b from-[#16DDF0]/35 to-[#090B14]/92 border-2 border-[#FFD21F] shadow-[0_0_14px_rgba(255,210,31,0.5)] pointer-events-none flex items-center justify-center"
            style={{
              width: `${geometry.joystick.knobDiameter}px`,
              height: `${geometry.joystick.knobDiameter}px`,
              transform: 'translate3d(0px, 0px, 0px)',
              willChange: 'transform',
            }}
          >
            <span className="font-display font-bold text-[9px] tracking-wider text-white">
              MOVE
            </span>
          </div>
        </div>
      )}

      {/* PRIMARY FIRE BUTTON (Supports Tap, Hold Continuous Fire, AND Simultaneous Drag-to-Aim) */}
      {fireStyle && (
        <button
          type="button"
          aria-label="Touch Fire"
          data-testid="touch-fire-btn"
          data-touch-ui="true"
          style={fireStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            const { next, accepted } = claimControlPointer(
              ownershipRef.current,
              'firePointerId',
              e.pointerId
            );
            if (!accepted) return;
            ownershipRef.current = next;
            SharedTouchInput.markTouchActivity();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic pointer capture error
            }
            firePrevRef.current = { x: e.clientX, y: e.clientY };
            SharedTouchInput.fireHeld = true;
            SharedTouchInput.fireJustPressed = true;
            setFireActiveVisual(true);
          }}
          onPointerMove={(e) => {
            if (e.pointerId !== ownershipRef.current.firePointerId) return;
            e.stopPropagation();
            SharedTouchInput.markTouchActivity();
            const rawDx = e.clientX - firePrevRef.current.x;
            const rawDy = e.clientY - firePrevRef.current.y;
            firePrevRef.current = { x: e.clientX, y: e.clientY };
            const dx = Math.max(-48, Math.min(48, Number.isFinite(rawDx) ? rawDx : 0));
            const dy = Math.max(-48, Math.min(48, Number.isFinite(rawDy) ? rawDy : 0));
            SharedTouchInput.lookDeltaX += dx;
            SharedTouchInput.lookDeltaY += dy;
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'firePointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            SharedTouchInput.fireHeld = false;
            setFireActiveVisual(false);
          }}
          onPointerCancel={(e) => {
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'firePointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            SharedTouchInput.fireHeld = false;
            setFireActiveVisual(false);
          }}
          onLostPointerCapture={(e) => {
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'firePointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            SharedTouchInput.fireHeld = false;
            setFireActiveVisual(false);
          }}
          className={`fixed pointer-events-auto rounded-full border-2 flex flex-col items-center justify-center shadow-lg transition-transform duration-75 ${
            fireActiveVisual
              ? 'bg-gradient-to-b from-[#FFD21F] to-amber-500 border-white scale-95 shadow-[0_0_24px_rgba(255,210,31,0.9)] text-[#090B14]'
              : 'bg-[#090B14]/82 border-[#FFD21F] shadow-[0_0_16px_rgba(255,210,31,0.38)] text-[#FFD21F]'
          }`}
        >
          <div className="w-4 h-4 rounded-full border-2 border-current flex items-center justify-center mb-0.5 pointer-events-none">
            <div className="w-1.5 h-1.5 rounded-full bg-current" />
          </div>
          <span className="font-display font-black text-[10px] tracking-wider leading-none pointer-events-none">
            FIRE
          </span>
        </button>
      )}

      {/* ADS (AIM DOWN SIGHTS) BUTTON (Strict pointer ownership; Toggle or Hold mode) */}
      {adsStyle && (
        <button
          type="button"
          aria-label="Touch ADS"
          data-testid="touch-ads-btn"
          data-touch-ui="true"
          style={adsStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            const { next, accepted } = claimControlPointer(
              ownershipRef.current,
              'adsPointerId',
              e.pointerId
            );
            if (!accepted) return;
            ownershipRef.current = next;
            SharedTouchInput.markTouchActivity();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
            if (tc.adsMode === 'hold') {
              SharedTouchInput.adsHeld = true;
              setAdsActiveVisual(true);
            } else {
              SharedTouchInput.adsToggled = !SharedTouchInput.adsToggled;
              setAdsActiveVisual(SharedTouchInput.adsToggled);
            }
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'adsPointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            if (tc.adsMode === 'hold') {
              SharedTouchInput.adsHeld = false;
              setAdsActiveVisual(false);
            }
          }}
          onPointerCancel={(e) => {
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'adsPointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            if (tc.adsMode === 'hold') {
              SharedTouchInput.adsHeld = false;
              setAdsActiveVisual(false);
            }
          }}
          onLostPointerCapture={(e) => {
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'adsPointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            if (tc.adsMode === 'hold') {
              SharedTouchInput.adsHeld = false;
              setAdsActiveVisual(false);
            }
          }}
          className={`fixed pointer-events-auto rounded-full border-2 font-mono font-bold text-[10px] flex flex-col items-center justify-center shadow-md transition-transform duration-75 active:scale-95 ${
            effectiveAdsVisual
              ? 'bg-[#16DDF0] text-[#090B14] border-white shadow-[0_0_16px_rgba(22,221,240,0.8)]'
              : 'bg-[#090B14]/82 text-[#16DDF0] border-[#16DDF0]/70'
          }`}
        >
          <svg
            className="w-3.5 h-3.5 mb-0.5 pointer-events-none"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <circle cx="8" cy="8" r="5" />
            <line x1="8" y1="1" x2="8" y2="4" />
            <line x1="8" y1="12" x2="8" y2="15" />
            <line x1="1" y1="8" x2="4" y2="8" />
            <line x1="12" y1="8" x2="15" y2="8" />
          </svg>
          <span className="text-[9px] leading-none tracking-wider pointer-events-none">ADS</span>
        </button>
      )}

      {/* JUMP BUTTON (Strict pointer ownership) */}
      {jumpStyle && (
        <button
          type="button"
          aria-label="Touch Jump"
          data-testid="touch-jump-btn"
          data-touch-ui="true"
          style={jumpStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            const { next, accepted } = claimControlPointer(
              ownershipRef.current,
              'jumpPointerId',
              e.pointerId
            );
            if (!accepted) return;
            ownershipRef.current = next;
            SharedTouchInput.markTouchActivity();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
            SharedTouchInput.jumpHeld = true;
            SharedTouchInput.jumpJustPressed = true;
            setJumpActiveVisual(true);
            if (SharedTouchInput.crouchToggled) {
              SharedTouchInput.crouchToggled = false;
              setCrouchActiveVisual(false);
            }
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'jumpPointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            SharedTouchInput.jumpHeld = false;
            setJumpActiveVisual(false);
          }}
          onPointerCancel={(e) => {
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'jumpPointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            SharedTouchInput.jumpHeld = false;
            setJumpActiveVisual(false);
          }}
          onLostPointerCapture={(e) => {
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'jumpPointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            SharedTouchInput.jumpHeld = false;
            setJumpActiveVisual(false);
          }}
          className={`fixed pointer-events-auto rounded-full border-2 font-mono font-bold text-[9px] flex flex-col items-center justify-center shadow-md transition-transform duration-75 ${
            jumpActiveVisual
              ? 'bg-[#FFD21F] text-[#090B14] border-white scale-95'
              : 'bg-[#090B14]/82 border-white/45 text-white'
          }`}
        >
          <span
            className={`text-[10px] leading-none mb-0.5 pointer-events-none ${
              jumpActiveVisual ? 'text-[#090B14]' : 'text-[#FFD21F]'
            }`}
          >
            ▲
          </span>
          <span className="leading-none tracking-wider pointer-events-none">JUMP</span>
        </button>
      )}

      {/* SLIDE BUTTON (Dedicated momentum slide, strict pointer ownership) */}
      {slideStyle && (
        <button
          type="button"
          aria-label="Touch Slide"
          data-testid="touch-slide-btn"
          data-touch-ui="true"
          style={slideStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            const { next, accepted } = claimControlPointer(
              ownershipRef.current,
              'slidePointerId',
              e.pointerId
            );
            if (!accepted) return;
            ownershipRef.current = next;
            SharedTouchInput.markTouchActivity();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
            setSlideActiveVisual(true);
            const moveMag = Math.hypot(SharedTouchInput.moveForward, SharedTouchInput.moveRight);
            if (moveMag > 0.25) {
              SharedTouchInput.slideHeld = true;
              SharedTouchInput.slideJustPressed = true;
              SharedTouchInput.crouchToggled = false;
              setCrouchActiveVisual(false);
            } else {
              SharedTouchInput.crouchToggled = !SharedTouchInput.crouchToggled;
              SharedTouchInput.slideHeld = SharedTouchInput.crouchToggled;
              setCrouchActiveVisual(SharedTouchInput.crouchToggled);
            }
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'slidePointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            setSlideActiveVisual(false);
            if (!SharedTouchInput.crouchToggled) {
              SharedTouchInput.slideHeld = false;
            }
          }}
          onPointerCancel={(e) => {
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'slidePointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            setSlideActiveVisual(false);
            if (!SharedTouchInput.crouchToggled) {
              SharedTouchInput.slideHeld = false;
            }
          }}
          onLostPointerCapture={(e) => {
            const { next, released } = releaseControlPointer(
              ownershipRef.current,
              'slidePointerId',
              e.pointerId
            );
            if (!released) return;
            ownershipRef.current = next;
            setSlideActiveVisual(false);
            if (!SharedTouchInput.crouchToggled) {
              SharedTouchInput.slideHeld = false;
            }
          }}
          className={`fixed pointer-events-auto rounded-full border-2 font-mono font-bold text-[9px] flex flex-col items-center justify-center shadow-md transition-transform duration-75 ${
            slideActiveVisual
              ? 'bg-[#FFD21F] text-[#090B14] border-white scale-95'
              : 'bg-[#090B14]/82 text-amber-200 border-[#FFD21F]/65'
          }`}
        >
          <span className="text-[10px] leading-none mb-0.5 pointer-events-none">▼</span>
          <span className="leading-none tracking-wider pointer-events-none">SLIDE</span>
        </button>
      )}

      {/* DEDICATED CROUCH TOGGLE BUTTON (Debounced, zero duplicate touch+click triggers) */}
      {crouchStyle && (
        <button
          type="button"
          aria-label="Touch Crouch"
          data-testid="touch-crouch-btn"
          data-touch-ui="true"
          style={crouchStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            const now = performance.now();
            if (now - lastCrouchPressMsRef.current < 150) return;
            lastCrouchPressMsRef.current = now;
            SharedTouchInput.markTouchActivity();
            SharedTouchInput.crouchToggled = !SharedTouchInput.crouchToggled;
            SharedTouchInput.slideHeld = SharedTouchInput.crouchToggled;
            setCrouchActiveVisual(SharedTouchInput.crouchToggled);
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.detail !== 0) return;
            const now = performance.now();
            if (now - lastCrouchPressMsRef.current < 150) return;
            lastCrouchPressMsRef.current = now;
            SharedTouchInput.markTouchActivity();
            SharedTouchInput.crouchToggled = !SharedTouchInput.crouchToggled;
            SharedTouchInput.slideHeld = SharedTouchInput.crouchToggled;
            setCrouchActiveVisual(SharedTouchInput.crouchToggled);
          }}
          className={`fixed pointer-events-auto rounded-full border font-mono font-bold text-[9px] flex flex-col items-center justify-center shadow-md transition-transform duration-75 active:scale-95 cursor-pointer ${
            crouchActiveVisual
              ? 'bg-[#FFD21F] text-[#090B14] border-white shadow-[0_0_14px_rgba(255,210,31,0.75)]'
              : 'bg-[#090B14]/82 text-slate-200 border-white/35'
          }`}
        >
          <svg
            className="w-3 h-3 mb-0.5 pointer-events-none"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M3 3.5L6 6.5L9 3.5" />
            <path d="M2.5 9H9.5" />
          </svg>
          <span className="leading-none tracking-wider pointer-events-none">CRCH</span>
        </button>
      )}

      {/* RELOAD BUTTON (Debounced, highlights cleanly on low/empty magazine) */}
      {reloadStyle && (
        <button
          type="button"
          aria-label="Touch Reload"
          data-testid="touch-reload-btn"
          data-touch-ui="true"
          style={reloadStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            const now = performance.now();
            if (now - lastReloadPressMsRef.current < 150) return;
            lastReloadPressMsRef.current = now;
            SharedTouchInput.markTouchActivity();
            SharedTouchInput.reloadJustPressed = true;
            onReloadWeapon?.();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.detail !== 0) return;
            const now = performance.now();
            if (now - lastReloadPressMsRef.current < 150) return;
            lastReloadPressMsRef.current = now;
            SharedTouchInput.markTouchActivity();
            SharedTouchInput.reloadJustPressed = true;
            onReloadWeapon?.();
          }}
          className={`fixed pointer-events-auto rounded-full border font-mono font-bold text-[9px] flex flex-col items-center justify-center shadow-md transition-transform duration-75 active:scale-95 cursor-pointer ${
            isReloading
              ? 'bg-[#FFD21F] text-[#090B14] border-white'
              : needsReload
              ? 'bg-amber-500/25 border-[#FFD21F] text-[#FFD21F] shadow-[0_0_14px_rgba(255,210,31,0.5)]'
              : 'bg-[#090B14]/78 active:bg-[#FFD21F] active:text-[#090B14] border-white/30 text-slate-200'
          }`}
        >
          <svg
            className="w-3.5 h-3.5 mb-0.5 pointer-events-none"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M13 8a5 5 0 1 1-1.5-3.5" />
            <polyline points="13 2 13 5.5 9.5 5.5" />
          </svg>
          <span className="leading-none tracking-wider pointer-events-none">
            {isReloading ? 'RLD..' : 'RLD'}
          </span>
        </button>
      )}

      {/* SWAP WEAPON BUTTON (Cycles real loadout weapons; never bare hands) */}
      {swapStyle && (
        <button
          type="button"
          aria-label="Touch Swap Weapon"
          data-testid="touch-swap-btn"
          data-touch-ui="true"
          style={swapStyle}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            const now = performance.now();
            if (now - lastSwapPressMsRef.current < 150) return;
            lastSwapPressMsRef.current = now;
            SharedTouchInput.markTouchActivity();
            if (onSwapWeapon) {
              onSwapWeapon();
            } else {
              SharedTouchInput.swapJustPressed = true;
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.detail !== 0) return;
            const now = performance.now();
            if (now - lastSwapPressMsRef.current < 150) return;
            lastSwapPressMsRef.current = now;
            SharedTouchInput.markTouchActivity();
            if (onSwapWeapon) {
              onSwapWeapon();
            } else {
              SharedTouchInput.swapJustPressed = true;
            }
          }}
          className="fixed pointer-events-auto rounded-full bg-[#090B14]/82 active:bg-[#16DDF0] active:text-[#090B14] active:scale-95 border border-[#16DDF0]/60 text-[#16DDF0] font-mono font-bold text-[9px] flex flex-col items-center justify-center shadow-md transition-transform duration-75 cursor-pointer"
        >
          <svg
            className="w-3.5 h-3.5 mb-0.5 pointer-events-none"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M3 6h10l-2.5-2.5" />
            <path d="M13 10H3l2.5 2.5" />
          </svg>
          <span className="leading-none tracking-wider pointer-events-none">SWAP</span>
        </button>
      )}
    </div>
  );
};

interface CustomHudEditorModalProps {
  settings: GameSettings;
  onSaveSettings: (next: GameSettings) => void;
  onClose: () => void;
  onTestLayoutInRange?: (next: GameSettings) => void;
}

export const CustomHudEditorModal: React.FC<CustomHudEditorModalProps> = ({
  settings,
  onSaveSettings,
  onClose,
  onTestLayoutInRange,
}) => {
  const [draftTouch, setDraftTouch] = useState(() => structuredClone(settings.touch));
  const [selectedId, setSelectedId] = useState<TouchControlId>('fire');
  const [inspectorMinimized, setInspectorMinimized] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    id: TouchControlId;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origScale: number;
  } | null>(null);

  const activePresetId = draftTouch.preset;
  const activeLayout = getActiveTouchLayout(draftTouch);
  const selectedItem = activeLayout[selectedId] || activeLayout.fire;
  const overlaps = detectTouchLayoutOverlaps(activeLayout);

  const updateCurrentLayout = (
    updater: (prev: TouchLayoutMap) => TouchLayoutMap,
    targetPreset: TouchPresetId = activePresetId
  ) => {
    setDraftTouch((prev) => {
      const currentMap = getActiveTouchLayout({ ...prev, preset: targetPreset });
      const nextMap = updater(structuredClone(currentMap));
      const nextSaved: Record<TouchPresetId, TouchLayoutMap> = {
        classic: prev.savedPresets?.classic || structuredClone(TOUCH_LAYOUT_PRESETS.classic),
        competitive:
          prev.savedPresets?.competitive || structuredClone(TOUCH_LAYOUT_PRESETS.competitive),
        claw: prev.savedPresets?.claw || structuredClone(TOUCH_LAYOUT_PRESETS.claw),
        tactical: prev.savedPresets?.tactical || structuredClone(TOUCH_LAYOUT_PRESETS.tactical),
        ergonomic: prev.savedPresets?.ergonomic || structuredClone(TOUCH_LAYOUT_PRESETS.ergonomic),
        custom: prev.savedPresets?.custom || structuredClone(prev.customLayout),
        [targetPreset]: nextMap,
      };
      return {
        ...prev,
        preset: targetPreset,
        customLayout: targetPreset === 'custom' ? nextMap : prev.customLayout,
        savedPresets: nextSaved,
      };
    });
  };

  const updateControlProp = (id: TouchControlId, partial: Partial<TouchButtonPosition>) => {
    updateCurrentLayout((map) => {
      const rawX = partial.xPct ?? map[id].xPct;
      const rawY = partial.yPct ?? map[id].yPct;
      const snappedX = draftTouch.snapToGrid ? Math.round(rawX / 2) * 2 : Math.round(rawX * 10) / 10;
      const snappedY = draftTouch.snapToGrid ? Math.round(rawY / 2) * 2 : Math.round(rawY * 10) / 10;
      return {
        ...map,
        [id]: {
          ...map[id],
          ...partial,
          xPct: Math.max(5, Math.min(95, snappedX)),
          yPct: Math.max(6, Math.min(94, snappedY)),
          scale: Math.max(
            0.6,
            Math.min(1.6, Math.round((partial.scale ?? map[id].scale) * 100) / 100)
          ),
        },
      };
    });
  };

  const handleResetSelectedControl = () => {
    const defPresetMap = TOUCH_LAYOUT_PRESETS[activePresetId] || TOUCH_LAYOUT_PRESETS.classic;
    const defControl = structuredClone(defPresetMap[selectedId]);
    if (!defControl) return;
    updateCurrentLayout((map) => ({
      ...map,
      [selectedId]: defControl,
    }));
  };

  const handleElementPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    id: TouchControlId,
    mode: 'move' | 'resize' = 'move'
  ) => {
    e.stopPropagation();
    setSelectedId(id);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture error
    }
    const item = activeLayout[id];
    dragStateRef.current = {
      id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.xPct,
      origY: item.yPct,
      origScale: item.scale || 1.0,
    };
  };

  const handleElementPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !canvasRef.current) return;
    e.stopPropagation();
    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.mode === 'move') {
      const deltaXPct = ((draftTouch.leftHanded ? -dx : dx) / rect.width) * 100;
      const deltaYPct = (dy / rect.height) * 100;
      updateControlProp(drag.id, {
        xPct: drag.origX + deltaXPct,
        yPct: drag.origY + deltaYPct,
      });
    } else {
      const scaleDelta = (dx + dy) / 140;
      updateControlProp(drag.id, {
        scale: drag.origScale + scaleDelta,
      });
    }
  };

  const handleElementPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current) return;
    e.stopPropagation();
    dragStateRef.current = null;
  };

  const handleDuplicateToCustom = () => {
    const copy = structuredClone(activeLayout);
    setDraftTouch((prev) => ({
      ...prev,
      preset: 'custom',
      customLayout: copy,
      savedPresets: {
        classic: prev.savedPresets?.classic || structuredClone(TOUCH_LAYOUT_PRESETS.classic),
        competitive:
          prev.savedPresets?.competitive || structuredClone(TOUCH_LAYOUT_PRESETS.competitive),
        claw: prev.savedPresets?.claw || structuredClone(TOUCH_LAYOUT_PRESETS.claw),
        tactical: prev.savedPresets?.tactical || structuredClone(TOUCH_LAYOUT_PRESETS.tactical),
        ergonomic: prev.savedPresets?.ergonomic || structuredClone(TOUCH_LAYOUT_PRESETS.ergonomic),
        custom: copy,
      },
    }));
  };

  const handleResetCurrentPreset = () => {
    const def = structuredClone(TOUCH_LAYOUT_PRESETS[activePresetId]);
    updateCurrentLayout(() => def, activePresetId);
  };

  const handleRestoreAllDefaults = () => {
    setDraftTouch(structuredClone(DEFAULT_SETTINGS.touch));
  };

  const handleSaveAndApply = () => {
    const nextSettings: GameSettings = {
      ...settings,
      touch: draftTouch,
    };
    onSaveSettings(nextSettings);
    onClose();
  };

  const handleTestInRange = () => {
    const nextSettings: GameSettings = {
      ...settings,
      touch: draftTouch,
    };
    onSaveSettings(nextSettings);
    if (onTestLayoutInRange) {
      onTestLayoutInRange(nextSettings);
    } else {
      onClose();
    }
  };

  return (
    <div
      data-testid="custom-hud-editor-modal"
      data-touch-ui="true"
      className="fixed inset-0 z-[95] bg-[#04070e]/95 backdrop-blur-md select-none overflow-hidden flex flex-col"
      style={{ touchAction: 'none' }}
    >
      {/* Top Editor Toolbar */}
      <div className="h-11 shrink-0 px-2.5 bg-slate-950/95 border-b border-cyan-500/35 flex items-center justify-between gap-2 z-30 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <span className="font-display font-bold text-xs tracking-wider uppercase text-cyan-400 shrink-0 whitespace-nowrap">
            HUD EDITOR
          </span>
          <div className="flex items-center gap-0.5 bg-slate-900 p-0.5 rounded border border-slate-800 shrink-0">
            {PRESET_SLOT_META.map((slot) => (
              <button
                key={slot.id}
                type="button"
                data-testid={`hud-preset-slot-${slot.id}`}
                onClick={() => setDraftTouch((prev) => ({ ...prev, preset: slot.id }))}
                className={`px-1.5 py-1 rounded font-mono text-[9px] uppercase whitespace-nowrap transition cursor-pointer ${
                  activePresetId === slot.id
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {slot.slotLabel}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-testid="hud-editor-snap-grid-btn"
            onClick={() =>
              setDraftTouch((prev) => ({ ...prev, snapToGrid: !prev.snapToGrid }))
            }
            className={`px-2 py-1 rounded border font-mono text-[9px] uppercase whitespace-nowrap cursor-pointer ${
              draftTouch.snapToGrid
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-bold'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            Grid: {draftTouch.snapToGrid ? 'ON' : 'OFF'}
          </button>
          {overlaps.length > 0 && (
            <span
              data-testid="hud-overlap-warning"
              className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-300 font-mono text-[10px] shrink-0"
            >
              Overlap ({overlaps.length})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="hud-editor-reset-item-btn"
            onClick={handleResetSelectedControl}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-mono text-[10px] uppercase cursor-pointer"
            title="Reset selected control to preset default"
          >
            Reset Item
          </button>
          <button
            type="button"
            data-testid="hud-editor-duplicate-btn"
            onClick={handleDuplicateToCustom}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-mono text-[10px] uppercase cursor-pointer"
            title="Copy active preset into Custom slot"
          >
            Duplicate
          </button>
          <button
            type="button"
            data-testid="hud-editor-reset-preset-btn"
            onClick={handleResetCurrentPreset}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-mono text-[10px] uppercase cursor-pointer"
          >
            Reset Slot
          </button>
          <button
            type="button"
            data-testid="hud-editor-restore-all-btn"
            onClick={handleRestoreAllDefaults}
            className="hidden xl:inline-block px-2 py-1 rounded border border-rose-500/40 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 font-mono text-[10px] uppercase cursor-pointer"
          >
            Restore All
          </button>
          {onTestLayoutInRange && (
            <button
              type="button"
              data-testid="hud-editor-test-btn"
              onClick={handleTestInRange}
              className="px-2 py-1 rounded border border-emerald-400/60 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-mono font-bold text-[10px] uppercase cursor-pointer"
            >
              Test
            </button>
          )}
          <button
            type="button"
            data-testid="hud-editor-cancel-btn"
            onClick={onClose}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 font-mono text-[10px] uppercase cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="hud-editor-apply-btn"
            onClick={handleSaveAndApply}
            className="px-3 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold text-[10px] uppercase tracking-wider cursor-pointer shadow-[0_0_14px_rgba(6,182,212,0.4)]"
          >
            Apply & Save
          </button>
        </div>
      </div>

      {/* Interactive Drag-and-Resize Canvas */}
      <div
        ref={canvasRef}
        data-testid="hud-editor-canvas"
        className="relative flex-1 w-full overflow-hidden bg-[radial-gradient(circle_at_center,rgba(14,165,233,0.08)_0%,rgba(4,7,14,0.95)_75%)]"
      >
        {/* Safe-Area Boundary Guide */}
        <div
          data-testid="hud-editor-safe-area-guide"
          className="absolute inset-2.5 rounded-xl border border-dashed border-cyan-400/25 pointer-events-none flex items-start justify-center pt-1"
        >
          <span className="text-[8px] font-mono text-cyan-400/45 uppercase tracking-widest">
            SAFE AREA VIEWPORT BOUNDARY
          </span>
        </div>

        {/* Tactical Grid Lines & Center Crosshair Reference */}
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56,189,248,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.18) 1px, transparent 1px)',
            backgroundSize: '5% 10%',
          }}
        />
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-cyan-500/20 pointer-events-none" />
        <div className="absolute top-1/2 left-0 right-0 h-px bg-cyan-500/20 pointer-events-none" />

        {/* Render All 14 Movable & Resizable HUD Elements */}
        {(Object.keys(TOUCH_CONTROL_LABELS) as TouchControlId[]).map((id) => {
          const meta = TOUCH_CONTROL_LABELS[id];
          const item = activeLayout[id];
          if (!item) return null;
          const xPct = draftTouch.leftHanded ? 100 - item.xPct : item.xPct;
          const isSelected = selectedId === id;
          const isOverlapping = overlaps.some((o) => o.a === id || o.b === id);
          const elemOpacity = item.opacity ?? draftTouch.buttonOpacity;

          // Rectangular zone rendering for lookRegion
          if (id === 'lookRegion') {
            const wPct = Math.max(30, Math.min(80, (item.widthPct ?? 52) * (item.scale ?? 1)));
            const hPct = Math.max(40, Math.min(96, (item.heightPct ?? 84) * (item.scale ?? 1)));
            return (
              <div
                key={id}
                data-testid={`hud-editor-node-${id}`}
                onPointerDown={(e) => handleElementPointerDown(e, id, 'move')}
                onPointerMove={handleElementPointerMove}
                onPointerUp={handleElementPointerUp}
                onPointerCancel={handleElementPointerUp}
                style={{
                  left: `${xPct}%`,
                  top: `${item.yPct}%`,
                  width: `${wPct}%`,
                  height: `${hPct}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute rounded-xl border-2 border-dashed flex items-center justify-center cursor-move transition-colors ${
                  isSelected
                    ? 'border-cyan-400 bg-cyan-500/10 z-10'
                    : 'border-slate-700/70 bg-slate-900/20 hover:border-slate-500'
                }`}
              >
                <span className="px-2 py-0.5 rounded bg-slate-950/80 text-[10px] font-mono text-cyan-300/80 uppercase pointer-events-none">
                  {meta.short} ({Math.round(wPct)}% × {Math.round(hPct)}%)
                </span>
              </div>
            );
          }

          // Rectangular HUD widgets (weaponSlots, vitality, ammo, pause, scoreboard)
          const isRectHud = meta.category === 'hud';
          const basePx =
            id === 'joystick'
              ? draftTouch.joystickSize
              : id === 'weaponSlots'
              ? 190
              : id === 'vitality' || id === 'ammo'
              ? 116
              : id === 'pause' || id === 'scoreboard'
              ? 64
              : 56;
          const baseHeightPx =
            id === 'weaponSlots'
              ? 44
              : id === 'vitality' || id === 'ammo'
              ? 46
              : id === 'pause' || id === 'scoreboard'
              ? 32
              : basePx;

          const scaledW = Math.round(basePx * (item.scale || 1) * (isRectHud ? 1 : draftTouch.buttonScale));
          const scaledH = Math.round(
            baseHeightPx * (item.scale || 1) * (isRectHud ? 1 : draftTouch.buttonScale)
          );

          return (
            <div
              key={id}
              data-testid={`hud-editor-node-${id}`}
              onPointerDown={(e) => handleElementPointerDown(e, id, 'move')}
              onPointerMove={handleElementPointerMove}
              onPointerUp={handleElementPointerUp}
              onPointerCancel={handleElementPointerUp}
              style={{
                left: `${xPct}%`,
                top: `${item.yPct}%`,
                width: `${scaledW}px`,
                height: `${scaledH}px`,
                opacity: item.hidden ? 0.3 : Math.max(0.2, elemOpacity),
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute ${
                isRectHud ? 'rounded-lg' : 'rounded-full'
              } border-2 flex flex-col items-center justify-center cursor-move z-20 ${
                isSelected
                  ? 'border-cyan-300 bg-cyan-500/30 shadow-[0_0_20px_rgba(34,211,238,0.65)] z-30'
                  : isOverlapping
                  ? 'border-amber-400 bg-amber-500/25'
                  : id === 'fire'
                  ? 'border-rose-300 bg-rose-600/80'
                  : 'border-slate-400/80 bg-slate-900/85'
              }`}
            >
              <span className="font-mono font-bold text-[10px] text-white uppercase tracking-wider leading-none pointer-events-none">
                {meta.short}
              </span>
              <span className="font-mono text-[8px] text-cyan-200/90 leading-none mt-0.5 pointer-events-none">
                {Math.round((item.scale || 1) * 100)}%
              </span>

              {/* Direct Corner Resize Handle when Selected */}
              {isSelected && (
                <div
                  data-testid={`hud-editor-resize-${id}`}
                  onPointerDown={(e) => handleElementPointerDown(e, id, 'resize')}
                  onPointerMove={handleElementPointerMove}
                  onPointerUp={handleElementPointerUp}
                  onPointerCancel={handleElementPointerUp}
                  className="absolute -bottom-2 -right-2 w-5 h-5 rounded-full bg-cyan-400 border-2 border-slate-950 text-slate-950 flex items-center justify-center cursor-nwse-resize shadow"
                  title="Drag to resize"
                >
                  <svg
                    className="w-2.5 h-2.5 pointer-events-none"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M2.5 2.5L9.5 9.5M9.5 5.5V9.5H5.5M6.5 2.5H2.5V6.5" />
                  </svg>
                </div>
              )}
            </div>
          );
        })}

        {/* Floating Compact Inspector Card (Bottom-Center / Collapsible so it never blocks dragging) */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-xl rounded-xl border border-cyan-500/45 bg-slate-950/92 backdrop-blur-md px-3.5 py-2.5 shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 font-mono font-bold text-[10px] text-cyan-300 uppercase">
                {TOUCH_CONTROL_LABELS[selectedId].short}
              </span>
              <span className="font-mono text-[11px] text-white font-semibold truncate">
                {TOUCH_CONTROL_LABELS[selectedId].label}
              </span>
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                ({selectedItem.xPct.toFixed(0)}%, {selectedItem.yPct.toFixed(0)}%)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-[10px] font-mono text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!selectedItem.hidden}
                  onChange={(e) => updateControlProp(selectedId, { hidden: !e.target.checked })}
                />
                <span>Visible</span>
              </label>
              <button
                type="button"
                onClick={() => setInspectorMinimized((v) => !v)}
                className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-[10px] font-mono text-slate-300 cursor-pointer"
              >
                {inspectorMinimized ? 'Expand ▲' : 'Minimize ▼'}
              </button>
            </div>
          </div>

          {!inspectorMinimized && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 mt-2 border-t border-slate-800/90 text-[10px]">
              <div>
                <label className="flex justify-between text-slate-300 font-mono">
                  <span>SIZE SCALE</span>
                  <span className="text-cyan-300 tabular-nums">
                    {Math.round((selectedItem.scale || 1) * 100)}%
                  </span>
                </label>
                <input
                  type="range"
                  data-testid="hud-editor-scale-slider"
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={selectedItem.scale || 1}
                  onChange={(e) =>
                    updateControlProp(selectedId, { scale: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <label className="flex justify-between text-slate-300 font-mono">
                  <span>OPACITY</span>
                  <span className="text-cyan-300 tabular-nums">
                    {Math.round((selectedItem.opacity ?? draftTouch.buttonOpacity) * 100)}%
                  </span>
                </label>
                <input
                  type="range"
                  data-testid="hud-editor-opacity-slider"
                  min={0.15}
                  max={1.0}
                  step={0.05}
                  value={selectedItem.opacity ?? draftTouch.buttonOpacity}
                  onChange={(e) =>
                    updateControlProp(selectedId, { opacity: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <label className="flex justify-between text-slate-300 font-mono">
                  <span>POS X%</span>
                  <span className="tabular-nums">{selectedItem.xPct.toFixed(0)}%</span>
                </label>
                <input
                  type="range"
                  min={5}
                  max={95}
                  step={1}
                  value={selectedItem.xPct}
                  onChange={(e) =>
                    updateControlProp(selectedId, { xPct: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>

              <div>
                <label className="flex justify-between text-slate-300 font-mono">
                  <span>POS Y%</span>
                  <span className="tabular-nums">{selectedItem.yPct.toFixed(0)}%</span>
                </label>
                <input
                  type="range"
                  min={6}
                  max={94}
                  step={1}
                  value={selectedItem.yPct}
                  onChange={(e) =>
                    updateControlProp(selectedId, { yPct: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface TouchSettingsPanelProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onTestInTraining?: () => void;
  onOpenCustomHudEditor?: () => void;
}

export const TouchSettingsPanel: React.FC<TouchSettingsPanelProps> = ({
  settings,
  onUpdateSettings,
  onTestInTraining,
  onOpenCustomHudEditor,
}) => {
  const [selectedBtn, setSelectedBtn] = useState<TouchControlId>('fire');
  const [gyroPermissionMsg, setGyroPermissionMsg] = useState<string | null>(null);
  const [localEditorOpen, setLocalEditorOpen] = useState(false);

  const tc = settings.touch;
  const activeLayout = getActiveTouchLayout(tc);

  const applyPreset = (presetId: TouchPresetId) => {
    onUpdateSettings({
      ...settings,
      touch: {
        ...tc,
        preset: presetId,
      },
    });
  };

  const updateSelectedButton = (partial: Partial<TouchButtonPosition>) => {
    const current = activeLayout[selectedBtn];
    const nextMap: TouchLayoutMap = {
      ...activeLayout,
      [selectedBtn]: {
        ...current,
        ...partial,
      },
    };
    onUpdateSettings({
      ...settings,
      touch: {
        ...tc,
        preset: 'custom',
        customLayout: nextMap,
        savedPresets: {
          classic: tc.savedPresets?.classic || structuredClone(TOUCH_LAYOUT_PRESETS.classic),
          competitive:
            tc.savedPresets?.competitive || structuredClone(TOUCH_LAYOUT_PRESETS.competitive),
          claw: tc.savedPresets?.claw || structuredClone(TOUCH_LAYOUT_PRESETS.claw),
          tactical: tc.savedPresets?.tactical || structuredClone(TOUCH_LAYOUT_PRESETS.tactical),
          ergonomic: tc.savedPresets?.ergonomic || structuredClone(TOUCH_LAYOUT_PRESETS.ergonomic),
          custom: nextMap,
        },
      },
    });
  };

  const requestGyroPermission = async () => {
    try {
      const devOrient = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (devOrient && typeof devOrient.requestPermission === 'function') {
        const res = await devOrient.requestPermission();
        setGyroPermissionMsg(
          res === 'granted'
            ? 'Motion sensor permission granted.'
            : 'Motion sensor permission denied by browser.'
        );
      } else {
        setGyroPermissionMsg(
          'Standard browser DeviceOrientation active (or desktop browser without gyroscope hardware).'
        );
      }
    } catch {
      setGyroPermissionMsg('Could not request motion sensor permission on this device.');
    }
  };

  const activePos = activeLayout[selectedBtn] || activeLayout.fire;

  return (
    <div className="space-y-4 text-xs">
      {localEditorOpen && (
        <CustomHudEditorModal
          settings={settings}
          onSaveSettings={onUpdateSettings}
          onClose={() => setLocalEditorOpen(false)}
          onTestLayoutInRange={(next) => {
            onUpdateSettings(next);
            setLocalEditorOpen(false);
            if (onTestInTraining) onTestInTraining();
          }}
        />
      )}

      {/* Prominent Customize Mobile HUD Banner */}
      <div className="p-3.5 rounded-xl border border-cyan-400/50 bg-gradient-to-r from-cyan-950/60 via-slate-900/90 to-slate-900/90 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-display font-bold text-sm tracking-wider uppercase text-white">
            INTERACTIVE MOBILE HUD & CONTROL LAYOUT EDITOR
          </div>
          <div className="text-[11px] font-mono text-slate-300">
            Drag, resize, adjust opacity, and save across 4 independent layout presets (Preset 1–3 + Custom)
          </div>
        </div>
        <button
          type="button"
          data-testid="open-custom-hud-editor-btn"
          onClick={() => {
            if (onOpenCustomHudEditor) {
              onOpenCustomHudEditor();
            } else {
              setLocalEditorOpen(true);
            }
          }}
          className="px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-xs tracking-wider uppercase shadow-[0_0_20px_rgba(6,182,212,0.4)] cursor-pointer"
        >
          Customize Mobile HUD
        </button>
      </div>

      {/* Top Row: 4 Preset Slots & Display Mode */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <span className="font-mono text-cyan-400 block">TOUCH LAYOUT PRESET SLOTS</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PRESET_SLOT_META.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => applyPreset(slot.id)}
                className={`py-2 px-2.5 rounded border font-mono uppercase cursor-pointer text-center ${
                  tc.preset === slot.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-white font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <div className="text-[10px]">{slot.slotLabel}</div>
                <div className="text-[9px] text-slate-400 truncate">{slot.id}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="touch-display-mode" className="font-mono text-cyan-400 block">
            ON-SCREEN TOUCH HUD VISIBILITY
          </label>
          <select
            id="touch-display-mode"
            value={tc.displayMode}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                touch: {
                  ...tc,
                  displayMode: e.target.value as 'auto' | 'always' | 'off',
                },
              })
            }
            className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded text-white"
          >
            <option value="auto">Auto-Detect (Show on Touchscreen / Mobile Devices)</option>
            <option value="always">Always Show (Enable Touch Overlay on Desktop)</option>
            <option value="off">Hidden (Use External Controller or Keyboard Only)</option>
          </select>
        </div>
      </div>

      {/* Interactive Mini Touch Layout Preview & Button Position Editor */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 border-t border-slate-800">
        <div className="md:col-span-7 relative h-52 rounded border border-slate-800 bg-[#070b12] overflow-hidden">
          <div className="absolute top-2 left-3 text-[10px] font-mono text-slate-400">
            MINI LAYOUT PREVIEW (TAP ELEMENT OR OPEN FULL HUD EDITOR)
          </div>

          {(
            ['joystick', 'fire', 'ads', 'jump', 'slide', 'crouch', 'reload', 'swap'] as TouchControlId[]
          ).map((key) => {
            const p = activeLayout[key];
            if (!p) return null;
            const xPct = tc.leftHanded ? 100 - p.xPct : p.xPct;
            const isSel = selectedBtn === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedBtn(key)}
                style={{
                  left: `${xPct}%`,
                  top: `${p.yPct}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute px-2 py-1 rounded-full font-mono text-[10px] uppercase border cursor-pointer ${
                  isSel
                    ? 'bg-cyan-500 text-slate-950 border-white font-bold z-10'
                    : key === 'joystick'
                    ? 'bg-cyan-950/80 text-cyan-300 border-cyan-500/60'
                    : 'bg-slate-900/90 text-slate-200 border-slate-600'
                }`}
              >
                {TOUCH_CONTROL_LABELS[key].short}
              </button>
            );
          })}
        </div>

        {/* Selected Button Coordinate & Scale Controls */}
        <div className="md:col-span-5 space-y-2.5 bg-slate-900/60 p-3.5 rounded border border-slate-800">
          <div className="font-mono text-cyan-400 font-semibold uppercase">
            EDITING ELEMENT: [{TOUCH_CONTROL_LABELS[selectedBtn].short}]
          </div>

          <div>
            <label htmlFor="tb-x" className="flex justify-between text-slate-300">
              <span>Horizontal Position (X%)</span>
              <span className="font-mono tabular-nums">{activePos.xPct}%</span>
            </label>
            <input
              id="tb-x"
              type="range"
              min={6}
              max={94}
              value={activePos.xPct}
              onChange={(e) => updateSelectedButton({ xPct: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="tb-y" className="flex justify-between text-slate-300">
              <span>Vertical Position (Y%)</span>
              <span className="font-mono tabular-nums">{activePos.yPct}%</span>
            </label>
            <input
              id="tb-y"
              type="range"
              min={8}
              max={92}
              value={activePos.yPct}
              onChange={(e) => updateSelectedButton({ yPct: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="tb-scale" className="flex justify-between text-slate-300">
              <span>Element Scale</span>
              <span className="font-mono tabular-nums">{Math.round(activePos.scale * 100)}%</span>
            </label>
            <input
              id="tb-scale"
              type="range"
              min={0.6}
              max={1.6}
              step={0.05}
              value={activePos.scale}
              onChange={(e) => updateSelectedButton({ scale: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <button
            type="button"
            onClick={() => applyPreset('classic')}
            className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded font-mono text-slate-200 cursor-pointer"
          >
            Reset Touch Layout to Classic
          </button>
        </div>
      </div>

      {/* Mobile Camera Sensitivity & Aim Calibration Section */}
      <div className="p-3.5 rounded-lg border border-cyan-500/35 bg-slate-900/75 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div>
            <span className="font-mono text-cyan-400 font-bold block">
              HIGH-PRECISION MOBILE CAMERA SENSITIVITY
            </span>
            <span className="text-[11px] text-slate-400">
              Calibrated so a 1/4-viewport swipe rotates ~90° at 1.0x and ~112° at 1.25x default
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="reset-mobile-sensitivity-btn"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  touch: {
                    ...tc,
                    touchLookSensitivity: 1.25,
                    touchHorizontalSensitivity: 1.0,
                    touchVerticalSensitivity: 1.0,
                    touchAdsSensitivity: 0.65,
                    touchLookSmoothing: 0.15,
                    joystickDeadzone: 0.1,
                    touchInvertY: false,
                  },
                })
              }
              className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded font-mono text-[11px] text-slate-200 cursor-pointer"
            >
              Reset Sensitivity Defaults
            </button>
            {onTestInTraining && (
              <button
                type="button"
                data-testid="test-sensitivity-training-btn"
                onClick={onTestInTraining}
                className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold text-[11px] rounded cursor-pointer"
              >
                Test in Training Range
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <div>
              <label htmlFor="touch-sens" className="flex justify-between text-slate-200 font-medium">
                <span>Camera Look Sensitivity</span>
                <span className="font-mono text-cyan-300 tabular-nums">
                  {tc.touchLookSensitivity.toFixed(2)}x
                </span>
              </label>
              <input
                id="touch-sens"
                data-testid="touch-look-sens-slider"
                type="range"
                min={0.4}
                max={4.0}
                step={0.05}
                value={tc.touchLookSensitivity}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    touch: { ...tc, touchLookSensitivity: Number(e.target.value) },
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="touch-h-sens" className="flex justify-between text-slate-300">
                <span>Horizontal Turn Multiplier (Yaw)</span>
                <span className="font-mono tabular-nums">
                  {(tc.touchHorizontalSensitivity ?? 1.0).toFixed(2)}x
                </span>
              </label>
              <input
                id="touch-h-sens"
                data-testid="touch-horizontal-sens-slider"
                type="range"
                min={0.5}
                max={3.0}
                step={0.05}
                value={tc.touchHorizontalSensitivity ?? 1.0}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    touch: { ...tc, touchHorizontalSensitivity: Number(e.target.value) },
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="touch-joy-dz" className="flex justify-between text-slate-300">
                <span>Movement Joystick Deadzone</span>
                <span className="font-mono tabular-nums">
                  {Math.round((tc.joystickDeadzone ?? 0.1) * 100)}%
                </span>
              </label>
              <input
                id="touch-joy-dz"
                type="range"
                min={0.02}
                max={0.3}
                step={0.01}
                value={tc.joystickDeadzone ?? 0.1}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    touch: { ...tc, joystickDeadzone: Number(e.target.value) },
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label htmlFor="touch-v-sens" className="flex justify-between text-slate-300">
                <span>Vertical Pitch Multiplier</span>
                <span className="font-mono tabular-nums">
                  {(tc.touchVerticalSensitivity ?? 1.0).toFixed(2)}x
                </span>
              </label>
              <input
                id="touch-v-sens"
                data-testid="touch-vertical-sens-slider"
                type="range"
                min={0.5}
                max={3.0}
                step={0.05}
                value={tc.touchVerticalSensitivity ?? 1.0}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    touch: { ...tc, touchVerticalSensitivity: Number(e.target.value) },
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="touch-ads-sens" className="flex justify-between text-slate-300">
                <span>ADS / Scope Sensitivity Multiplier</span>
                <span className="font-mono tabular-nums">
                  {tc.touchAdsSensitivity.toFixed(2)}x
                </span>
              </label>
              <input
                id="touch-ads-sens"
                data-testid="touch-ads-sens-slider"
                type="range"
                min={0.2}
                max={1.5}
                step={0.05}
                value={tc.touchAdsSensitivity}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    touch: { ...tc, touchAdsSensitivity: Number(e.target.value) },
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label htmlFor="touch-smoothing" className="flex justify-between text-slate-300">
                <span>Touch Aim Micro-Smoothing</span>
                <span className="font-mono tabular-nums">
                  {Math.round((tc.touchLookSmoothing ?? 0.15) * 100)}%
                </span>
              </label>
              <input
                id="touch-smoothing"
                type="range"
                min={0}
                max={0.5}
                step={0.05}
                value={tc.touchLookSmoothing ?? 0.15}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    touch: { ...tc, touchLookSmoothing: Number(e.target.value) },
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>
        </div>

        <div className="pt-1 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              data-testid="touch-invert-y-checkbox"
              checked={Boolean(tc.touchInvertY)}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  touch: { ...tc, touchInvertY: e.target.checked },
                })
              }
            />
            <span>Invert Vertical Touch Look (Y-Axis)</span>
          </label>
        </div>
      </div>

      {/* Global Touch HUD & Gyroscope Aiming Settings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
        <div className="space-y-2.5">
          <div>
            <label htmlFor="touch-opacity" className="flex justify-between text-slate-300">
              <span>Global Touch Control Opacity</span>
              <span className="font-mono tabular-nums">{Math.round(tc.buttonOpacity * 100)}%</span>
            </label>
            <input
              id="touch-opacity"
              type="range"
              min={0.25}
              max={1.0}
              step={0.05}
              value={tc.buttonOpacity}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  touch: { ...tc, buttonOpacity: Number(e.target.value) },
                })
              }
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="touch-ads-mode" className="block text-slate-300 mb-1">
              Touch ADS Button Mode
            </label>
            <select
              id="touch-ads-mode"
              value={tc.adsMode || 'toggle'}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  touch: {
                    ...tc,
                    adsMode: e.target.value as TouchAdsMode,
                  },
                })
              }
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-white"
            >
              <option value="toggle">Tap to Toggle ADS</option>
              <option value="hold">Hold to Aim Down Sights</option>
            </select>
          </div>

          <div>
            <label htmlFor="touch-autofire-mode" className="block text-slate-300 mb-1">
              Mobile Auto-Fire Mode
            </label>
            <select
              id="touch-autofire-mode"
              data-testid="touch-autofire-mode-select"
              value={tc.autoFireMode || 'close_range'}
              onChange={(e) => {
                const nextMode = e.target.value as AutoFireMode;
                onUpdateSettings({
                  ...settings,
                  autoFire: nextMode !== 'off',
                  touch: {
                    ...tc,
                    autoFireMode: nextMode,
                  },
                });
              }}
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-white"
            >
              <option value="close_range">
                CLOSE-RANGE AUTO FIRE (Balanced Free Fire Style · Default)
              </option>
              <option value="auto_target">
                AUTO-FIRE ON VALID TARGET (All Weapon Ranges)
              </option>
              <option value="hold_to_fire">HOLD TO FIRE (Continuous Fire While Held)</option>
              <option value="off">OFF (Manual Fire Button Only)</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-amber-300 cursor-pointer">
            <input
              type="checkbox"
              data-testid="touch-toggle-auto-aim"
              checked={settings.autoAim ?? true}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  autoAim: e.target.checked,
                })
              }
            />
            <span>Auto Aim (Subtle Short-Range Aim Assist · Stops Completely When Off)</span>
          </label>

          <label className="flex items-center gap-2 text-amber-300 cursor-pointer">
            <input
              type="checkbox"
              data-testid="touch-toggle-auto-fire"
              checked={settings.autoFire ?? true}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  autoFire: e.target.checked,
                  touch: {
                    ...tc,
                    autoFireMode: e.target.checked
                      ? tc.autoFireMode === 'off'
                        ? 'close_range'
                        : tc.autoFireMode
                      : 'off',
                  },
                })
              }
            />
            <span>Close-Range Auto Fire (Shoots Visible Enemies in Front at Close Range)</span>
          </label>

          <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={tc.leftHanded}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  touch: { ...tc, leftHanded: e.target.checked },
                })
              }
            />
            <span>Left-Handed Mirror Layout (Joystick on Right, Fire on Left)</span>
          </label>
        </div>

        <div className="space-y-2.5">
          <div>
            <label htmlFor="gyro-mode" className="block text-slate-300 mb-1">
              Mobile Gyroscope Motion Aiming
            </label>
            <select
              id="gyro-mode"
              value={tc.gyroMode}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  touch: {
                    ...tc,
                    gyroMode: e.target.value as 'off' | 'ads_only' | 'always',
                  },
                })
              }
              className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded text-white"
            >
              <option value="off">Disabled (Touch Drag Only)</option>
              <option value="ads_only">ADS Only (Active While Aiming Down Sights)</option>
              <option value="always">Always On (Hybrid Touch + Gyro Aim)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={requestGyroPermission}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 rounded font-mono text-cyan-300 cursor-pointer"
            >
              Request Device Motion Permission
            </button>
          </div>
          {gyroPermissionMsg && (
            <div className="text-[11px] font-mono text-slate-400">{gyroPermissionMsg}</div>
          )}
        </div>
      </div>
    </div>
  );
};
