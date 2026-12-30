import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { SiteSettings } from "@/types/database";
import type { EmployeeProfile, EmployeeSalarySlip } from "@/types/employee";
import { buildEmployeeVerificationUrl, monthName } from "@/lib/employee-utils";

interface NativeShareBridge {
  shareBase64File?: (base64: string, fileName: string, mimeType: string, title: string) => void;
  shareText?: (title: string, text: string) => void;
}

function getNativeShareBridge(): NativeShareBridge | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AndroidShare?: NativeShareBridge };
  return w.AndroidShare ?? null;
}

async function saveOrSharePdf(doc: jsPDF, fileName: string, title: string, share: boolean) {
  if (!share) {
    doc.save(fileName);
    return;
  }

  const dataUri = doc.output("datauristring");
  const base64 = dataUri.split(",")[1] || "";

  const bridge = getNativeShareBridge();
  if (bridge?.shareBase64File && base64) {
    bridge.shareBase64File(base64, fileName, "application/pdf", title);
    return;
  }

  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      const blob = doc.output("blob");
      const file = new File([blob], fileName, { type: "application/pdf" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title, files: [file] });
        return;
      }
      await navigator.share({ title, text: `${title} — ${fileName}` });
      return;
    } catch {
      // User canceled or unsupported -> fallback to download
    }
  }

  doc.save(fileName);
}

