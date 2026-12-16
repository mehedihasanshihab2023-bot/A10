"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  BriefcaseMedical,
  CalendarClock,
  CheckCircle2,
  Clock,
  GraduationCap,
  Heart,
  Languages,
  MapPin,
  MessageSquareText,
  ShieldCheck,
  Stethoscope,
  Video,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, Badge, Button, EmptyState, Field, Textarea } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { StarRating } from "@/components/stars";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/client";
import { cn, formatCurrency, formatDate, formatTime, relativeDayLabel } from "@/lib/utils";
import type { DoctorDTO, ReviewDTO, SlotDTO } from "@/types";

type DetailResponse = {
  doctor: DoctorDTO;
  slots: SlotDTO[];
  reviews: ReviewDTO[];
  saved: boolean;
  ratingSummary: { average: number; count: number };
};

export function DoctorDetailView() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const router = useRouter();
  const { user } = useAuth();

  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [booking, setBooking] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (!silent) setLoading(true);
      try {
        const res = await api<DetailResponse>(`/api/doctors/${id}`);
        setData(res);
        setError("");
        setSelectedSlotId("");
        setSelectedDate((prev) => {
          const dates = Array.from(new Set(res.slots.map((s) => s.date)));
          if (dates.length === 0) return "";
          return prev && dates.includes(prev) ? prev : dates[0];
        });
      } catch (err: any) {
        if (!silent) setError(err.message || "Could not load this specialist.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<string, SlotDTO[]>();
    for (const slot of data?.slots || []) {
      if (!map.has(slot.date)) map.set(slot.date, []);
      map.get(slot.date)!.push(slot);
    }
    return Array.from(map.entries());
  }, [data?.slots]);

  const slotsForDate = grouped.find(([date]) => date === selectedDate)?.[1] || [];
  const selectedSlot = (data?.slots || []).find((s) => s._id === selectedSlotId) || null;

  async function toggleSave() {
    if (!data) return;
    if (!user) {
      toast.info("Sign in as a patient to save specialists for quick booking.");
      router.push(`/login?next=/doctors/${id}`);
      return;
    }
    if (user.role !== "patient") {
      toast.error("Only patient accounts can save specialists.");
      return;
    }
    setSaving(true);
    try {
      const res = await api<{ saved: boolean; message: string }>("/api/wishlist", {
        method: "POST",
        body: JSON.stringify({ doctorId: data.doctor._id }),
      });
      setData({ ...data, saved: res.saved });
      toast.success(res.message);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function book() {
    if (!selectedSlot) {
      toast.error("Please choose an available time slot first.");
      return;
    }
    if (!user) {
      toast.info("Sign in as a patient to book this consultation.");
      router.push(`/login?next=/doctors/${id}`);
      return;
    }
    if (user.role !== "patient") {
      toast.error("Only patient accounts can book consultations.");
      return;
    }
    setBooking(true);
    try {
      const created = await api<{ appointment: { _id: string }; message: string }>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({ slotId: selectedSlot._id, symptoms }),
      });
      const pay = await api<{ gatewayUrl: string; alreadyPaid?: boolean }>("/api/payments/init", {
        method: "POST",
        body: JSON.stringify({ appointmentId: created.appointment._id }),
      });
      toast.success("Slot reserved! Redirecting you to secure checkout…");
      if (/^https?:\/\//i.test(pay.gatewayUrl)) window.location.href = pay.gatewayUrl;
      else router.push(pay.gatewayUrl);
    } catch (err: any) {
      toast.error(err.message || "Could not reserve this slot.");
      if ([400, 404, 409].includes(err.status)) {
        await load(true);
      }
    } finally {
      setBooking(false);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-10">
        <div className="skeleton h-5 w-36 rounded" />
        <div className="card mt-5 space-y-5 p-6">
          <div className="flex gap-5">
            <div className="skeleton h-24 w-24 rounded-3xl" />
            <div className="flex-1 space-y-3">
              <div className="skeleton h-6 w-1/3 rounded" />
              <div className="skeleton h-4 w-1/4 rounded" />
              <div className="skeleton h-4 w-1/2 rounded" />
            </div>
          </div>
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_400px]">
          <div className="skeleton h-80 rounded-3xl" />
          <div className="skeleton h-96 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<Stethoscope className="h-5 w-5" />}
          title="Specialist not found"
          description={error || "This profile may have been removed or is not yet verified."}
          action={
            <Link href="/doctors" className={buttonClass("primary", "md")}>
              Browse all specialists
            </Link>
          }
        />
      </div>
    );
  }

  const { doctor, reviews, ratingSummary, saved } = data;
  const rating = ratingSummary.average || doctor.rating;
  const reviewCount = ratingSummary.count || doctor.reviewCount;
  const isApproved = doctor.status === "approved";

  return (
    <div className="mesh-hero border-b border-line">
      <div className="container-page pb-16 pt-8">
        <Link href="/doctors" className="inline-flex items-center gap-2 text-[13px] font-semibold text-muted transition hover:text-fg">
          <ArrowLeft className="h-4 w-4" /> Back to specialists
        </Link>

        {!isApproved && (
          <div className="mt-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-[13px] font-medium text-amber-800 dark:text-amber-200">
            This specialist profile is currently marked <strong>{doctor.status}</strong> and is not visible to patients.
            {doctor.rejectionReason ? ` Note: ${doctor.rejectionReason}` : ""}
          </div>
        )}

        {/* Profile header */}
        <div className="card relative mt-5 overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-r from-primary/12 via-accent/8 to-transparent" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="relative shrink-0">
                <Avatar src={doctor.image} name={doctor.name} size={104} className="rounded-3xl text-3xl ring-4 ring-surface outline outline-1 outline-line" />
                {doctor.verified && (
                  <span className="absolute -bottom-1.5 -right-1.5 grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-fg ring-4 ring-surface">
                    <BadgeCheck className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                  </span>
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-[2rem]">{doctor.name}</h1>
                  {doctor.verified && (
                    <Badge className="gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> BMDC Verified
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-[15px] font-semibold text-primary-strong dark:text-primary">
                  {doctor.specialty || doctor.department}
                </p>
                <p className="mt-1 text-[13.5px] text-muted">{doctor.qualifications}</p>

                <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <StarRating value={rating} size={14} showValue count={reviewCount} />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BriefcaseMedical className="h-4 w-4 text-primary" /> {doctor.experienceYears} years experience
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-primary" /> {doctor.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquareText className="h-4 w-4 text-primary" /> {doctor.totalConsultations.toLocaleString()}+ consultations
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge>{doctor.department}</Badge>
                  <Badge tone="bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:text-sky-300">{doctor.clinicName || "CareSync"}</Badge>
                  {(doctor.languages || []).map((lang) => (
                    <Badge key={lang} tone="bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-300">
                      {lang}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-stretch gap-2.5 sm:flex-row lg:flex-col lg:items-end">
              <div className="rounded-2xl border border-line bg-bg px-4 py-3 text-left lg:text-right">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Consultation fee</p>
                <p className="mt-0.5 text-2xl font-extrabold text-fg">{formatCurrency(doctor.fee)}</p>
                <p className="text-[11.5px] text-muted">In-person or online · 30 min</p>
              </div>
              <div className="flex gap-2">
                <a href="#slots" className={buttonClass("primary", "md", "flex-1")}>
                  <CalendarClock className="h-4 w-4" /> Book a slot
                </a>
                <button
                  onClick={toggleSave}
                  disabled={saving}
                  aria-pressed={saved}
                  className={buttonClass(saved ? "soft" : "secondary", "md", "px-3.5")}
                  title={saved ? "Remove from saved specialists" : "Save specialist"}
                >
                  <Heart className={cn("h-4.5 w-4.5", saved && "fill-current")} style={{ width: 18, height: 18 }} />
                  <span className="sr-only sm:not-sr-only">{saved ? "Saved" : "Save"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          {/* Left column */}
          <div className="space-y-6">
            <section className="card p-6 sm:p-7">
              <h2 className="text-lg font-bold text-fg">About {doctor.name}</h2>
              <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
                {doctor.bio || "This specialist has not added a biography yet."}
              </p>

              <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
                <InfoRow icon={<GraduationCap className="h-4 w-4" />} label="Qualifications" value={doctor.qualifications || "—"} />
                <InfoRow icon={<ShieldCheck className="h-4 w-4" />} label="BMDC registration" value={doctor.licenseNumber || "—"} />
                <InfoRow icon={<Stethoscope className="h-4 w-4" />} label="Department" value={doctor.department} />
                <InfoRow icon={<BriefcaseMedical className="h-4 w-4" />} label="Experience" value={`${doctor.experienceYears} years`} />
                <InfoRow icon={<MapPin className="h-4 w-4" />} label="Clinic / hospital" value={`${doctor.clinicName || "—"}, ${doctor.location}`} />
                <InfoRow icon={<Languages className="h-4 w-4" />} label="Languages" value={(doctor.languages || []).join(", ") || "English, Bangla"} />
              </div>
              {doctor.address && (
                <div className="mt-4 rounded-xl border border-line bg-bg px-4 py-3 text-[13px] text-muted">
                  <span className="font-semibold text-fg">Chamber address: </span>
                  {doctor.address}
                </div>
              )}
            </section>

            <section className="card p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-fg">Recent patient feedback</h2>
                <span className="inline-flex items-center gap-2 rounded-full bg-amber-400/12 px-3 py-1 text-[12.5px] font-bold text-amber-700 dark:text-amber-300">
                  <StarRating value={rating} size={13} /> {rating.toFixed(1)} average
                </span>
              </div>

              {reviews.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                  No written feedback yet. Reviews appear here after completed consultations.
                </p>
              ) : (
                <ul className="mt-5 space-y-5">
                  {reviews.map((review) => (
                    <li key={review._id} className="rounded-2xl border border-line bg-bg p-4">
                      <div className="flex items-center gap-3">
                        <Avatar src={review.patientImage} name={review.patientName} size={38} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-bold text-fg">{review.patientName}</p>
                          <p className="text-[11.5px] text-muted">{formatDate(review.createdAt)}</p>
                        </div>
                        <StarRating value={review.rating} size={13} />
                      </div>
                      {review.comment && (
                        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{review.comment}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Booking column */}
          <aside id="slots" className="scroll-mt-24 lg:sticky lg:top-24">
            <div className="card overflow-hidden">
              <div className="border-b border-line bg-bg px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-fg">Book a consultation</h2>
                  <Badge tone="bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Guaranteed slot
                  </Badge>
                </div>
                <p className="mt-1 text-[12.5px] text-muted">Pick a date and time that suits you. Fee is confirmed at payment.</p>
              </div>

              <div className="p-5">
                {!isApproved ? (
                  <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                    Booking is unavailable while this profile is {doctor.status}.
                  </p>
                ) : grouped.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center">
                    <CalendarClock className="mx-auto h-7 w-7 text-muted" />
                    <p className="mt-2 text-sm font-semibold text-fg">No open slots right now</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                      {doctor.name.split(" ").slice(0, 2).join(" ")} hasn&apos;t published upcoming availability yet. Save the profile and check back soon.
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="text-[12px] font-bold uppercase tracking-wider text-muted">Select date</p>
                    <div className="mt-2.5 flex gap-2 overflow-x-auto pb-2">
                      {grouped.map(([date, list]) => (
                        <button
                          key={date}
                          type="button"
                          onClick={() => {
                            setSelectedDate(date);
                            setSelectedSlotId("");
                          }}
                          className={cn(
                            "min-w-[86px] shrink-0 rounded-xl border px-3 py-2.5 text-center transition",
                            selectedDate === date
                              ? "border-primary bg-primary-soft ring-2 ring-primary/20"
                              : "border-line bg-surface hover:border-primary/40"
                          )}
                        >
                          <span className={cn("block text-[12.5px] font-bold", selectedDate === date ? "text-primary-strong dark:text-primary" : "text-fg")}>
                            {relativeDayLabel(date)}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-muted">{list.length} {list.length === 1 ? "slot" : "slots"}</span>
                        </button>
                      ))}
                    </div>

                    <p className="mt-4 text-[12px] font-bold uppercase tracking-wider text-muted">Select time</p>
                    {slotsForDate.length === 0 ? (
                      <p className="mt-3 text-[13px] text-muted">No slots available on this date.</p>
                    ) : (
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        {slotsForDate.map((slot) => {
                          const active = selectedSlotId === slot._id;
                          return (
                            <button
                              key={slot._id}
                              type="button"
                              onClick={() => setSelectedSlotId(slot._id)}
                              aria-pressed={active}
                              className={cn(
                                "rounded-xl border px-3 py-2.5 text-left transition",
                                active
                                  ? "border-primary bg-primary text-primary-fg shadow-sm"
                                  : "border-line bg-surface text-fg hover:border-primary/45 hover:bg-primary-soft/50"
                              )}
                            >
                              <span className="flex items-center gap-1.5 text-[13.5px] font-bold">
                                <Clock className="h-3.5 w-3.5" /> {formatTime(slot.startTime)}
                              </span>
                              <span className={cn("mt-1 flex items-center gap-1.5 text-[11.5px] font-medium", active ? "text-primary-fg/85" : "text-muted")}>
                                {slot.mode === "Online" ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                                {slot.mode}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="mt-5">
                      <Field label="Reason for visit / symptoms" hint="Optional, shared with the doctor">
                        <Textarea
                          value={symptoms}
                          onChange={(e) => setSymptoms(e.target.value)}
                          placeholder="Briefly describe your symptoms, how long you've had them and any medicines you take."
                          maxLength={1200}
                          className="min-h-[96px]"
                        />
                      </Field>
                    </div>

                    <div className="mt-5 space-y-2 rounded-2xl border border-line bg-bg p-4 text-[13px]">
                      <div className="flex items-center justify-between">
                        <span className="text-muted">Consultation fee</span>
                        <span className="font-bold text-fg">{formatCurrency(selectedSlot?.fee ?? doctor.fee)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted">CareSync booking fee</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">Free</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-line pt-2 text-[15px]">
                        <span className="font-bold text-fg">Total payable</span>
                        <span className="font-extrabold text-fg">{formatCurrency(selectedSlot?.fee ?? doctor.fee)}</span>
                      </div>
                    </div>

                    <Button size="lg" className="mt-4 w-full" loading={booking} onClick={book} disabled={!selectedSlot}>
                      <Wallet className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                      {selectedSlot ? `Reserve slot & pay ${formatCurrency(selectedSlot.fee)}` : "Choose a slot to continue"}
                    </Button>

                    <p className="mt-3 flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      You&apos;ll be taken to secure checkout (SSLCommerz or CareSync Sandbox). The slot is held for 20 minutes while you pay.
                    </p>
                    {selectedSlot && (
                      <p className="mt-2 rounded-xl bg-primary-soft px-3 py-2 text-[12px] font-semibold text-primary-strong dark:text-primary">
                        Selected: {formatDate(selectedSlot.date, { weekday: "short", day: "numeric", month: "short" })} · {formatTime(selectedSlot.startTime)}–{formatTime(selectedSlot.endTime)} · {selectedSlot.mode}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-strong dark:text-primary">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11.5px] font-bold uppercase tracking-wider text-muted">{label}</p>
        <p className="mt-0.5 text-[13.5px] font-semibold text-fg">{value}</p>
      </div>
    </div>
  );
}
