import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeCategoryReloadChoreography,
  createFirstPersonAnimOutput,
  createFirstPersonAnimState,
  resolveWeaponRecoilProfile,
  stepFirstPersonAnimController,
  type FirstPersonAnimInput,
} from '../firstPersonAnimController';
import { classifyWeaponActionFamily, type WeaponId } from '../../../shared/weapons';
import {
  applyOperatorThemeToSkinnedFpArm,
  createVanguardSkinnedFpArm,
} from '../vanguardFirstPersonArmsAsset';
import { EffectsPool } from '../../gameplay/EffectsPool';
import { AdaptiveGraphicsManager } from '../../performance/AdaptiveGraphicsManager';

function makeBaseInput(overrides: Partial<FirstPersonAnimInput> = {}): FirstPersonAnimInput {
  return {
    dt: 1 / 60,
    nowSec: 1.0,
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
    ...overrides,
  };
}

describe('Project Ascension Session 03 — First-Person Animation, Kuro-Oni Hands, Shell Ejection & GPU Telemetry', () => {
  it('resolves distinct weapon-category recoil & brass shell profiles across firearm classes', () => {
    const pistol = resolveWeaponRecoilProfile('service_pistol');
    const smg = resolveWeaponRecoilProfile('smg');
    const rifle = resolveWeaponRecoilProfile('assault_rifle');
    const shotgun = resolveWeaponRecoilProfile('shotgun');
    const sniper = resolveWeaponRecoilProfile('sniper_rifle');
    const lmg = resolveWeaponRecoilProfile('m249');
    const launcher = resolveWeaponRecoilProfile('rgs50');
    const crossbow = resolveWeaponRecoilProfile('crossbow');

    assert.equal(pistol.category, 'pistol');
    assert.equal(smg.category, 'smg');
    assert.equal(rifle.category, 'rifle');
    assert.equal(shotgun.category, 'shotgun');
    assert.equal(sniper.category, 'sniper');
    assert.equal(lmg.category, 'lmg');
    assert.equal(launcher.category, 'launcher');
    assert.equal(crossbow.category, 'special');

    // Heavy weapons kick harder than light pistols/SMGs
    assert.ok(shotgun.kickZScale > rifle.kickZScale);
    assert.ok(sniper.kickZScale > rifle.kickZScale);
    assert.ok(rifle.kickZScale > pistol.kickZScale);
    assert.ok(sniper.elbowDriveBack > smg.elbowDriveBack);

    // Ballistic guns eject brass/12G casings; launchers & crossbows do not
    assert.equal(rifle.ejectsBrassShell, true);
    assert.equal(shotgun.ejectsBrassShell, true);
    assert.equal(pistol.ejectsBrassShell, true);
    assert.equal(launcher.ejectsBrassShell, false);
    assert.equal(crossbow.ejectsBrassShell, false);
  });

  it('transitions smoothly through idle, walk, run, sprint, strafe roll, look sway, jump lift, and damped landing dip', () => {
    const state = createFirstPersonAnimState('assault_rifle');
    const out = createFirstPersonAnimOutput();

    // 1. Idle breathing
    stepFirstPersonAnimController(state, makeBaseInput({ nowSec: 0.7 }), out);
    assert.equal(out.mode, 'idle');
    assert.ok(Math.abs(out.posOffsetY) > 0, 'idle breathing should subtly move Y');
    assert.ok(Number.isFinite(out.posOffsetX) && Number.isFinite(out.rotOffsetZ));

    // 2. Walk & 1P footstep cadence crossings
    let footstepCount = 0;
    const feetSeen = new Set<string>();
    for (let i = 0; i < 90; i++) {
      stepFirstPersonAnimController(
        state,
        makeBaseInput({ nowSec: 1.0 + i / 60, horizSpeed: 4.0, velZ: -4.0 }),
        out
      );
      if (out.footstepEvent) {
        footstepCount++;
        feetSeen.add(out.footstepEvent);
      }
    }
    assert.equal(out.mode, 'walk');
    assert.ok(footstepCount >= 2, `expected >= 2 footstep cadence crossings, got ${footstepCount}`);
    assert.ok(feetSeen.has('left') && feetSeen.has('right'), 'should alternate left & right footsteps');

    // 3. Sprint & directional strafe banking + look-sway inertia
    for (let i = 0; i < 20; i++) {
      stepFirstPersonAnimController(
        state,
        makeBaseInput({
          nowSec: 3.0 + i / 60,
          horizSpeed: 7.5,
          velX: 5.5,
          velZ: -5.0,
          yaw: i * 0.04,
          isSprinting: true,
        }),
        out
      );
    }
    assert.equal(out.mode, 'sprint');
    assert.ok(out.sprintBlend > 0.75, 'sprint blend should ramp smoothly');
    assert.ok(Math.abs(out.rotOffsetY) > 0.003, 'turn sway yaw lag should respond to camera turning');
    assert.ok(out.rotOffsetZ < -0.01, 'rightward strafe should bank viewmodel cleanly');

    // 4. Airborne lift -> Grounded landing dip spring & recovery without NaN
    stepFirstPersonAnimController(
      state,
      makeBaseInput({ nowSec: 4.0, isGrounded: false, velY: -8.5 }),
      out
    );
    assert.equal(out.mode, 'airborne');
    // Touch down
    stepFirstPersonAnimController(
      state,
      makeBaseInput({ nowSec: 4.016, isGrounded: true, velY: 0 }),
      out
    );
    stepFirstPersonAnimController(
      state,
      makeBaseInput({ nowSec: 4.032, isGrounded: true, velY: 0 }),
      out
    );
    assert.ok(out.landingImpact > 0.05, 'landing after fall should produce measurable damped dip');

    // Settle spring over 1 second
    for (let i = 0; i < 60; i++) {
      stepFirstPersonAnimController(
        state,
        makeBaseInput({ nowSec: 4.05 + i / 60, isGrounded: true, velY: 0 }),
        out
      );
    }
    assert.ok(out.landingImpact < 0.05, 'landing dip should damp back to rest without oscillation lock');
  });

  it('produces distinct category-specific reload choreography that starts and ends cleanly at zero', () => {
    const categories: WeaponId[] = [
      'assault_rifle',
      'smg',
      'shotgun',
      'service_pistol',
      'sniper_rifle',
      'm249',
    ];
    const midRollValues = new Set<string>();

    for (const id of categories) {
      const fam = classifyWeaponActionFamily(id);
      const start = computeCategoryReloadChoreography(id, fam, 0);
      const mid = computeCategoryReloadChoreography(id, fam, 0.45);
      const end = computeCategoryReloadChoreography(id, fam, 1);

      assert.ok(Math.abs(start.vmRollZ) < 1e-6 && Math.abs(start.vmPitchX) < 1e-6);
      assert.ok(Math.abs(end.vmRollZ) < 1e-6 && Math.abs(end.vmPitchX) < 1e-6);
      assert.ok(Math.abs(mid.vmRollZ) > 0.05, `${id} should visibly cant during mid-reload`);
      midRollValues.add(`${mid.vmRollZ.toFixed(3)}|${mid.vmPitchX.toFixed(3)}|${mid.vmDropY.toFixed(3)}`);
    }
    // Every category has its own reload silhouette
    assert.equal(midRollValues.size, categories.length);
  });

  it('animates trigger squeeze smoothly and toggles Kuro-Oni MK-X Shogun Kote wrist armor vs Vanguard cyan emitter', () => {
    const state = createFirstPersonAnimState('assault_rifle');
    const out = createFirstPersonAnimOutput();

    // Firing increases triggerSqueeze and elbowDriveBack
    for (let i = 0; i < 8; i++) {
      stepFirstPersonAnimController(
        state,
        makeBaseInput({
          nowSec: 1.0 + i / 60,
          isFiring: true,
          weaponKickZ: 0.038,
        }),
        out
      );
    }
    assert.ok(out.triggerSqueeze > 0.65, 'trigger squeeze should pull cleanly during fire');
    assert.ok(out.elbowDriveBack > 0.008, 'elbow driveback should react to recoil');

    // Holstered resets triggerSqueeze toward 0
    for (let i = 0; i < 30; i++) {
      stepFirstPersonAnimController(
        state,
        makeBaseInput({ nowSec: 2.0 + i / 60, isHolstered: true, isFiring: false, weaponKickZ: 0 }),
        out
      );
    }
    assert.ok(out.triggerSqueeze < 0.05, 'trigger finger should relax when holstered');

    // Verify Vanguard vs Kuro-Oni bone-mounted wrist hardware switching
    const leftArm = createVanguardSkinnedFpArm('left');
    const rightArm = createVanguardSkinnedFpArm('right');

    applyOperatorThemeToSkinnedFpArm(leftArm, 'vanguard', 0x38bdf8, 0xd4af37);
    applyOperatorThemeToSkinnedFpArm(rightArm, 'vanguard', 0x38bdf8, 0xd4af37);
    assert.equal(
      leftArm.container.getObjectByName('LEFT_HAND_KURO_ONI_KOTE_ARMOR')?.visible,
      false
    );
    assert.equal(
      leftArm.container.getObjectByName('LEFT_HAND_SKINNED_WRIST_TECH_NODE')?.visible,
      true
    );

    applyOperatorThemeToSkinnedFpArm(leftArm, 'kuro_oni', 0xef4444, 0xd4af37);
    applyOperatorThemeToSkinnedFpArm(rightArm, 'kuro_oni', 0xef4444, 0xd4af37);
    assert.equal(
      leftArm.container.getObjectByName('LEFT_HAND_KURO_ONI_KOTE_ARMOR')?.visible,
      true
    );
    assert.equal(
      rightArm.container.getObjectByName('RIGHT_HAND_KURO_ONI_KOTE_ARMOR')?.visible,
      true
    );
    assert.equal(
      leftArm.container.getObjectByName('LEFT_HAND_SKINNED_WRIST_TECH_NODE')?.visible,
      false
    );
  });

  it('spawns, simulates, and recycles pooled 3D brass & 12G shell casings cleanly in EffectsPool', () => {
    const scene = new THREE.Scene();
    const pool = new EffectsPool(scene);
    assert.equal(pool.getActiveShellCount(), 0);

    const origin = new THREE.Vector3(0, 1.5, 0);
    const right = new THREE.Vector3(1, 0, 0);
    const up = new THREE.Vector3(0, 1, 0);
    const fwd = new THREE.Vector3(0, 0, -1);

    pool.spawnShellCasing(origin, right, up, fwd, false);
    pool.spawnShellCasing(origin, right, up, fwd, true);
    assert.equal(pool.getActiveShellCount(), 2);

    // Step simulation; shells should tumble then expire cleanly
    for (let i = 0; i < 120; i++) {
      pool.update(1 / 60);
    }
    assert.equal(pool.getActiveShellCount(), 0, 'expired shell casings should recycle to pool');

    // Aggressive low-memory budget (<0.4 scale) skips shell spawning gracefully
    pool.setPerformanceProfile('low_memory', 0.3);
    pool.spawnShellCasing(origin, right, up, fwd, false);
    assert.equal(pool.getActiveShellCount(), 0, 'low_memory tier at <0.4 scale should skip shell casing allocations');

    pool.dispose();
  });

  it('exposes GPU adapter, render buffer, draw telemetry, and honest Windows dGPU flag in AdaptiveGraphicsManager', () => {
    const diag = AdaptiveGraphicsManager.getDiagnosticsSnapshot();
    assert.equal(typeof diag.gpuRenderer, 'string');
    assert.equal(typeof diag.gpuVendor, 'string');
    assert.equal(typeof diag.isLikelyIntegratedOnDesktop, 'boolean');
    assert.ok(diag.viewportWidth > 0 && diag.viewportHeight > 0);
    assert.ok(diag.internalBufferWidth > 0 && diag.internalBufferHeight > 0);
    assert.equal(typeof diag.drawCalls, 'number');
    assert.equal(typeof diag.triangles, 'number');
  });
});
