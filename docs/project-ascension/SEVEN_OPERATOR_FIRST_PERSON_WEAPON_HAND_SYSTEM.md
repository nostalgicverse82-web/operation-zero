# OPERATION ZERO — Seven-Operator First-Person Weapon & Hand System

## 1. Architecture & Engineering Honesty

The first-person operator hand, glove, forearm, and weapon grip pipeline in **OPERATION ZERO** builds directly on the game's real 33-bone ZBrush-sculpted `Soldier.glb` skinned first-person arm rig (`16` left-arm bones + `17` right-arm bones, bound with identity matrices and zero floating finger blocks).

### Authoring Pipeline Disclosure
Because external 3D DCC software (such as Blender or ZBrush) is not installed in this runtime environment, the seven per-operator 3D forearm armor kits and their 1024×1024 PBR texture suites (`albedoMap`, shared ZBrush-baked `vanguard_normal.jpg`, `roughnessMap`, `metalnessMap`, `emissiveMap`) are authored parametrically in Three.js/TypeScript (`src/world/operatorFirstPersonArmKits.ts`) and layered cleanly onto the real `Soldier.glb` skinned arm skeleton:
- **Zero primitive floating finger geometry**: All 5 articulated three-joint fingers per hand deform exclusively via the real `THREE.SkinnedMesh` bone hierarchy (`Arm_L/R` -> `ForeArm` -> `Hand` -> `Thumb/Index/Middle/Ring/Pinky 1..3`). No `THREE.Mesh` primitives are ever attached to `handBone` or finger bones.
- **Exact camera-facing forearm surface calibration**: Every sculpted 3D forearm kit mounts onto `arm.forearmBone` calibrated to the measured live first-person `LeftForeArm` local camera-facing normal `(-0.968, -0.048, -0.247)`, world-up axis `(-0.320, +0.696, -0.643)`, and skinned forearm radial cross-section (`r ≈ 0.069..0.072`), eliminating underside plate misplacement and sleeve bleed-through.
- **UV-accurate glove and undersleeve material separation**: Per-operator 1024×1024 canvas PBR maps target the verified `Soldier.glb` UV islands (`u: 0.672..0.836` dorsal hand/fingers, `u: 0.852..0.996` palmar grip leather, `v: 0.893..0.911` tightened thumb dorsal shield) so matte fabric undersleeves (`roughness ≈ 0.92–0.94`), grippy rubberized palms, coated polymer/lacquer armor plates, and metallic hardware respond distinctly to lighting.

---

## 2. All Seven Playable First-Person Operator Identities

Each playable operator identity has a unique 3D forearm gauntlet silhouette and dedicated PBR material suite — never a single black sleeve recolored seven ways:

| Operator ID | Identity | First-Person Forearm, Cuff & Glove Construction | Reference Audit |
| --- | --- | --- | --- |
| `char_vanguard_default` | **Vanguard MK-IX Aegis** | Obsidian kintsugi vambrace shell with gold filigree, brushed titanium dorsal rail, recessed cyan energy channel, octagonal gold-bezel cyan wrist emitter, obsidian gloves with Sovereign Gold knuckle/phalanx plates | Matches Reference Image 2 (`9d213ac1`) |
| `char_kuro_oni_omega` | **Kuro-Oni MK-X Shogun** | Matte obsidian sleeve, four overlapping curved crimson-lacquered Japanese Kote horizontal armor bands with gold beveled edges and rivets, razor crimson vertical slit, dark tactical gloves with crimson dorsal plates | Matches Reference Image 7 (`2f3b7d88`) |
| `char_foundry_hazard` | **Foundry Hazard Spec** | Heavy matte gunmetal industrial sleeve with clamped dark-steel bands, bolted burnt-orange/amber dorsal hazard shield plate, dual warm-amber industrial exhaust vents, charcoal reinforced gloves with burnt-amber knuckle armor | Synthesized from Reference Image 1 (`d2c007fc`) + 3P Foundry Hazard suit |
| `char_cobalt_spectre` | **Cobalt Spectre** | Aerodynamic sculpted metallic cobalt-blue recon forearm plate and stealth fin over matte midnight-navy sleeve, crisp electric-cyan micro-piping channels, twin strapped wrist cuffs with brushed steel buckle, dark navy/cobalt stealth gloves | Matches Reference Image 6 (`a0a68440`) |
| `char_crimson_apex` | **Apex Striker Chassis** | Athletic split-plate matte crimson-red upper & lower forearm armor over textured dark carbon-weave shell with recessed ventilation louvers, crimson-ringed wrist cuff, dark/crimson athletic gloves | Matches Reference Image 5 (`2fb46a89`) |
| `char_cyber_ronin_99` | **Cyber-Ronin 1999** | Faceted angular synth-violet cyber-gauntlet framed by twin glowing turquoise energy rails, recessed magenta cyber core inlay, glowing turquoise wrist cuff ring, violet/magenta cyber gloves with turquoise dorsal piping | Matches Reference Image 4 (`4bc6650c`) |
| `char_emerald_phantom` (`char_bio_viper` alias) | **Bio-Viper Operative** | Organic sculpted emerald-green biomechanical carapace ribs with twin glowing acid-lime capillary veins, acid-lime torus wrist seal, dark emerald gloves with bright lime dorsal piping | Matches Reference Image 3 (`406217e9`) |

