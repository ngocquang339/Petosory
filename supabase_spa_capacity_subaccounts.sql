-- =============================================================================
-- PETOSORY SPA OWNER SECTION 1 (PART 3 & 4):
-- CAPACITY SETUP (AUTO-CLOSE FULL SLOTS), SUB-ACCOUNTS (RBAC) & ADMIN AUDIT LOG
-- Run this script in Supabase SQL Editor to persist Capacity, Staff & Audit Logs
-- =============================================================================

-- 1. Branch Service Capacity Setup & Admin Auto-Close Ceiling
CREATE TABLE IF NOT EXISTS public.spa_branch_capacities (
  branch_id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  grooming_tables INTEGER NOT NULL DEFAULT 2,
  bath_tubs INTEGER NOT NULL DEFAULT 2,
  standard_cages INTEGER NOT NULL DEFAULT 8,
  vip_glass_rooms INTEGER NOT NULL DEFAULT 3,
  cat_zone_cages INTEGER NOT NULL DEFAULT 4,
  open_hour TEXT NOT NULL DEFAULT '08:00',
  close_hour TEXT NOT NULL DEFAULT '20:30',
  auto_close_full_slots BOOLEAN NOT NULL DEFAULT TRUE,
  admin_max_slot_cap INTEGER,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Spa Internal Staff Sub-Accounts (Receptionist / Groomer / Accountant)
CREATE TABLE IF NOT EXISTS public.spa_sub_accounts (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  staff_role TEXT NOT NULL, -- 'RECEPTIONIST' | 'GROOMER' | 'ACCOUNTANT'
  assigned_branch_id TEXT,
  permissions_note TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'DISABLED'
  created_at TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Groomer Assignment & Real-Time Grooming Progress per Booking
CREATE TABLE IF NOT EXISTS public.spa_booking_assignments (
  booking_id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL DEFAULT 'spa-acct-1',
  assigned_groomer_id TEXT,
  assigned_groomer_name TEXT,
  grooming_stage TEXT NOT NULL DEFAULT 'WAITING', -- 'WAITING' | 'BATHING' | 'DRYING' | 'STYLING' | 'READY_FOR_PICKUP'
  progress_note TEXT,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

-- 4. Immutable Staff & Owner Audit Log for Admin Dispute Attribution
CREATE TABLE IF NOT EXISTS public.spa_audit_logs (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  branch_id TEXT,
  actor_type TEXT NOT NULL DEFAULT 'OWNER', -- 'OWNER' | 'SUB_ACCOUNT' | 'ADMIN'
  sub_account_id TEXT,
  actor_name TEXT NOT NULL,
  staff_role TEXT NOT NULL, -- 'OWNER' | 'RECEPTIONIST' | 'GROOMER' | 'ACCOUNTANT' | 'ADMIN'
  action TEXT NOT NULL,
  target_id TEXT,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Enable RLS matching project demo setup
ALTER TABLE public.spa_branch_capacities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_sub_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_booking_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'spa_branch_capacities',
    'spa_sub_accounts',
    'spa_booking_assignments',
    'spa_audit_logs'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true);',
      tbl, tbl
    );
  END LOOP;
END $$;
