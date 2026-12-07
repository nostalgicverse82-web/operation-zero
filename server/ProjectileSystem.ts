import {
  type CustomMatchRules,
  DEFAULT_MATCH_RULES,
  GameMode,
  type TeamId,
} from '../shared/constants.ts';
import { type ArenaMapDefinition } from '../shared/mapData.ts';
import {
  type PlayerHitboxTarget,
  raycastPlayerHitboxes,
  raycastWorld,
} from '../shared/physics.ts';
import {
  type HitConfirmationPayload,
  type KillFeedEntry,
} from '../shared/protocol.ts';
import {
  type Vec3Like,
  WEAPONS,
  type WeaponId,
} from '../shared/weapons.ts';
import { CombatSystem, type CombatantEntity } from './CombatSystem.ts';

export type ProjectileVisualKind = 'grenade' | 'rocket' | 'plasma' | 'bolt';

export interface ActiveProjectile {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerTeam: TeamId;
  weaponId: WeaponId;
  kind: ProjectileVisualKind;
  shotSeq: number;
  position: Vec3Like;
  velocity: Vec3Like;
  gravity: number;
  thrustAccel: number;
  splashRadius: number;
  splashDamage: number;
  splashEdgeDamage: number;
  directBodyDamage: number;
  directHeadDamage: number;
  spawnedAtMs: number;
  maxLifetimeMs: number;
  impacted: boolean;
}

export interface ProjectileTickResult {
  impacts: Array<{
    projectileId: string;
    ownerId: string;
    weaponId: WeaponId;
    kind: ProjectileVisualKind;
    shotSeq: number;
    impactPoint: Vec3Like;
    splashRadius: number;
    hitsByTarget: HitConfirmationPayload[];
    eliminations: KillFeedEntry[];
  }>;
}

export function classifyProjectileKind(weaponId: WeaponId): ProjectileVisualKind {
  if (weaponId === 'rgs50') return 'rocket';
  if (weaponId === 'm79' || weaponId === 'mgl140' || weaponId === 'fgl24') return 'grenade';
  if (weaponId === 'heatgun_plasma') return 'plasma';
  return 'bolt';
}

export class ProjectileSystem {
  public static readonly MAX_ACTIVE_PER_PLAYER = 4;

  private projectiles: ActiveProjectile[] = [];
  private nextId = 1;

  public static classifyProjectileKind(weaponId: WeaponId): ProjectileVisualKind {
    return classifyProjectileKind(weaponId);
  }

  public getActiveCountForPlayer(ownerId: string): number {
    let count = 0;
    for (const p of this.projectiles) {
      if (p.ownerId === ownerId && !p.impacted) count++;
    }
    return count;
  }

  public getActiveProjectiles(): readonly ActiveProjectile[] {
    return this.projectiles;
  }

  public clear(): void {
    this.projectiles.length = 0;
  }

  public spawnProjectile(opts: {
    owner: CombatantEntity;
    weaponId: WeaponId;
    shotSeq: number;
    origin: Vec3Like;
    aimDir: Vec3Like;
    nowMs: number;
    chargeScale?: number;
  }): ActiveProjectile | null {
    const weapon = WEAPONS[opts.weaponId];
    if (!weapon) return null;

    // Enforce per-player active projectile cap (oldest active projectile from this player is retired if over cap)
    const activeForOwner = this.projectiles.filter(
      (p) => p.ownerId === opts.owner.id && !p.impacted
    );
    if (activeForOwner.length >= ProjectileSystem.MAX_ACTIVE_PER_PLAYER) {
      activeForOwner[0].impacted = true;
      this.projectiles = this.projectiles.filter((p) => !p.impacted);
    }

    const dirLen = Math.hypot(opts.aimDir.x, opts.aimDir.y, opts.aimDir.z) || 1;
    const nx = opts.aimDir.x / dirLen;
    const ny = opts.aimDir.y / dirLen;
    const nz = opts.aimDir.z / dirLen;

    const kind = ProjectileSystem.classifyProjectileKind(opts.weaponId);
    const speed = weapon.projectileConfig?.speed ?? (kind === 'rocket' ? 60 : 38);
    const gravity = weapon.projectileConfig?.gravity ?? (kind === 'rocket' ? 2.0 : 9.8);
    const scale = opts.chargeScale ?? 1;
    const maxLifeMs = (weapon.projectileConfig?.lifetimeSec ?? 5) * 1000;
    const splashDamage = Math.round(
      (weapon.projectileConfig?.altDirectDamage ?? weapon.bodyDamage) * scale
    );
    const splashEdgeDamage = Math.round(
      (weapon.projectileConfig?.explosionEdgeDamage ?? Math.round(splashDamage * 0.25)) * scale
    );

    const proj: ActiveProjectile = {
      id: `proj_${this.nextId++}_${opts.nowMs}`,
      ownerId: opts.owner.id,
      ownerName: opts.owner.name,
      ownerTeam: opts.owner.team,
      weaponId: opts.weaponId,
      kind,
      shotSeq: opts.shotSeq,
      position: { ...opts.origin },
      velocity: {
        x: nx * speed,
        y: ny * speed,
        z: nz * speed,
      },
      gravity,
      thrustAccel: kind === 'rocket' ? 14 : 0,
      splashRadius: weapon.projectileConfig?.explosionRadius ?? 0,
      splashDamage,
      splashEdgeDamage,
      directBodyDamage: Math.round(weapon.bodyDamage * scale),
      directHeadDamage: Math.round(weapon.headshotDamage * scale),
      spawnedAtMs: opts.nowMs,
      maxLifetimeMs: maxLifeMs,
      impacted: false,
    };

    this.projectiles.push(proj);
    return proj;
  }

