import * as THREE from 'three';
import {
  createSeededRng,
  finalizeColorTexture,
  finalizeDataTexture,
  MapTextureOptions,
  resolveCanvasSize,
} from './MapEnvironmentTextures';

export interface CyberiaTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  curtainWallMap: THREE.CanvasTexture;
  curtainWallBump: THREE.CanvasTexture;
  precastMap: THREE.CanvasTexture;
  precastBump: THREE.CanvasTexture;
  industrialMap: THREE.CanvasTexture;
  industrialBump: THREE.CanvasTexture;
  kawaraRoofMap: THREE.CanvasTexture;
  kawaraRoofBump: THREE.CanvasTexture;
  lobbyTileMap: THREE.CanvasTexture;
  canalWaterBump: THREE.CanvasTexture;
  allTextures: THREE.Texture[];
}

function makeCanvasPair(size: number): {
  colorCanvas: HTMLCanvasElement;
  colorCtx: CanvasRenderingContext2D;
  bumpCanvas: HTMLCanvasElement;
  bumpCtx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const colorCtx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d');

  if (!colorCtx || !bumpCtx) return null;
  return { colorCanvas, colorCtx, bumpCanvas, bumpCtx };
}

function createFallbackTexture(hex: number, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.DataTexture(
    new Uint8Array([(hex >> 16) & 255, (hex >> 8) & 255, hex & 255, 255]),
    1,
    1
  ) as unknown as THREE.CanvasTexture;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates the complete procedural PBR texture suite for NEO-CYBERIA 1999 Phase 1:
 * weathered Tokyo metropolitan asphalt, granite/concrete sidewalk pavers,
 * late-1990s corporate glass curtain walls, seismic precast concrete cladding,
 * heavy industrial ribbed steel, traditional dark Japanese kawara roof tiles,
 * refined lobby granite tiles, and urban canal ripple heightmaps.
 */
export function createCyberiaTexturePack(opts?: MapTextureOptions): CyberiaTexturePack {
  const sz = resolveCanvasSize(512, opts);
  const allTextures: THREE.Texture[] = [];

  // 1. Weathered Tokyo Metropolitan Asphalt (Roads & Crossroads)
  let asphaltMap: THREE.CanvasTexture;
  let asphaltBump: THREE.CanvasTexture;
  const asphaltPair = makeCanvasPair(sz);
  if (asphaltPair) {
    const { colorCanvas, colorCtx: ctx, bumpCanvas, bumpCtx: bctx } = asphaltPair;
    const rng = createSeededRng(199901);

    ctx.fillStyle = '#1b1f29';
    ctx.fillRect(0, 0, sz, sz);
    bctx.fillStyle = '#787878';
    bctx.fillRect(0, 0, sz, sz);

    // Subtle tire wear lanes along road axis
    const wearGrad = ctx.createLinearGradient(0, 0, sz, 0);
    wearGrad.addColorStop(0, 'rgba(12, 15, 22, 0.25)');
    wearGrad.addColorStop(0.24, 'rgba(42, 49, 64, 0.16)');
    wearGrad.addColorStop(0.5, 'rgba(14, 17, 25, 0.22)');
    wearGrad.addColorStop(0.76, 'rgba(42, 49, 64, 0.16)');
    wearGrad.addColorStop(1, 'rgba(12, 15, 22, 0.25)');
    ctx.fillStyle = wearGrad;
    ctx.fillRect(0, 0, sz, sz);

    // Aggregate mineral grit
    const gritCount = Math.floor(sz * sz * 0.032);
    for (let i = 0; i < gritCount; i++) {
      const gx = rng() * sz;
      const gy = rng() * sz;
      const gs = 1 + rng() * 2.1;
      const tone = Math.floor(24 + rng() * 34);
      ctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 9})`;
      ctx.fillRect(gx, gy, gs, gs);
      const bv = Math.floor(92 + rng() * 64);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(gx, gy, gs, gs);
    }

    // Subtle tar repair seams
    ctx.strokeStyle = 'rgba(10, 12, 18, 0.55)';
    bctx.strokeStyle = 'rgba(48, 48, 48, 0.7)';
    ctx.lineWidth = Math.max(1.5, sz / 220);
    bctx.lineWidth = ctx.lineWidth;
    for (let s = 0; s < 3; s++) {
      ctx.beginPath();
      bctx.beginPath();
      let sx = rng() * sz;
      let sy = rng() * sz;
      ctx.moveTo(sx, sy);
      bctx.moveTo(sx, sy);
      for (let k = 0; k < 5; k++) {
        sx += (rng() - 0.5) * (sz * 0.22);
        sy += rng() * (sz * 0.2);
        ctx.lineTo(sx, sy);
        bctx.lineTo(sx, sy);
      }
      ctx.stroke();
      bctx.stroke();
    }

    asphaltMap = finalizeColorTexture(new THREE.CanvasTexture(colorCanvas), 1, 1, opts);
    asphaltBump = finalizeDataTexture(new THREE.CanvasTexture(bumpCanvas), 1, 1, opts);
  } else {
    asphaltMap = createFallbackTexture(0x1b1f29, true);
    asphaltBump = createFallbackTexture(0x808080, false);
  }
  allTextures.push(asphaltMap, asphaltBump);

  // 2. Metropolitan Concrete Sidewalk & Plaza Stone Pavers
  let sidewalkMap: THREE.CanvasTexture;
  let sidewalkBump: THREE.CanvasTexture;
  const sidewalkPair = makeCanvasPair(sz);
  if (sidewalkPair) {
    const { colorCanvas, colorCtx: ctx, bumpCanvas, bumpCtx: bctx } = sidewalkPair;
    const rng = createSeededRng(199902);
    const cols = 4;
    const rows = 4;
    const cellW = sz / cols;
    const cellH = sz / rows;

    ctx.fillStyle = '#383e4d';
    ctx.fillRect(0, 0, sz, sz);
    bctx.fillStyle = '#989898';
    bctx.fillRect(0, 0, sz, sz);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const shade = Math.floor(54 + (rng() - 0.5) * 14);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 12})`;
        const px = c * cellW + 2;
        const py = r * cellH + 2;
        ctx.fillRect(px, py, cellW - 4, cellH - 4);

        // Inner bevel highlight
        ctx.strokeStyle = 'rgba(130, 145, 175, 0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, cellW - 8, cellH - 8);

        // Recessed mortar joints in bump
        bctx.fillStyle = '#2d2d2d';
        bctx.fillRect(c * cellW, r * cellH, cellW, 3);
        bctx.fillRect(c * cellW, r * cellH, 3, cellH);
      }
    }

    // Fine concrete speckle
    for (let i = 0; i < sz * 6; i++) {
      const x = rng() * sz;
      const y = rng() * sz;
      const v = Math.floor(42 + rng() * 38);
      ctx.fillStyle = `rgba(${v},${v + 3},${v + 10},0.35)`;
      ctx.fillRect(x, y, 2, 2);
    }

    sidewalkMap = finalizeColorTexture(new THREE.CanvasTexture(colorCanvas), 1, 1, opts);
    sidewalkBump = finalizeDataTexture(new THREE.CanvasTexture(bumpCanvas), 1, 1, opts);
  } else {
    sidewalkMap = createFallbackTexture(0x383e4d, true);
    sidewalkBump = createFallbackTexture(0x888888, false);
  }
  allTextures.push(sidewalkMap, sidewalkBump);

  // 3. Corporate Architectural Glass Curtain Wall (Tower 01 & High-Rises)
  let curtainWallMap: THREE.CanvasTexture;
  let curtainWallBump: THREE.CanvasTexture;
  const cwPair = makeCanvasPair(sz);
  if (cwPair) {
    const { colorCanvas, colorCtx: ctx, bumpCanvas, bumpCtx: bctx } = cwPair;
    const rng = createSeededRng(199903);
    const cols = 6;
    const rows = 4;
    const cw = sz / cols;
    const ch = sz / rows;

    // Brushed dark aluminum structural mullions
    ctx.fillStyle = '#262d3d';
    ctx.fillRect(0, 0, sz, sz);
    bctx.fillStyle = '#d6d6d6';
    bctx.fillRect(0, 0, sz, sz);

    const mullionW = Math.max(4, Math.round(sz * 0.015));
    const spandrelH = Math.max(10, Math.round(ch * 0.3));

    for (let r = 0; r < rows; r++) {
      const ry = r * ch;
      // Structural floor-slab spandrel band
      ctx.fillStyle = '#1e2433';
      ctx.fillRect(0, ry, sz, spandrelH);
      ctx.fillStyle = '#333d52';
      ctx.fillRect(0, ry + spandrelH - 3, sz, 3);
      bctx.fillStyle = '#b4b4b4';
      bctx.fillRect(0, ry, sz, spandrelH);

      for (let c = 0; c < cols; c++) {
        const cx = c * cw + mullionW;
        const winW = cw - mullionW * 2;
        const winY = ry + spandrelH + 3;
        const winH = ch - spandrelH - 6;

        // Recessed dark architectural glass with subtle varied interior blinds/office depth
        const litRoll = rng();
        const grad = ctx.createLinearGradient(cx, winY, cx, winY + winH);
        if (litRoll > 0.84) {
          // Soft warm office ceiling visible behind blinds
          grad.addColorStop(0, '#50647e');
          grad.addColorStop(0.35, '#2b3e56');
          grad.addColorStop(1, '#141e2e');
        } else if (litRoll > 0.68) {
          // Subtle cool CRT / workstation office tint
          grad.addColorStop(0, '#2e4e68');
          grad.addColorStop(0.5, '#1a2f44');
          grad.addColorStop(1, '#101b2a');
        } else {
          // Deep reflective dark blue-slate twilight glazing
          grad.addColorStop(0, '#1c2b40');
          grad.addColorStop(0.5, '#121b2c');
          grad.addColorStop(1, '#0c1220');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(cx, winY, winW, winH);

        // Subtle horizontal Venetian blind ribs inside selected offices
        if (litRoll > 0.52) {
          ctx.fillStyle = 'rgba(10, 14, 24, 0.34)';
          const blindDepth = winH * (0.25 + rng() * 0.45);
          for (let by = winY + 3; by < winY + blindDepth; by += 5) {
            ctx.fillRect(cx + 1, by, winW - 2, 2);
          }
        }

        // Recessed glass pane depth in bump map
        bctx.fillStyle = '#303030';
        bctx.fillRect(cx, winY, winW, winH);
      }
    }

    curtainWallMap = finalizeColorTexture(new THREE.CanvasTexture(colorCanvas), 1, 1, opts);
    curtainWallBump = finalizeDataTexture(new THREE.CanvasTexture(bumpCanvas), 1, 1, opts);
  } else {
    curtainWallMap = createFallbackTexture(0x1b2738, true);
    curtainWallBump = createFallbackTexture(0x707070, false);
  }
  allTextures.push(curtainWallMap, curtainWallBump);

  // 4. Late-1990s Brutalist Precast Concrete Cladding (Commercial, Transit & Residential Walls)
  let precastMap: THREE.CanvasTexture;
  let precastBump: THREE.CanvasTexture;
  const precastPair = makeCanvasPair(sz);
  if (precastPair) {
    const { colorCanvas, colorCtx: ctx, bumpCanvas, bumpCtx: bctx } = precastPair;
    const rng = createSeededRng(199904);

    ctx.fillStyle = '#3b4152';
    ctx.fillRect(0, 0, sz, sz);
    bctx.fillStyle = '#929292';
    bctx.fillRect(0, 0, sz, sz);

    const panelsX = 2;
    const panelsY = 4;
    const pw = sz / panelsX;
    const ph = sz / panelsY;

    for (let r = 0; r < panelsY; r++) {
      for (let c = 0; c < panelsX; c++) {
        const px = c * pw;
        const py = r * ph;
        const tone = Math.floor(58 + (rng() - 0.5) * 10);
        ctx.fillStyle = `rgb(${tone}, ${tone + 5}, ${tone + 15})`;
        ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);

        // Subtle weathering drip under horizontal panel seam
        const drip = ctx.createLinearGradient(0, py + 2, 0, py + 24);
        drip.addColorStop(0, 'rgba(18, 22, 32, 0.36)');
        drip.addColorStop(1, 'rgba(18, 22, 32, 0)');
        ctx.fillStyle = drip;
        ctx.fillRect(px + 2, py + 2, pw - 4, 22);

        // Architectural formwork tie-bolt dimples (iconic Tadao Ando / Tokyo precast concrete!)
        for (const tx of [0.18, 0.5, 0.82]) {
          for (const ty of [0.32, 0.72]) {
            const bx = px + pw * tx;
            const by = py + ph * ty;
            ctx.fillStyle = 'rgba(20, 24, 34, 0.65)';
            ctx.beginPath();
            ctx.arc(bx, by, Math.max(2, sz * 0.006), 0, Math.PI * 2);
            ctx.fill();
            bctx.fillStyle = '#383838';
            bctx.beginPath();
            bctx.arc(bx, by, Math.max(2, sz * 0.006), 0, Math.PI * 2);
            bctx.fill();
          }
        }

        // Deep architectural joint grooves
        bctx.fillStyle = '#252525';
        bctx.fillRect(px, py, pw, 4);
        bctx.fillRect(px, py, 4, ph);
      }
    }

    precastMap = finalizeColorTexture(new THREE.CanvasTexture(colorCanvas), 1, 1, opts);
    precastBump = finalizeDataTexture(new THREE.CanvasTexture(bumpCanvas), 1, 1, opts);
  } else {
    precastMap = createFallbackTexture(0x3b4152, true);
    precastBump = createFallbackTexture(0x888888, false);
  }
  allTextures.push(precastMap, precastBump);

  // 5. Heavy Industrial Corrugated & Riveted Bulkhead Cladding (District 8 Industrial Yard)
  let industrialMap: THREE.CanvasTexture;
  let industrialBump: THREE.CanvasTexture;
  const indPair = makeCanvasPair(sz);
  if (indPair) {
    const { colorCanvas, colorCtx: ctx, bumpCanvas, bumpCtx: bctx } = indPair;
    ctx.fillStyle = '#2a323e';
    ctx.fillRect(0, 0, sz, sz);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, sz, sz);

    const ribCount = 16;
    const ribW = sz / ribCount;
    for (let i = 0; i < ribCount; i++) {
      const rx = i * ribW;
      const g = ctx.createLinearGradient(rx, 0, rx + ribW, 0);
      g.addColorStop(0, '#1e2530');
      g.addColorStop(0.35, '#3b4656');
      g.addColorStop(0.65, '#333d4c');
      g.addColorStop(1, '#1a202a');
      ctx.fillStyle = g;
      ctx.fillRect(rx, 0, ribW, sz);

      const bg = bctx.createLinearGradient(rx, 0, rx + ribW, 0);
      bg.addColorStop(0, '#444444');
      bg.addColorStop(0.45, '#cccccc');
      bg.addColorStop(1, '#3a3a3a');
      bctx.fillStyle = bg;
      bctx.fillRect(rx, 0, ribW, sz);
    }

    // Horizontal structural seam & lower hazard dado band
    ctx.fillStyle = '#181e28';
    ctx.fillRect(0, sz * 0.5 - 3, sz, 6);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(0, sz * 0.88, sz, sz * 0.045);

    industrialMap = finalizeColorTexture(new THREE.CanvasTexture(colorCanvas), 1, 1, opts);
    industrialBump = finalizeDataTexture(new THREE.CanvasTexture(bumpCanvas), 1, 1, opts);
  } else {
    industrialMap = createFallbackTexture(0x2a323e, true);
    industrialBump = createFallbackTexture(0x808080, false);
  }
  allTextures.push(industrialMap, industrialBump);

  // 6. Traditional Japanese Dark Kawara Ceramic Roof Tiles (District 5 Residential & Ramen Eaves)
  let kawaraRoofMap: THREE.CanvasTexture;
  let kawaraRoofBump: THREE.CanvasTexture;
  const roofPair = makeCanvasPair(sz);
  if (roofPair) {
    const { colorCanvas, colorCtx: ctx, bumpCanvas, bumpCtx: bctx } = roofPair;
    ctx.fillStyle = '#1f2634';
    ctx.fillRect(0, 0, sz, sz);
    bctx.fillStyle = '#606060';
    bctx.fillRect(0, 0, sz, sz);

    const cols = 12;
    const rows = 8;
    const tw = sz / cols;
    const th = sz / rows;

    for (let r = 0; r < rows; r++) {
      const ry = r * th;
      for (let c = 0; c < cols; c++) {
        const cx = c * tw;
        const tileGrad = ctx.createLinearGradient(cx, ry, cx + tw, ry);
        tileGrad.addColorStop(0, '#161b26');
        tileGrad.addColorStop(0.38, '#303b4f');
        tileGrad.addColorStop(0.7, '#222b3b');
        tileGrad.addColorStop(1, '#121620');
        ctx.fillStyle = tileGrad;
        ctx.fillRect(cx, ry, tw, th - 2);

        // Shadow lip under overlapping tile row
        ctx.fillStyle = '#0d1018';
        ctx.fillRect(cx, ry + th - 4, tw, 4);

        const bumpGrad = bctx.createLinearGradient(cx, ry, cx + tw, ry);
        bumpGrad.addColorStop(0, '#363636');
        bumpGrad.addColorStop(0.42, '#d8d8d8');
        bumpGrad.addColorStop(1, '#2c2c2c');
        bctx.fillStyle = bumpGrad;
        bctx.fillRect(cx, ry, tw, th - 3);
        bctx.fillStyle = '#1a1a1a';
        bctx.fillRect(cx, ry + th - 3, tw, 3);
      }
    }

    kawaraRoofMap = finalizeColorTexture(new THREE.CanvasTexture(colorCanvas), 1, 1, opts);
    kawaraRoofBump = finalizeDataTexture(new THREE.CanvasTexture(bumpCanvas), 1, 1, opts);
  } else {
    kawaraRoofMap = createFallbackTexture(0x232c3d, true);
    kawaraRoofBump = createFallbackTexture(0x808080, false);
  }
  allTextures.push(kawaraRoofMap, kawaraRoofBump);

  // 7. Corporate Granite Lobby Tile (Tower 01, Data Bank, Station Concourse)
  let lobbyTileMap: THREE.CanvasTexture;
  const lobbyPair = makeCanvasPair(resolveCanvasSize(256, opts));
  if (lobbyPair) {
    const { colorCanvas, colorCtx: ctx } = lobbyPair;
    const lsz = colorCanvas.width;
    const rng = createSeededRng(199907);
    const grid = 4;
    const step = lsz / grid;
    ctx.fillStyle = '#242938';
    ctx.fillRect(0, 0, lsz, lsz);
    for (let r = 0; r < grid; r++) {
      for (let c = 0; c < grid; c++) {
        const even = (r + c) % 2 === 0;
        const base = even ? 40 : 48;
        const jitter = Math.floor((rng() - 0.5) * 6);
        ctx.fillStyle = `rgb(${base + jitter}, ${base + 5 + jitter}, ${base + 15 + jitter})`;
        ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
      }
    }
    lobbyTileMap = finalizeColorTexture(new THREE.CanvasTexture(colorCanvas), 1, 1, opts);
  } else {
    lobbyTileMap = createFallbackTexture(0x2a3142, true);
  }
  allTextures.push(lobbyTileMap);

  // 8. Urban Canal Water Ripple Bump
  let canalWaterBump: THREE.CanvasTexture;
  const waterPair = makeCanvasPair(resolveCanvasSize(256, opts));
  if (waterPair) {
    const { bumpCanvas, bumpCtx: bctx } = waterPair;
    const wsz = bumpCanvas.width;
    const rng = createSeededRng(199908);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, wsz, wsz);
    for (let i = 0; i < 160; i++) {
      const y = rng() * wsz;
      const x = rng() * wsz;
      const len = 14 + rng() * 34;
      const v = Math.floor(96 + rng() * 68);
      bctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
      bctx.fillRect(x, y, len, 2.2);
    }
    canalWaterBump = finalizeDataTexture(new THREE.CanvasTexture(bumpCanvas), 18, 2, opts);
  } else {
    canalWaterBump = createFallbackTexture(0x808080, false);
  }
  allTextures.push(canalWaterBump);

  return {
    asphaltMap,
    asphaltBump,
    sidewalkMap,
    sidewalkBump,
    curtainWallMap,
    curtainWallBump,
    precastMap,
    precastBump,
    industrialMap,
    industrialBump,
    kawaraRoofMap,
    kawaraRoofBump,
    lobbyTileMap,
    canalWaterBump,
    allTextures,
  };
}

