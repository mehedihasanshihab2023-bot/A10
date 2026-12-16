import { CalendarCheck, CreditCard, Search, Stethoscope } from "lucide-react";
import { HOW_IT_WORKS } from "@/lib/content";
import { SectionHeading } from "@/components/ui";

const ICONS: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Search,
  CalendarCheck,
  CreditCard,
  Stethoscope,
};

export function HowItWorksSection({ heading = true }: { heading?: boolean }) {
  return (
    <section className="section">
      <div className="container-page">
        {heading && (
          <SectionHeading
            eyebrow="How CareSync works"
            title="From symptoms to specialist in four calm steps"
            description="No phone queues, no uncertain waiting times. Every step is designed so you know exactly what happens next."
          />
        )}

        <div className="relative mt-11">
          <div className="pointer-events-none absolute left-[12%] right-[12%] top-[46px] hidden h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent lg:block" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((step, index) => {
              const Icon = ICONS[step.icon] || Stethoscope;
              return (
                <div key={step.step} className="card card-lift relative flex h-full flex-col p-6">
                  <div className="flex items-center justify-between">
                    <span className="relative z-10 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-[0_12px_24px_-12px_rgba(13,148,136,0.8)]">
                      <Icon className="h-5.5 w-5.5" style={{ width: 22, height: 22 }} />
                    </span>
                    <span className="text-3xl font-extrabold tracking-tight text-fg/10 dark:text-fg/15">{step.step}</span>
                  </div>
                  <h3 className="mt-5 text-[16.5px] font-bold text-fg">{step.title}</h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{step.description}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-primary-strong dark:text-primary">
                    Step {index + 1} of 4
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
