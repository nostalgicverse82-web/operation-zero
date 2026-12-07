import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CharacterAnimator,
  createInitialActorAnimRuntime,
  getCharacterPostureProfile,
} from '../CharacterAnimator';
import { applyCharacterSkinToRig, createCharacterModel } from '../ProceduralModels';
import { StanceState } from '../../../shared/constants';
import {
  acknowledgeActiveCelebration,
  buildLevelUpCelebrationEvent,
  CelebrationEvent,
  createCelebrationQueueState,
  enqueueCelebrationEvents,
  getRankTierForLevel,
} from '../../progression/CelebrationQueue';
import { resolveFootstepSurface } from '../../core/AudioManager';

describe('Prompt 02 — Shared Humanoid Animation & Operator Personality', () => {
  it('differentiates Vanguard Mk-IX Aegis and Kuro-Oni Mk-X Shogun posture & idle profiles', () => {
    const vanguard = getCharacterPostureProfile('vanguard');
    const kuro = getCharacterPostureProfile('kuro_oni');

    assert.equal(vanguard.id, 'vanguard');
    assert.equal(kuro.id, 'kuro_oni');
    assert.notEqual(vanguard.idleBreathRate, kuro.idleBreathRate);
    assert.notEqual(vanguard.idleTorsoYawOffset, kuro.idleTorsoYawOffset);
    assert.ok(kuro.strideLengthScale > vanguard.strideLengthScale);
    assert.ok(kuro.sprintLeanMultiplier > vanguard.sprintLeanMultiplier);
  });

  it('emits phase-locked alternating left/right foot contacts only when grounded and moving', () => {
    const rig = createCharacterModel('alpha');
    applyCharacterSkinToRig(rig, 'char_vanguard_default', 'alpha');
    const runtime = createInitialActorAnimRuntime();

    // 1. Idle must never emit footsteps
    const idleSteps: string[] = [];
    for (let i = 0; i < 60; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 0,
        velocityY: 0,
        isGrounded: true,
        isSprinting: false,
        isReloading: false,
        pitch: 0,
        weaponId: 'assault_rifle',
      });
      if (runtime.footContactEvent) idleSteps.push(runtime.footContactEvent);
    }
    assert.equal(idleSteps.length, 0, 'Idle should not emit any footContactEvent');

    // 2. Sprinting on ground must emit alternating left & right contacts
    const sprintSteps: string[] = [];
    for (let i = 0; i < 120; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 9.0,
        velocityY: 0,
        moveForward: 1,
        isGrounded: true,
        isSprinting: true,
        isReloading: false,
        pitch: 0,
        weaponId: 'assault_rifle',
      });
      if (runtime.footContactEvent) sprintSteps.push(runtime.footContactEvent);
    }
    assert.ok(sprintSteps.length >= 4, `Expected >=4 sprint footsteps, got ${sprintSteps.length}`);
    assert.ok(sprintSteps.includes('left'), 'Sprint should emit left foot contact');
    assert.ok(sprintSteps.includes('right'), 'Sprint should emit right foot contact');

    // 3. Airborne must emit zero footsteps
    const airSteps: string[] = [];
    for (let i = 0; i < 30; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 1.4,
        horizSpeed: 6.0,
        velocityY: 2.0,
        isGrounded: false,
        isSprinting: false,
        isReloading: false,
        pitch: 0,
        weaponId: 'assault_rifle',
      });
      if (runtime.footContactEvent) airSteps.push(runtime.footContactEvent);
    }
    assert.equal(airSteps.length, 0, 'Airborne state must not emit footstep contacts');
  });

  it('tracks decoupled upper-body action states while lower-body strafing continues on Kuro-Oni', () => {
    const rig = createCharacterModel('omega');
    applyCharacterSkinToRig(rig, 'char_kuro_oni_omega', 'omega');
    const runtime = createInitialActorAnimRuntime();
    runtime.fireTimer = 0.25;

    for (let i = 0; i < 10; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0,
        horizSpeed: 4.8,
        velocityY: 0,
        moveForward: 0,
        moveRight: -1,
        isGrounded: true,
        isSprinting: false,
        isReloading: false,
        isAds: true,
        pitch: 0,
        weaponId: 'vector',
      });
    }

    assert.equal(runtime.locomotionSubState, 'WALK_LEFT');
    assert.equal(runtime.upperBodyAction, 'FIRE');

    // Celebration pose should cleanly set upperBodyAction to CELEBRATE
    runtime.fireTimer = 0;
    CharacterAnimator.updateActorAnimation(rig, runtime, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 0,
      velocityY: 0,
      isGrounded: true,
      isSprinting: false,
      isReloading: false,
      isCelebrating: true,
      pitch: 0,
      weaponId: 'assault_rifle',
    });
    assert.equal(runtime.upperBodyAction, 'CELEBRATE');
  });

  it('transitions cleanly through Jump Takeoff -> Air Rise -> Air Fall -> Landing Recovery', () => {
    const rig = createCharacterModel('alpha');
    applyCharacterSkinToRig(rig, 'char_vanguard_default', 'alpha');
    const runtime = createInitialActorAnimRuntime();

    // Grounded baseline
    CharacterAnimator.updateActorAnimation(rig, runtime, {
      dt: 0.016,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 5,
      velocityY: 0,
      isGrounded: true,
      isSprinting: false,
      isReloading: false,
      pitch: 0,
    });

    // Takeoff
    CharacterAnimator.updateActorAnimation(rig, runtime, {
      dt: 0.016,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0.25,
      horizSpeed: 5,
      velocityY: 6.5,
      isGrounded: false,
      isSprinting: false,
      isReloading: false,
      pitch: 0,
    });
    assert.equal(runtime.justTookOff, true);
    assert.equal(runtime.locomotionSubState, 'JUMP_TAKEOFF');

    // Falling
    for (let i = 0; i < 12; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 0.03,
        alive: true,
        koTimer: 0,
        stance: StanceState.STANDING,
        worldY: 0.8,
        horizSpeed: 4,
        velocityY: -5.2,
        isGrounded: false,
        isSprinting: false,
        isReloading: false,
        pitch: 0,
      });
    }
    assert.equal(runtime.locomotionSubState, 'AIR_FALL');

    // Touchdown with realistic downward impact speed
    CharacterAnimator.updateActorAnimation(rig, runtime, {
      dt: 0.016,
      alive: true,
      koTimer: 0,
      stance: StanceState.STANDING,
      worldY: 0,
      horizSpeed: 0.2,
      velocityY: -6.5,
      isGrounded: true,
      isSprinting: false,
      isReloading: false,
      pitch: 0,
    });
    assert.equal(runtime.justLanded, true);
    assert.ok((runtime.landingTimer ?? 0) > 0, 'Expected active landingTimer compression');
    assert.equal(runtime.locomotionSubState, 'LANDING_RECOVERY');
  });
});

