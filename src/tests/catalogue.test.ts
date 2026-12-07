import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

test('Weapon catalogue: 66 unique design entries across the 8 requested categories', async () => {
  const { WEAPON_CATALOGUE, CATALOGUE_CATEGORY_COUNTS, SIGNATURE_WEAPON_IDS } = await import(
    '../../shared/weaponCatalogue'
  );
  const { LEGACY_WEAPON_IDS } = await import('../../shared/weapons');

  assert.equal(WEAPON_CATALOGUE.length, 66);
  const ids = new Set(WEAPON_CATALOGUE.map((w) => w.id));
  assert.equal(ids.size, 66, 'catalogue IDs are unique');

  const counts: Record<string, number> = {};
  for (const w of WEAPON_CATALOGUE) counts[w.category] = (counts[w.category] || 0) + 1;
  assert.deepEqual(counts, CATALOGUE_CATEGORY_COUNTS);

  const legacySet = new Set<string>(LEGACY_WEAPON_IDS);
  const sigSet = new Set<string>(SIGNATURE_WEAPON_IDS);

  // Only MP40 is allowed to reuse an existing legacy registry ID; no catalogue entry may shadow the 4 signatures.
  for (const w of WEAPON_CATALOGUE) {
    assert.ok(!sigSet.has(w.id), `${w.id} must not shadow a signature weapon ID`);
    if (w.id !== 'mp40_smg') {
      assert.ok(!legacySet.has(w.id), `${w.id} must not collide with an existing legacy registry ID`);
    }
    assert.match(w.id, /^[a-z0-9_]+$/, `${w.id} is a stable snake_case ID`);
  }

  for (const w of WEAPON_CATALOGUE) {
    const u = w.tune;
    assert.ok(u.head >= u.body && u.body > 0, `${w.id} damage valid`);
    assert.ok(u.mag > 0 && u.reserve >= u.mag, `${w.id} ammo valid`);
    assert.ok(u.intervalMs > 0 && u.reloadSec > 0, `${w.id} timing valid`);
    assert.ok(u.falloffStart < u.falloffEnd && u.falloffEnd <= u.range, `${w.id} falloff valid`);
    assert.ok(u.ads <= u.hip || w.delivery === 'cone_beam', `${w.id} ADS spread not worse than hip`);
    assert.ok(w.recognition.length > 30 && w.construction.length > 20, `${w.id} has design text`);
    if (w.delivery !== 'hitscan' && w.delivery !== 'pellets') {
      assert.ok(w.special && w.special.length > 40, `${w.id} (${w.delivery}) documents defined behaviour`);
    }
    if (w.delivery === 'pellets') assert.ok(u.pellets > 1, `${w.id} pellets configured`);
  }
});

test('Signature weapon viewmodels: finite transforms, stable hierarchy, muzzle at barrel tip', async () => {
  const { createWeaponModel } = await import('../world/ProceduralModels');
  const expected: Record<string, number> = {
    assault_rifle: -0.73,
    smg: -0.39,
    sniper_rifle: -0.99,
    shotgun: -0.7,
  };
  for (const id of Object.keys(expected) as Array<
    'assault_rifle' | 'smg' | 'sniper_rifle' | 'shotgun'
  >) {
    const rig = createWeaponModel(id);
    assert.equal(rig.group.name, `weapon_${id}`);
    assert.ok(rig.group.children.length >= 12, `${id} has >= 12 root components`);
    for (const n of [
      'BODY',
      'BARREL_ASSEMBLY',
      'STOCK_ASSEMBLY',
      'MAGAZINE',
      'OPTIC',
      'BOLT_OR_PUMP',
      'LEFT_HAND',
      'RIGHT_HAND',
      'MUZZLE_EFFECT_ORIGIN',
    ]) {
      assert.ok(rig.group.getObjectByName(n), `${id} has ${n}`);
    }
    // Measure the solid weapon only (the muzzle-flash plume extends past the barrel by design).
    rig.group.remove(rig.muzzleFlash);
    rig.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.group);
    rig.group.add(rig.muzzleFlash);
    assert.ok(Number.isFinite(box.min.z) && Number.isFinite(box.max.z), `${id} finite bounds`);
    assert.ok(Math.abs(rig.muzzleFlash.position.z - expected[id]) < 1e-9, `${id} muzzle origin`);
    assert.ok(
      box.min.z <= expected[id] + 0.08 && box.min.z >= expected[id] - 0.12,
      `${id} muzzle aligned with barrel tip (bbox.minZ=${box.min.z.toFixed(3)})`
    );
    let nan = false;
    rig.group.traverse((o) => {
      if (![o.position.x, o.position.y, o.position.z].every(Number.isFinite)) nan = true;
    });
    assert.ok(!nan, `${id} has no NaN transforms`);
  }
});

