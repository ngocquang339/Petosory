-- =====================================================================
-- Petosory — Feature #3: Order SLA, Heavy/Express Shipping Config,
--            Auto-ship Subscriptions, Weight Discrepancy & Arbitration
--            (Self-arranged shipping by Shop Owner — no Shipper role)
-- =====================================================================

-- 1. Extend public.orders with SLA, Cancel Request & Auto-ship metadata
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS sla_confirm_deadline TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sla_handover_deadline TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sla_breached BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS cancel_request JSONB,
  ADD COLUMN IF NOT EXISTS package_dimensions JSONB,
  ADD COLUMN IF NOT EXISTS is_autoship BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS autoship_id TEXT;

-- 2. Admin Global Fulfillment Governance Config (SLA + Platform Carrier Contracts + Auto-ship Lead Days)
CREATE TABLE IF NOT EXISTS public.fulfillment_governance_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  sla_confirm_hours INTEGER NOT NULL DEFAULT 24,
  sla_handover_hours INTEGER NOT NULL DEFAULT 48,
  sla_late_penalty_points INTEGER NOT NULL DEFAULT 5,
  autoship_lead_days INTEGER NOT NULL DEFAULT 3,
  platform_carriers JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Shop Owner Shipping & Heavy/Bulky Packaging Configuration (Self-arranged transport)
CREATE TABLE IF NOT EXISTS public.shop_shipping_configs (
  shop_id TEXT PRIMARY KEY,
  shop_name TEXT NOT NULL,
  enabled_carriers TEXT[] NOT NULL DEFAULT ARRAY['ghn', 'ghtk', 'ahamove', 'self_express']::TEXT[],
  express_2h_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  express_2h_fee INTEGER NOT NULL DEFAULT 35000,
  heavy_threshold_kg DOUBLE PRECISION NOT NULL DEFAULT 10,
  bulky_surcharge INTEGER NOT NULL DEFAULT 20000,
  default_length_cm INTEGER NOT NULL DEFAULT 35,
  default_width_cm INTEGER NOT NULL DEFAULT 25,
  default_height_cm INTEGER NOT NULL DEFAULT 20,
  default_weight_kg DOUBLE PRECISION NOT NULL DEFAULT 2.5,
  self_arrange_note TEXT DEFAULT 'Chủ Shop tự liên hệ & sắp xếp hãng vận chuyển hoặc gọi tài xế giao hỏa tốc nội thành.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Recurring Auto-ship Subscriptions (Customer <-> Admin Scheduler <-> Shop Inventory Prep)
CREATE TABLE IF NOT EXISTS public.autoship_subscriptions (
  id TEXT PRIMARY KEY,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  shipping_address TEXT,
  shop_id TEXT NOT NULL DEFAULT 'shop-flagship',
  shop_name TEXT NOT NULL DEFAULT 'Petosory Flagship Store',
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_image TEXT,
  variant_label TEXT,
  unit_price INTEGER NOT NULL,
  discount_percent INTEGER NOT NULL DEFAULT 5,
  quantity INTEGER NOT NULL DEFAULT 1,
  interval_days INTEGER NOT NULL DEFAULT 30 CHECK (interval_days IN (15, 30, 45, 60)),
  next_delivery_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'CANCELLED')),
  payment_method TEXT NOT NULL DEFAULT 'VNPAY',
  payment_reminder_sent_at TIMESTAMPTZ,
  last_order_id TEXT,
  last_dispatched_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_autoship_next_delivery
  ON public.autoship_subscriptions (status, next_delivery_date);

-- 5. Shipping Weight Discrepancy Reconciliation (Shop <-> Admin <-> Carrier)
CREATE TABLE IF NOT EXISTS public.shipping_weight_disputes (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  carrier_name TEXT NOT NULL,
  tracking_code TEXT,
  declared_weight_kg DOUBLE PRECISION NOT NULL,
  carrier_weight_kg DOUBLE PRECISION NOT NULL,
  extra_fee_vnd INTEGER NOT NULL DEFAULT 0,
  shop_evidence_note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'REFUNDED_TO_SHOP', 'UPHELD_CARRIER')),
  admin_resolution_note TEXT,
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Dispute Arbitration Cases (Customer Unboxing Video vs Shop Packing Video -> Admin Final Verdict)
CREATE TABLE IF NOT EXISTS public.dispute_arbitration_cases (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  return_id TEXT,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  order_amount INTEGER NOT NULL DEFAULT 0,
  customer_claim_reason TEXT NOT NULL,
  customer_unboxing_video TEXT,
  shop_counter_reason TEXT NOT NULL,
  shop_packing_video TEXT,
  evidence_requested_at TIMESTAMPTZ,
  evidence_request_note TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING_ARBITRATION'
    CHECK (status IN ('PENDING_ARBITRATION', 'EVIDENCE_REQUESTED', 'RESOLVED')),
  verdict TEXT CHECK (verdict IN ('REFUND_CUSTOMER', 'RELEASE_TO_SHOP', 'SPLIT_50_50')),
  verdict_note TEXT,
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable permissive RLS matching existing Petosory tables
ALTER TABLE public.fulfillment_governance_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_shipping_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autoship_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_weight_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispute_arbitration_cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all fulfillment_governance_config" ON public.fulfillment_governance_config;
CREATE POLICY "Allow all fulfillment_governance_config"
  ON public.fulfillment_governance_config FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all shop_shipping_configs" ON public.shop_shipping_configs;
CREATE POLICY "Allow all shop_shipping_configs"
  ON public.shop_shipping_configs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all autoship_subscriptions" ON public.autoship_subscriptions;
CREATE POLICY "Allow all autoship_subscriptions"
  ON public.autoship_subscriptions FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all shipping_weight_disputes" ON public.shipping_weight_disputes;
CREATE POLICY "Allow all shipping_weight_disputes"
  ON public.shipping_weight_disputes FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all dispute_arbitration_cases" ON public.dispute_arbitration_cases;
CREATE POLICY "Allow all dispute_arbitration_cases"
  ON public.dispute_arbitration_cases FOR ALL USING (true) WITH CHECK (true);
