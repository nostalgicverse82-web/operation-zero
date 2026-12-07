# OPERATION ZERO — Project Ascension Checkpoint
## Universal Mobile Launch System, Landscape Orientation, One-Time Device Consent & Processor-Aware Graphics

**Date:** 2026-11-24
**Scope:** Mobile Portrait Responsive Architecture, Landscape-First Gameplay & Fullscreen Handling, PWA Manifest & Install Experience, One-Time Post-Intro Device Optimization Consent, Honest Hardware Identification, Secure-Context Awareness, and Settings → Device & Performance Integration.

---

## 1. Root Cause of Portrait Mobile Layout Issue
- In `src/ui/MainMenu.tsx`, `isMobilePortrait = isMobileViewport && !isMobileLandscape` was computed, **but** the Lobby's Column 1 (`<aside>` left navigation rail, `min-w-[76px]`), Lobby's Column 2 (`Active Loadout Weapon Slots`, `min-w-[112px]`), and non-Armory Subpage `<aside>` rail (`min-w-[76px]`) remained permanently rendered in Portrait orientation.
- On a `390×844` portrait phone screen, those two desktop-style sidebars stole `188px` of horizontal space, crushing the 3D Operator Showcase, telemetry stats, arena/mode selectors, and launch actions into a `~202px` vertical sliver while simultaneously rendering the `mobile-bottom-dock` at the bottom.
- In addition, the Lobby's portrait 4-slot horizontal quick switcher had an inverted guard (`!isMobileViewport`), hiding it precisely when portrait mobile users needed it.

## 2. Portrait Mobile Responsive Architecture
- **Lobby (`390×844` Portrait)**:
  - Hidden Column 1 `<aside>` and Column 2 vertical loadout sidebar when `isMobilePortrait` is true.
  - Full `390px` width dedicated to the 3D Operator Showcase (`Vanguard MK-IX Aegis` / `Kuro-Oni MK-X Shogun` holding the active weapon) with unobstructed `OPERATOR | WEAPON RIG` toggle and a non-overlapping bottom-right `⛶ LANDSCAPE` immersive gesture trigger.
  - Replaced Column 2 with an ergonomic horizontal 4-slot loadout switcher (`S1 · M416` .. `S4 · M870`), compact 4-stat single-row telemetry bar, horizontally scrollable Map and Game Mode pills, 2×2 tactical action cards, full-width `COMBAT RANGE START >>`, and safe-area-padded 5-button `mobile-bottom-dock` (`LOBBY | ARMORY | STORE | LOADOUT | MENU`).
- **Subpages (`Armory`, `Marketplace`, `Loadout`, `Gunsmith`, `Locker`, `Missions`, `Profile`, `Ranks`, `Settings`)**:
  - Hidden the left `<aside>` rail on `isMobilePortrait` so all subpages receive 100% viewport width with horizontal in-page tabs (Settings 12-tab strip, Locker category strip) and slide-out `mobile-nav-drawer` access.
- **Preservation**: Desktop (`1440×900`) and Mobile Landscape (`844×390`) layouts remain 100% unchanged.

## 3. Startup Intro Adaptation
- `src/ui/StartupIntroOverlay.tsx` uses `useResponsivePresentation()` to adapt typography scale, spacing, and 3D framing cleanly across Portrait (9:16) and Landscape (16:9 / 20:9) viewports with zero horizontal overflow and an always-reachable Skip button.

## 4. Landscape-First Orientation & Fullscreen Handling
- Upgraded `requestMobileFullscreenLandscape` in `src/mobile/MobileViewportManager.ts` to return a verified `ImmersiveLandscapeResult` (`fullscreenActive`, `orientationLocked`, `isLandscapeNow`, `fallbackRequired`, `reason`).
- Triggered only from genuine user gestures (`⛶ LANDSCAPE`, `FULLSCREEN LANDSCAPE MODE` in the drawer, header fullscreen control, or Rotate Gate CTA). Never retries in a loop and never pretends orientation lock succeeded when a browser tab rejects `screen.orientation.lock('landscape')`.
- Updated `PortraitOrientationGate` in `src/ui/TouchControlsOverlay.tsx` and `src/App.tsx` to display `ROTATE YOUR DEVICE TO LANDSCAPE` with honest browser status feedback (`data-testid="portrait-gate-status"`), preserving active match state and restoring automatically when rotated to landscape.

