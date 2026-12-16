import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, CalendarCheck, CheckCircle2, ClipboardList, CreditCard, FileHeart, Search, ShieldCheck, Stethoscope, Users } from "lucide-react";
import { HowItWorksSection } from "@/components/home/how-it-works-section";
import { FaqAccordion } from "@/components/faq-accordion";
import { SectionHeading } from "@/components/ui";
import { buttonClass } from "@/components/button-class";

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "See how CareSync takes you from searching for a specialist to receiving a digital prescription — and how specialists and clinics run their practice on CareSync.",
};

const PATIENT_STEPS = [
  { icon: Search, title: "Search & compare", text: "Filter verified specialists by department, city, fee and rating. Every profile lists qualifications, chamber address and real availability." },
  { icon: CalendarCheck, title: "Lock your slot", text: "Choose a date and time. The slot is reserved for you for 20 minutes while you complete payment, so nobody else can take it." },
  { icon: CreditCard, title: "Pay securely", text: "Pay by card, mobile banking or net banking via SSLCommerz, or use the sandbox checkout in this demo. A receipt is generated instantly." },
  { icon: FileHeart, title: "Consult & follow up", text: "Attend in person or online. Prescriptions, consultation notes and a downloadable PDF invoice stay in your dashboard." },
];

const OPERATOR_STEPS = [
  { icon: Users, title: "Create your profile", text: "Register as a Doctor / Clinic, add your department, BMDC registration number and licence document." },
  { icon: ShieldCheck, title: "Get verified", text: "Our clinical operations team reviews your credentials. Once approved, your listing appears in specialist search." },
  { icon: ClipboardList, title: "Publish slots", text: "Create consultation slots with date, time, fee and mode. CareSync prevents overlapping or duplicate slots automatically." },
  { icon: BellRing, title: "See patients & earn", text: "Manage your patient queue, mark attendance, issue digital prescriptions and track revenue with live analytics." },
];

export default function HowItWorksPage() {
  return (
    <div>
      <section className="mesh-hero border-b border-line">
        <div className="container-page py-14 text-center sm:py-16">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-strong dark:text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> How CareSync works
          </span>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-extrabold tracking-tight text-fg sm:text-[2.6rem] sm:leading-[1.1]">
            From first symptom to follow-up, every step is designed to be predictable
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">
            CareSync removes the uncertainty of booking healthcare: guaranteed slots, verified specialists, secure
            payments and a complete record of every consultation.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link href="/doctors" className={buttonClass("primary", "lg")}>Find a specialist</Link>
            <Link href="/ai-assistant" className={buttonClass("secondary", "lg")}>Ask the AI Assistant</Link>
          </div>
        </div>
      </section>

      <HowItWorksSection heading={false} />

      <section className="pb-4">
        <div className="container-page grid gap-6 lg:grid-cols-2">
          <div className="card p-6 sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full bg-sky-500/12 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-sky-700 dark:text-sky-300">
              <Stethoscope className="h-3.5 w-3.5" /> For patients
            </span>
            <h2 className="mt-3 text-xl font-bold text-fg">Your consultation journey</h2>
            <ol className="mt-5 space-y-5">
              {PATIENT_STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary">
                    <step.icon className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                  </span>
                  <div>
                    <p className="text-[14.5px] font-bold text-fg">
                      <span className="mr-1.5 text-primary">{i + 1}.</span>{step.title}
                    </p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="card p-6 sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full bg-violet-500/12 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-violet-700 dark:text-violet-300">
              <ClipboardList className="h-3.5 w-3.5" /> For doctors & clinics
            </span>
            <h2 className="mt-3 text-xl font-bold text-fg">Run your practice on CareSync</h2>
            <ol className="mt-5 space-y-5">
              {OPERATOR_STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-300">
                    <step.icon className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                  </span>
                  <div>
                    <p className="text-[14.5px] font-bold text-fg">
                      <span className="mr-1.5 text-violet-500">{i + 1}.</span>{step.title}
                    </p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6 rounded-2xl border border-line bg-bg p-4 text-[13px] leading-relaxed text-muted">
              <p className="flex items-center gap-2 font-bold text-fg">
                <CheckCircle2 className="h-4 w-4 text-primary" /> Demo specialist account
              </p>
              <p className="mt-1.5">
                Sign in with <code className="font-semibold text-fg">ayesha.rahman@caresync.health</code> /{" "}
                <code className="font-semibold text-fg">Doctor@123</code> to explore slot publishing, the patient queue,
                prescriptions and revenue analytics.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container-page">
          <SectionHeading
            eyebrow="Common questions"
            title="Everything you might be wondering"
            description="Still unsure about something? Our support team replies to every ticket within one business day."
          />
          <div className="mx-auto mt-9 max-w-3xl">
            <FaqAccordion />
          </div>
        </div>
      </section>
    </div>
  );
}
