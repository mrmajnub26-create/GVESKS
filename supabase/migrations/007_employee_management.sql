-- ============================================================================
-- GVESKS.in — Migration 007: Employee Management Dashboard (11 Modules)
-- ============================================================================
-- SAFETY GUARANTEES:
-- 1. 100% backward-compatible and idempotent (safe to re-run).
-- 2. ZERO DROP TABLE, ZERO TRUNCATE, ZERO DELETE FROM existing records.
-- 3. Reuses public.profiles and preserves trg_profiles_anti_lockout and
--    trg_profiles_protect_privileges.
-- 4. Strict RLS: Super Admin/Admin have full control; employees access ONLY
--    their own authorized records; students have NO access to staff records.
-- 5. Take a Supabase backup before running in SQL Editor.
-- ============================================================================

-- ---------- 1. EXTEND EXISTING PROFILES WITH OPTIONAL EMPLOYEE METADATA ----------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS employee_code TEXT,
  ADD COLUMN IF NOT EXISTS department TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS joining_date DATE,
  ADD COLUMN IF NOT EXISTS blood_group TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS emergency_contact TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_unique_employee_code
  ON public.profiles (upper(employee_code))
  WHERE employee_code IS NOT NULL AND length(trim(employee_code)) > 0;

CREATE SEQUENCE IF NOT EXISTS public.employee_code_seq START 1;

-- ---------- 2. EMPLOYEE ATTENDANCE (NO DUPLICATES) ----------
CREATE TABLE IF NOT EXISTS public.employee_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'half_day', 'absent', 'holiday', 'leave')),
  check_in_time TEXT DEFAULT '',
  check_out_time TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  marked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(employee_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_emp_attendance_emp_date
  ON public.employee_attendance (employee_id, attendance_date DESC);

-- ---------- 3. LEAVE BALANCES & LEAVE REQUESTS ----------
CREATE TABLE IF NOT EXISTS public.employee_leave_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  year INTEGER NOT NULL DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::int,
  casual_total NUMERIC(5,1) NOT NULL DEFAULT 12 CHECK (casual_total >= 0),
  casual_used NUMERIC(5,1) NOT NULL DEFAULT 0 CHECK (casual_used >= 0),
  sick_total NUMERIC(5,1) NOT NULL DEFAULT 10 CHECK (sick_total >= 0),
  sick_used NUMERIC(5,1) NOT NULL DEFAULT 0 CHECK (sick_used >= 0),
  other_total NUMERIC(5,1) NOT NULL DEFAULT 5 CHECK (other_total >= 0),
  other_used NUMERIC(5,1) NOT NULL DEFAULT 0 CHECK (other_used >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(employee_id, year)
);

CREATE TABLE IF NOT EXISTS public.employee_leaves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('casual', 'sick', 'other')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days_count NUMERIC(5,1) NOT NULL DEFAULT 1 CHECK (days_count > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_remarks TEXT DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_emp_leaves_emp_status
  ON public.employee_leaves (employee_id, status, created_at DESC);

-- ---------- 4. OFFICIAL HOLIDAYS & IMPORTANT DATES ----------
CREATE TABLE IF NOT EXISTS public.employee_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  holiday_date DATE NOT NULL,
  category TEXT NOT NULL DEFAULT 'holiday' CHECK (category IN ('holiday', 'event', 'important')),
  description TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(title, holiday_date)
);

CREATE INDEX IF NOT EXISTS idx_emp_holidays_date
  ON public.employee_holidays (holiday_date ASC);

-- ---------- 5. SALARY SLIPS (ADMIN CONTROLLED) ----------
CREATE TABLE IF NOT EXISTS public.employee_salary_slips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  salary_year INTEGER NOT NULL,
  salary_month INTEGER NOT NULL CHECK (salary_month BETWEEN 1 AND 12),
  basic_salary NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (basic_salary >= 0),
  allowances NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  deductions NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (deductions >= 0),
  net_salary NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (net_salary >= 0),
  payment_date DATE,
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('paid', 'pending', 'hold')),
  pdf_path TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(employee_id, salary_year, salary_month)
);

