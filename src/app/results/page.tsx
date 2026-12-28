"use client";

import React, { useState } from "react";
import { Award, Download, Search } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { downloadResultPdf } from "@/lib/export-utils";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";
import type { ExamResult } from "@/types/database";

export default function ResultsPage() {
  const { state } = useAppStore();
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<ExamResult[]>([]);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (q.length < 2) return;
    const client = isSupabaseConfigured() ? createBrowserSupabaseClient() : null;
    if (client) {
      const { data, error } = await client.rpc("lookup_published_results", { search_query: query.trim() });
      if (error) return window.alert("Search failed. Check your internet connection and try again.");
      setMatches(
        (data ?? []).map((r: any) => ({
          ...r,
          student_name_snapshot: r.student_name,
          course_name_snapshot: r.course_name,
          is_published: true,
        }))
      );
      setSearched(true);
      return;
    }
    const found = state.results.filter(
      (r) =>
        r.is_published &&
        (r.registration_no.toLowerCase() === q ||
          r.student_name_snapshot.toLowerCase().includes(q))
    );
    setMatches(found);
    setSearched(true);
  };

  return (
    <PublicShell>
      <PageHero
        title="Examination Results"
        subtitle="Search published results by registration number and download your statement PDF."
        breadcrumb={[{ label: "Results" }]}
      />
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <form onSubmit={handleSearch} className="surface-card rounded-2xl p-6 sm:p-8 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-ink-500" />
            <input
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Registration Number..."
              className="input-field pl-10"
            />
          </div>
          <button type="submit" className="btn-gold rounded-lg px-6 py-2.5 text-sm whitespace-nowrap">
            Search Results
          </button>
        </form>

        {searched && (
          <div className="mt-8 space-y-5">
            {matches.length === 0 ? (
              <div className="surface-card rounded-2xl p-8 text-center">
                <Award className="mx-auto h-9 w-9 text-gold-600" />
                <p className="mt-2 font-semibold text-navy-900">No published results found</p>
                <p className="mt-1 text-xs text-ink-500">
                  Only authorized, published results appear here. Double-check the registration number or contact {state.settings.phone}.
                </p>
              </div>
            ) : (
              matches.map((r) => (
                <article key={r.id} className="surface-card rounded-2xl p-6 sm:p-8 border-t-4 border-t-gold-500">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-mono text-xs font-bold text-gold-700">{r.registration_no}</p>
                      <h2 className="mt-1 font-display text-2xl font-bold text-navy-900">
                        {r.student_name_snapshot}
                      </h2>
                      <p className="text-sm text-ink-500">
                        {r.course_name_snapshot} • {r.exam_title} {r.exam_date ? `(${r.exam_date})` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadResultPdf(r, state.settings)}
                      className="btn-navy inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs"
                    >
                      <Download className="h-4 w-4" /> Download Result PDF
                    </button>
                  </div>

                  {r.marks_summary.length > 0 && (
                    <div className="mt-5 overflow-x-auto">
                      <table className="w-full text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-border-subtle bg-surface-subtle text-left text-xs uppercase text-ink-500">
                            <th className="py-2.5 px-3">Subject</th>
                            <th className="py-2.5 px-3 text-right">Obtained</th>
                            <th className="py-2.5 px-3 text-right">Max</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {r.marks_summary.map((m, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 px-3 font-medium">{m.subject}</td>
                              <td className="py-2.5 px-3 text-right">{m.obtained}</td>
                              <td className="py-2.5 px-3 text-right">{m.max}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-4 text-sm">
                    <span>
                      Total: <strong>{r.total_obtained ?? "—"}</strong> / {r.total_max ?? "—"}
                    </span>
                    <span className="rounded bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-700">
                      {r.grade_or_status || "Published"}
                    </span>
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
