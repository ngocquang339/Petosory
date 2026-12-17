-- =====================================================================
-- Petosory — Shop Owner KYC, Storefront Decoration, Warehouses,
--            Sub-Accounts & Audit Logs (Supabase PostgreSQL)
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.shop_profiles (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  kyc_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
    CHECK (kyc_status IN ('UNVERIFIED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED')),
  trust_badge TEXT NOT NULL DEFAULT 'NONE'
    CHECK (trust_badge IN ('NONE', 'VERIFIED', 'OFFICIAL_MALL')),
  kyc_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  decoration_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  operations_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  hidden_from_search BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shop_profiles_kyc_status
  ON public.shop_profiles (kyc_status);

CREATE TABLE IF NOT EXISTS public.shop_warehouses (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES public.shop_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT,
  city TEXT NOT NULL DEFAULT 'Hà Nội',
  contact_name TEXT,
  contact_phone TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  carrier_sync_status TEXT NOT NULL DEFAULT 'PENDING_SYNC'
    CHECK (carrier_sync_status IN ('PENDING_SYNC', 'SYNCED')),
  synced_carriers TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  carrier_synced_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shop_sub_accounts (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES public.shop_profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  staff_role TEXT NOT NULL
    CHECK (staff_role IN ('PACKER', 'CHAT_AGENT', 'ACCOUNTANT', 'STORE_MANAGER')),
  permissions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shop_audit_logs (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES public.shop_profiles(id) ON DELETE CASCADE,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('SHOP_OWNER', 'SUB_ACCOUNT', 'ADMIN')),
  actor_name TEXT NOT NULL,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shop_audit_logs_shop_created
  ON public.shop_audit_logs (shop_id, created_at DESC);

ALTER TABLE public.shop_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_sub_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all shop_profiles" ON public.shop_profiles;
CREATE POLICY "Allow all shop_profiles" ON public.shop_profiles FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all shop_warehouses" ON public.shop_warehouses;
CREATE POLICY "Allow all shop_warehouses" ON public.shop_warehouses FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all shop_sub_accounts" ON public.shop_sub_accounts;
CREATE POLICY "Allow all shop_sub_accounts" ON public.shop_sub_accounts FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all shop_audit_logs" ON public.shop_audit_logs;
CREATE POLICY "Allow all shop_audit_logs" ON public.shop_audit_logs FOR ALL USING (true) WITH CHECK (true);
