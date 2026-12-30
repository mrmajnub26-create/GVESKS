"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileCheck2,
  FileText,
  FolderOpen,
  Home,
  LogOut,
  Plane,
  Receipt,
  RefreshCw,
  ShieldCheck,
  User,
  UserCheck,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { executeWithRetry, formatSupabaseError, isRetryableError } from "@/lib/sync-utils";
import { getPrivateDocumentSignedUrl, uploadPrivateDocument } from "@/lib/storage-utils";
import {
  enqueueOfflineItem,
  flushOfflineQueue,
  loadOfflineQueue,
  saveOfflineQueue,
  type OfflineQueueItem,
} from "@/lib/offline-queue";
import {
  getGreetingByHour,
  getRemainingLeaveBalance,
  hasDuplicateAttendance,
  isAuthorizedEmployeeRole,
  summarizeAttendanceMonth,
} from "@/lib/employee-utils";
import type {
  EmployeeAttendanceRecord,
  EmployeeDashboardBundle,
  EmployeeDocument,
  EmployeeDpr,
  EmployeeHoliday,
  EmployeeLeaveBalance,
  EmployeeLeaveRequest,
  EmployeeNotification,
  EmployeeOnboardingRecord,
  EmployeeProfile,
  EmployeeSalarySlip,
  EmployeeTaClaim,
  EmployeeTravelPlan,
  LeaveType,
} from "@/types/employee";
import {
  AttendanceModuleView,
  CalendarHolidayView,
  DigitalIdCardView,
  DprModuleView,
  EmployeeDocsModuleView,
  LeaveModuleView,
  OnboardingModuleView,
  SalarySlipModuleView,
  TaModuleView,
  TravelPlanModuleView,
} from "@/components/employee/EmployeeModuleViews";

type BottomTab = "home" | "attendance" | "profile";
type ActiveModule =
  | null
  | "attendance"
  | "leave"
  | "calendar"
  | "salary"
  | "onboarding"
  | "travel"
  | "docs"
  | "dpr"
  | "view_docs"
  | "ta"
  | "id_card"
  | "profile";

const PREVIEW_STORAGE_KEY = "gvesks_emp_preview_v1";

function createDefaultBundle(): EmployeeDashboardBundle {
  const year = new Date().getFullYear();
  return {
    profile: {
      id: "00000000-0000-4000-8000-000000000001",
      full_name: "Employee Preview",
      email: "staff@gvesks.in",
      phone: "6201687379",
      role: "staff",
      designation: "Program Coordinator",
      employee_code: `GVEMP-${year}-001`,
      department: "Education & Training",
      joining_date: new Date().toISOString().slice(0, 10),
      blood_group: "O+",
      emergency_contact: "",
      address: "Bundu, Jharkhand",
      avatar_url: "",
      is_active: true,
    },
    attendance: [],
    leaveBalance: {
      id: "preview-bal",
      employee_id: "00000000-0000-4000-8000-000000000001",
      year,
      casual_total: 12,
      casual_used: 0,
      sick_total: 10,
      sick_used: 0,
      other_total: 5,
      other_used: 0,
    },
    leaves: [],
    holidays: [],
    salarySlips: [],
    onboarding: null,
    travelPlans: [],
    documents: [],
    dprs: [],
    taClaims: [],
    notifications: [],
  };
}

const MODULE_ITEMS: {
  id: Exclude<ActiveModule, null>;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tileBg: string;
  iconColor: string;
}[] = [
  { id: "attendance", label: "Attendance", subtitle: "Daily log", icon: CalendarCheck, tileBg: "bg-emerald-50", iconColor: "text-emerald-600" },
  { id: "leave", label: "Leave", subtitle: "Apply & track", icon: CalendarDays, tileBg: "bg-blue-50", iconColor: "text-blue-600" },
  { id: "calendar", label: "Calendar & Holiday", subtitle: "Events", icon: Calendar, tileBg: "bg-indigo-50", iconColor: "text-indigo-600" },
  { id: "salary", label: "Salary Slip", subtitle: "PDF & share", icon: Wallet, tileBg: "bg-cyan-50", iconColor: "text-cyan-700" },
  { id: "onboarding", label: "Onboarding", subtitle: "Joining info", icon: UserCheck, tileBg: "bg-sky-50", iconColor: "text-sky-700" },
  { id: "travel", label: "Travel Plan", subtitle: "Trips", icon: Plane, tileBg: "bg-violet-50", iconColor: "text-violet-600" },
  { id: "docs", label: "Employee Docs", subtitle: "Upload", icon: FileText, tileBg: "bg-amber-50", iconColor: "text-amber-700" },
  { id: "dpr", label: "DPR", subtitle: "Daily report", icon: ClipboardList, tileBg: "bg-teal-50", iconColor: "text-teal-700" },
  { id: "view_docs", label: "View Docs", subtitle: "My files", icon: FolderOpen, tileBg: "bg-slate-100", iconColor: "text-slate-700" },
  { id: "ta", label: "TA", subtitle: "Allowance", icon: Receipt, tileBg: "bg-rose-50", iconColor: "text-rose-600" },
  { id: "id_card", label: "ID Card", subtitle: "Digital QR", icon: CreditCard, tileBg: "bg-blue-100", iconColor: "text-[#0E47A1]" },
  { id: "profile", label: "My Profile", subtitle: "Account", icon: User, tileBg: "bg-blue-50", iconColor: "text-[#1D4ED8]" },
];

const EMPLOYEE_REALTIME_TABLES = [
  "employee_attendance",
  "employee_leave_balances",
  "employee_leaves",
  "employee_holidays",
  "employee_salary_slips",
  "employee_onboarding",
  "employee_travel_plans",
  "employee_documents",
  "employee_dprs",
  "employee_ta_claims",
  "employee_notifications",
] as const;

