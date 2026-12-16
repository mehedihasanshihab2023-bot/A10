"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileBadge,
  LayoutDashboard,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Stethoscope,
  Trash2,
  TrendingUp,
  Upload,
  UserRound,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  SkeletonCard,
  StatCard,
  StatusBadge,
  Textarea,
} from "@/components/ui";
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
import { RevenueVolumeChart, StatusDonutChart } from "@/components/dashboard/charts";
import { ConsultationModal } from "@/components/dashboard/consultation-modal";
import { StarRating } from "@/components/stars";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/client";
import {
  cn,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatTime,
  minutesToTime,
  relativeDayLabel,
  timeToMinutes,
  todayISO,
} from "@/lib/utils";
import type {
  AppointmentDTO,
  DepartmentDTO,
  DoctorDTO,
  OperatorAnalytics,
  PaymentDTO,
  SlotDTO,
  UserDTO,
} from "@/types";

const TABS = ["overview", "slots", "queue", "analytics", "profile"] as const;
const DURATIONS = [20, 30, 45, 60];
const ACTIVE = ["Pending", "Confirmed", "In-Progress"];

type OperatorDoctor = DoctorDTO & { rejectionReason?: string; licenseDocument?: string };
type MeResponse = { user: UserDTO | null; doctor: OperatorDoctor | null };
type SlotsResponse = { slots: SlotDTO[]; doctor: OperatorDoctor | null };
type ApptListResponse = { appointments: AppointmentDTO[]; total: number; counts: Record<string, number> };
type DepartmentsResponse = { departments: DepartmentDTO[] };

type SlotForm = { date: string; startTime: string; endTime: string; fee: string; mode: "In-Person" | "Online" };
type ProfileForm = {
  department: string;
  specialty: string;
  qualifications: string;
  experienceYears: string;
  fee: string;
  clinicName: string;
  location: string;
  address: string;
  languages: string;
  bio: string;
  licenseNumber: string;
  licenseDocument: string;
};

type QueueScope = "today" | "upcoming" | "completed" | "cancelled" | "all";
type SlotScope = "upcoming" | "past" | "all";

const QUEUE_SCOPES: { id: QueueScope; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
  { id: "all", label: "All" },
];

const SLOT_SCOPES: { id: SlotScope; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
  { id: "all", label: "All" },
];

function fromDoctor(d: OperatorDoctor | null): ProfileForm {
  return {
    department: d?.department || "",
    specialty: d?.specialty || "",
    qualifications: d?.qualifications || "",
    experienceYears: d ? String(d.experienceYears ?? 0) : "0",
    fee: d ? String(d.fee ?? 0) : "0",
    clinicName: d?.clinicName || "",
    location: d?.location || "",
    address: d?.address || "",
    languages: (d?.languages || []).join(", "),
    bio: d?.bio || "",
    licenseNumber: d?.licenseNumber || "",
    licenseDocument: d?.licenseDocument || "",
  };
}

function sortSchedule(a: AppointmentDTO, b: AppointmentDTO, dir: 1 | -1 = 1) {
  if (a.date !== b.date) return a.date < b.date ? -dir : dir;
  return (timeToMinutes(a.startTime) - timeToMinutes(b.startTime)) * dir;
}

function inScope(a: AppointmentDTO, scope: QueueScope): boolean {
  const today = todayISO();
  switch (scope) {
    case "today":
      return a.date === today && a.status !== "Cancelled";
    case "upcoming":
      return ACTIVE.includes(a.status);
    case "completed":
      return a.status === "Completed";
    case "cancelled":
      return a.status === "Cancelled";
    default:
      return true;
  }
}

