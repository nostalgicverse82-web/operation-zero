import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  classifyWeaponActionFamily,
  WeaponActionFamily,
  WEAPONS,
  WeaponId,
} from '../../shared/weapons';
import { getWeaponOpticConfig } from '../../shared/weaponOptics';
import {
  applyCharacterSkinToRig,
  CHARACTER_SKIN_PALETTES,
  CharacterModelRig,
  createCharacterModel,
  createWeaponModel,
  setCharacterHelmetVisorState,
  updateAnimatedCharacterSuit,
  updateCharacterWeaponProp,
  WeaponViewmodelRig,
} from '../world/ProceduralModels';
import {
  ActorAnimRuntime,
  CharacterAnimator,
  createInitialActorAnimRuntime,
} from '../world/CharacterAnimator';
import { StanceState } from '../../shared/constants';
import {
  applyWeaponSkinToGroup,
  getWeaponSkinPalette,
  isSkinCompatibleWithWeapon,
  removeUltraLegendaryAttachmentGroup,
  updateAnimatedWeaponSkinOnGroup,
} from '../world/weaponSkinSystem';
import { ArrowLeftRight, Crosshair, Eye, Flame, RotateCcw, Sparkles, Target, ZoomIn, ZoomOut } from 'lucide-react';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getRadialSparkParticleTexture } from '../world/ultraMaterialsAndTextures';
import { buildChamferedBoxGeometry } from '../world/weaponParts';
import { AdaptiveGraphicsManager } from '../performance/AdaptiveGraphicsManager';
import {
  applyOperatorStyleToFirstPersonHands,
  calibrateWeaponRigHands,
  updateFirstPersonHandsAnimation,
} from '../world/weaponGripSystem';
import type { TriggerFingerState } from '../world/weaponGripProfiles';
import { applyWeaponEnvironment } from '../world/weaponEnvironment';
import {
  buildTacticalHangarEnvironment,
  buildWeaponsLabEnvironment,
  computeWeaponStandContacts,
} from '../world/ShowcaseEnvironments';
import { computeBoundingBoxCameraFit } from './mobile/mobileCameraFraming';
import { buildProceduralCrateModel } from '../world/crates/CrateModelBuilder';
import {
  createEvaluatedReloadFrame,
  evaluateWeaponReloadFrame,
} from '../world/weaponReloadProfiles';
import { WEAPON_PBR } from '../world/weaponPbrSurfaceLab';
import { buildArmoryStudioEnvironmentScene } from '../world/weapons/aaaGunsmithKit';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

export { classifyWeaponActionFamily };
export type { WeaponActionFamily };

export type CameraPresetId =
  | 'tactical'
  | 'side'
  | 'left_side'
  | 'muzzle'
  | 'rear'
  | 'top'
  | 'underside'
  | 'optic'
  | 'ads';
export type PreviewAnimMode =
  | 'turntable'
  | 'idle'
  | 'walk'
  | 'walk_back'
  | 'strafe_left'
  | 'strafe_right'
  | 'run'
  | 'sprint'
  | 'sprint_turn'
  | 'sprint_stop'
  | 'crouch'
  | 'slide'
  | 'jump'
  | 'fire'
  | 'reload'
  | 'inspect'
  | 'ads'
  | 'switch'
  | 'celebrate'
  | 'test_seq';
export type PreviewSubjectType = 'weapon' | 'character' | 'crate' | 'map_hologram' | 'mode_hologram';
export type CharacterInspectView = 'orbit' | 'front' | 'side' | 'back' | 'face' | 'hand';
export type GripInspectAngle =
  | 'first_person'
  | 'front'
  | 'side'
  | 'three_quarter'
  | 'primary_hand'
  | 'support_hand'
  | 'trigger_closeup';

export interface WeaponPreview3DProps {
  weaponId: WeaponId;
  /** Compact mode for Loadout slot preview vs Full Studio mode for Armory / Workshop */
  compact?: boolean;
  /** Full-bleed Armory Showroom mode */
  showroom?: boolean;
  initialPreset?: CameraPresetId;
  initialAnimMode?: PreviewAnimMode;
  /** Externally controlled animation mode (used by Animation Lab and Celebration Showcases) */
  controlledAnimMode?: PreviewAnimMode;
  /** Externally controlled helmet visibility for remastered operators */
  controlledHelmetVisible?: boolean;
  /** Externally controlled visor visibility for remastered operators */
  controlledVisorVisible?: boolean;
  /** Externally controlled character camera view preset */
  controlledCharView?: CharacterInspectView;
  /** Pause WebGL rendering while keeping the scene graph & character rig mounted in memory (for persistent Living Lobby) */
  paused?: boolean;
  /** Hide top/bottom inspection toolbars for clean cinematic, modal, and Animation Lab stages */
  hideControls?: boolean;
  /** Invoked once the first 3D frame has rendered (for genuine startup readiness tracking) */
  onSceneReady?: () => void;
  skinId?: string;
  skinAccentHex?: string;
  previewSubject?: PreviewSubjectType;
  characterSkinId?: string;
  hologramId?: string;
  mapId?: string;
  modeId?: string;
  /** Renders 3D-to-2D SVG subassembly leader-line callouts (Receiver, Optic, Barrel, Magazine, Bolt, Stock) */
  showCallouts?: boolean;
  /** Whether the 3D character holds their equipped weapon by default (true in Lobby Showcase) */
  holdWeaponByDefault?: boolean;
  /** Renders the hexagonal holographic containment stage & floating weapon blueprint in Lobby */
  lobbyShowcase?: boolean;
  /** Performs a dramatic 3D camera dolly & orbital sweep for Startup Intro, Welcome, Level-Up, and Reward Reveal sequences */
  cinematicCameraSweep?: boolean;
  /** Enables exact Box3 aspect-aware camera framing tuned for mobile portrait & landscape showcases */
  mobileShowcase?: boolean;
  /** Externally controlled camera preset (used by MobileShowcase3D) */
  controlledPreset?: CameraPresetId;
  /** Externally controlled weapon hands / operator rifle hold toggle */
  controlledShowHands?: boolean;
  /** Development-only Grip Validation Lab inspection angle preset */
  controlledGripInspectAngle?: GripInspectAngle;
  /** Development-only Grip Validation Lab explicit 3-state trigger finger override */
  controlledTriggerState?: TriggerFingerState;
  /** Development-only Grip Validation Lab pose freeze toggle */
  controlledPausePose?: boolean;
  /** Imperative zoom command trigger from external mobile showcase toolbar */
  zoomCommand?: { delta: number; nonce: number } | null;
  /** Imperative camera reset command trigger from external mobile showcase toolbar */
  resetCommand?: number;
  /** Ownership priority for the shared WebGLRenderer (higher wins; e.g. 100 for fullscreen reward modals) */
  priority?: number;
  className?: string;
}

export interface WeaponFramingMetrics {
  size: THREE.Vector3;
  center: THREE.Vector3;
  opticOffset: THREE.Vector3;
  muzzleOffset: THREE.Vector3;
  adsOffset: THREE.Vector3;
  presets: Record<CameraPresetId, CameraTargetState>;
}

interface CameraTargetState {
  yaw: number;
  pitch: number;
  distance: number;
  lookAtOffset: THREE.Vector3;
  directAdsMode: boolean;
}

const PRESET_LABELS: Record<CameraPresetId, string> = {
  tactical: '3/4 Tactical',
  side: 'Right Profile',
  left_side: 'Left Profile',
  muzzle: 'Front Muzzle',
  rear: 'Rear Stock',
  top: 'Top Spine',
  underside: 'Bottom View',
  optic: 'Core Closeup',
  ads: 'ADS Sight Line',
};

let sharedPreviewRenderer: THREE.WebGLRenderer | null = null;
let sharedPreviewEnvMap: THREE.Texture | null = null;
let nextPreviewInstanceId = 1;
let activePreviewOwnerId: number | null = null;
const previewReclaimListeners = new Set<() => void>();
const previewInstanceRegistry = new Map<
  number,
  { priority: number; getPaused: () => boolean }
>();

function getTopPriorityPreviewInstanceId(): number | null {
  let bestId: number | null = null;
  let bestPriority = -Infinity;
  for (const [id, entry] of previewInstanceRegistry.entries()) {
    if (entry.getPaused()) continue;
    if (
      entry.priority > bestPriority ||
      (entry.priority === bestPriority && (bestId === null || id > bestId))
    ) {
      bestPriority = entry.priority;
      bestId = id;
    }
  }
  return bestId;
}

function canPreviewInstanceClaimRenderer(instanceId: number): boolean {
  const topId = getTopPriorityPreviewInstanceId();
  return topId === null || topId === instanceId;
}

function notifyPreviewRendererReleased(): void {
  if (typeof window === 'undefined') return;
  queueMicrotask(() => {
    for (const listener of Array.from(previewReclaimListeners)) {
      try {
        listener();
      } catch {
        // Never allow one listener to block another preview from reclaiming the canvas
      }
    }
  });
}

function buildSharedPreviewEnvMap(r: THREE.WebGLRenderer): THREE.Texture | null {
  try {
    const pmrem = new THREE.PMREMGenerator(r);
    pmrem.compileEquirectangularShader();
    const studioEnv = buildArmoryStudioEnvironmentScene();
    const tex = pmrem.fromScene(studioEnv, 0.025).texture;
    studioEnv.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    pmrem.dispose();
    return tex;
  } catch {
    try {
      const pmrem = new THREE.PMREMGenerator(r);
      const roomEnv = new RoomEnvironment();
      const tex = pmrem.fromScene(roomEnv, 0.035).texture;
      roomEnv.dispose();
      pmrem.dispose();
      return tex;
    } catch {
      return null;
    }
  }
}

function getSharedPreviewRenderer(isSoftwareGl: boolean): THREE.WebGLRenderer | null {
  if (sharedPreviewRenderer) {
    try {
      const gl = sharedPreviewRenderer.getContext();
      if (gl && !gl.isContextLost()) {
        return sharedPreviewRenderer;
      }
    } catch {
      // Fall through and recreate if context is irretrievably broken
    }
    try {
      sharedPreviewRenderer.dispose();
    } catch {
      // Ignore disposal errors on lost context
    }
    sharedPreviewRenderer = null;
    sharedPreviewEnvMap = null;
  }
  try {
    const activePreviewProfile = AdaptiveGraphicsManager.getActiveProfile();
    const r = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && activePreviewProfile.previewAntialias,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    r.domElement.style.position = 'absolute';
    r.domElement.style.inset = '0';
    r.domElement.style.width = '100%';
    r.domElement.style.height = '100%';
    r.domElement.style.display = 'block';
    r.domElement.addEventListener(
      'webglcontextlost',
      (evt) => {
        evt.preventDefault();
      },
      false
    );
    r.domElement.addEventListener(
      'webglcontextrestored',
      () => {
        sharedPreviewEnvMap = buildSharedPreviewEnvMap(r);
        notifyPreviewRendererReleased();
      },
      false
    );
    sharedPreviewRenderer = r;
    sharedPreviewEnvMap = buildSharedPreviewEnvMap(r);
    return r;
  } catch {
    return null;
  }
}

function resetSharedPreviewRenderer(): void {
  if (sharedPreviewEnvMap) {
    try {
      sharedPreviewEnvMap.dispose();
    } catch {
      // Ignore env map disposal errors
    }
    sharedPreviewEnvMap = null;
  }
  if (sharedPreviewRenderer) {
    try {
      const gl = sharedPreviewRenderer.getContext();
      sharedPreviewRenderer.dispose();
      gl?.getExtension?.('WEBGL_lose_context')?.loseContext();
    } catch {
      // Ignore renderer disposal errors
    }
    sharedPreviewRenderer = null;
  }
  activePreviewOwnerId = null;
}

/**
 * Releases the shared Lobby/Armory/Marketplace WebGL preview renderer when entering
 * active 3D gameplay so 4GB Android devices and desktop GPUs never contend across
 * two simultaneous active WebGL contexts & PMREM environment render targets.
 */
export function releaseSharedPreviewRendererForGameplay(): void {
  if (activePreviewOwnerId === null && sharedPreviewRenderer) {
    resetSharedPreviewRenderer();
  } else if (sharedPreviewRenderer) {
    resetSharedPreviewRenderer();
  }
}

function disposePreviewHierarchy(root: THREE.Object3D, disposeAllGeometries = false): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.LineSegments) {
      if (disposeAllGeometries || obj.userData.__previewOwnedGeo) {
        obj.geometry?.dispose?.();
      }
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) {
          if (disposeAllGeometries || obj.userData.__skinMatCloned || obj.userData.__previewOwnedMat) {
            m?.dispose?.();
          }
        }
      } else if (mat) {
        if (disposeAllGeometries || obj.userData.__skinMatCloned || obj.userData.__previewOwnedMat) {
          mat.dispose?.();
        }
      }
    }
  });
}

export interface NormalizedWeaponStat {
  id: 'damage' | 'fire_rate' | 'range' | 'accuracy' | 'magazine' | 'mobility';
  label: string;
  valueText: string;
  subText: string;
  pct: number;
}

/**
 * Computes normalized 0–100 progress bar percentages and untruncated display telemetry
 * for all 92 weapons so mobile 2-column and desktop 6-column stat grids remain legible.
 */
export function computeNormalizedWeaponStats(weaponId: WeaponId): NormalizedWeaponStat[] {
  const w = WEAPONS[weaponId] || WEAPONS.assault_rifle;
  const rpm = Math.round(60000 / Math.max(1, w.fireIntervalMs));
  const totalBodyDmg = w.bodyDamage * Math.max(1, w.pelletsPerShot);
  const adsSpreadDeg = (w.adsSpreadRad * 57.2958).toFixed(2);
  const hipSpreadDeg = (w.hipSpreadRad * 57.2958).toFixed(1);

  return [
    {
      id: 'damage',
      label: 'DAMAGE',
      valueText:
        w.pelletsPerShot > 1
          ? `${w.bodyDamage}×${w.pelletsPerShot} HP`
          : `${w.bodyDamage} / ${w.headshotDamage} HP`,
      subText:
        w.pelletsPerShot > 1
          ? `Head ${w.headshotDamage}×${w.pelletsPerShot} (${totalBodyDmg} Max)`
          : 'Body / Headshot',
      pct: Math.max(8, Math.min(100, Math.round((totalBodyDmg / 115) * 100))),
    },
    {
      id: 'fire_rate',
      label: 'FIRE RATE',
      valueText: `${rpm} RPM`,
      subText: `Mode: ${w.fireMode}`,
      pct: Math.max(8, Math.min(100, Math.round((rpm / 1100) * 100))),
    },
    {
      id: 'range',
      label: 'RANGE',
      valueText: `${w.maxRange}m`,
      subText: `Dropoff ${w.falloffStartDist}–${w.falloffEndDist}m`,
      pct: Math.max(10, Math.min(100, Math.round((w.maxRange / 150) * 100))),
    },
    {
      id: 'accuracy',
      label: 'ACCURACY',
      valueText: `${adsSpreadDeg}° ADS`,
      subText: `Hipfire ${hipSpreadDeg}°`,
      pct: Math.max(12, Math.min(100, Math.round((1 - w.adsSpreadRad / 0.06) * 100))),
    },
    {
      id: 'magazine',
      label: 'CAPACITY',
      valueText: `${w.magazineSize} / ${w.reserveAmmo}`,
      subText: `Reload ${w.reloadDurationSec.toFixed(1)}s`,
      pct: Math.max(
        12,
        Math.min(
          100,
          Math.round(
            Math.min(1, w.magazineSize / 60) * 65 +
              Math.max(0, 1 - w.reloadDurationSec / 4.2) * 35
          )
        )
      ),
    },
    {
      id: 'mobility',
      label: 'HANDLING',
      valueText: `${w.switchDurationSec.toFixed(2)}s Draw`,
      subText: `Move ${Math.round((w.moveSpeedMultiplier ?? 1) * 100)}%`,
      pct: Math.max(18, Math.min(100, Math.round((1.15 - w.switchDurationSec) * 105))),
    },
  ];
}

export interface ShowroomWeaponStat {
  id:
    | 'damage'
    | 'rate_of_fire'
    | 'range'
    | 'accuracy'
    | 'movement_speed'
    | 'magazine'
    | 'reload_speed'
    | 'armor_penetration';
  label: string;
  valueText: string;
  pct: number;
}

/**
 * Computes the 8 Free Fire–style Armory Showroom stat bars in exact 2-column × 4-row order:
 * Row 1: Damage | Rate of Fire
 * Row 2: Range | Accuracy
 * Row 3: Movement Speed | Magazine
 * Row 4: Reload Speed | Armor Penetration
 */
