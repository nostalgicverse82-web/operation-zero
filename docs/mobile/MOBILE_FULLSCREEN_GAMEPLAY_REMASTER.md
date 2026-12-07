# OPERATION ZERO — Mobile Fullscreen Landscape & Touch Gameplay Remaster

## 1. Root Cause of the Partial-Screen / Black-Region Rendering Bug

Inspection of the live Three.js + React viewport pipeline uncovered three interacting causes behind the large black empty region previously visible beneath the 3D view on Android landscape screens:

1. **Stale Inline Canvas CSS Pixel Dimensions (`src/App.tsx`, `src/performance/AdaptiveGraphicsManager.ts`)**:
   - On initial mount, `renderer.setSize(window.innerWidth, window.innerHeight)` wrote fixed pixel dimensions into `renderer.domElement.style.width` and `renderer.domElement.style.height`.
   - Subsequent resize and dynamic-resolution updates called `renderer.setSize(w, h, false)` (`updateStyle = false`), updating the WebGL drawing buffer while leaving inline CSS `style.width` / `style.height` frozen at pre-rotation or pre-fullscreen dimensions.
2. **Static `100vh` (`h-screen`) Root Container (`src/App.tsx`, `src/index.css`)**:
   - `<main>` previously used `w-screen h-screen` (`100vh`) instead of dynamic viewport height (`100dvh` / `window.visualViewport.height`), causing misalignment whenever Android Chrome collapsed or revealed its URL bar or rotated orientations.
3. **Incomplete Viewport Event Subscriptions**:
   - `App.tsx` previously listened only to `window.resize`, missing `window.visualViewport` (`resize`/`scroll`), `orientationchange`, `fullscreenchange`/`webkitfullscreenchange`, `visibilitychange`, and `ResizeObserver` on the canvas mount container (plus delayed settlement frames needed while mobile browsers animate orientation transitions).

### Fix Applied
- Added `.oz-game-canvas` (`position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none;`) in `src/index.css` and switched `<main>` to a fixed dynamic-viewport root (`var(--oz-vh, 100dvh)`).
- Updated `App.tsx` to assign `renderer.domElement.className = 'oz-game-canvas'` and always call `renderer.setSize(w, h, false)` against true container / `visualViewport` dimensions.
- Updated `AdaptiveGraphicsManager.applyToMainRenderer` to verify both pixel ratio AND drawing-buffer dimensions (`canvas.width`/`canvas.height`) against the live viewport.
- Built `src/mobile/MobileViewportManager.ts` (`subscribeMobileViewport`) observing `window.resize`, `visualViewport.resize`, `orientationchange`, `fullscreenchange`, `webkitfullscreenchange`, `visibilitychange`, and `ResizeObserver` with delayed settlement passes (`80ms`, `240ms`) to sync `camera.aspect`, `camera.updateProjectionMatrix()`, renderer drawing buffer, and HUD overlay synchronously.

---

## 2. Fullscreen & Landscape Orientation Architecture

- **User-Gesture Triggered Immersion**: Entering gameplay on mobile (`startTrainingRange` / `startMultiplayerMode`) invokes `requestMobileFullscreenLandscape()` inside the user click/tap gesture, requesting `document.documentElement.requestFullscreen({ navigationUI: 'hide' })` (with `webkitRequestFullscreen` fallback) and `screen.orientation.lock('landscape')` where supported.
- **Browser Permission & No-Loop Safety**: Requests are throttled and wrapped safely so browsers or iframes that decline fullscreen or orientation lock never throw unhandled rejections or trigger retry loops.
- **Portrait Interruption & Seamless Recovery (`PortraitOrientationGate`)**:
  - When a mobile device rotates to portrait mid-match, `PortraitOrientationGate` appears automatically with a clear "ROTATE DEVICE TO LANDSCAPE" prompt, an explicit `FULLSCREEN & LANDSCAPE` CTA, and a `Continue in Current View` fallback.
  - While the portrait gate is active, local combat/movement inputs are suspended cleanly (`SharedTouchInput.clearAll()`, held keys/mouse cleared) while match state (`shellState === 'playing'`, weapon, ammo, kills, position) remains 100% intact. Rotating back to landscape dismisses the gate automatically and restores full-viewport combat immediately.

