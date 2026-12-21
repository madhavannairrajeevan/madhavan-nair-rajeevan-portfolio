import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import type {
  EnquiryRecord,
  MeetingRequestRecord,
  NotificationStatus,
  RoutingSettings,
} from '../src/shared/types.ts';

export interface NotificationResult {
  routedRecipient: string;
  notificationStatus: NotificationStatus;
  notificationLog: string;
}

export interface EmailProviderSummary {
  provider: 'resend' | 'smtp_or_ses' | 'dashboard_queue_only';
  configured: boolean;
  fromAddress: string | null;
  hostOrEndpoint: string | null;
}

export function stripCrlf(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveRoutingRecipient(routing: RoutingSettings): string {
  if (routing.routingMode === 'VC_EMAIL') {
    return stripCrlf(routing.vcEmail);
  }
  return stripCrlf(routing.paEmail);
}

export function getEmailProviderSummary(): EmailProviderSummary {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || process.env.SMTP_FROM?.trim() || null;

  if (resendKey && fromAddress) {
    return {
      provider: 'resend',
      configured: true,
      fromAddress,
      hostOrEndpoint: 'https://api.resend.com/emails',
    };
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  if (smtpHost && fromAddress) {
    const port = process.env.SMTP_PORT?.trim() || '587';
    return {
      provider: 'smtp_or_ses',
      configured: true,
      fromAddress,
      hostOrEndpoint: `${smtpHost}:${port}`,
    };
  }

  return {
    provider: 'dashboard_queue_only',
    configured: false,
    fromAddress,
    hostOrEndpoint: smtpHost || null,
  };
}

interface OutboundEmailPayload {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

async function sendViaResend(payload: OutboundEmailPayload, fromAddress: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) throw new Error('RESEND_API_KEY is missing.');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [stripCrlf(payload.to)],
      subject: stripCrlf(payload.subject),
      text: payload.text,
      html: payload.html,
      ...(payload.replyTo ? { reply_to: stripCrlf(payload.replyTo) } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => res.statusText);
    throw new Error(`Resend API error (${res.status}): ${detail.slice(0, 200)}`);
  }
}

async function sendViaSmtp(payload: OutboundEmailPayload, fromAddress: string): Promise<void> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || '587');
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  if (!host) throw new Error('SMTP_HOST is missing.');

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
    connectionTimeout: 10000,
    greetingTimeout: 10000,
  });

  await transporter.sendMail({
    from: fromAddress,
    to: stripCrlf(payload.to),
    subject: stripCrlf(payload.subject),
    text: payload.text,
    html: payload.html,
    ...(payload.replyTo ? { replyTo: stripCrlf(payload.replyTo) } : {}),
  });
}

async function deliverEmail(payload: OutboundEmailPayload): Promise<{
  delivered: boolean;
  provider: EmailProviderSummary['provider'];
  error?: string;
}> {
  const summary = getEmailProviderSummary();
  if (!summary.configured || !summary.fromAddress) {
    return { delivered: false, provider: 'dashboard_queue_only' };
  }

  try {
    if (summary.provider === 'resend') {
      await sendViaResend(payload, summary.fromAddress);
    } else {
      await sendViaSmtp(payload, summary.fromAddress);
    }
    return { delivered: true, provider: summary.provider };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Email delivery error';
    return { delivered: false, provider: summary.provider, error: message };
  }
}

