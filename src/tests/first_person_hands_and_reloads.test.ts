import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ALL_WEAPONS_LIST, classifyWeaponActionFamily, WEAPONS } from '../../shared/weapons';
import {
  applyOperatorStyleToFirstPersonHands,
  calibrateWeaponRigHands,
  resolveSupportGripStyle,
  resolveWeaponGripAnchors,
  updateFirstPersonHandsAnimation,
} from '../world/weaponGripSystem';
import {
  createVanguardSkinnedFpArm,
  poseSkinnedFpFingers,
  solveSkinnedFpArmIK,
} from '../world/vanguardFirstPersonArmsAsset';
import {
  CANONICAL_FIRST_TEN_WEAPON_IDS,
  collectReloadEventsBetween,
  createEvaluatedReloadFrame,
  evaluateWeaponReloadFrame,
  getWeaponReloadProfile,
  isCanonicalFirstTenWeapon,
  type ReloadChoreographyStyle,
} from '../world/weaponReloadProfiles';
import {
  computeCategoryReloadChoreography,
  createFirstPersonAnimOutput,
  createFirstPersonAnimState,
  stepFirstPersonAnimController,
} from '../world/firstPersonAnimController';
import { evaluateGyroSecureContext } from '../input/GyroEngine';
import { createWeaponModel } from '../world/ProceduralModels';

test('Canonical First Ten Weapons exactly match ALL_WEAPONS_LIST.slice(0, 10)', () => {
  const expected = ALL_WEAPONS_LIST.slice(0, 10).map((w) => w.id);
  assert.deepEqual([...CANONICAL_FIRST_TEN_WEAPON_IDS], expected);
  assert.equal(CANONICAL_FIRST_TEN_WEAPON_IDS.length, 10);
  for (const id of CANONICAL_FIRST_TEN_WEAPON_IDS) {
    assert.equal(isCanonicalFirstTenWeapon(id), true);
    assert.ok(WEAPONS[id], `Weapon definition exists for ${id}`);
  }
  assert.equal(isCanonicalFirstTenWeapon('sniper_rifle'), false);
});

test('All 10 canonical weapons have model-calibrated off-center grip sockets and accurate support grip styles', () => {
  const expectedStyles: Record<string, string> = {
    assault_rifle: 'c_clamp_handguard',
    heavy_assault_rifle: 'vertical_foregrip',
    burst_rifle: 'angled_foregrip',
    precision_rifle: 'angled_foregrip',
    heavy_rifle: 'c_clamp_handguard',
    smg: 'c_clamp_handguard',
    mp40_smg: 'vertical_foregrip',
    lightweight_smg: 'vertical_foregrip',
    suppressed_smg: 'angled_foregrip',
    high_cap_smg: 'vertical_foregrip',
  };

  for (const id of CANONICAL_FIRST_TEN_WEAPON_IDS) {
    assert.equal(resolveSupportGripStyle(id), expectedStyles[id], `Support grip style for ${id}`);
    const anchors = resolveWeaponGripAnchors(id);
    // Neither palm may sit on x=0 centerline where it fuses into the receiver!
    assert.ok(anchors.primaryGripPos.x > 0.005, `${id} right grip x must offset off centerline`);
    assert.ok(anchors.supportGripPos.x < -0.005, `${id} left grip x must offset off centerline`);
    assert.ok(
      anchors.supportGripPos.z < anchors.primaryGripPos.z,
      `${id} support hand must sit forward (-Z) of pistol grip`
    );

    const rig = createWeaponModel(id);
    calibrateWeaponRigHands(id, rig.group, rig.baseLeftHandPos);

    for (const sockName of [
      'Socket_RightGrip',
      'Socket_LeftGrip',
      'Socket_Trigger',
      'Socket_Magazine',
      'Socket_ChargingHandle',
      'Socket_ReloadInteraction',
      'RightHandGripSocket',
      'LeftHandGuardSocket',
    ]) {
      const sock = rig.group.getObjectByName(sockName);
      assert.ok(sock, `${id} rig mounts ${sockName}`);
    }
  }
});

