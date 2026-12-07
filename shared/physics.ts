import { type CustomMatchRules, DEFAULT_MATCH_RULES, PHYSICS_CONFIG, StanceState } from './constants.ts';
import { type ArenaMapDefinition, type StaticBoxCollider } from './mapData.ts';
import { type PlayerInputPayload } from './protocol.ts';
import { type Vec3Like } from './weapons.ts';

export interface KinematicPlayerState {
  position: Vec3Like;
  velocity: Vec3Like;
  yaw: number;
  pitch: number;
  stance: StanceState;
  isGrounded: boolean;
  isSprinting: boolean;
  isAds: boolean;
  slideTimer: number;
  slideCooldownTimer: number;
  slideDirection: Vec3Like;
  coyoteTimer: number;
  jumpBufferTimer: number;
  wasJumpHeld: boolean;
  wasSlideHeld: boolean;
}

export function createInitialKinematicState(
  spawn: { x: number; y: number; z: number; yaw: number } = { x: 0, y: 0, z: -32, yaw: 0 }
): KinematicPlayerState {
  return {
    position: { x: spawn.x, y: spawn.y, z: spawn.z },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: Math.atan2(Math.sin(spawn.yaw), Math.cos(spawn.yaw)),
    pitch: 0,
    stance: StanceState.STANDING,
    isGrounded: true,
    isSprinting: false,
    isAds: false,
    slideTimer: 0,
    slideCooldownTimer: 0,
    slideDirection: { x: 0, y: 0, z: -1 },
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    wasJumpHeld: false,
    wasSlideHeld: false,
  };
}

export function cloneKinematicState(src: KinematicPlayerState): KinematicPlayerState {
  return {
    position: { x: src.position.x, y: src.position.y, z: src.position.z },
    velocity: { x: src.velocity.x, y: src.velocity.y, z: src.velocity.z },
    yaw: src.yaw,
    pitch: src.pitch,
    stance: src.stance,
    isGrounded: src.isGrounded,
    isSprinting: src.isSprinting,
    isAds: src.isAds,
    slideTimer: src.slideTimer,
    slideCooldownTimer: src.slideCooldownTimer,
    slideDirection: {
      x: src.slideDirection.x,
      y: src.slideDirection.y,
      z: src.slideDirection.z,
    },
    coyoteTimer: src.coyoteTimer,
    jumpBufferTimer: src.jumpBufferTimer,
    wasJumpHeld: src.wasJumpHeld,
    wasSlideHeld: src.wasSlideHeld,
  };
}

export function getStanceHeight(stance: StanceState): number {
  switch (stance) {
    case StanceState.SLIDING:
      return PHYSICS_CONFIG.SLIDE_HEIGHT;
    case StanceState.CROUCHING:
      return PHYSICS_CONFIG.CROUCH_HEIGHT;
    default:
      return PHYSICS_CONFIG.STANDING_HEIGHT;
  }
}

export function getStanceEyeHeight(stance: StanceState): number {
  switch (stance) {
    case StanceState.SLIDING:
      return PHYSICS_CONFIG.SLIDE_EYE_HEIGHT;
    case StanceState.CROUCHING:
      return PHYSICS_CONFIG.CROUCH_EYE_HEIGHT;
    default:
      return PHYSICS_CONFIG.STANDING_EYE_HEIGHT;
  }
}

/**
 * Evaluates ramp surface height at (x, z) if inside the ramp's horizontal footprint.
 */
export function getRampSurfaceY(c: StaticBoxCollider, x: number, z: number): number | null {
  if (!c.isRamp || !c.rampAxis) return null;
  if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) return null;

  let t = 0;
  if (c.rampAxis === 'z+') {
    t = (z - c.minZ) / Math.max(0.001, c.maxZ - c.minZ);
  } else if (c.rampAxis === 'z-') {
    t = (c.maxZ - z) / Math.max(0.001, c.maxZ - c.minZ);
  } else if (c.rampAxis === 'x+') {
    t = (x - c.minX) / Math.max(0.001, c.maxX - c.minX);
  } else if (c.rampAxis === 'x-') {
    t = (c.maxX - x) / Math.max(0.001, c.maxX - c.minX);
  }
  t = Math.max(0, Math.min(1, t));
  return c.minY + t * (c.maxY - c.minY);
}

/**
 * Checks if the player can stand up to targetHeight at (x, y, z) without colliding with an overhead ceiling.
 */
