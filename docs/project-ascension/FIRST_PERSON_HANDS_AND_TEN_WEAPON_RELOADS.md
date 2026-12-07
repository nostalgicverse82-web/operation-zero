# OPERATION ZERO — NEON 4 MAX: FIRST-PERSON WEAPON ASCENSION
## Anatomically Accurate Hands, Model-Calibrated Two-Handed Grip, Ten Individual Reload Choreographies & Mobile Gyroscope Secure-Context Repair

**Checkpoint Date:** 2026-11-25  
**Scope:** Existing OPERATION ZERO project (in-place upgrade preserving all 92 weapons, skins, Vanguard MK-IX Aegis, Kuro-Oni MK-X Shogun, original 1P/3P cameras, KBM/Touch/Controller/Gyro controls, Owner Command Center, accounts, and mobile performance).  
**Visual Reference Used:** Attached single Gemini reference image (`33f6cae2-001c-434d-81ae-728294a8ac74-clean.png`).  
**Tooling Honesty Note:** Blender is not installed in this container (`which blender` returned empty). All 3D improvements were engineered directly in the real runtime Three.js pipeline using the project's 33-bone sculpted `THREE.SkinnedMesh` first-person arms (`vanguardFirstPersonArmsAsset.ts` / `vanguardFirstPersonArmsBuffer.ts`), sculpted beveled `ExtrudeGeometry` armor scales, analytical 2-bone arm IK, and zero-allocation procedural reload kinematics.

---

## 1. Visual Reference Study (`33f6cae2-001c-434d-81ae-728294a8ac74-clean.png`)

Detailed anatomical and rendering study of the single attached visual reference:
- **Hand & Glove Proportions:** Matte obsidian-black tactical glove fabric/leather dominates the silhouette; armor plates are slim, flush-mounted brushed satin-gold scales hugging individual phalanges rather than thick protruding blocks.
- **Forearm Carapace:** Sculpted black carbon vambrace with fine gold kintsugi veins, angled titanium dorsal rail, wrist cuff rings, and recessed cyan emitter accents on Vanguard MK-IX Aegis.
- **Left-Hand Support Grip:** Left arm enters cleanly from bottom-center-left at a natural ergonomic elbow angle; palm cradles the underside/left flank of the forward handguard with the thumb riding the upper-left rail (C-clamp) or wrapping the vertical/angled grip according to the firearm's physical geometry.
- **Right-Hand Pistol Grip & Trigger Finger:** Right palm wraps deeply around the pistol grip tang with curled middle/ring/pinky fingers clearly gripping the frontstrap and the right index finger articulating independently (poised cleanly outside the trigger guard at ready/ADS, squeezing smoothly onto the trigger shoe when firing).
- **Camera & Framing:** Preserves OPERATION ZERO's established 1P camera FOV, sight picture, crosshair, and weapon alignment without moving the camera to hide hand flaws.

---

## 2. Existing System Audit & Root Causes Identified

1. **Centerline Hand Fusion on Weapons 2–10 (`weaponGripSystem.ts`):**
   - Previously, only `assault_rifle` (M416 Vanguard) had a `WEAPON_SPECIFIC_ANCHOR_OVERRIDES` entry (`R=[0.011,-0.047,0.094]`, `L=[-0.026,-0.004,-0.248]`).
   - Weapons 2–10 fell back to `R.x = 0.000, R.y = -0.082` and `L.x = 0.000`, placing both palms directly inside the weapon centerline mesh.
   - `ODEN-127` (`heavy_assault_rifle`) and `PP-90M1` (`high_cap_smg`) physically model vertical foregrips in `legacyWeapons.ts` yet were misclassified as `c_clamp_handguard`.
2. **Bulky Floating Finger Armor Plates (`vanguardFirstPersonArmsAsset.ts`):**
   - Previous finger plates used raw `BoxGeometry` and, on first pass, oversized `0.0082m` extrusions mounted at `x=0.012m` with `scale=1.14`, visually floating 2–4 mm above the finger skin in Round 1 live captures. Fixed in Round 2 with slim `0.0034–0.0048m` beveled anatomical scales mounted flush at `x=0.0064–0.0085m` with realistic satin brushed gold (`#d4a234`, `roughness: 0.30`).
