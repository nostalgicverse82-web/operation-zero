import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyCharacterSkinToRig,
  createCharacterModel,
  setCharacterHelmetVisorState,
} from '../ProceduralModels';
import {
  getRemasteredOperatorGeometries,
  REMASTERED_OPERATOR_CHASSIS_LIST,
  type RemasteredOperatorChassis,
} from '../fiveOperatorsSkinnedAssets';
import {
  OPERATOR_FACE_PROFILES,
  updateOperatorFaceAnimation,
} from '../operatorHumanFaceRig';
import {
  CharacterAnimator,
  createInitialActorAnimRuntime,
} from '../CharacterAnimator';
import { StanceState } from '../../../shared/constants';

const REMASTERED_SKIN_IDS: Record<RemasteredOperatorChassis, string> = {
  foundry_hazard: 'char_foundry_hazard',
  cobalt_spectre: 'char_cobalt_spectre',
  crimson_apex: 'char_crimson_apex',
  cyber_ronin: 'char_cyber_ronin_99',
  bio_viper: 'char_emerald_phantom',
};

test('All 5 remastered operators hydrate complete sculpted 3D human faces beneath helmets with distinct identities', () => {
  const rig = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
  const headSignatures = new Map<string, string>();
  const skinColors = new Set<string>();
  const irisColors = new Set<string>();

  for (const chassis of REMASTERED_OPERATOR_CHASSIS_LIST) {
    const skinId = REMASTERED_SKIN_IDS[chassis];
    applyCharacterSkinToRig(rig, skinId, 'alpha');

    const parts = rig.remasteredPartsByChassis?.[chassis];
    assert.ok(parts, `${chassis} should hydrate remasteredPartsByChassis entry`);
    assert.ok(parts.faceRig, `${chassis} should hydrate OperatorHumanHeadRig`);
    assert.equal(parts.faceRig.root.visible, true, `${chassis} faceRig should be visible when active`);

    // Verify all anatomical facial components exist
    const { faceRig } = parts;
    assert.ok(faceRig.headMesh.isMesh, `${chassis} sculpted headMesh missing`);
    assert.ok(faceRig.leftEar.isMesh && faceRig.rightEar.isMesh, `${chassis} sculpted ears missing`);
    assert.ok(faceRig.leftEye.isMesh && faceRig.rightEye.isMesh, `${chassis} 3D eyeballs missing`);
    assert.ok(
      faceRig.leftUpperLid.isMesh &&
        faceRig.rightUpperLid.isMesh &&
        faceRig.leftLowerLid.isMesh &&
        faceRig.rightLowerLid.isMesh,
      `${chassis} articulated eyelids missing`
    );
    assert.ok(faceRig.leftBrow.isMesh && faceRig.rightBrow.isMesh, `${chassis} sculpted eyebrows missing`);
    assert.ok(faceRig.hairMesh.isMesh, `${chassis} hair/crown geometry missing`);

    const headPos = faceRig.headMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    assert.ok(
      headPos.count >= 3500,
      `${chassis} sculpted human head should have rich anatomical resolution (got ${headPos.count})`
    );

    // Verify skin material is matte, non-metallic (not plastic/shiny)
    const skinMat = faceRig.headMesh.material as THREE.MeshStandardMaterial;
    assert.equal(skinMat.metalness, 0, `${chassis} skin metalness must be 0`);
    if (skinMat.roughnessMap) {
      assert.ok(skinMat.roughness >= 0.85, `${chassis} roughnessMap multiplier should preserve matte skin`);
    } else {
      assert.ok(
        skinMat.roughness >= 0.58 && skinMat.roughness <= 1.0,
        `${chassis} skin roughness should be natural matte (${skinMat.roughness})`
      );
    }

    // Check strict helmet interior clearance above neck (no nose, brow, cheek, or hair penetration)
    let maxAbsX = 0;
    let minZ = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < headPos.count; i++) {
      const x = headPos.getX(i);
      const y = headPos.getY(i);
      const z = headPos.getZ(i);
      if (y > 0.02) {
        if (Math.abs(x) > maxAbsX) maxAbsX = Math.abs(x);
        if (z < minZ) minZ = z;
        if (y > maxY) maxY = y;
      }
    }
    assert.ok(
      maxAbsX <= 0.082,
      `${chassis} head width (${maxAbsX.toFixed(4)}) must fit inside helmet cavity`
    );
    assert.ok(
      minZ >= -0.112,
      `${chassis} facial projection minZ (${minZ.toFixed(4)}) must clear visor shell`
    );
    assert.ok(
      maxY <= 0.216,
      `${chassis} crown maxY (${maxY.toFixed(4)}) must clear helmet dome interior`
    );

    // Sample deterministic vertex fingerprint to verify genuinely distinct sculpted facial proportions
    const sampleIndices = [120, 480, 960, 1440, 2100, 2800, 3400];
    const sig = sampleIndices
      .map((idx) => {
        const i = idx % headPos.count;
        return `${headPos.getX(i).toFixed(4)},${headPos.getY(i).toFixed(4)},${headPos.getZ(i).toFixed(4)}`;
      })
      .join('|');
    headSignatures.set(chassis, sig);

    const prof = OPERATOR_FACE_PROFILES[chassis];
    skinColors.add(prof.skinBaseRgb.join(','));
    irisColors.add(prof.irisOuterHex);
  }

  assert.equal(
    new Set(headSignatures.values()).size,
    5,
    'All 5 operators must have genuinely distinct sculpted 3D facial geometry'
  );
  assert.equal(skinColors.size, 5, 'All 5 operators must have distinct skin tone palettes');
  assert.equal(irisColors.size, 5, 'All 5 operators must have distinct iris colors');

  // Switching back to Vanguard hides all 5 remastered face rigs cleanly
  applyCharacterSkinToRig(rig, 'char_vanguard_default', 'alpha');
  for (const chassis of REMASTERED_OPERATOR_CHASSIS_LIST) {
    assert.equal(
      rig.remasteredPartsByChassis?.[chassis]?.faceRig.root.visible,
      false,
      `${chassis} face rig should be hidden when Vanguard is active`
    );
  }
});

