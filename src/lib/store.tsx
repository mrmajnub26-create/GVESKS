"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { INITIAL_STATE } from "@/lib/initial-data";
import { isSupabaseConfigured, createBrowserSupabaseClient } from "@/lib/supabase/client";
import {
  activityLogToRow,
  executeWithRetry,
  formatSupabaseError,
  isUuid,
  normalizeDateInput,
  rowToActivityLog,
  sanitizeRowForTable,
  validateBackupSnapshot,
  validateRestoreRole,
  type RestoreSummary,
  type RestoreTableResult,
  type SyncStatus,
} from "@/lib/sync-utils";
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
  UserRole,
} from "@/types/database";

const STORAGE_KEY = "gvesks_app_state_v1";

export interface CurrentActor {
  id: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

type Row = Record<string, any>;

const REALTIME_TABLES = [
  "site_settings",
  "courses",
  "notices",
  "admission_applications",
  "students",
  "attendance_records",
  "fee_records",
  "results",
  "certificates",
  "contact_messages",
  "admin_activity_logs",
  "profiles",
] as const;

// Row Level Security decides what each signed-in user receives.
async function fetchPrivate(supabase: any): Promise<{ data: Partial<AppDatabaseState>; errors: string[] }> {
  const [adm, stu, att, fee, res, cert, msg, prof, logs] = await Promise.all([
    supabase.from("admission_applications").select("*").order("created_at", { ascending: false }),
    supabase.from("students").select("*, courses(title)").order("created_at", { ascending: false }),
    supabase.from("attendance_records").select("*, students(full_name, registration_no)").order("attendance_date", { ascending: false }),
    supabase.from("fee_records").select("*, students(full_name, registration_no, courses(title))").order("payment_date", { ascending: false }),
    supabase.from("results").select("*"),
    supabase.from("certificates").select("*"),
    supabase.from("contact_messages").select("*").order("created_at", { ascending: false }),
    supabase.from("profiles").select("*").neq("role", "student"),
    supabase.from("admin_activity_logs").select("*").order("created_at", { ascending: false }).limit(250),
  ]);

  const out: Partial<AppDatabaseState> = {};
  const errors: string[] = [];

  const trackError = (table: string, error: { code?: string; message?: string } | null) => {
    if (!error) return;
    // Ignore expected RLS denial for unauthenticated/public visitors
    if (error.code === "42501") return;
    errors.push(`${table}: ${formatSupabaseError(error)}`);
  };

  if (!adm.error) out.admissions = adm.data;
  else trackError("admission_applications", adm.error);

  if (!stu.error) {
    out.students = stu.data.map(({ courses, ...r }: Row) => ({
      ...r,
      dob: r.dob ?? "",
      course_title: courses?.title ?? "",
    }));
  } else {
    trackError("students", stu.error);
  }

  if (!att.error) {
    out.attendance = att.data.map(({ students, ...r }: Row) => ({
      ...r,
      student_name: students?.full_name ?? "",
      registration_no: students?.registration_no ?? "",
    }));
  } else {
    trackError("attendance_records", att.error);
  }

  if (!fee.error) {
    out.fees = fee.data.map(({ students, ...r }: Row) => ({
      ...r,
      student_name: students?.full_name ?? "",
      registration_no: students?.registration_no ?? "",
      course_title: students?.courses?.title ?? "",
    }));
  } else {
    trackError("fee_records", fee.error);
  }

  if (!res.error) out.results = res.data;
  else trackError("results", res.error);

  if (!cert.error) out.certificates = cert.data;
  else trackError("certificates", cert.error);

  if (!msg.error) out.messages = msg.data;
  else trackError("contact_messages", msg.error);

  if (!prof.error) out.staff = prof.data;
  else trackError("profiles", prof.error);

  if (!logs.error && Array.isArray(logs.data)) {
    out.logs = logs.data.map((r: Row) => rowToActivityLog(r));
  } else if (logs.error) {
    trackError("admin_activity_logs", logs.error);
  }

  return { data: out, errors };
}

interface AppStoreContextValue {
  state: AppDatabaseState;
  hydrated: boolean;
  supabaseEnabled: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  currentActor: CurrentActor | null;
  refreshFromCloud: () => Promise<void>;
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
  ) => Promise<ActionResult<AdmissionApplication>>;
  reviewAdmission: (
    id: string,
    status: "pending" | "approved" | "rejected",
    remarks: string,
    autoEnroll?: boolean
  ) => Promise<ActionResult>;
  deleteAdmission: (id: string) => void;
  upsertStudent: (item: StudentRecord) => void;
  deleteStudent: (id: string) => void;
  upsertStaff: (item: StaffProfile) => { ok: boolean; error?: string };
  deleteStaff: (id: string) => { ok: boolean; error?: string };
  saveAttendanceBatch: (records: AttendanceRecord[]) => Promise<ActionResult>;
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
  restoreBackupJson: (parsed: AppDatabaseState) => Promise<{ ok: boolean; error?: string; summary?: RestoreSummary }>;
  resetLocalState: () => void;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

function makeLocalLog(
  prev: AppDatabaseState,
  actor: CurrentActor | null,
  action: string,
  entity_type: string,
  entity_id: string,
  details: string
): { entry: ActivityLog; logs: ActivityLog[] } {
  const entry: ActivityLog = {
    id: typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : uid("log"),
    actor_name: actor?.full_name || "Local Preview Admin",
    actor_role: actor?.role || "preview",
    action,
    entity_type,
    entity_id,
    details,
    created_at: new Date().toISOString(),
  };
  return { entry, logs: [entry, ...prev.logs].slice(0, 250) };
}

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppDatabaseState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [currentActor, setCurrentActor] = useState<CurrentActor | null>(null);
  const supabaseEnabled = isSupabaseConfigured();

