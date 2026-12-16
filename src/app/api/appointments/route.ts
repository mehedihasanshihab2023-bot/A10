import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError, parsePage } from "@/lib/api";
import { releaseExpiredHolds, SLOT_COLLISION_MESSAGE } from "@/lib/booking";
import { isSlotInFuture } from "@/lib/doctors";
import { generateBookingRef, todayISO } from "@/lib/utils";
import { Appointment } from "@/models/Appointment";
import { DoctorProfile } from "@/models/DoctorProfile";
import { Payment } from "@/models/Payment";
import { Slot } from "@/models/Slot";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const createSchema = z.object({
  slotId: z.string().min(1, "Choose a consultation slot."),
  symptoms: z.string().trim().max(1200, "Please keep your notes under 1200 characters.").optional().default(""),
});

const ACTIVE_STATUSES = ["Pending", "Confirmed", "In-Progress"];
const CLOSED_STATUSES = ["Completed", "Cancelled"];

/**
 * GET /api/appointments
 * Role-scoped list: patients see their own bookings, operators see their queue,
 * admins see every appointment. Supports status, scope, and pagination.
 */
export const GET = route(async (req) => {
  const session = await requireSession();
  await connectDB();
  await releaseExpiredHolds();

  const url = new URL(req.url);
  const { page, limit, skip } = parsePage(url, 20, 100);
  const status = url.searchParams.get("status");
  const scope = url.searchParams.get("scope") || "all";

  const base: Record<string, unknown> = {};
  if (session.role === "patient") {
    base.patient = session.id;
  } else if (session.role === "operator") {
    if (!session.doctorId) {
      return ok({ appointments: [], total: 0, page: 1, pages: 1, limit, counts: {} });
    }
    base.doctor = session.doctorId;
  }

  const and: Record<string, unknown>[] = [];
  if (status && status !== "All") {
    and.push({ status: { $in: status.split(",").map((s) => s.trim()) } });
  }
  if (scope === "upcoming") and.push({ status: { $in: ACTIVE_STATUSES } });
  else if (scope === "past") and.push({ status: { $in: CLOSED_STATUSES } });
  else if (scope === "today") and.push({ date: todayISO(), status: { $ne: "Cancelled" } });

  const filter: Record<string, unknown> = { ...base };
  if (and.length) filter.$and = and;

  const sort: Record<string, 1 | -1> =
    scope === "upcoming" || scope === "today" || scope === "all"
      ? { date: 1, startTime: 1 }
      : { date: -1, startTime: -1 };

  const [appointments, total, grouped] = await Promise.all([
    Appointment.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Appointment.countDocuments(filter),
    Appointment.aggregate([
      { $match: base },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $project: { _id: 0, status: "$_id", count: 1 } },
    ]),
  ]);

  const counts: Record<string, number> = {};
  for (const row of grouped) counts[row.status] = row.count;

  return ok({
    appointments,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
    counts,
  });
});

/**
 * POST /api/appointments  (patient only)
 * Atomically reserves a slot, then creates a Pending appointment and a Pending payment.
 * Double-booking / slot collision prevention (Challenge 2):
 *  1. reject if the slot is already reserved,
 *  2. reject if an active appointment exists for the same doctor + date + start time,
 *  3. atomically flip isBooked false -> true (concurrent requests cannot both win),
 *  4. a unique sparse `activeKey` index is the final database-level guarantee.
 */
export const POST = route(async (req) => {
  const session = await requireSession(["patient"]);
  const data = createSchema.parse(await readJson(req));

  await connectDB();
  await releaseExpiredHolds();

  const slot = await Slot.findById(data.slotId).lean<any>();
  if (!slot) throw new ApiError(404, "That consultation slot no longer exists.");
  if (slot.isBooked) throw new ApiError(409, SLOT_COLLISION_MESSAGE);
  if (!isSlotInFuture(slot.date, slot.startTime, 0)) {
    throw new ApiError(400, "This slot has already started or is in the past. Please pick another time.");
  }

  const doctor = await DoctorProfile.findById(slot.doctor).lean<any>();
  if (!doctor || doctor.status !== "approved") {
    throw new ApiError(400, "This specialist is not accepting new appointments right now.");
  }

  const clash = await Appointment.findOne({
    doctor: slot.doctor,
    date: slot.date,
    startTime: slot.startTime,
    status: { $in: ["Pending", "Confirmed", "In-Progress", "Completed"] },
  })
    .select("_id")
    .lean();
  if (clash) throw new ApiError(409, SLOT_COLLISION_MESSAGE);

  // Atomic reservation — only one concurrent request can flip isBooked from false to true.
  const reserved = await Slot.findOneAndUpdate(
    { _id: slot._id, isBooked: false },
    { $set: { isBooked: true } },
    { returnDocument: "after" }
  );
  if (!reserved) throw new ApiError(409, SLOT_COLLISION_MESSAGE);

  const user = await User.findById(session.id).lean<any>();

  let appointmentId: any = null;
  try {
    const appointment = await Appointment.create({
      patient: session.id,
      patientName: user?.name || session.name,
      patientEmail: user?.email || session.email,
      patientPhone: user?.phone || "",
      doctor: slot.doctor,
      doctorUser: doctor.user,
      doctorName: doctor.name,
      doctorImage: doctor.image || "",
      department: doctor.department,
      clinicName: slot.clinicName || doctor.clinicName,
      slot: slot._id,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      mode: slot.mode,
      fee: slot.fee,
      status: "Pending",
      paymentStatus: "Unpaid",
      symptoms: data.symptoms,
      activeKey: `${slot.doctor}_${slot.date}_${slot.startTime}`,
    });
    appointmentId = appointment._id;

    let bookingRef = generateBookingRef();
    for (let i = 0; i < 3; i++) {
      const taken = await Payment.exists({ bookingRef });
      if (!taken) break;
      bookingRef = generateBookingRef();
    }

    const sslczEnabled = Boolean(process.env.SSLCZ_STORE_ID && process.env.SSLCZ_STORE_PASSWORD);
    const payment = await Payment.create({
      appointment: appointment._id,
      patient: session.id,
      doctor: slot.doctor,
      amount: slot.fee,
      currency: "BDT",
      status: "Pending",
      gateway: sslczEnabled ? "sslcommerz" : "sandbox",
      bookingRef,
    });

    await Slot.updateOne({ _id: slot._id }, { $set: { appointment: appointment._id } });

    return ok(
      {
        appointment,
        payment,
        message: "Slot reserved. Complete payment within 20 minutes to confirm your consultation.",
      },
      201
    );
  } catch (error: any) {
    if (appointmentId) await Appointment.deleteOne({ _id: appointmentId });
    await Slot.updateOne(
      { _id: slot._id, appointment: null },
      { $set: { isBooked: false }, $unset: { appointment: "" } }
    );
    if (error?.code === 11000) throw new ApiError(409, SLOT_COLLISION_MESSAGE);
    throw error;
  }
});