test('Real 3D Helmet ON/OFF and Visor ON/OFF toggle separate helmet, visor, and helmet emissive meshes without hiding body or face', () => {
  for (const chassis of REMASTERED_OPERATOR_CHASSIS_LIST) {
    const rig = createCharacterModel('alpha', 'strafer', REMASTERED_SKIN_IDS[chassis]);
    const parts = rig.remasteredPartsByChassis?.[chassis];
    assert.ok(parts, `${chassis} parts must exist`);
    assert.ok(parts.helmetMesh, `${chassis} helmetMesh must exist`);
    assert.ok(parts.visorMesh, `${chassis} visorMesh must exist`);

    // Default: helmet ON, visor ON
    assert.equal(parts.bodyMesh.visible, true);
    assert.equal(parts.helmetMesh.visible, true);
    assert.equal(parts.visorMesh.visible, true);
    assert.equal(parts.faceRig.root.visible, true);

    // Visor OFF (Helmet ON): visor hides, helmet shell stays, human face visible inside helmet cavity
    setCharacterHelmetVisorState(rig, { helmetVisible: true, visorVisible: false });
    assert.equal(parts.helmetMesh.visible, true);
    assert.equal(parts.visorMesh.visible, false);
    assert.equal(parts.bodyMesh.visible, true);
    assert.equal(parts.faceRig.root.visible, true);
    if (chassis === 'cyber_ronin' && parts.helmetEmissiveMesh) {
      assert.equal(
        parts.helmetEmissiveMesh.visible,
        false,
        'Cyber-Ronin faceplate magenta V-slit hides when visor is OFF'
      );
    }

    // Helmet OFF: helmet shell, visor, and helmet emissives all hide; full human head & body remain visible
    setCharacterHelmetVisorState(rig, { helmetVisible: false, visorVisible: true });
    assert.equal(parts.helmetMesh.visible, false);
    assert.equal(parts.visorMesh.visible, false);
    if (parts.helmetEmissiveMesh) {
      assert.equal(parts.helmetEmissiveMesh.visible, false);
    }
    assert.equal(parts.bodyMesh.visible, true);
    assert.equal(parts.faceRig.root.visible, true);

    // Restore both ON
    setCharacterHelmetVisorState(rig, { helmetVisible: true, visorVisible: true });
    assert.equal(parts.helmetMesh.visible, true);
    assert.equal(parts.visorMesh.visible, true);
  }
});

