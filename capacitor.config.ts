/**
 * OPERATION ZERO — Capacitor Android Play Store Configuration
 *
 * Packages the production Vite bundle (`dist/`) inside an official Android App Bundle (.aab)
 * using Android System WebView (Chromium) with HTTPS origin isolation, immersive landscape
 * presentation, hardware back-button routing, and zero localhost/LAN exposure in release builds.
 *
 * Build workflow (on a machine with Android SDK 36 + JDK 17+):
 *   1. VITE_APP_ENV=production VITE_API_BASE_URL=https://api.operationzero.gg VITE_SOCKET_URL=https://api.operationzero.gg npm run build
 *   2. npx cap sync android
 *   3. cd android && ./gradlew bundleRelease
 */
export interface OperationZeroCapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  backgroundColor?: string;
  server?: {
    androidScheme?: 'https' | 'http';
    hostname?: string;
    cleartext?: boolean;
    allowNavigation?: string[];
  };
  android?: {
    allowMixedContent?: boolean;
    captureInput?: boolean;
    webContentsDebuggingEnabled?: boolean;
    backgroundColor?: string;
  };
  plugins?: Record<string, Record<string, unknown>>;
}

const isProductionRelease =
  process.env.VITE_APP_ENV === 'production' || process.env.NODE_ENV === 'production';

const config: OperationZeroCapacitorConfig = {
  appId: process.env.ANDROID_PACKAGE_NAME || 'gg.operationzero.fps',
  appName: 'OPERATION ZERO',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#050811',
  server: {
    androidScheme: 'https',
    hostname: 'app.operationzero.gg',
    // Strictly forbid cleartext HTTP in production Play Store builds
    cleartext: !isProductionRelease,
    allowNavigation: [
      '*.operationzero.gg',
      'accounts.google.com',
      '*.firebaseapp.com',
      '*.googleapis.com',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: !isProductionRelease,
    backgroundColor: '#050811',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#050811',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    Keyboard: {
      resize: 'none',
      style: 'DARK',
    },
    StatusBar: {
      overlaysWebView: true,
      style: 'DARK',
      backgroundColor: '#050811',
    },
  },
};

export default config;
