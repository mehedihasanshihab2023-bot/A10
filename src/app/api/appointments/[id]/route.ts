import { z } from "zod";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { Appointment } from "@/models/Appointment";
import { DoctorProfile } from "@/models/DoctorProfile";
import { Payment } from "@/models/Payment";
import { Review } from "@/models/Review";
import { Slot } from "@/models/Slot";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

async function findAppointmentOr404(id: string) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Appointment not found.");
  const appointment = await Appointment.findById(id);
  if (!appointment) throw new ApiError(404, "Appointment not found.");
  return appointment;
}

export const GET = route(async (_req, ctx) => {
  const session = await requireSession();
  const { id } = await ctx.params;
  await connectDB();

  const appointment = await findAppointmentOr404(id);
  const isPatient = session.role === "patient" && String(appointment.patient) === session.id;
  const isDoctor =
    session.role === "operator" &&
    (String(appointment.doctorUser) === session.id || String(appointment.doctor) === session.doctorId);
  const isAdmin = session.role === "admin";

  if (!isPatient && !isDoctor && !isAdmin) {
    throw new ApiError(403, "You do not have access to this appointment.");
  }

  const [payment, patient, doctor] = await Promise.all([
    Payment.findOne({ appointment: appointment._id }).sort({ createdAt: -1 }).lean(),
    User.findById(appointment.patient).select("name email phone image city address bio createdAt").lean(),
    DoctorProfile.findById(appointment.doctor)
      .select("name image department specialty qualifications clinicName location address licenseNumber fee")
      .lean(),
  ]);

  return ok({ appointment, payment, patient, doctor });
});

