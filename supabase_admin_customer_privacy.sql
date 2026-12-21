-- Admin Module 1: Customer Account Governance, Abuse Moderation, Personal Data Privacy (Export / Opt-out / Anonymize with Financial Voucher Retention) & Master Pet Taxonomy
-- Run in Supabase SQL Editor to persist all Customer Governance & Privacy tables.

CREATE TABLE IF NOT EXISTS public.admin_customer_governance (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  district TEXT DEFAULT 'Đống Đa, Hà Nội',
  account_status TEXT NOT NULL DEFAULT 'ACTIVE', -- ACTIVE | SUSPENDED | BANNED | ANONYMIZED
  suspended_until TIMESTAMPTZ,
  abuse_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  moderation_reason TEXT,
  marketing_opt_out BOOLEAN NOT NULL DEFAULT FALSE,
  anonymized_at TIMESTAMPTZ,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_customer_gov_status ON public.admin_customer_governance (account_status, district);

CREATE TABLE IF NOT EXISTS public.customer_privacy_requests (
  id TEXT PRIMARY KEY,
  request_code TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT,
  request_type TEXT NOT NULL, -- DATA_EXPORT | MARKETING_OPT_OUT | ACCOUNT_ANONYMIZE
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | COMPLETED | REJECTED
  export_payload JSONB,
  accounting_vouchers_preserved INTEGER NOT NULL DEFAULT 0,
  admin_note TEXT,
  resolved_by TEXT,
  resolved_at TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_privacy_req_status ON public.customer_privacy_requests (status, user_id);

CREATE TABLE IF NOT EXISTS public.admin_user_audit_logs (
  id TEXT PRIMARY KEY,
  target_user_id TEXT NOT NULL,
  target_email TEXT,
  action TEXT NOT NULL,
  details TEXT,
  performed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_user_audit_target ON public.admin_user_audit_logs (target_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.master_pet_taxonomy (
  id TEXT PRIMARY KEY,
  species TEXT NOT NULL,
  breeds JSONB NOT NULL DEFAULT '[]'::jsonb,
  life_stages JSONB NOT NULL DEFAULT '[]'::jsonb,
  standard_allergies JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_customer_governance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_privacy_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_user_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_pet_taxonomy ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'admin_customer_governance',
    'customer_privacy_requests',
    'admin_user_audit_logs',
    'master_pet_taxonomy'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
