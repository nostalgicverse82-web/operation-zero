import fs from 'node:fs';
import * as THREE from 'three';

const glbBuf = fs.readFileSync('public/models/Soldier.glb');
const jsonLen = glbBuf.readUInt32LE(12);
const gltf = JSON.parse(glbBuf.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const bin = glbBuf.subarray(binStart);

function getAccessor(accIdx) {
  const acc = gltf.accessors[accIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const baseOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const compCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
  const compSize =
    acc.componentType === 5126
      ? 4
      : acc.componentType === 5125
      ? 4
      : acc.componentType === 5123
      ? 2
      : 1;
  const stride = bv.byteStride || compCount * compSize;
  const out =
    acc.componentType === 5126
      ? new Float32Array(acc.count * compCount)
      : acc.componentType === 5125
      ? new Uint32Array(acc.count * compCount)
      : acc.componentType === 5123
      ? new Uint16Array(acc.count * compCount)
      : new Uint8Array(acc.count * compCount);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  for (let i = 0; i < acc.count; i++) {
    const elemOffset = baseOffset + i * stride;
    for (let c = 0; c < compCount; c++) {
      const off = elemOffset + c * compSize;
      if (acc.componentType === 5126) out[i * compCount + c] = dv.getFloat32(off, true);
      else if (acc.componentType === 5125) out[i * compCount + c] = dv.getUint32(off, true);
      else if (acc.componentType === 5123) out[i * compCount + c] = dv.getUint16(off, true);
      else out[i * compCount + c] = dv.getUint8(off);
    }
  }
  return out;
}

// 1. Build glTF node hierarchy for baking the Standing Arms-Down Rest Pose
const nodes = gltf.nodes.map((n, i) => {
  const o = new THREE.Object3D();
  o.name = n.name || `node_${i}`;
  if (n.translation) o.position.fromArray(n.translation);
  if (n.rotation) o.quaternion.fromArray(n.rotation);
  if (n.scale) o.scale.fromArray(n.scale);
  return o;
});
gltf.nodes.forEach((n, i) => {
  (n.children || []).forEach((c) => nodes[i].add(nodes[c]));
});

const skin = gltf.skins[0];
const ibmRaw = getAccessor(skin.inverseBindMatrices);
const ibms = [];
for (let j = 0; j < skin.joints.length; j++) {
  ibms.push(new THREE.Matrix4().fromArray(ibmRaw, j * 16));
}

// 2. Apply Operation Zero Standing Arms-Down Rest Pose (identical bone world rest positions to Vanguard for 53-bone rig compatibility)
const clavAngle = THREE.MathUtils.degToRad(18);
const armAngle = THREE.MathUtils.degToRad(72);

nodes[skin.joints[6]].position.z += 3.0;
nodes[skin.joints[23]].position.z += 3.0;

nodes[skin.joints[4]].position.y -= 1.8;
nodes[skin.joints[4]].position.z += 1.2;

nodes[skin.joints[5]].scale.set(1.15, 0.90, 1.04);

nodes[skin.joints[6]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), clavAngle)
);
nodes[skin.joints[7]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), armAngle)
);
nodes[skin.joints[8]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 4)
);
nodes[skin.joints[9]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 4)
);

nodes[skin.joints[23]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), clavAngle)
);
nodes[skin.joints[24]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), armAngle)
);

const sUpperY = 25.0 / 23.16025;
const sForearmWorldY = 25.19 / 24.0718;
const sHandWorldY = 0.82;

nodes[skin.joints[7]].scale.set(1.0, sUpperY, 1.0);
nodes[skin.joints[8]].scale.set(1.0, sForearmWorldY / sUpperY, 1.0);
nodes[skin.joints[9]].scale.set(0.84, sHandWorldY / sForearmWorldY, 0.84);

nodes[skin.joints[24]].scale.set(1.0, sUpperY, 1.0);
nodes[skin.joints[25]].scale.set(1.0, sForearmWorldY / sUpperY, 1.0);
nodes[skin.joints[26]].scale.set(0.84, sHandWorldY / sForearmWorldY, 0.84);

nodes[0].updateMatrixWorld(true);

const skinMatrices = [];
const normalMatrices = [];
for (let j = 0; j < skin.joints.length; j++) {
  const boneNode = nodes[skin.joints[j]];
  const m = new THREE.Matrix4().multiplyMatrices(boneNode.matrixWorld, ibms[j]);
  skinMatrices.push(m);
  normalMatrices.push(new THREE.Matrix3().getNormalMatrix(m));
}

// 3. Map the 49 Mixamo joints (0..48) to our 53-Bone CharacterModelRig Skeleton (0..52)
const MIXAMO_TO_RIG_BONE = new Uint8Array([
  44, // 0 Hips -> hipsBone
  45, // 1 Spine -> spineBone
  46, // 2 Spine1 -> spine1Bone
  47, // 3 Spine2 -> spine2Bone
  48, // 4 Neck -> neckBone
  1,  // 5 Head -> headGroup
  49, // 6 LeftShoulder -> leftClavicleBone
  8,  // 7 LeftArm -> leftArm
  9,  // 8 LeftForeArm -> leftForearm
  10, // 9 LeftHand -> leftWrist
  11, // 10 LeftHandThumb1
  12, // 11 LeftHandThumb2
  14, // 12 LeftHandIndex1
  15, // 13 LeftHandIndex2
  16, // 14 LeftHandIndex3
  17, // 15 LeftHandMiddle1
  18, // 16 LeftHandMiddle2
  19, // 17 LeftHandMiddle3
  20, // 18 LeftHandRing1
  21, // 19 LeftHandRing2
  22, // 20 LeftHandRing3
  23, // 21 LeftHandPinky1
  24, // 22 LeftHandPinky2
  50, // 23 RightShoulder -> rightClavicleBone
  26, // 24 RightArm -> rightArm
  27, // 25 RightForeArm -> rightForearm
  28, // 26 RightHand -> rightWrist
  29, // 27 RightHandThumb1
  30, // 28 RightHandThumb2
  31, // 29 RightHandThumb3
  32, // 30 RightHandIndex1
  33, // 31 RightHandIndex2
  34, // 32 RightHandIndex3
  35, // 33 RightHandMiddle1
  36, // 34 RightHandMiddle2
  37, // 35 RightHandMiddle3
  38, // 36 RightHandRing1
  39, // 37 RightHandRing2
  40, // 38 RightHandRing3
  41, // 39 RightHandPinky1
  42, // 40 RightHandPinky2
  2,  // 41 LeftUpLeg -> leftLeg
  3,  // 42 LeftLeg -> leftLowerLeg
  4,  // 43 LeftFoot -> leftFoot
  51, // 44 LeftToeBase -> leftToeBone
  5,  // 45 RightUpLeg -> rightLeg
  6,  // 46 RightLeg -> rightLowerLeg
  7,  // 47 RightFoot -> rightFoot
  52, // 48 RightToeBase -> rightToeBone
]);

// Dedicated collision-free UV swatches in the bottom band v=[0.80..1.00] (base Soldier.glb UVs are scaled to v=[0.00..0.78])
const UV_SWATCH = {
  OBSIDIAN: [0.04, 0.90],     // Forged Obsidian-Black Urushi Lacquer Armor (#11131a)
  CRIMSON: [0.11, 0.90],      // Imperial Crimson Samurai Lacquer (#a8132b)
  GOLD: [0.18, 0.90],         // Brushed Sovereign Shogun Gold (#f5b427)
  DARK_STEEL: [0.25, 0.90],   // Folded Tamahagane Dark Gunmetal Steel (#2a303c)
  SILK_BLACK: [0.32, 0.90],   // Matte Shadow-Silk Hakama / Cordura (#0b0d13)
  CRIMSON_CORD: [0.39, 0.90], // Woven Crimson Odoshi Silk Cord / Tsuka-Ito (#c41633)
};

function createBeveledBoxPart({
  w,
  h,
  d,
  bevel = 0.0025,
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  uv = UV_SWATCH.OBSIDIAN,
  bone0 = 47,
  weight0 = 255,
  bone1 = 0,
  weight1 = 0,
}) {
  const geo = new THREE.BoxGeometry(w, h, d, 2, 2, 2);
  const pAttr = geo.attributes.position;
  for (let i = 0; i < pAttr.count; i++) {
    let x = pAttr.getX(i);
    let y = pAttr.getY(i);
    let z = pAttr.getZ(i);
    const ax = Math.abs(x) / (w * 0.5 || 1);
    const ay = Math.abs(y) / (h * 0.5 || 1);
    const az = Math.abs(z) / (d * 0.5 || 1);
    if (ax > 0.8 && ay > 0.8) {
      x *= 1 - bevel / Math.max(0.01, w);
      y *= 1 - bevel / Math.max(0.01, h);
    }
    if (ax > 0.8 && az > 0.8) {
      z *= 1 - bevel / Math.max(0.01, d);
    }
    pAttr.setXYZ(i, x, y, z);
  }
  const euler = new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ');
  const mat4 = new THREE.Matrix4().makeRotationFromEuler(euler);
  mat4.setPosition(pos[0], pos[1], pos[2]);
  geo.applyMatrix4(mat4);
  geo.computeVertexNormals();

  return {
    pos: geo.attributes.position.array,
    nrm: geo.attributes.normal.array,
    idx: geo.index.array,
    uv,
    bone0,
    weight0,
    bone1,
    weight1,
  };
}

