"use client";

import React, { useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { downloadFeeReceiptPdf, downloadResultPdf, downloadStudentsPdf, exportToCsv } from "@/lib/export-utils";

export function AdminAdmissionsPanel({ filterStatus }: { filterStatus?: "all" | "pending" | "approved" | "rejected" }) {
  const { state, reviewAdmission, deleteAdmission } = useAppStore();
  const [filter, setFilter] = useState(filterStatus || "all");
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});

  const list = state.admissions.filter((a) => (filter === "all" ? true : a.status === filter));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-navy-900">Admission Applications</h2>
        <div className="flex gap-1.5">
          {(["all", "pending", "approved", "rejected"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                filter === st ? "bg-navy-900 text-white" : "bg-white border border-border-subtle text-ink-700"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center text-sm text-ink-500">
          No applications in this status yet. Submissions from /admission appear here immediately.
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((app) => (
            <div key={app.id} className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-bold text-gold-700">{app.application_no}</p>
                  <h3 className="font-bold text-navy-900 text-lg">{app.full_name}</h3>
                  <p className="text-xs text-ink-500">
                    Father: {app.father_name} • Mobile: {app.mobile} • Program: <strong>{app.course_title_snapshot}</strong>
                  </p>
                  <p className="text-xs text-ink-500">{app.address}, {app.district}, {app.state} • Qualification: {app.qualification}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${
                  app.status === "approved" ? "bg-emerald-100 text-emerald-700" : app.status === "rejected" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"
                }`}>{app.status}</span>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center pt-2 border-t border-border-subtle">
                <input
                  placeholder="Admin remarks (optional)"
                  className="input-field text-sm py-1.5"
                  value={remarksMap[app.id] ?? app.remarks}
                  onChange={(e) => setRemarksMap({ ...remarksMap, [app.id]: e.target.value })}
                />
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button type="button" onClick={() => reviewAdmission(app.id, "approved", remarksMap[app.id] ?? app.remarks, true)} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                    Approve & Enroll
                  </button>
                  <button type="button" onClick={() => reviewAdmission(app.id, "pending", remarksMap[app.id] ?? app.remarks)} className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white">
                    Mark Pending
                  </button>
                  <button type="button" onClick={() => reviewAdmission(app.id, "rejected", remarksMap[app.id] ?? app.remarks)} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white">
                    Reject
                  </button>
                  <button type="button" onClick={() => confirm("Delete application?") && deleteAdmission(app.id)} className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminStudentsPanel() {
  const { state, upsertStudent, deleteStudent } = useAppStore();
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ full_name: "", father_name: "", mobile: "", email: "", course_title: "", qualification: "", district: "Ranchi" });

  const filtered = state.students.filter((s) =>
    `${s.full_name} ${s.registration_no} ${s.mobile} ${s.course_title}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-navy-900">Student Management</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => exportToCsv("GVESKS-Students.csv", state.students.map((s) => ({
              registration_no: s.registration_no,
              student_id: s.student_id_code,
              full_name: s.full_name,
              mobile: s.mobile,
              course: s.course_title,
              admission_date: s.admission_date,
              status: s.status,
            })))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs font-semibold hover:bg-surface-subtle"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => downloadStudentsPdf(state.students, state.settings)}
            className="btn-navy inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" /> Export PDF
          </button>
        </div>
      </div>

      <div className="surface-card rounded-2xl p-5 grid gap-3 sm:grid-cols-3">
        <input placeholder="Student Name *" className="input-field" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        <input placeholder="Father's Name" className="input-field" value={form.father_name} onChange={(e) => setForm({ ...form, father_name: e.target.value })} />
        <input placeholder="Mobile Number" className="input-field" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
        <input placeholder="Email (optional)" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input placeholder="Course Allocated" className="input-field" value={form.course_title} onChange={(e) => setForm({ ...form, course_title: e.target.value })} />
        <button type="button" onClick={() => {
          if (!form.full_name.trim()) return;
          const yr = new Date().getFullYear();
          upsertStudent({
            id: crypto.randomUUID(),
            registration_no: `GVREG-${yr}-${String(state.students.length + 1).padStart(4, "0")}`,
            student_id_code: `SID-${Math.floor(100000 + Math.random() * 900000)}`,
            application_id: null,
            full_name: form.full_name,
            father_name: form.father_name,
            mother_name: "",
            dob: "",
            gender: "",
            mobile: form.mobile,
            email: form.email,
            address: "",
            district: form.district,
            state: "Jharkhand",
            qualification: form.qualification,
            course_id: null,
            course_title: form.course_title,
            admission_date: new Date().toISOString().slice(0, 10),
            photo_path: "",
            status: "active",
          });
          setForm({ full_name: "", father_name: "", mobile: "", email: "", course_title: "", qualification: "", district: "Ranchi" });
        }} className="btn-gold rounded-lg px-4 py-2 text-sm inline-flex items-center justify-center gap-1.5"><Plus className="h-4 w-4" /> Add Student</button>
      </div>

      <input placeholder="Search students by name, reg. no., course, or mobile..." className="input-field max-w-md" value={search} onChange={(e) => setSearch(e.target.value)} />

      <div className="surface-card rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-subtle text-left text-xs uppercase text-ink-500 border-b border-border-subtle">
            <tr>
              <th className="p-3.5">Reg. No / ID</th>
              <th className="p-3.5">Name</th>
              <th className="p-3.5">Course</th>
              <th className="p-3.5">Mobile</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {filtered.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-ink-500">No students found.</td></tr>
            ) : filtered.map((s) => (
              <tr key={s.id}>
                <td className="p-3.5 font-mono text-xs"><div className="font-bold text-navy-900">{s.registration_no}</div><div className="text-ink-500">{s.student_id_code}</div></td>
                <td className="p-3.5 font-semibold text-navy-900">{s.full_name}</td>
                <td className="p-3.5 text-ink-700">{s.course_title || "—"}</td>
                <td className="p-3.5 text-ink-700">{s.mobile || "—"}</td>
                <td className="p-3.5"><span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 capitalize">{s.status}</span></td>
                <td className="p-3.5 text-right">
                  <button type="button" onClick={() => confirm(`Delete student ${s.full_name}?`) && deleteStudent(s.id)} className="text-red-600 p-1.5 hover:bg-red-50 rounded-lg"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminAttendancePanel() {
  const { state, saveAttendanceBatch } = useAppStore();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [statuses, setStatuses] = useState<Record<string, "present" | "absent" | "late" | "leave">>({});
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    const records = state.students.map((s) => ({
      id: `att-${s.id}-${date}`,
      student_id: s.id,
      student_name: s.full_name,
      registration_no: s.registration_no,
      course_id: s.course_id,
      attendance_date: date,
      status: statuses[s.id] || "present",
      remarks: "",
    }));
    saveAttendanceBatch(records);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-navy-900">Attendance Management</h2>
        <div className="flex items-center gap-2">
          <input type="date" className="input-field py-2" value={date} onChange={(e) => setDate(e.target.value)} />
          <button type="button" onClick={handleSave} className="btn-gold rounded-lg px-4 py-2 text-sm whitespace-nowrap">{saved ? "Saved!" : "Save Attendance"}</button>
        </div>
      </div>

      {state.students.length === 0 ? (
        <div className="surface-card rounded-2xl p-8 text-center text-sm text-ink-500">Add or enroll students first to mark daily attendance.</div>
      ) : (
        <div className="surface-card rounded-2xl divide-y divide-border-subtle">
          {state.students.map((s) => (
            <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-semibold text-navy-900">{s.full_name}</p><p className="text-xs font-mono text-ink-500">{s.registration_no}</p></div>
              <div className="flex gap-1.5">
                {(["present", "absent", "late", "leave"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatuses({ ...statuses, [s.id]: st })}
                    className={`rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                      (statuses[s.id] || "present") === st ? "bg-navy-900 text-white" : "bg-surface-subtle text-ink-700"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminFeesPanel() {
  const { state, upsertFee, deleteFee } = useAppStore();
  const [form, setForm] = useState({ student_id: "", total_amount: "", paid_amount: "", payment_mode: "Cash", notes: "" });

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy-900">Fee Management</h2>
      <div className="surface-card rounded-2xl p-5 grid gap-3 sm:grid-cols-3">
        <select className="input-field" value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })}>
          <option value="">Select Student...</option>
          {state.students.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({s.registration_no})</option>)}
        </select>
        <input type="number" placeholder="Total Fee (Rs.)" className="input-field" value={form.total_amount} onChange={(e) => setForm({ ...form, total_amount: e.target.value })} />
        <input type="number" placeholder="Paid Amount (Rs.)" className="input-field" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} />
        <select className="input-field" value={form.payment_mode} onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}>
          <option value="Cash">Cash</option><option value="UPI">UPI</option><option value="Bank Transfer">Bank Transfer</option>
        </select>
        <input placeholder="Notes" className="input-field" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <button type="button" onClick={() => {
          const st = state.students.find((s) => s.id === form.student_id);
          if (!st) return;
          const total = Number(form.total_amount) || 0;
          const paid = Number(form.paid_amount) || 0;
          upsertFee({
            id: crypto.randomUUID(),
            receipt_no: `RCP-${new Date().getFullYear()}-${String(state.fees.length + 1).padStart(4, "0")}`,
            student_id: st.id,
            student_name: st.full_name,
            registration_no: st.registration_no,
            course_title: st.course_title,
            total_amount: total,
            paid_amount: paid,
            payment_date: new Date().toISOString().slice(0, 10),
            payment_mode: form.payment_mode,
            status: paid >= total && total > 0 ? "paid" : paid > 0 ? "partial" : "pending",
            notes: form.notes,
          });
          setForm({ student_id: "", total_amount: "", paid_amount: "", payment_mode: "Cash", notes: "" });
        }} className="btn-gold rounded-lg px-4 py-2 text-sm">Record Fee Payment</button>
      </div>

      <div className="space-y-3">
        {state.fees.map((f) => (
          <div key={f.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-navy-900">{f.student_name} <span className="font-mono text-xs text-gold-700">({f.receipt_no})</span></p>
              <p className="text-xs text-ink-500">Paid ₹{f.paid_amount} / ₹{f.total_amount} • {f.payment_mode} • {f.status.toUpperCase()}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => downloadFeeReceiptPdf(f, state.settings)} className="btn-navy rounded-lg px-3 py-1.5 text-xs inline-flex items-center gap-1"><Download className="h-3.5 w-3.5" /> Receipt PDF</button>
              <button type="button" onClick={() => deleteFee(f.id)} className="text-red-600 p-1.5"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminResultsPanel() {
  const { state, upsertResult, deleteResult } = useAppStore();
  const [form, setForm] = useState({ registration_no: "", student_name_snapshot: "", course_name_snapshot: "", exam_title: "", marksLine: "Subject 1:80:100", grade_or_status: "PASS" });

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold text-navy-900">Result Management</h2>
      <div className="surface-card rounded-2xl p-6 grid gap-3 sm:grid-cols-2">
        <input placeholder="Registration No. *" className="input-field font-mono" value={form.registration_no} onChange={(e) => setForm({ ...form, registration_no: e.target.value })} />
        <input placeholder="Student Name *" className="input-field" value={form.student_name_snapshot} onChange={(e) => setForm({ ...form, student_name_snapshot: e.target.value })} />
        <input placeholder="Course Name" className="input-field" value={form.course_name_snapshot} onChange={(e) => setForm({ ...form, course_name_snapshot: e.target.value })} />
        <input placeholder="Exam Title *" className="input-field" value={form.exam_title} onChange={(e) => setForm({ ...form, exam_title: e.target.value })} />
        <textarea rows={2} placeholder="Marks (format per line: Subject:Obtained:Max)" className="input-field sm:col-span-2 font-mono text-xs" value={form.marksLine} onChange={(e) => setForm({ ...form, marksLine: e.target.value })} />
        <input placeholder="Grade / Status (e.g., PASS / A)" className="input-field" value={form.grade_or_status} onChange={(e) => setForm({ ...form, grade_or_status: e.target.value })} />
        <button type="button" onClick={() => {
          if (!form.registration_no.trim() || !form.student_name_snapshot.trim()) return;
          const rows = form.marksLine.split("\n").map((line) => {
            const [subject, obtained, max] = line.split(":");
            return { subject: (subject || "Subject").trim(), obtained: Number(obtained) || 0, max: Number(max) || 100 };
          });
          upsertResult({
            id: crypto.randomUUID(),
            student_id: null,
            registration_no: form.registration_no.trim(),
            student_name_snapshot: form.student_name_snapshot.trim(),
            course_id: null,
            course_name_snapshot: form.course_name_snapshot,
            exam_title: form.exam_title || "Examination",
            exam_date: new Date().toISOString().slice(0, 10),
            marks_summary: rows,
            total_obtained: rows.reduce((acc, r) => acc + r.obtained, 0),
            total_max: rows.reduce((acc, r) => acc + r.max, 0),
            grade_or_status: form.grade_or_status,
            result_pdf_path: "",
            is_published: true,
          });
          setForm({ registration_no: "", student_name_snapshot: "", course_name_snapshot: "", exam_title: "", marksLine: "", grade_or_status: "PASS" });
        }} className="btn-gold rounded-lg px-5 py-2.5 text-sm">Publish Result</button>
      </div>

      <div className="space-y-3">
        {state.results.map((r) => (
          <div key={r.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-navy-900">{r.student_name_snapshot} <span className="font-mono text-xs text-gold-700">({r.registration_no})</span></p>
              <p className="text-xs text-ink-500">{r.exam_title} • {r.total_obtained}/{r.total_max} • {r.grade_or_status}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => downloadResultPdf(r, state.settings)} className="btn-navy rounded-lg px-3 py-1.5 text-xs">PDF</button>
              <button type="button" onClick={() => deleteResult(r.id)} className="text-red-600 p-1.5"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminCertificatesPanel() {
  const { state, upsertCertificate, deleteCertificate } = useAppStore();
  const [form, setForm] = useState({ certificate_no: "", student_name_snapshot: "", course_name_snapshot: "", issue_date: new Date().toISOString().slice(0, 10), grade_or_remarks: "" });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-navy-900">Certificate Management</h2>
        <p className="text-sm text-ink-500">Only certificates marked Approved appear on the public Verification page.</p>
      </div>
      <div className="surface-card rounded-2xl p-6 grid gap-3 sm:grid-cols-2">
        <input placeholder="Certificate Number *" className="input-field font-mono uppercase" value={form.certificate_no} onChange={(e) => setForm({ ...form, certificate_no: e.target.value })} />
        <input placeholder="Student Name *" className="input-field" value={form.student_name_snapshot} onChange={(e) => setForm({ ...form, student_name_snapshot: e.target.value })} />
        <input placeholder="Course / Program *" className="input-field" value={form.course_name_snapshot} onChange={(e) => setForm({ ...form, course_name_snapshot: e.target.value })} />
        <input type="date" className="input-field" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
        <input placeholder="Grade / Remarks" className="input-field" value={form.grade_or_remarks} onChange={(e) => setForm({ ...form, grade_or_remarks: e.target.value })} />
        <button type="button" onClick={() => {
          if (!form.certificate_no.trim() || !form.student_name_snapshot.trim()) return;
          upsertCertificate({
            id: crypto.randomUUID(),
            student_id: null,
            course_id: null,
            certificate_no: form.certificate_no.trim().toUpperCase(),
            student_name_snapshot: form.student_name_snapshot.trim(),
            course_name_snapshot: form.course_name_snapshot.trim(),
            issue_date: form.issue_date,
            grade_or_remarks: form.grade_or_remarks,
            certificate_pdf_path: "",
            verification_status: "approved",
          });
          setForm({ certificate_no: "", student_name_snapshot: "", course_name_snapshot: "", issue_date: new Date().toISOString().slice(0, 10), grade_or_remarks: "" });
        }} className="btn-gold rounded-lg px-5 py-2.5 text-sm">Add Verified Certificate</button>
      </div>

      <div className="space-y-3">
        {state.certificates.map((c) => (
          <div key={c.id} className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-sm font-bold text-navy-900">{c.certificate_no}</p>
              <p className="text-xs text-ink-500">{c.student_name_snapshot} • {c.course_name_snapshot} • {c.issue_date}</p>
            </div>
            <div className="flex gap-2 items-center">
              <button type="button" onClick={() => upsertCertificate({ ...c, verification_status: c.verification_status === "approved" ? "revoked" : "approved" })} className={`rounded-lg px-3 py-1 text-xs font-bold ${c.verification_status === "approved" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                {c.verification_status.toUpperCase()}
              </button>
              <button type="button" onClick={() => deleteCertificate(c.id)} className="text-red-600 p-1.5"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
