import { WeaponId } from '../../shared/weapons';

export type CelebrationKind =
  | 'level_up'
  | 'rank_promotion'
  | 'mission_complete'
  | 'weapon_unlock'
  | 'skin_unlock'
  | 'operator_unlock'
  | 'achievement'
  | 'purchase'
  | 'redeem_code'
  | 'gift'
  | 'crate_reward';

export interface CelebrationEvent {
  /** Stable authoritative deduplication key (e.g. "lvl:12", "mission:daily_1", "unlock:skin_id") */
  eventKey: string;
  kind: CelebrationKind;
  badge: string;
  title: string;
  subtitle: string;
  rewardText: string;
  oldLevel?: number;
  newLevel?: number;
  levelsGained?: number;
  xpEarned?: number;
  creditsEarned?: number;
  diamondsEarned?: number;
  cosmeticId?: string;
  weaponId?: WeaponId;
  isCharacterSuit?: boolean;
  rarity?: 'common' | 'rare' | 'epic' | 'legendary' | 'ultra_legendary' | 'mythic';
  /** Preview events from Animation Lab never mutate progression or deduplication history */
  isPreviewOnly?: boolean;
}

const CELEBRATION_PRIORITY: Record<CelebrationKind, number> = {
  level_up: 100,
  rank_promotion: 95,
  operator_unlock: 90,
  weapon_unlock: 85,
  skin_unlock: 80,
  mission_complete: 75,
  crate_reward: 70,
  gift: 65,
  redeem_code: 60,
  purchase: 55,
  achievement: 50,
};

const STORAGE_KEY = 'oz_seen_celebration_keys_v1';

export function getRankTierForLevel(level: number): string {
  if (level >= 250) return 'SOVEREIGN APEX';
  if (level >= 150) return 'MYTHIC COMMANDER';
  if (level >= 80) return 'VANGUARD ELITE';
  if (level >= 40) return 'TACTICAL VETERAN';
  if (level >= 15) return 'STRIKE SPECIALIST';
  return 'FIELD OPERATIVE';
}

export function loadSeenCelebrationKeys(): Set<string> {
  if (typeof window === 'undefined') return new Set<string>();
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set<string>();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set<string>(parsed.filter((k): k is string => typeof k === 'string'));
    }
  } catch {
    // ignore storage errors
  }
  return new Set<string>();
}

export function saveSeenCelebrationKeys(keys: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = Array.from(keys).slice(-120);
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

export interface CelebrationQueueState {
  active: CelebrationEvent | null;
  pending: CelebrationEvent[];
  seenKeys: Set<string>;
}

export function createCelebrationQueueState(initialSeen?: Iterable<string>): CelebrationQueueState {
  return {
    active: null,
    pending: [],
    seenKeys: new Set<string>(initialSeen ?? []),
  };
}

/**
 * Enqueues one or more confirmed progression/reward events in strict priority order.
 * - Real events are deduplicated against seenKeys, active, and pending.
 * - Preview events (isPreviewOnly: true) bypass seenKeys and never pollute real history.
 */
export function enqueueCelebrationEvents(
  state: CelebrationQueueState,
  incoming: CelebrationEvent[]
): CelebrationQueueState {
  if (incoming.length === 0) return state;

  const nextSeen = new Set<string>(state.seenKeys);
  const existingKeys = new Set<string>();
  if (state.active && !state.active.isPreviewOnly) existingKeys.add(state.active.eventKey);
  for (const item of state.pending) {
    if (!item.isPreviewOnly) existingKeys.add(item.eventKey);
  }

  const accepted: CelebrationEvent[] = [];
  for (const ev of incoming) {
    if (!ev.isPreviewOnly) {
      if (nextSeen.has(ev.eventKey) || existingKeys.has(ev.eventKey)) {
        continue;
      }
      nextSeen.add(ev.eventKey);
      existingKeys.add(ev.eventKey);
    }
    accepted.push(ev);
  }

  if (accepted.length === 0) return state;

  // Preview events preempt immediately so Animation Lab buttons always respond right away
  const previewEvent = accepted.find((e) => e.isPreviewOnly);
  if (previewEvent) {
    const restReal = accepted.filter((e) => !e.isPreviewOnly);
    const mergedPending = [...state.pending, ...restReal].sort(
      (a, b) => (CELEBRATION_PRIORITY[b.kind] ?? 0) - (CELEBRATION_PRIORITY[a.kind] ?? 0)
    );
    return {
      active: previewEvent,
      pending: mergedPending,
      seenKeys: nextSeen,
    };
  }

  const combined = [...state.pending, ...accepted].sort(
    (a, b) => (CELEBRATION_PRIORITY[b.kind] ?? 0) - (CELEBRATION_PRIORITY[a.kind] ?? 0)
  );

  if (!state.active) {
    const [first, ...rest] = combined;
    return {
      active: first ?? null,
      pending: rest,
      seenKeys: nextSeen,
    };
  }

  return {
    active: state.active,
    pending: combined,
    seenKeys: nextSeen,
  };
}

export function acknowledgeActiveCelebration(state: CelebrationQueueState): CelebrationQueueState {
  if (state.pending.length === 0) {
    return {
      ...state,
      active: null,
    };
  }
  const [next, ...rest] = state.pending;
  return {
    ...state,
    active: next,
    pending: rest,
  };
}

/**
 * Builds a level-up celebration event for single or multi-level jumps.
 */
export function buildLevelUpCelebrationEvent(
  oldLevel: number,
  newLevel: number,
  isPreviewOnly = false
): CelebrationEvent {
  const levelsGained = Math.max(1, newLevel - oldLevel);
  const oldTier = getRankTierForLevel(oldLevel);
  const newTier = getRankTierForLevel(newLevel);
  const tierPromoted = newTier !== oldTier;
  return {
    eventKey: isPreviewOnly ? `preview:lvl:${newLevel}:${Date.now()}` : `lvl:${oldLevel}->${newLevel}`,
    kind: 'level_up',
    badge: isPreviewOnly
      ? 'SAFE ANIMATION PREVIEW · ZERO XP/LEVEL MUTATION'
      : tierPromoted
        ? `TIER PROMOTION · ${newTier}`
        : levelsGained > 1
          ? `MULTI-LEVEL PROMOTION · +${levelsGained} LEVELS`
          : 'PROMOTION CONFIRMED · AUTHORITATIVE PROGRESSION',
    title: `LEVEL ${newLevel} REACHED`,
    subtitle:
      levelsGained > 1
        ? `Operative advanced ${levelsGained} levels (${oldLevel} → ${newLevel}) · ${newTier}`
        : `Operative rank advanced from Level ${oldLevel} → Level ${newLevel} · ${newTier}`,
    rewardText: tierPromoted
      ? `NEW STANDING: ${newTier} UNLOCKED`
      : `CAREER LEVEL ${newLevel} CONFIRMED · ${newTier}`,
    oldLevel,
    newLevel,
    levelsGained,
    isPreviewOnly,
  };
}
