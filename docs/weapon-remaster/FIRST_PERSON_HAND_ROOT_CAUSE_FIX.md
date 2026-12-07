# OPERATION ZERO — First-Person Hand, Anatomy & Weapon Grip Root-Cause Fix

**Checkpoint Target**: `Vanguard MK-IX Aegis` (`char_vanguard_default`) + `M416 Vanguard` (`assault_rifle`)  
**Verified Skins**: Factory (`wrap_factory_slate`) & Sovereign Plasma Core (`ultra_m416_sovereign_plasma`)  
**Tooling Reality**: Blender is not installed in this container environment (`/usr/bin/python3` and Node.js/Three.js only). All 3D repairs were engineered directly in Three.js using sculpted `LatheGeometry`, beveled `ExtrudeGeometry`, rounded MCP/PIP/DIP joint spheres, a hierarchical 5-finger + wrist/forearm/elbow/upper-arm rig, analytical 2-bone 1P arm IK, and procedural PBR normal/roughness/albedo maps.

---

## 1. Defective Runtime Components Identified

Live runtime audit traced the first-person weapon & hand pipeline to three exact modules:
1. `src/world/weaponGripSystem.ts` — `buildArticulatedTacticalHand`, `buildArticulatedFingerChain`, `resolveWeaponGripAnchors`, `calibrateWeaponRigHands`, `applyHandFingerPose`, and `updateFirstPersonHandsAnimation`.
2. `src/world/SignatureWeapons.ts` — `buildVX47` (`assault_rifle` / M416 Vanguard), specifically `FRONT_FOREGRIP` placement and `addHands(...)` anchor coordinates.
3. `src/App.tsx` — `viewmodelContainer` (`pos: (0.23, -0.155, -0.44)`, `rotY: 0.045`, `scale: 0.76`) and per-frame `updateFirstPersonHandsAnimation(...)` call site (camera position, 75° FOV, sensitivity, crosshair, pointer-lock, and bullet/hit logic were strictly preserved untouched).

---

## 2. Six Technical Root Causes Found

1. **Unbent 0.63m Rigid Pipe Forearm & Mid-Screen Elbow Kink**:
   - The legacy `LEFT_HAND_FOREARM_AXIS` built a straight `0.63m` stacked cylinder (`r = 0.0275..0.0365`) with boxy `BoxGeometry` armor slabs and virtually zero elbow bend (`0.18 rad`), projecting a long black-and-gold rod diagonally across the lower-left screen.
   - In Round 1 of testing, shortening the forearm to `0.34` without matching camera-to-weapon shoulder projection placed the elbow joint visibly inside the lower viewport behind the Movement Meter, creating a sharp mechanical kink.
2. **40%-Scale Miniature Palm & Toothpick Fingers**:
   - M416 geometry in weapon-local space is authored at `~1.25×` real meters (scaled down by `viewmodelContainer.scale = 0.76`).
   - Legacy `sharedPalmCoreGeo` was only `0.031 × 0.024 × 0.042` (`~2.4cm` real width — narrower than the `0.057` wrist cuff!), and fingers were `0.0049` radius × `0.054` total length, causing the hand to visually disappear behind the wrist cuff.
3. **Left Support Hand Buried Under Handguard & Colliding With `FRONT_FOREGRIP`**:
   - Legacy `LEFT_HAND` sat at `(-0.008, -0.028, -0.29)` directly intersecting `FRONT_FOREGRIP` at `(0, -0.018, -0.31)`, and its flat palm orientation hid the back of the hand and opposing thumb from the 1P camera.
4. **`resolveWeaponGripAnchors` Override Bug & Low Right Hand**:
   - `WEAPON_SPECIFIC_ANCHOR_OVERRIDES` positions were previously only applied in the `else` branch (when `weaponGroup` was omitted). Whenever a live 3D weapon group was passed, `primaryGripPos.x` was clamped to `<= 0.008` inside the `0.038`-wide `PISTOL_GRIP`, burying the palm inside the grip and placing the miniature index finger `~1.9cm` below `TRIGGER_SHOE` `(0, -0.036, 0.044)`.
5. **Missing First-Person Two-Bone Arm IK**:
   - Third-person characters used `solveAnalyticalArmPose`, whereas first-person arms had no wrist-to-elbow-to-shoulder IK solver at all.
