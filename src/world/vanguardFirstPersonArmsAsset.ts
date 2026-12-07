import * as THREE from 'three';
import {
  VANGUARD_FP_LEFT_ARM_B64,
  VANGUARD_FP_LEFT_BONES,
  VANGUARD_FP_RIGHT_ARM_B64,
  VANGUARD_FP_RIGHT_BONES,
  type VanguardFpBoneDef,
} from './vanguardFirstPersonArmsBuffer';
import type { HandFingerPoseName } from './weaponGripSystem';
import {
  buildOperatorForearmKit,
  getOperatorFpArmPbrSuite,
  normalizeFirstPersonOperatorId,
  OPERATOR_FP_PALETTE_SPECS,
  type FirstPersonOperatorId,
  type OperatorFpArmPbrSuite,
} from './operatorFirstPersonArmKits';
import {
  OPERATOR_ARM_ANATOMY_PROFILES,
  type ResolvedOperatorWeaponGrip,
} from './operatorGripAdaptation';
import type {
  FingerChainAngles,
  TriggerFingerState,
} from './weaponGripProfiles';

/**
 * OPERATION ZERO — REAL SCULPTED 33-BONE SKINNED FIRST-PERSON SEVEN-OPERATOR ARMS & HANDS
 *
 * Uses the genuine ZBrush-sculpted, UV-mapped, normal-mapped arms, forearms, wrists,
 * palms, gloves, and 5 articulated finger chains extracted from public/models/Soldier.glb
 * (1,845 left tris + 1,877 right tris) with exact 2-bone analytical arm IK, smooth
 * frame-rate-independent finger/pose blending, and 7 lazily-hydrated operator kits.
 */

export interface VanguardSkinnedFpArmRig {
  side: 'left' | 'right';
  container: THREE.Group;
  skeletonHolder: THREE.Group;
  skinnedMesh: THREE.SkinnedMesh;
  skeleton: THREE.Skeleton;
  bones: THREE.Bone[];
  boneByName: Record<string, THREE.Bone>;
  armBone: THREE.Bone;
  forearmBone: THREE.Bone;
  handBone: THREE.Bone;
  baseUpperArmLen: number;
  baseForearmLen: number;
  armScale: number;
  upperArmLen: number;
  forearmLen: number;
  palmLocalOffset: THREE.Vector3;
  material: THREE.MeshStandardMaterial;
  activeOperatorId: FirstPersonOperatorId;
  activeGripAdaptation?: ResolvedOperatorWeaponGrip;
  activeTriggerState: TriggerFingerState;
  operatorKits: Partial<Record<FirstPersonOperatorId, THREE.Group>>;
  wristNode?: THREE.Group;
  vambraceNode?: THREE.Group;
  kuroKoteNode?: THREE.Group;
  lastElbowBendRad: number;
  lastReachRatio: number;
  lastHandQuat: THREE.Quaternion;
  hasLastHandQuat: boolean;
}

interface DecodedArmGeos {
  leftGeo: THREE.BufferGeometry;
  rightGeo: THREE.BufferGeometry;
}

let cachedFpArmGeos: DecodedArmGeos | null = null;

function decodeBase64ToUint8Array(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binStr = atob(b64);
  const out = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    out[i] = binStr.charCodeAt(i);
  }
  return out;
}

