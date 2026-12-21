import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { failSslczPayment, finalizeSslczPayment, readGatewayParams } from "@/lib/payments";

export const dynamic = "force-dynamic";

/**
 * SSLCommerz redirects the customer's browser here (POST form data, GET also
 * accepted) after payment: /api/payments/callback/success | fail | cancel.
 * Confirms/updates the payment and forwards the patient to the matching page.
 */
async function handle(req: Request, ctx: any) {
  const { outcome } = await ctx.params;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/$/, "");
  const params = await readGatewayParams(req);
  const ref = params.tran_id || params.bookingRef || "";

  await connectDB();

  const finish = (payment: any, page: "success" | "fail" | "cancel", extra = "") => {
    const parts: string[] = [];
    if (payment?.appointment) parts.push(`appointment=${payment.appointment}`);
    const finalRef = payment?.bookingRef || ref;
    if (finalRef) parts.push(`ref=${encodeURIComponent(finalRef)}`);
    if (extra) parts.push(extra);
    const query = parts.join("&");
    return NextResponse.redirect(`${appUrl}/payment/${page}${query ? `?${query}` : ""}`, 303);
  };

  if (outcome === "success") {
    const result = await finalizeSslczPayment(ref, params);
    if (result.outcome === "missing") return finish(null, "fail", "reason=unknown_reference");
    if (result.outcome === "success" || result.outcome === "duplicate") return finish(result.payment, "success");
    if (result.outcome === "expired" || result.outcome === "refunded") {
      return finish(result.payment, "fail", `reason=${result.reason || "booking_expired"}`);
    }
    return finish(result.payment, "fail", `reason=${result.reason || "payment_failed"}`);
  }

  if (outcome === "fail" || outcome === "cancel") {
    const result = await failSslczPayment(ref, params, outcome);
    if (result.outcome === "missing") return finish(null, "fail", "reason=unknown_reference");
    if (result.outcome === "success") return finish(result.payment, "success");
    if (result.outcome === "duplicate") return finish(result.payment, "success");
    if (result.outcome === "refunded" || result.outcome === "expired") {
      return finish(result.payment, "fail", "reason=booking_expired");
    }
    return finish(result.payment, outcome === "cancel" ? "cancel" : "fail");
  }

  return NextResponse.redirect(`${appUrl}/payment/fail?reason=unknown_outcome`, 303);
}

export const POST = handle;
export const GET = handle;
