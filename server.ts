import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  canTransitionContentStatus,
  detectDuplicatePublication,
  generateReferenceCode,
  isSafeHttpUrl,
  slugify,
  validateAndParseMediaUrl,
  validateEnquiry,
  validateMeetingRequest,
  validateUploadedFile,
} from './src/shared/validation.ts';
import type {
  AssetRecord,
  ContentItem,
  ContentStatus,
  ContentType,
  EnquiryRecord,
  MeetingRequestRecord,
  MeetingStatus,
  RoutingMode,
  UserProfile,
  UserRole,
} from './src/shared/types.ts';
import {
  createSession,
  extractBearerToken,
  hashPassword,
  isEnvPasscodeConfigured,
  requireAuth,
  requirePermission,
  resolveSessionUser,
  revokeSession,
  timingSafeStringEqual,
  verifyPassword,
  type AuthRequest,
} from './server/auth.ts';
import {
  dispatchMeetingNotification,
  getEmailProviderSummary,
  sendTestRoutingEmail,
} from './server/email.ts';
import {
  getDb,
  hydrateStoreFromSupabase,
  recordAuditLog,
  saveDb,
  UPLOADS_DIR,
} from './server/store.ts';
import {
  downloadAssetFromSupabaseStorage,
  isSupabaseConfigured,
  moveAssetBetweenSupabaseBuckets,
  SUPABASE_PRIVATE_BUCKET,
  SUPABASE_PUBLIC_BUCKET,
  uploadBufferToSupabaseStorage,
} from './server/supabase.ts';

const PORT = Number(process.env.PORT || 3000);
export const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '8mb' }));

// Hydrate from Supabase PostgreSQL once on cold start when credentials are configured
app.use(async (_req, _res, next) => {
  try {
    await hydrateStoreFromSupabase();
  } catch (err) {
    console.error('[startup] Supabase hydration fallback:', err);
  }
  next();
});

function buildInfrastructureStatus() {
  const emailSummary = getEmailProviderSummary();
  const supabaseConfigured = isSupabaseConfigured();
  let supabaseUrlHost: string | null = null;
  if (supabaseConfigured && process.env.SUPABASE_URL) {
    try {
      supabaseUrlHost = new URL(process.env.SUPABASE_URL).hostname;
    } catch {
      supabaseUrlHost = null;
    }
  }
  const appUrl = (process.env.APP_URL || process.env.CUSTOM_DOMAIN || '').trim() || null;
  const customDomainConfigured = Boolean(
    process.env.CUSTOM_DOMAIN?.trim() ||
      (appUrl && !appUrl.includes('localhost') && !appUrl.includes('.vercel.app') && !appUrl.includes('.run.app'))
  );

  return {
    database: {
      provider: supabaseConfigured ? ('supabase_postgresql' as const) : ('local_file_store' as const),
      configured: supabaseConfigured,
      supabaseUrlHost,
      publicBucket: SUPABASE_PUBLIC_BUCKET,
      privateBucket: SUPABASE_PRIVATE_BUCKET,
      rlsMigrationReady: true,
      automatedBackupsNote: supabaseConfigured
        ? 'Managed by Supabase PostgreSQL daily automated backups (7-day retention on Pro; PITR optional).'
        : 'Local JSON store active in preview. Configure SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY in Vercel for managed PostgreSQL + daily backups.',
    },
    email: emailSummary,
    hosting: {
      target: 'vercel' as const,
      vercelDeployment: Boolean(process.env.VERCEL),
      appUrl,
      customDomainConfigured,
    },
  };
}

// Public Health Check (PRD AC-18 — exposes status flags only, zero secrets)
app.get('/api/health', (_req, res) => {
  const infra = buildInfrastructureStatus();
  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    database: infra.database.provider,
    email: infra.email.provider,
    hosting: infra.hosting.target,
  });
});

// Simple per-IP sliding window rate limiter for public submissions & login
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxRequests) {
    rateBuckets.set(key, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(key, list);
  return true;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim();
  return req.socket.remoteAddress ?? 'unknown';
}

function sanitizePublicProfile(dbProfile: ReturnType<typeof getDb>['siteSettings']['profile']) {
  return { ...dbProfile };
}

function sanitizePublicContent(item: ContentItem): ContentItem {
  return {
    ...item,
    publication: item.publication
      ? {
          ...item.publication,
          pdfAssetId: item.publication.pdfAuthorizedForPublic ? item.publication.pdfAssetId : null,
        }
      : undefined,
    resource: item.resource
      ? {
          ...item.resource,
          assetId: item.resource.distributionAuthorized ? item.resource.assetId : null,
        }
      : undefined,
  };
}

// ============================================================================
// SEO: SITEMAP & ROBOTS.TXT (Published public pages only; never drafts/admin)
// ============================================================================
app.get('/robots.txt', (_req, res) => {
  const appUrl = (process.env.APP_URL || '').replace(/\/$/, '');
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    ...(appUrl ? [`Sitemap: ${appUrl}/sitemap.xml`] : []),
  ];
  res.type('text/plain').send(lines.join('\n'));
});

