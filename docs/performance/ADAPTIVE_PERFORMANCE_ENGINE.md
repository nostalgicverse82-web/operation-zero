# OPERATION ZERO — ADAPTIVE PERFORMANCE ENGINE
## PROJECT ASCENSION — AUTOMATIC DEVICE DETECTION, INTELLIGENT GRAPHICS SCALING & 4GB ANDROID OPTIMIZATION

---

## 1. Executive Summary
OPERATION ZERO now includes a modular, decoupled Adaptive Performance Engine (`src/performance/`) that detects client hardware and WebGL capabilities locally on startup, selects an appropriate 5-tier graphics profile (`SAFE_MOBILE` through `DESKTOP_ULTRA`), enforces safe pixel/VRAM/shadow/LOD/audio budgets across both the main 3D combat renderer and the Armory/Lobby showroom renderer, and adapts dynamically during gameplay using hysteresis-protected frame-time monitoring.

The engine was built specifically to resolve severe lag on 4GB RAM Android devices without degrading OPERATION ZERO's visual identity (Vanguard MK-IX Aegis, Kuro-Oni MK-X Shogun, remastered firearms, Ultra Legendary skins, and arena landmarks) while unlocking full native high-DPI resolution, 4096px soft shadows, and 16x anisotropic filtering on high-end gaming PCs.

---

## 2. Root-Cause Performance Audit (Before Changes)
Inspection of the live runtime (`src/App.tsx`, `src/ui/WeaponPreview3D.tsx`, `src/core/SettingsManager.ts`, `src/world/ArenaBuilder.ts`, `src/world/EnvironmentAssets.ts`, `src/core/AudioManager.ts`) uncovered **seven verified bottlenecks**:

1. **Broken Dynamic Scaler & Dead Resolution Scaling (`src/App.tsx:1953-1957`)**:
   - `stepDynamicPerformanceScaler(dynamicScaler, frameMs, nowMs)` mistakenly passed `nowMs` (a huge millisecond epoch timestamp) as `dtSec`, clamping `dt` to `0.25s` every frame.
   - `App.tsx` never called `renderer.setPixelRatio(...)` when `dynamicScaler.renderScale` or user `settings.renderScale` changed — dynamic resolution scaling was non-functional after initial mount.
2. **Simultaneous Dual-WebGL Rendering in Lobby & Armory (`src/App.tsx:3945-3949`)**:
   - On the Title/Lobby/Armory screen (covered 100% by full-screen UI + `WeaponPreview3D`), `lastHudSyncPerf` was only updated while `shellState !== 'title'`, making `nowPerf - lastHudSyncPerf >= 240` perpetually `true` on real GPUs. Both the full 3D arena renderer and `WeaponPreview3D` rendered simultaneously at full frame rate.
3. **Unbounded Mobile Fill-Rate, MSAA & Shadow Overhead (`src/App.tsx:1241-1262`, `src/ui/WeaponPreview3D.tsx:197,904,929,949`)**:
   - Default `graphicsQuality` was hardcoded to `'medium'` instead of `'auto'`, turning on hardware MSAA (`antialias: true`), `PCFSoftShadowMap`, and 1024×1024 shadows even on 4GB Android phones.
   - `WeaponPreview3D` unconditionally clamped DPR to `2.0x` (4x pixel fill-rate on 3x DPR Android screens) with MSAA + soft shadows enabled.
4. **Artificial High-End PC Ceiling (`src/App.tsx:1252,1342`)**:
   - Desktop PCs were hardcoded to `dprCap = 1.5` and `keyLight.shadow.mapSize.set(1024, 1024)` forever, preventing Desktop High (`2048px`) and Desktop Ultra (`4096px`, 2.0x HiDPI) settings from actually taking effect.
5. **Unnecessary CPU Work on Hidden 1P Local Character Rig (`src/App.tsx:3204-3211`)**:
   - In default 1P camera mode (`localPlayerRig.root.visible === false`), `App.tsx` still ran `updateAnimatedCharacterSuit` and `updateAnimatedWeaponSkinOnGroup` on the hidden 3P rig every frame.
