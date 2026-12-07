import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchStaticOptions {
  /**
   * Names of Object3D subtrees that MUST remain unbatched and untouched
   * (e.g. animated weapon parts, sight glass, muzzle flash, sockets, skinned hands).
   */
  skipNames?: ReadonlySet<string>;
  /**
   * Optional predicate returning true if a node (and its subtree) must be skipped.
   */
  shouldSkipObject?: (obj: THREE.Object3D) => boolean;
  /**
   * When true, skips invisible subtrees rather than baking them in. Default: true.
   */
  skipInvisible?: boolean;
  /**
   * Prefix for generated batched mesh names.
   */
  namePrefix?: string;
  /**
   * When true, keeps distinct firearm skin zones (upper, lower, handguard, stock,
   * magazine, barrel, grip, optic) in separate material buckets and stamps
   * `userData.__skinZone` on each resulting mesh for multi-zone PBR finishes.
   */
  groupBySkinZone?: boolean;
}

export type WeaponSkinZone =
  | 'upper'
  | 'lower'
  | 'handguard'
  | 'stock'
  | 'magazine'
  | 'barrel'
  | 'grip'
  | 'optic';

function classifyWeaponSkinZone(obj: THREE.Object3D, root: THREE.Object3D): WeaponSkinZone {
  if (typeof obj.userData?.__skinZone === 'string') {
    return obj.userData.__skinZone as WeaponSkinZone;
  }

  let combined = '';
  let cur: THREE.Object3D | null = obj;
  let depth = 0;
  while (cur && cur !== root && depth < 6) {
    if (cur.name) combined += ` ${cur.name}`;
    cur = cur.parent;
    depth++;
  }
  const u = combined.toUpperCase();

  if (
    u.includes('PISTOLGRIP') ||
    u.includes('PISTOL_GRIP') ||
    u.includes('FOREGRIP') ||
    u.includes('GRIP') ||
    u.includes('BUTTPAD') ||
    u.includes('BUTT_PAD') ||
    u.includes('RUBBER')
  ) {
    return 'grip';
  }
  if (
    u.includes('OPTIC') ||
    u.includes('SIGHT') ||
    u.includes('SCOPE') ||
    u.includes('REFLEX') ||
    u.includes('HOLO') ||
    u.includes('EOTECH') ||
    u.includes('CARRYHANDLE') ||
    u.includes('CARRY_HANDLE')
  ) {
    return 'optic';
  }
  if (u.includes('MAG') && !u.includes('WELL') && !u.includes('RELEASE')) {
    return 'magazine';
  }
  if (
    u.includes('HANDGUARD') ||
    u.includes('FOREND') ||
    u.includes('BEAK') ||
    u.includes('SHROUD') ||
    u.includes('WOOD') ||
    u.includes('QUADRAIL') ||
    u.includes('HEATSHIELD') ||
    u.includes('MLOK') ||
    u.includes('RIS')
  ) {
    return 'handguard';
  }
  if (
    u.includes('STOCK') ||
    u.includes('CHEEK') ||
    u.includes('PDW') ||
    u.includes('UGG') ||
    u.includes('BUFFER') ||
    u.includes('BUTT')
  ) {
    return 'stock';
  }
  if (
    u.includes('BARREL') ||
    u.includes('MUZZLE') ||
    u.includes('BRAKE') ||
    u.includes('FLASH') ||
    u.includes('SUPPRESSOR') ||
    u.includes('GASBLOCK') ||
    u.includes('GASTUBE') ||
    u.includes('GAS_BLOCK') ||
    u.includes('GAS_TUBE') ||
    u.includes('BOLT') ||
    u.includes('CHARGING') ||
    u.includes('TRIGGER_SHOE') ||
    u.includes('SELECTOR')
  ) {
    return 'barrel';
  }
  if (
    u.includes('LOWER') ||
    u.includes('MAGWELL') ||
    u.includes('FLAREDMAG') ||
    u.includes('TRIGGERGUARD')
  ) {
    return 'lower';
  }
  return 'upper';
}

