# OPERATION ZERO — Performance Architecture, Telemetry & Benchmark Methodology

## 1. Live Developer Performance Diagnostics (`src/ui/DevPerformanceOverlay.tsx`)
Verified developer sessions (`isDeveloperMapAccess === true`) receive an unobtrusive live diagnostics HUD that reports **real runtime measurements** directly from the active Three.js renderer and network client:

- **Frame Pacing**: Live FPS, millisecond frame-time readout, and 60-sample frame-time sparkline.
- **Render Resolution & Quality**: Active internal canvas width × height, effective DPR / dynamic render scale, active tier (`ultra_low` -> `ultra`), and thermal throttle state (`nominal` / `elevated` / `throttled`).
- **GPU Draw Budget (`renderer.info`)**: Live draw calls, rendered triangles, resident GPU textures, and cached geometries per frame.
- **Map Load Profiling (`src/App.tsx`)**: Actual `performance.now()` load duration (`mapLoadDurationMs`) recorded on every arena construction, plus active map ID.
- **Separated Network Telemetry**: Server RTT (ms), packet loss estimate, and Socket.IO transport state are reported independently from local rendering FPS so network jitter is never confused with GPU frame drops.

## 2. Mobile & Desktop Optimization Architecture
- **Code-Split Map Visuals (`src/world/ArenaBuilder.ts`)**: `CyberiaCityRenderer` is lazy-loaded via dynamic `import()` only when an authorized developer loads `cyberia_1999`, reducing initial JS parse/memory footprint for all public players.
- **Adaptive Dynamic Resolution Scaling (`src/performance/AdaptiveGraphicsManager.ts`)**: Automatically scales internal canvas DPR (`0.55x–1.5x`) and shadow/particle budgets based on real rolling frame times and thermal pressure.
- **Zero Per-Frame Geometry Leaks**: Map transitions explicitly invoke `ArenaBuilder.dispose()` and clear procedural materials/textures before loading the next arena.

## 3. Target Hardware Budgets vs Verified Environment Measurements
> **Honesty Note**: This repository does not fabricate physical smartphone or discrete GPU lab recordings. All figures below distinguish clearly between **Target Hardware Budgets** (to be validated on physical devices prior to Play Store production rollout) and **Automated Environment Checks** executed during CI/verification.

### Target Budgets (Physical Device QA Matrix)
| Tier | Reference Hardware Class | Target Resolution Scale | Target Frame Budget | Draw-Call Ceiling |
| --- | --- | :---: | :---: | :---: |
| Entry Android (4 GB RAM) | Snapdragon 680 / Adreno 610 / Mali-G57 | `0.65x – 0.80x` | `30 – 45 FPS` (`22–33ms`) | `< 140 calls` |
| Mid-Range Android (6–8 GB RAM) | Snapdragon 7+ Gen 2 / Dimensity 8200 | `0.85x – 1.00x` | `60 FPS` (`<= 16.6ms`) | `< 220 calls` |
| Flagship Android (8–12 GB RAM) | Snapdragon 8 Gen 2/3 / Adreno 740+ | `1.00x – 1.15x` | `60 – 120 FPS` (display-gated) | `< 300 calls` |
| Desktop Integrated / GTX 10 | Intel Iris Xe / GTX 1060 / GTX 1080 Ti | `1.00x` | `60+ FPS` (`<= 16.6ms`) | `< 350 calls` |
| Desktop RTX 30/40/50 | RTX 3070 / 4080 / 5090 | `1.00x – 1.50x` | `120 – 144 FPS` (display-gated) | `< 450 calls` |

### Automated Verification Performed in This Build
- **Unit Test Suite (`node:test`)**: Verifies Neo-Cyberia server/policy access control, `Any Compatible Map` exclusion, honest GTX 10 vs RTX 20/30/40/50 classification, display-gated FPS caps, and production endpoint HTTPS/LAN validation.
- **Headless Chromium Playwright Viewport Audit**: Verifies zero vertical page scroll (`scrollHeight <= clientHeight`) and visible CTA across `320×568`, `360×640`, `360×800`, `390×844`, `412×915`, and `1440×900`, zero console errors, HTTP `403` on unauthorized `/api/maps/cyberia_1999/config`, and lazy bundle chunk splitting in `vite build`.
