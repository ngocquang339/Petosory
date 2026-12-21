-- Section 8 (Part 1): Off-peak / Happy Hour, Hyper-local Map Ads (Anti-Fraud), Pre-booking Chat (Anti-Leak) & Post-Checkout Verified Spa Reviews
-- Run in Supabase SQL Editor to persist all Section 8 Growth, Ads, Chat & Review tables.

CREATE TABLE IF NOT EXISTS public.spa_happy_hour_deals (
  id TEXT PRIMARY KEY,
  spa_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  title TEXT NOT NULL,
  days_of_week JSONB NOT NULL DEFAULT '[1,2,3,4]'::jsonb,
  start_hour INTEGER NOT NULL DEFAULT 9,
  end_hour INTEGER NOT NULL DEFAULT 15,
  discount_type TEXT NOT NULL DEFAULT 'percent',
  discount_value INTEGER NOT NULL DEFAULT 15,
  min_order_amount INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_happy_hour_spa ON public.spa_happy_hour_deals (spa_id, is_active);

CREATE TABLE IF NOT EXISTS public.spa_hyperlocal_ads (
  id TEXT PRIMARY KEY,
  spa_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  headline TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  radius_km NUMERIC(4,1) NOT NULL DEFAULT 5.0,
  cpc_bid INTEGER NOT NULL DEFAULT 3500,
  total_budget INTEGER NOT NULL DEFAULT 500000,
  spent_budget INTEGER NOT NULL DEFAULT 0,
  daily_budget INTEGER NOT NULL DEFAULT 100000,
  impressions INTEGER NOT NULL DEFAULT 0,
  valid_clicks INTEGER NOT NULL DEFAULT 0,
  blocked_fraud_clicks INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_hyperlocal_ads_status ON public.spa_hyperlocal_ads (status, spa_id);

CREATE TABLE IF NOT EXISTS public.spa_ad_click_logs (
  id TEXT PRIMARY KEY,
  ad_id TEXT NOT NULL,
  spa_id TEXT NOT NULL,
  clicker_key TEXT NOT NULL,
  distance_km NUMERIC(6,2),
  cpc_charged INTEGER NOT NULL DEFAULT 0,
  is_fraud BOOLEAN NOT NULL DEFAULT FALSE,
  fraud_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_ad_click_logs_ad ON public.spa_ad_click_logs (ad_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.spa_consult_chats (
  id TEXT PRIMARY KEY,
  spa_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pet_name TEXT,
  coat_photo_url TEXT,
  estimated_detangle_fee INTEGER NOT NULL DEFAULT 0,
  estimated_package_note TEXT,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  violations_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_consult_chats_spa ON public.spa_consult_chats (spa_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_spa_consult_chats_customer ON public.spa_consult_chats (customer_user_id);

CREATE TABLE IF NOT EXISTS public.spa_verified_reviews (
  id TEXT PRIMARY KEY,
  spa_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  booking_id TEXT NOT NULL UNIQUE,
  booking_code TEXT,
  customer_user_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pet_name TEXT,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  photo_url TEXT,
  spa_reply TEXT,
  spa_replied_at TEXT,
  is_pinned_portfolio BOOLEAN NOT NULL DEFAULT FALSE,
  report_status TEXT NOT NULL DEFAULT 'NONE',
  report_reason TEXT,
  reported_at TEXT,
  admin_decision_note TEXT,
  admin_resolved_at TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_verified_reviews_spa ON public.spa_verified_reviews (spa_id, is_pinned_portfolio DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_spa_verified_reviews_report ON public.spa_verified_reviews (report_status);

CREATE TABLE IF NOT EXISTS public.spa_growth_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  min_ad_budget INTEGER NOT NULL DEFAULT 100000,
  min_cpc_bid INTEGER NOT NULL DEFAULT 1500,
  max_cpc_bid INTEGER NOT NULL DEFAULT 25000,
  fraud_window_sec INTEGER NOT NULL DEFAULT 300,
  proximity_weight NUMERIC(4,2) NOT NULL DEFAULT 0.60,
  require_checkout_for_review BOOLEAN NOT NULL DEFAULT TRUE,
  block_offplatform_chat BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS with service-role / anon policies matching project conventions
ALTER TABLE public.spa_happy_hour_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_hyperlocal_ads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_ad_click_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_consult_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_verified_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_growth_config ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'spa_happy_hour_deals',
    'spa_hyperlocal_ads',
    'spa_ad_click_logs',
    'spa_consult_chats',
    'spa_verified_reviews',
    'spa_growth_config'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
