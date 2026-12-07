import { GameMode, type TeamId } from '../../shared/constants.ts';
import { type ArenaMapDefinition } from '../../shared/mapData.ts';
import { raycastWorld } from '../../shared/physics.ts';
import { type Vec3Like } from '../../shared/weapons.ts';

/**
 * PHASE H — TEAM IDENTIFICATION & FLOATING 3D WORLD NAMEPLATES
 * Unified Blue Team (`alpha`) vs Red Team (`omega`) identity palette shared across:
 *  - Floating 3D world nameplates above characters
 *  - Team HUD score bar
 *  - Scoreboard
 *  - Kill feed
 *  - Match result screen
 */

export interface TeamVisualPalette {
  id: 'alpha' | 'omega' | 'neutral';
  label: string;
  shortLabel: string;
  primaryHex: string;
  borderHex: string;
  bgRgba: string;
  healthBarHex: string;
  textClass: string;
  badgeClass: string;
}

export const TEAM_VISUAL_PALETTES: Record<'alpha' | 'omega' | 'neutral', TeamVisualPalette> = {
  alpha: {
    id: 'alpha',
    label: 'BLUE TEAM',
    shortLabel: 'BLUE',
    primaryHex: '#38bdf8',
    borderHex: '#2563eb',
    bgRgba: 'rgba(12, 36, 72, 0.84)',
    healthBarHex: '#38bdf8',
    textClass: 'text-sky-300',
    badgeClass: 'bg-blue-600/90 text-white border-sky-400/70',
  },
  omega: {
    id: 'omega',
    label: 'RED TEAM',
    shortLabel: 'RED',
    primaryHex: '#f87171',
    borderHex: '#dc2626',
    bgRgba: 'rgba(72, 16, 22, 0.84)',
    healthBarHex: '#ef4444',
    textClass: 'text-red-400',
    badgeClass: 'bg-red-600/90 text-white border-red-400/70',
  },
  neutral: {
    id: 'neutral',
    label: 'HOSTILE',
    shortLabel: 'ENEMY',
    primaryHex: '#f87171',
    borderHex: '#ef4444',
    bgRgba: 'rgba(30, 18, 22, 0.82)',
    healthBarHex: '#f97316',
    textClass: 'text-orange-300',
    badgeClass: 'bg-orange-600/90 text-white border-orange-400/60',
  },
};

export function getTeamVisualPalette(team: TeamId | string | undefined): TeamVisualPalette {
  if (team === 'alpha') return TEAM_VISUAL_PALETTES.alpha;
  if (team === 'omega') return TEAM_VISUAL_PALETTES.omega;
  return TEAM_VISUAL_PALETTES.neutral;
}

export interface NameplateActorInput {
  id: string;
  name: string;
  team: TeamId;
  position: Vec3Like;
  health: number;
  maxHealth: number;
  alive: boolean;
  isBot?: boolean;
  isCrouching?: boolean;
}

export interface ProjectedTeamNameplate {
  id: string;
  name: string;
  team: 'alpha' | 'omega' | 'neutral';
  teamLabel: string;
  isFriendly: boolean;
  healthPct: number;
  screenXNorm: number; // 0..1 viewport X
  screenYNorm: number; // 0..1 viewport Y
  distanceMeters: number;
  scale: number;
  opacity: number;
  simplified: boolean;
  primaryHex: string;
  borderHex: string;
  bgRgba: string;
  healthBarHex: string;
}

export interface NameplateCameraProjection {
  eyePos: Vec3Like;
  forward: Vec3Like;
  projectToNdc: (worldPos: Vec3Like) => { x: number; y: number; z: number } | null;
}

/**
 * Checks strict Line-of-Sight between viewer eye position and target chest/head point.
 * Returns true ONLY if no solid arena collider blocks the sightline (ZERO wallhack/x-ray!).
 */
export function hasClearLineOfSightToActor(
  eyePos: Vec3Like,
  targetPos: Vec3Like,
  map: ArenaMapDefinition,
  isCrouching = false
): boolean {
  const targetHeight = isCrouching ? 1.15 : 1.55;
  const dx = targetPos.x - eyePos.x;
  const dy = targetPos.y + targetHeight - eyePos.y;
  const dz = targetPos.z - eyePos.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.35) return true;
  const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
  const wallHit = raycastWorld(eyePos, dir, dist - 0.18, map);
  return !wallHit;
}

