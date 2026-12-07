import * as THREE from 'three';
import type { ArenaMapDefinition } from '../../shared/mapData';
import {
  createAtmosphericSkyDome,
  createBrushedTitaniumCladdingTextures,
  createDepartureBoardTexture,
  createSharedContactShadowTexture,
  createSkyportConcourseFloorTextures,
  createTerminalWayfindingTexture,
  InstanceTransform,
  MapTextureOptions,
  pushInstancedBatch,
} from './MapEnvironmentTextures';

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

  const floorMaps = createSkyportConcourseFloorTextures(texOpts);
  const titaniumMaps = createBrushedTitaniumCladdingTextures(texOpts);
  const contactShadowTex = createSharedContactShadowTexture();

  if (disposables) {
    for (const t of [
      floorMaps.colorMap,
      floorMaps.bumpMap,
      titaniumMaps.colorMap,
      titaniumMaps.bumpMap,
      contactShadowTex,
    ]) {
      if (t) disposables.push(t);
    }
  }

  const concourseFloorMat = new THREE.MeshStandardMaterial({
    color: 0x8fa3ba,
    ...(floorMaps.colorMap ? { map: floorMaps.colorMap } : {}),
    ...(floorMaps.bumpMap ? { bumpMap: floorMaps.bumpMap, bumpScale: 0.028 } : {}),
    roughness: 0.56,
    metalness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const antiSlipWalkwayMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c42,
    roughness: 0.78,
    metalness: 0.16,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const brushedTitaniumMat = new THREE.MeshStandardMaterial({
    color: 0xb6c6d9,
    ...(titaniumMaps.colorMap ? { map: titaniumMaps.colorMap } : {}),
    ...(titaniumMaps.bumpMap ? { bumpMap: titaniumMaps.bumpMap, bumpScale: 0.022 } : {}),
    roughness: 0.38,
    metalness: 0.68,
  });

  const architecturalSlateMat = new THREE.MeshStandardMaterial({
    color: 0x233349,
    roughness: 0.46,
    metalness: 0.56,
  });

  const darkCarbonFrameMat = new THREE.MeshStandardMaterial({
    color: 0x111c2d,
    roughness: 0.42,
    metalness: 0.68,
  });

  const architecturalGlassMat = new THREE.MeshStandardMaterial({
    color: 0x8fd3f4,
    roughness: 0.12,
    metalness: 0.22,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.28,
    depthWrite: false,
  });

  const skylightGlassMat = new THREE.MeshBasicMaterial({
    color: 0xdaf0ff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const coolWhiteLedMat = new THREE.MeshBasicMaterial({
    color: 0xf4faff,
  });

  const cyanAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.45,
    roughness: 0.22,
    metalness: 0.25,
  });

  const tealAccentMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 1.25,
    roughness: 0.24,
    metalness: 0.22,
  });

  const amberStatusMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.35,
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
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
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
  // 3. SWEEPING VAULTED TITANIUM ROOF ARCHES, SKYLIGHTS & CURTAIN-WALL GLAZING
  // ============================================================================
  const archSegmentBatch: InstanceTransform[] = [];
  const roofPurlinBatch: InstanceTransform[] = [];
  const roofLightBatch: InstanceTransform[] = [];
  const skylightBayBatch: InstanceTransform[] = [];

  // 7 sweeping segmented curved arches spanning the 120m concourse (y = 10.0m -> 16.4m apex)
  const archSegCount = isLowTier ? 6 : 8;
  for (let z = -48; z <= 48; z += 16) {
    for (let s = 0; s < archSegCount; s++) {
      const t0 = s / archSegCount;
      const t1 = (s + 1) / archSegCount;
      const x0 = -58.5 + t0 * 117;
      const x1 = -58.5 + t1 * 117;
      const y0 = 10.0 + Math.sin(t0 * Math.PI) * 6.4;
      const y1 = 10.0 + Math.sin(t1 * Math.PI) * 6.4;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      archSegmentBatch.push({
        x: (x0 + x1) * 0.5,
        y: (y0 + y1) * 0.5,
        z,
        rz: ang,
        sx: len + 0.35,
        sy: 0.68,
        sz: 0.92,
      });
    }
    // Suspended cool-white linear architectural LED light bars hanging cleanly beneath each arch
    for (const lx of [-34, -14, 14, 34]) {
      const archY = 10.0 + Math.sin(((lx + 58.5) / 117) * Math.PI) * 6.4;
      roofLightBatch.push({ x: lx, y: archY - 0.65, z, sx: 6.2, sy: 0.14, sz: 0.42 });
    }
  }
  // Longitudinal brushed-titanium purlins & luminous translucent skylight bays
  for (const px of [-42, -21, 0, 21, 42]) {
    const py = 10.0 + Math.sin(((px + 58.5) / 117) * Math.PI) * 6.4;
    roofPurlinBatch.push({ x: px, y: py + 0.25, z: 0, sx: 0.46, sy: 0.38, sz: map.sizeZ - 4 });
  }
  for (const sz of [-40, -24, -8, 8, 24, 40]) {
    for (const sx of [-10.5, 10.5]) {
      skylightBayBatch.push({ x: sx, y: 15.85, z: sz, sx: 16.5, sy: 0.08, sz: 11.5 });
    }
  }

  pushInstancedBatch(skyGroup, 'SKYPORT_VAULT_ARCHES', new THREE.BoxGeometry(1, 1, 1), brushedTitaniumMat, archSegmentBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_ROOF_PURLINS', new THREE.BoxGeometry(1, 1, 1), architecturalSlateMat, roofPurlinBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_LINEAR_LEDS', new THREE.BoxGeometry(1, 1, 1), coolWhiteLedMat, roofLightBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_SKYLIGHT_BAYS', new THREE.BoxGeometry(1, 1, 1), skylightGlassMat, skylightBayBatch, false, false);

  // Perimeter Titanium Curtain-Wall Cladding + Tall Structural Mullions + Upper Observation Glass
  const wallDadoBatch: InstanceTransform[] = [];
  const wallMullionBatch: InstanceTransform[] = [];
  const wallGlassBatch: InstanceTransform[] = [];
  const wallAccentStripBatch: InstanceTransform[] = [];

  for (const zSign of [-1, 1]) {
    wallDadoBatch.push({ x: 0, y: 2.1, z: zSign * (halfZ - 1.05), sx: map.sizeX - 2, sy: 4.2, sz: 0.32 });
    wallGlassBatch.push({ x: 0, y: 7.0, z: zSign * (halfZ - 1.02), sx: map.sizeX - 4, sy: 5.2, sz: 0.14 });
    wallAccentStripBatch.push({ x: 0, y: 4.28, z: zSign * (halfZ - 1.18), sx: map.sizeX - 4, sy: 0.14, sz: 0.16 });
  }
  for (const xSign of [-1, 1]) {
    wallDadoBatch.push({ x: xSign * (halfX - 1.05), y: 2.1, z: 0, sx: 0.32, sy: 4.2, sz: map.sizeZ - 2 });
    wallGlassBatch.push({ x: xSign * (halfX - 1.02), y: 7.0, z: 0, sx: 0.14, sy: 5.2, sz: map.sizeZ - 4 });
    wallAccentStripBatch.push({ x: xSign * (halfX - 1.18), y: 4.28, z: 0, sx: 0.16, sy: 0.14, sz: map.sizeZ - 4 });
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
  pushInstancedBatch(skyGroup, 'SKYPORT_WALL_CYAN_TRIM', new THREE.BoxGeometry(1, 1, 1), cyanAccentMat, wallAccentStripBatch, false, false);

  // ============================================================================
  // 4. EXTERIOR ORBITAL VISTA — CLOUD DECK, DOCKING SPIRES, SHUTTLES & TRANSIT POD
  // ============================================================================
  // High-altitude cloud deck below the orbital terminal platform
  const cloudPlane = new THREE.Mesh(new THREE.PlaneGeometry(540, 540), cloudDeckMat);
  cloudPlane.rotation.x = -Math.PI / 2;
  cloudPlane.position.y = -18;
  skyGroup.add(cloudPlane);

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

  // ============================================================================
  // 5. CENTRAL CONCOURSE HOLOGRAPHIC TRANSIT RING CHANDELIER (ANIMATED)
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

  // ============================================================================
  // 6. COLLIDER-LOCKED TERMINAL ARCHITECTURE (1:1 OVER EXISTING COLLIDERS)
  // ============================================================================
  const titaniumCladBatch: InstanceTransform[] = [];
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
      // Precision brushed-titanium bridge deck fascia + glass balustrades along non-ramp edge corners
      titaniumCladBatch.push({ x: cx, y: c.maxY - 0.18, z: cz, sx: w + 0.12, sy: 0.36, sz: d + 0.12 });
      // Glass balustrades along West/East edge segments outside the central 6m ramp opening (|z| in [3.4..11.6])
      for (const xEdge of [c.minX + 0.14, c.maxX - 0.14]) {
        for (const zMid of [-7.5, 7.5]) {
          glassBalustradeBatch.push({ x: xEdge, y: c.maxY + 0.52, z: zMid, sx: 0.08, sy: 0.96, sz: 8.2 });
          steelHandrailBatch.push({ x: xEdge, y: c.maxY + 1.04, z: zMid, sx: 0.14, sy: 0.09, sz: 8.3 });
        }
      }
    } else if (c.id === 'terminal_pylon_n' || c.id === 'terminal_pylon_s') {
      // Sculpted titanium gate monolith cladding + vertical accent fins
      titaniumCladBatch.push({ x: cx, y: c.minY + h * 0.5, z: cz, sx: w + 0.08, sy: h, sz: d + 0.08 });
      steelHandrailBatch.push({ x: cx, y: c.maxY + 0.16, z: cz, sx: w + 0.36, sy: 0.32, sz: d + 0.36 });
    } else if (c.id === 'gate_west_deck' || c.id === 'gate_east_deck') {
      const isWest = c.id === 'gate_west_deck';
      const outerX = isWest ? c.minX + 0.25 : c.maxX - 0.25;
      const inwardDir = isWest ? 1 : -1;

      // Brushed-titanium deck fascia
      titaniumCladBatch.push({ x: cx, y: c.maxY - 0.18, z: cz, sx: w + 0.12, sy: 0.36, sz: d + 0.12 });

      // Cantilevered Architectural Gate Canopy supported strictly from outer rail edge (y = 6.6m, 4m headroom!)
      for (const pz of [-13, 0, 13]) {
        steelHandrailBatch.push({ x: outerX, y: c.maxY + 2.1, z: pz, sx: 0.24, sy: 4.2, sz: 0.24 });
      }
      gateCanopyBatch.push({
        x: outerX + inwardDir * 3.1,
        y: c.maxY + 4.15,
        z: 0,
        rz: inwardDir * -0.06,
        sx: 6.8,
        sy: 0.18,
        sz: 30,
      });

      // Sleek Terminal Concourse Benches tucked cleanly flush against outer railing (zero route blocking)
      for (const bz of [-10, -4, 4, 10]) {
        benchSeatBatch.push({
          x: outerX + inwardDir * 0.78,
          y: c.maxY + 0.46,
          z: bz,
          sx: 0.65,
          sy: 0.14,
          sz: 3.4,
        });
      }
    } else if (c.id === 'gate_west_cover' || c.id === 'gate_east_cover') {
      // Architectural titanium base + upper tinted security windscreen fitted 1:1 to 1.3m cover
      titaniumCladBatch.push({ x: cx, y: c.minY + 0.42, z: cz, sx: w + 0.08, sy: 0.84, sz: d + 0.08 });
      glassBalustradeBatch.push({ x: cx, y: c.maxY - 0.22, z: cz, sx: w * 0.45, sy: 0.42, sz: d - 0.16 });
      steelHandrailBatch.push({ x: cx, y: c.maxY + 0.03, z: cz, sx: w + 0.12, sy: 0.08, sz: d + 0.12 });
    } else if (c.id === 'gate_west_rail_outer' || c.id === 'gate_east_rail_outer') {
      glassBalustradeBatch.push({ x: cx, y: c.minY + h * 0.5, z: cz, sx: 0.10, sy: h * 0.9, sz: d });
      steelHandrailBatch.push({ x: cx, y: c.maxY + 0.04, z: cz, sx: 0.18, sy: 0.10, sz: d + 0.1 });
    } else if (c.id === 'scanner_arch_w' || c.id === 'scanner_arch_e') {
      // Orbital X-Ray Security Scanner Portal over the 1.3m slide-under opening
      titaniumCladBatch.push({ x: cx, y: c.minY + h * 0.5, z: cz, sx: w + 0.08, sy: h, sz: d + 0.08 });
      steelHandrailBatch.push({ x: cx, y: c.maxY + 0.16, z: cz, sx: w * 0.88, sy: 0.3, sz: d * 0.82 });
      // Overhead scan status bar & conveyor rollers along lower edge
      scannerBeaconBatch.push({ x: cx, y: c.minY + 0.1, z: c.minZ - 0.05, sx: w * 0.84, sy: 0.14, sz: 0.08 });
      scannerBeaconBatch.push({ x: cx, y: c.minY + 0.1, z: c.maxZ + 0.05, sx: w * 0.84, sy: 0.14, sz: 0.08 });
      for (let rx = c.minX + 0.7; rx <= c.maxX - 0.7; rx += 0.95) {
        scannerRollerBatch.push({ x: rx, y: c.minY + 0.04, z: cz, sx: 0.16, sy: 0.08, sz: d * 0.94 });
      }
    } else if (c.id.startsWith('kiosk_')) {
      // Sculpted orbital boarding check-in counter (1.35m height preserved) + dual sleek holo-screens
      titaniumCladBatch.push({ x: cx, y: c.minY + h * 0.5, z: cz, sx: w + 0.08, sy: h, sz: d + 0.08 });
      steelHandrailBatch.push({ x: cx, y: c.maxY + 0.04, z: cz, sx: w + 0.22, sy: 0.08, sz: d + 0.22 });
      for (const ox of [-1.25, 1.25]) {
        kioskScreenBatch.push({
          x: cx + ox,
          y: c.maxY + 0.24,
          z: cz,
          rx: cz < 0 ? -0.22 : 0.22,
          sx: 0.86,
          sy: 0.36,
          sz: 0.05,
        });
      }
    } else if (c.id === 'spawn_shield_n' || c.id === 'spawn_shield_s') {
      // Titanium Security Checkpoint Partition with upper glazed transom strip
      titaniumCladBatch.push({ x: cx, y: c.minY + 3.1, z: cz, sx: w + 0.12, sy: 3.0, sz: d + 0.10 });
      glassBalustradeBatch.push({ x: cx, y: c.maxY + 0.45, z: cz, sx: w - 0.4, sy: 0.85, sz: 0.14 });
      steelHandrailBatch.push({ x: cx, y: c.maxY + 0.92, z: cz, sx: w + 0.18, sy: 0.14, sz: 0.34 });
    }
  }

  pushInstancedBatch(skyGroup, 'SKYPORT_TITANIUM_CLAD', new THREE.BoxGeometry(1, 1, 1), brushedTitaniumMat, titaniumCladBatch, false, !isSoftwareGl);
  pushInstancedBatch(skyGroup, 'SKYPORT_GLASS_BALUSTRADES', new THREE.BoxGeometry(1, 1, 1), architecturalGlassMat, glassBalustradeBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_STEEL_HANDRAILS', new THREE.BoxGeometry(1, 1, 1), darkCarbonFrameMat, steelHandrailBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_GATE_CANOPIES', new THREE.BoxGeometry(1, 1, 1), brushedTitaniumMat, gateCanopyBatch, false, true);
  pushInstancedBatch(skyGroup, 'SKYPORT_KIOSK_SCREENS', new THREE.BoxGeometry(1, 1, 1), cyanAccentMat, kioskScreenBatch, false, false);
  pushInstancedBatch(skyGroup, 'SKYPORT_CONCOURSE_BENCHES', new THREE.BoxGeometry(1, 1, 1), architecturalSlateMat, benchSeatBatch, false, true);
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

  // Clean Crisp Architectural Terminal Illumination (unshadowed PointLights)
  const centerHubLight = new THREE.PointLight(0xe0f2fe, 2.2, 52, 1.45);
  centerHubLight.position.set(0, 10.5, 0);
  skyGroup.add(centerHubLight);

  const westGateLight = new THREE.PointLight(0x7dd3fc, 1.5, 42, 1.5);
  westGateLight.position.set(-32, 8.2, 0);
  skyGroup.add(westGateLight);

  const eastGateLight = new THREE.PointLight(0x5eead4, 1.5, 42, 1.5);
  eastGateLight.position.set(32, 8.2, 0);
  skyGroup.add(eastGateLight);

  // Subtle decorative teal trim strip on central bridge pylons
  const pylonTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.6, 0.16), tealAccentMat);
  pylonTrim.position.set(1.86, 5.0, 7);
  skyGroup.add(pylonTrim);

  if (disposables) {
    const seen = new Set<object>();
    skyGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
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