function unpackArmGeometry(b64: string): THREE.BufferGeometry {
  const bytes = decodeBase64ToUint8Array(b64);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let ptr = 0;

  const vCount = dv.getUint32(ptr, true);
  const iCount = dv.getUint32(ptr + 4, true);
  ptr += 8;

  const positions = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount * 3; i += 3) {
    positions[i] = dv.getInt16(ptr, true) * 0.0001;
    positions[i + 1] = dv.getInt16(ptr + 2, true) * 0.0001;
    positions[i + 2] = dv.getInt16(ptr + 4, true) * 0.0001;
    ptr += 6;
  }

  const normals = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount * 3; i += 3) {
    const nx = dv.getInt8(ptr) / 127;
    const ny = dv.getInt8(ptr + 1) / 127;
    const nz = dv.getInt8(ptr + 2) / 127;
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[i] = nx / len;
    normals[i + 1] = ny / len;
    normals[i + 2] = nz / len;
    ptr += 3;
  }

  const uvs = new Float32Array(vCount * 2);
  for (let i = 0; i < vCount * 2; i++) {
    uvs[i] = dv.getUint16(ptr, true) / 65535;
    ptr += 2;
  }

  const skinIndices = new Uint16Array(vCount * 4);
  for (let i = 0; i < vCount * 4; i++) {
    skinIndices[i] = dv.getUint8(ptr++);
  }

  const skinWeights = new Float32Array(vCount * 4);
  for (let i = 0; i < vCount * 4; i += 4) {
    const w0 = dv.getUint8(ptr);
    const w1 = dv.getUint8(ptr + 1);
    const w2 = dv.getUint8(ptr + 2);
    const w3 = dv.getUint8(ptr + 3);
    const sum = w0 + w1 + w2 + w3 || 255;
    skinWeights[i] = w0 / sum;
    skinWeights[i + 1] = w1 / sum;
    skinWeights[i + 2] = w2 / sum;
    skinWeights[i + 3] = w3 / sum;
    ptr += 4;
  }

  const indices = new Uint16Array(iCount);
  for (let i = 0; i < iCount; i++) {
    indices[i] = dv.getUint16(ptr, true);
    ptr += 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function getVanguardFpArmGeometries(): DecodedArmGeos {
  if (cachedFpArmGeos) return cachedFpArmGeos;
  cachedFpArmGeos = {
    leftGeo: unpackArmGeometry(VANGUARD_FP_LEFT_ARM_B64),
    rightGeo: unpackArmGeometry(VANGUARD_FP_RIGHT_ARM_B64),
  };
  return cachedFpArmGeos;
}

// ============================================================================
// 1P READABILITY-CALIBRATED SEVEN-OPERATOR PBR TEXTURE DELEGATION
// ============================================================================
export function getVanguardFpArmPbrSuite(
  styleOrOperator: 'vanguard' | 'kuro_oni' | FirstPersonOperatorId = 'vanguard'
): OperatorFpArmPbrSuite {
  if (styleOrOperator === 'kuro_oni') {
    return getOperatorFpArmPbrSuite('char_kuro_oni_omega');
  }
  if (styleOrOperator === 'vanguard') {
    return getOperatorFpArmPbrSuite('char_vanguard_default');
  }
  return getOperatorFpArmPbrSuite(normalizeFirstPersonOperatorId(styleOrOperator));
}

export function getHydratedOperatorKitIds(rig: VanguardSkinnedFpArmRig): FirstPersonOperatorId[] {
  return (Object.keys(rig.operatorKits) as FirstPersonOperatorId[]).filter((id) => {
    const grp = rig.operatorKits[id];
    return Boolean(grp && grp.children.length > 0);
  });
}

function buildBonesFromDefs(defs: VanguardFpBoneDef[]): {
  bones: THREE.Bone[];
  boneByName: Record<string, THREE.Bone>;
  rootBone: THREE.Bone;
} {
  const bones: THREE.Bone[] = [];
  const boneByName: Record<string, THREE.Bone> = {};
  for (const d of defs) {
    const b = new THREE.Bone();
    b.name = d.name;
    b.position.set(d.localPos[0], d.localPos[1], d.localPos[2]);
    bones.push(b);
    boneByName[d.name] = b;
  }
  for (let i = 0; i < defs.length; i++) {
    const pIdx = defs[i].parentIdx;
    if (pIdx >= 0 && bones[pIdx]) {
      bones[pIdx].add(bones[i]);
    }
  }
  return { bones, boneByName, rootBone: bones[0] };
}

function ensureOperatorFpForearmKit(
  rig: VanguardSkinnedFpArmRig,
  operatorId: FirstPersonOperatorId,
  emissiveHex?: number,
  trimHex?: number
): THREE.Group {
  const existing = rig.operatorKits[operatorId];
  if (existing && existing.children.length > 0) {
    return existing;
  }
  // Remove lightweight placeholder group if one was mounted before lazy hydration
  if (existing && existing.parent) {
    existing.parent.remove(existing);
  }
  const built = buildOperatorForearmKit(operatorId, rig.side, emissiveHex, trimHex);
  rig.operatorKits[operatorId] = built.root;
  rig.forearmBone.add(built.root);
  if (operatorId === 'char_vanguard_default') {
    rig.vambraceNode = built.root;
    if (built.wristNode) rig.wristNode = built.wristNode;
  } else if (operatorId === 'char_kuro_oni_omega') {
    rig.kuroKoteNode = built.root;
  }
  return built.root;
}

/**
 * Creates a real 16-bone (left) or 17-bone (right) THREE.SkinnedMesh first-person arm
 * with sculpted ZBrush forearms, wrists, palms, tactical gloves, 5 articulated fingers,
 * and strictly lazy per-operator 3D forearm gauntlet kits + 1024x1024 PBR suites.
 */
export function createVanguardSkinnedFpArm(
  side: 'left' | 'right',
  operatorStyle: 'vanguard' | 'kuro_oni' = 'vanguard',
  emissiveHex = 0x22d3ee,
  operatorSkinId?: string
): VanguardSkinnedFpArmRig {
  const geos = getVanguardFpArmGeometries();
  const geo = side === 'left' ? geos.leftGeo : geos.rightGeo;
  const defs = side === 'left' ? VANGUARD_FP_LEFT_BONES : VANGUARD_FP_RIGHT_BONES;
  const { bones, boneByName, rootBone } = buildBonesFromDefs(defs);

  const initialOperatorId = normalizeFirstPersonOperatorId(operatorSkinId, operatorStyle);
  const pbr = getOperatorFpArmPbrSuite(initialOperatorId);
  const spec = OPERATOR_FP_PALETTE_SPECS[initialOperatorId];
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbr.albedoMap,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.65, 1.65),
    roughnessMap: pbr.roughnessMap,
    metalnessMap: pbr.metalnessMap,
    emissive: spec.emissivePipingRgb ? 0xffffff : 0x000000,
    emissiveMap: spec.emissivePipingRgb ? pbr.emissiveMap : null,
    emissiveIntensity: spec.emissivePipingRgb ? 1.0 : 0.0,
    roughness: 1.0,
    metalness: 1.0,
    envMapIntensity: 0.84,
  });

  const container = new THREE.Group();
  container.name =
    side === 'left' ? 'LEFT_HAND_VANGUARD_SKINNED_ARM' : 'RIGHT_HAND_VANGUARD_SKINNED_ARM';

  const skinnedMesh = new THREE.SkinnedMesh(geo, material);
  skinnedMesh.name =
    side === 'left' ? 'LEFT_HAND_SKINNED_MESH' : 'RIGHT_HAND_SKINNED_MESH';
  skinnedMesh.frustumCulled = false;
  skinnedMesh.castShadow = false;
  skinnedMesh.receiveShadow = true;

  // Bind skeleton at operator's true anatomical human scale matching 3P character proportions
  const opAnatomy = OPERATOR_ARM_ANATOMY_PROFILES[initialOperatorId];
  const armScale = side === 'left' ? opAnatomy.armScaleLeft : opAnatomy.armScaleRight;
  const skeletonHolder = new THREE.Group();
  skeletonHolder.name = `${container.name}_SKELETON_ROOT`;
  skeletonHolder.scale.setScalar(armScale);
  skeletonHolder.add(rootBone);
  skeletonHolder.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton(bones);
  skinnedMesh.add(skeletonHolder);
  // CRITICAL: Geometry vertices are in unscaled rest-pose meters matching defs[i].worldPos!
  // Bind with Identity matrix so boneInverses[i] = Translation(-wp[i]) produces EXACT 0.000mm
  // vertex-to-bone alignment, while skeletonHolder.scale(armScale) scales the entire rig cleanly ONCE.
  const bindMat = new THREE.Matrix4();
  skinnedMesh.bind(skeleton, bindMat);
  for (let i = 0; i < defs.length; i++) {
    const wp = defs[i].worldPos;
    skeleton.boneInverses[i].makeTranslation(-wp[0], -wp[1], -wp[2]);
  }
  container.add(skinnedMesh);

  const armBone = bones[0];
  const forearmBone = bones[1];
  const handBone = bones[2];
  const sideLabel = side === 'left' ? 'LEFT_HAND' : 'RIGHT_HAND';
  const baseUpperArmLen = Math.hypot(defs[1].localPos[0], defs[1].localPos[1], defs[1].localPos[2]);
  const baseForearmLen = Math.hypot(defs[2].localPos[0], defs[2].localPos[1], defs[2].localPos[2]);

  const rig: VanguardSkinnedFpArmRig = {
    side,
    container,
    skeletonHolder,
    skinnedMesh,
    skeleton,
    bones,
    boneByName,
    armBone,
    forearmBone,
    handBone,
    baseUpperArmLen,
    baseForearmLen,
    armScale,
    upperArmLen: baseUpperArmLen * armScale,
    forearmLen: baseForearmLen * armScale,
    palmLocalOffset: new THREE.Vector3(
      side === 'left' ? -0.018 : -0.016,
      side === 'left' ? 0.088 : 0.132,
      side === 'left' ? -0.008 : 0.006
    ),
    material,
    activeOperatorId: initialOperatorId,
    activeTriggerState: 'ready',
    operatorKits: {},
    lastElbowBendRad: 0.85,
    lastReachRatio: 0.72,
    lastHandQuat: new THREE.Quaternion(),
    hasLastHandQuat: false,
  };

  // Strictly lazy hydration: instantiate ONLY the active operator's 3D forearm kit!
  const activeKit = ensureOperatorFpForearmKit(rig, initialOperatorId, emissiveHex);
  activeKit.visible = true;

  // Lightweight 0-mesh sentinel group for Kuro-Oni when starting as Vanguard (0 GPU cost, preserves node query contracts)
  if (initialOperatorId !== 'char_kuro_oni_omega') {
    const kuroPlaceholder = new THREE.Group();
    kuroPlaceholder.name = `${sideLabel}_KURO_ONI_KOTE_ARMOR`;
    kuroPlaceholder.visible = false;
    rig.operatorKits.char_kuro_oni_omega = kuroPlaceholder;
    rig.kuroKoteNode = kuroPlaceholder;
    forearmBone.add(kuroPlaceholder);
  }

  return rig;
}

