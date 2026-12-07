import { GameMode, type TeamId } from '../../shared/constants.ts';
import { type ArenaMapDefinition, type StaticBoxCollider } from '../../shared/mapData.ts';
import { raycastWorld } from '../../shared/physics.ts';
import { type Vec3Like } from '../../shared/weapons.ts';

export type RadarOrientationMode = 'player_facing' | 'north_up';

export type GunfireThreatTier =
  | 'nearby_gunfire'
  | 'incoming_fire'
  | 'near_miss'
  | 'damage_hit';

export interface GunfireThreatEvent {
  id: string;
  sourcePos: Vec3Like;
  shooterId?: string;
  tier: GunfireThreatTier;
  createdAtMs: number;
  expiresAtMs: number;
  /** Optional distance in meters when recorded */
  distanceMeters?: number;
}

export interface TacticalRadarActorInput {
  id: string;
  name: string;
  team: TeamId;
  position: Vec3Like;
  yaw: number;
  alive: boolean;
  lastUnsuppressedShotAtMs?: number;
}

export interface TacticalRadarBlip {
  id: string;
  kind: 'teammate' | 'enemy_los' | 'enemy_gunfire';
  team: TeamId;
  /** Normalized radar space [-1, 1] where (0,0) is center, +X right, +Y down */
  nx: number;
  ny: number;
  clampedToEdge: boolean;
  distanceMeters: number;
  /** Heading arrow rotation in degrees (0 = pointing up) */
  headingDeg: number;
  /** Pulse intensity 0..1 for recent gunfire */
  pulseAlpha: number;
}

export interface TacticalRadarObjective {
  id: string;
  label: string;
  nx: number;
  ny: number;
  radiusNorm: number;
  ownerTeam: TeamId | 'neutral';
  contested: boolean;
}

export interface TacticalRadarColliderRect {
  id: string;
  /** 4 polygon corners in normalized radar space [-1.5, 1.5] */
  points: Array<{ x: number; y: number }>;
  material: StaticBoxCollider['material'];
}

export interface DirectionalGunfireArc {
  sectorKey: string;
  /** Relative bearing in degrees: 0 = front (top), +90 = right, -90 = left, ±180 = behind */
  relativeAngleDeg: number;
  tier: GunfireThreatTier;
  /** 0..1 opacity multiplier combining tier intensity and smooth age fade */
  alpha: number;
  /** Arc span in degrees (wider for damage_hit, narrower for nearby_gunfire) */
  arcSpanDeg: number;
  /** Number of clustered shots in this sector */
  burstCount: number;
}

export const RADAR_DEFAULT_RANGES_METERS = [34, 52, 76] as const;
export const RADAR_GUNFIRE_REVEAL_WINDOW_MS = 2200;
export const RADAR_ENEMY_LOS_MAX_RANGE_M = 72;
export const RADAR_ENEMY_GUNFIRE_MAX_RANGE_M = 62;
export const GUNFIRE_INDICATOR_MAX_RANGE_M = 48;
export const GUNFIRE_SECTOR_SIZE_DEG = 24;

export function getForwardRightFromYaw(yaw: number): {
  fwdX: number;
  fwdZ: number;
  rightX: number;
  rightZ: number;
} {
  // Matches shared/physics.ts exact Three.js yaw convention:
  // yaw=0 => forward (0, 0, -1), right (1, 0, 0)
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  return {
    fwdX: -sinY,
    fwdZ: -cosY,
    rightX: cosY,
    rightZ: -sinY,
  };
}

/**
 * Projects a world XZ coordinate into normalized radar coordinates [-1, 1]
 * relative to the local player's position and view yaw.
 */
export function projectWorldToRadar(
  worldX: number,
  worldZ: number,
  localPos: Vec3Like,
  localYaw: number,
  rangeMeters: number,
  mode: RadarOrientationMode
): { nx: number; ny: number; distanceMeters: number; clampedToEdge: boolean } {
  const safeRange = Math.max(8, rangeMeters);
  const dx = worldX - localPos.x;
  const dz = worldZ - localPos.z;
  const distanceMeters = Math.hypot(dx, dz);

  let rawX: number;
  let rawY: number;

  if (mode === 'north_up') {
    // North = -Z (screen -Y), East = +X (screen +X)
    rawX = dx / safeRange;
    rawY = dz / safeRange;
  } else {
    // Player-facing: forward = screen -Y, right = screen +X
    const { fwdX, fwdZ, rightX, rightZ } = getForwardRightFromYaw(localYaw);
    const localRight = dx * rightX + dz * rightZ;
    const localFwd = dx * fwdX + dz * fwdZ;
    rawX = localRight / safeRange;
    rawY = -localFwd / safeRange;
  }

  const mag = Math.hypot(rawX, rawY);
  if (mag > 0.92) {
    const scale = 0.92 / mag;
    return {
      nx: rawX * scale,
      ny: rawY * scale,
      distanceMeters,
      clampedToEdge: true,
    };
  }

  return {
    nx: rawX,
    ny: rawY,
    distanceMeters,
    clampedToEdge: false,
  };
}

