"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";
import { createBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface VerifiedEmployee {
  employee_code: string;
  full_name: string;
  designation: string;
  department: string;
  role: string;
  joining_date: string | null;
  avatar_url: string;
  is_active: boolean;
}

function VerifyEmployeeContent() {
  const params = useSearchParams();
  const initialCode = params.get("code") || "";
  const [code, setCode] = useState(initialCode);
  const [record, setRecord] = useState<VerifiedEmployee | null>(null);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const verifyCode = async (target: string) => {
    const clean = target.trim().toUpperCase();
    if (clean.length < 3) return;
    setLoading(true);
    setError("");
    setRecord(null);
    setSearched(false);

    if (!isSupabaseConfigured()) {
      setLoading(false);
      setSearched(true);
      setError("Connect Supabase to verify official employee ID cards online.");
      return;
    }

    const client = createBrowserSupabaseClient();
    if (!client) {
      setLoading(false);
      return;
    }
    const { data, error: rpcErr } = await client.rpc("verify_employee_by_code", { emp_code: clean });
    setLoading(false);
    setSearched(true);
    if (rpcErr) {
      setError("Verification service unavailable. Please try again later.");
      return;
    }
    setRecord((data?.[0] as VerifiedEmployee) ?? null);
  };

  useEffect(() => {
    if (initialCode) void verifyCode(initialCode);
  }, [initialCode]);

  return (
    <section className="mx-auto max-w-xl px-4 py-12">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void verifyCode(code);
        }}
        className="surface-card rounded-2xl p-6 space-y-4 border-t-4 border-t-[#0E47A1]"
      >
        <h2 className="text-xl font-bold text-[#0E47A1] flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" /> Verify Official Employee ID
        </h2>
        <input
          required
          placeholder="Enter Employee ID (e.g., GVEMP-2026-001)"
          className="input-field font-mono uppercase"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#0E47A1] py-2.5 text-sm font-bold text-white disabled:opacity-60">
          {loading ? "Verifying..." : "Verify Employee"}
        </button>
      </form>

      {error && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}</div>
      )}

      {searched && !error && (
        <div className="mt-5 surface-card rounded-2xl p-6">
          {record ? (
            <div className="text-center space-y-2">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                {record.is_active ? "Verified Active Employee" : "Employee Record Inactive"}
              </p>
              <h3 className="text-xl font-extrabold text-slate-900">{record.full_name}</h3>
              <p className="text-sm font-semibold text-blue-700">{record.designation || record.role.replace("_", " ")}</p>
              <p className="font-mono text-xs text-slate-600">ID: {record.employee_code}</p>
              {record.department && <p className="text-xs text-slate-600">Department: {record.department}</p>}
              {record.joining_date && <p className="text-xs text-slate-500">Joined: {record.joining_date}</p>}
            </div>
          ) : (
            <div className="text-center space-y-2">
              <ShieldAlert className="mx-auto h-10 w-10 text-red-500" />
              <p className="text-sm font-bold text-red-700">No active employee found with that ID code.</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default function VerifyEmployeePage() {
  return (
    <PublicShell>
      <PageHero
        title="Employee ID Verification"
        subtitle="Scan the QR code on an official GVESKS employee ID card or enter the Employee ID manually."
        breadcrumb={[{ label: "Verify Employee" }]}
      />
      <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">Loading verifier...</div>}>
        <VerifyEmployeeContent />
      </Suspense>
    </PublicShell>
  );
}
