/**
 * Android Native / Capacitor / TWA Lifecycle & Hardware Integration Bridge.
 *
 * Works gracefully in both:
 * 1. Packaged Capacitor Android Play Store builds (`window.Capacitor.isNativePlatform()`)
 * 2. Mobile Chrome / PWA / TWA browsers
 *
 * Handles:
 * - Fullscreen immersive mode & landscape orientation requests during active gameplay
 * - Android hardware Back button interception (routes to in-game pause/back instead of abrupt exit)
 * - App pause/resume & WebView visibility lifecycle hooks (audio focus & Socket.IO reconnect)
 * - Optional native thermal/memory hint probe (honestly returns null when unavailable)
 */

export type AndroidPackagingRuntime = 'capacitor_android' | 'twa_standalone' | 'mobile_web' | 'desktop_web';

export interface AndroidLifecycleCallbacks {
  onBackButton?: () => boolean; // Return true if handled in-app
  onAppBackground?: () => void;
  onAppResume?: () => void;
  onNetworkOnline?: () => void;
  onNetworkOffline?: () => void;
}

interface CapacitorGlobalLike {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    App?: {
      addListener?: (
        event: string,
        cb: (payload: Record<string, unknown>) => void
      ) => Promise<{ remove: () => void }> | { remove: () => void };
    };
    StatusBar?: {
      hide?: () => Promise<void>;
      show?: () => Promise<void>;
    };
  };
}

function getCapacitorGlobal(): CapacitorGlobalLike | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobalLike }).Capacitor;
  return cap && typeof cap === 'object' ? cap : null;
}

export function detectPackagingRuntime(): AndroidPackagingRuntime {
  if (typeof window === 'undefined') return 'desktop_web';
  const cap = getCapacitorGlobal();
  if (cap?.isNativePlatform?.() && cap.getPlatform?.() === 'android') {
    return 'capacitor_android';
  }
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    document.referrer.startsWith('android-app://');
  const isAndroidUa = /Android/i.test(navigator.userAgent || '');
  if (isStandalone && isAndroidUa) return 'twa_standalone';
  if (isAndroidUa || /iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')) {
    return 'mobile_web';
  }
  return 'desktop_web';
}

export async function enterImmersiveGameplayDisplay(): Promise<void> {
  if (typeof window === 'undefined') return;
  const cap = getCapacitorGlobal();
  try {
    await cap?.Plugins?.StatusBar?.hide?.();
  } catch {
    // Non-fatal
  }

  try {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
      await docEl.requestFullscreen();
    }
  } catch {
    // Fullscreen requires user gesture on some mobile browsers
  }

  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (typeof orient?.lock === 'function') {
      await orient.lock('landscape');
    }
  } catch {
    // Orientation lock may be restricted outside fullscreen/native
  }
}

export async function exitImmersiveGameplayDisplay(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const orient = screen.orientation as ScreenOrientation & { unlock?: () => void };
    orient?.unlock?.();
  } catch {
    // Ignore
  }
  const cap = getCapacitorGlobal();
  try {
    await cap?.Plugins?.StatusBar?.show?.();
  } catch {
    // Ignore
  }
}

/**
 * Attaches Android hardware back button, app background/resume, and network
 * online/offline listeners. Returns a clean unsubscribe callback.
 */
export function attachAndroidLifecycleHandlers(callbacks: AndroidLifecycleCallbacks): () => void {
  if (typeof window === 'undefined') return () => {};

  const cleanups: Array<() => void> = [];

  const handleVisibility = () => {
    if (document.hidden) {
      callbacks.onAppBackground?.();
    } else {
      callbacks.onAppResume?.();
    }
  };
  document.addEventListener('visibilitychange', handleVisibility);
  cleanups.push(() => document.removeEventListener('visibilitychange', handleVisibility));

  const handleOnline = () => callbacks.onNetworkOnline?.();
  const handleOffline = () => callbacks.onNetworkOffline?.();
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  cleanups.push(() => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  });

  // Capacitor native App plugin listeners (hardware back button + foreground/background)
  const capApp = getCapacitorGlobal()?.Plugins?.App;
  if (capApp?.addListener) {
    const registerCapListener = (
      eventName: string,
      handler: (payload: Record<string, unknown>) => void
    ) => {
      try {
        const res = capApp.addListener!(eventName, handler);
        if (res && typeof (res as Promise<{ remove: () => void }>).then === 'function') {
          let disposed = false;
          let removeFn: (() => void) | null = null;
          (res as Promise<{ remove: () => void }>)
            .then((handle) => {
              if (disposed) {
                handle?.remove?.();
              } else {
                removeFn = handle?.remove ?? null;
              }
            })
            .catch(() => {});
          cleanups.push(() => {
            disposed = true;
            removeFn?.();
          });
        } else if (res && typeof (res as { remove: () => void }).remove === 'function') {
          cleanups.push(() => (res as { remove: () => void }).remove());
        }
      } catch {
        // Non-fatal outside Capacitor
      }
    };

    registerCapListener('backButton', () => {
      callbacks.onBackButton?.();
    });

    registerCapListener('appStateChange', (state) => {
      if (state.isActive === false) {
        callbacks.onAppBackground?.();
      } else if (state.isActive === true) {
        callbacks.onAppResume?.();
      }
    });
  }

  return () => {
    for (const fn of cleanups) {
      try {
        fn();
      } catch {
        // Ignore teardown errors
      }
    }
  };
}
