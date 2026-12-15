import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { verifyBackupDirectory } from '../scripts/backup-supabase.ts';

process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SECRET_KEY = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.SUPABASE_PUBLISHABLE_KEY = '';
process.env.SUPABASE_ANON_KEY = '';
process.env.ADMIN_PASSCODE = '';

const DB_FILE = path.resolve(process.cwd(), 'data', 'portfolio-db.json');
const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
let originalDbBackup: string | null = null;
let originalUploads = new Set<string>();
let server: Server;
let baseUrl = '';

before(async () => {
  if (fs.existsSync(DB_FILE)) {
    originalDbBackup = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(originalDbBackup);
    const now = new Date().toISOString();
    parsed.adminBootstrapped = false;
    parsed.credentials = [];
    parsed.revokedSessions = [];
    parsed.profiles = [
      {
        id: 'usr-super-admin',
        email: 'office.admin@rajeevan-portfolio.edu',
        displayName: 'Office Super Administrator',
        role: 'super_admin',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      },
    ];
    fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
  }
  if (fs.existsSync(UPLOADS_DIR)) {
    originalUploads = new Set(fs.readdirSync(UPLOADS_DIR));
  }

  const { app } = await import('../server.ts');
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });

  if (originalDbBackup !== null) {
    fs.writeFileSync(DB_FILE, originalDbBackup, 'utf-8');
  }
  if (fs.existsSync(UPLOADS_DIR)) {
    for (const file of fs.readdirSync(UPLOADS_DIR)) {
      if (!originalUploads.has(file)) {
        fs.rmSync(path.join(UPLOADS_DIR, file), { force: true });
      }
    }
  }
});

