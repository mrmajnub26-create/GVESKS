import type { ActivityLog, AppDatabaseState, UserRole } from "@/types/database";

export type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "error";

export interface SupabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

export interface RestoreTableResult {
  table: string;
  count: number;
  ok: boolean;
  error?: string;
}

export interface RestoreSummary {
  totalRestored: number;
  tables: RestoreTableResult[];
  skippedProfiles: boolean;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

const NULLABLE_FK_KEYS = ["course_id", "student_id", "application_id", "album_id", "user_id"] as const;
const DATE_KEYS = ["dob", "admission_date", "publish_date", "published_at", "event_date", "attendance_date", "payment_date", "exam_date", "issue_date"] as const;
const ALLOWED_PRIVATE_FOLDERS = ["admissions", "students", "employees", "results", "certificates", "backups"] as const;
const ALLOWED_PRIVATE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "pdf", "json"] as const;

export type PrivateStorageFolder = (typeof ALLOWED_PRIVATE_FOLDERS)[number];

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (e.g. rejects 2026-02-31).
 */
export function isValidDateString(
  value: string,
  options?: { minYear?: number; disallowFuture?: boolean; today?: string }
): boolean {
  const trimmed = value.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const minYear = options?.minYear ?? 1900;

  if (year < minYear || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  const exactMatch =
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day;
  if (!exactMatch) return false;

  if (options?.disallowFuture) {
    const today = options.today ?? new Date().toISOString().slice(0, 10);
    if (trimmed > today) return false;
  }

  return true;
}

/**
 * Converts empty/blank/invalid date strings to null so PostgreSQL DATE columns never error.
 */
export function normalizeDateInput(
  value: unknown,
  options?: { minYear?: number; disallowFuture?: boolean; today?: string }
): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (!isValidDateString(trimmed, options)) return null;
  return trimmed;
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Prepares any entity object for safe PostgreSQL INSERT/UPSERT via Supabase.
 * - Removes virtual/joined UI fields.
 * - Converts empty string FK/date values to null.
 * - Optionally strips client-generated sequence placeholders on fresh insert
 *   so multi-device admin phones never collide on unique numbers.
 * - On backup restore, strictly strips privilege fields on profiles.
 */
export function sanitizeRowForTable(
  table: string,
  item: object,
  options?: { mode?: "insert" | "upsert" | "restore"; allowNonUuidId?: boolean }
): Record<string, unknown> {
  const mode = options?.mode ?? "upsert";
  const row: Record<string, unknown> = { ...(item as Record<string, unknown>) };

  // Remove virtual joined display fields not present as table columns
  if (table === "students") {
    delete row.course_title;
  }
  if (table === "fee_records") {
    delete row.student_name;
    delete row.registration_no;
    delete row.course_title;
  }
  if (table === "attendance_records") {
    delete row.student_name;
    delete row.registration_no;
  }

  // Never overwrite protected privilege fields during JSON backup restore
  if (table === "profiles" && mode === "restore") {
    delete row.role;
    delete row.permissions;
    delete row.is_active;
  }

  // Normalize nullable foreign keys
  for (const key of NULLABLE_FK_KEYS) {
    if (key in row) {
      if (row[key] === "" || row[key] === undefined) {
        row[key] = null;
      } else if (typeof row[key] === "string" && !isUuid(row[key])) {
        row[key] = null;
      }
    }
  }

  // Normalize date columns so "" never reaches PostgreSQL DATE columns
  for (const key of DATE_KEYS) {
    if (key in row) {
      const normalized =
        key === "dob"
          ? normalizeDateInput(row[key], { disallowFuture: true })
          : normalizeDateInput(row[key]);
      row[key] = normalized;
    }
  }

  // Strip non-UUID client IDs on insert/restore so DB generates valid UUIDs
  if (!options?.allowNonUuidId && "id" in row && row.id !== undefined && row.id !== null) {
    if (table !== "site_settings" && typeof row.id === "string" && !isUuid(row.id)) {
      delete row.id;
    }
  }

  // Avoid multi-device sequence collisions on fresh inserts in Supabase
  if (mode === "insert") {
    if (table === "students") {
      if (typeof row.registration_no === "string" && row.registration_no.startsWith("AUTO-")) {
        delete row.registration_no;
      }
      if (typeof row.student_id_code === "string" && row.student_id_code.startsWith("AUTO-")) {
        delete row.student_id_code;
      }
    }
    if (table === "fee_records") {
      if (typeof row.receipt_no === "string" && row.receipt_no.startsWith("AUTO-")) {
        delete row.receipt_no;
      }
    }
    if (table === "admission_applications") {
      if (typeof row.application_no === "string" && row.application_no.startsWith("AUTO-")) {
        delete row.application_no;
      }
    }
  }

  // Numeric sanity for fee records
  if (table === "fee_records") {
    if (typeof row.total_amount === "number" && (!Number.isFinite(row.total_amount) || row.total_amount < 0)) {
      row.total_amount = 0;
    }
    if (typeof row.paid_amount === "number" && (!Number.isFinite(row.paid_amount) || row.paid_amount < 0)) {
      row.paid_amount = 0;
    }
  }

  return row;
}

/**
 * Classifies whether a Supabase/network error is transient and safe to retry.
 * Never retries permission, validation, or conflict errors.
 */
export function isRetryableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as SupabaseErrorLike;
  const code = String(e.code ?? "");
  const status = typeof e.status === "number" ? e.status : undefined;
  const message = String(e.message ?? "").toLowerCase();

  // Never retry Postgres constraint, validation, or RLS errors
  if (/^(22|23|42)/.test(code) || code.startsWith("PGRST1") || code.startsWith("PGRST2") || code.startsWith("PGRST3")) {
    return false;
  }
  if (status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return false;
  }

  if (status === 408 || status === 429 || (status !== undefined && status >= 500)) {
    return true;
  }

  return (
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("econnreset") ||
    message.includes("temporarily unavailable") ||
    message.includes("503") ||
    message.includes("502") ||
    message.includes("504")
  );
}

