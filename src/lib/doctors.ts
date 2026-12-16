import { Slot } from "@/models/Slot";
import { timeToMinutes, todayISO } from "./utils";

/** A slot is offered publicly only if it starts at least this many minutes from now. */
export const MIN_LEAD_MINUTES = 15;

export function isSlotInFuture(date: string, startTime: string, leadMinutes = MIN_LEAD_MINUTES): boolean {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = startTime.split(":").map(Number);
  const slotDate = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return slotDate.getTime() > Date.now() + leadMinutes * 60 * 1000;
}

export async function getAvailableSlotsForDoctor(doctorId: string) {
  const today = todayISO();
  const slots = await Slot.find({ doctor: doctorId, isBooked: false, date: { $gte: today } })
    .sort({ date: 1, startTime: 1 })
    .lean<any[]>();
  return slots.filter((s) => isSlotInFuture(s.date, s.startTime));
}

/** Attach the earliest bookable slot to each doctor (used on cards and search results). */
export async function attachNextAvailable<T extends { _id: any }>(doctors: T[]): Promise<Array<T & { nextAvailable: any }>> {
  const today = todayISO();
  if (!doctors.length) return [];
  const ids = doctors.map((d) => d._id);

  const slots = await Slot.find({ doctor: { $in: ids }, isBooked: false, date: { $gte: today } })
    .sort({ date: 1, startTime: 1 })
    .lean<any[]>();

  const byDoctor = new Map<string, any>();
  for (const slot of slots) {
    const key = String(slot.doctor);
    if (byDoctor.has(key)) continue;
    if (!isSlotInFuture(slot.date, slot.startTime)) continue;
    byDoctor.set(key, slot);
  }

  return doctors.map((d) => ({ ...d, nextAvailable: byDoctor.get(String(d._id)) ?? null }));
}

export { timeToMinutes };