  const currentActorRef = useRef<CurrentActor | null>(null);
  currentActorRef.current = currentActor;

  const mountedRef = useRef(true);
  const hydrateInFlightRef = useRef(false);

  // Clear preview placeholder private arrays immediately when connected to Supabase
  useEffect(() => {
    if (!supabaseEnabled) return;
    setState((prev) => ({
      ...prev,
      admissions: [],
      students: [],
      staff: [],
      attendance: [],
      fees: [],
      results: [],
      certificates: [],
      messages: [],
      logs: [],
    }));
  }, [supabaseEnabled]);

  const loadCurrentActor = useCallback(async (client: any): Promise<CurrentActor | null> => {
    try {
      const { data: { user } } = await client.auth.getUser();
      if (!user) {
        if (mountedRef.current) setCurrentActor(null);
        return null;
      }
      const { data: profile } = await client
        .from("profiles")
        .select("id, full_name, role, is_active")
        .eq("id", user.id)
        .maybeSingle();
      if (!profile) {
        if (mountedRef.current) setCurrentActor(null);
        return null;
      }
      const actor: CurrentActor = {
        id: profile.id,
        full_name: profile.full_name || user.email || "Authorized User",
        role: profile.role as UserRole,
        is_active: Boolean(profile.is_active),
      };
      if (mountedRef.current) setCurrentActor(actor);
      return actor;
    } catch {
      return currentActorRef.current;
    }
  }, []);

  const persistActivityLog = useCallback(
    async (action: string, entity_type: string, entity_id: string, details: string) => {
      if (!supabaseEnabled) return;
      const client = createBrowserSupabaseClient();
      if (!client) return;
      const actor = currentActorRef.current ?? (await loadCurrentActor(client));
      // Only authenticated staff/admin/super_admin can insert audit logs under RLS
      if (!actor || !actor.is_active || actor.role === "student") return;
      try {
        const row = activityLogToRow(
          {
            actor_name: actor.full_name,
            actor_role: actor.role,
            action,
            entity_type,
            entity_id,
            details,
          },
          actor.id
        );
        await client.from("admin_activity_logs").insert(row);
      } catch {
        // Non-blocking: do not break main business write if audit log insert hits a transient issue
      }
    },
    [supabaseEnabled, loadCurrentActor]
  );

