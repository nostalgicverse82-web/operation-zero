# OPERATION ZERO — ANIMATION REMASTER SESSION 01: SHARED LOCOMOTION & THIRD-PERSON CAMERA FOUNDATION

## 1. Executive Summary & Preserved Operators
Both completed Mythic Ultra Legendary operators are 100% preserved and verified on the unified 53-bone skeletal architecture:
1. **Vanguard Mk-IX Aegis (`char_vanguard_default`)** — Elite Cobalt-Titanium Special Forces Operator (`chassisType: 'vanguard'`).
2. **Kuro-Oni Mk-X Shogun (`char_kuro_oni_omega`)** — Obsidian & Imperial Crimson Cyber-Samurai Shogun (`chassisType: 'kuro_oni'`).

## 2. Shared Skeleton & Rig Compatibility Audit
- **Shared 53-Bone Hierarchy (`vanguardSkeleton`, `VANGUARD_BONE_WORLD_REST`)**:
  - **Root / Pelvis / Spine Chain**: `hipsBone` (0) -> `spineBone` (1) -> `spine1Bone` (2) -> `spine2Bone` (3) -> `neckBone` (4) -> `headGroup` (5).
  - **Upper Limb & 30-Bone Articulated Phalanx Hands**: `leftClavicleBone` (6) -> `leftArm` (7) -> `leftForearm` (8) -> `leftWrist` (9) + 15 left finger phalanx bones (`thumb`, `index`, `middle`, `ring`, `pinky` × 3); `rightClavicleBone` (23) -> `rightArm` (24) -> `rightForearm` (25) -> `rightWrist` (26) + 15 right finger phalanx bones.
  - **Lower Limb Chain**: `leftLeg` (41) -> `leftLowerLeg` (42) -> `leftFoot` (43) -> `leftToeBone` (44); `rightLeg` (45) -> `rightLowerLeg` (46) -> `rightFoot` (47) -> `rightToeBone` (48).
- **Character Posture Profiles (`CHARACTER_POSTURE_PROFILES` in `src/world/CharacterAnimator.ts`)**:
  - Separates character identity from core locomotion logic without duplicating animation code:
    - **Vanguard Mk-IX Aegis (`vanguard`)**: Grounded special-forces posture (`baseTorsoPitch: 0.032`, `sprintLeanMultiplier: 1.0`, `shoulderRollScale: 0.94`, `pelvisBobScale: 0.96`, `turnBankMultiplier: 1.0`, `strideLengthScale: 1.0`, `hipStanceWidth: 0.052`).
    - **Kuro-Oni Mk-X Shogun (`kuro_oni`)**: Poised, agile cyber-samurai warrior posture (`baseTorsoPitch: 0.052`, `sprintLeanMultiplier: 1.16`, `shoulderRollScale: 1.08`, `pelvisBobScale: 1.05`, `turnBankMultiplier: 1.15`, `strideLengthScale: 1.05`, `hipStanceWidth: 0.064`).

## 3. Core 2D Directional Locomotion States & Blending Architecture
Implemented in `src/world/CharacterAnimator.ts`:
- **Primary States (`ActorAnimationState`)**:
  - `IDLE`, `WALK`, `RUN`, `SPRINT`, `JUMP`, `FALL`, `CROUCH`, `SLIDE`, `ADS`, `FIRE`, `RELOAD`, `SWITCH`, `INSPECT`, `DEATH`.
- **Directional & Dynamic Locomotion Sub-States (`LocomotionSubState`)**:
  - `IDLE`, `TURN_IN_PLACE`, `WALK_FWD`, `WALK_BACK`, `WALK_LEFT`, `WALK_RIGHT`, `RUN_FWD`, `RUN_BACK`, `STRAFE_LEFT`, `STRAFE_RIGHT`, `SPRINT`, `SPRINT_STOP`, `JUMP_TAKEOFF`, `AIR_RISE`, `AIR_FALL`, `LANDING_RECOVERY`, `CROUCH`, `SLIDE`.
- **2D Local Velocity Projection**:
  - Decomposes world velocity `(velocityX, velocityZ)` relative to character facing `yaw` into damped local `moveDirForward` (`-1..+1`) and `moveDirRight` (`-1..+1`).
  - **Backward Locomotion (`WALK_BACK`, `RUN_BACK`)**: Reverses gait phase progression (`gaitDirectionSign = -1`) and adjusts pelvis balance, spine pitch, and rear toe-reach extension so moving backward genuinely steps backward instead of playing a forward run while sliding backward.
  - **Lateral Strafe & Diagonal Movement (`WALK_LEFT`, `WALK_RIGHT`, `STRAFE_LEFT`, `STRAFE_RIGHT`)**: Applies alternating hip abduction/adduction roll (`leftLeg`/`rightLeg` Z rotation), pelvis twist into the travel vector, and upper-spine (`spine1`/`spine2`) counter-rotation so the chest and weapon remain aimed toward the target while the legs cross/step laterally.
  - **Stationary Turn-In-Place (`TURN_IN_PLACE`)**: When `horizSpeed < 0.35` and `|yawVelocity| > 0.45 rad/s`, advances `turnInPlacePhase` to lift alternating feet with pelvis lead.

