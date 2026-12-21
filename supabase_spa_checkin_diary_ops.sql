-- ============================================================================
-- Petosory Spa Owner Section 4:
-- Digital Check-in & Immutable E-Waiver, On-site Price Adjustment (Customer-Signed),
-- Live Grooming Status, Boarding Pet Diary (Daily SLA) & Owner-Scoped Cage Camera.
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.spa_digital_checkins (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL UNIQUE,
  spa_account_id TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  actual_weight_kg NUMERIC,
  skin_condition TEXT NOT NULL DEFAULT 'NORMAL',
  coat_condition TEXT NOT NULL DEFAULT 'NORMAL',
  parasite_status TEXT NOT NULL DEFAULT 'NONE',
  vaccination_verified BOOLEAN NOT NULL DEFAULT TRUE,
  vaccination_note TEXT,
  pre_existing_conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
  health_notes TEXT,
  evidence_media JSONB NOT NULL DEFAULT '[]'::jsonb,
  waiver_clauses JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'PENDING_SIGNATURE', -- 'PENDING_SIGNATURE' | 'SIGNED_IMMUTABLE'
  customer_signature_name TEXT,
  customer_signed_at TEXT,
  evidence_hash TEXT NOT NULL,
  is_immutable BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_onsite_adjustments (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  spa_account_id TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  reason_type TEXT NOT NULL DEFAULT 'HEAVY_MATTING',
  title TEXT NOT NULL,
  description TEXT,
  proof_image_url TEXT,
  original_price NUMERIC NOT NULL DEFAULT 0,
  delta_amount NUMERIC NOT NULL DEFAULT 0,
  proposed_total_price NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING_CUSTOMER', -- 'PENDING_CUSTOMER' | 'ACCEPTED' | 'REJECTED_KEEP_BASE' | 'REJECTED_CANCELLED'
  customer_responded_at TEXT,
  customer_note TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_pet_diary_logs (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  spa_account_id TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  log_date TEXT NOT NULL,
  meal_time TEXT,
  food_intake TEXT,
  hygiene_note TEXT,
  walk_note TEXT,
  caption TEXT,
  media_url TEXT,
  media_type TEXT NOT NULL DEFAULT 'image',
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_boarding_cameras (
  booking_id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  cage_label TEXT NOT NULL,
  stream_preview_url TEXT NOT NULL,
  is_live BOOLEAN NOT NULL DEFAULT TRUE,
  admin_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  admin_revoke_reason TEXT,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_care_ops_config (
  id TEXT PRIMARY KEY,
  min_daily_diary_updates INTEGER NOT NULL DEFAULT 2,
  enforce_price_lock BOOLEAN NOT NULL DEFAULT TRUE,
  require_owner_only_camera BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_checkins_booking ON public.spa_digital_checkins (booking_id);
CREATE INDEX IF NOT EXISTS idx_spa_adj_booking ON public.spa_onsite_adjustments (booking_id, status);
CREATE INDEX IF NOT EXISTS idx_spa_diary_booking ON public.spa_pet_diary_logs (booking_id, log_date);

ALTER TABLE public.spa_digital_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_onsite_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_pet_diary_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_boarding_cameras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_care_ops_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "spa_checkins_all" ON public.spa_digital_checkins;
CREATE POLICY "spa_checkins_all" ON public.spa_digital_checkins FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_adj_all" ON public.spa_onsite_adjustments;
CREATE POLICY "spa_adj_all" ON public.spa_onsite_adjustments FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_diary_all" ON public.spa_pet_diary_logs;
CREATE POLICY "spa_diary_all" ON public.spa_pet_diary_logs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_cam_all" ON public.spa_boarding_cameras;
CREATE POLICY "spa_cam_all" ON public.spa_boarding_cameras FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_care_cfg_all" ON public.spa_care_ops_config;
CREATE POLICY "spa_care_cfg_all" ON public.spa_care_ops_config FOR ALL USING (true) WITH CHECK (true);
