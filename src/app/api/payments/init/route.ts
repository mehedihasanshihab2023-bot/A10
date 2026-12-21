import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { releaseExpiredHolds, HOLD_MINUTES } from "@/lib/booking";
import { generateUniqueTranId } from "@/lib/payments";
import { initSslczPayment, sslczEnabled } from "@/lib/sslcommerz";
import { Appointment } from "@/models/Appointment";
import { Payment } from "@/models/Payment";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z.object({ appointmentId: z.string().min(1, "Appointment is required.") });

/**
 * POST /api/payments/init - starts (or restarts) checkout for a pending appointment.
 * In SSLCommerz mode every call creates a brand-new gateway session with a fresh
 * unique tran_id so stale/expired sessions are never reused.
 */
export const POST = route(async (req) => {
  const session = await requireSession(["patient"]);
  const { appointmentId } = schema.parse(await readJson(req));

  await connectDB();
  await releaseExpiredHolds();

  const appointment = await Appointment.findById(appointmentId).lean<any>();
  if (!appointment || String(appointment.patient) !== session.id) {
    throw new ApiError(404, "Appointment not found.");
  }

  if (appointment.paymentStatus === "Paid") {
    return ok({
      alreadyPaid: true,
      redirectUrl: `/payment/success?appointment=${appointment._id}`,
    });
  }

  if (appointment.status !== "Pending" || appointment.paymentStatus !== "Unpaid") {
    throw new ApiError(
      409,
      `This booking is no longer awaiting payment (the slot hold lasts ${HOLD_MINUTES} minutes). Please choose a slot again.`
    );
  }

  const payment = await Payment.findOne({ appointment: appointment._id }).sort({ createdAt: -1 });
  if (!payment || payment.status !== "Pending") {
    throw new ApiError(409, "No pending payment was found for this appointment. Please book the slot again.");
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, "");

  if (sslczEnabled()) {
    const customer = await User.findById(session.id).lean<any>();

    let tranId: string;
    try {
      tranId = await generateUniqueTranId(payment.bookingRef);
    } catch {
      throw new ApiError(500, "Could not start checkout right now. Please try again.");
    }

    try {
      const data = await initSslczPayment({
        amount: payment.amount,
        currency: payment.currency || "BDT",
        tranId,
        successUrl: `${appUrl}/api/payments/callback/success`,
        failUrl: `${appUrl}/api/payments/callback/fail`,
        cancelUrl: `${appUrl}/api/payments/callback/cancel`,
        ipnUrl: `${appUrl}/api/payments/ipn`,
        customer: {
          name: customer?.name || session.name,
          email: customer?.email || session.email,
          phone: customer?.phone,
          address: customer?.address,
          city: customer?.city,
        },
        productName: `Consultation - ${appointment.doctorName}`.slice(0, 250),
        productCategory: appointment.department || "Consultation",
        valueA: payment.bookingRef,
        valueB: String(payment._id),
      });

      const updated = await Payment.findOneAndUpdate(
        { _id: payment._id },
        {
          $set: {
            gateway: "sslcommerz",
            tranId,
            gatewayPageUrl: data.GatewayPageURL,
            gatewayPayload: {
              sessionkey: data.sessionkey || "",
              requestedAt: new Date().toISOString(),
            },
          },
          $push: { tranIds: tranId },
        },
        { returnDocument: "after" }
      );

      return ok({
        gatewayUrl: data.GatewayPageURL,
        gateway: "sslcommerz",
        tranId,
        paymentId: String(updated?._id || payment._id),
      });
    } catch (error: any) {
      // Keep the payment Pending so the patient can retry with a fresh session.
      console.error("[caresync:sslcommerz-init]", error?.message);
      throw new ApiError(
        502,
        error?.message || "SSLCommerz could not create a payment session. Please try again in a moment."
      );
    }
  }

  // Built-in sandbox checkout when no SSLCommerz credentials are configured.
  payment.gateway = "sandbox";
  payment.gatewayPageUrl = `/payment/checkout/${payment._id}`;
  payment.gatewayPayload = { mode: "sandbox", requestedAt: new Date().toISOString() };
  await payment.save();

  return ok({ gatewayUrl: `/payment/checkout/${payment._id}`, gateway: "sandbox" });
});
