import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  applyApprovedLeaveDeduction,
  buildEmployeeVerificationUrl,
  buildMonthCalendarCells,
  calculateLeaveDays,
  calculateNetSalary,
  calculateOnboardingCompletion,
  getGreetingByHour,
  getRemainingLeaveBalance,
  hasDuplicateAttendance,
  isAuthorizedEmployeeRole,
  isEmployeeAdminRole,
  sanitizeDprProgress,
  summarizeAttendanceMonth,
} from "../src/lib/employee-utils.ts";

const REPO_ROOT = process.cwd();

test("1. Greeting follows morning/afternoon/evening schedule", () => {
  assert.equal(getGreetingByHour(6), "Good Morning");
  assert.equal(getGreetingByHour(11), "Good Morning");
  assert.equal(getGreetingByHour(12), "Good Afternoon");
  assert.equal(getGreetingByHour(16), "Good Afternoon");
  assert.equal(getGreetingByHour(17), "Good Evening");
  assert.equal(getGreetingByHour(22), "Good Evening");
});

test("2. RBAC blocks students and inactive accounts from Employee & Admin portals", () => {
  assert.equal(isAuthorizedEmployeeRole("super_admin", true), true);
  assert.equal(isAuthorizedEmployeeRole("admin", true), true);
  assert.equal(isAuthorizedEmployeeRole("staff", true), true);
  assert.equal(isAuthorizedEmployeeRole("teacher", true), true);
  assert.equal(isAuthorizedEmployeeRole("student", true), false);
  assert.equal(isAuthorizedEmployeeRole("staff", false), false);

  assert.equal(isEmployeeAdminRole("super_admin", true), true);
  assert.equal(isEmployeeAdminRole("admin", true), true);
  assert.equal(isEmployeeAdminRole("staff", true), false);
  assert.equal(isEmployeeAdminRole("teacher", true), false);
  assert.equal(isEmployeeAdminRole("student", true), false);
  assert.equal(isEmployeeAdminRole("admin", false), false);
});

test("3. Leave days calculation & balance deduction work accurately", () => {
  assert.equal(calculateLeaveDays("2026-12-30", "2026-12-30"), 1);
  assert.equal(calculateLeaveDays("2026-12-28", "2026-12-30"), 3);
  assert.equal(calculateLeaveDays("2026-12-30", "2026-12-28"), 0);
  assert.equal(calculateLeaveDays("invalid", "2026-12-30"), 0);

  const bal = {
    id: "b1",
    employee_id: "e1",
    year: 2026,
    casual_total: 12,
    casual_used: 2,
    sick_total: 10,
    sick_used: 1,
    other_total: 5,
    other_used: 0,
  };
  assert.equal(getRemainingLeaveBalance(bal, "casual"), 10);
  assert.equal(getRemainingLeaveBalance(bal, "sick"), 9);
  assert.equal(getRemainingLeaveBalance(bal, "other"), 5);

  const updated = applyApprovedLeaveDeduction(bal, "casual", 3);
  assert.equal(updated.casual_used, 5);
  assert.equal(getRemainingLeaveBalance(updated, "casual"), 7);
});

test("4. Duplicate attendance prevention & monthly summary", () => {
  const rows = [
    { id: "1", employee_id: "emp-1", attendance_date: "2026-12-01", status: "present" as const, check_in_time: "09:00", check_out_time: "", remarks: "" },
    { id: "2", employee_id: "emp-1", attendance_date: "2026-12-02", status: "half_day" as const, check_in_time: "09:30", check_out_time: "", remarks: "" },
    { id: "3", employee_id: "emp-1", attendance_date: "2026-12-03", status: "absent" as const, check_in_time: "", check_out_time: "", remarks: "" },
    { id: "4", employee_id: "emp-1", attendance_date: "2026-11-30", status: "present" as const, check_in_time: "09:00", check_out_time: "", remarks: "" },
  ];
  assert.equal(hasDuplicateAttendance(rows, "emp-1", "2026-12-01"), true);
  assert.equal(hasDuplicateAttendance(rows, "emp-1", "2026-12-04"), false);
  assert.equal(hasDuplicateAttendance(rows, "emp-2", "2026-12-01"), false);

  const summary = summarizeAttendanceMonth(rows, 2026, 11); // December (0-indexed)
  assert.equal(summary.present, 1);
  assert.equal(summary.half_day, 1);
  assert.equal(summary.absent, 1);
});

