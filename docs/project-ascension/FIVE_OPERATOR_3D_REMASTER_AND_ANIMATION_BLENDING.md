# OPERATION ZERO — NEON 4 MAX: Five Operator Master Remaster, Disappearing Slide Root-Cause Fix & Layered Animation Blending

## 1. Executive Summary & Honest Tooling Disclosure

This milestone remasters the five remaining OPERATION ZERO operators (`char_foundry_hazard`, `char_cobalt_spectre`, `char_crimson_apex`, `char_cyber_ronin_99`, and `char_emerald_phantom`) directly inside the existing OPERATION ZERO runtime while preserving `char_vanguard_default` (13,147-vertex, 53-bone skinned rig) and `char_kuro_oni_omega` (25,657-vertex + 648-vertex emissive, 53-bone skinned rig) completely untouched.

### Honest Asset-Pipeline Disclosure
- **Blender is not installed in this container environment** (`which blender` returns empty), so offline DCC `.glb` sculpting/export could not be performed inside this workspace.
- Rather than pretending primitive box/sphere overlays are equivalent to sculpted 3D art, all five operators were built in **`/src/world/fiveOperatorsSkinnedAssets.ts`** as **genuine multi-surface 57-bone `THREE.SkinnedMesh` rigs** grounded on the authentic ZBrush-sculpted `Soldier.glb` anatomical base body (vertices `0..7324`, preserving 5-finger articulated gloved hands, forearms, limbs, and boots while stripping Vanguard's helmet and Vanguard's appended cape/armor overlays `7325..13146`).
- Every operator receives bespoke contoured helmets, curved armor shells, chamfered plates, sculpted tubes/ribbons, optional physical mirror visors, restrained emissives, and dedicated 1024×1024 PBR texture suites (albedo, tangent-space normal map, roughness map, and metalness map) with distinct matte fabric vs satin composite vs machined metal vs glossy visor material responses.
- Because the geometry is authored programmatically on top of the ZBrush humanoid base rather than sculpted in Blender/ZBrush from scratch, organic micro-wrinkle curvature on the bespoke armor plates has code-sculpted parametric fidelity rather than studio-sculpted high-poly baked normals.

---

## 2. Exact Mapping of the Five Reference Images to Canonical Operator IDs

| Ref # | Canonical ID | Display Name | Chassis Key | Key Sculpted Geometry & PBR Material Separation |
| :--- | :--- | :--- | :--- | :--- |
| **1** | `char_foundry_hazard` | **Foundry Hazard Spec** | `foundry_hazard` | Segmented matte charcoal/gunmetal industrial helmet + dual-canister mechanical jaw respirator + warm amber vents; heavy chamfered gunmetal chest cuirass with burnt copper/rust-orange underside straps & collar/pauldron amber slits; matte black ripstop undersuit, utility belt + buckle + groin codpiece; segmented rust-orange + charcoal forearm bracers; prominent burnt-orange outer thigh holsters/plates with dark steel trim; heavy knee guards and tactical boots. |
| **2** | `char_cobalt_spectre` | **Cobalt Spectre** | `cobalt_spectre` | Sleek aerodynamic smooth midnight-navy recon helmet with glossy jet-black double-curved mirror visor + subtle cyan cheek accent slits; slim athletic form-fitting navy carapace over black undersuit; dual angled matte obsidian pectoral plates; 4-row segmented abdominal flex plates; slim curved navy pauldrons, forearm guards, thigh/shin shells, and stealth boots. Zero bulk. |
| **3** | `char_crimson_apex` | **Apex Striker Chassis** | `crimson_apex` | Aggressive athletic V-taper silhouette; dark charcoal helmet with glossy dark curved full-face visor & crimson lower jaw/ear trim; layered angular crimson shoulder pauldrons & upper chest chevron harness over dark carbon-weave segmented abs and central dark sternum plate; dark forearm vambraces with crimson wrist cuffs; dark front thighs flanked by crimson outer-thigh armor plates; dark knee caps and black/crimson shin greaves. |
| **4** | `char_cyber_ronin_99` | **Cyber-Ronin 1999 [Animated]** | `cyber_ronin` | Futuristic Kabuto samurai helmet (deep-violet dome, brushed metallic silver crescent Maedate crest on forehead, flared Fukigaeshi ear wings with glowing magenta square runes, 3-tier layered Shikoro neck guard, dark Menpo faceplate with sharp glowing magenta V optic slit); layered violet Do chest cuirass with turquoise/cyan metallic piping & gorget; 3-tier lamellar Sode shoulder guards; braided black Obi waist sash; **4 hanging segmented Kusazuri waist/thigh tassets weighted to accessory bones `53..56`**; violet/cyan Kote bracers, Suneate greaves, and cyber-tabi footwear. |
| **5** | `char_emerald_phantom` | **Bio-Viper Operative [Animated]** | `bio_viper` | Sculpted organic-biomechanical deep emerald-jade exoskeleton helmet with recessed dark visor slit & contoured brow/jaw; anatomically contoured emerald muscle-plate carapace over pitch-dark sinewy undersuit channels; restrained bright lime-emerald bioluminescent capillary veins tracing collar, chest flanks, ribs, outer forearms, outer thighs, shins, and boot insteps; smooth emerald deltoids, reinforced forearms, thigh/calf greaves, and dark boots with emerald instep pods. |

