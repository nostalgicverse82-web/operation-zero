import * as THREE from 'three';

/**
 * OPERATION ZERO — TRUE 3D MULTI-STATION LOFT & HARD-SURFACE SCULPTING ENGINE
 *
 * Replaces flat 2D slab extrusions (`ExtrudeGeometry` walls) with genuine 3D
 * multi-station lofted meshes supporting:
 *  - Arbitrary cross-section morphing along weapon Z (or curved 3D spines)
 *  - Crease-angle smooth/hard normal splitting (buttery smooth curves + sharp CNC bevels)
 *  - Continuous arc-length UV unwrapping (zero stretching along longitudinal grains)
 *  - Optional subtle baked vertex AO for mechanical seams & undercuts
 *  - Cached BufferGeometries for zero runtime allocation
 *
 * Weapon Local Coordinates:
 *   -Z = muzzle forward, +Z = buttstock rear, +Y = up, +X = right
 */

const loftGeoCache = new Map<string, THREE.BufferGeometry>();

export interface LoftStation {
  /** Longitudinal position along Z (or parametric spine if spinePos given) */
  z: number;
  /** Optional 3D spine center offset [x, y] */
  offsetX?: number;
  offsetY?: number;
  /** Cross-section ring vertices in local [x, y] (counter-clockwise looking down +Z) */
  ring: Array<[number, number]>;
  /** Optional per-station vertex AO multiplier (0.55..1.0, default 1.0) */
  ao?: number;
}

export interface LoftOptions {
  /** Crease angle in degrees: edges sharper than this get crisp hard normals (default 44) */
  creaseAngleDeg?: number;
  /** Close front/rear endcaps (default true) */
  capStart?: boolean;
  capEnd?: boolean;
  /** UV world tiling scale in meters (default 0.22) */
  tileMeters?: number;
  /** Subtle beveled inset on endcaps for realistic chamfered edges (default 0.0018) */
  capBevel?: number;
}

/**
 * Generates a super-ellipse / chamfered-rectangle cross-section ring with `segsPerCorner`
 * smoothness. `topTaper` narrows the top width relative to the bottom (trapezoid/dome).
 */
export function makeContouredRing(
  halfW: number,
  yBottom: number,
  yTop: number,
  opts?: {
    topBevel?: number;
    bottomBevel?: number;
    topTaper?: number;
    bottomTaper?: number;
    domeHeight?: number;
    sideBulge?: number;
    samples?: number;
  }
): Array<[number, number]> {
  const n = Math.max(12, opts?.samples ?? 24);
  const topTaper = opts?.topTaper ?? 1.0;
  const botTaper = opts?.bottomTaper ?? 1.0;
  const dome = opts?.domeHeight ?? 0;
  const bulge = opts?.sideBulge ?? 0;
  const topBev = THREE.MathUtils.clamp(opts?.topBevel ?? 0.24, 0.04, 0.48);
  const botBev = THREE.MathUtils.clamp(opts?.bottomBevel ?? 0.22, 0.04, 0.48);
  const cy = (yBottom + yTop) * 0.5;
  const hy = Math.max(0.002, (yTop - yBottom) * 0.5);

  const ring: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const theta = (i / n) * Math.PI * 2;
    const ca = Math.cos(theta);
    const sa = Math.sin(theta);
    // Super-ellipse shaping: sharper corners for small bevel, rounder for large bevel
    const isTop = sa >= 0;
    const bev = isTop ? topBev : botBev;
    // Map bevel 0.04..0.48 -> superellipse exponent 5.5..2.0
    const exp = THREE.MathUtils.lerp(5.2, 2.0, (bev - 0.04) / 0.44);
    const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / exp);
    const sy = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / exp);

    const verticalFrac = (sy + 1) * 0.5; // 0 at bottom, 1 at top
    const widthScale = THREE.MathUtils.lerp(botTaper, topTaper, verticalFrac);
    const midFactor = Math.max(0, 1 - sy * sy);

    const x = sx * halfW * widthScale + Math.sign(sx) * bulge * midFactor;
    let y = cy + sy * hy;
    if (isTop && dome > 0) {
      // Smooth cylindrical dome across upper arch
      y += dome * Math.pow(Math.max(0, sa), 1.4);
    }
    ring.push([x, y]);
  }
  return ring;
}

