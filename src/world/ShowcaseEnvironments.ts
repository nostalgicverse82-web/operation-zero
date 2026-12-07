import * as THREE from 'three';
import {
  getContactShadowTexture,
  getSurfaceBumpTexture,
  getSurfaceNormalTexture,
  getSurfaceRoughnessTexture,
} from './ultraMaterialsAndTextures';

export interface ShowcaseGeometryHelpers {
  buildChamferedBoxGeometry: (w: number, h: number, d: number, bevel?: number) => THREE.BufferGeometry;
}

export interface TacticalHangarOptions {
  stageFloorY: number;
  plinthRadius: number;
  accentColor: THREE.Color;
  characterSkinId: string;
  lobbyShowcase: boolean;
  helpers: ShowcaseGeometryHelpers;
}

export interface WeaponStandContacts {
  frontZ: number;
  rearZ: number;
  frontContactY: number;
  rearContactY: number;
  saddleWidth: number;
  isPistolForm: boolean;
}

export interface WeaponsLabOptions {
  stageFloorY: number;
  weaponSizeZ: number;
  accentColor: THREE.Color;
  helpers: ShowcaseGeometryHelpers;
  standContacts?: WeaponStandContacts;
}

const STAND_EXCLUDED_ANCESTOR_NAMES = new Set([
  'LEFT_HAND',
  'RIGHT_HAND',
  'MUZZLE_EFFECT_ORIGIN',
  'MAGAZINE',
  'OPTIC',
  'ULTRA_LEGENDARY_ATTACHMENT_GROUP',
]);

function hasExcludedStandAncestor(obj: THREE.Object3D, stopRoot: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopRoot) {
    const n = cur.name || '';
    if (
      STAND_EXCLUDED_ANCESTOR_NAMES.has(n) ||
      n === 'FRONT_FOREGRIP' ||
      n.startsWith('MAG_') ||
      n.startsWith('SHELL_') ||
      n.startsWith('MUZZLE_') ||
      n.startsWith('BIPOD_') ||
      (n.includes('HAND') && !n.includes('HANDGUARD') && !n.includes('HANDLE')) ||
      n.includes('SLING')
    ) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

/**
 * Samples the actual world-space bounding boxes of structural weapon meshes (excluding hands,
 * dangling magazines, optics, and muzzle flashes) at front & rear Z support bands so the Armory
 * hydraulic vise stanchions physically contact and cradle every weapon category (Pistol, SMG, AR,
 * Shotgun, Sniper, LMG, Launcher, Crossbow) with zero floating air gap and zero clipping.
 */
export function computeWeaponStandContacts(
  weaponGroup: THREE.Object3D,
  weaponSizeZ: number,
  stageFloorY: number,
  category?: string
): WeaponStandContacts {
  weaponGroup.updateMatrixWorld(true);
  const structuralMeshes: THREE.Mesh[] = [];
  const overallBodyBox = new THREE.Box3();
  const magBox = new THREE.Box3();
  const tmpBox = new THREE.Box3();
  const tmpVec = new THREE.Vector3();

  weaponGroup.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    // Skip descendants of any hidden parent group (e.g., hidden LEFT_HAND / RIGHT_HAND)
    let visCur: THREE.Object3D | null = obj.parent;
    while (visCur && visCur !== weaponGroup) {
      if (!visCur.visible) return;
      visCur = visCur.parent;
    }
    tmpBox.setFromObject(obj);
    if (tmpBox.isEmpty()) return;

    let isMag = false;
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== weaponGroup) {
      if (cur.name === 'MAGAZINE' || cur.name.startsWith('MAG_')) {
        isMag = true;
        break;
      }
      cur = cur.parent;
    }
    if (isMag) {
      magBox.union(tmpBox);
      return;
    }
    if (hasExcludedStandAncestor(obj, weaponGroup)) return;

    structuralMeshes.push(obj);
    overallBodyBox.union(tmpBox);
  });

  const isPistolForm = category === 'pistol' || weaponSizeZ < 0.36;
  const bodyMinZ = overallBodyBox.isEmpty() ? -weaponSizeZ * 0.45 : overallBodyBox.min.z;
  const bodyMaxZ = overallBodyBox.isEmpty() ? weaponSizeZ * 0.45 : overallBodyBox.max.z;
  const bodySpanZ = Math.max(0.14, bodyMaxZ - bodyMinZ);
  const bodyWidthX = overallBodyBox.isEmpty()
    ? 0.048
    : Math.max(0.028, Math.min(0.092, overallBodyBox.max.x - overallBodyBox.min.x));

  // Target front (handguard/frame) and rear (receiver/grip-heel/stock) support Z locations
  let frontZ = isPistolForm
    ? bodyMinZ + bodySpanZ * 0.28
    : bodyMinZ + bodySpanZ * 0.30;
  let rearZ = isPistolForm
    ? bodyMaxZ - bodySpanZ * 0.24
    : bodyMaxZ - bodySpanZ * 0.26;

  // Keep supports clear of dangling magazine volume when magazine sits between front & rear
  if (!magBox.isEmpty() && !isPistolForm) {
    const magPad = 0.036;
    if (frontZ > magBox.min.z - magPad && frontZ < magBox.max.z + magPad) {
      frontZ = Math.max(bodyMinZ + bodySpanZ * 0.16, magBox.min.z - magPad);
    }
    if (rearZ > magBox.min.z - magPad && rearZ < magBox.max.z + magPad) {
      rearZ = Math.min(bodyMaxZ - bodySpanZ * 0.14, magBox.max.z + magPad);
    }
  }

  // Ensure sensible minimum spacing between the two stanchions
  const minSep = isPistolForm ? 0.075 : 0.15;
  if (rearZ - frontZ < minSep) {
    const mid = (frontZ + rearZ) * 0.5;
    frontZ = mid - minSep * 0.5;
    rearZ = mid + minSep * 0.5;
  }

  // Sample exact transformed vertex coordinates within the Z support band so batched meshes
  // (where pistol grip & handguard share one BufferGeometry) never distort front cradle height.
  const sampleVertexMinYAtZ = (targetZ: number, halfBand: number): number => {
    let minY = Infinity;
    const zLo = targetZ - halfBand;
    const zHi = targetZ + halfBand;
    for (const mesh of structuralMeshes) {
      const posAttr = mesh.geometry?.getAttribute('position');
      if (!posAttr) continue;
      const matW = mesh.matrixWorld;
      const count = posAttr.count;
      const step = count > 6000 ? 2 : 1;
      for (let i = 0; i < count; i += step) {
        tmpVec.fromBufferAttribute(posAttr, i).applyMatrix4(matW);
        if (tmpVec.z >= zLo && tmpVec.z <= zHi) {
          if (tmpVec.y < minY) minY = tmpVec.y;
        }
      }
    }
    return minY;
  };

  const sampleMinYAtZ = (targetZ: number, halfBand: number): number => {
    let minY = sampleVertexMinYAtZ(targetZ, halfBand);
    if (!Number.isFinite(minY)) {
      minY = sampleVertexMinYAtZ(targetZ, halfBand * 2.8);
    }
    if (!Number.isFinite(minY)) {
      minY = overallBodyBox.isEmpty() ? stageFloorY + 0.08 : overallBodyBox.min.y;
    }
    // Clamp safely between pedestal deck and upper bore axis
    return Math.max(stageFloorY + 0.036, Math.min(0.16, minY));
  };

  // Use actual saddle cradle footprint width (~3.2cm) so nearby foregrips don't push the handguard saddle down
  const band = Math.max(0.014, Math.min(0.022, bodySpanZ * 0.024));
  const frontContactY = sampleMinYAtZ(frontZ, band);
  const rearContactY = sampleMinYAtZ(rearZ, band);

  return {
    frontZ,
    rearZ,
    frontContactY,
    rearContactY,
    saddleWidth: Math.max(0.030, Math.min(0.076, bodyWidthX * 0.92)),
    isPistolForm,
  };
}

