import { connectDB } from "@/lib/db";
import { requireSession, ok, route, escapeRegex } from "@/lib/api";
import { Appointment } from "@/models/Appointment";
import { Payment } from "@/models/Payment";

export const dynamic = "force-dynamic";

/** GET /api/payments — transaction history scoped by role (audit view for admins). */
export const GET = route(async (req) => {
  const session = await requireSession();
  await connectDB();

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const search = url.searchParams.get("search")?.trim();

  const filter: Record<string, unknown> = {};
  if (session.role === "patient") filter.patient = session.id;
  else if (session.role === "operator") {
    if (!session.doctorId) return ok({ payments: [] });
    filter.doctor = session.doctorId;
  }
  if (status && status !== "All") filter.status = status;
  if (search && session.role === "admin") {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ bookingRef: rx }, { transactionId: rx }];
  }

  const payments = await Payment.find(filter).sort({ createdAt: -1 }).limit(400).lean<any[]>();
  const appointmentIds = payments.map((p) => p.appointment);
  const appointments = await Appointment.find({ _id: { $in: appointmentIds } })
    .select("doctorName patientName department date startTime endTime mode status fee")
    .lean<any[]>();
  const map = new Map(appointments.map((a) => [String(a._id), a]));

  return ok({
    payments: payments.map((p) => {
      const a = map.get(String(p.appointment));
      return {
        ...p,
        appointmentInfo: a
          ? {
              doctorName: a.doctorName,
              patientName: a.patientName,
              department: a.department,
              date: a.date,
              startTime: a.startTime,
              endTime: a.endTime,
              mode: a.mode,
              status: a.status,
            }
          : undefined,
      };
    }),
  });
});