/**
 * Generates an octagonal/chamfered tactical handguard cross-section ring (e.g. M-LOK / RIS II / KeyMod).
 */
export function makeOctagonalRing(
  halfW: number,
  yBottom: number,
  yTop: number,
  chamferFrac = 0.28,
  samples = 24
): Array<[number, number]> {
  const cy = (yBottom + yTop) * 0.5;
  const hy = Math.max(0.002, (yTop - yBottom) * 0.5);
  const cx = halfW * (1 - chamferFrac);
  const cpy = hy * (1 - chamferFrac);
  // 8 base corners in CCW order starting at right-mid-low
  const corners: Array<[number, number]> = [
    [halfW, cy - cpy],
    [halfW, cy + cpy],
    [cx, yTop],
    [-cx, yTop],
    [-halfW, cy + cpy],
    [-halfW, cy - cpy],
    [-cx, yBottom],
    [cx, yBottom],
  ];
  return resampleClosedPolygon(corners, samples);
}

/**
 * Generates an anatomical ergonomic teardrop/ovoid pistol-grip cross-section ring
 * (narrower rear backstrap, contoured palmswell mid-flank, sculpted front finger groove).
 */
export function makeErgonomicGripRing(
  halfW: number,
  frontZ: number,
  backZ: number,
  samples = 20
): Array<[number, number]> {
  // Returns [x, z] in grip cross-section (caller maps to 3D loft along grip axis)
  const cz = (frontZ + backZ) * 0.5;
  const hz = Math.max(0.003, Math.abs(backZ - frontZ) * 0.5);
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Slightly fuller rear palm swell, narrower front finger ridge
    const swell = sa > 0 ? 1.0 + 0.14 * sa : 0.86 + 0.14 * (1 + sa);
    const x = ca * halfW * swell;
    const y = cz + sa * hz;
    ring.push([x, y]);
  }
  return ring;
}

/**
 * Resamples any closed 2D polygon cleanly to `targetCount` evenly spaced vertices
 * so arbitrary profiles can morph seamlessly into each other across loft stations.
 */
export function resampleClosedPolygon(
  pts: Array<[number, number]>,
  targetCount: number
): Array<[number, number]> {
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLens.push(d);
    total += d;
  }
  if (total < 1e-6) return pts;
  const out: Array<[number, number]> = [];
  for (let k = 0; k < targetCount; k++) {
    const targetDist = (k / targetCount) * total;
    let accum = 0;
    for (let i = 0; i < pts.length; i++) {
      const len = segLens[i];
      if (accum + len >= targetDist || i === pts.length - 1) {
        const t = len > 1e-6 ? THREE.MathUtils.clamp((targetDist - accum) / len, 0, 1) : 0;
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        break;
      }
      accum += len;
    }
  }
  return out;
}

/**
 * Computes crease-angle-aware smooth/hard normals on a non-indexed BufferGeometry:
 * Triangles sharing a vertex position whose face normals differ by less than
 * `creaseAngleDeg` receive area-weighted smooth normals; sharper edges remain crisp!
 */