  /**
   * Resolves line-of-sight radial explosion damage at `explosionPoint`.
   * Targets obstructed by a solid map wall take 0 splash damage.
   */
  public static resolveExplosion(
    explosionPoint: Vec3Like,
    splashRadius: number,
    splashDamage: number,
    shooter: CombatantEntity,
    allCombatants: CombatantEntity[],
    map: ArenaMapDefinition,
    mode: GameMode,
    friendlyFire: boolean,
    nowMs: number,
    respawnDelayMs: number,
    shotSeq: number,
    weaponId: WeaponId,
    customRules?: Partial<CustomMatchRules>,
    excludeDirectTargetId?: string,
    splashEdgeDamage?: number
  ): {
    hitsByTarget: HitConfirmationPayload[];
    eliminations: KillFeedEntry[];
  } {
    const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
    const hitsByTarget: HitConfirmationPayload[] = [];
    const eliminations: KillFeedEntry[] = [];

    if (splashRadius <= 0 || splashDamage <= 0) {
      return { hitsByTarget, eliminations };
    }

    const edgeDmg = splashEdgeDamage ?? Math.round(splashDamage * 0.25);

    const losOrigin: Vec3Like = {
      x: explosionPoint.x,
      y: explosionPoint.y + 0.15,
      z: explosionPoint.z,
    };

    for (const target of allCombatants) {
      if (target.id === excludeDirectTargetId) continue;
      if (!target.alive || target.health <= 0) continue;
      if (target.id === shooter.id) continue; // Prevent accidental self-grief unless FF
      if (nowMs < target.spawnProtectedUntilMs) continue;
      if (
        mode === GameMode.TDM &&
        !friendlyFire &&
        !rules.friendlyFire &&
        shooter.team !== 'none' &&
        target.team === shooter.team
      ) {
        continue;
      }

      const targetTorso: Vec3Like = {
        x: target.position.x,
        y: target.position.y + 0.9,
        z: target.position.z,
      };
      const dx = targetTorso.x - losOrigin.x;
      const dy = targetTorso.y - losOrigin.y;
      const dz = targetTorso.z - losOrigin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > splashRadius) continue;

      // Line-of-sight wall obstruction check
      if (dist > 0.08) {
        const rayDir: Vec3Like = { x: dx / dist, y: dy / dist, z: dz / dist };
        const wallHit = raycastWorld(losOrigin, rayDir, dist, map);
        if (wallHit && wallHit.distance < dist - 0.15) {
          // Wall blocks explosion blast wave!
          continue;
        }
      }

      const t = Math.min(1, Math.max(0, dist / splashRadius));
      const interpolatedSplash = splashDamage + (edgeDmg - splashDamage) * t;
      let dmg = Math.max(1, Math.round(interpolatedSplash * rules.damageMultiplier));
      if (rules.damageMultiplier >= 9.0) {
        dmg = target.maxHealth;
      }

      // Check frontal shield absorption against blast wave
      if (dist > 0.05) {
        const blastDir: Vec3Like = { x: dx / dist, y: dy / dist, z: dz / dist };
        if (CombatSystem.isBlockedByFrontalShield(target, blastDir)) {
          const availShield = target.shieldHp ?? 0;
          const absorbed = Math.min(availShield, dmg);
          target.shieldHp = Math.max(0, availShield - absorbed);
          if (target.shieldHp === 0) target.shieldActive = false;
          dmg -= absorbed;
        }
      }

      if (dmg <= 0) continue;

      target.health = Math.max(0, target.health - dmg);
      let killed = false;
      if (target.health === 0) {
        killed = true;
        target.alive = false;
        target.deaths += 1;
        target.respawnAtMs = nowMs + respawnDelayMs;
        shooter.kills += 1;
        shooter.score += 100;
        if (rules.healOnKill > 0 && shooter.alive) {
          shooter.health = Math.min(shooter.maxHealth, shooter.health + rules.healOnKill);
        }
        eliminations.push({
          id: `${nowMs}_${shooter.id}_${target.id}_${shotSeq}_splash`,
          killerId: shooter.id,
          killerName: shooter.name,
          killerTeam: shooter.team,
          victimId: target.id,
          victimName: target.name,
          victimTeam: target.team,
          weaponId,
          isHeadshot: false,
          timestamp: nowMs,
        });
      }

      hitsByTarget.push({
        shotSeq,
        targetId: target.id,
        targetName: target.name,
        damageTotal: dmg,
        headshotCount: 0,
        pelletHits: 1,
        killed,
        hitPosition: targetTorso,
        blockedByHeadshotsOnly: false,
      });
    }

