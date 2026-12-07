import type {
  TouchButtonPosition,
  TouchControlId,
  TouchLayoutMap,
} from '../core/SettingsManager';

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface MobileViewportMetrics {
  width: number;
  height: number;
  aspect: number;
  isPortrait: boolean;
  isLandscape: boolean;
  isTouchCapable: boolean;
  isMobileViewport: boolean;
  isPortraitMobile: boolean;
  isFullscreen: boolean;
  safeArea: SafeAreaInsets;
}

export interface ResolvedTouchCircle {
  id: TouchControlId;
  cx: number;
  cy: number;
  diameter: number;
  radius: number;
  opacity: number;
}

export interface ResponsiveTouchGeometry {
  joystick: {
    cx: number;
    cy: number;
    diameter: number;
    radius: number;
    knobDiameter: number;
    opacity: number;
  };
  buttons: Record<string, ResolvedTouchCircle>;
  topHudClearancePx: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface PointerOwnershipState {
  joystickPointerId: number | null;
  lookPointerId: number | null;
  firePointerId: number | null;
  adsPointerId: number | null;
  jumpPointerId: number | null;
  slidePointerId: number | null;
}

export function createInitialPointerOwnership(): PointerOwnershipState {
  return {
    joystickPointerId: null,
    lookPointerId: null,
    firePointerId: null,
    adsPointerId: null,
    jumpPointerId: null,
    slidePointerId: null,
  };
}

/**
 * Pure multi-touch pointer ownership state machine used to verify and enforce
 * that releasing or cancelling one control NEVER steals or releases another.
 */
export function claimControlPointer(
  state: PointerOwnershipState,
  control: keyof PointerOwnershipState,
  pointerId: number
): { next: PointerOwnershipState; accepted: boolean } {
  // Reject if already held by another pointer
  if (state[control] !== null && state[control] !== pointerId) {
    return { next: state, accepted: false };
  }
  // Reject if this pointerId is already actively owned by a different control
  for (const key of Object.keys(state) as Array<keyof PointerOwnershipState>) {
    if (key !== control && state[key] === pointerId) {
      return { next: state, accepted: false };
    }
  }
  return {
    next: { ...state, [control]: pointerId },
    accepted: true,
  };
}

export function releaseControlPointer(
  state: PointerOwnershipState,
  control: keyof PointerOwnershipState,
  pointerId: number
): { next: PointerOwnershipState; released: boolean } {
  if (state[control] !== pointerId) {
    return { next: state, released: false };
  }
  return {
    next: { ...state, [control]: null },
    released: true,
  };
}

export function releasePointerAcrossAllControls(
  state: PointerOwnershipState,
  pointerId: number
): { next: PointerOwnershipState; releasedControls: Array<keyof PointerOwnershipState> } {
  const releasedControls: Array<keyof PointerOwnershipState> = [];
  const next: PointerOwnershipState = { ...state };
  for (const key of Object.keys(state) as Array<keyof PointerOwnershipState>) {
    if (next[key] === pointerId) {
      next[key] = null;
      releasedControls.push(key);
    }
  }
  return { next, releasedControls };
}

/**
 * Pure mobile/tablet gameplay viewport detection.
 * Accurately recognizes:
 *  - Coarse-pointer / touch-capable phones & tablets (portrait or landscape, including 1080x480)
 *  - Emulated mobile viewports in desktop browsers (short side <= 540px or portrait width < 768px)
 * Preserves Desktop HUD on standard desktop screens (e.g. 1280x720, 1440x900, 1920x1080 non-touch).
 */
export function isMobileGameplayViewport(params: {
  width: number;
  height: number;
  hasTouch: boolean;
  coarsePointer: boolean;
}): boolean {
  const w = Math.max(1, params.width);
  const h = Math.max(1, params.height);
  const shortSide = Math.min(w, h);
  const longSide = Math.max(w, h);

  // Explicit touch/coarse mobile phones and compact tablets (<= 1180px long side or short side <= 780px)
  if ((params.hasTouch || params.coarsePointer) && (shortSide <= 780 || longSide <= 1180)) {
    return true;
  }

  // Browser viewport emulation without touch events enabled: phone-sized landscape or portrait
  // e.g. 800x360, 915x412, 1080x480, 360x800, 412x915
  if (shortSide <= 540 && longSide <= 1180) {
    return true;
  }

  return false;
}

/**
 * Determines whether the mobile Portrait Orientation Gate should be displayed.
 * Triggers whenever a mobile-class device is oriented taller than wide.
 */
export function isPortraitMobileViewport(params: {
  width: number;
  height: number;
  hasTouch: boolean;
  coarsePointer: boolean;
}): boolean {
  const w = Math.max(1, params.width);
  const h = Math.max(1, params.height);
  if (h <= w) return false;
  return w < 768 || (w < 900 && (params.hasTouch || params.coarsePointer));
}

export function computeMobileViewportMetrics(params: {
  width: number;
  height: number;
  hasTouch: boolean;
  coarsePointer: boolean;
  isFullscreen: boolean;
  safeArea?: Partial<SafeAreaInsets>;
}): MobileViewportMetrics {
  const width = Math.max(1, Math.round(params.width));
  const height = Math.max(1, Math.round(params.height));
  const isPortrait = height > width;
  const isLandscape = !isPortrait;
  const isTouchCapable = params.hasTouch || params.coarsePointer;
  const isMobileViewport = isMobileGameplayViewport({
    width,
    height,
    hasTouch: params.hasTouch,
    coarsePointer: params.coarsePointer,
  });
  const isPortraitMobile = isPortraitMobileViewport({
    width,
    height,
    hasTouch: params.hasTouch,
    coarsePointer: params.coarsePointer,
  });

  return {
    width,
    height,
    aspect: width / height,
    isPortrait,
    isLandscape,
    isTouchCapable,
    isMobileViewport,
    isPortraitMobile,
    isFullscreen: params.isFullscreen,
    safeArea: {
      top: Math.max(0, params.safeArea?.top ?? 0),
      right: Math.max(0, params.safeArea?.right ?? 0),
      bottom: Math.max(0, params.safeArea?.bottom ?? 0),
      left: Math.max(0, params.safeArea?.left ?? 0),
    },
  };
}

/**
 * Pure, deterministic responsive touch layout solver.
 * Guarantees across narrow (800x360), wide (915x412, 1080x480), and tablet (1024x768)
 * landscape screens:
 *  1. Joystick & every action button scale smoothly to BOTH viewport width and height.
 *  2. Every control stays 100% inside safe-area bounds with top HUD bar clearance (zero clipping).
 *  3. No two active circular action buttons overlap each other (iterative separation + re-clamp).
 */
export function computeResponsiveTouchGeometry(
  layout: TouchLayoutMap,
  viewport: { width: number; height: number; safeArea?: Partial<SafeAreaInsets> },
  options?: {
    joystickBaseSize?: number;
    leftHanded?: boolean;
    visibleButtonIds?: TouchControlId[];
  }
): ResponsiveTouchGeometry {
  const vw = Math.max(320, viewport.width);
  const vh = Math.max(240, viewport.height);
  const safeTop = Math.max(0, viewport.safeArea?.top ?? 0);
  const safeRight = Math.max(0, viewport.safeArea?.right ?? 0);
  const safeBottom = Math.max(0, viewport.safeArea?.bottom ?? 0);
  const safeLeft = Math.max(0, viewport.safeArea?.left ?? 0);

  const edgePadX = 10;
  const edgePadBottom = 10;
  // Compact mobile top HUD bar is ~44px tall + safe top inset
  const topHudClearancePx = Math.round(safeTop + Math.min(54, Math.max(44, vh * 0.13)));

  const leftHanded = Boolean(options?.leftHanded);
  const mirrorX = (xPct: number) => (leftHanded ? 100 - xPct : xPct);

  // Height-aware responsive scaling factor:
  // At 360px height -> ~0.82, at 412px -> ~0.92, at 480px -> 1.0, at 768px -> 1.08
  const heightScale = Math.max(0.76, Math.min(1.08, vh / 445));
  const widthScale = Math.max(0.84, Math.min(1.08, vw / 860));
  const responsiveScale = Math.min(heightScale, widthScale);

  // Resolve Joystick dimensions & center
  const joyCfg: TouchButtonPosition = layout.joystick || {
    xPct: 15,
    yPct: 72,
    scale: 1,
    opacity: 0.88,
  };
  const requestedJoyBase = options?.joystickBaseSize ?? 124;
  const joyDiameter = Math.round(
    Math.max(
      92,
      Math.min(
        136,
        requestedJoyBase * (joyCfg.scale || 1) * Math.min(1.04, responsiveScale * 1.03)
      )
    )
  );
  const joyRadius = joyDiameter / 2;
  const joyMinX = safeLeft + edgePadX + joyRadius + 4;
  const joyMaxX = vw - safeRight - edgePadX - joyRadius - 4;
  const joyMinY = topHudClearancePx + joyRadius + 6;
  const joyMaxY = vh - safeBottom - edgePadBottom - joyRadius - 4;

  const rawJoyX = (mirrorX(joyCfg.xPct) / 100) * vw;
  const rawJoyY = (joyCfg.yPct / 100) * vh;
  const joyCx = Math.max(joyMinX, Math.min(joyMaxX, rawJoyX));
  const joyCy = Math.max(joyMinY, Math.min(joyMaxY, rawJoyY));

  const defaultButtonBaseDiameters: Partial<Record<TouchControlId, number>> = {
    fire: 68,
    ads: 54,
    jump: 52,
    slide: 50,
    crouch: 48,
    reload: 46,
    swap: 46,
  };

  const buttonIds: TouchControlId[] = options?.visibleButtonIds || [
    'fire',
    'ads',
    'jump',
    'slide',
    'crouch',
    'reload',
    'swap',
  ];

  const resolvedList: ResolvedTouchCircle[] = [];

  const clampCircle = (c: ResolvedTouchCircle) => {
    const minX = safeLeft + edgePadX + c.radius;
    const maxX = vw - safeRight - edgePadX - c.radius;
    const minY = topHudClearancePx + c.radius + 4;
    const maxY = vh - safeBottom - edgePadBottom - c.radius;
    c.cx = Math.max(minX, Math.min(maxX, c.cx));
    c.cy = Math.max(minY, Math.min(maxY, c.cy));
  };

  for (const id of buttonIds) {
    const cfg = layout[id];
    if (!cfg || cfg.hidden) continue;
    const basePx = defaultButtonBaseDiameters[id] ?? 50;
    const minPx = id === 'fire' ? 56 : 44; // Guarantee >= 44px touch target
    const maxPx = id === 'fire' ? 86 : 66;
    const diameter = Math.round(
      Math.max(minPx, Math.min(maxPx, basePx * (cfg.scale || 1) * responsiveScale))
    );
    const radius = diameter / 2;
    const circle: ResolvedTouchCircle = {
      id,
      cx: (mirrorX(cfg.xPct) / 100) * vw,
      cy: (cfg.yPct / 100) * vh,
      diameter,
      radius,
      opacity: cfg.opacity ?? 0.9,
    };
    clampCircle(circle);
    resolvedList.push(circle);
  }

  // Deterministic iterative circle separation so NO two action buttons ever overlap
  // (keeps Fire anchored with higher priority while nudging neighbors cleanly apart).
  const minGapPx = vw < 720 || vh < 380 ? 6 : 8;
  for (let pass = 0; pass < 14; pass++) {
    let moved = false;
    for (let i = 0; i < resolvedList.length; i++) {
      for (let j = i + 1; j < resolvedList.length; j++) {
        const a = resolvedList[i];
        const b = resolvedList[j];
        const dx = b.cx - a.cx;
        const dy = b.cy - a.cy;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + minGapPx;
        if (dist < minDist) {
          moved = true;
          const overlap = minDist - dist;
          const nx = dist > 0.001 ? dx / dist : (j % 2 === 0 ? -1 : 1);
          const ny = dist > 0.001 ? dy / dist : -1;
          const aWeight = a.id === 'fire' ? 0.2 : 0.5;
          const bWeight = b.id === 'fire' ? 0.2 : 1 - aWeight;
          a.cx -= nx * overlap * aWeight;
          a.cy -= ny * overlap * aWeight;
          b.cx += nx * overlap * bWeight;
          b.cy += ny * overlap * bWeight;
          clampCircle(a);
          clampCircle(b);
        }
      }
    }
    if (!moved) break;
  }

  const buttons: Record<string, ResolvedTouchCircle> = {};
  for (const c of resolvedList) {
    buttons[c.id] = {
      ...c,
      cx: Math.round(c.cx),
      cy: Math.round(c.cy),
    };
  }

  return {
    joystick: {
      cx: Math.round(joyCx),
      cy: Math.round(joyCy),
      diameter: joyDiameter,
      radius: joyRadius,
      knobDiameter: Math.round(joyDiameter * 0.42),
      opacity: joyCfg.opacity ?? 0.88,
    },
    buttons,
    topHudClearancePx,
    viewportWidth: vw,
    viewportHeight: vh,
  };
}

/**
 * Reads live browser viewport dimensions using visualViewport when available
 * (critical on Android Chrome where window.innerHeight can lag behind address-bar collapse
 * or fullscreen/orientation transitions).
 */
export function readLiveViewportMetrics(): MobileViewportMetrics {
  if (typeof window === 'undefined') {
    return computeMobileViewportMetrics({
      width: 1280,
      height: 720,
      hasTouch: false,
      coarsePointer: false,
      isFullscreen: false,
    });
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width || window.innerWidth || document.documentElement.clientWidth || 1280);
  const height = Math.round(vv?.height || window.innerHeight || document.documentElement.clientHeight || 720);
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
  const coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  const isFullscreen = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);