export function computeCreaseNormals(
  geo: THREE.BufferGeometry,
  creaseAngleDeg = 44
): void {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) {
    // Copy attributes back onto geo so caller receives crease-split geo in place
    geo.setIndex(null);
    for (const name of Object.keys(nonIndexed.attributes)) {
      geo.setAttribute(name, nonIndexed.attributes[name]);
    }
  }
  const pos = geo.getAttribute('position');
  if (!pos) return;
  const triCount = Math.floor(pos.count / 3);
  const faceNormals = new Float32Array(triCount * 3);
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  // Map quantized position key -> list of triangle indices touching that vertex
  const vertToTris = new Map<string, number[]>();
  const keyOf = (i: number) =>
    `${Math.round(pos.getX(i) * 20000)},${Math.round(pos.getY(i) * 20000)},${Math.round(pos.getZ(i) * 20000)}`;

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    vA.fromBufferAttribute(pos, i0);
    vB.fromBufferAttribute(pos, i0 + 1);
    vC.fromBufferAttribute(pos, i0 + 2);
    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    fn.crossVectors(e1, e2);
    const len = fn.length();
    if (len > 1e-10) {
      fn.divideScalar(len);
    } else {
      fn.set(0, 1, 0);
    }
    faceNormals[i0] = fn.x;
    faceNormals[i0 + 1] = fn.y;
    faceNormals[i0 + 2] = fn.z;

    for (let k = 0; k < 3; k++) {
      const key = keyOf(i0 + k);
      let list = vertToTris.get(key);
      if (!list) {
        list = [];
        vertToTris.set(key, list);
      }
      list.push(t);
    }
  }

  const cosThresh = Math.cos(THREE.MathUtils.degToRad(creaseAngleDeg));
  const outNormals = new Float32Array(pos.count * 3);

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const fx = faceNormals[i0];
    const fy = faceNormals[i0 + 1];
    const fz = faceNormals[i0 + 2];

    for (let k = 0; k < 3; k++) {
      const vi = i0 + k;
      const key = keyOf(vi);
      const neighbors = vertToTris.get(key)!;
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (let n = 0; n < neighbors.length; n++) {
        const nt = neighbors[n] * 3;
        const nfx = faceNormals[nt];
        const nfy = faceNormals[nt + 1];
        const nfz = faceNormals[nt + 2];
        if (fx * nfx + fy * nfy + fz * nfz >= cosThresh) {
          nx += nfx;
          ny += nfy;
          nz += nfz;
        }
      }
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen > 1e-8) {
        outNormals[vi * 3] = nx / nLen;
        outNormals[vi * 3 + 1] = ny / nLen;
        outNormals[vi * 3 + 2] = nz / nLen;
      } else {
        outNormals[vi * 3] = fx;
        outNormals[vi * 3 + 1] = fy;
        outNormals[vi * 3 + 2] = fz;
      }
    }
  }

  geo.setAttribute('normal', new THREE.BufferAttribute(outNormals, 3));
}

/**
 * Builds a cached, true 3D multi-station lofted BufferGeometry with smooth/hard crease
 * normals, continuous arc-length UVs, and optional beveled front/rear endcaps.
 */
