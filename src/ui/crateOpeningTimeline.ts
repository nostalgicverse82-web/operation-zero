/**
 * Pure, deterministic state and timing engine for the 4-stage Five-Weapon Vault / Supply Crate
 * opening sequence. Decoupled from DOM/WebGL so it can be unit-tested cleanly via node:test.
 */

export type VaultRewardStage = 'crate_opening' | 'congratulations' | 'reveal';

export type CrateMechanicalPhase =
  | 'arrival'
  | 'charging'
  | 'unlocking'
  | 'opening'
  | 'emerging';

export const CONGRATULATIONS_TEXT = 'CONGRATULATIONS!';
export const CONGRATULATIONS_CHARS: readonly string[] = CONGRATULATIONS_TEXT.split('');

/** Per-character reveal cadence (85ms => 16 chars in 1,360ms, followed by 840ms luminous hold) */
export const CONGRATS_CHAR_INTERVAL_MS = 85;
export const CONGRATS_HOLD_AFTER_LAST_CHAR_MS = 840;
export const CONGRATS_STAGE_DURATION_MS =
  CONGRATULATIONS_CHARS.length * CONGRATS_CHAR_INTERVAL_MS + CONGRATS_HOLD_AFTER_LAST_CHAR_MS;

/** Total Stage 1 3D Crate Opening duration across all 5 mechanical sub-phases */
export const CRATE_PHASE_THRESHOLDS_MS = {
  arrivalEnd: 850,
  chargingEnd: 1850,
  unlockingEnd: 2750,
  openingEnd: 3650,
  emergingEnd: 4400,
} as const;

export const CRATE_OPENING_STAGE_DURATION_MS = CRATE_PHASE_THRESHOLDS_MS.emergingEnd;

export interface CratePhaseTelemetry {
  phase: CrateMechanicalPhase;
  phaseProgress: number; // 0..1 within current mechanical sub-phase
  overallProgress: number; // 0..1 across full Stage 1
  label: string;
}

export function getCrateMechanicalPhase(elapsedMs: number): CratePhaseTelemetry {
  const t = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
  const { arrivalEnd, chargingEnd, unlockingEnd, openingEnd, emergingEnd } =
    CRATE_PHASE_THRESHOLDS_MS;
  const overallProgress = Math.min(1, t / emergingEnd);

  if (t < arrivalEnd) {
    return {
      phase: 'arrival',
      phaseProgress: Math.min(1, t / arrivalEnd),
      overallProgress,
      label: 'VAULT DEPLOYING',
    };
  }
  if (t < chargingEnd) {
    return {
      phase: 'charging',
      phaseProgress: Math.min(1, (t - arrivalEnd) / (chargingEnd - arrivalEnd)),
      overallProgress,
      label: 'ENERGY CORE CHARGING',
    };
  }
  if (t < unlockingEnd) {
    return {
      phase: 'unlocking',
      phaseProgress: Math.min(1, (t - chargingEnd) / (unlockingEnd - chargingEnd)),
      overallProgress,
      label: 'MECHANICAL LOCKS RELEASING',
    };
  }
  if (t < openingEnd) {
    return {
      phase: 'opening',
      phaseProgress: Math.min(1, (t - unlockingEnd) / (openingEnd - unlockingEnd)),
      overallProgress,
      label: 'VAULT UNSEALING',
    };
  }
  return {
    phase: 'emerging',
    phaseProgress: Math.min(1, (t - openingEnd) / Math.max(1, emergingEnd - openingEnd)),
    overallProgress,
    label: 'REWARD EMERGING',
  };
}

/**
 * Returns how many individual characters of "CONGRATULATIONS!" should be visible at `stageElapsedMs`.
 * Starts at 1 immediately on entering Stage 2 (0ms -> "C", 85ms -> "CO", ..., 1275ms -> "CONGRATULATIONS!").
 */
export function getCongratsVisibleLetterCount(stageElapsedMs: number): number {
  if (!Number.isFinite(stageElapsedMs) || stageElapsedMs < 0) return 0;
  const count = Math.floor(stageElapsedMs / CONGRATS_CHAR_INTERVAL_MS) + 1;
  return Math.max(0, Math.min(CONGRATULATIONS_CHARS.length, count));
}

export function getCongratsVisibleString(stageElapsedMs: number): string {
  return CONGRATULATIONS_TEXT.slice(0, getCongratsVisibleLetterCount(stageElapsedMs));
}

export function isCongratsComplete(stageElapsedMs: number): boolean {
  return getCongratsVisibleLetterCount(stageElapsedMs) >= CONGRATULATIONS_CHARS.length;
}

export function resolveVaultStageFromElapsed(totalElapsedMs: number): {
  stage: VaultRewardStage;
  stageElapsedMs: number;
} {
  const t = Math.max(0, Number.isFinite(totalElapsedMs) ? totalElapsedMs : 0);
  if (t < CRATE_OPENING_STAGE_DURATION_MS) {
    return { stage: 'crate_opening', stageElapsedMs: t };
  }
  const congratsElapsed = t - CRATE_OPENING_STAGE_DURATION_MS;
  if (congratsElapsed < CONGRATS_STAGE_DURATION_MS) {
    return { stage: 'congratulations', stageElapsedMs: congratsElapsed };
  }
  return {
    stage: 'reveal',
    stageElapsedMs: congratsElapsed - CONGRATS_STAGE_DURATION_MS,
  };
}

/**
 * Pure visual-replay state reducer proving that replaying the animation resets the visual timeline
 * back to Stage 1 ('crate_opening') without altering the server-authoritative wonItem or transactionId.
 */
export interface VaultReplayState<TReward> {
  stage: VaultRewardStage;
  replayNonce: number;
  awardedTransactionId: string;
  wonItem: TReward;
  serverGrantsTriggered: number;
}

export function createInitialVaultReplayState<TReward>(
  transactionId: string,
  wonItem: TReward
): VaultReplayState<TReward> {
  return {
    stage: 'crate_opening',
    replayNonce: 0,
    awardedTransactionId: transactionId,
    wonItem,
    serverGrantsTriggered: 1,
  };
}

export function triggerVisualOnlyReplay<TReward>(
  prev: VaultReplayState<TReward>
): VaultReplayState<TReward> {
  return {
    ...prev,
    stage: 'crate_opening',
    replayNonce: prev.replayNonce + 1,
    // Strictly preserve server-authoritative grant count and awarded reward
    awardedTransactionId: prev.awardedTransactionId,
    wonItem: prev.wonItem,
    serverGrantsTriggered: prev.serverGrantsTriggered,
  };
}
