-- =====================================================================
-- Petosory — Product Split-Approval, Variants, Pet Attributes,
--            Batch/Expiry Date, Master Brands, Proposals & Penalties
-- =====================================================================

-- 1. Extend public.products with rich Petosory catalog & inventory fields
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sku TEXT,
  ADD COLUMN IF NOT EXISTS shop_name TEXT DEFAULT 'Petosory Flagship Store',
  ADD COLUMN IF NOT EXISTS ingredients TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pet_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS batches JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_near_expiry_clearance BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS safety_stock INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS reserved_stock INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS moderation_status TEXT NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN IF NOT EXISTS violation_reason TEXT,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pending_changes JSONB,
  ADD COLUMN IF NOT EXISTS reapproval_reason TEXT;

-- 2. Global Admin Governance Config (near-expiry threshold, banned keywords, master brands/attributes)
CREATE TABLE IF NOT EXISTS public.catalog_governance_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  near_expiry_threshold_days INTEGER NOT NULL DEFAULT 45,
  banned_keywords TEXT[] NOT NULL DEFAULT ARRAY[
    'hàng giả', 'hàng nhái', 'xách tay lậu', 'không rõ nguồn gốc',
    'kháng sinh kê đơn', 'thuốc mê', 'chất cấm', 'kích dục', 'siêu cấp rep 1:1'
  ]::TEXT[],
  master_brands JSONB NOT NULL DEFAULT '[]'::jsonb,
  master_attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Shop Owner Proposals for New Master Brands / Master Categories
CREATE TABLE IF NOT EXISTS public.catalog_proposals (
  id TEXT PRIMARY KEY,
  proposal_type TEXT NOT NULL CHECK (proposal_type IN ('BRAND', 'CATEGORY')),
  proposed_name TEXT NOT NULL,
  proposed_slug TEXT,
  shop_id TEXT,
  shop_name TEXT NOT NULL,
  owner_email TEXT,
  description TEXT DEFAULT '',
  proof_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  admin_note TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_catalog_proposals_status
  ON public.catalog_proposals (status, created_at DESC);

-- 4. Operational Score & Phantom-Stock Cancellation Penalties per Shop
CREATE TABLE IF NOT EXISTS public.shop_operational_penalties (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  points_deducted INTEGER NOT NULL CHECK (points_deducted > 0),
  reason TEXT NOT NULL,
  order_id TEXT,
  issued_by TEXT NOT NULL DEFAULT 'Quản trị viên Petosory',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shop_penalties_shop
  ON public.shop_operational_penalties (shop_id, created_at DESC);

-- Enable permissive RLS for client/API usage (matching existing Petosory tables)
ALTER TABLE public.catalog_governance_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_operational_penalties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all catalog_governance_config" ON public.catalog_governance_config;
CREATE POLICY "Allow all catalog_governance_config"
  ON public.catalog_governance_config FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all catalog_proposals" ON public.catalog_proposals;
CREATE POLICY "Allow all catalog_proposals"
  ON public.catalog_proposals FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all shop_operational_penalties" ON public.shop_operational_penalties;
CREATE POLICY "Allow all shop_operational_penalties"
  ON public.shop_operational_penalties FOR ALL USING (true) WITH CHECK (true);
