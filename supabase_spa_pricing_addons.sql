-- ============================================================================
-- Petosory Spa Owner Section 2:
-- Standard Service Categories, Multi-Dimensional Pricing Matrix (Species x Weight x Coat),
-- Duration & Buffer Time Slot Algorithm, Add-ons & Transparent Surcharges + Admin Caps
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.spa_master_service_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  requires_vet_license BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.spa_service_packages (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  linked_spa_id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  applicable_species TEXT NOT NULL DEFAULT 'both', -- 'dog' | 'cat' | 'both'
  pricing_matrix JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_buffer_minutes INTEGER NOT NULL DEFAULT 15,
  approval_status TEXT NOT NULL DEFAULT 'APPROVED', -- 'APPROVED' | 'PENDING_REVIEW' | 'REJECTED'
  medical_risk_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  admin_note TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.spa_addons_surcharges (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  linked_spa_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  addon_type TEXT NOT NULL DEFAULT 'ADDON', -- 'ADDON' | 'SURCHARGE' | 'PET_TAXI'
  pricing_unit TEXT NOT NULL DEFAULT 'FIXED', -- 'FIXED' | 'PERCENT' | 'PER_KM'
  price_value NUMERIC NOT NULL DEFAULT 0,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  is_public_disclosed BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.spa_surcharge_admin_caps (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  pricing_unit TEXT NOT NULL DEFAULT 'FIXED', -- 'FIXED' | 'PERCENT' | 'PER_KM'
  max_allowed_value NUMERIC NOT NULL,
  require_public_disclosure BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_pkgs_linked_spa ON public.spa_service_packages (linked_spa_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_spa_addons_linked_spa ON public.spa_addons_surcharges (linked_spa_id, is_active);

-- Row Level Security (open read/write policies matching existing Petosory Express API architecture)
ALTER TABLE public.spa_master_service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_service_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_addons_surcharges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_surcharge_admin_caps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "spa_master_cats_all" ON public.spa_master_service_categories;
CREATE POLICY "spa_master_cats_all" ON public.spa_master_service_categories FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_service_pkgs_all" ON public.spa_service_packages;
CREATE POLICY "spa_service_pkgs_all" ON public.spa_service_packages FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_addons_surcharges_all" ON public.spa_addons_surcharges;
CREATE POLICY "spa_addons_surcharges_all" ON public.spa_addons_surcharges FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_surcharge_caps_all" ON public.spa_surcharge_admin_caps;
CREATE POLICY "spa_surcharge_caps_all" ON public.spa_surcharge_admin_caps FOR ALL USING (true) WITH CHECK (true);
