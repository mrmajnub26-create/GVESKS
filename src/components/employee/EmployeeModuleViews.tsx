"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Plane,
  Receipt,
  RefreshCw,
  Share2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import type { EventItem, SiteSettings } from "@/types/database";
import type {
  EmployeeAttendanceRecord,
  EmployeeAttendanceStatus,
  EmployeeDocument,
  EmployeeDpr,
  EmployeeHoliday,
  EmployeeLeaveBalance,
  EmployeeLeaveRequest,
  EmployeeOnboardingRecord,
  EmployeeProfile,
  EmployeeSalarySlip,
  EmployeeTaClaim,
  EmployeeTravelPlan,
  LeaveType,
} from "@/types/employee";
import {
  buildEmployeeVerificationUrl,
  buildMonthCalendarCells,
  calculateLeaveDays,
  calculateOnboardingCompletion,
  getRemainingLeaveBalance,
  hasDuplicateAttendance,
  monthLabel,
  monthName,
  sanitizeDprProgress,
  summarizeAttendanceMonth,
} from "@/lib/employee-utils";
import { generateEmployeeIdCardPdf, generateSalarySlipPdf } from "@/lib/employee-pdf";

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const cls =
    s === "approved" || s === "verified" || s === "paid" || s === "present" || s === "reviewed"
      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
      : s === "rejected" || s === "absent" || s === "needs_revision"
      ? "bg-red-100 text-red-700 border-red-200"
      : s === "half_day" || s === "pending" || s === "submitted" || s === "hold"
      ? "bg-amber-100 text-amber-800 border-amber-200"
      : "bg-blue-100 text-blue-800 border-blue-200";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${cls}`}>
      {s.replace("_", " ")}
    </span>
  );
}

const ATTENDANCE_DOT: Record<EmployeeAttendanceStatus, string> = {
  present: "bg-emerald-500 text-white",
  half_day: "bg-orange-500 text-white",
  absent: "bg-red-500 text-white",
  holiday: "bg-blue-500 text-white",
  leave: "bg-indigo-500 text-white",
};

export function AttendanceModuleView({
  profile,
  attendance,
  holidays,
  busy,
  onMarkToday,
  onRefresh,
}: {
  profile: EmployeeProfile;
  attendance: EmployeeAttendanceRecord[];
  holidays: EmployeeHoliday[];
  busy: boolean;
  onMarkToday: (status: "present" | "half_day") => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const cells = buildMonthCalendarCells(viewYear, viewMonth);
  const summary = summarizeAttendanceMonth(attendance, viewYear, viewMonth);
  const byDate = new Map(attendance.map((a) => [a.attendance_date, a]));
  const holByDate = new Map(holidays.map((h) => [h.holiday_date, h]));

  const selectedRecord = byDate.get(selectedDate);
  const selectedHoliday = holByDate.get(selectedDate);
  const alreadyMarkedToday = hasDuplicateAttendance(attendance, profile.id, todayStr);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-4">
      {/* Quick Check-In Card */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0E47A1] to-[#1D4ED8] p-4 text-white shadow-md">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-blue-100 font-medium">Today • {todayStr}</p>
            <p className="text-base font-bold mt-0.5">
              {alreadyMarkedToday ? "Attendance Recorded ✓" : "Mark Today's Attendance"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
            aria-label="Refresh attendance"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
          </button>
        </div>

        {!alreadyMarkedToday ? (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onMarkToday("present")}
              className="rounded-xl bg-emerald-500 px-3 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-600 disabled:opacity-60"
            >
              ✓ Present (Check In)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onMarkToday("half_day")}
              className="rounded-xl bg-orange-500 px-3 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-orange-600 disabled:opacity-60"
            >
              ◐ Half Day
            </button>
          </div>
        ) : (
          <p className="mt-2 text-xs text-blue-100">
            Duplicate entry prevented: your attendance for today is already synced to cloud.
          </p>
        )}
      </div>

      {/* Month Summary */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
          <p className="text-xl font-extrabold text-emerald-600">{summary.present}</p>
          <p className="text-[11px] font-semibold text-slate-500">Present</p>
        </div>
        <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
          <p className="text-xl font-extrabold text-orange-500">{summary.half_day}</p>
          <p className="text-[11px] font-semibold text-slate-500">Half Day</p>
        </div>
        <div className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
          <p className="text-xl font-extrabold text-red-500">{summary.absent}</p>
          <p className="text-[11px] font-semibold text-slate-500">Absent</p>
        </div>
      </div>

      {/* Calendar */}
      <div className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <button type="button" onClick={prevMonth} className="rounded-lg border border-blue-100 p-1.5 text-blue-700 hover:bg-blue-50">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h3 className="text-sm font-bold text-slate-900">{monthLabel(viewYear, viewMonth)}</h3>
          <button type="button" onClick={nextMonth} className="rounded-lg border border-blue-100 p-1.5 text-blue-700 hover:bg-blue-50">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 text-center text-[10px] font-bold uppercase text-slate-400 mb-1.5">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell) => {
            const rec = byDate.get(cell.dateStr);
            const hol = holByDate.get(cell.dateStr);
            const isSelected = selectedDate === cell.dateStr;
            const tone = rec
              ? ATTENDANCE_DOT[rec.status]
              : hol
              ? "bg-blue-100 text-blue-800"
              : cell.inCurrentMonth
              ? "bg-slate-50 text-slate-700 hover:bg-blue-50"
              : "bg-transparent text-slate-300";

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr)}
                className={`h-9 rounded-xl text-xs font-semibold transition-all ${tone} ${
                  isSelected ? "ring-2 ring-blue-700 ring-offset-1" : ""
                }`}
              >
                {cell.day}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present</span>
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Half Day</span>
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-red-500" /> Absent</span>
          <span className="inline-flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-blue-500" /> Holiday</span>
        </div>
      </div>

      {/* Selected Date Detail */}
      <div className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Selected Date Details</p>
        <p className="text-sm font-bold text-slate-900 mt-0.5">{selectedDate}</p>
        {selectedRecord ? (
          <div className="mt-2 space-y-1 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <StatusBadge status={selectedRecord.status} />
              {selectedRecord.check_in_time && (
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Clock className="h-3.5 w-3.5" /> In: {selectedRecord.check_in_time}
                </span>
              )}
            </div>
            {selectedRecord.remarks && <p>Remarks: {selectedRecord.remarks}</p>}
          </div>
        ) : selectedHoliday ? (
          <p className="mt-2 text-xs text-blue-700 font-medium">
            Official {selectedHoliday.category}: {selectedHoliday.title}
          </p>
        ) : (
          <p className="mt-2 text-xs text-slate-500">No attendance marked for this date.</p>
        )}
      </div>

      {/* Recent History */}
      <div className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Attendance History</h3>
        {attendance.length === 0 ? (
          <p className="text-xs text-slate-500">No attendance entries yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {attendance.slice(0, 15).map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-800">{r.attendance_date}</p>
                  <p className="text-slate-500">{r.check_in_time ? `Check-in: ${r.check_in_time}` : r.remarks || "Synced record"}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function LeaveModuleView({
  balance,
  leaves,
  busy,
  onApplyLeave,
}: {
  balance: EmployeeLeaveBalance;
  leaves: EmployeeLeaveRequest[];
  busy: boolean;
  onApplyLeave: (payload: { leave_type: LeaveType; start_date: string; end_date: string; days_count: number; reason: string }) => Promise<void>;
}) {
  const [leaveType, setLeaveType] = useState<LeaveType>("casual");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const days = calculateLeaveDays(startDate, endDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (days <= 0) return setError("End date must be on or after start date.");
    if (reason.trim().length < 3) return setError("Please enter a valid reason.");
    setError("");
    await onApplyLeave({ leave_type: leaveType, start_date: startDate, end_date: endDate, days_count: days, reason: reason.trim() });
    setReason("");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2.5">
        {(["casual", "sick", "other"] as const).map((t) => (
          <div key={t} className="rounded-2xl bg-white border border-blue-100 p-3 text-center shadow-sm">
            <p className="text-xl font-extrabold text-blue-700">{getRemainingLeaveBalance(balance, t)}</p>
            <p className="text-[11px] font-semibold capitalize text-slate-500">{t} Left</p>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Apply for Leave</h3>
        {error && <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{error}</p>}
        <select className="input-field text-sm" value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveType)}>
          <option value="casual">Casual Leave</option>
          <option value="sick">Sick Leave</option>
          <option value="other">Other Leave</option>
        </select>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-semibold text-slate-500">From</label>
            <input type="date" required className="input-field text-sm" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-500">To</label>
            <input type="date" required className="input-field text-sm" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        <p className="text-xs text-blue-700 font-semibold">Total Days: {days}</p>
        <textarea rows={2} required placeholder="Reason for leave..." className="input-field text-sm" value={reason} onChange={(e) => setReason(e.target.value)} />
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0E47A1] py-2.5 text-sm font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-60">
          {busy ? "Submitting..." : "Submit Leave Request"}
        </button>
      </form>

      <div className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900">Leave History</h3>
        {leaves.length === 0 ? (
          <p className="text-xs text-slate-500">No leave requests yet.</p>
        ) : (
          leaves.map((lv) => (
            <div key={lv.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold capitalize text-slate-900">{lv.leave_type} Leave • {lv.days_count} day(s)</span>
                <StatusBadge status={lv.status} />
              </div>
              <p className="text-slate-600">{lv.start_date} to {lv.end_date}</p>
              <p className="text-slate-700">{lv.reason}</p>
              {lv.admin_remarks && <p className="text-blue-700 font-medium">Admin Note: {lv.admin_remarks}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function CalendarHolidayView({
  holidays,
  events,
  attendance,
}: {
  holidays: EmployeeHoliday[];
  events: EventItem[];
  attendance: EmployeeAttendanceRecord[];
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const cells = buildMonthCalendarCells(viewYear, viewMonth);

  const combinedItems = [
    ...holidays.map((h) => ({ date: h.holiday_date, title: h.title, kind: h.category, desc: h.description })),
    ...events.filter((e) => e.is_published).map((e) => ({ date: e.event_date, title: e.title, kind: "event" as const, desc: e.location })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const holSet = new Set(combinedItems.map((i) => i.date));
  const attByDate = new Map(attendance.map((a) => [a.attendance_date, a.status]));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <button type="button" onClick={() => viewMonth === 0 ? (setViewYear((y) => y - 1), setViewMonth(11)) : setViewMonth((m) => m - 1)} className="rounded-lg border border-blue-100 p-1.5 text-blue-700"><ChevronLeft className="h-4 w-4" /></button>
          <h3 className="text-sm font-bold text-slate-900">{monthLabel(viewYear, viewMonth)}</h3>
          <button type="button" onClick={() => viewMonth === 11 ? (setViewYear((y) => y + 1), setViewMonth(0)) : setViewMonth((m) => m + 1)} className="rounded-lg border border-blue-100 p-1.5 text-blue-700"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {cells.map((c) => {
            const att = attByDate.get(c.dateStr);
            const isHol = holSet.has(c.dateStr);
            return (
              <div
                key={c.dateStr}
                className={`h-9 rounded-xl flex flex-col items-center justify-center text-xs font-semibold ${
                  isHol ? "bg-blue-600 text-white" : c.inCurrentMonth ? "bg-slate-50 text-slate-700" : "text-slate-300"
                }`}
              >
                <span>{c.day}</span>
                {att && !isHol && (
                  <span className={`h-1 w-1 rounded-full ${att === "present" ? "bg-emerald-500" : att === "half_day" ? "bg-orange-500" : "bg-red-500"}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-2.5">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Calendar className="h-4 w-4 text-blue-700" /> Official Holidays & Events
        </h3>
        {combinedItems.length === 0 ? (
          <p className="text-xs text-slate-500">No upcoming holidays or events added by Admin yet.</p>
        ) : (
          combinedItems.map((item, idx) => (
            <div key={`${item.date}-${idx}`} className="rounded-xl bg-blue-50/70 border border-blue-100 p-3 flex items-start justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-slate-900">{item.title}</p>
                <p className="text-slate-600">{item.date}{item.desc ? ` • ${item.desc}` : ""}</p>
              </div>
              <StatusBadge status={item.kind} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function SalarySlipModuleView({
  slips,
  profile,
  settings,
}: {
  slips: EmployeeSalarySlip[];
  profile: EmployeeProfile;
  settings: SiteSettings;
}) {
  return (
    <div className="space-y-3">
      {slips.length === 0 ? (
        <div className="rounded-2xl bg-white border border-blue-100 p-6 text-center text-xs text-slate-500 shadow-sm">
          No salary slips published by Admin yet.
        </div>
      ) : (
        slips.map((slip) => (
          <div key={slip.id} className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-900">{monthName(slip.salary_month)} {slip.salary_year}</p>
                <p className="text-xs text-slate-500">Basic: ₹{slip.basic_salary} • Allowances: ₹{slip.allowances} • Deductions: ₹{slip.deductions}</p>
              </div>
              <StatusBadge status={slip.payment_status} />
            </div>
            <div className="rounded-xl bg-blue-50 px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-900">Net Salary</span>
              <span className="text-base font-extrabold text-[#0E47A1]">₹{Number(slip.net_salary).toFixed(2)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void generateSalarySlipPdf(slip, profile, settings, { share: false })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0E47A1] py-2 text-xs font-bold text-white"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => void generateSalarySlipPdf(slip, profile, settings, { share: true })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white py-2 text-xs font-bold text-[#0E47A1]"
              >
                <Share2 className="h-3.5 w-3.5" /> Share PDF
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function OnboardingModuleView({
  onboarding,
  profile,
  busy,
  onSave,
  onViewFile,
}: {
  onboarding: EmployeeOnboardingRecord | null;
  profile: EmployeeProfile;
  busy: boolean;
  onSave: (payload: {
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
  }) => Promise<void>;
  onViewFile: (path: string) => Promise<void>;
}) {
  const [form, setForm] = useState({
    joining_date: onboarding?.joining_date || profile.joining_date || "",
    department: onboarding?.department || profile.department || "",
    reporting_manager: onboarding?.reporting_manager || "",
    bank_name: onboarding?.bank_name || "",
    bank_account_last4: onboarding?.bank_account_last4 || "",
    ifsc_code: onboarding?.ifsc_code || "",
    id_proof_type: onboarding?.id_proof_type || "Aadhaar",
    id_proof_last4: onboarding?.id_proof_last4 || "",
    notes: onboarding?.notes || "",
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const pct = calculateOnboardingCompletion(onboarding);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-slate-900">Onboarding Progress</p>
          <StatusBadge status={onboarding?.verification_status || "pending"} />
        </div>
        <div className="h-2.5 w-full rounded-full bg-blue-100 overflow-hidden">
          <div className="h-full rounded-full bg-[#0E47A1] transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-slate-500">{pct}% completed • Admin verifies submitted documents.</p>
        {onboarding?.admin_remarks && (
          <p className="text-xs font-medium text-blue-700">Admin Note: {onboarding.admin_remarks}</p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void onSave({ ...form, photoFile, proofFile });
        }}
        className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-3"
      >
        <h3 className="text-sm font-bold text-slate-900">Joining Details & Document Submission</h3>
        <input type="date" className="input-field text-sm" value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} />
        <input placeholder="Department" className="input-field text-sm" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
        <input placeholder="Reporting Manager" className="input-field text-sm" value={form.reporting_manager} onChange={(e) => setForm({ ...form, reporting_manager: e.target.value })} />
        <input placeholder="Bank Name" className="input-field text-sm" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <input maxLength={4} placeholder="Account Last 4" className="input-field text-sm" value={form.bank_account_last4} onChange={(e) => setForm({ ...form, bank_account_last4: e.target.value.replace(/\D/g, "") })} />
          <input placeholder="IFSC Code" className="input-field text-sm uppercase" value={form.ifsc_code} onChange={(e) => setForm({ ...form, ifsc_code: e.target.value.toUpperCase() })} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select className="input-field text-sm" value={form.id_proof_type} onChange={(e) => setForm({ ...form, id_proof_type: e.target.value })}>
            <option value="Aadhaar">Aadhaar (Last 4)</option>
            <option value="PAN">PAN</option>
            <option value="Voter ID">Voter ID</option>
          </select>
          <input maxLength={4} placeholder="ID Last 4 Digits" className="input-field text-sm" value={form.id_proof_last4} onChange={(e) => setForm({ ...form, id_proof_last4: e.target.value })} />
        </div>
        <label className="block rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-3 text-xs text-slate-700 cursor-pointer">
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-800"><Upload className="h-3.5 w-3.5" /> {photoFile ? photoFile.name : "Upload Employee Photo (JPG/PNG)"}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="block rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-3 text-xs text-slate-700 cursor-pointer">
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-800"><FileText className="h-3.5 w-3.5" /> {proofFile ? proofFile.name : "Upload ID Proof (PDF/JPG)"}</span>
          <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setProofFile(e.target.files?.[0] ?? null)} />
        </label>
        {onboarding?.id_proof_path && (
          <button type="button" onClick={() => void onViewFile(onboarding.id_proof_path)} className="text-xs font-semibold text-blue-700 underline inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" /> View Uploaded ID Proof
          </button>
        )}
        <textarea rows={2} placeholder="Notes (optional)" className="input-field text-sm" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0E47A1] py-2.5 text-sm font-bold text-white disabled:opacity-60">
          {busy ? "Saving..." : "Save Onboarding Details"}
        </button>
      </form>
    </div>
  );
}

export function TravelPlanModuleView({
  plans,
  busy,
  onSubmit,
}: {
  plans: EmployeeTravelPlan[];
  busy: boolean;
  onSubmit: (payload: { destination: string; start_date: string; end_date: string; purpose: string; estimated_cost: number }) => Promise<void>;
}) {
  const [form, setForm] = useState({ destination: "", start_date: new Date().toISOString().slice(0, 10), end_date: new Date().toISOString().slice(0, 10), purpose: "", estimated_cost: "" });

  return (
    <div className="space-y-4">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!form.destination.trim() || !form.purpose.trim()) return;
          await onSubmit({
            destination: form.destination.trim(),
            start_date: form.start_date,
            end_date: form.end_date,
            purpose: form.purpose.trim(),
            estimated_cost: Math.max(0, Number(form.estimated_cost) || 0),
          });
          setForm({ destination: "", start_date: new Date().toISOString().slice(0, 10), end_date: new Date().toISOString().slice(0, 10), purpose: "", estimated_cost: "" });
        }}
        className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-3"
      >
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Plane className="h-4 w-4 text-blue-700" /> New Travel Plan</h3>
        <input required placeholder="Destination *" className="input-field text-sm" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <input type="date" required className="input-field text-sm" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          <input type="date" required className="input-field text-sm" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
        </div>
        <input type="number" min="0" placeholder="Estimated Cost (Rs.)" className="input-field text-sm" value={form.estimated_cost} onChange={(e) => setForm({ ...form, estimated_cost: e.target.value })} />
        <textarea required rows={2} placeholder="Purpose of Travel *" className="input-field text-sm" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0E47A1] py-2.5 text-sm font-bold text-white disabled:opacity-60">Submit Travel Plan</button>
      </form>

      <div className="space-y-2.5">
        {plans.length === 0 ? (
          <div className="rounded-2xl bg-white border border-blue-100 p-5 text-center text-xs text-slate-500">No travel plans submitted yet.</div>
        ) : plans.map((tp) => (
          <div key={tp.id} className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-slate-900">{tp.destination}</p>
              <StatusBadge status={tp.status} />
            </div>
            <p className="text-slate-600">{tp.start_date} to {tp.end_date} • Est. ₹{tp.estimated_cost}</p>
            <p className="text-slate-700">{tp.purpose}</p>
            {tp.admin_remarks && <p className="text-blue-700 font-medium">Admin Note: {tp.admin_remarks}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmployeeDocsModuleView({
  documents,
  onboarding,
  readOnly,
  busy,
  onUpload,
  onViewFile,
}: {
  documents: EmployeeDocument[];
  onboarding: EmployeeOnboardingRecord | null;
  readOnly?: boolean;
  busy: boolean;
  onUpload?: (payload: { doc_type: string; title: string; file: File }) => Promise<void>;
  onViewFile: (path: string) => Promise<void>;
}) {
  const [docType, setDocType] = useState("id_proof");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);

  return (
    <div className="space-y-4">
      {!readOnly && onUpload && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim() || !file) return;
            await onUpload({ doc_type: docType, title: title.trim(), file });
            setTitle("");
            setFile(null);
          }}
          className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">Upload Employee Document</h3>
          <select className="input-field text-sm" value={docType} onChange={(e) => setDocType(e.target.value)}>
            <option value="id_proof">ID Proof</option>
            <option value="qualification">Qualification Certificate</option>
            <option value="offer_letter">Offer / Joining Letter</option>
            <option value="bank_passbook">Bank Passbook / Cancelled Cheque</option>
            <option value="other">Other Document</option>
          </select>
          <input required placeholder="Document Title *" className="input-field text-sm" value={title} onChange={(e) => setTitle(e.target.value)} />
          <label className="block rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-3 text-xs text-slate-700 cursor-pointer">
            <span className="inline-flex items-center gap-1.5 font-semibold text-blue-800"><Upload className="h-3.5 w-3.5" /> {file ? file.name : "Choose PDF/JPG/PNG (max 5 MB)"}</span>
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <button type="submit" disabled={busy || !file} className="w-full rounded-xl bg-[#0E47A1] py-2.5 text-sm font-bold text-white disabled:opacity-60">
            {busy ? "Uploading..." : "Upload Securely"}
          </button>
        </form>
      )}

      <div className="space-y-2.5">
        {onboarding?.id_proof_path && (
          <div className="rounded-2xl bg-blue-50 border border-blue-200 p-4 flex items-center justify-between gap-2 text-xs">
            <div>
              <p className="font-bold text-slate-900">Onboarding ID Proof ({onboarding.id_proof_type})</p>
              <StatusBadge status={onboarding.verification_status} />
            </div>
            <button type="button" onClick={() => void onViewFile(onboarding.id_proof_path)} className="rounded-lg bg-[#0E47A1] px-3 py-1.5 text-white font-semibold inline-flex items-center gap-1">
              <ExternalLink className="h-3.5 w-3.5" /> View
            </button>
          </div>
        )}

        {documents.length === 0 ? (
          <div className="rounded-2xl bg-white border border-blue-100 p-5 text-center text-xs text-slate-500">No documents uploaded yet.</div>
        ) : documents.map((d) => (
          <div key={d.id} className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm flex items-center justify-between gap-3 text-xs">
            <div className="min-w-0">
              <p className="font-bold text-slate-900 truncate">{d.title}</p>
              <p className="text-slate-500 capitalize mb-1">{d.doc_type.replace("_", " ")}</p>
              <StatusBadge status={d.verification_status} />
              {d.admin_remarks && <p className="mt-1 text-blue-700">{d.admin_remarks}</p>}
            </div>
            <button type="button" onClick={() => void onViewFile(d.file_path)} className="shrink-0 rounded-xl bg-blue-600 px-3 py-2 text-white font-bold inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" /> View
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DprModuleView({
  dprs,
  busy,
  onSubmit,
  onViewFile,
}: {
  dprs: EmployeeDpr[];
  busy: boolean;
  onSubmit: (payload: { report_date: string; title: string; work_description: string; progress_percent: number; photoFile: File | null }) => Promise<void>;
  onViewFile: (path: string) => Promise<void>;
}) {
  const [form, setForm] = useState({ report_date: new Date().toISOString().slice(0, 10), title: "", work_description: "", progress_percent: 50 });
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  return (
    <div className="space-y-4">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!form.title.trim() || !form.work_description.trim()) return;
          await onSubmit({
            report_date: form.report_date,
            title: form.title.trim(),
            work_description: form.work_description.trim(),
            progress_percent: sanitizeDprProgress(form.progress_percent),
            photoFile,
          });
          setForm({ report_date: new Date().toISOString().slice(0, 10), title: "", work_description: "", progress_percent: 50 });
          setPhotoFile(null);
        }}
        className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-3"
      >
        <h3 className="text-sm font-bold text-slate-900">Submit Daily Progress Report (DPR)</h3>
        <input type="date" required className="input-field text-sm" value={form.report_date} onChange={(e) => setForm({ ...form, report_date: e.target.value })} />
        <input required placeholder="Work Title *" className="input-field text-sm" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea required rows={3} placeholder="Describe work completed today *" className="input-field text-sm" value={form.work_description} onChange={(e) => setForm({ ...form, work_description: e.target.value })} />
        <div>
          <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
            <span>Progress</span><span className="text-blue-700">{form.progress_percent}%</span>
          </div>
          <input type="range" min={0} max={100} step={5} className="w-full accent-blue-700" value={form.progress_percent} onChange={(e) => setForm({ ...form, progress_percent: Number(e.target.value) })} />
        </div>
        <label className="block rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-3 text-xs text-slate-700 cursor-pointer">
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-800"><Upload className="h-3.5 w-3.5" /> {photoFile ? photoFile.name : "Optional Photo Attachment"}</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)} />
        </label>
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0E47A1] py-2.5 text-sm font-bold text-white disabled:opacity-60">Submit DPR</button>
      </form>

      <div className="space-y-2.5">
        {dprs.length === 0 ? (
          <div className="rounded-2xl bg-white border border-blue-100 p-5 text-center text-xs text-slate-500">No DPRs submitted yet.</div>
        ) : dprs.map((d) => (
          <div key={d.id} className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">{d.title}</p>
                <p className="text-slate-500">{d.report_date} • Progress: {d.progress_percent}%</p>
              </div>
              <StatusBadge status={d.status} />
            </div>
            <p className="text-slate-700 whitespace-pre-line">{d.work_description}</p>
            {d.photo_path && (
              <button type="button" onClick={() => void onViewFile(d.photo_path)} className="text-blue-700 font-semibold underline inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" /> View Attached Photo
              </button>
            )}
            {d.admin_remarks && <p className="text-blue-700 font-medium">Admin Review: {d.admin_remarks}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function TaModuleView({
  claims,
  plans,
  busy,
  onSubmit,
  onViewFile,
}: {
  claims: EmployeeTaClaim[];
  plans: EmployeeTravelPlan[];
  busy: boolean;
  onSubmit: (payload: { travel_plan_id: string | null; claim_date: string; route_details: string; expense_details: string; amount: number; billFile: File | null }) => Promise<void>;
  onViewFile: (path: string) => Promise<void>;
}) {
  const [form, setForm] = useState({ travel_plan_id: "", claim_date: new Date().toISOString().slice(0, 10), route_details: "", expense_details: "", amount: "" });
  const [billFile, setBillFile] = useState<File | null>(null);

  return (
    <div className="space-y-4">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!form.expense_details.trim()) return;
          await onSubmit({
            travel_plan_id: form.travel_plan_id || null,
            claim_date: form.claim_date,
            route_details: form.route_details.trim(),
            expense_details: form.expense_details.trim(),
            amount: Math.max(0, Number(form.amount) || 0),
            billFile,
          });
          setForm({ travel_plan_id: "", claim_date: new Date().toISOString().slice(0, 10), route_details: "", expense_details: "", amount: "" });
          setBillFile(null);
        }}
        className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-3"
      >
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5"><Receipt className="h-4 w-4 text-blue-700" /> Apply Travel Allowance (TA)</h3>
        {plans.length > 0 && (
          <select className="input-field text-sm" value={form.travel_plan_id} onChange={(e) => setForm({ ...form, travel_plan_id: e.target.value })}>
            <option value="">Link Travel Plan (optional)</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.destination} ({p.start_date})</option>)}
          </select>
        )}
        <input type="date" required className="input-field text-sm" value={form.claim_date} onChange={(e) => setForm({ ...form, claim_date: e.target.value })} />
        <input placeholder="Route (e.g., Bundu → Ranchi → Bundu)" className="input-field text-sm" value={form.route_details} onChange={(e) => setForm({ ...form, route_details: e.target.value })} />
        <input required type="number" min="0" step="0.01" placeholder="Claim Amount (Rs.) *" className="input-field text-sm" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        <textarea required rows={2} placeholder="Expense Breakdown *" className="input-field text-sm" value={form.expense_details} onChange={(e) => setForm({ ...form, expense_details: e.target.value })} />
        <label className="block rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-3 text-xs text-slate-700 cursor-pointer">
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-800"><Upload className="h-3.5 w-3.5" /> {billFile ? billFile.name : "Attach Bill / Receipt (PDF/JPG)"}</span>
          <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setBillFile(e.target.files?.[0] ?? null)} />
        </label>
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0E47A1] py-2.5 text-sm font-bold text-white disabled:opacity-60">Submit TA Claim</button>
      </form>

      <div className="space-y-2.5">
        {claims.length === 0 ? (
          <div className="rounded-2xl bg-white border border-blue-100 p-5 text-center text-xs text-slate-500">No TA claims yet.</div>
        ) : claims.map((c) => (
          <div key={c.id} className="rounded-2xl bg-white border border-blue-100 p-4 shadow-sm space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">₹{Number(c.amount).toFixed(2)} • {c.claim_date}</p>
                <p className="text-slate-500">{c.route_details || "Local Travel"}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <StatusBadge status={c.approval_status} />
                <span className={`text-[10px] font-bold uppercase ${c.payment_status === "paid" ? "text-emerald-700" : "text-slate-500"}`}>
                  Payment: {c.payment_status}
                </span>
              </div>
            </div>
            <p className="text-slate-700">{c.expense_details}</p>
            {c.bill_path && (
              <button type="button" onClick={() => void onViewFile(c.bill_path)} className="text-blue-700 font-semibold underline inline-flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" /> View Bill
              </button>
            )}
            {c.admin_remarks && <p className="text-blue-700 font-medium">Admin Note: {c.admin_remarks}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DigitalIdCardView({
  profile,
  settings,
}: {
  profile: EmployeeProfile;
  settings: SiteSettings;
}) {
  const empCode = profile.employee_code || `GVEMP-${profile.id.slice(0, 6).toUpperCase()}`;
  const verifyUrl = buildEmployeeVerificationUrl(`https://${settings.domain || "gvesks-official-bundu.netlify.app"}`, empCode);
  const [qrUrl, setQrUrl] = useState("");

  useEffect(() => {
    QRCode.toDataURL(verifyUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#0E47A1", light: "#FFFFFF" },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(""));
  }, [verifyUrl]);

  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-xs overflow-hidden rounded-3xl bg-white border border-blue-200 shadow-xl">
        <div className="bg-gradient-to-br from-[#0E47A1] via-[#1565C0] to-[#2563EB] px-5 py-5 text-center text-white">
          <img
            src={settings.logo_url || "/images/emblem-logo.jpg"}
            alt={settings.org_name}
            className="mx-auto h-14 w-14 rounded-full border-2 border-white bg-white object-cover shadow"
          />
          <p className="mt-2 text-xs font-extrabold tracking-wide uppercase">{settings.short_name || "GVESKS OFFICIAL"}</p>
          <p className="text-[10px] text-blue-100 leading-tight mt-0.5">{settings.org_name}</p>
        </div>

        <div className="px-5 py-5 text-center">
          <div className="mx-auto -mt-12 h-20 w-20 rounded-full border-4 border-white bg-blue-100 shadow-md overflow-hidden flex items-center justify-center">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.full_name} className="h-full w-full object-cover" />
            ) : (
              <span className="text-xl font-extrabold text-[#0E47A1]">
                {(profile.full_name || "GE").slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <h3 className="mt-3 text-lg font-extrabold text-slate-900">{profile.full_name}</h3>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
            {profile.designation || profile.role.replace("_", " ")}
          </p>

          <div className="mt-4 rounded-2xl bg-blue-50/70 p-3 text-left text-xs space-y-1.5 border border-blue-100">
            <div className="flex justify-between"><span className="text-slate-500 font-medium">Employee ID</span><span className="font-mono font-bold text-slate-900">{empCode}</span></div>
            <div className="flex justify-between"><span className="text-slate-500 font-medium">Department</span><span className="font-semibold text-slate-800">{profile.department || "General"}</span></div>
            <div className="flex justify-between"><span className="text-slate-500 font-medium">Blood Group</span><span className="font-semibold text-slate-800">{profile.blood_group || "—"}</span></div>
            <div className="flex justify-between"><span className="text-slate-500 font-medium">Status</span><span className="inline-flex items-center gap-1 font-bold text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> {profile.is_active ? "Active" : "Inactive"}</span></div>
          </div>

          <div className="mt-4 flex flex-col items-center">
            {qrUrl ? (
              <img src={qrUrl} alt="Employee verification QR code" className="h-28 w-28 rounded-xl border border-blue-100 p-1 bg-white" />
            ) : (
              <div className="h-28 w-28 rounded-xl bg-slate-100 flex items-center justify-center text-[10px] text-slate-400">QR Loading</div>
            )}
            <p className="mt-1.5 text-[10px] text-slate-500 inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-blue-700" /> Scan to verify employee authenticity
            </p>
          </div>
        </div>
        <div className="h-2 bg-gradient-to-r from-[#0E47A1] to-[#2563EB]" />
      </div>

      <div className="mx-auto max-w-xs grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => void generateEmployeeIdCardPdf(profile, settings, { share: false })}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0E47A1] py-2.5 text-xs font-bold text-white"
        >
          <Download className="h-3.5 w-3.5" /> Download PDF
        </button>
        <button
          type="button"
          onClick={() => void generateEmployeeIdCardPdf(profile, settings, { share: true })}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white py-2.5 text-xs font-bold text-[#0E47A1]"
        >
          <Share2 className="h-3.5 w-3.5" /> Share ID
        </button>
      </div>
    </div>
  );
}
