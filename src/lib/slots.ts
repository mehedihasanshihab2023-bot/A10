import { Slot } from "@/models/Slot";
import { formatDate, formatTime } from "./utils";

/**
 * Returns an existing slot for the same doctor on the same date whose time range
 * overlaps [startTime, endTime). Used to prevent creating duplicate or overlapping slots.
 */
export async function findConflictingSlot(
  doctorId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeSlotId?: string
): Promise<any | null> {
  const query: Record<string, unknown> = {
    doctor: doctorId,
    date,
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };
  if (excludeSlotId) query._id = { $ne: excludeSlotId };
  return Slot.findOne(query).lean();
}

export function conflictMessage(slot: { date: string; startTime: string; endTime: string }): string {
  return `You already have a slot on ${formatDate(slot.date)} from ${formatTime(slot.startTime)} to ${formatTime(slot.endTime)}. Please choose a different time.`;
}

export function localNowHHmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}
