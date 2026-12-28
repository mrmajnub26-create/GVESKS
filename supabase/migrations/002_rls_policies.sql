-- ============================================================================
-- GVESKS.in — Migration 002: Row Level Security (RLS) & Safe Public RPCs
-- Strictly enforces role-based access and self-only student privacy.
-- ============================================================================

-- ---------- ROLE HELPER FUNCTIONS ----------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles
  WHERE id = auth.uid() AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'super_admin', false);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_above()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('super_admin', 'admin'), false);
$$;

CREATE OR REPLACE FUNCTION public.is_staff_or_above()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('super_admin', 'admin', 'staff', 'teacher'), false);
$$;

CREATE OR REPLACE FUNCTION public.has_permission(perm_key TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT (role IN ('super_admin', 'admin'))
        OR COALESCE((permissions ->> perm_key)::boolean, false)
    FROM public.profiles
    WHERE id = auth.uid() AND is_active = true
  ), false);
$$;

-- ---------- ENABLE RLS ON EVERY TABLE ----------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_contents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

-- ---------- PROFILES ----------
CREATE POLICY "profiles_select_self" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin_or_above());
CREATE POLICY "profiles_update_self_safe" ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()));
CREATE POLICY "profiles_super_admin_all" ON public.profiles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ---------- ACTIVITY LOGS (Append via server/admin; Super Admin / Admin read) ----------
CREATE POLICY "logs_read_admin" ON public.admin_activity_logs
  FOR SELECT USING (public.is_admin_or_above());
CREATE POLICY "logs_insert_staff" ON public.admin_activity_logs
  FOR INSERT WITH CHECK (public.is_staff_or_above());

-- ---------- PUBLIC READ / ADMIN WRITE CMS TABLES ----------
CREATE POLICY "settings_public_read" ON public.site_settings
  FOR SELECT USING (true);
CREATE POLICY "settings_super_admin_write" ON public.site_settings
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "pages_public_read" ON public.page_contents
  FOR SELECT USING (is_published = true OR public.is_admin_or_above());
CREATE POLICY "pages_admin_write" ON public.page_contents
  FOR ALL USING (public.has_permission('manage_cms')) WITH CHECK (public.has_permission('manage_cms'));

CREATE POLICY "team_public_read" ON public.team_members
  FOR SELECT USING (is_published = true OR public.is_admin_or_above());
CREATE POLICY "team_admin_write" ON public.team_members
  FOR ALL USING (public.has_permission('manage_cms')) WITH CHECK (public.has_permission('manage_cms'));

CREATE POLICY "notices_public_read" ON public.notices
  FOR SELECT USING (is_published = true OR public.is_staff_or_above());
CREATE POLICY "notices_write" ON public.notices
  FOR ALL USING (public.has_permission('manage_notices')) WITH CHECK (public.has_permission('manage_notices'));

CREATE POLICY "news_public_read" ON public.news_posts
  FOR SELECT USING (is_published = true OR public.is_staff_or_above());
CREATE POLICY "news_write" ON public.news_posts
  FOR ALL USING (public.has_permission('manage_news')) WITH CHECK (public.has_permission('manage_news'));

CREATE POLICY "events_public_read" ON public.events
  FOR SELECT USING (is_published = true OR public.is_staff_or_above());
CREATE POLICY "events_write" ON public.events
  FOR ALL USING (public.has_permission('manage_news')) WITH CHECK (public.has_permission('manage_news'));

CREATE POLICY "albums_public_read" ON public.gallery_albums
  FOR SELECT USING (is_published = true OR public.is_staff_or_above());
CREATE POLICY "albums_write" ON public.gallery_albums
  FOR ALL USING (public.has_permission('manage_gallery')) WITH CHECK (public.has_permission('manage_gallery'));

CREATE POLICY "gallery_items_public_read" ON public.gallery_items
  FOR SELECT USING (is_published = true OR public.is_staff_or_above());
CREATE POLICY "gallery_items_write" ON public.gallery_items
  FOR ALL USING (public.has_permission('manage_gallery')) WITH CHECK (public.has_permission('manage_gallery'));

CREATE POLICY "testimonials_public_read" ON public.testimonials
  FOR SELECT USING (is_published = true OR public.is_admin_or_above());
CREATE POLICY "testimonials_write" ON public.testimonials
  FOR ALL USING (public.has_permission('manage_cms')) WITH CHECK (public.has_permission('manage_cms'));

CREATE POLICY "faqs_public_read" ON public.faqs
  FOR SELECT USING (is_published = true OR public.is_admin_or_above());
CREATE POLICY "faqs_write" ON public.faqs
  FOR ALL USING (public.has_permission('manage_cms')) WITH CHECK (public.has_permission('manage_cms'));

CREATE POLICY "courses_public_read" ON public.courses
  FOR SELECT USING (is_published = true OR public.is_staff_or_above());
CREATE POLICY "courses_write" ON public.courses
  FOR ALL USING (public.has_permission('manage_courses')) WITH CHECK (public.has_permission('manage_courses'));

-- ---------- CONTACT MESSAGES ----------
CREATE POLICY "contact_public_insert" ON public.contact_messages
  FOR INSERT WITH CHECK (true);
CREATE POLICY "contact_admin_read_write" ON public.contact_messages
  FOR SELECT USING (public.has_permission('manage_messages'));
CREATE POLICY "contact_admin_update" ON public.contact_messages
  FOR UPDATE USING (public.has_permission('manage_messages')) WITH CHECK (public.has_permission('manage_messages'));
CREATE POLICY "contact_admin_delete" ON public.contact_messages
  FOR DELETE USING (public.is_admin_or_above());

