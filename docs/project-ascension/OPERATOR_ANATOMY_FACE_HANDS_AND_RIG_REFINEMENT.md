# OPERATION ZERO — Operator Anatomy, Face, Hands, Armour & Rig Refinement Report

**Milestone:** Character Realism Reconstruction (Five Remastered Operators)  
**Scope:** `char_foundry_hazard` (`foundry_hazard`), `char_cobalt_spectre` (`cobalt_spectre`), `char_crimson_apex` (`crimson_apex`), `char_cyber_ronin_99` (`cyber_ronin`), and `char_emerald_phantom` (`bio_viper`)  
**Preserved Assets:** `char_vanguard_default` (13,147 verts, 53 bones) and `char_kuro_oni_omega` (25,657 verts, 53 bones), along with all operator IDs, accounts, ownership, progression, weapons, gameplay, and multiplayer systems.

---

## 1. Honest Asset Pipeline Disclosure

This container environment does not include Blender or an offline DCC sculpting toolset. Rather than using placeholder primitives or flat billboard overlays, every anatomical face, eyeball, eyelid, eyebrow, outer ear, hair cap, helmet interior liner, toggleable visor, glove knuckle/wrist cuff, multi-part boot, and 360° back/joint armor shell was authored parametrically in Three.js/TypeScript on top of the existing ZBrush-derived `Soldier.glb` 53-bone humanoid armature (extended to 57 bones with 4 Kusazuri accessory bones). Procedural PBR texture maps (`1024×1024` skin albedo/roughness/normal, `256×256` iris/sclera eyeballs, and `256×256` directional hair strands) are synthesized once per operator at runtime with `CanvasTexture` caching and explicit `flipY = false` UV alignment. While this delivers genuinely contoured 3D anatomy, separate toggleable helmet/visor geometry, and real-time facial micro-animation within web and mobile performance budgets, offline ZBrush/Blender retopology and baked photogrammetry scan textures would still be required for AAA cinematic film-grade close-ups.

---

## 2. Complete Sculpted 3D Human Faces (`src/world/operatorHumanFaceRig.ts`)

Each of the five remastered operators now hydrates a distinct, anatomically proportioned 3D human head and continuous neck (`72×56`, ~4,100 vertices per head) mounted beneath `rig.headGroup` and strictly bounded within the helmet interior cavity (`max |X| ≤ 0.082`, `min Z ≥ -0.112`, `max Y ≤ 0.216`) so facial features never clip through helmets or visors:

- **Foundry Hazard (`VANCE_FOUNDRY_HUMAN_HEAD`)**: Square jaw, pronounced supraorbital brow ridge, weathered olive-tan complexion, cheek scar, dense tactical stubble, amber-hazel eyes, buzz-fade hairline.
- **Cobalt Spectre (`KOWALSKI_COBALT_HUMAN_HEAD`)**: High cheekbones, slender recon jawline, cool fair-medium tone, light stubble, steel-blue irises, swept tactical crop.
- **Crimson Apex (`MENDOZA_APEX_HUMAN_HEAD`)**: Athletic angular jaw, fuller cheekbones and lips, warm bronze-brown skin, dark brown irises, high fade.
- **Cyber-Ronin (`TAKAHASHI_RONIN_HUMAN_HEAD`)**: Distinct East Asian facial contour, almond eye-tilt, subtle temple cyber-seam detail, dark irises, side-part crop.
- **Bio-Viper (`VOSS_VIPER_HUMAN_HEAD`)**: Lean gaunt cheekbones, pale-olive complexion, subtle temple bio-interface patch, green-hazel irises, receding tactical cut.

Key anatomical & PBR details implemented and verified in close-up browser inspection:
- Continuous head-to-neck mesh with sternocleidomastoid ridges, laryngeal prominence, supraorbital brow, deeply recessed concave orbital eye sockets, dorsal nasal bridge/tip/alae/nostril recesses, zygomatic cheekbones, sculpted philtrum, upper/lower vermilion lips, mentolabial sulcus, chin, and jawline.
- Individual sculpted 3D outer ears (left/right pinnae), clearcoat 3D eyeballs seated inside the orbital cavities (`eyeDepthZ + 0.0028`) with radial iris striations, limbal ring, upper-eyelid ambient shadow gradient, and articulated upper/lower eyelids + sculpted 3D eyebrows.
- Non-metallic matte skin (`metalness: 0`, roughness mapped `0.62–0.78`, calibrated luminance for ACESFilmic lighting) with anatomically aligned `flipY = false` UV projection (`v=0` crown to `v=1` neck base) and soft buzzed hairline transitions.

