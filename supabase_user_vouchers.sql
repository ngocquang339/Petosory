-- =====================================================================
-- Petosory — Personal User Vouchers Table (Supabase PostgreSQL)
-- Stores each user's unlocked vouchers with expires_at & status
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

CREATE INDEX IF NOT EXISTS idx_user_vouchers_user_key_status
  ON public.user_vouchers (user_key, status);

CREATE INDEX IF NOT EXISTS idx_user_vouchers_expires_at
  ON public.user_vouchers (expires_at);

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
