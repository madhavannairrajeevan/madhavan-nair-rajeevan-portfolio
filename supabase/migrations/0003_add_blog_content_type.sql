-- ============================================================================
-- Migration 0003: Add 'blog' content type to public.content_items
-- Run this in Supabase SQL Editor if upgrading an existing database.
-- ============================================================================

ALTER TABLE public.content_items
  DROP CONSTRAINT IF EXISTS content_items_content_type_check;

ALTER TABLE public.content_items
  ADD CONSTRAINT content_items_content_type_check CHECK (
    content_type IN (
      'publication',
      'research',
      'article',
      'blog',
      'media',
      'talk_event',
      'award',
      'resource',
      'gallery'
    )
  );