export function computeShowroomWeaponStats(weaponId: WeaponId): ShowroomWeaponStat[] {
  const w = WEAPONS[weaponId] || WEAPONS.assault_rifle;
  const rpm = Math.round(60000 / Math.max(1, w.fireIntervalMs));
  const totalBodyDmg = w.bodyDamage * Math.max(1, w.pelletsPerShot);
  const moveMult = w.moveSpeedMultiplier ?? 0.95;
  const headRatio = w.headshotDamage / Math.max(1, w.bodyDamage);
  const armorBonus =
    w.category === 'Sniper' || w.category === 'Launcher'
      ? 24
      : w.category === 'DMR' || w.category === 'LMG'
      ? 14
      : w.category === 'Rifle'
      ? 6
      : 0;
  const armorPct = Math.max(
    10,
    Math.min(100, Math.round(w.minDamageRatio * 42 + Math.min(2.4, headRatio) * 18 + armorBonus))
  );

  return [
    {
      id: 'damage',
      label: 'Damage',
      valueText:
        w.pelletsPerShot > 1 ? `${w.bodyDamage}×${w.pelletsPerShot}` : `${w.bodyDamage}`,
      pct: Math.max(12, Math.min(100, Math.round((totalBodyDmg / 115) * 100))),
    },
    {
      id: 'rate_of_fire',
      label: 'Rate of Fire',
      valueText: `${rpm}`,
      pct: Math.max(12, Math.min(100, Math.round((rpm / 1000) * 100))),
    },
    {
      id: 'range',
      label: 'Range',
      valueText: `${w.maxRange}m`,
      pct: Math.max(12, Math.min(100, Math.round((w.maxRange / 210) * 100))),
    },
    {
      id: 'accuracy',
      label: 'Accuracy',
      valueText: `${Math.round((1 - Math.min(0.055, w.adsSpreadRad) / 0.058) * 100)}`,
      pct: Math.max(14, Math.min(100, Math.round((1 - Math.min(0.055, w.adsSpreadRad) / 0.058) * 100))),
    },
    {
      id: 'movement_speed',
      label: 'Movement Speed',
      valueText: `${Math.round(moveMult * 100)}`,
      pct: Math.max(14, Math.min(100, Math.round(((moveMult - 0.62) / 0.48) * 100))),
    },
    {
      id: 'magazine',
      label: 'Magazine',
      valueText: `${w.magazineSize}`,
      pct: Math.max(10, Math.min(100, Math.round((Math.min(100, w.magazineSize) / 60) * 88 + 10))),
    },
    {
      id: 'reload_speed',
      label: 'Reload Speed',
      valueText: `${w.reloadDurationSec.toFixed(1)}s`,
      pct: Math.max(14, Math.min(100, Math.round(((4.2 - Math.min(3.9, w.reloadDurationSec)) / 3.1) * 100))),
    },
    {
      id: 'armor_penetration',
      label: 'Armor Penetration',
      valueText: `${armorPct}`,
      pct: armorPct,
    },
  ];
}


/**
 * Measures the true structural 3D bounding box of a weapon rig (excluding operator hands
 * and hidden muzzle flash cones) and derives adaptive camera presets so compact sidearms
 * and 1.1m anti-materiel rifles alike fill ~72% of the viewport without clipping.
 */
export function computeWeaponFraming(
  rig: WeaponViewmodelRig,
  aspectRatio = 1.65,
  fovDeg = 42
): WeaponFramingMetrics {
  rig.group.updateMatrixWorld(true);
  const bbox = new THREE.Box3();
  const meshBox = new THREE.Box3();
  let foundMesh = false;

  rig.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    for (let p: THREE.Object3D | null = obj; p; p = p.parent) {
      if (
        p.name === 'LEFT_HAND' ||
        p.name === 'RIGHT_HAND' ||
        p.name === 'MUZZLE_EFFECT_ORIGIN'
      ) {
        return;
      }
    }
    if (!obj.visible && obj.name !== 'OPTIC_PART') return;
    meshBox.setFromObject(obj);
    bbox.union(meshBox);
    foundMesh = true;
  });

  if (!foundMesh) {
    bbox.setFromCenterAndSize(new THREE.Vector3(0, 0, -0.1), new THREE.Vector3(0.08, 0.22, 0.65));
  }

  const center = new THREE.Vector3();
  bbox.getCenter(center);
  const size = new THREE.Vector3();
  bbox.getSize(size);

  // Measure relative offsets after centering the weapon at (-center.x, -center.y, -center.z)
  const vFovRad = THREE.MathUtils.degToRad(fovDeg);
  const clampedAspect = Math.max(0.55, aspectRatio);
  const tanHalfVFov = Math.tan(vFovRad * 0.5);
  const tanHalfHFov = tanHalfVFov * clampedAspect;

  const lengthZ = Math.max(0.24, size.z);
  const heightY = Math.max(0.16, size.y);
  const widthX = Math.max(0.08, size.x);

  // Full buttstock-to-muzzle diagonal span with studio framing breathing room
  const spanHorizontal = Math.hypot(lengthZ, widthX) * 1.32;
  const spanVertical = Math.max(heightY, lengthZ * 0.38) * 1.42;

  const distForWidthTac = (spanHorizontal * 0.5) / tanHalfHFov;
  const distForHeightTac = (spanVertical * 0.5) / tanHalfVFov;
  const tacticalDist = THREE.MathUtils.clamp(
    Math.max(distForWidthTac, distForHeightTac),
    0.42,
    1.62
  );

  const distForWidthSide = (lengthZ * 1.34 * 0.5) / tanHalfHFov;
  const distForHeightSide = (spanVertical * 0.5) / tanHalfVFov;
  const sideDist = THREE.MathUtils.clamp(
    Math.max(distForWidthSide, distForHeightSide),
    0.44,
    1.62
  );

  const adsAnchorObj =
    rig.group.getObjectByName('ADS_ANCHOR') ||
    rig.group.getObjectByName('SIGHT_PICTURE') ||
    rig.group.getObjectByName('OPTIC');
  const adsWorld = new THREE.Vector3(0, center.y + heightY * 0.32, center.z);
  if (adsAnchorObj) {
    adsAnchorObj.getWorldPosition(adsWorld);
  }
  const opticOffset = new THREE.Vector3(
    adsWorld.x - center.x,
    adsWorld.y - center.y,
    adsWorld.z - center.z
  );

  const muzzleZ = bbox.min.z - center.z + Math.min(0.12, lengthZ * 0.18);
  const muzzleOffset = new THREE.Vector3(0, heightY * 0.08, muzzleZ);

  const presets: Record<CameraPresetId, CameraTargetState> = {
    tactical: {
      yaw: 1.38,
      pitch: 0.085,
      distance: tacticalDist * 0.85,
      lookAtOffset: new THREE.Vector3(0, 0.008, 0),
      directAdsMode: false,
    },
    side: {
      yaw: 1.44,
      pitch: 0.068,
      distance: sideDist * 0.84,
      lookAtOffset: new THREE.Vector3(0, 0.006, 0),
      directAdsMode: false,
    },
    left_side: {
      yaw: -1.44,
      pitch: 0.068,
      distance: sideDist * 0.84,
      lookAtOffset: new THREE.Vector3(0, 0.006, 0),
      directAdsMode: false,
    },
    muzzle: {
      yaw: 0.42,
      pitch: 0.1,
      distance: THREE.MathUtils.clamp(tacticalDist * 0.56, 0.26, 0.54),
      lookAtOffset: muzzleOffset.clone(),
      directAdsMode: false,
    },
    rear: {
      yaw: 2.65,
      pitch: 0.14,
      distance: THREE.MathUtils.clamp(tacticalDist * 0.68, 0.34, 0.72),
      lookAtOffset: new THREE.Vector3(0, 0.01, Math.min(0.18, lengthZ * 0.22)),
      directAdsMode: false,
    },
    top: {
      yaw: Math.PI / 2,
      pitch: 0.78,
      distance: THREE.MathUtils.clamp(sideDist * 0.82, 0.48, 1.45),
      lookAtOffset: new THREE.Vector3(0, 0.015, 0),
      directAdsMode: false,
    },
    underside: {
      yaw: Math.PI / 2,
      pitch: -0.74,
      distance: THREE.MathUtils.clamp(sideDist * 0.82, 0.48, 1.45),
      lookAtOffset: new THREE.Vector3(0, -0.015, 0),
      directAdsMode: false,
    },
    optic: {
      yaw: 1.38,
      pitch: 0.08,
      distance: THREE.MathUtils.clamp(tacticalDist * 0.48, 0.22, 0.46),
      lookAtOffset: new THREE.Vector3(0, 0.01, -0.02),
      directAdsMode: false,
    },
    ads: {
      yaw: 0,
      pitch: 0,
      distance: 0.22,
      lookAtOffset: opticOffset.clone(),
      directAdsMode: true,
    },
  };

  return {
    size,
    center,
    opticOffset,
    muzzleOffset,
    adsOffset: opticOffset.clone(),
    presets,
  };
}

