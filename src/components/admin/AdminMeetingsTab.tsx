import { useState } from 'react';
import { Trash2 } from 'lucide-react';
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

const ENQUIRY_STATUSES: Array<EnquiryRecord['status']> = [
  'New',
  'In Review',
  'Responded',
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
  onDeleteMeeting,
  onSaveEnquiryUpdate,
  onDeleteEnquiry,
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
  onSaveMeetingUpdate: (options?: { notifyRequester: boolean; requesterMessage: string }) => void;
  onRetryNotification: () => void;
  onDeleteMeeting: (mtg: MeetingRequestRecord) => Promise<void>;
  onSaveEnquiryUpdate: (
    enq: EnquiryRecord,
    payload: { status: EnquiryRecord['status']; internalNotes: string }
  ) => Promise<EnquiryRecord | null>;
  onDeleteEnquiry: (enq: EnquiryRecord) => Promise<void>;
}) {
  const canManage = canPerformRoleAction(userRole, 'meetings:manage');
  const [confirmDeleteMeetingId, setConfirmDeleteMeetingId] = useState<string | null>(null);
  const [deletingMeeting, setDeletingMeeting] = useState(false);
  const [notifyRequester, setNotifyRequester] = useState(false);
  const [requesterMessage, setRequesterMessage] = useState('');

  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState('');
  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryRecord | null>(null);
  const [enquiryStatusDraft, setEnquiryStatusDraft] = useState<EnquiryRecord['status']>('New');
  const [enquiryNoteDraft, setEnquiryNoteDraft] = useState('');
  const [savingEnquiry, setSavingEnquiry] = useState(false);
  const [confirmDeleteEnquiryId, setConfirmDeleteEnquiryId] = useState<string | null>(null);
  const [deletingEnquiry, setDeletingEnquiry] = useState(false);

  const filteredMeetings = meetingStatusFilter
    ? meetings.filter((m) => m.status === meetingStatusFilter)
    : meetings;

  const filteredEnquiries = enquiryStatusFilter
    ? enquiries.filter((e) => e.status === enquiryStatusFilter)
    : enquiries;

  const handleSelectEnquiry = (enq: EnquiryRecord) => {
    setSelectedEnquiry(enq);
    setEnquiryStatusDraft(enq.status);
    setEnquiryNoteDraft(enq.internalNotes || '');
    setConfirmDeleteEnquiryId(null);
  };

  const handleSaveEnquiry = async () => {
    if (!selectedEnquiry) return;
    setSavingEnquiry(true);
    try {
      const updated = await onSaveEnquiryUpdate(selectedEnquiry, {
        status: enquiryStatusDraft,
        internalNotes: enquiryNoteDraft,
      });
      if (updated) {
        setSelectedEnquiry(updated);
      }
    } finally {
      setSavingEnquiry(false);
    }
  };

  const handleConfirmDeleteMeeting = async (mtg: MeetingRequestRecord) => {
    setDeletingMeeting(true);
    try {
      await onDeleteMeeting(mtg);
      setConfirmDeleteMeetingId(null);
    } finally {
      setDeletingMeeting(false);
    }
  };

  const handleConfirmDeleteEnquiry = async (enq: EnquiryRecord) => {
    setDeletingEnquiry(true);
    try {
      await onDeleteEnquiry(enq);
      if (selectedEnquiry?.id === enq.id) {
        setSelectedEnquiry(null);
      }
      setConfirmDeleteEnquiryId(null);
    } finally {
      setDeletingEnquiry(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium text-[#14212B]">
            Meeting Requests &amp; Enquiries
          </h1>
          <p className="mt-1 text-sm text-[#4A5B68]">
            Confidential queue for PA / Approver and Admin roles. Mark Confirmed only after explicit
            office confirmation.
          </p>
        </div>
        <select
          aria-label="Filter meeting requests by status"
          value={meetingStatusFilter}
          onChange={(e) => setMeetingStatusFilter(e.target.value)}
          className="border border-[#E5E0D5] bg-white px-3 py-2 text-xs text-[#14212B]"
        >
          <option value="">All meeting statuses</option>
          {MEETING_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Incoming Time-Slot Requests */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="border border-[#E5E0D5] bg-white lg:col-span-7">
          <div className="border-b border-[#E5E0D5] px-5 py-3.5 text-xs font-medium text-[#4A5B68]">
            Incoming Time-Slot Requests ({filteredMeetings.length})
          </div>
          <div className="divide-y divide-[#E5E0D5]">
            {filteredMeetings.length === 0 ? (
              <p className="p-6 text-sm text-[#4A5B68]">No meeting requests found.</p>
            ) : (
              filteredMeetings.map((mtg) => (
                <button
                  key={mtg.id}
                  type="button"
                  onClick={() => {
                    onSelectMeeting(mtg);
                    setConfirmDeleteMeetingId(null);
                    setNotifyRequester(false);
                    setRequesterMessage('');
                  }}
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
                  <p className="mt-1 text-sm font-medium text-[#14212B]">{mtg.purpose}</p>
                  <p className="mt-0.5 text-xs text-[#4A5B68]">
                    {mtg.requesterName}
                    {mtg.organization ? ` · ${mtg.organization}` : ''} · {mtg.meetingMode}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Meeting Inspector Panel */}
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
                {(selectedMeeting.organization || selectedMeeting.designation) && (
                  <p className="mt-0.5 text-xs text-[#4A5B68]">
                    {[selectedMeeting.designation, selectedMeeting.organization]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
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
                {selectedMeeting.alternativeAvailability && (
                  <p className="mt-2 text-xs text-[#4A5B68]">
                    Alternative: {selectedMeeting.alternativeAvailability}
                  </p>
                )}
              </div>

              <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-3 text-xs text-[#4A5B68]">
                <strong className="text-[#14212B]">Routing Log:</strong>{' '}
                {selectedMeeting.notificationLog}
                {selectedMeeting.notificationStatus !== 'sent' && canManage && (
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

              {canManage && (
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
                      onChange={(e) => {
                        const next = e.target.value as MeetingStatus;
                        setMeetingStatusDraft(next);
                        if (
                          ['Confirmed', 'Declined', 'Proposed', 'More Information Required'].includes(
                            next
                          )
                        ) {
                          setNotifyRequester(true);
                        }
                      }}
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
                      Internal Office Notes (private)
                    </label>
                    <textarea
                      id="mtg-notes"
                      rows={3}
                      value={meetingNoteDraft}
                      onChange={(e) => setMeetingNoteDraft(e.target.value)}
                      className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-2 border border-[#E5E0D5] bg-[#FBF9F4] p-3">
                    <label className="flex items-center gap-2 text-xs font-medium text-[#14212B]">
                      <input
                        type="checkbox"
                        checked={notifyRequester}
                        onChange={(e) => setNotifyRequester(e.target.checked)}
                      />
                      <span>Email requester about this status update</span>
                    </label>
                    {notifyRequester && (
                      <textarea
                        aria-label="Optional message to requester"
                        rows={2}
                        placeholder="Optional message included in the email (e.g. Zoom link, venue, or alternative slot)..."
                        value={requesterMessage}
                        onChange={(e) => setRequesterMessage(e.target.value)}
                        className="w-full border border-[#E5E0D5] bg-white px-3 py-2 text-xs"
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSaveMeetingUpdate({ notifyRequester, requesterMessage });
                        setRequesterMessage('');
                        setNotifyRequester(false);
                      }}
                      className="bg-[#0F5C5E] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B4648]"
                    >
                      {notifyRequester ? 'Save & Email Requester' : 'Save Status & Notes'}
                    </button>

                    {confirmDeleteMeetingId === selectedMeeting.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingMeeting}
                          onClick={() => handleConfirmDeleteMeeting(selectedMeeting)}
                          className="bg-[#B91C1C] px-3 py-2 text-xs font-medium text-white hover:bg-[#991B1B] disabled:opacity-60"
                        >
                          {deletingMeeting ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingMeeting}
                          onClick={() => setConfirmDeleteMeetingId(null)}
                          className="border border-[#E5E0D5] bg-white px-2.5 py-2 text-xs text-[#4A5B68]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMeetingId(selectedMeeting.id)}
                        className="inline-flex items-center gap-1 border border-[#B91C1C]/30 bg-white px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#B91C1C]/5"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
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

      {/* General Enquiries Queue + Inspector */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl font-medium text-[#14212B]">General Enquiries</h2>
          <select
            aria-label="Filter enquiries by status"
            value={enquiryStatusFilter}
            onChange={(e) => setEnquiryStatusFilter(e.target.value)}
            className="border border-[#E5E0D5] bg-white px-3 py-2 text-xs text-[#14212B]"
          >
            <option value="">All enquiry statuses</option>
            {ENQUIRY_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="border border-[#E5E0D5] bg-white lg:col-span-7">
            <div className="border-b border-[#E5E0D5] px-5 py-3.5 text-xs font-medium text-[#4A5B68]">
              Incoming General Enquiries ({filteredEnquiries.length})
            </div>
            <div className="divide-y divide-[#E5E0D5]">
              {filteredEnquiries.length === 0 ? (
                <p className="p-6 text-sm text-[#4A5B68]">No general enquiries found.</p>
              ) : (
                filteredEnquiries.map((enq) => (
                  <button
                    key={enq.id}
                    type="button"
                    onClick={() => handleSelectEnquiry(enq)}
                    className={`block w-full px-5 py-4 text-left transition-colors ${
                      selectedEnquiry?.id === enq.id ? 'bg-[#F2EFE8]' : 'hover:bg-[#FBF9F4]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-medium text-[#0F5C5E]">
                        {enq.referenceCode}
                      </span>
                      <span className="font-medium text-[#14212B]">{enq.status}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#14212B]">{enq.subject}</p>
                    <p className="mt-0.5 text-xs text-[#4A5B68]">
                      {enq.name} ({enq.email})
                      {enq.organization ? ` · ${enq.organization}` : ''}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="border border-[#E5E0D5] bg-white p-6 lg:col-span-5">
            {selectedEnquiry ? (
              <div className="space-y-4">
                <div className="border-b border-[#E5E0D5] pb-3">
                  <p className="font-mono text-xs text-[#0F5C5E]">
                    {selectedEnquiry.referenceCode}
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-medium text-[#14212B]">
                    {selectedEnquiry.subject}
                  </h3>
                  <p className="mt-1 text-xs text-[#4A5B68]">
                    {selectedEnquiry.name} ({selectedEnquiry.email})
                    {selectedEnquiry.organization ? ` · ${selectedEnquiry.organization}` : ''}
                  </p>
                </div>

                <p className="text-sm leading-relaxed text-[#4A5B68]">{selectedEnquiry.message}</p>

                {canManage && (
                  <div className="space-y-3 border-t border-[#E5E0D5] pt-4">
                    <div>
                      <label
                        htmlFor="enq-status-select"
                        className="block text-xs font-medium text-[#14212B]"
                      >
                        Enquiry Status
                      </label>
                      <select
                        id="enq-status-select"
                        value={enquiryStatusDraft}
                        onChange={(e) =>
                          setEnquiryStatusDraft(e.target.value as EnquiryRecord['status'])
                        }
                        className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                      >
                        {ENQUIRY_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="enq-notes"
                        className="block text-xs font-medium text-[#14212B]"
                      >
                        Internal Office Notes
                      </label>
                      <textarea
                        id="enq-notes"
                        rows={3}
                        value={enquiryNoteDraft}
                        onChange={(e) => setEnquiryNoteDraft(e.target.value)}
                        className="mt-1 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={savingEnquiry}
                        onClick={handleSaveEnquiry}
                        className="bg-[#0F5C5E] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B4648] disabled:opacity-60"
                      >
                        {savingEnquiry ? 'Saving...' : 'Save Status & Notes'}
                      </button>

                      {confirmDeleteEnquiryId === selectedEnquiry.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingEnquiry}
                            onClick={() => handleConfirmDeleteEnquiry(selectedEnquiry)}
                            className="bg-[#B91C1C] px-3 py-2 text-xs font-medium text-white hover:bg-[#991B1B] disabled:opacity-60"
                          >
                            {deletingEnquiry ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingEnquiry}
                            onClick={() => setConfirmDeleteEnquiryId(null)}
                            className="border border-[#E5E0D5] bg-white px-2.5 py-2 text-xs text-[#4A5B68]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEnquiryId(selectedEnquiry.id)}
                          className="inline-flex items-center gap-1 border border-[#B91C1C]/30 bg-white px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#B91C1C]/5"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#4A5B68]">
                Select a general enquiry from the list to inspect sender details, update triage
                status, or record internal notes.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
