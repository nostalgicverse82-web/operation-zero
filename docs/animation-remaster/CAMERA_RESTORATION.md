# OPERATION ZERO — Camera Restoration & Full-Body Third-Person Framing Checkpoint

## 1. Root Cause Analysis of the Zoom / Clipping Issue

### Primary Defect: First-Person (`1p`) Character Rig Visibility Override
- **Symptom**: While in the default First-Person camera mode (with the HUD indicator displaying `CAM: 1P OPTIC [V]`), the operator's helmet, neck collar, and shoulder pauldrons occupied almost the entire screen and clipped directly into the camera.
- **Root Cause**:
  1. At the start of the active gameplay tick in `src/App.tsx` (line 1996), `localPlayerRig.root.visible` was set to `sim.alive && isThirdPerson` (`false` in `1p` mode).
  2. Later in the same frame (line 3104, before `renderer.render(scene, camera)`), `CharacterAnimator.updateActorAnimation(localPlayerRig, localPlayerAnim, ...)` was called to keep locomotion state warm.
  3. Inside `CharacterAnimator.updateActorAnimation` (`src/world/CharacterAnimator.ts`, line 662), the animator unconditionally executed `rig.root.visible = true` whenever `state !== 'DEATH' && state !== 'DEAD'`.
  4. Because `renderer.render(scene, camera)` executed after `CharacterAnimator.updateActorAnimation`, `localPlayerRig.root.visible` was forced to `true` on every frame in First-Person (`1p`) mode. With the 1P camera positioned at eye level (`y = 1.62m`) and the 3D character torso/helmet leaning slightly forward at the same world `(x, z)` coordinates, the 1P camera rendered from directly inside/behind the operator's helmet and shoulders.

### Secondary Defect: Third-Person (`3p`) Vertical Pivot & Distance Framing
- In `src/world/ThirdPersonCameraRig.ts`, the camera boom pivot was previously placed near neck/helmet height (`y = 1.44m + 0.12m = 1.56m`) looking horizontally (`y = 1.54m` at `45m`), which placed the top of the helmet near the vertical midpoint of the screen (`46%` from top) and pushed the operator's boots down to `94%` of the viewport height (behind the bottom-center `MOVEMENT METER` HUD panel).
- In addition, `baseDist` used fixed constants (`2.52m` normal, `1.48m` ADS) rather than computing follow distance from the operator's full standing height (`1.92m` for Vanguard Mk-IX Aegis, `2.12m` for Kuro-Oni Mk-X Shogun) and the active vertical FOV.

---

## 2. Previous Working First-Person Camera Values (Restored 1:1)

| Parameter | Restored Original Value |
| :--- | :--- |
| **Default Camera Mode** | `'1p'` (First-Person on startup, Training Range entry, Multiplayer entry, and respawn) |
| **Standing Eye Height** | `getStanceEyeHeight(StanceState.STANDING)` (`1.62m`) |
| **Crouching Eye Height** | `getStanceEyeHeight(StanceState.CROUCHING)` (`1.05m`) |
| **Sliding Eye Height** | `getStanceEyeHeight(StanceState.SLIDING)` (`0.78m`) |
| **Eye Vertical Smoothing** | `eyeDamp = 1 - Math.exp(-20 * dt)` |
| **Camera Rotation Order** | `'YXZ'` |
| **Camera Yaw (`rotation.y`)** | `sim.kinematic.yaw + sim.recoilYawOffset + shakeYaw` |
| **Camera Pitch (`rotation.x`)** | `sim.kinematic.pitch + sim.recoilPitchOffset + shakePitch` |
| **Camera Roll (`rotation.z`)** | `THREE.MathUtils.damp(camera.rotation.z, slideRoll, 12, dt)` (`slideRoll = -0.045` when sliding, `0` otherwise) |
| **Default Base FOV** | `cfg.fov` (`75°` default) |
| **ADS FOV** | `adsTargetFov` (`activeWeapon.adsFov` or scoped zoom formula `Math.max(10, Math.min(45, Math.round(cfg.fov / (zMult * 0.65))))`, damped at `lambda = 16`) |
| **1P Viewmodel Base Transform** | `position = (0.23, -0.155, -0.44)`, `rotation = (0, 0.045, 0)`, `scale = 0.72..0.76` (per-weapon rig scale) |

---

## 3. Restored First-Person Implementation (`src/App.tsx`)

1. **Strict `localPlayerRig` Hidden Guard in `1p` Mode**:
   - Immediately after `CharacterAnimator.updateActorAnimation(localPlayerRig, ...)` and again immediately before `renderer.render(scene, camera)`, `localPlayerRig.root.visible` is strictly enforced to:
     ```ts
     const showLocalThirdPersonRig =
       shellStateRef.current === 'playing' &&
       !liveArmoryOpenRef.current &&
       sim.alive &&
       cameraPerspectiveRef.current === '3p';
     localPlayerRig.root.visible = showLocalThirdPersonRig;
     ```
   - `viewmodelContainer.visible` is strictly `sim.alive && !showLocalThirdPersonRig`.
