import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AnalyticsSummary,
  AssetRecord,
  AuditLogRecord,
  ContentItem,
  ContentType,
  EnquiryRecord,
  MeetingRequestRecord,
  ProfileSettings,
  RoutingSettings,
  UserProfile,
} from '../src/shared/types.ts';
import type { PortfolioDatabase } from './store.ts';
import { normalizeUserRole } from '../src/shared/validation.ts';

export const SUPABASE_PUBLIC_BUCKET =
  process.env.SUPABASE_STORAGE_PUBLIC_BUCKET?.trim() || 'portfolio-public';

let cachedAdminClient: SupabaseClient | null = null;
let cachedPublicClient: SupabaseClient | null = null;

function getSupabaseSecretKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ''
  );
}

function getSupabasePublishableKey(): string {
  return (
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    ''
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL?.trim() && getSupabaseSecretKey());
}

export function isSupabaseAuthEnabled(): boolean {
  return Boolean(
    isSupabaseConfigured() && (getSupabasePublishableKey() || getSupabaseSecretKey())
  );
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedAdminClient) return cachedAdminClient;

  cachedAdminClient = createClient(process.env.SUPABASE_URL!.trim(), getSupabaseSecretKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedAdminClient;
}

export function getSupabaseAuthClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedPublicClient) return cachedPublicClient;

  const key = getSupabasePublishableKey() || getSupabaseSecretKey();
  cachedPublicClient = createClient(process.env.SUPABASE_URL!.trim(), key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedPublicClient;
}

// ============================================================================
// ROW MAPPERS (Normalized PostgreSQL <-> ContentItem Domain Model)
// ============================================================================
function mapRelationalRowToContentItem(row: Record<string, any>): ContentItem {
  const meta = (row.metadata && typeof row.metadata === 'object' ? row.metadata : {}) as Record<
    string,
    any
  >;
  const pubRow = Array.isArray(row.publications) ? row.publications[0] : row.publications;
  const resRow = Array.isArray(row.research_projects)
    ? row.research_projects[0]
    : row.research_projects;
  const mediaRow = Array.isArray(row.media_items) ? row.media_items[0] : row.media_items;
  const eventRow = Array.isArray(row.events) ? row.events[0] : row.events;
  const galleryRow = Array.isArray(row.gallery_photos) ? row.gallery_photos[0] : row.gallery_photos;

  const item: ContentItem = {
    id: row.id,
    contentType: row.content_type as ContentType,
    title: row.title,
    slug: row.slug,
    summary: row.summary || '',
    body: row.body || '',
    status: row.status,
    featured: Boolean(row.featured),
    verificationStatus: row.verification_status || 'pending_office_review',
    tags: Array.isArray(row.tags) ? row.tags : [],
    externalSourceUrl: row.external_source_url ?? undefined,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    publishedAt: row.published_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (pubRow) {
    const authorsRaw = Array.isArray(pubRow.publication_authors) ? pubRow.publication_authors : [];
    const authors = authorsRaw
      .slice()
      .sort((a: any, b: any) => (a.author_order ?? 1) - (b.author_order ?? 1))
      .map((a: any) => ({
        authorName: a.author_name,
        authorOrder: a.author_order ?? 1,
        affiliation: a.affiliation ?? undefined,
      }));
    item.publication = {
      publicationType: pubRow.publication_type,
      journalOrSource: pubRow.journal_or_source,
      publicationYear: pubRow.publication_year,
      doi: pubRow.doi ?? undefined,
      volume: pubRow.volume ?? undefined,
      issue: pubRow.issue ?? undefined,
      pages: pubRow.pages ?? undefined,
      abstract: pubRow.abstract || '',
      citation: typeof meta.citation === 'string' && meta.citation ? meta.citation : undefined,
      sourceUrl: pubRow.source_url ?? undefined,
      researchArea: pubRow.research_area || '',
      authors,
      pdfAssetId: pubRow.pdf_asset_id ?? null,
      pdfAuthorizedForPublic: Boolean(pubRow.pdf_authorized_for_public),
    };
  }

  if (resRow) {
    item.research = {
      researchArea: resRow.research_area,
      collaborators: Array.isArray(resRow.collaborators) ? resRow.collaborators : [],
      startDate: resRow.start_date ?? undefined,
      endDate: resRow.end_date ?? undefined,
      projectStatus: resRow.project_status,
      externalUrl: resRow.external_url ?? undefined,
      imageUrl: resRow.image_url ?? undefined,
      relatedSlugs: Array.isArray(resRow.related_slugs) ? resRow.related_slugs : [],
    };
  }

  if (mediaRow) {
    item.media = {
      provider: mediaRow.provider,
      mediaType: mediaRow.media_type,
      externalUrl: mediaRow.external_url,
      embedUrl: mediaRow.embed_url ?? null,
      thumbnailUrl: mediaRow.thumbnail_url ?? undefined,
      duration: mediaRow.duration ?? undefined,
      recordedDate: mediaRow.recorded_date ?? undefined,
    };
  }

  if (eventRow) {
    item.talkEvent = {
      eventName: eventRow.event_name,
      eventDate: eventRow.event_date,
      venue: eventRow.venue,
      eventType: eventRow.event_type,
      role: eventRow.role,
      externalUrl: eventRow.external_url ?? undefined,
    };
  }

  if (galleryRow) {
    item.gallery = {
      imageUrl: galleryRow.image_url,
      assetId: galleryRow.asset_id ?? null,
      altText: galleryRow.alt_text,
      caption: galleryRow.caption,
      category: galleryRow.category,
      capturedDate: galleryRow.captured_date ?? undefined,
      location: galleryRow.location ?? undefined,
      photographerCredit: galleryRow.photographer_credit ?? undefined,
    };
  }

  if (meta.award) item.award = meta.award;
  if (meta.resource) item.resource = meta.resource;
  if (typeof meta.researchArea === 'string' && meta.researchArea) item.researchArea = meta.researchArea;
  if (meta.writingType) item.writingType = meta.writingType;
  if (meta.articleType) item.articleType = meta.articleType;
  if (typeof meta.pressOutlet === 'string' && meta.pressOutlet) item.pressOutlet = meta.pressOutlet;
  if (typeof meta.displayOrder === 'number' && Number.isFinite(meta.displayOrder)) {
    item.displayOrder = meta.displayOrder;
  }
  if (typeof meta.eventGroup === 'string' && meta.eventGroup.trim()) {
    item.eventGroup = meta.eventGroup.trim();
  }

  return item;
}

const CONTENT_SELECT = `
  *,
  publications(*, publication_authors(*)),
  research_projects(*),
  media_items(*),
  events(*),
  gallery_photos(*)
`;

// ============================================================================
// NORMALIZED POSTGRESQL QUERIES (PRD Section 8.4: FTS, Indexes, Pagination)
// ============================================================================
export async function queryPublishedContentFromSupabase(params: {
  type?: string;
  q?: string;
  year?: string;
  publicationType?: string;
  author?: string;
  topic?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: ContentItem[]; total: number } | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  try {
    let query = client
      .from('content_items')
      .select(CONTENT_SELECT, { count: 'exact' })
      .eq('status', 'published');

    if (params.type) {
      query = query.eq('content_type', params.type);
    }

    if (params.q && params.q.trim()) {
      const term = params.q.trim();
      query = query.textSearch('search_vector', term, {
        type: 'websearch',
        config: 'english',
      });
    }

    if (params.topic && params.topic.trim()) {
      query = query.contains('tags', [params.topic.trim()]);
    }

    const limit = Math.min(Math.max(params.limit ?? 100, 1), 500);
    const offset = Math.max(params.offset ?? 0, 0);

    const { data, error, count } = await query
      .order('published_at', { ascending: false, nullsFirst: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('[supabase] Relational query failed:', error.message);
      return null;
    }

    let items = (data ?? []).map(mapRelationalRowToContentItem);

    // Apply child-table filters if requested
    if (params.year) {
      const yNum = Number(params.year);
      if (!Number.isNaN(yNum)) {
        items = items.filter((item) => {
          const y =
            item.publication?.publicationYear ??
            item.award?.year ??
            item.resource?.publishedYear;
          return y === yNum;
        });
      }
    }
    if (params.publicationType) {
      items = items.filter(
        (item) => item.publication?.publicationType === params.publicationType
      );
    }
    if (params.author) {
      const authLower = params.author.trim().toLowerCase();
      items = items.filter((item) =>
        item.publication?.authors.some((a) =>
          a.authorName.toLowerCase().includes(authLower)
        )
      );
    }

    return { items, total: count ?? items.length };
  } catch (err) {
    console.error('[supabase] Unexpected relational query error:', err);
    return null;
  }
}

export async function getPublishedContentBySlugFromSupabase(
  slug: string
): Promise<ContentItem | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('content_items')
      .select(CONTENT_SELECT)
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (error || !data) return null;
    return mapRelationalRowToContentItem(data);
  } catch {
    return null;
  }
}

