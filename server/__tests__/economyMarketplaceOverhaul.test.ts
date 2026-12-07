import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GameMode } from '../../shared/constants';
import {
  computeCrateLiveOdds,
  DEFAULT_ECONOMY_REWARD_CONFIG,
  FIVE_WEAPON_VAULT_PRICE_DIAMONDS,
  FOUNDERS_100_CATEGORIES,
  SPECIAL_SKIN_MAX_DIAMONDS,
  SPECIAL_SKIN_MIN_DIAMONDS,
  validateEconomyRewardConfig,
  validateSpecialSkinDiamondPrice,
  validateSupplyCrateDefinition,
} from '../../shared/economy';
import { NEON_FOUNDRY_MAP } from '../../shared/mapData';
import { WEAPONS } from '../../shared/weapons';
import { COSMETIC_CATALOG, ProgressionManager } from '../../src/progression/ProgressionManager';
import { computeVisibleTeamNameplates, TEAM_VISUAL_PALETTES } from '../../src/world/TeamNameplates';
import { EconomyManager } from '../EconomyManager';

function makeTempEconomyFile(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oz-econ-overhaul-'));
  return path.join(dir, 'economy.json');
}

test('Phase B: All 92 Special (ultra_legendary) weapon skins enforce 6,000–10,000 Diamonds ONLY and never auto-unlock for free', () => {
  const ultraSkins = COSMETIC_CATALOG.filter(
    (c) => c.category === 'weapon_skin' && c.rarity === 'ultra_legendary'
  );
  assert.equal(ultraSkins.length, 92, 'Expected exactly 92 Special/Ultra Legendary weapon skins');

  for (const skin of ultraSkins) {
    assert.equal(skin.creditCost, 0, `${skin.id} must not have an N-Coin price`);
    assert.equal(skin.currencyMode, 'diamonds', `${skin.id} must be diamonds-only`);
    const dia = skin.diamondCost ?? 0;
    assert.ok(
      dia >= SPECIAL_SKIN_MIN_DIAMONDS && dia <= SPECIAL_SKIN_MAX_DIAMONDS,
      `${skin.id} diamond price ${dia} must be within [${SPECIAL_SKIN_MIN_DIAMONDS}, ${SPECIAL_SKIN_MAX_DIAMONDS}]`
    );
  }

  // Verify fresh guest profile NEVER auto-unlocks any Diamond-only Special skin
  const fresh = ProgressionManager.load();
  const leakedUltra = ultraSkins.filter((s) => fresh.unlockedCosmetics.includes(s.id));
  assert.equal(leakedUltra.length, 0, 'Diamond-only Special skins must NEVER auto-unlock for free');
});

