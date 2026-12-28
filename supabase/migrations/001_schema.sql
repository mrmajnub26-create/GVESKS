-- ============================================================================
-- GVESKS.in — Gramin Vikash Evam Samaj Kalyan Samiti Bundu
-- Migration 001: Complete Relational Schema, Enums, Triggers & Indexes
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------- ENUMS ----------
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('super_admin', 'admin', 'staff', 'teacher', 'student');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.application_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.student_status AS ENUM ('active', 'completed', 'inactive', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.attendance_status AS ENUM ('present', 'absent', 'late', 'leave');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.fee_status AS ENUM ('paid', 'partial', 'pending');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.verification_status AS ENUM ('approved', 'pending', 'revoked');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.message_status AS ENUM ('new', 'read', 'replied', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.gallery_media_type AS ENUM ('photo', 'video_file', 'video_link');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.album_category AS ENUM ('events', 'training', 'activities');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- UPDATED_AT TRIGGER HELPER ----------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------- IDENTITY & AUDIT ----------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT DEFAULT '',
  role public.user_role NOT NULL DEFAULT 'student',
  designation TEXT DEFAULT '',
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  avatar_url TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Anti-lockout guard: prevent deleting or demoting the last active super_admin
CREATE OR REPLACE FUNCTION public.prevent_last_super_admin_loss()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  remaining_count INTEGER;
BEGIN
  IF (TG_OP = 'DELETE' AND OLD.role = 'super_admin' AND OLD.is_active = true) OR
     (TG_OP = 'UPDATE' AND OLD.role = 'super_admin' AND OLD.is_active = true AND
      (NEW.role <> 'super_admin' OR NEW.is_active = false)) THEN
    SELECT COUNT(*) INTO remaining_count
    FROM public.profiles
    WHERE role = 'super_admin'
      AND is_active = true
      AND id <> OLD.id;

    IF remaining_count = 0 THEN
      RAISE EXCEPTION 'Cannot remove, deactivate, or demote the last active Super Admin account.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_anti_lockout ON public.profiles;
CREATE TRIGGER trg_profiles_anti_lockout
  BEFORE UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_last_super_admin_loss();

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

-- ---------- CMS & SITE SETTINGS ----------
CREATE TABLE IF NOT EXISTS public.site_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  org_name TEXT NOT NULL DEFAULT 'Gramin Vikash Evam Samaj Kalyan Samiti Bundu',
  short_name TEXT NOT NULL DEFAULT 'GVESKS Bundu',
  tagline TEXT NOT NULL DEFAULT '[Editable tagline — update in Admin Dashboard]',
  domain TEXT NOT NULL DEFAULT 'GVESKS.in',
  registration_no_display TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '/images/emblem-logo.jpg',
  favicon_url TEXT NOT NULL DEFAULT '/images/emblem-logo.jpg',
  hero_banner_url TEXT NOT NULL DEFAULT '/images/hero-banner.jpg',
  hero_title TEXT NOT NULL DEFAULT 'Gramin Vikash Evam Samaj Kalyan Samiti Bundu',
  hero_subtitle TEXT NOT NULL DEFAULT 'Dedicated to education, skill training, and community welfare in Bundu, Jharkhand. [Edit this subtitle anytime from Website Settings.]',
  welcome_heading TEXT NOT NULL DEFAULT 'Welcome to Our Organization',
  welcome_body TEXT NOT NULL DEFAULT '[Editable welcome message — share your organization''s goals, community values, and commitment to empowering learners in Bundu, Jharkhand.]',
  phone TEXT NOT NULL DEFAULT '6201687379',
  whatsapp_number TEXT NOT NULL DEFAULT '916201687379',
  email_placeholder TEXT NOT NULL DEFAULT '',
  address_placeholder TEXT NOT NULL DEFAULT 'Bundu, Jharkhand, India [Full street address editable in Admin Settings]',
  city_state TEXT NOT NULL DEFAULT 'Bundu, Jharkhand, India',
  maps_embed_url TEXT NOT NULL DEFAULT '',
  social_links JSONB NOT NULL DEFAULT '{"facebook":"","instagram":"","youtube":"","twitter":""}'::jsonb,
  seo_title TEXT NOT NULL DEFAULT 'Gramin Vikash Evam Samaj Kalyan Samiti Bundu | GVESKS.in',
  seo_description TEXT NOT NULL DEFAULT 'Official website for Gramin Vikash Evam Samaj Kalyan Samiti Bundu, Jharkhand. Explore courses, online admissions, notices, results, and certificate verification.',
  gsc_verification_code TEXT NOT NULL DEFAULT '',
  enabled_modules JSONB NOT NULL DEFAULT '{"attendance":true,"fees":true,"certificates":true,"results":true,"video_gallery":true,"testimonials":true,"spam_honeypot":true}'::jsonb,
  upload_limits JSONB NOT NULL DEFAULT '{"max_photo_mb":2,"max_document_mb":5,"max_video_mb":25}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.page_contents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  hero_image_url TEXT DEFAULT '',
  sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_title TEXT DEFAULT '',
  seo_description TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  designation TEXT NOT NULL,
  bio TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  pdf_url TEXT DEFAULT '',
  publish_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.news_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT DEFAULT '',
  category TEXT DEFAULT 'Announcement',
  published_at DATE NOT NULL DEFAULT CURRENT_DATE,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  event_date DATE NOT NULL DEFAULT CURRENT_DATE,
  location TEXT DEFAULT 'Bundu, Jharkhand',
  summary TEXT DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gallery_albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category public.album_category NOT NULL DEFAULT 'activities',
  description TEXT DEFAULT '',
  cover_url TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID REFERENCES public.gallery_albums(id) ON DELETE CASCADE,
  media_type public.gallery_media_type NOT NULL DEFAULT 'photo',
  media_url TEXT NOT NULL,
  thumbnail_url TEXT DEFAULT '',
  caption TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_name TEXT NOT NULL,
  course_label TEXT DEFAULT '',
  quote TEXT NOT NULL,
  photo_url TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT DEFAULT '',
  subject TEXT DEFAULT '',
  message TEXT NOT NULL,
  status public.message_status NOT NULL DEFAULT 'new',
  admin_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_path TEXT NOT NULL,
  referrer TEXT DEFAULT '',
  device_type TEXT DEFAULT 'desktop',
  session_hash TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- INSTITUTE MANAGEMENT ----------
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  short_description TEXT DEFAULT '',
  description TEXT DEFAULT '',
  duration TEXT DEFAULT '',
  eligibility TEXT DEFAULT '',
  syllabus JSONB NOT NULL DEFAULT '[]'::jsonb,
  fees_amount NUMERIC(12,2),
  fees_note TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS public.application_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.student_reg_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.receipt_seq START 1;

CREATE TABLE IF NOT EXISTS public.admission_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_no TEXT NOT NULL UNIQUE DEFAULT (
    'GV-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.application_seq')::text, 4, '0')
  ),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  father_name TEXT NOT NULL,
  mother_name TEXT NOT NULL,
  dob DATE NOT NULL,
  gender TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT DEFAULT '',
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Jharkhand',
  qualification TEXT NOT NULL,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  course_title_snapshot TEXT DEFAULT '',
  photo_path TEXT DEFAULT '',
  document_path TEXT DEFAULT '',
  status public.application_status NOT NULL DEFAULT 'pending',
  remarks TEXT DEFAULT '',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  registration_no TEXT NOT NULL UNIQUE DEFAULT (
    'GVREG-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.student_reg_seq')::text, 4, '0')
  ),
  student_id_code TEXT NOT NULL UNIQUE DEFAULT (
    'SID-' || lpad(floor(random() * 900000 + 100000)::text, 6, '0')
  ),
  application_id UUID REFERENCES public.admission_applications(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  father_name TEXT DEFAULT '',
  mother_name TEXT DEFAULT '',
  dob DATE,
  gender TEXT DEFAULT '',
  mobile TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  district TEXT DEFAULT '',
  state TEXT DEFAULT 'Jharkhand',
  qualification TEXT DEFAULT '',
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
  photo_path TEXT DEFAULT '',
  status public.student_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  attendance_date DATE NOT NULL,
  status public.attendance_status NOT NULL DEFAULT 'present',
  remarks TEXT DEFAULT '',
  marked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, attendance_date)
);

