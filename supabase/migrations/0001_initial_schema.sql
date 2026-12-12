-- ============================================================================
-- Dr. Madhavan Nair Rajeevan — Academic Portfolio & Office CMS
-- Supabase PostgreSQL Migration 0001: Core Relational Schema, Indexes,
-- Full-Text Search, Storage Buckets, and Row Level Security (RLS)
-- Aligned with VC_Academic_Portfolio_PRD_v1.0 (Sections 3.5, 8, 9.5, 10, 13.3)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Linked to Supabase Auth; zero passwords stored in app tables)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'publisher', 'editor', 'pa_coordinator', 'vc_viewer')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper: resolve authenticated user's active role (prevents recursive RLS)
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles
  WHERE id = auth.uid() AND status = 'active'
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 2. CONTENT ITEMS (Master editorial table across all public/CMS modules)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.content_items (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL CHECK (
    content_type IN ('publication', 'research', 'article', 'blog', 'media', 'talk_event', 'award', 'resource', 'gallery')
  ),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'review', 'published', 'unpublished', 'archived')
  ),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'pending_office_review' CHECK (
    verification_status IN ('verified', 'pending_office_review')
  ),
  tags TEXT[] NOT NULL DEFAULT '{}',
  external_source_url TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  search_vector TSVECTOR GENERATED ALWAYS AS (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(body, ''))
  ) STORED
);

