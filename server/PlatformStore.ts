import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { COSMETIC_CATALOG, ProgressionManager } from '../src/progression/ProgressionManager.ts';
import {
  type OwnerDirectoryUserDto,
  type RecipientResolveResponse,
} from '../shared/protocol.ts';
import { type EconomyManager, type ServerPlayerEconomyRecord } from './EconomyManager.ts';
import { type IdentityStore } from './IdentityStore.ts';
import { type SocialManager } from './SocialManager.ts';

export type PlayerWalletRecord = ServerPlayerEconomyRecord;

export type AccountType = 'registered' | 'guest' | 'owner';
export type AccountRole = 'player' | 'owner';
export type AccountTier =
  | 'standard'
  | 'free_access'
  | 'unlimited_wallet'
  | 'creator'
  | 'owner';
export type AccountStatus = 'active' | 'muted' | 'suspended' | 'banned' | 'deleted';

export interface PlatformUserAccount {
  playerId: string;
  username: string;
  displayName?: string;
  normalizedUsername: string;
  email: string | null;
  normalizedEmail: string | null;
  accountType: AccountType;
  role: AccountRole;
  tier?: AccountTier;
  tierExpiresAtMs?: number;
  customPermissions?: string[];
  unlimitedWallet?: boolean;
  entitlements?: {
    unlimitedCoins: boolean;
    unlimitedDiamonds: boolean;
    fullInventoryUnlock: boolean;
    unlimitedCoinsExpiresAtMs?: number;
    unlimitedDiamondsExpiresAtMs?: number;
    fullInventoryExpiresAtMs?: number;
  };
  emailVerified: boolean;
  firebaseUid?: string | null;
  authProvider?: 'firebase_email' | 'firebase_google' | 'local' | 'guest';
  status: AccountStatus;
  statusReason?: string;
  statusExpiresAtMs?: number;
  upgradedFromGuestId?: string;
  upgradedToPlayerId?: string;
  registrationBonusClaimed?: boolean;
  registrationBonusClaimedAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
  lastLoginAtMs: number;
  lastSeenAtMs: number;
}

export interface CreatorQuotaConfig {
  maxCampaignsPerDay: number;
  maxClaimsPerCode: number;
  maxCoinsPerReward: number;
  maxDiamondsPerReward: number;
  maxXpPerReward: number;
  allowCosmeticRewards: boolean;
  allowPersonalizedGifts: boolean;
}

export type PersonalizedGiftStatus =
  | 'PENDING'
  | 'DELIVERED'
  | 'OPENED'
  | 'CLAIMED'
  | 'EXPIRED';

export interface PersonalizedGiftRecord {
  giftId: string;
  recipientPlayerId: string;
  recipientUsername: string;
  senderPlayerId: string;
  senderDisplayName: string;
  senderRole: 'owner' | 'creator';
  title: string;
  headline?: string;
  message: string;
  occasionTheme?:
    | 'special_drop'
    | 'celebration'
    | 'seasonal_reward'
    | 'legendary_delivery'
    | 'anniversary'
    | 'welcome_gift'
    | 'custom_occasion'
    | 'tournament_champion'
    | 'vip_honor'
    | 'creator_tribute';
  rewardCoins: number;
  rewardDiamonds: number;
  rewardXp: number;
  rewardCosmeticId?: string;
  rewardCosmeticIds?: string[];
  grantUnlimitedCoins?: boolean;
  grantUnlimitedDiamonds?: boolean;
  grantFullInventory?: boolean;
  entitlementDurationPreset?: 'permanent' | '24h' | '7d' | '30d' | '90d' | 'custom';
  entitlementDurationHours?: number;
  claimCode?: string;
  idempotencyKey?: string;
  status?: PersonalizedGiftStatus;
  deliveredAtMs?: number;
  openedAtMs?: number;
  expiresAtMs?: number;
  claimed: boolean;
  claimedAtMs?: number;
  createdAtMs: number;
}

export type GiftRequestStatus =
  | 'Pending'
  | 'Approved'
  | 'Declined'
  | 'AlternativeGranted'
  | 'ClarificationRequested';

export interface GiftRequestRecord {
  requestId: string;
  playerId: string;
  username: string;
  requestedCategory: 'weapon_skin' | 'character_skin' | 'currency' | 'bundle' | 'other';
  requestedItemId?: string;
  requestedItemName: string;
  requestedCoins?: number;
  requestedDiamonds?: number;
  reason: string;
  status: GiftRequestStatus;
  ownerResponseNote?: string;
  grantedGiftId?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PlatformUserCredential {
  playerId: string;
  passwordHash: string;
  passwordSalt: string;
  algorithm: 'scrypt';
  failedAttempts: number;
  lockedUntilMs: number;
  passwordUpdatedAtMs: number;
  needsPasswordSetup?: boolean;
}

export interface EmailVerificationRecord {
  verificationId: string;
  playerId: string;
  email: string;
  codeHash: string;
  tokenHash: string;
  failedAttempts: number;
  expiresAtMs: number;
  consumedAtMs?: number;
  createdAtMs: number;
}

export interface PasswordResetRecord {
  resetId: string;
  playerId: string;
  email: string;
  codeHash: string;
  tokenHash: string;
  failedAttempts: number;
  expiresAtMs: number;
  consumedAtMs?: number;
  createdAtMs: number;
}

export interface PlatformSessionRecord {
  sessionId: string;
  sessionToken: string; // Synchronized with IdentityStore token for multiplayer socket compatibility
  tokenHash: string;
  refreshTokenHash: string;
  playerId: string;
  accountType: AccountType;
  role: AccountRole;
  deviceLabel: string;
  ipHint: string;
  userAgent: string;
  rememberMe: boolean;
  ownerPinVerified: boolean;
  createdAtMs: number;
  lastActiveAtMs: number;
  expiresAtMs: number;
  revokedAtMs?: number;
}

export interface CloudPlayerProfileRecord {
  playerId: string;
  callsign: string;
  level: number;
  xp: number;
  equippedWeaponId: string;
  equippedCharacterSkin: string;
  equippedWeaponSkin: string;
  equippedEmblem: string;
  careerKills: number;
  careerDeaths: number;
  careerMatches: number;
  careerWins: number;
  careerHeadshots: number;
  privacySettings: {
    allowFriendRequests: boolean;
    allowPartyInvites: boolean;
    allowDirectMessages: 'everyone' | 'friends_only' | 'none';
    showOnlineStatus: boolean;
  };
  profileJson: Record<string, unknown>;
  loadoutsJson: unknown[];
  updatedAtMs: number;
}

export type ReportCategory =
  | 'cheating'
  | 'abusive_chat'
  | 'offensive_username'
  | 'exploit_bug'
  | 'harassment'
  | 'payment_issue'
  | 'account_problem'
  | 'technical_crash';

export type ReportStatus =
  | 'New'
  | 'Reviewing'
  | 'Investigating'
  | 'Waiting'
  | 'Resolved'
  | 'Rejected';

export type ReportPriority = 'low' | 'normal' | 'high' | 'critical';

export interface PlayerReportInternalNote {
  noteId: string;
  authorEmail: string;
  text: string;
  createdAtMs: number;
}

export interface PlayerReportRecord {
  reportId: string;
  reporterPlayerId: string;
  reporterUsername: string;
  reportedPlayerId?: string;
  reportedUsername?: string;
  category: ReportCategory;
  priority: ReportPriority;
  status: ReportStatus;
  subject: string;
  description: string;
  roomId?: string;
  matchMode?: string;
  publicResolutionNote?: string;
  internalNotes: PlayerReportInternalNote[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ModerationActionRecord {
  actionId: string;
  targetPlayerId: string;
  targetUsername: string;
  actorPlayerId: string;
  actorEmail: string;
  actionType:
    | 'warn'
    | 'mute'
    | 'unmute'
    | 'suspend'
    | 'ban'
    | 'unban'
    | 'force_logout'
    | 'reset_username'
    | 'verify_email'
    | 'reset_progression';
  reason: string;
  durationSec?: number;
  expiresAtMs?: number;
  createdAtMs: number;
}

export interface AnnouncementRecord {
  announcementId: string;
  title: string;
  category: 'update' | 'patch_notes' | 'maintenance' | 'security' | 'event' | 'promo';
  summary: string;
  body: string;
  pinned: boolean;
  published: boolean;
  authorName: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AdminAuditLogRecord {
  auditId: string;
  actorPlayerId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  details: Record<string, unknown>;
  ipHint: string;
  createdAtMs: number;
}

export interface ErrorReportRecord {
  errorId: string;
  source: 'frontend' | 'backend' | 'websocket' | 'webgl';
  severity: 'warning' | 'error' | 'fatal';
  message: string;
  stack?: string;
  route?: string;
  playerId?: string;
  userAgent?: string;
  occurrences: number;
  resolved: boolean;
  firstSeenAtMs: number;
  lastSeenAtMs: number;
}

export interface WalletLedgerEntry {
  ledgerId: string;
  playerId: string;
  txType:
    | 'grant'
    | 'purchase'
    | 'redeem'
    | 'admin_adjust'
    | 'match_reward'
    | 'registration_bonus';
  deltaCoins: number;
  deltaDiamonds: number;
  balanceCoinsAfter: number;
  balanceDiamondsAfter: number;
  referenceId?: string;
  reason: string;
  actorId?: string;
  createdAtMs: number;
}

export interface GamePlatformConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowNewRegistrations: boolean;
  allowGuestAccounts: boolean;
  globalChatEnabled: boolean;
  disabledMapIds: string[];
  disabledModeIds: string[];
  disabledWeaponIds: string[];
  freeAccessDisabledItemIds?: string[];
  creatorQuotas?: CreatorQuotaConfig;
  xpMultiplier?: number;
  ownerSecurityPinHash?: string;
  updatedAtMs: number;
}

interface PlatformDatabasePayload {
  version: number;
  users: PlatformUserAccount[];
  credentials: PlatformUserCredential[];
  verifications: EmailVerificationRecord[];
  passwordResets: PasswordResetRecord[];
  sessions: PlatformSessionRecord[];
  profiles: CloudPlayerProfileRecord[];
  reports: PlayerReportRecord[];
  moderationActions: ModerationActionRecord[];
  announcements: AnnouncementRecord[];
  auditLogs: AdminAuditLogRecord[];
  errorReports: ErrorReportRecord[];
  walletLedger: WalletLedgerEntry[];
  personalizedGifts?: PersonalizedGiftRecord[];
  giftRequests?: GiftRequestRecord[];
  config: GamePlatformConfig;
}

const DEFAULT_ANNOUNCEMENTS: AnnouncementRecord[] = [
  {
    announcementId: 'ann_cyberia_1999_expansion',
    title: 'NEO-CYBERIA 1999 MEGACITY & DUAL LEGENDARY OPERATORS LIVE',
    category: 'update',
    summary:
      'Explore the 1,200m × 1,200m Tokyo-inspired cyberpunk megacity with enterable 4-floor skyscrapers, plus Vanguard Mk-IX Aegis & Kuro-Oni Mk-X Shogun operators.',
    body: 'Welcome to OPERATION ZERO: NEO-CYBERIA 1999. Deploy into 10 interconnected districts including Cyberia Central Tower 01 (4 interior combat floors + rooftop helipad), Shinto Electric Market, Tokyo Scramble Crossroads, and Old Cyberia Residential alleys. Cloud Profiles, Registered Accounts, Guest-to-Account Upgrades, and 6-Digit Promotional Supply Drops are now online.',
    pinned: true,
    published: true,
    authorName: 'OPERATION ZERO COMMAND',
    createdAtMs: Date.now() - 3600_000 * 12,
    updatedAtMs: Date.now() - 3600_000 * 12,
  },
  {
    announcementId: 'ann_account_cloud_sync',
    title: 'CLOUD ACCOUNTS, SECURITY SESSIONS & GUEST UPGRADE SYSTEM',
    category: 'security',
    summary:
      'Protect your operator callsign, N-Coins, Diamonds, and 92-weapon progression with a verified OPERATION ZERO account.',
    body: 'Operatives playing on Guest sessions can now upgrade to a permanent Registered Account at any time from the top command bar or Settings -> Account & Security without losing XP, unlocked cosmetics, or loadout presets.',
    pinned: false,
    published: true,
    authorName: 'ARGON SECURITY DIVISION',
    createdAtMs: Date.now() - 3600_000 * 6,
    updatedAtMs: Date.now() - 3600_000 * 6,
  },
];

export class PlatformStore {
  private readonly filePath: string;
  private readonly identityStore: IdentityStore;
  private readonly economyManager: EconomyManager;
  private readonly socialManager: SocialManager;

  private usersById = new Map<string, PlatformUserAccount>();
  private userIdByNormalizedEmail = new Map<string, string>();
  private userIdByNormalizedUsername = new Map<string, string>();
  private userIdByFirebaseUid = new Map<string, string>();
  private credentialsById = new Map<string, PlatformUserCredential>();
  private verifications = new Map<string, EmailVerificationRecord>();
  private passwordResets = new Map<string, PasswordResetRecord>();
  private sessionsByTokenHash = new Map<string, PlatformSessionRecord>();
  private sessionsById = new Map<string, PlatformSessionRecord>();
  private profilesById = new Map<string, CloudPlayerProfileRecord>();
  private reportsById = new Map<string, PlayerReportRecord>();
  private moderationActions: ModerationActionRecord[] = [];
  private announcementsById = new Map<string, AnnouncementRecord>();
  private auditLogs: AdminAuditLogRecord[] = [];
  private errorReportsById = new Map<string, ErrorReportRecord>();
  private walletLedger: WalletLedgerEntry[] = [];
  private personalizedGiftsById = new Map<string, PersonalizedGiftRecord>();
  private giftRequestsById = new Map<string, GiftRequestRecord>();
  private creatorCampaignTimestamps = new Map<string, number[]>();
  private config: GamePlatformConfig = {
    maintenanceMode: false,
    maintenanceMessage: 'Scheduled tactical server maintenance in progress.',
    allowNewRegistrations: true,
    allowGuestAccounts: true,
    globalChatEnabled: true,
    disabledMapIds: [],
    disabledModeIds: [],
    disabledWeaponIds: [],
    freeAccessDisabledItemIds: [],
    creatorQuotas: {
      maxCampaignsPerDay: 5,
      maxClaimsPerCode: 50,
      maxCoinsPerReward: 25000,
      maxDiamondsPerReward: 10000,
      maxXpPerReward: 10000,
      allowCosmeticRewards: true,
      allowPersonalizedGifts: true,
    },
    xpMultiplier: 1,
    updatedAtMs: Date.now(),
  };

  private startedAtMs = Date.now();

  constructor(opts: {
    identityStore: IdentityStore;
    economyManager: EconomyManager;
    socialManager: SocialManager;
    customFilePath?: string;
    bootstrapDefaultOwner?: boolean;
  }) {
    this.identityStore = opts.identityStore;
    this.economyManager = opts.economyManager;
    this.socialManager = opts.socialManager;
    const dataDir = path.resolve(process.cwd(), 'data');
    this.filePath = opts.customFilePath || path.join(dataDir, 'platform_db.json');
    this.loadFromDisk();
    this.ensureDefaultAnnouncements();
    const shouldBootstrapOwner =
      opts.bootstrapDefaultOwner !== undefined ? opts.bootstrapDefaultOwner : !opts.customFilePath;
    if (shouldBootstrapOwner) {
      this.ensureDefaultOwnerAccount();
    }
  }

  private ensureDefaultOwnerAccount(): void {
    const ownerEmail = this.getOwnerEmail();
    const envOwnerPassword = (process.env.OWNER_DEFAULT_PASSWORD || '').trim();
    const now = Date.now();
    let ownerId = this.userIdByNormalizedEmail.get(ownerEmail);
    let account = ownerId ? this.usersById.get(ownerId) : undefined;

    if (!account) {
      const reg = this.identityStore.registerOrUpdateUsername('Developer');
      const playerId = reg.record?.playerId || 'op_owner_sufiyan';
      const displayUsername = reg.record?.displayUsername || 'Developer';
      const normalizedUsername = reg.record?.normalizedUsername || 'developer';
      account = {
        playerId,
        username: displayUsername,
        displayName: 'Sufiyan',
        normalizedUsername,
        email: ownerEmail,
        normalizedEmail: ownerEmail,
        accountType: 'owner',
        role: 'owner',
        tier: 'owner',
        unlimitedWallet: true,
        emailVerified: true,
        registrationBonusClaimed: true,
        status: 'active',
        createdAtMs: now,
        updatedAtMs: now,
        lastLoginAtMs: now,
        lastSeenAtMs: now,
      };
      this.usersById.set(playerId, account);
      this.userIdByNormalizedEmail.set(ownerEmail, playerId);
      this.userIdByNormalizedUsername.set(normalizedUsername, playerId);
      ownerId = playerId;
    } else {
      account.username = 'Developer';
      account.displayName = 'Sufiyan';
      account.normalizedUsername = 'developer';
      account.accountType = 'owner';
      account.role = 'owner';
      account.tier = 'owner';
      account.unlimitedWallet = true;
      account.emailVerified = true;
      account.status = 'active';
      this.userIdByNormalizedUsername.set('developer', account.playerId);
      ownerId = account.playerId;
    }

    const existingCred = this.credentialsById.get(ownerId);
    if (envOwnerPassword.length >= 8) {
      if (
        !existingCred ||
        existingCred.needsPasswordSetup ||
        !this.verifyPasswordHash(envOwnerPassword, existingCred.passwordHash, existingCred.passwordSalt)
      ) {
        const { hash, salt } = this.hashPassword(envOwnerPassword);
        this.credentialsById.set(ownerId, {
          playerId: ownerId,
          passwordHash: hash,
          passwordSalt: salt,
          algorithm: 'scrypt',
          failedAttempts: 0,
          lockedUntilMs: 0,
          passwordUpdatedAtMs: now,
          needsPasswordSetup: false,
        });
      } else {
        existingCred.failedAttempts = 0;
        existingCred.lockedUntilMs = 0;
        existingCred.needsPasswordSetup = false;
      }
    } else if (!existingCred) {
      // No hardcoded fallback password and no unreachable random boot password:
      // leave credentials unclaimed so the Owner can complete First-Time Owner Password Setup once.
      console.log(
        `[PlatformStore] Fresh Owner account initialized for ${ownerEmail}. Complete First-Time Owner Password Setup on Developer Command Login, or set OWNER_DEFAULT_PASSWORD in .env and restart.`
      );
    } else {
      existingCred.failedAttempts = 0;
      existingCred.lockedUntilMs = 0;
    }

    this.ensureDefaultProfile(ownerId, 'Developer');
    this.unlockFullCatalogueForAccount(ownerId);
    this.saveToDisk();
  }

  public isOwnerPasswordSetupRequired(): boolean {
    const envOwnerPassword = (process.env.OWNER_DEFAULT_PASSWORD || '').trim();
    if (envOwnerPassword.length >= 8) return false;
    const ownerEmail = this.getOwnerEmail();
    const ownerId = this.userIdByNormalizedEmail.get(ownerEmail);
    if (!ownerId) return false;
    const cred = this.credentialsById.get(ownerId);
    return !cred || Boolean(cred.needsPasswordSetup);
  }

  public completeFirstTimeOwnerPasswordSetup(params: {
    email: unknown;
    newPassword: unknown;
    rememberMe?: boolean;
    deviceLabel?: string;
    ipHint?: string;
    userAgent?: string;
  }): {
    ok: boolean;
    reason?: string;
    message?: string;
    account?: PlatformUserAccount;
    sessionToken?: string;
    refreshToken?: string;
    wallet?: ReturnType<EconomyManager['getOrCreateWallet']>;
    profile?: CloudPlayerProfileRecord;
    isOwner?: boolean;
  } {
    const emailCheck = this.validateEmailFormat(params.email);
    if (!emailCheck.valid || !this.isOwnerEmail(emailCheck.normalized)) {
      return {
        ok: false,
        reason: 'OWNER_EMAIL_MISMATCH',
        message: 'First-time Owner setup requires the authorized Owner email address.',
      };
    }

    const envOwnerPassword = (process.env.OWNER_DEFAULT_PASSWORD || '').trim();
    const ownerId = this.userIdByNormalizedEmail.get(emailCheck.normalized);
    const account = ownerId ? this.usersById.get(ownerId) : undefined;
    const existingCred = ownerId ? this.credentialsById.get(ownerId) : undefined;
    if (
      envOwnerPassword.length >= 8 ||
      !ownerId ||
      !account ||
      (existingCred && !existingCred.needsPasswordSetup)
    ) {
      return {
        ok: false,
        reason: 'SETUP_ALREADY_COMPLETED',
        message:
          'Owner password is already configured. Sign in with your password or use Forgot Password to reset it.',
      };
    }

    const passCheck = this.validatePasswordStrength(params.newPassword);
    if (!passCheck.valid) {
      return {
        ok: false,
        reason: 'WEAK_PASSWORD',
        message: passCheck.message || 'Password must be at least 8 characters with letters and numbers.',
      };
    }

    const now = Date.now();
    const { hash, salt } = this.hashPassword(String(params.newPassword));
    this.credentialsById.set(ownerId, {
      playerId: ownerId,
      passwordHash: hash,
      passwordSalt: salt,
      algorithm: 'scrypt',
      failedAttempts: 0,
      lockedUntilMs: 0,
      passwordUpdatedAtMs: now,
      needsPasswordSetup: false,
    });

    account.emailVerified = true;
    account.role = 'owner';
    account.tier = 'owner';
    account.unlimitedWallet = true;
    account.status = 'active';
    account.lastLoginAtMs = now;
    account.lastSeenAtMs = now;
    account.updatedAtMs = now;

    const idRec = this.identityStore.getByPlayerId(ownerId);
    const sessionToken =
      idRec?.sessionToken ||
      this.identityStore.registerOrUpdateUsername(account.username).record?.sessionToken ||
      `ozt_${crypto.randomBytes(24).toString('hex')}`;
    const { refreshToken } = this.issueSessionForAccount(account, sessionToken, {
      rememberMe: params.rememberMe !== false,
      deviceLabel: String(params.deviceLabel || 'Owner Console').slice(0, 120),
      ipHint: params.ipHint || 'local',
      userAgent: params.userAgent ? String(params.userAgent).slice(0, 220) : 'Browser',
    });

    this.appendAuditLog({
      actorPlayerId: ownerId,
      actorEmail: account.email || this.getOwnerEmail(),
      action: 'OWNER_FIRST_TIME_PASSWORD_SETUP',
      targetType: 'user',
      targetId: ownerId,
      reason: 'Completed first-time Owner password configuration on fresh database',
    });

    const profile = this.ensureDefaultProfile(ownerId, account.username);
    const wallet = this.economyManager.getOrCreateWallet(ownerId);
    this.saveToDisk();

    return {
      ok: true,
      account,
      sessionToken,
      refreshToken,
      wallet,
      profile,
      isOwner: true,
    };
  }

  public getOwnerEmail(): string {
    const raw = process.env.OWNER_EMAIL || 'sufiyanmemon02072011@gmail.com';
    return raw.trim().toLowerCase();
  }

  public isOwnerEmail(email: string | null | undefined): boolean {
    if (!email || typeof email !== 'string') return false;
    return email.trim().toLowerCase() === this.getOwnerEmail();
  }

  public getEffectiveTier(account: PlatformUserAccount, now = Date.now()): AccountTier {
    if (account.role === 'owner' || (account.normalizedEmail && this.isOwnerEmail(account.normalizedEmail) && account.emailVerified)) {
      return 'owner';
    }
    if (account.tier && account.tier !== 'standard') {
      if (account.tierExpiresAtMs && now >= account.tierExpiresAtMs) {
        account.tier = 'standard';
        account.tierExpiresAtMs = undefined;
        account.unlimitedWallet = false;
        return 'standard';
      }
      return account.tier;
    }
    return 'standard';
  }

  private sha256(value: string): string {
    return crypto.createHash('sha256').update(value).digest('hex');
  }

  private hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
    const salt = saltHex || crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64);
    return {
      hash: derived.toString('hex'),
      salt,
    };
  }