app.get('/sitemap.xml', (req, res) => {
  const db = getDb();
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const staticRoutes = [
    '/',
    '/about',
    '/research',
    '/publications',
    '/articles',
    '/media',
    '/talks',
    '/awards',
    '/resources',
    '/gallery',
    '/connect',
    '/privacy',
    '/sitemap',
  ];

  const publishedItems = db.contentItems.filter((item) => item.status === 'published');
  const routePrefix: Record<ContentType, string> = {
    publication: '/publications',
    research: '/research',
    article: '/articles',
    media: '/media',
    talk_event: '/talks',
    award: '/awards',
    resource: '/resources',
    gallery: '/gallery',
  };

  const urls = [
    ...staticRoutes.map((route) => ({ loc: `${baseUrl}${route}`, lastmod: db.siteSettings.updatedAt })),
    ...publishedItems
      .filter((i) => ['publication', 'research', 'article', 'media'].includes(i.contentType))
      .map((item) => ({
        loc: `${baseUrl}${routePrefix[item.contentType]}/${item.slug}`,
        lastmod: item.updatedAt,
      })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map(
      (u) =>
        `  <url><loc>${u.loc.replace(/&/g, '&amp;')}</loc><lastmod>${u.lastmod}</lastmod></url>`
    )
    .join('\n')}\n</urlset>`;

  res.type('application/xml').send(xml);
});

// ============================================================================
// PUBLIC PORTFOLIO APIs (Read-only, strictly published items only)
// ============================================================================
app.get('/api/public/overview', (_req, res) => {
  const db = getDb();
  const published = db.contentItems
    .filter((i) => i.status === 'published')
    .map(sanitizePublicContent);

  res.json({
    profile: sanitizePublicProfile(db.siteSettings.profile),
    officeTimezone: db.siteSettings.routing.officeTimezone || 'Asia/Kolkata',
    featuredResearch: published.filter((i) => i.contentType === 'research' && i.featured).slice(0, 3),
    featuredPublications: published.filter((i) => i.contentType === 'publication' && i.featured).slice(0, 3),
    featuredArticles: published.filter((i) => i.contentType === 'article' && i.featured).slice(0, 2),
    featuredMedia: published.filter((i) => i.contentType === 'media' && i.featured).slice(0, 2),
    featuredTalks: published.filter((i) => i.contentType === 'talk_event').slice(0, 3),
    featuredAwards: published.filter((i) => i.contentType === 'award').slice(0, 4),
  });
});

app.get('/api/public/profile', (_req, res) => {
  const db = getDb();
  res.json({
    profile: sanitizePublicProfile(db.siteSettings.profile),
    officeTimezone: db.siteSettings.routing.officeTimezone || 'Asia/Kolkata',
  });
});

app.get('/api/public/content', (req, res) => {
  const db = getDb();
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const year = typeof req.query.year === 'string' ? req.query.year.trim() : '';
  const pubType = typeof req.query.publicationType === 'string' ? req.query.publicationType.trim() : '';
  const author = typeof req.query.author === 'string' ? req.query.author.trim().toLowerCase() : '';
  const topic = typeof req.query.topic === 'string' ? req.query.topic.trim().toLowerCase() : '';

  let items = db.contentItems.filter((item) => item.status === 'published');

  if (type) {
    items = items.filter((item) => item.contentType === type);
  }

  // Gather filter facets before narrowing by specific facets
  const allOfType = items;
  const years = Array.from(
    new Set(
      allOfType
        .map((i) => i.publication?.publicationYear ?? i.award?.year ?? i.resource?.publishedYear)
        .filter((v): v is number => typeof v === 'number')
    )
  ).sort((a, b) => b - a);

  const publicationTypes = Array.from(
    new Set(
      allOfType
        .map((i) => i.publication?.publicationType)
        .filter((v): v is NonNullable<typeof v> => Boolean(v))
    )
  ).sort();

  const researchAreas = Array.from(
    new Set(
      allOfType
        .map((i) => i.publication?.researchArea ?? i.research?.researchArea)
        .filter((v): v is string => Boolean(v))
    )
  ).sort();

  if (q) {
    items = items.filter((item) => {
      const haystack = [
        item.title,
        item.summary,
        item.body,
        item.tags.join(' '),
        item.publication?.journalOrSource,
        item.publication?.doi,
        item.publication?.abstract,
        item.publication?.researchArea,
        item.publication?.authors.map((a) => a.authorName).join(' '),
        item.research?.researchArea,
        item.talkEvent?.eventName,
        item.talkEvent?.venue,
        item.award?.awardingBody,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  if (year) {
    const yearNum = Number(year);
    if (!Number.isNaN(yearNum)) {
      items = items.filter((item) => {
        const y = item.publication?.publicationYear ?? item.award?.year ?? item.resource?.publishedYear;
        return y === yearNum;
      });
    }
  }

  if (pubType) {
    items = items.filter((item) => item.publication?.publicationType === pubType);
  }

  if (author) {
    items = items.filter((item) =>
      item.publication?.authors.some((a) => a.authorName.toLowerCase().includes(author))
    );
  }

  if (topic) {
    items = items.filter((item) => {
      const areaMatch =
        item.publication?.researchArea.toLowerCase() === topic ||
        item.research?.researchArea.toLowerCase() === topic;
      const tagMatch = item.tags.some((t) => t.toLowerCase() === topic);
      return areaMatch || tagMatch;
    });
  }

  items.sort((a, b) => {
    const yearA = a.publication?.publicationYear ?? a.award?.year ?? 0;
    const yearB = b.publication?.publicationYear ?? b.award?.year ?? 0;
    if (yearA !== yearB) return yearB - yearA;
    return (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt);
  });

  res.json({
    items: items.map(sanitizePublicContent),
    total: items.length,
    facets: {
      years,
      publicationTypes,
      researchAreas,
    },
  });
});

app.get('/api/public/content/:slug', (req, res) => {
  const db = getDb();
  const slug = req.params.slug;
  const item = db.contentItems.find((i) => i.slug === slug && i.status === 'published');
  if (!item) {
    res.status(404).json({ error: 'Published record not found.' });
    return;
  }

  const related = db.contentItems
    .filter((other) => {
      if (other.id === item.id || other.status !== 'published') return false;
      if (item.research?.relatedSlugs?.includes(other.slug)) return true;
      const sharedTag = other.tags.some((t) => item.tags.includes(t));
      const sameArea =
        item.publication?.researchArea &&
        (other.publication?.researchArea === item.publication.researchArea ||
          other.research?.researchArea === item.publication.researchArea);
      return sharedTag || Boolean(sameArea);
    })
    .slice(0, 3)
    .map(sanitizePublicContent);

  res.json({
    item: sanitizePublicContent(item),
    related,
  });
});

// ============================================================================
// PUBLIC CONNECT / MEETING REQUEST & ENQUIRY ENDPOINTS
// ============================================================================
app.post('/api/connect/meeting-request', async (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`meeting:${ip}`, 10, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a few minutes before submitting again.' });
    return;
  }

  const validation = validateMeetingRequest(req.body ?? {});
  if (!validation.valid) {
    res.status(400).json({ error: 'Please review the highlighted fields.', errors: validation.errors });
    return;
  }

  const db = getDb();
  const year = new Date().getFullYear();
  db.counters.meetingSeq += 1;
  const referenceCode = generateReferenceCode('MTG', year, db.counters.meetingSeq);
  const now = new Date().toISOString();

  const body = req.body;
  const notification = await dispatchMeetingNotification(
    {
      referenceCode,
      requesterName: String(body.requesterName).trim(),
      requesterEmail: String(body.requesterEmail).trim(),
      purpose: String(body.purpose).trim(),
      meetingMode: body.meetingMode,
      preferredSlots: body.preferredSlots,
    },
    db.siteSettings.routing
  );

  const record: MeetingRequestRecord = {
    id: `mtg-${crypto.randomUUID().slice(0, 8)}`,
    referenceCode,
    requesterName: String(body.requesterName).trim(),
    requesterEmail: String(body.requesterEmail).trim(),
    phone: body.phone ? String(body.phone).trim() : '',
    organization: body.organization ? String(body.organization).trim() : '',
    designation: body.designation ? String(body.designation).trim() : '',
    purpose: String(body.purpose).trim(),
    message: String(body.message).trim(),
    preferredSlots: body.preferredSlots,
    alternativeAvailability: body.alternativeAvailability ? String(body.alternativeAvailability).trim() : '',
    meetingMode: body.meetingMode,
    timezone: String(body.timezone || db.siteSettings.routing.officeTimezone || 'Asia/Kolkata').trim(),
    consentAccepted: true,
    routingMode: db.siteSettings.routing.routingMode,
    routedRecipient: notification.routedRecipient,
    notificationStatus: notification.notificationStatus,
    notificationLog: notification.notificationLog,
    status: 'New',
    assignedTo:
      db.siteSettings.routing.routingMode === 'VC_EMAIL'
        ? 'Vice Chancellor’s Direct Queue'
        : 'Personal Assistant — VC Office',
    internalNotes: '',
    createdAt: now,
    updatedAt: now,
  };

  db.meetingRequests.unshift(record);
  saveDb(db);

  res.status(201).json({
    referenceCode: record.referenceCode,
    status: record.status,
    submittedAt: record.createdAt,
    acknowledgement:
      'Your meeting request has been received and logged with the Vice Chancellor’s Office. Please note that submitting a request does not constitute a confirmed appointment; the office will contact you directly to confirm or propose an alternative time.',
  });
});

app.post('/api/connect/enquiry', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`enquiry:${ip}`, 10, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many submissions. Please wait a few minutes.' });
    return;
  }

  const validation = validateEnquiry(req.body ?? {});
  if (!validation.valid) {
    res.status(400).json({ error: 'Please correct the highlighted fields.', errors: validation.errors });
    return;
  }

  const db = getDb();
  const year = new Date().getFullYear();
  db.counters.enquirySeq += 1;
  const referenceCode = generateReferenceCode('ENQ', year, db.counters.enquirySeq);
  const now = new Date().toISOString();

  const record: EnquiryRecord = {
    id: `enq-${crypto.randomUUID().slice(0, 8)}`,
    referenceCode,
    name: String(req.body.name).trim(),
    email: String(req.body.email).trim(),
    organization: req.body.organization ? String(req.body.organization).trim() : '',
    subject: String(req.body.subject).trim(),
    message: String(req.body.message).trim(),
    consentAccepted: true,
    status: 'New',
    internalNotes: '',
    createdAt: now,
    updatedAt: now,
  };

  db.enquiries.unshift(record);
  saveDb(db);

  res.status(201).json({
    referenceCode: record.referenceCode,
    status: record.status,
    submittedAt: record.createdAt,
    acknowledgement:
      'Thank you for contacting the Office of Dr. Madhavan Nair Rajeevan. Your enquiry has been recorded and forwarded for review.',
  });
});

// ============================================================================
// AUTHENTICATION ROUTES (First-Run Super Admin Claim + Staff Login)
// ============================================================================
app.get('/api/auth/status', (req, res) => {
  const db = getDb();
  const token = extractBearerToken(req);
  const user = token ? resolveSessionUser(token) : null;
  const envConfigured = isEnvPasscodeConfigured();
  const needsBootstrap = !envConfigured && !db.adminBootstrapped;

  res.json({
    authenticated: Boolean(user),
    user,
    needsBootstrap,
    envPasscodeActive: envConfigured,
  });
});

app.post('/api/auth/bootstrap', (req, res) => {
  const db = getDb();
  if (isEnvPasscodeConfigured() || db.adminBootstrapped) {
    res.status(409).json({ error: 'Administrator account is already initialized. Please sign in.' });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Enter a valid administrator email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Choose a strong password of at least 8 characters.' });
    return;
  }

  const adminProfile = db.profiles.find((p) => p.id === 'usr-super-admin');
  const now = new Date().toISOString();
  if (adminProfile) {
    adminProfile.email = email;
    adminProfile.displayName = displayName || 'Office Super Administrator';
    adminProfile.updatedAt = now;
  }

  const { salt, hash } = hashPassword(password);
  db.credentials = db.credentials.filter((c) => c.userId !== 'usr-super-admin');
  db.credentials.push({ userId: 'usr-super-admin', passwordSalt: salt, passwordHash: hash });
  db.adminBootstrapped = true;

  recordAuditLog(db, {
    actorId: 'usr-super-admin',
    actorName: adminProfile?.displayName || 'Office Super Administrator',
    actorRole: 'super_admin',
    action: 'ADMIN_BOOTSTRAP_CLAIMED',
    targetType: 'user',
    targetId: 'usr-super-admin',
    summary: `Super Admin credentials initialized for ${email}.`,
  });
  saveDb(db);

  const session = createSession('usr-super-admin');
  res.status(201).json({
    token: session.token,
    expiresAt: session.expiresAt,
    user: adminProfile,
  });
});

app.post('/api/auth/login', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`login:${ip}`, 15, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please try again later.' });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const db = getDb();
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();

  // If ADMIN_PASSCODE is configured in server env, it grants Super Admin login
  if (envPasscode && envPasscode.length >= 6 && timingSafeStringEqual(password, envPasscode)) {
    const admin = db.profiles.find((p) => p.role === 'super_admin' && p.status === 'active');
    if (admin) {
      recordAuditLog(db, {
        actorId: admin.id,
        actorName: admin.displayName,
        actorRole: admin.role,
        action: 'ADMIN_LOGIN',
        targetType: 'session',
        targetId: admin.id,
        summary: `Signed in via configured environment admin credentials (${admin.email}).`,
      });
      saveDb(db);
      const session = createSession(admin.id);
      res.json({ token: session.token, expiresAt: session.expiresAt, user: admin });
      return;
    }
  }

  const user = db.profiles.find((p) => p.email.toLowerCase() === email);
  const cred = user ? db.credentials.find((c) => c.userId === user.id) : null;

  if (!user || user.status !== 'active' || !cred || !verifyPassword(password, cred.passwordSalt, cred.passwordHash)) {
    recordAuditLog(db, {
      actorId: user?.id ?? 'anonymous',
      actorName: email || 'Unknown',
      actorRole: user?.role ?? 'unknown',
      action: 'LOGIN_FAILED',
      targetType: 'session',
      targetId: email || 'unknown',
      summary: `Failed login attempt for ${email || 'unspecified account'}.`,
    });
    saveDb(db);
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  recordAuditLog(db, {
    actorId: user.id,
    actorName: user.displayName,
    actorRole: user.role,
    action: 'ADMIN_LOGIN',
    targetType: 'session',
    targetId: user.id,
    summary: `${user.displayName} (${user.role}) signed in to the Office CMS.`,
  });
  saveDb(db);

  const session = createSession(user.id);
  res.json({ token: session.token, expiresAt: session.expiresAt, user });
});

app.post('/api/auth/logout', requireAuth, (req: AuthRequest, res) => {
  if (req.authToken) {
    revokeSession(req.authToken);
  }
  const db = getDb();
  if (req.authUser) {
    recordAuditLog(db, {
      actorId: req.authUser.id,
      actorName: req.authUser.displayName,
      actorRole: req.authUser.role,
      action: 'ADMIN_LOGOUT',
      targetType: 'session',
      targetId: req.authUser.id,
      summary: `${req.authUser.displayName} signed out.`,
    });
    saveDb(db);
  }
  res.json({ ok: true });
});

// ============================================================================
// PROTECTED ASSET DOWNLOAD / DELIVERY (Public vs. Private confinement)
// ============================================================================
app.get('/api/assets/:id', async (req, res) => {
  const db = getDb();
  const asset = db.assets.find((a) => a.id === req.params.id);
  if (!asset) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  if (asset.accessLevel === 'private') {
    const token = extractBearerToken(req);
    const user = token ? resolveSessionUser(token) : null;
    if (!user) {
      res.status(403).json({ error: 'This document is restricted to authorized office personnel.' });
      return;
    }
  }

  res.setHeader('Content-Type', asset.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `${asset.mimeType.startsWith('image/') ? 'inline' : 'attachment'}; filename="${asset.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`
  );

  // Prefer Supabase Storage when configured
  if (isSupabaseConfigured()) {
    const remote = await downloadAssetFromSupabaseStorage(asset);
    if (remote.ok && remote.buffer) {
      res.send(remote.buffer);
      return;
    }
  }

  const resolvedPath = path.resolve(UPLOADS_DIR, path.basename(asset.storagePath));
  if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
    res.status(404).json({ error: 'Stored file missing.' });
    return;
  }

  fs.createReadStream(resolvedPath).pipe(res);
});

