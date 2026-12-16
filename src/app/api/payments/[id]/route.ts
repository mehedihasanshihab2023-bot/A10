import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession, ok, route, ApiError } from "@/lib/api";
import { Appointment } from "@/models/Appointment";
import { DoctorProfile } from "@/models/DoctorProfile";
import { Payment } from "@/models/Payment";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/** GET /api/payments/[id] — payment receipt + invoice data (owner patient, doctor or admin). */
export const GET = route(async (_req, ctx) => {
  const session = await requireSession();
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Payment not found.");

  await connectDB();
  const payment = await Payment.findById(id).lean<any>();
  if (!payment) throw new ApiError(404, "Payment not found.");

  const isPatient = String(payment.patient) === session.id;
  const isDoctor = session.role === "operator" && session.doctorId === String(payment.doctor);
  const isAdmin = session.role === "admin";
  if (!isPatient && !isDoctor && !isAdmin) {
    throw new ApiError(403, "You do not have access to this receipt.");
  }

  const [appointment, patient, doctor] = await Promise.all([
    Appointment.findById(payment.appointment).lean(),
    User.findById(payment.patient).select("name email phone address city image").lean(),
    DoctorProfile.findById(payment.doctor)
      .select("name department specialty qualifications clinicName address location licenseNumber image")
      .lean(),
  ]);

  return ok({ payment, appointment, patient, doctor });
});
