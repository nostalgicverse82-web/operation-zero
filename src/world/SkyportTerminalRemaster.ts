import * as THREE from 'three';
import type { ArenaMapDefinition } from '../../shared/mapData';
import {
  createAtmosphericSkyDome,
  createBrushedTitaniumCladdingTextures,
  createDepartureBoardTexture,
  createHologramTelemetryTexture,
  createSeededRng,
  createSharedContactShadowTexture,
  createSkyportAcousticSlatTextures,
  createSkyportTerrazzoPBRTextures,
  createStratosphereCloudSeaTexture,
  createTerminalWayfindingTexture,
  InstanceTransform,
  MapTextureOptions,
  pushInstancedBatch,
} from './MapEnvironmentTextures';
import {
  createBeveledBlockGeometry,
  createBeveledPortalBeamGeometry,
  createVaultedArchRibGeometry,
} from './WorldArchitectureKit';

/**
 * Canonical scale standards for SKYPORT TERMINAL anchored to the 1.80m operator.
 */
export const SKYPORT_SCALE_STANDARDS = {
  operatorHeightM: 1.80,
  eyeHeightM: 1.60,
  balustradeHeightM: 1.05,
  kioskCounterHeightM: 1.35,
  scannerClearanceM: 1.30,
  boardingBridgeElevationM: 2.00,
  departureGateElevationM: 2.60,
  vaultedRoofApexM: 16.40,
} as const;

/**
 * Multi-part Parked Orbital Transport Shuttle placed cleanly on exterior landing pads
 * beyond the glazed terminal curtain walls (zero interference with playable routes).
 */
function buildDockedOrbitalShuttle(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  yaw: number,
  mats: {
    hullWhite: THREE.Material;
    darkTrim: THREE.Material;
    canopyGlass: THREE.Material;
    ionGlow: THREE.Material;
  }
): void {
  const s = new THREE.Group();
  s.name = 'SKYPORT_ORBITAL_SHUTTLE';
  s.position.set(x, y, z);
  s.rotation.y = yaw;

  // Main aerospace fuselage + nose cone
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.2, 16.5), mats.hullWhite);
  fuselage.position.set(0, 2.4, 0);
  s.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.4, 6), mats.hullWhite);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 2.2, 10.8);
  s.add(nose);

  // Dark cockpit canopy
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 3.6), mats.canopyGlass);
  cockpit.position.set(0, 3.35, 6.2);
  cockpit.rotation.x = 0.24;
  s.add(cockpit);

  // Swept delta wings
  const wingGeo = new THREE.BoxGeometry(16.8, 0.42, 6.8);
  const wings = new THREE.Mesh(wingGeo, mats.hullWhite);
  wings.position.set(0, 1.65, -2.4);
  s.add(wings);

  // Twin vertical tail stabilizers
  const tailGeo = new THREE.BoxGeometry(0.32, 3.6, 3.4);
  for (const tx of [-4.2, 4.2]) {
    const tail = new THREE.Mesh(tailGeo, mats.darkTrim);
    tail.position.set(tx, 3.4, -5.8);
    tail.rotation.z = tx < 0 ? 0.16 : -0.16;
    s.add(tail);
  }

  // Twin orbital ion engine nacelles with subtle cyan idle glow
  const nacelleGeo = new THREE.CylinderGeometry(1.05, 1.22, 5.2, 14);
  nacelleGeo.rotateX(Math.PI / 2);
  const thrusterGeo = new THREE.CylinderGeometry(0.86, 0.86, 0.35, 14);
  thrusterGeo.rotateX(Math.PI / 2);
  for (const ex of [-2.4, 2.4]) {
    const nac = new THREE.Mesh(nacelleGeo, mats.darkTrim);
    nac.position.set(ex, 2.1, -7.2);
    s.add(nac);
    const glow = new THREE.Mesh(thrusterGeo, mats.ionGlow);
    glow.position.set(ex, 2.1, -9.85);
    s.add(glow);
  }

  // Exterior cantilevered landing pad beneath the shuttle
  const pad = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 28), mats.darkTrim);
  pad.position.set(0, -0.6, 0);
  s.add(pad);

  parent.add(s);
}

/**
 * Complete 3D Environmental Ascension Reconstruction of `SKYPORT TERMINAL` (`120m × 120m`).
 *
 * STRICT GUARANTEES:
 *  - Preserves 100% of `SKYPORT_TERMINAL_MAP` colliders, boarding bridge ramps,
 *    slide-under baggage scanner clearances (`1.3m`), departure gate decks, and all 10 spawns 1:1.
 *  - Transforms the arena into a gleaming high-altitude futuristic orbital transport hub
 *    with sweeping vaulted titanium roof arches, skylight glazing, high-altitude sky/cloud vista,
 *    docked orbital shuttles outside the glass walls, illuminated departure boards, check-in
 *    kiosks, X-ray scanner portals, and an animated exterior orbital transit drone.
 */
