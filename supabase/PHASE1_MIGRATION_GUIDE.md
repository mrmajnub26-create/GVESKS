# Phase 1 Stability Fixes — Migration 006 & Database Backup Guide

> **Safety Summary:** Migration [`006_phase1_sync_and_integrity.sql`](./migrations/006_phase1_sync_and_integrity.sql) is **idempotent and non-destructive**. It contains **zero** `DROP TABLE`, `TRUNCATE`, or `DELETE FROM` statements and preserves all existing student, staff, admin, and Primary Super Admin records, roles, and anti-lockout triggers.

---

## 1. Mandatory Pre-Migration Backup (Before Running SQL)

1. **Supabase Dashboard Backup:** Open **Supabase → Database → Backups** and create/confirm a recent backup snapshot.
2. **Application JSON Snapshot:** Log in as **Super Admin** on `/admin` → **Backup & Restore → Download Backup** and save the `.json` file safely offline.
3. **Record Current Row Counts:** In **Supabase → SQL Editor**, run this read-only query and save the output:

```sql
SELECT 'profiles' AS table_name, COUNT(*) FROM public.profiles
UNION ALL SELECT 'students', COUNT(*) FROM public.students
UNION ALL SELECT 'admission_applications', COUNT(*) FROM public.admission_applications
UNION ALL SELECT 'attendance_records', COUNT(*) FROM public.attendance_records
UNION ALL SELECT 'fee_records', COUNT(*) FROM public.fee_records
UNION ALL SELECT 'results', COUNT(*) FROM public.results
UNION ALL SELECT 'certificates', COUNT(*) FROM public.certificates
UNION ALL SELECT 'courses', COUNT(*) FROM public.courses
UNION ALL SELECT 'notices', COUNT(*) FROM public.notices;
```

4. **Confirm Active Security Triggers (read-only):**

```sql
SELECT tgname FROM pg_trigger
WHERE tgrelid = 'public.profiles'::regclass
  AND NOT tgisinternal;
```
Expected triggers: `trg_profiles_anti_lockout` and `trg_profiles_protect_privileges`.

---

## 2. Applying Migrations (Safe Order)

1. Confirm `005_protect_profile_privileges.sql` has already been executed in **Supabase → SQL Editor**.
2. Copy and execute [`supabase/migrations/006_phase1_sync_and_integrity.sql`](./migrations/006_phase1_sync_and_integrity.sql).
3. What Migration 006 changes:
   - Ensures `public.admin_activity_logs` is append-only (no `UPDATE`/`DELETE` policies) with an entity/date index.
   - Makes `admission_applications.dob` nullable with a valid-date check (`1900-01-01` to `CURRENT_DATE`) so empty/legacy values do not crash inserts while app validation enforces valid `YYYY-MM-DD` DOB on the admission form.
   - Adds partial unique index `idx_students_unique_application_id` to prevent duplicate enrollments if two admin phones approve the same admission simultaneously (safely skips with a notice if duplicate rows already exist — never deletes data).
   - Configures scoped `private-documents` Storage policies:
     - Public/authenticated applicants: **INSERT-only** under `admissions/...` with allowed extensions (`jpg`, `jpeg`, `png`, `webp`, `pdf`). No read/list/overwrite/delete.
     - Authorized Admin/Staff: read via short-lived signed URLs.
     - Students: read **only** files inside their own `students/<student_id>/` folder.
     - Delete: **Super Admin only**.
   - Adds core tables to `supabase_realtime` publication (if enabled) for multi-device admin synchronization.

---

## 3. Post-Migration Verification Checklist

1. Re-run the row-count query from Section 1 and confirm **every table count is identical**.
2. Confirm `trg_profiles_anti_lockout` and `trg_profiles_protect_privileges` are still listed.
3. Verify on **2 admin devices**:
   - Edit/create a Notice or Student on Device A → appears on Device B via Realtime/polling or **Sync Now**.
   - Check **Admin Activity Logs** shows the real signed-in actor name and role.
   - Test **Admission Form** photo/document upload → open via **View Photo / View Document** signed URL in Admin.
   - Test **Backup & Restore** only as active `admin` / `super_admin` (confirm non-destructive upsert and preserved roles).

---

## 4. Explicit Scope Boundaries

- `android/` folder, signing configuration, and `.github/workflows/build-android-apk.yml` are **untouched** in this branch.
- Production hosting config (`netlify.toml`, `next.config.ts`) is **untouched** in this branch.
- No `SUPABASE_SERVICE_ROLE_KEY` or secret is added or exposed in client code.
- **Do not merge to `main`** until PR checks and manual migration verification are complete.
