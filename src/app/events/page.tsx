"use client";

import React from "react";
import Link from "next/link";
import { Calendar, MapPin } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function EventsPage() {
  const { state } = useAppStore();
  const events = state.events
    .filter((e) => e.is_published)
    .sort((a, b) => b.event_date.localeCompare(a.event_date));

  return (
    <PublicShell>
      <PageHero
        title="Events and Activities"
        subtitle="Community outreach, awareness workshops, training sessions, and organizational gatherings."
        breadcrumb={[{ label: "Events & Activities" }]}
        imageUrl="/images/community-outreach.jpg"
      />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {events.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <Calendar className="mx-auto h-10 w-10 text-gold-600" />
            <h2 className="mt-3 font-display text-2xl font-bold text-navy-900">No Events Listed Yet</h2>
            <p className="mt-2 text-sm text-ink-500">
              Add upcoming or completed events from{" "}
              <Link href="/admin" className="font-semibold text-navy-800 underline">
                Admin Dashboard → News & Events
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <article key={ev.id} className="surface-card rounded-2xl overflow-hidden flex flex-col">
                <img
                  src={ev.cover_image_url || "/images/community-outreach.jpg"}
                  alt={ev.title}
                  className="h-48 w-full object-cover"
                />
                <div className="p-6 flex-1">
                  <div className="flex flex-wrap gap-4 text-xs font-semibold text-gold-700">
                    <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{ev.event_date}</span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{ev.location}</span>
                    )}
                  </div>
                  <h2 className="mt-2 font-display text-xl font-bold text-navy-900">{ev.title}</h2>
                  <p className="mt-2 text-sm text-ink-500 leading-relaxed">{ev.summary || ev.content}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
