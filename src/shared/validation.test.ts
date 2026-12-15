import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPerformRoleAction,
  canTransitionContentStatus,
  detectDuplicatePublication,
  generateReferenceCode,
  normalizeUserRole,
  slugify,
  validateAndParseMediaUrl,
  validateEnquiry,
  validateMeetingRequest,
  validateUploadedFile,
} from './validation';
import type { ContentItem } from './types';

test('slugify generates clean canonical academic URL slugs', () => {
  assert.equal(
    slugify('High-Resolution Daily Gridded Rainfall Data for the Indian Region!'),
    'high-resolution-daily-gridded-rainfall-data-for-the-indian-region'
  );
});

test('validateAndParseMediaUrl safely handles YouTube, podcasts, and blocks unsafe schemes', () => {
  const yt = validateAndParseMediaUrl('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(yt.valid, true);
  assert.equal(yt.provider, 'youtube');
  assert.equal(yt.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

  const ytWatch = validateAndParseMediaUrl('https://www.youtube.com/watch?v=abcDEF_1234&t=12s');
  assert.equal(ytWatch.valid, true);
  assert.equal(ytWatch.embedUrl, 'https://www.youtube-nocookie.com/embed/abcDEF_1234');

  const spotify = validateAndParseMediaUrl('https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk');
  assert.equal(spotify.valid, true);
  assert.equal(spotify.provider, 'podcast');
  assert.equal(spotify.embedUrl, 'https://open.spotify.com/embed/episode/4rOoJ6Egrf8K2IrywzwOMk');

  const xss = validateAndParseMediaUrl('javascript:alert(1)');
  assert.equal(xss.valid, false);
  assert.equal(xss.embedUrl, null);

  const other = validateAndParseMediaUrl('https://moes.gov.in/lectures/monsoon-2025');
  assert.equal(other.valid, true);
  assert.equal(other.provider, 'external');
  assert.equal(other.embedUrl, null);
});

test('detectDuplicatePublication catches matching DOI and normalized title', () => {
  const existing: ContentItem[] = [
    {
      id: 'pub-1',
      contentType: 'publication',
      title: 'High Resolution Daily Gridded Rainfall Data for the Indian Region',
      slug: 'high-res-rainfall',
      summary: 'Summary',
      body: 'Body',
      status: 'published',
      featured: true,
      verificationStatus: 'verified',
      tags: ['Monsoon'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'Current Science',
        publicationYear: 2006,
        doi: 'https://doi.org/10.1007/s00382-006-0123-4',
        abstract: 'Abstract',
        researchArea: 'Monsoon Dynamics',
        authors: [{ authorName: 'M. Rajeevan', authorOrder: 1 }],
      },
      createdBy: 'admin',
      updatedBy: 'admin',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  const dupDoi = detectDuplicatePublication(existing, {
    title: 'Different Title',
    doi: '10.1007/S00382-006-0123-4',
  });
  assert.equal(dupDoi.isDuplicate, true);
  assert.equal(dupDoi.reason, 'doi');

  const dupTitle = detectDuplicatePublication(existing, {
    title: 'High-Resolution Daily Gridded Rainfall Data for the Indian Region!',
  });
  assert.equal(dupTitle.isDuplicate, true);
  assert.equal(dupTitle.reason, 'title');

  const sameRecord = detectDuplicatePublication(existing, {
    id: 'pub-1',
    title: 'High Resolution Daily Gridded Rainfall Data for the Indian Region',
    doi: '10.1007/s00382-006-0123-4',
  });
  assert.equal(sameRecord.isDuplicate, false);
});

test('validateMeetingRequest enforces required fields, slot logic, consent, and honeypot', () => {
  const invalid = validateMeetingRequest({
    requesterName: 'A',
    requesterEmail: 'not-an-email',
    purpose: '',
    message: 'short',
    preferredSlots: [{ date: '2026-12-20', startTime: '14:00', endTime: '13:00', timezone: 'Asia/Kolkata' }],
    meetingMode: 'online',
    timezone: 'Asia/Kolkata',
    consentAccepted: false,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.requesterName);
  assert.ok(invalid.errors.requesterEmail);
  assert.ok(invalid.errors.preferredSlots);
  assert.ok(invalid.errors.consentAccepted);

  const bot = validateMeetingRequest({
    requesterName: 'Dr. Anita Rao',
    requesterEmail: 'anita.rao@iisc.ac.in',
    purpose: 'Monsoon Climate Collaboration',
    message: 'Requesting a 30-minute discussion regarding joint monsoon research programs.',
    preferredSlots: [{ date: '2026-12-20', startTime: '10:00', endTime: '11:00', timezone: 'Asia/Kolkata' }],
    meetingMode: 'online',
    timezone: 'Asia/Kolkata',
    consentAccepted: true,
    websiteHoneypot: 'http://spam.example',
  });
  assert.equal(bot.valid, false);

  const valid = validateMeetingRequest({
    requesterName: 'Dr. Anita Rao',
    requesterEmail: 'anita.rao@iisc.ac.in',
    phone: '+91 98450 12345',
    organization: 'IISc Bengaluru',
    purpose: 'Monsoon Climate Collaboration',
    message: 'Requesting a 30-minute discussion regarding joint monsoon research programs.',
    preferredSlots: [{ date: '2026-12-20', startTime: '10:00', endTime: '11:00', timezone: 'Asia/Kolkata' }],
    meetingMode: 'online',
    timezone: 'Asia/Kolkata',
    consentAccepted: true,
  });
  assert.equal(valid.valid, true);
});

test('validateEnquiry and generateReferenceCode work deterministically', () => {
  assert.equal(generateReferenceCode('MTG', 2026, 123), 'MTG-2026-000123');
  assert.equal(generateReferenceCode('ENQ', 2026, 7), 'ENQ-2026-000007');

  const ok = validateEnquiry({
    name: 'Meera Nair',
    email: 'meera@university.edu',
    subject: 'Keynote Invitation',
    message: 'We would be honored to invite Dr. Rajeevan to deliver the annual climate lecture.',
    consentAccepted: true,
  });
  assert.equal(ok.valid, true);
});

test('RBAC role checks enforce least privilege per PRD Section 3.5', () => {
  assert.equal(canPerformRoleAction('super_admin', 'settings:manage'), true);
  assert.equal(canPerformRoleAction('editor', 'settings:manage'), false);
  assert.equal(canPerformRoleAction('editor', 'content:create_edit'), true);
  assert.equal(canPerformRoleAction('editor', 'content:publish_unpublish'), false);
  assert.equal(canTransitionContentStatus('editor', 'draft', 'review'), true);
  assert.equal(canTransitionContentStatus('editor', 'review', 'published'), false);
  assert.equal(canPerformRoleAction('pa_coordinator', 'meetings:manage'), true);
  assert.equal(canPerformRoleAction('pa_coordinator', 'meetings:view'), true);
  assert.equal(canPerformRoleAction('pa_coordinator', 'content:publish_unpublish'), true);
  assert.equal(canTransitionContentStatus('pa_coordinator', 'review', 'published'), true);
  assert.equal(canTransitionContentStatus('pa_coordinator', 'published', 'unpublished'), true);
  assert.equal(canPerformRoleAction('pa_coordinator', 'content:create_edit'), false);
  assert.equal(canPerformRoleAction('pa_coordinator', 'settings:manage'), false);
  assert.equal(normalizeUserRole('vc_viewer'), 'pa_coordinator');
  assert.equal(normalizeUserRole('publisher'), 'editor');
  assert.equal(normalizeUserRole('super_admin'), 'super_admin');
});

test('validateUploadedFile checks MIME allowlist and magic-byte signatures', () => {
  const fakePdf = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
  assert.equal(validateUploadedFile('report.pdf', 'application/pdf', fakePdf).valid, false);

  const realPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  assert.equal(validateUploadedFile('report.pdf', 'application/pdf', realPdf).valid, true);

  const mismatchExt = validateUploadedFile('script.exe', 'application/pdf', realPdf);
  assert.equal(mismatchExt.valid, false);
});
