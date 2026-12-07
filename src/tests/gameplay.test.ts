import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MATCH_RULES,
  GameMode,
  PHYSICS_CONFIG,
  StanceState,
} from '../../shared/constants';
import {
  CYBERIA_1999_MAP,
  DUSTLINE_OUTPOST_MAP,
  getMapById,
  MAP_LIST,
  NEON_FOUNDRY_MAP,
  SKYPORT_TERMINAL_MAP,
} from '../../shared/mapData';
import {
  cloneKinematicState,
  computeCloseRangeAimAssist,
  createInitialKinematicState,
  evaluateCloseRangeAutoFire,
  evaluateTargetAcquisition,
  getStanceHeight,
  hasHeadroomForHeight,
  raycastPlayerHitboxes,
  stepPlayerMovement,
} from '../../shared/physics';
import { validateCustomMatchRules } from '../../shared/validation';
import {
  calculateWeaponDamage,
  generateShotDirections,
  WEAPONS,
} from '../../shared/weapons';
import { CombatSystem } from '../../server/CombatSystem';
import { createInitialWeaponState, WeaponSystem } from '../../server/WeaponSystem';
import { DEFAULT_SETTINGS } from '../core/SettingsManager';
import {
  applyRadialDeadzoneAndCurve,
  recommendDeadzoneFromSamples,
} from '../input/InputManager';
import {
  COSMETIC_CATALOG,
  MARKETPLACE_SUPPLY_BUNDLES,
  ProgressionManager,
} from '../progression/ProgressionManager';
import {
  applyWeaponSkinToGroup,
  updateAnimatedWeaponSkinOnGroup,
  WEAPON_SKIN_PALETTES,
} from '../world/weaponSkinSystem';

