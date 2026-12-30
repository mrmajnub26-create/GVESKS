import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  activityLogToRow,
  buildPrivateStoragePath,
  executeWithRetry,
  formatSupabaseError,
  isRetryableError,
  isStoredStoragePath,
  isValidDateString,
  normalizeDateInput,
  rowToActivityLog,
  sanitizeRowForTable,
  validateBackupSnapshot,
  validateRestoreRole,
} from "../src/lib/sync-utils.ts";

const REPO_ROOT = process.cwd();

test("1. DOB & date validation accepts real dates and rejects empty/invalid/future dates", () => {
  assert.equal(isValidDateString("2005-08-15", { disallowFuture: true, today: "2026-12-30" }), true);
  assert.equal(isValidDateString("2024-02-29", { disallowFuture: true, today: "2026-12-30" }), true);
  assert.equal(isValidDateString("2026-02-31", { disallowFuture: true, today: "2026-12-30" }), false);
  assert.equal(isValidDateString("2099-01-01", { disallowFuture: true, today: "2026-12-30" }), false);
  assert.equal(isValidDateString("abcd", { disallowFuture: true, today: "2026-12-30" }), false);
  assert.equal(isValidDateString("1850-01-01", { disallowFuture: true, today: "2026-12-30" }), false);

  assert.equal(normalizeDateInput("", { disallowFuture: true, today: "2026-12-30" }), null);
  assert.equal(normalizeDateInput("   ", { disallowFuture: true, today: "2026-12-30" }), null);
  assert.equal(normalizeDateInput(null, { disallowFuture: true, today: "2026-12-30" }), null);
  assert.equal(normalizeDateInput("2026-02-31", { disallowFuture: true, today: "2026-12-30" }), null);
  assert.equal(normalizeDateInput("2004-05-20", { disallowFuture: true, today: "2026-12-30" }), "2004-05-20");
});

test("2. Persistent Activity Log serialization round-trips JSONB cleanly", () => {
  const actorUuid = "11111111-1111-1111-1111-111111111111";
  const row = activityLogToRow(
    {
      actor_name: "Primary Owner",
      actor_role: "super_admin",
      action: "UPDATE_STUDENT",
      entity_type: "students",
      entity_id: "22222222-2222-2222-2222-222222222222",
      details: "Updated phone number",
    },
    actorUuid
  );

  assert.equal(row.actor_id, actorUuid);
  assert.deepEqual(row.details, { message: "Updated phone number" });
  assert.equal(row.actor_name, "Primary Owner");

  const decoded = rowToActivityLog({
    ...row,
    id: "33333333-3333-3333-3333-333333333333",
    created_at: "2026-12-30T10:00:00Z",
  });
  assert.equal(decoded.details, "Updated phone number");
  assert.equal(decoded.actor_role, "super_admin");
  assert.equal(decoded.action, "UPDATE_STUDENT");

  // Non-UUID actor_id is safely normalized to null
  const anonRow = activityLogToRow(
    { actor_name: "Staff", actor_role: "staff", action: "TEST", entity_type: "notices", entity_id: "x", details: "ok" },
    "not-a-uuid"
  );
  assert.equal(anonRow.actor_id, null);
});

test("3. Backup validation & RBAC authorization protect restoreBackupJson", () => {
  assert.equal(validateRestoreRole("super_admin", true), true);
  assert.equal(validateRestoreRole("admin", true), true);
  assert.equal(validateRestoreRole("admin", false), false);
  assert.equal(validateRestoreRole("staff", true), false);
  assert.equal(validateRestoreRole("teacher", true), false);
  assert.equal(validateRestoreRole("student", true), false);
  assert.equal(validateRestoreRole(null, true), false);

  assert.equal(validateBackupSnapshot(null).ok, false);
  assert.equal(validateBackupSnapshot({}).ok, false);
  assert.equal(validateBackupSnapshot({ settings: {}, courses: "bad", students: [] }).ok, false);
  assert.equal(
    validateBackupSnapshot({ settings: { org_name: "GVESKS" }, courses: [], students: [], notices: [] }).ok,
    true
  );
});

test("4. sanitizeRowForTable strips virtual fields, normalizes dates/FKs, avoids sequence collisions & protects privileges", () => {
  const studentRow = sanitizeRowForTable(
    "students",
    {
      id: "11111111-1111-1111-1111-111111111111",
      registration_no: "AUTO-temp-1",
      student_id_code: "AUTO-temp-2",
      course_id: "",
      dob: "",
      course_title: "DCA",
    },
    { mode: "insert" }
  );
  assert.equal("course_title" in studentRow, false);
  assert.equal("registration_no" in studentRow, false);
  assert.equal("student_id_code" in studentRow, false);
  assert.equal(studentRow.course_id, null);
  assert.equal(studentRow.dob, null);

  const feeRow = sanitizeRowForTable(
    "fee_records",
    {
      id: "11111111-1111-1111-1111-111111111111",
      receipt_no: "AUTO-rcp-1",
      student_id: "22222222-2222-2222-2222-222222222222",
      student_name: "Ravi",
      registration_no: "GVREG-2026-0001",
      course_title: "DCA",
      total_amount: -50,
      paid_amount: 100,
    },
    { mode: "insert" }
  );
  assert.equal("student_name" in feeRow, false);
  assert.equal("registration_no" in feeRow, false);
  assert.equal("course_title" in feeRow, false);
  assert.equal("receipt_no" in feeRow, false);
  assert.equal(feeRow.total_amount, 0);
  assert.equal(feeRow.paid_amount, 100);

  const attendanceRow = sanitizeRowForTable("attendance_records", {
    id: "att-123-2026-12-30",
    student_id: "22222222-2222-2222-2222-222222222222",
    student_name: "Ravi",
    registration_no: "GVREG-2026-0001",
    attendance_date: "2026-12-30",
    status: "present",
  });
  assert.equal("student_name" in attendanceRow, false);
  assert.equal("registration_no" in attendanceRow, false);
  assert.equal("id" in attendanceRow, false);

  const restoredProfile = sanitizeRowForTable(
    "profiles",
    {
      id: "11111111-1111-1111-1111-111111111111",
      full_name: "User",
      role: "super_admin",
      permissions: { manage_students: true },
      is_active: true,
    },
    { mode: "restore" }
  );
  assert.equal("role" in restoredProfile, false);
  assert.equal("permissions" in restoredProfile, false);
  assert.equal("is_active" in restoredProfile, false);
  assert.equal(restoredProfile.full_name, "User");
});

