# OPERATION ZERO — PROJECT ASCENSION
## SESSION 03 CHECKPOINT: FIRST-PERSON ANATOMY, WEAPON ANIMATION & RTX 3060 / ANDROID PERFORMANCE TRANSFORMATION

**Date:** 2026-11-23  
**Status:** Core runtime systems implemented, unit-tested (**51/51 passing across 8 suites**), visually verified & refined via headless Chromium Round 1 → Round 2 inspection (**0 console errors / 0 page errors**), compiled and linted cleanly.  

### Tooling, Time-Tracking & Hardware Honesty Statement
- **Elapsed Time Tracking:** This environment does not maintain a wall-clock stopwatch across tool turns; work was prioritized strictly around the four core objectives (hands/anatomy, 1P animation, rendering quality, and PC/mobile performance).
- **Blender:** Not installed in this workspace environment. All 3D improvements were executed directly in TypeScript / Three.js on top of the existing 33-bone sculpted `THREE.SkinnedMesh` first-person arm asset (`vanguardFirstPersonArmsAsset.ts`) and bone-mounted armor hardware.
- **Physical RTX 3060 12GB PC:** Not physically present in this Linux container (headless Chromium ran under SwiftShader software WebGL). Desktop GPU detection (`high_desktop` / `desktop_ultra`), `powerPreference: "high-performance"`, PC GPU & Render Diagnostics UI, and honest Windows Graphics Settings guidance were implemented and verified via unit tests and build checks.
- **Physical 4GB / 6GB Android Devices:** Not physically present in this Linux container. Android profiling (`safe_mobile` / `balanced_mobile`), bounded DPR/canvas pixel caps, adaptive hysteresis, and `low_memory` shell/particle budgets were verified via deterministic unit tests.
- **No Fabricated Benchmarks:** No invented FPS or frame-time claims for physical RTX 3060 or physical 4GB/6GB Android hardware appear in this document.

---

## 1. Root Cause of the Previous Hand Problem
Inspection of `src/world/vanguardFirstPersonArmsAsset.ts`, `src/world/weaponGripSystem.ts`, and live Round 1 headless Chromium rendering (`s3_r1_vanguard_idle.png`) identified three concrete root causes:
1. **Oversized Arm Scale & Steep Lower-Center Entry Angle**: `armScale = 0.94` paired with left shoulder anchor `(-0.42, -0.32, 0.16)` made the forearm enter too close to bottom-center above the movement meter and read slightly thicker than Vanguard's full-body proportions.
2. **Washed-Out Forearm PBR Specular Glare & Off-Axis Wrist Emitter**: Forearm ballistic plates used `rgb(24, 29, 39)` with `roughness = 0.45` and `metalness = 0.35`, which caught overhead `RoomEnvironment` IBL glare and rendered pale blue-grey instead of matte obsidian-black; meanwhile, `LEFT_HAND_SKINNED_WRIST_TECH_NODE` sat too far outward-left (`x = 0.041, z = -0.026`), hiding most of the cyan octagonal emitter on the left silhouette edge.
3. **Missing Kuro-Oni 1P Forearm Hardware & Static 1P Hand Loop**: `applyOperatorThemeToSkinnedFpArm` changed texture tinting for Kuro-Oni MK-X Shogun without dedicated samurai Kote wrist armor geometry, and `App.tsx` lacked category-specific reload choreography, jump/landing spring dynamics, directional strafe roll, turn-sway lag, elbow recoil driveback, and immediate grip recalibration on weapon switch.

---

## 2. Actual First-Person Model Used
- **Primary Runtime Asset**: Genuine 33-bone sculpted `THREE.SkinnedMesh` left (16 bones, 1,845 tris) and right (17 bones, 1,877 tris) first-person arms (`src/world/vanguardFirstPersonArmsAsset.ts`, backed by `vanguardFirstPersonArmsBuffer.ts` and `/public/models/vanguard_diffuse_raw.jpg` + `/public/models/vanguard_normal.jpg`).
- **Legacy Tube Meshes**: Kept strictly hidden (`visible = false`), zero duplicate overlapping hand meshes (`firstPersonHandAnatomy.test.ts` verified).