CREATE INDEX IF NOT EXISTS idx_content_items_type_status ON public.content_items (content_type, status);
CREATE INDEX IF NOT EXISTS idx_content_items_published_at ON public.content_items (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_items_search ON public.content_items USING GIN (search_vector);

-- ----------------------------------------------------------------------------
-- 3. PUBLICATIONS & AUTHORS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.publications (
  content_item_id TEXT PRIMARY KEY REFERENCES public.content_items(id) ON DELETE CASCADE,
  publication_type TEXT NOT NULL,
  journal_or_source TEXT NOT NULL,
  publication_year INTEGER NOT NULL CHECK (publication_year BETWEEN 1950 AND 2100),
  doi TEXT,
  volume TEXT,
  issue TEXT,
  pages TEXT,
  abstract TEXT NOT NULL DEFAULT '',
  source_url TEXT,
  research_area TEXT NOT NULL DEFAULT '',
  pdf_asset_id TEXT,
  pdf_authorized_for_public BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_publications_year ON public.publications (publication_year DESC);
CREATE INDEX IF NOT EXISTS idx_publications_doi ON public.publications (lower(doi)) WHERE doi IS NOT NULL AND doi <> '';

CREATE TABLE IF NOT EXISTS public.publication_authors (
  id BIGSERIAL PRIMARY KEY,
  publication_id TEXT NOT NULL REFERENCES public.publications(content_item_id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  author_order INTEGER NOT NULL DEFAULT 1,
  affiliation TEXT
);

CREATE INDEX IF NOT EXISTS idx_publication_authors_pub ON public.publication_authors (publication_id, author_order);

-- ----------------------------------------------------------------------------
-- 4. RESEARCH PROJECTS, MEDIA ITEMS, EVENTS & PHOTO GALLERY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.research_projects (
  content_item_id TEXT PRIMARY KEY REFERENCES public.content_items(id) ON DELETE CASCADE,
  research_area TEXT NOT NULL,
  collaborators TEXT[] NOT NULL DEFAULT '{}',
  start_date TEXT,
  end_date TEXT,
  project_status TEXT NOT NULL DEFAULT 'Active',
  external_url TEXT,
  image_url TEXT,
  related_slugs TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS public.media_items (
  content_item_id TEXT PRIMARY KEY REFERENCES public.content_items(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  media_type TEXT NOT NULL,
  external_url TEXT NOT NULL,
  embed_url TEXT,
  thumbnail_url TEXT,
  duration TEXT,
  recorded_date TEXT
);

CREATE TABLE IF NOT EXISTS public.events (
  content_item_id TEXT PRIMARY KEY REFERENCES public.content_items(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  event_date TEXT NOT NULL,
  venue TEXT NOT NULL,
  event_type TEXT NOT NULL,
  role TEXT NOT NULL,
  external_url TEXT
);

CREATE TABLE IF NOT EXISTS public.gallery_photos (
  content_item_id TEXT PRIMARY KEY REFERENCES public.content_items(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  asset_id TEXT,
  alt_text TEXT NOT NULL,
  caption TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Academic & Institutional',
  captured_date TEXT,
  location TEXT,
  photographer_credit TEXT
);

-- ----------------------------------------------------------------------------
-- 5. ASSETS (Metadata in Postgres; file bytes in Supabase Storage buckets)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assets (
  id TEXT PRIMARY KEY,
  bucket_name TEXT NOT NULL CHECK (bucket_name IN ('portfolio-public', 'portfolio-private')),
  storage_path TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  checksum TEXT NOT NULL,
  access_level TEXT NOT NULL DEFAULT 'private' CHECK (access_level IN ('public', 'private')),
  category TEXT NOT NULL DEFAULT 'document' CHECK (category IN ('portrait', 'document', 'image', 'cv')),
  uploaded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. MEETING REQUESTS & GENERAL ENQUIRIES (Strictly private to office roles)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meeting_requests (
  id TEXT PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  phone TEXT,
  organization TEXT,
  designation TEXT,
  purpose TEXT NOT NULL,
  message TEXT NOT NULL,
  preferred_slots JSONB NOT NULL DEFAULT '[]'::jsonb,
  alternative_availability TEXT,
  meeting_mode TEXT NOT NULL CHECK (meeting_mode IN ('online', 'in_person', 'phone')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  routing_mode TEXT NOT NULL CHECK (routing_mode IN ('PA_EMAIL', 'VC_EMAIL')),
  routed_recipient TEXT NOT NULL,
  notification_status TEXT NOT NULL CHECK (notification_status IN ('sent', 'logged_pending_smtp', 'failed')),
  notification_log TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New' CHECK (
    status IN ('New', 'Under Review', 'More Information Required', 'Proposed', 'Confirmed', 'Declined', 'Cancelled', 'Closed')
  ),
  assigned_to TEXT,
  internal_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meeting_requests_status_created ON public.meeting_requests (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.enquiries (
  id TEXT PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  organization TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Review', 'Responded', 'Closed')),
  internal_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. SITE SETTINGS, SNAPSHOT STORE & AUDIT LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs (timestamp DESC);

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES (Deny-by-default; Least Privilege)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publication_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: Users read own profile; only Super Admin manages roles
DROP POLICY IF EXISTS profiles_self_or_super_admin_read ON public.profiles;
CREATE POLICY profiles_self_or_super_admin_read ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS profiles_super_admin_write ON public.profiles;
CREATE POLICY profiles_super_admin_write ON public.profiles
  FOR ALL USING (public.current_user_role() = 'super_admin')
  WITH CHECK (public.current_user_role() = 'super_admin');

-- Content Items: Public reads published only; CMS roles read/write per RBAC
DROP POLICY IF EXISTS content_public_read ON public.content_items;
CREATE POLICY content_public_read ON public.content_items
  FOR SELECT USING (status = 'published' OR public.current_user_role() IS NOT NULL);

DROP POLICY IF EXISTS content_editor_write ON public.content_items;
CREATE POLICY content_editor_write ON public.content_items
  FOR INSERT WITH CHECK (public.current_user_role() IN ('super_admin', 'publisher', 'editor'));

DROP POLICY IF EXISTS content_editor_update ON public.content_items;
CREATE POLICY content_editor_update ON public.content_items
  FOR UPDATE USING (public.current_user_role() IN ('super_admin', 'publisher', 'editor'))
  WITH CHECK (
    public.current_user_role() IN ('super_admin', 'publisher')
    OR (public.current_user_role() = 'editor' AND status IN ('draft', 'review'))
  );

DROP POLICY IF EXISTS content_super_admin_delete ON public.content_items;
CREATE POLICY content_super_admin_delete ON public.content_items
  FOR DELETE USING (public.current_user_role() = 'super_admin');

-- Child content tables inherit published visibility from content_items
DROP POLICY IF EXISTS publications_read ON public.publications;
CREATE POLICY publications_read ON public.publications
  FOR SELECT USING (
    public.current_user_role() IS NOT NULL
    OR EXISTS (SELECT 1 FROM public.content_items c WHERE c.id = content_item_id AND c.status = 'published')
  );

DROP POLICY IF EXISTS publications_write ON public.publications;
CREATE POLICY publications_write ON public.publications
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'publisher', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'publisher', 'editor'));

DROP POLICY IF EXISTS pub_authors_read ON public.publication_authors;
CREATE POLICY pub_authors_read ON public.publication_authors
  FOR SELECT USING (
    public.current_user_role() IS NOT NULL
    OR EXISTS (SELECT 1 FROM public.content_items c WHERE c.id = publication_id AND c.status = 'published')
  );

DROP POLICY IF EXISTS pub_authors_write ON public.publication_authors;
CREATE POLICY pub_authors_write ON public.publication_authors
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'publisher', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'publisher', 'editor'));

DROP POLICY IF EXISTS research_read ON public.research_projects;
CREATE POLICY research_read ON public.research_projects
  FOR SELECT USING (
    public.current_user_role() IS NOT NULL
    OR EXISTS (SELECT 1 FROM public.content_items c WHERE c.id = content_item_id AND c.status = 'published')
  );

DROP POLICY IF EXISTS research_write ON public.research_projects;
CREATE POLICY research_write ON public.research_projects
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'publisher', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'publisher', 'editor'));

DROP POLICY IF EXISTS media_read ON public.media_items;
CREATE POLICY media_read ON public.media_items
  FOR SELECT USING (
    public.current_user_role() IS NOT NULL
    OR EXISTS (SELECT 1 FROM public.content_items c WHERE c.id = content_item_id AND c.status = 'published')
  );

DROP POLICY IF EXISTS media_write ON public.media_items;
CREATE POLICY media_write ON public.media_items
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'publisher', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'publisher', 'editor'));

DROP POLICY IF EXISTS events_read ON public.events;
CREATE POLICY events_read ON public.events
  FOR SELECT USING (
    public.current_user_role() IS NOT NULL
    OR EXISTS (SELECT 1 FROM public.content_items c WHERE c.id = content_item_id AND c.status = 'published')
  );

DROP POLICY IF EXISTS events_write ON public.events;
CREATE POLICY events_write ON public.events
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'publisher', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'publisher', 'editor'));

DROP POLICY IF EXISTS gallery_read ON public.gallery_photos;
CREATE POLICY gallery_read ON public.gallery_photos
  FOR SELECT USING (
    public.current_user_role() IS NOT NULL
    OR EXISTS (SELECT 1 FROM public.content_items c WHERE c.id = content_item_id AND c.status = 'published')
  );

DROP POLICY IF EXISTS gallery_write ON public.gallery_photos;
CREATE POLICY gallery_write ON public.gallery_photos
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'publisher', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'publisher', 'editor'));

