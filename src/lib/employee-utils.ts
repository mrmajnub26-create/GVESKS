import type {
  EmployeeAttendanceRecord,
  EmployeeAttendanceStatus,
  EmployeeLeaveBalance,
  EmployeeOnboardingRecord,
  LeaveType,
} from "@/types/employee";
import type { UserRole } from "@/types/database";

export function getGreetingByHour(hour: number): "Good Morning" | "Good Afternoon" | "Good Evening" {
  const h = ((hour % 24) + 24) % 24;
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

export function isAuthorizedEmployeeRole(role: UserRole | null | undefined, isActive: boolean): boolean {
  if (!isActive) return false;
  return role === "super_admin" || role === "admin" || role === "staff" || role === "teacher";
}

export function isEmployeeAdminRole(role: UserRole | null | undefined, isActive: boolean): boolean {
  if (!isActive) return false;
  return role === "super_admin" || role === "admin";
}

export function calculateLeaveDays(startDate: string, endDate: string): number {
  const sMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate.trim());
  const eMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endDate.trim());
  if (!sMatch || !eMatch) return 0;

  const sMs = Date.UTC(Number(sMatch[1]), Number(sMatch[2]) - 1, Number(sMatch[3]));
  const eMs = Date.UTC(Number(eMatch[1]), Number(eMatch[2]) - 1, Number(eMatch[3]));
  if (eMs < sMs) return 0;

  return Math.round((eMs - sMs) / 86400000) + 1;
}

export function getRemainingLeaveBalance(balance: EmployeeLeaveBalance, type: LeaveType): number {
  if (type === "casual") return Math.max(0, Number((balance.casual_total - balance.casual_used).toFixed(1)));
  if (type === "sick") return Math.max(0, Number((balance.sick_total - balance.sick_used).toFixed(1)));
  return Math.max(0, Number((balance.other_total - balance.other_used).toFixed(1)));
}

export function applyApprovedLeaveDeduction(
  balance: EmployeeLeaveBalance,
  type: LeaveType,
  days: number
): EmployeeLeaveBalance {
  const safeDays = Math.max(0, Number(days) || 0);
  if (type === "casual") return { ...balance, casual_used: Number((balance.casual_used + safeDays).toFixed(1)) };
  if (type === "sick") return { ...balance, sick_used: Number((balance.sick_used + safeDays).toFixed(1)) };
  return { ...balance, other_used: Number((balance.other_used + safeDays).toFixed(1)) };
}

export function hasDuplicateAttendance(
  records: Pick<EmployeeAttendanceRecord, "employee_id" | "attendance_date">[],
  employeeId: string,
  date: string
): boolean {
  return records.some((r) => r.employee_id === employeeId && r.attendance_date === date);
}

export function calculateNetSalary(basic: number, allowances: number, deductions: number): number {
  const b = Number.isFinite(basic) && basic > 0 ? basic : 0;
  const a = Number.isFinite(allowances) && allowances > 0 ? allowances : 0;
  const d = Number.isFinite(deductions) && deductions > 0 ? deductions : 0;
  return Number(Math.max(0, b + a - d).toFixed(2));
}

export function sanitizeDprProgress(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

export function buildEmployeeVerificationUrl(baseUrl: string, employeeCode: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "") || "https://gvesks-official-bundu.netlify.app";
  const safeCode = employeeCode.trim().toUpperCase();
  return `${cleanBase}/verify-employee?code=${encodeURIComponent(safeCode)}`;
}

export function calculateOnboardingCompletion(record: EmployeeOnboardingRecord | null): number {
  if (!record) return 0;
  const fields = [
    record.joining_date,
    record.department,
    record.bank_name,
    record.bank_account_last4,
    record.ifsc_code,
    record.id_proof_type,
    record.id_proof_last4,
    record.photo_path,
    record.id_proof_path,
  ];
  const filled = fields.filter((f) => Boolean(f && String(f).trim())).length;
  return Math.round((filled / fields.length) * 100);
}

export interface CalendarCell {
  dateStr: string;
  day: number;
  inCurrentMonth: boolean;
}

export function buildMonthCalendarCells(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = firstDay.getUTCDay(); // 0 = Sun
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const prevMonthDays = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();

  const fmt = (y: number, m0: number, d: number) => {
    const dt = new Date(Date.UTC(y, m0, d));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    return `${yy}-${mm}-${dd}`;
  };

  const cells: CalendarCell[] = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    cells.push({ dateStr: fmt(year, monthIndex - 1, d), day: d, inCurrentMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ dateStr: fmt(year, monthIndex, d), day: d, inCurrentMonth: true });
  }

  while (cells.length % 7 !== 0) {
    const nextDay = cells.length - (startWeekday + daysInMonth) + 1;
    cells.push({ dateStr: fmt(year, monthIndex + 1, nextDay), day: nextDay, inCurrentMonth: false });
  }

  return cells;
}

export function summarizeAttendanceMonth(
  records: EmployeeAttendanceRecord[],
  year: number,
  monthIndex: number
): Record<EmployeeAttendanceStatus, number> {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}-`;
  const summary: Record<EmployeeAttendanceStatus, number> = {
    present: 0,
    half_day: 0,
    absent: 0,
    holiday: 0,
    leave: 0,
  };
  for (const r of records) {
    if (r.attendance_date.startsWith(prefix)) {
      summary[r.status] = (summary[r.status] ?? 0) + 1;
    }
  }
  return summary;
}

export function monthLabel(year: number, monthIndex: number): string {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${months[((monthIndex % 12) + 12) % 12]} ${year}`;
}

export function monthName(month1Based: number): string {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return months[Math.min(11, Math.max(0, month1Based - 1))];
}
