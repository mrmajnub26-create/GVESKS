import { jsPDF } from "jspdf";
import type { ExamResult, FeeRecord, SiteSettings, StudentRecord } from "@/types/database";

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".json") ? filename : `${filename}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function drawPdfHeader(doc: jsPDF, settings: SiteSettings, subtitle: string) {
  doc.setFillColor(11, 37, 69);
  doc.rect(0, 0, 210, 32, "F");
  doc.setFillColor(201, 162, 39);
  doc.rect(0, 32, 210, 2.2, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(settings.org_name, 105, 13, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`${settings.city_state}  |  Contact: ${settings.phone}  |  ${settings.domain}`, 105, 21, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(227, 197, 101);
  doc.text(subtitle.toUpperCase(), 105, 28, { align: "center" });
  doc.setTextColor(15, 23, 42);
}

export function downloadStudentsPdf(students: StudentRecord[], settings: SiteSettings) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  drawPdfHeader(doc, settings, "Student Directory Report");

  let y = 44;
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setFillColor(246, 248, 251);
  doc.rect(12, y - 5, 186, 8, "F");
  doc.text("Reg. No.", 14, y);
  doc.text("Student Name", 48, y);
  doc.text("Course", 100, y);
  doc.text("Mobile", 148, y);
  doc.text("Status", 178, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  students.forEach((s) => {
    if (y > 276) {
      doc.addPage();
      y = 20;
    }
    doc.text(s.registration_no, 14, y);
    doc.text(s.full_name.slice(0, 26), 48, y);
    doc.text((s.course_title || "—").slice(0, 24), 100, y);
    doc.text(s.mobile || "—", 148, y);
    doc.text(s.status, 178, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(12, y + 2, 198, y + 2);
    y += 7;
  });

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated on ${new Date().toLocaleDateString("en-IN")} • Total records: ${students.length}`, 14, 288);
  doc.save("GVESKS-Students-Directory.pdf");
}

export function downloadResultPdf(result: ExamResult, settings: SiteSettings) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  drawPdfHeader(doc, settings, "Examination Result Statement");

  let y = 46;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Registration No.:", 18, y);
  doc.setFont("helvetica", "normal");
  doc.text(result.registration_no, 62, y);

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.text("Student Name:", 18, y);
  doc.setFont("helvetica", "normal");
  doc.text(result.student_name_snapshot, 62, y);

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.text("Course / Program:", 18, y);
  doc.setFont("helvetica", "normal");
  doc.text(result.course_name_snapshot || "—", 62, y);

  y += 8;
  doc.setFont("helvetica", "bold");
  doc.text("Examination:", 18, y);
  doc.setFont("helvetica", "normal");
  doc.text(`${result.exam_title}${result.exam_date ? ` (${result.exam_date})` : ""}`, 62, y);

  y += 14;
  doc.setFillColor(246, 248, 251);
  doc.rect(18, y - 6, 174, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.text("Subject", 22, y);
  doc.text("Marks Obtained", 118, y);
  doc.text("Max Marks", 160, y);
  y += 9;

  doc.setFont("helvetica", "normal");
  result.marks_summary.forEach((row) => {
    doc.text(row.subject, 22, y);
    doc.text(String(row.obtained), 124, y);
    doc.text(String(row.max), 165, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(18, y + 2, 192, y + 2);
    y += 8;
  });

  y += 6;
  doc.setFont("helvetica", "bold");
  doc.text(
    `Total: ${result.total_obtained ?? "—"} / ${result.total_max ?? "—"}     Result / Grade: ${result.grade_or_status || "—"}`,
    18,
    y
  );

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100, 116, 139);
  doc.text(
    "Note: This computer-generated statement reflects records published in the organization's portal.",
    18,
    278
  );
  doc.save(`Result-${result.registration_no}.pdf`);
}

export function downloadFeeReceiptPdf(fee: FeeRecord, settings: SiteSettings) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  drawPdfHeader(doc, settings, "Fee Payment Receipt");

  let y = 48;
  const rows: [string, string][] = [
    ["Receipt Number", fee.receipt_no],
    ["Payment Date", fee.payment_date],
    ["Student Name", fee.student_name],
    ["Registration No.", fee.registration_no],
    ["Course", fee.course_title || "—"],
    ["Total Fee Amount", `Rs. ${fee.total_amount.toFixed(2)}`],
    ["Amount Paid", `Rs. ${fee.paid_amount.toFixed(2)}`],
    ["Balance Due", `Rs. ${Math.max(fee.total_amount - fee.paid_amount, 0).toFixed(2)}`],
    ["Payment Mode", fee.payment_mode || "—"],
    ["Status", fee.status.toUpperCase()],
    ["Remarks", fee.notes || "—"],
  ];

  doc.setFontSize(10.5);
  rows.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(11, 37, 69);
    doc.text(label, 20, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(value, 78, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(18, y + 3, 192, y + 3);
    y += 10;
  });

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Issued by ${settings.org_name} • Contact: ${settings.phone}`, 20, 278);
  doc.save(`Receipt-${fee.receipt_no}.pdf`);
}
