-- Admin Module 3 (Part 2): Site-wide SEO, Open Graph, Auto Sitemap, 301 Redirects, Static Pages, Help Center (FAQ) & Dynamic Header/Footer Contact Info
-- Run in Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.cms_site_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  site_contact JSONB NOT NULL DEFAULT '{}'::jsonb,
  page_seo_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.seo_redirects (
  id TEXT PRIMARY KEY,
  from_path TEXT NOT NULL UNIQUE,
  to_path TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 301,
  note TEXT,
  hit_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_seo_redirects_active ON public.seo_redirects (is_active, from_path);

CREATE TABLE IF NOT EXISTS public.cms_static_pages (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  section_group TEXT NOT NULL DEFAULT 'COMPANY', -- COMPANY | POLICY | GUIDE
  summary TEXT,
  content TEXT NOT NULL,
  seo_title TEXT,
  seo_description TEXT,
  og_image TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_static_pages_slug ON public.cms_static_pages (slug, is_published);

CREATE TABLE IF NOT EXISTS public.cms_faq_items (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'Mua hàng & Giao nhận',
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_faq_published ON public.cms_faq_items (is_published, display_order);

ALTER TABLE public.cms_site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_static_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_faq_items ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'cms_site_settings',
    'seo_redirects',
    'cms_static_pages',
    'cms_faq_items'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
