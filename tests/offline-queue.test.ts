import test from "node:test";
import assert from "node:assert/strict";

import {
  enqueueOfflineItem,
  flushOfflineQueue,
  loadOfflineQueue,
  saveOfflineQueue,
  type OfflineQueueItem,
  type StorageLike,
} from "../src/lib/offline-queue.ts";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test("1. Offline queue deduplicates attendance check-ins by idempotencyKey", () => {
  const first = enqueueOfflineItem([], {
    id: "1",
    idempotencyKey: "attendance:emp-1:2026-12-30",
    type: "attendance_check_in",
    payload: { employee_id: "emp-1", attendance_date: "2026-12-30", status: "present" },
  });
  assert.equal(first.added, true);
  assert.equal(first.queue.length, 1);

  const dup = enqueueOfflineItem(first.queue, {
    id: "2",
    idempotencyKey: "attendance:emp-1:2026-12-30",
    type: "attendance_check_in",
    payload: { employee_id: "emp-1", attendance_date: "2026-12-30", status: "half_day" },
  });
  assert.equal(dup.added, false);
  assert.equal(dup.queue.length, 1);
  assert.equal(dup.queue[0].payload.status, "present");
});

test("2. Profile updates coalesce to latest value without duplicating queue items", () => {
  const first = enqueueOfflineItem([], {
    id: "p1",
    idempotencyKey: "profile:emp-1",
    type: "profile_update",
    payload: { id: "emp-1", phone: "9000000001" },
  });
  const second = enqueueOfflineItem(first.queue, {
    id: "p2",
    idempotencyKey: "profile:emp-1",
    type: "profile_update",
    payload: { id: "emp-1", phone: "9999999999" },
  });
  assert.equal(second.queue.length, 1);
  assert.equal(second.queue[0].payload.phone, "9999999999");
});

test("3. Persistent storage round-trips queue cleanly and clears when empty", () => {
  const storage = createMemoryStorage();
  const { queue } = enqueueOfflineItem([], {
    id: "1",
    idempotencyKey: "leave:emp-1:2026-12-30",
    type: "leave_apply",
    payload: { reason: "Fever" },
  });
  saveOfflineQueue(storage, queue);
  const loaded = loadOfflineQueue(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].payload.reason, "Fever");

  saveOfflineQueue(storage, []);
  assert.equal(loadOfflineQueue(storage).length, 0);
});

test("4. flushOfflineQueue clears synced & 23505 duplicates, retains transient failures, drops RLS failures", async () => {
  const queue: OfflineQueueItem[] = [
    { id: "a", idempotencyKey: "k-a", type: "attendance_check_in", payload: {}, createdAt: "2026-12-30T10:00:00Z", attempts: 0 },
    { id: "b", idempotencyKey: "k-b", type: "attendance_check_in", payload: {}, createdAt: "2026-12-30T10:01:00Z", attempts: 0 },
    { id: "c", idempotencyKey: "k-c", type: "leave_apply", payload: {}, createdAt: "2026-12-30T10:02:00Z", attempts: 0 },
    { id: "d", idempotencyKey: "k-d", type: "dpr_submit", payload: {}, createdAt: "2026-12-30T10:03:00Z", attempts: 0 },
  ];

  const order: string[] = [];
  const res = await flushOfflineQueue(queue, async (item) => {
    order.push(item.id);
    if (item.id === "a") return { ok: true };
    if (item.id === "b") return { ok: false, error: { code: "23505", message: "duplicate key" } };
    if (item.id === "c") return { ok: false, error: { message: "Failed to fetch" } };
    return { ok: false, error: { code: "42501", message: "permission denied" } };
  });

  assert.deepEqual(order, ["a", "b", "c", "d"]);
  assert.equal(res.syncedCount, 1);
  assert.equal(res.deduplicatedCount, 1);
  assert.equal(res.failedPermanentCount, 1);
  assert.equal(res.remaining.length, 1);
  assert.equal(res.remaining[0].id, "c");
  assert.equal(res.remaining[0].attempts, 1);
});
