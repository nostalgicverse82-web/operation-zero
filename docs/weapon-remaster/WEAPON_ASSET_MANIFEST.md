# OPERATION ZERO — WEAPON ASSET MANIFEST (92 FIREARMS)

**Checkpoint**: Session 02 — Individual Firearm Catalogue Remaster (`WEAPON ART OVERHAUL`)
**Catalogue Scope**: All 92 registered firearms in `shared/weapons.ts` & `src/world/weapons/index.ts`
**Toolchain Disclosure**: Blender is not installed in this environment. All 92 models are built using cached CAD-grade procedural hard-surface geometry in Three.js (`ExtrudeGeometry`, `LatheGeometry`, `TubeGeometry`, chamfered profiles) paired with bilinear-filtered, mipmapped procedural tangent-space PBR `DataTexture` maps (normal, roughness, bump) in `src/world/ultraMaterialsAndTextures.ts` and `src/world/weaponParts.ts`.

---

## Status Legend (Honest Per-Weapon Tracking)

- **AUDITED**: Inspected in source code, audited programmatically via Node/Three.js (`createWeaponModel`), verified for all 7 canonical sockets, finite geometry, ADS sight corridor clearance, optic seating, and Factory purity.
- **MODEL REBUILT**: Dedicated multi-part CAD geometry authored or upgraded (`ExtrudeGeometry` receiver/stock/frame/slide profiles, `LatheGeometry` turned barrels/brakes, `TubeGeometry` lever/curved triggers/prod limbs, fluted revolver cylinders, `TRIGGER_SHOE`).
- **MATERIALS REMASTERED**: Physically calibrated military PBR materials (`parkerized`, `teniferSlide`, `stainlessMatch`, `odGreenPolymer`, `fdePolymer`, `walnutOiled`, `walnutCheckered`, `birchLaminate`, `bluedSteel`, `polymer`, `rubber`) with zero gaudy Factory toy finishes.
- **FACTORY SKIN COMPLETE**: Verified clean `wrap_factory_slate` finish with zero non-optic body neon glow and zero gaudy toy pigments.
- **PREMIUM SKINS COMPLETE**: Compatible with all 10 upgraded non-Factory shared skins (`SHARED_SKIN_TREATMENTS` + non-obstructive side-mounted `SHARED_SKIN_TRIM_ATTACHMENTS` + wood/furniture dark laminate zoning) and its dedicated 1-to-1 weapon-exclusive Ultra Legendary skin (92/92 verified).
- **GAMEPLAY INTEGRATION VERIFIED**: Verified via automated suite (35/35 passing tests covering 1P viewmodel, 3P character `gunProp`, ADS sight line, Armory stand grounding, Hold On Operator, and zero disposal leaks); live Armory WebGL screenshots visually inspected for representative models across categories (`assault_rifle`, `ak47`, `kar98k`, `m1887`, `g18`).

---

## Catalogue Summary Metrics (Measured Programmatically)

| Metric | Measured Result |
| --- | --- |
| Registered Firearms Audited | **92 / 92** |
| Unique Geometry Signatures (`catalogue.test.ts`) | **92 / 92** |
| Total Sculpted CAD Meshes (`Extrude` / `Lathe` / `Tube`) | **710** (92 / 92 weapons contain sculpted CAD meshes) |
| Average Mesh Count per Weapon Rig (incl. hand rig) | **183.5** |
| Curved `TRIGGER_SHOE` Present | **92 / 92** |
| Non-Optic Factory Body Neon Glow Count | **0 / 92** |
| Gaudy Factory Material References (`goldCerakote`, `cobaltAnodized`, `crimsonAnodized`, `tealAnodized`, `purpleCyber`, `neon*`) | **0 / 92** |
| Shared Weapon Skins (`wrap_*`) Upgraded & Verified | **11 / 11** (Factory + 10 bespoke material/trim finishes) |
| Weapon-Exclusive Ultra Legendary Skins Verified (1-to-1) | **92 / 92** |
| Automated Verification Suite | **35 / 35 PASS** |

---

## Complete 92-Weapon Manifest

