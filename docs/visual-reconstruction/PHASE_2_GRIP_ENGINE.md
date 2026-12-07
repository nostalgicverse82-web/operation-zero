# OPERATION ZERO — PHASE 2 CHECKPOINT
## THE ULTIMATE FIRST-PERSON WEAPON GRIP ENGINE (92 WEAPONS × 7 OPERATORS = 644 COMBINATIONS)

> **Status**: Complete (Builds directly on Phase 1 `docs/visual-reconstruction/PHASE_1_ASSET_RECONSTRUCTION.md` without modifying or downgrading any Phase 1 assets or the restored original Armory UI.)

---

## 1. Existing Hand Rig Audit Summary & Root-Cause Resolution

Before authoring the Phase 2 Grip Engine, all 92 live 3D weapon models (`createWeaponModel(id)`), their Phase 1 canonical sockets (`RightHandGrip`, `LeftHandGrip`, `TriggerSocket`, `StockContact`, `OpticSocket`, `MuzzleSocket`, `MagazineSocket`), Ultra Legendary decorative attachments, and the 33-bone ZBrush-sculpted `Soldier.glb` skinned first-person arms were audited:

- **Phase 1 Socket Coverage**: 92 / 92 weapons already had canonical Phase 1 sockets (`MISSING_SOCKETS: 0`).
- **Pre-Phase-2 Root Defects Identified**:
  1. **Centerline Palm Penetration (Weapons 11–92)**: Previously only 21 weapons had explicit grip overrides while weapons 11–92 fell back to generic profiles with `rh.x = 0..0.008` and `lh.x = 0..-0.008`, seating palms inside the receiver centerline.
  2. **Uniform Arm Proportions Across All 7 Operators**: All 7 operators shared a single `armScale`, shoulder anchor, and elbow pole hint regardless of armor bulk (e.g., Foundry Hazard industrial shields vs Cobalt Spectre sleek recon sleeves).
  3. **Top-Bar Heavy Stance & Sawed-Off Forend Reach**: Initial kinematic audit flagged `gatling` and `flamethrower` support-arm over-extension (`reachRatio = 1.11..1.158`) and `m1873` sawed-off hand crowding (`66mm`). Both were calibrated at the grip/shoulder profile level.
  4. **Showroom Pedestal Stanchions Occluding Hands**: In preview/lab views with hands active, the hydraulic display vise stanchions remained visible through the forearms. Grouping them inside `WEAPON_STAND_STANCHIONS` and toggling visibility opposite `showHands` resolved this cleanly while keeping the Armory showroom intact.

---

## 2. Phase 2 Grip Engine Architecture

All gameplay (`src/App.tsx`), Armory/Gunsmith 3D previews (`src/ui/WeaponPreview3D.tsx`), and the development-only Grip Validation Lab (`src/ui/GripValidationLab.tsx`) consume one unified grip engine:

| Module | Responsibility |
|---|---|
| `src/world/weaponGripProfiles.ts` | Canonical 92-weapon `WEAPON_GRIP_PROFILES` registry with per-weapon lateral palm seating, primary/support hand axes, trigger reference, 5-finger curl families, explicit 3-state trigger finger poses (`ready` / `firing` / `release`), ADS & muzzle refs, balance point, and Special finish clearance deltas. |
| `src/world/operatorGripAdaptation.ts` | 7 canonical `OPERATOR_ARM_ANATOMY_PROFILES` (`armScaleLeft/Right`, shoulder anchors, elbow poles, palm thickness, glove lateral bulk, gauntlet clearance, finger curl stiffness, handling-mode deltas), cached zero-allocation `resolveOperatorWeaponGrip()`, `resolveTriggerFingerState()`, and `evaluateFull644CompatibilityMatrix()`. |
| `src/world/vanguardFirstPersonArmsAsset.ts` | Real 33-bone ZBrush-sculpted `Soldier.glb` skinned arms with per-operator anatomical scaling, 5-finger articulated posing (`poseSkinnedFpFingers`) driven by explicit `READY` / `FIRING` / `RELEASE` trigger states, and operator-adapted 2-bone analytical arm IK (`solveSkinnedFpArmIK`, zero per-frame allocations). |
| `src/world/weaponGripSystem.ts` | Unified `resolveWeaponGripAnchors()`, `applyOperatorStyleToFirstPersonHands()`, `calibrateWeaponRigHands()`, and `updateFirstPersonHandsAnimation()` wired directly to the 92 × 7 engine and synchronized with live `TRIGGER_SHOE` actuation. |
| `src/ui/GripValidationLab.tsx` | Development-only 4th tab (`FP GRIP LAB (92 × 7)`) inside `AnimationLabDrawer.tsx` providing all 92 weapons, 7 operators, Factory/Special toggle, 7 camera angles (`First-Person`, `Front`, `Side`, `3/4 View`, `Primary Hand`, `Support Hand`, `Trigger Close-Up`), `READY`/`FIRING`/`RELEASE` trigger toggle, pose freeze, live kinematic diagnostics, and an interactive clickable 644-cell matrix. |

---

## 3. Seven-Operator First-Person Anatomy & Gauntlet Profiles

