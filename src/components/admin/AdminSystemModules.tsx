"use client";

import React, { useState } from "react";
import { Download, RotateCcw, ShieldCheck, Trash2, Upload } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { downloadJsonFile } from "@/lib/export-utils";
import type { PermissionSet, UserRole } from "@/types/database";

const PERMISSION_LABELS: { key: keyof PermissionSet; label: string }[] = [
  { key: "manage_cms", label: "CMS & Pages" },
  { key: "manage_courses", label: "Courses" },
  { key: "manage_admissions", label: "Admissions" },
  { key: "manage_students", label: "Students" },
  { key: "manage_notices", label: "Notices" },
  { key: "manage_news", label: "News & Events" },
  { key: "manage_gallery", label: "Gallery" },
  { key: "manage_results", label: "Results" },
  { key: "manage_certificates", label: "Certificates" },
  { key: "manage_attendance", label: "Attendance" },
  { key: "manage_fees", label: "Fees" },
  { key: "manage_messages", label: "Messages" },
];

export function AdminStaffPanel() {
  const { state, upsertStaff, deleteStaff } = useAppStore();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", role: "staff" as UserRole, designation: "" });
  const [error, setError] = useState("");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-navy-900">Staff & User Role Management</h2>
        <p className="text-sm text-ink-500">Assign Super Admin, Administrator, Staff, Teacher, or Student roles. Anti-lockout prevents removing the last active Super Admin.</p>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="surface-card rounded-2xl p-5 grid gap-3 sm:grid-cols-3">
        <input placeholder="Full Name *" className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        <input placeholder="Email Address *" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input placeholder="Phone" className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input placeholder="Designation" className="input-field" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
        <select className="input-field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}>
          <option value="admin">Administrator</option>
          <option value="staff">Staff</option>
          <option value="teacher">Teacher</option>
          <option value="student">Student</option>
          <option value="super_admin">Super Admin</option>
        </select>
        <button type="button" onClick={() => {
          if (!form.full_name.trim() || !form.email.trim()) return;
          const res = upsertStaff({
            id: crypto.randomUUID(),
            ...form,
            permissions: form.role === "teacher" ? { manage_attendance: true } : { manage_notices: true, manage_students: form.role === "admin" },
            is_active: true,
            created_at: new Date().toISOString(),
          });
          if (!res.ok) setError(res.error || "Failed");
          else {
            setError("");
            setForm({ full_name: "", email: "", phone: "", role: "staff", designation: "" });
          }
        }} className="btn-gold rounded-lg px-4 py-2 text-sm">Add Account</button>
      </div>

      <div className="space-y-4">
        {state.staff.map((st) => (
          <div key={st.id} className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold text-navy-900">{st.full_name}</p>
                <p className="text-xs text-ink-500">{st.email} • {st.designation || st.role}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-gold-100 px-2.5 py-0.5 text-xs font-bold uppercase text-gold-700">
                  {st.role.replace("_", " ")}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const res = upsertStaff({ ...st, is_active: !st.is_active });
                    if (!res.ok) setError(res.error || "Blocked");
                    else setError("");
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${st.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-700"}`}
                >
                  {st.is_active ? "Active" : "Inactive"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = deleteStaff(st.id);
                    if (!res.ok) setError(res.error || "Blocked");
                    else setError("");
                  }}
                  className="text-red-600 p-1.5 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {st.role !== "super_admin" && st.role !== "student" && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-border-subtle">
                {PERMISSION_LABELS.map((p) => (
                  <label key={p.key} className="inline-flex items-center gap-1.5 rounded-md bg-surface-subtle px-2.5 py-1 text-xs">
                    <input
                      type="checkbox"
                      checked={Boolean(st.permissions[p.key])}
                      onChange={(e) => {
                        upsertStaff({ ...st, permissions: { ...st.permissions, [p.key]: e.target.checked } });
                      }}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminMessagesPanel() {
  const { state, updateMessageStatus, deleteMessage } = useAppStore();

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy-900">Contact Messages Inbox</h2>
      {state.messages.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center text-sm text-ink-500">
          No messages received yet. Submissions from /contact appear here.
        </div>
      ) : (
        <div className="space-y-3">
          {state.messages.map((m) => (
            <div key={m.id} className="surface-card rounded-2xl p-5 space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-navy-900">{m.subject}</h3>
                  <p className="text-xs text-ink-500">
                    From <strong>{m.name}</strong> • {m.phone} {m.email ? `• ${m.email}` : ""} • {new Date(m.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <span className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase ${
                  m.status === "new" ? "bg-amber-100 text-amber-800" : m.status === "replied" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"
                }`}>{m.status}</span>
              </div>
              <p className="text-sm text-ink-700 whitespace-pre-line">{m.message}</p>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-border-subtle">
                {(["read", "replied", "archived"] as const).map((st) => (
                  <button key={st} type="button" onClick={() => updateMessageStatus(m.id, st)} className="rounded-md border border-border-subtle px-2.5 py-1 text-xs font-semibold capitalize hover:bg-surface-subtle">
                    Mark {st}
                  </button>
                ))}
                <button type="button" onClick={() => deleteMessage(m.id)} className="ml-auto text-red-600 p-1"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminBackupPanel() {
  const { state, supabaseEnabled, restoreBackupJson, resetLocalState } = useAppStore();
  const [msg, setMsg] = useState("");
  const [msgType, setMsgType] = useState<"success" | "error">("success");
  const [restoring, setRestoring] = useState(false);

  const handleRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (
      !window.confirm(
        supabaseEnabled
          ? "Restore backup using non-destructive UPSERT into Supabase? Existing records will NOT be deleted, and Super Admin / Staff roles will be preserved."
          : "Restore local preview snapshot from this JSON backup?"
      )
    ) {
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setRestoring(true);
      setMsg("");
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = await restoreBackupJson(parsed);
        if (res.ok) {
          setMsgType("success");
          setMsg(
            res.summary
              ? `Backup restored safely to ${supabaseEnabled ? "Supabase" : "local preview"} (${res.summary.totalRestored} record(s) upserted; existing records preserved & profile roles untouched).`
              : "Backup restored successfully."
          );
        } else {
          setMsgType("error");
          setMsg(res.error || "Restore failed.");
        }
      } catch {
        setMsgType("error");
        setMsg("Could not parse JSON backup file.");
      } finally {
        setRestoring(false);
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy-900">Backup and Restore</h2>
      {msg && (
        <div
          className={`rounded-xl border p-3 text-sm ${
            msgType === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {msg}
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        <div className="surface-card rounded-2xl p-6 space-y-3">
          <h3 className="font-bold text-navy-900">Export Full Snapshot</h3>
          <p className="text-xs text-ink-500">Download all settings, courses, students, admissions, notices, results, and certificates as JSON.</p>
          <button type="button" onClick={() => downloadJsonFile(`GVESKS-Backup-${new Date().toISOString().slice(0, 10)}.json`, state)} className="btn-navy inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm">
            <Download className="h-4 w-4" /> Download Backup
          </button>
        </div>
        <div className="surface-card rounded-2xl p-6 space-y-3">
          <h3 className="font-bold text-navy-900">Restore from Backup</h3>
          <p className="text-xs text-ink-500">
            Authorized Admin/Super Admin only. Uses non-destructive UPSERT — existing records are never deleted and staff/admin privileges are preserved.
          </p>
          <label className={`btn-gold inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-sm ${restoring ? "opacity-60 pointer-events-none" : ""}`}>
            <Upload className="h-4 w-4" /> {restoring ? "Restoring..." : "Upload JSON Backup"}
            <input type="file" accept="application/json" disabled={restoring} className="sr-only" onChange={handleRestore} />
          </label>
        </div>
        <div className="surface-card rounded-2xl p-6 space-y-3">
          <h3 className="font-bold text-navy-900">Reset Preview Cache</h3>
          <p className="text-xs text-ink-500">Resets only local browser preview storage back to clean placeholders.</p>
          <button type="button" onClick={() => confirm("Reset local preview state?") && resetLocalState()} className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">
            <RotateCcw className="h-4 w-4" /> Reset Local Cache
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminLogsPanel() {
  const { state, supabaseEnabled, refreshFromCloud } = useAppStore();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">Admin Activity Logs</h2>
          <p className="text-xs text-ink-500">
            {supabaseEnabled
              ? "Persisted in Supabase (append-only audit trail across all admin devices)."
              : "Preview mode: stored in local browser session only."}
          </p>
        </div>
        {supabaseEnabled && (
          <button
            type="button"
            onClick={() => void refreshFromCloud()}
            className="rounded-lg border border-border-subtle bg-white px-3 py-1.5 text-xs font-semibold hover:bg-surface-subtle"
          >
            Refresh Logs
          </button>
        )}
      </div>
      <div className="surface-card rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-subtle text-left text-xs uppercase text-ink-500 border-b border-border-subtle">
            <tr>
              <th className="p-3.5">Time</th>
              <th className="p-3.5">Actor</th>
              <th className="p-3.5">Action</th>
              <th className="p-3.5">Entity</th>
              <th className="p-3.5">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {state.logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-ink-500">
                  No activity logs recorded yet.
                </td>
              </tr>
            ) : (
              state.logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3.5 text-xs text-ink-500 whitespace-nowrap">{new Date(l.created_at).toLocaleString("en-IN")}</td>
                  <td className="p-3.5 font-medium text-navy-900">
                    {l.actor_name}
                    {l.actor_role && (
                      <span className="ml-1.5 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] uppercase text-ink-500">
                        {l.actor_role.replace("_", " ")}
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 font-mono text-xs text-gold-700">{l.action}</td>
                  <td className="p-3.5 text-xs">{l.entity_type}</td>
                  <td className="p-3.5 text-xs text-ink-700">{l.details}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSecurityPanel() {
  const { state, updateSettings } = useAppStore();
  const { settings } = state;

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy-900">Security Settings & Modules</h2>

      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-emerald-700">
          <ShieldCheck className="h-5 w-5" />
          <h3 className="font-bold">Database & Owner Protection Status</h3>
        </div>
        <ul className="space-y-2 text-sm text-ink-700 list-disc pl-5">
          <li><strong>Row Level Security (RLS):</strong> Enabled across all 21 PostgreSQL tables in <code>supabase/migrations/002_rls_policies.sql</code>.</li>
          <li><strong>Last Super Admin Lockout Guard:</strong> Active at both DB trigger level and Admin UI level.</li>
          <li><strong>Service Role Key Isolation:</strong> Server-only module <code>src/lib/supabase/admin.ts</code> blocks client execution.</li>
          <li><strong>Private Storage Buckets:</strong> Student photos, documents, certificates, and backups reside in non-public storage.</li>
        </ul>
      </div>

      <div className="surface-card rounded-2xl p-6 space-y-4">
        <h3 className="font-bold text-navy-900">Configurable Feature Modules</h3>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {(Object.keys(settings.enabled_modules) as (keyof typeof settings.enabled_modules)[]).map((key) => (
            <label key={key} className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-subtle p-3 text-sm font-medium capitalize">
              <span>{key.replace("_", " ")}</span>
              <input
                type="checkbox"
                checked={settings.enabled_modules[key]}
                onChange={(e) =>
                  updateSettings({
                    enabled_modules: { ...settings.enabled_modules, [key]: e.target.checked },
                  })
                }
              />
            </label>
          ))}
        </div>
      </div>

      <div className="surface-card rounded-2xl p-6 space-y-3">
        <h3 className="font-bold text-navy-900">Visitor Analytics Snapshot</h3>
        <p className="text-sm text-ink-700">Total public page views recorded in this session/storage: <strong>{state.analytics.total_views}</strong></p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(state.analytics.views_by_page).map(([path, count]) => (
            <div key={path} className="flex items-center justify-between rounded-lg bg-surface-subtle px-3 py-2 text-xs">
              <span className="font-mono text-navy-900">{path}</span>
              <span className="font-bold text-gold-700">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
