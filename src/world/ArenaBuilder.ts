import * as THREE from 'three';
import {
  ArenaMapDefinition,
  ColliderMaterialType,
  StaticBoxCollider,
} from '../../shared/mapData';
import { GraphicsQuality } from '../core/SettingsManager';
import { AdaptiveGraphicsManager } from '../performance/AdaptiveGraphicsManager';
import { resolveProfileForMode, getQualityProfile } from '../performance/QualityProfiles';
import {
  createCatwalkGrateTexture,
  createHazardStripeTexture,
  createIndustrialFloorTextures,
  createRibbedMetalBumpTexture,
} from './EnvironmentAssets';
import { buildNeonFoundryRemaster } from './NeonFoundryRemaster';
import { buildDustlineOutpostRemaster } from './DustlineOutpostRemaster';
import { buildSkyportTerminalRemaster } from './SkyportTerminalRemaster';
import { createMapRampPBRTextures } from './MapEnvironmentTextures';
import { createTexturedRampWedgeGeometry } from './WorldArchitectureKit';

type CyberiaVisualsBuilderFn = typeof import('./CyberiaCityRenderer').buildCyberia1999Visuals;
let cachedCyberiaVisualsBuilder: CyberiaVisualsBuilderFn | null = null;
let cyberiaVisualsLoadPromise: Promise<CyberiaVisualsBuilderFn> | null = null;

interface InstanceRecord {
  matrix: THREE.Matrix4;
  colorHex?: number;
}

/**
 * Collects instance transforms and optional per-instance colors for a modular
 * architectural batch and materializes a single GPU-instanced THREE.InstancedMesh.
 */
class ModularInstancedBatch {
  private records: InstanceRecord[] = [];
  private readonly tempObj = new THREE.Object3D();

