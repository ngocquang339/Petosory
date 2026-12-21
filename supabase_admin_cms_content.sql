-- Admin Module 3: Dynamic Homepage CMS, Scheduled Seasonal Campaigns, Announcement Popup, Blog / Pet Care Guides with Product/Service Links & SEO
-- Run in Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.cms_homepage_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  layout_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  banner_slides JSONB NOT NULL DEFAULT '[]'::jsonb,
  flash_sale_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  priority_category_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  popup_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  seo_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cms_scheduled_campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  theme_preset TEXT NOT NULL DEFAULT 'PET_FESTIVAL', -- TET_LUNAR | PET_FESTIVAL | SUMMER_SPLASH | DEFAULT
  ribbon_text TEXT,
  spotlight_title TEXT NOT NULL,
  spotlight_subtitle TEXT,
  spotlight_badge TEXT,
  banner_image TEXT,
  cta_label TEXT,
  cta_link TEXT,
  popup_title TEXT,
  popup_body TEXT,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_campaigns_window ON public.cms_scheduled_campaigns (is_enabled, start_at, end_at);

CREATE TABLE IF NOT EXISTS public.cms_blog_posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Sức Khỏe',
  author TEXT DEFAULT 'Ban biên tập Petosory',
  read_time TEXT DEFAULT '5 phút đọc',
  cover_image TEXT,
  status TEXT NOT NULL DEFAULT 'PUBLISHED', -- PUBLISHED | DRAFT | SCHEDULED
  publish_at TIMESTAMPTZ,
  linked_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_spa_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_title TEXT,
  seo_description TEXT,
  seo_keywords TEXT,
  date_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_blogs_status ON public.cms_blog_posts (status, category, created_at DESC);

ALTER TABLE public.cms_homepage_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_scheduled_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_blog_posts ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'cms_homepage_config',
    'cms_scheduled_campaigns',
    'cms_blog_posts'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
