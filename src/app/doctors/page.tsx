import type { Metadata } from "next";
import { Suspense } from "react";
import { DoctorsBrowser } from "@/components/doctors/doctors-browser";
import { SkeletonCard } from "@/components/ui";

export const metadata: Metadata = {
  title: "Find Specialists",
  description:
    "Browse BMDC-verified specialists across Bangladesh. Filter by department, city, consultation fee and rating, then book a guaranteed slot.",
};

export default function DoctorsPage() {
  return (
    <div className="mesh-hero border-b border-line">
      <div className="container-page pb-16 pt-10 sm:pt-12">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-strong dark:text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Specialist directory
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-fg sm:text-[2.5rem] sm:leading-[1.1]">
            Find the right specialist for your concern
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
            Search verified doctors by department, city and consultation fee. Every profile shows real
            availability, transparent pricing and credentials reviewed by our clinical operations team.
          </p>
        </div>

        <div className="mt-8">
          <Suspense
            fallback={
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <SkeletonCard key={i} className="min-h-[330px]" />
                ))}
              </div>
            }
          >
            <DoctorsBrowser />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
