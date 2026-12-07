# OPERATION ZERO — FIRST-PERSON WEAPON REALISM MASTER REPORT
## Master Hand Reconstruction | Dual-Hand M416 Grip | First Ten Canonical Weapons | Individual Reload Animations

---

## 1. Actual Hand & Weapon Assets Inspected
- **First-Person Skinned Arm Assets (`src/world/vanguardFirstPersonArmsBuffer.ts`, `src/world/vanguardFirstPersonArmsAsset.ts`, `public/models/Soldier.glb`)**:
  - Genuine 33-bone ZBrush-sculpted `THREE.SkinnedMesh` arm geometry extracted from `public/models/Soldier.glb`:
    - Left Arm: 16 bones (`LeftArm`, `LeftForeArm`, `LeftHand`, `LeftHandThumb1..2`, `LeftHandIndex1..3`, `LeftHandMiddle1..3`, `LeftHandRing1..3`, `LeftHandPinky1..2`), 1,177 vertices, 1,845 triangles.
    - Right Arm: 17 bones (`RightArm`, `RightForeArm`, `RightHand`, `RightHandThumb1..3`, `RightHandIndex1..3`, `RightHandMiddle1..3`, `RightHandRing1..3`, `RightHandPinky1..2`), 1,198 vertices, 1,877 triangles.
  - Real UV-mapped normal map (`/models/vanguard_normal.jpg`) and diffuse base (`/models/vanguard_diffuse_raw.jpg`) processed into 1024×1024 PBR Albedo, Roughness, and Metalness maps per operator style (`vanguard` / `kuro_oni`).
- **M416 Vanguard 3D Model (`src/world/SignatureWeapons.ts`, `src/world/ultraSculptedBuilders.ts`, `src/world/ProceduralModels.ts`)**:
  - Inspected exact unbatched local-space bounding boxes of `UPPER_RECEIVER`, `LOWER_RECEIVER`, `HANDGUARD` (`X ∈ [-0.0283, +0.0283]`, `Y ∈ [-0.0173, +0.0413]`, `Z ∈ [-0.5052, -0.2048]`), `FRONT_FOREGRIP`, `TRIGGER_ASSEMBLY`, `TRIGGER_SHOE` (`(0.0000, -0.0401, +0.0516)`), `PISTOL_GRIP` (`X ∈ [-0.0195, +0.0195]`, `Y ∈ [-0.1670, -0.0208]`, `Z ∈ [+0.0484, +0.1546]`, rake `rx = -0.24`), and `MAGAZINE` (`Z ∈ [-0.1001, -0.0206]`).
- **Honest Tooling Assessment**:
  - Available in container: `node`, `tsx`, `python3`. **Blender is NOT installed** in this container environment.
  - Rather than creating primitive box/cylinder substitute hands or pretending Blender authored new meshes, we audited the real ZBrush-sculpted 33-bone `THREE.SkinnedMesh` down to individual vertex/bone/UV coordinates and fixed the three genuine engineering root causes that made it look artificial and detached.

---

## 2. Root Causes Identified & Hand-Model Changes Made
1. **Critical Root Cause #1 — `SkinnedMesh` `bindMatrix` Double-Scaling & 10 cm Vertex Drift (`src/world/vanguardFirstPersonArmsAsset.ts`)**:
   - Previously, `skinnedMesh.bind(skeleton, new THREE.Matrix4().makeScale(armScale, armScale, armScale))` passed a scaled `bindMatrix` while `boneInverses[i]` stored unscaled `Translation(-wp[i])` and `skeletonHolder` ALSO applied `scale(armScale)`.
   - In Three.js's GPU skinning shader (`bone.matrixWorld * boneInverse * bindMatrix * position`), this displaced every rendered hand vertex by `(armScale - 1) * wp_i` (**−3.8 cm to −10.4 cm backward off the weapon!**) and scaled vertices by `armScale²`, causing both hands to visually float away from the handguard and pistol grip even when skeleton bones were mathematically aligned.
   - **Fix**: Bound `skinnedMesh` with an exact **Identity `bindMatrix` (`new THREE.Matrix4()`)**, so `boneInverses[i] * bindMatrix * v = v - wp_i` has **0.000 mm vertex-to-bone error** and `skeletonHolder.scale(armScale)` scales the entire arm rig cleanly once.
2. **Critical Root Cause #2 — 17 Rigid Floating Geometric Finger Gold Plates Removed (`src/world/vanguardFirstPersonArmsAsset.ts`)**:
   - Removed all 17 `attachBonePlate` `ExtrudeGeometry` gold slabs previously bolted onto finger, thumb, and metacarpal bones (`LEFT_HAND_THUMB_*_GOLD_PLATE`, `RIGHT_HAND_*_GOLD_PLATE`, `*_METACARPAL_GOLD_GUARD`).
   - All 10 digits now render **100% from the genuine ZBrush-sculpted 33-bone `THREE.SkinnedMesh` tactical glove** with zero blocky attachments.
