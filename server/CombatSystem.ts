import {
  type CustomMatchRules,
  DEFAULT_MATCH_RULES,
  GameMode,
  StanceState,
  type TeamId,
} from '../shared/constants.ts';
import { type ArenaMapDefinition } from '../shared/mapData.ts';
import {
  getStanceEyeHeight,
  type PlayerHitboxTarget,
  raycastPlayerHitboxes,
  raycastWorld,
} from '../shared/physics.ts';
import {
  type HitConfirmationPayload,
  type KillFeedEntry,
  type PlayerFireTargetHint,
} from '../shared/protocol.ts';
import {
  calculateWeaponDamage,
  generateShotDirections,
  type Vec3Like,
  WEAPONS,
  type WeaponId,
} from '../shared/weapons.ts';
import { WeaponSystem } from './WeaponSystem.ts';

export interface CombatantEntity {
  id: string;
  name: string;
  team: TeamId;
  position: Vec3Like;
  yaw?: number;
  stance: StanceState;
  health: number;
  maxHealth: number;
  alive: boolean;
  spawnProtectedUntilMs: number;
  kills: number;
  deaths: number;
  score: number;
  respawnAtMs: number;
  shieldActive?: boolean;
  shieldHp?: number;
  shieldArcDeg?: number;
}

export interface ShotResolutionOutcome {
  shooterId: string;
  weaponId: WeaponId;
  shotSeq: number;
  origin: Vec3Like;
  rayEndpoints: Vec3Like[];
  hitsByTarget: HitConfirmationPayload[];
  eliminations: KillFeedEntry[];
}

export interface ShotResolutionOptions {
  chargeDurationSec?: number;
}

export class CombatSystem {
  /**
   * Checks whether an incoming ray direction `dir` hits within the target's frontal shield arc.
   */
  public static isBlockedByFrontalShield(
    target: CombatantEntity,
    shotDir: Vec3Like
  ): boolean {
    if (!target.shieldActive || (target.shieldHp ?? 0) <= 0) return false;
    const yaw = target.yaw ?? 0;
    // Player forward direction in Operation Zero is (-sin(yaw), 0, -cos(yaw))
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    // Vector from target toward shooter is (-shotDir.x, -shotDir.z)
    const toShooterX = -shotDir.x;
    const toShooterZ = -shotDir.z;
    const horizLen = Math.hypot(toShooterX, toShooterZ);
    if (horizLen < 1e-5) return true;
    const dot = (fwdX * toShooterX + fwdZ * toShooterZ) / horizLen;
    const halfArcRad = (((target.shieldArcDeg ?? 110) * 0.5) * Math.PI) / 180;
    return dot >= Math.cos(halfArcRad);
  }

  /**
   * Evaluates a single-bullet, multi-pellet, cone-beam, or support-heal shot against
   * authoritative world geometry and living player hitboxes, applying active match rules.
   */
  public static resolveAuthoritativeShot(
    shooter: CombatantEntity,
    allCombatants: CombatantEntity[],
    weaponId: WeaponId,
    aimDir: Vec3Like,
    isAds: boolean,
    shotSeq: number,
    map: ArenaMapDefinition,
    mode: GameMode,
    friendlyFire: boolean,
    nowMs: number,
    respawnDelayMs: number,
    customRules?: Partial<CustomMatchRules>,
    clientOrigin?: Vec3Like,
    targetHints?: PlayerFireTargetHint[],
    options?: ShotResolutionOptions
  ): ShotResolutionOutcome {
    const rules = { ...DEFAULT_MATCH_RULES, ...(customRules || {}) };
    const weapon = WEAPONS[weaponId];
    const eyeHeight = getStanceEyeHeight(shooter.stance);
    const serverOrigin: Vec3Like = {
      x: shooter.position.x,
      y: shooter.position.y + eyeHeight,
      z: shooter.position.z,
    };

    // Validate clientOrigin if provided (within 2.4m of server eye position and not obstructed through a wall)
    let origin: Vec3Like = serverOrigin;
    if (clientOrigin) {
      const dx = clientOrigin.x - serverOrigin.x;
      const dy = clientOrigin.y - serverOrigin.y;
      const dz = clientOrigin.z - serverOrigin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist <= 2.4) {
        if (dist < 0.05) {
          origin = { ...clientOrigin };
        } else {
          const checkDir = { x: dx / dist, y: dy / dist, z: dz / dist };
          const wallBetween = raycastWorld(serverOrigin, checkDir, dist, map);
          if (!wallBetween) {
            origin = { ...clientOrigin };
          }
        }
      }
    }