## 5. PWA Manifest, Icons & Installability
- Created standards-compliant `/public/manifest.webmanifest` (`id: "/"`, `name: "OPERATION ZERO"`, `short_name: "OP ZERO"`, `display: "standalone"`, `display_override: ["fullscreen", "standalone"]`, `orientation: "landscape"`, separate `"any"` and `"maskable"` PNG icons).
- Generated genuine PNG icon binaries:
  - `/public/pwa-192x192.png`
  - `/public/pwa-512x512.png`
  - `/public/pwa-maskable-512x512.png` (15% safe-zone padding)
  - `/public/apple-touch-icon.png` (180×180 for iOS Safari)
- Added lightweight network-first `/public/sw.js` (never intercepts `/api/` or `/socket.io/`), registered in `src/main.tsx` only on secure contexts (`window.isSecureContext && 'serviceWorker' in navigator`).
- Added `src/mobile/usePWAInstall.ts` and wired in-app install controls in both `Settings → Device & Performance` and the Mobile Navigation Drawer.
- **Honesty note:** Web browsers do not guarantee landscape launch in an ordinary browser tab via manifest alone; landscape orientation lock applies cleanly when installed as a PWA on supported Android browsers or inside fullscreen mode.

## 6. One-Time Post-Intro Device Information Consent
- Created `src/performance/DeviceConsentManager.ts` (local-only `localStorage` key `oz_device_diagnostics_consent_v1`) and `src/ui/DeviceConsentModal.tsx`.
- Shown **once**, only **after** `StartupIntroOverlay` finishes, and never repeated once the user chooses:
  1. `ALLOW DEVICE DIAGNOSTICS & OPTIMIZE`
  2. `CONTINUE WITH BASIC AUTO OPTIMIZATION`
- Declining **never** blocks gameplay; baseline low-entropy rendering detection and live frame-time calibration remain active.
- Modal adapts cleanly to both Portrait and compact Landscape with sticky, always-reachable action buttons.

## 7. Privacy & On-Device Guarantees
- Strictly on-device by default — detailed device diagnostics are never transmitted to remote telemetry servers.
- Never requests or collects IMEI, device serial numbers, MAC addresses, contacts, files, installed app lists, or precise GPS location.
- Users can change consent (`ALLOW EXTENDED DIAGNOSTICS` / `SWITCH TO BASIC AUTO`), `DELETE SAVED DIAGNOSTICS`, or `RESET GRAPHICS TO AUTO` anytime in `Settings → Device & Performance`.

## 8. Honest Hardware & Browser Signal Reporting
- Reused existing `DeviceProfiler` + `AdaptiveGraphicsManager` (no competing graphics manager).
- High-entropy APIs (`navigator.userAgentData.getHighEntropyValues(['model','platformVersion','architecture','bitness','fullVersionList'])` and WebGPU adapter info) are gated behind explicit consent AND `window.isSecureContext`.
- Strict honest fallback labels — never fabricated:
  - `DEVICE MODEL NOT EXPOSED`
  - `PROCESSOR MODEL NOT EXPOSED BY BROWSER`
  - `GPU INFORMATION LIMITED BY BROWSER` / `GPU MODEL NOT EXPOSED BY BROWSER`
  - `~4 GB (Approximate Browser Hint)` / `Unknown in this browser`

## 9. Secure Context Awareness (HTTPS vs. LAN HTTP)
- Added pure `evaluateSecureContextCapabilities()` in `src/performance/DeviceConsentManager.ts`.
- Automatically detects non-secure LAN HTTP origins (such as `http://192.168.x.x:3000`) and clearly documents browser-restricted APIs (`navigator.deviceMemory`, high-entropy UA Client Hints, WebGPU, Service Worker / PWA install) without breaking gameplay or crashing.
- **HTTPS Setup Note for Mobile Testing:** To test full UA Client Hints, WebGPU, and Android PWA home-screen installation on a physical phone, serve OPERATION ZERO over HTTPS (for example via a local reverse proxy / Caddy / mkcert TLS certificate or deployed HTTPS URL).

