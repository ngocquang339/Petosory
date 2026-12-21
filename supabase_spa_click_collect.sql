-- ============================================================================
-- Petosory Section 6 (Part 2):
-- Click & Collect / Boarding Supply Delivery (Shop -> Spa Branch -> Customer)
-- Full Chain-of-Custody Tracking & Admin Liability Attribution.
-- Safe to run multiple times (idempotent) in Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.eco_click_collect_parcels (
  id TEXT PRIMARY KEY,
  parcel_code TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL,
  booking_id TEXT,
  booking_code TEXT,
  customer_user_id TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  spa_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  spa_branch_address TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'COLLECT_AT_SPA', -- 'COLLECT_AT_SPA' | 'USE_FOR_BOARDING'
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ORDER_PLACED', -- 'ORDER_PLACED' | 'SHOP_DISPATCHED_TO_SPA' | 'SPA_RECEIVED_PROXY' | 'SPA_USED_FOR_BOARDING' | 'HANDED_TO_CUSTOMER' | 'DISPUTE_FLAGGED'
  current_custodian TEXT NOT NULL DEFAULT 'SHOP_OWNER', -- 'SHOP_OWNER' | 'SPA_OWNER' | 'CUSTOMER'
  shop_dispatch_note TEXT,
  shop_dispatch_photo_url TEXT,
  shop_dispatched_at TEXT,
  spa_receive_note TEXT,
  spa_receive_photo_url TEXT,
  spa_received_at TEXT,
  spa_usage_note TEXT,
  spa_usage_photo_url TEXT,
  spa_used_at TEXT,
  spa_handover_note TEXT,
  spa_handover_photo_url TEXT,
  spa_handed_over_at TEXT,
  customer_confirmed_handover BOOLEAN NOT NULL DEFAULT FALSE,
  customer_confirmed_at TEXT,
  issue_type TEXT, -- 'MISSING_PARCEL' | 'WRONG_ITEM' | 'DAMAGED'
  issue_note TEXT,
  admin_liability_party TEXT, -- 'SHOP_LIABLE' | 'SPA_LIABLE' | 'RESOLVED_NO_FAULT'
  admin_resolution_note TEXT,
  admin_resolved_at TEXT,
  custody_timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
  custody_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_eco_cc_customer ON public.eco_click_collect_parcels (customer_user_id, status);
CREATE INDEX IF NOT EXISTS idx_eco_cc_spa ON public.eco_click_collect_parcels (spa_id, status);

ALTER TABLE public.eco_click_collect_parcels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "eco_cc_all" ON public.eco_click_collect_parcels;
CREATE POLICY "eco_cc_all" ON public.eco_click_collect_parcels FOR ALL USING (true) WITH CHECK (true);
