import * as THREE from 'three';
import { MapTextureOptions } from './MapEnvironmentTextures';
import {
  buildCyberiaArchitectureKit,
  CyberiaArchitectureSummary,
} from './CyberiaArchitectureKit';
import { buildCyberiaPhase2MasterFinish } from './CyberiaPhase2MasterFinish';

export interface CyberiaBatchBuilders {
  wallPanelsBatch: {
    addBox: (
      cx: number,
      cy: number,
      cz: number,
      sx: number,
      sy: number,
      sz: number,
      colorHex?: number
    ) => void;
  };
  trimDarkBatch: {
    addBox: (
      cx: number,
      cy: number,
      cz: number,
      sx: number,
      sy: number,
      sz: number,
      colorHex?: number
    ) => void;
  };
  trimSteelBatch: {
    addBox: (
      cx: number,
      cy: number,
      cz: number,
      sx: number,
      sy: number,
      sz: number,
      colorHex?: number
    ) => void;
  };
  emissiveCyanBatch: {
    addBox: (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => void;
  };
  emissiveCrimsonBatch: {
    addBox: (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => void;
  };
  emissiveAmberBatch: {
    addBox: (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => void;
  };
  emissiveVioletBatch: {
    addBox: (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => void;
  };
  routeEmissiveBox: (
    hex: number | undefined,
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number
  ) => void;
}

export interface CyberiaVisualBuildOptions {
  lowTier?: boolean;
  isSoftwareGl?: boolean;
  texOpts?: MapTextureOptions;
}

interface NeonSignSpec {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  rotY: number;
  jpText: string;
  enText: string;
  bgHex: string;
  borderHex: string;
  textHex: string;
  subHex: string;
  vertical?: boolean;
  bracketSide?: 'x-' | 'x+' | 'z-' | 'z+' | 'none';
}

const signTextureCache = new Map<string, THREE.Texture>();

function getOrCreateNeonSignTexture(spec: NeonSignSpec): THREE.Texture {
  const key = `${spec.jpText}|${spec.enText}|${spec.bgHex}|${spec.borderHex}|${spec.textHex}|${spec.vertical ? 'V' : 'H'}`;
  const cached = signTextureCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([16, 22, 42, 255]), 1, 1);
    fallback.colorSpace = THREE.SRGBColorSpace;
    fallback.needsUpdate = true;
    signTextureCache.set(key, fallback);
    return fallback;
  }

  const canvas = document.createElement('canvas');
  canvas.width = spec.vertical ? 192 : 512;
  canvas.height = spec.vertical ? 512 : 192;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich dark glass architectural fascia backing
    ctx.fillStyle = spec.bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle scanline / brushed aluminum backing grid
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < canvas.height; y += 6) {
      ctx.fillRect(0, y, canvas.width, 2);
    }

    // Double crisp architectural border frame
    ctx.strokeStyle = spec.borderHex;
    ctx.lineWidth = 7;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.strokeStyle = spec.subHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (spec.vertical) {
      ctx.fillStyle = spec.textHex;
      ctx.shadowColor = spec.textHex;
      ctx.shadowBlur = 10;
      ctx.font = '900 42px "Orbitron", "Noto Sans JP", sans-serif';
      const chars = Array.from(spec.jpText);
      const startY = 72;
      const stepY = Math.min(56, (canvas.height - 175) / Math.max(1, chars.length));
      chars.forEach((ch, idx) => {
        ctx.fillText(ch, canvas.width / 2, startY + idx * stepY);
      });

      ctx.shadowBlur = 6;
      ctx.fillStyle = spec.subHex;
      ctx.font = '700 18px "Orbitron", monospace';
      ctx.fillText(spec.enText, canvas.width / 2, canvas.height - 52);
    } else {
      ctx.fillStyle = spec.textHex;
      ctx.shadowColor = spec.textHex;
      ctx.shadowBlur = 12;
      ctx.font = '900 50px "Orbitron", "Noto Sans JP", sans-serif';
      ctx.fillText(spec.jpText, canvas.width / 2, canvas.height * 0.41);

      ctx.shadowBlur = 6;
      ctx.fillStyle = spec.subHex;
      ctx.font = '700 22px "Orbitron", monospace';
      ctx.fillText(spec.enText, canvas.width / 2, canvas.height * 0.76);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  signTextureCache.set(key, tex);
  return tex;
}

/**
 * NEO-CYBERIA 1999 Visual World Orchestrator (Phase 1 Reconstruction):
 * 1. Invokes buildCyberiaArchitectureKit for all 3D architectural world geometry,
 *    road network, raised sidewalks, Tower 01, grounded Skyrail viaduct, canal bridges,
 *    district roofs/facades, interior structural framing, and grounded street props.
 * 2. Mounts coordinate-verified bilingual architectural landmark signboards anchored
 *    directly onto each real building facade (zero floating/misaligned signs!).
 * 3. Builds the enhanced 3-car animated Skyrail Express Train seated cleanly onto
 *    the elevated viaduct rails at z=92, y=5.55m, plus overhead boulevard gantry arches.
 */
export function buildCyberia1999Visuals(
  arenaGroup: THREE.Group,
  animatedLights: THREE.Object3D[],
  disposables: Array<{ dispose: () => void }>,
  batches: CyberiaBatchBuilders,
  options?: CyberiaVisualBuildOptions
): CyberiaArchitectureSummary {
  const { trimDarkBatch, trimSteelBatch, routeEmissiveBox } = batches;

  // 1. Core Phase 1 3D World Architecture & District Reconstruction
  const summary = buildCyberiaArchitectureKit(arenaGroup, disposables, {
    lowTier: Boolean(options?.lowTier),
    isSoftwareGl: Boolean(options?.isSoftwareGl),
    texOpts: options?.texOpts,
  });

  // 2. Coordinate-Verified Framed Bilingual Architectural Landmark Signboards
  // Every sign is physically bracketed onto the exact building face in shared/cyberia1999CityData.ts
  const neonSigns: NeonSignSpec[] = [
    // District 1 — Cyberia Central Tower 01 (x:-24..24, z:-12..18)
    // Mounted atop Floor 4 rooftop fascia truss (y=15.6) cleanly above Floor 3->4 stair ramps!
    {
      x: 0,
      y: 15.6,
      z: -13.6,
      w: 16.4,
      h: 3.1,
      rotY: Math.PI,
      jpText: 'サイベリア中央タワー',
      enText: 'CYBERIA CENTRAL TOWER 01',
      bgHex: '#0c1324',
      borderHex: '#38bdf8',
      textHex: '#e0f2fe',
      subHex: '#38bdf8',
      bracketSide: 'none',
    },
    {
      x: 0,
      y: 15.6,
      z: 19.6,
      w: 16.4,
      h: 3.1,
      rotY: 0,
      jpText: '新東京中央ゲート',
      enText: 'NEO-CYBERIA 1999 SOUTH PLAZA',
      bgHex: '#0c1324',
      borderHex: '#f59e0b',
      textHex: '#fef3c7',
      subHex: '#38bdf8',
      bracketSide: 'none',
    },
    // District 2 — Shinto Electric Market (NW — exact roofY=4.2 + grounded upper glazed setbacks)
    {
      x: -41.5,
      y: 7.4,
      z: -28,
      w: 12.2,
      h: 2.7,
      rotY: Math.PI / 2,
      jpText: 'アキバ電脳ゲーム館',
      enText: 'AKIBA RETRO ARCADE',
      bgHex: '#180d2c',
      borderHex: '#f43f5e',
      textHex: '#fda4af',
      subHex: '#38bdf8',
      bracketSide: 'x-',
    },
    {
      x: -41.5,
      y: 9.2,
      z: -42,
      w: 2.5,
      h: 7.2,
      rotY: Math.PI / 2,
      jpText: '電脳遊戯場',
      enText: 'ARCADE',
      bgHex: '#160b29',
      borderHex: '#38bdf8',
      textHex: '#7dd3fc',
      subHex: '#f472b6',
      vertical: true,
      bracketSide: 'x-',
    },
    {
      x: -109.6,
      y: 7.2,
      z: -76,
      w: 12.0,
      h: 2.6,
      rotY: Math.PI / 2,
      jpText: '神道電機スーパー',
      enText: 'SHINTO DENKI SUPERSTORE',
      bgHex: '#0d162c',
      borderHex: '#38bdf8',
      textHex: '#e0f2fe',
      subHex: '#f59e0b',
      bracketSide: 'x-',
    },
    {
      x: -113.0,
      y: 4.1,
      z: -27,
      w: 9.2,
      h: 2.0,
      rotY: Math.PI / 2,
      jpText: 'サイバーマート24',
      enText: 'CYBER-MART 24 KONBINI',
      bgHex: '#0a1c2e',
      borderHex: '#06b6d4',
      textHex: '#67e8f9',
      subHex: '#fde047',
      bracketSide: 'x-',
    },
    {
      x: -80,
      y: 4.4,
      z: -95.1,
      w: 11.4,
      h: 2.2,
      rotY: 0,
      jpText: 'ネオ麺・ラーメン横丁',
      enText: 'NEO-MEN RAMEN YOKOCHO',
      bgHex: '#231018',
      borderHex: '#f59e0b',
      textHex: '#fde68a',
      subHex: '#fb7185',
      bracketSide: 'z-',
    },
    {
      x: 0,
      y: 5.8,
      z: -81.4,
      w: 13.5,
      h: 2.5,
      rotY: 0,
      jpText: '北サイバーモール',
      enText: 'NORTH CYBER-MALL',
      bgHex: '#11162c',
      borderHex: '#38bdf8',
      textHex: '#bae6fd',
      subHex: '#c084fc',
      bracketSide: 'z-',
    },
    // District 6 — Kagami Commercial (NE)
    {
      x: 35.8,
      y: 7.4,
      z: -28,
      w: 12.2,
      h: 2.7,
      rotY: -Math.PI / 2,
      jpText: 'ネオンテック銀行',
      enText: 'NEON-TECH DATA BANK',
      bgHex: '#0a162b',
      borderHex: '#38bdf8',
      textHex: '#bae6fd',
      subHex: '#f59e0b',
      bracketSide: 'x+',
    },
    {
      x: 110.2,
      y: 7.0,
      z: -92,
      w: 12.2,
      h: 2.6,
      rotY: -Math.PI / 2,
      jpText: '鏡サイバー医療',
      enText: 'KAGAMI MED-TECH CLINIC',
      bgHex: '#0b1e34',
      borderHex: '#38bdf8',
      textHex: '#e0f2fe',
      subHex: '#67e8f9',
      bracketSide: 'x+',
    },
    // District 4 — Neon Nightlife Quarter (SW)
    {
      x: -36.2,
      y: 7.4,
      z: 46,
      w: 12.4,
      h: 2.7,
      rotY: Math.PI / 2,
      jpText: 'シンセホテル・VIP',
      enText: 'SYNTH-HOTEL & VIP LOUNGE',
      bgHex: '#200f2c',
      borderHex: '#f43f5e',
      textHex: '#fecdd3',
      subHex: '#f59e0b',
      bracketSide: 'x-',
    },
    {
      x: -112.0,
      y: 7.2,
      z: 54,
      w: 12.4,
      h: 2.7,
      rotY: Math.PI / 2,
      jpText: '歌舞伎カラオケ宮殿',
      enText: 'KABUKI KARAOKE PALACE',
      bgHex: '#220d26',
      borderHex: '#f59e0b',
      textHex: '#fde047',
      subHex: '#f472b6',
      bracketSide: 'x-',
    },
    {
      x: 0,
      y: 5.6,
      z: 81.4,
      w: 13.0,
      h: 2.4,
      rotY: Math.PI,
      jpText: '南テックバザール',
      enText: 'SOUTH TECH-BAZAAR',
      bgHex: '#18142c',
      borderHex: '#f59e0b',
      textHex: '#fef08a',
      subHex: '#38bdf8',
      bracketSide: 'z+',
    },
    // District 7 — Grand Skyrail Station (32..78, 22..70 -> exact roofY=4.2)
    {
      x: 31.4,
      y: 5.5,
      z: 46,
      w: 12.2,
      h: 2.4,
      rotY: -Math.PI / 2,
      jpText: '新東京スカイレール駅',
      enText: 'GRAND SKYRAIL STATION',
      bgHex: '#10162c',
      borderHex: '#f59e0b',
      textHex: '#fde68a',
      subHex: '#38bdf8',
      bracketSide: 'x+',
    },
    // District 5 — Sakura-Sou Apartments (exact roofY=8.4)
    {
      x: -279.0,
      y: 7.8,
      z: 0,
      w: 11.4,
      h: 2.4,
      rotY: Math.PI / 2,
      jpText: '桜荘アパート',
      enText: 'SAKURA-SOU APARTMENTS',
      bgHex: '#1a152e',
      borderHex: '#a855f7',
      textHex: '#e9d5ff',
      subHex: '#38bdf8',
      bracketSide: 'x-',
    },
    // District 8 — Industrial Yard (exact roofY=4.2)
    {
      x: 279.0,
      y: 5.5,
      z: -75,
      w: 14.0,
      h: 2.4,
      rotY: -Math.PI / 2,
      jpText: '重工メカ組立工場',
      enText: 'MECHA ASSEMBLY WAREHOUSE 01',
      bgHex: '#171c26',
      borderHex: '#f59e0b',
      textHex: '#fde68a',
      subHex: '#94a3b8',
      bracketSide: 'x+',
    },
    {
      x: 279.0,
      y: 5.5,
      z: 75,
      w: 13.4,
      h: 2.4,
      rotY: -Math.PI / 2,
      jpText: '第二リアクター変電所',
      enText: 'REACTOR SUBSTATION 02',
      bgHex: '#171c26',
      borderHex: '#38bdf8',
      textHex: '#bae6fd',
      subHex: '#f59e0b',
      bracketSide: 'x+',
    },
    // District 9 — Waterfront Pier Pavilion (-40..40, 255..295 -> exact roofY=4.2, stanchion-mounted at y=5.8)
    {
      x: 0,
      y: 5.8,
      z: 254.6,
      w: 14.0,
      h: 2.4,
      rotY: Math.PI,
      jpText: '湾岸プロムナード桟橋',
      enText: 'WATERFRONT PIER PAVILION',
      bgHex: '#0c1c2e',
      borderHex: '#38bdf8',
      textHex: '#e0f2fe',
      subHex: '#67e8f9',
      bracketSide: 'none',
    },
  ];

  const signPlaneGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(signPlaneGeo);

  for (const s of neonSigns) {
    const isZRotated = Math.abs(Math.sin(s.rotY)) > 0.7;
    const boxSx = isZRotated ? 0.32 : s.w + 0.4;
    const boxSz = isZRotated ? s.w + 0.4 : 0.32;
    trimDarkBatch.addBox(s.x, s.y, s.z, boxSx, s.h + 0.38, boxSz);

    const borderHexNum = parseInt(s.borderHex.replace('#', ''), 16);
    routeEmissiveBox(borderHexNum, s.x, s.y + s.h * 0.5 + 0.14, s.z, boxSx + 0.08, 0.1, boxSz + 0.08);
    routeEmissiveBox(borderHexNum, s.x, s.y - s.h * 0.5 - 0.14, s.z, boxSx + 0.08, 0.1, boxSz + 0.08);

    // Structural mounting struts connecting sign housing directly to building facade
    if (s.bracketSide === 'x-') {
      trimSteelBatch.addBox(s.x - 0.75, s.y + s.h * 0.3, s.z, 1.3, 0.16, 0.22);
      trimSteelBatch.addBox(s.x - 0.75, s.y - s.h * 0.3, s.z, 1.3, 0.16, 0.22);
    } else if (s.bracketSide === 'x+') {
      trimSteelBatch.addBox(s.x + 0.75, s.y + s.h * 0.3, s.z, 1.3, 0.16, 0.22);
      trimSteelBatch.addBox(s.x + 0.75, s.y - s.h * 0.3, s.z, 1.3, 0.16, 0.22);
    } else if (s.bracketSide === 'z-') {
      trimSteelBatch.addBox(s.x, s.y + s.h * 0.3, s.z - 0.55, 0.22, 0.16, 1.0);
      trimSteelBatch.addBox(s.x, s.y - s.h * 0.3, s.z - 0.55, 0.22, 0.16, 1.0);
    } else if (s.bracketSide === 'z+') {
      trimSteelBatch.addBox(s.x, s.y + s.h * 0.3, s.z + 0.55, 0.22, 0.16, 1.0);
      trimSteelBatch.addBox(s.x, s.y - s.h * 0.3, s.z + 0.55, 0.22, 0.16, 1.0);
    }

    const tex = getOrCreateNeonSignTexture(s);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.FrontSide,
    });
    disposables.push(mat);

    const normalX = Math.sin(s.rotY) * 0.22;
    const normalZ = Math.cos(s.rotY) * 0.22;

    const frontMesh = new THREE.Mesh(signPlaneGeo, mat);
    frontMesh.scale.set(s.w, s.h, 1);
    frontMesh.rotation.y = s.rotY;
    frontMesh.position.set(s.x + normalX, s.y, s.z + normalZ);
    arenaGroup.add(frontMesh);

    const backMesh = new THREE.Mesh(signPlaneGeo, mat);
    backMesh.scale.set(s.w, s.h, 1);
    backMesh.rotation.y = s.rotY + Math.PI;
    backMesh.position.set(s.x - normalX, s.y, s.z - normalZ);
    arenaGroup.add(backMesh);
  }