test('Movement: forward, backward, and diagonal normalization', () => {
  const sFwd = createInitialKinematicState({ x: 0, y: 0, z: -20, yaw: 0 });
  const sDiag = createInitialKinematicState({ x: 0, y: 0, z: -20, yaw: 0 });

  for (let i = 0; i < 15; i++) {
    stepPlayerMovement(
      sFwd,
      {
        seq: i + 1,
        dt: 0.02,
        forward: 1,
        right: 0,
        jump: false,
        sprint: false,
        crouch: false,
        slide: false,
        ads: false,
        yaw: 0,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP
    );

    stepPlayerMovement(
      sDiag,
      {
        seq: i + 1,
        dt: 0.02,
        forward: 1,
        right: 1,
        jump: false,
        sprint: false,
        crouch: false,
        slide: false,
        ads: false,
        yaw: 0,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP
    );
  }

  const speedFwd = Math.hypot(sFwd.velocity.x, sFwd.velocity.z);
  const speedDiag = Math.hypot(sDiag.velocity.x, sDiag.velocity.z);
  assert.ok(speedFwd > 6.5, 'Forward movement reaches base speed');
  assert.ok(
    Math.abs(speedFwd - speedDiag) < 0.05,
    'Diagonal movement is normalized and does not exceed cardinal speed'
  );
});

test('Movement: sprinting, sliding, capsule height reduction, and slide-hop momentum cap', () => {
  const state = createInitialKinematicState({ x: -26, y: 0, z: -20, yaw: 0 });

  for (let i = 0; i < 20; i++) {
    stepPlayerMovement(
      state,
      {
        seq: i + 1,
        dt: 0.02,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: 0,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP
    );
  }

  const sprintSpeed = Math.hypot(state.velocity.x, state.velocity.z);
  assert.ok(
    sprintSpeed > PHYSICS_CONFIG.BASE_MOVE_SPEED,
    'Sprint speed exceeds base walk speed'
  );

  stepPlayerMovement(
    state,
    {
      seq: 21,
      dt: 0.02,
      forward: 1,
      right: 0,
      jump: false,
      sprint: true,
      crouch: false,
      slide: true,
      ads: false,
      yaw: 0,
      pitch: 0,
    },
    NEON_FOUNDRY_MAP
  );

  assert.equal(state.stance, StanceState.SLIDING, 'Player enters SLIDING stance');
  assert.equal(
    getStanceHeight(state.stance),
    PHYSICS_CONFIG.SLIDE_HEIGHT,
    'Sliding lowers physical collision height'
  );
  const slideSpeed = Math.hypot(state.velocity.x, state.velocity.z);
  assert.ok(slideSpeed > sprintSpeed, 'Sliding grants initial momentum boost');

  stepPlayerMovement(
    state,
    {
      seq: 22,
      dt: 0.02,
      forward: 1,
      right: 0,
      jump: true,
      sprint: true,
      crouch: false,
      slide: true,
      ads: false,
      yaw: 0,
      pitch: 0,
    },
    NEON_FOUNDRY_MAP
  );

  assert.equal(state.isGrounded, false, 'Slide-hop launches player airborne');
  assert.ok(state.velocity.y > 6.0, 'Upward jump impulse applied');
  const hopHorizSpeed = Math.hypot(state.velocity.x, state.velocity.z);
  assert.ok(
    hopHorizSpeed <= PHYSICS_CONFIG.MAX_HORIZONTAL_SPEED,
    'Slide-hop horizontal velocity is strictly bounded by MAX_HORIZONTAL_SPEED'
  );
});

test('Collision: walls block horizontal movement and overhead ducts prevent standing up', () => {
  const state = createInitialKinematicState({ x: 0, y: 0, z: -58.2, yaw: 0 });
  for (let i = 0; i < 30; i++) {
    stepPlayerMovement(
      state,
      {
        seq: i + 1,
        dt: 0.02,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: 0,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP
    );
  }
  assert.ok(state.position.z > -59.5, 'Perimeter wall prevents tunneling outside arena');

  const underDuctPos = { x: -20, y: 0, z: 0 };
  assert.equal(
    hasHeadroomForHeight(underDuctPos, PHYSICS_CONFIG.STANDING_HEIGHT, NEON_FOUNDRY_MAP),
    false,
    'Cannot stand up (1.8m) under 1.3m overhead duct'
  );
  assert.equal(
    hasHeadroomForHeight(underDuctPos, PHYSICS_CONFIG.CROUCH_HEIGHT, NEON_FOUNDRY_MAP),
    true,
    'Crouch height (1.1m) fits under 1.3m overhead duct'
  );
});

test('Weapons: magazine capacities, fire intervals, reload state machine, and falloff', () => {
  assert.equal(WEAPONS.assault_rifle.magazineSize, 30);
  assert.equal(WEAPONS.assault_rifle.fireIntervalMs, 125);
  assert.equal(WEAPONS.smg.magazineSize, 40);
  assert.equal(WEAPONS.smg.fireIntervalMs, 100);
  assert.equal(WEAPONS.sniper_rifle.magazineSize, 3);
  assert.equal(WEAPONS.sniper_rifle.headshotDamage, 100);
  assert.equal(WEAPONS.shotgun.magazineSize, 2);
  assert.equal(WEAPONS.shotgun.pelletsPerShot, 13);
  assert.equal(WEAPONS.shotgun.bodyDamage * WEAPONS.shotgun.pelletsPerShot, 130);

  assert.equal(calculateWeaponDamage(WEAPONS.assault_rifle, 25, false), 25);
  const midFalloff = calculateWeaponDamage(WEAPONS.assault_rifle, 60, false);
  assert.ok(midFalloff < 25 && midFalloff > 14, 'Linear damage falloff between 40m and 80m');

  const ws = createInitialWeaponState('assault_rifle');
  assert.equal(WeaponSystem.startReload(ws, 1000), false, 'Cannot reload when magazine is full');

  WeaponSystem.consumeAmmoForShot(ws, 1, 1000);
  assert.equal(ws.slots.assault_rifle.ammo, 29);

  const tooEarly = WeaponSystem.canFire(ws, 'assault_rifle', 2, 1050);
  assert.equal(tooEarly.allowed, false);
  assert.equal(tooEarly.reason, 'FIRE_RATE_EXCEEDED');

  const onTime = WeaponSystem.canFire(ws, 'assault_rifle', 2, 1130);
  assert.equal(onTime.allowed, true);

  assert.equal(WeaponSystem.startReload(ws, 2000), true);
  assert.equal(ws.isReloading, true);
  assert.equal(WeaponSystem.tickReload(ws, 2500), false, 'Reload not finished early');
  assert.equal(WeaponSystem.tickReload(ws, 4000), true, 'Reload finishes after reloadDurationSec');
  assert.equal(ws.slots.assault_rifle.ammo, 30);
  assert.equal(ws.slots.assault_rifle.reserve, 119);
});

test('Combat: headshot vs body hitbox detection, wall obstruction, and 13-pellet shotgun', () => {
  const target = {
    id: 'enemy_1',
    position: { x: 0, y: 0, z: -25 },
    stance: StanceState.STANDING,
    alive: true,
  };

  const headHit = raycastPlayerHitboxes(
    { x: 0, y: 1.6, z: -15 },
    { x: 0, y: 0, z: -1 },
    100,
    [target]
  );
  assert.ok(headHit, 'Ray intersects target');
  assert.equal(headHit.isHeadshot, true, 'Head level ray registers headshot');

  const bodyHit = raycastPlayerHitboxes(
    { x: 0, y: 1.0, z: -15 },
    { x: 0, y: 0, z: -1 },
    100,
    [target]
  );
  assert.ok(bodyHit, 'Ray intersects torso');
  assert.equal(bodyHit.isHeadshot, false, 'Torso level ray registers body hit, not headshot');

  const dirs = generateShotDirections(
    { x: 0, y: 0, z: -1 },
    WEAPONS.shotgun,
    false,
    false,
    42
  );
  assert.equal(dirs.length, 13, 'Shotgun generates 13 pellet rays');

  const shooter = {
    id: 'p1',
    name: 'ALPHA',
    team: 'alpha' as const,
    position: { x: 0, y: 1.6, z: -10 },
    stance: StanceState.STANDING,
    health: 100,
    maxHealth: 100,
    alive: true,
    spawnProtectedUntilMs: 0,
    kills: 0,
    deaths: 0,
    score: 0,
    respawnAtMs: 0,
  };
  const blockedEnemy = {
    id: 'p2',
    name: 'OMEGA',
    team: 'omega' as const,
    position: { x: 0, y: 1.6, z: 10 },
    stance: StanceState.STANDING,
    health: 100,
    maxHealth: 100,
    alive: true,
    spawnProtectedUntilMs: 0,
    kills: 0,
    deaths: 0,
    score: 0,
    respawnAtMs: 0,
  };

  const blockedOutcome = CombatSystem.resolveAuthoritativeShot(
    shooter,
    [shooter, blockedEnemy],
    'sniper_rifle',
    { x: 0, y: 0, z: 1 },
    true,
    1,
    NEON_FOUNDRY_MAP,
    GameMode.FFA,
    false,
    1000,
    3000,
    DEFAULT_MATCH_RULES
  );
  assert.equal(blockedOutcome.hitsByTarget.length, 0, 'Central monolith blocks shot through wall');
  assert.equal(blockedEnemy.health, 100);
});

test('Expansion: Gamepad radial deadzone math, response curves, and drift calibration', () => {
  // Stick resting inside deadzone returns exact zero
  const inside = applyRadialDeadzoneAndCurve(0.06, -0.05, 0.12, 0.95, 'linear');
  assert.equal(inside.x, 0);
  assert.equal(inside.y, 0);

  // Full deflection reaches magnitude 1.0
  const full = applyRadialDeadzoneAndCurve(1.0, 0, 0.1, 0.95, 'linear');
  assert.equal(full.x, 1.0);
  assert.equal(full.y, 0);

  // Exponential curve provides finer micro-aim precision at low deflection than linear
  const linMid = applyRadialDeadzoneAndCurve(0.4, 0, 0.1, 1.0, 'linear');
  const expMid = applyRadialDeadzoneAndCurve(0.4, 0, 0.1, 1.0, 'exponential');
  assert.ok(expMid.x < linMid.x, 'Exponential curve softens low-deflection micro-aim');

  // Calibration recommendation adds safety margin over observed resting drift
  const rec = recommendDeadzoneFromSamples([
    { x: 0.04, y: -0.03 },
    { x: 0.05, y: 0.04 },
  ]);
  assert.ok(
    rec.recommendedInnerDeadzone >= 0.08 && rec.recommendedInnerDeadzone <= 0.15,
    'Recommends safe deadzone above resting drift'
  );
});

test('Expansion: CustomMatchRules validation, headshots-only enforcement, and slide disable', () => {
  const sanitized = validateCustomMatchRules({
    damageMultiplier: 10.0, // One-shot mode
    headshotsOnly: true,
    slideMode: 'disabled',
    speedMultiplier: 1.4,
  });
  assert.equal(sanitized.damageMultiplier, 10);
  assert.equal(sanitized.headshotsOnly, true);
  assert.equal(sanitized.slideMode, 'disabled');
  assert.equal(sanitized.speedMultiplier, 1.4);

  // Sliding should be blocked when slideMode === 'disabled'
  const state = createInitialKinematicState({ x: -26, y: 0, z: -20, yaw: 0 });
  for (let i = 0; i < 15; i++) {
    stepPlayerMovement(
      state,
      {
        seq: i + 1,
        dt: 0.02,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: true,
        ads: false,
        yaw: 0,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP,
      1.0,
      sanitized
    );
  }
  assert.notEqual(
    state.stance,
    StanceState.SLIDING,
    'Player cannot slide when slideMode is disabled'
  );
});

test('Expansion: ProgressionManager tracks genuine eliminations, challenges, and unlocks', () => {
  let profile = ProgressionManager.resetCareer();
  const initialXp = profile.xp;

  profile = ProgressionManager.recordElimination(profile, 'sniper_rifle', true, 1);
  assert.ok(profile.xp > initialXp, 'Elimination awards XP');
  assert.equal(profile.eliminations, 1);
  assert.equal(profile.headshots, 1);
  assert.equal(profile.weaponKills.sniper_rifle, 1);

  // Award credits via match completion and unlock a cosmetic
  profile = ProgressionManager.recordMatchEnd(profile, {
    mode: GameMode.FFA,
    mapName: 'NEON FOUNDRY',
    won: true,
    kills: 5,
    deaths: 1,
    headshots: 2,
    shotsFired: 20,
    shotsHit: 12,
    score: 500,
    durationSec: 120,
  });
  profile.credits += 300;
  const beforeCredits = profile.credits;
  const unlockRes = ProgressionManager.unlockOrEquipCosmetic(profile, 'wrap_neon_pulse');
  assert.equal(unlockRes.status, 'unlocked_and_equipped');
  assert.ok(unlockRes.profile.unlockedCosmetics.includes('wrap_neon_pulse'));
  assert.equal(unlockRes.profile.equipped.weapon_skin, 'wrap_neon_pulse');
  assert.equal(unlockRes.profile.credits, beforeCredits - 200);
});

test('Transformation Directive: 4 complete playable maps (including 10x NEO-CYBERIA 1999) and 75-degree default FOV', () => {
  assert.equal(DEFAULT_SETTINGS.fov, 75, 'Default vertical FOV must be preserved at 75 degrees');
  assert.equal(MAP_LIST.length, 4, 'All 4 arena maps are registered in MAP_LIST');

  // Verify NEO-CYBERIA 1999 is >10x larger in area than the 120x120 base maps (400x400 = 160,000 m² vs 14,400 m² = 11.1x)
  const baseArea = NEON_FOUNDRY_MAP.sizeX * NEON_FOUNDRY_MAP.sizeZ;
  const cyberiaArea = CYBERIA_1999_MAP.sizeX * CYBERIA_1999_MAP.sizeZ;
  assert.ok(
    cyberiaArea >= baseArea * 10,
    `NEO-CYBERIA 1999 area (${cyberiaArea}) must be at least 10x base map area (${baseArea})`
  );
  assert.ok(
    CYBERIA_1999_MAP.colliders.length >= 65,
    `Expected >= 65 buildings/structures in NEO-CYBERIA 1999, got ${CYBERIA_1999_MAP.colliders.length}`
  );
  const cyberiaRamps = CYBERIA_1999_MAP.colliders.filter((c) => c.isRamp);
  assert.ok(
    cyberiaRamps.length >= 16,
    `Expected >= 16 walkable ramps in NEO-CYBERIA 1999, got ${cyberiaRamps.length}`
  );

  for (const mapDef of [NEON_FOUNDRY_MAP, DUSTLINE_OUTPOST_MAP, SKYPORT_TERMINAL_MAP, CYBERIA_1999_MAP]) {
    const resolved = getMapById(mapDef.id);
    assert.equal(resolved.id, mapDef.id);
    assert.ok(resolved.colliders.length >= 25, `${mapDef.name} has rich structural colliders`);
    assert.ok(resolved.spawns.length >= 8, `${mapDef.name} has team and FFA spawn points`);
    assert.ok(resolved.theme, `${mapDef.name} defines a visual theme`);

    // Step movement on each map from its primary spawn point
    const sp = resolved.spawns[0];
    const kin = createInitialKinematicState({ x: sp.x, y: sp.y, z: sp.z, yaw: sp.yaw });
    stepPlayerMovement(
      kin,
      {
        seq: 1,
        dt: 0.02,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: sp.yaw,
        pitch: 0,
      },
      resolved
    );
    assert.ok(kin.isGrounded, `Player remains grounded on ${mapDef.name} spawn floor`);
  }
});

test('Smart Aiming Feedback: evaluateTargetAcquisition distinguishes normal, target_acquired, headshot, out_of_range, and wall occlusion', () => {
  const targets = [
    {
      id: 'visible_near',
      position: { x: 0, y: 0, z: -22 },
      stance: StanceState.STANDING,
      alive: true,
    },
    {
      id: 'visible_far',
      position: { x: 34, y: 3.0, z: 18 },
      stance: StanceState.STANDING,
      alive: true,
    },
    {
      id: 'behind_wall',
      position: { x: 0, y: 0, z: 12 }, // Behind central reactor core at z=0
      stance: StanceState.STANDING,
      alive: true,
    },
  ];

  // 1. Aiming at visible near target torso with Shotgun (effective range 15m -> distance is 10m -> target_acquired)
  const nearTorso = evaluateTargetAcquisition(
    { x: 0, y: 1.1, z: -12 },
    { x: 0, y: 0, z: -1 },
    WEAPONS.shotgun.falloffEndDist,
    WEAPONS.shotgun.maxRange,
    targets,
    NEON_FOUNDRY_MAP
  );
  assert.equal(nearTorso.state, 'target_acquired');
  assert.equal(nearTorso.targetId, 'visible_near');
  assert.equal(nearTorso.isHeadshot, false);
  assert.equal(nearTorso.inEffectiveRange, true);

  // 2. Aiming at visible near target head -> target_acquired + isHeadshot = true
  const nearHead = evaluateTargetAcquisition(
    { x: 0, y: 1.56, z: -12 },
    { x: 0, y: 0, z: -1 },
    WEAPONS.assault_rifle.falloffEndDist,
    WEAPONS.assault_rifle.maxRange,
    targets,
    NEON_FOUNDRY_MAP
  );
  assert.equal(nearHead.state, 'target_acquired');
  assert.equal(nearHead.targetId, 'visible_near');
  assert.equal(nearHead.isHeadshot, true);

  // 3. Aiming at visible far target (36m away along East Catwalk) with Shotgun (effective range 15m) -> out_of_range
  const farShotgun = evaluateTargetAcquisition(
    { x: 34, y: 4.1, z: -18 },
    { x: 0, y: 0, z: 1 },
    WEAPONS.shotgun.falloffEndDist,
    WEAPONS.shotgun.maxRange,
    targets,
    NEON_FOUNDRY_MAP
  );
  assert.equal(farShotgun.state, 'out_of_range');
  assert.equal(farShotgun.targetId, 'visible_far');
  assert.equal(farShotgun.inEffectiveRange, false);

  // 4. Same far target (36m away) with Sniper Rifle (effective range 180m) -> target_acquired
  const farSniper = evaluateTargetAcquisition(
    { x: 34, y: 4.1, z: -18 },
    { x: 0, y: 0, z: 1 },
    WEAPONS.sniper_rifle.falloffEndDist,
    WEAPONS.sniper_rifle.maxRange,
    targets,
    NEON_FOUNDRY_MAP
  );
  assert.equal(farSniper.state, 'target_acquired');
  assert.equal(farSniper.inEffectiveRange, true);

  // 5. Aiming at target behind central reactor wall -> occluded (never target_acquired through wall!)
  const occludedRes = evaluateTargetAcquisition(
    { x: 0, y: 1.2, z: -12 },
    { x: 0, y: 0, z: 1 },
    WEAPONS.sniper_rifle.falloffEndDist,
    WEAPONS.sniper_rifle.maxRange,
    targets,
    NEON_FOUNDRY_MAP
  );
  assert.equal(occludedRes.state, 'occluded');
  assert.equal(occludedRes.inEffectiveRange, false);
});

test('Prediction & Reconciliation: multi-turn yaw normalization and cloneKinematicState preserve exact trajectory', () => {
  // Rotating 3 full turns (6*PI + PI/4) must produce identical movement to PI/4
  const stateA = createInitialKinematicState({ x: 0, y: 0, z: -25, yaw: Math.PI / 4 });
  const stateB = createInitialKinematicState({
    x: 0,
    y: 0,
    z: -25,
    yaw: Math.PI * 6 + Math.PI / 4,
  });

  for (let i = 1; i <= 20; i++) {
    stepPlayerMovement(
      stateA,
      {
        seq: i,
        dt: 1 / 60,
        forward: 1,
        right: 0.5,
        jump: false,
        sprint: true,
        crouch: false,
        slide: i === 10,
        ads: false,
        yaw: Math.PI / 4,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP
    );
    stepPlayerMovement(
      stateB,
      {
        seq: i,
        dt: 1 / 60,
        forward: 1,
        right: 0.5,
        jump: false,
        sprint: true,
        crouch: false,
        slide: i === 10,
        ads: false,
        yaw: Math.PI * 6 + Math.PI / 4,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP
    );
  }

  const cloned = cloneKinematicState(stateA);
  assert.ok(Math.abs(stateA.position.x - stateB.position.x) < 1e-6);
  assert.ok(Math.abs(stateA.position.z - stateB.position.z) < 1e-6);
  assert.equal(cloned.stance, stateA.stance);
  assert.equal(cloned.slideTimer, stateA.slideTimer);
});

test('3D Models & CharacterAnimator: 4 distinct weapons, 4 operative variants, and 15-state animation engine', async () => {
  const { createWeaponModel, createCharacterModel } = await import('../world/ProceduralModels');
  const { CharacterAnimator, createInitialActorAnimRuntime } = await import(
    '../world/CharacterAnimator'
  );

  // 1. Verify all 4 weapons construct distinct multi-part rigs with movable magazine, bolt/pump, and left hand
  for (const wid of ['assault_rifle', 'smg', 'sniper_rifle', 'shotgun'] as const) {
    const rig = createWeaponModel(wid);
    assert.ok(rig.group, `${wid} builds root group`);
    assert.ok(rig.muzzleFlash, `${wid} builds multi-plane muzzle flash`);
    assert.ok(rig.magazineMesh, `${wid} builds detachable magazine/shell group`);
    assert.ok(rig.boltOrPumpMesh, `${wid} builds movable bolt/charging handle/pump group`);
    assert.ok(rig.leftHandGroup, `${wid} builds articulated support hand group`);
    assert.ok(rig.group.children.length >= 12, `${wid} has detailed multi-part components`);
  }

  // 2. Verify all 4 character archetypes construct complete articulated hierarchies
  for (const arch of ['stationary', 'strafer', 'charger', 'flanker'] as const) {
    const charRig = createCharacterModel('omega', arch);
    assert.ok(charRig.root, `${arch} has root group`);
    assert.ok(charRig.headGroup, `${arch} has headGroup`);
    assert.ok(charRig.leftArm && charRig.rightArm, `${arch} has upper arms`);
    assert.ok(charRig.leftForearm && charRig.rightForearm, `${arch} has elbow forearm groups`);
    assert.ok(charRig.leftLeg && charRig.rightLeg, `${arch} has upper legs`);
    assert.ok(charRig.leftLowerLeg && charRig.rightLowerLeg, `${arch} has knee lower-leg groups`);
  }

  // 3. Verify CharacterAnimator transitions smoothly across IDLE -> SPRINT -> SLIDE -> DEATH
  const actorRig = createCharacterModel('alpha', 'stationary');
  const animRuntime = createInitialActorAnimRuntime();
  animRuntime.respawnTimer = 0;

  // Step IDLE
  CharacterAnimator.updateActorAnimation(actorRig, animRuntime, {
    dt: 0.05,
    alive: true,
    koTimer: 0,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 0,
  });
  assert.equal(animRuntime.state, 'IDLE');

  // Step SPRINT
  animRuntime.stateHoldTimer = 0;
  CharacterAnimator.updateActorAnimation(actorRig, animRuntime, {
    dt: 0.05,
    alive: true,
    koTimer: 0,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 9.5,
    isSprinting: true,
  });
  assert.equal(animRuntime.state, 'SPRINT');

  // Step SLIDE (step several frames so smooth Entry -> Active blend settles)
  animRuntime.stateHoldTimer = 0;
  for (let i = 0; i < 6; i++) {
    CharacterAnimator.updateActorAnimation(actorRig, animRuntime, {
      dt: 0.05,
      alive: true,
      koTimer: 0,
      stance: StanceState.SLIDING,
      worldY: 0,
      horizSpeed: 11.0,
    });
  }
  assert.equal(animRuntime.state, 'SLIDE');
  assert.ok(
    Math.abs(actorRig.bodyGroup.scale.y - 1) < 0.01,
    'Slide preserves 1.0 anatomical body scale (no squash)'
  );
  assert.ok(
    actorRig.bodyGroup.position.y >= -0.02,
    'Slide keeps character root above ground (no underground sink)'
  );
  assert.ok(actorRig.hipsBone, 'Character rig defines hipsBone');
  assert.ok(
    actorRig.hipsBone.position.y < 0.65 && actorRig.hipsBone.position.y > 0.35,
    'Slide lowers pelvis anatomically via skeletal rig while staying above floor'
  );

  // Step DEATH
  CharacterAnimator.updateActorAnimation(actorRig, animRuntime, {
    dt: 0.05,
    alive: false,
    koTimer: 0.1,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 0,
  });
  assert.equal(animRuntime.state, 'DEATH');
  assert.ok(actorRig.bodyGroup.rotation.x < -0.3, 'Death state collapses character backward');
});

test('ArenaBuilder: Modular architectural InstancedMesh system for walls, octagonal pillars, crates, and barricades', async () => {
  const THREE = await import('three');
  const { ArenaBuilder } = await import('../world/ArenaBuilder');

  const scene = new THREE.Scene();
  const mockRenderer = {
    capabilities: { getMaxAnisotropy: () => 4 },
  } as unknown as import('three').WebGLRenderer;

  const built = ArenaBuilder.buildArena(scene, mockRenderer, NEON_FOUNDRY_MAP, 'high', false);
  assert.ok(scene.children.includes(built.arenaGroup), 'Arena group mounted in scene');

  const instancedMeshes = built.arenaGroup.children.filter(
    (ch): ch is import('three').InstancedMesh => (ch as import('three').InstancedMesh).isInstancedMesh === true
  );
  assert.ok(
    instancedMeshes.length >= 8,
    `Expected at least 8 modular InstancedMesh batches, found ${instancedMeshes.length}`
  );

  const totalInstances = instancedMeshes.reduce((sum, im) => sum + im.count, 0);
  assert.ok(
    totalInstances >= 250,
    `Expected >= 250 modular architectural instances across walls, pillars, and cover, found ${totalInstances}`
  );

  built.dispose();
  assert.equal(scene.children.includes(built.arenaGroup), false, 'dispose() removes arenaGroup cleanly');
});

test('Mobile Touch Input: Multi-touch state isolation, look delta consumption, and reset safety', async () => {
  const { TouchInputState } = await import('../input/InputManager');
  const touch = new TouchInputState();

  let resetCalled = 0;
  const unsub = touch.registerResetListener(() => {
    resetCalled += 1;
  });

  // Simultaneous movement + look + fire + ADS
  touch.markTouchActivity();
  assert.equal(touch.active, true);
  assert.equal(touch.isRecentTouch(500), true, 'Marks recent touch activity to block synthesized mousedown');

  touch.moveForward = 0.92;
  touch.moveRight = -0.25;
  touch.sprint = true;
  touch.lookDeltaX = 42.5;
  touch.lookDeltaY = -18.0;
  touch.fireHeld = true;
  touch.fireJustPressed = true;
  touch.adsHeld = true;
  touch.crouchToggled = true;

  const look1 = touch.consumeFrameLook();
  assert.equal(look1.dx, 42.5);
  assert.equal(look1.dy, -18.0);

  // Subsequent frame look delta is zeroed after consumption while movement & fire stay held
  const look2 = touch.consumeFrameLook();
  assert.equal(look2.dx, 0);
  assert.equal(look2.dy, 0);
  assert.equal(touch.moveForward, 0.92);
  assert.equal(touch.fireHeld, true);

  // Clearing all touch state resets all held vectors and triggers visual reset listener
  touch.clearAll();
  assert.equal(touch.moveForward, 0);
  assert.equal(touch.moveRight, 0);
  assert.equal(touch.sprint, false);
  assert.equal(touch.fireHeld, false);
  assert.equal(touch.adsHeld, false);
  assert.equal(touch.crouchToggled, false);
  assert.equal(resetCalled, 1);

  unsub();

  // Verify quarter-screen ~90-degree (PI/2) camera turn calibration across mobile viewports
  const {
    getCalibratedTouchRadiansPerPx,
    getActiveTouchLayout,
    detectTouchLayoutOverlaps,
    TOUCH_LAYOUT_PRESETS,
  } = await import('../core/SettingsManager');
  for (const vw of [360, 390, 412, 800, 844]) {
    const radPerPx = getCalibratedTouchRadiansPerPx(vw);
    const quarterDragPx = vw * 0.25;
    const yawTurnAt1x = quarterDragPx * radPerPx;
    const yawTurnAtDefault = yawTurnAt1x * DEFAULT_SETTINGS.touch.touchLookSensitivity;
    assert.ok(
      yawTurnAt1x >= Math.PI * 0.45 && yawTurnAt1x <= Math.PI * 0.55,
      `Quarter-screen swipe on ${vw}px viewport produces ~90 deg (PI/2 rad) at 1.0x, got ${yawTurnAt1x.toFixed(3)} rad`
    );
    assert.ok(
      yawTurnAtDefault >= Math.PI * 0.55,
      `Default touch sensitivity (${DEFAULT_SETTINGS.touch.touchLookSensitivity}x) produces responsive >100 deg turn per quarter-screen swipe on ${vw}px`
    );
  }

  // Verify 4 HUD preset slots and 14 movable controls & HUD widgets have zero default overlaps
  for (const presetId of ['classic', 'competitive', 'claw', 'custom'] as const) {
    const layout = getActiveTouchLayout({
      ...DEFAULT_SETTINGS.touch,
      preset: presetId,
    });
    const keys = Object.keys(layout);
    assert.equal(keys.length, 14, `Preset ${presetId} defines all 14 movable HUD elements`);
    const overlaps = detectTouchLayoutOverlaps(layout);
    assert.equal(
      overlaps.length,
      0,
      `Default preset ${presetId} has 0 overlapping interactive buttons`
    );
  }

  // Verify overlap detector catches two buttons placed on top of each other
  const collidingLayout = {
    ...TOUCH_LAYOUT_PRESETS.classic,
    ads: { ...TOUCH_LAYOUT_PRESETS.classic.fire },
  };
  const detected = detectTouchLayoutOverlaps(collidingLayout);
  assert.equal(
    detected.some((pair) => pair.a === 'fire' || pair.b === 'fire'),
    true,
    'Detects fire overlap'
  );
  assert.equal(
    detected.some((pair) => pair.a === 'ads' || pair.b === 'ads'),
    true,
    'Detects ads overlap'
  );
});

test('Slide Duct Traversal & Collision Debug: single-press slide persists without holding key and passes under 1.3m duct', async () => {
  // Position player south of West Slide Duct (x = -20, z = -3.8) facing North (yaw = PI -> +Z)
  const state = createInitialKinematicState({ x: -20, y: 0, z: -3.8, yaw: Math.PI });

  // 1. Accelerate to sprint speed towards the 1.3m overhead duct at z in [-1.5, 1.5]
  for (let i = 1; i <= 12; i++) {
    stepPlayerMovement(
      state,
      {
        seq: i,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: Math.PI,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP
    );
  }

  // 2. Single-frame Shift/Slide tap (slide: true for 1 tick ONLY, then slide: false, crouch: false)
  stepPlayerMovement(
    state,
    {
      seq: 13,
      dt: 1 / 60,
      forward: 1,
      right: 0,
      jump: false,
      sprint: true,
      crouch: false,
      slide: true,
      ads: false,
      yaw: Math.PI,
      pitch: 0,
    },
    NEON_FOUNDRY_MAP
  );
  assert.equal(state.stance, StanceState.SLIDING, 'Single-press slide enters SLIDING');

  // 3. Continue with slide: false and crouch: false for 35 ticks (~0.58s) through the duct
  for (let i = 14; i <= 48; i++) {
    stepPlayerMovement(
      state,
      {
        seq: i,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: false,
        crouch: false,
        slide: false,
        ads: false,
        yaw: Math.PI,
        pitch: 0,
      },
      NEON_FOUNDRY_MAP
    );
  }

  assert.equal(
    state.stance,
    StanceState.SLIDING,
    'Slide persists across subsequent frames even after releasing the slide key'
  );
  assert.ok(
    state.position.z > 0.5,
    `Player slides smoothly through the 1.3m West Slide Duct (z=${state.position.z.toFixed(2)})`
  );

  // Verify ArenaBuilder.buildCollisionDebugGroup creates wireframe visualization
  const { ArenaBuilder } = await import('../world/ArenaBuilder');
  const dbg = ArenaBuilder.buildCollisionDebugGroup(NEON_FOUNDRY_MAP);
  assert.ok(
    dbg.group.children.length > NEON_FOUNDRY_MAP.colliders.length,
    'Collision debug group includes wireframes for all static colliders, ramps, ducts, and player box'
  );
  dbg.dispose();
});

test('Armory & Loadouts: 27 weapons across 6 categories, 10 loadout presets, and 3D viewmodel rigs for every weapon', async () => {
  const {
    ALL_WEAPONS_LIST,
    DEFAULT_LOADOUT_PRESETS,
    LEGACY_WEAPON_IDS,
    WEAPON_CATEGORIES,
    WEAPONS,
  } = await import('../../shared/weapons');
  const { createWeaponModel } = await import('../world/ProceduralModels');
  const { getActiveLoadoutPreset, getActiveLoadoutSlots } = await import(
    '../core/SettingsManager'
  );

  assert.equal(LEGACY_WEAPON_IDS.length, 27, 'Preserves all 27 legacy weapon IDs');
  assert.equal(
    ALL_WEAPONS_LIST.length,
    Object.keys(WEAPONS).length,
    'Armory catalog matches WEAPONS registry count'
  );
  assert.equal(WEAPON_CATEGORIES.length, 10, 'Armory defines 10 weapon categories');
  assert.equal(DEFAULT_LOADOUT_PRESETS.length, 10, 'Defines 10 complete weapon loadout presets');

  for (const preset of DEFAULT_LOADOUT_PRESETS) {
    assert.equal(preset.slots.length, 4, `${preset.name} has 4 weapon slots`);
    for (const slotId of preset.slots) {
      assert.ok(WEAPONS[slotId], `${preset.name} slot ${slotId} exists in WEAPONS`);
    }
  }

  for (const w of ALL_WEAPONS_LIST) {
    assert.ok(w.bodyDamage > 0 && w.headshotDamage >= w.bodyDamage, `${w.name} has valid damage`);
    assert.ok(w.magazineSize > 0 && w.reserveAmmo >= w.magazineSize, `${w.name} has valid ammo`);
    const rig = createWeaponModel(w.id);
    assert.ok(rig.group.children.length >= 6, `${w.name} builds multi-mesh 3D viewmodel rig`);
    assert.ok(rig.magazineMesh && rig.boltOrPumpMesh && rig.leftHandGroup, `${w.name} has animated rig nodes`);
  }

  const defaultPreset = getActiveLoadoutPreset(DEFAULT_SETTINGS);
  assert.equal(defaultPreset.id, 'preset_10');
  assert.deepEqual(getActiveLoadoutSlots(DEFAULT_SETTINGS), [
    'assault_rifle',
    'smg',
    'sniper_rifle',
    'shotgun',
  ]);
});

test('Third-Person Opponent Rig: full-scale weapon, two-handed grip, and FIRE / RELOAD / SWITCH animations', async () => {
  const THREE = await import('three');
  const { createCharacterModel, updateCharacterWeaponProp } = await import(
    '../world/ProceduralModels'
  );
  const { CharacterAnimator, createInitialActorAnimRuntime } = await import(
    '../world/CharacterAnimator'
  );

  const rig = createCharacterModel('omega', 'strafer');
  const anim = createInitialActorAnimRuntime();
  anim.respawnTimer = 0;

  updateCharacterWeaponProp(rig, 'ak47');
  assert.ok(rig.tpWeaponGroup, 'Mounts full 3D weapon group on third-person character');
  assert.ok(
    rig.tpWeaponGroup!.scale.x >= 0.92,
    `Third-person weapon is full-sized (scale=${rig.tpWeaponGroup!.scale.x})`
  );
  assert.ok(rig.tpMuzzleFlash, 'Exposes third-person muzzle flash node');
  assert.ok(rig.tpMagazineMesh, 'Exposes third-person magazine mesh for reload animation');
  assert.ok(rig.tpBoltOrPumpMesh, 'Exposes third-person bolt/pump mesh for cycling animation');

  // Verify no disembodied first-person hand meshes remain inside the third-person weapon prop
  let foundDisembodiedHand = false;
  rig.tpWeaponGroup!.traverse((child) => {
    if (
      child.name === 'LEFT_HAND' ||
      child.name === 'RIGHT_HAND' ||
      child.name === 'RIGHT_FOREARM'
    ) {
      foundDisembodiedHand = true;
    }
  });
  assert.equal(
    foundDisembodiedHand,
    false,
    'Strips disembodied first-person hands from third-person weapon prop'
  );

  // Settle into two-handed IDLE pose
  for (let i = 0; i < 30; i++) {
    CharacterAnimator.updateActorAnimation(rig, anim, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 0,
      weaponId: 'ak47',
    });
  }
  rig.root.updateMatrixWorld(true);

  const leftHandWorld = new THREE.Vector3();
  const rightHandWorld = new THREE.Vector3();
  const gunWorld = new THREE.Vector3();
  rig.leftHand.getWorldPosition(leftHandWorld);
  rig.rightHand.getWorldPosition(rightHandWorld);
  rig.gunProp.getWorldPosition(gunWorld);

  assert.ok(
    leftHandWorld.y > 1.08 && rightHandWorld.y > 1.08,
    `Both hands are raised at chest height to grip weapon (L.y=${leftHandWorld.y.toFixed(2)}, R.y=${rightHandWorld.y.toFixed(2)})`
  );
  assert.ok(
    leftHandWorld.x > -0.08,
    `Left hand reaches across the chest onto the front handguard (L.x=${leftHandWorld.x.toFixed(2)})`
  );
  assert.ok(
    leftHandWorld.z < rightHandWorld.z - 0.12,
    `Left hand grips forward on barrel/handguard ahead of right pistol-grip hand (L.z=${leftHandWorld.z.toFixed(2)}, R.z=${rightHandWorld.z.toFixed(2)})`
  );

  // Test FIRE animation: muzzle flash visible, recoil kickback, and bolt reciprocation
  const baseGunZ = rig.gunProp.position.z;
  const baseBoltZ = rig.tpBaseBoltPos!.z;
  anim.fireTimer = 0.12;
  CharacterAnimator.updateActorAnimation(rig, anim, {
    dt: 1 / 60,
    alive: true,
    koTimer: 0,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 0,
    weaponId: 'ak47',
  });
  assert.equal(rig.tpMuzzleFlash!.visible, true, 'Third-person muzzle flash illuminates on FIRE');
  assert.ok(
    rig.gunProp.position.z > baseGunZ,
    'Weapon prop kicks rearward during third-person FIRE'
  );
  assert.ok(
    rig.tpBoltOrPumpMesh!.position.z > baseBoltZ,
    'Weapon bolt reciprocates rearward during third-person FIRE'
  );

  // Test RELOAD animation: magazine drops down with left hand in stage 1, then racks bolt in stage 3
  anim.fireTimer = 0;
  anim.reloadProgress = 0.2;
  const baseMagY = rig.tpBaseMagPos!.y;
  CharacterAnimator.updateActorAnimation(rig, anim, {
    dt: 1 / 60,
    alive: true,
    koTimer: 0,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 0,
    isReloading: true,
    weaponId: 'ak47',
  });
  assert.ok(
    rig.tpMagazineMesh!.position.y < baseMagY - 0.08,
    'Third-person magazine is pulled down out of receiver by left hand during RELOAD stage 1'
  );

  anim.reloadProgress = 0.85;
  CharacterAnimator.updateActorAnimation(rig, anim, {
    dt: 1 / 60,
    alive: true,
    koTimer: 0,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 0,
    isReloading: true,
    weaponId: 'ak47',
  });
  assert.ok(
    rig.tpBoltOrPumpMesh!.position.z > baseBoltZ + 0.03,
    'Third-person charging handle racks rearward during RELOAD stage 3'
  );

  // Test SWITCH animation: weapon lowers toward holster/sling and draws back up
  anim.reloadProgress = 0;
  anim.switchTimer = 0.22;
  for (let i = 0; i < 6; i++) {
    CharacterAnimator.updateActorAnimation(rig, anim, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 0,
      isReloading: false,
      weaponId: 'm1014',
    });
  }
  assert.ok(
    rig.gunProp.position.y < 1.15,
    `Weapon dips down during third-person weapon SWITCH animation (y=${rig.gunProp.position.y.toFixed(2)})`
  );
});

test('Auto Aim & Close-Range Auto Fire: balanced short-range assist, LOS wall checks, and complete disable when off', () => {
  // 1. Default settings have Auto Aim and Auto Fire enabled by default
  assert.equal(DEFAULT_SETTINGS.autoAim, true, 'Auto Aim should be enabled by default');
  assert.equal(DEFAULT_SETTINGS.autoFire, true, 'Auto Fire should be enabled by default');
  assert.equal(
    DEFAULT_SETTINGS.touch.autoFireMode,
    'close_range',
    'Touch autoFireMode should default to close_range'
  );

  const openMap = {
    ...NEON_FOUNDRY_MAP,
    colliders: [],
  };

  // Player at origin looking along -Z (yaw = 0, pitch = 0), eye height 1.55m
  const eyeOrigin = { x: 0, y: 1.55, z: 0 };
  // Enemy slightly to the right (x = 0.65m) and 6m ahead (z = -6m)
  const closeEnemy = {
    id: 'enemy-close',
    position: { x: 0.65, y: 0, z: -6 },
    stance: StanceState.STANDING,
    alive: true,
  };

  // 2. Subtle short-range Auto Aim gently nudges yaw toward the enemy without snapping
  const assistOn = computeCloseRangeAimAssist(
    true,
    eyeOrigin,
    0,
    0,
    1 / 60,
    [closeEnemy],
    openMap,
    { isAds: false, manualLookActive: true }
  );
  assert.equal(assistOn.targetId, 'enemy-close');
  // Enemy is at +X (right of forward -Z), which corresponds to negative yaw in Three.js YXZ
  assert.ok(assistOn.deltaYaw < 0, 'Auto Aim should gently nudge yaw toward right-side enemy');
  assert.ok(
    Math.abs(assistOn.deltaYaw) < 0.03,
    'Auto Aim nudge per frame must remain subtle and never snap like an aimbot'
  );

  // 3. When Auto Aim is disabled, aim assistance stops completely
  const assistOff = computeCloseRangeAimAssist(
    false,
    eyeOrigin,
    0,
    0,
    1 / 60,
    [closeEnemy],
    openMap,
    { isAds: false, manualLookActive: true }
  );
  assert.equal(assistOff.deltaYaw, 0, 'Disabled Auto Aim must produce zero yaw adjustment');
  assert.equal(assistOff.deltaPitch, 0, 'Disabled Auto Aim must produce zero pitch adjustment');
  assert.equal(assistOff.targetId, null);

  // 4. Beyond short range (> 14m), Auto Aim does not activate
  const farEnemy = {
    id: 'enemy-far',
    position: { x: 0.8, y: 0, z: -18 },
    stance: StanceState.STANDING,
    alive: true,
  };
  const assistFar = computeCloseRangeAimAssist(
    true,
    eyeOrigin,
    0,
    0,
    1 / 60,
    [farEnemy],
    openMap
  );
  assert.equal(assistFar.deltaYaw, 0, 'Auto Aim must not pull crosshair toward distant enemies');
  assert.equal(assistFar.deltaPitch, 0);

  // 5. Wall occlusion blocks both Auto Aim and Auto Fire
  const blockedMap = {
    ...NEON_FOUNDRY_MAP,
    colliders: [
      {
        id: 'wall-between',
        minX: -4,
        minY: 0,
        minZ: -3.2,
        maxX: 4,
        maxY: 4,
        maxZ: -2.8,
        color: 0x334155,
        material: 'concrete' as const,
      },
    ],
  };
  const assistBlocked = computeCloseRangeAimAssist(
    true,
    eyeOrigin,
    0,
    0,
    1 / 60,
    [closeEnemy],
    blockedMap
  );
  assert.equal(assistBlocked.deltaYaw, 0, 'Auto Aim must respect line-of-sight wall checks');

  // 6. Close-Range Auto Fire shoots when enemy is in close range, clearly in front, with clear LOS
  const centeredCloseEnemy = {
    id: 'enemy-front',
    position: { x: 0, y: 0, z: -5.5 },
    stance: StanceState.STANDING,
    alive: true,
  };
  const forwardDir = { x: 0, y: 0, z: -1 };
  const fireClear = evaluateCloseRangeAutoFire(
    true,
    eyeOrigin,
    forwardDir,
    [centeredCloseEnemy],
    openMap
  );
  assert.equal(fireClear.shouldFire, true, 'Auto Fire should trigger on close visible enemy in front');
  assert.equal(fireClear.targetId, 'enemy-front');

  // Blocked by wall -> must not auto fire
  const fireBlocked = evaluateCloseRangeAutoFire(
    true,
    eyeOrigin,
    forwardDir,
    [centeredCloseEnemy],
    blockedMap
  );
  assert.equal(fireBlocked.shouldFire, false, 'Auto Fire must not shoot through walls');

  // Beyond close range (> 9.5m) -> must not auto fire
  const mediumRangeEnemy = {
    id: 'enemy-medium',
    position: { x: 0, y: 0, z: -13 },
    stance: StanceState.STANDING,
    alive: true,
  };
  const fireMedium = evaluateCloseRangeAutoFire(
    true,
    eyeOrigin,
    forwardDir,
    [mediumRangeEnemy],
    openMap
  );
  assert.equal(
    fireMedium.shouldFire,
    false,
    'Close-Range Auto Fire must not automatically fire at medium/long range enemies'
  );
});

test('Remastered 92-Weapon Arsenal, Launcher Explosive Self-Damage, and NEO-CYBERIA 1999 Enterable Building Interiors', async () => {
  const { createWeaponModel } = await import('../world/ProceduralModels');
  const { CYBERIA_1999_MAP } = await import('../../shared/mapData');

  // 1. Verify all 92 weapons construct multi-part 3D rigs with >= 12 children and valid muzzle/magazine/bolt anchors
  for (const wid of Object.keys(WEAPONS) as (keyof typeof WEAPONS)[]) {
    const rig = createWeaponModel(wid);
    assert.ok(rig.group, `${wid} builds root group`);
    assert.ok(
      rig.group.children.length >= 12,
      `${wid} must have at least 12 detailed sub-parts (got ${rig.group.children.length})`
    );
    assert.ok(rig.magazineMesh, `${wid} has magazine/warhead mesh`);
    assert.ok(rig.boltOrPumpMesh, `${wid} has bolt/pump/breech mesh`);
  }

  // 2. Verify Explosive Launcher Self-Damage when blasting near oneself (sDist <= splashRadius)
  const shooter = {
    id: 'self_tester',
    name: 'LauncherHero',
    team: 'none' as const,
    position: { x: 0, y: 0, z: -15 },
    stance: StanceState.STANDING,
    health: 100,
    maxHealth: 100,
    alive: true,
    spawnProtectedUntilMs: 0,
    kills: 0,
    deaths: 0,
    score: 0,
    respawnAtMs: 0,
  };

  // Aim down at the floor 1.6m in front of shooter with RGS-50 (splashRadius = 5.5m)
  const aimDownForward = { x: 0, y: -0.7, z: -0.714 };
  const shot1 = CombatSystem.resolveAuthoritativeShot(
    shooter,
    [],
    'rgs50',
    aimDownForward,
    false,
    1,
    NEON_FOUNDRY_MAP,
    GameMode.FFA,
    false,
    1000,
    3000,
    undefined,
    { x: 0, y: 1.55, z: -15 }
  );

  assert.ok(shooter.health < 100, `Shooter must take explosive self-damage when blasting near feet (health=${shooter.health})`);
  assert.ok(
    shot1.hitsByTarget.some((h) => h.targetId === 'self_tester' && h.damageTotal > 0),
    'CombatSystem outcome must include self-damage hit confirmation'
  );

  // Second close-range blast should self-eliminate shooter without incrementing shooter.kills
  shooter.health = 40;
  CombatSystem.resolveAuthoritativeShot(
    shooter,
    [],
    'rgs50',
    aimDownForward,
    false,
    2,
    NEON_FOUNDRY_MAP,
    GameMode.FFA,
    false,
    2500,
    3000,
    undefined,
    { x: 0, y: 1.55, z: -15 }
  );
  assert.equal(shooter.health, 0, 'Close-range rocket blast at low HP must reduce shooter health to 0');
  assert.equal(shooter.alive, false, 'Self-eliminated shooter must be marked not alive');
  assert.equal(shooter.deaths, 1, 'Self-elimination must increment shooter deaths');
  assert.equal(shooter.kills, 0, 'Self-elimination must NOT increment shooter kills');

  // 3. Verify NEO-CYBERIA 1999 has enterable multi-room buildings with interior furniture & walkable doorways
  const colliderIds = new Set(CYBERIA_1999_MAP.colliders.map((c) => c.id));
  for (const requiredInteriorId of [
    'hq_holo_stage',
    'hq_w_reception_desk',
    'hq_w_conf_table',
    'hq_e_sec_console',
    'arcade_cab_row_1',
    'arcade_cafe_bar',
    'bank_teller_counter',
    'server_rack_1',
    'bank_cryo_core',
    'hotel_front_desk',
    'hotel_dj_stage',
    'station_kiosk_1',
    'monorail_car_1',
    'west_hab_counter_1',
    'east_mall_counter_1',
  ]) {
    assert.ok(
      colliderIds.has(requiredInteriorId),
      `CYBERIA_1999_MAP must include detailed building interior prop: ${requiredInteriorId}`
    );
  }

  // Walk a player through the East Street Doorway (x = -36 -> -43, z = -26) straight into the Retro Arcade Building interior
  const walkInState = createInitialKinematicState({
    x: -35,
    y: 0,
    z: -26,
    yaw: Math.PI / 2, // facing -X into the Arcade doorway at x = -38, z = -26
  });
  for (let step = 1; step <= 45; step++) {
    stepPlayerMovement(
      walkInState,
      {
        seq: step,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: Math.PI / 2,
        pitch: 0,
      },
      CYBERIA_1999_MAP
    );
  }
  assert.ok(
    walkInState.position.x < -39.2,
    `Player must be able to walk through the doorway inside the Retro Arcade building (x=${walkInState.position.x.toFixed(2)})`
  );
});

test('NEO-CYBERIA 1999 Full-City Reachability: players can traverse well past +-40m out to +-580m and enter Outer District Skyscraper Lobbies', () => {
  assert.equal(CYBERIA_1999_MAP.sizeX, 1200);
  assert.equal(CYBERIA_1999_MAP.sizeZ, 1200);

  // Verify Outer District Skyscraper Lobby props exist at +-150m
  const colliderIds = new Set(CYBERIA_1999_MAP.colliders.map((c) => c.id));
  for (const outerPropId of ['nw_tower_desk', 'ne_tower_desk', 'sw_tower_desk', 'se_tower_desk']) {
    assert.ok(colliderIds.has(outerPropId), `Missing outer district skyscraper interior prop: ${outerPropId}`);
  }

  // Sprint along the North-South Grand Avenue (x = 0) from z = -35 out past z = -150
  const state = createInitialKinematicState({
    x: 0,
    y: 0,
    z: -35,
    yaw: 0, // facing -Z along the avenue
  });

  for (let step = 1; step <= 700; step++) {
    stepPlayerMovement(
      state,
      {
        seq: step,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: 0,
        pitch: 0,
      },
      CYBERIA_1999_MAP
    );
  }

  assert.ok(
    state.position.z < -120,
    `Player must NOT be blocked at -40m and must reach outer cyber-city district (reached z=${state.position.z.toFixed(2)})`
  );
});

test('Marketplace & Animated Weapon Skins: N-Coins & Diamonds purchases, per-weapon skin switching, and Factory Remastered preservation', async () => {
  const { createWeaponModel } = await import('../world/ProceduralModels');
  const THREE = await import('three');

  // 1. Verify all 11 weapon skins (Factory Remastered + 10 Animated Skins) exist in WEAPON_SKIN_PALETTES and COSMETIC_CATALOG
  const skinCatalogItems = COSMETIC_CATALOG.filter((c) => c.category === 'weapon_skin');
  assert.ok(skinCatalogItems.length >= 11, `Expected >= 11 weapon skins in catalog, got ${skinCatalogItems.length}`);
  const paletteIds = new Set(WEAPON_SKIN_PALETTES.map((p) => p.id));
  for (const item of skinCatalogItems) {
    assert.ok(paletteIds.has(item.id), `Missing 3D palette definition for ${item.id}`);
  }

  // 2. Verify applying an animated skin and switching back to wrap_factory_slate preserves exact original factory materials
  const akRig = createWeaponModel('ak47');
  const originalColors: number[] = [];
  akRig.group.traverse((obj: unknown) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      originalColors.push(obj.material.color.getHex());
    }
  });
  assert.ok(originalColors.length > 5, 'AK47 model should have multiple StandardMaterial meshes');

  // Apply Hypernova Plasma animated skin
  applyWeaponSkinToGroup(akRig.group, 'wrap_hypernova_plasma');
  updateAnimatedWeaponSkinOnGroup(akRig.group, 'wrap_hypernova_plasma', 1.25);

  const plasmaColors: number[] = [];
  akRig.group.traverse((obj: unknown) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      plasmaColors.push(obj.material.color.getHex());
    }
  });
  assert.notDeepEqual(plasmaColors, originalColors, 'Animated skin should change mesh colors');

  // Switch back to Factory Remastered (wrap_factory_slate) -> must restore exact original custom remastered colors!
  applyWeaponSkinToGroup(akRig.group, 'wrap_factory_slate');
  const restoredColors: number[] = [];
  akRig.group.traverse((obj: unknown) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      restoredColors.push(obj.material.color.getHex());
    }
  });
  assert.deepEqual(
    restoredColors,
    originalColors,
    'Switching back to wrap_factory_slate must restore 100% of the original remastered gun colors'
  );

  // 3. Verify Marketplace purchasing with Diamonds and N-Coins, plus per-weapon skin equipping
  let profile = ProgressionManager.resetCareer();
  assert.equal(profile.credits, 0, 'Default guest profile starts with 0 N-Coins');
  assert.equal(profile.diamonds, 0, 'Default guest profile starts with 0 Diamonds');
  // Fund test profile explicitly before testing Marketplace deductions
  profile = { ...profile, credits: 5000, diamonds: 40000 };
  const initialDiamonds = profile.diamonds;

  // Unlock wrap_dragonfire_magma using Diamonds for ak47 specifically
  const resDiamond = ProgressionManager.unlockOrEquipCosmetic(
    profile,
    'wrap_dragonfire_magma',
    'diamonds',
    'ak47'
  );
  assert.equal(resDiamond.status, 'unlocked_and_equipped');
  profile = resDiamond.profile;
  assert.ok(profile.diamonds < initialDiamonds, 'Diamonds should be deducted');
  assert.equal(
    ProgressionManager.getEffectiveSkinForWeapon(profile, 'ak47'),
    'wrap_dragonfire_magma',
    'AK47 should have Dragonfire Magma equipped'
  );

  // Equip Factory Remastered specifically on m4a1 while ak47 keeps Dragonfire Magma
  profile = ProgressionManager.equipWeaponSkinForWeapon(profile, 'm4a1', 'wrap_factory_slate');
  assert.equal(ProgressionManager.getEffectiveSkinForWeapon(profile, 'm4a1'), 'wrap_factory_slate');
  assert.equal(ProgressionManager.getEffectiveSkinForWeapon(profile, 'ak47'), 'wrap_dragonfire_magma');

  // Purchase a Supply Bundle in Marketplace
  const bundle = MARKETPLACE_SUPPLY_BUNDLES[0];
  const bundleRes = ProgressionManager.purchaseSupplyBundle(profile, bundle.id);
  assert.equal(bundleRes.status, 'purchased');
});

