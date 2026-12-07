import React, { useEffect, useState } from 'react';
import { ServerWalletState } from '../../shared/protocol';
import {
  firebaseRefreshVerificationStatus,
  firebaseResendVerificationEmail,
  firebaseSendPasswordReset,
  firebaseSignInWithEmail,
  firebaseSignInWithGoogle,
  firebaseSignUpWithEmail,
  isFirebaseClientConfigured,
} from '../auth/firebaseClient';
import { AudioManager } from '../core/AudioManager';
import { apiUrl } from '../networking/apiConfig';
import { OperationZeroEmblem } from './Icons';

export type AccountGateView =
  | 'opening'
  | 'entry_choice'
  | 'login'
  | 'signup'
  | 'verify_email'
  | 'guest'
  | 'upgrade_guest'
  | 'forgot_password'
  | 'developer_login';

export interface AuthenticatedAccountInfo {
  playerId: string;
  username: string;
  email: string | null;
  emailVerified: boolean;
  accountType: 'registered' | 'guest' | 'owner';
  role: 'player' | 'owner';
  isOwner: boolean;
  sessionToken: string;
  wallet?: ServerWalletState;
}

interface AccountGateModalProps {
  isOpen: boolean;
  initialView?: AccountGateView;
  currentSessionToken?: string;
  currentAccountType?: 'registered' | 'guest' | 'owner';
  currentUsername?: string;
  currentEmail?: string | null;
  reducedMotion?: boolean;
  connected?: boolean;
  canDismiss?: boolean;
  onClose?: () => void;
  onAuthenticated: (info: AuthenticatedAccountInfo, openDeveloperConsole?: boolean) => void;
}

const RANDOM_CALLSIGN_PREFIXES = [
  'ZeroVanguard',
  'CyberGhost',
  'NeonRonin',
  'KuroShogun',
  'AegisPhantom',
  'ShibuyaStriker',
  'AkibaSniper',
  'ShadowOperative',
];