export async function dispatchMeetingNotification(
  request: Pick<
    MeetingRequestRecord,
    'referenceCode' | 'requesterName' | 'requesterEmail' | 'purpose' | 'meetingMode' | 'preferredSlots'
  >,
  routing: RoutingSettings
): Promise<NotificationResult> {
  const recipient = resolveRoutingRecipient(routing);

  if (!recipient) {
    return {
      routedRecipient:
        routing.routingMode === 'VC_EMAIL'
          ? 'VC Email Not Configured'
          : 'PA Email Not Configured',
      notificationStatus: 'logged_pending_smtp',
      notificationLog: `Request ${request.referenceCode} saved safely in dashboard. Configure the ${
        routing.routingMode === 'VC_EMAIL' ? 'VC' : 'PA'
      } recipient address in Super Admin Settings to enable live routing.`,
    };
  }

  const providerSummary = getEmailProviderSummary();
  if (!providerSummary.configured) {
    return {
      routedRecipient: recipient,
      notificationStatus: 'logged_pending_smtp',
      notificationLog: `Routed to ${recipient} (${routing.routingMode}). Saved safely in dashboard queue — configure RESEND_API_KEY or SMTP_HOST/SMTP_FROM in server secrets for live outbound delivery.`,
    };
  }

  const appUrl = (process.env.APP_URL || '').replace(/\/$/, '');
  const adminLink = appUrl ? `${appUrl}/admin` : '/admin';
  const slotsText = request.preferredSlots
    .map((s) => `${s.date} (${s.startTime}–${s.endTime} ${s.timezone})`)
    .join('; ');

  // 1. Internal Office Notification (PRD Section 6.5: minimal details + protected dashboard link)
  const internalDelivery = await deliverEmail({
    to: recipient,
    replyTo: request.requesterEmail,
    subject: `[Meeting Request ${request.referenceCode}] ${request.purpose}`,
    text: [
      `New Meeting Request received via Dr. Madhavan Nair Rajeevan's Portfolio`,
      `Reference Code: ${request.referenceCode}`,
      `Requester: ${request.requesterName} (${request.requesterEmail})`,
      `Purpose: ${request.purpose}`,
      `Meeting Mode: ${request.meetingMode}`,
      `Preferred Availability: ${slotsText}`,
      ``,
      `Review full details and update status in the protected Office CMS: ${adminLink}`,
    ].join('\n'),
    html: `
      <div style="font-family: Georgia, serif; color: #14212B; max-width: 600px;">
        <p style="font-size: 12px; color: #0F5C5E; letter-spacing: 0.04em;">OFFICE OF DR. MADHAVAN NAIR RAJEEVAN</p>
        <h2 style="margin: 8px 0 16px;">New Meeting Request — ${escapeHtml(request.referenceCode)}</h2>
        <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6;">
          <strong>Requester:</strong> ${escapeHtml(request.requesterName)} (${escapeHtml(request.requesterEmail)})<br/>
          <strong>Purpose:</strong> ${escapeHtml(request.purpose)}<br/>
          <strong>Mode:</strong> ${escapeHtml(request.meetingMode)}<br/>
          <strong>Preferred Slot(s):</strong> ${escapeHtml(slotsText)}
        </p>
        <p style="font-family: sans-serif; font-size: 13px; color: #4A5B68;">
          For full message context and status triage, sign in to the protected Office CMS dashboard:
          <a href="${escapeHtml(adminLink)}" style="color: #0F5C5E;">${escapeHtml(adminLink)}</a>
        </p>
      </div>
    `,
  });

  if (!internalDelivery.delivered) {
    return {
      routedRecipient: recipient,
      notificationStatus: 'failed',
      notificationLog: `Delivery via ${internalDelivery.provider} failed (${internalDelivery.error ?? 'unknown error'}). Request ${request.referenceCode} remains safely stored in the dashboard queue for retry.`,
    };
  }

  // 2. Requester Acknowledgement (PRD AC-14: explicitly states NOT yet a confirmed meeting)
  let ackNote = 'Requester acknowledgement disabled by office settings.';
  if (routing.acknowledgementEnabled) {
    const ackDelivery = await deliverEmail({
      to: request.requesterEmail,
      subject: `Meeting Request Received (${request.referenceCode}) — Office of Dr. M. N. Rajeevan`,
      text: [
        `Dear ${request.requesterName},`,
        ``,
        `Thank you for contacting the Office of Dr. Madhavan Nair Rajeevan.`,
        `Your meeting request (${request.referenceCode}) regarding "${request.purpose}" has been received and logged for review.`,
        ``,
        `Please note: Submitting a request does not constitute a confirmed appointment. The Vice Chancellor's office will review availability and contact you directly to confirm, propose an alternative slot, or follow up.`,
        ``,
        `Preferred availability recorded: ${slotsText}`,
      ].join('\n'),
      html: `
        <div style="font-family: Georgia, serif; color: #14212B; max-width: 600px;">
          <p style="font-size: 12px; color: #0F5C5E;">OFFICE OF DR. MADHAVAN NAIR RAJEEVAN</p>
          <h2 style="margin: 8px 0 16px;">Meeting Request Received — ${escapeHtml(request.referenceCode)}</h2>
          <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6;">
            Dear ${escapeHtml(request.requesterName)},<br/><br/>
            Your meeting request regarding <strong>${escapeHtml(request.purpose)}</strong> has been received by the Vice Chancellor’s office.
          </p>
          <p style="font-family: sans-serif; font-size: 13px; background: #FBF9F4; border: 1px solid #E5E0D5; padding: 12px; color: #14212B;">
            <strong>Important:</strong> Submitting this request is an enquiry only and is <strong>not yet a confirmed meeting</strong>. The office will review schedule availability and follow up directly.
          </p>
          <p style="font-family: sans-serif; font-size: 13px; color: #4A5B68;">
            Preferred slot(s) recorded: ${escapeHtml(slotsText)}
          </p>
        </div>
      `,
    });
    ackNote = ackDelivery.delivered
      ? `Acknowledgement delivered to ${request.requesterEmail}.`
      : `Internal alert sent, but requester acknowledgement failed (${ackDelivery.error ?? 'error'}).`;
  }

  return {
    routedRecipient: recipient,
    notificationStatus: 'sent',
    notificationLog: `Dispatched to ${recipient} (${routing.routingMode}) via ${internalDelivery.provider}. ${ackNote}`,
  };
}