export function OperatorDashboard() {
  const { user, refresh: refreshAuth } = useAuth();
  const [tab, setTab] = useTabState(TABS, "overview");

  const [doctor, setDoctor] = useState<OperatorDoctor | null>(null);
  const [appointments, setAppointments] = useState<AppointmentDTO[]>([]);
  const [slots, setSlots] = useState<SlotDTO[]>([]);
  const [analytics, setAnalytics] = useState<OperatorAnalytics | null>(null);
  const [departments, setDepartments] = useState<DepartmentDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [queueScope, setQueueScope] = useState<QueueScope>("upcoming");
  const [queueSearch, setQueueSearch] = useState("");
  const [slotScope, setSlotScope] = useState<SlotScope>("upcoming");
  const [consultId, setConsultId] = useState<string | null>(null);

  /* slot creation */
  const [slotForm, setSlotForm] = useState<SlotForm>({
    date: todayISO(),
    startTime: "",
    endTime: "",
    fee: "",
    mode: "In-Person",
  });
  const [slotSaving, setSlotSaving] = useState(false);
  const [slotError, setSlotError] = useState("");

  /* slot editing */
  const [editSlot, setEditSlot] = useState<SlotDTO | null>(null);
  const [editForm, setEditForm] = useState<SlotForm>({ date: "", startTime: "", endTime: "", fee: "", mode: "In-Person" });
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [deleteSlot, setDeleteSlot] = useState<SlotDTO | null>(null);

  /* application / profile */
  const [profileForm, setProfileForm] = useState<ProfileForm | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [docUploading, setDocUploading] = useState(false);
  const docFileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [me, apptRes, slotRes, analyticsRes, deptRes] = await Promise.all([
        api<MeResponse>("/api/auth/me"),
        api<ApptListResponse>("/api/appointments?limit=100"),
        api<SlotsResponse>("/api/slots?scope=all"),
        api<OperatorAnalytics>("/api/analytics/operator"),
        api<DepartmentsResponse>("/api/departments").catch(() => ({ departments: [] as DepartmentDTO[] })),
      ]);
      const doc = me.doctor;
      setDoctor(doc);
      setAppointments(apptRes.appointments || []);
      setSlots(slotRes.slots || []);
      setAnalytics(analyticsRes);
      setDepartments(deptRes.departments || []);
      setProfileForm((prev) => prev ?? fromDoctor(doc));
      setSlotForm((prev) => (prev.fee ? prev : { ...prev, fee: doc ? String(doc.fee ?? 0) : prev.fee }));
      setLoadError("");
    } catch (err: any) {
      if (!silent) setLoadError(err?.message || "We could not load your dashboard right now.");
      else toast.error(err?.message || "Could not refresh the dashboard.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshAnalytics = useCallback(async () => {
    try {
      setAnalytics(await api<OperatorAnalytics>("/api/analytics/operator"));
    } catch {
      /* non-critical refresh */
    }
  }, []);

  const handleConsultUpdated = useCallback(
    (updated: AppointmentDTO) => {
      setAppointments((prev) => prev.map((a) => (a._id === updated._id ? updated : a)));
      void refreshAnalytics();
    },
    [refreshAnalytics]
  );

  /* ----------------------------------------------------------- derived data */

  const today = todayISO();

  const scopeCounts = useMemo(() => {
    const counts: Record<QueueScope, number> = { today: 0, upcoming: 0, completed: 0, cancelled: 0, all: appointments.length };
    for (const a of appointments) {
      if (inScope(a, "today")) counts.today += 1;
      if (inScope(a, "upcoming")) counts.upcoming += 1;
      if (a.status === "Completed") counts.completed += 1;
      if (a.status === "Cancelled") counts.cancelled += 1;
    }
    return counts;
  }, [appointments]);

  const queueList = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    const dir: 1 | -1 = queueScope === "upcoming" || queueScope === "today" ? 1 : -1;
    return appointments
      .filter((a) => inScope(a, queueScope))
      .filter((a) =>
        q
          ? [a.patientName, a.patientEmail || "", a.patientPhone || "", a.symptoms || "", a.department]
              .join(" ")
              .toLowerCase()
              .includes(q)
          : true
      )
      .sort((a, b) => sortSchedule(a, b, dir));
  }, [appointments, queueScope, queueSearch]);

  const todayList = useMemo(
    () => appointments.filter((a) => a.date === today && a.status !== "Cancelled").sort((a, b) => sortSchedule(a, b, 1)),
    [appointments, today]
  );

  const comingUp = useMemo(
    () =>
      appointments
        .filter((a) => ACTIVE.includes(a.status) && a.date >= today)
        .sort((a, b) => sortSchedule(a, b, 1))
        .slice(0, 5),
    [appointments, today]
  );

  const visibleSlots = useMemo(() => {
    const list = slots.filter((s) => {
      if (slotScope === "upcoming") return s.date >= today;
      if (slotScope === "past") return s.date < today;
      return true;
    });
    return list.sort((a, b) => {
      if (a.date !== b.date) return slotScope === "past" ? (a.date < b.date ? 1 : -1) : a.date < b.date ? -1 : 1;
      return slotScope === "past"
        ? timeToMinutes(b.startTime) - timeToMinutes(a.startTime)
        : timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    });
  }, [slots, slotScope, today]);

  const slotCounts = useMemo(
    () => ({
      upcoming: slots.filter((s) => s.date >= today).length,
      past: slots.filter((s) => s.date < today).length,
      all: slots.length,
    }),
    [slots, today]
  );

  const appointmentBySlot = useMemo(() => {
    const map = new Map<string, AppointmentDTO>();
    for (const a of appointments) map.set(a._id, a);
    return map;
  }, [appointments]);

  const completionRate = analytics && analytics.totalAppointments > 0
    ? Math.round((analytics.completedAppointments / analytics.totalAppointments) * 100)
    : 0;

  /* ------------------------------------------------------------- slot actions */

  function applyDuration(mins: number) {
    if (!slotForm.startTime) {
      setSlotError("Choose a start time first, then pick a duration.");
      return;
    }
    const end = timeToMinutes(slotForm.startTime) + mins;
    if (end >= 24 * 60) {
      setSlotError("That duration runs past midnight. Choose an earlier start time.");
      return;
    }
    setSlotError("");
    setSlotForm((f) => ({ ...f, endTime: minutesToTime(end) }));
  }

  async function createSlot(e: React.FormEvent) {
    e.preventDefault();
    setSlotError("");
    if (!slotForm.date || !slotForm.startTime || !slotForm.endTime) {
      setSlotError("Choose a date, start time and end time for the slot.");
      return;
    }
    if (slotForm.fee === "" || Number.isNaN(Number(slotForm.fee)) || Number(slotForm.fee) < 0) {
      setSlotError("Enter a valid consultation fee.");
      return;
    }
    setSlotSaving(true);
    try {
      const res = await api<{ slot: SlotDTO; message: string }>("/api/slots", {
        method: "POST",
        body: JSON.stringify({ ...slotForm, fee: Number(slotForm.fee) }),
      });
      setSlots((prev) => [...prev, res.slot]);
      toast.success(res.message || "Slot published.");
      setSlotForm((f) => ({ ...f, startTime: "", endTime: "" }));
      setSlotScope(res.slot.date >= today ? "upcoming" : slotScope);
    } catch (err: any) {
      setSlotError(err?.message || "Could not publish this slot.");
    } finally {
      setSlotSaving(false);
    }
  }

  function openEdit(slot: SlotDTO) {
    setEditSlot(slot);
    setEditError("");
    setEditForm({
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      fee: String(slot.fee),
      mode: slot.mode,
    });
  }

  async function saveEdit() {
    if (!editSlot) return;
    setEditError("");
    setEditSaving(true);
    try {
      const res = await api<{ slot: SlotDTO; message: string }>(`/api/slots/${editSlot._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          date: editForm.date,
          startTime: editForm.startTime,
          endTime: editForm.endTime,
          fee: Number(editForm.fee),
          mode: editForm.mode,
        }),
      });
      setSlots((prev) => prev.map((s) => (s._id === res.slot._id ? res.slot : s)));
      toast.success(res.message || "Slot updated.");
      setEditSlot(null);
    } catch (err: any) {
      setEditError(err?.message || "Could not update this slot.");
    } finally {
      setEditSaving(false);
    }
  }

  async function confirmDeleteSlot() {
    if (!deleteSlot) return;
    const res = await api<{ message: string }>(`/api/slots/${deleteSlot._id}`, { method: "DELETE" });
    setSlots((prev) => prev.filter((s) => s._id !== deleteSlot._id));
    toast.success(res.message || "Slot removed.");
    setDeleteSlot(null);
  }

  /* --------------------------------------------------------- profile actions */

  async function uploadLicenseDoc(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
      setProfileError("Upload a PNG, JPG, WebP or GIF image of your BMDC certificate.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfileError("Document must be 5 MB or smaller.");
      return;
    }
    setDocUploading(true);
    setProfileError("");
    try {
      const form = new FormData();
      form.append("image", file);
      const res = await api<{ url: string; message?: string }>("/api/upload", { method: "POST", body: form });
      setProfileForm((prev) => (prev ? { ...prev, licenseDocument: res.url } : prev));
      toast.success("Document uploaded. Save your application to submit it.");
    } catch (err: any) {
      setProfileError(err?.message || "Could not upload the document.");
    } finally {
      setDocUploading(false);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profileForm) return;
    setProfileError("");
    if (profileForm.department.trim().length < 2) {
      setProfileError("Please choose your department.");
      return;
    }
    setProfileSaving(true);
    try {
      const res = await api<{ doctor: OperatorDoctor; message: string }>("/api/operator/profile", {
        method: "PATCH",
        body: JSON.stringify({
          department: profileForm.department,
          specialty: profileForm.specialty.trim(),
          qualifications: profileForm.qualifications.trim(),
          experienceYears: Number(profileForm.experienceYears || 0),
          fee: Number(profileForm.fee || 0),
          bio: profileForm.bio.trim(),
          clinicName: profileForm.clinicName.trim(),
          location: profileForm.location.trim(),
          address: profileForm.address.trim(),
          languages: profileForm.languages,
          licenseNumber: profileForm.licenseNumber.trim(),
          licenseDocument: profileForm.licenseDocument.trim(),
        }),
      });
      setDoctor(res.doctor);
      setProfileForm(fromDoctor(res.doctor));
      toast.success(res.message || "Specialist profile updated.");
      void refreshAuth();
    } catch (err: any) {
      setProfileError(err?.message || "Could not save your profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  /* ------------------------------------------------------------------ render */

  const tabs: DashTab[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "slots", label: "My Slots", icon: <CalendarDays className="h-4 w-4" />, count: slotCounts.upcoming },
    { id: "queue", label: "Patient Queue", icon: <ClipboardList className="h-4 w-4" />, count: scopeCounts.today },
    { id: "analytics", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "profile", label: "Application", icon: <FileBadge className="h-4 w-4" /> },
  ];

  const status = doctor?.status;
  const canPublish = Boolean(doctor && status === "approved");

  return (
    <DashboardShell
      user={user}
      eyebrow="Specialist Dashboard"
      title={doctor?.name || user?.name || "Specialist workspace"}
      subtitle={
        doctor
          ? `${doctor.specialty || doctor.department} · ${doctor.clinicName || "CareSync"} — manage your schedule, patient queue and earnings.`
          : "Manage your availability, run consultations and track your practice performance."
      }
      icon={<Stethoscope className="h-6 w-6" />}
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
          icon={<ShieldAlert className="h-5 w-5" />}
          title="Dashboard could not be loaded"
          description={loadError}
          action={<Button onClick={() => load()}>Try again</Button>}
        />
      ) : (
        <div className="space-y-6">
          {!doctor && (
            <Notice tone="warn" icon={<ShieldAlert className="h-4 w-4" />}>
              <strong>No specialist profile is linked to this account yet.</strong> Ask a CareSync administrator to map
              your operator account to a specialist profile, or contact support@caresync.health.
            </Notice>
          )}

          {doctor && status === "pending" && (
            <Notice tone="warn" icon={<ShieldAlert className="h-4 w-4" />}>
              <strong>Your specialist application is under review.</strong> An administrator is verifying your BMDC
              licence and documents. You can publish slots and accept patients as soon as you are approved.
            </Notice>
          )}
          {doctor && status === "rejected" && (
            <Notice tone="danger" icon={<ShieldAlert className="h-4 w-4" />}>
              <strong>Your application needs changes.</strong> {doctor.rejectionReason || "Please review your credentials."}{" "}
              Update your details in the{" "}
              <button type="button" onClick={() => setTab("profile")} className="font-bold underline">
                Application tab
              </button>{" "}
              and resubmit for verification.
            </Notice>
          )}
          {doctor && status === "suspended" && (
            <Notice tone="danger" icon={<ShieldAlert className="h-4 w-4" />}>
              <strong>Your account is suspended.</strong> {doctor.rejectionReason || "Contact support@caresync.health for assistance."}{" "}
              Your listing is hidden from patients and slot publishing is disabled.
            </Notice>
          )}

          {/* ------------------------------------------------------- overview */}
          {tab === "overview" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Total revenue"
                  value={formatCurrency(analytics?.totalRevenue ?? 0)}
                  detail="From paid, non-cancelled consultations"
                  icon={<Wallet className="h-5 w-5" />}
                />
                <StatCard
                  label="Upcoming appointments"
                  value={analytics?.upcomingAppointments ?? 0}
                  detail={`${scopeCounts.today} on today's schedule`}
                  icon={<CalendarClock className="h-5 w-5" />}
                  tone="accent"
                />
                <StatCard
                  label="Completed consultations"
                  value={analytics?.completedAppointments ?? 0}
                  detail={`${completionRate}% completion rate across ${analytics?.totalAppointments ?? 0} bookings`}
                  icon={<CheckCircle2 className="h-5 w-5" />}
                  tone="amber"
                />
                <StatCard
                  label="Average rating"
                  value={analytics?.avgRating ? Number(analytics.avgRating).toFixed(1) : "—"}
                  detail={`${analytics?.reviewCount ?? 0} patient review${(analytics?.reviewCount ?? 0) === 1 ? "" : "s"}`}
                  icon={<Star className="h-5 w-5" />}
                  tone="rose"
                />
              </div>

              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
                <div className="space-y-6">
                  <Panel
                    title="Today's schedule"
                    description={formatDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                    action={
                      <Button size="sm" variant="secondary" onClick={() => setTab("queue")}>
                        Open queue <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    }
                  >
                    {todayList.length === 0 ? (
                      <EmptyState
                        icon={<CalendarClock className="h-5 w-5" />}
                        title="Nothing scheduled for today"
                        description="Open your schedule to publish consultation slots for today or the coming days."
                        action={
                          <Button size="sm" onClick={() => setTab("slots")}>
                            <Plus className="h-3.5 w-3.5" /> Manage slots
                          </Button>
                        }
                        className="py-9"
                      />
                    ) : (
                      <div className="divide-line">
                        {todayList.map((a) => (
                          <div key={a._id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                            <div className="w-[86px] shrink-0 rounded-xl bg-primary-soft px-2 py-1.5 text-center text-[12.5px] font-extrabold text-primary-strong dark:text-primary">
                              {formatTime(a.startTime)}
                            </div>
                            <Avatar name={a.patientName} size={36} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13.5px] font-bold text-fg">{a.patientName}</p>
                              <p className="truncate text-[12px] text-muted">
                                {a.mode} · {a.department} · {formatCurrency(a.fee)}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={a.status} />
                              {(a.status === "Confirmed" || a.status === "In-Progress") && (
                                <Button size="sm" variant="soft" onClick={() => setConsultId(a._id)}>
                                  <Stethoscope className="h-3.5 w-3.5" /> Open
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Panel>

                  <Panel
                    title="Revenue & appointment volume"
                    description="Your last six months at a glance."
                    action={
                      <Button size="sm" variant="ghost" onClick={() => setTab("analytics")}>
                        Full analytics <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    }
                  >
                    <RevenueVolumeChart data={analytics?.monthly || []} height={250} />
                  </Panel>
                </div>

                <div className="space-y-6">
                  <Panel title="Quick actions">
                    <div className="space-y-2.5">
                      <QuickTile
                        icon={<Plus className="h-4 w-4" />}
                        title="Publish a new slot"
                        subtitle="Open consultation hours for patients to book"
                        onClick={() => setTab("slots")}
                      />
                      <QuickTile
                        icon={<ClipboardList className="h-4 w-4" />}
                        title="Patient queue"
                        subtitle={`${scopeCounts.upcoming} upcoming appointment${scopeCounts.upcoming === 1 ? "" : "s"} to manage`}
                        onClick={() => setTab("queue")}
                      />
                      <QuickTile
                        icon={<BarChart3 className="h-4 w-4" />}
                        title="Practice analytics"
                        subtitle="Revenue, monthly volume and patient ratings"
                        onClick={() => setTab("analytics")}
                      />
                      <QuickTile
                        icon={<FileBadge className="h-4 w-4" />}
                        title="Application & profile"
                        subtitle="Credentials, clinic details and verification status"
                        onClick={() => setTab("profile")}
                      />
                    </div>
                  </Panel>

                  <Panel title="Coming up">
                    {comingUp.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-muted">
                        No confirmed bookings coming up. Publish slots so patients can book you.
                      </p>
                    ) : (
                      <ul className="space-y-3">
                        {comingUp.map((a) => (
                          <li key={a._id}>
                            <button
                              type="button"
                              onClick={() => setConsultId(a._id)}
                              className="flex w-full items-center gap-3 rounded-xl border border-line bg-bg px-3 py-2.5 text-left transition hover:border-primary/40 hover:bg-surface"
                            >
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-strong dark:text-primary">
                                <UserRound className="h-4 w-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-bold text-fg">{a.patientName}</span>
                                <span className="block truncate text-[11.5px] text-muted">
                                  {relativeDayLabel(a.date)} · {formatTime(a.startTime)} · {a.mode}
                                </span>
                              </span>
                              <StatusBadge status={a.status} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>

                  {doctor && (
                    <Panel title="Public profile snapshot">
                      <div className="flex items-center gap-3">
                        <Avatar src={doctor.image} name={doctor.name} size={46} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-bold text-fg">{doctor.name}</p>
                          <p className="truncate text-[12px] text-muted">{doctor.specialty || doctor.department}</p>
                        </div>
                        {doctor.verified && (
                          <Badge className="gap-1">
                            <ShieldCheck className="h-3.5 w-3.5" /> Verified
                          </Badge>
                        )}
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[12.5px] text-muted">
                        <StarRating value={doctor.rating} size={13} showValue count={doctor.reviewCount} />
                        <span>{formatCurrency(doctor.fee)} default fee</span>
                      </div>
                    </Panel>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ---------------------------------------------------------- slots */}
          {tab === "slots" && (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
              <Panel
                title="Publish a consultation slot"
                description="Your doctor ID, clinic and department are attached automatically from your verified profile."
                className="lg:sticky lg:top-24"
              >
                {!doctor ? (
                  <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-muted">
                    A specialist profile is required before you can publish slots.
                  </p>
                ) : (
                  <form onSubmit={createSlot} className="space-y-4" noValidate>
                    <div className="rounded-xl border border-line bg-bg px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
                      Publishing as <strong className="text-fg">{doctor.name}</strong> · {doctor.department} ·{" "}
                      {doctor.clinicName || "Online consultation"}
                    </div>

                    {!canPublish && (
                      <Notice tone="warn">
                        {status === "pending"
                          ? "Slot publishing unlocks once an administrator approves your application."
                          : status === "rejected"
                            ? "Update and resubmit your application from the Application tab before publishing slots."
                            : "Suspended specialists cannot publish slots. Contact support@caresync.health."}
                      </Notice>
                    )}

                    <Field label="Date" required>
                      <Input
                        type="date"
                        min={today}
                        value={slotForm.date}
                        onChange={(e) => setSlotForm((f) => ({ ...f, date: e.target.value }))}
                        disabled={!canPublish || slotSaving}
                        required
                      />
                    </Field>

                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Start time" required>
                        <Input
                          type="time"
                          value={slotForm.startTime}
                          onChange={(e) => setSlotForm((f) => ({ ...f, startTime: e.target.value }))}
                          disabled={!canPublish || slotSaving}
                          required
                        />
                      </Field>
                      <Field label="End time" required>
                        <Input
                          type="time"
                          value={slotForm.endTime}
                          onChange={(e) => setSlotForm((f) => ({ ...f, endTime: e.target.value }))}
                          disabled={!canPublish || slotSaving}
                          required
                        />
                      </Field>
                    </div>

                    <div>
                      <p className="mb-1.5 text-[12px] font-semibold text-muted">Quick duration</p>
                      <div className="flex flex-wrap gap-1.5">
                        {DURATIONS.map((mins) => (
                          <button
                            key={mins}
                            type="button"
                            onClick={() => applyDuration(mins)}
                            disabled={!canPublish || slotSaving || !slotForm.startTime}
                            className="rounded-lg border border-line bg-bg px-2.5 py-1.5 text-[12px] font-bold text-muted transition hover:border-primary/40 hover:text-fg disabled:pointer-events-none disabled:opacity-45"
                          >
                            {mins} min
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Fee (BDT)" required>
                        <Input
                          type="number"
                          min={0}
                          step={50}
                          value={slotForm.fee}
                          onChange={(e) => setSlotForm((f) => ({ ...f, fee: e.target.value }))}
                          disabled={!canPublish || slotSaving}
                          required
                        />
                      </Field>
                      <Field label="Mode" required>
                        <Select
                          value={slotForm.mode}
                          onChange={(e) => setSlotForm((f) => ({ ...f, mode: e.target.value as SlotForm["mode"] }))}
                          disabled={!canPublish || slotSaving}
                        >
                          <option value="In-Person">In-Person</option>
                          <option value="Online">Online</option>
                        </Select>
                      </Field>
                    </div>

                    {slotError && <ErrorNote message={slotError} />}

                    <Button type="submit" className="w-full" loading={slotSaving} disabled={!canPublish}>
                      <Plus className="h-4 w-4" /> Publish slot
                    </Button>

                    <p className="text-[11.5px] leading-relaxed text-muted">
                      Slots cannot overlap or duplicate another slot on your schedule, and today&apos;s slots must start at
                      least 15 minutes from now.
                    </p>
                  </form>
                )}
              </Panel>

              <Panel
                title="My schedule"
                description="Edit or remove open slots. Booked slots stay locked until the appointment is cancelled."
                action={
                  <div className="flex gap-1 rounded-xl border border-line bg-bg p-1">
                    {SLOT_SCOPES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlotScope(s.id)}
                        className={cn(
                          "rounded-lg px-2.5 py-1.5 text-[12px] font-bold transition",
                          slotScope === s.id ? "bg-primary text-primary-fg shadow-sm" : "text-muted hover:text-fg"
                        )}
                      >
                        {s.label} <span className="opacity-70">({slotCounts[s.id]})</span>
                      </button>
                    ))}
                  </div>
                }
              >
                {visibleSlots.length === 0 ? (
                  <EmptyState
                    icon={<CalendarDays className="h-5 w-5" />}
                    title={slotScope === "past" ? "No past slots" : "No slots published yet"}
                    description={
                      slotScope === "past"
                        ? "Completed and expired slots will be listed here once their date passes."
                        : "Use the form to publish open consultation hours. Patients can then book a guaranteed slot and pay online."
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    {visibleSlots.map((slot) => {
                      const d = new Date(`${slot.date}T00:00:00`);
                      const day = Number.isNaN(d.getTime()) ? "--" : d.getDate();
                      const month = Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { month: "short" });
                      const linked = slot.isBooked && slot.appointment ? appointmentBySlot.get(String(slot.appointment)) : null;
                      return (
                        <div
                          key={slot._id}
                          className="flex flex-col gap-3 rounded-2xl border border-line bg-bg p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-start gap-3.5">
                            <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-line bg-surface text-fg">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">{month}</span>
                              <span className="text-lg font-extrabold leading-none">{day}</span>
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-[14px] font-bold text-fg">{relativeDayLabel(slot.date)}</p>
                                {slot.isBooked ? (
                                  <Badge tone="bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300">
                                    Booked
                                  </Badge>
                                ) : (
                                  <Badge>Available</Badge>
                                )}
                                <Badge tone="bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-300">
                                  {slot.mode === "Online" ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                                  {slot.mode}
                                </Badge>
                              </div>
                              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                                <span className="inline-flex items-center gap-1.5">
                                  <Clock className="h-3.5 w-3.5" />
                                  {formatTime(slot.startTime)} – {formatTime(slot.endTime)}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                  <Wallet className="h-3.5 w-3.5" />
                                  {formatCurrency(slot.fee)}
                                </span>
                              </p>
                              {linked && (
                                <p className="mt-1 text-[12px] text-muted">
                                  Booked by <strong className="text-fg">{linked.patientName}</strong> ·{" "}
                                  {formatDate(linked.date)} · {linked.status}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {slot.isBooked ? (
                              <>
                                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted">
                                  <Lock className="h-3.5 w-3.5" /> Locked by booking
                                </span>
                                {linked && (
                                  <Button size="sm" variant="secondary" onClick={() => setConsultId(linked._id)}>
                                    Open
                                  </Button>
                                )}
                              </>
                            ) : (
                              <>
                                <Button size="sm" variant="secondary" onClick={() => openEdit(slot)}>
                                  <Pencil className="h-3.5 w-3.5" /> Edit
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-300"
                                  onClick={() => setDeleteSlot(slot)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Delete
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Panel>
            </div>
          )}

          {/* ---------------------------------------------------------- queue */}
          {tab === "queue" && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5 w-fit">
                  {QUEUE_SCOPES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setQueueScope(s.id)}
                      className={cn(
                        "rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition",
                        queueScope === s.id
                          ? "bg-primary text-primary-fg shadow-sm"
                          : "text-muted hover:bg-surface-2 hover:text-fg"
                      )}
                    >
                      {s.label} <span className="opacity-70">({scopeCounts[s.id]})</span>
                    </button>
                  ))}
                </div>
                <div className="relative w-full lg:w-72">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <Input
                    value={queueSearch}
                    onChange={(e) => setQueueSearch(e.target.value)}
                    placeholder="Search patient, phone or symptoms…"
                    className="pl-10"
                    aria-label="Search patient queue"
                  />
                </div>
              </div>

              {queueList.length === 0 ? (
                <EmptyState
                  icon={<ClipboardList className="h-5 w-5" />}
                  title={
                    queueSearch.trim()
                      ? "No appointments match your search"
                      : queueScope === "today"
                        ? "No patients on today's queue"
                        : queueScope === "upcoming"
                          ? "No upcoming patients"
                          : queueScope === "completed"
                            ? "No completed consultations yet"
                            : queueScope === "cancelled"
                              ? "No cancelled appointments"
                              : "Your patient queue is empty"
                  }
                  description={
                    queueSearch.trim()
                      ? "Try a different name, phone number or symptom keyword."
                      : queueScope === "upcoming"
                        ? "Paid bookings appear here as soon as patients confirm a slot. Publish more slots to fill your schedule."
                        : "Appointments will appear here as patients book and pay for your published slots."
                  }
                  action={
                    queueScope !== "upcoming" && !queueSearch.trim() ? (
                      <Button size="sm" variant="secondary" onClick={() => setQueueScope("upcoming")}>
                        View upcoming
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                  {queueList.map((a) => (
                    <QueueCard key={a._id} appt={a} onOpen={() => setConsultId(a._id)} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ------------------------------------------------------- analytics */}
          {tab === "analytics" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  label="Total revenue"
                  value={formatCurrency(analytics?.totalRevenue ?? 0)}
                  detail="Paid consultations, excluding cancellations"
                  icon={<Wallet className="h-5 w-5" />}
                />
                <StatCard
                  label="Total appointments"
                  value={analytics?.totalAppointments ?? 0}
                  detail={`${analytics?.completedAppointments ?? 0} completed · ${analytics?.upcomingAppointments ?? 0} active`}
                  icon={<TrendingUp className="h-5 w-5" />}
                  tone="accent"
                />
                <StatCard
                  label="Unique patients"
                  value={analytics?.uniquePatients ?? 0}
                  detail="Patients who have booked with you"
                  icon={<Users className="h-5 w-5" />}
                  tone="amber"
                />
                <StatCard
                  label="Average rating"
                  value={analytics?.avgRating ? Number(analytics.avgRating).toFixed(1) : "—"}
                  detail={`Based on ${analytics?.reviewCount ?? 0} verified review${(analytics?.reviewCount ?? 0) === 1 ? "" : "s"}`}
                  icon={<Star className="h-5 w-5" />}
                  tone="rose"
                />
              </div>

              <Panel
                title="Revenue & appointment volume"
                description="Monthly totals aggregated with MongoDB $match → $group → $project over your paid appointments."
              >
                <RevenueVolumeChart data={analytics?.monthly || []} height={310} />
              </Panel>

              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Panel title="Consultation status mix" description="Where every appointment in your practice currently stands.">
                  <StatusDonutChart data={analytics?.statusBreakdown || []} />
                </Panel>

                <Panel title="Practice insights">
                  <div className="space-y-5">
                    <div>
                      <div className="flex items-center justify-between text-[13px]">
                        <span className="font-semibold text-fg">Completion rate</span>
                        <span className="font-extrabold text-fg">{completionRate}%</span>
                      </div>
                      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${Math.min(100, completionRate)}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[12px] text-muted">
                        {analytics?.completedAppointments ?? 0} of {analytics?.totalAppointments ?? 0} appointments completed.
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-line bg-bg p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Revenue per appointment</p>
                        <p className="mt-1 text-lg font-extrabold text-fg">
                          {formatCurrency(
                            analytics && analytics.totalAppointments > 0
                              ? Math.round(analytics.totalRevenue / analytics.totalAppointments)
                              : 0
                          )}
                        </p>
                      </div>
                      <div className="rounded-xl border border-line bg-bg p-3.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Revenue per patient</p>
                        <p className="mt-1 text-lg font-extrabold text-fg">
                          {formatCurrency(
                            analytics && analytics.uniquePatients > 0
                              ? Math.round(analytics.totalRevenue / analytics.uniquePatients)
                              : 0
                          )}
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">Monthly breakdown</p>
                      <div className="overflow-hidden rounded-xl border border-line">
                        <table className="w-full text-left text-[12.5px]">
                          <thead className="bg-bg text-[11px] font-bold uppercase tracking-wider text-muted">
                            <tr>
                              <th className="px-3.5 py-2.5">Month</th>
                              <th className="px-3.5 py-2.5 text-right">Appointments</th>
                              <th className="px-3.5 py-2.5 text-right">Revenue</th>
                            </tr>
                          </thead>
                          <tbody className="divide-line">
                            {(analytics?.monthly || []).map((row) => (
                              <tr key={row.month}>
                                <td className="px-3.5 py-2.5 font-semibold text-fg">{row.label}</td>
                                <td className="px-3.5 py-2.5 text-right text-muted">{row.appointments}</td>
                                <td className="px-3.5 py-2.5 text-right font-bold text-fg">{formatCurrency(row.revenue)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </Panel>
              </div>
            </div>
          )}

          {/* -------------------------------------------------------- profile */}
          {tab === "profile" && (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <Panel
                title="Specialist application & public profile"
                description="These details appear on your public profile once approved. Updating a rejected application resubmits it for verification."
              >
                {!profileForm || !doctor ? (
                  <EmptyState
                    icon={<FileBadge className="h-5 w-5" />}
                    title="No specialist profile found"
                    description="Your account is not linked to a specialist profile yet. Please contact support@caresync.health."
                  />
                ) : (
                  <form onSubmit={saveProfile} className="space-y-4" noValidate>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Department" required>
                        <Select
                          value={profileForm.department}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, department: e.target.value } : f))}
                          disabled={profileSaving || status === "suspended"}
                          required
                        >
                          <option value="">Choose a department…</option>
                          {(departments.length > 0 ? departments.map((d) => d.name) : [profileForm.department]).map(
                            (name) =>
                              name ? (
                                <option key={name} value={name}>
                                  {name}
                                </option>
                              ) : null
                          )}
                          {profileForm.department && !departments.some((d) => d.name === profileForm.department) && (
                            <option value={profileForm.department}>{profileForm.department}</option>
                          )}
                        </Select>
                      </Field>
                      <Field label="Specialty / designation">
                        <Input
                          value={profileForm.specialty}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, specialty: e.target.value } : f))}
                          placeholder="e.g. Interventional Cardiologist"
                          maxLength={120}
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="Qualifications" className="sm:col-span-2">
                        <Input
                          value={profileForm.qualifications}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, qualifications: e.target.value } : f))}
                          placeholder="e.g. MBBS, MD (Cardiology), FCPS"
                          maxLength={200}
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="Years of experience">
                        <Input
                          type="number"
                          min={0}
                          max={60}
                          value={profileForm.experienceYears}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, experienceYears: e.target.value } : f))}
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="Default consultation fee (BDT)">
                        <Input
                          type="number"
                          min={0}
                          max={100000}
                          step={50}
                          value={profileForm.fee}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, fee: e.target.value } : f))}
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="Clinic / hospital">
                        <Input
                          value={profileForm.clinicName}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, clinicName: e.target.value } : f))}
                          placeholder="e.g. CareSync Cardiology Centre"
                          maxLength={120}
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="City / area">
                        <Input
                          value={profileForm.location}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, location: e.target.value } : f))}
                          placeholder="e.g. Dhanmondi, Dhaka"
                          maxLength={80}
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="Chamber address" className="sm:col-span-2">
                        <Input
                          value={profileForm.address}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, address: e.target.value } : f))}
                          placeholder="House, road, area — shown on your public profile"
                          maxLength={240}
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="Languages" hint="Comma separated" className="sm:col-span-2">
                        <Input
                          value={profileForm.languages}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, languages: e.target.value } : f))}
                          placeholder="Bangla, English"
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="Professional biography" className="sm:col-span-2" hint="Shown on your public profile">
                        <Textarea
                          value={profileForm.bio}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, bio: e.target.value } : f))}
                          placeholder="Tell patients about your training, clinical interests and approach to care."
                          maxLength={2000}
                          disabled={profileSaving || status === "suspended"}
                          className="min-h-[120px]"
                        />
                      </Field>
                    </div>

                    <div className="grid gap-4 rounded-2xl border border-line bg-bg p-4 sm:grid-cols-2">
                      <Field label="BMDC registration number" hint="Required for verification">
                        <Input
                          value={profileForm.licenseNumber}
                          onChange={(e) => setProfileForm((f) => (f ? { ...f, licenseNumber: e.target.value } : f))}
                          placeholder="e.g. A-58291"
                          maxLength={60}
                          disabled={profileSaving || status === "suspended"}
                        />
                      </Field>
                      <Field label="Licence document" hint="Image or link to your BMDC certificate">
                        <div className="flex gap-2">
                          <Input
                            value={profileForm.licenseDocument}
                            onChange={(e) => setProfileForm((f) => (f ? { ...f, licenseDocument: e.target.value } : f))}
                            placeholder="https://… or upload an image"
                            disabled={profileSaving || status === "suspended"}
                          />
                          <input
                            ref={docFileRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="hidden"
                            onChange={uploadLicenseDoc}
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => docFileRef.current?.click()}
                            loading={docUploading}
                            disabled={profileSaving || status === "suspended"}
                            className="shrink-0 px-3.5"
                          >
                            <Upload className="h-4 w-4" />
                            <span className="sr-only sm:not-sr-only">Upload</span>
                          </Button>
                        </div>
                      </Field>
                      {profileForm.licenseDocument && (
                        <div className="sm:col-span-2">
                          <a
                            href={profileForm.licenseDocument}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[12.5px] font-semibold text-primary-strong transition hover:border-primary/40 dark:text-primary"
                          >
                            <FileBadge className="h-4 w-4" /> Preview licence document
                          </a>
                        </div>
                      )}
                    </div>

                    {profileError && <ErrorNote message={profileError} />}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[12px] leading-relaxed text-muted">
                        Your public name, photo, phone and bio summary can be edited in{" "}
                        <a href="/profile" className="font-bold text-primary-strong underline dark:text-primary">
                          Profile settings
                        </a>
                        .
                      </p>
                      <Button type="submit" loading={profileSaving} disabled={docUploading || status === "suspended"}>
                        <Save className="h-4 w-4" />
                        {status === "rejected" ? "Update & resubmit for verification" : "Save application"}
                      </Button>
                    </div>
                  </form>
                )}
              </Panel>

              <div className="space-y-6 lg:sticky lg:top-24">
                <Panel title="Verification status">
                  {doctor ? (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={doctor.status} />
                        {doctor.verified ? (
                          <Badge className="gap-1">
                            <ShieldCheck className="h-3.5 w-3.5" /> Verified badge on
                          </Badge>
                        ) : (
                          <Badge tone="bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-300">
                            Badge off
                          </Badge>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <KeyValue label="Rating" value={doctor.reviewCount ? `★ ${Number(doctor.rating).toFixed(1)} (${doctor.reviewCount})` : "No reviews yet"} />
                        <KeyValue label="Consultations" value={`${doctor.totalConsultations || 0}+`} />
                      </div>
                      <KeyValue label="BMDC registration" value={doctor.licenseNumber || "Not provided"} />
                      <KeyValue label="Listed since" value={formatDate(doctor.createdAt)} />
                      {doctor.status === "rejected" && doctor.rejectionReason && (
                        <Notice tone="danger">
                          <strong>Reviewer note:</strong> {doctor.rejectionReason}
                        </Notice>
                      )}
                      {doctor.status === "approved" && (
                        <Notice tone="success" icon={<CheckCircle2 className="h-4 w-4" />}>
                          Your profile is live in specialist search. Keep your availability up to date so patients can book
                          you.
                        </Notice>
                      )}
                      {doctor.status === "pending" && (
                        <Notice tone="warn">
                          Verification usually completes within one business day. You will see the decision here.
                        </Notice>
                      )}
                    </div>
                  ) : (
                    <p className="text-[13px] text-muted">No specialist profile linked.</p>
                  )}
                </Panel>

                <Panel title="Need help?">
                  <p className="text-[13px] leading-relaxed text-muted">
                    For credential reviews, payout questions or account issues, email{" "}
                    <a href="mailto:support@caresync.health" className="font-bold text-primary-strong dark:text-primary">
                      support@caresync.health
                    </a>{" "}
                    or call our specialist hotline{" "}
                    <a href="tel:+8809612345678" className="font-bold text-fg">
                      +880 9612 345 678
                    </a>
                    .
                  </p>
                </Panel>
              </div>
            </div>
          )}
        </div>
      )}

      {/* --------------------------------------------------------- edit slot */}
      <Modal
        open={Boolean(editSlot)}
        onClose={() => {
          if (!editSaving) setEditSlot(null);
        }}
        title="Edit slot"
        description={editSlot ? `Originally ${relativeDayLabel(editSlot.date)} · ${formatTime(editSlot.startTime)}–${formatTime(editSlot.endTime)}` : undefined}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setEditSlot(null)} disabled={editSaving}>
              Cancel
            </Button>
            <Button onClick={saveEdit} loading={editSaving}>
              <Save className="h-4 w-4" /> Save changes
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label="Date" required>
            <Input
              type="date"
              min={today}
              value={editForm.date}
              onChange={(e) => setEditForm((f) => ({ ...f, date: e.target.value }))}
              disabled={editSaving}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start time" required>
              <Input
                type="time"
                value={editForm.startTime}
                onChange={(e) => setEditForm((f) => ({ ...f, startTime: e.target.value }))}
                disabled={editSaving}
              />
            </Field>
            <Field label="End time" required>
              <Input
                type="time"
                value={editForm.endTime}
                onChange={(e) => setEditForm((f) => ({ ...f, endTime: e.target.value }))}
                disabled={editSaving}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fee (BDT)" required>
              <Input
                type="number"
                min={0}
                step={50}
                value={editForm.fee}
                onChange={(e) => setEditForm((f) => ({ ...f, fee: e.target.value }))}
                disabled={editSaving}
              />
            </Field>
            <Field label="Mode" required>
              <Select
                value={editForm.mode}
                onChange={(e) => setEditForm((f) => ({ ...f, mode: e.target.value as SlotForm["mode"] }))}
                disabled={editSaving}
              >
                <option value="In-Person">In-Person</option>
                <option value="Online">Online</option>
              </Select>
            </Field>
          </div>
          {editError && <ErrorNote message={editError} />}
        </div>
      </Modal>

      {/* ------------------------------------------------------- delete slot */}
      <ActionModal
        open={Boolean(deleteSlot)}
        onClose={() => setDeleteSlot(null)}
        title="Remove this slot?"
        description={
          deleteSlot
            ? `${formatDate(deleteSlot.date, { weekday: "long", day: "numeric", month: "long" })} · ${formatTime(deleteSlot.startTime)}–${formatTime(deleteSlot.endTime)}`
            : undefined
        }
        confirmLabel="Remove slot"
        hideReason
        onConfirm={confirmDeleteSlot}
      >
        <p className="text-[13px] leading-relaxed text-muted">
          The slot disappears from your schedule and from the public booking page immediately. This cannot be undone.
        </p>
      </ActionModal>

      {/* ---------------------------------------------------- consultation */}
      {consultId && (
        <ConsultationModal
          appointmentId={consultId}
          onClose={() => setConsultId(null)}
          onUpdated={handleConsultUpdated}
        />
      )}
    </DashboardShell>
  );
}

