# OPERATION ZERO — Project Ascension Checkpoint
## Universal Processor Compatibility, GPU-Aware Rendering, 720p–1080p–4K Mobile/Desktop Quality & Intelligent Asset Streaming

- **Checkpoint Date**: 2026-11-24
- **Status**: Implemented, Compiled, Type-Checked, Unit-Tested & Headless-Chromium Verified
- **Preserved Systems**: Vanguard MK-IX Aegis, Kuro-Oni MK-X Shogun, 92-weapon catalogue/skins/stats/attachments, original 1P camera & 3P mode, multiplayer authority, maps/modes, marketplace, progression, missions, gift flow, and Owner Command Center.

---

## 1. Architecture Summary

### 1.1 Intelligent Asset Streaming & On-Demand Lifecycle
- **`src/performance/AssetStreamingManager.ts`**:
  - Central asset lifecycle registry with priority tiers (`high` / `normal` / `low`), reference-counted LRU eviction, and device-scaled memory budgets (`42 MB` on `ultra_performance` up to `420 MB` on `ultra_pc` / `4k_pc`).
  - Frame-sliced background task queue (`drainTasksWithinBudget`) so secondary loadout weapon preloads never spike a single frame.
  - Real-time diagnostics snapshot exposed to `Device & Performance` UI and `window.__ozPerformance.getRendererInfo()`.
- **Strict On-Demand Scene Lifecycle (`src/App.tsx`, `src/ui/WeaponPreview3D.tsx`, `src/world/weaponParts.ts`, `src/world/ultraMaterialsAndTextures.ts`)**:
  - **Title / Lobby (`shellState === 'title'`)**: Main gameplay WebGL renderer does **not** build the 3D Arena, collision debug meshes, local 3P operator rig, or gameplay weapon viewmodels. Main canvas stays minimal (`calls: 1, triangles: 12, geometries: 1, textures: 1, arenaLoaded: false, weaponCacheSize: 0`).
  - **Entering Gameplay**: Releases `WeaponPreview3D`'s shared preview WebGL context & PMREM render target (`releaseSharedPreviewRendererForGameplay()`), switches `AssetStreamingManager` scope to `'gameplay'`, lazily builds only the active map (`ensureArenaLoaded`), and queues secondary loadout weapons over subsequent frames within strict CPU budgets (`2.5 ms` on low-tier profiles, `4.5 ms` on higher tiers).
  - **Returning to Lobby**: `releaseGameplaySceneResources()` disposes the active Arena, collision debug meshes, local 3P rig, remote actor rigs, cached viewmodel rigs, prunes procedural weapon geometry caches (`pruneWeaponGeometryCache`), and flushes `renderer.renderLists`.
  - **Procedural Texture Resolution Scaling**: `setProceduralTextureResolution(64 | 128)` scales canvas-authored PBR texture maps on memory-constrained mobile devices.

### 1.2 Multi-Signal CPU + GPU Hardware Classification (Never RAM Alone)
- **`src/performance/DeviceProfiler.ts`**:
  - Classifies devices into 8 explicit hardware categories (`low_end_android`, `mid_range_android`, `high_end_android`, `apple_mobile`, `desktop_integrated_gpu`, `desktop_mid_gpu`, `desktop_high_gpu`, `desktop_ultra_gpu`) using WebGL renderer strings (`WEBGL_debug_renderer_info`), GPU tier patterns (Adreno/Mali/PowerVR/Xclipse/Immortalis/Apple/RTX/RX/Arc/UHD), CPU logical core count, screen dimensions/DPR, and device memory as a secondary constraint — never RAM capacity alone.
  - **Honest Local-Only Hardware Reporting**:
    - Never fabricates CPU/SoC model names, VRAM, exact free RAM, or CPU temperature.
    - Explicitly displays `PROCESSOR MODEL: NOT EXPOSED BY BROWSER` (or `GPU MODEL NOT EXPOSED BY BROWSER`) when browser privacy boundaries withhold exact identifiers.
    - Enriches signals asynchronously where supported via Chromium User-Agent Client Hints (`navigator.userAgentData.getHighEntropyValues`), WebGPU `requestAdapter()`, and `EXT_disjoint_timer_query_webgl2` availability detection.
    - All hardware classification remains strictly local in the browser (zero hardware telemetry transmitted to servers).
  - **Manual Processor / Device Profile Hint**:
    - 15-option selector (`auto` plus Snapdragons, Dimensity, Exynos, Helio/Unisoc, Apple A-series, Intel/AMD Integrated, RTX 3060/4060, High-End Desktop GPU) validated continuously against actual runtime frame pacing so an overly optimistic hint is safely overridden if sustained frame-time pressure occurs.

### 1.3 720p–1080p–4K Mobile & Desktop Quality Profiles + Emergency Stability Fallback
- **`src/performance/QualityProfiles.ts` & `src/core/SettingsManager.ts`**:
  - Added `ultra_performance` preset alongside `safe_mobile` (720p-class internal ceiling: `1280×720` = `921,600` px), `balanced_mobile`, `high_mobile`, `desktop_high`, `ultra_pc`, and `4k_pc`.
  - Explicit **Emergency Stability Fallback** (`emergencyRenderScaleFloor: 0.52`) activates only under sustained frame-time distress and cleanly recovers back to the profile minimum (`0.65` on `safe_mobile`) once pacing stabilizes.
  - Independent manual controls persisted via `SettingsManager`: `renderScaleOverride`, `shadowQuality`, `environmentLod`, `particleDensity`, `manualProcessorProfile`, and `customDeviceModelNote`, plus one-click `RESET GRAPHICS TO AUTO`.

