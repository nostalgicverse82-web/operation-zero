import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { GameMode } from '../../shared/constants.ts';
import {
  DEFAULT_CURRENCY_RATIO_CONFIG,
  computeEquivalentDiamondPrice,
  validateCurrencyRatioConfig,
  validateDualCurrencyRelationship,
} from '../../shared/economy.ts';
import { getMapById } from '../../shared/mapData.ts';
import { COSMETIC_CATALOG } from '../../src/progression/ProgressionManager.ts';
import {
  GUNFIRE_INDICATOR_MAX_RANGE_M,
  computeGunfireDirectionalArcs,
  computeRadarColliderFootprints,
  computeRelativeBearingDeg,
  computeVisibleRadarBlips,
  projectWorldToRadar,
} from '../../src/world/TacticalRadarMath.ts';
import { EconomyManager } from '../EconomyManager.ts';
import { IdentityStore } from '../IdentityStore.ts';
import { SocialManager } from '../SocialManager.ts';
import { PlatformStore } from '../PlatformStore.ts';
import {
  setCustomFirebaseTokenVerifierForTests,
  verifyFirebaseIdToken,
} from '../FirebaseAuthVerifier.ts';

function makeTempFile(name: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opzero-polish-test-'));
  return path.join(dir, name);
}

describe('Final Release Polish — Part 1: Currency System & 111-Item Audit', () => {
  it('audits all active COSMETIC_CATALOG items: ordinary dual-currency items have N-Coins > Diamonds, and all 92 Special finishes stay 6,000–10,000 Diamonds ONLY', () => {
    const activeItems = COSMETIC_CATALOG;
    assert.ok(activeItems.length >= 111, `Expected >= 111 catalog items, got ${activeItems.length}`);

    const specialFinishes = activeItems.filter((item) => item.rarity === 'ultra_legendary');
    assert.equal(
      specialFinishes.length,
      92,
      `Expected all 92 ultra_legendary weapon finishes preserved, got ${specialFinishes.length}`
    );

    for (const special of specialFinishes) {
      assert.equal(
        special.currencyMode,
        'diamonds',
        `Special finish ${special.id} must remain Diamond-only`
      );
      assert.equal(special.creditCost, 0, `Special finish ${special.id} must have 0 creditCost`);
      const dia = special.diamondCost ?? 0;
      assert.ok(
        dia >= 6000 && dia <= 10000,
        `Special finish ${special.id} must stay within 6,000–10,000 Diamonds (got ${dia})`
      );
    }

    const ordinaryDualItems = activeItems.filter(
      (item) =>
        item.rarity !== 'ultra_legendary' &&
        item.creditCost > 0 &&
        item.currencyMode !== 'diamonds' &&
        item.currencyMode !== 'coins'
    );
    assert.ok(ordinaryDualItems.length >= 8, `Expected >= 8 ordinary dual-currency items, got ${ordinaryDualItems.length}`);

    for (const item of ordinaryDualItems) {
      const dia = item.diamondCost ?? 0;
      assert.ok(
        dia > 0 && dia < item.creditCost,
        `Ordinary item ${item.id} (${item.name}) must have 0 < diamondCost (${dia}) < creditCost (${item.creditCost})`
      );
    }

    const cyberiaBanner = activeItems.find((i) => i.id === 'banner_cyberia_skyline');
    assert.ok(cyberiaBanner, 'Cyberia Skyline Banner must exist');
    assert.equal(cyberiaBanner.creditCost, 1800);
    assert.equal(cyberiaBanner.diamondCost, 700);

    const cobaltSpectre = activeItems.find((i) => i.id === 'char_cobalt_spectre');
    assert.ok(cobaltSpectre, 'Cobalt Spectre operator must exist');
    assert.equal(cobaltSpectre.creditCost, 1800);
    assert.equal(cobaltSpectre.diamondCost, 700);
  });

  it('validates CurrencyRatioConfig, equivalent Diamond scaling, and dual-currency relationship rules', () => {
    assert.equal(DEFAULT_CURRENCY_RATIO_CONFIG.baseOrdinaryCoins, 1800);
    assert.equal(DEFAULT_CURRENCY_RATIO_CONFIG.baseOrdinaryDiamonds, 700);
    assert.equal(computeEquivalentDiamondPrice(1800, DEFAULT_CURRENCY_RATIO_CONFIG), 700);
    assert.equal(computeEquivalentDiamondPrice(900, DEFAULT_CURRENCY_RATIO_CONFIG), 350);

    assert.equal(
      validateCurrencyRatioConfig({
        baseOrdinaryCoins: 1000,
        baseOrdinaryDiamonds: 1500,
        updatedAt: Date.now(),
      }).ok,
      false,
      'Must reject inverted currency ratio where Diamonds >= N-Coins'
    );

    assert.equal(
      validateDualCurrencyRelationship({
        creditCost: 1800,
        diamondCost: 3600,
        currencyMode: 'both',
        isSpecialWeaponSkin: false,
      }).ok,
      false,
      'Must reject inverted dual-currency item pricing'
    );

    assert.equal(
      validateDualCurrencyRelationship({
        creditCost: 1800,
        diamondCost: 700,
        currencyMode: 'both',
        isSpecialWeaponSkin: false,
      }).ok,
      true
    );

    assert.equal(
      validateDualCurrencyRelationship({
        creditCost: 0,
        diamondCost: 8500,
        currencyMode: 'diamonds',
        isSpecialWeaponSkin: true,
      }).ok,
      true
    );
  });

  it('enforces server-side EconomyManager ratio updates, rejects inverted overrides, and catches stale expectedPrice with PRICE_CHANGED', () => {
    const economy = new EconomyManager(makeTempFile('economy.json'));

    // Reject inverted ratio update
    const badRatio = economy.updateCurrencyRatioConfig(
      { baseOrdinaryCoins: 1000, baseOrdinaryDiamonds: 1200 },
      'owner_test'
    );
    assert.equal(badRatio.ok, false);

    // Accept valid Owner ratio update
    const goodRatio = economy.updateCurrencyRatioConfig(
      { baseOrdinaryCoins: 2000, baseOrdinaryDiamonds: 800 },
      'owner_test'
    );
    assert.equal(goodRatio.ok, true);
    assert.equal(economy.getCurrencyRatioConfig().baseOrdinaryCoins, 2000);
    assert.equal(economy.getCurrencyRatioConfig().baseOrdinaryDiamonds, 800);

    // Reject inverted item price override on ordinary item
    const badOverride = economy.setItemPriceOverride({
      itemId: 'banner_cyberia_skyline',
      creditCost: 1800,
      diamondCost: 3600,
      currencyMode: 'both',
      updatedBy: 'owner_test',
    });
    assert.equal(badOverride.ok, false);

    // Accept valid item price override
    const goodOverride = economy.setItemPriceOverride({
      itemId: 'banner_cyberia_skyline',
      creditCost: 1600,
      diamondCost: 600,
      currencyMode: 'both',
      updatedBy: 'owner_test',
    });
    assert.equal(goodOverride.ok, true);

    // Fund test player and test stale expectedPrice -> PRICE_CHANGED
    const playerId = 'player_currency_check';
    const wallet = economy.getOrCreateWallet(playerId);
    wallet.credits = 5000;
    wallet.diamonds = 2000;

    const staleAttempt = economy.purchaseOrEquipCosmetic({
      playerId,
      cosmeticId: 'banner_cyberia_skyline',
      currency: 'diamonds',
      expectedPrice: 700, // stale price after Owner override to 600
    });
    assert.equal(staleAttempt.ok, false);
    assert.equal(staleAttempt.code, 'PRICE_CHANGED');

    // Valid purchase with current live price deducts ONLY Diamonds, never N-Coins
    const beforeCoins = wallet.credits;
    const beforeDiamonds = wallet.diamonds;
    const validPurchase = economy.purchaseOrEquipCosmetic({
      playerId,
      cosmeticId: 'banner_cyberia_skyline',
      currency: 'diamonds',
      expectedPrice: 600,
    });
    assert.equal(validPurchase.ok, true);
    const after = economy.getOrCreateWallet(playerId);
    assert.equal(after.diamonds, beforeDiamonds - 600);
    assert.equal(after.credits, beforeCoins, 'N-Coins must NOT be deducted on Diamond purchase');
  });
});

