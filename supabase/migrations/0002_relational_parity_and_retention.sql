-- ============================================================================
-- Dr. Madhavan Nair Rajeevan — Academic Portfolio & Office CMS
-- Supabase PostgreSQL Migration 0002: Relational Parity, Distributed Rate
-- Limiting, Session Revocation, Asset Versioning, Email Retries & Retention
-- ============================================================================

-- 1. Asset versioning (PRD Section 7.3: retain record of file replacements)
ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS previous_versions JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Meeting request retry tracking & privacy retention (PRD AC-13, Section 10.1)
ALTER TABLE public.meeting_requests
  ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_notification_attempt_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS anonymized_at TIMESTAMPTZ;

ALTER TABLE public.enquiries
  ADD COLUMN IF NOT EXISTS anonymized_at TIMESTAMPTZ;

-- 3. Reference sequence counters (collision-free across serverless instances)
CREATE SEQUENCE IF NOT EXISTS public.meeting_reference_seq START WITH 103;
CREATE SEQUENCE IF NOT EXISTS public.enquiry_reference_seq START WITH 102;

-- 4. Distributed rate limiting (PRD Section 10 & AC-16 across serverless cold starts)
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key TEXT PRIMARY KEY,
  timestamps BIGINT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key TEXT,
  p_max_requests INTEGER,
  p_window_ms BIGINT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now BIGINT := (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::BIGINT;
  v_cutoff BIGINT := v_now - p_window_ms;
  v_recent BIGINT[];
BEGIN
  INSERT INTO public.rate_limits (key, timestamps, updated_at)
  VALUES (p_key, ARRAY[v_now], NOW())
  ON CONFLICT (key) DO NOTHING;

  IF FOUND THEN
    RETURN TRUE;
  END IF;

  SELECT COALESCE(array_agg(ts), '{}')
    INTO v_recent
    FROM public.rate_limits, UNNEST(timestamps) AS ts
   WHERE key = p_key AND ts > v_cutoff;

  IF COALESCE(array_length(v_recent, 1), 0) >= p_max_requests THEN
    UPDATE public.rate_limits
       SET timestamps = v_recent,
           updated_at = NOW()
     WHERE key = p_key;
    RETURN FALSE;
  END IF;

  UPDATE public.rate_limits
     SET timestamps = array_append(v_recent, v_now),
         updated_at = NOW()
   WHERE key = p_key;

  RETURN TRUE;
END;
$$;

-- 5. Stateless session revocation table (PRD Section 10: session expiry & revocation)
CREATE TABLE IF NOT EXISTS public.revoked_sessions (
  sid TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_revoked_sessions_expires ON public.revoked_sessions (expires_at);
ALTER TABLE public.revoked_sessions ENABLE ROW LEVEL SECURITY;

-- 6. Ensure profiles table supports server-managed non-UUID seed IDs or auth.users UUIDs cleanly
-- Note: In production Supabase deployments, staff accounts created via Supabase Auth use auth.users UUIDs.
-- RLS remains strictly enforced on all tables via service-role server endpoints or authenticated Supabase JWTs.