---

## 3. Arm and Wrist Corrections
- **Proportional Scaling**: Refined `armScale` from `0.94` → `0.86` so sculpted forearm taper, wrist cuff, and glove palm match Vanguard MK-IX Aegis's full-body proportions cleanly without shrinking the camera or altering FOV.
- **Ergonomic Diagonal Stance**: Adjusted left shoulder IK origin from `(-0.42, -0.32, 0.16)` to `(-0.48, -0.31, 0.14)` with elbow pole `(-0.52, -0.84, 0.16)` so the left forearm sweeps naturally from the lower-left frame edge into the M416 handguard.
- **Material & Wrist Hardware Polish (Verified in Round 2 Screenshot)**:
  - Deepened Vanguard forearm ballistic plate albedo to satin-matte obsidian (`rgb(14, 17, 23)`, `roughness = 0.58`, `metalness = 0.20`) and widened machined Sovereign Gold chamfer inlays (`lum >= 104`), eliminating washed-out ceiling glare.
  - Repositioned and rotated `LEFT_HAND_SKINNED_WRIST_TECH_NODE` to `(0.028, 0.214, -0.034)` / `(-0.52, 0.18, -PI/2 + 0.64)` so the gold octagonal bezel and cyan core face the camera cleanly on the upper-outer wrist cuff.
  - Added bone-mounted **Kuro-Oni MK-X Shogun layered Kote wrist armor** (`LEFT_HAND_KURO_ONI_KOTE_ARMOR` / `RIGHT_HAND_KURO_ONI_KOTE_ARMOR`: 3 crimson lacquer lamellae, brushed gold lacing, crimson emitter slit) that automatically activates for Kuro-Oni while hiding Vanguard's cyan emitter.

---

## 4. Finger Geometry
- Preserved all **five individually articulated 3-phalanx finger chains** per hand (`Thumb1..3`, `Index1..3`, `Middle1..3`, `Ring1..3`, `Pinky1..3`) weighted smoothly onto the sculpted glove mesh.
- Verified matte charcoal glove leather (`roughness = 0.79`, `metalness = 0.05`) separated cleanly from brushed Sovereign Gold knuckle plates (`roughness = 0.23`, `metalness = 0.93`).

---

## 5. Skeletal Structure
- **Left Arm (16 bones)**: `LeftArm -> LeftForeArm -> LeftHand -> 5 × 3 finger phalanges`.
- **Right Arm (17 bones)**: `RightArm -> RightForeArm -> RightHand -> 5 × 3 finger phalanges`.
- Inverse bind matrices precomputed cleanly in meters with lockstep `armScale = 0.86` bind matrix so vertex skinning and bone-attached wrist hardware remain millimeter-aligned.

---

## 6. IK Implementation
- Analytical 2-bone law-of-cosines arm IK in `solveSkinnedFpArmIK` (`src/world/vanguardFirstPersonArmsAsset.ts`) with twist-free forearm dorsal tracking (`_skForeX` locked to `_skHandX`) and smooth elbow-dorsal blending to eliminate wrist pinching.
- Extended IK with weapon-category `supportStyle` hand orientations (`pistol_support_cup`, `vertical_foregrip`, `launcher_foregrip`, `chainsaw_top_bar`, default C-clamp handguard), subtle `elbowDriveBack` recoil absorption, and reload palm roll/pitch Euler offsets without detaching the palm.

---

## 7. Right-Hand Grip
- Palm wraps around the firearm's canonical `primaryGripPos` (`RIGHT_HAND` socket) with dorsal facing outward-right, thumb seated beneath the safety selector, middle/ring/pinky fingers curled firmly around the pistol grip, and wrist recoil pitch synchronized with shots.

---