describe('Final Release Polish — Parts 6 & 7: Live Tactical Minimap & Directional Gunfire', () => {
  it('projects world coordinates accurately in North-Up and Player-Facing modes using Three.js yaw', () => {
    const localPos = { x: 0, y: 0, z: 0 };

    // Facing North (yaw = 0 => forward is -Z, right is +X)
    const aheadFacing = projectWorldToRadar(0, -17, localPos, 0, 34, 'player_facing');
    assert.ok(Math.abs(aheadFacing.nx) < 1e-6);
    assert.ok(Math.abs(aheadFacing.ny - -0.5) < 1e-6, 'Target directly ahead must project to -Y (top)');

    const rightFacing = projectWorldToRadar(17, 0, localPos, 0, 34, 'player_facing');
    assert.ok(Math.abs(rightFacing.nx - 0.5) < 1e-6, 'Target directly right must project to +X');
    assert.ok(Math.abs(rightFacing.ny) < 1e-6);

    // Facing East (yaw = -Math.PI/2 => forward is +X, right is +Z)
    const eastAhead = projectWorldToRadar(17, 0, localPos, -Math.PI / 2, 34, 'player_facing');
    assert.ok(Math.abs(eastAhead.nx) < 1e-5);
    assert.ok(Math.abs(eastAhead.ny - -0.5) < 1e-5, 'East target when facing East must project to top');

    // In North-Up mode, East target stays on +X regardless of localYaw
    const eastNorthUp = projectWorldToRadar(17, 0, localPos, -Math.PI / 2, 34, 'north_up');
    assert.ok(Math.abs(eastNorthUp.nx - 0.5) < 1e-5);
    assert.ok(Math.abs(eastNorthUp.ny) < 1e-5);
  });

  it('extracts real arena collider footprints and enforces anti-wallhack enemy visibility', () => {
    const map = getMapById('neon_foundry');
    const footprints = computeRadarColliderFootprints(
      map,
      { x: 0, y: 0, z: 0 },
      0,
      52,
      'player_facing'
    );
    assert.ok(footprints.length > 5, 'Real arena map must produce structural radar footprints');

    // Place a solid test wall between (0, 0, 0) and (0, 0, -20)
    const testMap = {
      ...map,
      colliders: [
        {
          id: 'wall_center',
          minX: -6,
          maxX: 6,
          minY: 0,
          maxY: 4,
          minZ: -11,
          maxZ: -9,
          color: 0x334155,
          material: 'concrete' as const,
        },
      ],
    };

    const nowMs = 10000;
    const blips = computeVisibleRadarBlips({
      mode: GameMode.TDM,
      map: testMap,
      localPlayerId: 'local',
      localTeam: 'alpha',
      localPos: { x: 0, y: 0, z: 0 },
      localYaw: 0,
      rangeMeters: 52,
      orientationMode: 'player_facing',
      nowMs,
      actors: [
        // Teammate behind wall -> always visible
        {
          id: 'ally_1',
          name: 'Ally',
          team: 'alpha',
          position: { x: -2, y: 0, z: -20 },
          yaw: 0,
          alive: true,
        },
        // Silent enemy behind solid wall -> MUST be hidden (anti-wallhack)
        {
          id: 'enemy_hidden',
          name: 'Hidden',
          team: 'omega',
          position: { x: 0, y: 0, z: -20 },
          yaw: 0,
          alive: true,
        },
        // Enemy behind wall who just fired unsuppressed -> revealed as gunfire ping
        {
          id: 'enemy_shooting',
          name: 'Shooter',
          team: 'omega',
          position: { x: 2, y: 0, z: -20 },
          yaw: 0,
          alive: true,
          lastUnsuppressedShotAtMs: nowMs - 300,
        },
        // Enemy in direct clear LOS (to the right, unobstructed) -> visible via LOS
        {
          id: 'enemy_los',
          name: 'Visible',
          team: 'omega',
          position: { x: 18, y: 0, z: 0 },
          yaw: 0,
          alive: true,
        },
      ],
    });

    const ids = new Set(blips.map((b) => b.id));
    assert.equal(ids.has('ally_1'), true, 'Teammates must always show on minimap');
    assert.equal(ids.has('enemy_hidden'), false, 'Occluded silent enemy must NOT leak (anti-wallhack)');
    assert.equal(ids.has('enemy_shooting'), true, 'Enemy who recently fired must appear as gunfire ping');
    assert.equal(ids.has('enemy_los'), true, 'Enemy in direct LOS must appear on minimap');
    assert.equal(
      blips.find((b) => b.id === 'enemy_shooting')?.kind,
      'enemy_gunfire'
    );
    assert.equal(blips.find((b) => b.id === 'enemy_los')?.kind, 'enemy_los');
  });

  it('computes accurate directional gunfire bearings, filters distant shots, and clusters bursts by 24° sectors', () => {
    const localPos = { x: 0, y: 0, z: 0 };
    const nowMs = 5000;

    // Facing North (yaw = 0)
    assert.ok(Math.abs(computeRelativeBearingDeg({ x: 0, y: 0, z: -15 }, localPos, 0) - 0) < 0.1);
    assert.ok(Math.abs(computeRelativeBearingDeg({ x: 15, y: 0, z: 0 }, localPos, 0) - 90) < 0.1);
    assert.ok(Math.abs(computeRelativeBearingDeg({ x: -15, y: 0, z: 0 }, localPos, 0) - -90) < 0.1);
    assert.ok(
      Math.abs(Math.abs(computeRelativeBearingDeg({ x: 0, y: 0, z: 15 }, localPos, 0)) - 180) < 0.1
    );

    const arcs = computeGunfireDirectionalArcs({
      localPos,
      localYaw: 0,
      nowMs,
      events: [
        // Two shots in the same ~90° right sector -> should cluster into 1 arc with burstCount=2 and highest tier
        {
          id: 's1',
          sourcePos: { x: 18, y: 0, z: 0 },
          tier: 'nearby_gunfire',
          createdAtMs: nowMs - 100,
          expiresAtMs: nowMs + 800,
        },
        {
          id: 's2',
          sourcePos: { x: 18, y: 0, z: 1 },
          tier: 'near_miss',
          createdAtMs: nowMs - 50,
          expiresAtMs: nowMs + 900,
        },
        // Distant unrelated shot (> 48m, not damage_hit) -> MUST be ignored
        {
          id: 's_far',
          sourcePos: { x: 0, y: 0, z: -(GUNFIRE_INDICATOR_MAX_RANGE_M + 25) },
          tier: 'nearby_gunfire',
          createdAtMs: nowMs - 50,
          expiresAtMs: nowMs + 800,
        },
        // Damage hit from behind -> MUST appear with highest tier even if far
        {
          id: 's_dmg',
          sourcePos: { x: 0, y: 0, z: 55 },
          tier: 'damage_hit',
          createdAtMs: nowMs - 40,
          expiresAtMs: nowMs + 1100,
        },
      ],
    });

    assert.equal(arcs.length, 2, 'Expected 2 clustered directional arcs (right burst + rear damage)');
    const rightArc = arcs.find((a) => Math.abs(a.relativeAngleDeg - 90) < 15);
    assert.ok(rightArc, 'Right sector arc must exist');
    assert.equal(rightArc.burstCount, 2, 'Shots in same 24° sector must cluster cleanly');
    assert.equal(rightArc.tier, 'near_miss', 'Clustered sector must preserve highest threat tier');

    const rearArc = arcs.find((a) => Math.abs(Math.abs(a.relativeAngleDeg) - 180) < 15);
    assert.ok(rearArc, 'Rear damage arc must exist');
    assert.equal(rearArc.tier, 'damage_hit');
    assert.ok(rearArc.alpha > rightArc.alpha, 'damage_hit should have stronger opacity than near_miss');
  });
});

