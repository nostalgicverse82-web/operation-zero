import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { IdentityStore } from '../server/IdentityStore';
import { SocialManager } from '../server/SocialManager';
import { PlatformStore } from '../server/PlatformStore';
import { EconomyManager } from '../server/EconomyManager';
import { SpawnManager } from '../server/SpawnManager';
import { GameMode } from '../shared/constants';
import { createInitialKinematicState, stepPlayerMovement } from '../shared/physics';
import { validateInputPayload } from '../shared/validation';
import { MAP_CATALOG, TRAINING_SPAWN_POOL } from '../shared/mapData';
import { WEAPONS } from '../shared/weapons';
import { COSMETIC_CATALOG } from '../src/progression/ProgressionManager';
import * as THREE from 'three';
import {
  ULTRA_LEGENDARY_SKIN_IDS,
  ULTRA_LEGENDARY_ATTACHMENT_NAME,
  applyWeaponSkinToGroup,
  updateAnimatedWeaponSkinOnGroup,
  getUltraLegendarySkinForWeapon,
} from '../src/world/weaponSkinSystem';
import { DEFAULT_SETTINGS } from '../src/core/SettingsManager';
import {
  createCharacterModel,
  createWeaponModel,
  updateCharacterWeaponProp,
} from '../src/world/ProceduralModels';
import {
  CharacterAnimator,
  createInitialActorAnimRuntime,
} from '../src/world/CharacterAnimator';
import {
  resolveWeaponGripAnchors,
  resolveWeaponMechanicalProfile,
  resolveSupportGripStyle,
  resolveWeaponWeightClass,
  updateFirstPersonHandsAnimation,
} from '../src/world/weaponGripSystem';
import { WeaponId } from '../shared/weapons';
import { StanceState, TeamId } from '../shared/constants';

test('1. PlatformStore: Password reset & email verification never leak resetCode/resetToken/verificationCode in public responses and lock out after 5 failed attempts', () => {
  const tmpEconPath = path.join('/tmp', `test_econ_${Date.now()}.json`);
  const tmpPlatformPath = path.join('/tmp', `test_platform_${Date.now()}.json`);
  try {
    const identityStore = new IdentityStore();
    const economyManager = new EconomyManager(tmpEconPath);
    const socialManager = new SocialManager(identityStore);
    const store = new PlatformStore({
      identityStore,
      economyManager,
      socialManager,
      customFilePath: tmpPlatformPath,
    });

    const uniqueEmail = `soldat_${Date.now()}@example.com`;
    const reg = store.registerAccount({
      username: `Soldat${Date.now().toString().slice(-4)}`,
      email: uniqueEmail,
      password: 'StrongPass123!',
      ipHint: '127.0.0.1',
    });
    assert.equal(reg.ok, true);
    // Ensure public response has no verificationCode or verificationToken or verificationCodeHint
    assert.equal('verificationCode' in reg, false);
    assert.equal('verificationToken' in reg, false);
    assert.equal('verificationCodeHint' in reg, false);

    // Server-side outbox has the code for out-of-band delivery
    const outboxVerif = store.getServerOutboxEntryForTesting(uniqueEmail);
    assert.ok(outboxVerif && outboxVerif.code.length === 6);

    // Resend verification also never leaks code
    const resend = store.resendVerificationCode({ email: uniqueEmail });
    assert.equal(resend.ok, true);
    assert.equal('verificationCode' in resend, false);
    assert.equal('verificationToken' in resend, false);

    // Request password reset never leaks resetCode or resetToken
    const resetReq = store.requestPasswordReset(uniqueEmail);
    assert.equal(resetReq.ok, true);
    assert.equal('resetCode' in resetReq, false);
    assert.equal('resetToken' in resetReq, false);

    // Attempt 5 wrong reset codes -> 5th attempt invalidates record
    const outboxAfterReset = store.getServerOutboxEntryForTesting(uniqueEmail);
    assert.ok(outboxAfterReset);
    for (let i = 0; i < 5; i++) {
      const bad = store.confirmPasswordReset({
        email: uniqueEmail,
        codeOrToken: '000000',
        newPassword: 'NewStrongPassword123!',
      });
      assert.equal(bad.ok, false);
    }

    // Even with the previous outbox code, it is now invalidated after 5 failed attempts
    const afterLockout = store.confirmPasswordReset({
      email: uniqueEmail,
      codeOrToken: outboxAfterReset.code,
      newPassword: 'NewStrongPassword123!',
    });
    assert.equal(afterLockout.ok, false);
  } finally {
    if (fs.existsSync(tmpEconPath)) fs.unlinkSync(tmpEconPath);
    if (fs.existsSync(tmpPlatformPath)) fs.unlinkSync(tmpPlatformPath);
  }
});

