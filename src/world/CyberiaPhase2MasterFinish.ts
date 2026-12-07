import * as THREE from 'three';

interface InstanceSpec {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

function addInstancedBoxBatch(
  parent: THREE.Group,
  name: string,
  material: THREE.Material,
  items: InstanceSpec[],
  disposables: Array<{ dispose: () => void }>
): THREE.InstancedMesh | null {
  if (items.length === 0) return null;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, items.length);
  mesh.name = name;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    dummy.scale.set(Math.max(0.02, it.sx), Math.max(0.02, it.sy), Math.max(0.02, it.sz));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  disposables.push(geo, mesh);
  return mesh;
}

export interface CyberiaPhase2Summary {
  towerInteriorPropsCount: number;
  rooftopHvacUnitsCount: number;
  streetMicroDetailsCount: number;
  districtAccentLightsCount: number;
  animatedLandmarksCount: number;
}

/**
 * NEO-CYBERIA 1999 — Phase 2 Atmospheric & Master Finishing Pass.
 * Builds strictly on top of Phase 1 architecture without altering any gameplay colliders,
 * spawn coordinates, clearances, or map dimensions.
 *
 * Adds:
 * 1. Distinct interior visual identities across Tower 01's 4 floors (Lobby, Security/Servers,
 *    Executive Command Holo-Room, Rooftop Comms & Helipad).
 * 2. Rooftop mechanical clusters (HVAC chillers, dish housings, perimeter aviation beacons).
 * 3. Weathered urban street micro-details (vending kiosks, utility cabinets, curb bollards,
 *    storm drain grates) along primary combat corridors.
 * 4. District-keyed atmospheric lighting & controlled rotating holo-rings / city mist motes.
 */
