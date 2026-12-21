"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BriefcaseMedical,
  Camera,
  Check,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Stethoscope,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, Badge, Button, EmptyState, Field, Input, Textarea } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { ErrorNote, KeyValue, Notice, PageLoader, Panel } from "@/components/dashboard/shell";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/client";
import { formatDate } from "@/lib/utils";
import type { Role, SessionUser, UserDTO } from "@/types";

const ROLE_HOME: Record<Role, string> = {
  patient: "/dashboard/patient",
  operator: "/dashboard/operator",
  admin: "/dashboard/admin",
};

const ROLE_LABEL: Record<Role, string> = {
  patient: "Patient",
  operator: "Specialist",
  admin: "Administrator",
};

type ProfileForm = { name: string; phone: string; city: string; address: string; bio: string };

export function ProfileView() {
  const { user, loading, refresh, setUser } = useAuth();
  const [form, setForm] = useState<ProfileForm>({ name: "", phone: "", city: "", address: "", bio: "" });
  const [image, setImage] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [createdAt, setCreatedAt] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [photoDirty, setPhotoDirty] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user || initialized) return;
    setForm({
      name: user.name || "",
      phone: "",
      city: "",
      address: "",
      bio: "",
    });
    setImage(user.image || "");
    setInitialized(true);
    // Enrich with the full profile record (phone, city, address, bio).
    api<{ user: UserDTO }>("/api/auth/profile")
      .then((res) => {
        if (res.user) {
          setForm({
            name: res.user.name || "",
            phone: res.user.phone || "",
            city: res.user.city || "",
            address: res.user.address || "",
            bio: res.user.bio || "",
          });
          setImage(res.user.image || "");
          setCreatedAt(res.user.createdAt);
        }
      })
      .catch(() => {
        /* the form still works with session data */
      });
  }, [user, initialized]);

  function update<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.name.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    setSaving(true);
    try {
      const res = await api<{ user: UserDTO; message: string }>("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          city: form.city.trim(),
          address: form.address.trim(),
          bio: form.bio.trim(),
        }),
      });
      const fresh = await refresh();
      if (!fresh && res.user) {
        setUser({ ...user!, name: res.user.name });
      }
      toast.success(res.message || "Profile updated successfully.");
    } catch (err: any) {
      setError(err?.message || "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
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
      const uploaded = await api<{ url: string; provider?: string; message?: string }>("/api/upload", {
        method: "POST",
        body,
      });
      setImage(uploaded.url);
      setPhotoDirty(true);
      toast.success(
        uploaded.provider === "imgbb"
          ? "Photo uploaded to ImgBB. Click “Save photo” to apply it."
          : "Photo ready. Click “Save photo” to apply it."
      );
    } catch (err: any) {
      toast.error(err?.message || "Could not upload the photo.");
    } finally {
      setUploading(false);
    }
  }

  async function applyPhoto(value: string, successMessage: string) {
    if (!user) return;
    setUploading(value !== "");
    setRemoving(value === "");
    try {
      const res = await api<{ user: UserDTO; message: string }>("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ image: value }),
      });
      setImage(value);
      setPhotoDirty(false);
      const next: SessionUser = {
        ...user,
        name: res.user?.name || user.name,
        image: res.user?.image || "",
      };
      setUser(next);
      await refresh();
      toast.success(successMessage);
    } catch (err: any) {
      toast.error(err?.message || "Could not update your photo.");
    } finally {
      setUploading(false);
      setRemoving(false);
    }
  }

  if (loading && !initialized) return <PageLoader label="Loading your profile…" />;

  if (!user) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<UserRound className="h-5 w-5" />}
          title="Please sign in to view your profile"
          description="Your session has expired or you are not signed in on this device."
          action={
            <Link href="/login?next=/profile" className={buttonClass("primary", "md")}>
              Sign in
            </Link>
          }
        />
      </div>
    );
  }

  const role = user.role;
  const hasCustomPhoto = Boolean(image);

  return (
    <div className="mesh-hero min-h-[70vh] border-b border-line">
      <div className="container-page py-8">
        <Link
          href={ROLE_HOME[role]}
          className="inline-flex items-center gap-2 text-[13px] font-semibold text-muted transition hover:text-fg"
        >
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-strong dark:text-primary">
              Account settings
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-fg sm:text-[1.9rem]">Profile settings</h1>
            <p className="mt-1 max-w-2xl text-[13.5px] text-muted">
              Keep your personal details and photo up to date. Specialists with an approved profile appear in search with
              this information.
            </p>
          </div>
          <Badge className="px-3 py-1.5 text-[12px]">
            {role === "operator" ? <Stethoscope className="h-3.5 w-3.5" /> : role === "admin" ? <ShieldCheck className="h-3.5 w-3.5" /> : <UserRound className="h-3.5 w-3.5" />}
            {ROLE_LABEL[role]} account
          </Badge>
        </div>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Photo & identity */}
          <div className="space-y-6 lg:sticky lg:top-24">
            <Panel title="Profile photo" description="Shown in the navbar, reviews and bookings.">
              <div className="flex flex-col items-center text-center">
                <div className="relative">
                  <Avatar
                    src={image || undefined}
                    name={user.name}
                    size={112}
                    className="rounded-3xl text-3xl ring-4 ring-surface outline outline-1 outline-line"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading || removing}
                    aria-label="Upload a new profile photo"
                    className="absolute -bottom-2 -right-2 grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-fg shadow-lg ring-4 ring-surface transition hover:bg-primary-strong disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                </div>
                <h2 className="mt-4 text-[16px] font-bold text-fg">{form.name || user.name}</h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-muted">
                  <Mail className="h-3.5 w-3.5" /> {user.email}
                </p>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={pickPhoto}
                />

                <div className="mt-4 flex w-full flex-col gap-2">
                  {photoDirty ? (
                    <Button onClick={() => applyPhoto(image, "Profile photo updated.")} loading={uploading}>
                      <Check className="h-4 w-4" /> Save photo
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading && !photoDirty}>
                      <Upload className="h-4 w-4" /> Upload new photo
                    </Button>
                  )}
                  {hasCustomPhoto && (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={removing}
                      disabled={uploading}
                      className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-300"
                      onClick={() => applyPhoto("", "Profile photo removed.")}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove photo
                    </Button>
                  )}
                </div>
                <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
                  PNG, JPG, WebP or GIF up to 5 MB. Hosted on ImgBB when configured, otherwise stored securely in CareSync storage.
                </p>
              </div>
            </Panel>

            <Panel title="Account">
              <div className="space-y-4">
                <KeyValue label="Role" value={ROLE_LABEL[role]} />
                <KeyValue label="Email address" value={user.email} />
                <KeyValue label="Member since" value={createdAt ? formatDate(createdAt) : "—"} />
                {role === "operator" && (
                  <Notice tone="info" icon={<BriefcaseMedical className="h-4 w-4" />}>
                    Manage your specialty, clinic, fees and licence in{" "}
                    <Link href="/dashboard/operator?tab=profile" className="font-bold underline">
                      Dashboard → Application
                    </Link>
                    .
                  </Notice>
                )}
              </div>
            </Panel>
          </div>

          {/* Personal details */}
          <div className="space-y-6">
            <Panel
              title="Personal details"
              description="Your name and contact details are only shared with the specialist you book."
            >
              <form onSubmit={saveProfile} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" required>
                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <Input
                        value={form.name}
                        onChange={(e) => update("name", e.target.value)}
                        placeholder="Your full name"
                        maxLength={80}
                        className="pl-10"
                        disabled={saving}
                        required
                      />
                    </div>
                  </Field>
                  <Field label="Email address" hint="Cannot be changed">
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <Input value={user.email} className="pl-10" disabled readOnly />
                    </div>
                  </Field>
                  <Field label="Phone number">
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <Input
                        value={form.phone}
                        onChange={(e) => update("phone", e.target.value)}
                        placeholder="+880 1XXX-XXXXXX"
                        maxLength={30}
                        className="pl-10"
                        disabled={saving}
                        autoComplete="tel"
                      />
                    </div>
                  </Field>
                  <Field label="City">
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                      <Input
                        value={form.city}
                        onChange={(e) => update("city", e.target.value)}
                        placeholder="e.g. Dhaka"
                        maxLength={80}
                        className="pl-10"
                        disabled={saving}
                        autoComplete="address-level2"
                      />
                    </div>
                  </Field>
                  <Field label="Address" className="sm:col-span-2">
                    <Input
                      value={form.address}
                      onChange={(e) => update("address", e.target.value)}
                      placeholder="House, road, area — helps specialists and clinics reach you"
                      maxLength={240}
                      disabled={saving}
                      autoComplete="street-address"
                    />
                  </Field>
                  <Field label="About you" hint="Optional" className="sm:col-span-2">
                    <Textarea
                      value={form.bio}
                      onChange={(e) => update("bio", e.target.value)}
                      placeholder="A short note for your specialists — e.g. existing conditions, allergies or care preferences."
                      maxLength={1200}
                      className="min-h-[110px]"
                      disabled={saving}
                    />
                  </Field>
                </div>

                {error && <ErrorNote message={error} />}

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                  <Button type="submit" loading={saving} disabled={uploading || removing}>
                    <Save className="h-4 w-4" /> Save changes
                  </Button>
                </div>
              </form>
            </Panel>

            <Panel title="Privacy & security">
              <ul className="space-y-3 text-[13px] leading-relaxed text-muted">
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  Your password is stored as a salted bcrypt hash and never shown to anyone — including administrators.
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  Sessions are protected by a signed, httpOnly JWT cookie that expires automatically after 7 days.
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  Clinical notes and prescriptions are only visible to you, your treating specialist and authorised
                  administrators.
                </li>
              </ul>
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
