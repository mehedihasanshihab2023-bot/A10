import { z } from "zod";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { conflictMessage, findConflictingSlot, localNowHHmm } from "@/lib/slots";
import { isValidTime, timeToMinutes, todayISO } from "@/lib/utils";
import { Slot } from "@/models/Slot";

export const dynamic = "force-dynamic";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const updateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a valid date.").optional(),
  startTime: z.string().regex(timeRegex, "Choose a valid start time.").optional(),
  endTime: z.string().regex(timeRegex, "Choose a valid end time.").optional(),
  fee: z.coerce.number().min(0, "Fee cannot be negative.").max(100000).optional(),
  mode: z.enum(["In-Person", "Online"]).optional(),
});

async function loadOwnedSlot(id: string, userId: string, doctorId?: string | null) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Slot not found.");
  const slot = await Slot.findById(id);
  if (!slot) throw new ApiError(404, "Slot not found.");
  const owns = String(slot.doctorUser) === userId || (doctorId && String(slot.doctor) === doctorId);
  if (!owns) throw new ApiError(403, "You can only manage your own consultation slots.");
  return slot;
}

export const PATCH = route(async (req, ctx) => {
  const session = await requireSession(["operator"]);
  const { id } = await ctx.params;
  const data = updateSchema.parse(await readJson(req));

  await connectDB();
  const slot = await loadOwnedSlot(id, session.id, session.doctorId);

  if (slot.isBooked) {
    throw new ApiError(409, "This slot has a booked appointment. Cancel the appointment before editing the slot.");
  }

  const next = {
    date: data.date ?? slot.date,
    startTime: data.startTime ?? slot.startTime,
    endTime: data.endTime ?? slot.endTime,
    fee: data.fee ?? slot.fee,
    mode: data.mode ?? slot.mode,
  };

  if (!isValidTime(next.startTime) || !isValidTime(next.endTime)) {
    throw new ApiError(400, "Choose valid start and end times.");
  }
  if (timeToMinutes(next.endTime) <= timeToMinutes(next.startTime)) {
    throw new ApiError(400, "End time must be later than the start time.");
  }

  const today = todayISO();
  if (next.date < today) throw new ApiError(400, "You cannot move a slot to a past date.");
  if (next.date === today && timeToMinutes(next.startTime) <= timeToMinutes(localNowHHmm()) + 15) {
    throw new ApiError(400, "Today's slot must start at least 15 minutes from now.");
  }

  const conflict = await findConflictingSlot(
    String(slot.doctor),
    next.date,
    next.startTime,
    next.endTime,
    String(slot._id)
  );
  if (conflict && String(conflict._id) !== String(slot._id)) {
    throw new ApiError(409, conflictMessage(conflict));
  }

  try {
    Object.assign(slot, next);
    await slot.save();
  } catch (error: any) {
    if (error?.code === 11000) {
      throw new ApiError(409, `You already have a slot on ${next.date} starting at ${next.startTime}.`);
    }
    throw error;
  }

  return ok({ slot, message: "Slot updated successfully." });
});

export const DELETE = route(async (_req, ctx) => {
  const session = await requireSession(["operator"]);
  const { id } = await ctx.params;

  await connectDB();
  const slot = await loadOwnedSlot(id, session.id, session.doctorId);

  if (slot.isBooked) {
    throw new ApiError(409, "This slot has a booked appointment and cannot be removed.");
  }

  await slot.deleteOne();
  return ok({ message: "Slot removed from your schedule." });
});
