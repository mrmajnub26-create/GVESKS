"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, Download, Pin, Search } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function NoticesPage() {
  const { state } = useAppStore();
  const [query, setQuery] = useState("");

  const notices = state.notices
    .filter((n) => n.is_published)
    .filter((n) => `${n.title} ${n.description}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.publish_date.localeCompare(a.publish_date));

  return (
    <PublicShell>
      <PageHero
        title="Notice Board"
        subtitle="Official announcements, schedules, and downloadable PDF notices."
        breadcrumb={[{ label: "Notice Board" }]}
      />
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <div className="relative max-w-md mb-8">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-ink-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notices..."
            className="input-field pl-10"
          />
        </div>

        {notices.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <Bell className="mx-auto h-10 w-10 text-gold-600" />
            <h2 className="mt-3 font-display text-2xl font-bold text-navy-900">No Notices Published</h2>
            <p className="mt-2 text-sm text-ink-500">
              Publish pinned announcements and downloadable PDF notices from{" "}
              <Link href="/admin" className="font-semibold text-navy-800 underline">
                Admin Dashboard → Notice Management
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {notices.map((n) => (
              <article
                key={n.id}
                className={`surface-card rounded-2xl p-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between ${
                  n.is_pinned ? "border-l-4 border-l-gold-500" : ""
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.is_pinned && (
                      <span className="inline-flex items-center gap-1 rounded bg-gold-100 px-2 py-0.5 text-[11px] font-bold text-gold-700">
                        <Pin className="h-3 w-3" /> PINNED
                      </span>
                    )}
                    <span className="text-xs font-medium text-ink-500">{n.publish_date}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-navy-900">{n.title}</h2>
                  {n.description ? (
                    <p className="text-sm leading-relaxed text-ink-700 whitespace-pre-line">{n.description}</p>
                  ) : null}
                </div>
                {n.pdf_url ? (
                  <a
                    href={n.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="btn-navy inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-xs"
                  >
                    <Download className="h-4 w-4" /> Download PDF
                  </a>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