## 10. Processor/GPU-Aware Performance Profiles
- Preserved and connected existing multi-signal processor/GPU classification in `src/performance/DeviceProfiler.ts` and `src/performance/AdaptiveGraphicsManager.ts`:
  - 4GB Android devices receive OOM-safe `safe_mobile` budgets.
  - Same-RAM 6GB Android phones with different GPUs (e.g., `Mali-G52 MC2` vs. `Adreno 642L` vs. `Adreno 740`) receive genuinely distinct hardware categories (`entry_level_mobile` vs. `mid_range_mobile` vs. `high_end_mobile`) and rendering profiles (`safe_mobile` vs. `balanced_mobile` vs. `high_mobile`).
  - Dedicated RTX 3060 desktop GPUs classify as `high_end_desktop_gpu` (`desktop_ultra` / `desktop_high`) without mobile throttling.
  - Optional manual processor family override remains available in `Settings → Device & Performance`.

## 11. Settings → Device & Performance Interface
- Upgraded `src/ui/DeviceIntelligencePanel.tsx` with:
  - Diagnostics Consent & On-Device Privacy control card (`ALLOW` / `SWITCH TO BASIC AUTO`, `DELETE SAVED DIAGNOSTICS`).
  - Secure Context (HTTPS vs. LAN HTTP) transparency banner.
  - PWA Install card (`INSTALL OPERATION ZERO APP` when `beforeinstallprompt` fires, or honest browser/iOS guidance).
  - Honest verified / approximate / unavailable hardware readouts + manual graphics and processor overrides + `RESET GRAPHICS TO AUTO`.

## 12. Preserved Systems
- Unchanged: Desktop (`1440×900`) 3-column Lobby, Mobile Landscape (`844×390`) Lobby, Vanguard MK-IX Aegis & Kuro-Oni MK-X Shogun 3D models, 92-weapon catalogue/skins/stats, original 1P camera, 3P mode, multiplayer backend, wallet/account system, Owner Command Center, and personalized gift animations.

## 13. Modified & Created Files
- **Created:**
  - `/public/manifest.webmanifest`
  - `/public/sw.js`
  - `/public/pwa-192x192.png`, `/public/pwa-512x512.png`, `/public/pwa-maskable-512x512.png`, `/public/apple-touch-icon.png`
  - `/src/mobile/usePWAInstall.ts`
  - `/src/performance/DeviceConsentManager.ts`
  - `/src/ui/DeviceConsentModal.tsx`
  - `/src/tests/launch_orientation_device_consent.test.ts`
  - `/docs/project-ascension/LAUNCH_ORIENTATION_AND_DEVICE_INTELLIGENCE.md`
- **Modified:**
  - `/index.html`, `/src/main.tsx`, `/src/App.tsx`
  - `/src/mobile/MobileViewportManager.ts`
  - `/src/performance/DeviceProfiler.ts`, `/src/performance/AdaptiveGraphicsManager.ts`
  - `/src/ui/StartupIntroOverlay.tsx`, `/src/ui/TouchControlsOverlay.tsx`, `/src/ui/DeviceIntelligencePanel.tsx`, `/src/ui/MainMenu.tsx`
  - `/src/tests/universal_device_controller.test.ts`

## 14. Automated Unit Tests Executed & Passed
- Command: `npx --yes tsx --test src/performance/__tests__/performanceEngine.test.ts src/tests/universal_processor_performance.test.ts src/tests/universal_device_controller.test.ts src/tests/launch_orientation_device_consent.test.ts`
- Result: **39/39 tests passed, 0 failed** (7 suites).

## 15. Build & TypeScript Verification
- `compile_applet` (`npm run build`): **Succeeded**.
- `lint_applet` (`tsc --noEmit`): **0 errors**.

