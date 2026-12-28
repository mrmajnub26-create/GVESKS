"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { INITIAL_STATE } from "@/lib/initial-data";
import { isSupabaseConfigured, createBrowserSupabaseClient } from "@/lib/supabase/client";
import type {
  ActivityLog,
  AdmissionApplication,
  AppDatabaseState,
  AttendanceRecord,
  CertificateRecord,
  ContactMessage,
  Course,
  EventItem,
  ExamResult,
  FaqItem,
  FeeRecord,
  GalleryAlbum,
  GalleryItem,
  NewsPost,
  Notice,
  PageContent,
  SiteSettings,
  StaffProfile,
  StudentRecord,
  TeamMember,
  Testimonial,
} from "@/types/database";

const STORAGE_KEY = "gvesks_app_state_v1";

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// Supabase sends a request only when it is awaited or then() is called.
let reloadFromCloud: () => void = () => {};

function send(request: PromiseLike<{ error: { message: string } | null }> | undefined) {
  request?.then(
    ({ error }) => {
      if (error) window.alert(`Cloud save failed: ${error.message}`);
      reloadFromCloud();
    },
    () => window.alert("Cloud save failed. Check your internet connection.")
  );
}

// Keep only real table columns, and send empty ids and dates as null.
function toRow(table: string, item: object): Record<string, unknown> {
  const row: Record<string, unknown> = { ...(item as Record<string, unknown>) };
  if (table === "students") delete row.course_title;
  if (table === "fee_records") {
    delete row.student_name;
    delete row.registration_no;
    delete row.course_title;
  }
  for (const key of ["course_id", "student_id", "application_id", "album_id", "dob", "exam_date", "issue_date"]) {
    if (row[key] === "") row[key] = null;
  }
  return row;
}

type Row = Record<string, any>;

// Row Level Security decides what each signed-in user receives.
async function fetchPrivate(supabase: any): Promise<Partial<AppDatabaseState>> {
  const [adm, stu, att, fee, res, cert, msg, prof] = await Promise.all([
    supabase.from("admission_applications").select("*").order("created_at", { ascending: false }),
    supabase.from("students").select("*, courses(title)").order("created_at", { ascending: false }),
    supabase.from("attendance_records").select("*, students(full_name, registration_no)").order("attendance_date", { ascending: false }),
    supabase.from("fee_records").select("*, students(full_name, registration_no, courses(title))").order("payment_date", { ascending: false }),
    supabase.from("results").select("*"),
    supabase.from("certificates").select("*"),
    supabase.from("contact_messages").select("*").order("created_at", { ascending: false }),
    supabase.from("profiles").select("*").neq("role", "student"),
  ]);
  const out: Partial<AppDatabaseState> = {};
  if (!adm.error) out.admissions = adm.data;
  if (!stu.error) out.students = stu.data.map(({ courses, ...r }: Row) => ({ ...r, course_title: courses?.title ?? "" }));
  if (!att.error)
    out.attendance = att.data.map(({ students, ...r }: Row) => ({
      ...r,
      student_name: students?.full_name ?? "",
      registration_no: students?.registration_no ?? "",
    }));
  if (!fee.error)
    out.fees = fee.data.map(({ students, ...r }: Row) => ({
      ...r,
      student_name: students?.full_name ?? "",
      registration_no: students?.registration_no ?? "",
      course_title: students?.courses?.title ?? "",
    }));
  if (!res.error) out.results = res.data;
  if (!cert.error) out.certificates = cert.data;
  if (!msg.error) out.messages = msg.data;
  if (!prof.error) out.staff = prof.data;
  return out;
}

