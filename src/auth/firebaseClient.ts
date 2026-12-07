import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export enum FirestoreOperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirebaseAuthActionResult {
  ok: boolean;
  user?: User;
  idToken?: string;
  email?: string | null;
  emailVerified?: boolean;
  providerId?: 'firebase_email' | 'firebase_google';
  verificationEmailSent?: boolean;
  providerDisabled?: boolean;
  errorCode?: string;
  message?: string;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    firebaseConfig &&
      typeof firebaseConfig.apiKey === 'string' &&
      firebaseConfig.apiKey.length > 10 &&
      typeof firebaseConfig.projectId === 'string' &&
      firebaseConfig.projectId.length > 2
  );
}

export function getFirebaseClientApp(): FirebaseApp {
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return cachedApp;
}

export function getFirebaseClientAuth(): Auth {
  if (cachedAuth) return cachedAuth;
  cachedAuth = getAuth(getFirebaseClientApp());
  return cachedAuth;
}

export function getFirebaseClientDb(): Firestore {
  if (cachedDb) return cachedDb;
  cachedDb = getFirestore(
    getFirebaseClientApp(),
    firebaseConfig.firestoreDatabaseId || '(default)'
  );
  return cachedDb;
}

export function handleFirestoreError(
  error: unknown,
  operationType: FirestoreOperationType,
  path: string | null
): never {
  const auth = cachedAuth;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
    },
    operationType,
    path,
  };
  console.error('[Firebase] Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirebaseFirestoreConnection(): Promise<boolean> {
  try {
    if (!isFirebaseClientConfigured()) return false;
    const db = getFirebaseClientDb();
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (err) {
    if (err instanceof Error && err.message.includes('the client is offline')) {
      console.warn('[Firebase] Firestore offline — check Firebase configuration.');
      return false;
    }
    // Permission denied or missing doc still confirms live network reachability
    return true;
  }
}

export function mapFirebaseAuthError(err: unknown): {
  code: string;
  message: string;
  providerDisabled?: boolean;
} {
  const code = String((err as { code?: string })?.code || 'auth/unknown');
  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        code,
        providerDisabled: true,
        message:
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password).',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: 'An account with this email already exists. Try signing in instead.',
      };
    case 'auth/invalid-email':
      return { code, message: 'Please enter a valid email address.' };
    case 'auth/weak-password':
      return {
        code,
        message: 'Password is too weak. Use at least 8 characters with letters and numbers.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: 'Invalid email or password. Double-check your credentials or reset your password.',
      };
    case 'auth/user-disabled':
      return {
        code,
        message: 'This account has been disabled. Contact Operation Zero support.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'Too many authentication attempts. Wait a moment and try again.',
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Google sign-in popup was closed before completing authentication.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: 'Sign-in popup was blocked by your browser. Allow popups for this site and retry.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Network error contacting Firebase Auth. Check your connection and try again.',
      };
    default:
      return {
        code,
        message:
          err instanceof Error && err.message
            ? err.message
            : 'Authentication could not be completed. Please try again.',
      };
  }
}

export async function firebaseSignUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<FirebaseAuthActionResult> {
  if (!isFirebaseClientConfigured()) {
    return {
      ok: false,
      providerDisabled: true,
      errorCode: 'auth/not-configured',
      message: 'Firebase Auth is not configured in this environment.',
    };
  }
  try {
    const auth = getFirebaseClientAuth();
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName && displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
    }
    let verificationEmailSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationEmailSent = true;
    } catch {
      verificationEmailSent = false;
    }
    const idToken = await cred.user.getIdToken(true);
    return {
      ok: true,
      user: cred.user,
      idToken,
      email: cred.user.email,
      emailVerified: Boolean(cred.user.emailVerified),
      providerId: 'firebase_email',
      verificationEmailSent,
    };
  } catch (err) {
    const mapped = mapFirebaseAuthError(err);
    return {
      ok: false,
      errorCode: mapped.code,
      providerDisabled: mapped.providerDisabled,
      message: mapped.message,
    };
  }
}