async function jsonReq(
  urlPath: string,
  init: RequestInit & { token?: string; cookie?: string } = {}
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'fetch',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  if (init.cookie) headers.Cookie = init.cookie;

  const res = await fetch(`${baseUrl}${urlPath}`, { ...init, headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { res, json, text };
}

test('AC-18 & SEO: /api/health, /robots.txt, and /sitemap.xml expose safe public data only', async () => {
  const health = await jsonReq('/api/health');
  assert.equal(health.res.status, 200);
  assert.equal(health.json.ok, true);
  assert.equal(health.json.database, 'local_file_store');

  const robots = await fetch(`${baseUrl}/robots.txt`);
  const robotsText = await robots.text();
  assert.match(robotsText, /Disallow: \/admin/);
  assert.match(robotsText, /Disallow: \/api\//);

  const sitemap = await fetch(`${baseUrl}/sitemap.xml`);
  const sitemapText = await sitemap.text();
  assert.match(sitemapText, /<urlset/);
  assert.doesNotMatch(sitemapText, /\/admin/);
});

test('AC-08: Unauthenticated admin API access is rejected with 401', async () => {
  const res = await jsonReq('/api/admin/overview');
  assert.equal(res.res.status, 401);
});

test('Auth lifecycle, HttpOnly cookie, CSRF check, RBAC, content workflow, assets, meetings & retention', async () => {
  // 1. Bootstrap Super Admin (sets HttpOnly cookie + signed token)
  const boot = await jsonReq('/api/auth/bootstrap', {
    method: 'POST',
    body: JSON.stringify({
      email: 'super.test@rajeevan-portfolio.edu',
      displayName: 'Test Super Admin',
      password: 'StrongPassword#2026',
    }),
  });
  assert.equal(boot.res.status, 201);
  assert.ok(boot.json.token);
  const setCookie = boot.res.headers.get('set-cookie') || '';
  assert.match(setCookie, /mnr_office_session=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  const cookiePair = setCookie.split(';')[0];
  const superToken = boot.json.token as string;

  // 2. Cookie session restores /api/auth/status without Bearer header
  const statusRes = await jsonReq('/api/auth/status', { cookie: cookiePair });
  assert.equal(statusRes.res.status, 200);
  assert.equal(statusRes.json.authenticated, true);
  assert.equal(statusRes.json.user.role, 'super_admin');

  // 3. Cookie mutation without X-Requested-With CSRF header is blocked (403)
  const csrfBlocked = await fetch(`${baseUrl}/api/admin/settings/routing`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
    body: JSON.stringify({ routingMode: 'VC_EMAIL' }),
  });
  assert.equal(csrfBlocked.status, 403);

  // 4. Create an Editor account and verify AC-09 (Editor blocked from Super Admin action)
  const createEditor = await jsonReq('/api/admin/users', {
    method: 'POST',
    token: superToken,
    body: JSON.stringify({
      email: 'editor.test@rajeevan-portfolio.edu',
      displayName: 'Test Editor',
      role: 'editor',
      password: 'EditorPassword#2026',
    }),
  });
  assert.equal(createEditor.res.status, 201);

  const editorLogin = await jsonReq('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'editor.test@rajeevan-portfolio.edu',
      password: 'EditorPassword#2026',
    }),
  });
  assert.equal(editorLogin.res.status, 200);
  const editorToken = editorLogin.json.token as string;

  const editorBlockedSettings = await jsonReq('/api/admin/settings', { token: editorToken });
  assert.equal(editorBlockedSettings.res.status, 403);

  // 5. AC-04 & AC-05: Editor creates draft (hidden from public), Super Admin / PA Approver publishes (visible publicly)
  const draftPub = await jsonReq('/api/admin/content', {
    method: 'POST',
    token: editorToken,
    body: JSON.stringify({
      contentType: 'publication',
      title: 'Subseasonal Monsoon Predictability Test Monograph',
      summary: 'A rigorous test publication verifying draft isolation and publishing workflow.',
      status: 'draft',
      tags: ['Monsoon'],
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'Climate Dynamics',
        publicationYear: 2026,
        abstract: 'Abstract text for integration verification.',
        researchArea: 'Indian Summer Monsoon',
        authors: [{ authorName: 'M. N. Rajeevan', authorOrder: 1 }],
      },
    }),
  });
  assert.equal(draftPub.res.status, 201);
  const pubId = draftPub.json.item.id as string;
  const pubSlug = draftPub.json.item.slug as string;

  const publicBefore = await jsonReq(`/api/public/content/${pubSlug}`);
  assert.equal(publicBefore.res.status, 404);

  const editorCannotPublish = await jsonReq(`/api/admin/content/${pubId}/status`, {
    method: 'POST',
    token: editorToken,
    body: JSON.stringify({ status: 'published' }),
  });
  assert.equal(editorCannotPublish.res.status, 403);

  const superPublish = await jsonReq(`/api/admin/content/${pubId}/status`, {
    method: 'POST',
    token: superToken,
    body: JSON.stringify({ status: 'published' }),
  });
  assert.equal(superPublish.res.status, 200);

  const publicAfter = await jsonReq(`/api/public/content/${pubSlug}`);
  assert.equal(publicAfter.res.status, 200);
  assert.equal(publicAfter.json.item.title, 'Subseasonal Monsoon Predictability Test Monograph');

  // 5b. Merged PA / Coordinator & Approver can publish/unpublish + manage meetings, blocked from content edit/settings
  const createPa = await jsonReq('/api/admin/users', {
    method: 'POST',
    token: superToken,
    body: JSON.stringify({
      email: 'pa.approver.test@rajeevan-portfolio.edu',
      displayName: 'PA & VC Approver Test',
      role: 'pa_coordinator',
      password: 'PaApproverPassword#2026',
    }),
  });
  assert.equal(createPa.res.status, 201);

  const paLogin = await jsonReq('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'pa.approver.test@rajeevan-portfolio.edu',
      password: 'PaApproverPassword#2026',
    }),
  });
  assert.equal(paLogin.res.status, 200);
  const paToken = paLogin.json.token as string;

  const paMeetings = await jsonReq('/api/admin/meetings', { token: paToken });
  assert.equal(paMeetings.res.status, 200);

  const paUnpublish = await jsonReq(`/api/admin/content/${pubId}/status`, {
    method: 'POST',
    token: paToken,
    body: JSON.stringify({ status: 'unpublished' }),
  });
  assert.equal(paUnpublish.res.status, 200);

  const paRepublish = await jsonReq(`/api/admin/content/${pubId}/status`, {
    method: 'POST',
    token: paToken,
    body: JSON.stringify({ status: 'published' }),
  });
  assert.equal(paRepublish.res.status, 200);

  const paBlockedEdit = await jsonReq('/api/admin/content', {
    method: 'POST',
    token: paToken,
    body: JSON.stringify({
      contentType: 'article',
      title: 'Unauthorized PA Edit',
      summary: 'Should be rejected',
      status: 'draft',
    }),
  });
  assert.equal(paBlockedEdit.res.status, 403);

  const paBlockedSettings = await jsonReq('/api/admin/settings', { token: paToken });
  assert.equal(paBlockedSettings.res.status, 403);

  // 6. AC-07 & Section 7.3: Private PDF upload, access confinement, and versioned replacement
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'utf-8');
  const uploadRes = await jsonReq('/api/admin/assets', {
    method: 'POST',
    token: editorToken,
    body: JSON.stringify({
      originalName: 'internal-brief.pdf',
      mimeType: 'application/pdf',
      base64Data: pdfBytes.toString('base64'),
      accessLevel: 'private',
      category: 'document',
    }),
  });
  assert.equal(uploadRes.res.status, 201);
  const assetId = uploadRes.json.item.id as string;

  const publicAssetBlocked = await fetch(`${baseUrl}/api/assets/${assetId}`);
  assert.equal(publicAssetBlocked.status, 403);

  const staffAssetAllowed = await fetch(`${baseUrl}/api/assets/${assetId}`, {
    headers: { Authorization: `Bearer ${editorToken}` },
  });
  assert.equal(staffAssetAllowed.status, 200);

  const replaceRes = await jsonReq(`/api/admin/assets/${assetId}/replace`, {
    method: 'POST',
    token: editorToken,
    body: JSON.stringify({
      originalName: 'internal-brief-v2.pdf',
      mimeType: 'application/pdf',
      base64Data: pdfBytes.toString('base64'),
    }),
  });
  assert.equal(replaceRes.res.status, 200);
  assert.equal(replaceRes.json.item.version, 2);
  assert.equal(replaceRes.json.item.previousVersions.length, 1);

  // 7. AC-10..AC-15 & Retention: Meeting routing PA vs VC, retry, status update & anonymization
  const routeVc = await jsonReq('/api/admin/settings/routing', {
    method: 'PATCH',
    token: superToken,
    body: JSON.stringify({
      routingMode: 'VC_EMAIL',
      paEmail: 'pa.verified@atriauniversity.edu.in',
      vcEmail: 'vc.verified@atriauniversity.edu.in',
      officeTimezone: 'Asia/Kolkata',
      acknowledgementEnabled: true,
    }),
  });
  assert.equal(routeVc.res.status, 200);

  const mtgSubmit = await jsonReq('/api/connect/meeting-request', {
    method: 'POST',
    body: JSON.stringify({
      requesterName: 'Dr. Kavitha Rao',
      requesterEmail: 'kavitha.rao@example.org',
      purpose: 'Monsoon modeling symposium keynote',
      message: 'Inviting Dr. Rajeevan to deliver the opening keynote.',
      meetingMode: 'online',
      preferredSlots: [
        { date: '2026-12-20', startTime: '11:00', endTime: '11:30', timezone: 'Asia/Kolkata' },
      ],
      consentAccepted: true,
      websiteHoneypot: '',
    }),
  });
  assert.equal(mtgSubmit.res.status, 201);
  assert.match(mtgSubmit.json.referenceCode, /^MTG-\d{4}-\d{6}$/);

  const meetingsList = await jsonReq('/api/admin/meetings', { token: superToken });
  const createdMeeting = meetingsList.json.items.find(
    (m: any) => m.referenceCode === mtgSubmit.json.referenceCode
  );
  assert.ok(createdMeeting);
  assert.equal(createdMeeting.routingMode, 'VC_EMAIL');
  assert.equal(createdMeeting.routedRecipient, 'vc.verified@atriauniversity.edu.in');

  const retryRes = await jsonReq(`/api/admin/meetings/${createdMeeting.id}/retry-notification`, {
    method: 'POST',
    token: superToken,
  });
  assert.equal(retryRes.res.status, 200);
  assert.equal(retryRes.json.item.retryCount, 1);

  const enqSubmit = await jsonReq('/api/connect/enquiry', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Prof. S. Krishnan',
      email: 'krishnan@example.org',
      organization: 'Climate Institute',
      subject: 'Dataset Reference Request',
      message: 'Seeking citation details for IMD gridded rainfall dataset.',
      consentAccepted: true,
      websiteHoneypot: '',
    }),
  });
  assert.equal(enqSubmit.res.status, 201);

  const meetingsWithEnq = await jsonReq('/api/admin/meetings', { token: paToken });
  const createdEnq = meetingsWithEnq.json.enquiries.find(
    (e: any) => e.referenceCode === enqSubmit.json.referenceCode
  );
  assert.ok(createdEnq);

  const enqUpdate = await jsonReq(`/api/admin/enquiries/${createdEnq.id}`, {
    method: 'PATCH',
    token: paToken,
    body: JSON.stringify({ status: 'Responded', internalNotes: 'Sent citation reference.' }),
  });
  assert.equal(enqUpdate.res.status, 200);
  assert.equal(enqUpdate.json.item.status, 'Responded');

  const enqDel = await jsonReq(`/api/admin/enquiries/${createdEnq.id}`, {
    method: 'DELETE',
    token: paToken,
  });
  assert.equal(enqDel.res.status, 200);

  const mtgDel = await jsonReq(`/api/admin/meetings/${createdMeeting.id}`, {
    method: 'DELETE',
    token: paToken,
  });
  assert.equal(mtgDel.res.status, 200);

  // 7b. Duplicate publication & unsafe javascript: URL rejection
  const dupPub = await jsonReq('/api/admin/content', {
    method: 'POST',
    token: editorToken,
    body: JSON.stringify({
      contentType: 'publication',
      title: 'Subseasonal Monsoon Predictability Test Monograph',
      summary: 'Duplicate title should be caught cleanly.',
      status: 'draft',
      publication: {
        publicationType: 'Journal Article',
        journalOrSource: 'Climate Dynamics',
        publicationYear: 2026,
        abstract: 'Duplicate abstract.',
        researchArea: 'Indian Summer Monsoon',
        authors: [{ authorName: 'M. N. Rajeevan', authorOrder: 1 }],
      },
    }),
  });
  assert.equal(dupPub.res.status, 409);

  const unsafeUrl = await jsonReq('/api/admin/content', {
    method: 'POST',
    token: editorToken,
    body: JSON.stringify({
      contentType: 'article',
      title: 'Unsafe Link Test Article',
      summary: 'Testing externalSourceUrl XSS scheme blocking.',
      status: 'draft',
      externalSourceUrl: 'javascript:alert(1)',
    }),
  });
  assert.equal(unsafeUrl.res.status, 400);

  // 7c. Privacy-conscious zero-PII analytics & admin overview summary
  const pv = await jsonReq('/api/public/analytics/event', {
    method: 'POST',
    body: JSON.stringify({ eventType: 'page_view', target: '/publications' }),
  });
  assert.equal(pv.res.status, 204);

  const sq = await jsonReq('/api/public/analytics/event', {
    method: 'POST',
    body: JSON.stringify({ eventType: 'search_query', target: 'Monsoon' }),
  });
  assert.equal(sq.res.status, 204);

  const adminAnalytics = await jsonReq('/api/admin/analytics', { token: superToken });
  assert.equal(adminAnalytics.res.status, 200);
  assert.ok(adminAnalytics.json.summary.totalPageViews >= 1);
  assert.ok(adminAnalytics.json.summary.meetingCompletions >= 1);

  // 7d. Password reset endpoint returns non-enumerating 200
  const pwReset = await jsonReq('/api/auth/password-reset', {
    method: 'POST',
    body: JSON.stringify({ email: 'super.test@rajeevan-portfolio.edu' }),
  });
  assert.equal(pwReset.res.status, 200);
  assert.equal(pwReset.json.ok, true);

  // 7e. Retention cleanup endpoint executes cleanly
  const retention = await jsonReq('/api/admin/retention/cleanup', {
    method: 'POST',
    token: superToken,
    body: JSON.stringify({ retentionDays: 365 }),
  });
  assert.equal(retention.res.status, 200);
  assert.equal(retention.json.retentionDays, 365);

  // 8. Logout revokes session token immediately
  const logoutRes = await jsonReq('/api/auth/logout', {
    method: 'POST',
    token: superToken,
  });
  assert.equal(logoutRes.res.status, 200);

  const afterLogout = await jsonReq('/api/admin/overview', { token: superToken });
  assert.equal(afterLogout.res.status, 401);
});

