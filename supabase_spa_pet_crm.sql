-- ============================================================================
-- Petosory Spa Section 5:
-- Shared Pet Passport (with Shop Consent & PII Phone Masking),
-- Prepaid Combo Packages (QR Redemption + Progressive Per-Session Escrow),
-- Auto-Reminder Cycles (Admin Rate Limit), Two-Way Spa+Groomer Reviews
-- & Moderated Spa Internal Customer/Pet Flags.
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.spa_pet_passports (
  id TEXT PRIMARY KEY,
  customer_user_id TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_phone TEXT,
  pet_name TEXT NOT NULL,
  species TEXT NOT NULL DEFAULT 'dog', -- 'dog' | 'cat'
  breed TEXT,
  weight_kg NUMERIC NOT NULL DEFAULT 5,
  allergies JSONB NOT NULL DEFAULT '[]'::jsonb,
  vaccination_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  temperament_traits JSONB NOT NULL DEFAULT '[]'::jsonb,
  sensitivity_level TEXT NOT NULL DEFAULT 'LOW', -- 'LOW' | 'MEDIUM' | 'HIGH'
  share_with_shops BOOLEAN NOT NULL DEFAULT FALSE,
  style_reference_photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  spa_professional_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_prepaid_combos (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  paid_sessions INTEGER NOT NULL DEFAULT 5,
  bonus_sessions INTEGER NOT NULL DEFAULT 1,
  total_sessions INTEGER NOT NULL DEFAULT 6,
  total_price NUMERIC NOT NULL DEFAULT 0,
  validity_days INTEGER NOT NULL DEFAULT 90,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_customer_passes (
  id TEXT PRIMARY KEY,
  combo_id TEXT NOT NULL,
  combo_title TEXT NOT NULL,
  spa_account_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pet_passport_id TEXT,
  pet_name TEXT NOT NULL,
  total_sessions INTEGER NOT NULL,
  used_sessions INTEGER NOT NULL DEFAULT 0,
  remaining_sessions INTEGER NOT NULL,
  total_paid NUMERIC NOT NULL DEFAULT 0,
  per_session_value NUMERIC NOT NULL DEFAULT 0,
  escrow_held_amount NUMERIC NOT NULL DEFAULT 0,
  escrow_released_amount NUMERIC NOT NULL DEFAULT 0,
  platform_commission_earned NUMERIC NOT NULL DEFAULT 0,
  escrow_frozen BOOLEAN NOT NULL DEFAULT FALSE,
  escrow_freeze_reason TEXT,
  qr_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'COMPLETED' | 'FROZEN'
  expires_at TEXT NOT NULL,
  redemption_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  purchased_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_reminder_rules (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  title TEXT NOT NULL,
  cycle_days INTEGER NOT NULL DEFAULT 21,
  promo_code TEXT,
  promo_offer TEXT,
  message_template TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_reminder_logs (
  id TEXT PRIMARY KEY,
  rule_id TEXT NOT NULL,
  spa_account_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  cycle_days INTEGER NOT NULL DEFAULT 21,
  promo_code TEXT,
  promo_offer TEXT,
  message TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  iso_sent_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_internal_flags (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  pet_passport_id TEXT,
  customer_user_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  flag_type TEXT NOT NULL, -- 'PET_CARE_NOTE' | 'LATE_ARRIVAL' | 'NO_SHOW_HISTORY'
  note TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'APPROVED' | 'REMOVED_SUBJECTIVE'
  admin_moderation_reason TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_twoway_reviews (
  id TEXT PRIMARY KEY,
  booking_id TEXT,
  spa_account_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  groomer_name TEXT,
  customer_user_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  spa_rating INTEGER NOT NULL DEFAULT 5,
  groomer_rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_crm_config (
  id TEXT PRIMARY KEY,
  mask_phone_after_service BOOLEAN NOT NULL DEFAULT TRUE,
  max_auto_reminders_per_week INTEGER NOT NULL DEFAULT 2,
  combo_commission_rate NUMERIC NOT NULL DEFAULT 0.1,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_passports_owner ON public.spa_pet_passports (customer_user_id, share_with_shops);
CREATE INDEX IF NOT EXISTS idx_spa_passes_owner ON public.spa_customer_passes (customer_user_id, qr_token);
CREATE INDEX IF NOT EXISTS idx_spa_rem_logs_owner ON public.spa_reminder_logs (customer_user_id, iso_sent_at);

ALTER TABLE public.spa_pet_passports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_prepaid_combos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_customer_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_reminder_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_internal_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_twoway_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_crm_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "spa_passports_all" ON public.spa_pet_passports;
CREATE POLICY "spa_passports_all" ON public.spa_pet_passports FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_combos_all" ON public.spa_prepaid_combos;
CREATE POLICY "spa_combos_all" ON public.spa_prepaid_combos FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_passes_all" ON public.spa_customer_passes;
CREATE POLICY "spa_passes_all" ON public.spa_customer_passes FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_rem_rules_all" ON public.spa_reminder_rules;
CREATE POLICY "spa_rem_rules_all" ON public.spa_reminder_rules FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_rem_logs_all" ON public.spa_reminder_logs;
CREATE POLICY "spa_rem_logs_all" ON public.spa_reminder_logs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_flags_all" ON public.spa_internal_flags;
CREATE POLICY "spa_flags_all" ON public.spa_internal_flags FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_twoway_rev_all" ON public.spa_twoway_reviews;
CREATE POLICY "spa_twoway_rev_all" ON public.spa_twoway_reviews FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_crm_cfg_all" ON public.spa_crm_config;
CREATE POLICY "spa_crm_cfg_all" ON public.spa_crm_config FOR ALL USING (true) WITH CHECK (true);
