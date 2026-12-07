import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../../../shared/weapons';
import { PHYSICS_CONFIG, StanceState } from '../../../shared/constants';
import {
  evaluateAll92WeaponAnimationProfiles,
  evaluate644OperatorAnimationMatrix,
  getWeaponAnimationProfile,
  WEAPON_ANIMATION_PROFILES,
} from '../weaponAnimationProfiles';
import {
  collectReloadEventsBetween,
  createEvaluatedReloadFrame,
  evaluateWeaponReloadFrame,
} from '../weaponReloadProfiles';
import {
  createFirstPersonAnimOutput,
  createFirstPersonAnimState,
  resolveWeaponRecoilProfile,
  stepFirstPersonAnimController,
} from '../firstPersonAnimController';
import { CharacterAnimator, createInitialActorAnimRuntime } from '../CharacterAnimator';
import { createCharacterModel, applyCharacterSkinToRig } from '../ProceduralModels';

const ALL_SEVEN_OPERATORS = [
  'char_vanguard_default',
  'char_kuro_oni',
  'char_foundry_hazard',
  'char_cobalt_spectre',
  'char_crimson_apex',
  'char_cyber_ronin_99',
  'char_emerald_phantom',
] as const;

describe('Phase 3 Objective A — Universal 92-Weapon Animation, Reload & Slide Engine', () => {
  it('provides 92 distinct, individually calibrated WeaponAnimationProfiles (zero missing or cloned)', () => {
    const audit = evaluateAll92WeaponAnimationProfiles();
    assert.equal(audit.totalWeapons, 92, 'Must cover all 92 weapons');
    assert.equal(audit.passedCount, 92, 'All 92 weapon animation profiles must pass validation');
    assert.equal(
      audit.uniqueSignatureCount,
      92,
      'Every one of the 92 weapons must have a distinct individual tuning signature'
    );
    // Ensure multiple distinct reload families exist across the 92-weapon catalogue
    assert.ok(
      Object.keys(audit.reloadFamilyCounts).length >= 12,
      `Expected >= 12 distinct reload families across 92 weapons, found ${Object.keys(audit.reloadFamilyCounts).length}`
    );
  });

  it('evaluates 5-stage reload choreography and ordered lifecycle markers for ALL 92 weapons', () => {
    const baseMag = new THREE.Vector3(0, -0.1, 0.04);
    const baseBolt = new THREE.Vector3(0.02, 0.04, 0.02);
    const baseLeft = new THREE.Vector3(-0.04, -0.05, -0.18);
    const evalOut = createEvaluatedReloadFrame();

    const sampleProgresses = [0.05, 0.25, 0.55, 0.80, 0.96];
    for (const w of Object.values(WEAPONS)) {
      const stagesSeen = new Set<string>();
      for (const p of sampleProgresses) {
        const ok = evaluateWeaponReloadFrame(w.id, p, baseMag, baseBolt, baseLeft, evalOut);
        assert.equal(ok, true, `Reload evaluator returned false for ${w.id} at progress ${p}`);
        assert.equal(evalOut.active, true);
        assert.ok(evalOut.style.length > 0 && evalOut.style !== 'generic', `Generic reload style for ${w.id}`);
        assert.ok(Number.isFinite(evalOut.leftHandTargetX) && Number.isFinite(evalOut.leftHandTargetY));
        assert.ok(Number.isFinite(evalOut.magOffsetY) && Number.isFinite(evalOut.boltOffsetZ));
        stagesSeen.add(evalOut.stage);
      }
      assert.ok(stagesSeen.size >= 4, `Weapon ${w.id} should traverse multi-stage reload choreography`);

      // Check monotonic reload event emission across [0 -> 1]
      const allEvents = collectReloadEventsBetween(w.id, -0.01, 1.0);
      assert.ok(allEvents.length >= 5, `Weapon ${w.id} must emit full reload lifecycle markers`);
      assert.equal(allEvents[0].type, 'RELOAD_BEGIN');
      assert.equal(allEvents[allEvents.length - 1].type, 'RELOAD_COMPLETE');
      for (let i = 1; i < allEvents.length; i++) {
        assert.ok(
          allEvents[i].progress > allEvents[i - 1].progress,
          `Non-monotonic reload events for ${w.id}`
        );
      }
    }
  });

  it('differentiates mechanical recoil profiles across weapon categories', () => {
    const pistol = resolveWeaponRecoilProfile('pistol' as WeaponId);
    const smg = resolveWeaponRecoilProfile('smg' as WeaponId);
    const rifle = resolveWeaponRecoilProfile('assault_rifle' as WeaponId);
    const shotgun = resolveWeaponRecoilProfile('shotgun' as WeaponId);
    const sniper = resolveWeaponRecoilProfile('sniper_rifle' as WeaponId);
    const launcher = resolveWeaponRecoilProfile('rgs50' as WeaponId);

    assert.ok(shotgun.kickZScale > smg.kickZScale, 'Shotgun recoil kick must exceed SMG');
    assert.ok(sniper.kickZScale > pistol.kickZScale, 'Sniper recoil kick must exceed Pistol');
    assert.ok(launcher.kickZScale > rifle.kickZScale, 'Launcher recoil kick must exceed Assault Rifle');
    assert.equal(launcher.ejectsBrassShell, false, 'Rocket launcher must not eject brass shells');
    assert.equal(rifle.ejectsBrassShell, true, 'Assault rifle must eject brass shells');
  });

  it('keeps trigger finger strictly synchronized with authoritative firing (never flaps while idle)', () => {
    const state = createFirstPersonAnimState('assault_rifle');
    const out = createFirstPersonAnimOutput();

    // 30 frames of idle -> trigger squeeze must remain 0
    for (let i = 0; i < 30; i++) {
      stepFirstPersonAnimController(
        state,
        {
          dt: 1 / 60,
          nowSec: i / 60,
          weaponId: 'assault_rifle',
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
          sinceFireSec: 5.0,
        },
        out
      );
      assert.equal(out.triggerSqueeze, 0, 'Trigger finger must never flap during idle');
    }

    // Active firing frames -> trigger squeezes decisively and emits press event
    let sawPress = false;
    for (let i = 0; i < 6; i++) {
      stepFirstPersonAnimController(
        state,
        {
          dt: 1 / 60,
          nowSec: 1 + i / 60,
          weaponId: 'assault_rifle',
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
          isFiring: true,
          weaponKickZ: 0.035,
          recoilPitchOffset: 0.02,
          weaponSwitchRemainingSec: 0,
          weaponSwitchDurationSec: 0.24,
          inspectRemainingSec: 0,
          isHolstered: false,
          reducedMotion: false,
          sinceFireSec: 0.01,
        },
        out
      );
      if (out.triggerEvent === 'press') sawPress = true;
    }
    assert.ok(sawPress, 'Authoritative firing must trigger triggerEvent === "press"');
    assert.ok(out.triggerSqueeze > 0.6, 'Trigger finger must squeeze cleanly during firing');

    // Release after firing -> smoothly returns toward 0
    for (let i = 0; i < 30; i++) {
      stepFirstPersonAnimController(
        state,
        {
          dt: 1 / 60,
          nowSec: 2 + i / 60,
          weaponId: 'assault_rifle',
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
          sinceFireSec: 0.5,
        },
        out
      );
    }
    assert.ok(out.triggerSqueeze < 0.05, 'Trigger finger must cleanly release after firing stops');
  });

  it('verifies all 644 operator-weapon animation combinations (92 weapons x 7 operators)', () => {
    const matrix = evaluate644OperatorAnimationMatrix();
    assert.equal(matrix.operatorCount, 7);
    assert.equal(matrix.weaponCount, 92);
    assert.equal(matrix.totalCombinations, 644);
    assert.equal(matrix.passedCombinations, 644);
    assert.equal(matrix.failedPairs.length, 0);
  });

  it('verifies Combat Slide stays visible, non-shrinking, and above ground in both 1P and 3P across all 7 operators', () => {
    // 1P slide camera eye height must remain comfortably above floor
    assert.ok(
      PHYSICS_CONFIG.SLIDE_EYE_HEIGHT >= 0.72 && PHYSICS_CONFIG.SLIDE_EYE_HEIGHT < PHYSICS_CONFIG.STANDING_EYE_HEIGHT,
      `Slide eye height (${PHYSICS_CONFIG.SLIDE_EYE_HEIGHT}m) must stay above floor and below standing height`
    );

    // 1P slide animation smoothly blends in and recovers
    const fpState = createFirstPersonAnimState('assault_rifle');
    const fpOut = createFirstPersonAnimOutput();
    for (let i = 0; i < 20; i++) {
      stepFirstPersonAnimController(
        fpState,
        {
          dt: 1 / 60,
          nowSec: i / 60,
          weaponId: 'assault_rifle',
          horizSpeed: 11.2,
          velX: 0,
          velY: 0,
          velZ: -11.2,
          yaw: 0,
          pitch: 0,
          isGrounded: true,
          isSprinting: false,
          isCrouching: false,
          isSliding: true,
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
        fpOut
      );
    }
    assert.equal(fpOut.mode, 'slide');
    assert.ok(fpOut.slideBlend > 0.85, '1P slide blend must smoothly ramp during active slide');
    assert.ok(Number.isFinite(fpOut.rotOffsetZ) && Math.abs(fpOut.rotOffsetZ) > 0.05);

    // 3P slide across all 7 operators: NEVER shrinks scale.y < 0.99, NEVER vanishes, NEVER sinks underground
    for (const skinId of ALL_SEVEN_OPERATORS) {
      const rig = createCharacterModel('alpha', 'strafer', skinId);
      applyCharacterSkinToRig(rig, skinId, 'alpha');
      const animState = createInitialActorAnimRuntime();

      for (let f = 0; f < 30; f++) {
        CharacterAnimator.updateActorAnimation(rig, animState, {
          dt: 1 / 60,
          alive: true,
          koTimer: 0,
          stance: StanceState.SLIDING,
          worldY: 0,
          horizSpeed: 10.5,
          velocityX: 0,
          velocityY: 0,
          velocityZ: -10.5,
          yaw: 0,
          isGrounded: true,
          isRunning: false,
          isSprinting: false,
          isReloading: false,
          isInspecting: false,
          isAds: false,
          pitch: 0,
          aimPitch: 0,
          weaponId: 'assault_rifle',
        });
      }

      assert.equal(rig.root.visible, true, `${skinId} disappeared during Combat Slide`);
      assert.ok(
        rig.bodyGroup.scale.y >= 0.99,
        `${skinId} squashed bodyGroup.scale.y=${rig.bodyGroup.scale.y} during Combat Slide`
      );
      assert.ok(
        rig.bodyGroup.position.y >= -0.45,
        `${skinId} dropped underground (bodyGroup.position.y=${rig.bodyGroup.position.y}) during Combat Slide`
      );
      if (rig.hipsBone) {
        assert.ok(
          rig.hipsBone.position.y >= 0.30,
          `${skinId} hips sunk too low (${rig.hipsBone.position.y}m) during Combat Slide`
        );
      }
    }
  });

  it('supports device-adaptive animation detail tiers without breaking output finiteness', () => {
    const p = getWeaponAnimationProfile('vector' as WeaponId);
    assert.equal(p.weaponId, 'vector');
    for (const tier of ['full', 'balanced', 'reduced'] as const) {
      const st = createFirstPersonAnimState('vector');
      const out = createFirstPersonAnimOutput();
      stepFirstPersonAnimController(
        st,
        {
          dt: 1 / 60,
          nowSec: 0.5,
          weaponId: 'vector',
          horizSpeed: 6.0,
          velX: 2.0,
          velY: 0,
          velZ: -5.6,
          yaw: 0.2,
          pitch: 0.05,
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
          sinceFireSec: 2,
          animationDetailTier: tier,
        },
        out
      );
      assert.ok(Number.isFinite(out.posOffsetX) && Number.isFinite(out.rotOffsetZ));
    }
    assert.equal(Object.keys(WEAPON_ANIMATION_PROFILES).length, 92);
  });
});