/* ------------------------------------------------------------- subcomponents */

function QuickTile({
  icon,
  title,
  subtitle,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl border border-line bg-bg px-3.5 py-3 text-left transition hover:border-primary/40 hover:bg-surface"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-strong dark:text-primary">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold text-fg">{title}</span>
        <span className="block text-[12px] text-muted">{subtitle}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
    </button>
  );
}

function QueueCard({ appt, onOpen }: { appt: AppointmentDTO; onOpen: () => void }) {
  const paid = appt.paymentStatus === "Paid";
  const actionLabel =
    appt.status === "Completed"
      ? "View consultation"
      : appt.status === "Cancelled"
        ? "View details"
        : appt.status === "In-Progress"
          ? "Continue consultation"
          : paid
            ? "Open consultation"
            : "Awaiting payment";

  return (
    <article className="card flex flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={appt.patientName} size={46} />
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-bold text-fg">{appt.patientName}</h3>
            <p className="truncate text-[12px] text-muted">
              {appt.patientPhone || appt.patientEmail || "No contact details"}
            </p>
            {appt.patientPhone && appt.patientEmail && (
              <p className="truncate text-[11.5px] text-muted">{appt.patientEmail}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <StatusBadge status={appt.status} />
          <StatusBadge status={appt.paymentStatus} />
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" />
          {formatDate(appt.date, { weekday: "short", day: "numeric", month: "short" })} · {formatTime(appt.startTime)}–{formatTime(appt.endTime)}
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

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {appt.attendance && <Badge tone="bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:text-slate-300">Attendance: {appt.attendance}</Badge>}
        {appt.prescription && (
          <Badge tone="bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300">Prescription issued</Badge>
        )}
        {appt.consultationNotes && (
          <Badge tone="bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:text-sky-300">Notes saved</Badge>
        )}
        {appt.reviewed && (
          <Badge tone="bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300">Reviewed by patient</Badge>
        )}
      </div>

      <p className="mt-3 line-clamp-3 flex-1 rounded-xl bg-bg px-3.5 py-2.5 text-[12.5px] leading-relaxed text-muted">
        <span className="font-semibold text-fg">Symptoms: </span>
        {appt.symptoms?.trim() || "No symptoms note was added by the patient."}
      </p>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-[12px] text-muted">{formatDateTime(appt.createdAt)} booked</span>
        <Button size="sm" variant={appt.status === "Confirmed" || appt.status === "In-Progress" ? "primary" : "secondary"} onClick={onOpen}>
          <Stethoscope className="h-3.5 w-3.5" /> {actionLabel}
        </Button>
      </div>
    </article>
  );
}
