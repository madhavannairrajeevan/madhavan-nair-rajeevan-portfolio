import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { TurnstileWidget } from '../TurnstileWidget';
import { api, ApiError } from '../../lib/api';
import { validateMeetingRequest } from '../../shared/validation';
import type { MeetingMode, PreferredSlot } from '../../shared/types';

export interface ConnectReceipt {
  type: 'meeting' | 'enquiry';
  referenceCode: string;
  status: string;
  acknowledgement: string;
}

const DEFAULT_SLOT: PreferredSlot = {
  date: '2026-12-22',
  startTime: '10:30',
  endTime: '11:00',
  timezone: 'Asia/Kolkata',
};

const INPUT_CLASS =
  'mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:bg-white focus:outline-none';

export function MeetingRequestForm({
  onSuccess,
}: {
  onSuccess: (receipt: ConnectReceipt) => void;
}) {
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organization, setOrganization] = useState('');
  const [designation, setDesignation] = useState('');
  const [purpose, setPurpose] = useState('');
  const [message, setMessage] = useState('');
  const [meetingMode, setMeetingMode] = useState<MeetingMode>('online');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [preferredSlots, setPreferredSlots] = useState<PreferredSlot[]>([{ ...DEFAULT_SLOT }]);
  const [alternativeAvailability, setAlternativeAvailability] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const updateSlot = (index: number, patch: Partial<PreferredSlot>) => {
    setPreferredSlots((prev) =>
      prev.map((slot, idx) => (idx === index ? { ...slot, ...patch } : slot))
    );
  };

  const addSlot = () => {
    if (preferredSlots.length >= 3) return;
    setPreferredSlots((prev) => [...prev, { ...DEFAULT_SLOT, timezone }]);
  };

  const removeSlot = (index: number) => {
    if (preferredSlots.length <= 1) return;
    setPreferredSlots((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleMeetingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload = {
      requesterName,
      requesterEmail,
      phone,
      organization,
      designation,
      purpose,
      message,
      preferredSlots: preferredSlots.map((s) => ({ ...s, timezone })),
      alternativeAvailability,
      meetingMode,
      timezone,
      consentAccepted,
      websiteHoneypot,
    };

    const check = validateMeetingRequest(payload);
    if (!check.valid) {
      setFieldErrors(check.errors);
      setFormError('Please correct the highlighted fields before submitting.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await api.submitMeetingRequest({ ...payload, turnstileToken });
      onSuccess({
        type: 'meeting',
        referenceCode: res.referenceCode,
        status: res.status,
        acknowledgement: res.acknowledgement,
      });
      setTurnstileReset((n) => n + 1);
    } catch (err) {
      setTurnstileReset((n) => n + 1);
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setFormError('Unable to submit meeting request right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleMeetingSubmit}
      noValidate
      className="mt-6 border border-[#E5E0D5] bg-white p-6 sm:p-8"
    >
      <div className="border border-[#E5E0D5] bg-[#FBF9F4] p-4 text-xs leading-relaxed text-[#4A5B68]">
        <strong className="font-semibold text-[#14212B]">Important notice:</strong> Submitting
        this form records a meeting request with the Vice Chancellor’s Office and does{' '}
        <strong className="font-semibold text-[#14212B]">not</strong> automatically confirm an
        appointment. The Personal Assistant or office coordinator will review availability and
        respond directly to confirm or propose an alternative time.
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-5 border border-[#B91C1C]/35 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          {formError}
        </div>
      )}

      {/* Honeypot field */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="website-field">Website</label>
        <input
          id="website-field"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteHoneypot}
          onChange={(e) => setWebsiteHoneypot(e.target.value)}
        />
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="mtg-name" className="block text-xs font-medium text-[#14212B]">
            Full Name *
          </label>
          <input
            id="mtg-name"
            type="text"
            required
            value={requesterName}
            onChange={(e) => setRequesterName(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.requesterName && (
            <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.requesterName}</p>
          )}
        </div>

        <div>
          <label htmlFor="mtg-email" className="block text-xs font-medium text-[#14212B]">
            Email Address *
          </label>
          <input
            id="mtg-email"
            type="email"
            required
            value={requesterEmail}
            onChange={(e) => setRequesterEmail(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.requesterEmail && (
            <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.requesterEmail}</p>
          )}
        </div>

        <div>
          <label htmlFor="mtg-phone" className="block text-xs font-medium text-[#14212B]">
            Phone Number (Optional)
          </label>
          <input
            id="mtg-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98450 00000"
            className={INPUT_CLASS}
          />
          {fieldErrors.phone && (
            <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.phone}</p>
          )}
        </div>

        <div>
          <label htmlFor="mtg-org" className="block text-xs font-medium text-[#14212B]">
            Organization / Institution
          </label>
          <input
            id="mtg-org"
            type="text"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="mtg-role" className="block text-xs font-medium text-[#14212B]">
            Designation / Role
          </label>
          <input
            id="mtg-role"
            type="text"
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="mtg-mode" className="block text-xs font-medium text-[#14212B]">
            Preferred Meeting Mode *
          </label>
          <select
            id="mtg-mode"
            value={meetingMode}
            onChange={(e) => setMeetingMode(e.target.value as MeetingMode)}
            className={INPUT_CLASS}
          >
            <option value="online">Online (Video Call)</option>
            <option value="in_person">In-Person (Bengaluru Office)</option>
            <option value="phone">Phone Call</option>
          </select>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="mtg-purpose" className="block text-xs font-medium text-[#14212B]">
          Purpose of Meeting *
        </label>
        <input
          id="mtg-purpose"
          type="text"
          required
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="e.g. Research collaboration, Keynote invitation, Academic consultation"
          className={INPUT_CLASS}
        />
        {fieldErrors.purpose && (
          <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.purpose}</p>
        )}
      </div>

      <div className="mt-5">
        <label htmlFor="mtg-message" className="block text-xs font-medium text-[#14212B]">
          Agenda &amp; Background Context *
        </label>
        <textarea
          id="mtg-message"
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share a concise summary of the topics to be discussed..."
          className={INPUT_CLASS}
        />
        {fieldErrors.message && (
          <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.message}</p>
        )}
      </div>

      {/* Preferred Time Windows */}
      <div className="mt-6 border-t border-[#E5E0D5] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-medium text-[#14212B]">
              Preferred Time Windows *
            </h2>
            <p className="text-xs text-[#4A5B68]">
              Suggest up to 3 preferred slots (indicative only, not a confirmed booking).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="mtg-tz" className="text-xs text-[#4A5B68]">
              Time zone:
            </label>
            <select
              id="mtg-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="border border-[#E5E0D5] bg-[#FBF9F4] px-2.5 py-1.5 font-mono text-xs text-[#14212B]"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC</option>
              <option value="Europe/London">Europe/London</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Asia/Singapore">Asia/Singapore</option>
            </select>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {preferredSlots.map((slot, index) => (
            <div
              key={index}
              className="grid gap-3 border border-[#E5E0D5] bg-[#FBF9F4] p-3.5 sm:grid-cols-12 sm:items-end"
            >
              <div className="sm:col-span-5">
                <label
                  htmlFor={`slot-date-${index}`}
                  className="block text-xs text-[#4A5B68]"
                >
                  Preferred Date
                </label>
                <input
                  id={`slot-date-${index}`}
                  type="date"
                  value={slot.date}
                  onChange={(e) => updateSlot(index, { date: e.target.value })}
                  className="mt-1 w-full border border-[#E5E0D5] bg-white px-2.5 py-2 font-mono text-xs text-[#14212B]"
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor={`slot-start-${index}`}
                  className="block text-xs text-[#4A5B68]"
                >
                  Start
                </label>
                <input
                  id={`slot-start-${index}`}
                  type="time"
                  value={slot.startTime}
                  onChange={(e) => updateSlot(index, { startTime: e.target.value })}
                  className="mt-1 w-full border border-[#E5E0D5] bg-white px-2.5 py-2 font-mono text-xs text-[#14212B]"
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor={`slot-end-${index}`}
                  className="block text-xs text-[#4A5B68]"
                >
                  End
                </label>
                <input
                  id={`slot-end-${index}`}
                  type="time"
                  value={slot.endTime}
                  onChange={(e) => updateSlot(index, { endTime: e.target.value })}
                  className="mt-1 w-full border border-[#E5E0D5] bg-white px-2.5 py-2 font-mono text-xs text-[#14212B]"
                />
              </div>
              <div className="flex justify-end sm:col-span-1">
                {preferredSlots.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSlot(index)}
                    aria-label={`Remove preferred slot ${index + 1}`}
                    className="inline-flex h-9 w-9 items-center justify-center border border-[#E5E0D5] bg-white text-[#4A5B68] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {fieldErrors.preferredSlots && (
          <p className="mt-2 text-xs text-[#B91C1C]">{fieldErrors.preferredSlots}</p>
        )}

        {preferredSlots.length < 3 && (
          <button
            type="button"
            onClick={addSlot}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5C5E] hover:underline"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add alternative time window</span>
          </button>
        )}

        <div className="mt-4">
          <label htmlFor="mtg-alt" className="block text-xs font-medium text-[#14212B]">
            Alternative Availability Notes (Optional)
          </label>
          <input
            id="mtg-alt"
            type="text"
            value={alternativeAvailability}
            onChange={(e) => setAlternativeAvailability(e.target.value)}
            placeholder="e.g. Available weekday afternoons IST"
            className="mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2 text-sm text-[#14212B]"
          />
        </div>
      </div>

      {/* Privacy Consent */}
      <div className="mt-6 border-t border-[#E5E0D5] pt-5">
        <label className="flex items-start gap-3 text-xs leading-relaxed text-[#4A5B68]">
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#0F5C5E]"
          />
          <span>
            I acknowledge the Privacy Notice and consent to the Vice Chancellor’s Office storing
            and reviewing these contact and scheduling details solely to process and respond to my
            meeting request. *
          </span>
        </label>
        {fieldErrors.consentAccepted && (
          <p className="mt-1.5 text-xs text-[#B91C1C]">{fieldErrors.consentAccepted}</p>
        )}
      </div>

      <TurnstileWidget onToken={setTurnstileToken} resetSignal={turnstileReset} />

      <div className="mt-7">
        <button
          type="submit"
          disabled={submitting}
          className="bg-[#0F5C5E] px-6 py-3 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#0B4648] disabled:opacity-60"
        >
          {submitting ? 'Submitting request...' : 'Submit Meeting Request'}
        </button>
      </div>
    </form>
  );
}