## 8. Left-Hand Grip
- Left support palm locks cleanly onto the weapon's canonical `supportGripPos` (handguard / foregrip / pump forend / pistol cup depending on `supportStyle`), thumb resting along the upper-left rail, zero intersection with `FRONT_FOREGRIP` or `MAGAZINE`.

---

## 9. Trigger-Finger Animation
- `stepFirstPersonAnimController` computes a smoothly damped `triggerSqueeze` (`0..1`) tracking active fire state and relaxing to `0` during sprint/holster.
- `updateFirstPersonHandsAnimation` drives `RightHandIndex1..3` independently of the gripping fingers and moves physical `TRIGGER_SHOE` geometry in lockstep without modifying server-authoritative combat calculations.

---

## 10. Idle and Locomotion Animation
- Implemented `src/world/firstPersonAnimController.ts` — pure, zero-allocation state machine driving:
  - **Idle**: subtle dual-frequency breathing (`breathX`, `breathY`, `breathRoll`) weighted by weapon class (`light`, `medium`, `heavy`, `titan`).
  - **Walk / Run / Crouch / Sprint**: figure-8 stride curves with smooth state blends (`sprintBlend`, `crouchBlend`, `adsBlend`) and lightweight 1P footstep cadence crossings (`footstepEvent: 'left' | 'right' | null`).
  - **Strafe & Turn Sway**: lateral velocity projection onto player right vector for directional strafe roll (`strafeRoll`), plus clamped yaw/pitch turn-sway inertia (`swayYaw`, `swayPitch`), dampened by 82% in ADS.
  - **Jump & Landing**: airborne vertical velocity lift/pitch + damped harmonic landing spring (`stiffness = 140`, `damping = 18`) that recovers cleanly with zero movement or animation locks.

---

## 11. Aiming and Recoil
- **Original 1P Camera Preserved**: Zero changes to camera position, angle, FOV, mouse/touch sensitivity, crosshair, pointer lock, or `computeAdsContainerPosition` sight alignment.
- **Category-Specific Recoil Profiles**: `resolveWeaponRecoilProfile` differentiates `pistol`, `smg`, `rifle`, `shotgun`, `sniper`, `lmg`, `launcher`, and `special` across `kickZScale`, `pitchRadScale`, `wristPitchImpulse`, `elbowDriveBack`, `recoveryDamp`, `ejectionPortOffset`, and `ejectsBrassShell`.
- **Pooled Shell Casing Ejection**: Added a pre-allocated 48-casing `InstancedMesh` brass & 12G shell casing pool in `src/gameplay/EffectsPool.ts` (`spawnShellCasing`, `getActiveShellCount`) triggered on ballistic 1P shots using zero-allocation scratch vectors, suppressed on launchers/bows/energy weapons and aggressive `low_memory` budgets.

---

## 12. Reload Animations
- Added `computeCategoryReloadChoreography` in `firstPersonAnimController.ts` delivering distinct weapon roll/pitch/drop and left-hand palm rolls per firearm category (`Shotgun`, `Pistol`, `Sniper/DMR`, `LMG`, `SMG`, `Rifle`) synchronized strictly to authoritative `reloadProgress` (`0..1`) and returning cleanly to zero at start and completion.
- Combined with existing per-family magazine/bolt/pump/cylinder/breach/crossbow mechanical animations in `App.tsx`.

---

## 13. Weapon-Switching Animations
- Quadratic ease-out equip draw dip/pitch/roll curve (`switchCurve = switchNorm * switchNorm`) driven by `weaponSwitchAnimTimer`.
- Added immediate `calibrateWeaponRigHands(id, entry.group, entry.baseLeftHandPos)` and hand-rest transform cache invalidation whenever `currentWeaponId` changes in `App.tsx`, guaranteeing zero stale grip coordinates across weapon switches.

---

