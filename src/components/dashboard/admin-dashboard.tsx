"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  ExternalLink,
  FileSearch,
  LayoutDashboard,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Stethoscope,
  Trash2,
  Users,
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
import { DonutChart, RevenueVolumeChart, SpecialtyBarChart } from "@/components/dashboard/charts";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/client";
import { downloadInvoicePdf } from "@/lib/invoice";
import { cn, formatCurrency, formatDate, formatDateTime, formatTime } from "@/lib/utils";
import type {
  AdminAnalytics,
  AppointmentDTO,
  DepartmentDTO,
  DoctorDTO,
  PaymentDTO,
  Role,
  UserDTO,
} from "@/types";

const TABS = ["overview", "verification", "users", "departments", "transactions"] as const;

type AdminDoctor = DoctorDTO & { accountActive?: boolean; rejectionReason?: string; licenseDocument?: string };
type DoctorsResponse = { doctors: AdminDoctor[]; counts: Record<string, number> };
type UsersResponse = {
  users: UserDTO[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  counts: Record<string, number>;
};
type PaymentsResponse = { payments: PaymentDTO[] };
type PaymentDetailResponse = {
  payment: PaymentDTO;
  appointment: AppointmentDTO | null;
  patient: UserDTO | null;
  doctor: DoctorDTO | null;
};

type DoctorAction = "approve" | "reject" | "suspend" | "reactivate" | "toggle-verified";
type AdminAction =
  | { kind: "doctor"; doctor: AdminDoctor; action: DoctorAction }
  | { kind: "user-role"; user: UserDTO; role: Role }
  | { kind: "user-status"; user: UserDTO; active: boolean };

const DOCTOR_FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "suspended", label: "Suspended" },
];

const ROLE_FILTERS = [
  { id: "all", label: "All" },
  { id: "patient", label: "Patients" },
  { id: "operator", label: "Specialists" },
  { id: "admin", label: "Admins" },
];

const PAYMENT_FILTERS = ["All", "Paid", "Pending", "Failed", "Cancelled", "Refunded"];

const DEPARTMENT_ICONS = ["Stethoscope", "HeartPulse", "Brain", "Baby", "Sparkles", "Bone"];
const DEPARTMENT_COLORS = ["teal", "emerald", "sky", "violet", "rose", "amber"];
const EMPTY_DEPARTMENT = { name: "", tagline: "", description: "", icon: "Stethoscope", color: "teal" };

const ROLE_LABEL: Record<string, string> = { patient: "Patient", operator: "Specialist", admin: "Admin" };

function isPdf(url: string) {
  return /\.pdf($|\?)/i.test(url) || url.startsWith("data:application/pdf");
}

