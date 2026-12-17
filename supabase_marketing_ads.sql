-- =============================================================================
-- PETOSORY — FEATURE #5: MARKETING, PROMOTIONS, CAMPAIGNS, SPONSORED ADS & COMMUNITY
-- Chạy toàn bộ file này trong Supabase SQL Editor để lưu bền vững:
-- Cấu hình Marketing/Luật cộng dồn/CPC, Khuyến mãi tự chủ của Shop (Voucher/Combo/Flash Sale),
-- Chiến dịch Sàn & Đăng ký tham gia, Quảng cáo nội sàn (CPC + Anti-Fraud),
-- và Bài viết Cộng đồng / Quyền Livestream của Shop.
-- =============================================================================

-- 1. Cấu hình quản trị Marketing & Ads toàn sàn (singleton id = 'default')
CREATE TABLE IF NOT EXISTS public.marketing_governance_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  allow_stack_shop_and_platform_voucher BOOLEAN NOT NULL DEFAULT TRUE,
  max_combined_discount_percent NUMERIC NOT NULL DEFAULT 40,
  max_price_inflation_percent NUMERIC NOT NULL DEFAULT 15,
  min_ad_budget_vnd NUMERIC NOT NULL DEFAULT 200000,
  min_cpc_bid_vnd NUMERIC NOT NULL DEFAULT 500,
  anti_fraud_cooldown_sec INTEGER NOT NULL DEFAULT 60,
  livestream_permissions JSONB NOT NULL DEFAULT '{"shop-flagship":true,"shop-meow-house":false}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Khuyến mãi tự chủ của Shop (Voucher shop, Combo/Deal sốc, Flash Sale khung giờ)
CREATE TABLE IF NOT EXISTS public.shop_promotions (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  promo_type TEXT NOT NULL, -- SHOP_VOUCHER | COMBO_DEAL | SHOP_FLASH_SALE
  title TEXT NOT NULL,
  code TEXT,
  audience_scope TEXT DEFAULT 'ALL_SHOP', -- ALL_SHOP | SPECIFIC_PRODUCTS | FOLLOWERS_ONLY | REPEAT_BUYERS
  discount_type TEXT DEFAULT 'PERCENT', -- PERCENT | FIXED
  discount_value NUMERIC NOT NULL DEFAULT 0,
  min_order_value NUMERIC NOT NULL DEFAULT 0,
  usage_limit INTEGER NOT NULL DEFAULT 100,
  used_count INTEGER NOT NULL DEFAULT 0,
  main_product_id TEXT,
  main_product_name TEXT,
  addon_product_id TEXT,
  addon_product_name TEXT,
  addon_deal_price NUMERIC DEFAULT 0,
  flash_slot TEXT,
  declared_original_price NUMERIC DEFAULT 0,
  avg_30d_price NUMERIC DEFAULT 0,
  sale_price NUMERIC DEFAULT 0,
  price_inflation_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  inflation_note TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- ACTIVE | FLAGGED_FAKE_DISCOUNT | PAUSED | DISABLED_BY_ADMIN
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Chiến dịch của Sàn (Mega Sale, Ngày hội Thú cưng, Flash Sale trang chủ)
CREATE TABLE IF NOT EXISTS public.platform_campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  campaign_type TEXT NOT NULL DEFAULT 'MEGA_SALE', -- MEGA_SALE | PET_FESTIVAL | HOME_FLASH_SALE
  description TEXT,
  banner_badge TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  min_rating NUMERIC NOT NULL DEFAULT 4.5,
  min_discount_percent NUMERIC NOT NULL DEFAULT 15,
  status TEXT NOT NULL DEFAULT 'OPEN_FOR_REGISTRATION', -- OPEN_FOR_REGISTRATION | LIVE | ENDED
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Hồ sơ Shop đăng ký sản phẩm tham gia Chiến dịch Sàn
CREATE TABLE IF NOT EXISTS public.campaign_registrations (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  campaign_name TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_rating NUMERIC NOT NULL DEFAULT 5.0,
  avg_30d_price NUMERIC NOT NULL DEFAULT 0,
  committed_price NUMERIC NOT NULL DEFAULT 0,
  discount_percent NUMERIC NOT NULL DEFAULT 0,
  stock_allocated INTEGER NOT NULL DEFAULT 20,
  criteria_passed BOOLEAN NOT NULL DEFAULT TRUE,
  criteria_note TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | APPROVED | REJECTED
  admin_note TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Quảng cáo Nội sàn (Sponsored CPC Ads — Đấu thầu từ khóa & Sản phẩm tương tự)
CREATE TABLE IF NOT EXISTS public.sponsored_ads (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_image TEXT,
  ad_type TEXT NOT NULL DEFAULT 'KEYWORD_SEARCH', -- KEYWORD_SEARCH | SIMILAR_PRODUCTS
  keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  banner_headline TEXT NOT NULL,
  bid_cpc_vnd NUMERIC NOT NULL DEFAULT 1500,
  budget_vnd NUMERIC NOT NULL DEFAULT 500000,
  spent_vnd NUMERIC NOT NULL DEFAULT 0,
  funding_source TEXT NOT NULL DEFAULT 'SELLER_WALLET', -- SELLER_WALLET | DIRECT_TOPUP
  impressions INTEGER NOT NULL DEFAULT 0,
  valid_clicks INTEGER NOT NULL DEFAULT 0,
  blocked_fraud_clicks INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING_MODERATION', -- PENDING_MODERATION | ACTIVE | PAUSED | REJECTED | BUDGET_EXHAUSTED
  admin_note TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Bài viết Cộng đồng & Livestream của Shop
CREATE TABLE IF NOT EXISTS public.shop_community_contents (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'FEED_POST', -- FEED_POST | LIVESTREAM
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  cover_image TEXT,
  stream_schedule TEXT,
  viewer_count INTEGER NOT NULL DEFAULT 0,
  tagged_products JSONB NOT NULL DEFAULT '[]'::jsonb,
  medical_risk_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  medical_risk_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'PENDING_MODERATION', -- PENDING_MODERATION | APPROVED | LIVE | REJECTED
  admin_note TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.marketing_governance_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsored_ads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_community_contents ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'marketing_governance_config',
    'shop_promotions',
    'platform_campaigns',
    'campaign_registrations',
    'sponsored_ads',
    'shop_community_contents'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