### 1.4 Frame-Time Optimization & Honest Bottleneck Diagnosis
- **`src/App.tsx` & `src/performance/PerformanceMonitor.ts`**:
  - Eliminated per-frame closure/object churn in `tick()` (moved `window.__gameTest`, `window.render_game_to_text`, and `window.__ozPerformance` registration once outside `tick()`; replaced per-frame `Set` allocation with reusable `activeRemoteIdsScratch`; indexed training bot updates; throttled occluded Lobby tick to 25Hz gamepad polling).
  - Added zero-allocation CPU step-time rolling window (`avgCpuMs`, `p95CpuMs`) decoupled from total wall-clock frame time and network RTT/jitter.
  - Implemented 7 honest bottleneck diagnosis states (`insufficient_diagnostics`, `balanced`, `cpu_bound`, `gpu_or_fillrate_bound`, `memory_or_streaming_pressure`, `network_latency`, `thermal_or_frame_pacing_instability`).
- **`src/ui/DeviceIntelligencePanel.tsx` & `src/ui/MainMenu.tsx`**:
  - Renamed Settings tab to **`Device & Performance`** with honest hardware readouts, **Desktop High-Performance GPU Notice** (for Windows laptops/desktops defaulting browser to integrated/software GPU), live bottleneck diagnosis, Three.js renderer + Asset Streaming cache telemetry, manual processor profile selector, and independent quality controls.

---

## 2. Modified & Created Files
- `src/performance/AssetStreamingManager.ts` *(Created)*
- `src/tests/universal_processor_performance.test.ts` *(Created)*
- `src/performance/DeviceProfiler.ts` *(Modified)*
- `src/performance/QualityProfiles.ts` *(Modified)*
- `src/performance/PerformanceMonitor.ts` *(Modified)*
- `src/performance/AdaptiveGraphicsManager.ts` *(Modified)*
- `src/core/SettingsManager.ts` *(Modified)*
- `src/world/weaponParts.ts` *(Modified)*
- `src/world/ultraMaterialsAndTextures.ts` *(Modified)*
- `src/ui/WeaponPreview3D.tsx` *(Modified)*
- `src/ui/DeviceIntelligencePanel.tsx` *(Modified)*
- `src/ui/MainMenu.tsx` *(Modified)*
- `src/App.tsx` *(Modified)*

---

## 3. Verified Results (Automated & Headless Chromium Only)

> **Honesty Note**: The results below were verified via automated `node:test` suites, Vite production build, TypeScript type-checking, and headless Chromium (SwiftShader software WebGL) at Desktop (`1440×900`) and Mobile Landscape (`844×390`). **Physical 4GB/6GB Android phones and a physical Windows RTX 3060 12GB PC cannot be benchmarked inside this Linux container and remain pending on-device testing.**

1. **Unit Tests (`npx --yes tsx --test`)**: **20/20 PASSED** (`performanceEngine.test.ts`, `universal_processor_performance.test.ts`, `presentation_device_controller.test.ts`).
2. **Build & Type Check**: `vite build` (`compile_applet`) succeeded and `tsc --noEmit` (`lint_applet`) passed with **0 errors**.
3. **Server Health**: `http://localhost:3000/api/health` returned `{"status":"ok",...}` and `http://localhost:3000` returned `HTTP 200`.
4. **Headless Chromium — Lobby (`1440×900` & `844×390`)**:
   - `arenaLoaded: false`, `localRigLoaded: false`, `collisionDebugLoaded: false`, `weaponCacheSize: 0`, `activeSceneScope: "lobby"`, `calls: 1`, `triangles: 12`, `geometries: 1`, `textures: 1`, **0 console errors**.
   - `Settings → Device & Performance` verified visually at Desktop `1440×900` and Mobile Landscape `844×390`: `docOverflow: false`, `panelOverflow: false`, `PROCESSOR MODEL: NOT EXPOSED BY BROWSER`, `RESET GRAPHICS TO AUTO` visible, Desktop High-Performance GPU Notice visible, **0 console errors**.
5. **Headless Chromium — Gameplay Launch (`/?autostart=1`)**:
   - Entered `NEON FOUNDRY` Training Range cleanly: `shellState: "playing"`, `arenaLoaded: true`, `localRigLoaded: false`, `collisionDebugLoaded: false`, `weaponCacheSize: 4`, `activeSceneScope: "gameplay"`, **0 console errors**.

---

## 4. Remaining Physical-Device Validation & Follow-Up Opportunities
1. **Physical Device Profiling (User Hardware)**:
   - Test on 4GB Android and 6GB Android devices (Samsung Exynos vs Snapdragon/Adreno) to measure sustained 5-minute combat FPS, 1% lows, and thermal stability under `safe_mobile` / `ultra_performance`.
   - Test on Windows PC with RTX 3060 12GB (ensuring Chrome/Edge is assigned to High-Performance NVIDIA GPU in Windows Graphics Settings) to verify frame-time smoothness during combat.
2. **Future Draw-Call / Geometry Batching Opportunity**:
   - Observed ~2,652 draw calls / ~751k triangles in `NEON FOUNDRY` Training Range (including 6 full-detail character rigs + arena meshes). While on-demand loading, lobby disposal, texture scaling, and per-frame JS GC elimination are complete, a future optimization pass can merge/instance static arena meshes and add distance-based bot LODs to push draw calls well below 300 on low-end mobile GPUs.