test('Part 2 — Multiplayer 3P Weapon Forward Alignment & Vertical AimPitch Synchronization', async () => {
  const { createCharacterModel, updateCharacterWeaponProp, applyCharacterSkinToRig } =
    await import('../world/ProceduralModels');
  const { CharacterAnimator, createInitialActorAnimRuntime } = await import(
    '../world/CharacterAnimator'
  );

  const rig = createCharacterModel('alpha', 'strafer');
  const anim = createInitialActorAnimRuntime();
  anim.respawnTimer = 0;

  updateCharacterWeaponProp(rig, 'm4a1');
  applyCharacterSkinToRig(rig, 'skin_apex_striker');

  // Verify gunProp starts pointing straight forward along -Z (rotation.y === 0)
  assert.equal(
    Math.abs(rig.gunProp.rotation.y) < 1e-4,
    true,
    `Expected initial gunProp.rotation.y === 0, got ${rig.gunProp.rotation.y}`
  );

  // Step 40 frames in IDLE, WALK, ADS, and FIRE with zero pitch -> gunProp.rotation.y must remain 0 (never sideways/diagonal)
  for (const mode of ['IDLE', 'WALK', 'ADS', 'FIRE'] as const) {
    anim.fireTimer = mode === 'FIRE' ? 0.1 : 0;
    for (let i = 0; i < 30; i++) {
      CharacterAnimator.updateActorAnimation(rig, anim, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: mode === 'WALK' ? 5.5 : 0,
        isAds: mode === 'ADS',
        aimPitch: 0,
        weaponId: 'm4a1',
      });
    }
    assert.ok(
      Math.abs(rig.gunProp.rotation.y) < 0.02,
      `Third-person weapon must point straight forward along -Z in ${mode} (got rotation.y=${rig.gunProp.rotation.y.toFixed(4)})`
    );
  }

  // Verify positive aimPitch (looking UP in Three.js YXZ where forward.y = sin(pitch)) tilts torso & gun UP (+X rotation)
  for (let i = 0; i < 30; i++) {
    CharacterAnimator.updateActorAnimation(rig, anim, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 0,
      isAds: true,
      aimPitch: 0.5, // looking up ~28.6 deg
      weaponId: 'm4a1',
    });
  }
  const combinedPitchUp = rig.bodyGroup.rotation.x + rig.gunProp.rotation.x;
  assert.ok(
    combinedPitchUp > 0.35,
    `Positive aimPitch must tilt third-person weapon muzzle UPWARD (+X rotation), got combinedPitch=${combinedPitchUp.toFixed(3)}`
  );
});

