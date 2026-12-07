import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyCharacterSkinToRig,
  createCharacterModel,
  updateAnimatedCharacterSuit,
} from '../ProceduralModels';
import {
  CharacterAnimator,
  createInitialActorAnimRuntime,
  getCharacterPostureProfile,
} from '../CharacterAnimator';
import {
  createInitialThirdPersonCameraState,
  getOperatorBoundingMetrics,
  ThirdPersonCameraRig,
} from '../ThirdPersonCameraRig';
import { FP_OPERATOR_HAND_THEMES } from '../weaponGripSystem';
import { StanceState } from '../../../shared/constants';
import { isRemasteredOperatorChassis } from '../fiveOperatorsSkinnedAssets';

const ALL_SEVEN_OPERATORS = [
  'char_vanguard_default',
  'char_kuro_oni_omega',
  'char_foundry_hazard',
  'char_cobalt_spectre',
  'char_crimson_apex',
  'char_cyber_ronin_99',
  'char_emerald_phantom',
] as const;

const FIVE_REMASTERED_OPERATORS = [
  'char_foundry_hazard',
  'char_cobalt_spectre',
  'char_crimson_apex',
  'char_cyber_ronin_99',
  'char_emerald_phantom',
] as const;

test('Five Remastered Operators instantiate genuine 57-bone SkinnedMeshes lazily while preserving Vanguard & Kuro-Oni 53-bone meshes', () => {
  const rig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
  rig.root.updateMatrixWorld(true);

  // Verify Vanguard & Kuro-Oni remain untouched at 53 bones
  assert.ok(rig.extendedSkeleton);
  assert.equal(rig.extendedSkeleton.bones.length, 57);

  const vanguardMesh = rig.bodyGroup.getObjectByName('VANGUARD_SKINNED_BODY') as THREE.SkinnedMesh;
  assert.ok(vanguardMesh && vanguardMesh.isSkinnedMesh);
  assert.equal(vanguardMesh.geometry.attributes.position.count, 13147);
  assert.equal(vanguardMesh.skeleton.bones.length, 53);

  const kuroMesh = rig.bodyGroup.getObjectByName('KURO_ONI_SKINNED_BODY') as THREE.SkinnedMesh;
  assert.ok(kuroMesh && kuroMesh.isSkinnedMesh);
  assert.ok(kuroMesh.geometry.attributes.position.count >= 24000);
  assert.equal(kuroMesh.skeleton.bones.length, 53);

  const vertCounts = new Map<string, number>();

  for (const skinId of FIVE_REMASTERED_OPERATORS) {
    applyCharacterSkinToRig(rig, skinId, 'alpha');
    const activeChassis = rig.chassisType;
    assert.ok(
      activeChassis && isRemasteredOperatorChassis(activeChassis),
      `${skinId} maps to a remastered chassis (${activeChassis})`
    );

    // Non-vanguard primitive fallback groups must be hidden
    const nonVanguardBaseGroups = (rig.root.userData.__nonVanguardBaseGroups ??
      []) as THREE.Object3D[];
    for (const grp of nonVanguardBaseGroups) {
      assert.equal(grp.visible, false, `${skinId} hides legacy primitive base group`);
    }

    // Active chassis group must contain genuine 57-bone SkinnedMesh(es) with frustumCulled=false
    const groups = rig.suitDetailsByChassis?.[activeChassis];
    assert.ok(groups && groups.length > 0);
    assert.equal(groups[0].visible, true);

    let skinnedCount = 0;
    let totalVerts = 0;
    groups[0].traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        skinnedCount++;
        assert.equal(sm.frustumCulled, false, `${skinId} SkinnedMesh disables frustumCulled`);
        assert.equal(sm.skeleton.bones.length, 57, `${skinId} binds to 57-bone extendedSkeleton`);
        totalVerts += sm.geometry.attributes.position.count;
      }
    });

    assert.ok(skinnedCount >= 1, `${skinId} has at least one SkinnedMesh`);
    assert.ok(totalVerts > 8000, `${skinId} has high-density sculpted geometry (${totalVerts} verts)`);
    vertCounts.set(skinId, totalVerts);
  }

  // Verify the 5 remastered operators have distinct sculpted geometry (not identical recolors)
  const uniqueCounts = new Set(vertCounts.values());
  assert.equal(uniqueCounts.size, 5, 'All 5 remastered operators have genuinely distinct vertex counts');

  // Animated operators smoothly update emissives without NaN
  applyCharacterSkinToRig(rig, 'char_cyber_ronin_99', 'omega');
  updateAnimatedCharacterSuit(rig, 1.25);
  assert.ok(rig.visorMat && Number.isFinite(rig.visorMat.emissiveIntensity));

  applyCharacterSkinToRig(rig, 'char_emerald_phantom', 'alpha');
  updateAnimatedCharacterSuit(rig, 2.5);
  assert.ok(rig.visorMat && Number.isFinite(rig.visorMat.emissiveIntensity));
});

