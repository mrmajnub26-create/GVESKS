"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Download, Lock, MapPin, Menu, Phone, X } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { ANDROID_APK_FILENAME, ANDROID_APP_DOWNLOAD_URL } from "@/lib/app-release";

const ABOUT_LINKS = [
  { href: "/about", label: "About Us" },
   { href: "/team", label: "Our Team" },
];

const GALLERY_LINKS = [
  { href: "/gallery/photos", label: "Photo Gallery" },
  { href: "/gallery/videos", label: "Video Gallery" },
  { href: "/events", label: "Events & Activities" },
  { href: "/testimonials", label: "Student Testimonials" },
];

export function SiteHeader() {
  const { state, recordPageView } = useAppStore();
  const { settings } = state;
  const pathname = usePathname();
  const [openAtPath, setOpenAtPath] = useState<string | null>(null);
  const mobileOpen = openAtPath !== null && openAtPath === pathname;
  const setMobileOpen = (updater: boolean | ((v: boolean) => boolean)) => {
    const next = typeof updater === "function" ? updater(mobileOpen) : updater;
    setOpenAtPath(next ? pathname : null);
  };

  useEffect(() => {
    if (pathname && !pathname.startsWith("/admin") && !pathname.startsWith("/student")) {
      recordPageView(pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname?.startsWith(href);

  return (
    <header className="sticky top-0 z-40 w-full no-print">
      {/* Slim Top Utility Bar */}
      <div className="bg-navy-950 text-white/90 text-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-gold-300" />
              <span>{settings.city_state}</span>
            </span>
            <a
              href={`tel:${settings.phone}`}
              className="inline-flex items-center gap-1.5 hover:text-gold-300 transition-colors"
            >
              <Phone className="h-3.5 w-3.5 text-gold-300" />
              <span>{settings.phone}</span>
            </a>
            {settings.email_placeholder ? (
              <a
                href={`mailto:${settings.email_placeholder}`}
                className="hidden sm:inline hover:text-gold-300 transition-colors"
              >
                {settings.email_placeholder}
              </a>
            ) : null}
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href={ANDROID_APP_DOWNLOAD_URL}
              download={ANDROID_APK_FILENAME}
              className="inline-flex items-center gap-1 rounded bg-gold-500 px-2 py-0.5 font-semibold text-navy-950 hover:bg-gold-300 transition-colors"
            >
              <Download className="h-3 w-3" />
              <span>Download App</span>
            </a>
            <Link
              href="/verify-certificate"
              className="hidden md:inline hover:text-gold-300 transition-colors"
            >
              Verify Certificate
            </Link>
            <Link
              href="/employee"
              className="hidden sm:inline hover:text-gold-300 transition-colors"
            >
              Employee
            </Link>
            <Link
              href="/student/login"
              className="inline-flex items-center gap-1 hover:text-gold-300 transition-colors"
            >
              <span>Student Portal</span>
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-gold-300 hover:bg-white/20 transition-colors"
            >
              <Lock className="h-3 w-3" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="border-b border-border-subtle bg-white/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <img
              src={settings.logo_url || "/images/emblem-logo.jpg"}
              alt={settings.org_name}
              className="h-[72px] w-[72px] shrink-0 rounded-full border border-gold-300/60 bg-white object-cover p-0.5"
            />
            <div className="min-w-0 leading-tight">
              <p className="font-display text-sm sm:text-[15px] font-bold text-navy-900 leading-snug lg:whitespace-nowrap">
                {settings.org_name}
              </p>
              <p className="text-[11px] font-medium tracking-wider uppercase text-gold-700 truncate">
                {settings.city_state}
              </p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 text-sm font-medium text-ink-700">
            <Link
              href="/"
              className={`rounded-md px-2.5 py-2 transition-colors hover:text-navy-900 ${
                isActive("/") ? "text-navy-900 font-semibold border-b-2 border-gold-500 rounded-b-none" : ""
              }`}
            >
              Home
            </Link>

            <div className="group relative">
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-2 transition-colors hover:text-navy-900"
              >
                About <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <div className="invisible absolute left-0 top-full w-60 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100">
                <div className="rounded-xl border border-border-subtle bg-white p-2 shadow-xl">
                  {ABOUT_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="block rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-surface-subtle hover:text-navy-900"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <Link
              href="/courses"
              className={`rounded-md px-2.5 py-2 transition-colors hover:text-navy-900 ${
                isActive("/courses") ? "text-navy-900 font-semibold border-b-2 border-gold-500 rounded-b-none" : ""
              }`}
            >
              Courses
            </Link>
            <Link
              href="/notices"
              className={`rounded-md px-2.5 py-2 transition-colors hover:text-navy-900 ${
                isActive("/notices") ? "text-navy-900 font-semibold border-b-2 border-gold-500 rounded-b-none" : ""
              }`}
            >
              Notices
            </Link>
                        <div className="group relative">
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-2 transition-colors hover:text-navy-900"
              >
                Gallery <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <div className="invisible absolute left-0 top-full w-56 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100">
                <div className="rounded-xl border border-border-subtle bg-white p-2 shadow-xl">
                  {GALLERY_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="block rounded-lg px-3 py-2 text-sm text-ink-700 hover:bg-surface-subtle hover:text-navy-900"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <Link
              href="/contact"
              className={`rounded-md px-2.5 py-2 transition-colors hover:text-navy-900 ${
                isActive("/contact") ? "text-navy-900 font-semibold border-b-2 border-gold-500 rounded-b-none" : ""
              }`}
            >
              Contact
            </Link>

            <Link
              href="/admission"
              className="btn-navy ml-2 rounded-lg px-4 py-2.5 text-sm whitespace-nowrap"
            >
              Online Admission
            </Link>
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex lg:hidden items-center justify-center rounded-lg border border-border-subtle p-2 text-navy-900 hover:bg-surface-subtle"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-border-subtle bg-white px-4 pb-6 pt-3 shadow-lg max-h-[80vh] overflow-y-auto">
            <div className="flex flex-col gap-1 text-sm font-medium text-ink-700">
              <Link href="/" className="rounded-lg px-3 py-2.5 hover:bg-surface-subtle">Home</Link>
              <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gold-700">Organization</p>
              {ABOUT_LINKS.map((l) => (
                <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 hover:bg-surface-subtle">{l.label}</Link>
              ))}
              <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gold-700">Academics & Updates</p>
              <Link href="/courses" className="rounded-lg px-3 py-2 hover:bg-surface-subtle">Courses & Training Programs</Link>
              <Link href="/notices" className="rounded-lg px-3 py-2 hover:bg-surface-subtle">Notice Board</Link>
              <Link href="/news" className="rounded-lg px-3 py-2 hover:bg-surface-subtle">Latest News & Updates</Link>
              
              <Link href="/verify-certificate" className="rounded-lg px-3 py-2 hover:bg-surface-subtle">Certificate Verification</Link>
              <p className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gold-700">Media & Support</p>
              {GALLERY_LINKS.map((l) => (
                <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 hover:bg-surface-subtle">{l.label}</Link>
              ))}
              <Link href="/employee" className="rounded-lg px-3 py-2 hover:bg-surface-subtle">Employee Dashboard</Link>
              <Link href="/faq" className="rounded-lg px-3 py-2 hover:bg-surface-subtle">FAQs</Link>
              <Link href="/contact" className="rounded-lg px-3 py-2 hover:bg-surface-subtle">Contact Us</Link>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link href="/admission" className="btn-gold rounded-lg px-4 py-2.5 text-center text-sm">Apply Now</Link>
                <Link href="/register" className="btn-navy rounded-lg px-4 py-2.5 text-center text-sm">Student Register</Link>
              </div>
              <a
                href={ANDROID_APP_DOWNLOAD_URL}
                download={ANDROID_APK_FILENAME}
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg border border-navy-900 bg-surface-subtle px-4 py-2.5 text-sm font-semibold text-navy-900 hover:bg-navy-900 hover:text-white transition-colors"
              >
                <Download className="h-4 w-4" />
                Download Official App (APK)
              </a>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
