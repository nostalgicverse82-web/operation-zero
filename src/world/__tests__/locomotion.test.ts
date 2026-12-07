import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import { StanceState } from '../../../shared/constants';
import {
  CharacterAnimator,
  createInitialActorAnimRuntime,
  getCharacterPostureProfile,
} from '../CharacterAnimator';
import { createCharacterModel, createWeaponModel } from '../ProceduralModels';
import {
  createInitialThirdPersonCameraState,
  getOperatorBoundingMetrics,
  ThirdPersonCameraRig,
} from '../ThirdPersonCameraRig';
import {
  applyOperatorStyleToFirstPersonHands,
  FP_OPERATOR_HAND_THEMES,
  updateFirstPersonHandsAnimation,
} from '../weaponGripSystem';

function assertAll53BonesFinite(rig: ReturnType<typeof createCharacterModel>, context: string) {
  let skinnedMeshFound = false;
  rig.root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      skinnedMeshFound = true;
      assert.equal(
        obj.skeleton.bones.length,
        53,
        `${context}: expected 53 bones in SkinnedMesh.skeleton, found ${obj.skeleton.bones.length}`
      );
      for (const bone of obj.skeleton.bones) {
        assert.ok(
          Number.isFinite(bone.position.x) &&
            Number.isFinite(bone.position.y) &&
            Number.isFinite(bone.position.z),
          `${context}: bone ${bone.name} position must be finite`
        );
        assert.ok(
          Number.isFinite(bone.quaternion.x) &&
            Number.isFinite(bone.quaternion.y) &&
            Number.isFinite(bone.quaternion.z) &&
            Number.isFinite(bone.quaternion.w),
          `${context}: bone ${bone.name} quaternion must be finite`
        );
      }
    }
  });
  assert.ok(skinnedMeshFound, `${context}: expected SkinnedMesh with 53-bone skeleton`);
}