  private verifyPasswordHash(password: string, expectedHashHex: string, saltHex: string): boolean {
    try {
      const derived = crypto.scryptSync(password, saltHex, 64);
      const expectedBuf = Buffer.from(expectedHashHex, 'hex');
      if (derived.length !== expectedBuf.length) return false;
      return crypto.timingSafeEqual(derived, expectedBuf);
    } catch {
      return false;
    }
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PlatformDatabasePayload>;

      if (Array.isArray(parsed.users)) {
        for (const u of parsed.users) {
          if (u && u.playerId && u.normalizedUsername) {
            // Re-evaluate owner role dynamically against OWNER_EMAIL env var
            const isOwner = u.normalizedEmail ? this.isOwnerEmail(u.normalizedEmail) : false;
            const role: AccountRole = isOwner && u.emailVerified ? 'owner' : 'player';
            const tier: AccountTier =
              role === 'owner'
                ? 'owner'
                : u.tier && u.tier !== 'owner'
                ? u.tier
                : 'standard';
            const account: PlatformUserAccount = {
              ...u,
              role,
              tier,
              displayName: role === 'owner' ? 'Sufiyan' : u.displayName || u.username,
              unlimitedWallet:
                tier === 'owner' || tier === 'creator' || tier === 'unlimited_wallet',
              accountType: isOwner && u.emailVerified ? 'owner' : u.accountType,
            };
            this.usersById.set(account.playerId, account);
            this.userIdByNormalizedUsername.set(account.normalizedUsername, account.playerId);
            if (account.normalizedEmail) {
              this.userIdByNormalizedEmail.set(account.normalizedEmail, account.playerId);
            }
            if (account.firebaseUid) {
              this.userIdByFirebaseUid.set(account.firebaseUid, account.playerId);
            }
          }
        }
      }

      if (Array.isArray(parsed.credentials)) {
        for (const c of parsed.credentials) {
          if (c && c.playerId) {
            this.credentialsById.set(c.playerId, c);
          }
        }
      }

      if (Array.isArray(parsed.verifications)) {
        for (const v of parsed.verifications) {
          if (v && v.verificationId) {
            this.verifications.set(v.verificationId, v);
          }
        }
      }

      if (Array.isArray(parsed.passwordResets)) {
        for (const r of parsed.passwordResets) {
          if (r && r.resetId) {
            this.passwordResets.set(r.resetId, r);
          }
        }
      }

      if (Array.isArray(parsed.sessions)) {
        for (const s of parsed.sessions) {
          if (s && s.sessionId && s.tokenHash) {
            this.sessionsById.set(s.sessionId, s);
            this.sessionsByTokenHash.set(s.tokenHash, s);
          }
        }
      }

      if (Array.isArray(parsed.profiles)) {
        for (const p of parsed.profiles) {
          if (p && p.playerId) {
            this.profilesById.set(p.playerId, p);
          }
        }
      }

      if (Array.isArray(parsed.reports)) {
        for (const rep of parsed.reports) {
          if (rep && rep.reportId) {
            this.reportsById.set(rep.reportId, rep);
          }
        }
      }

      if (Array.isArray(parsed.moderationActions)) {
        this.moderationActions = parsed.moderationActions.slice(-500);
      }

      if (Array.isArray(parsed.announcements)) {
        for (const a of parsed.announcements) {
          if (a && a.announcementId) {
            this.announcementsById.set(a.announcementId, a);
          }
        }
      }

      if (Array.isArray(parsed.auditLogs)) {
        this.auditLogs = parsed.auditLogs.slice(-1000);
      }

      if (Array.isArray(parsed.errorReports)) {
        for (const err of parsed.errorReports) {
          if (err && err.errorId) {
            this.errorReportsById.set(err.errorId, err);
          }
        }
      }

      if (Array.isArray(parsed.walletLedger)) {
        this.walletLedger = parsed.walletLedger.slice(-1000);
      }

      if (Array.isArray(parsed.personalizedGifts)) {
        for (const g of parsed.personalizedGifts) {
          if (g && g.giftId) {
            this.personalizedGiftsById.set(g.giftId, g);
          }
        }
      }

      if (Array.isArray(parsed.giftRequests)) {
        for (const req of parsed.giftRequests) {
          if (req && req.requestId) {
            this.giftRequestsById.set(req.requestId, req);
          }
        }
      }

      if (parsed.config && typeof parsed.config === 'object') {
        this.config = {
          ...this.config,
          ...parsed.config,
        };
      }
    } catch {
      // Start cleanly if file does not exist or is unreadable
    }
  }

  private ensureDefaultAnnouncements(): void {
    if (this.announcementsById.size === 0) {
      for (const ann of DEFAULT_ANNOUNCEMENTS) {
        this.announcementsById.set(ann.announcementId, ann);
      }
      this.saveToDisk();
    }
  }

