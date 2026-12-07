import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface PlayerIdentityRecord {
  playerId: string;
  displayUsername: string;
  normalizedUsername: string;
  sessionToken: string;
  createdAt: number;
  updatedAt: number;
  lastSeenAt: number;
}

export interface UsernameValidationResult {
  valid: boolean;
  available: boolean;
  displayUsername: string;
  normalizedUsername: string;
  code?: 'INVALID_LENGTH' | 'INVALID_CHARS' | 'RESERVED_NAME' | 'USERNAME_TAKEN';
  message?: string;
}

export interface IdentityOperationResult {
  ok: boolean;
  identity?: PlayerIdentityRecord;
  code?: string;
  message?: string;
}

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'system',
  'server',
  'moderator',
  'mod',
  'host',
  'root',
  'console',
  'null',
  'undefined',
  'bot',
  'vex_bot',
  'kronos_ai',
  'spectator',
  'team_alpha',
  'team_omega',
  'teamalpha',
  'teamomega',
  'operationzero',
  'operation_zero',
]);

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,16}$/;

export function validateUsernameFormat(raw: unknown): {
  valid: boolean;
  displayUsername: string;
  normalizedUsername: string;
  code?: 'INVALID_LENGTH' | 'INVALID_CHARS' | 'RESERVED_NAME';
  message?: string;
} {
  if (typeof raw !== 'string') {
    return {
      valid: false,
      displayUsername: '',
      normalizedUsername: '',
      code: 'INVALID_LENGTH',
      message: 'Username must be between 3 and 16 characters.',
    };
  }

  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 16) {
    return {
      valid: false,
      displayUsername: trimmed,
      normalizedUsername: trimmed.toLowerCase(),
      code: 'INVALID_LENGTH',
      message: 'Username must be 3 to 16 characters long.',
    };
  }

  if (!USERNAME_REGEX.test(trimmed)) {
    return {
      valid: false,
      displayUsername: trimmed,
      normalizedUsername: trimmed.toLowerCase(),
      code: 'INVALID_CHARS',
      message: 'Only letters, numbers, and underscores (_) are allowed (no spaces).',
    };
  }

  const normalized = trimmed.toLowerCase();
  if (RESERVED_USERNAMES.has(normalized) || normalized.startsWith('bot_')) {
    return {
      valid: false,
      displayUsername: trimmed,
      normalizedUsername: normalized,
      code: 'RESERVED_NAME',
      message: 'That callsign is reserved by Operation Zero system security.',
    };
  }

  return {
    valid: true,
    displayUsername: trimmed,
    normalizedUsername: normalized,
  };
}

export class IdentityStore {
  private readonly storageFilePath: string;
  private byPlayerId = new Map<string, PlayerIdentityRecord>();
  private byNormalizedUsername = new Map<string, PlayerIdentityRecord>();
  private bySessionToken = new Map<string, PlayerIdentityRecord>();

  constructor(customFilePath?: string) {
    const defaultDir = path.resolve(__dirname, '..', 'data');
    this.storageFilePath = customFilePath || path.join(defaultDir, 'identities.json');
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      const dir = path.dirname(this.storageFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (!fs.existsSync(this.storageFilePath)) {
        this.persistToDisk();
        return;
      }
      const raw = fs.readFileSync(this.storageFilePath, 'utf-8');
      const parsed = JSON.parse(raw) as { records?: PlayerIdentityRecord[] };
      const records = Array.isArray(parsed?.records) ? parsed.records : [];
      this.byPlayerId.clear();
      this.byNormalizedUsername.clear();
      this.bySessionToken.clear();

      for (const rec of records) {
        if (
          rec &&
          typeof rec.playerId === 'string' &&
          typeof rec.displayUsername === 'string' &&
          typeof rec.normalizedUsername === 'string' &&
          typeof rec.sessionToken === 'string'
        ) {
          this.byPlayerId.set(rec.playerId, rec);
          this.byNormalizedUsername.set(rec.normalizedUsername, rec);
          this.bySessionToken.set(rec.sessionToken, rec);
        }
      }
    } catch (err) {
      console.warn('[IdentityStore] Failed to load identity store from disk, starting fresh:', err);
    }
  }

