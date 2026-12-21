-- ============================================================================
-- Petosory Admin Module 6:
--   1. Chống Gian lận toàn hệ thống (Anti-Fraud Detection & Blocklist)
--   2. Quản lý Điều khoản, Chính sách & Nhật ký Đồng ý (Legal & Consent Log)
--   3. Trung tâm CSKH Cấp sàn (Platform Helpdesk, SLA & CSAT)
-- Run safely multiple times (IF NOT EXISTS).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.fraud_alerts (
  id TEXT PRIMARY KEY,
  signal_type TEXT NOT NULL CHECK (
    signal_type IN ('MULTI_ACCOUNT_PROMO', 'CARD_TESTING_PAYMENT', 'ABNORMAL_CANCEL_REFUND', 'BOT_DDOS_TRAFFIC')
  ),
  severity TEXT NOT NULL DEFAULT 'HIGH' CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM')),
  risk_score INTEGER NOT NULL DEFAULT 75 CHECK (risk_score >= 0 AND risk_score <= 100),
  subject_key TEXT NOT NULL,
  affected_accounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  evidence_summary TEXT NOT NULL DEFAULT '',
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'INVESTIGATING', 'BLOCKED', 'DISMISSED')),
  action_taken TEXT DEFAULT '',
  resolved_by TEXT DEFAULT '',
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fraud_alerts_status ON public.fraud_alerts (status);
CREATE INDEX IF NOT EXISTS idx_fraud_alerts_signal ON public.fraud_alerts (signal_type);

CREATE TABLE IF NOT EXISTS public.fraud_blocklist_and_rules (
  id TEXT PRIMARY KEY DEFAULT 'default',
  blocked_ips JSONB NOT NULL DEFAULT '[]'::jsonb,
  blocked_devices JSONB NOT NULL DEFAULT '[]'::jsonb,
  rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT DEFAULT 'Admin',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.legal_policy_versions (
  id TEXT PRIMARY KEY,
  policy_type TEXT NOT NULL CHECK (policy_type IN ('TERMS_OF_USE', 'PRIVACY_POLICY', 'DATA_PROTECTION')),
  title TEXT NOT NULL,
  version TEXT NOT NULL,
  change_summary TEXT DEFAULT '',
  content TEXT NOT NULL,
  require_reconsent BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  published_by TEXT DEFAULT 'Admin Pháp chế',
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_legal_policy_type_active ON public.legal_policy_versions (policy_type, is_active);

CREATE TABLE IF NOT EXISTS public.legal_consent_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT DEFAULT '',
  user_role TEXT DEFAULT 'customer',
  policy_id TEXT NOT NULL,
  policy_type TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  ip_address TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_legal_consent_user ON public.legal_consent_logs (user_id, policy_type, policy_version);

CREATE TABLE IF NOT EXISTS public.platform_helpdesk_tickets (
  id TEXT PRIMARY KEY,
  ticket_code TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('UI_BUG', 'PAYMENT_ISSUE', 'VOUCHER_ERROR', 'OTP_LOGIN', 'FEATURE_REQUEST', 'OTHER')
  ),
  priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('URGENT', 'HIGH', 'MEDIUM', 'LOW')),
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
  admin_reply TEXT DEFAULT '',
  assigned_to TEXT DEFAULT '',
  first_response_at TIMESTAMPTZ,
  first_response_minutes INTEGER,
  resolved_at TIMESTAMPTZ,
  csat_score INTEGER CHECK (csat_score IS NULL OR (csat_score >= 1 AND csat_score <= 5)),
  csat_comment TEXT DEFAULT '',
  csat_rated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_helpdesk_status ON public.platform_helpdesk_tickets (status);
CREATE INDEX IF NOT EXISTS idx_helpdesk_user ON public.platform_helpdesk_tickets (user_id);

-- Row Level Security (consistent with Petosory prototype migrations)
ALTER TABLE public.fraud_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fraud_blocklist_and_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_consent_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_helpdesk_tickets ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'fraud_alerts' AND policyname = 'allow_all_fraud_alerts') THEN
    CREATE POLICY allow_all_fraud_alerts ON public.fraud_alerts FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'fraud_blocklist_and_rules' AND policyname = 'allow_all_fraud_blocklist_and_rules') THEN
    CREATE POLICY allow_all_fraud_blocklist_and_rules ON public.fraud_blocklist_and_rules FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'legal_policy_versions' AND policyname = 'allow_all_legal_policy_versions') THEN
    CREATE POLICY allow_all_legal_policy_versions ON public.legal_policy_versions FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'legal_consent_logs' AND policyname = 'allow_all_legal_consent_logs') THEN
    CREATE POLICY allow_all_legal_consent_logs ON public.legal_consent_logs FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'platform_helpdesk_tickets' AND policyname = 'allow_all_platform_helpdesk_tickets') THEN
    CREATE POLICY allow_all_platform_helpdesk_tickets ON public.platform_helpdesk_tickets FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