6. **Misaligned Dorsal Knuckle Armor Axis on Right Trigger Hand**:
   - `knucklePod` and `midPlate` were mounted along `+Y` (upward) for both hands instead of `+X` (outward dorsum) on the vertical pistol grip, pointing gold knuckle armor skyward instead of wrapping cleanly around the front-left of the pistol grip.

---

## 3. Exact Files Modified

| File | Purpose |
| :--- | :--- |
| `src/world/weaponGripSystem.ts` | Sculpted full-scale anatomical palm, 5-finger 3-joint chains with rounded MCP/PIP/DIP joints, smooth `LatheGeometry` tapered forearm, beveled tapered Vanguard vambrace shell, analytical 2-bone 1P arm IK (`solveFirstPersonArmIK`), authoritative M416 `WEAPON_SPECIFIC_ANCHOR_OVERRIDES`, trigger-finger synchronization, and C-clamp left grip poses. |
| `src/world/SignatureWeapons.ts` | Relocated M416 `FRONT_FOREGRIP` forward to `(0, -0.014, -0.415)` as a low-profile handstop so the left C-clamp hand cradles the M-LOK handguard cleanly with zero mesh intersection; updated M416 `addHands` baseline coordinates. |
| `src/App.tsx` | Added non-UI `window.__gameTest.setWeaponSkin(weaponId, skinId)` verification hook (zero gameplay, camera, or HUD behavior changed). |
| `src/world/__tests__/firstPersonHandAnatomy.test.ts` | New dedicated unit test suite covering duplicate-mesh checks, palm-to-wrist ratio, 5-finger 3-joint hierarchy, 2-bone 1P arm IK flexion, trigger-shoe tracking, sprint trigger discipline, handguard clearance, and reload pose recovery. |

---

## 4. New Hand Anatomy, Skeleton & IK Implementation

### 4.1 Old Meshes Replaced / Corrected
- Replaced straight `CylinderGeometry` forearm sleeve and 3 stacked cylindrical vambrace rings with a continuous 20-segment `THREE.LatheGeometry` anatomical forearm (`createAnatomicalForearmLathe`, tapering smoothly from a slim `r=0.025` flexible wrist gusset to a `r=0.051` muscular extensor forearm) paired with a beveled `ExtrudeGeometry` tapered obsidian-filigree Vanguard vambrace shell (`createTaperedVambraceShellGeo`).
- Replaced undersized palm box with sculpted `ExtrudeGeometry` metacarpal palm (`0.028 × 0.076 × 0.068` + bevels), rounded thenar thumb pad, hypothenar pad, and 4 metacarpal knuckle domes.
- Lightened Vanguard matte tactical glove leather/fabric (`gloveColor: 0x222936`, `leatherColor: 0x171d27`) with stippled polymer & matte rubber normal/roughness maps so finger contours separate clearly from the obsidian/gold vambrace.

### 4.2 First-Person Arm & Hand Skeleton Structure
```text
weaponGroup
 ├── RIGHT_HAND (root, positioned at RightHandGripSocket)
 │    └── RIGHT_HAND_WRIST (baseRotation + subtle recoil pitch)
 │         ├── RIGHT_HAND_PALM (sculpted palm, thenar/hypothenar pads, dorsal armor, 4 knuckle domes)
 │         │    ├── RIGHT_HAND_THUMB  (_PROXIMAL -> _INTERMEDIATE -> _DISTAL + MCP/PIP/DIP spheres)
 │         │    ├── RIGHT_HAND_INDEX  (_PROXIMAL -> _INTERMEDIATE -> _DISTAL, independent trigger finger)
 │         │    ├── RIGHT_HAND_MIDDLE (_PROXIMAL -> _INTERMEDIATE -> _DISTAL, dorsalAxis='x_pos')
 │         │    ├── RIGHT_HAND_RING   (_PROXIMAL -> _INTERMEDIATE -> _DISTAL, dorsalAxis='x_pos')
 │         │    └── RIGHT_HAND_PINKY  (_PROXIMAL -> _INTERMEDIATE -> _DISTAL, dorsalAxis='x_pos')
 │         └── RIGHT_HAND_FOREARM
 │              └── RIGHT_HAND_FOREARM_AXIS (driven by solveFirstPersonArmIK Wrist->Elbow)
 │                   └── RIGHT_HAND_ELBOW_GUARD (driven by solveFirstPersonArmIK Elbow->Shoulder)
 │                        └── RIGHT_HAND_UPPER_ARM_SLEEVE
 └── LEFT_HAND (root, positioned at LeftHandGuardSocket)
      └── LEFT_HAND_WRIST
           ├── LEFT_HAND_PALM (+ 5 three-joint fingers; thumb dorsalAxis='x_neg' with gold thumb shield)
           └── LEFT_HAND_FOREARM
                └── LEFT_HAND_FOREARM_AXIS (Vanguard tapered filigree vambrace + cyan wrist tech node)
                     └── LEFT_HAND_ELBOW_GUARD (sits naturally at/below lower viewport margin)
                          └── LEFT_HAND_UPPER_ARM_SLEEVE
```