6. **Unbounded Viewmodel VRAM Cache & Hardcoded Remote Actor LOD (`src/App.tsx:1312-1326,3053`)**:
   - `weaponModels` cached every equipped weapon indefinitely without LRU eviction on low-RAM devices.
   - Remote actor animation LOD was fixed at `35m` (`1225`) regardless of hardware tier.
7. **Overly Simplistic Hardware Classifier (`src/core/SettingsManager.ts:928-982`)**:
   - Classified tiers solely from `deviceMemory` + `hardwareConcurrency` + `isMobile` without checking GPU renderer tier, WebGL version, `MAX_TEXTURE_SIZE`, or software rasterizers — allowing integrated-GPU laptops with 16GB RAM to be misclassified as `ultra`.

---

## 3. Architecture Overview (`src/performance/`)
The performance system is cleanly separated into four focused modules:

- **`src/performance/QualityProfiles.ts`**:
  - Defines the 5 ordered profiles (`safe_mobile`, `balanced_mobile`, `high_mobile`, `desktop_high`, `desktop_ultra`) plus user preset modes (`auto`, `safe`, `low`, `medium`, `high`, `ultra`, legacy `very_low`, `custom`).
  - Encodes explicit budgets for target FPS, DPR cap, hard `maxCanvasPixels` budget, MSAA, shadows, shadow map size, shadow update cadence (`shadowUpdateIntervalFrames`), procedural texture cap, anisotropy cap, PBR exposure/reflection balance, particle scaling, remote actor LOD distances & frame-skip cadence, LRU weapon cache size, WebAudio voice cap, and HUD sync interval.
- **`src/performance/DeviceProfiler.ts`**:
  - Probes hardware & WebGL capabilities safely (`probeDeviceCapabilities`) without leaking WebGL contexts (`WEBGL_lose_context` immediately called if a 1×1 probe context is created).
  - Pure, unit-testable `classifyGpuRenderer(rendererRaw, isMobile)` and `classifyDeviceProfile(caps)`.
- **`src/performance/PerformanceMonitor.ts`**:
  - Zero-allocation 60-frame `Float32Array` ring buffer tracking rolling average FPS, average frame time, P95 frame time, worst frame time, spikes (`>45ms`), long frames (`>65ms`), optional `performance.memory` JS heap pressure, and sustained thermal degradation.
  - Implements hysteresis-protected step-down and step-up recovery with warm-up guards (ignores first 2.5s shader compilation / map transitions), cooldowns, and manual-override respect.
- **`src/performance/AdaptiveGraphicsManager.ts`**:
  - Central runtime coordinator linking `DeviceProfiler`, `QualityProfiles`, `PerformanceMonitor`, `SettingsManager`, `App.tsx`, `WeaponPreview3D.tsx`, `ArenaBuilder.ts`, `EnvironmentAssets.ts`, `EffectsPool.ts`, `AudioManager.ts`, and `MainMenu.tsx`.

---

