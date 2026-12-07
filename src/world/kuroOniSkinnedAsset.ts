import * as THREE from 'three';
import { KURO_ONI_SKINNED_B64 } from './kuroOniSkinnedBuffer';
import {
  paintJinbaoriCloakNormalTile,
  paintOperatorNormalOnlySwatchTile,
  paintOperatorPbrSwatchTile,
  PbrSwatchTileSpec,
} from './operatorPbrSurfaceLab';

interface DecodedKuroOniGeometries {
  bodyGeo: THREE.BufferGeometry;
  bodyWithoutHelmetGeo: THREE.BufferGeometry;
  helmetGeo: THREE.BufferGeometry;
  emissiveGeo: THREE.BufferGeometry;
  bodyEmissiveGeo: THREE.BufferGeometry;
  helmetEmissiveGeo: THREE.BufferGeometry;
}

let cachedGeometries: DecodedKuroOniGeometries | null = null;

function partitionSkinnedGeoByHeadY(
  srcGeo: THREE.BufferGeometry,
  yThreshold = 1.545
): { bodyPartGeo: THREE.BufferGeometry; helmetPartGeo: THREE.BufferGeometry } {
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
    bodyPartGeo: buildSubset(false),
    helmetPartGeo: buildSubset(true),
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
  byteOffset: number
): { geo: THREE.BufferGeometry; nextOffset: number } {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let ptr = byteOffset;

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

export function getKuroOniSkinnedGeometries(): DecodedKuroOniGeometries {
  if (cachedGeometries) return cachedGeometries;
  const bytes = decodeBase64ToUint8Array(KURO_ONI_SKINNED_B64);
  const first = unpackSkinnedPrimitive(bytes, 0);
  const second = unpackSkinnedPrimitive(bytes, first.nextOffset);
  const bodySplit = partitionSkinnedGeoByHeadY(first.geo, 1.545);
  const emissiveSplit = partitionSkinnedGeoByHeadY(second.geo, 1.545);
  cachedGeometries = {
    bodyGeo: first.geo,
    bodyWithoutHelmetGeo: bodySplit.bodyPartGeo,
    helmetGeo: bodySplit.helmetPartGeo,
    emissiveGeo: second.geo,
    bodyEmissiveGeo: emissiveSplit.bodyPartGeo,
    helmetEmissiveGeo: emissiveSplit.helmetPartGeo,
  };
  return cachedGeometries;
}

// ============================================================================
// CUSTOM OPERATION ZERO KURO-ONI MK-X SHOGUN 1024x1024 PBR TEXTURE SUITE
// Distinct physical material separation matching Panel 2 reference:
// 1. Forged Obsidian-Black Urushi Lacquer Armor (#12131b, roughness=0.42, metalness=0.28)
// 2. Imperial Crimson Samurai Lacquer (#a8132b, roughness=0.32, metalness=0.40)
// 3. Brushed Sovereign Shogun Gold (#f5b427, roughness=0.19, metalness=0.94) for Kuwagata horns, Tsuba, Menpo fangs & trim
// 4. Folded Tamahagane Dark Gunmetal Steel (#2a303c, roughness=0.26, metalness=0.86)
// 5. Matte Shadow-Silk Hakama & Jinbaori Battle Cloak (#0c0e15, roughness=0.88, metalness=0.04)
//    with Imperial Crimson patterned lower hem & Brushed Gold 黒鬼 (Kuro-Oni) Japanese Kanji
// 6. Glowing Crimson Optical Visor & Oni Core Emissive Material
// ============================================================================

interface KuroOniPbrTextures {
  albedoMap: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  metalnessMap: THREE.Texture;
}

let cachedKuroOniTextures: KuroOniPbrTextures | null = null;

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

export function getKuroOniPbrTextures(): KuroOniPbrTextures {
  if (cachedKuroOniTextures) return cachedKuroOniTextures;

  const fallbackAlbedo = createFallbackDataTexture(20, 14, 24, THREE.SRGBColorSpace);
  const fallbackNormal = createFallbackDataTexture(128, 128, 255, THREE.NoColorSpace);
  const fallbackRough = createFallbackDataTexture(120, 120, 120, THREE.NoColorSpace);
  const fallbackMetal = createFallbackDataTexture(64, 64, 64, THREE.NoColorSpace);

  cachedKuroOniTextures = {
    albedoMap: fallbackAlbedo,
    normalMap: fallbackNormal,
    roughnessMap: fallbackRough,
    metalnessMap: fallbackMetal,
  };

  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    const size = 1024;
    const baseHeight = Math.round(size * 0.78); // 799px (v = 0.00..0.78)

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
    aCtx.fillStyle = '#14151e';
    aCtx.fillRect(0, 0, size, size);

    const rCtx = roughCanvas.getContext('2d')!;
    rCtx.fillStyle = '#888888';
    rCtx.fillRect(0, 0, size, size);

    const mCtx = metalCanvas.getContext('2d')!;
    mCtx.fillStyle = '#383838';
    mCtx.fillRect(0, 0, size, size);

    const nCtx = normalCanvas.getContext('2d')!;
    nCtx.fillStyle = 'rgb(128, 128, 255)';
    nCtx.fillRect(0, 0, size, size);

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

    const kuroOniSwatches: PbrSwatchTileSpec[] = [
      // Swatch 1: OBSIDIAN — Forged Obsidian-Black Urushi Lacquer Armor
      {
        uMin: 0.0,
        uMax: 0.075,
        vMin: 0.80,
        vMax: 0.99,
        albedoHex: '#12141c',
        baseRoughnessByte: 96,
        baseMetalnessByte: 82,
        style: 'urushi_lacquer',
        accentHex: '#252a3b',
        seed: 601,
        normalStrength: 2.5,
      },
      // Swatch 2: CRIMSON — Imperial Crimson Samurai Lacquer
      {
        uMin: 0.075,
        uMax: 0.145,
        vMin: 0.80,
        vMax: 0.99,
        albedoHex: '#ae132d',
        baseRoughnessByte: 78,
        baseMetalnessByte: 112,
        style: 'urushi_lacquer',
        accentHex: '#dc1e3e',
        seed: 607,
        normalStrength: 2.5,
      },
      // Swatch 3: GOLD — Brushed Sovereign Shogun Gold
      {
        uMin: 0.145,
        uMax: 0.215,
        vMin: 0.80,
        vMax: 0.99,
        albedoHex: '#f5b427',
        baseRoughnessByte: 46,
        baseMetalnessByte: 244,
        style: 'sovereign_gold',
        accentHex: '#ffe07a',
        seed: 613,
        normalStrength: 2.2,
      },
      // Swatch 4: DARK_STEEL — Folded Tamahagane Dark Gunmetal Steel (fixed neutral grayscale metalness!)
      {
        uMin: 0.215,
        uMax: 0.285,
        vMin: 0.80,
        vMax: 0.99,
        albedoHex: '#2d3442',
        baseRoughnessByte: 64,
        baseMetalnessByte: 222,
        style: 'brushed_steel',
        accentHex: '#56647d',
        seed: 617,
        normalStrength: 2.3,
      },
      // Swatch 5: SILK_BLACK — Matte Shadow-Silk Hakama / Cordura
      {
        uMin: 0.285,
        uMax: 0.355,
        vMin: 0.80,
        vMax: 0.99,
        albedoHex: '#0b0d13',
        baseRoughnessByte: 228,
        baseMetalnessByte: 8,
        style: 'ripstop_fabric',
        accentHex: '#181c29',
        seed: 619,
        normalStrength: 2.0,
      },
      // Swatch 6: CRIMSON_CORD — Woven Imperial Crimson Odoshi Silk Lacing / Tsuka-Ito
      {
        uMin: 0.355,
        uMax: 0.445,
        vMin: 0.80,
        vMax: 0.99,
        albedoHex: '#c81634',
        baseRoughnessByte: 176,
        baseMetalnessByte: 24,
        style: 'ripstop_fabric',
        accentHex: '#f0294b',
        seed: 631,
        normalStrength: 2.4,
      },
    ];

    const paintKuroLowerNormals = () => {
      for (const sw of kuroOniSwatches) {
        paintOperatorNormalOnlySwatchTile(nCtx, size, sw);
      }
      paintJinbaoriCloakNormalTile(nCtx, size);
    };
    paintKuroLowerNormals();

    cachedKuroOniTextures.albedoMap = albedoTex;
    cachedKuroOniTextures.roughnessMap = roughTex;
    cachedKuroOniTextures.metalnessMap = metalTex;
    cachedKuroOniTextures.normalMap = normalTex;

    // Load and map ZBrush tangent-space normal map into v=[0.00..0.78] while preserving samurai swatch & cloak normals in v=[0.80..1.00]
    const nrmImg = new Image();
    nrmImg.crossOrigin = 'anonymous';
    nrmImg.onload = () => {
      nCtx.fillStyle = 'rgb(128, 128, 255)';
      nCtx.fillRect(0, 0, size, baseHeight + 4);
      nCtx.drawImage(nrmImg, 0, 0, size, baseHeight);
      paintKuroLowerNormals();
      normalTex.needsUpdate = true;
    };
    nrmImg.src = '/models/vanguard_normal.jpg';

    const rawImg = new Image();
    rawImg.crossOrigin = 'anonymous';
    rawImg.onload = () => {
      // Draw raw diffuse into an offscreen 1024x1024 buffer so we sample exact UV coordinates
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = size;
      srcCanvas.height = size;
      const sCtx = srcCanvas.getContext('2d')!;
      sCtx.drawImage(rawImg, 0, 0, size, size);
      const src = sCtx.getImageData(0, 0, size, size).data;

      const outAlbedo = aCtx.createImageData(size, size);
      const outRough = rCtx.createImageData(size, size);
      const outMetal = mCtx.createImageData(size, size);

      const dstA = outAlbedo.data;
      const dstR = outRough.data;
      const dstM = outMetal.data;

      // 1. Synthesize top 78% (y = 0 .. baseHeight - 1) from Soldier.glb UVs
      for (let y = 0; y < baseHeight; y++) {
        const vOrig = y / baseHeight; // 0..1 in original Soldier.glb UV space
        const srcY = Math.min(size - 1, Math.floor(vOrig * size));
        const weaveY = y % 3 === 0 ? 0.93 : 1.04;

        for (let x = 0; x < size; x++) {
          const uOrig = x / size;
          const sIdx = (srcY * size + x) * 4;
          const idx = (y * size + x) * 4;

          const r = src[sIdx];
          const g = src[sIdx + 1];
          const b = src[sIdx + 2];

          const weave = x % 3 === 0 ? weaveY * 0.94 : weaveY;
          const microGrain = (((x * 73 + y * 151) & 15) - 7.5) * 0.35;

          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const isVisorIsland = uOrig >= 0.015 && uOrig <= 0.175 && vOrig >= 0.145 && vOrig <= 0.285;
          const isRedStripe =
            !isVisorIsland && r - g >= 52 && r > g * 1.48 && Math.abs(g - b) <= 22 && r >= 82;
          const isTanArmor = !isVisorIsland && !isRedStripe && r - b > 16 && r > 58;
          // Glove knuckle ridges & strap trim in Brushed Shogun Gold
          const isGoldZone =
            isTanArmor &&
            ((uOrig >= 0.675 && uOrig <= 0.815 && vOrig >= 0.895 && vOrig <= 0.935) ||
              (uOrig >= 0.002 && uOrig <= 0.052 && vOrig >= 0.680 && vOrig <= 0.995));
          // Upper shoulder & knee chevron accents in Imperial Crimson Lacquer
          const isCrimsonZone =
            isTanArmor &&
            !isGoldZone &&
            ((uOrig >= 0.670 && uOrig <= 0.778 && vOrig >= 0.072 && vOrig <= 0.135) ||
              (uOrig >= 0.515 && uOrig <= 0.680 &&
                ((vOrig >= 0.710 && vOrig <= 0.758) || (vOrig >= 0.880 && vOrig <= 0.925))));
          const isTrueMetalHardware =
            !isVisorIsland && !isRedStripe && !isTanArmor && lum > 72 && b >= r + 6;
          const isFabricCloth =
            !isVisorIsland && !isRedStripe && !isTanArmor && !isTrueMetalHardware && lum > 22;

          let nr = 18;
          let ng = 19;
          let nb = 26;
          let rough = 190;
          let metal = 24;

          if (isVisorIsland) {
            // Deep Obsidian-Crimson Under-Mask Backing
            nr = 24;
            ng = 10;
            nb = 16;
            rough = 95;
            metal = 140;
          } else if (isTanArmor) {
            if (lum >= 118) {
              // Forged Obsidian-Black Urushi Lacquer Base Armor (#13151f)
              const normShade = 0.78 + ((lum - 118) / 110) * 0.24;
              nr = Math.min(255, Math.max(8, Math.round(18 * normShade + microGrain)));
              ng = Math.min(255, Math.max(9, Math.round(20 * normShade + microGrain)));
              nb = Math.min(255, Math.max(13, Math.round(28 * normShade + microGrain)));
              rough = 112; // 0.44 satin-lacquered obsidian armor
              metal = 64;  // 0.25 forged armor reflection
            } else {
              // Deep Shadow-Silk Seam & Recess (#0a0b12)
              const darkScale = Math.max(0.45, lum / 118);
              nr = Math.round(12 * darkScale);
              ng = Math.round(13 * darkScale);
              nb = Math.round(19 * darkScale);
              rough = 188;
              metal = 18;
            }
          } else if (isTrueMetalHardware) {
            // Folded Tamahagane Dark Steel Hardware
            const mShade = Math.max(0.58, Math.min(1.22, lum / 86));
            nr = Math.min(255, Math.round(44 * mShade));
            ng = Math.min(255, Math.round(48 * mShade));
            nb = Math.min(255, Math.round(58 * mShade));
            rough = 64;
            metal = 218;
          } else if (isFabricCloth) {
            // Matte Shadow-Silk Hakama Trousers & Combat Sleeves (#0c0e15)
            const cShade = Math.max(0.48, Math.min(1.28, (lum / 52) * weave));
            nr = Math.min(255, Math.round(15 * cShade));
            ng = Math.min(255, Math.round(16 * cShade));
            nb = Math.min(255, Math.round(23 * cShade));
            rough = x % 3 === 0 || y % 3 === 0 ? 232 : 220;
            metal = 8;
          } else {
            // Obsidian Leather Boots & Glove Palms
            const dShade = Math.max(0.45, Math.min(1.26, (lum / 36) * weave));
            nr = Math.min(255, Math.round(15 * dShade));
            ng = Math.min(255, Math.round(16 * dShade));
            nb = Math.min(255, Math.round(22 * dShade));
            rough = 172;
            metal = 20;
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

      // 2. Paint the 6 Dedicated Multi-Channel Cyber-Samurai PBR Swatches in v=[0.80..0.99], u=[0.00..0.445]
      for (const sw of kuroOniSwatches) {
        paintOperatorPbrSwatchTile(aCtx, rCtx, mCtx, null, size, sw);
      }

      // 3. Paint the Full 2D Samurai Jinbaori Battle Cloak in u=[0.46..0.98], v=[0.81..0.99]
      const capeX0 = Math.floor(0.46 * size);
      const capeY0 = Math.floor(0.81 * size);
      const capeW = Math.ceil(0.52 * size);
      const capeH = Math.ceil(0.18 * size);

      // Matte woven cloth roughness & low metalness across the cloak
      rCtx.fillStyle = '#e0e0e0';
      rCtx.fillRect(capeX0, capeY0, capeW, capeH);
      mCtx.fillStyle = '#0a0a0a';
      mCtx.fillRect(capeX0, capeY0, capeW, capeH);

      // Vertical gradient from deep Obsidian-Black at shoulders to Imperial Crimson at the lower hem
      const capeGrad = aCtx.createLinearGradient(capeX0, capeY0, capeX0, capeY0 + capeH);
      capeGrad.addColorStop(0.0, '#0d0f16');
      capeGrad.addColorStop(0.52, '#10111a');
      capeGrad.addColorStop(0.76, '#380915');
      capeGrad.addColorStop(0.92, '#8f0f24');
      capeGrad.addColorStop(1.0, '#b8142e');
      aCtx.fillStyle = capeGrad;
      aCtx.fillRect(capeX0, capeY0, capeW, capeH);

      // Subtle crimson samurai diamond/sakura-ember pattern along the lower 35% of the cloak
      aCtx.save();
      aCtx.beginPath();
      aCtx.rect(capeX0, capeY0, capeW, capeH);
      aCtx.clip();

      aCtx.strokeStyle = 'rgba(220, 28, 60, 0.34)';
      aCtx.lineWidth = 1.4;
      for (let gx = capeX0 - capeH; gx < capeX0 + capeW + capeH; gx += 18) {
        aCtx.beginPath();
        aCtx.moveTo(gx, capeY0 + capeH * 0.55);
        aCtx.lineTo(gx + capeH * 0.45, capeY0 + capeH);
        aCtx.moveTo(gx + capeH * 0.45, capeY0 + capeH * 0.55);
        aCtx.lineTo(gx, capeY0 + capeH);
        aCtx.stroke();
      }

      // Falling Crimson Sakura / Ember Petals on the Viewer-Left (+X, sNorm near 0) Cloak Drape
      aCtx.fillStyle = 'rgba(255, 46, 84, 0.58)';
      const petals = [
        [0.08, 0.25, 4.5],
        [0.14, 0.36, 3.8],
        [0.06, 0.48, 4.2],
        [0.18, 0.58, 3.5],
        [0.11, 0.84, 4.8],
        [0.22, 0.88, 4.0],
        [0.86, 0.78, 4.2],
        [0.92, 0.86, 3.8],
      ];
      for (const [pu, pv, pr] of petals) {
        const px = capeX0 + pu * capeW;
        const py = capeY0 + pv * capeH;
        aCtx.beginPath();
        aCtx.ellipse(px, py, pr, pr * 0.6, 0.45, 0, Math.PI * 2);
        aCtx.fill();
      }

      // Brushed Sovereign Gold & Imperial Crimson Perimeter Border along Left, Right, and Bottom Cloak Edges
      const borderW = Math.max(6, Math.round(capeW * 0.032));
      const hemH = Math.max(5, Math.round(capeH * 0.055));

      aCtx.fillStyle = '#f5b427';
      aCtx.fillRect(capeX0, capeY0, borderW, capeH);
      aCtx.fillRect(capeX0 + capeW - borderW, capeY0, borderW, capeH);
      aCtx.fillRect(capeX0, capeY0 + capeH - hemH, capeW, hemH);

      rCtx.fillStyle = '#303030';
      rCtx.fillRect(capeX0, capeY0, borderW, capeH);
      rCtx.fillRect(capeX0 + capeW - borderW, capeY0, borderW, capeH);
      rCtx.fillRect(capeX0, capeY0 + capeH - hemH, capeW, hemH);

      mCtx.fillStyle = '#f0f0f0';
      mCtx.fillRect(capeX0, capeY0, borderW, capeH);
      mCtx.fillRect(capeX0 + capeW - borderW, capeY0, borderW, capeH);
      mCtx.fillRect(capeX0, capeY0 + capeH - hemH, capeW, hemH);

      // Vertical Brushed Gold Japanese Kanji "黒鬼" (Kuro-Oni) on the Viewer-Left (+X) Cloak Banner
      const kanjiX = capeX0 + Math.round(capeW * 0.14);
      const kanjiY1 = capeY0 + Math.round(capeH * 0.48);
      const kanjiY2 = capeY0 + Math.round(capeH * 0.72);
      const fontSpec = '900 38px "Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif';

      for (const [ctx, fillStyle, strokeStyle] of [
        [aCtx, '#f7c137', '#14080c'],
        [rCtx, '#282828', '#282828'],
        [mCtx, '#f5f5f5', '#f5f5f5'],
      ] as const) {
        ctx.font = fontSpec;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4.0;
        ctx.strokeStyle = strokeStyle;
        ctx.fillStyle = fillStyle;
        ctx.strokeText('黒', kanjiX, kanjiY1);
        ctx.fillText('黒', kanjiX, kanjiY1);
        ctx.strokeText('鬼', kanjiX, kanjiY2);
        ctx.fillText('鬼', kanjiX, kanjiY2);
      }
      aCtx.restore();

      albedoTex.needsUpdate = true;
      roughTex.needsUpdate = true;
      metalTex.needsUpdate = true;
    };
    rawImg.src = '/models/vanguard_diffuse_raw.jpg';
  }

  return cachedKuroOniTextures;
}

export function createKuroOniSkinnedMaterials(): {
  bodyMat: THREE.MeshStandardMaterial;
  emissiveMat: THREE.MeshPhysicalMaterial;
} {
  const maps = getKuroOniPbrTextures();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: maps.albedoMap,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(1.48, 1.48),
    roughnessMap: maps.roughnessMap,
    metalnessMap: maps.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
    clearcoat: 0.42,
    clearcoatRoughness: 0.18,
    sheen: 0.24,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0x5c1824),
    specularIntensity: 1.0,
    envMapIntensity: 0.78,
  });
  bodyMat.userData.customEnvIntensity = 0.78;

  const emissiveMat = new THREE.MeshPhysicalMaterial({
    color: 0xff2f52,
    emissive: new THREE.Color(0xff1438),
    emissiveIntensity: 1.75,
    roughness: 0.10,
    metalness: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.25,
  });
  emissiveMat.userData.customEnvIntensity = 1.25;

  return { bodyMat, emissiveMat };
}
