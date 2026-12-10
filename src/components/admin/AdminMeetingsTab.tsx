import { canPerformRoleAction } from '../../shared/validation';
import type {
  EnquiryRecord,
  MeetingRequestRecord,
  MeetingStatus,
  UserRole,
} from '../../shared/types';

const MEETING_STATUSES: MeetingStatus[] = [
  'New',
  'Under Review',
  'More Information Required',
  'Proposed',
  'Confirmed',
  'Declined',
  'Cancelled',
  'Closed',
];

export function AdminMeetingsTab({
  userRole,
  meetings,
  enquiries,
  meetingStatusFilter,
  setMeetingStatusFilter,
  selectedMeeting,
  onSelectMeeting,
  meetingStatusDraft,
  setMeetingStatusDraft,
  meetingNoteDraft,
  setMeetingNoteDraft,
  retryingEmail,
  onSaveMeetingUpdate,
  onRetryNotification,
}: {
  userRole: UserRole;
  meetings: MeetingRequestRecord[];
  enquiries: EnquiryRecord[];
  meetingStatusFilter: string;
  setMeetingStatusFilter: (value: string) => void;
  selectedMeeting: MeetingRequestRecord | null;
  onSelectMeeting: (mtg: MeetingRequestRecord) => void;
  meetingStatusDraft: MeetingStatus;
  setMeetingStatusDraft: (value: MeetingStatus) => void;
  meetingNoteDraft: string;
  setMeetingNoteDraft: (value: string) => void;
  retryingEmail: boolean;
  onSaveMeetingUpdate: () => void;
  onRetryNotification: () => void;
}) {
  const filteredMeetings = meetingStatusFilter
    ? meetings.filter((m) => m.status === meetingStatusFilter)
    : meetings;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium text-[#14212B]">
            Meeting Requests &amp; Enquiries
          </h1>
          <p className="mt-1 text-sm text-[#4A5B68]">
            Requests are confidential to authorized PA, VC, and Admin roles. Mark Confirmed only
            after explicit office confirmation.
          </p>
        </div>
        <select
          aria-label="Filter meeting requests by status"
          value={meetingStatusFilter}
          onChange={(e) => setMeetingStatusFilter(e.target.value)}
          className="border border-[#E5E0D5] bg-white px-3 py-2 text-xs text-[#14212B]"
        >
          <option value="">All statuses</option>
          {MEETING_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="border border-[#E5E0D5] bg-white lg:col-span-7">
          <div className="border-b border-[#E5E0D5] px-5 py-3.5 text-xs font-medium text-[#4A5B68]">
            Incoming Time-Slot Requests ({filteredMeetings.length})
          </div>
          <div className="divide-y divide-[#E5E0D5]">
            {filteredMeetings.length === 0 ? (
              <p className="p-6 text-sm text-[#4A5B68]">No requests in this status.</p>
            ) : (
              filteredMeetings.map((mtg) => (
                <button
                  key={mtg.id}
                  type="button"
                  onClick={() => onSelectMeeting(mtg)}
                  className={`block w-full px-5 py-4 text-left transition-colors ${
                    selectedMeeting?.id === mtg.id ? 'bg-[#F2EFE8]' : 'hover:bg-[#FBF9F4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-medium text-[#0F5C5E]">
                      {mtg.referenceCode}
                    </span>
                    <span className="font-medium text-[#14212B]">{mtg.status}</span>
                  </div>
                  <p className="mt-1 font-medium text-sm text-[#14212B]">{mtg.purpose}</p>
                  <p className="mt-0.5 text-xs text-[#4A5B68]">
                    {mtg.requesterName}
                    {mtg.organization ? ` · ${mtg.organization}` : ''} · {mtg.meetingMode}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Inspector Panel */}
        <div className="border border-[#E5E0D5] bg-white p-6 lg:col-span-5">
          {selectedMeeting ? (
            <div className="space-y-4">
              <div className="border-b border-[#E5E0D5] pb-3">
                <p className="font-mono text-xs text-[#0F5C5E]">
                  {selectedMeeting.referenceCode}
                </p>
                <h2 className="mt-1 font-serif text-xl font-medium text-[#14212B]">
                  {selectedMeeting.purpose}
                </h2>
                <p className="mt-1 text-xs text-[#4A5B68]">
                  {selectedMeeting.requesterName} ({selectedMeeting.requesterEmail})
                  {selectedMeeting.phone ? ` · ${selectedMeeting.phone}` : ''}
                </p>
              </div>

              <p className="text-sm leading-relaxed text-[#4A5B68]">{selectedMeeting.message}</p>

              <div className="border-t border-[#E5E0D5] pt-3">
                <p className="text-xs font-medium text-[#14212B]">
                  Preferred Time Windows ({selectedMeeting.timezone})
                </p>
                <ul className="mt-2 space-y-1 font-mono text-xs tabular-nums text-[#4A5B68]">
                  {selectedMeeting.preferredSlots.map((s, idx) => (
                    <li key={idx}>
                      {s.date} · {s.startTime} – {s.endTime}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-3 text-xs text-[#4A5B68]">
                <strong className="text-[#14212B]">Routing Log:</strong>{' '}
                {selectedMeeting.notificationLog}
                {selectedMeeting.notificationStatus !== 'sent' &&
                  canPerformRoleAction(userRole, 'meetings:manage') && (
                    <div className="mt-2">
                      <button
                        type="button"
                        disabled={retryingEmail}
                        onClick={onRetryNotification}
                        className="border border-[#0F5C5E] bg-white px-3 py-1 text-xs font-medium text-[#0F5C5E] hover:bg-[#0F5C5E]/5 disabled:opacity-60"
                      >
                        {retryingEmail ? 'Retrying...' : 'Retry Email Notification'}
                      </button>
                    </div>
                  )}
              </div>

              {canPerformRoleAction(userRole, 'meetings:manage') && (
                <div className="space-y-3 border-t border-[#E5E0D5] pt-4">
                  <div>
                    <label
                      htmlFor="mtg-status-select"
                      className="block text-xs font-medium text-[#14212B]"
                    >
                      Request Status
                    </label>
                    <select
                      id="mtg-status-select"
                      value={meetingStatusDraft}
                      onChange={(e) => setMeetingStatusDraft(e.target.value as MeetingStatus)}
                      className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                    >
                      {MEETING_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="mtg-notes" className="block text-xs font-medium text-[#14212B]">
                      Internal Office Notes
                    </label>
                    <textarea
                      id="mtg-notes"
                      rows={3}
                      value={meetingNoteDraft}
                      onChange={(e) => setMeetingNoteDraft(e.target.value)}
                      className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onSaveMeetingUpdate}
                    className="bg-[#0F5C5E] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B4648]"
                  >
                    Save Status &amp; Notes
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#4A5B68]">
              Select a meeting request from the queue to review requester details, preferred slots,
              routing status, and internal notes.
            </p>
          )}
        </div>
      </div>

      {/* General Enquiries Table */}
      <div className="border border-[#E5E0D5] bg-white">
        <div className="border-b border-[#E5E0D5] px-5 py-3.5 text-xs font-medium text-[#4A5B68]">
          General Enquiries ({enquiries.length})
        </div>
        <div className="divide-y divide-[#E5E0D5]">
          {enquiries.map((enq) => (
            <div key={enq.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-[#0F5C5E]">{enq.referenceCode}</span>
                <span className="font-medium text-[#14212B]">{enq.status}</span>
              </div>
              <p className="mt-1 font-medium text-sm text-[#14212B]">{enq.subject}</p>
              <p className="mt-0.5 text-xs text-[#4A5B68]">
                {enq.name} ({enq.email}) {enq.organization ? `· ${enq.organization}` : ''}
              </p>
              <p className="mt-2 text-xs text-[#4A5B68]">{enq.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
