import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import {
  canTransitionContentStatus,
  detectDuplicatePublication,
  generateReferenceCode,
  isSafeHttpUrl,
  slugify,
  validateAndParseMediaUrl,
  validateEnquiry,
  validateFileSignature,
  validateMeetingRequest,
  validateUploadedFile,
  validateUploadMetadata,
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
  clearSessionCookie,
  createSession,
  extractSessionToken,
  hashPassword,
  isEnvPasscodeConfigured,
  requireAuth,
  requirePermission,
  resolveSessionUser,
  resolveSessionUserFromProfiles,
  revokeSession,
  setSessionCookie,
  timingSafeStringEqual,
  verifyPassword,
  type AuthRequest,
} from './server/auth.ts';
import {
  dispatchEnquiryNotification,
  dispatchMeetingNotification,
  forwardResendInboundEmail,
  getEmailProviderSummary,
  sendEnquiryResponseEmail,
  sendMeetingStatusUpdateEmail,
  sendTestRoutingEmail,
  verifyResendWebhookSignature,
} from './server/email.ts';
import {
  getDb,
  hydrateStoreFromSupabase,
  isStoreHydrated,
  recordAuditLog,
  saveDb,
  saveDbAsync,
  UPLOADS_DIR,
} from './server/store.ts';
import {
  checkDistributedRateLimitInSupabase,
  createSupabaseSignedUploadUrl,
  deleteMeetingOrEnquiryRecordsFromSupabase,
  deleteSupabaseAdminUser,
  downloadAssetFromSupabaseStorage,
  enrollSupabaseTotpFactor,
  findActiveProfileInSupabaseByEmail,
  getPublishedContentBySlugFromSupabase,
  inspectSupabaseStorageObject,
  isSupabaseAuthEnabled,
  isSupabaseConfigured,
  listAuditLogsFromSupabase,
  listSupabaseMfaFactors,
  loadAuthSnapshotFromSupabase,
  loadProfileSnapshotFromSupabase,
  loadVersionSnapshotFromSupabase,
  logAuditToSupabase,
  provisionSupabaseAuthUser,
  queryPublishedContentFromSupabase,
  removeSupabaseStorageObject,
  sendSupabasePasswordRecovery,
  signInViaSupabaseAuth,
  SUPABASE_PUBLIC_BUCKET,
  unenrollSupabaseTotpFactor,
  updateAnalyticsInSupabase,
  updateCountersInSupabase,
  updateSupabaseAdminUser,
  updateSupabasePasswordWithToken,
  uploadBufferToSupabaseStorage,
  upsertSingleEnquiryInSupabase,
  upsertSingleMeetingInSupabase,
  verifySupabaseMfaChallenge,
  verifySupabaseTotpEnrollment,
} from './server/supabase.ts';

const PORT = Number(process.env.PORT || 3000);
export const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.get('/api/webhooks/resend-inbound', (_req, res) => {
  res.status(200).json({
    ok: true,
    endpoint: '/api/webhooks/resend-inbound',
    message: 'Resend inbound webhook is active. Send signed POST requests only.',
  });
});

// Resend inbound email webhook (must run BEFORE express.json to verify raw body signature)
app.post(
  '/api/webhooks/resend-inbound',
  express.raw({ type: 'application/json', limit: '2mb' }),
  async (req, res) => {
    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET?.trim() || '';
    if (!webhookSecret) {
      res.status(503).json({ error: 'RESEND_WEBHOOK_SECRET is not configured.' });
      return;
    }

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : '');

    const valid = verifyResendWebhookSignature(
      rawBody,
      {
        id: req.headers['svix-id'],
        timestamp: req.headers['svix-timestamp'],
        signature: req.headers['svix-signature'],
      },
      webhookSecret
    );
    if (!valid) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    let event: { type?: string; data?: { email_id?: string } };
    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch {
      res.status(400).json({ error: 'Malformed webhook payload.' });
      return;
    }

    if (event.type !== 'email.received' || !event.data?.email_id) {
      res.json({ ok: true, ignored: true });
      return;
    }

    let forwardTo = process.env.RESEND_FORWARD_TO?.trim() || '';
    if (!forwardTo) {
      try {
        await hydrateStoreFromSupabase();
      } catch {
        // Use cached settings if Supabase hydration fails transiently
      }
      const routing = getDb().siteSettings.routing;
      forwardTo = (routing.vcEmail || routing.paEmail || '').trim();
    }

    const result = await forwardResendInboundEmail(event.data.email_id, forwardTo);
    if (!result.ok) {
      console.error('[resend-inbound] Forward failed:', result.error);
      res.status(502).json({ error: result.error });
      return;
    }

    res.json({ ok: true, skipped: Boolean(result.skipped), emailId: result.emailId });
  }
);

app.use(express.json({ limit: '8mb' }));

// Defense-in-depth HTTP security headers for both local SSR/API and Vercel
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (req.path.startsWith('/api/') || req.path.startsWith('/admin')) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
});