-- ---------- 6. ONBOARDING ----------
CREATE TABLE IF NOT EXISTS public.employee_onboarding (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  joining_date DATE,
  department TEXT DEFAULT '',
  reporting_manager TEXT DEFAULT '',
  bank_name TEXT DEFAULT '',
  bank_account_last4 TEXT DEFAULT '',
  ifsc_code TEXT DEFAULT '',
  id_proof_type TEXT DEFAULT '',
  id_proof_last4 TEXT DEFAULT '',
  photo_path TEXT DEFAULT '',
  id_proof_path TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  admin_remarks TEXT DEFAULT '',
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- 7. TRAVEL PLANS ----------
CREATE TABLE IF NOT EXISTS public.employee_travel_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  destination TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  purpose TEXT NOT NULL,
  estimated_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (estimated_cost >= 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_remarks TEXT DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

-- ---------- 8. EMPLOYEE DOCUMENTS ----------
CREATE TABLE IF NOT EXISTS public.employee_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL DEFAULT 'other',
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  mime_type TEXT DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  admin_remarks TEXT DEFAULT '',
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- 9. DAILY PROGRESS REPORT (DPR) ----------
CREATE TABLE IF NOT EXISTS public.employee_dprs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title TEXT NOT NULL,
  work_description TEXT NOT NULL,
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  photo_path TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'needs_revision')),
  admin_remarks TEXT DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emp_dprs_emp_date
  ON public.employee_dprs (employee_id, report_date DESC);

-- ---------- 10. TRAVEL ALLOWANCE (TA) CLAIMS ----------
CREATE TABLE IF NOT EXISTS public.employee_ta_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  travel_plan_id UUID REFERENCES public.employee_travel_plans(id) ON DELETE SET NULL,
  claim_date DATE NOT NULL DEFAULT CURRENT_DATE,
  route_details TEXT DEFAULT '',
  expense_details TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  bill_path TEXT DEFAULT '',
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid')),
  admin_remarks TEXT DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- 11. EMPLOYEE NOTIFICATIONS ----------
CREATE TABLE IF NOT EXISTS public.employee_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  module TEXT DEFAULT 'general',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emp_notifications_recipient
  ON public.employee_notifications (recipient_id, is_read, created_at DESC);

-- ---------- 12. ATTACH UPDATED_AT TRIGGERS ----------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'employee_attendance', 'employee_leave_balances', 'employee_leaves',
    'employee_holidays', 'employee_salary_slips', 'employee_onboarding',
    'employee_travel_plans', 'employee_documents', 'employee_dprs',
    'employee_ta_claims'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', t, t);
  END LOOP;
END $$;

-- ---------- 13. ENABLE RLS ON ALL NEW TABLES ----------
ALTER TABLE public.employee_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_salary_slips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_onboarding ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_travel_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_dprs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_ta_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_notifications ENABLE ROW LEVEL SECURITY;

-- Attendance: employee reads own & can check-in (insert) for today; admin full control
DROP POLICY IF EXISTS "emp_attendance_select" ON public.employee_attendance;
CREATE POLICY "emp_attendance_select" ON public.employee_attendance
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_attendance_self_insert" ON public.employee_attendance;
CREATE POLICY "emp_attendance_self_insert" ON public.employee_attendance
  FOR INSERT WITH CHECK (employee_id = auth.uid() AND public.is_staff_or_above() AND attendance_date = CURRENT_DATE);
DROP POLICY IF EXISTS "emp_attendance_admin_all" ON public.employee_attendance;
CREATE POLICY "emp_attendance_admin_all" ON public.employee_attendance
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- Leave Balances: employee reads own; admin full control
DROP POLICY IF EXISTS "emp_leave_bal_select" ON public.employee_leave_balances;
CREATE POLICY "emp_leave_bal_select" ON public.employee_leave_balances
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_leave_bal_admin_all" ON public.employee_leave_balances;
CREATE POLICY "emp_leave_bal_admin_all" ON public.employee_leave_balances
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- Leaves: employee reads own & inserts pending; admin full control
DROP POLICY IF EXISTS "emp_leaves_select" ON public.employee_leaves;
CREATE POLICY "emp_leaves_select" ON public.employee_leaves
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_leaves_self_insert" ON public.employee_leaves;
CREATE POLICY "emp_leaves_self_insert" ON public.employee_leaves
  FOR INSERT WITH CHECK (employee_id = auth.uid() AND public.is_staff_or_above() AND status = 'pending');