test('Phase A.1: Training Range grants 0 on body kill, +10 N-Coins on headshot, NEVER Diamonds, and blocks duplicate spawns/invalid sessions', () => {
  const storePath = makeTempEconomyFile();
  const econ = new EconomyManager(storePath);
  const playerId = 'player_training_1';
  const w0 = econ.getOrCreateWallet(playerId);
  const startCoins = w0.credits;
  const startDiamonds = w0.diamonds;

  const session = econ.startTrainingSession(playerId);
  assert.ok(session.sessionId);

  // Body kill = 0 N-Coins, 0 Diamonds
  const bodyRes = econ.reportTrainingElimination({
    playerId,
    sessionId: session.sessionId,
    botSpawnId: 'bot_1_spawn_1',
    killEventId: 'ke_body_1',
    isHeadshot: false,
  });
  assert.equal(bodyRes.ok, true);
  assert.equal(bodyRes.coinsGranted, 0);
  assert.equal(bodyRes.diamondsGranted, 0);

  // Confirmed headshot (on fresh trainee so minKillIntervalMs doesn't conflate instant 0ms test call) = +10 N-Coins, 0 Diamonds
  const hsPid = 'player_training_hs';
  const hsSession = econ.startTrainingSession(hsPid);
  const hsStartCoins = econ.getOrCreateWallet(hsPid).credits;
  const hsStartDiamonds = econ.getOrCreateWallet(hsPid).diamonds;
  const hsRes = econ.reportTrainingElimination({
    playerId: hsPid,
    sessionId: hsSession.sessionId,
    botSpawnId: 'bot_1_spawn_2',
    killEventId: 'ke_hs_1',
    isHeadshot: true,
  });
  assert.equal(hsRes.ok, true);
  assert.equal(hsRes.coinsGranted, 10);
  assert.equal(hsRes.diamondsGranted, 0);

  // Duplicate botSpawnId rejected
  const dupSpawn = econ.reportTrainingElimination({
    playerId: hsPid,
    sessionId: hsSession.sessionId,
    botSpawnId: 'bot_1_spawn_2',
    killEventId: 'ke_hs_dup_spawn',
    isHeadshot: true,
  });
  assert.equal(dupSpawn.ok, false);
  assert.equal(dupSpawn.status, 'duplicate_event');
  assert.equal(dupSpawn.coinsGranted, 0);

  // Invalid session rejected
  const badSess = econ.reportTrainingElimination({
    playerId: hsPid,
    sessionId: 'forged_session_id',
    botSpawnId: 'bot_99_spawn_1',
    killEventId: 'ke_forged',
    isHeadshot: true,
  });
  assert.equal(badSess.ok, false);
  assert.equal(badSess.status, 'invalid_session');
  assert.equal(badSess.coinsGranted, 0);

  // 150 Training headshots (with generous daily cap) NEVER mint a single Diamond
  const upd = econ.updateRewardConfig(
    {
      ...econ.getRewardConfig(),
      dailyLimits: {
        ...econ.getRewardConfig().dailyLimits,
        trainingMaxCoinsPerDay: 50_000,
      },
    },
    'Owner'
  );
  assert.equal(upd.ok, true);

  let totalTrainingDiamonds = 0;
  let totalTrainingCoins = 0;
  for (let i = 0; i < 150; i++) {
    const r = econ.processEliminationReward({
      playerId: hsPid,
      matchId: hsSession.sessionId,
      environment: 'training',
      botDifficulty: 'easy',
      isHeadshot: true,
      botSpawnId: `bot_loop_${i}`,
      killEventId: `ke_loop_${i}`,
      victimIsBot: true,
      skipRateLimitForBatchTest: true,
    });
    totalTrainingDiamonds += r.diamondsGranted;
    totalTrainingCoins += r.coinsGranted;
  }
  assert.equal(totalTrainingDiamonds, 0, 'Training Range MUST NEVER grant Diamonds');
  assert.equal(totalTrainingCoins, 1500, '150 Training headshots should grant 1,500 N-Coins');
  const wEnd = econ.getOrCreateWallet(hsPid);
  assert.equal(wEnd.credits, hsStartCoins + 10 + 1500);
  assert.equal(wEnd.diamonds, hsStartDiamonds);
  assert.equal(econ.getOrCreateWallet(playerId).credits, startCoins);
  assert.equal(econ.getOrCreateWallet(playerId).diamonds, startDiamonds);
});