// Hydrate from Supabase PostgreSQL once on cold start when credentials are configured.
// Lightweight read-only endpoints use targeted snapshot queries instead of the full 7-table join.
const SKIP_FULL_HYDRATION_PATHS = new Set([
  '/api/health',
  '/api/auth/status',
  '/api/public/profile',
  '/api/public/version',
]);
app.use(async (req, _res, next) => {
  if (SKIP_FULL_HYDRATION_PATHS.has(req.path) || req.path.startsWith('/api/webhooks/')) {
    next();
    return;
  }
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
      rlsMigrationReady: true,
      automatedBackupsNote: supabaseConfigured
        ? 'Supabase PostgreSQL connected. Daily automated DB backups are included on Supabase Pro; on Supabase Free tier, schedule `npm run backup:supabase` to export tables and Storage objects.'
        : 'Local JSON store active in preview. Configure SUPABASE_URL & SUPABASE_SECRET_KEY in Vercel for managed PostgreSQL.',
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

async function checkRateLimitAsync(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const distributedAllowed = await checkDistributedRateLimitInSupabase(
      key,
      maxRequests,
      windowMs
    );
    if (typeof distributedAllowed === 'boolean') {
      return distributedAllowed;
    }
  }
  return checkRateLimit(key, maxRequests, windowMs);
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim();
  return req.socket.remoteAddress ?? 'unknown';
}

function getDirectPublicAssetUrl(value?: string | null): string | null | undefined {
  if (!value || !isSupabaseConfigured() || !process.env.SUPABASE_URL) return value;
  const match = value.match(/^\/api\/assets\/([^/?#]+)$/);
  if (!match) return value;
  const db = getDb();
  const asset = db.assets.find((a) => a.id === match[1]);
  if (!asset) return value;
  const base = process.env.SUPABASE_URL.trim().replace(/\/+$/, '');
  return `${base}/storage/v1/object/public/${encodeURIComponent(
    SUPABASE_PUBLIC_BUCKET
  )}/${encodeURIComponent(asset.storagePath)}`;
}

function sanitizePublicProfile(dbProfile: ReturnType<typeof getDb>['siteSettings']['profile']) {
  const resolvedAssetUrl = dbProfile.portraitAssetId
    ? getDirectPublicAssetUrl(`/api/assets/${dbProfile.portraitAssetId}`)
    : null;
  const portraitUrl =
    resolvedAssetUrl && !resolvedAssetUrl.startsWith('/api/assets/')
      ? resolvedAssetUrl
      : dbProfile.portraitUrl || resolvedAssetUrl || null;
  return { ...dbProfile, portraitUrl };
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
    research: item.research
      ? {
          ...item.research,
          imageUrl: getDirectPublicAssetUrl(item.research.imageUrl) ?? undefined,
        }
      : undefined,
    media: item.media
      ? {
          ...item.media,
          thumbnailUrl: getDirectPublicAssetUrl(item.media.thumbnailUrl) ?? undefined,
        }
      : undefined,
    gallery: item.gallery
      ? {
          ...item.gallery,
          imageUrl:
            getDirectPublicAssetUrl(item.gallery.imageUrl) ||
            (item.gallery.assetId
              ? getDirectPublicAssetUrl(`/api/assets/${item.gallery.assetId}`) || ''
              : ''),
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
    '/cv',
    '/publications',
    '/media',
    '/blog',
    '/articles',
    '/awards',
    '/resources',
    '/contact',
    '/privacy',
    '/sitemap',
  ];

  const showUnverified = process.env.VITE_SHOW_UNVERIFIED === 'true';
  const publishedItems = db.contentItems.filter(
    (item) =>
      item.status === 'published' &&
      (showUnverified || item.verificationStatus !== 'pending_office_review')
  );
  const routePrefix: Record<ContentType, string> = {
    publication: '/publications',
    research: '/publications',
    article: '/articles',
    blog: '/blog',
    media: '/media',
    talk_event: '/media',
    award: '/awards',
    resource: '/resources',
    gallery: '/media',
  };

  const urls = [
    ...staticRoutes.map((route) => ({ loc: `${baseUrl}${route}`, lastmod: db.siteSettings.updatedAt })),
    ...publishedItems
      .filter((i) => ['publication', 'article', 'blog', 'media', 'talk_event'].includes(i.contentType))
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
app.use('/api/public', (_req, res, next) => {
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30');
  next();
});

app.get('/api/public/version', async (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, must-revalidate');
  if (isSupabaseConfigured() && !isStoreHydrated()) {
    const version = await loadVersionSnapshotFromSupabase();
    if (version) {
      res.json({ version });
      return;
    }
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(503).json({ error: 'Version temporarily unavailable.' });
    return;
  }
  const db = getDb();
  let latestContent = '';
  let publishedCount = 0;
  for (const item of db.contentItems) {
    if (item.status === 'published') {
      publishedCount += 1;
      if (item.updatedAt > latestContent) {
        latestContent = item.updatedAt;
      }
    }
  }
  res.json({
    version: `${db.siteSettings.updatedAt}|${publishedCount}|${latestContent}`,
  });
});

function inferUploadedResourceType(asset: AssetRecord): NonNullable<ContentItem['resource']>['resourceType'] {
  const name = asset.originalName.toLowerCase();
  if (
    asset.mimeType.includes('powerpoint') ||
    asset.mimeType.includes('presentation') ||
    name.endsWith('.ppt') ||
    name.endsWith('.pptx') ||
    /presentation|slides|deck|keynote/.test(name)
  ) {
    return 'Presentation';
  }
  if (/report|brief|assessment|whitepaper/.test(name)) {
    return 'Report';
  }
  return 'Dataset Guide';
}

function buildSynthesizedAssetResources(db: ReturnType<typeof getDb>): ContentItem[] {
  const linkedAssetIds = new Set<string>();
  for (const item of db.contentItems) {
    if (item.resource?.assetId) linkedAssetIds.add(item.resource.assetId);
    if (item.publication?.pdfAssetId) linkedAssetIds.add(item.publication.pdfAssetId);
  }
  if (db.siteSettings.profile.cvAssetId) {
    linkedAssetIds.add(db.siteSettings.profile.cvAssetId);
  }

  return db.assets
    .filter((asset) => asset.category === 'document' && !linkedAssetIds.has(asset.id))
    .map((asset) => {
      const cleanTitle = asset.originalName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      const year = new Date(asset.createdAt).getUTCFullYear() || new Date().getUTCFullYear();
      const sizeKb = Math.max(1, Math.round(asset.sizeBytes / 1024));
      const sizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
      return {
        id: `rsc-asset-${asset.id}`,
        contentType: 'resource' as const,
        title: cleanTitle || asset.originalName,
        slug: `resource-${asset.id}`,
        summary: `Downloadable ${inferUploadedResourceType(asset).toLowerCase()} uploaded via Office Media Library (${asset.originalName}).`,
        body: '',
        status: 'published' as const,
        featured: false,
        verificationStatus: 'verified' as const,
        tags: ['Downloadable Document'],
        resource: {
          resourceType: inferUploadedResourceType(asset),
          fileSizeLabel: sizeLabel,
          publishedYear: year,
          assetId: asset.id,
          distributionAuthorized: true,
        },
        createdBy: asset.uploadedBy,
        updatedBy: asset.uploadedBy,
        publishedAt: asset.createdAt,
        createdAt: asset.createdAt,
        updatedAt: asset.createdAt,
      };
    });
}

app.get('/api/public/overview', (_req, res) => {
  const db = getDb();
  const published = db.contentItems
    .filter((i) => i.status === 'published')
    .map(sanitizePublicContent);

  const sortedAwards = published
    .filter((i) => i.contentType === 'award' && i.award?.section !== 'honours')
    .sort((a, b) => (b.award?.year ?? 0) - (a.award?.year ?? 0));

  const featuredAwards =
    sortedAwards.filter((a) => a.featured).length > 0
      ? sortedAwards.filter((a) => a.featured).slice(0, 8)
      : sortedAwards.slice(0, 8);

  const sortedMedia = published
    .filter((i) => i.contentType === 'media')
    .sort((a, b) =>
      (b.media?.recordedDate || b.publishedAt || b.createdAt).localeCompare(
        a.media?.recordedDate || a.publishedAt || a.createdAt
      )
    );

  const featuredPublications = published
    .filter((i) => i.contentType === 'publication' && i.featured)
    .sort((a, b) => (b.publication?.publicationYear ?? 0) - (a.publication?.publicationYear ?? 0))
    .slice(0, 3);

  const featuredArticles = published
    .filter((i) => i.contentType === 'article')
    .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt))
    .slice(0, 3);

  const safeProfile = sanitizePublicProfile(db.siteSettings.profile);
  if (!safeProfile.fullName) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(503).json({ error: 'Portfolio profile is temporarily unavailable. Please retry.' });
    return;
  }

  const pinnedMediaOrder = ['med-yt-02', 'med-yt-03', 'med-yt-01'];
  const pinnedMedia = pinnedMediaOrder
    .map((id) => sortedMedia.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));
  const fallbackFeaturedMedia = (sortedMedia.filter((m) => m.featured).length > 0
    ? sortedMedia.filter((m) => m.featured)
    : sortedMedia
  ).slice(0, 3);

  res.json({
    profile: safeProfile,
    officeTimezone: db.siteSettings.routing.officeTimezone || 'Asia/Kolkata',
    featuredResearch: published.filter((i) => i.contentType === 'research').slice(0, 4),
    featuredPublications,
    featuredArticles,
    featuredBlogPosts: published.filter((i) => i.contentType === 'blog' && i.featured).slice(0, 3),
    featuredMedia: pinnedMedia.length === 3 ? pinnedMedia : fallbackFeaturedMedia,
    featuredTalks: published.filter((i) => i.contentType === 'talk_event').slice(0, 3),
    featuredAwards,
  });
});

app.get('/api/public/profile', async (_req, res) => {
  if (isSupabaseConfigured() && !isStoreHydrated()) {
    const snap = await loadProfileSnapshotFromSupabase();
    if (snap && snap.profile.fullName) {
      res.json({
        profile: snap.profile,
        officeTimezone: snap.officeTimezone,
      });
      return;
    }
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(503).json({ error: 'Portfolio profile is temporarily unavailable. Please retry.' });
    return;
  }
  const db = getDb();
  const safeProfile = sanitizePublicProfile(db.siteSettings.profile);
  if (!safeProfile.fullName) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(503).json({ error: 'Portfolio profile is temporarily unavailable. Please retry.' });
    return;
  }
  res.json({
    profile: safeProfile,
    officeTimezone: db.siteSettings.routing.officeTimezone || 'Asia/Kolkata',
  });
});

app.get('/api/public/content', async (req, res) => {
  const db = getDb();
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const year = typeof req.query.year === 'string' ? req.query.year.trim() : '';
  const pubType = typeof req.query.publicationType === 'string' ? req.query.publicationType.trim() : '';
  const author = typeof req.query.author === 'string' ? req.query.author.trim().toLowerCase() : '';
  const topic = typeof req.query.topic === 'string' ? req.query.topic.trim().toLowerCase() : '';
  const limit = req.query.limit ? Math.min(Math.max(Number(req.query.limit) || 100, 1), 500) : 100;
  const offset = req.query.offset ? Math.max(Number(req.query.offset) || 0, 0) : 0;

  const synthesizedResources = type === 'resource' ? buildSynthesizedAssetResources(db) : [];
  let items = [
    ...db.contentItems.filter((item) => item.status === 'published'),
    ...synthesizedResources,
  ];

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

  // Prefer normalized PostgreSQL + GIN full-text search when Supabase is configured
  if (isSupabaseConfigured()) {
    const remoteResult = await queryPublishedContentFromSupabase({
      type: type || undefined,
      q: q || undefined,
      year: year || undefined,
      publicationType: pubType || undefined,
      author: author || undefined,
      topic: topic || undefined,
      limit,
      offset,
    });
    if (remoteResult) {
      const mergedItems =
        type === 'resource' ? [...remoteResult.items, ...synthesizedResources] : remoteResult.items;
      res.json({
        items: mergedItems.map(sanitizePublicContent),
        total: (remoteResult.total ?? mergedItems.length) + synthesizedResources.length,
        facets: { years, publicationTypes, researchAreas },
      });
      return;
    }
  }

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

  const total = items.length;
  const pagedItems = items.slice(offset, offset + limit);

  res.json({
    items: pagedItems.map(sanitizePublicContent),
    total,
    limit,
    offset,
    facets: {
      years,
      publicationTypes,
      researchAreas,
    },
  });
});

app.get('/api/public/content/:slug', async (req, res) => {
  const db = getDb();
  const slug = req.params.slug;
  let item = isSupabaseConfigured()
    ? await getPublishedContentBySlugFromSupabase(slug)
    : undefined;
  if (!item) {
    item = db.contentItems.find((i) => i.slug === slug && i.status === 'published') ?? null;
  }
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
  if (!(await checkRateLimitAsync(`meeting:${ip}`, 10, 10 * 60 * 1000))) {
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
    retryCount: 0,
    lastNotificationAttemptAt: now,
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
  if (!db.analytics) {
    db.analytics = {
      pageViews: {},
      publicationViews: {},
      searchTerms: {},
      outboundClicks: {},
      meetingCompletions: 0,
      enquiryCompletions: 0,
      updatedAt: now,
    };
  }
  db.analytics.meetingCompletions += 1;
  db.analytics.updatedAt = now;
  if (isSupabaseConfigured()) {
    await Promise.all([
      upsertSingleMeetingInSupabase(record),
      updateCountersInSupabase(db.counters),
    ]);
  } else {
    saveDb(db);
  }

  res.status(201).json({
    referenceCode: record.referenceCode,
    status: record.status,
    submittedAt: record.createdAt,
    acknowledgement:
      'Your meeting request has been received and logged with the Vice Chancellor’s Office. Please note that submitting a request does not constitute a confirmed appointment; the office will contact you directly to confirm or propose an alternative time.',
  });
});

app.post('/api/connect/enquiry', async (req, res) => {
  const ip = getClientIp(req);
  if (!(await checkRateLimitAsync(`enquiry:${ip}`, 10, 10 * 60 * 1000))) {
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
  if (!db.analytics) {
    db.analytics = {
      pageViews: {},
      publicationViews: {},
      searchTerms: {},
      outboundClicks: {},
      meetingCompletions: 0,
      enquiryCompletions: 0,
      updatedAt: now,
    };
  }
  db.analytics.enquiryCompletions += 1;
  db.analytics.updatedAt = now;
  if (isSupabaseConfigured()) {
    await Promise.all([
      upsertSingleEnquiryInSupabase(record),
      updateCountersInSupabase(db.counters),
    ]);
  } else {
    saveDb(db);
  }

  const notification = await dispatchEnquiryNotification(record, db.siteSettings.routing);
  if (notification.notificationStatus === 'failed') {
    console.error('[enquiry-email] Notification failed:', notification.notificationLog);
  }

  res.status(201).json({
    referenceCode: record.referenceCode,
    status: record.status,
    submittedAt: record.createdAt,
    acknowledgement:
      'Thank you for contacting the Office of Dr. Madhavan Nair Rajeevan. Your enquiry has been recorded and forwarded for review.',
  });
});

// ============================================================================
// PRIVACY-CONSCIOUS ZERO-PII ANALYTICS (PRD Section 10.1 & 12.3)
// ============================================================================
function ensureAnalytics(db: ReturnType<typeof getDb>) {
  if (!db.analytics) {
    db.analytics = {
      pageViews: {},
      publicationViews: {},
      searchTerms: {},
      outboundClicks: {},
      meetingCompletions: 0,
      enquiryCompletions: 0,
      updatedAt: new Date().toISOString(),
    };
  }
  return db.analytics;
}

function incrementBoundedCounter(map: Record<string, number>, rawKey: string, maxKeys = 100) {
  const key = rawKey.trim().slice(0, 120);
  if (!key) return;
  if (!(key in map) && Object.keys(map).length >= maxKeys) return;
  map[key] = (map[key] ?? 0) + 1;
}

app.post('/api/public/analytics/event', async (req, res) => {
  const ip = getClientIp(req);
  if (!(await checkRateLimitAsync(`analytics:${ip}`, 120, 60 * 1000))) {
    res.status(204).end();
    return;
  }

  const eventType = typeof req.body?.eventType === 'string' ? req.body.eventType : '';
  const target = typeof req.body?.target === 'string' ? req.body.target.trim() : '';
  if (!target || target.startsWith('/admin')) {
    res.status(204).end();
    return;
  }

  const db = getDb();
  const analytics = ensureAnalytics(db);
  if (eventType === 'page_view' && target.startsWith('/')) {
    incrementBoundedCounter(analytics.pageViews, target.split('?')[0]);
  } else if (eventType === 'publication_view') {
    incrementBoundedCounter(analytics.publicationViews, target);
  } else if (eventType === 'search_query') {
    incrementBoundedCounter(analytics.searchTerms, target.toLowerCase().slice(0, 60));
  } else if (eventType === 'outbound_click') {
    incrementBoundedCounter(analytics.outboundClicks, target);
  } else {
    res.status(400).json({ error: 'Unsupported analytics event type.' });
    return;
  }
  analytics.updatedAt = new Date().toISOString();
  if (isSupabaseConfigured()) {
    void updateAnalyticsInSupabase(analytics);
  } else {
    saveDb(db);
  }
  res.status(204).end();
});

app.get('/api/admin/analytics', requireAuth, requirePermission('content:read_all'), (_req, res) => {
  const db = getDb();
  const analytics = ensureAnalytics(db);
  const topEntries = (map: Record<string, number>, limit = 8) =>
    Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([label, count]) => ({ label, count }));

  res.json({
    summary: {
      totalPageViews: Object.values(analytics.pageViews).reduce((s, n) => s + n, 0),
      meetingCompletions: analytics.meetingCompletions,
      enquiryCompletions: analytics.enquiryCompletions,
      topPages: topEntries(analytics.pageViews),
      topPublications: topEntries(analytics.publicationViews),
      topSearchTerms: topEntries(analytics.searchTerms),
      topOutboundClicks: topEntries(analytics.outboundClicks),
      updatedAt: analytics.updatedAt,
    },
  });
});

// ============================================================================
// AUTHENTICATION ROUTES (First-Run Super Admin Claim + Staff Login + MFA)
// ============================================================================
function getConfiguredCanonicalOrigin(): string | null {
  const rawApp = process.env.APP_URL?.trim();
  if (rawApp && /^https?:\/\//i.test(rawApp)) {
    const normalized = rawApp.replace(/\/+$/, '');
    if (!normalized.includes('localhost') && !normalized.includes('.vercel.app')) {
      return normalized;
    }
  }
  const rawDomain = process.env.CUSTOM_DOMAIN?.trim();
  if (rawDomain) {
    const host = rawDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (host && !host.includes('localhost') && !host.includes('.vercel.app')) {
      return `https://${host}`;
    }
  }
  return null;
}

app.get('/api/auth/status', async (req, res) => {
  const { token } = extractSessionToken(req);
  const envConfigured = isEnvPasscodeConfigured();

  if (isSupabaseConfigured() && !isStoreHydrated()) {
    const snap = await loadAuthSnapshotFromSupabase();
    if (!snap) {
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.status(503).json({
        error: 'Office authentication service is temporarily slow. Please retry.',
      });
      return;
    }
    const user = token ? await resolveSessionUserFromProfiles(token, snap.profiles) : null;
    const needsBootstrap = !envConfigured && !snap.adminBootstrapped;
    res.json({
      authenticated: Boolean(user),
      user,
      needsBootstrap,
      envPasscodeActive: envConfigured,
      canonicalOrigin: getConfiguredCanonicalOrigin(),
    });
    return;
  }

  const db = getDb();
  const user = token ? await resolveSessionUser(token) : null;
  const needsBootstrap = !envConfigured && !db.adminBootstrapped;

  res.json({
    authenticated: Boolean(user),
    user,
    needsBootstrap,
    envPasscodeActive: envConfigured,
    canonicalOrigin: getConfiguredCanonicalOrigin(),
  });
});

app.post('/api/auth/bootstrap', async (req, res) => {
  const ip = getClientIp(req);
  if (!(await checkRateLimitAsync(`bootstrap:${ip}`, 5, 15 * 60 * 1000))) {
    res.status(429).json({ error: 'Too many initialization attempts. Please wait before retrying.' });
    return;
  }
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

  let adminProfile = db.profiles.find((p) => p.id === 'usr-super-admin' || p.role === 'super_admin');
  const now = new Date().toISOString();
  let effectiveAdminId = adminProfile?.id || 'usr-super-admin';
  let supaAccessToken: string | undefined;

  if (isSupabaseConfigured()) {
    const provisioned = await provisionSupabaseAuthUser({
      email,
      password,
      displayName: displayName || adminProfile?.displayName || 'Office Super Administrator',
      role: 'super_admin',
    });
    if (provisioned.ok && provisioned.userId) {
      effectiveAdminId = provisioned.userId;
      const loginRes = await signInViaSupabaseAuth(email, password);
      if (loginRes.ok && loginRes.accessToken) {
        supaAccessToken = loginRes.accessToken;
      }
    }
  }

  if (adminProfile) {
    adminProfile.id = effectiveAdminId;
    adminProfile.email = email;
    adminProfile.displayName = displayName || 'Office Super Administrator';
    adminProfile.status = 'active';
    adminProfile.updatedAt = now;
  } else {
    adminProfile = {
      id: effectiveAdminId,
      email,
      displayName: displayName || 'Office Super Administrator',
      role: 'super_admin',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    db.profiles.push(adminProfile);
  }

  const { salt, hash } = hashPassword(password);
  db.credentials = db.credentials.filter(
    (c) => c.userId !== 'usr-super-admin' && c.userId !== effectiveAdminId
  );
  db.credentials.push({ userId: effectiveAdminId, passwordSalt: salt, passwordHash: hash });
  db.adminBootstrapped = true;

  recordAuditLog(db, {
    actorId: effectiveAdminId,
    actorName: adminProfile?.displayName || 'Office Super Administrator',
    actorRole: 'super_admin',
    action: 'ADMIN_BOOTSTRAP_CLAIMED',
    targetType: 'user',
    targetId: effectiveAdminId,
    summary: `Super Admin credentials initialized for ${email}.`,
  });
  saveDb(db);

  const session = createSession(effectiveAdminId, supaAccessToken);
  setSessionCookie(req, res, session.token);
  res.status(201).json({
    token: session.token,
    expiresAt: session.expiresAt,
    user: adminProfile,
  });
});

app.post('/api/auth/login', async (req, res) => {
  const ip = getClientIp(req);
  if (!(await checkRateLimitAsync(`login:${ip}`, 15, 10 * 60 * 1000))) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please try again later.' });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (email && !(await checkRateLimitAsync(`login-email:${email}`, 10, 15 * 60 * 1000))) {
    res.status(429).json({ error: 'Too many sign-in attempts for this account. Please wait 15 minutes.' });
    return;
  }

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
      setSessionCookie(req, res, session.token);
      res.json({ token: session.token, expiresAt: session.expiresAt, user: admin });
      return;
    }
  }

  // Try Supabase Auth when configured (supports TOTP MFA enforcement)
  if (isSupabaseAuthEnabled() && email && password) {
    const supaRes = await signInViaSupabaseAuth(email, password);
    if (supaRes.ok && supaRes.email) {
      let matchedProfile = db.profiles.find(
        (p) => p.status === 'active' && p.email.toLowerCase() === supaRes.email
      );
      if (!matchedProfile) {
        const remoteProfile = await findActiveProfileInSupabaseByEmail(supaRes.email);
        if (remoteProfile) {
          db.profiles = db.profiles.filter(
            (p) => p.email.toLowerCase() !== remoteProfile.email.toLowerCase()
          );
          db.profiles.push(remoteProfile);
          db.adminBootstrapped = true;
          matchedProfile = remoteProfile;
        }
      }
      if (matchedProfile) {
        if (supaRes.mfaRequired && supaRes.factorId && supaRes.accessToken) {
          res.json({
            mfaRequired: true,
            factorId: supaRes.factorId,
            mfaChallengeToken: supaRes.accessToken,
          });
          return;
        }
        recordAuditLog(db, {
          actorId: matchedProfile.id,
          actorName: matchedProfile.displayName,
          actorRole: matchedProfile.role,
          action: 'ADMIN_LOGIN',
          targetType: 'session',
          targetId: matchedProfile.id,
          summary: `${matchedProfile.displayName} (${matchedProfile.role}) signed in via Supabase Auth.`,
        });
        saveDb(db);
        const session = createSession(matchedProfile.id, supaRes.accessToken);
        setSessionCookie(req, res, session.token);
        res.json({ token: session.token, expiresAt: session.expiresAt, user: matchedProfile });
        return;
      }
    }
  }

  const user = db.profiles.find((p) => p.email.toLowerCase() === email);
  const cred = user ? db.credentials.find((c) => c.userId === user.id) : null;
  const isSupabaseManagedUser =
    Boolean(user) &&
    isSupabaseAuthEnabled() &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user!.id);

  if (
    !user ||
    user.status !== 'active' ||
    isSupabaseManagedUser ||
    !cred ||
    !verifyPassword(password, cred.passwordSalt, cred.passwordHash)
  ) {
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
  setSessionCookie(req, res, session.token);
  res.json({ token: session.token, expiresAt: session.expiresAt, user });
});