/**
 * Helper that adds meshes to a showcase stage while marking each unique geometry
 * and material as `__previewOwnedGeo` / `__previewOwnedMat` on its first owner only,
 * guaranteeing clean GPU disposal on stage rebuild without double-disposing shared buffers.
 */
function createStageBuilder(stageGroup: THREE.Group) {
  const ownedGeos = new Set<THREE.BufferGeometry>();
  const ownedMats = new Set<THREE.Material>();

  const registerOwnership = (
    obj: THREE.Mesh | THREE.InstancedMesh,
    geo: THREE.BufferGeometry,
    mat: THREE.Material
  ) => {
    if (!ownedGeos.has(geo)) {
      ownedGeos.add(geo);
      obj.userData.__previewOwnedGeo = true;
    }
    if (!ownedMats.has(mat)) {
      ownedMats.add(mat);
      obj.userData.__previewOwnedMat = true;
    }
  };

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    receiveShadow = true
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx !== 0 || ry !== 0 || rz !== 0) {
      m.rotation.set(rx, ry, rz);
    }
    m.receiveShadow = receiveShadow;
    registerOwnership(m, geo, mat);
    stageGroup.add(m);
    return m;
  };

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    transforms: Array<{
      x: number;
      y: number;
      z: number;
      rx?: number;
      ry?: number;
      rz?: number;
      sx?: number;
      sy?: number;
      sz?: number;
    }>,
    receiveShadow = false
  ) => {
    if (transforms.length === 0) return null;
    const inst = new THREE.InstancedMesh(geo, mat, transforms.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < transforms.length; i++) {
      const t = transforms[i];
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
      dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.receiveShadow = receiveShadow;
    registerOwnership(inst, geo, mat);
    stageGroup.add(inst);
    return inst;
  };

  return { addMesh, addInstanced };
}

/**
 * Builds the 3D Military Presentation Hangar for:
 *  - Lobby Operator Showcase
 *  - Locker / Marketplace Operator Preview
 *  - Armory `HOLD ON OPERATOR` Showcase
 *
 * Designed around the camera looking from `+X` toward the origin `(0, 0, 0)`,
 * so the primary architectural depth extends along `-X` behind the operator,
 * with flanking gantry bays along `+/-Z` and a grounded deck floor below `stageFloorY`.
 */
