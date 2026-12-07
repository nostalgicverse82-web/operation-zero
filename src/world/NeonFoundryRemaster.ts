import * as THREE from 'three';
import type { ArenaMapDefinition } from '../../shared/mapData';
import {
  createFlowingMoltenMagmaTexture,
  createFoundryFloorPBRTextures,
  createHologramTelemetryTexture,
  createIndustrialBulkheadPBRTextures,
  createMoltenFurnaceTexture,
  createOilStainDecalTexture,
  createSeededRng,
  MapTextureOptions,
} from './MapEnvironmentTextures';
import {
  createBeveledBlockGeometry,
  createBeveledPortalBeamGeometry,
} from './WorldArchitectureKit';

/**
 * Canonical scale audit constants shared between Neon Foundry architecture,
 * operators (`1.80m`), Training Range bots, and automated unit tests.
 */
export const FOUNDRY_SCALE_STANDARDS = {
  operatorHeightM: 1.80,
  eyeHeightM: 1.60,
  waistCoverMinM: 1.15,
  waistCoverMaxM: 1.45,
  bunkerHeightM: 2.60,
  catwalkDeckHeightM: 3.00,
  catwalkRailingHeightM: 1.05,
  ceilingClearanceM: 14.20,
  bridgeCraneY: 11.15,
} as const;

let cachedSteelDeckTex: THREE.CanvasTexture | null = null;
let cachedSteelDeckBumpTex: THREE.CanvasTexture | null = null;
let cachedContactShadowTex: THREE.CanvasTexture | null = null;
let cachedConcreteApronTex: THREE.CanvasTexture | null = null;
let cachedHazardTex: THREE.CanvasTexture | null = null;
let cachedCrateHatchTex: THREE.CanvasTexture | null = null;
let cachedIndustrialDrumTex: THREE.CanvasTexture | null = null;
const cachedSignageTexMap = new Map<string, THREE.CanvasTexture>();

function createCanvas2D(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return [c, ctx];
}

function getSteelDeckTexture(): THREE.CanvasTexture | null {
  if (cachedSteelDeckTex) return cachedSteelDeckTex;
  const res = createCanvas2D(512, 512);
  if (!res) return null;
  const [canvas, ctx] = res;
  // Base mid-dark industrial slate concrete/steel floor (non-glaring, reference-matched)
  ctx.fillStyle = '#2b3340';
  ctx.fillRect(0, 0, 512, 512);

  // 4x4 interlocking architectural floor panels with subtle tonal variation & recessed bevel edges
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const shade = 52 + ((gx * 7 + gy * 13) % 10);
      ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`;
      ctx.fillRect(gx * 128 + 3, gy * 128 + 3, 122, 122);
      // Subtle top/left machined chamfer highlight
      ctx.strokeStyle = 'rgba(160, 180, 206, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx * 128 + 4.5, gy * 128 + 4.5, 119, 119);
      // Recessed corner anchor pins
      ctx.fillStyle = '#1e2634';
      for (const [bx, by] of [
        [10, 10],
        [118, 10],
        [10, 118],
        [118, 118],
      ]) {
        ctx.fillRect(gx * 128 + bx - 2, gy * 128 + by - 2, 4, 4);
      }
    }
  }
  // Subtle brushed industrial grain & light service scuff mottling (prevents sterile plastic look)
  for (let i = 0; i < 420; i++) {
    const sx = (i * 97) % 512;
    const sy = (i * 193) % 512;
    const sw = 10 + (i % 26);
    const sh = 2 + (i % 4);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180, 198, 222, 0.045)' : 'rgba(15, 20, 30, 0.08)';
    ctx.fillRect(sx, sy, sw, sh);
  }
  // Crisp recessed panel expansion seams
  ctx.strokeStyle = '#141a24';
  ctx.lineWidth = 3.5;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedSteelDeckTex = tex;
  return tex;
}

function getSteelDeckBumpTexture(): THREE.CanvasTexture | null {
  if (cachedSteelDeckBumpTex) return cachedSteelDeckBumpTex;
  const res = createCanvas2D(256, 256);
  if (!res) return null;
  const [canvas, ctx] = res;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#202020';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.NoColorSpace;
  cachedSteelDeckBumpTex = tex;
  return tex;
}

function getContactShadowTexture(): THREE.CanvasTexture | null {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const res = createCanvas2D(128, 128);
  if (!res) return null;
  const [canvas, ctx] = res;
  ctx.clearRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 18, 64, 64, 62);
  grad.addColorStop(0, 'rgba(6, 10, 16, 0.85)');
  grad.addColorStop(0.65, 'rgba(6, 10, 16, 0.48)');
  grad.addColorStop(1, 'rgba(6, 10, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedContactShadowTex = tex;
  return tex;
}

function getConcreteApronTexture(): THREE.CanvasTexture | null {
  if (cachedConcreteApronTex) return cachedConcreteApronTex;
  const res = createCanvas2D(512, 512);
  if (!res) return null;
  const [canvas, ctx] = res;
  ctx.fillStyle = '#252b36';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete aggregate & oil-wear mottling
  for (let i = 0; i < 650; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    const r = 3 + (i % 14);
    const v = 32 + (i % 18);
    ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 10}, 0.22)`;
    ctx.fillRect(x, y, r, r);
  }
  // Concrete control joints
  ctx.strokeStyle = '#12161e';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 256) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  // Subtle industrial lane guide strip
  ctx.fillStyle = 'rgba(214, 162, 46, 0.24)';
  ctx.fillRect(0, 248, 512, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedConcreteApronTex = tex;
  return tex;
}

function getHazardStripeTexture(): THREE.CanvasTexture | null {
  if (cachedHazardTex) return cachedHazardTex;
  const res = createCanvas2D(256, 256);
  if (!res) return null;
  const [canvas, ctx] = res;
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#c89628';
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 22, 0);
    ctx.lineTo(i - 106, 256);
    ctx.lineTo(i - 128, 256);
    ctx.closePath();
    ctx.fill();
  }
  // Subtle wear scuff overlay so hazard stripes look industrial, never cartoonish
  ctx.fillStyle = 'rgba(16, 20, 28, 0.28)';
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedHazardTex = tex;
  return tex;
}