export interface BatchStaticResult {
  originalMeshCount: number;
  batchedMeshCount: number;
  drawCallsSaved: number;
}

const DEFAULT_WEAPON_SKIP_NAMES = new Set<string>([
  'OPTIC',
  'OPTIC_PART',
  'SIGHT_PICTURE',
  'SIGHT_LENS',
  'RETICLE_GLASS',
  'OPTIC_GLASS',
  'SCOPE_GLASS',
  'SCOPE_LENS',
  'HOLO_GLASS',
  'REFLEX_GLASS',
  'RETICLE_DOT',
  'RETICLE_RING',
  'RETICLE_GLASS_RING',
  'RETICLE_CROSS_H',
  'RETICLE_CROSS_V',
  'MAGAZINE',
  'BOLT_OR_PUMP',
  'TRIGGER_ASSEMBLY',
  'TRIGGER_SHOE',
  'RECEIVER_SPLIT_SEAM',
  'MUZZLE_EFFECT_ORIGIN',
  'RIGHT_HAND',
  'LEFT_HAND',
  'RIGHT_FOREARM',
  'LEFT_FOREARM',
  'ULTRA_LEGENDARY_ATTACHMENTS',
  'SHARED_SKIN_TRIM_ATTACHMENTS',
  'RightHandGripSocket',
  'LeftHandGuardSocket',
  'ShoulderStockSocket',
  'MuzzleReference',
  'SightReference',
  'WeaponRoot',
  'RightHandGrip',
  'LeftHandGrip',
  'StockContact',
  'MuzzleSocket',
  'MagazineSocket',
  'OpticSocket',
]);

const _rootInvMatrix = new THREE.Matrix4();
const _relMatrix = new THREE.Matrix4();

function hasProtectedWeaponLeafName(name: string): boolean {
  if (!name) return false;
  const u = name.toUpperCase();
  return (
    u.includes('FRONT_POST') ||
    u.includes('BEAD_SIGHT') ||
    u.includes('SIGHT_DOT') ||
    u.includes('TRITIUM') ||
    u.includes('GLASS') ||
    u.includes('LENS') ||
    u.includes('RETICLE')
  );
}

/**
 * Normalizes a list of geometries so `mergeGeometries` can combine them reliably:
 * - Converts indexed/non-indexed mismatch to non-indexed.
 * - Drops extra attributes not present across the bucket, or fills safe defaults for `uv` / `normal` / `color`.
 */
