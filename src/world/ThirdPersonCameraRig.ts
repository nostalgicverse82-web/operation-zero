import * as THREE from 'three';
import { getMapById } from '../../shared/mapData';
import { raycastWorld } from '../../shared/physics';

export interface ThirdPersonCameraState {
  initialized: boolean;
  focusPos: THREE.Vector3;
  cameraPos: THREE.Vector3;
  lookAtPos: THREE.Vector3;
  currentDistance: number;
  currentShoulderX: number;
  currentPivotHeight: number;
  landingDipY: number;
  landingDipVel: number;
  turnLagYawOffset: number;
  prevYaw: number;
  wasGrounded: boolean;
  prevVelY: number;
  fovOffsetDeg: number;
}

export interface ThirdPersonCameraUpdateInput {
  dt: number;
  /** World foot/root position of the local player (x, y=feetHeight, z) */
  playerPos: THREE.Vector3;
  /** Player vertical velocity (m/s) */
  velocityY: number;
  /** Player horizontal speed (m/s) */
  horizSpeed: number;
  /** Aim yaw in radians */
  yaw: number;
  /** Aim pitch in radians */
  pitch: number;
  /** Current eye height relative to feet (e.g., 1.6m standing, 1.05m crouched, 0.78m sliding) */
  eyeHeight: number;
  isGrounded: boolean;
  isSprinting: boolean;
  isAds: boolean;
  isSliding: boolean;
  mapId?: string;
  /** Character full standing height in meters (e.g. 1.92m Vanguard, 2.12m Kuro-Oni with kabuto horns/banners) */
  characterHeight?: number;
  /** Character horizontal bounding radius in meters (e.g. 0.48m Vanguard, 0.56m Kuro-Oni) */
  characterRadius?: number;
  /** Base vertical field of view in degrees */
  baseFov?: number;
}

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _forwardHoriz = new THREE.Vector3();