export async function generateSalarySlipPdf(
  slip: EmployeeSalarySlip,
  employee: EmployeeProfile,
  settings: SiteSettings,
  options?: { share?: boolean }
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const period = `${monthName(slip.salary_month)} ${slip.salary_year}`;

  // Premium Blue & White Header
  doc.setFillColor(14, 71, 161);
  doc.rect(0, 0, 210, 36, "F");
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 36, 210, 2.5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14.5);
  doc.text(settings.org_name, 105, 14, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`${settings.city_state}  |  ${settings.phone}  |  ${settings.domain}`, 105, 22, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`SALARY SLIP — ${period.toUpperCase()}`, 105, 31, { align: "center" });

  // Employee Details Box
  doc.setTextColor(15, 23, 42);
  doc.setDrawColor(219, 234, 254);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 46, 182, 34, 3, 3, "FD");

  doc.setFontSize(9.5);
  const leftFields = [
    ["Employee Name", employee.full_name || "—"],
    ["Employee ID", employee.employee_code || employee.id.slice(0, 8).toUpperCase()],
    ["Designation", employee.designation || employee.role.replace("_", " ").toUpperCase()],
  ];
  const rightFields = [
    ["Department", employee.department || "General"],
    ["Payment Status", slip.payment_status.toUpperCase()],
    ["Payment Date", slip.payment_date || "Pending"],
  ];

  leftFields.forEach(([k, v], i) => {
    const y = 55 + i * 9;
    doc.setFont("helvetica", "bold");
    doc.text(`${k}:`, 20, y);
    doc.setFont("helvetica", "normal");
    doc.text(String(v), 58, y);
  });

  rightFields.forEach(([k, v], i) => {
    const y = 55 + i * 9;
    doc.setFont("helvetica", "bold");
    doc.text(`${k}:`, 115, y);
    doc.setFont("helvetica", "normal");
    doc.text(String(v), 150, y);
  });

  // Earnings & Deductions Table
  let y = 94;
  doc.setFillColor(239, 246, 255);
  doc.rect(14, y - 6, 182, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 58, 138);
  doc.text("COMPONENT", 20, y);
  doc.text("AMOUNT (INR)", 190, y, { align: "right" });

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");
  const rows: [string, string][] = [
    ["Basic Salary", `Rs. ${Number(slip.basic_salary).toFixed(2)}`],
    ["Allowances", `Rs. ${Number(slip.allowances).toFixed(2)}`],
    ["Deductions", `- Rs. ${Number(slip.deductions).toFixed(2)}`],
  ];
  rows.forEach(([label, val]) => {
    y += 12;
    doc.text(label, 20, y);
    doc.text(val, 190, y, { align: "right" });
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 3, 196, y + 3);
  });

  // Net Salary Highlight
  y += 16;
  doc.setFillColor(14, 71, 161);
  doc.roundedRect(14, y - 8, 182, 14, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("NET PAYABLE SALARY", 20, y + 1);
  doc.text(`Rs. ${Number(slip.net_salary).toFixed(2)}`, 190, y + 1, { align: "right" });

  if (slip.notes) {
    y += 20;
    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Remarks: ${slip.notes}`, 14, y, { maxWidth: 182 });
  }

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text(
    `This is a system-generated salary slip issued by ${settings.org_name}. Generated on ${new Date().toLocaleDateString("en-IN")}.`,
    105,
    280,
    { align: "center" }
  );

  const safeCode = (employee.employee_code || "EMP").replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `GVESKS-Salary-${safeCode}-${slip.salary_year}-${String(slip.salary_month).padStart(2, "0")}.pdf`;
  await saveOrSharePdf(doc, fileName, `Salary Slip — ${period}`, Boolean(options?.share));
}

export async function generateEmployeeIdCardPdf(
  employee: EmployeeProfile,
  settings: SiteSettings,
  options?: { share?: boolean }
) {
  const empCode = employee.employee_code || `GVEMP-${employee.id.slice(0, 6).toUpperCase()}`;
  const verifyUrl = buildEmployeeVerificationUrl(`https://${settings.domain || "gvesks-official-bundu.netlify.app"}`, empCode);
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 240,
    margin: 1,
    color: { dark: "#0E47A1", light: "#FFFFFF" },
  });

  // Standard ID Card ratio (CR80 scaled cleanly)
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: [85.6, 135] });

  // White base
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 85.6, 135, "F");

  // Top Blue Banner
  doc.setFillColor(14, 71, 161);
  doc.rect(0, 0, 85.6, 30, "F");
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 30, 85.6, 2, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(settings.short_name || "GVESKS OFFICIAL", 42.8, 12, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.text(settings.org_name, 42.8, 18, { align: "center", maxWidth: 76 });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.text("OFFICIAL EMPLOYEE ID CARD", 42.8, 26, { align: "center" });

  // Avatar frame
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(0.6);
  doc.setFillColor(239, 246, 255);
  doc.circle(42.8, 46, 12, "FD");
  if (employee.avatar_url && employee.avatar_url.startsWith("data:image/")) {
    try {
      doc.addImage(employee.avatar_url, "JPEG", 31.8, 35, 22, 22);
    } catch {
      // Fallback to initials
      doc.setTextColor(14, 71, 161);
      doc.setFontSize(13);
      doc.text((employee.full_name || "G").slice(0, 2).toUpperCase(), 42.8, 49, { align: "center" });
    }
  } else {
    doc.setTextColor(14, 71, 161);
    doc.setFontSize(13);
    doc.text((employee.full_name || "G").slice(0, 2).toUpperCase(), 42.8, 49, { align: "center" });
  }

  // Name & Role
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(employee.full_name || "Employee", 42.8, 66, { align: "center", maxWidth: 76 });

  doc.setTextColor(37, 99, 235);
  doc.setFontSize(7.5);
  doc.text((employee.designation || employee.role.replace("_", " ")).toUpperCase(), 42.8, 72, { align: "center" });

  // Details Grid
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(6.5);
  const info: [string, string][] = [
    ["EMP ID", empCode],
    ["DEPT", employee.department || "General"],
    ["BLOOD", employee.blood_group || "—"],
    ["PHONE", employee.phone || "—"],
  ];
  let iy = 80;
  info.forEach(([k, v]) => {
    doc.setFont("helvetica", "bold");
    doc.text(`${k}:`, 10, iy);
    doc.setFont("helvetica", "normal");
    doc.text(String(v), 28, iy, { maxWidth: 48 });
    iy += 5;
  });

  // QR Code
  doc.addImage(qrDataUrl, "PNG", 30.8, 101, 24, 24);
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(5);
  doc.text("Scan to verify official employee status", 42.8, 128, { align: "center" });

  // Footer strip
  doc.setFillColor(14, 71, 161);
  doc.rect(0, 131, 85.6, 4, "F");

  const fileName = `GVESKS-ID-${empCode.replace(/[^a-zA-Z0-9_-]/g, "")}.pdf`;
  await saveOrSharePdf(doc, fileName, `ID Card — ${employee.full_name}`, Boolean(options?.share));
}