app.post('/api/auth/mfa/verify', async (req, res) => {
  const ip = getClientIp(req);
  if (!(await checkRateLimitAsync(`mfa:${ip}`, 10, 10 * 60 * 1000))) {
    res.status(429).json({ error: 'Too many MFA verification attempts. Please wait a few minutes.' });
    return;
  }
  const mfaChallengeToken =
    typeof req.body?.mfaChallengeToken === 'string' ? req.body.mfaChallengeToken : '';
  const factorId = typeof req.body?.factorId === 'string' ? req.body.factorId : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

  if (!mfaChallengeToken || !factorId || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Enter a valid 6-digit authenticator code.' });
    return;
  }

  const verified = await verifySupabaseMfaChallenge(mfaChallengeToken, factorId, code);
  if (!verified.ok || !verified.email) {
    res.status(401).json({ error: verified.error || 'MFA verification failed.' });
    return;
  }

  const db = getDb();
  const user = db.profiles.find(
    (p) => p.status === 'active' && p.email.toLowerCase() === verified.email
  );
  if (!user) {
    res.status(403).json({ error: 'Account is inactive or not authorized for Office CMS.' });
    return;
  }

  recordAuditLog(db, {
    actorId: user.id,
    actorName: user.displayName,
    actorRole: user.role,
    action: 'ADMIN_LOGIN_MFA',
    targetType: 'session',
    targetId: user.id,
    summary: `${user.displayName} completed TOTP MFA verification.`,
  });
  saveDb(db);

  const session = createSession(user.id, mfaChallengeToken);
  setSessionCookie(req, res, session.token);
  res.json({ token: session.token, expiresAt: session.expiresAt, user });
});

