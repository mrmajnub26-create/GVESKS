export type UserRole = "super_admin" | "admin" | "staff" | "teacher" | "student";

export interface PermissionSet {
  manage_cms?: boolean;
  manage_courses?: boolean;
  manage_admissions?: boolean;
  manage_students?: boolean;
  manage_notices?: boolean;
  manage_news?: boolean;
  manage_gallery?: boolean;
  manage_results?: boolean;
  manage_certificates?: boolean;
  manage_attendance?: boolean;
  manage_fees?: boolean;
  manage_messages?: boolean;
}

export interface SiteSettings {
  org_name: string;
  short_name: string;
  tagline: string;
  domain: string;
  registration_no_display: string;
  logo_url: string;
  favicon_url: string;
  hero_banner_url: string;
  hero_title: string;
  hero_subtitle: string;
  welcome_heading: string;
  welcome_body: string;
  phone: string;
  whatsapp_number: string;
  email_placeholder: string;
  address_placeholder: string;
  city_state: string;
  maps_embed_url: string;
  social_links: {
    facebook: string;
    instagram: string;
    youtube: string;
    twitter: string;
  };
  seo_title: string;
  seo_description: string;
  gsc_verification_code: string;
  enabled_modules: {
    attendance: boolean;
    fees: boolean;
    certificates: boolean;
    results: boolean;
    video_gallery: boolean;
    testimonials: boolean;
    spam_honeypot: boolean;
  };
  upload_limits: {
    max_photo_mb: number;
    max_document_mb: number;
    max_video_mb: number;
  };
}

export interface PageSection {
  heading: string;
  body: string;
}

export interface PageContent {
  slug: string;
  title: string;
  subtitle: string;
  hero_image_url: string;
  sections: PageSection[];
  seo_title: string;
  seo_description: string;
  is_published: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  designation: string;
  bio: string;
  photo_url: string;
  display_order: number;
  is_published: boolean;
}

export interface Course {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  description: string;
  duration: string;
  eligibility: string;
  syllabus: string[];
  fees_amount: number | null;
  fees_note: string;
  image_url: string;
  is_published: boolean;
  display_order: number;
}

export interface Notice {
  id: string;
  title: string;
  description: string;
  pdf_url: string;
  publish_date: string;
  is_pinned: boolean;
  is_published: boolean;
}

export interface NewsPost {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  cover_image_url: string;
  category: string;
  published_at: string;
  is_published: boolean;
}

export interface EventItem {
  id: string;
  slug: string;
  title: string;
  event_date: string;
  location: string;
  summary: string;
  content: string;
  cover_image_url: string;
  is_published: boolean;
}

export interface GalleryAlbum {
  id: string;
  title: string;
  category: "events" | "training" | "activities";
  description: string;
  cover_url: string;
  is_published: boolean;
  display_order: number;
}

export interface GalleryItem {
  id: string;
  album_id: string;
  media_type: "photo" | "video_file" | "video_link";
  media_url: string;
  thumbnail_url: string;
  caption: string;
  display_order: number;
  is_published: boolean;
}

export interface Testimonial {
  id: string;
  student_name: string;
  course_label: string;
  quote: string;
  photo_url: string;
  is_published: boolean;
  display_order: number;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  display_order: number;
  is_published: boolean;
}

export interface AdmissionApplication {
  id: string;
  application_no: string;
  full_name: string;
  father_name: string;
  mother_name: string;
  dob: string;
  gender: string;
  mobile: string;
  email: string;
  address: string;
  district: string;
  state: string;
  qualification: string;
  course_id: string | null;
  course_title_snapshot: string;
  photo_path: string;
  document_path: string;
  status: "pending" | "approved" | "rejected";
  remarks: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface StudentRecord {
  id: string;
  registration_no: string;
  student_id_code: string;
  application_id: string | null;
  full_name: string;
  father_name: string;
  mother_name: string;
  dob: string;
  gender: string;
  mobile: string;
  email: string;
  address: string;
  district: string;
  state: string;
  qualification: string;
  course_id: string | null;
  course_title: string;
  admission_date: string;
  photo_path: string;
  status: "active" | "completed" | "inactive" | "suspended";
}

export interface StaffProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  designation: string;
  permissions: PermissionSet;
  is_active: boolean;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  student_name: string;
  registration_no: string;
  course_id: string | null;
  attendance_date: string;
  status: "present" | "absent" | "late" | "leave";
  remarks: string;
}

export interface FeeRecord {
  id: string;
  receipt_no: string;
  student_id: string;
  student_name: string;
  registration_no: string;
  course_title: string;
  total_amount: number;
  paid_amount: number;
  payment_date: string;
  payment_mode: string;
  status: "paid" | "partial" | "pending";
  notes: string;
}

export interface MarkRow {
  subject: string;
  obtained: number;
  max: number;
}

export interface ExamResult {
  id: string;
  student_id: string | null;
  registration_no: string;
  student_name_snapshot: string;
  course_id: string | null;
  course_name_snapshot: string;
  exam_title: string;
  exam_date: string;
  marks_summary: MarkRow[];
  total_obtained: number | null;
  total_max: number | null;
  grade_or_status: string;
  result_pdf_path: string;
  is_published: boolean;
}

export interface CertificateRecord {
  id: string;
  certificate_no: string;
  student_id: string | null;
  course_id: string | null;
  student_name_snapshot: string;
  course_name_snapshot: string;
  issue_date: string;
  grade_or_remarks: string;
  certificate_pdf_path: string;
  verification_status: "approved" | "pending" | "revoked";
}

export interface ContactMessage {
  id: string;
  name: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  status: "new" | "read" | "replied" | "archived";
  admin_notes: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  created_at: string;
}

export interface AnalyticsSnapshot {
  total_views: number;
  views_by_page: Record<string, number>;
  last_visit: string;
}

export interface AppDatabaseState {
  settings: SiteSettings;
  pages: PageContent[];
  team: TeamMember[];
  courses: Course[];
  notices: Notice[];
  news: NewsPost[];
  events: EventItem[];
  albums: GalleryAlbum[];
  galleryItems: GalleryItem[];
  testimonials: Testimonial[];
  faqs: FaqItem[];
  admissions: AdmissionApplication[];
  students: StudentRecord[];
  staff: StaffProfile[];
  attendance: AttendanceRecord[];
  fees: FeeRecord[];
  results: ExamResult[];
  certificates: CertificateRecord[];
  messages: ContactMessage[];
  logs: ActivityLog[];
  analytics: AnalyticsSnapshot;
}