/**
 * Projects a raw (unclamped) world XZ point to radar coordinates for building/wall footprints.
 */
export function projectWorldPointUnclamped(
  worldX: number,
  worldZ: number,
  localPos: Vec3Like,
  localYaw: number,
  rangeMeters: number,
  mode: RadarOrientationMode
): { x: number; y: number } {
  const safeRange = Math.max(8, rangeMeters);
  const dx = worldX - localPos.x;
  const dz = worldZ - localPos.z;
  if (mode === 'north_up') {
    return { x: dx / safeRange, y: dz / safeRange };
  }
  const { fwdX, fwdZ, rightX, rightZ } = getForwardRightFromYaw(localYaw);
  return {
    x: (dx * rightX + dz * rightZ) / safeRange,
    y: -(dx * fwdX + dz * fwdZ) / safeRange,
  };
}

/**
 * Computes live projected building & cover footprints from real map colliders near the player.
 */
export function computeRadarColliderFootprints(
  map: ArenaMapDefinition,
  localPos: Vec3Like,
  localYaw: number,
  rangeMeters: number,
  mode: RadarOrientationMode
): TacticalRadarColliderRect[] {
  const cullRadius = rangeMeters * 1.45;
  const results: TacticalRadarColliderRect[] = [];

  for (const c of map.colliders) {
    // Skip tiny ground steps or overhead ceiling-only slabs that obscure walkable lanes
    if (c.maxY - c.minY < 0.85 || c.minY > 4.2) continue;
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;
    const halfDiag = Math.hypot((c.maxX - c.minX) * 0.5, (c.maxZ - c.minZ) * 0.5);
    if (Math.hypot(cx - localPos.x, cz - localPos.z) - halfDiag > cullRadius) {
      continue;
    }

    const p1 = projectWorldPointUnclamped(c.minX, c.minZ, localPos, localYaw, rangeMeters, mode);
    const p2 = projectWorldPointUnclamped(c.maxX, c.minZ, localPos, localYaw, rangeMeters, mode);
    const p3 = projectWorldPointUnclamped(c.maxX, c.maxZ, localPos, localYaw, rangeMeters, mode);
    const p4 = projectWorldPointUnclamped(c.minX, c.maxZ, localPos, localYaw, rangeMeters, mode);

    results.push({
      id: c.id,
      points: [p1, p2, p3, p4],
      material: c.material,
    });
    if (results.length >= 96) break;
  }

  return results;
}

/**
 * Anti-wallhack line-of-sight test between local player eye and target torso.
 */
export function hasRadarLineOfSight(
  localPos: Vec3Like,
  targetPos: Vec3Like,
  map: ArenaMapDefinition
): boolean {
  const origin: Vec3Like = {
    x: localPos.x,
    y: localPos.y + 1.55,
    z: localPos.z,
  };
  const dest: Vec3Like = {
    x: targetPos.x,
    y: targetPos.y + 1.25,
    z: targetPos.z,
  };
  const dx = dest.x - origin.x;
  const dy = dest.y - origin.y;
  const dz = dest.z - origin.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.6) return true;
  if (dist > RADAR_ENEMY_LOS_MAX_RANGE_M) return false;

  const hit = raycastWorld(
    origin,
    { x: dx / dist, y: dy / dist, z: dz / dist },
    dist,
    map
  );
  return !hit || hit.distance >= dist - 0.65;
}

/**
 * Computes fair, anti-wallhack radar blips for teammates and revealed enemies:
 * - Teammates (in team modes TDM / Hardpoint) are always shown with heading.
 * - Enemies are ONLY revealed if:
 *   1) They fired an unsuppressed weapon recently (within RADAR_GUNFIRE_REVEAL_WINDOW_MS & range), OR
 *   2) They are within unobstructed direct Line-Of-Sight (LOS) & range.
 */