/**
 * Converts Supabase / Postgres errors into safe, user-friendly messages without leaking secrets.
 */
export function formatSupabaseError(err: unknown): string {
  if (!err) return "Unknown cloud error occurred.";
  if (typeof err === "string") return err;
  const e = err as SupabaseErrorLike;
  const code = String(e.code ?? "");
  const raw = String(e.message ?? "Cloud operation failed.");

  switch (code) {
    case "23505":
      return "Duplicate record conflict: this record already exists (possibly updated from another device). Please refresh and try again.";
    case "23503":
      return "Linked record not found. Please refresh the latest data from Supabase and try again.";
    case "22007":
    case "22008":
      return "Invalid date value provided. Use a valid date (YYYY-MM-DD) or leave optional date blank.";
    case "22P02":
      return "Invalid input format detected. Please verify IDs and numeric fields.";
    case "23514":
      return "Data validation rule failed. Please verify dates, amounts, and required fields.";
    case "42501":
      return "Permission denied by security policy (RLS). Only authorized Admin/Staff accounts can perform this action.";
    case "PGRST116":
      return "Requested record was not found. It may have been updated or moved on another device.";
    default:
      if (raw.toLowerCase().includes("failed to fetch") || raw.toLowerCase().includes("network")) {
        return "Network error: unable to reach Supabase. Check your internet connection and retry.";
      }
      return raw;
  }
}

/**
 * Executes an async operation with exponential backoff for transient network/5xx errors.
 */
