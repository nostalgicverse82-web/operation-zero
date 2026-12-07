import * as THREE from 'three';
import {
  VANGUARD_BONE_WORLD_REST,
  VANGUARD_MOCAP_CLIPS,
  VANGUARD_SKINNED_B64,
} from './vanguardSkinnedBuffer';
import {
  paintOperatorNormalOnlySwatchTile,
  paintOperatorPbrSwatchTile,
  PbrSwatchTileSpec,
} from './operatorPbrSurfaceLab';

export { VANGUARD_BONE_WORLD_REST, VANGUARD_MOCAP_CLIPS };

interface DecodedVanguardGeometries {
  bodyGeo: THREE.BufferGeometry;
  bodyWithoutHelmetGeo: THREE.BufferGeometry;
  helmetGeo: THREE.BufferGeometry;
  visorGeo: THREE.BufferGeometry;
}

let cachedGeometries: DecodedVanguardGeometries | null = null;

function partitionSkinnedGeoByHeadY(
  srcGeo: THREE.BufferGeometry,
  yThreshold = 1.545
): { bodyWithoutHelmetGeo: THREE.BufferGeometry; helmetGeo: THREE.BufferGeometry } {
  const srcPos = srcGeo.getAttribute('position') as THREE.BufferAttribute;
  const srcNrm = srcGeo.getAttribute('normal') as THREE.BufferAttribute;
  const srcUv = srcGeo.getAttribute('uv') as THREE.BufferAttribute;
  const srcSi = srcGeo.getAttribute('skinIndex') as THREE.BufferAttribute;
  const srcSw = srcGeo.getAttribute('skinWeight') as THREE.BufferAttribute;
  const srcIdx = srcGeo.index!;

  const isHeadVert = new Uint8Array(srcPos.count);
  for (let i = 0; i < srcPos.count; i++) {
    const y = srcPos.getY(i);
    const b0 = srcSi.getX(i);
    const w0 = srcSw.getX(i);
    if (y > yThreshold && (b0 === 1 || (b0 === 48 && y > yThreshold + 0.03 && w0 > 0.35))) {
      isHeadVert[i] = 1;
    }
  }

  const buildSubset = (wantHelmet: boolean): THREE.BufferGeometry => {
    const remap = new Int32Array(srcPos.count).fill(-1);
    const keptVerts: number[] = [];
    const keptIdx: number[] = [];
    for (let t = 0; t < srcIdx.count; t += 3) {
      const a = srcIdx.getX(t);
      const b = srcIdx.getX(t + 1);
      const c = srcIdx.getX(t + 2);
      const triIsHelmet = isHeadVert[a] === 1 || isHeadVert[b] === 1 || isHeadVert[c] === 1;
      if (triIsHelmet !== wantHelmet) continue;
      for (const v of [a, b, c]) {
        if (remap[v] === -1) {
          remap[v] = keptVerts.length;
          keptVerts.push(v);
        }
        keptIdx.push(remap[v]);
      }
    }
    const n = keptVerts.length;
    const pos = new Float32Array(n * 3);
    const nrm = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const v = keptVerts[i];
      pos[i * 3] = srcPos.getX(v);
      pos[i * 3 + 1] = srcPos.getY(v);
      pos[i * 3 + 2] = srcPos.getZ(v);
      nrm[i * 3] = srcNrm.getX(v);
      nrm[i * 3 + 1] = srcNrm.getY(v);
      nrm[i * 3 + 2] = srcNrm.getZ(v);
      uv[i * 2] = srcUv.getX(v);
      uv[i * 2 + 1] = srcUv.getY(v);
      si[i * 4] = srcSi.getX(v);
      si[i * 4 + 1] = srcSi.getY(v);
      si[i * 4 + 2] = srcSi.getZ(v);
      si[i * 4 + 3] = srcSi.getW(v);
      sw[i * 4] = srcSw.getX(v);
      sw[i * 4 + 1] = srcSw.getY(v);
      sw[i * 4 + 2] = srcSw.getZ(v);
      sw[i * 4 + 3] = srcSw.getW(v);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(keptIdx), 1));
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  };

  return {
    bodyWithoutHelmetGeo: buildSubset(false),
    helmetGeo: buildSubset(true),
  };
}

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