export function buildCyberiaPhase2MasterFinish(
  arenaGroup: THREE.Group,
  animatedLights: THREE.Object3D[],
  disposables: Array<{ dispose: () => void }>
): CyberiaPhase2Summary {
  const phase2Group = new THREE.Group();
  phase2Group.name = 'cyberia_phase2_master_finish';

  // Shared PBR Materials
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1a2232,
    roughness: 0.48,
    metalness: 0.72,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.36,
    metalness: 0.8,
  });
  const warmTimberDeskMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c26,
    roughness: 0.62,
    metalness: 0.14,
  });
  const cyanEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.45,
    roughness: 0.2,
    metalness: 0.35,
  });
  const amberEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.35,
  });
  const crimsonBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.65,
    roughness: 0.2,
    metalness: 0.25,
  });
  const holoGlassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.42,
    roughness: 0.12,
    metalness: 0.2,
    depthWrite: false,
  });

  disposables.push(
    darkMetalMat,
    brushedSteelMat,
    warmTimberDeskMat,
    cyanEmissiveMat,
    amberEmissiveMat,
    crimsonBeaconMat,
    holoGlassMat
  );

  const darkBoxes: InstanceSpec[] = [];
  const steelBoxes: InstanceSpec[] = [];
  const timberBoxes: InstanceSpec[] = [];
  const cyanBoxes: InstanceSpec[] = [];
  const amberBoxes: InstanceSpec[] = [];
  const beaconBoxes: InstanceSpec[] = [];

  // --------------------------------------------------------------------------
  // 1. TOWER 01 — 4 DISTINCT FLOOR INTERIOR ENVIRONMENTS (Center x=0, z=0)
  // Carefully positioned away from stairwell & ramp pathways to never obstruct movement.
  // --------------------------------------------------------------------------
  let towerInteriorPropsCount = 0;

  // Floor 1 (y=0): Lobby Reception Desk, Directory Kiosks & Waiting Benches
  timberBoxes.push(
    { x: 0, y: 0.56, z: -7.8, sx: 4.8, sy: 1.12, sz: 1.1 },
    { x: -6.8, y: 0.28, z: 6.4, sx: 2.6, sy: 0.56, sz: 0.72 },
    { x: 6.8, y: 0.28, z: 6.4, sx: 2.6, sy: 0.56, sz: 0.72 }
  );
  cyanBoxes.push(
    { x: 0, y: 1.15, z: -7.8, sx: 4.9, sy: 0.06, sz: 1.16 },
    { x: -3.2, y: 1.4, z: -7.8, sx: 0.52, sy: 2.1, sz: 0.18 },
    { x: 3.2, y: 1.4, z: -7.8, sx: 0.52, sy: 2.1, sz: 0.18 }
  );
  towerInteriorPropsCount += 6;

  // Floor 2 (y=4.2): Security & Server Operations — Perimeter Rack Arrays + Console
  for (const sx of [-7.6, 7.6]) {
    for (const sz of [-5.2, -2.0, 2.0, 5.2]) {
      darkBoxes.push({ x: sx, y: 5.35, z: sz, sx: 0.9, sy: 2.2, sz: 1.45 });
      cyanBoxes.push({ x: sx + (sx < 0 ? 0.47 : -0.47), y: 5.8, z: sz, sx: 0.05, sy: 0.14, sz: 1.1 });
      amberBoxes.push({ x: sx + (sx < 0 ? 0.47 : -0.47), y: 5.2, z: sz, sx: 0.05, sy: 0.1, sz: 1.1 });
      towerInteriorPropsCount += 3;
    }
  }

  // Floor 3 (y=8.2): Executive Command War Room — Central Tactical Holo-Table + Glass Mullions
  darkBoxes.push({ x: 0, y: 8.68, z: 0, sx: 3.2, sy: 0.96, sz: 2.2 });
  cyanBoxes.push({ x: 0, y: 9.18, z: 0, sx: 3.0, sy: 0.06, sz: 2.0 });
  const warRoomHolo = new THREE.Group();
  warRoomHolo.name = 'cyberia_tower01_holo_table';
  warRoomHolo.position.set(0, 9.65, 0);
  warRoomHolo.userData = { animType: 'spin_y', speed: 0.55 };
  const holoRingGeo = new THREE.TorusGeometry(0.95, 0.045, 8, 28);
  const holoInnerGeo = new THREE.CylinderGeometry(0.28, 0.42, 0.72, 8);
  const holoRing = new THREE.Mesh(holoRingGeo, holoGlassMat);
  holoRing.rotation.x = Math.PI / 2;
  const holoSpire = new THREE.Mesh(holoInnerGeo, holoGlassMat);
  warRoomHolo.add(holoRing, holoSpire);
  phase2Group.add(warRoomHolo);
  animatedLights.push(warRoomHolo);
  disposables.push(holoRingGeo, holoInnerGeo);
  towerInteriorPropsCount += 4;

  // Floor 4 (y=12.2): Rooftop Comms & Helipad Perimeter Beacons + Rotating Telemetry Dish
  for (const [bx, bz] of [
    [-7.2, -7.2],
    [7.2, -7.2],
    [-7.2, 7.2],
    [7.2, 7.2],
  ] as const) {
    steelBoxes.push({ x: bx, y: 12.55, z: bz, sx: 0.42, sy: 0.7, sz: 0.42 });
    beaconBoxes.push({ x: bx, y: 12.98, z: bz, sx: 0.26, sy: 0.18, sz: 0.26 });
    towerInteriorPropsCount += 2;
  }
  const roofCommsMast = new THREE.Group();
  roofCommsMast.name = 'cyberia_tower01_comms_radar';
  roofCommsMast.position.set(6.8, 14.2, -6.8);
  roofCommsMast.userData = { animType: 'radar_sweep', speed: 0.85 };
  const dishGeo = new THREE.BoxGeometry(1.8, 0.48, 0.18);
  const mastGeo = new THREE.CylinderGeometry(0.14, 0.18, 2.2, 8);
  const dishMesh = new THREE.Mesh(dishGeo, brushedSteelMat);
  dishMesh.position.set(0, 0.8, 0);
  const mastMesh = new THREE.Mesh(mastGeo, darkMetalMat);
  mastMesh.position.set(0, -0.2, 0);
  roofCommsMast.add(dishMesh, mastMesh);
  phase2Group.add(roofCommsMast);
  animatedLights.push(roofCommsMast);
  disposables.push(dishGeo, mastGeo);

  // --------------------------------------------------------------------------
  // 2. ROOFTOP MECHANICAL CLUSTERS & AVIATION BEACONS ON MAJOR DISTRICT BUILDINGS
  // --------------------------------------------------------------------------
  const rooftopAnchors: Array<[number, number, number]> = [
    [-64, 15.6, -42],
    [64, 15.6, -34],
    [-58, 13.6, 52],
    [62, 13.6, 56],
    [-112, 18.6, -88],
    [116, 18.6, -92],
    [-118, 17.6, 86],
    [114, 17.6, 94],
    [-165, 22.4, -22],
    [168, 22.4, 24],
    [0, 19.4, -148],
    [0, 19.4, 152],
  ];
  let rooftopHvacUnitsCount = 0;
  for (const [rx, ry, rz] of rooftopAnchors) {
    // HVAC chiller housing + condenser louver grille + aviation warning mast
    steelBoxes.push(
      { x: rx - 2.1, y: ry + 0.9, z: rz, sx: 3.4, sy: 1.8, sz: 2.4 },
      { x: rx + 2.3, y: ry + 0.65, z: rz + 0.4, sx: 2.2, sy: 1.3, sz: 2.0 }
    );
    darkBoxes.push(
      { x: rx - 2.1, y: ry + 1.88, z: rz, sx: 2.8, sy: 0.16, sz: 1.8 },
      { x: rx + 4.2, y: ry + 2.1, z: rz - 1.2, sx: 0.22, sy: 4.2, sz: 0.22 }
    );
    beaconBoxes.push({ x: rx + 4.2, y: ry + 4.35, z: rz - 1.2, sx: 0.36, sy: 0.36, sz: 0.36 });
    rooftopHvacUnitsCount += 3;
  }

  // --------------------------------------------------------------------------
  // 3. WEATHERED URBAN STREET MICRO-DETAILS (Curbside — Never Blocking Lanes)
  // --------------------------------------------------------------------------
  let streetMicroDetailsCount = 0;
  // Illuminated cyber vending kiosks & electrical utility cabinets tucked along outer curbs (x = ±21.2)
  for (const zPos of [-115, -82, -46, 46, 82, 118]) {
    for (const side of [-1, 1]) {
      const kx = side * 21.4;
      darkBoxes.push({ x: kx, y: 1.15, z: zPos, sx: 1.1, sy: 2.3, sz: 1.7 });
      if (zPos % 2 === 0) {
        cyanBoxes.push({ x: kx - side * 0.58, y: 1.32, z: zPos, sx: 0.06, sy: 1.25, sz: 1.25 });
      } else {
        amberBoxes.push({ x: kx - side * 0.58, y: 1.32, z: zPos, sx: 0.06, sy: 1.25, sz: 1.25 });
      }
      // Flanking steel safety bollards
      steelBoxes.push(
        { x: kx - side * 0.85, y: 0.45, z: zPos - 1.15, sx: 0.22, sy: 0.9, sz: 0.22 },
        { x: kx - side * 0.85, y: 0.45, z: zPos + 1.15, sx: 0.22, sy: 0.9, sz: 0.22 }
      );
      streetMicroDetailsCount += 4;
    }
  }

  // Ground-flush drainage grates along boulevard gutters (y = 0.025, zero Z-fighting)
  for (let z = -150; z <= 150; z += 30) {
    darkBoxes.push(
      { x: -16.8, y: 0.025, z, sx: 0.95, sy: 0.03, sz: 1.6 },
      { x: 16.8, y: 0.025, z, sx: 0.95, sy: 0.03, sz: 1.6 }
    );
    streetMicroDetailsCount += 2;
  }

  // Finalize all instanced batches
  addInstancedBoxBatch(phase2Group, 'CYBERIA_P2_DARK_METAL', darkMetalMat, darkBoxes, disposables);
  addInstancedBoxBatch(phase2Group, 'CYBERIA_P2_BRUSHED_STEEL', brushedSteelMat, steelBoxes, disposables);
  addInstancedBoxBatch(phase2Group, 'CYBERIA_P2_TIMBER_INTERIOR', warmTimberDeskMat, timberBoxes, disposables);
  addInstancedBoxBatch(phase2Group, 'CYBERIA_P2_CYAN_GLOW', cyanEmissiveMat, cyanBoxes, disposables);
  addInstancedBoxBatch(phase2Group, 'CYBERIA_P2_AMBER_GLOW', amberEmissiveMat, amberBoxes, disposables);
  addInstancedBoxBatch(phase2Group, 'CYBERIA_P2_AVIATION_BEACONS', crimsonBeaconMat, beaconBoxes, disposables);

  // --------------------------------------------------------------------------
  // 4. ROTATING SKYLINE HOLOGRAPHIC CROWN RING OVER SCRAMBLE PLAZA
  // --------------------------------------------------------------------------
  const skyCrown = new THREE.Group();
  skyCrown.name = 'cyberia_scramble_holo_crown';
  skyCrown.position.set(0, 26.5, 0);
  skyCrown.userData = { animType: 'spin_y', speed: 0.28 };
  const crownOuterGeo = new THREE.TorusGeometry(11.5, 0.16, 8, 40);
  const crownInnerGeo = new THREE.TorusGeometry(8.4, 0.1, 8, 32);
  const crownOuter = new THREE.Mesh(crownOuterGeo, cyanEmissiveMat);
  crownOuter.rotation.x = Math.PI / 2;
  const crownInner = new THREE.Mesh(crownInnerGeo, amberEmissiveMat);
  crownInner.rotation.x = Math.PI / 2;
  skyCrown.add(crownOuter, crownInner);
  phase2Group.add(skyCrown);
  animatedLights.push(skyCrown);
  disposables.push(crownOuterGeo, crownInnerGeo);

  // --------------------------------------------------------------------------
  // 5. DISTRICT-KEYED ATMOSPHERIC LOCAL POINT LIGHTS (5 unshadowed lights — GPU & mobile safe)
  // --------------------------------------------------------------------------
  const districtLights: Array<{ name: string; color: number; intensity: number; distance: number; pos: [number, number, number] }> = [
    { name: 'cyberia_light_central_plaza', color: 0x38bdf8, intensity: 2.6, distance: 72, pos: [0, 14, 0] },
    { name: 'cyberia_light_shinto_market', color: 0xf59e0b, intensity: 2.2, distance: 64, pos: [-66, 10, -40] },
    { name: 'cyberia_light_databank_east', color: 0x22d3ee, intensity: 2.1, distance: 64, pos: [65, 10, -28] },
    { name: 'cyberia_light_waterfront_canal', color: 0x0ea5e9, intensity: 1.9, distance: 70, pos: [-56, 9, 54] },
    { name: 'cyberia_light_skyrail_station', color: 0xf43f5e, intensity: 2.0, distance: 68, pos: [60, 10, 56] },
  ];
  for (const dl of districtLights) {
    const pt = new THREE.PointLight(dl.color, dl.intensity, dl.distance, 1.45);
    pt.name = dl.name;
    pt.position.set(dl.pos[0], dl.pos[1], dl.pos[2]);
    phase2Group.add(pt);
  }

  // --------------------------------------------------------------------------
  // 6. SUBTLE NOCTURNAL CITY ATMOSPHERE MOTES (Controlled Drift — Never Obscures Sightlines)
  // --------------------------------------------------------------------------
  const mistCount = 84;
  const mistPos = new Float32Array(mistCount * 3);
  const mistSeeds = new Float32Array(mistCount);
  let seed = 199907;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < mistCount; i++) {
    mistPos[i * 3] = (nextRand() - 0.5) * 260;
    mistPos[i * 3 + 1] = 2.0 + nextRand() * 22.0;
    mistPos[i * 3 + 2] = (nextRand() - 0.5) * 260;
    mistSeeds[i] = nextRand();
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.24,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  mistPoints.name = 'CYBERIA_ATMOSPHERE_MOTES';
  mistPoints.frustumCulled = false;
  mistPoints.userData = {
    animType: 'desert_dust',
    seeds: mistSeeds,
    windSpeedX: 1.35,
    boundX: 130,
  };
  phase2Group.add(mistPoints);
  animatedLights.push(mistPoints);
  disposables.push(mistGeo, mistMat);

  arenaGroup.add(phase2Group);

  return {
    towerInteriorPropsCount,
    rooftopHvacUnitsCount,
    streetMicroDetailsCount,
    districtAccentLightsCount: districtLights.length,
    animatedLandmarksCount: 4, // holo table, comms radar, skyline crown, atmosphere motes
  };
}
