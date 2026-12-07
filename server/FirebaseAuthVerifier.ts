import fs from 'node:fs';
import path from 'node:path';
import { getApps, getApp, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface VerifiedFirebaseIdentity {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  provider: 'firebase_google' | 'firebase_email';
}

export type FirebaseTokenVerifierFn = (
  idToken: string
) => Promise<{ ok: true; identity: VerifiedFirebaseIdentity } | { ok: false; code: string; message: string }>;

let adminApp: App | null = null;
let cachedProjectId: string | null = null;
let customVerifierForTests: FirebaseTokenVerifierFn | null = null;

function resolveFirebaseProjectId(): string | null {
  if (cachedProjectId) return cachedProjectId;
  const fromEnv = String(process.env.FIREBASE_PROJECT_ID || '').trim();
  if (fromEnv) {
    cachedProjectId = fromEnv;
    return cachedProjectId;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
        projectId?: string;
      };
      if (parsed?.projectId && typeof parsed.projectId === 'string') {
        cachedProjectId = parsed.projectId.trim();
        return cachedProjectId;
      }
    }
  } catch {
    // Ignore parse error; verifier will report unavailable cleanly
  }
  return null;
}

function getOrInitAdminApp(): App | null {
  if (adminApp) return adminApp;
  const projectId = resolveFirebaseProjectId();
  if (!projectId) return null;
  // IMPORTANT: Initialize with ONLY `{ projectId }` so `verifyIdToken(token)` works on
  // every Firebase project (including Starter Tier without IAM roles or service account keys).
  adminApp = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  return adminApp;
}

export function isFirebaseAdminVerifierReady(): boolean {
  return Boolean(customVerifierForTests || resolveFirebaseProjectId());
}

/**
 * Test-only hook allowing deterministic unit testing of server Firebase token exchange
 * without contacting Google's live JWKS endpoints.
 */
export function setCustomFirebaseTokenVerifierForTests(
  fn: FirebaseTokenVerifierFn | null
): void {
  customVerifierForTests = fn;
}

/**
 * Verifies a Firebase client ID token cryptographically via firebase-admin `verifyIdToken`.
 * Never trusts client-supplied UID or emailVerified flags.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<
  | { ok: true; identity: VerifiedFirebaseIdentity }
  | { ok: false; code: string; message: string }
> {
  const trimmed = String(idToken || '').trim();
  if (!trimmed || trimmed.length < 32) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      message: 'Missing or malformed Firebase ID token.',
    };
  }

  if (customVerifierForTests) {
    return customVerifierForTests(trimmed);
  }

  const app = getOrInitAdminApp();
  if (!app) {
    return {
      ok: false,
      code: 'FIREBASE_NOT_CONFIGURED',
      message: 'Firebase project ID is not configured on the server.',
    };
  }

  try {
    // Cryptographically verifies signature, exp, iat, aud, iss against Google public keys
    // without requiring IAM roles (no checkRevoked=true flag; account bans enforced in PlatformStore).
    const decoded = await getAuth(app).verifyIdToken(trimmed);
    const signInProvider = String(decoded.firebase?.sign_in_provider || '');
    const provider: 'firebase_google' | 'firebase_email' =
      signInProvider === 'google.com' ? 'firebase_google' : 'firebase_email';

    return {
      ok: true,
      identity: {
        uid: decoded.uid,
        email: typeof decoded.email === 'string' ? decoded.email : null,
        emailVerified: Boolean(decoded.email_verified),
        displayName:
          typeof decoded.name === 'string' && decoded.name.trim()
            ? decoded.name.trim()
            : null,
        provider,
      },
    };
  } catch (err) {
    const code = String((err as { code?: string })?.code || 'auth/invalid-id-token');
    return {
      ok: false,
      code,
      message:
        code === 'auth/id-token-expired'
          ? 'Firebase session expired. Please sign in again.'
          : 'Firebase ID token could not be verified.',
    };
  }
}
