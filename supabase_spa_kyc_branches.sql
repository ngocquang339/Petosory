-- =============================================================================
-- PETOSORY SPA OWNER SECTION 1 (PART 1 & 2):
-- KYC LEGAL/CERTIFICATES, MULTI-BRANCH MANAGEMENT, REAL SPACE GALLERY & HYGIENE
-- Run this script in Supabase SQL Editor to persist Spa KYC & Branches data
-- =============================================================================

-- 1. Spa Owner Legal Profile (KYC), Grooming Certs & Hygiene/Vaccination Dossier
CREATE TABLE IF NOT EXISTS public.spa_kyc_profiles (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  owner_full_name TEXT NOT NULL,
  cccd_number TEXT NOT NULL,
  cccd_doc_name TEXT,
  business_license_no TEXT NOT NULL,
  business_license_doc_name TEXT,
  bank_name TEXT NOT NULL,
  bank_account_no TEXT NOT NULL,
  bank_account_holder TEXT NOT NULL,
  lead_groomer_name TEXT,
  grooming_cert_no TEXT,
  grooming_cert_doc_name TEXT,
  has_pet_hotel BOOLEAN NOT NULL DEFAULT TRUE,
  hygiene_cert_no TEXT,
  vaccination_log_doc_name TEXT,
  kyc_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW', -- 'UNVERIFIED' | 'PENDING_REVIEW' | 'NEEDS_REVISION' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
  inspection_method TEXT NOT NULL DEFAULT 'DOCUMENT_ONLY', -- 'DOCUMENT_ONLY' | 'VIDEO_CALL' | 'ONSITE_SURVEY'
  verified_badge BOOLEAN NOT NULL DEFAULT FALSE, -- Nhãn "Spa Xác Thực"
  admin_note TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Spa Branches (Multi-branch per Spa Owner Account + Hygiene Comparison Standards)
CREATE TABLE IF NOT EXISTS public.spa_branches (
  id TEXT PRIMARY KEY,
  spa_account_id TEXT NOT NULL,
  linked_spa_id TEXT,
  branch_name TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  open_time TEXT NOT NULL DEFAULT '08:00 - 20:30',
  description TEXT,
  sterilization_protocol TEXT,
  sanitization_frequency TEXT,
  has_cat_separation BOOLEAN NOT NULL DEFAULT FALSE,
  has_camera_247 BOOLEAN NOT NULL DEFAULT FALSE,
  hotel_cage_tiers JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipment_summary TEXT,
  hygiene_score INTEGER NOT NULL DEFAULT 90,
  content_moderation_status TEXT NOT NULL DEFAULT 'APPROVED', -- 'APPROVED' | 'PENDING_REVIEW' | 'FLAGGED_OFF_PLATFORM'
  detected_violations JSONB NOT NULL DEFAULT '[]'::jsonb,
  admin_moderation_note TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Categorized Real Space & Facility Photo Gallery (Pre/Post-Moderated by Admin)
CREATE TABLE IF NOT EXISTS public.spa_branch_media (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL,
  spa_account_id TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'BATH_DRY', -- 'BATH_DRY' | 'EQUIPMENT' | 'HOTEL_CAGE' | 'STERILIZATION'
  title TEXT NOT NULL,
  caption TEXT,
  image_url TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'APPROVED' | 'REJECTED'
  violation_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  admin_note TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS matching project demo setup
ALTER TABLE public.spa_kyc_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spa_branch_media ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'spa_kyc_profiles',
    'spa_branches',
    'spa_branch_media'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "allow_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "allow_all_%s" ON public.%I FOR ALL USING (true) WITH CHECK (true);',
      tbl, tbl
    );
  END LOOP;
END $$;