function normalizeGeometriesForMerge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  let hasIndexed = false;
  let hasNonIndexed = false;
  let anyNormal = false;
  let anyUv = false;
  let anyColor = false;

  for (let i = 0; i < geos.length; i++) {
    const g = geos[i];
    if (g.index) hasIndexed = true;
    else hasNonIndexed = true;
    if (g.attributes.normal) anyNormal = true;
    if (g.attributes.uv) anyUv = true;
    if (g.attributes.color) anyColor = true;
  }

  const forceNonIndexed = hasIndexed && hasNonIndexed;
  const normalized: THREE.BufferGeometry[] = [];

  for (let i = 0; i < geos.length; i++) {
    let g = geos[i];
    if (forceNonIndexed && g.index) {
      const nonIdx = g.toNonIndexed();
      g.dispose();
      g = nonIdx;
    }

    const pos = g.attributes.position;
    if (!pos || pos.count === 0) {
      g.dispose();
      continue;
    }

    if (anyNormal && !g.attributes.normal) {
      g.computeVertexNormals();
    }
    if (anyUv && !g.attributes.uv) {
      const uvs = new Float32Array(pos.count * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    if (anyColor && !g.attributes.color) {
      const cols = new Float32Array(pos.count * 3);
      cols.fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }

    // Keep only the canonical attribute subset supported across the entire bucket
    const allowed = new Set<string>(['position']);
    if (anyNormal) allowed.add('normal');
    if (anyUv) allowed.add('uv');
    if (anyColor) allowed.add('color');

    for (const attrName of Object.keys(g.attributes)) {
      if (!allowed.has(attrName)) {
        g.deleteAttribute(attrName);
      }
    }

    // Ensure non-interleaved standard Float32BufferAttribute for merge safety
    for (const attrName of allowed) {
      const attr = g.attributes[attrName];
      if (!attr) continue;
      if ((attr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
        const itemSize = attr.itemSize;
        const arr = new Float32Array(attr.count * itemSize);
        for (let k = 0; k < attr.count; k++) {
          arr[k * itemSize] = attr.getX(k);
          if (itemSize > 1) arr[k * itemSize + 1] = attr.getY(k);
          if (itemSize > 2) arr[k * itemSize + 2] = attr.getZ(k);
          if (itemSize > 3) arr[k * itemSize + 3] = attr.getW(k);
        }
        g.setAttribute(attrName, new THREE.BufferAttribute(arr, itemSize));
      }
    }

    normalized.push(g);
  }

  return normalized;
}

/**
 * Merges static non-animated `THREE.Mesh` descendants of `root` grouped by exact
 * `(material, castShadow, receiveShadow, renderOrder[, skinZone])` key into minimal batched draw calls.
 *
 * Strictly preserves:
 * - World-accurate baked local transforms relative to `root`.
 * - Exact material references (so material-driven skins, hit flashes, and emissive pulses keep working).
 * - SkinnedMeshes, InstancedMeshes, protected named subtrees, and non-mesh empty sockets.
 */
export function batchStaticGroupByMaterial(
  root: THREE.Object3D,
  options: BatchStaticOptions = {}
): BatchStaticResult {
  const skipInvisible = options.skipInvisible ?? true;
  const skipNames = options.skipNames;
  const shouldSkipObject = options.shouldSkipObject;
  const namePrefix = options.namePrefix || 'BATCHED_STATIC';
  const groupBySkinZone = options.groupBySkinZone ?? false;

  root.updateWorldMatrix(true, true);
  _rootInvMatrix.copy(root.matrixWorld).invert();

  interface BucketEntry {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    skinZone?: WeaponSkinZone;
    meshes: THREE.Mesh[];
  }

  const buckets = new Map<string, BucketEntry>();
  const matIds = new Map<THREE.Material, number>();
  let nextMatId = 1;

  const collect = (obj: THREE.Object3D, isRoot: boolean) => {
    if (!isRoot) {
      if (skipInvisible && !obj.visible) return;
      if (skipNames && obj.name && skipNames.has(obj.name)) return;
      if (obj.userData?.__noBatch || obj.userData?.__ultraAnimRole) return;
      if (shouldSkipObject && shouldSkipObject(obj)) return;
    }

    if (
      !isRoot &&
      obj instanceof THREE.Mesh &&
      !(obj instanceof THREE.SkinnedMesh) &&
      !(obj instanceof THREE.InstancedMesh)
    ) {
      const mat = obj.material;
      // Only batch single-material meshes with valid geometry
      if (
        mat &&
        !Array.isArray(mat) &&
        obj.geometry &&
        obj.geometry.attributes?.position &&
        obj.geometry.attributes.position.count > 0 &&
        !obj.geometry.morphAttributes?.position?.length
      ) {
        let mId = matIds.get(mat);
        if (!mId) {
          mId = nextMatId++;
          matIds.set(mat, mId);
        }
        const skinZone = groupBySkinZone ? classifyWeaponSkinZone(obj, root) : undefined;
        const key = `${mId}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${obj.renderOrder}|${skinZone ?? ''}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            material: mat,
            castShadow: obj.castShadow,
            receiveShadow: obj.receiveShadow,
            renderOrder: obj.renderOrder,
            skinZone,
            meshes: [],
          };
          buckets.set(key, bucket);
        }
        bucket.meshes.push(obj);
      }
    }

    for (let i = 0; i < obj.children.length; i++) {
      collect(obj.children[i], false);
    }
  };

  collect(root, true);

  let originalMeshCount = 0;
  let batchedMeshCount = 0;

  for (const bucket of buckets.values()) {
    // Only worth merging when 2 or more meshes share the exact bucket
    if (bucket.meshes.length < 2) {
      if (bucket.skinZone && bucket.meshes[0]) {
        bucket.meshes[0].userData.__skinZone = bucket.skinZone;
      }
      originalMeshCount += bucket.meshes.length;
      batchedMeshCount += bucket.meshes.length;
      continue;
    }

    const clonedGeos: THREE.BufferGeometry[] = [];
    const validMeshes: THREE.Mesh[] = [];

    for (let i = 0; i < bucket.meshes.length; i++) {
      const mesh = bucket.meshes[i];
      _relMatrix.multiplyMatrices(_rootInvMatrix, mesh.matrixWorld);
      const cloned = mesh.geometry.clone();
      cloned.applyMatrix4(_relMatrix);
      clonedGeos.push(cloned);
      validMeshes.push(mesh);
    }

    const normalized = normalizeGeometriesForMerge(clonedGeos);
    if (normalized.length < 2) {
      for (const g of normalized) g.dispose();
      originalMeshCount += validMeshes.length;
      batchedMeshCount += validMeshes.length;
      continue;
    }

    const merged = mergeGeometries(normalized, false);
    for (const g of normalized) g.dispose();

    if (!merged) {
      originalMeshCount += validMeshes.length;
      batchedMeshCount += validMeshes.length;
      continue;
    }

    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const batchedMesh = new THREE.Mesh(merged, bucket.material);
    batchedMesh.name = bucket.skinZone
      ? `${namePrefix}_${bucket.skinZone}_${batchedMeshCount}`
      : `${namePrefix}_${batchedMeshCount}`;
    batchedMesh.castShadow = bucket.castShadow;
    batchedMesh.receiveShadow = bucket.receiveShadow;
    batchedMesh.renderOrder = bucket.renderOrder;
    batchedMesh.userData.__batchedGeometry = true;
    if (bucket.skinZone) {
      batchedMesh.userData.__skinZone = bucket.skinZone;
    }

    // Remove original unbatched meshes (leaving any non-mesh children like sockets re-parented if needed)
    for (let i = 0; i < validMeshes.length; i++) {
      const m = validMeshes[i];
      if (m.children.length > 0 && m.parent) {
        // Preserve any non-mesh child nodes (sockets, mounts) by re-parenting cleanly before removing mesh
        m.updateWorldMatrix(true, false);
        while (m.children.length > 0) {
          m.parent.attach(m.children[0]);
        }
      }
      if (m.parent) {
        m.parent.remove(m);
      }
    }

    root.add(batchedMesh);
    originalMeshCount += validMeshes.length;
    batchedMeshCount += 1;
  }

  // Prune empty non-named structural groups left behind after removing merged meshes
  pruneEmptyAnonymousGroups(root, skipNames);

  return {
    originalMeshCount,
    batchedMeshCount,
    drawCallsSaved: Math.max(0, originalMeshCount - batchedMeshCount),
  };
}

function pruneEmptyAnonymousGroups(root: THREE.Object3D, skipNames?: ReadonlySet<string>): void {
  for (let i = root.children.length - 1; i >= 0; i--) {
    const child = root.children[i];
    if (skipNames && child.name && skipNames.has(child.name)) continue;
    if (child.type === 'Group' && child.children.length > 0) {
      pruneEmptyAnonymousGroups(child, skipNames);
    }
    if (
      child.type === 'Group' &&
      child.children.length === 0 &&
      !child.name &&
      Object.keys(child.userData).length === 0
    ) {
      root.remove(child);
    }
  }
}

const TP_WEAPON_SKIP_NAMES = new Set<string>([
  'MAGAZINE',
  'BOLT_OR_PUMP',
  'MUZZLE_EFFECT_ORIGIN',
  'RIGHT_HAND',
  'LEFT_HAND',
  'RIGHT_FOREARM',
  'LEFT_FOREARM',
  'ULTRA_LEGENDARY_ATTACHMENTS',
  'SHARED_SKIN_TRIM_ATTACHMENTS',
  'RightHandGripSocket',
  'LeftHandGuardSocket',
  'ShoulderStockSocket',
  'MuzzleReference',
  'SightReference',
  'WeaponRoot',
  'RightHandGrip',
  'LeftHandGrip',
  'StockContact',
  'MuzzleSocket',
  'MagazineSocket',
  'OpticSocket',
]);

/**
 * High-impact static assembly batcher tailored for OPERATION ZERO weapons.
 *
 * - Collapses 120–180 static gun sub-parts (rail teeth, pins, receiver plates, barrels, stocks)
 *   into ~6–12 material-grouped draw calls per weapon.
 * - Preserves `MAGAZINE`, `BOLT_OR_PUMP`, `OPTIC`, `SIGHT_PICTURE`, `MUZZLE_EFFECT_ORIGIN`,
 *   `RIGHT_HAND`, `LEFT_HAND`, iron-sight tritium beads, and ALL hand/muzzle/optic sockets.
 * - Fully compatible with `applyWeaponSkinToGroup` (including all Ultra Legendary animated skins).
 */
export function batchStaticWeaponAssemblies(
  weaponRoot: THREE.Group,
  aggressiveThirdPerson = false
): BatchStaticResult {
  const skipLeafCheck = (obj: THREE.Object3D): boolean => {
    if (hasProtectedWeaponLeafName(obj.name)) return true;
    return false;
  };

  let totalOrig = 0;
  let totalBatched = 0;

  // 1. Batch internal static meshes inside moving sub-assemblies independently so they still animate as a unit
  for (const movingName of ['MAGAZINE', 'BOLT_OR_PUMP']) {
    const sub = weaponRoot.getObjectByName(movingName);
    if (sub && sub.children.length >= 2) {
      const res = batchStaticGroupByMaterial(sub, {
        skipInvisible: true,
        shouldSkipObject: skipLeafCheck,
        namePrefix: `BATCH_${movingName}`,
      });
      totalOrig += res.originalMeshCount;
      totalBatched += res.batchedMeshCount;
    }
  }

  // 2. Batch static weapon receiver / barrel / stock / grip assemblies
  if (aggressiveThirdPerson) {
    // For 3rd-person held bot/remote weapons, batch ALL static receiver+barrel+stock+grip+optic parts together by material
    const res = batchStaticGroupByMaterial(weaponRoot, {
      skipNames: TP_WEAPON_SKIP_NAMES,
      skipInvisible: true,
      namePrefix: 'BATCH_TP_WEAPON',
    });
    totalOrig += res.originalMeshCount;
    totalBatched += res.batchedMeshCount;
  } else {
    // For 1st-person viewmodels, batch static receiver+barrel+stock+grip into material buckets
    // while keeping OPTIC, SIGHT_PICTURE, MAGAZINE, BOLT_OR_PUMP, HANDS, and sockets 100% separate
    const res = batchStaticGroupByMaterial(weaponRoot, {
      skipNames: DEFAULT_WEAPON_SKIP_NAMES,
      skipInvisible: true,
      shouldSkipObject: skipLeafCheck,
      namePrefix: 'BATCH_FP_WEAPON',
      groupBySkinZone: true,
    });
    totalOrig += res.originalMeshCount;
    totalBatched += res.batchedMeshCount;
  }

  return {
    originalMeshCount: totalOrig,
    batchedMeshCount: totalBatched,
    drawCallsSaved: Math.max(0, totalOrig - totalBatched),
  };
}