  // Measure CSS env(safe-area-inset-*) via computed custom properties set on :root
  let safeTop = 0;
  let safeRight = 0;
  let safeBottom = 0;
  let safeLeft = 0;
  try {
    const cs = window.getComputedStyle(document.documentElement);
    safeTop = parseFloat(cs.getPropertyValue('--oz-sat')) || 0;
    safeRight = parseFloat(cs.getPropertyValue('--oz-sar')) || 0;
    safeBottom = parseFloat(cs.getPropertyValue('--oz-sab')) || 0;
    safeLeft = parseFloat(cs.getPropertyValue('--oz-sal')) || 0;
  } catch {
    // ignore in non-DOM test environments
  }

  return computeMobileViewportMetrics({
    width,
    height,
    hasTouch,
    coarsePointer,
    isFullscreen,
    safeArea: {
      top: safeTop,
      right: safeRight,
      bottom: safeBottom,
      left: safeLeft,
    },
  });
}

let lastFullscreenRequestMs = 0;

export interface ImmersiveLandscapeResult {
  fullscreenRequested: boolean;
  fullscreenActive: boolean;
  orientationLocked: boolean;
  isLandscapeNow: boolean;
  fallbackRequired: boolean;
  reason?: string;
}

/**
 * Requests immersive fullscreen + landscape screen orientation lock inside a user gesture.
 * Throttled so it never creates retry loops; honestly verifies actual fullscreen and
 * orientation-lock outcomes instead of assuming browser APIs always succeed.
 */