## 14. RTX 3060 Performance Investigation
Audit of `src/App.tsx`, `src/world/weaponGripSystem.ts`, and `src/performance/AdaptiveGraphicsManager.ts` identified and eliminated four concrete CPU/frame-pacing bottlenecks affecting desktop high-refresh play:
1. **Invisible 53-Bone 3P Rig Running Every Frame in 1P**: `App.tsx` previously ran full `CharacterAnimator.updateActorAnimation(localPlayerRig, ...)` every frame even while `localPlayerRig.root.visible === false` just to read footstep events. Now completely skipped in 1P mode (`cameraPerspectiveRef.current !== '3p'`); 1P footsteps run from `fpAnimOut.footstepEvent`.
2. **Per-Frame `getObjectByName()` Traversals**: Eliminated 3× scene-graph traversals per frame in `weaponGripSystem.ts` (`__fpCachedHandNodes`) and 2× per frame in `App.tsx` (`__cachedRightHand`, `__cachedBarrelAssembly`).
3. **Per-66ms Scoreboard Allocation Storm**: Cached `cachedTrainingScoreboard` in `App.tsx`, rebuilding only when kills/deaths/score/weapon/alive bots change or while the scoreboard overlay is open.
4. **Zero-Allocation 1P Animation & Shell Ejection**: `stepFirstPersonAnimController` and `EffectsPool.spawnShellCasing` reuse pre-allocated output structs, scratch `THREE.Vector3`/`Quaternion`, and a 48-instance `InstancedMesh`.

---

## 15. GPU Information and Renderer Details
- `src/App.tsx` initializes `THREE.WebGLRenderer` with `powerPreference: 'high-performance'` (never creating duplicate WebGL contexts).
- `src/performance/DeviceProfiler.ts` captures local `UNMASKED_RENDERER_WEBGL` and `UNMASKED_VENDOR_WEBGL`.
- `src/performance/AdaptiveGraphicsManager.ts` adds `recordRendererInfo(renderer, viewportW, viewportH)` (sampled every 500ms) exposing `gpuRenderer`, `gpuVendor`, `webglVersion`, `maxTextureSize`, `viewportWidth/Height`, `internalBufferWidth/Height`, `effectivePixelRatio`, `drawCalls`, `triangles`, `geometries`, `textures`, and `isLikelyIntegratedOnDesktop`.
- `src/ui/MainMenu.tsx` (Settings → Video tab) renders the new **PC GPU & Live Render Diagnostics** strip plus an honest **Windows Dedicated GPU Notice** explaining browser startup GPU binding and exact *Windows Settings → System → Display → Graphics → High Performance* steps (no fake GPU switcher), alongside FPS cap options (`Auto/Uncapped, 30, 60, 90, 120, 144, 165, 240`) and `Reset to AUTO` / `Apply PC High (1080p/165Hz)`.

---

## 16. Adaptive Graphics Configuration
- Preserved multi-signal `DeviceProfiler` + `QualityProfiles` (`safe_mobile`, `balanced_mobile`, `high_mobile`, `desktop_balanced`, `desktop_high`, `desktop_ultra`) + `PerformanceMonitor` rolling frame-time window with hysteresis and cooldowns.
- High-DPI mobile fill-rate safety enforced via `computeBoundedPixelRatio` (`maxCanvasPixels`).

---

## 17. Mobile Memory Optimization
- Pre-allocated `InstancedMesh` pools in `EffectsPool` (tracers, particles, explosions, projectiles, bolts, and new 48-slot shell casings); aggressive `low_memory` budgets (`particleBudgetScale < 0.4`) automatically suppress shell casing spawning, and `low_memory` shortens active shell lifetime from `1.35s` to `0.75s`.
- Main 3D arena rendering remains paused on Title/Lobby/Armory screens to eliminate dual-WebGL GPU contention on 4GB Android phones.

---

## 18. Physics and AI Optimization
- Preserved existing fixed-step physics, server-authoritative `CombatSystem` hit validation, staggered remote-actor animation LOD (`evaluateRemoteActorLod`), and untouched weapon stats/damage/movement speeds.

---