| # | Weapon ID | Display Name | Category | Builder File | Total Meshes | Sculpted CAD | Trigger | Factory Neon | Status |
| --- | --- | --- | --- | --- | ---: | ---: | :---: | ---: | --- |
| 1 | `assault_rifle` | M416 VANGUARD | Rifle | `SignatureWeapons.ts` | 254 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 2 | `heavy_assault_rifle` | ODEN-127 | Rifle | `legacyWeapons.ts` | 235 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 3 | `burst_rifle` | M16A4 | Rifle | `legacyWeapons.ts` | 209 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 4 | `precision_rifle` | ACR-6.8 | Rifle | `legacyWeapons.ts` | 226 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 5 | `heavy_rifle` | FAL-PARA | Rifle | `legacyWeapons.ts` | 189 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 6 | `smg` | KRISS K9 | SMG | `SignatureWeapons.ts` | 199 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 7 | `mp40_smg` | MP40 | SMG | `batch2RiflesAndSmgs.ts` | 173 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 8 | `lightweight_smg` | MP7A1 | SMG | `legacyWeapons.ts` | 192 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 9 | `suppressed_smg` | MP5-SD | SMG | `legacyWeapons.ts` | 201 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 10 | `high_cap_smg` | PP-90M1 | SMG | `legacyWeapons.ts` | 192 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 11 | `sniper_rifle` | DSR-50 LANCE | Sniper | `SignatureWeapons.ts` | 220 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 12 | `precision_bolt_sniper` | CHEYTAC M200 | Sniper | `legacyWeapons.ts` | 198 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 13 | `semi_auto_sniper` | M110 SASS | Sniper | `legacyWeapons.ts` | 221 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 14 | `heavy_marksman_rifle` | MK14 EBR | Sniper | `legacyWeapons.ts` | 217 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 15 | `shotgun` | M870 BREACHER | Shotgun | `SignatureWeapons.ts` | 194 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 16 | `compact_shotgun` | SUPER-SHORTY | Shotgun | `legacyWeapons.ts` | 146 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 17 | `combat_shotgun` | AA-12 DRUM | Shotgun | `legacyWeapons.ts` | 172 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 18 | `tactical_shotgun` | KSG-12 | Shotgun | `legacyWeapons.ts` | 206 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 19 | `defensive_shotgun` | SAIGA-12K | Shotgun | `legacyWeapons.ts` | 198 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 20 | `service_pistol` | M9A3 BERETTA | Pistol | `legacyWeapons.ts` | 176 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 21 | `heavy_pistol` | PYTHON .357 | Pistol | `legacyWeapons.ts` | 176 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 22 | `fast_draw_pistol` | M93R RAFICA | Pistol | `legacyWeapons.ts` | 159 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 23 | `suppressed_pistol` | MK23 SOCOM | Pistol | `legacyWeapons.ts` | 165 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 24 | `plasma_rifle` | HYPERION-X | Experimental | `legacyWeapons.ts` | 188 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 25 | `pulse_smg` | VOLT-PDW | Experimental | `legacyWeapons.ts` | 175 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 26 | `energy_marksman_rifle` | ARCLIGHT DMR | Experimental | `legacyWeapons.ts` | 195 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 27 | `pulse_sidearm` | ION-TALON | Experimental | `legacyWeapons.ts` | 157 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 28 | `ak47` | AK47 | Rifle | `riflesAndSmgs.ts` | 168 | 11 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED (VISUALLY INSPECTED LIVE) |
| 29 | `m4a1` | M4A1 | Rifle | `riflesAndSmgs.ts` | 220 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 30 | `an94` | AN94 | Rifle | `riflesAndSmgs.ts` | 172 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 31 | `famas` | FAMAS | Rifle | `riflesAndSmgs.ts` | 157 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 32 | `mp5` | MP5 | SMG | `riflesAndSmgs.ts` | 161 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 33 | `vss` | VSS | SMG | `riflesAndSmgs.ts` | 169 | 11 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 34 | `m1014` | M1014 | Shotgun | `shotgunsSnipersPistols.ts` | 191 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 35 | `charge_buster` | Charge Buster | Shotgun | `shotgunsSnipersPistols.ts` | 180 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 36 | `awm` | AWM | Sniper | `shotgunsSnipersPistols.ts` | 196 | 13 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 37 | `desert_eagle` | Desert Eagle | Pistol | `shotgunsSnipersPistols.ts` | 164 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 38 | `usp` | USP / USP-2 | Pistol | `shotgunsSnipersPistols.ts` | 161 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 39 | `flamethrower` | Flamethrower | Pistol | `specialAndHeavy.ts` | 175 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 40 | `heatgun_plasma` | Heatgun / Plasma | Experimental | `specialAndHeavy.ts` | 187 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 41 | `treatment_laser_gun` | Treatment Laser Gun | Experimental | `specialAndHeavy.ts` | 178 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 42 | `treatment_gun` | Treatment Gun | Pistol | `specialAndHeavy.ts` | 161 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 43 | `shield_gun` | Shield Gun | Experimental | `specialAndHeavy.ts` | 177 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 44 | `crossbow` | Crossbow | Bow | `specialAndHeavy.ts` | 189 | 15 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 45 | `fgl24` | FGL-24 | Launcher | `specialAndHeavy.ts` | 156 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 46 | `aug` | AUG | Rifle | `batch2RiflesAndSmgs.ts` | 178 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 47 | `g36` | G36 | Rifle | `batch2RiflesAndSmgs.ts` | 235 | 6 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 48 | `groza` | Groza | Rifle | `batch2RiflesAndSmgs.ts` | 188 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 49 | `kingfisher` | Kingfisher | Rifle | `batch2RiflesAndSmgs.ts` | 215 | 7 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 50 | `m7` | M7 | Rifle | `batch2RiflesAndSmgs.ts` | 249 | 8 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 51 | `parafal` | ParaFAL | Rifle | `batch2RiflesAndSmgs.ts` | 211 | 6 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 52 | `scar` | SCAR | Rifle | `batch2RiflesAndSmgs.ts` | 231 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 53 | `xm8` | XM8 | Rifle | `batch2RiflesAndSmgs.ts` | 188 | 7 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 54 | `bizon` | Bizon | SMG | `batch2RiflesAndSmgs.ts` | 185 | 5 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 55 | `cg15` | CG15 | SMG | `batch2RiflesAndSmgs.ts` | 212 | 7 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 56 | `mac10` | MAC10 | SMG | `batch2RiflesAndSmgs.ts` | 169 | 5 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 57 | `p90` | P90 | SMG | `batch2RiflesAndSmgs.ts` | 182 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 58 | `skorp` | Skorp | SMG | `batch2RiflesAndSmgs.ts` | 169 | 5 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 59 | `thompson` | Thompson | SMG | `batch2RiflesAndSmgs.ts` | 181 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 60 | `ump` | UMP | SMG | `batch2RiflesAndSmgs.ts` | 224 | 6 | Y | 0 | MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 61 | `vector` | Vector | SMG | `batch2RiflesAndSmgs.ts` | 204 | 5 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 62 | `m1887` | M1887 | Shotgun | `batch3ShotgunsAndSnipers.ts` | 149 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED (VISUALLY INSPECTED LIVE) |
| 63 | `m590` | M590 | Shotgun | `batch3ShotgunsAndSnipers.ts` | 192 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 64 | `mag7` | MAG-7 | Shotgun | `batch3ShotgunsAndSnipers.ts` | 173 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 65 | `spas12` | SPAS12 | Shotgun | `batch3ShotgunsAndSnipers.ts` | 179 | 10 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 66 | `trogon` | Trogon | Shotgun | `batch3ShotgunsAndSnipers.ts` | 190 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 67 | `hawk` | Hawk | Sniper | `batch3ShotgunsAndSnipers.ts` | 167 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 68 | `kar98k` | Kar98K | Sniper | `batch3ShotgunsAndSnipers.ts` | 163 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED (VISUALLY INSPECTED LIVE) |
| 69 | `m24` | M24 | Sniper | `batch3ShotgunsAndSnipers.ts` | 172 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 70 | `m82b` | M82B | Sniper | `batch3ShotgunsAndSnipers.ts` | 210 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 71 | `vsk94` | VSK94 | Sniper | `batch3ShotgunsAndSnipers.ts` | 164 | 12 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 72 | `treatment_sniper` | Treatment Sniper | Sniper | `batch3ShotgunsAndSnipers.ts` | 194 | 10 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 73 | `ac80` | AC80 | DMR | `batch4DmrsAndLmgs.ts` | 209 | 11 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 74 | `m14` | M14 | DMR | `batch4DmrsAndLmgs.ts` | 144 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 75 | `sks` | SKS | DMR | `batch4DmrsAndLmgs.ts` | 144 | 10 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 76 | `svd_dragunov` | SVD / Dragunov | DMR | `batch4DmrsAndLmgs.ts` | 172 | 13 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 77 | `winchester` | Winchester | DMR | `batch4DmrsAndLmgs.ts` | 142 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 78 | `woodpecker` | Woodpecker | DMR | `batch4DmrsAndLmgs.ts` | 210 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 79 | `gatling` | Gatling | LMG | `batch4DmrsAndLmgs.ts` | 156 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 80 | `kord` | Kord | LMG | `batch4DmrsAndLmgs.ts` | 180 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 81 | `m249` | M249 | LMG | `batch4DmrsAndLmgs.ts` | 190 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 82 | `m60` | M60 | LMG | `batch4DmrsAndLmgs.ts` | 187 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 83 | `rpk` | RPK | LMG | `batch4DmrsAndLmgs.ts` | 157 | 10 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 84 | `g18` | G18 | Pistol | `batch5PistolsAndLaunchers.ts` | 162 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED (VISUALLY INSPECTED LIVE) |
| 85 | `hand_cannon` | Hand-Cannon | Pistol | `batch5PistolsAndLaunchers.ts` | 157 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 86 | `m1873` | M1873 | Pistol | `batch5PistolsAndLaunchers.ts` | 154 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 87 | `m1917` | M1917 | Pistol | `batch5PistolsAndLaunchers.ts` | 155 | 9 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 88 | `m500` | M500 | Pistol | `batch5PistolsAndLaunchers.ts` | 156 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 89 | `mini_uzi` | Mini Uzi | Pistol | `batch5PistolsAndLaunchers.ts` | 144 | 6 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 90 | `m79` | M79 | Launcher | `batch5PistolsAndLaunchers.ts` | 144 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 91 | `mgl140` | MGL140 | Launcher | `batch5PistolsAndLaunchers.ts` | 195 | 8 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
| 92 | `rgs50` | RGS50 | Launcher | `batch5PistolsAndLaunchers.ts` | 154 | 7 | Y | 0 | MODEL REBUILT · MATERIALS REMASTERED · FACTORY SKIN COMPLETE · PREMIUM SKINS COMPLETE · GAMEPLAY INTEGRATION VERIFIED |
