import fs from 'node:fs';
import * as THREE from 'three';

const glbBuf = fs.readFileSync('public/models/Soldier.glb');
const jsonLen = glbBuf.readUInt32LE(12);
const gltf = JSON.parse(glbBuf.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const bin = glbBuf.subarray(binStart);

// Copy the 1024x1024 baked ZBrush tangent-space normal map & diffuse map
fs.copyFileSync('public/models/soldier_img_0.jpg', 'public/models/vanguard_normal.jpg');
fs.copyFileSync('public/models/soldier_img_1.jpg', 'public/models/vanguard_diffuse_raw.jpg');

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

// Record the unscaled TPose rest world quaternions & positions for extracting motion-capture delta transforms
nodes[0].updateMatrixWorld(true);
const tposeWorldQuats = skin.joints.map((jIdx) => {
  const q = new THREE.Quaternion();
  nodes[jIdx].getWorldQuaternion(q);
  return q;
});
const tposeWorldPos = skin.joints.map((jIdx) => {
  const p = new THREE.Vector3();
  nodes[jIdx].getWorldPosition(p);
  return p;
});

// 2. Apply Operation Zero Standing Arms-Down Rest Pose + Refined Helmet/Neck Proportions
const clavAngle = THREE.MathUtils.degToRad(18);
const armAngle = THREE.MathUtils.degToRad(72);

// Shift clavicles slightly forward (-Z in world, which is +Z in Spine2 local space since Spine2 axZ = [0, 0, -1])
nodes[skin.joints[6]].position.z += 3.0;
nodes[skin.joints[23]].position.z += 3.0;

// Settle Neck (4) slightly lower (-1.8cm in world Y) and forward (-1.2cm in world Z) so helmet sits naturally in the collar
nodes[skin.joints[4]].position.y -= 1.8;
nodes[skin.joints[4]].position.z += 1.2;

// Refine Head/Helmet (5) proportions: widen X by 1.15x, compact vertical height Y by 0.90x, deepen Z by 1.04x
nodes[skin.joints[5]].scale.set(1.15, 0.90, 1.04);

// Left arm: drop 18 deg at clavicle + 72 deg at humerus = 90 deg (straight down along -Y in world)
nodes[skin.joints[6]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), clavAngle)
);
nodes[skin.joints[7]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), armAngle)
);
// Pronate LeftForeArm (-45 deg) and LeftHand (-45 deg) around local Y so left inner palm faces -Z (forward) and thumb is on -X
nodes[skin.joints[8]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 4)
);
nodes[skin.joints[9]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 4)
);

// Right arm: drop 18 deg at clavicle + 72 deg at humerus = 90 deg (straight down along -Y in world)
nodes[skin.joints[23]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), clavAngle)
);
nodes[skin.joints[24]].quaternion.multiply(
  new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), armAngle)
);

// Natural ZBrush sculpted arm proportions:
// Upper arm L1 = 0.2500m (1.0794x of 23.16cm) and Forearm+Palm L2 = 0.3300m
const sUpperY = 25.0 / 23.16025; // 1.07944 -> elbow at exact -0.2500m
const sForearmWorldY = 25.19 / 24.0718; // 1.04645 -> wrist at -0.2519m, palm center at -0.3300m
const sHandWorldY = 0.82;

nodes[skin.joints[7]].scale.set(1.0, sUpperY, 1.0);
nodes[skin.joints[8]].scale.set(1.0, sForearmWorldY / sUpperY, 1.0);
nodes[skin.joints[9]].scale.set(0.84, sHandWorldY / sForearmWorldY, 0.84);

nodes[skin.joints[24]].scale.set(1.0, sUpperY, 1.0);
nodes[skin.joints[25]].scale.set(1.0, sForearmWorldY / sUpperY, 1.0);
nodes[skin.joints[26]].scale.set(0.84, sHandWorldY / sForearmWorldY, 0.84);

nodes[0].updateMatrixWorld(true);

// Compute world skinning matrix for each of the 49 joints: M_skin[j] = boneWorldMatrix[j] * IBM[j]
const skinMatrices = [];
const normalMatrices = [];
for (let j = 0; j < skin.joints.length; j++) {
  const boneNode = nodes[skin.joints[j]];
  const m = new THREE.Matrix4().multiplyMatrices(boneNode.matrixWorld, ibms[j]);
  skinMatrices.push(m);
  normalMatrices.push(new THREE.Matrix3().getNormalMatrix(m));
}