test('Phase A.2 & A.3: Normal Bot & Expert Bot match rewards, 75%/25% headshot distribution, and anti-spoof rejection', () => {
  const storePath = makeTempEconomyFile();
  const econ = new EconomyManager(storePath);
  const pid = 'player_bot_tester';
  econ.getOrCreateWallet(pid);

  // Normal Bot body kill = +10 N-Coins
  const nBody = econ.processEliminationReward({
    playerId: pid,
    matchId: 'match_nb_1',
    environment: 'normal_bot',
    isHeadshot: false,
    botDifficulty: 'normal',
    botSpawnId: 'nb_sp_1',
    killEventId: 'nb_body_1',
    victimIsBot: true,
    skipRateLimitForBatchTest: true,
  });
  assert.equal(nBody.ok, true);
  assert.equal(nBody.coinsGranted, 10);
  assert.equal(nBody.diamondsGranted, 0);

  // Normal Bot headshot rolling <= 0.75 → +10 base + 50 bonus = +60 N-Coins, 0 Diamonds
  const nHsCoins = econ.processEliminationReward({
    playerId: pid,
    matchId: 'match_nb_1',
    environment: 'normal_bot',
    isHeadshot: true,
    botDifficulty: 'normal',
    botSpawnId: 'nb_sp_2',
    killEventId: 'nb_hs_coins',
    victimIsBot: true,
    skipRateLimitForBatchTest: true,
    rngRoll01: 0.15,
  });
  assert.equal(nHsCoins.ok, true);
  assert.equal(nHsCoins.coinsGranted, 60);
  assert.equal(nHsCoins.diamondsGranted, 0);
  assert.equal(nHsCoins.bonusType, 'bonus_coins');

  // Normal Bot headshot rolling > 0.75 → +10 N-Coins + 5 Diamonds
  const nHsDia = econ.processEliminationReward({
    playerId: pid,
    matchId: 'match_nb_1',
    environment: 'normal_bot',
    isHeadshot: true,
    botDifficulty: 'normal',
    botSpawnId: 'nb_sp_3',
    killEventId: 'nb_hs_dia',
    victimIsBot: true,
    skipRateLimitForBatchTest: true,
    rngRoll01: 0.85,
  });
  assert.equal(nHsDia.ok, true);
  assert.equal(nHsDia.coinsGranted, 10);
  assert.equal(nHsDia.diamondsGranted, 5);
  assert.equal(nHsDia.bonusType, 'rare_diamonds');

  // Expert Bot body kill = +100 N-Coins
  const eBody = econ.processEliminationReward({
    playerId: pid,
    matchId: 'match_eb_1',
    environment: 'expert_bot',
    isHeadshot: false,
    botDifficulty: 'expert',
    botSpawnId: 'eb_sp_1',
    killEventId: 'eb_body_1',
    victimIsBot: true,
    skipRateLimitForBatchTest: true,
  });
  assert.equal(eBody.ok, true);
  assert.equal(eBody.coinsGranted, 100);
  assert.equal(eBody.diamondsGranted, 0);

  // Expert Bot headshot coins branch → +100 base + 100 bonus = +200 N-Coins
  const eHsCoins = econ.processEliminationReward({
    playerId: pid,
    matchId: 'match_eb_1',
    environment: 'expert_bot',
    isHeadshot: true,
    botDifficulty: 'expert',
    botSpawnId: 'eb_sp_2',
    killEventId: 'eb_hs_coins',
    victimIsBot: true,
    skipRateLimitForBatchTest: true,
    rngRoll01: 0.4,
  });
  assert.equal(eHsCoins.coinsGranted, 200);
  assert.equal(eHsCoins.diamondsGranted, 0);
  assert.equal(eHsCoins.bonusType, 'bonus_coins');

  // Expert Bot headshot diamond branch → +100 N-Coins + 10 Diamonds
  const eHsDia = econ.processEliminationReward({
    playerId: pid,
    matchId: 'match_eb_1',
    environment: 'expert_bot',
    isHeadshot: true,
    botDifficulty: 'expert',
    botSpawnId: 'eb_sp_3',
    killEventId: 'eb_hs_dia',
    victimIsBot: true,
    skipRateLimitForBatchTest: true,
    rngRoll01: 0.92,
  });
  assert.equal(eHsDia.coinsGranted, 100);
  assert.equal(eHsDia.diamondsGranted, 10);
  assert.equal(eHsDia.bonusType, 'rare_diamonds');

  // Anti-spoof: claiming expert_bot when server-known botDifficulty is 'easy' MUST FAIL
  const spoofAttempt = econ.processEliminationReward({
    playerId: pid,
    matchId: 'match_eb_1',
    environment: 'expert_bot',
    isHeadshot: true,
    botDifficulty: 'easy',
    botSpawnId: 'eb_sp_spoof',
    killEventId: 'eb_spoof_1',
    victimIsBot: true,
    skipRateLimitForBatchTest: true,
  });
  assert.equal(spoofAttempt.ok, false);
  assert.equal(spoofAttempt.status, 'difficulty_mismatch');
  assert.equal(spoofAttempt.coinsGranted, 0);
  assert.equal(spoofAttempt.diamondsGranted, 0);

  // Large-sample statistical check (4,000 rolls) verifying ~75% coins / ~25% diamonds
  econ.updateRewardConfig(
    {
      ...econ.getRewardConfig(),
      dailyLimits: {
        ...econ.getRewardConfig().dailyLimits,
        aiMatchMaxCoinsPerDay: 10_000_000,
        aiMatchMaxDiamondsPerDay: 1_000_000,
      },
    },
    'Owner'
  );
  let coinBonusCount = 0;
  let diaBonusCount = 0;
  let seed = 123456789;
  const lcg = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const N = 4000;
  for (let i = 0; i < N; i++) {
    const r = econ.processEliminationReward({
      playerId: pid,
      matchId: 'match_stat_1',
      environment: 'normal_bot',
      isHeadshot: true,
      botDifficulty: 'normal',
      botSpawnId: `stat_sp_${i}`,
      killEventId: `stat_nb_${i}`,
      victimIsBot: true,
      skipRateLimitForBatchTest: true,
      rngRoll01: lcg(),
    });
    if (r.bonusType === 'bonus_coins') coinBonusCount += 1;
    if (r.bonusType === 'rare_diamonds') diaBonusCount += 1;
  }
  const coinPct = (coinBonusCount / N) * 100;
  const diaPct = (diaBonusCount / N) * 100;
  assert.ok(coinPct > 72 && coinPct < 78, `Expected ~75% coin bonus, got ${coinPct.toFixed(2)}%`);
  assert.ok(diaPct > 22 && diaPct < 28, `Expected ~25% diamond bonus, got ${diaPct.toFixed(2)}%`);
});

