import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { sslczEnabled, validateSslczPayment } from "@/lib/sslcommerz";
import { Appointment } from "@/models/Appointment";
import { Payment } from "@/models/Payment";
import { Slot } from "@/models/Slot";

export const dynamic = "force-dynamic";

/**
 * SSLCommerz redirects the customer's browser here (POST form data) after payment.
 * Handles /api/payments/callback/success | fail | cancel and then forwards the
 * patient to the matching CareSync result page.
 */
async function handle(req: Request, ctx: any) {
  const { outcome } = await ctx.params;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, "");

  let params: Record<string, string> = {};
  try {
    if (req.method === "POST") {
      const contentType = req.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        params = await req.json();
      } else {
        const form = await req.formData();
        form.forEach((value, key) => {
          params[key] = String(value);
        });
      }
    } else {
      const url = new URL(req.url);
      url.searchParams.forEach((value, key) => {
        params[key] = value;
      });
    }
  } catch {
    params = {};
  }

  const tranId = params.tran_id || params.bookingRef || "";
  await connectDB();

  const payment = tranId ? await Payment.findOne({ bookingRef: tranId }) : null;
  if (!payment) {
    return NextResponse.redirect(`${appUrl}/payment/fail?reason=unknown_reference`, 303);
  }

  const appointment = await Appointment.findById(payment.appointment);
  const finish = (page: "success" | "fail" | "cancel") =>
    NextResponse.redirect(
      `${appUrl}/payment/${page}?appointment=${payment.appointment}&ref=${payment.bookingRef}`,
      303
    );

  if (outcome === "success") {
    if (payment.status === "Paid") return finish("success");

    // Verify the transaction with SSLCommerz before confirming the appointment.
    const validation = params.val_id && sslczEnabled() ? await validateSslczPayment(params.val_id) : null;
    if (!validation) {
      if (payment.status === "Pending") {
        payment.status = "Failed";
        await payment.save();
        if (appointment && appointment.status === "Pending") {
          await Appointment.updateOne(
            { _id: appointment._id },
            {
              $set: {
                status: "Cancelled",
                paymentStatus: "Failed",
                cancellationReason: "Payment could not be validated with SSLCommerz.",
              },
              $unset: { activeKey: "" },
            }
          );
          await Slot.updateOne(
            { _id: appointment.slot, appointment: appointment._id },
            { $set: { isBooked: false }, $unset: { appointment: "" } }
          );
        }
      }
      return finish("fail");
    }

    payment.status = "Paid";
    payment.transactionId = String(validation.bank_tran_id || validation.val_id || params.val_id || params.bank_tran_id || "");
    payment.paidAt = new Date();
    payment.bankName = String(validation.bank_tran_id ? validation.bank_tran_id.split("_")[0] : params.card_issuer || "SSLCommerz");
    payment.cardType = String(validation.card_type || params.card_type || "SSLCommerz");
    payment.gatewayPayload = validation;
    await payment.save();

    if (appointment && appointment.status === "Pending") {
      await Appointment.updateOne(
        { _id: appointment._id },
        {
          $set: {
            status: "Confirmed",
            paymentStatus: "Paid",
            transactionId: payment.transactionId,
            paymentGateway: "sslcommerz",
          },
        }
      );
    }
    return finish("success");
  }

  // Failed or cancelled payment at SSLCommerz.
  if (payment.status === "Pending") {
    payment.status = outcome === "cancel" ? "Cancelled" : "Failed";
    payment.gatewayPayload = params;
    await payment.save();
  }
  if (appointment && appointment.status === "Pending") {
    await Appointment.updateOne(
      { _id: appointment._id },
      {
        $set: {
          status: "Cancelled",
          paymentStatus: outcome === "cancel" ? "Cancelled" : "Failed",
          cancellationReason:
            outcome === "cancel"
              ? "Payment was cancelled at SSLCommerz. The slot has been released."
              : "Payment failed at SSLCommerz. The slot has been released.",
        },
        $unset: { activeKey: "" },
      }
    );
    await Slot.updateOne(
      { _id: appointment.slot, appointment: appointment._id },
      { $set: { isBooked: false }, $unset: { appointment: "" } }
    );
  }
  return finish(outcome === "cancel" ? "cancel" : "fail");
}

export const POST = handle;
export const GET = handle;
