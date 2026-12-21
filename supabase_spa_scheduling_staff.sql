-- ============================================================================
-- Petosory Spa Owner Section 3:
-- Groomer Portfolio & Weekly Shifts, Sudden-Leave Lock, Staff Commission,
-- Booking Change Proposals (Swap Groomer / Reschedule), SLA Auto-Cancel + Refund,
-- Walk-in / Phone Booking Sync (0% Commission), and Groomer Mistreatment Complaints.
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.spa_groomer_profiles (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  linked_spa_id TEXT NOT NULL,
  sub_account_id TEXT,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  years_experience INTEGER NOT NULL DEFAULT 2,
  specialties JSONB NOT NULL DEFAULT '[]'::jsonb,
  bio TEXT,
  portfolio_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  weekly_schedule JSONB NOT NULL DEFAULT '{}'::jsonb,
  blocked_leaves JSONB NOT NULL DEFAULT '[]'::jsonb,
  commission_rate_percent NUMERIC NOT NULL DEFAULT 25,
  rating NUMERIC NOT NULL DEFAULT 4.9,
  review_count INTEGER NOT NULL DEFAULT 0,
  complaint_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'WARNED' | 'SUSPENDED'
  admin_warning_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.spa_scheduling_config (
  spa_account_id TEXT PRIMARY KEY,
  auto_confirm_online_bookings BOOLEAN NOT NULL DEFAULT FALSE,
  allow_customer_groomer_selection BOOLEAN NOT NULL DEFAULT TRUE,
  response_sla_hours NUMERIC NOT NULL DEFAULT 2,
  max_complaints_before_alert INTEGER NOT NULL DEFAULT 2,
  late_reschedule_count INTEGER NOT NULL DEFAULT 0,
  late_cancel_count INTEGER NOT NULL DEFAULT 0,
  sla_breach_count INTEGER NOT NULL DEFAULT 0,
  operational_score INTEGER NOT NULL DEFAULT 100,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.spa_groomer_complaints (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  groomer_id TEXT NOT NULL,
  groomer_name TEXT NOT NULL,
  booking_id TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  severity TEXT NOT NULL DEFAULT 'HIGH', -- 'MEDIUM' | 'HIGH' | 'CRITICAL'
  category TEXT NOT NULL DEFAULT 'ROUGH_HANDLING', -- 'ROUGH_HANDLING' | 'PET_INJURY' | 'BAD_ATTITUDE'
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN', -- 'OPEN' | 'WARNED' | 'SUSPENDED' | 'DISMISSED'
  admin_action_note TEXT,
  reviewed_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_booking_change_proposals (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL,
  spa_account_id TEXT NOT NULL,
  change_type TEXT NOT NULL, -- 'RESCHEDULE_TIME' | 'GROOMER_SWAP'
  proposed_date TEXT,
  proposed_time TEXT,
  proposed_groomer_id TEXT,
  proposed_groomer_name TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_CUSTOMER', -- 'PENDING_CUSTOMER' | 'ACCEPTED' | 'REJECTED'
  is_last_minute BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT,
  created_at TEXT NOT NULL,
  responded_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_spa_groomers_linked ON public.spa_groomer_profiles (linked_spa_id, status);
CREATE INDEX IF NOT EXISTS idx_spa_complaints_groomer ON public.spa_groomer_complaints (groomer_id, status);
CREATE INDEX IF NOT EXISTS idx_spa_proposals_booking ON public.spa_booking_change_proposals (booking_id, status);

ALTER TABLE public.spa_groomer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_scheduling_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_groomer_complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_booking_change_proposals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "spa_groomers_all" ON public.spa_groomer_profiles;
CREATE POLICY "spa_groomers_all" ON public.spa_groomer_profiles FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_sched_cfg_all" ON public.spa_scheduling_config;
CREATE POLICY "spa_sched_cfg_all" ON public.spa_scheduling_config FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_complaints_all" ON public.spa_groomer_complaints;
CREATE POLICY "spa_complaints_all" ON public.spa_groomer_complaints FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_proposals_all" ON public.spa_booking_change_proposals;
CREATE POLICY "spa_proposals_all" ON public.spa_booking_change_proposals FOR ALL USING (true) WITH CHECK (true);