// ============================================================================
// FULL RELATIONAL LOAD & SYNC (Normalized PostgreSQL Tables — No JSON Blob)
// ============================================================================
function mapAuditLogRow(l: any): AuditLogRecord {
  return {
    id: l.id,
    actorId: l.actor_id,
    actorName: l.actor_name,
    actorRole: l.actor_role,
    action: l.action,
    targetType: l.target_type,
    targetId: l.target_id,
    summary: l.summary,
    timestamp: l.timestamp,
  };
}

export async function loadPortfolioStateFromSupabase(): Promise<PortfolioDatabase | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  try {
    const [
      settingsRes,
      contentRes,
      assetsRes,
      meetingsRes,
      enquiriesRes,
      auditRes,
      profilesRes,
    ] = await Promise.all([
      client.from('site_settings').select('key, value, updated_by, updated_at'),
      client.from('content_items').select(CONTENT_SELECT).order('updated_at', { ascending: false }),
      client.from('assets').select('*').order('created_at', { ascending: false }),
      client.from('meeting_requests').select('*').order('created_at', { ascending: false }),
      client.from('enquiries').select('*').order('created_at', { ascending: false }),
      client.from('audit_logs').select('*').order('timestamp', { ascending: false }).limit(500),
      client.from('profiles').select('*').order('created_at', { ascending: true }),
    ]);

    if (contentRes.error) {
      console.error('[supabase] Failed reading relational tables:', contentRes.error.message);
      return null;
    }

    const contentRows = contentRes.data ?? [];
    const settingsMap = new Map<string, { value: any; updated_by: string; updated_at: string }>();
    for (const row of settingsRes.data ?? []) {
      settingsMap.set(row.key, row);
    }

    // If normalized content_items table is empty, check if initial seed is needed
    if (contentRows.length === 0 && !settingsMap.has('profile')) {
      return null;
    }

    const profileSetting = settingsMap.get('profile');
    const routingSetting = settingsMap.get('routing');
    const analyticsSetting = settingsMap.get('analytics');
    const countersSetting = settingsMap.get('counters');
    const authMetaSetting = settingsMap.get('auth_meta');

    if (!profileSetting?.value || !routingSetting?.value) {
      return null;
    }

    const contentItems: ContentItem[] = contentRows.map(mapRelationalRowToContentItem);

    const assets: AssetRecord[] = (assetsRes.data ?? []).map((a: any) => ({
      id: a.id,
      storagePath: a.storage_path,
      originalName: a.original_name,
      mimeType: a.mime_type,
      sizeBytes: Number(a.size_bytes),
      checksum: a.checksum,
      category: a.category,
      uploadedBy: a.uploaded_by,
      createdAt: a.created_at,
      version: a.version ?? 1,
      previousVersions: Array.isArray(a.previous_versions) ? a.previous_versions : [],
    }));

    const meetingRequests: MeetingRequestRecord[] = (meetingsRes.data ?? []).map((m: any) => ({
      id: m.id,
      referenceCode: m.reference_code,
      requesterName: m.requester_name,
      requesterEmail: m.requester_email,
      phone: m.phone ?? '',
      organization: m.organization ?? '',
      designation: m.designation ?? '',
      purpose: m.purpose,
      message: m.message,
      preferredSlots: Array.isArray(m.preferred_slots) ? m.preferred_slots : [],
      alternativeAvailability: m.alternative_availability ?? '',
      meetingMode: m.meeting_mode,
      timezone: m.timezone || 'Asia/Kolkata',
      consentAccepted: Boolean(m.consent_accepted),
      routingMode: m.routing_mode,
      routedRecipient: m.routed_recipient,
      notificationStatus: m.notification_status,
      notificationLog: m.notification_log || '',
      retryCount: m.retry_count ?? 0,
      lastNotificationAttemptAt: m.last_notification_attempt_at ?? null,
      anonymizedAt: m.anonymized_at ?? null,
      status: m.status,
      assignedTo: m.assigned_to ?? undefined,
      internalNotes: m.internal_notes || '',
      createdAt: m.created_at,
      updatedAt: m.updated_at,
    }));

    const enquiries: EnquiryRecord[] = (enquiriesRes.data ?? []).map((e: any) => ({
      id: e.id,
      referenceCode: e.reference_code,
      name: e.name,
      email: e.email,
      organization: e.organization ?? '',
      subject: e.subject,
      message: e.message,
      consentAccepted: Boolean(e.consent_accepted),
      status: e.status,
      internalNotes: e.internal_notes || '',
      anonymizedAt: e.anonymized_at ?? null,
      createdAt: e.created_at,
      updatedAt: e.updated_at,
    }));

    const auditLogs: AuditLogRecord[] = (auditRes.data ?? []).map(mapAuditLogRow);

    const profiles: UserProfile[] = (profilesRes.data ?? []).map((p: any) => ({
      id: p.id,
      email: p.email,
      displayName: p.display_name,
      role: normalizeUserRole(p.role),
      status: p.status,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    }));

    const authMeta = (authMetaSetting?.value ?? {}) as {
      adminBootstrapped?: boolean;
      sessionSecret?: string;
    };

    const hasSupabaseSuperAdmin = profiles.some(
      (p) => p.role === 'super_admin' && p.status === 'active'
    );

    return {
      schemaVersion: 2,
      adminBootstrapped: Boolean(authMeta.adminBootstrapped) || hasSupabaseSuperAdmin,
      sessionSecret: authMeta.sessionSecret,
      revokedSessions: [],
      profiles,
      credentials: [],
      contentItems,
      assets,
      meetingRequests,
      enquiries,
      siteSettings: {
        profile: profileSetting.value as ProfileSettings,
        routing: routingSetting.value as RoutingSettings,
        updatedBy: profileSetting.updated_by || 'system',
        updatedAt: profileSetting.updated_at || new Date().toISOString(),
      },
      auditLogs,
      analytics: analyticsSetting?.value as AnalyticsSummary | undefined,
      counters: (countersSetting?.value as { meetingSeq: number; enquirySeq: number }) ?? {
        meetingSeq: meetingRequests.length,
        enquirySeq: enquiries.length,
      },
    };
  } catch (err) {
    console.error('[supabase] Unexpected error reading relational tables:', err);
    return null;
  }
}

