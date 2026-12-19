import type { ProfileSettings } from '../../shared/types';

export function ConnectSidebar({ profile }: { profile?: ProfileSettings }) {
  const inst = profile?.institution?.trim() || '';
  const loc = profile?.location?.trim() || '';
  const officeLine =
    inst && loc && !inst.toLowerCase().includes(loc.split(',')[0].trim().toLowerCase())
      ? `${inst}, ${loc}`
      : inst || loc;
  const officeEmail = profile?.officeEmailDisplay?.trim() || '';
  const isEmailAddress = officeEmail.includes('@');

  return (
    <aside className="space-y-6 lg:col-span-4">
      <div className="border border-[#E5E0D5] bg-white p-6">
        <h2 className="font-serif text-lg font-medium text-[#14212B]">Office Correspondence</h2>
        <dl className="mt-4 divide-y divide-[#E5E0D5] text-sm">
          {officeLine && (
            <div className="py-3">
              <dt className="text-xs text-[#4A5B68]">Office</dt>
              <dd className="mt-0.5 text-[#14212B]">
                Office of the Vice Chancellor, {officeLine}
              </dd>
            </div>
          )}
          {officeEmail && (
            <div className="py-3">
              <dt className="text-xs text-[#4A5B68]">Office Email</dt>
              <dd className="mt-0.5 text-[#14212B]">
                {isEmailAddress ? (
                  <a
                    href={`mailto:${officeEmail}`}
                    className="font-medium text-[#0F5C5E] underline underline-offset-4 hover:text-[#0B4648]"
                  >
                    {officeEmail}
                  </a>
                ) : (
                  <span className="text-xs text-[#4A5B68]">{officeEmail}</span>
                )}
              </dd>
            </div>
          )}
          <div className="py-3">
            <dt className="text-xs text-[#4A5B68]">Default Time Zone</dt>
            <dd className="mt-0.5 font-mono text-xs text-[#14212B]">Asia/Kolkata (IST, UTC+5:30)</dd>
          </div>
          <div className="py-3">
            <dt className="text-xs text-[#4A5B68]">Review Process</dt>
            <dd className="mt-0.5 text-xs leading-relaxed text-[#4A5B68]">
              Meeting requests are routed to the designated Personal Assistant or Vice Chancellor
              inbox configured by the office administrator. Confirmations are issued only after
              manual calendar review.
            </dd>
          </div>
        </dl>
      </div>

      <div className="border border-[#E5E0D5] bg-[#F2EFE8]/70 p-6">
        <h2 className="font-serif text-lg font-medium text-[#14212B]">Privacy Notice</h2>
        <p className="mt-2.5 text-xs leading-relaxed text-[#4A5B68]">
          Contact and meeting-request details are collected strictly to evaluate and coordinate
          your enquiry. Records are restricted to authorized office personnel, excluded from
          public search and APIs, and retained in accordance with institutional privacy
          governance.
        </p>
      </div>
    </aside>
  );
}
