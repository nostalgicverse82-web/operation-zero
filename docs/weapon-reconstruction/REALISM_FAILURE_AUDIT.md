# OPERATION ZERO — REALISM FAILURE AUDIT (FIRST 11 RIFLES)

**Audit Scope:** First canonical Armory rifle group (`m4a1`, `ak47`, `scar`, `groza`, `famas`, `xm8`, `an94`, `aug`, `g36`, `parafal`, `kingfisher`)
**Environment Tooling Check:** `node`, `npm`, `python3`, `git` present; **Blender / Substance Painter / Maya / glTF DCC authoring tools are NOT installed** in this container environment (`which blender` returned empty). Zero `.glb`/`.gltf` rifle source files exist in `public/` or `src/`. Every weapon model is currently constructed procedurally in Three.js (`src/world/weapons/riflesAndSmgs.ts`, `src/world/weapons/batch2RiflesAndSmgs.ts`, `src/world/weapons/aaaGunsmithKit.ts`).

---

## Confirmed Failure Root Causes (Previous Implementation)

### 1. Flat 2D Cookie-Cutter Extrusions Instead of 3D Contoured Cross-Sections
- **Root Cause:** `buildAaaExtrudeX()` in `src/world/weapons/aaaGunsmithKit.ts` takes a flat 2D `(Z, Y)` silhouette and extrudes it uniformly across X with a tiny `0.0024–0.0052 m` edge bevel.
- **Visual Symptom:** From side elevation, weapons read as flat cut-out cardboard slabs. When orbited to 3/4 angles or zoomed in, upper receivers, buttstocks, handguards, and magazines have flat vertical slab walls instead of genuine 3D sculpted cross-sections:
  - **M4A1 / Kingfisher:** Upper receivers lack true cylindrical/octagonal upper domes, tapered transition shoulders, recessed curved ejection ports, sculpted flared magwells, and contoured 3D crane/PDW cheek welds.
  - **AK47:** Buttstock and wood handguards are flat rectangular extrusions instead of rounded, tapered hardwood cross-sections with a semi-cylindrical stamped dust cover.
  - **SCAR:** Monolithic upper and "Ugg-boot" stock appear as huge flat tan blocks without chamfered trapezoidal upper walls, stepped lightening recesses, or contoured cheek-riser curvature.
  - **AUG / XM8 / FAMAS / Groza:** Bullpup and composite polymer shells lack organic compound cross-section tapering from rounded buttpad through waisted mid-chassis to sculpted grip/forend contours.
  - **G36 / AN94 / PARAFAL:** Receivers and skeleton/folding stocks read as blocky flat slabs rather than chamfered structural rails, tubular struts, and contoured polymer furniture.

### 2. High-Frequency Normal-Map Aliasing ("TV-Static Speckle")
- **Root Cause:** `generatePbrMapTriple()` in `src/world/weaponPbrSurfaceLab.ts` generated `256×256` textures tiled `3×` with high-frequency per-pixel Sobel noise and combined them with strong specular key/environment lighting.
- **Visual Symptom:** On close-up zoom and medium Armory views (confirmed in live screenshots `b1_m4a1_factory.png` and `b3_kingfisher_ultra.png`), gunmetal, anodized aluminum, and ceramic surfaces exhibit harsh sparkling pixel noise ("TV static" / concrete roughness) instead of clean machined satin metal and fine bead-blasted polymer.

### 3. Missing Crevice / Panel-Seam Shading (Zero Baked Ambient Occlusion)
- **Root Cause:** Procedural meshes carried no vertex ambient occlusion or recessed mechanical seam geometry between upper/lower receivers, handguard junctions, rail slots, and trigger guards.
- **Visual Symptom:** Adjacent dark or tan parts visually fuse into flat shapes lacking depth, making close-up inspection look artificial and toy-like.

