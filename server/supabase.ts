import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AssetRecord } from '../src/shared/types.ts';
import type { PortfolioDatabase } from './store.ts';

export const SUPABASE_PUBLIC_BUCKET =
  process.env.SUPABASE_STORAGE_PUBLIC_BUCKET?.trim() || 'portfolio-public';
export const SUPABASE_PRIVATE_BUCKET =
  process.env.SUPABASE_STORAGE_PRIVATE_BUCKET?.trim() || 'portfolio-private';

const STATE_SETTING_KEY = 'portfolio_app_state';

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (cachedClient) return cachedClient;

  cachedClient = createClient(
    process.env.SUPABASE_URL!.trim(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
  return cachedClient;
}

export async function loadPortfolioStateFromSupabase(): Promise<PortfolioDatabase | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('site_settings')
      .select('value')
      .eq('key', STATE_SETTING_KEY)
      .maybeSingle();

    if (error) {
      console.error('[supabase] Failed reading portfolio state:', error.message);
      return null;
    }

    if (data?.value && typeof data.value === 'object') {
      return data.value as PortfolioDatabase;
    }
    return null;
  } catch (err) {
    console.error('[supabase] Unexpected error reading state:', err);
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

    // 1. Persist canonical full state + public profile + routing settings
    const settingsRows = [
      {
        key: STATE_SETTING_KEY,
        value: db,
        updated_by: db.siteSettings.updatedBy || 'system',
        updated_at: now,
      },
      {
        key: 'profile',
        value: db.siteSettings.profile,
        updated_by: db.siteSettings.updatedBy || 'system',
        updated_at: now,
      },
      {
        key: 'routing',
        value: db.siteSettings.routing,
        updated_by: db.siteSettings.updatedBy || 'system',
        updated_at: now,
      },
    ];

    const { error: settingsErr } = await client
      .from('site_settings')
      .upsert(settingsRows, { onConflict: 'key' });

    if (settingsErr) {
      console.error('[supabase] site_settings upsert error:', settingsErr.message);
      return { ok: false, error: settingsErr.message };
    }

    // 2. Mirror structured content items into normalized relational tables for SQL/BI queries & backups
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
        },
        created_by: item.createdBy,
        updated_by: item.updatedBy,
        published_at: item.publishedAt ?? null,
        created_at: item.createdAt,
        updated_at: item.updatedAt,
      }));
      await client.from('content_items').upsert(contentRows, { onConflict: 'id' });

      const pubRows = db.contentItems
        .filter((item) => item.contentType === 'publication' && item.publication)
        .map((item) => ({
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
      if (pubRows.length > 0) {
        await client.from('publications').upsert(pubRows, { onConflict: 'content_item_id' });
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
        await client.from('gallery_photos').upsert(galleryRows, { onConflict: 'content_item_id' });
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
        created_at: e.createdAt,
        updated_at: e.updatedAt,
      }));
      await client.from('enquiries').upsert(enqRows, { onConflict: 'id' });
    }

    if (db.assets.length > 0) {
      const assetRows = db.assets.map((a) => ({
        id: a.id,
        bucket_name: a.accessLevel === 'public' ? SUPABASE_PUBLIC_BUCKET : SUPABASE_PRIVATE_BUCKET,
        storage_path: a.storagePath,
        original_name: a.originalName,
        mime_type: a.mimeType,
        size_bytes: a.sizeBytes,
        checksum: a.checksum,
        access_level: a.accessLevel,
        category: a.category,
        uploaded_by: a.uploadedBy,
        created_at: a.createdAt,
      }));
      await client.from('assets').upsert(assetRows, { onConflict: 'id' });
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

export async function uploadBufferToSupabaseStorage(
  asset: AssetRecord,
  buffer: Buffer
): Promise<{ ok: boolean; bucket: string; error?: string }> {
  const client = getSupabaseAdminClient();
  const bucket = asset.accessLevel === 'public' ? SUPABASE_PUBLIC_BUCKET : SUPABASE_PRIVATE_BUCKET;
  if (!client) return { ok: false, bucket, error: 'Supabase not configured' };

  const { error } = await client.storage.from(bucket).upload(asset.storagePath, buffer, {
    contentType: asset.mimeType,
    upsert: true,
    cacheControl: asset.accessLevel === 'public' ? '3600' : '60',
  });

  if (error) {
    return { ok: false, bucket, error: error.message };
  }
  return { ok: true, bucket };
}

export async function downloadAssetFromSupabaseStorage(
  asset: AssetRecord
): Promise<{ ok: boolean; buffer?: Buffer; signedUrl?: string; error?: string }> {
  const client = getSupabaseAdminClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };

  const bucket = asset.accessLevel === 'public' ? SUPABASE_PUBLIC_BUCKET : SUPABASE_PRIVATE_BUCKET;

  // For private assets, generate a short-lived signed URL (120s) or fetch securely on the server
  const { data, error } = await client.storage.from(bucket).download(asset.storagePath);
  if (error || !data) {
    return { ok: false, error: error?.message || 'File not found in Supabase Storage' };
  }

  const arrayBuffer = await data.arrayBuffer();
  return { ok: true, buffer: Buffer.from(arrayBuffer) };
}

export async function moveAssetBetweenSupabaseBuckets(
  asset: AssetRecord,
  previousAccess: 'public' | 'private',
  nextAccess: 'public' | 'private'
): Promise<void> {
  if (previousAccess === nextAccess) return;
  const client = getSupabaseAdminClient();
  if (!client) return;

  const fromBucket = previousAccess === 'public' ? SUPABASE_PUBLIC_BUCKET : SUPABASE_PRIVATE_BUCKET;
  const toBucket = nextAccess === 'public' ? SUPABASE_PUBLIC_BUCKET : SUPABASE_PRIVATE_BUCKET;

  const { data, error } = await client.storage.from(fromBucket).download(asset.storagePath);
  if (error || !data) return;

  const buf = Buffer.from(await data.arrayBuffer());
  const uploadRes = await client.storage.from(toBucket).upload(asset.storagePath, buf, {
    contentType: asset.mimeType,
    upsert: true,
  });
  if (!uploadRes.error) {
    await client.storage.from(fromBucket).remove([asset.storagePath]);
  }
}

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