export function buildTacticalHangarEnvironment(
  stageGroup: THREE.Group,
  opts: TacticalHangarOptions
): void {
  const { stageFloorY, plinthRadius, accentColor, characterSkinId, lobbyShowcase, helpers } = opts;
  const { buildChamferedBoxGeometry } = helpers;
  const { addMesh, addInstanced } = createStageBuilder(stageGroup);

  const isKuroOni = characterSkinId === 'char_kuro_oni_omega';
  const isVanguard = characterSkinId === 'char_vanguard_default';

  const deckNormal = getSurfaceNormalTexture('hangar_deck_plate');
  const deckBump = getSurfaceBumpTexture('hangar_deck_plate');
  const deckRough = getSurfaceRoughnessTexture('hangar_deck_plate');
  const alloyNormal = getSurfaceNormalTexture('bead_blasted_alloy');
  const alloyRough = getSurfaceRoughnessTexture('bead_blasted_alloy');
  const contactShadowTex = getContactShadowTexture();

  // Calibrated architectural PBR materials (realistic separation of matte concrete/steel, brushed alloy, brass/crimson trim)
  const hangarFloorMat = new THREE.MeshStandardMaterial({
    color: 0x111724,
    metalness: 0.42,
    roughness: 0.62,
    normalMap: deckNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    bumpMap: deckBump,
    bumpScale: 0.014,
    roughnessMap: deckRough,
  });

  const hangarSteelMat = new THREE.MeshStandardMaterial({
    color: 0x161f30,
    metalness: 0.72,
    roughness: 0.44,
    normalMap: alloyNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: alloyRough,
  });

  const hangarBulkheadMat = new THREE.MeshStandardMaterial({
    color: 0x0f1522,
    metalness: 0.58,
    roughness: 0.56,
    normalMap: deckNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });

  const hangarDarkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    metalness: 0.45,
    roughness: 0.74,
  });

  const brushedTrimMat = new THREE.MeshStandardMaterial({
    color: isKuroOni ? 0xc8a258 : isVanguard ? 0xd9a84c : 0x94a3b8,
    metalness: 0.88,
    roughness: 0.24,
    normalMap: alloyNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
  });

  const plinthOuterMat = new THREE.MeshStandardMaterial({
    color: 0x131a29,
    metalness: 0.76,
    roughness: 0.34,
    normalMap: alloyNormal,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughnessMap: alloyRough,
  });

  const plinthTopPlateMat = new THREE.MeshStandardMaterial({
    color: 0x1b2436,
    metalness: 0.66,
    roughness: 0.40,
    normalMap: deckNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: deckRough,
  });

  const accentStripMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.15,
    roughness: 0.24,
    metalness: 0.2,
  });

  const studioCeilingFixtureMat = new THREE.MeshBasicMaterial({
    color: isKuroOni ? 0xffe4d6 : 0xe8f3ff,
    transparent: true,
    opacity: 0.82,
  });

  const cautionStripeMat = new THREE.MeshStandardMaterial({
    color: isKuroOni ? 0xb91c1c : 0xc8952a,
    metalness: 0.32,
    roughness: 0.58,
  });

  // ============================================================================
  // 1. GROUNDED HANGAR DECK FLOOR & CONTACT AO SHADOW UNDER OPERATOR BOOTS
  // ============================================================================
  const deckGeo = new THREE.PlaneGeometry(11.0, 9.5);
  deckGeo.rotateX(-Math.PI / 2);
  addMesh(deckGeo, hangarFloorMat, -2.0, stageFloorY - 0.044, 0, 0, 0, 0, true);

  // Recessed steel deck expansion channels running along the hangar bay
  const seamRailGeo = new THREE.BoxGeometry(8.5, 0.008, 0.055);
  for (const sz of [-2.2, -1.12, 1.12, 2.2]) {
    addMesh(seamRailGeo, hangarDarkRecessMat, -1.8, stageFloorY - 0.041, sz, 0, 0, 0, true);
  }
  const cautionLineGeo = new THREE.BoxGeometry(6.8, 0.005, 0.022);
  for (const sz of [-1.04, 1.04]) {
    addMesh(cautionLineGeo, cautionStripeMat, -1.6, stageFloorY - 0.040, sz, 0, 0, 0, true);
  }

  // ============================================================================
  // 2. PRECISION MULTI-TIER MECHANICAL TURNTABLE PLINTH + BOOTS CONTACT SHADOW
  // ============================================================================
  // Lower octagonal armored foundation
  addMesh(
    new THREE.CylinderGeometry(plinthRadius * 1.32, plinthRadius * 1.48, 0.036, 8),
    plinthOuterMat,
    0,
    stageFloorY - 0.026,
    0,
    0,
    Math.PI / 8,
    0,
    true
  );

  // Upper precision turntable deck
  addMesh(
    new THREE.CylinderGeometry(plinthRadius * 1.02, plinthRadius * 1.12, 0.024, 48),
    plinthTopPlateMat,
    0,
    stageFloorY - 0.004,
    0,
    0,
    0,
    0,
    true
  );

  // Machined metallic perimeter bezel ring
  const bezelRingGeo = new THREE.TorusGeometry(plinthRadius * 1.03, 0.007, 10, 48);
  bezelRingGeo.rotateX(Math.PI / 2);
  addMesh(bezelRingGeo, brushedTrimMat, 0, stageFloorY + 0.007, 0, 0, 0, 0, false);

  // Subtle recessed under-rim glow strip (controlled, never washes out the boots)
  const underRimGeo = new THREE.RingGeometry(plinthRadius * 1.07, plinthRadius * 1.12, 48);
  underRimGeo.rotateX(-Math.PI / 2);
  const underRimMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  addMesh(underRimGeo, underRimMat, 0, stageFloorY - 0.008, 0, 0, 0, 0, false);

  // Inner concentric technical calibration ring on top of turntable
  const innerRingGeo = new THREE.RingGeometry(plinthRadius * 0.72, plinthRadius * 0.75, 48);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: isKuroOni ? 0xf59e0b : accentColor,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  addMesh(innerRingGeo, innerRingMat, 0, stageFloorY + 0.0085, 0, 0, 0, 0, false);

  // Grounding radial AO contact shadow directly beneath the operator's boots
  const shadowDiscGeo = new THREE.PlaneGeometry(plinthRadius * 1.55, plinthRadius * 1.55);
  shadowDiscGeo.rotateX(-Math.PI / 2);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  addMesh(shadowDiscGeo, contactShadowMat, 0, stageFloorY + 0.0095, 0, 0, 0, 0, false);

  // 8 instanced perimeter clamp cleats + brass/gold locking lugs around plinth
  const cleatGeo = buildChamferedBoxGeometry(0.062, 0.028, 0.044, 0.004);
  const lugGeo = buildChamferedBoxGeometry(0.026, 0.011, 0.022, 0.002);
  const cleatTransforms: Array<{ x: number; y: number; z: number; ry: number }> = [];
  const lugTransforms: Array<{ x: number; y: number; z: number; ry: number }> = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 + Math.PI / 8;
    const r = plinthRadius * 1.24;
    cleatTransforms.push({
      x: Math.cos(ang) * r,
      y: stageFloorY - 0.012,
      z: Math.sin(ang) * r,
      ry: -ang,
    });
    lugTransforms.push({
      x: Math.cos(ang) * (r * 0.98),
      y: stageFloorY + 0.005,
      z: Math.sin(ang) * (r * 0.98),
      ry: -ang,
    });
  }
  addInstanced(cleatGeo, hangarSteelMat, cleatTransforms, true);
  addInstanced(lugGeo, brushedTrimMat, lugTransforms, false);

  // ============================================================================
  // 3. ARCHITECTURAL HANGAR BAY BACKDROP (-X DEPTH PLANE)
  // ============================================================================
  // Placed at x = -2.45 so the hangar architecture fills the background cleanly without clipping orbit camera
  addMesh(
    new THREE.BoxGeometry(0.18, 3.4, 7.6),
    hangarBulkheadMat,
    -2.55,
    stageFloorY + 1.54,
    0,
    0,
    0,
    0,
    true
  );

  // Center recessed armored blast door bay (layered depth keeps operator silhouette ultra-crisp)
  addMesh(
    new THREE.BoxGeometry(0.12, 2.35, 2.15),
    hangarDarkRecessMat,
    -2.44,
    stageFloorY + 1.14,
    0,
    0,
    0,
    0,
    true
  );

  // Heavy blast-door frame jambs & lintel beam
  addMesh(
    buildChamferedBoxGeometry(0.24, 2.45, 0.22, 0.02),
    hangarSteelMat,
    -2.38,
    stageFloorY + 1.18,
    -1.16
  );
  addMesh(
    buildChamferedBoxGeometry(0.24, 2.45, 0.22, 0.02),
    hangarSteelMat,
    -2.38,
    stageFloorY + 1.18,
    1.16
  );
  addMesh(
    buildChamferedBoxGeometry(0.26, 0.24, 2.65, 0.02),
    hangarSteelMat,
    -2.36,
    stageFloorY + 2.42,
    0
  );
  // Subtle bay header light bar under lintel
  addMesh(
    new THREE.BoxGeometry(0.03, 0.024, 1.95),
    accentStripMat,
    -2.25,
    stageFloorY + 2.28,
    0,
    0,
    0,
    0,
    false
  );

  // Flanking angled side bay walls so oblique/orbit views never reveal unfinished void edges
  for (const side of [-1, 1]) {
    addMesh(
      new THREE.BoxGeometry(3.8, 3.2, 0.16),
      hangarBulkheadMat,
      -0.85,
      stageFloorY + 1.50,
      side * 2.85,
      0,
      side * 0.12,
      0,
      true
    );
    // Recessed equipment bay locker & ballistic wall ribbing along flank
    addMesh(
      buildChamferedBoxGeometry(0.68, 1.42, 0.22, 0.015),
      hangarSteelMat,
      -1.85,
      stageFloorY + 0.72,
      side * 2.18,
      0,
      side * 0.24,
      0,
      true
    );
    addMesh(
      new THREE.BoxGeometry(0.54, 0.018, 0.02),
      accentStripMat,
      -1.85,
      stageFloorY + 1.44,
      side * 2.06,
      0,
      side * 0.24,
      0,
      false
    );
  }

  // Subtle horizontal blast-door seam ribs (instanced)
  const doorRibGeo = new THREE.BoxGeometry(0.038, 0.038, 1.98);
  const doorRibTransforms: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < 6; i++) {
    doorRibTransforms.push({
      x: -2.36,
      y: stageFloorY + 0.26 + i * 0.36,
      z: 0,
    });
  }
  addInstanced(doorRibGeo, hangarSteelMat, doorRibTransforms);

  // Structural angled steel bay columns & overhead gantry trusses in 2 progressive depth bays
  const ribStrutGeo = new THREE.BoxGeometry(0.08, 0.08, 0.65);
  const louverGeo = new THREE.BoxGeometry(0.04, 0.032, 0.68);
  const louverTransforms: Array<{ x: number; y: number; z: number; rx: number }> = [];

  for (const [bayX, bayZ, bayScale] of [
    [-1.45, 1.62, 0.96],
    [-2.22, 2.02, 1.06],
  ]) {
    for (const side of [-1, 1]) {
      const colZ = side * bayZ;
      // Primary inclined structural column
      addMesh(
        buildChamferedBoxGeometry(0.20 * bayScale, 2.65 * bayScale, 0.22 * bayScale, 0.018),
        hangarSteelMat,
        bayX,
        stageFloorY + 1.24 * bayScale,
        colZ,
        side * 0.07,
        0,
        0
      );
      // Heavy column base plinth
      addMesh(
        buildChamferedBoxGeometry(0.32 * bayScale, 0.18, 0.34 * bayScale, 0.015),
        plinthOuterMat,
        bayX,
        stageFloorY + 0.04,
        colZ
      );
      // Controlled architectural vertical accent strip on inner edge of column
      addMesh(
        new THREE.BoxGeometry(0.014, 1.55 * bayScale, 0.016),
        accentStripMat,
        bayX + 0.105 * bayScale,
        stageFloorY + 1.18 * bayScale,
        colZ - side * 0.06,
        side * 0.07,
        0,
        0,
        false
      );
      // Diagonal knee-brace tying column into overhead gantry
      addMesh(
        ribStrutGeo,
        hangarSteelMat,
        bayX,
        stageFloorY + 1.98 * bayScale,
        colZ - side * 0.32,
        side * 0.62,
        0,
        0
      );
    }

    // Overhead horizontal I-beam gantry truss
    addMesh(
      buildChamferedBoxGeometry(0.18 * bayScale, 0.14 * bayScale, bayZ * 2.22, 0.014),
      hangarBulkheadMat,
      bayX,
      stageFloorY + 2.26 * bayScale,
      0
    );

    // Overhead recessed softbox light fixtures beneath gantry
    for (const lz of [-bayZ * 0.56, 0, bayZ * 0.56]) {
      addMesh(
        new THREE.BoxGeometry(0.14, 0.032, 0.44),
        hangarDarkRecessMat,
        bayX + 0.02,
        stageFloorY + 2.18 * bayScale,
        lz
      );
      addMesh(
        new THREE.BoxGeometry(0.10, 0.012, 0.38),
        studioCeilingFixtureMat,
        bayX + 0.02,
        stageFloorY + 2.162 * bayScale,
        lz,
        0,
        0,
        0,
        false
      );
    }
  }

  // Flanking louvered ventilation bays & tactical equipment crates along outer left/right wings
  for (const side of [-1, 1]) {
    // Angled side bulkhead wall framing the hangar bay
    addMesh(
      new THREE.BoxGeometry(4.4, 2.8, 0.14),
      hangarBulkheadMat,
      -1.85,
      stageFloorY + 1.32,
      side * 2.95,
      0,
      side * 0.12,
      0
    );

    // Louvered exhaust grilles on back flanking bays
    for (let lv = 0; lv < 6; lv++) {
      louverTransforms.push({
        x: -3.72,
        y: stageFloorY + 1.18 + lv * 0.12,
        z: side * 2.08,
        rx: 0.32,
      });
    }

    // Tactical armored equipment locker & supply crate props on the outer deck (kept well clear of center)
    const crateX = -2.45;
    const crateZ = side * 1.62;
    addMesh(
      buildChamferedBoxGeometry(0.46, 0.28, 0.34, 0.016),
      plinthOuterMat,
      crateX,
      stageFloorY + 0.10,
      crateZ,
      0,
      side * 0.22,
      0,
      true
    );
    addMesh(
      new THREE.BoxGeometry(0.48, 0.022, 0.04),
      brushedTrimMat,
      crateX,
      stageFloorY + 0.22,
      crateZ,
      0,
      side * 0.22,
      0
    );
    // Stacked upper pelicase
    addMesh(
      buildChamferedBoxGeometry(0.34, 0.16, 0.24, 0.012),
      hangarSteelMat,
      crateX - 0.02,
      stageFloorY + 0.32,
      crateZ + side * 0.02,
      0,
      side * 0.14,
      0,
      true
    );
  }
  addInstanced(louverGeo, hangarSteelMat, louverTransforms);

  if (lobbyShowcase) {
    // Subtle secondary squad-slot floor marker pad to the operator's flank in Lobby view
    const sideRingGeo = new THREE.RingGeometry(plinthRadius * 0.48, plinthRadius * 0.52, 48);
    sideRingGeo.rotateX(-Math.PI / 2);
    const sideRingMat = new THREE.MeshBasicMaterial({
      color: isKuroOni ? 0xff4d6d : 0xd9a84c,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    addMesh(sideRingGeo, sideRingMat, -0.22, stageFloorY - 0.036, -0.78, 0, 0, 0, false);
  }
}

/**
 * Builds the 3D Technical Weapons Laboratory environment for Armory `WEAPON STAND`.
 * Replaces the bare floating stand inside a dark void with a precision CNC gunsmith
 * workbench, adaptive hydraulic clamp cradle, contact AO shadow, and architectural lab backdrop.
 */
export function buildWeaponsLabEnvironment(
  stageGroup: THREE.Group,
  opts: WeaponsLabOptions
): void {
  const { stageFloorY, weaponSizeZ, accentColor, helpers, standContacts } = opts;
  const { buildChamferedBoxGeometry } = helpers;
  const { addMesh, addInstanced } = createStageBuilder(stageGroup);

  const alloyNormal = getSurfaceNormalTexture('bead_blasted_alloy');
  const alloyRough = getSurfaceRoughnessTexture('bead_blasted_alloy');
  const rubberNormal = getSurfaceNormalTexture('matte_rubber');
  const rubberRough = getSurfaceRoughnessTexture('matte_rubber');
  const deckNormal = getSurfaceNormalTexture('hangar_deck_plate');
  const contactShadowTex = getContactShadowTexture();

  const defaultSpanZ = Math.max(0.32, Math.min(0.92, weaponSizeZ * 0.88));
  const contacts: WeaponStandContacts = standContacts ?? {
    frontZ: -defaultSpanZ * 0.30,
    rearZ: defaultSpanZ * 0.28,
    frontContactY: Math.max(stageFloorY + 0.055, -0.045),
    rearContactY: Math.max(stageFloorY + 0.055, -0.055),
    saddleWidth: 0.056,
    isPistolForm: weaponSizeZ < 0.36,
  };
  const cradleSpanZ = Math.max(
    defaultSpanZ,
    Math.abs(contacts.rearZ - contacts.frontZ) + 0.18
  );
  const cradleWidthX = contacts.isPistolForm ? 0.22 : 0.26;

  // Calibrated Weapons-Lab PBR Materials
  const benchBaseMat = new THREE.MeshStandardMaterial({
    color: 0x101624,
    metalness: 0.78,
    roughness: 0.34,
    normalMap: alloyNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: alloyRough,
  });

  const antiStaticMat = new THREE.MeshStandardMaterial({
    color: 0x141820,
    metalness: 0.05,
    roughness: 0.86,
    normalMap: rubberNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: rubberRough,
  });

  const stanchionMat = new THREE.MeshStandardMaterial({
    color: 0x1e2738,
    metalness: 0.86,
    roughness: 0.26,
    normalMap: alloyNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
  });

  const chromePistonMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ef,
    metalness: 0.96,
    roughness: 0.12,
  });

  const brassBoltMat = new THREE.MeshStandardMaterial({
    color: 0xd49b35,
    metalness: 0.92,
    roughness: 0.22,
  });

  const accentTrimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.25,
  });

  const labWallMat = new THREE.MeshStandardMaterial({
    color: 0x111725,
    metalness: 0.45,
    roughness: 0.62,
    normalMap: deckNormal,
    normalScale: new THREE.Vector2(0.30, 0.30),
  });

  const labPilasterMat = new THREE.MeshStandardMaterial({
    color: 0x1a2335,
    metalness: 0.72,
    roughness: 0.38,
    normalMap: alloyNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
  });

  const labSoftboxMat = new THREE.MeshBasicMaterial({
    color: 0xe6f2ff,
    transparent: true,
    opacity: 0.82,
  });

  // ============================================================================
  // 1. PRECISION CNC GUNSMITH WORKBENCH & ANTI-STATIC MAT
  // ============================================================================
  // Extended architectural bench tabletop beneath the cradle
  addMesh(
    buildChamferedBoxGeometry(1.15, 0.036, 2.25, 0.012),
    benchBaseMat,
    -0.12,
    stageFloorY - 0.056,
    0,
    0,
    0,
    0,
    true
  );

  // Recessed matte rubber anti-static gunsmith work mat
  addMesh(
    new THREE.BoxGeometry(cradleWidthX * 1.95, 0.008, cradleSpanZ * 1.38),
    antiStaticMat,
    0,
    stageFloorY - 0.036,
    0,
    0,
    0,
    0,
    true
  );

  // Lower heavy chamfered CNC cradle base deck + stepped upper rail deck
  addMesh(
    buildChamferedBoxGeometry(cradleWidthX * 1.12, 0.022, cradleSpanZ * 1.06, 0.005),
    benchBaseMat,
    0,
    stageFloorY - 0.022,
    0,
    0,
    0,
    0,
    true
  );
  addMesh(
    buildChamferedBoxGeometry(cradleWidthX * 0.84, 0.015, cradleSpanZ * 0.94, 0.004),
    stanchionMat,
    0,
    stageFloorY - 0.005,
    0,
    0,
    0,
    0,
    true
  );

  // Soft AO contact shadow beneath the weapon on the work mat
  const shadowGeo = new THREE.PlaneGeometry(cradleWidthX * 1.45, cradleSpanZ * 1.25);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  addMesh(shadowGeo, shadowMat, 0, stageFloorY - 0.031, 0, 0, 0, 0, false);

  // Central angled diagnostic calibration plaque on front-right (+X)
  addMesh(
    buildChamferedBoxGeometry(0.030, 0.024, cradleSpanZ * 0.34, 0.004),
    stanchionMat,
    cradleWidthX * 0.46,
    stageFloorY - 0.006,
    0,
    0,
    0,
    -0.38
  );
  addMesh(
    new THREE.BoxGeometry(0.0035, 0.012, cradleSpanZ * 0.28),
    accentTrimMat,
    cradleWidthX * 0.515,
    stageFloorY - 0.002,
    0,
    0,
    0,
    -0.38,
    false
  );

  // Perimeter accent rail strips + corner clamp cleats
  for (const sideX of [-1, 1]) {
    addMesh(
      new THREE.BoxGeometry(0.0045, 0.0035, cradleSpanZ * 0.88),
      accentTrimMat,
      sideX * (cradleWidthX * 0.42),
      stageFloorY + 0.002,
      0,
      0,
      0,
      0,
      false
    );
    for (const endZ of [-1, 1]) {
      addMesh(
        buildChamferedBoxGeometry(0.032, 0.026, 0.042, 0.004),
        stanchionMat,
        sideX * (cradleWidthX * 0.46),
        stageFloorY - 0.014,
        endZ * (cradleSpanZ * 0.42)
      );
    }
  }

  // ============================================================================
  // 2. DUAL DIMENSION-AWARE ARTICULATED HYDRAULIC VISE STANCHIONS
  //    Each stanchion extends vertically to the exact underside contact height
  //    of the firearm so Pistols, SMGs, ARs, Shotguns, Snipers & Launchers sit
  //    physically inside padded elastomer U-clamps with ZERO floating gap.
  //    Grouped inside WEAPON_STAND_STANCHIONS so holding hands cleanly hides them.
  // ============================================================================
  const stanchionGroup = new THREE.Group();
  stanchionGroup.name = 'WEAPON_STAND_STANCHIONS';
  stageGroup.add(stanchionGroup);
  const { addMesh: addStanchionMesh } = createStageBuilder(stanchionGroup);

  const stanchionSpecs = [
    {
      name: 'FRONT',
      suppZ: contacts.frontZ,
      contactY: contacts.frontContactY,
      dirZ: -1,
    },
    {
      name: 'REAR',
      suppZ: contacts.rearZ,
      contactY: contacts.rearContactY,
      dirZ: 1,
    },
  ];
  const baseDeckY = stageFloorY + 0.012;
  const saddleHalfW = Math.max(0.018, Math.min(0.044, contacts.saddleWidth * 0.5 + 0.005));
  const saddleFloorThickness = 0.010;
  const jawHeight = contacts.isPistolForm ? 0.018 : 0.022;
  const saddleDepthZ = contacts.isPistolForm ? 0.028 : 0.038;

  for (const spec of stanchionSpecs) {
    const { suppZ, contactY, dirZ } = spec;
    // Inner top face of the elastomer saddle floor touches the exact firearm underside (`contactY`)
    const saddleCenterY = Math.max(baseDeckY + 0.022, contactY - saddleFloorThickness * 0.5 + 0.0015);
    const totalLiftH = Math.max(0.024, saddleCenterY - baseDeckY);
    const lowerCylH = totalLiftH * 0.54;
    const upperPistonH = Math.max(0.014, totalLiftH - lowerCylH + 0.012);

    // Base clevis block + brass locking bolt seated flush on the CNC benchtop
    const clevis = addStanchionMesh(
      buildChamferedBoxGeometry(0.046, 0.020, 0.048, 0.004),
      stanchionMat,
      0,
      stageFloorY + 0.007,
      suppZ
    );
    clevis.name = `STAND_BASE_${spec.name}`;
    const pivotBoltGeo = new THREE.CylinderGeometry(0.0062, 0.0062, 0.052, 14);
    pivotBoltGeo.rotateZ(Math.PI / 2);
    addStanchionMesh(pivotBoltGeo, brassBoltMat, 0, stageFloorY + 0.011, suppZ);

    // Vertical CNC lower hydraulic sleeve
    addStanchionMesh(
      buildChamferedBoxGeometry(0.024, lowerCylH, 0.026, 0.003),
      stanchionMat,
      0,
      baseDeckY + lowerCylH * 0.5,
      suppZ
    );
    // Machined brass hydraulic lock collar
    addStanchionMesh(
      buildChamferedBoxGeometry(0.029, 0.008, 0.030, 0.002),
      brassBoltMat,
      0,
      baseDeckY + lowerCylH,
      suppZ
    );
    // Telescoping polished chrome piston rod rising straight into the U-clamp saddle
    const rodGeo = new THREE.CylinderGeometry(0.0065, 0.0065, upperPistonH, 14);
    addStanchionMesh(
      rodGeo,
      chromePistonMat,
      0,
      baseDeckY + lowerCylH + upperPistonH * 0.5 - 0.004,
      suppZ
    );
    // Secondary offset stabilization damper strut
    const dampGeo = new THREE.CylinderGeometry(0.0034, 0.0034, totalLiftH * 0.90, 10);
    addStanchionMesh(
      dampGeo,
      chromePistonMat,
      0.015,
      baseDeckY + totalLiftH * 0.45,
      suppZ + dirZ * 0.006
    );

    // Upper U-clamp saddle directly cradling the firearm underside at `contactY`
    const saddleMesh = addStanchionMesh(
      buildChamferedBoxGeometry(saddleHalfW * 2 + 0.014, saddleFloorThickness, saddleDepthZ, 0.0025),
      stanchionMat,
      0,
      saddleCenterY,
      suppZ
    );
    saddleMesh.name = `STAND_SADDLE_${spec.name}`;
    // Rubberized non-marring contact liner pad on the saddle floor
    addStanchionMesh(
      buildChamferedBoxGeometry(saddleHalfW * 2 - 0.002, 0.004, saddleDepthZ * 0.90, 0.001),
      antiStaticMat,
      0,
      saddleCenterY + saddleFloorThickness * 0.5 + 0.0005,
      suppZ
    );
    // Left & right elastomer cheek jaws hugging the receiver/handguard/frame flanks
    for (const jawSide of [-1, 1]) {
      addStanchionMesh(
        buildChamferedBoxGeometry(0.0085, jawHeight, saddleDepthZ * 0.88, 0.002),
        antiStaticMat,
        jawSide * (saddleHalfW + 0.003),
        saddleCenterY + jawHeight * 0.5 + 0.002,
        suppZ
      );
    }
    // Restrained lock indicator strip on outer saddle flank
    addStanchionMesh(
      new THREE.BoxGeometry(0.003, 0.0045, saddleDepthZ * 0.52),
      accentTrimMat,
      saddleHalfW + 0.0085,
      saddleCenterY,
      suppZ,
      0,
      0,
      0,
      false
    );

    // Braided telemetry conduit routed cleanly from bench deck to saddle
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cradleWidthX * 0.34, stageFloorY - 0.004, dirZ * 0.04),
      new THREE.Vector3(cradleWidthX * 0.38, stageFloorY + 0.014, suppZ * 0.62),
      new THREE.Vector3(saddleHalfW * 0.6, Math.max(stageFloorY + 0.018, saddleCenterY - 0.014), suppZ),
    ]);
    const cableGeo = new THREE.TubeGeometry(cableCurve, 14, 0.0032, 8, false);
    addStanchionMesh(cableGeo, antiStaticMat, 0, 0, 0);
  }

  // ============================================================================
  // 3. ARCHITECTURAL WEAPONS LABORATORY BACKDROP (-X DEPTH PLANE + SIDE WINGS)
  // ============================================================================
  // Placed at x = -1.24 so technical ballistic wall panels & equipment are crisply legible behind the firearm
  addMesh(
    new THREE.BoxGeometry(0.12, 2.2, 4.8),
    labWallMat,
    -1.26,
    stageFloorY + 0.72,
    0,
    0,
    0,
    0,
    true
  );

  // Recessed acoustic ballistic wall bays & brushed-steel technical pilasters
  const pilasterGeo = buildChamferedBoxGeometry(0.085, 2.15, 0.10, 0.012);
  const pilasterTransforms: Array<{ x: number; y: number; z: number }> = [];
  for (const pz of [-1.45, -0.72, 0.0, 0.72, 1.45]) {
    pilasterTransforms.push({ x: -1.19, y: stageFloorY + 0.72, z: pz });
  }
  addInstanced(pilasterGeo, labPilasterMat, pilasterTransforms);

  // Horizontal technical calibration rails & subtle gunsmith tool pegboard panels
  addMesh(
    new THREE.BoxGeometry(0.055, 0.032, 3.2),
    labPilasterMat,
    -1.18,
    stageFloorY + 0.34,
    0
  );
  addMesh(
    new THREE.BoxGeometry(0.055, 0.032, 3.2),
    labPilasterMat,
    -1.18,
    stageFloorY + 0.90,
    0
  );
  addMesh(
    new THREE.BoxGeometry(0.008, 0.007, 2.8),
    accentTrimMat,
    -1.15,
    stageFloorY + 0.34,
    0,
    0,
    0,
    0,
    false
  );
  // Subtle machined equipment cabinets on far left & right of lab backdrop
  for (const sideZ of [-1, 1]) {
    addMesh(
      buildChamferedBoxGeometry(0.28, 0.85, 0.56, 0.012),
      labPilasterMat,
      -1.08,
      stageFloorY + 0.38,
      sideZ * 1.12
    );
    addMesh(
      new THREE.BoxGeometry(0.01, 0.012, 0.44),
      accentTrimMat,
      -0.935,
      stageFloorY + 0.72,
      sideZ * 1.12,
      0,
      0,
      0,
      false
    );
  }

  // Overhead laboratory studio lightbar gantry casting crisp technical reflections
  addMesh(
    buildChamferedBoxGeometry(0.14, 0.055, 2.2, 0.01),
    labPilasterMat,
    -0.42,
    stageFloorY + 1.05,
    0
  );
  addMesh(
    new THREE.BoxGeometry(0.085, 0.012, 1.95),
    labSoftboxMat,
    -0.42,
    stageFloorY + 1.018,
    0,
    0,
    0,
    0,
    false
  );
}
