import React, { useState } from 'react';
import { api, ApiError } from '../../lib/api';
import { validateEnquiry } from '../../shared/validation';
import type { ConnectReceipt } from './MeetingRequestForm';

const INPUT_CLASS =
  'mt-1.5 w-full border border-[#E5E0D5] bg-[#FBF9F4] px-3 py-2.5 text-sm text-[#14212B] focus:border-[#0F5C5E] focus:bg-white focus:outline-none';

export type FeedbackKind = 'Feedback' | 'Comment' | 'Question';

export function FeedbackForm({
  onSuccess,
}: {
  onSuccess: (receipt: ConnectReceipt) => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [feedbackType, setFeedbackType] = useState<FeedbackKind>('Feedback');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload = {
      name,
      email,
      subject: `Feedback & Questions — ${feedbackType}`,
      message,
      consentAccepted: consent,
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
      const res = await api.submitEnquiry(payload);
      onSuccess({
        type: 'feedback',
        referenceCode: res.referenceCode,
        status: res.status,
        acknowledgement: res.acknowledgement,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setFormError('Unable to submit feedback or question. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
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
        <label htmlFor="fb-website-field">Website</label>
        <input
          id="fb-website-field"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteHoneypot}
          onChange={(e) => setWebsiteHoneypot(e.target.value)}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="fb-name" className="block text-xs font-medium text-[#14212B]">
            Full Name *
          </label>
          <input
            id="fb-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.name && (
            <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.name}</p>
          )}
        </div>
        <div>
          <label htmlFor="fb-email" className="block text-xs font-medium text-[#14212B]">
            Email Address *
          </label>
          <input
            id="fb-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT_CLASS}
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-[#B91C1C]">{fieldErrors.email}</p>
          )}
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="fb-type" className="block text-xs font-medium text-[#14212B]">
          Type *
        </label>
        <select
          id="fb-type"
          value={feedbackType}
          onChange={(e) => setFeedbackType(e.target.value as FeedbackKind)}
          className={INPUT_CLASS}
        >
          <option value="Feedback">Feedback</option>
          <option value="Comment">Comment</option>
          <option value="Question">Question</option>
        </select>
      </div>

      <div className="mt-5">
        <label htmlFor="fb-msg" className="block text-xs font-medium text-[#14212B]">
          Message *
        </label>
        <textarea
          id="fb-msg"
          rows={5}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share your feedback, comment, or scientific/public question..."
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
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#0F5C5E]"
          />
          <span>
            I consent to the Office of Dr. Madhavan Nair Rajeevan reviewing my feedback, comment,
            or question for correspondence purposes. *
          </span>
        </label>
        {fieldErrors.consentAccepted && (
          <p className="mt-1.5 text-xs text-[#B91C1C]">{fieldErrors.consentAccepted}</p>
        )}
      </div>

      <div className="mt-7">
        <button
          type="submit"
          disabled={submitting}
          className="bg-[#0F5C5E] px-6 py-3 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0B4648] disabled:opacity-60"
        >
          {submitting ? 'Submitting...' : 'Submit Feedback / Question'}
        </button>
      </div>
    </form>
  );
}