test("5. Private storage paths block traversal & dangerous extensions", () => {
  const validPhoto = buildPrivateStoragePath("admissions", "2026-12-30-abc123", "my photo.JPEG", "id-001");
  assert.equal(validPhoto.ok, true);
  if (validPhoto.ok) {
    assert.equal(validPhoto.path, "admissions/2026-12-30-abc123/id-001.jpg");
    assert.equal(isStoredStoragePath(validPhoto.path), true);
  }

  const badExt = buildPrivateStoragePath("admissions", "folder1", "shell.exe", "id-002");
  assert.equal(badExt.ok, false);

  const traversalSub = buildPrivateStoragePath("admissions", "../../etc", "doc.pdf", "id-003");
  assert.equal(traversalSub.ok, true);
  if (traversalSub.ok) {
    assert.equal(traversalSub.path.includes(".."), false);
  }

  assert.equal(isStoredStoragePath("../admissions/a.pdf"), false);
  assert.equal(isStoredStoragePath("data:image/png;base64,abc"), false);
  assert.equal(isStoredStoragePath("plain-filename.pdf"), false);
  assert.equal(isStoredStoragePath("public/file.pdf"), false);
});

test("6. Error mapping & retry logic handle transient vs conflict/RLS errors safely", async () => {
  assert.equal(isRetryableError({ code: "42501", message: "permission denied" }), false);
  assert.equal(isRetryableError({ code: "23505", message: "duplicate key" }), false);
  assert.equal(isRetryableError({ code: "22007", message: "invalid date" }), false);
  assert.equal(isRetryableError({ message: "Failed to fetch" }), true);
  assert.equal(isRetryableError({ status: 503, message: "Service unavailable" }), true);

  assert.match(formatSupabaseError({ code: "23505" }), /Duplicate record conflict/i);
  assert.match(formatSupabaseError({ code: "42501" }), /Permission denied/i);
  assert.match(formatSupabaseError({ code: "22007" }), /Invalid date/i);

  let transientAttempts = 0;
  const recovered = await executeWithRetry(
    async () => {
      transientAttempts++;
      if (transientAttempts < 3) throw new Error("Failed to fetch");
      return "ok";
    },
    { maxRetries: 2, baseDelayMs: 1, sleep: async () => {} }
  );
  assert.equal(recovered, "ok");
  assert.equal(transientAttempts, 3);

  let rlsAttempts = 0;
  await assert.rejects(
    async () =>
      executeWithRetry(
        async () => {
          rlsAttempts++;
          throw { code: "42501", message: "permission denied" };
        },
        { maxRetries: 3, baseDelayMs: 1, sleep: async () => {} }
      ),
    (err: { code?: string; message?: string }) =>
      err?.code === "42501" && err?.message === "permission denied"
  );
  assert.equal(rlsAttempts, 1);
});

test("7. SQL migration 006 is non-destructive, idempotent, and preserves RBAC guards", () => {
  const sqlPath = path.join(REPO_ROOT, "supabase/migrations/006_phase1_sync_and_integrity.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  const upper = sql.toUpperCase();

  // Strip SQL comments before scanning destructive statements
  const codeOnly = upper.replace(/--.*$/gm, "");
  assert.equal(/\bDROP\s+TABLE\b/.test(codeOnly), false);
  assert.equal(/\bTRUNCATE\b/.test(codeOnly), false);
  assert.equal(/\bDELETE\s+FROM\b/.test(codeOnly), false);
  assert.equal(codeOnly.includes("SERVICE_ROLE"), false);

  assert.match(sql, /admin_activity_logs/);
  assert.match(sql, /ALTER COLUMN dob DROP NOT NULL/);
  assert.match(sql, /idx_students_unique_application_id/);
  assert.match(sql, /private_docs_admission_insert/);
  assert.match(sql, /private_docs_student_own_read/);
  assert.match(sql, /supabase_realtime/);
});

test("8. No service_role key leaks in client components", () => {
  const scanDir = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...scanDir(full));
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };

  for (const file of scanDir(path.join(REPO_ROOT, "src"))) {
    const content = fs.readFileSync(file, "utf8");
    const isClient = content.trimStart().startsWith('"use client"') || content.trimStart().startsWith("'use client'");
    if (isClient) {
      assert.equal(
        content.includes("SUPABASE_SERVICE_ROLE_KEY"),
        false,
        `Client component leaked SUPABASE_SERVICE_ROLE_KEY: ${file}`
      );
      assert.equal(
        content.includes("createAdminSupabaseClient"),
        false,
        `Client component imported admin client: ${file}`
      );
    }
  }
});
