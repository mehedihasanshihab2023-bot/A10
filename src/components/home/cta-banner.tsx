import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { buttonClass } from "@/components/button-class";

export function CtaBanner() {
  return (
    <section className="pb-20 pt-4">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-br from-primary-soft via-surface to-accent-soft px-6 py-10 sm:px-12 sm:py-12">
          <div className="pointer-events-none absolute -right-14 -top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-1/4 h-56 w-56 rounded-full bg-accent/10 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-surface/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-strong ring-1 ring-primary/20 dark:text-primary">
                <Sparkles className="h-3.5 w-3.5" /> CareSync AI Health Assistant
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-fg sm:text-[2rem] sm:leading-tight">
                Not sure which specialist you need? Describe your symptoms and we&apos;ll guide you.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">
                Our assistant suggests the most relevant department, explains what to expect and points you to
                verified specialists with open slots. It never replaces a doctor — it helps you reach the right one faster.
              </p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row lg:flex-col xl:flex-row">
              <Link href="/ai-assistant" className={buttonClass("primary", "lg")}>
                Ask the AI Assistant <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/doctors" className={buttonClass("secondary", "lg")}>
                Browse specialists
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