// ============================================================================
// PROTECTED ADMIN CMS APIs (Strict Server-Side RBAC Enforcement)
// ============================================================================
app.get('/api/admin/overview', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const publishedCount = db.contentItems.filter((i) => i.status === 'published').length;
  const draftCount = db.contentItems.filter((i) => i.status === 'draft').length;
  const reviewCount = db.contentItems.filter((i) => i.status === 'review').length;
  const pendingVerificationCount = db.contentItems.filter(
    (i) => i.status === 'published' && i.verificationStatus === 'pending_office_review'
  ).length;
  const newMeetingsCount = db.meetingRequests.filter((m) => m.status === 'New').length;
  const newEnquiriesCount = db.enquiries.filter((e) => e.status === 'New').length;

  const alerts: Array<{ level: 'warning' | 'info'; message: string }> = [];
  const activeRecipient =
    db.siteSettings.routing.routingMode === 'VC_EMAIL'
      ? db.siteSettings.routing.vcEmail
      : db.siteSettings.routing.paEmail;

  if (!activeRecipient) {
    alerts.push({
      level: 'warning',
      message: `Meeting request routing (${db.siteSettings.routing.routingMode}) does not have a recipient email configured yet. Requests remain safely stored in the dashboard queue.`,
    });
  }
  if (reviewCount > 0) {
    alerts.push({
      level: 'info',
      message: `${reviewCount} content item${reviewCount === 1 ? ' is' : 's are'} awaiting publication review.`,
    });
  }
  if (pendingVerificationCount > 0) {
    alerts.push({
      level: 'info',
      message: `${pendingVerificationCount} published records carry placeholder verification notes awaiting VC Office sign-off.`,
    });
  }

  res.json({
    counts: {
      published: publishedCount,
      drafts: draftCount,
      pendingReview: reviewCount,
      newMeetings: newMeetingsCount,
      newEnquiries: newEnquiriesCount,
      assets: db.assets.length,
    },
    alerts,
    recentActivity: db.auditLogs.slice(0, 12),
    currentUser: req.authUser,
  });
});