## 16. Live Headless Chromium Verification (Simulated Viewports)
Verified visually via captured screenshots and live DOM assertions on `http://localhost:3000`:
- **Portrait (`390×844`) Startup Intro & Consent**: `docOverflow: false`, consent modal opens once after intro with both action buttons inside viewport, persists to `localStorage`, and does **not** reappear after reload.
- **Portrait (`390×844`) Lobby**: Desktop `<aside>` and Column 2 hidden, 3D Operator canvas expanded to full `390px` width, `⛶ LANDSCAPE` positioned cleanly at bottom-right with zero overlap against the 3D toolbar, 4-slot weapon strip + 4-stat row + map/mode pills + `COMBAT RANGE START >>` + 5-button bottom dock visible with `docOverflow: false`.
- **Portrait (`390×844`) Settings → Device & Performance**: Full-width panel, Diagnostics Consent & Privacy card, Secure Context banner, and PWA Install card visible with `docOverflow: false`.
- **Mobile Landscape (`844×390`) Lobby**: Existing landscape layout preserved (`asideVisibleInLandscape: true`, `docOverflow: false`).
- **Desktop (`1440×900`) Lobby**: Full 3-column desktop hub preserved (`asideVisible: true`, `loadoutVisible: true`, `portraitBtnHiddenOnDesktop: true`, `docOverflow: false`).
- **Training Range (`?autostart=1`, `844×390`)**: Launched cleanly with 1 active 3D WebGL canvas, menu closed, `0` console errors, `0` warnings.
- **PWA Assets**: HTTP `200` confirmed for `/manifest.webmanifest`, `/sw.js`, `/pwa-192x192.png`, `/pwa-512x512.png`, `/pwa-maskable-512x512.png`, `/apple-touch-icon.png`.

## 17. Real-Device Verification Boundary (Honest Separation)
- All browser verification above was performed in automated headless Chromium (SwiftShader software WebGL) at simulated mobile and desktop viewports.
- **Not yet tested on physical hardware by the AI agent:** Physical Android Chrome fullscreen + `screen.orientation.lock('landscape')`, real Adreno/Mali/RTX 3060 GPU telemetry, Android PWA home-screen install flow over HTTPS, and physical touch-screen rotation transitions.

## 18. Known Browser Platform Constraints
- Ordinary Android/iOS browser tabs cannot silently force hardware screen rotation without fullscreen or PWA standalone mode; the Rotate Fallback screen and explicit `⛶ LANDSCAPE` button handle this gracefully.
- Serving over `http://192.168.x.x:3000` (non-secure LAN HTTP) disables browser `navigator.deviceMemory`, high-entropy Client Hints, WebGPU, and Service Worker install until served over HTTPS.
- Browser privacy policies intentionally hide exact mobile CPU/SoC model strings; OPERATION ZERO displays `PROCESSOR MODEL NOT EXPOSED BY BROWSER` and relies on GPU renderer + WebGL capabilities + manual processor hint + runtime frame pacing.

## 19. Recommended Next Physical-Device Checks
1. Open OPERATION ZERO on an Android phone in portrait (`Chrome`) over HTTPS or LAN and confirm zero desktop-squeeze, clean one-time consent prompt, and responsive Lobby/Armory/Settings navigation.
2. Tap `⛶ LANDSCAPE` or `COMBAT RANGE START >>` and confirm fullscreen landscape lock or clean `ROTATE YOUR DEVICE TO LANDSCAPE` fallback.
3. On HTTPS Android Chrome, install the PWA via `Settings → Device & Performance` or browser menu and verify standalone landscape launch.
4. On the RTX 3060 PC, open `Settings → Device & Performance` and confirm RTX 3060 GPU recognition and `desktop_ultra` / `desktop_high` profile selection.

## 20. Session Status
- Complete, compiled, type-checked, unit-tested (39/39), visually inspected in Chromium across Portrait/Landscape/Desktop/Gameplay, and checkpoint saved cleanly.