---

## 3. Root-Cause Diagnosis & Fix for the Disappearing Slide Animation

### Root Causes Identified
1. **Underground Root Sink & Vertical Mesh Squash (`CharacterAnimator.ts`)**: The previous slide state applied `targetBodyY = -0.62` and `targetBodyScaleY = 0.72` directly to `rig.bodyGroup`, pushing the lower limbs and pelvis underground below `y = 0` and squashing the entire character vertically.
2. **Instant 1-Frame Snapping**: `slideBlend` snapped immediately on `state === 'SLIDE' ? 1 : ...` with no Entry -> Active -> Recovery transition curve.
3. **Weapon/Arm IK Desync During Low Pelvis**: `chestDeltaY` was clamped at `-0.36`, causing the weapon and 2-bone IK arms to separate vertically from the sliding torso.
4. **Camera Framing Clip (`ThirdPersonCameraRig.ts`)**: Third-person camera pivot dipped too close to ground without slide-specific follow clearance.

### Engineering Fix Implemented
- **100% Anatomical Skeletal Slide (`CharacterAnimator.ts`)**:
  - Removed all `bodyGroup.scale.y` compression (`targetBodyScaleY = 1.0`) and underground `bodyGroup.position.y` sinking (`targetBodyY = 0`).
  - Added explicit 3-phase slide state tracking (`slidePhase: 'NONE' | 'ENTRY' | 'ACTIVE' | 'RECOVERY'`) with damped `slideBlend` (`16/s` entry, `11/s` recovery).
  - Lowered `hipsBone.position.y` anatomically from `1.06m` standing to `~0.46m` above ground with `-0.30 rad` pelvis recline, counter-pitched spine chain so head (`> 0.85m`), chest, and aimed weapon stay upright and clearly visible, extended lead left leg (`+1.34/+1.18 rad`, heel skimming above floor), and laterally folded trail right leg (`+0.82 rad` thigh with `+0.85` roll, `-1.46 rad` shin; knee and boot strictly above `y = 0`).
  - Expanded `chestDeltaY` clamp from `-0.36` to `-0.68` so held weapons and 2-bone IK arms remain locked to the sliding shoulders.
- **Third-Person Slide Framing (`ThirdPersonCameraRig.ts`)**:
  - Added bounding heights for `char_cyber_ronin_99` (`2.04m`) and `char_foundry_hazard` (`1.96m`).
  - Added slide-aware framing (`targetHeightFraction = 0.52`, `+0.24m` follow pull-back, `targetPivotHeight >= 0.58m`) so the complete sliding operator stays framed cleanly above the floor and above the bottom HUD.

---

## 4. Shared 57-Bone Rig, Layered Blending & Operator Personalities

- **53-Bone Preservation + 57-Bone Extended Skeleton (`ProceduralModels.ts`)**:
  - `vanguardSkeleton` remains at **exact 53 bones** for Vanguard MK-IX Aegis and Kuro-Oni MK-X Shogun.
  - `extendedSkeleton` shares the exact same 53 live humanoid bone instances plus **4 hips-parented Kusazuri accessory bones** (`53: TASSET_FRONT_BONE`, `54: TASSET_LEFT_BONE`, `55: TASSET_RIGHT_BONE`, `56: TASSET_BACK_BONE`).
- **Dynamic Kusazuri Accessory Bone Solver (`CharacterAnimator.ts`)**:
  - Computes real-time pelvis-relative left/right thigh flexion combined with `crouchBlend`, `airBlend`, and `slideBlend` to flare Cyber-Ronin's front, left, right, and rear tasset panels smoothly outward with zero thigh clipping.
