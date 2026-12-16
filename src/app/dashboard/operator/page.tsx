import { Suspense } from "react";
import type { Metadata } from "next";
import { OperatorDashboard } from "@/components/dashboard/operator-dashboard";
import { PageLoader } from "@/components/dashboard/shell";

export const metadata: Metadata = { title: "Specialist Dashboard" };

export default function OperatorDashboardPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading your practice dashboard…" />}>
      <OperatorDashboard />
    </Suspense>
  );
}