2. **Zero First-Person Camera Modification**:
   - Removed `turnBankRoll` from 1P `camera.rotation.z` so first-person camera rotation is 100% identical to the original working implementation.
   - When toggling from `3p` back to `1p`, `tpCameraState.initialized` is reset to `false` and `camera.position` / `camera.rotation.z` snap cleanly to the exact 1P eye position and roll on the same frame.

---

## 4. Third-Person Camera Positioning & Full-Body Framing (`src/world/ThirdPersonCameraRig.ts`)

1. **Operator Bounding Metrics (`getOperatorBoundingMetrics`)**:
   - **Vanguard Mk-IX Aegis (`char_vanguard_default`)**: `height = 1.92m`, `radius = 0.48m`.
   - **Kuro-Oni Mk-X Shogun (`char_kuro_oni_omega`)**: `height = 2.12m`, `radius = 0.56m` (accounting for golden kuwagata kabuto horns, twin sashimono back war banners, and layered o-yoroi sode pauldrons).
2. **FOV & Bounding-Box Follow Distance Calculation**:
   - Given vertical field of view $\text{FOV}_y$ and target viewport height fraction $\eta$ (`0.58` normal, `0.54` sprint, `0.64` 3P ADS):
     $$D = \frac{H_{\text{char}}}{2 \cdot \eta \cdot \tan(\text{FOV}_y / 2)}$$
   - Automatically spaces the camera further back for taller/wider operators (`Kuro-Oni` `~2.38m` vs `Vanguard` `~2.16m` at `75°` FOV) so the entire character occupies `~56–62%` of the viewport height.
3. **Mid-Body Optical Pivot Alignment**:
   - Places the camera focus pivot at `0.46 * charHeight * stanceRatio` (`~0.88m` for Vanguard, `~0.98m` for Kuro-Oni) with a subtle `6.3°` (`0.11 rad`) over-shoulder elevation and `0.16m` lateral offset.
   - Projects the top of the helmet to `~18–22%` from the top of the screen and the bottom of the boots to `~75–77%` from the top of the screen — completely above the bottom-center `MOVEMENT METER` HUD panel (`86–97%`).

---

## 5. Camera Collision Implementation

- Casts a world ray from the character's mid-body focus pivot (`_rayOrigin`) to the desired third-person camera position (`_desiredCamPos`) against the active arena's static colliders via `raycastWorld(..., getMapById(input.mapId))`.
- When an obstacle or wall is detected between the operator and the camera, pulls the camera inward smoothly (`hit.distance - 0.20m`) while enforcing a hard minimum safe distance (`minSafeDist = Math.max(1.55, charRadius * 3.1)`) so the camera never enters the operator's helmet, shoulders, back armor, or weapon attachments.
- Prevents the camera from ever dipping below the arena floor (`y >= 0.32m`).

---

## 6. Camera Mode Toggle & HUD Indicator

- **Default Startup & Match Entry**: Always starts in Original First-Person (`1p`).
- **Keybind**: Pressing `V` (when not cycling a sniper scope in ADS) or `F5` or clicking the HUD pill toggles seamlessly between:
  - `CAM: 1P FIRST-PERSON [V]` (`cameraPerspective === '1p'`)
  - `CAM: 3P THIRD-PERSON [V]` (`cameraPerspective === '3p'`)
- **HUD Indicator Placement**: Positioned cleanly below the top-left circular radar mini-map (`fixed top-[6.5rem] sm:top-[7.5rem] left-2 sm:left-4 z-30`) so it never overlaps top-right utility buttons, FPS/RTT telemetry, or the kill feed on desktop or mobile.

---

## 7. Verification Summary (Desktop & Mobile)

- **Automated Unit Tests**: `39 / 39` passing across `src/world/__tests__/locomotion.test.ts`, `src/world/__tests__/operatorSuits.test.ts`, and `src/tests/gameplay.test.ts`.
- **Desktop Live Browser Verification**:
  - Verified default startup in Training Range (`cameraPerspective: "1p"`, `localPlayerRigVisible: false`, `viewmodelVisible: true`).
  - Verified `[V]` toggle to Third-Person (`cameraPerspective: "3p"`, `localPlayerRigVisible: true`, `viewmodelVisible: false`) with full helmet-to-boots visibility for both **Vanguard Mk-IX Aegis** and **Kuro-Oni Mk-X Shogun**.
  - Verified locomotion states (`IDLE`, `WALK_FWD`, `RUN_BACK`, `SPRINT`, `SLIDE`, `JUMP`) and wall collision pull-in.
  - Verified `[V]` toggle back to First-Person restores the exact original 1P camera position, rotation, and weapon viewmodel alignment.
- **Mobile Landscape Verification**:
  - Verified responsive mobile landscape viewport (`667x375`) with touch controls, unobstructed 1P viewmodel, full-body 3P framing, and accessible camera toggle button.
- **Remaining Issues**: None.
