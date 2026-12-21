-- ============================================================================
-- Petosory Section 6: Shop <-> Spa Cross-Ecosystem Integration
-- 1. Spa-to-Shop Affiliate Recommended Carts & Commission Wallet Tracking
-- 2. B2B Wholesale Consumables Catalog, Tiered Pricing, Orders & VAT Invoices
-- 3. Co-marketing Cross Vouchers (Spa <-> Shop) & Admin Stacking Governance
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.eco_affiliate_carts (
  id TEXT PRIMARY KEY,
  tracking_code TEXT NOT NULL UNIQUE,
  spa_account_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  clinical_reason TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  commission_rate NUMERIC NOT NULL DEFAULT 0.08,
  commission_amount NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'SENT', -- 'SENT' | 'PURCHASED'
  linked_order_id TEXT,
  purchased_at TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.eco_b2b_catalog (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_label TEXT NOT NULL,
  image TEXT,
  retail_price NUMERIC NOT NULL DEFAULT 0,
  wholesale_price NUMERIC NOT NULL DEFAULT 0,
  min_order_qty INTEGER NOT NULL DEFAULT 2,
  tier2_qty INTEGER NOT NULL DEFAULT 5,
  tier2_price NUMERIC NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.eco_b2b_orders (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  b2b_fee_rate NUMERIC NOT NULL DEFAULT 0.025,
  b2b_platform_fee NUMERIC NOT NULL DEFAULT 0,
  vat_amount NUMERIC NOT NULL DEFAULT 0,
  total_payable NUMERIC NOT NULL DEFAULT 0,
  net_payout_to_shop NUMERIC NOT NULL DEFAULT 0,
  restock_cycle_days INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING_SHOP', -- 'PENDING_SHOP' | 'APPROVED' | 'SHIPPING' | 'DELIVERED' | 'CANCELLED'
  invoice_code TEXT,
  invoice_issued_at TEXT,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.eco_comarketing_campaigns (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  direction TEXT NOT NULL, -- 'SPA_TO_SHOP' | 'SHOP_TO_SPA'
  initiator_role TEXT NOT NULL, -- 'spa_owner' | 'shop_owner'
  spa_account_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  voucher_code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL DEFAULT 'fixed', -- 'fixed' | 'percent'
  discount_value NUMERIC NOT NULL DEFAULT 50000,
  min_trigger_amount NUMERIC NOT NULL DEFAULT 200000,
  min_redeem_amount NUMERIC NOT NULL DEFAULT 250000,
  area_tag TEXT,
  status TEXT NOT NULL DEFAULT 'PROPOSED', -- 'PROPOSED' | 'ACTIVE' | 'PAUSED'
  accepted_by TEXT,
  accepted_at TEXT,
  claimed_by_users JSONB NOT NULL DEFAULT '[]'::jsonb,
  redeemed_count INTEGER NOT NULL DEFAULT 0,
  attributed_gmv NUMERIC NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.eco_b2b_verifications (
  account_id TEXT PRIMARY KEY,
  role TEXT NOT NULL,
  business_name TEXT NOT NULL,
  tax_code TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'VERIFIED' | 'SUSPENDED'
  admin_note TEXT,
  verified_at TEXT
);

CREATE TABLE IF NOT EXISTS public.eco_config (
  id TEXT PRIMARY KEY,
  affiliate_commission_rate NUMERIC NOT NULL DEFAULT 0.08,
  b2b_platform_fee_rate NUMERIC NOT NULL DEFAULT 0.025,
  retail_platform_fee_rate NUMERIC NOT NULL DEFAULT 0.08,
  allow_comarketing_stacking BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eco_aff_customer ON public.eco_affiliate_carts (customer_user_id, status);
CREATE INDEX IF NOT EXISTS idx_eco_b2b_orders_spa ON public.eco_b2b_orders (spa_account_id, status);
CREATE INDEX IF NOT EXISTS idx_eco_comkt_status ON public.eco_comarketing_campaigns (status, direction);

ALTER TABLE public.eco_affiliate_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eco_b2b_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eco_b2b_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eco_comarketing_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eco_b2b_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eco_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "eco_aff_all" ON public.eco_affiliate_carts;
CREATE POLICY "eco_aff_all" ON public.eco_affiliate_carts FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "eco_b2b_cat_all" ON public.eco_b2b_catalog;
CREATE POLICY "eco_b2b_cat_all" ON public.eco_b2b_catalog FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "eco_b2b_ord_all" ON public.eco_b2b_orders;
CREATE POLICY "eco_b2b_ord_all" ON public.eco_b2b_orders FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "eco_comkt_all" ON public.eco_comarketing_campaigns;
CREATE POLICY "eco_comkt_all" ON public.eco_comarketing_campaigns FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "eco_b2b_ver_all" ON public.eco_b2b_verifications;
CREATE POLICY "eco_b2b_ver_all" ON public.eco_b2b_verifications FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "eco_cfg_all" ON public.eco_config;
CREATE POLICY "eco_cfg_all" ON public.eco_config FOR ALL USING (true) WITH CHECK (true);
