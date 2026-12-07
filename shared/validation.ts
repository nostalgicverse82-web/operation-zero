import {
  type BotDifficulty,
  type CustomMatchRules,
  DEFAULT_MATCH_RULES,
  GameMode,
  type HealthRegenMode,
  type SlideRuleMode,
} from './constants.ts';
import { type PlayerFirePayload, type PlayerInputPayload } from './protocol.ts';
import { WEAPONS, type WeaponId } from './weapons.ts';

export function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

export function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'OPERATIVE';
  const stripped = raw
    .replace(/[<>&"'`/\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return stripped.length >= 2 ? stripped : 'OPERATIVE';
}

export function sanitizeRoomName(raw: unknown): string {
  if (typeof raw !== 'string') return 'SECTOR-ALPHA';
  const stripped = raw
    .replace(/[<>&"'`/\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  return stripped.length >= 2 ? stripped : 'SECTOR-ALPHA';
}

export function sanitizeTeamName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const stripped = raw
    .replace(/[<>&"'`/\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  return stripped.length >= 2 ? stripped : fallback;
}

export function isValidWeaponId(val: unknown): val is WeaponId {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, val);
}

export function isValidGameMode(val: unknown): val is GameMode {
  return (
    val === GameMode.FFA ||
    val === GameMode.TDM ||
    val === GameMode.GUN_GAME ||
    val === GameMode.SNIPER_ARENA ||
    val === GameMode.SHOTGUN_ARENA ||
    val === GameMode.HARDPOINT ||
    val === GameMode.TRAINING
  );
}

export function validateCustomMatchRules(raw: unknown): CustomMatchRules {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_MATCH_RULES };
  }
  const obj = raw as Record<string, unknown>;

  const allowedDamage = [0.75, 1.0, 1.5, 10.0];
  const damageMultiplier = allowedDamage.includes(Number(obj.damageMultiplier))
    ? Number(obj.damageMultiplier)
    : DEFAULT_MATCH_RULES.damageMultiplier;

  const allowedFireRate = [1.0, 1.25, 1.5];
  const fireRateMultiplier = allowedFireRate.includes(Number(obj.fireRateMultiplier))
    ? Number(obj.fireRateMultiplier)
    : DEFAULT_MATCH_RULES.fireRateMultiplier;

  const allowedHealth = [50, 100, 200];
  const maxHealth = allowedHealth.includes(Number(obj.maxHealth))
    ? Number(obj.maxHealth)
    : DEFAULT_MATCH_RULES.maxHealth;

  const allowedRegen: HealthRegenMode[] = ['none', 'normal', 'fast'];
  const healthRegen = allowedRegen.includes(obj.healthRegen as HealthRegenMode)
    ? (obj.healthRegen as HealthRegenMode)
    : DEFAULT_MATCH_RULES.healthRegen;

  const allowedHealOnKill = [0, 50, 100];
  const healOnKill = allowedHealOnKill.includes(Number(obj.healOnKill))
    ? Number(obj.healOnKill)
    : DEFAULT_MATCH_RULES.healOnKill;

  const allowedRespawn = [0.5, 3.0, 6.0];
  const respawnDelaySec = allowedRespawn.includes(Number(obj.respawnDelaySec))
    ? Number(obj.respawnDelaySec)
    : DEFAULT_MATCH_RULES.respawnDelaySec;

  const allowedJump = [1.0, 1.3, 1.65];
  const jumpMultiplier = allowedJump.includes(Number(obj.jumpMultiplier))
    ? Number(obj.jumpMultiplier)
    : DEFAULT_MATCH_RULES.jumpMultiplier;

  const allowedGravity = [0.5, 0.75, 1.0, 1.3];
  const gravityMultiplier = allowedGravity.includes(Number(obj.gravityMultiplier))
    ? Number(obj.gravityMultiplier)
    : DEFAULT_MATCH_RULES.gravityMultiplier;

  const allowedSpeed = [0.8, 1.0, 1.2, 1.4];
  const speedMultiplier = allowedSpeed.includes(Number(obj.speedMultiplier))
    ? Number(obj.speedMultiplier)
    : DEFAULT_MATCH_RULES.speedMultiplier;

  const allowedSlide: SlideRuleMode[] = ['no_delay', 'normal', 'long_delay', 'disabled'];
  const slideMode = allowedSlide.includes(obj.slideMode as SlideRuleMode)
    ? (obj.slideMode as SlideRuleMode)
    : DEFAULT_MATCH_RULES.slideMode;

  const allowedReload = [1.0, 0.65, 0.15];
  const reloadMultiplier = allowedReload.includes(Number(obj.reloadMultiplier))
    ? Number(obj.reloadMultiplier)
    : DEFAULT_MATCH_RULES.reloadMultiplier;

  const allowedBotDiff: BotDifficulty[] = ['beginner', 'easy', 'normal', 'hard', 'expert'];
  const botDifficulty = allowedBotDiff.includes(obj.botDifficulty as BotDifficulty)
    ? (obj.botDifficulty as BotDifficulty)
    : DEFAULT_MATCH_RULES.botDifficulty;

  const jumpAcc =
    obj.jumpAccuracyPenalty === 'poor' ||
    obj.jumpAccuracyPenalty === 'normal' ||
    obj.jumpAccuracyPenalty === 'perfect'
      ? obj.jumpAccuracyPenalty
      : 'normal';

  return {
    damageMultiplier,
    fireRateMultiplier,
    headshotsOnly: Boolean(obj.headshotsOnly),
    jumpAccuracyPenalty: jumpAcc,
    maxHealth,
    healthRegen,
    healOnKill,
    respawnDelaySec,
    jumpMultiplier,
    gravityMultiplier,
    speedMultiplier,
    slideMode,
    infiniteAmmo: Boolean(obj.infiniteAmmo),
    reloadMultiplier,
    friendlyFire: Boolean(obj.friendlyFire),
    autoBalanceTeams:
      obj.autoBalanceTeams === undefined ? true : Boolean(obj.autoBalanceTeams),
    botDifficulty,
    enforceLoadout: Boolean(obj.enforceLoadout),
  };
}

export function normalizeAngleRad(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.atan2(Math.sin(val), Math.cos(val));
}

export function validateInputPayload(raw: unknown): PlayerInputPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (!isFiniteNumber(obj.seq) || obj.seq < 0) return null;
  if (!isFiniteNumber(obj.dt)) return null;
  if (!isFiniteNumber(obj.forward) || !isFiniteNumber(obj.right)) return null;
  if (!isFiniteNumber(obj.yaw) || !isFiniteNumber(obj.pitch)) return null;

  return {
    seq: Math.floor(obj.seq),
    dt: clampNumber(obj.dt, 0.001, 0.05),
    forward: clampNumber(obj.forward, -1, 1),
    right: clampNumber(obj.right, -1, 1),
    jump: Boolean(obj.jump),
    sprint: Boolean(obj.sprint),
    crouch: Boolean(obj.crouch),
    slide: Boolean(obj.slide),
    ads: Boolean(obj.ads),
    yaw: normalizeAngleRad(obj.yaw),
    pitch: clampNumber(obj.pitch, -Math.PI / 2 + 0.02, Math.PI / 2 - 0.02),
  };
}