## 4. Sprint, Turning Banking, Jump & Landing Architecture
- **Powerful Sprint & Anti-Foot-Sliding**:
  - Distance-locked stride cycle (`signedCycleDelta = (horizSpeed * dt * weightSpeedFactor) / strideLengthMeters`) scales stride length from `1.68m` (Walk) to `2.28m` (Run) to `2.66m` (Sprint) multiplied by `postureProfile.strideLengthScale`.
  - Progressive forward lean across `hipsBone` -> `spineBone` -> `spine1Bone` -> `spine2Bone` with upward `neckBone` counter-pitch so the operator's visor stays leveled toward the horizon.
  - **Sprint-to-Stop Deceleration (`SPRINT_STOP`)**: Rapid deceleration from sprint/run triggers a `0.24s` braking weight-shift recovery pose (`decelRecoveryTimer`) instead of snapping rigidly to idle.
- **Angular Velocity Turn Banking & U-Turns**:
  - Computes shortest-arc angular velocity `yawVelocity` (rad/s) and drives clamped lateral body banking (`turnBankRoll` in `[-0.14, +0.14] rad`, ~`±8°`) plus pelvis-leads-torso yaw twist during curved sprinting and sharp U-turns.
- **4-Stage Athletic Jump & Impact-Scaled Landing**:
  1. **`JUMP_TAKEOFF` (`0..0.14s`)**: Explosive ankle plantarflexion (`+0.34 rad`), knee/hip extension push-off, upward chest drive.
  2. **`AIR_RISE` (`vy > 0.25`)**: Athletic asymmetric lead-knee tuck and trailing leg extension.
  3. **`AIR_FALL` (`vy <= 0.25`)**: Smoothly interpolates (`fallFactor`) from the rise tuck into a controlled downward landing-preparation brace as vertical velocity becomes negative—never freezing a running loop in midair.
  4. **`LANDING_RECOVERY` (`0..0.28s`)**: Impact-velocity-scaled (`landingImpactSpeed`) compression wave across pelvis height (`_blendedHips.y`), spine, hips, and knees that recovers smoothly while preserving full horizontal running/steering responsiveness.

## 5. Third-Person Tactical Camera Rig (`src/world/ThirdPersonCameraRig.ts`)
- Frame-rate-independent exponential damping (`THREE.MathUtils.damp`) decoupled from oscillating pelvis/head bones.
- **Separate Horizontal & Vertical Jump Damping**: Horizontal tracking is crisp (`lambda = 22.0`), while vertical jump tracking is damped (`lambda = 6.5` airborne, `14.5` grounded) so jumping keeps the arena ground reference in view without yanking the camera upward.
- **Sprint Framing without FOV Distortion**: Subtly widens follow distance (`2.52m -> 2.86m`) with at most `+2.5°` FOV breathing rather than fish-eye FOV warping.
- **Landing Settle**: Critically damped spring-damper vertical settle (`<= 0.068m`) upon touchdown proportional to vertical impact speed.
- **Wall-Collision Pull-In**: Raycasts from the shoulder pivot to the desired camera position via `raycastWorld` so the camera never clips inside walls.
- **Live Gameplay `1P / 3P` Toggle**: Players can toggle between First-Person (`1P OPTIC`) and Third-Person (`3P TACTICAL`) at any time via `[V]`, `[F5]`, the top-right `CAM: 3P TACTICAL / 1P OPTIC` HUD button, or `?camera=3p`.

## 6. Multiplayer Compatibility
- Uses compact existing snapshot state (`position`, `velocity`, `yaw`, `pitch`, `stance`, `isSprinting`, `isAds`, `isReloading`, `weaponId`, `characterSkin`) in `src/App.tsx` without sending 53 bone transforms over the network.
- Remote actors derive `velocityX`, `velocityY`, `velocityZ`, and `yaw` every frame and feed `CharacterAnimator.updateActorAnimation`, giving all remote players and bots full 2D directional strafing, backward gait, turn banking, and 4-stage jump/landing.
