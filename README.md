# Gramin Vikash Evam Samaj Kalyan Samiti Bundu (`GVESKS.in`)

Complete modern website and Institute Management System built with **Next.js (App Router, TypeScript)**, **Tailwind CSS v4**, **Supabase (PostgreSQL, Auth, Storage, RLS)**, and **Netlify**.

## What Is Included

- **23 Public Website Pages**: Home, About Us, History, Mission & Vision, Objectives, Chairman/Director Message, Our Team, Courses, Course Details, Online Admission (+ Status Tracker), Student Registration, Notice Board, Latest News, Events & Activities, Photo Gallery, Video Gallery, Student Testimonials, Results (PDF Download), Certificate Verification, Contact Us, FAQs, Privacy Policy, and Terms & Conditions.
- **Super Admin Dashboard (`/admin`) — 22 Modules**: Overview KPIs, Admission Review (All/Pending/Approved/Rejected + Auto-Enroll), Course Management, Student Management (CSV & PDF Export), Staff & Role Management (Anti-Lockout Guard), Notice Management, News & Events, Gallery Management, Result Management (PDF), Certificate Management, Attendance Management, Fee Management (PDF Receipts), Contact Messages Inbox, Website Settings (Logo, Org Name, Hero, Contact, Maps, Social, SEO/GSC), Public Page Content Editor, Team/Testimonials/FAQs, Backup & Restore (JSON), Admin Activity Logs, and Security Settings & Analytics.
- **Student Login Portal (`/student/login` & `/student`)**: Strictly self-only view of profile, permitted contact updates, attendance summary, published result PDFs, fee receipt PDFs, and verified certificates.
- **SEO & Google Search Readiness**: `sitemap.xml`, `robots.txt`, OpenGraph metadata, verified-only JSON-LD `EducationalOrganization` schema, editable Google Search Console verification field.
- **Database Security (`supabase/migrations/`)**:
  - `001_schema.sql` — 21 relational tables, enums, sequences, indexes, `updated_at` triggers, and last-Super-Admin anti-lockout trigger.
  - `002_rls_policies.sql` — Strict Row Level Security (RLS) across every table + safe public lookup RPCs.
  - `003_storage_and_triggers.sql` — `public-media` and `private-documents` storage buckets + safe signup trigger assigning lowest-privilege `student` role.
  - `004_seed_placeholders.sql` — Verified-only starter row + editable placeholders (zero invented registration numbers, affiliations, addresses, courses, staff, results, or certificates).

## Owner-Controlled Production Setup (You Own 100%)

1. **GitHub** (your personal account)
   - Create a private repository (e.g., `gvesks-website`) and push this folder.
2. **Supabase** (your personal account)
   - Create a free-tier project at [supabase.com](https://supabase.com).
   - Open **SQL Editor** and run migrations `001` → `002` → `003` → `004` in order.
   - Copy **Project URL**, **anon public key**, and **service_role key** (keep `service_role` strictly server-side).
3. **Bootstrap Your Super Admin Account**
   - Sign up via Supabase Auth (or `/register`) with your own personal email.
   - Run in Supabase SQL Editor:
     ```sql
     UPDATE public.profiles
     SET role = 'super_admin', is_active = true
     WHERE lower(email) = lower('YOUR_PERSONAL_EMAIL@example.com');
     ```
4. **Netlify** (your personal account)
   - Import your GitHub repository into Netlify (`netlify.toml` is preconfigured).
   - Set environment variables from `.env.example`:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `NEXT_PUBLIC_SITE_URL` (e.g., `https://GVESKS.in`)
     - `SUPABASE_SERVICE_ROLE_KEY` (Server-only secret!)
5. **Custom Domain & Google Search Console**
   - Connect your own registered `GVESKS.in` domain in Netlify DNS settings and enable HTTPS.
   - Paste your Google Search Console verification code in **Admin → Website Settings → SEO**, and submit `/sitemap.xml`.

## Local Development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Without `.env.local` values filled in, the app runs safely in **Local Preview Mode** (persisting edits in browser `localStorage`) so you can inspect every page, module, CSV/PDF export, and CMS control immediately before connecting Supabase.
