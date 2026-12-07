# OPERATION ZERO — First-Person Visual Reference Implementation

## 1. Visual Target & Baseline Diagnosis
Compared against the attached target reference frame (`33f6cae2-001c-434d-81ae-728294a8ac74-clean.png`), live inspection of the pre-remaster Neon Foundry Training Range build identified five concrete visual defects:

1. **Disconnected 1P Left Forearm Stub**: The prior left forearm terminated at `0.185m` in mid-air with no elbow or upper-arm sleeve continuation, reading as a floating baton beside the M416 handguard.
2. **Oversized Glowing Floor Glare & Ramp Reflection**: `centralSteelDeckMat` (`46×46` metallic plate), `FOUNDRY_FLOOR_TRENCHES` (`2.2m`-wide glossy slab), and Neon Foundry sloped ramps reflected bright `RoomEnvironment` skylight boxes directly into the camera as flat white rectangles.
3. **Protruding Ultra Legendary Particle Sprites**: `addParticleField` clamped minimum point size to `0.018` with low `yMin: -0.06`, generating large floating cyan diamond artifacts below the M416 magazine/left hand.
4. **M416 Mechanical Detail & Skin Separation**: Factory `M416 Vanguard` needed crisp named receiver split seams, bolt catch paddle, fire-selector lever, CNC handguard clamp block, and named ergonomic front foregrip while keeping Factory finishes cleanly matte/anodized and preserving full Ultra Legendary compatibility.
5. **Desktop HUD Overlap**: The top-left `CAM: 1P FIRST-PERSON [V]` / `RIFLE: READY [H]` controls overlapped the Training Range drill bar (`DRILL: FREE PRACTICE / 30S BLITZ / HEADSHOT ONLY`), and the bottom-right `LOADOUT SELECTOR` cards partially obscured the M416 receiver and right-hand grip.

---

## 2. Implemented 3D & Rendering Upgrades

### 2.1 First-Person Arms, Gloves & Operator Identity (`src/world/weaponGripSystem.ts`)
- **Continuous Anatomical Arm Chain (Zero Floating Stubs)**:
  - Rebuilt both `LEFT_HAND` and `RIGHT_HAND` with seamless tapered forearms (`0.285m`), sculpted elbow guards (`${label}_ELBOW_GUARD`), and continuous armored upper-arm sleeves (`${label}_UPPER_ARM_SLEEVE`, `z = 0.460`, length `0.34m`) extending cleanly past the viewport edge.
  - Tuned diagonal entry sweep (`left`: `rotation.set(0.38, -0.78, -0.16)`, `right`: `rotation.set(0.34, 0.28, 0.14)`) with balanced `envMapIntensity` across matte sleeves (`0.35`), matte charcoal gloves (`0.32`), obsidian armor (`0.72`), and brushed metallic gold trim (`1.25`).
- **Vanguard MK-IX Aegis 1P Chassis**:
  - Cached `256×256` procedural obsidian-carbon + delicate 24K gold Kintsugi filigree albedo texture (`getVanguardFiligreeArmorTexture()`), sleek interlocking obsidian vambrace plates, razor-thin gold edge rails, sculpted gold knuckle/phalanx plates, curved gold thumb shield, and glowing cyan (`0x22d3ee`) outer-dorsal wrist tech module.
- **Kuro-Oni MK-X Shogun 1P Chassis**:
  - Distinct 4-tier imperial crimson (`0xa61626`) & obsidian overlapping samurai *oda-gote* forearm lames, gold edge piping, swept outer *kote* side-blade, dorsal *mon* diamond, and crimson (`0xff223e`) Oni wrist emitter.
- **Trigger-Finger Articulation & Multi-Category Grip Anchors**:
  - Preserved independent right index finger articulation synced to physical `TRIGGER_SHOE` rotation during fire, natural relaxed open hands when holstered (`[H]`), and distinct weapon-category grip anchors across rifles, SMGs, snipers, shotguns, pistols, and launchers.

### 2.2 Firearm Mechanical Detail & Ultra Legendary Polish (`src/world/SignatureWeapons.ts`, `src/world/ultraSculptedBuilders.ts`)
- Added crisp named mechanical assemblies to `buildVX47()` (`M416 Vanguard`):
  - `RECEIVER_SPLIT_SEAM` (recessed CNC upper/lower seam)
  - `BOLT_CATCH_PADDLE` (sculpted left-flank ping-pong paddle)
  - `FIRE_SELECTOR_LEVER` (ambidextrous angled safety/fire lever)
  - `HANDGUARD_CLAMP_BLOCK` (CNC free-float clamping yoke with twin hex cross-bolts)
  - `FRONT_FOREGRIP` (compact ribbed polymer vertical rail grip)
