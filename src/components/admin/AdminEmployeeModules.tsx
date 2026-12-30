"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Eye, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { getPrivateDocumentSignedUrl } from "@/lib/storage-utils";
import { formatSupabaseError } from "@/lib/sync-utils";
import { applyApprovedLeaveDeduction, calculateNetSalary, monthName } from "@/lib/employee-utils";
import { generateEmployeeIdCardPdf, generateSalarySlipPdf } from "@/lib/employee-pdf";
import type {
  EmployeeAttendanceRecord,
  EmployeeAttendanceStatus,
  EmployeeDocument,
  EmployeeDpr,
  EmployeeHoliday,
  EmployeeLeaveRequest,
  EmployeeOnboardingRecord,
  EmployeeProfile,
  EmployeeSalarySlip,
  EmployeeTaClaim,
  EmployeeTravelPlan,
} from "@/types/employee";

type EmpAdminTab = "employees" | "attendance" | "leaves" | "holidays" | "salary" | "onboarding_docs" | "travel_ta" | "dprs";

export function AdminEmployeeManagementPanel() {
  const { state, supabaseEnabled } = useAppStore();
  const [tab, setTab] = useState<EmpAdminTab>("employees");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [employees, setEmployees] = useState<EmployeeProfile[]>([]);
  const [attendance, setAttendance] = useState<EmployeeAttendanceRecord[]>([]);
  const [leaves, setLeaves] = useState<EmployeeLeaveRequest[]>([]);
  const [holidays, setHolidays] = useState<EmployeeHoliday[]>([]);
  const [slips, setSlips] = useState<EmployeeSalarySlip[]>([]);
  const [onboardings, setOnboardings] = useState<EmployeeOnboardingRecord[]>([]);
  const [docs, setDocs] = useState<EmployeeDocument[]>([]);
  const [travels, setTravels] = useState<EmployeeTravelPlan[]>([]);
  const [taClaims, setTaClaims] = useState<EmployeeTaClaim[]>([]);
  const [dprs, setDprs] = useState<EmployeeDpr[]>([]);

  const [attForm, setAttForm] = useState({ employee_id: "", attendance_date: new Date().toISOString().slice(0, 10), status: "present" as EmployeeAttendanceStatus, remarks: "" });
  const [holForm, setHolForm] = useState({ title: "", holiday_date: new Date().toISOString().slice(0, 10), category: "holiday" as "holiday" | "event" | "important", description: "" });
  const [salForm, setSalForm] = useState({
    employee_id: "",
    salary_year: String(new Date().getFullYear()),
    salary_month: String(new Date().getMonth() + 1),
    basic_salary: "",
    allowances: "",
    deductions: "",
    payment_status: "paid" as "paid" | "pending" | "hold",
    notes: "",
  });

  const empNameMap = new Map(employees.map((e) => [e.id, e.full_name || e.email]));

  const notifyUser = async (recipientId: string, title: string, body: string, mod: string) => {
    const client = createBrowserSupabaseClient();
    if (!client) return;
    await client.from("employee_notifications").insert({
      recipient_id: recipientId,
      title,
      body,
      module: mod,
    });
  };

  const loadAll = useCallback(async () => {
    if (!supabaseEnabled) return;
    const client = createBrowserSupabaseClient();
    if (!client) return;
    setLoading(true);
    setError("");
    try {
      const [pRes, aRes, lRes, hRes, sRes, oRes, dRes, tRes, taRes, dprRes] = await Promise.all([
        client.from("profiles").select("*").neq("role", "student").order("created_at", { ascending: false }),
        client.from("employee_attendance").select("*").order("attendance_date", { ascending: false }).limit(200),
        client.from("employee_leaves").select("*").order("created_at", { ascending: false }).limit(200),
        client.from("employee_holidays").select("*").order("holiday_date", { ascending: true }),
        client.from("employee_salary_slips").select("*").order("salary_year", { ascending: false }).order("salary_month", { ascending: false }),
        client.from("employee_onboarding").select("*").order("created_at", { ascending: false }),
        client.from("employee_documents").select("*").order("created_at", { ascending: false }),
        client.from("employee_travel_plans").select("*").order("created_at", { ascending: false }),
        client.from("employee_ta_claims").select("*").order("created_at", { ascending: false }),
        client.from("employee_dprs").select("*").order("report_date", { ascending: false }),
      ]);

      if (aRes.error?.code === "42P01") {
        setError("Migration 007_employee_management.sql has not been executed in Supabase yet.");
        return;
      }

      if (pRes.data) {
        setEmployees(
          pRes.data.map((p: Record<string, unknown>) => ({
            id: String(p.id),
            full_name: String(p.full_name ?? ""),
            email: String(p.email ?? ""),
            phone: String(p.phone ?? ""),
            role: p.role as EmployeeProfile["role"],
            designation: String(p.designation ?? ""),
            employee_code: String(p.employee_code ?? ""),
            department: String(p.department ?? ""),
            joining_date: String(p.joining_date ?? ""),
            blood_group: String(p.blood_group ?? ""),
            emergency_contact: String(p.emergency_contact ?? ""),
            address: String(p.address ?? ""),
            avatar_url: String(p.avatar_url ?? ""),
            is_active: Boolean(p.is_active),
          }))
        );
      }
      setAttendance((aRes.data as EmployeeAttendanceRecord[]) ?? []);
      setLeaves((lRes.data as EmployeeLeaveRequest[]) ?? []);
      setHolidays((hRes.data as EmployeeHoliday[]) ?? []);
      setSlips((sRes.data as EmployeeSalarySlip[]) ?? []);
      setOnboardings((oRes.data as EmployeeOnboardingRecord[]) ?? []);
      setDocs((dRes.data as EmployeeDocument[]) ?? []);
      setTravels((tRes.data as EmployeeTravelPlan[]) ?? []);
      setTaClaims((taRes.data as EmployeeTaClaim[]) ?? []);
      setDprs((dprRes.data as EmployeeDpr[]) ?? []);
    } catch (err) {
      setError(formatSupabaseError(err));
    } finally {
      setLoading(false);
    }
  }, [supabaseEnabled]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleViewFile = async (path: string) => {
    const client = createBrowserSupabaseClient();
    if (!client) return;
    const res = await getPrivateDocumentSignedUrl(client, path, 300);
    if (!res.ok) return setError(res.error);
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  if (!supabaseEnabled) {
    return (
      <div className="surface-card rounded-2xl p-6 text-sm text-amber-900 bg-amber-50 border border-amber-200">
        Connect Supabase and run <code>007_employee_management.sql</code> to manage employees, leaves, salaries, DPRs, travel plans, TA claims, and ID cards.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">Employee Management Control</h2>
          <p className="text-xs text-ink-500">Super Admin control over all 11 Employee Dashboard modules (RLS protected).</p>
        </div>
        <button type="button" onClick={() => void loadAll()} className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 py-1.5 text-xs font-semibold">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</div>}

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["employees", "Employees & ID"],
            ["attendance", "Attendance"],
            ["leaves", `Leaves (${leaves.filter((l) => l.status === "pending").length})`],
            ["holidays", "Holidays"],
            ["salary", "Salary Slips"],
            ["onboarding_docs", "Onboarding & Docs"],
            ["travel_ta", "Travel & TA"],
            ["dprs", "DPR Reviews"],
          ] as [EmpAdminTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              tab === id ? "bg-[#0E47A1] text-white" : "bg-white border border-border-subtle text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. Employees & ID Cards */}
      {tab === "employees" && (
        <div className="space-y-3">
          {employees.map((emp) => (
            <div key={emp.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900">{emp.full_name || emp.email} <span className="font-mono text-xs text-blue-700">({emp.employee_code || "No ID"})</span></p>
                <p className="text-xs text-slate-500">{emp.designation || emp.role} • {emp.department || "General"} • {emp.is_active ? "Active" : "Inactive"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const nextCode = window.prompt("Enter Employee ID Code:", emp.employee_code || `GVEMP-${new Date().getFullYear()}-001`);
                    if (nextCode === null) return;
                    const nextDept = window.prompt("Department:", emp.department || "Operations") ?? emp.department;
                    const client = createBrowserSupabaseClient();
                    if (!client) return;
                    const { error: uErr } = await client.from("profiles").update({ employee_code: nextCode.trim().toUpperCase(), department: nextDept.trim() }).eq("id", emp.id);
                    if (uErr) setError(formatSupabaseError(uErr));
                    else {
                      setNotice("Employee code & department updated.");
                      await loadAll();
                    }
                  }}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0E47A1]"
                >
                  Edit ID / Dept
                </button>
                <button
                  type="button"
                  onClick={() => void generateEmployeeIdCardPdf(emp, state.settings, { share: false })}
                  className="rounded-lg bg-[#0E47A1] px-3 py-1.5 text-xs font-semibold text-white inline-flex items-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> ID Card PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. Attendance */}
      {tab === "attendance" && (
        <div className="space-y-4">
          <div className="surface-card rounded-2xl p-4 grid gap-2.5 sm:grid-cols-4">
            <select className="input-field text-xs" value={attForm.employee_id} onChange={(e) => setAttForm({ ...attForm, employee_id: e.target.value })}>
              <option value="">Select Employee...</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name || e.email}</option>)}
            </select>
            <input type="date" className="input-field text-xs" value={attForm.attendance_date} onChange={(e) => setAttForm({ ...attForm, attendance_date: e.target.value })} />
            <select className="input-field text-xs" value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value as EmployeeAttendanceStatus })}>
              <option value="present">Present</option>
              <option value="half_day">Half Day</option>
              <option value="absent">Absent</option>
              <option value="holiday">Holiday</option>
              <option value="leave">Leave</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                if (!attForm.employee_id) return;
                const client = createBrowserSupabaseClient();
                if (!client) return;
                const { error: aErr } = await client.from("employee_attendance").upsert(
                  { employee_id: attForm.employee_id, attendance_date: attForm.attendance_date, status: attForm.status, remarks: attForm.remarks },
                  { onConflict: "employee_id,attendance_date" }
                );
                if (aErr) setError(formatSupabaseError(aErr));
                else {
                  setNotice("Employee attendance saved.");
                  await loadAll();
                }
              }}
              className="rounded-lg bg-[#0E47A1] px-4 py-2 text-xs font-bold text-white"
            >
              Save Attendance
            </button>
          </div>
          <div className="surface-card rounded-2xl divide-y divide-slate-100">
            {attendance.slice(0, 50).map((a) => (
              <div key={a.id} className="p-3.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{empNameMap.get(a.employee_id) || "Employee"}</p>
                  <p className="text-slate-500">{a.attendance_date} {a.check_in_time ? `• In: ${a.check_in_time}` : ""}</p>
                </div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold uppercase text-[#0E47A1]">{a.status.replace("_", " ")}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Leave Approvals */}
      {tab === "leaves" && (
        <div className="space-y-3">
          {leaves.map((lv) => (
            <div key={lv.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">{empNameMap.get(lv.employee_id) || "Employee"} — <span className="capitalize">{lv.leave_type}</span> ({lv.days_count}d)</p>
                <p className="text-slate-500">{lv.start_date} to {lv.end_date} • {lv.reason}</p>
                <p className="mt-1 font-semibold uppercase text-blue-700">Status: {lv.status}</p>
              </div>
              <div className="flex gap-2">
                {(["approved", "rejected"] as const).map((nextStatus) => (
                  <button
                    key={nextStatus}
                    type="button"
                    onClick={async () => {
                      const remarks = window.prompt(`Optional note for ${nextStatus}:`, lv.admin_remarks || "") ?? "";
                      const client = createBrowserSupabaseClient();
                      if (!client) return;
                      const { error: uErr } = await client.from("employee_leaves").update({ status: nextStatus, admin_remarks: remarks, reviewed_at: new Date().toISOString() }).eq("id", lv.id);
                      if (uErr) return setError(formatSupabaseError(uErr));
                      // Automatically deduct leave balance only on transition into approved
                      if (nextStatus === "approved" && lv.status !== "approved") {
                        const leaveYear = Number(lv.start_date.slice(0, 4)) || new Date().getFullYear();
                        const { data: balRow } = await client
                          .from("employee_leave_balances")
                          .select("*")
                          .eq("employee_id", lv.employee_id)
                          .eq("year", leaveYear)
                          .maybeSingle();
                        const baseBal = balRow ?? {
                          id: "",
                          employee_id: lv.employee_id,
                          year: leaveYear,
                          casual_total: 12,
                          casual_used: 0,
                          sick_total: 10,
                          sick_used: 0,
                          other_total: 5,
                          other_used: 0,
                        };
                        const updatedBal = applyApprovedLeaveDeduction(baseBal, lv.leave_type, lv.days_count);
                        await client.from("employee_leave_balances").upsert(
                          {
                            employee_id: lv.employee_id,
                            year: leaveYear,
                            casual_total: updatedBal.casual_total,
                            casual_used: updatedBal.casual_used,
                            sick_total: updatedBal.sick_total,
                            sick_used: updatedBal.sick_used,
                            other_total: updatedBal.other_total,
                            other_used: updatedBal.other_used,
                          },
                          { onConflict: "employee_id,year" }
                        );
                      }
                      await notifyUser(lv.employee_id, `Leave ${nextStatus.toUpperCase()}`, `Your ${lv.leave_type} leave (${lv.start_date} to ${lv.end_date}) was ${nextStatus}. ${remarks}`, "leave");
                      setNotice(`Leave marked ${nextStatus}.`);
                      await loadAll();
                    }}
                    className={`rounded-lg px-3 py-1.5 font-bold text-white capitalize ${nextStatus === "approved" ? "bg-emerald-600" : "bg-red-600"}`}
                  >
                    {nextStatus === "approved" ? "Approve" : "Reject"}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. Holidays */}
      {tab === "holidays" && (
        <div className="space-y-4">
          <div className="surface-card rounded-2xl p-4 grid gap-2.5 sm:grid-cols-4">
            <input placeholder="Holiday / Event Title *" className="input-field text-xs" value={holForm.title} onChange={(e) => setHolForm({ ...holForm, title: e.target.value })} />
            <input type="date" className="input-field text-xs" value={holForm.holiday_date} onChange={(e) => setHolForm({ ...holForm, holiday_date: e.target.value })} />
            <select className="input-field text-xs" value={holForm.category} onChange={(e) => setHolForm({ ...holForm, category: e.target.value as "holiday" | "event" | "important" })}>
              <option value="holiday">Official Holiday</option>
              <option value="event">Event</option>
              <option value="important">Important Date</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                if (!holForm.title.trim()) return;
                const client = createBrowserSupabaseClient();
                if (!client) return;
                const { error: hErr } = await client.from("employee_holidays").insert({ ...holForm, title: holForm.title.trim(), is_published: true });
                if (hErr) setError(formatSupabaseError(hErr));
                else {
                  setHolForm({ title: "", holiday_date: new Date().toISOString().slice(0, 10), category: "holiday", description: "" });
                  setNotice("Holiday added.");
                  await loadAll();
                }
              }}
              className="rounded-lg bg-[#0E47A1] px-4 py-2 text-xs font-bold text-white inline-flex items-center justify-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Add Date
            </button>
          </div>
          {holidays.map((h) => (
            <div key={h.id} className="surface-card rounded-xl p-3.5 flex items-center justify-between text-xs">
              <div><p className="font-bold text-slate-900">{h.title}</p><p className="text-slate-500">{h.holiday_date} • {h.category}</p></div>
              <button
                type="button"
                onClick={async () => {
                  if (!confirm(`Delete "${h.title}"?`)) return;
                  await createBrowserSupabaseClient()?.from("employee_holidays").delete().eq("id", h.id);
                  await loadAll();
                }}
                className="text-red-600 p-1.5"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 5. Salary Slips */}
      {tab === "salary" && (
        <div className="space-y-4">
          <div className="surface-card rounded-2xl p-4 grid gap-2.5 sm:grid-cols-3">
            <select className="input-field text-xs" value={salForm.employee_id} onChange={(e) => setSalForm({ ...salForm, employee_id: e.target.value })}>
              <option value="">Select Employee...</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name || e.email}</option>)}
            </select>
            <input type="number" placeholder="Year" className="input-field text-xs" value={salForm.salary_year} onChange={(e) => setSalForm({ ...salForm, salary_year: e.target.value })} />
            <input type="number" min="1" max="12" placeholder="Month (1-12)" className="input-field text-xs" value={salForm.salary_month} onChange={(e) => setSalForm({ ...salForm, salary_month: e.target.value })} />
            <input type="number" min="0" placeholder="Basic Salary" className="input-field text-xs" value={salForm.basic_salary} onChange={(e) => setSalForm({ ...salForm, basic_salary: e.target.value })} />
            <input type="number" min="0" placeholder="Allowances" className="input-field text-xs" value={salForm.allowances} onChange={(e) => setSalForm({ ...salForm, allowances: e.target.value })} />
            <input type="number" min="0" placeholder="Deductions" className="input-field text-xs" value={salForm.deductions} onChange={(e) => setSalForm({ ...salForm, deductions: e.target.value })} />
            <select className="input-field text-xs" value={salForm.payment_status} onChange={(e) => setSalForm({ ...salForm, payment_status: e.target.value as "paid" | "pending" | "hold" })}>
              <option value="paid">Paid</option><option value="pending">Pending</option><option value="hold">Hold</option>
            </select>
            <input placeholder="Notes" className="input-field text-xs" value={salForm.notes} onChange={(e) => setSalForm({ ...salForm, notes: e.target.value })} />
            <button
              type="button"
              onClick={async () => {
                if (!salForm.employee_id) return;
                const basic = Number(salForm.basic_salary) || 0;
                const allow = Number(salForm.allowances) || 0;
                const ded = Number(salForm.deductions) || 0;
                const net = calculateNetSalary(basic, allow, ded);
                const client = createBrowserSupabaseClient();
                if (!client) return;
                const { error: sErr } = await client.from("employee_salary_slips").upsert(
                  {
                    employee_id: salForm.employee_id,
                    salary_year: Number(salForm.salary_year),
                    salary_month: Number(salForm.salary_month),
                    basic_salary: basic,
                    allowances: allow,
                    deductions: ded,
                    net_salary: net,
                    payment_date: salForm.payment_status === "paid" ? new Date().toISOString().slice(0, 10) : null,
                    payment_status: salForm.payment_status,
                    notes: salForm.notes,
                  },
                  { onConflict: "employee_id,salary_year,salary_month" }
                );
                if (sErr) setError(formatSupabaseError(sErr));
                else {
                  await notifyUser(salForm.employee_id, "Salary Slip Issued", `Your salary slip for ${monthName(Number(salForm.salary_month))} ${salForm.salary_year} (Rs. ${net}) is ready.`, "salary");
                  setNotice("Salary slip issued.");
                  await loadAll();
                }
              }}
              className="rounded-lg bg-[#0E47A1] px-4 py-2 text-xs font-bold text-white"
            >
              Issue Salary Slip
            </button>
          </div>
          {slips.map((s) => {
            const emp = employees.find((e) => e.id === s.employee_id);
            return (
              <div key={s.id} className="surface-card rounded-xl p-3.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900">{emp?.full_name || "Employee"} — {monthName(s.salary_month)} {s.salary_year}</p>
                  <p className="text-slate-500">Net: ₹{Number(s.net_salary).toFixed(2)} • {s.payment_status.toUpperCase()}</p>
                </div>
                {emp && (
                  <button type="button" onClick={() => void generateSalarySlipPdf(s, emp, state.settings)} className="rounded-lg bg-[#0E47A1] px-3 py-1.5 text-white font-semibold">PDF</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Onboarding & Documents */}
      {tab === "onboarding_docs" && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Onboarding Submissions</h3>
          {onboardings.map((o) => (
            <div key={o.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">{empNameMap.get(o.employee_id) || "Employee"}</p>
                <p className="text-slate-500">Dept: {o.department} • Bank: {o.bank_name} ({o.bank_account_last4}) • Status: {o.verification_status}</p>
                {o.id_proof_path && (
                  <button type="button" onClick={() => void handleViewFile(o.id_proof_path)} className="mt-1 text-blue-700 underline inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> View ID Proof</button>
                )}
              </div>
              <div className="flex gap-2">
                {(["verified", "rejected"] as const).map((st) => (
                  <button key={st} type="button" onClick={async () => {
                    await createBrowserSupabaseClient()?.from("employee_onboarding").update({ verification_status: st, verified_at: new Date().toISOString() }).eq("id", o.id);
                    await notifyUser(o.employee_id, `Onboarding ${st.toUpperCase()}`, `Your onboarding verification status is now ${st}.`, "onboarding");
                    await loadAll();
                  }} className={`rounded-lg px-3 py-1.5 text-white font-bold capitalize ${st === "verified" ? "bg-emerald-600" : "bg-red-600"}`}>{st}</button>
                ))}
              </div>
            </div>
          ))}
          <h3 className="text-sm font-bold text-slate-900 pt-2">Employee Documents</h3>
          {docs.map((d) => (
            <div key={d.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">{empNameMap.get(d.employee_id) || "Employee"} — {d.title}</p>
                <p className="text-slate-500">{d.doc_type} • Status: {d.verification_status}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => void handleViewFile(d.file_path)} className="rounded-lg border border-blue-200 px-3 py-1.5 font-semibold text-[#0E47A1]">View</button>
                {(["verified", "rejected"] as const).map((st) => (
                  <button key={st} type="button" onClick={async () => {
                    await createBrowserSupabaseClient()?.from("employee_documents").update({ verification_status: st, verified_at: new Date().toISOString() }).eq("id", d.id);
                    await loadAll();
                  }} className={`rounded-lg px-3 py-1.5 text-white font-bold capitalize ${st === "verified" ? "bg-emerald-600" : "bg-red-600"}`}>{st}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 7. Travel Plans & TA Claims */}
      {tab === "travel_ta" && (
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Travel Plans</h3>
          {travels.map((tp) => (
            <div key={tp.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">{empNameMap.get(tp.employee_id) || "Employee"} → {tp.destination}</p>
                <p className="text-slate-500">{tp.start_date} to {tp.end_date} • Est. ₹{tp.estimated_cost} • {tp.purpose}</p>
                <p className="font-semibold text-blue-700 uppercase mt-1">{tp.status}</p>
              </div>
              <div className="flex gap-2">
                {(["approved", "rejected"] as const).map((st) => (
                  <button key={st} type="button" onClick={async () => {
                    await createBrowserSupabaseClient()?.from("employee_travel_plans").update({ status: st, reviewed_at: new Date().toISOString() }).eq("id", tp.id);
                    await notifyUser(tp.employee_id, `Travel Plan ${st.toUpperCase()}`, `Your travel plan to ${tp.destination} was ${st}.`, "travel");
                    await loadAll();
                  }} className={`rounded-lg px-3 py-1.5 text-white font-bold capitalize ${st === "approved" ? "bg-emerald-600" : "bg-red-600"}`}>{st}</button>
                ))}
              </div>
            </div>
          ))}
          <h3 className="text-sm font-bold text-slate-900 pt-2">TA Claims</h3>
          {taClaims.map((c) => (
            <div key={c.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900">{empNameMap.get(c.employee_id) || "Employee"} — ₹{c.amount}</p>
                <p className="text-slate-500">{c.claim_date} • {c.route_details} • {c.expense_details}</p>
                <p className="font-semibold text-blue-700 mt-1">Approval: {c.approval_status} | Payment: {c.payment_status}</p>
                {c.bill_path && <button type="button" onClick={() => void handleViewFile(c.bill_path)} className="text-blue-700 underline mt-1">View Bill</button>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={async () => {
                  await createBrowserSupabaseClient()?.from("employee_ta_claims").update({ approval_status: "approved", reviewed_at: new Date().toISOString() }).eq("id", c.id);
                  await notifyUser(c.employee_id, "TA Claim Approved", `Your TA claim of Rs. ${c.amount} was approved.`, "ta");
                  await loadAll();
                }} className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-white font-bold">Approve</button>
                <button type="button" onClick={async () => {
                  await createBrowserSupabaseClient()?.from("employee_ta_claims").update({ approval_status: "rejected", reviewed_at: new Date().toISOString() }).eq("id", c.id);
                  await loadAll();
                }} className="rounded-lg bg-red-600 px-2.5 py-1.5 text-white font-bold">Reject</button>
                <button type="button" onClick={async () => {
                  await createBrowserSupabaseClient()?.from("employee_ta_claims").update({ payment_status: "paid" }).eq("id", c.id);
                  await notifyUser(c.employee_id, "TA Paid", `Your TA claim of Rs. ${c.amount} has been marked Paid.`, "ta");
                  await loadAll();
                }} className="rounded-lg bg-[#0E47A1] px-2.5 py-1.5 text-white font-bold">Mark Paid</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 8. DPR Reviews */}
      {tab === "dprs" && (
        <div className="space-y-3">
          {dprs.map((d) => (
            <div key={d.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="max-w-xl">
                <p className="font-bold text-slate-900">{empNameMap.get(d.employee_id) || "Employee"} — {d.title}</p>
                <p className="text-slate-500">{d.report_date} • Progress: {d.progress_percent}% • Status: {d.status}</p>
                <p className="text-slate-700 mt-1">{d.work_description}</p>
                {d.photo_path && <button type="button" onClick={() => void handleViewFile(d.photo_path)} className="text-blue-700 underline mt-1">View Photo</button>}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={async () => {
                  const remarks = window.prompt("Admin review note:", d.admin_remarks || "") ?? "";
                  await createBrowserSupabaseClient()?.from("employee_dprs").update({ status: "reviewed", admin_remarks: remarks, reviewed_at: new Date().toISOString() }).eq("id", d.id);
                  await loadAll();
                }} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-white font-bold">Mark Reviewed</button>
                <button type="button" onClick={async () => {
                  const remarks = window.prompt("Revision needed note:", d.admin_remarks || "") ?? "";
                  await createBrowserSupabaseClient()?.from("employee_dprs").update({ status: "needs_revision", admin_remarks: remarks, reviewed_at: new Date().toISOString() }).eq("id", d.id);
                  await loadAll();
                }} className="rounded-lg bg-amber-600 px-3 py-1.5 text-white font-bold">Request Revision</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
