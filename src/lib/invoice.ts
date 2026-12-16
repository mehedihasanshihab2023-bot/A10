import type { jsPDF } from "jspdf";
import type { AppointmentDTO, DoctorDTO, PaymentDTO, UserDTO } from "@/types";
import { formatCurrency, formatDate, formatDateTime, formatTime } from "@/lib/utils";

export type InvoicePayload = {
  payment: PaymentDTO & { bankName?: string; cardType?: string; paidAt?: string };
  appointment: AppointmentDTO | null;
  patient: UserDTO | null;
  doctor: DoctorDTO | null;
};

type RGB = [number, number, number];

const PRIMARY: RGB = [15, 155, 142];
const DARK: RGB = [8, 32, 47];
const MUTED: RGB = [85, 112, 138];
const LINE: RGB = [220, 232, 239];
const SOFT: RGB = [238, 246, 248];

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 18;
const CONTENT_W = PAGE_W - MARGIN * 2;

/** jsPDF's built-in Helvetica has no ৳ glyph, so PDFs use the ISO code instead. */
function bdt(amount: number): string {
  return `BDT ${Number(amount || 0).toLocaleString("en-US")}`;
}

function safe(value?: string | null, fallback = "—"): string {
  const v = (value ?? "").toString().trim();
  return v || fallback;
}

function gatewayLabel(gateway?: string): string {
  if (gateway === "sslcommerz") return "SSLCommerz";
  if (gateway === "stripe") return "Stripe";
  return "CareSync Sandbox";
}

async function createDoc(): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import("jspdf");
  return new JsPDF({ unit: "mm", format: "a4", compress: true });
}

function drawBrand(doc: jsPDF, x: number, y: number) {
  doc.setFillColor(...PRIMARY);
  doc.roundedRect(x, y, 11, 11, 2.6, 2.6, "F");
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(x + 4.6, y + 2.1, 1.8, 6.8, 0.5, 0.5, "F");
  doc.roundedRect(x + 2.1, y + 4.6, 6.8, 1.8, 0.5, 0.5, "F");
}

function writeWrapped(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight = 4.4
): number {
  const lines = doc.splitTextToSize(text || "", maxWidth) as string[];
  doc.text(lines, x, y);
  return y + Math.max(1, lines.length) * lineHeight;
}

function labelValue(doc: jsPDF, label: string, value: string, x: number, y: number, width = 80) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(...MUTED);
  doc.text(label.toUpperCase(), x, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.6);
  doc.setTextColor(...DARK);
  return writeWrapped(doc, value, x, y + 4.6, width, 4.2);
}

function footer(doc: jsPDF, pageLabel: string) {
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 279, PAGE_W - MARGIN, 279);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  doc.text("CareSync Health Technologies · support@caresync.health · www.caresync.health", MARGIN, 284.5);
  doc.text(pageLabel, PAGE_W - MARGIN, 284.5, { align: "right" });
}

/* ------------------------------------------------------------------ invoice */