describe('Final Release Polish — Parts 8 & 9: Firebase Auth, Safe Migration & Owner Directory', () => {
  it('supports Firebase token verifier test hook and preserves existing accounts, wallets, and guest progress on linking', async () => {
    // 1) Verify custom verifier hook in FirebaseAuthVerifier
    const sampleValidJwt = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1aWQiOiJmYl91aWRfYWxwaGFfMDAxIn0.signature';
    setCustomFirebaseTokenVerifierForTests(async (token) => {
      if (token === sampleValidJwt) {
        return {
          ok: true,
          identity: {
            uid: 'fb_uid_alpha_001',
            email: 'pilot.alpha@example.com',
            emailVerified: true,
            displayName: 'PilotAlpha',
            provider: 'firebase_google',
          },
        };
      }
      return { ok: false, code: 'INVALID_TOKEN', message: 'Invalid token' };
    });

    try {
      const verified = await verifyFirebaseIdToken(sampleValidJwt);
      assert.equal(verified.ok, true);
      if (verified.ok) {
        assert.equal(verified.identity.uid, 'fb_uid_alpha_001');
        assert.equal(verified.identity.provider, 'firebase_google');
      }
    } finally {
      setCustomFirebaseTokenVerifierForTests(null);
    }

    // 2) PlatformStore Firebase identity lifecycle
    const economy = new EconomyManager(makeTempFile('fb-economy.json'));
    const identityStore = new IdentityStore(makeTempFile('fb-identities.json'));
    const socialManager = new SocialManager(identityStore, makeTempFile('fb-social.json'));
    const store = new PlatformStore({
      identityStore,
      economyManager: economy,
      socialManager,
      customFilePath: makeTempFile('fb-platform.json'),
      bootstrapDefaultOwner: true,
    });

    // Create an existing local registered account with custom wallet balance
    const localSignup = store.registerAccount({
      email: 'veteran@example.com',
      username: 'VeteranOp',
      password: 'Password123!',
      acceptTerms: true,
    });
    assert.equal(localSignup.ok, true);
    const originalPlayerId = localSignup.account!.playerId;
    const vetWallet = economy.getOrCreateWallet(originalPlayerId);
    vetWallet.credits += 4200;
    vetWallet.diamonds += 950;
    const preLinkCoins = vetWallet.credits;
    const preLinkDiamonds = vetWallet.diamonds;

    // Attempt login with UNVERIFIED Firebase email matching veteran@example.com -> MUST be blocked with EMAIL_VERIFICATION_REQUIRED_TO_LINK!
    const unverifiedAttempt = store.authenticateWithFirebaseIdentity({
      firebaseUid: 'fb_uid_unverified_spoof',
      email: 'veteran@example.com',
      emailVerified: false,
      provider: 'firebase_email',
      preferredUsername: 'VeteranOp',
    });
    assert.equal(unverifiedAttempt.ok, false);
    assert.equal(
      unverifiedAttempt.reason,
      'EMAIL_VERIFICATION_REQUIRED_TO_LINK',
      'Unverified Firebase email must NEVER link/hijack an existing account'
    );

    // Attempt login with SAME display name ('VeteranOp') but different verified email -> MUST NOT merge by display name!
    const sameNameDifferentEmail = store.authenticateWithFirebaseIdentity({
      firebaseUid: 'fb_uid_other_person',
      email: 'other.person@example.com',
      emailVerified: true,
      provider: 'firebase_google',
      preferredUsername: 'VeteranOp',
    });
    assert.equal(sameNameDifferentEmail.ok, true);
    assert.notEqual(
      sameNameDifferentEmail.account!.playerId,
      originalPlayerId,
      'Accounts must NEVER merge by display name alone'
    );

    // Now login with VERIFIED Firebase email matching veteran@example.com -> MUST link safely & preserve wallet
    const verifiedLink = store.authenticateWithFirebaseIdentity({
      firebaseUid: 'fb_uid_veteran_real',
      email: 'veteran@example.com',
      emailVerified: true,
      provider: 'firebase_google',
      preferredUsername: 'VeteranOp',
    });
    assert.equal(verifiedLink.ok, true);
    assert.equal(verifiedLink.linkedExisting, true);
    assert.equal(
      verifiedLink.account!.playerId,
      originalPlayerId,
      'Verified Firebase email must link to existing playerId'
    );
    const postLinkWallet = economy.getOrCreateWallet(originalPlayerId);
    assert.equal(postLinkWallet.credits, preLinkCoins);
    assert.equal(postLinkWallet.diamonds, preLinkDiamonds);

    // Repeat login on another device by Firebase UID resolves the exact same account
    const repeatLogin = store.authenticateWithFirebaseIdentity({
      firebaseUid: 'fb_uid_veteran_real',
      email: 'veteran@example.com',
      emailVerified: true,
      provider: 'firebase_google',
    });
    assert.equal(repeatLogin.ok, true);
    assert.equal(repeatLogin.account!.playerId, originalPlayerId);

    // Guest-to-Firebase upgrade preserves guest playerId and wallet
    const guest = store.createGuestSession({ preferredCallsign: 'GuestRunner_77' });
    assert.equal(guest.ok, true);
    const guestId = guest.account!.playerId;
    const gWallet = economy.getOrCreateWallet(guestId);
    gWallet.credits += 1250;
    gWallet.diamonds += 300;
    const guestCoinsBefore = gWallet.credits;
    const guestDiamondsBefore = gWallet.diamonds;

    const upgraded = store.authenticateWithFirebaseIdentity({
      firebaseUid: 'fb_uid_upgraded_guest',
      email: 'upgraded.guest@example.com',
      emailVerified: true,
      provider: 'firebase_email',
      guestSessionToken: guest.sessionToken,
      preferredUsername: 'PermanentOp',
    });
    assert.equal(upgraded.ok, true);
    assert.equal(upgraded.account!.playerId, guestId, 'Guest upgrade must keep same playerId');
    assert.equal(upgraded.account!.accountType, 'registered');
    assert.equal(upgraded.account!.firebaseUid, 'fb_uid_upgraded_guest');
    assert.equal(economy.getOrCreateWallet(guestId).credits, guestCoinsBefore);
    assert.equal(economy.getOrCreateWallet(guestId).diamonds, guestDiamondsBefore);

    // Owner Account Directory search by firebaseUid finds the linked user with provider + verified status
    const dir = store.searchDirectoryForOwner({ q: 'fb_uid_veteran_real' });
    assert.equal(dir.users.length, 1);
    assert.equal(dir.users[0].playerId, originalPlayerId);
    assert.equal(dir.users[0].firebaseUid, 'fb_uid_veteran_real');
    assert.equal(dir.users[0].authProvider, 'firebase_google');
    assert.equal(dir.users[0].emailVerified, true);
  });
});
