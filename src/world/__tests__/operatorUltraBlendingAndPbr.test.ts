import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  OPERATOR_SWATCH_TILE_RECTS,
  computeSwatchTileUv,
  evaluateOperatorSurfaceTexel,
  smootherstep01,
  smoothstep01,
  dampScalar,
  dampAngleShortest,
  slerpDampEuler,
  type OperatorSurfaceStyle,
} from '../operatorPbrSurfaceLab';
import {
  getRemasteredOperatorGeometries,
  createRemasteredOperatorMaterials,
  type RemasteredOperatorChassis,
} from '../fiveOperatorsSkinnedAssets';
import { createVanguardSkinnedMaterials } from '../vanguardSkinnedAsset';
import { createKuroOniSkinnedMaterials } from '../kuroOniSkinnedAsset';
import { createCharacterModel } from '../ProceduralModels';
import { CharacterAnimator, createInitialActorAnimRuntime } from '../CharacterAnimator';
import { StanceState } from '../../../shared/constants';
import { buildOperatorForearmKit } from '../operatorFirstPersonArmKits';
import type { FirstPersonOperatorId } from '../operatorFirstPersonArmKits';

const ALL_SURFACE_STYLES: OperatorSurfaceStyle[] = [
  'forged_gunmetal',
  'rust_ceramic',
  'brushed_steel',
  'midnight_carbon',
  'obsidian_stealth',
  'crimson_anodized',
  'urushi_lacquer',
  'sovereign_gold',
  'synth_violet_lacquer',
  'cyber_teal_trim',
  'bio_chitin',
  'bio_vein_shell',
  'ripstop_fabric',
  'tactical_leather',
  'emissive_core',
];

const FIVE_REMASTERED: RemasteredOperatorChassis[] = [
  'foundry_hazard',
  'cobalt_spectre',
  'crimson_apex',
  'cyber_ronin',
  'bio_viper',
];

const ALL_SEVEN_OPERATORS: Array<{
  chassis: 'vanguard' | 'kuro_oni' | RemasteredOperatorChassis;
  fpId: FirstPersonOperatorId;
  accent: number;
  secondary: number;
}> = [
  { chassis: 'vanguard', fpId: 'char_vanguard_default', accent: 0x38bdf8, secondary: 0xd8a838 },
  { chassis: 'kuro_oni', fpId: 'char_kuro_oni_omega', accent: 0xef4444, secondary: 0xd8a83a },
  { chassis: 'foundry_hazard', fpId: 'char_foundry_hazard', accent: 0xf59e0b, secondary: 0xd46722 },
  { chassis: 'cobalt_spectre', fpId: 'char_cobalt_spectre', accent: 0x22d3ee, secondary: 0x224494 },
  { chassis: 'crimson_apex', fpId: 'char_crimson_apex', accent: 0xdc2626, secondary: 0xb01b26 },
  { chassis: 'cyber_ronin', fpId: 'char_cyber_ronin_99', accent: 0x2de8e0, secondary: 0x4d2d94 },
  { chassis: 'bio_viper', fpId: 'char_emerald_phantom', accent: 0x65f048, secondary: 0x14442a },
];

test('computeSwatchTileUv stays strictly inside mip-safe bounds for all 8 swatch tiles', () => {
  assert.equal(OPERATOR_SWATCH_TILE_RECTS.length, 8);
  for (let idx = 0; idx < 8; idx++) {
    const rect = OPERATOR_SWATCH_TILE_RECTS[idx];
    for (const lu of [0, 0.25, 0.5, 0.75, 1]) {
      for (const lv of [0, 0.25, 0.5, 0.75, 1]) {
        const [u, v] = computeSwatchTileUv(idx, lu, lv);
        assert.ok(u > rect.uMin && u < rect.uMax, `u=${u} out of [${rect.uMin}, ${rect.uMax}] for tile ${idx}`);
        assert.ok(v > rect.vMin && v < rect.vMax, `v=${v} out of [${rect.vMin}, ${rect.vMax}] for tile ${idx}`);
      }
    }
  }
});

