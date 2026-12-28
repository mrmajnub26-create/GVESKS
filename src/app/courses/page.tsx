"use client";

import React, { useState } from "react";
import Link from "next/link";
import { GraduationCap, Search } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function CoursesPage() {
  const { state } = useAppStore();
  const [query, setQuery] = useState("");

  const courses = state.courses
    .filter((c) => c.is_published)
    .filter((c) =>
      `${c.title} ${c.short_description} ${c.eligibility}`.toLowerCase().includes(query.toLowerCase())
    )
    .sort((a, b) => a.display_order - b.display_order);

  return (
    <PublicShell>
      <PageHero
        title="Courses & Training Programs"
        subtitle="Explore published courses, syllabus details, duration, eligibility requirements, and fees."
        breadcrumb={[{ label: "Courses" }]}
        imageUrl="/images/training-lab.jpg"
      />
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md w-full">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-ink-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses..."
              className="input-field pl-10"
            />
          </div>
          <Link href="/admission" className="btn-gold rounded-lg px-5 py-2.5 text-sm text-center">
            Apply for Admission
          </Link>
        </div>

        {courses.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center">
            <GraduationCap className="mx-auto h-10 w-10 text-gold-600" />
            <h2 className="mt-3 font-display text-2xl font-bold text-navy-900">
              No Courses Published Yet
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-ink-500">
              All course names, affiliations, durations, syllabi, and fees are managed directly by you with zero fabricated entries. Publish your first course in{" "}
              <Link href="/admin" className="font-semibold text-navy-800 underline">
                Admin Dashboard → Course Management
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <article key={course.id} className="surface-card rounded-2xl overflow-hidden flex flex-col">
                <img
                  src={course.image_url || "/images/training-lab.jpg"}
                  alt={course.title}
                  className="h-48 w-full object-cover"
                />
                <div className="p-6 flex flex-1 flex-col">
                  <h3 className="font-display text-xl font-bold text-navy-900">{course.title}</h3>
                  {course.duration && (
                    <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-gold-700">
                      Duration: {course.duration}
                    </p>
                  )}
                  <p className="mt-2.5 flex-1 text-sm text-ink-500 line-clamp-3">
                    {course.short_description || course.description}
                  </p>
                  <div className="mt-5 flex items-center justify-between border-t border-border-subtle pt-4">
                    <span className="text-sm font-bold text-navy-900">
                      {course.fees_amount !== null ? `₹${course.fees_amount}` : course.fees_note || "Contact for fees"}
                    </span>
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/courses/${course.slug}`}
                        className="text-sm font-semibold text-navy-800 hover:text-gold-700"
                      >
                        Details
                      </Link>
                      <Link
                        href={`/admission?course=${encodeURIComponent(course.id)}`}
                        className="rounded-md bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
                      >
                        Apply
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </PublicShell>
  );
}