export async function executeWithRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options?: {
    maxRetries?: number;
    baseDelayMs?: number;
    shouldRetry?: (error: unknown) => boolean;
    sleep?: (ms: number) => Promise<void>;
  }
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 2;
  const baseDelayMs = options?.baseDelayMs ?? 300;
  const shouldRetry = options?.shouldRetry ?? isRetryableError;
  const sleep = options?.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation(attempt);
    } catch (err) {
      lastError = err;
      if (attempt >= maxRetries || !shouldRetry(err)) {
        throw err;
      }
      await sleep(baseDelayMs * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

/**
 * Serializes an ActivityLog into the public.admin_activity_logs JSONB schema.
 */
export function activityLogToRow(
  entry: Omit<ActivityLog, "id" | "created_at"> & { id?: string; created_at?: string },
  actorId?: string | null
): Record<string, unknown> {
  return {
    ...(entry.id && isUuid(entry.id) ? { id: entry.id } : {}),
    actor_id: actorId && isUuid(actorId) ? actorId : null,
    actor_name: entry.actor_name || "Authorized User",
    actor_role: entry.actor_role || "staff",
    action: entry.action,
    entity_type: entry.entity_type,
    entity_id: entry.entity_id || "",
    details: { message: entry.details },
    ...(entry.created_at ? { created_at: entry.created_at } : {}),
  };
}

/**
 * Deserializes a public.admin_activity_logs row into the UI ActivityLog shape.
 */
export function rowToActivityLog(row: Record<string, unknown>): ActivityLog {
  const rawDetails = row.details;
  let details = "";
  if (typeof rawDetails === "string") {
    details = rawDetails;
  } else if (rawDetails && typeof rawDetails === "object") {
    const obj = rawDetails as Record<string, unknown>;
    details = typeof obj.message === "string" ? obj.message : JSON.stringify(rawDetails);
  }
  return {
    id: String(row.id ?? ""),
    actor_name: String(row.actor_name ?? "Authorized User"),
    actor_role: String(row.actor_role ?? ""),
    action: String(row.action ?? ""),
    entity_type: String(row.entity_type ?? ""),
    entity_id: String(row.entity_id ?? ""),
    details,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

/**
 * Checks whether a user profile is authorized to perform backup restoration in Supabase.
 */
export function validateRestoreRole(role: UserRole | null | undefined, isActive: boolean | null | undefined): boolean {
  if (!isActive) return false;
  return role === "super_admin" || role === "admin";
}

/**
 * Validates the structure of an uploaded JSON backup snapshot before restoration.
 */
export function validateBackupSnapshot(
  parsed: unknown
): { ok: true; data: AppDatabaseState } | { ok: false; error: string } {
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Invalid backup file: expected a JSON object." };
  }
  const obj = parsed as Record<string, unknown>;
  if (!obj.settings || typeof obj.settings !== "object") {
    return { ok: false, error: "Invalid backup structure: missing settings object." };
  }
  const requiredArrays = ["courses", "students"] as const;
  for (const key of requiredArrays) {
    if (!Array.isArray(obj[key])) {
      return { ok: false, error: `Invalid backup structure: "${key}" must be an array.` };
    }
  }
  const optionalArrays = [
    "pages",
    "team",
    "notices",
    "news",
    "events",
    "albums",
    "galleryItems",
    "testimonials",
    "faqs",
    "admissions",
    "attendance",
    "fees",
    "results",
    "certificates",
    "messages",
  ] as const;
  for (const key of optionalArrays) {
    if (obj[key] !== undefined && !Array.isArray(obj[key])) {
      return { ok: false, error: `Invalid backup structure: "${key}" must be an array when present.` };
    }
  }
  return { ok: true, data: obj as unknown as AppDatabaseState };
}

/**
 * Builds a sanitized, traversal-safe path inside the private-documents bucket.
 */
export function buildPrivateStoragePath(
  folder: PrivateStorageFolder,
  subFolder: string,
  originalName: string,
  uniqueId: string
): { ok: true; path: string } | { ok: false; error: string } {
  if (!(ALLOWED_PRIVATE_FOLDERS as readonly string[]).includes(folder)) {
    return { ok: false, error: "Unsupported private storage folder." };
  }
  const safeSub = subFolder.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  const safeId = uniqueId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || `file-${Date.now()}`;
  const baseName = originalName.split(/[\\/]/).pop() ?? "";
  const dotIdx = baseName.lastIndexOf(".");
  const rawExt = dotIdx >= 0 ? baseName.slice(dotIdx + 1).toLowerCase() : "";
  const ext = rawExt.replace(/[^a-z0-9]/g, "");

  if (!(ALLOWED_PRIVATE_EXTENSIONS as readonly string[]).includes(ext)) {
    return { ok: false, error: `File extension ".${ext || "unknown"}" is not allowed in private storage.` };
  }

  const normalizedExt = ext === "jpeg" ? "jpg" : ext;
  const path = safeSub
    ? `${folder}/${safeSub}/${safeId}.${normalizedExt}`
    : `${folder}/${safeId}.${normalizedExt}`;

  if (path.includes("..") || path.startsWith("/") || path.includes("\\")) {
    return { ok: false, error: "Unsafe storage path rejected." };
  }

  return { ok: true, path };
}

/**
 * Distinguishes real Supabase private-storage paths from legacy data URLs or bare filenames.
 */
export function isStoredStoragePath(value: string | null | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return false;
  }
  if (trimmed.includes("..") || trimmed.startsWith("/") || trimmed.includes("\\")) {
    return false;
  }
  return ALLOWED_PRIVATE_FOLDERS.some((f) => trimmed.startsWith(`${f}/`));
}