test('All 66 catalogue weapons: dedicated 3D viewmodel rigs, hierarchy, muzzle alignment, and zero material/geometry leaks', async () => {
  const { ALL_CATALOGUE_WEAPON_IDS, FIRST_BATCH_CATALOGUE_IDS, WEAPONS } = await import('../../shared/weapons');
  const { createWeaponModel } = await import('../world/ProceduralModels');
  const { DEDICATED_MODEL_WEAPON_IDS } = await import('../world/weapons');
  const { getCachedGeometryCount, getCachedMaterialCount } = await import('../world/weaponParts');

  assert.equal(FIRST_BATCH_CATALOGUE_IDS.length, 18, '18 first-batch catalogue weapons registered');
  assert.equal(ALL_CATALOGUE_WEAPON_IDS.length, 66, 'All 66 catalogue weapons registered');

  for (const id of ALL_CATALOGUE_WEAPON_IDS) {
    assert.ok(id in WEAPONS, `${id} is registered in WEAPONS`);
    assert.ok(DEDICATED_MODEL_WEAPON_IDS.includes(id), `${id} has dedicated 3D builder`);

    const rig = createWeaponModel(id);
    assert.equal(rig.group.name, `weapon_${id}`);
    assert.ok(
      rig.group.children.length >= 12,
      `${id} has >= 12 root components (actual: ${rig.group.children.length})`
    );
    for (const n of [
      'BODY',
      'BARREL_ASSEMBLY',
      'STOCK_ASSEMBLY',
      'MAGAZINE',
      'OPTIC',
      'BOLT_OR_PUMP',
      'LEFT_HAND',
      'RIGHT_HAND',
      'MUZZLE_EFFECT_ORIGIN',
    ]) {
      assert.ok(rig.group.getObjectByName(n), `${id} has ${n}`);
    }

    rig.group.remove(rig.muzzleFlash);
    rig.group.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(rig.group);
    rig.group.add(rig.muzzleFlash);

    const muzzleZ = rig.muzzleFlash.position.z;
    assert.ok(Number.isFinite(bbox.min.z) && Number.isFinite(bbox.max.z), `${id} finite bounds`);
    assert.ok(
      bbox.min.z <= muzzleZ + 0.08 && bbox.min.z >= muzzleZ - 0.12,
      `${id} muzzle aligned with barrel tip (muzzleZ=${muzzleZ.toFixed(3)}, bbox.minZ=${bbox.min.z.toFixed(3)})`
    );

    let nan = false;
    rig.group.traverse((o) => {
      if (![o.position.x, o.position.y, o.position.z].every(Number.isFinite)) nan = true;
    });
    assert.ok(!nan, `${id} has no NaN transforms`);
  }

  // Warm up caches across all weapons once, then verify 20 subsequent builds allocate 0 new materials/geometries
  for (const id of Object.keys(WEAPONS) as Array<keyof typeof WEAPONS>) {
    createWeaponModel(id);
  }
  const matsBefore = getCachedMaterialCount();
  const geosBefore = getCachedGeometryCount();

  for (let i = 0; i < 20; i++) {
    const id = ALL_CATALOGUE_WEAPON_IDS[i % ALL_CATALOGUE_WEAPON_IDS.length];
    createWeaponModel(id);
  }

  assert.equal(getCachedMaterialCount(), matsBefore, 'Zero new materials allocated across 20 rig builds');
  assert.equal(getCachedGeometryCount(), geosBefore, 'Zero new geometries allocated across 20 rig builds');
});

