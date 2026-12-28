-- Stops users from giving themselves permissions or re-activating their own account.
-- Safe to run more than once. Does not change or delete any existing data.
CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND (NEW.role IS DISTINCT FROM OLD.role
       OR NEW.permissions IS DISTINCT FROM OLD.permissions
       OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND NOT public.is_super_admin()
     AND EXISTS (SELECT 1 FROM public.profiles WHERE role = 'super_admin' AND is_active = true)
  THEN
    RAISE EXCEPTION 'Only a Super Admin can change role, permissions or account status.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_privileges ON public.profiles;
CREATE TRIGGER trg_profiles_protect_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileges();
