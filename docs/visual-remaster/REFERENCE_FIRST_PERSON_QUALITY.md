# OPERATION ZERO — Reference First-Person Visual Transformation Checkpoint

**Checkpoint File:** `docs/visual-remaster/REFERENCE_FIRST_PERSON_QUALITY.md`  
**Reference Target:** `/public/assets/aistudio/33f6cae2-001c-434d-81ae-728294a8ac74-clean_12569e4e.png`

---

## 1. Existing Visual Defects Identified

1. **Disconnected / Floating 1P Forearm Stubs & Glossy Glove Reflections**: Prior 1P forearms terminated inside the lower viewport edge and used uniform high `envMapIntensity` on matte glove/sleeve surfaces, causing an oversized dark block silhouette beside the rifle.
2. **Cluttered Player-Facing Third-Person & Bare-Hands HUD Pills**: Floating `CAM: 1P FIRST-PERSON [V]` and `RIFLE: READY [H]` controls sat over the upper-left gameplay area and exposed player-facing 3P switching (`V` / `F5`), contradicting the strictly first-person gameplay directive.
3. **Glaring Horizontal Floor Strips & Plain Box Silhouettes in Neon Foundry**: High-metalness floor walkway trims, avenue drainage grates (`FOUNDRY_FLOOR_TRENCHES` with `metalness: 0.72`), and central ramps caught intense white `RoomEnvironment` sky reflections, while elevated catwalks and midground crates lacked distinctive industrial pressure tanks, plasma conduit columns, and hazard panel accents.
4. **Viewport Resize Lag on Orientation / Resolution Transitions**: `syncRendererViewport` read `mount.clientWidth/Height` before `window.visualViewport` settled, risking transient cropped viewports during rapid desktop/mobile resize events.

---

## 2. Root Cause of First-Person Hand Problems

- **Runtime Mesh Source**: First-person hands are built in `src/world/weaponGripSystem.ts` (`buildArticulatedTacticalHand`) and attached to each weapon viewmodel rig via `addHands()` in `src/world/weaponParts.ts`, then animated per frame in `updateFirstPersonHandsAnimation()` and styled per operator via `applyOperatorStyleToFirstPersonHands()`.
- **Root Causes**:
  1. Forearms originally ended at `z ≈ 0.24` without an elbow transition or upper-arm sleeve extending past the bottom camera edge.
  2. Uniform `envMapIntensity` on carbon-fiber sleeves and stippled tactical gloves created harsh specular rim halos that made dark gloves read as bloated shiny masses.
  3. The left-wrist cyan telemetry module sat flat on the dorsal axis instead of rotated onto the visible outer-dorsal wrist bevel.

---

## 3. Character-Specific First-Person Arm & Hand Changes (`src/world/weaponGripSystem.ts`)

- **Continuous Anatomical Arm Chain**: Built `0.285m` tapered forearm under-sleeve + sculpted `${label}_ELBOW_GUARD` + continuous `${label}_UPPER_ARM_SLEEVE` extending to `z = 0.460` past the lower camera boundary, with natural diagonal entry angles (`left`: `rotation.set(0.38, -0.78, -0.16)`, `right`: `rotation.set(0.34, 0.28, 0.14)`).
- **Vanguard MK-IX Aegis (`char_vanguard_default`)**:
  - Matte dark charcoal tactical gloves (`roughness: 0.86`, `metalness: 0.08`, `envMapIntensity: 0.32`, stippled polymer normal/roughness maps) with sculpted brushed 24K gold dorsal knuckle bridge, curved thumb shield, and individual finger-segment armor plates (`metalness: 0.94`, `roughness: 0.16`).
  - Cached `256×256` procedural obsidian + delicate gold Kintsugi filigree armor albedo texture (`getVanguardFiligreeArmorTexture()`), satin-titanium outer-dorsal forearm bevel ridge plate, razor-thin gold trim rails, and octagonal gold-trimmed glowing cyan `LEFT_HAND_WRIST_TECH_NODE` positioned on the outer-dorsal wrist bevel (`x = -0.016, y = 0.032, z = 0.036, rz = 0.44`).
