# OPERATION ZERO — Prompt 01 Checkpoint: Complete Visual Asset Remaster

**Session Date:** 2026-11-20  
**Scope:** Implementation Prompt 01 — Complete Character Hand Integration, Firearm & PBR Material Remaster, Weapon Skin Upgrade, Armory `HOLD ON OPERATOR` Preview, and 3D Presentation Environments  
**Status:** Core implementation, unit tests, browser visual verification (2 passes), and build verification complete. Ready for handoff to Prompt 02 (Animation, Cinematics & Sound Remaster).

---

## 1. Tooling & Asset Workflow (Honest Disclosure)

- **Environment Check:** Blender is not installed in this Linux execution container (`python3` and `ffmpeg` are available).
- **Workflow Used:** Genuine parametric 3D CAD modelling in Three.js (`ExtrudeGeometry` with beveled profiles and bounding-box normalized `[0, 1]` UVs, `LatheGeometry` for turned barrels/brakes/suppressors/optics, `TubeGeometry`, `InstancedMesh` for architectural details) combined with procedural PBR `DataTexture` Normal, Bump, and Roughness maps and radial AO contact shadows.
- No static image fallbacks were used for 3D assets, and no external software claims were made.

---

## 2. What Changed

### A. Procedural PBR Materials & Micro-Roughness Maps
- **`/src/world/ultraMaterialsAndTextures.ts`**:
  - Added 7 firearm and architectural PBR procedural patterns: `stippled_polymer`, `knurled_metal`, `bead_blasted_alloy`, `blued_steel`, `walnut_wood`, `matte_rubber`, and `hangar_deck_plate`.
  - Added `getSurfaceRoughnessTexture(pattern)` for micro-roughness variation so matte polymer, rubber grips, anodized alloy, oiled wood, and machined blued steel respond distinctly to lighting.
  - Added `getContactShadowTexture()` for soft radial AO grounding shadows beneath operators and firearms.

### B. Firearm Construction, Materials & Canonical Sockets
- **`/src/world/weaponParts.ts`**:
  - Rebuilt `PALETTE` with calibrated PBR material separation (`bluedSteel`, `steelDark`, `knurledSteel`, `receiver`, `anodizedAluminum`, matte `polymer`/`rubber`, oiled Russian `woodLight`/`woodDark`, realistic russet `bakeliteOrange`, `opticGlass`) and tagged every material with semantic `userData.__materialZone` (`receiver_metal`, `barrel_steel`, `polymer`, `rubber`, `wood`, `accent_metal`, `optic_glass`, `emissive`).
  - Added cached `latheGeoZ`, `cylGeoX`, and `extrudeSideProfileX` with bounding-box UV normalization (`[0, 1]`) so extruded stocks, curved magazines, and ergonomic pistol grips render crisp stippling and wood grain without stretched UVs.
  - Upgraded `createErgonomicPistolGrip` (distinguishing classic Bakelite/wood grips from modern rubberized overmold grips), stocks, iron/optical sights, suppressor, muzzle brake, curved magazines, and receiver details; removed unmotivated gold `TacticalHardwareLug` padding.
  - Added `attachCanonicalWeaponSockets()` attaching all 7 canonical sockets (`WeaponRoot`, `RightHandGrip`, `LeftHandGrip`, `StockContact`, `MuzzleSocket`, `MagazineSocket`, `OpticSocket`) using `resolveWeaponGripAnchors`.
- **`/src/world/SignatureWeapons.ts`**:
  - Remastered all 4 signature weapon builders (`buildVX47` M416 Vanguard, `buildK9` K9-Vector SMG, `buildSR90` SR-90 Sniper, `buildSG12` SG-12 Shotgun) with CAD-grade beveled profiles, LatheGeometry barrels/scopes/muzzle devices, multi-material finishes, and canonical sockets.
