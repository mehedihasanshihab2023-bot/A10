import { Appointment } from "@/models/Appointment";
import { Payment } from "@/models/Payment";
import { Slot } from "@/models/Slot";

/** Unpaid bookings hold their slot for this many minutes before being released automatically. */
export const HOLD_MINUTES = 20;

export const SLOT_COLLISION_MESSAGE =
  "Sorry, this slot has just been booked by another patient. Please choose a different time.";

/**
 * Release slots held by abandoned checkouts. Called lazily before new bookings and
 * when an operator views their schedule, so no background worker is required.
 */
export async function releaseExpiredHolds(): Promise<number> {
  const cutoff = new Date(Date.now() - HOLD_MINUTES * 60 * 1000);
  const stale = await Appointment.find({
    status: "Pending",
    paymentStatus: "Unpaid",
    createdAt: { $lt: cutoff },
  })
    .select("_id slot")
    .lean<any[]>();

  if (!stale.length) return 0;

  const appointmentIds = stale.map((a) => a._id);
  const slotIds = stale.map((a) => a.slot);

  await Appointment.updateMany(
    { _id: { $in: appointmentIds }, status: "Pending", paymentStatus: "Unpaid" },
    {
      $set: {
        status: "Cancelled",
        paymentStatus: "Cancelled",
        cancellationReason: "The slot hold expired because payment was not completed within 20 minutes.",
      },
      $unset: { activeKey: "" },
    }
  );

  await Slot.updateMany(
    { _id: { $in: slotIds }, isBooked: true, appointment: { $in: appointmentIds } },
    { $set: { isBooked: false }, $unset: { appointment: "" } }
  );

  await Payment.updateMany(
    { appointment: { $in: appointmentIds }, status: "Pending" },
    { $set: { status: "Cancelled" } }
  );

  return stale.length;
}

/** Release a single slot back to the specialist's schedule. */
export async function releaseSlot(slotId: string, appointmentId: string): Promise<void> {
  await Slot.updateOne(
    { _id: slotId, appointment: appointmentId },
    { $set: { isBooked: false }, $unset: { appointment: "" } }
  );
}
