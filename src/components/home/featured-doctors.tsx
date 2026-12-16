"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Stethoscope } from "lucide-react";
import { api } from "@/lib/client";
import { DoctorCard } from "@/components/doctors/doctor-card";
import { SectionHeading, SkeletonCard } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import type { DoctorDTO } from "@/types";

export function FeaturedDoctors() {
  const [doctors, setDoctors] = useState<DoctorDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api<{ doctors: DoctorDTO[] }>("/api/doctors?featured=true&limit=6")
      .then((data) => {
        if (active) setDoctors(data.doctors || []);
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="section">
      <div className="container-page">
        <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-end">
          <SectionHeading
            align="left"
            eyebrow="Featured specialists"
            title="Top-rated doctors, verified by CareSync"
            description="Each specialist below holds a valid BMDC registration, has been credential-checked by our clinical operations team and is currently accepting bookings."
          />
          <Link href="/doctors" className={buttonClass("secondary", "md", "shrink-0")}>
            View all specialists <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading &&
            Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} className="min-h-[330px]" />)}

          {!loading && error && (
            <div className="col-span-full rounded-2xl border border-rose-500/25 bg-rose-500/5 p-6 text-sm text-rose-700 dark:text-rose-300">
              We couldn&apos;t load featured specialists right now. Please refresh the page.
            </div>
          )}

          {!loading &&
            !error &&
            doctors.map((doctor) => <DoctorCard key={doctor._id} doctor={doctor} />)}

          {!loading && !error && doctors.length === 0 && (
            <div className="col-span-full flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
              <Stethoscope className="mb-3 h-8 w-8 text-primary" />
              <p className="font-semibold text-fg">No specialists are listed yet</p>
              <p className="mt-1 text-sm text-muted">Approved specialists will appear here automatically.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