export function buildSkyportTerminalRemaster(
  root: THREE.Group,
  map: ArenaMapDefinition,
  isLowTier: boolean,
  isSoftwareGl: boolean,
  disposables?: Array<{ dispose: () => void }>,
  animatedLights?: THREE.Object3D[],
  texOpts?: MapTextureOptions
): THREE.Group {
  const skyGroup = new THREE.Group();
  skyGroup.name = 'SKYPORT_TERMINAL_REMASTER_KIT';
  const halfX = map.sizeX * 0.5; // 60m
  const halfZ = map.sizeZ * 0.5; // 60m

  // ============================================================================
  // 1. HIGH-ALTITUDE ORBITAL SKY DOME, CLOUD DECK & SHARED ARCHITECTURAL MATERIALS
  // ============================================================================
  const skyDome = createAtmosphericSkyDome('orbital_daylight', 360);
  skyGroup.add(skyDome.mesh);
  if (disposables) {
    disposables.push(skyDome.geometry, skyDome.material);
    if (skyDome.texture) disposables.push(skyDome.texture);
  }

  const floorMaps = createSkyportTerrazzoPBRTextures(texOpts);
  const woodSlatMaps = createSkyportAcousticSlatTextures(texOpts);
  const titaniumMaps = createBrushedTitaniumCladdingTextures(texOpts);
  const contactShadowTex = createSharedContactShadowTexture();

  if (disposables) {
    for (const t of [
      floorMaps.colorMap,
      floorMaps.normalMap,
      floorMaps.roughnessMap,
      woodSlatMaps.colorMap,
      woodSlatMaps.normalMap,
      titaniumMaps.colorMap,
      titaniumMaps.bumpMap,
      contactShadowTex,
    ]) {
      if (t) disposables.push(t);
    }
  }

  const concourseFloorMat = new THREE.MeshStandardMaterial({
    color: floorMaps.colorMap ? 0xc2cdd8 : 0x697a8f,
    ...(floorMaps.colorMap ? { map: floorMaps.colorMap } : {}),
    ...(floorMaps.normalMap
      ? { normalMap: floorMaps.normalMap, normalScale: new THREE.Vector2(0.75, 0.75) }
      : {}),
    ...(floorMaps.roughnessMap ? { roughnessMap: floorMaps.roughnessMap } : {}),
    roughness: 0.54,
    metalness: 0.14,
    envMapIntensity: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const antiSlipWalkwayMat = new THREE.MeshStandardMaterial({
    color: 0x223044,
    roughness: 0.74,
    metalness: 0.18,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const brushedTitaniumMat = new THREE.MeshStandardMaterial({
    color: 0xb6c4d4,
    ...(titaniumMaps.colorMap ? { map: titaniumMaps.colorMap } : {}),
    ...(titaniumMaps.bumpMap ? { bumpMap: titaniumMaps.bumpMap, bumpScale: 0.024 } : {}),
    roughness: 0.44,
    metalness: 0.52,
    envMapIntensity: 0.52,
  });

  const champagneBronzeMat = new THREE.MeshStandardMaterial({
    color: 0xc2a270,
    roughness: 0.34,
    metalness: 0.78,
  });

  const acousticWoodSlatMat = new THREE.MeshStandardMaterial({
    color: woodSlatMaps.colorMap ? 0xffffff : 0xa5845d,
    ...(woodSlatMaps.colorMap ? { map: woodSlatMaps.colorMap } : {}),
    ...(woodSlatMaps.normalMap
      ? { normalMap: woodSlatMaps.normalMap, normalScale: new THREE.Vector2(0.9, 0.9) }
      : {}),
    roughness: 0.68,
    metalness: 0.08,
  });

  const architecturalSlateMat = new THREE.MeshStandardMaterial({
    color: 0x263549,
    roughness: 0.46,
    metalness: 0.52,
  });

  const darkCarbonFrameMat = new THREE.MeshStandardMaterial({
    color: 0x152030,
    roughness: 0.42,
    metalness: 0.66,
  });

  const architecturalGlassMat = new THREE.MeshStandardMaterial({
    color: 0x99d6f2,
    roughness: 0.10,
    metalness: 0.24,
    transparent: true,
    opacity: isSoftwareGl ? 0.32 : 0.26,
    depthWrite: false,
  });

  const skylightGlassMat = new THREE.MeshBasicMaterial({
    color: 0xdff2ff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const coolWhiteLedMat = new THREE.MeshBasicMaterial({
    color: 0xfff8ec, // Warm-balanced architectural linear cove light
  });

  const cyanAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.25,
    roughness: 0.22,
    metalness: 0.25,
  });

  const tealAccentMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.15,
    roughness: 0.24,
    metalness: 0.22,
  });

  const amberStatusMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.25,
    roughness: 0.26,
    metalness: 0.22,
  });

  const hullWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6eef7,
    roughness: 0.32,
    metalness: 0.42,
  });

  const cloudDeckMat = new THREE.MeshBasicMaterial({
    color: 0xd7ebfa,
  });

  // ============================================================================
  // 2. ZONED ARCHITECTURAL CONCOURSE FLOOR (`120×120m`) + ANTI-SLIP WALKWAYS
  // ============================================================================
  const floorOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(map.sizeX - 0.4, map.sizeZ - 0.4),
    concourseFloorMat
  );
  floorOverlay.name = 'SKYPORT_CONCOURSE_FLOOR';
  floorOverlay.rotation.x = -Math.PI / 2;
  floorOverlay.position.y = 0.015;
  floorOverlay.receiveShadow = !isSoftwareGl;
  skyGroup.add(floorOverlay);

  // Dark slate anti-slip concourse avenues & recessed cyan terminal guide strips
  const walkwayBatch: InstanceTransform[] = [
    { x: 0, y: 0.022, z: -30, sx: 8.6, sy: 0.016, sz: 22 },
    { x: 0, y: 0.022, z: 30, sx: 8.6, sy: 0.016, sz: 22 },
    { x: -20, y: 0.022, z: 0, sx: 14, sy: 0.016, sz: 7.4 },
    { x: 20, y: 0.022, z: 0, sx: 14, sy: 0.016, sz: 7.4 },
    { x: -46, y: 0.022, z: 0, sx: 6.4, sy: 0.016, sz: 82 },
    { x: 46, y: 0.022, z: 0, sx: 6.4, sy: 0.016, sz: 82 },
  ];
  const floorGuideStripBatch: InstanceTransform[] = [
    { x: -4.4, y: 0.032, z: -30, sx: 0.14, sy: 0.01, sz: 22 },
    { x: 4.4, y: 0.032, z: -30, sx: 0.14, sy: 0.01, sz: 22 },
    { x: -4.4, y: 0.032, z: 30, sx: 0.14, sy: 0.01, sz: 22 },
    { x: 4.4, y: 0.032, z: 30, sx: 0.14, sy: 0.01, sz: 22 },
    { x: -18, y: 0.032, z: -12, sx: 6.8, sy: 0.012, sz: 3.4 }, // Scanner W slide-under highlight
    { x: 18, y: 0.032, z: 12, sx: 6.8, sy: 0.012, sz: 3.4 }, // Scanner E slide-under highlight
  ];
  pushInstancedBatch(
    skyGroup,
    'SKYPORT_ANTISLIP_WALKWAYS',
    new THREE.BoxGeometry(1, 1, 1),
    antiSlipWalkwayMat,
    walkwayBatch,
    false,
    !isSoftwareGl
  );
  pushInstancedBatch(
    skyGroup,
    'SKYPORT_FLOOR_GUIDE_STRIPS',
    new THREE.BoxGeometry(1, 1, 1),
    cyanAccentMat,
    floorGuideStripBatch,
    false,
    false
  );

  // ============================================================================
  // 3. CONTINUOUS CURVED VAULTED AEROSPACE ROOF ARCHES, ACOUSTIC WOOD BAFFLES & CURTAIN-WALL GLAZING
  // ============================================================================
  const archInstances: InstanceTransform[] = [];
  const roofPurlinBatch: InstanceTransform[] = [];
  const roofLightBatch: InstanceTransform[] = [];
  const skylightBayBatch: InstanceTransform[] = [];
  const acousticCeilingBatch: InstanceTransform[] = [];

  // 7 continuous smooth curved aerospace I-beam vaulted arch ribs spanning the 120m concourse (y = 10.0m -> 16.4m)
  const vaultedArchGeo = createVaultedArchRibGeometry(117, 6.4, 0.78, 0.96, isLowTier ? 18 : 28);
  for (let z = -48; z <= 48; z += 16) {
    archInstances.push({ x: 0, y: 10.0, z, sx: 1, sy: 1, sz: 1 });
    // Suspended warm-white architectural linear LED cove bars hanging beneath each vault arch
    for (const lx of [-34, -14, 14, 34]) {
      const archY = 10.0 + Math.sin(((lx + 58.5) / 117) * Math.PI) * 6.4;
      roofLightBatch.push({ x: lx, y: archY - 0.62, z, sx: 6.8, sy: 0.12, sz: 0.36 });
    }
  }
  // Longitudinal brushed-titanium & bronze purlins + warm slatted wood acoustic side-vault baffles
  for (const px of [-46, -24, 0, 24, 46]) {
    const py = 10.0 + Math.sin(((px + 58.5) / 117) * Math.PI) * 6.4;
    roofPurlinBatch.push({ x: px, y: py + 0.22, z: 0, sx: 0.46, sy: 0.38, sz: map.sizeZ - 4 });
  }
  for (const sz of [-40, -24, -8, 8, 24, 40]) {
    // Central luminous glazed skylight bays
    for (const sx of [-11.5, 11.5]) {
      skylightBayBatch.push({ x: sx, y: 15.95, z: sz, sx: 18.0, sy: 0.08, sz: 12.2 });
    }
    // Flanking warm slatted timber-acoustic ceiling soffit panels tucked cleanly above the white vault arch soffits
    for (const [ax, rz] of [
      [-37.5, 0.22],
      [37.5, -0.22],
    ]) {
      const ay = 10.0 + Math.sin(((ax + 58.5) / 117) * Math.PI) * 6.4 + 0.54;
      acousticCeilingBatch.push({ x: ax, y: ay, z: sz, rz, sx: 22.0, sy: 0.14, sz: 14.4 });
    }
  }

  pushInstancedBatch(skyGroup, 'SKYPORT_VAULT_ARCHES', vaultedArchGeo, brushedTitaniumMat, archInstances, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_ROOF_PURLINS', new THREE.BoxGeometry(1, 1, 1), architecturalSlateMat, roofPurlinBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_ACOUSTIC_CEILING_BAFFLES', new THREE.BoxGeometry(1, 1, 1), acousticWoodSlatMat, acousticCeilingBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_LINEAR_LEDS', new THREE.BoxGeometry(1, 1, 1), coolWhiteLedMat, roofLightBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_SKYLIGHT_BAYS', new THREE.BoxGeometry(1, 1, 1), skylightGlassMat, skylightBayBatch, false, false);

  // Perimeter Titanium Curtain-Wall Cladding + Tall Structural Mullions + Horizontal Transoms + Upper Observation Glass
  const wallDadoBatch: InstanceTransform[] = [];
  const wallMullionBatch: InstanceTransform[] = [];
  const wallGlassBatch: InstanceTransform[] = [];
  const wallAccentStripBatch: InstanceTransform[] = [];

  for (const zSign of [-1, 1]) {
    wallDadoBatch.push({ x: 0, y: 2.1, z: zSign * (halfZ - 1.05), sx: map.sizeX - 2, sy: 4.2, sz: 0.32 });
    wallGlassBatch.push({ x: 0, y: 7.0, z: zSign * (halfZ - 1.02), sx: map.sizeX - 4, sy: 5.4, sz: 0.14 });
    wallAccentStripBatch.push({ x: 0, y: 4.28, z: zSign * (halfZ - 1.18), sx: map.sizeX - 4, sy: 0.14, sz: 0.16 });
    // Horizontal aluminum curtain-wall transoms dividing the tall glass into realistic architectural panes
    for (const ty of [6.4, 8.6, 10.0]) {
      wallMullionBatch.push({ x: 0, y: ty, z: zSign * (halfZ - 1.18), sx: map.sizeX - 2, sy: 0.20, sz: 0.38 });
    }
  }
  for (const xSign of [-1, 1]) {
    wallDadoBatch.push({ x: xSign * (halfX - 1.05), y: 2.1, z: 0, sx: 0.32, sy: 4.2, sz: map.sizeZ - 2 });
    wallGlassBatch.push({ x: xSign * (halfX - 1.02), y: 7.0, z: 0, sx: 0.14, sy: 5.4, sz: map.sizeZ - 4 });
    wallAccentStripBatch.push({ x: xSign * (halfX - 1.18), y: 4.28, z: 0, sx: 0.16, sy: 0.14, sz: map.sizeZ - 4 });
    for (const ty of [6.4, 8.6, 10.0]) {
      wallMullionBatch.push({ x: xSign * (halfX - 1.18), y: ty, z: 0, sx: 0.38, sy: 0.20, sz: map.sizeZ - 2 });
    }
  }
  for (let p = -54; p <= 54; p += 6) {
    for (const zSign of [-1, 1]) {
      wallMullionBatch.push({ x: p, y: 5.1, z: zSign * (halfZ - 1.25), sx: 0.42, sy: 10.2, sz: 0.62 });
    }
    for (const xSign of [-1, 1]) {
      wallMullionBatch.push({ x: xSign * (halfX - 1.25), y: 5.1, z: p, sx: 0.62, sy: 10.2, sz: 0.42 });
    }
  }

  pushInstancedBatch(skyGroup, 'SKYPORT_WALL_TITANIUM_DADO', new THREE.BoxGeometry(1, 1, 1), brushedTitaniumMat, wallDadoBatch, false, !isSoftwareGl);
  pushInstancedBatch(skyGroup, 'SKYPORT_WALL_MULLIONS', new THREE.BoxGeometry(1, 1, 1), darkCarbonFrameMat, wallMullionBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_WALL_CURTAIN_GLASS', new THREE.BoxGeometry(1, 1, 1), architecturalGlassMat, wallGlassBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_WALL_CYAN_TRIM', new THREE.BoxGeometry(1, 1, 1), champagneBronzeMat, wallAccentStripBatch, false, false);

  // ============================================================================
  // 4. EXTERIOR ORBITAL VISTA — VOLUMETRIC DRIFTING CLOUD SEA, MEGASTRUCTURES,
  //    DOCKING SPIRES, SHUTTLES, PATROLLING STARLINER & HOVERING APPROACH POD
  // ============================================================================
  const cloudSeaTex = createStratosphereCloudSeaTexture(texOpts);
  if (cloudSeaTex && disposables) disposables.push(cloudSeaTex);

  const cloudSeaMatUpper = new THREE.MeshBasicMaterial({
    color: 0xf4faff,
    ...(cloudSeaTex ? { map: cloudSeaTex } : { color: 0xd7ebfa }),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const cloudSeaGroup = new THREE.Group();
  cloudSeaGroup.name = 'SKYPORT_CLOUD_SEA_DECK';
  const cloudPlane = new THREE.Mesh(new THREE.PlaneGeometry(640, 640), cloudSeaMatUpper);
  cloudPlane.rotation.x = -Math.PI / 2;
  cloudPlane.position.y = -17;
  cloudSeaGroup.add(cloudPlane);

  const cloudPlaneLower = new THREE.Mesh(new THREE.PlaneGeometry(760, 760), cloudDeckMat);
  cloudPlaneLower.rotation.x = -Math.PI / 2;
  cloudPlaneLower.position.y = -32;
  cloudSeaGroup.add(cloudPlaneLower);
  if (cloudSeaTex) {
    cloudSeaGroup.userData = {
      animType: 'scroll_uv',
      texture: cloudSeaTex,
      speedX: 0.012,
      speedY: 0.007,
    };
    if (animatedLights) animatedLights.push(cloudSeaGroup);
  }
  skyGroup.add(cloudSeaGroup);

  // Exterior Stratospheric Orbital Space-Elevator Spire & Twin Horizon Ring-Gates
  const megaGroup = new THREE.Group();
  megaGroup.name = 'SKYPORT_ORBITAL_MEGASTRUCTURES';
  const elevatorSpire = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 7.5, 220, 12), architecturalSlateMat);
  elevatorSpire.position.set(0, 78, -195);
  megaGroup.add(elevatorSpire);
  for (let ey = 12; ey <= 142; ey += 26) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.55, 8, 24), cyanAccentMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, ey, -195);
    megaGroup.add(band);
  }
  // Giant Orbital Transfer Ring-Gates framing the West & East horizons beyond the glass curtain walls
  const horizonGateOuterGeo = new THREE.TorusGeometry(32, 1.45, 10, 44);
  const horizonGateGlowGeo = new THREE.TorusGeometry(29.8, 0.52, 8, 44);
  for (const [gx, gz, ry] of [
    [-156, -42, Math.PI * 0.44],
    [156, 42, -Math.PI * 0.44],
  ]) {
    const ringOuter = new THREE.Mesh(horizonGateOuterGeo, brushedTitaniumMat);
    ringOuter.position.set(gx, 32, gz);
    ringOuter.rotation.y = ry;
    megaGroup.add(ringOuter);
    const ringInner = new THREE.Mesh(horizonGateGlowGeo, cyanAccentMat);
    ringInner.position.set(gx, 32, gz);
    ringInner.rotation.y = ry;
    megaGroup.add(ringInner);
  }
  skyGroup.add(megaGroup);

  // Exterior Orbital Docking Spires & Superstructure Pylons visible through skylight & upper glazing
  const extPylonBatch: InstanceTransform[] = [];
  const extBeaconBatch: InstanceTransform[] = [];
  for (const [ex, ez, eh] of [
    [-98, -72, 62],
    [98, -72, 68],
    [-98, 72, 66],
    [98, 72, 60],
    [0, -112, 74],
    [0, 112, 74],
  ]) {
    extPylonBatch.push({ x: ex, y: eh * 0.35, z: ez, sx: 5.4, sy: eh, sz: 5.4 });
    extBeaconBatch.push({ x: ex, y: eh * 0.85, z: ez, sx: 6.2, sy: 0.9, sz: 6.2 });
  }
  pushInstancedBatch(skyGroup, 'SKYPORT_EXTERIOR_SPIRES', new THREE.BoxGeometry(1, 1, 1), architecturalSlateMat, extPylonBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_EXTERIOR_BEACONS', new THREE.BoxGeometry(1, 1, 1), cyanAccentMat, extBeaconBatch, false, false);

  // 2 Multi-Part Docked Orbital Transport Shuttles on exterior West & East pads
  const shuttleMats = {
    hullWhite: hullWhiteMat,
    darkTrim: darkCarbonFrameMat,
    canopyGlass: architecturalGlassMat,
    ionGlow: cyanAccentMat,
  };
  buildDockedOrbitalShuttle(skyGroup, -88, 4.2, 0, Math.PI * 0.15, shuttleMats);
  buildDockedOrbitalShuttle(skyGroup, 88, 4.2, 0, -Math.PI * 0.85, shuttleMats);

  // Animated Exterior Orbital Cargo Drone / Transit Pod gliding smoothly past the glass skyline
  const transitPod = new THREE.Group();
  transitPod.name = 'SKYPORT_EXTERIOR_TRANSIT_POD';
  transitPod.position.set(-76, 13.5, -50);
  transitPod.userData = {
    animType: 'shuttle_patrol',
    minZ: -95,
    maxZ: 95,
    speed: 14.0,
  };
  transitPod.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 9.2), hullWhiteMat));
  const podStripe = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.28, 8.6), cyanAccentMat);
  transitPod.add(podStripe);
  skyGroup.add(transitPod);
  if (animatedLights) {
    animatedLights.push(transitPod);
  }

  // High-Altitude Patrolling Orbital Starliner banking smoothly across the upper stratosphere
  const starliner = new THREE.Group();
  starliner.name = 'SKYPORT_HIGH_ALT_STARLINER';
  starliner.add(new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.2, 16.0), hullWhiteMat));
  const slNose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5.6, 6), hullWhiteMat);
  slNose.rotation.x = Math.PI / 2;
  slNose.position.set(0, -0.1, 10.6);
  starliner.add(slNose);
  const slCockpit = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 3.2), darkCarbonFrameMat);
  slCockpit.position.set(0, 0.85, 6.2);
  starliner.add(slCockpit);
  const slWing = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.36, 5.8), hullWhiteMat);
  slWing.position.set(0, -0.25, -1.8);
  starliner.add(slWing);
  const slEngineGeo = new THREE.CylinderGeometry(0.72, 0.88, 4.2, 10);
  slEngineGeo.rotateX(Math.PI / 2);
  const slTrailMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const slTrailGeo = new THREE.BoxGeometry(0.45, 0.24, 14.0);
  for (const ex of [-3.4, 3.4]) {
    const eng = new THREE.Mesh(slEngineGeo, darkCarbonFrameMat);
    eng.position.set(ex, -0.15, -7.2);
    starliner.add(eng);
    const trail = new THREE.Mesh(slTrailGeo, slTrailMat);
    trail.position.set(ex, -0.15, -16.2);
    starliner.add(trail);
  }
  starliner.position.set(116, 36, 0);
  starliner.userData = {
    animType: 'orbit_sky',
    radiusX: 118,
    radiusZ: 108,
    baseY: 36.5,
    bobAmp: 1.8,
    speed: 0.14,
    phase: 1.1,
    bankRad: 0.28,
  };
  skyGroup.add(starliner);
  if (animatedLights) animatedLights.push(starliner);

  // Hovering East Approach Orbital Utility Dropship idling cleanly outside the glass curtain wall
  const hoverShuttle = new THREE.Group();
  hoverShuttle.name = 'SKYPORT_HOVER_SHUTTLE';
  hoverShuttle.position.set(76, 10.5, -28);
  hoverShuttle.rotation.y = -Math.PI * 0.65;
  hoverShuttle.add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 8.2), hullWhiteMat));
  const hsCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 2.4), architecturalGlassMat);
  hsCanopy.position.set(0, 0.55, 2.8);
  hoverShuttle.add(hsCanopy);
  const hsThrustGeo = new THREE.CylinderGeometry(0.55, 0.72, 0.42, 10);
  for (const [tx, tz] of [
    [-1.8, 2.2],
    [1.8, 2.2],
    [-1.8, -2.2],
    [1.8, -2.2],
  ]) {
    const thruster = new THREE.Mesh(hsThrustGeo, cyanAccentMat);
    thruster.position.set(tx, -0.95, tz);
    hoverShuttle.add(thruster);
  }
  hoverShuttle.userData = { animType: 'hover_bob', baseY: 10.5, amp: 0.65, speed: 1.8, phase: 0.7 };
  skyGroup.add(hoverShuttle);
  if (animatedLights) animatedLights.push(hoverShuttle);

  // ============================================================================
  // 5. CENTRAL CONCOURSE HOLOGRAPHIC ORBITAL GLOBE & TRANSIT CHANDELIER (ANIMATED)
  // ============================================================================
  const chandelier = new THREE.Group();
  chandelier.name = 'SKYPORT_CONCOURSE_CHANDELIER';
  chandelier.position.set(0, 10.6, 0);
  chandelier.userData = { animType: 'spin_y', speed: 0.42 };

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.16, 10, 40), brushedTitaniumMat);
  outerRing.rotation.x = Math.PI / 2;
  const innerGlowRing = new THREE.Mesh(new THREE.TorusGeometry(4.65, 0.09, 8, 36), cyanAccentMat);
  innerGlowRing.rotation.x = Math.PI / 2;
  const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 0.9, 12), architecturalSlateMat);
  chandelier.add(outerRing, innerGlowRing, hubCore);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.14, 0.24), darkCarbonFrameMat);
    spoke.rotation.y = (i * Math.PI) / 4;
    chandelier.add(spoke);
  }
  skyGroup.add(chandelier);
  if (animatedLights) {
    animatedLights.push(chandelier);
  }

  // Refined Architectural Orbital Astrolabe Chandelier & Satellite Trajectory Sculpture
  // (replaces primitive wireframe icosahedron with sleek satin-titanium & champagne-bronze meridian rings)
  const holoGlobeGroup = new THREE.Group();
  holoGlobeGroup.name = 'SKYPORT_HOLO_ORBITAL_GLOBE';
  holoGlobeGroup.position.set(0, 10.6, 0);
  holoGlobeGroup.userData = { animType: 'spin_tilt', speedY: 0.46, speedX: 0.16, tiltAmp: 0.14, phase: 0.5 };

  const meridianRingGeo = new THREE.TorusGeometry(1.72, 0.055, 10, 44);
  for (let m = 0; m < 3; m++) {
    const ring = new THREE.Mesh(meridianRingGeo, m === 0 ? champagneBronzeMat : brushedTitaniumMat);
    ring.rotation.y = (m * Math.PI) / 3;
    holoGlobeGroup.add(ring);
  }
  const equatorRing = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.065, 10, 44), champagneBronzeMat);
  equatorRing.rotation.x = Math.PI / 2;
  holoGlobeGroup.add(equatorRing);

  const globeCoreMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.35,
    transparent: true,
    opacity: 0.36,
  });
  holoGlobeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.26, 20, 14), globeCoreMat));

  const satRingA = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.045, 8, 40), cyanAccentMat);
  satRingA.rotation.set(Math.PI * 0.36, 0.4, 0);
  const satRingB = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.042, 8, 40), champagneBronzeMat);
  satRingB.rotation.set(-Math.PI * 0.32, -0.5, 0.3);
  holoGlobeGroup.add(satRingA, satRingB);
  for (let s = 0; s < 3; s++) {
    const ang = (s * Math.PI * 2) / 3;
    const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), coolWhiteLedMat);
    sat.position.set(Math.cos(ang) * 2.65, Math.sin(ang) * 0.9, Math.sin(ang) * 2.45);
    holoGlobeGroup.add(sat);
  }
  skyGroup.add(holoGlobeGroup);
  if (animatedLights) animatedLights.push(holoGlobeGroup);

  // ============================================================================
  // 6. COLLIDER-LOCKED SCULPTED TERMINAL ARCHITECTURE (1:1 OVER COLLIDERS)
  // ============================================================================
  const titaniumCladBatch: InstanceTransform[] = [];
  const bronzeTrimBatch: InstanceTransform[] = [];
  const woodAccentBatch: InstanceTransform[] = [];
  const glassBalustradeBatch: InstanceTransform[] = [];
  const steelHandrailBatch: InstanceTransform[] = [];
  const gateCanopyBatch: InstanceTransform[] = [];
  const kioskScreenBatch: InstanceTransform[] = [];
  const benchSeatBatch: InstanceTransform[] = [];
  const scannerRollerBatch: InstanceTransform[] = [];
  const scannerBeaconBatch: InstanceTransform[] = [];
  const contactShadowBatch: InstanceTransform[] = [];

  for (const c of map.colliders) {
    const w = c.maxX - c.minX;
    const h = c.maxY - c.minY;
    const d = c.maxZ - c.minZ;
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;

    if (c.minY < 0.12 && !c.isRamp && w < 30 && d < 40) {
      contactShadowBatch.push({
        x: cx,
        y: 0.032,
        z: cz,
        rx: -Math.PI / 2,
        sx: w + 1.1,
        sy: d + 1.1,
        sz: 1,
      });
    }

    if (c.id === 'terminal_hub') {
      // Precision brushed-titanium & champagne-bronze bridge deck fascia + glass balustrades
      titaniumCladBatch.push({ x: cx, y: c.maxY - 0.18, z: cz, sx: w + 0.12, sy: 0.36, sz: d + 0.12 });
      bronzeTrimBatch.push({ x: cx, y: c.maxY - 0.04, z: cz, sx: w + 0.18, sy: 0.07, sz: d + 0.18 });
      for (const xEdge of [c.minX + 0.14, c.maxX - 0.14]) {
        for (const zMid of [-7.5, 7.5]) {
          glassBalustradeBatch.push({ x: xEdge, y: c.maxY + 0.52, z: zMid, sx: 0.08, sy: 0.96, sz: 8.2 });
          steelHandrailBatch.push({ x: xEdge, y: c.maxY + 1.04, z: zMid, sx: 0.14, sy: 0.09, sz: 8.3 });
          for (const zp of [zMid - 3.9, zMid, zMid + 3.9]) {
            steelHandrailBatch.push({ x: xEdge, y: c.maxY + 0.52, z: zp, sx: 0.1, sy: 1.04, sz: 0.1 });
          }
        }
      }
    } else if (c.id === 'terminal_pylon_n' || c.id === 'terminal_pylon_s') {
      // Sculpted chamfered architectural titanium structural pier with bronze corner flutes & dark shadow reveals
      const pylonMesh = new THREE.Mesh(
        createBeveledBlockGeometry(w * 0.94, h, d * 0.94, 0.16),
        brushedTitaniumMat
      );
      pylonMesh.position.set(cx, c.minY + h * 0.5, cz);
      pylonMesh.receiveShadow = !isSoftwareGl;
      pylonMesh.castShadow = !isSoftwareGl;
      skyGroup.add(pylonMesh);

      // Recessed dark anodized base plinth & upper capital crown
      steelHandrailBatch.push({ x: cx, y: c.minY + 0.35, z: cz, sx: w + 0.24, sy: 0.70, sz: d + 0.24 });
      steelHandrailBatch.push({ x: cx, y: c.maxY - 0.2, z: cz, sx: w + 0.32, sy: 0.40, sz: d + 0.32 });
      // Warm champagne-bronze vertical architectural corner flutes & horizontal reveal band
      bronzeTrimBatch.push({ x: cx, y: c.minY + h * 0.42, z: cz, sx: w + 0.12, sy: 0.16, sz: d + 0.12 });
      for (const ox of [-w * 0.46, w * 0.46]) {
        for (const oz of [-d * 0.46, d * 0.46]) {
          bronzeTrimBatch.push({ x: cx + ox, y: c.minY + h * 0.5, z: cz + oz, sx: 0.14, sy: h * 0.92, sz: 0.14 });
        }
      }
      // Recessed flight-board display housing bezels on North & South pylon faces
      for (const zFace of [c.minZ - 0.04, c.maxZ + 0.04]) {
        steelHandrailBatch.push({ x: cx, y: 5.4, z: zFace, sx: 3.65, sy: 2.02, sz: 0.16 });
      }
    } else if (c.id === 'gate_west_deck' || c.id === 'gate_east_deck') {
      const isWest = c.id === 'gate_west_deck';
      const outerX = isWest ? c.minX + 0.25 : c.maxX - 0.25;
      const inwardDir = isWest ? 1 : -1;

      titaniumCladBatch.push({ x: cx, y: c.maxY - 0.18, z: cz, sx: w + 0.12, sy: 0.36, sz: d + 0.12 });
      bronzeTrimBatch.push({ x: cx, y: c.maxY - 0.04, z: cz, sx: w + 0.18, sy: 0.07, sz: d + 0.18 });

      // Cantilevered Architectural Gate Canopy with warm wood-slat acoustic underside (y = 6.6m, 4m headroom!)
      for (const pz of [-13, 0, 13]) {
        steelHandrailBatch.push({ x: outerX, y: c.maxY + 2.1, z: pz, sx: 0.24, sy: 4.2, sz: 0.24 });
      }
      gateCanopyBatch.push({
        x: outerX + inwardDir * 3.1,
        y: c.maxY + 4.18,
        z: 0,
        rz: inwardDir * -0.06,
        sx: 6.8,
        sy: 0.20,
        sz: 30,
      });
      woodAccentBatch.push({
        x: outerX + inwardDir * 3.05,
        y: c.maxY + 4.04,
        z: 0,
        rz: inwardDir * -0.06,
        sx: 6.2,
        sy: 0.08,
        sz: 29.2,
      });

      // Sleek Terminal Concourse Benches tucked cleanly flush against outer railing
      for (const bz of [-10, -4, 4, 10]) {
        benchSeatBatch.push({
          x: outerX + inwardDir * 0.78,
          y: c.maxY + 0.46,
          z: bz,
          sx: 0.68,
          sy: 0.14,
          sz: 3.4,
        });
        steelHandrailBatch.push(
          { x: outerX + inwardDir * 0.78, y: c.maxY + 0.22, z: bz - 1.2, sx: 0.48, sy: 0.44, sz: 0.12 },
          { x: outerX + inwardDir * 0.78, y: c.maxY + 0.22, z: bz + 1.2, sx: 0.48, sy: 0.44, sz: 0.12 }
        );
      }
    } else if (c.id === 'gate_west_cover' || c.id === 'gate_east_cover') {
      // Sculpted titanium & warm-wood counter cover + upper laminated glass windscreen fitted 1:1 to 1.3m cover
      const baseMesh = new THREE.Mesh(
        createBeveledBlockGeometry(w, 0.86, d, 0.08),
        brushedTitaniumMat
      );
      baseMesh.position.set(cx, c.minY + 0.43, cz);
      skyGroup.add(baseMesh);

      woodAccentBatch.push({ x: cx, y: c.minY + 0.46, z: cz, sx: w + 0.04, sy: 0.54, sz: d * 0.84 });
      glassBalustradeBatch.push({ x: cx, y: c.maxY - 0.22, z: cz, sx: w * 0.35, sy: 0.42, sz: d - 0.18 });
      bronzeTrimBatch.push({ x: cx, y: c.maxY + 0.03, z: cz, sx: w + 0.10, sy: 0.07, sz: d + 0.10 });
    } else if (c.id === 'gate_west_rail_outer' || c.id === 'gate_east_rail_outer') {
      glassBalustradeBatch.push({ x: cx, y: c.minY + h * 0.5, z: cz, sx: 0.10, sy: h * 0.9, sz: d });
      bronzeTrimBatch.push({ x: cx, y: c.maxY + 0.04, z: cz, sx: 0.16, sy: 0.09, sz: d + 0.1 });
      for (let zp = c.minZ + 0.5; zp <= c.maxZ - 0.5; zp += 4.0) {
        steelHandrailBatch.push({ x: cx, y: c.minY + h * 0.5, z: zp, sx: 0.12, sy: h, sz: 0.12 });
      }
    } else if (c.id === 'scanner_arch_w' || c.id === 'scanner_arch_e') {
      // Sculpted Chamfered Aerospace Biometric Security Scanner Gantry (preserves exact 1.30m slide-under clearance!)
      const scannerCowl = new THREE.Mesh(
        createBeveledPortalBeamGeometry(w, h, d),
        brushedTitaniumMat
      );
      scannerCowl.position.set(cx, c.minY + h * 0.5, cz);
      scannerCowl.receiveShadow = !isSoftwareGl;
      scannerCowl.castShadow = !isSoftwareGl;
      skyGroup.add(scannerCowl);

      // Grounded twin biometric portal stanchions anchoring the overhead arch cleanly to y = 0 (preserves full 5.1m wide × 1.30m high slide opening!)
      for (const legX of [c.minX + 0.22, c.maxX - 0.22]) {
        // Dark anodized vertical structural column (y = 0 -> maxY)
        steelHandrailBatch.push({
          x: legX,
          y: c.maxY * 0.5,
          z: cz,
          sx: 0.42,
          sy: c.maxY,
          sz: d * 0.92,
        });
        // Grounded wide bolted base footplate
        steelHandrailBatch.push({
          x: legX,
          y: 0.09,
          z: cz,
          sx: 0.68,
          sy: 0.18,
          sz: d + 0.26,
        });
        // Brushed titanium outer shroud + champagne bronze vertical inlay on each portal leg
        titaniumCladBatch.push({
          x: legX,
          y: c.minY * 0.52,
          z: cz,
          sx: 0.48,
          sy: c.minY * 0.82,
          sz: d * 0.72,
        });
        bronzeTrimBatch.push({
          x: legX,
          y: c.maxY * 0.5,
          z: cz,
          sx: 0.14,
          sy: c.maxY - 0.24,
          sz: d + 0.04,
        });
        contactShadowBatch.push({
          x: legX,
          y: 0.018,
          z: cz,
          rx: -Math.PI / 2,
          sx: 1.5,
          sy: d + 1.2,
          sz: 1,
        });
      }

      // Dark anodized recessed intake frame + champagne-bronze upper arch fascia
      steelHandrailBatch.push({ x: cx, y: c.maxY + 0.16, z: cz, sx: w * 0.86, sy: 0.28, sz: d * 0.82 });
      bronzeTrimBatch.push({ x: cx, y: c.minY + h * 0.55, z: cz, sx: w + 0.08, sy: 0.14, sz: d + 0.08 });
      // Overhead scan status strips strictly above minY = 1.30m + stainless conveyor rollers
      scannerBeaconBatch.push({ x: cx, y: c.minY + 0.12, z: c.minZ - 0.05, sx: w * 0.78, sy: 0.10, sz: 0.08 });
      scannerBeaconBatch.push({ x: cx, y: c.minY + 0.12, z: c.maxZ + 0.05, sx: w * 0.78, sy: 0.10, sz: 0.08 });
      for (let rx = c.minX + 0.7; rx <= c.maxX - 0.7; rx += 0.95) {
        scannerRollerBatch.push({ x: rx, y: c.minY + 0.04, z: cz, sx: 0.16, sy: 0.08, sz: d * 0.92 });
      }
    } else if (c.id.startsWith('kiosk_')) {
      // Sculpted International Terminal Check-In Counter (1.35m height preserved, zero flat white box!)
      const counterBody = new THREE.Mesh(
        createBeveledBlockGeometry(w, h - 0.14, d, 0.09),
        brushedTitaniumMat
      );
      counterBody.position.set(cx, c.minY + (h - 0.14) * 0.5 + 0.12, cz);
      counterBody.receiveShadow = !isSoftwareGl;
      counterBody.castShadow = !isSoftwareGl;
      skyGroup.add(counterBody);

      // Dark anodized recessed toe-kick plinth + warm wood front acoustic inlay + champagne countertop bullnose
      steelHandrailBatch.push({ x: cx, y: c.minY + 0.08, z: cz, sx: w - 0.14, sy: 0.16, sz: d - 0.14 });
      woodAccentBatch.push({ x: cx, y: c.minY + h * 0.54, z: cz, sx: w * 0.84, sy: h * 0.58, sz: d + 0.04 });
      bronzeTrimBatch.push({ x: cx, y: c.maxY + 0.02, z: cz, sx: w + 0.24, sy: 0.08, sz: d + 0.24 });

      // Passenger privacy glass divider in center + dual angled boarding display monitors
      glassBalustradeBatch.push({ x: cx, y: c.maxY + 0.28, z: cz, sx: 0.08, sy: 0.44, sz: d * 0.82 });
      for (const ox of [-1.25, 1.25]) {
        steelHandrailBatch.push({ x: cx + ox, y: c.maxY + 0.12, z: cz, sx: 0.22, sy: 0.18, sz: 0.22 });
        kioskScreenBatch.push({
          x: cx + ox,
          y: c.maxY + 0.28,
          z: cz,
          rx: cz < 0 ? -0.24 : 0.24,
          sx: 0.84,
          sy: 0.36,
          sz: 0.05,
        });
      }
    } else if (c.id === 'spawn_shield_n' || c.id === 'spawn_shield_s') {
      // Layered Architectural Terminal Checkpoint Partition (dark plinth + warm wood slat core + titanium pilasters + glazed transom)
      const wallCore = new THREE.Mesh(
        createBeveledBlockGeometry(w, h, d, 0.10),
        brushedTitaniumMat
      );
      wallCore.position.set(cx, c.minY + h * 0.5, cz);
      wallCore.receiveShadow = !isSoftwareGl;
      wallCore.castShadow = !isSoftwareGl;
      skyGroup.add(wallCore);

      steelHandrailBatch.push({ x: cx, y: c.minY + 0.24, z: cz, sx: w + 0.18, sy: 0.48, sz: d + 0.22 });
      woodAccentBatch.push({ x: cx, y: c.minY + h * 0.52, z: cz, sx: w * 0.86, sy: h * 0.66, sz: d + 0.06 });
      bronzeTrimBatch.push({ x: cx, y: c.maxY + 0.02, z: cz, sx: w + 0.20, sy: 0.12, sz: d + 0.22 });
      // Vertical titanium structural pilasters framing the wood feature wall
      for (const px of [-w * 0.46, -w * 0.16, w * 0.16, w * 0.46]) {
        steelHandrailBatch.push({ x: cx + px, y: c.minY + h * 0.5, z: cz, sx: 0.28, sy: h + 0.06, sz: d + 0.18 });
      }
      // Upper architectural security glass transom + continuous champagne crown beam
      glassBalustradeBatch.push({ x: cx, y: c.maxY + 0.48, z: cz, sx: w - 0.36, sy: 0.84, sz: 0.14 });
      steelHandrailBatch.push({ x: cx, y: c.maxY + 0.94, z: cz, sx: w + 0.20, sy: 0.14, sz: 0.34 });
    }
  }

  pushInstancedBatch(skyGroup, 'SKYPORT_TITANIUM_CLAD', new THREE.BoxGeometry(1, 1, 1), brushedTitaniumMat, titaniumCladBatch, false, !isSoftwareGl);
  pushInstancedBatch(skyGroup, 'SKYPORT_BRONZE_TRIM', new THREE.BoxGeometry(1, 1, 1), champagneBronzeMat, bronzeTrimBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_WOOD_ACCENTS', new THREE.BoxGeometry(1, 1, 1), acousticWoodSlatMat, woodAccentBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_GLASS_BALUSTRADES', new THREE.BoxGeometry(1, 1, 1), architecturalGlassMat, glassBalustradeBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_STEEL_HANDRAILS', new THREE.BoxGeometry(1, 1, 1), darkCarbonFrameMat, steelHandrailBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_GATE_CANOPIES', new THREE.BoxGeometry(1, 1, 1), brushedTitaniumMat, gateCanopyBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_KIOSK_SCREENS', new THREE.BoxGeometry(1, 1, 1), cyanAccentMat, kioskScreenBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_CONCOURSE_BENCHES', new THREE.BoxGeometry(1, 1, 1), acousticWoodSlatMat, benchSeatBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_SCANNER_ROLLERS', new THREE.BoxGeometry(1, 1, 1), darkCarbonFrameMat, scannerRollerBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_SCANNER_BEACONS', new THREE.BoxGeometry(1, 1, 1), amberStatusMat, scannerBeaconBatch, false, false);

  // ============================================================================
  // 7. ILLUMINATED DEPARTURE FLIGHT BOARDS & GATE WAYFINDING SIGNAGE
  // ============================================================================
  const depTex = createDepartureBoardTexture('SKYPORT TERMINAL // ORBITAL DEPARTURES', [
    { flight: 'OZ-104', dest: 'LEO STATION ALPHA', gate: 'W-01', status: 'BOARDING', color: '#4ade80' },
    { flight: 'OZ-219', dest: 'LUNAR GATEWAY 04', gate: 'E-02', status: 'ON TIME', color: '#38bdf8' },
    { flight: 'CG-882', dest: 'ORBITAL FOUNDRY', gate: 'W-04', status: 'FINAL CALL', color: '#fbbf24' },
    { flight: 'OZ-507', dest: 'STRATO-HUB ZERO', gate: 'E-03', status: 'ON TIME', color: '#38bdf8' },
  ]);
  if (depTex) {
    if (disposables) disposables.push(depTex);
    const depMat = new THREE.MeshStandardMaterial({
      map: depTex,
      emissive: 0x38bdf8,
      emissiveMap: depTex,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.15,
    });
    const depGeo = new THREE.PlaneGeometry(3.35, 1.75);
    // Mounted cleanly on North & South faces of the twin central terminal pylons
    for (const [px, py, pz, ry] of [
      [0, 5.4, -8.88, Math.PI],
      [0, 5.4, -5.12, 0],
      [0, 5.4, 8.88, 0],
      [0, 5.4, 5.12, Math.PI],
    ]) {
      const m = new THREE.Mesh(depGeo, depMat);
      m.position.set(px, py, pz);
      m.rotation.y = ry;
      skyGroup.add(m);
    }
  }

  const wayfindingConfigs: Array<{ code: string; label: string; accent: string; pos: [number, number, number]; ry: number; w: number; h: number }> = [
    { code: 'ALPHA', label: 'CONCOURSE NORTH · CHECKPOINT', accent: '#38bdf8', pos: [0, 3.6, -38.82], ry: 0, w: 9.2, h: 2.0 },
    { code: 'OMEGA', label: 'CONCOURSE SOUTH · CHECKPOINT', accent: '#2dd4bf', pos: [0, 3.6, 38.82], ry: Math.PI, w: 9.2, h: 2.0 },
    { code: 'G-W1', label: 'WEST DEPARTURE GATES 01-04', accent: '#38bdf8', pos: [-31.5, 6.2, 0], ry: Math.PI / 2, w: 7.4, h: 1.6 },
    { code: 'G-E1', label: 'EAST DEPARTURE GATES 05-08', accent: '#2dd4bf', pos: [31.5, 6.2, 0], ry: -Math.PI / 2, w: 7.4, h: 1.6 },
  ];
  for (const wf of wayfindingConfigs) {
    const wtex = createTerminalWayfindingTexture(wf.code, wf.label, wf.accent);
    if (!wtex) continue;
    if (disposables) disposables.push(wtex);
    const wmat = new THREE.MeshStandardMaterial({
      map: wtex,
      emissive: 0xbae6fd,
      emissiveMap: wtex,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.2,
    });
    const wmesh = new THREE.Mesh(new THREE.PlaneGeometry(wf.w, wf.h), wmat);
    wmesh.position.set(wf.pos[0], wf.pos[1], wf.pos[2]);
    wmesh.rotation.y = wf.ry;
    skyGroup.add(wmesh);
  }

  // Grounded AO Contact Shadows
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x071221,
    ...(contactShadowTex ? { map: contactShadowTex } : {}),
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  pushInstancedBatch(
    skyGroup,
    'SKYPORT_CONTACT_SHADOWS',
    new THREE.PlaneGeometry(1, 1),
    contactShadowMat,
    contactShadowBatch,
    false,
    false
  );

  // Master-Pass Boarding Bridge Steel Arches, High-Clearance Security Scanner Frames & Apron Service Pods
  // (All security portal lintels remain strictly above y >= 2.25m, preserving 1.30m slide clearance)
  const archSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.85,
  });
  const scannerGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.35,
  });
  const bridgeArchBatch: InstanceTransform[] = [];
  for (const zArch of [-10.5, -5.25, 0, 5.25, 10.5]) {
    // Structural steel overhead tension rib connecting West & East boarding bridge fascia beams
    bridgeArchBatch.push(
      { x: -3.2, y: 6.45, z: zArch, sx: 0.24, sy: 4.5, sz: 0.32 },
      { x: 3.2, y: 6.45, z: zArch, sx: 0.24, sy: 4.5, sz: 0.32 },
      { x: 0, y: 8.65, z: zArch, sx: 6.64, sy: 0.28, sz: 0.36 }
    );
  }
  const scannerGlowBatch: InstanceTransform[] = [
    // Illuminated biometric clearance headers above West & East security checkpoints
    { x: -25, y: 2.72, z: 0, sx: 4.6, sy: 0.14, sz: 0.24 },
    { x: 25, y: 2.72, z: 0, sx: 4.6, sy: 0.14, sz: 0.24 },
    { x: 0, y: 8.48, z: -10.5, sx: 6.1, sy: 0.08, sz: 0.12 },
    { x: 0, y: 8.48, z: 0, sx: 6.1, sy: 0.08, sz: 0.12 },
    { x: 0, y: 8.48, z: 10.5, sx: 6.1, sy: 0.08, sz: 0.12 },
  ];
  pushInstancedBatch(skyGroup, 'SKYPORT_BOARDING_BRIDGE_ARCHES', new THREE.BoxGeometry(1, 1, 1), archSteelMat, bridgeArchBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_SCANNER_ARCS', new THREE.BoxGeometry(1, 1, 1), scannerGlowMat, scannerGlowBatch, false, false);

  // ============================================================================
  // 8. ULTRA-LEGENDARY SKYPORT LAYER — SEQUENCED RUNWAY CHASE STROBES,
  //    HOLOGRAPHIC AIR-TRAFFIC TELEMETRY & STRATOSPHERIC VAPOR MOTES
  // ============================================================================
  const runwayGroup = new THREE.Group();
  runwayGroup.name = 'SKYPORT_RUNWAY_STROBES';
  const strobeBarGeo = new THREE.BoxGeometry(0.9, 0.05, 0.24);
  const chaseNodes: THREE.Mesh[] = [];
  for (const zDir of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const bz = zDir * (19 + i * 3.8);
      for (const bx of [-4.25, 4.25]) {
        const node = new THREE.Mesh(strobeBarGeo, coolWhiteLedMat);
        node.position.set(bx, 0.042, bz);
        node.userData = { chaseIndex: i };
        runwayGroup.add(node);
        chaseNodes.push(node);
      }
    }
  }
  runwayGroup.userData = { animType: 'runway_chase', nodes: chaseNodes, speed: 5.5, stride: 6 };
  skyGroup.add(runwayGroup);
  if (animatedLights) animatedLights.push(runwayGroup);

  // Floating Holographic Air-Traffic Telemetry Boards above North & South Checkpoints
  const skyHoloTex = createHologramTelemetryTexture('STRATO-HUB // ORBITAL CTRL', '#38bdf8', [
    'ALTITUDE   : 18,400 M',
    'WIND SHEAR : 14 KTS W',
    'DOCKS W/E  : ACTIVE',
    'ORBIT SYNC : LOCKED',
  ]);
  if (skyHoloTex) {
    if (disposables) disposables.push(skyHoloTex);
    const skyHoloMat = new THREE.MeshBasicMaterial({
      map: skyHoloTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const skyHoloGroup = new THREE.Group();
    skyHoloGroup.name = 'SKYPORT_HOLO_TELEMETRY';
    const skyHoloGeo = new THREE.PlaneGeometry(4.6, 2.2);
    for (const [hx, hy, hz, ry] of [
      [0, 6.2, -38.7, 0],
      [0, 6.2, 38.7, Math.PI],
    ]) {
      const hm = new THREE.Mesh(skyHoloGeo, skyHoloMat);
      hm.position.set(hx, hy, hz);
      hm.rotation.y = ry;
      skyHoloGroup.add(hm);
    }
    skyGroup.add(skyHoloGroup);
  }

  // Delicate High-Altitude Sunlit Stratospheric Vapor Motes drifting across the concourse
  const skyRng = createSeededRng(8842);
  const moteCount = isLowTier || isSoftwareGl ? 24 : 64;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (skyRng() - 0.5) * 104;
    motePositions[i * 3 + 1] = 1.2 + skyRng() * 11.5;
    motePositions[i * 3 + 2] = (skyRng() - 0.5) * 104;
    moteSeeds[i] = skyRng();
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xe0f7ff,
    size: 0.16,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.name = 'SKYPORT_ATMO_MOTES';
  motePoints.frustumCulled = false;
  motePoints.userData = {
    animType: 'desert_dust',
    seeds: moteSeeds,
    windSpeedX: 1.15,
    boundX: 52,
  };
  skyGroup.add(motePoints);
  if (animatedLights) animatedLights.push(motePoints);

  // Clean Crisp Architectural Terminal Illumination (unshadowed PointLights)
  const centerHubLight = new THREE.PointLight(0xe0f2fe, 2.35, 56, 1.42);
  centerHubLight.position.set(0, 10.5, 0);
  skyGroup.add(centerHubLight);

  const westGateLight = new THREE.PointLight(0x7dd3fc, 1.65, 44, 1.48);
  westGateLight.position.set(-32, 8.2, 0);
  skyGroup.add(westGateLight);

  const eastGateLight = new THREE.PointLight(0x5eead4, 1.65, 44, 1.48);
  eastGateLight.position.set(32, 8.2, 0);
  skyGroup.add(eastGateLight);

  // Subtle decorative teal trim strip on central bridge pylons
  const pylonTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.6, 0.16), tealAccentMat);
  pylonTrim.position.set(1.86, 5.0, 7);
  skyGroup.add(pylonTrim);

  if (disposables) {
    const seen = new Set<object>();
    skyGroup.traverse((obj) => {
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

  root.add(skyGroup);
  return skyGroup;
}
