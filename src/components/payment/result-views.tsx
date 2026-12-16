"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Headphones,
  MapPin,
  Receipt,
  Search,
  ShieldCheck,
  Video,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, Badge, Button, StatusBadge } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { KeyValue, Notice, Panel } from "@/components/dashboard/shell";
import { api } from "@/lib/client";
import { downloadInvoicePdf } from "@/lib/invoice";
import { formatCurrency, formatDate, formatDateTime, formatTime } from "@/lib/utils";
import type { AppointmentDTO, DoctorDTO, PaymentDTO, UserDTO } from "@/types";

type ApptDetailResponse = {
  appointment: AppointmentDTO;
  payment: (PaymentDTO & { paidAt?: string; bankName?: string; cardType?: string }) | null;
  patient: UserDTO | null;
  doctor: DoctorDTO | null;
};

function gatewayLabel(gateway?: string) {
  if (gateway === "sslcommerz") return "SSLCommerz";
  if (gateway === "stripe") return "Stripe";
  return "CareSync Sandbox";
}

/* ------------------------------------------------------------------ success */

export function PaymentSuccessView() {
  const params = useSearchParams();
  const appointmentId = params.get("appointment") || "";
  const ref = params.get("ref") || "";

  const [detail, setDetail] = useState<ApptDetailResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(appointmentId));
  const [error, setError] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);

  const load = useCallback(async () => {
    if (!appointmentId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api<ApptDetailResponse>(`/api/appointments/${appointmentId}`);
      setDetail(res);
    } catch (err: any) {
      setError(err?.message || "We could not load this booking's summary.");
    } finally {
      setLoading(false);
    }
  }, [appointmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function downloadInvoice() {
    if (!detail?.payment) return;
    setPdfBusy(true);
    try {
      await downloadInvoicePdf({
        payment: detail.payment,
        appointment: detail.appointment,
        patient: detail.patient,
        doctor: detail.doctor,
      });
      toast.success("Invoice PDF downloaded.");
    } catch (err: any) {
      toast.error(err?.message || "Could not generate the invoice PDF.");
    } finally {
      setPdfBusy(false);
    }
  }

  const appt = detail?.appointment;
  const payment = detail?.payment;
  const bookingRef = payment?.bookingRef || ref;
  const paid = payment?.status === "Paid";

  return (
    <div className="mesh-hero border-b border-line">
      <div className="container-page py-12 sm:py-14">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <motion.div
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 ring-8 ring-emerald-500/10 dark:text-emerald-300"
            >
              <CheckCircle2 className="h-10 w-10" />
            </motion.div>
            <motion.h1
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.08 }}
              className="mt-5 text-2xl font-extrabold tracking-tight text-fg sm:text-[2rem]"
            >
              Payment successful — your slot is confirmed!
            </motion.h1>
            <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-muted">
              {appt
                ? `Your consultation with ${appt.doctorName} on ${formatDate(appt.date, { weekday: "long", day: "numeric", month: "long" })} at ${formatTime(appt.startTime)} is confirmed.`
                : "Your payment has been processed. A confirmation is recorded on your CareSync account."}
              {bookingRef ? (
                <>
                  {" "}
                  Booking reference <strong className="font-bold text-fg">{bookingRef}</strong>.
                </>
              ) : null}
            </p>
          </div>

          {loading ? (
            <div className="mt-8 space-y-4">
              <div className="skeleton h-40 rounded-3xl" />
              <div className="skeleton h-28 rounded-3xl" />
            </div>
          ) : error && appointmentId ? (
            <div className="mt-8 space-y-4">
              <Notice tone="warn" icon={<Receipt className="h-4 w-4" />}>
                {error} Your payment reference is <strong>{bookingRef || "unavailable"}</strong>. You can view the booking
                and receipt from your dashboard.
              </Notice>
            </div>
          ) : detail && appt ? (
            <div className="mt-8 space-y-5">
              {!paid && (
                <Notice tone="warn" icon={<Clock className="h-4 w-4" />}>
                  <strong>Payment confirmation is still pending for this booking.</strong> If you just completed checkout,
                  refresh this page in a moment. You can also check the latest status in your dashboard.
                </Notice>
              )}

              <Panel>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Avatar src={appt.doctorImage} name={appt.doctorName} size={56} className="rounded-2xl" />
                    <div className="min-w-0">
                      <h2 className="text-[16px] font-bold text-fg">{appt.doctorName}</h2>
                      <p className="text-[12.5px] font-semibold text-primary-strong dark:text-primary">
                        {detail.doctor?.qualifications || appt.department}
                      </p>
                      <p className="text-[12px] text-muted">
                        {appt.clinicName}
                        {detail.doctor?.location ? `, ${detail.doctor.location}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status={appt.status} />
                    <StatusBadge status={appt.paymentStatus} />
                  </div>
                </div>

                <div className="mt-5 grid gap-4 rounded-2xl border border-line bg-bg p-4 sm:grid-cols-2 lg:grid-cols-4">
                  <KeyValue
                    label="Date"
                    value={
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-primary" />
                        {formatDate(appt.date, { weekday: "short", day: "numeric", month: "short" })}
                      </span>
                    }
                  />
                  <KeyValue label="Time" value={`${formatTime(appt.startTime)} – ${formatTime(appt.endTime)}`} />
                  <KeyValue
                    label="Mode"
                    value={
                      <span className="inline-flex items-center gap-1.5">
                        {appt.mode === "Online" ? <Video className="h-3.5 w-3.5 text-primary" /> : <MapPin className="h-3.5 w-3.5 text-primary" />}
                        {appt.mode}
                      </span>
                    }
                  />
                  <KeyValue label="Amount paid" value={formatCurrency(payment?.amount ?? appt.fee)} />
                </div>
              </Panel>

              <Panel title="Payment receipt" description="Keep this for your records — the full PDF invoice includes clinic and billing details.">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <KeyValue label="Booking reference" value={bookingRef || "—"} />
                  <KeyValue label="Transaction ID" value={payment?.transactionId || appt.transactionId || "—"} />
                  <KeyValue label="Payment status" value={<StatusBadge status={payment?.status || appt.paymentStatus} />} />
                  <KeyValue label="Payment method" value={payment ? gatewayLabel(payment.gateway) : gatewayLabel(appt.paymentGateway)} />
                  <KeyValue
                    label="Card / bank"
                    value={[payment?.cardType, payment?.bankName].filter(Boolean).join(" · ") || "—"}
                  />
                  <KeyValue label="Paid on" value={payment?.paidAt ? formatDateTime(payment.paidAt) : "—"} />
                </div>
                {detail.payment && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                    <Button onClick={downloadInvoice} loading={pdfBusy}>
                      <Download className="h-4 w-4" /> Download invoice PDF
                    </Button>
                  </div>
                )}
              </Panel>
            </div>
          ) : null}

          {/* Next steps */}
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: <CalendarDays className="h-4 w-4" />,
                title: "1 · Prepare for your visit",
                text:
                  appt?.mode === "Online"
                    ? "You will receive joining instructions from the clinic. Keep your phone nearby and join a few minutes early."
                    : "Arrive at the chamber 10–15 minutes before your slot and carry your reports and current medicines.",
              },
              {
                icon: <FileText className="h-4 w-4" />,
                title: "2 · Attend the consultation",
                text: "The specialist reviews your symptoms, marks attendance and updates the consultation status from Confirmed to In-Progress and then Completed.",
              },
              {
                icon: <ShieldCheck className="h-4 w-4" />,
                title: "3 · Get notes & prescription",
                text: "After the visit, your digital prescription and consultation notes appear in My Appointments — downloadable as a PDF anytime.",
              },
            ].map((item) => (
              <div key={item.title} className="card p-4">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary-soft text-primary-strong dark:text-primary">
                  {item.icon}
                </span>
                <h3 className="mt-3 text-[13.5px] font-bold text-fg">{item.title}</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{item.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            <Link href="/dashboard/patient?tab=appointments" className={buttonClass("primary", "lg")}>
              <ArrowRight className="h-4 w-4" /> Go to my appointments
            </Link>
            <Link href="/doctors" className={buttonClass("secondary", "lg")}>
              <Search className="h-4 w-4" /> Find another specialist
            </Link>
          </div>

          <p className="mt-6 flex items-center justify-center gap-2 text-center text-[12px] text-muted">
            <Headphones className="h-3.5 w-3.5" /> Need help with this booking? Call our hotline +880 9612 345 678 or{" "}
            <Link href="/contact" className="font-bold text-primary-strong underline dark:text-primary">
              contact support
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------- fail */

const FAIL_REASONS: Record<string, string> = {
  unknown_reference: "We could not match this payment reference to a booking.",
  validation_failed: "The payment gateway could not validate this transaction.",
};

function ResultActions() {
  return (
    <div className="mt-8 flex flex-wrap justify-center gap-2.5">
      <Link href="/doctors" className={buttonClass("primary", "lg")}>
        <Search className="h-4 w-4" /> Book another slot
      </Link>
      <Link href="/dashboard/patient?tab=appointments" className={buttonClass("secondary", "lg")}>
        <ArrowLeft className="h-4 w-4" /> Back to my appointments
      </Link>
    </div>
  );
}

export function PaymentFailView() {
  const params = useSearchParams();
  const ref = params.get("ref") || "";
  const reasonKey = params.get("reason") || "";
  const reasonText = FAIL_REASONS[reasonKey];

  return (
    <div className="mesh-hero border-b border-line">
      <div className="container-page py-12 sm:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-rose-500/15 text-rose-600 ring-8 ring-rose-500/10 dark:text-rose-300"
          >
            <XCircle className="h-10 w-10" />
          </motion.div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-fg sm:text-[2rem]">
            Payment could not be completed
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-muted">
            {reasonText || "The payment was not successful, so your booking was not confirmed."} Don&apos;t worry — no money
            has been taken and the slot has been released back to the specialist&apos;s schedule.
            {ref ? (
              <>
                {" "}
                Reference <strong className="font-bold text-fg">{ref}</strong>.
              </>
            ) : null}
          </p>

          <div className="mt-7 text-left">
            <Panel title="What happens now?">
              <ul className="space-y-3 text-[13.5px] leading-relaxed text-muted">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  Any temporary hold your bank placed on the amount is reversed automatically — you will not be charged.
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  The slot was released, so you can pick a time again from the specialist&apos;s profile (or choose another
                  verified specialist).
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  If you see a pending debit on your statement, it will drop off within 3–5 business days depending on your
                  bank.
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  Tried more than once? Contact our support team with the reference above and we will help right away.
                </li>
              </ul>
            </Panel>
          </div>

          <ResultActions />

          <p className="mt-6 text-[12.5px] text-muted">
            Need a hand?{" "}
            <Link href="/contact" className="font-bold text-primary-strong underline dark:text-primary">
              Contact support
            </Link>{" "}
            or call +880 9612 345 678.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- cancel */

export function PaymentCancelView() {
  const params = useSearchParams();
  const ref = params.get("ref") || "";

  return (
    <div className="mesh-hero border-b border-line">
      <div className="container-page py-12 sm:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-amber-500/15 text-amber-600 ring-8 ring-amber-500/10 dark:text-amber-300"
          >
            <XCircle className="h-10 w-10" />
          </motion.div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-fg sm:text-[2rem]">Checkout cancelled</h1>
          <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-muted">
            You cancelled the payment before it completed. No amount was charged and the slot you were holding has been
            released.
            {ref ? (
              <>
                {" "}
                Reference <strong className="font-bold text-fg">{ref}</strong>.
              </>
            ) : null}
          </p>

          <div className="mt-7 text-left">
            <Panel title="Changed your mind?">
              <ul className="space-y-3 text-[13.5px] leading-relaxed text-muted">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  You can book the same specialist again from their profile — if the slot is still open, it is yours to
                  reserve.
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  Slots are held for 20 minutes during checkout. Once cancelled, the hold ends immediately.
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  If you cancelled a paid appointment from your dashboard instead, the refund is processed separately to your
                  original payment method.
                </li>
              </ul>
            </Panel>
          </div>

          <ResultActions />

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[12.5px] text-muted">
            <Badge tone="bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300">Nothing was charged</Badge>
            <Link href="/contact" className="font-bold text-primary-strong underline dark:text-primary">
              Questions? Contact support
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