// ============================================================================
// LIGHTWEIGHT SNAPSHOT QUERIES (Fast cold-start paths without 7-table join)
// ============================================================================
export async function loadProfileSnapshotFromSupabase(): Promise<{
  profile: ProfileSettings;
  officeTimezone: string;
} | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('site_settings')
      .select('key, value')
      .in('key', ['profile', 'routing']);
    if (error || !data) return null;

    let profile: ProfileSettings | null = null;
    let officeTimezone = 'Asia/Kolkata';
    for (const row of data) {
      if (row.key === 'profile' && row.value) {
        profile = { ...(row.value as ProfileSettings) };
      } else if (row.key === 'routing' && row.value && typeof (row.value as any).officeTimezone === 'string') {
        officeTimezone = (row.value as any).officeTimezone || 'Asia/Kolkata';
      }
    }
    if (!profile || !profile.fullName?.trim()) return null;

    if (profile.portraitAssetId && (!profile.portraitUrl || profile.portraitUrl.startsWith('/api/assets/'))) {
      const { data: assetRow } = await client
        .from('assets')
        .select('storage_path')
        .eq('id', profile.portraitAssetId)
        .maybeSingle();
      if (assetRow?.storage_path) {
        const { data: pub } = client.storage
          .from(SUPABASE_PUBLIC_BUCKET)
          .getPublicUrl(assetRow.storage_path);
        if (pub?.publicUrl) {
          profile.portraitUrl = pub.publicUrl;
        }
      }
    }

    return { profile, officeTimezone };
  } catch (err) {
    console.error('[supabase] Profile snapshot query failed:', err);
    return null;
  }
}

export async function loadAuthSnapshotFromSupabase(): Promise<{
  adminBootstrapped: boolean;
  profiles: UserProfile[];
} | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;
  try {
    const [authMetaRes, profilesRes] = await Promise.all([
      client.from('site_settings').select('value').eq('key', 'auth_meta').maybeSingle(),
      client.from('profiles').select('*').order('created_at', { ascending: true }),
    ]);
    if (profilesRes.error) return null;

    const profiles: UserProfile[] = (profilesRes.data ?? []).map((p: any) => ({
      id: p.id,
      email: p.email,
      displayName: p.display_name,
      role: normalizeUserRole(p.role),
      status: p.status,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    }));
    const authMeta = (authMetaRes.data?.value ?? {}) as { adminBootstrapped?: boolean };
    const hasSupabaseSuperAdmin = profiles.some(
      (p) => p.role === 'super_admin' && p.status === 'active'
    );
    return {
      adminBootstrapped: Boolean(authMeta.adminBootstrapped) || hasSupabaseSuperAdmin,
      profiles,
    };
  } catch (err) {
    console.error('[supabase] Auth snapshot query failed:', err);
    return null;
  }
}

