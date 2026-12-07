import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../../../shared/weapons';
import { createWeaponModel } from '../ProceduralModels';
import {
  ALL_WEAPON_GRIP_IDS,
  WEAPON_GRIP_PROFILES,
  getWeaponGripProfile,
} from '../weaponGripProfiles';
import {
  CANONICAL_SEVEN_OPERATORS,
  OPERATOR_ARM_ANATOMY_PROFILES,
  evaluateFull644CompatibilityMatrix,
  evaluateWeaponOperatorCombination,
  resolveOperatorWeaponGrip,
  resolveTriggerFingerState,
} from '../operatorGripAdaptation';
import {
  applyOperatorStyleToFirstPersonHands,
  calibrateWeaponRigHands,
  resolveWeaponGripAnchors,
  updateFirstPersonHandsAnimation,
} from '../weaponGripSystem';
import {
  applyWeaponSkinToGroup,
  getUltraLegendarySkinForWeapon,
} from '../weaponSkinSystem';

const ALL_CATALOG_WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

test('Phase 2: all 92 weapons have individual weapon_specific grip profiles with zero duplicates or gaps', () => {
  assert.equal(ALL_CATALOG_WEAPON_IDS.length, 92, 'Expected 92 canonical weapons');
  assert.equal(ALL_WEAPON_GRIP_IDS.length, 92, 'Expected 92 grip profile IDs');

  const uniqueIds = new Set(ALL_WEAPON_GRIP_IDS);
  assert.equal(uniqueIds.size, 92, 'Duplicate weapon grip profile ID detected');

  for (const weaponId of ALL_CATALOG_WEAPON_IDS) {
    const profile = getWeaponGripProfile(weaponId);
    assert.ok(profile, `Missing WeaponGripProfile for ${weaponId}`);
    assert.equal(profile.weaponId, weaponId);
    assert.equal(WEAPON_GRIP_PROFILES[weaponId].weaponId, weaponId);

    const anchors = resolveWeaponGripAnchors(weaponId);
    assert.equal(
      anchors.profileAssignmentType,
      'weapon_specific',
      `Weapon ${weaponId} fell back to generic grip profile`
    );

    // Every finite coordinate check
    for (const vec of [
      profile.primaryHand.position,
      profile.supportHand.position,
      profile.triggerRef.position,
      profile.adsAlignmentRef,
      profile.muzzleRef,
      profile.balancePoint,
    ]) {
      assert.ok(
        Number.isFinite(vec[0]) && Number.isFinite(vec[1]) && Number.isFinite(vec[2]),
        `Non-finite vector in grip profile for ${weaponId}`
      );
    }

    // Explicit 3-state trigger progression: release < ready < firing
    assert.ok(
      profile.triggerStates.release.p2[2] < profile.triggerStates.ready.p2[2] &&
        profile.triggerStates.ready.p2[2] < profile.triggerStates.firing.p2[2],
      `Trigger finger 3-state curl progression invalid for ${weaponId}`
    );
  }
});

test('Phase 2: all 7 canonical operators have distinct arm anatomy profiles and gauntlet specs', () => {
  assert.equal(CANONICAL_SEVEN_OPERATORS.length, 7);

  const armScales = new Set<string>();
  const gauntlets = new Set<string>();
  const gloves = new Set<string>();

  for (const opId of CANONICAL_SEVEN_OPERATORS) {
    const profile = OPERATOR_ARM_ANATOMY_PROFILES[opId];
    assert.ok(profile, `Missing OperatorArmAnatomyProfile for ${opId}`);
    assert.equal(profile.operatorId, opId);
    assert.ok(profile.armScaleLeft > 0.7 && profile.armScaleLeft < 0.95);
    assert.ok(profile.armScaleRight > 0.7 && profile.armScaleRight < 0.95);

    armScales.add(`${profile.armScaleLeft.toFixed(3)}:${profile.armScaleRight.toFixed(3)}`);
    gauntlets.add(profile.gauntletArchitecture);
    gloves.add(profile.gloveMaterialIdentity);
  }

  assert.equal(gauntlets.size, 7, 'Each of the 7 operators must have a distinct gauntlet architecture');
  assert.equal(gloves.size, 7, 'Each of the 7 operators must have a distinct glove material identity');
  assert.ok(armScales.size >= 6, 'Operator arm proportions should reflect distinct stature profiles');
});