// CONTENT MANAGEMENT
app.get('/api/admin/content', requireAuth, requirePermission('content:read_all'), (req, res) => {
  const db = getDb();
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  let items = [...db.contentItems];
  if (type) items = items.filter((i) => i.contentType === type);
  if (status) items = items.filter((i) => i.status === status);
  items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ items });
});

app.post('/api/admin/publications/check-duplicate', requireAuth, requirePermission('content:create_edit'), (req, res) => {
  const db = getDb();
  const result = detectDuplicatePublication(db.contentItems, {
    id: typeof req.body?.id === 'string' ? req.body.id : undefined,
    title: typeof req.body?.title === 'string' ? req.body.title : '',
    doi: typeof req.body?.doi === 'string' ? req.body.doi : undefined,
  });
  res.json(result);
});

app.post('/api/admin/content', requireAuth, requirePermission('content:create_edit'), (req: AuthRequest, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const contentType = body.contentType as ContentType;
  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';

  if (!title || title.length < 3) {
    res.status(400).json({ error: 'Title must be at least 3 characters.' });
    return;
  }
  if (!summary || summary.length < 10) {
    res.status(400).json({ error: 'Summary must be at least 10 characters.' });
    return;
  }

  const desiredStatus: ContentStatus = (body.status as ContentStatus) || 'draft';
  if (!canTransitionContentStatus(req.authUser!.role, 'draft', desiredStatus)) {
    res.status(403).json({
      error: `Your role cannot create records directly in "${desiredStatus}" state. Save as Draft or Submit for Review.`,
    });
    return;
  }

  if (contentType === 'publication') {
    const dup = detectDuplicatePublication(db.contentItems, {
      title,
      doi: body.publication?.doi,
    });
    if (dup.isDuplicate) {
      res.status(409).json({
        error: `Possible duplicate publication detected (${dup.reason === 'doi' ? 'matching DOI' : 'matching title'}: "${dup.matchedTitle}").`,
      });
      return;
    }
  }

  let normalizedMedia = body.media;
  if (contentType === 'media' && body.media?.externalUrl) {
    const parsed = validateAndParseMediaUrl(body.media.externalUrl);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error || 'Invalid media URL.' });
      return;
    }
    normalizedMedia = {
      ...body.media,
      provider: body.media.provider || parsed.provider,
      externalUrl: parsed.externalUrl,
      embedUrl: parsed.embedUrl,
    };
  }

  if (body.externalSourceUrl && !isSafeHttpUrl(body.externalSourceUrl)) {
    res.status(400).json({ error: 'External source URL must start with http:// or https://.' });
    return;
  }

  const baseSlug = slugify(body.slug || title) || `item-${Date.now()}`;
  let finalSlug = baseSlug;
  let suffix = 2;
  while (db.contentItems.some((i) => i.slug === finalSlug)) {
    finalSlug = `${baseSlug}-${suffix++}`;
  }

  const now = new Date().toISOString();
  const newItem: ContentItem = {
    id: `${contentType.slice(0, 3)}-${crypto.randomUUID().slice(0, 8)}`,
    contentType,
    title,
    slug: finalSlug,
    summary,
    body: typeof body.body === 'string' ? body.body.trim() : '',
    status: desiredStatus,
    featured: Boolean(body.featured),
    verificationStatus: body.verificationStatus === 'verified' ? 'verified' : 'pending_office_review',
    tags: Array.isArray(body.tags) ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
    externalSourceUrl: body.externalSourceUrl ? String(body.externalSourceUrl).trim() : undefined,
    publication: contentType === 'publication' ? body.publication : undefined,
    research: contentType === 'research' ? body.research : undefined,
    media: contentType === 'media' ? normalizedMedia : undefined,
    talkEvent: contentType === 'talk_event' ? body.talkEvent : undefined,
    award: contentType === 'award' ? body.award : undefined,
    resource: contentType === 'resource' ? body.resource : undefined,
    gallery: contentType === 'gallery' ? body.gallery : undefined,
    createdBy: req.authUser!.id,
    updatedBy: req.authUser!.id,
    publishedAt: desiredStatus === 'published' ? now : null,
    createdAt: now,
    updatedAt: now,
  };

  db.contentItems.unshift(newItem);
  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'CONTENT_CREATED',
    targetType: contentType,
    targetId: newItem.id,
    summary: `Created ${contentType} "${newItem.title}" (${newItem.status}).`,
  });
  saveDb(db);

  res.status(201).json({ item: newItem });
});

