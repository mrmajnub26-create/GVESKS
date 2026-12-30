"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  Database,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Inbox,
  IndianRupee,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Newspaper,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { isSupabaseConfigured, createBrowserSupabaseClient } from "@/lib/supabase/client";
import { AdminSettingsPanel, AdminPagesEditor, AdminTeamTestimonialsFaqPanel } from "@/components/admin/AdminCmsModules";
import { AdminCoursesPanel, AdminNoticesPanel, AdminNewsEventsPanel, AdminGalleryPanel } from "@/components/admin/AdminAcademicModules";
import {
  AdminAdmissionsPanel,
  AdminAttendancePanel,
  AdminCertificatesPanel,
  AdminFeesPanel,
  AdminResultsPanel,
  AdminStudentsPanel,
} from "@/components/admin/AdminInstituteModules";
import {
  AdminBackupPanel,
  AdminLogsPanel,
  AdminMessagesPanel,
  AdminSecurityPanel,
  AdminStaffPanel,
} from "@/components/admin/AdminSystemModules";
import { AdminEmployeeManagementPanel } from "@/components/admin/AdminEmployeeModules";

type AdminSection =
  | "overview"
  | "employee_portal"
  | "admissions_all"
  | "admissions_pending"
  | "admissions_approved"
  | "admissions_rejected"
  | "courses"
  | "students"
  | "staff"
  | "notices"
  | "news"
  | "gallery"
  | "results"
  | "certificates"
  | "attendance"
  | "fees"
  | "messages"
  | "settings"
  | "pages"
  | "community"
  | "backup"
  | "logs"
  | "security";

const NAV_ITEMS: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Dashboard Overview", icon: LayoutDashboard },
  { id: "employee_portal", label: "Employee Management", icon: Users },
  { id: "admissions_all", label: "New Admissions", icon: FileText },
  { id: "admissions_approved", label: "Approved Applications", icon: UserCheck },
  { id: "admissions_pending", label: "Pending Applications", icon: FileText },
  { id: "admissions_rejected", label: "Rejected Applications", icon: FileText },
  { id: "courses", label: "Course Management", icon: BookOpen },
  { id: "students", label: "Student Management", icon: GraduationCap },
  { id: "staff", label: "Staff & Users", icon: Users },
  { id: "notices", label: "Notice Management", icon: Bell },
  
  { id: "gallery", label: "Gallery Management", icon: ImageIcon },
  { id: "results", label: "Result Management", icon: Award },
  
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
 
  
  { id: "settings", label: "Website Settings", icon: Settings },
  { id: "pages", label: "Page Content Editor", icon: FileText },
  { id: "community", label: "Team / Stories / FAQs", icon: Users },
  { id: "backup", label: "Backup & Restore", icon: Database },
  { id: "logs", label: "Admin Activity Logs", icon: Activity },
  { id: "security", label: "Security & Analytics", icon: Lock },
];

