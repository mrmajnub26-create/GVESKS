"use client";

import React, { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, FileText, Printer, Search, Upload } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { admissionSchema, validateUploadFile } from "@/lib/validation";
import { uploadPrivateDocument } from "@/lib/storage-utils";
import { PublicShell } from "@/components/site/PublicShell";
import { PageHero } from "@/components/site/PageHero";
import type { AdmissionApplication } from "@/types/database";

function AdmissionContent() {
  const searchParams = useSearchParams();
  const initialCourse = searchParams.get("course") || "";
  const { state, submitAdmission } = useAppStore();
  const publishedCourses = state.courses.filter((c) => c.is_published);

  const [tab, setTab] = useState<"apply" | "track">("apply");
  const [form, setForm] = useState({
    full_name: "",
    father_name: "",
    mother_name: "",
    dob: "",
    gender: "Male" as "Male" | "Female" | "Other",
    mobile: "",
    email: "",
    address: "",
    district: "Ranchi",
    state: "Jharkhand",
    qualification: "",
    course_id: initialCourse || (publishedCourses[0]?.id ?? "general-inquiry"),
  });
  const [photoName, setPhotoName] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [docName, setDocName] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState<AdmissionApplication | null>(null);

  // Application Tracker
  const [trackAppNo, setTrackAppNo] = useState("");
  const [trackMobile, setTrackMobile] = useState("");
  const [trackResult, setTrackResult] = useState<AdmissionApplication | null>(null);
  const [trackSearched, setTrackSearched] = useState(false);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>, kind: "photo" | "document") => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxMb =
      kind === "photo"
        ? state.settings.upload_limits.max_photo_mb
        : state.settings.upload_limits.max_document_mb;
    const err = validateUploadFile(file, kind, maxMb);
    if (err) {
      setErrors([err]);
      return;
    }
    setErrors([]);
    if (kind === "photo") {
      setPhotoName(file.name);
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onload = () => setPhotoPreview(String(reader.result || ""));
      reader.readAsDataURL(file);
    } else {
      setDocName(file.name);
      setDocFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = admissionSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => i.message));
      return;
    }
    setErrors([]);
    setSubmitting(true);

    try {
      const selectedCourse = publishedCourses.find((c) => c.id === form.course_id);
      let finalPhotoPath = photoPreview || photoName;
      let finalDocPath = docName;

      const client = isSupabaseConfigured() ? createBrowserSupabaseClient() : null;
      if (client) {
        const uploadFolderKey = `${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 8)}`;
        finalPhotoPath = "";
        finalDocPath = "";

        if (photoFile) {
          const photoUpload = await uploadPrivateDocument(client, {
            folder: "admissions",
            subFolder: uploadFolderKey,
            file: photoFile,
            kind: "photo",
            maxMb: state.settings.upload_limits.max_photo_mb,
          });
          if (!photoUpload.ok) {
            setErrors([`Passport photo upload failed: ${photoUpload.error}`]);
            return;
          }
          finalPhotoPath = photoUpload.path;
        }

        if (docFile) {
          const docUpload = await uploadPrivateDocument(client, {
            folder: "admissions",
            subFolder: uploadFolderKey,
            file: docFile,
            kind: "document",
            maxMb: state.settings.upload_limits.max_document_mb,
          });
          if (!docUpload.ok) {
            setErrors([`Document upload failed: ${docUpload.error}`]);
            return;
          }
          finalDocPath = docUpload.path;
        }
      }

      const result = await submitAdmission({
        ...parsed.data,
        course_id: selectedCourse ? selectedCourse.id : null,
        course_title_snapshot: selectedCourse ? selectedCourse.title : "General Admission Inquiry",
        photo_path: finalPhotoPath,
        document_path: finalDocPath,
      });

      if (!result.ok || !result.data) {
        setErrors([result.error || "Could not submit your application. Please try again."]);
        return;
      }
      setSubmitted(result.data);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = trackMobile.replace(/\D/g, "");
    const client = isSupabaseConfigured() ? createBrowserSupabaseClient() : null;
    if (client) {
      const { data, error } = await client.rpc("track_admission_application", { app_no: trackAppNo, contact_mobile: trackMobile });
      if (error) return window.alert("Search failed. Check your internet connection and try again.");
      const row = data?.[0];
      setTrackResult(row ? ({ ...row, course_title_snapshot: row.course_title, created_at: row.submitted_at } as any) : null);
      setTrackSearched(true);
      return;
    }
    const match = state.admissions.find(
      (a) =>
        a.application_no.toUpperCase() === trackAppNo.trim().toUpperCase() &&
        a.mobile.replace(/\D/g, "") === cleanPhone
    );
    setTrackResult(match ?? null);
    setTrackSearched(true);
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex gap-2 border-b border-border-subtle pb-4">
        <button
          type="button"
          onClick={() => { setTab("apply"); setSubmitted(null); }}
          className={`rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
            tab === "apply" ? "bg-navy-900 text-white" : "bg-surface-subtle text-ink-700 hover:bg-surface-muted"
          }`}
        >
          New Admission Form
        </button>
        <button
          type="button"
          onClick={() => setTab("track")}
          className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
            tab === "track" ? "bg-navy-900 text-white" : "bg-surface-subtle text-ink-700 hover:bg-surface-muted"
          }`}
        >
          <Search className="h-4 w-4" /> Track Application Status
        </button>
      </div>

      {tab === "apply" ? (
        submitted ? (
          <div className="surface-card rounded-2xl p-8 text-center border-t-4 border-t-emerald-600">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="mt-3 font-display text-3xl font-bold text-navy-900">
              Application Submitted Successfully
            </h2>
            <p className="mt-2 text-sm text-ink-500">
              Save your unique Application Number below to track review status anytime.
            </p>
            <div className="mx-auto mt-6 max-w-md rounded-xl border border-gold-300 bg-gold-100/50 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-700">
                Application Number
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-navy-900">
                {submitted.application_no}
              </p>
              <p className="mt-3 text-sm text-ink-700">
                Applicant: <strong>{submitted.full_name}</strong>
              </p>
              <p className="text-sm text-ink-700">
                Program: <strong>{submitted.course_title_snapshot}</strong>
              </p>
              <p className="text-xs mt-2 text-amber-700 font-semibold uppercase">
                Status: {submitted.status}
              </p>
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-3 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-navy inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm"
              >
                <Printer className="h-4 w-4" /> Print Confirmation
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrackAppNo(submitted.application_no);
                  setTrackMobile(submitted.mobile);
                  setTab("track");
                }}
                className="btn-gold rounded-lg px-5 py-2.5 text-sm"
              >
                Track Status
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-navy-900">
                Online Admission Application
              </h2>
              <p className="mt-1 text-sm text-ink-500">
                All required fields are marked with *. Your information is kept private and reviewed only by authorized administrators.
              </p>
            </div>

            {errors.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <ul className="list-disc pl-5 space-y-1">
                  {errors.map((err, i) => <li key={i}>{err}</li>)}
                </ul>
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="adm-full-name" className="mb-1.5 block text-sm font-semibold text-navy-900">Student Full Name *</label>
                <input id="adm-full-name" required className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </div>
              <div>
                <label htmlFor="adm-father-name" className="mb-1.5 block text-sm font-semibold text-navy-900">Father&apos;s Name *</label>
                <input id="adm-father-name" required className="input-field" value={form.father_name} onChange={(e) => setForm({ ...form, father_name: e.target.value })} />
              </div>
              <div>
                <label htmlFor="adm-mother-name" className="mb-1.5 block text-sm font-semibold text-navy-900">Mother&apos;s Name *</label>
                <input id="adm-mother-name" required className="input-field" value={form.mother_name} onChange={(e) => setForm({ ...form, mother_name: e.target.value })} />
              </div>
              <div>
                <label htmlFor="adm-dob" className="mb-1.5 block text-sm font-semibold text-navy-900">Date of Birth *</label>
                <input id="adm-dob" required type="date" className="input-field" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
              </div>
              <div>
                <label htmlFor="adm-gender" className="mb-1.5 block text-sm font-semibold text-navy-900">Gender *</label>
                <select id="adm-gender" className="input-field" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as "Male" | "Female" | "Other" })}>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="adm-mobile" className="mb-1.5 block text-sm font-semibold text-navy-900">Mobile Number *</label>
                <input id="adm-mobile" required inputMode="numeric" maxLength={10} placeholder="10-digit number" className="input-field" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
              </div>
              <div>
                <label htmlFor="adm-email" className="mb-1.5 block text-sm font-semibold text-navy-900">Email Address</label>
                <input id="adm-email" type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label htmlFor="adm-qual" className="mb-1.5 block text-sm font-semibold text-navy-900">Educational Qualification *</label>
                <input id="adm-qual" required placeholder="e.g., 10th / 12th / Graduate" className="input-field" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="adm-address" className="mb-1.5 block text-sm font-semibold text-navy-900">Full Address *</label>
                <textarea id="adm-address" required rows={2} className="input-field" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div>
                <label htmlFor="adm-district" className="mb-1.5 block text-sm font-semibold text-navy-900">District *</label>
                <input id="adm-district" required className="input-field" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
              </div>
              <div>
                <label htmlFor="adm-state" className="mb-1.5 block text-sm font-semibold text-navy-900">State *</label>
                <input id="adm-state" required className="input-field" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="adm-course" className="mb-1.5 block text-sm font-semibold text-navy-900">Selected Course / Program *</label>
                <select id="adm-course" className="input-field" value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>
                  {publishedCourses.length === 0 ? (
                    <option value="general-inquiry">General Admission Inquiry (Courses will be published in Admin)</option>
                  ) : (
                    publishedCourses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-navy-900">
                  Passport Size Photo (JPG/PNG/WebP, max {state.settings.upload_limits.max_photo_mb} MB)
                </label>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-surface-subtle p-4 hover:border-navy-700">
                  <Upload className="h-5 w-5 text-gold-600 shrink-0" />
                  <span className="text-xs text-ink-700 truncate">{photoName || "Choose passport photo..."}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => handleFile(e, "photo")} />
                </label>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-navy-900">
                  Required Document (PDF/JPG/PNG, max {state.settings.upload_limits.max_document_mb} MB)
                </label>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-surface-subtle p-4 hover:border-navy-700">
                  <FileText className="h-5 w-5 text-gold-600 shrink-0" />
                  <span className="text-xs text-ink-700 truncate">{docName || "Choose qualification/ID document..."}</span>
                  <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => handleFile(e, "document")} />
                </label>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="btn-gold w-full sm:w-auto rounded-lg px-8 py-3.5 text-sm disabled:opacity-60"
              >
                {submitting ? "Uploading & Submitting..." : "Submit Application"}
              </button>
            </div>
          </form>
        )
      ) : (
        <div className="surface-card rounded-2xl p-6 sm:p-8 max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-navy-900">Track Admission Status</h2>
          <p className="mt-1 text-sm text-ink-500">
            Enter your Application Number and registered mobile number to check review status.
          </p>
          <form onSubmit={handleTrack} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-navy-900">Application Number</label>
              <input required placeholder="e.g., GV-2026-0001" className="input-field" value={trackAppNo} onChange={(e) => setTrackAppNo(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-navy-900">Registered Mobile Number</label>
              <input required placeholder="10-digit mobile number" className="input-field" value={trackMobile} onChange={(e) => setTrackMobile(e.target.value)} />
            </div>
            <button type="submit" className="btn-navy rounded-lg px-6 py-2.5 text-sm">
              Check Status
            </button>
          </form>

          {trackSearched && (
            <div className="mt-6 rounded-xl border border-border-subtle bg-surface-subtle p-5">
              {trackResult ? (
                <div className="space-y-1.5 text-sm">
                  <p className="font-mono font-bold text-navy-900">{trackResult.application_no}</p>
                  <p>Applicant: <strong>{trackResult.full_name}</strong></p>
                  <p>Program: <strong>{trackResult.course_title_snapshot}</strong></p>
                  <p>
                    Status:{" "}
                    <span className={`inline-block rounded px-2 py-0.5 text-xs font-bold uppercase ${
                      trackResult.status === "approved"
                        ? "bg-emerald-100 text-emerald-700"
                        : trackResult.status === "rejected"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}>
                      {trackResult.status}
                    </span>
                  </p>
                  {trackResult.remarks && <p className="text-ink-700">Remarks: {trackResult.remarks}</p>}
                </div>
              ) : (
                <p className="text-sm text-ink-700">
                  No matching application found. Verify both the Application Number and registered mobile number.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default function AdmissionPage() {
  return (
    <PublicShell>
      <PageHero
        title="Online Admission"
        subtitle="Apply online, upload documents securely, receive a unique application number, and track your status."
        breadcrumb={[{ label: "Online Admission" }]}
      />
      <Suspense fallback={<div className="py-16 text-center text-sm text-ink-500">Loading admission form...</div>}>
        <AdmissionContent />
      </Suspense>
    </PublicShell>
  );
}