3. **Identical Reload Branch & Missing Mid-Reload Audio (`App.tsx` & `AudioManager.ts`):**
   - All 10 canonical rifles and SMGs previously executed one shared generic `magDrop` + `boltPull` loop.
   - `AudioManager.playReload` was only triggered on `'start'` and `'complete'`—never firing synchronized `'mag_out'`, `'mag_in'`, `'bolt'`, `'hk_slap'`, `'paddle_slap'`, `'drum_out'`, or `'drum_in'` cues during the animation.
4. **Mobile Gyroscope Failure on LAN HTTP (`GyroEngine.ts` & `ControllerSettingsPanel.tsx`):**
   - `GyroEngine.ts` never checked `window.isSecureContext`, causing silent failure on LAN HTTP URLs such as `http://192.168.68.107:3000` where Android Chrome and iOS Safari block `DeviceMotionEvent` / `DeviceOrientationEvent` and `requestPermission()`.
   - `requestPhoneMotionPermission()` previously called `this.attach()` before invoking `DeviceMotionEvent.requestPermission()`.
   - `ControllerSettingsPanel.tsx` unconditionally rendered `GYRO ENABLED` when the checkbox was ticked even with zero live IMU signal or insecure HTTP blocking.

---

## 3. First-Person Hand Rig & Skeletal Hierarchy

- **Runtime Asset:** `src/world/vanguardFirstPersonArmsAsset.ts` (16-bone Left Arm + 17-bone Right Arm = 33 real `THREE.Bone`s driving sculpted `THREE.SkinnedMesh` geometry, zero primitive tube fallback).
- **Articulated Joints:** Shoulder/Arm -> Forearm -> Wrist/Hand -> 5 independent fingers per hand (Thumb 1–3, Index 1–3, Middle 1–3, Ring 1–3, Pinky 1–2).
- **Flush Sculpted Armor Scales:** Replaced sharp `BoxGeometry` finger/thumb/knuckle plates with contoured `createBeveledArmorPlateGeo` (`ExtrudeGeometry` with smooth bevels) seated flush on dorsal phalanx surfaces so plates articulate 1:1 with finger bending.

---

## 4. Operator Identity Synchronization (Vanguard vs Kuro-Oni)

- **Vanguard MK-IX Aegis (`char_vanguard_default`):** Obsidian kintsugi forearm carapace, twin titanium dorsal rails, satin brushed gold wrist cuffs & flush knuckle scales, octagonal cyan wrist emitter.
- **Kuro-Oni MK-X Shogun (`char_kuro_oni_omega`):** Full obsidian cyber-samurai carapace (`kuroKoteNode`), wrist cuff, 4 tiered beveled crimson lacquer `kote` lamellae with gold trim bands, and recessed crimson energy vent.
- Verified via unit tests that toggling `applyOperatorStyleToFirstPersonHands(rig.group, skinId)` cleanly switches armor visibility and materials without leaking geometry between operators.

---

## 5. Model-Derived Two-Handed Grip & 2-Bone Arm IK

- Added model-measured `WEAPON_SPECIFIC_ANCHOR_OVERRIDES` in `src/world/weaponGripSystem.ts` for all 10 canonical weapons, derived from actual receiver, pistol grip, vertical/angled foregrip, and handguard coordinates in `legacyWeapons.ts` and `batch2RiflesAndSmgs.ts`.
- Mounted 6 canonical named socket nodes on every calibrated weapon rig (`Socket_RightGrip`, `Socket_LeftGrip`, `Socket_Trigger`, `Socket_Magazine`, `Socket_ChargingHandle`, `Socket_ReloadInteraction`) alongside backward-compatible `RightHandGripSocket` and `LeftHandGuardSocket`.
- Extended `solveSkinnedFpArmIK()` with explicit `activeHandPose?: HandFingerPoseName` orientation targets (`support_c_clamp`, `angled_foregrip`, `vertical_foregrip`, `reload_mag_grab`, `reload_drum_grab`, `reload_bolt_slap`, `reload_bolt_rack`) so the left palm naturally turns inward to grasp magazines, cups under the 50-rd drum, or flattens for open-palm HK/paddle slaps.

---

## 6. Independent Right-Index Trigger Finger Articulation

- Upgraded `poseSkinnedFpFingers()` in `src/world/vanguardFirstPersonArmsAsset.ts`:
  - **Sprint (`sprint`):** Straight tactical trigger discipline along upper receiver frame (`z = 0.08 / 0.06 / 0.04`).
  - **Ready / ADS (`trigger_ready`, `triggerSqueeze <= 0.04`):** Index finger rests poised outside the trigger guard while Middle, Ring, and Pinky wrap tightly around the pistol grip frontstrap.
  - **Firing (`firing` / `triggerSqueeze > 0.04`):** Index finger smoothly curls inward onto the trigger shoe proportional to damped `triggerSqueeze` (0..1), verified in unit tests (`angleTo > 0.25 rad`).

