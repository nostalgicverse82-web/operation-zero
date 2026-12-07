# OPERATION ZERO — PHASE 1 ASSET RECONSTRUCTION CHECKPOINT
## Complete Weapon, Character & Armour Reconstruction (92 Weapons | 184 Active Finish Variants | 7 Operators)

---

## 1. Executive Summary & Phase 1 Scope

Phase 1 of 4 establishes the upgraded 3D asset, finish-catalogue, and PBR material foundation for OPERATION ZERO across all **92 weapons**, **184 active weapon finish variants** (exact 2-finish standard: 1 Factory + 1 canonical Special per weapon), and all **7 playable operators**.

### Hard Boundaries Preserved
- **Restored Original Armory UI**: Untouched (panel arrangement, weapon category list, 3D preview camera, stats grid, and S1–S4 loadout slot workflows remain intact).
- **First-Person Camera & Gameplay Weapon Stats**: Unchanged across all 92 weapons.
- **Player Inventories, Ownership & Progression**: Zero resets or destructive deletions; all 10 legacy generic multi-weapon wraps remain safely archived for existing owners and rollback.
- **Phase Discipline**: Phase 1 focused strictly on 3D weapon geometry/materials, operator anatomy/helmets/visors/armour, and the exact 2-finish catalogue; 644 weapon-operator first-person grip calibrations are prepared via canonical sockets and explicitly deferred to Phase 2.

---

## 2. Audit Findings & Defects Identified Before Reconstruction

1. **Catalogue Redundancy (10 Generic Wraps Polluting Every Weapon)**: Before Phase 1, every weapon exposed 10 generic multi-weapon wraps alongside Factory and its canonical Special finish, diluting weapon identity across Marketplace, Armory finish strip, Gunsmith, and Locker.
2. **Baked Helmets & Missing Human Faces on Vanguard & Kuro-Oni**: `vanguardSkinnedAsset.ts` and `kuroOniSkinnedAsset.ts` baked helmets into the single body `SkinnedMesh` with no sculpted 3D human head underneath and no working Helmet/Visor inspection toggle, unlike the other 5 operators.
3. **Cobalt Spectre Blocky Abdominal Geometry**: Cobalt Spectre's torso abdomen in `fiveOperatorsSkinnedAssets.ts` used 8 protruding flat chamfered rectangular blocks instead of anatomically contoured curved flex-armour plates.
4. **Legacy Primitive Clipping Through SkinnedMesh Operators**: In `ProceduralModels.ts`, legacy procedural `elbowHardCap`, `tacWatchCase`, and `tacWatchBezel` meshes were parented directly onto `elbowGroup` instead of `forearmBaseGroup`, causing primitive spheres and watch bezels to clip through SkinnedMesh forearms.
5. **Boxy Legacy Pistol Grips & Flat Optics/Muzzles**: 13 weapons in `src/world/weapons/legacyWeapons.ts` still used raw `addBox` pistol grips; optic lenses used basic `MeshStandardMaterial`, reflex hoods used boxy slabs, rear iron sights lacked circular peep apertures, and inline hero firearms lacked recessed dark barrel bores and explicit `TriggerSocket` anchors.
6. **Special Finish Overwriting Mechanical Parts & Emissive Washout**: `weaponSkinSystem.ts` could recolor or laterally distort trigger shoes and muzzle interiors and pushed select animated emissives high enough to blow out detail.
7. **Round 1 Visual Verification Defect Caught & Fixed (sRGB-as-Linear Eyelid Blowout & Equirectangular Iris Stretch)**: Live headless Chromium close-ups in Round 1 revealed that `lidMat` passed sRGB floats directly to `new THREE.Color(r, g, b)` (causing linear-space over-brightening into chalk-white upper eyelids under studio lighting), irises were stretched 2:1 horizontally on equirectangular sphere UVs, and `CharacterAnimator.ts` restricted facial blinking/saccades to the 5 remastered chassis (skipping Vanguard and Kuro-Oni). All four issues were fixed and visually verified in Round 2.

---

## 3. Completed Phase 1 Reconstructions

### A. Exact 2-Finish Catalogue & Zero-Data-Loss Archive (`src/progression/weaponFinishCatalog.ts`)
- Canonical 1:1 mapping guarantees **92/92 weapons** expose **EXACTLY TWO** active finishes everywhere (Armory finish strip, Gunsmith, Locker, Desktop & Mobile Marketplace):
  1. **FACTORY** (`wrap_factory_slate`) — restrained multi-material tactical finish (blued/parkerized steel, matte polymer, rubber grips, walnut wood/bakelite where appropriate).
  2. **SPECIAL** — each weapon's single unique canonical `ultra_*` finish (92 unique finishes, 0 missing, 0 duplicates).
- Updated `ProgressionManager.ts`, `MainMenu.tsx`, `MobileMarketplace.tsx`, `MobileGunsmith.tsx`, and `MobileLocker.tsx` to filter active catalogue listings via `weaponFinishCatalog.ts`.