test('Skinned 1P hand rig has independent right-index trigger articulation, finite 2-bone IK, and Vanguard/Kuro-Oni identity sync', () => {
  const rightArm = createVanguardSkinnedFpArm('right');
  const leftArm = createVanguardSkinnedFpArm('left');

  // Verify trigger finger separates ready (outside guard) vs firing (squeezing trigger)
  const idx1 = rightArm.boneByName['RightHandIndex1'];
  const idx2 = rightArm.boneByName['RightHandIndex2'];
  assert.ok(idx1 && idx2, 'RightHandIndex1 and RightHandIndex2 bones exist');

  poseSkinnedFpFingers(rightArm, 'trigger_ready', 0);
  const readyIdx1 = idx1.quaternion.clone();
  const readyIdx2 = idx2.quaternion.clone();

  poseSkinnedFpFingers(rightArm, 'firing', 1.0);
  const fireIdx1 = idx1.quaternion.clone();
  const fireIdx2 = idx2.quaternion.clone();

  assert.ok(
    readyIdx1.angleTo(fireIdx1) > 0.25 && readyIdx2.angleTo(fireIdx2) > 0.2,
    'Right index finger must clearly curl onto trigger when firing vs poised outside guard when ready'
  );

  // Verify 2-bone IK yields finite bone orientations for standard & reload left-hand poses
  const testPalmPos = new THREE.Vector3(-0.03, -0.02, -0.22);
  const testRootPos = new THREE.Vector3(-0.03, -0.02, -0.22);
  for (const pose of [
    'support_c_clamp',
    'support_vertical_grip',
    'reload_mag_grab',
    'reload_drum_grab',
    'reload_bolt_slap',
    'reload_bolt_rack',
  ] as const) {
    solveSkinnedFpArmIK(
      leftArm,
      testPalmPos,
      testRootPos,
      0,
      undefined,
      'c_clamp_handguard',
      0,
      pose
    );
    for (const b of leftArm.bones) {
      assert.ok(Number.isFinite(b.quaternion.x) && Number.isFinite(b.quaternion.w));
    }
  }

  // Verify operator theme switching updates Kuro-Oni vs Vanguard armor plates cleanly
  const rig = createWeaponModel('assault_rifle');
  applyOperatorStyleToFirstPersonHands(rig.group, 'char_vanguard_default');
  let vanguardVisibleCount = 0;
  let kuroVisibleCount = 0;
  rig.group.traverse((obj) => {
    if (obj.userData?.fpChassisGroup === 'vanguard' && obj.visible) vanguardVisibleCount++;
    if (obj.userData?.fpChassisGroup === 'kuro_oni' && obj.visible) kuroVisibleCount++;
  });
  assert.ok(vanguardVisibleCount > 0, 'Vanguard armor groups visible for Vanguard operator');
  assert.equal(kuroVisibleCount, 0, 'Kuro-Oni armor groups hidden for Vanguard operator');

  applyOperatorStyleToFirstPersonHands(rig.group, 'char_kuro_oni_omega');
  vanguardVisibleCount = 0;
  kuroVisibleCount = 0;
  rig.group.traverse((obj) => {
    if (obj.userData?.fpChassisGroup === 'vanguard' && obj.visible) vanguardVisibleCount++;
    if (obj.userData?.fpChassisGroup === 'kuro_oni' && obj.visible) kuroVisibleCount++;
  });
  assert.ok(kuroVisibleCount > 0, 'Kuro-Oni forearm kote armor visible for Kuro-Oni operator');
  assert.equal(vanguardVisibleCount, 0, 'Vanguard armor groups hidden for Kuro-Oni operator');
});