export async function firebaseSignInWithEmail(
  email: string,
  password: string
): Promise<FirebaseAuthActionResult> {
  if (!isFirebaseClientConfigured()) {
    return {
      ok: false,
      providerDisabled: true,
      errorCode: 'auth/not-configured',
      message: 'Firebase Auth is not configured in this environment.',
    };
  }
  try {
    const auth = getFirebaseClientAuth();
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await cred.user.reload().catch(() => {});
    const idToken = await cred.user.getIdToken(true);
    return {
      ok: true,
      user: cred.user,
      idToken,
      email: cred.user.email,
      emailVerified: Boolean(cred.user.emailVerified),
      providerId: 'firebase_email',
    };
  } catch (err) {
    const mapped = mapFirebaseAuthError(err);
    return {
      ok: false,
      errorCode: mapped.code,
      providerDisabled: mapped.providerDisabled,
      message: mapped.message,
    };
  }
}

export async function firebaseSignInWithGoogle(): Promise<FirebaseAuthActionResult> {
  if (!isFirebaseClientConfigured()) {
    return {
      ok: false,
      providerDisabled: true,
      errorCode: 'auth/not-configured',
      message: 'Firebase Auth is not configured in this environment.',
    };
  }
  try {
    const auth = getFirebaseClientAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const idToken = await cred.user.getIdToken(true);
    return {
      ok: true,
      user: cred.user,
      idToken,
      email: cred.user.email,
      emailVerified: Boolean(cred.user.emailVerified),
      providerId: 'firebase_google',
    };
  } catch (err) {
    const mapped = mapFirebaseAuthError(err);
    return {
      ok: false,
      errorCode: mapped.code,
      providerDisabled: mapped.providerDisabled,
      message: mapped.message,
    };
  }
}

export async function firebaseRefreshVerificationStatus(): Promise<FirebaseAuthActionResult> {
  try {
    const auth = getFirebaseClientAuth();
    const user = auth.currentUser;
    if (!user) {
      return {
        ok: false,
        errorCode: 'auth/no-current-user',
        message: 'No active Firebase session found. Sign in again to refresh verification status.',
      };
    }
    await user.reload();
    const idToken = await user.getIdToken(true);
    return {
      ok: true,
      user,
      idToken,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
      providerId:
        user.providerData.some((p) => p.providerId === 'google.com')
          ? 'firebase_google'
          : 'firebase_email',
    };
  } catch (err) {
    const mapped = mapFirebaseAuthError(err);
    return {
      ok: false,
      errorCode: mapped.code,
      message: mapped.message,
    };
  }
}

export async function firebaseResendVerificationEmail(): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const auth = getFirebaseClientAuth();
    const user = auth.currentUser;
    if (!user) {
      return {
        ok: false,
        message: 'Sign in first so Firebase can resend your verification link.',
      };
    }
    await sendEmailVerification(user);
    return {
      ok: true,
      message: `Verification email sent to ${user.email}. Check your inbox and spam folder, then click "Refresh Verification Status".`,
    };
  } catch (err) {
    const mapped = mapFirebaseAuthError(err);
    return { ok: false, message: mapped.message };
  }
}

export async function firebaseSendPasswordReset(email: string): Promise<{
  ok: boolean;
  providerDisabled?: boolean;
  message: string;
}> {
  if (!isFirebaseClientConfigured()) {
    return {
      ok: false,
      providerDisabled: true,
      message: 'Firebase Auth is not configured in this environment.',
    };
  }
  try {
    const auth = getFirebaseClientAuth();
    await sendPasswordResetEmail(auth, email.trim());
    return {
      ok: true,
      message:
        'If an account exists for that email, a Firebase password reset link has been sent. Check your inbox and spam folder.',
    };
  } catch (err) {
    const mapped = mapFirebaseAuthError(err);
    return {
      ok: false,
      providerDisabled: mapped.providerDisabled,
      message: mapped.message,
    };
  }
}

export async function firebaseSignOut(): Promise<void> {
  try {
    if (!isFirebaseClientConfigured()) return;
    const auth = getFirebaseClientAuth();
    await signOut(auth);
  } catch {
    // Non-fatal
  }
}
