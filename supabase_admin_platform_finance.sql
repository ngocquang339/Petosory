-- ============================================================================
-- Petosory Admin Module 5: Tài chính Cấp Sàn & Đối soát Cổng thanh toán
-- Tables:
--   1. public.gateway_statement_entries   (Sao kê Cổng thanh toán & Ngân hàng + Kết quả đối soát tự động)
--   2. public.platform_saas_subscriptions (Doanh thu gói thuê bao / SaaS đối tác Shop & Spa)
--   3. public.platform_pnl_config         (Cấu hình MDR cổng thanh toán, trợ giá Freeship & định phí P&L)
-- Run safely multiple times (IF NOT EXISTS).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.gateway_statement_entries (
  id TEXT PRIMARY KEY,
  batch_code TEXT NOT NULL DEFAULT 'BATCH-INITIAL',
  gateway TEXT NOT NULL CHECK (gateway IN ('VNPAY', 'MOMO', 'ZALOPAY', 'BANK')),
  gateway_txn_id TEXT NOT NULL UNIQUE,
  order_ref TEXT NOT NULL,
  tx_type TEXT NOT NULL DEFAULT 'COLLECTION' CHECK (tx_type IN ('COLLECTION', 'REFUND')),
  statement_amount BIGINT NOT NULL DEFAULT 0 CHECK (statement_amount >= 0),
  gateway_fee BIGINT NOT NULL DEFAULT 0 CHECK (gateway_fee >= 0),
  gateway_status TEXT NOT NULL DEFAULT 'SUCCESS' CHECK (gateway_status IN ('SUCCESS', 'PENDING', 'FAILED')),
  tx_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reconcile_status TEXT NOT NULL DEFAULT 'MATCHED' CHECK (
    reconcile_status IN (
      'MATCHED',
      'PAID_AT_GATEWAY_ORDER_UNPAID',
      'REFUND_STUCK',
      'DUPLICATE_CHARGE',
      'AMOUNT_MISMATCH',
      'RESOLVED'
    )
  ),
  system_amount BIGINT DEFAULT 0,
  discrepancy_reason TEXT DEFAULT '',
  resolution_action TEXT DEFAULT '',
  resolution_note TEXT DEFAULT '',
  resolved_by TEXT DEFAULT '',
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gw_stmt_gateway ON public.gateway_statement_entries (gateway);
CREATE INDEX IF NOT EXISTS idx_gw_stmt_order_ref ON public.gateway_statement_entries (order_ref);
CREATE INDEX IF NOT EXISTS idx_gw_stmt_reconcile_status ON public.gateway_statement_entries (reconcile_status);

CREATE TABLE IF NOT EXISTS public.platform_saas_subscriptions (
  id TEXT PRIMARY KEY,
  partner_id TEXT NOT NULL,
  partner_name TEXT NOT NULL,
  partner_type TEXT NOT NULL DEFAULT 'SHOP' CHECK (partner_type IN ('SHOP', 'SPA')),
  plan_name TEXT NOT NULL,
  monthly_fee BIGINT NOT NULL DEFAULT 0 CHECK (monthly_fee >= 0),
  billing_period TEXT NOT NULL DEFAULT '2026-12',
  status TEXT NOT NULL DEFAULT 'PAID' CHECK (status IN ('PAID', 'PENDING', 'CANCELLED')),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT DEFAULT 'Admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pf_saas_period ON public.platform_saas_subscriptions (billing_period);
CREATE INDEX IF NOT EXISTS idx_pf_saas_partner_type ON public.platform_saas_subscriptions (partner_type);

CREATE TABLE IF NOT EXISTS public.platform_pnl_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  vnpay_mdr_pct NUMERIC(5, 2) NOT NULL DEFAULT 1.80,
  momo_mdr_pct NUMERIC(5, 2) NOT NULL DEFAULT 2.00,
  zalopay_mdr_pct NUMERIC(5, 2) NOT NULL DEFAULT 1.90,
  bank_mdr_pct NUMERIC(5, 2) NOT NULL DEFAULT 0.30,
  default_shop_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 6.50,
  default_spa_commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
  freeship_subsidy_per_order BIGINT NOT NULL DEFAULT 22000,
  operating_fixed_cost BIGINT NOT NULL DEFAULT 12000000,
  updated_by TEXT DEFAULT 'Admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_pnl_config (
  id,
  vnpay_mdr_pct,
  momo_mdr_pct,
  zalopay_mdr_pct,
  bank_mdr_pct,
  default_shop_commission_pct,
  default_spa_commission_pct,
  freeship_subsidy_per_order,
  operating_fixed_cost,
  updated_by
)
VALUES ('default', 1.80, 2.00, 1.90, 0.30, 6.50, 10.00, 22000, 12000000, 'System Seed')
ON CONFLICT (id) DO NOTHING;

-- Row Level Security (permissive dev/service policies consistent with Petosory prototype migrations)
ALTER TABLE public.gateway_statement_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_saas_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_pnl_config ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'gateway_statement_entries' AND policyname = 'allow_all_gateway_statement_entries'
  ) THEN
    CREATE POLICY allow_all_gateway_statement_entries ON public.gateway_statement_entries FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'platform_saas_subscriptions' AND policyname = 'allow_all_platform_saas_subscriptions'
  ) THEN
    CREATE POLICY allow_all_platform_saas_subscriptions ON public.platform_saas_subscriptions FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'platform_pnl_config' AND policyname = 'allow_all_platform_pnl_config'
  ) THEN
    CREATE POLICY allow_all_platform_pnl_config ON public.platform_pnl_config FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