export async function loadVersionSnapshotFromSupabase(): Promise<string | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;
  try {
    const [profileRes, countRes, latestRes] = await Promise.all([
      client.from('site_settings').select('updated_at').eq('key', 'profile').maybeSingle(),
      client
        .from('content_items')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'published'),
      client
        .from('content_items')
        .select('updated_at')
        .eq('status', 'published')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (profileRes.error && countRes.error) return null;
    const siteUpdated = profileRes.data?.updated_at || '';
    const publishedCount = countRes.count ?? 0;
    const latestContent = latestRes.data?.updated_at || '';
    return `${siteUpdated}|${publishedCount}|${latestContent}`;
  } catch {
    return null;
  }
}

export async function syncPortfolioStateToSupabase(db: PortfolioDatabase): Promise<{
  ok: boolean;
  error?: string;
}> {
  const client = getSupabaseAdminClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  try {
    const now = new Date().toISOString();

    // 1. Persist structured site_settings keys (without monolithic JSON blob)
    // Guard: never overwrite live profile, routing, or auth_meta with unhydrated empty defaults.
    const settingsRows: Array<{
      key: string;
      value: unknown;
      updated_by: string;
      updated_at: string;
    }> = [];

    if (db.siteSettings.profile?.fullName?.trim() && db.siteSettings.profile?.heroStatement?.trim()) {
      settingsRows.push({
        key: 'profile',
        value: db.siteSettings.profile,
        updated_by: db.siteSettings.updatedBy || 'system',
        updated_at: now,
      });
    } else {
      console.warn('[supabase] Refusing to upsert empty or incomplete profile into site_settings.');
    }

    if (db.siteSettings.routing?.paEmail?.trim() || db.siteSettings.routing?.vcEmail?.trim()) {
      settingsRows.push({
        key: 'routing',
        value: db.siteSettings.routing,
        updated_by: db.siteSettings.updatedBy || 'system',
        updated_at: now,
      });
    } else {
      console.warn('[supabase] Refusing to upsert empty routing into site_settings.');
    }

    if (db.counters.meetingSeq > 0 || db.counters.enquirySeq > 0) {
      settingsRows.push({
        key: 'counters',
        value: db.counters,
        updated_by: db.siteSettings.updatedBy || 'system',
        updated_at: now,
      });
    }

    if (db.adminBootstrapped) {
      settingsRows.push({
        key: 'auth_meta',
        value: {
          adminBootstrapped: db.adminBootstrapped,
          sessionSecret: db.sessionSecret,
        },
        updated_by: db.siteSettings.updatedBy || 'system',
        updated_at: now,
      });
    }

    if (db.analytics) {
      settingsRows.push({
        key: 'analytics',
        value: db.analytics,
        updated_by: 'analytics',
        updated_at: now,
      });
    }

    if (settingsRows.length > 0) {
      const { error: settingsErr } = await client
        .from('site_settings')
        .upsert(settingsRows, { onConflict: 'key' });

      if (settingsErr) {
        console.error('[supabase] site_settings upsert error:', settingsErr.message);
        return { ok: false, error: settingsErr.message };
      }
    }

    // 2. Sync normalized content_items + all child tables
    if (db.contentItems.length > 0) {
      const contentRows = db.contentItems.map((item) => ({
        id: item.id,
        content_type: item.contentType,
        title: item.title,
        slug: item.slug,
        summary: item.summary,
        body: item.body,
        status: item.status,
        featured: item.featured,
        verification_status: item.verificationStatus,
        tags: item.tags,
        external_source_url: item.externalSourceUrl ?? null,
        metadata: {
          award: item.award ?? null,
          resource: item.resource ?? null,
          researchArea: item.researchArea ?? null,
          writingType: item.writingType ?? null,
          articleType: item.articleType ?? null,
          pressOutlet: item.pressOutlet ?? null,
          citation: item.publication?.citation ?? null,
          displayOrder:
            typeof item.displayOrder === 'number' && Number.isFinite(item.displayOrder)
              ? item.displayOrder
              : null,
          eventGroup: item.eventGroup ?? null,
        },
        created_by: item.createdBy,
        updated_by: item.updatedBy,
        published_at: item.publishedAt ?? null,
        created_at: item.createdAt,
        updated_at: item.updatedAt,
      }));
      const { error: contentErr } = await client
        .from('content_items')
        .upsert(contentRows, { onConflict: 'id' });
      if (contentErr) {
        console.error('[supabase] content_items batch upsert error:', contentErr.message);
        for (const row of contentRows) {
          const { error: rowErr } = await client
            .from('content_items')
            .upsert(row, { onConflict: 'id' });
          if (rowErr) {
            console.error(`[supabase] content_items row "${row.id}" upsert error:`, rowErr.message);
          }
        }
      }

      const pubItems = db.contentItems.filter(
        (item) => item.contentType === 'publication' && item.publication
      );
      if (pubItems.length > 0) {
        const pubRows = pubItems.map((item) => ({
          content_item_id: item.id,
          publication_type: item.publication!.publicationType,
          journal_or_source: item.publication!.journalOrSource,
          publication_year: item.publication!.publicationYear,
          doi: item.publication!.doi ?? null,
          volume: item.publication!.volume ?? null,
          issue: item.publication!.issue ?? null,
          pages: item.publication!.pages ?? null,
          abstract: item.publication!.abstract,
          source_url: item.publication!.sourceUrl ?? null,
          research_area: item.publication!.researchArea,
          pdf_asset_id: item.publication!.pdfAssetId ?? null,
          pdf_authorized_for_public: Boolean(item.publication!.pdfAuthorizedForPublic),
        }));
        await client.from('publications').upsert(pubRows, { onConflict: 'content_item_id' });

        // Refresh publication_authors cleanly per publication
        const pubIds = pubItems.map((p) => p.id);
        await client.from('publication_authors').delete().in('publication_id', pubIds);
        const authorRows = pubItems.flatMap((item) =>
          (item.publication!.authors ?? []).map((a, index) => ({
            publication_id: item.id,
            author_name: a.authorName,
            author_order: a.authorOrder || index + 1,
            affiliation: a.affiliation ?? null,
          }))
        );
        if (authorRows.length > 0) {
          await client.from('publication_authors').insert(authorRows);
        }
      }

      const researchRows = db.contentItems
        .filter((item) => item.contentType === 'research' && item.research)
        .map((item) => ({
          content_item_id: item.id,
          research_area: item.research!.researchArea,
          collaborators: item.research!.collaborators ?? [],
          start_date: item.research!.startDate ?? null,
          end_date: item.research!.endDate ?? null,
          project_status: item.research!.projectStatus,
          external_url: item.research!.externalUrl ?? null,
          image_url: item.research!.imageUrl ?? null,
          related_slugs: item.research!.relatedSlugs ?? [],
        }));
      if (researchRows.length > 0) {
        await client
          .from('research_projects')
          .upsert(researchRows, { onConflict: 'content_item_id' });
      }

      const mediaRows = db.contentItems
        .filter((item) => item.contentType === 'media' && item.media)
        .map((item) => ({
          content_item_id: item.id,
          provider: item.media!.provider,
          media_type: item.media!.mediaType,
          external_url: item.media!.externalUrl,
          embed_url: item.media!.embedUrl ?? null,
          thumbnail_url: item.media!.thumbnailUrl ?? null,
          duration: item.media!.duration ?? null,
          recorded_date: item.media!.recordedDate ?? null,
        }));
      if (mediaRows.length > 0) {
        await client.from('media_items').upsert(mediaRows, { onConflict: 'content_item_id' });
      }
      const nonMediaIds = db.contentItems
        .filter((item) => item.contentType !== 'media' || !item.media)
        .map((item) => item.id);
      if (nonMediaIds.length > 0) {
        await client.from('media_items').delete().in('content_item_id', nonMediaIds);
      }

      const eventRows = db.contentItems
        .filter((item) => item.contentType === 'talk_event' && item.talkEvent)
        .map((item) => ({
          content_item_id: item.id,
          event_name: item.talkEvent!.eventName,
          event_date: item.talkEvent!.eventDate,
          venue: item.talkEvent!.venue,
          event_type: item.talkEvent!.eventType,
          role: item.talkEvent!.role,
          external_url: item.talkEvent!.externalUrl ?? null,
        }));
      if (eventRows.length > 0) {
        await client.from('events').upsert(eventRows, { onConflict: 'content_item_id' });
      }

      const galleryRows = db.contentItems
        .filter((item) => item.contentType === 'gallery' && item.gallery)
        .map((item) => ({
          content_item_id: item.id,
          image_url: item.gallery!.imageUrl,
          asset_id: item.gallery!.assetId ?? null,
          alt_text: item.gallery!.altText,
          caption: item.gallery!.caption,
          category: item.gallery!.category,
          captured_date: item.gallery!.capturedDate ?? null,
          location: item.gallery!.location ?? null,
          photographer_credit: item.gallery!.photographerCredit ?? null,
        }));
      if (galleryRows.length > 0) {
        await client
          .from('gallery_photos')
          .upsert(galleryRows, { onConflict: 'content_item_id' });
      }
    }

    if (db.meetingRequests.length > 0) {
      const mtgRows = db.meetingRequests.map((m) => ({
        id: m.id,
        reference_code: m.referenceCode,
        requester_name: m.requesterName,
        requester_email: m.requesterEmail,
        phone: m.phone ?? null,
        organization: m.organization ?? null,
        designation: m.designation ?? null,
        purpose: m.purpose,
        message: m.message,
        preferred_slots: m.preferredSlots,
        alternative_availability: m.alternativeAvailability ?? null,
        meeting_mode: m.meetingMode,
        timezone: m.timezone,
        consent_accepted: m.consentAccepted,
        routing_mode: m.routingMode,
        routed_recipient: m.routedRecipient,
        notification_status: m.notificationStatus,
        notification_log: m.notificationLog,
        retry_count: m.retryCount ?? 0,
        last_notification_attempt_at: m.lastNotificationAttemptAt ?? null,
        anonymized_at: m.anonymizedAt ?? null,
        status: m.status,
        assigned_to: m.assignedTo ?? null,
        internal_notes: m.internalNotes,
        created_at: m.createdAt,
        updated_at: m.updatedAt,
      }));
      await client.from('meeting_requests').upsert(mtgRows, { onConflict: 'id' });
    }

    if (db.enquiries.length > 0) {
      const enqRows = db.enquiries.map((e) => ({
        id: e.id,
        reference_code: e.referenceCode,
        name: e.name,
        email: e.email,
        organization: e.organization ?? null,
        subject: e.subject,
        message: e.message,
        consent_accepted: e.consentAccepted,
        status: e.status,
        internal_notes: e.internalNotes,
        anonymized_at: e.anonymizedAt ?? null,
        created_at: e.createdAt,
        updated_at: e.updatedAt,
      }));
      await client.from('enquiries').upsert(enqRows, { onConflict: 'id' });
    }

    if (db.assets.length > 0) {
      const assetRows = db.assets.map((a) => ({
        id: a.id,
        bucket_name: SUPABASE_PUBLIC_BUCKET,
        storage_path: a.storagePath,
        original_name: a.originalName,
        mime_type: a.mimeType,
        size_bytes: a.sizeBytes,
        checksum: a.checksum,
        access_level: 'public',
        category: a.category,
        uploaded_by: a.uploadedBy,
        version: a.version ?? 1,
        previous_versions: a.previousVersions ?? [],
        created_at: a.createdAt,
      }));
      const { error: assetsErr } = await client
        .from('assets')
        .upsert(assetRows, { onConflict: 'id' });
      if (assetsErr) {
        console.error('[supabase] assets upsert error:', assetsErr.message);
      }
    }

    if (db.auditLogs.length > 0) {
      const recentAudit = db.auditLogs.slice(0, 50).map((log) => ({
        id: log.id,
        actor_id: log.actorId,
        actor_name: log.actorName,
        actor_role: log.actorRole,
        action: log.action,
        target_type: log.targetType,
        target_id: log.targetId,
        summary: log.summary,
        timestamp: log.timestamp,
      }));
      await client.from('audit_logs').upsert(recentAudit, { onConflict: 'id' });
    }

    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Supabase sync error';
    console.error('[supabase] Sync failed:', message);
    return { ok: false, error: message };
  }
}