    return { hitsByTarget, eliminations };
  }

  public stepProjectiles(
    dtSec: number,
    nowMs: number,
    map: ArenaMapDefinition,
    allCombatants: CombatantEntity[],
    mode: GameMode,
    friendlyFire: boolean,
    respawnDelayMs: number,
    customRules?: Partial<CustomMatchRules>
  ): ProjectileTickResult {
    const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
    const impacts: ProjectileTickResult['impacts'] = [];

    for (const proj of this.projectiles) {
      if (proj.impacted) continue;
      if (nowMs - proj.spawnedAtMs >= proj.maxLifetimeMs) {
        proj.impacted = true;
        continue;
      }

      const prevPos: Vec3Like = { ...proj.position };
      if (proj.thrustAccel > 0) {
        const curSpd = Math.hypot(proj.velocity.x, proj.velocity.y, proj.velocity.z) || 1;
        const maxRocketSpd = 88;
        if (curSpd < maxRocketSpd) {
          const nextSpd = Math.min(maxRocketSpd, curSpd + proj.thrustAccel * dtSec);
          const ratio = nextSpd / curSpd;
          proj.velocity.x *= ratio;
          proj.velocity.y *= ratio;
          proj.velocity.z *= ratio;
        }
      }
      const nextVelY = proj.velocity.y - proj.gravity * dtSec;
      const avgVelY = 0.5 * (proj.velocity.y + nextVelY);
      const nextPos: Vec3Like = {
        x: prevPos.x + proj.velocity.x * dtSec,
        y: prevPos.y + avgVelY * dtSec,
        z: prevPos.z + proj.velocity.z * dtSec,
      };
      proj.velocity.y = nextVelY;

      const segDx = nextPos.x - prevPos.x;
      const segDy = nextPos.y - prevPos.y;
      const segDz = nextPos.z - prevPos.z;
      const segLen = Math.hypot(segDx, segDy, segDz);
      if (segLen < 1e-6) continue;

      const segDir: Vec3Like = {
        x: segDx / segLen,
        y: segDy / segLen,
        z: segDz / segLen,
      };

      const shooter = allCombatants.find((c) => c.id === proj.ownerId) ?? {
        id: proj.ownerId,
        name: proj.ownerName,
        team: proj.ownerTeam,
        position: prevPos,
        stance: 'standing' as const,
        health: 100,
        maxHealth: 100,
        alive: true,
        spawnProtectedUntilMs: 0,
        kills: 0,
        deaths: 0,
        score: 0,
        respawnAtMs: 0,
      };

      const eligibleTargets = allCombatants.filter((c) => {
        if (c.id === proj.ownerId) return false;
        if (!c.alive || c.health <= 0) return false;
        if (nowMs < c.spawnProtectedUntilMs) return false;
        if (
          mode === GameMode.TDM &&
          !friendlyFire &&
          !rules.friendlyFire &&
          proj.ownerTeam !== 'none' &&
          c.team === proj.ownerTeam
        ) {
          return false;
        }
        return true;
      });

      const hitboxTargets: PlayerHitboxTarget[] = eligibleTargets.map((t) => ({
        id: t.id,
        position: t.position,
        stance: t.stance,
        alive: t.alive,
      }));

      const wallHit = raycastWorld(prevPos, segDir, segLen, map);
      const maxHitDist = wallHit ? wallHit.distance : segLen;
      const playerHit = raycastPlayerHitboxes(prevPos, segDir, maxHitDist, hitboxTargets);

      if (!playerHit && !wallHit) {
        proj.position = nextPos;
        continue;
      }

      // Single-impact guarantee: mark impacted immediately so it can never detonate twice
      proj.impacted = true;
      const impactPoint = playerHit ? playerHit.point : wallHit!.point;
      proj.position = { ...impactPoint };

      const hitsByTarget: HitConfirmationPayload[] = [];
      const eliminations: KillFeedEntry[] = [];
      let directTargetId: string | undefined;

      if (playerHit) {
        const directTarget = eligibleTargets.find((t) => t.id === playerHit.targetId);
        if (directTarget && directTarget.alive && directTarget.health > 0) {
          directTargetId = directTarget.id;
          let dmg = playerHit.isHeadshot ? proj.directHeadDamage : proj.directBodyDamage;
          if (rules.damageMultiplier >= 9.0) {
            dmg = directTarget.maxHealth;
          } else {
            dmg = Math.max(1, Math.round(dmg * rules.damageMultiplier));
          }

          if (CombatSystem.isBlockedByFrontalShield(directTarget, segDir)) {
            const availShield = directTarget.shieldHp ?? 0;
            const absorbed = Math.min(availShield, dmg);
            directTarget.shieldHp = Math.max(0, availShield - absorbed);
            if (directTarget.shieldHp === 0) directTarget.shieldActive = false;
            dmg -= absorbed;
          }

          if (dmg > 0) {
            directTarget.health = Math.max(0, directTarget.health - dmg);
          }
          let killed = false;
          if (directTarget.health === 0 && dmg > 0) {
            killed = true;
            directTarget.alive = false;
            directTarget.deaths += 1;
            directTarget.respawnAtMs = nowMs + respawnDelayMs;
            shooter.kills += 1;
            shooter.score += 100 + (playerHit.isHeadshot ? 25 : 0);
            if (rules.healOnKill > 0 && shooter.alive) {
              shooter.health = Math.min(shooter.maxHealth, shooter.health + rules.healOnKill);
            }
            eliminations.push({
              id: `${nowMs}_${shooter.id}_${directTarget.id}_${proj.shotSeq}`,
              killerId: shooter.id,
              killerName: shooter.name,
              killerTeam: shooter.team,
              victimId: directTarget.id,
              victimName: directTarget.name,
              victimTeam: directTarget.team,
              weaponId: proj.weaponId,
              isHeadshot: playerHit.isHeadshot,
              timestamp: nowMs,
            });
          }

          hitsByTarget.push({
            shotSeq: proj.shotSeq,
            targetId: directTarget.id,
            targetName: directTarget.name,
            damageTotal: dmg,
            headshotCount: playerHit.isHeadshot && dmg > 0 ? 1 : 0,
            pelletHits: 1,
            killed,
            hitPosition: playerHit.point,
            blockedByHeadshotsOnly: false,
          });
        }
      }

      if (proj.splashRadius > 0 && proj.splashDamage > 0) {
        const splashOutcome = ProjectileSystem.resolveExplosion(
          impactPoint,
          proj.splashRadius,
          proj.splashDamage,
          shooter,
          allCombatants,
          map,
          mode,
          friendlyFire,
          nowMs,
          respawnDelayMs,
          proj.shotSeq,
          proj.weaponId,
          rules,
          directTargetId,
          proj.splashEdgeDamage
        );
        hitsByTarget.push(...splashOutcome.hitsByTarget);
        eliminations.push(...splashOutcome.eliminations);
      }

      impacts.push({
        projectileId: proj.id,
        ownerId: proj.ownerId,
        weaponId: proj.weaponId,
        kind: proj.kind,
        shotSeq: proj.shotSeq,
        impactPoint,
        splashRadius: proj.splashRadius,
        hitsByTarget,
        eliminations,
      });
    }

    if (this.projectiles.some((p) => p.impacted)) {
      this.projectiles = this.projectiles.filter((p) => !p.impacted);
    }

    return { impacts };
  }
}
