-- =====================================================================
-- Petosory: Bảng lưu Chuỗi Đăng Nhập, Pet Xu & Voucher theo từng tài khoản
-- Dán toàn bộ đoạn SQL này vào Supabase -> SQL Editor -> Run
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.user_streaks (
  user_key TEXT PRIMARY KEY,
  user_id TEXT,
  user_email TEXT,
  current_streak INTEGER NOT NULL DEFAULT 0,
  total_check_ins INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  vouchers JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_check_in_date TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_streaks_email
  ON public.user_streaks (user_email);

ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read user_streaks" ON public.user_streaks;
CREATE POLICY "Allow read user_streaks"
  ON public.user_streaks FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert user_streaks" ON public.user_streaks;
CREATE POLICY "Allow insert user_streaks"
  ON public.user_streaks FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update user_streaks" ON public.user_streaks;
CREATE POLICY "Allow update user_streaks"
  ON public.user_streaks FOR UPDATE
  USING (true)
  WITH CHECK (true);
