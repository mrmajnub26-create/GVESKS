import { createClient } from "@supabase/supabase-js";

/**
 * SERVER-ONLY privileged Supabase client.
 * Never import this module into any Client Component ("use client").
 * Always verify the caller's session and role before executing privileged operations.
 */
export function createAdminSupabaseClient() {
  if (typeof window !== "undefined") {
    throw new Error("Admin Supabase client must never execute in the browser.");
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