/**
 * Deep late-1990s Tokyo metropolitan night sky dome with subtle horizon urban sky-glow,
 * twilight indigo zenith, and distant cloud deck layers (leaves Phase 2 cinematic lighting headroom).
 */
export function createCyberiaSkyDome(
  disposables: Array<{ dispose: () => void }>,
  opts?: MapTextureOptions
): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(1020, 28, 18);
  let skyTex: THREE.CanvasTexture | null = null;

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = resolveCanvasSize(512, opts);
    canvas.height = resolveCanvasSize(256, opts);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const w = canvas.width;
      const h = canvas.height;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0.0, '#050412');
      grad.addColorStop(0.28, '#0b0924');
      grad.addColorStop(0.44, '#16133a');
      grad.addColorStop(0.51, '#261e52');
      grad.addColorStop(0.56, '#1a153a');
      grad.addColorStop(1.0, '#09071a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle urban sky-glow bands along the metropolitan horizon
      const rng = createSeededRng(199999);
      for (let i = 0; i < 14; i++) {
        const cx = rng() * w;
        const cy = h * (0.48 + (rng() - 0.5) * 0.04);
        const rx = w * (0.06 + rng() * 0.12);
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
        const hue = i % 3 === 0 ? '56, 189, 248' : i % 3 === 1 ? '168, 85, 247' : '244, 114, 182';
        glow.addColorStop(0, `rgba(${hue}, 0.16)`);
        glow.addColorStop(1, `rgba(${hue}, 0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(cx - rx, cy - rx * 0.4, rx * 2, rx * 0.8);
      }

      // Faint upper-atmosphere cloud streaks
      ctx.fillStyle = 'rgba(130, 145, 210, 0.045)';
      for (let i = 0; i < 24; i++) {
        const cx = rng() * w;
        const cy = h * (0.18 + rng() * 0.25);
        ctx.fillRect(cx, cy, 40 + rng() * 90, 2 + rng() * 4);
      }

      // Crisp pinprick night stars near zenith
      for (let i = 0; i < 90; i++) {
        const sx = rng() * w;
        const sy = rng() * h * 0.34;
        const alpha = 0.25 + rng() * 0.55;
        ctx.fillStyle = `rgba(220, 232, 255, ${alpha.toFixed(2)})`;
        ctx.fillRect(sx, sy, 1.4, 1.4);
      }

      skyTex = new THREE.CanvasTexture(canvas);
      skyTex.colorSpace = THREE.SRGBColorSpace;
      skyTex.needsUpdate = true;
      disposables.push(skyTex);
    }
  }

  const skyMat = new THREE.MeshBasicMaterial({
    ...(skyTex ? { map: skyTex } : {}),
    color: skyTex ? 0xffffff : 0x0b0620,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.name = 'cyberia_sky_dome';
  mesh.renderOrder = -10;
  disposables.push(skyGeo, skyMat);
  return mesh;
}
