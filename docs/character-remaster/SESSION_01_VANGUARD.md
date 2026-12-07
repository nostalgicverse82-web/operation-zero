# OPERATION ZERO — CHARACTER REMASTER CHECKPOINT
## SESSION 01: VANGUARD MK-IX AEGIS (`char_vanguard_default`)
**Rarity Tier:** Mythic — Ultra Legendary Operator  
**Reference Target:** Panel 1 (`VANGUARD MK-IX AEGIS`) of `/public/assets/aistudio/characters_of_my_game_004bf9bb.png`  
**Status:** Complete, Integrated, Visually Verified & Unit-Tested (`32/32` tests passing)

---

## 1. Files Modified & Created

### Created / Generated Assets & Scripts
- `/scripts/buildVanguardSkinnedAsset.mjs` — Offline ZBrush glTF (`Soldier.glb`) rest-pose baker, 53-bone skinning weight mapper, motion-capture delta-quaternion extractor (`Idle`, `Walk`, `Run`), contoured 3D tactical equipment generator, and continuous double-sided pleated 3D tactical cape builder (`createSmoothTacticalCapePart`).
- `/public/models/vanguard_skinned.bin` — Quantized binary `SkinnedMesh` asset (`356,132` bytes total) packing `VANGUARD_SKINNED_BODY` (`11,875` vertices) and `VANGUARD_SKINNED_VISOR` (`109` vertices).
- `/public/models/vanguard_normal.jpg` — `1024×1024` ZBrush tangent-space normal map.
- `/public/models/vanguard_diffuse_raw.jpg` — `1024×1024` ZBrush base diffuse map used by the runtime PBR material synthesizer.
- `/src/world/vanguardSkinnedBuffer.ts` — Embedded Base64 binary geometry buffer (`VANGUARD_SKINNED_B64`), exact 53-bone world rest coordinates (`VANGUARD_BONE_WORLD_REST`), and extracted motion-capture clips (`VANGUARD_MOCAP_CLIPS`).
- `/src/world/vanguardSkinnedAsset.ts` — Synchronous `BufferGeometry` unpacker (`getVanguardSkinnedGeometries()`) and custom `1024×1024` PBR texture synthesizer (`getVanguardPbrTextures()`, `createVanguardSkinnedMaterials()`).
- `/docs/character-remaster/SESSION_01_VANGUARD.md` — Dedicated Session 01 engineering checkpoint document.

### Modified Runtime & Test Files
- `/src/world/ProceduralModels.ts` — Expanded `CharacterModelRig` to a 53-bone hierarchical skeleton (`0..52`), bound `VANGUARD_SKINNED_BODY` (`THREE.SkinnedMesh`) and `VANGUARD_SKINNED_VISOR` (`THREE.Mesh`), calibrated 3-joint × 5-finger hand hierarchies to exact Mixamo finger bone world rest positions, and isolated `suitDetailsByChassis` so non-Vanguard procedural overlays remain hidden on `vanguard` while the other 6 operator suits remain untouched.
- `/src/world/CharacterAnimator.ts` — Added `RUN` state to `ActorAnimState`, implemented `sampleMocapClip()` SLERP evaluation for motion-captured `Idle`, `Walk`, and `Run` clips across the 53-bone hierarchy, added `Sprint` overdrive (`1.38×`), `Crouch`, `Slide`, `Jump/Fall/Land`, `ADS`, `Fire`, `Reload`, and 2-bone analytical arm IK (`solveTwoBoneArmIK`) with 30-joint finger curl.
- `/src/ui/WeaponPreview3D.tsx` — Set Sovereign Gold (`#f5b427`) holographic pedestal accent for `char_vanguard_default`, added `Walk`, `Run`, `Sprint`, `Crouch`, `Jump`, and `Test Seq` preview animation modes, and docked the Studio Inspector drawer cleanly at the bottom of the viewport.
- `/src/progression/ProgressionManager.ts` — Updated `char_vanguard_default` swatch palette (`#141822` Obsidian Black, `#d99b22` Sovereign Gold, `#f5b427` Tactical Amber-Gold) and description in `COSMETIC_CATALOG`.
- `/src/tests/gameplay.test.ts` — Added comprehensive assertions verifying `VANGUARD_SKINNED_BODY` (`11,875` vertices, `53` bones), `VANGUARD_SKINNED_VISOR`, zero visible primitive body/limb meshes on `vanguard`, `RUN` vs `SPRINT` state differentiation, and 2-bone analytical arm IK grip accuracy.

---

## 2. 3D Modelling & Sculpting Workflow Used