export async function downloadInvoicePdf(data: InvoicePayload): Promise<void> {
  const { payment, appointment, patient, doctor } = data;
  const doc = await createDoc();

  // Header
  drawBrand(doc, MARGIN, 15);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(...DARK);
  doc.text("CareSync", MARGIN + 14.5, 21.2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  doc.text("Telehealth & Specialist Care", MARGIN + 14.5, 25.6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...DARK);
  doc.text("PAYMENT INVOICE", PAGE_W - MARGIN, 20.4, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const issued = payment.paidAt || payment.createdAt || new Date().toISOString();
  doc.text(`Invoice no: ${safe(payment.bookingRef)}`, PAGE_W - MARGIN, 26, { align: "right" });
  doc.text(`Issued: ${formatDateTime(issued)}`, PAGE_W - MARGIN, 30.4, { align: "right" });

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.35);
  doc.line(MARGIN, 35.5, PAGE_W - MARGIN, 35.5);

  // Billed to / Specialist
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...PRIMARY);
  doc.text("BILLED TO", MARGIN, 44);
  doc.text("SPECIALIST & CLINIC", MARGIN + 96, 44);

  let leftY = 49.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.6);
  doc.setTextColor(...DARK);
  doc.text(safe(patient?.name || appointment?.patientName, "Patient"), MARGIN, leftY);
  leftY += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const patientLines = [
    safe(patient?.email || appointment?.patientEmail, ""),
    safe(patient?.phone || appointment?.patientPhone, ""),
    [patient?.address, patient?.city].filter(Boolean).join(", "),
  ].filter(Boolean);
  for (const line of patientLines) {
    leftY = writeWrapped(doc, line, MARGIN, leftY, 82, 4.2) + 0.8;
  }

  let rightY = 49.5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.6);
  doc.setTextColor(...DARK);
  doc.text(safe(doctor?.name || appointment?.doctorName, "Specialist"), MARGIN + 96, rightY, {
    maxWidth: 78,
  });
  rightY += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const doctorLines = [
    doctor?.qualifications || "",
    [doctor?.department || appointment?.department, doctor?.specialty].filter(Boolean).join(" · "),
    [doctor?.clinicName || appointment?.clinicName, doctor?.location].filter(Boolean).join(", "),
    doctor?.licenseNumber ? `BMDC Reg. ${doctor.licenseNumber}` : "",
  ].filter(Boolean);
  for (const line of doctorLines) {
    rightY = writeWrapped(doc, line, MARGIN + 96, rightY, 76, 4.2) + 0.8;
  }

  // Consultation summary strip
  const stripY = Math.max(leftY, rightY) + 4;
  doc.setFillColor(...SOFT);
  doc.roundedRect(MARGIN, stripY, CONTENT_W, 22, 3, 3, "F");
  const cells: Array<[string, string]> = [
    ["Appointment date", appointment ? formatDate(appointment.date, { weekday: "short", day: "2-digit", month: "short", year: "numeric" }) : "—"],
    ["Time", appointment ? `${formatTime(appointment.startTime)} – ${formatTime(appointment.endTime)}` : "—"],
    ["Mode", appointment?.mode || "—"],
    ["Status", appointment?.status || "—"],
  ];
  const cellW = CONTENT_W / 4;
  cells.forEach(([label, value], i) => {
    const cx = MARGIN + 5 + i * cellW;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), cx, stripY + 8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.6);
    doc.setTextColor(...DARK);
    doc.text(value, cx, stripY + 15, { maxWidth: cellW - 6 });
  });

  // Line items
  let y = stripY + 34;
  doc.setFillColor(...DARK);
  doc.roundedRect(MARGIN, y, CONTENT_W, 9, 1.6, 1.6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text("DESCRIPTION", MARGIN + 4, y + 5.9);
  doc.text("QTY", MARGIN + 112, y + 5.9, { align: "center" });
  doc.text("UNIT PRICE", MARGIN + 140, y + 5.9, { align: "right" });
  doc.text("AMOUNT", PAGE_W - MARGIN - 4, y + 5.9, { align: "right" });
  y += 9;

  const rowH = 14;
  // Row 1: consultation
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, y + rowH, PAGE_W - MARGIN, y + rowH);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.8);
  doc.setTextColor(...DARK);
  const itemTitle = `Consultation — ${doctor?.name || appointment?.doctorName || "Specialist"}`;
  doc.text(itemTitle, MARGIN + 4, y + 6.2, { maxWidth: 102 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  const sub = [appointment?.department, appointment ? `${formatDate(appointment.date)} at ${formatTime(appointment.startTime)}` : "", appointment?.mode]
    .filter(Boolean)
    .join(" · ");
  doc.text(sub || "Specialist consultation", MARGIN + 4, y + 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.4);
  doc.setTextColor(...DARK);
  doc.text("1", MARGIN + 112, y + 8, { align: "center" });
  doc.text(bdt(payment.amount), MARGIN + 140, y + 8, { align: "right" });
  doc.text(bdt(payment.amount), PAGE_W - MARGIN - 4, y + 8, { align: "right" });
  y += rowH;

  // Row 2: platform fee
  doc.line(MARGIN, y + 11, PAGE_W - MARGIN, y + 11);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.8);
  doc.setTextColor(...DARK);
  doc.text("Platform & booking fee", MARGIN + 4, y + 7);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.4);
  doc.text("1", MARGIN + 112, y + 7, { align: "center" });
  doc.text("BDT 0", MARGIN + 140, y + 7, { align: "right" });
  doc.text("BDT 0", PAGE_W - MARGIN - 4, y + 7, { align: "right" });
  y += 11;

  // Total
  doc.setFillColor(...SOFT);
  doc.roundedRect(MARGIN + 78, y + 3, CONTENT_W - 78, 15, 2.4, 2.4, "F");
  const isPaid = payment.status === "Paid" || payment.status === "Refunded";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.6);
  doc.setTextColor(...DARK);
  doc.text(isPaid ? "TOTAL PAID" : `PAYMENT ${payment.status.toUpperCase()}`, MARGIN + 83, y + 12);
  doc.setFontSize(13);
  doc.setTextColor(...PRIMARY);
  doc.text(bdt(payment.amount), PAGE_W - MARGIN - 5, y + 12.6, { align: "right" });
  y += 27;

  // Payment details
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.35);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 7;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.6);
  doc.setTextColor(...DARK);
  doc.text("Payment details", MARGIN, y);
  y += 4.5;

  const half = CONTENT_W / 2;
  const colA = MARGIN;
  const colB = MARGIN + half + 4;
  const colW = half - 6;
  const details: Array<[string, string, number, number]> = [
    ["Payment status", payment.status, colA, y],
    ["Payment method", gatewayLabel(payment.gateway), colB, y],
    ["Transaction ID", safe(payment.transactionId, "Not assigned yet"), colA, y + 13],
    ["Booking reference", safe(payment.bookingRef), colB, y + 13],
    ["Paid on", payment.paidAt ? formatDateTime(payment.paidAt) : "—", colA, y + 26],
    ["Card / bank", [payment.cardType, payment.bankName].filter(Boolean).join(" · ") || "—", colB, y + 26],
  ];
  for (const [label, value, x, atY] of details) {
    labelValue(doc, label, value, x, atY, colW);
  }
  y += 42;

  // Status note
  let note = "";
  if (payment.status === "Paid") {
    note = "This invoice confirms a completed payment. Please keep it for your records and insurance claims.";
  } else if (payment.status === "Refunded") {
    note = "The associated appointment was cancelled after payment. The amount has been refunded to the original payment method (typically within 7–10 business days).";
  } else if (payment.status === "Pending") {
    note = "This invoice was generated while the payment is still pending. It is valid only once the payment status shows Paid.";
  } else {
    note = `This payment was not completed (status: ${payment.status}). No amount has been charged for this invoice.`;
  }
  doc.setDrawColor(...LINE);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.6);
  doc.setTextColor(...MUTED);
  writeWrapped(doc, note, MARGIN, y, CONTENT_W, 4.4);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...PRIMARY);
  doc.text("Thank you for choosing CareSync.", MARGIN, y + 16);

  footer(doc, `Invoice ${safe(payment.bookingRef)}`);
  doc.save(`CareSync-Invoice-${safe(payment.bookingRef, "payment")}.pdf`);
}

