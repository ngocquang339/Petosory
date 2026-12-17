-- =============================================================================
-- PETOSORY — FEATURE #6: CRM, LIVE CHAT, ANTI-LEAK ARCHIVE, REVIEWS/Q&A & BROADCAST
-- Chạy toàn bộ file này trong Supabase SQL Editor để lưu bền vững:
-- Cấu hình quản trị CRM/Lọc Chat/PII/Broadcast, Cài đặt Auto-reply & FAQ của Shop,
-- Hội thoại & Tin nhắn Chat (kèm lưu trữ thô làm bằng chứng tranh chấp),
-- Đánh giá sản phẩm (phản hồi Shop & báo cáo kiểm duyệt Admin), Hỏi đáp công khai Q&A,
-- và Lịch sử Chat Broadcast có giới hạn chống spam.
-- =============================================================================

-- 1. Cấu hình quản trị CRM & Chống lách sàn (singleton id = 'default')
CREATE TABLE IF NOT EXISTS public.crm_governance_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  block_phone_numbers BOOLEAN NOT NULL DEFAULT TRUE,
  block_bank_accounts BOOLEAN NOT NULL DEFAULT TRUE,
  block_external_links BOOLEAN NOT NULL DEFAULT TRUE,
  mask_completed_order_pii BOOLEAN NOT NULL DEFAULT TRUE,
  max_broadcasts_per_week INTEGER NOT NULL DEFAULT 2,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Cài đặt Auto-reply ngoài giờ & Bộ FAQ của từng Shop
CREATE TABLE IF NOT EXISTS public.shop_chat_settings (
  shop_id TEXT PRIMARY KEY,
  shop_name TEXT NOT NULL,
  auto_reply_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  off_hours_message TEXT NOT NULL,
  working_hours_label TEXT DEFAULT '08:00 - 21:00 hàng ngày',
  faq_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Cuộc hội thoại Chat Khách hàng <-> Shop
CREATE TABLE IF NOT EXISTS public.crm_chat_threads (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  product_context_id TEXT,
  product_context_name TEXT,
  last_message TEXT,
  unread_by_shop INTEGER NOT NULL DEFAULT 0,
  filtered_violations_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tin nhắn Chat chi tiết (lưu cả bản đã che lọc + bản gốc cho Admin lưu bằng chứng tranh chấp)
CREATE TABLE IF NOT EXISTS public.crm_chat_messages (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  sender_role TEXT NOT NULL, -- CUSTOMER | SHOP_OWNER | AUTO_REPLY | BROADCAST
  sender_name TEXT NOT NULL,
  text_sanitized TEXT NOT NULL,
  text_raw_archive TEXT NOT NULL,
  was_filtered BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  product_card JSONB,
  voucher_card JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Quản lý Đánh giá sản phẩm (Phản hồi của Shop & Quy trình Báo cáo -> Admin duyệt)
CREATE TABLE IF NOT EXISTS public.crm_product_reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT NOT NULL,
  shop_reply TEXT,
  shop_replied_at TIMESTAMPTZ,
  moderation_status TEXT NOT NULL DEFAULT 'VISIBLE', -- VISIBLE | REPORTED | HIDDEN_BY_ADMIN | KEPT_BY_ADMIN
  report_reason TEXT,
  reported_by TEXT,
  reported_at TIMESTAMPTZ,
  admin_note TEXT,
  moderated_by TEXT,
  moderated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Hỏi đáp công khai dưới trang sản phẩm (Public Q&A)
CREATE TABLE IF NOT EXISTS public.crm_product_qas (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  question TEXT NOT NULL,
  answer TEXT,
  answered_by TEXT,
  answered_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'UNANSWERED', -- UNANSWERED | ANSWERED
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Lịch sử Tin nhắn Quảng bá theo nhóm tệp khách (Chat Broadcast)
CREATE TABLE IF NOT EXISTS public.crm_broadcasts (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  segment_id TEXT NOT NULL,
  segment_label TEXT NOT NULL,
  recipient_count INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  message_sanitized TEXT NOT NULL,
  product_card JSONB,
  voucher_card JSONB,
  sent_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.crm_governance_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_chat_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_chat_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_product_qas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_broadcasts ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'crm_governance_config',
    'shop_chat_settings',
    'crm_chat_threads',
    'crm_chat_messages',
    'crm_product_reviews',
    'crm_product_qas',
    'crm_broadcasts'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
