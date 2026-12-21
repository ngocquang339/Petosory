-- ============================================================================
-- Petosory Admin Module 8: Phân tích Dữ liệu Điều hành (Executive BI) & Khoảng trống Thị trường
-- Tables:
--   1. public.bi_telemetry_events           (Sự kiện hành vi phễu chuyển đổi & tìm kiếm — không chứa PII)
--   2. public.bi_search_gap_actions         (Theo dõi đội BD xử lý từ khóa khoảng trống nguồn cung)
--   3. public.bi_unit_economics_assumptions (Tham số Marketing Spend / CAC / LTV điều hành)
-- Run safely multiple times (IF NOT EXISTS).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.bi_telemetry_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'VISIT',
      'SEARCH',
      'VIEW_DETAIL',
      'ADD_TO_CART_OR_SLOT',
      'ENTER_INFO',
      'PAYMENT_SUCCESS'
    )
  ),
  channel TEXT NOT NULL DEFAULT 'SHOP' CHECK (channel IN ('SHOP', 'SPA')),
  district TEXT DEFAULT 'Đống Đa',
  search_query TEXT DEFAULT '',
  result_count INTEGER DEFAULT 0 CHECK (result_count >= 0),
  target_id TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bi_events_type ON public.bi_telemetry_events (event_type);
CREATE INDEX IF NOT EXISTS idx_bi_events_channel ON public.bi_telemetry_events (channel);
CREATE INDEX IF NOT EXISTS idx_bi_events_district ON public.bi_telemetry_events (district);

CREATE TABLE IF NOT EXISTS public.bi_search_gap_actions (
  id TEXT PRIMARY KEY,
  keyword TEXT NOT NULL,
  normalized_keyword TEXT NOT NULL UNIQUE,
  channel TEXT NOT NULL DEFAULT 'SHOP' CHECK (channel IN ('SHOP', 'SPA')),
  district TEXT DEFAULT 'Toàn Hà Nội',
  category_hint TEXT DEFAULT 'Nguồn cung mới',
  search_count INTEGER NOT NULL DEFAULT 1,
  avg_result_count NUMERIC(5, 2) NOT NULL DEFAULT 0,
  bd_status TEXT NOT NULL DEFAULT 'OPEN' CHECK (
    bd_status IN ('OPEN', 'BD_ASSIGNED', 'PARTNER_ONBOARDED', 'DISMISSED')
  ),
  bd_assignee TEXT DEFAULT '',
  bd_note TEXT DEFAULT '',
  updated_by TEXT DEFAULT 'Admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bi_gap_status ON public.bi_search_gap_actions (bd_status);

CREATE TABLE IF NOT EXISTS public.bi_unit_economics_assumptions (
  id TEXT PRIMARY KEY DEFAULT 'default',
  monthly_marketing_spend_vnd BIGINT NOT NULL DEFAULT 42000000 CHECK (monthly_marketing_spend_vnd >= 0),
  new_customers_acquired INTEGER NOT NULL DEFAULT 620 CHECK (new_customers_acquired >= 1),
  avg_gross_margin_pct NUMERIC(5, 2) NOT NULL DEFAULT 22.00,
  avg_customer_lifespan_months NUMERIC(5, 2) NOT NULL DEFAULT 14.00,
  target_ltv_cac_ratio NUMERIC(5, 2) NOT NULL DEFAULT 3.00,
  updated_by TEXT DEFAULT 'Founder / Admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.bi_unit_economics_assumptions (
  id, monthly_marketing_spend_vnd, new_customers_acquired, avg_gross_margin_pct, avg_customer_lifespan_months, target_ltv_cac_ratio, updated_by
)
VALUES ('default', 42000000, 620, 22.00, 14.00, 3.00, 'System Seed')
ON CONFLICT (id) DO NOTHING;

-- Row Level Security (consistent with Petosory prototype migrations)
ALTER TABLE public.bi_telemetry_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_search_gap_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bi_unit_economics_assumptions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'bi_telemetry_events' AND policyname = 'allow_all_bi_telemetry_events'
  ) THEN
    CREATE POLICY allow_all_bi_telemetry_events ON public.bi_telemetry_events FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'bi_search_gap_actions' AND policyname = 'allow_all_bi_search_gap_actions'
  ) THEN
    CREATE POLICY allow_all_bi_search_gap_actions ON public.bi_search_gap_actions FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'bi_unit_economics_assumptions' AND policyname = 'allow_all_bi_unit_economics_assumptions'
  ) THEN
    CREATE POLICY allow_all_bi_unit_economics_assumptions ON public.bi_unit_economics_assumptions FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