export function applyOperatorThemeToSkinnedFpArm(
  rig: VanguardSkinnedFpArmRig,
  style: 'vanguard' | 'kuro_oni',
  emissiveHex: number,
  trimHex: number,
  _armorHex?: number,
  _secondaryArmorHex?: number,
  operatorSkinId?: string
): void {
  const opId = normalizeFirstPersonOperatorId(operatorSkinId, style);
  const pbr = getOperatorFpArmPbrSuite(opId);
  const spec = OPERATOR_FP_PALETTE_SPECS[opId];

  rig.material.map = pbr.albedoMap;
  rig.material.normalMap = pbr.normalMap;
  rig.material.roughnessMap = pbr.roughnessMap;
  rig.material.metalnessMap = pbr.metalnessMap;
  rig.material.emissive.setHex(spec.emissivePipingRgb ? 0xffffff : 0x000000);
  rig.material.emissiveMap = spec.emissivePipingRgb ? pbr.emissiveMap : null;
  rig.material.emissiveIntensity = spec.emissivePipingRgb ? 1.0 : 0.0;
  rig.material.needsUpdate = true;

  // Apply operator-specific anatomical arm proportions so all 7 operators match their 3P stature
  const opAnatomy = OPERATOR_ARM_ANATOMY_PROFILES[opId];
  const nextScale = rig.side === 'left' ? opAnatomy.armScaleLeft : opAnatomy.armScaleRight;
  rig.armScale = nextScale;
  rig.upperArmLen = rig.baseUpperArmLen * nextScale;
  rig.forearmLen = rig.baseForearmLen * nextScale;
  rig.skeletonHolder.scale.setScalar(nextScale);

  // Lazily build ONLY the requested operator's distinct sculpted 3D forearm kit
  const activeKit = ensureOperatorFpForearmKit(rig, opId, emissiveHex, trimHex);
  rig.activeOperatorId = opId;

  // Toggle visibility across hydrated operator kits cleanly
  for (const key of Object.keys(rig.operatorKits) as FirstPersonOperatorId[]) {
    const kit = rig.operatorKits[key];
    if (kit) {
      kit.visible = key === opId;
    }
  }

  // Keep Vanguard wrist emitter & strip visibility synchronized cleanly
  if (rig.wristNode) {
    rig.wristNode.visible = opId === 'char_vanguard_default';
  }
  const emitterStrip = rig.forearmBone.getObjectByName('LEFT_HAND_FOREARM_EMITTER_STRIP');
  if (emitterStrip) {
    emitterStrip.visible = opId === 'char_vanguard_default';
  }

  // Allow subtle runtime emissive/trim overrides on Vanguard & Kuro-Oni kits without breaking other 5 bespoke kits
  if (opId === 'char_vanguard_default' || opId === 'char_kuro_oni_omega') {
    activeKit.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mat = child.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      const role = child.userData.fpHandRole as string | undefined;
      if (role === 'emissive') {
        mat.color.setHex(emissiveHex);
        mat.emissive.setHex(emissiveHex);
        mat.needsUpdate = true;
      } else if (role === 'trim') {
        mat.color.setHex(trimHex);
        mat.needsUpdate = true;
      }
    });
  }
}

