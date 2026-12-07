import * as THREE from 'three';

export interface InstanceTransform {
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

export interface MapTextureOptions {
  anisotropyCap?: number;
  textureSizeCap?: number;
}

export function resolveCanvasSize(desired: number, opts?: MapTextureOptions): number {
  const cap = opts?.textureSizeCap ?? 512;
  return Math.max(128, Math.min(desired, cap));
}

export function finalizeColorTexture(
  tex: THREE.CanvasTexture,
  repeatX = 1,
  repeatY = 1,
  opts?: MapTextureOptions
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(opts?.anisotropyCap ?? 4, 8);
  tex.needsUpdate = true;
  return tex;
}

export function finalizeDataTexture(
  tex: THREE.CanvasTexture,
  repeatX = 1,
  repeatY = 1,
  opts?: MapTextureOptions
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = Math.min(opts?.anisotropyCap ?? 4, 8);
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG (Mulberry32) so procedural PBR maps never flicker across rebuilds. */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Helper to materialize an array of transforms into a single GPU-instanced mesh.
 */
export function pushInstancedBatch(
  parent: THREE.Object3D,
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transforms: InstanceTransform[],
  castShadow = false,
  receiveShadow = true
): THREE.InstancedMesh | null {
  if (transforms.length === 0) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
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
  parent.add(mesh);
  return mesh;
}

/** Soft radial AO contact shadow decal texture for grounding static props and structures. */
export function createSharedContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 16, 64, 64, 64);
  grad.addColorStop(0, 'rgba(6, 8, 12, 0.72)');
  grad.addColorStop(0.65, 'rgba(6, 8, 12, 0.42)');
  grad.addColorStop(1, 'rgba(6, 8, 12, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural atmospheric Sky Dome with gradient zenith/horizon, glowing sun/orbital body,
 * and subtle high-altitude cloud bands. Uses BackSide MeshBasicMaterial so fog does not dim it.
 */
export function createAtmosphericSkyDome(
  mode: 'desert_daylight' | 'orbital_daylight',
  radius = 360
): { mesh: THREE.Mesh; texture: THREE.CanvasTexture | null; geometry: THREE.BufferGeometry; material: THREE.Material } {
  const geo = new THREE.SphereGeometry(radius, 32, 20);
  let tex: THREE.CanvasTexture | null = null;

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const rng = createSeededRng(mode === 'desert_daylight' ? 4019 : 7723);
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      if (mode === 'desert_daylight') {
        grad.addColorStop(0.0, '#2a5a96'); // High clear desert zenith blue
        grad.addColorStop(0.28, '#5a8bbd');
        grad.addColorStop(0.46, '#c4a882'); // Warm sunlit atmospheric dust haze
        grad.addColorStop(0.54, '#e3be8a'); // Horizon golden glow
        grad.addColorStop(0.64, '#b88f64'); // Lower desert terrain bounce
        grad.addColorStop(1.0, '#6e523a');
      } else {
        grad.addColorStop(0.0, '#07162e'); // High-altitude stratosphere sapphire
        grad.addColorStop(0.24, '#133560');
        grad.addColorStop(0.45, '#3b73a8');
        grad.addColorStop(0.52, '#9ed2f2'); // Crisp bright orbital horizon glow
        grad.addColorStop(0.60, '#cbe6f7'); // Cloud deck tops
        grad.addColorStop(1.0, '#1a2f4d');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 512);

      // High-altitude wispy cirrus clouds
      for (let i = 0; i < 42; i++) {
        const cx = rng() * 1024;
        const cy = 110 + rng() * 135;
        const rx = 50 + rng() * 130;
        const ry = 4 + rng() * 11;
        const cGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
        if (mode === 'desert_daylight') {
          cGrad.addColorStop(0, 'rgba(255, 241, 214, 0.24)');
          cGrad.addColorStop(1, 'rgba(255, 241, 214, 0.0)');
        } else {
          cGrad.addColorStop(0, 'rgba(224, 244, 255, 0.28)');
          cGrad.addColorStop(1, 'rgba(224, 244, 255, 0.0)');
        }
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Sun disc + corona glow
      const sunX = mode === 'desert_daylight' ? 280 : 720;
      const sunY = mode === 'desert_daylight' ? 175 : 155;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
      if (mode === 'desert_daylight') {
        sunGlow.addColorStop(0, 'rgba(255, 252, 232, 0.98)');
        sunGlow.addColorStop(0.14, 'rgba(255, 234, 178, 0.72)');
        sunGlow.addColorStop(0.45, 'rgba(246, 195, 118, 0.22)');
        sunGlow.addColorStop(1, 'rgba(246, 195, 118, 0.0)');
      } else {
        sunGlow.addColorStop(0, 'rgba(248, 253, 255, 0.96)');
        sunGlow.addColorStop(0.12, 'rgba(186, 230, 253, 0.65)');
        sunGlow.addColorStop(0.45, 'rgba(56, 189, 248, 0.16)');
        sunGlow.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
      }
      ctx.fillStyle = sunGlow;
      ctx.fillRect(sunX - 130, sunY - 130, 260, 260);

      // Subtle high-altitude orbital ring arc for Skyport Terminal
      if (mode === 'orbital_daylight') {
        ctx.strokeStyle = 'rgba(147, 214, 255, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(512, 260, 480, 140, -0.18, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();

        // Subtle high-altitude stars near zenith
        ctx.fillStyle = 'rgba(226, 242, 255, 0.45)';
        for (let i = 0; i < 90; i++) {
          const sx = rng() * 1024;
          const sy = rng() * 105;
          const sr = 0.6 + rng() * 1.1;
          ctx.fillRect(sx, sy, sr, sr);
        }
      }

      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
    }
  }

  const mat = new THREE.MeshBasicMaterial({
    color: tex ? 0xffffff : mode === 'desert_daylight' ? 0xd2aa7d : 0x305d8c,
    map: tex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = mode === 'desert_daylight' ? 'DUSTLINE_SKY_DOME' : 'SKYPORT_SKY_DOME';
  mesh.frustumCulled = false;
  return { mesh, texture: tex, geometry: geo, material: mat };
}

// ============================================================================
// NEON FOUNDRY — EXTRA MICRODETAIL & SMELTER PBR TEXTURES
// ============================================================================

export function createMoltenFurnaceTexture(opts?: MapTextureOptions): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = resolveCanvasSize(256, opts);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(9103);
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.55, size * 0.08, size * 0.5, size * 0.5, size * 0.65);
  grad.addColorStop(0, '#fff7cc');
  grad.addColorStop(0.28, '#ffae19');
  grad.addColorStop(0.62, '#ea580c');
  grad.addColorStop(0.88, '#7c2d12');
  grad.addColorStop(1, '#29100a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Dark cooled slag crust streaks & furnace grate bars
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(34, 14, 8, ${0.28 + rng() * 0.42})`;
    ctx.fillRect(rng() * size, rng() * size, 12 + rng() * 44, 4 + rng() * 14);
  }
  ctx.fillStyle = 'rgba(18, 16, 20, 0.72)';
  const step = Math.max(24, Math.floor(size / 8));
  for (let x = 0; x < size; x += step) {
    ctx.fillRect(x, 0, Math.max(4, size * 0.028), size);
  }
  ctx.fillRect(0, size * 0.46, size, size * 0.06);

  return finalizeColorTexture(new THREE.CanvasTexture(canvas), 1, 1, opts);
}

export function createOilStainDecalTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(5521);
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 7; i++) {
    const cx = 36 + rng() * 56;
    const cy = 36 + rng() * 56;
    const r = 16 + rng() * 28;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, 'rgba(10, 14, 18, 0.56)');
    g.addColorStop(0.65, 'rgba(16, 22, 26, 0.28)');
    g.addColorStop(1, 'rgba(16, 22, 26, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// DUSTLINE OUTPOST — DESERT MILITARY PBR TEXTURES
// ============================================================================

export function createDesertSandGroundTextures(opts?: MapTextureOptions): {
  colorMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { colorMap: null, bumpMap: null, roughnessMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  if (!cCtx || !bCtx || !rCtx) return { colorMap: null, bumpMap: null, roughnessMap: null };

  const rng = createSeededRng(31415);

  // Rich sun-warmed golden-ochre desert sand base
  cCtx.fillStyle = '#c49d6b';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7e7e7e';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  // Authentic organic aeolian wind-rippled sand waves (sinusoidal phase-warped crests & shadow troughs)
  const imgC = cCtx.getImageData(0, 0, size, size);
  const imgB = bCtx.getImageData(0, 0, size, size);
  const imgR = rCtx.getImageData(0, 0, size, size);
  const cd = imgC.data;
  const bd = imgB.data;
  const rd = imgR.data;
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Seamless periodic domain warp so tile seams never show
      const warp =
        Math.sin(u * tau * 2 + Math.cos(v * tau * 2) * 0.9) * 0.42 +
        Math.cos((u * 3 - v * 2) * tau) * 0.18;
      // Primary asymmetric desert sand ripple wave (sharp windward crest, gentle leeward slope)
      const phase = (v * 14 + u * 2 + warp) * tau;
      const primary = Math.sin(phase) + 0.34 * Math.sin(phase * 2 - 0.6);
      const secondary = Math.sin((v * 28 - u * 4 + warp * 1.6) * tau) * 0.22;
      const macroDrift = Math.sin((u * 2 + v * 1) * tau) * 0.25 + Math.cos((v * 2 - u * 1) * tau) * 0.18;
      const grainNoise = (rng() - 0.5) * 0.26;
      const glint = rng() > 0.986 ? 0.32 : 0; // Fine desert quartz micro-sparkle

      const h = Math.max(-1, Math.min(1, primary * 0.52 + secondary + macroDrift * 0.35 + grainNoise * 0.45));

      // Color gradient from deep terracotta-ochre trough to sunlit champagne-gold crest
      const rCol = Math.max(0, Math.min(255, Math.round(196 + h * 34 + grainNoise * 16 + glint * 55)));
      const gCol = Math.max(0, Math.min(255, Math.round(157 + h * 31 + grainNoise * 14 + glint * 52)));
      const bCol = Math.max(0, Math.min(255, Math.round(108 + h * 26 + grainNoise * 11 + glint * 45)));

      const bumpVal = Math.max(0, Math.min(255, Math.round(128 + h * 86 + grainNoise * 26)));
      // Slightly smoother quartz glints on ripple crests, ultra-matte in wind-shadow troughs
      const roughVal = Math.max(125, Math.min(250, Math.round(234 - Math.max(0, h) * 32 - glint * 95)));

      const idx = (y * size + x) * 4;
      cd[idx] = rCol;
      cd[idx + 1] = gCol;
      cd[idx + 2] = bCol;
      cd[idx + 3] = 255;

      bd[idx] = bumpVal;
      bd[idx + 1] = bumpVal;
      bd[idx + 2] = bumpVal;
      bd[idx + 3] = 255;

      rd[idx] = roughVal;
      rd[idx + 1] = roughVal;
      rd[idx + 2] = roughVal;
      rd[idx + 3] = 255;
    }
  }
  cCtx.putImageData(imgC, 0, 0);
  bCtx.putImageData(imgB, 0, 0);
  rCtx.putImageData(imgR, 0, 0);

  // Subtle wind-scoured hardpack clay patches & coarse desert gravel
  for (let i = 0; i < 24; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 22 + rng() * 58;
    const g = cCtx.createRadialGradient(px, py, 2, px, py, pr);
    if (i % 2 === 0) {
      g.addColorStop(0, 'rgba(132, 95, 58, 0.24)');
      g.addColorStop(1, 'rgba(132, 95, 58, 0)');
    } else {
      g.addColorStop(0, 'rgba(235, 206, 158, 0.22)');
      g.addColorStop(1, 'rgba(235, 206, 158, 0)');
    }
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Scattered coarse sandstone pebbles embedded in the sand troughs
  const pebbleCount = Math.floor(size * 1.4);
  for (let i = 0; i < pebbleCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.2 + rng() * 2.8;
    const dark = rng() > 0.42;
    cCtx.fillStyle = dark ? 'rgba(92, 66, 42, 0.44)' : 'rgba(242, 224, 190, 0.36)';
    cCtx.fillRect(x, y, r, r * 0.85);
    bCtx.fillStyle = dark ? '#444444' : '#cccccc';
    bCtx.fillRect(x, y, r, r * 0.85);
  }

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 16, 16, opts),
    bumpMap: finalizeDataTexture(new THREE.CanvasTexture(bCanvas), 16, 16, opts),
    roughnessMap: finalizeDataTexture(new THREE.CanvasTexture(rCanvas), 16, 16, opts),
  };
}

export function createWeatheredDesertConcreteTextures(opts?: MapTextureOptions): {
  colorMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { colorMap: null, bumpMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  if (!cCtx || !bCtx) return { colorMap: null, bumpMap: null };

  const rng = createSeededRng(2088);

  // Sun-bleached precast concrete tinted with desert dust
  cCtx.fillStyle = '#988874';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);

  // Lower-edge desert dust & wind erosion gradient
  const dustGrad = cCtx.createLinearGradient(0, size * 0.55, 0, size);
  dustGrad.addColorStop(0, 'rgba(164, 132, 92, 0)');
  dustGrad.addColorStop(1, 'rgba(164, 132, 92, 0.48)');
  cCtx.fillStyle = dustGrad;
  cCtx.fillRect(0, size * 0.55, size, size * 0.45);

  // Precast concrete panel seams + tie-rod holes
  const panelStep = size / 4;
  cCtx.strokeStyle = 'rgba(54, 46, 38, 0.52)';
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    const p = i * panelStep;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, size);
    bCtx.moveTo(0, p);
    bCtx.lineTo(size, p);
    bCtx.stroke();
  }

  // Formwork tie holes & weathering pits
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const bx = c * panelStep;
      const by = r * panelStep;
      for (const [ox, oy] of [
        [0.2, 0.22],
        [0.8, 0.22],
        [0.2, 0.78],
        [0.8, 0.78],
      ]) {
        cCtx.fillStyle = 'rgba(42, 36, 30, 0.65)';
        cCtx.beginPath();
        cCtx.arc(bx + panelStep * ox, by + panelStep * oy, 3, 0, Math.PI * 2);
        cCtx.fill();
        bCtx.fillStyle = '#252525';
        bCtx.beginPath();
        bCtx.arc(bx + panelStep * ox, by + panelStep * oy, 3, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  // Concrete aggregate speckle + hairline desert heat cracks
  for (let i = 0; i < 900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const shade = rng() > 0.5 ? 'rgba(218, 206, 188, 0.16)' : 'rgba(62, 52, 42, 0.18)';
    cCtx.fillStyle = shade;
    cCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = rng() > 0.5 ? '#a4a4a4' : '#646464';
    bCtx.fillRect(x, y, 2, 2);
  }
  cCtx.strokeStyle = 'rgba(48, 38, 28, 0.34)';
  cCtx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    let cx = rng() * size;
    let cy = rng() * size;
    cCtx.beginPath();
    cCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rng() - 0.5) * 28;
      cy += 8 + rng() * 20;
      cCtx.lineTo(cx, cy);
    }
    cCtx.stroke();
  }

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 2, 2, opts),
    bumpMap: finalizeDataTexture(new THREE.CanvasTexture(bCanvas), 2, 2, opts),
  };
}

export function createMilitaryContainerTextures(
  baseHex: string,
  stencilLabel: string,
  opts?: MapTextureOptions
): {
  colorMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { colorMap: null, bumpMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  if (!cCtx || !bCtx) return { colorMap: null, bumpMap: null };

  const rng = createSeededRng(7331);
  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Corrugated steel vertical ribs
  const ribW = Math.max(8, Math.floor(size / 24));
  for (let x = 0; x < size; x += ribW) {
    cCtx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    cCtx.fillRect(x, 0, ribW * 0.35, size);
    cCtx.fillStyle = 'rgba(255, 240, 215, 0.08)';
    cCtx.fillRect(x + ribW * 0.35, 0, ribW * 0.22, size);

    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(x + ribW * 0.3, 0, ribW * 0.45, size);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(x, 0, ribW * 0.28, size);
  }

  // Top/bottom steel frame rails & lower dust/rust streaking
  cCtx.fillStyle = 'rgba(24, 22, 20, 0.45)';
  cCtx.fillRect(0, 0, size, size * 0.09);
  cCtx.fillRect(0, size * 0.91, size, size * 0.09);

  for (let i = 0; i < 30; i++) {
    cCtx.fillStyle = `rgba(128, 68, 34, ${0.14 + rng() * 0.22})`;
    cCtx.fillRect(rng() * size, rng() * size * 0.8, 3 + rng() * 6, 18 + rng() * 55);
  }

  const dust = cCtx.createLinearGradient(0, size * 0.62, 0, size);
  dust.addColorStop(0, 'rgba(176, 146, 102, 0)');
  dust.addColorStop(1, 'rgba(176, 146, 102, 0.46)');
  cCtx.fillStyle = dust;
  cCtx.fillRect(0, size * 0.62, size, size * 0.38);

  // Military stencil ID
  cCtx.fillStyle = 'rgba(242, 232, 205, 0.78)';
  cCtx.font = `700 ${Math.floor(size * 0.075)}px monospace`;
  cCtx.fillText(stencilLabel, size * 0.12, size * 0.34);
  cCtx.fillStyle = 'rgba(234, 179, 8, 0.72)';
  cCtx.fillRect(size * 0.12, size * 0.39, size * 0.28, size * 0.025);

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 1, 1, opts),
    bumpMap: finalizeDataTexture(new THREE.CanvasTexture(bCanvas), 1, 1, opts),
  };
}

export function createSandbagWeaveTexture(opts?: MapTextureOptions): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = resolveCanvasSize(256, opts);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#a8926d';
  ctx.fillRect(0, 0, size, size);

  // Stacked sandbag courses
  const rows = 6;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (size * 0.25);
    for (let c = -1; c < 3; c++) {
      const bx = c * (size * 0.5) + offset;
      const by = r * rowH;
      const g = ctx.createLinearGradient(bx, by, bx, by + rowH);
      g.addColorStop(0, '#c0aa84');
      g.addColorStop(0.5, '#a28c68');
      g.addColorStop(1, '#736044');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(bx + 3, by + 2, size * 0.5 - 6, rowH - 4, 8);
      ctx.fill();
    }
  }

  // Burlap weave cross-hatch
  ctx.strokeStyle = 'rgba(72, 58, 40, 0.18)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  return finalizeColorTexture(new THREE.CanvasTexture(canvas), 2, 1, opts);
}

export function createMilitarySignTexture(
  title: string,
  subtitle: string,
  accentHex: string
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#332c24';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 14, 128);
  ctx.fillRect(498, 0, 14, 128);
  ctx.strokeStyle = '#756652';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 8, 476, 112);

  ctx.fillStyle = '#f2e8d5';
  ctx.font = '800 34px monospace';
  ctx.fillText(title, 34, 62);
  ctx.fillStyle = '#c9b595';
  ctx.font = '600 20px monospace';
  ctx.fillText(subtitle, 34, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// SKYPORT TERMINAL — ARCHITECTURAL ORBITAL CONCOURSE PBR TEXTURES
// ============================================================================

export function createSkyportConcourseFloorTextures(opts?: MapTextureOptions): {
  colorMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { colorMap: null, bumpMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  if (!cCtx || !bCtx) return { colorMap: null, bumpMap: null };

  const rng = createSeededRng(8842);

  // Clean honed architectural composite terrazzo base (bright neutral slate-silver for crisp combat contrast)
  cCtx.fillStyle = '#3c4d63';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  // Large precision architectural floor slabs (2x2 per tile)
  const half = size / 2;
  cCtx.fillStyle = '#43556d';
  cCtx.fillRect(2, 2, half - 4, half - 4);
  cCtx.fillRect(half + 2, half + 2, half - 4, half - 4);

  // Fine mineral terrazzo micro-flecks
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    cCtx.fillStyle = rng() > 0.5 ? 'rgba(220, 236, 252, 0.12)' : 'rgba(18, 28, 42, 0.14)';
    cCtx.fillRect(x, y, 2, 2);
  }

  // Expansion joint seams + precision brushed trim lines
  cCtx.strokeStyle = '#1b283b';
  cCtx.lineWidth = 3;
  cCtx.strokeRect(1.5, 1.5, size - 3, size - 3);
  cCtx.beginPath();
  cCtx.moveTo(half, 0);
  cCtx.lineTo(half, size);
  cCtx.moveTo(0, half);
  cCtx.lineTo(size, half);
  cCtx.stroke();

  bCtx.strokeStyle = '#2c2c2c';
  bCtx.lineWidth = 4;
  bCtx.strokeRect(2, 2, size - 4, size - 4);
  bCtx.beginPath();
  bCtx.moveTo(half, 0);
  bCtx.lineTo(half, size);
  bCtx.moveTo(0, half);
  bCtx.lineTo(size, half);
  bCtx.stroke();

  // Subtle recessed cyan architectural pin-line
  cCtx.fillStyle = 'rgba(56, 189, 248, 0.24)';
  cCtx.fillRect(0, half - 2, size, 2);

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 22, 22, opts),
    bumpMap: finalizeDataTexture(new THREE.CanvasTexture(bCanvas), 22, 22, opts),
  };
}

export function createBrushedTitaniumCladdingTextures(opts?: MapTextureOptions): {
  colorMap: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { colorMap: null, bumpMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  if (!cCtx || !bCtx) return { colorMap: null, bumpMap: null };

  const rng = createSeededRng(6219);
  cCtx.fillStyle = '#c8d4e3';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  // Horizontal brushed aluminum grain
  for (let y = 0; y < size; y += 2) {
    const delta = (rng() - 0.5) * 18;
    const v = Math.max(150, Math.min(230, Math.floor(198 + delta)));
    cCtx.fillStyle = `rgb(${v - 6},${v},${v + 10})`;
    cCtx.fillRect(0, y, size, 2);
  }

  // Architectural cladding joints
  const step = size / 4;
  cCtx.strokeStyle = 'rgba(30, 44, 64, 0.55)';
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = '#323232';
  bCtx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, p);
    bCtx.lineTo(size, p);
    bCtx.stroke();
  }
  cCtx.beginPath();
  cCtx.moveTo(size * 0.5, 0);
  cCtx.lineTo(size * 0.5, size);
  cCtx.stroke();
  bCtx.beginPath();
  bCtx.moveTo(size * 0.5, 0);
  bCtx.lineTo(size * 0.5, size);
  bCtx.stroke();

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 2, 2, opts),
    bumpMap: finalizeDataTexture(new THREE.CanvasTexture(bCanvas), 2, 2, opts),
  };
}

export function createDepartureBoardTexture(
  header: string,
  rows: Array<{ flight: string; dest: string; gate: string; status: string; color: string }>
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#071324';
  ctx.fillRect(0, 0, 512, 256);

  // Header bar
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, 512, 46);
  ctx.fillStyle = '#03111f';
  ctx.font = '800 24px monospace';
  ctx.fillText(header, 18, 31);

  // Column labels
  ctx.fillStyle = '#64748b';
  ctx.font = '700 14px monospace';
  ctx.fillText('FLIGHT', 18, 72);
  ctx.fillText('DESTINATION', 112, 72);
  ctx.fillText('GATE', 318, 72);
  ctx.fillText('STATUS', 392, 72);

  rows.forEach((r, idx) => {
    const y = 108 + idx * 36;
    ctx.fillStyle = idx % 2 === 0 ? 'rgba(30, 58, 95, 0.42)' : 'rgba(15, 29, 51, 0.42)';
    ctx.fillRect(10, y - 22, 492, 30);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 17px monospace';
    ctx.fillText(r.flight, 18, y);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(r.dest, 112, y);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(r.gate, 318, y);
    ctx.fillStyle = r.color;
    ctx.fillText(r.status, 392, y);
  });

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 508, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTerminalWayfindingTexture(
  code: string,
  label: string,
  accentHex: string
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0c1b30';
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 122, 112);

  ctx.fillStyle = '#041222';
  ctx.font = '900 38px sans-serif';
  ctx.fillText(code, 18, 69);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 30px sans-serif';
  ctx.fillText(label, 142, 66);

  ctx.fillStyle = accentHex;
  ctx.fillRect(122, 98, 390, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// ULTRA-LEGENDARY PROCEDURAL TEXTURES (FLOWING MAGMA, CLOUD SEA, HELIPAD, HOLO)
// ============================================================================

/** Seamless tileable flowing molten slag & lava river texture for Neon Foundry channels. */
export function createFlowingMoltenMagmaTexture(opts?: MapTextureOptions): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = resolveCanvasSize(256, opts);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const d = img.data;
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const flow =
        Math.sin((u * 3 + Math.sin(v * tau * 2) * 0.25) * tau) * 0.45 +
        Math.cos((v * 5 + Math.cos(u * tau * 2) * 0.35) * tau) * 0.38 +
        Math.sin((u * 7 - v * 4) * tau) * 0.22;
      const heat = Math.max(0, Math.min(1, flow * 0.55 + 0.52));
      const idx = (y * size + x) * 4;
      if (heat > 0.78) {
        // White-hot incandescent molten core
        d[idx] = 255;
        d[idx + 1] = Math.round(218 + (heat - 0.78) * 165);
        d[idx + 2] = Math.round(110 + (heat - 0.78) * 520);
      } else if (heat > 0.42) {
        // Glowing orange-amber molten metal
        const t = (heat - 0.42) / 0.36;
        d[idx] = Math.round(210 + t * 45);
        d[idx + 1] = Math.round(68 + t * 145);
        d[idx + 2] = Math.round(12 + t * 80);
      } else {
        // Cooled dark basalt slag crust
        const t = heat / 0.42;
        d[idx] = Math.round(26 + t * 92);
        d[idx + 1] = Math.round(14 + t * 28);
        d[idx + 2] = Math.round(12 + t * 10);
      }
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeColorTexture(new THREE.CanvasTexture(canvas), 1, 6, opts);
}

/** Sun-swept desert tactical extraction helipad decal texture for Dustline Outpost. */
export function createDesertHelipadTexture(opts?: MapTextureOptions): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = resolveCanvasSize(512, opts);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(7711);
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.42;

  // Weathered octagonal concrete landing pad base
  ctx.fillStyle = 'rgba(116, 102, 86, 0.84)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
  ctx.fill();

  // Amber painted safety ring
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.78)';
  ctx.lineWidth = size * 0.036;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  // Inner dashed tactical circle
  ctx.strokeStyle = 'rgba(241, 228, 200, 0.65)';
  ctx.lineWidth = size * 0.014;
  ctx.setLineDash([size * 0.06, size * 0.035]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Stencil H marking
  ctx.fillStyle = 'rgba(245, 232, 204, 0.78)';
  const barW = size * 0.075;
  const barH = size * 0.34;
  ctx.fillRect(cx - size * 0.145, cy - barH * 0.5, barW, barH);
  ctx.fillRect(cx + size * 0.07, cy - barH * 0.5, barW, barH);
  ctx.fillRect(cx - size * 0.145, cy - barW * 0.42, size * 0.29, barW * 0.84);

  // Wind-blown sand drift streaks partially covering edges for realism
  for (let i = 0; i < 36; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 16 + rng() * 48;
    const g = ctx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, 'rgba(198, 162, 114, 0.42)');
    g.addColorStop(1, 'rgba(198, 162, 114, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(opts?.anisotropyCap ?? 4, 8);
  tex.needsUpdate = true;
  return tex;
}

/** Seamless drifting stratospheric cloud-sea texture for Skyport Terminal abyss. */
export function createStratosphereCloudSeaTexture(opts?: MapTextureOptions): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = resolveCanvasSize(512, opts);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createSeededRng(9941);
  ctx.fillStyle = '#9ecae8';
  ctx.fillRect(0, 0, size, size);

  // Layered fluffy sunlit stratosphere cumulus billows (wrapped at edges for seamless scroll)
  for (let i = 0; i < 85; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 34 + rng() * 92;
    const bright = rng() > 0.35;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
        const g = ctx.createRadialGradient(px, py, r * 0.08, px, py, r);
        if (bright) {
          g.addColorStop(0, 'rgba(248, 253, 255, 0.62)');
          g.addColorStop(0.55, 'rgba(218, 239, 252, 0.28)');
          g.addColorStop(1, 'rgba(166, 208, 236, 0)');
        } else {
          g.addColorStop(0, 'rgba(116, 165, 206, 0.36)');
          g.addColorStop(1, 'rgba(116, 165, 206, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return finalizeColorTexture(new THREE.CanvasTexture(canvas), 3, 3, opts);
}

/** High-tech holographic telemetry screen texture for Neon Foundry reactor & Skyport concourse. */
export function createHologramTelemetryTexture(
  title: string,
  accentHex: string,
  lines: string[]
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = 'rgba(4, 14, 28, 0.88)';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  ctx.fillStyle = accentHex;
  ctx.fillRect(14, 14, 484, 34);
  ctx.fillStyle = '#03101d';
  ctx.font = '900 20px monospace';
  ctx.fillText(title, 24, 38);

  // Waveform / thermal bars
  ctx.fillStyle = accentHex;
  for (let i = 0; i < 18; i++) {
    const h = 18 + Math.round((Math.sin(i * 0.72) * 0.5 + 0.5) * 62);
    ctx.fillRect(22 + i * 14, 224 - h, 9, h);
  }

  ctx.fillStyle = '#e2f2ff';
  ctx.font = '700 18px monospace';
  lines.slice(0, 4).forEach((ln, idx) => {
    ctx.fillText(ln, 290, 86 + idx * 36);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// WORLD REBORN — BAND-LIMITED PBR TEXTURE SUITES (ALBEDO + TANGENT NORMAL + ROUGHNESS)
// ============================================================================

function buildWrappedSobelNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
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
      const ny = dY;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.max(0, Math.min(255, Math.round((nx * inv * 0.5 + 0.5) * 255)));
      dst[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * inv * 0.5 + 0.5) * 255)));
      dst[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * inv * 0.5 + 0.5) * 255)));
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return finalizeDataTexture(new THREE.CanvasTexture(outCanvas), repeatX, repeatY, opts);
}

export interface PBRSurfaceMaps {
  colorMap: THREE.CanvasTexture | null;
  normalMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
}

/**
 * Generates physical-scale anti-slip tread ramp PBR textures tailored to each map's architecture:
 * - `foundry`: heavy bolted industrial diamond-plate steel with subtle safety yellow traction bars
 * - `dustline`: sun-baked scored military concrete & dusty steel grip ribs
 * - `skyport`: honed dark architectural slate with brushed champagne-steel non-slip nosing strips
 */
export function createMapRampPBRTextures(
  mode: 'foundry' | 'dustline' | 'skyport',
  opts?: MapTextureOptions
): PBRSurfaceMaps {
  if (typeof document === 'undefined') return { colorMap: null, normalMap: null, roughnessMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = hCanvas.width = rCanvas.width = size;
  cCanvas.height = hCanvas.height = rCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const hCtx = hCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  if (!cCtx || !hCtx || !rCtx) return { colorMap: null, normalMap: null, roughnessMap: null };

  const rng = createSeededRng(mode === 'foundry' ? 5101 : mode === 'dustline' ? 5202 : 5303);

  if (mode === 'foundry') {
    cCtx.fillStyle = '#303a48';
    cCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#787878';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b4b4b4';
    rCtx.fillRect(0, 0, size, size);
  } else if (mode === 'dustline') {
    cCtx.fillStyle = '#927f68';
    cCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#7e7e7e';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#e0e0e0';
    rCtx.fillRect(0, 0, size, size);
  } else {
    cCtx.fillStyle = '#2d3b4e';
    cCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#9c9c9c';
    rCtx.fillRect(0, 0, size, size);
  }

  // Anti-slip transverse tread bars perpendicular to climb direction (V axis)
  const ribStep = Math.max(16, Math.floor(size / 14));
  for (let y = 0; y < size; y += ribStep) {
    const barH = Math.max(4, Math.floor(ribStep * 0.28));
    if (mode === 'foundry') {
      cCtx.fillStyle = '#48566a';
      cCtx.fillRect(0, y + 2, size, barH);
      cCtx.fillStyle = '#1b222c';
      cCtx.fillRect(0, y, size, 2);
      hCtx.fillStyle = '#dcdcdc';
      hCtx.fillRect(0, y + 2, size, barH);
      hCtx.fillStyle = '#262626';
      hCtx.fillRect(0, y, size, 2);
      rCtx.fillStyle = '#6c6c6c'; // Shinier worn steel tops of tread ribs
      rCtx.fillRect(0, y + 2, size, barH);
    } else if (mode === 'dustline') {
      // Scored precast concrete ramp grooves filled with windblown sand
      cCtx.fillStyle = '#72624f';
      cCtx.fillRect(0, y, size, 3);
      cCtx.fillStyle = '#b69d78';
      cCtx.fillRect(0, y + 3, size, barH);
      hCtx.fillStyle = '#383838';
      hCtx.fillRect(0, y, size, 3);
      hCtx.fillStyle = '#b8b8b8';
      hCtx.fillRect(0, y + 3, size, barH);
    } else {
      // Precision brushed champagne-titanium anti-slip inlay ribs on dark slate terrazzo
      cCtx.fillStyle = '#1b2535';
      cCtx.fillRect(0, y, size, 2);
      cCtx.fillStyle = '#8b99ab';
      cCtx.fillRect(0, y + 2, size, Math.max(3, Math.floor(barH * 0.65)));
      hCtx.fillStyle = '#323232';
      hCtx.fillRect(0, y, size, 2);
      hCtx.fillStyle = '#d4d4d4';
      hCtx.fillRect(0, y + 2, size, Math.max(3, Math.floor(barH * 0.65)));
      rCtx.fillStyle = '#5c5c5c';
      rCtx.fillRect(0, y + 2, size, Math.max(3, Math.floor(barH * 0.65)));
    }
  }

  // Subtle side traction border & center boot-scuff wear track
  const centerWear = cCtx.createLinearGradient(size * 0.15, 0, size * 0.85, 0);
  if (mode === 'dustline') {
    centerWear.addColorStop(0, 'rgba(182, 146, 98, 0.34)');
    centerWear.addColorStop(0.5, 'rgba(92, 74, 54, 0.16)');
    centerWear.addColorStop(1, 'rgba(182, 146, 98, 0.34)');
  } else {
    centerWear.addColorStop(0, 'rgba(16, 22, 32, 0.22)');
    centerWear.addColorStop(0.5, 'rgba(195, 210, 228, 0.10)');
    centerWear.addColorStop(1, 'rgba(16, 22, 32, 0.22)');
  }
  cCtx.fillStyle = centerWear;
  cCtx.fillRect(0, 0, size, size);

  // Fine surface aggregate / brushed steel scuff noise
  for (let i = 0; i < 600; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pw = 2 + rng() * 10;
    const ph = 1 + rng() * 3;
    cCtx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
    cCtx.fillRect(px, py, pw, ph);
    hCtx.fillStyle = rng() > 0.5 ? 'rgba(220,220,220,0.18)' : 'rgba(40,40,40,0.18)';
    hCtx.fillRect(px, py, pw, ph);
  }

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 1, 1, opts),
    normalMap: buildWrappedSobelNormalTexture(hCanvas, 2.4, 1, 1, opts),
    roughnessMap: finalizeDataTexture(new THREE.CanvasTexture(rCanvas), 1, 1, opts),
  };
}

/**
 * Generates high-craft multi-panel weathered industrial steel & concrete floor PBR maps
 * for Neon Foundry (albedo + tangent normal + roughness) with realistic wear & oil sheen variation.
 */
export function createFoundryFloorPBRTextures(opts?: MapTextureOptions): PBRSurfaceMaps {
  if (typeof document === 'undefined') return { colorMap: null, normalMap: null, roughnessMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = hCanvas.width = rCanvas.width = size;
  cCanvas.height = hCanvas.height = rCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const hCtx = hCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  if (!cCtx || !hCtx || !rCtx) return { colorMap: null, normalMap: null, roughnessMap: null };

  const rng = createSeededRng(8421);
  cCtx.fillStyle = '#2c3442';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8'; // Matte industrial base (~0.78 roughness)
  rCtx.fillRect(0, 0, size, size);

  const cells = 4;
  const step = size / cells;
  for (let gx = 0; gx < cells; gx++) {
    for (let gy = 0; gy < cells; gy++) {
      const shade = 44 + ((gx * 11 + gy * 17) % 14);
      const isSteelPlate = (gx + gy) % 3 === 0;
      cCtx.fillStyle = isSteelPlate
        ? `rgb(${shade + 6}, ${shade + 14}, ${shade + 24})`
        : `rgb(${shade}, ${shade + 6}, ${shade + 13})`;
      cCtx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);

      // Steel plates are smoother than brushed concrete slabs for rich specular separation
      rCtx.fillStyle = isSteelPlate ? '#929292' : '#d8d8d8';
      rCtx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6);

      // Subtle bevel edge highlight on height map
      hCtx.strokeStyle = '#a8a8a8';
      hCtx.lineWidth = 2;
      hCtx.strokeRect(gx * step + 5, gy * step + 5, step - 10, step - 10);

      // Recessed corner anchor bolts
      for (const [bx, by] of [
        [0.1, 0.1],
        [0.9, 0.1],
        [0.1, 0.9],
        [0.9, 0.9],
      ]) {
        const px = gx * step + bx * step;
        const py = gy * step + by * step;
        cCtx.fillStyle = '#181f2a';
        cCtx.beginPath();
        cCtx.arc(px, py, 3, 0, Math.PI * 2);
        cCtx.fill();
        hCtx.fillStyle = '#383838';
        hCtx.beginPath();
        hCtx.arc(px, py, 3.2, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  // Organic oil/traffic sheen mottling & brushed industrial scratches
  for (let i = 0; i < 42; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 18 + rng() * 52;
    const g = cCtx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(12, 16, 22, 0.24)' : 'rgba(148, 168, 192, 0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();

    // Oil patches subtly lower roughness so overhead lights glint realistically across the deck
    if (i % 3 === 0) {
      const rg = rCtx.createRadialGradient(px, py, 2, px, py, pr);
      rg.addColorStop(0, 'rgba(85, 85, 85, 0.55)');
      rg.addColorStop(1, 'rgba(85, 85, 85, 0)');
      rCtx.fillStyle = rg;
      rCtx.beginPath();
      rCtx.arc(px, py, pr, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  for (let i = 0; i < 750; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    const sw = 4 + rng() * 24;
    const sh = 1 + rng() * 2.5;
    cCtx.fillStyle = rng() > 0.5 ? 'rgba(190, 208, 228, 0.055)' : 'rgba(10, 14, 22, 0.09)';
    cCtx.fillRect(sx, sy, sw, sh);
    hCtx.fillStyle = rng() > 0.5 ? 'rgba(180,180,180,0.16)' : 'rgba(60,60,60,0.16)';
    hCtx.fillRect(sx, sy, sw, sh);
  }

  // Deep expansion joint seams
  cCtx.strokeStyle = '#121822';
  cCtx.lineWidth = 3.5;
  hCtx.strokeStyle = '#202020';
  hCtx.lineWidth = 4;
  for (let i = 0; i <= size; i += step) {
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i, size);
    cCtx.moveTo(0, i);
    cCtx.lineTo(size, i);
    cCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i, size);
    hCtx.moveTo(0, i);
    hCtx.lineTo(size, i);
    hCtx.stroke();
  }

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 14, 14, opts),
    normalMap: buildWrappedSobelNormalTexture(hCanvas, 2.2, 14, 14, opts),
    roughnessMap: finalizeDataTexture(new THREE.CanvasTexture(rCanvas), 14, 14, opts),
  };
}

/**
 * Generates weathered industrial architectural steel bulkhead PBR maps (corrugated panels,
 * rivet bands, vertical rain/soot weathering streaks, and tangent normal map).
 */
export function createIndustrialBulkheadPBRTextures(opts?: MapTextureOptions): PBRSurfaceMaps {
  if (typeof document === 'undefined') return { colorMap: null, normalMap: null, roughnessMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = hCanvas.width = rCanvas.width = size;
  cCanvas.height = hCanvas.height = rCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const hCtx = hCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  if (!cCtx || !hCtx || !rCtx) return { colorMap: null, normalMap: null, roughnessMap: null };

  const rng = createSeededRng(4117);
  cCtx.fillStyle = '#252f3d';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9c9c9c';
  rCtx.fillRect(0, 0, size, size);

  // Recessed horizontal structural seam channels & vertical panel breaks
  const panelH = size / 4;
  for (let row = 0; row < 4; row++) {
    const y = row * panelH;
    const tone = 35 + (row % 2) * 8;
    cCtx.fillStyle = `rgb(${tone}, ${tone + 9}, ${tone + 20})`;
    cCtx.fillRect(0, y + 4, size, panelH - 8);
    // Ribbed corrugation on alternating rows
    if (row === 1 || row === 2) {
      const rib = Math.max(8, Math.floor(size / 32));
      for (let x = 0; x < size; x += rib) {
        cCtx.fillStyle = 'rgba(0,0,0,0.18)';
        cCtx.fillRect(x, y + 6, rib * 0.35, panelH - 12);
        hCtx.fillStyle = '#c2c2c2';
        hCtx.fillRect(x + rib * 0.35, y + 6, rib * 0.45, panelH - 12);
        hCtx.fillStyle = '#424242';
        hCtx.fillRect(x, y + 6, rib * 0.3, panelH - 12);
      }
    }
    // Horizontal seam groove
    cCtx.fillStyle = '#11161f';
    cCtx.fillRect(0, y, size, 4);
    hCtx.fillStyle = '#242424';
    hCtx.fillRect(0, y, size, 5);
    // Rivet line along panel flange
    for (let x = 16; x < size; x += 32) {
      cCtx.fillStyle = '#475569';
      cCtx.fillRect(x - 2, y + 8, 4, 4);
      hCtx.fillStyle = '#e0e0e0';
      hCtx.fillRect(x - 2, y + 8, 4, 4);
    }
  }

  // Vertical soot/oil grime drips from seams
  for (let i = 0; i < 45; i++) {
    const gx = rng() * size;
    const gy = Math.floor(rng() * 4) * panelH;
    const gh = 20 + rng() * 90;
    const grad = cCtx.createLinearGradient(0, gy, 0, gy + gh);
    grad.addColorStop(0, 'rgba(12, 16, 22, 0.36)');
    grad.addColorStop(1, 'rgba(12, 16, 22, 0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(gx, gy, 3 + rng() * 6, gh);
  }

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 2, 1, opts),
    normalMap: buildWrappedSobelNormalTexture(hCanvas, 2.0, 2, 1, opts),
    roughnessMap: finalizeDataTexture(new THREE.CanvasTexture(rCanvas), 2, 1, opts),
  };
}

/**
 * Generates upgraded Desert Sand PBR maps with true Sobel tangent-space normal map
 * derived from multi-frequency aeolian wind ripples so golden sunlight catches every sand crest.
 */
export function createDesertSandPBRTextures(opts?: MapTextureOptions): PBRSurfaceMaps {
  if (typeof document === 'undefined') return { colorMap: null, normalMap: null, roughnessMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = hCanvas.width = rCanvas.width = size;
  cCanvas.height = hCanvas.height = rCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const hCtx = hCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  if (!cCtx || !hCtx || !rCtx) return { colorMap: null, normalMap: null, roughnessMap: null };

  const rng = createSeededRng(314159);
  const imgC = cCtx.createImageData(size, size);
  const imgH = hCtx.createImageData(size, size);
  const imgR = rCtx.createImageData(size, size);
  const cd = imgC.data;
  const hd = imgH.data;
  const rd = imgR.data;
  const tau = Math.PI * 2;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Seamless periodic domain warp for natural curved desert sand ripples
      const warp =
        Math.sin(u * tau * 2 + Math.cos(v * tau * 2) * 0.85) * 0.36 +
        Math.cos((u * 3 - v * 2) * tau) * 0.16;
      const phase = (v * 11 + u * 2 + warp) * tau;
      // Sharp leeward / gentle windward asymmetric sand ripple wave
      const primary = Math.sin(phase) + 0.32 * Math.sin(phase * 2 - 0.65);
      const secondary = Math.sin((v * 22 - u * 3 + warp * 1.4) * tau) * 0.18;
      const macroDrift =
        Math.sin((u + v) * tau) * 0.24 + Math.cos((v * 2 - u) * tau) * 0.18;
      const grain = (rng() - 0.5) * 0.16;
      const glint = rng() > 0.992 ? 0.28 : 0;

      const h = Math.max(-1, Math.min(1, primary * 0.5 + secondary + macroDrift * 0.38 + grain * 0.35));

      const rCol = Math.max(0, Math.min(255, Math.round(198 + h * 26 + grain * 12 + glint * 45)));
      const gCol = Math.max(0, Math.min(255, Math.round(161 + h * 23 + grain * 10 + glint * 42)));
      const bCol = Math.max(0, Math.min(255, Math.round(114 + h * 19 + grain * 8 + glint * 36)));

      const hVal = Math.max(0, Math.min(255, Math.round(128 + h * 92 + grain * 14)));
      const rVal = Math.max(150, Math.min(250, Math.round(236 - Math.max(0, h) * 28 - glint * 80)));

      const idx = (y * size + x) * 4;
      cd[idx] = rCol;
      cd[idx + 1] = gCol;
      cd[idx + 2] = bCol;
      cd[idx + 3] = 255;

      hd[idx] = hd[idx + 1] = hd[idx + 2] = hVal;
      hd[idx + 3] = 255;

      rd[idx] = rd[idx + 1] = rd[idx + 2] = rVal;
      rd[idx + 3] = 255;
    }
  }
  cCtx.putImageData(imgC, 0, 0);
  hCtx.putImageData(imgH, 0, 0);
  rCtx.putImageData(imgR, 0, 0);

  // Subtle hardpack clay & dry gravel patches for macro surface break-up
  for (let i = 0; i < 20; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const pr = 24 + rng() * 54;
    const g = cCtx.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(136, 98, 62, 0.20)' : 'rgba(232, 206, 162, 0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();
  }

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 14, 14, opts),
    normalMap: buildWrappedSobelNormalTexture(hCanvas, 2.5, 14, 14, opts),
    roughnessMap: finalizeDataTexture(new THREE.CanvasTexture(rCanvas), 14, 14, opts),
  };
}

/**
 * Generates weathered desert precast concrete T-wall PBR maps (color + tangent normal + roughness).
 */
export function createDesertConcretePBRTextures(opts?: MapTextureOptions): PBRSurfaceMaps {
  if (typeof document === 'undefined') return { colorMap: null, normalMap: null, roughnessMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = hCanvas.width = rCanvas.width = size;
  cCanvas.height = hCanvas.height = rCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const hCtx = hCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  if (!cCtx || !hCtx || !rCtx) return { colorMap: null, normalMap: null, roughnessMap: null };

  const rng = createSeededRng(2099);
  cCtx.fillStyle = '#a3937e';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#848484';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal concrete pour lifts & lower windblown sand dust wash
  for (let i = 0; i < 4; i++) {
    const y = i * (size / 4);
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,244,225,0.06)' : 'rgba(65,52,38,0.06)';
    cCtx.fillRect(0, y, size, size / 4);
  }
  const dustGrad = cCtx.createLinearGradient(0, size * 0.55, 0, size);
  dustGrad.addColorStop(0, 'rgba(174, 140, 98, 0)');
  dustGrad.addColorStop(1, 'rgba(174, 140, 98, 0.45)');
  cCtx.fillStyle = dustGrad;
  cCtx.fillRect(0, size * 0.55, size, size * 0.45);

  const step = size / 4;
  cCtx.strokeStyle = 'rgba(54, 46, 36, 0.55)';
  cCtx.lineWidth = 2.5;
  hCtx.strokeStyle = '#303030';
  hCtx.lineWidth = 3.5;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(p, 0);
    hCtx.lineTo(p, size);
    hCtx.moveTo(0, p);
    hCtx.lineTo(size, p);
    hCtx.stroke();
  }

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      for (const [ox, oy] of [
        [0.2, 0.22],
        [0.8, 0.22],
        [0.2, 0.78],
        [0.8, 0.78],
      ]) {
        const px = c * step + step * ox;
        const py = r * step + step * oy;
        cCtx.fillStyle = 'rgba(42, 34, 26, 0.62)';
        cCtx.beginPath();
        cCtx.arc(px, py, 3.2, 0, Math.PI * 2);
        cCtx.fill();
        hCtx.fillStyle = '#242424';
        hCtx.beginPath();
        hCtx.arc(px, py, 3.5, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  // Aggregate pitting & subtle weathering cracks
  for (let i = 0; i < 1100; i++) {
    const x = rng() * size;
    const y = rng() * size;
    cCtx.fillStyle = rng() > 0.5 ? 'rgba(226, 214, 194, 0.16)' : 'rgba(58, 48, 36, 0.18)';
    cCtx.fillRect(x, y, 2, 2);
    hCtx.fillStyle = rng() > 0.5 ? '#a2a2a2' : '#606060';
    hCtx.fillRect(x, y, 2, 2);
  }

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 2, 2, opts),
    normalMap: buildWrappedSobelNormalTexture(hCanvas, 2.2, 2, 2, opts),
    roughnessMap: finalizeDataTexture(new THREE.CanvasTexture(rCanvas), 2, 2, opts),
  };
}

/**
 * Generates honed architectural terrazzo & champagne-bronze expansion inlay PBR maps
 * for Skyport Terminal (replaces monotonous flat blue-gray concourse tiles).
 */
export function createSkyportTerrazzoPBRTextures(opts?: MapTextureOptions): PBRSurfaceMaps {
  if (typeof document === 'undefined') return { colorMap: null, normalMap: null, roughnessMap: null };
  const size = resolveCanvasSize(512, opts);
  const cCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  cCanvas.width = hCanvas.width = rCanvas.width = size;
  cCanvas.height = hCanvas.height = rCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const hCtx = hCanvas.getContext('2d');
  const rCtx = rCanvas.getContext('2d');
  if (!cCtx || !hCtx || !rCtx) return { colorMap: null, normalMap: null, roughnessMap: null };

  const rng = createSeededRng(8899);
  // Warm architectural travertine-slate honed terrazzo (neutral warm-cool balance!)
  cCtx.fillStyle = '#4e5b6c';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#7e7e7e'; // Honed architectural polish (~0.49 roughness)
  rCtx.fillRect(0, 0, size, size);

  const half = size * 0.5;
  // Subtle large-format 2x2 slab shade alternation
  cCtx.fillStyle = '#556375';
  cCtx.fillRect(3, 3, half - 6, half - 6);
  cCtx.fillRect(half + 3, half + 3, half - 6, half - 6);
  cCtx.fillStyle = '#495666';
  cCtx.fillRect(half + 3, 3, half - 6, half - 6);
  cCtx.fillRect(3, half + 3, half - 6, half - 6);

  // Fine architectural terrazzo mineral chips (ivory, warm quartz, dark basalt)
  for (let i = 0; i < 1200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const s = 1.2 + rng() * 2.4;
    const pick = rng();
    cCtx.fillStyle =
      pick > 0.68
        ? 'rgba(226, 224, 214, 0.16)'
        : pick > 0.34
        ? 'rgba(26, 36, 50, 0.16)'
        : 'rgba(196, 178, 148, 0.14)';
    cCtx.fillRect(x, y, s, s);
  }

  // Subtle champagne-bronze architectural expansion strips + recessed grout seams
  cCtx.strokeStyle = '#253142';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(2, 2, size - 4, size - 4);
  cCtx.beginPath();
  cCtx.moveTo(half, 0);
  cCtx.lineTo(half, size);
  cCtx.moveTo(0, half);
  cCtx.lineTo(size, half);
  cCtx.stroke();

  cCtx.fillStyle = 'rgba(204, 174, 126, 0.42)';
  cCtx.fillRect(half - 1.5, 0, 3, size);
  cCtx.fillRect(0, half - 1.5, size, 3);

  hCtx.strokeStyle = '#303030';
  hCtx.lineWidth = 4;
  hCtx.strokeRect(2, 2, size - 4, size - 4);
  hCtx.beginPath();
  hCtx.moveTo(half, 0);
  hCtx.lineTo(half, size);
  hCtx.moveTo(0, half);
  hCtx.lineTo(size, half);
  hCtx.stroke();

  // Grout seams rougher than honed stone face
  rCtx.strokeStyle = '#e0e0e0';
  rCtx.lineWidth = 5;
  rCtx.strokeRect(2, 2, size - 4, size - 4);
  rCtx.beginPath();
  rCtx.moveTo(half, 0);
  rCtx.lineTo(half, size);
  rCtx.moveTo(0, half);
  rCtx.lineTo(size, half);
  rCtx.stroke();

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 18, 18, opts),
    normalMap: buildWrappedSobelNormalTexture(hCanvas, 1.8, 18, 18, opts),
    roughnessMap: finalizeDataTexture(new THREE.CanvasTexture(rCanvas), 18, 18, opts),
  };
}

/**
 * Warm architectural slatted timber/champagne-aluminum acoustic baffle texture
 * for Skyport Terminal ceilings and departure lounge accents.
 */
export function createSkyportAcousticSlatTextures(opts?: MapTextureOptions): PBRSurfaceMaps {
  if (typeof document === 'undefined') return { colorMap: null, normalMap: null, roughnessMap: null };
  const size = resolveCanvasSize(256, opts);
  const cCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  cCanvas.width = hCanvas.width = size;
  cCanvas.height = hCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const hCtx = hCanvas.getContext('2d');
  if (!cCtx || !hCtx) return { colorMap: null, normalMap: null, roughnessMap: null };

  const rng = createSeededRng(7011);
  // Dark acoustic felt backing between slats
  cCtx.fillStyle = '#1b222c';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#242424';
  hCtx.fillRect(0, 0, size, size);

  const slatPitch = Math.max(12, Math.floor(size / 12));
  const slatW = Math.floor(slatPitch * 0.66);
  for (let x = 0; x < size; x += slatPitch) {
    const warm = Math.round((rng() - 0.5) * 14);
    cCtx.fillStyle = `rgb(${168 + warm}, ${134 + warm}, ${96 + warm})`;
    cCtx.fillRect(x, 0, slatW, size);
    // Subtle wood/brushed highlight strip
    cCtx.fillStyle = 'rgba(255, 240, 215, 0.14)';
    cCtx.fillRect(x + 2, 0, Math.max(2, slatW * 0.25), size);
    hCtx.fillStyle = '#dcdcdc';
    hCtx.fillRect(x, 0, slatW, size);
  }

  return {
    colorMap: finalizeColorTexture(new THREE.CanvasTexture(cCanvas), 2, 1, opts),
    normalMap: buildWrappedSobelNormalTexture(hCanvas, 2.4, 2, 1, opts),
    roughnessMap: null,
  };
}