    // Removing spawn protection as soon as shooter fires
    shooter.spawnProtectedUntilMs = 0;

    const chargeMults =
      options?.chargeDurationSec !== undefined
        ? WeaponSystem.getChargeMultipliers(weapon, options.chargeDurationSec)
        : { damageScale: 1, spreadScale: 1, chargeRatio: 0 };

    const isSliding = shooter.stance === StanceState.SLIDING;
    const directions = generateShotDirections(
      aimDir,
      weapon,
      isAds,
      isSliding,
      shotSeq,
      chargeMults.spreadScale
    );

    const healAmountPerShot = weapon.healAmount ?? 0;
    const canHealTeammates =
      healAmountPerShot > 0 || weapon.delivery === 'support_heal';
    const isConeBeam = weapon.delivery === 'cone_beam';

    // Prepare candidate targets (alive, not shooter, not spawn-protected, not same team unless FF or healer)
    const eligibleTargets: CombatantEntity[] = allCombatants.filter((c) => {
      if (c.id === shooter.id) return false;
      if (!c.alive || c.health <= 0) return false;
      const isTeammate =
        mode === GameMode.TDM && shooter.team !== 'none' && c.team === shooter.team;
      if (isTeammate) {
        if (canHealTeammates) return true;
        if (!friendlyFire && !rules.friendlyFire) return false;
      }
      if (nowMs < c.spawnProtectedUntilMs && !isTeammate) return false;
      return true;
    });

    const targetMap = new Map<string, CombatantEntity>();
    for (const t of eligibleTargets) {
      targetMap.set(t.id, t);
    }

    const hintMap = new Map<string, PlayerFireTargetHint>();
    if (targetHints) {
      for (const h of targetHints) {
        hintMap.set(h.id, h);
      }
    }

    const aggregatedHits = new Map<
      string,
      {
        target: CombatantEntity;
        damageTotal: number;
        healTotal: number;
        headshotCount: number;
        pelletHits: number;
        lastHitPos: Vec3Like;
        blockedByHeadshotsOnly: boolean;
      }
    >();

    const rayEndpoints: Vec3Like[] = [];