  public addBox(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    colorHex?: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void {
    this.tempObj.position.set(cx, cy, cz);
    this.tempObj.rotation.set(rx, ry, rz);
    this.tempObj.scale.set(Math.max(0.01, sx), Math.max(0.01, sy), Math.max(0.01, sz));
    this.tempObj.updateMatrix();
    this.records.push({
      matrix: this.tempObj.matrix.clone(),
      colorHex,
    });
  }

  public get count(): number {
    return this.records.length;
  }

  public buildMesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    castShadow: boolean,
    receiveShadow: boolean
  ): THREE.InstancedMesh | null {
    if (this.records.length === 0) return null;
    const mesh = new THREE.InstancedMesh(geometry, material, this.records.length);
    const color = new THREE.Color();
    let hasColors = false;

    for (let i = 0; i < this.records.length; i++) {
      const rec = this.records[i];
      mesh.setMatrixAt(i, rec.matrix);
      if (rec.colorHex !== undefined) {
        color.setHex(rec.colorHex);
        mesh.setColorAt(i, color);
        hasColors = true;
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (hasColors && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.frustumCulled = false; // Full-arena static batch stays visible from any camera angle
    mesh.computeBoundingSphere();
    return mesh;
  }
}

export class ArenaBuilder {
  /**
   * Lazy-loads developer-only Neo-Cyberia 1999 visual builder chunk ONLY when
   * explicitly invoked for an authorized session. Normal players never download it.
   */
  public static async preloadMapVisuals(mapId: string): Promise<void> {
    if (mapId !== 'cyberia_1999') return;
    if (cachedCyberiaVisualsBuilder) return;
    if (!cyberiaVisualsLoadPromise) {
      cyberiaVisualsLoadPromise = import('./CyberiaCityRenderer').then((mod) => {
        cachedCyberiaVisualsBuilder = mod.buildCyberia1999Visuals;
        return mod.buildCyberia1999Visuals;
      });
    }
    await cyberiaVisualsLoadPromise;
  }

  public static buildArena(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    map: ArenaMapDefinition,
    quality: GraphicsQuality,
    isSoftwareGl: boolean
  ): {
    arenaGroup: THREE.Group;
    animatedLights: THREE.Object3D[];
    dispose: () => void;
  } {
    const arenaGroup = new THREE.Group();
    arenaGroup.name = `arena_${map.id}`;
    const animatedLights: THREE.Object3D[] = [];
    const disposables: Array<{ dispose: () => void }> = [];
    let isDisposed = false;

    const theme = map.theme;
    const activeProfile =
      quality === 'auto'
        ? AdaptiveGraphicsManager.getActiveProfile()
        : getQualityProfile(
            resolveProfileForMode(quality, AdaptiveGraphicsManager.getDetectedProfileId())
          );
    const resolvedBucket = activeProfile.arenaQualityBucket;
    const castsShadow =
      !isSoftwareGl &&
      activeProfile.shadowsEnabled &&
      (resolvedBucket === 'high' || resolvedBucket === 'ultra');
    const receivesShadow = !isSoftwareGl && activeProfile.shadowsEnabled;

    const texOpts = {
      anisotropyCap: activeProfile.anisotropy,
      textureSizeCap: activeProfile.textureSizeCap,
    };

    // 1. Procedural PBR Textures (Created once per map build, shared across batches)
    const { colorMap: floorTex, bumpMap: floorBump } = createIndustrialFloorTextures(
      renderer,
      theme.floorBaseHex,
      theme.floorGridHex,
      theme.floorSubGridHex,
      theme.floorAccentHex,
      texOpts
    );
    const { colorMap: grateTex, bumpMap: grateBump } = createCatwalkGrateTexture(renderer, texOpts);
    const ribbedBump = createRibbedMetalBumpTexture();
    const hazardTex = createHazardStripeTexture(renderer, '#f59e0b', texOpts);
    disposables.push(floorTex, floorBump, grateTex, grateBump, ribbedBump, hazardTex);

    // Shared material cache
    const materialCache = new Map<string, THREE.Material>();
    const getSharedStandardMaterial = (
      matType: ColliderMaterialType,
      colorHex: number,
      useHazardMap = false
    ): THREE.MeshStandardMaterial => {
      const key = `${matType}_${colorHex}_${useHazardMap ? 1 : 0}`;
      const existing = materialCache.get(key) as THREE.MeshStandardMaterial | undefined;
      if (existing) return existing;

      const isRibbed = matType === 'crate' || matType === 'painted_metal';
      const mat = new THREE.MeshStandardMaterial({
        color: useHazardMap ? 0xffffff : colorHex,
        map: useHazardMap ? hazardTex : null,
        bumpMap: isRibbed ? ribbedBump : null,
        bumpScale: isRibbed ? 0.025 : 0,
        roughness:
          matType === 'concrete'
            ? 0.84
            : matType === 'dark_steel'
            ? 0.34
            : matType === 'crate'
            ? 0.56
            : matType === 'ramp'
            ? 0.52
            : matType === 'pillar'
            ? 0.44
            : 0.42,
        metalness:
          matType === 'dark_steel' || matType === 'catwalk'
            ? 0.82
            : matType === 'painted_metal' || matType === 'ramp' || matType === 'pillar'
            ? 0.58
            : matType === 'crate'
            ? 0.46
            : 0.18,
      });
      materialCache.set(key, mat);
      disposables.push(mat);
      return mat;
    };

    const getSharedEmissiveMaterial = (
      emissiveHex: number,
      intensity = 1.45
    ): THREE.MeshStandardMaterial => {
      const key = `emissive_${emissiveHex}_${intensity}`;
      const existing = materialCache.get(key) as THREE.MeshStandardMaterial | undefined;
      if (existing) return existing;
      const mat = new THREE.MeshStandardMaterial({
        color: emissiveHex,
        emissive: emissiveHex,
        emissiveIntensity: intensity,
        roughness: 0.22,
        metalness: 0.45,
      });
      materialCache.set(key, mat);
      disposables.push(mat);
      return mat;
    };

    const trimDarkMat = getSharedStandardMaterial('dark_steel', 0x0f172a, false);
    const trimSteelMat = getSharedStandardMaterial('painted_metal', 0x334155, false);

    // Instanced Batch Materials (white base color so per-instance setColorAt tints accurately)
    const instancedWallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: ribbedBump,
      bumpScale: 0.018,
      roughness: 0.52,
      metalness: 0.48,
    });
    const instancedPillarShaftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.64,
    });
    const instancedCrateCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: ribbedBump,
      bumpScale: 0.03,
      roughness: 0.56,
      metalness: 0.46,
    });
    const instancedHazardCoreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hazardTex,
      roughness: 0.48,
      metalness: 0.42,
    });
    const instancedEmissiveCyanMat = getSharedEmissiveMaterial(0x06b6d4, 1.5);
    const instancedEmissiveCrimsonMat = getSharedEmissiveMaterial(0xf43f5e, 1.5);
    const instancedEmissiveAmberMat = getSharedEmissiveMaterial(0xf59e0b, 1.5);
    const instancedEmissiveVioletMat = getSharedEmissiveMaterial(theme.ringAccentHex, 1.45);

    const catwalkGrateMat = new THREE.MeshStandardMaterial({
      color:
        map.id === 'dustline_outpost'
          ? 0xa88f6e
          : map.id === 'skyport_terminal'
          ? 0x93a2b4
          : map.id === 'neon_foundry'
          ? 0xc2ccd8
          : 0xffffff,
      map: grateTex,
      bumpMap: grateBump,
      bumpScale: 0.03,
      roughness:
        map.id === 'dustline_outpost'
          ? 0.80
          : map.id === 'skyport_terminal'
          ? 0.58
          : map.id === 'neon_foundry'
          ? 0.52
          : 0.42,
      metalness:
        map.id === 'dustline_outpost'
          ? 0.24
          : map.id === 'skyport_terminal'
          ? 0.36
          : map.id === 'neon_foundry'
          ? 0.62
          : 0.78,
      envMapIntensity:
        map.id === 'dustline_outpost'
          ? 0.34
          : map.id === 'skyport_terminal'
          ? 0.42
          : map.id === 'neon_foundry'
          ? 0.50
          : 1.0,
    });

    disposables.push(
      instancedWallMat,
      instancedPillarShaftMat,
      instancedCrateCoreMat,
      instancedHazardCoreMat,
      catwalkGrateMat
    );

    // Shared Unit Geometries for Modular InstancedMesh System
    const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    // Chamfered 8-sided industrial column shaft rotated 22.5 deg so flat faces align with cardinal axes
    const unitOctaPillarGeo = new THREE.CylinderGeometry(0.52, 0.52, 1, 8);
    unitOctaPillarGeo.rotateY(Math.PI / 8);
    disposables.push(unitBoxGeo, unitOctaPillarGeo);

    // Modular Instanced Collectors
    const wallPanelsBatch = new ModularInstancedBatch();
    const pillarShaftBatch = new ModularInstancedBatch();
    const crateCoreBatch = new ModularInstancedBatch();
    const hazardCoreBatch = new ModularInstancedBatch();
    const trimDarkBatch = new ModularInstancedBatch();
    const trimSteelBatch = new ModularInstancedBatch();
    const emissiveCyanBatch = new ModularInstancedBatch();
    const emissiveCrimsonBatch = new ModularInstancedBatch();
    const emissiveAmberBatch = new ModularInstancedBatch();
    const emissiveVioletBatch = new ModularInstancedBatch();

    const routeEmissiveBox = (
      hex: number | undefined,
      cx: number,
      cy: number,
      cz: number,
      sx: number,
      sy: number,
      sz: number
    ) => {
      if (!hex) return;
      if (hex === 0xf43f5e || hex === 0xef4444) {
        emissiveCrimsonBatch.addBox(cx, cy, cz, sx, sy, sz);
      } else if (hex === 0xf59e0b || hex === 0xfbbf24) {
        emissiveAmberBatch.addBox(cx, cy, cz, sx, sy, sz);
      } else if (hex === 0xa855f7 || hex === 0x8b5cf6) {
        emissiveVioletBatch.addBox(cx, cy, cz, sx, sy, sz);
      } else {
        emissiveCyanBatch.addBox(cx, cy, cz, sx, sy, sz);
      }
    };

    // 2. Industrial Multi-Panel Floor Plane (Scale repeat dynamically so 400x400m maps keep crisp 5m tiles)
    const repeatX = Math.max(24, Math.round(map.sizeX / 5));
    const repeatZ = Math.max(24, Math.round(map.sizeZ / 5));
    floorTex.repeat.set(repeatX, repeatZ);
    floorBump.repeat.set(repeatX, repeatZ);

    // For NEO-CYBERIA 1999, use a clean dark weathered metropolitan concrete/asphalt base slab
    // instead of the legacy magenta synthwave grid so open yards & transit corridors look grounded.
    const floorMat =
      map.id === 'cyberia_1999'
        ? new THREE.MeshStandardMaterial({
            color: 0x202533,
            bumpMap: floorBump,
            bumpScale: 0.025,
            roughness: 0.9,
            metalness: 0.06,
          })
        : new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: floorTex,
            bumpMap: floorBump,
            bumpScale: 0.035,
            roughness: 0.68,
            metalness: 0.22,
          });
    const floorGeo = new THREE.PlaneGeometry(map.sizeX, map.sizeZ);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = receivesShadow;
    arenaGroup.add(floorMesh);
    disposables.push(floorGeo, floorMat);

    // 3. Disjoint Floor Markings, Central Caution Ring & Entry Bay Guidance (+0.02Y to prevent Z-fighting)
    const alphaZoneMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const omegaZoneMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    });
    const laneLineMat = new THREE.MeshBasicMaterial({
      color: theme.ringAccentHex,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const amberMarkMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });

    const zoneZ = map.sizeZ * 0.375;
    const zoneGeo = new THREE.PlaneGeometry(36, 12);
    const alphaZone = new THREE.Mesh(zoneGeo, alphaZoneMat);
    alphaZone.rotation.x = -Math.PI / 2;
    alphaZone.position.set(0, 0.02, -zoneZ);

    const omegaZone = new THREE.Mesh(zoneGeo, omegaZoneMat);
    omegaZone.rotation.x = -Math.PI / 2;
    omegaZone.position.set(0, 0.02, zoneZ);

    const coreRingGeo = new THREE.RingGeometry(11.2, 11.65, 32);
    const coreFloorRing = new THREE.Mesh(coreRingGeo, amberMarkMat);
    coreFloorRing.rotation.x = -Math.PI / 2;
    coreFloorRing.position.set(0, 0.022, 0);

    const laneStripGeo = new THREE.PlaneGeometry(0.28, map.sizeZ * 0.6);
    const westLaneLine = new THREE.Mesh(laneStripGeo, laneLineMat);
    westLaneLine.rotation.x = -Math.PI / 2;
    westLaneLine.position.set(-22, 0.018, 0);

    const eastLaneLine = new THREE.Mesh(laneStripGeo, laneLineMat);
    eastLaneLine.rotation.x = -Math.PI / 2;
    eastLaneLine.position.set(22, 0.018, 0);

    const isWorldRebornMap =
      map.id === 'neon_foundry' || map.id === 'dustline_outpost' || map.id === 'skyport_terminal';

    if (map.id !== 'cyberia_1999' && !isWorldRebornMap) {
      arenaGroup.add(alphaZone, omegaZone, coreFloorRing, westLaneLine, eastLaneLine);
    }
    disposables.push(
      zoneGeo,
      coreRingGeo,
      laneStripGeo,
      alphaZoneMat,
      omegaZoneMat,
      laneLineMat,
      amberMarkMat
    );

    // 4. Populate Modular Architectural Batches & Landmark Meshes from Shared Map Colliders
    for (const c of map.colliders) {
      const sx = c.maxX - c.minX;
      const sy = c.maxY - c.minY;
      const sz = c.maxZ - c.minZ;
      const cx = (c.minX + c.maxX) / 2;
      const cy = (c.minY + c.maxY) / 2;
      const cz = (c.minZ + c.maxZ) / 2;

      // 4A. Sloped Ramps (UV-Mapped Wedge Geometry + Map-Specific PBR Anti-Slip Tread + Curb Stringers)
      if (c.isRamp && c.rampAxis) {
        const wedgeGeo = createTexturedRampWedgeGeometry(sx, sy, sz, c.rampAxis, 2.2);
        let rampMat: THREE.MeshStandardMaterial;
        if (map.id === 'neon_foundry' || map.id === 'dustline_outpost' || map.id === 'skyport_terminal') {
          const rampMode =
            map.id === 'neon_foundry'
              ? 'foundry'
              : map.id === 'dustline_outpost'
              ? 'dustline'
              : 'skyport';
          const rampKey = `world_reborn_ramp_${rampMode}`;
          const existingRamp = materialCache.get(rampKey) as THREE.MeshStandardMaterial | undefined;
          if (existingRamp) {
            rampMat = existingRamp;
          } else {
            const rampMaps = createMapRampPBRTextures(rampMode, texOpts);
            if (rampMaps.colorMap) disposables.push(rampMaps.colorMap);
            if (rampMaps.normalMap) disposables.push(rampMaps.normalMap);
            if (rampMaps.roughnessMap) disposables.push(rampMaps.roughnessMap);
            rampMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              ...(rampMaps.colorMap ? { map: rampMaps.colorMap } : { color: c.color }),
              ...(rampMaps.normalMap
                ? { normalMap: rampMaps.normalMap, normalScale: new THREE.Vector2(0.85, 0.85) }
                : {}),
              ...(rampMaps.roughnessMap ? { roughnessMap: rampMaps.roughnessMap } : {}),
              roughness: rampMode === 'dustline' ? 0.9 : rampMode === 'foundry' ? 0.68 : 0.52,
              metalness: rampMode === 'dustline' ? 0.08 : rampMode === 'foundry' ? 0.42 : 0.28,
              envMapIntensity: rampMode === 'dustline' ? 0.35 : 0.65,
            });
            materialCache.set(rampKey, rampMat);
            disposables.push(rampMat);
          }
        } else if (map.id === 'cyberia_1999') {
          const cybRampKey = 'cyberia_arch_concrete_ramp';
          const existingRamp = materialCache.get(cybRampKey) as THREE.MeshStandardMaterial | undefined;
          if (existingRamp) {
            rampMat = existingRamp;
          } else {
            rampMat = new THREE.MeshStandardMaterial({
              color: 0x3b4459,
              roughness: 0.78,
              metalness: 0.24,
              envMapIntensity: 0.42,
            });
            materialCache.set(cybRampKey, rampMat);
            disposables.push(rampMat);
          }
        } else {
          rampMat = getSharedStandardMaterial('ramp', c.color, false);
        }
        const mesh = new THREE.Mesh(wedgeGeo, rampMat);
        mesh.position.set(cx, c.minY, cz);
        mesh.receiveShadow = receivesShadow;
        mesh.castShadow = castsShadow;
        arenaGroup.add(mesh);
        disposables.push(wedgeGeo);

        // Sloped side curb rails aligned cleanly with ramp pitch (no awkward horizontal floating bars)
        const isZRamp = c.rampAxis === 'z+' || c.rampAxis === 'z-';
        const slopeLen = Math.hypot(isZRamp ? sz : sx, sy);
        const pitch = Math.atan2(sy, isZRamp ? sz : sx);
        if (map.id === 'neon_foundry' || map.id === 'skyport_terminal') {
          if (isZRamp) {
            const rx = c.rampAxis === 'z+' ? -pitch : pitch;
            trimDarkBatch.addBox(c.minX + 0.08, c.minY + sy * 0.5 + 0.06, cz, 0.16, 0.14, slopeLen, undefined, rx, 0, 0);
            trimDarkBatch.addBox(c.maxX - 0.08, c.minY + sy * 0.5 + 0.06, cz, 0.16, 0.14, slopeLen, undefined, rx, 0, 0);
          } else {
            const rz = c.rampAxis === 'x+' ? pitch : -pitch;
            trimDarkBatch.addBox(cx, c.minY + sy * 0.5 + 0.06, c.minZ + 0.08, slopeLen, 0.14, 0.16, undefined, 0, 0, rz);
            trimDarkBatch.addBox(cx, c.minY + sy * 0.5 + 0.06, c.maxZ - 0.08, slopeLen, 0.14, 0.16, undefined, 0, 0, rz);
          }
        } else if (map.id !== 'dustline_outpost') {
          if (isZRamp) {
            trimDarkBatch.addBox(c.minX + 0.09, c.minY + sy * 0.5, cz, 0.16, 0.14, sz);
            trimDarkBatch.addBox(c.maxX - 0.09, c.minY + sy * 0.5, cz, 0.16, 0.14, sz);
          } else {
            trimDarkBatch.addBox(cx, c.minY + sy * 0.5, c.minZ + 0.09, sx, 0.14, 0.16);
            trimDarkBatch.addBox(cx, c.minY + sy * 0.5, c.maxZ - 0.09, sx, 0.14, 0.16);
          }
        }
        continue;
      }

      // Skip legacy generic primitive shells for colliders that have bespoke sculpted 3D meshes
      // in their respective World Reborn map builders (eliminates primitive bleed-through & Z-fighting)
      if (
        map.id === 'dustline_outpost' &&
        (c.material === 'pillar' ||
          c.id.startsWith('bunker_north') ||
          c.id.startsWith('bunker_south') ||
          c.id === 'outpost_parapet_n' ||
          c.id === 'outpost_parapet_s' ||
          c.id === 'ridge_east_shield' ||
          c.id === 'cargo_w_main' ||
          c.id === 'cargo_w_south' ||
          c.id === 'outpost_tower_core' ||
          c.id === 'spawn_shield_n' ||
          c.id === 'spawn_shield_s')
      ) {
        continue;
      }
      if (
        map.id === 'skyport_terminal' &&
        (c.id.startsWith('kiosk_') ||
          c.id === 'scanner_arch_w' ||
          c.id === 'scanner_arch_e' ||
          c.id === 'spawn_shield_n' ||
          c.id === 'spawn_shield_s' ||
          c.id === 'terminal_pylon_n' ||
          c.id === 'terminal_pylon_s' ||
          c.id === 'gate_west_cover' ||
          c.id === 'gate_east_cover' ||
          c.id === 'gate_west_rail_outer' ||
          c.id === 'gate_east_rail_outer')
      ) {
        continue;
      }

      // 4B. Central Reactor Core Monolith (`core_monolith`) — Multi-Tier Industrial Turbine Landmark
      if (c.id === 'core_monolith') {
        if (map.id === 'neon_foundry') {
          // NeonFoundryRemaster authors the complete sculpted multi-tier containment reactor
          continue;
        }
        const coreGroup = new THREE.Group();
        const baseMat = getSharedStandardMaterial(c.material, c.color, false);

        // Armored Pedestal + Top Cap via Instanced Trim
        trimDarkBatch.addBox(cx, c.minY + sy * 0.17, cz, sx, sy * 0.34, sz);
        trimDarkBatch.addBox(cx, c.maxY - 0.19, cz, sx + 0.12, 0.38, sz + 0.12);

        // 4 Corner Containment Pylons via Instanced Steel
        const pOff = sx * 0.41;
        for (const [px, pz] of [
          [-pOff, -pOff],
          [pOff, -pOff],
          [-pOff, pOff],
          [pOff, pOff],
        ]) {
          trimSteelBatch.addBox(cx + px, cy, cz + pz, 0.68, sy, 0.68);
        }

        // Cylindrical Reactor Vessel & 3 Glowing Plasma Containment Rings
        const coreCylGeo = new THREE.CylinderGeometry(sx * 0.42, sx * 0.45, sy * 0.96, 16);
        const coreCylMesh = new THREE.Mesh(coreCylGeo, baseMat);
        coreCylMesh.position.set(cx, cy, cz);
        coreGroup.add(coreCylMesh);

        const ringGeo = new THREE.CylinderGeometry(sx * 0.46, sx * 0.46, 0.14, 16);
        const ringMat = getSharedEmissiveMaterial(c.emissiveColor || 0x06b6d4, 1.75);
        for (const rFrac of [0.45, 0.65, 0.85]) {
          const rMesh = new THREE.Mesh(ringGeo, ringMat);
          rMesh.position.set(cx, c.minY + sy * rFrac, cz);
          coreGroup.add(rMesh);
        }

        arenaGroup.add(coreGroup);
        disposables.push(coreCylGeo, ringGeo);
        continue;
      }

      // 4C. Reinforced Modular Industrial Pillars (`c.material === 'pillar'`)
      if (c.material === 'pillar') {
        // Chamfered 8-sided central column shaft
        pillarShaftBatch.addBox(cx, cy, cz, sx * 0.84, sy, sz * 0.84, c.color);

        // Stepped heavy base anchor plinth & upper load-spreader capital
        trimDarkBatch.addBox(cx, c.minY + 0.28, cz, sx, 0.56, sz);
        trimDarkBatch.addBox(cx, c.minY + 0.68, cz, sx * 0.92, 0.24, sz * 0.92);
        trimDarkBatch.addBox(cx, c.maxY - 0.28, cz, sx, 0.56, sz);

        // 4 Vertical Corner Armor Flanges
        const cOffX = sx * 0.38;
        const cOffZ = sz * 0.38;
        for (const [fx, fz] of [
          [-cOffX, -cOffZ],
          [cOffX, -cOffZ],
          [-cOffX, cOffZ],
          [cOffX, cOffZ],
        ]) {
          trimDarkBatch.addBox(cx + fx, cy, cz + fz, 0.22, sy * 0.88, 0.22);
        }

        // Lower & Upper Structural Steel Tension Collars
        trimSteelBatch.addBox(cx, c.minY + Math.min(sy * 0.38, 2.2), cz, sx * 0.95, 0.22, sz * 0.95);
        if (sy > 4.2) {
          trimSteelBatch.addBox(cx, c.minY + sy * 0.68, cz, sx * 0.95, 0.22, sz * 0.95);
        }

        // Recessed Vertical Diagnostic Light Strips on Pillar Faces (suppressed on Neon Foundry remaster)
        if (c.emissiveColor && map.id !== 'neon_foundry') {
          routeEmissiveBox(c.emissiveColor, cx, cy, cz, sx * 0.91, sy * 0.52, 0.14);
          routeEmissiveBox(c.emissiveColor, cx, cy, cz, 0.14, sy * 0.52, sz * 0.91);
        }
        continue;
      }

      // 4D. Elevated Maintenance Catwalks (`catwalk`) — Grate Deck + Instanced Fascia & Handrails
      if (c.material === 'catwalk') {
        const deckHeight = Math.min(0.48, sy);
        trimDarkBatch.addBox(cx, c.maxY - deckHeight / 2, cz, sx, deckHeight, sz);
        if (sy > deckHeight + 0.05) {
          wallPanelsBatch.addBox(
            cx,
            c.minY + (sy - deckHeight) / 2,
            cz,
            sx * 0.92,
            sy - deckHeight,
            sz * 0.96,
            c.color
          );
        }

        // Outer edge safety rail & modular stanchion posts
        const outerX = cx < 0 ? c.minX + 0.12 : c.maxX - 0.12;
        trimSteelBatch.addBox(outerX, c.maxY + 0.92, cz, 0.1, 0.08, sz * 0.92);
        trimSteelBatch.addBox(outerX, c.maxY + 0.48, cz, 0.08, 0.06, sz * 0.92);
        const postSteps = Math.max(2, Math.floor(sz / 6));
        for (let p = 0; p <= postSteps; p++) {
          const pz = c.minZ + sz * 0.06 + (p / postSteps) * (sz * 0.88);
          trimDarkBatch.addBox(outerX, c.maxY + 0.48, pz, 0.12, 0.96, 0.12);
        }

        // Top perforated steel grate surface (+0.015Y above deck top to prevent Z-fighting)
        const grateGeo = new THREE.PlaneGeometry(sx - 0.2, sz - 0.2);
        const grateMesh = new THREE.Mesh(grateGeo, catwalkGrateMat);
        grateMesh.rotation.x = -Math.PI / 2;
        grateMesh.position.set(cx, c.maxY + 0.015, cz);
        arenaGroup.add(grateMesh);
        disposables.push(grateGeo);

        if (c.emissiveColor && map.id !== 'neon_foundry') {
          routeEmissiveBox(c.emissiveColor, cx, c.maxY - 0.12, cz, sx + 0.04, 0.08, sz + 0.04);
        }
        continue;
      }

      // 4E. Overhead Slide-Under Ventilation Ducts (`slide_duct_west`, `slide_duct_east`) with Spinning Fans
      if (c.id.startsWith('slide_duct_') && !c.id.includes('_post_')) {
        if (map.id !== 'neon_foundry') {
          wallPanelsBatch.addBox(cx, cy, cz, sx, sy, sz, c.color);
          emissiveAmberBatch.addBox(cx, c.minY + 0.08, cz, sx + 0.06, 0.14, sz + 0.06);
          trimSteelBatch.addBox(cx, c.maxY - 0.1, cz, sx + 0.08, 0.16, sz + 0.08);
        }

        const fanGroup = new THREE.Group();
        fanGroup.position.set(cx, cy, cz);
        const bladeGeo = new THREE.BoxGeometry(1.4, 0.18, 0.08);
        for (let b = 0; b < 4; b++) {
          const blade = new THREE.Mesh(bladeGeo, trimSteelMat);
          blade.rotation.z = (b * Math.PI) / 4;
          fanGroup.add(blade);
        }
        animatedLights.push(fanGroup);
        arenaGroup.add(fanGroup);
        disposables.push(bladeGeo);
        continue;
      }

      // 4F. Distinct Industrial Cover: Corrugated Cargo Containers (`c.material === 'crate'`)
      if (c.material === 'crate') {
        // Recessed corrugated steel container core
        crateCoreBatch.addBox(cx, cy, cz, sx - 0.04, sy - 0.04, sz - 0.04, c.color);

        // Top and bottom heavy frame rails
        trimDarkBatch.addBox(cx, c.maxY - 0.09, cz, sx + 0.03, 0.16, sz + 0.03);
        trimDarkBatch.addBox(cx, c.minY + 0.09, cz, sx + 0.03, 0.16, sz + 0.03);

        // Dual recessed forklift pockets at container base
        const forkSpan = Math.min(0.65, sx * 0.26);
        trimSteelBatch.addBox(cx - forkSpan, c.minY + 0.1, cz, 0.34, 0.12, sz + 0.06);
        trimSteelBatch.addBox(cx + forkSpan, c.minY + 0.1, cz, 0.34, 0.12, sz + 0.06);

        // 4 Vertical Corner Posts + 8 ISO Corner Castings
        for (const [vx, vz] of [
          [c.minX + 0.07, c.minZ + 0.07],
          [c.maxX - 0.07, c.minZ + 0.07],
          [c.minX + 0.07, c.maxZ - 0.07],
          [c.maxX - 0.07, c.maxZ - 0.07],
        ]) {
          trimDarkBatch.addBox(vx, cy, vz, 0.16, sy, 0.16);
          trimSteelBatch.addBox(vx, c.maxY - 0.1, vz, 0.22, 0.22, 0.22);
          trimSteelBatch.addBox(vx, c.minY + 0.1, vz, 0.22, 0.22, 0.22);
        }

        // Container Door Locking Bars & Stiffener Ribs
        trimSteelBatch.addBox(cx - sx * 0.18, cy, cz, 0.08, sy * 0.82, sz + 0.02);
        trimSteelBatch.addBox(cx + sx * 0.18, cy, cz, 0.08, sy * 0.82, sz + 0.02);
        continue;
      }

      // 4G. Distinct Industrial Cover: Framed Tactical Blast Barricades (`c.material === 'hazard'`)
      if (c.material === 'hazard') {
        hazardCoreBatch.addBox(cx, cy, cz, sx - 0.04, sy - 0.08, sz - 0.04);

        // Heavy floor stabilizer skids & side armor cheeks
        trimDarkBatch.addBox(cx, c.minY + 0.1, cz, sx + 0.12, 0.2, sz + 0.14);
        trimDarkBatch.addBox(c.minX + 0.08, cy, cz, 0.18, sy, sz + 0.06);
        trimDarkBatch.addBox(c.maxX - 0.08, cy, cz, 0.18, sy, sz + 0.06);

        // Top defilade armor shield lip & lifting lugs
        trimSteelBatch.addBox(cx, c.maxY - 0.09, cz, sx + 0.08, 0.18, sz + 0.1);
        trimSteelBatch.addBox(cx - sx * 0.28, c.maxY + 0.04, cz, 0.18, 0.12, 0.18);
        trimSteelBatch.addBox(cx + sx * 0.28, c.maxY + 0.04, cz, 0.18, 0.12, 0.18);

        // Dual inset amber warning strobes at top corners
        emissiveAmberBatch.addBox(c.minX + 0.24, c.maxY - 0.09, cz, 0.22, 0.08, sz + 0.12);
        emissiveAmberBatch.addBox(c.maxX - 0.24, c.maxY - 0.09, cz, 0.22, 0.08, sz + 0.12);
        continue;
      }

      // 4H. Modular Industrial Wall Sections (`concrete`, `dark_steel`, `painted_metal`)
      // For Skyport Terminal perimeter walls, render only the lower 4.2m architectural titanium dado visually
      // so the upper 4.2m..10m panoramic observation glazing opens cleanly to the exterior orbital vista
      // (full 10m gameplay collision in shared/mapData.ts remains 100% untouched).
      if (map.id === 'skyport_terminal' && c.id.startsWith('wall_')) {
        const dadoH = Math.min(sy, 4.2);
        wallPanelsBatch.addBox(cx, c.minY + dadoH * 0.5, cz, sx, dadoH, sz, 0x2a3b52);
        trimDarkBatch.addBox(cx, c.minY + 0.16, cz, sx + 0.06, 0.32, sz + 0.06);
        trimSteelBatch.addBox(cx, c.minY + dadoH - 0.12, cz, sx + 0.08, 0.24, sz + 0.08);
        continue;
      }
      let resolvedWallColor = c.color;
      if (map.id === 'cyberia_1999' && typeof c.color === 'number') {
        if (
          c.color === 0x241445 ||
          c.color === 0x2e1a54 ||
          c.color === 0x331d63 ||
          c.color === 0x2a1454
        ) {
          resolvedWallColor = 0x2a3144;
        } else if (
          c.color === 0x1e1136 ||
          c.color === 0x2a1b52 ||
          c.color === 0x171033 ||
          c.color === 0x140d2b
        ) {
          resolvedWallColor = 0x22293b;
        }
      }
      wallPanelsBatch.addBox(cx, cy, cz, sx, sy, sz, resolvedWallColor);

      // Base Armored Plinth & Top Cornice Cap
      trimDarkBatch.addBox(cx, c.minY + 0.16, cz, sx + 0.06, 0.32, sz + 0.06);
      trimDarkBatch.addBox(cx, c.maxY - 0.14, cz, sx + 0.06, 0.28, sz + 0.06);

      // Mid-wall horizontal structural stringer for walls taller than 2.2m
      if (sy >= 2.2 && map.id !== 'dustline_outpost') {
        trimSteelBatch.addBox(cx, c.minY + sy * 0.52, cz, sx + 0.04, 0.16, sz + 0.04);
      }

      // Modular Vertical I-Beam Mullions every ~4.5m along the dominant horizontal axis
      const dominantSpan = Math.max(sx, sz);
      if (dominantSpan >= 4.0 && sy >= 1.8) {
        const isXMajor = sx >= sz;
        const bayCount = Math.min(18, Math.max(2, Math.round(dominantSpan / 4.5)));
        for (let b = 1; b < bayCount; b++) {
          const frac = b / bayCount - 0.5;
          if (isXMajor) {
            const mx = cx + frac * sx;
            trimDarkBatch.addBox(mx, cy, cz, 0.26, sy * 0.96, sz + 0.08);
          } else {
            const mz = cz + frac * sz;
            trimDarkBatch.addBox(cx, cy, mz, sx + 0.08, sy * 0.96, 0.26);
          }
        }
      }

      if (
        c.emissiveColor &&
        map.id !== 'neon_foundry' &&
        map.id !== 'dustline_outpost' &&
        map.id !== 'skyport_terminal'
      ) {
        routeEmissiveBox(c.emissiveColor, cx, c.maxY - 0.18, cz, sx + 0.07, 0.09, sz + 0.07);
      }
    }

    // 5. Perimeter Structural Buttresses, Conduit Stringers & Vertical Beacons (Scaled to map.sizeX / map.sizeZ)
    // Dustline Outpost & Skyport Terminal author their own bespoke perimeter fortifications and glazed curtain walls.
    const halfX = map.sizeX / 2 - 1.3;
    const halfZ = map.sizeZ / 2 - 1.3;
    if (
      map.id !== 'dustline_outpost' &&
      map.id !== 'skyport_terminal' &&
      map.id !== 'cyberia_1999'
    ) {
      const buttressSpan = (map.sizeX - 8) / 10;
      for (let i = 0; i < 40; i++) {
        const wallIdx = Math.floor(i / 10);
        const step = (i % 10) - 4.5;
        const offset = step * buttressSpan;
        if (wallIdx === 0) {
          trimDarkBatch.addBox(offset, 4.9, -halfZ, 0.85, 9.8, 1.1);
        } else if (wallIdx === 1) {
          trimDarkBatch.addBox(offset, 4.9, halfZ, 0.85, 9.8, 1.1);
        } else if (wallIdx === 2) {
          trimDarkBatch.addBox(-halfX, 4.9, offset, 1.1, 9.8, 0.85);
        } else {
          trimDarkBatch.addBox(halfX, 4.9, offset, 1.1, 9.8, 0.85);
        }
      }

      for (let i = 0; i < 24; i++) {
        const side = i < 12 ? -1 : 1;
        const idx = i % 12;
        const zPos = (-5.5 + idx) * (map.sizeZ / 13.5);
        trimSteelBatch.addBox(side * (halfX - 0.2), 6.8, zPos, 0.48, 0.52, 8.8);
      }
    }

    if (
      map.id !== 'neon_foundry' &&
      map.id !== 'dustline_outpost' &&
      map.id !== 'skyport_terminal'
    ) {
      for (let i = 0; i < 16; i++) {
        const side = i < 8 ? -1 : 1;
        const idx = i % 8;
        const zPos = (-3.5 + idx) * (map.sizeZ / 10);
        routeEmissiveBox(theme.ringAccentHex, side * (halfX - 0.5), 5.4, zPos, 0.12, 2.6, 0.12);
      }
    }

    // 6. Map-Specific Landmarks & Nostalgic-Cyber 1999 Metropolis Architecture
    if (map.id === 'neon_foundry') {
      // Zone B — Alpha Entry Portal Gantry Arches (Instanced)
      for (const xSide of [-13.5, 13.5]) {
        wallPanelsBatch.addBox(xSide, 5.1, -39, 10.5, 0.65, 1.2, 0x1e3048);
        emissiveCyanBatch.addBox(xSide, 4.78, -39, 9.2, 0.12, 1.26);
        trimDarkBatch.addBox(xSide < 0 ? -18.4 : 18.4, 2.6, -39, 0.9, 5.2, 1.2);
      }

      // Zone C — Omega Entry Heavy Smelting Manifolds & Overhead Pipe Bridge
      const omegaMat = getSharedStandardMaterial('dark_steel', 0x2d1e28, false);
      const omegaTrimMat = getSharedEmissiveMaterial(0xf59e0b, 1.45);
      const pipeGeo = new THREE.CylinderGeometry(0.38, 0.38, 28, 12);
      for (const yOff of [5.4, 6.4]) {
        const pipeBridge = new THREE.Mesh(pipeGeo, omegaMat);
        pipeBridge.rotation.z = Math.PI / 2;
        pipeBridge.position.set(0, yOff, 39);
        arenaGroup.add(pipeBridge);
      }
      const manifoldCollarGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.6, 12);
      for (const xCollar of [-10, -4, 4, 10]) {
        const collar = new THREE.Mesh(manifoldCollarGeo, omegaTrimMat);
        collar.rotation.z = Math.PI / 2;
        collar.position.set(xCollar, 5.9, 39);
        arenaGroup.add(collar);
      }
      disposables.push(pipeGeo, manifoldCollarGeo);

      // Flagship Visual World Remaster for NEON FOUNDRY (multi-zone PBR floors, industrial roof deck,
      // traveling bridge crane, engineered plasma reactor, smelting bays, turbines, machinery & catwalks)
      buildNeonFoundryRemaster(
        arenaGroup,
        map,
        resolvedBucket === 'low' || isSoftwareGl,
        disposables,
        animatedLights,
        texOpts
      );
    } else if (map.id === 'dustline_outpost') {
      // Complete 3D Desert Military Outpost Reconstruction for DUSTLINE OUTPOST
      buildDustlineOutpostRemaster(
        arenaGroup,
        map,
        resolvedBucket === 'low',
        isSoftwareGl,
        disposables,
        animatedLights,
        texOpts
      );
    } else if (map.id === 'skyport_terminal') {
      // Complete 3D Orbital Transport Terminal Reconstruction for SKYPORT TERMINAL
      buildSkyportTerminalRemaster(
        arenaGroup,
        map,
        resolvedBucket === 'low',
        isSoftwareGl,
        disposables,
        animatedLights,
        texOpts
      );
    } else if (map.id === 'cyberia_1999') {
      // Lazy-loaded Tokyo-inspired NEO-CYBERIA 1999 Megacity Visuals (developer-only chunk)
      if (cachedCyberiaVisualsBuilder) {
        cachedCyberiaVisualsBuilder(arenaGroup, animatedLights, disposables, {
          wallPanelsBatch,
          trimDarkBatch,
          trimSteelBatch,
          emissiveCyanBatch,
          emissiveCrimsonBatch,
          emissiveAmberBatch,
          emissiveVioletBatch,
          routeEmissiveBox,
        });
      } else {
        void ArenaBuilder.preloadMapVisuals('cyberia_1999').then(() => {
          if (isDisposed || !cachedCyberiaVisualsBuilder) return;
          const asyncWallBatch = new ModularInstancedBatch();
          const asyncTrimDarkBatch = new ModularInstancedBatch();
          const asyncTrimSteelBatch = new ModularInstancedBatch();
          const asyncCyanBatch = new ModularInstancedBatch();
          const asyncCrimsonBatch = new ModularInstancedBatch();
          const asyncAmberBatch = new ModularInstancedBatch();
          const asyncVioletBatch = new ModularInstancedBatch();
          const asyncRouteEmissive = (
            hex: number | undefined,
            cx: number,
            cy: number,
            cz: number,
            sx: number,
            sy: number,
            sz: number
          ) => {
            if (hex === 0xf43f5e || hex === 0xef4444 || hex === 0xff2a5f) {
              asyncCrimsonBatch.addBox(cx, cy, cz, sx, sy, sz);
            } else if (hex === 0xf59e0b || hex === 0xfbbf24 || hex === 0xf97316) {
              asyncAmberBatch.addBox(cx, cy, cz, sx, sy, sz);
            } else if (hex === 0xa855f7 || hex === 0xd946ef || hex === 0xc084fc) {
              asyncVioletBatch.addBox(cx, cy, cz, sx, sy, sz);
            } else {
              asyncCyanBatch.addBox(cx, cy, cz, sx, sy, sz);
            }
          };

          cachedCyberiaVisualsBuilder(arenaGroup, animatedLights, disposables, {
            wallPanelsBatch: asyncWallBatch,
            trimDarkBatch: asyncTrimDarkBatch,
            trimSteelBatch: asyncTrimSteelBatch,
            emissiveCyanBatch: asyncCyanBatch,
            emissiveCrimsonBatch: asyncCrimsonBatch,
            emissiveAmberBatch: asyncAmberBatch,
            emissiveVioletBatch: asyncVioletBatch,
            routeEmissiveBox: asyncRouteEmissive,
          });

          const asyncMeshes = [
            asyncWallBatch.buildMesh(unitBoxGeo, instancedWallMat, castsShadow, receivesShadow),
            asyncTrimDarkBatch.buildMesh(unitBoxGeo, trimDarkMat, false, receivesShadow),
            asyncTrimSteelBatch.buildMesh(unitBoxGeo, trimSteelMat, false, receivesShadow),
            asyncCyanBatch.buildMesh(unitBoxGeo, instancedEmissiveCyanMat, false, false),
            asyncCrimsonBatch.buildMesh(unitBoxGeo, instancedEmissiveCrimsonMat, false, false),
            asyncAmberBatch.buildMesh(unitBoxGeo, instancedEmissiveAmberMat, false, false),
            asyncVioletBatch.buildMesh(unitBoxGeo, instancedEmissiveVioletMat, false, false),
          ];
          for (const mesh of asyncMeshes) {
            if (mesh) arenaGroup.add(mesh);
          }
        });
      }

      // Retro-Arcade CRT Screens & Neon Marquee Toppers inside Room 2A
      for (const [ax, az] of [
        [-68, -43],
        [-68, -35],
        [-48, -43],
      ] as const) {
        for (const xOff of [-2.2, 0, 2.2]) {
          emissiveCyanBatch.addBox(ax + xOff, 1.45, az + 1.12, 1.2, 0.65, 0.06);
          emissiveVioletBatch.addBox(ax + xOff, 2.15, az + 1.12, 1.3, 0.22, 0.12);
          emissiveCrimsonBatch.addBox(ax + xOff, 1.45, az - 1.12, 1.2, 0.65, 0.06);
        }
      }

      // Data Bank Server Rack Glowing Blade Arrays inside Room 3B
      for (const [sxPos, szPos] of [
        [61, -42],
        [69, -42],
        [61, -15],
        [69, -15],
      ] as const) {
        for (const yBand of [0.6, 1.15, 1.7, 2.25]) {
          emissiveCyanBatch.addBox(sxPos - 1.22, yBand, szPos, 0.06, 0.12, 6.4);
          emissiveAmberBatch.addBox(sxPos + 1.22, yBand, szPos, 0.06, 0.12, 6.4);
        }
      }

      // Window Lintel Headers above Ground-Floor Window Bays
      for (const [wx, wz, wsx, wsz, wHex] of [
        [-12, -12, 4, 1.2, 0x06b6d4],
        [12, -12, 4, 1.2, 0x06b6d4],
        [-38, -19, 1.4, 10, 0xf59e0b],
        [32, -19, 1.4, 10, 0x06b6d4],
        [-32, 55, 1.4, 10, 0xf43f5e],
        [32, 55, 1.4, 10, 0xf59e0b],
      ] as const) {
        wallPanelsBatch.addBox(wx, 3.25, wz, wsx, 1.5, wsz, 0x241445);
        routeEmissiveBox(wHex, wx, 2.52, wz, wsx + 0.06, 0.08, wsz + 0.06);
      }
    }

    // High-Bay Overhead Roof Span Girders & Luminaire Housings for Legacy Indoor Arenas
    // (Neon Foundry, Dustline Outpost, and Skyport Terminal each build their own dedicated architecture)
    if (
      map.id !== 'cyberia_1999' &&
      map.id !== 'neon_foundry' &&
      map.id !== 'dustline_outpost' &&
      map.id !== 'skyport_terminal'
    ) {
      const girderSpan = map.sizeX - 2;
      const girderHeight = 12.8;
      for (let z = -40; z <= 40; z += 20) {
        trimDarkBatch.addBox(0, girderHeight, z, girderSpan, 0.65, 0.95);
        for (const xFix of [-28, 0, 28]) {
          emissiveCyanBatch.addBox(xFix, girderHeight - 0.38, z, 3.4, 0.14, 0.55);
        }
      }
    }

    // 7. Zone A — Central Overhead Reactor Containment Assembly (Rotating Landmark)
    // Dustline uses its Watchtower Radar Dish; Skyport uses its Concourse Chandelier;
    // Cyberia 1999 uses Cyberia Central Tower 01's twin setbacks & Sky-Arch crown.
    if (
      map.id !== 'neon_foundry' &&
      map.id !== 'dustline_outpost' &&
      map.id !== 'skyport_terminal' &&
      map.id !== 'cyberia_1999'
    ) {
      const ringGroup = new THREE.Group();
      ringGroup.position.set(0, map.id === 'cyberia_1999' ? 23.5 : 9.4, 0);
      const outerRingGeo = new THREE.TorusGeometry(map.id === 'cyberia_1999' ? 8.5 : 4.6, 0.18, 10, 36);
      const innerRingGeo = new THREE.TorusGeometry(map.id === 'cyberia_1999' ? 5.6 : 3.1, 0.12, 8, 28);
      const ringMat = getSharedEmissiveMaterial(theme.ringAccentHex, 1.65);
      const outerRingMesh = new THREE.Mesh(outerRingGeo, ringMat);
      outerRingMesh.rotation.x = Math.PI / 2;
      const innerRingMesh = new THREE.Mesh(innerRingGeo, trimSteelMat);
      innerRingMesh.rotation.x = Math.PI / 2;

      const spokeGeo = new THREE.BoxGeometry(map.id === 'cyberia_1999' ? 16.5 : 9.0, 0.16, 0.24);
      const spokeA = new THREE.Mesh(spokeGeo, trimDarkMat);
      const spokeB = new THREE.Mesh(spokeGeo, trimDarkMat);
      spokeB.rotation.y = Math.PI / 2;

      ringGroup.add(outerRingMesh, innerRingMesh, spokeA, spokeB);
      arenaGroup.add(ringGroup);
      animatedLights.push(ringGroup);
      disposables.push(outerRingGeo, innerRingGeo, spokeGeo);
    }

    // 8. Finalize and Mount All Modular Architectural InstancedMeshes
    const instancedMeshes = [
      wallPanelsBatch.buildMesh(unitBoxGeo, instancedWallMat, castsShadow, receivesShadow),
      pillarShaftBatch.buildMesh(
        unitOctaPillarGeo,
        instancedPillarShaftMat,
        castsShadow,
        receivesShadow
      ),
      crateCoreBatch.buildMesh(unitBoxGeo, instancedCrateCoreMat, castsShadow, receivesShadow),
      hazardCoreBatch.buildMesh(unitBoxGeo, instancedHazardCoreMat, false, receivesShadow),
      trimDarkBatch.buildMesh(unitBoxGeo, trimDarkMat, false, receivesShadow),
      trimSteelBatch.buildMesh(unitBoxGeo, trimSteelMat, false, receivesShadow),
      emissiveCyanBatch.buildMesh(unitBoxGeo, instancedEmissiveCyanMat, false, false),
      emissiveCrimsonBatch.buildMesh(unitBoxGeo, instancedEmissiveCrimsonMat, false, false),
      emissiveAmberBatch.buildMesh(unitBoxGeo, instancedEmissiveAmberMat, false, false),
      emissiveVioletBatch.buildMesh(unitBoxGeo, instancedEmissiveVioletMat, false, false),
    ];

    for (const im of instancedMeshes) {
      if (im) {
        arenaGroup.add(im);
        disposables.push(im);
      }
    }

    scene.add(arenaGroup);

    return {
      arenaGroup,
      animatedLights,
      dispose: () => {
        isDisposed = true;
        scene.remove(arenaGroup);
        for (const d of disposables) {
          d.dispose();
        }
      },
    };
  }

  private static createRampWedgeGeometry(
    sx: number,
    sy: number,
    sz: number,
    axis: 'x+' | 'x-' | 'z+' | 'z-'
  ): THREE.BufferGeometry {
    const hx = sx / 2;
    const hz = sz / 2;

    const h = (x: number, z: number) => {
      if (axis === 'z+') return ((z + hz) / sz) * sy;
      if (axis === 'z-') return ((hz - z) / sz) * sy;
      if (axis === 'x+') return ((x + hx) / sx) * sy;
      return ((hx - x) / sx) * sy;
    };

    const y00 = h(-hx, -hz);
    const y10 = h(hx, -hz);
    const y11 = h(hx, hz);
    const y01 = h(-hx, hz);

    const positions = new Float32Array([
      // Top sloped quad (2 triangles)
      -hx, y00, -hz,
      -hx, y01, hz,
      hx, y11, hz,

      -hx, y00, -hz,
      hx, y11, hz,
      hx, y10, -hz,

      // Left side (-hx)
      -hx, 0, -hz,
      -hx, 0, hz,
      -hx, y01, hz,
      -hx, 0, -hz,
      -hx, y01, hz,
      -hx, y00, -hz,

      // Right side (+hx)
      hx, 0, hz,
      hx, 0, -hz,
      hx, y10, -hz,
      hx, 0, hz,
      hx, y10, -hz,
      hx, y11, hz,

      // Back (-hz)
      hx, 0, -hz,
      -hx, 0, -hz,
      -hx, y00, -hz,
      hx, 0, -hz,
      -hx, y00, -hz,
      hx, y10, -hz,

      // Front (+hz)
      -hx, 0, hz,
      hx, 0, hz,
      hx, y11, hz,
      -hx, 0, hz,
      hx, y11, hz,
      -hx, y01, hz,
    ]);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  }

  public static buildCollisionDebugGroup(map: ArenaMapDefinition): {
    group: THREE.Group;
    playerColliderMesh: THREE.LineSegments;
    dispose: () => void;
  } {
    const group = new THREE.Group();
    group.name = `collision_debug_${map.id}`;
    group.visible = false;
    const disposables: Array<{ dispose: () => void }> = [];

    const stdMat = new THREE.LineBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.75 });
    const rampMat = new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.9 });
    const ductMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.95 });
    const playerMat = new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.95 });
    disposables.push(stdMat, rampMat, ductMat, playerMat);

    for (const c of map.colliders) {
      const sx = c.maxX - c.minX;
      const sy = c.maxY - c.minY;
      const sz = c.maxZ - c.minZ;
      const cx = (c.minX + c.maxX) / 2;
      const cy = (c.minY + c.maxY) / 2;
      const cz = (c.minZ + c.maxZ) / 2;

      if (c.isRamp && c.rampAxis) {
        const rampGeo = ArenaBuilder.createRampWedgeGeometry(sx, sy, sz, c.rampAxis);
        const edges = new THREE.EdgesGeometry(rampGeo);
        const line = new THREE.LineSegments(edges, rampMat);
        line.position.set(cx, c.minY, cz);
        group.add(line);
        disposables.push(rampGeo, edges);
      } else {
        const boxGeo = new THREE.BoxGeometry(sx, sy, sz);
        const edges = new THREE.EdgesGeometry(boxGeo);
        const isSlideDuct = c.minY >= 0.8 && c.minY <= 1.65;
        const line = new THREE.LineSegments(edges, isSlideDuct ? ductMat : stdMat);
        line.position.set(cx, cy, cz);
        group.add(line);
        disposables.push(boxGeo, edges);
      }
    }

    const playerBoxGeo = new THREE.BoxGeometry(0.84, 1.8, 0.84);
    const playerEdges = new THREE.EdgesGeometry(playerBoxGeo);
    const playerColliderMesh = new THREE.LineSegments(playerEdges, playerMat);
    group.add(playerColliderMesh);
    disposables.push(playerBoxGeo, playerEdges);

    return {
      group,
      playerColliderMesh,
      dispose: () => {
        for (const d of disposables) {
          d.dispose();
        }
      },
    };
  }
}