test('Phase A.4: Daily limits & anti-farming burst rate limits enforce economy safety', () => {
  const storePath = makeTempEconomyFile();
  const econ = new EconomyManager(storePath);
  const pid = 'player_cap_1';
  econ.getOrCreateWallet(pid);

  econ.updateRewardConfig(
    {
      ...econ.getRewardConfig(),
      dailyLimits: {
        ...econ.getRewardConfig().dailyLimits,
        aiMatchMaxCoinsPerDay: 30,
        aiMatchMaxDiamondsPerDay: 5,
      },
    },
    'Owner'
  );

  // 3 normal body kills = 30 N-Coins (hits cap)
  for (let i = 0; i < 3; i++) {
    const r = econ.processEliminationReward({
      playerId: pid,
      matchId: 'match_cap_1',
      environment: 'normal_bot',
      isHeadshot: false,
      botDifficulty: 'normal',
      botSpawnId: `cap_sp_${i}`,
      killEventId: `cap_${i}`,
      victimIsBot: true,
      skipRateLimitForBatchTest: true,
    });
    assert.equal(r.coinsGranted, 10);
  }
  const capped = econ.processEliminationReward({
    playerId: pid,
    matchId: 'match_cap_1',
    environment: 'normal_bot',
    isHeadshot: false,
    botDifficulty: 'normal',
    botSpawnId: 'cap_sp_over',
    killEventId: 'cap_over',
    victimIsBot: true,
    skipRateLimitForBatchTest: true,
  });
  assert.equal(capped.dailyLimitReached, true);
  assert.equal(capped.coinsGranted, 0);

  // Rate limit burst detection (>12 rapid kills inside sliding window)
  const burstPid = 'player_burst_1';
  econ.getOrCreateWallet(burstPid);
  econ.updateRewardConfig(
    {
      ...econ.getRewardConfig(),
      dailyLimits: { ...econ.getRewardConfig().dailyLimits, aiMatchMaxCoinsPerDay: 100_000 },
    },
    'Owner'
  );
  let rateLimitedCount = 0;
  for (let i = 0; i < 20; i++) {
    const r = econ.processEliminationReward({
      playerId: burstPid,
      matchId: 'match_burst_1',
      environment: 'normal_bot',
      isHeadshot: false,
      botDifficulty: 'normal',
      botSpawnId: `burst_sp_${i}`,
      killEventId: `burst_${i}`,
      victimIsBot: true,
    });
    if (!r.ok && r.status === 'rate_limited') rateLimitedCount += 1;
  }
  assert.ok(rateLimitedCount > 0, 'Rapid-fire farming burst must be rate-limited');
});

