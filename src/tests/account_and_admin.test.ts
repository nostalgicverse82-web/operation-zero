import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { EconomyManager } from '../../server/EconomyManager.ts';
import { IdentityStore } from '../../server/IdentityStore.ts';
import { PlatformStore } from '../../server/PlatformStore.ts';
import { SocialManager } from '../../server/SocialManager.ts';
import { GAME_MODE_CATALOG } from '../../shared/constants.ts';
import { getMapById } from '../../shared/mapData.ts';
import { ALL_WEAPONS_LIST } from '../../shared/weapons.ts';
import { ProgressionManager } from '../progression/ProgressionManager.ts';
import { OWNER_COMMAND_CENTER_101_PAGES } from '../ui/DeveloperConsole.tsx';

function createIsolatedPlatformTestEnv() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oz_platform_test_'));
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

describe('OPERATION ZERO — Complete Account System, Guest Upgrade & Owner Developer Control Center', () => {
  it('1. Registered Account Signup, Uniqueness, Salted Scrypt Hashing, Email Verification & Login', () => {
    const { platformStore } = createIsolatedPlatformTestEnv();

    // Weak password rejected
    const weakRes = platformStore.registerAccount({
      email: 'alpha@operationzero.gg',
      username: 'AlphaVanguard',
      password: '123',
      confirmPassword: '123',
    });
    assert.equal(weakRes.ok, false);
    assert.equal(weakRes.reason, 'WEAK_PASSWORD');

    // Valid signup succeeds
    const regRes = platformStore.registerAccount({
      email: 'alpha@operationzero.gg',
      username: 'AlphaVanguard',
      password: 'SecurePassword99',
      confirmPassword: 'SecurePassword99',
    });
    assert.equal(regRes.ok, true);
    assert.ok(regRes.account);
    assert.ok(regRes.sessionToken);
    const alphaOutbox = platformStore.getServerOutboxEntryForTesting('alpha@operationzero.gg');
    assert.ok(alphaOutbox?.code);
    assert.equal(regRes.account.username, 'AlphaVanguard');
    assert.equal(regRes.account.emailVerified, false);

    // Duplicate email rejected
    const dupEmail = platformStore.registerAccount({
      email: 'ALPHA@operationzero.gg',
      username: 'DifferentName',
      password: 'SecurePassword99',
    });
    assert.equal(dupEmail.ok, false);
    assert.equal(dupEmail.reason, 'EMAIL_ALREADY_REGISTERED');

    // Duplicate username rejected (case-insensitive)
    const dupUser = platformStore.registerAccount({
      email: 'second@operationzero.gg',
      username: 'alphavanguard',
      password: 'SecurePassword99',
    });
    assert.equal(dupUser.ok, false);

    // Verify email with 6-digit code
    const verRes = platformStore.verifyEmail({
      sessionToken: regRes.sessionToken,
      codeOrToken: alphaOutbox!.code,
    });
    assert.equal(verRes.ok, true);
    assert.equal(verRes.account?.emailVerified, true);

    // Login with username + password
    const loginByUser = platformStore.loginAccount({
      identifier: 'alphavanguard',
      password: 'SecurePassword99',
    });
    assert.equal(loginByUser.ok, true);
    assert.equal(loginByUser.account?.playerId, regRes.account.playerId);

    // Login with email + password
    const loginByEmail = platformStore.loginAccount({
      identifier: 'alpha@operationzero.gg',
      password: 'SecurePassword99',
    });
    assert.equal(loginByEmail.ok, true);
  });

  it('2. Brute-Force Protection & Password Reset Workflow', () => {
    const { platformStore } = createIsolatedPlatformTestEnv();

    platformStore.registerAccount({
      email: 'bruteforce@operationzero.gg',
      username: 'BruteTarget',
      password: 'ValidPassword123',
    });

    // 5 failed login attempts trigger temporary account lock
    for (let i = 0; i < 5; i++) {
      const bad = platformStore.loginAccount({
        identifier: 'BruteTarget',
        password: 'WrongPassword000',
      });
      assert.equal(bad.ok, false);
    }

    const lockedAttempt = platformStore.loginAccount({
      identifier: 'BruteTarget',
      password: 'ValidPassword123',
    });
    assert.equal(lockedAttempt.ok, false);
    assert.equal(lockedAttempt.reason, 'ACCOUNT_LOCKED_TEMPORARILY');

    // Password reset unlocks and updates password + revokes previous sessions
    const rstReq = platformStore.requestPasswordReset('bruteforce@operationzero.gg');
    assert.equal(rstReq.ok, true);
    const rstOutbox = platformStore.getServerOutboxEntryForTesting('bruteforce@operationzero.gg');
    assert.ok(rstOutbox?.code);

    const rstConfirm = platformStore.confirmPasswordReset({
      email: 'bruteforce@operationzero.gg',
      codeOrToken: rstOutbox!.code,
      newPassword: 'BrandNewPassword777',
    });
    assert.equal(rstConfirm.ok, true);

    const loginAfterReset = platformStore.loginAccount({
      identifier: 'bruteforce@operationzero.gg',
      password: 'BrandNewPassword777',
    });
    assert.equal(loginAfterReset.ok, true);
  });

  it('3. Guest Account Creation & One-Time Guest-to-Registered Account Upgrade Preserving Progress', () => {
    const { platformStore, economyManager } = createIsolatedPlatformTestEnv();

    const guestRes = platformStore.createGuestSession({
      preferredCallsign: 'TempRonin',
    });
    assert.equal(guestRes.ok, true);
    assert.equal(guestRes.account?.accountType, 'guest');
    assert.ok(guestRes.sessionToken);

    const guestPlayerId = guestRes.account!.playerId;

    // Brand-new guest starts at 0 N-Coins / 0 Diamonds
    assert.equal(guestRes.wallet?.credits, 0);
    assert.equal(guestRes.wallet?.diamonds, 0);

    // Guest earns XP & currency before upgrading
    platformStore.syncCloudProfile(guestRes.sessionToken!, {
      level: 14,
      xp: 8400,
      careerKills: 42,
    });
    const w = economyManager.getOrCreateWallet(guestPlayerId);
    w.credits += 7500;
    const creditsBeforeUpgrade = w.credits;
    const diamondsBeforeUpgrade = w.diamonds;

    // Upgrade Guest to Registered Account (preserves earned progress + grants one-time +1000 N / +100 Diamonds bonus)
    const upgRes = platformStore.upgradeGuestToRegisteredAccount({
      guestSessionToken: guestRes.sessionToken,
      email: 'ronin_upgraded@operationzero.gg',
      username: 'PermanentRonin',
      password: 'RoninPassword888',
      confirmPassword: 'RoninPassword888',
    });
    assert.equal(upgRes.ok, true);
    assert.equal(upgRes.account?.playerId, guestPlayerId);
    assert.equal(upgRes.account?.accountType, 'registered');
    assert.equal(upgRes.account?.username, 'PermanentRonin');
    assert.equal(upgRes.profile?.level, 14);
    assert.equal(upgRes.profile?.xp, 8400);
    assert.equal(upgRes.profile?.careerKills, 42);
    assert.equal(upgRes.wallet?.credits, creditsBeforeUpgrade + 1000);
    assert.equal(upgRes.wallet?.diamonds, diamondsBeforeUpgrade + 100);

    // Duplicate upgrade on same account is rejected
    const secondUpg = platformStore.upgradeGuestToRegisteredAccount({
      guestSessionToken: upgRes.sessionToken,
      email: 'another@operationzero.gg',
      username: 'AnotherName',
      password: 'RoninPassword888',
    });
    assert.equal(secondUpg.ok, false);
    assert.equal(secondUpg.reason, 'ALREADY_UPGRADED');
  });

  it('4. Strict Server-Side Owner RBAC Verification (Only Verified sufiyanmemon02072011@gmail.com Allowed)', () => {
    const { platformStore } = createIsolatedPlatformTestEnv();

    // Guest cannot access Developer Console
    const guest = platformStore.createGuestSession({ preferredCallsign: 'GuestHacker' });
    const guestCheck = platformStore.verifyOwnerSession(guest.sessionToken);
    assert.equal(guestCheck.authorized, false);

    // Normal verified registered player cannot access Developer Console
    const normal = platformStore.registerAccount({
      email: 'normalplayer@gmail.com',
      username: 'NormalPlayer',
      password: 'NormalPassword123',
    });
    const normalOutbox = platformStore.getServerOutboxEntryForTesting('normalplayer@gmail.com');
    platformStore.verifyEmail({
      sessionToken: normal.sessionToken,
      codeOrToken: normalOutbox!.code,
    });
    const normalCheck = platformStore.verifyOwnerSession(normal.sessionToken);
    assert.equal(normalCheck.authorized, false);
    assert.equal(normalCheck.reason, 'FORBIDDEN_NOT_OWNER');

    // Owner email registered but NOT YET email-verified is rejected until verified
    const ownerSignup = platformStore.registerAccount({
      email: 'sufiyanmemon02072011@gmail.com',
      username: 'SufiyanOwner',
      password: 'OwnerMasterPassword2026',
    });
    assert.equal(ownerSignup.ok, true);
    const unverifiedOwnerCheck = platformStore.verifyOwnerSession(ownerSignup.sessionToken);
    assert.equal(unverifiedOwnerCheck.authorized, false);
    assert.equal(unverifiedOwnerCheck.reason, 'FORBIDDEN_EMAIL_UNVERIFIED');

    // Verify Owner email -> immediately granted role: 'owner' and authorized: true
    const ownerOutbox = platformStore.getServerOutboxEntryForTesting('sufiyanmemon02072011@gmail.com');
    const ownerVer = platformStore.verifyEmail({
      sessionToken: ownerSignup.sessionToken,
      codeOrToken: ownerOutbox!.code,
    });
    assert.equal(ownerVer.ok, true);
    assert.equal(ownerVer.account?.role, 'owner');

    const verifiedOwnerCheck = platformStore.verifyOwnerSession(ownerSignup.sessionToken);
    assert.equal(verifiedOwnerCheck.authorized, true);
    assert.equal(verifiedOwnerCheck.account?.role, 'owner');
  });

  it('5. Developer Console Moderation, Wallet Grants, Reports, Announcements & Append-Only Audit Logs', () => {
    const { platformStore } = createIsolatedPlatformTestEnv();

    // Provision verified Owner
    const ownerReg = platformStore.registerAccount({
      email: 'sufiyanmemon02072011@gmail.com',
      username: 'CommandOwner',
      password: 'OwnerMasterPassword2026',
    });
    const ownerRegOutbox = platformStore.getServerOutboxEntryForTesting('sufiyanmemon02072011@gmail.com');
    platformStore.verifyEmail({
      sessionToken: ownerReg.sessionToken,
      codeOrToken: ownerRegOutbox!.code,
    });
    const ownerAccount = platformStore.verifyOwnerSession(ownerReg.sessionToken).account!;

    // Provision target player
    const targetReg = platformStore.registerAccount({
      email: 'suspect@operationzero.gg',
      username: 'SuspectZero',
      password: 'SuspectPassword123',
    });
    const targetId = targetReg.account!.playerId;

    // Submit player report
    const repSub = platformStore.submitPlayerReport({
      sessionToken: targetReg.sessionToken!,
      reportedUsername: 'Aimbotter_99',
      category: 'cheating',
      subject: 'Suspicious snap aim in Neo-Cyberia',
      description: 'Player hit 12 consecutive headshots through smoke.',
    });
    assert.equal(repSub.ok, true);

    // Owner updates report with internal note (hidden from player) and public resolution note
    const repUpd = platformStore.updateReportByOwner({
      ownerAccount,
      reportId: repSub.report!.reportId,
      status: 'Resolved',
      priority: 'critical',
      internalNote: 'Confirmed telemetry anomaly in room ZERO-FFA1.',
      publicResolutionNote: 'Thank you. Action has been taken against the reported account.',
    });
    assert.equal(repUpd.ok, true);

    // Player viewing their own reports sees publicResolutionNote but NOT internalNotes
    const playerReports = platformStore.listReportsForPlayer(targetId);
    assert.equal(playerReports.length, 1);
    assert.equal(playerReports[0].status, 'Resolved');
    assert.equal(
      (playerReports[0] as unknown as Record<string, unknown>).internalNotes,
      undefined
    );

    // Owner grants currency to target player
    const grantRes = platformStore.adjustWalletByOwner({
      ownerAccount,
      targetPlayerId: targetId,
      deltaCoins: 15000,
      deltaDiamonds: 5000,
      reason: 'Tournament winner reward',
    });
    assert.equal(grantRes.ok, true);

    // Owner bans target player -> revokes target's active sessions
    const banRes = platformStore.moderateUserByOwner({
      ownerAccount,
      targetPlayerId: targetId,
      actionType: 'ban',
      reason: 'Confirmed cheating violation',
    });
    assert.equal(banRes.ok, true);
    assert.equal(
      platformStore.authenticateSession(targetReg.sessionToken).authenticated,
      false
    );

    // Verify append-only audit logs recorded all owner actions
    const logs = platformStore.listAuditLogs();
    assert.ok(logs.length >= 3);
  });

  it('6. Preserves All 92 Weapons, 4 Maps (Including Neo-Cyberia 1999) & 7 Game Modes', () => {
    assert.equal(ALL_WEAPONS_LIST.length, 92);
    const mapIds = ['neon_foundry', 'dustline_outpost', 'skyport_terminal', 'cyberia_1999'];
    for (const id of mapIds) {
      assert.equal(getMapById(id).id, id);
    }
    assert.equal(Object.keys(GAME_MODE_CATALOG).length, 7);
    assert.equal(OWNER_COMMAND_CENTER_101_PAGES.length, 101);
  });

  it('7. Five-Level Account Access System, Reserved Developer Identity, Creator Studio Quotas & Personalized Gifts', () => {
    const { platformStore, economyManager } = createIsolatedPlatformTestEnv();

    // Non-owner cannot register reserved 'Developer' callsign
    const blockedDev = platformStore.registerAccount({
      email: 'impersonator@operationzero.gg',
      username: 'Developer',
      password: 'ValidPassword123',
    });
    assert.equal(blockedDev.ok, false);
    assert.equal(blockedDev.reason, 'RESERVED_OWNER_CALLSIGN');

    // Owner email can register the reserved 'Developer' callsign and receives 'Sufiyan' displayName
    const ownerSignup = platformStore.registerAccount({
      email: 'sufiyanmemon02072011@gmail.com',
      username: 'Developer',
      password: 'OwnerMasterPassword2026',
    });
    assert.equal(ownerSignup.ok, true);
    assert.equal(ownerSignup.account?.username, 'Developer');
    assert.equal(ownerSignup.account?.displayName, 'Sufiyan');

    const ownerOutbox = platformStore.getServerOutboxEntryForTesting('sufiyanmemon02072011@gmail.com');
    platformStore.verifyEmail({
      sessionToken: ownerSignup.sessionToken,
      codeOrToken: ownerOutbox!.code,
    });
    const ownerAccount = platformStore.verifyOwnerSession(ownerSignup.sessionToken).account!;

    // Register a friend account and promote to Level 4 Creator
    const friendReg = platformStore.registerAccount({
      email: 'trustedfriend@operationzero.gg',
      username: 'TrustedCreator',
      password: 'CreatorPassword123',
    });
    const friendId = friendReg.account!.playerId;

    const assignCreator = platformStore.assignAccountTierByOwner({
      ownerAccount,
      targetPlayerId: friendId,
      tier: 'creator',
      durationPreset: '30d',
      reason: 'Trusted Creator appointment',
    });
    assert.equal(assignCreator.ok, true);
    assert.equal(assignCreator.account?.tier, 'creator');
    assert.equal(assignCreator.account?.unlimitedWallet, true);

    // Creator can access Creator Studio and create a campaign within quota
    const creatorCheck = platformStore.verifyCreatorOrOwnerSession(friendReg.sessionToken);
    assert.equal(creatorCheck.authorized, true);
    assert.equal(creatorCheck.tier, 'creator');

    const overQuotaCamp = platformStore.createCampaignByCreatorOrOwner({
      actorAccount: creatorCheck.account!,
      name: 'Over Quota Attempt',
      rewardCoins: 99999,
      rewardDiamonds: 100,
      maxClaims: 50,
    });
    assert.equal(overQuotaCamp.ok, false);

    const validCreatorCamp = platformStore.createCampaignByCreatorOrOwner({
      actorAccount: creatorCheck.account!,
      name: 'Creator Community Drop',
      rewardCoins: 2500,
      rewardDiamonds: 150,
      maxClaims: 50,
    });
    assert.equal(validCreatorCamp.ok, true);
    assert.equal(validCreatorCamp.plainCode?.length, 6);

    // Free Access Member (Level 2) can claim Free-Access-eligible Marketplace items for 0 cost
    const freeAccessReg = platformStore.registerAccount({
      email: 'freemember@operationzero.gg',
      username: 'FreeAccessOp',
      password: 'MemberPassword123',
    });
    const freeMemberId = freeAccessReg.account!.playerId;
    platformStore.assignAccountTierByOwner({
      ownerAccount,
      targetPlayerId: freeMemberId,
      tier: 'free_access',
      durationPreset: 'permanent',
      reason: 'Free Access tier test',
    });

    const freeClaimRes = economyManager.purchaseOrEquipCosmetic({
      playerId: freeMemberId,
      cosmeticId: 'wrap_neon_pulse',
      currency: 'coins',
      accountTier: 'free_access',
      freeAccessEligible: true,
      equipImmediately: false,
    });
    assert.equal(freeClaimRes.ok, true);
    assert.equal(freeClaimRes.status, 'purchased_and_equipped');
    assert.ok(freeClaimRes.wallet?.unlockedCosmetics.includes('wrap_neon_pulse'));
    assert.notEqual(freeClaimRes.wallet?.equipped.weapon_skin, 'wrap_neon_pulse');

    // Player submits Gift Request -> Owner approves -> Player claims Personalized Gift
    const giftReqSub = platformStore.submitGiftRequest({
      sessionToken: freeAccessReg.sessionToken!,
      requestedCategory: 'currency',
      requestedItemName: '3,000 N-Coins + 100 Diamonds',
      requestedCoins: 3000,
      requestedDiamonds: 100,
      reason: 'Saving up for Cyberia operator skin!',
    });
    assert.equal(giftReqSub.ok, true);

    const resolveGift = platformStore.resolveGiftRequestByOwner({
      ownerAccount,
      requestId: giftReqSub.request!.requestId,
      status: 'Approved',
      ownerResponseNote: 'Approved by Sufiyan!',
      grantCoins: 3000,
      grantDiamonds: 100,
    });
    assert.equal(resolveGift.ok, true);
    assert.ok(resolveGift.dispatchedGift);

    const pendingGifts = platformStore.listPendingGiftsForPlayer(freeMemberId);
    assert.equal(pendingGifts.length, 1);

    const claimGiftRes = platformStore.claimPersonalizedGift({
      playerId: freeMemberId,
      giftId: resolveGift.dispatchedGift!.giftId,
    });
    assert.equal(claimGiftRes.ok, true);
    assert.equal(platformStore.listPendingGiftsForPlayer(freeMemberId).length, 0);
  });

  it('8. Versioned 20x Harder XP Progression Curve Preserves Existing Player Levels Without Demotion', () => {
    // v1 curve: 500 XP per level -> 5,000 XP was Level 11
    assert.equal(ProgressionManager.computeLevelFromXp(5000, 1, 1), 11);
    // v2 curve: 10,000 XP per level (20x harder), but migrating a Level 11 player with 5,000 XP never demotes them
    assert.equal(ProgressionManager.computeLevelFromXp(5000, 2, 11), 11);
    // Earning 110,000 XP in v2 reaches Level 12
    assert.equal(ProgressionManager.computeLevelFromXp(110000, 2, 1), 12);
  });

  it('9. Guest Starter-Only Entitlements, Granular Entitlement Separation, Marketplace Price Overrides & Special Offers', () => {
    const { platformStore, economyManager } = createIsolatedPlatformTestEnv();

    // 9a. Guest wallet starts with starter cosmetics only (never all 92 Ultra Legendaries)
    const guestRes = platformStore.createGuestSession({ preferredCallsign: 'CleanGuest01' });
    assert.equal(guestRes.ok, true);
    const guestWallet = guestRes.wallet!;
    assert.equal(guestWallet.entitlements?.fullInventoryUnlock, false);
    assert.equal(guestWallet.entitlements?.unlimitedCoins, false);
    assert.equal(
      guestWallet.unlockedCosmetics.some((id) => id.startsWith('ultra_')),
      false,
      'Guest wallet must not auto-own Ultra Legendary skins'
    );

    const syncedGuestProfile = ProgressionManager.syncFromServerWallet(
      ProgressionManager.load(),
      guestWallet
    );
    assert.equal(
      syncedGuestProfile.unlockedCosmetics.some((id) => id.startsWith('ultra_')),
      false,
      'Synced Guest profile must only contain starter cosmetics'
    );

    // 9b. Owner Marketplace Price Override & Promotional Special Offer Discount Campaign
    economyManager.setItemPriceOverride({
      itemId: 'wrap_bloodmoon_ronin',
      costCoins: 2000,
      costDiamonds: 200,
      currencyMode: 'both',
      updatedBy: 'sufiyanmemon02072011@gmail.com',
    });
    const overriddenPrice = economyManager.getEffectiveItemPricing('wrap_bloodmoon_ronin');
    assert.equal(overriddenPrice.originalCoins, 2000);
    assert.equal(overriddenPrice.originalDiamonds, 200);

    const offer = economyManager.createOrUpdateOfferCampaign({
      title: 'CYBERIA 50% FLASH SALE',
      subtitle: 'Half price on Bloodmoon Ronin',
      description: 'Owner promotional campaign test',
      bannerTheme: 'solar_gold',
      badgeText: '50% OFF',
      itemIds: ['wrap_bloodmoon_ronin'],
      discountPercent: 50,
      durationPreset: '7d',
      createdBy: 'sufiyanmemon02072011@gmail.com',
    });
    const discountedPrice = economyManager.getEffectiveItemPricing('wrap_bloodmoon_ronin');
    assert.equal(discountedPrice.discountPercent, 50);
    assert.equal(discountedPrice.costCoins, 1000);
    assert.equal(discountedPrice.costDiamonds, 100);

    // Pause campaign -> price returns to 2000
    economyManager.controlOfferCampaign(offer.offerId, 'pause');
    assert.equal(economyManager.getEffectiveItemPricing('wrap_bloodmoon_ronin').costCoins, 2000);

    // Resume campaign -> price is 1000 again
    economyManager.controlOfferCampaign(offer.offerId, 'resume');
    assert.equal(economyManager.getEffectiveItemPricing('wrap_bloodmoon_ronin').costCoins, 1000);

    // 9c. Granular Entitlement Separation (Unlimited Coins without Full Inventory Unlock)
    const ownerReg = platformStore.registerAccount({
      email: 'sufiyanmemon02072011@gmail.com',
      username: 'SufiyanAdmin',
      password: 'OwnerMasterPassword2026',
    });
    const ownerOutbox = platformStore.getServerOutboxEntryForTesting('sufiyanmemon02072011@gmail.com');
    platformStore.verifyEmail({
      sessionToken: ownerReg.sessionToken,
      codeOrToken: ownerOutbox!.code,
    });
    const ownerAccount = platformStore.verifyOwnerSession(ownerReg.sessionToken).account!;

    const tierRes = platformStore.assignAccountTierByOwner({
      ownerAccount,
      targetPlayerId: guestWallet.playerId,
      tier: 'unlimited_wallet',
      durationPreset: '7d',
      reason: 'Grant Unlimited Coins only',
      grantUnlimitedCoins: true,
      grantUnlimitedDiamonds: false,
      grantFullInventory: false,
    });
    assert.equal(tierRes.ok, true);
    assert.equal(tierRes.account?.entitlements?.unlimitedCoins, true);
    assert.equal(tierRes.account?.entitlements?.unlimitedDiamonds, false);
    assert.equal(tierRes.account?.entitlements?.fullInventoryUnlock, false);

    // 9d. Personalized Gift with Cosmetic Reward + Time-Limited Full Inventory Unlock
    const giftRes = platformStore.createPersonalizedGift({
      actorAccount: ownerAccount,
      recipientPlayerId: guestWallet.playerId,
      title: 'VIP ARSENAL DROP',
      message: 'Enjoy 24h Full Arsenal access from Sufiyan!',
      occasionTheme: 'vip_honor',
      rewardCoins: 5000,
      rewardDiamonds: 250,
      rewardCosmeticIds: ['char_cyber_ronin_99'],
      grantUnlimitedCoins: true,
      grantUnlimitedDiamonds: true,
      grantFullInventory: true,
      entitlementDurationPreset: '24h',
    });
    assert.equal(giftRes.ok, true);

    const claimed = platformStore.claimPersonalizedGift({
      playerId: guestWallet.playerId,
      giftId: giftRes.gift!.giftId,
    });
    assert.equal(claimed.ok, true);
    assert.ok(claimed.wallet?.unlockedCosmetics.includes('char_cyber_ronin_99'));
    assert.equal(claimed.wallet?.entitlements?.fullInventoryUnlock, true);
  });
});