test('Part 3 & Part 6 — Anti-Arbitrage Economy, One-Time Crates, Idempotency & 6-Digit Promotional Redeem Codes', async () => {
  const { EconomyManager } = await import('../../server/EconomyManager');

  // 1. Verify circular N-Coin -> Diamond bundle is completely removed from MARKETPLACE_SUPPLY_BUNDLES
  const hasDiamondCache = MARKETPLACE_SUPPLY_BUNDLES.some(
    (b) => b.id === 'bundle_diamond_cache' || (b.costType === 'coins' && b.rewardDiamonds > 0)
  );
  assert.equal(
    hasDiamondCache,
    false,
    'No Marketplace bundle may convert N-Coins into Diamonds (eliminates infinite currency loop)'
  );

  // 2. Verify Diamond -> N-Coin exchange grants 0 XP (never inflates player level)
  const ncoinVault = MARKETPLACE_SUPPLY_BUNDLES.find((b) => b.id === 'bundle_ncoin_vault');
  assert.ok(ncoinVault, 'bundle_ncoin_vault exists');
  assert.equal(ncoinVault!.costType, 'diamonds');
  assert.equal(ncoinVault!.rewardXp, 0, 'Currency exchange must never grant XP');

  // 3. Verify unlocking a paid cosmetic ALWAYS deducts currency even if level >= unlockLevel
  let profile = ProgressionManager.resetCareer();
  profile.level = 50; // High level
  profile.credits = 5000;
  const beforeCredits = profile.credits;
  const paidRes = ProgressionManager.unlockOrEquipCosmetic(
    profile,
    'char_foundry_hazard',
    'coins'
  );
  assert.equal(paidRes.status, 'unlocked_and_equipped');
  assert.ok(
    paidRes.profile.credits < beforeCredits,
    'Paid cosmetic must deduct N-Coins even when player level exceeds unlockLevel'
  );

  // 4. Verify Server-Authoritative EconomyManager: idempotency, one-time crate enforcement, and 6-digit redeem codes
  const economy = new EconomyManager();
  const testPlayerId = `TEST_OP_${Date.now()}`;
  const initialWallet = economy.getWallet(testPlayerId);
  assert.equal(initialWallet.credits, 0);
  assert.equal(initialWallet.diamonds, 0);
  // Fund test player wallet for purchase & idempotency checks
  initialWallet.credits = 2500;
  initialWallet.diamonds = 38500;

  // Idempotent purchase with same transactionId must only deduct once
  const txId = `tx_idem_${Date.now()}`;
  const p1 = await economy.purchaseOrEquipCosmetic({
    playerId: testPlayerId,
    cosmeticId: 'char_foundry_hazard',
    currency: 'coins',
    transactionId: txId,
  });
  assert.equal(p1.ok, true);
  const creditsAfterFirst = p1.wallet.credits;
  assert.ok(creditsAfterFirst < 2500);

  const p2 = await economy.purchaseOrEquipCosmetic({
    playerId: testPlayerId,
    cosmeticId: 'char_foundry_hazard',
    currency: 'coins',
    transactionId: txId,
  });
  assert.equal(p2.ok, true);
  assert.equal(
    p2.wallet.credits,
    creditsAfterFirst,
    'Duplicate transactionId must be idempotent and never double-deduct'
  );

  // One-time crate can only be claimed once per account
  const crate1 = await economy.purchaseSupplyBundle({
    playerId: testPlayerId,
    bundleId: 'bundle_tactical_starter_crate',
    transactionId: `tx_crate1_${Date.now()}`,
  });
  assert.equal(crate1.ok, true);
  assert.ok(crate1.wallet.claimedBundles.includes('bundle_tactical_starter_crate'));

  const crate2 = await economy.purchaseSupplyBundle({
    playerId: testPlayerId,
    bundleId: 'bundle_tactical_starter_crate',
    transactionId: `tx_crate2_${Date.now()}`,
  });
  assert.equal(crate2.ok, false);
  assert.equal(crate2.status, 'already_claimed');

  // 5. Six-Digit Promotional Redeem Code System: valid claim, duplicate account rejection, and max-claims cap
  const promoCode = String(Math.floor(100000 + Math.random() * 899999));
  const created = economy.createPromotionalCampaign({
    code: promoCode,
    label: 'Unit Test Promo (2 Max Claims)',
    grantCredits: 1500,
    grantDiamonds: 500,
    grantCosmeticIds: ['wrap_aurora_synth'],
    maxClaims: 2,
    expiresAtMs: null,
  });
  assert.equal(created.ok, true);

  // Reject non-6-digit code format
  const badFormat = await economy.redeemPromotionalCode({
    playerId: testPlayerId,
    code: '12AB',
  });
  assert.equal(badFormat.ok, false);
  assert.equal(badFormat.status, 'invalid_format');

  // Valid claim by testPlayerId
  const claim1 = await economy.redeemPromotionalCode({
    playerId: testPlayerId,
    code: promoCode,
  });
  assert.equal(claim1.ok, true);
  assert.equal(claim1.status, 'redeemed');
  assert.equal(claim1.granted?.credits, 1500);
  assert.equal(claim1.granted?.diamonds, 500);
  assert.ok(claim1.wallet.unlockedCosmetics.includes('wrap_aurora_synth'));

  // Duplicate claim by same account -> rejected
  const dupClaim = await economy.redeemPromotionalCode({
    playerId: testPlayerId,
    code: promoCode,
  });
  assert.equal(dupClaim.ok, false);
  assert.equal(dupClaim.status, 'already_claimed');

  // Second distinct player claims slot 2/2 -> succeeds
  const claim2 = await economy.redeemPromotionalCode({
    playerId: `${testPlayerId}_B`,
    code: promoCode,
  });
  assert.equal(claim2.ok, true);

  // Third distinct player attempts claim when maxClaims (2) is reached -> exhausted
  const claim3 = await economy.redeemPromotionalCode({
    playerId: `${testPlayerId}_C`,
    code: promoCode,
  });
  assert.equal(claim3.ok, false);
  assert.equal(claim3.status, 'exhausted');
});

