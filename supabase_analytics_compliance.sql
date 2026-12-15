-- =============================================================================
-- PETOSORY FEATURE #7: ANALYTICS, SHOP HEALTH, PENALTY TIERS, APPEALS & TICKETS
-- Run this script in Supabase SQL Editor to persist Compliance & Insights data
-- =============================================================================

-- 1. Platform Compliance Benchmarks, 5-Tier Penalty Thresholds & Ticket SLA Config
CREATE TABLE IF NOT EXISTS public.compliance_governance_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  max_late_shipment_rate NUMERIC(5,2) NOT NULL DEFAULT 5.0,
  max_shop_cancel_rate NUMERIC(5,2) NOT NULL DEFAULT 3.0,
  max_return_refund_rate NUMERIC(5,2) NOT NULL DEFAULT 4.0,
  min_chat_response_rate NUMERIC(5,2) NOT NULL DEFAULT 85.0,
  tier_thresholds JSONB NOT NULL DEFAULT '{"tier1":3,"tier2":6,"tier3":9,"tier4":12,"tier5":15}'::jsonb,
  ticket_sla_hours JSONB NOT NULL DEFAULT '{"URGENT":2,"HIGH":4,"MEDIUM":12,"LOW":24}'::jsonb,
  pro_trends_monthly_fee NUMERIC(12,0) NOT NULL DEFAULT 499000,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.compliance_governance_config (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 2. Shop Paid Market Trends Membership (FREE vs PRO_TRENDS)
CREATE TABLE IF NOT EXISTS public.shop_insights_memberships (
  shop_id TEXT PRIMARY KEY,
  shop_name TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'FREE', -- 'FREE' | 'PRO_TRENDS'
  monthly_fee NUMERIC(12,0) NOT NULL DEFAULT 499000,
  unlocked_by TEXT,
  activated_at TEXT,
  expires_at TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Shop Health & Policy Penalty Ledger
CREATE TABLE IF NOT EXISTS public.shop_health_penalties (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'LATE_SHIPMENT', -- 'LATE_SHIPMENT' | 'SHOP_CANCELLATION' | 'HIGH_RETURN' | 'POLICY_VIOLATION' | 'COUNTERFEIT'
  points INTEGER NOT NULL DEFAULT 2,
  reason TEXT NOT NULL,
  related_order_id TEXT,
  related_product_id TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'APPEALED' | 'REMOVED_BY_APPEAL'
  issued_by TEXT NOT NULL DEFAULT 'Hệ thống chấm điểm tự động',
  created_at TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Shop Appeals (Wrongful Product Removal / Unfair Penalty Points)
CREATE TABLE IF NOT EXISTS public.shop_compliance_appeals (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  appeal_type TEXT NOT NULL, -- 'PENALTY_APPEAL' | 'PRODUCT_REMOVAL_APPEAL'
  penalty_id TEXT,
  product_id TEXT,
  product_name TEXT,
  reason TEXT NOT NULL,
  evidence_summary TEXT,
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'APPROVED' | 'REJECTED'
  admin_decision_note TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Partner Support Tickets (Priority Queue with SLA)
CREATE TABLE IF NOT EXISTS public.partner_support_tickets (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'TECHNICAL', -- 'TECHNICAL' | 'ORDER_FULFILLMENT' | 'FINANCE' | 'POLICY'
  priority TEXT NOT NULL DEFAULT 'MEDIUM', -- 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW'
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN', -- 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'
  sla_hours INTEGER NOT NULL DEFAULT 12,
  sla_deadline_iso TEXT NOT NULL,
  replies JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 6. Admin Market Trends Keywords (Unlocked for PRO_TRENDS Shops)
CREATE TABLE IF NOT EXISTS public.market_trend_keywords (
  id TEXT PRIMARY KEY,
  keyword TEXT NOT NULL,
  category TEXT NOT NULL,
  search_volume_30d INTEGER NOT NULL DEFAULT 0,
  growth_pct NUMERIC(6,1) NOT NULL DEFAULT 0,
  avg_price NUMERIC(12,0) NOT NULL DEFAULT 0,
  competition_level TEXT NOT NULL DEFAULT 'MEDIUM', -- 'LOW' | 'MEDIUM' | 'HIGH'
  demand_tag TEXT,
  updated_at TEXT NOT NULL
);

-- Enable Row Level Security (open read/write policies matching current project demo architecture)
ALTER TABLE public.compliance_governance_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_insights_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_health_penalties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_compliance_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_trend_keywords ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'compliance_governance_config',
    'shop_insights_memberships',
    'shop_health_penalties',
    'shop_compliance_appeals',
    'partner_support_tickets',
    'market_trend_keywords'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true);',
      tbl, tbl
    );
  END LOOP;
END $$;
