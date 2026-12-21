-- ============================================================================
-- Petosory Spa Owner Section 4 (Part 2):
-- Pet Taxi Dispatch & Doorstep Handover Evidence + Check-out Before/After,
-- Final Invoice, Customer Review & Admin Escrow Hold Countdown.
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.
-- ============================================================================

ALTER TABLE public.spa_care_ops_config
  ADD COLUMN IF NOT EXISTS escrow_hold_hours INTEGER NOT NULL DEFAULT 72;

CREATE TABLE IF NOT EXISTS public.spa_pet_taxi_trips (
  booking_id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  driver_name TEXT NOT NULL,
  driver_phone TEXT,
  vehicle_info TEXT,
  pickup_address TEXT,
  status TEXT NOT NULL DEFAULT 'ASSIGNED', -- 'ASSIGNED' | 'EN_ROUTE_PICKUP' | 'PICKED_UP_AT_DOOR' | 'ARRIVED_SPA' | 'EN_ROUTE_RETURN' | 'RETURNED_AT_DOOR'
  pickup_photo_url TEXT,
  pickup_note TEXT,
  picked_up_at TEXT,
  customer_confirmed_pickup BOOLEAN NOT NULL DEFAULT FALSE,
  customer_pickup_confirmed_at TEXT,
  dropoff_photo_url TEXT,
  dropoff_note TEXT,
  dropped_off_at TEXT,
  customer_confirmed_dropoff BOOLEAN NOT NULL DEFAULT FALSE,
  customer_dropoff_confirmed_at TEXT,
  timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
  handover_hash TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.spa_checkout_handovers (
  booking_id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  customer_user_id TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  before_photo_url TEXT NOT NULL,
  after_photo_url TEXT NOT NULL,
  pet_condition_stable BOOLEAN NOT NULL DEFAULT TRUE,
  handover_notes TEXT,
  base_service_price NUMERIC NOT NULL DEFAULT 0,
  approved_upsells_total NUMERIC NOT NULL DEFAULT 0,
  pet_taxi_fee NUMERIC NOT NULL DEFAULT 0,
  final_invoice_total NUMERIC NOT NULL DEFAULT 0,
  deposit_paid_amount NUMERIC NOT NULL DEFAULT 0,
  remaining_due_amount NUMERIC NOT NULL DEFAULT 0,
  remaining_paid BOOLEAN NOT NULL DEFAULT FALSE,
  remaining_payment_method TEXT,
  remaining_paid_at TEXT,
  spa_checked_out_by TEXT,
  spa_checked_out_at TEXT NOT NULL,
  customer_confirmed_safe BOOLEAN NOT NULL DEFAULT FALSE,
  customer_confirmed_at TEXT,
  customer_review_rating INTEGER,
  customer_review_comment TEXT,
  customer_reviewed_at TEXT,
  escrow_status TEXT NOT NULL DEFAULT 'AWAITING_CUSTOMER_CONFIRM', -- 'AWAITING_CUSTOMER_CONFIRM' | 'HOLDING_ESCROW' | 'RELEASED' | 'FROZEN_DISPUTE'
  escrow_hold_hours INTEGER NOT NULL DEFAULT 72,
  escrow_started_at TEXT,
  escrow_release_at TEXT,
  platform_commission_amount NUMERIC NOT NULL DEFAULT 0,
  net_payout_to_spa NUMERIC NOT NULL DEFAULT 0,
  escrow_settled_at TEXT,
  escrow_admin_note TEXT,
  checkout_hash TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_spa_taxi_status ON public.spa_pet_taxi_trips (status);
CREATE INDEX IF NOT EXISTS idx_spa_checkout_escrow ON public.spa_checkout_handovers (escrow_status);

ALTER TABLE public.spa_pet_taxi_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_checkout_handovers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "spa_taxi_all" ON public.spa_pet_taxi_trips;
CREATE POLICY "spa_taxi_all" ON public.spa_pet_taxi_trips FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "spa_checkout_all" ON public.spa_checkout_handovers;
CREATE POLICY "spa_checkout_all" ON public.spa_checkout_handovers FOR ALL USING (true) WITH CHECK (true);