-- ---------- ANALYTICS ----------
CREATE POLICY "analytics_insert_anon" ON public.analytics_events
  FOR INSERT WITH CHECK (true);
CREATE POLICY "analytics_read_admin" ON public.analytics_events
  FOR SELECT USING (public.is_admin_or_above());

-- ---------- ADMISSION APPLICATIONS ----------
CREATE POLICY "admissions_public_insert" ON public.admission_applications
  FOR INSERT WITH CHECK (status = 'pending');
CREATE POLICY "admissions_read_own_or_admin" ON public.admission_applications
  FOR SELECT USING (user_id = auth.uid() OR public.has_permission('manage_admissions'));
CREATE POLICY "admissions_admin_update" ON public.admission_applications
  FOR UPDATE USING (public.has_permission('manage_admissions')) WITH CHECK (public.has_permission('manage_admissions'));
CREATE POLICY "admissions_admin_delete" ON public.admission_applications
  FOR DELETE USING (public.is_admin_or_above());

-- ---------- STUDENTS (STRICT SELF-ONLY ISOLATION) ----------
CREATE POLICY "students_read_own_or_staff" ON public.students
  FOR SELECT USING (user_id = auth.uid() OR public.has_permission('manage_students') OR public.is_admin_or_above());
CREATE POLICY "students_self_update_contact" ON public.students
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND registration_no = (SELECT s.registration_no FROM public.students s WHERE s.id = students.id)
    AND status = (SELECT s.status FROM public.students s WHERE s.id = students.id)
  );
CREATE POLICY "students_admin_manage" ON public.students
  FOR ALL USING (public.has_permission('manage_students') OR public.is_admin_or_above())
  WITH CHECK (public.has_permission('manage_students') OR public.is_admin_or_above());

-- ---------- ATTENDANCE ----------
CREATE POLICY "attendance_read_own_or_staff" ON public.attendance_records
  FOR SELECT USING (
    student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())
    OR public.has_permission('manage_attendance')
    OR public.current_user_role() = 'teacher'
  );
CREATE POLICY "attendance_write_teacher_admin" ON public.attendance_records
  FOR ALL USING (public.has_permission('manage_attendance') OR public.current_user_role() = 'teacher')
  WITH CHECK (public.has_permission('manage_attendance') OR public.current_user_role() = 'teacher');

-- ---------- FEES ----------
CREATE POLICY "fees_read_own_or_admin" ON public.fee_records
  FOR SELECT USING (
    student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid())
    OR public.has_permission('manage_fees')
  );
CREATE POLICY "fees_write_admin" ON public.fee_records
  FOR ALL USING (public.has_permission('manage_fees')) WITH CHECK (public.has_permission('manage_fees'));

-- ---------- RESULTS ----------
CREATE POLICY "results_read_own_or_admin" ON public.results
  FOR SELECT USING (
    (is_published = true AND student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()))
    OR public.has_permission('manage_results')
  );
CREATE POLICY "results_write_admin" ON public.results
  FOR ALL USING (public.has_permission('manage_results')) WITH CHECK (public.has_permission('manage_results'));

-- ---------- CERTIFICATES ----------
CREATE POLICY "certificates_read_own_or_admin" ON public.certificates
  FOR SELECT USING (
    (verification_status = 'approved' AND student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()))
    OR public.has_permission('manage_certificates')
  );
CREATE POLICY "certificates_write_admin" ON public.certificates
  FOR ALL USING (public.has_permission('manage_certificates')) WITH CHECK (public.has_permission('manage_certificates'));

-- ---------- SAFE PUBLIC VERIFICATION RPCs (No Bulk Enumeration) ----------
CREATE OR REPLACE FUNCTION public.verify_certificate_by_number(cert_no TEXT)
RETURNS TABLE (
  certificate_no TEXT,
  student_name TEXT,
  course_name TEXT,
  issue_date DATE,
  grade_or_remarks TEXT,
  verification_status public.verification_status
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.certificate_no, c.student_name_snapshot, c.course_name_snapshot, c.issue_date, c.grade_or_remarks, c.verification_status
  FROM public.certificates c
  WHERE upper(trim(c.certificate_no)) = upper(trim(cert_no))
    AND c.verification_status = 'approved'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.track_admission_application(app_no TEXT, contact_mobile TEXT)
RETURNS TABLE (
  application_no TEXT,
  full_name TEXT,
  course_title TEXT,
  status public.application_status,
  remarks TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.application_no, a.full_name, COALESCE(a.course_title_snapshot, ''), a.status, a.remarks, a.created_at, a.reviewed_at
  FROM public.admission_applications a
  WHERE upper(trim(a.application_no)) = upper(trim(app_no))
    AND regexp_replace(a.mobile, '\D', '', 'g') = regexp_replace(contact_mobile, '\D', '', 'g')
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.lookup_published_results(search_query TEXT)
RETURNS TABLE (
  id UUID,
  registration_no TEXT,
  student_name TEXT,
  course_name TEXT,
  exam_title TEXT,
  exam_date DATE,
  marks_summary JSONB,
  total_obtained NUMERIC,
  total_max NUMERIC,
  grade_or_status TEXT,
  result_pdf_path TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.id, r.registration_no, r.student_name_snapshot, r.course_name_snapshot, r.exam_title, r.exam_date, r.marks_summary, r.total_obtained, r.total_max, r.grade_or_status, r.result_pdf_path
  FROM public.results r
  WHERE r.is_published = true
    AND length(trim(search_query)) >= 3
    AND (
      upper(r.registration_no) = upper(trim(search_query))
      OR r.student_name_snapshot ILIKE ('%' || trim(search_query) || '%')
    )
  ORDER BY r.exam_date DESC NULLS LAST
  LIMIT 20;
$$;