test('Phase 2: complete 644-combination matrix (92 weapons × 7 operators) evaluates cleanly with 0 FAIL and 0 NOT_TESTED', () => {
  const matrix = evaluateFull644CompatibilityMatrix(true);

  assert.equal(matrix.totalCombinations, 644);
  assert.equal(matrix.testedCount, 644);
  assert.equal(matrix.notTestedCount, 0);
  assert.equal(matrix.failCount, 0, `Unexpected FAIL count in 644 matrix: ${matrix.failCount}`);
  assert.equal(matrix.warningCount, 0, `Unexpected WARNING count in 644 matrix: ${matrix.warningCount}`);
  assert.equal(matrix.passCount, 644);

  for (const opId of CANONICAL_SEVEN_OPERATORS) {
    const opBucket = matrix.byOperator[opId];
    assert.equal(opBucket.total, 92, `Operator ${opId} should cover all 92 weapons`);
    assert.equal(opBucket.pass, 92, `Operator ${opId} should pass all 92 weapons`);
  }
});

test('Phase 2: resolveTriggerFingerState transitions accurately across READY, FIRING, and RELEASE', () => {
  assert.equal(resolveTriggerFingerState(false, 0, false, false, false), 'ready');
  assert.equal(resolveTriggerFingerState(true, 0, false, false, false), 'firing');
  assert.equal(resolveTriggerFingerState(false, 0.5, false, false, false), 'firing');
  assert.equal(resolveTriggerFingerState(false, 0, true, false, false), 'release');
  assert.equal(resolveTriggerFingerState(false, 0, false, true, false), 'release');
  assert.equal(resolveTriggerFingerState(false, 0, false, false, true), 'release');
});