function createCurvedArcBandPart({
  radiusXTop,
  radiusZTop,
  radiusXBot,
  radiusZBot,
  radiusX,
  radiusZ,
  height,
  thickness,
  angleStart,
  angleEnd,
  yCenter,
  xOffset = 0,
  zOffset = 0,
  pitchX = 0,
  yawY = 0,
  rollZ = 0,
  segs = 16,
  uv = UV_SWATCH.OBSIDIAN,
  bone0 = 1,
  weight0 = 255,
  bone1 = 48,
  weight1 = 0,
}) {
  const rxT = radiusXTop ?? radiusX ?? 0.1;
  const rzT = radiusZTop ?? radiusZ ?? 0.1;
  const rxB = radiusXBot ?? radiusX ?? 0.1;
  const rzB = radiusZBot ?? radiusZ ?? 0.1;

  const positions = [];
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = angleStart + (angleEnd - angleStart) * t;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);

    const xOutT = sinA * (rxT + thickness * 0.5);
    const zOutT = -cosA * (rzT + thickness * 0.5);
    const xInT = sinA * (rxT - thickness * 0.5);
    const zInT = -cosA * (rzT - thickness * 0.5);

    const xOutB = sinA * (rxB + thickness * 0.5);
    const zOutB = -cosA * (rzB + thickness * 0.5);
    const xInB = sinA * (rxB - thickness * 0.5);
    const zInB = -cosA * (rzB - thickness * 0.5);

    const yTop = height * 0.5;
    const yBot = -height * 0.5;
    // 4 vertices per slice: 0=outTop, 1=outBot, 2=inBot, 3=inTop
    positions.push(
      xOutT, yTop, zOutT,
      xOutB, yBot, zOutB,
      xInB,  yBot, zInB,
      xInT,  yTop, zInT
    );
    if (i < segs) {
      const b = i * 4;
      const n = (i + 1) * 4;
      indices.push(b + 0, b + 1, n + 1, b + 0, n + 1, n + 0);
      indices.push(b + 2, b + 3, n + 3, b + 2, n + 3, n + 2);
      indices.push(b + 3, b + 0, n + 0, b + 3, n + 0, n + 3);
      indices.push(b + 1, b + 2, n + 2, b + 1, n + 2, n + 1);
    }
  }
  // End caps at i=0 and i=segs
  const last = segs * 4;
  indices.push(0, 3, 2, 0, 2, 1);
  indices.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const euler = new THREE.Euler(pitchX, yawY, rollZ, 'XYZ');
  const m = new THREE.Matrix4().makeRotationFromEuler(euler);
  m.setPosition(xOffset, yCenter, zOffset);
  geo.applyMatrix4(m);
  geo.computeVertexNormals();
  return {
    pos: geo.attributes.position.array,
    nrm: geo.attributes.normal.array,
    idx: geo.index.array,
    uv,
    bone0,
    weight0,
    bone1,
    weight1,
  };
}

/**
 * Builds a gracefully curved, faceted-blade samurai Kuwagata horn along a 3D CatmullRomCurve3
 * with tapered width/thickness and a sharp tip.
 */