test('All 10 canonical weapons have unique reload styles, 5 distinct stages, and unique kinematic signatures', () => {
  const seenStyles = new Set<ReloadChoreographyStyle>();
  const signatures = new Set<string>();
  const baseMag = new THREE.Vector3(0, -0.07, -0.09);
  const baseBolt = new THREE.Vector3(-0.02, 0.03, -0.04);
  const baseHand = new THREE.Vector3(-0.03, -0.01, -0.24);
  const out = createEvaluatedReloadFrame();

  for (const id of CANONICAL_FIRST_TEN_WEAPON_IDS) {
    const profile = getWeaponReloadProfile(id);
    assert.ok(profile, `Profile exists for ${id}`);
    assert.equal(seenStyles.has(profile.style), false, `Unique reload style for ${id}`);
    seenStyles.add(profile.style);

    // 4 strictly increasing stage boundaries defining 5 stages
    const [sA, sB, sC, sD] = profile.stages;
    assert.ok(sA > 0 && sB > sA && sC > sB && sD > sC && sD < 1, `${id} has 5 valid stages`);

    // Sample motion fingerprint across stages
    const samplePoints = [0.08, 0.26, 0.56, 0.78, 0.94];
    const parts: string[] = [];
    for (const p of samplePoints) {
      const ok = evaluateWeaponReloadFrame(id, p, baseMag, baseBolt, baseHand, out);
      assert.equal(ok, true);
      assert.ok(Number.isFinite(out.magOffsetY) && Number.isFinite(out.leftHandTargetZ));
      parts.push(
        `${out.stage}:${out.leftHandPose}:${out.magOffsetY.toFixed(3)}:${out.magRotX.toFixed(2)}:${out.boltOffsetZ.toFixed(3)}:${out.vmRollZ.toFixed(2)}`
      );
    }
    const sig = parts.join('|');
    assert.equal(signatures.has(sig), false, `${id} reload trajectory is genuinely distinct`);
    signatures.add(sig);

    // Verify seamless rest at progress=0 and progress=1
    evaluateWeaponReloadFrame(id, 0, baseMag, baseBolt, baseHand, out);
    assert.ok(Math.abs(out.magOffsetY) < 0.002 && Math.abs(out.vmRollZ) < 0.002);
    evaluateWeaponReloadFrame(id, 1, baseMag, baseBolt, baseHand, out);
    assert.ok(Math.abs(out.magOffsetY) < 0.002 && Math.abs(out.vmRollZ) < 0.002);
  }

  // Specific iconic mechanical verifications:
  // 1) MP5-SD locks forward-left cocking handle back in Stage A BEFORE mag swap, then HK-slaps in Stage D
  evaluateWeaponReloadFrame('suppressed_smg', 0.14, baseMag, baseBolt, baseHand, out);
  assert.ok(out.boltOffsetZ > 0.03, 'MP5-SD locks HK cocking handle rearward in Stage A');
  evaluateWeaponReloadFrame('suppressed_smg', 0.79, baseMag, baseBolt, baseHand, out);
  assert.equal(out.leftHandPose, 'reload_bolt_slap', 'MP5-SD uses open-palm HK slap in Stage D');

  // 2) PP-90M1 uses wide-palm drum grip and twists drum during removal
  evaluateWeaponReloadFrame('high_cap_smg', 0.34, baseMag, baseBolt, baseHand, out);
  assert.equal(out.leftHandPose, 'reload_drum_grab', 'PP-90M1 uses wide drum grip pose');
  assert.ok(
    Math.abs(out.magRotZ) > 0.25 && Math.abs(out.magRotY) > 0.1,
    'PP-90M1 twists 50-rd drum to unlatch'
  );

  // 3) FAL-PARA rocks magazine forward during rock-and-lock removal (Stage B peak)
  evaluateWeaponReloadFrame('heavy_rifle', 0.35, baseMag, baseBolt, baseHand, out);
  assert.ok(Math.abs(out.magRotX) > 0.35, 'FAL-PARA uses pronounced rock-and-lock pitch');

  // 4) M16A4 uses open-palm ping-pong paddle slap in Stage D
  evaluateWeaponReloadFrame('burst_rifle', 0.80, baseMag, baseBolt, baseHand, out);
  assert.equal(out.leftHandPose, 'reload_bolt_slap', 'M16A4 slaps bolt-catch paddle in Stage D');
});