test('Phase 2: real 3D weapon scene-graph + 7-operator grip adaptation across cross-category weapons and Factory/Special finishes', () => {
  const representativeWeapons: WeaponId[] = [
    'assault_rifle',
    'ak47',
    'aug',
    'mp5',
    'vector',
    'shotgun',
    'm1887',
    'm1873',
    'sniper_rifle',
    'desert_eagle',
    'gatling',
    'flamethrower',
    'crossbow',
    'mgl140',
    'plasma_rifle',
  ];

  const vWrist = new THREE.Vector3();
  const vForearmEnd = new THREE.Vector3();

  for (const weaponId of representativeWeapons) {
    const rig = createWeaponModel(weaponId);
    assert.ok(rig.group, `Missing 3D weapon group for ${weaponId}`);

    const rightHand = rig.group.getObjectByName('RIGHT_HAND');
    const leftHand = rig.group.getObjectByName('LEFT_HAND');
    assert.ok(rightHand && leftHand, `Missing first-person hand groups for ${weaponId}`);
    assert.ok(
      rig.group.getObjectByName('RightHandGrip') && rig.group.getObjectByName('LeftHandGrip'),
      `Missing grip sockets for ${weaponId}`
    );
    assert.ok(rig.group.getObjectByName('TriggerSocket'), `Missing TriggerSocket for ${weaponId}`);

    const ultraSkinId = getUltraLegendarySkinForWeapon(weaponId);

    for (const opId of CANONICAL_SEVEN_OPERATORS) {
      // 1) Factory finish calibration
      applyWeaponSkinToGroup(rig.group, 'wrap_factory_slate');
      applyOperatorStyleToFirstPersonHands(rig.group, opId, weaponId, 'factory');
      calibrateWeaponRigHands(weaponId, rig.group, rig.baseLeftHandPos, opId, 'factory');

      // Exercise READY, FIRING, and RELEASE trigger states on the live rig
      const triggerStates = ['release', 'ready', 'firing'] as const;
      for (const trigState of triggerStates) {
        updateFirstPersonHandsAnimation(weaponId, rig.group, {
          isFiring: trigState === 'firing',
          fireKickNormalized: trigState === 'firing' ? 0.5 : 0,
          isReloading: false,
          reloadProgress: 0,
          isAds: false,
          isSprinting: trigState === 'release',
          isInspecting: false,
          isHolstered: false,
          triggerState: trigState,
        });
        rig.group.updateMatrixWorld(true);

        // Verify finite transforms on both hand roots & forearm attachments
        for (const handObj of [rightHand, leftHand]) {
          handObj.getWorldPosition(vWrist);
          assert.ok(
            Number.isFinite(vWrist.x) && Number.isFinite(vWrist.y) && Number.isFinite(vWrist.z),
            `Non-finite hand world position for ${weaponId} × ${opId} (${trigState})`
          );
          assert.ok(handObj.parent, `Hand detached for ${weaponId} × ${opId}`);
        }
      }

      // 2) Special (Ultra Legendary) finish calibration + clearance verification
      if (ultraSkinId) {
        applyWeaponSkinToGroup(rig.group, ultraSkinId);
        applyOperatorStyleToFirstPersonHands(rig.group, opId, weaponId, 'special');
        calibrateWeaponRigHands(weaponId, rig.group, rig.baseLeftHandPos, opId, 'special');
        rig.group.updateMatrixWorld(true);

        const resolvedSpecial = resolveOperatorWeaponGrip(weaponId, opId, 'special');
        const resolvedFactory = resolveOperatorWeaponGrip(weaponId, opId, 'factory');
        const driftM = Math.hypot(
          resolvedSpecial.primaryPos[0] - resolvedFactory.primaryPos[0],
          resolvedSpecial.primaryPos[1] - resolvedFactory.primaryPos[1],
          resolvedSpecial.primaryPos[2] - resolvedFactory.primaryPos[2]
        );
        assert.ok(
          driftM <= 0.012,
          `Special finish shifted primary grip beyond 12mm for ${weaponId} × ${opId}`
        );

        rightHand.getWorldPosition(vForearmEnd);
        assert.ok(
          Number.isFinite(vForearmEnd.x) && Number.isFinite(vForearmEnd.y),
          `Non-finite hand matrix under Special finish for ${weaponId} × ${opId}`
        );
      }
    }
  }
});

test('Phase 2: all 92 live 3D weapon models mount and calibrate without NaN or missing sockets', () => {
  for (const weaponId of ALL_CATALOG_WEAPON_IDS) {
    const rig = createWeaponModel(weaponId);
    const opId = CANONICAL_SEVEN_OPERATORS[ALL_CATALOG_WEAPON_IDS.indexOf(weaponId) % 7];
    applyOperatorStyleToFirstPersonHands(rig.group, opId, weaponId, 'factory');
    calibrateWeaponRigHands(weaponId, rig.group, rig.baseLeftHandPos, opId, 'factory');
    rig.group.updateMatrixWorld(true);

    const report = evaluateWeaponOperatorCombination(weaponId, opId);
    assert.equal(report.status, 'PASS', `${weaponId} × ${opId} failed: ${report.issues.join('; ')}`);

    const rightHand = rig.group.getObjectByName('RIGHT_HAND');
    const leftHand = rig.group.getObjectByName('LEFT_HAND');
    assert.ok(rightHand && leftHand, `Missing RIGHT_HAND or LEFT_HAND on ${weaponId}`);

    assert.ok(
      Number.isFinite(rightHand.position.x) &&
        Number.isFinite(rightHand.position.y) &&
        Number.isFinite(rightHand.position.z),
      `Non-finite rightHand position on ${weaponId}`
    );
    assert.ok(
      Number.isFinite(leftHand.position.x) &&
        Number.isFinite(leftHand.position.y) &&
        Number.isFinite(leftHand.position.z),
      `Non-finite leftHand position on ${weaponId}`
    );
  }
});