// ============================================================================
// REAL-TIME 5-FINGER BONE POSING WITH SMOOTH FRAME-RATE-INDEPENDENT BLENDING
// (Positive rotation.z curls +Y toward -X palm)
// ============================================================================
function dampBoneRot(
  bone: THREE.Bone | undefined,
  rx: number,
  ry: number,
  rz: number,
  dt?: number,
  lambda = 18
): void {
  if (!bone) return;
  if (typeof dt === 'number' && dt > 0) {
    const safeDt = Math.min(0.05, dt);
    bone.rotation.x = THREE.MathUtils.damp(bone.rotation.x, rx, lambda, safeDt);
    bone.rotation.y = THREE.MathUtils.damp(bone.rotation.y, ry, lambda, safeDt);
    bone.rotation.z = THREE.MathUtils.damp(bone.rotation.z, rz, lambda, safeDt);
  } else {
    bone.rotation.set(rx, ry, rz);
  }
}

function setFingerChain(
  map: Record<string, THREE.Bone>,
  prefix: string,
  r1: readonly [number, number, number],
  r2: readonly [number, number, number],
  r3?: readonly [number, number, number],
  dt?: number,
  lambda = 18
): void {
  dampBoneRot(map[`${prefix}1`], r1[0], r1[1], r1[2], dt, lambda);
  dampBoneRot(map[`${prefix}2`], r2[0], r2[1], r2[2], dt, lambda);
  if (r3) {
    dampBoneRot(map[`${prefix}3`], r3[0], r3[1], r3[2], dt, lambda);
  }
}

function applyChainAngles(
  map: Record<string, THREE.Bone>,
  prefix: string,
  chain: FingerChainAngles,
  scaleZ = 1,
  dt?: number,
  lambda = 20
): void {
  dampBoneRot(map[`${prefix}1`], chain.p1[0], chain.p1[1], chain.p1[2] * scaleZ, dt, lambda);
  dampBoneRot(map[`${prefix}2`], chain.p2[0], chain.p2[1], chain.p2[2] * scaleZ, dt, lambda);
  if (chain.p3) {
    dampBoneRot(map[`${prefix}3`], chain.p3[0], chain.p3[1], chain.p3[2] * scaleZ, dt, lambda);
  }
}

function applyBlendedTriggerAngles(
  map: Record<string, THREE.Bone>,
  prefix: string,
  fromChain: FingerChainAngles,
  toChain: FingerChainAngles,
  t: number,
  dt?: number,
  lambda = 32
): void {
  const k = THREE.MathUtils.clamp(t, 0, 1);
  dampBoneRot(
    map[`${prefix}1`],
    THREE.MathUtils.lerp(fromChain.p1[0], toChain.p1[0], k),
    THREE.MathUtils.lerp(fromChain.p1[1], toChain.p1[1], k),
    THREE.MathUtils.lerp(fromChain.p1[2], toChain.p1[2], k),
    dt,
    lambda
  );
  dampBoneRot(
    map[`${prefix}2`],
    THREE.MathUtils.lerp(fromChain.p2[0], toChain.p2[0], k),
    THREE.MathUtils.lerp(fromChain.p2[1], toChain.p2[1], k),
    THREE.MathUtils.lerp(fromChain.p2[2], toChain.p2[2], k),
    dt,
    lambda
  );
  if (fromChain.p3 && toChain.p3) {
    dampBoneRot(
      map[`${prefix}3`],
      THREE.MathUtils.lerp(fromChain.p3[0], toChain.p3[0], k),
      THREE.MathUtils.lerp(fromChain.p3[1], toChain.p3[1], k),
      THREE.MathUtils.lerp(fromChain.p3[2], toChain.p3[2], k),
      dt,
      lambda
    );
  }
}