---

## 3. Dedicated Mobile Landscape Gameplay HUD (Desktop Preserved)

- **Compact Safe-Area Top Bar (`src/ui/HUD.tsx`)**:
  - **Top-Left**: Compact Pause button + crisp HP readout, bar, and 5 shield segments (plus optional Radar toggle inside the gear drawer).
  - **Top-Center**: Compact Mode short code, match timer, and eliminations / team score / Gun Game stage.
  - **Top-Right**: Active weapon silhouette + weapon code + `ammo / reserve` + reload state (tappable to open the landscape-safe loadout switcher) + collapsible Utility Gear Drawer (Edit HUD, Fullscreen toggle, Mute, Respawn, Radar toggle, Live Armory, Training drills, and collapsed-by-default Dev Telemetry).
- **Desktop Clutter Removed from Mobile HUD**:
  - `CAM: 1P FIRST-PERSON [V]` and `RIFLE: READY [H]` floating pills in `src/App.tsx` are strictly gated to desktop (`!isMobileGameplayMode`), keeping mobile in clean 1P camera mode by default while preserving desktop 1P/3P and holster controls untouched.
  - Permanent FPS / RTT / Jitter / Packet Loss diagnostics are hidden from ordinary mobile gameplay and remain collapsed inside the Dev Telemetry accordion.

---

## 4. Responsive Two-Thumb Touch Controls & Multi-Touch Ownership

- **Pure Responsive Touch Layout Solver (`computeResponsiveTouchGeometry` in `src/mobile/MobileViewportManager.ts`)**:
  - Reactively subscribes to live viewport width, height, and CSS `env(safe-area-inset-*)` values (`--oz-sat`, `--oz-sar`, `--oz-sab`, `--oz-sal`).
  - Scales joystick diameter and action button diameters proportionally to both viewport width and height while preserving `>= 44px` comfortable touch targets.
  - Clamps all controls strictly inside safe-area bounds below the top HUD bar and runs deterministic circle separation so no two visible action buttons (`Fire`, `ADS`, `Jump`, `Slide`, `Crouch`, `Reload`, `Swap`) can clip or overlap across `800×360`, `915×412`, `1080×480`, or tablets.
  - Preserves an open central & upper-right camera look/aim touch zone and hides `Swap` when weapon switching is mode-locked.
- **Strict Per-Control Pointer Ownership (`src/ui/TouchControlsOverlay.tsx`)**:
  - Independent pointer IDs tracked for `joystickPointerId`, `lookPointerId`, `firePointerId`, `adsPointerId`, `jumpPointerId`, and `slidePointerId` via `claimControlPointer`, `releaseControlPointer`, and `releasePointerAcrossAllControls`.
  - Every hold control handles `onPointerUp`, `onPointerCancel`, and `onLostPointerCapture`, plus global `pointercancel` / zero-finger `touchend` / `blur` / `visibilitychange` safety sweeps to prevent stuck inputs.
  - Non-passive `touchmove` scroll prevention on the active gameplay overlay prevents Android Chrome page scroll and pull-to-refresh during thumb drags.
  - Primary `Fire` supports tap, hold continuous fire, and simultaneous drag-to-aim.

---

## 5. Files Modified / Created

