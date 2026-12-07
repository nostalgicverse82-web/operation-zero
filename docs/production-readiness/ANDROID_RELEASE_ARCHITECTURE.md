# OPERATION ZERO — Android Google Play Store Release Architecture

## 1. Packaging Strategy: Capacitor Android App Bundle (`.aab`)
OPERATION ZERO selects **Capacitor Android** (`capacitor.config.ts`, `android/app/build.gradle`) as its primary Play Store packaging architecture, paired with Digital Asset Links (`GET /.well-known/assetlinks.json`) for verified Android App Links / optional TWA parity:

- **Why Capacitor over bare TWA**:
  - Bundles core Vite UI/engine assets locally inside the `.aab` for fast cold boot and zero browser URL bar chrome.
  - Provides deterministic native bridges (`src/mobile/AndroidNativeBridge.ts`) for immersive landscape fullscreen, Android hardware Back-button navigation, audio focus / pause on backgrounding, and Socket.IO reconnection on resume/network restoration.
  - Supports Play App Signing, ABI/density/language splits, and Android System WebView (Chromium WebGL2) with hardware acceleration enabled (`android:hardwareAccelerated="true"`, OpenGL ES 3.0 required).

## 2. Target API & Google Play Compliance
- **`compileSdk 36` / `targetSdk 36` (Android 16)**: Configured in `android/app/build.gradle` to comply with Google Play's August 31, 2026 target API level requirement.
- **`minSdk 24` (Android 7.0+)**: Broad device compatibility while requiring OpenGL ES 3.0 (`glEsVersion="0x00030000"`) so incompatible legacy WebGL1-only GPUs are filtered cleanly at the Play Store catalog level.
- **Minimal Permissions (`android/app/src/main/AndroidManifest.xml`)**: Requests strictly `INTERNET` and `ACCESS_NETWORK_STATE`. No camera, microphone, location, contacts, or storage permissions.
- **Transport Security (`android/app/src/main/res/xml/network_security_config.xml`)**: Enforces `cleartextTrafficPermitted="false"` for release builds so all REST API and WebSocket/Socket.IO connections use HTTPS/WSS exclusively.

## 3. Environment Separation & Production Networking Guardrails
Implemented in `src/networking/runtimeEnv.ts` and `src/networking/apiConfig.ts`:
- **`development`**: Permits `localhost` and private Wi-Fi LAN IPv4 addresses (`192.168.*`, `10.*`, `172.16-31.*`) so mobile testing over local Wi-Fi continues seamlessly.
- **`staging` / `production`**: Strictly rejects `localhost`, `127.0.0.1`, private LAN IPv4 literals, and plaintext `http://`/`ws://` endpoints.
- **Server Hygiene (`server.ts`)**: Enables `app.set('trust proxy', 1)` for reverse-proxied TLS deployments, exposes `GET /api/health` for load-balancer liveness checks, and strips internal LAN IP lists from `/api/server-info` when `NODE_ENV=production`.

## 4. Release Signing & Play Store Upload Workflow
1. Copy `android/keystore.properties.example` to `android/keystore.properties` (excluded from Git in `.gitignore`) and point it to a locally generated upload keystore (never commit `.jks`/`.keystore` files).
2. Configure production environment variables (`VITE_APP_ENV=production`, `VITE_API_BASE_URL=https://api.operationzero.gg`, `VITE_SOCKET_URL=https://api.operationzero.gg`, `ANDROID_SHA256_CERT_FINGERPRINTS`).
3. Build & bundle on an Android SDK 36 + JDK 17+ workstation:
   ```bash
   VITE_APP_ENV=production npm run build
   npx cap sync android
   cd android && ./gradlew bundleRelease
   ```
4. Upload `android/app/build/outputs/bundle/release/app-release.aab` to Google Play Console (Internal Testing -> Closed Testing -> Production) with Play App Signing enabled.
5. Configure Data Safety (account email/callsign, encrypted in transit, account deletion flow) and IARC/ESRB age ratings (teen tactical shooter).