export function poseSkinnedFpFingers(
  rig: VanguardSkinnedFpArmRig,
  pose: HandFingerPoseName,
  triggerSqueeze = 0,
  dt?: number,
  triggerStateOverride?: TriggerFingerState,
  adaptedGrip?: ResolvedOperatorWeaponGrip
): void {
  const m = rig.boneByName;
  const p = rig.side === 'left' ? 'LeftHand' : 'RightHand';
  const grip = adaptedGrip ?? rig.activeGripAdaptation;

  if (pose === 'relaxed_open') {
    rig.activeTriggerState = 'release';
    const ts = rig.side === 'left' ? 1 : -1;
    setFingerChain(m, `${p}Thumb`, [ts * 0.14, 0.08 * ts, 0.18], [0, 0, 0.14], [0, 0, 0.10], dt);
    setFingerChain(m, `${p}Index`, [0.04, 0, 0.22], [0, 0, 0.20], [0, 0, 0.15], dt);
    setFingerChain(m, `${p}Middle`, [0, 0, 0.28], [0, 0, 0.25], [0, 0, 0.18], dt);
    setFingerChain(m, `${p}Ring`, [-0.03, 0, 0.34], [0, 0, 0.30], [0, 0, 0.22], dt);
    setFingerChain(m, `${p}Pinky`, [-0.06, 0, 0.40], [0, 0, 0.36], undefined, dt);
    return;
  }

  if (rig.side === 'right') {
    const squeeze = Math.max(0, Math.min(1, triggerSqueeze));
    const isSprint = pose === 'sprint';
    const resolvedState: TriggerFingerState =
      triggerStateOverride ??
      (isSprint ? 'release' : pose === 'firing' || squeeze > 0.04 ? 'firing' : 'ready');
    rig.activeTriggerState = resolvedState;

    const isFiring = resolvedState === 'firing';
    const activePull = isFiring ? Math.max(0.32, squeeze) : 0;
    const gripTight = isFiring ? 1.05 : pose === 'inspect' ? 0.88 : 1.0;

    if (grip) {
      // Weapon + operator adapted 5-finger wrap & explicit 3-state trigger finger articulation
      applyChainAngles(m, `${p}Thumb`, grip.primaryFingers.thumb, 1.0, dt, 20);

      if (resolvedState === 'release') {
        applyChainAngles(m, `${p}Index`, grip.triggerStates.release, 1.0, dt, 26);
      } else if (resolvedState === 'ready') {
        applyChainAngles(m, `${p}Index`, grip.triggerStates.ready, 1.0, dt, 26);
      } else {
        applyBlendedTriggerAngles(
          m,
          `${p}Index`,
          grip.triggerStates.ready,
          grip.triggerStates.firing,
          activePull,
          dt,
          34
        );
      }

      applyChainAngles(m, `${p}Middle`, grip.primaryFingers.middle, gripTight, dt, 20);
      applyChainAngles(m, `${p}Ring`, grip.primaryFingers.ring, gripTight, dt, 20);
      applyChainAngles(m, `${p}Pinky`, grip.primaryFingers.pinky, gripTight, dt, 20);
      return;
    }

    // Fallback baseline when called standalone without a resolved weapon profile
    setFingerChain(
      m,
      `${p}Thumb`,
      [-0.36, 0.34, 0.32],
      [-0.18, 0.42, 0.36],
      [-0.08, 0.24, 0.28],
      dt,
      20
    );

    if (resolvedState === 'release') {
      setFingerChain(m, `${p}Index`, [0.10, 0.06, 0.04], [0, 0, 0.04], [0, 0, 0.03], dt, 24);
    } else if (resolvedState === 'ready') {
      setFingerChain(m, `${p}Index`, [0.04, 0.0, 0.10], [0, 0, 0.22], [0, 0, 0.16], dt, 24);
    } else {
      setFingerChain(
        m,
        `${p}Index`,
        [0.04, 0.0, 0.16 + activePull * 0.24],
        [0, 0, 0.38 + activePull * 0.54],
        [0, 0, 0.24 + activePull * 0.40],
        dt,
        32
      );
    }

    setFingerChain(
      m,
      `${p}Middle`,
      [0.02, 0, 0.88 * gripTight],
      [0, 0, 1.08 * gripTight],
      [0, 0, 0.84 * gripTight],
      dt,
      20
    );
    setFingerChain(
      m,
      `${p}Ring`,
      [-0.02, 0, 0.92 * gripTight],
      [0, 0, 1.12 * gripTight],
      [0, 0, 0.86 * gripTight],
      dt,
      20
    );
    setFingerChain(
      m,
      `${p}Pinky`,
      [-0.05, 0, 0.96 * gripTight],
      [0, 0, 1.14 * gripTight],
      undefined,
      dt,
      20
    );
    return;
  }

  // LEFT SUPPORT HAND FINGER POSES (Reload choreography overrides take priority)
  if (pose === 'reload_mag_grab') {
    setFingerChain(m, `${p}Thumb`, [-0.24, 0.16, 0.34], [-0.10, 0.08, 0.34], undefined, dt, 20);
    setFingerChain(m, `${p}Index`, [-0.04, 0, 0.64], [0, 0, 0.82], [0, 0, 0.54], dt, 20);
    setFingerChain(m, `${p}Middle`, [0, 0, 0.68], [0, 0, 0.86], [0, 0, 0.58], dt, 20);
    setFingerChain(m, `${p}Ring`, [0.03, 0, 0.72], [0, 0, 0.90], [0, 0, 0.60], dt, 20);
    setFingerChain(m, `${p}Pinky`, [0.06, 0, 0.76], [0, 0, 0.94], undefined, dt, 20);
    return;
  }

  if (pose === 'reload_drum_grab') {
    setFingerChain(m, `${p}Thumb`, [-0.18, 0.12, 0.24], [-0.06, 0.06, 0.22], undefined, dt, 20);
    setFingerChain(m, `${p}Index`, [-0.10, 0, 0.42], [0, 0, 0.54], [0, 0, 0.38], dt, 20);
    setFingerChain(m, `${p}Middle`, [-0.03, 0, 0.46], [0, 0, 0.58], [0, 0, 0.42], dt, 20);
    setFingerChain(m, `${p}Ring`, [0.04, 0, 0.48], [0, 0, 0.60], [0, 0, 0.44], dt, 20);
    setFingerChain(m, `${p}Pinky`, [0.10, 0, 0.52], [0, 0, 0.64], undefined, dt, 20);
    return;
  }

  if (pose === 'reload_bolt_slap') {
    setFingerChain(m, `${p}Thumb`, [-0.06, 0.08, 0.10], [0, 0, 0.06], undefined, dt, 24);
    setFingerChain(m, `${p}Index`, [-0.02, 0, 0.08], [0, 0, 0.06], [0, 0, 0.04], dt, 24);
    setFingerChain(m, `${p}Middle`, [0, 0, 0.08], [0, 0, 0.06], [0, 0, 0.04], dt, 24);
    setFingerChain(m, `${p}Ring`, [0.02, 0, 0.10], [0, 0, 0.08], [0, 0, 0.06], dt, 24);
    setFingerChain(m, `${p}Pinky`, [0.04, 0, 0.12], [0, 0, 0.10], undefined, dt, 24);
    return;
  }

  if (pose === 'reload_bolt_rack') {
    setFingerChain(m, `${p}Thumb`, [-0.18, 0.16, 0.46], [-0.08, 0.08, 0.32], undefined, dt, 22);
    setFingerChain(m, `${p}Index`, [0, 0, 0.88], [0, 0, 1.12], [0, 0, 0.78], dt, 22);
    setFingerChain(m, `${p}Middle`, [0, 0, 0.92], [0, 0, 1.15], [0, 0, 0.80], dt, 22);
    setFingerChain(m, `${p}Ring`, [0.04, 0, 1.06], [0, 0, 1.20], [0, 0, 0.86], dt, 22);
    setFingerChain(m, `${p}Pinky`, [0.06, 0, 1.10], [0, 0, 1.22], undefined, dt, 22);
    return;
  }

  if (grip) {
    // Use weapon + operator adapted 5-finger support wrap!
    applyChainAngles(m, `${p}Thumb`, grip.supportFingers.thumb, 1.0, dt, 18);
    applyChainAngles(m, `${p}Index`, grip.supportFingers.index, 1.0, dt, 18);
    applyChainAngles(m, `${p}Middle`, grip.supportFingers.middle, 1.0, dt, 18);
    applyChainAngles(m, `${p}Ring`, grip.supportFingers.ring, 1.0, dt, 18);
    applyChainAngles(m, `${p}Pinky`, grip.supportFingers.pinky, 1.0, dt, 18);
    return;
  }

  if (pose === 'support_vertical_grip' || pose === 'support_pistol_cup') {
    setFingerChain(m, `${p}Thumb`, [-0.26, 0.22, 0.38], [-0.12, 0.14, 0.30], undefined, dt, 18);
    setFingerChain(m, `${p}Index`, [-0.03, 0, 0.84], [0, 0, 1.04], [0, 0, 0.74], dt, 18);
    setFingerChain(m, `${p}Middle`, [0, 0, 0.88], [0, 0, 1.08], [0, 0, 0.78], dt, 18);
    setFingerChain(m, `${p}Ring`, [0.03, 0, 0.92], [0, 0, 1.10], [0, 0, 0.80], dt, 18);
    setFingerChain(m, `${p}Pinky`, [0.06, 0, 0.96], [0, 0, 1.12], undefined, dt, 18);
    return;
  }

  // Default C-Clamp / Handguard Support Grip
  setFingerChain(m, `${p}Thumb`, [-0.30, 0.16, 0.24], [-0.04, 0.12, 0.44], undefined, dt, 18);
  setFingerChain(m, `${p}Index`, [-0.04, 0, 0.62], [0, 0, 0.86], [0, 0, 0.68], dt, 18);
  setFingerChain(m, `${p}Middle`, [-0.01, 0, 0.76], [0, 0, 0.94], [0, 0, 0.72], dt, 18);
  setFingerChain(m, `${p}Ring`, [0.02, 0, 0.80], [0, 0, 0.96], [0, 0, 0.74], dt, 18);
  setFingerChain(m, `${p}Pinky`, [0.05, 0, 0.84], [0, 0, 0.98], undefined, dt, 18);
}