- Refined `ultra_m416_sovereign_plasma` particle bounds (`yMin: -0.004, yMax: 0.058`, spark size `0.0075`), lowered `addParticleField` minimum clamp to `0.007`, and recessed lower magazine conduits so zero oversized artifacts obstruct the support hand.

### 2.3 Neon Foundry Architectural & Lighting Remaster (`src/world/NeonFoundryRemaster.ts`, `src/world/ArenaBuilder.ts`)
- **Scoped strictly to `neon_foundry`** (other maps and all gameplay colliders untouched 1:1):
  - **`FOUNDRY_METALLIC_FLOOR_PANELS`**: Full-arena (`119.6m × 119.6m`) slate paneled industrial floor with `SRGBColorSpace` tile/scuff albedo + `NoColorSpace` recessed-seam bump map and controlled reflectance (`metalness: 0.22, roughness: 0.78, envMapIntensity: 0.36`).
  - **`FOUNDRY_WALKWAY_TRIM` & `FOUNDRY_FLOOR_TRENCHES`**: Matte dark recessed steel rails & slim conduit channels (`metalness: 0.14, roughness: 0.88, envMapIntensity: 0.20`) eliminating grazing-angle white glare.
  - **`FOUNDRY_CONTACT_SHADOWS`**: Instanced soft radial AO contact shadow skirts anchored cleanly beneath grounded crates, pillars, bunkers, and cover barriers (zero real-time shadow-map overhead on 4GB Android / SwiftShader).
  - **`FOUNDRY_CEILING_SKYLIGHTS` & `FOUNDRY_CEILING_HVAC_DUCTS`**: Overhead architectural daylight skylight roof bays framed between Warren steel roof trusses alongside brushed-steel HVAC duct runs, copper hydraulic pipes, and the yellow traveling bridge crane.
  - **`FOUNDRY_WALL_PLINTHS` & `FOUNDRY_WALL_SCONCES`**: Heavy chamfered perimeter column base plinths and architectural wall-mounted linear luminaires.
  - **`FOUNDRY_REACTOR_CYAN_HALO`**: Iconic hovering glowing cyan plasma halo ring circling the central reactor core.
  - **Matte Architectural Ramps (`ArenaBuilder.ts`)**: Dedicated matte slate ramp finish for `neon_foundry` (`roughness: 0.86, metalness: 0.12, envMapIntensity: 0.28`) eliminating white sky glare on `core_ramp_north` and catwalk ramps, plus deduplicated Neon Foundry roof girders.

### 2.4 Viewmodel Studio Lighting & HUD Presentation (`src/App.tsx`, `src/ui/HUD.tsx`)
- **Zero 1P Camera Changes**: Original 1P camera position, rotation, FOV (`75°`), sensitivity, crosshair, ADS alignment, and hit detection remain 100% unchanged.
- Refined camera-mounted `vmKeyLight` (`1.72`), `vmRimLight` (`1.05`), and added soft cool `vmFillLight` (`0.55`) to bring out gold filigree veins, matte gloves, gold knuckle armor, and machined firearm bevels.
- Adjusted desktop `CAM` / `RIFLE` pill offset (`top-[8.35rem] sm:top-[8.75rem]`) to clear the Training Range drill row cleanly, and compacted the bottom-right `LOADOUT SELECTOR` so the M416 receiver and right-hand grip remain clearly visible.

---

## 3. Verification Matrix
| Check | Scope | Result |
| --- | --- | --- |
| `firstPersonVisualRemaster.test.ts` | Continuous 1P arms, Vanguard/Kuro-Oni themes, trigger finger sync, M416 mechanical nodes & skins, Neon Foundry named assemblies | 5/5 PASS |
| `projectAscension.test.ts` | Armory stand contacts, Factory glow suppression, 1P forearm sweep & trigger pull, Neon Foundry scale audit | 4/4 PASS |
| `weaponRemaster.test.ts` | All 92 weapons, PBR palette separation, Factory/shared skin fidelity, showcase environments | 6/6 PASS |
| `mobileGameplay.test.ts` | Viewport detection, responsive touch bounds, zero clipping/overlap, left-hand mirror, multi-touch isolation | 5/5 PASS |
| `performanceEngine.test.ts` | 4GB Android `safe_mobile` classification, visual invariants, dynamic resolution & LOD staggering | 12/12 PASS |
| Live Browser Verification (Playwright Desktop `1280×720` + Mobile Landscape `915×412`) | Visual inspection of Vanguard M416, holstered hands, SMG, Sniper, Shotgun, Neon Foundry floor/skylights/ramps/reactor, mobile fullscreen HUD, 0 console errors | PASS |
| Production Build & Lint (`compile_applet` + `lint_applet`) | TypeScript compilation, Vite bundle, ESLint | PASS (0 errors) |