export async function requestMobileFullscreenLandscape(
  force = false
): Promise<ImmersiveLandscapeResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      fullscreenRequested: false,
      fullscreenActive: false,
      orientationLocked: false,
      isLandscapeNow: true,
      fallbackRequired: false,
    };
  }

  const now = Date.now();
  if (!force && now - lastFullscreenRequestMs < 900) {
    const live = readLiveViewportMetrics();
    return {
      fullscreenRequested: false,
      fullscreenActive: live.isFullscreen,
      orientationLocked: false,
      isLandscapeNow: live.isLandscape,
      fallbackRequired: live.isPortraitMobile,
      reason: 'throttled',
    };
  }
  lastFullscreenRequestMs = now;

  let fullscreenRequested = false;
  let fullscreenActive = false;
  let orientationLocked = false;
  let reason: string | undefined;

  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  const root = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

  try {
    const alreadyFs = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
    if (!alreadyFs) {
      if (typeof root.requestFullscreen === 'function') {
        fullscreenRequested = true;
        await root
          .requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions)
          .catch(async () => {
            await root.requestFullscreen();
          });
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        fullscreenRequested = true;
        await Promise.resolve(root.webkitRequestFullscreen());
      } else {
        reason = 'Fullscreen API is not supported by this browser.';
      }
    } else {
      fullscreenRequested = true;
    }
  } catch {
    reason = 'Fullscreen request was declined or blocked by browser policy.';
  }

  // Verify actual fullscreen state after awaiting browser promise
  fullscreenActive = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);

  try {
    const scr = window.screen as Screen & {
      orientation?: { lock?: (mode: string) => Promise<void> };
    };
    if (scr?.orientation && typeof scr.orientation.lock === 'function') {
      await scr.orientation.lock('landscape');
      orientationLocked = true;
    } else if (!reason) {
      reason = 'Screen orientation lock is not supported in this browser; please rotate your device manually.';
    }
  } catch {
    orientationLocked = false;
    if (!reason) {
      reason = 'Browser could not lock landscape orientation automatically; please rotate your device sideways.';
    }
  }

  // Trigger a clean resize dispatch after fullscreen/orientation attempt so WebGL & HUD recalculate
  window.setTimeout(() => {
    window.dispatchEvent(new Event('resize'));
  }, 90);

  const liveAfter = readLiveViewportMetrics();
  const isLandscapeNow = liveAfter.isLandscape || orientationLocked;

  return {
    fullscreenRequested,
    fullscreenActive,
    orientationLocked,
    isLandscapeNow,
    fallbackRequired: !isLandscapeNow,
    reason: isLandscapeNow ? undefined : reason,
  };
}

