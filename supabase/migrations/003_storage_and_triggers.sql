-- ============================================================================
-- GVESKS.in — Migration 003: Storage Buckets & Auth Signup Trigger
-- ============================================================================

-- Public media bucket (logos, banners, course photos, gallery, published notice PDFs)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'public-media',
  'public-media',
  true,
  26214400,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4', 'video/webm']
)
ON CONFLICT (id) DO NOTHING;

-- Private documents bucket (student photos, admission docs, certificates, result PDFs, backups)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'private-documents',
  'private-documents',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/json']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
DROP POLICY IF EXISTS "public_media_read" ON storage.objects;
CREATE POLICY "public_media_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'public-media');

DROP POLICY IF EXISTS "public_media_staff_write" ON storage.objects;
CREATE POLICY "public_media_staff_write" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'public-media' AND public.is_staff_or_above());

DROP POLICY IF EXISTS "public_media_admin_delete" ON storage.objects;
CREATE POLICY "public_media_admin_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'public-media' AND public.is_admin_or_above());

DROP POLICY IF EXISTS "private_docs_admin_read" ON storage.objects;
CREATE POLICY "private_docs_admin_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'private-documents' AND public.is_admin_or_above());

DROP POLICY IF EXISTS "private_docs_admin_write" ON storage.objects;
CREATE POLICY "private_docs_admin_write" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'private-documents' AND public.is_admin_or_above());

DROP POLICY IF EXISTS "private_docs_admin_delete" ON storage.objects;
CREATE POLICY "private_docs_admin_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'private-documents' AND public.is_super_admin());

-- Auto-create profile row with lowest privilege ('student') on auth signup.
-- Super Admin promotion MUST only be performed via SQL bootstrap or an existing Super Admin server route.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'student',
    true
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
