"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  Eye,
  FileText,
  Heart,
  LayoutDashboard,
  MapPin,
  Paperclip,
  Receipt,
  Search,
  Sparkles,
  Star,
  Stethoscope,
  Video,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  SkeletonCard,
  StatCard,
  StatusBadge,
  Textarea,
} from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import {
  ActionModal,
  DashboardShell,
  ErrorNote,
  KeyValue,
  Notice,
  Panel,
  useTabState,
  type DashTab,
} from "@/components/dashboard/shell";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/client";
import { downloadInvoicePdf, downloadPrescriptionPdf } from "@/lib/invoice";
import {
  cn,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatTime,
  timeToMinutes,
  todayISO,
} from "@/lib/utils";
import type { AppointmentDTO, DoctorDTO, PaymentDTO, SlotDTO, UserDTO } from "@/types";

const TABS = ["overview", "appointments", "payments", "saved"] as const;
const ACTIVE_STATUSES = ["Pending", "Confirmed", "In-Progress"];

type ApptListResponse = { appointments: AppointmentDTO[]; total: number; counts: Record<string, number> };
type PaymentListResponse = { payments: PaymentDTO[] };
type SavedItem = { savedAt?: string; doctor: DoctorDTO & { nextAvailable?: SlotDTO | null } };
type WishlistResponse = { items: SavedItem[] };
type DetailResponse = {
  appointment: AppointmentDTO;
  payment: PaymentDTO | null;
  patient: UserDTO | null;
  doctor: Partial<DoctorDTO> | null;
};
type PaymentDetailResponse = {
  payment: PaymentDTO;
  appointment: AppointmentDTO | null;
  patient: UserDTO | null;
  doctor: DoctorDTO | null;
};

type ApptFilter = "upcoming" | "completed" | "cancelled" | "all";

const APPT_FILTERS: { id: ApptFilter; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
  { id: "all", label: "All bookings" },
];

function sortBySchedule(a: AppointmentDTO, b: AppointmentDTO, dir: 1 | -1 = 1) {
  if (a.date !== b.date) return a.date < b.date ? -dir : dir;
  return (timeToMinutes(a.startTime) - timeToMinutes(b.startTime)) * dir;
}

function gatewayName(gateway?: string) {
  if (gateway === "sslcommerz") return "SSLCommerz";
  if (gateway === "stripe") return "Stripe";
  return "CareSync Sandbox";
}