  public saveToDisk(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload: PlatformDatabasePayload = {
        version: 2,
        users: Array.from(this.usersById.values()),
        credentials: Array.from(this.credentialsById.values()),
        verifications: Array.from(this.verifications.values()).slice(-300),
        passwordResets: Array.from(this.passwordResets.values()).slice(-300),
        sessions: Array.from(this.sessionsById.values()).slice(-1000),
        profiles: Array.from(this.profilesById.values()),
        reports: Array.from(this.reportsById.values()),
        moderationActions: this.moderationActions.slice(-500),
        announcements: Array.from(this.announcementsById.values()),
        auditLogs: this.auditLogs.slice(-1000),
        errorReports: Array.from(this.errorReportsById.values()).slice(-300),
        walletLedger: this.walletLedger.slice(-1000),
        personalizedGifts: Array.from(this.personalizedGiftsById.values()).slice(-500),
        giftRequests: Array.from(this.giftRequestsById.values()).slice(-500),
        config: this.config,
      };
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      // Ignore transient disk write failures in read-only test containers
    }
  }

  public validateEmailFormat(rawEmail: unknown): {
    valid: boolean;
    cleaned: string;
    normalized: string;
    message?: string;
  } {
    if (typeof rawEmail !== 'string') {
      return { valid: false, cleaned: '', normalized: '', message: 'Email is required.' };
    }
    const cleaned = rawEmail.trim();
    const normalized = cleaned.toLowerCase();
    if (cleaned.length < 5 || cleaned.length > 254) {
      return { valid: false, cleaned, normalized, message: 'Email must be between 5 and 254 characters.' };
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(cleaned)) {
      return { valid: false, cleaned, normalized, message: 'Please enter a valid email address.' };
    }
    return { valid: true, cleaned, normalized };
  }

  public validatePasswordStrength(rawPassword: unknown): {
    valid: boolean;
    score: number;
    message?: string;
  } {
    if (typeof rawPassword !== 'string') {
      return { valid: false, score: 0, message: 'Password is required.' };
    }
    if (rawPassword.length < 8) {
      return {
        valid: false,
        score: 1,
        message: 'Password must be at least 8 characters long.',
      };
    }
    if (rawPassword.length > 128) {
      return {
        valid: false,
        score: 1,
        message: 'Password must not exceed 128 characters.',
      };
    }
    let score = 1;
    if (/[A-Z]/.test(rawPassword)) score++;
    if (/[a-z]/.test(rawPassword)) score++;
    if (/[0-9]/.test(rawPassword)) score++;
    if (/[^A-Za-z0-9]/.test(rawPassword) || rawPassword.length >= 12) score++;

    if (!/[A-Za-z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
      return {
        valid: false,
        score,
        message: 'Password must include both letters and numbers.',
      };
    }
    return { valid: true, score: Math.min(5, score) };
  }

  private ensureDefaultProfile(playerId: string, callsign: string): CloudPlayerProfileRecord {
    const existing = this.profilesById.get(playerId);
    if (existing) {
      existing.callsign = callsign;
      return existing;
    }
    const created: CloudPlayerProfileRecord = {
      playerId,
      callsign,
      level: 1,
      xp: 0,
      equippedWeaponId: 'assault_rifle',
      equippedCharacterSkin: 'char_vanguard_default',
      equippedWeaponSkin: 'skin_factory_slate',
      equippedEmblem: 'emblem_zero_recruit',
      careerKills: 0,
      careerDeaths: 0,
      careerMatches: 0,
      careerWins: 0,
      careerHeadshots: 0,
      privacySettings: {
        allowFriendRequests: true,
        allowPartyInvites: true,
        allowDirectMessages: 'everyone',
        showOnlineStatus: true,
      },
      profileJson: {},
      loadoutsJson: [],
      updatedAtMs: Date.now(),
    };
    this.profilesById.set(playerId, created);
    return created;
  }

  private issueSessionForAccount(
    account: PlatformUserAccount,
    identityToken: string,
    opts?: {
      rememberMe?: boolean;
      deviceLabel?: string;
      ipHint?: string;
      userAgent?: string;
    }
  ): { session: PlatformSessionRecord; refreshToken: string } {
    const now = Date.now();
    const rememberMe = opts?.rememberMe !== false;
    const ttlMs = rememberMe ? 30 * 24 * 3600_000 : 24 * 3600_000;
    const refreshToken = `ozr_${crypto.randomBytes(24).toString('hex')}`;
    const tokenHash = this.sha256(identityToken);
    const refreshTokenHash = this.sha256(refreshToken);

    const session: PlatformSessionRecord = {
      sessionId: `ses_${crypto.randomBytes(10).toString('hex')}`,
      sessionToken: identityToken,
      tokenHash,
      refreshTokenHash,
      playerId: account.playerId,
      accountType: account.accountType,
      role: account.role,
      deviceLabel: (opts?.deviceLabel || 'Web Command Client').slice(0, 120),
      ipHint: (opts?.ipHint || '127.0.0.1').slice(0, 64),
      userAgent: (opts?.userAgent || 'Browser').slice(0, 250),
      rememberMe,
      ownerPinVerified: account.role === 'owner',
      createdAtMs: now,
      lastActiveAtMs: now,
      expiresAtMs: now + ttlMs,
    };

    this.sessionsById.set(session.sessionId, session);
    this.sessionsByTokenHash.set(tokenHash, session);
    return { session, refreshToken };
  }

  private emailOutboxByEmail = new Map<
    string,
    {
      purpose: 'verify' | 'reset';
      code: string;
      token: string;
      sentAtMs: number;
      deliveryMode: 'webhook' | 'server_outbox';
    }
  >();

  private dispatchVerificationOrResetEmail(params: {
    email: string;
    purpose: 'verify' | 'reset';
    plainCode: string;
    plainToken: string;
  }): 'webhook' | 'server_outbox' {
    const normalized = params.email.trim().toLowerCase();
    const webhookUrl = (process.env.EMAIL_WEBHOOK_URL || '').trim();
    const deliveryMode: 'webhook' | 'server_outbox' = webhookUrl ? 'webhook' : 'server_outbox';
    this.emailOutboxByEmail.set(normalized, {
      purpose: params.purpose,
      code: params.plainCode,
      token: params.plainToken,
      sentAtMs: Date.now(),
      deliveryMode,
    });
    if (webhookUrl) {
      fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: params.email,
          purpose: params.purpose,
          code: params.plainCode,
          token: params.plainToken,
        }),
      }).catch(() => {
        // Non-blocking webhook dispatch
      });
    } else if (process.env.NODE_ENV !== 'test') {
      const localCodeHint =
        process.env.NODE_ENV !== 'production' ? ` | Local Code: ${params.plainCode}` : '';
      console.info(
        `[PlatformStore][ServerOutbox] Dispatched ${params.purpose.toUpperCase()} code to ${params.email}${localCodeHint}`
      );
    }
    return deliveryMode;
  }

  /**
   * Server-side outbox accessor for automated integration tests and verified Owner diagnostics only.
   * Never exposed on public unauthenticated HTTP endpoints.
   */
  public getServerOutboxEntryForTesting(email: string): {
    purpose: 'verify' | 'reset';
    code: string;
    token: string;
    sentAtMs: number;
    deliveryMode: 'webhook' | 'server_outbox';
  } | null {
    return this.emailOutboxByEmail.get(email.trim().toLowerCase()) || null;
  }

  private createEmailVerificationRecord(
    playerId: string,
    email: string
  ): { verification: EmailVerificationRecord; deliveryMode: 'webhook' | 'server_outbox' } {
    const plainCode = String(crypto.randomInt(100000, 999999));
    const plainToken = `ozv_${crypto.randomBytes(20).toString('hex')}`;
    const now = Date.now();
    // Invalidate older unconsumed verification records for this player
    for (const old of this.verifications.values()) {
      if (old.playerId === playerId && !old.consumedAtMs) {
        old.consumedAtMs = now;
      }
    }
    const verification: EmailVerificationRecord = {
      verificationId: `ver_${crypto.randomBytes(8).toString('hex')}`,
      playerId,
      email,
      codeHash: this.sha256(plainCode),
      tokenHash: this.sha256(plainToken),
      failedAttempts: 0,
      expiresAtMs: now + 30 * 60_000, // 30 minutes
      createdAtMs: now,
    };
    this.verifications.set(verification.verificationId, verification);
    const deliveryMode = this.dispatchVerificationOrResetEmail({
      email,
      purpose: 'verify',
      plainCode,
      plainToken,
    });
    return { verification, deliveryMode };
  }

  /**
   * PART 3: Create a new Registered Account with Email, Unique Username, and Salted Scrypt Password Hash.
   */
  public registerAccount(params: {
    email: unknown;
    username: unknown;
    password: unknown;
    confirmPassword?: unknown;
    acceptTerms?: boolean;
    deviceLabel?: string;
    ipHint?: string;
    userAgent?: string;
  }): {
    ok: boolean;
    reason?: string;
    message?: string;
    account?: PlatformUserAccount;
    sessionToken?: string;
    refreshToken?: string;
    deliveryMode?: 'webhook' | 'server_outbox';
    wallet?: PlayerWalletRecord;
    profile?: CloudPlayerProfileRecord;
  } {
    if (!this.config.allowNewRegistrations) {
      return {
        ok: false,
        reason: 'REGISTRATIONS_DISABLED',
        message: 'New account registrations are temporarily paused by server administration.',
      };
    }

    if (params.acceptTerms === false) {
      return {
        ok: false,
        reason: 'TERMS_REQUIRED',
        message: 'You must accept the OPERATION ZERO Terms of Service & Privacy Policy.',
      };
    }

    const emailCheck = this.validateEmailFormat(params.email);
    if (!emailCheck.valid) {
      return {
        ok: false,
        reason: 'INVALID_EMAIL',
        message: emailCheck.message || 'Invalid email address.',
      };
    }

    if (this.userIdByNormalizedEmail.has(emailCheck.normalized)) {
      return {
        ok: false,
        reason: 'EMAIL_ALREADY_REGISTERED',
        message: 'An account with this email address already exists. Please log in instead.',
      };
    }

    const passCheck = this.validatePasswordStrength(params.password);
    if (!passCheck.valid) {
      return {
        ok: false,
        reason: 'WEAK_PASSWORD',
        message: passCheck.message || 'Password does not meet security requirements.',
      };
    }

    if (
      params.confirmPassword !== undefined &&
      String(params.confirmPassword) !== String(params.password)
    ) {
      return {
        ok: false,
        reason: 'PASSWORD_MISMATCH',
        message: 'Password and Confirm Password do not match.',
      };
    }

    const isOwner = this.isOwnerEmail(emailCheck.normalized);
    const requestedNameNorm = typeof params.username === 'string' ? params.username.trim().toLowerCase() : '';
    if (requestedNameNorm === 'developer' && !isOwner) {
      return {
        ok: false,
        reason: 'RESERVED_OWNER_CALLSIGN',
        message: 'The callsign "Developer" is strictly reserved for the OPERATION ZERO Owner (Sufiyan).',
      };
    }

    // Register unique username in IdentityStore so multiplayer rooms & leaderboards stay 100% synchronized
    const idResult = this.identityStore.registerOrUpdateUsername(params.username);
    if (!idResult.ok || !idResult.record) {
      return {
        ok: false,
        reason: idResult.reason || 'USERNAME_UNAVAILABLE',
        message: idResult.message || 'Username is already taken or invalid.',
      };
    }

    const now = Date.now();
    const { playerId, displayUsername, normalizedUsername, sessionToken } = idResult.record;

    const account: PlatformUserAccount = {
      playerId,
      username: displayUsername,
      displayName: isOwner ? 'Sufiyan' : displayUsername,
      normalizedUsername,
      email: emailCheck.cleaned,
      normalizedEmail: emailCheck.normalized,
      accountType: isOwner ? 'owner' : 'registered',
      role: 'player', // Promoted to 'owner' once email is verified
      tier: 'standard',
      unlimitedWallet: false,
      emailVerified: false,
      status: 'active',
      createdAtMs: now,
      updatedAtMs: now,
      lastLoginAtMs: now,
      lastSeenAtMs: now,
    };

    const { hash, salt } = this.hashPassword(String(params.password));
    const cred: PlatformUserCredential = {
      playerId,
      passwordHash: hash,
      passwordSalt: salt,
      algorithm: 'scrypt',
      failedAttempts: 0,
      lockedUntilMs: 0,
      passwordUpdatedAtMs: now,
    };

    this.usersById.set(playerId, account);
    this.userIdByNormalizedEmail.set(emailCheck.normalized, playerId);
    this.userIdByNormalizedUsername.set(normalizedUsername, playerId);
    this.credentialsById.set(playerId, cred);

    const profile = this.ensureDefaultProfile(playerId, displayUsername);
    const bonusRes = this.economyManager.grantOneTimeRegistrationBonus(playerId, 1000, 100);
    const wallet = bonusRes.wallet;
    if (bonusRes.granted) {
      account.registrationBonusClaimed = true;
      account.registrationBonusClaimedAtMs = now;
    }
    const { deliveryMode } = this.createEmailVerificationRecord(
      playerId,
      emailCheck.cleaned
    );
    const { refreshToken } = this.issueSessionForAccount(account, sessionToken, {
      rememberMe: true,
      deviceLabel: params.deviceLabel,
      ipHint: params.ipHint,
      userAgent: params.userAgent,
    });

    this.recordLedgerEntry({
      playerId,
      txType: 'registration_bonus',
      deltaCoins: bonusRes.granted ? 1000 : 0,
      deltaDiamonds: bonusRes.granted ? 100 : 0,
      balanceCoinsAfter: wallet.credits,
      balanceDiamondsAfter: wallet.diamonds,
      reason: bonusRes.granted
        ? 'One-Time Email Registration Bonus (+1,000 N-Coins, +100 Diamonds)'
        : 'Initial Operator Account Provisioning',
    });

    this.saveToDisk();

    return {
      ok: true,
      account,
      sessionToken,
      refreshToken,
      deliveryMode,
      wallet,
      profile,
    };
  }

  /**
   * Authenticates, links, or upgrades an Operation Zero account using a server-verified
   * Firebase identity (verified via firebase-admin verifyIdToken).
   *
   * Safety guarantees:
   * - Never trusts client-supplied UID or emailVerified flags.
   * - Links existing Operation Zero accounts ONLY by exact Firebase UID or exact VERIFIED email
   *   (never by display name) while preserving playerId, wallet, inventory, loadouts, and roles.
   * - Supports atomic Guest-to-Firebase upgrade preserving all guest progress.
   * - Enforces server moderation bans/suspensions.
   */
  public authenticateWithFirebaseIdentity(params: {
    firebaseUid: string;
    email: string | null;
    emailVerified: boolean;
    provider: 'firebase_email' | 'firebase_google';
    preferredUsername?: string | null;
    guestSessionToken?: string | null;
    deviceLabel?: string;
    ipHint?: string;
    userAgent?: string;
  }): {
    ok: boolean;
    reason?: string;
    message?: string;
    account?: PlatformUserAccount;
    sessionToken?: string;
    refreshToken?: string;
    wallet?: PlayerWalletRecord;
    profile?: CloudPlayerProfileRecord;
    isOwner?: boolean;
    isNewAccount?: boolean;
    linkedExisting?: boolean;
  } {
    const uid = String(params.firebaseUid || '').trim();
    if (!uid) {
      return { ok: false, reason: 'INVALID_FIREBASE_UID', message: 'Invalid Firebase identity.' };
    }

    const now = Date.now();
    const cleanedEmail = params.email ? params.email.trim() : null;
    const normalizedEmail = cleanedEmail ? cleanedEmail.toLowerCase() : null;
    let account: PlatformUserAccount | undefined;
    let isNewAccount = false;
    let linkedExisting = false;

    // 1) Primary lookup: exact Firebase UID
    const existingByUid = this.userIdByFirebaseUid.get(uid);
    if (existingByUid) {
      account = this.usersById.get(existingByUid);
    }

    // 2) Safe migration/linking: exact verified email match (NEVER merge by display name!)
    if (!account && normalizedEmail && params.emailVerified) {
      const existingByEmail = this.userIdByNormalizedEmail.get(normalizedEmail);
      if (existingByEmail) {
        const candidate = this.usersById.get(existingByEmail);
        if (candidate && (!candidate.firebaseUid || candidate.firebaseUid === uid)) {
          account = candidate;
          account.firebaseUid = uid;
          account.authProvider = params.provider;
          account.emailVerified = true;
          this.userIdByFirebaseUid.set(uid, account.playerId);
          linkedExisting = true;
        }
      }
    }

    // 3) Guest-to-Firebase upgrade: preserve guest playerId, inventory, loadouts & wallet
    if (!account && params.guestSessionToken) {
      const guestAuth = this.authenticateSession(params.guestSessionToken);
      if (
        guestAuth.authenticated &&
        guestAuth.account &&
        guestAuth.account.accountType === 'guest' &&
        !guestAuth.account.firebaseUid
      ) {
        if (normalizedEmail) {
          const emailOwner = this.userIdByNormalizedEmail.get(normalizedEmail);
          if (emailOwner && emailOwner !== guestAuth.account.playerId) {
            return {
              ok: false,
              reason: 'EMAIL_ALREADY_IN_USE',
              message: 'That email is already linked to another Operation Zero account.',
            };
          }
        }
        account = guestAuth.account;
        account.firebaseUid = uid;
        account.authProvider = params.provider;
        account.email = cleanedEmail;
        account.normalizedEmail = normalizedEmail;
        account.emailVerified = Boolean(params.emailVerified);
        account.accountType =
          normalizedEmail && this.isOwnerEmail(normalizedEmail) && params.emailVerified
            ? 'owner'
            : 'registered';
        if (account.accountType === 'owner') {
          account.role = 'owner';
          account.tier = 'owner';
          account.unlimitedWallet = true;
        }
        this.userIdByFirebaseUid.set(uid, account.playerId);
        if (normalizedEmail) {
          this.userIdByNormalizedEmail.set(normalizedEmail, account.playerId);
        }
        linkedExisting = true;
      }
    }

    // 4) Create brand new registered account linked to Firebase UID
    if (!account) {
      if (!this.config.allowNewRegistrations) {
        return {
          ok: false,
          reason: 'REGISTRATIONS_DISABLED',
          message: 'New account registrations are temporarily paused.',
        };
      }
      if (normalizedEmail && this.userIdByNormalizedEmail.has(normalizedEmail)) {
        return {
          ok: false,
          reason: 'EMAIL_VERIFICATION_REQUIRED_TO_LINK',
          message:
            'An account with this email already exists. Verify your email address first to securely link it without losing progress.',
        };
      }

      const rawBase = String(
        params.preferredUsername ||
          (cleanedEmail ? cleanedEmail.split('@')[0] : '') ||
          `Operative_${uid.slice(0, 6)}`
      )
        .replace(/[^A-Za-z0-9_]/g, '')
        .slice(0, 12);
      const baseName = rawBase.length >= 3 ? rawBase : `Op_${uid.slice(0, 6)}`;
      let candidateName = baseName;
      let suffix = 1;
      while (this.userIdByNormalizedUsername.has(candidateName.toLowerCase()) && suffix < 999) {
        candidateName = `${baseName.slice(0, 12)}${suffix}`;
        suffix += 1;
      }

      const reg = this.identityStore.registerOrUpdateUsername(candidateName);
      const playerId = reg.record?.playerId || `op_${crypto.randomBytes(6).toString('hex')}`;
      const displayUsername = reg.record?.displayUsername || candidateName;
      const normalizedUsername = displayUsername.toLowerCase();
      const isOwner = Boolean(
        normalizedEmail && this.isOwnerEmail(normalizedEmail) && params.emailVerified
      );

      account = {
        playerId,
        username: displayUsername,
        displayName: isOwner ? 'Sufiyan' : displayUsername,
        normalizedUsername,
        email: cleanedEmail,
        normalizedEmail,
        accountType: isOwner ? 'owner' : 'registered',
        role: isOwner ? 'owner' : 'player',
        tier: isOwner ? 'owner' : 'standard',
        unlimitedWallet: isOwner,
        emailVerified: Boolean(params.emailVerified),
        firebaseUid: uid,
        authProvider: params.provider,
        status: 'active',
        createdAtMs: now,
        updatedAtMs: now,
        lastLoginAtMs: now,
        lastSeenAtMs: now,
      };

      this.usersById.set(playerId, account);
      this.userIdByNormalizedUsername.set(normalizedUsername, playerId);
      this.userIdByFirebaseUid.set(uid, playerId);
      if (normalizedEmail) {
        this.userIdByNormalizedEmail.set(normalizedEmail, playerId);
      }

      const bonusRes = this.economyManager.grantOneTimeRegistrationBonus(playerId, 1000, 100);
      if (bonusRes.granted) {
        account.registrationBonusClaimed = true;
        account.registrationBonusClaimedAtMs = now;
        this.recordLedgerEntry({
          playerId,
          txType: 'registration_bonus',
          deltaCoins: 1000,
          deltaDiamonds: 100,
          balanceCoinsAfter: bonusRes.wallet.credits,
          balanceDiamondsAfter: bonusRes.wallet.diamonds,
          reason: 'One-Time Firebase Account Registration Bonus (+1,000 N-Coins, +100 Diamonds)',
        });
      }
      isNewAccount = true;
    } else {
      // Enforce moderation status on existing accounts
      this.refreshAccountModerationExpiry(account, now);
      if (account.status === 'banned' || account.status === 'deleted') {
        return {
          ok: false,
          reason: 'ACCOUNT_BANNED',
          message: account.statusReason || 'This account has been permanently suspended.',
        };
      }
      if (account.status === 'suspended') {
        return {
          ok: false,
          reason: 'ACCOUNT_SUSPENDED',
          message: account.statusReason || 'This account is temporarily suspended.',
        };
      }

      // Sync verified email state upward (never downgrade a verified account)
      if (params.emailVerified && !account.emailVerified) {
        account.emailVerified = true;
      }
      if (!account.authProvider) {
        account.authProvider = params.provider;
      }
      if (cleanedEmail && !account.email) {
        account.email = cleanedEmail;
        account.normalizedEmail = normalizedEmail;
        if (normalizedEmail) {
          this.userIdByNormalizedEmail.set(normalizedEmail, account.playerId);
        }
      }
      // Elevate to owner strictly if verified email matches configured OWNER_EMAIL
      if (
        account.normalizedEmail &&
        this.isOwnerEmail(account.normalizedEmail) &&
        account.emailVerified
      ) {
        account.role = 'owner';
        account.tier = 'owner';
        account.accountType = 'owner';
        account.unlimitedWallet = true;
      }
      account.lastLoginAtMs = now;
      account.lastSeenAtMs = now;
      account.updatedAtMs = now;
    }

    const profile = this.ensureDefaultProfile(account.playerId, account.username);
    const wallet = this.economyManager.getOrCreateWallet(account.playerId);
    const sessionToken = crypto.randomBytes(24).toString('hex');
    const { refreshToken } = this.issueSessionForAccount(account, sessionToken, {
      rememberMe: true,
      deviceLabel: params.deviceLabel || 'Firebase Tactical Client',
      ipHint: params.ipHint,
      userAgent: params.userAgent,
    });

    this.saveToDisk();

    return {
      ok: true,
      account,
      sessionToken,
      refreshToken,
      wallet,
      profile,
      isOwner: account.role === 'owner' || account.accountType === 'owner',
      isNewAccount,
      linkedExisting,
    };
  }

  /**
   * Verify email using either the 6-digit verification code or verification token.
   * If the account's normalized email matches OWNER_EMAIL, elevates role to 'owner'.
   */
  public verifyEmail(params: {
    sessionToken?: string;
    email?: string;
    codeOrToken: string;
  }): {
    ok: boolean;
    reason?: string;
    message?: string;
    account?: PlatformUserAccount;
  } {
    const cleanedInput = String(params.codeOrToken || '').trim();
    if (!cleanedInput) {
      return {
        ok: false,
        reason: 'MISSING_CODE',
        message: 'Please enter the 6-digit verification code or token.',
      };
    }

    let targetPlayerId: string | null = null;
    if (params.sessionToken) {
      const auth = this.authenticateSession(params.sessionToken);
      if (auth.authenticated && auth.account) {
        targetPlayerId = auth.account.playerId;
      }
    }
    if (!targetPlayerId && params.email) {
      const norm = params.email.trim().toLowerCase();
      targetPlayerId = this.userIdByNormalizedEmail.get(norm) || null;
    }

    const inputHash = this.sha256(cleanedInput);
    const now = Date.now();
    let matchedRecord: EmailVerificationRecord | null = null;

    for (const ver of this.verifications.values()) {
      if (ver.consumedAtMs) continue;
      if (targetPlayerId && ver.playerId !== targetPlayerId) continue;
      if (ver.codeHash === inputHash || ver.tokenHash === inputHash) {
        matchedRecord = ver;
        break;
      }
    }

    if (!matchedRecord) {
      if (targetPlayerId) {
        for (const ver of this.verifications.values()) {
          if (!ver.consumedAtMs && ver.playerId === targetPlayerId) {
            ver.failedAttempts = (ver.failedAttempts || 0) + 1;
            if (ver.failedAttempts >= 5) {
              ver.consumedAtMs = now;
            }
          }
        }
        this.saveToDisk();
      }
      return {
        ok: false,
        reason: 'INVALID_VERIFICATION_CODE',
        message: 'Invalid verification code or token. Please check and try again.',
      };
    }

    if ((matchedRecord.failedAttempts || 0) >= 5 || now > matchedRecord.expiresAtMs) {
      matchedRecord.consumedAtMs = now;
      this.saveToDisk();
      return {
        ok: false,
        reason: 'VERIFICATION_EXPIRED',
        message: 'This verification code has expired or exceeded maximum attempts. Please request a new code.',
      };
    }

    const account = this.usersById.get(matchedRecord.playerId);
    if (!account) {
      return { ok: false, reason: 'ACCOUNT_NOT_FOUND', message: 'Account not found.' };
    }

    matchedRecord.consumedAtMs = now;
    account.emailVerified = true;
    account.updatedAtMs = now;

    // Elevate to Owner if and only if normalized email matches server OWNER_EMAIL
    if (account.normalizedEmail && this.isOwnerEmail(account.normalizedEmail)) {
      account.role = 'owner';
      account.tier = 'owner';
      account.displayName = 'Sufiyan';
      account.unlimitedWallet = true;
      account.accountType = 'owner';
      this.unlockFullCatalogueForAccount(account.playerId);
      for (const s of this.sessionsById.values()) {
        if (s.playerId === account.playerId && !s.revokedAtMs) {
          s.role = 'owner';
          s.accountType = 'owner';
          s.ownerPinVerified = true;
        }
      }
      this.appendAuditLog({
        actorPlayerId: account.playerId,
        actorEmail: account.email || this.getOwnerEmail(),
        action: 'OWNER_ACCOUNT_VERIFIED',
        targetType: 'user',
        targetId: account.playerId,
        reason: 'Owner email verified and elevated to Owner role',
        details: { username: account.username },
      });
    }

    this.saveToDisk();
    return {
      ok: true,
      account,
      message:
        account.role === 'owner'
          ? 'Email verified. Developer Owner privileges activated.'
          : 'Email verified! Your OPERATION ZERO account is now fully secured.',
    };
  }

  public resendVerificationCode(params: { sessionToken?: string; email?: string }): {
    ok: boolean;
    reason?: string;
    message?: string;
    deliveryMode?: 'webhook' | 'server_outbox';
  } {
    let account: PlatformUserAccount | null = null;
    if (params.sessionToken) {
      const auth = this.authenticateSession(params.sessionToken);
      if (auth.authenticated && auth.account) {
        account = auth.account;
      }
    }
    if (!account && params.email) {
      const norm = String(params.email).trim().toLowerCase();
      const pid = this.userIdByNormalizedEmail.get(norm);
      if (pid) account = this.usersById.get(pid) || null;
    }

    if (!account || !account.email) {
      return {
        ok: false,
        reason: 'ACCOUNT_NOT_FOUND',
        message: 'No registered account found for that email or session.',
      };
    }

    if (account.emailVerified) {
      return {
        ok: false,
        reason: 'ALREADY_VERIFIED',
        message: 'This email address is already verified.',
      };
    }

    const { deliveryMode } = this.createEmailVerificationRecord(
      account.playerId,
      account.email
    );
    this.saveToDisk();

    return {
      ok: true,
      deliveryMode,
      message: `A fresh 6-digit verification code has been dispatched to ${account.email}.`,
    };
  }

  /**
   * PART 3: Login with Email or Username + Password, with brute-force protection & temporary lockouts.
   */
  public loginAccount(params: {
    identifier: unknown; // email or username
    password: unknown;
    rememberMe?: boolean;
    deviceLabel?: string;
    ipHint?: string;
    userAgent?: string;
  }): {
    ok: boolean;
    reason?: string;
    message?: string;
    account?: PlatformUserAccount;
    sessionToken?: string;
    refreshToken?: string;
    wallet?: PlayerWalletRecord;
    profile?: CloudPlayerProfileRecord;
    verificationCodeHint?: string;
  } {
    const rawId = typeof params.identifier === 'string' ? params.identifier.trim() : '';
    const rawPass = typeof params.password === 'string' ? params.password : '';

    if (!rawId || !rawPass) {
      return {
        ok: false,
        reason: 'MISSING_CREDENTIALS',
        message: 'Please enter both your email/username and password.',
      };
    }

    const norm = rawId.toLowerCase();
    const playerId =
      this.userIdByNormalizedEmail.get(norm) ||
      this.userIdByNormalizedUsername.get(norm) ||
      null;

    if (!playerId) {
      return {
        ok: false,
        reason: 'INVALID_CREDENTIALS',
        message: 'Invalid email/username or password.',
      };
    }

    const account = this.usersById.get(playerId);
    const cred = this.credentialsById.get(playerId);
    if (account && account.role === 'owner' && (!cred || cred.needsPasswordSetup)) {
      return {
        ok: false,
        reason: 'OWNER_PASSWORD_SETUP_REQUIRED',
        message:
          'Owner password has not been configured yet on this server. Complete First-Time Owner Password Setup in Developer Command Login.',
      };
    }
    if (!account || !cred || account.accountType === 'guest') {
      return {
        ok: false,
        reason: 'INVALID_CREDENTIALS',
        message: 'Invalid email/username or password.',
      };
    }

    const now = Date.now();

    // Check temporary brute-force lockout
    if (cred.lockedUntilMs > now) {
      const waitSec = Math.ceil((cred.lockedUntilMs - now) / 1000);
      return {
        ok: false,
        reason: 'ACCOUNT_LOCKED_TEMPORARILY',
        message: `Too many failed login attempts. Account locked for ${waitSec}s.`,
      };
    }

    // Check account status (banned / suspended / deleted)
    this.refreshAccountModerationExpiry(account, now);
    if (account.status === 'banned') {
      return {
        ok: false,
        reason: 'ACCOUNT_BANNED',
        message: `This account has been permanently banned. Reason: ${account.statusReason || 'Terms of Service violation'}.`,
      };
    }
    if (account.status === 'suspended') {
      const remMin = account.statusExpiresAtMs
        ? Math.max(1, Math.ceil((account.statusExpiresAtMs - now) / 60000))
        : 60;
      return {
        ok: false,
        reason: 'ACCOUNT_SUSPENDED',
        message: `This account is temporarily suspended (${remMin}m remaining). Reason: ${account.statusReason || 'Policy violation'}.`,
      };
    }
    if (account.status === 'deleted') {
      return {
        ok: false,
        reason: 'ACCOUNT_DELETED',
        message: 'This account has been deactivated.',
      };
    }

    const passwordValid = this.verifyPasswordHash(rawPass, cred.passwordHash, cred.passwordSalt);
    if (!passwordValid) {
      cred.failedAttempts += 1;
      if (cred.failedAttempts >= 5) {
        cred.lockedUntilMs = now + 5 * 60_000; // 5-minute lock after 5 failed attempts
        cred.failedAttempts = 0;
      }
      this.saveToDisk();
      return {
        ok: false,
        reason: 'INVALID_CREDENTIALS',
        message: 'Invalid email/username or password.',
      };
    }

    cred.failedAttempts = 0;
    cred.lockedUntilMs = 0;
    account.lastLoginAtMs = now;
    account.lastSeenAtMs = now;

    // Re-verify owner role dynamically
    if (account.normalizedEmail && this.isOwnerEmail(account.normalizedEmail) && account.emailVerified) {
      account.role = 'owner';
      account.tier = 'owner';
      account.displayName = 'Sufiyan';
      account.unlimitedWallet = true;
      account.accountType = 'owner';
      this.unlockFullCatalogueForAccount(account.playerId);
    } else {
      account.role = 'player';
      account.accountType = 'registered';
      const tier = this.getEffectiveTier(account, now);
      account.tier = tier;
      account.unlimitedWallet = tier === 'creator' || tier === 'unlimited_wallet';
    }

    // Ensure IdentityStore has the latest token
    const idRecord = this.identityStore.getByPlayerId(account.playerId);
    const identityToken =
      idRecord?.sessionToken ||
      this.identityStore.registerOrUpdateUsername(account.username).record?.sessionToken ||
      `ozt_${crypto.randomBytes(24).toString('hex')}`;

    const { refreshToken } = this.issueSessionForAccount(account, identityToken, {
      rememberMe: params.rememberMe,
      deviceLabel: params.deviceLabel,
      ipHint: params.ipHint,
      userAgent: params.userAgent,
    });

    const wallet = this.economyManager.getOrCreateWallet(account.playerId);
    const profile = this.ensureDefaultProfile(account.playerId, account.username);

    if (!account.emailVerified && account.email) {
      this.createEmailVerificationRecord(account.playerId, account.email);
    }

    this.saveToDisk();

    return {
      ok: true,
      account,
      sessionToken: identityToken,
      refreshToken,
      wallet,
      profile,
    };
  }

  /**
   * PART 4: Create a temporary server-backed Guest Account & Session.
   */
  public createGuestSession(params?: {
    preferredCallsign?: unknown;
    deviceLabel?: string;
    ipHint?: string;
    userAgent?: string;
  }): {
    ok: boolean;
    reason?: string;
    message?: string;
    account?: PlatformUserAccount;
    sessionToken?: string;
    refreshToken?: string;
    wallet?: PlayerWalletRecord;
    profile?: CloudPlayerProfileRecord;
  } {
    if (!this.config.allowGuestAccounts) {
      return {
        ok: false,
        reason: 'GUEST_DISABLED',
        message: 'Guest access is currently disabled. Please create or log into a registered account.',
      };
    }

    let baseCallsign =
      typeof params?.preferredCallsign === 'string' && params.preferredCallsign.trim().length >= 3
        ? params.preferredCallsign.trim().replace(/[^A-Za-z0-9_]/g, '').slice(0, 11)
        : 'Guest';
    if (baseCallsign.length < 3 || baseCallsign.toLowerCase() === 'developer') baseCallsign = 'Guest';

    let candidate = baseCallsign;
    const checkFirst = this.identityStore.checkAvailability(candidate);
    if (!checkFirst.available || baseCallsign.toLowerCase() === 'guest') {
      for (let i = 0; i < 25; i++) {
        const suffix = crypto.randomInt(1000, 9999);
        candidate = `${baseCallsign.slice(0, 10)}_${suffix}`;
        if (this.identityStore.checkAvailability(candidate).available) {
          break;
        }
      }
    }

    const reg = this.identityStore.registerOrUpdateUsername(candidate);
    if (!reg.ok || !reg.record) {
      return {
        ok: false,
        reason: reg.reason || 'GUEST_CREATION_FAILED',
        message: reg.message || 'Could not allocate a temporary guest callsign.',
      };
    }

    const now = Date.now();
    const { playerId, displayUsername, normalizedUsername, sessionToken } = reg.record;

    const account: PlatformUserAccount = {
      playerId,
      username: displayUsername,
      displayName: displayUsername,
      normalizedUsername,
      email: null,
      normalizedEmail: null,
      accountType: 'guest',
      role: 'player',
      tier: 'standard',
      unlimitedWallet: false,
      emailVerified: false,
      registrationBonusClaimed: false,
      status: 'active',
      createdAtMs: now,
      updatedAtMs: now,
      lastLoginAtMs: now,
      lastSeenAtMs: now,
    };

    this.usersById.set(playerId, account);
    this.userIdByNormalizedUsername.set(normalizedUsername, playerId);

    const profile = this.ensureDefaultProfile(playerId, displayUsername);
    const wallet = this.economyManager.getOrCreateWallet(playerId);
    const { refreshToken } = this.issueSessionForAccount(account, sessionToken, {
      rememberMe: true,
      deviceLabel: params?.deviceLabel || 'Guest Session',
      ipHint: params?.ipHint,
      userAgent: params?.userAgent,
    });

    this.saveToDisk();

    return {
      ok: true,
      account,
      sessionToken,
      refreshToken,
      wallet,
      profile,
    };
  }

  /**
   * PART 4: One-Time Guest-to-Registered Account Upgrade.
   * Preserves legitimate XP, level, wallet balances, unlocked cosmetics, loadouts, and settings,
   * while converting the guest identity in-place (or migrating atomically) and revoking old guest tokens.
   */
  public upgradeGuestToRegisteredAccount(params: {
    guestSessionToken: unknown;
    email: unknown;
    username: unknown;
    password: unknown;
    confirmPassword?: unknown;
    deviceLabel?: string;
    ipHint?: string;
    userAgent?: string;
  }): {
    ok: boolean;
    reason?: string;
    message?: string;
    account?: PlatformUserAccount;
    sessionToken?: string;
    refreshToken?: string;
    deliveryMode?: 'server_outbox' | 'webhook';
    verificationCode?: string;
    verificationToken?: string;
    wallet?: PlayerWalletRecord;
    profile?: CloudPlayerProfileRecord;
  } {
    const token = typeof params.guestSessionToken === 'string' ? params.guestSessionToken.trim() : '';
    if (!token) {
      return {
        ok: false,
        reason: 'UNAUTHORIZED_GUEST',
        message: 'Active guest session token is required to upgrade.',
      };
    }

    const auth = this.authenticateSession(token);
    if (!auth.authenticated || !auth.account) {
      return {
        ok: false,
        reason: 'INVALID_GUEST_SESSION',
        message: 'Guest session expired or invalid.',
      };
    }

    const guestAccount = auth.account;
    if (guestAccount.accountType !== 'guest') {
      return {
        ok: false,
        reason: 'ALREADY_UPGRADED',
        message: 'This account is already a permanent registered account.',
      };
    }

    if (guestAccount.upgradedToPlayerId) {
      return {
        ok: false,
        reason: 'GUEST_ALREADY_CONVERTED',
        message: 'This guest session has already been upgraded.',
      };
    }

    const emailCheck = this.validateEmailFormat(params.email);
    if (!emailCheck.valid) {
      return {
        ok: false,
        reason: 'INVALID_EMAIL',
        message: emailCheck.message || 'Invalid email address.',
      };
    }

    if (this.userIdByNormalizedEmail.has(emailCheck.normalized)) {
      return {
        ok: false,
        reason: 'EMAIL_ALREADY_REGISTERED',
        message: 'This email address is already linked to another account.',
      };
    }

    const passCheck = this.validatePasswordStrength(params.password);
    if (!passCheck.valid) {
      return {
        ok: false,
        reason: 'WEAK_PASSWORD',
        message: passCheck.message || 'Password does not meet security requirements.',
      };
    }

    if (
      params.confirmPassword !== undefined &&
      String(params.confirmPassword) !== String(params.password)
    ) {
      return {
        ok: false,
        reason: 'PASSWORD_MISMATCH',
        message: 'Password and Confirm Password do not match.',
      };
    }

    const isOwner = this.isOwnerEmail(emailCheck.normalized);
    const requestedNameNorm = typeof params.username === 'string' ? params.username.trim().toLowerCase() : '';
    if (requestedNameNorm === 'developer' && !isOwner) {
      return {
        ok: false,
        reason: 'RESERVED_OWNER_CALLSIGN',
        message: 'The callsign "Developer" is strictly reserved for the OPERATION ZERO Owner (Sufiyan).',
      };
    }

    // Rename or keep the guest's username in IdentityStore (atomic update for same playerId)
    const renameRes = this.identityStore.registerOrUpdateUsername(params.username, token);
    if (!renameRes.ok || !renameRes.record) {
      return {
        ok: false,
        reason: renameRes.reason || 'USERNAME_TAKEN',
        message: renameRes.message || 'Selected username is already taken.',
      };
    }

    const now = Date.now();
    const oldNormalizedUsername = guestAccount.normalizedUsername;
    this.userIdByNormalizedUsername.delete(oldNormalizedUsername);

    guestAccount.username = renameRes.record.displayUsername;
    guestAccount.displayName = isOwner ? 'Sufiyan' : renameRes.record.displayUsername;
    guestAccount.normalizedUsername = renameRes.record.normalizedUsername;
    guestAccount.email = emailCheck.cleaned;
    guestAccount.normalizedEmail = emailCheck.normalized;
    guestAccount.accountType = isOwner ? 'owner' : 'registered';
    guestAccount.role = 'player'; // Elevated upon email verification
    guestAccount.tier = guestAccount.tier || 'standard';
    guestAccount.emailVerified = false;
    guestAccount.upgradedFromGuestId = `guest_${guestAccount.playerId}`;
    guestAccount.updatedAtMs = now;
    guestAccount.lastLoginAtMs = now;

    this.userIdByNormalizedUsername.set(guestAccount.normalizedUsername, guestAccount.playerId);
    this.userIdByNormalizedEmail.set(emailCheck.normalized, guestAccount.playerId);

    const { hash, salt } = this.hashPassword(String(params.password));
    this.credentialsById.set(guestAccount.playerId, {
      playerId: guestAccount.playerId,
      passwordHash: hash,
      passwordSalt: salt,
      algorithm: 'scrypt',
      failedAttempts: 0,
      lockedUntilMs: 0,
      passwordUpdatedAtMs: now,
    });

    // Revoke old guest sessions and issue a fresh authenticated registered session
    for (const s of this.sessionsById.values()) {
      if (s.playerId === guestAccount.playerId && !s.revokedAtMs) {
        s.revokedAtMs = now;
      }
    }

    const { refreshToken } = this.issueSessionForAccount(
      guestAccount,
      renameRes.record.sessionToken,
      {
        rememberMe: true,
        deviceLabel: params.deviceLabel || 'Upgraded Operator Account',
        ipHint: params.ipHint,
        userAgent: params.userAgent,
      }
    );

    const profile = this.ensureDefaultProfile(guestAccount.playerId, guestAccount.username);
    // Preserve all existing guest wallet balances, then atomically grant the one-time
    // Email Registration Bonus (+1,000 N-Coins, +100 Diamonds) if not yet claimed.
    const bonusRes = !guestAccount.registrationBonusClaimed
      ? this.economyManager.grantOneTimeRegistrationBonus(guestAccount.playerId, 1000, 100)
      : { granted: false, wallet: this.economyManager.getOrCreateWallet(guestAccount.playerId) };
    const wallet = bonusRes.wallet;
    if (bonusRes.granted) {
      guestAccount.registrationBonusClaimed = true;
      guestAccount.registrationBonusClaimedAtMs = now;
      this.recordLedgerEntry({
        playerId: guestAccount.playerId,
        txType: 'registration_bonus',
        deltaCoins: 1000,
        deltaDiamonds: 100,
        balanceCoinsAfter: wallet.credits,
        balanceDiamondsAfter: wallet.diamonds,
        reason: 'One-Time Guest-to-Email Registration Bonus (+1,000 N-Coins, +100 Diamonds)',
      });
    }
    const { deliveryMode } = this.createEmailVerificationRecord(
      guestAccount.playerId,
      emailCheck.cleaned
    );

    this.saveToDisk();

    return {
      ok: true,
      account: guestAccount,
      sessionToken: renameRes.record.sessionToken,
      refreshToken,
      deliveryMode,
      wallet,
      profile,
      message: `Guest account upgraded to permanent Operator account (${guestAccount.username}). All XP, cosmetics, and currencies preserved!`,
    };
  }

  /**
   * Authenticate any session token (Registered, Guest, or Legacy IdentityStore token).
   */
  public authenticateSession(rawToken: unknown): {
    authenticated: boolean;
    account?: PlatformUserAccount;
    session?: PlatformSessionRecord;
    wallet?: PlayerWalletRecord;
    profile?: CloudPlayerProfileRecord;
    reason?: string;
  } {
    if (typeof rawToken !== 'string' || rawToken.trim().length < 8) {
      return { authenticated: false, reason: 'MISSING_TOKEN' };
    }
    const cleanedToken = rawToken.replace(/^Bearer\s+/i, '').trim();
    const tokenHash = this.sha256(cleanedToken);
    const now = Date.now();

    let session = this.sessionsByTokenHash.get(tokenHash);
    if (session) {
      if (session.revokedAtMs) {
        return { authenticated: false, reason: 'SESSION_REVOKED' };
      }
      if (now > session.expiresAtMs) {
        return { authenticated: false, reason: 'SESSION_EXPIRED' };
      }
      const account = this.usersById.get(session.playerId);
      if (!account) {
        return { authenticated: false, reason: 'ACCOUNT_NOT_FOUND' };
      }
      this.refreshAccountModerationExpiry(account, now);
      if (account.status === 'banned' || account.status === 'suspended' || account.status === 'deleted') {
        return { authenticated: false, reason: `ACCOUNT_${account.status.toUpperCase()}` };
      }

      // Sync owner role & 5-tier access dynamically
      if (account.normalizedEmail && this.isOwnerEmail(account.normalizedEmail) && account.emailVerified) {
        account.role = 'owner';
        account.tier = 'owner';
        account.displayName = 'Sufiyan';
        account.unlimitedWallet = true;
        account.accountType = 'owner';
        session.role = 'owner';
      } else {
        const effTier = this.getEffectiveTier(account, now);
        account.tier = effTier;
        account.unlimitedWallet = effTier === 'creator' || effTier === 'unlimited_wallet';
      }

      session.lastActiveAtMs = now;
      account.lastSeenAtMs = now;
      const wallet = this.economyManager.getOrCreateWallet(account.playerId);
      const profile = this.ensureDefaultProfile(account.playerId, account.username);
      return { authenticated: true, account, session, wallet, profile };
    }

    // Fallback: Bridge existing IdentityStore tokens seamlessly so existing sessions & tests work
    const idRecord = this.identityStore.validateSessionToken(cleanedToken);
    if (!idRecord) {
      return { authenticated: false, reason: 'INVALID_TOKEN' };
    }

    let account = this.usersById.get(idRecord.playerId);
    if (!account) {
      account = {
        playerId: idRecord.playerId,
        username: idRecord.displayUsername,
        displayName: idRecord.displayUsername,
        normalizedUsername: idRecord.normalizedUsername,
        email: null,
        normalizedEmail: null,
        accountType: 'guest',
        role: 'player',
        tier: 'standard',
        unlimitedWallet: false,
        emailVerified: false,
        status: 'active',
        createdAtMs: idRecord.createdAt,
        updatedAtMs: idRecord.updatedAt,
        lastLoginAtMs: now,
        lastSeenAtMs: now,
      };
      this.usersById.set(account.playerId, account);
      this.userIdByNormalizedUsername.set(account.normalizedUsername, account.playerId);
    }

    const issued = this.issueSessionForAccount(account, cleanedToken, {
      rememberMe: true,
      deviceLabel: 'Operator Session',
    });
    session = issued.session;
    const wallet = this.economyManager.getOrCreateWallet(account.playerId);
    const profile = this.ensureDefaultProfile(account.playerId, account.username);
    this.saveToDisk();

    return { authenticated: true, account, session, wallet, profile };
  }

  /**
   * PART 7 & 8: Strict Server-Side Owner RBAC Verification.
   * Only an authenticated, active, email-verified account whose normalized email matches
   * `process.env.OWNER_EMAIL` (`sufiyanmemon02072011@gmail.com`) is permitted.
   */
  public verifyOwnerSession(rawToken: unknown): {
    authorized: boolean;
    account?: PlatformUserAccount;
    session?: PlatformSessionRecord;
    reason?: string;
    message?: string;
  } {
    const auth = this.authenticateSession(rawToken);
    if (!auth.authenticated || !auth.account || !auth.session) {
      return {
        authorized: false,
        reason: auth.reason || 'UNAUTHENTICATED',
        message: 'Authentication required to access Developer Command Center.',
      };
    }

    const { account, session } = auth;
    if (account.accountType === 'guest' || !account.normalizedEmail) {
      return {
        authorized: false,
        reason: 'FORBIDDEN_GUEST',
        message: 'Guest accounts cannot access Developer Command Center.',
      };
    }

    if (!this.isOwnerEmail(account.normalizedEmail)) {
      return {
        authorized: false,
        reason: 'FORBIDDEN_NOT_OWNER',
        message: 'Access denied. Your account does not have Owner clearance.',
      };
    }

    if (!account.emailVerified) {
      return {
        authorized: false,
        reason: 'FORBIDDEN_EMAIL_UNVERIFIED',
        message: 'Owner email must be verified before accessing Developer Command Center.',
      };
    }

    if (account.status !== 'active') {
      return {
        authorized: false,
        reason: 'FORBIDDEN_ACCOUNT_INACTIVE',
        message: 'Owner account is not in active status.',
      };
    }

    account.role = 'owner';
    account.tier = 'owner';
    account.displayName = 'Sufiyan';
    account.unlimitedWallet = true;
    account.accountType = 'owner';
    session.role = 'owner';

    return {
      authorized: true,
      account,
      session,
    };
  }

  public logoutSession(rawToken: unknown): boolean {
    if (typeof rawToken !== 'string') return false;
    const cleaned = rawToken.replace(/^Bearer\s+/i, '').trim();
    const tokenHash = this.sha256(cleaned);
    const session = this.sessionsByTokenHash.get(tokenHash);
    if (!session) return false;
    session.revokedAtMs = Date.now();
    this.saveToDisk();
    return true;
  }

  public logoutAllSessionsForPlayer(playerId: string, exceptSessionId?: string): number {
    let count = 0;
    const now = Date.now();
    for (const s of this.sessionsById.values()) {
      if (s.playerId === playerId && !s.revokedAtMs && s.sessionId !== exceptSessionId) {
        s.revokedAtMs = now;
        count++;
      }
    }
    if (count > 0) this.saveToDisk();
    return count;
  }

  public listActiveSessionsForPlayer(
    playerId: string,
    currentSessionId?: string
  ): Array<{
    sessionId: string;
    deviceLabel: string;
    ipHint: string;
    userAgent: string;
    createdAtMs: number;
    lastActiveAtMs: number;
    expiresAtMs: number;
    isCurrent: boolean;
  }> {
    const now = Date.now();
    const result = [];
    for (const s of this.sessionsById.values()) {
      if (s.playerId === playerId && !s.revokedAtMs && s.expiresAtMs > now) {
        result.push({
          sessionId: s.sessionId,
          deviceLabel: s.deviceLabel,
          ipHint: s.ipHint,
          userAgent: s.userAgent,
          createdAtMs: s.createdAtMs,
          lastActiveAtMs: s.lastActiveAtMs,
          expiresAtMs: s.expiresAtMs,
          isCurrent: s.sessionId === currentSessionId,
        });
      }
    }
    return result.sort((a, b) => b.lastActiveAtMs - a.lastActiveAtMs);
  }

  public revokeSessionById(playerId: string, sessionId: string, isOwnerOverride = false): boolean {
    const s = this.sessionsById.get(sessionId);
    if (!s || s.revokedAtMs) return false;
    if (!isOwnerOverride && s.playerId !== playerId) return false;
    s.revokedAtMs = Date.now();
    this.saveToDisk();
    return true;
  }

  /**
   * Password Reset Request & Completion
   */
  public requestPasswordReset(emailRaw: unknown): {
    ok: boolean;
    message: string;
    deliveryMode?: 'webhook' | 'server_outbox';
  } {
    const emailCheck = this.validateEmailFormat(emailRaw);
    if (!emailCheck.valid) {
      return {
        ok: false,
        message: 'Please enter a valid email address.',
      };
    }

    const playerId = this.userIdByNormalizedEmail.get(emailCheck.normalized);
    if (!playerId) {
      // Do not leak whether email exists in public message
      return {
        ok: true,
        message:
          'If an account matches that email address, a 6-digit password reset code has been dispatched.',
      };
    }

    const account = this.usersById.get(playerId);
    if (!account || !account.email) {
      return {
        ok: true,
        message:
          'If an account matches that email address, a 6-digit password reset code has been dispatched.',
      };
    }

    const plainCode = String(crypto.randomInt(100000, 999999));
    const plainToken = `ozrst_${crypto.randomBytes(20).toString('hex')}`;
    const now = Date.now();

    // Invalidate older unconsumed password reset records for this player
    for (const old of this.passwordResets.values()) {
      if (old.playerId === playerId && !old.consumedAtMs) {
        old.consumedAtMs = now;
      }
    }

    const resetRec: PasswordResetRecord = {
      resetId: `rst_${crypto.randomBytes(8).toString('hex')}`,
      playerId,
      email: account.email,
      codeHash: this.sha256(plainCode),
      tokenHash: this.sha256(plainToken),
      failedAttempts: 0,
      expiresAtMs: now + 20 * 60_000, // 20 minutes
      createdAtMs: now,
    };

    this.passwordResets.set(resetRec.resetId, resetRec);
    const deliveryMode = this.dispatchVerificationOrResetEmail({
      email: account.email,
      purpose: 'reset',
      plainCode,
      plainToken,
    });
    this.saveToDisk();

    return {
      ok: true,
      deliveryMode,
      message:
        'If an account matches that email address, a 6-digit password reset code has been dispatched.',
    };
  }

  public confirmPasswordReset(params: {
    email: unknown;
    codeOrToken: unknown;
    newPassword: unknown;
  }): {
    ok: boolean;
    reason?: string;
    message: string;
  } {
    const emailCheck = this.validateEmailFormat(params.email);
    const codeStr = typeof params.codeOrToken === 'string' ? params.codeOrToken.trim() : '';
    if (!emailCheck.valid || !codeStr) {
      return {
        ok: false,
        reason: 'INVALID_INPUT',
        message: 'Email and reset code are required.',
      };
    }

    const passCheck = this.validatePasswordStrength(params.newPassword);
    if (!passCheck.valid) {
      return {
        ok: false,
        reason: 'WEAK_PASSWORD',
        message: passCheck.message || 'New password does not meet security requirements.',
      };
    }

    const playerId = this.userIdByNormalizedEmail.get(emailCheck.normalized);
    if (!playerId) {
      return {
        ok: false,
        reason: 'INVALID_RESET_CODE',
        message: 'Invalid or expired password reset code.',
      };
    }

    const inputHash = this.sha256(codeStr);
    const now = Date.now();
    let matched: PasswordResetRecord | null = null;

    for (const r of this.passwordResets.values()) {
      if (r.consumedAtMs || r.playerId !== playerId) continue;
      if (r.codeHash === inputHash || r.tokenHash === inputHash) {
        matched = r;
        break;
      }
    }

    if (!matched) {
      for (const r of this.passwordResets.values()) {
        if (!r.consumedAtMs && r.playerId === playerId) {
          r.failedAttempts = (r.failedAttempts || 0) + 1;
          if (r.failedAttempts >= 5) {
            r.consumedAtMs = now;
          }
        }
      }
      this.saveToDisk();
      return {
        ok: false,
        reason: 'INVALID_OR_EXPIRED_CODE',
        message: 'Invalid or expired password reset code.',
      };
    }

    if ((matched.failedAttempts || 0) >= 5 || now > matched.expiresAtMs) {
      matched.consumedAtMs = now;
      this.saveToDisk();
      return {
        ok: false,
        reason: 'INVALID_OR_EXPIRED_CODE',
        message: 'Invalid or expired password reset code.',
      };
    }

    matched.consumedAtMs = now;
    const { hash, salt } = this.hashPassword(String(params.newPassword));
    this.credentialsById.set(playerId, {
      playerId,
      passwordHash: hash,
      passwordSalt: salt,
      algorithm: 'scrypt',
      failedAttempts: 0,
      lockedUntilMs: 0,
      passwordUpdatedAtMs: now,
      needsPasswordSetup: false,
    });

    // Revoke all previous sessions on password reset
    this.logoutAllSessionsForPlayer(playerId);
    this.saveToDisk();

    return {
      ok: true,
      message: 'Password has been reset and all previous device sessions have been signed out.',
    };
  }

  public changePassword(params: {
    sessionToken: string;
    currentPassword: unknown;
    newPassword: unknown;
  }): { ok: boolean; message: string } {
    const auth = this.authenticateSession(params.sessionToken);
    if (!auth.authenticated || !auth.account || !auth.session) {
      return { ok: false, message: 'Unauthorized session.' };
    }
    const cred = this.credentialsById.get(auth.account.playerId);
    if (!cred) {
      return { ok: false, message: 'Guest accounts must upgrade before setting a password.' };
    }
    if (
      typeof params.currentPassword !== 'string' ||
      !this.verifyPasswordHash(params.currentPassword, cred.passwordHash, cred.passwordSalt)
    ) {
      return { ok: false, message: 'Current password is incorrect.' };
    }
    const passCheck = this.validatePasswordStrength(params.newPassword);
    if (!passCheck.valid) {
      return { ok: false, message: passCheck.message || 'Weak password.' };
    }
    const { hash, salt } = this.hashPassword(String(params.newPassword));
    cred.passwordHash = hash;
    cred.passwordSalt = salt;
    cred.passwordUpdatedAtMs = Date.now();
    this.logoutAllSessionsForPlayer(auth.account.playerId, auth.session.sessionId);
    this.saveToDisk();
    return {
      ok: true,
      message: 'Password updated successfully. Other active sessions have been signed out.',
    };
  }

  /**
   * PART 5: Cloud Profile Synchronization
   */
  public syncCloudProfile(
    sessionToken: string,
    payload: {
      level?: number;
      xp?: number;
      equippedWeaponId?: string;
      equippedCharacterSkin?: string;
      equippedWeaponSkin?: string;
      equippedEmblem?: string;
      careerKills?: number;
      careerDeaths?: number;
      careerMatches?: number;
      careerWins?: number;
      careerHeadshots?: number;
      privacySettings?: Partial<CloudPlayerProfileRecord['privacySettings']>;
      profileJson?: Record<string, unknown>;
      loadoutsJson?: unknown[];
    }
  ): {
    ok: boolean;
    profile?: CloudPlayerProfileRecord;
    wallet?: PlayerWalletRecord;
    account?: PlatformUserAccount;
  } {
    const auth = this.authenticateSession(sessionToken);
    if (!auth.authenticated || !auth.account || !auth.profile) {
      return { ok: false };
    }

    const p = auth.profile;
    if (typeof payload.level === 'number' && payload.level >= 1 && payload.level <= 500) {
      p.level = Math.max(p.level, Math.floor(payload.level));
    }
    if (typeof payload.xp === 'number' && payload.xp >= 0) {
      p.xp = Math.max(p.xp, Math.floor(payload.xp));
    }
    if (typeof payload.equippedWeaponId === 'string' && payload.equippedWeaponId) {
      p.equippedWeaponId = payload.equippedWeaponId.slice(0, 64);
    }
    if (typeof payload.equippedCharacterSkin === 'string' && payload.equippedCharacterSkin) {
      p.equippedCharacterSkin = payload.equippedCharacterSkin.slice(0, 64);
    }
    if (typeof payload.equippedWeaponSkin === 'string' && payload.equippedWeaponSkin) {
      p.equippedWeaponSkin = payload.equippedWeaponSkin.slice(0, 64);
    }
    if (typeof payload.equippedEmblem === 'string' && payload.equippedEmblem) {
      p.equippedEmblem = payload.equippedEmblem.slice(0, 64);
    }
    if (typeof payload.careerKills === 'number' && payload.careerKills >= 0) {
      p.careerKills = Math.max(p.careerKills, Math.floor(payload.careerKills));
    }
    if (typeof payload.careerDeaths === 'number' && payload.careerDeaths >= 0) {
      p.careerDeaths = Math.max(p.careerDeaths, Math.floor(payload.careerDeaths));
    }
    if (typeof payload.careerMatches === 'number' && payload.careerMatches >= 0) {
      p.careerMatches = Math.max(p.careerMatches, Math.floor(payload.careerMatches));
    }
    if (typeof payload.careerWins === 'number' && payload.careerWins >= 0) {
      p.careerWins = Math.max(p.careerWins, Math.floor(payload.careerWins));
    }
    if (typeof payload.careerHeadshots === 'number' && payload.careerHeadshots >= 0) {
      p.careerHeadshots = Math.max(p.careerHeadshots, Math.floor(payload.careerHeadshots));
    }
    if (payload.privacySettings && typeof payload.privacySettings === 'object') {
      p.privacySettings = {
        ...p.privacySettings,
        ...payload.privacySettings,
      };
    }
    if (payload.profileJson && typeof payload.profileJson === 'object') {
      p.profileJson = payload.profileJson;
    }
    if (Array.isArray(payload.loadoutsJson)) {
      p.loadoutsJson = payload.loadoutsJson.slice(0, 12);
    }
    p.callsign = auth.account.username;
    p.updatedAtMs = Date.now();
    this.saveToDisk();

    return {
      ok: true,
      profile: p,
      wallet: auth.wallet,
      account: auth.account,
    };
  }

  /**
   * Export all player account data as JSON (Part 3.6)
   */
  public exportAccountData(sessionToken: string): Record<string, unknown> | null {
    const auth = this.authenticateSession(sessionToken);
    if (!auth.authenticated || !auth.account) return null;
    const pid = auth.account.playerId;
    return {
      exportedAtIso: new Date().toISOString(),
      account: {
        playerId: auth.account.playerId,
        username: auth.account.username,
        email: auth.account.email,
        accountType: auth.account.accountType,
        emailVerified: auth.account.emailVerified,
        status: auth.account.status,
        createdAtMs: auth.account.createdAtMs,
        lastLoginAtMs: auth.account.lastLoginAtMs,
      },
      wallet: auth.wallet,
      profile: auth.profile,
      activeSessions: this.listActiveSessionsForPlayer(pid, auth.session?.sessionId),
      reportsSubmitted: this.listReportsForPlayer(pid),
    };
  }

  public requestAccountDeletion(sessionToken: string, reason?: string): boolean {
    const auth = this.authenticateSession(sessionToken);
    if (!auth.authenticated || !auth.account) return false;
    auth.account.status = 'deleted';
    auth.account.statusReason = reason || 'User requested account deletion';
    auth.account.updatedAtMs = Date.now();
    this.logoutAllSessionsForPlayer(auth.account.playerId);
    this.saveToDisk();
    return true;
  }

  /**
   * PART 12: Player Reports & Support Center
   */
  public submitPlayerReport(params: {
    sessionToken: string;
    reportedPlayerId?: string;
    reportedUsername?: string;
    category: ReportCategory;
    subject: string;
    description: string;
    roomId?: string;
    matchMode?: string;
  }): { ok: boolean; report?: PlayerReportRecord; message: string } {
    const auth = this.authenticateSession(params.sessionToken);
    if (!auth.authenticated || !auth.account) {
      return { ok: false, message: 'You must be signed in to submit a report.' };
    }
    const subject = String(params.subject || '').trim().slice(0, 160);
    const description = String(params.description || '').trim().slice(0, 2000);
    if (subject.length < 3 || description.length < 5) {
      return {
        ok: false,
        message: 'Please provide a clear subject and description for your report.',
      };
    }

    const now = Date.now();
    const priority: ReportPriority =
      params.category === 'cheating' || params.category === 'exploit_bug'
        ? 'high'
        : params.category === 'payment_issue' || params.category === 'account_problem'
        ? 'high'
        : 'normal';

    const report: PlayerReportRecord = {
      reportId: `rep_${crypto.randomBytes(6).toString('hex')}`,
      reporterPlayerId: auth.account.playerId,
      reporterUsername: auth.account.username,
      reportedPlayerId: params.reportedPlayerId?.trim() || undefined,
      reportedUsername: params.reportedUsername?.trim() || undefined,
      category: params.category || 'cheating',
      priority,
      status: 'New',
      subject,
      description,
      roomId: params.roomId,
      matchMode: params.matchMode,
      internalNotes: [],
      createdAtMs: now,
      updatedAtMs: now,
    };

    this.reportsById.set(report.reportId, report);
    this.saveToDisk();
    return {
      ok: true,
      report,
      message: `Report #${report.reportId} submitted to OPERATION ZERO Command.`,
    };
  }

  public listReportsForPlayer(playerId: string): Array<Omit<PlayerReportRecord, 'internalNotes'>> {
    const list: Array<Omit<PlayerReportRecord, 'internalNotes'>> = [];
    for (const r of this.reportsById.values()) {
      if (r.reporterPlayerId === playerId) {
        const { internalNotes: _hidden, ...publicReport } = r;
        list.push(publicReport);
      }
    }
    return list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  /**
   * PART 15: Announcements & Player Update/News Center
   */
  public listPublishedAnnouncements(): AnnouncementRecord[] {
    return Array.from(this.announcementsById.values())
      .filter((a) => a.published)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAtMs - a.createdAtMs;
      });
  }

  /**
   * PART 20: Error Monitoring & Diagnostics
   */
  public reportError(params: {
    source: 'frontend' | 'backend' | 'websocket' | 'webgl';
    severity?: 'warning' | 'error' | 'fatal';
    message: string;
    stack?: string;
    route?: string;
    playerId?: string;
    userAgent?: string;
  }): ErrorReportRecord {
    const cleanMsg = String(params.message || 'Unknown error').slice(0, 500);
    const now = Date.now();

    // Deduplicate identical recent errors
    for (const existing of this.errorReportsById.values()) {
      if (existing.source === params.source && existing.message === cleanMsg && !existing.resolved) {
        existing.occurrences += 1;
        existing.lastSeenAtMs = now;
        this.saveToDisk();
        return existing;
      }
    }

    const rec: ErrorReportRecord = {
      errorId: `err_${crypto.randomBytes(6).toString('hex')}`,
      source: params.source || 'frontend',
      severity: params.severity || 'error',
      message: cleanMsg,
      stack: params.stack ? String(params.stack).slice(0, 4000) : undefined,
      route: params.route ? String(params.route).slice(0, 200) : undefined,
      playerId: params.playerId,
      userAgent: params.userAgent ? String(params.userAgent).slice(0, 250) : undefined,
      occurrences: 1,
      resolved: false,
      firstSeenAtMs: now,
      lastSeenAtMs: now,
    };
    this.errorReportsById.set(rec.errorId, rec);
    this.saveToDisk();
    return rec;
  }

  public recordLedgerEntry(entry: Omit<WalletLedgerEntry, 'ledgerId' | 'createdAtMs'>): void {
    this.walletLedger.push({
      ...entry,
      ledgerId: `led_${crypto.randomBytes(8).toString('hex')}`,
      createdAtMs: Date.now(),
    });
    if (this.walletLedger.length > 1000) {
      this.walletLedger = this.walletLedger.slice(-1000);
    }
  }

  public appendAuditLog(params: {
    actorPlayerId: string;
    actorEmail: string;
    action: string;
    targetType: string;
    targetId: string;
    reason: string;
    details?: Record<string, unknown>;
    ipHint?: string;
  }): AdminAuditLogRecord {
    const log: AdminAuditLogRecord = {
      auditId: `aud_${crypto.randomBytes(8).toString('hex')}`,
      actorPlayerId: params.actorPlayerId,
      actorEmail: params.actorEmail,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      reason: params.reason || 'Owner administrative action',
      details: params.details || {},
      ipHint: params.ipHint || '127.0.0.1',
      createdAtMs: Date.now(),
    };
    this.auditLogs.push(log);
    if (this.auditLogs.length > 1000) {
      this.auditLogs = this.auditLogs.slice(-1000);
    }
    this.saveToDisk();
    return log;
  }

  private refreshAccountModerationExpiry(account: PlatformUserAccount, now = Date.now()): void {
    if (
      (account.status === 'suspended' || account.status === 'muted') &&
      account.statusExpiresAtMs &&
      now >= account.statusExpiresAtMs
    ) {
      account.status = 'active';
      account.statusReason = undefined;
      account.statusExpiresAtMs = undefined;
    }
  }

  /**
   * ================= OWNER DEVELOPER CONTROL CENTER OPERATIONS =================
   */
  public getDeveloperOverview(liveMetrics: {
    onlineSocketCount: number;
    activeRoomsCount: number;
    activeMatchesCount: number;
  }): Record<string, unknown> {
    const now = Date.now();
    const dayAgo = now - 24 * 3600_000;
    const weekAgo = now - 7 * 24 * 3600_000;

    let totalRegistered = 0;
    let totalGuests = 0;
    let newToday = 0;
    let newThisWeek = 0;
    let verifiedCount = 0;
    let bannedCount = 0;
    let mutedCount = 0;

    for (const u of this.usersById.values()) {
      if (u.accountType === 'guest') {
        totalGuests++;
      } else {
        totalRegistered++;
      }
      if (u.createdAtMs >= dayAgo) newToday++;
      if (u.createdAtMs >= weekAgo) newThisWeek++;
      if (u.emailVerified) verifiedCount++;
      if (u.status === 'banned' || u.status === 'suspended') bannedCount++;
      if (u.status === 'muted') mutedCount++;
    }

    let activeRegisteredSessions = 0;
    let activeGuestSessions = 0;
    for (const s of this.sessionsById.values()) {
      if (!s.revokedAtMs && s.expiresAtMs > now) {
        if (s.accountType === 'guest') activeGuestSessions++;
        else activeRegisteredSessions++;
      }
    }

    // Aggregate currency in circulation
    let totalCoins = 0;
    let totalDiamonds = 0;
    for (const u of this.usersById.values()) {
      const w = this.economyManager.getOrCreateWallet(u.playerId);
      totalCoins += w.credits;
      totalDiamonds += w.diamonds;
    }

    const openReportsCount = Array.from(this.reportsById.values()).filter(
      (r) => r.status !== 'Resolved' && r.status !== 'Rejected'
    ).length;

    const unresolvedErrorsCount = Array.from(this.errorReportsById.values()).filter(
      (e) => !e.resolved
    ).length;

    const mem = process.memoryUsage();

    return {
      timestampMs: now,
      uptimeSec: Math.floor((now - this.startedAtMs) / 1000),
      onlinePlayers: liveMetrics.onlineSocketCount,
      activeRoomsCount: liveMetrics.activeRoomsCount,
      activeMatchesCount: liveMetrics.activeMatchesCount,
      totalAccounts: this.usersById.size,
      totalRegistered,
      totalGuests,
      verifiedCount,
      newAccountsToday: newToday,
      newAccountsThisWeek: newThisWeek,
      activeRegisteredSessions,
      activeGuestSessions,
      bannedOrSuspendedCount: bannedCount,
      mutedCount,
      openReportsCount,
      unresolvedErrorsCount,
      economy: {
        totalCoinsInCirculation: totalCoins,
        totalDiamondsInCirculation: totalDiamonds,
        ledgerEntriesCount: this.walletLedger.length,
        activeCampaignsCount: this.economyManager.listCampaignsForAdmin().length,
      },
      serverHealth: {
        status: this.config.maintenanceMode ? 'MAINTENANCE' : 'HEALTHY',
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
        nodeVersion: process.version,
      },
      config: this.config,
    };
  }

  private maskEmailForDisplay(email: string | null | undefined): string {
    if (!email || !email.includes('@')) return '';
    const [local, domain] = email.split('@');
    if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
    return `${local.slice(0, 2)}***@${domain}`;
  }

  public formatOwnerDirectoryUser(u: PlatformUserAccount, now = Date.now()): OwnerDirectoryUserDto {
    this.refreshAccountModerationExpiry(u, now);
    const wallet = this.economyManager.getOrCreateWallet(u.playerId);
    const profile = this.ensureDefaultProfile(u.playerId, u.username);
    const activeSessionCount = this.listActiveSessionsForPlayer(u.playerId).length;
    const effectiveTier = this.getEffectiveTier(u, now);
    const ent = wallet.entitlements || u.entitlements || {
      unlimitedCoins: false,
      unlimitedDiamonds: false,
      fullInventoryUnlock: false,
    };
    const isOwnerTier = effectiveTier === 'owner' || u.role === 'owner';
    const unlimitedCoins = Boolean(isOwnerTier || ent.unlimitedCoins || u.unlimitedWallet);
    const unlimitedDiamonds = Boolean(isOwnerTier || ent.unlimitedDiamonds || u.unlimitedWallet);
    const fullInventoryUnlock = Boolean(
      isOwnerTier || effectiveTier === 'creator' || ent.fullInventoryUnlock
    );
    const safeCoins =
      typeof wallet.credits === 'number' && Number.isFinite(wallet.credits) && wallet.credits >= 0
        ? Math.floor(wallet.credits)
        : 0;
    const safeDiamonds =
      typeof wallet.diamonds === 'number' && Number.isFinite(wallet.diamonds) && wallet.diamonds >= 0
        ? Math.floor(wallet.diamonds)
        : 0;
    const safeXp =
      typeof wallet.xp === 'number' && Number.isFinite(wallet.xp) && wallet.xp >= 0
        ? Math.floor(wallet.xp)
        : 0;
    const safeLevel =
      typeof wallet.level === 'number' && Number.isFinite(wallet.level) && wallet.level >= 1
        ? Math.floor(wallet.level)
        : 1;
    const online =
      this.socialManager.isPlayerOnline(u.playerId) ||
      activeSessionCount > 0 && now - u.lastSeenAtMs < 5 * 60_000;

    return {
      userId: u.playerId,
      playerId: u.playerId,
      username: u.username || 'Unknown',
      displayName: u.displayName || u.username || 'Unknown',
      email: u.email || '',
      maskedEmail: this.maskEmailForDisplay(u.email),
      accountType: u.accountType === 'guest' ? 'guest' : 'registered',
      role: u.role || 'player',
      tier: effectiveTier,
      status: u.status || 'active',
      coins: safeCoins,
      nCoins: safeCoins,
      credits: safeCoins,
      diamonds: safeDiamonds,
      unlimitedWallet: Boolean(unlimitedCoins && unlimitedDiamonds),
      unlimitedCoins,
      unlimitedDiamonds,
      fullInventoryUnlock,
      entitlements: {
        unlimitedCoins,
        unlimitedDiamonds,
        fullInventoryUnlock,
        unlimitedCoinsExpiresAtMs: ent.unlimitedCoinsExpiresAtMs,
        unlimitedDiamondsExpiresAtMs: ent.unlimitedDiamondsExpiresAtMs,
        fullInventoryExpiresAtMs: ent.fullInventoryExpiresAtMs,
      },
      level: safeLevel,
      xp: safeXp,
      careerKills: Number(profile.careerKills || 0),
      careerMatches: Number(profile.careerMatches || 0),
      inventoryCount: Array.isArray(wallet.unlockedCosmetics) ? wallet.unlockedCosmetics.length : 0,
      registrationBonusClaimed: Boolean(
        u.registrationBonusClaimed || wallet.registrationBonusClaimed
      ),
      emailVerified: Boolean(u.emailVerified),
      firebaseUid: u.firebaseUid || null,
      authProvider:
        u.authProvider ||
        (u.accountType === 'guest' ? 'guest' : 'local'),
      createdAtMs: Number(u.createdAtMs || 0),
      lastLoginAtMs: Number(u.lastLoginAtMs || 0),
      lastSeenAtMs: Number(u.lastSeenAtMs || 0),
      activeSessionCount,
      online,
    };
  }

  public searchDirectoryForOwner(opts?: {
    q?: string;
    page?: number;
    pageSize?: number;
    accountType?: string;
    tier?: string;
    status?: string;
    sortBy?: 'lastSeen' | 'created' | 'coins' | 'level' | 'username';
  }): {
    users: OwnerDirectoryUserDto[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  } {
    const q = String(opts?.q || '').trim().toLowerCase();
    const page = Math.max(1, Math.floor(Number(opts?.page) || 1));
    const pageSize = Math.max(1, Math.min(200, Math.floor(Number(opts?.pageSize) || 50)));
    const accountTypeFilter = String(opts?.accountType || 'all').trim().toLowerCase();
    const tierFilter = String(opts?.tier || 'all').trim().toLowerCase();
    const statusFilter = String(opts?.status || 'all').trim().toLowerCase();
    const now = Date.now();

    const matched: OwnerDirectoryUserDto[] = [];
    for (const u of this.usersById.values()) {
      const dto = this.formatOwnerDirectoryUser(u, now);
      if (accountTypeFilter !== 'all' && dto.accountType !== accountTypeFilter) continue;
      if (tierFilter !== 'all' && dto.tier.toLowerCase() !== tierFilter) continue;
      if (statusFilter !== 'all' && dto.status.toLowerCase() !== statusFilter) continue;
      if (q) {
        const matchesUsername = dto.username.toLowerCase().includes(q);
        const matchesDisplay = dto.displayName.toLowerCase().includes(q);
        const matchesPlayerId = dto.playerId.toLowerCase().includes(q);
        const matchesEmail = dto.email ? dto.email.toLowerCase().includes(q) : false;
        const matchesFirebaseUid = dto.firebaseUid
          ? dto.firebaseUid.toLowerCase().includes(q)
          : false;
        const matchesProvider = dto.authProvider.toLowerCase().includes(q);
        if (
          !matchesUsername &&
          !matchesDisplay &&
          !matchesPlayerId &&
          !matchesEmail &&
          !matchesFirebaseUid &&
          !matchesProvider
        ) {
          continue;
        }
      }
      matched.push(dto);
    }

    const sortBy = opts?.sortBy || 'lastSeen';
    matched.sort((a, b) => {
      if (sortBy === 'created') return b.createdAtMs - a.createdAtMs;
      if (sortBy === 'coins') return b.coins - a.coins;
      if (sortBy === 'level') return b.level - a.level;
      if (sortBy === 'username') return a.username.localeCompare(b.username);
      return b.lastSeenAtMs - a.lastSeenAtMs;
    });

    const total = matched.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const clampedPage = Math.min(page, totalPages);
    const startIdx = (clampedPage - 1) * pageSize;

    return {
      users: matched.slice(startIdx, startIdx + pageSize),
      total,
      page: clampedPage,
      pageSize,
      totalPages,
    };
  }

  /**
   * Authoritative Owner Direct Recipient Resolver.
   * Resolves exact Player ID, exact normalized username, or exact normalized email first.
   * Never creates a phantom account. Returns explicit 'not_found' or 'ambiguous' candidates.
   */
  public resolveRecipientForOwner(rawQuery: unknown): RecipientResolveResponse {
    const query = String(rawQuery || '').trim();
    if (!query) {
      return {
        ok: false,
        status: 'invalid',
        query: '',
        error: 'Enter a username, registered email, or Player ID to resolve.',
      };
    }

    const now = Date.now();
    const norm = query.toLowerCase();

    // 1. Exact Player ID match
    const byId = this.usersById.get(query);
    if (byId) {
      return {
        ok: true,
        status: 'resolved',
        query,
        matchedBy: 'playerId',
        recipient: this.formatOwnerDirectoryUser(byId, now),
      };
    }

    // 2. Exact case-insensitive email match
    const byEmailId = this.userIdByNormalizedEmail.get(norm);
    if (byEmailId && this.usersById.has(byEmailId)) {
      return {
        ok: true,
        status: 'resolved',
        query,
        matchedBy: 'email',
        recipient: this.formatOwnerDirectoryUser(this.usersById.get(byEmailId)!, now),
      };
    }

    // 3. Exact case-insensitive username match
    const byUserId = this.userIdByNormalizedUsername.get(norm);
    if (byUserId && this.usersById.has(byUserId)) {
      return {
        ok: true,
        status: 'resolved',
        query,
        matchedBy: 'username',
        recipient: this.formatOwnerDirectoryUser(this.usersById.get(byUserId)!, now),
      };
    }

    // 4. Case-insensitive partial lookup across Player ID, username, and email (for disambiguation)
    const partialMatches: OwnerDirectoryUserDto[] = [];
    for (const u of this.usersById.values()) {
      if (
        u.playerId.toLowerCase().includes(norm) ||
        u.username.toLowerCase().includes(norm) ||
        (u.email && u.email.toLowerCase().includes(norm))
      ) {
        partialMatches.push(this.formatOwnerDirectoryUser(u, now));
      }
    }

    if (partialMatches.length === 1) {
      const only = partialMatches[0];
      const matchedBy: 'playerId' | 'username' | 'email' = only.playerId
        .toLowerCase()
        .includes(norm)
        ? 'playerId'
        : only.email && only.email.toLowerCase().includes(norm)
        ? 'email'
        : 'username';
      return {
        ok: true,
        status: 'resolved',
        query,
        matchedBy,
        recipient: only,
      };
    }

    if (partialMatches.length > 1) {
      return {
        ok: false,
        status: 'ambiguous',
        query,
        candidates: partialMatches.slice(0, 12),
        error: `Multiple accounts match "${query}". Select the exact player below.`,
      };
    }

    return {
      ok: false,
      status: 'not_found',
      query,
      error: `PLAYER NOT FOUND: No account matches "${query}".`,
    };
  }

  public searchUsersForAdmin(query = ''): OwnerDirectoryUserDto[] {
    return this.searchDirectoryForOwner({ q: query, page: 1, pageSize: 150 }).users;
  }

  public moderateUserByOwner(params: {
    ownerAccount: PlatformUserAccount;
    targetPlayerId: string;
    actionType: ModerationActionRecord['actionType'];
    reason: string;
    durationSec?: number;
    newUsername?: string;
  }): { ok: boolean; message: string; target?: PlatformUserAccount } {
    const target = this.usersById.get(params.targetPlayerId);
    if (!target) {
      return { ok: false, message: 'Target player account not found.' };
    }

    // Prevent banning the owner account itself
    if (
      target.role === 'owner' &&
      (params.actionType === 'ban' || params.actionType === 'suspend')
    ) {
      return { ok: false, message: 'Cannot ban or suspend the primary Owner account.' };
    }

    const now = Date.now();
    const cleanReason = String(params.reason || 'Administrative moderation').trim().slice(0, 400);
    const durationSec = params.durationSec && params.durationSec > 0 ? params.durationSec : undefined;
    const expiresAtMs = durationSec ? now + durationSec * 1000 : undefined;

    if (params.actionType === 'ban') {
      target.status = 'banned';
      target.statusReason = cleanReason;
      target.statusExpiresAtMs = undefined;
      this.logoutAllSessionsForPlayer(target.playerId);
    } else if (params.actionType === 'suspend') {
      target.status = 'suspended';
      target.statusReason = cleanReason;
      target.statusExpiresAtMs = expiresAtMs || now + 24 * 3600_000;
      this.logoutAllSessionsForPlayer(target.playerId);
    } else if (params.actionType === 'unban') {
      target.status = 'active';
      target.statusReason = undefined;
      target.statusExpiresAtMs = undefined;
    } else if (params.actionType === 'mute') {
      target.status = 'muted';
      target.statusReason = cleanReason;
      target.statusExpiresAtMs = expiresAtMs || now + 3600_000;
    } else if (params.actionType === 'unmute') {
      if (target.status === 'muted') {
        target.status = 'active';
        target.statusReason = undefined;
        target.statusExpiresAtMs = undefined;
      }
    } else if (params.actionType === 'force_logout') {
      this.logoutAllSessionsForPlayer(target.playerId);
    } else if (params.actionType === 'reset_username' && params.newUsername) {
      const idRec = this.identityStore.getByPlayerId(target.playerId);
      if (idRec) {
        const res = this.identityStore.renameUsername(idRec.sessionToken, params.newUsername);
        if (res.ok && res.record) {
          this.userIdByNormalizedUsername.delete(target.normalizedUsername);
          target.username = res.record.displayUsername;
          target.normalizedUsername = res.record.normalizedUsername;
          this.userIdByNormalizedUsername.set(target.normalizedUsername, target.playerId);
        }
      }
    } else if (params.actionType === 'verify_email') {
      target.emailVerified = true;
    } else if (params.actionType === 'reset_progression') {
      const prof = this.profilesById.get(target.playerId);
      if (prof) {
        prof.level = 1;
        prof.xp = 0;
        prof.updatedAtMs = now;
      }
      this.economyManager.resetPlayerProgression(target.playerId);
    }

    target.updatedAtMs = now;

    const modAction: ModerationActionRecord = {
      actionId: `mod_${crypto.randomBytes(6).toString('hex')}`,
      targetPlayerId: target.playerId,
      targetUsername: target.username,
      actorPlayerId: params.ownerAccount.playerId,
      actorEmail: params.ownerAccount.email || this.getOwnerEmail(),
      actionType: params.actionType,
      reason: cleanReason,
      durationSec,
      expiresAtMs,
      createdAtMs: now,
    };
    this.moderationActions.push(modAction);

    this.appendAuditLog({
      actorPlayerId: params.ownerAccount.playerId,
      actorEmail: params.ownerAccount.email || this.getOwnerEmail(),
      action: `USER_MODERATION_${params.actionType.toUpperCase()}`,
      targetType: 'user',
      targetId: target.playerId,
      reason: cleanReason,
      details: {
        targetUsername: target.username,
        durationSec,
      },
    });

    this.saveToDisk();
    return {
      ok: true,
      target,
      message: `Moderation action (${params.actionType.toUpperCase()}) applied to ${target.username}.`,
    };
  }

  public adjustWalletByOwner(params: {
    ownerAccount: PlatformUserAccount;
    targetPlayerId: string;
    deltaCoins: number;
    deltaDiamonds: number;
    cosmeticIdToGrant?: string;
    reason: string;
  }): { ok: boolean; message: string; wallet?: PlayerWalletRecord } {
    const target = this.usersById.get(params.targetPlayerId);
    if (!target) {
      return { ok: false, message: 'Target player not found.' };
    }

    const wallet = this.economyManager.getOrCreateWallet(target.playerId);
    const dCoins = Math.trunc(Number(params.deltaCoins) || 0);
    const dDiamonds = Math.trunc(Number(params.deltaDiamonds) || 0);

    wallet.credits = Math.max(0, wallet.credits + dCoins);
    wallet.diamonds = Math.max(0, wallet.diamonds + dDiamonds);
    if (params.cosmeticIdToGrant && params.cosmeticIdToGrant.trim()) {
      const cId = params.cosmeticIdToGrant.trim();
      if (!wallet.unlockedCosmetics.includes(cId)) {
        wallet.unlockedCosmetics.push(cId);
      }
    }
    wallet.updatedAt = Date.now();

    this.recordLedgerEntry({
      playerId: target.playerId,
      txType: 'admin_adjust',
      deltaCoins: dCoins,
      deltaDiamonds: dDiamonds,
      balanceCoinsAfter: wallet.credits,
      balanceDiamondsAfter: wallet.diamonds,
      reason: params.reason || 'Owner manual grant/adjustment',
      actorId: params.ownerAccount.playerId,
    });

    this.appendAuditLog({
      actorPlayerId: params.ownerAccount.playerId,
      actorEmail: params.ownerAccount.email || this.getOwnerEmail(),
      action: 'WALLET_ADMIN_ADJUST',
      targetType: 'wallet',
      targetId: target.playerId,
      reason: params.reason || 'Owner currency/item grant',
      details: {
        targetUsername: target.username,
        deltaCoins: dCoins,
        deltaDiamonds: dDiamonds,
        cosmeticIdToGrant: params.cosmeticIdToGrant,
      },
    });

    this.saveToDisk();
    return {
      ok: true,
      wallet,
      message: `Updated ${target.username} wallet (Coins: ${wallet.credits}, Diamonds: ${wallet.diamonds}).`,
    };
  }

  public listAllReportsForOwner(): PlayerReportRecord[] {
    return Array.from(this.reportsById.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public updateReportByOwner(params: {
    ownerAccount: PlatformUserAccount;
    reportId: string;
    status?: ReportStatus;
    priority?: ReportPriority;
    internalNote?: string;
    publicResolutionNote?: string;
  }): { ok: boolean; report?: PlayerReportRecord; message: string } {
    const rep = this.reportsById.get(params.reportId);
    if (!rep) {
      return { ok: false, message: 'Report not found.' };
    }
    if (params.status) rep.status = params.status;
    if (params.priority) rep.priority = params.priority;
    if (params.publicResolutionNote !== undefined) {
      rep.publicResolutionNote = params.publicResolutionNote.trim().slice(0, 500);
    }
    if (params.internalNote && params.internalNote.trim()) {
      rep.internalNotes.push({
        noteId: `note_${crypto.randomBytes(4).toString('hex')}`,
        authorEmail: params.ownerAccount.email || this.getOwnerEmail(),
        text: params.internalNote.trim().slice(0, 1000),
        createdAtMs: Date.now(),
      });
    }
    rep.updatedAtMs = Date.now();

    this.appendAuditLog({
      actorPlayerId: params.ownerAccount.playerId,
      actorEmail: params.ownerAccount.email || this.getOwnerEmail(),
      action: 'REPORT_STATUS_UPDATE',
      targetType: 'report',
      targetId: rep.reportId,
      reason: `Updated report status to ${rep.status}`,
      details: { status: rep.status, priority: rep.priority },
    });

    this.saveToDisk();
    return { ok: true, report: rep, message: `Report ${rep.reportId} updated.` };
  }

  public publishOrUpdateAnnouncementByOwner(params: {
    ownerAccount: PlatformUserAccount;
    announcementId?: string;
    title: string;
    category: AnnouncementRecord['category'];
    summary: string;
    body: string;
    pinned?: boolean;
    published?: boolean;
  }): { ok: boolean; announcement?: AnnouncementRecord; message: string } {
    const title = String(params.title || '').trim().slice(0, 160);
    const summary = String(params.summary || '').trim().slice(0, 280);
    const body = String(params.body || '').trim().slice(0, 4000);
    if (!title || !body) {
      return { ok: false, message: 'Announcement title and body are required.' };
    }

    const now = Date.now();
    const id = params.announcementId || `ann_${crypto.randomBytes(6).toString('hex')}`;
    const existing = this.announcementsById.get(id);

    const record: AnnouncementRecord = {
      announcementId: id,
      title,
      category: params.category || 'update',
      summary: summary || body.slice(0, 180),
      body,
      pinned: Boolean(params.pinned),
      published: params.published !== false,
      authorName: 'OPERATION ZERO COMMAND',
      createdAtMs: existing ? existing.createdAtMs : now,
      updatedAtMs: now,
    };

    this.announcementsById.set(id, record);
    this.appendAuditLog({
      actorPlayerId: params.ownerAccount.playerId,
      actorEmail: params.ownerAccount.email || this.getOwnerEmail(),
      action: existing ? 'ANNOUNCEMENT_UPDATED' : 'ANNOUNCEMENT_PUBLISHED',
      targetType: 'announcement',
      targetId: id,
      reason: title,
      details: { category: record.category, pinned: record.pinned },
    });

    this.saveToDisk();
    return { ok: true, announcement: record, message: `Announcement "${title}" published.` };
  }

  public deleteAnnouncementByOwner(
    ownerAccount: PlatformUserAccount,
    announcementId: string
  ): boolean {
    const existing = this.announcementsById.get(announcementId);
    if (!existing) return false;
    this.announcementsById.delete(announcementId);
    this.appendAuditLog({
      actorPlayerId: ownerAccount.playerId,
      actorEmail: ownerAccount.email || this.getOwnerEmail(),
      action: 'ANNOUNCEMENT_DELETED',
      targetType: 'announcement',
      targetId: announcementId,
      reason: `Deleted announcement: ${existing.title}`,
    });
    this.saveToDisk();
    return true;
  }

  public updateConfigByOwner(
    ownerAccount: PlatformUserAccount,
    patch: Partial<GamePlatformConfig>,
    reason = 'Updated game platform configuration'
  ): GamePlatformConfig {
    this.config = {
      ...this.config,
      ...patch,
      updatedAtMs: Date.now(),
    };
    this.appendAuditLog({
      actorPlayerId: ownerAccount.playerId,
      actorEmail: ownerAccount.email || this.getOwnerEmail(),
      action: 'PLATFORM_CONFIG_UPDATED',
      targetType: 'config',
      targetId: 'global',
      reason,
      details: patch as Record<string, unknown>,
    });
    this.saveToDisk();
    return this.config;
  }

  public getConfig(): GamePlatformConfig {
    return this.config;
  }

  public listAuditLogs(): AdminAuditLogRecord[] {
    return [...this.auditLogs].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public listModerationActions(): ModerationActionRecord[] {
    return [...this.moderationActions].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public listErrorReports(): ErrorReportRecord[] {
    return Array.from(this.errorReportsById.values()).sort(
      (a, b) => b.lastSeenAtMs - a.lastSeenAtMs
    );
  }

  public resolveErrorReportByOwner(
    ownerAccount: PlatformUserAccount,
    errorId: string
  ): boolean {
    const err = this.errorReportsById.get(errorId);
    if (!err) return false;
    err.resolved = true;
    this.appendAuditLog({
      actorPlayerId: ownerAccount.playerId,
      actorEmail: ownerAccount.email || this.getOwnerEmail(),
      action: 'ERROR_REPORT_RESOLVED',
      targetType: 'error_report',
      targetId: errorId,
      reason: 'Marked error report resolved',
    });
    this.saveToDisk();
    return true;
  }

  public listWalletLedger(): WalletLedgerEntry[] {
    return [...this.walletLedger].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  /**
   * Unlocks all 92 weapons, 92 Ultra Legendary weapon skins, and 7 operator suits
   * for Level 4 Creator and Level 5 Owner accounts without replacing equipped items.
   */
  public unlockFullCatalogueForAccount(playerId: string): PlayerWalletRecord {
    const user = this.usersById.get(playerId);
    const isOwnerOrCreator =
      user?.role === 'owner' || user?.tier === 'owner' || user?.tier === 'creator';
    const unlimCoins =
      isOwnerOrCreator ||
      user?.entitlements?.unlimitedCoins ||
      Boolean(user?.unlimitedWallet);
    const unlimDiamonds =
      isOwnerOrCreator ||
      user?.entitlements?.unlimitedDiamonds ||
      Boolean(user?.unlimitedWallet);
    const wallet = this.economyManager.setPlayerEntitlements(playerId, {
      unlimitedCoins: unlimCoins,
      unlimitedDiamonds: unlimDiamonds,
      fullInventoryUnlock: true,
    });
    if (user) {
      user.entitlements = {
        unlimitedCoins: unlimCoins,
        unlimitedDiamonds: unlimDiamonds,
        fullInventoryUnlock: true,
      };
    }
    this.saveToDisk();
    return wallet;
  }

  /**
   * Verifies that the session belongs to either a Level 5 Owner or an active, non-expired Level 4 Creator.
   */
  public verifyCreatorOrOwnerSession(rawToken: unknown): {
    authorized: boolean;
    isOwner: boolean;
    tier?: AccountTier;
    account?: PlatformUserAccount;
    session?: PlatformSessionRecord;
    reason?: string;
    message?: string;
  } {
    const ownerCheck = this.verifyOwnerSession(rawToken);
    if (ownerCheck.authorized && ownerCheck.account) {
      return {
        authorized: true,
        isOwner: true,
        tier: 'owner',
        account: ownerCheck.account,
        session: ownerCheck.session,
      };
    }

    const auth = this.authenticateSession(rawToken);
    if (!auth.authenticated || !auth.account || !auth.session) {
      return {
        authorized: false,
        isOwner: false,
        reason: auth.reason || 'UNAUTHENTICATED',
        message: 'Authentication required to access Creator Studio.',
      };
    }

    const tier = this.getEffectiveTier(auth.account);
    if (tier !== 'creator' && tier !== 'owner') {
      return {
        authorized: false,
        isOwner: false,
        reason: 'FORBIDDEN_INSUFFICIENT_TIER',
        message: 'Creator Studio requires Level 4 Creator or Level 5 Owner clearance.',
      };
    }

    return {
      authorized: true,
      isOwner: tier === 'owner',
      tier,
      account: auth.account,
      session: auth.session,
    };
  }

  /**
   * Section 4, 5 & 8: Owner-Authoritative Five-Tier Access Assignment with Granular Entitlements & Duration.
   */
  public assignAccountTierByOwner(params: {
    ownerAccount: PlatformUserAccount;
    targetPlayerId: string;
    tier: AccountTier;
    durationPreset?: 'permanent' | '24h' | '7d' | '30d' | '90d' | 'custom';
    customExpiresAtMs?: number;
    customPermissions?: string[];
    unlimitedCoins?: boolean;
    unlimitedDiamonds?: boolean;
    fullInventoryUnlock?: boolean;
    grantUnlimitedCoins?: boolean;
    grantUnlimitedDiamonds?: boolean;
    grantFullInventory?: boolean;
    reason?: string;
  }): {
    ok: boolean;
    message: string;
    account?: PlatformUserAccount;
    wallet?: PlayerWalletRecord;
  } {
    const target = this.usersById.get(params.targetPlayerId);
    if (!target) {
      return { ok: false, message: 'Target player account not found.' };
    }

    if (
      target.normalizedEmail &&
      this.isOwnerEmail(target.normalizedEmail) &&
      params.tier !== 'owner'
    ) {
      return {
        ok: false,
        message: 'Cannot downgrade the primary Owner account (Sufiyan).',
      };
    }

    const now = Date.now();
    let expiresAtMs: number | undefined;
    const preset = params.durationPreset || 'permanent';
    if (preset === '24h') expiresAtMs = now + 24 * 3600_000;
    else if (preset === '7d') expiresAtMs = now + 7 * 24 * 3600_000;
    else if (preset === '30d') expiresAtMs = now + 30 * 24 * 3600_000;
    else if (preset === '90d') expiresAtMs = now + 90 * 24 * 3600_000;
    else if (preset === 'custom' && params.customExpiresAtMs && params.customExpiresAtMs > now) {
      expiresAtMs = params.customExpiresAtMs;
    }

    const isCreatorOrOwner = params.tier === 'creator' || params.tier === 'owner';
    const isUnlimitedTier = isCreatorOrOwner || params.tier === 'unlimited_wallet';

    const rawUnlimCoins = params.unlimitedCoins ?? params.grantUnlimitedCoins;
    const rawUnlimDiamonds = params.unlimitedDiamonds ?? params.grantUnlimitedDiamonds;
    const rawFullInv = params.fullInventoryUnlock ?? params.grantFullInventory;

    const unlimitedCoins =
      typeof rawUnlimCoins === 'boolean' ? rawUnlimCoins : isUnlimitedTier;
    const unlimitedDiamonds =
      typeof rawUnlimDiamonds === 'boolean' ? rawUnlimDiamonds : isUnlimitedTier;
    const fullInventoryUnlock =
      typeof rawFullInv === 'boolean'
        ? rawFullInv
        : isCreatorOrOwner;

    target.tier = params.tier;
    target.tierExpiresAtMs = expiresAtMs;
    target.unlimitedWallet = unlimitedCoins && unlimitedDiamonds;
    target.entitlements = {
      unlimitedCoins,
      unlimitedDiamonds,
      fullInventoryUnlock,
      unlimitedCoinsExpiresAtMs: unlimitedCoins ? expiresAtMs : undefined,
      unlimitedDiamondsExpiresAtMs: unlimitedDiamonds ? expiresAtMs : undefined,
      fullInventoryExpiresAtMs: fullInventoryUnlock ? expiresAtMs : undefined,
    };
    if (Array.isArray(params.customPermissions)) {
      target.customPermissions = params.customPermissions.slice(0, 50);
    }
    target.updatedAtMs = now;

    const wallet = this.economyManager.setPlayerEntitlements(target.playerId, target.entitlements);

    this.appendAuditLog({
      actorPlayerId: params.ownerAccount.playerId,
      actorEmail: params.ownerAccount.email || this.getOwnerEmail(),
      action: 'ASSIGN_ACCOUNT_TIER',
      targetType: 'user',
      targetId: target.playerId,
      reason: params.reason || `Assigned tier ${params.tier.toUpperCase()} (${preset})`,
      details: {
        targetUsername: target.username,
        tier: params.tier,
        durationPreset: preset,
        expiresAtMs,
        entitlements: target.entitlements,
        customPermissions: target.customPermissions,
      },
    });

    this.saveToDisk();
    return {
      ok: true,
      account: target,
      wallet,
      message: `Updated ${target.username} to Tier: ${params.tier.toUpperCase()} (${preset.toUpperCase()}).`,
    };
  }

  /**
   * Section 8 & 10: Create Promotional Redeem Campaign with Creator Quota Enforcement.
   */
  public createCampaignByCreatorOrOwner(params: {
    actorAccount: PlatformUserAccount;
    name: string;
    customCode?: string;
    rewardCoins?: number;
    rewardDiamonds?: number;
    rewardXp?: number;
    rewardCosmeticId?: string;
    maxClaims: number;
    expiresInHours?: number;
  }): {
    ok: boolean;
    message: string;
    plainCode?: string;
    campaign?: unknown;
  } {
    const tier = this.getEffectiveTier(params.actorAccount);
    if (tier !== 'owner' && tier !== 'creator') {
      return {
        ok: false,
        message: 'Only Level 4 Creators and the Level 5 Owner can create redeem campaigns.',
      };
    }

    const quotas = this.config.creatorQuotas || {
      maxCampaignsPerDay: 5,
      maxClaimsPerCode: 50,
      maxCoinsPerReward: 25000,
      maxDiamondsPerReward: 10000,
      maxXpPerReward: 10000,
      allowCosmeticRewards: true,
      allowPersonalizedGifts: true,
    };

    const now = Date.now();
    if (tier === 'creator') {
      const dayAgo = now - 24 * 3600_000;
      const recent = (
        this.creatorCampaignTimestamps.get(params.actorAccount.playerId) || []
      ).filter((ts) => ts >= dayAgo);
      if (recent.length >= quotas.maxCampaignsPerDay) {
        return {
          ok: false,
          message: `Creator daily campaign quota reached (${quotas.maxCampaignsPerDay}/day).`,
        };
      }
      if ((Number(params.maxClaims) || 1) > quotas.maxClaimsPerCode) {
        return {
          ok: false,
          message: `Creator max claims per code cannot exceed ${quotas.maxClaimsPerCode}.`,
        };
      }
      if ((Number(params.rewardCoins) || 0) > quotas.maxCoinsPerReward) {
        return {
          ok: false,
          message: `Creator N-Coin reward cannot exceed ${quotas.maxCoinsPerReward.toLocaleString()}.`,
        };
      }
      if ((Number(params.rewardDiamonds) || 0) > quotas.maxDiamondsPerReward) {
        return {
          ok: false,
          message: `Creator Diamond reward cannot exceed ${quotas.maxDiamondsPerReward.toLocaleString()}.`,
        };
      }
      if ((Number(params.rewardXp) || 0) > quotas.maxXpPerReward) {
        return {
          ok: false,
          message: `Creator XP reward cannot exceed ${quotas.maxXpPerReward.toLocaleString()}.`,
        };
      }
      if (params.rewardCosmeticId && !quotas.allowCosmeticRewards) {
        return {
          ok: false,
          message: 'Cosmetic item rewards are currently disabled for Creator campaigns.',
        };
      }
    }

    const created = this.economyManager.createPromotionalCampaign({
      name: params.name,
      customCode: params.customCode,
      rewardCoins: params.rewardCoins,
      rewardDiamonds: params.rewardDiamonds,
      rewardXp: params.rewardXp,
      rewardCosmeticId: params.rewardCosmeticId,
      maxClaims: params.maxClaims,
      expiresInHours: params.expiresInHours,
    });

    if (created.ok) {
      if (tier === 'creator') {
        const list = this.creatorCampaignTimestamps.get(params.actorAccount.playerId) || [];
        list.push(now);
        this.creatorCampaignTimestamps.set(params.actorAccount.playerId, list);
      }
      this.appendAuditLog({
        actorPlayerId: params.actorAccount.playerId,
        actorEmail: params.actorAccount.email || params.actorAccount.username,
        action: tier === 'owner' ? 'OWNER_CAMPAIGN_CREATED' : 'CREATOR_CAMPAIGN_CREATED',
        targetType: 'campaign',
        targetId: created.campaign?.id || 'camp',
        reason: `Created 6-digit campaign "${params.name}"`,
        details: {
          maxClaims: params.maxClaims,
          rewardCoins: params.rewardCoins,
          rewardDiamonds: params.rewardDiamonds,
          rewardXp: params.rewardXp,
          rewardCosmeticId: params.rewardCosmeticId,
        },
      });
    }

    return created;
  }

  /**
   * Section 9: Personalized Gifts ("SPECIAL GIFT UNLOCKED — A GIFT FROM SUFIYAN")
   * Supports N-Coins, Diamonds, XP, Cosmetics, AND granular entitlements (unlimitedCoins, unlimitedDiamonds, fullInventoryUnlock) with durations!
   */
  public createPersonalizedGift(params: {
    senderAccount?: PlatformUserAccount;
    actorAccount?: PlatformUserAccount;
    recipientIdentifier?: string; // playerId, username, or email
    recipientPlayerId?: string;
    title?: string;
    headline?: string;
    senderDisplayName?: string;
    occasionTheme?: PersonalizedGiftRecord['occasionTheme'];
    message: string;
    rewardCoins?: number;
    rewardDiamonds?: number;
    rewardXp?: number;
    rewardCosmeticId?: string;
    rewardCosmeticIds?: string[];
    grantUnlimitedCoins?: boolean;
    grantUnlimitedDiamonds?: boolean;
    grantFullInventory?: boolean;
    entitlementDurationPreset?: PersonalizedGiftRecord['entitlementDurationPreset'];
    entitlementDurationHours?: number;
    expiresInHours?: number;
    idempotencyKey?: string;
  }): {
    ok: boolean;
    message: string;
    gift?: PersonalizedGiftRecord;
    deduplicated?: boolean;
  } {
    const sender = params.senderAccount || params.actorAccount;
    if (!sender) {
      return { ok: false, message: 'Sender account required.' };
    }
    const tier = this.getEffectiveTier(sender);
    if (tier !== 'owner' && tier !== 'creator') {
      return {
        ok: false,
        message: 'Only the Owner or authorized Creators can send Personalized Gifts.',
      };
    }

    const quotas = this.config.creatorQuotas;
    if (tier === 'creator' && quotas && !quotas.allowPersonalizedGifts) {
      return {
        ok: false,
        message: 'Personalized gift dispatch is currently restricted to the Owner.',
      };
    }

    const idempKey = params.idempotencyKey ? String(params.idempotencyKey).trim().slice(0, 120) : '';
    if (idempKey) {
      for (const existing of this.personalizedGiftsById.values()) {
        if (existing.idempotencyKey && existing.idempotencyKey === idempKey) {
          return {
            ok: true,
            gift: existing,
            deduplicated: true,
            message: `Personalized gift already dispatched to ${existing.recipientUsername} (Idempotent replay).`,
          };
        }
      }
    }

    const rawTarget = String(params.recipientIdentifier || params.recipientPlayerId || '').trim();
    if (!rawTarget) {
      return { ok: false, message: 'Recipient player ID, username, or email is required.' };
    }

    const targetId =
      this.usersById.has(rawTarget)
        ? rawTarget
        : this.userIdByNormalizedUsername.get(rawTarget.toLowerCase()) ||
          this.userIdByNormalizedEmail.get(rawTarget.toLowerCase()) ||
          null;

    if (!targetId) {
      return { ok: false, message: `PLAYER NOT FOUND: Recipient "${rawTarget}" does not exist.` };
    }

    const recipient = this.usersById.get(targetId)!;
    const maxCoins = tier === 'owner' ? 10000000 : quotas?.maxCoinsPerReward ?? 25000;
    const maxDiamonds = tier === 'owner' ? 10000000 : quotas?.maxDiamondsPerReward ?? 10000;
    const maxXp = tier === 'owner' ? 500000 : quotas?.maxXpPerReward ?? 10000;

    const rewardCoins = Math.max(0, Math.min(maxCoins, Math.floor(Number(params.rewardCoins) || 0)));
    const rewardDiamonds = Math.max(
      0,
      Math.min(maxDiamonds, Math.floor(Number(params.rewardDiamonds) || 0))
    );
    const rewardXp = Math.max(0, Math.min(maxXp, Math.floor(Number(params.rewardXp) || 0)));
    const rewardCosmeticIds = Array.from(
      new Set(
        [
          ...(params.rewardCosmeticId ? [params.rewardCosmeticId] : []),
          ...(Array.isArray(params.rewardCosmeticIds) ? params.rewardCosmeticIds : []),
        ].filter((id) => COSMETIC_CATALOG.some((c) => c.id === id))
      )
    );
    const rewardCosmeticId = rewardCosmeticIds[0];

    const grantUnlimitedCoins = tier === 'owner' ? Boolean(params.grantUnlimitedCoins) : false;
    const grantUnlimitedDiamonds = tier === 'owner' ? Boolean(params.grantUnlimitedDiamonds) : false;
    const grantFullInventory = tier === 'owner' ? Boolean(params.grantFullInventory) : false;

    const claimCode = String(crypto.randomInt(100000, 999999));
    const now = Date.now();
    const senderDisplayName =
      params.senderDisplayName?.trim() ||
      (tier === 'owner'
        ? 'Sufiyan'
        : sender.displayName || sender.username);

    const headlineText = (
      params.headline ||
      params.title ||
      `A GIFT FROM ${senderDisplayName.toUpperCase()}`
    )
      .trim()
      .slice(0, 120);

    const expiresAtMs =
      typeof params.expiresInHours === 'number' &&
      Number.isFinite(params.expiresInHours) &&
      params.expiresInHours > 0
        ? now + Math.min(8760, params.expiresInHours) * 3600_000
        : undefined;

    const gift: PersonalizedGiftRecord = {
      giftId: `gift_${crypto.randomBytes(6).toString('hex')}`,
      recipientPlayerId: recipient.playerId,
      recipientUsername: recipient.username,
      senderPlayerId: sender.playerId,
      senderDisplayName,
      senderRole: tier === 'owner' ? 'owner' : 'creator',
      title: headlineText,
      headline: headlineText,
      message:
        String(params.message || 'Enjoy this personalized supply drop on the battlefield!')
          .trim()
          .slice(0, 600),
      occasionTheme: params.occasionTheme || 'special_drop',
      rewardCoins,
      rewardDiamonds,
      rewardXp,
      rewardCosmeticId,
      rewardCosmeticIds,
      grantUnlimitedCoins,
      grantUnlimitedDiamonds,
      grantFullInventory,
      entitlementDurationPreset: params.entitlementDurationPreset || 'permanent',
      entitlementDurationHours:
        typeof params.entitlementDurationHours === 'number'
          ? Math.max(1, Math.min(8760, Math.floor(params.entitlementDurationHours)))
          : undefined,
      claimCode,
      idempotencyKey: idempKey || undefined,
      status: 'PENDING',
      expiresAtMs,
      claimed: false,
      createdAtMs: now,
    };

    this.personalizedGiftsById.set(gift.giftId, gift);
    this.appendAuditLog({
      actorPlayerId: sender.playerId,
      actorEmail: sender.email || sender.username,
      action: 'PERSONALIZED_GIFT_CREATED',
      targetType: 'user',
      targetId: recipient.playerId,
      reason: gift.title,
      details: {
        giftId: gift.giftId,
        recipientUsername: recipient.username,
        rewardCoins,
        rewardDiamonds,
        rewardXp,
        rewardCosmeticId,
        rewardCosmeticIds,
        grantUnlimitedCoins,
        grantUnlimitedDiamonds,
        grantFullInventory,
        entitlementDurationPreset: gift.entitlementDurationPreset,
      },
    });

    this.saveToDisk();
    return {
      ok: true,
      gift,
      message: `Personalized gift dispatched to ${recipient.username} (Code: ${claimCode}).`,
    };
  }

  private normalizeGiftLifecycle(g: PersonalizedGiftRecord, now = Date.now()): PersonalizedGiftRecord {
    if (!g.headline) g.headline = g.title;
    if (g.claimed) {
      g.status = 'CLAIMED';
    } else if (g.expiresAtMs && now > g.expiresAtMs) {
      g.status = 'EXPIRED';
    } else if (!g.status) {
      g.status = g.openedAtMs ? 'OPENED' : g.deliveredAtMs ? 'DELIVERED' : 'PENDING';
    }
    return g;
  }

  public markPersonalizedGiftDelivered(giftId: string): PersonalizedGiftRecord | null {
    const g = this.personalizedGiftsById.get(giftId);
    if (!g) return null;
    this.normalizeGiftLifecycle(g);
    if (g.status === 'PENDING') {
      g.status = 'DELIVERED';
      g.deliveredAtMs = Date.now();
      this.saveToDisk();
    }
    return g;
  }

  public markPersonalizedGiftOpened(playerId: string, giftId: string): {
    ok: boolean;
    message: string;
    gift?: PersonalizedGiftRecord;
  } {
    const g = this.personalizedGiftsById.get(giftId);
    if (!g || g.recipientPlayerId !== playerId) {
      return { ok: false, message: 'Personalized gift not found for your account.' };
    }
    const now = Date.now();
    this.normalizeGiftLifecycle(g, now);
    if (g.status === 'EXPIRED') {
      return { ok: false, message: 'This personalized gift has expired.', gift: g };
    }
    if (!g.claimed && (g.status === 'PENDING' || g.status === 'DELIVERED')) {
      g.status = 'OPENED';
      g.openedAtMs = now;
      if (!g.deliveredAtMs) g.deliveredAtMs = now;
      this.saveToDisk();
    }
    return { ok: true, message: 'Gift opened.', gift: g };
  }

  public listPendingGiftsForPlayer(playerId: string): PersonalizedGiftRecord[] {
    const now = Date.now();
    const list: PersonalizedGiftRecord[] = [];
    for (const g of this.personalizedGiftsById.values()) {
      if (g.recipientPlayerId === playerId) {
        this.normalizeGiftLifecycle(g, now);
        if (!g.claimed && g.status !== 'EXPIRED') {
          list.push(g);
        }
      }
    }
    return list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public listAllGiftsForPlayer(playerId: string): PersonalizedGiftRecord[] {
    const now = Date.now();
    const list: PersonalizedGiftRecord[] = [];
    for (const g of this.personalizedGiftsById.values()) {
      if (g.recipientPlayerId === playerId) {
        this.normalizeGiftLifecycle(g, now);
        list.push(g);
      }
    }
    return list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public listAllGiftsForAdmin(): PersonalizedGiftRecord[] {
    const now = Date.now();
    return Array.from(this.personalizedGiftsById.values())
      .map((g) => this.normalizeGiftLifecycle(g, now))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public claimPersonalizedGift(params: {
    playerId: string;
    giftId?: string;
    claimCode?: string;
  }): {
    ok: boolean;
    message: string;
    gift?: PersonalizedGiftRecord;
    wallet?: PlayerWalletRecord;
  } {
    let targetGift: PersonalizedGiftRecord | null = null;
    if (params.giftId) {
      const g = this.personalizedGiftsById.get(params.giftId);
      if (g && g.recipientPlayerId === params.playerId) {
        targetGift = g;
      }
    }
    if (!targetGift && params.claimCode) {
      const codeClean = String(params.claimCode).trim();
      for (const g of this.personalizedGiftsById.values()) {
        if (g.recipientPlayerId === params.playerId && g.claimCode === codeClean && !g.claimed) {
          targetGift = g;
          break;
        }
      }
    }

    if (!targetGift) {
      return { ok: false, message: 'Personalized gift not found for your account.' };
    }

    const now = Date.now();
    this.normalizeGiftLifecycle(targetGift, now);
    if (targetGift.claimed || targetGift.status === 'CLAIMED') {
      return { ok: false, message: 'This personalized gift has already been claimed.' };
    }
    if (targetGift.status === 'EXPIRED' || (targetGift.expiresAtMs && now > targetGift.expiresAtMs)) {
      targetGift.status = 'EXPIRED';
      this.saveToDisk();
      return { ok: false, message: 'This personalized gift has expired and can no longer be claimed.' };
    }

    let wallet = this.economyManager.getOrCreateWallet(params.playerId);
    targetGift.claimed = true;
    targetGift.status = 'CLAIMED';
    if (!targetGift.deliveredAtMs) targetGift.deliveredAtMs = now;
    if (!targetGift.openedAtMs) targetGift.openedAtMs = now;
    targetGift.claimedAtMs = now;

    wallet.credits += Math.max(0, targetGift.rewardCoins);
    wallet.diamonds += Math.max(0, targetGift.rewardDiamonds);
    wallet.xp += Math.max(0, targetGift.rewardXp);
    wallet.level = ProgressionManager.computeLevelFromXp(wallet.xp, 2, wallet.level);

    const allGiftCosmetics = Array.from(
      new Set([
        ...(targetGift.rewardCosmeticId ? [targetGift.rewardCosmeticId] : []),
        ...(Array.isArray(targetGift.rewardCosmeticIds) ? targetGift.rewardCosmeticIds : []),
      ])
    );

    for (const cId of allGiftCosmetics) {
      if (!wallet.unlockedCosmetics.includes(cId)) {
        wallet.unlockedCosmetics.push(cId);
      }
      const item = COSMETIC_CATALOG.find((c) => c.id === cId);
      if (item) {
        wallet.equipped[item.category] = item.id;
        if (item.category === 'weapon_skin' && item.targetWeaponId) {
          wallet.weaponSkinsByWeapon[item.targetWeaponId] = item.id;
        }
      }
    }

    if (
      targetGift.grantUnlimitedCoins ||
      targetGift.grantUnlimitedDiamonds ||
      targetGift.grantFullInventory
    ) {
      const preset = targetGift.entitlementDurationPreset || 'permanent';
      let expiresAtMs: number | undefined;
      if (preset === '24h') expiresAtMs = now + 24 * 3600_000;
      else if (preset === '7d') expiresAtMs = now + 7 * 24 * 3600_000;
      else if (preset === '30d') expiresAtMs = now + 30 * 24 * 3600_000;
      else if (preset === '90d') expiresAtMs = now + 90 * 24 * 3600_000;
      else if (preset === 'custom') {
        const hrs = Math.max(1, targetGift.entitlementDurationHours || 24);
        expiresAtMs = now + hrs * 3600_000;
      }

      const curEnt = wallet.entitlements || {
        unlimitedCoins: false,
        unlimitedDiamonds: false,
        fullInventoryUnlock: false,
      };
      const nextEnt = {
        unlimitedCoins: targetGift.grantUnlimitedCoins ? true : curEnt.unlimitedCoins,
        unlimitedDiamonds: targetGift.grantUnlimitedDiamonds ? true : curEnt.unlimitedDiamonds,
        fullInventoryUnlock: targetGift.grantFullInventory ? true : curEnt.fullInventoryUnlock,
        unlimitedCoinsExpiresAtMs: targetGift.grantUnlimitedCoins
          ? expiresAtMs
          : curEnt.unlimitedCoinsExpiresAtMs,
        unlimitedDiamondsExpiresAtMs: targetGift.grantUnlimitedDiamonds
          ? expiresAtMs
          : curEnt.unlimitedDiamondsExpiresAtMs,
        fullInventoryExpiresAtMs: targetGift.grantFullInventory
          ? expiresAtMs
          : curEnt.fullInventoryExpiresAtMs,
      };
      wallet = this.economyManager.setPlayerEntitlements(params.playerId, nextEnt);
      const user = this.usersById.get(params.playerId);
      if (user) {
        user.entitlements = { ...nextEnt };
        if (nextEnt.unlimitedCoins && nextEnt.unlimitedDiamonds) {
          user.unlimitedWallet = true;
          if (user.tier === 'standard' || !user.tier) {
            user.tier = 'unlimited_wallet';
            user.tierExpiresAtMs = expiresAtMs;
          }
        }
      }
    }

    wallet.updatedAt = now;

    this.recordLedgerEntry({
      playerId: params.playerId,
      txType: 'grant',
      deltaCoins: targetGift.rewardCoins,
      deltaDiamonds: targetGift.rewardDiamonds,
      balanceCoinsAfter: wallet.credits,
      balanceDiamondsAfter: wallet.diamonds,
      referenceId: targetGift.giftId,
      reason: `Claimed Personalized Gift: ${targetGift.title}`,
      actorId: targetGift.senderPlayerId,
    });

    this.saveToDisk();
    return {
      ok: true,
      gift: targetGift,
      wallet,
      message: `SPECIAL GIFT UNLOCKED: ${targetGift.title}!`,
    };
  }

  /**
   * Section 12: Player "Request a Gift" & Owner Gift Request Inbox
   */
  public submitGiftRequest(params: {
    sessionToken: string;
    requestedCategory: GiftRequestRecord['requestedCategory'];
    requestedItemId?: string;
    requestedItemName: string;
    requestedCoins?: number;
    requestedDiamonds?: number;
    reason: string;
  }): {
    ok: boolean;
    message: string;
    request?: GiftRequestRecord;
  } {
    const auth = this.authenticateSession(params.sessionToken);
    if (!auth.authenticated || !auth.account) {
      return { ok: false, message: 'You must be signed in to request a gift.' };
    }

    const itemName = String(params.requestedItemName || '').trim().slice(0, 120);
    const reason = String(params.reason || '').trim().slice(0, 1000);
    if (itemName.length < 2 || reason.length < 5) {
      return {
        ok: false,
        message: 'Please specify the item/reward you are requesting and a brief message.',
      };
    }

    const now = Date.now();
    const reqRecord: GiftRequestRecord = {
      requestId: `greq_${crypto.randomBytes(6).toString('hex')}`,
      playerId: auth.account.playerId,
      username: auth.account.username,
      requestedCategory: params.requestedCategory || 'weapon_skin',
      requestedItemId: params.requestedItemId?.trim() || undefined,
      requestedItemName: itemName,
      requestedCoins: Math.max(0, Math.min(100000, Math.floor(Number(params.requestedCoins) || 0))),
      requestedDiamonds: Math.max(
        0,
        Math.min(100000, Math.floor(Number(params.requestedDiamonds) || 0))
      ),
      reason,
      status: 'Pending',
      createdAtMs: now,
      updatedAtMs: now,
    };

    this.giftRequestsById.set(reqRecord.requestId, reqRecord);
    this.saveToDisk();
    return {
      ok: true,
      request: reqRecord,
      message: `Gift request #${reqRecord.requestId} sent to Sufiyan's Owner Gift Inbox!`,
    };
  }

  public listGiftRequestsForPlayer(playerId: string): GiftRequestRecord[] {
    const list: GiftRequestRecord[] = [];
    for (const r of this.giftRequestsById.values()) {
      if (r.playerId === playerId) list.push(r);
    }
    return list.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public listAllGiftRequestsForOwner(): Array<
    GiftRequestRecord & {
      requesterUsername: string;
      requestedItemOrCurrency: string;
    }
  > {
    return Array.from(this.giftRequestsById.values())
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map((r) => ({
        ...r,
        requesterUsername: r.username,
        requestedItemOrCurrency: r.requestedItemName,
      }));
  }

  public resolveGiftRequestByOwner(params: {
    ownerAccount: PlatformUserAccount;
    requestId: string;
    status: GiftRequestStatus;
    ownerResponseNote?: string;
    grantCoins?: number;
    grantDiamonds?: number;
    grantXp?: number;
    grantCosmeticId?: string;
  }): {
    ok: boolean;
    message: string;
    request?: GiftRequestRecord;
    dispatchedGift?: PersonalizedGiftRecord;
  } {
    const reqRecord = this.giftRequestsById.get(params.requestId);
    if (!reqRecord) {
      return { ok: false, message: 'Gift request not found.' };
    }

    reqRecord.status = params.status;
    reqRecord.ownerResponseNote = params.ownerResponseNote
      ? String(params.ownerResponseNote).trim().slice(0, 500)
      : undefined;
    reqRecord.updatedAtMs = Date.now();

    let dispatchedGift: PersonalizedGiftRecord | undefined;
    if (params.status === 'Approved' || params.status === 'AlternativeGranted') {
      const giftRes = this.createPersonalizedGift({
        senderAccount: params.ownerAccount,
        recipientIdentifier: reqRecord.playerId,
        title:
          params.status === 'Approved'
            ? `GIFT REQUEST APPROVED — FROM SUFIYAN`
            : `SPECIAL ALTERNATIVE GIFT — FROM SUFIYAN`,
        message:
          reqRecord.ownerResponseNote ||
          `Your request for "${reqRecord.requestedItemName}" has been fulfilled by Sufiyan!`,
        rewardCoins: params.grantCoins ?? reqRecord.requestedCoins ?? 0,
        rewardDiamonds: params.grantDiamonds ?? reqRecord.requestedDiamonds ?? 0,
        rewardXp: params.grantXp ?? 500,
        rewardCosmeticId: params.grantCosmeticId ?? reqRecord.requestedItemId,
      });
      if (giftRes.ok && giftRes.gift) {
        dispatchedGift = giftRes.gift;
        reqRecord.grantedGiftId = giftRes.gift.giftId;
      }
    }

    this.appendAuditLog({
      actorPlayerId: params.ownerAccount.playerId,
      actorEmail: params.ownerAccount.email || this.getOwnerEmail(),
      action: `GIFT_REQUEST_${params.status.toUpperCase()}`,
      targetType: 'gift_request',
      targetId: reqRecord.requestId,
      reason: reqRecord.ownerResponseNote || `Resolved gift request as ${params.status}`,
      details: {
        playerId: reqRecord.playerId,
        username: reqRecord.username,
        status: params.status,
        grantedGiftId: reqRecord.grantedGiftId,
      },
    });

    this.saveToDisk();
    return {
      ok: true,
      request: reqRecord,
      dispatchedGift,
      message: `Gift request #${reqRecord.requestId} marked as ${params.status}.`,
    };
  }
}