## 4. Device Detection Matrix & Safeguards
| Hardware Class | Signals Checked | Assigned Profile |
|---|---|---|
| Software WebGL (SwiftShader / llvmpipe / WARP) | `isSoftwareRenderer` / `gpuClass === 'software'` | `safe_mobile` (shadows & MSAA off) |
| 4GB or lower Android / Entry Mobile GPU | `isMobile && (effectiveMemoryGb <= 4 \|\| gpuClass === 'low_mobile' \|\| saveData)` | `safe_mobile` |
| 6GB Mid-Range Android (Adreno 620–650 / Mali-G76–G78) | `isMobile && effectiveMemoryGb === 6` or `mid_mobile` | `balanced_mobile` |
| 8GB–12GB+ Flagship Mobile (Adreno 7xx/8xx, Immortalis, Apple A15+/M-series) | `isMobile && gpuClass === 'high_mobile' && maxTextureSize >= 8192` | `high_mobile` |
| Low-Memory Desktop/Laptop (<= 4GB RAM) | `!isMobile && (effectiveMemoryGb <= 4 \|\| cores <= 2)` | `balanced_mobile` |
| Desktop with Integrated GPU (Intel UHD/Iris, AMD Vega — even with 16GB RAM) | `gpuClass === 'integrated_desktop'` | `desktop_high` (never falsely `desktop_ultra`) |
| Mid Dedicated Desktop GPU (GTX 1050/1650, RX 580/6500) | `gpuClass === 'mid_desktop'` | `desktop_high` |
| High-End Dedicated Gaming PC (RTX 2060+/30xx/40xx/50xx, RX 6600+/7xxx, M2+ Pro/Max) | `gpuClass === 'high_desktop' && mem >= 8 && cores >= 6 && WebGL2 && maxTexture >= 8192` | `desktop_ultra` |
| Missing `deviceMemory` / Unknown GPU (Firefox/Safari privacy) | Conservative fallback heuristic | `balanced_mobile` (mobile) / `high_mobile` or `desktop_high` (desktop), never blind `desktop_ultra` |

---

## 5. Quality Profiles Specification
| Budget Parameter | `safe_mobile` (SAFE) | `balanced_mobile` (LOW) | `high_mobile` (MEDIUM) | `desktop_high` (HIGH) | `desktop_ultra` (ULTRA) |
|---|---:|---:|---:|---:|---:|
| Target FPS | 30 (60 cap) | 45 (60 cap) | 60 (60 cap) | 60 (Uncapped) | 120 (Uncapped) |
| Render Scale (Min / Def / Max) | 0.58 / 0.72 / 0.88 | 0.68 / 0.85 / 1.00 | 0.78 / 0.96 / 1.10 | 0.82 / 1.00 / 1.25 | 0.88 / 1.00 / 1.50 |
| Max DPR (Main / Preview) | 1.0 / 1.1 | 1.25 / 1.35 | 1.5 / 1.6 | 1.75 / 2.0 | 2.0 / 2.0 |
| Max Canvas Pixels (Main) | 680,000 | 1,150,000 | 1,900,000 | 3,686,400 (1440p) | 8,294,400 (4K) |
| Antialiasing (Main / Preview) | Off / Off | Off / On | On / On | On / On | On / On |
| Real-Time Shadows | Off | 512px Basic (1/3 frames) | 1024px PCF (1/2 frames) | 2048px PCFSoft (every frame) | 4096px PCFSoft (every frame) |
| Procedural Floor Texture Cap | 256px (128px bump) | 512px (256px bump) | 512px (256px bump) | 512px (256px bump) | 1024px cap |
| Anisotropy Cap | 1x | 2x | 4x | 8x | 16x |
| Particle Budget Scale | 0.35 | 0.55 | 0.80 | 1.00 | 1.25 |
| Remote Actor LOD (Near / Far) | 16m / 30m (1/4 far) | 22m / 42m (1/3 far) | 30m / 56m (1/2 far) | 42m / 76m (1/2 far) | 56m / 105m (1/1 far) |
| Viewmodel LRU Cache Limit | 3 weapons | 5 weapons | 8 weapons | 14 weapons | 24 weapons |
| Max Concurrent Audio Voices | 8 (+4 priority) | 12 (+4 priority) | 16 (+4 priority) | 24 (+4 priority) | 32 (+4 priority) |
| HUD React Sync Cadence | 90 ms | 66 ms | 50 ms | 42 ms | 33 ms |

---

## 6. Visual Quality Preservation on Low / Safe Profiles
Reducing cost on 4GB Android does **not** strip character identity, weapon geometry, skins, or arena layout:
- **Zero Operator/Weapon Simplification**: Vanguard MK-IX Aegis, Kuro-Oni MK-X Shogun, all 92 remastered weapons, and all Ultra Legendary skins render intact.
- **Studio PBR Reflections Preserved**: `RoomEnvironment` IBL and calibrated key/fill/rim lights remain active (`toneMappingExposure: 1.14` on `safe_mobile`) so dark tactical armor, gold trim, brushed steel receivers, and polymer grips keep strong material contrast even with real-time shadows disabled.
- **Minimum Resolution Floor**: Dynamic resolution never drops below `0.58` (`58%`) on `safe_mobile` so optics, enemy silhouettes, and UI text stay sharp and playable.

