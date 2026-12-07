# OPERATION ZERO — WEAPON ART OVERHAUL
## SESSION 02 CHECKPOINT: INDIVIDUAL FIREARM CATALOGUE REMASTER, PBR MATERIALS & SKIN INTEGRATION

---

## 1. Strict Task Boundary Compliance

Work in this session was strictly isolated to **weapons, weapon PBR materials/textures, weapon skins, and weapon sight integration**:
- **Modified ONLY**: `src/world/ultraMaterialsAndTextures.ts`, `src/world/weaponParts.ts`, `src/world/SignatureWeapons.ts`, `src/world/weapons/*.ts` (all 7 weapon batch files), `src/world/weaponSkinSystem.ts`, `src/world/weaponSights.ts`, and `src/world/__tests__/weaponRemaster.test.ts`.
- **Untouched**: Maps, operator suits (Vanguard Mk-IX Aegis & Kuro-Oni Mk-X Shogun), lobby architecture, mobile HUD, Developer Command page, progression/missions, gameplay physics, weapon balance/stats, original 1P camera, and multiplayer authority.
- **Preserved**: All 92 weapon IDs, all 11 shared skins (`wrap_*`), all 92 weapon-exclusive Ultra Legendary skins, all 7 canonical sockets (`WeaponRoot`, `RightHandGrip`, `LeftHandGrip`, `StockContact`, `MuzzleSocket`, `MagazineSocket`, `OpticSocket`), Armory stand grounding, and Hold On Operator compatibility.

---

## 2. Honest Toolchain Disclosure

- **Blender**: Not installed in this environment.
- **Actual Workflow Used**: Cached CAD-grade procedural hard-surface authoring in Three.js (`ExtrudeGeometry` bevelled side/receiver/frame/stock silhouettes, `LatheGeometry` turned barrel/muzzle contours, `TubeGeometry` curved triggers, lever loops, and recurve limbs) paired with procedural tangent-space PBR `DataTexture` normal, roughness, and height maps with linear mipmap filtering (`LinearFilter` + `LinearMipmapLinearFilter` + `generateMipmaps = true`).

---

## 3. Root Causes Diagnosed & Fixed

1. **Toy-Like / Gaudy Factory Weapons**:
   - Dozens of base weapon builders previously used `MAT.goldCerakote`, `MAT.cobaltAnodized`, `MAT.crimsonAnodized`, `MAT.tealAnodized`, `MAT.purpleCyber`, and `MAT.neon*` directly on Factory receivers, slides, and handguards.
   - **Fix**: Replaced every single gaudy Factory finish across all 92 weapons with authentic military/industrial PBR finishes (`parkerized`, `teniferSlide`, `stainlessMatch`, `odGreenPolymer`, `fdePolymer`, `walnutOiled`, `walnutCheckered`, `birchLaminate`, `bluedSteel`, `polymer`, `rubber`). Static grep audit verified **0 remaining gaudy Factory references** and automated testing verified **0 non-optic glowing body meshes** across all 92 Factory weapons.
2. **Primitive Boxy Silhouettes on Pistols, Revolvers, Classic Rifles, Shotguns, DMRs & Crossbow**:
   - Pistols, revolvers, lever-action/bolt-action rifles, and the crossbow previously relied heavily on stacked `BoxGeometry` primitives.
   - **Fix**: Built reusable cached CAD hard-surface sub-assemblies in `src/world/weaponParts.ts` (`createTriggerAssembly`, `createPistolFrame`, `createPistolSlide`, `createRevolverCylinder`, `createClassicWoodStock`, `createCrossbowProd`, `tubeCurveGeo`) and rebuilt individual weapon builders across `SignatureWeapons.ts`, `riflesAndSmgs.ts`, `shotgunsSnipersPistols.ts`, `batch2RiflesAndSmgs.ts`, `batch3ShotgunsAndSnipers.ts`, `batch4DmrsAndLmgs.ts`, `batch5PistolsAndLaunchers.ts`, `specialAndHeavy.ts`, and `legacyWeapons.ts`. Programmatic audit confirmed **710 sculpted CAD meshes** across all **92 / 92** firearms and curved `TRIGGER_SHOE` on **92 / 92** weapons.
3. **Nearest-Neighbor Blocky Wood Grain & White Specular Speckles (Caught in Live Browser Round 1)**:
   - Three.js `DataTexture` defaults to `THREE.NearestFilter` without mipmaps, causing visible blocky pixels on walnut stocks (`Kar98K`, `M1887`, `AK47`) and shimmering white specular specks on metallic skins (`Dragonfire Magma`).
   - **Fix**: Enabled `magFilter = THREE.LinearFilter`, `minFilter = THREE.LinearMipmapLinearFilter`, and `generateMipmaps = true` across bump, roughness, and normal `DataTexture` generators in `src/world/ultraMaterialsAndTextures.ts`, and refined tangent-space normal strengths. Verified silky-smooth wood grain and zero speckle noise in Live Browser Round 2.