interface AppStoreContextValue {
  state: AppDatabaseState;
  hydrated: boolean;
  supabaseEnabled: boolean;
  updateSettings: (patch: Partial<SiteSettings>) => void;
  updatePage: (slug: string, patch: Partial<PageContent>) => void;
  upsertTeamMember: (item: TeamMember) => void;
  deleteTeamMember: (id: string) => void;
  upsertCourse: (item: Course) => void;
  deleteCourse: (id: string) => void;
  upsertNotice: (item: Notice) => void;
  deleteNotice: (id: string) => void;
  upsertNews: (item: NewsPost) => void;
  deleteNews: (id: string) => void;
  upsertEvent: (item: EventItem) => void;
  deleteEvent: (id: string) => void;
  upsertAlbum: (item: GalleryAlbum) => void;
  deleteAlbum: (id: string) => void;
  upsertGalleryItem: (item: GalleryItem) => void;
  deleteGalleryItem: (id: string) => void;
  upsertTestimonial: (item: Testimonial) => void;
  deleteTestimonial: (id: string) => void;
  upsertFaq: (item: FaqItem) => void;
  deleteFaq: (id: string) => void;
  submitAdmission: (
    data: Omit<AdmissionApplication, "id" | "application_no" | "status" | "remarks" | "created_at" | "reviewed_at">
  ) => AdmissionApplication;
  reviewAdmission: (id: string, status: "pending" | "approved" | "rejected", remarks: string, autoEnroll?: boolean) => void;
  deleteAdmission: (id: string) => void;
  upsertStudent: (item: StudentRecord) => void;
  deleteStudent: (id: string) => void;
  upsertStaff: (item: StaffProfile) => { ok: boolean; error?: string };
  deleteStaff: (id: string) => { ok: boolean; error?: string };
  saveAttendanceBatch: (records: AttendanceRecord[]) => void;
  upsertFee: (item: FeeRecord) => void;
  deleteFee: (id: string) => void;
  upsertResult: (item: ExamResult) => void;
  deleteResult: (id: string) => void;
  upsertCertificate: (item: CertificateRecord) => void;
  deleteCertificate: (id: string) => void;
  submitContactMessage: (
    data: Pick<ContactMessage, "name" | "phone" | "email" | "subject" | "message">
  ) => ContactMessage;
  updateMessageStatus: (id: string, status: ContactMessage["status"], admin_notes?: string) => void;
  deleteMessage: (id: string) => void;
  recordPageView: (path: string) => void;
  restoreBackupJson: (parsed: AppDatabaseState) => { ok: boolean; error?: string };
  resetLocalState: () => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

function appendLog(
  prev: AppDatabaseState,
  action: string,
  entity_type: string,
  entity_id: string,
  details: string
): ActivityLog[] {
  const entry: ActivityLog = {
    id: uid("log"),
    actor_name: "Super Admin",
    actor_role: "super_admin",
    action,
    entity_type,
    entity_id,
    details,
    created_at: new Date().toISOString(),
  };
  return [entry, ...prev.logs].slice(0, 250);
}

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppDatabaseState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);
  const supabaseEnabled = isSupabaseConfigured();

  useEffect(() => {
    if (!supabaseEnabled) return;
    setState((prev) => ({ ...prev, admissions: [], students: [], staff: [], attendance: [], fees: [], results: [], certificates: [], messages: [] }));
  }, [supabaseEnabled]);

  // Load saved preview state or hydrate published content from Supabase
  useEffect(() => {
    let active = true;

    async function hydrate() {
      if (supabaseEnabled) {
        const supabase = createBrowserSupabaseClient();
        if (supabase) {
          try {
            const [settingsRes, coursesRes, noticesRes, newsRes, eventsRes, pagesRes, faqsRes, teamRes, albumsRes, itemsRes, testRes] =
              await Promise.all([
                supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
                supabase.from("courses").select("*").order("display_order"),
                supabase.from("notices").select("*").order("is_pinned", { ascending: false }).order("publish_date", { ascending: false }),
                supabase.from("news_posts").select("*").order("published_at", { ascending: false }),
                supabase.from("events").select("*").order("event_date", { ascending: false }),
                supabase.from("page_contents").select("*"),
                supabase.from("faqs").select("*").order("display_order"),
                supabase.from("team_members").select("*").order("display_order"),
                supabase.from("gallery_albums").select("*").order("display_order"),
                supabase.from("gallery_items").select("*").order("display_order"),
                supabase.from("testimonials").select("*").order("display_order"),
              ]);

            const privateData = await fetchPrivate(supabase);
            if (active) {
              setState((prev) => ({
                ...prev,
                settings: settingsRes.data ? { ...prev.settings, ...settingsRes.data } : prev.settings,
                courses: (coursesRes.data as Course[]) ?? prev.courses,
                notices: (noticesRes.data as Notice[]) ?? prev.notices,
                news: (newsRes.data as NewsPost[]) ?? prev.news,
                events: (eventsRes.data as EventItem[]) ?? prev.events,
                pages: (pagesRes.data as PageContent[])?.length ? (pagesRes.data as PageContent[]) : prev.pages,
                faqs: (faqsRes.data as FaqItem[])?.length ? (faqsRes.data as FaqItem[]) : prev.faqs,
                team: (teamRes.data as TeamMember[]) ?? prev.team,
                albums: (albumsRes.data as GalleryAlbum[]) ?? prev.albums,
                galleryItems: (itemsRes.data as GalleryItem[]) ?? prev.galleryItems,
                testimonials: (testRes.data as Testimonial[]) ?? prev.testimonials,
                ...privateData,
              }));
              setHydrated(true);
            }
            return;
          } catch {
            // Fall through to safe initial state if Supabase tables aren't migrated yet
          }
        }
      }

      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw && active) {
          const parsed = JSON.parse(raw) as Partial<AppDatabaseState>;
          setState({
            ...INITIAL_STATE,
            ...parsed,
            settings: {
              ...INITIAL_STATE.settings,
              ...(parsed.settings ?? {}),
              social_links: {
                ...INITIAL_STATE.settings.social_links,
                ...(parsed.settings?.social_links ?? {}),
              },
              enabled_modules: {
                ...INITIAL_STATE.settings.enabled_modules,
                ...(parsed.settings?.enabled_modules ?? {}),
              },
              upload_limits: {
                ...INITIAL_STATE.settings.upload_limits,
                ...(parsed.settings?.upload_limits ?? {}),
              },
            },
          });
        }
      } catch {
        // Ignore corrupted local storage
      }
      if (active) setHydrated(true);
    }

    hydrate();

    const client = supabaseEnabled ? createBrowserSupabaseClient() : null;
    const refresh = () => {
      if (client && active) hydrate();
    };
    reloadFromCloud = refresh;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    // Supabase calls inside this callback must be deferred to avoid a deadlock.
    const auth = client?.auth.onAuthStateChange(() => {
      window.setTimeout(refresh, 0);
    });

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      auth?.data.subscription.unsubscribe();
    };
  }, [supabaseEnabled]);

  // Persist local preview edits cleanly
  useEffect(() => {
    if (!hydrated || supabaseEnabled) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors (e.g., very large base64 uploads)
    }
  }, [state, hydrated, supabaseEnabled]);

  const updateSettings = useCallback((patch: Partial<SiteSettings>) => {
    setState((prev) => {
      const nextSettings: SiteSettings = {
        ...prev.settings,
        ...patch,
        social_links: { ...prev.settings.social_links, ...(patch.social_links ?? {}) },
        enabled_modules: { ...prev.settings.enabled_modules, ...(patch.enabled_modules ?? {}) },
        upload_limits: { ...prev.settings.upload_limits, ...(patch.upload_limits ?? {}) },
      };
      if (supabaseEnabled) {
        send(createBrowserSupabaseClient()?.from("site_settings").upsert({ id: 1, ...nextSettings }));
      }
      return {
        ...prev,
        settings: nextSettings,
        logs: appendLog(prev, "UPDATE_SETTINGS", "site_settings", "1", "Updated website settings & configuration"),
      };
    });
  }, [supabaseEnabled]);

  const updatePage = useCallback((slug: string, patch: Partial<PageContent>) => {
    setState((prev) => {
      const pages = prev.pages.map((p) => (p.slug === slug ? { ...p, ...patch } : p));
      if (supabaseEnabled) {
        const updated = pages.find((p) => p.slug === slug);
        if (updated) send(createBrowserSupabaseClient()?.from("page_contents").upsert(updated, { onConflict: "slug" }));
      }
      return {
        ...prev,
        pages,
        logs: appendLog(prev, "UPDATE_PAGE", "page_contents", slug, `Updated public page: ${slug}`),
      };
    });
  }, [supabaseEnabled]);

  const upsertEntity = useCallback(
    <T extends { id: string }>(key: keyof AppDatabaseState, table: string, label: string, item: T) => {
      setState((prev) => {
        const list = prev[key] as unknown as T[];
        const exists = list.some((x) => x.id === item.id);
        const nextList = exists ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list];
        if (supabaseEnabled) {
          send(createBrowserSupabaseClient()?.from(table).upsert(toRow(table, item)));
        }
        return {
          ...prev,
          [key]: nextList,
          logs: appendLog(prev, exists ? `UPDATE_${label}` : `CREATE_${label}`, table, item.id, `${exists ? "Updated" : "Added"} ${table} record`),
        };
      });
    },
    [supabaseEnabled]
  );

  const deleteEntity = useCallback(
    (key: keyof AppDatabaseState, table: string, label: string, id: string) => {
      setState((prev) => {
        const list = prev[key] as unknown as { id: string }[];
        if (supabaseEnabled) {
          send(createBrowserSupabaseClient()?.from(table).delete().eq("id", id));
        }
        return {
          ...prev,
          [key]: list.filter((x) => x.id !== id),
          logs: appendLog(prev, `DELETE_${label}`, table, id, `Deleted ${table} record ${id}`),
        };
      });
    },
    [supabaseEnabled]
  );

  const upsertTeamMember = useCallback((item: TeamMember) => upsertEntity("team", "team_members", "TEAM", item), [upsertEntity]);
  const deleteTeamMember = useCallback((id: string) => deleteEntity("team", "team_members", "TEAM", id), [deleteEntity]);
  const upsertCourse = useCallback((item: Course) => upsertEntity("courses", "courses", "COURSE", item), [upsertEntity]);
  const deleteCourse = useCallback((id: string) => deleteEntity("courses", "courses", "COURSE", id), [deleteEntity]);
  const upsertNotice = useCallback((item: Notice) => upsertEntity("notices", "notices", "NOTICE", item), [upsertEntity]);
  const deleteNotice = useCallback((id: string) => deleteEntity("notices", "notices", "NOTICE", id), [deleteEntity]);
  const upsertNews = useCallback((item: NewsPost) => upsertEntity("news", "news_posts", "NEWS", item), [upsertEntity]);
  const deleteNews = useCallback((id: string) => deleteEntity("news", "news_posts", "NEWS", id), [deleteEntity]);
  const upsertEvent = useCallback((item: EventItem) => upsertEntity("events", "events", "EVENT", item), [upsertEntity]);
  const deleteEvent = useCallback((id: string) => deleteEntity("events", "events", "EVENT", id), [deleteEntity]);
  const upsertAlbum = useCallback((item: GalleryAlbum) => upsertEntity("albums", "gallery_albums", "ALBUM", item), [upsertEntity]);
  const deleteAlbum = useCallback((id: string) => deleteEntity("albums", "gallery_albums", "ALBUM", id), [deleteEntity]);
  const upsertGalleryItem = useCallback((item: GalleryItem) => upsertEntity("galleryItems", "gallery_items", "GALLERY", item), [upsertEntity]);
  const deleteGalleryItem = useCallback((id: string) => deleteEntity("galleryItems", "gallery_items", "GALLERY", id), [deleteEntity]);
  const upsertTestimonial = useCallback((item: Testimonial) => upsertEntity("testimonials", "testimonials", "TESTIMONIAL", item), [upsertEntity]);
  const deleteTestimonial = useCallback((id: string) => deleteEntity("testimonials", "testimonials", "TESTIMONIAL", id), [deleteEntity]);
  const upsertFaq = useCallback((item: FaqItem) => upsertEntity("faqs", "faqs", "FAQ", item), [upsertEntity]);
  const deleteFaq = useCallback((id: string) => deleteEntity("faqs", "faqs", "FAQ", id), [deleteEntity]);
  const upsertStudent = useCallback((item: StudentRecord) => upsertEntity("students", "students", "STUDENT", item), [upsertEntity]);
  const deleteStudent = useCallback((id: string) => deleteEntity("students", "students", "STUDENT", id), [deleteEntity]);
  const upsertFee = useCallback((item: FeeRecord) => upsertEntity("fees", "fee_records", "FEE", item), [upsertEntity]);
  const deleteFee = useCallback((id: string) => deleteEntity("fees", "fee_records", "FEE", id), [deleteEntity]);
  const upsertResult = useCallback((item: ExamResult) => upsertEntity("results", "results", "RESULT", item), [upsertEntity]);
  const deleteResult = useCallback((id: string) => deleteEntity("results", "results", "RESULT", id), [deleteEntity]);
  const upsertCertificate = useCallback((item: CertificateRecord) => upsertEntity("certificates", "certificates", "CERTIFICATE", item), [upsertEntity]);
  const deleteCertificate = useCallback((id: string) => deleteEntity("certificates", "certificates", "CERTIFICATE", id), [deleteEntity]);
  const deleteAdmission = useCallback((id: string) => deleteEntity("admissions", "admission_applications", "ADMISSION", id), [deleteEntity]);
  const deleteMessage = useCallback((id: string) => deleteEntity("messages", "contact_messages", "MESSAGE", id), [deleteEntity]);

  const submitAdmission = useCallback(
    (
      data: Omit<AdmissionApplication, "id" | "application_no" | "status" | "remarks" | "created_at" | "reviewed_at">
    ): AdmissionApplication => {
      const year = new Date().getFullYear();
      const seq = String(state.admissions.length + 1).padStart(4, "0");
      const rand = Math.floor(10 + Math.random() * 89);
      const record: AdmissionApplication = {
        ...data,
        id: uid("adm"),
        application_no: `GV-${year}-${seq}${rand}`,
        status: "pending",
        remarks: "",
        created_at: new Date().toISOString(),
        reviewed_at: null,
      };
      setState((prev) => ({
        ...prev,
        admissions: [record, ...prev.admissions],
        logs: appendLog(prev, "NEW_ADMISSION", "admission_applications", record.application_no, `New admission from ${record.full_name}`),
      }));
      if (supabaseEnabled) {
        send(createBrowserSupabaseClient()?.from("admission_applications").insert({
          application_no: record.application_no,
          full_name: record.full_name,
          father_name: record.father_name,
          mother_name: record.mother_name,
          dob: record.dob,
          gender: record.gender,
          mobile: record.mobile,
          email: record.email,
          address: record.address,
          district: record.district,
          state: record.state,
          qualification: record.qualification,
          course_id: record.course_id || null,
          course_title_snapshot: record.course_title_snapshot,
          photo_path: record.photo_path,
          document_path: record.document_path,
          status: "pending",
        }));
      }
      return record;
    },
    [state.admissions.length, supabaseEnabled]
  );

  const reviewAdmission = useCallback(
    (id: string, status: "pending" | "approved" | "rejected", remarks: string, autoEnroll = false) => {
      const studentId = crypto.randomUUID();
      const found = state.admissions.find((a) => a.id === id);
      if (supabaseEnabled && found) {
        const client = createBrowserSupabaseClient();
        send(client?.from("admission_applications").update({ status, remarks, reviewed_at: new Date().toISOString() }).eq("id", id));
        if (status === "approved" && autoEnroll && !state.students.some((s) => s.application_id === id)) {
          // registration_no and student_id_code are assigned by the database
          send(client?.from("students").insert({
            id: studentId,
            application_id: id,
            full_name: found.full_name,
            father_name: found.father_name,
            mother_name: found.mother_name,
            dob: found.dob || null,
            gender: found.gender,
            mobile: found.mobile,
            email: found.email,
            address: found.address,
            district: found.district,
            state: found.state,
            qualification: found.qualification,
            course_id: found.course_id || null,
            photo_path: found.photo_path,
          }));
        }
      }
      setState((prev) => {
        const target = prev.admissions.find((a) => a.id === id);
        if (!target) return prev;
        const nextAdmissions = prev.admissions.map((a) =>
          a.id === id ? { ...a, status, remarks, reviewed_at: new Date().toISOString() } : a
        );
        let nextStudents = prev.students;
        if (status === "approved" && autoEnroll && !prev.students.some((s) => s.application_id === id)) {
          const year = new Date().getFullYear();
          const newStudent: StudentRecord = {
            id: studentId,
            registration_no: `GVREG-${year}-${String(prev.students.length + 1).padStart(4, "0")}`,
            student_id_code: `SID-${Math.floor(100000 + Math.random() * 900000)}`,
            application_id: target.id,
            full_name: target.full_name,
            father_name: target.father_name,
            mother_name: target.mother_name,
            dob: target.dob,
            gender: target.gender,
            mobile: target.mobile,
            email: target.email,
            address: target.address,
            district: target.district,
            state: target.state,
            qualification: target.qualification,
            course_id: target.course_id,
            course_title: target.course_title_snapshot,
            admission_date: new Date().toISOString().slice(0, 10),
            photo_path: target.photo_path,
            status: "active",
          };
          nextStudents = [newStudent, ...prev.students];
        }
        return {
          ...prev,
          admissions: nextAdmissions,
          students: nextStudents,
          logs: appendLog(prev, `ADMISSION_${status.toUpperCase()}`, "admission_applications", target.application_no, `Marked ${status}${autoEnroll ? " & enrolled student" : ""}`),
        };
      });
    },
    [state.admissions, state.students, supabaseEnabled]
  );

  const upsertStaff = useCallback((item: StaffProfile): { ok: boolean; error?: string } => {
    const existing = state.staff.find((s) => s.id === item.id);
    if (existing && existing.role === "super_admin" && existing.is_active) {
      if (item.role !== "super_admin" || !item.is_active) {
        const otherActiveSuper = state.staff.filter(
          (s) => s.id !== item.id && s.role === "super_admin" && s.is_active
        );
        if (otherActiveSuper.length === 0) {
          return { ok: false, error: "Cannot demote or deactivate the last active Super Admin account." };
        }
      }
    }
    if (supabaseEnabled) {
      if (!existing) return { ok: false, error: "Ask this person to register on the website first, then set the role in Supabase." };
      const { full_name, phone, designation, role, permissions, is_active } = item;
      send(createBrowserSupabaseClient()?.from("profiles").update({ full_name, phone, designation, role, permissions, is_active }).eq("id", item.id));
    }
    setState((prev) => {
      const exists = prev.staff.some((s) => s.id === item.id);
      return {
        ...prev,
        staff: exists ? prev.staff.map((s) => (s.id === item.id ? item : s)) : [item, ...prev.staff],
        logs: appendLog(prev, exists ? "UPDATE_STAFF" : "CREATE_STAFF", "profiles", item.id, `${item.full_name} (${item.role})`),
      };
    });
    return { ok: true };
  }, [state.staff, supabaseEnabled]);

  const deleteStaff = useCallback((id: string): { ok: boolean; error?: string } => {
    const target = state.staff.find((s) => s.id === id);
    if (target?.role === "super_admin") {
      const otherSuper = state.staff.filter((s) => s.id !== id && s.role === "super_admin" && s.is_active);
      if (otherSuper.length === 0) {
        return { ok: false, error: "Cannot delete the last active Super Admin account." };
      }
    }
    if (supabaseEnabled) {
      send(createBrowserSupabaseClient()?.from("profiles").update({ is_active: false }).eq("id", id));
    }
    setState((prev) => ({
      ...prev,
      staff: prev.staff.filter((s) => s.id !== id),
      logs: appendLog(prev, "DELETE_STAFF", "profiles", id, `Removed staff record ${id}`),
    }));
    return { ok: true };
  }, [state.staff, supabaseEnabled]);

  const saveAttendanceBatch = useCallback((records: AttendanceRecord[]) => {
    if (supabaseEnabled) {
      const rows = records.map(({ student_id, course_id, attendance_date, status, remarks }) => ({
        student_id, course_id: course_id || null, attendance_date, status, remarks,
      }));
      send(createBrowserSupabaseClient()?.from("attendance_records").upsert(rows, { onConflict: "student_id,attendance_date" }));
    }
    setState((prev) => {
      const map = new Map<string, AttendanceRecord>();
      prev.attendance.forEach((r) => map.set(`${r.student_id}_${r.attendance_date}`, r));
      records.forEach((r) => map.set(`${r.student_id}_${r.attendance_date}`, r));
      return {
        ...prev,
        attendance: Array.from(map.values()).sort((a, b) => b.attendance_date.localeCompare(a.attendance_date)),
        logs: appendLog(prev, "SAVE_ATTENDANCE", "attendance_records", records[0]?.attendance_date ?? "", `Saved ${records.length} attendance entries`),
      };
    });
  }, [supabaseEnabled]);

  const submitContactMessage = useCallback(
    (data: Pick<ContactMessage, "name" | "phone" | "email" | "subject" | "message">): ContactMessage => {
      const entry: ContactMessage = {
        ...data,
        id: uid("msg"),
        status: "new",
        admin_notes: "",
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        messages: [entry, ...prev.messages],
      }));
      if (supabaseEnabled) {
        send(createBrowserSupabaseClient()?.from("contact_messages").insert({
          name: entry.name,
          phone: entry.phone,
          email: entry.email,
          subject: entry.subject,
          message: entry.message,
        }));
      }
      return entry;
    },
    [supabaseEnabled]
  );

  const updateMessageStatus = useCallback((id: string, status: ContactMessage["status"], admin_notes?: string) => {
    if (supabaseEnabled) {
      send(createBrowserSupabaseClient()?.from("contact_messages").update(admin_notes === undefined ? { status } : { status, admin_notes }).eq("id", id));
    }
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === id ? { ...m, status, admin_notes: admin_notes ?? m.admin_notes } : m
      ),
      logs: appendLog(prev, "UPDATE_MESSAGE", "contact_messages", id, `Marked message ${status}`),
    }));
  }, [supabaseEnabled]);

  const recordPageView = useCallback((path: string) => {
    setState((prev) => ({
      ...prev,
      analytics: {
        total_views: prev.analytics.total_views + 1,
        views_by_page: {
          ...prev.analytics.views_by_page,
          [path]: (prev.analytics.views_by_page[path] ?? 0) + 1,
        },
        last_visit: new Date().toISOString(),
      },
    }));
  }, []);

  const restoreBackupJson = useCallback((parsed: AppDatabaseState): { ok: boolean; error?: string } => {
    if (!parsed || !parsed.settings || !Array.isArray(parsed.courses) || !Array.isArray(parsed.students)) {
      return { ok: false, error: "Invalid backup structure. Expected a GVESKS JSON backup snapshot." };
    }
    setState({
      ...parsed,
      logs: appendLog(parsed, "RESTORE_BACKUP", "system", "snapshot", "Restored database snapshot from JSON backup"),
    });
    return { ok: true };
  }, []);

  const resetLocalState = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
  }, []);

  return (
    <AppStoreContext.Provider
      value={{
        state,
        hydrated,
        supabaseEnabled,
        updateSettings,
        updatePage,
        upsertTeamMember,
        deleteTeamMember,
        upsertCourse,
        deleteCourse,
        upsertNotice,
        deleteNotice,
        upsertNews,
        deleteNews,
        upsertEvent,
        deleteEvent,
        upsertAlbum,
        deleteAlbum,
        upsertGalleryItem,
        deleteGalleryItem,
        upsertTestimonial,
        deleteTestimonial,
        upsertFaq,
        deleteFaq,
        submitAdmission,
        reviewAdmission,
        deleteAdmission,
        upsertStudent,
        deleteStudent,
        upsertStaff,
        deleteStaff,
        saveAttendanceBatch,
        upsertFee,
        deleteFee,
        upsertResult,
        deleteResult,
        upsertCertificate,
        deleteCertificate,
        submitContactMessage,
        updateMessageStatus,
        deleteMessage,
        recordPageView,
        restoreBackupJson,
        resetLocalState,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error("useAppStore must be used inside AppStoreProvider");
  }
  return ctx;
}