3. **Critical Root Cause #3 — Oversized Hand Scale, Pitch-Black Glove Albedo & Octagonal Vambrace**:
   - Calibrated true anatomical `armScale` from `0.92` to `0.80` (left) / `0.78` (right) and measured true `palmLocalOffset` (`[-0.022, 0.078, -0.004]` left, `[-0.020, 0.116, 0.002]` right) matching the real palm-grip barrel beneath the MCP knuckles.
   - Upgraded `buildFpArmPbrSuite()` so glove leather renders as tactile matte charcoal ballistic leather (`RGB(36, 41, 50)`, `roughness 0.85`, `metalness 0.04`, `normalScale 1.65`) with satin matte carbon-composite knuckle shading and subtle stitched seam contrast (eliminating both the pitch-black silhouette and bright yellow finger blotches).
   - Upgraded `createVambraceCarapaceGeo()` and wrist cuff rings from coarse 8/10-segment cylinders to smooth 16-segment anatomical tapered lathe geometry.
4. **Live Physical `TRIGGER_SHOE` Preservation (`src/world/geometryBatcher.ts`)**:
   - Added `'TRIGGER_ASSEMBLY'`, `'TRIGGER_SHOE'`, and `'RECEIVER_SPLIT_SEAM'` to `DEFAULT_WEAPON_SKIP_NAMES` so first-person static mesh batching no longer merges away the live animated `TRIGGER_SHOE` mesh.

---

## 3. Finger Rig & Joint Architecture
- **Right Hand (17 Bones)**: `RightArm` → `RightForeArm` → `RightHand` → 5 independent chains: `Thumb1..3`, `Index1..3`, `Middle1..3`, `Ring1..3`, `Pinky1..2`.
- **Left Hand (16 Bones)**: `LeftArm` → `LeftForeArm` → `LeftHand` → 5 independent chains: `Thumb1..2`, `Index1..3`, `Middle1..3`, `Ring1..3`, `Pinky1..2`.
- Every finger joint flexes independently via `poseSkinnedFpFingers()` with zero per-frame allocations and zero rigid block overlays.

---

## 4. Right-Hand M416 Pistol Grip Reconstruction
- **Measured M416 Grip Anchor**: `primaryGripPos = [0.022, -0.056, 0.106]` (`src/world/weaponGripSystem.ts`).
- **Right-Hand Orthonormal Basis**: `_skHandY = (-0.14, -0.22, -0.965)` (distal along grip flank), `_skHandX = (0.99, -0.03, -0.14)` (dorsal outward-right), aligning `+Z` (pinky → index) parallel to the M416 pistol grip's 14° rearward rake.
- **GPU-Skinned Verification**:
  - `RightHandMiddle1..3`, `RightHandRing1..3`, and `RightHandPinky1..2` wrap cleanly below the trigger guard (`Y ≤ -0.062`) around the pistol grip frontstrap (`Z ≈ +0.071..+0.115`) with zero receiver/guard intersection.
  - `RightHandThumb1..3` opposes over the upper-left grip tang (`X ≈ -0.011`, `Y ≈ -0.005`, `Z ≈ +0.098`).
  - Wrist connects seamlessly to the forearm with zero twist.

---

## 5. Left-Hand M416 C-Clamp Support Grip Reconstruction
- **Measured M416 Handguard Anchor**: `supportGripPos = [-0.026, -0.017, -0.265]` (15.0 cm clear of `FRONT_FOREGRIP` at `z = -0.415` and 21.0 cm clear of `MAGAZINE` at `z = -0.055`).
- **Left-Hand Orthonormal Basis**: `_skHandY = (0.66, -0.10, -0.74)` (wrist-to-knuckles crossing under the handguard), `_skHandX = (-0.62, -0.72, -0.32)` (palm `-X` facing up-right directly into the handguard underside so fingers curl cleanly UP the right flank).
- **GPU-Skinned Verification**:
  - Left palm seats flush against the bottom-left octagonal bevel of the M416 handguard (`X = -0.0283, Y = -0.0173`).
  - Left thumb rises smoothly up onto the upper-left handguard rail chamfer (`Thumb1/2` tucked cleanly below ADS sightline).
  - Left Index, Middle, Ring, and Pinky pass beneath the lower rail and curl cleanly up the right handguard flank (`X = +0.029..+0.032`) with zero barrel/receiver/magazine penetration.

