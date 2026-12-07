import { useEffect, useState } from 'react';
import {
  readLiveViewportMetrics,
  subscribeMobileViewport,
  type MobileViewportMetrics,
  type SafeAreaInsets,
} from '../mobile/MobileViewportManager';

export type PresentationLayoutMode =
  | 'mobile_portrait'
  | 'mobile_landscape'
  | 'tablet_portrait'
  | 'tablet_landscape'
  | 'desktop'
  | 'ultrawide';

export type PresentationOrientation = 'portrait' | 'landscape';

export type AspectRatioBucket =
  | '9:21'
  | '9:19'
  | '9:16'
  | '4:3'
  | '16:10'
  | '16:9'
  | '20:9'
  | '21:9';

export interface PresentationMetrics {
  width: number;
  height: number;
  dpr: number;
  aspectRatio: number;
  aspectBucket: AspectRatioBucket;
  orientation: PresentationOrientation;
  layoutMode: PresentationLayoutMode;
  isTouchCapable: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isCompactLandscape: boolean;
  isCompactPortrait: boolean;
  isSmallHeight: boolean;
  safeArea: SafeAreaInsets;
  touchTargetMinPx: number;
  actionBarHeightPx: number;
  outerPadX: number;
  outerPadY: number;
  maxModalWidthPx: number;
  maxModalHeightPx: number;
  reducedMotion: boolean;
}

export interface CinematicCameraPreset {
  fov: number;
  distance: number;
  targetY: number;
  offsetX: number;
}

export interface AnimationSurfaceAuditEntry {
  id: string;
  label: string;
  category:
    | 'startup'
    | 'welcome'
    | 'gift'
    | 'progression'
    | 'reward'
    | 'controller'
    | 'combat';
  component: string;
  adaptsToLandscape: boolean;
  adaptsToPortrait: boolean;
  respectsReducedMotion: boolean;
  supportsGamepadConfirm: boolean;
  blocksGameplayInput: boolean;
}

export const ANIMATION_PRESENTATION_REGISTRY: readonly AnimationSurfaceAuditEntry[] = [
  {
    id: 'startup_intro',
    label: 'Startup 3D Cinematic Intro & Logo Reveal',
    category: 'startup',
    component: 'StartupIntroOverlay.tsx',
    adaptsToLandscape: true,
    adaptsToPortrait: true,
    respectsReducedMotion: true,
    supportsGamepadConfirm: true,
    blocksGameplayInput: true,
  },
  {
    id: 'account_welcome',
    label: 'Operator Welcome Showcase',
    category: 'welcome',
    component: 'MainMenu.tsx (account-welcome-overlay)',
    adaptsToLandscape: true,
    adaptsToPortrait: true,
    respectsReducedMotion: true,
    supportsGamepadConfirm: true,
    blocksGameplayInput: true,
  },
  {
    id: 'personalized_gift',
    label: 'Personalized Owner Gift Opening & Thank You Sequence',
    category: 'gift',
    component: 'PersonalizedGiftModal.tsx',
    adaptsToLandscape: true,
    adaptsToPortrait: true,
    respectsReducedMotion: true,
    supportsGamepadConfirm: true,
    blocksGameplayInput: true,
  },
  {
    id: 'legacy_gift_reveal',
    label: 'Standard Gift Delivery Reveal',
    category: 'gift',
    component: 'MainMenu.tsx (activeGiftReveal)',
    adaptsToLandscape: true,
    adaptsToPortrait: true,
    respectsReducedMotion: true,
    supportsGamepadConfirm: true,
    blocksGameplayInput: true,
  },
  {
    id: 'level_up',
    label: 'Level-Up Rank Progression Celebration',
    category: 'progression',
    component: 'MainMenu.tsx (level-up-celebration-overlay)',
    adaptsToLandscape: true,
    adaptsToPortrait: true,
    respectsReducedMotion: true,
    supportsGamepadConfirm: true,
    blocksGameplayInput: true,
  },
  {
    id: 'reward_and_mission',
    label: 'Mission Complete / Weapon / Skin / Operator Unlock Reveal',
    category: 'reward',
    component: 'MainMenu.tsx (reward-reveal-celebration-overlay)',
    adaptsToLandscape: true,
    adaptsToPortrait: true,
    respectsReducedMotion: true,
    supportsGamepadConfirm: true,
    blocksGameplayInput: true,
  },
  {
    id: 'controller_connection',
    label: 'Game Controller Connection & Disconnection Notification',
    category: 'controller',
    component: 'ControllerConnectionOverlay.tsx',
    adaptsToLandscape: true,
    adaptsToPortrait: true,
    respectsReducedMotion: true,
    supportsGamepadConfirm: false,
    blocksGameplayInput: false,
  },
] as const;

