"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, UserPlus } from "lucide-react";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";
import { isSupabaseConfigured, createBrowserSupabaseClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setStatus({ ok: false, msg: "Password must be at least 8 characters long." });
      return;
    }
    setLoading(true);
    setStatus(null);

    if (isSupabaseConfigured()) {
      const supabase = createBrowserSupabaseClient();
      if (supabase) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name, phone } },
        });
        setLoading(false);
        if (error) {
          setStatus({ ok: false, msg: error.message });
          return;
        }
        setStatus({
          ok: true,
          msg: "Account created! Please verify your email inbox, then sign in to the Student Portal.",
        });
        return;
      }
    }

    setLoading(false);
    setStatus({
      ok: true,
      msg: "Registration workflow ready! Connect Supabase Auth in .env.local to activate live email verification and student logins.",
    });
  };

  return (
    <PublicShell>
      <PageHero
        title="Student Registration"
        subtitle="Create a student portal account to access your personal admission status, attendance, fees, results, and certificates."
        breadcrumb={[{ label: "Student Registration" }]}
      />
      <section className="mx-auto max-w-xl px-4 py-14 sm:px-6">
        <form onSubmit={handleSubmit} className="surface-card rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-navy-900/5 p-2.5 text-gold-600">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-navy-900">Create Student Account</h2>
              <p className="text-xs text-ink-500">Lowest-privilege student role assigned automatically.</p>
            </div>
          </div>

          {status && (
            <div className={`rounded-xl p-4 text-sm flex items-start gap-2.5 ${
              status.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"
            }`}>
              {status.ok && <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />}
              <span>{status.msg}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-navy-900">Full Name *</label>
            <input required className="input-field" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-navy-900">Mobile Number *</label>
            <input required className="input-field" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-navy-900">Email Address *</label>
            <input required type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-navy-900">Password (min 8 characters) *</label>
            <input required type="password" minLength={8} className="input-field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          <button type="submit" disabled={loading} className="btn-navy w-full rounded-lg py-3 text-sm disabled:opacity-60">
            {loading ? "Creating Account..." : "Register Account"}
          </button>

          <p className="text-center text-xs text-ink-500">
            Already registered?{" "}
            <Link href="/student/login" className="font-semibold text-navy-800 underline">
              Sign in to Student Portal
            </Link>
            . Looking to submit an admission form?{" "}
            <Link href="/admission" className="font-semibold text-navy-800 underline">
              Online Admission
            </Link>
          </p>
        </form>
      </section>
    </PublicShell>
  );
}
