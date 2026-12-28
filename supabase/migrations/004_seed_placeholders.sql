-- ============================================================================
-- GVESKS.in — Migration 004: Safe Editable Placeholder Seed Data
-- Contains ZERO invented registration numbers, affiliations, addresses,
-- courses, staff names, fake results, or fake certificates.
-- ============================================================================

INSERT INTO public.site_settings (
  id, org_name, short_name, domain, phone, whatsapp_number, city_state
)
VALUES (
  1,
  'Gramin Vikash Evam Samaj Kalyan Samiti Bundu',
  'GVESKS Bundu',
  'GVESKS.in',
  '6201687379',
  '916201687379',
  'Bundu, Jharkhand, India'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.page_contents (slug, title, subtitle, hero_image_url, sections)
VALUES
  (
    'about',
    'About Us',
    'Serving Bundu, Jharkhand, India — update your complete introduction from Admin Settings.',
    '/images/about-community.jpg',
    '[{"heading":"Who We Are","body":"[Editable placeholder] Use the Super Admin Dashboard to publish your organization''s complete background, founding details, registration status (if applicable), and community service focus in Bundu, Jharkhand."},{"heading":"Our Commitment","body":"[Editable placeholder] Describe how your institution supports education, skill development, awareness programs, and transparent student services."}]'::jsonb
  ),
  (
    'history',
    'Organization History',
    'Key milestones and journey — editable from the Super Admin Dashboard.',
    '/images/community-outreach.jpg',
    '[{"heading":"Early Beginnings","body":"[Editable placeholder] Add your founding year, origin story, and community inspiration here."},{"heading":"Growth & Milestones","body":"[Editable placeholder] Record verified milestones, programs launched, and community initiatives over time."}]'::jsonb
  ),
  (
    'mission-vision',
    'Mission and Vision',
    'Guiding principles for education and social welfare.',
    '/images/about-community.jpg',
    '[{"heading":"Our Mission","body":"[Editable placeholder] State your organization''s mission regarding accessible education, practical skill training, and rural community development."},{"heading":"Our Vision","body":"[Editable placeholder] Share your long-term vision for empowering learners and families across Bundu and surrounding regions."}]'::jsonb
  ),
  (
    'objectives',
    'Our Objectives',
    'Core goals managed directly from the Website Settings panel.',
    '/images/training-lab.jpg',
    '[{"heading":"Education & Learning Support","body":"[Editable placeholder] Outline educational access and literacy objectives."},{"heading":"Skill & Vocational Training","body":"[Editable placeholder] Outline practical training and livelihood readiness goals."},{"heading":"Community Awareness & Welfare","body":"[Editable placeholder] Outline social welfare, health awareness, and youth empowerment objectives."}]'::jsonb
  ),
  (
    'director-message',
    'Chairman / Director Message',
    'Leadership note — replace name, photo, and message in Admin Dashboard.',
    '/images/about-community.jpg',
    '[{"heading":"Message from Leadership","body":"[Editable placeholder] Welcome visitors, students, and parents with a personal message from the Chairman or Director of Gramin Vikash Evam Samaj Kalyan Samiti Bundu."},{"heading":"Signed","body":"[Name & Designation — Editable in Admin Dashboard]"}]'::jsonb
  ),
  (
    'privacy-policy',
    'Privacy Policy',
    'How visitor and student information is handled.',
    '',
    '[{"heading":"Information We Collect","body":"[Editable placeholder] Describe data collected through admission, student registration, and contact forms (name, contact details, educational documents)."},{"heading":"Data Protection & Access","body":"Personal student information is restricted to authorized administrators and the individual student account via role-based access controls."},{"heading":"Contact Regarding Privacy","body":"For privacy inquiries, contact Gramin Vikash Evam Samaj Kalyan Samiti Bundu at 6201687379."}]'::jsonb
  ),
  (
    'terms',
    'Terms and Conditions',
    'General website usage and portal terms.',
    '',
    '[{"heading":"Website Information","body":"[Editable placeholder] Review and customize official terms regarding admissions, fee policies, examinations, and online certificate verification."},{"heading":"Portal Usage","body":"Users must provide accurate information during online admission and keep login credentials confidential."}]'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.faqs (question, answer, display_order, is_published)
VALUES
  ('How can I apply for admission online?', 'Visit the Online Admission page, complete the form with required details and uploads, and submit to receive a unique Application Number for status tracking.', 1, true),
  ('How can I verify a certificate?', 'Open the Certificate Verification page and enter the exact certificate number issued by our organization. Only approved and verified records appear.', 2, true),
  ('How do I contact the organization?', 'You can call or message us on WhatsApp at 6201687379, or send an inquiry through the Contact Us page.', 3, true),
  ('How do students check attendance, results, and fees?', 'Registered students can log into the Student Portal using their account credentials to view only their own records.', 4, true)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- BOOTSTRAP YOUR FIRST SUPER ADMIN (Run manually once after signing up in Auth)
-- Replace YOUR_EMAIL_HERE with your own personal email address:
--
--   UPDATE public.profiles
--   SET role = 'super_admin', is_active = true
--   WHERE lower(email) = lower('YOUR_EMAIL_HERE');
-- ============================================================================
