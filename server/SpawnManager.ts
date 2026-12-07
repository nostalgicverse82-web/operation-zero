import { GameMode, type TeamId } from '../shared/constants.ts';
import { type ArenaMapDefinition, type SpawnPoint } from '../shared/mapData.ts';
import { raycastWorld } from '../shared/physics.ts';
import { type Vec3Like } from '../shared/weapons.ts';

export interface ActiveEnemyPosition {
  id: string;
  team: TeamId;
  position: Vec3Like;
  alive: boolean;
}

export class SpawnManager {
  private lastSpawnIndex = 0;
  private recentSpawnIds: string[] = [];

  public selectSpawnPoint(
    map: ArenaMapDefinition,
    mode: GameMode,
    playerTeam: TeamId,
    enemies: ActiveEnemyPosition[]
  ): SpawnPoint {
    let candidates = map.spawns;
    if (mode === GameMode.TDM && (playerTeam === 'alpha' || playerTeam === 'omega')) {
      const teamSpawns = map.spawns.filter((s) => s.team === playerTeam);
      if (teamSpawns.length > 0) {
        candidates = teamSpawns;
      }
    }

    const livingEntities = enemies.filter((e) => e.alive);
    const livingHostiles = livingEntities.filter((e) => {
      if (mode === GameMode.TDM && playerTeam !== 'none' && e.team === playerTeam) {
        return false;
      }
      return true;
    });

    if (livingEntities.length === 0) {
      // Pick next candidate not in recentSpawnIds when possible
      for (let offset = 0; offset < candidates.length; offset++) {
        const idx = (this.lastSpawnIndex + offset) % candidates.length;
        const cand = candidates[idx];
        if (!this.recentSpawnIds.includes(cand.id) || candidates.length <= 1) {
          this.lastSpawnIndex = idx + 1;
          this.recordSpawnUsed(cand.id, candidates.length);
          return cand;
        }
      }
      const chosen = candidates[this.lastSpawnIndex % candidates.length];
      this.lastSpawnIndex++;
      this.recordSpawnUsed(chosen.id, candidates.length);
      return chosen;
    }

    let bestSpawn = candidates[0];
    let bestScore = -Infinity;

    for (const spawn of candidates) {
      let minHostileDist = Infinity;
      let minAnyEntityDist = Infinity;
      let exposedSightlines = 0;

      for (const ent of livingEntities) {
        const dx = ent.position.x - spawn.x;
        const dz = ent.position.z - spawn.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minAnyEntityDist) {
          minAnyEntityDist = dist;
        }
      }

      for (const enemy of livingHostiles) {
        const dx = enemy.position.x - spawn.x;
        const dz = enemy.position.z - spawn.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minHostileDist) {
          minHostileDist = dist;
        }

        // Check if enemy has direct unblocked line-of-sight to this spawn point
        if (dist > 0.5 && dist < 85) {
          const origin: Vec3Like = { x: spawn.x, y: spawn.y + 1.5, z: spawn.z };
          const dir: Vec3Like = {
            x: dx / dist,
            y: (enemy.position.y - spawn.y) / dist,
            z: dz / dist,
          };
          const wallHit = raycastWorld(origin, dir, dist, map);
          if (!wallHit || wallHit.distance >= dist - 0.4) {
            exposedSightlines++;
          }
        }
      }

      const effectiveHostileDist = Number.isFinite(minHostileDist) ? minHostileDist : 40;
      const overlapPenalty = minAnyEntityDist < 4.5 ? (4.5 - minAnyEntityDist) * 25 : 0;
      const recentIndex = this.recentSpawnIds.lastIndexOf(spawn.id);
      const repeatPenalty =
        recentIndex !== -1
          ? (this.recentSpawnIds.length - recentIndex) * 14
          : 0;

      // Score favors distance from enemies, avoids stacking on allies/bots, avoids repeating the same spawn, and penalizes direct sightlines
      const score =
        effectiveHostileDist -
        exposedSightlines * 28 -
        overlapPenalty -
        repeatPenalty +
        (Math.random() * 2 - 1);
      if (score > bestScore) {
        bestScore = score;
        bestSpawn = spawn;
      }
    }

    this.recordSpawnUsed(bestSpawn.id, candidates.length);
    return bestSpawn;
  }

  private recordSpawnUsed(spawnId: string, poolSize: number): void {
    const maxHistory = Math.max(1, Math.min(6, poolSize - 1));
    this.recentSpawnIds.push(spawnId);
    if (this.recentSpawnIds.length > maxHistory) {
      this.recentSpawnIds.shift();
    }
  }
}