export async function dispatchEnquiryNotification(
  enquiry: Pick<
    EnquiryRecord,
    'referenceCode' | 'name' | 'email' | 'organization' | 'subject' | 'message'
  >,
  routing: RoutingSettings
): Promise<NotificationResult> {
  const recipient = resolveRoutingRecipient(routing);

  if (!recipient) {
    return {
      routedRecipient:
        routing.routingMode === 'VC_EMAIL'
          ? 'VC Email Not Configured'
          : 'PA Email Not Configured',
      notificationStatus: 'logged_pending_smtp',
      notificationLog: `Enquiry ${enquiry.referenceCode} saved safely in dashboard. Configure the ${
        routing.routingMode === 'VC_EMAIL' ? 'VC' : 'PA'
      } recipient address in Super Admin Settings to enable live routing.`,
    };
  }

  const providerSummary = getEmailProviderSummary();
  if (!providerSummary.configured) {
    return {
      routedRecipient: recipient,
      notificationStatus: 'logged_pending_smtp',
      notificationLog: `Routed to ${recipient} (${routing.routingMode}). Saved safely in dashboard queue — configure RESEND_API_KEY or SMTP_HOST/SMTP_FROM in server secrets for live outbound delivery.`,
    };
  }

  const appUrl = (process.env.APP_URL || '').replace(/\/$/, '');
  const adminLink = appUrl ? `${appUrl}/admin` : '/admin';
  const isFeedback = enquiry.subject.startsWith('Feedback & Questions');
  const label = isFeedback ? 'Feedback & Question' : 'General Enquiry';
  const orgLine = enquiry.organization ? enquiry.organization.trim() : '';
  const cleanMessage = enquiry.message.trim();

  // 1. Internal Office Notification
  const internalDelivery = await deliverEmail({
    to: recipient,
    replyTo: enquiry.email,
    subject: `[${label} ${enquiry.referenceCode}] ${enquiry.subject}`,
    text: [
      `New ${label} received via Dr. Madhavan Nair Rajeevan's Portfolio`,
      `Reference Code: ${enquiry.referenceCode}`,
      `From: ${enquiry.name} (${enquiry.email})`,
      ...(orgLine ? [`Organization: ${orgLine}`] : []),
      `Subject: ${enquiry.subject}`,
      ``,
      `Message:`,
      cleanMessage,
      ``,
      `Review and respond in the protected Office CMS: ${adminLink}`,
    ].join('\n'),
    html: `
      <div style="font-family: Georgia, serif; color: #14212B; max-width: 600px;">
        <p style="font-size: 12px; color: #0F5C5E; letter-spacing: 0.04em;">OFFICE OF DR. MADHAVAN NAIR RAJEEVAN</p>
        <h2 style="margin: 8px 0 16px;">New ${escapeHtml(label)} — ${escapeHtml(enquiry.referenceCode)}</h2>
        <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6;">
          <strong>From:</strong> ${escapeHtml(enquiry.name)} (${escapeHtml(enquiry.email)})<br/>
          ${orgLine ? `<strong>Organization:</strong> ${escapeHtml(orgLine)}<br/>` : ''}
          <strong>Subject:</strong> ${escapeHtml(enquiry.subject)}
        </p>
        <div style="font-family: sans-serif; font-size: 14px; line-height: 1.6; background: #FBF9F4; border: 1px solid #E5E0D5; padding: 12px; margin: 16px 0;">
          ${escapeHtml(cleanMessage).replace(/\n/g, '<br/>')}
        </div>
        <p style="font-family: sans-serif; font-size: 13px; color: #4A5B68;">
          Reply directly to this email or triage in the protected Office CMS:
          <a href="${escapeHtml(adminLink)}" style="color: #0F5C5E;">${escapeHtml(adminLink)}</a>
        </p>
      </div>
    `,
  });

  if (!internalDelivery.delivered) {
    return {
      routedRecipient: recipient,
      notificationStatus: 'failed',
      notificationLog: `Delivery via ${internalDelivery.provider} failed (${internalDelivery.error ?? 'unknown error'}). ${label} ${enquiry.referenceCode} remains safely stored in the dashboard queue.`,
    };
  }

  // 2. Sender Acknowledgement
  let ackNote = 'Sender acknowledgement disabled by office settings.';
  if (routing.acknowledgementEnabled) {
    const ackDelivery = await deliverEmail({
      to: enquiry.email,
      subject: `${label} Received (${enquiry.referenceCode}) — Office of Dr. M. N. Rajeevan`,
      text: [
        `Dear ${enquiry.name},`,
        ``,
        `Thank you for contacting the Office of Dr. Madhavan Nair Rajeevan.`,
        `Your submission (${enquiry.referenceCode}) regarding "${enquiry.subject}" has been received and logged for review.`,
        ``,
        `With regards,`,
        `Office of Dr. Madhavan Nair Rajeevan`,
      ].join('\n'),
      html: `
        <div style="font-family: Georgia, serif; color: #14212B; max-width: 600px;">
          <p style="font-size: 12px; color: #0F5C5E;">OFFICE OF DR. MADHAVAN NAIR RAJEEVAN</p>
          <h2 style="margin: 8px 0 16px;">${escapeHtml(label)} Received — ${escapeHtml(enquiry.referenceCode)}</h2>
          <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6;">
            Dear ${escapeHtml(enquiry.name)},<br/><br/>
            Thank you for contacting the Office of Dr. Madhavan Nair Rajeevan. Your submission regarding <strong>${escapeHtml(enquiry.subject)}</strong> has been received and forwarded for review.
          </p>
          <p style="font-family: sans-serif; font-size: 13px; color: #4A5B68; margin-top: 20px;">
            With regards,<br/>Office of Dr. Madhavan Nair Rajeevan
          </p>
        </div>
      `,
    });
    ackNote = ackDelivery.delivered
      ? `Acknowledgement delivered to ${enquiry.email}.`
      : `Internal alert sent, but sender acknowledgement failed (${ackDelivery.error ?? 'error'}).`;
  }

  return {
    routedRecipient: recipient,
    notificationStatus: 'sent',
    notificationLog: `Dispatched to ${recipient} (${routing.routingMode}) via ${internalDelivery.provider}. ${ackNote}`,
  };
}