- **`/src/world/weapons/riflesAndSmgs.ts`**:
  - Remastered `buildAk47Rig` (AK-47: stamped blued steel receiver with rivets, oiled Russian walnut stock and handguard, LatheGeometry barrel & slant brake, curved russet Bakelite magazine).
  - Remastered `buildM4a1Rig` (M4A1 SOPMOD Block II: forged anodized receiver, Burnt Bronze RIS II quad-rail with FDE panels, PEQ-15 laser module, EOTech EXPS3 holo sight, curved FDE PMAG, FDE SOPMOD stock).
- **`/src/world/weaponSights.ts`**:
  - Upgraded live see-through iron, reflex, and holographic sights, Workshop muzzle attachments (`createSuppressor`, `createMuzzleBrake`, 3-prong birdcage flash hider), and `SCOPE_MOUNT_BRIDGE` with machined PBR housings, knurled adjustment dials, and QD levers while preserving exact `ADS_ANCHOR` sightlines and object names.
- **`/src/world/ProceduralModels.ts`**:
  - Wired `attachCanonicalWeaponSockets` into `createWeaponModelRaw` so all 92 catalogue weapon creation paths expose the 7 canonical sockets.

### C. Character-Specific 1P Hands & Material-Zone-Aware Weapon Skins
- **`/src/world/weaponGripSystem.ts`**:
  - Attached operator-matched procedural PBR normal & roughness maps (`stippled_polymer`, `matte_rubber`, `carbon_fiber`, `bead_blasted_alloy`, `damascus_steel`, `royal_filigree`) to 1P operator gloves, leather grip pads, vambraces/gauntlets, trim, and sleeves in both `buildArticulatedTacticalHand` and `applyOperatorStyleToFirstPersonHands`.
  - Preserved Vanguard Mk-IX Aegis and Kuro-Oni Mk-X Shogun visual identities and kept the original 1P camera untouched.
- **`/src/world/weaponSkinSystem.ts`**:
  - Upgraded `applyWeaponSkinToGroup` to be material-zone-aware:
    - Restores original multi-material PBR maps cleanly when reverting to Factory.
    - Preserves dark matte tactical charcoal on `polymer` and `rubber` grip zones (`roughness 0.80–0.88`, `metalness 0.05`, subtle `0.08` accent blend) even on bright gold Ultra Legendary skins so grips never look like painted plastic or chrome.
    - Keeps barrels, bolts, and muzzle brakes machined steel while applying per-family micro-surface normal/roughness maps to painted/coated receivers.
    - Restricts Ultra Legendary lateral slimming strictly to central receiver slabs to protect attachment sockets and proportions.

### D. 3D Presentation Environments & Armory `HOLD ON OPERATOR`
- **`/src/world/ShowcaseEnvironments.ts`** (NEW):
  - **`buildTacticalHangarEnvironment`**: Grounded armored hangar deck (`hangar_deck_plate` PBR maps), octagonal precision turntable plinth with instanced perimeter clamps and radial AO contact shadow, recessed armored blast-door bulkhead, angled structural steel bay columns, overhead gantry trusses with studio lightboxes, instanced exhaust louvers, flanking equipment crates, and operator-matched architectural lighting accents.
  - **`buildWeaponsLabEnvironment`**: Precision CNC gunsmith workbench with matte anti-static work mat, radial AO contact shadow, adaptive dual hydraulic vise stanchions raised to closely cradle the firearm, ballistic-slate lab backdrop with instanced brushed-steel pilasters, calibration rail, and overhead studio softbox gantry.
  - Uses `Set`-tracked buffer ownership (`userData.__previewOwnedGeo` / `__previewOwnedMat`) to guarantee clean GPU disposal without double-dispose or leaks.
- **`/src/ui/WeaponPreview3D.tsx`**:
  - Integrated `ShowcaseEnvironments`, horizon-matched `THREE.FogExp2`, and balanced 3-point + hemisphere studio lighting.
  - Fixed all 3 Kuro-Oni silent skin override sites (animate loop, stage build, skin update effect) so Armory `HOLD ON OPERATOR` (`holdWeaponByDefault === true`) always displays the exact selected weapon and skin (including Factory) without forcing Bloodmoon.