test('Phase B & E: Diamond-only Special skin purchases, N-Coin rejection, idempotency, and Owner override persistence', () => {
  const storePath = makeTempEconomyFile();
  const econ = new EconomyManager(storePath);
  const pid = 'player_buyer_1';
  const wallet = econ.getOrCreateWallet(pid);
  const skinId = 'ultra_m416_sovereign_plasma';
  const pricing = econ.getEffectiveItemPricing(skinId);
  assert.equal(pricing.currencyMode, 'diamonds');
  assert.ok(
    pricing.diamondCost >= SPECIAL_SKIN_MIN_DIAMONDS &&
      pricing.diamondCost <= SPECIAL_SKIN_MAX_DIAMONDS
  );

  // Give player tons of N-Coins but 0 Diamonds → N-Coin purchase MUST FAIL
  wallet.credits = 500_000;
  wallet.diamonds = 0;

  const ncoinAttempt = econ.purchaseOrEquipCosmetic({
    playerId: pid,
    cosmeticId: skinId,
    currency: 'coins',
    transactionId: 'tx_ncoin_reject',
  });
  assert.equal(ncoinAttempt.ok, false);
  assert.match(ncoinAttempt.message, /Diamond/i);

  // Insufficient Diamonds MUST FAIL
  const poorAttempt = econ.purchaseOrEquipCosmetic({
    playerId: pid,
    cosmeticId: skinId,
    currency: 'diamonds',
    transactionId: 'tx_poor_reject',
  });
  assert.equal(poorAttempt.ok, false);

  // Owner price override validation: rejects <6000, >10000, or coins mode; accepts 8,500 Diamonds
  assert.equal(validateSpecialSkinDiamondPrice(5500).ok, false);
  assert.equal(validateSpecialSkinDiamondPrice(12000).ok, false);
  assert.equal(validateSpecialSkinDiamondPrice(7500).ok, true);

  const badOverrideCoins = econ.setItemPriceOverride({
    itemId: skinId,
    costCoins: 500,
    costDiamonds: 7500,
    currencyMode: 'coins',
    updatedBy: 'owner_1',
  });
  assert.equal(badOverrideCoins.ok, false);

  const badOverrideLow = econ.setItemPriceOverride({
    itemId: skinId,
    costCoins: 0,
    costDiamonds: 5000,
    currencyMode: 'diamonds',
    updatedBy: 'owner_1',
  });
  assert.equal(badOverrideLow.ok, false);

  const goodOverride = econ.setItemPriceOverride({
    itemId: skinId,
    costCoins: 0,
    costDiamonds: 8500,
    currencyMode: 'diamonds',
    updatedBy: 'owner_1',
  });
  assert.equal(goodOverride.ok, true);

  // Restart persistence check: fresh EconomyManager instance reads 8,500 Diamonds override from disk
  const econReloaded = new EconomyManager(storePath);
  assert.equal(econReloaded.getEffectiveItemPricing(skinId).diamondCost, 8500);

  // Fund player with 10,000 Diamonds and purchase + replay idempotently
  const wReloaded = econReloaded.getOrCreateWallet(pid);
  wReloaded.diamonds = 10_000;

  const buy1 = econReloaded.purchaseOrEquipCosmetic({
    playerId: pid,
    cosmeticId: skinId,
    currency: 'diamonds',
    transactionId: 'tx_valid_ultra_1',
  });
  assert.equal(buy1.ok, true);
  assert.equal(buy1.wallet.diamonds, 1500);
  assert.ok(buy1.wallet.unlockedCosmetics.includes(skinId));

  // Replay with same transactionId must not charge again
  const buyReplay = econReloaded.purchaseOrEquipCosmetic({
    playerId: pid,
    cosmeticId: skinId,
    currency: 'diamonds',
    transactionId: 'tx_valid_ultra_1',
  });
  assert.equal(buyReplay.ok, true);
  assert.equal(buyReplay.wallet.diamonds, 1500);
});

