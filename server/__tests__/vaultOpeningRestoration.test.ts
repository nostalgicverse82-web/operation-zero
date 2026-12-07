import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONGRATS_CHAR_INTERVAL_MS,
  CONGRATS_STAGE_DURATION_MS,
  CONGRATULATIONS_CHARS,
  CONGRATULATIONS_TEXT,
  CRATE_OPENING_STAGE_DURATION_MS,
  createInitialVaultReplayState,
  getCongratsVisibleLetterCount,
  getCongratsVisibleString,
  getCrateMechanicalPhase,
  resolveVaultStageFromElapsed,
  triggerVisualOnlyReplay,
} from '../../src/ui/crateOpeningTimeline';

describe('Five-Weapon Vault Opening Restoration — Stage 1, 2, 3, 4 Timeline & Replay', () => {
  it('progresses sequentially through all 5 mechanical phases during Stage 1 (3D Crate Opening)', () => {
    const arrival = getCrateMechanicalPhase(0);
    assert.equal(arrival.phase, 'arrival');
    assert.equal(arrival.label, 'VAULT DEPLOYING');
    assert.equal(arrival.overallProgress, 0);

    const charging = getCrateMechanicalPhase(1000);
    assert.equal(charging.phase, 'charging');
    assert.equal(charging.label, 'ENERGY CORE CHARGING');
    assert.ok(charging.phaseProgress > 0 && charging.phaseProgress < 1);

    const unlocking = getCrateMechanicalPhase(1900);
    assert.equal(unlocking.phase, 'unlocking');
    assert.equal(unlocking.label, 'MECHANICAL LOCKS RELEASING');

    const opening = getCrateMechanicalPhase(2900);
    assert.equal(opening.phase, 'opening');
    assert.equal(opening.label, 'VAULT UNSEALING');

    const emerging = getCrateMechanicalPhase(3900);
    assert.equal(emerging.phase, 'emerging');
    assert.equal(emerging.label, 'REWARD EMERGING');

    const end = getCrateMechanicalPhase(CRATE_OPENING_STAGE_DURATION_MS + 500);
    assert.equal(end.phase, 'emerging');
    assert.equal(end.phaseProgress, 1);
    assert.equal(end.overallProgress, 1);
  });

  it('reveals CONGRATULATIONS! strictly letter by letter (never all at once)', () => {
    assert.equal(CONGRATULATIONS_TEXT, 'CONGRATULATIONS!');
    assert.equal(CONGRATULATIONS_CHARS.length, 16);

    // At 0ms, only the very first letter 'C' is visible — NEVER the full word immediately
    assert.equal(getCongratsVisibleLetterCount(0), 1);
    assert.equal(getCongratsVisibleString(0), 'C');

    // Step through each individual character cadence
    const expectedPrefixes = [
      'C',
      'CO',
      'CON',
      'CONG',
      'CONGR',
      'CONGRA',
      'CONGRAT',
      'CONGRATU',
      'CONGRATUL',
      'CONGRATULA',
      'CONGRATULAT',
      'CONGRATULATI',
      'CONGRATULATIO',
      'CONGRATULATION',
      'CONGRATULATIONS',
      'CONGRATULATIONS!',
    ];

    for (let i = 0; i < expectedPrefixes.length; i++) {
      const t = i * CONGRATS_CHAR_INTERVAL_MS + 5;
      assert.equal(getCongratsVisibleLetterCount(t), i + 1);
      assert.equal(getCongratsVisibleString(t), expectedPrefixes[i]);
    }

    // Holds complete string until stage end
    assert.equal(getCongratsVisibleLetterCount(CONGRATS_STAGE_DURATION_MS), 16);
    assert.equal(getCongratsVisibleString(CONGRATS_STAGE_DURATION_MS), 'CONGRATULATIONS!');
  });

  it('enforces exact stage order: Stage 1 (crate_opening) -> Stage 2 (congratulations) -> Stage 3/4 (reveal)', () => {
    // Stage 1: Crate Opening
    const s1 = resolveVaultStageFromElapsed(1200);
    assert.equal(s1.stage, 'crate_opening');
    assert.equal(s1.stageElapsedMs, 1200);

    // Boundary right before Stage 2
    const s1End = resolveVaultStageFromElapsed(CRATE_OPENING_STAGE_DURATION_MS - 1);
    assert.equal(s1End.stage, 'crate_opening');

    // Stage 2: Congratulations starts ONLY after crate has opened
    const s2Start = resolveVaultStageFromElapsed(CRATE_OPENING_STAGE_DURATION_MS);
    assert.equal(s2Start.stage, 'congratulations');
    assert.equal(s2Start.stageElapsedMs, 0);
    assert.equal(getCongratsVisibleString(s2Start.stageElapsedMs), 'C');

    // Stage 2 mid-reveal
    const s2Mid = resolveVaultStageFromElapsed(
      CRATE_OPENING_STAGE_DURATION_MS + 5 * CONGRATS_CHAR_INTERVAL_MS + 10
    );
    assert.equal(s2Mid.stage, 'congratulations');
    assert.equal(getCongratsVisibleString(s2Mid.stageElapsedMs), 'CONGRA');

    // Stage 3/4: Fullscreen 3D Reward Reveal starts ONLY after Congratulations completes
    const s3 = resolveVaultStageFromElapsed(
      CRATE_OPENING_STAGE_DURATION_MS + CONGRATS_STAGE_DURATION_MS
    );
    assert.equal(s3.stage, 'reveal');
    assert.equal(s3.stageElapsedMs, 0);

    const s4 = resolveVaultStageFromElapsed(
      CRATE_OPENING_STAGE_DURATION_MS + CONGRATS_STAGE_DURATION_MS + 8000
    );
    assert.equal(s4.stage, 'reveal');
    assert.equal(s4.stageElapsedMs, 8000);
  });

  it('guarantees visual-only Replay restarts Stage 1 -> 2 -> 3 without generating a duplicate reward', () => {
    const initial = createInitialVaultReplayState('tx_vault_001', 'skin_m416_vanguard_sovereign');
    assert.equal(initial.stage, 'crate_opening');
    assert.equal(initial.replayNonce, 0);
    assert.equal(initial.serverGrantsTriggered, 1);

    // Simulate reaching Stage 3/4 Reveal, then clicking Replay three times
    const afterReveal = { ...initial, stage: 'reveal' as const };
    const replay1 = triggerVisualOnlyReplay(afterReveal);
    assert.equal(replay1.stage, 'crate_opening');
    assert.equal(replay1.replayNonce, 1);
    assert.equal(replay1.awardedTransactionId, 'tx_vault_001');
    assert.equal(replay1.wonItem, 'skin_m416_vanguard_sovereign');
    assert.equal(replay1.serverGrantsTriggered, 1);

    const replay2 = triggerVisualOnlyReplay({ ...replay1, stage: 'reveal' });
    const replay3 = triggerVisualOnlyReplay({ ...replay2, stage: 'congratulations' });
    assert.equal(replay3.stage, 'crate_opening');
    assert.equal(replay3.replayNonce, 3);
    assert.equal(replay3.awardedTransactionId, 'tx_vault_001');
    assert.equal(replay3.wonItem, 'skin_m416_vanguard_sovereign');
    assert.equal(replay3.serverGrantsTriggered, 1);
  });
});