function createSculptedKuwagataHornPart({
  points,
  radiusXBase = 0.018,
  radiusZBase = 0.006,
  radiusXTip = 0.0018,
  radiusZTip = 0.0015,
  segs = 20,
  radialSegs = 8,
  uv = UV_SWATCH.GOLD,
  bone0 = 1,
  weight0 = 255,
}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const frames = curve.computeFrenetFrames(segs, false);
  const positions = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Smooth sword-blade taper with slight widening at mid-crescent (t ~ 0.35) before tapering to a razor tip
    const crescentBulge = 1 + 0.28 * Math.sin(t * Math.PI * 0.85);
    const taper = Math.pow(1 - t, 0.72) * crescentBulge;
    const rx = radiusXTip + (radiusXBase - radiusXTip) * taper;
    const rz = radiusZTip + (radiusZBase - radiusZTip) * taper;

    for (let r = 0; r < radialSegs; r++) {
      const a = (r / radialSegs) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      // Diamond/hexagonal bevel modulation for crisp metallic specular facets
      const vx = pt.x + N.x * cosA * rx + B.x * sinA * rz;
      const vy = pt.y + N.y * cosA * rx + B.y * sinA * rz;
      const vz = pt.z + N.z * cosA * rx + B.z * sinA * rz;
      positions.push(vx, vy, vz);
    }

    if (i < segs) {
      const row0 = i * radialSegs;
      const row1 = (i + 1) * radialSegs;
      for (let r = 0; r < radialSegs; r++) {
        const rNext = (r + 1) % radialSegs;
        indices.push(row0 + r, row1 + r, row1 + rNext);
        indices.push(row0 + r, row1 + rNext, row0 + rNext);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return {
    pos: geo.attributes.position.array,
    nrm: geo.attributes.normal.array,
    idx: geo.index.array,
    uv,
    bone0,
    weight0,
    bone1: 0,
    weight1: 0,
  };
}

/**
 * Builds the flowing, bone-skinned Samurai Jinbaori Battle Cloak (26 cols x 26 rows)
 * mapped to the dedicated 2D UV rectangle u=[0.46..0.98], v=[0.81..0.99] so the
 * Imperial Crimson sakura-ember border and vertical Brushed Gold 黒鬼 (Kuro-Oni) Kanji
 * render cleanly on the viewer's left (+X) front-wrapping side of the cape.
 */
function createSamuraiJinbaoriCapePart() {
  const cols = 26;
  const rows = 26;
  const positions = [];
  const uvs = [];
  const bone0Arr = [];
  const weight0Arr = [];
  const bone1Arr = [];
  const weight1Arr = [];
  const indices = [];

  function resolveCapeBoneWeights(tY, xSide) {
    const legUpper = xSide < 0 ? 2 : 5;
    const legLower = xSide < 0 ? 3 : 6;
    if (tY < 0.18) {
      const p = tY / 0.18;
      const w0 = Math.round(255 * (1 - p * 0.45));
      return [47, w0, 46, 255 - w0];
    } else if (tY < 0.36) {
      const p = (tY - 0.18) / 0.18;
      const w0 = Math.round(255 * (1 - p * 0.65));
      return [46, w0, 44, 255 - w0];
    } else if (tY < 0.66) {
      const p = (tY - 0.36) / 0.30;
      const w0 = Math.round(255 * (1 - p * 0.78));
      return [44, w0, legUpper, 255 - w0];
    } else {
      const p = (tY - 0.66) / 0.34;
      const w0 = Math.round(255 * (1 - p * 0.75));
      return [legUpper, w0, legLower, 255 - w0];
    }
  }

  for (let r = 0; r <= rows; r++) {
    const tY = r / rows; // 0 at top shoulders (y=1.45m), 1 at bottom hem (y=0.25m)
    const y = 1.45 - tY * 1.20;
    const halfWidth = 0.160 + 0.128 * Math.pow(tY, 0.76);
    const baseZ = 0.128 + 0.064 * Math.pow(tY, 0.85);
    const pleatAmp = 0.009 * Math.sin(tY * Math.PI * 0.90);
    const thickness = 0.0055;

    for (let sidePass = 0; sidePass < 2; sidePass++) {
      const zThicknessOffset = sidePass === 0 ? thickness * 0.5 : -thickness * 0.5;
      for (let c = 0; c <= cols; c++) {
        // c=0 is +X (character's right flank = viewer's left where 黒鬼 Kanji is displayed in Panel 2)
        // c=cols is -X (character's left flank = viewer's right)
        const sNorm = c / cols; // 0 (+X right flank) .. 1 (-X left flank)
        const uSigned = 1 - sNorm * 2; // +1 (+X) .. -1 (-X)
        let x = 0;
        let z = 0;
        const zPleat = Math.cos(uSigned * Math.PI * 5) * pleatAmp;

        if (sNorm <= 0.28) {
          // Viewer's Left (+X) Front-Facing Jinbaori Kanji Drape Banner (sNorm = 0..0.28)
          // Spans x from +0.34 (outer gold border) inward to +0.205 (beside right thigh/tasset)
          const bannerT = sNorm / 0.28; // 0 (outer edge) .. 1 (inner edge near thigh)
          const topTaper = 0.55 + 0.45 * Math.pow(tY, 0.65);
          x = (0.345 - bannerT * 0.135) * topTaper;
          z = -0.055 * Math.pow(tY, 0.55) + bannerT * 0.035 + zPleat + zThicknessOffset;
        } else {
          // Sweeps from right hip/shoulder (+X, sNorm=0.28) across the dorsal back (+Z) to left flank (-X, sNorm=1.0)
          const backT = (sNorm - 0.28) / 0.72; // 0 (+X side) .. 1 (-X side)
          const backSigned = 1 - backT * 2; // +1 .. -1
          x = backSigned * halfWidth;
          const archZ = Math.sin(backT * Math.PI) * 0.045;
          z = baseZ + archZ - 0.04 * (1 - Math.sin(backT * Math.PI)) + zPleat + zThicknessOffset;
        }

        positions.push(x, y, z);

        // Map (sNorm, tY) into the dedicated UV rectangle u=[0.46..0.98], v=[0.81..0.99]
        const uvU = 0.46 + sNorm * 0.52;
        const uvV = 0.81 + tY * 0.18;
        uvs.push(uvU, uvV);

        const [b0, w0, b1, w1] = resolveCapeBoneWeights(tY, uSigned);
        bone0Arr.push(b0);
        weight0Arr.push(w0);
        bone1Arr.push(b1);
        weight1Arr.push(w1);
      }
    }
  }

  const stridePerSide = cols + 1;
  const stridePerRow = stridePerSide * 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const o00 = r * stridePerRow + c;
      const o10 = o00 + 1;
      const o01 = (r + 1) * stridePerRow + c;
      const o11 = o01 + 1;
      // Note: since c=0 is +X and c=cols is -X, swap winding so outer (+Z) normal points outward
      indices.push(o00, o11, o01, o00, o10, o11);

      const i00 = r * stridePerRow + stridePerSide + c;
      const i10 = i00 + 1;
      const i01 = (r + 1) * stridePerRow + stridePerSide + c;
      const i11 = i01 + 1;
      indices.push(i00, i01, i11, i00, i11, i10);
    }
    const lOut0 = r * stridePerRow;
    const lOut1 = (r + 1) * stridePerRow;
    const lIn0 = r * stridePerRow + stridePerSide;
    const lIn1 = (r + 1) * stridePerRow + stridePerSide;
    indices.push(lOut0, lOut1, lIn1, lOut0, lIn1, lIn0);

    const rOut0 = r * stridePerRow + cols;
    const rOut1 = (r + 1) * stridePerRow + cols;
    const rIn0 = r * stridePerRow + stridePerSide + cols;
    const rIn1 = (r + 1) * stridePerRow + stridePerSide + cols;
    indices.push(rOut0, rIn0, rIn1, rOut0, rIn1, rOut1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return {
    pos: geo.attributes.position.array,
    nrm: geo.attributes.normal.array,
    idx: geo.index.array,
    uvArr: new Float32Array(uvs),
    bone0Arr: new Uint8Array(bone0Arr),
    weight0Arr: new Uint8Array(weight0Arr),
    bone1Arr: new Uint8Array(bone1Arr),
    weight1Arr: new Uint8Array(weight1Arr),
  };
}

function buildKuroOniSamuraiParts() {
  const bodyParts = [];
  const emissiveParts = [];

  // =========================================================================
  // 1. SIGNATURE KABUTO SAMURAI HELMET, SWEPT KUWAGATA HORNS, 4-TIER SHIKORO
  //    NECK GUARD & DEMONIC ONI MENPO FACEPLATE (1: headGroup, 48: neckBone)
  // =========================================================================

  // A. Multi-Ridged Suji-Kabuto Helmet Dome (Hachi) wrapping the upper cranium
  for (let ring = 0; ring < 4; ring++) {
    const t0 = ring / 4;
    const t1 = (ring + 1) / 4;
    const yMid = 1.646 + (t0 + t1) * 0.5 * 0.088;
    const hBand = 0.025;
    const rxTop = 0.104 * Math.cos(t1 * Math.PI * 0.44);
    const rzTop = 0.122 * Math.cos(t1 * Math.PI * 0.44);
    const rxBot = 0.106 * Math.cos(t0 * Math.PI * 0.44);
    const rzBot = 0.124 * Math.cos(t0 * Math.PI * 0.44);
    bodyParts.push(
      createCurvedArcBandPart({
        radiusXTop: Math.max(0.028, rxTop),
        radiusZTop: Math.max(0.032, rzTop),
        radiusXBot: rxBot,
        radiusZBot: rzBot,
        height: hBand,
        thickness: 0.012,
        angleStart: -Math.PI,
        angleEnd: Math.PI,
        yCenter: yMid,
        zOffset: 0.024,
        segs: 20,
        uv: UV_SWATCH.OBSIDIAN,
        bone0: 1,
        weight0: 255,
      })
    );
  }

  // Central Raised Kabuto Crest Strip (Shinodare) in Imperial Crimson & Brushed Gold + Crown Tehen Ring
  bodyParts.push(
    createCurvedArcBandPart({
      radiusX: 0.018,
      radiusZ: 0.128,
      height: 0.082,
      thickness: 0.022,
      angleStart: -0.14,
      angleEnd: 0.14,
      yCenter: 1.696,
      zOffset: 0.022,
      pitchX: -0.12,
      segs: 8,
      uv: UV_SWATCH.CRIMSON,
      bone0: 1,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.016,
      h: 0.024,
      d: 0.195,
      pos: [0, 1.734, 0.018],
      rot: [0.06, 0, 0],
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    })
  );

  // Stepped Mabizashi Samurai Visor Brow Peak (Obsidian Plate + Imperial Crimson Lip + Brushed Gold Edge)
  bodyParts.push(
    createCurvedArcBandPart({
      radiusXTop: 0.104,
      radiusZTop: 0.122,
      radiusXBot: 0.114,
      radiusZBot: 0.134,
      height: 0.022,
      thickness: 0.016,
      angleStart: -0.82,
      angleEnd: 0.82,
      yCenter: 1.662,
      zOffset: 0.014,
      pitchX: 0.18,
      segs: 18,
      uv: UV_SWATCH.OBSIDIAN,
      bone0: 1,
      weight0: 255,
    }),
    createCurvedArcBandPart({
      radiusXTop: 0.112,
      radiusZTop: 0.132,
      radiusXBot: 0.116,
      radiusZBot: 0.136,
      height: 0.008,
      thickness: 0.015,
      angleStart: -0.78,
      angleEnd: 0.78,
      yCenter: 1.651,
      zOffset: 0.014,
      pitchX: 0.18,
      segs: 18,
      uv: UV_SWATCH.CRIMSON,
      bone0: 1,
      weight0: 255,
    }),
    createCurvedArcBandPart({
      radiusXTop: 0.115,
      radiusZTop: 0.135,
      radiusXBot: 0.117,
      radiusZBot: 0.138,
      height: 0.005,
      thickness: 0.012,
      angleStart: -0.74,
      angleEnd: 0.74,
      yCenter: 1.647,
      zOffset: 0.014,
      pitchX: 0.18,
      segs: 18,
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    })
  );

  // Left & Right Fukigaeshi (Upturned Samurai Temple Wing Guards with Gold Mon Crest)
  for (const side of [-1, 1]) {
    bodyParts.push(
      createBeveledBoxPart({
        w: 0.016,
        h: 0.058,
        d: 0.052,
        pos: [side * 0.112, 1.642, -0.042],
        rot: [0.14, side * -0.42, side * -0.18],
        uv: UV_SWATCH.CRIMSON,
        bone0: 1,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.018,
        h: 0.044,
        d: 0.012,
        pos: [side * 0.116, 1.642, -0.058],
        rot: [0.14, side * -0.42, side * -0.18],
        uv: UV_SWATCH.GOLD,
        bone0: 1,
        weight0: 255,
      })
    );
  }

  // B. 4-Tier Outward-Flaring Shikoro (Samurai Layered Lamellar Neck & Side Helmet Guard)
  for (let tier = 0; tier < 4; tier++) {
    const yTier = 1.622 - tier * 0.028;
    const rxTop = 0.108 + tier * 0.011;
    const rzTop = 0.118 + tier * 0.009;
    const rxBot = 0.118 + tier * 0.012;
    const rzBot = 0.126 + tier * 0.010;
    const wHead = tier < 2 ? 255 : tier === 2 ? 190 : 140;
    const wNeck = 255 - wHead;

    // Main Obsidian Lacquer Shikoro Lame sweeping around sides and back (leaving front -Z open for Menpo)
    bodyParts.push(
      createCurvedArcBandPart({
        radiusXTop: rxTop,
        radiusZTop: rzTop,
        radiusXBot: rxBot,
        radiusZBot: rzBot,
        height: 0.024,
        thickness: 0.011,
        angleStart: Math.PI * 0.28,
        angleEnd: Math.PI * 1.72,
        yCenter: yTier,
        zOffset: 0.032 + tier * 0.004,
        pitchX: 0.10 + tier * 0.03,
        segs: 20,
        uv: tier % 2 === 0 ? UV_SWATCH.OBSIDIAN : UV_SWATCH.CRIMSON,
        bone0: 1,
        weight0: wHead,
        bone1: 48,
        weight1: wNeck,
      }),
      // Crimson / Gold Lower Rim & Odoshi Trim on each Shikoro tier
      createCurvedArcBandPart({
        radiusXTop: rxBot,
        radiusZTop: rzBot,
        radiusXBot: rxBot + 0.003,
        radiusZBot: rzBot + 0.003,
        height: 0.006,
        thickness: 0.012,
        angleStart: Math.PI * 0.27,
        angleEnd: Math.PI * 1.73,
        yCenter: yTier - 0.011,
        zOffset: 0.032 + tier * 0.004,
        pitchX: 0.10 + tier * 0.03,
        segs: 20,
        uv: tier === 3 ? UV_SWATCH.GOLD : UV_SWATCH.CRIMSON,
        bone0: 1,
        weight0: wHead,
        bone1: 48,
        weight1: wNeck,
      })
    );
  }

  // C. Prominent Sweeping Curved Metallic Gold Kuwagata Horns & Central Oni Maedate Fore-Crest
  // Central Forehead Maedate Mount Shield (Obsidian + Crimson + Gold + Glowing Red Core)
  bodyParts.push(
    createBeveledBoxPart({
      w: 0.056,
      h: 0.044,
      d: 0.018,
      pos: [0, 1.682, -0.108],
      rot: [-0.22, 0, 0],
      uv: UV_SWATCH.CRIMSON,
      bone0: 1,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.042,
      h: 0.034,
      d: 0.020,
      pos: [0, 1.684, -0.112],
      rot: [-0.22, 0, Math.PI / 4],
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    }),
    // Central vertical sword-crest fin (Maedate) rising between the horns
    createSculptedKuwagataHornPart({
      points: [
        [0, 1.682, -0.116],
        [0, 1.725, -0.126],
        [0, 1.772, -0.122],
      ],
      radiusXBase: 0.012,
      radiusZBase: 0.005,
      radiusXTip: 0.0015,
      radiusZTip: 0.0015,
      segs: 10,
      radialSegs: 6,
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    })
  );
  // Glowing Red Maedate Forehead Gem
  emissiveParts.push(
    createBeveledBoxPart({
      w: 0.018,
      h: 0.024,
      d: 0.014,
      pos: [0, 1.684, -0.118],
      rot: [-0.22, 0, Math.PI / 4],
      uv: UV_SWATCH.CRIMSON,
      bone0: 1,
      weight0: 255,
    })
  );

  // Left & Right Sweeping Crescent Gold Kuwagata Horns + Secondary Inner Horn Prongs
  for (const side of [-1, 1]) {
    // Engineered Horn Base Collar Socket (Kuwa-dai) bolted to Kabuto brow
    bodyParts.push(
      createBeveledBoxPart({
        w: 0.026,
        h: 0.024,
        d: 0.022,
        pos: [side * 0.028, 1.680, -0.108],
        rot: [-0.18, side * 0.25, side * -0.35],
        uv: UV_SWATCH.OBSIDIAN,
        bone0: 1,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.028,
        h: 0.012,
        d: 0.024,
        pos: [side * 0.032, 1.684, -0.110],
        rot: [-0.18, side * 0.25, side * -0.35],
        uv: UV_SWATCH.GOLD,
        bone0: 1,
        weight0: 255,
      }),
      // Primary Wide-Swept Crescent Gold Kuwagata Horn
      createSculptedKuwagataHornPart({
        points: [
          [side * 0.028, 1.682, -0.110],
          [side * 0.092, 1.696, -0.114],
          [side * 0.142, 1.736, -0.106],
          [side * 0.148, 1.798, -0.098],
          [side * 0.118, 1.868, -0.092],
        ],
        radiusXBase: 0.018,
        radiusZBase: 0.0065,
        radiusXTip: 0.0018,
        radiusZTip: 0.0014,
        segs: 20,
        radialSegs: 8,
        uv: UV_SWATCH.GOLD,
        bone0: 1,
        weight0: 255,
      }),
      // Crimson Inner Edge Accent Along Lower Half of Primary Horn
      createSculptedKuwagataHornPart({
        points: [
          [side * 0.030, 1.678, -0.106],
          [side * 0.088, 1.690, -0.110],
          [side * 0.132, 1.726, -0.102],
        ],
        radiusXBase: 0.011,
        radiusZBase: 0.005,
        radiusXTip: 0.002,
        radiusZTip: 0.002,
        segs: 10,
        radialSegs: 6,
        uv: UV_SWATCH.CRIMSON,
        bone0: 1,
        weight0: 255,
      }),
      // Secondary Inner Upward Gold Oni Prong (Matches Panel 2's inner horn pair)
      createSculptedKuwagataHornPart({
        points: [
          [side * 0.024, 1.686, -0.112],
          [side * 0.056, 1.724, -0.118],
          [side * 0.052, 1.772, -0.114],
        ],
        radiusXBase: 0.011,
        radiusZBase: 0.0045,
        radiusXTip: 0.0015,
        radiusZTip: 0.0012,
        segs: 12,
        radialSegs: 6,
        uv: UV_SWATCH.GOLD,
        bone0: 1,
        weight0: 255,
      })
    );
  }

  // D. Fierce Demonic Oni Menpo Faceplate & Glowing Crimson Optical Visor (1: headGroup)
  // Upper Zygomatic Cheek & Nose Bridge Mask (Obsidian + Imperial Crimson)
  bodyParts.push(
    createCurvedArcBandPart({
      radiusXTop: 0.094,
      radiusZTop: 0.112,
      radiusXBot: 0.090,
      radiusZBot: 0.110,
      height: 0.034,
      thickness: 0.015,
      angleStart: -0.68,
      angleEnd: 0.68,
      yCenter: 1.602,
      zOffset: 0.006,
      pitchX: 0.06,
      segs: 16,
      uv: UV_SWATCH.OBSIDIAN,
      bone0: 1,
      weight0: 255,
    }),
    // Sculpted Crimson Oni Nose Bridge & Cheek Snarl Guard
    createBeveledBoxPart({
      w: 0.028,
      h: 0.044,
      d: 0.024,
      pos: [0, 1.612, -0.106],
      rot: [-0.18, 0, 0],
      uv: UV_SWATCH.CRIMSON,
      bone0: 1,
      weight0: 255,
    }),
    // Lower Mandible / Jaw Guard (Menpo Chin) in Obsidian & Crimson with Gold Rim
    createCurvedArcBandPart({
      radiusXTop: 0.088,
      radiusZTop: 0.108,
      radiusXBot: 0.074,
      radiusZBot: 0.096,
      height: 0.036,
      thickness: 0.016,
      angleStart: -0.64,
      angleEnd: 0.64,
      yCenter: 1.564,
      zOffset: 0.008,
      pitchX: 0.12,
      segs: 16,
      uv: UV_SWATCH.OBSIDIAN,
      bone0: 1,
      weight0: 255,
    }),
    createCurvedArcBandPart({
      radiusXTop: 0.084,
      radiusZTop: 0.106,
      radiusXBot: 0.076,
      radiusZBot: 0.098,
      height: 0.012,
      thickness: 0.017,
      angleStart: -0.54,
      angleEnd: 0.54,
      yCenter: 1.552,
      zOffset: 0.008,
      pitchX: 0.12,
      segs: 14,
      uv: UV_SWATCH.CRIMSON,
      bone0: 1,
      weight0: 255,
    }),
    createCurvedArcBandPart({
      radiusXTop: 0.076,
      radiusZTop: 0.098,
      radiusXBot: 0.074,
      radiusZBot: 0.096,
      height: 0.006,
      thickness: 0.015,
      angleStart: -0.48,
      angleEnd: 0.48,
      yCenter: 1.544,
      zOffset: 0.008,
      pitchX: 0.12,
      segs: 14,
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    })
  );

  // Sculpted Metallic Gold Oni Fangs & Cheek Tusks on the Menpo Mask
  for (const side of [-1, 1]) {
    bodyParts.push(
      // Upper Canine Gold Oni Fang
      createSculptedKuwagataHornPart({
        points: [
          [side * 0.038, 1.590, -0.102],
          [side * 0.042, 1.572, -0.112],
        ],
        radiusXBase: 0.0065,
        radiusZBase: 0.0055,
        radiusXTip: 0.0012,
        radiusZTip: 0.0012,
        segs: 6,
        radialSegs: 6,
        uv: UV_SWATCH.GOLD,
        bone0: 1,
        weight0: 255,
      }),
      // Lower Jaw Upturned Gold Oni Tusk
      createSculptedKuwagataHornPart({
        points: [
          [side * 0.026, 1.558, -0.100],
          [side * 0.030, 1.578, -0.112],
        ],
        radiusXBase: 0.006,
        radiusZBase: 0.005,
        radiusXTip: 0.0012,
        radiusZTip: 0.0012,
        segs: 6,
        radialSegs: 6,
        uv: UV_SWATCH.GOLD,
        bone0: 1,
        weight0: 255,
      }),
      // Crimson Cheek Ridge Armor Fin
      createBeveledBoxPart({
        w: 0.018,
        h: 0.028,
        d: 0.046,
        pos: [side * 0.074, 1.588, -0.072],
        rot: [0.16, side * -0.48, side * -0.18],
        uv: UV_SWATCH.CRIMSON,
        bone0: 1,
        weight0: 255,
      })
    );

    // Narrow, Intimidating V-Slanted Glowing Red Cyber-Oni Optical Visor Eyes
    emissiveParts.push(
      createBeveledBoxPart({
        w: 0.042,
        h: 0.010,
        d: 0.012,
        pos: [side * 0.036, 1.632, -0.090],
        rot: [0.12, side * -0.34, side * -0.30],
        uv: UV_SWATCH.CRIMSON,
        bone0: 1,
        weight0: 255,
      }),
      // Glowing Red Demonic Menpo Grimace Vents
      createBeveledBoxPart({
        w: 0.028,
        h: 0.005,
        d: 0.010,
        pos: [side * 0.024, 1.578, -0.094],
        rot: [0.08, side * -0.28, side * -0.18],
        uv: UV_SWATCH.CRIMSON,
        bone0: 1,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.024,
        h: 0.005,
        d: 0.010,
        pos: [side * 0.052, 1.596, -0.084],
        rot: [0.12, side * -0.45, side * 0.22],
        uv: UV_SWATCH.CRIMSON,
        bone0: 1,
        weight0: 255,
      })
    );
  }

  // =========================================================================
  // 2. SAMURAI NODOWA THROAT GUARD & LAYERED COLLAR (48: neckBone, 47: spine2Bone)
  // =========================================================================
  bodyParts.push(
    createCurvedArcBandPart({
      radiusXTop: 0.084,
      radiusZTop: 0.086,
      radiusXBot: 0.098,
      radiusZBot: 0.100,
      height: 0.038,
      thickness: 0.022,
      angleStart: -Math.PI * 0.85,
      angleEnd: Math.PI * 0.85,
      yCenter: 1.500,
      zOffset: 0.024,
      pitchX: 0.08,
      segs: 16,
      uv: UV_SWATCH.OBSIDIAN,
      bone0: 48,
      weight0: 165,
      bone1: 47,
      weight1: 90,
    }),
    // Front Nodowa Samurai Gorget Ring in Imperial Crimson & Gold
    createCurvedArcBandPart({
      radiusXTop: 0.096,
      radiusZTop: 0.098,
      radiusXBot: 0.112,
      radiusZBot: 0.114,
      height: 0.026,
      thickness: 0.020,
      angleStart: -0.78,
      angleEnd: 0.78,
      yCenter: 1.472,
      zOffset: 0.020,
      pitchX: 0.12,
      segs: 16,
      uv: UV_SWATCH.CRIMSON,
      bone0: 47,
      weight0: 210,
      bone1: 48,
      weight1: 45,
    }),
    createCurvedArcBandPart({
      radiusXTop: 0.110,
      radiusZTop: 0.112,
      radiusXBot: 0.114,
      radiusZBot: 0.116,
      height: 0.008,
      thickness: 0.016,
      angleStart: -0.74,
      angleEnd: 0.74,
      yCenter: 1.458,
      zOffset: 0.020,
      pitchX: 0.12,
      segs: 16,
      uv: UV_SWATCH.GOLD,
      bone0: 47,
      weight0: 255,
    })
  );

  // =========================================================================
  // 3. 4-TIER LAYERED SAMURAI O-SODE SHOULDER ARMOR
  //    (Positioned over outer deltoids |x|=0.25..0.31, weighted to clavicle & spine2 so they stay upright in rifle-ready pose)
  // =========================================================================
  for (const [side, clavBone] of [
    [-1, 49],
    [1, 50],
  ]) {
    // Top Kanmuri-no-ita Shoulder Ridge Cap in Imperial Crimson & Brushed Gold
    bodyParts.push(
      createCurvedArcBandPart({
        radiusXTop: 0.058,
        radiusZTop: 0.104,
        radiusXBot: 0.064,
        radiusZBot: 0.110,
        height: 0.022,
        thickness: 0.016,
        angleStart: side < 0 ? -Math.PI * 0.78 : Math.PI * 0.22,
        angleEnd: side < 0 ? -Math.PI * 0.22 : Math.PI * 0.78,
        yCenter: 1.438,
        xOffset: side * 0.198,
        zOffset: 0.012,
        rollZ: side * -0.22,
        segs: 14,
        uv: UV_SWATCH.CRIMSON,
        bone0: clavBone,
        weight0: 215,
        bone1: 47,
        weight1: 40,
      }),
      createCurvedArcBandPart({
        radiusX: 0.062,
        radiusZ: 0.108,
        height: 0.008,
        thickness: 0.018,
        angleStart: side < 0 ? -Math.PI * 0.76 : Math.PI * 0.24,
        angleEnd: side < 0 ? -Math.PI * 0.24 : Math.PI * 0.76,
        yCenter: 1.448,
        xOffset: side * 0.196,
        zOffset: 0.012,
        rollZ: side * -0.22,
        segs: 14,
        uv: UV_SWATCH.GOLD,
        bone0: clavBone,
        weight0: 215,
        bone1: 47,
        weight1: 40,
      })
    );

    // 4 Overlapping O-Sode Lamellar Shoulder Plates flaring outward over the outer deltoid
    for (let tier = 0; tier < 4; tier++) {
      const yPlate = 1.412 - tier * 0.032;
      const rx = 0.068 + tier * 0.005;
      const rz = 0.110 + tier * 0.004;
      const xOff = side * (0.208 + tier * 0.008);

      bodyParts.push(
        createCurvedArcBandPart({
          radiusXTop: rx - 0.003,
          radiusZTop: rz - 0.003,
          radiusXBot: rx + 0.003,
          radiusZBot: rz + 0.003,
          height: 0.028,
          thickness: 0.015,
          angleStart: side < 0 ? -Math.PI * 0.78 : Math.PI * 0.22,
          angleEnd: side < 0 ? -Math.PI * 0.22 : Math.PI * 0.78,
          yCenter: yPlate,
          xOffset: xOff,
          zOffset: 0.012,
          rollZ: side * -0.22,
          segs: 14,
          uv: tier % 2 === 0 ? UV_SWATCH.OBSIDIAN : UV_SWATCH.CRIMSON,
          bone0: clavBone,
          weight0: 210,
          bone1: 47,
          weight1: 45,
        }),
        // Crimson / Gold Lower Trim Rail on each O-Sode tier
        createCurvedArcBandPart({
          radiusX: rx + 0.004,
          radiusZ: rz + 0.004,
          height: 0.007,
          thickness: 0.016,
          angleStart: side < 0 ? -Math.PI * 0.76 : Math.PI * 0.24,
          angleEnd: side < 0 ? -Math.PI * 0.24 : Math.PI * 0.76,
          yCenter: yPlate - 0.012,
          xOffset: xOff,
          zOffset: 0.012,
          rollZ: side * -0.22,
          segs: 14,
          uv: tier === 0 || tier === 3 ? UV_SWATCH.GOLD : UV_SWATCH.CRIMSON,
          bone0: clavBone,
          weight0: 210,
          bone1: 47,
          weight1: 45,
        })
      );
    }

    // Glowing Crimson Cyber-Shogun Energy Slit on the front-outer O-Sode shield
    emissiveParts.push(
      createBeveledBoxPart({
        w: 0.010,
        h: 0.010,
        d: 0.056,
        pos: [side * 0.278, 1.384, -0.024],
        rot: [0, side * 0.35, side * -0.22],
        uv: UV_SWATCH.CRIMSON,
        bone0: clavBone,
        weight0: 210,
        bone1: 47,
        weight1: 45,
      })
    );
  }

  // =========================================================================
  // 4. CYBER-SAMURAI DO CHEST CUIRASS, CENTRAL CRIMSON ONI INSIGNIA,
  //    DIAGONAL SASH & LAMELLAR ABDOMINAL PLATES (47: spine2Bone, 46: spine1Bone, 45: spineBone)
  // =========================================================================
  // Sculpted Upper Pectoral Samurai Cuirass Plates (Left & Right) in Obsidian & Crimson with Gold Fasteners
  for (const side of [-1, 1]) {
    bodyParts.push(
      createBeveledBoxPart({
        w: 0.096,
        h: 0.112,
        d: 0.022,
        pos: [side * 0.068, 1.352, -0.124],
        rot: [-0.12, side * -0.22, side * 0.06],
        uv: UV_SWATCH.OBSIDIAN,
        bone0: 47,
        weight0: 255,
      }),
      // Imperial Crimson Upper & Outer Pectoral Border Trim
      createBeveledBoxPart({
        w: 0.098,
        h: 0.016,
        d: 0.024,
        pos: [side * 0.068, 1.402, -0.120],
        rot: [-0.18, side * -0.22, side * 0.12],
        uv: UV_SWATCH.CRIMSON,
        bone0: 47,
        weight0: 255,
      }),
      // Gold Gyoyo (Samurai Shoulder-Cord Clasp Plate) on Upper Chest
      createBeveledBoxPart({
        w: 0.036,
        h: 0.044,
        d: 0.016,
        pos: [side * 0.094, 1.412, -0.114],
        rot: [-0.26, side * -0.16, side * 0.08],
        uv: UV_SWATCH.CRIMSON,
        bone0: 47,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.028,
        h: 0.016,
        d: 0.018,
        pos: [side * 0.094, 1.412, -0.116],
        rot: [-0.26, side * -0.16, side * 0.08],
        uv: UV_SWATCH.GOLD,
        bone0: 47,
        weight0: 255,
      })
    );
  }

  // Central Illuminated Crimson Oni Chest Insignia (Gold Outer Frame + Obsidian Shield + Glowing Red Core)
  bodyParts.push(
    createBeveledBoxPart({
      w: 0.068,
      h: 0.068,
      d: 0.018,
      pos: [0, 1.346, -0.138],
      rot: [-0.08, 0, Math.PI / 4],
      uv: UV_SWATCH.GOLD,
      bone0: 47,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.052,
      h: 0.052,
      d: 0.020,
      pos: [0, 1.346, -0.141],
      rot: [-0.08, 0, Math.PI / 4],
      uv: UV_SWATCH.OBSIDIAN,
      bone0: 47,
      weight0: 255,
    })
  );
  emissiveParts.push(
    createBeveledBoxPart({
      w: 0.036,
      h: 0.036,
      d: 0.022,
      pos: [0, 1.346, -0.144],
      rot: [-0.08, 0, Math.PI / 4],
      uv: UV_SWATCH.CRIMSON,
      bone0: 47,
      weight0: 255,
    })
  );

  // Samurai Watagami Shoulder-to-Cuirass Suspension Straps & Gold Agemaki Toggles flanking the Chest Insignia
  const watagamiPlacements = [
    [-0.086, 1.430, -0.112, -0.22, 0.10, 47, 49],
    [0.086, 1.430, -0.112, -0.22, -0.10, 47, 50],
    [-0.078, 1.312, -0.132, -0.06, 0.18, 47, 46],
    [0.078, 1.312, -0.132, -0.06, -0.18, 47, 46],
    [0.0, 1.276, -0.136, -0.04, 0.0, 46, 47],
  ];
  for (const [wx, wy, wz, rx, rz, b0, b1] of watagamiPlacements) {
    bodyParts.push(
      createBeveledBoxPart({
        w: 0.028,
        h: 0.048,
        d: 0.014,
        pos: [wx, wy, wz],
        rot: [rx, 0, rz],
        uv: UV_SWATCH.CRIMSON_CORD,
        bone0: b0,
        weight0: 205,
        bone1: b1,
        weight1: 50,
      }),
      createBeveledBoxPart({
        w: 0.032,
        h: 0.010,
        d: 0.016,
        pos: [wx, wy, wz - 0.002],
        rot: [rx, 0, rz],
        uv: UV_SWATCH.GOLD,
        bone0: b0,
        weight0: 205,
        bone1: b1,
        weight1: 50,
      })
    );
  }

  // 3 Overlapping Horizontal Okegawa-Do Abdominal Lamellar Bands (y = 1.245, 1.185, 1.125)
  for (let tier = 0; tier < 3; tier++) {
    const yDo = 1.245 - tier * 0.058;
    const rx = 0.150 - tier * 0.005;
    const rz = 0.122 - tier * 0.004;
    const b0 = tier === 0 ? 47 : tier === 1 ? 46 : 45;
    const b1 = tier === 0 ? 46 : tier === 1 ? 45 : 44;

    bodyParts.push(
      createCurvedArcBandPart({
        radiusXTop: rx + 0.003,
        radiusZTop: rz + 0.003,
        radiusXBot: rx - 0.003,
        radiusZBot: rz - 0.003,
        height: 0.048,
        thickness: 0.016,
        angleStart: -Math.PI * 0.78,
        angleEnd: Math.PI * 0.78,
        yCenter: yDo,
        zOffset: -0.016,
        segs: 18,
        uv: tier % 2 === 0 ? UV_SWATCH.OBSIDIAN : UV_SWATCH.CRIMSON,
        bone0: b0,
        weight0: 190,
        bone1: b1,
        weight1: 65,
      }),
      createCurvedArcBandPart({
        radiusX: rx + 0.002,
        radiusZ: rz + 0.002,
        height: 0.008,
        thickness: 0.017,
        angleStart: -Math.PI * 0.75,
        angleEnd: Math.PI * 0.75,
        yCenter: yDo - 0.021,
        zOffset: -0.016,
        segs: 18,
        uv: tier === 1 ? UV_SWATCH.GOLD : UV_SWATCH.CRIMSON,
        bone0: b0,
        weight0: 190,
        bone1: b1,
        weight1: 65,
      })
    );
  }

  // Ornate Samurai Obi Waist Belt & Gold Oni Buckle (44: hipsBone)
  bodyParts.push(
    createCurvedArcBandPart({
      radiusX: 0.156,
      radiusZ: 0.132,
      height: 0.044,
      thickness: 0.018,
      angleStart: -Math.PI * 0.85,
      angleEnd: Math.PI * 0.85,
      yCenter: 1.042,
      zOffset: -0.018,
      segs: 20,
      uv: UV_SWATCH.CRIMSON_CORD,
      bone0: 44,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.068,
      h: 0.046,
      d: 0.022,
      pos: [0, 1.042, -0.158],
      rot: [0.04, 0, 0],
      uv: UV_SWATCH.GOLD,
      bone0: 44,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.044,
      h: 0.028,
      d: 0.024,
      pos: [0, 1.042, -0.160],
      rot: [0.04, 0, 0],
      uv: UV_SWATCH.CRIMSON,
      bone0: 44,
      weight0: 255,
    })
  );

  // =========================================================================
  // 5. 4-PANEL × 5-ROW LAMELLAR KUSAZURI WAIST & UPPER-THIGH TASSETS
  //    (Smoothly weighted from 44: hipsBone to 2: leftLeg / 5: rightLeg)
  // =========================================================================
  const kusazuriConfigs = [
    // Front-Left & Front-Right Lamellar Tassets (Directly visible in Front & 3/4 views)
    { side: -1, legBone: 2, aStart: -0.62, aEnd: -0.08, rxBase: 0.152, rzBase: 0.136 },
    { side: 1,  legBone: 5, aStart: 0.08,  aEnd: 0.62,  rxBase: 0.152, rzBase: 0.136 },
    // Outer-Left & Outer-Right Flank Lamellar Tassets
    { side: -1, legBone: 2, aStart: -1.48, aEnd: -0.72, rxBase: 0.162, rzBase: 0.138 },
    { side: 1,  legBone: 5, aStart: 0.72,  aEnd: 1.48,  rxBase: 0.162, rzBase: 0.138 },
  ];

  for (const kc of kusazuriConfigs) {
    for (let row = 0; row < 5; row++) {
      const tRow = row / 4; // 0 (top at y=0.996) .. 1 (bottom at y=0.796)
      const yRow = 0.996 - row * 0.048;
      const rx = kc.rxBase + row * 0.006;
      const rz = kc.rzBase + row * 0.005;
      // Smoothly transition skin weight from hipsBone (44) at top to legBone (2 or 5) at bottom
      const wHip = Math.round(255 * Math.pow(1 - tRow, 1.35));
      const wLeg = 255 - wHip;

      // Main Obsidian / Imperial Crimson Kozane Lamellar Row
      bodyParts.push(
        createCurvedArcBandPart({
          radiusXTop: rx - 0.003,
          radiusZTop: rz - 0.003,
          radiusXBot: rx + 0.003,
          radiusZBot: rz + 0.003,
          height: 0.040,
          thickness: 0.013,
          angleStart: kc.aStart,
          angleEnd: kc.aEnd,
          yCenter: yRow,
          zOffset: -0.014,
          segs: 8,
          uv: row % 2 === 0 ? UV_SWATCH.OBSIDIAN : UV_SWATCH.CRIMSON,
          bone0: kc.legBone,
          weight0: wLeg,
          bone1: 44,
          weight1: wHip,
        }),
        // Horizontal Crimson / Gold Odoshi Lacing & Trim Band on each Kusazuri row
        createCurvedArcBandPart({
          radiusX: rx + 0.004,
          radiusZ: rz + 0.004,
          height: 0.009,
          thickness: 0.015,
          angleStart: kc.aStart,
          angleEnd: kc.aEnd,
          yCenter: yRow - 0.016,
          zOffset: -0.014,
          segs: 8,
          uv: row === 4 ? UV_SWATCH.GOLD : UV_SWATCH.CRIMSON_CORD,
          bone0: kc.legBone,
          weight0: wLeg,
          bone1: 44,
          weight1: wHip,
        })
      );

      // Vertical Gold / Crimson Kozane Scale Divider Ribs (creates the individual lamellar block grid seen in Panel 2!)
      const colsInPanel = 4;
      for (let c = 0; c <= colsInPanel; c++) {
        const ang = kc.aStart + (kc.aEnd - kc.aStart) * (c / colsInPanel);
        const vx = Math.sin(ang) * (rx + 0.006);
        const vz = -Math.cos(ang) * (rz + 0.006) - 0.014;
        bodyParts.push(
          createBeveledBoxPart({
            w: 0.007,
            h: 0.042,
            d: 0.008,
            pos: [vx, yRow, vz],
            rot: [0, -ang, 0],
            uv: c === 0 || c === colsInPanel ? UV_SWATCH.GOLD : UV_SWATCH.CRIMSON_CORD,
            bone0: kc.legBone,
            weight0: wLeg,
            bone1: 44,
            weight1: wHip,
          })
        );
      }
    }
  }

  // =========================================================================
  // 6. KOTE FOREARM BRACERS, HAIDATE THIGH BANDS, ONI TATEAGE KNEE SHIELDS,
  //    SUNEATE SHIN GREAVES & KOGAKE BOOTS
  // =========================================================================
  // A. Segmented Samurai Oda-Gote Forearm Bracers & Tekko Dorsal Gauntlets (9: leftForearm, 27: rightForearm, 10: leftWrist, 28: rightWrist)
  for (const [side, forearmBone, wristBone] of [
    [-1, 9, 10],
    [1, 27, 28],
  ]) {
    const armX = side * 0.1918;
    const armZ = 0.0275;
    for (let ring = 0; ring < 4; ring++) {
      const yKote = 1.142 - ring * 0.056;
      const rKote = 0.046 - ring * 0.0028;
      bodyParts.push(
        createCurvedArcBandPart({
          radiusX: rKote,
          radiusZ: rKote,
          height: 0.044,
          thickness: 0.010,
          angleStart: -Math.PI * 0.92,
          angleEnd: Math.PI * 0.92,
          yCenter: yKote,
          xOffset: armX,
          zOffset: armZ,
          segs: 14,
          uv: ring % 2 === 0 ? UV_SWATCH.OBSIDIAN : UV_SWATCH.CRIMSON,
          bone0: forearmBone,
          weight0: 255,
        }),
        createCurvedArcBandPart({
          radiusX: rKote + 0.002,
          radiusZ: rKote + 0.002,
          height: 0.009,
          thickness: 0.011,
          angleStart: -Math.PI * 0.92,
          angleEnd: Math.PI * 0.92,
          yCenter: yKote - 0.019,
          xOffset: armX,
          zOffset: armZ,
          segs: 14,
          uv: UV_SWATCH.GOLD,
          bone0: forearmBone,
          weight0: 255,
        })
      );
    }
    // Outer Forearm Samurai Splint Guard + Gold Bushido Crest Rib + Tekko Hand Armor
    bodyParts.push(
      createBeveledBoxPart({
        w: 0.016,
        h: 0.185,
        d: 0.046,
        pos: [armX + side * 0.039, 1.055, armZ - 0.004],
        rot: [0, 0, side * -0.05],
        uv: UV_SWATCH.CRIMSON,
        bone0: forearmBone,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.018,
        h: 0.155,
        d: 0.014,
        pos: [armX + side * 0.041, 1.055, armZ - 0.004],
        rot: [0, 0, side * -0.05],
        uv: UV_SWATCH.GOLD,
        bone0: forearmBone,
        weight0: 255,
      }),
      // Tapered Wrist Odoshi Cuff Collar
      createCurvedArcBandPart({
        radiusX: 0.036,
        radiusZ: 0.034,
        height: 0.026,
        thickness: 0.008,
        angleStart: -Math.PI * 0.95,
        angleEnd: Math.PI * 0.95,
        yCenter: 0.920,
        xOffset: armX,
        zOffset: armZ - 0.004,
        segs: 14,
        uv: UV_SWATCH.GOLD,
        bone0: forearmBone,
        weight0: 190,
        bone1: wristBone,
        weight1: 65,
      }),
      // Tekko Dorsal Samurai Hand Armor Plate + Gold Knuckle Ridge
      createBeveledBoxPart({
        w: 0.024,
        h: 0.064,
        d: 0.058,
        pos: [side * 0.198, 0.868, 0.018],
        rot: [0, 0, side * -0.06],
        uv: UV_SWATCH.CRIMSON,
        bone0: wristBone,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.026,
        h: 0.018,
        d: 0.062,
        pos: [side * 0.200, 0.836, 0.018],
        rot: [0, 0, side * -0.06],
        uv: UV_SWATCH.GOLD,
        bone0: wristBone,
        weight0: 255,
      })
    );
  }

  // B. Haidate Thigh Straps, Tateage Oni Knee Shields & Multi-Splint Suneate Shin Greaves
  for (const [side, legBone, lowerLegBone, footBone] of [
    [-1, 2, 3, 4],
    [1, 5, 6, 7],
  ]) {
    const legX = side * 0.098;

    // Lower Haidate Crimson & Gold Thigh Bands below the Kusazuri Tassets
    for (const [strapY, rx, rz, swatch] of [
      [0.742, 0.088, 0.095, UV_SWATCH.CRIMSON],
      [0.728, 0.089, 0.096, UV_SWATCH.GOLD],
      [0.658, 0.080, 0.086, UV_SWATCH.CRIMSON_CORD],
    ]) {
      bodyParts.push(
        createCurvedArcBandPart({
          radiusX: rx,
          radiusZ: rz,
          height: 0.016,
          thickness: 0.009,
          angleStart: -Math.PI * 0.85,
          angleEnd: Math.PI * 0.85,
          yCenter: strapY,
          xOffset: legX,
          zOffset: -0.004,
          segs: 14,
          uv: swatch,
          bone0: legBone,
          weight0: 255,
        })
      );
    }

    // Sculpted Tateage Samurai Oni Knee Guard (lowerLegBone: 3 or 6)
    bodyParts.push(
      createCurvedArcBandPart({
        radiusXTop: 0.068,
        radiusZTop: 0.078,
        radiusXBot: 0.076,
        radiusZBot: 0.086,
        height: 0.092,
        thickness: 0.016,
        angleStart: -0.78,
        angleEnd: 0.78,
        yCenter: 0.562,
        xOffset: legX,
        zOffset: -0.012,
        segs: 12,
        uv: UV_SWATCH.OBSIDIAN,
        bone0: lowerLegBone,
        weight0: 255,
      }),
      // Imperial Crimson Knee Shield Faceplate + Upturned Gold Oni Crest
      createCurvedArcBandPart({
        radiusX: 0.076,
        radiusZ: 0.086,
        height: 0.036,
        thickness: 0.016,
        angleStart: -0.62,
        angleEnd: 0.62,
        yCenter: 0.576,
        xOffset: legX,
        zOffset: -0.014,
        segs: 10,
        uv: UV_SWATCH.CRIMSON,
        bone0: lowerLegBone,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.034,
        h: 0.038,
        d: 0.018,
        pos: [legX, 0.588, -0.098],
        rot: [-0.24, 0, Math.PI / 4],
        uv: UV_SWATCH.GOLD,
        bone0: lowerLegBone,
        weight0: 255,
      })
    );
    emissiveParts.push(
      createBeveledBoxPart({
        w: 0.018,
        h: 0.020,
        d: 0.018,
        pos: [legX, 0.588, -0.102],
        rot: [-0.24, 0, Math.PI / 4],
        uv: UV_SWATCH.CRIMSON,
        bone0: lowerLegBone,
        weight0: 255,
      })
    );

    // Suneate Multi-Splint Samurai Shin Greave (y = 0.24 .. 0.50)
    bodyParts.push(
      createCurvedArcBandPart({
        radiusXTop: 0.072,
        radiusZTop: 0.080,
        radiusXBot: 0.058,
        radiusZBot: 0.068,
        height: 0.235,
        thickness: 0.014,
        angleStart: -0.82,
        angleEnd: 0.82,
        yCenter: 0.375,
        xOffset: legX,
        zOffset: -0.010,
        segs: 14,
        uv: UV_SWATCH.OBSIDIAN,
        bone0: lowerLegBone,
        weight0: 255,
      }),
      // Central Brushed Gold Suneate Shin Crest Ridge
      createBeveledBoxPart({
        w: 0.014,
        h: 0.228,
        d: 0.018,
        pos: [legX, 0.375, -0.084],
        rot: [0.05, 0, 0],
        uv: UV_SWATCH.GOLD,
        bone0: lowerLegBone,
        weight0: 255,
      })
    );

    // 3 Horizontal Imperial Crimson & Gold Suneate Shin Straps (y = 0.455, 0.365, 0.275)
    for (const [sY, sR, sSwatch] of [
      [0.455, 0.072, UV_SWATCH.CRIMSON],
      [0.365, 0.066, UV_SWATCH.GOLD],
      [0.275, 0.060, UV_SWATCH.CRIMSON],
    ]) {
      bodyParts.push(
        createCurvedArcBandPart({
          radiusX: sR,
          radiusZ: sR + 0.008,
          height: 0.018,
          thickness: 0.012,
          angleStart: -Math.PI * 0.88,
          angleEnd: Math.PI * 0.88,
          yCenter: sY,
          xOffset: legX,
          zOffset: -0.006,
          segs: 14,
          uv: sSwatch,
          bone0: lowerLegBone,
          weight0: 255,
        })
      );
    }

    // Armored Kogake Samurai Combat Boot Instep & Ankle Guard (footBone: 4 or 7)
    bodyParts.push(
      createBeveledBoxPart({
        w: 0.078,
        h: 0.028,
        d: 0.115,
        pos: [legX, 0.088, -0.068],
        rot: [0.36, 0, 0],
        uv: UV_SWATCH.CRIMSON,
        bone0: footBone,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.042,
        h: 0.022,
        d: 0.095,
        pos: [legX, 0.092, -0.072],
        rot: [0.36, 0, 0],
        uv: UV_SWATCH.GOLD,
        bone0: footBone,
        weight0: 255,
      })
    );
  }

  // =========================================================================
  // 7. CYBER-KATANA IN SCABBARD (SAYA) AT WAIST + BACK COMPANION WAKIZASHI
  // =========================================================================
  // Primary Cyber-Katana Slung Through the Obi Waist Sash:
  // - Tsuka (Hilt) with Crimson & Gold Diamond Wrap projects at front-right waist (+X = +0.055, y = 1.055, z = -0.158)
  //   right beneath the rifle receiver (matches Panel 2 reference without intersecting rifle or hands!)
  // - Curved Saya (Scabbard) sweeps across the left waist (-X = -0.165) and down behind the left hip (z = +0.26)
  bodyParts.push(
    // Curved Lacquered Saya (Scabbard) in Imperial Crimson & Obsidian
    createSculptedKuwagataHornPart({
      points: [
        [-0.025, 1.005, -0.145],
        [-0.125, 0.945, -0.095],
        [-0.188, 0.845, 0.015],
        [-0.212, 0.725, 0.145],
        [-0.220, 0.605, 0.265],
      ],
      radiusXBase: 0.022,
      radiusZBase: 0.011,
      radiusXTip: 0.016,
      radiusZTip: 0.009,
      segs: 18,
      radialSegs: 8,
      uv: UV_SWATCH.CRIMSON,
      bone0: 44,
      weight0: 255,
    }),
    // Gold Scabbard Throat Collar (Koiguchi) & Kurikata Cord Cleat
    createSculptedKuwagataHornPart({
      points: [
        [-0.008, 1.016, -0.152],
        [-0.038, 0.996, -0.138],
      ],
      radiusXBase: 0.025,
      radiusZBase: 0.014,
      radiusXTip: 0.024,
      radiusZTip: 0.013,
      segs: 6,
      radialSegs: 8,
      uv: UV_SWATCH.GOLD,
      bone0: 44,
      weight0: 255,
    }),
    // Gold Scabbard Tip Chape (Kojiri)
    createSculptedKuwagataHornPart({
      points: [
        [-0.216, 0.630, 0.240],
        [-0.224, 0.585, 0.285],
      ],
      radiusXBase: 0.018,
      radiusZBase: 0.010,
      radiusXTip: 0.012,
      radiusZTip: 0.007,
      segs: 6,
      radialSegs: 8,
      uv: UV_SWATCH.GOLD,
      bone0: 44,
      weight0: 255,
    }),
    // Ornate Circular/Octagonal Brushed Gold Tsuba (Handguard)
    createBeveledBoxPart({
      w: 0.068,
      h: 0.068,
      d: 0.010,
      pos: [-0.005, 1.018, -0.154],
      rot: [0.35, -0.52, 0.62],
      uv: UV_SWATCH.GOLD,
      bone0: 44,
      weight0: 255,
    }),
    // Katana Tsuka (Handle Core) angling up toward front-right waist (+X)
    createSculptedKuwagataHornPart({
      points: [
        [-0.002, 1.020, -0.155],
        [0.052, 1.056, -0.168],
        [0.106, 1.092, -0.175],
      ],
      radiusXBase: 0.018,
      radiusZBase: 0.011,
      radiusXTip: 0.017,
      radiusZTip: 0.010,
      segs: 10,
      radialSegs: 8,
      uv: UV_SWATCH.OBSIDIAN,
      bone0: 44,
      weight0: 255,
    }),
    // 6 Alternating Crimson & Gold Diamond Tsuka-Ito Handle Wrap Rings + Gold Kashira Pommel
    ...[0.15, 0.30, 0.45, 0.60, 0.75, 0.90, 1.0].map((tWrap, idx) => {
      const wx = -0.002 + tWrap * 0.108;
      const wy = 1.020 + tWrap * 0.072;
      const wz = -0.155 - tWrap * 0.020;
      return createBeveledBoxPart({
        w: 0.014,
        h: 0.038,
        d: 0.026,
        pos: [wx, wy, wz],
        rot: [0.22, -0.25, -0.92],
        uv: idx === 6 || idx % 2 === 0 ? UV_SWATCH.GOLD : UV_SWATCH.CRIMSON_CORD,
        bone0: 44,
        weight0: 255,
      });
    })
  );

  // =========================================================================
  // 8. FLOWING SAMURAI JINBAORI BATTLE CLOAK WITH 黒鬼 KANJI UV MAP
  // =========================================================================
  bodyParts.push(createSamuraiJinbaoriCapePart());

  return { bodyParts, emissiveParts };
}

function bakeKuroOniBodyPrimitive(prim, extraParts = []) {
  const rawPos = getAccessor(prim.attributes.POSITION);
  const rawNrm = getAccessor(prim.attributes.NORMAL);
  const rawUv = getAccessor(prim.attributes.TEXCOORD_0);
  const rawJoints = getAccessor(prim.attributes.JOINTS_0);
  const rawWeights = getAccessor(prim.attributes.WEIGHTS_0);
  const rawIndices = getAccessor(prim.indices);

  const baseVCount = rawPos.length / 3;
  let extraVCount = 0;
  let extraICount = 0;
  for (const ep of extraParts) {
    extraVCount += ep.pos.length / 3;
    extraICount += ep.idx.length;
  }

  const vCount = baseVCount + extraVCount;
  const bakedPos = new Float32Array(vCount * 3);
  const bakedNrm = new Float32Array(vCount * 3);
  const bakedUv = new Float32Array(vCount * 2);
  const bakedJoints = new Uint8Array(vCount * 4);
  const bakedWeights = new Uint8Array(vCount * 4);
  const indices16 = new Uint16Array(rawIndices.length + extraICount);

  const vIn = new THREE.Vector3();
  const nIn = new THREE.Vector3();
  const vAcc = new THREE.Vector3();
  const nAcc = new THREE.Vector3();
  const vTmp = new THREE.Vector3();
  const nTmp = new THREE.Vector3();

  for (let i = 0; i < baseVCount; i++) {
    vIn.set(rawPos[i * 3], rawPos[i * 3 + 1], rawPos[i * 3 + 2]);
    nIn.set(rawNrm[i * 3], rawNrm[i * 3 + 1], rawNrm[i * 3 + 2]);
    vAcc.set(0, 0, 0);
    nAcc.set(0, 0, 0);

    const mappedMap = new Map();
    let isHeadVert = false;
    let isThighVert = false;
    let isForearmVert = false;

    for (let k = 0; k < 4; k++) {
      const j = rawJoints[i * 4 + k];
      const w = rawWeights[i * 4 + k];
      if (w > 1e-5) {
        if (j === 5 && w > 0.35) isHeadVert = true;
        if ((j === 41 || j === 45) && w > 0.35) isThighVert = true;
        if ((j === 8 || j === 25) && w > 0.25) isForearmVert = true;

        vTmp.copy(vIn).applyMatrix4(skinMatrices[j]);
        vAcc.addScaledVector(vTmp, w);

        nTmp.copy(nIn).applyMatrix3(normalMatrices[j]);
        nAcc.addScaledVector(nTmp, w);

        if (j === 6) {
          mappedMap.set(49, (mappedMap.get(49) || 0) + w * 0.60);
          mappedMap.set(8, (mappedMap.get(8) || 0) + w * 0.40);
        } else if (j === 23) {
          mappedMap.set(50, (mappedMap.get(50) || 0) + w * 0.60);
          mappedMap.set(26, (mappedMap.get(26) || 0) + w * 0.40);
        } else {
          const targetBone = MIXAMO_TO_RIG_BONE[j];
          mappedMap.set(targetBone, (mappedMap.get(targetBone) || 0) + w);
        }
      }
    }
    nAcc.normalize();

    // Compact base modern helmet brim slightly so the sculpted Samurai Kabuto + Menpo + Shikoro form 100% of the head silhouette
    if (isHeadVert && vAcc.y > 1.565) {
      vAcc.x *= 0.88;
      vAcc.z = 0.043 + (vAcc.z - 0.043) * 0.88;
    }
    // Taper the overly wide flared bell-cuff on Soldier.glb forearms (y = 0.88..1.16) so the sculpted Oda-Gote bracers form a clean samurai gauntlet silhouette
    if (isForearmVert && vAcc.y > 0.88 && vAcc.y < 1.16) {
      const sideSign = vAcc.x < 0 ? -1 : 1;
      const cx = sideSign * 0.1918;
      const cz = 0.0275;
      vAcc.x = cx + (vAcc.x - cx) * 0.72;
      vAcc.z = cz + (vAcc.z - cz) * 0.72;
    }
    // Add subtle Samurai Hakama pleated trouser flare on the mid-thighs (y = 0.60..0.90)
    if (isThighVert && vAcc.y > 0.58 && vAcc.y < 0.90) {
      const legCenter = vAcc.x < 0 ? -0.098 : 0.098;
      const flare = 1 + 0.08 * Math.sin(((vAcc.y - 0.58) / 0.32) * Math.PI);
      vAcc.x = legCenter + (vAcc.x - legCenter) * flare;
    }

    bakedPos[i * 3] = vAcc.x;
    bakedPos[i * 3 + 1] = vAcc.y;
    bakedPos[i * 3 + 2] = vAcc.z;

    bakedNrm[i * 3] = nAcc.x;
    bakedNrm[i * 3 + 1] = nAcc.y;
    bakedNrm[i * 3 + 2] = nAcc.z;

    // Scale base Soldier.glb V into [0.00..0.78] so v=[0.80..1.00] is 100% collision-free for Samurai swatches & 黒鬼 Cape
    bakedUv[i * 2] = rawUv[i * 2];
    bakedUv[i * 2 + 1] = rawUv[i * 2 + 1] * 0.78;

    const entries = [...mappedMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const totalW = entries.reduce((s, e) => s + e[1], 0) || 1;
    let sumByte = 0;
    for (let k = 0; k < 4; k++) {
      if (k < entries.length) {
        bakedJoints[i * 4 + k] = entries[k][0];
        const bVal =
          k === entries.length - 1
            ? Math.max(0, 255 - sumByte)
            : Math.min(255 - sumByte, Math.round((entries[k][1] / totalW) * 255));
        bakedWeights[i * 4 + k] = bVal;
        sumByte += bVal;
      } else {
        bakedJoints[i * 4 + k] = 0;
        bakedWeights[i * 4 + k] = 0;
      }
    }
  }

  for (let i = 0; i < rawIndices.length; i++) {
    indices16[i] = rawIndices[i];
  }

  let vCursor = baseVCount;
  let iCursor = rawIndices.length;
  for (const ep of extraParts) {
    const epVCount = ep.pos.length / 3;
    for (let i = 0; i < epVCount; i++) {
      const dstV = vCursor + i;
      bakedPos[dstV * 3] = ep.pos[i * 3];
      bakedPos[dstV * 3 + 1] = ep.pos[i * 3 + 1];
      bakedPos[dstV * 3 + 2] = ep.pos[i * 3 + 2];

      bakedNrm[dstV * 3] = ep.nrm[i * 3];
      bakedNrm[dstV * 3 + 1] = ep.nrm[i * 3 + 1];
      bakedNrm[dstV * 3 + 2] = ep.nrm[i * 3 + 2];

      if (ep.uvArr) {
        bakedUv[dstV * 2] = ep.uvArr[i * 2];
        bakedUv[dstV * 2 + 1] = ep.uvArr[i * 2 + 1];
      } else {
        bakedUv[dstV * 2] = ep.uv[0];
        bakedUv[dstV * 2 + 1] = ep.uv[1];
      }

      bakedJoints[dstV * 4] = ep.bone0Arr ? ep.bone0Arr[i] : ep.bone0;
      bakedJoints[dstV * 4 + 1] = ep.bone1Arr ? ep.bone1Arr[i] : ep.bone1 || 0;
      bakedJoints[dstV * 4 + 2] = 0;
      bakedJoints[dstV * 4 + 3] = 0;

      bakedWeights[dstV * 4] = ep.weight0Arr ? ep.weight0Arr[i] : ep.weight0;
      bakedWeights[dstV * 4 + 1] = ep.weight1Arr ? ep.weight1Arr[i] : ep.weight1 || 0;
      bakedWeights[dstV * 4 + 2] = 0;
      bakedWeights[dstV * 4 + 3] = 0;
    }
    for (let i = 0; i < ep.idx.length; i++) {
      indices16[iCursor + i] = vCursor + ep.idx[i];
    }
    vCursor += epVCount;
    iCursor += ep.idx.length;
  }

  return quantizeBakedBuffers(vCount, indices16, bakedPos, bakedNrm, bakedUv, bakedJoints, bakedWeights);
}

function bakePartsOnlyPrimitive(parts) {
  let vCount = 0;
  let iCount = 0;
  for (const ep of parts) {
    vCount += ep.pos.length / 3;
    iCount += ep.idx.length;
  }
  const bakedPos = new Float32Array(vCount * 3);
  const bakedNrm = new Float32Array(vCount * 3);
  const bakedUv = new Float32Array(vCount * 2);
  const bakedJoints = new Uint8Array(vCount * 4);
  const bakedWeights = new Uint8Array(vCount * 4);
  const indices16 = new Uint16Array(iCount);

  let vCursor = 0;
  let iCursor = 0;
  for (const ep of parts) {
    const epVCount = ep.pos.length / 3;
    for (let i = 0; i < epVCount; i++) {
      const dstV = vCursor + i;
      bakedPos[dstV * 3] = ep.pos[i * 3];
      bakedPos[dstV * 3 + 1] = ep.pos[i * 3 + 1];
      bakedPos[dstV * 3 + 2] = ep.pos[i * 3 + 2];

      bakedNrm[dstV * 3] = ep.nrm[i * 3];
      bakedNrm[dstV * 3 + 1] = ep.nrm[i * 3 + 1];
      bakedNrm[dstV * 3 + 2] = ep.nrm[i * 3 + 2];

      bakedUv[dstV * 2] = ep.uv[0];
      bakedUv[dstV * 2 + 1] = ep.uv[1];

      bakedJoints[dstV * 4] = ep.bone0;
      bakedJoints[dstV * 4 + 1] = ep.bone1 || 0;
      bakedJoints[dstV * 4 + 2] = 0;
      bakedJoints[dstV * 4 + 3] = 0;

      bakedWeights[dstV * 4] = ep.weight0;
      bakedWeights[dstV * 4 + 1] = ep.weight1 || 0;
      bakedWeights[dstV * 4 + 2] = 0;
      bakedWeights[dstV * 4 + 3] = 0;
    }
    for (let i = 0; i < ep.idx.length; i++) {
      indices16[iCursor + i] = vCursor + ep.idx[i];
    }
    vCursor += epVCount;
    iCursor += ep.idx.length;
  }

  return quantizeBakedBuffers(vCount, indices16, bakedPos, bakedNrm, bakedUv, bakedJoints, bakedWeights);
}

function quantizeBakedBuffers(vCount, indices16, bakedPos, bakedNrm, bakedUv, bakedJoints, bakedWeights) {
  const qPos = new Int16Array(vCount * 3);
  for (let i = 0; i < bakedPos.length; i++) {
    qPos[i] = Math.max(-32767, Math.min(32767, Math.round(bakedPos[i] * 10000)));
  }
  const qNrm = new Int8Array(vCount * 3);
  for (let i = 0; i < bakedNrm.length; i++) {
    qNrm[i] = Math.max(-127, Math.min(127, Math.round(bakedNrm[i] * 127)));
  }
  const qUv = new Uint16Array(vCount * 2);
  for (let i = 0; i < bakedUv.length; i++) {
    qUv[i] = Math.max(0, Math.min(65535, Math.round(bakedUv[i] * 65535)));
  }
  return {
    vCount,
    iCount: indices16.length,
    qPos,
    qNrm,
    qUv,
    bakedJoints,
    bakedWeights,
    indices16,
  };
}

function packMesh(m) {
  const header = new Uint32Array([m.vCount, m.iCount]);
  const chunks = [
    Buffer.from(header.buffer),
    Buffer.from(m.qPos.buffer),
    Buffer.from(m.qNrm.buffer),
    Buffer.from(m.qUv.buffer),
    Buffer.from(m.bakedJoints.buffer),
    Buffer.from(m.bakedWeights.buffer),
    Buffer.from(m.indices16.buffer),
  ];
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const pad = (4 - (total % 4)) % 4;
  if (pad > 0) chunks.push(Buffer.alloc(pad));
  return Buffer.concat(chunks);
}

const { bodyParts, emissiveParts } = buildKuroOniSamuraiParts();
const kuroBodyBaked = bakeKuroOniBodyPrimitive(gltf.meshes[0].primitives[0], bodyParts);
const kuroEmissiveBaked = bakePartsOnlyPrimitive(emissiveParts);

const fullBuffer = Buffer.concat([packMesh(kuroBodyBaked), packMesh(kuroEmissiveBaked)]);
fs.writeFileSync('public/models/kuro_oni_skinned.bin', fullBuffer);

console.log(
  'Kuro-Oni Body vertex count:',
  kuroBodyBaked.vCount,
  'Emissive vertex count:',
  kuroEmissiveBaked.vCount
);
console.log('Kuro-Oni packed binary size:', fullBuffer.length, 'bytes');

const tsContent = `// AUTO-GENERATED BY scripts/buildKuroOniSkinnedAsset.mjs
// Pre-baked 53-bone Cyber-Samurai SkinnedMesh (KURO-ONI MK-X SHOGUN) with Kabuto Helmet,
// Curved Kuwagata Horns, 4-Tier Shikoro, Oni Menpo Mask, O-Sode Pauldrons, 5-Row Kusazuri Tassets,
// Suneate Greaves, Daisho Cyber-Katana, and Jinbaori Battle Cloak.
export const KURO_ONI_SKINNED_B64 = "${fullBuffer.toString('base64')}";
`;
fs.writeFileSync('src/world/kuroOniSkinnedBuffer.ts', tsContent, 'utf8');
console.log('Wrote src/world/kuroOniSkinnedBuffer.ts');