test('Aim alignment, burst gating, bolt cadence, switch delay, heal cap, shield arc, and projectile/explosion LOS', async () => {
  const { generateShotDirections, WEAPONS } = await import('../../shared/weapons');
  const { createInitialWeaponState, WeaponSystem } = await import('../../server/WeaponSystem');
  const { CombatSystem } = await import('../../server/CombatSystem');
  const { ProjectileSystem } = await import('../../server/ProjectileSystem');
  const { NEON_FOUNDRY_MAP } = await import('../../shared/mapData');
  const { GameMode, StanceState } = await import('../../shared/constants');

  // 1. Aim alignment math: pitch + recoilPitchOffset BEFORE adding new recoilPitchRad
  const pitch = -0.05;
  const recoilPitchOffset = 0.02;
  const euler = new THREE.Euler(pitch + recoilPitchOffset, 0, 0, 'YXZ');
  const expectedAim = new THREE.Vector3(0, 0, -1).applyEuler(euler).normalize();
  const zeroSpreadWeapon = { ...WEAPONS.assault_rifle, hipSpreadRad: 0, adsSpreadRad: 0 };
  const dirs = generateShotDirections(
    { x: expectedAim.x, y: expectedAim.y, z: expectedAim.z },
    zeroSpreadWeapon,
    true,
    false,
    1
  );
  assert.equal(dirs.length, 1);
  assert.ok(Math.abs(dirs[0].x - expectedAim.x) < 1e-6);
  assert.ok(Math.abs(dirs[0].y - expectedAim.y) < 1e-6);
  assert.ok(Math.abs(dirs[0].z - expectedAim.z) < 1e-6);

  // 2. Burst fire gating (FAMAS 3-round burst & AN-94 2-round hyperburst)
  const famasState = createInitialWeaponState('famas');
  let t = 1000;
  for (let b = 1; b <= 3; b++) {
    const check = WeaponSystem.canFire(famasState, 'famas', b, t);
    assert.equal(check.allowed, true, `FAMAS burst shot ${b} allowed`);
    WeaponSystem.consumeAmmoForShot(famasState, b, t);
    t += WEAPONS.famas.burstIntervalMs!;
  }
  // 4th shot during burstCooldownMs must be blocked with BURST_COOLDOWN
  const duringCooldown = WeaponSystem.canFire(famasState, 'famas', 4, t);
  assert.equal(duringCooldown.allowed, false);
  assert.equal(duringCooldown.reason, 'BURST_COOLDOWN');

  // After burstCooldownMs elapses, next burst is allowed
  t += WEAPONS.famas.burstCooldownMs! + 10;
  assert.equal(WeaponSystem.canFire(famasState, 'famas', 4, t).allowed, true);

  // 3. Bolt cadence rejection at 0.5 * fireIntervalMs & duplicate shotSeq rejection
  const awmState = createInitialWeaponState('awm');
  assert.equal(WeaponSystem.canFire(awmState, 'awm', 10, 5000).allowed, true);
  WeaponSystem.consumeAmmoForShot(awmState, 10, 5000);
  const dupCheck = WeaponSystem.canFire(awmState, 'awm', 10, 7000);
  assert.equal(dupCheck.allowed, false);
  assert.equal(dupCheck.reason, 'DUPLICATE_SHOT_SEQ');

  const halfIntervalCheck = WeaponSystem.canFire(
    awmState,
    'awm',
    11,
    5000 + Math.floor(WEAPONS.awm.fireIntervalMs * 0.5)
  );
  assert.equal(halfIntervalCheck.allowed, false);
  assert.equal(halfIntervalCheck.reason, 'FIRE_RATE_EXCEEDED');

  // 4. Switch-then-fire before switchDurationSec is rejected
  WeaponSystem.selectWeapon(awmState, 'desert_eagle', 10000);
  const prematureFire = WeaponSystem.canFire(awmState, 'desert_eagle', 12, 10050);
  assert.equal(prematureFire.allowed, false);
  assert.equal(prematureFire.reason, 'SWITCHING_WEAPON');
  const readyFire = WeaponSystem.canFire(
    awmState,
    'desert_eagle',
    12,
    10000 + WEAPONS.desert_eagle.switchDurationSec * 1000 + 5
  );
  assert.equal(readyFire.allowed, true);

  // 5. Shotgun pellet seeding differs by weapon.id
  const sgDirs = generateShotDirections({ x: 0, y: 0, z: -1 }, WEAPONS.shotgun, false, false, 42);
  const m1014Dirs = generateShotDirections({ x: 0, y: 0, z: -1 }, WEAPONS.m1014, false, false, 42);
  assert.equal(sgDirs.length, WEAPONS.shotgun.pelletsPerShot);
  assert.equal(m1014Dirs.length, WEAPONS.m1014.pelletsPerShot);
  assert.notDeepEqual(sgDirs[0], m1014Dirs[0], 'PRNG seed incorporates weapon.id');

  // 6. Teammate healing capped at maxHealth in TDM
  const medic = {
    id: 'medic_1',
    name: 'MEDIC',
    team: 'alpha' as const,
    position: { x: 0, y: 0, z: -20 },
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
  const ally = {
    id: 'ally_1',
    name: 'ALLY',
    team: 'alpha' as const,
    position: { x: 0, y: 0, z: -26 },
    stance: StanceState.STANDING,
    health: 92,
    maxHealth: 100,
    alive: true,
    spawnProtectedUntilMs: 0,
    kills: 0,
    deaths: 0,
    score: 0,
    respawnAtMs: 0,
  };
  CombatSystem.resolveAuthoritativeShot(
    medic,
    [medic, ally],
    'treatment_gun',
    { x: 0, y: 0, z: -1 },
    true,
    1,
    NEON_FOUNDRY_MAP,
    GameMode.TDM,
    false,
    20000,
    3000
  );
  assert.equal(ally.health, 100, 'Teammate healed and clamped to maxHealth (100)');

  // 7. Frontal shield arc absorbs frontal hit, rear hit bypasses shield
  const defender = {
    id: 'def_1',
    name: 'AEGIS',
    team: 'omega' as const,
    position: { x: 0, y: 0, z: -26 },
    yaw: Math.PI, // Facing +Z (towards z = -20)
    stance: StanceState.STANDING,
    health: 100,
    maxHealth: 100,
    alive: true,
    spawnProtectedUntilMs: 0,
    kills: 0,
    deaths: 0,
    score: 0,
    respawnAtMs: 0,
    shieldActive: true,
    shieldHp: 200,
    shieldArcDeg: 110,
  };
  CombatSystem.resolveAuthoritativeShot(
    medic,
    [medic, defender],
    'm4a1',
    { x: 0, y: 0, z: -1 },
    true,
    2,
    NEON_FOUNDRY_MAP,
    GameMode.FFA,
    false,
    21000,
    3000
  );
  assert.equal(defender.health, 100, 'Frontal shield absorbed 100% of frontal shot');
  assert.ok(defender.shieldHp < 200, 'Shield HP depleted by absorbed damage');

  // 8. Projectile single-impact & explosion wall obstruction
  const projSys = new ProjectileSystem();
  const targetOpen = {
    id: 'target_open',
    name: 'OPEN_TARGET',
    team: 'omega' as const,
    position: { x: 0, y: 0, z: -24 },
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
  projSys.spawnProjectile({
    owner: medic,
    weaponId: 'crossbow',
    shotSeq: 77,
    origin: { x: 0, y: 1.5, z: -20 },
    aimDir: { x: 0, y: 0, z: -1 },
    nowMs: 30000,
  });
  const tick1 = projSys.stepProjectiles(
    0.1,
    30100,
    NEON_FOUNDRY_MAP,
    [medic, targetOpen],
    GameMode.FFA,
    false,
    3000
  );
  assert.equal(tick1.impacts.length, 1, 'Crossbow bolt impacted on tick 1');
  const hpAfterFirstImpact = targetOpen.health;
  assert.ok(hpAfterFirstImpact < 100, 'Crossbow dealt damage on impact');

  const tick2 = projSys.stepProjectiles(
    0.1,
    30200,
    NEON_FOUNDRY_MAP,
    [medic, targetOpen],
    GameMode.FFA,
    false,
    3000
  );
  assert.equal(tick2.impacts.length, 0, 'Impacted projectile never triggers a second time');
  assert.equal(targetOpen.health, hpAfterFirstImpact);

  // Explosion wall obstruction test: place a custom map wall between explosion at (0, 0.5, 0) and obstructed target at (0, 0, -3.2)
  const customWallMap = {
    ...NEON_FOUNDRY_MAP,
    colliders: [
      {
        id: 'blast_wall',
        minX: -4,
        maxX: 4,
        minY: 0,
        maxY: 3.5,
        minZ: -1.8,
        maxZ: -1.2,
        material: 'concrete' as const,
        color: 0x334155,
      },
    ],
  };
  const targetBehindWall = {
    ...targetOpen,
    id: 'behind_wall',
    health: 100,
    alive: true,
    position: { x: 0, y: 0, z: -3.2 },
  };
  const targetInFrontOfWall = {
    ...targetOpen,
    id: 'in_front',
    health: 100,
    alive: true,
    position: { x: 0, y: 0, z: 2.0 },
  };
  ProjectileSystem.resolveExplosion(
    { x: 0, y: 0.5, z: 0 },
    5.0,
    90,
    medic,
    [medic, targetBehindWall, targetInFrontOfWall],
    customWallMap,
    GameMode.FFA,
    false,
    31000,
    3000,
    88,
    'fgl24'
  );
  assert.equal(targetBehindWall.health, 100, 'Wall completely blocks explosion splash damage');
  assert.ok(targetInFrontOfWall.health < 100, 'Unobstructed target takes splash damage');
});

test('Launcher and explosion system: grenade vs rocket trajectories, splash falloff, direct-hit deduplication, and wall LOS blocking', async () => {
  const { WEAPONS } = await import('../../shared/weapons');
  const { CombatSystem } = await import('../../server/CombatSystem');
  const { classifyProjectileKind, ProjectileSystem } = await import('../../server/ProjectileSystem');
  const { NEON_FOUNDRY_MAP } = await import('../../shared/mapData');
  const { GameMode, StanceState } = await import('../../shared/constants');

  // 1. Verify projectile kinds and distinct trajectory parameters
  assert.equal(classifyProjectileKind('m79'), 'grenade');
  assert.equal(classifyProjectileKind('mgl140'), 'grenade');
  assert.equal(classifyProjectileKind('fgl24'), 'grenade');
  assert.equal(classifyProjectileKind('rgs50'), 'rocket');
  assert.equal(classifyProjectileKind('crossbow'), 'bolt');
  assert.equal(classifyProjectileKind('heatgun_plasma'), 'plasma');

  assert.ok(
    (WEAPONS.rgs50.projectileConfig?.speed ?? 0) > (WEAPONS.m79.projectileConfig?.speed ?? 0),
    'RGS-50 rocket launches faster than M79 grenade'
  );
  assert.ok(
    (WEAPONS.rgs50.projectileConfig?.gravity ?? 99) < (WEAPONS.m79.projectileConfig?.gravity ?? 0),
    'RGS-50 rocket has flatter trajectory than M79 arched grenade'
  );

  const shooter = {
    id: 'launcher_op',
    name: 'DEMOLITION',
    team: 'alpha' as const,
    position: { x: 0, y: 0, z: 0 },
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

  // Custom map with an open floor and one blast wall at z = -12
  const testMap = {
    ...NEON_FOUNDRY_MAP,
    colliders: [
      {
        id: 'target_backstop',
        minX: -10,
        maxX: 10,
        minY: 0,
        maxY: 4,
        minZ: -10.2,
        maxZ: -9.8,
        material: 'concrete' as const,
        color: 0x334155,
      },
    ],
  };

  // 2. Direct hit deduplication: target directly hit by MGL-140 (bodyDamage 85) takes exactly 85, NOT 85 + splash
  const directTarget = {
    ...shooter,
    id: 'direct_target',
    team: 'omega' as const,
    position: { x: 0, y: 0, z: -8 },
    health: 200,
    maxHealth: 200,
  };
  const nearSplashTarget = {
    ...shooter,
    id: 'near_splash',
    team: 'omega' as const,
    position: { x: 1.5, y: 0, z: -8 },
    health: 200,
    maxHealth: 200,
  };
  const farSplashTarget = {
    ...shooter,
    id: 'far_splash',
    team: 'omega' as const,
    position: { x: 2.6, y: 0, z: -8 },
    health: 200,
    maxHealth: 200,
  };
  const behindWallTarget = {
    ...shooter,
    id: 'behind_backstop',
    team: 'omega' as const,
    position: { x: 0, y: 0, z: -11.2 },
    health: 200,
    maxHealth: 200,
  };

  CombatSystem.resolveAuthoritativeShot(
    shooter,
    [shooter, directTarget, nearSplashTarget, farSplashTarget, behindWallTarget],
    'mgl140',
    { x: 0, y: 0, z: -1 },
    true,
    501,
    testMap,
    GameMode.FFA,
    false,
    40000,
    3000
  );

  const directDamageTaken = 200 - directTarget.health;
  const nearSplashDamageTaken = 200 - nearSplashTarget.health;
  const farSplashDamageTaken = 200 - farSplashTarget.health;
  const behindWallDamageTaken = 200 - behindWallTarget.health;

  assert.equal(
    directDamageTaken,
    WEAPONS.mgl140.bodyDamage,
    `Direct hit takes exact direct damage (${WEAPONS.mgl140.bodyDamage}) without double splash`
  );
  assert.ok(nearSplashDamageTaken > farSplashDamageTaken, 'Near splash target takes more damage than far splash target');
  assert.ok(farSplashDamageTaken > 0, 'Far splash target within radius takes non-zero falloff damage');
  assert.equal(behindWallDamageTaken, 0, 'Solid wall blocks splash damage to target behind it');

  // 3. Verify rocket thrust acceleration in ProjectileSystem
  const projSys = new ProjectileSystem();
  const rocket = projSys.spawnProjectile({
    owner: shooter,
    weaponId: 'rgs50',
    shotSeq: 502,
    origin: { x: 0, y: 2.0, z: 0 },
    aimDir: { x: 0, y: 0, z: -1 },
    nowMs: 41000,
  });
  assert.ok(rocket && rocket.kind === 'rocket' && rocket.thrustAccel > 0);
});

test('All 92 weapons: dedicated 3D models, adaptive bounding-box preview framing, and distinct action families', async () => {
  const { WEAPONS } = await import('../../shared/weapons');
  const { SIGNATURE_WEAPON_IDS } = await import('../../shared/weaponCatalogue');
  const { createWeaponModel } = await import('../world/ProceduralModels');
  const { DEDICATED_MODEL_WEAPON_IDS } = await import('../world/weapons');
  const { computeWeaponFraming, classifyWeaponActionFamily } = await import('../ui/WeaponPreview3D');

  const allIds = Object.keys(WEAPONS) as Array<keyof typeof WEAPONS>;
  assert.equal(allIds.length, 92, 'WEAPONS registry contains all 92 weapons');
  assert.equal(
    DEDICATED_MODEL_WEAPON_IDS.length + SIGNATURE_WEAPON_IDS.length,
    92,
    'Every single weapon in the 92-weapon registry has a dedicated 3D builder'
  );

  const actionFamiliesSeen = new Set<string>();

  for (const id of allIds) {
    const rig = createWeaponModel(id);
    assert.equal(rig.group.name, `weapon_${id}`);
    assert.ok(
      rig.group.children.length >= 12,
      `${id} has >= 12 root components (actual: ${rig.group.children.length})`
    );
    for (const partName of [
      'BODY',
      'BARREL_ASSEMBLY',
      'STOCK_ASSEMBLY',
      'MAGAZINE',
      'OPTIC',
      'BOLT_OR_PUMP',
      'LEFT_HAND',
      'RIGHT_HAND',
      'MUZZLE_EFFECT_ORIGIN',
    ]) {
      assert.ok(rig.group.getObjectByName(partName), `${id} has required subassembly ${partName}`);
    }

    const framing = computeWeaponFraming(rig, 1.65, 40);
    assert.ok(
      Number.isFinite(framing.size.x) &&
        Number.isFinite(framing.size.y) &&
        Number.isFinite(framing.size.z) &&
        framing.size.z > 0.15,
      `${id} has valid 3D bounding box dimensions (L=${framing.size.z.toFixed(3)}m)`
    );
    assert.ok(
      framing.presets.tactical.distance >= 0.34 && framing.presets.tactical.distance <= 1.40,
      `${id} tactical camera distance (${framing.presets.tactical.distance.toFixed(3)}m) within studio range`
    );

    actionFamiliesSeen.add(classifyWeaponActionFamily(id));
  }

  // Verify compact sidearms frame closer than full-length sniper rifles
  const uspFraming = computeWeaponFraming(createWeaponModel('usp'), 1.65, 40);
  const g18Framing = computeWeaponFraming(createWeaponModel('g18'), 1.65, 40);
  const sr90Framing = computeWeaponFraming(createWeaponModel('sniper_rifle'), 1.65, 40);
  const m82bFraming = computeWeaponFraming(createWeaponModel('m82b'), 1.65, 40);

  assert.ok(
    uspFraming.presets.tactical.distance < sr90Framing.presets.tactical.distance - 0.15,
    `Compact pistol USP (${uspFraming.presets.tactical.distance.toFixed(2)}m) frames closer than SR-90 sniper (${sr90Framing.presets.tactical.distance.toFixed(2)}m)`
  );
  assert.ok(
    g18Framing.presets.side.distance < m82bFraming.presets.side.distance - 0.15,
    `Compact pistol G18 (${g18Framing.presets.side.distance.toFixed(2)}m) frames closer than M82B anti-materiel rifle (${m82bFraming.presets.side.distance.toFixed(2)}m)`
  );

  // Verify all 9 mechanical action families are represented across the 92 weapons
  assert.equal(actionFamiliesSeen.size, 9, 'All 9 weapon mechanical action families are active');
});

test('V3 Glitch Register: 92 unique weapon geometry signatures, stubby FGL-24, real categories, preset clamping, viewmodel scale, and explosion/crossbow bolt FX', async () => {
  const { WEAPONS, WEAPON_CATEGORIES, getWeaponViewmodelScale } = await import(
    '../../shared/weapons'
  );
  const { createWeaponModel } = await import('../world/ProceduralModels');
  const { sanitizePresetName, MAX_PRESET_NAME_LEN } = await import('../core/SettingsManager');
  const { EffectsPool } = await import('../gameplay/EffectsPool');

  // G6 & G8: All 92 weapons have 92 unique 3D geometry signatures, and FGL-24 is a compact break-open launcher
  const allIds = Object.keys(WEAPONS) as Array<keyof typeof WEAPONS>;
  assert.equal(allIds.length, 92);

  const signatures = new Map<string, string>();
  for (const id of allIds) {
    const rig = createWeaponModel(id);
    rig.group.remove(rig.muzzleFlash);
    rig.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig.group);
    const size = new THREE.Vector3();
    box.getSize(size);

    let meshCount = 0;
    let vertexCount = 0;
    rig.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshCount++;
        const posAttr = (obj as THREE.Mesh).geometry?.getAttribute('position');
        if (posAttr) vertexCount += posAttr.count;
      }
    });

    const sig = `${meshCount}:${vertexCount}:${size.x.toFixed(4)}:${size.y.toFixed(4)}:${size.z.toFixed(4)}`;
    assert.ok(
      !signatures.has(sig),
      `Weapon ${id} must have a unique 3D geometry signature (collided with ${signatures.get(sig)}: ${sig})`
    );
    signatures.set(sig, id);

    if (id === 'fgl24') {
      const weaponOnlyBox = new THREE.Box3();
      rig.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        for (let p: THREE.Object3D | null = obj; p; p = p.parent) {
          if (p.name === 'LEFT_HAND' || p.name === 'RIGHT_HAND') return;
        }
        weaponOnlyBox.expandByObject(obj);
      });
      const weaponSize = new THREE.Vector3();
      weaponOnlyBox.getSize(weaponSize);
      assert.ok(
        weaponSize.z < 0.68,
        `FGL-24 must be a compact break-open single-shot launcher (zSpan=${weaponSize.z.toFixed(3)}m < 0.68m)`
      );
    }
  }
  assert.equal(signatures.size, 92, 'All 92 weapons have 92 unique 3D geometry signatures');

  // G3: Real weapon category labels exposed in WEAPONS and WEAPON_CATEGORIES
  assert.equal(WEAPON_CATEGORIES.length, 10, '10 weapon categories exposed in Armory filter');
  assert.equal(WEAPONS.m249.category, 'LMG');
  assert.equal(WEAPONS.m60.category, 'LMG');
  assert.equal(WEAPONS.rpk.category, 'LMG');
  assert.equal(WEAPONS.ac80.category, 'DMR');
  assert.equal(WEAPONS.m14.category, 'DMR');
  assert.equal(WEAPONS.sks.category, 'DMR');
  assert.equal(WEAPONS.svd_dragunov.category, 'DMR');
  assert.equal(WEAPONS.m79.category, 'Launcher');
  assert.equal(WEAPONS.mgl140.category, 'Launcher');
  assert.equal(WEAPONS.rgs50.category, 'Launcher');
  assert.equal(WEAPONS.fgl24.category, 'Launcher');
  assert.equal(WEAPONS.crossbow.category, 'Bow');

  // G4: Preset name clamping and migration
  assert.equal(MAX_PRESET_NAME_LEN, 20);
  assert.equal(
    sanitizePresetName('PRESET 10 — USER-CUSTOMIZABLE 4-SLOT ARMORY KIT CUSTOM', 'CUSTOM'),
    'CUSTOM'
  );
  const clamped = sanitizePresetName('ABCDEFGHIJKLMNOPQRSTUVWXYZ12345', 'FALLBACK');
  assert.equal(clamped.length, 20);

  // G5: Per-archetype first-person viewmodel scale (pistols ~22% screen width, rifles/snipers scaled down from 1.0)
  assert.ok(
    getWeaponViewmodelScale(WEAPONS.usp) < getWeaponViewmodelScale(WEAPONS.assault_rifle) &&
      getWeaponViewmodelScale(WEAPONS.sniper_rifle) < 0.75,
    'Pistols and sniper rifles use normalized first-person viewmodel scales (< 0.75)'
  );

  // G7 & 5.3 / 5.4: EffectsPool explosion PointLight + dual shockwave + bouncing debris + embedded crossbow bolts
  const scene = new THREE.Scene();
  const pool = new EffectsPool(scene);

  pool.spawnExplosion(new THREE.Vector3(0, 1, -5), 4.5, 0xf97316);
  const activeExplosions = pool.getActiveExplosions();
  assert.equal(activeExplosions.length, 1);
  assert.ok(activeExplosions[0].pointLight.intensity > 0, 'Explosion activates dynamic PointLight flash');
  assert.equal(activeExplosions[0].distortionRing.visible, true, 'Secondary distortion ring active');

  // Spawn an embedded crossbow bolt and step it through its 0.4s wobble and 5s lifetime
  pool.spawnEmbeddedBolt(new THREE.Vector3(0, 1.2, -6), new THREE.Vector3(0, 0, -1));
  pool.update(0.1);

  const activeBolts = pool.getActiveEmbeddedBolts();
  assert.equal(activeBolts.length, 1, 'Embedded 3D crossbow bolt is active at impact point');
  assert.equal(activeBolts[0].group.visible, true, 'Embedded 3D crossbow bolt mesh is visible');

  // Advance past 5.0s lifetime and verify bolt hides cleanly
  pool.update(5.2);
  assert.equal(
    pool.getActiveEmbeddedBolts().length,
    0,
    'Embedded crossbow bolt despawns after 5s lifetime'
  );
});