export function classifyAspectRatioBucket(aspectRatio: number): AspectRatioBucket {
  if (aspectRatio < 0.46) return '9:21';
  if (aspectRatio < 0.52) return '9:19';
  if (aspectRatio < 0.8) return '9:16';
  if (aspectRatio < 1.48) return '4:3';
  if (aspectRatio < 1.7) return '16:10';
  if (aspectRatio < 1.98) return '16:9';
  if (aspectRatio < 2.25) return '20:9';
  return '21:9';
}

/**
 * Pure deterministic presentation layout classifier for all screen ratios and orientations.
 * Guarantees safe-area-aware modal bounds so primary actions never clip below the viewport.
 */
export function classifyPresentationLayout(
  rawWidth: number,
  rawHeight: number,
  isTouchCapable: boolean,
  safeArea: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 },
  dpr = 1,
  reducedMotion = false
): PresentationMetrics {
  const width = Math.max(240, Math.round(Number.isFinite(rawWidth) ? rawWidth : 1280));
  const height = Math.max(240, Math.round(Number.isFinite(rawHeight) ? rawHeight : 720));
  const aspectRatio = width / height;
  const orientation: PresentationOrientation = height > width ? 'portrait' : 'landscape';
  const minDim = Math.min(width, height);
  const maxDim = Math.max(width, height);

  let layoutMode: PresentationLayoutMode;
  if (orientation === 'portrait') {
    if (width <= 540 || (isTouchCapable && width < 680)) {
      layoutMode = 'mobile_portrait';
    } else if (width <= 1024) {
      layoutMode = 'tablet_portrait';
    } else {
      layoutMode = 'desktop';
    }
  } else {
    if (height <= 540 || (isTouchCapable && minDim <= 540 && maxDim <= 1024)) {
      layoutMode = 'mobile_landscape';
    } else if (
      (isTouchCapable && width <= 1366 && height <= 900) ||
      (width <= 1100 && height <= 820)
    ) {
      layoutMode = 'tablet_landscape';
    } else if (aspectRatio >= 2.2 || width >= 2200) {
      layoutMode = 'ultrawide';
    } else {
      layoutMode = 'desktop';
    }
  }

  const isMobile = layoutMode === 'mobile_portrait' || layoutMode === 'mobile_landscape';
  const isTablet = layoutMode === 'tablet_portrait' || layoutMode === 'tablet_landscape';
  const isDesktop = layoutMode === 'desktop' || layoutMode === 'ultrawide';
  const isCompactLandscape = layoutMode === 'mobile_landscape' || (orientation === 'landscape' && height <= 540);
  const isCompactPortrait = layoutMode === 'mobile_portrait';
  const isSmallHeight = height <= 520;

  const outerPadX = isCompactLandscape ? 10 : isCompactPortrait ? 12 : 20;
  const outerPadY = isCompactLandscape ? 8 : isCompactPortrait ? 12 : 20;
  const availWidth = Math.max(220, width - safeArea.left - safeArea.right - outerPadX * 2);
  const availHeight = Math.max(220, height - safeArea.top - safeArea.bottom - outerPadY * 2);

  const maxModalWidthPx = isCompactLandscape
    ? Math.min(availWidth, 760)
    : isCompactPortrait
    ? Math.min(availWidth, 460)
    : isTablet
    ? Math.min(availWidth, 720)
    : Math.min(availWidth, 820);

  const maxModalHeightPx = isCompactLandscape
    ? availHeight
    : isCompactPortrait
    ? Math.min(availHeight, 760)
    : Math.min(availHeight, 740);

  return {
    width,
    height,
    dpr: Number.isFinite(dpr) && dpr > 0 ? dpr : 1,
    aspectRatio,
    aspectBucket: classifyAspectRatioBucket(aspectRatio),
    orientation,
    layoutMode,
    isTouchCapable,
    isMobile,
    isTablet,
    isDesktop,
    isCompactLandscape,
    isCompactPortrait,
    isSmallHeight,
    safeArea,
    touchTargetMinPx: isTouchCapable || isMobile ? 44 : 40,
    actionBarHeightPx: isCompactLandscape ? 54 : isCompactPortrait ? 64 : 68,
    outerPadX,
    outerPadY,
    maxModalWidthPx,
    maxModalHeightPx,
    reducedMotion,
  };
}