// 3. Map the 49 Mixamo joints (0..48) to our 53-Bone CharacterModelRig Skeleton (0..52)
// 0: bodyGroup (root container)
// 1: headGroup (5: Head)
// 2: leftLeg (41: LeftUpLeg), 3: leftLowerLeg (42: LeftLeg), 4: leftFoot (43: LeftFoot)
// 5: rightLeg (45: RightUpLeg), 6: rightLowerLeg (46: RightLeg), 7: rightFoot (47: RightFoot)
// 8: leftArm (7: LeftArm), 9: leftForearm (8: LeftForeArm), 10: leftWrist (9: LeftHand)
// 11..25: leftFingers (10..22)
// 26: rightArm (24: RightArm), 27: rightForearm (25: RightForeArm), 28: rightWrist (26: RightHand)
// 29..43: rightFingers (27..40)
// 44: hipsBone (0: Hips)
// 45: spineBone (1: Spine)
// 46: spine1Bone (2: Spine1)
// 47: spine2Bone (3: Spine2)
// 48: neckBone (4: Neck)
// 49: leftClavicleBone (6: LeftShoulder)
// 50: rightClavicleBone (23: RightShoulder)
// 51: leftToeBone (44: LeftToeBase)
// 52: rightToeBone (48: RightToeBase)
const MIXAMO_TO_RIG_BONE = new Uint8Array([
  44, // 0 Hips -> hipsBone
  45, // 1 Spine -> spineBone
  46, // 2 Spine1 -> spine1Bone
  47, // 3 Spine2 -> spine2Bone
  48, // 4 Neck -> neckBone
  1,  // 5 Head -> headGroup
  49, // 6 LeftShoulder -> leftClavicleBone (blended with leftArm below)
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
  50, // 23 RightShoulder -> rightClavicleBone (blended with rightArm below)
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

// Helper to build sculpted, beveled tactical attachment parts that merge directly into the SkinnedMesh
// Reserved UV swatches in empty region u=[0.90..1.00], v=[0.40..0.45]:
const UV_SWATCH = {
  ARMOR: [0.915, 0.425],    // Satin Charcoal-Slate Ballistic Armor
  GUNMETAL: [0.940, 0.425], // Anodized Gunmetal Hardware
  GOLD: [0.965, 0.425],     // Brushed Sovereign Gold
  CORDURA: [0.988, 0.425],  // Matte Obsidian Tactical Webbing / Cordura
};

function createBeveledBoxPart({
  w,
  h,
  d,
  bevel = 0.0025,
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  uv = UV_SWATCH.ARMOR,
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
    // Subtle corner beveling on outer vertices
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
  rollZ = 0,
  segs = 14,
  uv = UV_SWATCH.ARMOR,
  bone0 = 1,
  weight0 = 255,
  bone1 = 48,
  weight1 = 0,
}) {
  const positions = [];
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = angleStart + (angleEnd - angleStart) * t;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);
    const xIn = sinA * (radiusX - thickness * 0.5);
    const zIn = -cosA * (radiusZ - thickness * 0.5);
    const xOut = sinA * (radiusX + thickness * 0.5);
    const zOut = -cosA * (radiusZ + thickness * 0.5);
    const yTop = height * 0.5;
    const yBot = -height * 0.5;
    // 4 vertices per slice: 0=outTop, 1=outBot, 2=inBot, 3=inTop
    positions.push(
      xOut, yTop, zOut,
      xOut, yBot, zOut,
      xIn,  yBot, zIn,
      xIn,  yTop, zIn
    );
    if (i < segs) {
      const b = i * 4;
      const n = (i + 1) * 4;
      // Outer face
      indices.push(b + 0, b + 1, n + 1, b + 0, n + 1, n + 0);
      // Inner face
      indices.push(b + 2, b + 3, n + 3, b + 2, n + 3, n + 2);
      // Top face
      indices.push(b + 3, b + 0, n + 0, b + 3, n + 0, n + 3);
      // Bottom face
      indices.push(b + 1, b + 2, n + 2, b + 1, n + 2, n + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const euler = new THREE.Euler(pitchX, 0, rollZ, 'XYZ');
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

function createSmoothTacticalCapePart() {
  // Continuous, double-sided, smoothly pleated 3D cloth mesh (24 cols x 24 rows)
  // draped from the back of the shoulders (y=1.44m) down to y=0.27m behind the calves.
  // Outer left/right borders and bottom hem use UV_SWATCH.GOLD; interior uses UV_SWATCH.CORDURA.
  const cols = 24;
  const rows = 24;
  const ringVerts = cols * 2; // front surface + back surface around perimeter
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
    const tY = r / rows; // 0 at top shoulders (y=1.44m), 1 at bottom hem (y=0.27m)
    const y = 1.44 - tY * 1.17;
    const halfWidth = 0.152 + 0.118 * Math.pow(tY, 0.78);
    const baseZ = 0.126 + 0.068 * Math.pow(tY, 0.85);
    const pleatAmp = 0.0085 * Math.sin(tY * Math.PI * 0.88);
    const thickness = 0.0055;

    for (let sidePass = 0; sidePass < 2; sidePass++) {
      // sidePass 0 = outer (+Z) surface, sidePass 1 = inner (-Z) surface facing character back
      const zThicknessOffset = sidePass === 0 ? thickness * 0.5 : -thickness * 0.5;
      for (let c = 0; c <= cols; c++) {
        const uNorm = (c / cols) * 2 - 1; // -1 (left edge) .. +1 (right edge)
        const absU = Math.abs(uNorm);
        const x = uNorm * halfWidth;
        // Gentle forward wrap at the outer edges so the cape and its gold border frame the silhouette from the front/3-quarter view
        const zWrap = -0.046 * Math.pow(absU, 1.55) * (0.35 + 0.65 * tY);
        const zPleat = Math.cos(uNorm * Math.PI * 5) * pleatAmp;
        const z = baseZ + zWrap + zPleat + zThicknessOffset;

        positions.push(x, y, z);

        // Outer 11% on left/right edges and bottom 4.5% hem use Sovereign Gold swatch
        const isGoldBorder = absU >= 0.885 || tY >= 0.955;
        const swatch = isGoldBorder ? UV_SWATCH.GOLD : UV_SWATCH.CORDURA;
        uvs.push(swatch[0], swatch[1]);

        const [b0, w0, b1, w1] = resolveCapeBoneWeights(tY, uNorm);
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
      // Outer (+Z) surface triangles
      const o00 = r * stridePerRow + c;
      const o10 = o00 + 1;
      const o01 = (r + 1) * stridePerRow + c;
      const o11 = o01 + 1;
      indices.push(o00, o01, o11, o00, o11, o10);

      // Inner (-Z) surface triangles (reversed winding)
      const i00 = r * stridePerRow + stridePerSide + c;
      const i10 = i00 + 1;
      const i01 = (r + 1) * stridePerRow + stridePerSide + c;
      const i11 = i01 + 1;
      indices.push(i00, i11, i01, i00, i10, i11);
    }
    // Stitch left edge (c = 0) and right edge (c = cols) between outer and inner surfaces
    const lOut0 = r * stridePerRow;
    const lOut1 = (r + 1) * stridePerRow;
    const lIn0 = r * stridePerRow + stridePerSide;
    const lIn1 = (r + 1) * stridePerRow + stridePerSide;
    indices.push(lOut0, lIn0, lIn1, lOut0, lIn1, lOut1);

    const rOut0 = r * stridePerRow + cols;
    const rOut1 = (r + 1) * stridePerRow + cols;
    const rIn0 = r * stridePerRow + stridePerSide + cols;
    const rIn1 = (r + 1) * stridePerRow + stridePerSide + cols;
    indices.push(rOut0, rOut1, rIn1, rOut0, rIn1, rIn0);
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

function buildTacticalEnhancementParts() {
  const parts = [];

  // -------------------------------------------------------------------------
  // A. HELMET SOPHISTICATION — VANGUARD MK-IX AEGIS (Skinned to 1: headGroup)
  // -------------------------------------------------------------------------
  // 1. Contoured Ballistic Brow Overhang Shroud above visor (adds genuine recessed visor depth)
  parts.push(
    createCurvedArcBandPart({
      radiusX: 0.098,
      radiusZ: 0.118,
      height: 0.018,
      thickness: 0.014,
      angleStart: -0.72,
      angleEnd: 0.72,
      yCenter: 1.668,
      zOffset: 0.012,
      pitchX: 0.14,
      segs: 14,
      uv: UV_SWATCH.ARMOR,
      bone0: 1,
      weight0: 255,
    }),
    // Bold Sovereign Gold brow trim strip along the visor top edge
    createCurvedArcBandPart({
      radiusX: 0.099,
      radiusZ: 0.120,
      height: 0.007,
      thickness: 0.012,
      angleStart: -0.66,
      angleEnd: 0.66,
      yCenter: 1.656,
      zOffset: 0.012,
      pitchX: 0.14,
      segs: 14,
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    }),
    // Lower Cheek / Mandible Visor Rim Seal with Gold Trim
    createCurvedArcBandPart({
      radiusX: 0.094,
      radiusZ: 0.116,
      height: 0.012,
      thickness: 0.011,
      angleStart: -0.66,
      angleEnd: 0.66,
      yCenter: 1.576,
      zOffset: 0.008,
      pitchX: 0.08,
      segs: 14,
      uv: UV_SWATCH.ARMOR,
      bone0: 1,
      weight0: 255,
    }),
    createCurvedArcBandPart({
      radiusX: 0.095,
      radiusZ: 0.117,
      height: 0.005,
      thickness: 0.011,
      angleStart: -0.56,
      angleEnd: 0.56,
      yCenter: 1.581,
      zOffset: 0.008,
      pitchX: 0.08,
      segs: 14,
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    })
  );

  // Forehead Wilcox 3-Hole NVG Mount Shroud + Sovereign Gold Locking Latch
  parts.push(
    createBeveledBoxPart({
      w: 0.044,
      h: 0.036,
      d: 0.014,
      pos: [0, 1.696, -0.098],
      rot: [-0.28, 0, 0],
      uv: UV_SWATCH.GUNMETAL,
      bone0: 1,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.024,
      h: 0.012,
      d: 0.016,
      pos: [0, 1.694, -0.102],
      rot: [-0.28, 0, 0],
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    })
  );

  // Left & Right Ops-Core ARC Side Attachment Rails + Tactical Comms Headset Ear-Cups
  for (const side of [-1, 1]) {
    parts.push(
      createBeveledBoxPart({
        w: 0.012,
        h: 0.022,
        d: 0.094,
        pos: [side * 0.104, 1.648, 0.006],
        rot: [0.06, side * 0.12, 0],
        uv: UV_SWATCH.GUNMETAL,
        bone0: 1,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.014,
        h: 0.010,
        d: 0.028,
        pos: [side * 0.106, 1.648, -0.020],
        rot: [0.06, side * 0.12, 0],
        uv: UV_SWATCH.GOLD,
        bone0: 1,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.018,
        h: 0.056,
        d: 0.064,
        pos: [side * 0.106, 1.602, 0.018],
        rot: [0, side * 0.06, side * -0.05],
        uv: UV_SWATCH.ARMOR,
        bone0: 1,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.020,
        h: 0.032,
        d: 0.014,
        pos: [side * 0.107, 1.602, 0.018],
        rot: [0, side * 0.06, side * -0.05],
        uv: UV_SWATCH.GOLD,
        bone0: 1,
        weight0: 255,
      })
    );
  }

  // Rear Helmet Counterweight / Battery Pack
  parts.push(
    createBeveledBoxPart({
      w: 0.066,
      h: 0.042,
      d: 0.020,
      pos: [0, 1.618, 0.158],
      rot: [0.12, 0, 0],
      uv: UV_SWATCH.CORDURA,
      bone0: 1,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.050,
      h: 0.010,
      d: 0.022,
      pos: [0, 1.618, 0.160],
      rot: [0.12, 0, 0],
      uv: UV_SWATCH.GOLD,
      bone0: 1,
      weight0: 255,
    })
  );

  // -------------------------------------------------------------------------
  // B. LAYERED TACTICAL NECK SCARF / COWL & GORGET COLLAR (48: neckBone, 47: spine2Bone)
  // -------------------------------------------------------------------------
  parts.push(
    createCurvedArcBandPart({
      radiusX: 0.082,
      radiusZ: 0.084,
      height: 0.046,
      thickness: 0.024,
      angleStart: -Math.PI * 0.90,
      angleEnd: Math.PI * 0.90,
      yCenter: 1.506,
      zOffset: 0.025,
      pitchX: 0.07,
      segs: 16,
      uv: UV_SWATCH.CORDURA,
      bone0: 48,
      weight0: 166,
      bone1: 47,
      weight1: 89,
    }),
    createCurvedArcBandPart({
      radiusX: 0.096,
      radiusZ: 0.098,
      height: 0.032,
      thickness: 0.022,
      angleStart: -Math.PI * 0.85,
      angleEnd: Math.PI * 0.85,
      yCenter: 1.476,
      zOffset: 0.022,
      pitchX: 0.09,
      segs: 16,
      uv: UV_SWATCH.CORDURA,
      bone0: 47,
      weight0: 195,
      bone1: 48,
      weight1: 60,
    }),
    createCurvedArcBandPart({
      radiusX: 0.100,
      radiusZ: 0.102,
      height: 0.008,
      thickness: 0.014,
      angleStart: -0.62,
      angleEnd: 0.62,
      yCenter: 1.458,
      zOffset: 0.020,
      pitchX: 0.09,
      segs: 14,
      uv: UV_SWATCH.GOLD,
      bone0: 47,
      weight0: 255,
    })
  );

  // -------------------------------------------------------------------------
  // C. CHEST HARNESS STRAPS, GOLD COBRA BUCKLES, 3D TRIANGLE INSIGNIA & MAG POUCHES
  //    (47: spine2Bone, 46: spine1Bone)
  // -------------------------------------------------------------------------
  for (const side of [-1, 1]) {
    parts.push(
      createBeveledBoxPart({
        w: 0.036,
        h: 0.082,
        d: 0.012,
        pos: [side * 0.094, 1.422, -0.108],
        rot: [-0.36, side * -0.12, side * 0.08],
        uv: UV_SWATCH.CORDURA,
        bone0: 47,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.042,
        h: 0.024,
        d: 0.015,
        pos: [side * 0.094, 1.402, -0.118],
        rot: [-0.28, side * -0.12, side * 0.08],
        uv: UV_SWATCH.GUNMETAL,
        bone0: 47,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.032,
        h: 0.012,
        d: 0.017,
        pos: [side * 0.094, 1.402, -0.120],
        rot: [-0.28, side * -0.12, side * 0.08],
        uv: UV_SWATCH.GOLD,
        bone0: 47,
        weight0: 255,
      })
    );
  }

  // Raised 3D Sovereign Gold Triangle (△) Insignia on Center Chest Plate
  parts.push(
    createBeveledBoxPart({
      w: 0.008,
      h: 0.048,
      d: 0.012,
      pos: [-0.013, 1.338, -0.138],
      rot: [-0.08, 0, -0.52],
      uv: UV_SWATCH.GOLD,
      bone0: 47,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.008,
      h: 0.048,
      d: 0.012,
      pos: [0.013, 1.338, -0.138],
      rot: [-0.08, 0, 0.52],
      uv: UV_SWATCH.GOLD,
      bone0: 47,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.048,
      h: 0.008,
      d: 0.012,
      pos: [0, 1.318, -0.136],
      rot: [-0.08, 0, 0],
      uv: UV_SWATCH.GOLD,
      bone0: 47,
      weight0: 255,
    })
  );

  // Left Upper-Chest Tactical PTT Comms Box
  parts.push(
    createBeveledBoxPart({
      w: 0.034,
      h: 0.046,
      d: 0.016,
      pos: [-0.086, 1.348, -0.132],
      rot: [-0.10, 0.18, 0.05],
      uv: UV_SWATCH.GUNMETAL,
      bone0: 47,
      weight0: 255,
    })
  );

  // Triple Front 5.56mm Kydex Tactical Mag Pouches across lower plate carrier (46: spine1Bone)
  for (const slot of [-1, 0, 1]) {
    const px = slot * 0.064;
    const pz = -0.146 + Math.abs(slot) * 0.008;
    const ry = slot * -0.16;
    parts.push(
      createBeveledBoxPart({
        w: 0.050,
        h: 0.092,
        d: 0.024,
        pos: [px, 1.168, pz],
        rot: [0.05, ry, 0],
        uv: UV_SWATCH.CORDURA,
        bone0: 46,
        weight0: 204,
        bone1: 47,
        weight1: 51,
      }),
      createBeveledBoxPart({
        w: 0.040,
        h: 0.022,
        d: 0.018,
        pos: [px, 1.222, pz + 0.002],
        rot: [0.05, ry, 0],
        uv: UV_SWATCH.GUNMETAL,
        bone0: 46,
        weight0: 190,
        bone1: 47,
        weight1: 65,
      }),
      createBeveledBoxPart({
        w: 0.053,
        h: 0.014,
        d: 0.026,
        pos: [px, 1.182, pz - 0.001],
        rot: [0.05, ry, 0],
        uv: UV_SWATCH.GOLD,
        bone0: 46,
        weight0: 204,
        bone1: 47,
        weight1: 51,
      }),
      createBeveledBoxPart({
        w: 0.012,
        h: 0.028,
        d: 0.028,
        pos: [px, 1.196, pz - 0.002],
        rot: [0.05, ry, 0],
        uv: UV_SWATCH.GOLD,
        bone0: 46,
        weight0: 204,
        bone1: 47,
        weight1: 51,
      })
    );
  }

  // -------------------------------------------------------------------------
  // D. TACTICAL BATTLE BELT BUCKLE & CONTOURED GOLD THIGH STRAPS
  // -------------------------------------------------------------------------
  parts.push(
    createBeveledBoxPart({
      w: 0.058,
      h: 0.038,
      d: 0.018,
      pos: [0, 1.032, -0.172],
      rot: [0.04, 0, 0],
      uv: UV_SWATCH.GUNMETAL,
      bone0: 44,
      weight0: 255,
    }),
    createBeveledBoxPart({
      w: 0.030,
      h: 0.024,
      d: 0.020,
      pos: [0, 1.032, -0.174],
      rot: [0.04, 0, 0],
      uv: UV_SWATCH.GOLD,
      bone0: 44,
      weight0: 255,
    })
  );

  // Contoured Dual Sovereign Gold Thigh Straps hugging the sculpted ZBrush thighs (2: leftLeg, 5: rightLeg)
  for (const [side, legBone] of [
    [-1, 2],
    [1, 5],
  ]) {
    const legX = side * 0.098;
    for (const [strapY, rx, rz] of [
      [0.864, 0.088, 0.096],
      [0.776, 0.082, 0.090],
    ]) {
      parts.push(
        createCurvedArcBandPart({
          radiusX: rx,
          radiusZ: rz,
          height: 0.018,
          thickness: 0.008,
          angleStart: -Math.PI * 0.85,
          angleEnd: Math.PI * 0.85,
          yCenter: strapY,
          xOffset: legX,
          zOffset: -0.004,
          segs: 16,
          uv: UV_SWATCH.GOLD,
          bone0: legBone,
          weight0: 255,
        })
      );
    }
    // Compact Outer-Thigh Tactical Holster Pod
    parts.push(
      createBeveledBoxPart({
        w: 0.032,
        h: 0.128,
        d: 0.072,
        pos: [side * 0.178, 0.824, -0.004],
        rot: [0, 0, side * -0.04],
        uv: UV_SWATCH.ARMOR,
        bone0: legBone,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.034,
        h: 0.022,
        d: 0.074,
        pos: [side * 0.179, 0.876, -0.004],
        rot: [0, 0, side * -0.04],
        uv: UV_SWATCH.GOLD,
        bone0: legBone,
        weight0: 255,
      })
    );
  }

  // Knee Joint Articulation Bolts (3: leftLowerLeg, 6: rightLowerLeg)
  for (const [kneeX, lowerLegBone] of [
    [-0.100, 3],
    [0.100, 6],
  ]) {
    for (const hSide of [-1, 1]) {
      parts.push(
        createBeveledBoxPart({
          w: 0.014,
          h: 0.028,
          d: 0.028,
          pos: [kneeX + hSide * 0.072, 0.562, -0.025],
          rot: [0, 0, 0],
          uv: UV_SWATCH.GUNMETAL,
          bone0: lowerLegBone,
          weight0: 255,
        }),
        createBeveledBoxPart({
          w: 0.016,
          h: 0.012,
          d: 0.012,
          pos: [kneeX + hSide * 0.073, 0.562, -0.025],
          rot: [0, 0, 0],
          uv: UV_SWATCH.GOLD,
          bone0: lowerLegBone,
          weight0: 255,
        })
      );
    }
  }

  // -------------------------------------------------------------------------
  // E. CONTINUOUS SMOOTH 3D PLEATED TACTICAL CAPE WITH SOVEREIGN GOLD BORDER
  // -------------------------------------------------------------------------
  parts.push(createSmoothTacticalCapePart());

  // -------------------------------------------------------------------------
  // F. SCULPTED AEGIS CARBON-TITANIUM FOREARM VAMBRACES, WRIST COMMS & HAND ARMOR
  //    (9: leftForearm, 27: rightForearm, 10: leftWrist, 28: rightWrist)
  // -------------------------------------------------------------------------
  for (const [side, forearmBone, wristBone] of [
    [-1, 9, 10],
    [1, 27, 28],
  ]) {
    const armX = side * 0.1918;
    const armZ = 0.0275;

    // 3-Tier Contoured Carbon-Titanium Vambrace Shells + Sovereign Gold Articulation Rings
    for (let ring = 0; ring < 3; ring++) {
      const yVambrace = 1.132 - ring * 0.072;
      const rVambrace = 0.045 - ring * 0.0035;
      parts.push(
        createCurvedArcBandPart({
          radiusX: rVambrace,
          radiusZ: rVambrace,
          height: 0.056,
          thickness: 0.009,
          angleStart: -Math.PI * 0.92,
          angleEnd: Math.PI * 0.92,
          yCenter: yVambrace,
          xOffset: armX,
          zOffset: armZ,
          segs: 14,
          uv: ring === 1 ? UV_SWATCH.GUNMETAL : UV_SWATCH.ARMOR,
          bone0: forearmBone,
          weight0: 255,
        }),
        createCurvedArcBandPart({
          radiusX: rVambrace + 0.002,
          radiusZ: rVambrace + 0.002,
          height: 0.010,
          thickness: 0.010,
          angleStart: -Math.PI * 0.92,
          angleEnd: Math.PI * 0.92,
          yCenter: yVambrace - 0.024,
          xOffset: armX,
          zOffset: armZ,
          segs: 14,
          uv: UV_SWATCH.GOLD,
          bone0: forearmBone,
          weight0: 255,
        })
      );
    }

    // Outer Forearm Ballistic Deflector Shield Ridge + Sovereign Gold Accent Strip
    parts.push(
      createBeveledBoxPart({
        w: 0.016,
        h: 0.175,
        d: 0.044,
        pos: [armX + side * 0.038, 1.055, armZ - 0.004],
        rot: [0, 0, side * -0.05],
        uv: UV_SWATCH.ARMOR,
        bone0: forearmBone,
        weight0: 255,
      }),
      createBeveledBoxPart({
        w: 0.018,
        h: 0.145,
        d: 0.014,
        pos: [armX + side * 0.040, 1.055, armZ - 0.004],
        rot: [0, 0, side * -0.05],
        uv: UV_SWATCH.GOLD,
        bone0: forearmBone,
        weight0: 255,
      }),
      // Tapered Armored Wrist Cuff Collar
      createCurvedArcBandPart({
        radiusX: 0.036,
        radiusZ: 0.034,
        height: 0.028,
        thickness: 0.008,
        angleStart: -Math.PI * 0.95,
        angleEnd: Math.PI * 0.95,
        yCenter: 0.922,
        xOffset: armX,
        zOffset: armZ - 0.004,
        segs: 14,
        uv: UV_SWATCH.GOLD,
        bone0: forearmBone,
        weight0: 190,
        bone1: wristBone,
        weight1: 65,
      }),
      // Dorsal Metacarpal Hand Armor Plate (Tekko / Aegis Glove Backplate)
      createBeveledBoxPart({
        w: 0.024,
        h: 0.064,
        d: 0.058,
        pos: [side * 0.198, 0.868, 0.018],
        rot: [0, 0, side * -0.06],
        uv: UV_SWATCH.ARMOR,
        bone0: wristBone,
        weight0: 255,
      }),
      // Sovereign Gold Knuckle Guard Bridge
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

  return parts;
}

function bakePrimitive(prim, extraParts = [], zInset = 0) {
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
    let isForearmVert = false;
    for (let k = 0; k < 4; k++) {
      const j = rawJoints[i * 4 + k];
      const w = rawWeights[i * 4 + k];
      if (w > 1e-5) {
        if ((j === 8 || j === 25) && w > 0.25) isForearmVert = true;
        vTmp.copy(vIn).applyMatrix4(skinMatrices[j]);
        vAcc.addScaledVector(vTmp, w);

        nTmp.copy(nIn).applyMatrix3(normalMatrices[j]);
        nAcc.addScaledVector(nTmp, w);

        if (j === 6) {
          // LeftShoulder: blend 60% leftClavicleBone (49) + 40% leftArm (8) so pauldron follows clavicle & arm
          mappedMap.set(49, (mappedMap.get(49) || 0) + w * 0.60);
          mappedMap.set(8, (mappedMap.get(8) || 0) + w * 0.40);
        } else if (j === 23) {
          // RightShoulder: blend 60% rightClavicleBone (50) + 40% rightArm (26) so pauldron follows clavicle & arm
          mappedMap.set(50, (mappedMap.get(50) || 0) + w * 0.60);
          mappedMap.set(26, (mappedMap.get(26) || 0) + w * 0.40);
        } else {
          const targetBone = MIXAMO_TO_RIG_BONE[j];
          mappedMap.set(targetBone, (mappedMap.get(targetBone) || 0) + w);
        }
      }
    }
    nAcc.normalize();

    // Taper the overly wide flared bell-cuff on Soldier.glb forearms (y = 0.88..1.16) so the sculpted Aegis vambrace forms a clean gauntlet silhouette
    if (isForearmVert && vAcc.y > 0.88 && vAcc.y < 1.16) {
      const sideSign = vAcc.x < 0 ? -1 : 1;
      const cx = sideSign * 0.1918;
      const cz = 0.0275;
      vAcc.x = cx + (vAcc.x - cx) * 0.72;
      vAcc.z = cz + (vAcc.z - cz) * 0.72;
    }

    bakedPos[i * 3] = vAcc.x;
    bakedPos[i * 3 + 1] = vAcc.y;
    bakedPos[i * 3 + 2] = vAcc.z + zInset;

    bakedNrm[i * 3] = nAcc.x;
    bakedNrm[i * 3 + 1] = nAcc.y;
    bakedNrm[i * 3 + 2] = nAcc.z;

    bakedUv[i * 2] = rawUv[i * 2];
    bakedUv[i * 2 + 1] = rawUv[i * 2 + 1];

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

  // Append extra sculpted tactical equipment parts into the same unified SkinnedMesh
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

const extraTacticalParts = buildTacticalEnhancementParts();
const bodyBaked = bakePrimitive(gltf.meshes[0].primitives[0], extraTacticalParts, 0);
// Inset visor slightly (+2.2mm into the helmet eye-port) so the brow shroud & gasket frame overhang it with real depth
const visorBaked = bakePrimitive(gltf.meshes[1].primitives[0], [], 0.0022);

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

const fullBuffer = Buffer.concat([packMesh(bodyBaked), packMesh(visorBaked)]);
fs.writeFileSync('public/models/vanguard_skinned.bin', fullBuffer);

// Record exact world rest positions of the 53 rig bones
function getMixamoWorldPos(jIdx) {
  const p = new THREE.Vector3();
  nodes[skin.joints[jIdx]].getWorldPosition(p);
  return p.toArray().map((v) => +v.toFixed(4));
}

const boneWorldPositions = {
  hipsBone: getMixamoWorldPos(0),
  spineBone: getMixamoWorldPos(1),
  spine1Bone: getMixamoWorldPos(2),
  spine2Bone: getMixamoWorldPos(3),
  neckBone: getMixamoWorldPos(4),
  headGroup: getMixamoWorldPos(5), // Head pivot
  leftClavicleBone: getMixamoWorldPos(6),
  rightClavicleBone: getMixamoWorldPos(23),
  leftLeg: getMixamoWorldPos(41),
  leftLowerLeg: getMixamoWorldPos(42),
  leftFoot: getMixamoWorldPos(43),
  leftToeBone: getMixamoWorldPos(44),
  rightLeg: getMixamoWorldPos(45),
  rightLowerLeg: getMixamoWorldPos(46),
  rightFoot: getMixamoWorldPos(47),
  rightToeBone: getMixamoWorldPos(48),
  leftArm: getMixamoWorldPos(7),
  leftForearm: getMixamoWorldPos(8),
  leftWrist: [
    getMixamoWorldPos(8)[0],
    +(getMixamoWorldPos(8)[1] - 0.33).toFixed(4),
    getMixamoWorldPos(8)[2],
  ],
  leftFingers: {
    thumb: [getMixamoWorldPos(10), getMixamoWorldPos(11)],
    index: [getMixamoWorldPos(12), getMixamoWorldPos(13), getMixamoWorldPos(14)],
    middle: [getMixamoWorldPos(15), getMixamoWorldPos(16), getMixamoWorldPos(17)],
    ring: [getMixamoWorldPos(18), getMixamoWorldPos(19), getMixamoWorldPos(20)],
    pinky: [getMixamoWorldPos(21), getMixamoWorldPos(22)],
  },
  rightArm: getMixamoWorldPos(24),
  rightForearm: getMixamoWorldPos(25),
  rightWrist: [
    getMixamoWorldPos(25)[0],
    +(getMixamoWorldPos(25)[1] - 0.33).toFixed(4),
    getMixamoWorldPos(25)[2],
  ],
  rightFingers: {
    thumb: [getMixamoWorldPos(27), getMixamoWorldPos(28), getMixamoWorldPos(29)],
    index: [getMixamoWorldPos(30), getMixamoWorldPos(31), getMixamoWorldPos(32)],
    middle: [getMixamoWorldPos(33), getMixamoWorldPos(34), getMixamoWorldPos(35)],
    ring: [getMixamoWorldPos(36), getMixamoWorldPos(37), getMixamoWorldPos(38)],
    pinky: [getMixamoWorldPos(39), getMixamoWorldPos(40)],
  },
};

// ============================================================================
// 4. EXTRACT GENUINE MOTION-CAPTURED CLIPS (Idle, Walk, Run) FROM Soldier.glb
// ============================================================================
// We extract the world-space delta quaternion dQ_j(f) = Q_anim(f) * Q_tpose_rest^-1
// for the 16 full-body locomotion/spine/head/leg joints:
// [0:Hips, 1:Spine, 2:Spine1, 3:Spine2, 4:Neck, 5:Head, 6:LeftShoulder, 23:RightShoulder,
//  41:LeftUpLeg, 42:LeftLeg, 43:LeftFoot, 44:LeftToeBase, 45:RightUpLeg, 46:RightLeg, 47:RightFoot, 48:RightToeBase]
const MOCAP_JOINT_INDICES = [0, 1, 2, 3, 4, 5, 6, 23, 41, 42, 43, 44, 45, 46, 47, 48];

const animNodes = gltf.nodes.map((n, i) => {
  const o = new THREE.Object3D();
  o.name = n.name || `node_${i}`;
  if (n.translation) o.position.fromArray(n.translation);
  if (n.rotation) o.quaternion.fromArray(n.rotation);
  if (n.scale) o.scale.fromArray(n.scale);
  return o;
});
gltf.nodes.forEach((n, i) => {
  (n.children || []).forEach((c) => animNodes[i].add(animNodes[c]));
});

function extractMocapClip(animName, step = 1, dropDuplicateLast = true) {
  const anim = gltf.animations.find((a) => a.name === animName);
  const rawTimes = getAccessor(anim.samplers[0].input);
  const totalFrames = dropDuplicateLast ? rawTimes.length - 1 : rawTimes.length;
  const frames = [];

  for (let f = 0; f < totalFrames; f += step) {
    for (const ch of anim.channels) {
      const s = anim.samplers[ch.sampler];
      const vals = getAccessor(s.output);
      const target = animNodes[ch.target.node];
      if (ch.target.path === 'translation') target.position.fromArray(vals, f * 3);
      else if (ch.target.path === 'rotation') target.quaternion.fromArray(vals, f * 4);
      else if (ch.target.path === 'scale') target.scale.fromArray(vals, f * 3);
    }
    animNodes[0].updateMatrixWorld(true);

    const hipsPos = new THREE.Vector3();
    animNodes[skin.joints[0]].getWorldPosition(hipsPos);
    const dx = +(hipsPos.x - tposeWorldPos[0].x).toFixed(4);
    const dy = +(hipsPos.y - tposeWorldPos[0].y).toFixed(4);
    const dz = +(hipsPos.z - tposeWorldPos[0].z).toFixed(4);

    // Pack [dx, dy, dz, ...16 * [qx, qy, qz, qw]]
    const frameData = [dx, dy, dz];
    for (const jIdx of MOCAP_JOINT_INDICES) {
      const q = new THREE.Quaternion();
      animNodes[skin.joints[jIdx]].getWorldQuaternion(q);
      // dQ = q * tposeWorldQuats[jIdx]^-1
      q.multiply(tposeWorldQuats[jIdx].clone().invert());
      q.normalize();
      frameData.push(+q.x.toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4), +q.w.toFixed(4));
    }
    frames.push(frameData);
  }
  return {
    duration: +rawTimes[rawTimes.length - 1].toFixed(4),
    frames,
  };
}

const mocapClips = {
  idle: extractMocapClip('Idle', 2, true), // 30 smooth frames over 1.967s
  walk: extractMocapClip('Walk', 1, true), // 31 unique frames over 1.033s
  run: extractMocapClip('Run', 1, true),   // 21 unique frames over 0.700s
};

console.log('Body vertex count:', bodyBaked.vCount, 'Visor vertex count:', visorBaked.vCount);
console.log('Packed binary size:', fullBuffer.length, 'bytes');
console.log(
  'Extracted mocap frames -> Idle:',
  mocapClips.idle.frames.length,
  'Walk:',
  mocapClips.walk.frames.length,
  'Run:',
  mocapClips.run.frames.length
);

const tsContent = `// AUTO-GENERATED FROM public/models/Soldier.glb (MIT License - Three.js Examples)
// Pre-baked into Operation Zero standing arms-down rest pose with 53-bone skeletal skinning weights
// and motion-captured full-body locomotion clips (Idle, Walk, Run).
export const VANGUARD_BONE_WORLD_REST = ${JSON.stringify(boneWorldPositions, null, 2)} as const;
export const VANGUARD_MOCAP_CLIPS = ${JSON.stringify(mocapClips)} as const;
export const VANGUARD_SKINNED_B64 = "${fullBuffer.toString('base64')}";
`;
fs.writeFileSync('src/world/vanguardSkinnedBuffer.ts', tsContent, 'utf8');
console.log('Wrote src/world/vanguardSkinnedBuffer.ts');
