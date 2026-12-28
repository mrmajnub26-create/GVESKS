"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, CalendarCheck, Download, IndianRupee, LogOut, Save, ShieldCheck, User } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { downloadFeeReceiptPdf, downloadResultPdf } from "@/lib/export-utils";
import { isSupabaseConfigured, createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { StudentRecord } from "@/types/database";

export default function StudentPortalPage() {
  const { state, upsertStudent } = useAppStore();
  const router = useRouter();
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [checked, setChecked] = useState(false);
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    async function load() {
      if (isSupabaseConfigured()) {
        const supabase = createBrowserSupabaseClient();
        if (supabase) {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            router.replace("/student/login");
            return;
          }
          const { data } = await supabase.from("students").select("*").eq("user_id", user.id).maybeSingle();
          if (data) {
            setStudent(data as StudentRecord);
            setEditPhone(data.mobile || "");
            setEditEmail(data.email || "");
            setEditAddress(data.address || "");
          }
          setChecked(true);
          return;
        }
      }

      const sid = window.sessionStorage.getItem("gvesks_student_id");
      if (!sid) {
        router.replace("/student/login");
        return;
      }
      const found = state.students.find((s) => s.id === sid) || null;
      setStudent(found);
      if (found) {
        setEditPhone(found.mobile);
        setEditEmail(found.email);
        setEditAddress(found.address);
      }
      setChecked(true);
    }
    load();
  }, [router, state.students]);

  const handleLogout = async () => {
    if (isSupabaseConfigured()) {
      await createBrowserSupabaseClient()?.auth.signOut();
    }
    window.sessionStorage.removeItem("gvesks_student_id");
    router.push("/student/login");
  };

  if (!checked) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-ink-500">Loading your portal...</div>;
  }

  if (!student) {
    return (
      <div className="min-h-screen bg-surface-subtle flex items-center justify-center p-4">
        <div className="surface-card rounded-2xl p-8 max-w-md text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-navy-900">Student Profile Not Linked</h1>
          <p className="text-sm text-ink-500">
            Your login succeeded, but no active student record is linked to your account yet. Contact {state.settings.phone}.
          </p>
          <button type="button" onClick={handleLogout} className="btn-navy rounded-lg px-5 py-2.5 text-sm">Sign Out</button>
        </div>
      </div>
    );
  }

  // Strictly scoped to this student ONLY
  const myAttendance = state.attendance.filter((a) => a.student_id === student.id);
  const presentCount = myAttendance.filter((a) => a.status === "present").length;
  const myFees = state.fees.filter((f) => f.student_id === student.id);
  const myResults = state.results.filter(
    (r) => r.is_published && r.registration_no.toUpperCase() === student.registration_no.toUpperCase()
  );
  const myCertificates = state.certificates.filter(
    (c) =>
      c.verification_status === "approved" &&
      (c.student_id === student.id || c.student_name_snapshot.toLowerCase() === student.full_name.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-surface-subtle">
      <header className="navy-panel text-white">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-gold-300 font-semibold">Student Portal</p>
            <h1 className="font-display text-2xl font-bold">{student.full_name}</h1>
            <p className="text-xs text-white/75 font-mono">
              Reg. No.: {student.registration_no} • ID: {student.student_id_code}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/20">Website</Link>
            <button type="button" onClick={handleLogout} className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-100 hover:bg-red-500/30">
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="surface-card rounded-2xl p-5 border-t-4 border-t-gold-500">
            <p className="text-xs font-semibold uppercase text-ink-500 flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-gold-600" /> Status</p>
            <p className="mt-2 font-display text-2xl font-bold text-navy-900 capitalize">{student.status}</p>
          </div>
          <div className="surface-card rounded-2xl p-5 border-t-4 border-t-navy-800">
            <p className="text-xs font-semibold uppercase text-ink-500 flex items-center gap-1.5"><CalendarCheck className="h-3.5 w-3.5 text-gold-600" /> Attendance</p>
            <p className="mt-2 font-display text-2xl font-bold text-navy-900">
              {myAttendance.length > 0 ? `${Math.round((presentCount / myAttendance.length) * 100)}%` : "—"}
            </p>
          </div>
          <div className="surface-card rounded-2xl p-5 border-t-4 border-t-gold-500">
            <p className="text-xs font-semibold uppercase text-ink-500 flex items-center gap-1.5"><Award className="h-3.5 w-3.5 text-gold-600" /> Results</p>
            <p className="mt-2 font-display text-2xl font-bold text-navy-900">{myResults.length}</p>
          </div>
          <div className="surface-card rounded-2xl p-5 border-t-4 border-t-navy-800">
            <p className="text-xs font-semibold uppercase text-ink-500 flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-gold-600" /> Certificates</p>
            <p className="mt-2 font-display text-2xl font-bold text-navy-900">{myCertificates.length}</p>
          </div>
        </div>

        {/* Profile & Permitted Self-Updates */}
        <section className="surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-navy-900">My Profile & Permitted Contact Updates</h2>
          <p className="text-xs text-ink-500">Course: <strong>{student.course_title || "Not allocated"}</strong> • Admission Date: {student.admission_date}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Mobile Number</label>
              <input className="input-field" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Email Address</label>
              <input type="email" className="input-field" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase text-ink-500">Address</label>
              <input className="input-field" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              upsertStudent({ ...student, mobile: editPhone, email: editEmail, address: editAddress });
              setSaved(true);
              setTimeout(() => setSaved(false), 2000);
            }}
            className="btn-gold inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-sm"
          >
            <Save className="h-4 w-4" /> {saved ? "Updated!" : "Save Contact Details"}
          </button>
        </section>

        {/* Results & Fees */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="surface-card rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-xl font-bold text-navy-900 flex items-center gap-2"><Award className="h-5 w-5 text-gold-600" /> My Published Results</h2>
            {myResults.length === 0 ? <p className="text-sm text-ink-500">No published results yet.</p> : myResults.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl bg-surface-subtle p-3.5 text-sm">
                <div><p className="font-semibold text-navy-900">{r.exam_title}</p><p className="text-xs text-ink-500">{r.total_obtained}/{r.total_max} • {r.grade_or_status}</p></div>
                <button type="button" onClick={() => downloadResultPdf(r, state.settings)} className="btn-navy rounded-lg px-3 py-1.5 text-xs inline-flex items-center gap-1"><Download className="h-3.5 w-3.5" /> PDF</button>
              </div>
            ))}
          </section>

          <section className="surface-card rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-xl font-bold text-navy-900 flex items-center gap-2"><IndianRupee className="h-5 w-5 text-gold-600" /> My Fee Status</h2>
            {myFees.length === 0 ? <p className="text-sm text-ink-500">No fee records added yet.</p> : myFees.map((f) => (
              <div key={f.id} className="flex items-center justify-between rounded-xl bg-surface-subtle p-3.5 text-sm">
                <div><p className="font-semibold text-navy-900">{f.receipt_no}</p><p className="text-xs text-ink-500">Paid ₹{f.paid_amount} / ₹{f.total_amount} • {f.status.toUpperCase()}</p></div>
                <button type="button" onClick={() => downloadFeeReceiptPdf(f, state.settings)} className="btn-navy rounded-lg px-3 py-1.5 text-xs inline-flex items-center gap-1"><Download className="h-3.5 w-3.5" /> Receipt</button>
              </div>
            ))}
          </section>
        </div>

        {/* Certificates */}
        <section className="surface-card rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-xl font-bold text-navy-900 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-gold-600" /> My Verified Certificates</h2>
          {myCertificates.length === 0 ? <p className="text-sm text-ink-500">No approved certificates available yet.</p> : myCertificates.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm">
              <div><p className="font-mono font-bold text-navy-900">{c.certificate_no}</p><p className="text-xs text-ink-700">{c.course_name_snapshot} • Issued {c.issue_date}</p></div>
              <span className="rounded bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">VERIFIED</span>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
