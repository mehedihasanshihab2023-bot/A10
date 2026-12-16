import type { Metadata } from "next";
import { DoctorDetailView } from "@/components/doctors/doctor-detail-view";

export const metadata: Metadata = {
  title: "Specialist Profile & Booking",
  description:
    "Review a specialist's credentials, patient feedback and available consultation slots, then reserve a guaranteed appointment.",
};

export default function DoctorProfilePage() {
  return <DoctorDetailView />;
}