export const WeaponPreview3D: React.FC<WeaponPreview3DProps> = ({
  weaponId,
  compact = false,
  showroom = false,
  initialPreset = 'tactical',
  initialAnimMode = 'turntable',
  controlledAnimMode,
  controlledHelmetVisible,
  controlledVisorVisible,
  controlledCharView,
  paused = false,
  hideControls = false,
  onSceneReady,
  skinId = 'wrap_factory_slate',
  skinAccentHex,
  previewSubject = 'weapon',
  characterSkinId = 'char_vanguard_default',
  hologramId = 'neo_cyberia_1999',
  showCallouts = false,
  holdWeaponByDefault = false,
  lobbyShowcase = false,
  cinematicCameraSweep = false,
  mobileShowcase = false,
  controlledPreset,
  controlledShowHands,
  controlledGripInspectAngle,
  controlledTriggerState,
  controlledPausePose = false,
  zoomCommand,
  resetCommand,
  priority = 0,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>(initialPreset);
  const [animMode, setAnimMode] = useState<PreviewAnimMode>(controlledAnimMode ?? initialAnimMode);
  const [helmetVisible, setHelmetVisible] = useState<boolean>(controlledHelmetVisible ?? true);
  const [visorVisible, setVisorVisible] = useState<boolean>(controlledVisorVisible ?? true);
  const [charView, setCharView] = useState<CharacterInspectView>(controlledCharView ?? 'orbit');
  const helmetVisibleRef = useRef<boolean>(helmetVisible);
  helmetVisibleRef.current = helmetVisible;
  const visorVisibleRef = useRef<boolean>(visorVisible);
  visorVisibleRef.current = visorVisible;
  const charViewRef = useRef<CharacterInspectView>(charView);
  charViewRef.current = charView;
  const controlledTriggerStateRef = useRef<TriggerFingerState | undefined>(controlledTriggerState);
  controlledTriggerStateRef.current = controlledTriggerState;
  const controlledPausePoseRef = useRef<boolean>(controlledPausePose);
  controlledPausePoseRef.current = controlledPausePose;
  const controlledGripInspectAngleRef = useRef<GripInspectAngle | undefined>(
    controlledGripInspectAngle
  );
  controlledGripInspectAngleRef.current = controlledGripInspectAngle;
  const isRemasteredChar = previewSubject === 'character';
  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;
  const priorityRef = useRef<number>(priority);
  priorityRef.current = priority;
  const onSceneReadyRef = useRef(onSceneReady);
  onSceneReadyRef.current = onSceneReady;
  const sceneReadyFiredRef = useRef<boolean>(false);
  const [showHands, setShowHands] = useState<boolean>(
    Boolean(controlledShowHands) || holdWeaponByDefault || previewSubject === 'character'
  );
  useEffect(() => {
    if (previewSubject === 'character') {
      setShowHands(true);
    }
  }, [previewSubject]);
  const [showStudioTools, setShowStudioTools] = useState<boolean>(false);
  const [mobileToolbarCollapsed, setMobileToolbarCollapsed] = useState<boolean>(false);
  const [mobileDetailsCallouts, setMobileDetailsCallouts] = useState<boolean>(false);
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const [isMobileView, setIsMobileView] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 || window.innerHeight <= 560 : false
  );
  useEffect(() => {
    const onResize = () => {
      setIsMobileView(window.innerWidth < 1024 || window.innerHeight <= 560);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [dimensionsMm, setDimensionsMm] = useState<{ l: number; h: number; w: number }>({
    l: 780,
    h: 240,
    w: 68,
  });

  const presetsRef = useRef<Record<CameraPresetId, CameraTargetState> | null>(null);
  const cameraPresetRef = useRef<CameraPresetId>(initialPreset);
  const previewSubjectRef = useRef(previewSubject);
  previewSubjectRef.current = previewSubject;
  const cinematicCameraSweepRef = useRef(cinematicCameraSweep);
  cinematicCameraSweepRef.current = cinematicCameraSweep;
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDistRef = useRef<number | null>(null);
  const lastTapTimeRef = useRef<number>(0);

  const validatedSkinId = isSkinCompatibleWithWeapon(skinId, weaponId)
    ? skinId || 'wrap_factory_slate'
    : 'wrap_factory_slate';
  const skinIdRef = useRef<string>(validatedSkinId);
  skinIdRef.current = validatedSkinId;
  const characterSkinIdRef = useRef<string | undefined>(characterSkinId);
  characterSkinIdRef.current = characterSkinId;
  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
  }, [cameraPreset]);

  useEffect(() => {
    if (controlledAnimMode) {
      setAnimMode(controlledAnimMode);
      stateRef.current.animMode = controlledAnimMode;
      stateRef.current.animClock = 0;
    }
  }, [controlledAnimMode]);

  const stateRef = useRef({
    yaw: 1.48,
    pitch: 0.05,
    distance: 0.72,
    defaultDistance: 0.72,
    defaultLookAtOffset: new THREE.Vector3(0, 0.008, 0),
    targetYaw: 1.48,
    targetPitch: 0.05,
    distanceMin: 0.18,
    distanceMax: 2.2,
    targetDistance: 0.72,
    lookAtOffset: new THREE.Vector3(0, 0.008, 0),
    targetLookAtOffset: new THREE.Vector3(0, 0.008, 0),
    directAdsMode: initialPreset === 'ads',
    animMode: initialAnimMode,
    showHands: holdWeaponByDefault,
    holdWeaponByDefault,
    dragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    animClock: 0,
  });

  // Holds the active weapon model & framing for the persistent render loop
  const activeWeaponStageRef = useRef<{
    weaponId: WeaponId;
    rig: WeaponViewmodelRig;
    framing: WeaponFramingMetrics;
    leftHand: THREE.Object3D | undefined;
    rightHand: THREE.Object3D | undefined;
    barrelGroup: THREE.Object3D | undefined;
    adsAnchorObj: THREE.Object3D | undefined;
    actionFamily: WeaponActionFamily;
    wDef: (typeof WEAPONS)[WeaponId];
    baseRestPos: THREE.Vector3;
    baseMagPos: THREE.Vector3;
    baseMagRot: THREE.Euler;
    baseBoltPos: THREE.Vector3;
    baseBoltRot: THREE.Euler;
    baseBarrelPos: THREE.Vector3;
    fitLength: number;
    baseFitDist: number;
    charRig?: CharacterModelRig;
    charAnimRuntime?: ActorAnimRuntime;
  } | null>(null);

  const stageNodesRef = useRef<{
    pivotGroup: THREE.Group;
    stageGroup: THREE.Group;
    rimLight: THREE.DirectionalLight;
    underBounce: THREE.PointLight;
    muzzleLight: THREE.PointLight;
    camera: THREE.PerspectiveCamera;
    claimRendererAndRender: () => void;
  } | null>(null);

  useEffect(() => {
    if (!paused) {
      stageNodesRef.current?.claimRendererAndRender();
    }
  }, [paused]);

  useEffect(() => {
    stateRef.current.animMode = animMode;
    stateRef.current.animClock = 0;
  }, [animMode]);

  useEffect(() => {
    stateRef.current.showHands = showHands;
  }, [showHands]);

  useEffect(() => {
    stateRef.current.holdWeaponByDefault = holdWeaponByDefault;
    stateRef.current.showHands = holdWeaponByDefault;
    setShowHands(holdWeaponByDefault);
  }, [holdWeaponByDefault, previewSubject]);

  useEffect(() => {
    if (controlledHelmetVisible !== undefined) {
      setHelmetVisible(controlledHelmetVisible);
      helmetVisibleRef.current = controlledHelmetVisible;
    }
  }, [controlledHelmetVisible]);

  useEffect(() => {
    if (controlledVisorVisible !== undefined) {
      setVisorVisible(controlledVisorVisible);
      visorVisibleRef.current = controlledVisorVisible;
    }
  }, [controlledVisorVisible]);

  useEffect(() => {
    const stage = activeWeaponStageRef.current;
    if (previewSubject === 'character' && stage?.charRig) {
      setCharacterHelmetVisorState(stage.charRig, {
        helmetVisible,
        visorVisible,
      });
      if (!pausedRef.current) {
        stageNodesRef.current?.claimRendererAndRender();
      }
    }
  }, [helmetVisible, visorVisible, previewSubject, characterSkinId]);

  const applyCharacterInspectView = (view: CharacterInspectView, snapImmediate = false) => {
    setCharView(view);
    charViewRef.current = view;
    if (previewSubjectRef.current !== 'character') return;
    // Character root rotation.y is 1.48 + PI - 0.24 = 1.24 + PI, so front-facing camera yaw is 1.24 rad
    const CHAR_FRONT_YAW = 1.24;
    const baseDist = stateRef.current.defaultDistance;
    stateRef.current.directAdsMode = false;

    if (view === 'orbit') {
      stateRef.current.targetYaw = 1.48;
      stateRef.current.targetPitch = 0.055;
      stateRef.current.targetDistance = baseDist;
      stateRef.current.targetLookAtOffset.copy(stateRef.current.defaultLookAtOffset);
    } else if (view === 'front') {
      stateRef.current.targetYaw = CHAR_FRONT_YAW;
      stateRef.current.targetPitch = 0.045;
      stateRef.current.targetDistance = baseDist * 0.94;
      stateRef.current.targetLookAtOffset.set(0, -0.01, 0);
    } else if (view === 'side') {
      stateRef.current.targetYaw = CHAR_FRONT_YAW + Math.PI * 0.5;
      stateRef.current.targetPitch = 0.045;
      stateRef.current.targetDistance = baseDist * 0.94;
      stateRef.current.targetLookAtOffset.set(0, -0.01, 0);
    } else if (view === 'back') {
      stateRef.current.targetYaw = CHAR_FRONT_YAW + Math.PI;
      stateRef.current.targetPitch = 0.05;
      stateRef.current.targetDistance = baseDist * 0.94;
      stateRef.current.targetLookAtOffset.set(0, -0.01, 0);
    } else if (view === 'face') {
      // Portrait 3/4 front close-up aligned to head eye-line (stageFloorY + 0.015 + 1.645 * 0.5 = +0.3775)
      stateRef.current.targetYaw = CHAR_FRONT_YAW + 0.14;
      stateRef.current.targetPitch = 0.03;
      stateRef.current.targetDistance = 0.32;
      stateRef.current.targetLookAtOffset.set(0, 0.378, 0);
    } else if (view === 'hand') {
      // Close-up centered directly on articulated 5-finger tactical gloves, knuckles, and wrist-cuff integration
      const holdingWeapon = stateRef.current.showHands;
      stateRef.current.targetYaw = CHAR_FRONT_YAW + (holdingWeapon ? 0.42 : 0.32);
      stateRef.current.targetPitch = holdingWeapon ? 0.02 : -0.05;
      stateRef.current.targetDistance = holdingWeapon ? 0.48 : 0.54;
      stateRef.current.targetLookAtOffset.set(0, holdingWeapon ? 0.09 : -0.115, 0);
    }

    if (snapImmediate) {
      stateRef.current.yaw = stateRef.current.targetYaw;
      stateRef.current.pitch = stateRef.current.targetPitch;
      stateRef.current.distance = stateRef.current.targetDistance;
      stateRef.current.lookAtOffset.copy(stateRef.current.targetLookAtOffset);
    }

    if (view !== 'orbit' && stateRef.current.animMode === 'turntable') {
      setAnimMode('idle');
      stateRef.current.animMode = 'idle';
    }
    if (!pausedRef.current) {
      stageNodesRef.current?.claimRendererAndRender();
    }
  };

  useEffect(() => {
    if (controlledCharView !== undefined) {
      applyCharacterInspectView(controlledCharView, false);
    }
  }, [controlledCharView]);

  useEffect(() => {
    if (controlledPreset !== undefined) {
      applyCameraPreset(controlledPreset);
    }
  }, [controlledPreset]);

  useEffect(() => {
    if (controlledShowHands !== undefined) {
      setShowHands(controlledShowHands);
      stateRef.current.showHands = controlledShowHands;
    }
  }, [controlledShowHands]);

  const applyGripInspectAngle = (angle: GripInspectAngle, instant = false) => {
    const stage = activeWeaponStageRef.current;
    if (!stage || previewSubjectRef.current !== 'weapon') return;
    const s = stateRef.current;
    s.directAdsMode = false;
    stage.rig.group.updateMatrixWorld(true);
    const getWorldTarget = (names: string[], fallback: THREE.Vector3) => {
      for (const name of names) {
        const node = stage.rig.group.getObjectByName(name);
        if (node) {
          const v = new THREE.Vector3();
          node.getWorldPosition(v);
          return v;
        }
      }
      return fallback.clone();
    };
    const rightPos = getWorldTarget(
      ['RightHandGrip', 'RIGHT_HAND'],
      new THREE.Vector3(0.02, -0.06, 0.09)
    );
    const leftPos = getWorldTarget(
      ['LeftHandGrip', 'LEFT_HAND'],
      new THREE.Vector3(-0.025, -0.025, -0.22)
    );
    const triggerPos = getWorldTarget(
      ['TriggerSocket', 'TRIGGER_SHOE'],
      new THREE.Vector3(0, -0.03, 0.04)
    );

    if (angle === 'first_person') {
      s.targetYaw = 0.28;
      s.targetPitch = 0.14;
      s.targetDistance = Math.max(0.62, stage.baseFitDist * 0.84);
      s.targetLookAtOffset.set(-0.02, -0.02, -0.02);
    } else if (angle === 'front') {
      s.targetYaw = Math.PI - 0.18;
      s.targetPitch = 0.12;
      s.targetDistance = Math.max(0.58, stage.baseFitDist * 0.94);
      s.targetLookAtOffset.set(0, -0.02, 0);
    } else if (angle === 'side') {
      s.targetYaw = Math.PI / 2;
      s.targetPitch = 0.06;
      s.targetDistance = Math.max(0.60, stage.baseFitDist * 0.96);
      s.targetLookAtOffset.set(0, -0.02, 0);
    } else if (angle === 'three_quarter') {
      s.targetYaw = -0.82;
      s.targetPitch = 0.2;
      s.targetDistance = Math.max(0.58, stage.baseFitDist * 0.92);
      s.targetLookAtOffset.set(0, -0.02, -0.02);
    } else if (angle === 'primary_hand') {
      s.targetYaw = 1.05;
      s.targetPitch = 0.12;
      s.targetDistance = 0.40;
      s.targetLookAtOffset.copy(rightPos);
    } else if (angle === 'support_hand') {
      s.targetYaw = -1.02;
      s.targetPitch = 0.14;
      s.targetDistance = 0.42;
      s.targetLookAtOffset.copy(leftPos);
    } else if (angle === 'trigger_closeup') {
      s.targetYaw = 1.42;
      s.targetPitch = 0.04;
      s.targetDistance = 0.34;
      s.targetLookAtOffset.copy(triggerPos);
    }
    if (instant) {
      s.yaw = s.targetYaw;
      s.pitch = s.targetPitch;
      s.distance = s.targetDistance;
      s.lookAtOffset.copy(s.targetLookAtOffset);
    }
    if (!pausedRef.current) {
      stageNodesRef.current?.claimRendererAndRender();
    }
  };

  useEffect(() => {
    if (controlledGripInspectAngle !== undefined) {
      applyGripInspectAngle(controlledGripInspectAngle, true);
    }
  }, [controlledGripInspectAngle, weaponId, characterSkinId]);

  useEffect(() => {
    if (zoomCommand && zoomCommand.nonce > 0) {
      adjustZoom(zoomCommand.delta);
      if (!pausedRef.current) {
        stageNodesRef.current?.claimRendererAndRender();
      }
    }
  }, [zoomCommand?.nonce]);

  useEffect(() => {
    if (resetCommand && resetCommand > 0) {
      resetInspectionView();
      if (previewSubjectRef.current === 'character') {
        applyCharacterInspectView('orbit', false);
      }
      if (!pausedRef.current) {
        stageNodesRef.current?.claimRendererAndRender();
      }
    }
  }, [resetCommand]);

  const applyCameraPreset = (presetId: CameraPresetId) => {
    setCameraPreset(presetId);
    cameraPresetRef.current = presetId;
    if (previewSubjectRef.current === 'character') {
      stateRef.current.targetYaw =
        presetId === 'rear'
          ? 1.48 + Math.PI
          : presetId === 'left_side'
          ? 1.48 - Math.PI * 0.5
          : presetId === 'side'
          ? 1.48 + Math.PI * 0.5
          : presetId === 'muzzle'
          ? 1.48 + 0.58
          : 1.48;
      stateRef.current.targetPitch =
        presetId === 'top' ? 0.42 : presetId === 'underside' ? -0.26 : 0.06;
      stateRef.current.targetDistance =
        presetId === 'optic'
          ? stateRef.current.defaultDistance * 0.62
          : stateRef.current.defaultDistance;
      stateRef.current.targetLookAtOffset.copy(stateRef.current.defaultLookAtOffset);
      if (presetId === 'optic') {
        stateRef.current.targetLookAtOffset.y += 0.2;
      }
      stateRef.current.directAdsMode = false;
      if (presetId !== 'tactical' && stateRef.current.animMode === 'turntable') {
        setAnimMode('idle');
        stateRef.current.animMode = 'idle';
      }
      return;
    }
    const activePresets = presetsRef.current;
    if (!activePresets) return;
    const p = activePresets[presetId];
    stateRef.current.targetYaw = p.yaw;
    stateRef.current.targetPitch = p.pitch;
    stateRef.current.targetDistance =
      presetId === 'tactical' ? stateRef.current.defaultDistance : p.distance * 1.1;
    stateRef.current.targetLookAtOffset.copy(
      presetId === 'tactical' ? stateRef.current.defaultLookAtOffset : p.lookAtOffset
    );
    stateRef.current.directAdsMode = p.directAdsMode;
    if (presetId === 'ads' && stateRef.current.animMode === 'turntable') {
      setAnimMode('idle');
    }
  };

  const resetInspectionView = () => {
    stateRef.current.directAdsMode = false;
    stateRef.current.targetYaw = 1.44;
    stateRef.current.targetPitch = previewSubjectRef.current === 'character' ? 0.06 : 0.08;
    stateRef.current.targetDistance = stateRef.current.defaultDistance;
    stateRef.current.targetLookAtOffset.copy(stateRef.current.defaultLookAtOffset);
    setCameraPreset('tactical');
    cameraPresetRef.current = 'tactical';
  };

  const adjustZoom = (delta: number) => {
    stateRef.current.targetDistance = THREE.MathUtils.clamp(
      stateRef.current.targetDistance + delta,
      stateRef.current.distanceMin,
      stateRef.current.distanceMax
    );
  };

  // Persistent WebGLRenderer & Studio Scene Lifecycle (Created once per mounted preview, reused across weapon switches)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(240, container.clientWidth || 480);
    const height = Math.max(160, container.clientHeight || 280);
    const fov = compact ? 38 : 40;

    if ((window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl === undefined) {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) {
          (window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl = true;
        } else {
          const ext = probe.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
          const gpu = String(probe.getParameter(param));
          probe.getExtension('WEBGL_lose_context')?.loseContext();
          (window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl =
            /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        }
      } catch {
        (window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl = false;
      }
    }
    const isSoftwareGl = Boolean(
      (window as unknown as { __ozIsSoftwareGl?: boolean }).__ozIsSoftwareGl
    );

    const instanceId = nextPreviewInstanceId++;
    previewInstanceRegistry.set(instanceId, {
      priority: priorityRef.current,
      getPaused: () => pausedRef.current,
    });
    const scene = new THREE.Scene();
    const bgHex = showroom ? 0x0c111e : 0x090e19;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, showroom ? 0.072 : 0.092);

    const camera = new THREE.PerspectiveCamera(fov, width / height, 0.015, 20);

    const initialRenderer = getSharedPreviewRenderer(isSoftwareGl);
    if (!initialRenderer) {
      container.dataset.rendererAttached = 'error';
      setWebglUnavailable(true);
      return;
    }
    let renderer: THREE.WebGLRenderer = initialRenderer;
    setWebglUnavailable(false);

    const handleContextLost = () => {
      if (!isDisposed) {
        container.dataset.rendererAttached = 'lost';
        setWebglUnavailable(true);
      }
    };
    const handleContextRestored = () => {
      if (!isDisposed) {
        setWebglUnavailable(false);
        claimRendererAndRender();
      }
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    if (sharedPreviewEnvMap) {
      scene.environment = sharedPreviewEnvMap;
    }

    const applyAdaptivePreviewBudget = (targetW: number, targetH: number, targetKeyLight?: THREE.DirectionalLight) => {
      const profile = AdaptiveGraphicsManager.getActiveProfile();
      const previewDpr = AdaptiveGraphicsManager.computeEffectivePixelRatio(
        targetW,
        targetH,
        true
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(isSoftwareGl ? 1 : previewDpr);
      renderer.setSize(targetW, targetH, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = Math.max(1.1, profile.toneMappingExposure + 0.04);

      const previewShadowsOn = !isSoftwareGl && profile.previewShadowsEnabled;
      const previewShadowSize = previewShadowsOn
        ? AdaptiveGraphicsManager.getEffectiveShadowMapSize(true)
        : 0;
      renderer.shadowMap.enabled = previewShadowsOn;
      if (previewShadowsOn) {
        renderer.shadowMap.type =
          profile.shadowType === 'basic' ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
      }
      if (targetKeyLight) {
        targetKeyLight.castShadow = previewShadowsOn;
        if (previewShadowsOn && previewShadowSize > 0) {
          if (
            targetKeyLight.shadow.mapSize.width !== previewShadowSize ||
            targetKeyLight.shadow.mapSize.height !== previewShadowSize
          ) {
            targetKeyLight.shadow.mapSize.set(previewShadowSize, previewShadowSize);
            if (targetKeyLight.shadow.map) {
              targetKeyLight.shadow.map.dispose();
              targetKeyLight.shadow.map = null;
            }
          }
        } else if (!previewShadowsOn && targetKeyLight.shadow.map) {
          targetKeyLight.shadow.map.dispose();
          targetKeyLight.shadow.map = null;
        }
      }
    };

    applyAdaptivePreviewBudget(width, height);

    let keyLightRef: THREE.DirectionalLight | null = null;

    const attachRendererToContainer = (): boolean => {
      if (pausedRef.current || !canPreviewInstanceClaimRenderer(instanceId)) return false;
      const freshRenderer = getSharedPreviewRenderer(isSoftwareGl);
      if (!freshRenderer) return false;
      renderer = freshRenderer;
      if (sharedPreviewEnvMap && scene.environment !== sharedPreviewEnvMap) {
        scene.environment = sharedPreviewEnvMap;
      }
      const liveW = Math.max(200, Math.round(container.clientWidth || width));
      const liveH = Math.max(140, Math.round(container.clientHeight || height));
      activePreviewOwnerId = instanceId;
      if (renderer.domElement.parentNode !== container) {
        container.innerHTML = '';
        container.appendChild(renderer.domElement);
      }
      container.dataset.rendererAttached = 'true';
      camera.aspect = liveW / liveH;
      camera.updateProjectionMatrix();
      applyAdaptivePreviewBudget(liveW, liveH, keyLightRef ?? undefined);
      return true;
    };

    if (!pausedRef.current) {
      attachRendererToContainer();
    }

    // Calibrated 3-point + hemisphere + grazing metallic specular + dynamic muzzle flash studio lighting
    const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.24);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x111a2b, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ee, 3.15);
    keyLight.position.set(2.2, 3.5, 2.35);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 9.0;
    keyLight.shadow.camera.left = -0.85;
    keyLight.shadow.camera.right = 0.85;
    keyLight.shadow.camera.top = 0.95;
    keyLight.shadow.camera.bottom = -0.85;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.014;
    keyLightRef = keyLight;
    applyAdaptivePreviewBudget(width, height, keyLight);
    scene.add(keyLight);

    const unsubscribeAdaptivePreview = AdaptiveGraphicsManager.subscribe(() => {
      if (isDisposed || activePreviewOwnerId !== instanceId) return;
      const liveW = Math.max(200, Math.round(container.clientWidth || width));
      const liveH = Math.max(140, Math.round(container.clientHeight || height));
      applyAdaptivePreviewBudget(liveW, liveH, keyLight);
    });

    const fillLight = new THREE.DirectionalLight(0x7cb8ff, 0.96);
    fillLight.position.set(-2.5, 0.25, 1.95);
    scene.add(fillLight);

    const sideLightRight = new THREE.DirectionalLight(0xffe9d2, 1.52);
    sideLightRight.position.set(2.3, 1.75, -1.05);
    scene.add(sideLightRight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.25);
    rimLight.position.set(-1.6, 2.65, -2.55);
    scene.add(rimLight);

    const underBounce = new THREE.PointLight(0x38bdf8, 0.72, 3.8);
    underBounce.position.set(0, -0.44, 0.3);
    scene.add(underBounce);

    // Hardware-GPU-only studio overhead RectAreaLight softbox (skipped on SwiftShader software WebGL for speed)
    if (!isSoftwareGl) {
      try {
        RectAreaLightUniformsLib.init();
        const studioSoftbox = new THREE.RectAreaLight(0xfff5e8, 3.6, 2.2, 0.55);
        studioSoftbox.position.set(0.35, 1.35, 0.65);
        studioSoftbox.lookAt(0, 0, 0);
        scene.add(studioSoftbox);
      } catch {
        // Fallback silently to studio PMREM softbox reflections
      }
    }

    // Pre-allocated dynamic muzzle-flash point light (0 intensity at rest -> bursts across metallic receiver on shot)
    const muzzleLight = new THREE.PointLight(0xffaa3b, 0, 2.6);
    muzzleLight.position.set(0, 0.05, -0.55);
    scene.add(muzzleLight);

    const pivotGroup = new THREE.Group();
    scene.add(pivotGroup);

    // Pre-allocated spinning brass shell casing for realistic Fire-mode ejection preview (attached to scene so weapon swaps never remove it)
    const ejectBrassGeo = new THREE.CylinderGeometry(0.0046, 0.0052, 0.024, 10);
    const ejectBrassMesh = new THREE.Mesh(ejectBrassGeo, WEAPON_PBR.brassCase);
    ejectBrassMesh.name = 'PREVIEW_EJECTED_BRASS';
    ejectBrassMesh.visible = false;
    scene.add(ejectBrassMesh);
    const previewReloadFrame = createEvaluatedReloadFrame();
    const previewDefaultLhVec = new THREE.Vector3(-0.024, -0.028, -0.24);
    const muzzleWorldTmp = new THREE.Vector3();

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    let rafId = 0;
    let timerId = 0;
    let isDisposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: (now: number) => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          timerId = window.setTimeout(() => cb(performance.now()), 150);
          return;
        }
        let polls = 0;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (isDisposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          polls++;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED && polls < 40) {
            timerId = window.setTimeout(poll, 10);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(() => {
              if (!isDisposed) cb(performance.now());
            }, 150);
          }
        };
        timerId = window.setTimeout(poll, 10);
      } catch {
        timerId = window.setTimeout(() => cb(performance.now()), 150);
      }
    };

    const claimRendererAndRender = () => {
      if (isDisposed || pausedRef.current) return;
      clearTimeout(timerId);
      cancelAnimationFrame(rafId);
      if (attachRendererToContainer()) {
        try {
          renderer.render(scene, camera);
        } catch {
          // Will retry on next rAF tick
        }
      }
      lastTime = performance.now();
      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        rafId = requestAnimationFrame(animate);
      }
    };

    stageNodesRef.current = {
      pivotGroup,
      stageGroup,
      rimLight,
      underBounce,
      muzzleLight,
      camera,
      claimRendererAndRender,
    };

    const onRendererReleased = () => {
      if (isDisposed || pausedRef.current || !canPreviewInstanceClaimRenderer(instanceId)) return;
      if (renderer.domElement.parentNode !== container || activePreviewOwnerId !== instanceId) {
        claimRendererAndRender();
      }
    };
    previewReclaimListeners.add(onRendererReleased);

    const animate = (now: number) => {
      if (isDisposed) return;

      // When paused or superseded by a higher-priority fullscreen modal preview,
      // sleep cheaply without fighting over or stealing the shared WebGLRenderer canvas.
      if (pausedRef.current || !canPreviewInstanceClaimRenderer(instanceId)) {
        container.dataset.rendererAttached = pausedRef.current ? 'paused' : 'yielded';
        lastTime = now;
        timerId = window.setTimeout(() => {
          if (!isDisposed) {
            rafId = requestAnimationFrame(animate);
          }
        }, 120);
        return;
      }

      // Re-attach the shared renderer canvas smoothly when resuming after another 3D view unmounts
      if (renderer.domElement.parentNode !== container || activePreviewOwnerId !== instanceId) {
        attachRendererToContainer();
        lastTime = now;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const stage = activeWeaponStageRef.current;
      const s = stateRef.current;
      s.animClock += dt;

      if (stage) {
        const {
          weaponId: curWeaponId,
          rig,
          framing,
          leftHand,
          rightHand,
          barrelGroup,
          adsAnchorObj,
          actionFamily,
          wDef,
          baseRestPos,
          baseMagPos,
          baseMagRot,
          baseBoltPos,
          baseBoltRot,
          baseBarrelPos,
          fitLength,
          baseFitDist,
        } = stage;

        if (leftHand) leftHand.visible = s.showHands;
        if (rightHand) rightHand.visible = s.showHands;
        const standStanchions = stageGroup?.getObjectByName('WEAPON_STAND_STANCHIONS');
        if (standStanchions) standStanchions.visible = !s.showHands;

        // Real-time animated weapon skin pulse & multi-color shift
        updateAnimatedWeaponSkinOnGroup(rig.group, skinIdRef.current, s.animClock);
        if (stage.charRig?.tpWeaponGroup) {
          const charWepSkin =
            s.holdWeaponByDefault ||
            (skinIdRef.current && skinIdRef.current !== 'wrap_factory_slate')
              ? skinIdRef.current
              : characterSkinIdRef.current === 'char_kuro_oni_omega'
                ? 'wrap_bloodmoon_ronin'
                : skinIdRef.current;
          updateAnimatedWeaponSkinOnGroup(stage.charRig.tpWeaponGroup, charWepSkin, s.animClock);
        }

        // Real-time 3D Character Animation in Locker / Marketplace / Lobby Preview
        if (stage.charRig && stage.charAnimRuntime) {
          const cRig = stage.charRig;
          const cRuntime = stage.charAnimRuntime;
          updateAnimatedCharacterSuit(cRig, s.animClock);

          // Resolve active character animation mode (including 11-stage Locomotion & Combat Test Sequence)
          let effectiveMode: PreviewAnimMode = s.animMode;
          if (s.animMode === 'test_seq') {
            const seqModes: PreviewAnimMode[] = [
              'idle',
              'walk',
              'walk_back',
              'strafe_left',
              'strafe_right',
              'run',
              'sprint',
              'sprint_turn',
              'jump',
              'sprint_stop',
              'ads',
              'fire',
              'reload',
              'crouch',
              'slide',
              'celebrate',
            ];
            const stageIdx = Math.floor(s.animClock / 1.8) % seqModes.length;
            effectiveMode = seqModes[stageIdx];
          }

          const isFireMode = effectiveMode === 'fire';
          const isReloadMode = effectiveMode === 'reload';
          const isSwitchMode = effectiveMode === 'switch';
          const isInspectMode = effectiveMode === 'inspect';
          const isCelebrateMode = effectiveMode === 'celebrate';
          const isWalkMode =
            effectiveMode === 'walk' ||
            effectiveMode === 'walk_back' ||
            effectiveMode === 'strafe_left' ||
            effectiveMode === 'strafe_right';
          const isRunMode = effectiveMode === 'run';
          const isSprintMode =
            effectiveMode === 'sprint' ||
            effectiveMode === 'sprint_turn' ||
            effectiveMode === 'sprint_stop';
          const isCrouchMode = effectiveMode === 'crouch';
          const isSlideMode = effectiveMode === 'slide';
          const isJumpMode = effectiveMode === 'jump';
          const isWeaponActionMode =
            isFireMode ||
            isReloadMode ||
            isSwitchMode ||
            isInspectMode ||
            isCelebrateMode ||
            isWalkMode ||
            isRunMode ||
            isSprintMode ||
            isCrouchMode ||
            isSlideMode ||
            isJumpMode ||
            effectiveMode === 'ads';

          if (isFireMode && s.animClock % 0.28 < dt * 1.5) {
            cRuntime.fireTimer = 0.14;
            cRuntime.postFireCycleTimer = 0.55;
          }
          if (isSwitchMode && s.animClock % 1.6 < dt * 1.5) {
            cRuntime.switchTimer = 0.42;
          }

          let previewHorizSpeed = 0;
          let previewWorldY = 0;
          let previewVelY = 0;
          let previewMoveFwd = 1;
          let previewMoveRight = 0;
          let previewYawRate = 0;
          let previewStance: StanceState = StanceState.STANDING;

          if (effectiveMode === 'walk') {
            previewHorizSpeed = 4.5;
            previewMoveFwd = 1;
          } else if (effectiveMode === 'walk_back') {
            previewHorizSpeed = 4.2;
            previewMoveFwd = -1;
          } else if (effectiveMode === 'strafe_left') {
            previewHorizSpeed = 4.8;
            previewMoveFwd = 0.15;
            previewMoveRight = -1;
          } else if (effectiveMode === 'strafe_right') {
            previewHorizSpeed = 4.8;
            previewMoveFwd = 0.15;
            previewMoveRight = 1;
          } else if (isRunMode) {
            previewHorizSpeed = 6.5;
            previewMoveFwd = 1;
          } else if (effectiveMode === 'sprint') {
            previewHorizSpeed = 9.0;
            previewMoveFwd = 1;
          } else if (effectiveMode === 'sprint_turn') {
            previewHorizSpeed = 8.8;
            previewMoveFwd = 0.92;
            const turnOsc = Math.sin(s.animClock * 2.6);
            previewMoveRight = turnOsc * 0.45;
            previewYawRate = turnOsc * 3.2;
          } else if (effectiveMode === 'sprint_stop') {
            const subPhase = (s.animClock % 1.8) / 1.8;
            previewHorizSpeed = subPhase < 0.55 ? 8.8 : 0.2;
            previewMoveFwd = 1;
          } else if (isCrouchMode) {
            previewStance = StanceState.CROUCHING;
            previewHorizSpeed = s.animClock % 3.2 > 1.4 ? 2.4 : 0;
          } else if (isSlideMode) {
            // Smooth 3.2s loop starting immediately in Active Combat Slide (0..0.62) ->
            // Smooth Recovery to Run (0.62..0.82) -> Sprint Entry into next slide (0.82..1.00)
            const slideCycle = (s.animClock % 3.2) / 3.2;
            if (slideCycle < 0.62) {
              previewStance = StanceState.SLIDING;
              previewHorizSpeed = 9.8 - slideCycle * 5.2;
              previewMoveFwd = 1;
            } else if (slideCycle < 0.82) {
              previewStance = StanceState.STANDING;
              previewHorizSpeed = 6.8;
              previewMoveFwd = 1;
            } else {
              previewStance = StanceState.STANDING;
              previewHorizSpeed = 9.0;
              previewMoveFwd = 1;
            }
          } else if (isJumpMode) {
            const jumpCycle = (s.animClock % 1.6) / 1.6;
            previewHorizSpeed = 5.4;
            if (jumpCycle < 0.48) {
              const p = jumpCycle / 0.48;
              previewWorldY = 4 * 0.95 * p * (1 - p);
              previewVelY = 4 * 0.95 * (1 - 2 * p) * 2.5;
            } else {
              previewWorldY = 0;
              previewVelY = jumpCycle < 0.54 ? -6.5 : 0;
            }
          }

          // In Lobby Showcase (holdWeaponByDefault) or when Rifle/Hands is toggled, keep 2-handed rifle grip;
          // otherwise pose arms, wrists & 5 fingers in a relaxed anatomical unarmed stance!
          const holdWeaponInPreview = isWeaponActionMode || s.showHands || s.holdWeaponByDefault;
          cRig.gunProp.visible = holdWeaponInPreview;

          CharacterAnimator.updateActorAnimation(cRig, cRuntime, {
            dt,
            alive: true,
            koTimer: 0,
            stance: previewStance,
            worldY: previewWorldY,
            horizSpeed: previewHorizSpeed,
            velocityY: previewVelY,
            moveForward: previewMoveFwd,
            moveRight: previewMoveRight,
            yawRate: previewYawRate,
            isGrounded: previewWorldY <= 0.05,
            isRunning: isRunMode || (isJumpMode && previewWorldY <= 0.05),
            isSprinting: previewHorizSpeed > 7.8 && previewStance !== StanceState.SLIDING,
            isReloading: isReloadMode,
            isInspecting: isInspectMode,
            isCelebrating: isCelebrateMode,
            isAds: effectiveMode === 'ads' || isFireMode,
            pitch: Math.sin(s.animClock * 1.1) * 0.03,
            aimPitch: Math.sin(s.animClock * 1.1) * 0.03,
            weaponId: curWeaponId,
            lobbyShowcasePose: true,
            isUnarmed: !holdWeaponInPreview,
          });

          // Raise/lower character root during preview jump arc so airborne trajectory is clearly visible
          if (isJumpMode) {
            cRig.root.position.y = -0.445 + previewWorldY * 0.22;
          } else {
            cRig.root.position.y = -0.445;
          }

          // Base camera is at yaw = 1.48 (+X, +Z), and character front is local -Z, so rotation.y = 1.48 + Math.PI faces front!
          const faceCameraYaw = 1.48 + Math.PI - 0.02;
          if (!s.dragging) {
            if (isSlideMode) {
              // 3/4 side-angle presentation makes the extended lead leg, folded trail leg, and hip clearance unmistakable
              cRig.root.rotation.y = faceCameraYaw - 0.62 + Math.sin(s.animClock * 0.5) * 0.08;
            } else if (isInspectMode) {
              cRig.root.rotation.y = faceCameraYaw + Math.sin(s.animClock * 0.95) * 0.32;
            } else if (s.animMode === 'turntable' && !lobbyShowcase) {
              cRig.root.rotation.y = faceCameraYaw + Math.sin(s.animClock * 0.72) * 0.36;
            } else {
              cRig.root.rotation.y = faceCameraYaw + Math.sin(s.animClock * 0.65) * 0.035;
            }
          } else {
            cRig.root.rotation.y = faceCameraYaw;
          }
        }

        // Reset procedural sub-part transforms before applying active preview animation
        rig.group.position.copy(baseRestPos);
        rig.group.rotation.set(0, 0, 0);
        rig.muzzleFlash.visible = false;
        muzzleLight.intensity = 0;
        ejectBrassMesh.visible = false;
        if (rig.magazineMesh) {
          rig.magazineMesh.visible = true;
          rig.magazineMesh.position.copy(baseMagPos);
          rig.magazineMesh.rotation.copy(baseMagRot);
        }
        if (rig.boltOrPumpMesh) {
          rig.boltOrPumpMesh.position.copy(baseBoltPos);
          rig.boltOrPumpMesh.rotation.copy(baseBoltRot);
        }
        if (barrelGroup && actionFamily !== 'rotary_minigun') {
          barrelGroup.rotation.set(0, 0, 0);
          barrelGroup.position.copy(baseBarrelPos);
        }

        if (s.animMode === 'turntable' && !s.dragging && !s.directAdsMode) {
          const basePresetYaw =
            previewSubjectRef.current === 'character'
              ? cameraPresetRef.current === 'rear'
                ? 1.48 + Math.PI
                : cameraPresetRef.current === 'left_side'
                  ? 1.48 - Math.PI * 0.5
                  : cameraPresetRef.current === 'side'
                    ? 1.48 + Math.PI * 0.5
                    : cameraPresetRef.current === 'muzzle'
                      ? 1.48 + 0.58
                      : 1.48
              : 1.48;
          if (cinematicCameraSweepRef.current) {
            // Dramatic 3D camera sweep: starts from low-angle heroic arc and sweeps into full tactical portrait
            const sweepPhase = Math.min(1, s.animClock / 4.2);
            const easeOut = 1 - Math.pow(1 - sweepPhase, 3);
            const startYaw = basePresetYaw - 0.52;
            const endYaw = basePresetYaw + Math.sin(s.animClock * 0.85) * 0.18;
            s.targetYaw = THREE.MathUtils.lerp(startYaw, endYaw, easeOut);
            s.targetPitch = THREE.MathUtils.lerp(-0.14, 0.06 + Math.cos(s.animClock * 0.6) * 0.03, easeOut);
            const baseDist = s.defaultDistance || 1.48;
            s.targetDistance = THREE.MathUtils.lerp(baseDist * 0.78, baseDist * 0.98, easeOut);
          } else {
            s.targetYaw = basePresetYaw + Math.sin(s.animClock * 0.65) * 0.14;
            s.targetPitch = 0.05 + Math.cos(s.animClock * 0.45) * 0.025;
          }
        } else if (s.animMode === 'idle') {
          rig.group.position.y = baseRestPos.y + Math.sin(s.animClock * 2.1) * 0.003;
          rig.group.rotation.z = Math.cos(s.animClock * 1.4) * 0.012;
        } else if (s.animMode === 'inspect') {
          const cycle = s.animClock * 1.35;
          rig.group.rotation.z = Math.sin(cycle) * 0.52;
          rig.group.rotation.x = Math.cos(cycle * 0.7) * 0.16;
          rig.group.position.y = baseRestPos.y + Math.sin(cycle * 2) * 0.008;
          if (rig.boltOrPumpMesh && Math.sin(cycle) > 0.65) {
            const check = (Math.sin(cycle) - 0.65) / 0.35;
            rig.boltOrPumpMesh.position.z = baseBoltPos.z + check * 0.032;
          }
        } else if (s.animMode === 'switch') {
          const period = 2.1;
          const phase = (s.animClock % period) / period;
          if (phase < 0.38) {
            const p = 1 - Math.pow(phase / 0.38, 2);
            rig.group.position.y = baseRestPos.y - p * 0.22;
            rig.group.rotation.x = -p * 0.68;
            rig.group.rotation.z = p * 0.35;
          } else if (phase < 0.65 && rig.boltOrPumpMesh) {
            const p = (phase - 0.38) / 0.27;
            const rack = Math.sin(p * Math.PI);
            rig.boltOrPumpMesh.position.z = baseBoltPos.z + rack * 0.046;
            rig.group.rotation.z = rack * 0.08;
          }
        } else if (s.animMode === 'ads') {
          const period = 3.2;
          const phase = (s.animClock % period) / period;
          const adsBlend =
            phase < 0.18
              ? phase / 0.18
              : phase < 0.65
              ? 1
              : phase < 0.83
              ? 1 - (phase - 0.65) / 0.18
              : 0;
          const smooth = adsBlend * adsBlend * (3 - 2 * adsBlend);
          const tac = framing.presets.tactical;
          s.targetYaw = THREE.MathUtils.lerp(tac.yaw, 0, smooth);
          s.targetPitch = THREE.MathUtils.lerp(tac.pitch, 0, smooth);
          s.targetDistance = THREE.MathUtils.lerp(tac.distance, 0.23, smooth);
          s.targetLookAtOffset.lerpVectors(tac.lookAtOffset, framing.adsOffset, smooth);
          s.directAdsMode = smooth > 0.92;
        } else if (s.animMode === 'fire') {
          const isAn94Hyperburst = curWeaponId === 'an94';
          const isHeavy762Rifle =
            curWeaponId === 'ak47' || curWeaponId === 'scar' || curWeaponId === 'parafal';
          const intervalSec =
            actionFamily === 'bolt_action'
              ? 1.15
              : actionFamily === 'pump_action' || actionFamily === 'lever_action'
              ? 0.85
              : curWeaponId === 'crossbow'
              ? 1.1
              : isAn94Hyperburst
              ? 0.36
              : Math.max(0.11, Math.min(0.65, wDef.fireIntervalMs / 1000));
          const phase = (s.animClock % intervalSec) / intervalSec;

          // Authentic AN-94 1800 RPM 2-round hyperburst double-pulse + reciprocating barrel slide
          const hyperSecondPulse =
            isAn94Hyperburst && phase >= 0.14
              ? Math.exp(-((phase - 0.14) / 0.86) * 9.5) * 0.85
              : 0;
          const recoilEnvelope = isAn94Hyperburst
            ? Math.max(Math.exp(-phase * 15.0) * 0.72, hyperSecondPulse)
            : Math.exp(-phase * 10.5);

          const kickAmp =
            actionFamily === 'bolt_action' || actionFamily === 'launcher_breach'
              ? 0.052
              : actionFamily === 'pump_action' || actionFamily === 'revolver'
              ? 0.044
              : isHeavy762Rifle
              ? 0.041
              : actionFamily === 'pistol_slide'
              ? 0.028
              : actionFamily === 'energy_beam'
              ? 0.014
              : 0.032;
          const pitchAmp =
            actionFamily === 'pistol_slide' || actionFamily === 'revolver'
              ? 0.14
              : actionFamily === 'bolt_action' || actionFamily === 'pump_action'
              ? 0.12
              : isHeavy762Rifle
              ? 0.105
              : actionFamily === 'energy_beam'
              ? 0.035
              : 0.078;

          rig.group.position.z = baseRestPos.z + recoilEnvelope * kickAmp;
          rig.group.rotation.x = recoilEnvelope * pitchAmp;
          rig.group.rotation.z =
            Math.sin(s.animClock * 41) * recoilEnvelope * (isHeavy762Rifle ? 0.028 : 0.016);
          const flashActive =
            actionFamily === 'energy_beam'
              ? phase < 0.55
              : isAn94Hyperburst
              ? phase < 0.09 || (phase >= 0.14 && phase < 0.23)
              : phase < 0.15;
          rig.muzzleFlash.visible = flashActive;

          // Dynamic muzzle-flash point illumination casting live specular firelight across receiver & handguard
          if (flashActive) {
            rig.muzzleFlash.getWorldPosition(muzzleWorldTmp);
            muzzleLight.position.copy(muzzleWorldTmp);
            muzzleLight.position.y += 0.03;
            const effSkinPal = getWeaponSkinPalette(skinIdRef.current);
            if (effSkinPal.ultraLegendary) {
              muzzleLight.color.setHex(effSkinPal.emissiveHex);
              muzzleLight.intensity = 4.6;
            } else {
              muzzleLight.color.setHex(0xffa940);
              muzzleLight.intensity = isHeavy762Rifle ? 4.4 : 3.6;
            }
          }

          // Spinning brass cartridge ejection arc out of the right-side ejection port
          const ejectsBrass =
            actionFamily !== 'energy_beam' &&
            actionFamily !== 'revolver' &&
            actionFamily !== 'launcher_breach' &&
            curWeaponId !== 'crossbow';
          if (ejectsBrass && phase > 0.06 && phase < 0.68 && rig.boltOrPumpMesh) {
            const ep = (phase - 0.06) / 0.62;
            rig.boltOrPumpMesh.getWorldPosition(muzzleWorldTmp);
            ejectBrassMesh.visible = true;
            ejectBrassMesh.position.set(
              muzzleWorldTmp.x + 0.025 + ep * 0.24,
              muzzleWorldTmp.y + 0.02 + ep * 0.14 - ep * ep * 0.24,
              muzzleWorldTmp.z + 0.015 + ep * 0.055
            );
            ejectBrassMesh.rotation.set(ep * 15.5, ep * 9.2, Math.PI / 2 + ep * 11.4);
          }

          if (actionFamily === 'rotary_minigun' && barrelGroup) {
            barrelGroup.rotation.z += dt * 32;
            rig.group.position.x = baseRestPos.x + Math.sin(s.animClock * 55) * 0.0025;
          } else if (isAn94Hyperburst && barrelGroup) {
            // Genuine Nikonov AN-94 reciprocating barrel-receiver slide during 2-round hyperburst
            const slideBack =
              phase < 0.42 ? Math.sin((phase / 0.42) * Math.PI) * 0.044 : 0;
            barrelGroup.position.z = baseBarrelPos.z + slideBack;
            if (rig.boltOrPumpMesh) {
              rig.boltOrPumpMesh.position.z = baseBoltPos.z + slideBack * 1.15;
            }
          } else if (curWeaponId === 'crossbow' && rig.boltOrPumpMesh) {
            const drawOffset =
              phase < 0.15
                ? (1 - phase / 0.15) * 0.11
                : phase < 0.3
                ? 0
                : Math.min(1, (phase - 0.3) / 0.62) * 0.11;
            rig.boltOrPumpMesh.position.z = baseBoltPos.z + drawOffset;
            if (rig.magazineMesh) {
              rig.magazineMesh.visible = phase > 0.42 || phase < 0.04;
              rig.magazineMesh.position.z = baseMagPos.z + drawOffset * 0.65;
            }
          } else if (actionFamily === 'energy_beam') {
            rig.group.position.x = baseRestPos.x + Math.sin(s.animClock * 42) * 0.0018;
            if (barrelGroup) {
              barrelGroup.position.z = baseBarrelPos.z + Math.sin(s.animClock * 24) * 0.006;
            }
            if (rig.boltOrPumpMesh) {
              rig.boltOrPumpMesh.position.z =
                baseBoltPos.z + (0.5 + 0.5 * Math.sin(s.animClock * 16)) * 0.025;
            }
          } else if (actionFamily === 'bolt_action' && rig.boltOrPumpMesh) {
            if (phase >= 0.25 && phase < 0.88) {
              const bp = (phase - 0.25) / 0.63;
              const lift = bp < 0.2 ? bp / 0.2 : bp > 0.8 ? (1 - bp) / 0.2 : 1;
              const pull = bp >= 0.2 && bp <= 0.8 ? Math.sin(((bp - 0.2) / 0.6) * Math.PI) : 0;
              rig.boltOrPumpMesh.rotation.z = baseBoltRot.z - lift * 0.95;
              rig.boltOrPumpMesh.position.z = baseBoltPos.z + pull * 0.068;
            }
          } else if (actionFamily === 'pump_action' && rig.boltOrPumpMesh) {
            if (phase >= 0.22 && phase < 0.78) {
              const pp = (phase - 0.22) / 0.56;
              rig.boltOrPumpMesh.position.z = baseBoltPos.z + Math.sin(pp * Math.PI) * 0.075;
            }
          } else if (actionFamily === 'lever_action' && rig.boltOrPumpMesh) {
            if (phase >= 0.22 && phase < 0.78) {
              const lp = (phase - 0.22) / 0.56;
              rig.boltOrPumpMesh.rotation.x = baseBoltRot.x + Math.sin(lp * Math.PI) * 0.68;
            }
          } else if (rig.boltOrPumpMesh) {
            const boltBack = phase < 0.34 ? Math.sin((phase / 0.34) * Math.PI) : 0;
            rig.boltOrPumpMesh.position.z =
              baseBoltPos.z + boltBack * (isHeavy762Rifle ? 0.056 : 0.045);
          }
        } else if (s.animMode === 'reload') {
          const reloadPeriod = Math.max(1.9, Math.min(3.2, wDef.reloadDurationSec || 2.5));
          const phase = (s.animClock % reloadPeriod) / reloadPeriod;

          if (actionFamily === 'pump_action' || actionFamily === 'lever_action') {
            const tilt = phase < 0.15 ? phase / 0.15 : phase > 0.82 ? (1 - phase) / 0.18 : 1;
            rig.group.rotation.z = tilt * 0.38;
            rig.group.rotation.x = tilt * 0.16;
            if (phase >= 0.15 && phase < 0.75) {
              const shellCycle = ((phase - 0.15) / 0.2) % 1;
              rig.group.position.y = baseRestPos.y + Math.sin(shellCycle * Math.PI) * 0.012;
            } else if (phase >= 0.76 && phase < 0.96 && rig.boltOrPumpMesh) {
              const p = (phase - 0.76) / 0.2;
              rig.boltOrPumpMesh.position.z = baseBoltPos.z + Math.sin(p * Math.PI) * 0.075;
            }
          } else if (actionFamily === 'revolver' && rig.magazineMesh) {
            const open =
              phase < 0.18
                ? phase / 0.18
                : phase > 0.76
                ? Math.max(0, (0.92 - phase) / 0.16)
                : 1;
            rig.magazineMesh.position.x = baseMagPos.x - open * 0.038;
            rig.magazineMesh.rotation.z =
              baseMagRot.z + open * 0.72 + (phase > 0.76 ? (phase - 0.76) * 18 : 0);
            rig.group.rotation.z = open * 0.24;
            rig.group.rotation.x = phase > 0.3 && phase < 0.5 ? -0.22 : 0;
          } else if (curWeaponId === 'crossbow') {
            const tilt = Math.sin(phase * Math.PI);
            rig.group.rotation.x = -tilt * 0.22;
            if (rig.boltOrPumpMesh) {
              const stringPull = phase < 0.45 ? (phase / 0.45) * 0.115 : 0.115;
              rig.boltOrPumpMesh.position.z = baseBoltPos.z + stringPull;
            }
            if (rig.magazineMesh) {
              const seatBolt =
                phase < 0.45
                  ? 1 - phase / 0.45
                  : phase < 0.82
                  ? 1 - (phase - 0.45) / 0.37
                  : 0;
              rig.magazineMesh.position.y = baseMagPos.y + seatBolt * 0.08;
              rig.magazineMesh.position.z = baseMagPos.z - seatBolt * 0.09;
            }
          } else {
            // Genuine 5-stage weapon-specific mechanical reload choreography (rock-and-lock, bullpup rear-well, tactical AR slap, bolt sniper)
            const lhRef = rig.baseLeftHandPos || previewDefaultLhVec;
            const evaluated = evaluateWeaponReloadFrame(
              curWeaponId,
              phase,
              baseMagPos,
              baseBoltPos,
              lhRef,
              previewReloadFrame
            );
            if (evaluated && previewReloadFrame.active) {
              if (rig.magazineMesh) {
                rig.magazineMesh.visible = previewReloadFrame.magVisible;
                rig.magazineMesh.position.set(
                  baseMagPos.x + previewReloadFrame.magOffsetX,
                  baseMagPos.y + previewReloadFrame.magOffsetY,
                  baseMagPos.z + previewReloadFrame.magOffsetZ
                );
                rig.magazineMesh.rotation.set(
                  baseMagRot.x + previewReloadFrame.magRotX,
                  baseMagRot.y + previewReloadFrame.magRotY,
                  baseMagRot.z + previewReloadFrame.magRotZ
                );
              }
              if (rig.boltOrPumpMesh) {
                rig.boltOrPumpMesh.position.set(
                  baseBoltPos.x + previewReloadFrame.boltOffsetX,
                  baseBoltPos.y + previewReloadFrame.boltOffsetY,
                  baseBoltPos.z + previewReloadFrame.boltOffsetZ
                );
                rig.boltOrPumpMesh.rotation.set(
                  baseBoltRot.x + previewReloadFrame.boltRotX,
                  baseBoltRot.y + previewReloadFrame.boltRotY,
                  baseBoltRot.z + previewReloadFrame.boltRotZ
                );
              }
              rig.group.position.set(
                baseRestPos.x + previewReloadFrame.vmShiftX * 0.65,
                baseRestPos.y + previewReloadFrame.vmDropY * 0.65,
                baseRestPos.z
              );
              rig.group.rotation.set(
                previewReloadFrame.vmPitchX * 0.85,
                previewReloadFrame.vmYawY * 0.85,
                previewReloadFrame.vmRollZ * 0.85
              );
              if (rig.leftHandGroup && rig.baseLeftHandPos) {
                rig.leftHandGroup.position.set(
                  previewReloadFrame.leftHandTargetX,
                  previewReloadFrame.leftHandTargetY,
                  previewReloadFrame.leftHandTargetZ
                );
              }
            }
          }

          // Fallback hand sweep only for pump/revolver/crossbow branches that bypass evaluateWeaponReloadFrame
          if (
            (actionFamily === 'pump_action' ||
              actionFamily === 'lever_action' ||
              actionFamily === 'revolver' ||
              curWeaponId === 'crossbow') &&
            rig.leftHandGroup &&
            rig.baseLeftHandPos
          ) {
            if (phase < 0.72 && rig.magazineMesh) {
              const magPull = Math.sin((phase / 0.72) * Math.PI);
              rig.leftHandGroup.position.set(
                THREE.MathUtils.lerp(rig.baseLeftHandPos.x, rig.magazineMesh.position.x - 0.016, magPull),
                THREE.MathUtils.lerp(rig.baseLeftHandPos.y, rig.magazineMesh.position.y - 0.02, magPull),
                THREE.MathUtils.lerp(rig.baseLeftHandPos.z, rig.magazineMesh.position.z, magPull)
              );
            } else if (rig.boltOrPumpMesh) {
              const boltReach = Math.sin(((phase - 0.72) / 0.28) * Math.PI);
              rig.leftHandGroup.position.set(
                THREE.MathUtils.lerp(rig.baseLeftHandPos.x, rig.boltOrPumpMesh.position.x - 0.018, boltReach),
                THREE.MathUtils.lerp(rig.baseLeftHandPos.y, rig.boltOrPumpMesh.position.y - 0.01, boltReach),
                THREE.MathUtils.lerp(rig.baseLeftHandPos.z, rig.boltOrPumpMesh.position.z, boltReach)
              );
            }
          }
        } else if (rig.leftHandGroup && rig.baseLeftHandPos) {
          if (
            (s.animMode as PreviewAnimMode) === 'fire' &&
            actionFamily === 'pump_action' &&
            rig.boltOrPumpMesh
          ) {
            const pumpDeltaZ = rig.boltOrPumpMesh.position.z - baseBoltPos.z;
            rig.leftHandGroup.position.set(
              rig.baseLeftHandPos.x,
              rig.baseLeftHandPos.y,
              rig.baseLeftHandPos.z + pumpDeltaZ
            );
          } else {
            rig.leftHandGroup.position.copy(rig.baseLeftHandPos);
          }
        }

        // Update 5-finger articulated trigger & support hands in 3D Armory & Grip Lab preview
        const isPausedPose = controlledPausePoseRef.current;
        const trigOverride = controlledTriggerStateRef.current;
        const previewReloadProg =
          s.animMode === 'reload' ? (s.animClock % 2.5) / 2.5 : 0;
        const previewFireKick =
          trigOverride === 'firing'
            ? 0.85
            : s.animMode === 'fire'
            ? Math.min(1, Math.max(0, (rig.group.position.z - baseRestPos.z) * 24))
            : 0;
        updateFirstPersonHandsAnimation(curWeaponId, rig.group, {
          isFiring: trigOverride ? trigOverride === 'firing' : s.animMode === 'fire',
          fireKickNormalized: previewFireKick,
          isReloading: !isPausedPose && s.animMode === 'reload',
          reloadProgress: previewReloadProg,
          isAds: s.animMode === 'ads' || s.directAdsMode,
          isSprinting: trigOverride === 'release' || s.animMode === 'sprint',
          isInspecting: s.animMode === 'inspect',
          triggerSqueeze:
            trigOverride === 'firing' ? 0.92 : trigOverride === 'release' ? 0 : undefined,
          triggerState: trigOverride,
          dt: isPausedPose ? undefined : dt,
        });

        // Smoothly damp camera orbit
        const damp = 1 - Math.exp(-15 * dt);
        s.yaw += (s.targetYaw - s.yaw) * damp;
        s.pitch += (s.targetPitch - s.pitch) * damp;
        s.distance += (s.targetDistance - s.distance) * damp;
        s.lookAtOffset.lerp(s.targetLookAtOffset, damp);

        if (s.directAdsMode) {
          pivotGroup.rotation.set(0, 0, 0);
          rig.group.updateMatrixWorld(true);
          const worldAds = new THREE.Vector3();
          if (adsAnchorObj) {
            adsAnchorObj.getWorldPosition(worldAds);
          } else {
            worldAds.set(0, 0.06, 0);
          }
          camera.position.set(worldAds.x, worldAds.y, worldAds.z + 0.19);
          camera.lookAt(worldAds.x, worldAds.y, worldAds.z - 0.8);
        } else {
          pivotGroup.rotation.set(0, 0, 0);
          const cosP = Math.cos(s.pitch);
          const sinP = Math.sin(s.pitch);
          const sinY = Math.sin(s.yaw);
          const cosY = Math.cos(s.yaw);
          const dist = s.distance;

          camera.position.set(
            s.lookAtOffset.x + dist * cosP * sinY,
            s.lookAtOffset.y + dist * sinP,
            s.lookAtOffset.z + dist * cosP * cosY
          );
          camera.lookAt(s.lookAtOffset);
        }
      }

      if (renderer.domElement.parentNode === container) {
        try {
          renderer.render(scene, camera);
          if (!sceneReadyFiredRef.current) {
            sceneReadyFiredRef.current = true;
            onSceneReadyRef.current?.();
          }
        } catch {
          // Ignore transient context loss during page transition
        }
      }

      if (isSoftwareGl) {
        afterDraw(animate);
      } else {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);

    let resizeRafId = 0;
    let lastW = Math.round(width);
    let lastH = Math.round(height);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      const nextW = Math.max(200, Math.round(entry.contentRect.width));
      const nextH = Math.max(140, Math.round(entry.contentRect.height));
      if (nextW === lastW && nextH === lastH) return;

      if (resizeRafId) {
        cancelAnimationFrame(resizeRafId);
      }
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        if (isDisposed) return;
        lastW = nextW;
        lastH = nextH;
        const nextAspect = nextW / nextH;
        camera.aspect = nextAspect;
        camera.updateProjectionMatrix();
        if (!pausedRef.current && renderer.domElement.parentNode === container && activePreviewOwnerId === instanceId) {
          renderer.setSize(nextW, nextH, false);
        }

        const stage = activeWeaponStageRef.current;
        if (stage && !stateRef.current.directAdsMode) {
          stage.framing = computeWeaponFraming(stage.rig, nextAspect, camera.fov);
          presetsRef.current = stage.framing.presets;
          const curSubject = previewSubjectRef.current;
          if (curSubject === 'character') {
            let charFittedDist: number;
            let lookY = -0.015;
            if (mobileShowcase && stage.charRig) {
              stage.charRig.root.updateMatrixWorld(true);
              const cBox = new THREE.Box3().setFromObject(stage.charRig.root);
              const cSize = new THREE.Vector3();
              const cCenter = new THREE.Vector3();
              cBox.getSize(cSize);
              cBox.getCenter(cCenter);
              const fit = computeBoundingBoxCameraFit({
                boxSize: cSize,
                boxCenter: cCenter,
                fovDeg: camera.fov,
                aspect: nextAspect,
                subjectType: 'character',
                inspectView: charViewRef.current,
              });
              charFittedDist = fit.distance;
              lookY = fit.lookAtOffset.y;
              stateRef.current.distanceMin = fit.minDistance;
              stateRef.current.distanceMax = fit.maxDistance;
            } else {
              const vFovRad = THREE.MathUtils.degToRad(camera.fov);
              const tanHalfV = Math.tan(vFovRad * 0.5);
              const tanHalfH = tanHalfV * Math.max(0.52, nextAspect);
              const distV = (1.16 * 0.5) / tanHalfV;
              const distH = (0.68 * 0.5) / tanHalfH;
              charFittedDist = Math.max(1.42, distV, distH);
              stateRef.current.distanceMin = 0.65;
              stateRef.current.distanceMax = Math.max(2.6, charFittedDist * 1.65);
            }
            stateRef.current.defaultDistance = charFittedDist;
            stateRef.current.defaultLookAtOffset.set(0, lookY, 0);
            stateRef.current.targetDistance = charFittedDist;
            stateRef.current.distance = charFittedDist;
            stateRef.current.targetLookAtOffset.set(0, lookY, 0);
            stateRef.current.lookAtOffset.set(0, lookY, 0);
          } else {
            const basePreset =
              stage.framing.presets[cameraPresetRef.current] || stage.framing.presets.tactical;
            let fittedDist: number;
            let yShift = showroom ? -stage.framing.size.y * 0.03 : 0;
            if (mobileShowcase && (curSubject === 'weapon' || curSubject === 'crate')) {
              const fit = computeBoundingBoxCameraFit({
                boxSize: stage.framing.size,
                boxCenter: stage.framing.center,
                fovDeg: camera.fov,
                aspect: nextAspect,
                subjectType: curSubject === 'crate' ? 'crate' : 'weapon',
              });
              fittedDist = fit.distance;
              yShift = fit.lookAtOffset.y;
              stateRef.current.distanceMin = fit.minDistance;
              stateRef.current.distanceMax = fit.maxDistance;
            } else {
              const subjectDistMult =
                curSubject === 'map_hologram' || curSubject === 'mode_hologram'
                  ? 1.18
                  : showroom
                  ? 1.16
                  : 1.08;
              fittedDist = basePreset.distance * subjectDistMult;
              stateRef.current.distanceMax = Math.max(2.0, fittedDist * 1.85);
            }
            stateRef.current.defaultDistance = fittedDist;
            stateRef.current.defaultLookAtOffset.set(
              basePreset.lookAtOffset.x,
              basePreset.lookAtOffset.y + yShift,
              basePreset.lookAtOffset.z
            );
            stateRef.current.targetDistance = fittedDist;
            stateRef.current.distance = fittedDist;
            stateRef.current.targetLookAtOffset.copy(stateRef.current.defaultLookAtOffset);
            stateRef.current.lookAtOffset.copy(stateRef.current.defaultLookAtOffset);
          }
        }
      });
    });
    resizeObserver.observe(container);

    return () => {
      isDisposed = true;
      unsubscribeAdaptivePreview();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored, false);
      previewReclaimListeners.delete(onRendererReleased);
      cancelAnimationFrame(rafId);
      if (resizeRafId) {
        cancelAnimationFrame(resizeRafId);
      }
      clearTimeout(timerId);
      resizeObserver.disconnect();
      stageNodesRef.current = null;
      activeWeaponStageRef.current = null;
      scene.remove(ejectBrassMesh);
      ejectBrassGeo.dispose();
      disposePreviewHierarchy(pivotGroup, false);
      disposePreviewHierarchy(stageGroup, true);
      while (pivotGroup.children.length > 0) {
        pivotGroup.remove(pivotGroup.children[0]);
      }
      while (stageGroup.children.length > 0) {
        stageGroup.remove(stageGroup.children[0]);
      }
      previewInstanceRegistry.delete(instanceId);
      const wasOwner = activePreviewOwnerId === instanceId;
      if (wasOwner) {
        activePreviewOwnerId = null;
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      if (wasOwner) {
        notifyPreviewRendererReleased();
      }
    };
  }, [compact, showroom, reloadNonce]);

  // Swap weapon/operator/hologram rig & glowing cyber pedestal stage in-place
  useEffect(() => {
    const nodes = stageNodesRef.current;
    const container = containerRef.current;
    if (!nodes || !container) return;

    const { pivotGroup, stageGroup, rimLight, camera } = nodes;
    const width = Math.max(240, container.clientWidth || 480);
    const height = Math.max(160, container.clientHeight || 280);
    const fov = compact ? 38 : 40;

    // Clear previous rig and immediately dispose any previous weapon's Ultra Legendary 3D sub-meshes
    removeUltraLegendaryAttachmentGroup(pivotGroup);
    disposePreviewHierarchy(pivotGroup, false);
    while (pivotGroup.children.length > 0) {
      pivotGroup.remove(pivotGroup.children[0]);
    }
    disposePreviewHierarchy(stageGroup, true);
    while (stageGroup.children.length > 0) {
      stageGroup.remove(stageGroup.children[0]);
    }

    const rimColor = skinAccentHex ? new THREE.Color(skinAccentHex) : new THREE.Color(0x00f0ff);
    rimLight.color.copy(rimColor);

    const rig: WeaponViewmodelRig = createWeaponModel(weaponId);
    const compatibleSkin = isSkinCompatibleWithWeapon(skinIdRef.current, weaponId)
      ? skinIdRef.current
      : 'wrap_factory_slate';
    skinIdRef.current = compatibleSkin;
    const finishTier = compatibleSkin !== 'wrap_factory_slate' ? 'special' : 'factory';
    const effectiveCharSkin = characterSkinId || 'char_vanguard_default';
    applyWeaponSkinToGroup(rig.group, compatibleSkin);
    applyOperatorStyleToFirstPersonHands(rig.group, effectiveCharSkin, weaponId, finishTier);
    calibrateWeaponRigHands(
      weaponId,
      rig.group,
      rig.baseLeftHandPos,
      effectiveCharSkin,
      finishTier
    );
    const leftHand = rig.group.getObjectByName('LEFT_HAND');
    const rightHand = rig.group.getObjectByName('RIGHT_HAND');
    const barrelGroup = rig.group.getObjectByName('BARREL_ASSEMBLY');
    rig.muzzleFlash.visible = false;

    const framing = computeWeaponFraming(rig, width / height, fov);
    presetsRef.current = framing.presets;

    setDimensionsMm({
      l: Math.round(framing.size.z * 1000),
      h: Math.round(framing.size.y * 1000),
      w: Math.round(framing.size.x * 1000),
    });

    rig.group.position.set(-framing.center.x, -framing.center.y, -framing.center.z);
    let fitLength = Math.max(framing.size.x, framing.size.z, framing.size.y * 0.8, 0.3);
    let baseFitDist = Math.max(0.56, framing.presets.tactical.distance * 1.22);
    if (leftHand) leftHand.visible = stateRef.current.showHands;
    if (rightHand) rightHand.visible = stateRef.current.showHands;

    const stageFloorY =
      previewSubject === 'character' ? -0.46 : -framing.size.y * 0.58 - 0.08;

    // Build custom 3D subject if previewSubject !== 'weapon'
    let builtCharRig: CharacterModelRig | undefined;
    let builtCharAnim: ActorAnimRuntime | undefined;
    if (previewSubject === 'character') {
      const teamForPreview =
        characterSkinId === 'char_kuro_oni_omega' ||
        characterSkinId === 'char_cyber_ronin_99' ||
        characterSkinId === 'char_crimson_apex'
          ? 'omega'
          : 'alpha';
      const charRig = createCharacterModel(teamForPreview, 'strafer', characterSkinId);
      applyCharacterSkinToRig(charRig, characterSkinId, teamForPreview);
      setCharacterHelmetVisorState(charRig, {
        helmetVisible: helmetVisibleRef.current,
        visorVisible: visorVisibleRef.current,
      });
      updateCharacterWeaponProp(charRig, weaponId);
      if (charRig.tpWeaponGroup) {
        const effectivePreviewWeaponSkin =
          holdWeaponByDefault ||
          (skinIdRef.current && skinIdRef.current !== 'wrap_factory_slate')
            ? skinIdRef.current
            : characterSkinId === 'char_kuro_oni_omega'
              ? 'wrap_bloodmoon_ronin'
              : skinIdRef.current;
        applyWeaponSkinToGroup(charRig.tpWeaponGroup, effectivePreviewWeaponSkin);
      }
      applyWeaponEnvironment(charRig.root);
      charRig.root.scale.setScalar(0.50);
      charRig.root.position.set(0, stageFloorY + 0.015, 0);
      charRig.root.rotation.y = 1.48 + Math.PI - 0.24;
      pivotGroup.add(charRig.root);
      rig.group.visible = false;
      pivotGroup.add(rig.group);
      fitLength = 0.96;
      baseFitDist =
        characterSkinId === 'char_cyber_ronin_99' || characterSkinId === 'char_kuro_oni_omega'
          ? 1.64
          : 1.56;
      builtCharRig = charRig;
      builtCharAnim = createInitialActorAnimRuntime();
      // Warm up initial pose so frame 1 immediately reflects unarmed relaxed or slide stance
      const initUnarmed = !holdWeaponByDefault && !stateRef.current.showHands && stateRef.current.animMode !== 'slide';
      charRig.gunProp.visible = !initUnarmed;
      for (let w = 0; w < 12; w++) {
        CharacterAnimator.updateActorAnimation(charRig, builtCharAnim, {
          dt: 0.08,
          alive: true,
          koTimer: 0,
          stance: stateRef.current.animMode === 'slide' ? StanceState.SLIDING : StanceState.STANDING,
          worldY: 0,
          horizSpeed: stateRef.current.animMode === 'slide' ? 9.2 : 0,
          moveForward: 1,
          isGrounded: true,
          weaponId,
          lobbyShowcasePose: true,
          isUnarmed: initUnarmed,
        });
      }
    } else if (previewSubject === 'map_hologram') {
      const holoGroup = new THREE.Group();
      holoGroup.position.set(0, stageFloorY + 0.025, 0);
      const holoMat = new THREE.MeshBasicMaterial({
        color: hologramId === 'dustline_outpost' ? 0xf59e0b : 0x00f0ff,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      });
      const solidMat = new THREE.MeshStandardMaterial({
        color: 0x0b192c,
        emissive: hologramId === 'neo_cyberia_1999' ? 0xff2a85 : 0x00f0ff,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.68,
      });
      const towerSpecs = [
        { x: -0.14, z: -0.08, w: 0.07, h: 0.28, d: 0.07 },
        { x: -0.04, z: -0.1, w: 0.08, h: 0.36, d: 0.08 },
        { x: 0.06, z: -0.06, w: 0.07, h: 0.32, d: 0.07 },
        { x: 0.15, z: 0.04, w: 0.06, h: 0.24, d: 0.06 },
        { x: -0.1, z: 0.09, w: 0.09, h: 0.18, d: 0.07 },
        { x: 0.02, z: 0.1, w: 0.08, h: 0.22, d: 0.06 },
      ];
      for (const t of towerSpecs) {
        const g = new THREE.BoxGeometry(t.w, t.h, t.d);
        const m1 = new THREE.Mesh(g, solidMat);
        m1.position.set(t.x, t.h * 0.5, t.z);
        m1.userData.__previewOwnedGeo = true;
        m1.userData.__previewOwnedMat = true;
        const m2 = new THREE.Mesh(g, holoMat);
        m2.position.set(t.x, t.h * 0.5, t.z);
        m2.scale.setScalar(1.02);
        holoGroup.add(m1, m2);
      }
      const hwyGeo = new THREE.TorusGeometry(0.24, 0.008, 8, 48);
      hwyGeo.rotateX(Math.PI / 2);
      const hwyMat = new THREE.MeshBasicMaterial({ color: 0xff2a85, transparent: true, opacity: 0.85 });
      const hwyMesh = new THREE.Mesh(hwyGeo, hwyMat);
      hwyMesh.position.y = 0.07;
      hwyMesh.userData.__previewOwnedGeo = true;
      hwyMesh.userData.__previewOwnedMat = true;
      holoGroup.add(hwyMesh);
      holoGroup.rotation.y = -1.1;
      pivotGroup.add(holoGroup);
      rig.group.visible = false;
      pivotGroup.add(rig.group);
      fitLength = 0.62;
      baseFitDist = 0.86;
    } else if (previewSubject === 'mode_hologram') {
      const modeGroup = new THREE.Group();
      modeGroup.position.set(0, stageFloorY + 0.04, 0);
      const ringGeo1 = new THREE.RingGeometry(0.2, 0.22, 48);
      ringGeo1.rotateX(-Math.PI / 2);
      const ringMat1 = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8,
      });
      const r1 = new THREE.Mesh(ringGeo1, ringMat1);
      r1.position.y = 0.06;
      r1.userData.__previewOwnedGeo = true;
      r1.userData.__previewOwnedMat = true;
      modeGroup.add(r1);

      const ringGeo2 = new THREE.RingGeometry(0.08, 0.095, 36);
      ringGeo2.rotateX(-Math.PI / 2);
      const ringMat2 = new THREE.MeshBasicMaterial({
        color: 0xff2a85,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      });
      const r2 = new THREE.Mesh(ringGeo2, ringMat2);
      r2.position.y = 0.065;
      r2.userData.__previewOwnedGeo = true;
      r2.userData.__previewOwnedMat = true;
      modeGroup.add(r2);

      const beaconGeo = new THREE.CylinderGeometry(0.015, 0.06, 0.28, 24, 1, true);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 0.2;
      beacon.userData.__previewOwnedGeo = true;
      beacon.userData.__previewOwnedMat = true;
      modeGroup.add(beacon);

      const angles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
      for (const ang of angles) {
        const miniOp = createCharacterModel('alpha', 'strafer', 'char_cobalt_spectre');
        miniOp.root.scale.setScalar(0.11);
        miniOp.root.position.set(Math.cos(ang) * 0.16, 0.06, Math.sin(ang) * 0.16);
        miniOp.root.lookAt(0, 0.06, 0);
        modeGroup.add(miniOp.root);
      }
      modeGroup.rotation.y = -1.1;
      pivotGroup.add(modeGroup);
      rig.group.visible = false;
      pivotGroup.add(rig.group);
      fitLength = 0.6;
      baseFitDist = 0.84;
    } else if (previewSubject === 'crate') {
      const crateRig = buildProceduralCrateModel('five_weapon_vault');
      crateRig.root.scale.setScalar(0.24);
      crateRig.root.position.set(0, stageFloorY + 0.015, 0);
      crateRig.root.rotation.y = -0.35;
      crateRig.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.userData.__previewOwnedGeo = true;
          obj.userData.__previewOwnedMat = true;
        }
      });
      pivotGroup.add(crateRig.root);
      rig.group.visible = false;
      pivotGroup.add(rig.group);
      fitLength = 0.56;
      baseFitDist = 0.76;
    } else {
      pivotGroup.add(rig.group);
    }

    if (!showroom) {
      const gridHelper = new THREE.GridHelper(2.2, 22, 0x1e293b, 0x0f172a);
      gridHelper.position.y = stageFloorY;
      stageGroup.add(gridHelper);
    }

    // AAA Tactical Armory Display Cradle for weapons, or Holographic Plinth for Operators/Maps
    const plinthRadius = Math.max(0.18, Math.min(0.36, fitLength * 0.34));
    const operatorAccentMap: Record<string, number> = {
      char_vanguard_default: 0xf5b427,
      char_kuro_oni_omega: 0xff1e56,
      char_foundry_hazard: 0xf59e0b,
      char_cobalt_spectre: 0x22d3ee,
      char_crimson_apex: 0xdc2626,
      char_cyber_ronin_99: 0xec4899,
      char_emerald_phantom: 0x65f048,
    };
    const charAccentHex =
      previewSubject === 'character' && characterSkinId
        ? operatorAccentMap[characterSkinId]
        : undefined;
    const accentColor = new THREE.Color(charAccentHex ?? skinAccentHex ?? 0x00f0ff);

    if (previewSubject === 'weapon') {
      const wCat = (WEAPONS[weaponId] || WEAPONS.assault_rifle).category;
      const standContacts = computeWeaponStandContacts(rig.group, framing.size.z, stageFloorY, wCat);
      buildWeaponsLabEnvironment(stageGroup, {
        stageFloorY,
        weaponSizeZ: framing.size.z,
        accentColor,
        helpers: { buildChamferedBoxGeometry },
        standContacts,
      });
      const initStanchions = stageGroup.getObjectByName('WEAPON_STAND_STANCHIONS');
      if (initStanchions) initStanchions.visible = !stateRef.current.showHands;
    } else {
      buildTacticalHangarEnvironment(stageGroup, {
        stageFloorY,
        plinthRadius,
        accentColor,
        characterSkinId,
        lobbyShowcase,
        helpers: { buildChamferedBoxGeometry },
      });
    }

    // Soft radial glowing spark/ember particles above pedestal (no square blocks)
    const particleCount = 36;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = Math.random() * plinthRadius * 1.12;
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = stageFloorY + 0.02 + Math.random() * 0.44;
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    const partGeo = new THREE.BufferGeometry();
    partGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const partMat = new THREE.PointsMaterial({
      color: new THREE.Color(skinAccentHex || 0x00f0ff),
      size: 0.018,
      map: getRadialSparkParticleTexture(),
      transparent: true,
      opacity: 0.85,
      alphaTest: 0.01,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const partPoints = new THREE.Points(partGeo, partMat);
    partPoints.userData.__previewOwnedGeo = true;
    partPoints.userData.__previewOwnedMat = true;
    stageGroup.add(partPoints);

    const activePresetObj =
      framing.presets[cameraPresetRef.current] || framing.presets.tactical;

    if (previewSubject === 'character') {
      const aspect = width / height;
      let charFittedDist: number;
      let lookY = -0.015;
      let minDist = 0.24;
      let maxDist = 2.6;

      if (mobileShowcase && builtCharRig) {
        builtCharRig.root.updateMatrixWorld(true);
        const cBox = new THREE.Box3().setFromObject(builtCharRig.root);
        const cSize = new THREE.Vector3();
        const cCenter = new THREE.Vector3();
        cBox.getSize(cSize);
        cBox.getCenter(cCenter);
        const fit = computeBoundingBoxCameraFit({
          boxSize: cSize,
          boxCenter: cCenter,
          fovDeg: fov,
          aspect,
          subjectType: 'character',
          inspectView: 'orbit',
        });
        charFittedDist = fit.distance;
        lookY = fit.lookAtOffset.y;
        minDist = fit.minDistance;
        maxDist = fit.maxDistance;
      } else {
        const vFovRad = THREE.MathUtils.degToRad(fov);
        const tanHalfV = Math.tan(vFovRad * 0.5);
        const tanHalfH = tanHalfV * Math.max(0.52, aspect);
        const distV = (1.16 * 0.5) / tanHalfV;
        const distH = (0.68 * 0.5) / tanHalfH;
        charFittedDist = Math.max(1.42, distV, distH);
        maxDist = Math.max(2.6, charFittedDist * 1.65);
      }

      stateRef.current.yaw = 1.48;
      stateRef.current.pitch = 0.055;
      stateRef.current.distance = charFittedDist;
      stateRef.current.defaultDistance = charFittedDist;
      stateRef.current.defaultLookAtOffset.set(0, lookY, 0);
      stateRef.current.targetYaw = 1.48;
      stateRef.current.targetPitch = 0.055;
      stateRef.current.targetDistance = charFittedDist;
      stateRef.current.lookAtOffset.set(0, lookY, 0);
      stateRef.current.targetLookAtOffset.set(0, lookY, 0);
      stateRef.current.directAdsMode = false;
      stateRef.current.distanceMin = minDist;
      stateRef.current.distanceMax = maxDist;
      if (charViewRef.current && charViewRef.current !== 'orbit') {
        applyCharacterInspectView(charViewRef.current, true);
      }
    } else {
      let fittedDist: number;
      let showroomYShift = showroom ? -framing.size.y * 0.03 : 0;
      let minDist = Math.max(0.18, framing.presets.optic.distance * 0.68);
      let maxDist = 2.0;

      if (mobileShowcase && (previewSubject === 'weapon' || previewSubject === 'crate')) {
        const fit = computeBoundingBoxCameraFit({
          boxSize: framing.size,
          boxCenter: framing.center,
          fovDeg: fov,
          aspect: width / height,
          subjectType: previewSubject === 'crate' ? 'crate' : 'weapon',
        });
        fittedDist = fit.distance;
        showroomYShift = fit.lookAtOffset.y;
        minDist = fit.minDistance;
        maxDist = fit.maxDistance;
      } else {
        const subjectDistMult =
          previewSubject === 'map_hologram' || previewSubject === 'mode_hologram'
            ? 1.18
            : showroom
            ? 1.16
            : 1.08;
        fittedDist = activePresetObj.distance * subjectDistMult;
        maxDist = Math.max(2.0, fittedDist * 1.85);
      }

      stateRef.current.yaw = activePresetObj.yaw;
      stateRef.current.pitch =
        previewSubject === 'map_hologram' || previewSubject === 'mode_hologram'
          ? 0.24
          : activePresetObj.pitch;
      stateRef.current.distance = fittedDist;
      stateRef.current.defaultDistance = fittedDist;
      stateRef.current.defaultLookAtOffset.set(
        activePresetObj.lookAtOffset.x,
        activePresetObj.lookAtOffset.y + showroomYShift,
        activePresetObj.lookAtOffset.z
      );
      stateRef.current.targetYaw = activePresetObj.yaw;
      stateRef.current.targetPitch = stateRef.current.pitch;
      stateRef.current.targetDistance = fittedDist;
      stateRef.current.lookAtOffset.copy(stateRef.current.defaultLookAtOffset);
      stateRef.current.targetLookAtOffset.copy(stateRef.current.defaultLookAtOffset);
      stateRef.current.directAdsMode = activePresetObj.directAdsMode;
      stateRef.current.distanceMin = minDist;
      stateRef.current.distanceMax = maxDist;
    }

    const baseRestPos = rig.group.position.clone();
    const baseMagPos = rig.magazineMesh ? rig.magazineMesh.position.clone() : new THREE.Vector3();
    const baseMagRot = rig.magazineMesh ? rig.magazineMesh.rotation.clone() : new THREE.Euler();
    const baseBoltPos = rig.boltOrPumpMesh
      ? rig.boltOrPumpMesh.position.clone()
      : new THREE.Vector3();
    const baseBoltRot = rig.boltOrPumpMesh
      ? rig.boltOrPumpMesh.rotation.clone()
      : new THREE.Euler();
    const baseBarrelPos = barrelGroup ? barrelGroup.position.clone() : new THREE.Vector3();

    const adsAnchorObj =
      rig.group.getObjectByName('ADS_ANCHOR') || rig.group.getObjectByName('SIGHT_PICTURE');
    const actionFamily = classifyWeaponActionFamily(weaponId);
    const wDef = WEAPONS[weaponId] || WEAPONS.assault_rifle;

    camera.fov = fov;
    camera.updateProjectionMatrix();

    activeWeaponStageRef.current = {
      weaponId,
      rig,
      framing,
      leftHand,
      rightHand,
      barrelGroup,
      adsAnchorObj,
      actionFamily,
      wDef,
      baseRestPos,
      baseMagPos,
      baseMagRot,
      baseBoltPos,
      baseBoltRot,
      baseBarrelPos,
      fitLength,
      baseFitDist,
      charRig: builtCharRig,
      charAnimRuntime: builtCharAnim,
    };
    if (controlledGripInspectAngleRef.current && previewSubject === 'weapon') {
      applyGripInspectAngle(controlledGripInspectAngleRef.current, true);
    }
    if (!pausedRef.current) {
      nodes.claimRendererAndRender();
    }
  }, [weaponId, compact, showroom, previewSubject, characterSkinId, hologramId, lobbyShowcase, reloadNonce]);

  // Update weapon skin & studio rim/under-bounce lighting in-place whenever skinId, weaponId, or skinAccentHex changes
  useEffect(() => {
    const effSkin = isSkinCompatibleWithWeapon(skinId, weaponId)
      ? skinId || 'wrap_factory_slate'
      : 'wrap_factory_slate';
    skinIdRef.current = effSkin;
    const stage = activeWeaponStageRef.current;
    const nodes = stageNodesRef.current;
    if (stage) {
      if (previewSubject === 'weapon') {
        const effFinishTier = effSkin !== 'wrap_factory_slate' ? 'special' : 'factory';
        const effChar = characterSkinId || 'char_vanguard_default';
        applyWeaponSkinToGroup(stage.rig.group, effSkin);
        applyOperatorStyleToFirstPersonHands(stage.rig.group, effChar, weaponId, effFinishTier);
        calibrateWeaponRigHands(
          weaponId,
          stage.rig.group,
          stage.rig.baseLeftHandPos,
          effChar,
          effFinishTier
        );
      } else if (previewSubject === 'character' && stage.charRig?.tpWeaponGroup) {
        const charEffSkin =
          holdWeaponByDefault || (effSkin && effSkin !== 'wrap_factory_slate')
            ? effSkin
            : characterSkinId === 'char_kuro_oni_omega'
              ? 'wrap_bloodmoon_ronin'
              : effSkin;
        applyWeaponSkinToGroup(stage.charRig.tpWeaponGroup, charEffSkin);
      }
    }
    if (nodes) {
      const palette = getWeaponSkinPalette(effSkin);
      const isUltra = Boolean(palette.ultraLegendary);
      const rimColor = skinAccentHex
        ? new THREE.Color(skinAccentHex)
        : new THREE.Color(isUltra ? palette.accentHex : 0x7dd3fc);
      nodes.rimLight.color.copy(rimColor);
      nodes.rimLight.intensity = isUltra ? 2.55 : 2.15;
      nodes.underBounce.color.setHex(isUltra ? palette.emissiveHex : 0x38bdf8);
      nodes.underBounce.intensity = isUltra ? 1.15 : 0.58;
      if (!pausedRef.current) {
        nodes.claimRendererAndRender();
      }
    }
  }, [skinId, weaponId, skinAccentHex, previewSubject, characterSkinId]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const now = performance.now();
    if (activePointersRef.current.size === 0 && now - lastTapTimeRef.current < 280) {
      resetInspectionView();
      lastTapTimeRef.current = 0;
    } else if (activePointersRef.current.size === 0) {
      lastTapTimeRef.current = now;
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stateRef.current.dragging = true;
    stateRef.current.directAdsMode = false;
    stateRef.current.lastMouseX = e.clientX;
    stateRef.current.lastMouseY = e.clientY;

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      lastPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    } else {
      lastPinchDistRef.current = null;
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId) && !stateRef.current.dragging) return;

    const prevPt = activePointersRef.current.get(e.pointerId) || {
      x: stateRef.current.lastMouseX,
      y: stateRef.current.lastMouseY,
    };
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger pinch-to-zoom & two-finger midpoint pan on touch devices
    if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDistRef.current !== null && Math.abs(dist - lastPinchDistRef.current) > 0.5) {
        const pinchDelta = lastPinchDistRef.current - dist;
        adjustZoom(pinchDelta * 0.0042);
      }
      lastPinchDistRef.current = dist;

      const dx = (e.clientX - prevPt.x) * 0.5;
      const dy = (e.clientY - prevPt.y) * 0.5;
      stateRef.current.targetLookAtOffset.y = THREE.MathUtils.clamp(
        stateRef.current.targetLookAtOffset.y + dy * 0.0014,
        -0.32,
        0.36
      );
      stateRef.current.targetLookAtOffset.z = THREE.MathUtils.clamp(
        stateRef.current.targetLookAtOffset.z + dx * 0.0014,
        -0.32,
        0.32
      );
      return;
    }

    const dx = e.clientX - stateRef.current.lastMouseX;
    const dy = e.clientY - stateRef.current.lastMouseY;
    stateRef.current.lastMouseX = e.clientX;
    stateRef.current.lastMouseY = e.clientY;

    // Right-click or Shift+drag pans the inspection target
    if (e.buttons === 2 || e.shiftKey) {
      stateRef.current.targetLookAtOffset.y = THREE.MathUtils.clamp(
        stateRef.current.targetLookAtOffset.y + dy * 0.0015,
        -0.32,
        0.36
      );
      stateRef.current.targetLookAtOffset.z = THREE.MathUtils.clamp(
        stateRef.current.targetLookAtOffset.z + dx * 0.0015,
        -0.32,
        0.32
      );
      return;
    }

    if (Math.abs(dx) > 1.5 && stateRef.current.animMode === 'turntable') {
      stateRef.current.animMode = 'idle';
      setAnimMode('idle');
    }
    stateRef.current.targetYaw -= dx * 0.0085;
    stateRef.current.targetPitch = Math.max(
      -0.75,
      Math.min(0.85, stateRef.current.targetPitch + dy * 0.007)
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      lastPinchDistRef.current = null;
    }
    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      stateRef.current.lastMouseX = remaining.x;
      stateRef.current.lastMouseY = remaining.y;
    } else if (activePointersRef.current.size === 0) {
      stateRef.current.dragging = false;
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.stopPropagation();
    adjustZoom(e.deltaY * 0.0006);
  };

  const opticCfg = getWeaponOpticConfig(weaponId);
  const actionFamily = classifyWeaponActionFamily(weaponId);

  return (
    <div
      className={`relative flex flex-col overflow-hidden select-none ${
        showroom
          ? 'w-full h-full min-h-0 flex-1 bg-[#080b16] border-0 rounded-none'
          : 'w-full rounded-xl border border-slate-800/90 bg-slate-950/95'
      } ${className}`}
      data-testid={`weapon-preview-3d-${weaponId}`}
    >
      {/* Top Overlay: Mobile Floating Inspection Toolbar vs Desktop Standard/Showroom Mode */}
      {hideControls ? null : isMobileView ? (
        <div
          className="pointer-events-auto absolute top-1.5 right-1.5 z-20 flex flex-col items-end gap-1"
          data-testid="mobile-3d-inspection-toolbar"
        >
          {mobileToolbarCollapsed ? (
            <button
              type="button"
              data-testid="mobile-3d-toolbar-expand-btn"
              onClick={() => setMobileToolbarCollapsed(false)}
              title="Expand 3D Controls"
              className="h-7 px-2 rounded-[3px] bg-[#090B14]/90 border border-[#16DDF0]/50 text-[#16DDF0] font-mono font-bold text-[9px] uppercase tracking-wider flex items-center gap-1 shadow-lg cursor-pointer"
            >
              <span>3D TOOLS</span>
              <span>▾</span>
            </button>
          ) : (
            <div className="flex items-center gap-0.5 rounded-[3px] bg-[#090B14]/95 border border-white/15 p-0.5 shadow-xl">
              <button
                type="button"
                data-testid="showroom-zoom-in-btn"
                onClick={() => adjustZoom(-0.14)}
                aria-label="Zoom in 3D preview"
                title="Zoom In"
                className="w-6 h-6 rounded-[2px] flex items-center justify-center bg-[#181F2E] hover:bg-white/15 text-[#F1F4F8] active:text-[#FFD21F] border border-white/10 cursor-pointer"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="showroom-zoom-out-btn"
                onClick={() => adjustZoom(0.14)}
                aria-label="Zoom out 3D preview"
                title="Zoom Out"
                className="w-6 h-6 rounded-[2px] flex items-center justify-center bg-[#181F2E] hover:bg-white/15 text-[#F1F4F8] active:text-[#FFD21F] border border-white/10 cursor-pointer"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="showroom-reset-cam-btn"
                onClick={resetInspectionView}
                aria-label="Reset 3D camera"
                title="Reset View"
                className="w-6 h-6 rounded-[2px] flex items-center justify-center bg-[#181F2E] hover:bg-white/15 text-[#F1F4F8] active:text-[#FFD21F] border border-white/10 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="showroom-turntable-btn"
                onClick={() => setAnimMode((m) => (m === 'turntable' ? 'idle' : 'turntable'))}
                title="Toggle Orbit"
                className={`px-1.5 h-6 rounded-[2px] text-[8px] font-mono font-bold uppercase tracking-wider border cursor-pointer ${
                  animMode === 'turntable'
                    ? 'bg-[#16DDF0]/25 text-[#16DDF0] border-[#16DDF0]/60'
                    : 'bg-[#181F2E] text-[#AAB6C8] border-white/10'
                }`}
              >
                Orbit
              </button>
              {(previewSubject === 'weapon' || previewSubject === 'character') && (
                <button
                  type="button"
                  data-testid="showroom-hands-btn"
                  onClick={() => setShowHands((v) => !v)}
                  title="Toggle Hands / Weapon"
                  className={`px-1.5 h-6 rounded-[2px] text-[8px] font-mono font-bold uppercase tracking-wider border cursor-pointer ${
                    showHands
                      ? 'bg-[#FFD21F]/25 text-[#FFD21F] border-[#FFD21F]/60'
                      : 'bg-[#181F2E] text-[#AAB6C8] border-white/10'
                  }`}
                >
                  Hands
                </button>
              )}
              <button
                type="button"
                data-testid="showroom-inspect-toggle-btn"
                onClick={() => {
                  setShowStudioTools((v) => !v);
                  if (previewSubject === 'weapon') {
                    setMobileDetailsCallouts((v) => !v);
                  }
                }}
                aria-label="Toggle 3D Details and Angles"
                title="Details & Angles"
                className={`px-1.5 h-6 rounded-[2px] text-[8px] font-mono font-bold uppercase tracking-wider border cursor-pointer ${
                  showStudioTools || mobileDetailsCallouts
                    ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                    : 'bg-[#181F2E] text-[#F1F4F8] border-white/10'
                }`}
              >
                Details
              </button>
              <button
                type="button"
                data-testid="mobile-3d-toolbar-collapse-btn"
                onClick={() => {
                  setShowStudioTools(false);
                  setMobileToolbarCollapsed(true);
                }}
                title="Collapse Toolbar"
                className="w-5 h-6 rounded-[2px] flex items-center justify-center bg-[#111725] text-[#AAB6C8] hover:text-white border border-white/10 text-[9px] font-mono cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {showStudioTools && !mobileToolbarCollapsed && (
            <div className="p-1.5 rounded-[3px] bg-[#090B14]/95 border border-[#16DDF0]/40 shadow-2xl space-y-1 max-w-[235px]">
              <div className="flex flex-wrap items-center gap-1">
                {(Object.keys(PRESET_LABELS) as CameraPresetId[]).map((presetKey) => (
                  <button
                    key={presetKey}
                    type="button"
                    data-testid={`showroom-cam-${presetKey}`}
                    onClick={() => applyCameraPreset(presetKey)}
                    className={`px-1.5 py-0.5 rounded-[2px] text-[8px] font-mono font-bold uppercase cursor-pointer ${
                      cameraPreset === presetKey
                        ? 'bg-[#FFD21F] text-[#090B14]'
                        : 'bg-[#181F2E] text-[#AAB6C8]'
                    }`}
                  >
                    {PRESET_LABELS[presetKey]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/10">
                {(
                  [
                    { id: 'turntable', label: 'Orbit' },
                    { id: 'idle', label: 'Idle' },
                    { id: 'fire', label: 'Fire' },
                    { id: 'reload', label: 'Reload' },
                    { id: 'ads', label: 'ADS' },
                    { id: 'inspect', label: 'Inspect' },
                  ] as Array<{ id: PreviewAnimMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAnimMode(m.id)}
                    className={`px-1.5 py-0.5 rounded-[2px] text-[8px] font-mono font-bold uppercase cursor-pointer ${
                      animMode === m.id
                        ? 'bg-[#16DDF0] text-[#090B14]'
                        : 'bg-[#181F2E] text-[#AAB6C8]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="text-[8px] font-mono text-[#AAB6C8] pt-0.5 border-t border-white/10 flex items-center justify-between">
                <span>OPTIC: {opticCfg.kind.replace('_', ' ').toUpperCase()}</span>
                <span>{dimensionsMm.l}×{dimensionsMm.h}MM</span>
              </div>
            </div>
          )}
        </div>
      ) : !showroom ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-1.5 bg-gradient-to-b from-slate-950/90 via-slate-950/45 to-transparent px-2.5 py-1.5 sm:px-3 sm:py-2">
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <span className="hidden sm:inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/75 px-2 py-0.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase shrink-0">
              3D HARDWARE RIG
            </span>
            <span className="rounded border border-slate-700/80 bg-slate-900/85 px-2 py-0.5 font-mono text-[10px] text-cyan-200 uppercase truncate">
              OPTIC: {opticCfg.kind.replace('_', ' ')} ({opticCfg.zoomFov}°)
            </span>
            {!compact && (
              <span className="hidden rounded border border-slate-800 bg-slate-900/80 px-2 py-0.5 font-mono text-[10px] text-slate-400 uppercase md:inline-block shrink-0">
                {dimensionsMm.l}×{dimensionsMm.h}×{dimensionsMm.w}MM · {actionFamily.replace('_', ' ')}
              </span>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowHands((v) => !v)}
              className={`min-h-[30px] rounded border px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase transition-colors cursor-pointer ${
                showHands
                  ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700/80 bg-slate-900/85 text-slate-300 hover:text-white'
              }`}
              title="Toggle First-Person Operator Hands"
            >
              Hands: {showHands ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(-0.12)}
              aria-label="Zoom in 3D weapon preview"
              className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded border border-slate-700/80 bg-slate-900/85 p-1 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(0.12)}
              aria-label="Zoom out 3D weapon preview"
              className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded border border-slate-700/80 bg-slate-900/85 p-1 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={resetInspectionView}
              aria-label="Reset 3D weapon camera"
              className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded border border-slate-700/80 bg-slate-900/85 p-1 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* Showroom Compact Inspection Control Bar + Optional Studio Drawer */
        <>
          <div className="pointer-events-auto absolute top-1.5 sm:top-2 lg:top-3.5 right-1.5 sm:right-2.5 lg:right-5 z-20 flex flex-col items-end gap-1">
            <div className="flex items-center gap-0.5 sm:gap-1 rounded-md sm:rounded-lg bg-[#090d18]/94 border border-white/15 p-0.5 sm:p-1 shadow-xl">
              <button
                type="button"
                data-testid="showroom-zoom-in-btn"
                onClick={() => adjustZoom(-0.14)}
                aria-label="Zoom in 3D preview"
                title="Zoom In (+)"
                className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 rounded flex items-center justify-center bg-white/5 hover:bg-white/15 text-slate-200 hover:text-cyan-300 border border-white/10 transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </button>
              <button
                type="button"
                data-testid="showroom-zoom-out-btn"
                onClick={() => adjustZoom(0.14)}
                aria-label="Zoom out 3D preview"
                title="Zoom Out (-)"
                className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 rounded flex items-center justify-center bg-white/5 hover:bg-white/15 text-slate-200 hover:text-cyan-300 border border-white/10 transition-colors cursor-pointer"
              >
                <ZoomOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </button>
              <button
                type="button"
                data-testid="showroom-reset-cam-btn"
                onClick={resetInspectionView}
                aria-label="Reset 3D camera"
                title="Reset View"
                className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 rounded flex items-center justify-center bg-white/5 hover:bg-white/15 text-slate-200 hover:text-cyan-300 border border-white/10 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </button>
              <button
                type="button"
                data-testid="showroom-turntable-btn"
                onClick={() => setAnimMode((m) => (m === 'turntable' ? 'idle' : 'turntable'))}
                title="Toggle Auto-Orbit"
                className={`px-1.5 sm:px-2 h-6 sm:h-7 lg:h-8 rounded text-[8px] sm:text-[9px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                  animMode === 'turntable'
                    ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                }`}
              >
                Orbit
              </button>
              {(previewSubject === 'weapon' || previewSubject === 'character') && (
                <button
                  type="button"
                  data-testid="showroom-hands-btn"
                  onClick={() => setShowHands((v) => !v)}
                  title={
                    previewSubject === 'character'
                      ? 'Toggle Equipped 3D Rifle in Operator Hands'
                      : 'Toggle Operator Grip Hands'
                  }
                  className={`px-1.5 sm:px-2 h-6 sm:h-7 lg:h-8 rounded text-[8px] sm:text-[9px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                    showHands
                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                  }`}
                >
                  {previewSubject === 'character' ? 'Rifle' : 'Hands'}
                </button>
              )}
              <button
                type="button"
                data-testid="showroom-inspect-toggle-btn"
                onClick={() => setShowStudioTools((v) => !v)}
                aria-label="Toggle 3D Weapon Studio Inspector Controls"
                title="More Camera Angles & Firing Simulation"
                className={`w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 rounded flex items-center justify-center border transition-colors cursor-pointer ${
                  showStudioTools
                    ? 'bg-[#facc15] text-slate-950 border-[#fde047] font-bold shadow-lg'
                    : 'bg-white/5 hover:bg-white/15 text-white border-white/10'
                }`}
              >
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 5h11M4 9h7M4 13h5" strokeLinecap="round" />
                  <circle cx="15.5" cy="14.5" r="4" />
                  <path d="M18.5 17.5L21 20" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>

          {showStudioTools && (
            <div className="pointer-events-auto absolute bottom-2 left-2 right-2 z-20 p-1.5 sm:p-2 rounded-lg bg-[#090d18]/90 backdrop-blur-md border border-white/20 shadow-2xl space-y-1">
              <div className="flex flex-wrap items-center gap-1">
                {(Object.keys(PRESET_LABELS) as CameraPresetId[]).map((presetKey) => (
                  <button
                    key={presetKey}
                    type="button"
                    data-testid={`showroom-cam-${presetKey}`}
                    onClick={() => applyCameraPreset(presetKey)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase cursor-pointer ${
                      cameraPreset === presetKey
                        ? 'bg-[#facc15] text-black'
                        : 'bg-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {PRESET_LABELS[presetKey]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/10">
                {(
                  (previewSubject === 'character'
                    ? [
                        { id: 'idle', label: 'Idle' },
                        { id: 'walk', label: 'Walk' },
                        { id: 'run', label: 'Run' },
                        { id: 'sprint', label: 'Sprint' },
                        { id: 'crouch', label: 'Crouch' },
                        { id: 'jump', label: 'Jump' },
                        { id: 'ads', label: 'ADS' },
                        { id: 'fire', label: 'Fire' },
                        { id: 'reload', label: 'Reload' },
                        { id: 'inspect', label: 'Inspect' },
                        { id: 'test_seq', label: 'Test Seq' },
                        { id: 'turntable', label: 'Orbit' },
                      ]
                    : [
                        { id: 'turntable', label: 'Orbit' },
                        { id: 'idle', label: 'Idle' },
                        { id: 'fire', label: 'Fire' },
                        { id: 'reload', label: 'Reload' },
                        { id: 'ads', label: 'ADS' },
                        { id: 'inspect', label: 'Inspect' },
                      ]) as Array<{ id: PreviewAnimMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`showroom-anim-${m.id}`}
                    onClick={() => setAnimMode(m.id)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase cursor-pointer ${
                      animMode === m.id
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowHands((v) => !v)}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase cursor-pointer ${
                    showHands ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  Hands {showHands ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Compact Character 3D Inspection Dock (Marketplace, Locker, Armory Operator Views) */}
      {previewSubject === 'character' && !hideControls && !lobbyShowcase && !showStudioTools && (
        <div
          data-testid="char-inspect-dock"
          className="pointer-events-auto absolute bottom-2 left-2 right-2 z-20 flex flex-wrap items-center justify-between gap-1 rounded-md bg-[#090d18]/88 border border-white/15 px-2 py-1 shadow-xl backdrop-blur-sm"
        >
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'orbit', label: 'Orbit' },
                { id: 'front', label: 'Front' },
                { id: 'side', label: 'Side' },
                { id: 'back', label: 'Back' },
                { id: 'face', label: 'Face' },
                { id: 'hand', label: 'Hands' },
              ] as Array<{ id: CharacterInspectView; label: string }>
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                data-testid={`char-view-${v.id}`}
                onClick={() => applyCharacterInspectView(v.id)}
                className={`px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                  charView === v.id
                    ? 'bg-cyan-400 text-[#090B14] border-cyan-300'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {isRemasteredChar && (
              <>
                <button
                  type="button"
                  data-testid="char-toggle-helmet"
                  onClick={() => setHelmetVisible((v) => !v)}
                  className={`px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                    helmetVisible
                      ? 'bg-slate-800/90 text-amber-300 border-amber-500/50'
                      : 'bg-amber-400 text-[#090B14] border-amber-300'
                  }`}
                >
                  Helmet {helmetVisible ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  data-testid="char-toggle-visor"
                  disabled={!helmetVisible}
                  onClick={() => setVisorVisible((v) => !v)}
                  className={`px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-bold uppercase tracking-wider border cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    visorVisible
                      ? 'bg-slate-800/90 text-cyan-300 border-cyan-500/50'
                      : 'bg-emerald-400 text-[#090B14] border-emerald-300'
                  }`}
                >
                  Visor {visorVisible ? 'ON' : 'OFF'}
                </button>
              </>
            )}
            {(
              [
                { id: 'idle', label: 'Idle' },
                { id: 'walk', label: 'Walk' },
                { id: 'sprint', label: 'Sprint' },
                { id: 'slide', label: 'Slide' },
              ] as Array<{ id: PreviewAnimMode; label: string }>
            ).map((a) => (
              <button
                key={a.id}
                type="button"
                data-testid={`char-anim-${a.id}`}
                onClick={() => setAnimMode(a.id)}
                className={`px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-bold uppercase tracking-wider border cursor-pointer transition-colors ${
                  animMode === a.id
                    ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:text-white'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Interactive 3D WebGL Viewport */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={handleWheel}
        style={{ touchAction: 'none' }}
        className={`relative min-h-0 min-w-0 w-full flex-1 overflow-hidden cursor-grab active:cursor-grabbing ${
          isMobileView
            ? 'h-full min-h-[108px]'
            : showroom
            ? 'h-full min-h-[160px]'
            : compact
            ? 'min-h-[168px] sm:min-h-[210px]'
            : 'min-h-[180px] sm:min-h-[240px]'
        }`}
      />

      {webglUnavailable && (
        <div
          data-testid="preview-webgl-recovery"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#0a0f1c]/95 px-4 text-center"
        >
          <div className="text-[11px] font-black uppercase tracking-[0.22em] text-amber-300">
            3D Stage Renderer Paused
          </div>
          <p className="max-w-xs text-xs text-slate-300">
            The WebGL graphics context was interrupted or unavailable. Click below to restore the 3D showcase.
          </p>
          <button
            type="button"
            data-testid="preview-webgl-reload-btn"
            onClick={() => {
              resetSharedPreviewRenderer();
              setWebglUnavailable(false);
              setReloadNonce((n) => n + 1);
            }}
            className="rounded-lg border border-amber-400/50 bg-amber-400/15 px-3.5 py-2 text-[11px] font-black uppercase tracking-wider text-amber-200 hover:bg-amber-400/25 cursor-pointer"
          >
            Reload 3D Stage
          </button>
        </div>
      )}

      {/* 3D-to-2D Technical Subassembly Leader-Line Callouts Overlay */}
      {(isMobileView ? mobileDetailsCallouts : showCallouts) && previewSubject === 'weapon' && (
        <div
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          data-testid="weapon-3d-callouts-overlay"
        >
          <svg
            viewBox="0 0 1000 560"
            preserveAspectRatio="none"
            className="w-full h-full opacity-90"
          >
            {/* Upper Receiver Callout */}
            <polyline
              points="465,245 415,155 320,155"
              fill="none"
              stroke="#16DDF0"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
            <circle cx="465" cy="245" r="3.5" fill="#16DDF0" />

            {/* Optic / Sight Callout */}
            <polyline
              points="515,198 565,135 675,135"
              fill="none"
              stroke="#16DDF0"
              strokeWidth="1.5"
            />
            <circle cx="515" cy="198" r="3.5" fill="#16DDF0" />

            {/* Barrel Assembly Callout */}
            <polyline
              points="705,248 755,182 855,182"
              fill="none"
              stroke="#FFD21F"
              strokeWidth="1.5"
            />
            <circle cx="705" cy="248" r="3.5" fill="#FFD21F" />

            {/* Stock Assembly Callout */}
            <polyline
              points="315,265 265,345 175,345"
              fill="none"
              stroke="#AAB6C8"
              strokeWidth="1.3"
            />
            <circle cx="315" cy="265" r="3" fill="#AAB6C8" />

            {/* Magazine Assembly Callout */}
            <polyline
              points="535,345 585,405 685,405"
              fill="none"
              stroke="#16DDF0"
              strokeWidth="1.3"
            />
            <circle cx="535" cy="345" r="3" fill="#16DDF0" />
          </svg>

          {/* Upper Receiver Label */}
          <div className="absolute left-[22%] top-[21%] -translate-x-1/2 bg-[#090B14]/80 border border-[#16DDF0]/40 px-2 py-0.5 rounded text-[9px] font-mono tracking-wider uppercase text-[#F1F4F8] shadow">
            <div className="text-[#16DDF0] font-bold">UPPER RECEIVER</div>
            <div className="text-[8px] text-[#AAB6C8]">PRIMARY CHASSIS · EXTERIOR</div>
          </div>

          {/* Optic Label */}
          <div className="absolute left-[63%] top-[18%] bg-[#090B14]/80 border border-[#16DDF0]/40 px-2 py-0.5 rounded text-[9px] font-mono tracking-wider uppercase text-[#F1F4F8] shadow">
            <div className="text-[#16DDF0] font-bold">
              {opticCfg.kind.replace('_', ' ')} OPTIC
            </div>
            <div className="text-[8px] text-[#AAB6C8]">ADS FOV {opticCfg.zoomFov}° · OPTICAL SIGHT</div>
          </div>

          {/* Barrel Label */}
          <div className="absolute left-[78%] top-[27%] bg-[#090B14]/80 border border-[#FFD21F]/45 px-2 py-0.5 rounded text-[9px] font-mono tracking-wider uppercase text-[#F1F4F8] shadow">
            <div className="text-[#FFD21F] font-bold">BARREL ASSEMBLY</div>
            <div className="text-[8px] text-[#AAB6C8]">FORWARD SHROUD · MUZZLE</div>
          </div>

          {/* Stock Label */}
          <div className="absolute left-[14%] top-[58%] bg-[#090B14]/80 border border-white/15 px-2 py-0.5 rounded text-[9px] font-mono tracking-wider uppercase text-[#F1F4F8] shadow">
            <div className="text-slate-200 font-bold">BUTTSTOCK RIG</div>
            <div className="text-[8px] text-[#AAB6C8]">SHOULDER STOCK · EXTERIOR</div>
          </div>

          {/* Magazine Label */}
          <div className="absolute left-[62%] top-[69%] bg-[#090B14]/80 border border-[#16DDF0]/40 px-2 py-0.5 rounded text-[9px] font-mono tracking-wider uppercase text-[#F1F4F8] shadow">
            <div className="text-[#16DDF0] font-bold">FEED ASSEMBLY</div>
            <div className="text-[8px] text-[#AAB6C8]">
              {WEAPONS[weaponId]?.magazineSize ?? 30} RD CAPACITY
            </div>
          </div>
        </div>
      )}

      {/* Bottom Studio Control Bar (Desktop non-showroom only; mobile uses the floating toolbar) */}
      {!hideControls && !showroom && !isMobileView && (
        <div className="z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 border-t border-slate-800/90 bg-slate-950/95 px-2.5 py-1.5 sm:px-3 sm:py-2">
          {/* Camera Angle Presets */}
          <div
            className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
            style={{ touchAction: 'pan-x' }}
          >
            <span className="mr-0.5 text-[9px] font-bold tracking-wider text-slate-500 uppercase shrink-0">
              CAM:
            </span>
            {(Object.keys(PRESET_LABELS) as CameraPresetId[]).map((presetKey) => (
              <button
                key={presetKey}
                type="button"
                onClick={() => applyCameraPreset(presetKey)}
                className={`min-h-[26px] shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase transition-all cursor-pointer ${
                  cameraPreset === presetKey
                    ? 'border border-cyan-400/70 bg-cyan-500/20 text-cyan-200 shadow-sm'
                    : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {PRESET_LABELS[presetKey]}
              </button>
            ))}
          </div>

          {/* Isolated Preview Animation Triggers */}
          {!compact && (
            <div
              className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
              style={{ touchAction: 'pan-x' }}
            >
              <span className="mr-0.5 text-[9px] font-bold tracking-wider text-slate-500 uppercase shrink-0">
                SIM:
              </span>
              {(
                [
                  { id: 'turntable', label: 'Turntable', icon: Sparkles },
                  { id: 'idle', label: 'Idle', icon: Eye },
                  { id: 'fire', label: 'Fire', icon: Flame },
                  { id: 'reload', label: 'Reload', icon: RotateCcw },
                  { id: 'ads', label: 'ADS', icon: Target },
                  { id: 'switch', label: 'Equip', icon: ArrowLeftRight },
                  { id: 'inspect', label: 'Inspect', icon: Crosshair },
                ] as Array<{ id: PreviewAnimMode; label: string; icon: React.FC<{ className?: string }> }>
              ).map((mode) => {
                const IconComp = mode.icon;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setAnimMode(mode.id)}
                    className={`min-h-[26px] shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase transition-all cursor-pointer ${
                      animMode === mode.id
                        ? 'border border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <IconComp className="h-3 w-3 shrink-0" />
                    {mode.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