// ============================================================================
// DISTRIBUTED RATE LIMITING & SESSION REVOCATION (Serverless-safe)
// ============================================================================
export async function updateAnalyticsInSupabase(
  analytics: AnalyticsSummary
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseAdminClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  try {
    const { error } = await client.from('site_settings').upsert(
      {
        key: 'analytics',
        value: analytics,
        updated_by: 'analytics',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );
    if (error) {
      console.error('[supabase] analytics upsert error:', error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown analytics upsert error';
    return { ok: false, error: message };
  }
}

export async function checkDistributedRateLimitInSupabase(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<boolean | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  try {
    const { data, error } = await client.rpc('check_rate_limit', {
      p_key: key,
      p_max_requests: maxRequests,
      p_window_ms: windowMs,
    });
    if (error || typeof data !== 'boolean') return null;
    return data;
  } catch {
    return null;
  }
}

export async function revokeSessionInSupabase(sid: string, expiresAt: string): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    await client.from('revoked_sessions').upsert({ sid, expires_at: expiresAt }, { onConflict: 'sid' });
  } catch {
    // Non-fatal fallback
  }
}

export async function isSessionRevokedInSupabase(sid: string): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client) return false;
  try {
    const { data } = await client
      .from('revoked_sessions')
      .select('sid')
      .eq('sid', sid)
      .maybeSingle();
    return Boolean(data?.sid);
  } catch {
    return false;
  }
}