/**
 * Computes screen-space floating world nameplates for all living remote characters in TDM / team modes
 * (or any custom team size — never hardcoded to 4v4).
 * Enforces strict LOS occlusion for enemies so opponents behind solid walls are NEVER revealed.
 */
export function computeVisibleTeamNameplates(opts: {
  mode: GameMode;
  localPlayerId: string;
  localTeam: TeamId;
  actors: readonly NameplateActorInput[];
  camera: NameplateCameraProjection;
  map: ArenaMapDefinition;
  maxEnemyDistanceMeters?: number;
  maxFriendlyDistanceMeters?: number;
}): ProjectedTeamNameplate[] {
  const {
    mode,
    localPlayerId,
    localTeam,
    actors,
    camera,
    map,
    maxEnemyDistanceMeters = 58,
    maxFriendlyDistanceMeters = 72,
  } = opts;

  const isTeamMode = mode === GameMode.TDM || mode === GameMode.HARDPOINT;
  const out: ProjectedTeamNameplate[] = [];

  for (const actor of actors) {
    if (!actor.alive || actor.id === localPlayerId) continue;

    const isFriendly =
      isTeamMode &&
      (localTeam === 'alpha' || localTeam === 'omega') &&
      actor.team === localTeam;

    const headWorldPos: Vec3Like = {
      x: actor.position.x,
      y: actor.position.y + (actor.isCrouching ? 1.58 : 2.12),
      z: actor.position.z,
    };

    const dx = headWorldPos.x - camera.eyePos.x;
    const dy = headWorldPos.y - camera.eyePos.y;
    const dz = headWorldPos.z - camera.eyePos.z;
    const dist = Math.hypot(dx, dy, dz);

    const maxDist = isFriendly ? maxFriendlyDistanceMeters : maxEnemyDistanceMeters;
    if (dist > maxDist || dist < 0.5) continue;

    // Frustum front check (must be in front of camera)
    const dotForward = (dx * camera.forward.x + dy * camera.forward.y + dz * camera.forward.z) / dist;
    if (dotForward <= 0.12) continue;

    // STRICT ANTI-XRAY OCCLUSION: Enemies MUST have unobstructed Line-of-Sight!
    // Teammates can display a reduced-opacity friendly tag behind cover only in team modes.
    const clearLos = hasClearLineOfSightToActor(
      camera.eyePos,
      actor.position,
      map,
      Boolean(actor.isCrouching)
    );
    if (!isFriendly && !clearLos) {
      continue;
    }

    const ndc = camera.projectToNdc(headWorldPos);
    if (!ndc || ndc.z > 1 || ndc.z < -1) continue;
    const screenXNorm = (ndc.x + 1) * 0.5;
    const screenYNorm = (1 - ndc.y) * 0.5;
    if (screenXNorm < -0.05 || screenXNorm > 1.05 || screenYNorm < -0.05 || screenYNorm > 1.05) {
      continue;
    }

    const paletteKey: 'alpha' | 'omega' | 'neutral' = isTeamMode
      ? actor.team === 'alpha'
        ? 'alpha'
        : actor.team === 'omega'
          ? 'omega'
          : 'neutral'
      : 'neutral';
    const palette = TEAM_VISUAL_PALETTES[paletteKey];

    // Smooth distance scaling & long-range fade
    const scale = Math.max(0.68, Math.min(1.06, 1.14 - (dist / maxDist) * 0.45));
    const baseOpacity =
      dist <= 18
        ? 1
        : Math.max(0.32, 1 - ((dist - 18) / Math.max(1, maxDist - 18)) * 0.68);
    const opacity = isFriendly && !clearLos ? Math.min(0.55, baseOpacity) : baseOpacity;
    const simplified = dist > 38;

    const maxHp = Math.max(1, actor.maxHealth || 100);
    const healthPct = Math.max(0, Math.min(100, Math.round((Math.max(0, actor.health) / maxHp) * 100)));

    out.push({
      id: actor.id,
      name: actor.name,
      team: paletteKey,
      teamLabel: palette.shortLabel,
      isFriendly,
      healthPct,
      screenXNorm,
      screenYNorm,
      distanceMeters: Math.round(dist),
      scale,
      opacity,
      simplified,
      primaryHex: palette.primaryHex,
      borderHex: palette.borderHex,
      bgRgba: palette.bgRgba,
      healthBarHex: palette.healthBarHex,
    });
  }

  // Sort far-to-near so closer targets always layer cleanly on top
  out.sort((a, b) => b.distanceMeters - a.distanceMeters);
  return out;
}
