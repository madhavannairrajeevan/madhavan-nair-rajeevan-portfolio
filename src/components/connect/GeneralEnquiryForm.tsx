import React, { useState } from 'react';
import { TurnstileWidget } from '../TurnstileWidget';
import { api, ApiError } from '../../lib/api';
import { validateEnquiry } from '../../shared/validation';
import type { ConnectReceipt } from './MeetingRequestForm';

const INPUT_CLASS =
  'mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B]';

export function GeneralEnquiryForm({
  onSuccess,
}: {
  onSuccess: (receipt: ConnectReceipt) => void;
}) {
  const [enqName, setEnqName] = useState('');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqOrg, setEnqOrg] = useState('');
  const [enqSubject, setEnqSubject] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqConsent, setEnqConsent] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload = {
      name: enqName,
      email: enqEmail,
      organization: enqOrg,
      subject: enqSubject,
      message: enqMessage,
      consentAccepted: enqConsent,
      websiteHoneypot,
    };

    const check = validateEnquiry(payload);
    if (!check.valid) {
      setFieldErrors(check.errors);
      setFormError('Please complete all required fields before sending.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await api.submitEnquiry({ ...payload, turnstileToken });
      onSuccess({
        type: 'enquiry',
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
        setFormError('Unable to submit enquiry. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleEnquirySubmit}
      noValidate
      className="mt-6 border border-[#E5E0D5] bg-white p-6 sm:p-8"
    >
      {formError && (
        <div
          role="alert"
          className="mb-5 border border-[#B91C1C]/35 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          {formError}
        </div>
      )}

      {/* Honeypot field */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="enq-website-field">Website</label>
        <input
          id="enq-website-field"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteHoneypot}
          onChange={(e) => setWebsiteHoneypot(e.target.value)}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="enq-name" className="block text-xs font-medium text-[#14212B]">
            Full Name *
          </label>
          <input
            id="enq-name"
            type="text"
            required
            value={enqName}
            onChange={(e) => setEnqName(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.name && (
            <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.name}</p>
          )}
        </div>
        <div>
          <label htmlFor="enq-email" className="block text-xs font-medium text-[#14212B]">
            Email Address *
          </label>
          <input
            id="enq-email"
            type="email"
            required
            value={enqEmail}
            onChange={(e) => setEnqEmail(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.email}</p>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="enq-org" className="block text-xs font-medium text-[#14212B]">
            Organization / Institution
          </label>
          <input
            id="enq-org"
            type="text"
            value={enqOrg}
            onChange={(e) => setEnqOrg(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="enq-subject" className="block text-xs font-medium text-[#14212B]">
            Subject *
          </label>
          <input
            id="enq-subject"
            type="text"
            required
            value={enqSubject}
            onChange={(e) => setEnqSubject(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.subject && (
            <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.subject}</p>
          )}
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="enq-msg" className="block text-xs font-medium text-[#14212B]">
          Message *
        </label>
        <textarea
          id="enq-msg"
          rows={5}
          required
          value={enqMessage}
          onChange={(e) => setEnqMessage(e.target.value)}
          className={INPUT_CLASS}
        />
        {fieldErrors.message && (
          <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.message}</p>
        )}
      </div>

      <div className="mt-6 border-t border-[#E5E0D5] pt-5">
        <label className="flex items-start gap-3 text-xs leading-relaxed text-[#4A5B68]">
          <input
            type="checkbox"
            checked={enqConsent}
            onChange={(e) => setEnqConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#0F5C5E]"
          />
          <span>
            I consent to the Office of Dr. Madhavan Nair Rajeevan processing my enquiry details
            solely for correspondence purposes. *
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
          className="bg-[#0F5C5E] px-6 py-3 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0B4648] disabled:opacity-60"
        >
          {submitting ? 'Sending enquiry...' : 'Send General Enquiry'}
        </button>
      </div>
    </form>
  );
}