test('Reload lifecycle events fire deterministically once per threshold and controller blends cleanly on interruption', () => {
  for (const id of CANONICAL_FIRST_TEN_WEAPON_IDS) {
    const profile = getWeaponReloadProfile(id)!;
    const collected: string[] = [];
    let prev = -0.001;
    for (let step = 0; step <= 40; step++) {
      const cur = step / 40;
      const evs = collectReloadEventsBetween(id, prev, cur);
      for (const e of evs) {
        collected.push(e.type);
      }
      prev = cur;
    }
    assert.equal(
      collected.length,
      profile.events.length,
      `${id} fires every reload lifecycle event exactly once`
    );
    assert.equal(collected[0], 'RELOAD_BEGIN');
    assert.equal(collected[collected.length - 1], 'RELOAD_COMPLETE');
  }

  // Test clean cancellation / interruption recovery in FirstPersonAnimController + weaponGripSystem
  const animState = createFirstPersonAnimState('suppressed_smg');
  const animOut = createFirstPersonAnimOutput();
  const rig = createWeaponModel('suppressed_smg');

  // Mid-reload frame
  stepFirstPersonAnimController(
    animState,
    {
      dt: 0.016,
      nowSec: 1.0,
      weaponId: 'suppressed_smg',
      horizSpeed: 0,
      velX: 0,
      velY: 0,
      velZ: 0,
      yaw: 0,
      pitch: 0,
      isGrounded: true,
      isSprinting: false,
      isCrouching: false,
      isSliding: false,
      isAds: false,
      isReloading: true,
      reloadProgress: 0.45,
      isFiring: false,
      weaponKickZ: 0,
      recoilPitchOffset: 0,
      weaponSwitchRemainingSec: 0,
      weaponSwitchDurationSec: 0.24,
      inspectRemainingSec: 0,
      isHolstered: false,
      reducedMotion: false,
      sinceFireSec: 5,
    },
    animOut
  );
  const midReloadRoll = Math.abs(animOut.rotOffsetZ);
  assert.ok(midReloadRoll > 0.05, 'Reload visibly cants viewmodel');

  // Cancel reload immediately (e.g. sprint / weapon switch)
  stepFirstPersonAnimController(
    animState,
    {
      dt: 0.016,
      nowSec: 1.016,
      weaponId: 'suppressed_smg',
      horizSpeed: 0,
      velX: 0,
      velY: 0,
      velZ: 0,
      yaw: 0,
      pitch: 0,
      isGrounded: true,
      isSprinting: false,
      isCrouching: false,
      isSliding: false,
      isAds: false,
      isReloading: false,
      reloadProgress: 0,
      isFiring: false,
      weaponKickZ: 0,
      recoilPitchOffset: 0,
      weaponSwitchRemainingSec: 0,
      weaponSwitchDurationSec: 0.24,
      inspectRemainingSec: 0,
      isHolstered: false,
      reducedMotion: false,
      sinceFireSec: 5,
    },
    animOut
  );
  assert.ok(Math.abs(animOut.rotOffsetZ) < 0.02, 'Cancelled reload clears reload cant cleanly');

  // Verify updateFirstPersonHandsAnimation handles reload -> ready cleanly without NaNs
  updateFirstPersonHandsAnimation('suppressed_smg', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
  });
  const rc = computeCategoryReloadChoreography(
    'suppressed_smg',
    classifyWeaponActionFamily('suppressed_smg'),
    0.8
  );
  assert.ok(Number.isFinite(rc.vmRollZ) && Number.isFinite(rc.vmYawY));
});