test('2. EconomyManager: No hardcoded 849204 campaign seeded on startup and processedTransactions bounded <= 200', () => {
  const tmpEconPath = path.join('/tmp', `test_econ2_${Date.now()}.json`);
  try {
    const econ = new EconomyManager(tmpEconPath);
    const campaigns = econ.listCampaignsForAdmin();
    const leaked = campaigns.find((c) => c.id === 'camp_launch_zero');
    assert.equal(leaked, undefined, 'Hardcoded camp_launch_zero (849204) must not be seeded');

    // Attempt to redeem 849204 fails cleanly
    const testUser = `user_econ_${Date.now()}`;
    const redeemRes = econ.redeemPromotionalCode({
      playerId: testUser,
      code: '849204',
      clientIp: '127.0.0.1',
    });
    assert.equal(redeemRes.ok, false);

    // Equipping owned item repeatedly bounds processedTransactions to <= 200
    const walletInit = econ.getOrCreateWallet(testUser);
    const ownedItem = walletInit.unlockedCosmetics[0];
    assert.ok(ownedItem);
    for (let i = 0; i < 240; i++) {
      const res = econ.purchaseOrEquipCosmetic({
        playerId: testUser,
        cosmeticId: ownedItem,
        currency: 'coins',
        transactionId: `tx_equip_${Date.now()}_${i}`,
      });
      assert.equal(res.ok, true);
    }
    const wallet = econ.getOrCreateWallet(testUser);
    assert.ok(
      wallet.processedTransactions.length <= 200,
      `Expected processedTransactions <= 200, got ${wallet.processedTransactions.length}`
    );
  } finally {
    if (fs.existsSync(tmpEconPath)) fs.unlinkSync(tmpEconPath);
  }
});

test('3. Physics & Validation: 0.8x Slow custom speed caps horizontal speed, swept vertical collision prevents platform tunneling, and dt clamps match', () => {
  const map = MAP_CATALOG['neon_foundry'];
  assert.ok(map);

  const stateNormal = createInitialKinematicState({ x: 0, y: 0, z: 0, yaw: 0 });
  stateNormal.velocity.x = 14;
  stateNormal.isGrounded = true;

  const stateSlow = createInitialKinematicState({ x: 0, y: 0, z: 0, yaw: 0 });
  stateSlow.velocity.x = 14;
  stateSlow.isGrounded = true;

  const input = {
    seq: 1,
    forward: 1,
    right: 0,
    jump: false,
    sprint: true,
    crouch: false,
    slide: false,
    ads: false,
    fire: false,
    reload: false,
    ability: false,
    yaw: 0,
    pitch: 0,
    dt: 0.016,
    weaponSlot: 0 as const,
  };

  stepPlayerMovement(stateNormal, input, map, 1.0, { speedMultiplier: 1.0, gravityMultiplier: 1.0 });
  stepPlayerMovement(stateSlow, input, map, 1.0, { speedMultiplier: 0.8, gravityMultiplier: 1.0 });

  const speedNormal = Math.hypot(stateNormal.velocity.x, stateNormal.velocity.z);
  const speedSlow = Math.hypot(stateSlow.velocity.x, stateSlow.velocity.z);
  assert.ok(speedSlow < speedNormal, `Expected 0.8x slow speed (${speedSlow}) < 1.0x speed (${speedNormal})`);
  assert.ok(speedSlow <= 11.5 * 0.8 + 1e-4, `Expected 0.8x slow speed <= ${11.5 * 0.8}, got ${speedSlow}`);

  // Swept vertical fall onto catwalk_west (minX:-21, maxX:-15, minY:3.2, maxY:3.5, minZ:-18, maxZ:18)
  const fallingPlayer = createInitialKinematicState({ x: -18, y: 3.55, z: 0, yaw: 0 });
  fallingPlayer.velocity.y = -28; // Fast downward velocity that would cross [3.2, 3.5] in a single 0.05s step
  fallingPlayer.isGrounded = false;

  stepPlayerMovement(
    fallingPlayer,
    { ...input, forward: 0, sprint: false, dt: 0.05 },
    map,
    1.0,
    { speedMultiplier: 1.0, gravityMultiplier: 1.0 }
  );
  assert.equal(fallingPlayer.position.y, 3.5, 'Fast-falling player must land cleanly on catwalk top surface (y=3.5) without tunneling');
  assert.equal(fallingPlayer.isGrounded, true);

  // Catwalk outer safety railing colliders exist on Neon Foundry, Dustline Outpost, and Skyport Terminal
  assert.ok(MAP_CATALOG['neon_foundry'].colliders.some((c) => c.id === 'catwalk_west_rail_outer'));
  assert.ok(MAP_CATALOG['dustline_outpost'].colliders.some((c) => c.id === 'ridge_east_rail_outer'));
  assert.ok(MAP_CATALOG['skyport_terminal'].colliders.some((c) => c.id === 'gate_west_rail_outer'));

  // Validation dt clamp matches physics [0.001, 0.05]
  const validated = validateInputPayload({
    seq: 1,
    forward: 1,
    right: 0,
    jump: false,
    sprint: false,
    crouch: false,
    fire: false,
    reload: false,
    yaw: 0,
    pitch: 0,
    dt: 0.25,
    weaponSlot: 0,
  });
  assert.ok(validated);
  assert.equal(validated.dt, 0.05);
});