export function AdminDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useTabState(TABS, "overview");

  /* analytics */
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);

  /* doctors */
  const [doctors, setDoctors] = useState<AdminDoctor[]>([]);
  const [doctorCounts, setDoctorCounts] = useState<Record<string, number>>({});
  const [doctorStatus, setDoctorStatus] = useState("all");
  const [doctorSearch, setDoctorSearch] = useState("");
  const [doctorQuery, setDoctorQuery] = useState("");
  const [docsLoading, setDocsLoading] = useState(true);

  /* users */
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [userMeta, setUserMeta] = useState({ total: 0, page: 1, pages: 1, counts: {} as Record<string, number> });
  const [userRole, setUserRole] = useState("all");
  const [userSearch, setUserSearch] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [usersLoading, setUsersLoading] = useState(true);

  /* payments */
  const [payments, setPayments] = useState<PaymentDTO[]>([]);
  const [payStatus, setPayStatus] = useState("All");
  const [paySearch, setPaySearch] = useState("");
  const [payQuery, setPayQuery] = useState("");
  const [payLoading, setPayLoading] = useState(true);

  /* departments */
  const [departments, setDepartments] = useState<DepartmentDTO[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentModal, setDepartmentModal] = useState<{ mode: "create" | "edit"; department?: DepartmentDTO } | null>(null);
  const [departmentForm, setDepartmentForm] = useState(EMPTY_DEPARTMENT);
  const [departmentSaving, setDepartmentSaving] = useState(false);
  const [departmentError, setDepartmentError] = useState("");
  const [deleteDepartment, setDeleteDepartment] = useState<DepartmentDTO | null>(null);

  /* shared UI state */
  const [action, setAction] = useState<AdminAction | null>(null);
  const [previewDoc, setPreviewDoc] = useState<AdminDoctor | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (silent = false) => {
    if (!silent) setAnalyticsLoading(true);
    try {
      setAnalytics(await api<AdminAnalytics>("/api/analytics/admin"));
    } catch (err: any) {
      if (!silent) toast.error(err?.message || "Could not load platform analytics.");
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  const loadDoctors = useCallback(async () => {
    setDocsLoading(true);
    try {
      const qs = new URLSearchParams({ status: doctorStatus });
      if (doctorQuery) qs.set("search", doctorQuery);
      const res = await api<DoctorsResponse>(`/api/admin/doctors?${qs.toString()}`);
      setDoctors(res.doctors || []);
      setDoctorCounts(res.counts || {});
    } catch (err: any) {
      toast.error(err?.message || "Could not load specialist applications.");
    } finally {
      setDocsLoading(false);
    }
  }, [doctorStatus, doctorQuery]);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const qs = new URLSearchParams({ role: userRole, page: String(userPage), limit: "10" });
      if (userQuery) qs.set("search", userQuery);
      const res = await api<UsersResponse>(`/api/admin/users?${qs.toString()}`);
      setUsers(res.users || []);
      setUserMeta({ total: res.total || 0, page: res.page || 1, pages: res.pages || 1, counts: res.counts || {} });
    } catch (err: any) {
      toast.error(err?.message || "Could not load users.");
    } finally {
      setUsersLoading(false);
    }
  }, [userRole, userQuery, userPage]);

  const loadPayments = useCallback(async () => {
    setPayLoading(true);
    try {
      const qs = new URLSearchParams();
      if (payStatus !== "All") qs.set("status", payStatus);
      if (payQuery) qs.set("search", payQuery);
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      const res = await api<PaymentsResponse>(`/api/payments${suffix}`);
      setPayments(res.payments || []);
    } catch (err: any) {
      toast.error(err?.message || "Could not load transactions.");
    } finally {
      setPayLoading(false);
    }
  }, [payStatus, payQuery]);

  const loadDepartments = useCallback(async () => {
    setDepartmentsLoading(true);
    try {
      const res = await api<{ departments: DepartmentDTO[] }>("/api/departments");
      setDepartments(res.departments || []);
    } catch (err: any) {
      toast.error(err?.message || "Could not load departments.");
    } finally {
      setDepartmentsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);
  useEffect(() => {
    void loadDoctors();
  }, [loadDoctors]);
  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);
  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);
  useEffect(() => {
    void loadDepartments();
  }, [loadDepartments]);

  /* debounced search */
  useEffect(() => {
    const t = setTimeout(() => setDoctorQuery(doctorSearch.trim()), 400);
    return () => clearTimeout(t);
  }, [doctorSearch]);
  useEffect(() => {
    const t = setTimeout(() => {
      setUserQuery(userSearch.trim());
      setUserPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [userSearch]);
  useEffect(() => {
    const t = setTimeout(() => setPayQuery(paySearch.trim()), 400);
    return () => clearTimeout(t);
  }, [paySearch]);

  /* --------------------------------------------------------------- actions */

  async function runAction(reason: string) {
    if (!action) return;
    if (action.kind === "doctor") {
      const res = await api<{ doctor: AdminDoctor; message: string }>(`/api/admin/doctors/${action.doctor._id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: action.action, reason: reason || undefined }),
      });
      toast.success(res.message || "Specialist updated.");
      setAction(null);
      await Promise.all([loadDoctors(), loadAnalytics(true)]);
    } else if (action.kind === "user-role") {
      const res = await api<{ user: UserDTO; message: string }>(`/api/admin/users/${action.user._id}`, {
        method: "PATCH",
        body: JSON.stringify({ role: action.role }),
      });
      toast.success(res.message || "User role updated.");
      setAction(null);
      await Promise.all([loadUsers(), loadAnalytics(true), loadDoctors()]);
    } else {
      const res = await api<{ user: UserDTO; message: string }>(`/api/admin/users/${action.user._id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: action.active }),
      });
      toast.success(res.message || "Account updated.");
      setAction(null);
      await Promise.all([loadUsers(), loadAnalytics(true)]);
    }
  }

  async function downloadReceipt(paymentId: string) {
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

  /* ---------------------------------------------------------- departments */

  function openDepartmentCreate() {
    setDepartmentForm(EMPTY_DEPARTMENT);
    setDepartmentError("");
    setDepartmentModal({ mode: "create" });
  }

  function openDepartmentEdit(department: DepartmentDTO) {
    setDepartmentForm({
      name: department.name,
      tagline: department.tagline || "",
      description: department.description || "",
      icon: department.icon || "Stethoscope",
      color: department.color || "teal",
    });
    setDepartmentError("");
    setDepartmentModal({ mode: "edit", department });
  }

  async function saveDepartment() {
    if (departmentForm.name.trim().length < 2) {
      setDepartmentError("Enter a department name with at least 2 characters.");
      return;
    }
    const editing = departmentModal?.mode === "edit" ? departmentModal.department : null;
    setDepartmentSaving(true);
    setDepartmentError("");
    try {
      const res = await api<{ message: string }>(editing ? `/api/departments/${editing._id}` : "/api/departments", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          name: departmentForm.name.trim(),
          tagline: departmentForm.tagline.trim(),
          description: departmentForm.description.trim(),
          icon: departmentForm.icon,
          color: departmentForm.color,
        }),
      });
      toast.success(res.message || "Department saved.");
      setDepartmentModal(null);
      await Promise.all([loadDepartments(), loadDoctors(), loadAnalytics(true)]);
    } catch (err: any) {
      setDepartmentError(err?.message || "Could not save this department.");
    } finally {
      setDepartmentSaving(false);
    }
  }

  async function confirmDeleteDepartment() {
    if (!deleteDepartment) return;
    const res = await api<{ message: string }>(`/api/departments/${deleteDepartment._id}`, { method: "DELETE" });
    toast.success(res.message || "Department removed.");
    setDeleteDepartment(null);
    await Promise.all([loadDepartments(), loadAnalytics(true)]);
  }

  const pendingCount = doctorCounts.pending ?? analytics?.pendingVerifications ?? 0;

  const tabs: DashTab[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "verification", label: "Specialist Verification", icon: <BadgeCheck className="h-4 w-4" />, count: pendingCount },
    { id: "users", label: "Users & Roles", icon: <Users className="h-4 w-4" /> },
    { id: "departments", label: "Departments", icon: <Building2 className="h-4 w-4" /> },
    { id: "transactions", label: "Transactions", icon: <CreditCard className="h-4 w-4" /> },
  ];

  const roleData = useMemo(() => {
    if (!analytics) return [];
    const admins = Math.max(0, analytics.totalUsers - analytics.totalPatients - analytics.totalDoctors);
    return [
      { label: "Patients", value: analytics.totalPatients, color: "#0ea5e9" },
      { label: "Specialists", value: analytics.totalDoctors, color: "#0f9b8e" },
      { label: "Admins", value: admins, color: "#8b5cf6" },
    ];
  }, [analytics]);

  const paymentsTotal = useMemo(
    () => payments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
    [payments]
  );

  /* --------------------------------------------------------- action modal */

  const actionModal = useMemo(() => {
    if (!action) return null;
    if (action.kind === "doctor") {
      const { doctor, action: act } = action;
      switch (act) {
        case "approve":
          return {
            title: `Approve ${doctor.name}?`,
            description: `${doctor.specialty || doctor.department} · BMDC ${doctor.licenseNumber || "not provided"}`,
            confirmLabel: "Approve specialist",
            tone: "primary" as const,
            hideReason: true,
            children: (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed text-muted">
                  Approving publishes this specialist in public search, enables slot publishing and adds a verified badge to
                  their profile.
                </p>
                {!doctor.licenseDocument && (
                  <Notice tone="warn">
                    No licence document is attached to this application. Make sure you have verified the BMDC registration
                    number before approving.
                  </Notice>
                )}
              </div>
            ),
          };
        case "reject":
          return {
            title: `Reject ${doctor.name}'s application?`,
            description: "The specialist sees your reason in their dashboard and can correct and resubmit.",
            confirmLabel: "Reject application",
            tone: "danger" as const,
            requireReason: true,
            reasonLabel: "Reason for rejection",
            reasonPlaceholder: "e.g. Licence number does not match the uploaded BMDC certificate.",
          };
        case "suspend":
          return {
            title: `Suspend ${doctor.name}?`,
            description: "Their listing disappears from public search immediately and slot publishing is disabled.",
            confirmLabel: "Suspend specialist",
            tone: "danger" as const,
            reasonLabel: "Reason for suspension",
            reasonPlaceholder: "Shared with the specialist in their dashboard (optional).",
          };
        case "reactivate":
          return {
            title: `Reactivate ${doctor.name}?`,
            description: "The specialist returns to public search as approved and verified.",
            confirmLabel: "Reactivate specialist",
            tone: "primary" as const,
            hideReason: true,
            children: (
              <p className="text-[13px] leading-relaxed text-muted">
                Existing slots and appointments remain untouched. The specialist can publish new slots immediately.
              </p>
            ),
          };
        case "toggle-verified":
          return doctor.verified
            ? {
                title: `Remove the verification badge from ${doctor.name}?`,
                description: "The profile stays live, but the BMDC Verified badge is hidden from patients.",
                confirmLabel: "Remove badge",
                tone: "danger" as const,
                hideReason: true,
              }
            : {
                title: `Add a verification badge to ${doctor.name}?`,
                description: "The BMDC Verified badge will be shown on their public profile, cards and search results.",
                confirmLabel: "Add badge",
                tone: "primary" as const,
                hideReason: true,
              };
      }
    }
    if (action.kind === "user-role") {
      const { user: target, role } = action;
      const promoting = role === "operator" && target.role !== "operator";
      const demoting = target.role === "operator" && role !== "operator";
      return {
        title: `Change ${target.name}'s role to ${ROLE_LABEL[role]}?`,
        description: `${target.email} · currently ${ROLE_LABEL[target.role] || target.role}`,
        confirmLabel: `Change role to ${ROLE_LABEL[role]}`,
        tone: (role === "admin" ? "primary" : demoting ? "danger" : "primary") as "primary" | "danger",
        hideReason: true,
        children: (
          <div className="space-y-3">
            {promoting && (
              <Notice tone="warn">
                A pending specialist profile will be created (or restored) for this user. They must complete their
                credentials and pass verification before appearing in search.
              </Notice>
            )}
            {demoting && (
              <Notice tone="danger">
                Their specialist listing will be suspended and removed from public search. Existing appointments are kept for
                audit.
              </Notice>
            )}
            {role === "admin" && (
              <Notice tone="warn">
                Administrators can verify specialists, change roles, suspend accounts and audit every transaction. Grant this
                role carefully.
              </Notice>
            )}
            <p className="text-[13px] leading-relaxed text-muted">
              Role changes take effect immediately — the user&apos;s next request is authorised with the new role.
            </p>
          </div>
        ),
      };
    }
    const { user: target, active } = action;
    return active
      ? {
          title: `Reactivate ${target.name}'s account?`,
          description: target.email,
          confirmLabel: "Reactivate account",
          tone: "primary" as const,
          hideReason: true,
          children: (
            <p className="text-[13px] leading-relaxed text-muted">
              The user will be able to sign in and use CareSync again with their existing role (
              {ROLE_LABEL[target.role] || target.role}).
            </p>
          ),
        }
      : {
          title: `Suspend ${target.name}'s account?`,
          description: target.email,
          confirmLabel: "Suspend account",
          tone: "danger" as const,
          hideReason: true,
          children: (
            <p className="text-[13px] leading-relaxed text-muted">
              Suspended users cannot sign in, book or manage appointments. Existing records are preserved and the account can
              be reactivated at any time.
            </p>
          ),
        };
  }, [action]);

  /* ---------------------------------------------------------------- render */

  return (
    <DashboardShell
      user={user}
      eyebrow="Admin Console"
      title="Platform overview & governance"
      subtitle="Verify specialists, manage roles and access, monitor revenue and audit every transaction on CareSync."
      icon={<ShieldCheck className="h-6 w-6" />}
      tabs={tabs}
      tab={tab}
      onTab={(next) => setTab(next)}
    >
      {/* ------------------------------------------------------------ overview */}
      {tab === "overview" && (
        <>
          {analyticsLoading && !analytics ? (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="skeleton h-[116px] rounded-2xl" />
                ))}
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            </div>
          ) : !analytics ? (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" />}
              title="Analytics could not be loaded"
              description="There was a problem reaching the analytics service."
              action={
                <Button onClick={() => loadAnalytics()}>
                  Try again
                </Button>
              }
            />
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <StatCard
                  label="Total revenue"
                  value={formatCurrency(analytics.totalRevenue)}
                  detail="Paid transactions across the platform"
                  icon={<Wallet className="h-5 w-5" />}
                />
                <StatCard
                  label="Registered users"
                  value={analytics.totalUsers}
                  detail={`${analytics.totalPatients} patients · ${analytics.totalDoctors} specialists`}
                  icon={<Users className="h-5 w-5" />}
                  tone="accent"
                />
                <StatCard
                  label="Active appointments"
                  value={analytics.activeAppointments}
                  detail="Pending, confirmed or in progress"
                  icon={<Stethoscope className="h-5 w-5" />}
                  tone="amber"
                />
                <StatCard
                  label="Completed consultations"
                  value={analytics.completedAppointments}
                  detail="Successfully closed visits"
                  icon={<CheckCircle2 className="h-5 w-5" />}
                />
                <StatCard
                  label="Pending verifications"
                  value={analytics.pendingVerifications}
                  detail={analytics.pendingVerifications > 0 ? "Specialists waiting for review" : "Review queue is clear"}
                  icon={<BadgeCheck className="h-5 w-5" />}
                  tone={analytics.pendingVerifications > 0 ? "rose" : "primary"}
                />
                <StatCard
                  label="Average rating"
                  value={analytics.avgRating ? Number(analytics.avgRating).toFixed(1) : "—"}
                  detail="Across all patient reviews"
                  icon={<Star className="h-5 w-5" />}
                  tone="amber"
                />
              </div>

              {analytics.pendingVerifications > 0 && (
                <Notice tone="warn" icon={<ShieldAlert className="h-4 w-4" />}>
                  <strong>{analytics.pendingVerifications} specialist application{analytics.pendingVerifications > 1 ? "s are" : " is"} waiting for verification.</strong>{" "}
                  Review BMDC licences and documents to keep the marketplace trustworthy.{" "}
                  <button type="button" onClick={() => setTab("verification")} className="font-bold underline">
                    Open verification queue
                  </button>
                </Notice>
              )}

              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <Panel
                  title="Revenue & appointment volume"
                  description="Platform-wide paid transactions over the last six months."
                >
                  <RevenueVolumeChart data={analytics.monthly} height={290} />
                </Panel>
                <Panel title="Community mix" description="Registered accounts by role.">
                  <DonutChart data={roleData} centerLabel="users" height={200} />
                  <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
                    <KeyValue label="Patients" value={analytics.totalPatients} />
                    <KeyValue label="Specialists" value={analytics.totalDoctors} />
                  </div>
                </Panel>
              </div>

              <div className="grid items-start gap-6 lg:grid-cols-2">
                <Panel
                  title="Top specialties by paid volume"
                  description="Departments ranked by revenue from completed payments."
                >
                  <SpecialtyBarChart data={analytics.topSpecialties} />
                </Panel>

                <Panel
                  title="Recent transactions"
                  description="Newest payments across the platform."
                  action={
                    <Button size="sm" variant="secondary" onClick={() => setTab("transactions")}>
                      Audit all <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  }
                  bodyClassName="p-0 sm:p-0"
                >
                  {analytics.recentPayments.length === 0 ? (
                    <p className="px-6 py-10 text-center text-[13px] text-muted">No transactions have been recorded yet.</p>
                  ) : (
                    <div className="divide-line">
                      {analytics.recentPayments.map((p) => (
                        <div key={p._id} className="flex flex-wrap items-center gap-3 px-5 py-3 sm:px-6">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-bold text-fg">{p.bookingRef}</p>
                            <p className="truncate text-[12px] text-muted">
                              {p.appointmentInfo?.patientName || "Patient"} → {p.appointmentInfo?.doctorName || "Specialist"}
                            </p>
                            <p className="text-[11.5px] text-muted">{formatDateTime(p.createdAt)}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[13.5px] font-extrabold text-fg">{formatCurrency(p.amount)}</span>
                            <StatusBadge status={p.status} />
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => downloadReceipt(p._id)}
                              loading={busyKey === `pdf:${p._id}`}
                              aria-label={`Download receipt ${p.bookingRef}`}
                            >
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          )}
        </>
      )}

      {/* -------------------------------------------------------- verification */}
      {tab === "verification" && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5 w-fit">
              {DOCTOR_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDoctorStatus(f.id)}
                  className={cn(
                    "rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition",
                    doctorStatus === f.id
                      ? "bg-primary text-primary-fg shadow-sm"
                      : "text-muted hover:bg-surface-2 hover:text-fg"
                  )}
                >
                  {f.label} <span className="opacity-70">({doctorCounts[f.id] ?? 0})</span>
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                value={doctorSearch}
                onChange={(e) => setDoctorSearch(e.target.value)}
                placeholder="Search name, licence, clinic or email…"
                className="pl-10"
                aria-label="Search specialists"
              />
            </div>
          </div>

          {docsLoading && doctors.length === 0 ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : doctors.length === 0 ? (
            <EmptyState
              icon={<FileSearch className="h-5 w-5" />}
              title={doctorQuery ? "No specialists match your search" : "No applications in this view"}
              description={
                doctorQuery
                  ? "Try a different name, BMDC licence number, clinic or email address."
                  : "Specialist applications will appear here as soon as operators register or are promoted."
              }
              action={
                doctorQuery || doctorStatus !== "all" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setDoctorSearch("");
                      setDoctorStatus("all");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className={cn("grid gap-5 lg:grid-cols-2", docsLoading && "opacity-60")}>
              {doctors.map((doc) => (
                <article key={doc._id} className="card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <Avatar src={doc.image} name={doc.name} size={54} className="rounded-2xl" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[15px] font-bold text-fg">{doc.name}</h3>
                          {doc.verified && doc.status === "approved" && (
                            <Badge className="gap-1">
                              <BadgeCheck className="h-3.5 w-3.5" /> Verified
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[12.5px] font-semibold text-primary-strong dark:text-primary">
                          {doc.specialty || doc.department}
                        </p>
                        <p className="truncate text-[12px] text-muted">
                          {doc.email || "No email on file"} · {doc.department}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <StatusBadge status={doc.status} />
                      {doc.accountActive === false && (
                        <Badge tone="bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:text-rose-300">Sign-in disabled</Badge>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 rounded-xl border border-line bg-bg p-3.5 sm:grid-cols-2">
                    <KeyValue label="BMDC registration" value={doc.licenseNumber || "Not provided"} />
                    <KeyValue label="Submitted" value={formatDate(doc.createdAt)} />
                    <KeyValue label="Experience & fee" value={`${doc.experienceYears || 0} yrs · ${formatCurrency(doc.fee)}`} />
                    <KeyValue label="Clinic" value={`${doc.clinicName || "—"}${doc.location ? `, ${doc.location}` : ""}`} />
                  </div>

                  {doc.bio && <p className="mt-3 line-clamp-3 text-[12.5px] leading-relaxed text-muted">{doc.bio}</p>}

                  {doc.rejectionReason && doc.status !== "approved" && (
                    <div className="mt-3">
                      <Notice tone={doc.status === "rejected" ? "danger" : "warn"}>
                        <strong>{doc.status === "rejected" ? "Rejection note: " : "Moderation note: "}</strong>
                        {doc.rejectionReason}
                      </Notice>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    {doc.licenseDocument ? (
                      <Button size="sm" variant="secondary" onClick={() => setPreviewDoc(doc)}>
                        <FileSearch className="h-3.5 w-3.5" /> Preview licence
                      </Button>
                    ) : (
                      <span className="inline-flex h-9 items-center rounded-xl border border-dashed border-line px-3 text-[12px] font-semibold text-muted">
                        No licence document attached
                      </span>
                    )}
                    {doc.certificateUrl && (
                      <a
                        href={doc.certificateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-[12.5px] font-semibold text-fg transition hover:border-primary/40"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Certificate
                      </a>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                    {(doc.status === "pending" || doc.status === "rejected") && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => setAction({ kind: "doctor", doctor: doc, action: "approve" })}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="text-rose-700 hover:border-rose-400 dark:text-rose-300"
                          onClick={() => setAction({ kind: "doctor", doctor: doc, action: "reject" })}
                        >
                          Reject with reason
                        </Button>
                      </>
                    )}
                    {doc.status === "approved" && (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setAction({ kind: "doctor", doctor: doc, action: "toggle-verified" })}
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          {doc.verified ? "Remove verified badge" : "Add verified badge"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-300"
                          onClick={() => setAction({ kind: "doctor", doctor: doc, action: "suspend" })}
                        >
                          <ShieldAlert className="h-3.5 w-3.5" /> Suspend
                        </Button>
                      </>
                    )}
                    {doc.status === "suspended" && (
                      <Button
                        size="sm"
                        onClick={() => setAction({ kind: "doctor", doctor: doc, action: "reactivate" })}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Reactivate
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* --------------------------------------------------------------- users */}
      {tab === "users" && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5 w-fit">
              {ROLE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setUserRole(f.id);
                    setUserPage(1);
                  }}
                  className={cn(
                    "rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition",
                    userRole === f.id ? "bg-primary text-primary-fg shadow-sm" : "text-muted hover:bg-surface-2 hover:text-fg"
                  )}
                >
                  {f.label} <span className="opacity-70">({userMeta.counts[f.id] ?? 0})</span>
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, email, phone or city…"
                className="pl-10"
                aria-label="Search users"
              />
            </div>
          </div>

          <Panel bodyClassName="p-0 sm:p-0">
            {usersLoading && users.length === 0 ? (
              <div className="space-y-3 p-5 sm:p-6">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="skeleton h-12 rounded-xl" />
                ))}
              </div>
            ) : users.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No users found"
                description={
                  userQuery
                    ? "No account matches your search. Try a different name, email, phone or city."
                    : "No accounts exist with this role yet."
                }
                className="m-5 border-0 sm:m-6"
              />
            ) : (
              <>
                {/* Desktop table */}
                <div className={cn("hidden overflow-x-auto md:block", usersLoading && "opacity-60")}>
                  <table className="w-full min-w-[820px] text-left text-[13px]">
                    <thead className="border-b border-line bg-bg text-[11px] font-bold uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-5 py-3 sm:px-6">User</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Joined</th>
                        <th className="px-4 py-3 text-right sm:px-6">Account access</th>
                      </tr>
                    </thead>
                    <tbody className="divide-line">
                      {users.map((u) => {
                        const self = user?.id === u._id;
                        const active = u.isActive !== false;
                        return (
                          <tr key={u._id} className="align-middle">
                            <td className="px-5 py-3.5 sm:px-6">
                              <div className="flex items-center gap-3">
                                <Avatar src={u.image} name={u.name} size={38} />
                                <div className="min-w-0">
                                  <p className="truncate font-bold text-fg">
                                    {u.name} {self && <span className="ml-1 text-[11px] font-semibold text-primary">(you)</span>}
                                  </p>
                                  <p className="truncate text-[12px] text-muted">{u.email}</p>
                                  {(u.phone || u.city) && (
                                    <p className="truncate text-[11.5px] text-muted">{[u.phone, u.city].filter(Boolean).join(" · ")}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <Select
                                value={u.role}
                                disabled={self || Boolean(action)}
                                aria-label={`Role for ${u.name}`}
                                className="h-9 w-[132px] text-[12.5px] font-semibold"
                                onChange={(e) => {
                                  const next = e.target.value as Role;
                                  if (next !== u.role) setAction({ kind: "user-role", user: u, role: next });
                                }}
                              >
                                <option value="patient">Patient</option>
                                <option value="operator">Specialist</option>
                                <option value="admin">Admin</option>
                              </Select>
                            </td>
                            <td className="px-4 py-3.5">
                              <Badge
                                tone={
                                  active
                                    ? "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300"
                                    : "bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:text-rose-300"
                                }
                              >
                                {active ? "Active" : "Suspended"}
                              </Badge>
                            </td>
                            <td className="px-4 py-3.5 text-[12.5px] text-muted">{formatDate(u.createdAt)}</td>
                            <td className="px-4 py-3.5 text-right sm:px-6">
                              <Button
                                size="sm"
                                variant={active ? "ghost" : "soft"}
                                disabled={self}
                                title={self ? "You cannot suspend your own account." : undefined}
                                className={active ? "text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-300" : undefined}
                                onClick={() => setAction({ kind: "user-status", user: u, active: !active })}
                              >
                                {active ? "Suspend" : "Reactivate"}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className={cn("space-y-3 p-4 md:hidden", usersLoading && "opacity-60")}>
                  {users.map((u) => {
                    const self = user?.id === u._id;
                    const active = u.isActive !== false;
                    return (
                      <div key={u._id} className="rounded-2xl border border-line bg-bg p-4">
                        <div className="flex items-start gap-3">
                          <Avatar src={u.image} name={u.name} size={42} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-bold text-fg">
                              {u.name} {self && <span className="text-[11px] font-semibold text-primary">(you)</span>}
                            </p>
                            <p className="truncate text-[12px] text-muted">{u.email}</p>
                            <p className="mt-0.5 text-[11.5px] text-muted">Joined {formatDate(u.createdAt)}</p>
                          </div>
                          <span className={cn("text-[12px] font-bold", active ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300")}>
                            {active ? "Active" : "Suspended"}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                          <Select
                            value={u.role}
                            disabled={self || Boolean(action)}
                            aria-label={`Role for ${u.name}`}
                            className="h-9 flex-1 text-[12.5px] font-semibold"
                            onChange={(e) => {
                              const next = e.target.value as Role;
                              if (next !== u.role) setAction({ kind: "user-role", user: u, role: next });
                            }}
                          >
                            <option value="patient">Patient</option>
                            <option value="operator">Specialist</option>
                            <option value="admin">Admin</option>
                          </Select>
                          <Button
                            size="sm"
                            variant={active ? "ghost" : "soft"}
                            disabled={self}
                            className={active ? "text-rose-600 dark:text-rose-300" : undefined}
                            onClick={() => setAction({ kind: "user-status", user: u, active: !active })}
                          >
                            {active ? "Suspend" : "Reactivate"}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 sm:px-6">
                  <p className="text-[12.5px] text-muted">
                    Page <strong className="text-fg">{userMeta.page}</strong> of <strong className="text-fg">{userMeta.pages}</strong> ·{" "}
                    {userMeta.total} user{userMeta.total === 1 ? "" : "s"}
                    {userQuery ? ` matching “${userQuery}”` : ""}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={userMeta.page <= 1 || usersLoading}
                      onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={userMeta.page >= userMeta.pages || usersLoading}
                      onClick={() => setUserPage((p) => Math.min(userMeta.pages, p + 1))}
                    >
                      Next <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Panel>
        </div>
      )}

      {/* -------------------------------------------------------- departments */}
      {tab === "departments" && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-fg">Departments &amp; specialties</h2>
              <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">
                Departments power the public showcase, specialist search filters and AI triage suggestions. Renaming a
                department moves every assigned specialist profile with it.
              </p>
            </div>
            <Button onClick={openDepartmentCreate} className="shrink-0">
              <Plus className="h-4 w-4" /> Add department
            </Button>
          </div>

          {departmentsLoading && departments.length === 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} className="min-h-[220px]" />
              ))}
            </div>
          ) : departments.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title="No departments yet"
              description="Create your first department so specialists can select it during registration."
              action={
                <Button onClick={openDepartmentCreate}>
                  <Plus className="h-4 w-4" /> Add department
                </Button>
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {departments.map((dept) => (
                <article key={dept._id} className="card flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-[15px] font-bold text-fg">{dept.name}</h3>
                        <p className="truncate text-[12px] text-muted">{dept.tagline || "No tagline yet"}</p>
                      </div>
                    </div>
                    <Badge>{dept.doctorCount ?? 0} specialists</Badge>
                  </div>

                  <p className="mt-3 line-clamp-3 text-[12.5px] leading-relaxed text-muted">
                    {dept.description || "No description yet. Add one so patients understand what this department treats."}
                  </p>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                    <div className="text-[12px] text-muted">
                      {typeof dept.fromFee === "number" ? (
                        <>From <strong className="font-bold text-fg">{formatCurrency(dept.fromFee)}</strong></>
                      ) : (
                        "No specialist fees yet"
                      )}
                      {typeof dept.avgRating === "number" && (
                        <span className="ml-2 inline-flex items-center gap-1">
                          <Star className="h-3 w-3 text-amber-500" /> {dept.avgRating}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => openDepartmentEdit(dept)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                        onClick={() => setDeleteDepartment(dept)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* -------------------------------------------------------- transactions */}
      {tab === "transactions" && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-surface p-1.5 w-fit">
              {PAYMENT_FILTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setPayStatus(s)}
                  className={cn(
                    "rounded-xl px-3.5 py-2 text-[12.5px] font-bold transition",
                    payStatus === s ? "bg-primary text-primary-fg shadow-sm" : "text-muted hover:bg-surface-2 hover:text-fg"
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder="Search booking reference or transaction ID…"
                className="pl-10"
                aria-label="Search transactions"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Transactions listed" value={payments.length} detail="Matching the current filters" icon={<CreditCard className="h-5 w-5" />} />
            <StatCard label="Listed value" value={formatCurrency(paymentsTotal)} detail="Gross amount of listed transactions" icon={<Wallet className="h-5 w-5" />} tone="accent" />
            <StatCard
              label="Paid value"
              value={formatCurrency(payments.filter((p) => p.status === "Paid").reduce((s, p) => s + Number(p.amount || 0), 0))}
              detail={`${payments.filter((p) => p.status === "Paid").length} successful payments listed`}
              icon={<CheckCircle2 className="h-5 w-5" />}
              tone="amber"
            />
          </div>

          <Panel title="Transaction audit log" description="Every payment attempt on CareSync with its gateway reference and downloadable invoice." bodyClassName="p-0 sm:p-0">
            {payLoading && payments.length === 0 ? (
              <div className="space-y-3 p-5 sm:p-6">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="skeleton h-12 rounded-xl" />
                ))}
              </div>
            ) : payments.length === 0 ? (
              <EmptyState
                icon={<CreditCard className="h-5 w-5" />}
                title="No transactions found"
                description={
                  payQuery || payStatus !== "All"
                    ? "No payment matches these filters. Try another status or clear the search."
                    : "Transactions will appear here as soon as patients pay for consultations."
                }
                action={
                  payQuery || payStatus !== "All" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setPaySearch("");
                        setPayStatus("All");
                      }}
                    >
                      Clear filters
                    </Button>
                  ) : undefined
                }
                className="m-5 border-0 sm:m-6"
              />
            ) : (
              <>
                <div className={cn("hidden overflow-x-auto md:block", payLoading && "opacity-60")}>
                  <table className="w-full min-w-[960px] text-left text-[13px]">
                    <thead className="border-b border-line bg-bg text-[11px] font-bold uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-5 py-3 sm:px-6">Reference</th>
                        <th className="px-4 py-3">Patient → Specialist</th>
                        <th className="px-4 py-3">Consultation</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3">Gateway</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right sm:px-6">Invoice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-line">
                      {payments.map((p) => {
                        const info = p.appointmentInfo;
                        return (
                          <tr key={p._id} className="align-middle">
                            <td className="px-5 py-3.5 sm:px-6">
                              <p className="font-bold text-fg">{p.bookingRef}</p>
                              <p className="text-[11.5px] text-muted">{formatDateTime(p.createdAt)}</p>
                              {p.transactionId && <p className="mt-0.5 text-[11.5px] text-muted">Txn: {p.transactionId}</p>}
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="font-semibold text-fg">{info?.patientName || "—"}</p>
                              <p className="text-[12px] text-muted">→ {info?.doctorName || "—"}</p>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="text-[12.5px] font-semibold text-fg">{info?.department || "—"}</p>
                              <p className="text-[12px] text-muted">
                                {info?.date ? `${formatDate(info.date)}${info?.startTime ? ` · ${formatTime(info.startTime)}` : ""}` : "—"}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-right font-extrabold text-fg">{formatCurrency(p.amount)}</td>
                            <td className="px-4 py-3.5 text-[12.5px] font-semibold text-muted">
                              {p.gateway === "sslcommerz" ? "SSLCommerz" : p.gateway === "stripe" ? "Stripe" : "Sandbox"}
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusBadge status={p.status} />
                            </td>
                            <td className="px-4 py-3.5 text-right sm:px-6">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => downloadReceipt(p._id)}
                                loading={busyKey === `pdf:${p._id}`}
                              >
                                <Download className="h-3.5 w-3.5" /> Receipt
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className={cn("divide-line md:hidden", payLoading && "opacity-60")}>
                  {payments.map((p) => {
                    const info = p.appointmentInfo;
                    return (
                      <div key={p._id} className="px-5 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-bold text-fg">{p.bookingRef}</p>
                            <p className="truncate text-[12px] text-muted">
                              {info?.patientName || "Patient"} → {info?.doctorName || "Specialist"}
                            </p>
                            <p className="text-[11.5px] text-muted">
                              {info?.date ? `${formatDate(info.date)} · ` : ""}
                              {formatDateTime(p.createdAt)}
                            </p>
                            {p.transactionId && <p className="truncate text-[11px] text-muted">Txn: {p.transactionId}</p>}
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-[14px] font-extrabold text-fg">{formatCurrency(p.amount)}</p>
                            <div className="mt-1">
                              <StatusBadge status={p.status} />
                            </div>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <span className="text-[12px] font-semibold text-muted">
                            {p.gateway === "sslcommerz" ? "SSLCommerz" : p.gateway === "stripe" ? "Stripe" : "CareSync Sandbox"}
                          </span>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => downloadReceipt(p._id)}
                            loading={busyKey === `pdf:${p._id}`}
                          >
                            <Download className="h-3.5 w-3.5" /> Receipt PDF
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Panel>
        </div>
      )}

      {/* -------------------------------------------------- department modal */}
      <Modal
        open={Boolean(departmentModal)}
        onClose={() => {
          if (!departmentSaving) setDepartmentModal(null);
        }}
        title={departmentModal?.mode === "edit" ? "Edit department" : "Add a department"}
        description="Departments appear on the homepage, in specialist filters and as registration options."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setDepartmentModal(null)} disabled={departmentSaving}>
              Cancel
            </Button>
            <Button onClick={saveDepartment} loading={departmentSaving}>
              {departmentModal?.mode === "edit" ? "Save changes" : "Create department"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {departmentError && <ErrorNote message={departmentError} />}
          <Field label="Department name" required>
            <Input
              value={departmentForm.name}
              onChange={(e) => setDepartmentForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Endocrinology"
              autoFocus
              maxLength={60}
            />
          </Field>
          <Field label="Tagline" hint="Shown under the department name">
            <Input
              value={departmentForm.tagline}
              onChange={(e) => setDepartmentForm((f) => ({ ...f, tagline: e.target.value }))}
              placeholder="e.g. Hormones, diabetes and thyroid care"
              maxLength={120}
            />
          </Field>
          <Field label="Description" hint={`${departmentForm.description.length}/600`}>
            <Textarea
              value={departmentForm.description}
              onChange={(e) => setDepartmentForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="What conditions this department treats and when patients should choose it."
              maxLength={600}
              className="min-h-[96px]"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Icon">
              <Select
                value={departmentForm.icon}
                onChange={(e) => setDepartmentForm((f) => ({ ...f, icon: e.target.value }))}
              >
                {DEPARTMENT_ICONS.map((icon) => (
                  <option key={icon} value={icon}>{icon}</option>
                ))}
              </Select>
            </Field>
            <Field label="Accent colour">
              <Select
                value={departmentForm.color}
                onChange={(e) => setDepartmentForm((f) => ({ ...f, color: e.target.value }))}
              >
                {DEPARTMENT_COLORS.map((color) => (
                  <option key={color} value={color}>{color}</option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      </Modal>

      {deleteDepartment && (
        <ActionModal
          open
          onClose={() => setDeleteDepartment(null)}
          title={`Delete ${deleteDepartment.name}?`}
          description={
            deleteDepartment.doctorCount
              ? `${deleteDepartment.doctorCount} specialist${deleteDepartment.doctorCount === 1 ? " is" : "s are"} assigned to this department.`
              : "This department has no assigned specialists."
          }
          confirmLabel="Delete department"
          hideReason
          onConfirm={confirmDeleteDepartment}
        >
          <p className="text-[13px] leading-relaxed text-muted">
            Deleting a department removes it from the homepage showcase, specialist filters and registration options.
            {deleteDepartment.doctorCount
              ? " Move its specialists to another department first — CareSync will block the deletion while any are assigned."
              : " This action cannot be undone."}
          </p>
        </ActionModal>
      )}

      {/* --------------------------------------------------- licence preview */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc ? `${previewDoc.name} — BMDC licence` : "Licence document"}
        description={previewDoc ? `Registration ${previewDoc.licenseNumber || "not provided"} · ${previewDoc.department}` : undefined}
        wide
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            {previewDoc?.licenseDocument && (
              <a
                href={previewDoc.licenseDocument}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-semibold text-fg transition hover:border-primary/40"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open in new tab
              </a>
            )}
            <Button size="sm" onClick={() => setPreviewDoc(null)}>
              Close
            </Button>
          </div>
        }
      >
        {previewDoc?.licenseDocument ? (
          isPdf(previewDoc.licenseDocument) ? (
            <iframe
              src={previewDoc.licenseDocument}
              title={`${previewDoc.name} licence document`}
              className="h-[65vh] w-full rounded-xl border border-line bg-white"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewDoc.licenseDocument}
              alt={`${previewDoc.name} BMDC licence document`}
              className="mx-auto max-h-[70vh] w-auto rounded-xl border border-line bg-white object-contain"
            />
          )
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-[13px] text-muted">
            No licence document has been uploaded for this specialist.
          </p>
        )}
      </Modal>

      {/* ------------------------------------------------------- action modal */}
      {action && actionModal && (
        <ActionModal
          open
          onClose={() => setAction(null)}
          title={actionModal.title}
          description={actionModal.description}
          confirmLabel={actionModal.confirmLabel}
          tone={actionModal.tone}
          hideReason={actionModal.hideReason}
          requireReason={actionModal.requireReason}
          reasonLabel={actionModal.reasonLabel}
          reasonPlaceholder={actionModal.reasonPlaceholder}
          onConfirm={runAction}
        >
          {actionModal.children}
        </ActionModal>
      )}
    </DashboardShell>
  );
}