test('AC-16: Rate limiting blocks excessive enquiry submissions with 429', async () => {
  let hit429 = false;
  for (let i = 0; i < 12; i += 1) {
    const res = await jsonReq('/api/connect/enquiry', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Rate Limit Tester',
        email: 'tester@example.org',
        subject: 'Testing enquiry rate limit',
        message: 'Verifying sliding window rate limit protection for AC-16.',
        consentAccepted: true,
        websiteHoneypot: '',
      }),
    });
    if (res.res.status === 429) {
      hit429 = true;
      break;
    }
  }
  assert.equal(hit429, true);
});

test('Pagination, thumbnail variant, scheduled maintenance cron, and backup manifest verification', async () => {
  // 1. Public content pagination
  const paged = await jsonReq('/api/public/content?type=publication&limit=2&offset=1');
  assert.equal(paged.res.status, 200);
  assert.ok(paged.json.items.length <= 2);
  assert.equal(paged.json.limit, 2);
  assert.equal(paged.json.offset, 1);
  assert.ok(typeof paged.json.total === 'number');

  // 2. Maintenance cron requires valid CRON_SECRET
  process.env.CRON_SECRET = 'cron-test-secret-2026';
  const cronUnauth = await jsonReq('/api/cron/maintenance');
  assert.equal(cronUnauth.res.status, 401);

  const cronAuth = await jsonReq('/api/cron/maintenance', {
    token: 'cron-test-secret-2026',
  });
  assert.equal(cronAuth.res.status, 200);
  assert.equal(cronAuth.json.ok, true);
  delete process.env.CRON_SECRET;

  // 3. AC-17: Backup manifest verification validates checksums and detects tampering
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mnr-backup-test-'));
  try {
    const tablesDir = path.join(tmpDir, 'tables');
    fs.mkdirSync(tablesDir, { recursive: true });
    const sampleContent = JSON.stringify([{ id: 'pub-1', title: 'Sample' }]);
    const samplePath = path.join(tablesDir, 'content_items.json');
    fs.writeFileSync(samplePath, sampleContent, 'utf-8');
    const hash = crypto.createHash('sha256').update(sampleContent).digest('hex');

    fs.writeFileSync(
      path.join(tmpDir, 'manifest.json'),
      JSON.stringify({
        files: [
          {
            relativePath: path.join('tables', 'content_items.json'),
            sha256: hash,
            sizeBytes: Buffer.byteLength(sampleContent),
          },
        ],
      }),
      'utf-8'
    );

    assert.equal(verifyBackupDirectory(tmpDir), 1);

    // Tamper with backup file and confirm checksum failure is caught
    fs.writeFileSync(samplePath, 'tampered', 'utf-8');
    assert.throws(() => verifyBackupDirectory(tmpDir), /Checksum mismatch/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
