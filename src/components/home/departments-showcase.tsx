"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Baby, Bone, Brain, HeartPulse, Sparkles, Stethoscope } from "lucide-react";
import { api } from "@/lib/client";
import { SectionHeading } from "@/components/ui";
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

export function DepartmentsShowcase() {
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

  return (
    <section className="section bg-surface-2/60">
      <div className="container-page">
        <SectionHeading
          eyebrow="Browse by department"
          title="Care for every specialty, under one roof"
          description="Choose a department to see verified specialists, transparent consultation fees and the earliest available slots."
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading &&
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton h-[210px] rounded-2xl" />
            ))}

          {!loading &&
            departments.map((dept) => {
              const Icon = ICONS[dept.icon] || Stethoscope;
              return (
                <Link
                  key={dept._id}
                  href={`/doctors?department=${encodeURIComponent(dept.name)}`}
                  className="card card-lift group flex h-full flex-col p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className={cn("grid h-12 w-12 place-items-center rounded-2xl", COLORS[dept.color] || COLORS.teal)}>
                      <Icon className="h-6 w-6" />
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-full border border-line text-muted transition group-hover:border-primary/40 group-hover:bg-primary group-hover:text-primary-fg">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-bold text-fg">{dept.name}</h3>
                  <p className="mt-0.5 text-[12.5px] font-semibold text-primary-strong dark:text-primary">{dept.tagline}</p>
                  <p className="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{dept.description}</p>

                  <div className="mt-auto flex items-center justify-between border-t border-line pt-4 text-[12.5px]">
                    <span className="font-semibold text-fg">
                      {dept.doctorCount ?? 0} {dept.doctorCount === 1 ? "specialist" : "specialists"}
                    </span>
                    {typeof dept.fromFee === "number" && (
                      <span className="text-muted">
                        From <strong className="font-bold text-fg">{formatCurrency(dept.fromFee)}</strong>
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
        </div>
      </div>
    </section>
  );
}