---

## 7. Dynamic Scaling & Hysteresis Policy
- **Warm-Up Guard**: Ignores the first `2.5s` on startup and `2.2s` after map/arena rebuilds so shader compilation never triggers false downgrades.
- **Single-Spike Immunity**: Requires at least 18 samples in the 60-frame window AND sustained bad rolling average + P95 frame time (`>= 2.4s` moderate lag or `>= 1.6s` severe lag) before acting.
- **Graduated Step-Down**:
  1. Smoothly lowers `dynamicRenderScale` (`-0.08` per step) and slightly trims particles (`×0.85`).
  2. Only if already at `renderScaleMin` AND in `AUTO` mode does it step down one profile tier on the ladder (`5.5s` cooldown).
- **Thermal Degradation Guard**: Detects sustained severe pressure (`>= 8s` or `>= 2` consecutive downgrades), setting `thermalThrottleDetected = true` to prevent premature upward thrashing on hot mobile phones.
- **Conservative Recovery**: Requires `>= 6.0s` of sustained healthy headroom (`avgFrameMs <= target * 0.78` and `p95 <= target * 1.08`) before stepping `dynamicRenderScale` up `+0.06` (`5.0s` cooldown).
- **Manual Override Respect**: Choosing `SAFE`, `LOW`, `MEDIUM`, `HIGH`, `ULTRA`, or `CUSTOM` locks the profile tier and disables automatic tier switching.

---

## 8. 4GB Android Optimizations Implemented
1. **Bounded Pixel Budget (`computeBoundedPixelRatio`)**: Prevents 1080×2400 @ 3x DPR Android screens from rendering 7+ million pixels per frame; clamps `safe_mobile` to `<= 680,000` canvas pixels (`maxDpr: 1.0`).
2. **MSAA & Shadow Pass Elimination on `safe_mobile`**: Disables expensive mobile tile-GPU MSAA and removes the 2x shadow render pass in both combat and Armory showcase.
3. **Title/Lobby/Armory Main-Arena GPU Pause**: Stops rendering the occluded 3D combat scene while full-screen Lobby/Armory/Marketplace UI is open (verified: main renderer drops to `1` idle call instead of 1500+ calls/frame).
4. **LRU Weapon Viewmodel Eviction**: Disposes inactive non-loadout 1P weapon viewmodels when `weaponModels.size > weaponCacheMaxEntries` (`3` on `safe_mobile`).
5. **Procedural Floor Texture Downscaling**: `EnvironmentAssets` renders 256×256 color + 128×128 bump maps (4x lower VRAM) with `1x` anisotropy on `safe_mobile`.
6. **Staggered Multi-Tier Remote Actor LOD**: Reduces remote skeletal animation frequency to 1/4 rate beyond `30m` on `safe_mobile`, staggered per actor ID so distant bots never spike CPU on the same frame.
7. **1P Local Rig Cosmetic Skipping**: Skips invisible `updateAnimatedCharacterSuit` and `updateAnimatedWeaponSkinOnGroup` on the hidden 3P local player rig while in 1P mode (preserving footstep sync and instant 1P↔3P toggle).
8. **WebAudio Polyphony Capping**: Caps concurrent sound voices (`8` base + `4` high-priority reserve on `safe_mobile`) so intense firefights never choke mobile audio threads.
9. **Throttled HUD React Sync**: Syncs combat HUD React state at `90ms` cadence on `safe_mobile` (vs `33ms` on `desktop_ultra`) to minimize main-thread React reconciliation jitter.

---