### 4.3 Validated M416 Vanguard Grip Targets (Weapon-Local Space)
- `RightHandGripSocket` (`primaryGripPos`): `[0.018, -0.056, 0.106]`, `primaryRot: [0.22, -0.05, 0.06]` (high-tang AR-15 grip).
- `LeftHandGuardSocket` (`supportGripPos`): `[-0.028, -0.008, -0.242]`, `supportRot: [0.06, 0.14, 0.42]` (3/4 C-clamp handguard cradle).
- `FRONT_FOREGRIP` handstop: `[0, -0.014, -0.415]` (`>= 0.17` units ahead of left hand).
- `MAGAZINE`: `[0, -0.048, -0.055]` (`>= 0.18` units behind left hand).
- `TRIGGER_SHOE`: `[0, -0.036, 0.044]` (right index distal phalanx lands cleanly at trigger guard/shoe).

### 4.4 Analytical Two-Bone 1P Arm IK (`solveFirstPersonArmIK`)
- Zero per-frame heap allocations (module-scoped scratch vectors/matrices/quaternions).
- Computes exact Wrist -> Elbow -> Shoulder triangle using Law of Cosines in weapon-local space:
  - Left arm: `forearmLength = 0.44`, `upperArmLength = 0.36`, `shoulderAnchor = (-0.54, -0.34, 0.24)`, anatomical pole `(-0.56, -0.81, 0.16)`. Places the elbow cleanly at/below the bottom edge of the 75° FOV viewport while angling the tapered vambrace smoothly from the lower-left edge straight into the gloved wrist.
  - Right arm: `forearmLength = 0.36`, `upperArmLength = 0.38`, `shoulderAnchor = (0.22, -0.24, 0.48)`, anatomical pole `(0.58, -0.78, 0.22)`.
- Re-solved on initial build (`buildArticulatedTacticalHand`), calibration (`calibrateWeaponRigHands`), and every animation tick (`updateFirstPersonHandsAnimation`), converting into `(root.quaternion * wristGroup.quaternion)^-1` local space so recoil pitch or reload wrist turns never detach the forearm.

### 4.5 Independent Trigger-Finger Implementation
- `applyHandFingerPose` articulates `rRig.index` independently of `middle`, `ring`, and `pinky`:
  - `trigger_ready`: index curls into trigger guard onto `TRIGGER_SHOE`.
  - `firing`: `triggerPull` drives `index.proximal/intermediate/distal` rearward while synchronously rotating the physical `TRIGGER_SHOE` mesh (`+triggerPull * 0.44 rad`), keeping middle/ring/pinky locked onto `PISTOL_GRIP`.
  - `sprint`: authentic trigger discipline straightens the index finger along the right receiver frame outside the trigger guard.
  - `relaxed_open` (`isHolstered`): relaxes all 5 fingers into a natural open posture.

---

## 5. Verification Results (Unit Tests + Live Gameplay)

### 5.1 Automated Unit Tests
- Executed across 7 test suites (`firstPersonHandAnatomy.test.ts`, `firstPersonVisualRemaster.test.ts`, `projectAscension.test.ts`, `weaponRemaster.test.ts`, `locomotion.test.ts`, `mobileGameplay.test.ts`, `performanceEngine.test.ts`): **44 / 44 tests passed**.
- Verified build + lint via `compile_applet` and `lint_applet`: **0 errors**.

