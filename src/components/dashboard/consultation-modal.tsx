"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MapPin,
  Paperclip,
  Play,
  Plus,
  Stethoscope,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  Video,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, Button, Field, Input, Modal, StatusBadge, Textarea } from "@/components/ui";
import { ErrorNote, KeyValue, Notice } from "@/components/dashboard/shell";
import { api } from "@/lib/client";
import { formatCurrency, formatDate, formatDateTime, formatTime } from "@/lib/utils";
import type { AppointmentDTO, DoctorDTO, Medicine, PaymentDTO, UserDTO } from "@/types";

type DetailResponse = {
  appointment: AppointmentDTO;
  payment: PaymentDTO | null;
  patient: UserDTO | null;
  doctor: DoctorDTO | null;
};

type RxForm = {
  diagnosis: string;
  medicines: Medicine[];
  advice: string;
  followUpDate: string;
};

const emptyMed = (): Medicine => ({ name: "", dosage: "", frequency: "", duration: "", instructions: "" });

function buildRxForm(appt: AppointmentDTO): RxForm {
  const rx = appt.prescription;
  if (!rx) return { diagnosis: "", medicines: [emptyMed()], advice: "", followUpDate: "" };
  return {
    diagnosis: rx.diagnosis || "",
    medicines:
      rx.medicines && rx.medicines.length
        ? rx.medicines.map((m) => ({
            name: m.name || "",
            dosage: m.dosage || "",
            frequency: m.frequency || "",
            duration: m.duration || "",
            instructions: m.instructions || "",
          }))
        : [emptyMed()],
    advice: rx.advice || "",
    followUpDate: rx.followUpDate || "",
  };
}