export async function sendMeetingStatusUpdateEmail(
  request: Pick<
    MeetingRequestRecord,
    'referenceCode' | 'requesterName' | 'requesterEmail' | 'purpose' | 'meetingMode' | 'preferredSlots'
  >,
  routing: RoutingSettings,
  newStatus: MeetingRequestRecord['status'],
  customNote?: string
): Promise<NotificationResult> {
  const summary = getEmailProviderSummary();
  if (!summary.configured) {
    return {
      routedRecipient: request.requesterEmail,
      notificationStatus: 'logged_pending_smtp',
      notificationLog: `Status updated to ${newStatus}. Configure RESEND_API_KEY + EMAIL_FROM to send status update emails.`,
    };
  }

  const officeReplyTo = resolveRoutingRecipient(routing) || undefined;
  const cleanNote = customNote ? customNote.trim().slice(0, 2000) : '';
  const slotsText = request.preferredSlots
    .map((s) => `${s.date} (${s.startTime}–${s.endTime} ${s.timezone})`)
    .join('; ');

  let subject = `Meeting Request Update (${request.referenceCode}) — ${newStatus}`;
  let lead = `Your meeting request (${request.referenceCode}) regarding "${request.purpose}" has been updated to: ${newStatus}.`;
  if (newStatus === 'Confirmed') {
    subject = `Meeting Confirmed (${request.referenceCode}) — Office of Dr. M. N. Rajeevan`;
    lead = `We are pleased to confirm your meeting request (${request.referenceCode}) regarding "${request.purpose}".`;
  } else if (newStatus === 'Declined') {
    subject = `Update on Meeting Request (${request.referenceCode}) — Office of Dr. M. N. Rajeevan`;
    lead = `Thank you for reaching out regarding "${request.purpose}". Unfortunately, we are unable to accommodate this meeting request (${request.referenceCode}) at this time.`;
  } else if (newStatus === 'Proposed') {
    subject = `Alternative Time Proposed (${request.referenceCode}) — Office of Dr. M. N. Rajeevan`;
    lead = `Regarding your meeting request (${request.referenceCode}) for "${request.purpose}", the office would like to propose an alternative time slot.`;
  } else if (newStatus === 'More Information Required') {
    subject = `More Information Requested (${request.referenceCode}) — Office of Dr. M. N. Rajeevan`;
    lead = `Before finalizing your meeting request (${request.referenceCode}) regarding "${request.purpose}", the office would appreciate a few additional details.`;
  }

  const textLines = [
    `Dear ${request.requesterName},`,
    ``,
    lead,
    ...(cleanNote ? [``, `Message from the Office:`, cleanNote] : []),
    ...(slotsText ? [``, `Recorded Time Slot(s): ${slotsText}`] : []),
    ``,
    `With regards,`,
    `Office of Dr. Madhavan Nair Rajeevan`,
  ];

  const html = `
    <div style="font-family: Georgia, serif; color: #14212B; max-width: 600px;">
      <p style="font-size: 12px; color: #0F5C5E; letter-spacing: 0.04em;">OFFICE OF DR. MADHAVAN NAIR RAJEEVAN</p>
      <h2 style="margin: 8px 0 16px;">${escapeHtml(newStatus)} — ${escapeHtml(request.referenceCode)}</h2>
      <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6;">
        Dear ${escapeHtml(request.requesterName)},<br/><br/>
        ${escapeHtml(lead)}
      </p>
      ${
        cleanNote
          ? `<div style="font-family: sans-serif; font-size: 14px; line-height: 1.6; background: #FBF9F4; border: 1px solid #E5E0D5; padding: 12px; margin: 16px 0;">
               <strong>Message from the Office:</strong><br/>
               ${escapeHtml(cleanNote).replace(/\n/g, '<br/>')}
             </div>`
          : ''
      }
      ${
        slotsText
          ? `<p style="font-family: sans-serif; font-size: 13px; color: #4A5B68;">
               <strong>Recorded Time Slot(s):</strong> ${escapeHtml(slotsText)}
             </p>`
          : ''
      }
      <p style="font-family: sans-serif; font-size: 13px; color: #4A5B68; margin-top: 20px;">
        With regards,<br/>Office of Dr. Madhavan Nair Rajeevan
      </p>
    </div>
  `;

  const delivery = await deliverEmail({
    to: request.requesterEmail,
    replyTo: officeReplyTo,
    subject,
    text: textLines.join('\n'),
    html,
  });

  if (!delivery.delivered) {
    return {
      routedRecipient: request.requesterEmail,
      notificationStatus: 'failed',
      notificationLog: `Status update email (${newStatus}) to ${request.requesterEmail} failed: ${delivery.error ?? 'Unknown error'}.`,
    };
  }

  return {
    routedRecipient: request.requesterEmail,
    notificationStatus: 'sent',
    notificationLog: `Status update email (${newStatus}) sent to ${request.requesterEmail} via ${delivery.provider}.`,
  };
}

