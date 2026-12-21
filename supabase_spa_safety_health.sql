-- Section 8 (Part 2): Emergency Pet Safety Incident Report (Trust & Safety), Spa Performance Analytics, Health Score, Tiered Sanctions & Appeals/Tickets
-- Run in Supabase SQL Editor to persist all Safety, Health Score, Penalty & Appeal tables.

CREATE TABLE IF NOT EXISTS public.spa_safety_incidents (
  id TEXT PRIMARY KEY,
  incident_code TEXT NOT NULL UNIQUE,
  spa_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  booking_id TEXT,
  booking_code TEXT,
  customer_user_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  pet_name TEXT NOT NULL,
  incident_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'CRITICAL',
  description TEXT NOT NULL,
  first_aid_taken TEXT NOT NULL,
  nearest_vet_name TEXT NOT NULL,
  nearest_vet_phone TEXT,
  nearest_vet_address TEXT,
  evidence_media_url TEXT,
  status TEXT NOT NULL DEFAULT 'ALERT_TRIGGERED',
  spa_booking_locked BOOLEAN NOT NULL DEFAULT FALSE,
  insurance_partner TEXT,
  insurance_claim_code TEXT,
  insurance_status TEXT NOT NULL DEFAULT 'NONE',
  compensation_amount INTEGER NOT NULL DEFAULT 0,
  customer_guidance TEXT,
  customer_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  customer_ack_at TEXT,
  admin_notes TEXT,
  timeline JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_safety_incidents_spa ON public.spa_safety_incidents (spa_id, status);
CREATE INDEX IF NOT EXISTS idx_spa_safety_incidents_customer ON public.spa_safety_incidents (customer_user_id);

CREATE TABLE IF NOT EXISTS public.spa_health_penalties (
  id TEXT PRIMARY KEY,
  spa_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  category TEXT NOT NULL,
  points_deducted INTEGER NOT NULL DEFAULT 10,
  reason TEXT NOT NULL,
  related_booking_id TEXT,
  related_review_id TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_health_penalties_spa ON public.spa_health_penalties (spa_id, status);

CREATE TABLE IF NOT EXISTS public.spa_appeals_tickets (
  id TEXT PRIMARY KEY,
  ticket_code TEXT NOT NULL UNIQUE,
  spa_id TEXT NOT NULL,
  spa_name TEXT NOT NULL,
  request_type TEXT NOT NULL DEFAULT 'PENALTY_APPEAL',
  target_penalty_id TEXT,
  target_booking_id TEXT,
  target_review_id TEXT,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence_url TEXT,
  linked_evidence_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'OPEN',
  admin_decision_note TEXT,
  resolved_by TEXT,
  resolved_at TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spa_appeals_tickets_spa ON public.spa_appeals_tickets (spa_id, status);

CREATE TABLE IF NOT EXISTS public.spa_safety_health_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  top_rated_min_score INTEGER NOT NULL DEFAULT 90,
  tier1_warn_threshold INTEGER NOT NULL DEFAULT 80,
  tier2_demote_threshold INTEGER NOT NULL DEFAULT 65,
  tier3_suspend_threshold INTEGER NOT NULL DEFAULT 50,
  insurance_partner_name TEXT NOT NULL DEFAULT 'Bảo Việt PetCare & PTI Thú Cưng',
  auto_lock_on_critical_incident BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.spa_safety_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_health_penalties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_appeals_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_safety_health_config ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'spa_safety_incidents',
    'spa_health_penalties',
    'spa_appeals_tickets',
    'spa_safety_health_config'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