export function ConsultationModal({
  appointmentId,
  onClose,
  onUpdated,
}: {
  appointmentId: string;
  onClose: () => void;
  onUpdated: (appointment: AppointmentDTO) => void;
}) {
  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const [notes, setNotes] = useState("");
  const [attachment, setAttachment] = useState<{ name: string; url: string } | null>(null);
  const [notesError, setNotesError] = useState("");

  const [rx, setRx] = useState<RxForm>({ diagnosis: "", medicines: [emptyMed()], advice: "", followUpDate: "" });
  const [rxError, setRxError] = useState("");

  const fileRef = useRef<HTMLInputElement>(null);

  const hydrate = useCallback((res: DetailResponse) => {
    setDetail(res);
    setNotes(res.appointment.consultationNotes || "");
    setAttachment(res.appointment.notesAttachment || null);
    setRx(buildRxForm(res.appointment));
  }, []);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await api<DetailResponse>(`/api/appointments/${appointmentId}`);
      hydrate(res);
    } catch (err: any) {
      setLoadError(err?.message || "Could not load this appointment.");
    } finally {
      setLoading(false);
    }
  }, [appointmentId, hydrate]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function patch(body: Record<string, unknown>, key: string, silent = false) {
    setBusy(key);
    try {
      const res = await api<{ appointment: AppointmentDTO; payment: PaymentDTO | null; message: string }>(
        `/api/appointments/${appointmentId}`,
        { method: "PATCH", body: JSON.stringify(body) }
      );
      setDetail((prev) => (prev ? { ...prev, appointment: res.appointment, payment: res.payment ?? prev.payment } : prev));
      onUpdated(res.appointment);
      if (!silent) toast.success(res.message);
      return res;
    } finally {
      setBusy(null);
    }
  }

  async function markAttendance(value: "Present" | "Absent") {
    try {
      await patch({ action: "mark-attendance", attendance: value }, `att-${value}`);
    } catch (err: any) {
      toast.error(err?.message || "Could not update attendance.");
    }
  }

  async function updateStatus(status: "In-Progress" | "Completed") {
    try {
      await patch({ action: "update-status", status }, `status-${status}`);
    } catch (err: any) {
      toast.error(err?.message || "Could not update consultation status.");
    }
  }

  async function saveNotes() {
    setNotesError("");
    try {
      await patch({ action: "notes", consultationNotes: notes, notesAttachment: attachment }, "notes");
    } catch (err: any) {
      setNotesError(err?.message || "Could not save notes.");
    }
  }

  async function onPickAttachment(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
      setNotesError("Only PNG, JPG, WebP or GIF images can be attached.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotesError("Attachment must be 5 MB or smaller.");
      return;
    }
    setBusy("upload");
    setNotesError("");
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await api<{ url: string; message?: string }>("/api/upload", { method: "POST", body: form });
      setAttachment({ name: file.name, url: res.url });
      toast.success("Attachment uploaded. Save the notes to store it with this consultation.");
    } catch (err: any) {
      setNotesError(err?.message || "Could not upload the attachment.");
    } finally {
      setBusy(null);
    }
  }

  function updateMed(index: number, field: keyof Medicine, value: string) {
    setRx((prev) => ({
      ...prev,
      medicines: prev.medicines.map((m, i) => (i === index ? { ...m, [field]: value } : m)),
    }));
  }

  function addMed() {
    setRx((prev) => ({ ...prev, medicines: [...prev.medicines, emptyMed()] }));
  }

  function removeMed(index: number) {
    setRx((prev) => ({
      ...prev,
      medicines: prev.medicines.length <= 1 ? prev.medicines : prev.medicines.filter((_, i) => i !== index),
    }));
  }

  async function issuePrescription() {
    setRxError("");
    const medicines = rx.medicines
      .map((m) => ({
        name: m.name.trim(),
        dosage: (m.dosage || "").trim(),
        frequency: (m.frequency || "").trim(),
        duration: (m.duration || "").trim(),
        instructions: (m.instructions || "").trim(),
      }))
      .filter((m) => m.name);
    if (rx.diagnosis.trim().length < 2) {
      setRxError("Please enter a diagnosis (at least 2 characters).");
      return;
    }
    if (medicines.length === 0) {
      setRxError("Add at least one medicine with a name before issuing the prescription.");
      return;
    }
    try {
      await patch(
        {
          action: "prescription",
          prescription: {
            diagnosis: rx.diagnosis.trim(),
            medicines,
            advice: rx.advice.trim(),
            followUpDate: rx.followUpDate || "",
          },
        },
        "rx"
      );
    } catch (err: any) {
      setRxError(err?.message || "Could not issue the prescription.");
    }
  }

  const appt = detail?.appointment;
  const patient = detail?.patient;
  const payment = detail?.payment;
  const paid = appt?.paymentStatus === "Paid";
  const canStart = Boolean(appt && paid && appt.status === "Confirmed");
  const canComplete = Boolean(appt && paid && (appt.status === "Confirmed" || appt.status === "In-Progress"));
  const canPrescribe = Boolean(paid && appt && (appt.status === "In-Progress" || appt.status === "Completed"));
  const editable = appt ? !["Cancelled"].includes(appt.status) : false;
  const existingRx = appt?.prescription;

  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Consultation room"
      description={
        appt ? `${appt.patientName} with ${appt.doctorName} · ${formatDate(appt.date)} at ${formatTime(appt.startTime)}` : "Loading appointment…"
      }
      wide
      footer={
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose} disabled={Boolean(busy)}>
            Close
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-3">
          <div className="skeleton h-28 rounded-2xl" />
          <div className="skeleton h-24 rounded-2xl" />
          <div className="skeleton h-44 rounded-2xl" />
        </div>
      ) : loadError || !detail || !appt ? (
        <div className="space-y-4">
          <ErrorNote message={loadError || "This appointment could not be loaded."} />
          <Button variant="secondary" onClick={() => void loadDetail()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Patient summary */}
          <div className="rounded-2xl border border-line bg-bg p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar src={patient?.image} name={appt.patientName} size={46} />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold text-fg">{appt.patientName}</p>
                  <p className="truncate text-[12.5px] text-muted">
                    {patient?.email || appt.patientEmail || "—"}
                    {(patient?.phone || appt.patientPhone) ? ` · ${patient?.phone || appt.patientPhone}` : ""}
                  </p>
                  {patient?.city && <p className="truncate text-[12px] text-muted">{patient.city}</p>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={appt.status} />
                <StatusBadge status={appt.paymentStatus} />
                <StatusBadge status={appt.attendance || "Pending"} />
              </div>
            </div>

            <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4">
              <KeyValue
                label="Schedule"
                value={
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-primary" />
                    {formatDate(appt.date, { weekday: "short", day: "numeric", month: "short" })}
                    <Clock className="ml-1 h-3.5 w-3.5 text-primary" />
                    {formatTime(appt.startTime)}–{formatTime(appt.endTime)}
                  </span>
                }
              />
              <KeyValue
                label="Mode & clinic"
                value={
                  <span className="inline-flex items-center gap-1.5">
                    {appt.mode === "Online" ? <Video className="h-3.5 w-3.5 text-primary" /> : <MapPin className="h-3.5 w-3.5 text-primary" />}
                    {appt.mode} · {appt.clinicName}
                  </span>
                }
              />
              <KeyValue
                label="Fee & payment"
                value={
                  <span className="inline-flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5 text-primary" />
                    {formatCurrency(appt.fee)}
                    {payment?.transactionId ? <span className="text-[11.5px] font-medium text-muted">· {payment.transactionId}</span> : null}
                  </span>
                }
              />
              <KeyValue label="Booking reference" value={payment?.bookingRef || "—"} />
            </div>

            <div className="mt-4 border-t border-line pt-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Symptoms & reason for visit</p>
              <p className="mt-1.5 whitespace-pre-line rounded-xl border border-line bg-surface px-3.5 py-3 text-[13.5px] leading-relaxed text-fg">
                {appt.symptoms?.trim() || "The patient did not add a note with this booking."}
              </p>
            </div>
          </div>

          {!paid && (
            <Notice tone="warn" icon={<Wallet className="h-4 w-4" />}>
              Payment for this appointment has not been completed ({appt.paymentStatus}). Consultation progress, notes and
              prescribing unlock once the payment is confirmed.
            </Notice>
          )}
          {appt.status === "Cancelled" && (
            <Notice tone="danger">
              <strong>This appointment was cancelled.</strong> {appt.cancellationReason || "The slot has been released."}
            </Notice>
          )}
          {appt.status === "Completed" && (
            <Notice tone="success" icon={<CheckCircle2 className="h-4 w-4" />}>
              Consultation completed{appt.updatedAt ? ` on ${formatDateTime(appt.updatedAt)}` : ""}. Notes and prescription are
              visible to the patient in their dashboard.
            </Notice>
          )}

          {/* Step 1 — attendance & progress */}
          <section className="rounded-2xl border border-line p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold text-fg">1 · Attendance & consultation progress</h3>
              <span className="text-[12px] text-muted">
                Attendance: <strong className="text-fg">{appt.attendance || "Pending"}</strong>
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={appt.attendance === "Present" ? "primary" : "secondary"}
                disabled={appt.status === "Cancelled" || Boolean(busy)}
                loading={busy === "att-Present"}
                onClick={() => markAttendance("Present")}
              >
                <UserCheck className="h-3.5 w-3.5" /> Mark present
              </Button>
              <Button
                size="sm"
                variant={appt.attendance === "Absent" ? "danger" : "secondary"}
                disabled={appt.status === "Cancelled" || Boolean(busy)}
                loading={busy === "att-Absent"}
                onClick={() => markAttendance("Absent")}
              >
                <UserX className="h-3.5 w-3.5" /> Mark absent
              </Button>

              <span className="mx-1 hidden h-6 w-px bg-line sm:block" />

              <Button
                size="sm"
                disabled={!canStart || Boolean(busy)}
                loading={busy === "status-In-Progress"}
                onClick={() => updateStatus("In-Progress")}
              >
                <Play className="h-3.5 w-3.5" /> Start consultation
              </Button>
              <Button
                size="sm"
                variant={appt.status === "In-Progress" ? "primary" : "secondary"}
                disabled={!canComplete || appt.status === "Completed" || Boolean(busy)}
                loading={busy === "status-Completed"}
                onClick={() => updateStatus("Completed")}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Complete consultation
              </Button>
            </div>

            <p className="mt-3 text-[12px] leading-relaxed text-muted">
              {appt.status === "Pending"
                ? "Waiting for the patient to complete payment. This booking cannot enter the queue until it is paid."
                : appt.status === "Confirmed"
                  ? "The patient has paid and the booking is confirmed. Start the consultation when you are ready to see them."
                  : appt.status === "In-Progress"
                    ? "Consultation in progress. Add notes, issue a prescription if needed, then mark it completed."
                    : appt.status === "Completed"
                      ? "This visit is closed. You can still correct notes or update the prescription below."
                      : "Cancelled appointments are read-only."}
            </p>
          </section>

          {/* Step 2 — notes */}
          <section className="rounded-2xl border border-line p-4 sm:p-5">
            <h3 className="text-[14px] font-bold text-fg">2 · Consultation notes</h3>
            <p className="mt-1 text-[12.5px] text-muted">
              Private clinical notes shared with the patient after the visit. Attach a scan, lab report or photo if useful.
            </p>

            <div className="mt-3.5 space-y-3">
              <Field label="Notes" hint="Visible to the patient">
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="History, examination findings, assessment and plan…"
                  maxLength={4000}
                  disabled={!editable || Boolean(busy)}
                  className="min-h-[120px]"
                />
              </Field>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={onPickAttachment}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!editable || Boolean(busy)}
                  loading={busy === "upload"}
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" /> Attach image
                </Button>
                {attachment ? (
                  <span className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2 text-[12.5px] font-semibold text-fg">
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="truncate hover:underline">
                      {attachment.name}
                    </a>
                    <button
                      type="button"
                      aria-label="Remove attachment"
                      disabled={!editable || Boolean(busy)}
                      onClick={() => setAttachment(null)}
                      className="rounded-full p-0.5 text-muted transition hover:bg-surface-2 hover:text-rose-600 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ) : (
                  <span className="text-[12px] text-muted">No attachment yet (PNG, JPG, WebP or GIF up to 5 MB)</span>
                )}
              </div>

              {notesError && <ErrorNote message={notesError} />}

              <div className="flex justify-end">
                <Button
                  size="sm"
                  onClick={saveNotes}
                  loading={busy === "notes"}
                  disabled={!editable || Boolean(busy)}
                >
                  <FileText className="h-3.5 w-3.5" /> Save notes
                </Button>
              </div>
            </div>
          </section>

          {/* Step 3 — prescription */}
          <section className="rounded-2xl border border-line p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold text-fg">3 · Digital prescription</h3>
              {existingRx?.issuedAt && (
                <span className="rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Issued {formatDateTime(existingRx.issuedAt)}
                </span>
              )}
            </div>
            <p className="mt-1 text-[12.5px] text-muted">
              The prescription becomes available instantly in the patient&apos;s dashboard as a viewable and downloadable PDF.
            </p>

            {!canPrescribe && (
              <div className="mt-3">
                <Notice tone="info" icon={<Stethoscope className="h-4 w-4" />}>
                  {!paid
                    ? "Prescribing unlocks once this appointment is paid."
                    : appt.status === "Confirmed"
                      ? "Start the consultation first to unlock prescribing."
                      : "Prescriptions cannot be issued for cancelled appointments."}
                </Notice>
              </div>
            )}

            <div className="mt-3.5 space-y-4">
              <Field label="Diagnosis" required>
                <Input
                  value={rx.diagnosis}
                  onChange={(e) => setRx((prev) => ({ ...prev, diagnosis: e.target.value }))}
                  placeholder="e.g. Acute bacterial sinusitis"
                  maxLength={300}
                  disabled={!canPrescribe || Boolean(busy)}
                />
              </Field>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-fg">
                    Medicines <span className="text-rose-500">*</span>
                  </p>
                  <Button
                    size="sm"
                    variant="soft"
                    onClick={addMed}
                    disabled={!canPrescribe || Boolean(busy) || rx.medicines.length >= 12}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add medicine
                  </Button>
                </div>

                <div className="space-y-3">
                  {rx.medicines.map((med, index) => (
                    <div key={index} className="rounded-xl border border-line bg-bg p-3.5">
                      <div className="mb-2.5 flex items-center justify-between">
                        <span className="text-[11.5px] font-bold uppercase tracking-wider text-muted">
                          Medicine {index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeMed(index)}
                          disabled={rx.medicines.length <= 1 || !canPrescribe || Boolean(busy)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold text-muted transition hover:bg-rose-500/10 hover:text-rose-600 disabled:pointer-events-none disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Medicine name" required className="sm:col-span-2">
                          <Input
                            value={med.name}
                            onChange={(e) => updateMed(index, "name", e.target.value)}
                            placeholder="e.g. Amoxicillin 500 mg capsule"
                            maxLength={120}
                            disabled={!canPrescribe || Boolean(busy)}
                          />
                        </Field>
                        <Field label="Dosage">
                          <Input
                            value={med.dosage}
                            onChange={(e) => updateMed(index, "dosage", e.target.value)}
                            placeholder="e.g. 1 capsule"
                            maxLength={80}
                            disabled={!canPrescribe || Boolean(busy)}
                          />
                        </Field>
                        <Field label="Frequency">
                          <Input
                            value={med.frequency}
                            onChange={(e) => updateMed(index, "frequency", e.target.value)}
                            placeholder="e.g. Three times daily after meals"
                            maxLength={80}
                            disabled={!canPrescribe || Boolean(busy)}
                          />
                        </Field>
                        <Field label="Duration">
                          <Input
                            value={med.duration}
                            onChange={(e) => updateMed(index, "duration", e.target.value)}
                            placeholder="e.g. 7 days"
                            maxLength={80}
                            disabled={!canPrescribe || Boolean(busy)}
                          />
                        </Field>
                        <Field label="Special instructions" hint="Optional">
                          <Input
                            value={med.instructions || ""}
                            onChange={(e) => updateMed(index, "instructions", e.target.value)}
                            placeholder="e.g. Complete the full course"
                            maxLength={200}
                            disabled={!canPrescribe || Boolean(busy)}
                          />
                        </Field>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
                <Field label="Advice & lifestyle guidance" hint="Optional">
                  <Textarea
                    value={rx.advice}
                    onChange={(e) => setRx((prev) => ({ ...prev, advice: e.target.value }))}
                    placeholder="e.g. Steam inhalation twice daily, drink warm fluids, return if fever persists beyond 3 days…"
                    maxLength={1500}
                    disabled={!canPrescribe || Boolean(busy)}
                    className="min-h-[110px]"
                  />
                </Field>
                <Field label="Follow-up date" hint="Optional">
                  <Input
                    type="date"
                    value={rx.followUpDate}
                    onChange={(e) => setRx((prev) => ({ ...prev, followUpDate: e.target.value }))}
                    disabled={!canPrescribe || Boolean(busy)}
                  />
                </Field>
              </div>

              {rxError && <ErrorNote message={rxError} />}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {existingRx && (
                  <span className="text-[12px] text-muted">Issuing again replaces the current prescription.</span>
                )}
                <div className="ml-auto">
                  <Button
                    onClick={issuePrescription}
                    loading={busy === "rx"}
                    disabled={!canPrescribe || Boolean(busy)}
                  >
                    {busy === "rx" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    {existingRx ? "Update prescription" : "Issue prescription"}
                  </Button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </Modal>
  );
}
