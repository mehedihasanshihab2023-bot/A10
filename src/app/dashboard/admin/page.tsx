import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { PageLoader } from "@/components/dashboard/shell";

export const metadata: Metadata = { title: "Admin Console" };

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading the admin console…" />}>
      <AdminDashboard />
    </Suspense>
  );
}
