-- ============================================================================
-- Migration 0004: Consolidate RBAC Roles to 3 Roles
-- Roles: super_admin | editor | pa_coordinator (PA / Coordinator & Approver)
-- Removes 'publisher' and merges 'vc_viewer' into 'pa_coordinator'.
-- ============================================================================

-- 1. Migrate any legacy profile rows before tightening the CHECK constraint
UPDATE public.profiles
SET role = 'pa_coordinator', updated_at = NOW()
WHERE role = 'vc_viewer';

UPDATE public.profiles
SET role = 'editor', updated_at = NOW()
WHERE role = 'publisher';

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('super_admin', 'editor', 'pa_coordinator'));

-- 2. Update RLS policies for consolidated roles
DROP POLICY IF EXISTS content_editor_write ON public.content_items;
CREATE POLICY content_editor_write ON public.content_items
  FOR INSERT WITH CHECK (public.current_user_role() IN ('super_admin', 'editor'));

DROP POLICY IF EXISTS content_editor_update ON public.content_items;
CREATE POLICY content_editor_update ON public.content_items
  FOR UPDATE USING (public.current_user_role() IN ('super_admin', 'editor', 'pa_coordinator'))
  WITH CHECK (
    public.current_user_role() IN ('super_admin', 'pa_coordinator')
    OR (public.current_user_role() = 'editor' AND status IN ('draft', 'review'))
  );

DROP POLICY IF EXISTS publications_write ON public.publications;
CREATE POLICY publications_write ON public.publications
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'editor'));

DROP POLICY IF EXISTS pub_authors_write ON public.publication_authors;
CREATE POLICY pub_authors_write ON public.publication_authors
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'editor'));

DROP POLICY IF EXISTS research_write ON public.research_projects;
CREATE POLICY research_write ON public.research_projects
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'editor'));

DROP POLICY IF EXISTS media_write ON public.media_items;
CREATE POLICY media_write ON public.media_items
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'editor'));

DROP POLICY IF EXISTS events_write ON public.events;
CREATE POLICY events_write ON public.events
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'editor'));

DROP POLICY IF EXISTS gallery_write ON public.gallery_photos;
CREATE POLICY gallery_write ON public.gallery_photos
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'editor'));

DROP POLICY IF EXISTS assets_write ON public.assets;
CREATE POLICY assets_write ON public.assets
  FOR ALL USING (public.current_user_role() IN ('super_admin', 'editor'))
  WITH CHECK (public.current_user_role() IN ('super_admin', 'editor'));

DROP POLICY IF EXISTS meeting_requests_office_read ON public.meeting_requests;
CREATE POLICY meeting_requests_office_read ON public.meeting_requests
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'pa_coordinator'));

DROP POLICY IF EXISTS enquiries_office_read ON public.enquiries;
CREATE POLICY enquiries_office_read ON public.enquiries
  FOR SELECT USING (public.current_user_role() IN ('super_admin', 'pa_coordinator'));

DROP POLICY IF EXISTS audit_logs_read ON public.audit_logs;
CREATE POLICY audit_logs_read ON public.audit_logs
  FOR SELECT USING (public.current_user_role() = 'super_admin');

DROP POLICY IF EXISTS storage_private_admin_read ON storage.objects;
CREATE POLICY storage_private_admin_read ON storage.objects
  FOR SELECT USING (
    bucket_id = 'portfolio-private'
    AND public.current_user_role() IN ('super_admin', 'editor', 'pa_coordinator')
  );

DROP POLICY IF EXISTS storage_editor_write ON storage.objects;
CREATE POLICY storage_editor_write ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id IN ('portfolio-public', 'portfolio-private')
    AND public.current_user_role() IN ('super_admin', 'editor')
  );

DROP POLICY IF EXISTS storage_super_admin_delete ON storage.objects;
CREATE POLICY storage_super_admin_delete ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('portfolio-public', 'portfolio-private')
    AND public.current_user_role() = 'super_admin'
  );