export function PatientDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useTabState(TABS, "overview");

  const [appointments, setAppointments] = useState<AppointmentDTO[]>([]);
  const [payments, setPayments] = useState<PaymentDTO[]>([]);
  const [saved, setSaved] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [apptFilter, setApptFilter] = useState<ApptFilter>("upcoming");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<AppointmentDTO | null>(null);

  const [reviewTarget, setReviewTarget] = useState<AppointmentDTO | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [a, p, w] = await Promise.all([
        api<ApptListResponse>("/api/appointments?limit=100"),
        api<PaymentListResponse>("/api/payments"),
        api<WishlistResponse>("/api/wishlist"),
      ]);
      setAppointments(a.appointments || []);
      setPayments(p.payments || []);
      setSaved(w.items || []);
      setLoadError("");
    } catch (err: any) {
      if (!silent) setLoadError(err?.message || "We could not load your dashboard right now.");
      else toast.error(err?.message || "Could not refresh your dashboard.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const upcoming = useMemo(
    () => appointments.filter((a) => ACTIVE_STATUSES.includes(a.status)).sort((a, b) => sortBySchedule(a, b, 1)),
    [appointments]
  );
  const awaitingPayment = useMemo(
    () => upcoming.filter((a) => a.status === "Pending" && a.paymentStatus !== "Paid"),
    [upcoming]
  );
  const confirmedUpcoming = useMemo(
    () => upcoming.filter((a) => a.status !== "Pending" || a.paymentStatus === "Paid"),
    [upcoming]
  );
  const nextUpcoming = confirmedUpcoming[0] || upcoming[0] || null;
  const completedVisits = useMemo(() => appointments.filter((a) => a.status === "Completed"), [appointments]);
  const totalPaid = useMemo(
    () => payments.filter((p) => p.status === "Paid").reduce((sum, p) => sum + Number(p.amount || 0), 0),
    [payments]
  );

  const filteredAppointments = useMemo(() => {
    switch (apptFilter) {
      case "upcoming":
        return upcoming;
      case "completed":
        return appointments.filter((a) => a.status === "Completed").sort((a, b) => sortBySchedule(a, b, -1));
      case "cancelled":
        return appointments.filter((a) => a.status === "Cancelled").sort((a, b) => sortBySchedule(a, b, -1));
      default:
        return [...appointments].sort((a, b) => sortBySchedule(a, b, -1));
    }
  }, [appointments, apptFilter, upcoming]);

  /* ------------------------------------------------------------- actions */

  async function payNow(appt: AppointmentDTO) {
    setBusyKey(`pay:${appt._id}`);
    try {
      const res = await api<{ gatewayUrl?: string; redirectUrl?: string; alreadyPaid?: boolean }>(
        "/api/payments/init",
        { method: "POST", body: JSON.stringify({ appointmentId: appt._id }) }
      );
      const target = res.gatewayUrl || res.redirectUrl;
      if (!target) throw new Error("Checkout could not be started. Please try again.");
      toast.success(res.alreadyPaid ? "This booking is already paid." : "Redirecting you to secure checkout…");
      if (/^https?:\/\//i.test(target)) window.location.href = target;
      else router.push(target);
    } catch (err: any) {
      toast.error(err?.message || "Could not start checkout.");
      await load(true);
    } finally {
      setBusyKey(null);
    }
  }

  async function confirmCancel(reason: string) {
    if (!cancelTarget) return;
    const res = await api<{ message: string }>(`/api/appointments/${cancelTarget._id}`, {
      method: "PATCH",
      body: JSON.stringify({ action: "cancel", reason }),
    });
    toast.success(res.message || "Appointment cancelled.");
    setCancelTarget(null);
    if (detailId === cancelTarget._id) {
      setDetailId(null);
      setDetail(null);
    }
    await load(true);
  }

  async function openDetail(id: string) {
    setDetailId(id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await api<DetailResponse>(`/api/appointments/${id}`);
      setDetail(res);
    } catch (err: any) {
      toast.error(err?.message || "Could not load appointment details.");
      setDetailId(null);
    } finally {
      setDetailLoading(false);
    }
  }

  function openReview(appt: AppointmentDTO) {
    setReviewTarget(appt);
    setReviewRating(5);
    setReviewComment("");
    setReviewError("");
  }

  async function submitReview() {
    if (!reviewTarget) return;
    setReviewBusy(true);
    setReviewError("");
    try {
      const res = await api<{ message: string }>(`/api/appointments/${reviewTarget._id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "review", rating: reviewRating, comment: reviewComment }),
      });
      toast.success(res.message || "Thank you for your feedback!");
      setReviewTarget(null);
      await load(true);
    } catch (err: any) {
      setReviewError(err?.message || "Could not submit your review.");
    } finally {
      setReviewBusy(false);
    }
  }

  async function downloadInvoice(paymentId: string) {
    setBusyKey(`pdf:${paymentId}`);
    try {
      const res = await api<PaymentDetailResponse>(`/api/payments/${paymentId}`);
      await downloadInvoicePdf({
        payment: res.payment,
        appointment: res.appointment,
        patient: res.patient,
        doctor: res.doctor,
      });
      toast.success("Invoice PDF downloaded.");
    } catch (err: any) {
      toast.error(err?.message || "Could not generate the invoice PDF.");
    } finally {
      setBusyKey(null);
    }
  }

  async function downloadPrescription(appt: AppointmentDTO) {
    setBusyKey(`rx:${appt._id}`);
    try {
      const res: DetailResponse =
        detail && detail.appointment._id === appt._id
          ? detail
          : await api<DetailResponse>(`/api/appointments/${appt._id}`);
      await downloadPrescriptionPdf({
        appointment: res.appointment,
        patient: res.patient,
        doctor: res.doctor as DoctorDTO | null,
      });
      toast.success("Prescription PDF downloaded.");
    } catch (err: any) {
      toast.error(err?.message || "Could not generate the prescription PDF.");
    } finally {
      setBusyKey(null);
    }
  }

  async function removeSaved(doctor: SavedItem["doctor"]) {
    setBusyKey(`saved:${doctor._id}`);
    try {
      const res = await api<{ saved: boolean; message: string }>("/api/wishlist", {
        method: "POST",
        body: JSON.stringify({ doctorId: doctor._id }),
      });
      toast.success(res.message || "Removed from saved specialists.");
      setSaved((prev) => prev.filter((item) => item.doctor._id !== doctor._id));
    } catch (err: any) {
      toast.error(err?.message || "Could not update your saved specialists.");
    } finally {
      setBusyKey(null);
    }
  }

  /* --------------------------------------------------------------- render */

  const tabs: DashTab[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "appointments", label: "My Appointments", icon: <CalendarDays className="h-4 w-4" />, count: appointments.length },
    { id: "payments", label: "Payments & Receipts", icon: <CreditCard className="h-4 w-4" /> },
    { id: "saved", label: "Saved Specialists", icon: <Heart className="h-4 w-4" />, count: saved.length },
  ];

  const appointmentActions = {
    onDetails: openDetail,
    onPay: payNow,
    onCancel: (a: AppointmentDTO) => setCancelTarget(a),
    onReview: openReview,
    onRx: downloadPrescription,
    busyKey,
  };

  return (
    <DashboardShell
      user={user}
      eyebrow="Patient Dashboard"
      title={user ? `Welcome back, ${user.name.split(" ")[0]}` : "Your care, organised"}
      subtitle="Track upcoming consultations, complete pending payments, download prescriptions and manage your saved specialists."
      icon={<Heart className="h-6 w-6" />}
      tabs={tabs}
      tab={tab}
      onTab={(next) => setTab(next)}
    >
      {loading ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-[116px] rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      ) : loadError ? (
        <EmptyState
          icon={<XCircle className="h-5 w-5" />}
          title="Dashboard could not be loaded"
          description={loadError}
          action={
            <Button onClick={() => load()}>
              <Sparkles className="h-4 w-4" /> Try again
            </Button>
          }
        />
      ) : (
        <>
          {/* --------------------------------------------------------- overview */}
          {tab === "overview" && (
            <div className="space-y-6">
              {awaitingPayment.length > 0 && (
                <Notice
                  tone="warn"
                  icon={<Wallet className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />}
                >
                  <strong>
                    {awaitingPayment.length} booking{awaitingPayment.length > 1 ? "s" : ""} awaiting payment.
                  </strong>{" "}
                  Complete payment to confirm your slot — unpaid holds are released automatically after 20 minutes.
                </Notice>
              )}

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Upcoming consultations"
                  value={upcoming.length}
                  detail={nextUpcoming ? `Next: ${formatDate(nextUpcoming.date)} at ${formatTime(nextUpcoming.startTime)}` : "Nothing scheduled yet"}
                  icon={<CalendarClock className="h-5 w-5" />}
                />
                <StatCard
                  label="Completed visits"
                  value={completedVisits.length}
                  detail={`${appointments.length} total bookings on CareSync`}
                  icon={<CheckCircle2 className="h-5 w-5" />}
                  tone="accent"
                />
                <StatCard
                  label="Total paid"
                  value={formatCurrency(totalPaid)}
                  detail={`${payments.filter((p) => p.status === "Paid").length} successful payments`}
                  icon={<Receipt className="h-5 w-5" />}
                  tone="amber"
                />
                <StatCard
                  label="Saved specialists"
                  value={saved.length}
                  detail="Ready for quick re-booking"
                  icon={<Heart className="h-5 w-5" />}
                  tone="rose"
                />
              </div>

              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                <Panel
                  title="Next consultation"
                  description="Everything you need for your upcoming visit."
                  action={
                    <Button size="sm" variant="secondary" onClick={() => setTab("appointments")}>
                      All appointments <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  }
                >
                  {nextUpcoming ? (
                    <div className="space-y-4">
                      <AppointmentCard appt={nextUpcoming} {...appointmentActions} />
                      {awaitingPayment
                        .filter((a) => a._id !== nextUpcoming._id)
                        .map((a) => (
                          <AppointmentCard key={a._id} appt={a} {...appointmentActions} />
                        ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={<CalendarClock className="h-5 w-5" />}
                      title="No upcoming consultations"
                      description="Find a verified specialist, pick a slot that suits you and pay securely to confirm."
                      action={
                        <Link href="/doctors" className={buttonClass("primary", "md")}>
                          <Search className="h-4 w-4" /> Find a specialist
                        </Link>
                      }
                      className="py-10"
                    />
                  )}
                </Panel>

                <div className="space-y-6">
                  <Panel title="Quick actions">
                    <div className="space-y-2.5">
                      <QuickAction
                        href="/doctors"
                        icon={<Stethoscope className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />}
                        title="Find a specialist"
                        subtitle="Browse verified doctors across 6 departments"
                      />
                      <QuickAction
                        href="/ai-assistant"
                        icon={<Bot className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />}
                        title="Ask the AI Health Assistant"
                        subtitle="Describe symptoms and get specialty guidance"
                      />
                      <button
                        type="button"
                        onClick={() => setTab("saved")}
                        className="group flex w-full items-center gap-3 rounded-xl border border-line bg-bg px-3.5 py-3 text-left transition hover:border-primary/40 hover:bg-surface"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-300">
                          <Heart className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13.5px] font-bold text-fg">Saved specialists</span>
                          <span className="block text-[12px] text-muted">
                            {saved.length > 0 ? `${saved.length} doctor${saved.length > 1 ? "s" : ""} saved for later` : "Save doctors you trust for quick booking"}
                          </span>
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
                      </button>
                      <QuickAction
                        href="/profile"
                        icon={<ClipboardList className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />}
                        title="Profile settings"
                        subtitle="Update your photo, phone number and address"
                      />
                    </div>
                  </Panel>

                  {appointments.some((a) => a.status === "Completed" && !a.reviewed) && (
                    <Panel title="Share your experience">
                      <p className="text-[13px] leading-relaxed text-muted">
                        You have completed consultations waiting for a rating. Honest feedback helps other patients choose
                        the right specialist.
                      </p>
                      <Button size="sm" variant="soft" className="mt-3" onClick={() => setTab("appointments")}>
                        <Star className="h-4 w-4" /> Rate a visit
                      </Button>
                    </Panel>
                  )}
                </div>
              </div>

              {appointments.length > 0 && (
                <Panel
                  title="Recent bookings"
                  description="Your latest consultation activity."
                  action={
                    <Button size="sm" variant="ghost" onClick={() => setTab("appointments")}>
                      View all <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  }
                >
                  <div className="divide-line">
                    {[...appointments]
                      .sort((a, b) => sortBySchedule(a, b, -1))
                      .slice(0, 4)
                      .map((a) => (
                        <div key={a._id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                          <Avatar src={a.doctorImage} name={a.doctorName} size={38} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-bold text-fg">{a.doctorName}</p>
                            <p className="text-[12px] text-muted">
                              {a.department} · {formatDate(a.date)} at {formatTime(a.startTime)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge status={a.status} />
                            <Button size="sm" variant="ghost" onClick={() => openDetail(a._id)}>
                              <Eye className="h-3.5 w-3.5" /> Details
                            </Button>
                          </div>
                        </div>
                      ))}
                  </div>
                </Panel>
              )}
            </div>
          )}

          {/* ----------------------------------------------------- appointments */}
          {tab === "appointments" && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5 w-fit">
                  {APPT_FILTERS.map((f) => {
                    const count =
                      f.id === "upcoming"
                        ? upcoming.length
                        : f.id === "completed"
                          ? appointments.filter((a) => a.status === "Completed").length
                          : f.id === "cancelled"
                            ? appointments.filter((a) => a.status === "Cancelled").length
                            : appointments.length;
                    return (
                      <button
                        key={f.id}
                        onClick={() => setApptFilter(f.id)}
                        className={cn(
                          "rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition",
                          apptFilter === f.id
                            ? "bg-primary text-primary-fg shadow-sm"
                            : "text-muted hover:bg-surface-2 hover:text-fg"
                        )}
                      >
                        {f.label} <span className="opacity-70">({count})</span>
                      </button>
                    );
                  })}
                </div>
                <Link href="/doctors" className={buttonClass("primary", "sm")}>
                  <Search className="h-4 w-4" /> Book new consultation
                </Link>
              </div>

              {filteredAppointments.length === 0 ? (
                <EmptyState
                  icon={<CalendarDays className="h-5 w-5" />}
                  title={
                    apptFilter === "upcoming"
                      ? "No upcoming consultations"
                      : apptFilter === "completed"
                        ? "No completed consultations yet"
                        : apptFilter === "cancelled"
                          ? "No cancelled bookings"
                          : "No bookings yet"
                  }
                  description={
                    apptFilter === "upcoming"
                      ? "When you book a specialist, your confirmed and pending appointments will appear here."
                      : "Once you book and consult with a specialist, the full history will be listed here."
                  }
                  action={
                    <Link href="/doctors" className={buttonClass("primary", "md")}>
                      <Search className="h-4 w-4" /> Find a specialist
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-3.5">
                  {filteredAppointments.map((a) => (
                    <AppointmentCard key={a._id} appt={a} {...appointmentActions} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* --------------------------------------------------------- payments */}
          {tab === "payments" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Total paid" value={formatCurrency(totalPaid)} detail="Across successful payments" icon={<Wallet className="h-5 w-5" />} />
                <StatCard
                  label="Refunded"
                  value={formatCurrency(payments.filter((p) => p.status === "Refunded").reduce((s, p) => s + Number(p.amount || 0), 0))}
                  detail="Cancelled paid appointments are refunded to source"
                  icon={<Receipt className="h-5 w-5" />}
                  tone="accent"
                />
                <StatCard label="Transactions" value={payments.length} detail="Download any receipt as a PDF invoice" icon={<CreditCard className="h-5 w-5" />} tone="amber" />
              </div>

              <Panel
                title="Payment history"
                description="Every transaction on your account with downloadable PDF receipts."
                bodyClassName="p-0 sm:p-0"
              >
                {payments.length === 0 ? (
                  <EmptyState
                    icon={<CreditCard className="h-5 w-5" />}
                    title="No payments yet"
                    description="Once you book a consultation and complete checkout, your receipts will be available here."
                    action={
                      <Link href="/doctors" className={buttonClass("primary", "md")}>
                        <Search className="h-4 w-4" /> Find a specialist
                      </Link>
                    }
                    className="m-5 border-0 sm:m-6"
                  />
                ) : (
                  <div className="divide-line">
                    {payments.map((p) => {
                      const info = p.appointmentInfo;
                      const linkedAppt = appointments.find((a) => a._id === p.appointment);
                      const canComplete =
                        p.status === "Pending" && linkedAppt && linkedAppt.status === "Pending" && linkedAppt.paymentStatus === "Unpaid";
                      return (
                        <div
                          key={p._id}
                          className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_auto] sm:items-center sm:px-6"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-bold text-fg">{p.bookingRef}</p>
                            <p className="mt-0.5 text-[12px] text-muted">
                              {gatewayName(p.gateway)} · {formatDateTime(p.createdAt)}
                            </p>
                            {p.transactionId && (
                              <p className="mt-0.5 truncate text-[11.5px] text-muted">Txn: {p.transactionId}</p>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-semibold text-fg">
                              {info?.doctorName || linkedAppt?.doctorName || "Consultation"}
                            </p>
                            <p className="mt-0.5 text-[12px] text-muted">
                              {info?.department || linkedAppt?.department || "Specialist care"}
                              {info?.date ? ` · ${formatDate(info.date)}` : ""}
                              {info?.startTime ? ` at ${formatTime(info.startTime)}` : ""}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                            <span className="text-[15px] font-extrabold text-fg">{formatCurrency(p.amount)}</span>
                            <StatusBadge status={p.status} />
                            {canComplete && (
                              <Button size="sm" onClick={() => payNow(linkedAppt)} loading={busyKey === `pay:${linkedAppt._id}`}>
                                <Wallet className="h-3.5 w-3.5" /> Pay now
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => downloadInvoice(p._id)}
                              loading={busyKey === `pdf:${p._id}`}
                            >
                              <Download className="h-3.5 w-3.5" /> Receipt PDF
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Panel>
            </div>
          )}

          {/* ------------------------------------------------------------ saved */}
          {tab === "saved" && (
            <div className="space-y-5">
              {saved.length === 0 ? (
                <EmptyState
                  icon={<Heart className="h-5 w-5" />}
                  title="No saved specialists yet"
                  description="Tap the heart on any specialist profile to save them here for quick re-booking."
                  action={
                    <Link href="/doctors" className={buttonClass("primary", "md")}>
                      <Search className="h-4 w-4" /> Browse specialists
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {saved.map(({ doctor }) => (
                    <article key={doctor._id} className="card card-lift flex flex-col p-5">
                      <div className="flex items-start gap-3.5">
                        <Avatar src={doctor.image} name={doctor.name} size={56} className="rounded-2xl" />
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[15px] font-bold text-fg">{doctor.name}</h3>
                          <p className="mt-0.5 truncate text-[12.5px] font-semibold text-primary-strong dark:text-primary">
                            {doctor.specialty || doctor.department}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <Badge>{doctor.department}</Badge>
                            <span className="text-[12px] font-semibold text-muted">
                              {formatCurrency(doctor.fee)} · ★ {Number(doctor.rating || 0).toFixed(1)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-muted">
                        {doctor.clinicName}
                        {doctor.location ? `, ${doctor.location}` : ""}
                      </p>
                      <div className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {doctor.nextAvailable
                          ? `Next available: ${formatDate(doctor.nextAvailable.date, { weekday: "short", day: "numeric", month: "short" })} at ${formatTime(doctor.nextAvailable.startTime)}`
                          : "No open slots right now"}
                      </div>
                      <div className="mt-4 flex gap-2 border-t border-line pt-4">
                        <Link href={`/doctors/${doctor._id}`} className={buttonClass("primary", "sm", "flex-1")}>
                          Book now <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => removeSaved(doctor)}
                          loading={busyKey === `saved:${doctor._id}`}
                        >
                          Remove
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ------------------------------------------------------ detail modal */}
      <Modal
        open={Boolean(detailId)}
        onClose={() => {
          setDetailId(null);
          setDetail(null);
        }}
        title="Appointment details"
        description={detail ? `${detail.appointment.doctorName} · ${detail.appointment.department}` : "Loading your booking…"}
        wide
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            {detail?.appointment.prescription && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadPrescription(detail.appointment)}
                loading={busyKey === `rx:${detail.appointment._id}`}
              >
                <FileText className="h-3.5 w-3.5" /> Prescription PDF
              </Button>
            )}
            {detail?.payment && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadInvoice(detail.payment!._id)}
                loading={busyKey === `pdf:${detail.payment!._id}`}
              >
                <Download className="h-3.5 w-3.5" /> Invoice PDF
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                setDetailId(null);
                setDetail(null);
              }}
            >
              Close
            </Button>
          </div>
        }
      >
        {detailLoading || !detail ? (
          <div className="space-y-3 py-2">
            <div className="skeleton h-16 rounded-2xl" />
            <div className="skeleton h-24 rounded-2xl" />
            <div className="skeleton h-24 rounded-2xl" />
          </div>
        ) : (
          <AppointmentDetailBody
            detail={detail}
            onCancel={(a) => setCancelTarget(a)}
            onPay={payNow}
            onReview={openReview}
            busyKey={busyKey}
          />
        )}
      </Modal>

      {/* ------------------------------------------------------ cancel modal */}
      <ActionModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel this appointment?"
        description={
          cancelTarget
            ? `${cancelTarget.doctorName} · ${formatDate(cancelTarget.date)} at ${formatTime(cancelTarget.startTime)}`
            : undefined
        }
        confirmLabel="Yes, cancel appointment"
        reasonLabel="Reason for cancelling"
        reasonPlaceholder="e.g. Schedule conflict, feeling better, found another specialist…"
        onConfirm={confirmCancel}
      >
        {cancelTarget && (
          <Notice tone={cancelTarget.paymentStatus === "Paid" ? "info" : "warn"}>
            {cancelTarget.paymentStatus === "Paid"
              ? `You paid ${formatCurrency(cancelTarget.fee)} for this consultation. Cancelling releases the slot and initiates a refund to your original payment method.`
              : "This booking has not been paid yet. Cancelling releases the held slot immediately so another patient can book it."}
          </Notice>
        )}
      </ActionModal>

      {/* ------------------------------------------------------ review modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => {
          if (!reviewBusy) setReviewTarget(null);
        }}
        title="Rate your consultation"
        description={reviewTarget ? `${reviewTarget.doctorName} · ${formatDate(reviewTarget.date)}` : undefined}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setReviewTarget(null)} disabled={reviewBusy}>
              Not now
            </Button>
            <Button onClick={submitReview} loading={reviewBusy}>
              <Star className="h-4 w-4" /> Submit review
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-[13px] font-semibold text-fg">
              How was your experience? <span className="text-rose-500">*</span>
            </p>
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={reviewRating === n}
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                  onClick={() => setReviewRating(n)}
                  className="rounded-lg p-1 transition hover:scale-110"
                >
                  <Star
                    className={cn("h-7 w-7", n <= reviewRating ? "fill-amber-400 text-amber-400" : "text-line")}
                  />
                </button>
              ))}
              <span className="ml-2 text-[13px] font-bold text-muted">
                {["", "Poor", "Fair", "Good", "Very good", "Excellent"][reviewRating]}
              </span>
            </div>
          </div>
          <Field label="Your review" hint="Optional">
            <Textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="What went well? Was the doctor clear about your diagnosis and treatment plan?"
              maxLength={800}
              className="min-h-[100px]"
            />
          </Field>
          {reviewError && <ErrorNote message={reviewError} />}
        </div>
      </Modal>
    </DashboardShell>
  );
}

/* ------------------------------------------------------------- subcomponents */

function QuickAction({
  href,
  icon,
  title,
  subtitle,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-xl border border-line bg-bg px-3.5 py-3 transition hover:border-primary/40 hover:bg-surface"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-strong dark:text-primary">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold text-fg">{title}</span>
        <span className="block text-[12px] text-muted">{subtitle}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
    </Link>
  );
}

function AppointmentCard({
  appt,
  onDetails,
  onPay,
  onCancel,
  onReview,
  onRx,
  busyKey,
}: {
  appt: AppointmentDTO;
  onDetails: (id: string) => void;
  onPay: (a: AppointmentDTO) => void;
  onCancel: (a: AppointmentDTO) => void;
  onReview: (a: AppointmentDTO) => void;
  onRx: (a: AppointmentDTO) => void;
  busyKey: string | null;
}) {
  const d = new Date(`${appt.date}T00:00:00`);
  const day = Number.isNaN(d.getTime()) ? "--" : d.getDate();
  const month = Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { month: "short" });
  const canCancel = appt.status === "Pending" || appt.status === "Confirmed";
  const canPay = appt.status === "Pending" && appt.paymentStatus !== "Paid";
  const canReview = appt.status === "Completed" && !appt.reviewed;

  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary">
          <span className="text-[10px] font-bold uppercase tracking-wider">{month}</span>
          <span className="text-xl font-extrabold leading-none">{day}</span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-bold text-fg">{appt.doctorName}</h3>
            <StatusBadge status={appt.status} />
            <StatusBadge status={appt.paymentStatus} />
          </div>
          <p className="mt-0.5 text-[12.5px] font-semibold text-primary-strong dark:text-primary">
            {appt.department} · {appt.clinicName}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              {formatDate(appt.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {formatTime(appt.startTime)} – {formatTime(appt.endTime)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              {appt.mode === "Online" ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
              {appt.mode}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5" />
              {formatCurrency(appt.fee)}
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {appt.prescription && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-2 py-1 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                <FileText className="h-3.5 w-3.5" /> Prescription issued
              </span>
            )}
            {canPay && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/12 px-2 py-1 text-[11.5px] font-semibold text-amber-700 dark:text-amber-300">
                <Clock className="h-3.5 w-3.5" /> Awaiting payment — slot held for 20 minutes
              </span>
            )}
          </div>
          {appt.symptoms && (
            <p className="mt-2.5 line-clamp-2 rounded-xl bg-bg px-3 py-2 text-[12.5px] leading-relaxed text-muted">
              <span className="font-semibold text-fg">Symptoms: </span>
              {appt.symptoms}
            </p>
          )}
          {appt.status === "Cancelled" && appt.cancellationReason && (
            <p className="mt-2 text-[12px] text-muted">
              <span className="font-semibold text-fg">Cancellation note: </span>
              {appt.cancellationReason}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
          {canPay && (
            <Button size="sm" onClick={() => onPay(appt)} loading={busyKey === `pay:${appt._id}`}>
              <Wallet className="h-3.5 w-3.5" /> Pay now
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => onDetails(appt._id)}>
            <Eye className="h-3.5 w-3.5" /> Details
          </Button>
          {appt.prescription && (
            <Button
              size="sm"
              variant="soft"
              onClick={() => onRx(appt)}
              loading={busyKey === `rx:${appt._id}`}
            >
              <Download className="h-3.5 w-3.5" /> Prescription
            </Button>
          )}
          {canReview && (
            <Button size="sm" variant="soft" onClick={() => onReview(appt)}>
              <Star className="h-3.5 w-3.5" /> Rate visit
            </Button>
          )}
          {canCancel && (
            <Button
              size="sm"
              variant="ghost"
              className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-300 dark:hover:text-rose-200"
              onClick={() => onCancel(appt)}
            >
              <XCircle className="h-3.5 w-3.5" /> Cancel
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

function AppointmentDetailBody({
  detail,
  onCancel,
  onPay,
  onReview,
  busyKey,
}: {
  detail: DetailResponse;
  onCancel: (a: AppointmentDTO) => void;
  onPay: (a: AppointmentDTO) => void;
  onReview: (a: AppointmentDTO) => void;
  busyKey: string | null;
}) {
  const { appointment: appt, payment, doctor } = detail;
  const rx = appt.prescription;
  const canCancel = appt.status === "Pending" || appt.status === "Confirmed";
  const canPay = appt.status === "Pending" && appt.paymentStatus !== "Paid";
  const canReview = appt.status === "Completed" && !appt.reviewed;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-line bg-bg p-4">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={doctor?.image || appt.doctorImage} name={appt.doctorName} size={48} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-fg">{appt.doctorName}</p>
            <p className="truncate text-[12.5px] font-semibold text-primary-strong dark:text-primary">
              {doctor?.qualifications || appt.department}
            </p>
            <p className="truncate text-[12px] text-muted">
              {appt.clinicName}
              {doctor?.location ? `, ${doctor.location}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={appt.status} />
          <StatusBadge status={appt.paymentStatus} />
          {appt.attendance && appt.attendance !== "Pending" && <StatusBadge status={appt.attendance} />}
        </div>
      </div>

      <div className="grid gap-4 rounded-2xl border border-line p-4 sm:grid-cols-2 lg:grid-cols-3">
        <KeyValue label="Date" value={formatDateLongSafe(appt.date)} />
        <KeyValue label="Time" value={`${formatTime(appt.startTime)} – ${formatTime(appt.endTime)}`} />
        <KeyValue label="Mode" value={appt.mode} />
        <KeyValue label="Consultation fee" value={formatCurrency(appt.fee)} />
        <KeyValue label="Booking reference" value={payment?.bookingRef || "—"} />
        <KeyValue label="Transaction ID" value={payment?.transactionId || "—"} />
        <KeyValue label="Booked on" value={formatDateTime(appt.createdAt)} />
        <KeyValue label="Payment method" value={payment ? gatewayName(payment.gateway) : "—"} />
        <KeyValue
          label="Paid on"
          value={payment?.paidAt ? formatDateTime(payment.paidAt) : "—"}
        />
      </div>

      {appt.symptoms && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Symptoms shared with the doctor</p>
          <p className="mt-1.5 whitespace-pre-line rounded-xl bg-bg px-4 py-3 text-[13.5px] leading-relaxed text-fg">
            {appt.symptoms}
          </p>
        </div>
      )}

      {appt.cancellationReason && (
        <Notice tone="warn">
          <strong>Cancellation note: </strong>
          {appt.cancellationReason}
        </Notice>
      )}

      {appt.consultationNotes && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Doctor&apos;s consultation notes</p>
          <p className="mt-1.5 whitespace-pre-line rounded-xl bg-bg px-4 py-3 text-[13.5px] leading-relaxed text-fg">
            {appt.consultationNotes}
          </p>
        </div>
      )}

      {appt.notesAttachment && (
        <a
          href={appt.notesAttachment.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13px] font-semibold text-primary-strong transition hover:border-primary/40 dark:text-primary"
        >
          <Paperclip className="h-4 w-4" /> {appt.notesAttachment.name || "View attachment"}
        </a>
      )}

      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Digital prescription</p>
        {rx ? (
          <div className="mt-2 space-y-4 rounded-2xl border border-line p-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Diagnosis</p>
              <p className="mt-1 text-[14.5px] font-bold text-fg">{rx.diagnosis}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line text-[11px] font-bold uppercase tracking-wider text-muted">
                    <th className="py-2 pr-3">Medicine</th>
                    <th className="py-2 pr-3">Dosage</th>
                    <th className="py-2 pr-3">Frequency</th>
                    <th className="py-2 pr-3">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {rx.medicines.map((m, i) => (
                    <tr key={`${m.name}-${i}`} className="border-b border-line/70 last:border-0">
                      <td className="py-2.5 pr-3 align-top">
                        <span className="font-bold text-fg">{m.name}</span>
                        {m.instructions && (
                          <span className="mt-0.5 block text-[12px] text-muted">{m.instructions}</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 align-top text-muted">{m.dosage || "—"}</td>
                      <td className="py-2.5 pr-3 align-top text-muted">{m.frequency || "—"}</td>
                      <td className="py-2.5 pr-3 align-top text-muted">{m.duration || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rx.advice && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Advice</p>
                <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-fg">{rx.advice}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-[12.5px] text-muted">
              {rx.issuedAt && (
                <span>
                  Issued: <strong className="text-fg">{formatDateTime(rx.issuedAt)}</strong>
                </span>
              )}
              {rx.followUpDate && (
                <span>
                  Follow-up: <strong className="text-fg">{formatDate(rx.followUpDate, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</strong>
                </span>
              )}
            </div>
          </div>
        ) : (
          <p className="mt-2 rounded-xl border border-dashed border-line px-4 py-5 text-center text-[13px] text-muted">
            {appt.status === "Completed"
              ? "No prescription was issued for this consultation."
              : "Your prescription will appear here after your consultation."}
          </p>
        )}
      </div>

      {(canPay || canReview || canCancel) && (
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          {canPay && (
            <Button size="sm" onClick={() => onPay(appt)} loading={busyKey === `pay:${appt._id}`}>
              <Wallet className="h-3.5 w-3.5" /> Pay now
            </Button>
          )}
          {canReview && (
            <Button size="sm" onClick={() => onReview(appt)}>
              <Star className="h-3.5 w-3.5" /> Rate this visit
            </Button>
          )}
          {canCancel && (
            <Button
              size="sm"
              variant="ghost"
              className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-300"
              onClick={() => onCancel(appt)}
            >
              <XCircle className="h-3.5 w-3.5" /> Cancel appointment
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function formatDateLongSafe(date?: string) {
  if (!date) return "—";
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
