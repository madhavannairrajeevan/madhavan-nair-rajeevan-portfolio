import React, { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import type { UserProfile } from '../../shared/types';

export function AdminAuthScreen({
  needsBootstrap,
  onLogin,
}: {
  needsBootstrap: boolean;
  onLogin: (nextToken: string, nextUser: UserProfile) => void;
}) {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [mfaChallenge, setMfaChallenge] = useState<{ factorId: string; token: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);
  const [newRecoveryPass, setNewRecoveryPass] = useState('');
  const [confirmRecoveryPass, setConfirmRecoveryPass] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const accessToken = hashParams.get('access_token');
      const type = hashParams.get('type');
      const errorDesc = hashParams.get('error_description');
      if (accessToken && type === 'recovery') {
        setRecoveryToken(accessToken);
        setAuthError(null);
        window.history.replaceState({}, '', window.location.pathname);
      } else if (errorDesc) {
        setAuthError(errorDesc);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, []);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    setAuthBusy(true);
    try {
      const res = await api.bootstrapAdmin({ email, displayName, password });
      onLogin(res.token, res.user);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Unable to initialize administrator.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    setAuthBusy(true);
    try {
      const res = await api.login({ email, password });
      if (res.mfaRequired && res.factorId && res.mfaChallengeToken) {
        setMfaChallenge({ factorId: res.factorId, token: res.mfaChallengeToken });
        setPassword('');
        return;
      }
      if (res.token && res.user) {
        onLogin(res.token, res.user);
        setPassword('');
      }
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Sign-in failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaChallenge) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.verifyMfa({
        mfaChallengeToken: mfaChallenge.token,
        factorId: mfaChallenge.factorId,
        code: mfaCode,
      });
      setMfaChallenge(null);
      setMfaCode('');
      onLogin(res.token, res.user);
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'MFA verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);
    setAuthBusy(true);
    try {
      const res = await api.requestPasswordReset(email);
      setAuthInfo(res.message);
      setResetMode(false);
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Unable to request password recovery.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCompletePasswordRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryToken) return;
    if (newRecoveryPass !== confirmRecoveryPass) {
      setAuthError('Passwords do not match. Please enter the same password twice.');
      return;
    }
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await api.updatePasswordWithRecovery({
        accessToken: recoveryToken,
        password: newRecoveryPass,
      });
      setRecoveryToken(null);
      setNewRecoveryPass('');
      setConfirmRecoveryPass('');
      setAuthInfo(res.message);
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Unable to update password.');
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#FBF9F4] px-5 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="text-xs font-medium text-[#0F5C5E] hover:underline">
          ← Return to Public Portfolio
        </Link>

        <div className="mt-6 border border-[#E5E0D5] bg-white p-7 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-medium text-[#0F5C5E]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Office of Dr. Madhavan Nair Rajeevan</span>
          </div>

          <h1 className="mt-3 font-serif text-2xl font-medium text-[#14212B]">
            {needsBootstrap ? 'Initialize Office Administrator' : 'Office CMS Sign-In'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#4A5B68]">
            {needsBootstrap
              ? 'First-run security setup: claim the Super Admin account with a strong password (hashed server-side via scrypt). Once claimed, this setup form locks automatically.'
              : 'Sign in with your authorized VC Office credentials to manage publications, media, and incoming meeting requests.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-5 border border-[#B91C1C]/35 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]"
            >
              {authError}
            </div>
          )}

          {authInfo && (
            <div
              role="status"
              className="mt-5 border border-[#0F5C5E]/35 bg-[#F0FDFA] px-3.5 py-2.5 text-xs text-[#0F5C5E]"
            >
              {authInfo}
            </div>
          )}

          {recoveryToken ? (
            <form onSubmit={handleCompletePasswordRecovery} className="mt-6 space-y-4">
              <div>
                <label htmlFor="adm-new-pass" className="block text-xs font-medium text-[#14212B]">
                  Choose New Password (min 8 chars)
                </label>
                <input
                  id="adm-new-pass"
                  type="password"
                  required
                  minLength={8}
                  value={newRecoveryPass}
                  onChange={(e) => setNewRecoveryPass(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                />
              </div>
              <div>
                <label
                  htmlFor="adm-confirm-pass"
                  className="block text-xs font-medium text-[#14212B]"
                >
                  Confirm New Password
                </label>
                <input
                  id="adm-confirm-pass"
                  type="password"
                  required
                  minLength={8}
                  value={confirmRecoveryPass}
                  onChange={(e) => setConfirmRecoveryPass(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
              >
                {authBusy ? 'Updating Password...' : 'Set New Password'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoveryToken(null);
                  setNewRecoveryPass('');
                  setConfirmRecoveryPass('');
                }}
                className="w-full text-center text-xs text-[#4A5B68] hover:underline"
              >
                Cancel recovery
              </button>
            </form>
          ) : mfaChallenge ? (
            <form onSubmit={handleVerifyMfa} className="mt-6 space-y-4">
              <div>
                <label htmlFor="adm-mfa" className="block text-xs font-medium text-[#14212B]">
                  Authenticator Verification Code (TOTP)
                </label>
                <input
                  id="adm-mfa"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="123456"
                  className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 font-mono text-sm tracking-widest text-[#14212B]"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
              >
                {authBusy ? 'Verifying MFA...' : 'Verify & Enter Office Portal'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMfaChallenge(null);
                  setMfaCode('');
                }}
                className="w-full text-center text-xs text-[#4A5B68] hover:underline"
              >
                Cancel and return to sign-in
              </button>
            </form>
          ) : resetMode && !needsBootstrap ? (
            <form onSubmit={handlePasswordReset} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="adm-reset-email"
                  className="block text-xs font-medium text-[#14212B]"
                >
                  Registered Staff Email
                </label>
                <input
                  id="adm-reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
              >
                {authBusy ? 'Sending Recovery...' : 'Send Password Recovery Link'}
              </button>
              <button
                type="button"
                onClick={() => setResetMode(false)}
                className="w-full text-center text-xs text-[#4A5B68] hover:underline"
              >
                Back to Sign-In
              </button>
            </form>
          ) : (
            <form
              onSubmit={needsBootstrap ? handleBootstrap : handleSignIn}
              className="mt-6 space-y-4"
            >
              <div>
                <label htmlFor="adm-email" className="block text-xs font-medium text-[#14212B]">
                  Administrator Email
                </label>
                <input
                  id="adm-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                />
              </div>

              {needsBootstrap && (
                <div>
                  <label htmlFor="adm-name" className="block text-xs font-medium text-[#14212B]">
                    Display Name
                  </label>
                  <input
                    id="adm-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="adm-pass" className="block text-xs font-medium text-[#14212B]">
                  {needsBootstrap ? 'Choose Strong Password (min 8 chars)' : 'Password'}
                </label>
                <input
                  id="adm-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full bg-[#0F5C5E] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
              >
                {authBusy
                  ? 'Verifying...'
                  : needsBootstrap
                  ? 'Claim Super Admin & Enter CMS'
                  : 'Sign In to Office Portal'}
              </button>

              {!needsBootstrap && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setResetMode(true);
                  }}
                  className="w-full text-center text-xs text-[#0F5C5E] hover:underline"
                >
                  Forgot password or need recovery?
                </button>
              )}
            </form>
          )}
        </div>
      </div>

      <p className="mt-8 text-center text-xs text-[#4A5B68]">
        Protected workspace · HttpOnly signed session cookies &amp; RBAC enforced · All actions
        logged.
      </p>
    </div>
  );
}
