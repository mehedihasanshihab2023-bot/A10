import type { Metadata } from "next";
import { DepartmentsDirectory } from "@/components/departments-directory";

export const metadata: Metadata = {
  title: "Clinics & Departments",
  description:
    "Explore CareSync departments — Cardiology, Neurology, Pediatrics, Dermatology, Orthopedics and General Medicine — and our partner medical centres.",
};

export default function DepartmentsPage() {
  return <DepartmentsDirectory />;
}