- **`/src/ui/MainMenu.tsx`**:
  - Added non-mutating `armoryPreviewOperatorId` local state and an in-preview Operator Switcher (`VANGUARD` | `KURO-ONI` | equipped operator) inside Armory `HOLD ON OPERATOR` mode alongside the `PREVIEW ONLY` badge.
  - Switching operators or inspecting skins in Armory preview never modifies the player's equipped operator, loadout, currency, or inventory.

---

## 3. Verification & Testing Results

### Automated Unit Tests
- Ran `npx --yes tsx --test src/world/__tests__/weaponRemaster.test.ts src/world/__tests__/locomotion.test.ts src/tests/catalogue.test.ts`
- **Result:** **20 / 20 PASS, 0 FAIL**
- Added `/src/world/__tests__/weaponRemaster.test.ts` validating:
  - Distinct PBR material separation across polymer, blued steel, anodized metal, wood, and rubber.
  - Canonical 7-socket presence across weapon classes (rifles, SMGs, shotguns, snipers, pistols, launchers).
  - Skin material-zone preservation (matte dark grips under Ultra skins + full Factory revert).
  - Both 3D showcase environments build cleanly with valid GPU ownership markers.
- Updated `/src/tests/catalogue.test.ts` FGL-24 compactness check to measure weapon body meshes excluding 1P arm cuffs (`LEFT_HAND`/`RIGHT_HAND`).

### Real Browser Visual Inspection (Headless Chromium via Playwright CLI, 1440×810)
- **Console Errors:** 0 errors across Lobby, Armory (`WEAPON STAND` & `HOLD ON OPERATOR`), Operator Switching, and Training Range launch.
- **Visual Pass 1** inspected 7 screenshots: Lobby Vanguard in Tactical Hangar, Armory Factory M416, Factory AK-47, Ultra Legendary M416 Sovereign Plasma, Vanguard holding Ultra M416, Kuro-Oni switched in-preview holding exact Factory M416, and Lobby return verifying Vanguard remained equipped.
- **Defects Found & Fixed Before Pass 2:**
  1. Normalized UVs on `extrudeSideProfileX` to eliminate stretched stipple/wood grain on stocks, grips, and magazines.
  2. Deepened AK-47 Russian walnut wood and Bakelite russet tones and removed stark black rubber overmold bands from classic Bakelite grips/mags.
  3. Lowered Ultra Legendary grip tint lerp to `0.08` so grips remain dark matte tactical charcoal.
  4. Raised Weapons Lab hydraulic vise stanchions (`0.80`) so firearms sit tightly cradled rather than floating above the clamps.
- **Visual Pass 2** re-captured and confirmed all 4 fixes rendered cleanly in Chromium.

---

## 4. Preservation & Performance Notes

- **Preserved Intact:** Vanguard Mk-IX Aegis, Kuro-Oni Mk-X Shogun, original 1P camera (position, FOV, sensitivity, ADS, weapon alignment), 3P camera toggle, all 92 weapon IDs/stats/skins, inventory, loadouts, currency, maps, modes, and multiplayer hooks.
- **Desktop & Android Readiness:** Heavy architectural repetition uses `THREE.InstancedMesh`; procedural PBR textures and Lathe/Extrude geometries are cached and reused; preview environments dispose local GPU resources cleanly on unmount/rebuild; `WeaponPreview3D` preserves adaptive pixel ratio and software-GL/mobile shadow scaling.

---

## 5. Remaining Work / Handoff

- **Optional Future Visual Expansion (within catalogue):** All 92 weapons now inherit the upgraded PBR `PALETTE`, normalized UV geometry builders, remastered shared stocks/grips/sights/muzzle attachments, material-zone skinning, and 7 canonical sockets, while the flagship weapons (M416, K9-Vector, SR-90, SG-12, AK-47, M4A1) received bespoke structural rebuilds. Secondary individual models (e.g., niche pistols, LMGs, crossbows, launchers) can receive further per-gun bespoke receiver geometry in future asset passes if desired.
- **Next Scheduled Phase — Implementation Prompt 02:** Shared character animation framework, locomotion/combat clips, 5–10s 3D startup cinematic, welcome sequence, animated lobby idle, UI/reward/level-up/mission motion polish, and synchronized audio system.