app.post('/api/auth/update-password', async (req, res) => {
  const ip = getClientIp(req);
  if (!(await checkRateLimitAsync(`pwupdate:${ip}`, 10, 15 * 60 * 1000))) {
    res.status(429).json({ error: 'Too many password update attempts. Please wait 15 minutes.' });
    return;
  }

  const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
  const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!accessToken || newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'Valid recovery token and password (8–128 chars) are required.' });
    return;
  }

  const updated = await updateSupabasePasswordWithToken(accessToken, newPassword);
  if (!updated.ok || !updated.email) {
    res.status(400).json({ error: updated.error || 'Unable to update password.' });
    return;
  }

  const db = getDb();
  const profile = db.profiles.find((p) => p.email.toLowerCase() === updated.email!.toLowerCase());
  if (profile && profile.status !== 'active') {
    res.status(403).json({ error: 'Account is inactive. Contact the Super Administrator.' });
    return;
  }
  if (profile) {
    const { salt, hash } = hashPassword(newPassword);
    db.credentials = db.credentials.filter((c) => c.userId !== profile.id);
    db.credentials.push({ userId: profile.id, passwordSalt: salt, passwordHash: hash });
    recordAuditLog(db, {
      actorId: profile.id,
      actorName: profile.displayName,
      actorRole: profile.role,
      action: 'PASSWORD_UPDATED_VIA_RECOVERY',
      targetType: 'user',
      targetId: profile.id,
      summary: `${profile.email} updated password via recovery flow.`,
    });
    saveDb(db);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true, message: 'Password updated. You may now sign in with your new password.' });
});

app.get('/api/auth/mfa/status', requireAuth, async (req: AuthRequest, res) => {
  if (!isSupabaseAuthEnabled() || !req.supaAccessToken) {
    res.json({ supported: false, factors: [] });
    return;
  }
  const result = await listSupabaseMfaFactors(req.supaAccessToken);
  res.json({ supported: result.ok, factors: result.factors });
});

app.post('/api/auth/mfa/enroll', requireAuth, async (req: AuthRequest, res) => {
  if (!isSupabaseAuthEnabled() || !req.supaAccessToken) {
    res.status(400).json({
      error: 'Sign in with a Supabase Auth staff account to enroll TOTP 2FA.',
    });
    return;
  }
  const enrolled = await enrollSupabaseTotpFactor(req.supaAccessToken);
  if (!enrolled.ok) {
    res.status(400).json({ error: enrolled.error || 'Unable to start 2FA enrollment.' });
    return;
  }
  res.json(enrolled);
});

app.post('/api/auth/mfa/enroll/verify', requireAuth, async (req: AuthRequest, res) => {
  const factorId = typeof req.body?.factorId === 'string' ? req.body.factorId : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!req.supaAccessToken || !factorId || !/^\d{6}$/.test(code)) {
    res.status(400).json({ error: 'Valid factorId and 6-digit authenticator code are required.' });
    return;
  }
  const verified = await verifySupabaseTotpEnrollment(req.supaAccessToken, factorId, code);
  if (!verified.ok) {
    res.status(400).json({ error: verified.error || 'Invalid verification code.' });
    return;
  }
  const db = getDb();
  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ADMIN_MFA_ENROLLED',
    targetType: 'user',
    targetId: req.authUser!.id,
    summary: `${req.authUser!.displayName} enabled TOTP 2FA.`,
  });
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/auth/mfa/unenroll', requireAuth, async (req: AuthRequest, res) => {
  const factorId = typeof req.body?.factorId === 'string' ? req.body.factorId : '';
  if (!req.supaAccessToken || !factorId) {
    res.status(400).json({ error: 'Valid factorId is required.' });
    return;
  }
  const removed = await unenrollSupabaseTotpFactor(req.supaAccessToken, factorId);
  if (!removed.ok) {
    res.status(400).json({ error: removed.error || 'Unable to remove 2FA factor.' });
    return;
  }
  const db = getDb();
  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ADMIN_MFA_REMOVED',
    targetType: 'user',
    targetId: req.authUser!.id,
    summary: `${req.authUser!.displayName} removed a TOTP 2FA factor.`,
  });
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/auth/password-reset', async (req, res) => {
  const ip = getClientIp(req);
  if (!(await checkRateLimitAsync(`pwreset:${ip}`, 5, 15 * 60 * 1000))) {
    res.status(429).json({ error: 'Too many reset requests. Please try again later.' });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }

  let recoveryRateLimited = false;
  let recoveryNote = '';
  if (isSupabaseAuthEnabled()) {
    const forwardedHost =
      (typeof req.headers['x-forwarded-host'] === 'string' && req.headers['x-forwarded-host']) ||
      req.get('host') ||
      '';
    const forwardedProto =
      (typeof req.headers['x-forwarded-proto'] === 'string' &&
        req.headers['x-forwarded-proto'].split(',')[0].trim()) ||
      req.protocol ||
      'https';
    const originFromHeader =
      typeof req.headers.origin === 'string' && /^https?:\/\//i.test(req.headers.origin)
        ? req.headers.origin
        : forwardedHost
          ? `${forwardedProto}://${forwardedHost}`
          : '';
    const canonicalOrigin = getConfiguredCanonicalOrigin();
    const appUrl = (canonicalOrigin || process.env.APP_URL || originFromHeader).replace(/\/$/, '');
    const supaRes = await sendSupabasePasswordRecovery(
      email,
      appUrl ? `${appUrl}/admin` : undefined
    );
    if (!supaRes.ok && supaRes.error) {
      recoveryNote = ` (${supaRes.error})`;
      if (/rate limit|too many|exceeded|seconds/i.test(supaRes.error)) {
        recoveryRateLimited = true;
      }
      console.warn('[auth] Password recovery notice:', supaRes.error);
    }
  }

  const db = getDb();
  recordAuditLog(db, {
    actorId: 'anonymous',
    actorName: email,
    actorRole: 'unknown',
    action: 'PASSWORD_RESET_REQUESTED',
    targetType: 'session',
    targetId: email,
    summary: `Password recovery requested for ${email}${recoveryNote}.`,
  });
  saveDb(db);

  if (recoveryRateLimited) {
    res.status(429).json({
      error:
        'Email rate limit reached on Supabase Auth (built-in mailer allows ~2 emails/hour). Please wait and try again, or configure Custom SMTP in Supabase.',
    });
    return;
  }

  res.json({
    ok: true,
    message:
      'If this address is registered in Supabase Auth, a password recovery link has been sent. Otherwise, contact your Super Admin for a credential reset.',
  });
});