---

## 6. Two-Bone Analytical Arm IK Implementation
- `solveSkinnedFpArmIK()` (`src/world/vanguardFirstPersonArmsAsset.ts`) solves analytical law-of-cosines 2-bone IK (`Arm -> ForeArm -> Hand`) in weapon-local space with zero heap allocations per frame.
- Forearm dorsal axis tracks hand dorsal axis directly to prevent wrist candy-wrapper twisting; upper arm dorsal blends smoothly from forearm dorsal.
- Anatomical shoulder anchors (`[-0.37, -0.25, -0.01]` left, `[0.22, -0.20, 0.30]` right) calibrated for `armScale = 0.80 / 0.78` deliver natural elbow bends (`0.55–1.35 rad`) and match the reference ~48° diagonal left-forearm entry.
- Preserves original 1P camera, FOV, sensitivity, crosshair, and weapon ADS alignment untouched.

---

## 7. Independent Trigger-Finger Animation
- **Ready / ADS**: `RightHandIndex2` sits cleanly outside the right face of the trigger guard (`x = +0.0216 > 0.015`), zero clipping.
- **Sprint**: Right index extends straight forward along the right lower receiver frame (`rx = 0.10, rz = 0.04`) for tactical trigger discipline.
- **Firing (`triggerSqueeze` 0 → 1)**: Right index proximal/intermediate/distal joints curl independently inward onto `TRIGGER_SHOE (0.000, -0.0401, +0.0516)` (distal convergence `< 0.025 m`) while the live unbatched 3D `TRIGGER_SHOE` mesh pivots rearward (`rotation.x` delta `> 0.25 rad`) in sync, and returns cleanly when firing stops without rotating the palm or other digits.

---

## 8. M416 Vanguard 5-Stage Individual Reload Sequence
- Implemented in `src/world/weaponReloadProfiles.ts` (`assault_rifle` profile, `ar_stanag_tactical`, 1.9 s server-authoritative duration):
  1. `initiate` (`0.00–0.14`): Cant rifle 28° right-up, release left C-clamp toward magwell.
  2. `detach` (`0.14–0.38`): Left hand grasps curved PMAG (`reload_mag_grab`), drops spent mag smoothly out of magwell (`mag_out` audio cue).
  3. `insert` (`0.38–0.68`): Fresh PMAG rises into flared magwell with crisp seating bump (`mag_in` audio cue).
  4. `action` (`0.68–0.86`): Left hand racks ambidextrous T-handle charging latch rearward (`reload_bolt_rack`, `bolt` audio cue).
  5. `recover` (`0.86–1.00`): Clean eased return to C-clamp ready stance; clean interruption reset on weapon switch/holster/death.

---

## 9. Exact Canonical First Ten Weapon IDs
Verified directly against `ALL_WEAPONS_LIST.slice(0, 10)` (`src/tests/first_person_hands_and_reloads.test.ts`):
1. `assault_rifle` — **M416 VANGUARD**
2. `heavy_assault_rifle` — **ODEN-127**
3. `burst_rifle` — **M16A4**
4. `precision_rifle` — **ACR-6.8**
5. `heavy_rifle` — **FAL-PARA**
6. `smg` — **KRISS K9**
7. `mp40_smg` — **MP40**
8. `lightweight_smg` — **MP7A1**
9. `suppressed_smg` — **MP5-SD**
10. `high_cap_smg` — **PP-90M1**

---

## 10. Honest Verification Status Across Weapons 1–10
- **Weapon 1 (`assault_rifle` — M416 VANGUARD)**: **Master Calibrated + Visually Verified Live in Training Range** across Ready, Firing, ADS, Sprint, and post-reload recovery (Ultra Legendary Sovereign Plasma Core), plus GPU-skinned vertex verification and unit-test verification for both Factory Slate and Ultra Legendary skins.
- **Weapon 6 (`smg` — KRISS K9)**: **Calibrated + Visually Verified Live in Training Range** via Slot 2 weapon switch (`r2_switch_k9.png`), confirming clean left-hand forward shroud cradle, right-hand grip, and zero console errors.
- **Weapons 2, 3, 4, 5, 7, 8, 9, 10 (`ODEN-127`, `M16A4`, `ACR-6.8`, `FAL-PARA`, `MP40`, `MP7A1`, `MP5-SD`, `PP-90M1`)**: **Geometrically Calibrated & Unit-Test Verified** (all 8 have Identity-bound skinned hands, recalibrated `primaryGripPos` & `supportGripPos` against their 3D models with `dTrig ∈ [0.016m, 0.025m]`, unique 5-stage reload choreography profiles in `weaponReloadProfiles.ts`, and weapon-specific reload audio cues in `AudioManager.ts`). **Not individually screenshotted in live Training Range during this session** due to the 30-minute session budget and M416-first quality mandate.