// ============================================================================
// EXACT FORWARD-KINEMATIC 2-BONE ANALYTICAL ARM IK FOR SKINNED VANGUARD ARMS
// Zero per-frame allocations; locks sculpted palm directly onto weapon socket!
// ============================================================================
const _skHandX = new THREE.Vector3();
const _skHandY = new THREE.Vector3();
const _skHandZ = new THREE.Vector3();
const _skHandMat = new THREE.Matrix4();
const _skHandQuat = new THREE.Quaternion();
const _skDeltaQuat = new THREE.Quaternion();
const _skPalmWorldOff = new THREE.Vector3();
const _skWristTarget = new THREE.Vector3();
const _skShoulder = new THREE.Vector3();
const _skChord = new THREE.Vector3();
const _skU = new THREE.Vector3();
const _skPole = new THREE.Vector3();
const _skPolePerp = new THREE.Vector3();
const _skElbowPos = new THREE.Vector3();
const _skUpperY = new THREE.Vector3();
const _skUpperX = new THREE.Vector3();
const _skUpperZ = new THREE.Vector3();
const _skUpperMat = new THREE.Matrix4();
const _skUpperQuat = new THREE.Quaternion();
const _skUpperQuatInv = new THREE.Quaternion();
const _skForeY = new THREE.Vector3();
const _skForeX = new THREE.Vector3();
const _skForeZ = new THREE.Vector3();
const _skForeMat = new THREE.Matrix4();
const _skForeQuat = new THREE.Quaternion();
const _skForeQuatInv = new THREE.Quaternion();
const _skDorsalBlend = new THREE.Vector3();