### B. All 7 Operators — Sculpted 3D Faces, Toggleable Helmets/Visors & Armour Refinements
- **Vanguard MK-IX Aegis** (`vanguardSkinnedAsset.ts`, `ProceduralModels.ts`): Partitioned `y > 1.545` into independent 53-bone `VANGUARD_SKINNED_HELMET` + `VANGUARD_SKINNED_BODY` (preserving backwards-compatible `bodyGeo`), calibrated gold-iridium ballistic polycarbonate visor PBR, and mounted sculpted 3D human head `MARCUS_VANGUARD_HUMAN_HEAD`.
- **Kuro-Oni MK-X Shogun** (`kuroOniSkinnedAsset.ts`, `ProceduralModels.ts`): Partitioned `KURO_ONI_SKINNED_HELMET` and `KURO_ONI_SKINNED_HELMET_EMISSIVE` from the body mesh and mounted sculpted East-Asian 3D human head `KENJI_KURO_ONI_HUMAN_HEAD`.
- **Cobalt Spectre & Remastered Operators** (`fiveOperatorsSkinnedAssets.ts`): Replaced Cobalt Spectre's 8 blocky abdominal bricks with 4-row contoured curved flex-armour shells + flank collars, and calibrated ballistic polycarbonate visor glass PBR (`MeshPhysicalMaterial` with clearcoat + specular response).
- **All 7 Human Face Rigs** (`operatorHumanFaceRig.ts`, `CharacterAnimator.ts`): Fixed `lidMat` via `.setRGB(..., THREE.SRGBColorSpace)`, corrected 2:1 equirectangular iris/pupil projection with crisp limbal rings and corneal catchlights, enriched baked facial AO and skin luminance calibration for studio ACESFilmic lighting, refined contoured tactical hairlines, and enabled natural blinking/eye micro-saccades across all 7 operators.
- **Forearm Clipping Fix & Preview Controls** (`ProceduralModels.ts`, `WeaponPreview3D.tsx`, `MobileShowcase3D.tsx`, `mobileCameraFraming.ts`): Re-parented legacy elbow/watch primitives into `forearmBaseGroup` (zero clipping) and enabled Helmet ON/OFF and Visor ON/OFF inspection controls across all 7 operators on both desktop and mobile.

### C. All 92 Weapons — Geometry, Optics, Muzzles, Grips & Material Fidelity
- **Optics & Sights** (`src/world/weaponParts.ts`): Upgraded `matOpticGlass` and scope lenses to `MeshPhysicalMaterial` with anti-reflective clearcoat; replaced slab reflex hoods with beveled `ExtrudeGeometry` RMR arches; added circular `TorusGeometry` rear peep apertures to iron sights.
- **Recessed Muzzle Bores & Canonical Sockets** (`src/world/weaponParts.ts`): Added pitch-black matte recessed `MUZZLE_BORE_CAVITY` geometry inside `attachCanonicalWeaponSockets()` (91/91 firearms; `crossbow` intentionally excluded) plus explicit `TriggerSocket` across all 92 weapons (8/8 canonical sockets verified).
- **Ergonomic Pistol Grips** (`src/world/weapons/legacyWeapons.ts`): Upgraded all 13 remaining raw `addBox` pistol grips to sculpted `createErgonomicPistolGrip` geometry.
- **Special Finish Protection & Emissive Calibration** (`src/world/weaponSkinSystem.ts`): Protected `MUZZLE_BORE_CAVITY`, `TRIGGER_SHOE`, and optic glass from Special finish lateral distortion or recoloring, and capped animated emissive intensity at `<= 2.25` to preserve crisp silhouette and detail readability.

---

## 4. Complete 7-Operator Asset Manifest

| # | Cosmetic ID | Display Name | Chassis | Sculpted Face Identity | Hair Style | Body (Verts / Tris) | Helmet (Verts / Tris) | Visor Tris | Face Rig (Verts / Tris) | Helmet/Visor Toggle |
|---:|---|---|---|---|---|---:|---:|---:|---:|:---:|
| 1 | `char_vanguard_default` | Vanguard Mk-IX Aegis [Team 1] | `vanguard` | `MARCUS_VANGUARD_HUMAN_HEAD` | `commander_fade` | 11,165 / 16,416 | 1,995 / 2,754 | 190 | 7,490 / 13,896 | Yes |
| 2 | `char_kuro_oni_omega` | Kuro-Oni Mk-X Shogun [Team 2] | `kuro_oni` | `KENJI_KURO_ONI_HUMAN_HEAD` | `swept_shogun` | 21,628 / 30,831 | 4,103 / 6,939 | 0 | 7,490 / 13,896 | Yes |
| 3 | `char_foundry_hazard` | Foundry Hazard Spec | `foundry_hazard` | `VANCE_FOUNDRY_HUMAN_HEAD` | `buzz_fade` | 11,313 / 17,544 | 948 / 1,276 | 360 | 7,490 / 13,896 | Yes |
| 4 | `char_cobalt_spectre` | Cobalt Spectre | `cobalt_spectre` | `KOWALSKI_COBALT_HUMAN_HEAD` | `swept_crop` | 11,633 / 18,552 | 260 / 652 | 560 | 7,490 / 13,896 | Yes |
| 5 | `char_crimson_apex` | Apex Striker Chassis | `crimson_apex` | `COLE_APEX_HUMAN_HEAD` | `high_fade` | 11,513 / 17,840 | 528 / 818 | 560 | 7,490 / 13,896 | Yes |
| 6 | `char_cyber_ronin_99` | Cyber-Ronin 1999 [Animated] | `cyber_ronin` | `TAKAHASHI_RONIN_HUMAN_HEAD` | `side_part_crop` | 14,353 / 23,772 | 1,268 / 2,618 | 236 | 7,490 / 13,896 | Yes |
| 7 | `char_emerald_phantom` | Bio-Viper Operative [Animated] | `bio_viper` | `KANE_VIPER_HUMAN_HEAD` | `receding_tactical` | 11,053 / 16,976 | 380 / 888 | 360 | 7,490 / 13,896 | Yes |

---

## 5. Complete 92-Weapon Asset Manifest (184 Active Finish Variants)