- `src/mobile/MobileViewportManager.ts` *(new)* — Pure viewport/orientation classification, responsive safe-area zero-overlap touch geometry solver, multi-touch pointer ownership state machine, fullscreen/orientation helpers, and unified viewport event subscriber.
- `src/mobile/__tests__/mobileGameplay.test.ts` *(new)* — Automated unit tests for viewport classification, portrait gate logic, safe-area & zero-overlap layout guarantees across all 5 presets × 4 viewports, left-handed mirroring, and multi-touch pointer ownership isolation.
- `src/index.css` — Exposed `--oz-sat/sar/sab/sal` safe-area variables, `--oz-vh` dynamic viewport sizing, and `.oz-game-canvas` full-bleed lock.
- `src/performance/AdaptiveGraphicsManager.ts` — Ensured `applyToMainRenderer` always syncs WebGL drawing buffer dimensions when viewport dimensions or pixel ratio diverge.
- `src/App.tsx` — Wired `subscribeMobileViewport`, full-bleed canvas sizing, user-gesture mobile fullscreen/landscape entry, portrait input suspension without match reset, and desktop-only gating of `CAM: 1P` / `RIFLE: READY` pills.
- `src/ui/HUD.tsx` — Switched mobile HUD detection to reactive `MobileViewportManager`, added safe-area top bar insets, added compact weapon silhouette in top-right ammo chip, kept Dev Telemetry collapsed by default on mobile, and scaled sniper scope overlay safely to short landscape heights.
- `src/ui/TouchControlsOverlay.tsx` — Upgraded `PortraitOrientationGate` (match-preserved messaging) and `TouchControlsOverlay` (live reactive viewport geometry, strict per-control pointer ownership, non-passive `touchmove` lock, unified obsidian/cyan/gold visual styling).

---

## 6. Verification Results (Honest Scope)

### Automated Unit Tests
- `npx tsx --test src/mobile/__tests__/mobileGameplay.test.ts src/performance/__tests__/performanceEngine.test.ts` — **17/17 PASS** (0 failures).

### Live Headless Chromium Multi-Viewport Browser Verification (`playwright-cli`)
*Note: Tested in headless Chromium simulated mobile viewports on desktop Linux (not on a physical Android handset).*
- **`800×360` (Narrow Landscape Phone)**:
  - Verified live 3D Training Range renders edge-to-edge (`scrollHeight === innerHeight === 360`), zero black bottom region, zero clipped or overlapping touch controls (`clipped: []`, `overlaps: []`), zero `CAM: 1P` / `RIFLE: READY` / permanent FPS telemetry.
  - Verified live touch interaction: `Fire` decremented ammo (`30 -> 29`), `Swap` switched active weapon (`M416 -> KRISS`).
  - Verified clicking `COMBAT RANGE START >>` invoked Chromium fullscreen cleanly.
- **`915×412` (Mid Android Landscape)**:
  - Verified `canvasCssW === 915`, `canvasCssH === 412`, `canvasTop === 0`, `canvasBottom === 412` (100% viewport fill), `clipped: []`.
- **`1080×480` (Wide Android Landscape)**:
  - Verified `canvasCssW === 1080`, `canvasCssH === 480`, `hasTouch: true`, `hasCamPill: false`, `clipped: []`.
- **Mid-Match Portrait Interruption (`412×915`) & Landscape Recovery (`915×412`)**:
  - Verified `portrait-orientation-gate` appeared automatically mid-match (`state: "playing"`), cleared safely on rotation back to `915×412`, and preserved active match & equipped weapon (`KRISS`).
- **Desktop Preservation (`1280×720`)**:
  - Verified Desktop HUD restored cleanly (`hasTouch: false`, `hasCamPill: true`, `hasHolsterPill: true`).
- **Console Audit**: **0 console errors, 0 warnings.**

### Recommended Manual Verification on Physical Android Device
1. Open OPERATION ZERO in Android Chrome in portrait mode, tap **COMBAT RANGE START >>** or **QUICK (FFA)**, and confirm fullscreen + landscape orientation lock engage cleanly with zero black bar underneath the 3D scene.
2. Test simultaneous two-thumb combat (left thumb moving/sprinting + right thumb aiming/firing + jump/slide/crouch/reload/swap) and confirm zero accidental browser scroll or stuck buttons.
3. Rotate physically to portrait mid-match and back to landscape to confirm the rotate overlay pauses input cleanly and resumes the exact match state.
4. Swipe down to exit fullscreen and confirm the viewport resizes cleanly to the browser's visible area with zero clipped controls.