app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
  if (req.authToken) {
    await revokeSession(req.authToken);
  }
  clearSessionCookie(req, res);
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
// PUBLIC ASSET DOWNLOAD / DELIVERY (Supabase Storage CDN)
// ============================================================================
app.get('/api/assets/:id', async (req, res) => {
  const db = getDb();
  const asset = db.assets.find((a) => a.id === req.params.id);
  if (!asset) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  res.setHeader(
    'Cache-Control',
    'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'
  );

  // Serve public assets directly from Supabase Storage's CDN (avoids double-hopping through Vercel memory)
  const variant = req.query.variant === 'thumb' ? 'thumb' : 'original';
  if (
    variant === 'original' &&
    isSupabaseConfigured() &&
    process.env.SUPABASE_URL
  ) {
    const base = process.env.SUPABASE_URL.trim().replace(/\/+$/, '');
    const publicUrl = `${base}/storage/v1/object/public/${encodeURIComponent(
      SUPABASE_PUBLIC_BUCKET
    )}/${encodeURIComponent(asset.storagePath)}`;
    res.redirect(302, publicUrl);
    return;
  }

  res.setHeader('Content-Type', asset.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `${asset.mimeType.startsWith('image/') || asset.mimeType === 'application/pdf' ? 'inline' : 'attachment'}; filename="${asset.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`
  );

  // Prefer Supabase Storage when configured (supports image thumbnail transforms)
  if (isSupabaseConfigured()) {
    const remote = await downloadAssetFromSupabaseStorage(asset, variant);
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

  const failedEmailCount = db.meetingRequests.filter(
    (m) => m.notificationStatus === 'failed'
  ).length;
  const pendingEmailCount = db.meetingRequests.filter(
    (m) => m.notificationStatus === 'logged_pending_smtp'
  ).length;

  if (!activeRecipient) {
    alerts.push({
      level: 'warning',
      message: `Meeting request routing (${db.siteSettings.routing.routingMode}) does not have a recipient email configured yet. Requests remain safely stored in the dashboard queue.`,
    });
  }
  if (failedEmailCount > 0) {
    alerts.push({
      level: 'warning',
      message: `${failedEmailCount} meeting notification email${failedEmailCount === 1 ? ' failed' : 's failed'} to deliver. Open Meeting Requests to retry or check Resend/SMTP credentials.`,
    });
  } else if (pendingEmailCount > 0 && getEmailProviderSummary().configured) {
    alerts.push({
      level: 'info',
      message: `${pendingEmailCount} earlier meeting request${pendingEmailCount === 1 ? ' is' : 's are'} awaiting retry delivery.`,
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
    researchArea: typeof body.researchArea === 'string' ? body.researchArea.trim() || undefined : undefined,
    writingType:
      body.writingType === 'Paper' || body.writingType === 'Book' || body.writingType === 'Article & Essay'
        ? body.writingType
        : undefined,
    pressOutlet: typeof body.pressOutlet === 'string' ? body.pressOutlet.trim() || undefined : undefined,
    externalSourceUrl: body.externalSourceUrl ? String(body.externalSourceUrl).trim() : undefined,
    publication: contentType === 'publication' ? body.publication : undefined,
    research: contentType === 'research' ? body.research : undefined,
    media: contentType === 'media' ? normalizedMedia : undefined,
    talkEvent: contentType === 'talk_event' ? body.talkEvent : undefined,
    award: contentType === 'award' ? body.award : undefined,
    resource: contentType === 'resource' ? body.resource : undefined,
    gallery: contentType === 'gallery' ? body.gallery : undefined,
    displayOrder:
      typeof body.displayOrder === 'number' && Number.isFinite(body.displayOrder)
        ? body.displayOrder
        : undefined,
    eventGroup:
      typeof body.eventGroup === 'string' && body.eventGroup.trim()
        ? body.eventGroup.trim()
        : undefined,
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
    researchArea:
      typeof body.researchArea === 'string' ? body.researchArea.trim() || undefined : existing.researchArea,
    writingType:
      body.writingType === 'Paper' || body.writingType === 'Book' || body.writingType === 'Article & Essay'
        ? body.writingType
        : existing.writingType,
    pressOutlet:
      typeof body.pressOutlet === 'string' ? body.pressOutlet.trim() || undefined : existing.pressOutlet,
    externalSourceUrl:
      typeof body.externalSourceUrl === 'string' ? body.externalSourceUrl.trim() || undefined : existing.externalSourceUrl,
    publication: existing.contentType === 'publication' ? { ...existing.publication, ...body.publication } : undefined,
    research: existing.contentType === 'research' ? { ...existing.research, ...body.research } : undefined,
    media: existing.contentType === 'media' ? normalizedMedia : undefined,
    talkEvent: existing.contentType === 'talk_event' ? { ...existing.talkEvent, ...body.talkEvent } : undefined,
    award: existing.contentType === 'award' ? { ...existing.award, ...body.award } : undefined,
    resource: existing.contentType === 'resource' ? { ...existing.resource, ...body.resource } : undefined,
    gallery: existing.contentType === 'gallery' ? { ...existing.gallery, ...body.gallery } : undefined,
    displayOrder:
      'displayOrder' in body
        ? typeof body.displayOrder === 'number' && Number.isFinite(body.displayOrder)
          ? body.displayOrder
          : undefined
        : existing.displayOrder,
    eventGroup:
      'eventGroup' in body
        ? typeof body.eventGroup === 'string' && body.eventGroup.trim()
          ? body.eventGroup.trim()
          : undefined
        : existing.eventGroup,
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

app.patch('/api/admin/meetings/:id', requireAuth, requirePermission('meetings:manage'), async (req: AuthRequest, res) => {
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

  // Always notify the requester by email on status change or response update
  const shouldNotify = req.body?.notifyRequester !== false;
  let emailNotification: { notificationStatus: string; notificationLog: string } | undefined;

  if (shouldNotify) {
    const emailRes = await sendMeetingStatusUpdateEmail(
      item,
      db.siteSettings.routing,
      item.status,
      item.internalNotes
    );
    item.notificationStatus = emailRes.notificationStatus;
    item.notificationLog = emailRes.notificationLog;
    item.lastNotificationAttemptAt = new Date().toISOString();
    emailNotification = {
      notificationStatus: emailRes.notificationStatus,
      notificationLog: emailRes.notificationLog,
    };
  }

  const auditEntry = recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'MEETING_STATUS_UPDATED',
    targetType: 'meeting_request',
    targetId: item.referenceCode,
    summary: `Updated ${item.referenceCode} (${item.requesterName}) from ${prevStatus} to ${item.status}.${
      emailNotification ? ` ${emailNotification.notificationLog}` : ''
    }`,
  });

  if (isSupabaseConfigured()) {
    await Promise.all([upsertSingleMeetingInSupabase(item), logAuditToSupabase(auditEntry)]);
  } else {
    await saveDbAsync(db);
  }

  res.json({ item, emailNotification });
});

app.post('/api/admin/meetings/:id/retry-notification', requireAuth, requirePermission('meetings:manage'), async (req: AuthRequest, res) => {
  const db = getDb();
  const item = db.meetingRequests.find((m) => m.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Meeting request not found.' });
    return;
  }

  const notification = await dispatchMeetingNotification(
    {
      referenceCode: item.referenceCode,
      requesterName: item.requesterName,
      requesterEmail: item.requesterEmail,
      purpose: item.purpose,
      meetingMode: item.meetingMode,
      preferredSlots: item.preferredSlots,
    },
    db.siteSettings.routing
  );

  item.routingMode = db.siteSettings.routing.routingMode;
  item.routedRecipient = notification.routedRecipient;
  item.notificationStatus = notification.notificationStatus;
  item.notificationLog = notification.notificationLog;
  item.retryCount = (item.retryCount ?? 0) + 1;
  item.lastNotificationAttemptAt = new Date().toISOString();
  item.updatedAt = item.lastNotificationAttemptAt;

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'MEETING_NOTIFICATION_RETRIED',
    targetType: 'meeting_request',
    targetId: item.referenceCode,
    summary: `Retried email notification #${item.retryCount} (${item.notificationStatus}): ${item.notificationLog}`,
  });
  saveDb(db);

  res.json({ item });
});

app.patch('/api/admin/enquiries/:id', requireAuth, requirePermission('meetings:manage'), async (req: AuthRequest, res) => {
  const db = getDb();
  const item = db.enquiries.find((e) => e.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  const prevStatus = item.status;
  if (['New', 'In Review', 'Responded', 'Closed'].includes(req.body?.status)) {
    item.status = req.body.status;
  }
  if (typeof req.body?.internalNotes === 'string') {
    item.internalNotes = req.body.internalNotes.slice(0, 3000);
  }
  item.updatedAt = new Date().toISOString();

  // Always notify the sender by email on status change or response update
  const shouldNotify = req.body?.notifyRequester !== false;
  let emailNotification: { notificationStatus: string; notificationLog: string } | undefined;
  if (shouldNotify) {
    const emailRes = await sendEnquiryResponseEmail(
      item,
      db.siteSettings.routing,
      item.status,
      item.internalNotes
    );
    emailNotification = {
      notificationStatus: emailRes.notificationStatus,
      notificationLog: emailRes.notificationLog,
    };
  }

  const auditEntry = recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ENQUIRY_UPDATED',
    targetType: 'enquiry',
    targetId: item.referenceCode,
    summary: `Updated enquiry ${item.referenceCode} from ${prevStatus} to ${item.status}.${
      emailNotification ? ` ${emailNotification.notificationLog}` : ''
    }`,
  });

  if (isSupabaseConfigured()) {
    await Promise.all([upsertSingleEnquiryInSupabase(item), logAuditToSupabase(auditEntry)]);
  } else {
    await saveDbAsync(db);
  }

  res.json({ item, emailNotification });
});

app.delete('/api/admin/meetings/:id', requireAuth, requirePermission('meetings:manage'), async (req: AuthRequest, res) => {
  const db = getDb();
  const idx = db.meetingRequests.findIndex((m) => m.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Meeting request not found.' });
    return;
  }
  const [removed] = db.meetingRequests.splice(idx, 1);
  const auditEntry = recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'MEETING_DELETED',
    targetType: 'meeting_request',
    targetId: removed.referenceCode,
    summary: `Removed meeting request ${removed.referenceCode} (${removed.requesterName}).`,
  });
  if (isSupabaseConfigured()) {
    await Promise.all([
      deleteMeetingOrEnquiryRecordsFromSupabase('meeting_requests', [removed.id]),
      logAuditToSupabase(auditEntry),
    ]);
  } else {
    await saveDbAsync(db);
  }
  res.json({ ok: true, deletedId: removed.id });
});

