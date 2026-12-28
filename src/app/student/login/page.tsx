"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { isSupabaseConfigured, createBrowserSupabaseClient } from "@/lib/supabase/client";

export default function StudentLoginPage() {
  const { state, supabaseEnabled } = useAppStore();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (isSupabaseConfigured()) {
      const supabase = createBrowserSupabaseClient();
      if (supabase) {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: identifier.trim(),
          password,
        });
        setLoading(false);
        if (err) {
          setError(err.message);
          return;
        }
        router.push("/student");
        return;
      }
    }

    // Preview mode: lookup by exact Registration No. + Mobile (never exposes other students)
    setLoading(false);
    const matched = state.students.find(
      (s) =>
        s.registration_no.toUpperCase() === identifier.trim().toUpperCase() &&
        s.mobile.replace(/\D/g, "") === password.replace(/\D/g, "")
    );
    if (matched) {
      window.sessionStorage.setItem("gvesks_student_id", matched.id);
      router.push("/student");
      return;
    }
    if (state.students.length === 0) {
      setError("No students enrolled yet. Approve an admission or add a student in /admin first, or connect Supabase Auth for live logins.");
      return;
    }
    setError("No matching student found for that Registration Number and registered Mobile Number.");
  };

  return (
    <div className="min-h-screen navy-panel flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl border-t-4 border-t-gold-500">
        <div className="text-center mb-6">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-navy-900 text-gold-300">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold text-navy-900">Student Portal Login</h1>
          <p className="mt-1 text-xs text-ink-500">{state.settings.org_name}</p>
        </div>

        {!supabaseEnabled && (
          <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Preview Mode:</strong> Enter your <strong>Registration No.</strong> and registered <strong>Mobile Number</strong>. Once Supabase Auth is connected, email + password authentication applies with strict RLS self-only isolation.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">
              {supabaseEnabled ? "Email Address" : "Registration Number"}
            </label>
            <input
              required
              type={supabaseEnabled ? "email" : "text"}
              placeholder={supabaseEnabled ? "student@example.com" : "GVREG-2026-0001"}
              className="input-field"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">
              {supabaseEnabled ? "Password" : "Registered Mobile Number"}
            </label>
            <input
              required
              type={supabaseEnabled ? "password" : "text"}
              className="input-field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" disabled={loading} className="btn-navy w-full rounded-lg py-3 text-sm disabled:opacity-60">
            {loading ? "Signing In..." : "Sign In to Student Portal"}
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
          <Link href="/" className="hover:text-navy-900 underline">← Home</Link>
          <Link href="/reset-password" className="hover:text-navy-900 underline">Forgot Password?</Link>
          <Link href="/register" className="hover:text-navy-900 underline">Create Account</Link>
        </div>
      </div>
    </div>
  );
}
