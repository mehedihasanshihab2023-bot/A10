"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Eye, EyeOff, Stethoscope, Upload, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Avatar, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/client";
import { cn, isValidEmail } from "@/lib/utils";
import type { DepartmentDTO, SessionUser } from "@/types";

const FALLBACK_DEPARTMENTS = ["Cardiology", "Neurology", "Pediatrics", "Dermatology", "Orthopedics", "General Medicine"];
const CITIES = ["Dhaka", "Chattogram", "Sylhet", "Khulna", "Rajshahi", "Barishal", "Rangpur", "Mymensingh", "Cox's Bazar"];

/** A full http(s) URL, an uploaded image (/api/uploads/...), or a path served from /public. */
function isImageValue(value: string) {
  return /^https?:\/\//i.test(value) || /^\/(?!\/)[A-Za-z0-9._~\-\/%]+$/.test(value);
}

/** Turns a local project path inside /public (e.g. D:\app\public\profiles\me.webp) into a served URL. */
function normalizeImageInput(raw: string) {
  const value = raw.trim();
  if (!value) return "";
  const match = value.match(/[\\/]public[\\/](.+)$/i);
  if (match && (/^[A-Za-z]:[\\/]/.test(value) || value.startsWith("/") || value.startsWith("\\"))) {
    return "/" + match[1].replace(/\\/g, "/");
  }
  return value;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
    </svg>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { setUser } = useAuth();

  const [role, setRole] = useState<"patient" | "operator">("patient");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    image: "",
    department: "Cardiology",
    specialty: "",
    summary: "",
    clinicName: "",
    location: "Dhaka",
    fee: "800",
    licenseNumber: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [departments, setDepartments] = useState<string[]>(FALLBACK_DEPARTMENTS);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api<{ departments: DepartmentDTO[] }>("/api/departments")
      .then((data) => {
        const names = (data.departments || []).map((d) => d.name);
        if (names.length) setDepartments(names);
      })
      .catch(() => {});
  }, []);

  const rules = {
    length: form.password.length >= 6,
    upper: /[A-Z]/.test(form.password),
    lower: /[a-z]/.test(form.password),
  };

  function update(key: string, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (form.name.trim().length < 2) e.name = "Please enter your full name.";
    if (!isValidEmail(form.email.trim())) e.email = "Enter a valid email address.";
    if (!rules.length) e.password = "Password must be at least 6 characters.";
    else if (!rules.upper) e.password = "Include at least one uppercase letter.";
    else if (!rules.lower) e.password = "Include at least one lowercase letter.";
    const imageValue = normalizeImageInput(form.image);
    if (imageValue && !isImageValue(imageValue)) {
      e.image = "Enter an http(s) image URL, a path inside /public (e.g. /profiles/photo.webp), or upload a photo.";
    }
    if (role === "operator") {
      if (!form.department) e.department = "Choose your department.";
      if (!form.clinicName.trim()) e.clinicName = "Enter your clinic or hospital name.";
      if (!form.location.trim()) e.location = "Choose your city.";
      if (!form.licenseNumber.trim()) e.licenseNumber = "Enter your BMDC registration number.";
      const feeNum = Number(form.fee);
      if (!Number.isFinite(feeNum) || feeNum < 100) e.fee = "Consultation fee must be at least ৳100.";
      if (form.specialty.trim() && form.specialty.trim().length < 3) e.specialty = "Specialty looks too short.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
      toast.error("Please choose a PNG, JPG, WebP or GIF image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("image", file);
      const uploaded = await api<{ url: string; provider?: string; message?: string }>("/api/auth/avatar", {
        method: "POST",
        body,
      });
      update("image", uploaded.url);
      toast.success(uploaded.provider === "imgbb" ? "Photo uploaded to ImgBB." : "Photo uploaded successfully.");
    } catch (err: any) {
      toast.error(err?.message || "Could not upload the photo.");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) {
      toast.error("Please fix the highlighted fields.");
      return;
    }
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role,
        image: normalizeImageInput(form.image),
      };
      if (role === "operator") {
        payload.department = form.department;
        payload.specialty = form.specialty.trim();
        payload.bio = form.summary.trim();
        payload.clinicName = form.clinicName.trim();
        payload.location = form.location;
        payload.fee = Number(form.fee);
        payload.licenseNumber = form.licenseNumber.trim();
      }
      const data = await api<{ user: SessionUser; message: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setUser(data.user);
      if (data.user.role === "operator") {
        toast.success("Account created! Your specialist application is now pending verification.");
      } else {
        toast.success(`Welcome to CareSync, ${data.user.name.split(" ")[0]}! Your account is ready.`);
      }
      router.push(data.user.role === "operator" ? "/dashboard/operator" : "/dashboard/patient");
      router.refresh();
    } catch (err: any) {
      const message = err?.message || "Registration failed. Please try again.";
      if (/already exists/i.test(message)) {
        setErrors((e) => ({ ...e, email: message }));
      }
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  const ruleItems = [
    { ok: rules.length, label: "At least 6 characters" },
    { ok: rules.upper, label: "One uppercase letter (A–Z)" },
    { ok: rules.lower, label: "One lowercase letter (a–z)" },
  ];

  return (
    <AuthShell
      title="Create your CareSync account"
      subtitle="Book verified specialists in minutes — or join as a specialist to manage your own schedule."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-primary-strong hover:underline dark:text-primary">
            Sign in instead
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <span className="mb-1.5 block text-[13px] font-semibold text-fg">I am registering as</span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setRole("patient")}
              aria-pressed={role === "patient"}
              className={cn(
                "flex items-center gap-2.5 rounded-xl border p-3 text-left transition",
                role === "patient"
                  ? "border-primary bg-primary-soft ring-2 ring-primary/20"
                  : "border-line bg-surface hover:border-primary/40"
              )}
            >
              <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg", role === "patient" ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted")}>
                <UserRound className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
              </span>
              <span>
                <span className="block text-[13px] font-bold text-fg">Patient</span>
                <span className="block text-[11px] leading-tight text-muted">Book consultations</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRole("operator")}
              aria-pressed={role === "operator"}
              className={cn(
                "flex items-center gap-2.5 rounded-xl border p-3 text-left transition",
                role === "operator"
                  ? "border-primary bg-primary-soft ring-2 ring-primary/20"
                  : "border-line bg-surface hover:border-primary/40"
              )}
            >
              <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg", role === "operator" ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted")}>
                <Stethoscope className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
              </span>
              <span>
                <span className="block text-[13px] font-bold text-fg">Doctor / Clinic</span>
                <span className="block text-[11px] leading-tight text-muted">Manage your practice</span>
              </span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required error={errors.name}>
            <Input
              placeholder={role === "operator" ? "Dr. Full Name" : "e.g. Rahim Uddin"}
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              autoComplete="name"
            />
          </Field>
          <Field label="Email address" required error={errors.email}>
            <Input
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => update("email", e.target.value)}
              autoComplete="email"
            />
          </Field>
        </div>

        <Field label="Password" required error={errors.password}>
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="Create a strong password"
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              autoComplete="new-password"
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition hover:text-fg"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
            {ruleItems.map((item) => (
              <span
                key={item.label}
                className={cn(
                  "inline-flex items-center gap-1.5 text-[11.5px] font-medium",
                  item.ok ? "text-emerald-600 dark:text-emerald-400" : "text-muted"
                )}
              >
                {item.ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                {item.label}
              </span>
            ))}
          </span>
        </Field>

        <div>
          <Field label="Profile image" hint="Optional — paste a URL or upload" error={errors.image}>
            <Input
              type="text"
              inputMode="url"
              placeholder="https://example.com/photo.jpg or /profiles/profile-photo.webp"
              value={form.image}
              onChange={(e) => update("image", e.target.value)}
              onBlur={() => {
                const normalized = normalizeImageInput(form.image);
                if (normalized !== form.image) update("image", normalized);
              }}
            />
          </Field>
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={pickPhoto}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={uploading}
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" /> Upload photo
            </Button>
            {form.image.trim() && (
              <Avatar src={normalizeImageInput(form.image)} name={form.name || "Preview"} size={36} />
            )}
            <span className="text-[11.5px] text-muted">PNG, JPG, WebP or GIF up to 5 MB</span>
          </div>
        </div>

        {role === "operator" && (
          <div className="rounded-2xl border border-line bg-bg p-4">
            <p className="text-[12.5px] font-bold text-fg">Specialist application details</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
              Our clinical operations team verifies your BMDC registration before your profile appears in search.
              You can add documents and a full biography from your dashboard after signing up.
            </p>
            <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
              <Field label="Department" required error={errors.department}>
                <Select value={form.department} onChange={(e) => update("department", e.target.value)}>
                  {Array.from(new Set([...departments, ...FALLBACK_DEPARTMENTS])).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Specialty / sub-specialty" error={errors.specialty}>
                <Input
                  placeholder="e.g. Interventional Cardiology"
                  value={form.specialty}
                  onChange={(e) => update("specialty", e.target.value)}
                />
              </Field>
              <Field label="Clinic / hospital" required error={errors.clinicName}>
                <Input
                  placeholder="e.g. Lakeshore Cardiac Centre"
                  value={form.clinicName}
                  onChange={(e) => update("clinicName", e.target.value)}
                />
              </Field>
              <Field label="City" required error={errors.location}>
                <Select value={form.location} onChange={(e) => update("location", e.target.value)}>
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Consultation fee (BDT)" required error={errors.fee}>
                <Input
                  type="number"
                  min={100}
                  step={50}
                  value={form.fee}
                  onChange={(e) => update("fee", e.target.value)}
                />
              </Field>
              <Field label="BMDC registration no." required error={errors.licenseNumber}>
                <Input
                  placeholder="e.g. BMDC-A-12345"
                  value={form.licenseNumber}
                  onChange={(e) => update("licenseNumber", e.target.value)}
                />
              </Field>
            </div>
            <Field label="Short professional summary" hint="Optional — can be added later" className="mt-4">
              <Textarea
                rows={3}
                placeholder="Tell patients about your experience and focus areas."
                value={form.summary}
                onChange={(e) => update("summary", e.target.value)}
                className="min-h-[84px]"
              />
            </Field>
          </div>
        )}

        <Button type="submit" size="lg" loading={loading} className="w-full">
          {role === "operator" ? "Submit specialist application" : "Create patient account"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
        <span className="h-px flex-1 bg-line" /> or sign up with <span className="h-px flex-1 bg-line" />
      </div>
      <a
        href="/api/auth/google"
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface text-sm font-semibold text-fg transition hover:border-primary/40 hover:bg-surface-2"
      >
        <GoogleIcon /> Continue with Google
      </a>
    </AuthShell>
  );
}