---

## 7. Canonical First Ten Weapons Inventory

Verified exact catalogue order from `ALL_WEAPONS_LIST.slice(0, 10)` (`shared/weapons.ts`):
1. `assault_rifle` — **M416 VANGUARD** (Assault Rifle, 1.90s reload)
2. `heavy_assault_rifle` — **ODEN-127** (Heavy Assault Rifle, 2.15s reload)
3. `burst_rifle` — **M16A4** (Burst Assault Rifle, 1.85s reload)
4. `precision_rifle` — **ACR-6.8** (Precision Rifle, 1.80s reload)
5. `heavy_rifle` — **FAL-PARA** (Battle Rifle, 2.30s reload)
6. `smg` — **KRISS K9** (SMG, 1.55s reload)
7. `mp40_smg` — **MP40** (Open-Bolt SMG, 1.60s reload)
8. `lightweight_smg` — **MP7A1** (PDW SMG, 1.35s reload)
9. `suppressed_smg` — **MP5-SD** (Suppressed Roller-Delayed SMG, 1.48s reload)
10. `high_cap_smg` — **PP-90M1** (High-Capacity Drum SMG, 1.85s reload)

---

## 8. Ten Individual 5-Stage Reload Choreographies (`src/world/weaponReloadProfiles.ts`)

Every weapon in the canonical first ten implements 5 smooth Hermite-blended stages scaled strictly to its authoritative `reloadDurationSec`:
- **Stage A:** Initiation / Weapon Cant (or Pre-Lock Bolt on MP5-SD)
- **Stage B:** Magazine Release & Extraction
- **Stage C:** Fresh Magazine Fetch, Insertion & Lock-In Bump
- **Stage D:** Weapon-Specific Mechanical Action
- **Stage E:** Smooth Return to Ready Stance

| # | Weapon | Reload Style | Signature Mechanical Choreography |
|---|---|---|---|
| 1 | M416 VANGUARD | `tactical_ar_swap` | Angled AR magwell tilt, clean vertical polymer drop, upward seat tap, left-thumb charging/bolt release cycle |
| 2 | ODEN-127 | `heavy_slab_mag_pull` | High-mass cant, slow deliberate heavy 12.7mm slab mag tug, weighty seat thump, long left-side charging pull |
| 3 | M16A4 | `service_rifle_paddle_slap` | Disciplined service-rifle curved-mag swap + distinct open-palm (`reload_bolt_slap`) left-receiver ping-pong paddle slap |
| 4 | ACR-6.8 | `marksman_precision_cycle` | Composed low-cant marksman reload keeping optic steady + crisp non-reciprocating side charging handle pull |
| 5 | FAL-PARA | `rock_and_lock_battle_rifle` | Authentic 7.62mm rock-and-lock extraction (mag pitches forward `+0.54 rad` to unhook, hooks & rocks rearward to lock) + heavy left handle pull |
| 6 | KRISS K9 | `vector_speed_drop` | High-tempo CQB reload following the Vector's steep forward-angled magwell (`magOffsetZ = -0.082`) + snappy side handle cycle |
| 7 | MP40 | `open_bolt_stick_mag` | Straight vertical extraction of long steel stick mag from forward mag housing + left-side open-bolt hook-and-pull |
| 8 | MP7A1 | `pdw_in_grip_swap` | Ultra-fast 1.35s PDW reload pulling compact magazine directly out of the pistol-grip magwell + crisp rear T-handle rack |
| 9 | MP5-SD | `hk_slap_roller_delayed` | **Stage A** locks forward-left HK cocking handle rearward FIRST -> **Stage B/C** swaps curved 9mm mag -> **Stage D** delivers iconic open-palm **HK SLAP** downward! |
| 10 | PP-90M1 | `heavy_drum_swap` | Wide-palm (`reload_drum_grab`) counter-clockwise twist-unlatch (`magRotZ = -0.58 rad`, `magRotY = +0.24 rad`) of 50-rd steel drum + hard left cant to cycle right-side charging handle |

---

## 9. Synchronized Reload Lifecycle Events & Audio (`AudioManager.ts` & `App.tsx`)