export function EmployeePortalClient() {
  const { state, supabaseEnabled } = useAppStore();
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  const [bundle, setBundle] = useState<EmployeeDashboardBundle>(createDefaultBundle);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);

  const [tab, setTab] = useState<BottomTab>("home");
  const [activeModule, setActiveModule] = useState<ActiveModule>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const [profileForm, setProfileForm] = useState({
    full_name: "",
    phone: "",
    blood_group: "",
    emergency_contact: "",
    address: "",
  });

  const mountedRef = useRef(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      if (mountedRef.current) setToast(null);
    }, 3000);
  }, []);

  const queueOfflineAction = useCallback(
    (item: Omit<OfflineQueueItem, "attempts" | "createdAt">) => {
      const storage = typeof window !== "undefined" ? window.localStorage : null;
      const current = loadOfflineQueue(storage);
      const { queue, added } = enqueueOfflineItem(current, item);
      saveOfflineQueue(storage, queue);
      if (mountedRef.current) setPendingQueueCount(queue.length);
      return added;
    },
    []
  );

  const replayOfflineQueue = useCallback(async () => {
    if (!supabaseEnabled || typeof window === "undefined" || !navigator.onLine) return;
    const queue = loadOfflineQueue(window.localStorage);
    if (queue.length === 0) {
      if (mountedRef.current) setPendingQueueCount(0);
      return;
    }
    const client = createBrowserSupabaseClient();
    if (!client) return;

    const result = await flushOfflineQueue(queue, async (entry) => {
      if (entry.type === "attendance_check_in") {
        const { error } = await client.from("employee_attendance").insert(entry.payload);
        return { ok: !error, error };
      }
      if (entry.type === "leave_apply") {
        const { error } = await client.from("employee_leaves").insert(entry.payload);
        return { ok: !error, error };
      }
      if (entry.type === "travel_apply") {
        const { error } = await client.from("employee_travel_plans").insert(entry.payload);
        return { ok: !error, error };
      }
      if (entry.type === "dpr_submit") {
        const { error } = await client.from("employee_dprs").insert(entry.payload);
        return { ok: !error, error };
      }
      if (entry.type === "ta_submit") {
        const { error } = await client.from("employee_ta_claims").insert(entry.payload);
        return { ok: !error, error };
      }
      if (entry.type === "profile_update") {
        const { id, ...fields } = entry.payload;
        const { error } = await client.from("profiles").update(fields).eq("id", String(id));
        return { ok: !error, error };
      }
      return { ok: true };
    });

    saveOfflineQueue(window.localStorage, result.remaining);
    if (mountedRef.current) setPendingQueueCount(result.remaining.length);
    if (result.syncedCount > 0) {
      showToast(`Synced ${result.syncedCount} queued offline update(s)!`);
    }
  }, [supabaseEnabled, showToast]);

  const persistPreviewBundle = useCallback((next: EmployeeDashboardBundle) => {
    setBundle(next);
    try {
      window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in preview mode
    }
  }, []);

  const loadEmployeeData = useCallback(async () => {
    if (!supabaseEnabled) {
      try {
        const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as EmployeeDashboardBundle;
          setBundle(parsed);
          setProfileForm({
            full_name: parsed.profile.full_name || "",
            phone: parsed.profile.phone || "",
            blood_group: parsed.profile.blood_group || "",
            emergency_contact: parsed.profile.emergency_contact || "",
            address: parsed.profile.address || "",
          });
        }
      } catch {
        // Ignore corrupted preview cache
      }
      setAuthChecked(true);
      return;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setOffline(true);
      setSyncError("Offline mode: showing last synced employee records.");
      setAuthChecked(true);
      return;
    }

    const client = createBrowserSupabaseClient();
    if (!client) {
      setAuthChecked(true);
      return;
    }

    setLoading(true);
    setOffline(false);

    try {
      const { data: { user } } = await client.auth.getUser();
      if (!user) {
        if (mountedRef.current) {
          setAuthenticated(false);
          setAuthChecked(true);
          setLoading(false);
        }
        return;
      }

      const { data: prof, error: profErr } = await client
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profErr || !prof || !isAuthorizedEmployeeRole(prof.role, Boolean(prof.is_active))) {
        if (mountedRef.current) {
          setAuthenticated(false);
          setAuthError("Access denied. Please sign in with an authorized GVESKS Employee/Admin account.");
          setAuthChecked(true);
          setLoading(false);
        }
        return;
      }

      const year = new Date().getFullYear();
      const employeeProfile: EmployeeProfile = {
        id: prof.id,
        full_name: prof.full_name || user.email || "Employee",
        email: prof.email || user.email || "",
        phone: prof.phone || "",
        role: prof.role,
        designation: prof.designation || prof.role.replace("_", " "),
        employee_code: prof.employee_code || `GVEMP-${year}-${String(prof.id).slice(0, 4).toUpperCase()}`,
        department: prof.department || "",
        joining_date: prof.joining_date || "",
        blood_group: prof.blood_group || "",
        emergency_contact: prof.emergency_contact || "",
        address: prof.address || "",
        avatar_url: prof.avatar_url || "",
        is_active: Boolean(prof.is_active),
      };

      const [
        attRes,
        balRes,
        lvRes,
        holRes,
        salRes,
        onbRes,
        tpRes,
        docRes,
        dprRes,
        taRes,
        notifRes,
      ] = await executeWithRetry(() =>
        Promise.all([
          client.from("employee_attendance").select("*").eq("employee_id", user.id).order("attendance_date", { ascending: false }).limit(120),
          client.from("employee_leave_balances").select("*").eq("employee_id", user.id).eq("year", year).maybeSingle(),
          client.from("employee_leaves").select("*").eq("employee_id", user.id).order("created_at", { ascending: false }),
          client.from("employee_holidays").select("*").eq("is_published", true).order("holiday_date", { ascending: true }),
          client.from("employee_salary_slips").select("*").eq("employee_id", user.id).order("salary_year", { ascending: false }).order("salary_month", { ascending: false }),
          client.from("employee_onboarding").select("*").eq("employee_id", user.id).maybeSingle(),
          client.from("employee_travel_plans").select("*").eq("employee_id", user.id).order("created_at", { ascending: false }),
          client.from("employee_documents").select("*").eq("employee_id", user.id).order("created_at", { ascending: false }),
          client.from("employee_dprs").select("*").eq("employee_id", user.id).order("report_date", { ascending: false }),
          client.from("employee_ta_claims").select("*").eq("employee_id", user.id).order("created_at", { ascending: false }),
          client.from("employee_notifications").select("*").eq("recipient_id", user.id).order("created_at", { ascending: false }).limit(40),
        ])
      );

      const defaultBal: EmployeeLeaveBalance = {
        id: "",
        employee_id: user.id,
        year,
        casual_total: 12,
        casual_used: 0,
        sick_total: 10,
        sick_used: 0,
        other_total: 5,
        other_used: 0,
      };

      const migrationMissing = [attRes, balRes, lvRes, holRes, salRes, onbRes, tpRes, docRes, dprRes, taRes, notifRes].some(
        (r) => r.error?.code === "42P01"
      );

      if (mountedRef.current) {
        setBundle({
          profile: employeeProfile,
          attendance: (attRes.data as EmployeeAttendanceRecord[]) ?? [],
          leaveBalance: (balRes.data as EmployeeLeaveBalance) ?? defaultBal,
          leaves: (lvRes.data as EmployeeLeaveRequest[]) ?? [],
          holidays: (holRes.data as EmployeeHoliday[]) ?? [],
          salarySlips: (salRes.data as EmployeeSalarySlip[]) ?? [],
          onboarding: (onbRes.data as EmployeeOnboardingRecord) ?? null,
          travelPlans: (tpRes.data as EmployeeTravelPlan[]) ?? [],
          documents: (docRes.data as EmployeeDocument[]) ?? [],
          dprs: (dprRes.data as EmployeeDpr[]) ?? [],
          taClaims: (taRes.data as EmployeeTaClaim[]) ?? [],
          notifications: (notifRes.data as EmployeeNotification[]) ?? [],
        });
        setProfileForm({
          full_name: employeeProfile.full_name,
          phone: employeeProfile.phone,
          blood_group: employeeProfile.blood_group,
          emergency_contact: employeeProfile.emergency_contact,
          address: employeeProfile.address,
        });
        setAuthenticated(true);
        setAuthChecked(true);
        setSyncError(
          migrationMissing
            ? "Database migration 007_employee_management.sql is not applied yet. Please run it in Supabase SQL Editor."
            : null
        );
      }
    } catch (err) {
      if (mountedRef.current) {
        setSyncError(formatSupabaseError(err));
        setAuthChecked(true);
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [supabaseEnabled]);

  useEffect(() => {
    mountedRef.current = true;
    if (typeof window !== "undefined") {
      setPendingQueueCount(loadOfflineQueue(window.localStorage).length);
    }
    void (async () => {
      await replayOfflineQueue();
      await loadEmployeeData();
    })();

    const onOffline = () => {
      if (mountedRef.current) setOffline(true);
    };
    const onOnline = () => {
      if (mountedRef.current) {
        setOffline(false);
        void (async () => {
          await replayOfflineQueue();
          await loadEmployeeData();
        })();
      }
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    let channel: ReturnType<NonNullable<ReturnType<typeof createBrowserSupabaseClient>>["channel"]> | null = null;
    const client = supabaseEnabled ? createBrowserSupabaseClient() : null;
    const authSub = client?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        if (mountedRef.current) {
          setAuthenticated(false);
          setActiveModule(null);
        }
      } else if (event === "TOKEN_REFRESHED" || event === "SIGNED_IN") {
        window.setTimeout(() => {
          if (mountedRef.current) void loadEmployeeData();
        }, 0);
      }
    });

    if (client && authenticated) {
      try {
        let ch = client.channel("gvesks-employee-sync");
        for (const tbl of EMPLOYEE_REALTIME_TABLES) {
          ch = ch.on("postgres_changes", { event: "*", schema: "public", table: tbl }, () => {
            void loadEmployeeData();
          });
        }
        channel = ch.subscribe();
      } catch {
        // Ignore realtime fallback
      }
    }

    return () => {
      mountedRef.current = false;
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      authSub?.data.subscription.unsubscribe();
      if (channel && client) void client.removeChannel(channel);
    };
  }, [supabaseEnabled, authenticated, loadEmployeeData, replayOfflineQueue]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setLoginBusy(true);

    if (!isSupabaseConfigured()) {
      setLoginBusy(false);
      setAuthenticated(true);
      void loadEmployeeData();
      return;
    }

    const client = createBrowserSupabaseClient();
    if (!client) {
      setLoginBusy(false);
      setAuthError("Supabase unavailable.");
      return;
    }

    const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) {
      setLoginBusy(false);
      setAuthError(error?.message || "Invalid email or password.");
      return;
    }

    const { data: prof } = await client
      .from("profiles")
      .select("role, is_active")
      .eq("id", data.user.id)
      .single();

    if (!prof || !isAuthorizedEmployeeRole(prof.role, Boolean(prof.is_active))) {
      await client.auth.signOut();
      setLoginBusy(false);
      setAuthError("This account does not have Employee/Staff access. Students should use Student Portal.");
      return;
    }

    setLoginBusy(false);
    setAuthenticated(true);
    await loadEmployeeData();
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured()) {
      await createBrowserSupabaseClient()?.auth.signOut();
    }
    setAuthenticated(false);
    setActiveModule(null);
    setTab("home");
  };

  const handleViewPrivateFile = async (storedPath: string) => {
    if (!supabaseEnabled) {
      if (storedPath.startsWith("data:")) window.open(storedPath, "_blank", "noopener,noreferrer");
      else showToast("Private file preview requires Supabase connection.");
      return;
    }
    const client = createBrowserSupabaseClient();
    if (!client) return;
    const res = await getPrivateDocumentSignedUrl(client, storedPath, 300);
    if (!res.ok) return setSyncError(res.error);
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  const handleMarkToday = async (status: "present" | "half_day") => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    if (hasDuplicateAttendance(bundle.attendance, bundle.profile.id, todayStr)) {
      showToast("Attendance already marked for today.");
      return;
    }
    setBusy(true);
    setSyncError(null);
    try {
      if (!supabaseEnabled) {
        const rec: EmployeeAttendanceRecord = {
          id: crypto.randomUUID(),
          employee_id: bundle.profile.id,
          attendance_date: todayStr,
          status,
          check_in_time: nowTime,
          check_out_time: "",
          remarks: "",
        };
        persistPreviewBundle({ ...bundle, attendance: [rec, ...bundle.attendance] });
        showToast(`Marked ${status.replace("_", " ")} for today!`);
        return;
      }
      const payload = {
        employee_id: bundle.profile.id,
        attendance_date: todayStr,
        status,
        check_in_time: nowTime,
      };
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        queueOfflineAction({
          id: crypto.randomUUID(),
          idempotencyKey: `attendance:${bundle.profile.id}:${todayStr}`,
          type: "attendance_check_in",
          payload,
        });
        showToast("Offline: attendance queued and will sync automatically when online.");
        return;
      }
      const client = createBrowserSupabaseClient();
      if (!client) return;
      const { error } = await client.from("employee_attendance").insert(payload);
      if (error) {
        if (error.code === "23505") {
          showToast("Attendance already recorded for today.");
        } else if (isRetryableError(error)) {
          queueOfflineAction({
            id: crypto.randomUUID(),
            idempotencyKey: `attendance:${bundle.profile.id}:${todayStr}`,
            type: "attendance_check_in",
            payload,
          });
          showToast("Network unstable: attendance queued for auto-sync.");
        } else {
          setSyncError(formatSupabaseError(error));
        }
      } else {
        showToast(`Attendance synced (${status.replace("_", " ")})!`);
      }
      await loadEmployeeData();
    } finally {
      setBusy(false);
    }
  };

  const handleApplyLeave = async (payload: {
    leave_type: LeaveType;
    start_date: string;
    end_date: string;
    days_count: number;
    reason: string;
  }) => {
    setBusy(true);
    setSyncError(null);
    try {
      if (!supabaseEnabled) {
        const req: EmployeeLeaveRequest = {
          id: crypto.randomUUID(),
          employee_id: bundle.profile.id,
          ...payload,
          status: "pending",
          admin_remarks: "",
          created_at: new Date().toISOString(),
          reviewed_at: null,
        };
        persistPreviewBundle({ ...bundle, leaves: [req, ...bundle.leaves] });
        showToast("Leave request submitted!");
        return;
      }
      const client = createBrowserSupabaseClient();
      if (!client) return;
      const { error } = await client.from("employee_leaves").insert({
        employee_id: bundle.profile.id,
        ...payload,
        status: "pending",
      });
      if (error) setSyncError(formatSupabaseError(error));
      else showToast("Leave request sent for Admin approval.");
      await loadEmployeeData();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOnboarding = async (payload: {
    joining_date: string;
    department: string;
    reporting_manager: string;
    bank_name: string;
    bank_account_last4: string;
    ifsc_code: string;
    id_proof_type: string;
    id_proof_last4: string;
    notes: string;
    photoFile: File | null;
    proofFile: File | null;
  }) => {
    setBusy(true);
    setSyncError(null);
    try {
      let photo_path = bundle.onboarding?.photo_path || "";
      let id_proof_path = bundle.onboarding?.id_proof_path || "";

      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (!client) return;
        if (payload.photoFile) {
          const up = await uploadPrivateDocument(client, {
            folder: "employees",
            subFolder: bundle.profile.id,
            file: payload.photoFile,
            kind: "photo",
            maxMb: state.settings.upload_limits.max_photo_mb,
          });
          if (!up.ok) return setSyncError(up.error);
          photo_path = up.path;
        }
        if (payload.proofFile) {
          const up = await uploadPrivateDocument(client, {
            folder: "employees",
            subFolder: bundle.profile.id,
            file: payload.proofFile,
            kind: "document",
            maxMb: state.settings.upload_limits.max_document_mb,
          });
          if (!up.ok) return setSyncError(up.error);
          id_proof_path = up.path;
        }
        const { error } = await client.from("employee_onboarding").upsert(
          {
            employee_id: bundle.profile.id,
            joining_date: payload.joining_date || null,
            department: payload.department,
            reporting_manager: payload.reporting_manager,
            bank_name: payload.bank_name,
            bank_account_last4: payload.bank_account_last4,
            ifsc_code: payload.ifsc_code,
            id_proof_type: payload.id_proof_type,
            id_proof_last4: payload.id_proof_last4,
            photo_path,
            id_proof_path,
            notes: payload.notes,
            verification_status: "pending",
          },
          { onConflict: "employee_id" }
        );
        if (error) setSyncError(formatSupabaseError(error));
        else showToast("Onboarding details saved & sent for verification.");
        await loadEmployeeData();
        return;
      }

      persistPreviewBundle({
        ...bundle,
        onboarding: {
          id: bundle.onboarding?.id || crypto.randomUUID(),
          employee_id: bundle.profile.id,
          joining_date: payload.joining_date,
          department: payload.department,
          reporting_manager: payload.reporting_manager,
          bank_name: payload.bank_name,
          bank_account_last4: payload.bank_account_last4,
          ifsc_code: payload.ifsc_code,
          id_proof_type: payload.id_proof_type,
          id_proof_last4: payload.id_proof_last4,
          photo_path,
          id_proof_path,
          notes: payload.notes,
          verification_status: "pending",
          admin_remarks: "",
          verified_at: null,
        },
      });
      showToast("Onboarding saved (preview mode).");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitTravel = async (payload: {
    destination: string;
    start_date: string;
    end_date: string;
    purpose: string;
    estimated_cost: number;
  }) => {
    setBusy(true);
    setSyncError(null);
    try {
      if (!supabaseEnabled) {
        const tp: EmployeeTravelPlan = {
          id: crypto.randomUUID(),
          employee_id: bundle.profile.id,
          ...payload,
          status: "pending",
          admin_remarks: "",
          created_at: new Date().toISOString(),
        };
        persistPreviewBundle({ ...bundle, travelPlans: [tp, ...bundle.travelPlans] });
        showToast("Travel plan submitted!");
        return;
      }
      const client = createBrowserSupabaseClient();
      if (!client) return;
      const { error } = await client.from("employee_travel_plans").insert({
        employee_id: bundle.profile.id,
        ...payload,
        status: "pending",
      });
      if (error) setSyncError(formatSupabaseError(error));
      else showToast("Travel plan submitted for approval.");
      await loadEmployeeData();
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDoc = async (payload: { doc_type: string; title: string; file: File }) => {
    setBusy(true);
    setSyncError(null);
    try {
      if (!supabaseEnabled) {
        const doc: EmployeeDocument = {
          id: crypto.randomUUID(),
          employee_id: bundle.profile.id,
          doc_type: payload.doc_type,
          title: payload.title,
          file_path: payload.file.name,
          mime_type: payload.file.type,
          verification_status: "pending",
          admin_remarks: "",
          created_at: new Date().toISOString(),
        };
        persistPreviewBundle({ ...bundle, documents: [doc, ...bundle.documents] });
        showToast("Document added (preview mode).");
        return;
      }
      const client = createBrowserSupabaseClient();
      if (!client) return;
      const up = await uploadPrivateDocument(client, {
        folder: "employees",
        subFolder: bundle.profile.id,
        file: payload.file,
        kind: "document",
        maxMb: state.settings.upload_limits.max_document_mb,
      });
      if (!up.ok) return setSyncError(up.error);

      const { error } = await client.from("employee_documents").insert({
        employee_id: bundle.profile.id,
        doc_type: payload.doc_type,
        title: payload.title,
        file_path: up.path,
        mime_type: payload.file.type,
        verification_status: "pending",
      });
      if (error) setSyncError(formatSupabaseError(error));
      else showToast("Document uploaded securely!");
      await loadEmployeeData();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitDpr = async (payload: {
    report_date: string;
    title: string;
    work_description: string;
    progress_percent: number;
    photoFile: File | null;
  }) => {
    setBusy(true);
    setSyncError(null);
    try {
      let photo_path = "";
      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (!client) return;
        if (payload.photoFile) {
          const up = await uploadPrivateDocument(client, {
            folder: "employees",
            subFolder: bundle.profile.id,
            file: payload.photoFile,
            kind: "photo",
            maxMb: state.settings.upload_limits.max_photo_mb,
          });
          if (!up.ok) return setSyncError(up.error);
          photo_path = up.path;
        }
        const { error } = await client.from("employee_dprs").insert({
          employee_id: bundle.profile.id,
          report_date: payload.report_date,
          title: payload.title,
          work_description: payload.work_description,
          progress_percent: payload.progress_percent,
          photo_path,
          status: "submitted",
        });
        if (error) setSyncError(formatSupabaseError(error));
        else showToast("DPR submitted!");
        await loadEmployeeData();
        return;
      }

      const dpr: EmployeeDpr = {
        id: crypto.randomUUID(),
        employee_id: bundle.profile.id,
        report_date: payload.report_date,
        title: payload.title,
        work_description: payload.work_description,
        progress_percent: payload.progress_percent,
        photo_path: payload.photoFile?.name || "",
        status: "submitted",
        admin_remarks: "",
        created_at: new Date().toISOString(),
      };
      persistPreviewBundle({ ...bundle, dprs: [dpr, ...bundle.dprs] });
      showToast("DPR submitted (preview mode).");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitTa = async (payload: {
    travel_plan_id: string | null;
    claim_date: string;
    route_details: string;
    expense_details: string;
    amount: number;
    billFile: File | null;
  }) => {
    setBusy(true);
    setSyncError(null);
    try {
      let bill_path = "";
      if (supabaseEnabled) {
        const client = createBrowserSupabaseClient();
        if (!client) return;
        if (payload.billFile) {
          const up = await uploadPrivateDocument(client, {
            folder: "employees",
            subFolder: bundle.profile.id,
            file: payload.billFile,
            kind: "document",
            maxMb: state.settings.upload_limits.max_document_mb,
          });
          if (!up.ok) return setSyncError(up.error);
          bill_path = up.path;
        }
        const { error } = await client.from("employee_ta_claims").insert({
          employee_id: bundle.profile.id,
          travel_plan_id: payload.travel_plan_id,
          claim_date: payload.claim_date,
          route_details: payload.route_details,
          expense_details: payload.expense_details,
          amount: payload.amount,
          bill_path,
          approval_status: "pending",
          payment_status: "pending",
        });
        if (error) setSyncError(formatSupabaseError(error));
        else showToast("TA claim submitted!");
        await loadEmployeeData();
        return;
      }

      const claim: EmployeeTaClaim = {
        id: crypto.randomUUID(),
        employee_id: bundle.profile.id,
        travel_plan_id: payload.travel_plan_id,
        claim_date: payload.claim_date,
        route_details: payload.route_details,
        expense_details: payload.expense_details,
        amount: payload.amount,
        bill_path: payload.billFile?.name || "",
        approval_status: "pending",
        payment_status: "pending",
        admin_remarks: "",
        created_at: new Date().toISOString(),
      };
      persistPreviewBundle({ ...bundle, taClaims: [claim, ...bundle.taClaims] });
      showToast("TA claim submitted (preview mode).");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSyncError(null);
    try {
      if (!supabaseEnabled) {
        persistPreviewBundle({
          ...bundle,
          profile: { ...bundle.profile, ...profileForm },
        });
        showToast("Profile updated (preview mode).");
        return;
      }
      const client = createBrowserSupabaseClient();
      if (!client) return;
      // Only update safe personal fields — never touch role, permissions, or is_active!
      const { error } = await client
        .from("profiles")
        .update({
          full_name: profileForm.full_name.trim(),
          phone: profileForm.phone.trim(),
          blood_group: profileForm.blood_group.trim(),
          emergency_contact: profileForm.emergency_contact.trim(),
          address: profileForm.address.trim(),
        })
        .eq("id", bundle.profile.id);
      if (error) setSyncError(formatSupabaseError(error));
      else showToast("Profile saved!");
      await loadEmployeeData();
    } finally {
      setBusy(false);
    }
  };

  const handleMarkNotificationsRead = async () => {
    setNotifOpen(true);
    if (!supabaseEnabled) {
      persistPreviewBundle({
        ...bundle,
        notifications: bundle.notifications.map((n) => ({ ...n, is_read: true })),
      });
      return;
    }
    const client = createBrowserSupabaseClient();
    const unreadIds = bundle.notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (client && unreadIds.length > 0) {
      await client.from("employee_notifications").update({ is_read: true }).in("id", unreadIds);
      setBundle((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, is_read: true })),
      }));
    }
  };

  const unreadCount = useMemo(
    () => bundle.notifications.filter((n) => !n.is_read).length,
    [bundle.notifications]
  );

  const now = new Date();
  const greeting = getGreetingByHour(now.getHours());
  const dateLabel = now.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const monthSummary = summarizeAttendanceMonth(bundle.attendance, now.getFullYear(), now.getMonth());
  const casualLeft = getRemainingLeaveBalance(bundle.leaveBalance, "casual");
  const sickLeft = getRemainingLeaveBalance(bundle.leaveBalance, "sick");
  const otherLeft = getRemainingLeaveBalance(bundle.leaveBalance, "other");

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F3F7FF] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-blue-200 border-t-[#0E47A1]" />
          <p className="text-sm font-semibold text-slate-600">Loading GVESKS Employee Portal...</p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0E47A1] via-[#1565C0] to-[#1E40AF] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl">
          <div className="text-center">
            <img
              src={state.settings.logo_url || "/images/emblem-logo.jpg"}
              alt={state.settings.org_name}
              className="mx-auto h-16 w-16 rounded-full border-2 border-blue-200 object-cover shadow"
            />
            <h1 className="mt-3 text-2xl font-extrabold text-[#0E47A1]">Employee Dashboard</h1>
            <p className="text-xs text-slate-500 mt-1">{state.settings.org_name}</p>
          </div>

          {!supabaseEnabled && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Preview Mode:</strong> Supabase env vars are not set locally. Click below to test all 11 Employee modules.
            </div>
          )}

          {authError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{authError}</div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Official Email</label>
              <input
                type="email"
                required={supabaseEnabled}
                placeholder="staff@gvesks.in"
                className="input-field text-sm"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Password</label>
              <input
                type="password"
                required={supabaseEnabled}
                placeholder="••••••••"
                className="input-field text-sm"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full rounded-xl bg-[#0E47A1] py-3 text-sm font-bold text-white shadow-md hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {loginBusy ? "Signing In..." : supabaseEnabled ? "Sign In to Employee App" : "Open Employee Dashboard Preview"}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs text-slate-500">
            <Link href="/" className="underline hover:text-[#0E47A1]">← Website</Link>
            <Link href="/admin" className="underline hover:text-[#0E47A1]">Admin Panel</Link>
            <Link href="/student/login" className="underline hover:text-[#0E47A1]">Student Portal</Link>
          </div>
        </div>
      </div>
    );
  }

  const activeMeta = activeModule ? MODULE_ITEMS.find((m) => m.id === activeModule) : null;

  return (
    <div className="min-h-screen bg-[#F3F7FF] pb-24">
      {/* Premium Blue Header */}
      <header className="bg-gradient-to-br from-[#0E47A1] via-[#1565C0] to-[#2563EB] text-white rounded-b-[28px] shadow-lg">
        <div className="mx-auto max-w-lg px-4 pt-5 pb-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {activeModule && tab === "home" ? (
                <button
                  type="button"
                  onClick={() => setActiveModule(null)}
                  className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
                  aria-label="Back to dashboard"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              ) : (
                <img
                  src={state.settings.logo_url || "/images/emblem-logo.jpg"}
                  alt="GVESKS Logo"
                  className="h-11 w-11 rounded-full border-2 border-white/80 bg-white object-cover shrink-0 shadow"
                />
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-blue-100 truncate">
                  {activeMeta && tab === "home" ? activeMeta.subtitle : `${greeting} • ${dateLabel}`}
                </p>
                <h1 className="text-lg font-extrabold truncate leading-tight">
                  {activeMeta && tab === "home"
                    ? activeMeta.label
                    : tab === "attendance"
                    ? "Attendance"
                    : tab === "profile"
                    ? "My Profile"
                    : bundle.profile.full_name}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleMarkNotificationsRead()}
                className="relative rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveModule(null);
                  setTab("profile");
                }}
                className="h-9 w-9 rounded-full border-2 border-white/80 bg-white/20 flex items-center justify-center text-xs font-extrabold overflow-hidden"
                aria-label="Open profile"
              >
                {bundle.profile.avatar_url ? (
                  <img src={bundle.profile.avatar_url} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  (bundle.profile.full_name || "GE").slice(0, 2).toUpperCase()
                )}
              </button>
            </div>
          </div>

          {tab === "home" && !activeModule && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/12 px-3.5 py-2.5 backdrop-blur-sm border border-white/15">
              <div>
                <p className="text-xs font-bold text-white">
                  {bundle.profile.designation || bundle.profile.role.replace("_", " ")}
                </p>
                <p className="text-[11px] font-mono text-blue-100">
                  ID: {bundle.profile.employee_code} • Role: {bundle.profile.role.replace("_", " ").toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadEmployeeData()}
                className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/30"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Sync
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-lg px-4 pt-4 space-y-4">
        {offline && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0" /> Device is offline. Reconnect to sync changes to Supabase.
          </div>
        )}
        {pendingQueueCount > 0 && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900 flex items-center justify-between gap-2">
            <span><strong>{pendingQueueCount}</strong> offline update(s) waiting to sync.</span>
            <button
              type="button"
              onClick={() => void (async () => { await replayOfflineQueue(); await loadEmployeeData(); })()}
              className="font-bold underline text-[#0E47A1]"
            >
              Sync Now
            </button>
          </div>
        )}
        {syncError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 flex items-start justify-between gap-2">
            <span>{syncError}</span>
            <button type="button" onClick={() => setSyncError(null)} className="shrink-0"><X className="h-3.5 w-3.5" /></button>
          </div>
        )}
        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {toast}
          </div>
        )}

        {/* HOME TAB */}
        {tab === "home" && !activeModule && (
          <>
            {/* Monthly Snapshot KPIs */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
                <p className="text-xl font-extrabold text-emerald-600">{monthSummary.present}</p>
                <p className="text-[11px] font-semibold text-slate-500">Present</p>
              </div>
              <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
                <p className="text-xl font-extrabold text-orange-500">{monthSummary.half_day}</p>
                <p className="text-[11px] font-semibold text-slate-500">Half Day</p>
              </div>
              <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
                <p className="text-xl font-extrabold text-[#0E47A1]">{casualLeft + sickLeft + otherLeft}</p>
                <p className="text-[11px] font-semibold text-slate-500">Leave Left</p>
              </div>
            </div>

            {/* 3-Column Employee Module Grid */}
            <div className="rounded-3xl bg-white border border-blue-100 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-extrabold text-slate-900">Employee Services</h2>
                {(bundle.profile.role === "super_admin" || bundle.profile.role === "admin") && (
                  <Link href="/admin" className="text-[11px] font-bold text-[#0E47A1] underline">
                    Admin Control →
                  </Link>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {MODULE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === "profile") {
                          setActiveModule(null);
                          setTab("profile");
                        } else {
                          setActiveModule(item.id);
                        }
                      }}
                      className="flex flex-col items-center rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-center transition-all hover:border-blue-200 hover:bg-blue-50/70 active:scale-[0.98]"
                    >
                      <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.tileBg} shadow-sm`}>
                        <Icon className={`h-5 w-5 ${item.iconColor}`} />
                      </span>
                      <span className="mt-2 text-[11px] font-bold leading-tight text-slate-800">{item.label}</span>
                      <span className="text-[10px] text-slate-500 mt-0.5 truncate max-w-full">{item.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-blue-50 border border-blue-100 px-4 py-3 text-xs text-blue-900 flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#0E47A1] shrink-0" />
              <span>
                {supabaseEnabled
                  ? "Connected to Supabase with role-based access & real-time sync."
                  : "Preview Mode active. Connect Supabase to sync across devices."}
              </span>
            </div>
          </>
        )}

        {/* ACTIVE SUB-MODULE VIEWS */}
        {tab === "home" && activeModule === "attendance" && (
          <AttendanceModuleView
            profile={bundle.profile}
            attendance={bundle.attendance}
            holidays={bundle.holidays}
            busy={busy}
            onMarkToday={handleMarkToday}
            onRefresh={loadEmployeeData}
          />
        )}
        {tab === "home" && activeModule === "leave" && (
          <LeaveModuleView
            balance={bundle.leaveBalance}
            leaves={bundle.leaves}
            busy={busy}
            onApplyLeave={handleApplyLeave}
          />
        )}
        {tab === "home" && activeModule === "calendar" && (
          <CalendarHolidayView
            holidays={bundle.holidays}
            events={state.events}
            attendance={bundle.attendance}
          />
        )}
        {tab === "home" && activeModule === "salary" && (
          <SalarySlipModuleView
            slips={bundle.salarySlips}
            profile={bundle.profile}
            settings={state.settings}
          />
        )}
        {tab === "home" && activeModule === "onboarding" && (
          <OnboardingModuleView
            onboarding={bundle.onboarding}
            profile={bundle.profile}
            busy={busy}
            onSave={handleSaveOnboarding}
            onViewFile={handleViewPrivateFile}
          />
        )}
        {tab === "home" && activeModule === "travel" && (
          <TravelPlanModuleView
            plans={bundle.travelPlans}
            busy={busy}
            onSubmit={handleSubmitTravel}
          />
        )}
        {tab === "home" && activeModule === "docs" && (
          <EmployeeDocsModuleView
            documents={bundle.documents}
            onboarding={bundle.onboarding}
            busy={busy}
            onUpload={handleUploadDoc}
            onViewFile={handleViewPrivateFile}
          />
        )}
        {tab === "home" && activeModule === "view_docs" && (
          <EmployeeDocsModuleView
            documents={bundle.documents}
            onboarding={bundle.onboarding}
            readOnly
            busy={busy}
            onViewFile={handleViewPrivateFile}
          />
        )}
        {tab === "home" && activeModule === "dpr" && (
          <DprModuleView
            dprs={bundle.dprs}
            busy={busy}
            onSubmit={handleSubmitDpr}
            onViewFile={handleViewPrivateFile}
          />
        )}
        {tab === "home" && activeModule === "ta" && (
          <TaModuleView
            claims={bundle.taClaims}
            plans={bundle.travelPlans}
            busy={busy}
            onSubmit={handleSubmitTa}
            onViewFile={handleViewPrivateFile}
          />
        )}
        {tab === "home" && activeModule === "id_card" && (
          <DigitalIdCardView profile={bundle.profile} settings={state.settings} />
        )}

        {/* ATTENDANCE TAB (BOTTOM NAV) */}
        {tab === "attendance" && (
          <AttendanceModuleView
            profile={bundle.profile}
            attendance={bundle.attendance}
            holidays={bundle.holidays}
            busy={busy}
            onMarkToday={handleMarkToday}
            onRefresh={loadEmployeeData}
          />
        )}

        {/* PROFILE TAB (BOTTOM NAV) */}
        {tab === "profile" && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white border border-blue-100 p-5 shadow-sm text-center">
              <div className="mx-auto h-20 w-20 rounded-full border-4 border-blue-100 bg-blue-50 flex items-center justify-center overflow-hidden shadow">
                {bundle.profile.avatar_url ? (
                  <img src={bundle.profile.avatar_url} alt={bundle.profile.full_name} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-2xl font-extrabold text-[#0E47A1]">
                    {(bundle.profile.full_name || "GE").slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <h2 className="mt-3 text-xl font-extrabold text-slate-900">{bundle.profile.full_name}</h2>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                {bundle.profile.designation || bundle.profile.role.replace("_", " ")}
              </p>
              <p className="mt-1 font-mono text-xs text-slate-500">
                ID: {bundle.profile.employee_code} • {bundle.profile.department || "General"}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
                <p className="text-lg font-extrabold text-blue-700">{casualLeft}</p>
                <p className="text-[11px] font-semibold text-slate-500">Casual</p>
              </div>
              <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
                <p className="text-lg font-extrabold text-blue-700">{sickLeft}</p>
                <p className="text-[11px] font-semibold text-slate-500">Sick</p>
              </div>
              <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
                <p className="text-lg font-extrabold text-blue-700">{otherLeft}</p>
                <p className="text-[11px] font-semibold text-slate-500">Other</p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileCheck2 className="h-4 w-4 text-blue-700" /> Personal & Contact Details
              </h3>
              <input placeholder="Full Name" className="input-field text-sm" value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} />
              <input placeholder="Email (read-only)" disabled className="input-field text-sm bg-slate-50" value={bundle.profile.email} />
              <input placeholder="Phone Number" className="input-field text-sm" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Blood Group" className="input-field text-sm" value={profileForm.blood_group} onChange={(e) => setProfileForm({ ...profileForm, blood_group: e.target.value })} />
                <input placeholder="Emergency Contact" className="input-field text-sm" value={profileForm.emergency_contact} onChange={(e) => setProfileForm({ ...profileForm, emergency_contact: e.target.value })} />
              </div>
              <textarea rows={2} placeholder="Address" className="input-field text-sm" value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
              <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0E47A1] py-2.5 text-sm font-bold text-white disabled:opacity-60">
                {busy ? "Saving..." : "Save Profile Details"}
              </button>
            </form>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 py-3 text-sm font-bold text-red-700 hover:bg-red-100"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        )}
      </main>

      {/* Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl max-h-[75vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-base font-extrabold text-slate-900">Notifications</h3>
              <button type="button" onClick={() => setNotifOpen(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-2.5 flex-1">
              {bundle.notifications.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">No notifications yet.</p>
              ) : (
                bundle.notifications.map((n) => (
                  <div key={n.id} className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs">
                    <p className="font-bold text-slate-900">{n.title}</p>
                    <p className="text-slate-600 mt-0.5">{n.body}</p>
                    <p className="text-[10px] text-slate-400 mt-1">{new Date(n.created_at).toLocaleString("en-IN")}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed 3-Tab Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-blue-100 bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(14,71,161,0.08)]">
        <div className="mx-auto max-w-lg grid grid-cols-3 h-16">
          {(
            [
              { id: "home", label: "Home", icon: Home },
              { id: "attendance", label: "Attendance", icon: CalendarCheck },
              { id: "profile", label: "Profile", icon: User },
            ] as const
          ).map((nav) => {
            const Icon = nav.icon;
            const isActive = tab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  setTab(nav.id);
                  if (nav.id !== "home") setActiveModule(null);
                  else setActiveModule(null);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                  isActive ? "text-[#0E47A1]" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <span className={`rounded-full px-4 py-1 ${isActive ? "bg-blue-100" : ""}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span>{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
