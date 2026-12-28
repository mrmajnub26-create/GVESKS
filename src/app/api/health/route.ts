import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    organization: "Gramin Vikash Evam Samaj Kalyan Samiti Bundu",
    domain: process.env.NEXT_PUBLIC_SITE_URL || "https://GVESKS.in",
    supabaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
    timestamp: new Date().toISOString(),
  });
}
