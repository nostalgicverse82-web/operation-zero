import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { EconomyManager } from '../../server/EconomyManager.ts';
import { IdentityStore } from '../../server/IdentityStore.ts';
import { PlatformStore } from '../../server/PlatformStore.ts';
import { SocialManager } from '../../server/SocialManager.ts';
import { createInitialWeaponState, WeaponSystem } from '../../server/WeaponSystem.ts';
import { WEAPONS } from '../../shared/weapons.ts';
import { OWNER_COMMAND_CENTER_101_PAGES } from '../ui/DeveloperConsole.tsx';

function createEnv(existingDir?: string) {
  const tmpDir = existingDir || fs.mkdtempSync(path.join(os.tmpdir(), 'oz_ascension_test_'));
  const identityStore = new IdentityStore(path.join(tmpDir, 'identities.json'));
  const economyManager = new EconomyManager(path.join(tmpDir, 'economy.json'));
  const socialManager = new SocialManager(identityStore, path.join(tmpDir, 'social.json'));
  const platformStore = new PlatformStore({
    identityStore,
    economyManager,
    socialManager,
    customFilePath: path.join(tmpDir, 'platform_db.json'),
  });
  return { tmpDir, identityStore, economyManager, socialManager, platformStore };
}

function createVerifiedOwner(platformStore: PlatformStore) {
  const reg = platformStore.registerAccount({
    email: 'sufiyanmemon02072011@gmail.com',
    username: 'Developer',
    password: 'AscensionOwnerPassword2026!',
  });
  assert.equal(reg.ok, true);
  const outbox = platformStore.getServerOutboxEntryForTesting('sufiyanmemon02072011@gmail.com');
  assert.ok(outbox?.code);
  const ver = platformStore.verifyEmail({
    sessionToken: reg.sessionToken,
    codeOrToken: outbox!.code,
  });
  assert.equal(ver.ok, true);
  const check = platformStore.verifyOwnerSession(reg.sessionToken);
  assert.equal(check.authorized, true);
  return { ownerAccount: check.account!, ownerToken: reg.sessionToken! };
}