function getArmoredCrateHatchTexture(): THREE.CanvasTexture | null {
  if (cachedCrateHatchTex) return cachedCrateHatchTex;
  const res = createCanvas2D(256, 256);
  if (!res) return null;
  const [canvas, ctx] = res;

  // Heavy dark gunmetal bolted industrial bulkhead access hatch (replaces stretched stripes)
  ctx.fillStyle = '#1b2330';
  ctx.fillRect(0, 0, 256, 256);

  // Outer raised bevel frame + recessed interior panel
  ctx.strokeStyle = '#364357';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);
  ctx.fillStyle = '#141a24';
  ctx.fillRect(22, 22, 212, 212);

  // Recessed horizontal ventilation louvers across upper half
  for (let y = 38; y <= 116; y += 16) {
    ctx.fillStyle = '#0a0e14';
    ctx.fillRect(36, y, 184, 7);
    ctx.fillStyle = '#2c384a';
    ctx.fillRect(36, y + 7, 184, 3);
  }

  // Distressed orange-amber diagonal industrial safety stencil badge (matches tactical foundry aesthetic)
  ctx.save();
  ctx.beginPath();
  ctx.rect(36, 136, 184, 78);
  ctx.clip();
  ctx.fillStyle = '#1a222e';
  ctx.fillRect(36, 136, 184, 78);
  ctx.fillStyle = 'rgba(204, 98, 28, 0.72)';
  for (let x = 10; x < 260; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 136);
    ctx.lineTo(x + 14, 136);
    ctx.lineTo(x - 24, 214);
    ctx.lineTo(x - 38, 214);
    ctx.closePath();
    ctx.fill();
  }
  // Weathered dark paint chips & oil scuffing over stencil
  ctx.fillStyle = 'rgba(18, 24, 34, 0.58)';
  ctx.fillRect(36, 136, 184, 78);
  ctx.fillStyle = '#d46b24';
  ctx.fillRect(118, 162, 20, 20);
  ctx.fillStyle = '#141a24';
  ctx.fillRect(123, 167, 10, 10);
  ctx.restore();

  // Corner hex bolts & recessed latch
  ctx.fillStyle = '#526278';
  for (const [bx, by] of [
    [18, 18],
    [238, 18],
    [18, 238],
    [238, 238],
    [128, 18],
    [128, 238],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedCrateHatchTex = tex;
  return tex;
}

function getIndustrialDrumTexture(): THREE.CanvasTexture | null {
  if (cachedIndustrialDrumTex) return cachedIndustrialDrumTex;
  const res = createCanvas2D(256, 256);
  if (!res) return null;
  const [canvas, ctx] = res;

  // Weathered matte dark industrial slate-teal painted steel (zero glossy cyan cylinder)
  ctx.fillStyle = '#203742';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal brushed steel & paint wear mottling
  for (let i = 0; i < 260; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const w = 14 + (i % 34);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(12, 18, 24, 0.24)' : 'rgba(120, 154, 170, 0.08)';
    ctx.fillRect(x, y, w, 3);
  }

  // Darkened rolling-hoop crease bands & vertical weld seam
  ctx.fillStyle = 'rgba(10, 16, 22, 0.55)';
  ctx.fillRect(0, 74, 256, 10);
  ctx.fillRect(0, 172, 256, 10);
  ctx.fillRect(124, 0, 5, 256);

  // Muted industrial cream/amber center identification stencil stripe
  ctx.fillStyle = 'rgba(196, 158, 72, 0.52)';
  ctx.fillRect(0, 118, 256, 20);
  ctx.fillStyle = '#18242c';
  ctx.fillRect(28, 123, 46, 10);
  ctx.fillRect(156, 123, 62, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedIndustrialDrumTex = tex;
  return tex;
}

function createSculptedIndustrialDrumGeo(): THREE.BufferGeometry {
  // Normalized unit height (-0.5..+0.5) & unit radius (~1.0) ribbed 55-gallon steel drum with chime rims,
  // twin rolling hoops, recessed top lid, and raised center valve bung.
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.50),
    new THREE.Vector2(0.95, -0.50),
    new THREE.Vector2(1.02, -0.47), // Bottom chime rim
    new THREE.Vector2(0.96, -0.43),
    new THREE.Vector2(0.96, -0.22),
    new THREE.Vector2(1.04, -0.18), // Lower rolling hoop rib
    new THREE.Vector2(0.96, -0.14),
    new THREE.Vector2(0.96, 0.14),
    new THREE.Vector2(1.04, 0.18), // Upper rolling hoop rib
    new THREE.Vector2(0.96, 0.22),
    new THREE.Vector2(0.96, 0.43),
    new THREE.Vector2(1.03, 0.48), // Top rolled chime flange
    new THREE.Vector2(0.94, 0.50),
    new THREE.Vector2(0.88, 0.45), // Recessed top lid pan
    new THREE.Vector2(0.24, 0.45),
    new THREE.Vector2(0.22, 0.52), // Center pressure bung collar
    new THREE.Vector2(0.0, 0.52),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function createRibbedPressureVesselGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(1.04, -0.50), // Bolted base flange
    new THREE.Vector2(1.04, -0.44),
    new THREE.Vector2(0.98, -0.42),
    new THREE.Vector2(0.98, -0.14),
    new THREE.Vector2(1.03, -0.11), // Mid stiffener ring
    new THREE.Vector2(0.98, -0.08),
    new THREE.Vector2(0.98, 0.22),
    new THREE.Vector2(1.03, 0.25), // Upper stiffener ring
    new THREE.Vector2(0.98, 0.28),
    new THREE.Vector2(0.98, 0.46),
    new THREE.Vector2(1.02, 0.50),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

function getSignageTexture(
  key: string,
  title: string,
  subtitle: string,
  accentHex: string
): THREE.CanvasTexture | null {
  const existing = cachedSignageTexMap.get(key);
  if (existing) return existing;
  const res = createCanvas2D(512, 128);
  if (!res) return null;
  const [canvas, ctx] = res;

  ctx.fillStyle = '#101520';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  // Left industrial accent bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(14, 18, 12, 92);

  // Title & bay stencil text
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 38px monospace';
  ctx.fillText(title, 42, 64);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(subtitle, 42, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSignageTexMap.set(key, tex);
  return tex;
}

interface InstanceTransform {
  x: number;
  y: number;
  z: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

function pushInstancedBatch(
  root: THREE.Group,
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  transforms: InstanceTransform[],
  castShadow = false,
  receiveShadow = true
): void {
  if (transforms.length === 0) return;
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  mesh.name = name;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
    dummy.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.frustumCulled = false;
  mesh.computeBoundingSphere();
  root.add(mesh);
}

/**
 * Builds the complete Flagship Visual Remaster of `NEON FOUNDRY` (`120m × 120m`).
 *
 * STRICT GUARANTEES:
 *  - Invoked ONLY for `map.id === 'neon_foundry'` (never alters Dustline, Skyport, or Cyberia).
 *  - Preserves every gameplay collider, spawn point, Training Range target, cover height, and sightline 1:1.
 *  - Uses InstancedMesh batching and shared PBR materials so Desktop & Android performance stays locked.
 */
export function buildNeonFoundryRemaster(
  root: THREE.Group,
  map: ArenaMapDefinition,
  isSoftwareGl: boolean,
  disposables?: Array<{ dispose: () => void }>,
  animatedLights?: THREE.Object3D[],
  texOpts?: MapTextureOptions
): THREE.Group {
  const foundryGroup = new THREE.Group();
  foundryGroup.name = 'NEON_FOUNDRY_REMASTER_KIT';
  const halfX = map.sizeX * 0.5; // 60m
  const halfZ = map.sizeZ * 0.5; // 60m

  // ============================================================================
  // SHARED INDUSTRIAL PBR MATERIALS (Authentic metal, painted steel, concrete, hazard)
  // ============================================================================
  const foundryFloorPBR = createFoundryFloorPBRTextures(texOpts);
  const bulkheadPBR = createIndustrialBulkheadPBRTextures(texOpts);
  if (disposables) {
    for (const t of [
      foundryFloorPBR.colorMap,
      foundryFloorPBR.normalMap,
      foundryFloorPBR.roughnessMap,
      bulkheadPBR.colorMap,
      bulkheadPBR.normalMap,
      bulkheadPBR.roughnessMap,
    ]) {
      if (t) disposables.push(t);
    }
  }

  const heavySteelMat = new THREE.MeshStandardMaterial({
    color: bulkheadPBR.colorMap ? 0xd4dde8 : 0x2a3444,
    ...(bulkheadPBR.colorMap ? { map: bulkheadPBR.colorMap } : {}),
    ...(bulkheadPBR.normalMap
      ? { normalMap: bulkheadPBR.normalMap, normalScale: new THREE.Vector2(0.75, 0.75) }
      : {}),
    ...(bulkheadPBR.roughnessMap ? { roughnessMap: bulkheadPBR.roughnessMap } : {}),
    metalness: 0.72,
    roughness: 0.48,
  });
  const darkStructuralMat = new THREE.MeshStandardMaterial({
    color: 0x181f2b,
    metalness: 0.68,
    roughness: 0.52,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x2c3340,
    metalness: 0.12,
    roughness: 0.86,
  });
  const industrialYellowMat = new THREE.MeshStandardMaterial({
    color: 0xc99324,
    metalness: 0.42,
    roughness: 0.48,
  });
  const pipeCopperMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a2d,
    metalness: 0.84,
    roughness: 0.34,
  });
  const brushedAluminumMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.86,
    roughness: 0.30,
  });
  const hazardTex = getHazardStripeTexture();
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0xd8d8d8,
    ...(hazardTex ? { map: hazardTex } : {}),
    metalness: 0.25,
    roughness: 0.62,
  });
  const crateOliveSteelMat = new THREE.MeshStandardMaterial({
    color: 0x2b3632,
    metalness: 0.52,
    roughness: 0.58,
  });
  const containerSlateMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c3d,
    metalness: 0.58,
    roughness: 0.52,
  });
  const coreAmberEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xffb830,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.22,
    metalness: 0.18,
  });
  const coreCyanEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.18,
  });
  const luminaireEmissiveMat = new THREE.MeshBasicMaterial({
    color: 0xeaf4ff,
  });
  const terminalScreenMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
  });

  // ============================================================================
  // ZONE E1 — FULL-ARENA PANELED SLATE METALLIC FLOOR & WALKWAY TRIM (Zero White Glare)
  // ============================================================================
  const steelDeckTex = getSteelDeckTexture();
  const steelDeckBumpTex = getSteelDeckBumpTexture();
  const concreteApronTex = getConcreteApronTexture();

  // Full-arena continuous PBR paneled industrial steel/concrete floor with Sobel tangent normal & roughness map
  const fullSlateFloorMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2de,
    ...(foundryFloorPBR.colorMap
      ? { map: foundryFloorPBR.colorMap }
      : steelDeckTex
      ? { map: steelDeckTex }
      : {}),
    ...(foundryFloorPBR.normalMap
      ? { normalMap: foundryFloorPBR.normalMap, normalScale: new THREE.Vector2(0.85, 0.85) }
      : steelDeckBumpTex
      ? { bumpMap: steelDeckBumpTex, bumpScale: 0.04 }
      : {}),
    ...(foundryFloorPBR.roughnessMap ? { roughnessMap: foundryFloorPBR.roughnessMap } : {}),
    metalness: 0.22,
    roughness: 0.82,
    envMapIntensity: 0.36,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const metallicFloorPanels = new THREE.Mesh(
    new THREE.PlaneGeometry(map.sizeX - 0.4, map.sizeZ - 0.4),
    fullSlateFloorMat
  );
  metallicFloorPanels.name = 'FOUNDRY_METALLIC_FLOOR_PANELS';
  metallicFloorPanels.rotation.x = -Math.PI / 2;
  metallicFloorPanels.position.set(0, 0.015, 0);
  metallicFloorPanels.receiveShadow = true;
  foundryGroup.add(metallicFloorPanels);

  // Subtle industrial concrete service aprons at North (Alpha) & South (Omega) spawn bays
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0xa4b0c2,
    ...(concreteApronTex ? { map: concreteApronTex } : {}),
    metalness: 0.12,
    roughness: 0.88,
    envMapIntensity: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (const zSign of [-1, 1]) {
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(54, 24), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.018, zSign * 43);
    apron.receiveShadow = true;
    foundryGroup.add(apron);
  }

  // Matte dark recessed floor steel (low metalness -> zero grazing-angle white floor glare!)
  const recessedTrenchMat = new THREE.MeshStandardMaterial({
    color: 0x1a2230,
    metalness: 0.14,
    roughness: 0.88,
    envMapIntensity: 0.20,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Clean recessed dark steel walkway trim rails framing the main avenues & central bay
  const walkwayTrimBatch: InstanceTransform[] = [
    { x: -12.6, y: 0.022, z: -31, sx: 0.28, sy: 0.02, sz: 38 },
    { x: 12.6, y: 0.022, z: -31, sx: 0.28, sy: 0.02, sz: 38 },
    { x: -12.6, y: 0.022, z: 31, sx: 0.28, sy: 0.02, sz: 38 },
    { x: 12.6, y: 0.022, z: 31, sx: 0.28, sy: 0.02, sz: 38 },
    { x: -31, y: 0.022, z: -12.6, sx: 36, sy: 0.02, sz: 0.28 },
    { x: 31, y: 0.022, z: -12.6, sx: 36, sy: 0.02, sz: 0.28 },
    { x: -31, y: 0.022, z: 12.6, sx: 36, sy: 0.02, sz: 0.28 },
    { x: 31, y: 0.022, z: 12.6, sx: 36, sy: 0.02, sz: 0.28 },
    { x: 0, y: 0.022, z: -26, sx: 25.4, sy: 0.02, sz: 0.24 },
    { x: 0, y: 0.022, z: 26, sx: 25.4, sy: 0.02, sz: 0.24 },
  ];
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_WALKWAY_TRIM',
    new THREE.BoxGeometry(1, 1, 1),
    recessedTrenchMat,
    walkwayTrimBatch,
    false,
    true
  );

  // Recessed matte dark floor conduit channels radiating from Central Core Reactor
  const subduedTrenchCyanMat = new THREE.MeshStandardMaterial({
    color: 0x22a6c7,
    emissive: 0x0e7490,
    emissiveIntensity: 0.55,
    roughness: 0.38,
    metalness: 0.12,
  });
  const trenchGrateBatch: InstanceTransform[] = [];
  const trenchGlowBatch: InstanceTransform[] = [];
  for (const [tx, tz, sx, sz] of [
    [0, -16, 0.56, 20],
    [0, 16, 0.56, 20],
    [-16, 0, 20, 0.56],
    [16, 0, 20, 0.56],
  ]) {
    trenchGrateBatch.push({ x: tx, y: 0.022, z: tz, sx, sy: 0.016, sz });
    trenchGlowBatch.push({
      x: tx,
      y: 0.031,
      z: tz,
      sx: sx > sz ? sx * 0.90 : 0.06,
      sy: 0.008,
      sz: sz > sx ? sz * 0.90 : 0.06,
    });
  }
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_FLOOR_TRENCHES',
    new THREE.BoxGeometry(1, 1, 1),
    recessedTrenchMat,
    trenchGrateBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_FLOOR_CONDUIT_GLOW',
    new THREE.BoxGeometry(1, 1, 1),
    subduedTrenchCyanMat,
    trenchGlowBatch,
    false,
    false
  );

  // Hazard perimeter curbs framing the Central Reactor Platform (outside player foot traffic)
  const hazardCurbs: InstanceTransform[] = [
    { x: 0, y: 0.024, z: -11.4, sx: 22.8, sy: 0.03, sz: 0.55 },
    { x: 0, y: 0.024, z: 11.4, sx: 22.8, sy: 0.03, sz: 0.55 },
    { x: -11.4, y: 0.024, z: 0, sx: 0.55, sy: 0.03, sz: 22.8 },
    { x: 11.4, y: 0.024, z: 0, sx: 0.55, sy: 0.03, sz: 22.8 },
  ];
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CORE_HAZARD_CURBS',
    new THREE.BoxGeometry(1, 1, 1),
    hazardMat,
    hazardCurbs,
    false,
    true
  );

  // ============================================================================
  // ZONE A — MAIN FOUNDRY HALL: LAYERED BULKHEADS, ROOF TRUSSES, BRIDGE CRANE, LUMINAIRES
  // ============================================================================
  const pillarBatch: InstanceTransform[] = [];
  const wallPlinthBatch: InstanceTransform[] = [];
  const wallSconceBatch: InstanceTransform[] = [];
  const wallDadoBatch: InstanceTransform[] = [];
  const wallVentBatch: InstanceTransform[] = [];
  const upperBandBatch: InstanceTransform[] = [];

  // Structural I-beam wall buttress columns, heavy base plinths, sconces & recessed ventilation bays around all 4 perimeter walls
  for (let p = -50; p <= 50; p += 10) {
    // North & South walls
    for (const zSign of [-1, 1]) {
      const wz = zSign * (halfZ - 0.85);
      pillarBatch.push({ x: p, y: 7.2, z: wz, sx: 1.15, sy: 14.4, sz: 1.4 });
      wallPlinthBatch.push({ x: p, y: 0.55, z: zSign * (halfZ - 1.05), sx: 1.75, sy: 1.10, sz: 1.85 });
      wallVentBatch.push({ x: p + 5, y: 5.4, z: zSign * (halfZ - 0.45), sx: 5.2, sy: 2.2, sz: 0.45 });
      if (Math.abs(p) <= 40 && p % 20 === 0) {
        wallSconceBatch.push({ x: p, y: 6.4, z: zSign * (halfZ - 1.58), sx: 0.32, sy: 1.45, sz: 0.14 });
      }
    }
    // West & East walls
    for (const xSign of [-1, 1]) {
      const wx = xSign * (halfX - 0.85);
      pillarBatch.push({ x: wx, y: 7.2, z: p, sx: 1.4, sy: 14.4, sz: 1.15 });
      wallPlinthBatch.push({ x: xSign * (halfX - 1.05), y: 0.55, z: p, sx: 1.85, sy: 1.10, sz: 1.75 });
      wallVentBatch.push({ x: xSign * (halfX - 0.45), y: 5.4, z: p + 5, sx: 0.45, sy: 2.2, sz: 5.2 });
      if (Math.abs(p) <= 40 && p % 20 === 0) {
        wallSconceBatch.push({ x: xSign * (halfX - 1.58), y: 6.4, z: p, sx: 0.14, sy: 1.45, sz: 0.32 });
      }
    }
  }
  // Concrete lower dado wainscot & upper crane-rail ledge around the full perimeter
  for (const zSign of [-1, 1]) {
    wallDadoBatch.push({ x: 0, y: 1.35, z: zSign * (halfZ - 0.55), sx: map.sizeX - 1.2, sy: 2.7, sz: 0.9 });
    upperBandBatch.push({ x: 0, y: 10.1, z: zSign * (halfZ - 1.1), sx: map.sizeX - 2, sy: 0.85, sz: 1.4 });
  }
  for (const xSign of [-1, 1]) {
    wallDadoBatch.push({ x: xSign * (halfX - 0.55), y: 1.35, z: 0, sx: 0.9, sy: 2.7, sz: map.sizeZ - 1.2 });
    upperBandBatch.push({ x: xSign * (halfX - 1.1), y: 10.1, z: 0, sx: 1.4, sy: 0.85, sz: map.sizeZ - 2 });
  }

  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_WALL_BUTTRESSES',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    pillarBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_WALL_PLINTHS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    wallPlinthBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_WALL_SCONCES',
    new THREE.BoxGeometry(1, 1, 1),
    luminaireEmissiveMat,
    wallSconceBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_WALL_CONCRETE_DADO',
    new THREE.BoxGeometry(1, 1, 1),
    concreteMat,
    wallDadoBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_WALL_VENTS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    wallVentBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CRANE_RAIL_LEDGES',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    upperBandBatch,
    false,
    true
  );

  // Industrial Sector Signage Banners mounted on the 4 perimeter bulkheads
  const signConfigs: Array<{
    key: string;
    title: string;
    subtitle: string;
    accent: string;
    pos: [number, number, number];
    ry: number;
  }> = [
    {
      key: 'alpha_bay',
      title: 'BAY 01 // ALPHA FOUNDRY',
      subtitle: 'HEAVY ASSEMBLY · SECTOR NORTH',
      accent: '#38bdf8',
      pos: [0, 8.2, -halfZ + 1.25],
      ry: 0,
    },
    {
      key: 'omega_bay',
      title: 'BAY 02 // OMEGA SMELTER',
      subtitle: 'THERMAL CONDUIT · SECTOR SOUTH',
      accent: '#f59e0b',
      pos: [0, 8.2, halfZ - 1.25],
      ry: Math.PI,
    },
    {
      key: 'west_bay',
      title: 'WEST CATWALK // PRESS LINE',
      subtitle: 'ELEVATED DECK +3.0M · CAUTION',
      accent: '#eab308',
      pos: [-halfX + 1.25, 8.2, 0],
      ry: Math.PI / 2,
    },
    {
      key: 'east_bay',
      title: 'EAST CATWALK // POWER GRID',
      subtitle: 'HIGH VOLTAGE CONDUIT · +3.0M',
      accent: '#38bdf8',
      pos: [halfX - 1.25, 8.2, 0],
      ry: -Math.PI / 2,
    },
  ];
  const signGeo = new THREE.PlaneGeometry(14.5, 3.6);
  for (const sc of signConfigs) {
    const tex = getSignageTexture(sc.key, sc.title, sc.subtitle, sc.accent);
    if (!tex) continue;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.45,
      metalness: 0.25,
    });
    const m = new THREE.Mesh(signGeo, mat);
    m.position.set(sc.pos[0], sc.pos[1], sc.pos[2]);
    m.rotation.y = sc.ry;
    foundryGroup.add(m);
  }

  // Overhead Roof Truss Network (7 deep Warren steel trusses spanning the entire hall)
  const trussChordBatch: InstanceTransform[] = [];
  const trussStrutBatch: InstanceTransform[] = [];
  const luminaireHousingBatch: InstanceTransform[] = [];
  const luminaireLensBatch: InstanceTransform[] = [];

  for (let z = -45; z <= 45; z += 15) {
    // Bottom & top chords
    trussChordBatch.push({ x: 0, y: 12.85, z, sx: map.sizeX - 2.4, sy: 0.42, sz: 0.55 });
    trussChordBatch.push({ x: 0, y: 14.35, z, sx: map.sizeX - 2.4, sy: 0.42, sz: 0.55 });
    // Diagonal truss web struts
    for (let x = -52; x <= 52; x += 8) {
      const tilt = (Math.floor((x + 52) / 8) % 2 === 0 ? 1 : -1) * 0.62;
      trussStrutBatch.push({ x, y: 13.6, z, rz: tilt, sx: 0.22, sy: 2.05, sz: 0.28 });
    }
    // Suspended High-Bay Industrial Luminaires beneath trusses
    for (const lx of [-34, -14, 14, 34]) {
      luminaireHousingBatch.push({ x: lx, y: 12.32, z, sx: 2.8, sy: 0.34, sz: 0.82 });
      luminaireLensBatch.push({ x: lx, y: 12.12, z, sx: 2.45, sy: 0.08, sz: 0.58 });
    }
  }
  // Longitudinal ceiling purlins tying the trusses together
  for (const px of [-36, -18, 0, 18, 36]) {
    trussChordBatch.push({ x: px, y: 14.55, z: 0, sx: 0.45, sy: 0.38, sz: map.sizeZ - 2 });
  }
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_ROOF_TRUSS_CHORDS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    trussChordBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_ROOF_TRUSS_WEB',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    trussStrutBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_HIGHBAY_HOUSINGS',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    luminaireHousingBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_HIGHBAY_LENSES',
    new THREE.BoxGeometry(1, 1, 1),
    luminaireEmissiveMat,
    luminaireLensBatch,
    false,
    false
  );

  // Full Corrugated Industrial Steel Roof Deck (eliminates pitch-black ceiling void!)
  const roofDeckMat = new THREE.MeshStandardMaterial({
    color: 0x171e29,
    ...(bulkheadPBR.normalMap
      ? { normalMap: bulkheadPBR.normalMap, normalScale: new THREE.Vector2(0.65, 0.65) }
      : {}),
    metalness: 0.58,
    roughness: 0.64,
    side: THREE.FrontSide,
  });
  const roofDeck = new THREE.Mesh(new THREE.PlaneGeometry(map.sizeX + 2, map.sizeZ + 2), roofDeckMat);
  roofDeck.name = 'FOUNDRY_ROOF_DECK';
  roofDeck.rotation.x = Math.PI / 2;
  roofDeck.position.set(0, 14.88, 0);
  foundryGroup.add(roofDeck);

  // Recessed Framed Industrial Skylight Coffers (frosted daylight glass + steel curb & muntin frames, zero harsh white blocks)
  const skylightMat = new THREE.MeshStandardMaterial({
    color: 0x9ec5e6,
    emissive: 0x7cb6e6,
    emissiveIntensity: 0.68,
    roughness: 0.34,
    metalness: 0.14,
  });
  const skylightBayBatch: InstanceTransform[] = [];
  const skylightFrameBatch: InstanceTransform[] = [];
  for (const zBay of [-37.5, -22.5, -7.5, 7.5, 22.5, 37.5]) {
    for (const xBay of [-12, 0, 12]) {
      skylightBayBatch.push({
        x: xBay,
        y: 14.72,
        z: zBay,
        sx: 8.2,
        sy: 0.08,
        sz: 5.8,
      });
      // Outer recessed steel coffer curb + central structural muntin bars dividing the skylight glazing
      skylightFrameBatch.push(
        { x: xBay, y: 14.64, z: zBay - 2.95, sx: 8.6, sy: 0.34, sz: 0.24 },
        { x: xBay, y: 14.64, z: zBay + 2.95, sx: 8.6, sy: 0.34, sz: 0.24 },
        { x: xBay - 4.18, y: 14.64, z: zBay, sx: 0.24, sy: 0.34, sz: 6.1 },
        { x: xBay + 4.18, y: 14.64, z: zBay, sx: 0.24, sy: 0.34, sz: 6.1 },
        { x: xBay, y: 14.66, z: zBay, sx: 0.14, sy: 0.2, sz: 5.8 },
        { x: xBay, y: 14.66, z: zBay, sx: 8.2, sy: 0.2, sz: 0.14 }
      );
    }
  }
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CEILING_SKYLIGHTS',
    new THREE.BoxGeometry(1, 1, 1),
    skylightMat,
    skylightBayBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_SKYLIGHT_COFFER_FRAMES',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    skylightFrameBatch,
    false,
    false
  );

  // Overhead Brushed-Steel Industrial HVAC Duct Runs, Bolted Flange Collars & Truss Hanger Rods
  const hvacDuctBatch: InstanceTransform[] = [];
  const hvacHangerBatch: InstanceTransform[] = [];
  for (const xSign of [-1, 1]) {
    const dx = xSign * 24.5;
    hvacDuctBatch.push({ x: dx, y: 11.78, z: 0, sx: 1.55, sy: 0.92, sz: 102 });
    for (let dz = -44; dz <= 44; dz += 11) {
      hvacDuctBatch.push({ x: dx, y: 11.78, z: dz, sx: 1.78, sy: 1.12, sz: 0.22 });
      hvacHangerBatch.push(
        { x: dx - 0.82, y: 13.3, z: dz, sx: 0.08, sy: 2.9, sz: 0.08 },
        { x: dx + 0.82, y: 13.3, z: dz, sx: 0.08, sy: 2.9, sz: 0.08 }
      );
    }
  }
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CEILING_HVAC_DUCTS',
    new THREE.BoxGeometry(1, 1, 1),
    brushedAluminumMat,
    hvacDuctBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_HVAC_HANGERS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    hvacHangerBatch,
    false,
    false
  );

  // Iconic Traveling Overhead Bridge Crane (spans hall at z = -11, y = 11.15m)
  const craneGroup = new THREE.Group();
  craneGroup.name = 'FOUNDRY_BRIDGE_CRANE';
  const craneY = FOUNDRY_SCALE_STANDARDS.bridgeCraneY;
  const craneZ = -11.5;
  const girderGeo = new THREE.BoxGeometry(map.sizeX - 3.6, 1.05, 0.72);
  for (const gz of [-1.25, 1.25]) {
    const girder = new THREE.Mesh(girderGeo, industrialYellowMat);
    girder.position.set(0, craneY, craneZ + gz);
    craneGroup.add(girder);
  }
  // End-truck bogies riding on the East & West crane rail ledges
  const bogieGeo = new THREE.BoxGeometry(1.4, 1.3, 4.4);
  for (const xSign of [-1, 1]) {
    const bogie = new THREE.Mesh(bogieGeo, darkStructuralMat);
    bogie.position.set(xSign * (halfX - 2.1), craneY - 0.1, craneZ);
    craneGroup.add(bogie);
  }
  // Central hoist trolley assembly (gently oscillates along the bridge crane girders high above combat)
  const trolleyGroup = new THREE.Group();
  trolleyGroup.name = 'FOUNDRY_CRANE_TROLLEY';
  trolleyGroup.position.set(12, craneY, craneZ);
  trolleyGroup.userData = {
    animType: 'oscillate_x',
    baseX: 0,
    ampX: 22,
    speed: 0.14,
    phase: 0.4,
  };
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.45, 3.6), heavySteelMat);
  trolley.position.set(0, 0.35, 0);
  trolleyGroup.add(trolley);
  const trolleyBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.45), coreAmberEmissiveMat);
  trolleyBeacon.position.set(0, 1.18, 0);
  trolleyGroup.add(trolleyBeacon);
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 2.2, 14),
    brushedAluminumMat
  );
  drum.rotation.z = Math.PI / 2;
  drum.position.set(0, -0.5, 0);
  trolleyGroup.add(drum);
  const cableGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8);
  for (const cx of [-0.45, 0.45]) {
    const cable = new THREE.Mesh(cableGeo, brushedAluminumMat);
    cable.position.set(cx, -1.8, 0);
    trolleyGroup.add(cable);
  }
  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 0.75), hazardMat);
  hookBlock.position.set(0, -3.1, 0);
  trolleyGroup.add(hookBlock);

  // Suspended Molten Crucible Pouring Ladle carried high overhead (y = 6.9..8.1m, zero route obstruction)
  const ladleShell = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 0.88, 1.35, 14),
    darkStructuralMat
  );
  ladleShell.name = 'FOUNDRY_CRANE_LADLE';
  ladleShell.position.set(0, -4.15, 0);
  trolleyGroup.add(ladleShell);
  const ladleRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.16, 0.11, 8, 16),
    industrialYellowMat
  );
  ladleRim.rotation.x = Math.PI / 2;
  ladleRim.position.set(0, -3.52, 0);
  trolleyGroup.add(ladleRim);
  const ladleMoltenGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 1.02, 0.14, 14),
    coreAmberEmissiveMat
  );
  ladleMoltenGlow.position.set(0, -3.54, 0);
  trolleyGroup.add(ladleMoltenGlow);

  craneGroup.add(trolleyGroup);
  if (animatedLights) {
    animatedLights.push(trolleyGroup);
  }
  foundryGroup.add(craneGroup);

  // Overhead Coolant & Hydraulic Pipe Runs along X = ±37 and Z = ±44
  const overheadPipeBatch: InstanceTransform[] = [];
  const pipeFlangeBatch: InstanceTransform[] = [];
  for (const xSign of [-1, 1]) {
    const px = xSign * 38.5;
    overheadPipeBatch.push({ x: px, y: 9.4, z: 0, rx: Math.PI / 2, sx: 0.42, sy: 108, sz: 0.42 });
    overheadPipeBatch.push({ x: px - xSign * 1.1, y: 9.0, z: 0, rx: Math.PI / 2, sx: 0.28, sy: 108, sz: 0.28 });
    for (let z = -44; z <= 44; z += 11) {
      pipeFlangeBatch.push({ x: px, y: 9.4, z, rx: Math.PI / 2, sx: 0.56, sy: 0.26, sz: 0.56 });
    }
  }
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_OVERHEAD_PIPES',
    new THREE.CylinderGeometry(1, 1, 1, 12),
    pipeCopperMat,
    overheadPipeBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_PIPE_FLANGES',
    new THREE.CylinderGeometry(1, 1, 1, 12),
    brushedAluminumMat,
    pipeFlangeBatch,
    false,
    false
  );

  // ============================================================================
  // ZONE C — ENERGY PRODUCTION: ENGINEERED MULTI-TIER CENTRAL PLASMA REACTOR (`(0,0)`)
  // Owns the entire centerpiece cleanly inside `core_monolith` (4.2×6.8×4.2, y=1.6..8.4m)
  // and rises mechanically into the ceiling collector manifold at y=14.8m!
  // ============================================================================
  const coreGroup = new THREE.Group();
  coreGroup.name = 'FOUNDRY_ENERGY_CORE_REACTOR';

  // Heavy chamfered octagonal armored base plinth seated flush on the y=1.6m platform deck
  const coreBasePlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(2.38, 2.65, 1.35, 8),
    darkStructuralMat
  );
  coreBasePlinth.rotation.y = Math.PI / 8;
  coreBasePlinth.position.y = 2.275;
  coreGroup.add(coreBasePlinth);

  const coreBaseCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(2.26, 2.38, 0.34, 8),
    industrialYellowMat
  );
  coreBaseCollar.rotation.y = Math.PI / 8;
  coreBaseCollar.position.y = 3.08;
  coreGroup.add(coreBaseCollar);

  // Inner sculpted pressure containment vessel (y=3.2..8.2m) with dark steel vertical shielding staves
  const coreInnerVessel = new THREE.Mesh(
    createRibbedPressureVesselGeo(),
    heavySteelMat
  );
  coreInnerVessel.scale.set(1.76, 5.1, 1.76);
  coreInnerVessel.position.y = 5.75;
  coreGroup.add(coreInnerVessel);

  // Recessed glowing plasma reaction chamber visible between the vertical armor containment staves
  const coreReactionCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.48, 1.48, 4.4, 16),
    coreCyanEmissiveMat
  );
  coreReactionCore.position.y = 5.65;
  coreGroup.add(coreReactionCore);

  // 8 radial heavy chamfered steel armor containment ribs & bolted clamps
  const ribGeo = createBeveledBlockGeometry(0.62, 6.75, 0.62, 0.08);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(ribGeo, darkStructuralMat);
    rib.position.set(Math.cos(a) * 2.02, 5.02, Math.sin(a) * 2.02);
    rib.rotation.y = -a;
    coreGroup.add(rib);
  }
  const braceBandGeo = new THREE.CylinderGeometry(2.04, 2.04, 0.24, 16);
  for (const by of [4.1, 5.65, 7.2]) {
    const band = new THREE.Mesh(braceBandGeo, darkStructuralMat);
    band.position.y = by;
    coreGroup.add(band);
  }

  // Dual mechanically clamped plasma containment sight-rings
  const ringGeo = new THREE.TorusGeometry(2.22, 0.09, 10, 32);
  ringGeo.rotateX(Math.PI / 2);
  const ringLower = new THREE.Mesh(ringGeo, coreAmberEmissiveMat);
  ringLower.position.y = 3.52;
  const ringUpper = new THREE.Mesh(ringGeo, coreCyanEmissiveMat);
  ringUpper.position.y = 6.45;
  coreGroup.add(ringLower, ringUpper);

  // Upper reactor turbine collector rising cleanly from y = 8.3m into ceiling exhaust manifold (y = 14.7m)
  const coreCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(2.42, 2.58, 0.68, 16),
    darkStructuralMat
  );
  coreCollar.position.y = 8.48;
  coreGroup.add(coreCollar);

  const coreSafetyBand = new THREE.Mesh(
    new THREE.CylinderGeometry(2.48, 2.48, 0.18, 16),
    industrialYellowMat
  );
  coreSafetyBand.position.y = 8.68;
  coreGroup.add(coreSafetyBand);

  const coreTowerCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.88, 2.25, 5.6, 16),
    heavySteelMat
  );
  coreTowerCore.position.y = 11.4;
  coreGroup.add(coreTowerCore);

  // Ceiling collector hood anchoring the reactor cleanly into the industrial roof deck
  const ceilingCollector = new THREE.Mesh(
    new THREE.CylinderGeometry(3.45, 2.45, 1.15, 12),
    darkStructuralMat
  );
  ceilingCollector.position.y = 14.25;
  coreGroup.add(ceilingCollector);

  // 4 cantilevered steel support arms mechanically holding the reactor plasma emitter halo (never floating!)
  const haloArmGeo = new THREE.BoxGeometry(1.45, 0.24, 0.34);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const arm = new THREE.Mesh(haloArmGeo, darkStructuralMat);
    arm.position.set(Math.cos(a) * 2.9, 8.95, Math.sin(a) * 2.9);
    arm.rotation.y = -a;
    coreGroup.add(arm);
  }

  // Precision glowing cyan plasma emitter halo ring circling the upper central reactor core
  const haloRingMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.55,
    roughness: 0.22,
    metalness: 0.22,
  });
  const haloRingGeo = new THREE.TorusGeometry(3.55, 0.12, 12, 48);
  haloRingGeo.rotateX(Math.PI / 2);
  const reactorHalo = new THREE.Mesh(haloRingGeo, haloRingMat);
  reactorHalo.name = 'FOUNDRY_REACTOR_CYAN_HALO';
  reactorHalo.position.y = 8.95;
  coreGroup.add(reactorHalo);

  // Armored outer shroud ring framing the halo emitter
  const haloShroud = new THREE.Mesh(
    new THREE.TorusGeometry(3.72, 0.08, 8, 48),
    darkStructuralMat
  );
  haloShroud.rotation.x = Math.PI / 2;
  haloShroud.position.y = 8.95;
  coreGroup.add(haloShroud);

  // Dual Counter-Rotating Plasma Containment Gyro-Rings & Vertical Core Energy Column
  const gyroOuter = new THREE.Group();
  gyroOuter.name = 'FOUNDRY_REACTOR_GYRO_OUTER';
  gyroOuter.position.set(0, 9.2, 0);
  gyroOuter.userData = { animType: 'spin_tilt', speedY: 0.56, speedX: 0.24, tiltAmp: 0.22, phase: 0 };
  const gyroOuterRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.095, 10, 44), brushedAluminumMat);
  gyroOuterRing.rotation.x = Math.PI / 2;
  gyroOuter.add(gyroOuterRing);
  const gyroOuterGlow = new THREE.Mesh(new THREE.TorusGeometry(4.08, 0.045, 8, 44), coreCyanEmissiveMat);
  gyroOuterGlow.rotation.x = Math.PI / 2;
  gyroOuter.add(gyroOuterGlow);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const node = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), industrialYellowMat);
    node.position.set(Math.cos(a) * 4.2, 0, Math.sin(a) * 4.2);
    gyroOuter.add(node);
  }
  coreGroup.add(gyroOuter);
  if (animatedLights) animatedLights.push(gyroOuter);

  const gyroInner = new THREE.Group();
  gyroInner.name = 'FOUNDRY_REACTOR_GYRO_INNER';
  gyroInner.position.set(0, 9.2, 0);
  gyroInner.userData = { animType: 'spin_tilt', speedY: -0.82, speedX: -0.34, tiltAmp: 0.28, phase: 1.4 };
  const gyroInnerRing = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.075, 10, 40), coreAmberEmissiveMat);
  gyroInnerRing.rotation.x = Math.PI / 2;
  gyroInner.add(gyroInnerRing);
  coreGroup.add(gyroInner);
  if (animatedLights) animatedLights.push(gyroInner);

  const plasmaBeamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const plasmaBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 5.4, 16, 1, true), plasmaBeamMat);
  plasmaBeam.name = 'FOUNDRY_REACTOR_PLASMA_BEAM';
  plasmaBeam.position.y = 11.2;
  coreGroup.add(plasmaBeam);

  const coreGlowChamber = new THREE.Mesh(
    new THREE.CylinderGeometry(2.02, 2.02, 1.05, 16),
    coreCyanEmissiveMat
  );
  coreGlowChamber.position.y = 10.25;
  coreGroup.add(coreGlowChamber);

  const finTransforms: InstanceTransform[] = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    finTransforms.push({
      x: Math.cos(ang) * 2.28,
      y: 11.2,
      z: Math.sin(ang) * 2.28,
      ry: -ang,
      sx: 0.56,
      sy: 4.8,
      sz: 0.20,
    });
  }
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CORE_COOLING_FINS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    finTransforms,
    false,
    true
  );

  // 4 elevated high-voltage conduit trunks arching from Core Reactor out to the 4 hall quadrants (at y = 10.6m)
  const coreConduitGeo = new THREE.CylinderGeometry(0.32, 0.32, 24, 10);
  for (const [cx, cz, rx, rz] of [
    [0, -14, Math.PI / 2, 0],
    [0, 14, Math.PI / 2, 0],
    [-14, 0, 0, Math.PI / 2],
    [14, 0, 0, Math.PI / 2],
  ]) {
    const trunk = new THREE.Mesh(coreConduitGeo, pipeCopperMat);
    trunk.position.set(cx, 10.6, cz);
    trunk.rotation.set(rx, 0, rz);
    coreGroup.add(trunk);
  }
  foundryGroup.add(coreGroup);

  // ============================================================================
  // ZONE B & D — MACHINERY STATIONS, SHIPPING CONTAINERS, TACTICAL COVER & CATWALKS
  // Strictly fitted 1:1 to existing NEON_FOUNDRY_MAP colliders!
  // ============================================================================
  const machineTopBatch: InstanceTransform[] = [];
  const machinePistonBatch: InstanceTransform[] = [];
  const machineTerminalBatch: InstanceTransform[] = [];
  const machineScreenBatch: InstanceTransform[] = [];
  const containerRibBatch: InstanceTransform[] = [];
  const coverCapBatch: InstanceTransform[] = [];
  const coverFootBatch: InstanceTransform[] = [];
  const catwalkPostBatch: InstanceTransform[] = [];
  const catwalkRailBatch: InstanceTransform[] = [];
  const catwalkUnderBeamBatch: InstanceTransform[] = [];

  for (const c of map.colliders) {
    const w = c.maxX - c.minX;
    const h = c.maxY - c.minY;
    const d = c.maxZ - c.minZ;
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;

    if (c.id.includes('bunker')) {
      // Transform the 4 outer bunkers (`2.6m` tall) into heavy Hydraulic Forging Press / CNC Machinery Bays
      // Overhead exhaust hood & hydraulic cylinder stacks sit cleanly ON TOP (`y >= 2.6m`) so ground collision is 100% unchanged!
      machineTopBatch.push({ x: cx, y: c.maxY + 0.52, z: cz, sx: w * 0.82, sy: 0.96, sz: d * 0.72 });
      machineTopBatch.push({ x: cx, y: c.maxY + 1.18, z: cz, sx: w * 0.56, sy: 0.42, sz: d * 0.48 });
      // Twin vertical hydraulic exhaust stacks rising to overhead coolant pipe network
      for (const oz of [-d * 0.24, d * 0.24]) {
        machinePistonBatch.push({ x: cx, y: c.maxY + 3.4, z: cz + oz, sx: 0.26, sy: 6.4, sz: 0.26 });
      }
      // Flush-mounted industrial diagnostic terminal screen on inner face (facing arena center)
      const faceX = cx < 0 ? c.maxX + 0.06 : c.minX - 0.06;
      machineTerminalBatch.push({ x: faceX, y: 1.48, z: cz, sx: 0.12, sy: 0.76, sz: 1.35 });
      machineScreenBatch.push({
        x: faceX + (cx < 0 ? 0.065 : -0.065),
        y: 1.52,
        z: cz,
        sx: 0.02,
        sy: 0.52,
        sz: 1.08,
      });
    } else if (c.id === 'slide_duct_west' || c.id === 'slide_duct_east') {
      // Sculpted chamfered industrial air-handler cowl strictly inside collider bounds (preserves exact 1.30m slide clearance!)
      const ductCowl = new THREE.Mesh(
        createBeveledPortalBeamGeometry(w, h, d),
        heavySteelMat
      );
      ductCowl.position.set(cx, c.minY + h * 0.5, cz);
      ductCowl.receiveShadow = true;
      foundryGroup.add(ductCowl);

      coverCapBatch.push({ x: cx, y: c.maxY + 0.16, z: cz, sx: w * 0.88, sy: 0.30, sz: d * 0.82 });
      // Twin vertical insulated exhaust risers tying the air-handler duct up into the ceiling HVAC trunk
      machinePistonBatch.push({ x: cx - w * 0.22, y: c.maxY + 4.4, z: cz, sx: 0.38, sy: 8.6, sz: 0.38 });
      machinePistonBatch.push({ x: cx + w * 0.22, y: c.maxY + 4.4, z: cz, sx: 0.38, sy: 8.6, sz: 0.38 });
      // Hazard clearance fascia strictly above minY = 1.30m
      coverFootBatch.push({ x: cx, y: c.minY + 0.10, z: c.minZ - 0.04, sx: w * 0.84, sy: 0.16, sz: 0.08 });
      coverFootBatch.push({ x: cx, y: c.minY + 0.10, z: c.maxZ + 0.04, sx: w * 0.84, sy: 0.16, sz: 0.08 });
    } else if (c.id.startsWith('pillar_')) {
      // Heavy industrial steel collar bands around the 4 main structural pillars
      for (const py of [1.2, 4.5, 7.8]) {
        coverCapBatch.push({ x: cx, y: py, z: cz, sx: w + 0.22, sy: 0.28, sz: d + 0.22 });
      }
      machineTerminalBatch.push({
        x: cx,
        y: 1.5,
        z: cz < 0 ? c.maxZ + 0.06 : c.minZ - 0.06,
        sx: 0.85,
        sy: 0.62,
        sz: 0.10,
      });
      machineScreenBatch.push({
        x: cx,
        y: 1.52,
        z: cz < 0 ? c.maxZ + 0.12 : c.minZ - 0.12,
        sx: 0.66,
        sy: 0.42,
        sz: 0.02,
      });
    } else if (c.id.startsWith('crate_')) {
      // Corrugated steel shipping container / reinforced military ordnance crate ribbing fitted 1:1 to collider
      const ribCount = Math.max(3, Math.floor(Math.max(w, d) / 0.68));
      const alongX = w >= d;
      for (let i = 0; i < ribCount; i++) {
        const frac = (i + 0.5) / ribCount - 0.5;
        if (alongX) {
          containerRibBatch.push({
            x: cx + frac * (w - 0.26),
            y: c.minY + h * 0.5,
            z: cz,
            sx: 0.14,
            sy: h * 0.92,
            sz: d + 0.08,
          });
        } else {
          containerRibBatch.push({
            x: cx,
            y: c.minY + h * 0.5,
            z: cz + frac * (d - 0.26),
            sx: w + 0.08,
            sy: h * 0.92,
            sz: 0.14,
          });
        }
      }
      // Steel top corner bumper frame + heavy recessed base plinth + 4 armored corner bumper columns
      coverCapBatch.push({ x: cx, y: c.maxY + 0.035, z: cz, sx: w + 0.08, sy: 0.09, sz: d + 0.08 });
      coverCapBatch.push({ x: cx, y: c.minY + 0.06, z: cz, sx: w + 0.12, sy: 0.12, sz: d + 0.12 });
      for (const sx of [-0.5, 0.5]) {
        for (const sz of [-0.5, 0.5]) {
          containerRibBatch.push({
            x: cx + sx * (w + 0.02),
            y: c.minY + h * 0.5,
            z: cz + sz * (d + 0.02),
            sx: 0.18,
            sy: h + 0.04,
            sz: 0.18,
          });
        }
      }
    } else if (
      c.id.includes('cover') ||
      c.id.startsWith('spawn_shield_') ||
      c.id.startsWith('spawn_wing_')
    ) {
      // Tactical reinforced steel blast barrier cap & base stabilizer shoes (1:1 collider footprint)
      coverCapBatch.push({ x: cx, y: c.maxY + 0.04, z: cz, sx: w + 0.10, sy: 0.10, sz: d + 0.10 });
      if (c.minY < 0.1) {
        coverFootBatch.push({ x: cx, y: 0.08, z: cz, sx: w + 0.16, sy: 0.16, sz: d + 0.18 });
      }
    } else if (c.id === 'catwalk_west' || c.id === 'catwalk_east') {
      // Heavy industrial fascia girders, outer safety handrails & structural stanchions
      const isWest = c.id === 'catwalk_west';
      const innerEdgeX = isWest ? c.maxX - 0.16 : c.minX + 0.16;
      const outerEdgeX = isWest ? c.minX + 0.18 : c.maxX - 0.18;

      for (let z = c.minZ + 2; z <= c.maxZ - 2; z += 7.5) {
        catwalkPostBatch.push({
          x: outerEdgeX,
          y: c.maxY + FOUNDRY_SCALE_STANDARDS.catwalkRailingHeightM * 0.5,
          z,
          sx: 0.09,
          sy: FOUNDRY_SCALE_STANDARDS.catwalkRailingHeightM,
          sz: 0.09,
        });
        // Vertical steel fascia ribs along inner drop edge
        catwalkUnderBeamBatch.push({ x: innerEdgeX, y: c.maxY * 0.5, z, sx: 0.22, sy: c.maxY, sz: 0.34 });
      }
      catwalkRailBatch.push({
        x: outerEdgeX,
        y: c.maxY + FOUNDRY_SCALE_STANDARDS.catwalkRailingHeightM,
        z: cz,
        sx: 0.10,
        sy: 0.10,
        sz: d,
      });
      catwalkRailBatch.push({
        x: outerEdgeX,
        y: c.maxY + FOUNDRY_SCALE_STANDARDS.catwalkRailingHeightM * 0.52,
        z: cz,
        sx: 0.08,
        sy: 0.08,
        sz: d,
      });
      catwalkUnderBeamBatch.push({
        x: innerEdgeX,
        y: c.maxY - 0.22,
        z: cz,
        sx: 0.26,
        sy: 0.44,
        sz: d,
      });
    }
  }

  // Non-blocking outer perimeter industrial pressure silos & storage service bays (at |x|=56.2, zero route interference)
  const bgContainerBatch: InstanceTransform[] = [];
  const siloCylinderBatch: InstanceTransform[] = [];
  const siloDomeBatch: InstanceTransform[] = [];
  const siloCollarBatch: InstanceTransform[] = [];
  const drumClusterBatch: InstanceTransform[] = [];
  const catwalkKneeBraceBatch: InstanceTransform[] = [];
  const beveledBarrierBatch: InstanceTransform[] = [];
  const coreButtressBatch: InstanceTransform[] = [];
  const floorTrenchBatch: InstanceTransform[] = [];
  const platformTankBodyBatch: InstanceTransform[] = [];
  const platformTankDomeBatch: InstanceTransform[] = [];
  const platformTankRingBatch: InstanceTransform[] = [];
  const plasmaTowerCoreBatch: InstanceTransform[] = [];
  const plasmaTowerCollarBatch: InstanceTransform[] = [];
  const crateHazardPanelBatch: InstanceTransform[] = [];

  for (const xSign of [-1, 1]) {
    for (const pz of [-46, 46]) {
      bgContainerBatch.push({ x: xSign * 56.2, y: 1.65, z: pz, sx: 3.4, sy: 3.3, sz: 7.4 });
    }
    // Tall cylindrical pressurized coolant silos with domed caps & flanged steel collars at mid-perimeter alcoves
    for (const pz of [-26, -21, 21, 26]) {
      const sxPos = xSign * 55.8;
      siloCylinderBatch.push({ x: sxPos, y: 3.2, z: pz, sx: 1.55, sy: 6.4, sz: 1.55 });
      siloDomeBatch.push({ x: sxPos, y: 6.4, z: pz, sx: 1.52, sy: 1.15, sz: 1.52 });
      siloCollarBatch.push({ x: sxPos, y: 1.6, z: pz, sx: 1.68, sy: 0.24, sz: 1.68 });
      siloCollarBatch.push({ x: sxPos, y: 4.5, z: pz, sx: 1.68, sy: 0.24, sz: 1.68 });
    }
  }

  // Angled A-frame structural buttresses radiating around Central Energy Core (`core_monolith`)
  const coreMono = map.colliders.find((c) => c.id === 'core_monolith');
  if (coreMono) {
    const mcX = (coreMono.minX + coreMono.maxX) * 0.5;
    const mcZ = (coreMono.minZ + coreMono.maxZ) * 0.5;
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4;
      const dist = 2.45;
      coreButtressBatch.push({
        x: mcX + Math.cos(ang) * dist,
        y: coreMono.minY + 2.4,
        z: mcZ + Math.sin(ang) * dist,
        ry: -ang,
        rz: 0.22,
        sx: 0.42,
        sy: 5.2,
        sz: 0.56,
      });
    }
  }

  // Distinct cylindrical industrial storage drums seated cleanly atop crate clusters,
  // beveled trapezoidal barrier caps on mid-cover/spawn shields, and diagonal 45-deg catwalk knee braces
  for (const c of map.colliders) {
    const w = c.maxX - c.minX;
    const h = c.maxY - c.minY;
    const d = c.maxZ - c.minZ;
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;

    if (c.id.startsWith('crate_') && c.maxY <= 2.2) {
      // Cluster of 2-3 cylindrical steel coolant/ordnance drums resting flush on top of lower cargo crates
      drumClusterBatch.push({
        x: cx - w * 0.22,
        y: c.maxY + 0.44,
        z: cz - d * 0.16,
        sx: 0.32,
        sy: 0.86,
        sz: 0.32,
      });
      drumClusterBatch.push({
        x: cx + w * 0.18,
        y: c.maxY + 0.44,
        z: cz + d * 0.14,
        sx: 0.32,
        sy: 0.86,
        sz: 0.32,
      });
      // Industrial warning hazard panel mounted flush on front/back faces of midground cabinets
      crateHazardPanelBatch.push({
        x: cx + w * 0.16,
        y: c.minY + h * 0.48,
        z: cz < 0 ? c.minZ - 0.04 : c.maxZ + 0.04,
        sx: Math.min(1.1, w * 0.34),
        sy: Math.min(0.95, h * 0.56),
        sz: 0.04,
      });
    } else if (c.id.startsWith('pillar_')) {
      // Caged cylindrical cyan plasma conduit collector rising cleanly atop the 4 inner structural pillars
      const baseTop = c.maxY;
      plasmaTowerCoreBatch.push({
        x: cx,
        y: baseTop + 1.85,
        z: cz,
        sx: Math.min(w, d) * 0.34,
        sy: 3.5,
        sz: Math.min(w, d) * 0.34,
      });
      for (const cy of [0.35, 1.35, 2.35, 3.45]) {
        plasmaTowerCollarBatch.push({
          x: cx,
          y: baseTop + cy,
          z: cz,
          sx: w * 0.96,
          sy: 0.24,
          sz: d * 0.96,
        });
      }
      // 4 vertical armored cage bars enclosing the plasma cylinder so it reads as engineered containment
      for (const ox of [-w * 0.38, w * 0.38]) {
        for (const oz of [-d * 0.38, d * 0.38]) {
          plasmaTowerCollarBatch.push({
            x: cx + ox,
            y: baseTop + 1.85,
            z: cz + oz,
            sx: 0.18,
            sy: 3.6,
            sz: 0.18,
          });
        }
      }
    } else if (c.id.startsWith('outer_bunker_e')) {
      // East production bays: vertical cylindrical pressurized accumulator drums mounted atop bunker roof
      siloCylinderBatch.push({ x: cx, y: c.maxY + 1.05, z: cz - 1.1, sx: 0.68, sy: 2.1, sz: 0.68 });
      siloDomeBatch.push({ x: cx, y: c.maxY + 2.1, z: cz - 1.1, sx: 0.66, sy: 0.48, sz: 0.66 });
      siloCollarBatch.push({ x: cx, y: c.maxY + 1.05, z: cz - 1.1, sx: 0.76, sy: 0.16, sz: 0.76 });
      siloCylinderBatch.push({ x: cx, y: c.maxY + 0.85, z: cz + 1.1, sx: 0.58, sy: 1.7, sz: 0.58 });
      siloDomeBatch.push({ x: cx, y: c.maxY + 1.7, z: cz + 1.1, sx: 0.56, sy: 0.42, sz: 0.56 });
    } else if (c.id.startsWith('mid_cover_') || c.id.startsWith('spawn_shield_')) {
      // Chamfered 4-sided trapezoidal armored Jersey-barrier top ridge (breaks flat box silhouettes)
      beveledBarrierBatch.push({
        x: cx,
        y: c.maxY + 0.11,
        z: cz,
        ry: Math.PI / 4,
        sx: Math.max(w, d) * 0.72,
        sy: 0.22,
        sz: Math.min(w, d) * 0.72,
      });
    } else if (c.id === 'catwalk_west' || c.id === 'catwalk_east') {
      const isWest = c.id === 'catwalk_west';
      const innerEdgeX = isWest ? c.maxX - 0.16 : c.minX + 0.16;
      const outerEdgeX = isWest ? c.minX + 1.35 : c.maxX - 1.35;
      const braceDir = isWest ? -1 : 1;
      for (let z = c.minZ + 5; z <= c.maxZ - 5; z += 11) {
        catwalkKneeBraceBatch.push({
          x: innerEdgeX + braceDir * 0.65,
          y: c.maxY - 0.92,
          z,
          rz: braceDir * 0.76,
          sx: 0.18,
          sy: 1.75,
          sz: 0.22,
        });
      }
      // Twin brushed-steel domed industrial pressure tanks parked flush along the outer catwalk edge (outside walk path)
      for (const tz of [-16, -12.4, 12.4, 16]) {
        platformTankBodyBatch.push({ x: outerEdgeX, y: c.maxY + 1.25, z: tz, sx: 0.92, sy: 2.5, sz: 0.92 });
        platformTankDomeBatch.push({ x: outerEdgeX, y: c.maxY + 2.5, z: tz, sx: 0.90, sy: 0.62, sz: 0.90 });
        platformTankRingBatch.push({ x: outerEdgeX, y: c.maxY + 2.18, z: tz, sx: 0.98, sy: 0.12, sz: 0.98 });
        siloCollarBatch.push({ x: outerEdgeX, y: c.maxY + 0.95, z: tz, sx: 0.98, sy: 0.14, sz: 0.98 });
      }
    }
  }

  // Recessed steel drainage grating channels running cleanly along the North-South foundry avenues (y=0.025)
  for (const xLane of [-14.5, 14.5]) {
    for (let zSeg = -42; zSeg <= 42; zSeg += 12) {
      if (Math.abs(zSeg) < 11) continue;
      floorTrenchBatch.push({ x: xLane, y: 0.024, z: zSeg, sx: 1.15, sy: 0.03, sz: 9.8 });
    }
  }

  const industrialDrumTex = getIndustrialDrumTexture();
  const drumTealMat = new THREE.MeshStandardMaterial({
    color: 0xd8e2e8,
    ...(industrialDrumTex ? { map: industrialDrumTex } : { color: 0x264450 }),
    roughness: 0.54,
    metalness: 0.56,
    envMapIntensity: 0.65,
  });
  const crateHatchTex = getArmoredCrateHatchTexture();
  const crateHatchMat = new THREE.MeshStandardMaterial({
    color: 0xd6dee8,
    ...(crateHatchTex ? { map: crateHatchTex } : { color: 0x242c38 }),
    roughness: 0.56,
    metalness: 0.58,
    envMapIntensity: 0.55,
  });
  const beveledConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    roughness: 0.78,
    metalness: 0.18,
  });
  const siloCylinderGeo = createRibbedPressureVesselGeo();
  const siloDomeGeo = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const siloCollarGeo = new THREE.CylinderGeometry(1, 1, 1, 16);
  const drumGeo = createSculptedIndustrialDrumGeo();
  const beveledBarrierGeo = new THREE.CylinderGeometry(0.68, 1.0, 1, 4);

  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_MACHINERY_HOODS',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    machineTopBatch,
    !isSoftwareGl,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_MACHINERY_STACKS',
    new THREE.CylinderGeometry(1, 1, 1, 10),
    brushedAluminumMat,
    machinePistonBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CONTROL_TERMINALS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    machineTerminalBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CONTROL_SCREENS',
    new THREE.BoxGeometry(1, 1, 1),
    terminalScreenMat,
    machineScreenBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CRATE_RIBS',
    new THREE.BoxGeometry(1, 1, 1),
    crateOliveSteelMat,
    containerRibBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_COVER_ARMOR_CAPS',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    coverCapBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_COVER_BASE_SHOES',
    new THREE.BoxGeometry(1, 1, 1),
    hazardMat,
    coverFootBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CATWALK_POSTS',
    new THREE.BoxGeometry(1, 1, 1),
    industrialYellowMat,
    catwalkPostBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CATWALK_RAILS',
    new THREE.BoxGeometry(1, 1, 1),
    industrialYellowMat,
    catwalkRailBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CATWALK_BEAMS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    catwalkUnderBeamBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CATWALK_KNEE_BRACES',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    catwalkKneeBraceBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_PERIMETER_CONTAINERS',
    new THREE.BoxGeometry(1, 1, 1),
    containerSlateMat,
    bgContainerBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_PRESSURE_SILOS',
    siloCylinderGeo,
    brushedAluminumMat,
    siloCylinderBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_SILO_DOMES',
    siloDomeGeo,
    heavySteelMat,
    siloDomeBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_SILO_COLLARS',
    siloCollarGeo,
    industrialYellowMat,
    siloCollarBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_INDUSTRIAL_DRUMS',
    drumGeo,
    drumTealMat,
    drumClusterBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_BEVELED_BARRIERS',
    beveledBarrierGeo,
    beveledConcreteMat,
    beveledBarrierBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CORE_BUTTRESSES',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    coreButtressBatch,
    false,
    true
  );
  // Grounded AO contact shadow skirts underneath every grounded crate, pillar, bunker & cover block
  // (Ensures believable contact shading on both High-End PC and 4GB Android / SwiftShader without shadow-map overhead)
  const contactShadowBatch: InstanceTransform[] = [];
  for (const c of map.colliders) {
    if (c.minY > 0.12 || c.isRamp) continue;
    const w = c.maxX - c.minX;
    const d = c.maxZ - c.minZ;
    if (w > 24 || d > 24) continue; // skip perimeter walls
    contactShadowBatch.push({
      x: (c.minX + c.maxX) * 0.5,
      y: 0.025,
      z: (c.minZ + c.maxZ) * 0.5,
      rx: -Math.PI / 2,
      sx: w + 0.95,
      sy: d + 0.95,
      sz: 1,
    });
  }
  const contactShadowTex = getContactShadowTexture();
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x05080f,
    ...(contactShadowTex ? { map: contactShadowTex } : {}),
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CONTACT_SHADOWS',
    new THREE.PlaneGeometry(1, 1),
    contactShadowMat,
    contactShadowBatch,
    false,
    false
  );

  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_PLATFORM_PRESSURE_TANKS',
    siloCylinderGeo,
    brushedAluminumMat,
    platformTankBodyBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_PLATFORM_TANK_DOMES',
    siloDomeGeo,
    heavySteelMat,
    platformTankDomeBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_PLATFORM_TANK_RINGS',
    siloCollarGeo,
    coreCyanEmissiveMat,
    platformTankRingBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_PLASMA_TOWER_COLUMNS',
    new THREE.CylinderGeometry(1, 1, 1, 14),
    coreCyanEmissiveMat,
    plasmaTowerCoreBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_PLASMA_TOWER_COLLARS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    plasmaTowerCollarBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_CRATE_HAZARD_PANELS',
    new THREE.BoxGeometry(1, 1, 1),
    crateHatchMat,
    crateHazardPanelBatch,
    false,
    true
  );

  // Avenue drainage grates use matte recessedTrenchMat (zero white floor glare)
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_AVENUE_DRAIN_GRATES',
    new THREE.BoxGeometry(1, 1, 1),
    recessedTrenchMat,
    floorTrenchBatch,
    false,
    true
  );

  // ============================================================================
  // ENVIRONMENTAL ASCENSION LAYER — SMELTING FURNACES, ROTATING VENTILATION TURBINES,
  // VALVE MANIFOLDS, CAGED WALL LADDERS, FLOOR OIL/WEAR DECALS & THERMAL EMBERS
  // ============================================================================
  const moltenTex = createMoltenFurnaceTexture();
  if (moltenTex && disposables) disposables.push(moltenTex);
  const moltenMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    ...(moltenTex ? { map: moltenTex, emissiveMap: moltenTex } : {}),
    emissive: 0xff6b1a,
    emissiveIntensity: 1.55,
    roughness: 0.32,
    metalness: 0.15,
  });

  // 4 Recessed Blast-Furnace Smelting Bays along outer wall alcoves (|x|=58.1, z=±34 — zero route interference)
  const furnaceHoodBatch: InstanceTransform[] = [];
  const furnaceCoreBatch: InstanceTransform[] = [];
  const furnaceChimneyBatch: InstanceTransform[] = [];
  for (const xSign of [-1, 1]) {
    for (const fz of [-34, 34]) {
      const fx = xSign * (halfX - 1.85);
      furnaceHoodBatch.push({ x: fx, y: 2.6, z: fz, sx: 1.9, sy: 5.2, sz: 6.4 });
      furnaceHoodBatch.push({ x: fx - xSign * 0.65, y: 5.35, z: fz, sx: 2.35, sy: 0.75, sz: 6.8 });
      furnaceCoreBatch.push({ x: fx - xSign * 0.96, y: 2.25, z: fz, sx: 0.12, sy: 2.6, sz: 4.2 });
      furnaceChimneyBatch.push({ x: fx, y: 8.6, z: fz - 1.4, sx: 0.62, sy: 6.4, sz: 0.62 });
      furnaceChimneyBatch.push({ x: fx, y: 8.6, z: fz + 1.4, sx: 0.62, sy: 6.4, sz: 0.62 });
    }
  }
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_SMELTER_HOODS',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    furnaceHoodBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_SMELTER_MOLTEN_CORES',
    new THREE.BoxGeometry(1, 1, 1),
    moltenMat,
    furnaceCoreBatch,
    false,
    false
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_SMELTER_CHIMNEYS',
    new THREE.CylinderGeometry(1, 1, 1, 12),
    heavySteelMat,
    furnaceChimneyBatch,
    false,
    true
  );

  // Interconnected Wall Pipe Risers, Valve Handwheels, Junction Boxes & Maintenance Ladders
  const riserPipeBatch: InstanceTransform[] = [];
  const valveWheelBatch: InstanceTransform[] = [];
  const junctionBoxBatch: InstanceTransform[] = [];
  const ladderRailBatch: InstanceTransform[] = [];
  const ladderRungBatch: InstanceTransform[] = [];
  const valveRedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.44,
    metalness: 0.52,
  });

  for (const xSign of [-1, 1]) {
    const wx = xSign * (halfX - 1.52);
    for (const pz of [-42, -14, 14, 42]) {
      // Twin vertical high-pressure coolant risers with industrial valve handwheel at waist height (1.35m)
      riserPipeBatch.push({ x: wx, y: 5.4, z: pz - 0.55, sx: 0.16, sy: 9.8, sz: 0.16 });
      riserPipeBatch.push({ x: wx, y: 5.4, z: pz + 0.55, sx: 0.12, sy: 9.8, sz: 0.12 });
      valveWheelBatch.push({
        x: wx - xSign * 0.22,
        y: 1.45,
        z: pz - 0.55,
        ry: Math.PI / 2,
        sx: 0.24,
        sy: 0.24,
        sz: 0.24,
      });
      junctionBoxBatch.push({ x: wx - xSign * 0.12, y: 1.75, z: pz + 1.6, sx: 0.28, sy: 0.62, sz: 0.48 });
    }
    // Wall maintenance ladders leading to upper crane ledge at z = ±5
    for (const lz of [-5, 5]) {
      ladderRailBatch.push({ x: wx - xSign * 0.14, y: 5.1, z: lz - 0.26, sx: 0.06, sy: 9.6, sz: 0.06 });
      ladderRailBatch.push({ x: wx - xSign * 0.14, y: 5.1, z: lz + 0.26, sx: 0.06, sy: 9.6, sz: 0.06 });
      for (let ry = 0.7; ry <= 9.5; ry += 0.55) {
        ladderRungBatch.push({ x: wx - xSign * 0.16, y: ry, z: lz, sx: 0.05, sy: 0.04, sz: 0.52 });
      }
    }
  }
  // Articulated Robotic Assembly Gantry Arms perched cleanly atop the 4 outer bunkers (y >= 3.7m)
  const gantryArmBatch: InstanceTransform[] = [];
  for (const bx of [-47, 47]) {
    for (const bz of [-16, 16]) {
      const inward = bx < 0 ? 1 : -1;
      gantryArmBatch.push({ x: bx, y: 4.1, z: bz, rz: inward * -0.45, sx: 0.34, sy: 1.8, sz: 0.34 });
      gantryArmBatch.push({
        x: bx + inward * 0.85,
        y: 4.7,
        z: bz,
        rz: inward * 0.72,
        sx: 0.26,
        sy: 1.6,
        sz: 0.26,
      });
    }
  }

  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_WALL_PIPE_RISERS',
    new THREE.CylinderGeometry(1, 1, 1, 10),
    pipeCopperMat,
    riserPipeBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_VALVE_HANDWHEELS',
    new THREE.TorusGeometry(1, 0.22, 6, 14),
    valveRedMat,
    valveWheelBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_JUNCTION_BOXES',
    new THREE.BoxGeometry(1, 1, 1),
    heavySteelMat,
    junctionBoxBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_LADDER_RAILS',
    new THREE.BoxGeometry(1, 1, 1),
    industrialYellowMat,
    ladderRailBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_LADDER_RUNGS',
    new THREE.BoxGeometry(1, 1, 1),
    brushedAluminumMat,
    ladderRungBatch,
    false,
    true
  );
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_ROBOTIC_GANTRY_ARMS',
    new THREE.BoxGeometry(1, 1, 1),
    industrialYellowMat,
    gantryArmBatch,
    false,
    true
  );

  // 4 Rotating Overhead Industrial Exhaust Turbines mounted high in North & South bulkheads (y=9.2m)
  const turbineFrameGeo = new THREE.CylinderGeometry(1.72, 1.72, 0.55, 18, 1, true);
  turbineFrameGeo.rotateX(Math.PI / 2);
  const turbineHubGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.42, 10);
  turbineHubGeo.rotateX(Math.PI / 2);
  const turbineBladeGeo = new THREE.BoxGeometry(0.36, 1.48, 0.06);
  for (const [tx, tz] of [
    [-22, -halfZ + 1.35],
    [22, -halfZ + 1.35],
    [-22, halfZ - 1.35],
    [22, halfZ - 1.35],
  ]) {
    const shroud = new THREE.Mesh(turbineFrameGeo, darkStructuralMat);
    shroud.position.set(tx, 9.2, tz);
    foundryGroup.add(shroud);

    const rotor = new THREE.Group();
    rotor.name = 'FOUNDRY_EXHAUST_TURBINE_ROTOR';
    rotor.position.set(tx, 9.2, tz);
    rotor.userData = { animType: 'spin_z', speed: 1.85 };
    rotor.add(new THREE.Mesh(turbineHubGeo, brushedAluminumMat));
    for (let b = 0; b < 5; b++) {
      const blade = new THREE.Mesh(turbineBladeGeo, heavySteelMat);
      const ang = (b * Math.PI * 2) / 5;
      blade.position.set(Math.cos(ang) * 0.72, Math.sin(ang) * 0.72, 0);
      blade.rotation.z = ang + Math.PI / 2;
      rotor.add(blade);
    }
    foundryGroup.add(rotor);
    if (animatedLights) {
      animatedLights.push(rotor);
    }
  }

  // Grounded Industrial Oil Stains & Machinery Wear Decals on floor (zero Z-fighting via polygonOffset)
  const oilTex = createOilStainDecalTexture();
  if (oilTex && disposables) disposables.push(oilTex);
  const oilDecalMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    ...(oilTex ? { map: oilTex } : {}),
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const oilDecalBatch: InstanceTransform[] = [
    { x: -42, y: 0.026, z: -16, rx: -Math.PI / 2, sx: 4.8, sy: 4.8, sz: 1 },
    { x: -42, y: 0.026, z: 16, rx: -Math.PI / 2, sx: 4.5, sy: 4.2, sz: 1 },
    { x: 42, y: 0.026, z: -16, rx: -Math.PI / 2, sx: 4.6, sy: 4.6, sz: 1 },
    { x: 42, y: 0.026, z: 16, rx: -Math.PI / 2, sx: 4.8, sy: 4.4, sz: 1 },
    { x: -11, y: 0.026, z: -24, rx: -Math.PI / 2, sx: 3.8, sy: 3.4, sz: 1 },
    { x: 11, y: 0.026, z: 24, rx: -Math.PI / 2, sx: 3.8, sy: 3.4, sz: 1 },
    { x: -24, y: 0.026, z: 3, rx: -Math.PI / 2, sx: 4.2, sy: 3.6, sz: 1 },
    { x: 24, y: 0.026, z: -3, rx: -Math.PI / 2, sx: 4.2, sy: 3.6, sz: 1 },
  ];
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_FLOOR_OIL_DECALS',
    new THREE.PlaneGeometry(1, 1),
    oilDecalMat,
    oilDecalBatch,
    false,
    false
  );

  // Subtle Rising Thermal Embers from Smelting Alcoves & Central Reactor Core (scaled for mobile)
  const emberCount = isSoftwareGl ? 24 : 56;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount);
  const emberRng = createSeededRng(4099);
  const emberOrigins: Array<[number, number]> = [
    [0, 0],
    [-55, -34],
    [-55, 34],
    [55, -34],
    [55, 34],
  ];
  for (let i = 0; i < emberCount; i++) {
    const [ox, oz] = emberOrigins[i % emberOrigins.length];
    emberPositions[i * 3] = ox + (emberRng() - 0.5) * 8.5;
    emberPositions[i * 3 + 1] = 1.2 + emberRng() * 10.5;
    emberPositions[i * 3 + 2] = oz + (emberRng() - 0.5) * 8.5;
    emberSeeds[i] = emberRng();
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xffb347,
    size: 0.16,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.name = 'FOUNDRY_THERMAL_EMBERS';
  emberPoints.frustumCulled = false;
  emberPoints.userData = {
    animType: 'rising_embers',
    seeds: emberSeeds,
    minY: 1.0,
    maxY: 12.2,
    riseSpeed: 0.85,
  };
  foundryGroup.add(emberPoints);
  if (animatedLights) {
    animatedLights.push(emberPoints);
  }

  // Master-Pass Layered Reactor Instrumentation & Upper Slide-Duct Acoustic Ribs
  // (All slide-duct detailing sits strictly above y >= 1.52m, preserving exact 1.30m crouch/slide clearance)
  const masterConsoleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.44,
    metalness: 0.72,
  });
  const masterScreenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.25,
  });
  const masterConduitMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.36,
    metalness: 0.82,
  });
  const consoleBatch: InstanceTransform[] = [
    { x: -6.4, y: 0.65, z: -6.4, sx: 1.4, sy: 1.3, sz: 0.72, ry: Math.PI / 4 },
    { x: 6.4, y: 0.65, z: -6.4, sx: 1.4, sy: 1.3, sz: 0.72, ry: -Math.PI / 4 },
    { x: -6.4, y: 0.65, z: 6.4, sx: 1.4, sy: 1.3, sz: 0.72, ry: -Math.PI / 4 },
    { x: 6.4, y: 0.65, z: 6.4, sx: 1.4, sy: 1.3, sz: 0.72, ry: Math.PI / 4 },
  ];
  const screenBatch: InstanceTransform[] = consoleBatch.map((c) => ({
    x: c.x,
    y: 1.18,
    z: c.z,
    sx: 1.12,
    sy: 0.36,
    sz: 0.78,
    ry: c.ry,
  }));
  const conduitBatch: InstanceTransform[] = [
    { x: -4.2, y: 5.2, z: -4.2, sx: 0.28, sy: 8.6, sz: 0.28 },
    { x: 4.2, y: 5.2, z: -4.2, sx: 0.28, sy: 8.6, sz: 0.28 },
    { x: -4.2, y: 5.2, z: 4.2, sx: 0.28, sy: 8.6, sz: 0.28 },
    { x: 4.2, y: 5.2, z: 4.2, sx: 0.28, sy: 8.6, sz: 0.28 },
    // Upper acoustic ribs perched cleanly above West & East slide ducts (y = 2.65m >> 1.3m)
    { x: -25, y: 2.65, z: -2.2, sx: 4.8, sy: 0.14, sz: 0.24 },
    { x: -25, y: 2.65, z: 2.2, sx: 4.8, sy: 0.14, sz: 0.24 },
    { x: 25, y: 2.65, z: -2.2, sx: 4.8, sy: 0.14, sz: 0.24 },
    { x: 25, y: 2.65, z: 2.2, sx: 4.8, sy: 0.14, sz: 0.24 },
  ];
  pushInstancedBatch(foundryGroup, 'FOUNDRY_REACTOR_CONSOLES', new THREE.BoxGeometry(1, 1, 1), masterConsoleMat, consoleBatch, false, true);
  pushInstancedBatch(foundryGroup, 'FOUNDRY_REACTOR_SCREENS', new THREE.BoxGeometry(1, 1, 1), masterScreenMat, screenBatch, false, false);
  pushInstancedBatch(foundryGroup, 'FOUNDRY_PLASMA_CONDUITS', new THREE.BoxGeometry(1, 1, 1), masterConduitMat, conduitBatch, false, true);

  // ============================================================================
  // ULTRA-LEGENDARY FOUNDRY LAYER — ANIMATED FLOWING MOLTEN SLAG CHANNELS,
  // HOLOGRAPHIC REACTOR TELEMETRY, COOLING STEAM PLUMES, CASCADING SMELTER
  // SPARKS & INDUSTRIAL WARNING STROBE BEACONS
  // ============================================================================
  const magmaTex = createFlowingMoltenMagmaTexture();
  if (magmaTex && disposables) disposables.push(magmaTex);
  const flowingMagmaMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    ...(magmaTex ? { map: magmaTex, emissiveMap: magmaTex } : {}),
    emissive: 0xff5a12,
    emissiveIntensity: 1.75,
    roughness: 0.28,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const moltenChannelsGroup = new THREE.Group();
  moltenChannelsGroup.name = 'FOUNDRY_MOLTEN_CHANNELS';
  const moltenStripSpecs: Array<[number, number, number, number]> = [
    // Perimeter molten slag moat framing the central reactor floor apron
    [-9.6, 0, 1.25, 19.2],
    [9.6, 0, 1.25, 19.2],
    [0, -9.6, 18.2, 1.25],
    [0, 9.6, 18.2, 1.25],
    // Feed sluices running cleanly out from the 4 outer blast-furnace bays
    [-51.5, -34, 8.8, 1.45],
    [-51.5, 34, 8.8, 1.45],
    [51.5, -34, 8.8, 1.45],
    [51.5, 34, 8.8, 1.45],
  ];
  const grateBarBatch: InstanceTransform[] = [];
  for (const [mx, mz, mw, md] of moltenStripSpecs) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(mw, md), flowingMagmaMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(mx, 0.024, mz);
    moltenChannelsGroup.add(strip);

    // Protective dark-steel grating crossbars & side curbing framing every molten sluice
    if (mw >= md) {
      grateBarBatch.push(
        { x: mx, y: 0.036, z: mz - md * 0.5, sx: mw + 0.16, sy: 0.03, sz: 0.14 },
        { x: mx, y: 0.036, z: mz + md * 0.5, sx: mw + 0.16, sy: 0.03, sz: 0.14 }
      );
      for (let gx = mx - mw * 0.45; gx <= mx + mw * 0.45; gx += 1.2) {
        grateBarBatch.push({ x: gx, y: 0.036, z: mz, sx: 0.14, sy: 0.025, sz: md });
      }
    } else {
      grateBarBatch.push(
        { x: mx - mw * 0.5, y: 0.036, z: mz, sx: 0.14, sy: 0.03, sz: md + 0.16 },
        { x: mx + mw * 0.5, y: 0.036, z: mz, sx: 0.14, sy: 0.03, sz: md + 0.16 }
      );
      for (let gz = mz - md * 0.45; gz <= mz + md * 0.45; gz += 1.2) {
        grateBarBatch.push({ x: mx, y: 0.036, z: gz, sx: mw, sy: 0.025, sz: 0.14 });
      }
    }
  }
  if (magmaTex) {
    moltenChannelsGroup.userData = {
      animType: 'scroll_uv',
      texture: magmaTex,
      speedX: 0.04,
      speedY: 0.14,
    };
    if (animatedLights) animatedLights.push(moltenChannelsGroup);
  }
  foundryGroup.add(moltenChannelsGroup);
  pushInstancedBatch(
    foundryGroup,
    'FOUNDRY_MOLTEN_GRATES',
    new THREE.BoxGeometry(1, 1, 1),
    darkStructuralMat,
    grateBarBatch,
    false,
    true
  );

  // 4 Floating Holographic Reactor Telemetry Displays above the central reactor consoles
  const holoTex = createHologramTelemetryTexture('REACTOR CORE // THERMAL 94%', '#38bdf8', [
    'PLASMA FLUX : 4.82 TW',
    'SLAG FLOW   : NOMINAL',
    'CONTAINMENT : LOCKED',
    'TURBINE RPM : 3,420',
  ]);
  if (holoTex) {
    if (disposables) disposables.push(holoTex);
    const holoMat = new THREE.MeshBasicMaterial({
      map: holoTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const holoGroup = new THREE.Group();
    holoGroup.name = 'FOUNDRY_HOLO_DISPLAYS';
    const holoGeo = new THREE.PlaneGeometry(1.62, 0.88);
    const bezelGeo = new THREE.BoxGeometry(1.74, 0.08, 0.14);
    for (const c of consoleBatch) {
      const hm = new THREE.Mesh(holoGeo, holoMat);
      hm.position.set(c.x, 1.98, c.z);
      hm.rotation.y = (c.ry ?? 0) + (c.z > 0 ? Math.PI : 0);
      holoGroup.add(hm);
      // Grounded projector emitter bar mounted directly onto the console top
      const bezel = new THREE.Mesh(bezelGeo, darkStructuralMat);
      bezel.position.set(c.x, 1.42, c.z);
      bezel.rotation.y = c.ry ?? 0;
      holoGroup.add(bezel);
    }
    foundryGroup.add(holoGroup);
  }

  // Animated Rising Pressurized Cooling Steam Plumes around coolant pipes & reactor vents
  const steamCount = isSoftwareGl ? 18 : 42;
  const steamPositions = new Float32Array(steamCount * 3);
  const steamSeeds = new Float32Array(steamCount);
  const steamOrigins: Array<[number, number]> = [
    [-55.5, -14],
    [-55.5, 14],
    [55.5, -14],
    [55.5, 14],
    [-4.2, -4.2],
    [4.2, 4.2],
  ];
  for (let i = 0; i < steamCount; i++) {
    const [sx, sz] = steamOrigins[i % steamOrigins.length];
    steamPositions[i * 3] = sx + (emberRng() - 0.5) * 2.4;
    steamPositions[i * 3 + 1] = 1.6 + emberRng() * 8.4;
    steamPositions[i * 3 + 2] = sz + (emberRng() - 0.5) * 2.4;
    steamSeeds[i] = emberRng();
  }
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
  const steamMat = new THREE.PointsMaterial({
    color: 0xcbe8ff,
    size: 0.95,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const steamPoints = new THREE.Points(steamGeo, steamMat);
  steamPoints.name = 'FOUNDRY_COOLING_STEAM';
  steamPoints.frustumCulled = false;
  steamPoints.userData = {
    animType: 'rising_steam',
    seeds: steamSeeds,
    minY: 1.5,
    maxY: 10.6,
    riseSpeed: 1.35,
  };
  foundryGroup.add(steamPoints);
  if (animatedLights) animatedLights.push(steamPoints);

  // Cascading Hot Smelter Sparks showering down near the 4 blast furnaces
  const sparkCount = isSoftwareGl ? 24 : 56;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkSeeds = new Float32Array(sparkCount);
  const sparkOrigins: Array<[number, number]> = [
    [-54.5, -34],
    [-54.5, 34],
    [54.5, -34],
    [54.5, 34],
  ];
  for (let i = 0; i < sparkCount; i++) {
    const [ox, oz] = sparkOrigins[i % sparkOrigins.length];
    sparkPositions[i * 3] = ox + (emberRng() - 0.5) * 3.8;
    sparkPositions[i * 3 + 1] = 0.6 + emberRng() * 4.8;
    sparkPositions[i * 3 + 2] = oz + (emberRng() - 0.5) * 5.2;
    sparkSeeds[i] = emberRng();
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffd166,
    size: 0.14,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.name = 'FOUNDRY_SMELTER_SPARKS';
  sparkPoints.frustumCulled = false;
  sparkPoints.userData = {
    animType: 'foundry_sparks',
    seeds: sparkSeeds,
    minY: 0.25,
    maxY: 5.4,
    fallSpeed: 2.8,
  };
  foundryGroup.add(sparkPoints);
  if (animatedLights) animatedLights.push(sparkPoints);

  // Industrial Amber Warning Strobe Beacons above smelting alcoves & reactor walkways
  const strobeGroup = new THREE.Group();
  strobeGroup.name = 'FOUNDRY_WARNING_STROBES';
  const strobeGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const strobeCoords: Array<[number, number, number]> = [
    [-55.8, 5.85, -34],
    [-55.8, 5.85, 34],
    [55.8, 5.85, -34],
    [55.8, 5.85, 34],
    [-25, 2.85, 0],
    [25, 2.85, 0],
  ];
  strobeCoords.forEach(([sx, sy, sz], idx) => {
    const b = new THREE.Mesh(strobeGeo, coreAmberEmissiveMat);
    b.position.set(sx, sy, sz);
    b.userData = { animType: 'strobe_beacon', speed: 3.6, phase: idx * 1.1 };
    strobeGroup.add(b);
    if (animatedLights) animatedLights.push(b);
  });
  foundryGroup.add(strobeGroup);

  // Balanced industrial work lighting (3 unshadowed PointLights kept consistent across GPU & software WebGL)
  const coreWarmLight = new THREE.PointLight(0xffa93a, 3.35, 42, 1.42);
  coreWarmLight.position.set(0, 6.2, 0);
  coreWarmLight.userData = { animType: 'pulse_light', baseIntensity: 3.35, amp: 0.65, speed: 2.4 };
  foundryGroup.add(coreWarmLight);
  if (animatedLights) animatedLights.push(coreWarmLight);

  const northBayLight = new THREE.PointLight(0x60c5f1, 1.95, 46, 1.48);
  northBayLight.position.set(0, 9.5, -28);
  foundryGroup.add(northBayLight);

  const southBayLight = new THREE.PointLight(0xffb454, 1.95, 46, 1.48);
  southBayLight.position.set(0, 9.5, 28);
  foundryGroup.add(southBayLight);

  if (disposables) {
    const seen = new Set<object>();
    foundryGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Points) {
        if (obj.geometry && !seen.has(obj.geometry)) {
          seen.add(obj.geometry);
          disposables.push(obj.geometry);
        }
        const m = obj.material;
        if (Array.isArray(m)) {
          for (const item of m) {
            if (item && !seen.has(item)) {
              seen.add(item);
              disposables.push(item);
            }
          }
        } else if (m && !seen.has(m)) {
          seen.add(m);
          disposables.push(m);
        }
      }
    });
  }

  root.add(foundryGroup);
  return foundryGroup;
}