function normalizeAngleDelta(delta: number): number {
  let d = delta % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function getOperatorBoundingMetrics(characterSkinId?: string): {
  height: number;
  radius: number;
} {
  if (characterSkinId === 'char_kuro_oni_omega') {
    // Accounts for towering golden kuwagata kabuto horns, twin sashimono back banners, and wide sode pauldrons
    return { height: 2.12, radius: 0.56 };
  }
  if (characterSkinId === 'char_cyber_ronin_99') {
    // Accounts for sculpted silver crescent Maedate crest & flared 3-tier Sode pauldrons
    return { height: 2.04, radius: 0.52 };
  }
  if (characterSkinId === 'char_foundry_hazard') {
    // Accounts for heavy layered industrial pauldrons and collar gorget
    return { height: 1.96, radius: 0.50 };
  }
  return { height: 1.92, radius: 0.48 };
}

export function createInitialThirdPersonCameraState(): ThirdPersonCameraState {
  return {
    initialized: false,
    focusPos: new THREE.Vector3(0, 0.92, 0),
    cameraPos: new THREE.Vector3(0, 1.25, 2.45),
    lookAtPos: new THREE.Vector3(0, 0.92, -10),
    currentDistance: 2.42,
    currentShoulderX: 0.16,
    currentPivotHeight: 0.90,
    landingDipY: 0,
    landingDipVel: 0,
    turnLagYawOffset: 0,
    prevYaw: 0,
    wasGrounded: true,
    prevVelY: 0,
    fovOffsetDeg: 0,
  };
}

/**
 * Frame-rate-independent Third-Person Full-Body Follow Camera Rig for OPERATION ZERO.
 * Computes follow distance from the operator's bounding dimensions and vertical FOV so the
 * complete character (helmet, shoulders, torso, arms, legs, and boots) occupies ~56-62%
 * of the viewport height with clear space above the helmet and below the boots (above the bottom HUD).
 */
export const ThirdPersonCameraRig = {
  update(
    camera: THREE.PerspectiveCamera,
    state: ThirdPersonCameraState,
    input: ThirdPersonCameraUpdateInput
  ): void {
    const dt = Math.min(0.1, Math.max(0.0005, input.dt));
    const charHeight = THREE.MathUtils.clamp(input.characterHeight ?? 1.92, 1.80, 2.30);
    const charRadius = THREE.MathUtils.clamp(input.characterRadius ?? 0.48, 0.38, 0.75);
    const baseFovDeg = THREE.MathUtils.clamp(input.baseFov ?? camera.fov ?? 75, 50, 110);

    // 1. Detect touchdown landing impulse for subtle vertical camera settle
    if (input.isGrounded && !state.wasGrounded && state.prevVelY < -1.8) {
      const impactMag = THREE.MathUtils.clamp(Math.abs(state.prevVelY) / 9.5, 0.15, 1.0);
      state.landingDipVel = -impactMag * 0.52;
    }
    state.wasGrounded = input.isGrounded;
    state.prevVelY = input.velocityY;

    // Spring-damper integration for subtle landing dip (clamped to <= 0.055m)
    const dipStiffness = 58.0;
    const dipDamping = 15.0;
    const dipAccel = -dipStiffness * state.landingDipY - dipDamping * state.landingDipVel;
    state.landingDipVel += dipAccel * dt;
    state.landingDipY = THREE.MathUtils.clamp(
      state.landingDipY + state.landingDipVel * dt,
      -0.055,
      0.02
    );

    // 2. Smooth angular turn lag so rapid mouse/touch turns feel weighted & cinematic
    const yawDelta = state.initialized ? normalizeAngleDelta(input.yaw - state.prevYaw) : 0;
    state.prevYaw = input.yaw;
    const yawRate = yawDelta / dt;
    const targetTurnLag = THREE.MathUtils.clamp(-yawRate * 0.01, -0.055, 0.055);
    state.turnLagYawOffset = THREE.MathUtils.damp(
      state.turnLagYawOffset,
      targetTurnLag,
      14.0,
      dt
    );

    // 3. Calculate full-body follow distance from character bounding height and vertical FOV
    // Target ~58% of viewport height in normal stance (~54% sprinting, ~64% in 3P ADS)
    // so both helmet/horns at the top and tactical boots at the bottom remain 100% visible.
    const halfFovTan = Math.tan(THREE.MathUtils.degToRad(baseFovDeg * 0.5));
    const targetHeightFraction = input.isAds
      ? 0.64
      : input.isSliding
      ? 0.52
      : input.isSprinting && input.horizSpeed > 5.5
      ? 0.54
      : 0.58;
    const computedDist =
      charHeight / (2.0 * targetHeightFraction * Math.max(0.45, halfFovTan)) +
      (input.isSliding ? 0.24 : 0);
    const minSafeDist = Math.max(1.55, charRadius * 3.1);
    const baseDist = THREE.MathUtils.clamp(computedDist, minSafeDist, 4.05);

    // Keep horizontal offset subtle so the operator stays naturally in the center area of the view
    const targetShoulderX = input.isAds ? 0.24 : input.isSliding ? 0.14 : input.isSprinting ? 0.12 : 0.16;

    // Mid-body optical pivot height (46% of standing height scaled by stance eye ratio).
    // During a low combat slide, clamp pivot >= 0.56m so the full sliding body (head, torso,
    // extended lead leg, tucked trail leg & boots) stays cleanly framed above the floor & bottom HUD.
    const stanceRatio = THREE.MathUtils.clamp(input.eyeHeight / 1.6, 0.52, 1.05);
    const rawPivotHeight = charHeight * 0.46 * stanceRatio;
    const targetPivotHeight = input.isSliding ? Math.max(0.58, rawPivotHeight) : rawPivotHeight;

    // Subtle FOV breathing (+2.0 deg max during sprint/slide) instead of fish-eye distortion
    const targetFovOffset =
      (input.isSliding || (input.isSprinting && input.horizSpeed > 5.8)) && !input.isAds ? 2.0 : 0;

    if (!state.initialized) {
      state.currentDistance = baseDist;
      state.currentShoulderX = targetShoulderX;
      state.currentPivotHeight = targetPivotHeight;
      state.fovOffsetDeg = targetFovOffset;
      state.focusPos.set(
        input.playerPos.x,
        input.playerPos.y + targetPivotHeight,
        input.playerPos.z
      );
      state.initialized = true;
    } else {
      state.currentDistance = THREE.MathUtils.damp(state.currentDistance, baseDist, 10.5, dt);
      state.currentShoulderX = THREE.MathUtils.damp(
        state.currentShoulderX,
        targetShoulderX,
        12.0,
        dt
      );
      state.currentPivotHeight = THREE.MathUtils.damp(
        state.currentPivotHeight,
        targetPivotHeight,
        12.0,
        dt
      );
      state.fovOffsetDeg = THREE.MathUtils.damp(state.fovOffsetDeg, targetFovOffset, 8.5, dt);

      // Horizontal tracking is responsive (lambda=22), whereas vertical tracking during jumps
      // is damped (lambda=7.0 airborne, 15.0 grounded) so jumping keeps the arena floor in view.
      const horizLambda = 22.0;
      const vertLambda = input.isGrounded ? 15.0 : 7.0;

      state.focusPos.x = THREE.MathUtils.damp(state.focusPos.x, input.playerPos.x, horizLambda, dt);
      state.focusPos.z = THREE.MathUtils.damp(state.focusPos.z, input.playerPos.z, horizLambda, dt);

      const desiredFocusY = input.playerPos.y + state.currentPivotHeight + state.landingDipY;
      state.focusPos.y = THREE.MathUtils.damp(state.focusPos.y, desiredFocusY, vertLambda, dt);
      state.focusPos.y = THREE.MathUtils.clamp(
        state.focusPos.y,
        desiredFocusY - 0.45,
        desiredFocusY + 0.38
      );
    }

    // 4. Compute camera boom around the character's mid-body focus pivot
    const effectiveYaw = input.yaw + state.turnLagYawOffset * 0.3;
    // Clamp 3P orbit pitch so the camera never dips underground or flips over the helmet
    const clampedPitch = THREE.MathUtils.clamp(input.pitch, -0.72, 0.68);
    // Slight natural downward elevation angle (0.11 rad ~ 6.3 deg) so camera sits slightly above the mid-body pivot
    const orbitPitch = clampedPitch - 0.11;

    const sinYaw = Math.sin(effectiveYaw);
    const cosYaw = Math.cos(effectiveYaw);
    const cosOrbitPitch = Math.cos(orbitPitch);
    const sinOrbitPitch = Math.sin(orbitPitch);

    // Horizontal forward & right basis vectors
    _forwardHoriz.set(-sinYaw, 0, -cosYaw).normalize();
    _rightVec.set(cosYaw, 0, -sinYaw).normalize();

    // Boom origin at the character's mid-body focus point + subtle shoulder offset
    _rayOrigin
      .copy(state.focusPos)
      .addScaledVector(_rightVec, state.currentShoulderX);

    // Unobstructed camera position behind and slightly above the operator
    _desiredCamPos.set(
      _rayOrigin.x + sinYaw * cosOrbitPitch * state.currentDistance,
      _rayOrigin.y - sinOrbitPitch * state.currentDistance,
      _rayOrigin.z + cosYaw * cosOrbitPitch * state.currentDistance
    );

    // Prevent camera from dipping below arena floor (y >= 0.32m)
    if (_desiredCamPos.y < 0.32) {
      _desiredCamPos.y = 0.32;
    }

    // 5. Arena wall-collision pull-in so the third-person camera never clips through walls
    // while strictly respecting minSafeDist so it never enters the character's helmet/shoulders/back
    let safeDistance = state.currentDistance;
    if (input.mapId) {
      const mapDef = getMapById(input.mapId);
      if (mapDef) {
        _rayDir.copy(_desiredCamPos).sub(_rayOrigin);
        const rayLen = _rayDir.length();
        if (rayLen > 0.05) {
          _rayDir.divideScalar(rayLen);
          const hit = raycastWorld(
            { x: _rayOrigin.x, y: _rayOrigin.y, z: _rayOrigin.z },
            { x: _rayDir.x, y: _rayDir.y, z: _rayDir.z },
            rayLen + 0.22,
            mapDef
          );
          if (hit !== null && hit.distance < rayLen + 0.18) {
            safeDistance = Math.max(minSafeDist, hit.distance - 0.2);
            _desiredCamPos.copy(_rayOrigin).addScaledVector(_rayDir, safeDistance);
            if (_desiredCamPos.y < 0.32) {
              _desiredCamPos.y = 0.32;
            }
          }
        }
      }
    }

    state.cameraPos.copy(_desiredCamPos);

    // 6. Look directly through the character's mid-body focus plane along the aim line
    // so the operator's full silhouette stays centered at ~46% screen Y (boots at ~75%, helmet at ~18%)
    const trueSinYaw = Math.sin(input.yaw);
    const trueCosYaw = Math.cos(input.yaw);
    const lookSinPitch = Math.sin(orbitPitch);
    const lookCosPitch = Math.cos(orbitPitch);
    const lookAheadDist = 24.0;

    _desiredLookAt.set(
      _rayOrigin.x - trueSinYaw * lookCosPitch * lookAheadDist,
      _rayOrigin.y + lookSinPitch * lookAheadDist,
      _rayOrigin.z - trueCosYaw * lookCosPitch * lookAheadDist
    );

    state.lookAtPos.copy(_desiredLookAt);

    camera.position.copy(state.cameraPos);
    camera.lookAt(state.lookAtPos);
  },
};