## 9. High-End PC Ultra Capabilities Unlocked
- Full native / HiDPI pixel ratio up to `2.0x` and `8.29M` pixels (4K).
- Hardware MSAA enabled (`antialias: true`).
- Real-time `2048×2048` (`HIGH`) and `4096×4096` (`ULTRA`) `PCFSoftShadowMap` shadows updated every frame, properly clamped to `MAX_TEXTURE_SIZE / 2` and cleanly disposing old shadow render targets on live resize.
- Up to `8x` (`HIGH`) and `16x` (`ULTRA`) anisotropic texture filtering on arena floors, catwalks, and hazard markings.
- Full remote actor animation fidelity out to `56m` near / `105m` far and up to `24` cached weapon rigs.

---

## 10. Memory & Resource Lifecycle Management
- Shadow map render targets (`keyLight.shadow.map`) are explicitly disposed before resizing or disabling shadows.
- `ArenaBuilder.buildArena` disposes old arena geometries, textures, and materials cleanly on map or quality bucket switches.
- `WeaponPreview3D` shares a single persistent WebGL context across Lobby/Armory/Marketplace/Gunsmith/Locker, unsubscribes from `AdaptiveGraphicsManager` on unmount, and disposes preview-owned stage hierarchies cleanly.
- `App.tsx` evicts and disposes non-shared geometries of least-recently-used inactive weapon viewmodels when exceeding profile VRAM budgets.

---

## 11. User-Facing Graphics Settings (`Settings -> Video`)
Located in `src/ui/MainMenu.tsx` inside the existing Settings → Video panel:
- **Adaptive Performance Engine Status Card**: Displays active preset badge (`AUTO (SAFE)`, `SAFE`, `HIGH`, `ULTRA`, etc.), detected hardware category, active profile name, live scale %, shadow mode, and WebGL version.
- **Graphics Quality Preset**: `AUTO (Recommended)` (new default), `SAFE`, `LOW`, `MEDIUM`, `HIGH`, `ULTRA`, legacy `VERY LOW`, and `CUSTOM`.
- **Reset to AUTO** button + **Apply PC High (1080p/165Hz)** quick button.
- **Adaptive Dynamic Resolution** toggle (`adaptiveDynamicResolution`).
- **Frame Rate Limit (FPS Cap)**: `Auto / Uncapped`, `30 FPS (4GB Mobile Thermal Saver)`, `60`, `90`, `120`, `144`, `165`, `240 FPS`.
- Persists cleanly to `localStorage` (`operation_zero_settings_v2`) without overwriting mouse sensitivity, touch HUD layout, keybindings, or loadouts.

---

## 12. Privacy & Security Boundaries
- Hardware capabilities (`gpuRendererLocal`, `deviceMemory`, `hardwareConcurrency`, WebGL limits) are kept strictly client-local inside `AdaptiveGraphicsManager`.
- Zero hardware fingerprinting strings or device specs are transmitted to Socket.IO rooms, other players, or backend endpoints.
- Read-only `window.__ozPerformance` exposes only non-sensitive summary diagnostics (`gpuClass`, profile IDs, renderer draw/triangle counts, JS heap MB) for local debugging and automated verification.

---

## 13. Gameplay & Visual Preservation Checklist
- [x] Vanguard MK-IX Aegis and Kuro-Oni MK-X Shogun unchanged and preserved.
- [x] All 92 remastered weapons and Ultra Legendary skins unchanged and preserved.
- [x] Weapon damage, RPM, recoil, hit detection, movement physics, and server authority untouched.
- [x] Default 1P camera position, 75° FOV, and weapon alignment preserved.
- [x] Maps, colliders, cover geometry, and modes untouched.
- [x] Existing remaster checkpoints (`docs/weapon-remaster/*`) untouched.

---

## 14. Files Created & Modified
- **Created**:
  - `src/performance/QualityProfiles.ts`
  - `src/performance/DeviceProfiler.ts`
  - `src/performance/PerformanceMonitor.ts`
  - `src/performance/AdaptiveGraphicsManager.ts`
  - `src/performance/__tests__/performanceEngine.test.ts`
  - `docs/performance/ADAPTIVE_PERFORMANCE_ENGINE.md`