DROP POLICY IF EXISTS "emp_leaves_admin_all" ON public.employee_leaves;
CREATE POLICY "emp_leaves_admin_all" ON public.employee_leaves
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- Holidays: all staff read published; admin full control
DROP POLICY IF EXISTS "emp_holidays_select" ON public.employee_holidays;
CREATE POLICY "emp_holidays_select" ON public.employee_holidays
  FOR SELECT USING ((is_published = true AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_holidays_admin_all" ON public.employee_holidays;
CREATE POLICY "emp_holidays_admin_all" ON public.employee_holidays
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- Salary Slips: employee reads own ONLY; admin full control
DROP POLICY IF EXISTS "emp_salary_select" ON public.employee_salary_slips;
CREATE POLICY "emp_salary_select" ON public.employee_salary_slips
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_salary_admin_all" ON public.employee_salary_slips;
CREATE POLICY "emp_salary_admin_all" ON public.employee_salary_slips
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- Onboarding: employee reads/creates/updates own (cannot self-verify); admin full control
DROP POLICY IF EXISTS "emp_onboarding_select" ON public.employee_onboarding;
CREATE POLICY "emp_onboarding_select" ON public.employee_onboarding
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_onboarding_self_insert" ON public.employee_onboarding;
CREATE POLICY "emp_onboarding_self_insert" ON public.employee_onboarding
  FOR INSERT WITH CHECK (employee_id = auth.uid() AND public.is_staff_or_above() AND verification_status = 'pending');
DROP POLICY IF EXISTS "emp_onboarding_self_update" ON public.employee_onboarding;
CREATE POLICY "emp_onboarding_self_update" ON public.employee_onboarding
  FOR UPDATE USING (employee_id = auth.uid() AND public.is_staff_or_above())
  WITH CHECK (employee_id = auth.uid() AND public.is_staff_or_above() AND verification_status = 'pending');
DROP POLICY IF EXISTS "emp_onboarding_admin_all" ON public.employee_onboarding;
CREATE POLICY "emp_onboarding_admin_all" ON public.employee_onboarding
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- Travel Plans: employee reads own & inserts pending; admin full control
DROP POLICY IF EXISTS "emp_travel_select" ON public.employee_travel_plans;
CREATE POLICY "emp_travel_select" ON public.employee_travel_plans
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_travel_self_insert" ON public.employee_travel_plans;
CREATE POLICY "emp_travel_self_insert" ON public.employee_travel_plans
  FOR INSERT WITH CHECK (employee_id = auth.uid() AND public.is_staff_or_above() AND status = 'pending');
DROP POLICY IF EXISTS "emp_travel_admin_all" ON public.employee_travel_plans;
CREATE POLICY "emp_travel_admin_all" ON public.employee_travel_plans
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- Documents: employee reads own & uploads pending; admin full control
DROP POLICY IF EXISTS "emp_docs_select" ON public.employee_documents;
CREATE POLICY "emp_docs_select" ON public.employee_documents
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_docs_self_insert" ON public.employee_documents;
CREATE POLICY "emp_docs_self_insert" ON public.employee_documents
  FOR INSERT WITH CHECK (employee_id = auth.uid() AND public.is_staff_or_above() AND verification_status = 'pending');
DROP POLICY IF EXISTS "emp_docs_admin_all" ON public.employee_documents;
CREATE POLICY "emp_docs_admin_all" ON public.employee_documents
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- DPR: employee reads own & submits; admin full control
DROP POLICY IF EXISTS "emp_dprs_select" ON public.employee_dprs;
CREATE POLICY "emp_dprs_select" ON public.employee_dprs
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_dprs_self_insert" ON public.employee_dprs;
CREATE POLICY "emp_dprs_self_insert" ON public.employee_dprs
  FOR INSERT WITH CHECK (employee_id = auth.uid() AND public.is_staff_or_above() AND status = 'submitted');
DROP POLICY IF EXISTS "emp_dprs_admin_all" ON public.employee_dprs;
CREATE POLICY "emp_dprs_admin_all" ON public.employee_dprs
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- TA Claims: employee reads own & submits pending; admin full control
DROP POLICY IF EXISTS "emp_ta_select" ON public.employee_ta_claims;
CREATE POLICY "emp_ta_select" ON public.employee_ta_claims
  FOR SELECT USING ((employee_id = auth.uid() AND public.is_staff_or_above()) OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_ta_self_insert" ON public.employee_ta_claims;
CREATE POLICY "emp_ta_self_insert" ON public.employee_ta_claims
  FOR INSERT WITH CHECK (
    employee_id = auth.uid()
    AND public.is_staff_or_above()
    AND approval_status = 'pending'
    AND payment_status = 'pending'
  );
DROP POLICY IF EXISTS "emp_ta_admin_all" ON public.employee_ta_claims;
CREATE POLICY "emp_ta_admin_all" ON public.employee_ta_claims
  FOR ALL USING (public.is_admin_or_above()) WITH CHECK (public.is_admin_or_above());

-- Notifications: recipient reads & marks own as read; admin inserts
DROP POLICY IF EXISTS "emp_notif_select" ON public.employee_notifications;
CREATE POLICY "emp_notif_select" ON public.employee_notifications
  FOR SELECT USING (recipient_id = auth.uid() OR public.is_admin_or_above());
DROP POLICY IF EXISTS "emp_notif_update_read" ON public.employee_notifications;
CREATE POLICY "emp_notif_update_read" ON public.employee_notifications
  FOR UPDATE USING (recipient_id = auth.uid()) WITH CHECK (recipient_id = auth.uid());
DROP POLICY IF EXISTS "emp_notif_admin_insert" ON public.employee_notifications;
CREATE POLICY "emp_notif_admin_insert" ON public.employee_notifications
  FOR INSERT WITH CHECK (public.is_admin_or_above());

-- ---------- 14. SCOPED PRIVATE-DOCUMENTS STORAGE FOR EMPLOYEES ----------
DROP POLICY IF EXISTS "private_docs_employee_own_insert" ON storage.objects;
CREATE POLICY "private_docs_employee_own_insert" ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'private-documents'
    AND public.is_staff_or_above()
    AND (storage.foldername(name))[1] = 'employees'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp', 'pdf')
  );

DROP POLICY IF EXISTS "private_docs_employee_own_read" ON storage.objects;
CREATE POLICY "private_docs_employee_own_read" ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'private-documents'
    AND public.is_staff_or_above()
    AND (storage.foldername(name))[1] = 'employees'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- ---------- 15. SAFE PUBLIC QR VERIFICATION RPC (NO SENSITIVE DATA) ----------
CREATE OR REPLACE FUNCTION public.verify_employee_by_code(emp_code TEXT)
RETURNS TABLE (
  employee_code TEXT,
  full_name TEXT,
  designation TEXT,
  department TEXT,
  role public.user_role,
  joining_date DATE,
  avatar_url TEXT,
  is_active BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.employee_code,
    p.full_name,
    COALESCE(p.designation, ''),
    COALESCE(p.department, ''),
    p.role,
    p.joining_date,
    COALESCE(p.avatar_url, ''),
    p.is_active
  FROM public.profiles p
  WHERE upper(trim(COALESCE(p.employee_code, ''))) = upper(trim(emp_code))
    AND p.role IN ('super_admin', 'admin', 'staff', 'teacher')
    AND length(trim(emp_code)) >= 3
  LIMIT 1;
$$;

-- ---------- 16. REALTIME PUBLICATION (MULTI-DEVICE SYNC) ----------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'employee_attendance', 'employee_leave_balances', 'employee_leaves',
      'employee_holidays', 'employee_salary_slips', 'employee_onboarding',
      'employee_travel_plans', 'employee_documents', 'employee_dprs',
      'employee_ta_claims', 'employee_notifications'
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
