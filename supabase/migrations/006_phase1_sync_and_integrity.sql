-- ============================================================================
-- GVESKS.in — Migration 006: Phase 1 Sync, Audit Logs & Data Integrity Fixes
-- ============================================================================
-- SAFETY GUARANTEES:
-- 1. 100% backward-compatible and idempotent (safe to run multiple times).
-- 2. ZERO DROP TABLE, ZERO TRUNCATE, ZERO DELETE FROM existing data.
-- 3. Preserves all existing students, staff, admissions, fees, notices,
--    courses, results, certificates, Primary Super Admin ownership, and
--    triggers trg_profiles_anti_lockout & trg_profiles_protect_privileges.
-- 4. Take a manual Supabase backup (or JSON export in Admin) before running.
-- ============================================================================

-- ---------- 1. IMMUTABLE PERSISTENT ACTIVITY LOGS ----------
-- Ensure table exists (matches 001_schema.sql) and add entity filter index.
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_entity_created
  ON public.admin_activity_logs (entity_type, created_at DESC);

ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "logs_read_admin" ON public.admin_activity_logs;
CREATE POLICY "logs_read_admin" ON public.admin_activity_logs
  FOR SELECT USING (public.is_admin_or_above());

DROP POLICY IF EXISTS "logs_insert_staff" ON public.admin_activity_logs;
CREATE POLICY "logs_insert_staff" ON public.admin_activity_logs
  FOR INSERT WITH CHECK (
    public.is_staff_or_above()
    AND (actor_id IS NULL OR actor_id = auth.uid())
  );
-- Intentionally NO UPDATE or DELETE policy: audit logs are append-only.

-- ---------- 2. ADMISSION DOB NULLABLE + VALID DATE SAFETY ----------
-- Allows legacy/incomplete imports with NULL DOB without crashing while
-- ensuring any non-NULL DOB is a realistic calendar date (never in the future).
ALTER TABLE public.admission_applications
  ALTER COLUMN dob DROP NOT NULL;

DO $$ BEGIN
  ALTER TABLE public.admission_applications
    ADD CONSTRAINT chk_admission_dob_valid
    CHECK (dob IS NULL OR (dob >= DATE '1900-01-01' AND dob <= CURRENT_DATE));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- 3. PREVENT DUPLICATE STUDENT ENROLLMENT (MULTI-ADMIN CONCURRENCY) ----------
-- If two admin phones approve the same admission simultaneously, Postgres
-- blocks the second duplicate student row with error 23505 (handled safely in app).
DO $$
DECLARE
  dup_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO dup_count
  FROM (
    SELECT application_id
    FROM public.students
    WHERE application_id IS NOT NULL
    GROUP BY application_id
    HAVING COUNT(*) > 1
  ) d;

  IF dup_count = 0 THEN
    CREATE UNIQUE INDEX IF NOT EXISTS idx_students_unique_application_id
      ON public.students (application_id)
      WHERE application_id IS NOT NULL;
  ELSE
    RAISE NOTICE 'Skipped unique index idx_students_unique_application_id because % existing duplicate application_id group(s) were found. Review manually without deleting records.', dup_count;
  END IF;
END $$;

-- ---------- 4. SECURE PRIVATE-DOCUMENTS STORAGE POLICIES ----------
-- Ensures the private-documents bucket exists and stays strictly private.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'private-documents',
  'private-documents',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/json']
)
ON CONFLICT (id) DO NOTHING;

-- Applicants may upload ONLY into private-documents/admissions/... (INSERT-only).
-- They CANNOT read, list, overwrite, or delete anyone's files.
DROP POLICY IF EXISTS "private_docs_admission_insert" ON storage.objects;
CREATE POLICY "private_docs_admission_insert" ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = 'admissions'
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp', 'pdf')
  );

-- Authorized admins & permissioned staff can read private documents via signed URLs.
DROP POLICY IF EXISTS "private_docs_admin_read" ON storage.objects;
CREATE POLICY "private_docs_admin_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'private-documents'
    AND (
      public.is_admin_or_above()
      OR public.has_permission('manage_admissions')
      OR public.has_permission('manage_students')
      OR public.has_permission('manage_results')
      OR public.has_permission('manage_certificates')
    )
  );

-- Authorized admins & permissioned staff can upload student/result/certificate files.
DROP POLICY IF EXISTS "private_docs_admin_write" ON storage.objects;
CREATE POLICY "private_docs_admin_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'private-documents'
    AND (
      public.is_admin_or_above()
      OR public.has_permission('manage_students')
      OR public.has_permission('manage_results')
      OR public.has_permission('manage_certificates')
    )
  );

-- Signed-in students may read ONLY files inside their own students/<student_id>/ folder.
DROP POLICY IF EXISTS "private_docs_student_own_read" ON storage.objects;
CREATE POLICY "private_docs_student_own_read" ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND (storage.foldername(name))[1] = 'students'
    AND (storage.foldername(name))[2] IN (
      SELECT id::text FROM public.students WHERE user_id = auth.uid()
    )
  );

-- Only Super Admin can delete private documents (unchanged strict policy).
DROP POLICY IF EXISTS "private_docs_admin_delete" ON storage.objects;
CREATE POLICY "private_docs_admin_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'private-documents' AND public.is_super_admin());

-- ---------- 5. OPTIONAL REALTIME SYNC FOR MULTI-DEVICE ADMIN PHONES ----------
-- Safely adds core tables to supabase_realtime publication when available.
DO $$
DECLARE
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'site_settings', 'courses', 'notices', 'admission_applications',
      'students', 'attendance_records', 'fee_records', 'results',
      'certificates', 'contact_messages', 'admin_activity_logs', 'profiles'
    ]
    LOOP
      BEGIN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
      EXCEPTION
        WHEN duplicate_object THEN NULL;
        WHEN undefined_table THEN NULL;
      END;
    END LOOP;
  END IF;
END $$;

-- ---------- 6. VERIFY ANTI-LOCKOUT & PRIVILEGE GUARDS REMAIN ACTIVE ----------
-- Re-attaching is unnecessary; these SELECTs are purely informational checks:
--   SELECT tgname FROM pg_trigger WHERE tgrelid = 'public.profiles'::regclass;
-- Expected triggers: trg_profiles_anti_lockout, trg_profiles_protect_privileges