export function buildLoftedGeometry(
  cacheKey: string,
  stations: LoftStation[],
  opts?: LoftOptions
): THREE.BufferGeometry {
  const cached = loftGeoCache.get(cacheKey);
  if (cached) return cached;

  const creaseDeg = opts?.creaseAngleDeg ?? 44;
  const capStart = opts?.capStart ?? true;
  const capEnd = opts?.capEnd ?? true;
  const tile = Math.max(0.04, opts?.tileMeters ?? 0.22);
  const capBevel = opts?.capBevel ?? 0.0016;

  // Normalize all station rings to identical vertex count
  const ringCount = stations[0]?.ring.length ?? 16;
  const normalized: LoftStation[] = stations.map((st) => ({
    ...st,
    ring:
      st.ring.length === ringCount
        ? st.ring
        : resampleClosedPolygon(st.ring, ringCount),
  }));

  // Inject subtle beveled endcap stations so front & rear ends never look razor-thin CG
  const fullStations: LoftStation[] = [];
  if (capStart && capBevel > 0 && normalized.length >= 2) {
    const first = normalized[0];
    const next = normalized[1];
    const dz = Math.sign(next.z - first.z) || 1;
    let cx = 0;
    let cy = 0;
    for (const [x, y] of first.ring) {
      cx += x;
      cy += y;
    }
    cx /= ringCount;
    cy /= ringCount;
    fullStations.push({
      z: first.z - dz * capBevel,
      offsetX: first.offsetX,
      offsetY: first.offsetY,
      ao: (first.ao ?? 1) * 0.92,
      ring: first.ring.map(([x, y]) => [
        cx + (x - cx) * 0.88,
        cy + (y - cy) * 0.88,
      ]),
    });
  }
  for (const st of normalized) fullStations.push(st);
  if (capEnd && capBevel > 0 && normalized.length >= 2) {
    const last = normalized[normalized.length - 1];
    const prev = normalized[normalized.length - 2];
    const dz = Math.sign(last.z - prev.z) || 1;
    let cx = 0;
    let cy = 0;
    for (const [x, y] of last.ring) {
      cx += x;
      cy += y;
    }
    cx /= ringCount;
    cy /= ringCount;
    fullStations.push({
      z: last.z + dz * capBevel,
      offsetX: last.offsetX,
      offsetY: last.offsetY,
      ao: (last.ao ?? 1) * 0.92,
      ring: last.ring.map(([x, y]) => [
        cx + (x - cx) * 0.88,
        cy + (y - cy) * 0.88,
      ]),
    });
  }

  // Ensure stations progress in consistent winding (compute sign of z progression)
  const zDir =
    fullStations[fullStations.length - 1].z >= fullStations[0].z ? 1 : -1;

  const positions: number[] = [];
  const uvs: number[] = [];

  // Precompute arc-length U along each ring & cumulative V along spine
  const spineDist: number[] = [0];
  for (let s = 1; s < fullStations.length; s++) {
    const a = fullStations[s - 1];
    const b = fullStations[s];
    const d = Math.hypot(
      (b.offsetX ?? 0) - (a.offsetX ?? 0),
      (b.offsetY ?? 0) - (a.offsetY ?? 0),
      b.z - a.z
    );
    spineDist.push(spineDist[s - 1] + d);
  }

  const ringArcU = (ring: Array<[number, number]>): number[] => {
    const out: number[] = [0];
    for (let i = 1; i <= ring.length; i++) {
      const a = ring[i - 1];
      const b = ring[i % ring.length];
      out.push(out[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    return out;
  };

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    au: number,
    av: number,
    bx: number,
    by: number,
    bz: number,
    bu: number,
    bv: number,
    cx: number,
    cy: number,
    cz: number,
    cu: number,
    cv: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(au, av, bu, bv, cu, cv);
  };

  // Side skin quads
  for (let s = 0; s < fullStations.length - 1; s++) {
    const st0 = fullStations[s];
    const st1 = fullStations[s + 1];
    const u0Arr = ringArcU(st0.ring);
    const u1Arr = ringArcU(st1.ring);
    const v0 = spineDist[s] / tile;
    const v1 = spineDist[s + 1] / tile;
    const ox0 = st0.offsetX ?? 0;
    const oy0 = st0.offsetY ?? 0;
    const ox1 = st1.offsetX ?? 0;
    const oy1 = st1.offsetY ?? 0;

    for (let i = 0; i < ringCount; i++) {
      const next = (i + 1) % ringCount;
      const [x00, y00] = st0.ring[i];
      const [x01, y01] = st0.ring[next];
      const [x10, y10] = st1.ring[i];
      const [x11, y11] = st1.ring[next];

      const p00x = x00 + ox0,
        p00y = y00 + oy0,
        p00z = st0.z;
      const p01x = x01 + ox0,
        p01y = y01 + oy0,
        p01z = st0.z;
      const p10x = x10 + ox1,
        p10y = y10 + oy1,
        p10z = st1.z;
      const p11x = x11 + ox1,
        p11y = y11 + oy1,
        p11z = st1.z;

      const u00 = u0Arr[i] / tile;
      const u01 = u0Arr[i + 1] / tile;
      const u10 = u1Arr[i] / tile;
      const u11 = u1Arr[i + 1] / tile;

      if (zDir > 0) {
        // Outward normals when rings are CCW in XY and z increases
        pushTri(
          p00x, p00y, p00z, v0, u00,
          p01x, p01y, p01z, v0, u01,
          p11x, p11y, p11z, v1, u11
        );
        pushTri(
          p00x, p00y, p00z, v0, u00,
          p11x, p11y, p11z, v1, u11,
          p10x, p10y, p10z, v1, u10
        );
      } else {
        pushTri(
          p00x, p00y, p00z, v0, u00,
          p11x, p11y, p11z, v1, u11,
          p01x, p01y, p01z, v0, u01
        );
        pushTri(
          p00x, p00y, p00z, v0, u00,
          p10x, p10y, p10z, v1, u10,
          p11x, p11y, p11z, v1, u11
        );
      }
    }
  }

  // Endcaps
  const addCap = (st: LoftStation, flip: boolean) => {
    const ox = st.offsetX ?? 0;
    const oy = st.offsetY ?? 0;
    let cx = 0;
    let cy = 0;
    for (const [x, y] of st.ring) {
      cx += x;
      cy += y;
    }
    cx /= ringCount;
    cy /= ringCount;
    const pcx = cx + ox;
    const pcy = cy + oy;
    for (let i = 0; i < ringCount; i++) {
      const next = (i + 1) % ringCount;
      const [ax, ay] = st.ring[i];
      const [bx, by] = st.ring[next];
      const pax = ax + ox,
        pay = ay + oy;
      const pbx = bx + ox,
        pby = by + oy;
      if (flip) {
        pushTri(
          pcx, pcy, st.z, pcx / tile, pcy / tile,
          pbx, pby, st.z, pbx / tile, pby / tile,
          pax, pay, st.z, pax / tile, pay / tile
        );
      } else {
        pushTri(
          pcx, pcy, st.z, pcx / tile, pcy / tile,
          pax, pay, st.z, pax / tile, pay / tile,
          pbx, pby, st.z, pbx / tile, pby / tile
        );
      }
    }
  };

  if (capStart) addCap(fullStations[0], zDir > 0);
  if (capEnd) addCap(fullStations[fullStations.length - 1], zDir < 0);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  computeCreaseNormals(geo, creaseDeg);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  loftGeoCache.set(cacheKey, geo);
  return geo;
}

/**
 * Builds a true 3D curved & contoured magazine along a Bezier/arc spine (no flat extruded slabs!).
 * Features molded side ribs, curved spine, beveled feed lip, and angled floorplate.
 */
export function buildSculptedMagazineGeometry(
  cacheKey: string,
  opts: {
    length: number;
    widthX: number;
    depthZ: number;
    curveForwardZ: number;
    steps?: number;
    ribCount?: number;
    taperBottom?: number;
  }
): THREE.BufferGeometry {
  const cached = loftGeoCache.get(cacheKey);
  if (cached) return cached;

  const steps = opts.steps ?? 10;
  const halfW = opts.widthX * 0.5;
  const halfD = opts.depthZ * 0.5;
  const taper = opts.taperBottom ?? 0.96;
  const ribCount = opts.ribCount ?? 3;

  // Build stations progressing down -Y (then we transform from Z-loft into Y-down magazine)
  const stations: LoftStation[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const dist = t * opts.length;
    // Quadratic forward curve (AK/AR magazines curve forward toward -Z as they descend)
    const curveZ = -opts.curveForwardZ * t * t;
    const scaleW = THREE.MathUtils.lerp(1.0, taper, t);
    // Subtle molded horizontal rib ridges along the magazine flanks
    const ribWave =
      ribCount > 0 && t > 0.14 && t < 0.88
        ? Math.max(0, Math.sin((t - 0.14) / 0.74 * Math.PI * ribCount * 2)) * 0.0014
        : 0;
    const isFloorLip = t >= 0.94 ? 1.07 : 1.0;

    const ring = makeContouredRing(
      (halfW * scaleW + ribWave) * isFloorLip,
      -halfD * isFloorLip,
      halfD * isFloorLip,
      {
        topBevel: 0.24,
        bottomBevel: 0.26,
        topTaper: 0.92,
        bottomTaper: 0.94,
        samples: 20,
      }
    );
    stations.push({
      z: dist,
      offsetX: 0,
      offsetY: curveZ, // rotateX(+PI/2) maps +Y -> +Z, so negative curveZ curves forward toward -Z muzzle
      ring,
    });
  }

  const geo = buildLoftedGeometry(cacheKey + '_raw', stations, {
    creaseAngleDeg: 46,
    capStart: true,
    capEnd: true,
    tileMeters: 0.16,
    capBevel: 0.0014,
  }).clone();

  // Rotate so +Z (length) maps to -Y (downward) and +Y (offsetY) maps to +Z
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  loftGeoCache.set(cacheKey, geo);
  return geo;
}

/**
 * Builds a true 3D anatomical pistol grip lofted along its tilted grip axis with
 * finger grooves, ergonomic palm swell, rear tang beavertail, and flared base cap.
 */
export function buildSculptedPistolGripGeometry(
  cacheKey: string,
  opts?: {
    length?: number;
    halfWidth?: number;
    depthZ?: number;
    rakeZ?: number;
    fingerGrooves?: boolean;
  }
): THREE.BufferGeometry {
  const cached = loftGeoCache.get(cacheKey);
  if (cached) return cached;

  const length = opts?.length ?? 0.104;
  const halfW = opts?.halfWidth ?? 0.0155;
  const depthZ = opts?.depthZ ?? 0.044;
  const rakeZ = opts?.rakeZ ?? 0.036;
  const grooves = opts?.fingerGrooves ?? true;

  const steps = 10;
  const stations: LoftStation[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Ergonomic palm swell peaks around t=0.45..0.68, narrows at web (t=0.12), flares at base
    const palmSwell =
      1.0 +
      0.16 * Math.sin(Math.PI * THREE.MathUtils.clamp((t - 0.1) / 0.85, 0, 1)) -
      0.12 * Math.exp(-Math.pow((t - 0.08) / 0.14, 2));
    const baseFlare = t > 0.88 ? 1.0 + (t - 0.88) * 1.1 : 1.0;
    const fingerBump =
      grooves && t > 0.18 && t < 0.86
        ? Math.sin(((t - 0.18) / 0.68) * Math.PI * 5) * 0.0022
        : 0;

    const frontEdge = -depthZ * 0.5 * palmSwell + fingerBump;
    const backEdge = depthZ * 0.5 * palmSwell * (t < 0.15 ? 1.18 : 1.0); // beavertail tang at top

    const ring = makeErgonomicGripRing(
      halfW * palmSwell * baseFlare,
      frontEdge,
      backEdge,
      20
    );
    stations.push({
      z: t * length,
      offsetX: 0,
      offsetY: rakeZ * t,
      ring,
    });
  }

  const geo = buildLoftedGeometry(cacheKey + '_raw', stations, {
    creaseAngleDeg: 55,
    capStart: true,
    capEnd: true,
    tileMeters: 0.12,
    capBevel: 0.0018,
  }).clone();

  // Map +Z length -> -Y downward, +Y rake -> +Z rearward
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  loftGeoCache.set(cacheKey, geo);
  return geo;
}

/**
 * Builds a true 3D cambered, tapered, beveled single metallic/ceramic feather blade
 * (used for Cyber-Pegasus, Valkyrie Chrono-Core, and Halcyon Leviathan wings).
 * Blade extends along +X (length) with cambered airfoil cross-section.
 */
export function buildSculptedFeatherBladeGeometry(
  cacheKey: string,
  length: number,
  maxWidth: number,
  thickness: number,
  archUp = 0.016,
  curveOutZ = 0.012
): THREE.BufferGeometry {
  const cached = loftGeoCache.get(cacheKey);
  if (cached) return cached;

  const steps = 8;
  const stations: LoftStation[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Feather silhouette: narrow quill root -> wide mid vane -> razor tapered tip
    const widthFrac =
      t < 0.18
        ? 0.28 + (t / 0.18) * 0.72
        : Math.pow(Math.max(0.03, 1 - Math.pow((t - 0.18) / 0.82, 1.45)), 0.78);
    const hw = Math.max(0.0008, maxWidth * 0.5 * widthFrac);
    const ht = Math.max(0.0005, thickness * 0.5 * (1 - t * 0.72));
    // Diamond/airfoil blade cross-section with central rachis ridge
    const ring: Array<[number, number]> = [
      [ht, 0],
      [ht * 0.35, hw * 0.6],
      [0, hw],
      [-ht * 0.35, hw * 0.6],
      [-ht, 0],
      [-ht * 0.35, -hw * 0.6],
      [0, -hw],
      [ht * 0.35, -hw * 0.6],
    ];
    stations.push({
      z: t * length,
      offsetX: curveOutZ * t * t,
      offsetY: archUp * Math.sin(t * Math.PI * 0.85),
      ring,
    });
  }

  const geo = buildLoftedGeometry(cacheKey + '_raw', stations, {
    creaseAngleDeg: 38,
    capStart: true,
    capEnd: true,
    tileMeters: 0.14,
    capBevel: 0.0006,
  }).clone();
  // Rotate so feather length (+Z) runs along -X (sweeping rearward in Ultra attachment X-forward space)
  geo.rotateY(-Math.PI / 2);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  loftGeoCache.set(cacheKey, geo);
  return geo;
}

/**
 * Adds a dark mechanical panel seam / recessed groove between receiver assemblies
 * so adjacent parts show crisp physical separation at close-up inspection distances.
 */
const MAT_PANEL_SEAM = new THREE.MeshStandardMaterial({
  color: 0x090b0e,
  roughness: 0.94,
  metalness: 0.12,
  envMapIntensity: 0.08,
});
MAT_PANEL_SEAM.userData.__materialZone = 'barrel_steel';

export function addMechanicalSeamLine(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  name = 'PanelSeam'
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT_PANEL_SEAM);
  m.position.set(x, y, z);
  m.name = name;
  parent.add(m);
  return m;
}