4. **Shared Skins Feeling Like Flat Recolours & Monochrome Wood Wash (Caught in Live Browser Round 1)**:
   - Shared skins (`wrap_solar_gold`, `wrap_dragonfire_magma`, `wrap_bloodmoon_ronin`, `wrap_emerald_viper`, `wrap_void_phantom`, `wrap_frostbyte_zero`, `wrap_hypernova_plasma`, `wrap_aurora_synth`, `wrap_neon_pulse`, `wrap_violet_ion`) previously only tinted base materials, and wood furniture got washed into bright monochrome secondary colour.
   - **Fix**: Added bespoke `SHARED_SKIN_TREATMENTS` (distinct PBR patterns, metalness, roughness, clearcoat) + non-obstructive side-mounted `SHARED_SKIN_TRIM_ATTACHMENTS` (10–12 precision receiver/handguard trim elements kept strictly clear of the ADS sight corridor and cleanly disposed on Factory revert) + dark charcoal-stained laminate zoning for wood furniture on shared skins.
5. **Oversized Mid-Slide Rifle Aperture Sight on Pistols (Caught in Live Browser Round 1 on `G18`)**:
   - `installSightPicture` in `src/world/weaponSights.ts` defaulted `anchorZ` to `-0.02` (middle of a pistol slide) and used rifle-sized `17mm` aperture ears + windage drum on iron-sight pistols.
   - **Fix**: Added `compactPistol` dovetail 3-dot iron sight profile in `buildIron` anchored cleanly at the rear of the pistol slide, verified visually on `G18` in Live Browser Round 2 and programmatically across all 92 weapons in `sights.test.ts`.

---

## 4. Verification Results

### Automated Tests (`npx --yes tsx --test ...`) — **35 / 35 PASS**
- `src/tests/catalogue.test.ts`: 8/8 PASS (92 unique weapon geometry signatures, muzzle alignment, stubby `fgl24`, normalized Armory stats, zero material/geometry leaks).
- `src/tests/sights.test.ts`: 4/4 PASS (explicit optics, clear ADS sight line across all non-scoped weapons, zero floating scopes/risers/front posts across all 92 weapons, studio reflection map).
- `src/tests/ultra_legendary_skins.test.ts`: 5/5 PASS (all 92 Ultra Legendary 1-to-1 bindings, zero cross-weapon bleed, ADS corridor clearance, clean disposal, 1P & 3P runtime attachment).
- `src/world/__tests__/weaponRemaster.test.ts`: 6/6 PASS (all 92 weapons `>= 12` root children + 7 canonical sockets, military PBR material separation, rubber grip matte preservation, all 10 non-Factory shared skins mount bespoke side trim and revert cleanly, all 92 Factory weapons have `TRIGGER_SHOE` and 0 body neon).
- `src/world/__tests__/projectAscension.test.ts`: 4/4 PASS (Armory stand physical contact, Factory neon suppression, 1P trigger pull sync, `NEON FOUNDRY` untouched).
- `src/world/__tests__/locomotion.test.ts`: 8/8 PASS (Vanguard & Kuro-Oni 53-bone rig, 1P operator hands/gauntlets, 3P weapon grip transitions).

### Live Browser WebGL Visual Inspection (Playwright CDP, 1280x800, 0 Console Errors)
- **Round 1 Inspected**: Lobby Vanguard + M416 Ultra Legendary, AK47 Molten Warlord Ultra Legendary, AK47 Dragonfire Magma, Kar98K Factory, M1887 Factory, G18 Factory, Hold On Operator (Vanguard + G18 Factory).
- **Round 2 Re-Verified After Fixes**: AK47 Factory (clean walnut + Bakelite mag + blued steel), AK47 Dragonfire Magma (zero specular speckles + two-tone laminate/crimson contrast + side louver trim), Kar98K Factory (smooth mipmapped walnut Mauser stock), G18 Factory (sleek rear-mounted 3-dot combat iron sights on matte Tenifer slide).

---

## 5. Honest Remaining Polish Opportunities (Next Session Candidates)

- **Batch 2 Secondary Rifles/SMGs Custom Extrusion Pass**: 10 secondary weapons in `batch2RiflesAndSmgs.ts` (`g36`, `kingfisher`, `m7`, `parafal`, `xm8`, `bizon`, `cg15`, `mac10`, `skorp`, `ump`) have had all Factory materials remastered, gaudy colours stripped, and curved `TRIGGER_SHOE` + sculpted parts verified, but can still receive even deeper dedicated receiver/handguard extrusion silhouettes in a future pass to match the bespoke sculptural density of `ak47`, `scar`, `aug`, `kar98k`, `m1887`, and `svd_dragunov`.
- **Per-Weapon Visual Screenshot Sweep**: Live visual inspection verified representative models across Rifle, Sniper, Shotgun, Pistol, Shared Premium, Ultra Legendary, and Hold On Operator; remaining individual weapons (`DMR`, `LMG`, `Launcher`, `Experimental`, `Crossbow`) passed all automated geometry, socket, optic, and stand-contact assertions and can be visually spot-checked individually in Armory as desired.