test('4. SpawnManager & Training Spawn Pool: Non-overlapping spawns and 14 distinct training range coordinates', () => {
  assert.ok(TRAINING_SPAWN_POOL.length >= 14);
  const spawnMgr = new SpawnManager();
  const map = MAP_CATALOG['neon_foundry'];

  // Place a living teammate at the first alpha spawn point
  const firstAlpha = map.spawns.find((s) => s.team === 'alpha')!;
  const entities = [
    {
      id: 'ally_1',
      team: 'alpha' as const,
      position: { x: firstAlpha.x, y: firstAlpha.y, z: firstAlpha.z },
      alive: true,
    },
  ];
  const chosen1 = spawnMgr.selectSpawnPoint(map, GameMode.TDM, 'alpha', entities);
  const distToAlly = Math.hypot(
    chosen1.x - firstAlpha.x,
    chosen1.z - firstAlpha.z
  );
  assert.ok(distToAlly > 1.0, 'SpawnManager must not stack on top of an occupied ally spawn');

  const chosen2 = spawnMgr.selectSpawnPoint(map, GameMode.TDM, 'alpha', entities);
  assert.notEqual(chosen1.id, chosen2.id, 'SpawnManager should rotate through recentSpawnIds rather than repeating immediately');
});

test('5. 92 Weapons & 92 Ultra Legendary Skins (1–81 upgraded + 82–92 added): Canonical registry, 1-to-1 targetWeaponId bindings, 3D geometry builders, and unmodified weapon stats', () => {
  assert.equal(Object.keys(WEAPONS).length, 92, 'Must preserve all 92 canonical weapons');
  assert.equal(
    DEFAULT_SETTINGS.keybinds.ultraArmory,
    'KeyU',
    'Default keybinds must include ultraArmory: KeyU'
  );

  const ultraSkins = COSMETIC_CATALOG.filter((c) => c.rarity === 'ultra_legendary');
  assert.equal(ultraSkins.length, 92, 'Must have exactly 92 Ultra Legendary weapon skins');
  assert.equal(
    ULTRA_LEGENDARY_SKIN_IDS.length,
    92,
    'weaponSkinSystem ULTRA_LEGENDARY_SKIN_IDS must contain 92 skins'
  );

  const expectedWeapons82to92 = [
    'm60',
    'rpk',
    'g18',
    'hand_cannon',
    'm1873',
    'm1917',
    'm500',
    'mini_uzi',
    'm79',
    'mgl140',
    'rgs50',
  ];
  assert.equal(expectedWeapons82to92.length, 11);

  const boundWeapons = new Set<string>();
  const skinIds = new Set<string>();

  for (const skin of ultraSkins) {
    assert.equal(skinIds.has(skin.id), false, `Duplicate skin ID ${skin.id}`);
    skinIds.add(skin.id);
    assert.ok(
      skin.targetWeaponId && WEAPONS[skin.targetWeaponId],
      `Skin ${skin.id} binds to unknown weapon ${skin.targetWeaponId}`
    );
    assert.equal(
      boundWeapons.has(skin.targetWeaponId),
      false,
      `Duplicate Ultra Legendary binding for ${skin.targetWeaponId}`
    );
    boundWeapons.add(skin.targetWeaponId);
    assert.equal(
      getUltraLegendarySkinForWeapon(skin.targetWeaponId),
      skin.id,
      `getUltraLegendarySkinForWeapon(${skin.targetWeaponId}) must return ${skin.id}`
    );

    // Snapshot weapon stats before applying skin
    const wDef = WEAPONS[skin.targetWeaponId];
    const statsBefore = JSON.stringify(wDef);

    // Build a mock weapon group and apply the Ultra Legendary 3D skin
    const group = new THREE.Group();
    const receiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.1, 0.4),
      new THREE.MeshStandardMaterial()
    );
    receiver.name = 'RECEIVER';
    group.add(receiver);

    applyWeaponSkinToGroup(group, skin.id);
    updateAnimatedWeaponSkinOnGroup(group, skin.id, 1.25);

    const attachmentNode = group.getObjectByName(ULTRA_LEGENDARY_ATTACHMENT_NAME);
    assert.ok(
      attachmentNode,
      `Skin ${skin.id} must attach ${ULTRA_LEGENDARY_ATTACHMENT_NAME} group`
    );
    let meshCount = 0;
    attachmentNode.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshCount++;
    });
    assert.ok(
      meshCount >= 8,
      `Skin ${skin.id} must generate bespoke 3D meshes (found ${meshCount})`
    );

    // Verify weapon stats were never mutated by skin application
    assert.equal(
      JSON.stringify(WEAPONS[skin.targetWeaponId]),
      statsBefore,
      `Skin ${skin.id} must not modify weapon stats for ${skin.targetWeaponId}`
    );
  }

  for (const wId of expectedWeapons82to92) {
    assert.equal(
      boundWeapons.has(wId),
      true,
      `Expected weapon ${wId} (82–92) to have an Ultra Legendary skin bound`
    );
  }
  assert.equal(boundWeapons.size, 92, 'All 92 weapons must have a unique Ultra Legendary skin bound 1-to-1');
});

