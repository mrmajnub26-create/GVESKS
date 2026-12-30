export type OfflineMutationType =
  | "attendance_check_in"
  | "leave_apply"
  | "travel_apply"
  | "dpr_submit"
  | "ta_submit"
  | "profile_update";

function defaultIsRetryable(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string; status?: number };
  const code = String(e.code ?? "");
  const status = typeof e.status === "number" ? e.status : undefined;
  const msg = String(e.message ?? "").toLowerCase();
  if (/^(22|23|42)/.test(code) || code.startsWith("PGRST1") || code.startsWith("PGRST2") || code.startsWith("PGRST3")) {
    return false;
  }
  if (status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return false;
  }
  if (status === 408 || status === 429 || (status !== undefined && status >= 500)) {
    return true;
  }
  return msg.includes("failed to fetch") || msg.includes("network") || msg.includes("timeout") || msg.includes("econnreset");
}

export interface OfflineQueueItem {
  id: string;
  idempotencyKey: string;
  type: OfflineMutationType;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export const EMPLOYEE_OFFLINE_QUEUE_KEY = "gvesks_emp_offline_queue_v1";

export function loadOfflineQueue(storage: StorageLike | null | undefined): OfflineQueueItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(EMPLOYEE_OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(storage: StorageLike | null | undefined, items: OfflineQueueItem[]): void {
  if (!storage) return;
  try {
    if (items.length === 0) storage.removeItem(EMPLOYEE_OFFLINE_QUEUE_KEY);
    else storage.setItem(EMPLOYEE_OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Adds a mutation to the offline queue while preventing duplicate entries
 * via deterministic idempotencyKey (e.g., attendance:<empId>:<YYYY-MM-DD>).
 */
export function enqueueOfflineItem(
  queue: OfflineQueueItem[],
  entry: Omit<OfflineQueueItem, "attempts" | "createdAt"> & { createdAt?: string }
): { queue: OfflineQueueItem[]; added: boolean } {
  const existingIdx = queue.findIndex((q) => q.idempotencyKey === entry.idempotencyKey);
  if (existingIdx >= 0) {
    // Replace profile updates with latest edit; deduplicate everything else
    if (entry.type === "profile_update") {
      const next = [...queue];
      next[existingIdx] = {
        ...next[existingIdx],
        payload: entry.payload,
        createdAt: entry.createdAt ?? new Date().toISOString(),
      };
      return { queue: next, added: false };
    }
    return { queue, added: false };
  }

  return {
    queue: [
      ...queue,
      {
        ...entry,
        attempts: 0,
        createdAt: entry.createdAt ?? new Date().toISOString(),
      },
    ],
    added: true,
  };
}

export interface FlushQueueResult {
  remaining: OfflineQueueItem[];
  syncedCount: number;
  deduplicatedCount: number;
  failedPermanentCount: number;
}

/**
 * Replays queued items in FIFO order.
 * - Drops items that succeed.
 * - Drops items rejected with 23505 (already synced on another device).
 * - Keeps items that fail with transient/network errors for later retry.
 * - Stops retrying non-transient permission/validation errors after logging them.
 */
export async function flushOfflineQueue(
  queue: OfflineQueueItem[],
  executor: (item: OfflineQueueItem) => Promise<{ ok: boolean; error?: { code?: string; message?: string; status?: number } | null }>,
  options?: { maxAttempts?: number; shouldRetry?: (error: unknown) => boolean }
): Promise<FlushQueueResult> {
  const maxAttempts = options?.maxAttempts ?? 5;
  const shouldRetry = options?.shouldRetry ?? defaultIsRetryable;
  const remaining: OfflineQueueItem[] = [];
  let syncedCount = 0;
  let deduplicatedCount = 0;
  let failedPermanentCount = 0;

  for (const item of queue) {
    try {
      const res = await executor(item);
      if (res.ok) {
        syncedCount += 1;
        continue;
      }
      const errCode = String(res.error?.code ?? "");
      if (errCode === "23505") {
        // Already exists in Supabase (e.g., synced from another device) -> safe to clear
        deduplicatedCount += 1;
        continue;
      }
      const nextAttempts = item.attempts + 1;
      if (shouldRetry(res.error) && nextAttempts < maxAttempts) {
        remaining.push({
          ...item,
          attempts: nextAttempts,
          lastError: res.error?.message || "Transient error; will retry.",
        });
      } else {
        failedPermanentCount += 1;
      }
    } catch (err) {
      const e = err as { code?: string; message?: string; status?: number };
      const nextAttempts = item.attempts + 1;
      if (shouldRetry(e) && nextAttempts < maxAttempts) {
        remaining.push({
          ...item,
          attempts: nextAttempts,
          lastError: e?.message || "Network unavailable; will retry.",
        });
      } else {
        failedPermanentCount += 1;
      }
    }
  }

  return { remaining, syncedCount, deduplicatedCount, failedPermanentCount };
}