- **7 Distinct Operator Posture Personalities (`CharacterAnimator.ts`)**:
  - Expanded `CHARACTER_POSTURE_PROFILES` to all 7 operators (`vanguard`, `kuro_oni`, `foundry_hazard`, `cobalt_spectre`, `crimson_apex`, `cyber_ronin`, `bio_viper`) controlling idle breathing cadence/amplitude, stance width, sprint lean, stride bias, shoulder roll, weapon ready yaw, and landing absorption.
  - Added velocity gait-tier hysteresis (`0.42/0.28`, `5.8/5.1`, `7.8/7.1`) to eliminate jitter at Walk/Run/Sprint boundaries.
- **First-Person Gloves & Forearms (`weaponGripSystem.ts`, `vanguardFirstPersonArmsAsset.ts`)**:
  - Fixed the canonical ID mismatch (`char_emerald_phantom` added alongside `char_bio_viper` alias) and extended `applyOperatorThemeToSkinnedFpArm` to style carapace/cuff/rail/Kote plates across all 7 operators (Cyber-Ronin uses layered samurai Kote lamellae in deep violet + cyan trim + magenta emitter) while preserving Vanguard and Kuro-Oni defaults.
- **Mobile & Desktop Lazy Performance Architecture (`ProceduralModels.ts`, `fiveOperatorsSkinnedAssets.ts`)**:
  - Removed legacy primitive detail arrays for the 5 remastered operators and replaced them with lightweight lazy containers; geometry and 1024×1024 PBR textures are constructed and cached strictly on first equip (`applyCharacterSkinToRig`).
- **Animation Lab & Showcase Integration (`AnimationLabDrawer.tsx`, `WeaponPreview3D.tsx`)**:
  - Exposed all **7 canonical operators** and the **Combat Slide** clip in Animation Lab with operator-matched studio accents, tall crest camera clearance for Cyber-Ronin/Kuro-Oni, and instant pose warm-up.

---

## 5. Verification Results

### Automated Unit Tests (`npx --yes tsx --test`)
- **`src/world/__tests__/fiveOperatorsRemaster.test.ts` (5/5 PASS)**:
  1. Lazy 57-bone `SkinnedMesh` instantiation for all 5 remastered operators with distinct vertex counts and hidden legacy primitives, while preserving Vanguard (13,147 verts, 53 bones) and Kuro-Oni (25,657 verts, 53 bones).
  2. All 7 operators have unique `CharacterPostureProfile` personalities and finite bone transforms across all locomotion/combat states.
  3. Disappearing Slide regression check across all 7 operators: `bodyGroup.scale.y === 1`, `bodyGroup.position.y >= 0`, `hipsBone.position.y` smoothly drops to `0.38..0.62m` during Active Slide and recovers `> 0.90m`, all feet/hips/head world landmarks stay strictly above ground, and `ThirdPersonCameraRig` keeps `focusPos.y >= 0.50m` and `cameraPos.y >= 0.35m`.
  4. Cyber-Ronin Kusazuri accessory bones dynamically flare outward during Slide compared to Idle.
  5. First-person hand/forearm themes cover all 7 canonical IDs including `char_emerald_phantom`.
- **`src/tests/gameplay.test.ts`**: Updated slide assertion to validate anatomical skeletal hip compression without root squash/sink; gameplay physics, slide duct traversal, combat, and multiplayer checks pass.

### Live Headless Browser Visual Verification (2 Rounds)
- **Round 1 Critique Caught & Fixed**:
  1. Stripped Vanguard's appended tactical cape and overlay geometry (`i > 7324`) from the base humanoid extractor so all 5 remastered operators have clean, cape-free silhouettes.
  2. Fixed unarmed arm abduction sign in `CharacterAnimator.ts` (`leftArm.rotation.z = -0.13`, `rightArm.rotation.z = +0.13`) and added initial pose warm-up in `WeaponPreview3D.tsx` so relaxed unarmed arms hang naturally along the sides instead of folding across the chest.
  3. Deepened Bio-Viper's dark sinew undersuit contrast (`#0a100d` vs `#14442b` emerald carapace + `#82ff4d` veins) to match Reference #5.
  4. Ordered the Animation Lab `Combat Slide` loop to open immediately in the active low slide before cycling through Recovery -> Sprint -> Slide Entry.
- **Round 2 Confirmation**:
  - Verified all 5 newly remastered operators (`Foundry Hazard`, `Cobalt Spectre`, `Apex Striker`, `Cyber-Ronin 1999`, `Bio-Viper`) side-by-side against the 5 reference images and verified active `Combat Slide` playback on Cyber-Ronin, Foundry Hazard, and Apex Striker with zero console errors, zero WebGL warnings, clean Kusazuri tasset clearance, and 100% above-floor visibility.