---

## 11. Operator & Weapon Skin Compatibility
- **Operators**: Both `Vanguard MK-IX Aegis` (`char_vanguard_default`) and `Kuro-Oni MK-X Shogun` (`char_kuro_oni`) sync 1P skinned glove PBR suites, forearm vambrace / layered crimson Kote armor visibility, and cyan/crimson wrist emitters via `applyOperatorThemeToSkinnedFpArm()`.
- **Weapon Skins**: Verified zero hand-clipping and intact socket alignment on both M416 Factory Slate (`wrap_factory_slate`) and M416 Sovereign Plasma Core Ultra Legendary (`ultra_m416_sovereign_plasma`).

---

## 12. Animation & Live Gameplay Testing Summary
- **Unit & Geometry Test Suites (`23/23` passing)**:
  - `src/tests/first_person_hands_and_reloads.test.ts` (7/7 passing — includes Identity `bindMatrix` regression guard, zero floating finger blocks guard, live `TRIGGER_SHOE` pivot & index convergence guard, all 10 reload profiles & interruption reset).
  - `src/world/__tests__/firstPersonHandAnatomy.test.ts` (5/5 passing).
  - `src/world/__tests__/firstPersonAnimController.test.ts` (6/6 passing).
  - `src/world/__tests__/firstPersonVisualRemaster.test.ts` (5/5 passing).
- **Live Browser Training Range Inspection (Playwright Chromium 1280×720, 2 Rounds)**:
  - Round 1 caught the critical `SkinnedMesh` `bindMatrix` 10 cm offset bug visually (`r1_m416_ready.png` / `r1_m416_ads.png`).
  - Round 2 confirmed after the Identity `bindMatrix` fix that M416's matte tactical left hand wraps flush around the handguard with thumb riding the upper-left rail, right hand physically wraps the pistol grip, ADS sight picture is unobstructed, sprint holds both grips cleanly, weapon switch to KRISS K9 works smoothly, and browser console logged **0 errors**.

---

## 13. Performance & Preservation Results
- **Zero-GC Render Loop**: `solveSkinnedFpArmIK()`, `poseSkinnedFpFingers()`, and `evaluateWeaponReloadPose()` reuse pre-allocated module-level `THREE.Vector3` / `THREE.Quaternion` / `THREE.Matrix4` temporaries (zero per-frame heap allocations).
- **Draw-Call Reduction**: Removing all 17 separate bone-mounted finger/knuckle plate meshes saves **17 draw calls per frame** on the active 1P viewmodel while upgrading visual realism; preserving `TRIGGER_ASSEMBLY`, `TRIGGER_SHOE`, and `RECEIVER_SPLIT_SEAM` adds only 2 tiny meshes to 1P viewmodels while leaving 3P bot aggressive batching (`TP_WEAPON_SKIP_NAMES`) 100% untouched.
- **Preserved Systems**: Original 1P camera, FOV, mouse/touch/controller/gyro sensitivity, server-authoritative ammo & reload timers, weapon damage/recoil stats, hit detection, maps, Owner Command Center, accounts, and all 92 weapons remain completely intact.

---

## 14. Build & Type-Check Verification
- `compile_applet` (Vite production build): **PASS**
- `lint_applet` (`tsc --noEmit`): **PASS**
- Unit test suite (`23/23`): **PASS**

---

## 15. Remaining Limitations (Honest Disclosure)
1. **No Blender / External DCC Tooling in Container**: Fine-mesh vertex resculpting (e.g., modeling bespoke sewn leather knuckle seams or fingernail beds beyond the existing ZBrush-sculpted `Soldier.glb` 33-bone mesh + normal map) would require Blender/ZBrush outside this container.
2. **Headless SwiftShader Mid-Reload Frame Capture**: In headless Chromium without hardware GPU (~1 FPS software rendering), the 1.9 s M416 reload animation completed between pressing `KeyR` and screenshot flush; mid-reload kinematics were verified via unit tests and live reload ammo transition (`26/120 -> 30/109`), rather than a frozen mid-mag-pull frame.
3. **Live Visual Inspection Coverage for Weapons 2–5 & 7–10**: Weapons `ODEN-127`, `M16A4`, `ACR-6.8`, `FAL-PARA`, `MP40`, `MP7A1`, `MP5-SD`, and `PP-90M1` were geometrically calibrated and unit-tested against the fixed Identity-bound hand rig, while live Training Range visual inspection focused on mastering `M416 VANGUARD` and verifying `KRISS K9` switching.
