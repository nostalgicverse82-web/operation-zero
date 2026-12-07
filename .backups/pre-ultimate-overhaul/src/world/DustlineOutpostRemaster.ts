import * as THREE from 'three';
import type { ArenaMapDefinition } from '../../shared/mapData';
import {
  createAtmosphericSkyDome,
  createDesertSandGroundTextures,
  createMilitaryContainerTextures,
  createMilitarySignTexture,
  createSandbagWeaveTexture,
  createSeededRng,
  createSharedContactShadowTexture,
  createWeatheredDesertConcreteTextures,
  InstanceTransform,
  MapTextureOptions,
  pushInstancedBatch,
} from './MapEnvironmentTextures';

/**
 * Canonical scale standards for DUSTLINE OUTPOST anchored to the 1.80m operator.
 */
export const DUSTLINE_SCALE_STANDARDS = {
  operatorHeightM: 1.80,
  eyeHeightM: 1.60,
  sandbagParapetHeightM: 1.20,
  bunkerLowCoverHeightM: 1.30,
  ridgeElevationM: 3.20,
  ridgeRailingHeightM: 1.05,
  watchtowerDeckElevationM: 2.20,
  watchtowerRadarHeightM: 9.60,
  vehicleLengthM: 5.10,
  vehicleWidthM: 2.28,
  vehicleHeightM: 2.05,
} as const;

/**
 * Builds a grounded multi-part Armored Military Utility Vehicle (12+ components,
 * scale ~5.1m × 2.3m × 2.05m relative to 1.80m operator).
 * Placed strictly outside combat routes & spawn zones.
 */
function buildMilitaryUtilityVehicle(
  parent: THREE.Object3D,
  x: number,
  z: number,
  yaw: number,
  mats: {
    armorTan: THREE.Material;
    armorOlive: THREE.Material;
    darkSteel: THREE.Material;
    rubber: THREE.Material;
    cabGlass: THREE.Material;
    headlight: THREE.Material;
    taillight: THREE.Material;
  },
  useOlive = false
): void {
  const g = new THREE.Group();
  g.name = 'DUSTLINE_MILITARY_UTILITY_VEHICLE';
  g.position.set(x, 0, z);
  g.rotation.y = yaw;

  const bodyMat = useOlive ? mats.armorOlive : mats.armorTan;

  // Armored lower chassis + wheel wells
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.56, 4.95), mats.darkSteel);
  chassis.position.set(0, 0.68, 0);
  g.add(chassis);

  // Sloped armored engine hood (front +Z)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.58, 1.55), bodyMat);
  hood.position.set(0, 1.12, 1.52);
  g.add(hood);

  // Hood grille intake + heavy steel bull-bar bumper
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 0.08), mats.darkSteel);
  grille.position.set(0, 1.08, 2.31);
  g.add(grille);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.24, 0.28), mats.darkSteel);
  bumper.position.set(0, 0.64, 2.52);
  g.add(bumper);

  // Armored crew cab + dark tinted split windshield + side windows
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.88, 1.92), bodyMat);
  cab.position.set(0, 1.56, -0.05);
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.42, 0.10), mats.cabGlass);
  windshield.position.set(0, 1.66, 0.90);
  windshield.rotation.x = -0.22;
  g.add(windshield);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.36, 1.44), mats.cabGlass);
  sideWin.position.set(0, 1.66, -0.05);
  g.add(sideWin);

  // Roof tactical hatch turret ring & radio whip antenna
  const roofRing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.50, 0.18, 14), mats.darkSteel);
  roofRing.position.set(0, 2.08, -0.1);
  g.add(roofRing);

  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 2.15, 6), mats.darkSteel);
  whip.position.set(-0.92, 2.45, -2.18);
  g.add(whip);

  // Rear flatbed cargo bay with armored side rails + tarped equipment crate
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.56, 1.48), bodyMat);
  bed.position.set(0, 1.18, -1.72);
  g.add(bed);

  const cargoPack = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.46, 1.05), mats.armorOlive);
  cargoPack.position.set(0, 1.64, -1.68);
  g.add(cargoPack);

  // 4 Heavy Off-Road Wheels with Recessed Alloy Hubs (resting cleanly at y=0)
  const tireGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.36, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.39, 10);
  hubGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-1.08, 1.56],
    [1.08, 1.56],
    [-1.08, -1.56],
    [1.08, -1.56],
  ]) {
    const tire = new THREE.Mesh(tireGeo, mats.rubber);
    tire.position.set(wx, 0.49, wz);
    g.add(tire);
    const hub = new THREE.Mesh(hubGeo, bodyMat);
    hub.position.set(wx, 0.49, wz);
    g.add(hub);
  }

  // Rear spare tire mounted on tailgate
  const spare = new THREE.Mesh(tireGeo, mats.rubber);
  spare.rotation.y = Math.PI / 2;
  spare.position.set(0, 1.24, -2.56);
  g.add(spare);

  // Headlights & taillights
  const lampGeo = new THREE.BoxGeometry(0.26, 0.16, 0.08);
  for (const lx of [-0.74, 0.74]) {
    const hl = new THREE.Mesh(lampGeo, mats.headlight);
    hl.position.set(lx, 1.04, 2.33);
    g.add(hl);
    const tl = new THREE.Mesh(lampGeo, mats.taillight);
    tl.position.set(lx, 1.02, -2.47);
    g.add(tl);
  }

  parent.add(g);
}

/**
 * Complete 3D Environmental Ascension Reconstruction of `DUSTLINE OUTPOST` (`120m × 120m`).
 *
 * STRICT GUARANTEES:
 *  - Preserves 100% of `DUSTLINE_OUTPOST_MAP` colliders, cover heights, ramp geometry,
 *    slide-under clearance (`1.3m`), and all 10 spawn positions 1:1.
 *  - Transforms the arena into an open sunlit arid desert military combat installation
 *    with extended desert dunes/mesas beyond the perimeter, fortified watchtower with
 *    rotating radar dish, weathered bunkers, sandbag emplacements, military utility
 *    vehicles outside combat lanes, diesel power generators, and drifting desert dust.
 */