// ============================================================================
// SUPABASE STORAGE HELPERS
// ============================================================================
export async function uploadBufferToSupabaseStorage(
  asset: AssetRecord,
  buffer: Buffer
): Promise<{ ok: boolean; bucket: string; error?: string }> {
  const client = getSupabaseAdminClient();
  const bucket = SUPABASE_PUBLIC_BUCKET;
  if (!client) return { ok: false, bucket, error: 'Supabase not configured' };

  const { error } = await client.storage.from(bucket).upload(asset.storagePath, buffer, {
    contentType: asset.mimeType,
    upsert: true,
    cacheControl: '3600',
  });

  if (error) {
    return { ok: false, bucket, error: error.message };
  }
  return { ok: true, bucket };
}

export async function createSupabaseSignedUploadUrl(
  storagePath: string
): Promise<{ ok: boolean; bucket: string; signedUrl?: string; token?: string; error?: string }> {
  const client = getSupabaseAdminClient();
  const bucket = SUPABASE_PUBLIC_BUCKET;
  if (!client) return { ok: false, bucket, error: 'Supabase not configured' };

  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUploadUrl(storagePath, { upsert: true });
  if (error || !data) {
    return { ok: false, bucket, error: error?.message || 'Failed to create signed upload URL' };
  }
  return { ok: true, bucket, signedUrl: data.signedUrl, token: data.token };
}

export async function inspectSupabaseStorageObject(
  storagePath: string
): Promise<{ ok: boolean; sizeBytes?: number; headerBytes?: Uint8Array; error?: string }> {
  const client = getSupabaseAdminClient();
  const bucket = SUPABASE_PUBLIC_BUCKET;
  const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!client || !supabaseUrl || !serviceKey) {
    return { ok: false, error: 'Supabase not configured' };
  }

  const { data: info, error: infoErr } = await client.storage.from(bucket).info(storagePath);
  if (infoErr || !info) {
    return { ok: false, error: infoErr?.message || 'Uploaded file not found in Supabase Storage.' };
  }
  const sizeBytes = Number(info.size ?? info.metadata?.size ?? 0);

  const rangeRes = await fetch(
    `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURIComponent(storagePath)}`,
    {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Range: 'bytes=0-15',
      },
    }
  );
  if (!rangeRes.ok) {
    return { ok: false, error: `Could not read uploaded file header (HTTP ${rangeRes.status}).` };
  }
  const headerBytes = new Uint8Array(await rangeRes.arrayBuffer());
  return { ok: true, sizeBytes, headerBytes };
}

export async function removeSupabaseStorageObject(storagePath: string): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  await client.storage.from(SUPABASE_PUBLIC_BUCKET).remove([storagePath]);
}

export async function downloadAssetFromSupabaseStorage(
  asset: AssetRecord,
  variant: 'original' | 'thumb' = 'original'
): Promise<{ ok: boolean; buffer?: Buffer; signedUrl?: string; error?: string }> {
  const client = getSupabaseAdminClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  const bucket = SUPABASE_PUBLIC_BUCKET;

  const useTransform =
    variant === 'thumb' &&
    asset.mimeType.startsWith('image/') &&
    process.env.SUPABASE_IMAGE_TRANSFORMS === 'true';

  if (useTransform) {
    const transformed = await client.storage.from(bucket).download(asset.storagePath, {
      transform: { width: 320, height: 320, resize: 'cover' },
    });
    if (!transformed.error && transformed.data) {
      const arrayBuffer = await transformed.data.arrayBuffer();
      return { ok: true, buffer: Buffer.from(arrayBuffer) };
    }
  }

  const { data, error } = await client.storage.from(bucket).download(asset.storagePath);
  if (error || !data) {
    return { ok: false, error: error?.message || 'File not found in Supabase Storage' };
  }

  const arrayBuffer = await data.arrayBuffer();
  return { ok: true, buffer: Buffer.from(arrayBuffer) };
}