1. **Base Organic ZBrush Sculpt (`Soldier.glb`)**:
   - Extracted the 49-joint Mixamo-rigged ZBrush tactical soldier sculpt and baked it into Operation Zero's standing arms-down rest pose (`1.76m` total height, `8-head` realistic human proportions).
   - Refined helmet-to-collar proportions (`Head` scaled `(1.15, 0.90, 1.04)` and `Neck` settled `-1.8cm` Y, `+1.2cm` Z) so the helmet sits naturally inside the armored collar.
   - Calibrated upper-arm (`0.2500m`) and forearm+palm (`0.3300m`) lengths to match the analytical 2-bone IK solver (`solveTwoBoneArmIK`).
2. **Sculpted 3D Tactical Enhancements Merged into `VANGUARD_SKINNED_BODY`**:
   - **Helmet (`1: headGroup`)**: Recessed visor (+2.2mm inset), contoured ballistic brow shroud with Sovereign Gold trim strip, lower mandible visor rim with gold strip, forehead Wilcox 3-hole NVG mount shroud with gold locking latch, left/right Ops-Core ARC side rails + comms ear-pro shells with gold accent rings, and rear counterweight battery pack.
   - **Neck Scarf / Cowl & Gorget Collar (`48: neckBone` + `47: spine2Bone`)**: Dual overlapping contoured dark Cordura tactical scarf rings wrapping the neck and upper collar above a Sovereign Gold collar gorget rim.
   - **Chest Rig & Pouches (`47: spine2Bone` + `46: spine1Bone`)**: Reinforced Cordura shoulder straps with anodized gunmetal & Sovereign Gold Cobra buckles, raised 3D center-chest Sovereign Gold Triangle (`△`) insignia, left PTT radio box, and triple front 5.56mm Kydex magazine pouches with gold retention bands and pull tabs.
   - **Belt, Thigh Straps & Holsters (`44: hipsBone`, `2: leftLeg`, `5: rightLeg`, `3: leftLowerLeg`, `6: rightLowerLeg`)**: Tactical belt buckle, dual contoured Sovereign Gold horizontal thigh retention straps hugging each thigh, compact outer-thigh holster pods, and lateral knee hinge bolts.
   - **Continuous Pleated 3D Tactical Cape (`createSmoothTacticalCapePart`)**: A `24 × 24` double-sided, smoothly curved and sinusoidal-pleated 3D cloth mesh (`BufferGeometry`) draping from `y = 1.44m` behind the shoulders down to `y = 0.27m` behind the calves, with a matte obsidian-black body (`UV_SWATCH.CORDURA`) and a continuous Sovereign Gold outer border (`UV_SWATCH.GOLD`), smoothly weighted across `spine2Bone (47)`, `spine1Bone (46)`, `hipsBone (44)`, `leftLeg (2)`/`rightLeg (5)`, and `leftLowerLeg (3)`/`rightLowerLeg (6)`.

---

## 3. Material & Texture Details (`1024×1024` PBR Suite)

- **Normal Map**: `/public/models/vanguard_normal.jpg` (`1024×1024` ZBrush tangent-space normal map, `normalScale = (1.35, 1.35)`).
- **Albedo, Roughness & Metalness Maps**: Synthesized at `1024×1024` in `getVanguardPbrTextures()` from `/public/models/vanguard_diffuse_raw.jpg` with five physically distinct material classes matching Panel 1 of `/public/assets/aistudio/characters_of_my_game_004bf9bb.png`:
  1. **Deep Matte Obsidian-Black Ballistic Composite Armor (`#141822`)**: Satin-matte protective finish (`roughness = 0.56`, `metalness = 0.18`) across all armor plate interiors.
  2. **Brushed Sovereign Gold Armor Trim & Insignia (`#f5b427`)**: High-contrast metallic gold (`roughness = 0.20..0.23`, `metalness = 0.92..0.94`) mapped to helmet crown stripes, collar yoke stripes, upper shoulder pauldron crests, sculpted armor plate bevel borders, knee-pad chevrons, glove knuckle ridges, thigh straps, cape border, and the center-chest `△` insignia.
  3. **Machined Dark Gunmetal Hardware (`#2e3746`)**: Respirator grille, buckles, side rails, and knee hinge bolts (`roughness = 0.27`, `metalness = 0.84`).
  4. **Matte Obsidian Ripstop Combat Cloth & Cape (`#0f1219` / `#10131b`)**: Micro-ripstop weave (`roughness = 0.87..0.92`, `metalness = 0.03`) with zero plastic/chrome glare.
  5. **Glowing Amber-Gold Ballistic Visor (`VANGUARD_SKINNED_VISOR`)**: `MeshPhysicalMaterial` (`color: 0xffd27a`, `emissive: 0xff9d0a`, `emissiveIntensity: 0.68`, `roughness: 0.08`, `metalness: 0.90`, `clearcoat: 1.0`) with internal hexagonal optical grid.