const cancelSchema = z.object({ action: z.literal("cancel"), reason: z.string().trim().max(300).optional() });
const statusSchema = z.object({
  action: z.literal("update-status"),
  status: z.enum(["In-Progress", "Completed"], { message: "Unsupported status update." }),
});
const attendanceSchema = z.object({
  action: z.literal("mark-attendance"),
  attendance: z.enum(["Present", "Absent", "Pending"]),
});
const medicineSchema = z.object({
  name: z.string().trim().min(1, "Medicine name is required.").max(120),
  dosage: z.string().trim().max(80).optional().default(""),
  frequency: z.string().trim().max(80).optional().default(""),
  duration: z.string().trim().max(80).optional().default(""),
  instructions: z.string().trim().max(200).optional().default(""),
});
const prescriptionSchema = z.object({
  action: z.literal("prescription"),
  prescription: z.object({
    diagnosis: z.string().trim().min(2, "Please enter a diagnosis.").max(300),
    medicines: z.array(medicineSchema).min(1, "Add at least one medicine.").max(20),
    advice: z.string().trim().max(1500).optional().default(""),
    followUpDate: z
      .string()
      .trim()
      .max(20)
      .optional()
      .default("")
      .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Follow-up date is invalid."),
  }),
});
const notesSchema = z.object({
  action: z.literal("notes"),
  consultationNotes: z.string().trim().max(4000, "Notes must be under 4000 characters.").optional().default(""),
  notesAttachment: z
    .object({
      name: z.string().trim().min(1).max(160),
      url: z
        .string()
        .trim()
        .max(3_000_000)
        .refine((v) => /^https?:\/\//i.test(v) || v.startsWith("/") || v.startsWith("data:"), "Attachment URL is invalid."),
    })
    .nullable()
    .optional(),
});
const reviewSchema = z.object({
  action: z.literal("review"),
  rating: z.coerce.number().int().min(1, "Choose a rating.").max(5),
  comment: z.string().trim().max(800, "Review must be under 800 characters.").optional().default(""),
});

const bodySchema = z.discriminatedUnion("action", [
  cancelSchema,
  statusSchema,
  attendanceSchema,
  prescriptionSchema,
  notesSchema,
  reviewSchema,
]);

export const PATCH = route(async (req, ctx) => {
  const session = await requireSession();
  const { id } = await ctx.params;
  await connectDB();

  const raw = await readJson(req);
  const body = bodySchema.parse(raw);
  const appointment = await findAppointmentOr404(id);

  const isPatientOwner = session.role === "patient" && String(appointment.patient) === session.id;
  const isDoctorOwner =
    session.role === "operator" &&
    (String(appointment.doctorUser) === session.id || String(appointment.doctor) === session.doctorId);
  const isAdmin = session.role === "admin";

  if (!isPatientOwner && !isDoctorOwner && !isAdmin) {
    throw new ApiError(403, "You do not have access to this appointment.");
  }

  let message = "Appointment updated.";

  switch (body.action) {
    case "cancel": {
      if (appointment.status === "Cancelled") throw new ApiError(400, "This appointment is already cancelled.");
      if (appointment.status === "Completed") {
        throw new ApiError(400, "Completed consultations cannot be cancelled.");
      }
      if (appointment.status === "In-Progress") {
        throw new ApiError(400, "A consultation in progress cannot be cancelled online. Please contact support.");
      }

      const wasPaid = appointment.paymentStatus === "Paid";
      const nextPaymentStatus = wasPaid ? "Refunded" : "Cancelled";
      const reason =
        body.reason?.trim() ||
        (isPatientOwner ? "Cancelled by patient." : isAdmin ? "Cancelled by CareSync administration." : "Cancelled by specialist.");

      await Appointment.updateOne(
        { _id: appointment._id },
        {
          $set: {
            status: "Cancelled",
            paymentStatus: nextPaymentStatus,
            cancellationReason: reason,
          },
          $unset: { activeKey: "" },
        }
      );
      await Slot.updateOne(
        { _id: appointment.slot, appointment: appointment._id },
        { $set: { isBooked: false }, $unset: { appointment: "" } }
      );
      if (wasPaid) {
        await Payment.updateOne({ appointment: appointment._id, status: "Paid" }, { $set: { status: "Refunded" } });
        message = "Appointment cancelled. Your refund has been initiated to the original payment method.";
      } else {
        await Payment.updateOne(
          { appointment: appointment._id, status: "Pending" },
          { $set: { status: "Cancelled" } }
        );
        message = "Appointment cancelled and the slot has been released.";
      }
      break;
    }

    case "update-status": {
      if (!isDoctorOwner && !isAdmin) {
        throw new ApiError(403, "Only the treating specialist can update consultation progress.");
      }
      if (appointment.paymentStatus !== "Paid") {
        throw new ApiError(400, "Payment has not been completed for this appointment.");
      }
      const allowed: Record<string, string[]> = {
        Confirmed: ["In-Progress", "Completed"],
        "In-Progress": ["Completed"],
      };
      if (!allowed[appointment.status]?.includes(body.status)) {
        throw new ApiError(400, `An appointment marked ${appointment.status} cannot move to ${body.status}.`);
      }
      appointment.status = body.status;
      if (body.status === "Completed") {
        if (appointment.attendance === "Pending") appointment.attendance = "Present";
        await DoctorProfile.updateOne({ _id: appointment.doctor }, { $inc: { totalConsultations: 1 } });
        message = "Consultation marked as completed.";
      } else {
        message = "Consultation started. The patient has been notified in their dashboard.";
      }
      await appointment.save();
      break;
    }

    case "mark-attendance": {
      if (!isDoctorOwner && !isAdmin) throw new ApiError(403, "Only the treating specialist can mark attendance.");
      if (appointment.status === "Cancelled") throw new ApiError(400, "Attendance cannot be changed on a cancelled appointment.");
      appointment.attendance = body.attendance;
      await appointment.save();
      message = `Attendance marked as ${body.attendance.toLowerCase()}.`;
      break;
    }

    case "prescription": {
      if (!isDoctorOwner && !isAdmin) throw new ApiError(403, "Only the treating specialist can issue a prescription.");
      if (!["In-Progress", "Completed"].includes(appointment.status)) {
        throw new ApiError(400, "Start the consultation before issuing a prescription.");
      }
      appointment.prescription = {
        ...body.prescription,
        issuedAt: new Date().toISOString(),
      };
      appointment.markModified("prescription");
      await appointment.save();
      message = "Digital prescription issued to the patient.";
      break;
    }

    case "notes": {
      if (!isDoctorOwner && !isAdmin) throw new ApiError(403, "Only the treating specialist can update consultation notes.");
      if (appointment.status === "Cancelled") throw new ApiError(400, "Notes cannot be added to a cancelled appointment.");
      appointment.consultationNotes = body.consultationNotes;
      if (body.notesAttachment !== undefined) {
        appointment.notesAttachment = body.notesAttachment;
      }
      await appointment.save();
      message = "Consultation notes saved.";
      break;
    }

    case "review": {
      if (!isPatientOwner) throw new ApiError(403, "Only the patient can review this consultation.");
      if (appointment.status !== "Completed") {
        throw new ApiError(400, "You can review a consultation once it is completed.");
      }
      if (appointment.reviewed) throw new ApiError(409, "You have already reviewed this consultation.");

      await Review.create({
        patient: session.id,
        patientName: session.name,
        patientImage: session.image || "",
        doctor: appointment.doctor,
        appointment: appointment._id,
        rating: body.rating,
        comment: body.comment,
      });

      const [agg] = await Review.aggregate([
        { $match: { doctor: new mongoose.Types.ObjectId(String(appointment.doctor)) } },
        { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
      ]);
      await DoctorProfile.updateOne(
        { _id: appointment.doctor },
        { $set: { rating: agg ? Math.round(agg.avg * 10) / 10 : 0, reviewCount: agg?.count ?? 0 } }
      );

      appointment.reviewed = true;
      await appointment.save();
      message = "Thank you! Your feedback helps other patients choose with confidence.";
      break;
    }
  }

  const [fresh, payment] = await Promise.all([
    Appointment.findById(appointment._id).lean(),
    Payment.findOne({ appointment: appointment._id }).sort({ createdAt: -1 }).lean(),
  ]);

  return ok({ appointment: fresh, payment, message });
});