Every weapon below is verified at runtime via `createWeaponModel(weaponId)` with finite transforms, sculpted `TRIGGER_SHOE`, **8/8 canonical sockets** (`WeaponRoot`, `RightHandGrip`, `LeftHandGrip`, `StockContact`, `MuzzleSocket`, `MagazineSocket`, `OpticSocket`, `TriggerSocket`), and exact 2-finish Factory + Special catalogue pairing.

| # | Weapon ID | Display Name | Category | Factory Finish | Canonical Special ID | Special Finish Name | Meshes | Vertices | Triangles | Muzzle Bore | Sockets |
|---:|---|---|---|---|---|---|---:|---:|---:|:---:|:---:|
| 1 | `assault_rifle` | M416 VANGUARD | Rifle | `wrap_factory_slate` | `ultra_m416_sovereign_plasma` | M416 VANGUARD — Sovereign Plasma Core [Ultra Legendary] | 232 | 48,946 | 41,062 | Yes | 8/8 |
| 2 | `heavy_assault_rifle` | ODEN-127 | Rifle | `wrap_factory_slate` | `ultra_oden_abyssal_behemoth` | ODEN-127 — Abyssal Void Behemoth [Ultra Legendary] | 230 | 46,719 | 39,306 | Yes | 8/8 |
| 3 | `burst_rifle` | M16A4 | Rifle | `wrap_factory_slate` | `ultra_m16a4_cyber_ronin` | M16A4 — Cyber-Ronin Bloodline [Ultra Legendary] | 234 | 45,130 | 39,174 | Yes | 8/8 |
| 4 | `precision_rifle` | ACR-6.8 | Rifle | `wrap_factory_slate` | `ultra_acr_solar_hypernova` | ACR-6.8 — Solar Hypernova Reactor [Ultra Legendary] | 229 | 45,725 | 39,898 | Yes | 8/8 |
| 5 | `heavy_rifle` | FAL-PARA | Rifle | `wrap_factory_slate` | `ultra_fal_emerald_bioviper` | FAL-PARA — Emerald Bio-Viper Apex [Ultra Legendary] | 225 | 43,839 | 37,110 | Yes | 8/8 |
| 6 | `smg` | KRISS K9 | SMG | `wrap_factory_slate` | `ultra_kriss_cryo_frostbite` | KRISS K9 — Cryo-Frostbite Zero [Ultra Legendary] | 225 | 43,035 | 36,946 | Yes | 8/8 |
| 7 | `mp40_smg` | MP40 | SMG | `wrap_factory_slate` | `ultra_mp40_dragonfire_overlord` | MP40 — Dragonfire Magma Overlord [Ultra Legendary] | 219 | 41,559 | 36,514 | Yes | 8/8 |
| 8 | `lightweight_smg` | MP7A1 | SMG | `wrap_factory_slate` | `ultra_mp7_raijin_overdrive` | MP7A1 — Raijin Overdrive Arc [Ultra Legendary] | 227 | 42,863 | 37,042 | Yes | 8/8 |
| 9 | `suppressed_smg` | MP5-SD | SMG | `wrap_factory_slate` | `ultra_mp5sd_spectral_wraith` | MP5-SD — Spectral Wraith Silencer [Ultra Legendary] | 228 | 46,418 | 37,910 | Yes | 8/8 |
| 10 | `high_cap_smg` | PP-90M1 | SMG | `wrap_factory_slate` | `ultra_pp90_quantum_helix` | PP-90M1 — Quantum Helix Singularity [Ultra Legendary] | 227 | 43,191 | 37,382 | Yes | 8/8 |
| 11 | `sniper_rifle` | DSR-50 LANCE | Sniper | `wrap_factory_slate` | `ultra_dsr50_astral_valkyrie` | DSR-50 LANCE — Astral Railgun Valkyrie [Ultra Legendary] | 229 | 44,032 | 38,902 | Yes | 8/8 |
| 12 | `precision_bolt_sniper` | CHEYTAC M200 | Sniper | `wrap_factory_slate` | `ultra_m200_chrono_reaper` | CHEYTAC M200 — Chrono-Reaper Grim Horizon [Ultra Legendary] | 229 | 43,538 | 38,086 | Yes | 8/8 |
| 13 | `semi_auto_sniper` | M110 SASS | Sniper | `wrap_factory_slate` | `ultra_m110_jade_dragon` | M110 SASS — Cyber-Emperor Jade Dragon [Ultra Legendary] | 228 | 46,241 | 39,298 | Yes | 8/8 |
| 14 | `heavy_marksman_rifle` | MK14 EBR | Sniper | `wrap_factory_slate` | `ultra_mk14_mecha_titan` | MK14 EBR — Mecha-Titan Overclock [Ultra Legendary] | 227 | 44,934 | 38,954 | Yes | 8/8 |
| 15 | `shotgun` | M870 BREACHER | Shotgun | `wrap_factory_slate` | `ultra_m870_hellfire_cerberus` | M870 BREACHER — Hellfire Cerberus Breacher [Ultra Legendary] | 220 | 42,303 | 36,882 | Yes | 8/8 |
| 16 | `compact_shotgun` | SUPER-SHORTY | Shotgun | `wrap_factory_slate` | `ultra_shorty_neon_piranha` | SUPER-SHORTY — Neon Volt Piranha [Ultra Legendary] | 216 | 38,947 | 34,494 | Yes | 8/8 |
| 17 | `combat_shotgun` | AA-12 DRUM | Shotgun | `wrap_factory_slate` | `ultra_aa12_leviathan_turbine` | AA-12 DRUM — Doomsday Leviathan Turbine [Ultra Legendary] | 227 | 40,914 | 36,370 | Yes | 8/8 |
| 18 | `tactical_shotgun` | KSG-12 | Shotgun | `wrap_factory_slate` | `ultra_ksg12_antimatter_nova` | KSG-12 — Twin-Core Antimatter Nova [Ultra Legendary] | 230 | 45,443 | 38,486 | Yes | 8/8 |
| 19 | `defensive_shotgun` | SAIGA-12K | Shotgun | `wrap_factory_slate` | `ultra_saiga_bloodmoon_oni` | SAIGA-12K — Bloodmoon Shogun Oni [Ultra Legendary] | 225 | 43,267 | 36,846 | Yes | 8/8 |
| 20 | `service_pistol` | M9A3 BERETTA | Pistol | `wrap_factory_slate` | `ultra_m9a3_celestial_seraphim` | M9A3 BERETTA — Celestial Seraphim Wing [Ultra Legendary] | 227 | 40,259 | 35,002 | Yes | 8/8 |
| 21 | `heavy_pistol` | PYTHON .357 | Pistol | `wrap_factory_slate` | `ultra_python_hellhound_brimstone` | PYTHON .357 — Hellhound Brimstone Six-Shooter [Ultra Legendary] | 231 | 42,307 | 35,754 | Yes | 8/8 |
| 22 | `fast_draw_pistol` | M93R RAFICA | Pistol | `wrap_factory_slate` | `ultra_m93r_synthwave_valkyrie` | M93R RAFICA — Synthwave Cyber-Valkyrie [Ultra Legendary] | 223 | 39,649 | 35,114 | Yes | 8/8 |
| 23 | `suppressed_pistol` | MK23 SOCOM | Pistol | `wrap_factory_slate` | `ultra_mk23_phantom_eclipse` | MK23 SOCOM — Phantom Eclipse Assassin [Ultra Legendary] | 220 | 39,707 | 34,874 | Yes | 8/8 |
| 24 | `plasma_rifle` | HYPERION-X | Experimental | `wrap_factory_slate` | `ultra_hyperion_supernova_cannon` | HYPERION-X — Supernova Singularity Cannon [Ultra Legendary] | 221 | 41,154 | 36,562 | Yes | 8/8 |
| 25 | `pulse_smg` | VOLT-PDW | Experimental | `wrap_factory_slate` | `ultra_volt_tesla_hurricane` | VOLT-PDW — Tesla Overcharge Hurricane [Ultra Legendary] | 225 | 41,066 | 35,870 | Yes | 8/8 |
| 26 | `energy_marksman_rifle` | ARCLIGHT DMR | Experimental | `wrap_factory_slate` | `ultra_arclight_astral_judicator` | ARCLIGHT DMR — Astral Starlight Judicator [Ultra Legendary] | 228 | 42,877 | 37,586 | Yes | 8/8 |
| 27 | `pulse_sidearm` | ION-TALON | Experimental | `wrap_factory_slate` | `ultra_iontalon_mecha_raptor` | ION-TALON — Mecha-Raptor Plasma Claw [Ultra Legendary] | 222 | 40,859 | 35,286 | Yes | 8/8 |
| 28 | `ak47` | AK47 | Rifle | `wrap_factory_slate` | `ultra_ak47_molten_warlord` | AK47 — Molten Warlord Behemoth [Ultra Legendary] | 222 | 42,728 | 36,370 | Yes | 8/8 |
| 29 | `m4a1` | M4A1 | Rifle | `wrap_factory_slate` | `ultra_m4a1_cyber_pegasus` | M4A1 — Cyber-Pegasus Aether Wing [Ultra Legendary] | 230 | 46,587 | 39,242 | Yes | 8/8 |
| 30 | `an94` | AN94 | Rifle | `wrap_factory_slate` | `ultra_an94_chrono_singularity` | AN94 — Chrono-Shift Dual Singularity [Ultra Legendary] | 223 | 41,695 | 36,302 | Yes | 8/8 |
| 31 | `famas` | FAMAS | Rifle | `wrap_factory_slate` | `ultra_famas_neon_kitsune` | FAMAS — Neon Kitsune Nine-Tail [Ultra Legendary] | 219 | 40,940 | 35,842 | Yes | 8/8 |
| 32 | `mp5` | MP5 | SMG | `wrap_factory_slate` | `ultra_mp5_abyssal_manta` | MP5 — Abyssal Manta Bio-Pulse [Ultra Legendary] | 220 | 41,139 | 35,862 | Yes | 8/8 |
| 33 | `vss` | VSS | SMG | `wrap_factory_slate` | `ultra_vss_shadow_necromancer` | VSS — Shadow Necromancer Soul-Reaper [Ultra Legendary] | 225 | 42,309 | 37,126 | Yes | 8/8 |
| 34 | `m1014` | M1014 | Shotgun | `wrap_factory_slate` | `ultra_m1014_hellstorm_wyvern` | M1014 — Hellstorm Wyvern Breath [Ultra Legendary] | 222 | 42,425 | 36,878 | Yes | 8/8 |
| 35 | `charge_buster` | Charge Buster | Shotgun | `wrap_factory_slate` | `ultra_chargebuster_omega_collider` | CHARGE BUSTER — Omega Rail-Collider [Ultra Legendary] | 229 | 43,398 | 37,298 | Yes | 8/8 |
| 36 | `awm` | AWM | Sniper | `wrap_factory_slate` | `ultra_awm_voidstar_leviathan` | AWM — Celestial Void-Star Leviathan [Ultra Legendary] | 226 | 43,990 | 38,058 | Yes | 8/8 |
| 37 | `desert_eagle` | Desert Eagle | Pistol | `wrap_factory_slate` | `ultra_deagle_pharaoh_sungod` | DESERT EAGLE — Sovereign Pharaoh Sun-God [Ultra Legendary] | 216 | 40,015 | 34,562 | Yes | 8/8 |
| 38 | `usp` | USP / USP-2 | Pistol | `wrap_factory_slate` | `ultra_usp_cyber_wraith` | USP-2 — Cyber-Phantom Neon Wraith [Ultra Legendary] | 222 | 39,363 | 34,318 | Yes | 8/8 |
| 39 | `flamethrower` | Flamethrower | Pistol | `wrap_factory_slate` | `ultra_flamethrower_infernal_salamander` | FLAMETHROWER — Infernal Salamander Behemoth [Ultra Legendary] | 218 | 42,852 | 37,002 | Yes | 8/8 |
| 40 | `heatgun_plasma` | Heatgun / Plasma | Experimental | `wrap_factory_slate` | `ultra_heatgun_starforge_core` | HEATGUN / PLASMA — Superheated Star-Forge Core [Ultra Legendary] | 222 | 42,360 | 37,334 | Yes | 8/8 |
| 41 | `treatment_laser_gun` | Treatment Laser Gun | Experimental | `wrap_factory_slate` | `ultra_treatmentlaser_valkyrie_caduceus` | TREATMENT LASER GUN — Valkyrie Nano-Caduceus Ray [Ultra Legendary] | 222 | 41,745 | 36,442 | Yes | 8/8 |
| 42 | `treatment_gun` | Treatment Gun | Pistol | `wrap_factory_slate` | `ultra_treatmentgun_lifeblood_injector` | TREATMENT GUN — Aether-Pulse Lifeblood Injector [Ultra Legendary] | 228 | 39,219 | 34,358 | Yes | 8/8 |
| 43 | `shield_gun` | Shield Gun | Experimental | `wrap_factory_slate` | `ultra_shieldgun_aegis_bastion` | SHIELD GUN — Aegis Titan Bastion [Ultra Legendary] | 219 | 41,586 | 36,302 | Yes | 8/8 |
| 44 | `crossbow` | Crossbow | Bow | `wrap_factory_slate` | `ultra_crossbow_astral_phoenix` | CROSSBOW — Astral Phoenix Star-Bow [Ultra Legendary] | 233 | 45,095 | 38,198 | N/A (Bow) | 8/8 |
| 45 | `fgl24` | FGL-24 | Launcher | `wrap_factory_slate` | `ultra_fgl24_voidstorm_hydra` | FGL-24 — Void-Storm Hydra Launcher [Ultra Legendary] | 214 | 39,275 | 34,438 | Yes | 8/8 |
| 46 | `aug` | AUG | Rifle | `wrap_factory_slate` | `ultra_aug_valkyrie_chronocore` | AUG — Cyber-Valkyrie Chrono-Core [Ultra Legendary] | 222 | 43,214 | 37,402 | Yes | 8/8 |
| 47 | `g36` | G36 | Rifle | `wrap_factory_slate` | `ultra_g36_infernal_hellrail` | G36 — Infernal Behemoth Hell-Rail [Ultra Legendary] | 256 | 47,446 | 40,230 | Yes | 8/8 |
| 48 | `groza` | Groza | Rifle | `wrap_factory_slate` | `ultra_groza_raijin_stormcore` | GROZA — Thunder-God Raijin Storm-Core [Ultra Legendary] | 234 | 44,995 | 37,890 | Yes | 8/8 |
| 49 | `kingfisher` | Kingfisher | Rifle | `wrap_factory_slate` | `ultra_kingfisher_halcyon_leviathan` | KINGFISHER — Emerald Halcyon Leviathan [Ultra Legendary] | 231 | 44,483 | 38,786 | Yes | 8/8 |
| 50 | `m7` | M7 | Rifle | `wrap_factory_slate` | `ultra_m7_astral_singularity` | M7 — Astral Singularity Judicator [Ultra Legendary] | 241 | 48,432 | 41,974 | Yes | 8/8 |
| 51 | `parafal` | ParaFAL | Rifle | `wrap_factory_slate` | `ultra_parafal_bloodmoon_samurai` | PARAFAL — Bloodmoon Crimson Samurai [Ultra Legendary] | 231 | 45,091 | 38,314 | Yes | 8/8 |
| 52 | `scar` | SCAR | Rifle | `wrap_factory_slate` | `ultra_scar_solar_titan` | SCAR — Solar Apex Golden Titan [Ultra Legendary] | 240 | 45,714 | 39,266 | Yes | 8/8 |
| 53 | `xm8` | XM8 | Rifle | `wrap_factory_slate` | `ultra_xm8_abyssal_kraken` | XM8 — Abyssal Kraken Bio-Shroud [Ultra Legendary] | 227 | 44,378 | 38,150 | Yes | 8/8 |
| 54 | `bizon` | Bizon | SMG | `wrap_factory_slate` | `ultra_bizon_venom_cobra` | BIZON — Venom-Core Cyber-Cobra [Ultra Legendary] | 231 | 43,231 | 37,882 | Yes | 8/8 |
| 55 | `cg15` | CG15 | SMG | `wrap_factory_slate` | `ultra_cg15_quantum_matrix` | CG15 — Cyber-Grid Quantum Matrix [Ultra Legendary] | 224 | 44,163 | 38,282 | Yes | 8/8 |
| 56 | `mac10` | MAC10 | SMG | `wrap_factory_slate` | `ultra_mac10_neon_oni` | MAC10 — Neon Oni Street-Drifter [Ultra Legendary] | 221 | 41,175 | 36,082 | Yes | 8/8 |
| 57 | `p90` | P90 | SMG | `wrap_factory_slate` | `ultra_p90_astral_nebula` | P90 — Astral Nebula Singularity [Ultra Legendary] | 244 | 41,958 | 36,210 | Yes | 8/8 |
| 58 | `skorp` | Skorp | SMG | `wrap_factory_slate` | `ultra_skorp_mecha_scorpion` | SKORP — Mecha-Scorpion Tail-Stinger [Ultra Legendary] | 226 | 41,030 | 36,034 | Yes | 8/8 |
| 59 | `thompson` | Thompson | SMG | `wrap_factory_slate` | `ultra_thompson_hellfire_mafia` | THOMPSON — Hellfire Mafia Brimstone Tommy [Ultra Legendary] | 221 | 42,158 | 36,978 | Yes | 8/8 |
| 60 | `ump` | UMP | SMG | `wrap_factory_slate` | `ultra_ump_cryo_valkyrie` | UMP — Cryo-Valkyrie Glacial Core [Ultra Legendary] | 231 | 44,782 | 38,862 | Yes | 8/8 |
| 61 | `vector` | Vector | SMG | `wrap_factory_slate` | `ultra_vector_tachyon_overdrive` | VECTOR — Hyper-Pulse Tachyon Overdrive [Ultra Legendary] | 231 | 43,579 | 37,910 | Yes | 8/8 |
| 62 | `m1887` | M1887 | Shotgun | `wrap_factory_slate` | `ultra_m1887_hellhound_lever` | M1887 — Dual-Core Hellhound Lever-Action [Ultra Legendary] | 215 | 39,794 | 34,882 | Yes | 8/8 |
| 63 | `m590` | M590 | Shotgun | `wrap_factory_slate` | `ultra_m590_thunder_leviathan` | M590 — Titan-Breaker Thunder Leviathan [Ultra Legendary] | 220 | 42,515 | 36,622 | Yes | 8/8 |
| 64 | `mag7` | MAG-7 | Shotgun | `wrap_factory_slate` | `ultra_mag7_supernova_dragon` | MAG-7 — Astral Supernova Dragon-Core [Ultra Legendary] | 220 | 39,846 | 35,426 | Yes | 8/8 |
| 65 | `spas12` | SPAS12 | Shotgun | `wrap_factory_slate` | `ultra_spas12_cyber_predator` | SPAS12 — Cyber-Predator Bio-Claw [Ultra Legendary] | 219 | 41,581 | 36,650 | Yes | 8/8 |
| 66 | `trogon` | Trogon | Shotgun | `wrap_factory_slate` | `ultra_trogon_tristar_supernova` | TROGON — Tri-Star Supernova Burst Cannon [Ultra Legendary] | 220 | 42,042 | 36,670 | Yes | 8/8 |
| 67 | `hawk` | Hawk | Sniper | `wrap_factory_slate` | `ultra_hawk_solar_falcon` | HAWK — Celestial Solar-Falcon Wing [Ultra Legendary] | 214 | 40,022 | 35,286 | Yes | 8/8 |
| 68 | `kar98k` | Kar98K | Sniper | `wrap_factory_slate` | `ultra_kar98k_valkyrie_frostrune` | KAR98K — Valkyrie Frost-Rune Sovereign [Ultra Legendary] | 222 | 41,320 | 36,842 | Yes | 8/8 |
| 69 | `m24` | M24 | Sniper | `wrap_factory_slate` | `ultra_m24_abyssal_wraith` | M24 — Abyssal Void-Reaper Wraith [Ultra Legendary] | 224 | 41,511 | 36,826 | Yes | 8/8 |
| 70 | `m82b` | M82B | Sniper | `wrap_factory_slate` | `ultra_m82b_omega_railtitan` | M82B — Omega Rail-Titan Behemoth [Ultra Legendary] | 226 | 43,530 | 38,098 | Yes | 8/8 |
| 71 | `vsk94` | VSK94 | Sniper | `wrap_factory_slate` | `ultra_vsk94_phantom_kitsune` | VSK94 — Phantom Kitsune Shadow-Pulse [Ultra Legendary] | 224 | 42,345 | 36,822 | Yes | 8/8 |
| 72 | `treatment_sniper` | Treatment Sniper | Sniper | `wrap_factory_slate` | `ultra_treatmentsniper_seraphim_lifeblood` | TREATMENT SNIPER — Seraphim Lifeblood Sanctuary [Ultra Legendary] | 229 | 43,753 | 38,714 | Yes | 8/8 |
| 73 | `ac80` | AC80 | DMR | `wrap_factory_slate` | `ultra_ac80_thunder_valkyrie` | AC80 — Thunder-Valkyrie Rail-Piercer [Ultra Legendary] | 225 | 43,386 | 38,178 | Yes | 8/8 |
| 74 | `m14` | M14 | DMR | `wrap_factory_slate` | `ultra_m14_infernal_warlord` | M14 — Infernal Warlord Hellfire [Ultra Legendary] | 212 | 39,105 | 34,702 | Yes | 8/8 |
| 75 | `sks` | SKS | DMR | `wrap_factory_slate` | `ultra_sks_emerald_jadeserpent` | SKS — Emerald Jade-Serpent Sovereign [Ultra Legendary] | 208 | 38,959 | 34,322 | Yes | 8/8 |
| 76 | `svd_dragunov` | SVD / Dragunov | DMR | `wrap_factory_slate` | `ultra_svd_bloodmoon_eclipse` | SVD / DRAGUNOV — Chrono-Reaper Bloodmoon Eclipse [Ultra Legendary] | 224 | 43,690 | 37,678 | Yes | 8/8 |
| 77 | `winchester` | Winchester | DMR | `wrap_factory_slate` | `ultra_winchester_celestial_phoenix` | WINCHESTER — Celestial Phoenix Lever-Action [Ultra Legendary] | 210 | 39,040 | 34,558 | Yes | 8/8 |
| 78 | `woodpecker` | Woodpecker | DMR | `wrap_factory_slate` | `ultra_woodpecker_cyber_raptor` | WOODPECKER — Cyber-Raptor Sonic-Beak [Ultra Legendary] | 224 | 44,340 | 38,130 | Yes | 8/8 |
| 79 | `gatling` | Gatling | LMG | `wrap_factory_slate` | `ultra_gatling_omega_voidminigun` | GATLING — Omega Behemoth Void-Minigun [Ultra Legendary] | 216 | 40,339 | 35,802 | Yes | 8/8 |
| 80 | `kord` | Kord | LMG | `wrap_factory_slate` | `ultra_kord_leviathan_kraken` | KORD — Leviathan Kraken Heavy Machine Gun [Ultra Legendary] | 218 | 42,287 | 36,034 | Yes | 8/8 |
| 81 | `m249` | M249 | LMG | `wrap_factory_slate` | `ultra_m249_solar_valkyrie` | M249 — Solar Hypernova Valkyrie LMG [Ultra Legendary] | 220 | 42,844 | 36,718 | Yes | 8/8 |
| 82 | `m60` | M60 | LMG | `wrap_factory_slate` | `ultra_m60_infernal_behemoth` | M60 — Infernal Behemoth Hellfire LMG [Ultra Legendary] | 218 | 41,897 | 36,462 | Yes | 8/8 |
| 83 | `rpk` | RPK | LMG | `wrap_factory_slate` | `ultra_rpk_bloodmoon_oni` | RPK — Bloodmoon Shogun Oni LMG [Ultra Legendary] | 217 | 40,553 | 35,470 | Yes | 8/8 |
| 84 | `g18` | G18 | Pistol | `wrap_factory_slate` | `ultra_g18_synthwave_cyberdragon` | G18 — Synthwave Cyber-Dragon Auto-Pistol [Ultra Legendary] | 218 | 39,571 | 34,438 | Yes | 8/8 |
| 85 | `hand_cannon` | Hand-Cannon | Pistol | `wrap_factory_slate` | `ultra_handcannon_supernova_goliath` | HAND-CANNON — Supernova Singularity Goliath [Ultra Legendary] | 215 | 39,897 | 35,002 | Yes | 8/8 |
| 86 | `m1873` | M1873 | Pistol | `wrap_factory_slate` | `ultra_m1873_hellhound_brimstone` | M1873 — Hellhound Brimstone Dual-Barrel [Ultra Legendary] | 214 | 39,604 | 34,770 | Yes | 8/8 |
| 87 | `m1917` | M1917 | Pistol | `wrap_factory_slate` | `ultra_m1917_chrono_valkyrie` | M1917 — Chrono-Valkyrie Aether Revolver [Ultra Legendary] | 213 | 39,672 | 34,806 | Yes | 8/8 |
| 88 | `m500` | M500 | Pistol | `wrap_factory_slate` | `ultra_m500_astral_leviathan` | M500 — Astral Leviathan Scoped Magnum [Ultra Legendary] | 212 | 39,857 | 34,650 | Yes | 8/8 |
| 89 | `mini_uzi` | Mini Uzi | Pistol | `wrap_factory_slate` | `ultra_miniuzi_raijin_overdrive` | MINI UZI — Raijin Overdrive Volt-Storm [Ultra Legendary] | 212 | 38,584 | 34,182 | Yes | 8/8 |
| 90 | `m79` | M79 | Launcher | `wrap_factory_slate` | `ultra_m79_emerald_bioviper` | M79 — Emerald Bio-Viper Thumper [Ultra Legendary] | 215 | 38,770 | 34,254 | Yes | 8/8 |
| 91 | `mgl140` | MGL140 | Launcher | `wrap_factory_slate` | `ultra_mgl140_celestial_voidstar` | MGL140 — Celestial Void-Star Rotary Launcher [Ultra Legendary] | 219 | 44,155 | 37,678 | Yes | 8/8 |
| 92 | `rgs50` | RGS50 | Launcher | `wrap_factory_slate` | `ultra_rgs50_omega_singularity` | RGS50 — Omega Singularity Titan-Cannon [Ultra Legendary] | 219 | 40,485 | 35,850 | Yes | 8/8 |

