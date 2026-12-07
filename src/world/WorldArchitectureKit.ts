import * as THREE from 'three';
import { createSeededRng, finalizeDataTexture, MapTextureOptions } from './MapEnvironmentTextures';

export interface ColoredInstanceTransform {
  x: number;
  y: number;
  z: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  colorHex?: number;
}

/**
 * Materializes an InstancedMesh with optional per-instance RGB color variation
 * and guaranteed bounding-sphere computation for frustum/ray safety.
 */
export function pushColoredInstancedBatch(
  parent: THREE.Object3D,
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transforms: ColoredInstanceTransform[],
  castShadow = false,
  receiveShadow = true
): THREE.InstancedMesh | null {
  if (transforms.length === 0) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  mesh.name = name;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let hasColor = false;

  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
    dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (t.colorHex !== undefined) {
      color.setHex(t.colorHex);
      mesh.setColorAt(i, color);
      hasColor = true;
    }
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (hasColor && mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

/**
 * Converts a grayscale height canvas into a seamless tangent-space normal map
 * using a wrapped 3x3 Sobel filter (NoColorSpace / linear).
 * Produces crisp grazing-angle PBR lighting without tiling seam artifacts.
 */
export function createNormalMapFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  strength = 2.2,
  repeatX = 1,
  repeatY = 1,
  opts?: MapTextureOptions
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  if (!srcCtx) return null;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dX;
      const ny = dY; // OpenGL tangent-space convention (+Y up)
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.max(0, Math.min(255, Math.round((nx * invLen * 0.5 + 0.5) * 255)));
      dst[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * invLen * 0.5 + 0.5) * 255)));
      dst[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * invLen * 0.5 + 0.5) * 255)));
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return finalizeDataTexture(new THREE.CanvasTexture(outCanvas), repeatX, repeatY, opts);
}

/**
 * Builds a UV-mapped sloped ramp wedge geometry matching the exact collision wedge
 * footprint of `StaticBoxCollider` (`minY` at local y=0, `maxY` at local y=sy).
 * Top surface UVs align cleanly along the climb axis at physical scale (~2m per UV tile).
 */