export function hasHeadroomForHeight(
  pos: Vec3Like,
  targetHeight: number,
  map: ArenaMapDefinition
): boolean {
  const r = PHYSICS_CONFIG.CAPSULE_RADIUS * 0.92;
  const bottomY = pos.y + 0.15;
  const topY = pos.y + targetHeight - 0.02;

  for (const c of map.colliders) {
    if (c.isRamp) continue;
    const overlapX = pos.x + r > c.minX && pos.x - r < c.maxX;
    const overlapZ = pos.z + r > c.minZ && pos.z - r < c.maxZ;
    if (overlapX && overlapZ) {
      if (topY > c.minY && bottomY < c.maxY && c.minY > pos.y + 0.5) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Resolves vertical capsule vs static world colliders and ramps.
 * Sub-steps high-velocity displacement to prevent tunneling.
 */
export function stepPlayerMovement(
  state: KinematicPlayerState,
  input: PlayerInputPayload,
  map: ArenaMapDefinition,
  weaponSpeedMult = 1.0,
  customRules?: Partial<CustomMatchRules>
): KinematicPlayerState {
  const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
  const speedScale = rules.speedMultiplier;
  const jumpScale = rules.jumpMultiplier;
  const gravityScale = rules.gravityMultiplier;
  const slideAllowed = rules.slideMode !== 'disabled';
  const slideCooldownBase =
    rules.slideMode === 'no_delay'
      ? 0.02
      : rules.slideMode === 'long_delay'
      ? PHYSICS_CONFIG.SLIDE_COOLDOWN * 2.4
      : PHYSICS_CONFIG.SLIDE_COOLDOWN;
  const maxHorizCap = PHYSICS_CONFIG.MAX_HORIZONTAL_SPEED * speedScale;

  const dt = Math.max(0.001, Math.min(0.05, input.dt));
  state.yaw = Math.atan2(Math.sin(input.yaw), Math.cos(input.yaw));
  state.pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, input.pitch));
  state.isAds = input.ads;

  // Timers
  if (state.slideCooldownTimer > 0) {
    state.slideCooldownTimer = Math.max(0, state.slideCooldownTimer - dt);
  }
  if (state.isGrounded) {
    state.coyoteTimer = PHYSICS_CONFIG.COYOTE_TIME;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  const jumpEdge = input.jump && !state.wasJumpHeld;
  const slideInputActive = Boolean(input.slide || (input.crouch && state.isSprinting));
  const slideEdge = slideInputActive && !state.wasSlideHeld;
  state.wasJumpHeld = input.jump;
  state.wasSlideHeld = slideInputActive;

  if (jumpEdge) {
    state.jumpBufferTimer = PHYSICS_CONFIG.JUMP_BUFFER_TIME;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  // Forward (-Z in Three.js when yaw=0) and Right (+X when yaw=0) vectors on XZ plane
  const sinY = Math.sin(state.yaw);
  const cosY = Math.cos(state.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  // Normalize diagonal input
  let inFwd = input.forward;
  let inRight = input.right;
  const inMag = Math.hypot(inFwd, inRight);
  if (inMag > 1.0) {
    inFwd /= inMag;
    inRight /= inMag;
  }

  const wishDirX = fwdX * inFwd + rightX * inRight;
  const wishDirZ = fwdZ * inFwd + rightZ * inRight;
  const wishLen = Math.hypot(wishDirX, wishDirZ);
  const normWishX = wishLen > 1e-4 ? wishDirX / wishLen : 0;
  const normWishZ = wishLen > 1e-4 ? wishDirZ / wishLen : 0;

  const horizSpeed = Math.hypot(state.velocity.x, state.velocity.z);

  // Slide initiation: single-press edge trigger when grounded and moving above threshold
  if (
    slideAllowed &&
    state.stance !== StanceState.SLIDING &&
    state.isGrounded &&
    slideEdge &&
    state.slideCooldownTimer <= 0 &&
    horizSpeed >= PHYSICS_CONFIG.SLIDE_MIN_ENTRY_SPEED * Math.min(1, speedScale) &&
    wishLen > 0.1
  ) {
    state.stance = StanceState.SLIDING;
    state.slideTimer = PHYSICS_CONFIG.SLIDE_DURATION;
    state.isSprinting = false;

    const dirX = horizSpeed > 0.5 ? state.velocity.x / horizSpeed : normWishX;
    const dirZ = horizSpeed > 0.5 ? state.velocity.z / horizSpeed : normWishZ;
    state.slideDirection = { x: dirX, y: 0, z: dirZ };

    const boostedSpeed = Math.min(
      maxHorizCap,
      Math.max(horizSpeed, PHYSICS_CONFIG.SPRINT_SPEED * speedScale) *
        PHYSICS_CONFIG.SLIDE_INITIAL_MULTIPLIER
    );
    state.velocity.x = dirX * boostedSpeed;
    state.velocity.z = dirZ * boostedSpeed;
  }

  // Update active slide state (persists for full slideTimer once initiated, even on single tap)
  if (state.stance === StanceState.SLIDING) {
    state.slideTimer -= dt;
    const currentHorizSpeed = Math.hypot(state.velocity.x, state.velocity.z);
    if (!slideAllowed || state.slideTimer <= 0 || currentHorizSpeed < 3.0) {
      state.slideCooldownTimer = slideCooldownBase;
      if (input.crouch || !hasHeadroomForHeight(state.position, PHYSICS_CONFIG.STANDING_HEIGHT, map)) {
        state.stance = StanceState.CROUCHING;
      } else {
        state.stance = StanceState.STANDING;
      }
    }
  } else {
    // Crouching vs Standing with headroom check
    if (input.crouch || (!slideAllowed && input.slide)) {
      state.stance = StanceState.CROUCHING;
      state.isSprinting = false;
    } else if (state.stance === StanceState.CROUCHING) {
      if (hasHeadroomForHeight(state.position, PHYSICS_CONFIG.STANDING_HEIGHT, map)) {
        state.stance = StanceState.STANDING;
      }
    }
  }

  // Sprinting eligibility
  state.isSprinting =
    state.stance === StanceState.STANDING &&
    !state.isAds &&
    input.sprint &&
    inFwd > 0.2 &&
    wishLen > 0.2;

  // Target speed calculation
  let targetSpeed: number = PHYSICS_CONFIG.BASE_MOVE_SPEED;
  if (state.stance === StanceState.CROUCHING) {
    targetSpeed = PHYSICS_CONFIG.CROUCH_SPEED;
  } else if (state.isSprinting) {
    targetSpeed = PHYSICS_CONFIG.SPRINT_SPEED;
  }
  if (state.isAds) {
    targetSpeed *= PHYSICS_CONFIG.ADS_SPEED_MULTIPLIER;
  }
  targetSpeed *= weaponSpeedMult * speedScale;

  // Jump & Slide-Hop handling
  const canJump =
    (state.isGrounded || state.coyoteTimer > 0) &&
    state.jumpBufferTimer > 0 &&
    hasHeadroomForHeight(state.position, PHYSICS_CONFIG.STANDING_HEIGHT + 0.3, map);

  if (canJump) {
    const wasSliding = slideAllowed && state.stance === StanceState.SLIDING;
    state.velocity.y = PHYSICS_CONFIG.JUMP_VELOCITY * jumpScale;
    state.isGrounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;

    if (wasSliding) {
      state.stance = hasHeadroomForHeight(state.position, PHYSICS_CONFIG.STANDING_HEIGHT, map)
        ? StanceState.STANDING
        : StanceState.CROUCHING;
      state.slideTimer = 0;
      state.slideCooldownTimer = slideCooldownBase * 0.6;

      const vx =
        state.velocity.x * PHYSICS_CONFIG.SLIDE_HOP_RETENTION +
        normWishX * PHYSICS_CONFIG.SLIDE_HOP_BOOST * speedScale;
      const vz =
        state.velocity.z * PHYSICS_CONFIG.SLIDE_HOP_RETENTION +
        normWishZ * PHYSICS_CONFIG.SLIDE_HOP_BOOST * speedScale;
      const hopSpeed = Math.hypot(vx, vz);
      if (hopSpeed > maxHorizCap) {
        state.velocity.x = (vx / hopSpeed) * maxHorizCap;
        state.velocity.z = (vz / hopSpeed) * maxHorizCap;
      } else {
        state.velocity.x = vx;
        state.velocity.z = vz;
      }
    } else if (horizSpeed > PHYSICS_CONFIG.SPRINT_SPEED * speedScale) {
      // Bounded bunny-hop preservation
      const retained = Math.min(
        maxHorizCap,
        horizSpeed * PHYSICS_CONFIG.BUNNY_HOP_RETENTION
      );
      state.velocity.x = (state.velocity.x / horizSpeed) * retained;
      state.velocity.z = (state.velocity.z / horizSpeed) * retained;
    }
  }

  // Variable jump cut when releasing space while ascending
  if (!input.jump && state.velocity.y > 2.5) {
    state.velocity.y *= Math.pow(PHYSICS_CONFIG.VARIABLE_JUMP_CUT, dt * 10);
  }

  // Horizontal velocity acceleration & friction
  if (state.isGrounded) {
    if (state.stance === StanceState.SLIDING) {
      // Reduced slide friction & slight directional steering
      const speed = Math.hypot(state.velocity.x, state.velocity.z);
      const drop = speed * PHYSICS_CONFIG.SLIDE_FRICTION * dt;
      const newSpeed = Math.max(0, speed - drop);
      if (speed > 1e-4) {
        state.velocity.x = (state.velocity.x / speed) * newSpeed + normWishX * 3.5 * dt;
        state.velocity.z = (state.velocity.z / speed) * newSpeed + normWishZ * 3.5 * dt;
      }
    } else {
      // Standard ground friction when stopping or exceeding targetSpeed
      const speed = Math.hypot(state.velocity.x, state.velocity.z);
      if (speed > 1e-4 && (wishLen < 0.05 || speed > targetSpeed)) {
        const drop = speed * PHYSICS_CONFIG.GROUND_FRICTION * dt;
        const floorSpeed = wishLen >= 0.05 ? targetSpeed : 0;
        const newSpeed = Math.max(floorSpeed, speed - drop);
        state.velocity.x *= newSpeed / speed;
        state.velocity.z *= newSpeed / speed;
      }

      // Ground acceleration toward wish velocity
      if (wishLen >= 0.05) {
        const targetVx = normWishX * targetSpeed * Math.min(1, wishLen);
        const targetVz = normWishZ * targetSpeed * Math.min(1, wishLen);
        const diffX = targetVx - state.velocity.x;
        const diffZ = targetVz - state.velocity.z;
        const maxDelta = PHYSICS_CONFIG.GROUND_ACCEL * Math.max(1, speedScale) * dt;
        const diffLen = Math.hypot(diffX, diffZ);
        if (diffLen <= maxDelta) {
          state.velocity.x = targetVx;
          state.velocity.z = targetVz;
        } else {
          state.velocity.x += (diffX / diffLen) * maxDelta;
          state.velocity.z += (diffZ / diffLen) * maxDelta;
        }
      }
    }
  } else {
    // Air control (preserves momentum if already moving fast from slide-hop)
    const airDrag = 1 - PHYSICS_CONFIG.AIR_DRAG * dt;
    state.velocity.x *= airDrag;
    state.velocity.z *= airDrag;

    if (wishLen > 1e-4) {
      const currentProj = state.velocity.x * normWishX + state.velocity.z * normWishZ;
      const airWishSpeed = Math.min(targetSpeed, PHYSICS_CONFIG.SPRINT_SPEED * speedScale);
      const addSpeed = airWishSpeed - currentProj;
      if (addSpeed > 0) {
        const accelSpeed = Math.min(addSpeed, PHYSICS_CONFIG.AIR_ACCEL * dt * airWishSpeed * 0.25);
        state.velocity.x += accelSpeed * normWishX;
        state.velocity.z += accelSpeed * normWishZ;
      }
    }
  }

  // Enforce hard horizontal velocity cap (anti-speed-stacking)
  const finalHorizSpeed = Math.hypot(state.velocity.x, state.velocity.z);
  if (finalHorizSpeed > maxHorizCap) {
    const scale = maxHorizCap / finalHorizSpeed;
    state.velocity.x *= scale;
    state.velocity.z *= scale;
  }

  // Gravity
  state.velocity.y -= PHYSICS_CONFIG.GRAVITY * gravityScale * dt;

  // Sub-stepped capsule vs world collision resolution (adaptive anti-tunneling for high-speed movement & vertical drops)
  const dispH = Math.hypot(state.velocity.x, state.velocity.z) * dt;
  const dispV = Math.abs(state.velocity.y) * dt;
  const maxStepDist = Math.max(dispH, dispV);
  const subSteps = Math.max(2, Math.min(12, Math.ceil(maxStepDist / 0.16)));
  const subDt = dt / subSteps;
  const height = getStanceHeight(state.stance);
  const radius = PHYSICS_CONFIG.CAPSULE_RADIUS;

  state.isGrounded = false;

  for (let s = 0; s < subSteps; s++) {
    state.position.x += state.velocity.x * subDt;
    state.position.z += state.velocity.z * subDt;
    // Two iterative horizontal passes ensure clean corner sliding without snagging
    resolveHorizontalCollisions(state, radius, height, map);
    resolveHorizontalCollisions(state, radius, height, map);

    const prevY = state.position.y;
    state.position.y += state.velocity.y * subDt;
    resolveVerticalCollisions(state, radius, height, map, prevY);
  }

  // Clamp within arena outer safety bounds (respecting map.sizeX / map.sizeZ for mega-maps)
  const halfMapX = map?.sizeX ? map.sizeX * 0.5 : PHYSICS_CONFIG.ARENA_HALF_SIZE;
  const halfMapZ = map?.sizeZ ? map.sizeZ * 0.5 : PHYSICS_CONFIG.ARENA_HALF_SIZE;
  const boundX = halfMapX - radius - 1.05;
  const boundZ = halfMapZ - radius - 1.05;
  if (state.position.x < -boundX) {
    state.position.x = -boundX;
    if (state.velocity.x < 0) state.velocity.x = 0;
  } else if (state.position.x > boundX) {
    state.position.x = boundX;
    if (state.velocity.x > 0) state.velocity.x = 0;
  }
  if (state.position.z < -boundZ) {
    state.position.z = -boundZ;
    if (state.velocity.z < 0) state.velocity.z = 0;
  } else if (state.position.z > boundZ) {
    state.position.z = boundZ;
    if (state.velocity.z > 0) state.velocity.z = 0;
  }

  return state;
}

function resolveHorizontalCollisions(
  state: KinematicPlayerState,
  radius: number,
  height: number,
  map: ArenaMapDefinition
): void {
  const playerBottom = state.position.y;
  const playerTop = state.position.y + height;

  for (const c of map.colliders) {
    if (c.isRamp) {
      // Evaluate the ramp surface at the footprint point CLOSEST to the player, not at the player's centre.
      // The centre is outside the footprint while the capsule is still approaching the low edge, which used
      // to return null and made the whole ramp box a solid wall (ramps could only be entered by jumping).
      const nearX = Math.max(c.minX, Math.min(state.position.x, c.maxX));
      const nearZ = Math.max(c.minZ, Math.min(state.position.z, c.maxZ));
      const rampY = getRampSurfaceY(c, nearX, nearZ);
      if (rampY !== null && playerBottom + PHYSICS_CONFIG.STEP_HEIGHT >= rampY - 0.15) {
        continue;
      }
    }

    // Check vertical overlap (ignoring step-able low ledges)
    if (playerTop <= c.minY + 0.05 || playerBottom >= c.maxY - 0.08) {
      continue;
    }

    // Step-up check for low platforms / steps
    if (c.maxY - playerBottom > 0 && c.maxY - playerBottom <= PHYSICS_CONFIG.STEP_HEIGHT) {
      const overlapX = state.position.x + radius > c.minX && state.position.x - radius < c.maxX;
      const overlapZ = state.position.z + radius > c.minZ && state.position.z - radius < c.maxZ;
      if (overlapX && overlapZ && hasHeadroomForHeight({ x: state.position.x, y: c.maxY, z: state.position.z }, height, map)) {
        state.position.y = c.maxY;
        state.isGrounded = true;
        if (state.velocity.y < 0) state.velocity.y = 0;
        continue;
      }
    }

    // Closest point on AABB XZ to circle center (position.x, position.z)
    const closestX = Math.max(c.minX, Math.min(state.position.x, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(state.position.z, c.maxZ));

    const dx = state.position.x - closestX;
    const dz = state.position.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const penetration = radius - dist;
        state.position.x += nx * penetration;
        state.position.z += nz * penetration;

        // Wall slide: remove velocity component into normal
        const vn = state.velocity.x * nx + state.velocity.z * nz;
        if (vn < 0) {
          state.velocity.x -= vn * nx;
          state.velocity.z -= vn * nz;
        }
      } else {
        // Center is inside AABB: push out along shallowest axis
        const leftPen = state.position.x - c.minX + radius;
        const rightPen = c.maxX - state.position.x + radius;
        const backPen = state.position.z - c.minZ + radius;
        const frontPen = c.maxZ - state.position.z + radius;
        const minPen = Math.min(leftPen, rightPen, backPen, frontPen);

        if (minPen === leftPen) {
          state.position.x = c.minX - radius;
          if (state.velocity.x > 0) state.velocity.x = 0;
        } else if (minPen === rightPen) {
          state.position.x = c.maxX + radius;
          if (state.velocity.x < 0) state.velocity.x = 0;
        } else if (minPen === backPen) {
          state.position.z = c.minZ - radius;
          if (state.velocity.z > 0) state.velocity.z = 0;
        } else {
          state.position.z = c.maxZ + radius;
          if (state.velocity.z < 0) state.velocity.z = 0;
        }
      }
    }
  }
}

function resolveVerticalCollisions(
  state: KinematicPlayerState,
  radius: number,
  height: number,
  map: ArenaMapDefinition,
  prevY: number = state.position.y
): void {
  // Base floor y = 0
  if (state.position.y <= 0) {
    state.position.y = 0;
    if (state.velocity.y <= 0) {
      state.velocity.y = 0;
      state.isGrounded = true;
    }
  }

  const rCheck = radius * 0.85;

  for (const c of map.colliders) {
    if (c.isRamp) {
      const rampY = getRampSurfaceY(c, state.position.x, state.position.z);
      if (
        rampY !== null &&
        (state.position.y <= rampY + 0.42 || prevY >= rampY - 0.15) &&
        state.position.y <= rampY + 0.42 &&
        state.position.y >= c.minY - 0.3 &&
        state.velocity.y <= 2.0
      ) {
        state.position.y = rampY;
        if (state.velocity.y < 0) state.velocity.y = 0;
        state.isGrounded = true;
      }
      continue;
    }

    const overlapX = state.position.x + rCheck > c.minX && state.position.x - rCheck < c.maxX;
    const overlapZ = state.position.z + rCheck > c.minZ && state.position.z - rCheck < c.maxZ;
    if (!overlapX || !overlapZ) continue;

    const playerBottom = state.position.y;
    const playerTop = state.position.y + height;
    const crossedTopSurface = prevY >= c.maxY - 0.08 && playerBottom <= c.maxY + 0.08;

    // Landing on top of collider (supports swept high-velocity fall across c.maxY)
    if (
      state.velocity.y <= 0 &&
      playerBottom <= c.maxY + 0.08 &&
      (playerBottom >= c.maxY - 0.55 || crossedTopSurface)
    ) {
      state.position.y = c.maxY;
      state.velocity.y = 0;
      state.isGrounded = true;
    }
    // Hitting ceiling / underside of overhead obstacle
    else if (
      state.velocity.y > 0 &&
      playerTop >= c.minY &&
      playerBottom < c.minY &&
      (playerTop <= c.minY + 0.65 || prevY + height <= c.minY + 0.08)
    ) {
      state.position.y = c.minY - height;
      state.velocity.y = 0;
    }
  }
}

export interface RayHitResult {
  distance: number;
  point: Vec3Like;
  normal: Vec3Like;
  colliderId?: string;
}

/**
 * Ray-AABB slab intersection against all static world colliders.
 * Returns nearest hit along ray up to maxDistance.
 */
export function raycastWorld(
  origin: Vec3Like,
  dir: Vec3Like,
  maxDistance: number,
  map: ArenaMapDefinition
): RayHitResult | null {
  let bestDist = maxDistance;
  let bestNormal: Vec3Like = { x: 0, y: 1, z: 0 };
  let bestColliderId: string | undefined;
  let hitFound = false;

  // Floor plane y = 0 check
  if (dir.y < -1e-6 && origin.y > 0) {
    const tFloor = -origin.y / dir.y;
    if (tFloor > 0 && tFloor < bestDist) {
      const hx = origin.x + dir.x * tFloor;
      const hz = origin.z + dir.z * tFloor;
      if (Math.abs(hx) <= map.sizeX / 2 && Math.abs(hz) <= map.sizeZ / 2) {
        bestDist = tFloor;
        bestNormal = { x: 0, y: 1, z: 0 };
        bestColliderId = 'floor';
        hitFound = true;
      }
    }
  }

  for (const c of map.colliders) {
    const hit = c.isRamp
      ? intersectRayRamp(origin, dir, c, bestDist)
      : intersectRayAABB(origin, dir, c, bestDist);
    if (hit && hit.distance < bestDist) {
      bestDist = hit.distance;
      bestNormal = hit.normal;
      bestColliderId = c.id;
      hitFound = true;
    }
  }

  if (!hitFound) return null;

  return {
    distance: bestDist,
    point: {
      x: origin.x + dir.x * bestDist,
      y: origin.y + dir.y * bestDist,
      z: origin.z + dir.z * bestDist,
    },
    normal: bestNormal,
    colliderId: bestColliderId,
  };
}

function intersectRayRamp(
  origin: Vec3Like,
  dir: Vec3Like,
  box: StaticBoxCollider,
  maxDist: number
): { distance: number; normal: Vec3Like } | null {
  let tmin = 0;
  let tmax = maxDist;
  let normal: Vec3Like = { x: 0, y: 1, z: 0 };

  if (Math.abs(dir.x) < 1e-8) {
    if (origin.x < box.minX || origin.x > box.maxX) return null;
  } else {
    const invD = 1 / dir.x;
    let t1 = (box.minX - origin.x) * invD;
    let t2 = (box.maxX - origin.x) * invD;
    let nx = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nx = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      normal = { x: nx, y: 0, z: 0 };
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dir.y) < 1e-8) {
    if (origin.y < box.minY || origin.y > box.maxY) return null;
  } else {
    const invD = 1 / dir.y;
    let t1 = (box.minY - origin.y) * invD;
    let t2 = (box.maxY - origin.y) * invD;
    let ny = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      ny = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      normal = { x: 0, y: ny, z: 0 };
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dir.z) < 1e-8) {
    if (origin.z < box.minZ || origin.z > box.maxZ) return null;
  } else {
    const invD = 1 / dir.z;
    let t1 = (box.minZ - origin.z) * invD;
    let t2 = (box.maxZ - origin.z) * invD;
    let nz = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nz = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      normal = { x: 0, y: 0, z: nz };
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (tmax < 0 || tmin > maxDist) return null;

  const tEnter = Math.max(0, tmin);
  const tExit = Math.min(maxDist, tmax);
  if (tEnter > tExit) return null;

  const x0 = Math.max(box.minX, Math.min(box.maxX, origin.x + dir.x * tEnter));
  const z0 = Math.max(box.minZ, Math.min(box.maxZ, origin.z + dir.z * tEnter));
  const y0 = origin.y + dir.y * tEnter;
  const r0 = getRampSurfaceY(box, x0, z0) ?? box.maxY;

  const x1 = Math.max(box.minX, Math.min(box.maxX, origin.x + dir.x * tExit));
  const z1 = Math.max(box.minZ, Math.min(box.maxZ, origin.z + dir.z * tExit));
  const y1 = origin.y + dir.y * tExit;
  const r1 = getRampSurfaceY(box, x1, z1) ?? box.maxY;

  // Entire segment inside AABB passes through the empty air above the sloped ramp
  if (y0 > r0 + 0.01 && y1 > r1 + 0.01) {
    return null;
  }

  // Enters a side/back face below the ramp slope
  if (y0 <= r0 + 0.01) {
    if (tEnter <= 0.001) return null;
    return { distance: tEnter, normal };
  }

  // Crosses from above the slope into the sloped surface
  const denom = y0 - r0 + (r1 - y1);
  const frac = denom > 1e-6 ? Math.max(0, Math.min(1, (y0 - r0) / denom)) : 0;
  const tHit = tEnter + frac * (tExit - tEnter);
  if (tHit <= 0.001 || tHit > maxDist) return null;
  return { distance: tHit, normal: { x: 0, y: 1, z: 0 } };
}

function intersectRayAABB(
  origin: Vec3Like,
  dir: Vec3Like,
  box: StaticBoxCollider,
  maxDist: number
): { distance: number; normal: Vec3Like } | null {
  let tmin = 0;
  let tmax = maxDist;
  let normal: Vec3Like = { x: 0, y: 1, z: 0 };

  // X slab
  if (Math.abs(dir.x) < 1e-8) {
    if (origin.x < box.minX || origin.x > box.maxX) return null;
  } else {
    const invD = 1 / dir.x;
    let t1 = (box.minX - origin.x) * invD;
    let t2 = (box.maxX - origin.x) * invD;
    let nx = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nx = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      normal = { x: nx, y: 0, z: 0 };
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Y slab
  if (Math.abs(dir.y) < 1e-8) {
    if (origin.y < box.minY || origin.y > box.maxY) return null;
  } else {
    const invD = 1 / dir.y;
    let t1 = (box.minY - origin.y) * invD;
    let t2 = (box.maxY - origin.y) * invD;
    let ny = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      ny = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      normal = { x: 0, y: ny, z: 0 };
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Z slab
  if (Math.abs(dir.z) < 1e-8) {
    if (origin.z < box.minZ || origin.z > box.maxZ) return null;
  } else {
    const invD = 1 / dir.z;
    let t1 = (box.minZ - origin.z) * invD;
    let t2 = (box.maxZ - origin.z) * invD;
    let nz = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nz = 1;
    }
    if (t1 > tmin) {
      tmin = t1;
      normal = { x: 0, y: 0, z: nz };
    }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (tmin < 0 || tmin > maxDist) return null;
  return { distance: tmin, normal };
}

export interface PlayerHitboxTarget {
  id: string;
  position: Vec3Like;
  stance: StanceState;
  alive: boolean;
  velocity?: Vec3Like;
}

export interface PlayerRayHitResult {
  targetId: string;
  distance: number;
  isHeadshot: boolean;
  point: Vec3Like;
}

/**
 * Intersects a shot ray against a player's distinct Head sphere and Torso cylinder/AABB hitboxes.
 * Ensures headshots are strictly determined by hitting the head hitbox volume.
 */
export function raycastPlayerHitboxes(
  origin: Vec3Like,
  dir: Vec3Like,
  maxDistance: number,
  targets: PlayerHitboxTarget[]
): PlayerRayHitResult | null {
  let nearest: PlayerRayHitResult | null = null;
  let minDist = maxDistance;

  for (const t of targets) {
    if (!t.alive) continue;

    const totalHeight = getStanceHeight(t.stance);
    const headRadius = 0.26;
    const headCenter: Vec3Like = {
      x: t.position.x,
      y: t.position.y + totalHeight - headRadius * 0.95,
      z: t.position.z,
    };

    // 1. Check Head Sphere hitbox
    const headDist = intersectRaySphere(origin, dir, headCenter, headRadius);
    if (headDist !== null && headDist < minDist) {
      minDist = headDist;
      nearest = {
        targetId: t.id,
        distance: headDist,
        isHeadshot: true,
        point: {
          x: origin.x + dir.x * headDist,
          y: origin.y + dir.y * headDist,
          z: origin.z + dir.z * headDist,
        },
      };
    }

    // 2. Check Torso / Body AABB hitbox (below head)
    const bodyHalfW = 0.36;
    const bodyMaxY = t.position.y + totalHeight - headRadius * 1.65;
    const bodyBox: StaticBoxCollider = {
      id: 'torso',
      minX: t.position.x - bodyHalfW,
      minY: t.position.y,
      minZ: t.position.z - bodyHalfW,
      maxX: t.position.x + bodyHalfW,
      maxY: Math.max(t.position.y + 0.4, bodyMaxY),
      maxZ: t.position.z + bodyHalfW,
      material: 'painted_metal',
      color: 0xffffff,
    };

    const bodyHit = intersectRayAABB(origin, dir, bodyBox, minDist);
    if (bodyHit && bodyHit.distance < minDist) {
      minDist = bodyHit.distance;
      nearest = {
        targetId: t.id,
        distance: bodyHit.distance,
        isHeadshot: false,
        point: {
          x: origin.x + dir.x * bodyHit.distance,
          y: origin.y + dir.y * bodyHit.distance,
          z: origin.z + dir.z * bodyHit.distance,
        },
      };
    }
  }

  return nearest;
}

function intersectRaySphere(
  origin: Vec3Like,
  dir: Vec3Like,
  center: Vec3Like,
  radius: number
): number | null {
  const ocX = origin.x - center.x;
  const ocY = origin.y - center.y;
  const ocZ = origin.z - center.z;

  const b = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
  const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;

  const sqrtD = Math.sqrt(disc);
  const t1 = -b - sqrtD;
  if (t1 > 0.01) return t1;
  const t2 = -b + sqrtD;
  if (t2 > 0.01) return t2;
  return null;
}

export type ReticleAimState = 'normal' | 'target_acquired' | 'out_of_range' | 'occluded';

export interface TargetAcquisitionResult {
  state: ReticleAimState;
  targetId: string | null;
  distance: number;
  isHeadshot: boolean;
  inEffectiveRange: boolean;
  inMaxRange: boolean;
}

/**
 * Evaluates what the local player's center aim ray is currently pointing at.
 * Checks both living enemy hitboxes and world geometry occlusion, plus weapon-specific
 * effective combat range (falloffEndDist) and maxRange.
 */
export function evaluateTargetAcquisition(
  origin: Vec3Like,
  aimDir: Vec3Like,
  effectiveRange: number,
  maxRange: number,
  targets: PlayerHitboxTarget[],
  map: ArenaMapDefinition
): TargetAcquisitionResult {
  const probeMaxDist = Math.max(maxRange * 1.25, 220);
  const playerHit = raycastPlayerHitboxes(origin, aimDir, probeMaxDist, targets);

  if (!playerHit) {
    return {
      state: 'normal',
      targetId: null,
      distance: 0,
      isHeadshot: false,
      inEffectiveRange: false,
      inMaxRange: false,
    };
  }

  const wallHit = raycastWorld(origin, aimDir, playerHit.distance + 0.2, map);
  if (wallHit && wallHit.distance < playerHit.distance - 0.05) {
    return {
      state: 'occluded',
      targetId: playerHit.targetId,
      distance: playerHit.distance,
      isHeadshot: playerHit.isHeadshot,
      inEffectiveRange: false,
      inMaxRange: false,
    };
  }

  const inEffective = playerHit.distance <= effectiveRange;
  const inMax = playerHit.distance <= maxRange;

  if (inEffective) {
    return {
      state: 'target_acquired',
      targetId: playerHit.targetId,
      distance: playerHit.distance,
      isHeadshot: playerHit.isHeadshot,
      inEffectiveRange: true,
      inMaxRange: true,
    };
  }

  return {
    state: 'out_of_range',
    targetId: playerHit.targetId,
    distance: playerHit.distance,
    isHeadshot: playerHit.isHeadshot,
    inEffectiveRange: false,
    inMaxRange: inMax,
  };
}

export interface CloseRangeAimAssistOptions {
  maxRange?: number;
  optimalRange?: number;
  maxConeDeg?: number;
  maxTurnRateRadPerSec?: number;
  isAds?: boolean;
  manualLookActive?: boolean;
  lockedTargetId?: string | null;
}

export interface CloseRangeAimAssistResult {
  deltaYaw: number;
  deltaPitch: number;
  targetId: string | null;
  assistStrength: number;
  distance: number;
}

/**
 * Computes ultra-smooth, critically damped magnetic aim assistance that glides the
 * crosshair toward the upper chest/neck of a visible enemy within the front cone.
 * - Immediately returns 0 adjustment when disabled (`enabled === false`).
 * - Strictly limited to short/medium distances (`<= maxRange`, default 14m).
 * - Requires unobstructed line-of-sight (`raycastWorld` wall check).
 * - Uses target-lock hysteresis, velocity lead compensation, and a critically damped
 *   magnetic curve so tracking feels effortless and silky-smooth without harsh snapping.
 */
export function computeCloseRangeAimAssist(
  enabled: boolean,
  eyeOrigin: Vec3Like,
  currentYaw: number,
  currentPitch: number,
  dt: number,
  targets: PlayerHitboxTarget[],
  map: ArenaMapDefinition,
  options?: CloseRangeAimAssistOptions
): CloseRangeAimAssistResult {
  if (!enabled || dt <= 0 || targets.length === 0) {
    return { deltaYaw: 0, deltaPitch: 0, targetId: null, assistStrength: 0, distance: 0 };
  }

  const maxRange = options?.maxRange ?? 14.0;
  const optimalRange = options?.optimalRange ?? 9.5;
  const maxConeRad = ((options?.maxConeDeg ?? 11.5) * Math.PI) / 180;
  const deadbandRad = (0.18 * Math.PI) / 180;
  const baseTurnRate =
    options?.maxTurnRateRadPerSec ?? (options?.isAds ? 1.32 : 1.04);
  const manualDamp = options?.manualLookActive ? 0.82 : 1.0;
  const clampedDt = Math.max(0.001, Math.min(0.05, dt));

  let bestTargetId: string | null = null;
  let bestScore = Infinity;
  let bestDiffYaw = 0;
  let bestDiffPitch = 0;
  let bestAngleRad = 0;
  let bestDist = 0;

  for (const t of targets) {
    if (!t.alive) continue;

    const totalHeight = getStanceHeight(t.stance);
    // Aim toward upper chest / clavicle (0.71 height) for natural center-mass + headshot transition
    const leadSec = 0.045;
    const vx = t.velocity?.x ?? 0;
    const vy = t.velocity?.y ?? 0;
    const vz = t.velocity?.z ?? 0;
    const aimPointX = t.position.x + vx * leadSec;
    const aimPointY = t.position.y + vy * leadSec + totalHeight * 0.71;
    const aimPointZ = t.position.z + vz * leadSec;

    const dx = aimPointX - eyeOrigin.x;
    const dy = aimPointY - eyeOrigin.y;
    const dz = aimPointZ - eyeOrigin.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist < 0.5 || dist > maxRange) continue;

    const horizDist = Math.max(0.001, Math.hypot(dx, dz));
    const targetYaw = Math.atan2(-dx, -dz);
    const targetPitch = Math.atan2(dy, horizDist);

    const diffYaw = Math.atan2(
      Math.sin(targetYaw - currentYaw),
      Math.cos(targetYaw - currentYaw)
    );
    const diffPitch = targetPitch - currentPitch;
    const angleRad = Math.hypot(diffYaw, diffPitch);

    if (angleRad > maxConeRad) continue;

    // Strict line-of-sight check against arena walls & cover
    const dirToTarget: Vec3Like = {
      x: dx / dist,
      y: dy / dist,
      z: dz / dist,
    };
    const wallHit = raycastWorld(eyeOrigin, dirToTarget, dist, map);
    if (wallHit && wallHit.distance < dist - 0.15) {
      continue;
    }

    // Prioritize enemy closest to the crosshair center, with target-lock hysteresis so it never flickers
    const lockStickyMult = options?.lockedTargetId && options.lockedTargetId === t.id ? 0.76 : 1.0;
    const candidateScore = (angleRad * 10 + dist * 0.14) * lockStickyMult;
    if (candidateScore < bestScore) {
      bestScore = candidateScore;
      bestTargetId = t.id;
      bestDiffYaw = diffYaw;
      bestDiffPitch = diffPitch;
      bestAngleRad = angleRad;
      bestDist = dist;
    }
  }

  if (!bestTargetId || bestAngleRad <= deadbandRad) {
    return {
      deltaYaw: 0,
      deltaPitch: 0,
      targetId: bestTargetId,
      assistStrength: 0,
      distance: bestDist,
    };
  }

  const distWeight =
    bestDist <= optimalRange
      ? 1.0
      : Math.max(
          0,
          1 - Math.pow((bestDist - optimalRange) / Math.max(0.1, maxRange - optimalRange), 1.2)
        );

  const normCone = Math.max(
    0,
    Math.min(1, (bestAngleRad - deadbandRad) / Math.max(1e-4, maxConeRad - deadbandRad))
  );
  // Critically damped magnetic lock profile: strong, smooth pull near center with zero outer-edge snap
  const coneWeight = Math.sin(Math.pow(normCone, 0.56) * Math.PI);
  const strength = distWeight * coneWeight * manualDamp;

  // Proportional-derivative step clamping so crosshair glides onto target without oscillation
  const proportionalStep = (bestAngleRad - deadbandRad) * Math.min(1, clampedDt * 18.5 * strength);
  const maxStepRad = baseTurnRate * strength * clampedDt;
  const actualStepRad = Math.min(bestAngleRad - deadbandRad, Math.max(proportionalStep * 0.65, maxStepRad));

  if (actualStepRad <= 1e-6) {
    return {
      deltaYaw: 0,
      deltaPitch: 0,
      targetId: bestTargetId,
      assistStrength: strength,
      distance: bestDist,
    };
  }

  const scale = actualStepRad / bestAngleRad;
  return {
    deltaYaw: bestDiffYaw * scale,
    deltaPitch: bestDiffPitch * scale * 0.84,
    targetId: bestTargetId,
    assistStrength: strength,
    distance: bestDist,
  };
}

export interface CloseRangeAutoFireOptions {
  maxAutoFireDist?: number;
  pointBlankConeDist?: number;
  pointBlankConeDeg?: number;
  weaponEffectiveRange?: number;
  minSafeDistance?: number;
}

export interface CloseRangeAutoFireResult {
  shouldFire: boolean;
  targetId: string | null;
  distance: number;
}

/**
 * Evaluates whether close-range Auto Fire should trigger on this frame.
 * Triggers only when a live enemy is in very close range, clearly in front of the player,
 * and passes a strict line-of-sight wall occlusion check.
 */
export function evaluateCloseRangeAutoFire(
  enabled: boolean,
  eyeOrigin: Vec3Like,
  aimDir: Vec3Like,
  targets: PlayerHitboxTarget[],
  map: ArenaMapDefinition,
  options?: CloseRangeAutoFireOptions
): CloseRangeAutoFireResult {
  if (!enabled || targets.length === 0) {
    return { shouldFire: false, targetId: null, distance: 0 };
  }

  const maxDist = Math.min(
    options?.maxAutoFireDist ?? 9.5,
    options?.weaponEffectiveRange ?? 9.5
  );
  const minSafeDist = options?.minSafeDistance ?? 0;

  // 1. Direct crosshair hitbox intersection within close range
  const directHit = raycastPlayerHitboxes(eyeOrigin, aimDir, maxDist, targets);
  if (directHit && directHit.distance <= maxDist && directHit.distance >= minSafeDist) {
    const wallHit = raycastWorld(eyeOrigin, aimDir, directHit.distance + 0.1, map);
    if (!wallHit || wallHit.distance >= directHit.distance - 0.05) {
      return {
        shouldFire: true,
        targetId: directHit.targetId,
        distance: directHit.distance,
      };
    }
  }

  // 2. Point-blank front-cone check (when an enemy steps right in front of the player at <= 6.5m)
  const coneMaxDist = Math.min(maxDist, options?.pointBlankConeDist ?? 6.5);
  const coneCosThreshold = Math.cos(((options?.pointBlankConeDeg ?? 3.2) * Math.PI) / 180);

  let nearestId: string | null = null;
  let nearestDist = Infinity;

  for (const t of targets) {
    if (!t.alive) continue;
    const totalHeight = getStanceHeight(t.stance);
    const chestY = t.position.y + totalHeight * 0.62;
    const dx = t.position.x - eyeOrigin.x;
    const dy = chestY - eyeOrigin.y;
    const dz = t.position.z - eyeOrigin.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist < Math.max(0.35, minSafeDist) || dist > coneMaxDist || dist >= nearestDist) {
      continue;
    }

    const dirX = dx / dist;
    const dirY = dy / dist;
    const dirZ = dz / dist;
    const dot = dirX * aimDir.x + dirY * aimDir.y + dirZ * aimDir.z;
    if (dot < coneCosThreshold) continue;

    const wallHit = raycastWorld(
      eyeOrigin,
      { x: dirX, y: dirY, z: dirZ },
      dist,
      map
    );
    if (wallHit && wallHit.distance < dist - 0.12) {
      continue;
    }

    nearestId = t.id;
    nearestDist = dist;
  }

  if (nearestId) {
    return {
      shouldFire: true,
      targetId: nearestId,
      distance: nearestDist,
    };
  }

  return { shouldFire: false, targetId: null, distance: 0 };
}