  const hydrateFromCloud = useCallback(async () => {
    if (!supabaseEnabled) return;
    if (hydrateInFlightRef.current) return;
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (mountedRef.current) {
        setSyncStatus("offline");
        setSyncError("Device is offline. Showing last loaded data until internet returns.");
        setHydrated(true);
      }
      return;
    }

    hydrateInFlightRef.current = true;
    if (mountedRef.current) setSyncStatus("syncing");

    try {
      await loadCurrentActor(supabase);

      const [
        settingsRes,
        coursesRes,
        noticesRes,
        newsRes,
        eventsRes,
        pagesRes,
        faqsRes,
        teamRes,
        albumsRes,
        itemsRes,
        testRes,
        privateRes,
      ] = await executeWithRetry(async () => {
        const results = await Promise.all([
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
          fetchPrivate(supabase),
        ]);
        // Retry once only if a core public read failed with a transient error
        const publicResults: { error?: unknown }[] = results.slice(0, 11) as { error?: unknown }[];
        const firstErr = publicResults.find((r) => Boolean(r?.error))?.error;
        if (firstErr) {
          throw firstErr;
        }
        return results;
      });

      const privateResult = privateRes as { data: Partial<AppDatabaseState>; errors: string[] };

      if (mountedRef.current) {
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
          ...privateResult.data,
        }));
        setHydrated(true);
        setLastSyncedAt(new Date().toISOString());
        if (privateResult.errors.length > 0) {
          setSyncStatus("error");
          setSyncError(privateResult.errors.slice(0, 2).join(" | "));
        } else {
          setSyncStatus("synced");
          setSyncError(null);
        }
      }
    } catch (err) {
      if (mountedRef.current) {
        // Keep last good state instead of silently reverting to INITIAL_STATE
        setSyncStatus(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error");
        setSyncError(formatSupabaseError(err));
        setHydrated(true);
      }
    } finally {
      hydrateInFlightRef.current = false;
    }
  }, [supabaseEnabled, loadCurrentActor]);

  const sendMutation = useCallback(
    async (
      run: () => PromiseLike<{ error: { code?: string; message?: string } | null }>,
      logMeta?: { action: string; entity_type: string; entity_id: string; details: string }
    ): Promise<ActionResult> => {
      if (!supabaseEnabled) return { ok: true };
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const msg = "You appear to be offline. Changes were not saved to Supabase. Reconnect and try again.";
        setSyncStatus("offline");
        setSyncError(msg);
        window.alert(msg);
        await hydrateFromCloud();
        return { ok: false, error: msg };
      }
      setSyncStatus("syncing");
      try {
        await executeWithRetry(async () => {
          const { error } = await run();
          if (error) throw error;
        });
        if (logMeta) {
          await persistActivityLog(logMeta.action, logMeta.entity_type, logMeta.entity_id, logMeta.details);
        }
        await hydrateFromCloud();
        return { ok: true };
      } catch (err) {
        const msg = formatSupabaseError(err);
        if (mountedRef.current) {
          setSyncStatus("error");
          setSyncError(msg);
        }
        window.alert(`Cloud save failed: ${msg}`);
        await hydrateFromCloud();
        return { ok: false, error: msg };
      }
    },
    [supabaseEnabled, hydrateFromCloud, persistActivityLog]
  );

  // Initial load + multi-device synchronization (Realtime + polling + focus/online)
  useEffect(() => {
    mountedRef.current = true;

    if (!supabaseEnabled) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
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
        // Ignore corrupted local preview storage
      }
      setHydrated(true);
      setSyncStatus("idle");
      return () => {
        mountedRef.current = false;
      };
    }

    hydrateFromCloud();

    const client = createBrowserSupabaseClient();
    const refresh = () => {
      if (mountedRef.current) void hydrateFromCloud();
    };
    const handleOffline = () => {
      if (mountedRef.current) {
        setSyncStatus("offline");
        setSyncError("Internet connection lost. Waiting to reconnect...");
      }
    };

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 30000);

    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", handleOffline);

    // Defer Supabase call inside auth callback to avoid deadlocks
    const authSub = client?.auth.onAuthStateChange(() => {
      window.setTimeout(refresh, 0);
    });

    // Multi-device Realtime listener (gracefully falls back to polling if publication not enabled)
    let realtimeDebounce: number | null = null;
    const scheduleRefresh = () => {
      if (realtimeDebounce !== null) window.clearTimeout(realtimeDebounce);
      realtimeDebounce = window.setTimeout(refresh, 500);
    };

    let channel: ReturnType<NonNullable<typeof client>["channel"]> | null = null;
    try {
      if (client) {
        let ch = client.channel("gvesks-multi-device-sync");
        for (const table of REALTIME_TABLES) {
          ch = ch.on(
            "postgres_changes",
            { event: "*", schema: "public", table },
            scheduleRefresh
          );
        }
        channel = ch.subscribe();
      }
    } catch {
      // Polling remains active as guaranteed fallback
    }

    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
      if (realtimeDebounce !== null) window.clearTimeout(realtimeDebounce);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", handleOffline);
      authSub?.data.subscription.unsubscribe();
      if (channel && client) {
        void client.removeChannel(channel);
      }
    };
  }, [supabaseEnabled, hydrateFromCloud]);

  // Persist local preview edits ONLY when Supabase is not configured
  useEffect(() => {
    if (!hydrated || supabaseEnabled) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors in local preview mode
    }
  }, [state, hydrated, supabaseEnabled]);

  const updateSettings = useCallback(
    (patch: Partial<SiteSettings>) => {
      const details = "Updated website settings & configuration";
      setState((prev) => {
        const nextSettings: SiteSettings = {
          ...prev.settings,
          ...patch,
          social_links: { ...prev.settings.social_links, ...(patch.social_links ?? {}) },
          enabled_modules: { ...prev.settings.enabled_modules, ...(patch.enabled_modules ?? {}) },
          upload_limits: { ...prev.settings.upload_limits, ...(patch.upload_limits ?? {}) },
        };
        if (supabaseEnabled) {
          const client = createBrowserSupabaseClient();
          if (client) {
            void sendMutation(
              () => client.from("site_settings").upsert({ id: 1, ...nextSettings }),
              { action: "UPDATE_SETTINGS", entity_type: "site_settings", entity_id: "1", details }
            );
          }
        }
        const { logs } = makeLocalLog(prev, currentActorRef.current, "UPDATE_SETTINGS", "site_settings", "1", details);
        return { ...prev, settings: nextSettings, logs };
      });
    },
    [supabaseEnabled, sendMutation]
  );

  const updatePage = useCallback(
    (slug: string, patch: Partial<PageContent>) => {
      const details = `Updated public page: ${slug}`;
      setState((prev) => {
        const pages = prev.pages.map((p) => (p.slug === slug ? { ...p, ...patch } : p));
        if (supabaseEnabled) {
          const updated = pages.find((p) => p.slug === slug);
          const client = createBrowserSupabaseClient();
          if (updated && client) {
            void sendMutation(
              () => client.from("page_contents").upsert(updated, { onConflict: "slug" }),
              { action: "UPDATE_PAGE", entity_type: "page_contents", entity_id: slug, details }
            );
          }
        }
        const { logs } = makeLocalLog(prev, currentActorRef.current, "UPDATE_PAGE", "page_contents", slug, details);
        return { ...prev, pages, logs };
      });
    },
    [supabaseEnabled, sendMutation]
  );

  const upsertEntity = useCallback(
    <T extends { id: string }>(key: keyof AppDatabaseState, table: string, label: string, item: T) => {
      setState((prev) => {
        const list = prev[key] as unknown as T[];
        const exists = list.some((x) => x.id === item.id);
        const nextList = exists ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list];
        const action = exists ? `UPDATE_${label}` : `CREATE_${label}`;
        const details = `${exists ? "Updated" : "Added"} ${table} record`;

        if (supabaseEnabled) {
          const client = createBrowserSupabaseClient();
          if (client) {
            const payload = sanitizeRowForTable(table, item, {
              mode: exists ? "upsert" : "insert",
            });
            void sendMutation(
              () => client.from(table).upsert(payload),
              { action, entity_type: table, entity_id: item.id, details }
            );
          }
        }
        const { logs } = makeLocalLog(prev, currentActorRef.current, action, table, item.id, details);
        return { ...prev, [key]: nextList, logs };
      });
    },
    [supabaseEnabled, sendMutation]
  );

  const deleteEntity = useCallback(
    (key: keyof AppDatabaseState, table: string, label: string, id: string) => {
      setState((prev) => {
        const list = prev[key] as unknown as { id: string }[];
        const action = `DELETE_${label}`;
        const details = `Deleted ${table} record ${id}`;
        if (supabaseEnabled) {
          const client = createBrowserSupabaseClient();
          if (client) {
            void sendMutation(
              () => client.from(table).delete().eq("id", id),
              { action, entity_type: table, entity_id: id, details }
            );
          }
        }
        const { logs } = makeLocalLog(prev, currentActorRef.current, action, table, id, details);
        return { ...prev, [key]: list.filter((x) => x.id !== id), logs };
      });
    },
    [supabaseEnabled, sendMutation]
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
    async (
      data: Omit<AdmissionApplication, "id" | "application_no" | "status" | "remarks" | "created_at" | "reviewed_at">
    ): Promise<ActionResult<AdmissionApplication>> => {
      const normalizedDob = normalizeDateInput(data.dob, { disallowFuture: true });
      const year = new Date().getFullYear();
      const seq = String(state.admissions.length + 1).padStart(4, "0");
      const rand = Math.floor(10 + Math.random() * 89);

      const fallbackRecord: AdmissionApplication = {
        ...data,
        dob: normalizedDob ?? "",
        id: typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : uid("adm"),
        application_no: `GV-${year}-${seq}${rand}`,
        status: "pending",
        remarks: "",
        created_at: new Date().toISOString(),
        reviewed_at: null,
      };

      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (!client) {
          return { ok: false, error: "Supabase client unavailable. Please try again." };
        }
        try {
          const payload = {
            full_name: data.full_name.trim(),
            father_name: data.father_name.trim(),
            mother_name: data.mother_name.trim(),
            dob: normalizedDob,
            gender: data.gender,
            mobile: data.mobile.trim(),
            email: data.email.trim(),
            address: data.address.trim(),
            district: data.district.trim(),
            state: data.state.trim(),
            qualification: data.qualification.trim(),
            course_id: data.course_id && isUuid(data.course_id) ? data.course_id : null,
            course_title_snapshot: data.course_title_snapshot,
            photo_path: data.photo_path || "",
            document_path: data.document_path || "",
            status: "pending",
          };

          const inserted = await executeWithRetry(async () => {
            // Note: application_no is safely generated by PostgreSQL sequence application_seq
            const { data: row, error } = await client
              .from("admission_applications")
              .insert(payload)
              .select("*")
              .single();
            if (error || !row) throw error ?? new Error("Submission failed.");
            return row as AdmissionApplication;
          });

          const normalizedInserted: AdmissionApplication = {
            ...inserted,
            dob: inserted.dob ?? "",
          };
          setState((prev) => ({
            ...prev,
            admissions: [normalizedInserted, ...prev.admissions.filter((a) => a.id !== normalizedInserted.id)],
          }));
          return { ok: true, data: normalizedInserted };
        } catch (err) {
          return { ok: false, error: formatSupabaseError(err) };
        }
      }

      setState((prev) => {
        const { logs } = makeLocalLog(
          prev,
          currentActorRef.current,
          "NEW_ADMISSION",
          "admission_applications",
          fallbackRecord.application_no,
          `New admission from ${fallbackRecord.full_name}`
        );
        return { ...prev, admissions: [fallbackRecord, ...prev.admissions], logs };
      });
      return { ok: true, data: fallbackRecord };
    },
    [state.admissions.length, supabaseEnabled]
  );

  const reviewAdmission = useCallback(
    async (
      id: string,
      status: "pending" | "approved" | "rejected",
      remarks: string,
      autoEnroll = false
    ): Promise<ActionResult> => {
      const found = state.admissions.find((a) => a.id === id);
      if (!found) {
        return { ok: false, error: "Admission application not found. Please refresh." };
      }

      const reviewedAt = new Date().toISOString();
      const studentId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : uid("stu");

      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (!client) return { ok: false, error: "Supabase client unavailable." };

        setSyncStatus("syncing");
        try {
          await executeWithRetry(async () => {
            const { error } = await client
              .from("admission_applications")
              .update({ status, remarks, reviewed_at: reviewedAt })
              .eq("id", id);
            if (error) throw error;
          });

          if (status === "approved" && autoEnroll && !state.students.some((s) => s.application_id === id)) {
            // Check latest DB state to avoid duplicate enrollment across two admin phones
            const { data: existingStu } = await client
              .from("students")
              .select("id")
              .eq("application_id", id)
              .maybeSingle();

            if (!existingStu) {
              const { error: enrollError } = await client.from("students").insert({
                id: studentId,
                application_id: id,
                full_name: found.full_name,
                father_name: found.father_name,
                mother_name: found.mother_name,
                dob: normalizeDateInput(found.dob, { disallowFuture: true }),
                gender: found.gender,
                mobile: found.mobile,
                email: found.email,
                address: found.address,
                district: found.district,
                state: found.state,
                qualification: found.qualification,
                course_id: found.course_id && isUuid(found.course_id) ? found.course_id : null,
                photo_path: found.photo_path || "",
              });
              // Ignore unique violation 23505 (another admin phone already enrolled this student)
              if (enrollError && enrollError.code !== "23505") {
                throw enrollError;
              }
            }
          }

          await persistActivityLog(
            `ADMISSION_${status.toUpperCase()}`,
            "admission_applications",
            found.application_no,
            `Marked ${status}${autoEnroll ? " & enrolled student" : ""}`
          );
          await hydrateFromCloud();
          return { ok: true };
        } catch (err) {
          const msg = formatSupabaseError(err);
          setSyncStatus("error");
          setSyncError(msg);
          window.alert(`Admission review failed: ${msg}`);
          await hydrateFromCloud();
          return { ok: false, error: msg };
        }
      }

      setState((prev) => {
        const target = prev.admissions.find((a) => a.id === id);
        if (!target) return prev;
        const nextAdmissions = prev.admissions.map((a) =>
          a.id === id ? { ...a, status, remarks, reviewed_at: reviewedAt } : a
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
            dob: normalizeDateInput(target.dob, { disallowFuture: true }) ?? "",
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
        const { logs } = makeLocalLog(
          prev,
          currentActorRef.current,
          `ADMISSION_${status.toUpperCase()}`,
          "admission_applications",
          target.application_no,
          `Marked ${status}${autoEnroll ? " & enrolled student" : ""}`
        );
        return { ...prev, admissions: nextAdmissions, students: nextStudents, logs };
      });
      return { ok: true };
    },
    [state.admissions, state.students, supabaseEnabled, hydrateFromCloud, persistActivityLog]
  );

  const upsertStaff = useCallback(
    (item: StaffProfile): { ok: boolean; error?: string } => {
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
        if (!existing) {
          return {
            ok: false,
            error: "Ask this person to register on the website first, then assign their role in Staff Management or Supabase.",
          };
        }
        const client = createBrowserSupabaseClient();
        if (client) {
          const { full_name, phone, designation, role, permissions, is_active } = item;
          void sendMutation(
            () =>
              client
                .from("profiles")
                .update({ full_name, phone, designation, role, permissions, is_active })
                .eq("id", item.id),
            {
              action: "UPDATE_STAFF",
              entity_type: "profiles",
              entity_id: item.id,
              details: `Updated ${item.full_name} (${item.role}, active=${item.is_active})`,
            }
          );
        }
      }
      setState((prev) => {
        const exists = prev.staff.some((s) => s.id === item.id);
        const action = exists ? "UPDATE_STAFF" : "CREATE_STAFF";
        const { logs } = makeLocalLog(prev, currentActorRef.current, action, "profiles", item.id, `${item.full_name} (${item.role})`);
        return {
          ...prev,
          staff: exists ? prev.staff.map((s) => (s.id === item.id ? item : s)) : [item, ...prev.staff],
          logs,
        };
      });
      return { ok: true };
    },
    [state.staff, supabaseEnabled, sendMutation]
  );

  const deleteStaff = useCallback(
    (id: string): { ok: boolean; error?: string } => {
      const target = state.staff.find((s) => s.id === id);
      if (target?.role === "super_admin") {
        const otherSuper = state.staff.filter((s) => s.id !== id && s.role === "super_admin" && s.is_active);
        if (otherSuper.length === 0) {
          return { ok: false, error: "Cannot deactivate or delete the last active Super Admin account." };
        }
      }
      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (client) {
          // Soft-deactivate to preserve audit history and production data
          void sendMutation(
            () => client.from("profiles").update({ is_active: false }).eq("id", id),
            {
              action: "DEACTIVATE_STAFF",
              entity_type: "profiles",
              entity_id: id,
              details: `Deactivated staff account ${target?.full_name || id}`,
            }
          );
        }
        setState((prev) => {
          const { logs } = makeLocalLog(
            prev,
            currentActorRef.current,
            "DEACTIVATE_STAFF",
            "profiles",
            id,
            `Deactivated staff account ${target?.full_name || id}`
          );
          return {
            ...prev,
            staff: prev.staff.map((s) => (s.id === id ? { ...s, is_active: false } : s)),
            logs,
          };
        });
        return { ok: true };
      }
      setState((prev) => {
        const { logs } = makeLocalLog(prev, currentActorRef.current, "DELETE_STAFF", "profiles", id, `Removed staff record ${id}`);
        return { ...prev, staff: prev.staff.filter((s) => s.id !== id), logs };
      });
      return { ok: true };
    },
    [state.staff, supabaseEnabled, sendMutation]
  );

  const saveAttendanceBatch = useCallback(
    async (records: AttendanceRecord[]): Promise<ActionResult> => {
      if (records.length === 0) return { ok: true };
      const dateLabel = records[0]?.attendance_date ?? "";
      const details = `Saved ${records.length} attendance entries for ${dateLabel}`;

      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (!client) return { ok: false, error: "Supabase client unavailable." };
        const rows = records.map((r) =>
          sanitizeRowForTable(
            "attendance_records",
            {
              student_id: r.student_id,
              course_id: r.course_id || null,
              attendance_date: r.attendance_date,
              status: r.status,
              remarks: r.remarks || "",
            },
            { mode: "upsert" }
          )
        );
        const res = await sendMutation(
          () => client.from("attendance_records").upsert(rows, { onConflict: "student_id,attendance_date" }),
          { action: "SAVE_ATTENDANCE", entity_type: "attendance_records", entity_id: dateLabel, details }
        );
        if (!res.ok) return res;
      }

      setState((prev) => {
        const map = new Map<string, AttendanceRecord>();
        prev.attendance.forEach((r) => map.set(`${r.student_id}_${r.attendance_date}`, r));
        records.forEach((r) => map.set(`${r.student_id}_${r.attendance_date}`, r));
        const { logs } = makeLocalLog(prev, currentActorRef.current, "SAVE_ATTENDANCE", "attendance_records", dateLabel, details);
        return {
          ...prev,
          attendance: Array.from(map.values()).sort((a, b) => b.attendance_date.localeCompare(a.attendance_date)),
          logs,
        };
      });
      return { ok: true };
    },
    [supabaseEnabled, sendMutation]
  );

  const submitContactMessage = useCallback(
    (data: Pick<ContactMessage, "name" | "phone" | "email" | "subject" | "message">): ContactMessage => {
      const entry: ContactMessage = {
        ...data,
        id: uid("msg"),
        status: "new",
        admin_notes: "",
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, messages: [entry, ...prev.messages] }));
      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (client) {
          void sendMutation(() =>
            client.from("contact_messages").insert({
              name: entry.name,
              phone: entry.phone,
              email: entry.email,
              subject: entry.subject,
              message: entry.message,
            })
          );
        }
      }
      return entry;
    },
    [supabaseEnabled, sendMutation]
  );

  const updateMessageStatus = useCallback(
    (id: string, status: ContactMessage["status"], admin_notes?: string) => {
      const details = `Marked message ${status}`;
      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (client) {
          void sendMutation(
            () =>
              client
                .from("contact_messages")
                .update(admin_notes === undefined ? { status } : { status, admin_notes })
                .eq("id", id),
            { action: "UPDATE_MESSAGE", entity_type: "contact_messages", entity_id: id, details }
          );
        }
      }
      setState((prev) => {
        const { logs } = makeLocalLog(prev, currentActorRef.current, "UPDATE_MESSAGE", "contact_messages", id, details);
        return {
          ...prev,
          messages: prev.messages.map((m) =>
            m.id === id ? { ...m, status, admin_notes: admin_notes ?? m.admin_notes } : m
          ),
          logs,
        };
      });
    },
    [supabaseEnabled, sendMutation]
  );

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

  /**
   * Authorized, non-destructive (UPSERT-only) backup restoration.
   * - Never deletes existing production records.
   * - Never modifies profiles (preserves Primary Super Admin & RBAC permissions).
   * - Writes directly to Supabase in dependency order when connected.
   */
  const restoreBackupJson = useCallback(
    async (
      parsed: AppDatabaseState
    ): Promise<{ ok: boolean; error?: string; summary?: RestoreSummary }> => {
      const validation = validateBackupSnapshot(parsed);
      if (!validation.ok) {
        return { ok: false, error: validation.error };
      }
      const snapshot = validation.data;

      if (!supabaseEnabled) {
        setState((prev) => {
          const { logs } = makeLocalLog(
            prev,
            currentActorRef.current,
            "RESTORE_BACKUP",
            "system",
            "snapshot",
            "Restored local preview snapshot from JSON backup"
          );
          return { ...snapshot, logs };
        });
        return {
          ok: true,
          summary: {
            totalRestored: snapshot.courses.length + snapshot.students.length,
            tables: [],
            skippedProfiles: true,
          },
        };
      }

      const client = createBrowserSupabaseClient();
      if (!client) {
        return { ok: false, error: "Supabase client unavailable." };
      }

      const actor = await loadCurrentActor(client);
      if (!actor || !validateRestoreRole(actor.role, actor.is_active)) {
        return {
          ok: false,
          error: "Permission denied: Only an active Super Admin or Admin can restore backups to Supabase.",
        };
      }

      setSyncStatus("syncing");
      const tableResults: RestoreTableResult[] = [];
      let totalRestored = 0;

      // 1. Settings (singleton id=1)
      try {
        const { error } = await executeWithRetry(async () =>
          client.from("site_settings").upsert({ id: 1, ...snapshot.settings })
        );
        if (error) throw error;
        tableResults.push({ table: "site_settings", count: 1, ok: true });
        totalRestored += 1;
      } catch (err) {
        tableResults.push({ table: "site_settings", count: 0, ok: false, error: formatSupabaseError(err) });
      }

      // 2. Ordered FK-safe UPSERT plan (ZERO deletes, profiles intentionally excluded!)
      const plan: { key: keyof AppDatabaseState; table: string; onConflict?: string }[] = [
        { key: "pages", table: "page_contents", onConflict: "slug" },
        { key: "courses", table: "courses", onConflict: "id" },
        { key: "team", table: "team_members", onConflict: "id" },
        { key: "notices", table: "notices", onConflict: "id" },
        { key: "news", table: "news_posts", onConflict: "id" },
        { key: "events", table: "events", onConflict: "id" },
        { key: "albums", table: "gallery_albums", onConflict: "id" },
        { key: "galleryItems", table: "gallery_items", onConflict: "id" },
        { key: "testimonials", table: "testimonials", onConflict: "id" },
        { key: "faqs", table: "faqs", onConflict: "id" },
        { key: "admissions", table: "admission_applications", onConflict: "id" },
        { key: "students", table: "students", onConflict: "id" },
        { key: "attendance", table: "attendance_records", onConflict: "student_id,attendance_date" },
        { key: "fees", table: "fee_records", onConflict: "id" },
        { key: "results", table: "results", onConflict: "id" },
        { key: "certificates", table: "certificates", onConflict: "id" },
        { key: "messages", table: "contact_messages", onConflict: "id" },
      ];

      for (const step of plan) {
        const list = snapshot[step.key];
        if (!Array.isArray(list) || list.length === 0) continue;
        try {
          const rows = list.map((item) =>
            sanitizeRowForTable(step.table, item as object, { mode: "restore" })
          );
          await executeWithRetry(async () => {
            const { error } = step.onConflict
              ? await client.from(step.table).upsert(rows, { onConflict: step.onConflict })
              : await client.from(step.table).upsert(rows);
            if (error) throw error;
          });
          tableResults.push({ table: step.table, count: rows.length, ok: true });
          totalRestored += rows.length;
        } catch (err) {
          tableResults.push({
            table: step.table,
            count: 0,
            ok: false,
            error: formatSupabaseError(err),
          });
        }
      }

      const failed = tableResults.filter((t) => !t.ok);
      await persistActivityLog(
        "RESTORE_BACKUP",
        "system",
        "snapshot",
        `Non-destructive backup restore completed: ${totalRestored} record(s) upserted, ${failed.length} table error(s), profiles preserved`
      );
      await hydrateFromCloud();

      const summary: RestoreSummary = {
        totalRestored,
        tables: tableResults,
        skippedProfiles: true,
      };

      if (failed.length > 0) {
        return {
          ok: false,
          error: `Partial restore: ${totalRestored} record(s) saved, ${failed.length} table(s) failed (${failed.map((f) => `${f.table}: ${f.error}`).join(" | ")}).`,
          summary,
        };
      }

      return { ok: true, summary };
    },
    [supabaseEnabled, loadCurrentActor, persistActivityLog, hydrateFromCloud]
  );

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
        syncStatus,
        syncError,
        lastSyncedAt,
        currentActor,
        refreshFromCloud: hydrateFromCloud,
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