export async function sendEnquiryResponseEmail(
  enquiry: Pick<EnquiryRecord, 'referenceCode' | 'name' | 'email' | 'subject'>,
  routing: RoutingSettings,
  newStatus: EnquiryRecord['status'],
  officeMessage?: string
): Promise<NotificationResult> {
  const summary = getEmailProviderSummary();
  if (!summary.configured) {
    return {
      routedRecipient: enquiry.email,
      notificationStatus: 'logged_pending_smtp',
      notificationLog: `Enquiry updated to ${newStatus}. Configure RESEND_API_KEY + EMAIL_FROM to send response emails.`,
    };
  }

  const officeReplyTo = resolveRoutingRecipient(routing) || undefined;
  const cleanNote = officeMessage ? officeMessage.trim().slice(0, 3000) : '';
  const subject = `Re: ${enquiry.subject} (${enquiry.referenceCode}) — Office of Dr. M. N. Rajeevan`;
  const lead = `Your enquiry (${enquiry.referenceCode}) regarding "${enquiry.subject}" has been updated to: ${newStatus}.`;

  const textLines = [
    `Dear ${enquiry.name},`,
    ``,
    lead,
    ...(cleanNote ? [``, `Response from the Office:`, cleanNote] : []),
    ``,
    `With regards,`,
    `Office of Dr. Madhavan Nair Rajeevan`,
  ];

  const html = `
    <div style="font-family: Georgia, serif; color: #14212B; max-width: 600px;">
      <p style="font-size: 12px; color: #0F5C5E; letter-spacing: 0.04em;">OFFICE OF DR. MADHAVAN NAIR RAJEEVAN</p>
      <h2 style="margin: 8px 0 16px;">${escapeHtml(newStatus)} — ${escapeHtml(enquiry.referenceCode)}</h2>
      <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6;">
        Dear ${escapeHtml(enquiry.name)},<br/><br/>
        ${escapeHtml(lead)}
      </p>
      ${
        cleanNote
          ? `<div style="font-family: sans-serif; font-size: 14px; line-height: 1.6; background: #FBF9F4; border: 1px solid #E5E0D5; padding: 12px; margin: 16px 0;">
               <strong>Response from the Office:</strong><br/>
               ${escapeHtml(cleanNote).replace(/\n/g, '<br/>')}
             </div>`
          : ''
      }
      <p style="font-family: sans-serif; font-size: 13px; color: #4A5B68; margin-top: 20px;">
        With regards,<br/>Office of Dr. Madhavan Nair Rajeevan
      </p>
    </div>
  `;

  const delivery = await deliverEmail({
    to: enquiry.email,
    replyTo: officeReplyTo,
    subject,
    text: textLines.join('\n'),
    html,
  });

  if (!delivery.delivered) {
    return {
      routedRecipient: enquiry.email,
      notificationStatus: 'failed',
      notificationLog: `Enquiry response email (${newStatus}) to ${enquiry.email} failed: ${delivery.error ?? 'Unknown error'}.`,
    };
  }

  return {
    routedRecipient: enquiry.email,
    notificationStatus: 'sent',
    notificationLog: `Enquiry response email (${newStatus}) sent to ${enquiry.email} via ${delivery.provider}.`,
  };
}