/**
 * Computes responsive 3D camera framing parameters for operator, weapon, and gift showcases
 * across mobile portrait, mobile landscape, tablet, desktop, and ultrawide screens.
 */
export function computeCinematicCameraPreset(
  layoutMode: PresentationLayoutMode,
  subject: 'operator' | 'weapon' | 'gift' | 'intro'
): CinematicCameraPreset {
  if (subject === 'operator') {
    switch (layoutMode) {
      case 'mobile_portrait':
        return { fov: 46, distance: 3.85, targetY: 1.02, offsetX: 0 };
      case 'mobile_landscape':
        return { fov: 40, distance: 3.15, targetY: 1.08, offsetX: -0.25 };
      case 'tablet_portrait':
        return { fov: 42, distance: 3.55, targetY: 1.04, offsetX: 0 };
      case 'tablet_landscape':
        return { fov: 38, distance: 3.25, targetY: 1.06, offsetX: -0.18 };
      case 'ultrawide':
        return { fov: 35, distance: 3.1, targetY: 1.08, offsetX: -0.35 };
      default:
        return { fov: 37, distance: 3.2, targetY: 1.06, offsetX: -0.2 };
    }
  }
  if (subject === 'weapon') {
    switch (layoutMode) {
      case 'mobile_portrait':
        return { fov: 44, distance: 2.35, targetY: 0.05, offsetX: 0 };
      case 'mobile_landscape':
        return { fov: 38, distance: 1.85, targetY: 0.02, offsetX: 0 };
      default:
        return { fov: 36, distance: 1.95, targetY: 0.02, offsetX: 0 };
    }
  }
  if (subject === 'gift') {
    switch (layoutMode) {
      case 'mobile_portrait':
        return { fov: 44, distance: 2.8, targetY: 0.25, offsetX: 0 };
      case 'mobile_landscape':
        return { fov: 38, distance: 2.35, targetY: 0.18, offsetX: -0.2 };
      default:
        return { fov: 36, distance: 2.5, targetY: 0.2, offsetX: 0 };
    }
  }
  // intro
  switch (layoutMode) {
    case 'mobile_portrait':
      return { fov: 50, distance: 4.4, targetY: 1.08, offsetX: 0 };
    case 'mobile_landscape':
      return { fov: 42, distance: 3.5, targetY: 1.12, offsetX: 0 };
    default:
      return { fov: 40, distance: 3.8, targetY: 1.1, offsetX: 0 };
  }
}

function readSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function metricsFromLiveViewport(
  vp: MobileViewportMetrics,
  reducedMotion: boolean
): PresentationMetrics {
  const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1;
  return classifyPresentationLayout(
    vp.width,
    vp.height,
    vp.isTouchCapable,
    vp.safeArea,
    dpr,
    reducedMotion
  );
}

/**
 * React hook that stays synchronized with live viewport resize, visualViewport changes,
 * orientation changes, safe-area insets, and prefers-reduced-motion.
 */
export function useResponsivePresentation(
  reducedMotionOverride?: boolean
): PresentationMetrics {
  const [sysReduced, setSysReduced] = useState<boolean>(() => readSystemReducedMotion());
  const [vp, setVp] = useState<MobileViewportMetrics>(() => readLiveViewportMetrics());

  useEffect(() => {
    const unsub = subscribeMobileViewport(null, (next) => {
      setVp(next);
    });
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
      const onChange = () => setSysReduced(mql.matches);
      onChange();
      mql.addEventListener?.('change', onChange);
      return () => {
        unsub();
        mql.removeEventListener?.('change', onChange);
      };
    }
    return unsub;
  }, []);

  return metricsFromLiveViewport(vp, Boolean(reducedMotionOverride || sysReduced));
}
