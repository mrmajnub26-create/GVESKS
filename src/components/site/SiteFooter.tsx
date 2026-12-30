"use client";

import React from "react";
import Link from "next/link";
import { Download, Mail, MapPin, Phone, MessageCircle, Globe } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { ANDROID_APK_FILENAME, ANDROID_APP_DOWNLOAD_URL, ANDROID_APP_VERSION } from "@/lib/app-release";

export function SiteFooter() {
  const { state } = useAppStore();
  const { settings } = state;
  const year = new Date().getFullYear();

  return (
    <footer className="navy-panel text-white/85 no-print mt-auto">
      <div className="h-1 w-full bg-gradient-to-r from-gold-700 via-gold-300 to-gold-600" />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Organization Brand */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={settings.logo_url || "/images/emblem-logo.jpg"}
                alt={settings.org_name}
                className="h-12 w-12 rounded-full border border-gold-300/70 bg-white object-cover p-0.5"
              />
              <div>
                <h3 className="font-display text-base font-bold text-white leading-snug">
                  {settings.short_name || settings.org_name}
                </h3>
                <p className="text-xs text-gold-300">{settings.city_state}</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-white/75">
              {settings.org_name} — dedicated to community welfare, accessible learning, and practical training in Bundu, Jharkhand.
            </p>
            {settings.registration_no_display ? (
              <p className="text-xs text-gold-300/90">
                Reg. No.: {settings.registration_no_display}
              </p>
            ) : null}
          </div>

          {/* Organization Links */}
          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-gold-300 mb-4">
              Organization
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/about" className="hover:text-gold-300 transition-colors">About Us</Link></li>
              <li><Link href="/team" className="hover:text-gold-300 transition-colors">Our Team</Link></li>
              <li><Link href="/testimonials" className="hover:text-gold-300 transition-colors">Student Testimonials</Link></li>
            </ul>
          </div>

          {/* Student & Public Services */}
          <div>
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-gold-300 mb-4">
              Admissions & Services
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link href="/courses" className="hover:text-gold-300 transition-colors">Courses & Training</Link></li>
              <li><Link href="/admission" className="hover:text-gold-300 transition-colors">Online Admission</Link></li>
              <li><Link href="/register" className="hover:text-gold-300 transition-colors">Student Registration</Link></li>
              <li><Link href="/notices" className="hover:text-gold-300 transition-colors">Notice Board</Link></li>
              <li><Link href="/news" className="hover:text-gold-300 transition-colors">Latest News</Link></li>
              <li><Link href="/events" className="hover:text-gold-300 transition-colors">Events & Activities</Link></li>
             
              <li><Link href="/verify-certificate" className="hover:text-gold-300 transition-colors">Certificate Verification</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div className="space-y-4">
            <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-gold-300">
              Contact Information
            </h4>
            <ul className="space-y-3 text-sm text-white/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-gold-300 shrink-0 mt-0.5" />
                <span>{settings.address_placeholder || settings.city_state}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-gold-300 shrink-0" />
                <a href={`tel:${settings.phone}`} className="hover:text-gold-300">
                  +91 {settings.phone}
                </a>
              </li>
              {settings.email_placeholder ? (
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-gold-300 shrink-0" />
                  <a href={`mailto:${settings.email_placeholder}`} className="hover:text-gold-300">
                    {settings.email_placeholder}
                  </a>
                </li>
              ) : null}
              <li className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 text-gold-300 shrink-0" />
                <span>{settings.domain}</span>
              </li>
            </ul>

            <div className="flex flex-wrap gap-2.5">
              <a
                href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
                  `Hello ${settings.org_name}, I would like information regarding admissions and programs.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-gold inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
              <a
                href={ANDROID_APP_DOWNLOAD_URL}
                download={ANDROID_APK_FILENAME}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <Download className="h-4 w-4 text-gold-300" />
                Download App (v{ANDROID_APP_VERSION})
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 text-xs text-white/65 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {settings.org_name}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/gallery/photos" className="hover:text-gold-300">Photos</Link>
            <Link href="/gallery/videos" className="hover:text-gold-300">Videos</Link>
            <Link href="/faq" className="hover:text-gold-300">FAQs</Link>
            <Link href="/privacy-policy" className="hover:text-gold-300">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-gold-300">Terms & Conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