export function validateFirePayload(raw: unknown): PlayerFirePayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (!isFiniteNumber(obj.seq) || obj.seq < 0) return null;
  if (!isValidWeaponId(obj.weaponId)) return null;

  const aim = obj.aimDir as Record<string, unknown> | undefined;
  if (!aim || typeof aim !== 'object') return null;
  if (!isFiniteNumber(aim.x) || !isFiniteNumber(aim.y) || !isFiniteNumber(aim.z)) {
    return null;
  }

  const len = Math.hypot(aim.x, aim.y, aim.z);
  if (len < 1e-4 || len > 100) return null;

  let origin: { x: number; y: number; z: number } | undefined;
  const rawOrigin = obj.origin as Record<string, unknown> | undefined;
  if (
    rawOrigin &&
    typeof rawOrigin === 'object' &&
    isFiniteNumber(rawOrigin.x) &&
    isFiniteNumber(rawOrigin.y) &&
    isFiniteNumber(rawOrigin.z)
  ) {
    origin = {
      x: clampNumber(rawOrigin.x, -120, 120),
      y: clampNumber(rawOrigin.y, -5, 40),
      z: clampNumber(rawOrigin.z, -120, 120),
    };
  }

  let targetHints: PlayerFirePayload['targetHints'];
  if (Array.isArray(obj.targetHints)) {
    targetHints = [];
    for (const item of obj.targetHints.slice(0, 16)) {
      if (!item || typeof item !== 'object') continue;
      const h = item as Record<string, unknown>;
      const pos = h.position as Record<string, unknown> | undefined;
      if (
        typeof h.id === 'string' &&
        pos &&
        typeof pos === 'object' &&
        isFiniteNumber(pos.x) &&
        isFiniteNumber(pos.y) &&
        isFiniteNumber(pos.z)
      ) {
        const stanceVal =
          h.stance === 'crouching' || h.stance === 'sliding' ? h.stance : 'standing';
        targetHints.push({
          id: h.id,
          position: {
            x: clampNumber(pos.x, -120, 120),
            y: clampNumber(pos.y, -5, 40),
            z: clampNumber(pos.z, -120, 120),
          },
          stance: stanceVal as PlayerFirePayload['targetHints'] extends Array<infer U>
            ? U extends { stance: infer S }
              ? S
              : never
            : never,
        });
      }
    }
  }

  return {
    seq: Math.floor(obj.seq),
    weaponId: obj.weaponId,
    aimDir: {
      x: aim.x / len,
      y: aim.y / len,
      z: aim.z / len,
    },
    origin,
    targetHints,
    isAds: Boolean(obj.isAds),
    clientTimestamp: isFiniteNumber(obj.clientTimestamp) ? obj.clientTimestamp : Date.now(),
  };
}