- `collectReloadEventsBetween(weaponId, prevProgress, curProgress)` deterministically emits lifecycle events once per threshold crossing (`RELOAD_BEGIN`, `MAGAZINE_RELEASE`, `MAGAZINE_REMOVED`, `MAGAZINE_INSERTED`, `MECHANICAL_ACTION`, `RELOAD_COMPLETE`, `RELOAD_CANCELLED`).
- `AudioManager.playReload(stage, weaponId)` extended with weapon-appropriate procedural synthesis timbres + 70ms per-stage debounce:
  - `'mag_out'`, `'mag_in'`, `'bolt'`, `'hk_slap'` (sharp palm transient + spring roller bolt slam), `'paddle_slap'` (crisp aluminum receiver ping + bolt release), `'drum_out'` (deep steel drum unlatch), `'drum_in'` (heavy drum seat thump + double latch click).
- `'start'` and `'complete'` remain owned by `WeaponSystem.startReload` and `WeaponSystem.tickReload` so zero duplicate cues ever play.

---

## 10. Interruption & Edge-Case Handling

- In `src/App.tsx`, whenever `sim.weaponState.isReloading` ends early, the active weapon switches mid-reload, the player holsters, or the player is eliminated, the previous weapon rig immediately restores `magazineMesh.position/rotation/visible`, `boltOrPumpMesh.position/rotation`, and `leftHandGroup.position` to exact rest poses and resets `prevReloadProg = -1`.
- Zero ammo is ever modified client-side; reload duration and ammo replenishment remain 100% controlled by `WeaponSystem` and server authority.

---

## 11. Factory & Ultra Legendary Skin Compatibility

- All 10 weapon grip sockets and reload paths are attached to the underlying weapon rig hierarchy (`MAGAZINE`, `BOLT_HANDLE`, `Socket_*`) before skin overlays apply, ensuring seamless compatibility across Factory and Ultra Legendary skins (verified live on M416 *Sovereign Plasma Core* and KRISS K9 *Cryo-Frostbite Zero*).

---

## 12. First-Person Animation Blending (`firstPersonAnimController.ts`)

- `computeCategoryReloadChoreography()` now delegates directly to `evaluateWeaponReloadFrame()` (via a module-scoped zero-GC scratch `EvaluatedReloadFrame`) whenever `isCanonicalFirstTenWeapon(weaponId)` is true, feeding exact `vmRollZ`, `vmPitchX`, `vmYawY`, `vmDropY`, `vmShiftX`, `leftHandRollZ`, and `leftHandPitchX` into `stepFirstPersonAnimController()`.
- All viewmodel reload offsets evaluate strictly to `0` at `progress = 0` and `progress = 1` for pop-free return to ready/idle/ADS/sprint.

---

## 13. Preservation of Original Camera, Crosshair & Weapon Balance

- Zero modifications to 1P camera FOV, eye height, ADS sight alignment (`computeAdsContainerPosition`), hitboxes, recoil math, damage values, rate of fire, magazine sizes, or `reloadDurationSec`.

---

## 14. Mobile Performance & Zero-Allocation Render-Loop Discipline

- `fpReloadEval = createEvaluatedReloadFrame()` is allocated once outside `tick()` in `src/App.tsx`.
- `_scratchReloadEval` and `_scratchZeroVec` are module-scoped in `src/world/firstPersonAnimController.ts`.
- All beveled armor plate geometries are shared constants created once at module initialization and instanced across arms.

---

## 15. Mobile Gyroscope Permission & LAN HTTP Root Cause & Repair

- **Root Cause:** Opening the dev server on a phone via LAN HTTP (e.g., `http://192.168.68.107:3000`) runs inside a **non-secure browser context (`window.isSecureContext === false`)**. Both Android Chrome and iOS Safari intentionally block `DeviceMotionEvent`, `DeviceOrientationEvent`, and `requestPermission()` on non-HTTPS LAN origins. Additionally, `GyroEngine.requestPhoneMotionPermission()` previously called `this.attach()` before calling `requestPermission()`, and `ControllerSettingsPanel.tsx` showed `GYRO ENABLED` unconditionally.
- **Fixes Applied (`src/input/GyroEngine.ts` & `src/ui/ControllerSettingsPanel.tsx`):**
  1. Added pure `evaluateGyroSecureContext(isSecureContext, protocol, hostname)` helper and `'insecure_context'` permission state.
  2. `requestPhoneMotionPermission()` now checks `isSecureContext` FIRST (returning an explicit diagnostic message on LAN HTTP) and invokes `dm.requestPermission()` / `dor.requestPermission()` synchronously as the first statement inside the user-gesture handler before calling `this.attach()`.
  3. Replaced misleading `GYRO ENABLED` toggle text with honest runtime-backed badges: `GYRO OFF`, `GYRO ACTIVE (LIVE)`, `HTTPS REQUIRED · HTTP BLOCKED`, or `GYRO CONFIGURED · NO SIGNAL`, plus an explicit LAN HTTP warning callout in the Phone Gyro card.