### 4. Broken Material Luminance Heuristic Ruining Ultra Legendary Base Bodies
- **Root Cause:** In `src/world/weaponSkinSystem.ts` lines 2922–3059, `applyWeaponSkinToGroup()` cleared `targetMat.map = null` and then classified meshes as primary vs. secondary using `luma` of `orig.colorHex`. Because `WEAPON_PBR` materials store `color: 0xffffff` (so the albedo texture isn't darkened), `luma` evaluated to `1.0 > 0.52` on **every** textured mesh, painting the entire base rifle solid `palette.secondaryHex` (turning Kingfisher Halcyon Leviathan into blinding white static foil and washing out all 11 Legendary skins).

### 5. Duplicate / Misaligned Support-Hand Grip Anchors Across Distinct Rifles
- **Root Cause:** Audit of `src/world/weaponGripProfiles.ts` lines 430–550 revealed:
  - `ak47` and `an94` shared identical support-hand coordinates `[-0.025, -0.024, -0.248]` and `c_clamp_handguard` despite AK47's rounded wood under-barrel forend.
  - `parafal` and `kingfisher` shared identical support-hand coordinates `[-0.026, -0.030, -0.258]`.
  - `scar` and `g36` used `c_clamp_handguard` despite mounted under-barrel foregrips, and `aug` / `groza` used `angled_foregrip` instead of vertical foregrip wrap on their iconic vertical forward grips.

### 6. Armory Close-Up Framing & Callout Clutter
- **Root Cause:** Default Armory callout lines (`WeaponPreview3D.tsx`) draw over the weapon silhouette and close-up zoom limits/lighting exposure wash out metallic edge highlights.

---

## Required Engineering Corrections

1. **True 3D Multi-Section Loft & Hard-Surface Sculpting Engine (`src/world/weapons/sculptedLoftEngine.ts`):**
   - Replace flat 2D slab extrusions on all 11 rifles with true 3D multi-station lofted meshes (`buildLoftedMesh`) supporting smooth cross-section morphing (cylindrical domes, chamfered octagons, rounded wood stocks, ergonomic teardrop grips, curved ribbed magazines, sculpted bullpup hulls, compound-curved creature/wing shells).
   - Apply angle-threshold crease-normal splitting (smooth curved surfaces + crisp CNC chamfers) and baked vertex ambient occlusion (`color` attribute with crevice darkening + panel seams).
2. **Band-Limited 512×512 PBR Surface Lab Upgrade (`src/world/weaponPbrSurfaceLab.ts`):**
   - Eliminate per-pixel static speckle with smooth 512×512 anti-aliased micro-brushed metal, satin anodized aluminum, bead-blasted polymer, stippled elastomer rubber, silky figured walnut/birch wood, swirled Bakelite, royal brushed gold, pearl ceramic, engraved Damascus steel, and clear sapphire optical glass.
3. **Full Individual Reconstruction of All 11 Factory Rifles:**
   - Rebuild each of the 11 rifles (`m4a1`, `ak47`, `scar`, `groza`, `famas`, `xm8`, `an94`, `aug`, `g36`, `parafal`, `kingfisher`) individually using sculpted 3D lofts, recessed ejection ports, realistic bolt carriers, charging handles, gas systems, selectors, takedown pins, muzzle devices, and distinct silhouettes.
4. **Full Recovery & Concept-Art-Accurate Sculpting of All 11 Registered Legendary Finishes:**
   - Fix the `weaponSkinSystem.ts` `luma` / `WEAPON_PBR` bug with curated per-skin semantic zone recipes and rebuild all 11 Ultra attachment groups to match their verified `/public/assets/aistudio/*.jpg` concept artwork.
5. **11 Distinct Weapon-Fitted Grip Profiles & 77-Combination Validation:**
   - Individually calibrate all 11 primary & support grip targets, grip styles (`vertical_foregrip`, `angled_foregrip`, `c_clamp_handguard`), wrist orientations, finger wrap poses, and special-finish clearances across all 7 operators.
