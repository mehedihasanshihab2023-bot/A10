"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Video,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, Badge, Button, EmptyState, StatusBadge } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { ErrorNote, KeyValue, Notice, Panel } from "@/components/dashboard/shell";
import { api } from "@/lib/client";
import { cn, formatCurrency, formatDate, formatTime } from "@/lib/utils";
import type { AppointmentDTO, DoctorDTO, PaymentDTO, UserDTO } from "@/types";

type PaymentDetailResponse = {
  payment: PaymentDTO;
  appointment: AppointmentDTO | null;
  patient: UserDTO | null;
  doctor: DoctorDTO | null;
};

const HOLD_MINUTES = 20;

function mmss(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function resultUrl(payment: PaymentDTO, appointmentId?: string) {
  const id = appointmentId || payment.appointment;
  const ref = encodeURIComponent(payment.bookingRef || "");
  if (payment.status === "Paid") return `/payment/success?appointment=${id}&ref=${ref}`;
  if (payment.status === "Cancelled" || payment.status === "Refunded") return `/payment/cancel?appointment=${id}&ref=${ref}`;
  if (payment.status === "Failed") return `/payment/fail?appointment=${id}&ref=${ref}`;
  return `/dashboard/patient?tab=payments`;
}

export function CheckoutView({ paymentId }: { paymentId: string }) {
  const [data, setData] = useState<PaymentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState<"success" | "fail" | "cancel" | null>(null);
  const [continuing, setContinuing] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await api<PaymentDetailResponse>(`/api/payments/${paymentId}`);
        setData(res);
        setError("");
      } catch (err: any) {
        if (!silent) setError(err?.message || "We could not load this checkout session.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [paymentId]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const isPending = Boolean(data && data.payment.status === "Pending" && data.appointment?.status === "Pending");

  useEffect(() => {
    if (!isPending) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isPending]);

  const expiresAt = useMemo(() => {
    const created = data?.appointment?.createdAt;
    if (!created) return 0;
    return new Date(created).getTime() + HOLD_MINUTES * 60 * 1000;
  }, [data?.appointment?.createdAt]);

  const remaining = expiresAt ? Math.max(0, Math.floor((expiresAt - now) / 1000)) : 0;
  const expired = Boolean(isPending && expiresAt && remaining <= 0);

  async function continueToSslcommerz() {
    const appointmentId = data?.appointment?._id;
    if (continuing || !appointmentId) return;
    setContinuing(true);
    try {
      // Always request a fresh session: old GatewayPageURLs expire quickly and
      // reusing a stale session makes SSLCommerz show a 500 error page.
      const res = await api<{ gatewayUrl?: string; redirectUrl?: string; alreadyPaid?: boolean }>("/api/payments/init", {
        method: "POST",
        body: JSON.stringify({ appointmentId }),
      });
      const target = res.gatewayUrl || res.redirectUrl;
      if (!target) throw new Error("Checkout could not be started. Please try again.");
      window.location.href = target;
    } catch (err: any) {
      toast.error(err?.message || "Could not start SSLCommerz checkout. Please try again.");
      setContinuing(false);
      await load(true);
    }
  }

  async function submit(outcome: "success" | "fail" | "cancel") {
    if (processing) return;
    setProcessing(outcome);
    try {
      const res = await api<{ redirectUrl: string }>("/api/payments/sandbox", {
        method: "POST",
        body: JSON.stringify({ paymentId, outcome }),
      });
      const messages: Record<string, string> = {
        success: "Payment successful! Redirecting to your confirmation…",
        fail: "Payment failure simulated. Redirecting…",
        cancel: "Payment cancelled. Redirecting…",
      };
      if (outcome === "success") toast.success(messages[outcome]);
      else toast.info(messages[outcome]);
      window.location.href = res.redirectUrl || "/dashboard/patient?tab=payments";
    } catch (err: any) {
      toast.error(err?.message || "Could not process this payment. Please try again.");
      setProcessing(null);
      await load(true);
    }
  }

  /* ------------------------------------------------------------- states */

  if (loading) {
    return (
      <div className="container-page py-10">
        <div className="skeleton h-6 w-40 rounded" />
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="skeleton h-[420px] rounded-3xl" />
          <div className="skeleton h-[460px] rounded-3xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="Checkout session not found"
          description={error || "This payment session does not exist or you do not have access to it."}
          action={
            <Link href="/dashboard/patient?tab=payments" className={buttonClass("primary", "md")}>
              Back to my payments
            </Link>
          }
        />
      </div>
    );
  }

  const { payment, appointment, doctor, patient } = data;

  /* Not an active sandbox session */
  if (!isPending) {
    return (
      <div className="container-page py-12">
        <div className="mx-auto max-w-xl">
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title={payment.status === "Paid" ? "This booking is already paid" : "This payment session is no longer active"}
            description={
              payment.status === "Paid"
                ? "Your payment was completed earlier. Open your confirmation to view the receipt and appointment details."
                : `This payment is marked ${payment.status}. Pending holds are released after ${HOLD_MINUTES} minutes, so the slot may have been returned to the specialist's schedule.`
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href={resultUrl(payment, appointment?._id)} className={buttonClass("primary", "md")}>
                  {payment.status === "Paid" ? "View confirmation" : "View payment status"}
                </Link>
                <Link href="/doctors" className={buttonClass("secondary", "md")}>
                  Browse specialists
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  /* Real SSLCommerz session viewed on the local page */
  if (payment.gateway !== "sandbox") {
    return (
      <div className="container-page py-12">
        <div className="mx-auto max-w-xl">
          <EmptyState
            icon={<Lock className="h-5 w-5" />}
            title="Continue to SSLCommerz"
            description="This checkout is processed securely by SSLCommerz. Click below to start a fresh SSLCommerz session and complete your payment."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  size="md"
                  loading={continuing}
                  disabled={continuing || !data?.appointment?._id}
                  onClick={() => void continueToSslcommerz()}
                >
                  Continue to SSLCommerz
                </Button>
                <Link href="/dashboard/patient?tab=payments" className={buttonClass("secondary", "md")}>
                  Back to my payments
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const urgent = remaining > 0 && remaining <= 300;
  const step = 2 as const;

  return (
    <div className="mesh-hero border-b border-line">
      <div className="container-page py-8">
        <Link
          href="/dashboard/patient?tab=appointments"
          className="inline-flex items-center gap-2 text-[13px] font-semibold text-muted transition hover:text-fg"
        >
          <ArrowLeft className="h-4 w-4" /> Back to my appointments
        </Link>

        <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-strong dark:text-primary">
              Secure checkout
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-fg sm:text-[1.9rem]">
              Confirm and pay for your consultation
            </h1>
            <p className="mt-1 max-w-2xl text-[13.5px] text-muted">
              Your slot is reserved while you complete payment. The booking is confirmed the moment payment succeeds.
            </p>
          </div>
          <div
            className={cn(
              "inline-flex w-fit items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-[13px] font-bold",
              expired
                ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : urgent
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                  : "border-line bg-surface text-fg"
            )}
          >
            <Clock className="h-4 w-4" />
            {expired ? "Slot hold expired" : `Slot held for ${mmss(remaining)}`}
          </div>
        </div>

        {/* Steps */}
        <ol className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-2 text-[12.5px] font-semibold">
          {[
            { n: 1, label: "Choose a slot" },
            { n: 2, label: "Confirm & pay" },
            { n: 3, label: "Consultation confirmed" },
          ].map((s, i) => (
            <li key={s.n} className="flex items-center gap-2">
              {i > 0 && <span className="h-px w-6 bg-line sm:w-10" />}
              <span
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-3 py-1.5",
                  s.n < step
                    ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    : s.n === step
                      ? "bg-primary text-primary-fg"
                      : "bg-surface-2 text-muted"
                )}
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-white/20 text-[11px] font-extrabold">
                  {s.n < step ? <Check className="h-3 w-3" /> : s.n}
                </span>
                {s.label}
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          {/* Order summary */}
          <div className="space-y-6">
            <Panel title="Booking summary" description={`Booking reference ${payment.bookingRef}`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <Avatar
                    src={doctor?.image || appointment?.doctorImage}
                    name={doctor?.name || appointment?.doctorName}
                    size={58}
                    className="rounded-2xl"
                  />
                  <div className="min-w-0">
                    <h2 className="text-[16px] font-bold text-fg">{doctor?.name || appointment?.doctorName}</h2>
                    <p className="text-[12.5px] font-semibold text-primary-strong dark:text-primary">
                      {doctor?.qualifications || appointment?.department}
                    </p>
                    <p className="text-[12px] text-muted">
                      {appointment?.clinicName || doctor?.clinicName}
                      {doctor?.location ? `, ${doctor.location}` : ""}
                    </p>
                  </div>
                </div>
                <Badge>{appointment?.department || doctor?.department}</Badge>
              </div>

              <div className="mt-5 grid gap-4 rounded-2xl border border-line bg-bg p-4 sm:grid-cols-2 lg:grid-cols-4">
                <KeyValue
                  label="Date"
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-primary" />
                      {appointment ? formatDate(appointment.date, { weekday: "short", day: "numeric", month: "short" }) : "—"}
                    </span>
                  }
                />
                <KeyValue
                  label="Time"
                  value={
                    appointment ? `${formatTime(appointment.startTime)} – ${formatTime(appointment.endTime)}` : "—"
                  }
                />
                <KeyValue
                  label="Mode"
                  value={
                    <span className="inline-flex items-center gap-1.5">
                      {appointment?.mode === "Online" ? <Video className="h-3.5 w-3.5 text-primary" /> : <MapPin className="h-3.5 w-3.5 text-primary" />}
                      {appointment?.mode || "—"}
                    </span>
                  }
                />
                <KeyValue label="Patient" value={patient?.name || appointment?.patientName || "—"} />
              </div>

              {appointment?.symptoms && (
                <div className="mt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Notes shared with the specialist</p>
                  <p className="mt-1.5 whitespace-pre-line rounded-xl bg-bg px-3.5 py-3 text-[13px] leading-relaxed text-fg">
                    {appointment.symptoms}
                  </p>
                </div>
              )}
            </Panel>

            <Panel title="Price details">
              <div className="space-y-2.5 text-[13.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-muted">Consultation fee ({appointment?.mode})</span>
                  <span className="font-bold text-fg">{formatCurrency(payment.amount)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">CareSync platform & booking fee</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">Free</span>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-3 text-[16px]">
                  <span className="font-bold text-fg">Total payable now</span>
                  <span className="text-xl font-extrabold text-fg">{formatCurrency(payment.amount)}</span>
                </div>
              </div>
              <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-muted">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                Paying confirms your appointment instantly. You can cancel a confirmed appointment from your dashboard; paid
                bookings are refunded to the original payment method.
              </p>
            </Panel>
          </div>

          {/* Payment panel */}
          <div className="space-y-4 lg:sticky lg:top-24">
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-line bg-bg px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-bold text-fg">Payment</h2>
                  <p className="text-[12px] text-muted">Amount due {formatCurrency(payment.amount)}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  <Lock className="h-3 w-3" /> Secure
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>CareSync Sandbox — test mode.</strong> This demo gateway simulates a payment. No real card is
                    charged and the fields below are pre-filled for convenience.
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-muted">
                    <CreditCard className="h-4 w-4" /> Card / mobile banking
                  </span>
                  <span className="flex gap-1">
                    {["VISA", "MC", "bKash"].map((b) => (
                      <span
                        key={b}
                        className="rounded-md border border-line bg-bg px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-muted"
                      >
                        {b}
                      </span>
                    ))}
                  </span>
                </div>

                <div className="space-y-3">
                  <label className="block">
                    <span className="mb-1.5 block text-[12px] font-semibold text-fg">Card number</span>
                    <input
                      readOnly
                      defaultValue="4242 4242 4242 4242"
                      aria-label="Sandbox card number"
                      className="h-11 w-full rounded-xl border border-line bg-bg px-3.5 font-mono text-[13.5px] tracking-wide text-fg outline-none"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="mb-1.5 block text-[12px] font-semibold text-fg">Expiry</span>
                      <input
                        readOnly
                        defaultValue="12/30"
                        aria-label="Sandbox card expiry"
                        className="h-11 w-full rounded-xl border border-line bg-bg px-3.5 font-mono text-[13.5px] text-fg outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[12px] font-semibold text-fg">CVC</span>
                      <input
                        readOnly
                        defaultValue="123"
                        aria-label="Sandbox card CVC"
                        className="h-11 w-full rounded-xl border border-line bg-bg px-3.5 font-mono text-[13.5px] text-fg outline-none"
                      />
                    </label>
                  </div>
                  <label className="block">
                    <span className="mb-1.5 block text-[12px] font-semibold text-fg">Cardholder name</span>
                    <input
                      readOnly
                      defaultValue={patient?.name || appointment?.patientName || "CareSync Patient"}
                      aria-label="Cardholder name"
                      className="h-11 w-full rounded-xl border border-line bg-bg px-3.5 text-[13.5px] font-semibold text-fg outline-none"
                    />
                  </label>
                </div>

                {expired ? (
                  <Notice tone="warn" icon={<Clock className="h-4 w-4" />}>
                    <strong>The {HOLD_MINUTES}-minute hold on this slot has expired.</strong> Unpaid holds are released
                    automatically, so this session can no longer be paid. Please choose a slot again from the specialist&apos;s
                    profile.
                  </Notice>
                ) : (
                  <>
                    <Button
                      size="lg"
                      className="w-full"
                      loading={processing === "success"}
                      disabled={Boolean(processing)}
                      onClick={() => submit("success")}
                    >
                      <Lock className="h-4 w-4" /> Pay {formatCurrency(payment.amount)} now
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={processing === "fail"}
                        disabled={Boolean(processing)}
                        onClick={() => submit("fail")}
                      >
                        Simulate failure
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-300"
                        loading={processing === "cancel"}
                        disabled={Boolean(processing)}
                        onClick={() => submit("cancel")}
                      >
                        Cancel payment
                      </Button>
                    </div>
                  </>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[11.5px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <StatusBadge status={payment.status} /> Payment {payment.status.toLowerCase()}
                  </span>
                  <span>{payment.gateway === "sandbox" ? "CareSync Sandbox" : "SSLCommerz"}</span>
                </div>
              </div>
            </div>

            {!expired && (
              <p className="px-1 text-center text-[11.5px] leading-relaxed text-muted">
                By paying you agree to CareSync&apos;s terms of service and cancellation policy. Need help?{" "}
                <Link href="/contact" className="font-bold text-primary-strong underline dark:text-primary">
                  Contact support
                </Link>
                .
              </p>
            )}

            {expired && (
              <div className="flex gap-2">
                <Link href={doctor?._id ? `/doctors/${doctor._id}#slots` : "/doctors"} className={buttonClass("primary", "md", "flex-1")}>
                  Choose a slot again
                </Link>
                <Link href="/dashboard/patient?tab=appointments" className={buttonClass("secondary", "md")}>
                  My appointments
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