- **Kuro-Oni MK-X Shogun (`char_kuro_oni_omega`)**:
  - Distinct 4-tier imperial crimson (`0xa61626`) & brushed-gold *oda-gote* samurai gauntlet plates, swept outer *kote* side-blade, crimson *Oni* wrist emitter (`0xff223e`), and dark cyber-samurai gloves with *Mon* diamond dorsal crest.

---

## 4. Two-Handed Rifle Grip & Trigger Finger Articulation

- **Left-Hand Support Grip**: Anchored to weapon-specific `LeftHandGuardSocket` (`c_clamp_handguard`, `vertical_foregrip`, `angled_foregrip`, `pistol_two_hand_cup`, `pump_forend`, `sniper_forend`, `heavy_barrel_shroud`, `launcher_foregrip`, `crossbow_forend`, `chainsaw_top_bar`). Refined C-clamp palm & thumb curvature so the gold-plated thumb rests cleanly along the upper-left handguard flank while 4 fingers curl underneath without floating or clipping.
- **Right-Hand Primary Grip**: Anchored to `RightHandGripSocket` wrapping the pistol grip with stepped gold knuckle plates on middle, ring, and pinky fingers and opposing thumb across the backstrap.
- **Independent Trigger Finger**: `applyHandFingerPose` articulates `index.proximal / intermediate / distal` independently from the grip fingers on fire kick and synchronizes directly with the physical `TRIGGER_SHOE` mesh rotation (`> 4×` delta isolation verified in unit tests).

---

## 5. Weapon Geometry & Material Separation (`src/world/SignatureWeapons.ts`, `src/world/ultraSculptedBuilders.ts`)

- **M416 Vanguard (`buildVX47`)**: Upgraded CNC upper/lower receiver separation (`RECEIVER_SPLIT_SEAM`), sculpted ping-pong `BOLT_CATCH_PADDLE`, ambidextrous `FIRE_SELECTOR_LEVER`, twin-hex-bolt `HANDGUARD_CLAMP_BLOCK`, named `FRONT_FOREGRIP`, stepped cold-hammer-forged lathe barrel, machined Picatinny top/bottom rails, and EOTech-style holographic optic housing.
- **Clean Factory vs. Ultra Legendary Separation**: Factory `wrap_factory_slate` suppresses decorative body neon and renders believable matte polymer, anodized aluminum, and blued steel; `ultra_m416_sovereign_plasma` keeps its obsidian/gold/cyan plasma core, flushed side conduits, and tightly bounded `0.0075` energy motes strictly above `y = -0.004` so zero glowing artifacts block the support hand or sightline.

---

## 6. Neon Foundry Environment & Lighting (`src/world/NeonFoundryRemaster.ts`, `src/world/ArenaBuilder.ts`, `src/App.tsx`)

- **Zero-Glare Matte Slate Floor & Ramps**: Full-arena paneled architectural floor (`FOUNDRY_METALLIC_FLOOR_PANELS`: `metalness: 0.22, roughness: 0.78, envMapIntensity: 0.36`), matte recessed walkway trim (`FOUNDRY_WALKWAY_TRIM`) and avenue drain grates (`FOUNDRY_AVENUE_DRAIN_GRATES`: `metalness: 0.14, roughness: 0.88, envMapIntensity: 0.20`), and dedicated `nf_matte_slate_ramp` material in `ArenaBuilder.ts` (`metalness: 0.12, roughness: 0.86, envMapIntensity: 0.28`).
- **Reference-Matched Industrial Architecture (100% Collider-Safe)**:
  - Overhead daylight skylight bays (`FOUNDRY_CEILING_SKYLIGHTS`), Warren roof trusses, brushed-steel HVAC duct runs (`FOUNDRY_CEILING_HVAC_DUCTS`), yellow traveling bridge crane (`FOUNDRY_BRIDGE_CRANE`), and warm copper overhead conduits.
  - Elevated catwalk twin brushed-steel domed pressure tanks with gold collars & cyan rings (`FOUNDRY_PLATFORM_PRESSURE_TANKS`), vertical cyan plasma conduit towers with steel containment collars atop inner pillars (`FOUNDRY_PLASMA_TOWER_COLUMNS`), flush orange/black industrial warning panels (`FOUNDRY_CRATE_HAZARD_PANELS`) on midground crates, perimeter wall plinths & sconces, grounded AO contact shadows (`FOUNDRY_CONTACT_SHADOWS`), and hovering cyan reactor halo (`FOUNDRY_REACTOR_CYAN_HALO`).