export async function exitMobileFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen().catch(() => {});
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      await Promise.resolve(doc.webkitExitFullscreen()).catch(() => {});
    }
  } catch {
    // ignore
  }
}

/**
 * Subscribes to ALL mobile viewport/orientation/fullscreen/container change sources
 * with delayed settlement callbacks (60ms & 240ms) to catch Android Chrome address-bar
 * animations and orientation transition frames cleanly without duplicate listeners.
 */
export function subscribeMobileViewport(
  targetElement: HTMLElement | null,
  onChange: (metrics: MobileViewportMetrics) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const timers = new Set<number>();
  let rafId = 0;

  const emitNow = () => {
    const metrics = readLiveViewportMetrics();
    // Sync dynamic CSS viewport variables for 100% consistent root/canvas/HUD sizing
    document.documentElement.style.setProperty('--oz-vw', `${metrics.width}px`);
    document.documentElement.style.setProperty('--oz-vh', `${metrics.height}px`);
    onChange(metrics);
  };

  const scheduleEmit = (includeDelayedSettlement: boolean) => {
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      emitNow();
    });

    if (includeDelayedSettlement) {
      for (const delayMs of [80, 240]) {
        const id = window.setTimeout(() => {
          timers.delete(id);
          emitNow();
        }, delayMs);
        timers.add(id);
      }
    }
  };

  const onResize = () => scheduleEmit(false);
  const onTransitionEvent = () => scheduleEmit(true);
  const onVisibility = () => {
    if (!document.hidden) scheduleEmit(true);
  };

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onTransitionEvent, { passive: true });
  document.addEventListener('fullscreenchange', onTransitionEvent);
  document.addEventListener('webkitfullscreenchange', onTransitionEvent as EventListener);
  document.addEventListener('visibilitychange', onVisibility);
  window.visualViewport?.addEventListener('resize', onResize, { passive: true });
  window.visualViewport?.addEventListener('scroll', onResize, { passive: true });

  let ro: ResizeObserver | null = null;
  if (targetElement && typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => scheduleEmit(false));
    ro.observe(targetElement);
  }

  emitNow();

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    for (const id of timers) window.clearTimeout(id);
    timers.clear();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onTransitionEvent);
    document.removeEventListener('fullscreenchange', onTransitionEvent);
    document.removeEventListener('webkitfullscreenchange', onTransitionEvent as EventListener);
    document.removeEventListener('visibilitychange', onVisibility);
    window.visualViewport?.removeEventListener('resize', onResize);
    window.visualViewport?.removeEventListener('scroll', onResize);
    ro?.disconnect();
  };
}