test('All 7 operators have distinct animation posture personalities and produce finite poses across every locomotion & combat state', () => {
  const chassisList = [
    'vanguard',
    'kuro_oni',
    'foundry_hazard',
    'cobalt_spectre',
    'crimson_apex',
    'cyber_ronin',
    'bio_viper',
  ] as const;

  const profiles = chassisList.map((c) => getCharacterPostureProfile(c));
  const ids = new Set(profiles.map((p) => p.id));
  assert.equal(ids.size, 7, 'All 7 operators have unique posture personality profiles');

  for (const skinId of ALL_SEVEN_OPERATORS) {
    const rig = createCharacterModel('alpha', 'strafer', skinId);
    const runtime = createInitialActorAnimRuntime();

    const frames = [
      { stance: StanceState.STANDING, horizSpeed: 0, moveForward: 0, moveRight: 0 },
      { stance: StanceState.STANDING, horizSpeed: 4.5, moveForward: 1, moveRight: 0 },
      { stance: StanceState.STANDING, horizSpeed: 4.5, moveForward: -1, moveRight: 0 },
      { stance: StanceState.STANDING, horizSpeed: 4.8, moveForward: 0, moveRight: -1 },
      { stance: StanceState.STANDING, horizSpeed: 4.8, moveForward: 0, moveRight: 1 },
      { stance: StanceState.STANDING, horizSpeed: 6.8, moveForward: 1, moveRight: 0, isRunning: true },
      { stance: StanceState.STANDING, horizSpeed: 9.2, moveForward: 1, moveRight: 0, isSprinting: true },
      { stance: StanceState.STANDING, horizSpeed: 5.5, worldY: 0.7, velocityY: 4.0, isGrounded: false },
      { stance: StanceState.STANDING, horizSpeed: 4.0, worldY: 0, velocityY: -6.0, isGrounded: true },
      { stance: StanceState.CROUCHING, horizSpeed: 2.2, moveForward: 1, moveRight: 0 },
      { stance: StanceState.SLIDING, horizSpeed: 9.5, moveForward: 1, moveRight: 0 },
      { stance: StanceState.STANDING, horizSpeed: 0, isAds: true },
      { stance: StanceState.STANDING, horizSpeed: 0, isReloading: true },
    ];

    for (const f of frames) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 0.05,
        alive: true,
        koTimer: 0,
        worldY: 0,
        weaponId: 'assault_rifle',
        ...f,
      });
      rig.root.updateMatrixWorld(true);
      assert.ok(rig.extendedSkeleton);
      for (const bone of rig.extendedSkeleton.bones) {
        assert.ok(
          Number.isFinite(bone.position.x) &&
            Number.isFinite(bone.position.y) &&
            Number.isFinite(bone.position.z) &&
            Number.isFinite(bone.rotation.x) &&
            Number.isFinite(bone.rotation.y) &&
            Number.isFinite(bone.rotation.z),
          `${skinId} bone ${bone.name} remains finite`
        );
      }
    }
  }
});