| Operator ID | Display Name | Arm Scale (L / R) | Palm Pad | Glove Bulk | Gauntlet Clearance | Gauntlet & Glove Identity |
|---|---|---:|---:|---:|---:|---|
| `char_vanguard_default` | Vanguard MK-IX Aegis | 0.800 / 0.780 | 18.0mm | 0.0mm | 4.0mm | Sculpted Obsidian-Kintsugi Vambrace + Titanium Rail + Cyan Wrist Node — Ballistic Matte Composite + 24K Gold Articulated Knuckle Bridge |
| `char_kuro_oni_omega` | Kuro-Oni MK-X Shogun | 0.815 / 0.795 | 19.5mm | 1.8mm | 6.5mm | 4-Tier Lacquered Oda-Gote Lamellae + Crimson Energy Conduit + Side Blade — Obsidian Armored Gauntlet Glove + Crimson-Gold Knuckle Plates |
| `char_foundry_hazard` | Foundry Hazard Spec | 0.825 / 0.805 | 20.5mm | 2.6mm | 8.5mm | Bolted Gunmetal & Safety-Orange Industrial Forearm Shield + Hydraulic Piston — Heavy Ribbed Nomex Hazard Glove + Reinforced Brass-Steel Knuckle Guard |
| `char_cobalt_spectre` | Cobalt Spectre | 0.790 / 0.770 | 17.0mm | -0.8mm | 3.0mm | Sleek Aero-Recon Anodized Cobalt Shell + Flush Optical Telemetry Strip — Tight Tactical Carbon-Weave Recon Glove + Low-Profile Cobalt Knuckles |
| `char_crimson_apex` | Apex Striker Chassis | 0.810 / 0.790 | 18.8mm | 1.2mm | 5.2mm | Split Angular Crimson/Carbon Assault Plates + Vent Ribbed Wrist Brace — Ballistic Striker Glove + Crimson Composite Knuckle Bar |
| `char_cyber_ronin_99` | Cyber-Ronin 1999 | 0.795 / 0.775 | 17.6mm | 0.5mm | 4.5mm | Faceted Synth-Violet & Cyan Cyber-Gauntlet + Holographic Forearm Rail — Precision Articulated Cyber-Glove + Neon-Cyan Piping + Matte Grip Palm |
| `char_emerald_phantom` | Bio-Viper Operative | 0.785 / 0.765 | 16.8mm | -0.6mm | 3.2mm | Organic Chitin-Composite Carapace Plates + Bioluminescent Capillary Veins — Flexible Stealth Grip Membrane + Emerald-Trimmed Knuckle Ridge |

---

## 4. Summary by Weapon Category & Operator (644 Combinations)

### Overall Matrix Totals
- **Total Combinations**: **644** (92 weapons × 7 operators, evaluated across both Factory & Special finishes)
- **Programmatically Verified (Kinematic + Skeletal + Finish Clearance)**: **644 / 644**
- **PASS**: **644** | **WARNING**: **0** | **FAIL**: **0** | **NOT_TESTED**: **0**
- **Visually Inspected in Headless Chromium (Playwright)**: **4 representative cross-category weapon-operator combinations** (M416 Vanguard × Vanguard MK-IX Factory & Trigger Close-Up; AK-47 × Kuro-Oni MK-X Special Ultra Finish; Desert Eagle × Foundry Hazard Spec First-Person; M870 Breacher × Bio-Viper Operative Special Ultra Finish), plus untouched original Armory verification.
- *Honest Coverage Note*: Automated kinematic/IK/socket/finish-clearance checks ran across all 644 combinations (plus full 3D scene-graph mounting & calibration across all 92 live 3D weapon models and all 7 operators on 15 cross-category representatives). Direct visual frame-by-frame inspection in Playwright covered the 4 cross-category representatives listed above; all remaining 640 combinations can be loaded in one click inside the Grip Validation Lab 644 Matrix.

### Breakdown by Operator
| Operator | Total | PASS | WARNING | FAIL |
|---|---:|---:|---:|---:|
| Vanguard MK-IX Aegis (`char_vanguard_default`) | 92 | 92 | 0 | 0 |
| Kuro-Oni MK-X Shogun (`char_kuro_oni_omega`) | 92 | 92 | 0 | 0 |
| Foundry Hazard Spec (`char_foundry_hazard`) | 92 | 92 | 0 | 0 |
| Cobalt Spectre (`char_cobalt_spectre`) | 92 | 92 | 0 | 0 |
| Apex Striker Chassis (`char_crimson_apex`) | 92 | 92 | 0 | 0 |
| Cyber-Ronin 1999 (`char_cyber_ronin_99`) | 92 | 92 | 0 | 0 |
| Bio-Viper Operative (`char_emerald_phantom`) | 92 | 92 | 0 | 0 |

### Breakdown by Weapon Category
| Category | Combinations | PASS | WARNING | FAIL |
|---|---:|---:|---:|---:|
| Bow | 7 | 7 | 0 | 0 |
| DMR | 42 | 42 | 0 | 0 |
| Experimental | 49 | 49 | 0 | 0 |
| Launcher | 28 | 28 | 0 | 0 |
| LMG | 35 | 35 | 0 | 0 |
| Pistol | 98 | 98 | 0 | 0 |
| Rifle | 119 | 119 | 0 | 0 |
| Shotgun | 84 | 84 | 0 | 0 |
| SMG | 105 | 105 | 0 | 0 |
| Sniper | 77 | 77 | 0 | 0 |