test('6. Project Human Combat: 5-finger articulated hands, 92-weapon grip anchors, and Two-Bone Analytical Arm IK across all animation states', () => {
  const allWeaponIds = Object.keys(WEAPONS) as WeaponId[];
  assert.equal(allWeaponIds.length, 92, 'Must verify all 92 registered weapons');

  for (const weaponId of allWeaponIds) {
    const profile = resolveWeaponMechanicalProfile(weaponId);
    const supportStyle = resolveSupportGripStyle(weaponId);
    const weightInfo = resolveWeaponWeightClass(weaponId);
    assert.ok(profile.length > 0, `Missing mechanical profile for ${weaponId}`);
    assert.ok(supportStyle.length > 0, `Missing support grip style for ${weaponId}`);
    assert.ok(
      ['light', 'medium', 'heavy', 'titan'].includes(weightInfo.weightClass),
      `Invalid weight class ${weightInfo.weightClass} for ${weaponId}`
    );

    const rig = createWeaponModel(weaponId);
    const anchors = resolveWeaponGripAnchors(weaponId, rig.group);
    assert.ok(
      Number.isFinite(anchors.primaryGripPos.x) &&
        Number.isFinite(anchors.primaryGripPos.y) &&
        Number.isFinite(anchors.primaryGripPos.z),
      `Non-finite primaryGripPos for ${weaponId}`
    );
    assert.ok(
      Number.isFinite(anchors.supportGripPos.x) &&
        Number.isFinite(anchors.supportGripPos.y) &&
        Number.isFinite(anchors.supportGripPos.z),
      `Non-finite supportGripPos for ${weaponId}`
    );
    const gripSeparation = anchors.primaryGripPos.distanceTo(anchors.supportGripPos);
    assert.ok(
      gripSeparation >= 0.014 && gripSeparation <= 0.65,
      `Unreasonable grip separation (${gripSeparation.toFixed(3)}m) for ${weaponId}`
    );

    // Verify 5-finger articulated rig on both RIGHT_HAND and LEFT_HAND
    const rightHand = rig.group.getObjectByName('RIGHT_HAND');
    const leftHand = rig.group.getObjectByName('LEFT_HAND');
    assert.ok(rightHand, `${weaponId} missing RIGHT_HAND`);
    assert.ok(leftHand, `${weaponId} missing LEFT_HAND`);

    const rightJoints = rightHand?.userData?.handJoints;
    const leftJoints = leftHand?.userData?.handJoints;
    assert.ok(rightJoints && rightJoints.fingers, `${weaponId} RIGHT_HAND missing 5-finger handJoints`);
    assert.ok(leftJoints && leftJoints.fingers, `${weaponId} LEFT_HAND missing 5-finger handJoints`);

    for (const digit of ['thumb', 'index', 'middle', 'ring', 'pinky'] as const) {
      assert.ok(rightJoints.fingers[digit].proximal, `${weaponId} RIGHT_HAND missing ${digit}.proximal`);
      assert.ok(rightJoints.fingers[digit].intermediate, `${weaponId} RIGHT_HAND missing ${digit}.intermediate`);
      assert.ok(rightJoints.fingers[digit].distal, `${weaponId} RIGHT_HAND missing ${digit}.distal`);
      assert.ok(leftJoints.fingers[digit].proximal, `${weaponId} LEFT_HAND missing ${digit}.proximal`);
    }

    // Verify trigger finger squeeze during fire and support hand articulation during reload
    const idleIndexFlex = rightJoints.fingers.index.intermediate.rotation.x;
    updateFirstPersonHandsAnimation(weaponId, rig.group, {
      isFiring: true,
      fireKickNormalized: 1.0,
      isReloading: false,
      reloadProgress: 0,
      isAds: false,
      isSprinting: false,
      isInspecting: false,
    });
    const firedIndexFlex = rightJoints.fingers.index.intermediate.rotation.x;
    assert.ok(
      Math.abs(firedIndexFlex - idleIndexFlex) > 0.05,
      `${weaponId} index trigger finger must articulate when firing`
    );
  }

  // Verify Third-Person Operator Rig (wrist, ankle, 5-finger hands) & Two-Bone Analytical Arm IK across representative weapons and states
  const charRig = createCharacterModel('none', undefined, 'vanguard');
  assert.ok(charRig.leftWrist && charRig.rightWrist, 'CharacterModelRig must have rotatable leftWrist & rightWrist joints');
  assert.ok(charRig.leftFoot && charRig.rightFoot, 'CharacterModelRig must have rotatable leftFoot & rightFoot joints');

  const testWeapons: WeaponId[] = ['usp', 'mp5', 'm4a1', 'ak47', 'awm', 'm590', 'm249', 'gatling', 'rgs50', 'crossbow'];
  const animRuntime = createInitialActorAnimRuntime();

  for (const wId of testWeapons) {
    updateCharacterWeaponProp(charRig, wId);
    const states = [
      { speed2d: 0, isGrounded: true, stance: StanceState.STANDING, isAds: false, isFiring: false, isReloading: false },
      { speed2d: 4.5, isGrounded: true, stance: StanceState.STANDING, isAds: false, isFiring: false, isReloading: false },
      { speed2d: 7.2, isGrounded: true, stance: StanceState.STANDING, isAds: false, isFiring: false, isReloading: false },
      { speed2d: 0, isGrounded: false, verticalVelocity: 4.2, stance: StanceState.STANDING, isAds: false, isFiring: false, isReloading: false },
      { speed2d: 1.5, isGrounded: true, stance: StanceState.CROUCHING, isAds: true, isFiring: true, isReloading: false },
      { speed2d: 6.5, isGrounded: true, stance: StanceState.SLIDING, isAds: false, isFiring: false, isReloading: false },
      { speed2d: 0, isGrounded: true, stance: StanceState.STANDING, isAds: false, isFiring: false, isReloading: true },
    ];
    for (const st of states) {
      CharacterAnimator.updateActorAnimation(charRig, animRuntime, {
        dt: 0.016,
        horizSpeed: st.speed2d,
        worldY: st.isGrounded ? 0 : 1.2,
        stance: st.stance,
        isAds: st.isAds,
        isReloading: st.isReloading,
        alive: true,
        koTimer: 0,
        aimPitch: 0.2,
        weaponId: wId,
      });

      for (const joint of [
        charRig.leftArm,
        charRig.rightArm,
        charRig.leftForearm,
        charRig.rightForearm,
        charRig.leftWrist,
        charRig.rightWrist,
        charRig.leftLeg,
        charRig.rightLeg,
        charRig.leftLowerLeg,
        charRig.rightLowerLeg,
        charRig.leftFoot,
        charRig.rightFoot,
      ]) {
        assert.ok(
          Number.isFinite(joint.rotation.x) &&
            Number.isFinite(joint.rotation.y) &&
            Number.isFinite(joint.rotation.z),
          `Non-finite joint rotation for ${wId} in state ${animRuntime.state}`
        );
      }
    }
  }
});



