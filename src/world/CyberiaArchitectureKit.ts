import * as THREE from 'three';
import {
  createSeededRng,
  createSharedContactShadowTexture,
  InstanceTransform,
  MapTextureOptions,
  pushInstancedBatch,
} from './MapEnvironmentTextures';
import {
  createCyberiaSkyDome,
  createCyberiaTexturePack,
  CyberiaTexturePack,
} from './CyberiaTextures';

export interface CyberiaArchitectureOptions {
  lowTier: boolean;
  isSoftwareGl: boolean;
  texOpts?: MapTextureOptions;
}

export interface CyberiaArchitectureSummary {
  instancedMeshCount: number;
  skyrailPierCount: number;
  canalBridgeCount: number;
  parkedVehicleCount: number;
  skylineTowerCount: number;
}

/**
 * NEO-CYBERIA 1999 — PHASE 1: WORLD ARCHITECTURE, ENVIRONMENT GEOMETRY & STRUCTURAL DESIGN
 *
 * Reconstructs the 1200m x 1200m late-1990s Japanese cybernetic megacity with:
 * - Layered asphalt road network, raised concrete sidewalks, curbs & Scramble Crossroads
 * - Monumental Cyberia Central Tower 01 (entrance porticos, exoskeleton ribs, helipad deck, twin setbacks, Sky-Arch)
 * - Grounded Elevated Skyrail Viaduct & Transit Canopies (eliminates the floating train!)
 * - Physically supported Skybridges with Warren steel under-trusses & grounded piers
 * - Sunken Canal Quay Walls & 3 Steel-Truss Canal Bridges matching exact map openings
 * - Distinct District Architecture across all 10 districts (aligned to real collider bounds)
 * - Interior structural framing, ceiling trusses, stair balustrades & doorway lintels
 * - Grounded street furniture, utility infrastructure & parked 1999 Cyber-Kei vehicles
 */
