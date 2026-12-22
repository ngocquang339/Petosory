-- ============================================================================
-- Petosory User Multi-Address Book (Sổ địa chỉ nhận hàng — Thêm / Sửa / Xóa / Mặc định)
-- Synced 2-way between ProfilePage and CheckoutPage.
-- Run safely multiple times (IF NOT EXISTS).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_shipping_addresses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Nhà riêng',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  province_code INTEGER,
  province_name TEXT DEFAULT '',
  district_code INTEGER,
  district_name TEXT DEFAULT '',
  ward_code INTEGER,
  ward_name TEXT DEFAULT '',
  street_address TEXT NOT NULL,
  full_address TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_shipping_addr_user
  ON public.user_shipping_addresses (user_id, is_default DESC, updated_at DESC);

ALTER TABLE public.user_shipping_addresses ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'user_shipping_addresses' AND policyname = 'allow_all_user_shipping_addresses'
  ) THEN
    CREATE POLICY allow_all_user_shipping_addresses
      ON public.user_shipping_addresses FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