- **Modified**:
  - `src/core/SettingsManager.ts` (added `'auto' | 'safe'` quality modes, `adaptiveDynamicResolution`, `'auto'` default; kept legacy test exports intact)
  - `src/App.tsx` (integrated `AdaptiveGraphicsManager`, fixed dynamic resolution & shadow sizing, paused occluded Lobby/Armory arena draws, added LRU weapon cache eviction, staggered remote LOD, 1P cosmetic skip, FPS cap pacing, HUD sync interval, and `window.__ozPerformance`)
  - `src/ui/WeaponPreview3D.tsx` (connected shared showroom renderer to adaptive DPR cap, MSAA, shadow toggle/size, and live profile subscription)
  - `src/world/EnvironmentAssets.ts` (added optional `textureSizeCap` and `anisotropyCap` budgets)
  - `src/world/ArenaBuilder.ts` (wired active profile texture/anisotropy/shadow/prop budgets)
  - `src/core/AudioManager.ts` (added adaptive concurrent voice limiter `setMaxVoices` / `tryAcquireVoice`)
  - `src/ui/MainMenu.tsx` (upgraded Settings → Video tab with live Adaptive Performance banner, AUTO/SAFE/LOW/MEDIUM/HIGH/ULTRA selector, Dynamic Resolution toggle, Reset to AUTO, and 30/90 FPS cap options)

---

## 15. Automated Unit Test Verification Results
Executed via `npx tsx --test`:
- `src/performance/__tests__/performanceEngine.test.ts`: **12 / 12 PASS** (4GB Android -> `safe_mobile`, 6GB Android -> `balanced_mobile`, 12GB flagship -> `high_mobile`, 16GB integrated desktop -> `desktop_high` NOT `desktop_ultra`, RTX 4070 desktop -> `desktop_ultra`, SwiftShader software guard, missing `deviceMemory` fallback, visual preservation invariants, bounded mobile pixel ratio, warmup/spike immunity + hysteresis step-down/recovery + manual lock + thermal flag, staggered remote actor LOD).
- Regression suites (`catalogue.test.ts`, `sights.test.ts`, `ultra_legendary_skins.test.ts`, `weaponRemaster.test.ts`, `projectAscension.test.ts`, `locomotion.test.ts`): **17 / 17 PASS** (total **29 / 29 PASS** in combined run).
- `src/tests/gameplay.test.ts`: **28 / 29 PASS** (only pre-existing unrelated failure: `gameplay.test.ts:2348` vertex count expectation `13147 !== 11875` from an earlier character remaster; all existing performance scaler & EffectsPool tests in `gameplay.test.ts` PASS).

---

## 16. Live Browser Verification Results (Headless Chromium / SwiftShader)
> **Honesty Notice**: Verification in this environment ran in **headless Chromium with Google SwiftShader CPU WebGL**, NOT on a physical 4GB Android handset. Software WebGL FPS (~4 FPS in combat) reflects CPU rasterization, not GPU frame rates. All reported metrics below are directly measured from the running build:

- **Auto-Detection**: Detected `Desktop (Software WebGL)`, `WebGL2`, `maxTextureSize: 8192`, assigned `AUTO (SAFE)` (`safe_mobile`), `effectivePixelRatio: 0.72`, `shadowMapEnabled: false`.
- **Dual-WebGL Elimination (Lobby)**: While Lobby + `WeaponPreview3D` was active, main arena renderer draw calls stayed at **`1`** (`12` triangles, `1` geometry, `1` texture) instead of continuously drawing the hidden 1,556-call arena.
- **Preset Switching & Persistence**: Switching `AUTO -> ULTRA -> Reset to AUTO -> SAFE` updated the live badge (`ULTRA` -> `AUTO (SAFE)` -> `SAFE`), active profile (`desktop_ultra` -> `safe_mobile`), and `localStorage` (`graphicsQuality: "safe"`) instantaneously on the same frame while preserving `mouseSensitivity` unchanged.
- **Visual Inspection on `SAFE` Profile**:
  - Lobby (Vanguard MK-IX Aegis + M416 Vanguard): Crisp metallic black/gold armor, glowing stand, clean hangar lighting.
  - Armory (M416 Vanguard — Sovereign Plasma Core): Sharp PBR contrast, intact Ultra Legendary plasma core and stand.
  - Training Range (1P Combat in Neon Foundry): `shellState: "playing"`, `adaptiveProfileId: "safe_mobile"`, `effectivePixelRatio: 0.72`, `shadowMapEnabled: false`, `weaponCacheSize: 4`, `jsHeapUsedMb: 132.6 MB` (`3.7%` heap ratio), `1,556` draw calls, `396,292` triangles, `1,102` geometries, `53` textures, **0 console errors, 0 console warnings**.