test('Part 7 — Global Live Chat, Friends, Direct Messages, Party Invites & Moderation', async () => {
  const { IdentityStore } = await import('../../server/IdentityStore');
  const { SocialManager } = await import('../../server/SocialManager');

  const idStore = new IdentityStore();
  const social = new SocialManager(idStore);

  const regA = idStore.registerIdentity(`AlphaOp_${Date.now().toString().slice(-4)}`);
  const regB = idStore.registerIdentity(`BravoOp_${Date.now().toString().slice(-4)}`);
  assert.equal(regA.ok, true);
  assert.equal(regB.ok, true);
  const pA = regA.identity!;
  const pB = regB.identity!;

  // 1. Global Chat message + sanitization
  const chatRes = social.postGlobalChat(pA.playerId, 'GG operatives, ready for Neo-Cyberia!');
  assert.equal(chatRes.ok, true);
  assert.equal(chatRes.chatMessage?.senderId, pA.playerId);

  // 2. Friend Request -> Accept -> Mutual Friends List
  const reqRes = social.sendFriendRequest(pA.playerId, pB.displayUsername);
  assert.equal(reqRes.ok, true);
  assert.equal(reqRes.targetPlayerId, pB.playerId);

  const acceptRes = social.respondFriendRequest(pB.playerId, pA.playerId, 'accept');
  assert.equal(acceptRes.ok, true);

  const stateA = social.buildClientState(pA.playerId, () => ({ online: true, roomId: '482910' }));
  assert.ok(
    stateA.friends.some((f) => f.playerId === pB.playerId),
    'Accepted friend appears in friend list'
  );

  // 3. Private 1-on-1 Direct Message
  const dmRes = social.sendDirectMessage(pA.playerId, pB.playerId, 'Join my tactical squad!');
  assert.equal(dmRes.ok, true);
  assert.equal(dmRes.dm?.senderId, pA.playerId);
  assert.equal(dmRes.dm?.recipientId, pB.playerId);

  // 4. Party Invite creation
  const invRes = social.createPartyInvite(
    pA.playerId,
    pB.playerId,
    '482910',
    'CYBERIA SQUAD',
    'TDM',
    'cyberia_1999'
  );
  assert.equal(invRes.ok, true);
  assert.equal(invRes.invite?.roomId, '482910');

  // 5. Blocking prevents DMs
  social.updateModeration(pB.playerId, pA.playerId, 'block');
  const blockedDm = social.sendDirectMessage(pA.playerId, pB.playerId, 'Can you still hear me?');
  assert.equal(blockedDm.ok, false);
});