export function computeVisibleRadarBlips(params: {
  mode: GameMode;
  map: ArenaMapDefinition;
  localPlayerId: string;
  localTeam: TeamId;
  localPos: Vec3Like;
  localYaw: number;
  rangeMeters: number;
  orientationMode: RadarOrientationMode;
  nowMs: number;
  actors: TacticalRadarActorInput[];
}): TacticalRadarBlip[] {
  const {
    mode,
    map,
    localPlayerId,
    localTeam,
    localPos,
    localYaw,
    rangeMeters,
    orientationMode,
    nowMs,
    actors,
  } = params;

  const isTeamMode = mode === GameMode.TDM || mode === GameMode.HARDPOINT;
  const blips: TacticalRadarBlip[] = [];

  for (const actor of actors) {
    if (!actor.alive || actor.id === localPlayerId) continue;
    const isTeammate = isTeamMode && actor.team === localTeam;

    const proj = projectWorldToRadar(
      actor.position.x,
      actor.position.z,
      localPos,
      localYaw,
      rangeMeters,
      orientationMode
    );

    // Heading arrow degrees (0 = up on radar)
    const headingDeg =
      orientationMode === 'north_up'
        ? (-actor.yaw * 180) / Math.PI
        : (-(actor.yaw - localYaw) * 180) / Math.PI;

    if (isTeammate) {
      blips.push({
        id: actor.id,
        kind: 'teammate',
        team: actor.team,
        nx: proj.nx,
        ny: proj.ny,
        clampedToEdge: proj.clampedToEdge,
        distanceMeters: proj.distanceMeters,
        headingDeg,
        pulseAlpha: 0,
      });
      continue;
    }

    // Anti-wallhack enemy visibility: recent gunfire ping OR direct LOS
    const shotAgeMs =
      typeof actor.lastUnsuppressedShotAtMs === 'number'
        ? nowMs - actor.lastUnsuppressedShotAtMs
        : Number.POSITIVE_INFINITY;
    const revealedByGunfire =
      shotAgeMs >= 0 &&
      shotAgeMs <= RADAR_GUNFIRE_REVEAL_WINDOW_MS &&
      proj.distanceMeters <= RADAR_ENEMY_GUNFIRE_MAX_RANGE_M;

    if (revealedByGunfire) {
      const pulseAlpha = Math.max(0, 1 - shotAgeMs / RADAR_GUNFIRE_REVEAL_WINDOW_MS);
      blips.push({
        id: actor.id,
        kind: 'enemy_gunfire',
        team: actor.team,
        nx: proj.nx,
        ny: proj.ny,
        clampedToEdge: proj.clampedToEdge,
        distanceMeters: proj.distanceMeters,
        headingDeg,
        pulseAlpha,
      });
      continue;
    }

    if (
      proj.distanceMeters <= RADAR_ENEMY_LOS_MAX_RANGE_M &&
      hasRadarLineOfSight(localPos, actor.position, map)
    ) {
      blips.push({
        id: actor.id,
        kind: 'enemy_los',
        team: actor.team,
        nx: proj.nx,
        ny: proj.ny,
        clampedToEdge: proj.clampedToEdge,
        distanceMeters: proj.distanceMeters,
        headingDeg,
        pulseAlpha: 0,
      });
    }
  }

  return blips;
}

/**
 * Computes relative bearing angle (in degrees) from the local player's view yaw to a world source.
 * 0° = directly ahead, +90° = right, -90° = left, ±180° = directly behind.
 */
export function computeRelativeBearingDeg(
  sourcePos: Vec3Like,
  localPos: Vec3Like,
  localYaw: number
): number {
  const dx = sourcePos.x - localPos.x;
  const dz = sourcePos.z - localPos.z;
  if (Math.hypot(dx, dz) < 0.001) return 0;
  const { fwdX, fwdZ, rightX, rightZ } = getForwardRightFromYaw(localYaw);
  const localRight = dx * rightX + dz * rightZ;
  const localFwd = dx * fwdX + dz * fwdZ;
  return (Math.atan2(localRight, localFwd) * 180) / Math.PI;
}

const TIER_PRIORITY: Record<GunfireThreatTier, number> = {
  nearby_gunfire: 1,
  incoming_fire: 2,
  near_miss: 3,
  damage_hit: 4,
};