export function buildCyberiaArchitectureKit(
  arenaGroup: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  opts: CyberiaArchitectureOptions
): CyberiaArchitectureSummary {
  const { lowTier, texOpts } = opts;
  const root = new THREE.Group();
  root.name = 'cyberia_1999_architecture_kit';

  const textures: CyberiaTexturePack = createCyberiaTexturePack(texOpts);
  for (const t of textures.allTextures) disposables.push(t);

  // 0. Metropolitan Night Sky Dome
  const skyDome = createCyberiaSkyDome(disposables, texOpts);
  root.add(skyDome);

  // Shared Geometries
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  const pitchedPrismGeo = createGableRoofPrismGeometry();
  const sawtoothPrismGeo = createSawtoothRoofGeometry();
  disposables.push(unitBox, unitCyl, unitPlane, pitchedPrismGeo, sawtoothPrismGeo);

  // Shared PBR Materials (Distinct architectural material separation: asphalt, stone, glass, steel, concrete, tile)
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7e8,
    map: textures.precastMap,
    bumpMap: textures.precastBump,
    bumpScale: 0.04,
    roughness: 0.84,
    metalness: 0.08,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262d3c,
    roughness: 0.44,
    metalness: 0.72,
  });

  const brushedTitaniumMat = new THREE.MeshStandardMaterial({
    color: 0x62708a,
    roughness: 0.34,
    metalness: 0.78,
  });

  const curtainGlassMat = new THREE.MeshStandardMaterial({
    color: 0xd8e8ff,
    map: textures.curtainWallMap,
    bumpMap: textures.curtainWallBump,
    bumpScale: 0.05,
    roughness: 0.24,
    metalness: 0.56,
  });

  const glassCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x3b6e8c,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.56,
  });

  const industrialWallMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd9,
    map: textures.industrialMap,
    bumpMap: textures.industrialBump,
    bumpScale: 0.05,
    roughness: 0.62,
    metalness: 0.48,
  });

  const kawaraRoofMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e8,
    map: textures.kawaraRoofMap,
    bumpMap: textures.kawaraRoofBump,
    bumpScale: 0.06,
    roughness: 0.66,
    metalness: 0.16,
  });

  const warmTimberMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c28,
    roughness: 0.82,
    metalness: 0.04,
  });

  const paintedWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xc8d2e2,
    roughness: 0.72,
    metalness: 0.1,
  });

  const safetyAmberMat = new THREE.MeshStandardMaterial({
    color: 0xd98a1c,
    roughness: 0.52,
    metalness: 0.25,
  });

  const roadLineMat = new THREE.MeshBasicMaterial({
    color: 0xdce4f4,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const roadYellowLineMat = new THREE.MeshBasicMaterial({
    color: 0xf5b82e,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const emissiveWarmMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xffb347,
    emissiveIntensity: 1.35,
    roughness: 0.3,
    metalness: 0.1,
  });

  const emissiveCyanTrimMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.15,
  });

  const emissiveRedBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xfecdd3,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.75,
    roughness: 0.25,
    metalness: 0.15,
  });

  const vehicleBodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b4861,
    roughness: 0.34,
    metalness: 0.62,
  });

  const vehicleGlassMat = new THREE.MeshStandardMaterial({
    color: 0x101826,
    roughness: 0.16,
    metalness: 0.72,
  });

  const contactShadowTex = createSharedContactShadowTexture();
  if (contactShadowTex) disposables.push(contactShadowTex);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    ...(contactShadowTex ? { map: contactShadowTex } : {}),
    color: 0x05070c,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });

  disposables.push(
    concreteMat,
    darkSteelMat,
    brushedTitaniumMat,
    curtainGlassMat,
    glassCanopyMat,
    industrialWallMat,
    kawaraRoofMat,
    warmTimberMat,
    paintedWhiteMat,
    safetyAmberMat,
    roadLineMat,
    roadYellowLineMat,
    emissiveWarmMat,
    emissiveCyanTrimMat,
    emissiveRedBeaconMat,
    vehicleBodyMat,
    vehicleGlassMat,
    contactShadowMat
  );

  // Instanced Collectors (keeps draw calls low on mobile + desktop!)
  const concreteBoxes: InstanceTransform[] = [];
  const darkSteelBoxes: InstanceTransform[] = [];
  const titaniumBoxes: InstanceTransform[] = [];
  const curtainGlassBoxes: InstanceTransform[] = [];
  const glassCanopyBoxes: InstanceTransform[] = [];
  const industrialBoxes: InstanceTransform[] = [];
  const timberBoxes: InstanceTransform[] = [];
  const whiteBoxes: InstanceTransform[] = [];
  const amberBoxes: InstanceTransform[] = [];
  const warmLightBoxes: InstanceTransform[] = [];
  const cyanTrimBoxes: InstanceTransform[] = [];
  const redBeaconBoxes: InstanceTransform[] = [];
  const darkSteelCyls: InstanceTransform[] = [];
  const titaniumCyls: InstanceTransform[] = [];
  const concreteCyls: InstanceTransform[] = [];
  const kawaraGables: InstanceTransform[] = [];
  const sawtoothRoofs: InstanceTransform[] = [];
  const roadWhiteStripes: InstanceTransform[] = [];
  const roadYellowStripes: InstanceTransform[] = [];
  const vehicleBodies: InstanceTransform[] = [];
  const vehicleCabins: InstanceTransform[] = [];
  const contactShadows: InstanceTransform[] = [];

  const pushBox = (
    arr: InstanceTransform[],
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    ry = 0,
    rx = 0,
    rz = 0
  ) => {
    arr.push({ x, y, z, sx, sy, sz, rx, ry, rz });
  };

  // ============================================================================
  // 1. URBAN STREET NETWORK, SIDEWALKS, PLAZAS & SUNKEN WATERFRONT CANAL
  // ============================================================================
  const addTiledSurface = (
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    mapTex: THREE.CanvasTexture,
    bumpTex: THREE.CanvasTexture | undefined,
    tileMeters: number,
    tintHex: number,
    roughness: number,
    metalness: number
  ) => {
    const clonedMap = mapTex.clone();
    clonedMap.needsUpdate = true;
    clonedMap.repeat.set(Math.max(1, w / tileMeters), Math.max(1, d / tileMeters));
    disposables.push(clonedMap);

    let clonedBump: THREE.CanvasTexture | undefined;
    if (bumpTex) {
      clonedBump = bumpTex.clone();
      clonedBump.needsUpdate = true;
      clonedBump.repeat.set(Math.max(1, w / tileMeters), Math.max(1, d / tileMeters));
      disposables.push(clonedBump);
    }

    const mat = new THREE.MeshStandardMaterial({
      color: tintHex,
      map: clonedMap,
      bumpMap: clonedBump,
      bumpScale: 0.03,
      roughness,
      metalness,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const geo = new THREE.PlaneGeometry(w, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    root.add(mesh);
    disposables.push(geo, mat);
  };

  // Primary Metropolitan Asphalt Roads (y = 0.016)
  // North-South Grand Boulevard (Split around Tower 01 Plaza and Canal)
  addTiledSurface(
    'road_ns_north_blvd',
    0,
    0.016,
    -248,
    36,
    464,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xcbd4e8,
    0.86,
    0.06
  );
  addTiledSurface(
    'road_ns_south_blvd',
    0,
    0.016,
    122,
    36,
    198,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xcbd4e8,
    0.86,
    0.06
  );
  addTiledSurface(
    'road_ns_far_south_blvd',
    0,
    0.016,
    360,
    34,
    236,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xcbd4e8,
    0.86,
    0.06
  );

  // East-West Crosstown Avenues (North Scramble & South Transit Corridor)
  addTiledSurface(
    'road_ew_north_crosstown',
    0,
    0.016,
    -26,
    920,
    18,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xcbd4e8,
    0.86,
    0.06
  );
  addTiledSurface(
    'road_ew_south_crosstown',
    0,
    0.016,
    29,
    920,
    16,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xcbd4e8,
    0.86,
    0.06
  );
  // Secondary Market & Canal Avenues
  addTiledSurface(
    'road_ew_market_ave',
    0,
    0.016,
    -96,
    540,
    16,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xc4cede,
    0.88,
    0.05
  );
  addTiledSurface(
    'road_ew_canal_promenade_rd',
    0,
    0.016,
    206,
    720,
    18,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xc4cede,
    0.86,
    0.06
  );
  // West Residential & East Industrial Connector Avenues
  addTiledSurface(
    'road_ns_west_res_ave',
    -174,
    0.016,
    0,
    20,
    460,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xc4cede,
    0.88,
    0.05
  );
  addTiledSurface(
    'road_ns_east_ind_ave',
    256,
    0.016,
    0,
    22,
    460,
    textures.asphaltMap,
    textures.asphaltBump,
    14,
    0xc4cede,
    0.88,
    0.05
  );

  // Architectural Stone Plazas & Raised Sidewalk Aprons (y = 0.024)
  // Tower 01 Grand Civic Plaza Apron & Lobby Floor (dark architectural granite for crisp readability)
  addTiledSurface(
    'plaza_tower01_apron',
    0,
    0.025,
    3,
    60,
    46,
    textures.lobbyTileMap,
    textures.sidewalkBump,
    6,
    0x7c879c,
    0.56,
    0.16
  );
  // Urban District Sidewalk Blocks
  const sidewalkPads: Array<[string, number, number, number, number]> = [
    ['sw_shinto_core', -58, -28, 48, 54],
    ['sw_shinto_west', -126, -54, 48, 88],
    ['sw_ramen_alley', -80, -116, 40, 46],
    ['sw_data_bank', 54, -28, 52, 54],
    ['sw_kagami_clinic', 130, -92, 56, 56],
    ['sw_west_galleria', -114, 0, 44, 78],
    ['sw_east_galleria', 114, 0, 44, 78],
    ['sw_synth_hotel', -55, 46, 54, 56],
    ['sw_kabuki', -130, 54, 52, 56],
    ['sw_skyrail_station', 55, 46, 54, 56],
    ['sw_east_platform', 210, 60, 58, 56],
    ['sw_north_mall', 0, -100, 62, 42],
    ['sw_south_bazaar', 0, 100, 62, 42],
    ['sw_res_houses', -216, 0, 44, 134],
    ['sw_sakura_sou', -304, 0, 58, 82],
    ['sw_industrial_yard', 315, 0, 82, 234],
    ['sw_waterfront_north_walk', 0, 218.5, 480, 7],
    ['sw_waterfront_south_prom', 0, 270, 420, 56],
  ];
  for (const [name, sx, sz, sw, sd] of sidewalkPads) {
    addTiledSurface(
      name,
      sx,
      0.023,
      sz,
      sw,
      sd,
      textures.sidewalkMap,
      textures.sidewalkBump,
      8,
      0x949fb4,
      0.82,
      0.08
    );
  }

  // Raised Concrete Sidewalk Curb Edging along Main Boulevards (purely low 0.08m visual relief)
  const addCurbRunX = (xStart: number, xEnd: number, zPos: number) => {
    const len = xEnd - xStart;
    if (len <= 0.5) return;
    pushBox(concreteBoxes, (xStart + xEnd) * 0.5, 0.045, zPos, len, 0.09, 0.42);
  };
  const addCurbRunZ = (zStart: number, zEnd: number, xPos: number) => {
    const len = zEnd - zStart;
    if (len <= 0.5) return;
    pushBox(concreteBoxes, xPos, 0.045, (zStart + zEnd) * 0.5, 0.42, 0.09, len);
  };
  // Grand Boulevard Curbs
  addCurbRunZ(-220, -40, -18.2);
  addCurbRunZ(-220, -40, 18.2);
  addCurbRunZ(40, 198, -18.2);
  addCurbRunZ(40, 198, 18.2);
  // North & South Crosstown Curbs (leaving intersections open)
  addCurbRunX(-160, -24, -35.2);
  addCurbRunX(24, 240, -35.2);
  addCurbRunX(-160, -30, -16.8);
  addCurbRunX(30, 240, -16.8);
  addCurbRunX(-160, -30, 21.0);
  addCurbRunX(30, 240, 21.0);
  addCurbRunX(-160, -24, 37.2);
  addCurbRunX(24, 240, 37.2);

  // Road Markings: Center Double-Yellow Dividers & Tokyo Scramble Crossroads Zebra Stripes
  for (let z = -220; z <= -48; z += 14) {
    pushBox(roadYellowStripes, -0.35, 0.028, z, 0.18, 0.01, 6.5);
    pushBox(roadYellowStripes, 0.35, 0.028, z, 0.18, 0.01, 6.5);
    pushBox(roadWhiteStripes, -9.0, 0.028, z, 0.16, 0.01, 5.0);
    pushBox(roadWhiteStripes, 9.0, 0.028, z, 0.16, 0.01, 5.0);
  }
  for (let z = 54; z <= 192; z += 14) {
    pushBox(roadYellowStripes, -0.35, 0.028, z, 0.18, 0.01, 6.5);
    pushBox(roadYellowStripes, 0.35, 0.028, z, 0.18, 0.01, 6.5);
    pushBox(roadWhiteStripes, -9.0, 0.028, z, 0.16, 0.01, 5.0);
    pushBox(roadWhiteStripes, 9.0, 0.028, z, 0.16, 0.01, 5.0);
  }
  for (let x = -152; x <= 232; x += 16) {
    if (Math.abs(x) < 28) continue;
    pushBox(roadYellowStripes, x, 0.028, -26, 7.5, 0.01, 0.22);
    pushBox(roadYellowStripes, x, 0.028, 29, 7.5, 0.01, 0.22);
  }
  // North Scramble Crossroads Zebra Crosswalks (iconic Tokyo intersection at z=-26)
  for (let i = -8; i <= 8; i++) {
    pushBox(roadWhiteStripes, i * 1.9, 0.03, -34.2, 0.88, 0.01, 3.8);
    pushBox(roadWhiteStripes, i * 1.9, 0.03, -18.2, 0.88, 0.01, 3.8);
    pushBox(roadWhiteStripes, i * 1.9, 0.03, 22.8, 0.88, 0.01, 3.6);
    pushBox(roadWhiteStripes, i * 1.9, 0.03, 35.4, 0.88, 0.01, 3.6);
  }
  // Diagonal Tokyo Scramble Crosswalk Bars across North Crossroads (-26)
  for (let k = -6; k <= 6; k++) {
    pushBox(roadWhiteStripes, k * 2.2, 0.031, -26 + k * 0.9, 0.72, 0.01, 3.6, 0.65);
    pushBox(roadWhiteStripes, k * 2.2, 0.031, -26 - k * 0.9, 0.72, 0.01, 3.6, -0.65);
  }

  // Sunken Waterfront Canal (z = 222..242) + Concrete Quay Embankment + 3 Steel-Truss Bridges
  const canalWaterGeo = new THREE.PlaneGeometry(980, 19.6);
  const canalWaterMat = new THREE.MeshStandardMaterial({
    color: 0x092438,
    emissive: 0x062033,
    emissiveIntensity: 0.45,
    bumpMap: textures.canalWaterBump,
    bumpScale: 0.04,
    roughness: 0.16,
    metalness: 0.78,
  });
  const canalWater = new THREE.Mesh(canalWaterGeo, canalWaterMat);
  canalWater.name = 'cyberia_canal_water';
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, 0.026, 232);
  root.add(canalWater);
  disposables.push(canalWaterGeo, canalWaterMat);

  // Quay Coping Stones & Safety Parapet Rails along Canal Banks (leaving 3 bridge openings clear!)
  const quaySegments: Array<[number, number]> = [
    [-340, -119],
    [-101, -11],
    [11, 101],
    [119, 340],
  ];
  for (const [qx1, qx2] of quaySegments) {
    const qLen = qx2 - qx1;
    const qMid = (qx1 + qx2) * 0.5;
    for (const qz of [221.8, 242.2]) {
      pushBox(concreteBoxes, qMid, 0.24, qz, qLen, 0.48, 0.9);
      pushBox(darkSteelBoxes, qMid, 0.96, qz, qLen, 0.09, 0.12);
      pushBox(darkSteelBoxes, qMid, 0.66, qz, qLen, 0.06, 0.08);
      for (let px = qx1 + 2; px <= qx2 - 2; px += 8) {
        pushBox(darkSteelBoxes, px, 0.64, qz, 0.14, 0.72, 0.14);
        if (px % 24 === 0) {
          // Cast-iron harbor mooring bollard
          titaniumCyls.push({ x: px, y: 0.34, z: qz + (qz < 232 ? -0.95 : 0.95), sx: 0.36, sy: 0.68, sz: 0.36 });
        }
      }
    }
  }

  // 3 Physically Constructed Steel-Truss Canal Bridges (x=0 Grand Bridge, x=-110 West, x=110 East)
  const canalBridges: Array<{ cx: number; width: number }> = [
    { cx: 0, width: 19.6 },
    { cx: -110, width: 15.2 },
    { cx: 110, width: 15.2 },
  ];
  for (const br of canalBridges) {
    const halfW = br.width * 0.5;
    // Bridge Asphalt/Concrete Deck Slab (y = 0.055 so players walk cleanly across!)
    pushBox(concreteBoxes, br.cx, 0.04, 232, br.width, 0.08, 24.0);
    // Concrete Bridge Abutments at North & South banks
    pushBox(concreteBoxes, br.cx - halfW - 0.5, 0.9, 221.2, 1.4, 1.8, 2.2);
    pushBox(concreteBoxes, br.cx + halfW + 0.5, 0.9, 221.2, 1.4, 1.8, 2.2);
    pushBox(concreteBoxes, br.cx - halfW - 0.5, 0.9, 242.8, 1.4, 1.8, 2.2);
    pushBox(concreteBoxes, br.cx + halfW + 0.5, 0.9, 242.8, 1.4, 1.8, 2.2);
    // Steel Warren Truss Side Girders & Arch Ribs (strictly along outer bridge edges)
    for (const side of [-1, 1]) {
      const gx = br.cx + side * (halfW + 0.25);
      // Lower & upper longitudinal chords
      pushBox(darkSteelBoxes, gx, 0.55, 232, 0.42, 0.35, 22.8);
      pushBox(titaniumBoxes, gx, 2.95, 232, 0.36, 0.28, 16.5);
      // Angled end struts down to abutments
      pushBox(titaniumBoxes, gx, 1.75, 222.4, 0.34, 0.28, 4.1, 0, 0.62, 0);
      pushBox(titaniumBoxes, gx, 1.75, 241.6, 0.34, 0.28, 4.1, 0, -0.62, 0);
      // Vertical truss posts & diagonal bracing
      for (const bz of [224, 228, 232, 236, 240]) {
        pushBox(darkSteelBoxes, gx, 1.72, bz, 0.26, 2.45, 0.26);
      }
      for (const bz of [226, 234]) {
        pushBox(darkSteelBoxes, gx, 1.72, bz, 0.18, 2.9, 0.18, 0, 0.58, 0);
      }
      for (const bz of [230, 238]) {
        pushBox(darkSteelBoxes, gx, 1.72, bz, 0.18, 2.9, 0.18, 0, -0.58, 0);
      }
      // Subtle cyan architectural handrail accent strip
      pushBox(cyanTrimBoxes, gx - side * 0.22, 1.15, 232, 0.06, 0.08, 20.0);
    }
  }

  // ============================================================================
  // 2. CYBERIA CENTRAL TOWER 01 — MONUMENTAL 3D ARCHITECTURAL RECONSTRUCTION
  // ============================================================================
  // Real Ground footprint: x:-24..24, z:-12..18; Walkable floors: 0, 4.2, 8.4, 12.6m
  // 4 Monumental Cantilevered Entrance Porticos (N, S, W, E) — 100% open walkthroughs & clear of exterior ramps!
  const towerPorticos: Array<{ x: number; z: number; sx: number; sz: number; axis: 'z' | 'x' }> = [
    { x: 0, z: -14.2, sx: 14.0, sz: 4.4, axis: 'z' }, // North Grand Atrium Entrance (facing Scramble Crossroads)
    { x: 0, z: 20.2, sx: 14.0, sz: 4.4, axis: 'z' },  // South Grand Plaza Entrance
    { x: -26.2, z: 3, sx: 4.0, sz: 14.0, axis: 'x' }, // West Market Entrance
    { x: 26.2, z: 3, sx: 4.0, sz: 14.0, axis: 'x' },  // East Commercial Entrance
  ];
  for (const p of towerPorticos) {
    // Structural steel portico roof frame & cantilevered glass canopy (y=4.0..4.35, plenty of headroom!)
    pushBox(darkSteelBoxes, p.x, 4.18, p.z, p.sx, 0.34, p.sz);
    pushBox(glassCanopyBoxes, p.x, 4.08, p.z, p.sx - 0.8, 0.12, p.sz - 0.8);
    pushBox(titaniumBoxes, p.x, 4.38, p.z, p.sx + 0.3, 0.14, p.sz + 0.3);
    pushBox(cyanTrimBoxes, p.x, 3.98, p.z, p.axis === 'z' ? p.sx - 0.6 : 0.12, 0.08, p.axis === 'z' ? 0.12 : p.sz - 0.6);

    // Twin outer structural support columns well outside the doorway opening
    if (p.axis === 'z') {
      const colZ = p.z < 0 ? p.z - 1.5 : p.z + 1.5;
      for (const cx of [-6.6, 6.6]) {
        pushBox(titaniumBoxes, cx, 2.05, colZ, 0.65, 4.1, 0.65);
        pushBox(darkSteelBoxes, cx, 0.25, colZ, 0.92, 0.5, 0.92);
      }
    } else {
      const colX = p.x < 0 ? p.x - 1.4 : p.x + 1.4;
      for (const cz of [-3.6, 9.6]) {
        pushBox(titaniumBoxes, colX, 2.05, cz, 0.65, 4.1, 0.65);
        pushBox(darkSteelBoxes, colX, 0.25, cz, 0.92, 0.5, 0.92);
      }
    }
  }

  // Podium Corner Exoskeleton Mega-Columns & Structural Floor Cornices hugging real x=±24.4, z=-12.4/18.4 walls
  const podiumCorners: Array<[number, number]> = [
    [-24.4, -12.4],
    [24.4, -12.4],
    [-24.4, 18.4],
    [24.4, 18.4],
    [-10.2, -12.4],
    [10.2, -12.4],
    [-10.2, 18.4],
    [10.2, 18.4],
  ];
  for (const [cx, cz] of podiumCorners) {
    pushBox(titaniumBoxes, cx, 6.4, cz, 1.25, 12.8, 1.25);
    pushBox(darkSteelBoxes, cx, 6.4, cz, 1.45, 0.45, 1.45);
    pushBox(darkSteelBoxes, cx, 0.6, cz, 1.65, 1.2, 1.65);
  }
  // Projecting Horizontal Floor Slab Cornices at y=4.2, 8.4, 12.6m (aligned to real podium slab edges)
  for (const fy of [4.2, 8.4, 12.65]) {
    pushBox(titaniumBoxes, 0, fy, -12.5, 49.6, 0.44, 0.78);
    pushBox(titaniumBoxes, 0, fy, 18.5, 49.6, 0.44, 0.78);
    pushBox(titaniumBoxes, -24.5, fy, 3, 0.78, 0.44, 31.6);
    pushBox(titaniumBoxes, 24.5, fy, 3, 0.78, 0.44, 31.6);
  }
  // Recessed Exterior Curtain-Wall Glass Panels across Tower 01 Upper Podium Facades (2F & 3F)
  for (const fy of [6.3, 10.5]) {
    pushBox(curtainGlassBoxes, -17.3, fy, -12.3, 12.0, 3.5, 0.22);
    pushBox(curtainGlassBoxes, 17.3, fy, -12.3, 12.0, 3.5, 0.22);
    pushBox(curtainGlassBoxes, -17.3, fy, 18.3, 12.0, 3.5, 0.22);
    pushBox(curtainGlassBoxes, 17.3, fy, 18.3, 12.0, 3.5, 0.22);
  }

  // Playable Floor 4 Helipad Roof Detailing (y = 12.6m — aligned to real HVACs (-9,-3 & 9,9) & comms core (0,3)!)
  const heliRingGeo = new THREE.RingGeometry(5.6, 6.25, 32);
  const heliRing = new THREE.Mesh(heliRingGeo, roadYellowLineMat);
  heliRing.rotation.x = -Math.PI / 2;
  heliRing.position.set(0, 12.64, 3);
  root.add(heliRing);
  disposables.push(heliRingGeo);
  // 4 Recessed Helipad Perimeter Corner Beacons
  for (const [bx, bz] of [
    [-7.2, -4.2],
    [7.2, -4.2],
    [-7.2, 10.2],
    [7.2, 10.2],
  ]) {
    pushBox(darkSteelBoxes, bx, 12.72, bz, 0.45, 0.22, 0.45);
    pushBox(amberBoxes, bx, 12.86, bz, 0.24, 0.1, 0.24);
  }
  // Armored Rooftop HVAC Louver Hoods dressing exact tower01_roof_hvac_w (-9,-3) & tower01_roof_hvac_e (9,9)
  for (const [hx, hz] of [
    [-9, -3],
    [9, 9],
  ] as const) {
    pushBox(darkSteelBoxes, hx, 14.9, hz, 4.0, 0.22, 4.0);
    titaniumCyls.push({ x: hx - 0.9, y: 15.16, z: hz, sx: 1.25, sy: 0.34, sz: 1.25 });
    titaniumCyls.push({ x: hx + 0.9, y: 15.16, z: hz, sx: 1.25, sy: 0.34, sz: 1.25 });
  }
  // Rooftop Communications Core Dish & Mast atop exact tower01_roof_comms_core (0, 12.6..16.2, 3)
  pushBox(titaniumBoxes, 0, 16.32, 3, 4.4, 0.24, 4.4);
  titaniumCyls.push({ x: 0, y: 18.8, z: 3, sx: 0.36, sy: 4.8, sz: 0.36 });
  pushBox(redBeaconBoxes, 0, 21.3, 3, 0.38, 0.38, 0.38);
  // Structural Rooftop Fascia Sign Support Stanchions anchoring North/South Tower 01 signs cleanly to roof slab (y=12.6..15.6)
  for (const szSign of [-13.4, 19.4]) {
    for (const sxPost of [-6.8, 0, 6.8]) {
      pushBox(darkSteelBoxes, sxPost, 14.1, szSign, 0.42, 3.1, 0.42);
    }
    pushBox(titaniumBoxes, 0, 13.85, szSign, 16.8, 0.32, 0.48);
  }

  // Twin Skyscraper Upper Setback Shafts (x = ±21.5, y = 13..90m) + High-Altitude Sky-Arch (y = 52..68m)
  for (const side of [-1, 1]) {
    const sx = side * 21.6;
    // Tier 1 Main Glazed Tower Shaft (y = 13..52m)
    pushBox(curtainGlassBoxes, sx, 32.5, 3, 7.6, 39.0, 26.8);
    // Corner Titanium Exoskeleton Fins & Structural Buttresses
    for (const [fx, fz] of [
      [-4.0, -13.6],
      [4.0, -13.6],
      [-4.0, 13.6],
      [4.0, 13.6],
    ]) {
      pushBox(titaniumBoxes, sx + fx, 44.0, 3 + fz, 1.15, 62.0, 1.15);
    }
    // Mechanical Transfer Floors (Dark Recessed Louvered Service Belts at y=33m & y=52m)
    pushBox(darkSteelBoxes, sx, 33.2, 3, 8.2, 2.2, 27.4);
    pushBox(darkSteelBoxes, sx, 52.0, 3, 8.4, 2.6, 27.6);
    // Tier 2 Stepped Architectural Setback (y = 53..76m)
    pushBox(curtainGlassBoxes, sx, 64.5, 3, 6.6, 23.0, 22.0);
    // Tier 3 Tapered Crown Mechanical Core & Helipad Beacon Masts (y = 76..89m)
    pushBox(concreteBoxes, sx, 81.5, 3, 5.4, 11.0, 16.0);
    pushBox(darkSteelBoxes, sx, 87.8, 3, 4.4, 1.8, 12.0);
    // Twin Braced Broadcast Lattice Spires rising to y = 112m
    titaniumCyls.push({ x: sx, y: 99.5, z: 3, sx: 0.55, sy: 22.0, sz: 0.55 });
    pushBox(darkSteelBoxes, sx, 95.0, 3, 2.6, 0.35, 2.6);
    pushBox(darkSteelBoxes, sx, 102.0, 3, 1.8, 0.3, 1.8);
    pushBox(redBeaconBoxes, sx, 110.8, 3, 0.72, 0.72, 0.72);
    // Vertical Architectural Crown Accent Ribs (restrained, crisp 1999 Tokyo corporate look)
    pushBox(cyanTrimBoxes, sx + side * 4.1, 48.0, -10.5, 0.24, 58.0, 0.24);
    pushBox(cyanTrimBoxes, sx + side * 4.1, 48.0, 16.5, 0.24, 58.0, 0.24);
  }

  // High-Altitude Architectural Sky-Arch Bridge connecting the Twin Shafts (y = 53..66m)
  pushBox(curtainGlassBoxes, 0, 59.5, 3, 36.4, 10.6, 13.8);
  pushBox(darkSteelBoxes, 0, 53.6, 3, 37.8, 1.6, 15.2);
  pushBox(titaniumBoxes, 0, 65.4, 3, 37.8, 1.5, 15.2);
  // Diagonal Structural Truss Bracing underneath the Sky-Arch (grounded into both twin shafts!)
  pushBox(titaniumBoxes, -11.5, 49.0, -4.0, 14.5, 1.1, 1.1, 0, 0, 0.52);
  pushBox(titaniumBoxes, 11.5, 49.0, -4.0, 14.5, 1.1, 1.1, 0, 0, -0.52);
  pushBox(titaniumBoxes, -11.5, 49.0, 10.0, 14.5, 1.1, 1.1, 0, 0, 0.52);
  pushBox(titaniumBoxes, 11.5, 49.0, 10.0, 14.5, 1.1, 1.1, 0, 0, -0.52);
  // Subtle Sky-Arch Under-Soffit Beacon Strips & Rooftop Satellite Dish
  pushBox(cyanTrimBoxes, 0, 52.7, -4.4, 34.0, 0.28, 0.28);
  pushBox(cyanTrimBoxes, 0, 52.7, 10.4, 34.0, 0.28, 0.28);
  titaniumCyls.push({ x: 0, y: 69.0, z: 3, sx: 6.2, sy: 1.2, sz: 6.2 });
  titaniumCyls.push({ x: 0, y: 74.5, z: 3, sx: 0.5, sy: 10.0, sz: 0.5 });
  pushBox(redBeaconBoxes, 0, 79.8, 3, 0.65, 0.65, 0.65);

  // ============================================================================
  // 3. GROUNDED ELEVATED SKYRAIL VIADUCT (FIXES FLOATING TRAIN AT z=92!)
  // ============================================================================
  // Supports moving Skyrail Express Train (z=92, y=5.45) continuously across x=68..272 (extended to 420 on desktop)
  const viaductEndX = lowTier ? 272 : 416;
  const viaductStartX = 68;
  const viaductLen = viaductEndX - viaductStartX;
  const viaductMidX = (viaductStartX + viaductEndX) * 0.5;
  const viaductZ = 92;

  // Box-Girder Concrete Track Deck (y = 3.95..4.55)
  pushBox(concreteBoxes, viaductMidX, 4.25, viaductZ, viaductLen, 0.62, 5.2);
  // Underside Structural Spine Beam
  pushBox(darkSteelBoxes, viaductMidX, 3.72, viaductZ, viaductLen, 0.48, 3.0);
  // Acoustic Side Noise Barriers & Steel Handrail Tops
  pushBox(concreteBoxes, viaductMidX, 4.92, viaductZ - 2.48, viaductLen, 0.74, 0.28);
  pushBox(concreteBoxes, viaductMidX, 4.92, viaductZ + 2.48, viaductLen, 0.74, 0.28);
  pushBox(titaniumBoxes, viaductMidX, 5.34, viaductZ - 2.48, viaductLen, 0.1, 0.34);
  pushBox(titaniumBoxes, viaductMidX, 5.34, viaductZ + 2.48, viaductLen, 0.1, 0.34);
  // Dual Continuous Steel Guideway Rails on Viaduct Deck
  pushBox(titaniumBoxes, viaductMidX, 4.62, viaductZ - 0.85, viaductLen, 0.14, 0.22);
  pushBox(titaniumBoxes, viaductMidX, 4.62, viaductZ + 0.85, viaductLen, 0.14, 0.22);
  // Subtle Cyan Transit Guidance Strip along Outer Viaduct Fascia
  pushBox(cyanTrimBoxes, viaductMidX, 4.35, viaductZ - 2.66, viaductLen, 0.1, 0.06);
  pushBox(cyanTrimBoxes, viaductMidX, 4.35, viaductZ + 2.66, viaductLen, 0.1, 0.06);

  // Grounded Reinforced Concrete T-Piers & Overhead Steel Catenary Portal Gantries every 24m
  let skyrailPierCount = 0;
  for (let px = 76; px <= viaductEndX - 4; px += 24) {
    skyrailPierCount++;
    // Heavy Concrete Footing Plinth anchored into ground at y=0
    pushBox(concreteBoxes, px, 0.3, viaductZ, 2.8, 0.6, 2.8);
    // Main Pier Shaft rising cleanly to the box-girder underside (y = 0.6..3.6)
    pushBox(concreteBoxes, px, 2.1, viaductZ, 1.9, 3.0, 2.1);
    // Flared Concrete T-Head Capital supporting full viaduct width
    pushBox(concreteBoxes, px, 3.72, viaductZ, 2.2, 0.56, 4.8);
    // Grounded Contact Shadow beneath Pier
    pushBox(contactShadows, px, 0.022, viaductZ, 4.2, 0.01, 4.2);

    // Overhead Steel Catenary Portal Arch rising from Viaduct Side Curbs
    pushBox(darkSteelBoxes, px, 6.95, viaductZ - 2.48, 0.28, 3.4, 0.28);
    pushBox(darkSteelBoxes, px, 6.95, viaductZ + 2.48, 0.28, 3.4, 0.28);
    pushBox(darkSteelBoxes, px, 8.65, viaductZ, 0.26, 0.26, 5.25);
    pushBox(amberBoxes, px, 8.38, viaductZ, 0.2, 0.18, 0.45);
  }
  // Overhead Power Catenary Messenger Wire
  pushBox(darkSteelBoxes, viaductMidX, 8.38, viaductZ, viaductLen, 0.07, 0.07);

  // Connector Walkway Truss between East Skyrail Platform 02 (z=84) and Viaduct (z=89.5)
  pushBox(darkSteelBoxes, 210, 4.3, 86.8, 12.0, 0.45, 5.2);
  pushBox(glassCanopyBoxes, 210, 7.2, 86.8, 12.0, 0.16, 5.6);

  // ============================================================================
  // 4. PHYSICALLY SUPPORTED SKYBRIDGES & SLIDE-DUCT INDUSTRIAL HOUSINGS
  // ============================================================================
  const buildSkybridgeSupport = (
    cx: number,
    cz: number,
    sx: number,
    sz: number,
    deckY: number,
    spanAxis: 'x' | 'z',
    pierOffsets: number[]
  ) => {
    // Structural Steel Under-Truss Frame & Longitudinal Edge Girders
    pushBox(darkSteelBoxes, cx, deckY - 0.38, cz, sx + 0.3, 0.34, sz + 0.3);
    if (spanAxis === 'x') {
      pushBox(titaniumBoxes, cx, deckY - 0.12, cz - sz * 0.5 - 0.16, sx, 0.36, 0.26);
      pushBox(titaniumBoxes, cx, deckY - 0.12, cz + sz * 0.5 + 0.16, sx, 0.36, 0.26);
      // Glazed Safety Balustrades along both open bridge edges (y = deckY..deckY+1.1)
      pushBox(glassCanopyBoxes, cx, deckY + 0.58, cz - sz * 0.5 - 0.08, sx - 1.2, 0.92, 0.08);
      pushBox(glassCanopyBoxes, cx, deckY + 0.58, cz + sz * 0.5 + 0.08, sx - 1.2, 0.92, 0.08);
      pushBox(titaniumBoxes, cx, deckY + 1.08, cz - sz * 0.5 - 0.08, sx, 0.1, 0.14);
      pushBox(titaniumBoxes, cx, deckY + 1.08, cz + sz * 0.5 + 0.08, sx, 0.1, 0.14);
      // Grounded Portal Piers anchoring the bridge cleanly to y=0!
      for (const px of pierOffsets) {
        for (const pz of [cz - sz * 0.5 - 0.18, cz + sz * 0.5 + 0.18]) {
          pushBox(darkSteelBoxes, px, (deckY - 0.2) * 0.5, pz, 0.62, deckY - 0.2, 0.62);
          pushBox(concreteBoxes, px, 0.22, pz, 0.96, 0.44, 0.96);
        }
        // Overhead Steel Portal Rib
        pushBox(darkSteelBoxes, px, deckY - 0.38, cz, 0.42, 0.42, sz + 0.7);
      }
    } else {
      pushBox(titaniumBoxes, cx - sx * 0.5 - 0.16, deckY - 0.12, cz, 0.26, 0.36, sz);
      pushBox(titaniumBoxes, cx + sx * 0.5 + 0.16, deckY - 0.12, cz, 0.26, 0.36, sz);
      pushBox(glassCanopyBoxes, cx - sx * 0.5 - 0.08, deckY + 0.58, cz, 0.08, 0.92, sz - 0.8);
      pushBox(glassCanopyBoxes, cx + sx * 0.5 + 0.08, deckY + 0.58, cz, 0.08, 0.92, sz - 0.8);
      pushBox(titaniumBoxes, cx - sx * 0.5 - 0.08, deckY + 1.08, cz, 0.14, 0.1, sz);
      pushBox(titaniumBoxes, cx + sx * 0.5 + 0.08, deckY + 1.08, cz, 0.14, 0.1, sz);
      for (const pz of pierOffsets) {
        for (const px of [cx - sx * 0.5 - 0.18, cx + sx * 0.5 + 0.18]) {
          pushBox(darkSteelBoxes, px, (deckY - 0.2) * 0.5, pz, 0.55, deckY - 0.2, 0.55);
          pushBox(concreteBoxes, px, 0.22, pz, 0.85, 0.44, 0.85);
        }
      }
    }
  };

  // North & South Boulevard Skybridges (center 36m boulevard completely clear of columns!)
  buildSkybridgeSupport(0, -38, 70, 8, 3.6, 'x', [-34.2, -19.0, 19.0, 34.2]);
  buildSkybridgeSupport(0, 46, 64, 8, 3.6, 'x', [-31.2, -19.0, 19.0, 31.2]);
  // West & East Cross-Alley Skybridges
  buildSkybridgeSupport(-87, -24, 8, 8, 3.6, 'x', [-90.6, -83.4]);
  buildSkybridgeSupport(-87, 28, 8, 8, 3.6, 'x', [-90.6, -83.4]);
  buildSkybridgeSupport(87, -24, 8, 8, 3.6, 'x', [83.4, 90.6]);
  buildSkybridgeSupport(87, 28, 8, 8, 3.6, 'x', [83.4, 90.6]);

  // Slide-Duct Industrial Ventilation Housings (x = ±86, z = 8, y = 1.3..3.1)
  for (const dx of [-86, 86]) {
    pushBox(industrialBoxes, dx, 2.25, 8, 6.4, 1.85, 4.3);
    pushBox(safetyAmberMat ? amberBoxes : darkSteelBoxes, dx, 1.36, 5.82, 6.3, 0.24, 0.12);
    pushBox(amberBoxes, dx, 1.36, 10.18, 6.3, 0.24, 0.12);
    // Vertical Support Stanchions on outer flanks
    pushBox(darkSteelBoxes, dx - 3.1, 1.6, 6.0, 0.35, 3.2, 0.35);
    pushBox(darkSteelBoxes, dx + 3.1, 1.6, 6.0, 0.35, 3.2, 0.35);
    pushBox(darkSteelBoxes, dx - 3.1, 1.6, 10.0, 0.35, 3.2, 0.35);
    pushBox(darkSteelBoxes, dx + 3.1, 1.6, 10.0, 0.35, 3.2, 0.35);
  }

  // ============================================================================
  // 5. ALL 10 DISTRICTS — EXACT-HEIGHT GROUNDED 3D ARCHITECTURAL ENVELOPES & ROOFS
  //    Every roof, parapet, penthouse, setback, kawara gable & sawtooth bay is
  //    anchored 100% flush onto the exact collider roof height from cyberia1999CityData.ts!
  // ============================================================================

  // Helper: Grounded Rooftop Parapet Coping + Mechanical Penthouse + Optional Full-Base Commercial Tower Crown
  const addRooftopMechanical = (
    cx: number,
    roofY: number,
    cz: number,
    w: number,
    d: number,
    hasTowerCrown = false,
    crownHeight = 16.0
  ) => {
    // Perimeter Parapet Coping Cap flush with roof slab at y = roofY
    pushBox(titaniumBoxes, cx, roofY + 0.35, cz - d * 0.5, w + 0.4, 0.55, 0.45);
    pushBox(titaniumBoxes, cx, roofY + 0.35, cz + d * 0.5, w + 0.4, 0.55, 0.45);
    pushBox(titaniumBoxes, cx - w * 0.5, roofY + 0.35, cz, 0.45, 0.55, d + 0.4);
    pushBox(titaniumBoxes, cx + w * 0.5, roofY + 0.35, cz, 0.45, 0.55, d + 0.4);

    if (hasTowerCrown) {
      // Grounded 2nd-Tier Stepped Glazed Commercial Tower sitting FLUSH on roofY (zero air gap!)
      const cw = w * 0.78;
      const cd = d * 0.78;
      // Structural transfer plinth connecting lower building cleanly to upper glazed shaft
      pushBox(concreteBoxes, cx, roofY + 0.9, cz, cw + 1.2, 1.8, cd + 1.2);
      pushBox(curtainGlassBoxes, cx, roofY + 1.8 + crownHeight * 0.5, cz, cw, crownHeight, cd);
      pushBox(darkSteelBoxes, cx, roofY + 1.8 + crownHeight + 0.55, cz, cw + 0.9, 1.1, cd + 0.9);
      for (const [fx, fz] of [
        [-cw * 0.5, -cd * 0.5],
        [cw * 0.5, -cd * 0.5],
        [-cw * 0.5, cd * 0.5],
        [cw * 0.5, cd * 0.5],
      ]) {
        pushBox(titaniumBoxes, cx + fx, roofY + 1.8 + crownHeight * 0.5, cz + fz, 0.85, crownHeight + 1.6, 0.85);
      }
      // Mechanical Bulkhead & Rooftop Telecom Mast atop the upper crown
      pushBox(concreteBoxes, cx - cw * 0.14, roofY + 1.8 + crownHeight + 2.2, cz, cw * 0.36, 2.4, cd * 0.36);
      titaniumCyls.push({ x: cx + cw * 0.22, y: roofY + 1.8 + crownHeight + 6.0, z: cz, sx: 0.28, sy: 10.0, sz: 0.28 });
      pushBox(redBeaconBoxes, cx + cw * 0.22, roofY + 1.8 + crownHeight + 11.2, cz, 0.38, 0.38, 0.38);
    } else {
      // Low-rise Mechanical Stairhead Penthouse + Twin HVAC Chiller Units flush on roofY
      const pw = Math.min(w * 0.32, 11);
      const pd = Math.min(d * 0.3, 9);
      pushBox(concreteBoxes, cx - w * 0.16, roofY + 1.35, cz - d * 0.14, pw, 2.7, pd);
      pushBox(darkSteelBoxes, cx - w * 0.16, roofY + 2.78, cz - d * 0.14, pw + 0.3, 0.22, pd + 0.3);
      pushBox(titaniumBoxes, cx + w * 0.2, roofY + 0.82, cz + d * 0.16, 4.2, 1.5, 2.6);
      darkSteelCyls.push({ x: cx + w * 0.2 - 1.0, y: roofY + 1.7, z: cz + d * 0.16, sx: 1.1, sy: 0.26, sz: 1.1 });
      darkSteelCyls.push({ x: cx + w * 0.2 + 1.0, y: roofY + 1.7, z: cz + d * 0.16, sx: 1.1, sy: 0.26, sz: 1.1 });
    }
  };

  // --- DISTRICT 2: SHINTO ELECTRIC MARKET (NW) ---
  // Akiba Retro Arcade (-78..-38, -52..-4, exact roofY = 4.2)
  addRooftopMechanical(-58, 4.25, -28, 40, 48, true, 17.5);
  // Street-level rain canopy along East storefront (-38, facing Grand Boulevard) & South storefront (-4)
  pushBox(darkSteelBoxes, -36.5, 3.85, -28, 3.0, 0.24, 44.0);
  pushBox(glassCanopyBoxes, -36.5, 3.78, -28, 2.6, 0.1, 42.0);
  pushBox(darkSteelBoxes, -58, 3.85, -2.5, 36.0, 0.24, 3.0);

  // Shinto Denki Electronics Superstore (-146..-106, -96..-56, exact roofY = 4.2)
  addRooftopMechanical(-126, 4.25, -76, 40, 40, true, 15.0);
  pushBox(darkSteelBoxes, -104.5, 3.75, -76, 2.8, 0.24, 36.0);

  // Cyber-Mart 24 Konbini (-146..-114, -42..-12, exact roofY = 4.2) — Iconic Japanese Convenience Store Fascia!
  addRooftopMechanical(-130, 4.25, -27, 32, 30, false);
  pushBox(whiteBoxes, -113.2, 3.72, -27, 1.6, 0.85, 30.6);
  pushBox(cyanTrimBoxes, -112.35, 4.0, -27, 0.1, 0.2, 30.6);
  pushBox(amberBoxes, -112.35, 3.46, -27, 0.1, 0.2, 30.6);
  pushBox(whiteBoxes, -130, 3.72, -11.2, 32.6, 0.85, 1.6);
  pushBox(cyanTrimBoxes, -130, 4.0, -10.35, 32.6, 0.2, 0.1);

  // Neo-Men Ramen Yokocho (-96..-64, -136..-96, exact roofY = 4.1) — Grounded Kawara Gable Roof & Chochin Lanterns!
  kawaraGables.push({ x: -80, y: 5.75, z: -116, sx: 34.0, sy: 3.2, sz: 42.0, ry: 0 });
  pushBox(timberBoxes, -80, 3.65, -94.8, 32.4, 0.26, 2.6);
  kawaraGables.push({ x: -80, y: 4.15, z: -94.8, sx: 32.8, sy: 0.8, sz: 2.8, ry: 0 });
  for (let lx = -92; lx <= -68; lx += 4.8) {
    pushBox(warmLightBoxes, lx, 3.05, -94.2, 0.44, 0.66, 0.44);
    pushBox(darkSteelBoxes, lx, 3.46, -94.2, 0.08, 0.24, 0.08);
  }

  // North Cyber-Mall (-28..28, -118..-82, exact roofY = 4.2) — Grounded Glazed Atrium Skylight Roof & Entry Portico
  addRooftopMechanical(0, 4.25, -100, 56, 36, false);
  pushBox(darkSteelBoxes, 0, 5.9, -100, 34.0, 3.1, 16.0);
  pushBox(glassCanopyBoxes, 0, 7.55, -100, 33.0, 0.28, 15.2);
  for (let ax = -15; ax <= 15; ax += 6) {
    pushBox(titaniumBoxes, ax, 6.05, -100, 0.45, 3.3, 16.4);
  }
  pushBox(darkSteelBoxes, 0, 3.95, -80.4, 18.0, 0.34, 3.4);
  pushBox(glassCanopyBoxes, 0, 3.88, -80.4, 17.2, 0.14, 2.9);

  // --- DISTRICT 6: KAGAMI COMMERCIAL (NE) ---
  // Neon-Tech Data Bank (32..76, -52..-4, exact roofY = 4.2)
  addRooftopMechanical(54, 4.25, -28, 44, 48, true, 18.5);
  pushBox(titaniumBoxes, 30.6, 3.85, -28, 2.8, 0.32, 42.0);
  // Rooftop Corporate Telemetry Dish Assembly seated flush on roof deck
  titaniumCyls.push({ x: 69, y: 6.1, z: -12, sx: 4.0, sy: 0.65, sz: 4.0, rx: 0.42 });
  darkSteelCyls.push({ x: 69, y: 5.0, z: -12, sx: 0.85, sy: 1.5, sz: 0.85 });

  // Kagami Med-Tech Clinic (106..154, -116..-68, exact roofY = 4.2) — Clean Clinical Architectural Ribs
  addRooftopMechanical(130, 4.25, -92, 48, 48, true, 12.5);
  for (let mx = 112; mx <= 148; mx += 9) {
    pushBox(whiteBoxes, mx, 2.15, -67.7, 0.68, 4.2, 0.5);
    pushBox(whiteBoxes, mx, 2.15, -116.3, 0.68, 4.2, 0.5);
  }
  pushBox(whiteBoxes, 104.2, 3.95, -92, 3.6, 0.34, 16.0);
  pushBox(cyanTrimBoxes, 102.45, 3.95, -92, 0.1, 0.22, 15.0);

  // West & East Gallerias (-132..-96 & 96..132, z=-36..36, exact roofY = 4.2)
  addRooftopMechanical(-114, 4.25, 0, 36, 72, false);
  addRooftopMechanical(114, 4.25, 0, 36, 72, false);

  // --- DISTRICT 4: NEON NIGHTLIFE QUARTER (SW) ---
  // Synth-Hotel & VIP Club (-78..-32, 22..70, exact roofY = 4.2)
  addRooftopMechanical(-55, 4.25, 46, 46, 48, true, 19.0);
  pushBox(darkSteelBoxes, -30.2, 3.95, 46, 3.6, 0.4, 18.0);
  pushBox(warmLightBoxes, -30.2, 3.72, 46, 2.8, 0.08, 16.0);
  pushBox(titaniumBoxes, -28.6, 1.98, 38.2, 0.52, 3.96, 0.52);
  pushBox(titaniumBoxes, -28.6, 1.98, 53.8, 0.52, 3.96, 0.52);

  // Kabuki Karaoke Palace (-152..-108, 30..78, exact roofY = 4.2)
  addRooftopMechanical(-130, 4.25, 54, 44, 48, true, 14.5);
  pushBox(darkSteelBoxes, -106.5, 3.95, 54, 3.0, 0.45, 36.0);
  pushBox(amberBoxes, -105.0, 3.95, 54, 0.14, 0.26, 35.0);

  // South Tech-Bazaar (-28..28, 82..118, exact roofY = 4.2) — Grounded Sawtooth Market Roof
  addRooftopMechanical(0, 4.25, 100, 56, 36, false);
  sawtoothRoofs.push({ x: -12, y: 5.55, z: 100, sx: 22, sy: 2.6, sz: 34, ry: 0 });
  sawtoothRoofs.push({ x: 12, y: 5.55, z: 100, sx: 22, sy: 2.6, sz: 34, ry: 0 });
  pushBox(darkSteelBoxes, 0, 3.75, 80.5, 48.0, 0.24, 3.0);
  pushBox(darkSteelBoxes, 0, 3.75, 119.5, 48.0, 0.24, 3.0);

  // --- DISTRICT 7: SKYRAIL TRANSIT (SE) ---
  // Grand Skyrail Station (32..78, 22..70, exact roofY = 4.2) — Sweeping Grounded Transit Canopy Arches
  addRooftopMechanical(55, 4.25, 46, 46, 48, false);
  for (let sz = 28; sz <= 64; sz += 9) {
    pushBox(titaniumBoxes, 55, 5.15, sz, 47.0, 0.46, 0.62);
  }
  pushBox(glassCanopyBoxes, 55, 4.92, 46, 42.0, 0.18, 40.0);
  // Enterable Monorail Carriage Roof AC Pods & Pantograph (x=60, z=49, roof y~3.4)
  pushBox(titaniumBoxes, 60, 3.55, 43, 2.8, 0.45, 4.2);
  pushBox(titaniumBoxes, 60, 3.55, 55, 2.8, 0.45, 4.2);
  pushBox(darkSteelBoxes, 60, 3.92, 49, 1.8, 0.12, 2.8);

  // East Skyrail Elevated Platform 02 (185..235, 36..84, exact roofY = 4.2)
  addRooftopMechanical(210, 4.25, 60, 50, 48, false);
  for (let ex = 191; ex <= 229; ex += 9.5) {
    pushBox(titaniumBoxes, ex, 5.15, 60, 0.52, 0.44, 50.0);
  }
  pushBox(glassCanopyBoxes, 210, 4.92, 60, 46.0, 0.18, 46.0);

  // --- DISTRICT 5: OLD CYBERIA RESIDENTIAL (WEST — EXACT HEIGHTS 3.6m & 8.4m!) ---
  // Residential House A-01 (-232..-200, -62..-30, exact roofY = 3.6)
  kawaraGables.push({ x: -216, y: 5.55, z: -46, sx: 34.0, sy: 3.8, sz: 34.0, ry: 0 });
  pushBox(timberBoxes, -216, 3.65, -46, 33.6, 0.26, 33.6);
  pushBox(timberBoxes, -198.8, 3.1, -46, 2.6, 0.22, 10.0);
  pushBox(whiteBoxes, -199.5, 0.65, -55, 0.85, 0.72, 1.1);
  pushBox(whiteBoxes, -199.5, 0.65, -53, 0.85, 0.72, 1.1);

  // Residential Townhouse B-01 (-232..-200, 30..62, exact roofY = 3.6)
  kawaraGables.push({ x: -216, y: 5.55, z: 46, sx: 34.0, sy: 3.8, sz: 34.0, ry: 0 });
  pushBox(timberBoxes, -216, 3.65, 46, 33.6, 0.26, 33.6);
  pushBox(timberBoxes, -198.8, 3.1, 46, 2.6, 0.22, 10.0);
  pushBox(whiteBoxes, -199.5, 0.65, 36, 0.85, 0.72, 1.1);

  // Sakura-Sou 3-Storey Japanese Apartments (-328..-280, -36..36, exact roofY = 8.4)
  addRooftopMechanical(-304, 8.45, 0, 48, 72, false);
  // Iconic Japanese Danchi Exterior Balcony Walkways & Railings on 2F (y=3.6) and 3F (y=7.2) facing East (-279)
  for (const by of [3.65, 6.8]) {
    pushBox(concreteBoxes, -279.1, by, 0, 1.8, 0.24, 68.0);
    pushBox(darkSteelBoxes, -278.25, by + 0.95, 0, 0.12, 0.1, 68.0);
    pushBox(darkSteelBoxes, -278.25, by + 0.52, 0, 0.08, 0.08, 68.0);
    for (let bz = -32; bz <= 32; bz += 8) {
      pushBox(darkSteelBoxes, -278.25, by + 0.52, bz, 0.12, 0.92, 0.12);
    }
  }
  // Cylindrical Rooftop Water Tank Tower seated flush on Sakura-Sou roof (y = 8.4)
  titaniumCyls.push({ x: -312, y: 11.4, z: -18, sx: 4.2, sy: 4.4, sz: 4.2 });
  pushBox(darkSteelBoxes, -312, 9.1, -18, 3.6, 1.3, 3.6);

  // --- DISTRICT 8: CYBERIA INDUSTRIAL & TECH YARD (EAST — EXACT ROOFY = 4.2m!) ---
  // Mecha-Assembly Warehouse 01 (280..350, -110..-40, exact roofY = 4.2)
  for (const wz of [-96, -75, -54]) {
    sawtoothRoofs.push({ x: 315, y: 6.2, z: wz, sx: 68.0, sy: 3.9, sz: 19.5, ry: 0 });
  }
  pushBox(industrialBoxes, 277.6, 4.05, -75, 4.8, 0.45, 58.0);
  for (const lz of [-102, -84, -66, -48]) {
    pushBox(darkSteelBoxes, 275.6, 2.0, lz, 0.52, 4.0, 0.52);
  }
  // Overhead Industrial Coolant Pipe Bridge spanning Warehouse 01 <-> Substation 02 (x=315, z=-40..40, y=6.8)
  pushBox(darkSteelBoxes, 315, 6.8, 0, 5.2, 0.6, 80.0);
  titaniumCyls.push({ x: 313.6, y: 7.35, z: 0, sx: 0.85, sy: 80.0, sz: 0.85, rx: Math.PI / 2 });
  titaniumCyls.push({ x: 316.4, y: 7.35, z: 0, sx: 0.85, sy: 80.0, sz: 0.85, rx: Math.PI / 2 });
  for (const pz of [-20, 0, 20]) {
    pushBox(darkSteelBoxes, 312.6, 3.4, pz, 0.7, 6.8, 0.7);
    pushBox(darkSteelBoxes, 317.4, 3.4, pz, 0.7, 6.8, 0.7);
  }

  // Reactor Substation 02 (280..350, 40..110, exact roofY = 4.2) — Switchyard Gantries & Cooling Drums
  addRooftopMechanical(315, 4.25, 75, 70, 70, false);
  concreteCyls.push({ x: 300, y: 8.3, z: 62, sx: 14.0, sy: 8.1, sz: 14.0 });
  concreteCyls.push({ x: 330, y: 8.3, z: 88, sx: 14.0, sy: 8.1, sz: 14.0 });
  for (const gz of [52, 75, 98]) {
    pushBox(darkSteelBoxes, 274.5, 4.4, gz, 0.55, 8.8, 0.55);
    pushBox(darkSteelBoxes, 274.5, 8.6, gz, 5.5, 0.42, 0.42);
    pushBox(amberBoxes, 272.2, 8.0, gz, 0.35, 0.85, 0.35);
  }

  // --- DISTRICT 9: WATERFRONT PROMENADE & PIER PAVILION (SOUTH — EXACT ROOFY = 4.2m!) ---
  // Waterfront Pier Pavilion (-40..40, 255..295, exact roofY = 4.2) — Seated 100% FLUSH on roof deck!
  pushBox(darkSteelBoxes, 0, 4.42, 275, 83.2, 0.48, 43.2);
  pushBox(glassCanopyBoxes, 0, 4.78, 275, 78.0, 0.22, 38.0);
  for (let vx = -36; vx <= 36; vx += 12) {
    pushBox(titaniumBoxes, vx, 4.66, 275, 0.48, 0.56, 43.6);
  }
  // Structural Pavilion Sign Stanchions anchoring Waterfront Sign flush to roof slab (y=4.2..5.8)
  for (const wx of [-5.8, 0, 5.8]) {
    pushBox(darkSteelBoxes, wx, 5.1, 254.6, 0.36, 1.8, 0.36);
  }
  // Distant Steel Harbor Container Gantry Cranes on the Southern Bay Horizon (z = 355) — Braced Portal Frame!
  if (!lowTier) {
    for (const cx of [-130, -55, 55, 130]) {
      // Twin Front & Rear Heavy Steel Portal Legs grounded to y=0
      for (const lx of [-6.5, 6.5]) {
        for (const lz of [348, 362]) {
          pushBox(darkSteelBoxes, cx + lx, 16.5, lz, 1.65, 33.0, 1.65);
        }
        // Upper longitudinal girder tying front & rear legs together
        pushBox(titaniumBoxes, cx + lx, 22.0, 355, 1.4, 1.4, 15.6);
      }
      // Cross Portal Beam + Slim Cantilevered Port Boom (authentic port container crane silhouette!)
      pushBox(titaniumBoxes, cx, 22.0, 348, 14.5, 1.5, 1.4);
      pushBox(titaniumBoxes, cx, 22.0, 362, 14.5, 1.5, 1.4);
      pushBox(amberBoxes, cx, 32.5, 348, 4.2, 2.0, 38.0);
      // Tension stay cables from mast apex to boom tip
      pushBox(darkSteelBoxes, cx, 38.5, 355, 1.4, 12.0, 1.4);
      pushBox(darkSteelBoxes, cx, 38.0, 344, 0.36, 0.36, 24.0, 0, 0.46, 0);
      pushBox(darkSteelBoxes, cx, 38.0, 363, 0.36, 0.36, 18.0, 0, -0.52, 0);
    }
  }

  // --- DISTRICT 10: OUTER URBAN RING & 1999 MEGACITY SKYLINE ---
  let skylineTowerCount = 0;
  const midRingTowers: Array<[number, number, number, number, number]> = [
    [-150, -150, 24, 52, 24],
    [150, -150, 24, 56, 24],
    [-150, 150, 24, 48, 24],
    [150, 150, 24, 54, 24],
    [-240, -160, 24, 72, 24],
    [240, -160, 24, 78, 24],
  ];
  for (const [tx, tz, tw, th, td] of midRingTowers) {
    skylineTowerCount++;
    pushBox(curtainGlassBoxes, tx, 4.2 + th * 0.5, tz, tw * 0.86, th, td * 0.86);
    pushBox(concreteBoxes, tx, 4.2 + th + 4.0, tz, tw * 0.56, 8.0, td * 0.56);
    for (const [fx, fz] of [
      [-tw * 0.44, -td * 0.44],
      [tw * 0.44, -td * 0.44],
      [-tw * 0.44, td * 0.44],
      [tw * 0.44, td * 0.44],
    ]) {
      pushBox(titaniumBoxes, tx + fx, 4.2 + th * 0.5, tz + fz, 1.1, th + 2, 1.1);
    }
    titaniumCyls.push({ x: tx, y: 4.2 + th + 14.0, z: tz, sx: 0.45, sy: 12.0, sz: 0.45 });
    pushBox(redBeaconBoxes, tx, 4.2 + th + 20.4, tz, 0.7, 0.7, 0.7);
  }

  const rngSkyline = createSeededRng(199910);
  const horizonPositions: Array<[number, number]> = [
    [-420, -420],
    [420, -420],
    [-420, 420],
    [420, 420],
  ];
  const stepDist = lowTier ? 120 : 72;
  for (let d = -480; d <= 480; d += stepDist) {
    horizonPositions.push([d, -520]);
    horizonPositions.push([d, 520]);
    horizonPositions.push([-520, d]);
    horizonPositions.push([520, d]);
  }
  for (const [hx, hz] of horizonPositions) {
    skylineTowerCount++;
    const w = 26 + rngSkyline() * 24;
    const d = 26 + rngSkyline() * 24;
    const h = 48 + rngSkyline() * 88;
    pushBox(curtainGlassBoxes, hx, h * 0.5, hz, w, h, d);
    const cw = w * 0.64;
    const cd = d * 0.64;
    const ch = 12 + rngSkyline() * 22;
    pushBox(concreteBoxes, hx, h + ch * 0.5, hz, cw, ch, cd);
    if (h > 85) {
      titaniumCyls.push({ x: hx, y: h + ch + 9, z: hz, sx: 0.6, sy: 18, sz: 0.6 });
      pushBox(redBeaconBoxes, hx, h + ch + 18.4, hz, 0.85, 0.85, 0.85);
    }
  }

  // ============================================================================
  // 6. INTERIOR ARCHITECTURAL FRAMING (ALIGNED TO REAL 4.2m / 3.6m / 8.4m CEILINGS!)
  // ============================================================================
  for (const ceilY of [3.5, 7.7, 11.9]) {
    for (const bx of [-16, 0, 16]) {
      pushBox(darkSteelBoxes, bx, ceilY, 3, 0.5, 0.28, 28.0);
      pushBox(warmLightBoxes, bx, ceilY - 0.16, 3, 0.24, 0.07, 22.0);
    }
  }
  const interiorCeilings: Array<[number, number, number, number, number]> = [
    [-58, -28, 34, 42, 3.6],    // Akiba Retro Arcade
    [54, -28, 38, 42, 3.6],     // Neon-Tech Data Bank
    [-55, 46, 40, 42, 3.6],     // Synth-Hotel & VIP Club
    [55, 46, 40, 42, 3.6],      // Grand Skyrail Station
    [-126, -76, 34, 34, 3.6],   // Shinto Denki Superstore
    [-130, -27, 26, 24, 3.6],   // Cyber-Mart 24 Konbini
    [-80, -116, 26, 34, 3.55],  // Neo-Men Ramen Yokocho
    [0, -100, 48, 28, 3.6],     // North Cyber-Mall
    [130, -92, 42, 42, 3.6],    // Kagami Med-Tech Clinic
    [-130, 54, 38, 40, 3.6],    // Kabuki Karaoke Palace
    [0, 100, 48, 28, 3.6],      // South Tech-Bazaar
    [210, 60, 42, 40, 3.6],     // East Skyrail Platform 02
    [-216, -46, 26, 26, 3.15],  // Residential House A-01
    [-216, 46, 26, 26, 3.15],   // Residential Townhouse B-01
    [-304, 0, 40, 64, 7.8],     // Sakura-Sou Apartments
    [315, -75, 62, 62, 3.6],    // Mecha-Assembly Warehouse 01
    [315, 75, 62, 62, 3.6],     // Reactor Substation 02
    [0, 275, 72, 32, 3.6],      // Waterfront Pier Pavilion
  ];
  for (const [ix, iz, iw, id, iy] of interiorCeilings) {
    const beamCount = Math.max(2, Math.min(4, Math.round(id / 14)));
    for (let b = 0; b < beamCount; b++) {
      const frac = (b + 0.5) / beamCount - 0.5;
      const bz = iz + frac * (id * 0.78);
      pushBox(darkSteelBoxes, ix, iy, bz, iw * 0.88, 0.24, 0.36);
      pushBox(warmLightBoxes, ix, iy - 0.14, bz, iw * 0.6, 0.07, 0.22);
    }
  }

  // ============================================================================
  // 7. GROUNDED STREET INFRASTRUCTURE, TRANSIT SHELTERS & 1999 URBAN VEHICLES
  // ============================================================================
  // Metropolitan Twin-Arm Street Lamps along Grand Boulevard, Crosstown & Canal Promenade
  const addStreetLamp = (lx: number, lz: number, rotY = 0) => {
    pushBox(concreteBoxes, lx, 0.22, lz, 0.58, 0.44, 0.58);
    darkSteelCyls.push({ x: lx, y: 3.1, z: lz, sx: 0.18, sy: 5.8, sz: 0.18 });
    // Cantilevered luminaire arm extending over roadway
    const armX = lx + Math.cos(rotY) * 1.1;
    const armZ = lz - Math.sin(rotY) * 1.1;
    pushBox(darkSteelBoxes, armX, 5.92, armZ, 2.2, 0.12, 0.14, rotY);
    pushBox(warmLightBoxes, lx + Math.cos(rotY) * 1.95, 5.82, lz - Math.sin(rotY) * 1.95, 0.62, 0.1, 0.34, rotY);
  };
  const lampStep = lowTier ? 44 : 28;
  for (let z = -190; z <= -54; z += lampStep) {
    addStreetLamp(-18.6, z, 0);
    addStreetLamp(18.6, z, Math.PI);
  }
  for (let z = 60; z <= 188; z += lampStep) {
    addStreetLamp(-18.6, z, 0);
    addStreetLamp(18.6, z, Math.PI);
  }
  for (let x = -150; x <= 190; x += 48) {
    if (Math.abs(x) < 32) continue;
    addStreetLamp(x, -35.6, -Math.PI / 2);
    addStreetLamp(x, 37.6, Math.PI / 2);
    addStreetLamp(x, 217.5, Math.PI / 2);
  }

  // Tokyo Scramble Crossroads Traffic Signal Gantries (4 corners of z=-26 intersection)
  for (const [sx, sz, armDir] of [
    [-19.5, -35.2, 1],
    [19.5, -35.2, -1],
    [-19.5, -16.8, 1],
    [19.5, -16.8, -1],
  ] as const) {
    darkSteelCyls.push({ x: sx, y: 3.4, z: sz, sx: 0.24, sy: 6.8, sz: 0.24 });
    pushBox(darkSteelBoxes, sx + armDir * 3.8, 6.2, sz, 7.6, 0.18, 0.18);
    pushBox(darkSteelBoxes, sx + armDir * 5.2, 6.0, sz, 1.8, 0.56, 0.36);
    pushBox(cyanTrimBoxes, sx + armDir * 4.7, 6.0, sz + (sz < -26 ? 0.2 : -0.2), 0.26, 0.26, 0.06);
    pushBox(amberBoxes, sx + armDir * 5.2, 6.0, sz + (sz < -26 ? 0.2 : -0.2), 0.26, 0.26, 0.06);
    pushBox(redBeaconBoxes, sx + armDir * 5.7, 6.0, sz + (sz < -26 ? 0.2 : -0.2), 0.26, 0.26, 0.06);
  }

  // Grounded Japanese Vending / Gachapon Alcoves flush against real storefront walls
  const vendingClusters: Array<[number, number, number]> = [
    [-37.4, -14, Math.PI / 2],   // Akiba Arcade East Wall
    [-37.4, -11.8, Math.PI / 2],
    [-113.4, -22, Math.PI / 2],  // Cyber-Mart 24 Konbini
    [-113.4, -19.8, Math.PI / 2],
    [31.4, 34, -Math.PI / 2],    // Skyrail Station West Wall
    [31.4, 36.2, -Math.PI / 2],
    [-279.4, 14, Math.PI / 2],   // Sakura-Sou Apartments
    [-31.4, 34, Math.PI / 2],    // Synth-Hotel Wall
  ];
  for (const [vx, vz, vRot] of vendingClusters) {
    pushBox(whiteBoxes, vx, 1.05, vz, 1.15, 2.1, 0.85, vRot);
    pushBox(cyanTrimBoxes, vx + Math.sin(vRot) * 0.44, 1.32, vz + Math.cos(vRot) * 0.44, 0.92, 0.95, 0.06, vRot);
    pushBox(darkSteelBoxes, vx + Math.sin(vRot) * 0.44, 0.45, vz + Math.cos(vRot) * 0.44, 0.88, 0.36, 0.08, vRot);
    pushBox(contactShadows, vx, 0.024, vz, 1.8, 0.01, 1.4, vRot);
  }

  // Metropolitan Transit Bus / Taxi Shelters along Sidewalk Curbs (outside all spawns!)
  for (const [bx, bz, bRot] of [
    [-20.4, -64, Math.PI / 2],
    [20.4, -64, -Math.PI / 2],
    [-20.4, 68, Math.PI / 2],
    [20.4, 68, -Math.PI / 2],
  ] as const) {
    pushBox(darkSteelBoxes, bx, 2.65, bz, 5.2, 0.16, 2.1, bRot);
    pushBox(glassCanopyBoxes, bx, 2.6, bz, 4.8, 0.08, 1.8, bRot);
    pushBox(glassCanopyBoxes, bx - Math.sin(bRot) * 0.92, 1.35, bz - Math.cos(bRot) * 0.92, 4.6, 2.4, 0.08, bRot);
    pushBox(darkSteelBoxes, bx, 1.32, bz - 2.35, 0.14, 2.64, 0.14);
    pushBox(darkSteelBoxes, bx, 1.32, bz + 2.35, 0.14, 2.64, 0.14);
    // Steel Transit Bench
    pushBox(titaniumBoxes, bx - Math.sin(bRot) * 0.35, 0.5, bz - Math.cos(bRot) * 0.35, 3.2, 0.12, 0.52, bRot);
    pushBox(contactShadows, bx, 0.024, bz, 5.8, 0.01, 2.6, bRot);
  }

  // Street Electrical Transformer Cabinets & Protective Bollards
  for (const [ex, ez] of [
    [-22, -48],
    [22, -48],
    [-22, 56],
    [22, 56],
    [-162, -16],
    [244, -16],
    [244, 38],
  ]) {
    pushBox(concreteBoxes, ex, 0.12, ez, 2.0, 0.24, 1.3);
    pushBox(industrialBoxes, ex, 0.92, ez, 1.7, 1.36, 1.0);
    pushBox(amberBoxes, ex, 1.25, ez + 0.52, 0.42, 0.24, 0.05);
    pushBox(contactShadows, ex, 0.024, ez, 2.5, 0.01, 1.8);
  }

  // Old Cyberia Suburban Concrete Utility Poles & Cross-Arms (Iconic late-1990s Japan residential streetscape)
  for (const pz of [-95, -55, -15, 25, 65, 105]) {
    concreteCyls.push({ x: -193, y: 4.5, z: pz, sx: 0.32, sy: 9.0, sz: 0.32 });
    pushBox(darkSteelBoxes, -193, 8.2, pz, 2.4, 0.16, 0.18);
    pushBox(darkSteelBoxes, -193, 7.5, pz, 1.8, 0.14, 0.16);
    // Transformer drum hanging on alternate poles
    if (Math.abs(pz) % 30 === 5) {
      titaniumCyls.push({ x: -193.55, y: 6.4, z: pz, sx: 0.56, sy: 0.95, sz: 0.56 });
    }
  }

  // Grounded Multi-Part 1999 Cyber-Kei Service Vans & Metropolitan Sedans parked neatly along Curb Bays
  // (Placed strictly along curb strips, well clear of all spawns, intersections, and combat lanes!)
  const parkedVehicles: Array<{ x: number; z: number; ry: number; isVan: boolean }> = [
    { x: -14.8, z: -72, ry: 0, isVan: false },
    { x: 14.8, z: -60, ry: Math.PI, isVan: true },
    { x: -14.8, z: 62, ry: 0, isVan: true },
    { x: 14.8, z: 74, ry: Math.PI, isVan: false },
    { x: -168.5, z: -48, ry: 0, isVan: true },
    { x: -168.5, z: 44, ry: Math.PI, isVan: false },
    { x: 251.0, z: -64, ry: 0, isVan: true },
    { x: 251.0, z: 64, ry: Math.PI, isVan: true },
    { x: -76, z: 201.5, ry: Math.PI / 2, isVan: false },
    { x: 76, z: 201.5, ry: -Math.PI / 2, isVan: false },
  ];
  for (const v of parkedVehicles) {
    const len = v.isVan ? 4.4 : 4.55;
    const wid = 1.86;
    const bodyH = v.isVan ? 0.92 : 0.72;
    const cabinH = v.isVan ? 0.88 : 0.56;
    const cabinLen = v.isVan ? 3.55 : 2.35;
    // Lower Chassis Body resting firmly above wheels
    pushBox(vehicleBodies, v.x, 0.32 + bodyH * 0.5, v.z, wid, bodyH, len, v.ry);
    // Upper Greenhouse Cabin & Tinted Glazing
    pushBox(vehicleCabins, v.x, 0.32 + bodyH + cabinH * 0.45, v.z, wid * 0.88, cabinH, cabinLen, v.ry);
    pushBox(vehicleBodies, v.x, 0.32 + bodyH + cabinH * 0.9, v.z, wid * 0.84, 0.1, cabinLen * 0.92, v.ry);
    // Grounded Contact Shadow & 4 Wheel Hubs
    pushBox(contactShadows, v.x, 0.025, v.z, wid + 0.9, 0.01, len + 0.9, v.ry);
    const cosR = Math.cos(v.ry);
    const sinR = Math.sin(v.ry);
    for (const [wx, wz] of [
      [-wid * 0.45, -len * 0.31],
      [wid * 0.45, -len * 0.31],
      [-wid * 0.45, len * 0.31],
      [wid * 0.45, len * 0.31],
    ]) {
      const gx = v.x + wx * cosR + wz * sinR;
      const gz = v.z - wx * sinR + wz * cosR;
      pushBox(darkSteelBoxes, gx, 0.31, gz, 0.32, 0.62, 0.62, v.ry);
    }
    // Headlights & Taillights
    const fz = len * 0.5 + 0.02;
    pushBox(warmLightBoxes, v.x + fz * sinR, 0.68, v.z + fz * cosR, wid * 0.78, 0.18, 0.06, v.ry);
    pushBox(redBeaconBoxes, v.x - fz * sinR, 0.68, v.z - fz * cosR, wid * 0.78, 0.16, 0.06, v.ry);
  }

  // ============================================================================
  // 8. MATERIALIZE ALL GPU-INSTANCED ARCHITECTURAL BATCHES
  // ============================================================================
  const batches: Array<THREE.InstancedMesh | null> = [
    pushInstancedBatch(root, 'cyberia_concrete_arch', unitBox, concreteMat, concreteBoxes, false, true),
    pushInstancedBatch(root, 'cyberia_dark_steel', unitBox, darkSteelMat, darkSteelBoxes, false, true),
    pushInstancedBatch(root, 'cyberia_titanium_trim', unitBox, brushedTitaniumMat, titaniumBoxes, false, true),
    pushInstancedBatch(root, 'cyberia_curtain_glass', unitBox, curtainGlassMat, curtainGlassBoxes, false, true),
    pushInstancedBatch(root, 'cyberia_glass_canopies', unitBox, glassCanopyMat, glassCanopyBoxes, false, false),
    pushInstancedBatch(root, 'cyberia_industrial_clad', unitBox, industrialWallMat, industrialBoxes, false, true),
    pushInstancedBatch(root, 'cyberia_timber_eaves', unitBox, warmTimberMat, timberBoxes, false, true),
    pushInstancedBatch(root, 'cyberia_white_fascia', unitBox, paintedWhiteMat, whiteBoxes, false, true),
    pushInstancedBatch(root, 'cyberia_safety_amber', unitBox, safetyAmberMat, amberBoxes, false, true),
    pushInstancedBatch(root, 'cyberia_warm_lights', unitBox, emissiveWarmMat, warmLightBoxes, false, false),
    pushInstancedBatch(root, 'cyberia_cyan_trim', unitBox, emissiveCyanTrimMat, cyanTrimBoxes, false, false),
    pushInstancedBatch(root, 'cyberia_red_beacons', unitBox, emissiveRedBeaconMat, redBeaconBoxes, false, false),
    pushInstancedBatch(root, 'cyberia_steel_cyls', unitCyl, darkSteelMat, darkSteelCyls, false, true),
    pushInstancedBatch(root, 'cyberia_titanium_cyls', unitCyl, brushedTitaniumMat, titaniumCyls, false, true),
    pushInstancedBatch(root, 'cyberia_concrete_cyls', unitCyl, concreteMat, concreteCyls, false, true),
    pushInstancedBatch(root, 'cyberia_kawara_roofs', pitchedPrismGeo, kawaraRoofMat, kawaraGables, false, true),
    pushInstancedBatch(root, 'cyberia_sawtooth_roofs', sawtoothPrismGeo, industrialWallMat, sawtoothRoofs, false, true),
    pushInstancedBatch(root, 'cyberia_road_white', unitBox, roadLineMat, roadWhiteStripes, false, false),
    pushInstancedBatch(root, 'cyberia_road_yellow', unitBox, roadYellowLineMat, roadYellowStripes, false, false),
    pushInstancedBatch(root, 'cyberia_vehicle_bodies', unitBox, vehicleBodyMat, vehicleBodies, false, true),
    pushInstancedBatch(root, 'cyberia_vehicle_cabins', unitBox, vehicleGlassMat, vehicleCabins, false, false),
    pushInstancedBatch(root, 'cyberia_contact_shadows', unitBox, contactShadowMat, contactShadows, false, false),
  ];

  let instancedMeshCount = 0;
  for (const m of batches) {
    if (m) {
      disposables.push(m);
      instancedMeshCount++;
    }
  }

  arenaGroup.add(root);

  return {
    instancedMeshCount,
    skyrailPierCount,
    canalBridgeCount: canalBridges.length,
    parkedVehicleCount: parkedVehicles.length,
    skylineTowerCount,
  };
}

/** Unit symmetric pitched gable roof prism (width 1 along X, height 1 along Y, length 1 along Z). */
function createGableRoofPrismGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0, 0.5);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  return geo;
}

/** Unit industrial sawtooth skylight roof prism (width 1 along X, height 1 along Y, length 1 along Z). */
function createSawtoothRoofGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.5);
  shape.lineTo(-0.5, -0.5);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  return geo;
}