test('NEO-CYBERIA 1999 Living Cyberpunk Megacity: 1200x1200m (6.25x area), Building Access Registry, 4-Floor Cyberia Central Tower 01 & Bot Waypoints', async () => {
  const {
    BUILDING_REGISTRY_CYBERIA_1999,
    CYBERIA_BOT_WAYPOINTS,
    selectNextCyberiaBotWaypoint,
  } = await import('../../shared/mapData');

  // 1. Verify 6.25x area expansion (1,200 x 1,200 = 1,440,000 m² vs 480 x 480 = 230,400 m²)
  const area = CYBERIA_1999_MAP.sizeX * CYBERIA_1999_MAP.sizeZ;
  assert.equal(area, 1440000, 'NEO-CYBERIA 1999 area must be 1,440,000 m² (1200x1200)');

  // 2. Verify Building Access Registry explicitly classifies fully_enterable, partially_accessible, and exterior_only buildings
  assert.ok(BUILDING_REGISTRY_CYBERIA_1999.length >= 16, 'Building registry must list >= 16 city structures');
  const accessTypes = new Set(BUILDING_REGISTRY_CYBERIA_1999.map((b) => b.accessType));
  assert.ok(accessTypes.has('fully_enterable'));
  assert.ok(accessTypes.has('partially_accessible'));
  assert.ok(accessTypes.has('exterior_only'));

  const tower01 = BUILDING_REGISTRY_CYBERIA_1999.find(
    (b) => b.id === 'bldg_cyberia_central_tower_01'
  );
  assert.ok(tower01, 'Cyberia Central Tower 01 is registered');
  assert.deepEqual(
    tower01!.accessibleFloorHeights,
    [0, 4.2, 8.4, 12.6],
    'Tower 01 has 4 playable floor elevations'
  );

  // 3. Walk player up all 4 playable levels of CYBERIA CENTRAL — TOWER 01:
  //    Level 1 Ground (y=0) -> Level 2 Corporate Offices (y=4.2m) via hq_w_stair_n
  const climbF2 = createInitialKinematicState({
    x: -17,
    y: 0,
    z: -24.5,
    yaw: Math.PI, // facing +Z up hq_w_stair_n (z: -24..-12, axis: z+)
  });
  for (let i = 1; i <= 110; i++) {
    stepPlayerMovement(
      climbF2,
      {
        seq: i,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: Math.PI,
        pitch: 0,
      },
      CYBERIA_1999_MAP
    );
  }
  assert.ok(
    climbF2.position.y >= 4.15,
    `Player must climb from Ground Lobby (y=0) onto Floor 2 Corporate Deck (y=4.2m), got y=${climbF2.position.y.toFixed(2)}`
  );

  //    Level 2 (y=4.2m) -> Level 3 Research & Server Mainframe Floor (y=8.4m) via tower01_stair_f2_to_f3_w (cx=-21, cz=-2, sz=14, axis: z+)
  const climbF3 = createInitialKinematicState({
    x: -21,
    y: 4.2,
    z: -9.5,
    yaw: Math.PI, // facing +Z up tower01_stair_f2_to_f3_w onto tower01_floor3_landing_w
  });
  for (let i = 1; i <= 120; i++) {
    stepPlayerMovement(
      climbF3,
      {
        seq: i,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: Math.PI,
        pitch: 0,
      },
      CYBERIA_1999_MAP
    );
  }
  assert.ok(
    climbF3.position.y >= 8.35,
    `Player must climb from Floor 2 (y=4.2m) onto Floor 3 Research & Mainframe Deck (y=8.4m), got y=${climbF3.position.y.toFixed(2)}`
  );

  //    Level 3 (y=8.4m) -> Level 4 Playable Rooftop Sniper & Helipad Deck (y=12.6m) via tower01_stair_f3_to_roof_n (cx=-3, cz=-11.5, sx=12, axis: x+)
  const climbRoof = createInitialKinematicState({
    x: -9.5,
    y: 8.4,
    z: -11.5,
    yaw: -Math.PI / 2, // facing +X up tower01_stair_f3_to_roof_n onto tower01_roof_landing_n
  });
  for (let i = 1; i <= 120; i++) {
    stepPlayerMovement(
      climbRoof,
      {
        seq: i,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: -Math.PI / 2,
        pitch: 0,
      },
      CYBERIA_1999_MAP
    );
  }
  assert.ok(
    climbRoof.position.y >= 12.55,
    `Player must climb from Floor 3 (y=8.4m) onto Floor 4 Rooftop Helipad Deck (y=12.6m), got y=${climbRoof.position.y.toFixed(2)}`
  );

  // 4. Verify entering Old Cyberia Residential House Type A (south courtyard entrance at x=-216, z=-30)
  const enterHouseA = createInitialKinematicState({
    x: -216,
    y: 0,
    z: -26,
    yaw: 0, // facing -Z into House Type A
  });
  for (let i = 1; i <= 45; i++) {
    stepPlayerMovement(
      enterHouseA,
      {
        seq: i,
        dt: 1 / 60,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: 0,
        pitch: 0,
      },
      CYBERIA_1999_MAP
    );
  }
  assert.ok(
    enterHouseA.position.z < -31.5,
    `Player must walk cleanly through the courtyard entrance into Residential House Type A (z=${enterHouseA.position.z.toFixed(2)})`
  );

  // 5. Verify Bot Waypoint Navigation graph covers streets, interiors, and stairs
  assert.ok(CYBERIA_BOT_WAYPOINTS.length >= 25, 'Bot waypoint graph covers all districts');
  const nextWp = selectNextCyberiaBotWaypoint({ x: 0, y: 0, z: -24 }, { x: -58, y: 0, z: -28 }, 1.2);
  assert.ok(nextWp && typeof nextWp.x === 'number' && typeof nextWp.z === 'number');
});