test('Phase F & G: Five-Weapon Vault (3,000 Diamonds), dynamic owned-item odds redistribution, all-owned lock, and crate creator validation', () => {
  const storePath = makeTempEconomyFile();
  const econ = new EconomyManager(storePath);
  const vault = econ.listSupplyCrates().find((c) => c.crateId === 'crate_five_weapon_vault');
  assert.ok(vault, 'Five-Weapon Vault crate must be seeded');
  assert.equal(vault.priceDiamonds, FIVE_WEAPON_VAULT_PRICE_DIAMONDS);
  assert.equal(vault.currencyMode, 'diamonds');
  assert.equal(vault.items.length, 5);

  // Verify exact dynamic redistribution: 0 owned -> 20% each; 1 owned -> 25%; 2 -> 33.33%; 3 -> 50%; 4 -> 100%; 5 -> allOwned
  const ids = vault.items.map((i) => i.itemId);
  const checkOdds = (ownedCount: number, expectedPct: number) => {
    const res = computeCrateLiveOdds(vault, ids.slice(0, ownedCount));
    const unowned = res.itemsWithOdds.filter((e) => !e.owned);
    assert.equal(unowned.length, 5 - ownedCount);
    for (const u of unowned) {
      assert.ok(
        Math.abs(u.effectiveProbabilityPct - expectedPct) < 0.05,
        `Owned=${ownedCount}: expected ${expectedPct}%, got ${u.effectiveProbabilityPct}%`
      );
    }
    const sum = unowned.reduce((acc, e) => acc + e.effectiveProbabilityPct, 0);
    if (unowned.length > 0) {
      assert.ok(Math.abs(sum - 100) < 0.1, `Unowned probabilities must sum to 100%, got ${sum}`);
    }
  };
  checkOdds(0, 20);
  checkOdds(1, 25);
  checkOdds(2, 33.33);
  checkOdds(3, 50);
  checkOdds(4, 100);
  const fullOwned = computeCrateLiveOdds(vault, ids);
  assert.equal(fullOwned.allOwned, true);
  assert.equal(fullOwned.purchasable, false);

  // Open all 5 sequentially with 15,000 Diamonds; 6th open MUST FAIL with all_owned and 0 charge
  const pid = 'player_vault_whale';
  const w0 = econ.getOrCreateWallet(pid);
  w0.diamonds = 15_000;

  const wonSet = new Set<string>();
  for (let i = 0; i < 5; i++) {
    const res = econ.openSupplyCrate({
      playerId: pid,
      crateId: 'crate_five_weapon_vault',
      transactionId: `tx_vault_open_${i}`,
    });
    assert.equal(res.ok, true);
    assert.ok(res.wonItem);
    assert.equal(wonSet.has(res.wonItem.itemId), false, 'Duplicate skin must never be awarded');
    wonSet.add(res.wonItem.itemId);
  }
  assert.equal(wonSet.size, 5);
  assert.equal(econ.getOrCreateWallet(pid).diamonds, 0);

  // Replay 1st transactionId idempotently
  const replay = econ.openSupplyCrate({
    playerId: pid,
    crateId: 'crate_five_weapon_vault',
    transactionId: 'tx_vault_open_0',
  });
  assert.equal(replay.ok, true);
  assert.equal(replay.status, 'duplicate_tx');
  assert.equal(econ.getOrCreateWallet(pid).diamonds, 0);

  // 6th open blocked (all owned)
  econ.getOrCreateWallet(pid).diamonds = 6000;
  const sixth = econ.openSupplyCrate({
    playerId: pid,
    crateId: 'crate_five_weapon_vault',
    transactionId: 'tx_vault_open_6',
  });
  assert.equal(sixth.ok, false);
  assert.equal(sixth.status, 'all_owned');
  assert.equal(econ.getOrCreateWallet(pid).diamonds, 6000);

  // Crate Creator rejects odds != 100%
  const badCrateCheck = validateSupplyCrateDefinition({
    name: 'Invalid Crate',
    priceDiamonds: 1000,
    priceCoins: 0,
    currencyMode: 'diamonds',
    isFiveWeaponVault: false,
    items: [
      {
        itemId: 'ultra_m416_sovereign_plasma',
        label: 'M416',
        itemType: 'weapon_skin',
        rarity: 'ultra_legendary',
        weightPct: 60,
      },
    ],
  });
  assert.equal(badCrateCheck.ok, false);
});

