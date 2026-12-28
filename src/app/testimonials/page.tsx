"use client";

import React from "react";
import Link from "next/link";
import { Quote } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function TestimonialsPage() {
  const { state } = useAppStore();
  const list = state.testimonials
    .filter((t) => t.is_published)
    .sort((a, b) => a.display_order - b.display_order);

  return (
    <PublicShell>
      <PageHero
        title="Student Testimonials"
        subtitle="Verified reflections and success stories shared by learners."
        breadcrumb={[{ label: "Testimonials" }]}
      />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {list.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <Quote className="mx-auto h-10 w-10 text-gold-600" />
            <h2 className="mt-3 font-display text-2xl font-bold text-navy-900">No Testimonials Added Yet</h2>
            <p className="mt-2 text-sm text-ink-500">
              No fake reviews are pre-filled. Publish authentic student stories from{" "}
              <Link href="/admin" className="font-semibold text-navy-800 underline">
                Admin Dashboard → Website CMS
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {list.map((t) => (
              <blockquote key={t.id} className="surface-card rounded-2xl p-6 flex flex-col justify-between">
                <p className="text-sm italic leading-relaxed text-ink-700">“{t.quote}”</p>
                <footer className="mt-5 flex items-center gap-3 border-t border-border-subtle pt-4">
                  <img
                    src={t.photo_url || "/images/emblem-logo.jpg"}
                    alt={t.student_name}
                    className="h-10 w-10 rounded-full object-cover border border-gold-300"
                  />
                  <div>
                    <p className="font-semibold text-sm text-navy-900">{t.student_name}</p>
                    {t.course_label && <p className="text-xs text-gold-700">{t.course_label}</p>}
                  </div>
                </footer>
              </blockquote>
            ))}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