describe('Shared Locomotion & Third-Person Camera Foundation (Session 01)', () => {
  it('preserves Vanguard Mk-IX Aegis and Kuro-Oni Mk-X Shogun on the shared 53-bone rig with distinct posture profiles', () => {
    const vanguardRig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
    const kuroRig = createCharacterModel('omega', 'strafer', 'char_kuro_oni_omega');

    assert.equal(vanguardRig.chassisType, 'vanguard');
    assert.equal(kuroRig.chassisType, 'kuro_oni');

    const vanguardProfile = getCharacterPostureProfile(vanguardRig.chassisType);
    const kuroProfile = getCharacterPostureProfile(kuroRig.chassisType);

    assert.equal(vanguardProfile.id, 'vanguard');
    assert.equal(kuroProfile.id, 'kuro_oni');
    assert.ok(
      kuroProfile.sprintLeanMultiplier > vanguardProfile.sprintLeanMultiplier,
      'Kuro-Oni should have a more aggressive cyber-samurai sprint lean than Vanguard'
    );
    assert.ok(
      kuroProfile.turnBankMultiplier > vanguardProfile.turnBankMultiplier,
      'Kuro-Oni should have higher agile turn banking responsiveness'
    );

    assertAll53BonesFinite(vanguardRig, 'Vanguard initial rig');
    assertAll53BonesFinite(kuroRig, 'Kuro-Oni initial rig');
  });

  it('reverses gait phase during backward walk/run instead of playing forward run while moving backward', () => {
    for (const skinId of ['char_vanguard_default', 'char_kuro_oni_omega'] as const) {
      const rigFwd = createCharacterModel('alpha', 'strafer', skinId);
      const runtimeFwd = createInitialActorAnimRuntime();
      const rigBack = createCharacterModel('alpha', 'strafer', skinId);
      const runtimeBack = createInitialActorAnimRuntime();

      for (let i = 0; i < 15; i++) {
        CharacterAnimator.updateActorAnimation(rigFwd, runtimeFwd, {
          dt: 1 / 60,
          alive: true,
          koTimer: 0,
          stance: StanceState.STANDING,
          worldY: 0,
          horizSpeed: 5.0,
          velocityX: 0,
          velocityY: 0,
          velocityZ: -5.0,
          yaw: 0, // facing -Z, moving -Z => forward
          isGrounded: true,
        });
        CharacterAnimator.updateActorAnimation(rigBack, runtimeBack, {
          dt: 1 / 60,
          alive: true,
          koTimer: 0,
          stance: StanceState.STANDING,
          worldY: 0,
          horizSpeed: 5.0,
          velocityX: 0,
          velocityY: 0,
          velocityZ: 5.0,
          yaw: 0, // facing -Z, moving +Z => backward
          isGrounded: true,
        });
      }

      assert.equal(runtimeFwd.locomotionSubState, 'WALK_FWD');
      assert.equal(runtimeBack.locomotionSubState, 'WALK_BACK');
      assert.ok(
        runtimeFwd.walkPhase > 0 && runtimeBack.walkPhase < 0,
        `${skinId}: forward walkPhase (${runtimeFwd.walkPhase}) must advance positively while backward walkPhase (${runtimeBack.walkPhase}) reverses negatively`
      );
      assertAll53BonesFinite(rigFwd, `${skinId} forward walk`);
      assertAll53BonesFinite(rigBack, `${skinId} backward walk`);
    }
  });

  it('synthesizes distinct left and right strafe sub-states with pelvis twist and upper-spine counter-rotation', () => {
    const rigLeft = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
    const rtLeft = createInitialActorAnimRuntime();
    const rigRight = createCharacterModel('omega', 'strafer', 'char_kuro_oni_omega');
    const rtRight = createInitialActorAnimRuntime();

    for (let i = 0; i < 18; i++) {
      CharacterAnimator.updateActorAnimation(rigLeft, rtLeft, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 6.2,
        moveForward: 0,
        moveRight: -1,
        isRunning: true,
        isGrounded: true,
      });
      CharacterAnimator.updateActorAnimation(rigRight, rtRight, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 6.2,
        moveForward: 0,
        moveRight: 1,
        isRunning: true,
        isGrounded: true,
      });
    }

    assert.equal(rtLeft.locomotionSubState, 'STRAFE_LEFT');
    assert.equal(rtRight.locomotionSubState, 'STRAFE_RIGHT');
    assert.ok((rtLeft.moveDirRight ?? 0) < -0.7);
    assert.ok((rtRight.moveDirRight ?? 0) > 0.7);

    // Pelvis yaw on left strafe vs right strafe should twist in opposite directions
    const leftPelvisEuler = new THREE.Euler().setFromQuaternion(rigLeft.hipsBone!.quaternion, 'XYZ');
    const rightPelvisEuler = new THREE.Euler().setFromQuaternion(
      rigRight.hipsBone!.quaternion,
      'XYZ'
    );
    assert.notEqual(
      Math.sign(leftPelvisEuler.y),
      Math.sign(rightPelvisEuler.y),
      'Left and right strafe pelvis yaw twist should have opposite signs'
    );
  });

  it('applies clamped angular-velocity banking roll during sprint turns and triggers sprint-stop deceleration recovery', () => {
    const rig = createCharacterModel('omega', 'strafer', 'char_kuro_oni_omega');
    const rt = createInitialActorAnimRuntime();

    // 1. Sprint with sharp right turn (yawRate = -3.6 rad/s)
    for (let i = 0; i < 20; i++) {
      CharacterAnimator.updateActorAnimation(rig, rt, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 8.9,
        moveForward: 1,
        moveRight: 0.25,
        yawRate: -3.6,
        isSprinting: true,
        isGrounded: true,
      });
    }

    assert.equal(rt.state, 'SPRINT');
    assert.equal(rt.locomotionSubState, 'SPRINT');
    assert.ok(
      Math.abs(rt.turnBankRoll ?? 0) > 0.03 && Math.abs(rt.turnBankRoll ?? 0) <= 0.141,
      `Expected clamped sprint turn bank roll in (0.03, 0.14], got ${rt.turnBankRoll}`
    );

    // 2. Sudden stop from sprint -> triggers SPRINT_STOP deceleration recovery
    CharacterAnimator.updateActorAnimation(rig, rt, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 0.2,
      moveForward: 0,
      moveRight: 0,
      yawRate: 0,
      isSprinting: false,
      isGrounded: true,
    });

    assert.ok(
      (rt.decelRecoveryTimer ?? 0) > 0.15,
      'Sudden sprint stop should trigger decelRecoveryTimer'
    );
    assert.equal(rt.locomotionSubState, 'SPRINT_STOP');
    assertAll53BonesFinite(rig, 'Kuro-Oni sprint stop');
  });

  it('executes 4-stage athletic jump (JUMP_TAKEOFF -> AIR_RISE -> AIR_FALL -> LANDING_RECOVERY) without locking horizontal movement', () => {
    const rig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
    const rt = createInitialActorAnimRuntime();

    // Grounded run first
    CharacterAnimator.updateActorAnimation(rig, rt, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 6.4,
      velocityY: 0,
      isGrounded: true,
      isRunning: true,
    });

    // Stage 1: Jump Takeoff (grounded -> airborne with upward velocity)
    CharacterAnimator.updateActorAnimation(rig, rt, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0.12,
      horizSpeed: 6.4,
      velocityY: 7.4,
      isGrounded: false,
      isRunning: true,
    });
    assert.equal(rt.state, 'JUMP');
    assert.equal(rt.locomotionSubState, 'JUMP_TAKEOFF');

    // Stage 2: Airborne Rise (after takeoff window expires, still ascending)
    for (let i = 0; i < 12; i++) {
      CharacterAnimator.updateActorAnimation(rig, rt, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0.65,
        horizSpeed: 6.4,
        velocityY: 3.2,
        isGrounded: false,
        isRunning: true,
      });
    }
    assert.equal(rt.locomotionSubState, 'AIR_RISE');
    const riseLeftKnee = rig.leftLowerLeg.quaternion.clone();

    // Stage 3: Airborne Fall (descending toward ground)
    for (let i = 0; i < 10; i++) {
      CharacterAnimator.updateActorAnimation(rig, rt, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0.45,
        horizSpeed: 6.4,
        velocityY: -4.8,
        isGrounded: false,
        isRunning: true,
      });
    }
    assert.equal(rt.state, 'FALL');
    assert.equal(rt.locomotionSubState, 'AIR_FALL');
    const fallLeftKnee = rig.leftLowerLeg.quaternion.clone();
    assert.ok(
      riseLeftKnee.angleTo(fallLeftKnee) > 0.08,
      'Airborne fall posture must extend legs relative to airborne rise tuck'
    );

    // Stage 4: Touchdown Landing into Run (landingTimer active while continuing horizontal run)
    CharacterAnimator.updateActorAnimation(rig, rt, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 6.4,
      velocityY: -6.2,
      isGrounded: true,
      isRunning: true,
    });
    assert.ok((rt.landingTimer ?? 0) > 0.2, 'Touchdown must activate landing compression timer');
    assert.equal(
      rt.state,
      'RUN',
      'Landing while holding movement must transition immediately into RUN without freezing'
    );
    assertAll53BonesFinite(rig, 'Vanguard 4-stage jump & landing');
  });

  it('maintains frame-rate-independent ThirdPersonCameraRig full-body framing, operator bounding metrics, and wall collision safety', () => {
    const vanguardMetrics = getOperatorBoundingMetrics('char_vanguard_default');
    const kuroOniMetrics = getOperatorBoundingMetrics('char_kuro_oni_omega');
    assert.ok(
      kuroOniMetrics.height > vanguardMetrics.height,
      'Kuro-Oni bounding height must exceed Vanguard to account for kabuto horns and sashimono banners'
    );

    const camIdle = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 200);
    const stateIdle = createInitialThirdPersonCameraState();
    const playerPos = new THREE.Vector3(4, 0, -12);

    ThirdPersonCameraRig.update(camIdle, stateIdle, {
      dt: 1 / 60,
      playerPos,
      velocityY: 0,
      horizSpeed: 0,
      yaw: 0,
      pitch: 0,
      eyeHeight: 1.6,
      isGrounded: true,
      isSprinting: false,
      isAds: false,
      isSliding: false,
      characterHeight: vanguardMetrics.height,
      characterRadius: vanguardMetrics.radius,
      baseFov: 75,
    });
    const idleDist = stateIdle.currentDistance;

    // Verify Kuro-Oni automatically receives a larger follow distance than Vanguard at the same FOV
    const stateKuro = createInitialThirdPersonCameraState();
    ThirdPersonCameraRig.update(camIdle, stateKuro, {
      dt: 1 / 60,
      playerPos,
      velocityY: 0,
      horizSpeed: 0,
      yaw: 0,
      pitch: 0,
      eyeHeight: 1.6,
      isGrounded: true,
      isSprinting: false,
      isAds: false,
      isSliding: false,
      characterHeight: kuroOniMetrics.height,
      characterRadius: kuroOniMetrics.radius,
      baseFov: 75,
    });
    assert.ok(
      stateKuro.currentDistance > idleDist,
      `Kuro-Oni follow distance (${stateKuro.currentDistance.toFixed(2)}m) must exceed Vanguard (${idleDist.toFixed(2)}m)`
    );

    const cam30 = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 200);
    const state30 = createInitialThirdPersonCameraState();
    const cam120 = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 200);
    const state120 = createInitialThirdPersonCameraState();

    // Simulate 0.5 seconds at 30 FPS (15 steps) vs 120 FPS (60 steps) during sprint
    for (let i = 0; i < 15; i++) {
      ThirdPersonCameraRig.update(cam30, state30, {
        dt: 1 / 30,
        playerPos,
        velocityY: 0,
        horizSpeed: 8.8,
        yaw: 0.4,
        pitch: -0.08,
        eyeHeight: 1.6,
        isGrounded: true,
        isSprinting: true,
        isAds: false,
        isSliding: false,
        characterHeight: vanguardMetrics.height,
        characterRadius: vanguardMetrics.radius,
        baseFov: 75,
      });
    }
    for (let i = 0; i < 60; i++) {
      ThirdPersonCameraRig.update(cam120, state120, {
        dt: 1 / 120,
        playerPos,
        velocityY: 0,
        horizSpeed: 8.8,
        yaw: 0.4,
        pitch: -0.08,
        eyeHeight: 1.6,
        isGrounded: true,
        isSprinting: true,
        isAds: false,
        isSliding: false,
        characterHeight: vanguardMetrics.height,
        characterRadius: vanguardMetrics.radius,
        baseFov: 75,
      });
    }

    const posDiff = cam30.position.distanceTo(cam120.position);
    assert.ok(
      posDiff < 0.05,
      `ThirdPersonCameraRig must be frame-rate independent (30fps vs 120fps diff = ${posDiff.toFixed(4)}m)`
    );
    assert.ok(
      state120.currentDistance > idleDist + 0.1,
      `Sprint should subtly increase follow distance (${state120.currentDistance.toFixed(2)}m vs idle ${idleDist.toFixed(2)}m)`
    );
  });

  it('styles 1P hands and character-specific 3D vambraces/gauntlets for all 7 operators, angles left support forearm from lower-left, and relaxes fingers when holstered', () => {
    const m4Rig = createWeaponModel('assault_rifle');
    const leftForearmAxis = m4Rig.group.getObjectByName('LEFT_HAND_FOREARM_AXIS');
    const rightForearmAxis = m4Rig.group.getObjectByName('RIGHT_HAND_FOREARM_AXIS');
    assert.ok(leftForearmAxis, 'LEFT_HAND_FOREARM_AXIS must exist on 1P weapon rig');
    assert.ok(rightForearmAxis, 'RIGHT_HAND_FOREARM_AXIS must exist on 1P weapon rig');

    // Left forearm axis must angle downward (rotation.x > 0.30) and strongly outward-left (rotation.y < -0.75)
    // while right forearm angles outward-right (rotation.y > 0.15) so the two arms never run parallel
    assert.ok(
      leftForearmAxis.rotation.x > 0.3 && leftForearmAxis.rotation.y < -0.75,
      `Left support forearm must angle outward-left (-X) and downward (-Y), got rot=(${leftForearmAxis.rotation.x.toFixed(2)}, ${leftForearmAxis.rotation.y.toFixed(2)})`
    );
    assert.ok(
      rightForearmAxis.rotation.y > 0.15,
      `Right trigger forearm must angle toward lower-right (+X), got rot.y=${rightForearmAxis.rotation.y.toFixed(2)}`
    );

    // Verify Vanguard vs Kuro-Oni 3D chassis sub-assembly toggling on 1P hands
    applyOperatorStyleToFirstPersonHands(m4Rig.group, 'char_vanguard_default');
    let vanguardVisibleCount = 0;
    let kuroOniVisibleCount = 0;
    m4Rig.group.traverse((child) => {
      if (child.userData?.fpChassisGroup === 'vanguard' && child.visible) vanguardVisibleCount++;
      if (child.userData?.fpChassisGroup === 'kuro_oni' && child.visible) kuroOniVisibleCount++;
    });
    assert.ok(
      vanguardVisibleCount >= 2 && kuroOniVisibleCount === 0,
      `Vanguard 1P hands must show Vanguard Aegis vambrace sub-assemblies (${vanguardVisibleCount}) and hide Kuro-Oni kote (${kuroOniVisibleCount})`
    );

    applyOperatorStyleToFirstPersonHands(m4Rig.group, 'char_kuro_oni_omega');
    vanguardVisibleCount = 0;
    kuroOniVisibleCount = 0;
    m4Rig.group.traverse((child) => {
      if (child.userData?.fpChassisGroup === 'vanguard' && child.visible) vanguardVisibleCount++;
      if (child.userData?.fpChassisGroup === 'kuro_oni' && child.visible) kuroOniVisibleCount++;
    });
    assert.ok(
      kuroOniVisibleCount >= 4 && vanguardVisibleCount === 0,
      `Kuro-Oni 1P hands must show Kuro-Oni Oda-Gote & Tekko sub-assemblies (${kuroOniVisibleCount}) and hide Vanguard (${vanguardVisibleCount})`
    );

    // Verify all 7 operator hand themes apply distinct armor & trim colors
    for (const skinId of Object.keys(FP_OPERATOR_HAND_THEMES)) {
      applyOperatorStyleToFirstPersonHands(m4Rig.group, skinId);
      const expectedTheme = FP_OPERATOR_HAND_THEMES[skinId];
      let matchedArmor = false;
      let matchedTrim = false;
      m4Rig.group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          if (child.userData?.fpHandRole === 'armor') {
            assert.equal(child.material.color.getHex(), expectedTheme.armorColor);
            matchedArmor = true;
          } else if (child.userData?.fpHandRole === 'trim') {
            assert.equal(child.material.color.getHex(), expectedTheme.trimColor);
            matchedTrim = true;
          }
        }
      });
      assert.ok(matchedArmor && matchedTrim, `Operator hand theme ${skinId} must style armor and trim meshes`);
    }

    // Verify 1P holstered state relaxes finger curl compared to armed rifle grip
    updateFirstPersonHandsAnimation('assault_rifle', m4Rig.group, {
      isFiring: false,
      fireKickNormalized: 0,
      isReloading: false,
      reloadProgress: 0,
      isAds: false,
      isSprinting: false,
      isInspecting: false,
      isHolstered: false,
    });
    const rHand = m4Rig.group.getObjectByName('RIGHT_HAND');
    const rHandRig = rHand?.userData?.__handRig;
    const armedMidCurl = rHandRig?.middle?.proximal?.rotation?.y ?? 0;

    updateFirstPersonHandsAnimation('assault_rifle', m4Rig.group, {
      isFiring: false,
      fireKickNormalized: 0,
      isReloading: false,
      reloadProgress: 0,
      isAds: false,
      isSprinting: false,
      isInspecting: false,
      isHolstered: true,
    });
    const holsteredMidCurl = rHandRig?.middle?.proximal?.rotation?.y ?? 0;
    assert.ok(
      holsteredMidCurl < armedMidCurl * 0.45 && holsteredMidCurl < 0.35,
      `1P holstered middle finger curl (${holsteredMidCurl.toFixed(2)}) must relax open from armed grip (${armedMidCurl.toFixed(2)})`
    );
  });

  it('transitions cleanly between 3P two-handed weapon grip and symmetrical anatomical unarmed hand/wrist posture without wrist pinching', () => {
    for (const [team, skinId] of [
      ['alpha', 'char_vanguard_default'],
      ['omega', 'char_kuro_oni_omega'],
    ] as const) {
      const rig = createCharacterModel(team, 'strafer', skinId);
      const rt = createInitialActorAnimRuntime();

      // 1. Armed two-handed rifle grip
      rig.gunProp.visible = true;
      for (let i = 0; i < 20; i++) {
        CharacterAnimator.updateActorAnimation(rig, rt, {
          dt: 1 / 60,
          alive: true,
          koTimer: 0,
          stance: StanceState.STANDING,
          worldY: 0,
          horizSpeed: 0,
          isGrounded: true,
          weaponId: 'assault_rifle',
          lobbyShowcasePose: true,
          isUnarmed: false,
        });
      }
      const armedRightWristY = rig.rightWrist!.rotation.y;
      assert.ok(
        armedRightWristY < -0.1,
        `${skinId} armed rightWrist.rotation.y (${armedRightWristY.toFixed(2)}) should pronate into pistol grip`
      );

      // 2. Unarmed / Holstered inspection posture (gunProp hidden / isUnarmed: true)
      rig.gunProp.visible = false;
      for (let i = 0; i < 30; i++) {
        CharacterAnimator.updateActorAnimation(rig, rt, {
          dt: 1 / 60,
          alive: true,
          koTimer: 0,
          stance: StanceState.STANDING,
          worldY: 0,
          horizSpeed: 0,
          isGrounded: true,
          weaponId: 'assault_rifle',
          lobbyShowcasePose: true,
          isUnarmed: true,
        });
      }

      // In unarmed stance, total left-arm Y supination (~ -1.14 rad) is distributed across
      // leftArm, leftForearm, and leftWrist so the left palm faces inward (+X) with zero wrist pinching
      const totalLeftY =
        rig.leftArm.rotation.y + rig.leftForearm.rotation.y + rig.leftWrist!.rotation.y;
      assert.ok(
        totalLeftY < -0.95 && Math.abs(rig.leftWrist!.rotation.y) < 0.55,
        `${skinId} unarmed left arm total Y supination (${totalLeftY.toFixed(2)}) must orient palm inward while keeping single-bone wrist twist (${rig.leftWrist!.rotation.y.toFixed(2)}) unpinched`
      );
      assert.ok(
        Math.abs(rig.rightWrist!.rotation.y - 0.06) < 0.15,
        `${skinId} unarmed rightWrist.rotation.y (${rig.rightWrist!.rotation.y.toFixed(2)}) must keep palm inward toward right thigh`
      );
      const rFingers = rig.rightWrist!.userData?.handJoints?.fingers;
      if (rFingers?.middle?.proximal) {
        assert.ok(
          rFingers.middle.proximal.rotation.x < 0.35,
          `${skinId} unarmed middle finger curl (${rFingers.middle.proximal.rotation.x.toFixed(2)}) must relax from rifle fist`
        );
      }
      assertAll53BonesFinite(rig, `${skinId} unarmed posture`);
    }
  });
});

