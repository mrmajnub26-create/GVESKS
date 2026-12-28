"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  FileCheck2,
  GraduationCap,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { PublicShell } from "@/components/site/PublicShell";

export default function HomePage() {
  const { state } = useAppStore();
  const { settings } = state;

  const publishedCourses = state.courses.filter((c) => c.is_published).slice(0, 6);
  const latestNotices = state.notices
    .filter((n) => n.is_published)
    .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned) || b.publish_date.localeCompare(a.publish_date))
    .slice(0, 5);
  const latestEvents = state.events
    .filter((e) => e.is_published)
    .sort((a, b) => b.event_date.localeCompare(a.event_date))
    .slice(0, 3);
  const galleryPreview = state.galleryItems
    .filter((g) => g.is_published && g.media_type === "photo")
    .slice(0, 4);
  const publishedTestimonials = state.testimonials.filter((t) => t.is_published).slice(0, 3);

  const whatsappUrl = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
    `Hello ${settings.org_name}, I would like information regarding admissions and programs.`
  )}`;

  return (
    <PublicShell>
      {/* HERO BANNER */}
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <img
          src={settings.hero_banner_url || "/images/hero-banner.jpg"}
          alt={settings.org_name}
          className="absolute inset-0 h-full w-full object-cover object-right opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#071930]/96 via-[#0B2545]/86 to-[#0B2545]/25" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-24 lg:py-28">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="gold-rule" />
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">
                {settings.city_state}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.3rem] font-bold leading-[1.12] tracking-tight text-white">
              {settings.hero_title}
            </h1>
            <p className="mt-5 text-base sm:text-lg leading-relaxed text-white/85">
              {settings.hero_subtitle}
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                href="/admission"
                className="btn-gold inline-flex items-center gap-2 rounded-lg px-6 py-3.5 text-sm sm:text-base"
              >
                Online Admission <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 rounded-lg border border-white/45 bg-white/10 px-6 py-3.5 text-sm sm:text-base font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                Explore Courses
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/15 pt-5 text-xs sm:text-sm text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-gold-300" />
                Dynamic Course Catalog
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-gold-300" />
                Verified Records Portal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-gold-300" />
                +91 {settings.phone}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* CORE PILLARS / SERVICES */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-navy-900">
              Our Core Services & Focus
            </h2>
            <div className="gold-rule mx-auto mt-3" />
            <p className="mt-4 text-sm sm:text-base text-ink-500">
              Transparent digital services for learners, families, and the Bundu community.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              {
                icon: BookOpen,
                title: "Education & Training",
                desc: "Explore structured courses and training programs published directly by the organization, complete with syllabus, duration, and eligibility.",
                href: "/courses",
                cta: "View Programs",
              },
              {
                icon: Users,
                title: "Online Admissions & Student Portal",
                desc: "Submit admission applications online, track status by application number, and access personal attendance, fees, and results securely.",
                href: "/admission",
                cta: "Apply Online",
              },
              {
                icon: FileCheck2,
                title: "Results & Certificate Verification",
                desc: "Look up published examination results and verify approved certificates issued directly from authorized organization records.",
                href: "/verify-certificate",
                cta: "Verify Record",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="surface-card rounded-2xl border-t-4 border-t-gold-500 p-7 flex flex-col"
                >
                  <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900/5 text-navy-900">
                    <Icon className="h-6 w-6 text-gold-600" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-navy-900">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-ink-500">
                    {item.desc}
                  </p>
                  <Link
                    href={item.href}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-gold-700"
                  >
                    {item.cta} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* WELCOME & ABOUT SPLIT */}
      <section className="bg-surface-subtle py-16 lg:py-20 border-y border-border-subtle">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="relative overflow-hidden rounded-2xl shadow-lg">
            <img
              src="/images/about-community.jpg"
              alt="Community learning session"
              className="h-80 sm:h-96 w-full object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-700">
              About The Organization
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-navy-900">
              {settings.welcome_heading}
            </h2>
            <div className="gold-rule mt-4" />
            <p className="mt-5 text-base leading-relaxed text-ink-700">
              {settings.welcome_body}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/about" className="btn-navy rounded-lg px-5 py-2.5 text-sm">
                Read About Us
              </Link>
              <Link
                href="/mission-vision"
                className="rounded-lg border border-navy-900/20 bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-surface-muted"
              >
                Mission & Vision
              </Link>
              <Link
                href="/director-message"
                className="rounded-lg border border-navy-900/20 bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-surface-muted"
              >
                Leadership Message
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* LATEST NOTICES + QUICK CONTACT SPLIT */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 surface-card rounded-2xl p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 border-b border-border-subtle pb-4">
              <div className="flex items-center gap-2.5">
                <Bell className="h-5 w-5 text-gold-600" />
                <h2 className="font-display text-2xl font-bold text-navy-900">
                  Latest Notices & Announcements
                </h2>
              </div>
              <Link
                href="/notices"
                className="text-sm font-semibold text-navy-800 hover:text-gold-700 whitespace-nowrap"
              >
                View All →
              </Link>
            </div>

            {latestNotices.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-ink-500">
                  No notices have been published yet.
                </p>
                <p className="mt-1 text-xs text-ink-500/80">
                  Super Admin can publish text or PDF notices anytime via{" "}
                  <Link href="/admin" className="font-semibold text-navy-800 underline">
                    Admin Dashboard → Notice Management
                  </Link>
                  .
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border-subtle mt-2">
                {latestNotices.map((notice) => (
                  <li key={notice.id} className="py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {notice.is_pinned && (
                          <span className="rounded bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-gold-700">
                            PINNED
                          </span>
                        )}
                        <Link
                          href="/notices"
                          className="font-semibold text-navy-900 hover:text-gold-700 truncate"
                        >
                          {notice.title}
                        </Link>
                      </div>
                      {notice.description ? (
                        <p className="mt-1 text-xs text-ink-500 line-clamp-1">{notice.description}</p>
                      ) : null}
                    </div>
                    <span className="text-xs font-medium text-ink-500 shrink-0 sm:ml-4">
                      {notice.publish_date}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-[#D7B139] to-[#B8911D] p-7 text-navy-950 shadow-lg flex flex-col justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-navy-950/75">
                Quick Assistance
              </p>
              <h3 className="mt-2 font-display text-2xl font-bold leading-snug">
                Have Questions About Admissions?
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-navy-950/85">
                Speak with {settings.short_name} directly for course inquiries, admission guidance, or certificate verification support.
              </p>
              <div className="mt-6 space-y-2.5 text-sm font-semibold">
                <a href={`tel:${settings.phone}`} className="flex items-center gap-2 hover:underline">
                  <Phone className="h-4 w-4" />
                  +91 {settings.phone}
                </a>
                <p className="flex items-start gap-2 font-medium">
                  <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{settings.city_state}</span>
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-col gap-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-navy inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center rounded-lg bg-white/85 px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-white"
              >
                Send an Inquiry
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* COURSES & TRAINING PROGRAMS */}
      <section className="bg-surface-subtle py-16 lg:py-20 border-y border-border-subtle">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-700">
                Available Programs
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-navy-900">
                Courses & Training Programs
              </h2>
              <div className="gold-rule mt-3" />
            </div>
            <Link
              href="/courses"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-gold-700"
            >
              Browse All Courses <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {publishedCourses.length === 0 ? (
            <div className="mt-10 surface-card rounded-2xl p-8 sm:p-10 text-center">
              <GraduationCap className="mx-auto h-10 w-10 text-gold-600" />
              <h3 className="mt-3 font-display text-xl font-bold text-navy-900">
                Courses Ready to Publish
              </h3>
              <p className="mx-auto mt-2 max-w-xl text-sm text-ink-500">
                To prevent inventing unverified programs, no course names are pre-filled. Add your official courses, duration, syllabus, fees, and images directly from{" "}
                <Link href="/admin" className="font-semibold text-navy-800 underline">
                  Admin Dashboard → Course Management
                </Link>
                .
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link href="/admission" className="btn-navy rounded-lg px-5 py-2.5 text-sm">
                  General Admission Inquiry
                </Link>
                <Link
                  href="/admin"
                  className="rounded-lg border border-border-subtle bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-surface-muted"
                >
                  Open Course Manager
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {publishedCourses.map((course) => (
                <article key={course.id} className="surface-card rounded-2xl overflow-hidden flex flex-col">
                  <img
                    src={course.image_url || "/images/training-lab.jpg"}
                    alt={course.title}
                    className="h-48 w-full object-cover"
                  />
                  <div className="p-6 flex flex-1 flex-col">
                    <h3 className="font-display text-xl font-bold text-navy-900">
                      {course.title}
                    </h3>
                    {course.duration ? (
                      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-gold-700">
                        Duration: {course.duration}
                      </p>
                    ) : null}
                    <p className="mt-2.5 flex-1 text-sm text-ink-500 line-clamp-3">
                      {course.short_description || course.description}
                    </p>
                    <div className="mt-5 flex items-center justify-between border-t border-border-subtle pt-4">
                      <span className="text-sm font-bold text-navy-900">
                        {course.fees_amount !== null ? `₹${course.fees_amount}` : course.fees_note || "Contact for fees"}
                      </span>
                      <Link
                        href={`/courses/${course.slug}`}
                        className="text-sm font-semibold text-navy-800 hover:text-gold-700"
                      >
                        Details →
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* PHOTO GALLERY PREVIEW */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-700">
                Visual Showcase
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-navy-900">
                Photo Gallery Preview
              </h2>
              <div className="gold-rule mt-3" />
            </div>
            <div className="flex gap-4 text-sm font-semibold">
              <Link href="/gallery/photos" className="text-navy-800 hover:text-gold-700">
                All Photos →
              </Link>
              <Link href="/gallery/videos" className="text-navy-800 hover:text-gold-700">
                Video Gallery →
              </Link>
            </div>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {galleryPreview.map((item) => (
              <Link
                key={item.id}
                href="/gallery/photos"
                className="group overflow-hidden rounded-2xl border border-border-subtle bg-surface-subtle shadow-xs"
              >
                <div className="overflow-hidden">
                  <img
                    src={item.media_url}
                    alt={item.caption || "Gallery image"}
                    className="h-52 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <p className="p-3.5 text-xs text-ink-700 line-clamp-2">
                  {item.caption || "Community activity"}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* EVENTS & TESTIMONIALS (Shown cleanly when present or lightweight prompt) */}
      {(latestEvents.length > 0 || publishedTestimonials.length > 0) && (
        <section className="bg-surface-subtle py-16 lg:py-20 border-t border-border-subtle">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-16">
            {latestEvents.length > 0 && (
              <div>
                <div className="flex items-end justify-between mb-8">
                  <h2 className="font-display text-3xl font-bold text-navy-900">
                    Latest Events & Activities
                  </h2>
                  <Link href="/events" className="text-sm font-semibold text-navy-800 hover:text-gold-700">
                    All Events →
                  </Link>
                </div>
                <div className="grid gap-6 md:grid-cols-3">
                  {latestEvents.map((ev) => (
                    <article key={ev.id} className="surface-card rounded-2xl p-6">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-700">
                        <Calendar className="h-3.5 w-3.5" />
                        {ev.event_date}
                      </p>
                      <h3 className="mt-2 font-display text-xl font-bold text-navy-900">{ev.title}</h3>
                      <p className="mt-2 text-sm text-ink-500 line-clamp-3">{ev.summary}</p>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {publishedTestimonials.length > 0 && (
              <div>
                <div className="flex items-end justify-between mb-8">
                  <h2 className="font-display text-3xl font-bold text-navy-900">
                    Student Success Stories
                  </h2>
                  <Link href="/testimonials" className="text-sm font-semibold text-navy-800 hover:text-gold-700">
                    All Stories →
                  </Link>
                </div>
                <div className="grid gap-6 md:grid-cols-3">
                  {publishedTestimonials.map((t) => (
                    <blockquote key={t.id} className="surface-card rounded-2xl p-6">
                      <p className="text-sm italic leading-relaxed text-ink-700">“{t.quote}”</p>
                      <footer className="mt-4 border-t border-border-subtle pt-3">
                        <p className="font-semibold text-navy-900">{t.student_name}</p>
                        {t.course_label ? (
                          <p className="text-xs text-gold-700">{t.course_label}</p>
                        ) : null}
                      </footer>
                    </blockquote>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </PublicShell>
  );
}