  private persistToDisk(): void {
    try {
      const dir = path.dirname(this.storageFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload = JSON.stringify(
        {
          version: 1,
          updatedAt: Date.now(),
          records: Array.from(this.byPlayerId.values()),
        },
        null,
        2
      );
      const tempPath = `${this.storageFilePath}.tmp.${process.pid}`;
      fs.writeFileSync(tempPath, payload, 'utf-8');
      fs.renameSync(tempPath, this.storageFilePath);
    } catch (err) {
      console.error('[IdentityStore] Failed to persist identities to disk:', err);
    }
  }

  public checkAvailability(rawUsername: unknown, excludePlayerId?: string): UsernameValidationResult {
    const formatCheck = validateUsernameFormat(rawUsername);
    if (!formatCheck.valid) {
      return {
        valid: false,
        available: false,
        displayUsername: formatCheck.displayUsername,
        normalizedUsername: formatCheck.normalizedUsername,
        code: formatCheck.code,
        message: formatCheck.message,
      };
    }

    const existing = this.byNormalizedUsername.get(formatCheck.normalizedUsername);
    if (existing && existing.playerId !== excludePlayerId) {
      return {
        valid: true,
        available: false,
        displayUsername: formatCheck.displayUsername,
        normalizedUsername: formatCheck.normalizedUsername,
        code: 'USERNAME_TAKEN',
        message: 'That username is already taken. Choose another.',
      };
    }

    return {
      valid: true,
      available: true,
      displayUsername: formatCheck.displayUsername,
      normalizedUsername: formatCheck.normalizedUsername,
    };
  }

  public validateSession(sessionToken: unknown): PlayerIdentityRecord | null {
    if (typeof sessionToken !== 'string' || !sessionToken.trim()) return null;
    const record = this.bySessionToken.get(sessionToken.trim());
    if (!record) return null;
    record.lastSeenAt = Date.now();
    return { ...record };
  }

  public getByPlayerId(playerId: string): PlayerIdentityRecord | null {
    const record = this.byPlayerId.get(playerId);
    return record ? { ...record } : null;
  }

  public getByUsername(rawUsername: string): PlayerIdentityRecord | null {
    if (typeof rawUsername !== 'string' || !rawUsername.trim()) return null;
    const record = this.byNormalizedUsername.get(rawUsername.trim().toLowerCase());
    return record ? { ...record } : null;
  }

  public registerIdentity(rawUsername: unknown): IdentityOperationResult {
    return this.register(rawUsername);
  }

  public register(rawUsername: unknown): IdentityOperationResult {
    const check = this.checkAvailability(rawUsername);
    if (!check.valid || !check.available) {
      return {
        ok: false,
        code: check.code || 'USERNAME_TAKEN',
        message: check.message || 'That username is already taken. Choose another.',
      };
    }

    const now = Date.now();
    const playerId = `op_${crypto.randomBytes(8).toString('hex')}`;
    const sessionToken = `tok_${crypto.randomBytes(24).toString('hex')}`;

    const record: PlayerIdentityRecord = {
      playerId,
      displayUsername: check.displayUsername,
      normalizedUsername: check.normalizedUsername,
      sessionToken,
      createdAt: now,
      updatedAt: now,
      lastSeenAt: now,
    };

    this.byPlayerId.set(record.playerId, record);
    this.byNormalizedUsername.set(record.normalizedUsername, record);
    this.bySessionToken.set(record.sessionToken, record);
    this.persistToDisk();

    return {
      ok: true,
      identity: { ...record },
    };
  }

  public rename(sessionToken: unknown, newRawUsername: unknown): IdentityOperationResult {
    if (typeof sessionToken !== 'string' || !sessionToken.trim()) {
      return {
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Active operator session not found. Please register your username first.',
      };
    }

    const existing = this.bySessionToken.get(sessionToken.trim());
    if (!existing) {
      return {
        ok: false,
        code: 'INVALID_SESSION',
        message: 'Session expired or invalid. Please register a new callsign.',
      };
    }

    const check = this.checkAvailability(newRawUsername, existing.playerId);
    if (!check.valid || !check.available) {
      return {
        ok: false,
        code: check.code || 'USERNAME_TAKEN',
        message: check.message || 'That username is already taken. Choose another.',
      };
    }

    // Remove previous normalized key if changed
    if (existing.normalizedUsername !== check.normalizedUsername) {
      this.byNormalizedUsername.delete(existing.normalizedUsername);
    }

    existing.displayUsername = check.displayUsername;
    existing.normalizedUsername = check.normalizedUsername;
    existing.updatedAt = Date.now();
    existing.lastSeenAt = Date.now();

    this.byNormalizedUsername.set(existing.normalizedUsername, existing);
    this.persistToDisk();

    return {
      ok: true,
      identity: { ...existing },
    };
  }

  public registerOrUpdateUsername(
    rawUsername: unknown,
    existingSessionToken?: unknown
  ): {
    ok: boolean;
    record?: PlayerIdentityRecord;
    reason?: string;
    message?: string;
  } {
    if (typeof existingSessionToken === 'string' && existingSessionToken.trim()) {
      const ren = this.rename(existingSessionToken, rawUsername);
      if (ren.ok && ren.identity) {
        return { ok: true, record: ren.identity };
      }
      if (ren.code === 'USERNAME_TAKEN' || ren.code === 'INVALID_LENGTH' || ren.code === 'INVALID_CHARS' || ren.code === 'RESERVED_NAME') {
        return { ok: false, reason: ren.code, message: ren.message };
      }
    }
    const reg = this.register(rawUsername);
    if (!reg.ok || !reg.identity) {
      return { ok: false, reason: reg.code, message: reg.message };
    }
    return { ok: true, record: reg.identity };
  }

  public renameUsername(
    sessionToken: unknown,
    newRawUsername: unknown
  ): {
    ok: boolean;
    record?: PlayerIdentityRecord;
    reason?: string;
    message?: string;
  } {
    const ren = this.rename(sessionToken, newRawUsername);
    return {
      ok: ren.ok,
      record: ren.identity,
      reason: ren.code,
      message: ren.message,
    };
  }

  public validateSessionToken(sessionToken: unknown): PlayerIdentityRecord | null {
    return this.validateSession(sessionToken);
  }

  public getTotalRegisteredCount(): number {
    return this.byPlayerId.size;
  }

  public listAllIdentities(): Array<{
    playerId: string;
    displayUsername: string;
    normalizedUsername: string;
    lastSeenAt: number;
  }> {
    return Array.from(this.byPlayerId.values()).map((r) => ({
      playerId: r.playerId,
      displayUsername: r.displayUsername,
      normalizedUsername: r.normalizedUsername,
      lastSeenAt: r.lastSeenAt,
    }));
  }
}