app.patch('/api/admin/content/:id', requireAuth, requirePermission('content:create_edit'), (req: AuthRequest, res) => {
  const db = getDb();
  const idx = db.contentItems.findIndex((i) => i.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Content item not found.' });
    return;
  }

  const existing = db.contentItems[idx];
  const body = req.body ?? {};
  const title = typeof body.title === 'string' ? body.title.trim() : existing.title;
  const summary = typeof body.summary === 'string' ? body.summary.trim() : existing.summary;

  if (existing.contentType === 'publication') {
    const dup = detectDuplicatePublication(db.contentItems, {
      id: existing.id,
      title,
      doi: body.publication?.doi ?? existing.publication?.doi,
    });
    if (dup.isDuplicate) {
      res.status(409).json({
        error: `Duplicate publication detected (${dup.reason}: "${dup.matchedTitle}").`,
      });
      return;
    }
  }

  let normalizedMedia = body.media ?? existing.media;
  if (existing.contentType === 'media' && normalizedMedia?.externalUrl) {
    const parsed = validateAndParseMediaUrl(normalizedMedia.externalUrl);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error || 'Invalid media URL.' });
      return;
    }
    normalizedMedia = {
      ...normalizedMedia,
      externalUrl: parsed.externalUrl,
      embedUrl: parsed.embedUrl,
    };
  }

  const now = new Date().toISOString();
  const updated: ContentItem = {
    ...existing,
    title,
    summary,
    body: typeof body.body === 'string' ? body.body.trim() : existing.body,
    featured: typeof body.featured === 'boolean' ? body.featured : existing.featured,
    verificationStatus:
      body.verificationStatus === 'verified' || body.verificationStatus === 'pending_office_review'
        ? body.verificationStatus
        : existing.verificationStatus,
    tags: Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : existing.tags,
    externalSourceUrl:
      typeof body.externalSourceUrl === 'string' ? body.externalSourceUrl.trim() || undefined : existing.externalSourceUrl,
    publication: existing.contentType === 'publication' ? { ...existing.publication, ...body.publication } : undefined,
    research: existing.contentType === 'research' ? { ...existing.research, ...body.research } : undefined,
    media: existing.contentType === 'media' ? normalizedMedia : undefined,
    talkEvent: existing.contentType === 'talk_event' ? { ...existing.talkEvent, ...body.talkEvent } : undefined,
    award: existing.contentType === 'award' ? { ...existing.award, ...body.award } : undefined,
    resource: existing.contentType === 'resource' ? { ...existing.resource, ...body.resource } : undefined,
    gallery: existing.contentType === 'gallery' ? { ...existing.gallery, ...body.gallery } : undefined,
    updatedBy: req.authUser!.id,
    updatedAt: now,
  };

  db.contentItems[idx] = updated;
  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'CONTENT_UPDATED',
    targetType: existing.contentType,
    targetId: existing.id,
    summary: `Updated "${updated.title}".`,
  });
  saveDb(db);

  res.json({ item: updated });
});

