-- ============================================================================
-- Petosory Admin Module 7:
--   1. Quản lý Tích hợp API bên thứ ba & Health Check (Integrations Hub)
--   2. Công tắc Tính năng (Feature Flags) & Chế độ Bảo trì theo lịch
--   3. Tham số Hệ thống toàn cục (Global Settings)
--   4. Quản lý Đa khu vực & Đa ngôn ngữ (Multi-Region / i18n)
-- Run safely multiple times (IF NOT EXISTS).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.system_integrations (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('PAYMENT', 'MAPS', 'MESSAGING', 'STORAGE', 'MONITORING')),
  provider_name TEXT NOT NULL,
  failover_provider_name TEXT DEFAULT '',
  active_provider_mode TEXT NOT NULL DEFAULT 'PRIMARY' CHECK (active_provider_mode IN ('PRIMARY', 'FAILOVER')),
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  endpoint_url TEXT DEFAULT '',
  webhook_url TEXT DEFAULT '',
  api_key_masked TEXT DEFAULT '',
  api_key_set BOOLEAN NOT NULL DEFAULT false,
  health_status TEXT NOT NULL DEFAULT 'HEALTHY' CHECK (health_status IN ('HEALTHY', 'DEGRADED', 'DOWN', 'DISABLED')),
  latency_ms INTEGER NOT NULL DEFAULT 85,
  last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT DEFAULT 'System Ops',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_feature_flags (
  id TEXT PRIMARY KEY,
  flag_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  rollout_pct INTEGER NOT NULL DEFAULT 0 CHECK (rollout_pct >= 0 AND rollout_pct <= 100),
  kill_switch_triggered BOOLEAN NOT NULL DEFAULT false,
  target_roles JSONB NOT NULL DEFAULT '["customer"]'::jsonb,
  owner TEXT DEFAULT 'Product Team',
  expires_at TEXT DEFAULT '2027-06-30',
  updated_by TEXT DEFAULT 'System Ops',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_maintenance_and_globals (
  id TEXT PRIMARY KEY DEFAULT 'default',
  maintenance_mode JSONB NOT NULL DEFAULT '{}'::jsonb,
  global_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT DEFAULT 'System Ops',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_localization_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  default_locale TEXT NOT NULL DEFAULT 'vi' CHECK (default_locale IN ('vi', 'en')),
  supported_locales JSONB NOT NULL DEFAULT '["vi","en"]'::jsonb,
  timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  currency_code TEXT NOT NULL DEFAULT 'VND' CHECK (currency_code IN ('VND', 'USD')),
  usd_exchange_rate INTEGER NOT NULL DEFAULT 25400,
  supported_provinces JSONB NOT NULL DEFAULT '[]'::jsonb,
  translations JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT DEFAULT 'System Ops',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row Level Security (consistent with Petosory prototype migrations)
ALTER TABLE public.system_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_maintenance_and_globals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_localization_config ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'system_integrations' AND policyname = 'allow_all_system_integrations') THEN
    CREATE POLICY allow_all_system_integrations ON public.system_integrations FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'system_feature_flags' AND policyname = 'allow_all_system_feature_flags') THEN
    CREATE POLICY allow_all_system_feature_flags ON public.system_feature_flags FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'system_maintenance_and_globals' AND policyname = 'allow_all_system_maintenance_and_globals') THEN
    CREATE POLICY allow_all_system_maintenance_and_globals ON public.system_maintenance_and_globals FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'system_localization_config' AND policyname = 'allow_all_system_localization_config') THEN
    CREATE POLICY allow_all_system_localization_config ON public.system_localization_config FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
