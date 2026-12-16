import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { releaseExpiredHolds, HOLD_MINUTES } from "@/lib/booking";
import { initSslczPayment, sslczEnabled } from "@/lib/sslcommerz";
import { Appointment } from "@/models/Appointment";
import { Payment } from "@/models/Payment";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z.object({ appointmentId: z.string().min(1, "Appointment is required.") });

/** POST /api/payments/init — starts checkout for a pending appointment. */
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
    try {
      const data = await initSslczPayment({
        amount: payment.amount,
        currency: payment.currency,
        tranId: payment.bookingRef,
        successUrl: `${appUrl}/api/payments/callback/success`,
        failUrl: `${appUrl}/api/payments/callback/fail`,
        cancelUrl: `${appUrl}/api/payments/callback/cancel`,
        customer: {
          name: customer?.name || session.name,
          email: customer?.email || session.email,
          phone: customer?.phone,
          address: customer?.address,
          city: customer?.city,
        },
        productName: `Consultation - ${appointment.doctorName}`,
        productCategory: appointment.department || "Consultation",
      });

      payment.gateway = "sslcommerz";
      payment.gatewayPageUrl = data.GatewayPageURL;
      payment.gatewayPayload = { sessionkey: data.sessionkey || "" };
      await payment.save();

      return ok({ gatewayUrl: data.GatewayPageURL, gateway: "sslcommerz" });
    } catch (error: any) {
      console.error("[caresync:sslcommerz-init]", error?.message);
      throw new ApiError(
        502,
        "SSLCommerz sandbox is not reachable right now. Please try again in a moment."
      );
    }
  }

  // Built-in sandbox checkout when no SSLCommerz credentials are configured.
  payment.gateway = "sandbox";
  payment.gatewayPageUrl = `/payment/checkout/${payment._id}`;
  await payment.save();

  return ok({ gatewayUrl: `/payment/checkout/${payment._id}`, gateway: "sandbox" });
});
