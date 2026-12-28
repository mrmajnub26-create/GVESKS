"use client";

import React, { useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";
import type { CertificateRecord } from "@/types/database";

export default function VerifyCertificatePage() {
  const { state } = useAppStore();
  const [certNo, setCertNo] = useState("");
  const [record, setRecord] = useState<CertificateRecord | null>(null);
  const [searched, setSearched] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = certNo.trim().toUpperCase();
    const client = isSupabaseConfigured() ? createBrowserSupabaseClient() : null;
    if (client) {
      const { data, error } = await client.rpc("verify_certificate_by_number", { cert_no: cleaned });
      if (error) return window.alert("Search failed. Check your internet connection and try again.");
      const row = data?.[0];
      setRecord(row ? ({ ...row, student_name_snapshot: row.student_name, course_name_snapshot: row.course_name } as CertificateRecord) : null);
      setSearched(true);
      return;
    }
    const found = state.certificates.find(
      (c) =>
        c.certificate_no.trim().toUpperCase() === cleaned &&
        c.verification_status === "approved"
    );
    setRecord(found ?? null);
    setSearched(true);
  };

  return (
    <PublicShell>
      <PageHero
        title="Certificate Verification"
        subtitle="Verify whether a certificate number exists in the organization's authorized and approved records."
        breadcrumb={[{ label: "Certificate Verification" }]}
      />
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <form onSubmit={handleVerify} className="surface-card rounded-2xl p-6 sm:p-8 space-y-4">
          <label className="block text-sm font-semibold text-navy-900">
            Enter Certificate Number
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              required
              value={certNo}
              onChange={(e) => setCertNo(e.target.value)}
              placeholder="Enter exact certificate number..."
              className="input-field font-mono uppercase"
            />
            <button type="submit" className="btn-gold rounded-lg px-6 py-2.5 text-sm whitespace-nowrap">
              Verify Now
            </button>
          </div>
          <p className="text-xs text-ink-500">
            Only approved certificates issued by {state.settings.org_name} are displayed. Unapproved, revoked, or unrecognized numbers will not match.
          </p>
        </form>

        {searched && (
          <div className="mt-8">
            {record ? (
              <div className="surface-card rounded-2xl p-6 sm:p-8 border-2 border-emerald-500/50 bg-emerald-50/40">
                <div className="flex items-center gap-3 text-emerald-700">
                  <ShieldCheck className="h-8 w-8" />
                  <div>
                    <h2 className="font-display text-2xl font-bold">Verified Record Found</h2>
                    <p className="text-xs font-semibold uppercase tracking-wider">Approved in Organization Records</p>
                  </div>
                </div>
                <dl className="mt-6 grid gap-4 sm:grid-cols-2 text-sm">
                  <div>
                    <dt className="text-xs uppercase text-ink-500 font-semibold">Certificate Number</dt>
                    <dd className="font-mono font-bold text-navy-900">{record.certificate_no}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-ink-500 font-semibold">Recipient Name</dt>
                    <dd className="font-semibold text-navy-900">{record.student_name_snapshot}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-ink-500 font-semibold">Course / Program</dt>
                    <dd className="font-semibold text-navy-900">{record.course_name_snapshot}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-ink-500 font-semibold">Issue Date</dt>
                    <dd className="font-semibold text-navy-900">{record.issue_date || "—"}</dd>
                  </div>
                  {record.grade_or_remarks && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs uppercase text-ink-500 font-semibold">Grade / Remarks</dt>
                      <dd className="font-semibold text-navy-900">{record.grade_or_remarks}</dd>
                    </div>
                  )}
                </dl>
              </div>
            ) : (
              <div className="surface-card rounded-2xl p-8 text-center border border-amber-300 bg-amber-50/50">
                <ShieldAlert className="mx-auto h-10 w-10 text-amber-600" />
                <h2 className="mt-3 font-display text-xl font-bold text-navy-900">
                  No Approved Record Found
                </h2>
                <p className="mt-2 text-sm text-ink-700">
                  Certificate number <span className="font-mono font-semibold">{certNo}</span> does not match any approved record. Contact us at {state.settings.phone} for manual confirmation.
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
