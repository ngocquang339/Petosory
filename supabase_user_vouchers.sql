-- =====================================================================
-- Petosory — Personal User Vouchers & Platform Vouchers (Supabase PostgreSQL)
-- Stores each user's unlocked vouchers with voucher_category, expires_at & status
-- Category: 'shop' (Mua hàng Pet Shop) | 'booking' (Đặt lịch Spa / Thú y)
-- Status lifecycle: 'active' -> 'used' | 'outdated'
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.user_vouchers (
  id TEXT PRIMARY KEY,
  user_key TEXT NOT NULL,
  user_id TEXT,
  user_email TEXT,
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  voucher_category TEXT NOT NULL DEFAULT 'shop' CHECK (voucher_category IN ('shop', 'booking')),
  discount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'outdated')),
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  used_order_id TEXT,
  day_unlocked INTEGER,
  week_unlocked INTEGER,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe idempotent migration for existing deployments
ALTER TABLE public.user_vouchers
  ADD COLUMN IF NOT EXISTS voucher_category TEXT NOT NULL DEFAULT 'shop';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'user_vouchers_voucher_category_check'
  ) THEN
    ALTER TABLE public.user_vouchers
      ADD CONSTRAINT user_vouchers_voucher_category_check
      CHECK (voucher_category IN ('shop', 'booking'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_user_vouchers_user_key_status
  ON public.user_vouchers (user_key, status);

CREATE INDEX IF NOT EXISTS idx_user_vouchers_user_key_category_status
  ON public.user_vouchers (user_key, voucher_category, status);

CREATE INDEX IF NOT EXISTS idx_user_vouchers_expires_at
  ON public.user_vouchers (expires_at);

-- Admin-managed Platform & Streak Voucher Catalog table
CREATE TABLE IF NOT EXISTS public.platform_vouchers (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  voucher_category TEXT NOT NULL DEFAULT 'shop' CHECK (voucher_category IN ('shop', 'booking')),
  scope TEXT NOT NULL DEFAULT 'platform' CHECK (scope IN ('platform', 'streak')),
  discount_type TEXT NOT NULL DEFAULT 'fixed' CHECK (discount_type IN ('fixed', 'percent')),
  value INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER NOT NULL DEFAULT 0,
  min_order_value INTEGER NOT NULL DEFAULT 0,
  usage_limit INTEGER NOT NULL DEFAULT 100,
  used_count INTEGER NOT NULL DEFAULT 0,
  expiry_mode TEXT NOT NULL DEFAULT 'fixed' CHECK (expiry_mode IN ('fixed', 'relative')),
  valid_days INTEGER,
  expires_at DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_vouchers
  ADD COLUMN IF NOT EXISTS voucher_category TEXT NOT NULL DEFAULT 'shop';

CREATE INDEX IF NOT EXISTS idx_platform_vouchers_category_active
  ON public.platform_vouchers (voucher_category, is_active);

-- Auto-expire helper function (can also be called via pg_cron or RPC)
CREATE OR REPLACE FUNCTION public.mark_outdated_user_vouchers()
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  affected_rows INTEGER;
BEGIN
  UPDATE public.user_vouchers
  SET status = 'outdated', updated_at = NOW()
  WHERE status = 'active' AND expires_at <= NOW();
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows;
END;
$$;

-- Enable Row Level Security with permissive demo/app policies (aligned with user_streaks & orders)
ALTER TABLE public.user_vouchers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read user_vouchers" ON public.user_vouchers;
CREATE POLICY "Allow read user_vouchers"
  ON public.user_vouchers FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert user_vouchers" ON public.user_vouchers;
CREATE POLICY "Allow insert user_vouchers"
  ON public.user_vouchers FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update user_vouchers" ON public.user_vouchers;
CREATE POLICY "Allow update user_vouchers"
  ON public.user_vouchers FOR UPDATE
  USING (true)
  WITH CHECK (true);

ALTER TABLE public.platform_vouchers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read platform_vouchers" ON public.platform_vouchers;
CREATE POLICY "Allow read platform_vouchers"
  ON public.platform_vouchers FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow write platform_vouchers" ON public.platform_vouchers;
CREATE POLICY "Allow write platform_vouchers"
  ON public.platform_vouchers FOR ALL
  USING (true)
  WITH CHECK (true);