// ============================================================================
// SUPABASE AUTH & TOTP MFA HELPERS (PRD Section 7.4, 8.2, 10)
// ============================================================================
export async function verifySupabaseAuthUser(accessToken: string): Promise<{
  id: string;
  email: string;
} | null> {
  const client = getSupabaseAdminClient();
  if (!client || !accessToken) return null;

  try {
    const { data, error } = await client.auth.getUser(accessToken);
    if (error || !data?.user?.email) return null;
    return {
      id: data.user.id,
      email: data.user.email.toLowerCase(),
    };
  } catch {
    return null;
  }
}

export async function signInViaSupabaseAuth(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  userId?: string;
  email?: string;
  accessToken?: string;
  mfaRequired?: boolean;
  factorId?: string;
  error?: string;
}> {
  const authClient = getSupabaseAuthClient();
  if (!authClient) return { ok: false, error: 'Supabase Auth not configured' };

  try {
    const { data, error } = await authClient.auth.signInWithPassword({ email, password });
    if (error || !data.user || !data.session) {
      return { ok: false, error: error?.message || 'Invalid Supabase credentials' };
    }

    // Check if user has a verified TOTP factor requiring MFA step-up (aal2)
    const { data: aalData } = await authClient.auth.mfa.getAuthenticatorAssuranceLevel(
      data.session.access_token
    );
    if (aalData && aalData.nextLevel === 'aal2' && aalData.currentLevel !== 'aal2') {
      const { data: factors } = await authClient.auth.mfa.listFactors();
      const totpFactor = factors?.totp?.find((f) => f.status === 'verified');
      if (totpFactor) {
        return {
          ok: true,
          userId: data.user.id,
          email: data.user.email?.toLowerCase() ?? email,
          accessToken: data.session.access_token,
          mfaRequired: true,
          factorId: totpFactor.id,
        };
      }
    }

    return {
      ok: true,
      userId: data.user.id,
      email: data.user.email?.toLowerCase() ?? email,
      accessToken: data.session.access_token,
      mfaRequired: false,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Supabase sign-in failed',
    };
  }
}

export async function verifySupabaseMfaChallenge(
  accessToken: string,
  factorId: string,
  code: string
): Promise<{ ok: boolean; userId?: string; email?: string; error?: string }> {
  const url = process.env.SUPABASE_URL?.trim();
  const key = getSupabasePublishableKey() || getSupabaseSecretKey();
  if (!url || !key) return { ok: false, error: 'Supabase Auth not configured' };

  try {
    const scopedClient = createClient(url, key, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: challenge, error: challengeErr } = await scopedClient.auth.mfa.challenge({
      factorId,
    });
    if (challengeErr || !challenge) {
      return { ok: false, error: challengeErr?.message || 'Unable to start MFA challenge' };
    }

    const { error: verifyErr } = await scopedClient.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: code.trim(),
    });
    if (verifyErr) {
      return { ok: false, error: verifyErr.message || 'Invalid MFA verification code' };
    }

    const verifiedUser = await verifySupabaseAuthUser(accessToken);
    if (!verifiedUser) {
      return { ok: false, error: 'Unable to verify MFA session user' };
    }
    return { ok: true, userId: verifiedUser.id, email: verifiedUser.email };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'MFA verification failed' };
  }
}

export async function findActiveProfileInSupabaseByEmail(
  email: string
): Promise<UserProfile | null> {
  const client = getSupabaseAdminClient();
  if (!client || !email) return null;
  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('email', email.toLowerCase())
      .eq('status', 'active')
      .maybeSingle();
    if (error || !data) return null;
    return {
      id: data.id,
      email: data.email,
      displayName: data.display_name,
      role: normalizeUserRole(data.role),
      status: data.status,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  } catch {
    return null;
  }
}

export async function provisionSupabaseAuthUser(input: {
  email: string;
  password: string;
  displayName: string;
  role: string;
}): Promise<{ ok: boolean; userId?: string; error?: string }> {
  const client = getSupabaseAdminClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  try {
    const { data, error } = await client.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { display_name: input.displayName, role: input.role },
    });
    if (error || !data.user) {
      return { ok: false, error: error?.message || 'Could not create Supabase Auth user' };
    }

    await client.from('profiles').upsert(
      {
        id: data.user.id,
        email: input.email.toLowerCase(),
        display_name: input.displayName,
        role: input.role,
        status: 'active',
      },
      { onConflict: 'email' }
    );

    return { ok: true, userId: data.user.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Supabase user provisioning failed',
    };
  }
}

export async function sendSupabasePasswordRecovery(
  email: string,
  redirectTo?: string
): Promise<{ ok: boolean; error?: string }> {
  const authClient = getSupabaseAuthClient();
  if (!authClient) return { ok: false, error: 'Supabase Auth not configured' };

  try {
    const { error } = await authClient.auth.resetPasswordForEmail(
      email,
      redirectTo ? { redirectTo } : undefined
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Password recovery failed',
    };
  }
}

export async function updateSupabasePasswordWithToken(
  accessToken: string,
  newPassword: string
): Promise<{ ok: boolean; email?: string; error?: string }> {
  const verified = await verifySupabaseAuthUser(accessToken);
  const adminClient = getSupabaseAdminClient();
  if (!verified || !adminClient) {
    return { ok: false, error: 'Invalid or expired password recovery token.' };
  }
  const { error } = await adminClient.auth.admin.updateUserById(verified.id, {
    password: newPassword,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, email: verified.email };
}

export async function updateSupabaseAdminUser(input: {
  id: string;
  email: string;
  role?: string;
  status?: 'active' | 'inactive';
  password?: string;
}): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      input.id
    );
    if (isUuid) {
      if (input.password) {
        await client.auth.admin.updateUserById(input.id, { password: input.password });
      }
      await client
        .from('profiles')
        .update({
          ...(input.role ? { role: input.role } : {}),
          ...(input.status ? { status: input.status } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', input.id);
    }
  } catch {
    // Non-fatal fallback
  }
}

export async function deleteSupabaseAdminUser(
  id: string
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseAdminClient();
  if (!client) return { ok: true };
  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (isUuid) {
      const { error: authErr } = await client.auth.admin.deleteUser(id);
      if (authErr) {
        console.warn('[supabase] auth.admin.deleteUser warning:', authErr.message);
      }
    }
    const { error: profErr } = await client.from('profiles').delete().eq('id', id);
    if (profErr) {
      return { ok: false, error: profErr.message };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed deleting user from Supabase',
    };
  }
}