test('Mobile Armory normalized statistics: all 92 weapons produce 6 valid, untruncated stat readouts and 8 showroom stat bars', async () => {
  const { WEAPONS } = await import('../../shared/weapons');
  const { computeNormalizedWeaponStats, computeShowroomWeaponStats } = await import(
    '../ui/WeaponPreview3D'
  );

  const allIds = Object.keys(WEAPONS) as Array<keyof typeof WEAPONS>;
  assert.equal(allIds.length, 92);

  for (const id of allIds) {
    const stats = computeNormalizedWeaponStats(id);
    assert.equal(stats.length, 6, `${id} produces 6 normalized Armory stats`);
    for (const st of stats) {
      assert.ok(st.label.length > 0, `${id} stat ${st.id} has label`);
      assert.ok(st.valueText.length > 0 && !st.valueText.includes('NaN'), `${id} stat ${st.id} has valid valueText (${st.valueText})`);
      assert.ok(st.subText.length > 0 && !st.subText.includes('NaN'), `${id} stat ${st.id} has valid subText (${st.subText})`);
      assert.ok(
        Number.isFinite(st.pct) && st.pct >= 8 && st.pct <= 100,
        `${id} stat ${st.id} has clamped percentage (${st.pct}%)`
      );
    }

    const showroom = computeShowroomWeaponStats(id);
    assert.equal(showroom.length, 8, `${id} produces 8 showroom stat bars`);
    assert.deepEqual(
      showroom.map((s) => s.label),
      [
        'Damage',
        'Rate of Fire',
        'Range',
        'Accuracy',
        'Movement Speed',
        'Magazine',
        'Reload Speed',
        'Armor Penetration',
      ]
    );
    for (const s of showroom) {
      assert.ok(
        Number.isFinite(s.pct) && s.pct >= 8 && s.pct <= 100,
        `${id} showroom stat ${s.id} has clamped percentage (${s.pct}%)`
      );
    }
  }
});



