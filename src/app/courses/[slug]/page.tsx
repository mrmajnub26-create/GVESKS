"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, GraduationCap, IndianRupee } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function CourseDetailsPage() {
  const params = useParams<{ slug: string }>();
  const { state } = useAppStore();
  const course = state.courses.find((c) => c.slug === params?.slug && c.is_published);

  if (!course) {
    return (
      <PublicShell>
        <PageHero title="Course Details" breadcrumb={[{ label: "Courses", href: "/courses" }, { label: "Not Found" }]} />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h2 className="font-display text-2xl font-bold text-navy-900">Course Not Found</h2>
          <p className="mt-2 text-sm text-ink-500">This course may have been unpublished or removed.</p>
          <Link href="/courses" className="btn-navy mt-6 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm">
            <ArrowLeft className="h-4 w-4" /> Back to Courses
          </Link>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <PageHero
        title={course.title}
        subtitle={course.short_description}
        imageUrl={course.image_url || "/images/training-lab.jpg"}
        breadcrumb={[{ label: "Courses", href: "/courses" }, { label: course.title }]}
      />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          <div className="surface-card rounded-2xl overflow-hidden">
            <img
              src={course.image_url || "/images/training-lab.jpg"}
              alt={course.title}
              className="h-72 w-full object-cover"
            />
            <div className="p-6 sm:p-8">
              <h2 className="font-display text-2xl font-bold text-navy-900">Program Overview</h2>
              <p className="mt-3 text-base leading-relaxed text-ink-700 whitespace-pre-line">
                {course.description || course.short_description}
              </p>
            </div>
          </div>

          {course.syllabus.length > 0 && (
            <div className="surface-card rounded-2xl p-6 sm:p-8">
              <h2 className="font-display text-2xl font-bold text-navy-900 mb-4">Course Syllabus</h2>
              <ul className="space-y-2.5">
                {course.syllabus.map((topic, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-ink-700">
                    <CheckCircle2 className="h-4 w-4 text-gold-600 shrink-0 mt-0.5" />
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <aside className="space-y-6">
          <div className="surface-card rounded-2xl p-6 border-t-4 border-t-gold-500">
            <h3 className="font-display text-xl font-bold text-navy-900 mb-5">Key Information</h3>
            <dl className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-gold-600 shrink-0" />
                <div>
                  <dt className="text-xs uppercase text-ink-500 font-semibold">Duration</dt>
                  <dd className="font-semibold text-navy-900">{course.duration || "Editable in Admin"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <GraduationCap className="h-5 w-5 text-gold-600 shrink-0" />
                <div>
                  <dt className="text-xs uppercase text-ink-500 font-semibold">Eligibility</dt>
                  <dd className="font-semibold text-navy-900">{course.eligibility || "Editable in Admin"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <IndianRupee className="h-5 w-5 text-gold-600 shrink-0" />
                <div>
                  <dt className="text-xs uppercase text-ink-500 font-semibold">Course Fees</dt>
                  <dd className="font-semibold text-navy-900">
                    {course.fees_amount !== null ? `₹${course.fees_amount}` : course.fees_note || "Contact office"}
                  </dd>
                </div>
              </div>
            </dl>
            <Link
              href={`/admission?course=${encodeURIComponent(course.id)}`}
              className="btn-gold mt-6 block w-full rounded-lg px-4 py-3 text-center text-sm"
            >
              Apply Online for This Course
            </Link>
            <Link
              href="/courses"
              className="mt-3 block w-full rounded-lg border border-border-subtle px-4 py-2.5 text-center text-sm font-semibold text-navy-900 hover:bg-surface-subtle"
            >
              ← Back to All Courses
            </Link>
          </div>
        </aside>
      </section>
    </PublicShell>
  );
}