test('Phase C: Founders 100 Campaign enforces first-100 atomic cap, 5 strict weapon categories, pre-campaign exclusion, and no duplicate claims', () => {
  const storePath = makeTempEconomyFile();
  const econ = new EconomyManager(storePath);

  // Pre-campaign account (never marked eligible) MUST be rejected
  econ.getOrCreateWallet('legacy_user');
  const legacyRes = econ.claimFounders100Reward({
    playerId: 'legacy_user',
    username: 'Legacy',
  });
  assert.equal(legacyRes.ok, false);
  assert.equal(legacyRes.status, 'not_eligible');

  // 100 eligible new accounts succeed; verify first account gets strictly 1 weapon from each of the 5 categories + founders_100 badge
  for (let i = 1; i <= 100; i++) {
    const pid = `founder_acc_${i}`;
    econ.getOrCreateWallet(pid);
    econ.markAccountFounders100Eligible(pid);
    const claim = econ.claimFounders100Reward({
      playerId: pid,
      username: `Founder${i}`,
    });
    assert.equal(claim.ok, true, `Founder #${i} should succeed`);
    assert.equal(claim.claimRecord?.founderNumber, i);
    assert.equal(claim.claimRecord?.weapons.length, 5);

    if (i === 1 && claim.claimRecord) {
      const slotKeys = new Set(claim.claimRecord.weapons.map((w) => w.slotKey));
      for (const reqCat of FOUNDERS_100_CATEGORIES) {
        assert.ok(slotKeys.has(reqCat.slotKey), `Missing category slot ${reqCat.slotKey}`);
      }
      for (const grant of claim.claimRecord.weapons) {
        const expectedCat = FOUNDERS_100_CATEGORIES.find(
          (c) => c.slotKey === grant.slotKey
        )?.weaponCategory;
        assert.equal(WEAPONS[grant.weaponId]?.category, expectedCat);
      }
      const w = econ.getOrCreateWallet(pid);
      assert.equal(w.founders100Claimed, true);
      assert.equal(w.founderNumber, 1);
      assert.ok(w.badges?.includes('founders_100'));

      // Duplicate claim rejected
      const dup = econ.claimFounders100Reward({
        playerId: pid,
        username: 'Founder1',
      });
      assert.equal(dup.ok, false);
      assert.equal(dup.status, 'already_claimed');
    }
  }

  // 101st eligible account rejected (sold_out)
  econ.getOrCreateWallet('founder_acc_101');
  econ.markAccountFounders100Eligible('founder_acc_101');
  const late = econ.claimFounders100Reward({
    playerId: 'founder_acc_101',
    username: 'LateComer',
  });
  assert.equal(late.ok, false);
  assert.equal(late.status, 'sold_out');
  assert.equal(econ.getFounders100Status('founder_acc_101').remainingSlots, 0);
});