## 19. Tests Actually Performed
1. **Unit Tests (8 Suites — 51/51 Passed, 0 Failed)** via `npx --yes tsx --test`:
   - `src/world/__tests__/firstPersonAnimController.test.ts` (6/6 pass)
   - `src/world/__tests__/firstPersonHandAnatomy.test.ts` (pass)
   - `src/world/__tests__/firstPersonVisualRemaster.test.ts` (pass)
   - `src/world/__tests__/projectAscension.test.ts` (pass)
   - `src/world/__tests__/weaponRemaster.test.ts` (pass)
   - `src/world/__tests__/locomotion.test.ts` (8/8 pass)
   - `src/mobile/__tests__/mobileGameplay.test.ts` (pass)
   - `src/performance/__tests__/performanceEngine.test.ts` (pass)
2. **Live Headless Chromium Visual Inspection (`1280×720`)**:
   - **Round 1 (`s3_r1_vanguard_idle.png`)**: Booted `http://localhost:3000/?autostart=1` into Neon Foundry Training Range (`M416 VANGUARD`, 0 console errors). Visual critique caught pale grey forearm glare, slightly tucked wrist emitter, and steeper lower-center arm entry angle.
   - **Round 2 (`s3_r2_vanguard_idle.png`)**: Verified deep obsidian-black ballistic forearm plates, crisp brushed Sovereign Gold inlays & knuckle armor, clearly visible camera-facing glowing cyan octagonal wrist emitter, sleek lower-left ergonomic arm angle, 5-finger M416 handguard grip, and **0 console errors / 0 page errors**.
3. **Production Build & Lint**: Verified via co-executed `compile_applet` and `lint_applet`.

---

## 20. Measured Frame-Time Observations
- **Headless Chromium Software WebGL (SwiftShader)**: Reported `55–60 FPS` in HUD telemetry during idle Training Range boot before render-loop capture freeze (note: SwiftShader runs on CPU and is NOT representative of hardware GPU performance).
- **Physical RTX 3060 12GB PC & Physical 4GB/6GB Android Devices**: Not measured in this container because physical hardware is unavailable here.

---

## 21. Remaining Defects & Honest Gaps
1. **Live Visual Screenshot of Kuro-Oni 1P Kote Gauntlets**: Unit-tested (`firstPersonAnimController.test.ts` verifies `LEFT_HAND_KURO_ONI_KOTE_ARMOR` / `RIGHT_HAND_KURO_ONI_KOTE_ARMOR` visibility toggling and Vanguard emitter hiding), while our scripted localStorage profile injection fell back to default Vanguard due to full-schema profile validation in `ProgressionManager`. Visual check on Kuro-Oni should be performed interactively in-browser via Locker → Equip Kuro-Oni → Training Range.
2. **Live Visual Screenshot of Settings → Video Diagnostics Card**: Verified via TypeScript compilation, lint, and `AdaptiveGraphicsManager.getDiagnosticsSnapshot()` unit test; interactive verification on a physical Windows RTX 3060 browser is needed to confirm the live `NVIDIA GeForce RTX 3060` renderer string and 165Hz frame pacing.
3. **Physical 4GB/6GB Android Device Profiling**: Needs on-device testing for real thermal stability and touch-control comfort.

---

## 22. Exact Continuation Steps
1. On your **RTX 3060 12GB Windows PC**, open **Settings → Video** and check the **WebGL GPU Adapter** card: confirm it reads your RTX 3060 (or apply the Windows Graphics Settings High Performance instruction shown in the card and restart the browser), then test 144/165/Uncapped FPS pacing in live matches.
2. Equip **Kuro-Oni MK-X Shogun** in Locker and enter Training Range to visually inspect the bone-mounted crimson & gold Kote gauntlets across rifle, pistol, shotgun, sniper, and reload sequences.
3. Test on **4GB and 6GB Android** hardware in fullscreen landscape with `AUTO` graphics enabled to validate sustained 30–60 FPS frame pacing and touch-control ergonomics.