app.delete('/api/admin/enquiries/:id', requireAuth, requirePermission('meetings:manage'), async (req: AuthRequest, res) => {
  const db = getDb();
  const idx = db.enquiries.findIndex((e) => e.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Enquiry not found.' });
    return;
  }
  const [removed] = db.enquiries.splice(idx, 1);
  const auditEntry = recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ENQUIRY_DELETED',
    targetType: 'enquiry',
    targetId: removed.referenceCode,
    summary: `Removed enquiry ${removed.referenceCode} (${removed.name}).`,
  });
  if (isSupabaseConfigured()) {
    await Promise.all([
      deleteMeetingOrEnquiryRecordsFromSupabase('enquiries', [removed.id]),
      logAuditToSupabase(auditEntry),
    ]);
  } else {
    await saveDbAsync(db);
  }
  res.json({ ok: true, deletedId: removed.id });
});

// MEDIA LIBRARY / FILE UPLOADS
app.get('/api/admin/assets', requireAuth, requirePermission('content:read_all'), (_req, res) => {
  const db = getDb();
  res.json({ items: db.assets });
});

app.post('/api/admin/assets/upload-url', requireAuth, requirePermission('media:upload'), async (req: AuthRequest, res) => {
  const originalName = typeof req.body?.originalName === 'string' ? req.body.originalName.trim() : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
  const sizeBytes = Number(req.body?.sizeBytes);
  const replaceAssetId =
    typeof req.body?.replaceAssetId === 'string' ? req.body.replaceAssetId.trim() : '';

  const check = validateUploadMetadata(originalName, mimeType, sizeBytes);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }

  if (!isSupabaseConfigured()) {
    res.json({ mode: 'legacy' });
    return;
  }

  const ext = path.extname(originalName).toLowerCase() || '.bin';
  let assetId = `ast-${crypto.randomUUID().slice(0, 8)}`;
  let storagePath = `${assetId}${ext}`;

  if (replaceAssetId) {
    const db = getDb();
    const existing = db.assets.find((a) => a.id === replaceAssetId);
    if (!existing) {
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    assetId = existing.id;
    storagePath = `${existing.id}-v${(existing.version ?? 1) + 1}${ext}`;
  }

  const signed = await createSupabaseSignedUploadUrl(storagePath);
  if (!signed.ok || !signed.signedUrl) {
    res.status(502).json({ error: `Could not prepare upload URL: ${signed.error}` });
    return;
  }

  res.json({
    mode: 'supabase-signed',
    assetId,
    storagePath,
    signedUrl: signed.signedUrl,
    token: signed.token,
  });
});

app.post('/api/admin/assets/complete', requireAuth, requirePermission('media:upload'), async (req: AuthRequest, res) => {
  const originalName = typeof req.body?.originalName === 'string' ? req.body.originalName.trim() : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
  const storagePath = typeof req.body?.storagePath === 'string' ? req.body.storagePath.trim() : '';
  const assetId = typeof req.body?.assetId === 'string' ? req.body.assetId.trim() : '';
  const replaceAssetId =
    typeof req.body?.replaceAssetId === 'string' ? req.body.replaceAssetId.trim() : '';
  const rawChecksum = typeof req.body?.checksum === 'string' ? req.body.checksum.trim() : '';
  const category = ['portrait', 'document', 'image', 'cv'].includes(req.body?.category)
    ? req.body.category
    : 'document';

  if (!isSupabaseConfigured()) {
    res.status(400).json({ error: 'Direct upload completion requires Supabase Storage.' });
    return;
  }
  if (!assetId || !/^ast-[a-z0-9-]+$/i.test(assetId)) {
    res.status(400).json({ error: 'Invalid asset identifier.' });
    return;
  }
  if (!/^ast-[a-z0-9-]+\.(pdf|ppt|pptx|jpg|jpeg|png|webp)$/i.test(storagePath)) {
    res.status(400).json({ error: 'Invalid storage path.' });
    return;
  }

  const inspected = await inspectSupabaseStorageObject(storagePath);
  if (!inspected.ok || !inspected.sizeBytes || !inspected.headerBytes) {
    res.status(400).json({ error: inspected.error || 'Uploaded file could not be verified.' });
    return;
  }

  const metaCheck = validateUploadMetadata(originalName, mimeType, inspected.sizeBytes);
  const sigCheck = metaCheck.valid
    ? validateFileSignature(mimeType, inspected.headerBytes)
    : metaCheck;
  if (!sigCheck.valid) {
    await removeSupabaseStorageObject(storagePath);
    res.status(400).json({ error: sigCheck.error });
    return;
  }

  const checksum = /^[a-f0-9]{16}$/i.test(rawChecksum)
    ? rawChecksum.toLowerCase()
    : crypto.createHash('sha256').update(`${storagePath}:${inspected.sizeBytes}`).digest('hex').slice(0, 16);

  const db = getDb();
  const now = new Date().toISOString();

  if (replaceAssetId) {
    const existing = db.assets.find((a) => a.id === replaceAssetId);
    if (!existing) {
      await removeSupabaseStorageObject(storagePath);
      res.status(404).json({ error: 'Asset not found.' });
      return;
    }
    const prevVersion = existing.version ?? 1;
    const nextVersion = prevVersion + 1;
    const history = existing.previousVersions ?? [];
    history.unshift({
      version: prevVersion,
      storagePath: existing.storagePath,
      originalName: existing.originalName,
      mimeType: existing.mimeType,
      sizeBytes: existing.sizeBytes,
      checksum: existing.checksum,
      replacedAt: now,
      replacedBy: req.authUser!.displayName,
    });
    Object.assign(existing, {
      storagePath,
      originalName,
      mimeType,
      sizeBytes: inspected.sizeBytes,
      checksum,
      version: nextVersion,
      previousVersions: history.slice(0, 20),
    });
    recordAuditLog(db, {
      actorId: req.authUser!.id,
      actorName: req.authUser!.displayName,
      actorRole: req.authUser!.role,
      action: 'ASSET_REPLACED',
      targetType: 'asset',
      targetId: existing.id,
      summary: `Replaced "${existing.originalName}" (v${nextVersion}, ${Math.round(existing.sizeBytes / 1024)} KB).`,
    });
    saveDb(db);
    res.json({ item: existing });
    return;
  }

  const asset: AssetRecord = {
    id: assetId,
    storagePath,
    originalName,
    mimeType,
    sizeBytes: inspected.sizeBytes,
    checksum,
    category,
    uploadedBy: req.authUser!.displayName,
    createdAt: now,
  };
  db.assets.unshift(asset);
  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ASSET_UPLOADED',
    targetType: 'asset',
    targetId: asset.id,
    summary: `Uploaded "${asset.originalName}" to Supabase bucket (${SUPABASE_PUBLIC_BUCKET}) (${Math.round(asset.sizeBytes / 1024)} KB).`,
  });
  saveDb(db);
  res.status(201).json({ item: asset });
});

app.post('/api/admin/assets', requireAuth, requirePermission('media:upload'), async (req: AuthRequest, res) => {
  const originalName = typeof req.body?.originalName === 'string' ? req.body.originalName.trim() : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
  const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';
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
    summary: `Uploaded "${asset.originalName}" to ${storageTarget} (${Math.round(asset.sizeBytes / 1024)} KB).`,
  });
  saveDb(db);

  res.status(201).json({ item: asset });
});

app.post('/api/admin/assets/:id/replace', requireAuth, requirePermission('media:upload'), async (req: AuthRequest, res) => {
  const db = getDb();
  const asset = db.assets.find((a) => a.id === req.params.id);
  if (!asset) {
    res.status(404).json({ error: 'Asset not found.' });
    return;
  }

  const originalName = typeof req.body?.originalName === 'string' ? req.body.originalName.trim() : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
  const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : '';

  if (!originalName || !mimeType || !base64Data) {
    res.status(400).json({ error: 'Replacement file name, content type, and payload are required.' });
    return;
  }

  let buffer: Buffer;
  try {
    const cleanB64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    buffer = Buffer.from(cleanB64, 'base64');
  } catch {
    res.status(400).json({ error: 'Malformed replacement file payload.' });
    return;
  }

  const check = validateUploadedFile(originalName, mimeType, buffer);
  if (!check.valid) {
    res.status(400).json({ error: check.error });
    return;
  }

  const now = new Date().toISOString();
  const prevVersion = asset.version ?? 1;
  const nextVersion = prevVersion + 1;
  const history = asset.previousVersions ?? [];
  history.unshift({
    version: prevVersion,
    storagePath: asset.storagePath,
    originalName: asset.originalName,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    checksum: asset.checksum,
    replacedAt: now,
    replacedBy: req.authUser!.displayName,
  });

  const ext = path.extname(originalName).toLowerCase() || '.bin';
  const nextStoragePath = `${asset.id}-v${nextVersion}${ext}`;
  const nextChecksum = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);

  const updatedAsset: AssetRecord = {
    ...asset,
    storagePath: nextStoragePath,
    originalName,
    mimeType,
    sizeBytes: buffer.byteLength,
    checksum: nextChecksum,
    version: nextVersion,
    previousVersions: history.slice(0, 20),
  };

  if (isSupabaseConfigured()) {
    const uploaded = await uploadBufferToSupabaseStorage(updatedAsset, buffer);
    if (!uploaded.ok) {
      res.status(502).json({ error: `Supabase Storage replacement failed: ${uploaded.error}` });
      return;
    }
  } else {
    const targetPath = path.resolve(UPLOADS_DIR, nextStoragePath);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(targetPath, buffer);
  }

  Object.assign(asset, updatedAsset);
  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'ASSET_REPLACED',
    targetType: 'asset',
    targetId: asset.id,
    summary: `Replaced "${asset.originalName}" (v${nextVersion}, ${Math.round(asset.sizeBytes / 1024)} KB).`,
  });
  saveDb(db);

  res.json({ item: asset });
});

