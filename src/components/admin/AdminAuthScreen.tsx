import React, { useState } from 'react';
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
  const [authBusy, setAuthBusy] = useState(false);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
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
    setAuthBusy(true);
    try {
      const res = await api.login({ email, password });
      onLogin(res.token, res.user);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Sign-in failed.');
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
          </form>
        </div>
      </div>

      <p className="mt-8 text-center text-xs text-[#4A5B68]">
        Protected workspace · Session tokens held strictly in memory · All actions logged.
      </p>
    </div>
  );
}
