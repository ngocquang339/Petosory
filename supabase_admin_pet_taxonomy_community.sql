-- Admin Module 1 (Part 2): Enriched Pet Master Data / Taxonomy (Weight-by-Age, Vaccination & Deworming Schedules) + Community UGC Moderation (Posts, Comments, Reports)
-- Run in Supabase SQL Editor after supabase_admin_customer_privacy.sql

-- 1. Enrich master_pet_taxonomy with species_code, weight_by_age_ranges, vaccination_schedule & deworming_schedule
ALTER TABLE public.master_pet_taxonomy
  ADD COLUMN IF NOT EXISTS species_code TEXT DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS weight_by_age_ranges JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS vaccination_schedule JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS deworming_schedule JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Community UGC Posts (Q&A, Photo Sharing, Pet Care Forum)
CREATE TABLE IF NOT EXISTS public.community_ugc_posts (
  id TEXT PRIMARY KEY,
  author_user_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL DEFAULT 'customer',
  species_code TEXT DEFAULT 'dog',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  image_url TEXT,
  topic_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured_topic_tag TEXT,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | APPROVED | HIDDEN | REJECTED
  moderation_reason TEXT,
  moderated_by TEXT,
  likes_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_ugc_posts_mod ON public.community_ugc_posts (moderation_status, is_pinned DESC, created_at DESC);

-- 3. Community UGC Comments
CREATE TABLE IF NOT EXISTS public.community_ugc_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  author_user_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL DEFAULT 'customer',
  body TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'APPROVED', -- APPROVED | HIDDEN
  moderation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_ugc_comments_post ON public.community_ugc_comments (post_id, moderation_status);

-- 4. Community UGC Abuse / Spam / Illegal Ad / Animal Cruelty Reports
CREATE TABLE IF NOT EXISTS public.community_ugc_reports (
  id TEXT PRIMARY KEY,
  report_code TEXT NOT NULL UNIQUE,
  target_type TEXT NOT NULL, -- POST | COMMENT
  target_id TEXT NOT NULL,
  post_id TEXT,
  reporter_user_id TEXT NOT NULL,
  reporter_name TEXT NOT NULL,
  reason_category TEXT NOT NULL, -- SPAM | ILLEGAL_AD | MEDICAL_MISINFO | ANIMAL_CRUELTY
  severity TEXT NOT NULL DEFAULT 'NORMAL', -- NORMAL | HIGH | CRITICAL
  details TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN', -- OPEN | RESOLVED_REMOVED | RESOLVED_DISMISSED
  resolution_note TEXT,
  account_sanction TEXT DEFAULT 'NONE',
  resolved_by TEXT,
  resolved_at TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_ugc_reports_status ON public.community_ugc_reports (status, severity);

ALTER TABLE public.community_ugc_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_ugc_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_ugc_reports ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'community_ugc_posts',
    'community_ugc_comments',
    'community_ugc_reports'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