---

## 5. Complete 92-Weapon Individual Grip Profile Registry

Every single one of the 92 weapons resolves as `profileAssignmentType: "weapon_specific"` (zero generic fallbacks).

| # | Weapon ID | Name | Category | Handling Mode | Support Style | Primary Palm (m) | Support Palm (m) | Trigger Socket (m) | Finish Compat |
|---:|---|---|---|---|---|---|---|---|---|
| 1 | `assault_rifle` | M416 VANGUARD | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.022, -0.056, 0.106]` | `[-0.026, -0.017, -0.265]` | `[0.000, -0.036, 0.048]` | FAC+SPC |
| 2 | `heavy_assault_rifle` | ODEN-127 | Rifle | `two_handed_rifle` | `vertical_foregrip` | `[0.021, -0.062, 0.096]` | `[-0.024, -0.050, -0.252]` | `[0.000, -0.048, 0.040]` | FAC+SPC |
| 3 | `burst_rifle` | M16A4 | Rifle | `two_handed_rifle` | `angled_foregrip` | `[0.021, -0.056, 0.096]` | `[-0.026, -0.018, -0.276]` | `[0.000, -0.038, 0.040]` | FAC+SPC |
| 4 | `precision_rifle` | ACR-6.8 | Rifle | `two_handed_rifle` | `angled_foregrip` | `[0.021, -0.060, 0.106]` | `[-0.026, -0.016, -0.312]` | `[0.000, -0.048, 0.050]` | FAC+SPC |
| 5 | `heavy_rifle` | FAL-PARA | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.056, 0.116]` | `[-0.028, -0.016, -0.288]` | `[0.000, -0.038, 0.060]` | FAC+SPC |
| 6 | `smg` | KRISS K9 | SMG | `two_handed_smg` | `c_clamp_handguard` | `[0.021, -0.052, 0.088]` | `[-0.025, -0.018, -0.192]` | `[0.000, -0.026, 0.026]` | FAC+SPC |
| 7 | `mp40_smg` | MP40 | SMG | `two_handed_smg` | `vertical_foregrip` | `[0.021, -0.048, 0.116]` | `[-0.024, -0.036, -0.116]` | `[0.000, -0.028, 0.060]` | FAC+SPC |
| 8 | `lightweight_smg` | MP7A1 | SMG | `two_handed_smg` | `vertical_foregrip` | `[0.020, -0.054, 0.026]` | `[-0.022, -0.050, -0.064]` | `[0.000, -0.038, -0.030]` | FAC+SPC |
| 9 | `suppressed_smg` | MP5-SD | SMG | `two_handed_smg` | `angled_foregrip` | `[0.021, -0.054, 0.076]` | `[-0.025, -0.014, -0.182]` | `[0.000, -0.038, 0.020]` | FAC+SPC |
| 10 | `high_cap_smg` | PP-90M1 | SMG | `two_handed_smg` | `vertical_foregrip` | `[0.021, -0.052, 0.076]` | `[-0.024, -0.052, -0.142]` | `[0.000, -0.038, 0.020]` | FAC+SPC |
| 11 | `sniper_rifle` | DSR-50 LANCE | Sniper | `two_handed_sniper` | `sniper_forend` | `[0.021, -0.062, 0.100]` | `[-0.026, -0.024, -0.280]` | `[0.000, -0.024, 0.056]` | FAC+SPC |
| 12 | `precision_bolt_sniper` | CHEYTAC M200 | Sniper | `two_handed_sniper` | `sniper_forend` | `[0.021, -0.068, 0.120]` | `[-0.026, -0.026, -0.220]` | `[0.000, -0.038, 0.080]` | FAC+SPC |
| 13 | `semi_auto_sniper` | M110 SASS | Sniper | `two_handed_sniper` | `sniper_forend` | `[0.021, -0.068, 0.100]` | `[-0.026, -0.026, -0.300]` | `[0.000, -0.048, 0.060]` | FAC+SPC |
| 14 | `heavy_marksman_rifle` | MK14 EBR | Sniper | `two_handed_sniper` | `c_clamp_handguard` | `[0.021, -0.068, 0.140]` | `[-0.026, -0.032, -0.250]` | `[0.000, -0.038, 0.100]` | FAC+SPC |
| 15 | `shotgun` | M870 BREACHER | Shotgun | `two_handed_shotgun_pump` | `pump_forend` | `[0.020, -0.062, 0.110]` | `[-0.025, -0.024, -0.300]` | `[0.000, -0.024, 0.064]` | FAC+SPC |
| 16 | `compact_shotgun` | SUPER-SHORTY | Shotgun | `two_handed_shotgun_pump` | `pump_forend` | `[0.019, -0.048, 0.140]` | `[-0.024, -0.020, -0.180]` | `[0.000, -0.018, 0.056]` | FAC+SPC |
| 17 | `combat_shotgun` | AA-12 DRUM | Shotgun | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.068, 0.100]` | `[-0.026, -0.026, -0.350]` | `[0.000, -0.038, 0.060]` | FAC+SPC |
| 18 | `tactical_shotgun` | KSG-12 | Shotgun | `two_handed_shotgun_pump` | `pump_forend` | `[0.020, -0.068, 0.100]` | `[-0.025, -0.022, -0.280]` | `[0.000, -0.038, 0.060]` | FAC+SPC |
| 19 | `defensive_shotgun` | SAIGA-12K | Shotgun | `two_handed_shotgun_pump` | `pump_forend` | `[0.020, -0.068, 0.100]` | `[-0.025, -0.046, -0.315]` | `[0.000, -0.038, 0.060]` | FAC+SPC |
| 20 | `service_pistol` | M9A3 BERETTA | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.017, -0.056, 0.045]` | `[-0.017, -0.054, 0.032]` | `[0.000, -0.016, -0.016]` | FAC+SPC |
| 21 | `heavy_pistol` | PYTHON .357 | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.018, -0.062, 0.050]` | `[-0.018, -0.064, 0.038]` | `[0.000, -0.016, -0.008]` | FAC+SPC |
| 22 | `fast_draw_pistol` | M93R RAFICA | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.017, -0.058, 0.065]` | `[-0.017, -0.054, 0.052]` | `[0.000, -0.028, 0.028]` | FAC+SPC |
| 23 | `suppressed_pistol` | MK23 SOCOM | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.017, -0.056, 0.045]` | `[-0.017, -0.054, 0.026]` | `[0.000, -0.016, -0.010]` | FAC+SPC |
| 24 | `plasma_rifle` | HYPERION-X | Experimental | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.068, 0.080]` | `[-0.026, -0.034, -0.220]` | `[0.000, -0.038, 0.040]` | FAC+SPC |
| 25 | `pulse_smg` | VOLT-PDW | Experimental | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.017, -0.056, 0.045]` | `[-0.017, -0.054, 0.032]` | `[0.000, -0.016, -0.016]` | FAC+SPC |
| 26 | `energy_marksman_rifle` | ARCLIGHT DMR | Experimental | `two_handed_sniper` | `c_clamp_handguard` | `[0.020, -0.060, 0.140]` | `[-0.025, -0.022, -0.200]` | `[0.000, -0.018, 0.100]` | FAC+SPC |
| 27 | `pulse_sidearm` | ION-TALON | Experimental | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.017, -0.058, 0.048]` | `[-0.017, -0.054, 0.035]` | `[0.000, -0.016, -0.013]` | FAC+SPC |
| 28 | `ak47` | AK47 | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.064, 0.105]` | `[-0.025, -0.024, -0.248]` | `[0.000, -0.028, 0.068]` | FAC+SPC |
| 29 | `m4a1` | M4A1 | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.062, 0.095]` | `[-0.026, -0.022, -0.258]` | `[0.000, -0.038, 0.048]` | FAC+SPC |
| 30 | `an94` | AN94 | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.064, 0.100]` | `[-0.025, -0.024, -0.248]` | `[0.000, -0.034, 0.066]` | FAC+SPC |
| 31 | `famas` | FAMAS | Rifle | `two_handed_bullpup` | `angled_foregrip` | `[0.019, -0.064, 0.010]` | `[-0.024, -0.028, -0.218]` | `[0.000, -0.034, -0.037]` | FAC+SPC |
| 32 | `mp5` | MP5 | SMG | `two_handed_smg` | `c_clamp_handguard` | `[0.020, -0.062, 0.070]` | `[-0.024, -0.020, -0.200]` | `[0.000, -0.032, 0.024]` | FAC+SPC |
| 33 | `vss` | VSS | SMG | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.064, 0.110]` | `[-0.024, -0.022, -0.180]` | `[0.000, -0.026, 0.069]` | FAC+SPC |
| 34 | `m1014` | M1014 | Shotgun | `two_handed_shotgun_pump` | `pump_forend` | `[0.020, -0.066, 0.110]` | `[-0.025, -0.020, -0.230]` | `[0.000, -0.016, 0.062]` | FAC+SPC |
| 35 | `charge_buster` | Charge Buster | Shotgun | `two_handed_shotgun_pump` | `pump_forend` | `[0.021, -0.068, 0.100]` | `[-0.026, -0.026, -0.280]` | `[0.000, -0.044, 0.049]` | FAC+SPC |
| 36 | `awm` | AWM | Sniper | `two_handed_sniper` | `sniper_forend` | `[0.020, -0.052, 0.140]` | `[-0.026, -0.026, -0.220]` | `[0.000, -0.034, 0.099]` | FAC+SPC |
| 37 | `desert_eagle` | Desert Eagle | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.018, -0.062, 0.055]` | `[-0.018, -0.064, 0.042]` | `[0.000, -0.024, 0.010]` | FAC+SPC |
| 38 | `usp` | USP / USP-2 | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.017, -0.056, 0.045]` | `[-0.017, -0.058, 0.034]` | `[0.000, -0.018, -0.012]` | FAC+SPC |
| 39 | `flamethrower` | Flamethrower | Pistol | `two_handed_top_bar` | `chainsaw_top_bar` | `[0.021, -0.062, 0.110]` | `[-0.028, 0.030, -0.220]` | `[0.000, -0.028, 0.066]` | FAC+SPC |
| 40 | `heatgun_plasma` | Heatgun / Plasma | Experimental | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.064, 0.098]` | `[-0.026, -0.022, -0.300]` | `[0.000, -0.028, 0.059]` | FAC+SPC |
| 41 | `treatment_laser_gun` | Treatment Laser Gun | Experimental | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.064, 0.092]` | `[-0.025, -0.026, -0.280]` | `[0.000, -0.028, 0.054]` | FAC+SPC |
| 42 | `treatment_gun` | Treatment Gun | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.017, -0.060, 0.042]` | `[-0.017, -0.056, 0.018]` | `[0.000, -0.022, -0.007]` | FAC+SPC |
| 43 | `shield_gun` | Shield Gun | Experimental | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.060, 0.080]` | `[-0.025, -0.025, -0.180]` | `[0.000, -0.026, 0.052]` | FAC+SPC |
| 44 | `crossbow` | Crossbow | Bow | `two_handed_crossbow` | `crossbow_forend` | `[0.020, -0.064, 0.095]` | `[-0.025, -0.032, -0.240]` | `[0.000, -0.022, 0.052]` | FAC+SPC |
| 45 | `fgl24` | FGL-24 | Launcher | `two_handed_launcher` | `vertical_foregrip` | `[0.021, -0.062, 0.075]` | `[-0.025, -0.030, -0.205]` | `[0.000, -0.026, 0.042]` | FAC+SPC |
| 46 | `aug` | AUG | Rifle | `two_handed_bullpup` | `angled_foregrip` | `[0.019, -0.064, -0.015]` | `[-0.024, -0.038, -0.205]` | `[0.000, -0.028, -0.080]` | FAC+SPC |
| 47 | `g36` | G36 | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.068, 0.060]` | `[-0.025, -0.042, -0.256]` | `[0.000, -0.048, 0.020]` | FAC+SPC |
| 48 | `groza` | Groza | Rifle | `two_handed_bullpup` | `angled_foregrip` | `[0.019, -0.064, -0.010]` | `[-0.024, -0.036, -0.210]` | `[0.000, -0.028, -0.130]` | FAC+SPC |
| 49 | `kingfisher` | Kingfisher | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.068, 0.090]` | `[-0.026, -0.030, -0.258]` | `[0.000, -0.038, 0.050]` | FAC+SPC |
| 50 | `m7` | M7 | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.068, 0.090]` | `[-0.026, -0.044, -0.258]` | `[0.000, -0.038, 0.050]` | FAC+SPC |
| 51 | `parafal` | ParaFAL | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.068, 0.110]` | `[-0.026, -0.030, -0.258]` | `[0.000, -0.038, 0.070]` | FAC+SPC |
| 52 | `scar` | SCAR | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.068, 0.100]` | `[-0.026, -0.044, -0.220]` | `[0.000, -0.038, 0.060]` | FAC+SPC |
| 53 | `xm8` | XM8 | Rifle | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.068, 0.070]` | `[-0.025, -0.032, -0.248]` | `[0.000, -0.038, 0.030]` | FAC+SPC |
| 54 | `bizon` | Bizon | SMG | `two_handed_smg` | `c_clamp_handguard` | `[0.020, -0.066, 0.090]` | `[-0.026, -0.034, -0.160]` | `[0.000, -0.028, 0.050]` | FAC+SPC |
| 55 | `cg15` | CG15 | SMG | `two_handed_smg` | `c_clamp_handguard` | `[0.020, -0.068, 0.090]` | `[-0.025, -0.032, -0.240]` | `[0.000, -0.038, 0.050]` | FAC+SPC |
| 56 | `mac10` | MAC10 | SMG | `two_handed_smg` | `vertical_foregrip` | `[0.019, -0.068, 0.020]` | `[-0.022, -0.046, -0.180]` | `[0.000, -0.038, -0.020]` | FAC+SPC |
| 57 | `p90` | P90 | SMG | `two_handed_bullpup` | `angled_foregrip` | `[0.019, -0.060, -0.012]` | `[-0.024, -0.046, -0.185]` | `[0.000, 0.002, -0.060]` | FAC+SPC |
| 58 | `skorp` | Skorp | SMG | `two_handed_smg` | `vertical_foregrip` | `[0.019, -0.060, 0.060]` | `[-0.022, -0.044, -0.065]` | `[0.000, -0.018, 0.020]` | FAC+SPC |
| 59 | `thompson` | Thompson | SMG | `two_handed_smg` | `vertical_foregrip` | `[0.020, -0.066, 0.080]` | `[-0.024, -0.048, -0.258]` | `[0.000, -0.028, 0.040]` | FAC+SPC |
| 60 | `ump` | UMP | SMG | `two_handed_smg` | `c_clamp_handguard` | `[0.020, -0.068, 0.070]` | `[-0.024, -0.046, -0.140]` | `[0.000, -0.038, 0.030]` | FAC+SPC |
| 61 | `vector` | Vector | SMG | `two_handed_smg` | `vertical_foregrip` | `[0.020, -0.054, 0.060]` | `[-0.023, -0.048, -0.120]` | `[0.000, -0.008, 0.020]` | FAC+SPC |
| 62 | `m1887` | M1887 | Shotgun | `two_handed_shotgun_lever` | `lever_underbarrel` | `[0.020, -0.056, 0.110]` | `[-0.024, -0.022, -0.260]` | `[0.000, -0.024, 0.060]` | FAC+SPC |
| 63 | `m590` | M590 | Shotgun | `two_handed_shotgun_pump` | `pump_forend` | `[0.020, -0.052, 0.110]` | `[-0.025, -0.022, -0.310]` | `[0.000, -0.024, 0.076]` | FAC+SPC |
| 64 | `mag7` | MAG-7 | Shotgun | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.064, 0.070]` | `[-0.025, -0.024, -0.240]` | `[0.000, -0.028, 0.028]` | FAC+SPC |
| 65 | `spas12` | SPAS12 | Shotgun | `two_handed_shotgun_pump` | `pump_forend` | `[0.020, -0.064, 0.105]` | `[-0.025, -0.024, -0.310]` | `[0.000, -0.026, 0.060]` | FAC+SPC |
| 66 | `trogon` | Trogon | Shotgun | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.064, 0.095]` | `[-0.026, -0.028, -0.300]` | `[0.000, -0.028, 0.050]` | FAC+SPC |
| 67 | `hawk` | Hawk | Sniper | `two_handed_bullpup` | `sniper_forend` | `[0.020, -0.064, 0.000]` | `[-0.025, -0.024, -0.270]` | `[0.000, -0.026, -0.044]` | FAC+SPC |
| 68 | `kar98k` | Kar98K | Sniper | `two_handed_sniper` | `sniper_forend` | `[0.020, -0.052, 0.120]` | `[-0.025, -0.020, -0.280]` | `[0.000, -0.026, 0.072]` | FAC+SPC |
| 69 | `m24` | M24 | Sniper | `two_handed_sniper` | `sniper_forend` | `[0.020, -0.054, 0.115]` | `[-0.025, -0.020, -0.270]` | `[0.000, -0.030, 0.072]` | FAC+SPC |
| 70 | `m82b` | M82B | Sniper | `two_handed_sniper` | `sniper_forend` | `[0.022, -0.066, 0.098]` | `[-0.028, -0.032, -0.260]` | `[0.000, -0.026, 0.056]` | FAC+SPC |
| 71 | `vsk94` | VSK94 | Sniper | `two_handed_sniper` | `c_clamp_handguard` | `[0.020, -0.064, 0.105]` | `[-0.024, -0.020, -0.180]` | `[0.000, -0.024, 0.049]` | FAC+SPC |
| 72 | `treatment_sniper` | Treatment Sniper | Sniper | `two_handed_sniper` | `sniper_forend` | `[0.020, -0.062, 0.085]` | `[-0.025, -0.020, -0.280]` | `[0.000, -0.028, 0.052]` | FAC+SPC |
| 73 | `ac80` | AC80 | DMR | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.064, 0.100]` | `[-0.026, -0.022, -0.300]` | `[0.000, -0.026, 0.058]` | FAC+SPC |
| 74 | `m14` | M14 | DMR | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.054, 0.115]` | `[-0.025, -0.020, -0.290]` | `[0.000, -0.030, 0.072]` | FAC+SPC |
| 75 | `sks` | SKS | DMR | `two_handed_rifle` | `c_clamp_handguard` | `[0.020, -0.052, 0.110]` | `[-0.025, -0.020, -0.270]` | `[0.000, -0.026, 0.068]` | FAC+SPC |
| 76 | `svd_dragunov` | SVD / Dragunov | DMR | `two_handed_sniper` | `c_clamp_handguard` | `[0.021, -0.064, 0.118]` | `[-0.025, -0.020, -0.300]` | `[0.000, -0.024, 0.056]` | FAC+SPC |
| 77 | `winchester` | Winchester | DMR | `two_handed_shotgun_lever` | `lever_underbarrel` | `[0.020, -0.054, 0.110]` | `[-0.024, -0.020, -0.270]` | `[0.000, -0.026, 0.060]` | FAC+SPC |
| 78 | `woodpecker` | Woodpecker | DMR | `two_handed_rifle` | `c_clamp_handguard` | `[0.021, -0.064, 0.100]` | `[-0.026, -0.020, -0.300]` | `[0.000, -0.026, 0.058]` | FAC+SPC |
| 79 | `gatling` | Gatling | LMG | `two_handed_top_bar` | `chainsaw_top_bar` | `[0.022, 0.008, 0.165]` | `[-0.024, 0.088, -0.090]` | `[0.000, -0.036, 0.149]` | FAC+SPC |
| 80 | `kord` | Kord | LMG | `two_handed_lmg` | `heavy_barrel_shroud` | `[0.022, -0.066, 0.145]` | `[-0.028, -0.034, -0.280]` | `[0.000, -0.032, 0.099]` | FAC+SPC |
| 81 | `m249` | M249 | LMG | `two_handed_lmg` | `heavy_barrel_shroud` | `[0.022, -0.064, 0.105]` | `[-0.028, -0.028, -0.300]` | `[0.000, -0.028, 0.066]` | FAC+SPC |
| 82 | `m60` | M60 | LMG | `two_handed_lmg` | `heavy_barrel_shroud` | `[0.022, -0.064, 0.118]` | `[-0.028, -0.030, -0.320]` | `[0.000, -0.028, 0.078]` | FAC+SPC |
| 83 | `rpk` | RPK | LMG | `two_handed_lmg` | `c_clamp_handguard` | `[0.021, -0.062, 0.105]` | `[-0.026, -0.022, -0.280]` | `[0.000, -0.026, 0.059]` | FAC+SPC |
| 84 | `g18` | G18 | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.017, -0.060, 0.042]` | `[-0.017, -0.058, 0.022]` | `[0.000, -0.022, -0.004]` | FAC+SPC |
| 85 | `hand_cannon` | Hand-Cannon | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.018, -0.058, 0.068]` | `[-0.018, -0.056, 0.042]` | `[0.000, -0.024, 0.016]` | FAC+SPC |
| 86 | `m1873` | M1873 | Pistol | `two_handed_shotgun_lever` | `lever_underbarrel` | `[0.018, -0.056, 0.065]` | `[-0.020, -0.046, -0.024]` | `[0.000, -0.020, 0.011]` | FAC+SPC |
| 87 | `m1917` | M1917 | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.018, -0.056, 0.062]` | `[-0.018, -0.054, 0.032]` | `[0.000, -0.022, 0.013]` | FAC+SPC |
| 88 | `m500` | M500 | Pistol | `two_handed_pistol_cup` | `pistol_two_hand_cup` | `[0.018, -0.058, 0.068]` | `[-0.018, -0.056, 0.034]` | `[0.000, -0.024, 0.018]` | FAC+SPC |
| 89 | `mini_uzi` | Mini Uzi | Pistol | `two_handed_smg` | `vertical_foregrip` | `[0.018, -0.060, 0.014]` | `[-0.021, -0.032, -0.095]` | `[0.000, -0.024, -0.028]` | FAC+SPC |
| 90 | `m79` | M79 | Launcher | `two_handed_launcher` | `launcher_foregrip` | `[0.020, -0.060, 0.125]` | `[-0.025, -0.030, -0.195]` | `[0.000, -0.028, 0.052]` | FAC+SPC |
| 91 | `mgl140` | MGL140 | Launcher | `two_handed_launcher` | `vertical_foregrip` | `[0.021, -0.066, 0.115]` | `[-0.026, -0.052, -0.250]` | `[0.000, -0.056, 0.050]` | FAC+SPC |
| 92 | `rgs50` | RGS50 | Launcher | `two_handed_launcher` | `launcher_foregrip` | `[0.021, -0.064, -0.020]` | `[-0.026, -0.054, -0.280]` | `[0.000, -0.044, -0.091]` | FAC+SPC |

---

## 6. Complete 644-Combination Compatibility Matrix (92 Weapons × 7 Operators)

Legend: `PASS` = Automated kinematic, 2-bone analytical IK, 3-state trigger separation, inter-hand clearance, and Factory/Special finish clearance all passed. `PASS (VIS)` = Passed automated suite **and** visually inspected in headless Chromium via Playwright.

| # | Weapon | Category | Vanguard | Kuro-Oni | Foundry | Cobalt | Apex | Ronin-99 | Bio-Viper |
|---:|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 1 | M416 VANGUARD (`assault_rifle`) | Rifle | PASS (VIS) | PASS | PASS | PASS | PASS | PASS | PASS |
| 2 | ODEN-127 (`heavy_assault_rifle`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 3 | M16A4 (`burst_rifle`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 4 | ACR-6.8 (`precision_rifle`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 5 | FAL-PARA (`heavy_rifle`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 6 | KRISS K9 (`smg`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 7 | MP40 (`mp40_smg`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 8 | MP7A1 (`lightweight_smg`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 9 | MP5-SD (`suppressed_smg`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 10 | PP-90M1 (`high_cap_smg`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 11 | DSR-50 LANCE (`sniper_rifle`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 12 | CHEYTAC M200 (`precision_bolt_sniper`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 13 | M110 SASS (`semi_auto_sniper`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 14 | MK14 EBR (`heavy_marksman_rifle`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 15 | M870 BREACHER (`shotgun`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS (VIS) |
| 16 | SUPER-SHORTY (`compact_shotgun`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 17 | AA-12 DRUM (`combat_shotgun`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 18 | KSG-12 (`tactical_shotgun`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 19 | SAIGA-12K (`defensive_shotgun`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 20 | M9A3 BERETTA (`service_pistol`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 21 | PYTHON .357 (`heavy_pistol`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 22 | M93R RAFICA (`fast_draw_pistol`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 23 | MK23 SOCOM (`suppressed_pistol`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 24 | HYPERION-X (`plasma_rifle`) | Experimental | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 25 | VOLT-PDW (`pulse_smg`) | Experimental | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 26 | ARCLIGHT DMR (`energy_marksman_rifle`) | Experimental | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 27 | ION-TALON (`pulse_sidearm`) | Experimental | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 28 | AK47 (`ak47`) | Rifle | PASS | PASS (VIS) | PASS | PASS | PASS | PASS | PASS |
| 29 | M4A1 (`m4a1`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 30 | AN94 (`an94`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 31 | FAMAS (`famas`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 32 | MP5 (`mp5`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 33 | VSS (`vss`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 34 | M1014 (`m1014`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 35 | Charge Buster (`charge_buster`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 36 | AWM (`awm`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 37 | Desert Eagle (`desert_eagle`) | Pistol | PASS | PASS | PASS (VIS) | PASS | PASS | PASS | PASS |
| 38 | USP / USP-2 (`usp`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 39 | Flamethrower (`flamethrower`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 40 | Heatgun / Plasma (`heatgun_plasma`) | Experimental | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 41 | Treatment Laser Gun (`treatment_laser_gun`) | Experimental | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 42 | Treatment Gun (`treatment_gun`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 43 | Shield Gun (`shield_gun`) | Experimental | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 44 | Crossbow (`crossbow`) | Bow | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 45 | FGL-24 (`fgl24`) | Launcher | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 46 | AUG (`aug`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 47 | G36 (`g36`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 48 | Groza (`groza`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 49 | Kingfisher (`kingfisher`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 50 | M7 (`m7`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 51 | ParaFAL (`parafal`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 52 | SCAR (`scar`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 53 | XM8 (`xm8`) | Rifle | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 54 | Bizon (`bizon`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 55 | CG15 (`cg15`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 56 | MAC10 (`mac10`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 57 | P90 (`p90`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 58 | Skorp (`skorp`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 59 | Thompson (`thompson`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 60 | UMP (`ump`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 61 | Vector (`vector`) | SMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 62 | M1887 (`m1887`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 63 | M590 (`m590`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 64 | MAG-7 (`mag7`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 65 | SPAS12 (`spas12`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 66 | Trogon (`trogon`) | Shotgun | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 67 | Hawk (`hawk`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 68 | Kar98K (`kar98k`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 69 | M24 (`m24`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 70 | M82B (`m82b`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 71 | VSK94 (`vsk94`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 72 | Treatment Sniper (`treatment_sniper`) | Sniper | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 73 | AC80 (`ac80`) | DMR | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 74 | M14 (`m14`) | DMR | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 75 | SKS (`sks`) | DMR | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 76 | SVD / Dragunov (`svd_dragunov`) | DMR | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 77 | Winchester (`winchester`) | DMR | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 78 | Woodpecker (`woodpecker`) | DMR | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 79 | Gatling (`gatling`) | LMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 80 | Kord (`kord`) | LMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 81 | M249 (`m249`) | LMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 82 | M60 (`m60`) | LMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 83 | RPK (`rpk`) | LMG | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 84 | G18 (`g18`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 85 | Hand-Cannon (`hand_cannon`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 86 | M1873 (`m1873`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 87 | M1917 (`m1917`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 88 | M500 (`m500`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 89 | Mini Uzi (`mini_uzi`) | Pistol | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 90 | M79 (`m79`) | Launcher | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 91 | MGL140 (`mgl140`) | Launcher | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 92 | RGS50 (`rgs50`) | Launcher | PASS | PASS | PASS | PASS | PASS | PASS | PASS |

---

## 7. Performance, Runtime Preservation & Verification Results

- **Zero Per-Frame Allocations**: `resolveOperatorWeaponGrip()` caches resolved profiles per `(weaponId, operatorId, finishTier)` key; `solveSkinnedFpArmIK()` and `poseSkinnedFpFingers()` reuse pre-allocated module-scope `THREE.Vector3`, `THREE.Quaternion`, and `THREE.Matrix4` scratch objects.
- **Lazy Operator Asset Hydration**: Only the active operator forearm gauntlet kit and procedural PBR texture suite are hydrated on demand.
- **First-Person Camera & Original Armory Preserved**: Original FPS camera FOV, position, crosshair alignment, weapon stats, player inventories, and the restored original Armory layout were preserved untouched.
- **Automated Test Suite (`npx --yes tsx --test`)**: **24 / 24 tests PASS, 0 FAIL** across:
  - `src/world/__tests__/phase2GripEngine.test.ts`
  - `src/world/__tests__/phase1AssetReconstruction.test.ts`
  - `src/world/__tests__/sevenOperatorFirstPerson.test.ts`
  - `src/world/__tests__/firstPersonHandAnatomy.test.ts`
  - `src/tests/first_person_hands_and_reloads.test.ts`
  - `src/world/__tests__/operatorAnatomyAndFace.test.ts`
- **Playwright Browser Verification (2 Rounds)**: 0 console errors, 0 console warnings on final build. Verified Grip Validation Lab (M416 trigger close-up in `FIRING` state, AK-47 Special finish on Kuro-Oni, Desert Eagle First-Person on Foundry Hazard, M870 Special finish on Bio-Viper) and verified the untouched original Armory layout.

---

## 8. Phase 3 Readiness Notes

With all 92 individual weapon grip profiles, 7 operator anatomical adaptations, explicit 3-state trigger finger articulation, and 644 verified weapon-operator combinations live in runtime gameplay and 3D previews, the codebase is ready for **Phase 3 (Weapon-Specific Mechanical Reloads, Recoil, Locomotion & Combat Animation Choreography)** without needing to re-author base grips or operator arm anatomy.