export async function sendTestRoutingEmail(
  routing: RoutingSettings,
  initiatedBy: string
): Promise<NotificationResult> {
  const recipient = resolveRoutingRecipient(routing);
  if (!recipient) {
    return {
      routedRecipient: 'Unconfigured',
      notificationStatus: 'failed',
      notificationLog: `Enter and save a valid ${
        routing.routingMode === 'VC_EMAIL' ? 'VC' : 'PA'
      } recipient email address before testing delivery.`,
    };
  }

  const summary = getEmailProviderSummary();
  if (!summary.configured) {
    return {
      routedRecipient: recipient,
      notificationStatus: 'logged_pending_smtp',
      notificationLog: `No live email credentials set in environment. Configure RESEND_API_KEY + EMAIL_FROM (or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM) in Vercel / server secrets.`,
    };
  }

  const delivery = await deliverEmail({
    to: recipient,
    subject: `[Test Verification] VC Portfolio Email Routing (${routing.routingMode})`,
    text: `This is a live test message triggered by ${initiatedBy} from Dr. Madhavan Nair Rajeevan's Office CMS to confirm ${routing.routingMode} routing and SPF/DKIM/DMARC deliverability via ${summary.provider}.`,
    html: `<p style="font-family: sans-serif; font-size: 14px; color: #14212B;">This is a live verification email triggered by <strong>${escapeHtml(
      initiatedBy
    )}</strong> from the Office CMS to confirm <strong>${escapeHtml(
      routing.routingMode
    )}</strong> routing via <code>${escapeHtml(summary.provider)}</code>.</p>`,
  });

  if (!delivery.delivered) {
    return {
      routedRecipient: recipient,
      notificationStatus: 'failed',
      notificationLog: `Test delivery to ${recipient} failed via ${delivery.provider}: ${delivery.error ?? 'Unknown error'}.`,
    };
  }

  return {
    routedRecipient: recipient,
    notificationStatus: 'sent',
    notificationLog: `Live test email successfully delivered to ${recipient} via ${delivery.provider}.`,
  };
}

