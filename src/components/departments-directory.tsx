"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Baby, Bone, Brain, Building2, HeartPulse, MapPin, Sparkles, Stethoscope } from "lucide-react";
import { api } from "@/lib/client";
import { SectionHeading } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { StarRating } from "@/components/stars";
import { PARTNER_CENTERS } from "@/lib/content";
import { cn, formatCurrency } from "@/lib/utils";
import type { DepartmentDTO } from "@/types";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  HeartPulse,
  Brain,
  Baby,
  Sparkles,
  Bone,
  Stethoscope,
};

const COLORS: Record<string, string> = {
  rose: "bg-rose-500/12 text-rose-600 dark:text-rose-300",
  violet: "bg-violet-500/12 text-violet-600 dark:text-violet-300",
  amber: "bg-amber-500/14 text-amber-600 dark:text-amber-300",
  teal: "bg-teal-500/12 text-teal-600 dark:text-teal-300",
  sky: "bg-sky-500/12 text-sky-600 dark:text-sky-300",
  emerald: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300",
};

export function DepartmentsDirectory() {
  const [departments, setDepartments] = useState<DepartmentDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api<{ departments: DepartmentDTO[] }>("/api/departments")
      .then((data) => active && setDepartments(data.departments || []))
      .catch(() => active && setDepartments([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const totalDoctors = departments.reduce((sum, d) => sum + (d.doctorCount || 0), 0);

  return (
    <div className="mesh-hero border-b border-line">
      <div className="container-page pb-16 pt-10 sm:pt-12">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-strong dark:text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Clinics & departments
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-fg sm:text-[2.5rem] sm:leading-[1.1]">
            Explore departments and partner medical centres
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
            {totalDoctors > 0 ? `${totalDoctors} verified specialists` : "Verified specialists"} practising across{" "}
            {departments.length || 6} departments and partner clinics in Bangladesh. Choose a department to see
            doctors, fees and live availability.
          </p>
        </div>

        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading &&
            Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-[280px] rounded-2xl" />)}

          {!loading &&
            departments.map((dept) => {
              const Icon = ICONS[dept.icon] || Stethoscope;
              return (
                <article key={dept._id} className="card card-lift flex h-full flex-col p-6">
                  <div className="flex items-start justify-between">
                    <span className={cn("grid h-13 w-13 place-items-center rounded-2xl p-3", COLORS[dept.color] || COLORS.teal)}>
                      <Icon className="h-6 w-6" />
                    </span>
                    {typeof dept.avgRating === "number" && dept.avgRating > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/12 px-2.5 py-1 text-[12px] font-bold text-amber-700 dark:text-amber-300">
                        <StarRating value={dept.avgRating} size={12} /> {dept.avgRating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-4 text-xl font-bold text-fg">{dept.name}</h2>
                  <p className="mt-0.5 text-[12.5px] font-semibold text-primary-strong dark:text-primary">{dept.tagline}</p>
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">{dept.description}</p>

                  <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-bg p-3.5 text-center">
                    <div>
                      <dt className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Specialists</dt>
                      <dd className="mt-0.5 text-lg font-extrabold text-fg">{dept.doctorCount ?? 0}</dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Fee from</dt>
                      <dd className="mt-0.5 text-lg font-extrabold text-fg">
                        {typeof dept.fromFee === "number" ? formatCurrency(dept.fromFee) : "—"}
                      </dd>
                    </div>
                  </dl>

                  <Link
                    href={`/doctors?department=${encodeURIComponent(dept.name)}`}
                    className={buttonClass("primary", "md", "mt-5 w-full")}
                  >
                    View {dept.name} specialists <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}
        </div>
      </div>

      {/* Partner centres */}
      <div className="border-t border-line bg-surface-2/60">
        <div className="container-page py-14">
          <SectionHeading
            align="left"
            eyebrow="Partner medical centres"
            title="Clinics and hospitals on the CareSync network"
            description="Specialists practise from these partner facilities. In-person consultations take place at the chamber address shown on each doctor's profile."
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PARTNER_CENTERS.map((center) => (
              <div key={center.name} className="card flex h-full items-start gap-3.5 p-5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary">
                  <Building2 className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-bold leading-snug text-fg">{center.name}</p>
                  <p className="mt-0.5 text-[12px] font-semibold text-primary-strong dark:text-primary">{center.type}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-muted">
                    <MapPin className="h-3 w-3" /> {center.city}
                  </p>
                </div>
                <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-muted/50" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
