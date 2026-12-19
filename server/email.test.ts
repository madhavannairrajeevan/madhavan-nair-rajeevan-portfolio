import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  getEmailProviderSummary,
  resolveRoutingRecipient,
  stripCrlf,
  verifyResendWebhookSignature,
} from './email.ts';
import type { RoutingSettings } from '../src/shared/types.ts';

describe('Transactional email sanitization and routing', () => {
  it('strips CR/LF header injection sequences cleanly', () => {
    assert.equal(stripCrlf('pa@office.edu\r\nBcc: attacker@evil.com'), 'pa@office.edu Bcc: attacker@evil.com');
    assert.equal(stripCrlf('  Subject\nLine2\r\n  '), 'Subject Line2');
  });

  it('escapes HTML entities to prevent HTML injection in outbound emails', () => {
    assert.equal(
      escapeHtml(`<script>alert("x")</script> & 'quotes'`),
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;quotes&#39;'
    );
  });

  it('resolves PA_EMAIL vs VC_EMAIL routing recipients dynamically', () => {
    const base: RoutingSettings = {
      routingMode: 'PA_EMAIL',
      paEmail: 'pa@rajeevan-office.edu',
      vcEmail: 'vc@rajeevan-office.edu',
      officeTimezone: 'Asia/Kolkata',
      acknowledgementEnabled: true,
    };
    assert.equal(resolveRoutingRecipient(base), 'pa@rajeevan-office.edu');
    assert.equal(
      resolveRoutingRecipient({ ...base, routingMode: 'VC_EMAIL' }),
      'vc@rajeevan-office.edu'
    );
  });

  it('detects Resend, SMTP/SES, and dashboard queue fallback modes from env vars', () => {
    const prev = {
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EMAIL_FROM: process.env.EMAIL_FROM,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_FROM: process.env.SMTP_FROM,
    };

    try {
      delete process.env.RESEND_API_KEY;
      delete process.env.EMAIL_FROM;
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_FROM;
      assert.equal(getEmailProviderSummary().provider, 'dashboard_queue_only');
      assert.equal(getEmailProviderSummary().configured, false);

      process.env.SMTP_HOST = 'email-smtp.ap-south-1.amazonaws.com';
      process.env.SMTP_PORT = '587';
      process.env.SMTP_FROM = 'office@rajeevan-portfolio.edu';
      const smtp = getEmailProviderSummary();
      assert.equal(smtp.provider, 'smtp_or_ses');
      assert.equal(smtp.configured, true);
      assert.equal(smtp.hostOrEndpoint, 'email-smtp.ap-south-1.amazonaws.com:587');

      process.env.RESEND_API_KEY = 're_test_placeholder';
      process.env.EMAIL_FROM = 'office@rajeevan-portfolio.edu';
      const resend = getEmailProviderSummary();
      assert.equal(resend.provider, 'resend');
      assert.equal(resend.configured, true);
    } finally {
      for (const [k, v] of Object.entries(prev)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  it('verifies Resend/Svix webhook signatures and rejects tampered or stale requests', () => {
    const rawKey = crypto.randomBytes(32);
    const secret = `whsec_${rawKey.toString('base64')}`;
    const body = JSON.stringify({ type: 'email.received', data: { email_id: 'em_123' } });
    const id = 'msg_test_001';
    const ts = 1797677000;
    const sig = crypto
      .createHmac('sha256', rawKey)
      .update(`${id}.${ts}.${body}`)
      .digest('base64');

    assert.equal(
      verifyResendWebhookSignature(
        body,
        { id, timestamp: String(ts), signature: `v1,${sig}` },
        secret,
        ts + 10
      ),
      true
    );
    // Tampered body
    assert.equal(
      verifyResendWebhookSignature(
        body.replace('em_123', 'em_999'),
        { id, timestamp: String(ts), signature: `v1,${sig}` },
        secret,
        ts + 10
      ),
      false
    );
    // Stale timestamp (> 5 minutes)
    assert.equal(
      verifyResendWebhookSignature(
        body,
        { id, timestamp: String(ts), signature: `v1,${sig}` },
        secret,
        ts + 301
      ),
      false
    );
  });
});
