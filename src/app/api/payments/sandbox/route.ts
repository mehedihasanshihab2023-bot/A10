import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { releaseExpiredHolds } from "@/lib/booking";
import { Appointment } from "@/models/Appointment";
import { Payment } from "@/models/Payment";
import { Slot } from "@/models/Slot";

export const dynamic = "force-dynamic";

const schema = z.object({
  paymentId: z.string().min(1),
  outcome: z.enum(["success", "fail", "cancel"]),
});

/** POST /api/payments/sandbox — simulates the payment gateway outcome in local/demo mode. */
export const POST = route(async (req) => {
  const session = await requireSession(["patient"]);
  const { paymentId, outcome } = schema.parse(await readJson(req));

  await connectDB();
  await releaseExpiredHolds();

  const payment = await Payment.findById(paymentId).lean<any>();
  if (!payment) throw new ApiError(404, "Payment session not found.");
  if (String(payment.patient) !== session.id && session.role !== "admin") {
    throw new ApiError(403, "You do not have access to this payment.");
  }
  if (payment.gateway !== "sandbox") {
    throw new ApiError(400, "This payment is handled by SSLCommerz and cannot be completed in the sandbox.");
  }

  const appointment = await Appointment.findById(payment.appointment).lean<any>();
  if (!appointment) throw new ApiError(404, "Appointment not found for this payment.");

  if (payment.status !== "Pending") {
    // Already finalised — send the patient to the matching result page.
    const target =
      payment.status === "Paid"
        ? `/payment/success?appointment=${appointment._id}&ref=${payment.bookingRef}`
        : payment.status === "Refunded" || payment.status === "Cancelled"
          ? `/payment/cancel?appointment=${appointment._id}&ref=${payment.bookingRef}`
          : `/payment/fail?appointment=${appointment._id}&ref=${payment.bookingRef}`;
    return ok({ redirectUrl: target, alreadyProcessed: true });
  }

  if (appointment.status !== "Pending") {
    throw new ApiError(409, "This booking is no longer pending payment. Please choose a slot again.");
  }

  if (outcome === "success") {
    const transactionId = `SBX${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const updated = await Payment.findOneAndUpdate(
      { _id: payment._id, status: "Pending" },
      {
        $set: {
          status: "Paid",
          transactionId,
          paidAt: new Date(),
          bankName: "CareSync Sandbox Bank",
          cardType: "VISA-Debit",
          gatewayPayload: { simulated: true, outcome },
        },
      },
      { returnDocument: "after" }
    );
    if (!updated) throw new ApiError(409, "This payment has already been processed.");

    await Appointment.updateOne(
      { _id: appointment._id },
      {
        $set: {
          paymentStatus: "Paid",
          status: "Confirmed",
          transactionId,
          paymentGateway: "sandbox",
        },
      }
    );

    return ok({
      redirectUrl: `/payment/success?appointment=${appointment._id}&ref=${payment.bookingRef}`,
    });
  }

  const cancelled = outcome === "cancel";
  const updated = await Payment.findOneAndUpdate(
    { _id: payment._id, status: "Pending" },
    {
      $set: {
        status: cancelled ? "Cancelled" : "Failed",
        gatewayPayload: { simulated: true, outcome },
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw new ApiError(409, "This payment has already been processed.");

  await Appointment.updateOne(
    { _id: appointment._id },
    {
      $set: {
        status: "Cancelled",
        paymentStatus: cancelled ? "Cancelled" : "Failed",
        cancellationReason: cancelled
          ? "Payment was cancelled at checkout. The slot has been released."
          : "Payment failed at checkout. The slot has been released.",
      },
      $unset: { activeKey: "" },
    }
  );
  await Slot.updateOne(
    { _id: appointment.slot, appointment: appointment._id },
    { $set: { isBooked: false }, $unset: { appointment: "" } }
  );

  return ok({
    redirectUrl: `/payment/${cancelled ? "cancel" : "fail"}?appointment=${appointment._id}&ref=${payment.bookingRef}`,
  });
});