test("5. Net salary, DPR progress, onboarding %, and QR verification URL", () => {
  assert.equal(calculateNetSalary(25000, 3000, 1500), 26500);
  assert.equal(calculateNetSalary(5000, 0, 9000), 0);
  assert.equal(calculateNetSalary(Number.NaN, 1000, -50), 1000);

  assert.equal(sanitizeDprProgress(130), 100);
  assert.equal(sanitizeDprProgress(-10), 0);
  assert.equal(sanitizeDprProgress(65.4), 65);

  assert.equal(calculateOnboardingCompletion(null), 0);
  assert.equal(
    calculateOnboardingCompletion({
      id: "o1",
      employee_id: "e1",
      joining_date: "2026-01-01",
      department: "Ops",
      reporting_manager: "Director",
      bank_name: "SBI",
      bank_account_last4: "1234",
      ifsc_code: "SBIN0000123",
      id_proof_type: "Aadhaar",
      id_proof_last4: "5678",
      photo_path: "employees/e1/photo.jpg",
      id_proof_path: "employees/e1/id.pdf",
      notes: "",
      verification_status: "pending",
      admin_remarks: "",
      verified_at: null,
    }),
    100
  );

  assert.equal(
    buildEmployeeVerificationUrl("https://gvesks-official-bundu.netlify.app/", "gvemp-2026-001"),
    "https://gvesks-official-bundu.netlify.app/verify-employee?code=GVEMP-2026-001"
  );

  const decCells = buildMonthCalendarCells(2026, 11);
  assert.equal(decCells.length % 7, 0);
  assert.equal(decCells.filter((c) => c.inCurrentMonth).length, 31);
});

test("6. SQL migration 007 is non-destructive, enables RLS on all 11 tables, and has no service_role", () => {
  const sqlPath = path.join(REPO_ROOT, "supabase/migrations/007_employee_management.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  const codeOnly = sql.toUpperCase().replace(/--.*$/gm, "");

  assert.equal(/\bDROP\s+TABLE\b/.test(codeOnly), false);
  assert.equal(/\bTRUNCATE\b/.test(codeOnly), false);
  assert.equal(/\bDELETE\s+FROM\b/.test(codeOnly), false);
  assert.equal(codeOnly.includes("SERVICE_ROLE"), false);

  for (const tbl of [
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
  ]) {
    assert.match(sql, new RegExp(`ALTER TABLE public\\.${tbl} ENABLE ROW LEVEL SECURITY`));
  }
  assert.match(sql, /verify_employee_by_code/);
  assert.match(sql, /private_docs_employee_own_insert/);
  assert.match(sql, /private_docs_employee_own_read/);
});

test("7. Android package name and signing configuration remain preserved", () => {
  const gradle = fs.readFileSync(path.join(REPO_ROOT, "android/app/build.gradle.kts"), "utf8");
  assert.match(gradle, /applicationId = "in\.gvesks\.official"/);
  assert.match(gradle, /applicationIdSuffix = "\.debug"/);
  assert.match(gradle, /versionCode = 3/);
  assert.match(gradle, /versionName = "1\.1\.0"/);
  assert.match(gradle, /signingConfigs/);
});

test("8. Zero SUPABASE_SERVICE_ROLE_KEY leak across all employee & admin client files", () => {
  const scan = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...scan(full));
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  for (const file of scan(path.join(REPO_ROOT, "src"))) {
    const text = fs.readFileSync(file, "utf8");
    if (text.trimStart().startsWith('"use client"') || text.trimStart().startsWith("'use client'")) {
      assert.equal(text.includes("SUPABASE_SERVICE_ROLE_KEY"), false, `Leaked key in ${file}`);
      assert.equal(text.includes("createAdminSupabaseClient"), false, `Admin client in ${file}`);
    }
  }
});