test('Dual Legendary Character Chassis: Team 1 (Alpha) Vanguard Mk-IX Aegis vs Team 2 (Omega) Kuro-Oni Mk-X Cyber-Shogun', async () => {
  const {
    createCharacterModel,
    applyCharacterSkinToRig,
  } = await import('../world/ProceduralModels');

  // Team 1 (alpha) default -> Character 1: Vanguard Mk-IX Aegis Exosuit
  const team1Rig = createCharacterModel('alpha', 'strafer');
  assert.equal(team1Rig.chassisType, 'vanguard', 'Team 1 defaults to Vanguard Mk-IX Aegis chassis');
  assert.equal(team1Rig.equippedCharacterSkin, 'char_vanguard_default');
  assert.ok(
    team1Rig.vanguardDetails && team1Rig.vanguardDetails.length >= 6 && team1Rig.vanguardDetails.every((g) => g.visible),
    'Vanguard detail groups (Quad-NVG, Arc-Reactor, Dorsal Jet-Pack) are visible on Team 1'
  );
  assert.ok(
    team1Rig.kuroOniDetails && team1Rig.kuroOniDetails.every((g) => !g.visible),
    'Kuro-Oni samurai detail groups are hidden on Team 1 default'
  );

  // Team 2 (omega) default -> Character 2: Kuro-Oni Mk-X Cyber-Shogun
  const team2Rig = createCharacterModel('omega', 'strafer');
  assert.equal(team2Rig.chassisType, 'kuro_oni', 'Team 2 defaults to Kuro-Oni Mk-X Cyber-Shogun chassis');
  assert.equal(team2Rig.equippedCharacterSkin, 'char_kuro_oni_omega');
  assert.ok(
    team2Rig.kuroOniDetails &&
      team2Rig.kuroOniDetails.length >= 2 &&
      team2Rig.kuroOniDetails.every((g) => g.visible),
    'Kuro-Oni 53-bone SkinnedMesh & Emissive Rig (Horned Kabuto, Menpo Mask, Kusazuri Tassets, Katana & Jinbaori Cloak) are visible on Team 2'
  );
  assert.ok(
    team2Rig.vanguardDetails && team2Rig.vanguardDetails.every((g) => !g.visible),
    'Vanguard detail groups are hidden on Team 2 default'
  );

  // Distinct color palettes between Team 1 and Team 2 characters
  assert.notEqual(
    team1Rig.armorMat?.color.getHex(),
    team2Rig.armorMat?.color.getHex(),
    'Team 1 and Team 2 default characters have distinct primary armor colors'
  );
  assert.notEqual(
    team1Rig.visorMat?.color.getHex(),
    team2Rig.visorMat?.color.getHex(),
    'Team 1 and Team 2 default characters have distinct optical visor/plasma colors'
  );

  // Dynamic runtime team/skin swap transforms chassis geometry and materials in-place
  applyCharacterSkinToRig(team1Rig, 'char_kuro_oni_omega', 'omega');
  assert.equal(team1Rig.chassisType, 'kuro_oni');
  assert.ok(team1Rig.kuroOniDetails!.every((g) => g.visible));
  assert.ok(team1Rig.vanguardDetails!.every((g) => !g.visible));
});

test('Master Remaster Verification: 5 Explicit Weapon Grip Sockets, 3-Joint 5-Finger 3P Hands, 7 Operator Suits & Anti-Tunneling Railing Collision', async () => {
  const {
    createCharacterModel,
    createWeaponModel,
    applyCharacterSkinToRig,
    updateCharacterWeaponProp,
  } = await import('../world/ProceduralModels');
  const { TRAINING_SPAWN_POOL } = await import('../../shared/mapData');

  // 1. Verify all 5 explicit weapon grip sockets on 1P and 3P weapon rigs
  for (const wId of ['assault_rifle', 'ak47', 'awm', 'spas12', 'desert_eagle', 'gatling', 'rgs50', 'crossbow'] as const) {
    const fpRig = createWeaponModel(wId);
    for (const socketName of [
      'RightHandGripSocket',
      'LeftHandGuardSocket',
      'ShoulderStockSocket',
      'MuzzleReference',
      'SightReference',
    ]) {
      const socketNode = fpRig.group.getObjectByName(socketName);
      assert.ok(socketNode, `1P weapon ${wId} must contain explicit socket ${socketName}`);
      assert.ok(
        fpRig.group.userData.__gripAnchors?.[socketName],
        `1P weapon ${wId} __gripAnchors must expose ${socketName}`
      );
    }
  }

  // 2. Verify 3P character 3-joint 5-finger hands and 3P weapon prop sockets
  const charRig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
  updateCharacterWeaponProp(charRig, 'm4a1');
  assert.ok(charRig.tpWeaponGroup?.getObjectByName('RightHandGripSocket'));
  assert.ok(charRig.tpWeaponGroup?.getObjectByName('LeftHandGuardSocket'));
  assert.ok(charRig.tpWeaponGroup?.getObjectByName('ShoulderStockSocket'));

  for (const wrist of [charRig.leftWrist, charRig.rightWrist]) {
    assert.ok(wrist, 'Character rig must expose leftWrist and rightWrist');
    const fingers = wrist!.userData?.handJoints?.fingers;
    assert.ok(fingers, '3P wrist must expose handJoints.fingers');
    for (const fName of ['thumb', 'index', 'middle', 'ring', 'pinky'] as const) {
      assert.ok(fingers[fName]?.proximal, `3P hand missing ${fName}.proximal`);
      assert.ok(fingers[fName]?.intermediate, `3P hand missing ${fName}.intermediate`);
      assert.ok(fingers[fName]?.distal, `3P hand missing ${fName}.distal`);
    }
  }

  // 3. Verify all 7 Operator Suits map to distinct chassisType and visible detail groups
  const suitPairs = [
    ['char_vanguard_default', 'vanguard'],
    ['char_kuro_oni_omega', 'kuro_oni'],
    ['char_foundry_hazard', 'foundry_hazard'],
    ['char_cobalt_spectre', 'cobalt_spectre'],
    ['char_crimson_apex', 'crimson_apex'],
    ['char_cyber_ronin_99', 'cyber_ronin'],
    ['char_emerald_phantom', 'bio_viper'],
  ] as const;
  for (const [skinId, expectedChassis] of suitPairs) {
    applyCharacterSkinToRig(charRig, skinId, 'alpha');
    assert.equal(
      charRig.chassisType,
      expectedChassis,
      `Operator suit ${skinId} must map to chassis ${expectedChassis}`
    );
  }

  // 4. Verify TRAINING_SPAWN_POOL never overlaps player default spawn (0, 0, -32)
  for (const sp of TRAINING_SPAWN_POOL) {
    const distToPlayerSpawn = Math.hypot(sp.x - 0, sp.z - -32);
    assert.ok(
      distToPlayerSpawn >= 10,
      `Training spawn point (${sp.x}, ${sp.z}) is too close to player spawn (0, -32)`
    );
  }

  // 5. Verify high-speed (2.5x custom speedMultiplier) movement on elevated catwalk does not tunnel through outer safety railing (x = -37.82)
  const railState = createInitialKinematicState({ x: -34.0, y: 3.0, z: 0, yaw: Math.PI / 2 });
  for (let i = 1; i <= 40; i++) {
    stepPlayerMovement(
      railState,
      {
        seq: i,
        dt: 0.04,
        forward: 1,
        right: 0,
        jump: false,
        sprint: true,
        crouch: false,
        slide: false,
        ads: false,
        yaw: Math.PI / 2, // moving toward -X outer catwalk railing at x = -37.82
        pitch: 0,
      },
      NEON_FOUNDRY_MAP,
      1.0,
      { speedMultiplier: 2.5 }
    );
  }
  assert.ok(
    railState.position.x > -37.7,
    `High-speed movement must be stopped by catwalk outer railing (got x=${railState.position.x.toFixed(2)})`
  );
});

