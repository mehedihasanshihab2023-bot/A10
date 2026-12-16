import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { releaseExpiredHolds } from "@/lib/booking";
import { conflictMessage, findConflictingSlot, localNowHHmm } from "@/lib/slots";
import { formatTime, isValidTime, timeToMinutes, todayISO } from "@/lib/utils";
import { DoctorProfile } from "@/models/DoctorProfile";
import { Slot } from "@/models/Slot";

export const dynamic = "force-dynamic";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const createSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a valid date."),
  startTime: z.string().regex(timeRegex, "Choose a valid start time."),
  endTime: z.string().regex(timeRegex, "Choose a valid end time."),
  fee: z.coerce.number().min(0, "Fee cannot be negative.").max(100000, "Fee looks too high."),
  mode: z.enum(["In-Person", "Online"], { message: "Choose a consultation mode." }),
});

export const GET = route(async (req) => {
  const session = await requireSession(["operator"]);
  await connectDB();
  await releaseExpiredHolds();

  if (!session.doctorId) return ok({ slots: [], doctor: null });

  const url = new URL(req.url);
  const from = url.searchParams.get("from") || todayISO();
  const scope = url.searchParams.get("scope") || "upcoming";

  const query: Record<string, unknown> = { doctor: session.doctorId };
  if (scope === "upcoming") query.date = { $gte: from };

  const [slots, doctor] = await Promise.all([
    Slot.find(query)
      .sort(scope === "past" ? { date: -1, startTime: -1 } : { date: 1, startTime: 1 })
      .limit(400)
      .lean(),
    DoctorProfile.findById(session.doctorId).lean(),
  ]);

  return ok({ slots, doctor });
});

export const POST = route(async (req) => {
  const session = await requireSession(["operator"]);
  const data = createSchema.parse(await readJson(req));

  await connectDB();

  const doctor = await DoctorProfile.findOne({ user: session.id }).lean<any>();
  if (!doctor) throw new ApiError(404, "Complete your specialist profile before creating slots.");

  if (doctor.status !== "approved") {
    const reason =
      doctor.status === "pending"
        ? "Your specialist profile is awaiting admin verification. You can publish slots as soon as it is approved."
        : doctor.status === "rejected"
          ? "Your specialist application was not approved. Update your credentials and resubmit it from your dashboard."
          : "Your account is currently suspended. Please contact support@caresync.health.";
    throw new ApiError(403, reason);
  }

  if (!isValidTime(data.startTime) || !isValidTime(data.endTime)) {
    throw new ApiError(400, "Choose valid start and end times.");
  }
  if (timeToMinutes(data.endTime) <= timeToMinutes(data.startTime)) {
    throw new ApiError(400, "End time must be later than the start time.");
  }
  if (timeToMinutes(data.endTime) - timeToMinutes(data.startTime) > 240) {
    throw new ApiError(400, "A single consultation slot cannot be longer than 4 hours.");
  }

  const today = todayISO();
  const nowHHmm = localNowHHmm();
  if (data.date < today) throw new ApiError(400, "You cannot create a slot on a past date.");
  if (data.date === today && timeToMinutes(data.startTime) <= timeToMinutes(nowHHmm) + 15) {
    throw new ApiError(400, "Today's slot must start at least 15 minutes from now.");
  }

  // Slot collision guard: no duplicate or overlapping slots for the same doctor.
  const conflict = await findConflictingSlot(doctor._id.toString(), data.date, data.startTime, data.endTime);
  if (conflict) throw new ApiError(409, conflictMessage(conflict));

  try {
    // Doctor identity, clinic affiliation and department are injected from the session.
    const slot = await Slot.create({
      doctor: doctor._id,
      doctorUser: doctor.user,
      doctorName: doctor.name,
      department: doctor.department,
      clinicName: doctor.clinicName || "Online consultation",
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      fee: data.fee,
      mode: data.mode,
      isBooked: false,
    });

    return ok(
      {
        slot,
        message: `Slot published for ${data.date} at ${formatTime(data.startTime)}.`,
      },
      201
    );
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new ApiError(
        409,
        `You already have a slot on ${data.date} starting at ${formatTime(data.startTime)}.`
      );
    }
    throw error;
  }
});