    for (const dir of directions) {
      // 1. Find nearest static world wall/floor obstruction
      const wallHit = raycastWorld(origin, dir, weapon.maxRange, map);
      const maxValidDist = wallHit ? wallHit.distance : weapon.maxRange;

      // 2. Build live hitbox list (including lag-compensated client target position within 2.2m tolerance)
      const hitboxTargets: PlayerHitboxTarget[] = [];
      for (const t of eligibleTargets) {
        if (t.alive && t.health > 0) {
          hitboxTargets.push({
            id: t.id,
            position: t.position,
            stance: t.stance,
            alive: t.alive,
          });
          const hint = hintMap.get(t.id);
          if (hint) {
            const lagDist = Math.hypot(
              hint.position.x - t.position.x,
              hint.position.y - t.position.y,
              hint.position.z - t.position.z
            );
            if (lagDist > 0.02 && lagDist <= 2.2) {
              hitboxTargets.push({
                id: t.id,
                position: hint.position,
                stance: hint.stance,
                alive: t.alive,
              });
            }
          }
        }
      }

      // 3. Intersect against player hitboxes up to wall distance (wall blocks shot!)
      const playerHit = raycastPlayerHitboxes(origin, dir, maxValidDist, hitboxTargets);

      if (playerHit) {
        rayEndpoints.push(playerHit.point);
        const target = targetMap.get(playerHit.targetId);
        if (target && target.alive && target.health > 0) {
          const isTeammate =
            mode === GameMode.TDM && shooter.team !== 'none' && target.team === shooter.team;

          if (isTeammate && canHealTeammates) {
            let agg = aggregatedHits.get(target.id);
            if (!agg) {
              agg = {
                target,
                damageTotal: 0,
                healTotal: healAmountPerShot || 15,
                headshotCount: 0,
                pelletHits: 1,
                lastHitPos: playerHit.point,
                blockedByHeadshotsOnly: false,
              };
              aggregatedHits.set(target.id, agg);
            }
            continue;
          }

          if (rules.headshotsOnly && !playerHit.isHeadshot) {
            let agg = aggregatedHits.get(target.id);
            if (!agg) {
              agg = {
                target,
                damageTotal: 0,
                healTotal: 0,
                headshotCount: 0,
                pelletHits: 0,
                lastHitPos: playerHit.point,
                blockedByHeadshotsOnly: true,
              };
              aggregatedHits.set(target.id, agg);
            }
            continue;
          }

          // Cone-beam weapons only deal tick damage once per target per shot
          const existingAgg = aggregatedHits.get(target.id);
          if (isConeBeam && existingAgg && existingAgg.pelletHits >= 1) {
            existingAgg.lastHitPos = playerHit.point;
            continue;
          }

          let dmg = calculateWeaponDamage(weapon, playerHit.distance, playerHit.isHeadshot);
          if (chargeMults.damageScale !== 1 && dmg > 0) {
            dmg = Math.max(1, Math.round(dmg * chargeMults.damageScale));
          }
          if (rules.damageMultiplier >= 9.0) {
            dmg = target.maxHealth; // One-Shot rule
          } else if (dmg > 0) {
            dmg = Math.max(1, Math.round(dmg * rules.damageMultiplier));
          }

          // Check frontal ballistic/hard-light shield absorption
          if (dmg > 0 && CombatSystem.isBlockedByFrontalShield(target, dir)) {
            const availShield = target.shieldHp ?? 0;
            const absorbed = Math.min(availShield, dmg);
            target.shieldHp = Math.max(0, availShield - absorbed);
            if (target.shieldHp === 0) {
              target.shieldActive = false;
            }
            dmg -= absorbed;
          }

          let agg = aggregatedHits.get(target.id);
          if (!agg) {
            agg = {
              target,
              damageTotal: 0,
              healTotal: 0,
              headshotCount: 0,
              pelletHits: 0,
              lastHitPos: playerHit.point,
              blockedByHeadshotsOnly: false,
            };
            aggregatedHits.set(target.id, agg);
          }
          agg.damageTotal += dmg;
          agg.pelletHits += 1;
          agg.blockedByHeadshotsOnly = false;
          if (playerHit.isHeadshot && dmg > 0) {
            agg.headshotCount += 1;
          }
          agg.lastHitPos = playerHit.point;
        }
      } else if (wallHit) {
        rayEndpoints.push(wallHit.point);
      } else {
        rayEndpoints.push({
          x: origin.x + dir.x * weapon.maxRange,
          y: origin.y + dir.y * weapon.maxRange,
          z: origin.z + dir.z * weapon.maxRange,
        });
      }

      // 4. If explosive launcher / explosive projectile hits a surface or player, resolve radial LOS splash damage
      const splashRadius =
        weapon.delivery === 'explosive_projectile'
          ? (weapon.projectileConfig?.explosionRadius ?? 0)
          : 0;
      const impactPoint = playerHit ? playerHit.point : wallHit ? wallHit.point : null;
      if (splashRadius > 0 && impactPoint) {
        const directTargetId = playerHit?.targetId;
        const surfNormal = wallHit && !playerHit ? wallHit.normal : { x: 0, y: 1, z: 0 };
        const losOrigin: Vec3Like = {
          x: impactPoint.x + surfNormal.x * 0.08,
          y: impactPoint.y + Math.max(0.12, surfNormal.y * 0.15),
          z: impactPoint.z + surfNormal.z * 0.08,
        };
        const centerSplash = Math.round(
          (weapon.projectileConfig?.altDirectDamage ?? weapon.bodyDamage) *
            chargeMults.damageScale
        );
        const edgeSplash = Math.round(
          (weapon.projectileConfig?.explosionEdgeDamage ?? Math.round(centerSplash * 0.25)) *
            chargeMults.damageScale
        );

        const splashCandidates: CombatantEntity[] = [...eligibleTargets, shooter];
        for (const splashTarget of splashCandidates) {
          if (splashTarget.id === directTargetId) continue; // Single-application guarantee: no double damage on direct hit
          if (!splashTarget.alive || splashTarget.health <= 0) continue;
          const isSelf = splashTarget.id === shooter.id;
          const isTeammate =
            !isSelf &&
            mode === GameMode.TDM &&
            shooter.team !== 'none' &&
            splashTarget.team === shooter.team;
          if (isTeammate && !friendlyFire && !rules.friendlyFire) continue;

          const clampedTargetY = Math.max(
            splashTarget.position.y + 0.15,
            Math.min(splashTarget.position.y + 1.6, losOrigin.y)
          );
          const targetTorso: Vec3Like = {
            x: splashTarget.position.x,
            y: splashTarget.position.y + 0.9,
            z: splashTarget.position.z,
          };
          const sdx = splashTarget.position.x - losOrigin.x;
          const sdy = clampedTargetY - losOrigin.y;
          const sdz = splashTarget.position.z - losOrigin.z;
          const sDist = Math.hypot(sdx, sdy, sdz);
          if (sDist > splashRadius) continue;

          // Wall line-of-sight obstruction check (towards torso)
          const ldx = targetTorso.x - losOrigin.x;
          const ldy = targetTorso.y - losOrigin.y;
          const ldz = targetTorso.z - losOrigin.z;
          const losDist = Math.hypot(ldx, ldy, ldz);
          if (losDist > 0.08) {
            const rayDir: Vec3Like = {
              x: ldx / losDist,
              y: ldy / losDist,
              z: ldz / losDist,
            };
            const blockingWall = raycastWorld(losOrigin, rayDir, losDist, map);
            if (
              blockingWall &&
              blockingWall.distance > 0.05 &&
              blockingWall.distance < losDist - 0.15
            ) {
              continue;
            }
          }

          const t = Math.max(0, Math.min(1, sDist / splashRadius));
          const selfSplashScale = isSelf ? 0.85 : 1.0;
          let sDmg = Math.max(
            1,
            Math.round(
              (centerSplash * (1 - t) + edgeSplash * t) *
                rules.damageMultiplier *
                selfSplashScale
            )
          );
          if (rules.damageMultiplier >= 9.0) {
            sDmg = splashTarget.maxHealth;
          }

          if (sDist > 0.05) {
            const blastDir: Vec3Like = {
              x: sdx / sDist,
              y: sdy / sDist,
              z: sdz / sDist,
            };
            if (CombatSystem.isBlockedByFrontalShield(splashTarget, blastDir)) {
              const availShield = splashTarget.shieldHp ?? 0;
              const absorbed = Math.min(availShield, sDmg);
              splashTarget.shieldHp = Math.max(0, availShield - absorbed);
              if (splashTarget.shieldHp === 0) splashTarget.shieldActive = false;
              sDmg -= absorbed;
            }
          }

          if (sDmg <= 0) continue;

          let agg = aggregatedHits.get(splashTarget.id);
          if (!agg) {
            agg = {
              target: splashTarget,
              damageTotal: 0,
              healTotal: 0,
              headshotCount: 0,
              pelletHits: 0,
              lastHitPos: targetTorso,
              blockedByHeadshotsOnly: false,
            };
            aggregatedHits.set(splashTarget.id, agg);
          }
          agg.damageTotal += sDmg;
          agg.pelletHits += 1;
          agg.lastHitPos = targetTorso;
        }
      }
    }

