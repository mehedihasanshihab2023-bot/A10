"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Stethoscope, UserRound } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button, Field, Input } from "@/components/ui";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/client";
import type { Role, SessionUser } from "@/types";

const HOME: Record<Role, string> = {
  patient: "/dashboard/patient",
  operator: "/dashboard/operator",
  admin: "/dashboard/admin",
};

const DEMO_ACCOUNTS = [
  {
    label: "Patient",
    name: "Rahim Uddin",
    email: "patient@caresync.health",
    password: "Patient@123",
    icon: UserRound,
    tone: "bg-sky-500/12 text-sky-600 dark:text-sky-300",
  },
  {
    label: "Specialist",
    name: "Dr. Ayesha Rahman",
    email: "ayesha.rahman@caresync.health",
    password: "Doctor@123",
    icon: Stethoscope,
    tone: "bg-primary-soft text-primary-strong dark:text-primary",
  },
  {
    label: "Admin",
    name: "Shahriar Kabir",
    email: "admin@caresync.health",
    password: "Admin@123",
    icon: ShieldCheck,
    tone: "bg-violet-500/12 text-violet-600 dark:text-violet-300",
  },
];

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

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const oauth = params.get("oauth");
    if (!oauth) return;
    const messages: Record<string, string> = {
      unavailable: "Google sign-in is not configured in this environment. Use email & password or a demo account below.",
      state_mismatch: "Google sign-in session expired. Please try again.",
      token_failed: "Google did not return a valid token. Please try again.",
      email_unverified: "Your Google email address is not verified.",
      suspended: "This account has been suspended. Please contact support@caresync.health.",
      failed: "Google sign-in failed. Please try again or use email & password.",
    };
    toast.info(messages[oauth] || messages.failed);
  }, [params]);

  async function signIn(emailValue: string, passwordValue: string, demoLabel?: string) {
    setError("");
    if (demoLabel) setDemoLoading(demoLabel);
    else setLoading(true);
    try {
      const data = await api<{ user: SessionUser; message: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: emailValue, password: passwordValue }),
      });
      setUser(data.user);
      toast.success(data.message || "Signed in successfully.");
      const next = params.get("next");
      const target = next && next.startsWith("/") && !next.startsWith("//") ? next : HOME[data.user.role];
      router.push(target);
      router.refresh();
    } catch (err: any) {
      if (demoLabel) toast.error(err.message);
      else setError(err.message);
    } finally {
      setLoading(false);
      setDemoLoading(null);
    }
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    void signIn(email.trim(), password);
  }

  return (
    <AuthShell
      title="Welcome back to CareSync"
      subtitle="Sign in to manage appointments, prescriptions and your care schedule."
      footer={
        <>
          New to CareSync?{" "}
          <Link href="/register" className="font-bold text-primary-strong hover:underline dark:text-primary">
            Create a free account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Email address" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="pl-10"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </Field>

        <Field label="Password" required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              className="pl-10 pr-11"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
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
        </Field>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/25 bg-rose-500/8 px-3.5 py-2.5 text-[13px] font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <Button type="submit" size="lg" loading={loading} className="w-full">
          Sign in <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
        <span className="h-px flex-1 bg-line" /> or continue with <span className="h-px flex-1 bg-line" />
      </div>

      <a
        href="/api/auth/google"
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface text-sm font-semibold text-fg transition hover:border-primary/40 hover:bg-surface-2"
      >
        <GoogleIcon /> Continue with Google
      </a>

      <div className="mt-6 rounded-2xl border border-line bg-bg p-3.5">
        <p className="text-[12px] font-bold uppercase tracking-wider text-muted">Try a demo account</p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.label}
              type="button"
              disabled={demoLoading !== null || loading}
              onClick={() => signIn(acc.email, acc.password, acc.label)}
              className="group flex flex-col items-start gap-1.5 rounded-xl border border-line bg-surface p-3 text-left transition hover:border-primary/45 hover:shadow-sm disabled:opacity-60"
            >
              <span className={`grid h-8 w-8 place-items-center rounded-lg ${acc.tone}`}>
                <acc.icon className="h-4 w-4" />
              </span>
              <span className="text-[12.5px] font-bold text-fg">{acc.label}</span>
              <span className="text-[10.5px] leading-tight text-muted">
                {demoLoading === acc.label ? "Signing in…" : acc.email}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-muted">
          Demo passwords: <code className="font-semibold">Patient@123</code>,{" "}
          <code className="font-semibold">Doctor@123</code>, <code className="font-semibold">Admin@123</code>
        </p>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="container-page py-20"><div className="skeleton mx-auto h-[520px] max-w-md rounded-3xl" /></div>}>
      <LoginForm />
    </Suspense>
  );
}