- **Balanced 3-Point Viewmodel & Arena Lighting**: Camera-mounted key (`1.72`), cyan rim (`1.05`), and cool fill (`0.55`) lights reveal armor filigree and CNC bevels without changing the original 1P camera (`FOV 75°`, eye height, rotation, ADS alignment, sensitivity, or viewmodel position `(0.23, -0.155, -0.44)`).

---

## 7. Fullscreen Layout & Third-Person UI Removal (`src/App.tsx`, `src/ui/HUD.tsx`, `src/index.css`)

- **Strictly First-Person Player Experience**: Removed player-facing `CAM: 1P FIRST-PERSON [V]` and `RIFLE: READY [H]` floating pills and disabled ordinary player `V`/`F5` 3P camera switching (`V` retained strictly for sniper scope zoom during ADS). Internal 3P character rig (`localPlayerRig`) and holster state remain intact in code for future re-enabling without destructive deletion.
- **Edge-to-Edge Fullscreen Gameplay**: `.oz-game-canvas` occupies `100% × 100%` of the fixed `100dvw × var(--oz-vh, 100dvh)` container; `syncRendererViewport` reads live `window.visualViewport` dimensions on resize/orientation/fullscreen transitions and updates `camera.aspect`, `renderer.setSize(w, h, false)`, and `AdaptiveGraphicsManager`.
- **Mobile Landscape HUD & Adaptive 4GB Android Performance**: Purpose-built compact mobile HUD hides permanent developer telemetry and third-person controls, keeps multi-touch two-thumb controls non-overlapping and safe-area padded, and preserves `AdaptiveGraphicsManager` (`safe_mobile`, `balanced_mobile`, `high_mobile`, `desktop_ultra`) with bounded DPR and shadow scaling.

---

## 8. Actual Verification Performed & Honest Status

- **Automated Unit Tests (`node:test` via `tsx`)**:
  - `src/world/__tests__/firstPersonVisualRemaster.test.ts` (6/6 tests)
  - `src/world/__tests__/projectAscension.test.ts` (4/4 tests)
  - `src/world/__tests__/weaponRemaster.test.ts` (6/6 tests)
  - `src/mobile/__tests__/mobileGameplay.test.ts` (5/5 tests)
  - `src/performance/__tests__/performanceEngine.test.ts` (12/12 tests)
- **Live Headless Chromium Visual Verification (`playwright-cli`)**:
  - Verified live rendered `1280×720` desktop 1P gameplay and `915×412` mobile landscape fullscreen gameplay in Neon Foundry with `0` browser console errors and `0` warnings.
- **Build & Type/Lint Checks**:
  - Verified via co-executed `compile_applet` and `lint_applet` with `0` errors.
- **Remaining / Physical-Hardware Limitations**:
  - Physical 4GB RAM Android phone FPS/thermal benchmarking cannot be performed inside this headless Linux container; 4GB Android classification, DPR caps, shadow disabling, and dynamic resolution step-down are validated via automated profiler/monitor unit tests and remain ready for real-device testing.
  - All 3D character arms, firearms, and arena meshes are procedurally constructed in Three.js (`ExtrudeGeometry`, `LatheGeometry`, `TubeGeometry`, `CanvasTexture` PBR maps) because external DCC tools (Blender) and hosted `.glb` authoring pipelines are not installed in this container.