    // 5. Heavy rocket back-blast (e.g., RGS-50: 25 damage within 1.5m behind shooter)
    const backblastRadius = weapon.projectileConfig?.backblastRadius ?? 0;
    const backblastDamage = weapon.projectileConfig?.backblastDamage ?? 0;
    if (backblastRadius > 0 && backblastDamage > 0) {
      const aimLen = Math.hypot(aimDir.x, aimDir.y, aimDir.z) || 1;
      const ax = aimDir.x / aimLen;
      const ay = aimDir.y / aimLen;
      const az = aimDir.z / aimLen;

      for (const bbTarget of eligibleTargets) {
        if (!bbTarget.alive || bbTarget.health <= 0) continue;
        const isTeammate =
          mode === GameMode.TDM &&
          shooter.team !== 'none' &&
          bbTarget.team === shooter.team;
        if (isTeammate && !friendlyFire && !rules.friendlyFire) continue;

        const dx = bbTarget.position.x - shooter.position.x;
        const dy = bbTarget.position.y - shooter.position.y;
        const dz = bbTarget.position.z - shooter.position.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist <= 0.02 || dist > backblastRadius) continue;

        // Check that target is in the rear hemisphere behind the shooter's firing direction
        const dot = (dx * ax + dy * ay + dz * az) / dist;
        if (dot > -0.2) continue;

        const bDmg = Math.max(1, Math.round(backblastDamage * rules.damageMultiplier));
        let agg = aggregatedHits.get(bbTarget.id);
        if (!agg) {
          agg = {
            target: bbTarget,
            damageTotal: 0,
            healTotal: 0,
            headshotCount: 0,
            pelletHits: 0,
            lastHitPos: {
              x: bbTarget.position.x,
              y: bbTarget.position.y + 0.9,
              z: bbTarget.position.z,
            },
            blockedByHeadshotsOnly: false,
          };
          aggregatedHits.set(bbTarget.id, agg);
        }
        agg.damageTotal += bDmg;
        agg.pelletHits += 1;
      }
    }

    const hitsByTarget: HitConfirmationPayload[] = [];
    const eliminations: KillFeedEntry[] = [];

    // Apply aggregated damage/healing per target & register eliminations
    for (const agg of aggregatedHits.values()) {
      const target = agg.target;
      if (!target.alive || target.health <= 0) continue;

      if (agg.healTotal > 0) {
        target.health = Math.min(target.maxHealth, target.health + agg.healTotal);
        hitsByTarget.push({
          shotSeq,
          targetId: target.id,
          targetName: target.name,
          damageTotal: 0,
          headshotCount: 0,
          pelletHits: agg.pelletHits,
          killed: false,
          hitPosition: agg.lastHitPos,
          blockedByHeadshotsOnly: false,
        });
        continue;
      }

      if (agg.damageTotal > 0) {
        target.health = Math.max(0, target.health - agg.damageTotal);
      }
      let killed = false;

      if (target.health === 0 && agg.damageTotal > 0) {
        killed = true;
        target.alive = false;
        target.deaths += 1;
        target.respawnAtMs = nowMs + respawnDelayMs;

        if (target.id !== shooter.id) {
          shooter.kills += 1;
          shooter.score += 100 + (agg.headshotCount > 0 ? 25 : 0);

          // Heal on Kill rule
          if (rules.healOnKill > 0 && shooter.alive) {
            shooter.health = Math.min(shooter.maxHealth, shooter.health + rules.healOnKill);
          }
        }

        eliminations.push({
          id: `${nowMs}_${shooter.id}_${target.id}_${shotSeq}`,
          killerId: shooter.id,
          killerName: shooter.name,
          killerTeam: shooter.team,
          victimId: target.id,
          victimName: target.name,
          victimTeam: target.team,
          weaponId,
          isHeadshot: agg.headshotCount > 0,
          timestamp: nowMs,
        });
      }

      hitsByTarget.push({
        shotSeq,
        targetId: target.id,
        targetName: target.name,
        damageTotal: agg.damageTotal,
        headshotCount: agg.headshotCount,
        pelletHits: agg.pelletHits,
        killed,
        hitPosition: agg.lastHitPos,
        blockedByHeadshotsOnly: agg.blockedByHeadshotsOnly,
      });
    }

    return {
      shooterId: shooter.id,
      weaponId,
      shotSeq,
      origin,
      rayEndpoints,
      hitsByTarget,
      eliminations,
    };
  }
}