// USERS & RBAC (Super Admin only)
app.get('/api/admin/users', requireAuth, requirePermission('users:manage'), (_req, res) => {
  const db = getDb();
  res.json({ items: db.profiles });
});

app.post('/api/admin/users', requireAuth, requirePermission('users:manage'), async (req: AuthRequest, res) => {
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
  if (!['super_admin', 'editor', 'pa_coordinator'].includes(role)) {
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

  let provisionedId = `usr-${crypto.randomUUID().slice(0, 8)}`;
  if (isSupabaseConfigured()) {
    const supaRes = await provisionSupabaseAuthUser({ email, password, displayName, role });
    if (supaRes.ok && supaRes.userId) {
      provisionedId = supaRes.userId;
    }
  }

  const now = new Date().toISOString();
  const newUser: UserProfile = {
    id: provisionedId,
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

app.patch('/api/admin/users/:id', requireAuth, requirePermission('users:manage'), async (req: AuthRequest, res) => {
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

  if (nextRole && ['super_admin', 'editor', 'pa_coordinator'].includes(nextRole)) {
    target.role = nextRole;
  }
  if (nextStatus === 'active' || nextStatus === 'inactive') {
    target.status = nextStatus;
  }
  const nextPassword =
    typeof req.body?.password === 'string' && req.body.password.length >= 8
      ? req.body.password
      : undefined;
  if (nextPassword) {
    const { salt, hash } = hashPassword(nextPassword);
    db.credentials = db.credentials.filter((c) => c.userId !== target.id);
    db.credentials.push({ userId: target.id, passwordSalt: salt, passwordHash: hash });
  }
  target.updatedAt = new Date().toISOString();

  if (isSupabaseConfigured()) {
    await updateSupabaseAdminUser({
      id: target.id,
      email: target.email,
      role: target.role,
      status: target.status,
      password: nextPassword,
    });
  }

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

app.delete('/api/admin/users/:id', requireAuth, requirePermission('users:manage'), async (req: AuthRequest, res) => {
  if (req.authUser!.role !== 'super_admin') {
    res.status(403).json({ error: 'Only a Super Admin can delete staff accounts.' });
    return;
  }

  const db = getDb();
  const target = db.profiles.find((p) => p.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (target.id === req.authUser!.id) {
    res.status(400).json({ error: 'You cannot delete your own signed-in Super Admin account.' });
    return;
  }

  const activeSuperAdmins = db.profiles.filter(
    (p) => p.role === 'super_admin' && p.status === 'active'
  );
  if (target.role === 'super_admin' && activeSuperAdmins.length <= 1) {
    res.status(400).json({ error: 'Cannot delete the sole active Super Admin.' });
    return;
  }

  if (isSupabaseConfigured()) {
    const supaDel = await deleteSupabaseAdminUser(target.id);
    if (!supaDel.ok) {
      res.status(502).json({ error: supaDel.error || 'Failed deleting staff account in Supabase.' });
      return;
    }
  }

  db.profiles = db.profiles.filter((p) => p.id !== target.id);
  db.credentials = db.credentials.filter((c) => c.userId !== target.id);

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'USER_DELETED',
    targetType: 'user',
    targetId: target.id,
    summary: `Deleted staff account ${target.email} (${target.role}).`,
  });
  saveDb(db);

  res.json({ ok: true, deletedId: target.id });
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
  if (typeof incoming.shortName === 'string' && incoming.shortName.trim()) p.shortName = incoming.shortName.trim();
  if (typeof incoming.designation === 'string' && incoming.designation.trim()) p.designation = incoming.designation.trim();
  if (typeof incoming.institution === 'string' && incoming.institution.trim()) p.institution = incoming.institution.trim();
  if (typeof incoming.location === 'string' && incoming.location.trim()) p.location = incoming.location.trim();
  if (typeof incoming.heroStatement === 'string' && incoming.heroStatement.trim()) p.heroStatement = incoming.heroStatement.trim();
  if (typeof incoming.biographyLead === 'string' && incoming.biographyLead.trim()) p.biographyLead = incoming.biographyLead.trim();
  if (Array.isArray(incoming.biographyParagraphs)) {
    p.biographyParagraphs = incoming.biographyParagraphs
      .map((para: unknown) => (typeof para === 'string' ? para.trim() : ''))
      .filter(Boolean);
  }
  if (typeof incoming.researchPhilosophy === 'string') p.researchPhilosophy = incoming.researchPhilosophy.trim();
  if (typeof incoming.googleScholarUrl === 'string' && isSafeHttpUrl(incoming.googleScholarUrl)) {
    p.googleScholarUrl = incoming.googleScholarUrl.trim();
  }
  if (typeof incoming.linkedInUrl === 'string' && isSafeHttpUrl(incoming.linkedInUrl)) {
    p.linkedInUrl = incoming.linkedInUrl.trim();
  }
  if (typeof incoming.facebookUrl === 'string') {
    const trimmed = incoming.facebookUrl.trim();
    if (!trimmed || isSafeHttpUrl(trimmed)) p.facebookUrl = trimmed;
  }
  if (typeof incoming.xUrl === 'string') {
    const trimmed = incoming.xUrl.trim();
    if (!trimmed || isSafeHttpUrl(trimmed)) p.xUrl = trimmed;
  }
  if (typeof incoming.officeEmailDisplay === 'string') p.officeEmailDisplay = incoming.officeEmailDisplay.trim();
  if (typeof incoming.officeAddressDisplay === 'string') p.officeAddressDisplay = incoming.officeAddressDisplay.trim();
  if (typeof incoming.portraitAssetId === 'string' || incoming.portraitAssetId === null) {
    p.portraitAssetId = incoming.portraitAssetId;
  }
  if (typeof incoming.cvAssetId === 'string' || incoming.cvAssetId === null) {
    p.cvAssetId = incoming.cvAssetId;
  }
  if (typeof incoming.cvApprovedForPublic === 'boolean') {
    p.cvApprovedForPublic = incoming.cvApprovedForPublic;
  }
  if (Array.isArray(incoming.careerMilestones)) {
    p.careerMilestones = (incoming.careerMilestones as unknown[])
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m, idx) => ({
        id: typeof m.id === 'string' && m.id.trim() ? m.id.trim() : `cm-${idx + 1}`,
        period: typeof m.period === 'string' ? m.period.trim() : '',
        role: typeof m.role === 'string' ? m.role.trim() : '',
        institution: typeof m.institution === 'string' ? m.institution.trim() : '',
        location: typeof m.location === 'string' ? m.location.trim() : '',
        summary: typeof m.summary === 'string' ? m.summary.trim() : '',
        verificationStatus: (
          m.verificationStatus === 'pending_office_review' ? 'pending_office_review' : 'verified'
        ) as 'verified' | 'pending_office_review',
      }))
      .filter((m) => m.role && m.institution);
  }
  if (Array.isArray(incoming.education)) {
    p.education = (incoming.education as unknown[])
      .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
      .map((e) => ({
        degree: typeof e.degree === 'string' ? e.degree.trim() : '',
        institution: typeof e.institution === 'string' ? e.institution.trim() : '',
        year: typeof e.year === 'string' ? e.year.trim() : '',
        notes: typeof e.notes === 'string' && e.notes.trim() ? e.notes.trim() : undefined,
        verificationStatus: (
          e.verificationStatus === 'pending_office_review' ? 'pending_office_review' : 'verified'
        ) as 'verified' | 'pending_office_review',
      }))
      .filter((e) => e.degree && e.institution);
  }
  if (Array.isArray(incoming.quotes)) {
    p.quotes = (incoming.quotes as unknown[])
      .filter((q): q is Record<string, unknown> => Boolean(q && typeof q === 'object'))
      .map((q, idx) => ({
        id: typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `qt-${idx + 1}`,
        text: typeof q.text === 'string' ? q.text.trim() : '',
        attribution:
          typeof q.attribution === 'string' && q.attribution.trim()
            ? q.attribution.trim()
            : undefined,
        imageAssetId:
          typeof q.imageAssetId === 'string' && q.imageAssetId.trim()
            ? q.imageAssetId.trim()
            : null,
        verificationStatus: (
          q.verificationStatus === 'pending_office_review' ? 'pending_office_review' : 'verified'
        ) as 'verified' | 'pending_office_review',
      }))
      .filter((q) => q.text || q.imageAssetId);
  }
  if (Array.isArray(incoming.highlights)) {
    p.highlights = (incoming.highlights as unknown[])
      .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
      .map((h) => ({
        label: typeof h.label === 'string' ? h.label.trim() : '',
        value: typeof h.value === 'string' ? h.value.trim() : '',
      }))
      .filter((h) => h.label && h.value);
  }
  if (incoming.scholarMetrics && typeof incoming.scholarMetrics === 'object') {
    const sm = incoming.scholarMetrics as Record<string, unknown>;
    p.scholarMetrics = {
      peerReviewedPublications: Math.max(0, Number(sm.peerReviewedPublications) || 0),
      conferenceProceedings: Math.max(0, Number(sm.conferenceProceedings) || 0),
      totalCitations: Math.max(0, Number(sm.totalCitations) || 0),
      hIndex: Math.max(0, Number(sm.hIndex) || 0),
      i10Index: Math.max(0, Number(sm.i10Index) || 0),
      asOfDate: typeof sm.asOfDate === 'string' ? sm.asOfDate.trim() : '',
    };
  }
  if (incoming.academicActivity && typeof incoming.academicActivity === 'object') {
    const aa = incoming.academicActivity as Record<string, unknown>;
    p.academicActivity = {
      summary: typeof aa.summary === 'string' ? aa.summary.trim() : '',
      phdGuided: Math.max(0, Number(aa.phdGuided) || 0),
      mtechGuided: Math.max(0, Number(aa.mtechGuided) || 0),
      mscGuided: Math.max(0, Number(aa.mscGuided) || 0),
      guideUniversities: Array.isArray(aa.guideUniversities)
        ? (aa.guideUniversities as unknown[])
            .filter((u): u is string => typeof u === 'string' && Boolean(u.trim()))
            .map((u) => u.trim())
        : [],
      phdStudents: Array.isArray(aa.phdStudents)
        ? (aa.phdStudents as unknown[])
            .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
            .map((s, idx) => ({
              sNo: Number(s.sNo) || idx + 1,
              name: typeof s.name === 'string' ? s.name.trim() : '',
              year: typeof s.year === 'string' ? s.year.trim() : '',
              thesisTitle: typeof s.thesisTitle === 'string' ? s.thesisTitle.trim() : '',
              university: typeof s.university === 'string' ? s.university.trim() : '',
            }))
            .filter((s) => s.name && s.thesisTitle)
        : [],
    };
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
    summary: 'Updated official profile, biography, quotes, career history, or CV settings.',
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

// DATA RETENTION & AUTOMATED MAINTENANCE CRON (PRD Section 10.1 & AC-13)
function executeRetentionCleanup(
  db: ReturnType<typeof getDb>,
  retentionDays: number
): { anonymizedMeetings: number; anonymizedEnquiries: number } {
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const nowIso = new Date().toISOString();

  let anonymizedMeetings = 0;
  for (const m of db.meetingRequests) {
    const isTerminal = ['Closed', 'Declined', 'Cancelled'].includes(m.status);
    const updatedMs = new Date(m.updatedAt).getTime();
    if (isTerminal && !m.anonymizedAt && updatedMs < cutoffMs) {
      m.requesterName = 'Anonymized Requester';
      m.requesterEmail = `anonymized+${m.referenceCode.toLowerCase()}@redacted.local`;
      m.phone = '';
      m.organization = '';
      m.designation = '';
      m.message = '[Redacted per office data retention policy]';
      m.alternativeAvailability = '';
      m.anonymizedAt = nowIso;
      anonymizedMeetings += 1;
    }
  }

  let anonymizedEnquiries = 0;
  for (const e of db.enquiries) {
    const updatedMs = new Date(e.updatedAt).getTime();
    if (e.status === 'Closed' && !e.anonymizedAt && updatedMs < cutoffMs) {
      e.name = 'Anonymized Sender';
      e.email = `anonymized+${e.referenceCode.toLowerCase()}@redacted.local`;
      e.organization = '';
      e.message = '[Redacted per office data retention policy]';
      e.anonymizedAt = nowIso;
      anonymizedEnquiries += 1;
    }
  }

  return { anonymizedMeetings, anonymizedEnquiries };
}

async function retryFailedMeetingNotifications(db: ReturnType<typeof getDb>): Promise<number> {
  if (!getEmailProviderSummary().configured) return 0;
  let retried = 0;
  for (const item of db.meetingRequests) {
    if (
      (item.notificationStatus === 'failed' || item.notificationStatus === 'logged_pending_smtp') &&
      (item.retryCount ?? 0) < 3
    ) {
      const notification = await dispatchMeetingNotification(
        {
          referenceCode: item.referenceCode,
          requesterName: item.requesterName,
          requesterEmail: item.requesterEmail,
          purpose: item.purpose,
          meetingMode: item.meetingMode,
          preferredSlots: item.preferredSlots,
        },
        db.siteSettings.routing
      );
      item.routingMode = db.siteSettings.routing.routingMode;
      item.routedRecipient = notification.routedRecipient;
      item.notificationStatus = notification.notificationStatus;
      item.notificationLog = notification.notificationLog;
      item.retryCount = (item.retryCount ?? 0) + 1;
      item.lastNotificationAttemptAt = new Date().toISOString();
      item.updatedAt = item.lastNotificationAttemptAt;
      retried += 1;
    }
  }
  return retried;
}

app.post('/api/admin/retention/cleanup', requireAuth, requirePermission('settings:manage'), (req: AuthRequest, res) => {
  const db = getDb();
  const envDays = Number(process.env.MEETING_RETENTION_DAYS || 365);
  const requestedDays = Number(req.body?.retentionDays);
  const retentionDays =
    Number.isFinite(requestedDays) && requestedDays >= 30 ? Math.floor(requestedDays) : envDays;

  const { anonymizedMeetings, anonymizedEnquiries } = executeRetentionCleanup(db, retentionDays);

  recordAuditLog(db, {
    actorId: req.authUser!.id,
    actorName: req.authUser!.displayName,
    actorRole: req.authUser!.role,
    action: 'RETENTION_CLEANUP_EXECUTED',
    targetType: 'privacy_retention',
    targetId: `${retentionDays}d`,
    summary: `Executed ${retentionDays}-day retention policy: anonymized ${anonymizedMeetings} meeting(s) and ${anonymizedEnquiries} enquiry record(s).`,
  });
  saveDb(db);

  res.json({ anonymizedMeetings, anonymizedEnquiries, retentionDays });
});

app.all('/api/cron/maintenance', async (req, res) => {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.authorization || '';
  const provided = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!cronSecret || !provided || !timingSafeStringEqual(provided, cronSecret)) {
    res.status(401).json({ error: 'Unauthorized cron invocation.' });
    return;
  }

  const db = getDb();
  const envDays = Number(process.env.MEETING_RETENTION_DAYS || 365);
  const retentionDays = Number.isFinite(envDays) && envDays >= 30 ? Math.floor(envDays) : 365;

  const retriedNotifications = await retryFailedMeetingNotifications(db);
  const { anonymizedMeetings, anonymizedEnquiries } = executeRetentionCleanup(db, retentionDays);

  recordAuditLog(db, {
    actorId: 'system-cron',
    actorName: 'Automated Maintenance Cron',
    actorRole: 'super_admin',
    action: 'SCHEDULED_MAINTENANCE_RUN',
    targetType: 'system',
    targetId: 'cron',
    summary: `Cron run: retried ${retriedNotifications} email(s), anonymized ${anonymizedMeetings} meeting(s) and ${anonymizedEnquiries} enquiry record(s).`,
  });
  saveDb(db);

  res.json({ ok: true, retriedNotifications, anonymizedMeetings, anonymizedEnquiries });
});

// AUDIT LOGS
app.get('/api/admin/audit-logs', requireAuth, requirePermission('audit:view'), async (_req, res) => {
  if (isSupabaseConfigured()) {
    const remoteLogs = await listAuditLogsFromSupabase(500);
    if (remoteLogs) {
      res.json({ items: remoteLogs });
      return;
    }
  }
  const db = getDb();
  res.json({ items: db.auditLogs });
});

// Return JSON 404 for unknown API paths
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function injectRouteSeoIntoHtml(html: string, req: Request): string {
  const db = getDb();
  const reqPath = req.path || '/';
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const canonicalUrl = `${baseUrl}${reqPath}`;

  const profileName = db.siteSettings.profile.fullName || 'Academic Portfolio';
  let title = `${profileName} — Academic & Professional Portfolio`;
  let description =
    db.siteSettings.profile.heroStatement ||
    `Official academic and professional portfolio of ${profileName}.`;
  let extraJsonLd: Record<string, unknown> | null = null;

  const detailMatch = reqPath.match(/^\/(publications|research|articles|media)\/([^/]+)$/);
  if (detailMatch) {
    const slug = decodeURIComponent(detailMatch[2]);
    const item = db.contentItems.find((i) => i.slug === slug && i.status === 'published');
    if (item) {
      title = `${item.title} — ${profileName}`;
      description = item.summary || description;
      if (item.contentType === 'publication' && item.publication) {
        extraJsonLd = {
          '@context': 'https://schema.org',
          '@type': 'ScholarlyArticle',
          headline: item.title,
          description: item.summary,
          datePublished: String(item.publication.publicationYear),
          isPartOf: { '@type': 'Periodical', name: item.publication.journalOrSource },
          author: item.publication.authors.map((a) => ({ '@type': 'Person', name: a.authorName })),
          url: canonicalUrl,
        };
      } else if (item.contentType === 'article') {
        extraJsonLd = {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: item.title,
          description: item.summary,
          datePublished: item.publishedAt || item.createdAt,
          author: { '@type': 'Person', name: profileName },
          url: canonicalUrl,
        };
      }
    }
  } else if (reqPath === '/about') {
    title = `About & Career — ${profileName}`;
  } else if (reqPath === '/publications') {
    title = `Publications Archive — ${profileName}`;
  } else if (reqPath === '/research') {
    title = `Research Programs — ${profileName}`;
  } else if (reqPath === '/connect') {
    title = `Connect & Request a Meeting — Office of ${profileName}`;
  }

  let updated = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtmlAttr(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${escapeHtmlAttr(description)}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`
    );

  const canonicalTag = `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`;
  const jsonLdTag = extraJsonLd
    ? `<script type="application/ld+json">${JSON.stringify(extraJsonLd).replace(/</g, '\\u003c')}</script>`
    : '';

  updated = updated.replace('</head>', `  ${canonicalTag}\n  ${jsonLdTag}\n  </head>`);
  return updated;
}

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC DIST SERVER (Skipped on Vercel/tests)
// ============================================================================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      if (!fs.existsSync(indexPath)) {
        res.status(404).send('Production build not found.');
        return;
      }
      const rawHtml = fs.readFileSync(indexPath, 'utf-8');
      res.type('text/html').send(injectRouteSeoIntoHtml(rawHtml, req));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portfolio & CMS server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;