*Reference Image Audit Note*: Reference Images 1 (`d2c007fc`) and 2 (`9d213ac1`) both depict obsidian-and-gold/amber Vanguard-style gauntlets (with Image 1 warmer amber-orange and Image 2 cooler sovereign gold + cyan). To ensure all seven operators have distinct silhouettes without duplicating Vanguard, Image 2 governs **Vanguard MK-IX Aegis** while Image 1's warm burnt-amber accents are fused with the established 3P **Foundry Hazard Spec** industrial armor plates.

---

## 3. Weapon Grips, Sockets & Multi-Weapon Extensibility

- **M416 Vanguard Master Grip**:
  - Right hand wraps the ergonomic pistol grip (`RIGHT_HAND_GRIP_ANCHOR` / `PrimaryGripTarget`) with opposable thumb and three curled grip fingers.
  - Right index finger articulates independently across its three phalanges to track the live `TRIGGER_SHOE` (`TriggerTarget`) and squeeze smoothly when firing.
  - Left support hand executes a high C-clamp grip on the forend handguard (`LEFT_HAND_SUPPORT_ANCHOR` / `SupportGripTarget`) clear of the magazine well and optic rail, detaching smoothly to manipulate the magazine during reloads and returning cleanly afterward.
- **Standardized Weapon-Rig Socket Aliases (`src/world/weaponGripSystem.ts`)**:
  Every weapon chassis exposes consistent named sockets so all 92 weapons and all 10 major weapon categories (Assault Rifle, SMG, LMG, Marksman, Sniper, Shotgun, Pistol, Revolver, Launcher, Melee) bind seamlessly to the seven-operator arm rig:
  - `PrimaryGripTarget`
  - `SupportGripTarget`
  - `TriggerTarget`
  - `MuzzleSocket`
  - `ADSAlignmentTarget`
  - `WeaponAnimationRoot`

---

## 4. Smooth Animation Blending & Camera Preservation

- **Frame-Rate-Independent Damping**:
  - `poseSkinnedFpFingers` (`src/world/vanguardFirstPersonArmsAsset.ts`) applies exponential per-joint damping across `grip`, `support`, `mag`, `holster`, and `trigger` poses when `dt` is supplied (while remaining deterministic for unit tests when `dt` is omitted).
  - `solveSkinnedFpArmIK` smoothly slerps hand wrist orientation (`lastHandQuat`) to prevent sudden snapping across state changes (`Idle <-> Walk <-> Sprint <-> ADS <-> Fire <-> Reload <-> Weapon Switch <-> Combat Slide`).
  - `FirstPersonAnimController` (`src/world/firstPersonAnimController.ts`) adds a smoothly damped `slideBlend` channel that cants, lowers, and shifts the weapon during Combat Slide while keeping both skinned arms physically locked to the weapon sockets.
- **Strict 1P Camera Preservation**: Default first-person camera position, rotation, FOV, aim ray, crosshair alignment, and HUD layout remain untouched. No third-person camera toggle or debug UI was added.

---

## 5. Lazy GPU Hydration & Performance Discipline

- On initial spawn, **only** the active operator's 3D forearm kit and 1024×1024 PBR texture suite are built and uploaded to the GPU (`getHydratedOperatorKitIds()` has length `1`).
- Switching operators lazily constructs and caches the newly selected operator kit on demand, toggling visibility cleanly with zero redundant mesh rebuilds or frame stalls.
- `disposeOperatorFpArmPbrSuite` provides explicit GPU texture disposal for clean resource lifecycle management across desktop and mobile adaptive performance tiers.

---

## 6. Verification Summary

1. **Automated Unit Tests (`26 / 26 passed`, `0 failed`)**:
   - `src/world/__tests__/sevenOperatorFirstPerson.test.ts`: Verified strict lazy hydration, 7 distinct 3D forearm kits and PBR suites, zero floating meshes on `handBone`, smooth frame-rate-independent finger/IK/slide blending, and standardized sockets across all 10 weapon categories.
   - Existing regression suites (`firstPersonHandAnatomy.test.ts`, `firstPersonVisualRemaster.test.ts`, `firstPersonAnimController.test.ts`, `first_person_hands_and_reloads.test.ts`): All green with zero regressions.
2. **Live Training Range Browser Verification (Two Rounds in Headless Chromium @ 1280×720)**:
   - Round 1 diagnosed underside forearm plate rotation, forearm radius bleed-through, and thumb-tip UV bleed by measuring live `LeftForeArm` world-to-local camera vectors and skinned mesh bounds.
   - Round 2 verified all 7 operators live in the Training Range (`0 console errors`, `0 warnings`) with every operator's sculpted 3D forearm gauntlet, wrist cuff, glove knuckle armor, and two-handed M416 Vanguard grip cleanly facing the camera.