export const AccountGateModal: React.FC<AccountGateModalProps> = ({
  isOpen,
  initialView = 'entry_choice',
  currentSessionToken,
  currentUsername = '',
  currentEmail = null,
  reducedMotion = false,
  connected = true,
  canDismiss = false,
  onClose,
  onAuthenticated,
}) => {
  const [view, setView] = useState<AccountGateView>(initialView);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Signup / Upgrade fields
  const [signupEmail, setSignupEmail] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [usernameCheck, setUsernameCheck] = useState<{
    checking: boolean;
    available: boolean | null;
    message?: string;
  }>({ checking: false, available: null });

  // Email verification fields
  const [verifyCodeInput, setVerifyCodeInput] = useState('');
  const [sandboxVerificationCode, setSandboxVerificationCode] = useState<string | null>(null);
  const [pendingAuthInfo, setPendingAuthInfo] = useState<AuthenticatedAccountInfo | null>(null);
  const [openDevAfterVerify, setOpenDevAfterVerify] = useState(false);
  const [firebasePendingVerification, setFirebasePendingVerification] = useState(false);
  const firebaseEnabled = isFirebaseClientConfigured();

  // Guest fields
  const [guestCallsign, setGuestCallsign] = useState(() => {
    const prefix =
      RANDOM_CALLSIGN_PREFIXES[Math.floor(Math.random() * RANDOM_CALLSIGN_PREFIXES.length)];
    const num = Math.floor(100 + Math.random() * 900);
    return `${prefix.slice(0, 12)}_${num}`;
  });

  // Password reset fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [sandboxResetCode, setSandboxResetCode] = useState<string | null>(null);

  // First-time Owner password setup (fresh local DB without OWNER_DEFAULT_PASSWORD)
  const [ownerSetupRequired, setOwnerSetupRequired] = useState(false);
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');

  useEffect(() => {
    if (isOpen) {
      setView(initialView);
      setErrorMsg(null);
      setInfoMsg(null);
      setSetupConfirmPassword('');
      if (initialView === 'upgrade_guest' && currentUsername) {
        setSignupUsername(currentUsername);
      }
      if (currentEmail) {
        setSignupEmail(currentEmail);
      }
    }
  }, [isOpen, initialView, currentUsername, currentEmail]);

  useEffect(() => {
    if (!isOpen || view !== 'developer_login') {
      setOwnerSetupRequired(false);
      return;
    }
    let cancelled = false;
    fetch(apiUrl('/api/auth/owner-setup-status'))
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) {
          setOwnerSetupRequired(Boolean(d?.needsPasswordSetup));
        }
      })
      .catch(() => {
        if (!cancelled) setOwnerSetupRequired(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, view]);

  // Debounced username availability check on signup / upgrade_guest
  useEffect(() => {
    if (view !== 'signup' && view !== 'upgrade_guest') return;
    const trimmed = signupUsername.trim();
    if (trimmed.length < 3) {
      setUsernameCheck({
        checking: false,
        available: null,
        message: trimmed.length > 0 ? 'Minimum 3 characters' : undefined,
      });
      return;
    }
    if (!/^[A-Za-z0-9_]{3,16}$/.test(trimmed)) {
      setUsernameCheck({
        checking: false,
        available: false,
        message: 'Use 3–16 letters, numbers, or underscores (_)',
      });
      return;
    }

    setUsernameCheck((prev) => ({ ...prev, checking: true }));
    const timer = window.setTimeout(() => {
      fetch(apiUrl('/api/identity/check'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: trimmed,
          sessionToken: view === 'upgrade_guest' ? currentSessionToken : undefined,
        }),
      })
        .then((r) => r.json())
        .then((d) => {
          setUsernameCheck({
            checking: false,
            available: Boolean(d.available),
            message: d.message,
          });
        })
        .catch(() => {
          setUsernameCheck({ checking: false, available: true });
        });
    }, 220);

    return () => window.clearTimeout(timer);
  }, [signupUsername, view, currentSessionToken]);

  if (!isOpen) return null;

  const computePasswordStrength = (pwd: string): { label: string; pct: number; color: string } => {
    if (!pwd) return { label: 'Enter 8+ chars with letters & numbers', pct: 0, color: 'bg-slate-700' };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (pwd.length >= 12) score++;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    if (score <= 1) return { label: 'WEAK', pct: 25, color: 'bg-rose-500' };
    if (score === 2) return { label: 'MODERATE', pct: 50, color: 'bg-amber-400' };
    if (score === 3) return { label: 'STRONG', pct: 75, color: 'bg-cyan-400' };
    return { label: 'ULTRA SECURE', pct: 100, color: 'bg-emerald-400' };
  };

  const randomizeGuestCallsign = () => {
    AudioManager.playUiClick();
    const prefix =
      RANDOM_CALLSIGN_PREFIXES[Math.floor(Math.random() * RANDOM_CALLSIGN_PREFIXES.length)];
    const num = Math.floor(100 + Math.random() * 900);
    setGuestCallsign(`${prefix.slice(0, 12)}_${num}`);
  };

  const handleLoginSubmit = async (e: React.FormEvent, forDeveloperConsole = false) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      // 1) When Firebase Email/Password is active, attempt real Firebase sign-in first for email logins
      if (firebaseEnabled && !forDeveloperConsole && loginIdentifier.trim().includes('@')) {
        const fbSign = await firebaseSignInWithEmail(loginIdentifier.trim(), loginPassword);
        if (fbSign.ok && fbSign.idToken) {
          const exchanged = await exchangeFirebaseTokenWithServer({
            idToken: fbSign.idToken,
            preferredUsername: fbSign.user?.displayName || undefined,
          });
          if (exchanged.ok) {
            if (!exchanged.authInfo.emailVerified) {
              setPendingAuthInfo(exchanged.authInfo);
              setFirebasePendingVerification(true);
              setOpenDevAfterVerify(false);
              setView('verify_email');
              setInfoMsg(
                'Your Firebase email is not yet verified. Open the link in your inbox or resend below, then click "Refresh Verification Status".'
              );
              setSubmitting(false);
              return;
            }
            setFirebasePendingVerification(false);
            AudioManager.playUiConfirm();
            onAuthenticated(exchanged.authInfo, false);
            setSubmitting(false);
            return;
          }
          setErrorMsg(exchanged.message);
          setSubmitting(false);
          return;
        }
        // Fall through to Node.js backend login so pre-existing local accounts and Owner accounts
        // continue signing in seamlessly even if Email/Password isn't enabled in Firebase yet.
      }

      const resp = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: loginIdentifier.trim(),
          password: loginPassword,
          rememberMe,
          deviceLabel: navigator.platform || 'Web Tactical Client',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.account) {
        if (data.reason === 'OWNER_PASSWORD_SETUP_REQUIRED') {
          setView('developer_login');
          setOwnerSetupRequired(true);
        }
        setErrorMsg(data.message || 'Login failed. Check your credentials and try again.');
        setSubmitting(false);
        return;
      }

      const authInfo: AuthenticatedAccountInfo = {
        playerId: data.account.playerId,
        username: data.account.username,
        email: data.account.email,
        emailVerified: Boolean(data.account.emailVerified),
        accountType: data.account.accountType,
        role: data.account.role,
        isOwner: Boolean(data.isOwner),
        sessionToken: data.sessionToken,
        wallet: data.wallet,
      };

      if (!authInfo.emailVerified && authInfo.email) {
        setPendingAuthInfo(authInfo);
        setOpenDevAfterVerify(forDeveloperConsole);
        if (data.verificationCodeHint) {
          setSandboxVerificationCode(data.verificationCodeHint);
          setVerifyCodeInput(data.verificationCodeHint);
        }
        setView('verify_email');
        setInfoMsg('Please verify your email address with the 6-digit security code below.');
        setSubmitting(false);
        return;
      }

      if (forDeveloperConsole && !authInfo.isOwner) {
        setErrorMsg(
          'Authenticated account does not have Owner clearance for the Developer Command Center.'
        );
        onAuthenticated(authInfo, false);
        setSubmitting(false);
        return;
      }

      AudioManager.playUiConfirm();
      onAuthenticated(authInfo, forDeveloperConsole && authInfo.isOwner);
    } catch {
      setErrorMsg('Network error while contacting authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  const exchangeFirebaseTokenWithServer = async (params: {
    idToken: string;
    preferredUsername?: string;
    isGuestUpgrade?: boolean;
  }) => {
    const endpoint = apiUrl(
      params.isGuestUpgrade && currentSessionToken
        ? '/api/auth/firebase/link'
        : '/api/auth/firebase/exchange'
    );
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(params.isGuestUpgrade && currentSessionToken
          ? { Authorization: `Bearer ${currentSessionToken}` }
          : {}),
      },
      body: JSON.stringify({
        idToken: params.idToken,
        preferredUsername: params.preferredUsername,
        guestSessionToken: params.isGuestUpgrade ? currentSessionToken : undefined,
        deviceLabel: navigator.platform || 'Firebase Tactical Client',
      }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok || !data.account) {
      return {
        ok: false as const,
        message: data?.message || 'Could not complete server account verification.',
      };
    }
    const authInfo: AuthenticatedAccountInfo = {
      playerId: data.account.playerId,
      username: data.account.username,
      email: data.account.email,
      emailVerified: Boolean(data.account.emailVerified),
      accountType: data.account.accountType,
      role: data.account.role,
      isOwner: Boolean(data.isOwner),
      sessionToken: data.sessionToken,
      wallet: data.wallet,
    };
    return { ok: true as const, authInfo, data };
  };

  const handleGoogleSignIn = async (isGuestUpgrade = false) => {
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const fb = await firebaseSignInWithGoogle();
      if (!fb.ok || !fb.idToken) {
        setErrorMsg(fb.message || 'Google sign-in could not be completed.');
        return;
      }
      const exchanged = await exchangeFirebaseTokenWithServer({
        idToken: fb.idToken,
        preferredUsername: signupUsername.trim() || fb.user?.displayName || undefined,
        isGuestUpgrade,
      });
      if (!exchanged.ok) {
        setErrorMsg(exchanged.message);
        return;
      }
      setFirebasePendingVerification(false);
      AudioManager.playUiConfirm();
      onAuthenticated(exchanged.authInfo, false);
    } catch {
      setErrorMsg('Network error during Google authentication.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFirebaseRefreshVerification = async () => {
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const refreshed = await firebaseRefreshVerificationStatus();
      if (!refreshed.ok || !refreshed.idToken) {
        setErrorMsg(refreshed.message || 'Unable to refresh Firebase verification status.');
        return;
      }
      if (!refreshed.emailVerified) {
        setInfoMsg(
          'Email is not verified yet. Open the verification link sent to your inbox, then click Refresh Verification Status again.'
        );
        return;
      }
      const exchanged = await exchangeFirebaseTokenWithServer({
        idToken: refreshed.idToken,
        preferredUsername: pendingAuthInfo?.username || signupUsername.trim() || undefined,
      });
      if (!exchanged.ok) {
        setErrorMsg(exchanged.message);
        return;
      }
      setFirebasePendingVerification(false);
      AudioManager.playUiConfirm();
      onAuthenticated(exchanged.authInfo, openDevAfterVerify && exchanged.authInfo.isOwner);
    } catch {
      setErrorMsg('Network error checking verification status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFirebaseResendVerification = async () => {
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await firebaseResendVerificationEmail();
      if (res.ok) setInfoMsg(res.message);
      else setErrorMsg(res.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOwnerFirstSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    if (loginPassword !== setupConfirmPassword) {
      setErrorMsg('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch(apiUrl('/api/auth/owner-first-setup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginIdentifier.trim(),
          newPassword: loginPassword,
          rememberMe,
          deviceLabel: navigator.platform || 'Owner Tactical Console',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.account) {
        if (data.reason === 'SETUP_ALREADY_COMPLETED') {
          setOwnerSetupRequired(false);
        }
        setErrorMsg(data.message || 'Could not complete first-time Owner password setup.');
        setSubmitting(false);
        return;
      }

      const authInfo: AuthenticatedAccountInfo = {
        playerId: data.account.playerId,
        username: data.account.username,
        email: data.account.email,
        emailVerified: true,
        accountType: data.account.accountType,
        role: data.account.role,
        isOwner: true,
        sessionToken: data.sessionToken,
        wallet: data.wallet,
      };
      setOwnerSetupRequired(false);
      AudioManager.playUiConfirm();
      onAuthenticated(authInfo, true);
    } catch {
      setErrorMsg('Network error while configuring Owner password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    if (signupPassword !== signupConfirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);

    const isUpgrade = view === 'upgrade_guest';
    const endpoint = apiUrl(isUpgrade ? '/api/auth/upgrade-guest' : '/api/auth/signup');

    try {
      // 1) Try real Firebase Email/Password signup + real sendEmailVerification first when configured
      if (firebaseEnabled) {
        const fbRes = await firebaseSignUpWithEmail(
          signupEmail.trim(),
          signupPassword,
          signupUsername.trim()
        );
        if (fbRes.ok && fbRes.idToken) {
          const exchanged = await exchangeFirebaseTokenWithServer({
            idToken: fbRes.idToken,
            preferredUsername: signupUsername.trim(),
            isGuestUpgrade: isUpgrade,
          });
          if (exchanged.ok) {
            setPendingAuthInfo(exchanged.authInfo);
            setFirebasePendingVerification(!exchanged.authInfo.emailVerified);
            AudioManager.playUiConfirm();
            if (exchanged.authInfo.emailVerified) {
              onAuthenticated(exchanged.authInfo, false);
            } else {
              setView('verify_email');
              setInfoMsg(
                fbRes.verificationEmailSent
                  ? `Verification email sent to ${signupEmail.trim()} via Firebase. Click the link in your inbox, then click "Refresh Verification Status".`
                  : 'Account created in Firebase. Click "Resend Verification Email" and verify your inbox.'
              );
            }
            return;
          }
          setErrorMsg(exchanged.message);
          return;
        }
        // If Firebase returned a concrete user error (like email already in use / weak password), show it.
        // Only fall through to local backend signup when Firebase Email/Password provider isn't enabled yet in Console.
        if (!fbRes.providerDisabled) {
          // Allow seamless login attempt if already exists in Firebase? Report clearly instead.
          setErrorMsg(fbRes.message || 'Could not create Firebase account.');
          return;
        }
      }

      // 2) Existing Node.js backend signup / guest-upgrade flow (always works if Email/Password isn't enabled in Firebase Console yet)
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(isUpgrade && currentSessionToken
            ? { Authorization: `Bearer ${currentSessionToken}` }
            : {}),
        },
        body: JSON.stringify({
          guestSessionToken: isUpgrade ? currentSessionToken : undefined,
          email: signupEmail.trim(),
          username: signupUsername.trim(),
          password: signupPassword,
          confirmPassword: signupConfirmPassword,
          acceptTerms,
          deviceLabel: navigator.platform || 'Web Tactical Client',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.account) {
        setErrorMsg(data.message || 'Could not complete registration.');
        setSubmitting(false);
        return;
      }

      const authInfo: AuthenticatedAccountInfo = {
        playerId: data.account.playerId,
        username: data.account.username,
        email: data.account.email,
        emailVerified: Boolean(data.account.emailVerified),
        accountType: data.account.accountType,
        role: data.account.role,
        isOwner: false,
        sessionToken: data.sessionToken,
        wallet: data.wallet,
      };

      setPendingAuthInfo(authInfo);
      setFirebasePendingVerification(false);
      if (data.verificationCode) {
        setSandboxVerificationCode(data.verificationCode);
        setVerifyCodeInput(data.verificationCode);
      }
      AudioManager.playUiConfirm();
      setView('verify_email');
      setInfoMsg(
        isUpgrade
          ? 'Guest progress migrated! Enter your 6-digit verification code to finalize account security.'
          : 'Account created! Enter your 6-digit verification code to activate email verification.'
      );
    } catch {
      setErrorMsg('Network error while creating account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    const tokenToUse = pendingAuthInfo?.sessionToken || currentSessionToken || '';
    try {
      const resp = await fetch(apiUrl('/api/auth/verify-email'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(tokenToUse ? { Authorization: `Bearer ${tokenToUse}` } : {}),
        },
        body: JSON.stringify({
          email: pendingAuthInfo?.email || signupEmail || loginIdentifier,
          code: verifyCodeInput.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.account) {
        setErrorMsg(data.message || 'Invalid verification code.');
        setSubmitting(false);
        return;
      }

      AudioManager.playUiConfirm();
      const verifiedInfo: AuthenticatedAccountInfo = {
        playerId: data.account.playerId,
        username: data.account.username,
        email: data.account.email,
        emailVerified: true,
        accountType: data.account.accountType,
        role: data.account.role,
        isOwner: Boolean(data.isOwner),
        sessionToken: tokenToUse,
        wallet: pendingAuthInfo?.wallet,
      };
      onAuthenticated(verifiedInfo, openDevAfterVerify && verifiedInfo.isOwner);
    } catch {
      setErrorMsg('Network error while verifying email code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const resp = await fetch(apiUrl('/api/auth/guest'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callsign: guestCallsign.trim(),
          deviceLabel: 'Guest Session',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.account) {
        setErrorMsg(data.message || 'Could not start guest session.');
        setSubmitting(false);
        return;
      }

      AudioManager.playUiConfirm();
      onAuthenticated({
        playerId: data.account.playerId,
        username: data.account.username,
        email: null,
        emailVerified: false,
        accountType: 'guest',
        role: 'player',
        isOwner: false,
        sessionToken: data.sessionToken,
        wallet: data.wallet,
      });
    } catch {
      setErrorMsg('Network error while creating guest session.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      let firebaseResetMessage: string | null = null;
      if (firebaseEnabled && resetEmail.trim().includes('@')) {
        const fbReset = await firebaseSendPasswordReset(resetEmail.trim());
        if (fbReset.ok) {
          firebaseResetMessage = fbReset.message;
        }
      }

      const resp = await fetch(apiUrl('/api/auth/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        if (firebaseResetMessage) {
          setInfoMsg(firebaseResetMessage);
          setSubmitting(false);
          return;
        }
        setErrorMsg(data.message || 'Could not initiate password reset.');
        setSubmitting(false);
        return;
      }
      if (data.resetCode) {
        setSandboxResetCode(data.resetCode);
        setResetCode(data.resetCode);
      }
      setResetStep('confirm');
      setInfoMsg(firebaseResetMessage ? `${firebaseResetMessage} ${data.message || ''}`.trim() : data.message);
    } catch {
      setErrorMsg('Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const resp = await fetch(apiUrl('/api/auth/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail.trim(),
          code: resetCode.trim(),
          newPassword: resetNewPassword,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setErrorMsg(data.message || 'Reset failed.');
        setSubmitting(false);
        return;
      }
      AudioManager.playUiConfirm();
      setLoginIdentifier(resetEmail.trim());
      setLoginPassword('');
      setView('login');
      setInfoMsg('Password reset complete! Please log in with your new password.');
    } catch {
      setErrorMsg('Network error.');
    } finally {
      setSubmitting(false);
    }
  };

  const pwdStrength = computePasswordStrength(signupPassword);

  return (
    <div
      data-testid="account-gate-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#05070e]/95 backdrop-blur-md pointer-events-auto overflow-y-auto select-none"
    >
      {/* Atmospheric Cyber-Grid & Particle Glow */}
      <div
        className="fixed inset-0 pointer-events-none opacity-35"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 22%, rgba(6, 182, 212, 0.24), transparent 55%), radial-gradient(circle at 80% 80%, rgba(250, 204, 21, 0.14), transparent 45%)',
        }}
      />

      <div className="relative w-full max-w-4xl max-h-[94dvh] bg-[#0b0e1a] border-2 border-cyan-500/40 shadow-[0_0_60px_rgba(6,182,212,0.18)] rounded-[2px] flex flex-col overflow-hidden my-auto">
        {/* Top Command Status Bar */}
        <div className="flex items-center justify-between px-3 sm:px-5 py-2 sm:py-3 bg-[#070912] border-b border-white/10 shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-[2px] bg-gradient-to-br from-amber-400 to-orange-600 p-0.5 flex items-center justify-center shrink-0">
              <OperationZeroEmblem className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] sm:text-[10px] font-mono tracking-widest text-cyan-400 uppercase truncate">
                ARGON TACTICAL NETWORK · NEO-CYBERIA 1999
              </div>
              <div className="text-xs sm:text-sm font-display font-bold text-white tracking-wider truncate">
                OPERATION ZERO — OPERATOR AUTHENTICATION GATE
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-black/60 border border-white/15 rounded-[2px] text-[11px] font-mono">
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span className="text-slate-300">{connected ? 'SERVER ONLINE' : 'LOCAL STANDBY'}</span>
            </div>

            {canDismiss && onClose && (
              <button
                type="button"
                data-testid="account-gate-close-btn"
                onClick={() => {
                  AudioManager.playUiClick();
                  onClose();
                }}
                className="px-2.5 sm:px-3 py-1 bg-slate-800/80 hover:bg-slate-700 border border-white/20 text-[10px] sm:text-xs font-mono font-bold text-white rounded-[2px] cursor-pointer"
              >
                RETURN TO LOBBY [X]
              </button>
            )}
          </div>
        </div>

        {/* Main Content Body */}
        <div className="p-3.5 sm:p-7 overflow-y-auto flex-1 min-h-0">
          {errorMsg && (
            <div
              data-testid="account-gate-error"
              className="mb-4 px-4 py-3 bg-rose-950/80 border border-rose-500/70 text-rose-200 text-xs font-mono rounded-[2px] flex items-center justify-between gap-2"
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-300 hover:text-white font-bold cursor-pointer"
              >
                [X]
              </button>
            </div>
          )}

          {infoMsg && (
            <div
              data-testid="account-gate-info"
              className="mb-4 px-4 py-3 bg-cyan-950/80 border border-cyan-400/70 text-cyan-100 text-xs font-mono rounded-[2px]"
            >
              {infoMsg}
            </div>
          )}

          {/* VIEW 1: THREE-OPTION ENTRY SCREEN */}
          {view === 'entry_choice' && (
            <div className="space-y-6">
              <div className="text-center space-y-2 max-w-2xl mx-auto">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 text-[11px] font-mono tracking-widest uppercase">
                  CLOUD PROFILES · UNIQUE CALLSIGNS · CROSS-LOBBY PROGRESSION
                </div>
                <h1 className="text-2xl sm:text-4xl font-display font-black tracking-wider text-white uppercase">
                  SELECT OPERATOR ACCESS MODE
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  Sign into your permanent OPERATION ZERO cloud profile, register a new operator
                  callsign, or deploy immediately with a temporary guest session.
                </p>
              </div>

              {/* Three Primary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Option 1: LOG IN */}
                <div className="bg-[#111628] border border-cyan-500/40 hover:border-cyan-400 p-5 rounded-[2px] flex flex-col justify-between gap-4 transition-colors">
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono text-cyan-400 font-bold tracking-widest uppercase">
                      OPTION 01 · RETURNING OPERATOR
                    </div>
                    <h2 className="text-xl font-display font-bold text-white uppercase">
                      LOG IN
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Access your existing cloud profile, N-Coins & Diamonds wallet, unlocked
                      weapon skins, loadouts, and friends list.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="entry-option-login-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setErrorMsg(null);
                      setView('login');
                    }}
                    className="w-full py-3 px-4 bg-cyan-500 hover:bg-cyan-400 text-[#05070e] font-display font-black text-sm tracking-wider uppercase rounded-[2px] cursor-pointer transition-colors"
                  >
                    LOG IN TO ACCOUNT
                  </button>
                </div>

                {/* Option 2: CREATE ACCOUNT */}
                <div className="bg-[#141126] border-2 border-[#facc15]/80 p-5 rounded-[2px] flex flex-col justify-between gap-4 shadow-[0_0_25px_rgba(250,204,21,0.12)]">
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono text-[#facc15] font-bold tracking-widest uppercase">
                      OPTION 02 · RECOMMENDED
                    </div>
                    <h2 className="text-xl font-display font-bold text-white uppercase">
                      CREATE ACCOUNT
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Reserve your permanent unique callsign across all lobbies, secure your
                      progression in the cloud, and claim 6-digit promotional supply drops.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="entry-option-signup-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setErrorMsg(null);
                      setView('signup');
                    }}
                    className="w-full py-3 px-4 bg-gradient-to-r from-[#f59e0b] to-[#facc15] hover:brightness-110 text-[#05070e] font-display font-black text-sm tracking-wider uppercase rounded-[2px] cursor-pointer transition-all"
                  >
                    CREATE NEW ACCOUNT
                  </button>
                </div>

                {/* Option 3: CONTINUE AS GUEST */}
                <div className="bg-[#111628] border border-white/20 hover:border-white/40 p-5 rounded-[2px] flex flex-col justify-between gap-4 transition-colors">
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono text-slate-400 font-bold tracking-widest uppercase">
                      OPTION 03 · INSTANT DEPLOY
                    </div>
                    <h2 className="text-xl font-display font-bold text-white uppercase">
                      CONTINUE AS GUEST
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Enter immediately with a temporary guest callsign. Play Training Range and
                      Multiplayer, and upgrade to a permanent account later.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="entry-option-guest-btn"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setErrorMsg(null);
                      setView('guest');
                    }}
                    className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-700 border border-white/25 text-white font-display font-bold text-sm tracking-wider uppercase rounded-[2px] cursor-pointer transition-colors"
                  >
                    CONTINUE AS GUEST
                  </button>
                </div>
              </div>

              {/* Firebase Google One-Click Sign-In Strip */}
              {firebaseEnabled && (
                <div className="p-3.5 bg-[#0f172a]/90 border border-cyan-400/35 rounded-[2px] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-center sm:text-left">
                    <div className="text-[11px] font-mono font-bold text-cyan-300 uppercase tracking-wider">
                      FIREBASE CLOUD IDENTITY · INSTANT VERIFIED SIGN-IN
                    </div>
                    <p className="text-xs text-slate-300">
                      Sign in with Google to automatically sync your verified account across PC and mobile.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="firebase-google-signin-btn"
                    disabled={submitting}
                    onClick={() => void handleGoogleSignIn(false)}
                    className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 bg-white hover:bg-slate-100 text-[#050811] font-display font-black text-xs uppercase tracking-wider rounded-[2px] cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {submitting ? 'CONNECTING...' : 'CONTINUE WITH GOOGLE'}
                  </button>
                </div>
              )}

              {/* Bottom Bar: Private Developer Access Entry */}
              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-slate-400">
                <span>
                  92 3D Weapons · 4 Arenas (Including Neo-Cyberia 1999) · Authoritative 30Hz Server
                </span>
                <button
                  type="button"
                  data-testid="entry-developer-access-btn"
                  onClick={() => {
                    AudioManager.playUiClick();
                    setErrorMsg(null);
                    setView('developer_login');
                  }}
                  className="px-3 py-1.5 bg-[#12182b] hover:bg-[#1a2340] border border-cyan-500/40 text-cyan-300 font-mono text-[11px] rounded-[2px] cursor-pointer"
                >
                  DEVELOPER COMMAND ACCESS
                </button>
              </div>
            </div>
          )}

          {/* VIEW 2: LOG IN / DEVELOPER LOGIN */}
          {(view === 'login' || view === 'developer_login') && (
            <form
              onSubmit={(e) =>
                view === 'developer_login' && ownerSetupRequired
                  ? handleOwnerFirstSetupSubmit(e)
                  : handleLoginSubmit(e, view === 'developer_login')
              }
              className="max-w-md mx-auto space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-widest">
                    {view === 'developer_login'
                      ? ownerSetupRequired
                        ? 'FRESH SERVER BOOTSTRAP · ONE-TIME SETUP'
                        : 'OWNER CLEARANCE AUTHENTICATION'
                      : 'REGISTERED OPERATOR LOGIN'}
                  </div>
                  <h2 className="text-2xl font-display font-bold text-white uppercase">
                    {view === 'developer_login'
                      ? ownerSetupRequired
                        ? 'FIRST-TIME OWNER PASSWORD SETUP'
                        : 'DEVELOPER COMMAND LOGIN'
                      : 'OPERATOR SIGN IN'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setView('entry_choice')}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 rounded-[2px] cursor-pointer"
                >
                  ← BACK
                </button>
              </div>

              {view === 'developer_login' && ownerSetupRequired ? (
                <div
                  data-testid="owner-first-setup-banner"
                  className="p-3 bg-cyan-950/60 border border-cyan-400/60 text-cyan-100 text-xs font-mono rounded-[2px] leading-relaxed"
                >
                  Fresh server database detected. Enter your authorized Owner email address and
                  choose your Owner password once to unlock the Developer Command Center. This
                  setup permanently locks after completion.
                </div>
              ) : (
                view === 'developer_login' && (
                  <div className="p-3 bg-amber-950/50 border border-amber-400/50 text-amber-200 text-xs font-mono rounded-[2px]">
                    Restricted to the verified OPERATION ZERO Owner account. Unauthorized access
                    attempts are logged.
                  </div>
                )
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-mono text-slate-300">
                  {view === 'developer_login' && ownerSetupRequired
                    ? 'AUTHORIZED OWNER EMAIL'
                    : 'EMAIL OR OPERATOR USERNAME'}
                </label>
                <input
                  data-testid="login-identifier-input"
                  type={view === 'developer_login' && ownerSetupRequired ? 'email' : 'text'}
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder={
                    view === 'developer_login' && ownerSetupRequired
                      ? 'Enter your Owner email address'
                      : 'operator@domain.com or Callsign'
                  }
                  className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-cyan-400 text-sm font-mono text-white rounded-[2px] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-mono text-slate-300">
                    {view === 'developer_login' && ownerSetupRequired
                      ? 'CHOOSE OWNER PASSWORD (8+ CHARS)'
                      : 'PASSWORD'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="text-[11px] font-mono text-cyan-400 hover:underline cursor-pointer"
                  >
                    {showPassword ? 'HIDE' : 'SHOW'}
                  </button>
                </div>
                <input
                  data-testid="login-password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder={
                    view === 'developer_login' && ownerSetupRequired
                      ? 'Letters + numbers (8+ chars)'
                      : 'Enter your password'
                  }
                  className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-cyan-400 text-sm font-mono text-white rounded-[2px] outline-none"
                />
              </div>

              {view === 'developer_login' && ownerSetupRequired && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-mono text-slate-300">
                    CONFIRM OWNER PASSWORD
                  </label>
                  <input
                    data-testid="owner-setup-confirm-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={setupConfirmPassword}
                    onChange={(e) => setSetupConfirmPassword(e.target.value)}
                    placeholder="Repeat your Owner password"
                    className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-cyan-400 text-sm font-mono text-white rounded-[2px] outline-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-xs font-mono">
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>Remember session (30 days)</span>
                </label>
                {!(view === 'developer_login' && ownerSetupRequired) && (
                  <button
                    type="button"
                    data-testid="login-forgot-password-btn"
                    onClick={() => {
                      setResetEmail(loginIdentifier.includes('@') ? loginIdentifier : '');
                      setResetStep('request');
                      setView('forgot_password');
                    }}
                    className="text-cyan-400 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              <button
                type="submit"
                data-testid={
                  view === 'developer_login' && ownerSetupRequired
                    ? 'owner-setup-submit-btn'
                    : 'login-submit-btn'
                }
                disabled={submitting}
                className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 text-[#05070e] font-display font-black text-sm tracking-wider uppercase rounded-[2px] cursor-pointer transition-colors"
              >
                {submitting
                  ? view === 'developer_login' && ownerSetupRequired
                    ? 'CONFIGURING OWNER ACCESS...'
                    : 'AUTHENTICATING...'
                  : view === 'developer_login'
                  ? ownerSetupRequired
                    ? 'SET OWNER PASSWORD & ENTER DEVELOPER CONSOLE'
                    : 'AUTHENTICATE & OPEN DEVELOPER CONSOLE'
                  : 'SIGN IN & DEPLOY'}
              </button>

              {!(view === 'developer_login' && ownerSetupRequired) && (
                <div className="pt-2 text-center text-xs font-mono text-slate-400">
                  Need an account?{' '}
                  <button
                    type="button"
                    onClick={() => setView('signup')}
                    className="text-[#facc15] hover:underline font-bold cursor-pointer"
                  >
                    Create Registered Account
                  </button>
                </div>
              )}
            </form>
          )}

          {/* VIEW 3: CREATE ACCOUNT / UPGRADE GUEST ACCOUNT */}
          {(view === 'signup' || view === 'upgrade_guest') && (
            <form onSubmit={handleSignupSubmit} className="max-w-lg mx-auto space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <div className="text-[11px] font-mono text-[#facc15] uppercase tracking-widest">
                    {view === 'upgrade_guest'
                      ? 'PRESERVE ALL GUEST XP, WALLET & COSMETICS'
                      : 'PERMANENT OPERATOR REGISTRATION'}
                  </div>
                  <h2 className="text-2xl font-display font-bold text-white uppercase">
                    {view === 'upgrade_guest'
                      ? 'UPGRADE GUEST TO REGISTERED ACCOUNT'
                      : 'CREATE OPERATOR ACCOUNT'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setView('entry_choice')}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 rounded-[2px] cursor-pointer"
                >
                  ← BACK
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-mono text-slate-300">EMAIL ADDRESS</label>
                  <input
                    data-testid="signup-email-input"
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="operator@domain.com"
                    className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-[#facc15] text-sm font-mono text-white rounded-[2px] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-mono text-slate-300">
                      UNIQUE USERNAME (3–16)
                    </label>
                    {signupUsername.trim().length > 0 && (
                      <span
                        data-testid="signup-username-status"
                        className={`text-[10px] font-mono font-bold ${
                          usernameCheck.checking
                            ? 'text-slate-400'
                            : usernameCheck.available
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {usernameCheck.checking
                          ? 'CHECKING...'
                          : usernameCheck.available
                          ? 'AVAILABLE ✓'
                          : 'UNAVAILABLE'}
                      </span>
                    )}
                  </div>
                  <input
                    data-testid="signup-username-input"
                    type="text"
                    required
                    maxLength={16}
                    value={signupUsername}
                    onChange={(e) => setSignupUsername(e.target.value)}
                    placeholder="e.g. CyberRonin_99"
                    className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-[#facc15] text-sm font-mono text-white rounded-[2px] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-mono text-slate-300">
                    PASSWORD (8+ CHARS)
                  </label>
                  <input
                    data-testid="signup-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Letters + numbers"
                    className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-[#facc15] text-sm font-mono text-white rounded-[2px] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-mono text-slate-300">CONFIRM PASSWORD</label>
                  <input
                    data-testid="signup-confirm-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={signupConfirmPassword}
                    onChange={(e) => setSignupConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-[#facc15] text-sm font-mono text-white rounded-[2px] outline-none"
                  />
                </div>
              </div>

              {/* Password Strength Meter */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400">PASSWORD SECURITY: {pwdStrength.label}</span>
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="text-cyan-400 hover:underline cursor-pointer"
                  >
                    {showPassword ? 'HIDE PASSWORDS' : 'SHOW PASSWORDS'}
                  </button>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${pwdStrength.color}`}
                    style={{ width: `${pwdStrength.pct}%` }}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer">
                <input
                  data-testid="signup-terms-checkbox"
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="accent-[#facc15]"
                />
                <span>
                  I accept the OPERATION ZERO Terms of Service, Fair Play Code & Privacy Policy.
                </span>
              </label>

              <button
                type="submit"
                data-testid="signup-submit-btn"
                disabled={submitting || usernameCheck.available === false || !acceptTerms}
                className="w-full py-3 bg-gradient-to-r from-[#f59e0b] to-[#facc15] disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-[#05070e] font-display font-black text-sm tracking-wider uppercase rounded-[2px] cursor-pointer transition-all"
              >
                {submitting
                  ? 'REGISTERING ACCOUNT...'
                  : view === 'upgrade_guest'
                  ? 'UPGRADE & MIGRATE PROGRESS NOW'
                  : 'CREATE ACCOUNT & VERIFY'}
              </button>
            </form>
          )}

          {/* VIEW 4: EMAIL VERIFICATION STEP */}
          {view === 'verify_email' && (
            <form onSubmit={handleVerifyEmailSubmit} className="max-w-md mx-auto space-y-4">
              <div className="border-b border-white/10 pb-3">
                <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-widest">
                  STEP 2 OF 2 · ACCOUNT SECURITY VERIFICATION
                </div>
                <h2 className="text-2xl font-display font-bold text-white uppercase">
                  VERIFY YOUR EMAIL ADDRESS
                </h2>
              </div>

              {firebasePendingVerification ? (
                <div className="space-y-4" data-testid="firebase-verify-email-panel">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Firebase has sent a verification link to{' '}
                    <span className="text-white font-mono font-bold">
                      {pendingAuthInfo?.email || signupEmail || loginIdentifier}
                    </span>
                    . Open your inbox (check spam if needed), click the link, then refresh your
                    verification status below.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      data-testid="firebase-refresh-verification-btn"
                      disabled={submitting}
                      onClick={() => void handleFirebaseRefreshVerification()}
                      className="w-full py-3 bg-gradient-to-r from-cyan-400 to-sky-400 hover:brightness-110 text-[#050811] font-display font-black text-xs uppercase tracking-wider rounded-[2px] cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? 'CHECKING FIREBASE...' : 'REFRESH VERIFICATION STATUS'}
                    </button>
                    <button
                      type="button"
                      data-testid="firebase-resend-verification-btn"
                      disabled={submitting}
                      onClick={() => void handleFirebaseResendVerification()}
                      className="w-full py-2.5 bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 font-mono font-bold text-xs uppercase rounded-[2px] cursor-pointer disabled:opacity-60"
                    >
                      RESEND VERIFICATION EMAIL
                    </button>
                    {pendingAuthInfo && (
                      <button
                        type="button"
                        onClick={() => onAuthenticated(pendingAuthInfo, false)}
                        className="w-full py-2 text-[11px] font-mono text-slate-400 hover:text-white underline cursor-pointer"
                      >
                        Continue to Lobby (Verify Email Later)
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Enter the 6-digit verification code dispatched to{' '}
                    <span className="text-white font-mono font-bold">
                      {pendingAuthInfo?.email || signupEmail || loginIdentifier}
                    </span>
                    .
                  </p>

                  {sandboxVerificationCode && (
                    <div
                      data-testid="sandbox-verification-code-banner"
                      className="p-3 bg-emerald-950/70 border border-emerald-400/60 rounded-[2px] text-xs font-mono text-emerald-200 flex items-center justify-between"
                    >
                      <span>DISPATCHED VERIFICATION CODE:</span>
                      <span className="text-base font-bold tracking-widest text-emerald-300">
                        {sandboxVerificationCode}
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono text-slate-300">
                      6-DIGIT VERIFICATION CODE
                    </label>
                    <input
                      data-testid="verify-email-code-input"
                      type="text"
                      required
                      maxLength={64}
                      value={verifyCodeInput}
                      onChange={(e) => setVerifyCodeInput(e.target.value)}
                      placeholder="Enter 6-digit code"
                      className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-cyan-400 text-center text-lg tracking-widest font-mono font-bold text-white rounded-[2px] outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                  type="submit"
                  data-testid="verify-email-submit-btn"
                  disabled={submitting}
                  className="flex-1 py-3 bg-cyan-500 hover:bg-cyan-400 text-[#05070e] font-display font-black text-sm tracking-wider uppercase rounded-[2px] cursor-pointer"
                >
                  {submitting ? 'VERIFYING...' : 'VERIFY & COMPLETE'}
                </button>
                    {pendingAuthInfo && !openDevAfterVerify && (
                      <button
                        type="button"
                        data-testid="verify-later-btn"
                        onClick={() => onAuthenticated(pendingAuthInfo, false)}
                        className="px-4 py-3 bg-slate-800 hover:bg-slate-700 border border-white/20 text-xs font-mono text-slate-200 rounded-[2px] cursor-pointer"
                      >
                        VERIFY LATER
                      </button>
                    )}
                  </div>
                </>
              )}
            </form>
          )}

          {/* VIEW 5: CONTINUE AS GUEST */}
          {view === 'guest' && (
            <form onSubmit={handleGuestSubmit} className="max-w-md mx-auto space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <div className="text-[11px] font-mono text-slate-400 uppercase tracking-widest">
                    TEMPORARY OPERATOR SESSION
                  </div>
                  <h2 className="text-2xl font-display font-bold text-white uppercase">
                    CONTINUE AS GUEST
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setView('entry_choice')}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 rounded-[2px] cursor-pointer"
                >
                  ← BACK
                </button>
              </div>

              <div className="p-3.5 bg-[#12172a] border border-white/15 rounded-[2px] space-y-1.5 text-xs text-slate-300">
                <div className="font-mono font-bold text-amber-300">GUEST ACCESS SUMMARY:</div>
                <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-300">
                  <li>Full access to Training Range, 92 Weapons, 4 Maps & Multiplayer Lobbies.</li>
                  <li>Progress is stored in your temporary guest session on this device.</li>
                  <li>
                    You can upgrade to a permanent Registered Account at any time with 1 click to
                    keep all earned XP, N-Coins, Diamonds, and Skins.
                  </li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-mono text-slate-300">
                    TEMPORARY GUEST CALLSIGN
                  </label>
                  <button
                    type="button"
                    onClick={randomizeGuestCallsign}
                    className="text-[11px] font-mono text-cyan-400 hover:underline cursor-pointer"
                  >
                    RANDOMIZE CALLSIGN ↻
                  </button>
                </div>
                <input
                  data-testid="guest-callsign-input"
                  type="text"
                  maxLength={16}
                  value={guestCallsign}
                  onChange={(e) => setGuestCallsign(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-cyan-400 text-sm font-mono text-white rounded-[2px] outline-none"
                />
              </div>

              <button
                type="submit"
                data-testid="guest-submit-btn"
                disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-cyan-500 to-sky-400 text-[#05070e] font-display font-black text-sm tracking-wider uppercase rounded-[2px] cursor-pointer"
              >
                {submitting ? 'ALLOCATING GUEST SESSION...' : 'ENTER OPERATION ZERO AS GUEST'}
              </button>
            </form>
          )}

          {/* VIEW 6: FORGOT PASSWORD */}
          {view === 'forgot_password' && (
            <div className="max-w-md mx-auto space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-widest">
                    ACCOUNT RECOVERY
                  </div>
                  <h2 className="text-2xl font-display font-bold text-white uppercase">
                    RESET OPERATOR PASSWORD
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 rounded-[2px] cursor-pointer"
                >
                  ← BACK TO LOGIN
                </button>
              </div>

              {resetStep === 'request' ? (
                <form onSubmit={handlePasswordResetRequest} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono text-slate-300">
                      REGISTERED EMAIL ADDRESS
                    </label>
                    <input
                      data-testid="reset-email-input"
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="operator@domain.com"
                      className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-cyan-400 text-sm font-mono text-white rounded-[2px] outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    data-testid="reset-request-btn"
                    disabled={submitting}
                    className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 text-[#05070e] font-display font-black text-sm tracking-wider uppercase rounded-[2px] cursor-pointer"
                  >
                    {submitting ? 'SENDING CODE...' : 'SEND 6-DIGIT RESET CODE'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handlePasswordResetConfirm} className="space-y-4">
                  {sandboxResetCode && (
                    <div className="p-3 bg-emerald-950/70 border border-emerald-400/60 rounded-[2px] text-xs font-mono text-emerald-200 flex items-center justify-between">
                      <span>DISPATCHED RESET CODE:</span>
                      <span className="text-base font-bold tracking-widest text-emerald-300">
                        {sandboxResetCode}
                      </span>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono text-slate-300">
                      6-DIGIT RESET CODE
                    </label>
                    <input
                      data-testid="reset-code-input"
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-cyan-400 text-sm font-mono text-white rounded-[2px] outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-mono text-slate-300">
                      NEW PASSWORD (8+ CHARS)
                    </label>
                    <input
                      data-testid="reset-new-password-input"
                      type="password"
                      required
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#070912] border border-white/20 focus:border-cyan-400 text-sm font-mono text-white rounded-[2px] outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    data-testid="reset-confirm-btn"
                    disabled={submitting}
                    className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-[#05070e] font-display font-black text-sm tracking-wider uppercase rounded-[2px] cursor-pointer"
                  >
                    {submitting ? 'UPDATING PASSWORD...' : 'CONFIRM NEW PASSWORD'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
