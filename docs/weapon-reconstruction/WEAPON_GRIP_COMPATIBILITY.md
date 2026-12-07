# OPERATION ZERO — 11-Rifle × 7-Operator Grip & Compatibility Matrix (77 Combinations)

## 1. Architecture Overview

Every signature rifle in `src/world/weaponGripProfiles.ts` defines its own verified geometry-anchored grip configuration instead of sharing a generic assault-rifle preset. The runtime solver (`resolveWeaponHandPose()`) combines:

- **11 distinct weapon grip profiles** (`primaryHand`, `supportHand`, `supportStyle`, `triggerAnchor`, `handClearance`, and `specialClearanceL` for Ultra Legendary side attachments),
- **7 operator-specific arm/hand anatomy profiles** (`vanguard`, `kuro_oni`, `foundry`, `cobalt_spectre`, `apex_striker`, `cyber_ronin`, `bio_viper`) from `src/world/operatorHandProfiles.ts`,
- **2-bone analytical arm IK + 5-finger articulated glove rigging** with independent trigger-finger actuation tied strictly to authoritative firing events.

---

## 2. Calibrated 11-Rifle Individual Grip Manifest

All coordinates are verified in canonical weapon local space (`-Z` muzzle forward, `+Z` buttstock rearward, `+Y` up, `+X` right).

| # | Weapon ID | Support Grip Architecture | Primary Hand `(x, y, z)` | Support Hand `(x, y, z)` | Trigger Anchor `(x, y, z)` | Reload Family | Ultra Clearance `L` |
|---|---|---|---|---|---|---|---|
| 1 | `m4a1` | `c_clamp_handguard` (RIS II rail + PEQ-15 clearance) | `(0.004, -0.095, 0.140)` | `(-0.028, -0.015, -0.258)` | `(0.004, -0.044, 0.082)` | `detachable_ar` | `(-0.008, -0.004, 0.002)` |
| 2 | `ak47` | `angled_foregrip` (walnut palmswell lower handguard) | `(0.004, -0.098, 0.145)` | `(-0.020, -0.025, -0.232)` | `(0.004, -0.043, 0.090)` | `ak_rock_lock` | `(-0.010, -0.005, 0.000)` |
| 3 | `scar` | `vertical_foregrip` (QD stubby VFG under monolithic upper) | `(0.004, -0.098, 0.142)` | `(-0.014, -0.056, -0.244)` | `(0.004, -0.045, 0.088)` | `detachable_ar` | `(-0.008, -0.004, 0.002)` |
| 4 | `groza` | `vertical_foregrip` (compact bullpup front grip) | `(0.004, -0.096, 0.068)` | `(-0.013, -0.064, -0.195)` | `(0.004, -0.044, 0.020)` | `bullpup_rear` | `(-0.009, -0.005, -0.004)` |
| 5 | `famas` | `angled_foregrip` (bullpup ribbed forend ahead of trigger bow) | `(0.004, -0.096, 0.072)` | `(-0.022, -0.024, -0.198)` | `(0.004, -0.045, 0.026)` | `bullpup_rear` | `(-0.008, -0.004, 0.002)` |
| 6 | `xm8` | `angled_foregrip` (tapered ribbed polymer handguard) | `(0.004, -0.094, 0.128)` | `(-0.022, -0.022, -0.252)` | `(0.004, -0.042, 0.074)` | `detachable_ar` | `(-0.010, -0.005, 0.000)` |
| 7 | `an94` | `c_clamp_handguard` (canted-mag forward shroud) | `(0.004, -0.099, 0.148)` | `(-0.025, -0.024, -0.240)` | `(0.004, -0.044, 0.092)` | `ak_rock_lock` | `(-0.008, -0.005, 0.000)` |
| 8 | `aug` | `vertical_foregrip` (iconic Steyr folding vertical grip) | `(0.004, -0.094, 0.078)` | `(-0.014, -0.066, -0.226)` | `(0.004, -0.043, 0.028)` | `bullpup_rear` | `(-0.008, -0.004, -0.002)` |
| 9 | `g36` | `vertical_foregrip` (QD VFG under vented polymer forend) | `(0.004, -0.096, 0.132)` | `(-0.014, -0.058, -0.264)` | `(0.004, -0.044, 0.076)` | `detachable_ar` | `(-0.009, -0.004, 0.000)` |
| 10 | `parafal` | `angled_foregrip` (long-reach tapered OD bi-valve handguard) | `(0.004, -0.096, 0.136)` | `(-0.023, -0.025, -0.286)` | `(0.004, -0.043, 0.080)` | `detachable_ar` | `(-0.008, -0.004, 0.002)` |
| 11 | `kingfisher` | `angled_foregrip` (sloped beak shroud + Halcyon avian clearance) | `(0.004, -0.094, 0.124)` | `(-0.022, -0.024, -0.246)` | `(0.004, -0.042, 0.070)` | `detachable_ar` | `(-0.010, -0.006, 0.000)` |

---

## 3. Complete 77-Combination Compatibility Matrix (11 Rifles × 7 Operators)

All 77 weapon–operator pairs were verified programmatically in `src/world/__tests__/tenRiflesUltraRealism.test.ts` (tests #11 and #14) and `src/world/__tests__/phase3AnimationEngine.test.ts` (full 644-combination sweep) for both **Factory** and **Ultra Legendary** finishes, plus visually verified in Armory `HANDS` and `HOLD ON OPERATOR` modes (including Vanguard MK-IX Aegis and Kuro-Oni MK-X Shogun):

| Weapon | Vanguard MK-IX | Kuro-Oni MK-X | Foundry Hazard | Cobalt Spectre | Apex Striker | Cyber-Ronin 1999 | Bio-Viper |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `m4a1` (Factory + Cyber-Pegasus) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `ak47` (Factory + Molten Warlord) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `scar` (Factory + Solar Apex Titan) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `groza` (Factory + Raijin Storm-Core) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `famas` (Factory + Neon Kitsune) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `xm8` (Factory + Abyssal Kraken) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `an94` (Factory + Chrono-Singularity) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `aug` (Factory + Valkyrie Chrono) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `g36` (Factory + Infernal Hell-Rail) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `parafal` (Factory + Bloodmoon Samurai) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `kingfisher` (Factory + Halcyon Leviathan) | PASS | PASS | PASS | PASS | PASS | PASS | PASS |

### Validation Criteria Enforced per Combination
1. **Unique Support Coordinates**: All 11 rifles assert distinct support-hand `(x, y, z)` anchor tuples (zero shared clones).
2. **Non-Penetrating Trigger & Foregrip Contact**: Primary thumb/index/palm curl locks to the pistol grip while index aligns to `triggerAnchor`; support hand adapts to `c_clamp_handguard`, `angled_foregrip`, or `vertical_foregrip` based on each rifle's actual lower forend geometry.
3. **Zero NaN / Zero Out-of-Bounds IK**: All 77 pairs evaluate finite wrist, elbow, and finger transforms across Idle, ADS, Fire, Recoil, 5-Stage Reload, and Combat Slide states.
4. **Ultra Skin Clearance**: `specialClearanceL` shifts the support palm 8–10mm laterally/ventrally when Ultra Legendary sculpted shrouds/plumes are active so gloved fingers never clip decorative armor.