describe('Prompt 02 — Authoritative Celebration Queue & Surface Audio Resolver', () => {
  it('orders level-up before missions and deduplicates re-delivered authoritative events', () => {
    let state = createCelebrationQueueState();
    const missionA: CelebrationEvent = {
      eventKey: 'mission:c_headshots',
      kind: 'mission_complete',
      badge: 'MISSION COMPLETED',
      title: 'HEADSHOT SPECIALIST',
      subtitle: 'Land 10 headshots',
      rewardText: '+500 XP',
    };
    const missionB: CelebrationEvent = {
      eventKey: 'mission:c_wins',
      kind: 'mission_complete',
      badge: 'MISSION COMPLETED',
      title: 'ARENA VICTORY',
      subtitle: 'Win 1 match',
      rewardText: '+750 XP',
    };
    const levelUp = buildLevelUpCelebrationEvent(14, 16, false);

    state = enqueueCelebrationEvents(state, [missionA, missionB, levelUp]);
    // Multi-level jump promoted from FIELD OPERATIVE -> STRIKE SPECIALIST
    assert.equal(state.active?.kind, 'level_up');
    assert.equal(state.active?.levelsGained, 2);
    assert.ok(state.active?.badge.includes('STRIKE SPECIALIST'));
    assert.equal(state.pending.length, 2);

    // Re-delivering identical events must be ignored
    const afterDup = enqueueCelebrationEvents(state, [missionA, levelUp]);
    assert.equal(afterDup.pending.length, 2);

    // Acknowledge through queue cleanly
    state = acknowledgeActiveCelebration(state);
    assert.equal(state.active?.eventKey, 'mission:c_headshots');
    state = acknowledgeActiveCelebration(state);
    assert.equal(state.active?.eventKey, 'mission:c_wins');
    state = acknowledgeActiveCelebration(state);
    assert.equal(state.active, null);
    assert.ok(state.seenKeys.has('mission:c_headshots'));
    assert.ok(state.seenKeys.has('mission:c_wins'));
  });

  it('keeps preview-only celebrations isolated from authoritative seenKeys', () => {
    let state = createCelebrationQueueState();
    const previewLvl = buildLevelUpCelebrationEvent(10, 12, true);
    state = enqueueCelebrationEvents(state, [previewLvl]);
    assert.equal(state.active?.isPreviewOnly, true);
    state = acknowledgeActiveCelebration(state);
    assert.equal(state.active, null);
    assert.equal(state.seenKeys.size, 0, 'Preview events must never pollute seenKeys');
    assert.equal(getRankTierForLevel(10), 'FIELD OPERATIVE');
    assert.equal(getRankTierForLevel(15), 'STRIKE SPECIALIST');
    assert.equal(getRankTierForLevel(80), 'VANGUARD ELITE');
  });

  it('resolves distinct footstep surfaces across maps and elevations', () => {
    assert.equal(resolveFootstepSurface('neon_foundry', 3.2, 0, 0), 'metal');
    assert.equal(resolveFootstepSurface('desert_outpost', 0, 20, 10), 'dirt');
    assert.equal(resolveFootstepSurface('cyberia_city', 0.5, 0, 0), 'wood');
    assert.equal(resolveFootstepSurface('urban_downtown', 0, 0, 0), 'concrete');
  });
});
