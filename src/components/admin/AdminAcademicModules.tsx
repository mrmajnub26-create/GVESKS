"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Pin, Plus, Trash2 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { slugify } from "@/lib/validation";
import { GalleryUploader } from "@/components/admin/GalleryUploader";

export function AdminCoursesPanel() {
  const { state, upsertCourse, deleteCourse } = useAppStore();
  const [form, setForm] = useState({
    id: "",
    slug: "",
    display_order: 0,
    title: "",
    short_description: "",
    description: "",
    duration: "",
    eligibility: "",
    syllabusText: "",
    fees_amount: "",
    fees_note: "",
    image_url: "",
    is_published: true,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const isEditing = Boolean(form.id);
    upsertCourse({
      id: form.id || crypto.randomUUID(),
      // Preserve existing slug on edit to avoid breaking public /courses/[slug] URLs
      slug: isEditing && form.slug ? form.slug : slugify(form.title),
      title: form.title.trim(),
      short_description: form.short_description,
      description: form.description,
      duration: form.duration,
      eligibility: form.eligibility,
      syllabus: form.syllabusText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      fees_amount: form.fees_amount ? Number(form.fees_amount) : null,
      fees_note: form.fees_note,
      image_url: form.image_url,
      is_published: form.is_published,
      display_order: isEditing && form.display_order > 0 ? form.display_order : state.courses.length + 1,
    });
    setForm({ id: "", slug: "", display_order: 0, title: "", short_description: "", description: "", duration: "", eligibility: "", syllabusText: "", fees_amount: "", fees_note: "", image_url: "", is_published: true });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-navy-900">Course Management</h2>
        <p className="text-sm text-ink-500">Add, edit, delete, publish, or hide official courses, syllabus, eligibility, and fees.</p>
      </div>

      <form onSubmit={handleSubmit} className="surface-card rounded-2xl p-6 grid gap-4 md:grid-cols-2">
        <input required placeholder="Course Title *" className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input placeholder="Duration (e.g., 6 Months)" className="input-field" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
        <input placeholder="Eligibility Requirement" className="input-field" value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} />
        <input placeholder="Course Image URL (optional)" className="input-field" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
        <input type="number" placeholder="Course Fees (Rs., optional)" className="input-field" value={form.fees_amount} onChange={(e) => setForm({ ...form, fees_amount: e.target.value })} />
        <input placeholder="Fees Note (e.g., Installments available)" className="input-field" value={form.fees_note} onChange={(e) => setForm({ ...form, fees_note: e.target.value })} />
        <input placeholder="Short Summary" className="input-field md:col-span-2" value={form.short_description} onChange={(e) => setForm({ ...form, short_description: e.target.value })} />
        <textarea rows={2} placeholder="Detailed Description" className="input-field md:col-span-2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <textarea rows={3} placeholder="Syllabus Topics (one per line)" className="input-field md:col-span-2" value={form.syllabusText} onChange={(e) => setForm({ ...form, syllabusText: e.target.value })} />
        <label className="flex items-center gap-2 text-sm font-medium text-ink-700">
          <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
          Published (visible on website)
        </label>
        <div className="md:text-right flex justify-end gap-2">
          {form.id && (
            <button
              type="button"
              onClick={() => setForm({ id: "", slug: "", display_order: 0, title: "", short_description: "", description: "", duration: "", eligibility: "", syllabusText: "", fees_amount: "", fees_note: "", image_url: "", is_published: true })}
              className="rounded-lg border border-border-subtle px-4 py-2.5 text-sm font-semibold"
            >
              Cancel
            </button>
          )}
          <button type="submit" className="btn-gold inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm">
            <Plus className="h-4 w-4" /> {form.id ? "Update Course" : "Add Course"}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {state.courses.length === 0 ? (
          <p className="text-sm text-ink-500">No courses created yet.</p>
        ) : (
          state.courses.map((c) => (
            <div key={c.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-navy-900">{c.title}</p>
                <p className="text-xs text-ink-500">
                  {c.duration || "Duration unset"} • {c.fees_amount !== null ? `₹${c.fees_amount}` : c.fees_note || "Fees unset"} •{" "}
                  <span className={c.is_published ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"}>
                    {c.is_published ? "Published" : "Hidden"}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => upsertCourse({ ...c, is_published: !c.is_published })}
                  className="rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-semibold hover:bg-surface-subtle inline-flex items-center gap-1"
                >
                  {c.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {c.is_published ? "Hide" : "Publish"}
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ id: c.id, slug: c.slug, display_order: c.display_order, title: c.title, short_description: c.short_description, description: c.description, duration: c.duration, eligibility: c.eligibility, syllabusText: c.syllabus.join("\n"), fees_amount: c.fees_amount !== null ? String(c.fees_amount) : "", fees_note: c.fees_note, image_url: c.image_url, is_published: c.is_published })}
                  className="rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-semibold hover:bg-surface-subtle"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => confirm(`Delete course "${c.title}"?`) && deleteCourse(c.id)}
                  className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminNoticesPanel() {
  const { state, upsertNotice, deleteNotice } = useAppStore();
  const [form, setForm] = useState({ id: "", title: "", description: "", pdf_url: "", publish_date: new Date().toISOString().slice(0, 10), is_pinned: false, is_published: true });

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy-900">Notice Management</h2>
      <div className="surface-card rounded-2xl p-6 grid gap-4 md:grid-cols-2">
        <input placeholder="Notice Title *" className="input-field md:col-span-2" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input type="date" className="input-field" value={form.publish_date} onChange={(e) => setForm({ ...form, publish_date: e.target.value })} />
        <input placeholder="PDF Download URL (optional)" className="input-field" value={form.pdf_url} onChange={(e) => setForm({ ...form, pdf_url: e.target.value })} />
        <textarea rows={2} placeholder="Description / Details" className="input-field md:col-span-2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <label className="flex items-center gap-2 text-sm font-medium text-ink-700">
          <input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })} />
          Pin as important notice
        </label>
        <div className="md:text-right flex justify-end gap-2">
          {form.id && (
            <button
              type="button"
              onClick={() => setForm({ id: "", title: "", description: "", pdf_url: "", publish_date: new Date().toISOString().slice(0, 10), is_pinned: false, is_published: true })}
              className="rounded-lg border border-border-subtle px-4 py-2.5 text-sm font-semibold"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!form.title.trim()) return;
              upsertNotice({
                id: form.id || crypto.randomUUID(),
                title: form.title.trim(),
                description: form.description,
                pdf_url: form.pdf_url.trim(),
                publish_date: form.publish_date || new Date().toISOString().slice(0, 10),
                is_pinned: form.is_pinned,
                is_published: form.is_published,
              });
              setForm({ id: "", title: "", description: "", pdf_url: "", publish_date: new Date().toISOString().slice(0, 10), is_pinned: false, is_published: true });
            }}
            className="btn-gold rounded-lg px-5 py-2.5 text-sm"
          >
            {form.id ? "Update Notice" : "Publish Notice"}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {state.notices.map((n) => (
          <div key={n.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-navy-900 flex items-center gap-2">
                {n.is_pinned && <Pin className="h-3.5 w-3.5 text-gold-600" />}
                {n.title}
              </p>
              <p className="text-xs text-ink-500">{n.publish_date} • {n.is_published ? "Published" : "Hidden"}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setForm({ id: n.id, title: n.title, description: n.description, pdf_url: n.pdf_url, publish_date: n.publish_date, is_pinned: n.is_pinned, is_published: n.is_published })}
                className="rounded-lg border border-border-subtle px-3 py-1 text-xs font-semibold"
              >
                Edit
              </button>
              <button type="button" onClick={() => upsertNotice({ ...n, is_pinned: !n.is_pinned })} className="rounded-lg border border-border-subtle px-3 py-1 text-xs font-semibold">
                {n.is_pinned ? "Unpin" : "Pin"}
              </button>
              <button type="button" onClick={() => confirm(`Delete notice "${n.title}"?`) && deleteNotice(n.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminNewsEventsPanel() {
  const { state, upsertNews, deleteNews, upsertEvent, deleteEvent } = useAppStore();
  const [tab, setTab] = useState<"news" | "events">("news");
  const [newsForm, setNewsForm] = useState({ title: "", category: "Announcement", summary: "", content: "", cover_image_url: "" });
  const [evForm, setEvForm] = useState({ title: "", event_date: new Date().toISOString().slice(0, 10), location: "Bundu, Jharkhand", summary: "", cover_image_url: "" });

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <button type="button" onClick={() => setTab("news")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === "news" ? "bg-navy-900 text-white" : "bg-white border border-border-subtle"}`}>News & Updates</button>
        <button type="button" onClick={() => setTab("events")} className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === "events" ? "bg-navy-900 text-white" : "bg-white border border-border-subtle"}`}>Events & Activities</button>
      </div>

      {tab === "news" ? (
        <div className="space-y-5">
          <div className="surface-card rounded-2xl p-6 grid gap-3 md:grid-cols-2">
            <input placeholder="Headline *" className="input-field" value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} />
            <input placeholder="Category" className="input-field" value={newsForm.category} onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })} />
            <input placeholder="Cover Image URL (optional)" className="input-field md:col-span-2" value={newsForm.cover_image_url} onChange={(e) => setNewsForm({ ...newsForm, cover_image_url: e.target.value })} />
            <textarea rows={2} placeholder="Summary / Content" className="input-field md:col-span-2" value={newsForm.summary} onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })} />
            <button type="button" onClick={() => {
              if (!newsForm.title.trim()) return;
              upsertNews({ id: crypto.randomUUID(), slug: slugify(newsForm.title), ...newsForm, content: newsForm.summary, published_at: new Date().toISOString().slice(0, 10), is_published: true });
              setNewsForm({ title: "", category: "Announcement", summary: "", content: "", cover_image_url: "" });
            }} className="btn-gold w-fit rounded-lg px-5 py-2.5 text-sm">Publish News</button>
          </div>
          {state.news.map((p) => (
            <div key={p.id} className="surface-card rounded-xl p-4 flex justify-between items-center">
              <div><p className="font-semibold text-navy-900">{p.title}</p><p className="text-xs text-ink-500">{p.category} • {p.published_at}</p></div>
              <button type="button" onClick={() => deleteNews(p.id)} className="text-red-600 p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="surface-card rounded-2xl p-6 grid gap-3 md:grid-cols-2">
            <input placeholder="Event Title *" className="input-field" value={evForm.title} onChange={(e) => setEvForm({ ...evForm, title: e.target.value })} />
            <input type="date" className="input-field" value={evForm.event_date} onChange={(e) => setEvForm({ ...evForm, event_date: e.target.value })} />
            <input placeholder="Location" className="input-field" value={evForm.location} onChange={(e) => setEvForm({ ...evForm, location: e.target.value })} />
            <input placeholder="Cover Image URL (optional)" className="input-field" value={evForm.cover_image_url} onChange={(e) => setEvForm({ ...evForm, cover_image_url: e.target.value })} />
            <textarea rows={2} placeholder="Event Description" className="input-field md:col-span-2" value={evForm.summary} onChange={(e) => setEvForm({ ...evForm, summary: e.target.value })} />
            <button type="button" onClick={() => {
              if (!evForm.title.trim()) return;
              upsertEvent({ id: crypto.randomUUID(), slug: slugify(evForm.title), ...evForm, content: evForm.summary, is_published: true });
              setEvForm({ title: "", event_date: new Date().toISOString().slice(0, 10), location: "Bundu, Jharkhand", summary: "", cover_image_url: "" });
            }} className="btn-gold w-fit rounded-lg px-5 py-2.5 text-sm">Publish Event</button>
          </div>
          {state.events.map((ev) => (
            <div key={ev.id} className="surface-card rounded-xl p-4 flex justify-between items-center">
              <div><p className="font-semibold text-navy-900">{ev.title}</p><p className="text-xs text-ink-500">{ev.event_date} • {ev.location}</p></div>
              <button type="button" onClick={() => deleteEvent(ev.id)} className="text-red-600 p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminGalleryPanel() {
  const { state, upsertAlbum, deleteAlbum, upsertGalleryItem, deleteGalleryItem } = useAppStore();
  const [albumForm, setAlbumForm] = useState({ title: "", category: "activities" as "events" | "training" | "activities" });
  const [itemForm, setItemForm] = useState({ album_id: state.albums[0]?.id || "", media_type: "photo" as "photo" | "video_link", media_url: "", caption: "" });

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy-900">Gallery Management (Photos & Videos)</h2>
      <GalleryUploader />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h3 className="font-semibold text-navy-900">Create Album</h3>
          <input placeholder="Album Name" className="input-field" value={albumForm.title} onChange={(e) => setAlbumForm({ ...albumForm, title: e.target.value })} />
          <select className="input-field" value={albumForm.category} onChange={(e) => setAlbumForm({ ...albumForm, category: e.target.value as "events" | "training" | "activities" })}>
            <option value="training">Training Programs</option>
            <option value="events">Events</option>
            <option value="activities">Activities</option>
          </select>
          <button type="button" onClick={() => {
            if (!albumForm.title.trim()) return;
            upsertAlbum({ id: crypto.randomUUID(), ...albumForm, description: "", cover_url: "", is_published: true, display_order: state.albums.length + 1 });
            setAlbumForm({ title: "", category: "activities" });
          }} className="btn-navy rounded-lg px-4 py-2 text-sm">Add Album</button>
          <div className="space-y-2 pt-2">
            {state.albums.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-lg bg-surface-subtle px-3 py-2 text-sm">
                <span>{a.title} <span className="text-xs text-gold-700">({a.category})</span></span>
                <button type="button" onClick={() => deleteAlbum(a.id)} className="text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 space-y-3">
          <h3 className="font-semibold text-navy-900">Add Photo or Video Link</h3>
          <select className="input-field" value={itemForm.album_id} onChange={(e) => setItemForm({ ...itemForm, album_id: e.target.value })}>
            {state.albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
          </select>
          <select className="input-field" value={itemForm.media_type} onChange={(e) => setItemForm({ ...itemForm, media_type: e.target.value as "photo" | "video_link" })}>
            <option value="photo">Photo (URL)</option>
            <option value="video_link">Video (YouTube / MP4 Link)</option>
          </select>
          <input placeholder="Image URL or YouTube Link" className="input-field" value={itemForm.media_url} onChange={(e) => setItemForm({ ...itemForm, media_url: e.target.value })} />
          <input placeholder="Caption" className="input-field" value={itemForm.caption} onChange={(e) => setItemForm({ ...itemForm, caption: e.target.value })} />
          <button type="button" onClick={() => {
            if (!itemForm.media_url.trim()) return;
            upsertGalleryItem({ id: crypto.randomUUID(), ...itemForm, thumbnail_url: itemForm.media_url, display_order: state.galleryItems.length + 1, is_published: true });
            setItemForm({ ...itemForm, media_url: "", caption: "" });
          }} className="btn-gold rounded-lg px-4 py-2 text-sm">Add to Gallery</button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {state.galleryItems.map((item) => (
          <div key={item.id} className="surface-card rounded-xl overflow-hidden">
            {item.media_type === "photo" ? (
              <img src={item.media_url} alt={item.caption} className="h-32 w-full object-cover" />
            ) : (
              <div className="flex h-32 items-center justify-center bg-navy-900 text-gold-300 text-xs font-semibold">VIDEO</div>
            )}
            <div className="p-3 flex items-start justify-between gap-2">
              <p className="text-xs text-ink-700 line-clamp-2">{item.caption || "Untitled"}</p>
              <button type="button" onClick={() => deleteGalleryItem(item.id)} className="text-red-600 shrink-0"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