---

## 16. Safe Optional Local LAN HTTPS Dev Setup (For Mobile Gyro Testing)

To test real mobile gyroscope sensors on a phone connected to your PC's local Wi-Fi:
1. **Option A — mkcert + Local HTTPS Reverse Proxy (Recommended, zero app code changes):**
   - Install `mkcert` (`mkcert -install`) and generate a LAN cert for your PC's local IP:  
     `mkcert 192.168.68.107 localhost 127.0.0.1`
   - Run a lightweight TLS proxy (e.g. Caddy: `caddy reverse-proxy --from https://192.168.68.107:3443 --to http://localhost:3000` or `local-ssl-proxy --source 3443 --target 3000 --cert 192.168.68.107+2.pem --key 192.168.68.107+2-key.pem`).
   - Open `https://192.168.68.107:3443` on your phone, trust the dev CA once, and tap **ENABLE PHONE GYRO PERMISSION**.
2. **Option B — Android USB Port Forwarding (`localhost` is a Secure Context!):**
   - Connect your Android phone via USB with USB Debugging enabled and run:  
     `adb reverse tcp:3000 tcp:3000`
   - Open `http://localhost:3000` directly in Android Chrome—`localhost` is automatically treated as a Secure Context (`window.isSecureContext === true`) so mobile gyro works immediately with zero certificates!

---

## 17. Complete 17-Column Canonical First-Ten Weapons Verification Matrix

| # | Weapon ID | Display Name | Category | Reload (s) | Right Grip Socket `[x,y,z]` | Left Support Socket `[x,y,z]` | Support Grip Style | Reload Style | Stage A End | Stage B End | Stage C End | Stage D End | Mag Hand Pose | Stage D Hand Pose | Signature Audio Cue | Status |
|---|---|---|---|---:|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| 1 | `assault_rifle` | M416 VANGUARD | Assault Rifle | 1.90 | `[0.012,-0.050,0.098]` | `[-0.026,-0.004,-0.248]` | `c_clamp_handguard` | `tactical_ar_swap` | 0.14 | 0.42 | 0.72 | 0.89 | `reload_mag_grab` | `reload_bolt_rack` | `bolt` | PASS |
| 2 | `heavy_assault_rifle` | ODEN-127 | Heavy AR | 2.15 | `[0.011,-0.056,0.082]` | `[-0.024,-0.050,-0.282]` | `vertical_foregrip` | `heavy_slab_mag_pull` | 0.16 | 0.44 | 0.74 | 0.90 | `reload_mag_grab` | `reload_bolt_rack` | `bolt` | PASS |
| 3 | `burst_rifle` | M16A4 | Burst Rifle | 1.85 | `[0.011,-0.052,0.082]` | `[-0.026,-0.012,-0.282]` | `angled_foregrip` | `service_rifle_paddle_slap` | 0.13 | 0.41 | 0.71 | 0.88 | `reload_mag_grab` | `reload_bolt_slap` | `paddle_slap` | PASS |
| 4 | `precision_rifle` | ACR-6.8 | Precision Rifle | 1.80 | `[0.011,-0.055,0.092]` | `[-0.025,-0.010,-0.318]` | `angled_foregrip` | `marksman_precision_cycle` | 0.14 | 0.41 | 0.71 | 0.89 | `reload_mag_grab` | `reload_bolt_rack` | `bolt` | PASS |
| 5 | `heavy_rifle` | FAL-PARA | Battle Rifle | 2.30 | `[0.011,-0.052,0.102]` | `[-0.028,-0.010,-0.295]` | `c_clamp_handguard` | `rock_and_lock_battle_rifle` | 0.15 | 0.43 | 0.73 | 0.90 | `reload_mag_grab` | `reload_bolt_rack` | `bolt` | PASS |
| 6 | `smg` | KRISS K9 | SMG | 1.55 | `[0.013,-0.056,0.086]` | `[-0.024,-0.012,-0.195]` | `c_clamp_handguard` | `vector_speed_drop` | 0.12 | 0.39 | 0.69 | 0.88 | `reload_mag_grab` | `reload_bolt_rack` | `bolt` | PASS |
| 7 | `mp40_smg` | MP40 | SMG | 1.60 | `[0.011,-0.046,0.102]` | `[-0.025,-0.036,-0.142]` | `vertical_foregrip` | `open_bolt_stick_mag` | 0.13 | 0.41 | 0.70 | 0.89 | `reload_mag_grab` | `reload_bolt_rack` | `bolt` | PASS |
| 8 | `lightweight_smg` | MP7A1 | PDW SMG | 1.35 | `[0.010,-0.050,0.014]` | `[-0.022,-0.050,-0.084]` | `vertical_foregrip` | `pdw_in_grip_swap` | 0.12 | 0.39 | 0.68 | 0.87 | `reload_mag_grab` | `reload_bolt_rack` | `bolt` | PASS |
| 9 | `suppressed_smg` | MP5-SD | Suppressed SMG | 1.48 | `[0.011,-0.050,0.062]` | `[-0.025,-0.008,-0.185]` | `angled_foregrip` | `hk_slap_roller_delayed` | 0.18 | 0.43 | 0.71 | 0.89 | `reload_mag_grab` | `reload_bolt_slap` | `hk_slap` | PASS |
| 10 | `high_cap_smg` | PP-90M1 | Drum SMG | 1.85 | `[0.011,-0.048,0.062]` | `[-0.024,-0.052,-0.165]` | `vertical_foregrip` | `heavy_drum_swap` | 0.16 | 0.45 | 0.74 | 0.90 | `reload_drum_grab` | `reload_bolt_rack` | `drum_out` / `drum_in` / `bolt` | PASS |

