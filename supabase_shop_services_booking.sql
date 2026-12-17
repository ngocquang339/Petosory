-- =============================================================================
-- PETOSORY FEATURE #8: PET SHOP ECOSYSTEM SERVICES (SPA, GROOMING, HOTEL, VET)
-- Run this script in Supabase SQL Editor to persist Facility, Services, Slots & Bookings
-- =============================================================================

-- 1. Admin Service Governance Config (Deposit Anti-No-Show & Category Commission Rates)
CREATE TABLE IF NOT EXISTS public.shop_service_governance_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  deposit_percent NUMERIC(5,2) NOT NULL DEFAULT 30.0,
  no_show_shop_comp_percent NUMERIC(5,2) NOT NULL DEFAULT 80.0,
  commission_rates JSONB NOT NULL DEFAULT '{"SPA_GROOMING":10,"PET_HOTEL":12,"VET_CLINIC":10}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.shop_service_governance_config (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 2. Shop Service Facility & Professional Certificates (Requires Admin Approval)
CREATE TABLE IF NOT EXISTS public.shop_service_facilities (
  shop_id TEXT PRIMARY KEY,
  shop_name TEXT NOT NULL,
  address TEXT NOT NULL,
  area_sqm INTEGER NOT NULL DEFAULT 60,
  service_types JSONB NOT NULL DEFAULT '["SPA_GROOMING","PET_HOTEL","VET_CLINIC"]'::jsonb,
  grooming_cert_no TEXT,
  vet_license_no TEXT,
  hygiene_notes TEXT,
  facility_photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  approval_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW', -- 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
  admin_note TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Shop Service Packages with Weight-Based Pricing Tiers
CREATE TABLE IF NOT EXISTS public.shop_service_packages (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'SPA_GROOMING', -- 'SPA_GROOMING' | 'PET_HOTEL' | 'VET_CLINIC'
  name TEXT NOT NULL,
  description TEXT,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  unit_label TEXT NOT NULL DEFAULT 'lần', -- 'lần' | 'đêm'
  weight_pricing JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Shop Open Time Slots
CREATE TABLE IF NOT EXISTS public.shop_service_time_slots (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  slot_date TEXT NOT NULL, -- YYYY-MM-DD
  start_time TEXT NOT NULL, -- HH:MM
  end_time TEXT NOT NULL,   -- HH:MM
  capacity INTEGER NOT NULL DEFAULT 2,
  booked_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'OPEN', -- 'OPEN' | 'CLOSED' | 'FULL'
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Shop Service Bookings (with Platform Deposit & Commission Settlement)
CREATE TABLE IF NOT EXISTS public.shop_service_bookings (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  service_id TEXT NOT NULL,
  service_name TEXT NOT NULL,
  service_category TEXT NOT NULL,
  slot_id TEXT NOT NULL,
  slot_date TEXT NOT NULL,
  slot_time TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  pet_name TEXT NOT NULL,
  pet_species TEXT NOT NULL DEFAULT 'Chó',
  pet_weight_kg NUMERIC(6,2) NOT NULL DEFAULT 5.0,
  weight_tier_label TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  total_price NUMERIC(12,0) NOT NULL DEFAULT 0,
  deposit_percent NUMERIC(5,2) NOT NULL DEFAULT 30.0,
  deposit_amount NUMERIC(12,0) NOT NULL DEFAULT 0,
  deposit_status TEXT NOT NULL DEFAULT 'PAID_HELD_BY_PLATFORM', -- 'PAID_HELD_BY_PLATFORM' | 'APPLIED_TO_SETTLEMENT' | 'FORFEITED_NO_SHOW' | 'REFUNDED_TO_CUSTOMER'
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 10.0,
  commission_amount NUMERIC(12,0) NOT NULL DEFAULT 0,
  shop_net_payout NUMERIC(12,0) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING_CONFIRM', -- 'PENDING_CONFIRM' | 'CONFIRMED' | 'RESCHEDULED' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED'
  reschedule_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Enable RLS matching project demo setup
ALTER TABLE public.shop_service_governance_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_service_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_service_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_service_time_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_service_bookings ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'shop_service_governance_config',
    'shop_service_facilities',
    'shop_service_packages',
    'shop_service_time_slots',
    'shop_service_bookings'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true);',
      tbl, tbl
    );
  END LOOP;
END $$;
