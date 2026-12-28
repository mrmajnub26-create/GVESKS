"use client";

import React, { useState } from "react";
import { Plus, Save, Trash2, Upload } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { validateUploadFile } from "@/lib/validation";

export function AdminSettingsPanel() {
  const { state, updateSettings } = useAppStore();
  const [form, setForm] = useState(state.settings);
  const [saved, setSaved] = useState(false);
  const [uploadErr, setUploadErr] = useState("");

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, field: "logo_url" | "hero_banner_url") => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateUploadFile(file, "photo", state.settings.upload_limits.max_photo_mb);
    if (err) {
      setUploadErr(err);
      return;
    }
    setUploadErr("");
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, [field]: String(reader.result || "") }));
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy-900">Website Settings & Branding</h2>
          <p className="text-sm text-ink-500">Edit your logo, banners, homepage copy, contact details, SEO, and social links without coding.</p>
        </div>
        <button type="submit" className="btn-gold inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm">
          <Save className="h-4 w-4" /> {saved ? "Saved!" : "Save All Changes"}
        </button>
      </div>

      {uploadErr && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">{uploadErr}</div>}

      <div className="surface-card rounded-2xl p-6 grid gap-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <h3 className="font-semibold text-navy-900 border-b border-border-subtle pb-2">Identity & Hero Banner</h3>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Organization Name</label>
          <input className="input-field" value={form.org_name} onChange={(e) => setForm({ ...form, org_name: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Short Name</label>
          <input className="input-field" value={form.short_name} onChange={(e) => setForm({ ...form, short_name: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Registration No. (optional — leave blank if unverified)</label>
          <input className="input-field" placeholder="e.g., enter verified reg. no." value={form.registration_no_display} onChange={(e) => setForm({ ...form, registration_no_display: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Domain</label>
          <input className="input-field" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Website Logo URL or Upload</label>
          <div className="flex gap-2">
            <input className="input-field" value={form.logo_url} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} />
            <label className="btn-navy inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-3 text-xs">
              <Upload className="h-3.5 w-3.5" />
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => handleImageUpload(e, "logo_url")} />
            </label>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Hero Banner Image URL or Upload</label>
          <div className="flex gap-2">
            <input className="input-field" value={form.hero_banner_url} onChange={(e) => setForm({ ...form, hero_banner_url: e.target.value })} />
            <label className="btn-navy inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-3 text-xs">
              <Upload className="h-3.5 w-3.5" />
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => handleImageUpload(e, "hero_banner_url")} />
            </label>
          </div>
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Hero Headline</label>
          <input className="input-field" value={form.hero_title} onChange={(e) => setForm({ ...form, hero_title: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Hero Subtitle</label>
          <textarea rows={2} className="input-field" value={form.hero_subtitle} onChange={(e) => setForm({ ...form, hero_subtitle: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Welcome Section Heading</label>
          <input className="input-field" value={form.welcome_heading} onChange={(e) => setForm({ ...form, welcome_heading: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Welcome Section Body</label>
          <textarea rows={3} className="input-field" value={form.welcome_body} onChange={(e) => setForm({ ...form, welcome_body: e.target.value })} />
        </div>
      </div>

      <div className="surface-card rounded-2xl p-6 grid gap-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <h3 className="font-semibold text-navy-900 border-b border-border-subtle pb-2">Contact, Address & Social Links</h3>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Contact Phone</label>
          <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">WhatsApp Number (with country code)</label>
          <input className="input-field" value={form.whatsapp_number} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Official Email</label>
          <input className="input-field" placeholder="e.g., contact@gvesks.in" value={form.email_placeholder} onChange={(e) => setForm({ ...form, email_placeholder: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">City & State</label>
          <input className="input-field" value={form.city_state} onChange={(e) => setForm({ ...form, city_state: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Full Office Address</label>
          <input className="input-field" value={form.address_placeholder} onChange={(e) => setForm({ ...form, address_placeholder: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Google Maps Embed URL</label>
          <input className="input-field" placeholder="https://www.google.com/maps/embed?..." value={form.maps_embed_url} onChange={(e) => setForm({ ...form, maps_embed_url: e.target.value })} />
        </div>
        {(["facebook", "instagram", "youtube", "twitter"] as const).map((net) => (
          <div key={net}>
            <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">{net} URL</label>
            <input
              className="input-field"
              placeholder={`https://${net}.com/...`}
              value={form.social_links[net]}
              onChange={(e) => setForm({ ...form, social_links: { ...form.social_links, [net]: e.target.value } })}
            />
          </div>
        ))}
      </div>

      <div className="surface-card rounded-2xl p-6 grid gap-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <h3 className="font-semibold text-navy-900 border-b border-border-subtle pb-2">SEO & Google Search Console</h3>
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Default SEO Title</label>
          <input className="input-field" value={form.seo_title} onChange={(e) => setForm({ ...form, seo_title: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Default Meta Description</label>
          <textarea rows={2} className="input-field" value={form.seo_description} onChange={(e) => setForm({ ...form, seo_description: e.target.value })} />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Google Search Console Verification Code</label>
          <input className="input-field font-mono" placeholder="Paste verification token here" value={form.gsc_verification_code} onChange={(e) => setForm({ ...form, gsc_verification_code: e.target.value })} />
        </div>
      </div>
    </form>
  );
}

export function AdminPagesEditor() {
  const { state, updatePage } = useAppStore();
  const [selectedSlug, setSelectedSlug] = useState(state.pages[0]?.slug || "about");
  const current = state.pages.find((p) => p.slug === selectedSlug) || state.pages[0];
  const [title, setTitle] = useState(current?.title || "");
  const [subtitle, setSubtitle] = useState(current?.subtitle || "");
  const [sections, setSections] = useState(current?.sections || []);
  const [saved, setSaved] = useState(false);

  const selectPage = (slug: string) => {
    setSelectedSlug(slug);
    const p = state.pages.find((x) => x.slug === slug);
    if (p) {
      setTitle(p.title);
      setSubtitle(p.subtitle);
      setSections(p.sections);
    }
  };

  const handleSave = () => {
    updatePage(selectedSlug, { title, subtitle, sections });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-navy-900">Public Page Content Editor</h2>
        <p className="text-sm text-ink-500">Edit About, History, Mission/Vision, Objectives, Director Message, Privacy Policy, and Terms.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {state.pages.map((p) => (
          <button
            key={p.slug}
            type="button"
            onClick={() => selectPage(p.slug)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
              selectedSlug === p.slug ? "bg-navy-900 text-white" : "bg-white border border-border-subtle text-ink-700"
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      <div className="surface-card rounded-2xl p-6 space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Page Title</label>
            <input className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Subtitle</label>
            <input className="input-field" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
          </div>
        </div>

        <div className="space-y-4">
          {sections.map((sec, idx) => (
            <div key={idx} className="rounded-xl border border-border-subtle bg-surface-subtle p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <input
                  className="input-field font-semibold"
                  value={sec.heading}
                  onChange={(e) => setSections(sections.map((s, i) => (i === idx ? { ...s, heading: e.target.value } : s)))}
                />
                <button
                  type="button"
                  onClick={() => setSections(sections.filter((_, i) => i !== idx))}
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={3}
                className="input-field"
                value={sec.body}
                onChange={(e) => setSections(sections.map((s, i) => (i === idx ? { ...s, body: e.target.value } : s)))}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setSections([...sections, { heading: "New Section", body: "" }])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-4 py-2 text-sm font-semibold text-navy-900"
          >
            <Plus className="h-4 w-4" /> Add Section
          </button>
          <button type="button" onClick={handleSave} className="btn-gold inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm">
            <Save className="h-4 w-4" /> {saved ? "Saved!" : "Save Page"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminTeamTestimonialsFaqPanel() {
  const { state, upsertTeamMember, deleteTeamMember, upsertTestimonial, deleteTestimonial, upsertFaq, deleteFaq } = useAppStore();
  const [sub, setSub] = useState<"team" | "testimonials" | "faqs">("team");
  const [teamForm, setTeamForm] = useState({ name: "", designation: "", bio: "", photo_url: "" });
  const [testForm, setTestForm] = useState({ student_name: "", course_label: "", quote: "" });
  const [faqForm, setFaqForm] = useState({ question: "", answer: "" });

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        {(["team", "testimonials", "faqs"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setSub(t)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize ${
              sub === t ? "bg-navy-900 text-white" : "bg-white border border-border-subtle text-ink-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {sub === "team" && (
        <div className="space-y-5">
          <div className="surface-card rounded-2xl p-6 grid gap-3 sm:grid-cols-2">
            <input placeholder="Member Name" className="input-field" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} />
            <input placeholder="Designation / Role" className="input-field" value={teamForm.designation} onChange={(e) => setTeamForm({ ...teamForm, designation: e.target.value })} />
            <input placeholder="Photo URL (optional)" className="input-field sm:col-span-2" value={teamForm.photo_url} onChange={(e) => setTeamForm({ ...teamForm, photo_url: e.target.value })} />
            <textarea rows={2} placeholder="Short Bio" className="input-field sm:col-span-2" value={teamForm.bio} onChange={(e) => setTeamForm({ ...teamForm, bio: e.target.value })} />
            <button
              type="button"
              onClick={() => {
                if (!teamForm.name.trim()) return;
                upsertTeamMember({ id: crypto.randomUUID(), ...teamForm, display_order: state.team.length + 1, is_published: true });
                setTeamForm({ name: "", designation: "", bio: "", photo_url: "" });
              }}
              className="btn-gold sm:w-fit rounded-lg px-5 py-2.5 text-sm"
            >
              Add Team Member
            </button>
          </div>
          <div className="space-y-2">
            {state.team.map((m) => (
              <div key={m.id} className="surface-card rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-navy-900">{m.name}</p>
                  <p className="text-xs text-gold-700">{m.designation}</p>
                </div>
                <button type="button" onClick={() => deleteTeamMember(m.id)} className="text-red-600 p-2 hover:bg-red-50 rounded-lg"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === "testimonials" && (
        <div className="space-y-5">
          <div className="surface-card rounded-2xl p-6 grid gap-3 sm:grid-cols-2">
            <input placeholder="Student Name" className="input-field" value={testForm.student_name} onChange={(e) => setTestForm({ ...testForm, student_name: e.target.value })} />
            <input placeholder="Course / Batch Label" className="input-field" value={testForm.course_label} onChange={(e) => setTestForm({ ...testForm, course_label: e.target.value })} />
            <textarea rows={2} placeholder="Verified Student Quote" className="input-field sm:col-span-2" value={testForm.quote} onChange={(e) => setTestForm({ ...testForm, quote: e.target.value })} />
            <button
              type="button"
              onClick={() => {
                if (!testForm.student_name.trim() || !testForm.quote.trim()) return;
                upsertTestimonial({ id: crypto.randomUUID(), ...testForm, photo_url: "", display_order: state.testimonials.length + 1, is_published: true });
                setTestForm({ student_name: "", course_label: "", quote: "" });
              }}
              className="btn-gold sm:w-fit rounded-lg px-5 py-2.5 text-sm"
            >
              Publish Testimonial
            </button>
          </div>
          <div className="space-y-2">
            {state.testimonials.map((t) => (
              <div key={t.id} className="surface-card rounded-xl p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm italic text-ink-700">“{t.quote}”</p>
                  <p className="mt-1 text-xs font-semibold text-navy-900">{t.student_name} — {t.course_label}</p>
                </div>
                <button type="button" onClick={() => deleteTestimonial(t.id)} className="text-red-600 p-2 hover:bg-red-50 rounded-lg"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === "faqs" && (
        <div className="space-y-5">
          <div className="surface-card rounded-2xl p-6 space-y-3">
            <input placeholder="FAQ Question" className="input-field" value={faqForm.question} onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} />
            <textarea rows={2} placeholder="Answer" className="input-field" value={faqForm.answer} onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} />
            <button
              type="button"
              onClick={() => {
                if (!faqForm.question.trim() || !faqForm.answer.trim()) return;
                upsertFaq({ id: crypto.randomUUID(), ...faqForm, display_order: state.faqs.length + 1, is_published: true });
                setFaqForm({ question: "", answer: "" });
              }}
              className="btn-gold rounded-lg px-5 py-2.5 text-sm"
            >
              Add FAQ
            </button>
          </div>
          <div className="space-y-2">
            {state.faqs.map((f) => (
              <div key={f.id} className="surface-card rounded-xl p-4 flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-navy-900 text-sm">{f.question}</p>
                  <p className="text-xs text-ink-500 mt-1">{f.answer}</p>
                </div>
                <button type="button" onClick={() => deleteFaq(f.id)} className="text-red-600 p-2 hover:bg-red-50 rounded-lg"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