export default function AdminDashboardPage() {
  const { state, supabaseEnabled, syncStatus, syncError, lastSyncedAt, refreshFromCloud } = useAppStore();
  const [section, setSection] = useState<AdminSection>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Auth gate
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!isSupabaseConfigured()) return;
      const supabase = createBrowserSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !active) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .single();
      if (active && profile && profile.is_active && ["super_admin", "admin", "staff", "teacher"].includes(profile.role)) {
        setAuthenticated(true);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setLoading(true);

    if (isSupabaseConfigured()) {
      const supabase = createBrowserSupabaseClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error || !data.user) {
          setAuthError(error?.message || "Invalid credentials.");
          setLoading(false);
          return;
        }
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, is_active")
          .eq("id", data.user.id)
          .single();

        if (!profile || !profile.is_active || !["super_admin", "admin", "staff", "teacher"].includes(profile.role)) {
          await supabase.auth.signOut();
          setAuthError("Access denied. This account does not have authorized Admin/Staff privileges.");
          setLoading(false);
          return;
        }
        setAuthenticated(true);
        setLoading(false);
        return;
      }
    }

    setLoading(false);
    setAuthenticated(true);
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured()) {
      await createBrowserSupabaseClient()?.auth.signOut();
    }
    setAuthenticated(false);
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen navy-panel flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl border-t-4 border-t-gold-500">
          <div className="text-center mb-6">
            <img
              src={state.settings.logo_url || "/images/emblem-logo.jpg"}
              alt={state.settings.org_name}
              className="mx-auto h-16 w-16 rounded-full border border-gold-300 object-cover p-0.5"
            />
            <h1 className="mt-3 font-display text-2xl font-bold text-navy-900">
              Super Admin Login
            </h1>
            <p className="mt-1 text-xs text-ink-500">{state.settings.org_name}</p>
          </div>

          {!supabaseEnabled && (
            <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>Preview Mode (Supabase Not Connected):</strong> Real authentication enforces Supabase Auth + RLS once you configure <code>.env.local</code>. You may click below to inspect and test all 22 Admin modules locally.
            </div>
          )}

          {authError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Admin Email</label>
              <input
                type="email"
                required={supabaseEnabled}
                placeholder="owner@gvesks.in"
                className="input-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Password</label>
              <input
                type="password"
                required={supabaseEnabled}
                placeholder="••••••••"
                className="input-field"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className="btn-navy w-full rounded-lg py-3 text-sm disabled:opacity-60">
              {loading ? "Verifying..." : supabaseEnabled ? "Sign In Securely" : "Open Admin Dashboard Preview"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between text-xs text-ink-500">
            <Link href="/" className="hover:text-navy-900 underline">← Back to Website</Link>
            <Link href="/student/login" className="hover:text-navy-900 underline">Student Login</Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingCount = state.admissions.filter((a) => a.status === "pending").length;
  const approvedCount = state.admissions.filter((a) => a.status === "approved").length;
  const rejectedCount = state.admissions.filter((a) => a.status === "rejected").length;
  const unreadMessages = state.messages.filter((m) => m.status === "new").length;

  return (
    <div className="min-h-screen bg-surface-subtle flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 navy-panel text-white flex flex-col transition-transform lg:static lg:translate-x-0 ${
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      }`}>
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src={state.settings.logo_url || "/images/emblem-logo.jpg"} alt="Logo" className="h-9 w-9 rounded-full bg-white object-cover p-0.5" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold truncate">GVESKS Admin</p>
              <p className="text-[10px] text-gold-300 uppercase tracking-wider">Super Admin</p>
            </div>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-white/80">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { setSection(item.id); setSidebarOpen(false); }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  active ? "bg-gold-500 text-navy-950 font-semibold" : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-3 space-y-2">
          <Link href="/" className="block w-full rounded-lg bg-white/10 px-3 py-2 text-center text-xs font-semibold hover:bg-white/20">
            View Public Website
          </Link>
          <button type="button" onClick={handleLogout} className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs text-red-200 hover:bg-red-500/20">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border-subtle bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSidebarOpen(true)} className="lg:hidden rounded-lg border border-border-subtle p-2">
              <Menu className="h-5 w-5 text-navy-900" />
            </button>
            <h1 className="font-display text-lg font-bold text-navy-900 truncate">
              {NAV_ITEMS.find((i) => i.id === section)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {supabaseEnabled && (
              <button
                type="button"
                onClick={() => void refreshFromCloud()}
                disabled={syncStatus === "syncing"}
                title={lastSyncedAt ? `Last synced: ${new Date(lastSyncedAt).toLocaleTimeString("en-IN")}` : "Sync latest records from Supabase"}
                className="rounded-lg border border-border-subtle bg-white px-2.5 py-1 text-[11px] font-semibold text-navy-900 hover:bg-surface-subtle disabled:opacity-60"
              >
                {syncStatus === "syncing" ? "Syncing..." : "Sync Now"}
              </button>
            )}
            <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
              !supabaseEnabled
                ? "bg-amber-100 text-amber-800"
                : syncStatus === "error"
                ? "bg-red-100 text-red-700"
                : syncStatus === "offline"
                ? "bg-amber-100 text-amber-800"
                : syncStatus === "syncing"
                ? "bg-blue-100 text-blue-700"
                : "bg-emerald-100 text-emerald-700"
            }`}>
              {!supabaseEnabled
                ? "Local Preview Mode"
                : syncStatus === "error"
                ? "Sync Error"
                : syncStatus === "offline"
                ? "Offline"
                : syncStatus === "syncing"
                ? "Syncing..."
                : "Synced"}
            </span>
          </div>
        </header>

        {supabaseEnabled && syncError && (
          <div className="mx-4 mt-4 sm:mx-6 lg:mx-8 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span><strong>Sync Notice:</strong> {syncError}</span>
            <button type="button" onClick={() => void refreshFromCloud()} className="underline font-semibold">
              Retry Sync
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {section === "overview" && (
            <div className="space-y-8">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  { label: "Total Students", value: state.students.length, onClick: () => setSection("students") },
                  { label: "New Admissions", value: state.admissions.length, onClick: () => setSection("admissions_all") },
                  { label: "Approved", value: approvedCount, onClick: () => setSection("admissions_approved") },
                  { label: "Pending", value: pendingCount, onClick: () => setSection("admissions_pending") },
                  { label: "Rejected", value: rejectedCount, onClick: () => setSection("admissions_rejected") },
                ].map((kpi) => (
                  <button
                    key={kpi.label}
                    type="button"
                    onClick={kpi.onClick}
                    className="surface-card rounded-2xl border-t-4 border-t-gold-500 p-5 text-left"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{kpi.label}</p>
                    <p className="mt-2 font-display text-3xl font-bold text-navy-900">{kpi.value}</p>
                  </button>
                ))}
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                <div className="surface-card rounded-2xl p-6 space-y-2">
                  <p className="text-xs font-semibold uppercase text-gold-700">Published Courses</p>
                  <p className="text-2xl font-bold text-navy-900">{state.courses.filter((c) => c.is_published).length}</p>
                  <button type="button" onClick={() => setSection("courses")} className="text-xs font-semibold text-navy-800 underline">Manage Courses →</button>
                </div>
                <div className="surface-card rounded-2xl p-6 space-y-2">
                  <p className="text-xs font-semibold uppercase text-gold-700">Published Notices</p>
                  <p className="text-2xl font-bold text-navy-900">{state.notices.filter((n) => n.is_published).length}</p>
                  <button type="button" onClick={() => setSection("notices")} className="text-xs font-semibold text-navy-800 underline">Manage Notices →</button>
                </div>
                             </div>

              <div className="surface-card rounded-2xl p-6">
                <h2 className="font-display text-xl font-bold text-navy-900 mb-3">Quick Actions</h2>
                <div className="flex flex-wrap gap-2.5">
                  <button type="button" onClick={() => setSection("employee_portal")} className="rounded-lg bg-[#0E47A1] px-4 py-2 text-xs font-bold text-white">Employee Management</button>
                  <Link href="/employee" className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-[#0E47A1]">Open Employee App →</Link>
                  <button type="button" onClick={() => setSection("settings")} className="btn-navy rounded-lg px-4 py-2 text-xs">Edit Logo & Hero</button>
                  <button type="button" onClick={() => setSection("courses")} className="btn-gold rounded-lg px-4 py-2 text-xs">Add Course</button>
                  <button type="button" onClick={() => setSection("notices")} className="rounded-lg border border-border-subtle bg-white px-4 py-2 text-xs font-semibold">Publish Notice</button>
                 
                  <button type="button" onClick={() => setSection("backup")} className="rounded-lg border border-border-subtle bg-white px-4 py-2 text-xs font-semibold">Download Backup</button>
                </div>
              </div>
            </div>
          )}

          {section === "employee_portal" && <AdminEmployeeManagementPanel />}
          {section === "admissions_all" && <AdminAdmissionsPanel filterStatus="all" />}
          {section === "admissions_pending" && <AdminAdmissionsPanel filterStatus="pending" />}
          {section === "admissions_approved" && <AdminAdmissionsPanel filterStatus="approved" />}
          {section === "admissions_rejected" && <AdminAdmissionsPanel filterStatus="rejected" />}
          {section === "courses" && <AdminCoursesPanel />}
          {section === "students" && <AdminStudentsPanel />}
          {section === "staff" && <AdminStaffPanel />}
          {section === "notices" && <AdminNoticesPanel />}
          {section === "news" && <AdminNewsEventsPanel />}
          {section === "gallery" && <AdminGalleryPanel />}
          {section === "results" && <AdminResultsPanel />}
          {section === "certificates" && <AdminCertificatesPanel />}
          {section === "attendance" && <AdminAttendancePanel />}
          {section === "fees" && <AdminFeesPanel />}
          {section === "messages" && <AdminMessagesPanel />}
          {section === "settings" && <AdminSettingsPanel />}
          {section === "pages" && <AdminPagesEditor />}
          {section === "community" && <AdminTeamTestimonialsFaqPanel />}
          {section === "backup" && <AdminBackupPanel />}
          {section === "logs" && <AdminLogsPanel />}
          {section === "security" && <AdminSecurityPanel />}
        </main>
      </div>
    </div>
  );
}