  // 3. Stationary Enterable Monorail Carriage (REAL coordinates: x=54..66, z=36..62)
  // Add crisp interior ceiling lights & headlight/taillight fascias matching the actual carriage!
  routeEmissiveBox(0x06b6d4, 60, 3.02, 49, 1.8, 0.08, 22.0);
  routeEmissiveBox(0xf59e0b, 57.6, 1.3, 35.85, 1.4, 0.38, 0.16);
  routeEmissiveBox(0xf59e0b, 62.4, 1.3, 35.85, 1.4, 0.38, 0.16);
  routeEmissiveBox(0xf43f5e, 57.6, 1.3, 62.15, 1.4, 0.38, 0.16);
  routeEmissiveBox(0xf43f5e, 62.4, 1.3, 62.15, 1.4, 0.38, 0.16);

  // 4. Enhanced Animated 3-Car Skyrail Express Train Seated Cleanly on Elevated Viaduct (z=92, y=5.55)
  const skyrailTrainGroup = new THREE.Group();
  skyrailTrainGroup.name = 'cyberia_skyrail_express_train';
  skyrailTrainGroup.position.set(114, 5.95, 92);
  skyrailTrainGroup.userData.isCyberiaSkyrail = true;

  const carBodyGeo = new THREE.BoxGeometry(14.2, 2.45, 3.25);
  const carRoofGeo = new THREE.BoxGeometry(13.8, 0.34, 2.75);
  const carBogieGeo = new THREE.BoxGeometry(13.0, 0.52, 2.35);
  const carStripeGeo = new THREE.BoxGeometry(14.3, 0.28, 3.32);
  const carWinGeo = new THREE.BoxGeometry(12.0, 0.82, 3.34);
  const carCouplerGeo = new THREE.BoxGeometry(1.1, 1.9, 2.4);
  const carNoseGeo = new THREE.BoxGeometry(2.1, 1.9, 3.05);