---

## 3. Toggleable 3D Helmets, Visors, Hands, Boots & 360° Seamless Armor (`src/world/fiveOperatorsSkinnedAssets.ts`, `src/world/ProceduralModels.ts`)

- **Real Toggleable 3D Helmet & Visor Components**: Separated each remastered operator into distinct `bodyMesh`, `helmetMesh` (with open facial aperture + padded interior liner), `visorMesh`, `bodyEmissiveMesh`, and `helmetEmissiveMesh` meshes driven by `setCharacterHelmetVisorState(rig, { helmetVisible, visorVisible })` with full null safety.
- **Outward-Facing Normal & Winding Audit**: Corrected triangle winding across `createDoubleCurvedVisor`, `createCurvedArmorShell`, and `createLoftedHelmetDome` so every visor, helmet shell, Menpo faceplate, and beveled curved armor plate renders true outward-facing PBR shading with zero front backface-culling or face poke-through when `HELMET ON` + `VISOR ON`.
- **Hands, Wrists & Boots**: Preserved all 5 individual articulated fingers per hand from the `Soldier.glb` skinned base, adding seamless forearm-to-glove wrist cuffs, dorsal carbon/armor knuckle guards, and multi-part constructed 3D boots weighted across `SHIN`, `FOOT`, and `TOE` (including heavy steel-toe treads for Foundry Hazard and split-toe cyber-tabi boots for Cyber-Ronin).
- **360° Seamless Armor Integration**: Added continuous back torso/spine armor plates, rear harness pouches, elbow/knee joint housings, and neck-collar seals across all 5 chassis.

---

## 4. Mobile-Optimized Facial Animation & 3D Character Inspection (`src/world/CharacterAnimator.ts`, `src/ui/WeaponPreview3D.tsx`, `src/ui/AnimationLabDrawer.tsx`)

- **Zero-Waste Facial Animation**: `updateOperatorFaceAnimation` drives natural blinking cycles, subtle eye micro-saccades, ADS brow focus, and breathing jaw micro-motion only when the face is exposed (`!helmetVisible || !visorVisible`) and not at distant LOD (`!input.distantLod`), skipping CPU work completely when concealed or distant.
- **Lazy Per-Operator Hydration**: Each remastered chassis and its human head rig hydrate on first demand without bloating startup memory or disturbing Vanguard/Kuro-Oni.
- **3D Inspection Controls**: Added `Orbit`, `Front`, `Side`, `Back`, `Face`, `Hands`, `Helmet ON/OFF`, `Visor ON/OFF`, and locomotion clips (`Idle`, `Walk`, `Sprint`, `Slide`) to both the Animation Lab (`AnimationLabDrawer.tsx`) and Marketplace/Locker previews (`WeaponPreview3D.tsx`, `data-testid="char-inspect-dock"`), lowering minimum orbit zoom to `0.24` for facial and hand close-ups.

---

## 5. Verification Summary

- **Automated Unit Tests (`9/9` passing)**:
  - `src/world/__tests__/fiveOperatorsRemaster.test.ts` (5/5): 57-bone skinned meshes, Vanguard (13,147 verts / 53 bones) & Kuro-Oni (25,657 verts / 53 bones) preservation, all 7 operator posture personalities, non-disappearing Combat Slide (`Entry -> Active -> Recovery`), Cyber-Ronin Kusazuri thigh clearance, and first-person glove coverage.
  - `src/world/__tests__/operatorAnatomyAndFace.test.ts` (4/4): Distinct 3D face geometry/skin/iris verification, strict helmet interior clearance bounds, outward `-Z` visor normal & forward Z-clearance checks, `HELMET ON/OFF` & `VISOR ON/OFF` toggling, mobile CPU skip when concealed or distant LOD, and constructed boot/back-armor geometry checks.
- **Live Headless Chromium Visual Verification (`0` console errors)**:
  - Multi-round close-up inspection across Animation Lab and Marketplace (`OPERATOR SUITS`) caught and resolved hairline forehead height, inverted `CanvasTexture.flipY`, inside-out eyelid/eyebrow/visor/armor-shell triangle winding, eyeball recess & pupil scale, unarmed hand close-up framing, and verified non-disappearing Combat Slide + `char-inspect-dock` controls.