test('Gun Game 92-Weapon Randomized Progression & Explosive Performance Pooling', async () => {
  const THREE = await import('three');
  const {
    ALL_92_WEAPON_IDS,
    generateRandomizedGunGameSequence,
    getNextGunGameWeapon,
    WEAPONS,
  } = await import('../../shared/weapons');
  const {
    classifyPerformanceTierFromSpecs,
    createInitialDynamicScalerState,
    stepDynamicPerformanceScaler,
  } = await import('../core/SettingsManager');
  const { EffectsPool } = await import('../gameplay/EffectsPool');

  // 1. Verify ALL_92_WEAPON_IDS has all 92 registered weapons and Fisher-Yates shuffle produces 92 unique weapons
  assert.equal(ALL_92_WEAPON_IDS.length, 92, 'Registry contains exactly 92 weapons');
  const seqA = generateRandomizedGunGameSequence(101);
  const seqB = generateRandomizedGunGameSequence(202);
  assert.equal(seqA.length, 92, 'Gun Game sequence contains all 92 weapons');
  assert.equal(new Set(seqA).size, 92, 'Gun Game sequence has zero duplicate weapons');
  assert.notDeepEqual(seqA, seqB, 'Different seeds produce different randomized 92-weapon sequences');

  for (let stage = 0; stage < 92; stage++) {
    const wId = getNextGunGameWeapon(seqA, stage);
    assert.ok(WEAPONS[wId], `Stage ${stage} maps to valid weapon ${wId}`);
    assert.equal(wId, seqA[stage]);
  }
  // Wrap-around safety for stages >= 92
  assert.equal(getNextGunGameWeapon(seqA, 92), seqA[0]);

  // 2. Verify Adaptive Performance Tier classification (<6 GB RAM -> low_memory) & hysteresis scaler
  assert.equal(classifyPerformanceTierFromSpecs(4, 4, true), 'low_memory');
  assert.equal(classifyPerformanceTierFromSpecs(4, 8, false), 'low_memory');
  assert.equal(classifyPerformanceTierFromSpecs(8, 8, true), 'balanced');
  assert.equal(classifyPerformanceTierFromSpecs(8, 8, false), 'high');
  assert.equal(classifyPerformanceTierFromSpecs(16, 12, false), 'ultra');

  let scaler = createInitialDynamicScalerState('high');
  for (let i = 0; i < 8; i++) {
    scaler = stepDynamicPerformanceScaler(scaler, 31.0, 0.1, 'high');
  }
  assert.equal(scaler.tier, 'balanced', 'Sustained >22.5ms frames downgrade high -> balanced');
  assert.equal(scaler.maxExplosionLights, 1);

  // 3. Verify EffectsPool caps explosion PointLights and scales particle budgets on low_memory
  const scene = new THREE.Scene();
  const pool = new EffectsPool(scene);
  pool.setPerformanceProfile('low_memory', 0.35);

  for (let i = 0; i < 8; i++) {
    pool.spawnProjectileLaunch(
      { x: 0, y: 1.5, z: 0 },
      { x: i * 2, y: 0, z: -12 },
      i % 2 === 0 ? 'rgs50' : 'mgl140',
      5.5,
      0xffaa00
    );
  }
  pool.update(1 / 60);
  const diagLow = pool.getPoolDiagnostics();
  assert.equal(diagLow.qualityTier, 'low_memory');
  assert.equal(
    diagLow.maxExplosionLights,
    0,
    'low_memory profile disables dynamic explosion PointLights to prevent mobile shader stalls'
  );
  assert.ok(
    diagLow.activeParticles <= 100,
    `low_memory caps simultaneous explosion particles (got ${diagLow.activeParticles})`
  );
  pool.dispose();
});

test('Character Remaster & Realistic Animation: 12 Animation States, 3-Phalanx 5-Finger Articulation & Two-Handed Weapon Gripping', async () => {
  const { createCharacterModel, updateCharacterWeaponProp } = await import(
    '../world/ProceduralModels'
  );
  const { CharacterAnimator, createInitialActorAnimRuntime } = await import(
    '../world/CharacterAnimator'
  );

  const rig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
  const runtime = createInitialActorAnimRuntime();

  // Verify all major character animation states and transitions
  const stateInputs = [
    { name: 'IDLE', horizSpeed: 0, isSprinting: false, stance: StanceState.STANDING, worldY: 0 },
    { name: 'WALK', horizSpeed: 4.5, isSprinting: false, stance: StanceState.STANDING, worldY: 0 },
    { name: 'SPRINT', horizSpeed: 7.8, isSprinting: true, stance: StanceState.STANDING, worldY: 0 },
    { name: 'CROUCH', horizSpeed: 2.2, isSprinting: false, stance: StanceState.CROUCHING, worldY: 0 },
    { name: 'SLIDE', horizSpeed: 9.2, isSprinting: true, stance: StanceState.SLIDING, worldY: 0 },
    { name: 'JUMP', horizSpeed: 5.0, isSprinting: false, stance: StanceState.STANDING, worldY: 1.2 },
    { name: 'FALL', horizSpeed: 4.0, isSprinting: false, stance: StanceState.STANDING, worldY: 0.4 },
    { name: 'LAND', horizSpeed: 0, isSprinting: false, stance: StanceState.STANDING, worldY: 0 },
    {
      name: 'INSPECT',
      horizSpeed: 0,
      isSprinting: false,
      stance: StanceState.STANDING,
      worldY: 0,
      isInspecting: true,
    },
    {
      name: 'RELOAD',
      horizSpeed: 0,
      isSprinting: false,
      stance: StanceState.STANDING,
      worldY: 0,
      isReloading: true,
    },
    {
      name: 'ADS_FIRE',
      horizSpeed: 0,
      isSprinting: false,
      stance: StanceState.STANDING,
      worldY: 0,
      isAds: true,
    },
  ];

  for (const step of stateInputs) {
    if (step.name === 'ADS_FIRE') {
      runtime.fireTimer = 0.14;
      runtime.postFireCycleTimer = 0.55;
    }
    for (let frame = 0; frame < 6; frame++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: step.stance,
        worldY: step.worldY,
        horizSpeed: step.horizSpeed,
        isSprinting: step.isSprinting,
        isReloading: Boolean(step.isReloading),
        isInspecting: Boolean(step.isInspecting),
        isAds: Boolean(step.isAds),
        pitch: 0.05,
        aimPitch: 0.05,
        weaponId: 'assault_rifle',
      });
    }
    assert.ok(
      Number.isFinite(rig.rightWrist!.rotation.x) &&
        Number.isFinite(rig.rightWrist!.rotation.y) &&
        Number.isFinite(rig.rightWrist!.rotation.z),
      `Right wrist rotation must remain finite in ${step.name}`
    );
    assert.ok(
      Number.isFinite(rig.leftWrist!.rotation.x) &&
        Number.isFinite(rig.leftWrist!.rotation.y) &&
        Number.isFinite(rig.leftWrist!.rotation.z),
      `Left wrist rotation must remain finite in ${step.name}`
    );
  }

  // Verify all 5 fingers have non-zero curled phalanx rotations when gripping weapon
  for (const wrist of [rig.leftWrist!, rig.rightWrist!]) {
    const fingers = wrist.userData.handJoints.fingers;
    for (const fName of ['thumb', 'index', 'middle', 'ring', 'pinky'] as const) {
      assert.ok(
        fingers[fName].proximal.rotation.x > 0.15,
        `${fName} proximal joint must curl around grip`
      );
      assert.ok(
        fingers[fName].intermediate.rotation.x > 0.1,
        `${fName} intermediate joint must curl around grip`
      );
      assert.ok(
        fingers[fName].distal.rotation.x > 0.08,
        `${fName} distal joint must curl around grip`
      );
    }
  }

  // Verify weapon switching across all weapon classes maintains valid 2-handed IK solutions
  for (const wId of [
    'assault_rifle',
    'smg',
    'awm',
    'spas12',
    'desert_eagle',
    'gatling',
    'rgs50',
    'crossbow',
  ] as const) {
    updateCharacterWeaponProp(rig, wId);
    for (let i = 0; i < 10; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 0,
        isSprinting: false,
        isReloading: false,
        isAds: false,
        pitch: 0,
        aimPitch: 0,
        weaponId: wId,
        lobbyShowcasePose: true,
      });
    }
    assert.equal(rig.equippedWeaponId, wId);
    assert.ok(Number.isFinite(rig.rightArm.rotation.x));
    assert.ok(Number.isFinite(rig.leftArm.rotation.x));
  }

  // Verify genuine ZBrush-sculpted SkinnedMesh replacement on default operator (Vanguard Mk-IX Aegis)
  const skinnedBody = rig.bodyGroup.getObjectByName('VANGUARD_SKINNED_BODY') as
    | import('three').SkinnedMesh
    | undefined;
  const skinnedHelmet = rig.bodyGroup.getObjectByName('VANGUARD_SKINNED_HELMET') as
    | import('three').SkinnedMesh
    | undefined;
  assert.ok(skinnedBody, 'Default operator must include VANGUARD_SKINNED_BODY');
  assert.ok(skinnedHelmet, 'Default operator must include toggleable VANGUARD_SKINNED_HELMET');
  assert.equal(skinnedBody!.isSkinnedMesh, true, 'VANGUARD_SKINNED_BODY must be a THREE.SkinnedMesh');
  assert.equal(skinnedHelmet!.isSkinnedMesh, true, 'VANGUARD_SKINNED_HELMET must be a THREE.SkinnedMesh');
  assert.equal(skinnedBody!.visible, true, 'VANGUARD_SKINNED_BODY must be visible on default operator');
  assert.equal(skinnedHelmet!.visible, true, 'VANGUARD_SKINNED_HELMET must be visible by default');
  const combinedVanguardVerts =
    skinnedBody!.geometry.attributes.position.count +
    skinnedHelmet!.geometry.attributes.position.count;
  assert.ok(
    combinedVanguardVerts >= 11875,
    `VANGUARD_SKINNED_BODY + VANGUARD_SKINNED_HELMET must preserve all >= 11875 sculpted vertices (got ${combinedVanguardVerts})`
  );
  assert.equal(
    skinnedBody!.skeleton.bones.length,
    53,
    'VANGUARD_SKINNED_BODY must be bound to the 53-bone CharacterModelRig skeleton'
  );
  assert.ok(
    rig.hipsBone && rig.spineBone && rig.spine1Bone && rig.spine2Bone && rig.neckBone,
    'Default operator must include articulated 5-bone pelvis/spine/neck chain'
  );
  assert.ok(
    rig.leftClavicleBone && rig.rightClavicleBone && rig.leftToeBone && rig.rightToeBone,
    'Default operator must include articulated clavicle and toe bones'
  );

  // Verify distinct RUN vs SPRINT state resolution and 53-bone spine articulation
  CharacterAnimator.updateActorAnimation(rig, runtime, {
    dt: 1 / 60,
    alive: true,
    koTimer: 0,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 6.5,
    isRunning: true,
    isSprinting: false,
    weaponId: 'assault_rifle',
  });
  assert.equal(runtime.state, 'RUN', 'horizSpeed=6.5 with isRunning resolves to RUN state');

  const skinnedVisor = rig.headGroup.getObjectByName('VANGUARD_SKINNED_VISOR') as
    | import('three').Mesh
    | undefined;
  assert.ok(skinnedVisor && skinnedVisor.visible, 'Default operator must include visible VANGUARD_SKINNED_VISOR');

  // Verify zero legacy procedural body/limb/helmet primitive meshes are visible on the default Vanguard operator
  const vanguardDetailSet = new Set(rig.vanguardDetails ?? []);
  const vanguardFaceRoot = rig.remasteredPartsByChassis?.vanguard?.faceRig.root;
  let visibleBodyMeshes = 0;
  rig.root.traverse((obj) => {
    const m = obj as import('three').Mesh;
    if (!m.isMesh) return;
    // Check ancestor visibility chain
    let cur: import('three').Object3D | null = m;
    let isVis = true;
    while (cur) {
      if (!cur.visible) {
        isVis = false;
        break;
      }
      if (
        cur === rig.gunProp ||
        cur === vanguardFaceRoot ||
        vanguardDetailSet.has(cur)
      ) {
        return; // Ignore held weapon, sculpted 3D human face rig, and intentional Vanguard skinned/insignia details
      }
      cur = cur.parent;
    }
    if (!isVis) return;
    if (
      m.name === 'VANGUARD_SKINNED_BODY' ||
      m.name === 'VANGUARD_SKINNED_HELMET' ||
      m.name === 'VANGUARD_SKINNED_VISOR' ||
      m.geometry.type === 'CircleGeometry' ||
      m.geometry.type === 'ExtrudeGeometry'
    ) {
      return;
    }
    visibleBodyMeshes++;
  });
  assert.equal(
    visibleBodyMeshes,
    0,
    'Default operator (vanguard) must have zero visible legacy procedural primitive body/limb/helmet meshes'
  );
});

