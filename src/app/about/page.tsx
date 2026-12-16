import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Compass, HeartHandshake, MapPin, ShieldCheck, Target } from "lucide-react";
import { ADVISORY_TEAM, CLINICAL_STANDARDS, PARTNER_CENTERS, TRUST_METRICS } from "@/lib/content";
import { Avatar, SectionHeading } from "@/components/ui";
import { buttonClass } from "@/components/button-class";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "CareSync's mission, clinical advisory team, partner medical centres and the clinical standards behind every booking.",
};

export default function AboutPage() {
  return (
    <div>
      <section className="mesh-hero border-b border-line">
        <div className="container-page py-14 sm:py-16">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-strong dark:text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" /> About CareSync
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-fg sm:text-[2.6rem] sm:leading-[1.1]">
              We believe finding a trusted specialist should never feel like a gamble
            </h1>
            <p className="mt-4 max-w-2xl text-[15.5px] leading-relaxed text-muted">
              CareSync was founded in Dhaka by a team of clinicians, engineers and patients who were tired of
              uncertain waiting rooms, unverified listings and opaque pricing. We built a platform where every
              specialist is credential-checked, every slot is guaranteed and every payment is recorded.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_METRICS.map((m) => (
              <div key={m.label} className="card p-5">
                <p className="text-2xl font-extrabold text-fg sm:text-3xl">{m.value}</p>
                <p className="mt-1 text-[13px] font-semibold text-primary-strong dark:text-primary">{m.label}</p>
                <p className="mt-1 text-[12px] text-muted">{m.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Vision & mission */}
      <section className="section">
        <div className="container-page grid gap-6 lg:grid-cols-2">
          <div className="card relative overflow-hidden p-7 sm:p-8">
            <div className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary">
              <Compass className="h-6 w-6" />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-fg">Our vision</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              A Bangladesh where every person — in Dhaka or in a district town — can reach a verified specialist
              within minutes, know exactly when they will be seen and understand exactly what they will pay.
            </p>
            <ul className="mt-5 space-y-2.5 text-[13.5px] text-muted">
              <li className="flex items-start gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> Transparent access to specialist care in every division.</li>
              <li className="flex items-start gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> Digital records that travel with the patient, not the clinic.</li>
              <li className="flex items-start gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> Technology that supports doctors instead of burdening them.</li>
            </ul>
          </div>

          <div className="card relative overflow-hidden p-7 sm:p-8">
            <div className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
              <Target className="h-6 w-6" />
            </span>
            <h2 className="mt-5 text-2xl font-bold text-fg">Our mission</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              To make specialist consultations guaranteed, accountable and human. We do this through three commitments:
            </p>
            <ol className="mt-5 space-y-4 text-[13.5px] leading-relaxed text-muted">
              <li className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-[12px] font-bold text-primary-strong dark:text-primary">1</span>
                <span><strong className="text-fg">Verify every clinician.</strong> BMDC registration numbers and licence documents are reviewed before a profile can accept bookings.</span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-[12px] font-bold text-primary-strong dark:text-primary">2</span>
                <span><strong className="text-fg">Guarantee the slot.</strong> A slot is reserved atomically at checkout, so the time you book is the time you are seen.</span>
              </li>
              <li className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-[12px] font-bold text-primary-strong dark:text-primary">3</span>
                <span><strong className="text-fg">Keep the record complete.</strong> Prescriptions, notes, receipts and invoices stay accessible to patients and their treating doctors.</span>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Advisory team */}
      <section className="section bg-surface-2/60">
        <div className="container-page">
          <SectionHeading
            eyebrow="Healthcare advisory team"
            title="Clinicians who guide our safety standards"
            description="Our advisory board reviews clinical content, triage escalation rules and patient-safety policies every quarter."
          />
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {ADVISORY_TEAM.map((member) => (
              <article key={member.name} className="card flex h-full flex-col p-6">
                <div className="flex items-center gap-4">
                  <Avatar src={member.image} name={member.name} size={64} className="rounded-2xl" />
                  <div>
                    <h3 className="text-[15.5px] font-bold text-fg">{member.name}</h3>
                    <p className="mt-0.5 text-[12.5px] font-semibold text-primary-strong dark:text-primary">{member.role}</p>
                  </div>
                </div>
                <p className="mt-4 text-[13.5px] leading-relaxed text-muted">{member.bio}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Clinical standards */}
      <section className="section">
        <div className="container-page">
          <SectionHeading
            eyebrow="Core clinical standards"
            title="The rules that never bend"
            description="These four standards apply to every specialist, every appointment and every taka that moves through CareSync."
          />
          <div className="mt-9 grid gap-5 sm:grid-cols-2">
            {CLINICAL_STANDARDS.map((std, i) => (
              <div key={std.title} className="card flex h-full gap-4 p-6">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white">
                  {i === 0 ? <ShieldCheck className="h-5 w-5" /> : i === 1 ? <HeartHandshake className="h-5 w-5" /> : i === 2 ? <Target className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
                </span>
                <div>
                  <h3 className="text-[16px] font-bold text-fg">{std.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{std.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Partners */}
      <section className="section bg-surface-2/60">
        <div className="container-page">
          <SectionHeading
            eyebrow="Partner medical centres"
            title="Where CareSync specialists practise"
            description="In-person consultations take place at these partner facilities across Bangladesh."
          />
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PARTNER_CENTERS.map((c) => (
              <div key={c.name} className="card flex h-full items-start gap-3 p-5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary">
                  <Building2 className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                </span>
                <div>
                  <p className="text-[14px] font-bold leading-snug text-fg">{c.name}</p>
                  <p className="mt-0.5 text-[12px] font-semibold text-primary-strong dark:text-primary">{c.type}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-muted">
                    <MapPin className="h-3 w-3" /> {c.city}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-5 rounded-[2rem] bg-gradient-to-br from-[#072a33] via-[#0a3f45] to-[#0d5a52] px-6 py-9 text-white sm:flex-row sm:px-10">
            <div>
              <h2 className="text-xl font-bold sm:text-2xl">Ready to experience calmer healthcare?</h2>
              <p className="mt-1.5 text-[14px] text-emerald-50/75">Book a verified specialist in under a minute.</p>
            </div>
            <div className="flex shrink-0 gap-3">
              <Link href="/doctors" className={buttonClass("primary", "lg", "bg-white !text-[#0a3f45] hover:bg-emerald-50")}>
                Find a specialist <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