function unpackSkinnedPrimitive(
  bytes: Uint8Array,
  byteOffset: number,
  translateOffset?: [number, number, number]
): { geo: THREE.BufferGeometry; nextOffset: number } {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let ptr = byteOffset;

  const vCount = dv.getUint32(ptr, true);
  const iCount = dv.getUint32(ptr + 4, true);
  ptr += 8;

  const positions = new Float32Array(vCount * 3);
  const tx = translateOffset ? translateOffset[0] : 0;
  const ty = translateOffset ? translateOffset[1] : 0;
  const tz = translateOffset ? translateOffset[2] : 0;
  for (let i = 0; i < vCount * 3; i += 3) {
    positions[i] = dv.getInt16(ptr, true) * 0.0001 + tx;
    positions[i + 1] = dv.getInt16(ptr + 2, true) * 0.0001 + ty;
    positions[i + 2] = dv.getInt16(ptr + 4, true) * 0.0001 + tz;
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
    skinIndices[i] = dv.getUint8(ptr);
    ptr += 1;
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

  const rem = (ptr - byteOffset) % 4;
  if (rem !== 0) {
    ptr += 4 - rem;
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

  return { geo, nextOffset: ptr };
}

export function getVanguardSkinnedGeometries(): DecodedVanguardGeometries {
  if (cachedGeometries) return cachedGeometries;
  const bytes = decodeBase64ToUint8Array(VANGUARD_SKINNED_B64);
  const first = unpackSkinnedPrimitive(bytes, 0);
  // Translate visorGeo into headGroup local space so it mounts directly on headGroup
  const headRest = VANGUARD_BONE_WORLD_REST.headGroup;
  const second = unpackSkinnedPrimitive(bytes, first.nextOffset, [
    -headRest[0],
    -headRest[1],
    -headRest[2],
  ]);
  const split = partitionSkinnedGeoByHeadY(first.geo, 1.545);
  cachedGeometries = {
    bodyGeo: first.geo,
    bodyWithoutHelmetGeo: split.bodyWithoutHelmetGeo,
    helmetGeo: split.helmetGeo,
    visorGeo: second.geo,
  };
  return cachedGeometries;
}

// ============================================================================
// CUSTOM OPERATION ZERO VANGUARD MK-IX AEGIS 1024x1024 PBR TEXTURE SUITE
// Distinct physical material separation:
// 1. Matte Obsidian-Charcoal Ripstop Combat Fabric (#151820, roughness=0.88, metalness=0.03)
//    with micro-ripstop crosshatch weave & double-stitched seam lines
// 2. Bead-Blasted Charcoal-Slate Ballistic Composite Armor (#242b38, roughness=0.58, metalness=0.16)
//    with realistic ceramic-composite protective finish and subtle worn metallic bevel edges
// 3. Machined Anodized Gunmetal Buckles, Rails & Respirator Hardware (#3c4759, roughness=0.27, metalness=0.84)
// 4. Anodized Brushed Sovereign Gold (#f2b632, roughness=0.22, metalness=0.92) trim & chest △ emblem
// 5. Smoked Gold-Iridium Dichroic Ballistic Visor Lens
// ============================================================================

interface VanguardPbrTextures {
  albedoMap: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  metalnessMap: THREE.Texture;
}

let cachedPbrTextures: VanguardPbrTextures | null = null;

function createFallbackDataTexture(
  r: number,
  g: number,
  b: number,
  colorSpace: THREE.ColorSpace
): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.flipY = false;
  tex.colorSpace = colorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getVanguardPbrTextures(): VanguardPbrTextures {
  if (cachedPbrTextures) return cachedPbrTextures;

  // Fallback 1x1 textures for headless Node unit tests (immediately replaced in browser)
  const fallbackAlbedo = createFallbackDataTexture(34, 40, 52, THREE.SRGBColorSpace);
  const fallbackNormal = createFallbackDataTexture(128, 128, 255, THREE.NoColorSpace);
  const fallbackRough = createFallbackDataTexture(152, 152, 152, THREE.NoColorSpace);
  const fallbackMetal = createFallbackDataTexture(38, 38, 38, THREE.NoColorSpace);

  cachedPbrTextures = {
    albedoMap: fallbackAlbedo,
    normalMap: fallbackNormal,
    roughnessMap: fallbackRough,
    metalnessMap: fallbackMetal,
  };

  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    const size = 1024;
    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = size;
    albedoCanvas.height = size;
    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const metalCanvas = document.createElement('canvas');
    metalCanvas.width = size;
    metalCanvas.height = size;
    const normalCanvas = document.createElement('canvas');
    normalCanvas.width = size;
    normalCanvas.height = size;

    const aCtx = albedoCanvas.getContext('2d')!;
    aCtx.fillStyle = '#222834';
    aCtx.fillRect(0, 0, size, size);

    const rCtx = roughCanvas.getContext('2d')!;
    rCtx.fillStyle = '#989898';
    rCtx.fillRect(0, 0, size, size);

    const mCtx = metalCanvas.getContext('2d')!;
    mCtx.fillStyle = '#262626';
    mCtx.fillRect(0, 0, size, size);

    const nCtx = normalCanvas.getContext('2d')!;
    nCtx.fillStyle = 'rgb(128, 128, 255)';
    nCtx.fillRect(0, 0, size, size);

    const vanguardSwatches: PbrSwatchTileSpec[] = [
      // Swatch 1: Deep Matte Obsidian-Black Ballistic Carbon Composite
      {
        uMin: 0.90,
        uMax: 0.928,
        vMin: 0.40,
        vMax: 0.45,
        albedoHex: '#151a24',
        baseRoughnessByte: 132,
        baseMetalnessByte: 58,
        style: 'midnight_carbon',
        accentHex: '#2b364a',
        seed: 71,
        normalStrength: 2.3,
      },
      // Swatch 2: Anodized Machined Dark Gunmetal Hardware
      {
        uMin: 0.928,
        uMax: 0.952,
        vMin: 0.40,
        vMax: 0.45,
        albedoHex: '#313b4c',
        baseRoughnessByte: 66,
        baseMetalnessByte: 222,
        style: 'brushed_steel',
        accentHex: '#5c6e8c',
        seed: 73,
        normalStrength: 2.2,
      },
      // Swatch 3: Rich Sovereign Gold / Tactical Amber-Yellow
      {
        uMin: 0.952,
        uMax: 0.976,
        vMin: 0.40,
        vMax: 0.45,
        albedoHex: '#f5b427',
        baseRoughnessByte: 48,
        baseMetalnessByte: 242,
        style: 'sovereign_gold',
        accentHex: '#ffe07a',
        seed: 79,
        normalStrength: 2.2,
      },
      // Swatch 4: Matte Obsidian Tactical Cordura / Cape / Scarf
      {
        uMin: 0.976,
        uMax: 1.0,
        vMin: 0.40,
        vMax: 0.45,
        albedoHex: '#0f1219',
        baseRoughnessByte: 230,
        baseMetalnessByte: 8,
        style: 'ripstop_fabric',
        accentHex: '#1b202e',
        seed: 83,
        normalStrength: 2.0,
      },
    ];

    const paintVanguardSwatchNormals = () => {
      for (const sw of vanguardSwatches) {
        paintOperatorNormalOnlySwatchTile(nCtx, size, sw);
      }
    };
    paintVanguardSwatchNormals();

    const albedoTex = new THREE.CanvasTexture(albedoCanvas);
    albedoTex.flipY = false;
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    albedoTex.anisotropy = 8;

    const roughTex = new THREE.CanvasTexture(roughCanvas);
    roughTex.flipY = false;
    roughTex.colorSpace = THREE.NoColorSpace;
    roughTex.anisotropy = 4;

    const metalTex = new THREE.CanvasTexture(metalCanvas);
    metalTex.flipY = false;
    metalTex.colorSpace = THREE.NoColorSpace;
    metalTex.anisotropy = 4;

    const normalTex = new THREE.CanvasTexture(normalCanvas);
    normalTex.flipY = false;
    normalTex.colorSpace = THREE.NoColorSpace;
    normalTex.anisotropy = 8;

    cachedPbrTextures.albedoMap = albedoTex;
    cachedPbrTextures.roughnessMap = roughTex;
    cachedPbrTextures.metalnessMap = metalTex;
    cachedPbrTextures.normalMap = normalTex;

    const nrmImg = new Image();
    nrmImg.crossOrigin = 'anonymous';
    nrmImg.onload = () => {
      nCtx.drawImage(nrmImg, 0, 0, size, size);
      paintVanguardSwatchNormals();
      normalTex.needsUpdate = true;
    };
    nrmImg.src = '/models/vanguard_normal.jpg';

    const rawImg = new Image();
    rawImg.crossOrigin = 'anonymous';
    rawImg.onload = () => {
      aCtx.drawImage(rawImg, 0, 0, size, size);
      const srcImgData = aCtx.getImageData(0, 0, size, size);
      const src = srcImgData.data;

      const outAlbedo = aCtx.createImageData(size, size);
      const outRough = rCtx.createImageData(size, size);
      const outMetal = mCtx.createImageData(size, size);

      const dstA = outAlbedo.data;
      const dstR = outRough.data;
      const dstM = outMetal.data;

      for (let y = 0; y < size; y++) {
        const v = y / size;
        // Fine 3px ripstop weave & micro-grain modulation
        const weaveY = y % 3 === 0 ? 0.94 : 1.03;
        for (let x = 0; x < size; x++) {
          const u = x / size;
          const idx = (y * size + x) * 4;
          const r = src[idx];
          const g = src[idx + 1];
          const b = src[idx + 2];

          const weave = x % 3 === 0 ? weaveY * 0.95 : weaveY;
          const microGrain = (((x * 73 + y * 151) & 15) - 7.5) * 0.35;

          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const isVisorIsland = u >= 0.015 && u <= 0.175 && v >= 0.145 && v <= 0.285;
          // Crimson accent stripes in Soldier.glb have R >> G and G ≈ B
          const isRedStripe =
            !isVisorIsland && r - g >= 52 && r > g * 1.48 && Math.abs(g - b) <= 22 && r >= 82;
          // Tan ballistic armor plates have warm luminance (R > B + 16 and R > 58)
          const isTanArmor = !isVisorIsland && !isRedStripe && r - b > 16 && r > 58;
          // Sculpted ZBrush armor zones that are solid Sovereign Gold on VANGUARD MK-IX AEGIS (Panel 1 reference):
          // - Upper shoulder pauldron crest (u: 0.670..0.778, v: 0.072..0.135)
          // - Knee-pad upper & lower chevron rim bands (u: 0.515..0.680, v: 0.710..0.758 or v: 0.880..0.925)
          // - Tactical glove knuckle ridge (u: 0.675..0.815, v: 0.895..0.935)
          // - Vertical tactical strap trim (u: 0.002..0.052, v: 0.680..0.995)
          const isGoldArmorZone =
            isTanArmor &&
            ((u >= 0.670 && u <= 0.778 && v >= 0.072 && v <= 0.135) ||
              (u >= 0.515 && u <= 0.680 && ((v >= 0.710 && v <= 0.758) || (v >= 0.880 && v <= 0.925))) ||
              (u >= 0.675 && u <= 0.815 && v >= 0.895 && v <= 0.935) ||
              (u >= 0.002 && u <= 0.052 && v >= 0.680 && v <= 0.995));
          // True machined steel/gunmetal hardware (respirator, collar bolts, knee hinges) has high cool luminance (lum > 72 and B >= R + 6)
          const isTrueMetalHardware =
            !isVisorIsland && !isRedStripe && !isTanArmor && lum > 72 && b >= r + 6;
          // Olive/charcoal ripstop uniform fabric (trousers, sleeves, under-vest)
          const isFabricCloth =
            !isVisorIsland && !isRedStripe && !isTanArmor && !isTrueMetalHardware && lum > 22;

          let nr = r;
          let ng = g;
          let nb = b;
          let rough = 210;
          let metal = 14;

          if (isVisorIsland) {
            // Glowing Amber-Gold Optical Ballistic Visor Lens (matches Panel 1 Vanguard reference)
            const visorV = Math.max(0, Math.min(1, (0.27 - v) / 0.11));
            const visorU = Math.max(0, 1 - Math.abs((u - 0.094) / 0.07));
            const hexGrid = ((x + (y % 4) * 2) % 4 === 0 || y % 4 === 0) ? 0.90 : 1.06;
            const crackBoost = Math.max(0, (lum - 36) / 140);
            nr = Math.min(255, Math.round((85 + visorV * 155 + visorU * 28 + crackBoost * 40) * hexGrid));
            ng = Math.min(255, Math.round((48 + visorV * 118 + visorU * 20 + crackBoost * 35) * hexGrid));
            nb = Math.min(255, Math.round((8 + visorV * 24 + crackBoost * 18) * hexGrid));
            rough = Math.max(12, Math.round(22 - crackBoost * 8)); // 0.08 mirror-smooth optical lens
            metal = 232; // 0.91 gold-iridium optical coating
          } else if (isRedStripe || isGoldArmorZone) {
            // Rich Sovereign Gold / Tactical Amber-Yellow (#f5b427)
            const shade = Math.max(0.68, Math.min(1.22, lum / 155));
            nr = Math.min(255, Math.round(245 * shade));
            ng = Math.min(255, Math.round(180 * shade));
            nb = Math.min(255, Math.round(39 * shade));
            rough = 52; // 0.20 brushed metallic gold
            metal = 240; // 0.94 metalness
          } else if (isTanArmor) {
            // Deep Matte Obsidian-Black Ballistic Composite Armor (#141822)
            // with crisp Sovereign Gold sculpted bevel/border rims (#f5b427) matching Panel 1 reference
            if (lum >= 124) {
              const normShade = 0.80 + ((lum - 124) / 105) * 0.24;
              nr = Math.min(255, Math.max(10, Math.round(20 * normShade + microGrain)));
              ng = Math.min(255, Math.max(12, Math.round(24 * normShade + microGrain)));
              nb = Math.min(255, Math.max(16, Math.round(34 * normShade + microGrain)));
              rough = 142; // 0.56 satin-matte obsidian ballistic composite
              metal = 46;  // 0.18 composite sheen
            } else if (lum >= 104 && lum < 124) {
              // Crisp Sovereign Gold sculpted bevel border around ZBrush armor plates
              const edgeShade = 0.72 + Math.sin(((lum - 104) / 20) * Math.PI) * 0.34;
              nr = Math.min(255, Math.round(245 * edgeShade));
              ng = Math.min(255, Math.round(178 * edgeShade));
              nb = Math.min(255, Math.round(38 * edgeShade));
              rough = 58;  // 0.23 brushed metallic gold bevel
              metal = 235; // 0.92 metallic gold edge
            } else {
              // Deep seam / panel recess / strap shadow -> Obsidian Carbon Recess (#0c0f15)
              const darkScale = Math.max(0.42, lum / 104);
              nr = Math.round(13 * darkScale);
              ng = Math.round(16 * darkScale);
              nb = Math.round(22 * darkScale);
              rough = 192; // 0.75 matte recess
              metal = 16;  // 0.06 dielectric recess
            }
          } else if (isTrueMetalHardware) {
            // Machined Dark Gunmetal Hardware (Respirator, Collar Yoke, Buckles, Hinge Bolts)
            const mShade = Math.max(0.58, Math.min(1.22, lum / 86));
            nr = Math.min(255, Math.round(44 * mShade));
            ng = Math.min(255, Math.round(52 * mShade));
            nb = Math.min(255, Math.round(66 * mShade));
            rough = 68;  // 0.27 machined metal
            metal = 214; // 0.84 metallic reflection
          } else if (isFabricCloth) {
            // Deep Obsidian Ripstop NyCo Combat Fabric (Trousers, Sleeves, Under-Vest)
            const cShade = Math.max(0.46, Math.min(1.32, (lum / 52) * weave));
            nr = Math.min(255, Math.round(16 * cShade));
            ng = Math.min(255, Math.round(19 * cShade));
            nb = Math.min(255, Math.round(26 * cShade));
            rough = x % 3 === 0 || y % 3 === 0 ? 234 : 222; // 0.87..0.92 matte fabric weave
            metal = 8; // 0.03 pure dielectric cloth
          } else {
            // Deep Obsidian Tactical Leather Boots, Straps, Pouches & Glove Palms
            const dShade = Math.max(0.4, Math.min(1.28, (lum / 36) * weave));
            nr = Math.min(255, Math.round(14 * dShade));
            ng = Math.min(255, Math.round(17 * dShade));
            nb = Math.min(255, Math.round(23 * dShade));
            rough = 186; // 0.73 tactical leather / Cordura
            metal = 14;  // 0.05 dielectric leather
          }

          dstA[idx] = nr;
          dstA[idx + 1] = ng;
          dstA[idx + 2] = nb;
          dstA[idx + 3] = 255;

          dstR[idx] = rough;
          dstR[idx + 1] = rough;
          dstR[idx + 2] = rough;
          dstR[idx + 3] = 255;

          dstM[idx] = metal;
          dstM[idx + 1] = metal;
          dstM[idx + 2] = metal;
          dstM[idx + 3] = 255;
        }
      }

      aCtx.putImageData(outAlbedo, 0, 0);
      rCtx.putImageData(outRough, 0, 0);
      mCtx.putImageData(outMetal, 0, 0);

      // Paint the 4 dedicated multi-channel PBR Material Swatches in u=[0.90..1.00], v=[0.40..0.45]
      // with genuine carbon-twill, brushed metal, Sovereign Gold grain, and ripstop weave micro-relief
      for (const sw of vanguardSwatches) {
        paintOperatorPbrSwatchTile(aCtx, rCtx, mCtx, null, size, sw);
      }

      // Paint crisp Operation Zero Sovereign Gold Triangle Insignia (△) on Front Chest Plate UV island
      const cx = 556;
      const cy = 242;
      const drawTriangle = (
        ctx: CanvasRenderingContext2D,
        radius: number,
        fill: string,
        stroke?: string,
        lineWidth = 2
      ) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - radius);
        ctx.lineTo(cx - radius * 0.9, cy + radius * 0.72);
        ctx.lineTo(cx + radius * 0.9, cy + radius * 0.72);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lineWidth;
          ctx.stroke();
        }
      };

      drawTriangle(aCtx, 24, '#f5b427', '#10141d', 2.5);
      drawTriangle(aCtx, 14, '#141923', '#e89c1e', 1.8);
      drawTriangle(aCtx, 6.5, '#ffb82e');
      drawTriangle(rCtx, 24, '#303030');
      drawTriangle(mCtx, 24, '#f0f0f0');

      albedoTex.needsUpdate = true;
      roughTex.needsUpdate = true;
      metalTex.needsUpdate = true;
    };
    rawImg.src = '/models/vanguard_diffuse_raw.jpg';
  }

  return cachedPbrTextures;
}

export function createVanguardSkinnedMaterials(): {
  bodyMat: THREE.MeshStandardMaterial;
  visorMat: THREE.MeshPhysicalMaterial;
} {
  const maps = getVanguardPbrTextures();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: maps.albedoMap,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(1.48, 1.48),
    roughnessMap: maps.roughnessMap,
    metalnessMap: maps.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
    sheen: 0.18,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x3a4860),
    specularIntensity: 1.0,
    envMapIntensity: 0.72,
  });
  bodyMat.userData.customEnvIntensity = 0.72;

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd275,
    map: maps.albedoMap,
    emissive: new THREE.Color(0xd97706),
    emissiveMap: maps.albedoMap,
    emissiveIntensity: 0.48,
    roughness: 0.04,
    metalness: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    iridescence: 0.56,
    iridescenceIOR: 1.46,
    ior: 1.54,
    reflectivity: 0.98,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    envMapIntensity: 1.42,
  });
  visorMat.userData.customEnvIntensity = 1.42;

  return { bodyMat, visorMat };
}