  const carBodyMat = new THREE.MeshStandardMaterial({
    color: 0xd0d9e8,
    roughness: 0.34,
    metalness: 0.65,
  });
  const carTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e2538,
    roughness: 0.5,
    metalness: 0.72,
  });
  const carStripeMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
  const carWinMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const carHeadlightMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const carTaillightMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });

  disposables.push(
    carBodyGeo,
    carRoofGeo,
    carBogieGeo,
    carStripeGeo,
    carWinGeo,
    carCouplerGeo,
    carNoseGeo,
    carBodyMat,
    carTrimMat,
    carStripeMat,
    carWinMat,
    carHeadlightMat,
    carTaillightMat
  );

  for (const carOffset of [-15.3, 0, 15.3]) {
    const body = new THREE.Mesh(carBodyGeo, carBodyMat);
    body.position.set(carOffset, 0.12, 0);
    const roof = new THREE.Mesh(carRoofGeo, carTrimMat);
    roof.position.set(carOffset, 1.48, 0);
    // Undercarriage bogie resting directly on the steel guideway rails (y = 5.95 - 1.24 = 4.71m)
    const bogie = new THREE.Mesh(carBogieGeo, carTrimMat);
    bogie.position.set(carOffset, -1.06, 0);
    const stripe = new THREE.Mesh(carStripeGeo, carStripeMat);
    stripe.position.set(carOffset, -0.45, 0);
    const windows = new THREE.Mesh(carWinGeo, carWinMat);
    windows.position.set(carOffset, 0.38, 0);
    skyrailTrainGroup.add(body, roof, bogie, stripe, windows);
  }
  // Inter-car flexible accordion couplers
  for (const cx of [-7.65, 7.65]) {
    const coupler = new THREE.Mesh(carCouplerGeo, carTrimMat);
    coupler.position.set(cx, 0.05, 0);
    skyrailTrainGroup.add(coupler);
  }
  // Tapered Aero Lead & Tail Nose Cones + Headlights/Taillights
  const westNose = new THREE.Mesh(carNoseGeo, carBodyMat);
  westNose.position.set(-23.2, -0.08, 0);
  const eastNose = new THREE.Mesh(carNoseGeo, carBodyMat);
  eastNose.position.set(23.2, -0.08, 0);
  const headLight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 2.2), carHeadlightMat);
  headLight.position.set(-24.28, -0.25, 0);
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 2.2), carTaillightMat);
  tailLight.position.set(24.28, -0.25, 0);
  disposables.push(headLight.geometry, tailLight.geometry);
  skyrailTrainGroup.add(westNose, eastNose, headLight, tailLight);

  arenaGroup.add(skyrailTrainGroup);
  animatedLights.push(skyrailTrainGroup);

  // 5. Grounded Metropolitan Boulevard Overhead Truss Gantries (anchored firmly at curb x=±19.2!)
  for (const zGate of [-138, -68, 68, 142, 196]) {
    // Grounded Portal Support Columns on outer sidewalk curbs
    trimDarkBatch.addBox(-19.2, 4.4, zGate, 1.0, 8.8, 1.0);
    trimDarkBatch.addBox(19.2, 4.4, zGate, 1.0, 8.8, 1.0);
    // Double-chord overhead steel highway gantry truss
    trimSteelBatch.addBox(0, 8.9, zGate, 39.6, 0.45, 0.9);
    trimSteelBatch.addBox(0, 7.9, zGate, 39.6, 0.4, 0.9);
    for (let gx = -16; gx <= 16; gx += 4) {
      trimDarkBatch.addBox(gx, 8.4, zGate, 0.24, 1.0, 0.8);
    }
    // Restrained highway overhead directional accent strip
    routeEmissiveBox(0x06b6d4, 0, 7.66, zGate, 28.0, 0.12, 0.14);
  }

  // 6. Phase 2 Atmospheric & Master Finishing Pass (Tower 01 4-Floor Interiors, Rooftop Mechanicals, Street Micro-Details, District Lights)
  buildCyberiaPhase2MasterFinish(arenaGroup, animatedLights, disposables);

  return summary;
}
