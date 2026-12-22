-- Migration: Thêm cột image_url cho bảng crm_chat_messages để lưu ảnh gửi trong chat Khách hàng <-> Chủ Shop
ALTER TABLE public.crm_chat_messages
  ADD COLUMN IF NOT EXISTS image_url TEXT;