app.post('/api/admin/content/:id/status', requireAuth, (req: AuthRequest, res) => {
  const db = getDb();
  const item = db.contentItems.find((i) => i.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Content item not found.' });
    return;
  }

  const nextStatus = req.body?.status as ContentStatus;
  if (!['draft', 'review', 'published', 'unpublished', 'archived'].includes(nextStatus)) {
    res.status(400).json({ error: 'Invalid target content status.' });
    return;
  }

  if (!canTransitionContentStatus(req.authUser!.role, item.status, nextStatus)) {
    res.status(403).json({
      error: `Your role (${req.authUser!.role}) is not authorized to change status to "${nextStatus}".`,
    });
    return;
  }

  const prevStatus = item.status;
  const now = new Date().toISOString();
  item.status = nextStatus;
  item.updatedBy = req.authUser!.id;
  item.updatedAt = now;
  if (nextStatus === 'published' && !item.publishedAt) {
    item.publishedAt = now;
  }

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: `CONTENT_${nextStatus.toUpperCase()}`,
    targetType: item.contentType,
    targetId: item.id,
    summary: `Transitioned "${item.title}" from ${prevStatus} to ${nextStatus}.`,
  });
  saveDb(db);

  res.json({ item });
});

// MEETING REQUESTS & ENQUIRIES MANAGEMENT
app.get('/api/admin/meetings', requireAuth, requirePermission('meetings:view'), (req, res) => {
  const db = getDb();
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  let items = [...db.meetingRequests];
  if (status) {
    items = items.filter((m) => m.status === status);
  }
  res.json({ items, enquiries: db.enquiries });
});

app.patch('/api/admin/meetings/:id', requireAuth, requirePermission('meetings:manage'), (req: AuthRequest, res) => {
  const db = getDb();
  const item = db.meetingRequests.find((m) => m.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Meeting request not found.' });
    return;
  }

  const validStatuses: MeetingStatus[] = [
    'New',
    'Under Review',
    'More Information Required',
    'Proposed',
    'Confirmed',
    'Declined',
    'Cancelled',
    'Closed',
  ];

  const prevStatus = item.status;
  if (req.body?.status && validStatuses.includes(req.body.status)) {
    item.status = req.body.status;
  }
  if (typeof req.body?.internalNotes === 'string') {
    item.internalNotes = req.body.internalNotes.slice(0, 4000);
  }
  if (typeof req.body?.assignedTo === 'string') {
    item.assignedTo = req.body.assignedTo.trim().slice(0, 120);
  }
  item.updatedAt = new Date().toISOString();

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'MEETING_STATUS_UPDATED',
    targetType: 'meeting_request',
    targetId: item.referenceCode,
    summary: `Updated ${item.referenceCode} (${item.requesterName}) from ${prevStatus} to ${item.status}.`,
  });
  saveDb(db);

  res.json({ item });
});

app.patch('/api/admin/enquiries/:id', requireAuth, requirePermission('meetings:manage'), (req: AuthRequest, res) => {
  const db = getDb();
  const item = db.enquiries.find((e) => e.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  if (['New', 'In Review', 'Responded', 'Closed'].includes(req.body?.status)) {
    item.status = req.body.status;
  }
  if (typeof req.body?.internalNotes === 'string') {
    item.internalNotes = req.body.internalNotes.slice(0, 3000);
  }
  item.updatedAt = new Date().toISOString();

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ENQUIRY_UPDATED',
    targetType: 'enquiry',
    targetId: item.referenceCode,
    summary: `Updated enquiry ${item.referenceCode} status to ${item.status}.`,
  });
  saveDb(db);

  res.json({ item });
});