---

## 17. Real Limitations & Honest Remaining Bottlenecks
1. **No Physical 4GB Android Device Attached**: Hardware GPU frame times and real thermal throttling curves on a physical 4GB Android phone could not be measured inside the Linux container.
2. **Combat Draw Call Count (`1,556` calls in 6-bot Training Range)**: Each detailed character rig and Ultra Legendary weapon contains many individual child meshes. While pixel fill-rate, MSAA, shadows, texture VRAM, remote animation CPU, audio voices, and dual-WebGL overhead are now dramatically reduced on `safe_mobile`, further draw-call reduction (merging static non-articulated armor/weapon sub-meshes per material) remains the highest-leverage next step if a very old 4GB Mali-G52 phone is still CPU draw-call bound in 8-player matches.
3. **WebGL Antialias Flag**: Changing `antialias` on an already-created WebGL context requires renderer recreation; `AdaptiveGraphicsManager` sets initial `antialias` from the detected profile at boot (so 4GB Android boots with `antialias: false` automatically), while toggling presets mid-session updates DPR, shadows, textures, LOD, particles, and audio immediately without losing WebGL context.

---

## 18. Manual Verification Procedure for a Physical 4GB Android Device
To validate on an actual 4GB RAM Android phone (Chrome for Android):
1. Clear site storage once (or open an Incognito tab) so `graphicsQuality` starts on the new `'auto'` default.
2. Open **Settings → Video** and confirm the top banner reads **`AUTO (SAFE)`** with **Detected Hardware: `Android Mobile (4GB Safe Class)`** and **Active Profile: `Safe / Low Mobile`**.
3. Inspect the **Lobby** and **Armory** (rotate Vanguard/Kuro-Oni and an Ultra Legendary weapon): verify smooth touch orbit and rich metallic lighting without lag.
4. Enter **Training Range** (Neon Foundry) and play for 2–3 minutes:
   - Verify responsive touch look/fire controls, smooth aiming, and stable temperature.
   - Optional: enable **30 FPS (4GB Mobile Thermal Saver)** in Settings → Video for extended battery/thermal sessions.
5. Cycle **Lobby → Armory → Marketplace → Training Range → Lobby** 3 times to confirm zero browser tab reloads or memory crashes.
6. Switch preset to **LOW**, verify persistence across page reload, then click **Reset to AUTO** and confirm `mouseSensitivity` and custom touch HUD layout were never altered.

---

## 19. Manual Verification Procedure for a High-End Gaming PC
1. Open on a desktop PC with a discrete GPU (e.g., RTX 3060 / 4070 / RX 7800 XT) and `>= 8GB` RAM.
2. Open **Settings → Video** and confirm **`AUTO (ULTRA)`** (`Desktop Ultra`) or **`AUTO (HIGH)`** (`Desktop High`) is selected automatically.
3. Enter **Neon Foundry** and verify sharp native/HiDPI rendering, `2048px`/`4096px` soft shadows, crisp floor textures with `8x`/`16x` anisotropy, and smooth high-refresh combat.

---

## 20. Build & Code Health Gate
- TypeScript + Vite production build (`compile_applet`): **PASS**
- ESLint / syntax validation (`lint_applet`): **PASS**
- All new unit tests (`performanceEngine.test.ts`): **12 / 12 PASS**
- Browser runtime console: **0 Errors, 0 Warnings**