-- Assets: Public reads public assets only; authenticated editors manage uploads
DROP POLICY IF EXISTS assets_read ON public.assets;
CREATE POLICY assets_read ON public.assets
  FOR SELECT USING (access_level = 'public' OR public.current_user_role() IS NOT NULL);

DROP POLICY IF EXISTS assets_write ON public.assets;
CREATE POLICY assets_write ON public.assets
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'publisher', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'publisher', 'editor'));

-- Meeting requests & enquiries: NEVER readable by anon; restricted to Super Admin, PA, VC Viewer
DROP POLICY IF EXISTS meeting_requests_office_read ON public.meeting_requests;
CREATE POLICY meeting_requests_office_read ON public.meeting_requests
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'pa_coordinator', 'vc_viewer'));

DROP POLICY IF EXISTS meeting_requests_office_update ON public.meeting_requests;
CREATE POLICY meeting_requests_office_update ON public.meeting_requests
  FOR UPDATE USING (public.current_user_role() IN ('super_admin', 'pa_coordinator'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'pa_coordinator'));

DROP POLICY IF EXISTS enquiries_office_read ON public.enquiries;
CREATE POLICY enquiries_office_read ON public.enquiries
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'pa_coordinator', 'vc_viewer'));

DROP POLICY IF EXISTS enquiries_office_update ON public.enquiries;
CREATE POLICY enquiries_office_update ON public.enquiries
  FOR UPDATE USING (public.current_user_role() IN ('super_admin', 'pa_coordinator'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'pa_coordinator'));

-- Site settings: Public may read only 'profile'; routing & state restricted to Super Admin
DROP POLICY IF EXISTS site_settings_read ON public.site_settings;
CREATE POLICY site_settings_read ON public.site_settings
  FOR SELECT USING (key = 'profile' OR public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS site_settings_super_admin_write ON public.site_settings;
CREATE POLICY site_settings_super_admin_write ON public.site_settings
  FOR ALL USING (public.current_user_role() = 'super_admin')
  WITH CHECK (public.current_user_role() = 'super_admin');

-- Audit logs: Read-only for Super Admin & Publisher; writes performed by server service role
DROP POLICY IF EXISTS audit_logs_read ON public.audit_logs;
CREATE POLICY audit_logs_read ON public.audit_logs
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'publisher'));

-- ----------------------------------------------------------------------------
-- 9. SUPABASE STORAGE BUCKETS & POLICIES (Public vs. Private-by-Default)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('portfolio-public', 'portfolio-public', true, 5242880, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('portfolio-private', 'portfolio-private', false, 5242880, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS storage_public_read ON storage.objects;
CREATE POLICY storage_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'portfolio-public');

DROP POLICY IF EXISTS storage_private_admin_read ON storage.objects;
CREATE POLICY storage_private_admin_read ON storage.objects
  FOR SELECT USING (
    bucket_id = 'portfolio-private'
    AND public.current_user_role() IN ('super_admin', 'publisher', 'editor', 'vc_viewer')
  );

DROP POLICY IF EXISTS storage_editor_write ON storage.objects;
CREATE POLICY storage_editor_write ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id IN ('portfolio-public', 'portfolio-private')
    AND public.current_user_role() IN ('super_admin', 'publisher', 'editor')
  );

DROP POLICY IF EXISTS storage_super_admin_delete ON storage.objects;
CREATE POLICY storage_super_admin_delete ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('portfolio-public', 'portfolio-private')
    AND public.current_user_role() IN ('super_admin', 'publisher')
  );