function extractBareEmail(address: string): string {
  const match = address.match(/<([^>]+)>/);
  return (match ? match[1] : address).trim().toLowerCase();
}

export function verifyResendWebhookSignature(
  rawBody: Buffer | string,
  headers: {
    id?: string | string[];
    timestamp?: string | string[];
    signature?: string | string[];
  },
  webhookSecret: string,
  nowEpochSec = Math.floor(Date.now() / 1000)
): boolean {
  const svixId = Array.isArray(headers.id) ? headers.id[0] : headers.id;
  const svixTimestamp = Array.isArray(headers.timestamp) ? headers.timestamp[0] : headers.timestamp;
  const svixSignature = Array.isArray(headers.signature) ? headers.signature[0] : headers.signature;

  if (!svixId || !svixTimestamp || !svixSignature || !webhookSecret) return false;

  const tsNum = Number(svixTimestamp);
  if (!Number.isFinite(tsNum) || Math.abs(nowEpochSec - tsNum) > 300) {
    return false;
  }

  const secretKey = webhookSecret.trim().replace(/^whsec_/, '');
  const keyBytes = Buffer.from(secretKey, 'base64');
  if (keyBytes.length === 0) return false;

  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
  const signedContent = `${svixId}.${svixTimestamp}.${bodyStr}`;
  const expectedSig = crypto
    .createHmac('sha256', keyBytes)
    .update(signedContent)
    .digest('base64');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  for (const part of svixSignature.split(' ')) {
    const [version, sig] = part.split(',');
    if (version !== 'v1' || !sig) continue;
    const sigBuf = Buffer.from(sig, 'utf8');
    if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return true;
    }
  }
  return false;
}