export function buildDustlineOutpostRemaster(
  root: THREE.Group,
  map: ArenaMapDefinition,
  isLowTier: boolean,
  isSoftwareGl: boolean,
  disposables?: Array<{ dispose: () => void }>,
  animatedLights?: THREE.Object3D[],
  texOpts?: MapTextureOptions
): THREE.Group {
  const dustGroup = new THREE.Group();
  dustGroup.name = 'DUSTLINE_OUTPOST_REMASTER_KIT';
  const halfX = map.sizeX * 0.5; // 60m
  const halfZ = map.sizeZ * 0.5; // 60m
  const rng = createSeededRng(202607);

  // ============================================================================
  // 1. OPEN SUNLIT DESERT SKY DOME & SHARED PBR MATERIALS
  // ============================================================================
  const skyDome = createAtmosphericSkyDome('desert_daylight', 340);
  dustGroup.add(skyDome.mesh);
  if (disposables) {
    disposables.push(skyDome.geometry, skyDome.material);
    if (skyDome.texture) disposables.push(skyDome.texture);
  }

  const sandMaps = createDesertSandGroundTextures(texOpts);
  const concreteMaps = createWeatheredDesertConcreteTextures(texOpts);
  const oliveContainerMaps = createMilitaryContainerTextures('#4d573e', 'US-07 // ORDNANCE', texOpts);
  const tanContainerMaps = createMilitaryContainerTextures('#8c7552', 'SEC-04 // LOGISTICS', texOpts);
  const sandbagTex = createSandbagWeaveTexture(texOpts);
  const contactShadowTex = createSharedContactShadowTexture();

  if (disposables) {
    for (const t of [
      sandMaps.colorMap,
      sandMaps.bumpMap,
      concreteMaps.colorMap,
      concreteMaps.bumpMap,
      oliveContainerMaps.colorMap,
      oliveContainerMaps.bumpMap,
      tanContainerMaps.colorMap,
      tanContainerMaps.bumpMap,
      sandbagTex,
      contactShadowTex,
    ]) {
      if (t) disposables.push(t);
    }
  }

  const desertSandMat = new THREE.MeshStandardMaterial({
    color: 0xd9c29e,
    ...(sandMaps.colorMap ? { map: sandMaps.colorMap } : {}),
    ...(sandMaps.bumpMap ? { bumpMap: sandMaps.bumpMap, bumpScale: 0.04 } : {}),
    roughness: 0.94,
    metalness: 0.02,
  });

  const distantDuneMat = new THREE.MeshStandardMaterial({
    color: 0xc29e72,
    roughness: 0.96,
    metalness: 0.0,
  });

  const sandstoneMesaMat = new THREE.MeshStandardMaterial({
    color: 0x9b744f,
    roughness: 0.94,
    metalness: 0.04,
  });

  const desertRockMat = new THREE.MeshStandardMaterial({
    color: 0x7c6148,
    roughness: 0.92,
    metalness: 0.06,
  });

  const weatheredConcreteMat = new THREE.MeshStandardMaterial({
    color: 0xcbbba4,
    ...(concreteMaps.colorMap ? { map: concreteMaps.colorMap } : {}),
    ...(concreteMaps.bumpMap ? { bumpMap: concreteMaps.bumpMap, bumpScale: 0.032 } : {}),
    roughness: 0.88,
    metalness: 0.06,
  });

  const armorTanMat = new THREE.MeshStandardMaterial({
    color: 0xa68f68,
    roughness: 0.64,
    metalness: 0.24,
  });

  const armorOliveMat = new THREE.MeshStandardMaterial({
    color: 0x4b553b,
    roughness: 0.62,
    metalness: 0.28,
  });

  const darkWeatheredSteelMat = new THREE.MeshStandardMaterial({
    color: 0x35322e,
    roughness: 0.54,
    metalness: 0.68,
  });

  const rustedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x6b4730,
    roughness: 0.72,
    metalness: 0.48,
  });

  const timberCribbingMat = new THREE.MeshStandardMaterial({
    color: 0x6c5238,
    roughness: 0.86,
    metalness: 0.06,
  });

  const sandbagMat = new THREE.MeshStandardMaterial({
    color: 0xc8b48e,
    ...(sandbagTex ? { map: sandbagTex } : {}),
    roughness: 0.92,
    metalness: 0.02,
  });

  const camoTarpMat = new THREE.MeshStandardMaterial({
    color: 0x9c8862,
    roughness: 0.88,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const containerOliveMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    ...(oliveContainerMaps.colorMap ? { map: oliveContainerMaps.colorMap } : { color: 0x4d573e }),
    ...(oliveContainerMaps.bumpMap ? { bumpMap: oliveContainerMaps.bumpMap, bumpScale: 0.04 } : {}),
    roughness: 0.66,
    metalness: 0.44,
  });

  const containerTanMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    ...(tanContainerMaps.colorMap ? { map: tanContainerMaps.colorMap } : { color: 0x8c7552 }),
    ...(tanContainerMaps.bumpMap ? { bumpMap: tanContainerMaps.bumpMap, bumpScale: 0.04 } : {}),
    roughness: 0.68,
    metalness: 0.42,
  });

  const tireRubberMat = new THREE.MeshStandardMaterial({
    color: 0x1f2022,
    roughness: 0.90,
    metalness: 0.04,
  });

  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1b2b38,
    roughness: 0.16,
    metalness: 0.75,
  });

  const warmFloodlightMat = new THREE.MeshBasicMaterial({
    color: 0xfff3d4,
  });

  const redBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.8,
    roughness: 0.22,
    metalness: 0.2,
  });

  const amberHazardMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xb45309,
    emissiveIntensity: 0.55,
    roughness: 0.48,
    metalness: 0.25,
  });

  const radarDishMat = new THREE.MeshStandardMaterial({
    color: 0xd6cbb8,
    roughness: 0.48,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });

  const padConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x8a7d6c,
    ...(concreteMaps.colorMap ? { map: concreteMaps.colorMap } : {}),
    roughness: 0.88,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // ============================================================================
  // 2. SUN-BAKED DESERT GROUND OVERLAY (`120×120m`) + CONCRETE COMBAT PADS
  // ============================================================================
  const playableSandMat = desertSandMat.clone();
  playableSandMat.polygonOffset = true;
  playableSandMat.polygonOffsetFactor = -1;
  playableSandMat.polygonOffsetUnits = -1;
  const sandFloor = new THREE.Mesh(new THREE.PlaneGeometry(map.sizeX - 0.4, map.sizeZ - 0.4), playableSandMat);
  sandFloor.name = 'DUSTLINE_DESERT_SAND_FLOOR';
  sandFloor.rotation.x = -Math.PI / 2;
  sandFloor.position.y = 0.015;
  sandFloor.receiveShadow = !isSoftwareGl;
  dustGroup.add(sandFloor);

  // Weathered concrete tactical slabs anchoring the Central Watchtower, Bunkers, & Spawn Compounds
  const padBatch: InstanceTransform[] = [
    { x: 0, y: 0.025, z: 0, sx: 26, sy: 0.02, sz: 22 },
    { x: 0, y: 0.025, z: -47, sx: 36, sy: 0.02, sz: 14 },
    { x: 0, y: 0.025, z: 47, sx: 36, sy: 0.02, sz: 14 },
    { x: -32, y: 0.025, z: 0, sx: 12, sy: 0.02, sz: 44 },
    { x: 0, y: 0.025, z: -24, sx: 22, sy: 0.02, sz: 7 },
    { x: 0, y: 0.025, z: 24, sx: 22, sy: 0.02, sz: 7 },
  ];
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_CONCRETE_PADS',
    new THREE.BoxGeometry(1, 1, 1),
    padConcreteMat,
    padBatch,
    false,
    !isSoftwareGl
  );

  // Subtle Military Convoy Dirt Tire Tracks along the North-South & East-West avenues
  const tireTrackMat = new THREE.MeshBasicMaterial({
    color: 0x5c4732,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const trackBatch: InstanceTransform[] = [
    { x: -45.5, y: 0.028, z: 0, rx: -Math.PI / 2, sx: 0.75, sy: 92, sz: 1 },
    { x: -43.5, y: 0.028, z: 0, rx: -Math.PI / 2, sx: 0.75, sy: 92, sz: 1 },
    { x: 47.0, y: 0.028, z: 0, rx: -Math.PI / 2, sx: 0.75, sy: 92, sz: 1 },
    { x: 49.0, y: 0.028, z: 0, rx: -Math.PI / 2, sx: 0.75, sy: 92, sz: 1 },
    { x: 0, y: 0.028, z: -34.5, rx: -Math.PI / 2, sx: 84, sy: 0.7, sz: 1 },
    { x: 0, y: 0.028, z: -32.5, rx: -Math.PI / 2, sx: 84, sy: 0.7, sz: 1 },
    { x: 0, y: 0.028, z: 34.5, rx: -Math.PI / 2, sx: 84, sy: 0.7, sz: 1 },
    { x: 0, y: 0.028, z: 32.5, rx: -Math.PI / 2, sx: 84, sy: 0.7, sz: 1 },
  ];
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_TIRE_TRACKS',
    new THREE.PlaneGeometry(1, 1),
    tireTrackMat,
    trackBatch,
    false,
    false
  );

  // ============================================================================
  // 3. EXTENDED SURROUNDING DESERT TERRAIN, DUNES, MESAS & DISTANT HORIZONS
  // Strictly outside ±60m playable compound (visible over the 10m perimeter walls!)
  // ============================================================================
  const outerTerrain = new THREE.Mesh(new THREE.PlaneGeometry(620, 620), distantDuneMat);
  outerTerrain.name = 'DUSTLINE_EXTENDED_DESERT_FLOOR';
  outerTerrain.rotation.x = -Math.PI / 2;
  outerTerrain.position.y = -0.18;
  dustGroup.add(outerTerrain);

  // Sculpted Distant Sandstone Mesas & Terraced Canyon Escarpments rising naturally on the horizon
  const mesaBatch: InstanceTransform[] = [];
  const mesaCapBatch: InstanceTransform[] = [];
  const mesaCount = isLowTier ? 14 : 22;
  for (let i = 0; i < mesaCount; i++) {
    const ang = (i / mesaCount) * Math.PI * 2 + (rng() - 0.5) * 0.14;
    const dist = 148 + rng() * 110;
    const h = 20 + rng() * 34;
    const r = 34 + rng() * 44;
    const mx = Math.cos(ang) * dist;
    const mz = Math.sin(ang) * dist;
    const ry = rng() * Math.PI;
    const szRatio = 0.55 + rng() * 0.4;
    // Broad talus base slope
    mesaBatch.push({ x: mx, y: h * 0.34, z: mz, ry, sx: r, sy: h * 0.72, sz: r * szRatio });
    // Narrower recessed upper flat-topped sandstone plateau (never overhangs like a cap)
    mesaCapBatch.push({
      x: mx,
      y: h * 0.78,
      z: mz,
      ry,
      sx: r * 0.52,
      sy: h * 0.36,
      sz: r * szRatio * 0.52,
    });
  }
  const mesaGeo = new THREE.CylinderGeometry(0.68, 1.0, 1, 8);
  pushInstancedBatch(dustGroup, 'DUSTLINE_DISTANT_MESAS', mesaGeo, sandstoneMesaMat, mesaBatch, false, false);
  pushInstancedBatch(dustGroup, 'DUSTLINE_MESA_CAPS', mesaGeo, desertRockMat, mesaCapBatch, false, false);

  // Low elongated wind-sculpted sand dune ridges beyond the perimeter walls (90m..170m)
  const duneBatch: InstanceTransform[] = [];
  const duneCount = isLowTier ? 14 : 22;
  for (let i = 0; i < duneCount; i++) {
    const ang = (i / duneCount) * Math.PI * 2 + rng() * 0.2;
    const dist = 92 + rng() * 72;
    const sx = 34 + rng() * 42;
    const sy = 3.2 + rng() * 5.2;
    const sz = 14 + rng() * 18;
    duneBatch.push({
      x: Math.cos(ang) * dist,
      y: sy * 0.16,
      z: Math.sin(ang) * dist,
      ry: rng() * Math.PI,
      sx,
      sy,
      sz,
    });
  }
  const duneGeo = new THREE.ConeGeometry(1, 1, 7);
  pushInstancedBatch(dustGroup, 'DUSTLINE_PERIMETER_DUNES', duneGeo, distantDuneMat, duneBatch, false, false);

  // Distant Desert Communications Towers & Oil Refinery Derricks rising on the horizon
  const distantTowerBatch: InstanceTransform[] = [];
  for (const [tx, tz, th] of [
    [-92, -88, 36],
    [104, -76, 42],
    [-96, 86, 34],
    [98, 92, 40],
  ]) {
    distantTowerBatch.push({ x: tx, y: th * 0.5, z: tz, sx: 2.2, sy: th, sz: 2.2 });
    distantTowerBatch.push({ x: tx, y: th * 0.78, z: tz, sx: 6.8, sy: 0.6, sz: 0.6 });
  }
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_DISTANT_COMMS_TOWERS',
    new THREE.CylinderGeometry(0.35, 1.0, 1, 6),
    darkWeatheredSteelMat,
    distantTowerBatch,
    false,
    false
  );

  // ============================================================================
  // 4. FORTIFIED PERIMETER WALLS, CORNER WATCHTOWERS & BARBED-WIRE CRESTS
  // ============================================================================
  const wallSkinBatch: InstanceTransform[] = [];
  const wallButtressBatch: InstanceTransform[] = [];
  const wirePostBatch: InstanceTransform[] = [];
  const wireRailBatch: InstanceTransform[] = [];
  const cornerTowerBatch: InstanceTransform[] = [];
  const cornerRoofBatch: InstanceTransform[] = [];

  // Cladding inner faces of the 4 perimeter walls with sun-bleached desert concrete
  wallSkinBatch.push({ x: 0, y: 5.0, z: -halfZ + 1.08, sx: map.sizeX - 2, sy: 10.0, sz: 0.22 });
  wallSkinBatch.push({ x: 0, y: 5.0, z: halfZ - 1.08, sx: map.sizeX - 2, sy: 10.0, sz: 0.22 });
  wallSkinBatch.push({ x: -halfX + 1.08, y: 5.0, z: 0, sx: 0.22, sy: 10.0, sz: map.sizeZ - 2 });
  wallSkinBatch.push({ x: halfX - 1.08, y: 5.0, z: 0, sx: 0.22, sy: 10.0, sz: map.sizeZ - 2 });

  // Precast T-wall buttresses & angled barbed-wire security stanchions atop the 10m walls
  for (let p = -52; p <= 52; p += 8) {
    for (const zSign of [-1, 1]) {
      wallButtressBatch.push({ x: p, y: 4.9, z: zSign * (halfZ - 1.35), sx: 1.05, sy: 9.8, sz: 0.85 });
      wirePostBatch.push({
        x: p,
        y: 10.65,
        z: zSign * (halfZ - 0.85),
        rx: zSign * -0.45,
        sx: 0.12,
        sy: 1.45,
        sz: 0.12,
      });
    }
    for (const xSign of [-1, 1]) {
      wallButtressBatch.push({ x: xSign * (halfX - 1.35), y: 4.9, z: p, sx: 0.85, sy: 9.8, sz: 1.05 });
      wirePostBatch.push({
        x: xSign * (halfX - 0.85),
        y: 10.65,
        z: p,
        rz: xSign * 0.45,
        sx: 0.12,
        sy: 1.45,
        sz: 0.12,
      });
    }
  }
  // Horizontal security wire rails
  for (const zSign of [-1, 1]) {
    wireRailBatch.push({ x: 0, y: 10.95, z: zSign * (halfZ - 1.15), sx: map.sizeX - 2, sy: 0.08, sz: 0.08 });
    wireRailBatch.push({ x: 0, y: 11.25, z: zSign * (halfZ - 1.28), sx: map.sizeX - 2, sy: 0.08, sz: 0.08 });
  }
  for (const xSign of [-1, 1]) {
    wireRailBatch.push({ x: xSign * (halfX - 1.15), y: 10.95, z: 0, sx: 0.08, sy: 0.08, sz: map.sizeZ - 2 });
    wireRailBatch.push({ x: xSign * (halfX - 1.28), y: 11.25, z: 0, sx: 0.08, sy: 0.08, sz: map.sizeZ - 2 });
  }

  // 4 Armored Corner Guard Watchtowers rising cleanly at the perimeter corners (y = 10..15.5m)
  for (const cx of [-halfX + 1.4, halfX - 1.4]) {
    for (const cz of [-halfZ + 1.4, halfZ - 1.4]) {
      cornerTowerBatch.push({ x: cx, y: 11.5, z: cz, sx: 4.4, sy: 3.0, sz: 4.4 });
      cornerRoofBatch.push({ x: cx, y: 14.3, z: cz, sx: 5.2, sy: 0.35, sz: 5.2 });
      // Corner support struts
      for (const ox of [-1.85, 1.85]) {
        for (const oz of [-1.85, 1.85]) {
          wirePostBatch.push({ x: cx + ox, y: 13.4, z: cz + oz, sx: 0.24, sy: 1.8, sz: 0.24 });
        }
      }
    }
  }

  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_WALL_CONCRETE_CLAD',
    new THREE.BoxGeometry(1, 1, 1),
    weatheredConcreteMat,
    wallSkinBatch,
    false,
    !isSoftwareGl
  );
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_WALL_BUTTRESSES',
    new THREE.BoxGeometry(1, 1, 1),
    weatheredConcreteMat,
    wallButtressBatch,
    false,
    !isSoftwareGl
  );
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_SECURITY_POSTS',
    new THREE.BoxGeometry(1, 1, 1),
    darkWeatheredSteelMat,
    wirePostBatch,
    false,
    false
  );
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_SECURITY_WIRES',
    new THREE.BoxGeometry(1, 1, 1),
    rustedSteelMat,
    wireRailBatch,
    false,
    false
  );
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_CORNER_WATCHTOWERS',
    new THREE.BoxGeometry(1, 1, 1),
    armorTanMat,
    cornerTowerBatch,
    false,
    false
  );
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_CORNER_ROOFS',
    new THREE.BoxGeometry(1, 1, 1),
    darkWeatheredSteelMat,
    cornerRoofBatch,
    false,
    false
  );

  // ============================================================================
  // 5. CENTRAL WATCHTOWER DECK (`outpost_deck` + `outpost_tower_core` + ROTATING RADAR)
  // Fits strictly within collider footprint; upper roof/radar sits cleanly above y = 7.7m
  // ============================================================================
  const towerGroup = new THREE.Group();
  towerGroup.name = 'DUSTLINE_CENTRAL_WATCHTOWER';

  // Slatted armored desert sun-canopy roof overhanging top of watchtower core (y=7.85m)
  const towerRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 7.2), darkWeatheredSteelMat);
  towerRoof.position.set(0, 7.9, 0);
  towerGroup.add(towerRoof);

  // Armor parapet trim collar around tower roof
  const towerCrown = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.58, 6.4), armorTanMat);
  towerCrown.position.set(0, 7.45, 0);
  towerGroup.add(towerCrown);

  // Observation deck window slit band around tower core (y=5.9m)
  const towerSlit = new THREE.Mesh(new THREE.BoxGeometry(5.12, 0.65, 5.12), cabGlassMat);
  towerSlit.position.set(0, 5.9, 0);
  towerGroup.add(towerSlit);

  // Radar Mast Pedestal + Animated Rotating Communications Radar Dish (y=8.1..11.6m)
  const radarPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 1.5, 10), darkWeatheredSteelMat);
  radarPedestal.position.set(0, 8.8, 0);
  towerGroup.add(radarPedestal);

  const radarPivot = new THREE.Group();
  radarPivot.name = 'DUSTLINE_RADAR_DISH_PIVOT';
  radarPivot.position.set(0, 9.75, 0);
  radarPivot.userData = { animType: 'radar_sweep', speed: 0.72 };

  const dishGeo = new THREE.SphereGeometry(1.75, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.34);
  dishGeo.rotateX(Math.PI * 0.38);
  const dishMesh = new THREE.Mesh(dishGeo, radarDishMat);
  dishMesh.position.set(0, 0.25, 0.32);
  radarPivot.add(dishMesh);

  const feedHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.35, 8), darkWeatheredSteelMat);
  feedHorn.rotation.x = Math.PI * 0.38;
  feedHorn.position.set(0, 0.55, 0.95);
  radarPivot.add(feedHorn);

  const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.95), armorOliveMat);
  counterWeight.position.set(0, 0.1, -0.58);
  radarPivot.add(counterWeight);

  towerGroup.add(radarPivot);
  if (animatedLights) {
    animatedLights.push(radarPivot);
  }

  // Tall comms mast + red aviation obstruction beacon
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 4.2, 8), darkWeatheredSteelMat);
  mast.position.set(-2.1, 10.0, -2.1);
  towerGroup.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), redBeaconMat);
  beacon.position.set(-2.1, 12.15, -2.1);
  towerGroup.add(beacon);

  dustGroup.add(towerGroup);

  // ============================================================================
  // 6. COLLIDER-LOCKED MILITARY ARCHITECTURE (1:1 OVER EXISTING COLLIDERS)
  // ============================================================================
  const sandbagBatch: InstanceTransform[] = [];
  const bunkerCanopyPostBatch: InstanceTransform[] = [];
  const bunkerCanopyTarpBatch: InstanceTransform[] = [];
  const containerOliveBatch: InstanceTransform[] = [];
  const containerTanBatch: InstanceTransform[] = [];
  const steelTrimBatch: InstanceTransform[] = [];
  const timberCribbingBatch: InstanceTransform[] = [];
  const floodlightHeadBatch: InstanceTransform[] = [];
  const floodlightLensBatch: InstanceTransform[] = [];
  const crateStackBatch: InstanceTransform[] = [];
  const contactShadowBatch: InstanceTransform[] = [];

  for (const c of map.colliders) {
    const w = c.maxX - c.minX;
    const h = c.maxY - c.minY;
    const d = c.maxZ - c.minZ;
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;

    // Grounded contact shadow under every interior structure
    if (c.minY < 0.12 && !c.isRamp && w < 30 && d < 50) {
      contactShadowBatch.push({
        x: cx,
        y: 0.032,
        z: cz,
        rx: -Math.PI / 2,
        sx: w + 1.2,
        sy: d + 1.2,
        sz: 1,
      });
    }

    if (c.id === 'outpost_parapet_n' || c.id === 'outpost_parapet_s') {
      // Sandbag fortification courses hugging the watchtower N/S parapets
      sandbagBatch.push({ x: cx, y: c.minY + h * 0.5, z: cz, sx: w + 0.12, sy: h + 0.04, sz: d + 0.12 });
    } else if (c.id.startsWith('bunker_north') || c.id.startsWith('bunker_south')) {
      // Fortified desert sandbag breastworks fitted 1:1 to low bunker cover
      sandbagBatch.push({ x: cx, y: c.minY + h * 0.52, z: cz, sx: w + 0.14, sy: h + 0.05, sz: d + 0.14 });
      if (c.id === 'bunker_north_wall' || c.id === 'bunker_south_wall') {
        // Elevated camo sunshade canopy supported on slender corner poles (3.8m clearance — zero obstruction)
        for (const ox of [-w * 0.44, w * 0.44]) {
          for (const oz of [-d * 0.35, d * 0.35]) {
            bunkerCanopyPostBatch.push({ x: cx + ox, y: 2.1, z: cz + oz, sx: 0.12, sy: 4.2, sz: 0.12 });
          }
        }
        bunkerCanopyTarpBatch.push({
          x: cx,
          y: 4.18,
          z: cz,
          rx: c.id === 'bunker_north_wall' ? 0.08 : -0.08,
          sx: w + 1.2,
          sy: 0.08,
          sz: 4.4,
        });
      }
    } else if (c.id === 'cargo_w_main' || c.id === 'cargo_w_south') {
      // Full corrugated military ISO shipping containers clad 1:1 over the collider boxes
      const targetBatch = c.id === 'cargo_w_main' ? containerOliveBatch : containerTanBatch;
      targetBatch.push({ x: cx, y: c.minY + h * 0.5, z: cz, sx: w + 0.08, sy: h + 0.04, sz: d + 0.08 });
      // Corner steel casting bumpers
      for (const sx of [-0.5, 0.5]) {
        for (const sz of [-0.5, 0.5]) {
          steelTrimBatch.push({
            x: cx + sx * (w + 0.06),
            y: c.minY + h * 0.5,
            z: cz + sz * (d + 0.06),
            sx: 0.24,
            sy: h + 0.12,
            sz: 0.24,
          });
        }
      }
      // Roof HVAC box & stacked ordnance crates resting cleanly on container roof (y >= 3.2m)
      crateStackBatch.push({ x: cx - 0.8, y: c.maxY + 0.45, z: cz - 3.2, sx: 1.8, sy: 0.9, sz: 2.2 });
      crateStackBatch.push({ x: cx + 0.9, y: c.maxY + 0.38, z: cz + 2.8, sx: 1.5, sy: 0.76, sz: 1.6 });
    } else if (c.id === 'cargo_w_bridge') {
      // Heavy steel overpass gantry framing over the 1.3m slide-under gap
      steelTrimBatch.push({ x: cx, y: c.maxY + 0.14, z: cz, sx: w + 0.18, sy: 0.24, sz: d + 0.18 });
      // Hazard clearance fascia along N/S bottom edge (`y=1.35m`) telegraphing the slide-under lane
      for (const zEdge of [c.minZ - 0.05, c.maxZ + 0.05]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.18, 0.09), amberHazardMat);
        bar.position.set(cx, c.minY + 0.1, zEdge);
        dustGroup.add(bar);
      }
    } else if (c.id === 'ridge_east') {
      // Heavy timber & steel military retaining cribbing along inner face (x = 30.5)
      for (let z = c.minZ + 2; z <= c.maxZ - 2; z += 4.5) {
        timberCribbingBatch.push({ x: c.minX - 0.06, y: c.maxY * 0.5, z, sx: 0.28, sy: c.maxY, sz: 0.34 });
      }
      timberCribbingBatch.push({ x: c.minX - 0.05, y: c.maxY - 0.22, z: cz, sx: 0.24, sy: 0.42, sz: d });
      // Elevated spotter sun-canopy anchored strictly to outer edge (x = 39.2) at y = 6.2m
      for (const sz of [-6.5, 6.5]) {
        bunkerCanopyPostBatch.push({ x: c.maxX - 0.28, y: c.maxY + 1.55, z: sz, sx: 0.16, sy: 3.1, sz: 0.16 });
      }
      bunkerCanopyTarpBatch.push({ x: c.maxX - 2.3, y: c.maxY + 3.05, z: 0, rz: 0.12, sx: 4.8, sy: 0.08, sz: 14.5 });
    } else if (c.id === 'ridge_east_shield') {
      // Sandbag sniper parapet fitted 1:1
      sandbagBatch.push({ x: cx, y: c.minY + h * 0.5, z: cz, sx: w + 0.12, sy: h + 0.04, sz: d + 0.08 });
    } else if (c.id.startsWith('pillar_')) {
      // Weathered sandstone-concrete monolith + steel bands + high tactical floodlight fixture at y = 8.0m
      for (const py of [1.4, 4.2, 7.2]) {
        steelTrimBatch.push({ x: cx, y: py, z: cz, sx: w + 0.18, sy: 0.24, sz: d + 0.18 });
      }
      floodlightHeadBatch.push({ x: cx, y: c.maxY + 0.65, z: cz, sx: 1.8, sy: 0.55, sz: 1.2 });
      floodlightLensBatch.push({
        x: cx,
        y: c.maxY + 0.48,
        z: cz + (cz < 0 ? 0.62 : -0.62),
        sx: 1.45,
        sy: 0.34,
        sz: 0.08,
      });
    } else if (c.id === 'spawn_shield_n' || c.id === 'spawn_shield_s') {
      // Precast concrete T-wall blast barrier + sandbag lower embankment + sector stencil sign
      sandbagBatch.push({
        x: cx,
        y: 0.48,
        z: cz + (c.id === 'spawn_shield_n' ? 1.26 : -1.26),
        sx: w * 0.92,
        sy: 0.96,
        sz: 0.55,
      });
      steelTrimBatch.push({ x: cx, y: c.maxY + 0.1, z: cz, sx: w + 0.16, sy: 0.22, sz: d + 0.16 });
    }
  }

  pushInstancedBatch(dustGroup, 'DUSTLINE_SANDBAGS', new THREE.BoxGeometry(1, 1, 1), sandbagMat, sandbagBatch, false, !isSoftwareGl);
  pushInstancedBatch(dustGroup, 'DUSTLINE_CANOPY_POSTS', new THREE.BoxGeometry(1, 1, 1), darkWeatheredSteelMat, bunkerCanopyPostBatch, false, true);
  pushInstancedBatch(dustGroup, 'DUSTLINE_CANOPY_TARPS', new THREE.BoxGeometry(1, 1, 1), camoTarpMat, bunkerCanopyTarpBatch, false, true);
  pushInstancedBatch(dustGroup, 'DUSTLINE_CONTAINERS_OLIVE', new THREE.BoxGeometry(1, 1, 1), containerOliveMat, containerOliveBatch, !isSoftwareGl, !isSoftwareGl);
  pushInstancedBatch(dustGroup, 'DUSTLINE_CONTAINERS_TAN', new THREE.BoxGeometry(1, 1, 1), containerTanMat, containerTanBatch, !isSoftwareGl, !isSoftwareGl);
  pushInstancedBatch(dustGroup, 'DUSTLINE_STEEL_TRIM', new THREE.BoxGeometry(1, 1, 1), darkWeatheredSteelMat, steelTrimBatch, false, true);
  pushInstancedBatch(dustGroup, 'DUSTLINE_TIMBER_CRIBBING', new THREE.BoxGeometry(1, 1, 1), timberCribbingMat, timberCribbingBatch, false, true);
  pushInstancedBatch(dustGroup, 'DUSTLINE_FLOODLIGHT_HOUSINGS', new THREE.BoxGeometry(1, 1, 1), darkWeatheredSteelMat, floodlightHeadBatch, false, false);
  pushInstancedBatch(dustGroup, 'DUSTLINE_FLOODLIGHT_LENSES', new THREE.BoxGeometry(1, 1, 1), warmFloodlightMat, floodlightLensBatch, false, false);
  pushInstancedBatch(dustGroup, 'DUSTLINE_ROOF_CRATES', new THREE.BoxGeometry(1, 1, 1), armorOliveMat, crateStackBatch, false, true);

  // Military Stencil Signage on Spawn Shields & Perimeter Walls
  const signConfigs: Array<{ title: string; sub: string; accent: string; pos: [number, number, number]; ry: number; w: number; h: number }> = [
    { title: 'ALPHA BASE // SECTOR N', sub: 'OUTPOST DUSTLINE · FORTIFIED COMMAND', accent: '#38bdf8', pos: [0, 3.2, -39.82], ry: 0, w: 8.4, h: 2.1 },
    { title: 'OMEGA BASE // SECTOR S', sub: 'OUTPOST DUSTLINE · EXTRACTION YARD', accent: '#f59e0b', pos: [0, 3.2, 39.82], ry: Math.PI, w: 8.4, h: 2.1 },
    { title: 'MOTOR POOL // WEST YARD', sub: 'HEAVY CARGO & CONVOY DEPOT', accent: '#eab308', pos: [-halfX + 1.25, 6.4, 0], ry: Math.PI / 2, w: 12.0, h: 3.0 },
    { title: 'EAST RIDGE // OVERWATCH', sub: 'ELEVATED FIRING DECK +3.2M', accent: '#f59e0b', pos: [halfX - 1.25, 6.4, 0], ry: -Math.PI / 2, w: 12.0, h: 3.0 },
  ];
  for (const sc of signConfigs) {
    const stex = createMilitarySignTexture(sc.title, sc.sub, sc.accent);
    if (!stex) continue;
    if (disposables) disposables.push(stex);
    const smat = new THREE.MeshStandardMaterial({ map: stex, roughness: 0.68, metalness: 0.18 });
    const smesh = new THREE.Mesh(new THREE.PlaneGeometry(sc.w, sc.h), smat);
    smesh.position.set(sc.pos[0], sc.pos[1], sc.pos[2]);
    smesh.rotation.y = sc.ry;
    dustGroup.add(smesh);
  }

  // ============================================================================
  // 7. GROUNDED MILITARY UTILITY VEHICLES, GENERATORS, CABLES & DESERT ROCKS
  // Parked strictly in non-blocking outer motor-pool corners (`|x|=51, |z|=49`)
  // ============================================================================
  const vehicleMats = {
    armorTan: armorTanMat,
    armorOlive: armorOliveMat,
    darkSteel: darkWeatheredSteelMat,
    rubber: tireRubberMat,
    cabGlass: cabGlassMat,
    headlight: warmFloodlightMat,
    taillight: redBeaconMat,
  };
  const vehiclePlacements: Array<[number, number, number, boolean]> = [
    [-51.5, -49.5, 0.35, false],
    [51.5, -49.5, -0.42, true],
    [-51.5, 49.5, Math.PI - 0.38, true],
    [51.5, 49.5, Math.PI + 0.32, false],
  ];
  for (const [vx, vz, vyaw, olive] of vehiclePlacements) {
    buildMilitaryUtilityVehicle(dustGroup, vx, vz, vyaw, vehicleMats, olive);
    contactShadowBatch.push({ x: vx, y: 0.032, z: vz, rx: -Math.PI / 2, ry: vyaw, sx: 3.2, sy: 5.9, sz: 1 });
  }

  // Field Diesel Generators & Floor-Hugging Armored Power Cables tucked near perimeter alcoves
  const genBodyBatch: InstanceTransform[] = [];
  const genExhaustBatch: InstanceTransform[] = [];
  const cableRunBatch: InstanceTransform[] = [];
  const drumBatch: InstanceTransform[] = [];
  for (const [gx, gz] of [
    [-54.5, -22],
    [-54.5, 22],
    [54.5, -22],
    [54.5, 22],
  ]) {
    genBodyBatch.push({ x: gx, y: 0.85, z: gz, sx: 2.4, sy: 1.7, sz: 3.6 });
    genExhaustBatch.push({ x: gx, y: 2.35, z: gz - 1.1, sx: 0.14, sy: 1.5, sz: 0.14 });
    // Armored power cable running along the ground toward the perimeter wall
    cableRunBatch.push({ x: gx + (gx < 0 ? -1.8 : 1.8), y: 0.04, z: gz, sx: 2.6, sy: 0.07, sz: 0.12 });
    // Fuel barrels beside generator
    drumBatch.push({ x: gx, y: 0.48, z: gz + 2.5, sx: 0.34, sy: 0.96, sz: 0.34 });
    drumBatch.push({ x: gx + (gx < 0 ? 0.8 : -0.8), y: 0.48, z: gz + 2.7, sx: 0.34, sy: 0.96, sz: 0.34 });
    contactShadowBatch.push({ x: gx, y: 0.032, z: gz, rx: -Math.PI / 2, sx: 3.4, sy: 4.8, sz: 1 });
  }
  pushInstancedBatch(dustGroup, 'DUSTLINE_GENERATORS', new THREE.BoxGeometry(1, 1, 1), armorOliveMat, genBodyBatch, false, true);
  pushInstancedBatch(dustGroup, 'DUSTLINE_GEN_EXHAUSTS', new THREE.CylinderGeometry(1, 1, 1, 8), darkWeatheredSteelMat, genExhaustBatch, false, true);
  pushInstancedBatch(dustGroup, 'DUSTLINE_POWER_CABLES', new THREE.BoxGeometry(1, 1, 1), tireRubberMat, cableRunBatch, false, true);
  pushInstancedBatch(dustGroup, 'DUSTLINE_FUEL_DRUMS', new THREE.CylinderGeometry(1, 1, 1, 12), rustedSteelMat, drumBatch, false, true);

  // Scattered Natural Desert Rocks along outer perimeter wall skirts (zero route blocking)
  const rockBatch: InstanceTransform[] = [];
  const rockCount = isLowTier ? 24 : 46;
  for (let i = 0; i < rockCount; i++) {
    const edge = i % 4;
    let rx = 0;
    let rz = 0;
    if (edge === 0) {
      rx = (rng() - 0.5) * 106;
      rz = -halfZ + 2.2 + rng() * 2.4;
    } else if (edge === 1) {
      rx = (rng() - 0.5) * 106;
      rz = halfZ - 2.2 - rng() * 2.4;
    } else if (edge === 2) {
      rx = -halfX + 2.2 + rng() * 2.4;
      rz = (rng() - 0.5) * 106;
    } else {
      rx = halfX - 2.2 - rng() * 2.4;
      rz = (rng() - 0.5) * 106;
    }
    const s = 0.32 + rng() * 0.72;
    rockBatch.push({
      x: rx,
      y: s * 0.36,
      z: rz,
      rx: rng() * Math.PI,
      ry: rng() * Math.PI,
      sx: s * 1.35,
      sy: s * 0.72,
      sz: s,
    });
  }
  pushInstancedBatch(dustGroup, 'DUSTLINE_PERIMETER_ROCKS', new THREE.DodecahedronGeometry(0.65, 0), desertRockMat, rockBatch, false, true);

  // Grounded AO Contact Shadows
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x1a120a,
    ...(contactShadowTex ? { map: contactShadowTex } : {}),
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  pushInstancedBatch(
    dustGroup,
    'DUSTLINE_CONTACT_SHADOWS',
    new THREE.PlaneGeometry(1, 1),
    contactShadowMat,
    contactShadowBatch,
    false,
    false
  );

  // ============================================================================
  // 8. SUBTLE WIND-BLOWN DESERT DUST MOTES (Controlled Atmospheric Animation)
  // ============================================================================
  const dustCount = isLowTier || isSoftwareGl ? 32 : 78;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (rng() - 0.5) * 108;
    dustPositions[i * 3 + 1] = 0.5 + rng() * 7.5;
    dustPositions[i * 3 + 2] = (rng() - 0.5) * 108;
    dustSeeds[i] = rng();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xe6cda6,
    size: 0.22,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.name = 'DUSTLINE_WIND_DUST';
  dustPoints.frustumCulled = false;
  dustPoints.userData = {
    animType: 'desert_dust',
    seeds: dustSeeds,
    windSpeedX: 2.1,
    boundX: 54,
  };
  dustGroup.add(dustPoints);
  if (animatedLights) {
    animatedLights.push(dustPoints);
  }

  // Warm sun bounce fill lights (unshadowed, consistent across desktop & Android)
  const centerSunBounce = new THREE.PointLight(0xffdfb0, 1.5, 48, 1.5);
  centerSunBounce.position.set(0, 11.5, 0);
  dustGroup.add(centerSunBounce);

  if (disposables) {
    const seen = new Set<object>();
    dustGroup.traverse((obj) => {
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

  root.add(dustGroup);
  return dustGroup;
}