---

## 4. Skeleton & Rig Details (53-Bone Hierarchy)

- **Total Bones Bound to `VANGUARD_SKINNED_BODY`**: `53` (`bones[0..52]`):
  - `0`: `bodyGroup` (root container)
  - `1`: `headGroup` (`[0.0003, 1.5506, 0.0430]`)
  - `2..4`: `leftLeg`, `leftLowerLeg`, `leftFoot`
  - `5..7`: `rightLeg`, `rightLowerLeg`, `rightFoot`
  - `8..10`: `leftArm`, `leftForearm`, `leftWrist`
  - `11..25`: 15 Left Hand Phalanx Bones (`thumb`, `index`, `middle`, `ring`, `pinky` × `proximal`, `intermediate`, `distal`)
  - `26..28`: `rightArm`, `rightForearm`, `rightWrist`
  - `29..43`: 15 Right Hand Phalanx Bones (`thumb`, `index`, `middle`, `ring`, `pinky` × `proximal`, `intermediate`, `distal`)
  - `44`: `hipsBone` (`[-0.0016, 1.0613, -0.0115]`)
  - `45`: `spineBone` (`[-0.0012, 1.1562, 0.0024]`)
  - `46`: `spine1Bone` (`[-0.0008, 1.2669, 0.0187]`)
  - `47`: `spine2Bone` (`[-0.0003, 1.3935, 0.0372]`)
  - `48`: `neckBone` (`[0.0003, 1.5178, 0.0461]`)
  - `49..50`: `leftClavicleBone`, `rightClavicleBone`
  - `51..52`: `leftToeBone`, `rightToeBone`

---

## 5. Animation Compatibility & Weapon Gripping

- **Motion-Captured Locomotion Clips (`VANGUARD_MOCAP_CLIPS`)**:
  - `Idle` (`30` frames, `1.967s`), `Walk` (`31` frames, `1.033s`), and `Run` (`21` frames, `0.700s`) drive `hipsBone`, `spineBone`, `spine1Bone`, `spine2Bone`, `neckBone`, `headGroup`, `leftClavicleBone`, `rightClavicleBone`, and all 8 leg/foot/toe joints via smooth quaternion SLERP.
- **Full State Machine Coverage**:
  - `IDLE`, `WALK`, `RUN`, `SPRINT`, `CROUCH_IDLE`, `CROUCH_WALK`, `SLIDE`, `JUMP_TAKEOFF`, `AIRBORNE_FALL`, `LAND_RECOVERY`, `ADS`, `FIRE`, `RELOAD`, `WEAPON_SWITCH`, `INSPECT`.
- **Two-Handed Analytical Arm IK & 30-Joint Finger Articulation**:
  - Right hand locks onto `PrimaryGrip` (pistol grip, error `< 5.5cm`) with index finger on the trigger; left support hand locks onto `SupportGrip` (`FRONT_FOREGRIP` / handguard, error `< 5.5cm`) across all 92 weapons.

---

## 6. Integration Locations Verified

1. **Main Lobby 3D Operator Showcase** (`WeaponPreview3D` with `lobbyShowcase={true}`)
2. **Locker Operator Chassis Preview & Studio Inspector** (`3/4 Tactical`, `Front Muzzle`, `Rear Stock`, `Left Profile`, `Right Profile`, `Core Closeup`, `Walk`, `Run`, `Sprint`, `Crouch`, `Jump`, `Test Seq`)
3. **Marketplace Character Skin Preview** (`char_vanguard_default`)
4. **Live Match / Combat Range Third-Person Player & Bot Rigs** (`Team 1 Alpha` default operator)

---

## 7. Performance Metrics

- **Draw Calls for Operator Body + Armor + Cape**: `1` single `THREE.SkinnedMesh` draw call (`VANGUARD_SKINNED_BODY`, `11,875` vertices) + `1` visor draw call (`VANGUARD_SKINNED_VISOR`, `109` vertices).
- **Binary Payload Size**: `356,132` bytes (`public/models/vanguard_skinned.bin`), decoded once and cached in memory (`cachedGeometries` + `cachedPbrTextures`).
- **Browser Console Errors**: `0` errors, `0` warnings.

---

## 8. Next Steps for Session 02

- **Session 02 Target**: Character #2 in `/public/assets/aistudio/characters_of_my_game_004bf9bb.png` — **KURO-ONI MK-X SHOGUN** (`char_kuro_oni_omega`, Mythic Obsidian & Imperial Crimson Cyber-Shogun Armor).
