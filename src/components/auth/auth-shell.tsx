import Link from "next/link";
import { BadgeCheck, CalendarCheck, HeartPulse, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";

const POINTS = [
  {
    icon: ShieldCheck,
    title: "Verified specialists only",
    text: "Every doctor is credential-checked against BMDC registration records before their profile goes live.",
  },
  {
    icon: CalendarCheck,
    title: "Guaranteed appointment slots",
    text: "The time you pick is locked at checkout. No double bookings and no surprise waiting-room queues.",
  },
  {
    icon: Sparkles,
    title: "AI-guided triage",
    text: "Describe your symptoms and get a department recommendation with matching specialists in seconds.",
  },
];

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="mesh-hero relative min-h-[calc(100vh-68px)]">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-60" />
      <div className="container-page relative grid gap-10 py-10 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:py-16">
        {/* Brand panel */}
        <div className="relative hidden overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#072a33] via-[#0a3f45] to-[#0d6b60] p-9 text-white shadow-[0_40px_80px_-40px_rgba(7,42,51,0.8)] lg:flex lg:min-h-[560px] lg:flex-col">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 dot-grid opacity-[0.16]" />

          <div className="relative flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10">
              <HeartPulse className="h-5 w-5 text-emerald-300" />
            </span>
            <span className="text-lg font-bold">
              Care<span className="text-emerald-300">Sync</span>
            </span>
          </div>

          <div className="relative mt-10">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
              Healthcare that respects your time — and your trust.
            </h2>
            <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-emerald-50/75">
              Join thousands of patients and specialists using CareSync to make every consultation count.
            </p>
          </div>

          <ul className="relative mt-8 space-y-5">
            {POINTS.map((point) => (
              <li key={point.title} className="flex gap-3.5">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-emerald-200">
                  <point.icon className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                </span>
                <div>
                  <p className="text-[14px] font-bold">{point.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-emerald-50/65">{point.text}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="relative mt-auto pt-8">
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
              <p className="text-[13px] italic leading-relaxed text-emerald-50/90">
                &ldquo;I booked a cardiology slot at 11 pm and was seen the next morning. The prescription was in my
                dashboard before I left the clinic.&rdquo;
              </p>
              <p className="mt-2.5 flex items-center gap-2 text-[12px] font-semibold text-emerald-200">
                <BadgeCheck className="h-3.5 w-3.5" /> Farhana Islam · Cardiology patient
              </p>
            </div>
          </div>
        </div>

        {/* Form panel */}
        <div className="mx-auto w-full max-w-[520px]">
          <div className="mb-6 flex justify-center lg:hidden">
            <Logo size="lg" />
          </div>
          <div className="card p-6 sm:p-8">
            <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-[1.7rem]">{title}</h1>
            <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-[13.5px] text-muted">{footer}</div>}
          <p className="mt-4 text-center text-[11.5px] leading-relaxed text-muted">
            By continuing you agree to CareSync&apos;s clinical terms and privacy notice.{" "}
            <Link href="/about" className="font-semibold text-primary-strong hover:underline dark:text-primary">
              Learn how we protect your data
            </Link>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
