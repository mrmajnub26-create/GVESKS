import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const certNo = req.nextUrl.searchParams.get("certNo")?.trim();
  if (!certNo || certNo.length < 3) {
    return NextResponse.json({ verified: false, error: "Provide a valid certificate number." }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { verified: false, mode: "preview", message: "Connect Supabase to enable server-side certificate verification." },
      { status: 503 }
    );
  }

  const { data, error } = await supabase.rpc("verify_certificate_by_number", {
    cert_no: certNo,
  });

  if (error || !data || data.length === 0) {
    return NextResponse.json({ verified: false });
  }

  return NextResponse.json({ verified: true, record: data[0] });
}