test('Mobile gyroscope secure-context guard flags LAN HTTP honestly and allows HTTPS & localhost', () => {
  const lanHttp = evaluateGyroSecureContext(false, 'http:', '192.168.68.107');
  assert.equal(lanHttp.secure, false);
  assert.match(lanHttp.reason, /insecure HTTP/i);
  assert.match(lanHttp.reason, /HTTPS/i);

  const httpsOrigin = evaluateGyroSecureContext(true, 'https:', '192.168.68.107');
  assert.equal(httpsOrigin.secure, true);
  assert.equal(httpsOrigin.reason, '');

  const localOrigin = evaluateGyroSecureContext(true, 'http:', 'localhost');
  assert.equal(localOrigin.secure, true);
});

test('M416 1P skinned arms bind with Identity matrix (zero 10cm vertex drift), omit floating finger blocks, and lock onto live TRIGGER_SHOE', () => {
  const rig = createWeaponModel('assault_rifle');
  rig.group.updateMatrixWorld(true);

  const triggerShoe = rig.group.getObjectByName('TRIGGER_SHOE');
  assert.ok(triggerShoe, 'M416 TRIGGER_SHOE must remain live after 1P static batching');
  const trigPos = triggerShoe.getWorldPosition(new THREE.Vector3());

  const rightHand = rig.group.getObjectByName('RIGHT_HAND')!;
  const leftHand = rig.group.getObjectByName('LEFT_HAND')!;
  const rArm = rightHand.userData.__handRig.skinnedArm;
  const lArm = leftHand.userData.__handRig.skinnedArm;
  assert.ok(rArm && lArm, 'Both 1P skinned arm rigs exist');

  // 1. Identity bindMatrix prevents vertex-to-bone double-scaling & 10cm offset drift
  const identityElems = new THREE.Matrix4().elements;
  for (const [label, arm] of [['right', rArm], ['left', lArm]] as const) {
    const bm = arm.skinnedMesh.bindMatrix.elements;
    for (let i = 0; i < 16; i++) {
      assert.ok(
        Math.abs(bm[i] - identityElems[i]) < 1e-6,
        `${label} SkinnedMesh bindMatrix[${i}] must be Identity (got ${bm[i]})`
      );
    }
    // 2. Zero floating geometric gold plates attached to finger/thumb bones
    const forbiddenMeshes: string[] = [];
    arm.handBone.traverse((obj: THREE.Object3D) => {
      if (obj instanceof THREE.Mesh) forbiddenMeshes.push(obj.name);
    });
    assert.deepEqual(
      forbiddenMeshes,
      [],
      `${label} hand/finger bones must not carry floating geometric plate meshes (found: ${forbiddenMeshes.join(', ')})`
    );
  }

  // 3. Ready vs Firing index finger alignment relative to physical TRIGGER_SHOE
  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: false,
    fireKickNormalized: 0,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
    triggerSqueeze: 0,
  });
  rig.group.updateMatrixWorld(true);
  const idx2Ready = rArm.boneByName['RightHandIndex2'].getWorldPosition(new THREE.Vector3());
  assert.ok(
    idx2Ready.x > 0.015,
    `Right index must sit outside right wall of trigger guard when ready (x=${idx2Ready.x.toFixed(4)})`
  );

  updateFirstPersonHandsAnimation('assault_rifle', rig.group, {
    isFiring: true,
    fireKickNormalized: 0.9,
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isInspecting: false,
    triggerSqueeze: 1.0,
  });
  rig.group.updateMatrixWorld(true);
  const idx3Fire = rArm.boneByName['RightHandIndex3'].getWorldPosition(new THREE.Vector3());
  const fireDist = idx3Fire.distanceTo(trigPos);
  assert.ok(
    fireDist < 0.025,
    `Right index distal joint must converge onto TRIGGER_SHOE when firing (dist=${fireDist.toFixed(4)}m)`
  );
  assert.ok(
    Math.abs(triggerShoe.rotation.x) > 0.25,
    `Physical TRIGGER_SHOE must pivot rearward when firing (rotX=${triggerShoe.rotation.x.toFixed(3)})`
  );
});