CREATE TABLE IF NOT EXISTS public.fee_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  receipt_no TEXT NOT NULL UNIQUE DEFAULT (
    'RCP-' || to_char(CURRENT_DATE, 'YYYY') || '-' || lpad(nextval('public.receipt_seq')::text, 5, '0')
  ),
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_mode TEXT DEFAULT 'Cash',
  status public.fee_status NOT NULL DEFAULT 'pending',
  notes TEXT DEFAULT '',
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  registration_no TEXT NOT NULL,
  student_name_snapshot TEXT NOT NULL,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  course_name_snapshot TEXT DEFAULT '',
  exam_title TEXT NOT NULL,
  exam_date DATE,
  marks_summary JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_obtained NUMERIC(8,2),
  total_max NUMERIC(8,2),
  grade_or_status TEXT DEFAULT '',
  result_pdf_path TEXT DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_no TEXT NOT NULL UNIQUE,
  student_id UUID REFERENCES public.students(id) ON DELETE SET NULL,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  student_name_snapshot TEXT NOT NULL,
  course_name_snapshot TEXT NOT NULL,
  issue_date DATE,
  grade_or_remarks TEXT DEFAULT '',
  certificate_pdf_path TEXT DEFAULT '',
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- INDEXES ----------
CREATE INDEX IF NOT EXISTS idx_notices_pub_pin ON public.notices (is_published, is_pinned DESC, publish_date DESC);
CREATE INDEX IF NOT EXISTS idx_courses_pub ON public.courses (is_published, display_order);
CREATE INDEX IF NOT EXISTS idx_admissions_status ON public.admission_applications (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admissions_app_no ON public.admission_applications (application_no);
CREATE INDEX IF NOT EXISTS idx_students_reg_no ON public.students (registration_no);
CREATE INDEX IF NOT EXISTS idx_students_course ON public.students (course_id, status);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance_records (attendance_date DESC, course_id);
CREATE INDEX IF NOT EXISTS idx_fees_student ON public.fee_records (student_id, payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_results_reg ON public.results (registration_no, is_published);
CREATE INDEX IF NOT EXISTS idx_certificates_no ON public.certificates (certificate_no, verification_status);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.admin_activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON public.analytics_events (created_at DESC);

-- ---------- ATTACH UPDATED_AT TRIGGERS ----------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'site_settings', 'page_contents', 'team_members', 'notices',
    'news_posts', 'events', 'gallery_albums', 'gallery_items', 'testimonials',
    'faqs', 'contact_messages', 'courses', 'admission_applications', 'students',
    'attendance_records', 'fee_records', 'results', 'certificates'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', t, t);
  END LOOP;
END $$;
