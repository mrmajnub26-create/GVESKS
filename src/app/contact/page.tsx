"use client";

import React, { useState } from "react";
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { contactSchema } from "@/lib/validation";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";

export default function ContactPage() {
  const { state, submitContactMessage } = useAppStore();
  const { settings } = state;

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    subject: "",
    message: "",
    website: "", // honeypot
  });
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.website && settings.enabled_modules.spam_honeypot) {
      setSent(true); // silent drop for bots
      return;
    }
    const parsed = contactSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check all fields.");
      return;
    }
    setError("");
    submitContactMessage({
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
    });
    setSent(true);
    setForm({ name: "", phone: "", email: "", subject: "", message: "", website: "" });
  };

  return (
    <PublicShell>
      <PageHero
        title="Contact Us"
        subtitle={`Reach ${settings.org_name} in ${settings.city_state}.`}
        breadcrumb={[{ label: "Contact Us" }]}
      />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-5">
          <div className="surface-card rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-2xl font-bold text-navy-900">Get in Touch</h2>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-gold-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-ink-500">Contact Number</p>
                <a href={`tel:${settings.phone}`} className="text-base font-bold text-navy-900 hover:underline">
                  +91 {settings.phone}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-gold-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-ink-500">Email Address</p>
                <p className="text-sm text-ink-700">
                  {settings.email_placeholder || "[Editable email placeholder — set in Admin Settings]"}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-gold-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-ink-500">Address</p>
                <p className="text-sm text-ink-700">{settings.address_placeholder || settings.city_state}</p>
              </div>
            </div>
            <a
              href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(
                `Hello ${settings.org_name}, I have a question.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-gold inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm"
            >
              <MessageCircle className="h-4 w-4" /> Message on WhatsApp
            </a>
          </div>

          <div className="surface-card rounded-2xl overflow-hidden">
            {settings.maps_embed_url ? (
              <iframe
                src={settings.maps_embed_url}
                title="Organization Location Map"
                className="h-60 w-full border-0"
                loading="lazy"
              />
            ) : (
              <div className="flex h-48 flex-col items-center justify-center bg-surface-subtle p-6 text-center">
                <MapPin className="h-8 w-8 text-gold-600" />
                <p className="mt-2 text-sm font-semibold text-navy-900">Google Maps Location Placeholder</p>
                <p className="mt-1 text-xs text-ink-500">
                  Paste your official Google Maps embed URL inside Admin Dashboard → Website Settings.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3">
          <form onSubmit={handleSubmit} className="surface-card rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-bold text-navy-900">Send a Message</h2>
            <p className="text-sm text-ink-500">Messages are delivered directly to the Super Admin Dashboard inbox.</p>

            {sent && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                Thank you! Your message has been received and saved for review.
              </div>
            )}
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Honeypot spam protection */}
            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-navy-900">Full Name *</label>
                <input required className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-navy-900">Phone Number *</label>
                <input required className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-navy-900">Email Address</label>
              <input type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-navy-900">Subject *</label>
              <input required className="input-field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-navy-900">Message *</label>
              <textarea required rows={4} className="input-field" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            </div>
            <button type="submit" className="btn-navy rounded-lg px-7 py-3 text-sm">
              Submit Inquiry
            </button>
          </form>
        </div>
      </section>
    </PublicShell>
  );
}
