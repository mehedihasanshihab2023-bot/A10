import { Suspense } from "react";
import type { Metadata } from "next";
import { PatientDashboard } from "@/components/dashboard/patient-dashboard";
import { PageLoader } from "@/components/dashboard/shell";

export const metadata: Metadata = { title: "Patient Dashboard" };

export default function PatientDashboardPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading your care dashboard…" />}>
      <PatientDashboard />
    </Suspense>
  );
}