export async function forwardResendInboundEmail(
  emailId: string,
  forwardTo: string
): Promise<{ ok: boolean; skipped?: boolean; emailId?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !fromAddress) {
    return { ok: false, error: 'RESEND_API_KEY or EMAIL_FROM is missing.' };
  }

  const cleanTarget = stripCrlf(forwardTo);
  if (!cleanTarget || !cleanTarget.includes('@')) {
    return { ok: false, error: 'Forward destination email address is not configured.' };
  }

  const receivedRes = await fetch(
    `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,
    {
      headers: { Authorization: `Bearer ${apiKey}` },
    }
  );
  if (!receivedRes.ok) {
    const detail = await receivedRes.text().catch(() => receivedRes.statusText);
    return { ok: false, error: `Failed to fetch received email (${receivedRes.status}): ${detail.slice(0, 200)}` };
  }

  const received = (await receivedRes.json()) as {
    from?: string;
    to?: string[];
    subject?: string;
    html?: string | null;
    text?: string | null;
    reply_to?: string[] | null;
  };

  const originalFrom = received.from || 'unknown';
  const ourBare = extractBareEmail(fromAddress);
  if (extractBareEmail(originalFrom) === ourBare) {
    return { ok: true, skipped: true };
  }

  const originalTo = Array.isArray(received.to) ? received.to.join(', ') : '';
  const subject = stripCrlf(received.subject || '(no subject)');
  const replyToCandidate =
    Array.isArray(received.reply_to) && received.reply_to[0]
      ? stripCrlf(received.reply_to[0])
      : stripCrlf(originalFrom);

  // Fetch attachment metadata if available
  const attachments: Array<{ filename: string; path: string }> = [];
  const attRes = await fetch(
    `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}/attachments`,
    {
      headers: { Authorization: `Bearer ${apiKey}` },
    }
  ).catch(() => null);
  if (attRes && attRes.ok) {
    const attJson = (await attRes.json()) as {
      data?: Array<{ filename?: string; download_url?: string }>;
    };
    for (const att of attJson.data ?? []) {
      if (att.filename && att.download_url) {
        attachments.push({ filename: att.filename, path: att.download_url });
      }
    }
  }

  const headerText = [
    `---------- Forwarded message ----------`,
    `From: ${originalFrom}`,
    `To: ${originalTo}`,
    `Subject: ${subject}`,
    ``,
  ].join('\n');

  const headerHtml = `
    <div style="font-family: sans-serif; font-size: 12px; color: #4A5B68; border-bottom: 1px solid #E5E0D5; padding-bottom: 10px; margin-bottom: 14px;">
      <strong>Forwarded message</strong><br/>
      <strong>From:</strong> ${escapeHtml(originalFrom)}<br/>
      <strong>To:</strong> ${escapeHtml(originalTo)}<br/>
      <strong>Subject:</strong> ${escapeHtml(subject)}
    </div>
  `;

  const forwardRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [cleanTarget],
      reply_to: replyToCandidate,
      subject: `[Fwd] ${subject}`,
      text: `${headerText}${received.text || ''}`,
      html: received.html
        ? `${headerHtml}${received.html}`
        : `${headerHtml}<pre style="font-family: sans-serif; white-space: pre-wrap;">${escapeHtml(
            received.text || '(No text body)'
          )}</pre>`,
      ...(attachments.length > 0 ? { attachments } : {}),
    }),
  });

  if (!forwardRes.ok) {
    const detail = await forwardRes.text().catch(() => forwardRes.statusText);
    return { ok: false, error: `Forward send failed (${forwardRes.status}): ${detail.slice(0, 200)}` };
  }

  const sent = (await forwardRes.json()) as { id?: string };
  return { ok: true, emailId: sent.id };
}