export async function listSupabaseMfaFactors(accessToken: string): Promise<{
  ok: boolean;
  factors: Array<{ id: string; friendlyName: string; status: string }>;
}> {
  const url = process.env.SUPABASE_URL?.trim();
  const key = getSupabasePublishableKey() || getSupabaseSecretKey();
  if (!url || !key || !accessToken) return { ok: false, factors: [] };

  try {
    const scopedClient = createClient(url, key, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await scopedClient.auth.mfa.listFactors();
    if (error) return { ok: false, factors: [] };
    return {
      ok: true,
      factors: (data?.totp ?? []).map((f) => ({
        id: f.id,
        friendlyName: f.friendly_name || 'Authenticator App',
        status: f.status,
      })),
    };
  } catch {
    return { ok: false, factors: [] };
  }
}

export async function enrollSupabaseTotpFactor(
  accessToken: string,
  friendlyName = 'VC Office Authenticator'
): Promise<{
  ok: boolean;
  factorId?: string;
  qrCode?: string;
  secret?: string;
  uri?: string;
  error?: string;
}> {
  const url = process.env.SUPABASE_URL?.trim();
  const key = getSupabasePublishableKey() || getSupabaseSecretKey();
  if (!url || !key) return { ok: false, error: 'Supabase Auth not configured' };

  try {
    const scopedClient = createClient(url, key, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await scopedClient.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName,
    });
    if (error || !data) {
      return { ok: false, error: error?.message || 'Unable to start 2FA enrollment' };
    }
    return {
      ok: true,
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : '2FA enrollment failed' };
  }
}

export async function verifySupabaseTotpEnrollment(
  accessToken: string,
  factorId: string,
  code: string
): Promise<{ ok: boolean; error?: string }> {
  const res = await verifySupabaseMfaChallenge(accessToken, factorId, code);
  return { ok: res.ok, error: res.error };
}

export async function unenrollSupabaseTotpFactor(
  accessToken: string,
  factorId: string
): Promise<{ ok: boolean; error?: string }> {
  const url = process.env.SUPABASE_URL?.trim();
  const key = getSupabasePublishableKey() || getSupabaseSecretKey();
  if (!url || !key) return { ok: false, error: 'Supabase Auth not configured' };

  try {
    const scopedClient = createClient(url, key, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await scopedClient.auth.mfa.unenroll({ factorId });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to disable 2FA' };
  }
}

export async function listAuditLogsFromSupabase(
  limit = 500
): Promise<AuditLogRecord[] | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('audit_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(limit);
    if (error || !data) return null;
    return data.map(mapAuditLogRow);
  } catch {
    return null;
  }
}

export async function logAuditToSupabase(entry: AuditLogRecord): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    await client.from('audit_logs').insert({
      id: entry.id,
      actor_id: entry.actorId,
      actor_name: entry.actorName,
      actor_role: entry.actorRole,
      action: entry.action,
      target_type: entry.targetType,
      target_id: entry.targetId,
      summary: entry.summary,
      timestamp: entry.timestamp,
    });
  } catch {
    // Synced with saveDb as well
  }
}

export async function deleteMeetingOrEnquiryRecordsFromSupabase(
  table: 'meeting_requests' | 'enquiries',
  ids: string[]
): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client || ids.length === 0) return;
  try {
    await client.from(table).delete().in('id', ids);
  } catch {
    // Non-fatal
  }
}

export async function upsertSingleMeetingInSupabase(m: MeetingRequestRecord): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  const { error } = await client.from('meeting_requests').upsert(
    {
      id: m.id,
      reference_code: m.referenceCode,
      requester_name: m.requesterName,
      requester_email: m.requesterEmail,
      phone: m.phone ?? null,
      organization: m.organization ?? null,
      designation: m.designation ?? null,
      purpose: m.purpose,
      message: m.message,
      preferred_slots: m.preferredSlots,
      alternative_availability: m.alternativeAvailability ?? null,
      meeting_mode: m.meetingMode,
      timezone: m.timezone,
      consent_accepted: m.consentAccepted,
      routing_mode: m.routingMode,
      routed_recipient: m.routedRecipient,
      notification_status: m.notificationStatus,
      notification_log: m.notificationLog,
      retry_count: m.retryCount ?? 0,
      last_notification_attempt_at: m.lastNotificationAttemptAt ?? null,
      anonymized_at: m.anonymizedAt ?? null,
      status: m.status,
      assigned_to: m.assignedTo ?? null,
      internal_notes: m.internalNotes,
      created_at: m.createdAt,
      updated_at: m.updatedAt,
    },
    { onConflict: 'id' }
  );
  if (error) {
    console.error('[supabase] meeting upsert failed:', error.message);
  }
}

export async function upsertSingleEnquiryInSupabase(e: EnquiryRecord): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  const { error } = await client.from('enquiries').upsert(
    {
      id: e.id,
      reference_code: e.referenceCode,
      name: e.name,
      email: e.email,
      organization: e.organization ?? null,
      subject: e.subject,
      message: e.message,
      consent_accepted: e.consentAccepted,
      status: e.status,
      internal_notes: e.internalNotes,
      anonymized_at: e.anonymizedAt ?? null,
      created_at: e.createdAt,
      updated_at: e.updatedAt,
    },
    { onConflict: 'id' }
  );
  if (error) {
    console.error('[supabase] enquiry upsert failed:', error.message);
  }
}

export async function updateCountersInSupabase(counters: {
  meetingSeq: number;
  enquirySeq: number;
}): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  const { error } = await client
    .from('site_settings')
    .upsert(
      { key: 'counters', value: counters, updated_by: 'system', updated_at: new Date().toISOString() },
      { onConflict: 'key' }
    );
  if (error) {
    console.error('[supabase] counters update failed:', error.message);
  }
}