/**
 * Solves the real 3-joint skinned arm (`Arm -> ForeArm -> Hand`) in weapon-local space
 * so the sculpted glove palm sits millimeter-accurately on `palmGripPos`, the forearm
 * enters naturally from the operator's anatomical shoulder with realistic elbow bend,
 * and the container compensates for `handRootPos` so parent motion never drifts.
 */
export function solveSkinnedFpArmIK(
  rig: VanguardSkinnedFpArmRig,
  palmGripPos: THREE.Vector3,
  handRootPos: THREE.Vector3,
  wristRecoilDeltaX: number,
  palmExtraEuler?: THREE.Euler,
  supportStyle?: string,
  elbowDriveBack = 0,
  activeHandPose?: HandFingerPoseName,
  dt?: number,
  adaptedGrip?: ResolvedOperatorWeaponGrip
): void {
  const L1 = rig.upperArmLen;
  const L2 = rig.forearmLen;
  const grip = adaptedGrip ?? rig.activeGripAdaptation;

  // 1. Construct exact anatomical Hand bone orientation in weapon-local space
  //    (+Y distal wrist->knuckles, +X dorsal back-of-hand, Left -Z thumb / Right +Z thumb)
  if (rig.side === 'left') {
    if (activeHandPose === 'reload_mag_grab') {
      _skHandY.set(0.46, 0.06, -0.88).normalize();
      _skHandX.set(-0.88, -0.14, -0.45).normalize();
    } else if (activeHandPose === 'reload_drum_grab') {
      _skHandY.set(0.56, 0.08, -0.82).normalize();
      _skHandX.set(-0.46, -0.84, -0.28).normalize();
    } else if (activeHandPose === 'reload_bolt_slap') {
      _skHandY.set(0.24, 0.54, -0.80).normalize();
      _skHandX.set(-0.90, 0.28, -0.32).normalize();
    } else if (activeHandPose === 'reload_bolt_rack') {
      _skHandY.set(0.36, 0.18, -0.91).normalize();
      _skHandX.set(-0.78, 0.56, -0.28).normalize();
    } else if (grip) {
      _skHandY
        .set(grip.supportHandAxisY[0], grip.supportHandAxisY[1], grip.supportHandAxisY[2])
        .normalize();
      _skHandX
        .set(grip.supportHandAxisX[0], grip.supportHandAxisX[1], grip.supportHandAxisX[2])
        .normalize();
    } else if (supportStyle === 'pistol_support_cup' || supportStyle === 'pistol_two_hand_cup') {
      _skHandY.set(0.54, 0.06, -0.84).normalize();
      _skHandX.set(-0.84, -0.10, -0.53).normalize();
    } else if (supportStyle === 'vertical_foregrip' || supportStyle === 'launcher_foregrip') {
      _skHandY.set(0.42, -0.08, -0.90).normalize();
      _skHandX.set(-0.90, -0.14, -0.41).normalize();
    } else if (supportStyle === 'angled_foregrip') {
      _skHandY.set(0.62, -0.10, -0.78).normalize();
      _skHandX.set(-0.68, -0.66, -0.32).normalize();
    } else if (supportStyle === 'chainsaw_top_bar') {
      _skHandY.set(0.52, -0.35, -0.78).normalize();
      _skHandX.set(-0.34, 0.88, -0.33).normalize();
    } else {
      _skHandY.set(0.66, -0.10, -0.74).normalize();
      _skHandX.set(-0.62, -0.72, -0.32).normalize();
    }
    _skHandZ.crossVectors(_skHandX, _skHandY).normalize();
    _skHandX.crossVectors(_skHandY, _skHandZ).normalize();
  } else {
    if (grip) {
      _skHandY
        .set(grip.primaryHandAxisY[0], grip.primaryHandAxisY[1], grip.primaryHandAxisY[2])
        .normalize();
      _skHandX
        .set(grip.primaryHandAxisX[0], grip.primaryHandAxisX[1], grip.primaryHandAxisX[2])
        .normalize();
    } else {
      _skHandY.set(-0.14, -0.22, -0.965).normalize();
      _skHandX.set(0.99, -0.03, -0.14).normalize();
    }
    _skHandZ.crossVectors(_skHandX, _skHandY).normalize();
    _skHandX.crossVectors(_skHandY, _skHandZ).normalize();
  }

  _skHandMat.makeBasis(_skHandX, _skHandY, _skHandZ);
  _skHandQuat.setFromRotationMatrix(_skHandMat);

  // Apply subtle wrist recoil pitch or reload palm roll without detaching palm
  if (Math.abs(wristRecoilDeltaX) > 1e-4) {
    _skDeltaQuat.setFromAxisAngle(_skHandZ, wristRecoilDeltaX * 0.52);
    _skHandQuat.premultiply(_skDeltaQuat);
  }
  if (
    palmExtraEuler &&
    (Math.abs(palmExtraEuler.x) > 1e-4 ||
      Math.abs(palmExtraEuler.y) > 1e-4 ||
      Math.abs(palmExtraEuler.z) > 1e-4)
  ) {
    _skDeltaQuat.setFromEuler(palmExtraEuler);
    _skHandQuat.premultiply(_skDeltaQuat);
  }

  // Smooth frame-rate-independent hand orientation slerp during live gameplay pose changes
  // (e.g., reload_mag_grab -> reload_bolt_rack -> support_c_clamp), deterministic when dt omitted
  if (typeof dt === 'number' && dt > 0 && rig.hasLastHandQuat) {
    const blendAlpha = 1 - Math.exp(-22 * Math.min(0.05, dt));
    rig.lastHandQuat.slerp(_skHandQuat, blendAlpha);
    _skHandQuat.copy(rig.lastHandQuat);
  } else {
    rig.lastHandQuat.copy(_skHandQuat);
    rig.hasLastHandQuat = true;
  }

  // 2. Back-calculate exact Wrist bone position from desired Palm contact position
  _skPalmWorldOff
    .copy(rig.palmLocalOffset)
    .multiplyScalar(rig.armScale)
    .applyQuaternion(_skHandQuat);
  _skWristTarget.copy(palmGripPos).sub(_skPalmWorldOff);

  // 3. Operator-adapted anatomical shoulder & elbow pole targets in weapon-local space
  if (rig.side === 'left') {
    if (grip) {
      _skShoulder.set(
        grip.supportShoulderAnchor[0],
        grip.supportShoulderAnchor[1],
        grip.supportShoulderAnchor[2] + elbowDriveBack * 0.45
      );
      _skPole
        .set(grip.supportElbowPole[0], grip.supportElbowPole[1], grip.supportElbowPole[2])
        .normalize();
    } else {
      _skShoulder.set(-0.37, -0.25, -0.01 + elbowDriveBack * 0.45);
      _skPole.set(-0.60, -0.78, 0.18).normalize();
    }
  } else {
    if (grip) {
      _skShoulder.set(
        grip.primaryShoulderAnchor[0],
        grip.primaryShoulderAnchor[1],
        grip.primaryShoulderAnchor[2] + elbowDriveBack * 0.85
      );
      _skPole
        .set(grip.primaryElbowPole[0], grip.primaryElbowPole[1], grip.primaryElbowPole[2])
        .normalize();
    } else {
      _skShoulder.set(0.22, -0.20, 0.30 + elbowDriveBack * 0.85);
      _skPole.set(0.56, -0.80, 0.18).normalize();
    }
  }

  // Smooth shoulder follow-through if reload/ADS extends wrist beyond max arm reach
  _skChord.subVectors(_skWristTarget, _skShoulder);
  const maxReach = (L1 + L2) * 0.965;
  const minReach = Math.abs(L1 - L2) + 0.05;
  let rawD = _skChord.length();
  rig.lastReachRatio = rawD / Math.max(1e-4, L1 + L2);
  if (rawD > maxReach && rawD > 1e-5) {
    _skShoulder.copy(_skWristTarget).addScaledVector(_skChord, -maxReach / rawD);
    _skChord.subVectors(_skWristTarget, _skShoulder);
    rawD = maxReach;
  }
  const d = THREE.MathUtils.clamp(rawD, minReach, maxReach);
  if (rawD > 1e-5) {
    _skU.copy(_skChord).divideScalar(rawD);
  } else {
    _skU.set(0, 0, -1);
  }

  // Law of cosines for exact elbow location
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const dotP = _skPole.dot(_skU);
  _skPolePerp.copy(_skPole).addScaledVector(_skU, -dotP);
  if (_skPolePerp.lengthSq() < 1e-5) {
    _skPolePerp.set(rig.side === 'left' ? -0.5 : 0.5, -0.85, 0).normalize();
  } else {
    _skPolePerp.normalize();
  }

  _skElbowPos
    .copy(_skShoulder)
    .addScaledVector(_skU, a)
    .addScaledVector(_skPolePerp, h);

  // 4. Solve Forearm (`forearmBone`) FIRST so its dorsal (+X) tracks Hand dorsal cleanly (ZERO wrist twist!)
  _skUpperY.subVectors(_skElbowPos, _skShoulder).normalize();
  _skForeY.subVectors(_skWristTarget, _skElbowPos).normalize();
  rig.lastElbowBendRad = Math.acos(THREE.MathUtils.clamp(_skUpperY.dot(_skForeY), -1, 1));

  _skHandX.set(1, 0, 0).applyQuaternion(_skHandQuat);
  _skForeZ.crossVectors(_skHandX, _skForeY);
  if (_skForeZ.lengthSq() < 1e-5) _skForeZ.set(0, 0, 1);
  else _skForeZ.normalize();
  _skForeX.crossVectors(_skForeY, _skForeZ).normalize();
  _skForeMat.makeBasis(_skForeX, _skForeY, _skForeZ);
  _skForeQuat.setFromRotationMatrix(_skForeMat);

  // 5. Solve Upper Arm (`armBone`) dorsal blended smoothly from forearm dorsal (zero elbow twist!)
  _skDorsalBlend
    .set(rig.side === 'left' ? -0.85 : 0.85, 0.38, 0.22)
    .normalize()
    .lerp(_skForeX, 0.65)
    .normalize();
  _skUpperZ.crossVectors(_skDorsalBlend, _skUpperY);
  if (_skUpperZ.lengthSq() < 1e-5) _skUpperZ.copy(_skForeZ);
  else _skUpperZ.normalize();
  _skUpperX.crossVectors(_skUpperY, _skUpperZ).normalize();
  _skUpperMat.makeBasis(_skUpperX, _skUpperY, _skUpperZ);
  _skUpperQuat.setFromRotationMatrix(_skUpperMat);

  // 6. Position container so Skeleton root sits at `_skShoulder` in weapon-local space
  //    (container is a child of handRoot, so subtract handRootPos!)
  rig.container.position.copy(_skShoulder).sub(handRootPos);

  rig.armBone.position.set(0, 0, 0);
  rig.armBone.quaternion.copy(_skUpperQuat);

  _skUpperQuatInv.copy(_skUpperQuat).invert();
  rig.forearmBone.quaternion.copy(_skUpperQuatInv).multiply(_skForeQuat);

  _skForeQuatInv.copy(_skForeQuat).invert();
  rig.handBone.quaternion.copy(_skForeQuatInv).multiply(_skHandQuat);
}
