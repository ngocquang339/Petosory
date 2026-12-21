-- ============================================================================
-- Petosory Admin Module 5 (Part 2):
--   1. Quản trị Quỹ điểm thưởng & Công nợ khuyến mãi (Loyalty & Promo Liability)
--   2. Quản lý Chính sách thuế & Xuất chứng từ kế toán (Tax Policy & ERP Export)
-- Run safely multiple times (IF NOT EXISTS).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.loyalty_point_lots (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT 'usr-unknown',
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'DAILY_STREAK' CHECK (
    source IN ('DAILY_STREAK', 'ORDER_CASHBACK', 'BOOKING_REWARD', 'CAMPAIGN_BONUS')
  ),
  issued_coins INTEGER NOT NULL DEFAULT 0 CHECK (issued_coins >= 0),
  redeemed_coins INTEGER NOT NULL DEFAULT 0 CHECK (redeemed_coins >= 0),
  expired_coins INTEGER NOT NULL DEFAULT 0 CHECK (expired_coins >= 0),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (
    status IN ('ACTIVE', 'PARTIALLY_USED', 'REDEEMED', 'EXPIRED')
  ),
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_lots_status ON public.loyalty_point_lots (status);
CREATE INDEX IF NOT EXISTS idx_loyalty_lots_expires ON public.loyalty_point_lots (expires_at);

CREATE TABLE IF NOT EXISTS public.loyalty_liability_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  coin_value_vnd INTEGER NOT NULL DEFAULT 10 CHECK (coin_value_vnd >= 1),
  point_expiry_days INTEGER NOT NULL DEFAULT 180 CHECK (point_expiry_days >= 7),
  voucher_expected_redemption_pct NUMERIC(5, 2) NOT NULL DEFAULT 35.00,
  breakage_reserve_pct NUMERIC(5, 2) NOT NULL DEFAULT 15.00,
  max_redeem_pct_per_order NUMERIC(5, 2) NOT NULL DEFAULT 20.00,
  updated_by TEXT DEFAULT 'Admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.loyalty_liability_config (
  id, coin_value_vnd, point_expiry_days, voucher_expected_redemption_pct, breakage_reserve_pct, max_redeem_pct_per_order, updated_by
)
VALUES ('default', 10, 180, 35.00, 15.00, 20.00, 'System Seed')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.platform_tax_policies (
  id TEXT PRIMARY KEY DEFAULT 'default',
  legal_entity_name TEXT NOT NULL DEFAULT 'Công ty Cổ phần Công nghệ Petosory Việt Nam',
  tax_code TEXT NOT NULL DEFAULT '0109876543',
  accounting_standard TEXT NOT NULL DEFAULT 'TT200' CHECK (accounting_standard IN ('TT200', 'TT133')),
  filing_frequency TEXT NOT NULL DEFAULT 'QUARTERLY' CHECK (filing_frequency IN ('MONTHLY', 'QUARTERLY')),
  service_tax_rates JSONB NOT NULL DEFAULT '[]'::jsonb,
  erp_provider TEXT NOT NULL DEFAULT 'MISA_AMIS' CHECK (erp_provider IN ('MISA_AMIS', 'FAST_ACCOUNTING', 'BRAVO', 'CUSTOM_API')),
  erp_webhook_url TEXT DEFAULT '',
  erp_sync_enabled BOOLEAN NOT NULL DEFAULT false,
  updated_by TEXT DEFAULT 'Admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.accounting_export_logs (
  id TEXT PRIMARY KEY,
  billing_period TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('CSV', 'EXCEL_XLS', 'ERP_API_JSON')),
  record_count INTEGER NOT NULL DEFAULT 0,
  total_taxable_vnd BIGINT NOT NULL DEFAULT 0,
  total_vat_vnd BIGINT NOT NULL DEFAULT 0,
  erp_status TEXT NOT NULL DEFAULT 'EXPORTED' CHECK (erp_status IN ('EXPORTED', 'SYNCED_TO_ERP')),
  exported_by TEXT DEFAULT 'Admin Kế toán',
  exported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_acc_export_period ON public.accounting_export_logs (billing_period);

-- Row Level Security (consistent with Petosory prototype migrations)
ALTER TABLE public.loyalty_point_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_liability_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_tax_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounting_export_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'loyalty_point_lots' AND policyname = 'allow_all_loyalty_point_lots'
  ) THEN
    CREATE POLICY allow_all_loyalty_point_lots ON public.loyalty_point_lots FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'loyalty_liability_config' AND policyname = 'allow_all_loyalty_liability_config'
  ) THEN
    CREATE POLICY allow_all_loyalty_liability_config ON public.loyalty_liability_config FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'platform_tax_policies' AND policyname = 'allow_all_platform_tax_policies'
  ) THEN
    CREATE POLICY allow_all_platform_tax_policies ON public.platform_tax_policies FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'accounting_export_logs' AND policyname = 'allow_all_accounting_export_logs'
  ) THEN
    CREATE POLICY allow_all_accounting_export_logs ON public.accounting_export_logs FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
