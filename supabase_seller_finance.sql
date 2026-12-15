-- =============================================================================
-- PETOSORY — FEATURE #4: SELLER FINANCE, WALLET, ESCROW, FEES, VAT & CLAIMS
-- Chạy toàn bộ file này trong Supabase SQL Editor để lưu bền vững dữ liệu
-- Ví Người Bán (Pending/Available), Giải ngân Escrow, Lệnh Rút tiền,
-- Biểu phí sàn, Hóa đơn GTGT (VAT) và Khiếu nại Đền bù vận chuyển.
-- =============================================================================

-- 1. Cấu hình Tài chính & Biểu phí sàn (singleton id = 'default')
CREATE TABLE IF NOT EXISTS public.seller_finance_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  escrow_hold_days INTEGER NOT NULL DEFAULT 7,
  auto_payout_limit_vnd NUMERIC NOT NULL DEFAULT 5000000,
  min_withdrawal_vnd NUMERIC NOT NULL DEFAULT 100000,
  vat_rate_percent NUMERIC NOT NULL DEFAULT 10,
  category_commissions JSONB NOT NULL DEFAULT '{"food":5,"accessories":8,"hygiene":6,"healthcare":7,"toys":8,"default":6}'::jsonb,
  payment_gateway_fees JSONB NOT NULL DEFAULT '{"VNPAY":1.8,"MOMO":1.8,"CARD":2.2,"COD":1.0}'::jsonb,
  promo_service_fee_percent NUMERIC NOT NULL DEFAULT 1.5,
  shop_commission_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Ví Người Bán (tách rõ Pending/Escrow vs Available + trạng thái Đóng băng)
CREATE TABLE IF NOT EXISTS public.seller_wallets (
  shop_id TEXT PRIMARY KEY,
  shop_name TEXT NOT NULL,
  pending_balance NUMERIC NOT NULL DEFAULT 0,
  available_balance NUMERIC NOT NULL DEFAULT 0,
  total_withdrawn NUMERIC NOT NULL DEFAULT 0,
  total_platform_fees NUMERIC NOT NULL DEFAULT 0,
  is_frozen BOOLEAN NOT NULL DEFAULT FALSE,
  frozen_reason TEXT,
  frozen_by TEXT,
  frozen_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Bảng kê Đối soát từng đơn & Trạng thái Giữ tiền Escrow
CREATE TABLE IF NOT EXISTS public.seller_escrow_entries (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'food',
  payment_method TEXT NOT NULL DEFAULT 'VNPAY',
  gross_amount NUMERIC NOT NULL DEFAULT 0,
  commission_rate NUMERIC NOT NULL DEFAULT 5,
  commission_fee NUMERIC NOT NULL DEFAULT 0,
  payment_fee_rate NUMERIC NOT NULL DEFAULT 1.8,
  payment_fee NUMERIC NOT NULL DEFAULT 0,
  promo_service_fee NUMERIC NOT NULL DEFAULT 0,
  shipping_diff_fee NUMERIC NOT NULL DEFAULT 0,
  penalty_fee NUMERIC NOT NULL DEFAULT 0,
  total_fees NUMERIC NOT NULL DEFAULT 0,
  net_payout NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'HOLDING', -- HOLDING | RELEASED | FROZEN | REFUNDED
  delivered_at TIMESTAMPTZ,
  release_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Lịch sử Biến động Số dư Ví (Sao kê chi tiết đến từng đơn hàng)
CREATE TABLE IF NOT EXISTS public.seller_wallet_ledger (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  order_id TEXT,
  entry_type TEXT NOT NULL, -- ESCROW_CREDIT | ESCROW_RELEASE | WITHDRAWAL_DEBIT | WITHDRAWAL_REFUND | SHIPPING_COMPENSATION | PENALTY_DEDUCTION
  bucket TEXT NOT NULL DEFAULT 'AVAILABLE', -- PENDING | AVAILABLE
  amount NUMERIC NOT NULL,
  balance_after NUMERIC NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  actor TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Lệnh Rút tiền về tài khoản ngân hàng đã KYC
CREATE TABLE IF NOT EXISTS public.seller_withdrawals (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_holder TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL', -- AUTO_APPROVED | PENDING_APPROVAL | APPROVED | TRANSFER_FAILED | REJECTED
  requires_admin_approval BOOLEAN NOT NULL DEFAULT FALSE,
  bank_ref_code TEXT,
  admin_note TEXT,
  failure_reason TEXT,
  processed_by TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Hóa đơn GTGT (VAT) tiền phí dịch vụ sàn hàng tháng
CREATE TABLE IF NOT EXISTS public.seller_vat_invoices (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  legal_entity_name TEXT,
  tax_code TEXT,
  billing_period TEXT NOT NULL, -- YYYY-MM
  order_count INTEGER NOT NULL DEFAULT 0,
  total_commission_fee NUMERIC NOT NULL DEFAULT 0,
  total_payment_fee NUMERIC NOT NULL DEFAULT 0,
  total_promo_fee NUMERIC NOT NULL DEFAULT 0,
  total_other_fee NUMERIC NOT NULL DEFAULT 0,
  subtotal_fee NUMERIC NOT NULL DEFAULT 0,
  vat_rate NUMERIC NOT NULL DEFAULT 10,
  vat_amount NUMERIC NOT NULL DEFAULT 0,
  total_invoice_amount NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ISSUED',
  issued_by TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Khiếu nại Đền bù Vận chuyển (Hàng mất / Hư hỏng khi giao nhận)
CREATE TABLE IF NOT EXISTS public.shipping_compensation_claims (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  carrier_name TEXT NOT NULL,
  tracking_code TEXT,
  claim_type TEXT NOT NULL DEFAULT 'DAMAGED_IN_TRANSIT', -- LOST_PACKAGE | DAMAGED_IN_TRANSIT
  claimed_amount NUMERIC NOT NULL DEFAULT 0,
  approved_amount NUMERIC NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  evidence_file TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN', -- OPEN | REVIEWING_WITH_CARRIER | APPROVED | REJECTED
  admin_note TEXT,
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security + demo/API open policy matching other Petosory governance tables
ALTER TABLE public.seller_finance_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_escrow_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_wallet_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_vat_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_compensation_claims ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'seller_finance_config',
    'seller_wallets',
    'seller_escrow_entries',
    'seller_wallet_ledger',
    'seller_withdrawals',
    'seller_vat_invoices',
    'shipping_compensation_claims'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