/* -------------------------------------------------------------- prescription */

export type PrescriptionPayload = {
  appointment: AppointmentDTO;
  patient?: UserDTO | null;
  doctor?: DoctorDTO | null;
};

export async function downloadPrescriptionPdf(data: PrescriptionPayload): Promise<void> {
  const { appointment, patient, doctor } = data;
  const rx = appointment.prescription;
  if (!rx) throw new Error("No prescription has been issued for this consultation yet.");

  const doc = await createDoc();
  const doctorName = doctor?.name || appointment.doctorName;

  let y = 0;
  const ensure = (needed: number) => {
    if (y + needed > 272) {
      footer(doc, `Prescription ${safe(appointment._id).slice(-8).toUpperCase()}`);
      doc.addPage();
      y = 22;
    }
  };

  // Header
  drawBrand(doc, MARGIN, 15);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(...DARK);
  doc.text("CareSync", MARGIN + 14.5, 21.2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  doc.text("Telehealth & Specialist Care", MARGIN + 14.5, 25.6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(...DARK);
  doc.text("DIGITAL PRESCRIPTION", PAGE_W - MARGIN, 20.4, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const issuedAt = rx.issuedAt || appointment.updatedAt || new Date().toISOString();
  doc.text(`Issued: ${formatDateTime(issuedAt)}`, PAGE_W - MARGIN, 26, { align: "right" });
  doc.text(`Rx ID: RX-${safe(appointment._id).slice(-8).toUpperCase()}`, PAGE_W - MARGIN, 30.4, {
    align: "right",
  });

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.35);
  doc.line(MARGIN, 35.5, PAGE_W - MARGIN, 35.5);

  // Doctor block + patient block
  y = 43;
  const leftLines = [
    doctor?.qualifications || "",
    [doctor?.specialty, doctor?.department].filter(Boolean).join(" · "),
    [doctor?.clinicName || appointment.clinicName, doctor?.location].filter(Boolean).join(", "),
    doctor?.licenseNumber ? `BMDC Reg. ${doctor.licenseNumber}` : "",
  ].filter(Boolean);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(...DARK);
  doc.text(doctorName, MARGIN, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...MUTED);
  let ly = y + 5;
  for (const line of leftLines) ly = writeWrapped(doc, line, MARGIN, ly, 100, 4.2) + 0.6;

  const boxX = MARGIN + 112;
  const boxW = CONTENT_W - 112;
  doc.setFillColor(...SOFT);
  doc.roundedRect(boxX, y - 6, boxW, 30, 2.6, 2.6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...MUTED);
  doc.text("PATIENT", boxX + 4, y - 0.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...DARK);
  doc.text(safe(patient?.name || appointment.patientName, "Patient"), boxX + 4, y + 5, { maxWidth: boxW - 8 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.4);
  doc.setTextColor(...MUTED);
  const patientMeta = [
    [patient?.email || appointment.patientEmail, patient?.phone || appointment.patientPhone].filter(Boolean).join(" · "),
    `${formatDate(appointment.date)} · ${formatTime(appointment.startTime)} · ${appointment.mode}`,
  ].filter(Boolean);
  let py = y + 10;
  for (const line of patientMeta) py = writeWrapped(doc, line, boxX + 4, py, boxW - 8, 4) + 0.4;

  y = Math.max(ly, y + 27) + 3;
  doc.setDrawColor(...LINE);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 9;

  // Diagnosis
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(...PRIMARY);
  doc.text("DIAGNOSIS", MARGIN, y);
  y += 5.4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...DARK);
  y = writeWrapped(doc, rx.diagnosis || "—", MARGIN, y, CONTENT_W, 5) + 4;

  // Medicines table
  doc.setFillColor(...DARK);
  doc.roundedRect(MARGIN, y, CONTENT_W, 9, 1.6, 1.6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text("#", MARGIN + 4, y + 5.9);
  doc.text("MEDICINE", MARGIN + 13, y + 5.9);
  doc.text("DOSAGE", MARGIN + 83, y + 5.9);
  doc.text("FREQUENCY", MARGIN + 106, y + 5.9);
  doc.text("DURATION", MARGIN + 140, y + 5.9);
  y += 9;

  (rx.medicines || []).forEach((med, index) => {
    let blockH = 11;
    if (med.instructions) blockH += 5;
    ensure(blockH + 2);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.2);
    doc.setTextColor(...PRIMARY);
    doc.text(String(index + 1), MARGIN + 5, y + 6.6);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.6);
    doc.setTextColor(...DARK);
    const nameLines = doc.splitTextToSize(med.name || "—", 66) as string[];
    doc.text(nameLines, MARGIN + 13, y + 6.6);
    const nameH = nameLines.length * 4.2;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(...DARK);
    doc.text(safe(med.dosage), MARGIN + 83, y + 6.6, { maxWidth: 21 });
    doc.text(safe(med.frequency), MARGIN + 106, y + 6.6, { maxWidth: 32 });
    doc.text(safe(med.duration), MARGIN + 140, y + 6.6, { maxWidth: 34 });

    let rowH = Math.max(11, nameH + 5.5);
    if (med.instructions) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.2);
      doc.setTextColor(...MUTED);
      const insLines = doc.splitTextToSize(`Instructions: ${med.instructions}`, 90) as string[];
      doc.text(insLines, MARGIN + 13, y + 6.6 + nameH + 0.8);
      rowH += Math.max(5, insLines.length * 4);
    }

    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y + rowH, PAGE_W - MARGIN, y + rowH);
    y += rowH;
  });

  y += 8;
  if (rx.advice) {
    ensure(22);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(...PRIMARY);
    doc.text("ADVICE & FOLLOW-UP INSTRUCTIONS", MARGIN, y);
    y += 5.4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.4);
    doc.setTextColor(...DARK);
    y = writeWrapped(doc, rx.advice, MARGIN, y, CONTENT_W, 4.8) + 5;
  }

  if (rx.followUpDate) {
    ensure(14);
    doc.setFillColor(...SOFT);
    doc.roundedRect(MARGIN, y - 1, 90, 9, 2, 2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...DARK);
    doc.text(`Follow-up review: ${formatDate(rx.followUpDate, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}`, MARGIN + 4, y + 4.8);
    y += 14;
  }

  // Signature
  ensure(34);
  const sigY = Math.max(y + 8, 236);
  doc.setDrawColor(...DARK);
  doc.setLineWidth(0.35);
  doc.line(PAGE_W - MARGIN - 66, sigY, PAGE_W - MARGIN, sigY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.6);
  doc.setTextColor(...DARK);
  doc.text(doctorName, PAGE_W - MARGIN, sigY + 5.2, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  doc.text("Digitally issued via CareSync", PAGE_W - MARGIN, sigY + 9.6, { align: "right" });
  if (doctor?.licenseNumber) {
    doc.text(`BMDC Reg. ${doctor.licenseNumber}`, PAGE_W - MARGIN, sigY + 13.8, { align: "right" });
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.6);
  doc.setTextColor(...MUTED);
  writeWrapped(
    doc,
    "This prescription is valid only for the named patient and was issued following a documented CareSync consultation. Do not share or reuse it. Complete the full course as directed and seek urgent care for any worsening symptoms.",
    MARGIN,
    262,
    CONTENT_W,
    3.9
  );

  footer(doc, `Prescription RX-${safe(appointment._id).slice(-8).toUpperCase()}`);
  doc.save(`CareSync-Prescription-${safe(patient?.name || appointment.patientName, "patient").replace(/\s+/g, "-")}.pdf`);
}

/** Small helper for UI previews so client components can show a consistent BDT label. */
export function invoiceAmountLabel(amount: number): string {
  return `${bdt(amount)} (${formatCurrency(amount)})`;
}