test('Mobile-optimized facial animation runs when face is exposed and skips CPU work when helmet+visor conceal face or distant LOD', () => {
  const rig = createCharacterModel('alpha', 'strafer', 'char_cobalt_spectre');
  const runtime = createInitialActorAnimRuntime();
  const faceRig = rig.remasteredPartsByChassis?.cobalt_spectre?.faceRig;
  assert.ok(faceRig);

  // Helmet ON + Visor ON => facial animation must be skipped (zero CPU waste)
  setCharacterHelmetVisorState(rig, { helmetVisible: true, visorVisible: true });
  CharacterAnimator.updateActorAnimation(rig, runtime, {
    dt: 0.05,
    alive: true,
    koTimer: 0,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 0,
    isGrounded: true,
    weaponId: 'assault_rifle',
  });
  assert.ok(
    faceRig.animState.skippedWhileHiddenCount >= 1,
    'Facial animation must skip when concealed by helmet + visor'
  );

  // Helmet OFF => facial animation actively updates blink and eye gaze
  setCharacterHelmetVisorState(rig, { helmetVisible: false, visorVisible: true });
  const prevSkipped = faceRig.animState.skippedWhileHiddenCount;
  let sawBlinkClose = false;
  let sawGazeMotion = false;
  for (let i = 0; i < 120; i++) {
    const ran = updateOperatorFaceAnimation(faceRig, {
      dt: 0.05,
      elapsedSec: i * 0.05,
      isFaceVisible: true,
      isAds: i > 60,
      isFiring: false,
      isSprinting: false,
      aimPitch: 0.15,
    });
    assert.equal(ran, true);
    if (faceRig.leftUpperLid.rotation.x < -0.25) {
      sawBlinkClose = true;
    }
    if (Math.abs(faceRig.leftEye.rotation.y) > 0.005 || Math.abs(faceRig.leftEye.rotation.x) > 0.005) {
      sawGazeMotion = true;
    }
  }
  assert.equal(
    faceRig.animState.skippedWhileHiddenCount,
    prevSkipped,
    'Visible face updates must not increment skip counter'
  );
  assert.ok(sawBlinkClose, 'Visible face must execute natural eyelid blinking cycle');
  assert.ok(sawGazeMotion, 'Visible face must execute natural eye gaze micro-saccades');

  // Distant LOD even with helmet OFF => skips facial micro-animation for mobile FPS
  CharacterAnimator.updateActorAnimation(rig, runtime, {
    dt: 0.05,
    alive: true,
    koTimer: 0,
    stance: StanceState.STANDING,
    worldY: 0,
    horizSpeed: 0,
    isGrounded: true,
    weaponId: 'assault_rifle',
    distantLod: true,
  });
  assert.ok(
    faceRig.animState.skippedWhileHiddenCount > prevSkipped,
    'Distant LOD must skip facial animation even when helmet is off'
  );
});

test('All 5 remastered operators include separate helmet/visor geometry, constructed boots, wrist-cuff gloves, and back armor', () => {
  for (const chassis of REMASTERED_OPERATOR_CHASSIS_LIST) {
    const bundle = getRemasteredOperatorGeometries(chassis);
    assert.ok(bundle.helmetGeo, `${chassis} helmetGeo must exist`);
    assert.ok(bundle.visorGeo, `${chassis} visorGeo must exist`);

    const bodyPos = bundle.bodyGeo.getAttribute('position') as THREE.BufferAttribute;
    const helmetPos = bundle.helmetGeo.getAttribute('position') as THREE.BufferAttribute;
    const visorPos = bundle.visorGeo.getAttribute('position') as THREE.BufferAttribute;

    assert.ok(bodyPos.count >= 10000, `${chassis} bodyGeo should be detailed (${bodyPos.count})`);
    assert.ok(helmetPos.count >= 220, `${chassis} helmetGeo should be real sculpted shell (${helmetPos.count})`);
    assert.ok(visorPos.count >= 120, `${chassis} visorGeo should be separate toggleable faceplate (${visorPos.count})`);

    // Verify boot vertices below ankle (y < 0.12) and back-armor vertices (z > 0.145)
    let bootVerts = 0;
    let backArmorVerts = 0;
    for (let i = 0; i < bodyPos.count; i++) {
      const y = bodyPos.getY(i);
      const z = bodyPos.getZ(i);
      if (y < 0.12) bootVerts++;
      if (y > 0.95 && y < 1.50 && z > 0.145) backArmorVerts++;
    }
    assert.ok(bootVerts >= 600, `${chassis} should have constructed 3D boots (${bootVerts} verts)`);
    assert.ok(
      backArmorVerts >= 200,
      `${chassis} should have seamless 360-degree back torso/spine armor (${backArmorVerts} verts)`
    );

    // Verify outer front surface of visor faces outward (-Z) so it is never backface-culled, and clears face minZ
    const visorNrm = bundle.visorGeo.getAttribute('normal') as THREE.BufferAttribute;
    let visorMinZ = Infinity;
    for (let i = 0; i < visorPos.count; i++) {
      const z = visorPos.getZ(i);
      if (z < visorMinZ) visorMinZ = z;
    }
    let frontNormalSumZ = 0;
    let frontNormalCount = 0;
    for (let i = 0; i < visorPos.count; i++) {
      const z = visorPos.getZ(i);
      if (Math.abs(visorPos.getX(i)) < 0.06 && z <= visorMinZ + 0.012) {
        frontNormalSumZ += visorNrm.getZ(i);
        frontNormalCount++;
      }
    }
    assert.ok(frontNormalCount > 0, `${chassis} visor should have outer front-center vertices`);
    const avgFrontNz = frontNormalSumZ / frontNormalCount;
    assert.ok(
      avgFrontNz < -0.5,
      `${chassis} visor outer front normals must point outward toward -Z (got avg nz=${avgFrontNz.toFixed(3)})`
    );
    assert.ok(
      visorMinZ < -0.095,
      `${chassis} visor minZ (${visorMinZ.toFixed(4)}) must project cleanly ahead of sculpted face`
    );
  }
});