export function createTexturedRampWedgeGeometry(
  sx: number,
  sy: number,
  sz: number,
  axis: 'x+' | 'x-' | 'z+' | 'z-',
  tileMeters = 2.0
): THREE.BufferGeometry {
  const hx = sx / 2;
  const hz = sz / 2;

  const h = (x: number, z: number) => {
    if (axis === 'z+') return ((z + hz) / sz) * sy;
    if (axis === 'z-') return ((hz - z) / sz) * sy;
    if (axis === 'x+') return ((x + hx) / sx) * sy;
    return ((hx - x) / sx) * sy;
  };

  const y00 = h(-hx, -hz);
  const y10 = h(hx, -hz);
  const y11 = h(hx, hz);
  const y01 = h(-hx, hz);

  const positions = new Float32Array([
    // Top sloped quad (2 triangles)
    -hx, y00, -hz,
    -hx, y01, hz,
    hx, y11, hz,

    -hx, y00, -hz,
    hx, y11, hz,
    hx, y10, -hz,

    // Left side (-hx)
    -hx, 0, -hz,
    -hx, 0, hz,
    -hx, y01, hz,
    -hx, 0, -hz,
    -hx, y01, hz,
    -hx, y00, -hz,

    // Right side (+hx)
    hx, 0, hz,
    hx, 0, -hz,
    hx, y10, -hz,
    hx, 0, hz,
    hx, y10, -hz,
    hx, y11, hz,

    // Back (-hz)
    hx, 0, -hz,
    -hx, 0, -hz,
    -hx, y00, -hz,
    hx, 0, -hz,
    -hx, y00, -hz,
    hx, y10, -hz,

    // Front (+hz)
    -hx, 0, hz,
    hx, 0, hz,
    hx, y11, hz,
    -hx, 0, hz,
    hx, y11, hz,
    -hx, y01, hz,
  ]);

  const isZ = axis === 'z+' || axis === 'z-';
  const slopeLen = Math.hypot(isZ ? sz : sx, sy) / tileMeters;
  const widthSpan = (isZ ? sx : sz) / tileMeters;
  const hScale = sy / tileMeters;
  const xSpan = sx / tileMeters;
  const zSpan = sz / tileMeters;

  // Map top U across ramp width, V along climb direction so tread ribs run perpendicular to travel
  let topUV: number[];
  if (axis === 'z+') {
    topUV = [
      0, 0,
      0, slopeLen,
      widthSpan, slopeLen,
      0, 0,
      widthSpan, slopeLen,
      widthSpan, 0,
    ];
  } else if (axis === 'z-') {
    topUV = [
      widthSpan, slopeLen,
      widthSpan, 0,
      0, 0,
      widthSpan, slopeLen,
      0, 0,
      0, slopeLen,
    ];
  } else if (axis === 'x+') {
    topUV = [
      0, 0,
      widthSpan, 0,
      widthSpan, slopeLen,
      0, 0,
      widthSpan, slopeLen,
      0, slopeLen,
    ];
  } else {
    topUV = [
      widthSpan, slopeLen,
      0, slopeLen,
      0, 0,
      widthSpan, slopeLen,
      0, 0,
      widthSpan, 0,
    ];
  }

  const uvs = new Float32Array([
    ...topUV,
    // Left side (-hx)
    0, 0,
    zSpan, 0,
    zSpan, (y01 / Math.max(0.01, sy)) * hScale,
    0, 0,
    zSpan, (y01 / Math.max(0.01, sy)) * hScale,
    0, (y00 / Math.max(0.01, sy)) * hScale,
    // Right side (+hx)
    0, 0,
    zSpan, 0,
    zSpan, (y10 / Math.max(0.01, sy)) * hScale,
    0, 0,
    zSpan, (y10 / Math.max(0.01, sy)) * hScale,
    0, (y11 / Math.max(0.01, sy)) * hScale,
    // Back (-hz)
    0, 0,
    xSpan, 0,
    xSpan, (y00 / Math.max(0.01, sy)) * hScale,
    0, 0,
    xSpan, (y00 / Math.max(0.01, sy)) * hScale,
    0, (y10 / Math.max(0.01, sy)) * hScale,
    // Front (+hz)
    0, 0,
    xSpan, 0,
    xSpan, (y11 / Math.max(0.01, sy)) * hScale,
    0, 0,
    xSpan, (y11 / Math.max(0.01, sy)) * hScale,
    0, (y01 / Math.max(0.01, sy)) * hScale,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a chamfered architectural block centered at (0,0,0) with true 45-degree
 * beveled edges so surfaces catch realistic specular rim highlights instead of raw box corners.
 */
export function createBeveledBlockGeometry(
  sx: number,
  sy: number,
  sz: number,
  bevel = 0.06
): THREE.BufferGeometry {
  const b = Math.min(bevel, sx * 0.2, sy * 0.2, sz * 0.2);
  const w = Math.max(0.04, sx - b * 2);
  const h = Math.max(0.04, sy - b * 2);
  const d = Math.max(0.04, sz - b * 2);

  const shape = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Merges an array of positioned BufferGeometries (position, normal, uv) into a single
 * non-indexed BufferGeometry for minimal draw calls.
 */
export function mergeSimpleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    if (pos) totalVerts += pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const g of nonIndexed) {
    const pos = g.getAttribute('position');
    if (!pos) continue;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');

    for (let i = 0; i < pos.count; i++) {
      const dst3 = (vOffset + i) * 3;
      positions[dst3] = pos.getX(i);
      positions[dst3 + 1] = pos.getY(i);
      positions[dst3 + 2] = pos.getZ(i);

      if (norm) {
        normals[dst3] = norm.getX(i);
        normals[dst3 + 1] = norm.getY(i);
        normals[dst3 + 2] = norm.getZ(i);
      } else {
        normals[dst3 + 1] = 1;
      }

      const dst2 = (vOffset + i) * 2;
      if (uv) {
        uvs[dst2] = uv.getX(i);
        uvs[dst2 + 1] = uv.getY(i);
      }
    }
    vOffset += pos.count;
    if (g !== geometries[nonIndexed.indexOf(g)]) {
      g.dispose();
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Sculpts a genuine 3D stacked running-bond sandbag breastwork geometry (organic rounded
 * pillows with subtle settlement jitter and tapered end-ears) merged into a single mesh.
 * Eliminates flat "sandbag-textured LEGO rectangle" blocks on Dustline Outpost.
 */
export function createSculptedSandbagWallGeometry(
  width: number,
  height: number,
  depth: number,
  seed = 101
): THREE.BufferGeometry {
  const rng = createSeededRng(seed);
  const parts: THREE.BufferGeometry[] = [];
  const alongX = width >= depth;
  const span = alongX ? width : depth;
  const thick = alongX ? depth : width;

  const bagLen = Math.min(0.92, Math.max(0.55, span / Math.max(2, Math.round(span / 0.78))));
  const rows = Math.max(3, Math.min(7, Math.round(height / 0.24)));
  const rowH = height / rows;
  const depthCols = thick > 1.05 ? 2 : 1;
  const colThick = thick / depthCols;

  // Base sculpted pillow unit (flattened sphere with slight middle pinch/organic bulge)
  const makePillow = (lx: number, ly: number, lz: number, len: number, h: number, w: number, rotY: number) => {
    const geo = new THREE.SphereGeometry(0.5, 9, 6);
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      // Flatten bottom slightly so bags settle solidly onto the course beneath them
      const flatY = vy < 0 ? vy * 0.82 : vy * 0.96;
      // Softly square off pillow sides so courses interlock tightly without air gaps
      const pillowX = Math.sign(vx) * Math.pow(Math.abs(vx) * 2, 0.74) * 0.5;
      const pillowZ = Math.sign(vz) * Math.pow(Math.abs(vz) * 2, 0.78) * 0.5;
      pos.setXYZ(i, pillowX * len, flatY * h, pillowZ * w);
    }
    if (rotY !== 0) geo.rotateY(rotY);
    geo.translate(lx, ly, lz);
    geo.computeVertexNormals();
    return geo;
  };

  for (let r = 0; r < rows; r++) {
    // Slight inward batter (pyramidal stability) toward the top course
    const rowTaper = 1.0 - (r / Math.max(1, rows)) * 0.08;
    const cy = -height * 0.5 + (r + 0.5) * rowH;
    const count = Math.max(2, Math.round(span / bagLen));
    const step = span / count;
    const stagger = r % 2 === 1 ? step * 0.45 : 0;

    for (let c = 0; c < depthCols; c++) {
      const dOffset =
        depthCols === 1 ? 0 : (c - (depthCols - 1) * 0.5) * colThick * rowTaper * 0.88;
      for (let i = 0; i < count; i++) {
        let sPos = -span * 0.5 + (i + 0.5) * step + stagger;
        if (sPos > span * 0.5 - step * 0.25) {
          sPos -= span;
        }
        const jitterS = (rng() - 0.5) * 0.04;
        const jitterD = (rng() - 0.5) * 0.04;
        const yawJitter = (rng() - 0.5) * 0.07;
        const bLen = step * (1.06 + (rng() - 0.5) * 0.06);
        const bH = rowH * (1.16 + (rng() - 0.5) * 0.06);
        const bW = colThick * rowTaper * (1.06 + (rng() - 0.5) * 0.05);

        if (alongX) {
          parts.push(makePillow(sPos + jitterS, cy, dOffset + jitterD, bLen, bH, bW, yawJitter));
        } else {
          parts.push(makePillow(dOffset + jitterD, cy, sPos + jitterS, bLen, bH, bW, Math.PI / 2 + yawJitter));
        }
      }
    }
  }

  const merged = mergeSimpleGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Creates a natural catenary-draped tactical fabric shade canopy with sagged interior
 * and taut corner tie-down points (replaces flat rigid boards).
 */
export function createDrapedCanopyGeometry(
  width: number,
  depth: number,
  sag = 0.28,
  segX = 10,
  segZ = 6
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / (width * 0.5); // -1..1
    const nz = z / (depth * 0.5); // -1..1
    // Zero sag at 4 corners, gentle gravity sag in center and subtle scallop along edges
    const centerWeight = (1 - nx * nx) * (1 - nz * nz);
    const edgeScallop = (1 - nx * nx) * 0.32 + (1 - nz * nz) * 0.24;
    const ripple = Math.sin(nx * Math.PI * 3) * 0.025 * centerWeight;
    const dy = -(centerWeight * sag + edgeScallop * sag * 0.42) + ripple;
    pos.setY(i, dy);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted multi-strata desert sandstone canyon mesa with terraced cliff
 * bands, irregular ridgelines, and flared talus base skirt (replaces smooth frustum cones).
 */
export function createStratifiedMesaGeometry(seed = 404): THREE.BufferGeometry {
  const rng = createSeededRng(seed);
  const radialSegs = 18;
  const heightSegs = 7;
  const geo = new THREE.CylinderGeometry(0.56, 1.05, 1.0, radialSegs, heightSegs, false);

  // Pre-compute deterministic angular ridge lobes so top/bottom align cohesively
  const angleLobes: number[] = [];
  for (let i = 0; i < radialSegs; i++) {
    const ang = (i / radialSegs) * Math.PI * 2;
    const lobe =
      1.0 +
      Math.sin(ang * 3 + seed) * 0.16 +
      Math.cos(ang * 5 - seed * 0.7) * 0.09 +
      (rng() - 0.5) * 0.08;
    angleLobes.push(lobe);
  }

  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -0.5 .. +0.5
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.001) continue;

    const ang = Math.atan2(z, x);
    const normAng = ((ang / (Math.PI * 2)) % 1 + 1) % 1;
    const lobeIdx = Math.floor(normAng * radialSegs) % radialSegs;
    const nextIdx = (lobeIdx + 1) % radialSegs;
    const frac = normAng * radialSegs - lobeIdx;
    const lobe = angleLobes[lobeIdx] * (1 - frac) + angleLobes[nextIdx] * frac;

    const hNorm = y + 0.5; // 0 bottom .. 1 top
    // Sedimentary terrace profile: flared scree base, vertical cliff band, stepped upper bench
    let profile = 1.0;
    if (hNorm < 0.35) {
      profile = 1.18 - hNorm * 0.65;
    } else if (hNorm < 0.72) {
      profile = 0.94 - (hNorm - 0.35) * 0.38 + Math.sin(hNorm * Math.PI * 6) * 0.045;
    } else {
      profile = 0.76 - (hNorm - 0.72) * 0.32;
    }

    const scaleR = (profile * lobe) / Math.max(0.55, 1.05 - hNorm * 0.49);
    const topBump = hNorm > 0.96 ? (Math.sin(x * 7 + z * 5) * 0.03) : 0;
    pos.setXYZ(i, x * scaleR, y + topBump, z * scaleR);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates an angular, weathered multi-faceted sandstone boulder with a naturally flat base.
 */
export function createSculptedBoulderGeometry(seed = 808): THREE.BufferGeometry {
  const rng = createSeededRng(seed);
  const geo = new THREE.IcosahedronGeometry(0.68, 1);
  const pos = geo.getAttribute('position');
  // Snap displaced vertices by quantized original coordinates so shared vertices stay watertight
  const cache = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 100)}_${Math.round(y * 100)}_${Math.round(z * 100)}`;
    let v = cache.get(key);
    if (!v) {
      const n =
        0.78 +
        Math.sin(x * 4.1 + seed) * 0.14 +
        Math.cos(z * 3.7 - seed) * 0.12 +
        rng() * 0.14;
      let nx = x * n * 1.18;
      let ny = y * n * 0.82;
      let nz = z * n;
      if (ny < -0.26) ny = -0.26; // Grounded flat resting bottom
      v = [nx, ny, nz];
      cache.set(key, v);
    }
    pos.setXYZ(i, v[0], v[1], v[2]);
  }
  const nonIdx = geo.toNonIndexed();
  geo.dispose();
  nonIdx.computeVertexNormals(); // Crisp faceted sedimentary rock planes
  return nonIdx;
}

/**
 * Builds a continuous smooth vaulted aerospace arch rib using ExtrudeGeometry
 * (eliminates segmented kinked boxes on Skyport Terminal's roof).
 */
export function createVaultedArchRibGeometry(
  spanX: number,
  archRise: number,
  ribThickness = 0.72,
  ribDepthZ = 0.88,
  segments = 28
): THREE.BufferGeometry {
  const halfSpan = spanX * 0.5;
  const shape = new THREE.Shape();

  // Outer (upper) curve from -halfSpan to +halfSpan
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = -halfSpan + t * spanX;
    const y = Math.sin(t * Math.PI) * archRise + ribThickness * 0.5;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // Inner (lower) curve returning from +halfSpan to -halfSpan
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const x = -halfSpan + t * spanX;
    // Slightly tapered deeper haunches near walls, sleeker crown at apex
    const localThick = ribThickness * (0.76 + 0.38 * Math.pow(Math.abs(t - 0.5) * 2, 1.6));
    const y = Math.sin(t * Math.PI) * archRise - localThick * 0.5;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: ribDepthZ,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.translate(0, 0, -ribDepthZ * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sculpted chamfered aerospace security scanner cowl (for Skyport Terminal
 * X-ray portals and Neon Foundry overhead ducts — sits strictly inside collider bounds).
 */
export function createBeveledPortalBeamGeometry(
  width: number,
  height: number,
  depth: number
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const ch = Math.min(0.32, height * 0.24, width * 0.12);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + ch, -hh);
  shape.lineTo(hw - ch, -hh);
  shape.lineTo(hw, -hh + ch);
  shape.lineTo(hw, hh - ch);
  shape.lineTo(hw - ch, hh);
  shape.lineTo(-hw + ch, hh);
  shape.lineTo(-hw, hh - ch);
  shape.lineTo(-hw, -hh + ch);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.2, depth - 0.12),
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -(depth - 0.12) * 0.5);
  geo.computeVertexNormals();
  return geo;
}