// MEDIA LIBRARY / FILE UPLOADS
app.get('/api/admin/assets', requireAuth, requirePermission('content:read_all'), (_req, res) => {
  const db = getDb();
  res.json({ items: db.assets });
});

app.post('/api/admin/assets', requireAuth, requirePermission('media:upload'), async (req: AuthRequest, res) => {
  const originalName = typeof req.body?.originalName === 'string' ? req.body.originalName.trim() : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
  const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
  const accessLevel = req.body?.accessLevel === 'public' ? 'public' : 'private';
  const category = ['portrait', 'document', 'image', 'cv'].includes(req.body?.category)
    ? req.body.category
    : 'document';

  if (!originalName || !mimeType || !base64Data) {
    res.status(400).json({ error: 'File name, content type, and file payload are required.' });
    return;
  }

  let buffer: Buffer;
  try {
    const cleanB64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    buffer = Buffer.from(cleanB64, 'base64');
  } catch {
    res.status(400).json({ error: 'Malformed file upload data.' });
    return;
  }

  const check = validateUploadedFile(originalName, mimeType, buffer);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }

  const id = `ast-${crypto.randomUUID().slice(0, 8)}`;
  const ext = path.extname(originalName).toLowerCase() || '.bin';
  const safeFileName = `${id}${ext}`;
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
  const asset: AssetRecord = {
    id,
    storagePath: safeFileName,
    originalName,
    mimeType,
    sizeBytes: buffer.byteLength,
    checksum,
    accessLevel,
    category,
    uploadedBy: req.authUser!.displayName,
    createdAt: new Date().toISOString(),
  };

  let storageTarget = 'local storage';
  if (isSupabaseConfigured()) {
    const uploaded = await uploadBufferToSupabaseStorage(asset, buffer);
    if (!uploaded.ok) {
      res.status(502).json({ error: `Supabase Storage upload failed: ${uploaded.error}` });
      return;
    }
    storageTarget = `Supabase bucket (${uploaded.bucket})`;
  } else {
    const targetPath = path.resolve(UPLOADS_DIR, safeFileName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(targetPath, buffer);
  }

  const db = getDb();
  db.assets.unshift(asset);
  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ASSET_UPLOADED',
    targetType: 'asset',
    targetId: asset.id,
    summary: `Uploaded "${asset.originalName}" to ${storageTarget} (${asset.accessLevel}, ${Math.round(asset.sizeBytes / 1024)} KB).`,
  });
  saveDb(db);

  res.status(201).json({ item: asset });
});

app.patch('/api/admin/assets/:id', requireAuth, requirePermission('media:upload'), async (req: AuthRequest, res) => {
  const db = getDb();
  const asset = db.assets.find((a) => a.id === req.params.id);
  if (!asset) {
    res.status(404).json({ error: 'Asset not found.' });
    return;
  }
  const previousAccess = asset.accessLevel;
  if (req.body?.accessLevel === 'public' || req.body?.accessLevel === 'private') {
    asset.accessLevel = req.body.accessLevel;
  }
  if (isSupabaseConfigured() && previousAccess !== asset.accessLevel) {
    await moveAssetBetweenSupabaseBuckets(asset, previousAccess, asset.accessLevel);
  }
  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ASSET_ACCESS_UPDATED',
    targetType: 'asset',
    targetId: asset.id,
    summary: `Changed "${asset.originalName}" access level to ${asset.accessLevel}.`,
  });
  saveDb(db);
  res.json({ item: asset });
});

// USERS & RBAC (Super Admin only)
app.get('/api/admin/users', requireAuth, requirePermission('users:manage'), (_req, res) => {
  const db = getDb();
  res.json({ items: db.profiles });
});

app.post('/api/admin/users', requireAuth, requirePermission('users:manage'), (req: AuthRequest, res) => {
  const db = getDb();
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
  const role = req.body?.role as UserRole;
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Valid email is required.' });
    return;
  }
  if (!displayName || displayName.length < 2) {
    res.status(400).json({ error: 'Display name is required.' });
    return;
  }
  if (!['super_admin', 'publisher', 'editor', 'pa_coordinator', 'vc_viewer'].includes(role)) {
    res.status(400).json({ error: 'Select a valid RBAC role.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Initial staff password must be at least 8 characters.' });
    return;
  }
  if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'A user with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const newUser: UserProfile = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    email,
    displayName,
    role,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  const { salt, hash } = hashPassword(password);
  db.profiles.push(newUser);
  db.credentials.push({ userId: newUser.id, passwordSalt: salt, passwordHash: hash });

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'USER_INVITED',
    targetType: 'user',
    targetId: newUser.id,
    summary: `Added staff account ${newUser.email} with role ${newUser.role}.`,
  });
  saveDb(db);

  res.status(201).json({ item: newUser });
});