test('evaluateOperatorSurfaceTexel produces non-flat micro-relief across all 15 PBR styles', () => {
  for (let sIdx = 0; sIdx < ALL_SURFACE_STYLES.length; sIdx++) {
    const style = ALL_SURFACE_STYLES[sIdx];
    let minH = Infinity;
    let maxH = -Infinity;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const sample = evaluateOperatorSurfaceTexel(style, x / 16, y / 16, 17 + sIdx * 13);
        assert.ok(Number.isFinite(sample.height));
        assert.ok(Number.isFinite(sample.albedoMul) && sample.albedoMul > 0 && sample.albedoMul < 3);
        assert.ok(Number.isFinite(sample.roughDelta));
        assert.ok(Number.isFinite(sample.metalDelta));
        if (sample.height < minH) minH = sample.height;
        if (sample.height > maxH) maxH = sample.height;
      }
    }
    assert.ok(
      maxH - minH > 0.01,
      `Surface style "${style}" heightfield variance too flat (${maxH - minH})`
    );
  }
});

test('all 5 remastered operators have genuine per-vertex tile UVs and MeshPhysicalMaterial', () => {
  for (const chassis of FIVE_REMASTERED) {
    const geos = getRemasteredOperatorGeometries(chassis);
    const mats = createRemasteredOperatorMaterials(chassis);
    assert.ok(
      mats.bodyMat instanceof THREE.MeshPhysicalMaterial,
      `${chassis} bodyMat must be MeshPhysicalMaterial`
    );
    assert.ok(
      mats.bodyMat.clearcoat > 0,
      `${chassis} bodyMat must enable physically calibrated clearcoat`
    );

    const uvAttr = geos.bodyGeo.getAttribute('uv');
    assert.ok(uvAttr, `${chassis} bodyGeo missing UV attribute`);
    const uniqueSwatchUvs = new Set<string>();
    for (let i = 0; i < uvAttr.count; i++) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      if (v >= 0.79) {
        uniqueSwatchUvs.add(`${u.toFixed(4)},${v.toFixed(4)}`);
      }
    }
    assert.ok(
      uniqueSwatchUvs.size > 400,
      `${chassis} sculpted armor must have real per-vertex swatch-tile UVs, got only ${uniqueSwatchUvs.size}`
    );
  }
});

test('Vanguard and Kuro-Oni use upgraded MeshPhysicalMaterial and all 7 1P kits use MeshPhysicalMaterial', () => {
  const vanguard = createVanguardSkinnedMaterials();
  assert.ok(vanguard.bodyMat instanceof THREE.MeshPhysicalMaterial);
  assert.ok(vanguard.bodyMat.clearcoat >= 0.2);

  const kuro = createKuroOniSkinnedMaterials();
  assert.ok(kuro.bodyMat instanceof THREE.MeshPhysicalMaterial);
  assert.ok(kuro.bodyMat.clearcoat >= 0.35);

  for (const op of ALL_SEVEN_OPERATORS) {
    const kit = buildOperatorForearmKit(op.fpId, 'left');
    let physicalCount = 0;
    kit.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mat = (obj as THREE.Mesh).material;
        if (mat instanceof THREE.MeshPhysicalMaterial) physicalCount++;
      }
    });
    assert.ok(
      physicalCount >= 2,
      `1P gauntlet kit for ${op.fpId} should use upgraded MeshPhysicalMaterial, found ${physicalCount}`
    );
  }
});