const TIER_BASE_ALPHA: Record<GunfireThreatTier, number> = {
  nearby_gunfire: 0.28,
  incoming_fire: 0.42,
  near_miss: 0.54,
  damage_hit: 0.68,
};

const TIER_ARC_SPAN_DEG: Record<GunfireThreatTier, number> = {
  nearby_gunfire: 34,
  incoming_fire: 42,
  near_miss: 48,
  damage_hit: 58,
};

/**
 * Clusters active directional gunfire / incoming fire / near-miss / damage threats into
 * subtle soft-red edge semicircle arcs without rapid-fire clutter or distant wallhack leakage.
 */
export function computeGunfireDirectionalArcs(params: {
  events: GunfireThreatEvent[];
  localPos: Vec3Like;
  localYaw: number;
  nowMs: number;
  maxRangeMeters?: number;
}): DirectionalGunfireArc[] {
  const {
    events,
    localPos,
    localYaw,
    nowMs,
    maxRangeMeters = GUNFIRE_INDICATOR_MAX_RANGE_M,
  } = params;

  const sectorMap = new Map<
    string,
    {
      weightedSin: number;
      weightedCos: number;
      weightSum: number;
      bestTier: GunfireThreatTier;
      bestAlpha: number;
      burstCount: number;
    }
  >();

  for (const ev of events) {
    if (nowMs >= ev.expiresAtMs || nowMs < ev.createdAtMs) continue;
    const dist =
      typeof ev.distanceMeters === 'number'
        ? ev.distanceMeters
        : Math.hypot(ev.sourcePos.x - localPos.x, ev.sourcePos.z - localPos.z);

    // Non-damage gunfire ignores distant sources so it never acts as map-wide radar
    if (ev.tier !== 'damage_hit' && dist > maxRangeMeters) continue;

    const bearingDeg = computeRelativeBearingDeg(ev.sourcePos, localPos, localYaw);
    const norm360 = ((bearingDeg % 360) + 360) % 360;
    const sectorIdx = Math.floor(norm360 / GUNFIRE_SECTOR_SIZE_DEG);
    const sectorKey = `s_${sectorIdx}`;

    const duration = Math.max(100, ev.expiresAtMs - ev.createdAtMs);
    const remainFrac = Math.max(0, Math.min(1, (ev.expiresAtMs - nowMs) / duration));
    // Smooth quadratic fade-out
    const fade = remainFrac * remainFrac;
    const distAttenuation =
      ev.tier === 'damage_hit'
        ? 1
        : Math.max(0.35, 1 - dist / Math.max(1, maxRangeMeters * 1.15));
    const alpha = TIER_BASE_ALPHA[ev.tier] * fade * distAttenuation;
    if (alpha < 0.03) continue;

    const rad = (bearingDeg * Math.PI) / 180;
    const existing = sectorMap.get(sectorKey);
    if (!existing) {
      sectorMap.set(sectorKey, {
        weightedSin: Math.sin(rad) * alpha,
        weightedCos: Math.cos(rad) * alpha,
        weightSum: alpha,
        bestTier: ev.tier,
        bestAlpha: alpha,
        burstCount: 1,
      });
    } else {
      existing.weightedSin += Math.sin(rad) * alpha;
      existing.weightedCos += Math.cos(rad) * alpha;
      existing.weightSum += alpha;
      existing.burstCount += 1;
      if (TIER_PRIORITY[ev.tier] > TIER_PRIORITY[existing.bestTier]) {
        existing.bestTier = ev.tier;
      }
      // Slight gentle boost for sustained burst without ever exceeding subtle ceiling
      existing.bestAlpha = Math.min(
        TIER_BASE_ALPHA[existing.bestTier] + 0.08,
        Math.max(existing.bestAlpha, alpha)
      );
    }
  }

  const arcs: DirectionalGunfireArc[] = [];
  for (const [sectorKey, data] of sectorMap.entries()) {
    const avgAngleDeg =
      (Math.atan2(data.weightedSin, data.weightedCos) * 180) / Math.PI;
    arcs.push({
      sectorKey,
      relativeAngleDeg: avgAngleDeg,
      tier: data.bestTier,
      alpha: Math.min(0.72, data.bestAlpha),
      arcSpanDeg: TIER_ARC_SPAN_DEG[data.bestTier],
      burstCount: data.burstCount,
    });
  }

  return arcs.sort((a, b) => TIER_PRIORITY[b.tier] - TIER_PRIORITY[a.tier]).slice(0, 6);
}
