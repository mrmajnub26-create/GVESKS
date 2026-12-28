"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, KeyRound } from "lucide-react";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";
import { isSupabaseConfigured, createBrowserSupabaseClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (isSupabaseConfigured()) {
      const supabase = createBrowserSupabaseClient();
      if (supabase) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/student/login`,
        });
        setLoading(false);
        if (error) {
          setMessage({ ok: false, text: error.message });
          return;
        }
      }
    } else {
      setLoading(false);
    }

    setMessage({
      ok: true,
      text: "If an account exists for this email address, a secure password reset link will be sent via Supabase Auth once configured.",
    });
  };

  return (
    <PublicShell>
      <PageHero title="Reset Password" subtitle="Request a secure password reset link for your Student or Admin account." breadcrumb={[{ label: "Reset Password" }]} />
      <section className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <form onSubmit={handleSubmit} className="surface-card rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5 text-navy-900">
            <KeyRound className="h-5 w-5 text-gold-600" />
            <h2 className="font-display text-xl font-bold">Password Recovery</h2>
          </div>
          {message && (
            <div className={`rounded-xl p-3 text-sm flex items-start gap-2 ${message.ok ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
              {message.ok && <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />}
              <span>{message.text}</span>
            </div>
          )}
          <input required type="email" placeholder="Registered email address" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" disabled={loading} className="btn-navy w-full rounded-lg py-3 text-sm">{loading ? "Sending..." : "Send Reset Link"}</button>
          <p className="text-center text-xs text-ink-500">
            <Link href="/student/login" className="underline">Back to Student Login</Link> • <Link href="/admin" className="underline">Admin Login</Link>
          </p>
        </form>
      </section>
    </PublicShell>
  );
}