test('ultra-accurate blending math handles C2 smootherstep, angle wraparound, and shortest-arc SLERP', () => {
  assert.equal(smoothstep01(-1), 0);
  assert.equal(smoothstep01(0.5), 0.5);
  assert.equal(smoothstep01(2), 1);

  assert.equal(smootherstep01(0), 0);
  assert.equal(smootherstep01(0.5), 0.5);
  assert.equal(smootherstep01(1), 1);
  // C2 Quintic smootherstep starts slower near 0 than linear
  assert.ok(smootherstep01(0.1) < 0.02);
  assert.ok(smootherstep01(0.9) > 0.98);

  // Shortest angle damping across +PI / -PI seam should cross seam directly, never spin 350 degrees
  const wrapped = dampAngleShortest(Math.PI - 0.05, -Math.PI + 0.05, 16, 0.05);
  const distToTarget = Math.abs(Math.atan2(Math.sin(wrapped - (-Math.PI + 0.05)), Math.cos(wrapped - (-Math.PI + 0.05))));
  assert.ok(distToTarget < 0.1, `Wrapped angle should approach shortest arc, got dist=${distToTarget}`);

  // Shortest-arc SLERP-backed Euler damping converges cleanly without NaNs
  const euler = new THREE.Euler(0.1, -0.2, 0.05, 'XYZ');
  for (let i = 0; i < 40; i++) {
    slerpDampEuler(euler, 0.9, 0.4, -0.35, 18, 1 / 60);
  }
  assert.ok(Math.abs(euler.x - 0.9) < 0.01);
  assert.ok(Math.abs(euler.y - 0.4) < 0.01);
  assert.ok(Math.abs(euler.z - -0.35) < 0.01);
});

test('CharacterAnimator smoothly blends fingers, arms, and stance across all 7 operators with zero 1-frame snap', () => {
  for (const op of ALL_SEVEN_OPERATORS) {
    const rig = createCharacterModel('alpha', 'strafer', op.fpId);
    const runtime = createInitialActorAnimRuntime();

    // Settle in unarmed idle pose
    for (let i = 0; i < 30; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        worldY: 0,
        horizSpeed: 0,
        velocityY: 0,
        isGrounded: true,
        stance: StanceState.STANDING,
        weaponId: 'assault_rifle',
        isAds: false,
        isUnarmed: true,
      });
    }

    const rIdx = rig.rightWrist?.userData?.handJoints?.fingers?.index?.proximal;
    assert.ok(rIdx, `${op.chassis} missing right index proximal joint`);
    const relaxedCurl = rIdx.rotation.x;
    assert.ok(relaxedCurl > 0.08 && relaxedCurl < 0.3, `${op.chassis} relaxed index curl out of range: ${relaxedCurl}`);

    // Switch immediately to armed + ADS + firing for 1 frame: finger should blend smoothly (NOT teleport in 1 frame!)
    runtime.fireTimer = 0.14;
    CharacterAnimator.updateActorAnimation(rig, runtime, {
      dt: 1 / 60,
      alive: true,
      koTimer: 0,
      worldY: 0,
      horizSpeed: 0,
      velocityY: 0,
      isGrounded: true,
      stance: StanceState.STANDING,
      weaponId: 'assault_rifle',
      isAds: true,
      isUnarmed: false,
    });
    const afterOneFrame = rIdx.rotation.x;
    assert.ok(
      afterOneFrame > relaxedCurl + 0.04 && afterOneFrame < 0.85,
      `${op.chassis} index finger should smoothly damp instead of 1-frame snap (relaxed=${relaxedCurl}, frame1=${afterOneFrame})`
    );

    // Run sprint -> crouch -> slide -> jump transitions and verify zero NaNs on core bones
    for (let i = 0; i < 15; i++) {
      CharacterAnimator.updateActorAnimation(rig, runtime, {
        dt: 1 / 60,
        alive: true,
        koTimer: 0,
        worldY: 0,
        horizSpeed: 8.5,
        velocityY: 0,
        isGrounded: true,
        stance: i < 5 ? StanceState.STANDING : i < 10 ? StanceState.CROUCHING : StanceState.SLIDING,
        weaponId: 'assault_rifle',
        isAds: false,
        isUnarmed: false,
      });
    }

    for (const bone of [rig.bodyGroup, rig.rightArm, rig.leftArm, rig.headGroup]) {
      assert.ok(Number.isFinite(bone.rotation.x) && Number.isFinite(bone.rotation.y) && Number.isFinite(bone.rotation.z));
      assert.ok(Number.isFinite(bone.position.x) && Number.isFinite(bone.position.y) && Number.isFinite(bone.position.z));
    }
  }
});