---

## 18. Live Browser Visual Inspection Findings (Rounds 1 & 2)

- **Round 1 Findings (`1280×720` Training Range):**
  - Left forearm kintsugi carapace, cyan emitter, and handguard contact matched the attached reference closely.
  - **Defect Found:** Finger gold armor plates were overly thick (`8.2mm`) and offset too far dorsally (`12mm`), appearing slightly detached/bulky on the right hand, and KRISS K9's right palm sat ~8mm too high on the pistol grip.
- **Round 2 Verification After Fixes:**
  - Slimmed beveled finger armor scales (`3.4–4.8mm`), seated them flush (`6.4–8.5mm` dorsal offset), refined satin gold PBR roughness (`0.30`), and tucked M416 + KRISS K9 right-hand grips deeply onto their pistol grip tangs.
  - Confirmed zero floating plates, crisp matte-black + satin-gold contrast matching the reference image, clean hand-weapon contact on both M416 and KRISS K9 Ultra Legendary skins, and zero console errors.

---

## 19. Automated Unit Test Verification

Executed `npx --yes tsx --test src/tests/first_person_hands_and_reloads.test.ts src/world/__tests__/firstPersonAnimController.test.ts`:
- **12 / 12 tests passed (0 failed)** covering:
  - Exact canonical 10-weapon order match against `ALL_WEAPONS_LIST.slice(0, 10)`.
  - Model-calibrated off-center grip sockets, 6 canonical named socket nodes, and accurate support grip styles across all 10 weapons.
  - Independent right-index trigger finger articulation (`trigger_ready` vs `firing`), finite 2-bone IK across all standard & reload hand poses, and Vanguard vs Kuro-Oni operator hand armor switching.
  - 10 unique reload choreography styles, 5 distinct stages, distinct kinematic signatures (MP5-SD Stage A bolt pre-lock + Stage D HK slap, PP-90M1 wide drum twist, FAL-PARA rock-and-lock pitch, M16A4 paddle slap).
  - Deterministic single-shot reload lifecycle event emission and clean cancellation/interruption restoration.
  - Mobile gyro secure-context guard flagging LAN HTTP (`http://192.168.68.107`) honestly while allowing HTTPS & `localhost`.

---

## 20. Remaining Future Work

- Extend individual 5-stage named reload profiles from the first 10 canonical weapons to the remaining 82 catalogue weapons (shotguns, bolt-action snipers, bullpups, LMGs, and exotic launchers currently continue using their existing category/family reload branches).
- Hardware verification on a physical Android/iOS handset over HTTPS or `adb reverse` to capture real-world IMU telemetry and fine-tune per-device gyro noise floor defaults.