describe('OPERATION ZERO — Project Ascension Acceptance Suite', () => {
  it('A. Central Persistence Across Restarts & Owner Directory Zero-Undefined Contract', () => {
    const env1 = createEnv();

    const phoneGuest = env1.platformStore.createGuestSession({ preferredCallsign: 'PhoneOperative7' });
    assert.equal(phoneGuest.ok, true);

    const phoneEmail = env1.platformStore.registerAccount({
      email: 'mobile.squad@operationzero.gg',
      username: 'MobileVanguard',
      password: 'StrongPassword99!',
    });
    assert.equal(phoneEmail.ok, true);

    // Simulate full backend restart by re-instantiating stores against the same disk directory
    const env2 = createEnv(env1.tmpDir);

    const dirAll = env2.platformStore.searchDirectoryForOwner({ page: 1, pageSize: 50 });
    assert.equal(dirAll.total >= 2, true);

    for (const u of dirAll.users) {
      assert.equal(typeof u.playerId, 'string');
      assert.ok(u.playerId.length > 0);
      assert.equal(typeof u.username, 'string');
      assert.ok(u.username.length > 0);
      assert.equal(typeof u.coins, 'number');
      assert.equal(Number.isFinite(u.coins), true);
      assert.equal(typeof u.diamonds, 'number');
      assert.equal(Number.isFinite(u.diamonds), true);
      assert.equal(typeof u.level, 'number');
      assert.equal(typeof u.tier, 'string');
      assert.equal(typeof u.status, 'string');
      assert.equal(typeof u.inventoryCount, 'number');
      assert.equal(String(u.coins).includes('undefined'), false);
      assert.equal(String(u.diamonds).includes('undefined'), false);
    }

    // Exact & partial search by username, email, and Player ID
    const byUsername = env2.platformStore.searchDirectoryForOwner({ q: 'mobilevan' });
    assert.equal(byUsername.users.some((u) => u.playerId === phoneEmail.account!.playerId), true);

    const byEmail = env2.platformStore.searchDirectoryForOwner({ q: 'mobile.squad@operationzero.gg' });
    assert.equal(byEmail.users.length, 1);
    assert.equal(byEmail.users[0].username, 'MobileVanguard');

    const byId = env2.platformStore.searchDirectoryForOwner({ q: phoneGuest.account!.playerId });
    assert.equal(byId.users.length, 1);
    assert.equal(byId.users[0].accountType, 'guest');
  });

  it('B & C. Strict Starter Economy: Guest 0/0, Email One-Time +1,000 N / +100 Diamonds, No Tampering & No Duplicate Grant', () => {
    const { platformStore, economyManager } = createEnv();

    // Brand-new Guest starts at strictly 0 / 0
    const guest = platformStore.createGuestSession({ preferredCallsign: 'ZeroStarterGuest' });
    assert.equal(guest.ok, true);
    assert.equal(guest.wallet?.credits, 0);
    assert.equal(guest.wallet?.diamonds, 0);

    // Client cannot spoof initial wallet balance
    const tamperedWallet = economyManager.getOrCreateWallet('op_spoof_test', {
      credits: 999999,
      diamonds: 999999,
    });
    assert.equal(tamperedWallet.credits, 0);
    assert.equal(tamperedWallet.diamonds, 0);

    // Brand-new Email account gets exactly 1,000 N-Coins + 100 Diamonds atomically once
    const reg = platformStore.registerAccount({
      email: 'fresh.recruit@operationzero.gg',
      username: 'FreshRecruit',
      password: 'RecruitPassword123!',
    });
    assert.equal(reg.ok, true);
    assert.equal(reg.wallet?.credits, 1000);
    assert.equal(reg.wallet?.diamonds, 100);
    assert.equal(reg.account?.registrationBonusClaimed, true);

    // Ledger contains registration_bonus entry
    const ledger = platformStore.listWalletLedger();
    assert.equal(
      ledger.some(
        (l) =>
          l.playerId === reg.account!.playerId &&
          l.txType === 'registration_bonus' &&
          l.deltaCoins === 1000 &&
          l.deltaDiamonds === 100
      ),
      true
    );

    // Re-login & calling grantOneTimeRegistrationBonus again NEVER double-grants
    const loginAgain = platformStore.loginAccount({
      identifier: 'fresh.recruit@operationzero.gg',
      password: 'RecruitPassword123!',
    });
    assert.equal(loginAgain.ok, true);
    assert.equal(loginAgain.wallet?.credits, 1000);
    assert.equal(loginAgain.wallet?.diamonds, 100);

    const retryBonus = economyManager.grantOneTimeRegistrationBonus(reg.account!.playerId);
    assert.equal(retryBonus.granted, false);
    assert.equal(retryBonus.wallet.credits, 1000);
    assert.equal(retryBonus.wallet.diamonds, 100);

    // Existing legitimate wallet persisted on disk is never wiped on reload
    const existing = economyManager.getOrCreateWallet(reg.account!.playerId);
    existing.credits = 24500;
    existing.diamonds = 750;
    economyManager.grantOneTimeRegistrationBonus(reg.account!.playerId);
    assert.equal(economyManager.getOrCreateWallet(reg.account!.playerId).credits, 24500);
    assert.equal(economyManager.getOrCreateWallet(reg.account!.playerId).diamonds, 750);
  });

  it('D. Direct Recipient Resolver (Exact, Ambiguous, Not Found, Zero Auto-Creation)', () => {
    const { platformStore } = createEnv();

    const p1 = platformStore.registerAccount({
      email: 'viper.one@operationzero.gg',
      username: 'ViperAlpha',
      password: 'Password123!',
    });
    const p2 = platformStore.registerAccount({
      email: 'viper.two@operationzero.gg',
      username: 'ViperBravo',
      password: 'Password123!',
    });
    const countBefore = platformStore.searchDirectoryForOwner({}).total;

    // Exact by username
    const exactUser = platformStore.resolveRecipientForOwner('ViperAlpha');
    assert.equal(exactUser.status, 'resolved');
    assert.equal(exactUser.recipient?.playerId, p1.account!.playerId);

    // Exact by email
    const exactEmail = platformStore.resolveRecipientForOwner('viper.two@operationzero.gg');
    assert.equal(exactEmail.status, 'resolved');
    assert.equal(exactEmail.recipient?.playerId, p2.account!.playerId);

    // Exact by Player ID
    const exactId = platformStore.resolveRecipientForOwner(p1.account!.playerId);
    assert.equal(exactId.status, 'resolved');
    assert.equal(exactId.recipient?.username, 'ViperAlpha');

    // Ambiguous partial query returns candidates
    const ambig = platformStore.resolveRecipientForOwner('Viper');
    assert.equal(ambig.status, 'ambiguous');
    assert.equal((ambig.candidates || []).length, 2);

    // Unknown query returns explicit PLAYER NOT FOUND and never creates a phantom account
    const missing = platformStore.resolveRecipientForOwner('TotallyNonexistentPlayer999');
    assert.equal(missing.status, 'not_found');
    assert.match(missing.error || '', /PLAYER NOT FOUND/i);
    assert.equal(platformStore.searchDirectoryForOwner({}).total, countBefore);
  });

  it('E. Owner Downgrade Protection & Never Storing Infinity in JSON Wallets', () => {
    const { tmpDir, platformStore } = createEnv();
    const { ownerAccount } = createVerifiedOwner(platformStore);

    const player = platformStore.registerAccount({
      email: 'vip.tester@operationzero.gg',
      username: 'VipTester',
      password: 'Password123!',
    });

    // Attempting to downgrade Owner is blocked
    const downgradeAttempt = platformStore.assignAccountTierByOwner({
      ownerAccount,
      targetPlayerId: ownerAccount.playerId,
      tier: 'standard',
      durationPreset: 'permanent',
      reason: 'Should be rejected',
    });
    assert.equal(downgradeAttempt.ok, false);

    // Granting Unlimited Coins + Diamonds keeps finite numeric balances in persisted JSON
    const grantTier = platformStore.assignAccountTierByOwner({
      ownerAccount,
      targetPlayerId: player.account!.playerId,
      tier: 'unlimited_wallet',
      durationPreset: '7d',
      grantUnlimitedCoins: true,
      grantUnlimitedDiamonds: true,
      grantFullInventory: false,
      reason: 'VIP unlimited wallet without full inventory',
    });
    assert.equal(grantTier.ok, true);
    assert.equal(grantTier.account?.entitlements?.unlimitedCoins, true);
    assert.equal(grantTier.account?.entitlements?.unlimitedDiamonds, true);
    assert.equal(grantTier.account?.entitlements?.fullInventoryUnlock, false);

    const rawEconomyJson = fs.readFileSync(path.join(tmpDir, 'economy.json'), 'utf8');
    assert.equal(rawEconomyJson.includes('Infinity'), false);
    assert.equal(rawEconomyJson.includes('null'), false);
  });

  it('F. Personalized Gift Full Lifecycle (PENDING -> DELIVERED -> OPENED -> CLAIMED), Idempotency & Expiry', () => {
    const { platformStore, economyManager } = createEnv();
    const { ownerAccount } = createVerifiedOwner(platformStore);

    const target = platformStore.registerAccount({
      email: 'gift.receiver@operationzero.gg',
      username: 'GiftReceiver',
      password: 'Password123!',
    });
    const targetId = target.account!.playerId;

    // Create gift with idempotencyKey
    const g1 = platformStore.createPersonalizedGift({
      actorAccount: ownerAccount,
      recipientPlayerId: targetId,
      title: 'LEGENDARY CELEBRATION DROP',
      headline: 'LEGENDARY CELEBRATION DROP',
      message: 'Thanks for dominating Neon Foundry!',
      occasionTheme: 'legendary_delivery',
      rewardCoins: 2500,
      rewardDiamonds: 120,
      rewardCosmeticIds: ['wrap_neon_pulse'],
      grantUnlimitedCoins: false,
      grantUnlimitedDiamonds: false,
      grantFullInventory: false,
      idempotencyKey: 'idem-gift-001',
    });
    assert.equal(g1.ok, true);
    assert.equal(g1.gift?.status, 'PENDING');

    // Duplicate idempotencyKey returns existing gift without duplicating
    const g1Dup = platformStore.createPersonalizedGift({
      actorAccount: ownerAccount,
      recipientPlayerId: targetId,
      title: 'LEGENDARY CELEBRATION DROP',
      message: 'Duplicate send attempt',
      occasionTheme: 'legendary_delivery',
      rewardCoins: 2500,
      rewardDiamonds: 120,
      idempotencyKey: 'idem-gift-001',
    });
    assert.equal(g1Dup.ok, true);
    assert.equal(g1Dup.gift?.giftId, g1.gift?.giftId);

    // Lifecycle transitions: DELIVERED -> OPENED -> CLAIMED
    const delivered = platformStore.markPersonalizedGiftDelivered(g1.gift!.giftId);
    assert.equal(delivered?.status, 'DELIVERED');

    const opened = platformStore.markPersonalizedGiftOpened(targetId, g1.gift!.giftId);
    assert.equal(opened.ok, true);
    assert.equal(opened.gift?.status, 'OPENED');

    const claimed = platformStore.claimPersonalizedGift({
      playerId: targetId,
      giftId: g1.gift!.giftId,
    });
    assert.equal(claimed.ok, true);
    assert.equal(claimed.gift?.status, 'CLAIMED');
    assert.equal(economyManager.getOrCreateWallet(targetId).credits, 1000 + 2500);
    assert.equal(economyManager.getOrCreateWallet(targetId).diamonds, 100 + 120);
    assert.equal(
      economyManager.getOrCreateWallet(targetId).unlockedCosmetics.includes('wrap_neon_pulse'),
      true
    );

    // Second claim is atomically rejected
    const claimAgain = platformStore.claimPersonalizedGift({
      playerId: targetId,
      giftId: g1.gift!.giftId,
    });
    assert.equal(claimAgain.ok, false);
    assert.equal(economyManager.getOrCreateWallet(targetId).credits, 3500);

    // Expired gift cannot be claimed
    const expGift = platformStore.createPersonalizedGift({
      actorAccount: ownerAccount,
      recipientPlayerId: targetId,
      title: 'EXPIRED DROP',
      message: 'Already expired',
      occasionTheme: 'seasonal_reward',
      rewardCoins: 500,
      rewardDiamonds: 10,
      expiresInHours: 1,
    });
    assert.equal(expGift.ok, true);
    expGift.gift!.expiresAtMs = Date.now() - 5000;
    const expClaim = platformStore.claimPersonalizedGift({
      playerId: targetId,
      giftId: expGift.gift!.giftId,
    });
    assert.equal(expClaim.ok, false);
    assert.match(expClaim.message, /expired/i);
  });

  it('G. Server-Authoritative +30 AMMO Reserve Elimination Reward (Strict Reserve-Only & Cap Enforcement)', () => {
    const state = createInitialWeaponState();
    const activeWeaponId = state.currentWeaponId;
    const maxReserve = WEAPONS[activeWeaponId].reserveAmmo;
    const slot = state.slots[activeWeaponId];

    // Deplete active magazine and reserve
    slot.ammo = 12;
    slot.reserve = 40;

    const grant1 = WeaponSystem.grantEliminationReserveAmmo(state, 30);
    assert.equal(grant1.weaponId, activeWeaponId);
    assert.equal(grant1.ammoGranted, 30);
    assert.equal(grant1.ammoFull, false);
    assert.equal(slot.ammo, 12, 'Active magazine must NEVER be modified by reserve ammo reward');
    assert.equal(slot.reserve, 70);

    // Partial grant when near maxReserve
    slot.reserve = maxReserve - 10;
    const grant2 = WeaponSystem.grantEliminationReserveAmmo(state, 30);
    assert.equal(grant2.ammoGranted, 10);
    assert.equal(grant2.ammoFull, false);
    assert.equal(slot.reserve, maxReserve);
    assert.equal(slot.ammo, 12);

    // When reserve is already full, returns ammoGranted=0 and ammoFull=true
    const grant3 = WeaponSystem.grantEliminationReserveAmmo(state, 30);
    assert.equal(grant3.ammoGranted, 0);
    assert.equal(grant3.ammoFull, true);
    assert.equal(slot.reserve, maxReserve);
  });

  it('H. All 101 Owner Command Center Pages Present with Unique Page Numbers 1..101', () => {
    assert.equal(OWNER_COMMAND_CENTER_101_PAGES.length, 101);
    const nums = new Set(OWNER_COMMAND_CENTER_101_PAGES.map((p) => p.pageNumber));
    assert.equal(nums.size, 101);
    for (let i = 1; i <= 101; i++) {
      assert.equal(nums.has(i), true, `Missing Owner Command Center page #${i}`);
    }
  });

  it('I. Fresh DB First-Time Owner Password Setup & Permanent One-Time Lock', () => {
    const prevEnvPwd = process.env.OWNER_DEFAULT_PASSWORD;
    delete process.env.OWNER_DEFAULT_PASSWORD;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oz_owner_setup_test_'));
    try {
      const identityStore = new IdentityStore(path.join(tmpDir, 'identities.json'));
      const economyManager = new EconomyManager(path.join(tmpDir, 'economy.json'));
      const socialManager = new SocialManager(identityStore, path.join(tmpDir, 'social.json'));
      const store = new PlatformStore({
        identityStore,
        economyManager,
        socialManager,
        customFilePath: path.join(tmpDir, 'platform_db.json'),
        bootstrapDefaultOwner: true,
      });

      // Fresh DB without OWNER_DEFAULT_PASSWORD requires one-time setup
      assert.equal(store.isOwnerPasswordSetupRequired(), true);

      // Login before setup returns OWNER_PASSWORD_SETUP_REQUIRED
      const preLogin = store.loginAccount({
        identifier: store.getOwnerEmail(),
        password: 'AnyPassword9!',
      });
      assert.equal(preLogin.ok, false);
      assert.equal(preLogin.reason, 'OWNER_PASSWORD_SETUP_REQUIRED');

      // Reject non-owner email
      const wrongEmail = store.completeFirstTimeOwnerPasswordSetup({
        email: 'intruder@example.com',
        newPassword: 'OwnerSecure99!',
      });
      assert.equal(wrongEmail.ok, false);
      assert.equal(wrongEmail.reason, 'OWNER_EMAIL_MISMATCH');

      // Accept authorized Owner email + strong password
      const setupRes = store.completeFirstTimeOwnerPasswordSetup({
        email: store.getOwnerEmail(),
        newPassword: 'OwnerSecure99!',
      });
      assert.equal(setupRes.ok, true);
      assert.equal(setupRes.isOwner, true);
      assert.equal(setupRes.account?.role, 'owner');
      assert.ok(setupRes.sessionToken);

      // Setup is now permanently locked
      assert.equal(store.isOwnerPasswordSetupRequired(), false);

      // Verify returned session authenticates as Owner immediately
      const ownerAuth = store.verifyOwnerSession(setupRes.sessionToken);
      assert.equal(ownerAuth.authorized, true);

      // Subsequent normal login with chosen password succeeds
      const loginRes = store.loginAccount({
        identifier: store.getOwnerEmail(),
        password: 'OwnerSecure99!',
      });
      assert.equal(loginRes.ok, true);
      assert.equal(loginRes.account?.role, 'owner');

      // Second attempt to run first-time setup is rejected
      const replayRes = store.completeFirstTimeOwnerPasswordSetup({
        email: store.getOwnerEmail(),
        newPassword: 'HijackPassword99!',
      });
      assert.equal(replayRes.ok, false);
      assert.equal(replayRes.reason, 'SETUP_ALREADY_COMPLETED');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      if (prevEnvPwd !== undefined) {
        process.env.OWNER_DEFAULT_PASSWORD = prevEnvPwd;
      } else {
        delete process.env.OWNER_DEFAULT_PASSWORD;
      }
    }
  });
});