---

## 6. Archived Legacy Finishes & Zero-Data-Loss Migration Plan

Ten generic multi-weapon `wrap_*` finishes were retired from active browsing and selection (`archived: true, finishTier: 'archived_legacy'`) so every weapon cleanly presents **2 active variants (184 total)** instead of 12.

| # | Legacy Finish ID | Display Name | Finish Tier | Persistence Status |
|---:|---|---|---|---|
| 1 | `wrap_hypernova_plasma` | Hypernova Plasma [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 2 | `wrap_emerald_viper` | Emerald Bio-Viper [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 3 | `wrap_dragonfire_magma` | Dragonfire Magma [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 4 | `wrap_void_phantom` | Abyssal Void Phantom [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 5 | `wrap_frostbyte_zero` | Cryo Frostbyte Zero [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 6 | `wrap_bloodmoon_ronin` | Bloodmoon Ronin [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 7 | `wrap_aurora_synth` | Synthwave 1999 [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 8 | `wrap_neon_pulse` | Cobalt Ion Pulse [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 9 | `wrap_violet_ion` | Nebula Amethyst [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |
| 10 | `wrap_solar_gold` | Imperial Sovereign [Animated] | `archived_legacy` | Preserved in `COSMETIC_CATALOG` & `WEAPON_SKIN_PALETTES` |

### Migration & Rollback Safety
- **Existing Player Ownership Preserved**: All 10 IDs remain defined inside `COSMETIC_CATALOG` and `WEAPON_SKIN_PALETTES`. Accounts that previously purchased or equipped a legacy wrap retain ownership and render their equipped finish cleanly until switched to Factory or their weapon's Special finish.
- **Instant Non-Destructive Rollback**: Re-enabling legacy wraps requires only flipping the archive filter in `src/progression/weaponFinishCatalog.ts`; no saved player JSON schemas or currency ledgers were altered.

---

## 7. Honest Tooling & Pipeline Disclosure

- **External DCC Tools Unavailable in Container**: This environment does **not** include Blender, Maya, ZBrush, `gltfpack`, or a standalone Draco mesh compiler. No claim is made that offline DCC sculpting or external GLB baking was performed.
- **Production Runtime Pipeline Used**: All Phase 1 geometry and PBR upgrades were engineered directly in the live TypeScript / Three.js WebGL2 runtime using parametric `BufferGeometry` sculpting (`ExtrudeGeometry`, `LatheGeometry`, `TorusGeometry`, anatomical cranial/facial grids, curved abdominal flex-armour shells, and skinned vertex-partition pipelines) paired with procedural 512×512–1024×1024 PBR albedo, roughness, normal, and fibrous eye `CanvasTexture` maps and shared `RoomEnvironment` PMREM reflections.

---

## 8. Verification Results & Performance Observations

### Automated Unit Test Suites (44/44 Passing)
- `src/progression/__tests__/phase1AssetReconstruction.test.ts` — Verified 92/92 weapons, 184 active finish variants, 10 archived wraps, 7/7 operator sculpted faces & independent Helmet/Visor toggles, 8/8 canonical sockets, 91/91 firearm recessed muzzle bores, and Factory/Special switching integrity.
- `src/world/__tests__/operatorAnatomyAndFace.test.ts` — Verified helmet clearance envelopes, skin non-metallic PBR, facial micro-animation CPU skip when concealed, and anatomical rig bounds.
- `src/ui/mobile/__tests__/mobileCameraFraming.test.ts` — Verified responsive framing & operator dossier metadata across all 7 operators.
- `src/tests/gameplay.test.ts` — Verified Vanguard & Kuro-Oni partitioned 53-bone `SkinnedMesh` rigs, zero legacy primitive clipping, 92-weapon arsenal, and core gameplay systems.

### Live Headless Chromium Visual Verification (2 Rounds, 0 Console Errors)
- **Round 1**: Verified restored original Armory layout intact, exact 2-finish strip (M416 Special & AK-47 Factory with walnut wood/bakelite/steel separation), Locker `3D WEAPON FINISHES (2)`, and caught the sRGB-as-linear white eyelid blowout defect on unmasked Vanguard & Kuro-Oni close-ups.
- **Round 2**: Confirmed white eyelid blowout 100% resolved, crisp circular forward-facing irises/pupils/catchlights and warm sculpted shading on Vanguard and Kuro-Oni (Helmet OFF), sleek curved abdominal flex-armour bands and reflective polycarbonate visor on Cobalt Spectre (Helmet ON), and **0 browser console errors / 0 warnings**.

### Performance & Memory Architecture Observations
- **Lazy On-Demand Hydration**: The 5 remastered 57-bone operator `SkinnedMesh` rigs and their face rigs hydrate lazily only when selected; hidden faces skip 100% of facial animation CPU updates via `isFaceVisible`.
- **Shared Geometry & Texture Caching**: Eyeball, eyelid, ear, brow, hair, and procedural face texture bundles are cached per chassis, avoiding per-frame allocations and duplicate GPU texture uploads.
- **Weapon Triangle Footprint**: Individual procedural weapon rigs range from **34,182 to 41,974 triangles** (average **36,841 triangles**) with static sub-group material batching and shared `RoomEnvironment` PMREM management to stay within mobile WebGL context limits.

---

## 9. Remaining Phase 1 Considerations & Phase 2 Preparation

### Honest Phase 1 Remaining Considerations
- Because no offline DCC binary (Blender/ZBrush) exists in this environment, facial anatomy and hair silhouettes are built parametrically in Three.js. If external GLB/KTX2 sculpting pipelines are later introduced, `operatorHumanFaceRig.ts` and the weapon builders are cleanly isolated for drop-in GLB replacement without touching progression, UI, or sockets.

### Phase 2 Readiness (First-Person Hands & 644 Weapon-Operator Grip Calibrations)
- Every single one of the **92 weapons** now exposes verified, finite **`RightHandGrip`**, **`LeftHandGrip`**, **`TriggerSocket`**, **`StockContact`**, **`MagazineSocket`**, **`OpticSocket`**, and **`MuzzleSocket`** transforms directly on the weapon rig.
- All **7 operators** share calibrated 53/57-bone skeletal hierarchies and distinct first-person arm/glove material identities, providing a clean, deterministic anchor contract for Phase 2's 92-weapon grip profile manifest, 5-digit trigger/foregrip finger articulation, and 644 weapon-operator compatibility matrix.
