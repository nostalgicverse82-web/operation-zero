import * as THREE from 'three';

function makeHeadlessTexture(): THREE.Texture {
  const tex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates procedural industrial textures (Color + Bump/Roughness) once per map build.
 * Zero external network dependencies; calibrated for PBR MeshStandardMaterial.
 */
export interface EnvironmentTextureOptions {
  anisotropyCap?: number;
  textureSizeCap?: number;
}

export function createIndustrialFloorTextures(
  renderer: { capabilities?: { getMaxAnisotropy?: () => number } },
  baseHex: string,
  gridHex: string,
  subGridHex: string,
  accentHex: string,
  options?: EnvironmentTextureOptions
): {
  colorMap: THREE.Texture;
  bumpMap: THREE.Texture;
} {
  if (typeof document === 'undefined') {
    return { colorMap: makeHeadlessTexture(), bumpMap: makeHeadlessTexture() };
  }
  const colorSize = Math.max(256, Math.min(512, options?.textureSizeCap ?? 512));
  const scaleFactor = colorSize / 512;
  const canvas = document.createElement('canvas');
  canvas.width = colorSize;
  canvas.height = colorSize;
  const ctx = canvas.getContext('2d')!;
  if (scaleFactor !== 1) {
    ctx.scale(scaleFactor, scaleFactor);
  }

  // 1. Deep graphite industrial slab base
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // 2. Subtle multi-panel tonal variation (4 quadrants with brushed steel directionality)
  ctx.fillStyle = 'rgba(255,255,255,0.018)';
  ctx.fillRect(6, 6, 244, 244);
  ctx.fillRect(262, 262, 244, 244);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  ctx.fillRect(262, 6, 244, 244);
  ctx.fillRect(6, 262, 244, 244);

  // 3. Recessed perimeter expansion joints
  ctx.strokeStyle = gridHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 506);

  // 4. Secondary sub-panel seam lines
  ctx.strokeStyle = subGridHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  // 5. Inset maintenance service hatch in one quadrant for non-repetitive industrial detail
  ctx.strokeStyle = gridHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 84, 84);
  ctx.strokeRect(392, 392, 84, 84);

  // 6. Anti-slip diamond tread micro-hash in panel borders
  ctx.strokeStyle = 'rgba(255,255,255,0.032)';
  ctx.lineWidth = 1.5;
  for (let i = 16; i < 240; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 12);
    ctx.lineTo(i + 6, 18);
    ctx.moveTo(256 + i, 268);
    ctx.lineTo(256 + i + 6, 274);
    ctx.stroke();
  }

  // 7. Restrained corner fastener bolts + subtle accent alignment tick
  ctx.fillStyle = '#334155';
  const boltOffsets = [14, 242, 270, 498];
  for (const bx of boltOffsets) {
    for (const by of boltOffsets) {
      ctx.fillRect(bx - 3, by - 3, 6, 6);
    }
  }
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(252, 8, 8, 3);
  ctx.fillRect(8, 252, 3, 8);
  ctx.globalAlpha = 1.0;

  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() ?? 4;
  const targetAniso = Math.max(1, Math.min(options?.anisotropyCap ?? 4, maxAniso));
  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(20, 20);
  colorMap.anisotropy = targetAniso;

  // Matching grayscale bump map for recessed seams and tread relief
  const bumpSize = colorSize <= 256 ? 128 : 256;
  const bumpScale = bumpSize / 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpSize;
  bumpCanvas.height = bumpSize;
  const bCtx = bumpCanvas.getContext('2d')!;
  if (bumpScale !== 1) {
    bCtx.scale(bumpScale, bumpScale);
  }
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, 256, 256);

  bCtx.strokeStyle = '#262626';
  bCtx.lineWidth = 4;
  bCtx.strokeRect(2, 2, 252, 252);
  bCtx.lineWidth = 2;
  bCtx.beginPath();
  bCtx.moveTo(128, 0);
  bCtx.lineTo(128, 256);
  bCtx.moveTo(0, 128);
  bCtx.lineTo(256, 128);
  bCtx.stroke();

  bCtx.strokeStyle = '#a8a8a8';
  bCtx.lineWidth = 1;
  bCtx.strokeRect(6, 6, 116, 116);
  bCtx.strokeRect(134, 134, 116, 116);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(20, 20);

  return { colorMap, bumpMap };
}

/**
 * Generates an industrial steel catwalk / grate texture with recessed ventilation slots.
 */
export function createCatwalkGrateTexture(
  renderer: {
    capabilities?: { getMaxAnisotropy?: () => number };
  },
  options?: EnvironmentTextureOptions
): {
  colorMap: THREE.Texture;
  bumpMap: THREE.Texture;
} {
  if (typeof document === 'undefined') {
    return { colorMap: makeHeadlessTexture(), bumpMap: makeHeadlessTexture() };
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e2636';
  ctx.fillRect(0, 0, 128, 128);

  // Outer steel frame
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, 128, 128);

  // Dark recessed grate slots
  ctx.fillStyle = '#090d14';
  for (let y = 12; y < 116; y += 16) {
    for (let x = 12; x < 116; x += 28) {
      ctx.fillRect(x, y, 20, 8);
    }
  }

  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() ?? 4;
  const colorMap = new THREE.CanvasTexture(canvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(4, 18);
  colorMap.anisotropy = Math.max(1, Math.min(options?.anisotropyCap ?? 4, maxAniso));

  const bumpMap = new THREE.CanvasTexture(canvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 18);

  return { colorMap, bumpMap };
}

/**
 * Generates a corrugated container / ribbed industrial wall bump map.
 */
export function createRibbedMetalBumpTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeHeadlessTexture();
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);

  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = '#b8b8b8';
    ctx.fillRect(x, 0, 6, 128);
    ctx.fillStyle = '#484848';
    ctx.fillRect(x + 6, 0, 4, 128);
  }

  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

export function createHazardStripeTexture(
  renderer: { capabilities?: { getMaxAnisotropy?: () => number } },
  accentHex = '#f59e0b',
  options?: EnvironmentTextureOptions
): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeHeadlessTexture();
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle dark border so hazard stripes sit inside a steel frame rather than covering 100% of the block
  ctx.fillStyle = accentHex;
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 20);
    ctx.lineTo(i + 14, 20);
    ctx.lineTo(i + 14 + 88, 108);
    ctx.lineTo(i + 88, 108);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 128, 22);
  ctx.fillRect(0, 106, 128, 22);

  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() ?? 4;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.max(1, Math.min(options?.anisotropyCap ?? 4, maxAniso));
  return tex;
}