app.patch('/api/admin/users/:id', requireAuth, requirePermission('users:manage'), (req: AuthRequest, res) => {
  const db = getDb();
  const target = db.profiles.find((p) => p.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const activeSuperAdmins = db.profiles.filter((p) => p.role === 'super_admin' && p.status === 'active');
  const nextRole = req.body?.role as UserRole | undefined;
  const nextStatus = req.body?.status as 'active' | 'inactive' | undefined;

  if (
    target.role === 'super_admin' &&
    activeSuperAdmins.length <= 1 &&
    ((nextRole && nextRole !== 'super_admin') || nextStatus === 'inactive')
  ) {
    res.status(400).json({ error: 'Cannot demote or deactivate the sole active Super Admin.' });
    return;
  }

  if (nextRole && ['super_admin', 'publisher', 'editor', 'pa_coordinator', 'vc_viewer'].includes(nextRole)) {
    target.role = nextRole;
  }
  if (nextStatus === 'active' || nextStatus === 'inactive') {
    target.status = nextStatus;
  }
  if (typeof req.body?.password === 'string' && req.body.password.length >= 8) {
    const { salt, hash } = hashPassword(req.body.password);
    db.credentials = db.credentials.filter((c) => c.userId !== target.id);
    db.credentials.push({ userId: target.id, passwordSalt: salt, passwordHash: hash });
  }
  target.updatedAt = new Date().toISOString();

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'USER_ROLE_UPDATED',
    targetType: 'user',
    targetId: target.id,
    summary: `Updated ${target.email} -> role: ${target.role}, status: ${target.status}.`,
  });
  saveDb(db);

  res.json({ item: target });
});

// SETTINGS & PA/VC EMAIL ROUTING (Super Admin only)
app.get('/api/admin/settings', requireAuth, requirePermission('settings:manage'), (_req, res) => {
  const db = getDb();
  res.json({ settings: db.siteSettings });
});

app.patch('/api/admin/settings/routing', requireAuth, requirePermission('settings:manage'), (req: AuthRequest, res) => {
  const db = getDb();
  const mode = req.body?.routingMode as RoutingMode;
  if (mode !== 'PA_EMAIL' && mode !== 'VC_EMAIL') {
    res.status(400).json({ error: 'Routing mode must be PA_EMAIL or VC_EMAIL.' });
    return;
  }
  const paEmail = typeof req.body?.paEmail === 'string' ? req.body.paEmail.trim() : db.siteSettings.routing.paEmail;
  const vcEmail = typeof req.body?.vcEmail === 'string' ? req.body.vcEmail.trim() : db.siteSettings.routing.vcEmail;
  const officeTimezone =
    typeof req.body?.officeTimezone === 'string' && req.body.officeTimezone.trim()
      ? req.body.officeTimezone.trim()
      : 'Asia/Kolkata';

  db.siteSettings.routing = {
    routingMode: mode,
    paEmail,
    vcEmail,
    officeTimezone,
    acknowledgementEnabled:
      typeof req.body?.acknowledgementEnabled === 'boolean'
        ? req.body.acknowledgementEnabled
        : db.siteSettings.routing.acknowledgementEnabled,
  };
  db.siteSettings.updatedBy = req.authUser!.id;
  db.siteSettings.updatedAt = new Date().toISOString();

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'MEETING_ROUTING_UPDATED',
    targetType: 'site_settings',
    targetId: 'routing',
    summary: `Updated meeting request routing mode to ${mode} (timezone: ${officeTimezone}).`,
  });
  saveDb(db);

  res.json({ settings: db.siteSettings });
});

app.patch('/api/admin/settings/profile', requireAuth, requirePermission('settings:manage'), (req: AuthRequest, res) => {
  const db = getDb();
  const incoming = req.body ?? {};
  const p = db.siteSettings.profile;
  if (typeof incoming.fullName === 'string' && incoming.fullName.trim()) p.fullName = incoming.fullName.trim();
  if (typeof incoming.designation === 'string' && incoming.designation.trim()) p.designation = incoming.designation.trim();
  if (typeof incoming.heroStatement === 'string' && incoming.heroStatement.trim()) p.heroStatement = incoming.heroStatement.trim();
  if (typeof incoming.biographyLead === 'string' && incoming.biographyLead.trim()) p.biographyLead = incoming.biographyLead.trim();
  if (typeof incoming.researchPhilosophy === 'string') p.researchPhilosophy = incoming.researchPhilosophy.trim();
  if (typeof incoming.portraitAssetId === 'string' || incoming.portraitAssetId === null) {
    p.portraitAssetId = incoming.portraitAssetId;
  }
  if (typeof incoming.cvAssetId === 'string' || incoming.cvAssetId === null) {
    p.cvAssetId = incoming.cvAssetId;
  }
  if (typeof incoming.cvApprovedForPublic === 'boolean') {
    p.cvApprovedForPublic = incoming.cvApprovedForPublic;
  }

  db.siteSettings.updatedBy = req.authUser!.id;
  db.siteSettings.updatedAt = new Date().toISOString();

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'PROFILE_SETTINGS_UPDATED',
    targetType: 'site_settings',
    targetId: 'profile',
    summary: 'Updated official biography, portrait, or CV display settings.',
  });
  saveDb(db);

  res.json({ settings: db.siteSettings });
});

// SETTINGS, INFRASTRUCTURE STATUS & LIVE EMAIL TEST (Super Admin only)
app.get('/api/admin/infrastructure', requireAuth, requirePermission('settings:manage'), (_req, res) => {
  res.json({ infrastructure: buildInfrastructureStatus() });
});

app.post('/api/admin/settings/test-email', requireAuth, requirePermission('settings:manage'), async (req: AuthRequest, res) => {
  const db = getDb();
  const result = await sendTestRoutingEmail(db.siteSettings.routing, req.authUser!.displayName);

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'EMAIL_ROUTING_TESTED',
    targetType: 'site_settings',
    targetId: 'routing',
    summary: `Triggered email delivery test (${result.notificationStatus}): ${result.notificationLog}`,
  });
  saveDb(db);

  res.json({ result });
});

// AUDIT LOGS
app.get('/api/admin/audit-logs', requireAuth, requirePermission('audit:view'), (_req, res) => {
  const db = getDb();
  res.json({ items: db.auditLogs });
});

// Return JSON 404 for unknown API paths
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC DIST SERVER (Skipped on Vercel)
// ============================================================================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio & CMS server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