test('Phase H: TDM Blue/Red Team Nameplates support arbitrary team sizes and strictly enforce LOS wall occlusion (zero x-ray)', () => {
  assert.equal(TEAM_VISUAL_PALETTES.alpha.label, 'BLUE TEAM');
  assert.equal(TEAM_VISUAL_PALETTES.omega.label, 'RED TEAM');

  // Find a solid wall collider in Neon Foundry; place one enemy in clear open sightline and one enemy directly behind it
  const solidWall = NEON_FOUNDRY_MAP.colliders.find(
    (c) => c.maxY - c.minY >= 2.2 && c.maxX - c.minX >= 2.0 && c.maxZ - c.minZ >= 0.4
  );
  assert.ok(solidWall, 'Expected a solid wall collider in Neon Foundry');
  const wallCenterX = (solidWall.minX + solidWall.maxX) / 2;
  const wallCenterZ = (solidWall.minZ + solidWall.maxZ) / 2;
  const wallHalfZ = (solidWall.maxZ - solidWall.minZ) / 2;

  const eyePos = { x: wallCenterX, y: solidWall.minY + 1.5, z: wallCenterZ - wallHalfZ - 4 };
  const behindWallPos = { x: wallCenterX, y: solidWall.minY, z: wallCenterZ + wallHalfZ + 4 };
  const openSightPos = { x: wallCenterX, y: solidWall.minY, z: wallCenterZ - wallHalfZ - 1.2 };

  const visible = computeVisibleTeamNameplates({
    mode: GameMode.TDM,
    map: NEON_FOUNDRY_MAP,
    localTeam: 'alpha',
    localPlayerId: 'local_p1',
    camera: {
      eyePos,
      forward: { x: 0, y: 0, z: 1 },
      projectToNdc: () => ({ x: 0, y: 0, z: 0.2 }),
    },
    actors: [
      {
        id: 'enemy_behind_wall',
        name: 'WallHidden',
        team: 'omega',
        position: behindWallPos,
        health: 100,
        maxHealth: 100,
        alive: true,
      },
      {
        id: 'enemy_in_open',
        name: 'OpenTarget',
        team: 'omega',
        position: openSightPos,
        health: 65,
        maxHealth: 100,
        alive: true,
      },
      {
        id: 'ally_in_open',
        name: 'BlueWingman',
        team: 'alpha',
        position: { x: openSightPos.x + 0.5, y: openSightPos.y, z: openSightPos.z },
        health: 90,
        maxHealth: 100,
        alive: true,
      },
    ],
  });

  const ids = visible.map((v) => v.id);
  assert.equal(
    ids.includes('enemy_behind_wall'),
    false,
    'Enemy behind solid wall MUST be occluded (no wallhack/x-ray!)'
  );
  assert.equal(ids.includes('enemy_in_open'), true, 'Enemy in direct LOS must be visible');
  assert.equal(ids.includes('ally_in_open'), true, 'Ally in direct LOS must be visible');
  const openPlate = visible.find((v) => v.id === 'enemy_in_open');
  assert.equal(openPlate?.healthPct, 65);
  assert.equal(openPlate?.team, 'omega');
});

test('Phase E: Owner Reward Config validation and genuine Economy Overview metrics', () => {
  // Rejects probabilities != 100
  const badProb = validateEconomyRewardConfig({
    ...DEFAULT_ECONOMY_REWARD_CONFIG,
    normalBot: {
      ...DEFAULT_ECONOMY_REWARD_CONFIG.normalBot,
      headshotCoinChancePct: 80,
      headshotDiamondChancePct: 30,
    },
  });
  assert.equal(badProb.ok, false);

  // Rejects Training Diamonds > 0
  const badTrain = validateEconomyRewardConfig({
    ...DEFAULT_ECONOMY_REWARD_CONFIG,
    training: {
      ...DEFAULT_ECONOMY_REWARD_CONFIG.training,
      headshotKillDiamonds: 5 as unknown as 0,
    },
  });
  assert.equal(badTrain.ok, false);

  const storePath = makeTempEconomyFile();
  const econ = new EconomyManager(storePath);
  const ov0 = econ.getEconomyOverviewStats();
  assert.equal(ov0.totalCoinsIssued, 0);
  assert.equal(ov0.crateOpensCount, 0);

  econ.getOrCreateWallet('ov_user');
  econ.processEliminationReward({
    playerId: 'ov_user',
    matchId: 'ov_match_1',
    environment: 'expert_bot',
    isHeadshot: true,
    botDifficulty: 'expert',
    botSpawnId: 'ov_sp_1',
    killEventId: 'ov_k1',
    victimIsBot: true,
    rngRoll01: 0.95,
  });
  const ov1 = econ.getEconomyOverviewStats();
  assert.equal(ov1.totalCoinsIssued, 100);
  assert.equal(ov1.totalDiamondsIssued, 10);
  assert.equal(ov1.expertBotHeadshotsRewarded, 1);
  assert.ok(econ.listEconomyAuditLogs({ limit: 20 }).length >= 1);
});
