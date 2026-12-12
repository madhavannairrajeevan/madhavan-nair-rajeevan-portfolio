import React from 'react';
import type { InfrastructureStatus, RoutingMode } from '../../shared/types';

export function AdminSettingsTab({
  routingMode,
  setRoutingMode,
  paEmail,
  setPaEmail,
  vcEmail,
  setVcEmail,
  officeTz,
  setOfficeTz,
  testingEmail,
  runningRetention,
  infrastructure,
  mfaSupported,
  mfaFactors,
  mfaSetup,
  setMfaSetup,
  mfaSetupCode,
  setMfaSetupCode,
  onSaveRouting,
  onSendTestEmail,
  onStartMfaEnroll,
  onConfirmMfaEnroll,
  onDisableMfa,
  onRetentionCleanup,
}: {
  routingMode: RoutingMode;
  setRoutingMode: (mode: RoutingMode) => void;
  paEmail: string;
  setPaEmail: (value: string) => void;
  vcEmail: string;
  setVcEmail: (value: string) => void;
  officeTz: string;
  setOfficeTz: (value: string) => void;
  testingEmail: boolean;
  runningRetention: boolean;
  infrastructure: InfrastructureStatus | null;
  mfaSupported: boolean;
  mfaFactors: Array<{ id: string; friendlyName: string; status: string }>;
  mfaSetup: { factorId: string; qrCode: string; secret: string } | null;
  setMfaSetup: (setup: { factorId: string; qrCode: string; secret: string } | null) => void;
  mfaSetupCode: string;
  setMfaSetupCode: (code: string) => void;
  onSaveRouting: (e: React.FormEvent) => void;
  onSendTestEmail: () => void;
  onStartMfaEnroll: () => void;
  onConfirmMfaEnroll: (e: React.FormEvent) => void;
  onDisableMfa: (factorId: string) => void;
  onRetentionCleanup: () => void;
}) {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-medium text-[#14212B]">
          Meeting Request Routing &amp; Office Settings
        </h1>
        <p className="mt-1 text-sm text-[#4A5B68]">
          Configure where incoming meeting requests are routed (PA_EMAIL or VC_EMAIL). Recipient
          addresses are stored strictly in protected settings—never hardcoded.
        </p>
      </div>

      <form onSubmit={onSaveRouting} className="space-y-5 border border-[#E5E0D5] bg-white p-6">
        <div>
          <label htmlFor="set-mode" className="block text-xs font-medium text-[#14212B]">
            Active Routing Mode
          </label>
          <select
            id="set-mode"
            value={routingMode}
            onChange={(e) => setRoutingMode(e.target.value as RoutingMode)}
            className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm"
          >
            <option value="PA_EMAIL">PA_EMAIL — Route to Personal Assistant Inbox</option>
            <option value="VC_EMAIL">VC_EMAIL — Route Directly to Designated VC Inbox</option>
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-pa" className="block text-xs font-medium text-[#14212B]">
              Configured PA Recipient Email
            </label>
            <input
              id="set-pa"
              type="email"
              value={paEmail}
              onChange={(e) => setPaEmail(e.target.value)}
              placeholder="Supplied by VC Office"
              className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="set-vc" className="block text-xs font-medium text-[#14212B]">
              Configured VC Recipient Email
            </label>
            <input
              id="set-vc"
              type="email"
              value={vcEmail}
              onChange={(e) => setVcEmail(e.target.value)}
              placeholder="Supplied by VC Office"
              className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-tz" className="block text-xs font-medium text-[#14212B]">
            Default Office Time Zone
          </label>
          <input
            id="set-tz"
            type="text"
            value={officeTz}
            onChange={(e) => setOfficeTz(e.target.value)}
            className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 font-mono text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="bg-[#0F5C5E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B4648]"
          >
            Save Routing Configuration
          </button>
          <button
            type="button"
            disabled={testingEmail}
            onClick={onSendTestEmail}
            className="border border-[#0F5C5E] bg-white px-5 py-2.5 text-sm font-medium text-[#0F5C5E] hover:bg-[#0F5C5E]/5 disabled:opacity-60"
          >
            {testingEmail ? 'Sending Test...' : 'Send Live Test Email'}
          </button>
        </div>
      </form>

      {/* Two-Factor Authentication (Supabase Auth TOTP 2FA) */}
      <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
        <div className="border-b border-[#E5E0D5] pb-3">
          <h2 className="font-serif text-xl font-medium text-[#14212B]">
            Administrator Two-Factor Authentication (TOTP 2FA)
          </h2>
          <p className="mt-1 text-xs text-[#4A5B68]">
            Protect privileged VC Office accounts with an authenticator app when signed in via
            Supabase Auth.
          </p>
        </div>

        {!mfaSupported ? (
          <p className="text-xs text-[#4A5B68]">
            Sign in with a Supabase Auth staff account (with `SUPABASE_URL` &amp;
            `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_ANON_KEY` configured) to enroll or manage TOTP
            2FA factors.
          </p>
        ) : (
          <div className="space-y-4 text-xs">
            {mfaFactors.length > 0 && (
              <div className="space-y-2">
                {mfaFactors.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between border border-[#E5E0D5] bg-[#FBF9F4] px-3.5 py-2.5"
                  >
                    <span>
                      <strong className="text-[#14212B]">{f.friendlyName}</strong> ·{' '}
                      <span className="font-mono text-[#166534]">{f.status}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onDisableMfa(f.id)}
                      className="text-[#B91C1C] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {mfaSetup ? (
              <form
                onSubmit={onConfirmMfaEnroll}
                className="space-y-3 border border-[#E5E0D5] bg-[#FBF9F4] p-4"
              >
                <p className="font-medium text-[#14212B]">
                  Scan QR code in Google Authenticator / 1Password / Microsoft Authenticator:
                </p>
                <img
                  src={mfaSetup.qrCode}
                  alt="TOTP 2FA QR Code"
                  className="h-40 w-40 border border-[#E5E0D5] bg-white p-2"
                />
                <p className="font-mono text-[11px] text-[#4A5B68] break-all">
                  Manual secret: {mfaSetup.secret}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={mfaSetupCode}
                    onChange={(e) => setMfaSetupCode(e.target.value)}
                    placeholder="6-digit code"
                    className="w-36 border border-[#E5E0D5] bg-white px-3 py-2 font-mono text-sm"
                  />
                  <button
                    type="submit"
                    className="bg-[#0F5C5E] px-4 py-2 font-medium text-white hover:bg-[#0B4648]"
                  >
                    Confirm &amp; Activate 2FA
                  </button>
                  <button
                    type="button"
                    onClick={() => setMfaSetup(null)}
                    className="text-[#4A5B68] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={onStartMfaEnroll}
                className="border border-[#0F5C5E] bg-white px-4 py-2 font-medium text-[#0F5C5E] hover:bg-[#0F5C5E]/5"
              >
                Enroll TOTP Authenticator App
              </button>
            )}
          </div>
        )}
      </section>

      {/* Production Infrastructure Readiness (Supabase, Email, Vercel) */}
      {infrastructure && (
        <section className="space-y-4 border border-[#E5E0D5] bg-white p-6">
          <div className="border-b border-[#E5E0D5] pb-3">
            <h2 className="font-serif text-xl font-medium text-[#14212B]">
              Production Infrastructure Readiness
            </h2>
            <p className="mt-1 text-xs text-[#4A5B68]">
              Managed PostgreSQL &amp; Storage (Supabase), live transactional email (Resend / SMTP
              / Amazon SES), and Vercel production hosting status.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-4 text-xs">
              <p className="font-medium text-[#14212B]">Managed Database &amp; Storage</p>
              <p
                className={`mt-1.5 font-mono ${
                  infrastructure.database.configured ? 'text-[#166534]' : 'text-[#9A6B2F]'
                }`}
              >
                {infrastructure.database.configured
                  ? 'Supabase PostgreSQL Live'
                  : 'Local Fallback (Set SUPABASE_URL)'}
              </p>
              <p className="mt-2 leading-relaxed text-[#4A5B68]">
                Buckets:{' '}
                <span className="font-mono text-[#14212B]">
                  {infrastructure.database.publicBucket}
                </span>{' '}
                /{' '}
                <span className="font-mono text-[#14212B]">
                  {infrastructure.database.privateBucket}
                </span>
                . RLS SQL migration ready in <span className="font-mono">supabase/migrations/</span>
                .
              </p>
              <p className="mt-1.5 text-[#4A5B68]">
                {infrastructure.database.automatedBackupsNote}
              </p>
            </div>

            <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-4 text-xs">
              <p className="font-medium text-[#14212B]">Transactional Email Delivery</p>
              <p
                className={`mt-1.5 font-mono ${
                  infrastructure.email.configured ? 'text-[#166534]' : 'text-[#9A6B2F]'
                }`}
              >
                {infrastructure.email.provider === 'resend'
                  ? 'Resend API Active'
                  : infrastructure.email.provider === 'smtp_or_ses'
                  ? 'SMTP / Amazon SES Active'
                  : 'Dashboard Queue (Set Resend/SMTP)'}
              </p>
              <p className="mt-2 leading-relaxed text-[#4A5B68]">
                {infrastructure.email.fromAddress
                  ? `Sender: ${infrastructure.email.fromAddress}`
                  : 'Configure RESEND_API_KEY + EMAIL_FROM or SMTP_HOST/SMTP_FROM with SPF, DKIM, and DMARC DNS records.'}
              </p>
            </div>

            <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-4 text-xs">
              <p className="font-medium text-[#14212B]">Hosting &amp; Custom Domain</p>
              <p
                className={`mt-1.5 font-mono ${
                  infrastructure.hosting.vercelDeployment ? 'text-[#166534]' : 'text-[#0F5C5E]'
                }`}
              >
                {infrastructure.hosting.vercelDeployment
                  ? 'Running on Vercel'
                  : 'Vercel Deployment Ready'}
              </p>
              <p className="mt-2 leading-relaxed text-[#4A5B68] break-all">
                {infrastructure.hosting.appUrl
                  ? `Domain: ${infrastructure.hosting.appUrl}`
                  : 'Configured with vercel.json, api/index.ts, HSTS/CSP headers, and /api/health.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E0D5] pt-4">
            <div className="text-xs text-[#4A5B68]">
              <p className="font-medium text-[#14212B]">
                Data Retention &amp; Privacy Anonymization (PRD §10.1)
              </p>
              <p className="mt-0.5">
                Anonymize requester PII on closed, declined, or cancelled requests older than the
                configured retention period.
              </p>
            </div>
            <button
              type="button"
              disabled={runningRetention}
              onClick={onRetentionCleanup}
              className="border border-[#B45309]/40 bg-[#FFFBEB] px-4 py-2 text-xs font-medium text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-60"
            >
              {runningRetention ? 'Running Policy...' : 'Run Retention Cleanup'}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