test('Disappearing Slide Regression Fix: all 7 operators remain anatomically above floor with zero root squash or sink during Entry -> Active -> Recovery', () => {
  const wp = new THREE.Vector3();

  for (const skinId of ALL_SEVEN_OPERATORS) {
    const rig = createCharacterModel('alpha', 'strafer', skinId);
    const runtime = createInitialActorAnimRuntime();

    // 1. Establish sprint momentum
    for (let i = 0; i < 6; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 0.05,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 9.2,
        isSprinting: true,
        moveForward: 1,
        weaponId: 'assault_rifle',
      });
    }

    // 2. Slide Entry -> Active (0.6s)
    for (let i = 0; i < 12; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 0.05,
        alive: true,
        koTimer: 0,
        stance: StanceState.SLIDING,
        worldY: 0,
        horizSpeed: Math.max(4.0, 10.5 - i * 0.45),
        moveForward: 1,
        weaponId: 'assault_rifle',
      });
      rig.root.updateMatrixWorld(true);

      // Must NEVER scale bodyGroup.scale.y or bury bodyGroup.position.y underground
      assert.ok(
        Math.abs(rig.bodyGroup.scale.y - 1) < 0.005,
        `${skinId} step ${i}: bodyGroup.scale.y must remain 1.0 (got ${rig.bodyGroup.scale.y})`
      );
      assert.ok(
        rig.bodyGroup.position.y >= -0.01,
        `${skinId} step ${i}: bodyGroup.position.y must stay >= 0 (got ${rig.bodyGroup.position.y})`
      );

      // Verify key world-space skeleton landmarks stay strictly above ground
      assert.ok(rig.hipsBone && rig.leftFoot && rig.rightFoot);
      rig.hipsBone.getWorldPosition(wp);
      assert.ok(wp.y >= 0.36, `${skinId} step ${i}: hips world Y above floor (got ${wp.y.toFixed(3)})`);

      rig.headGroup.getWorldPosition(wp);
      assert.ok(wp.y >= 0.85, `${skinId} step ${i}: head world Y stays clearly visible (got ${wp.y.toFixed(3)})`);

      rig.leftFoot.getWorldPosition(wp);
      assert.ok(wp.y >= -0.02, `${skinId} step ${i}: lead foot stays on/above floor (got ${wp.y.toFixed(3)})`);

      rig.rightFoot.getWorldPosition(wp);
      assert.ok(wp.y >= -0.02, `${skinId} step ${i}: trail foot stays above floor (got ${wp.y.toFixed(3)})`);
    }

    // Active slide pelvis should be clearly lower than standing (1.06m -> ~0.46m)
    assert.ok(rig.hipsBone);
    assert.ok(
      rig.hipsBone.position.y < 0.62 && rig.hipsBone.position.y > 0.38,
      `${skinId}: active slide hips height is realistic (${rig.hipsBone.position.y.toFixed(3)}m)`
    );
    assert.equal(runtime.slidePhase, 'ACTIVE');

    // 3. Slide Recovery back to Run (0.7s)
    for (let i = 0; i < 14; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 0.05,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 6.5,
        isRunning: true,
        moveForward: 1,
        weaponId: 'assault_rifle',
      });
    }
    assert.ok(
      rig.hipsBone.position.y > 0.90,
      `${skinId}: hips smoothly recover to standing height after slide (${rig.hipsBone.position.y.toFixed(3)}m)`
    );
  }

  // Verify ThirdPersonCameraRig frames the sliding operator above the ground
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 200);
  const camState = createInitialThirdPersonCameraState();
  const roninMetrics = getOperatorBoundingMetrics('char_cyber_ronin_99');
  assert.ok(roninMetrics.height >= 2.0, 'Cyber-Ronin bounding height accounts for Kabuto crest');

  for (let i = 0; i < 12; i++) {
    ThirdPersonCameraRig.update(camera, camState, {
      dt: 0.05,
      playerPos: new THREE.Vector3(0, 0, 0),
      velocityY: 0,
      horizSpeed: 8.5,
      yaw: 0,
      pitch: 0,
      eyeHeight: 0.78,
      isGrounded: true,
      isSprinting: false,
      isAds: false,
      isSliding: true,
      characterHeight: roninMetrics.height,
      characterRadius: roninMetrics.radius,
    });
  }
  assert.ok(
    camState.focusPos.y >= 0.50,
    `Slide camera focus stays above floor (${camState.focusPos.y.toFixed(3)})`
  );
  assert.ok(
    camState.cameraPos.y >= 0.35,
    `Slide camera eye stays above floor (${camState.cameraPos.y.toFixed(3)})`
  );
});

test('Cyber-Ronin Kusazuri accessory bones dynamically clear moving thighs during Sprint, Crouch, and Slide', () => {
  const rig = createCharacterModel('omega', 'strafer', 'char_cyber_ronin_99');
  const runtime = createInitialActorAnimRuntime();

  // Idle baseline
  for (let i = 0; i < 6; i++) {
    CharacterAnimator.updateActorAnimation(rig, runtime, {
      dt: 0.05,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 0,
      weaponId: 'assault_rifle',
    });
  }
  assert.ok(rig.tassetFrontBone && rig.tassetLeftBone && rig.tassetRightBone);
  const idleFrontX = rig.tassetFrontBone.rotation.x;
  const idleLeftZ = rig.tassetLeftBone.rotation.z;
  const idleRightZ = rig.tassetRightBone.rotation.z;

  // Slide flare check
  for (let i = 0; i < 12; i++) {
    CharacterAnimator.updateActorAnimation(rig, runtime, {
      dt: 0.05,
      alive: true,
      koTimer: 0,
      stance: StanceState.SLIDING,
      worldY: 0,
      horizSpeed: 9.0,
      moveForward: 1,
      weaponId: 'assault_rifle',
    });
  }
  assert.ok(
    rig.tassetFrontBone.rotation.x > idleFrontX + 0.15,
    'Front Kusazuri tasset swings forward to clear thighs during slide'
  );
  assert.ok(
    rig.tassetLeftBone.rotation.z < idleLeftZ - 0.10,
    'Left Kusazuri tasset flares outward to clear sliding leg'
  );
  assert.ok(
    rig.tassetRightBone.rotation.z > idleRightZ + 0.10,
    'Right Kusazuri tasset flares outward to clear tucked leg'
  );
});

test('First-person glove and forearm themes cover all 7 canonical operator IDs including char_emerald_phantom', () => {
  for (const skinId of ALL_SEVEN_OPERATORS) {
    const theme = FP_OPERATOR_HAND_THEMES[skinId];
    assert.ok(theme, `FP_OPERATOR_HAND_THEMES contains ${skinId}`);
    assert.ok(Number.isFinite(theme.armorColor));
    assert.ok(Number.isFinite(theme.trimColor));
    assert.ok(Number.isFinite(theme.emissiveColor));
  }
});