### 5.2 Live Training Range Gameplay Tests (`1280×720`, Headless Chromium)
- **Round 1 Inspection**: Caught two remaining visual issues immediately — `forearmLength = 0.34` caused the elbow hinge to appear inside the bottom of the screen behind the Movement Meter, and boxy stacked forearm rings + dark glove albedo made the left hand read dimly.
- **Round 2 Verification (Post-Fix)**:
  - **Sovereign Plasma Core M416 + Vanguard MK-IX Aegis**: Tapered filigree forearm sweeps cleanly at a natural diagonal from the lower-left viewport edge into the gloved wrist with zero mid-screen elbow kink; cyan wrist node, gold thumb guard, and handguard C-clamp contact read clearly with zero clipping into plasma shrouds.
  - **Factory M416 (`wrap_factory_slate`) + Vanguard MK-IX Aegis**: Clean matte steel rifle with identical grip contact, zero foregrip/magazine intersection, and crisp wrist-to-glove separation.
  - **Gameplay Actions**: Verified live firing (ammo `30 -> 24`, muzzle flash & recoil stable), movement (`KeyW`), reload (`KeyR`, ammo restored to `30`, left hand transitions cleanly and returns to handguard), and weapon switching (`Digit2` SMG -> `Digit1` M416) with **0 console/page errors**.

---

## 6. Reusable Grip Configuration Schema (For Remaining Weapon Categories)

Future weapon-category rollouts reuse the exact same `WEAPON_SPECIFIC_ANCHOR_OVERRIDES` + `WeaponGripAnchorConfig` + `solveFirstPersonArmIK` pipeline in `src/world/weaponGripSystem.ts`:

```ts
export interface WeaponAnchorOverrideEntry {
  primaryGripPos: [number, number, number]; // Right palm socket in weapon-local space
  supportGripPos: [number, number, number]; // Left palm socket in weapon-local space
  primaryRot?: [number, number, number];    // Right wrist Euler (XYZ)
  supportRot?: [number, number, number];    // Left wrist Euler (XYZ)
}
```

Recommended calibration targets by category (next phase):
- **SMGs (`smg`, `compact_smg`, `top_loader_smg`)**: Shorten `supportGripPos.z` to `-0.16..-0.20` with `support_vertical_grip` or tight C-clamp; pull left shoulder anchor slightly closer.
- **Shotguns (`pump_shotgun`, `tube_shotgun`)**: Bind `supportGripPos` to `BOLT_OR_PUMP` forend (`z ≈ -0.22..-0.28`) so left hand physically tracks pump cycling.
- **Snipers (`bolt_sniper`, `semi_sniper`)**: Elongate `supportGripPos.z` to `-0.26..-0.32` (`sniper_forend` flat-palm cradle); right hand leaves pistol grip to cycle bolt during `reload_bolt_rack`.
- **Pistols / Revolvers (`pistol`, `auto_pistol`, `revolver`)**: Couple `supportGripPos` directly behind/left of `primaryGripPos` (`support_pistol_cup` two-handed thumbs-forward wrap).
- **LMGs / Launchers / Crossbow**: Keep category-specific `supportStyle` (`heavy_barrel_shroud`, `chainsaw_top_bar`, `launcher_foregrip`, `crossbow_forend`) with per-chassis `WEAPON_SPECIFIC_ANCHOR_OVERRIDES`.

---

## 7. Honest Remaining Limitations

1. **No Blender / Sculpted Sub-D GLB Pipeline**: Because Blender is not available in this container, hand and forearm geometry is constructed procedurally in Three.js (`LatheGeometry` + beveled `ExtrudeGeometry` + capsule/sphere joints + procedural normal/roughness maps) rather than ZBrush/Blender-sculpted high-poly baked normal maps.
2. **HUD Overlap on Lower Right Hand at 1280×720**: The existing bottom-right `M416 VANGUARD` telemetry panel and `[S1 M416]` loadout bar visually sit over the lower-right edge of the pistol grip; per task boundaries, the HUD and 1P camera were not moved.
3. **Scoped Calibration**: Only `Vanguard MK-IX Aegis + M416 Vanguard` (Factory & Sovereign Plasma Core) has been visually verified end-to-end in live Training Range gameplay; remaining weapon categories and `Kuro-Oni MK-X Shogun` 1P visual calibration remain for subsequent passes.
