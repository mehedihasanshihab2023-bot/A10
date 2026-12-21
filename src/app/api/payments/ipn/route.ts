import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { failSslczPayment, finalizeSslczPayment, readGatewayParams } from "@/lib/payments";

export const dynamic = "force-dynamic";

/**
 * SSLCommerz Instant Payment Notification (IPN) listener.
 * Server-to-server POST (form-urlencoded) sent by SSLCommerz even if the patient
 * closes the browser before returning to the site. Always answers 200 so the
 * gateway does not keep retrying; the browser callback route performs the same
 * idempotent update.
 */
export async function POST(req: Request) {
  const params = await readGatewayParams(req);
  const status = String(params.status || "").toUpperCase();
  const ref = params.tran_id || params.bookingRef || "";

  try {
    await connectDB();

    if (!ref) {
      return NextResponse.json({ received: true, outcome: "missing_reference" });
    }

    if (["VALID", "VALIDATED"].includes(status)) {
      const result = await finalizeSslczPayment(ref, params);
      return NextResponse.json({ received: true, outcome: result.outcome });
    }

    if (["FAILED", "CANCELLED", "UNATTEMPTED", "EXPIRED"].includes(status)) {
      const result = await failSslczPayment(
        ref,
        params,
        status === "CANCELLED" || status === "EXPIRED" ? "cancel" : "fail"
      );
      return NextResponse.json({ received: true, outcome: result.outcome });
    }

    return NextResponse.json({ received: true, outcome: "ignored", status });
  } catch (error: any) {
    console.error("[caresync:sslcommerz-ipn]", error?.message || error);
    // Acknowledge receipt; SSLCommerz treats any 2xx as delivered.
    return NextResponse.json({ received: true, outcome: "error" });
  }
}

export async function GET() {
  return NextResponse.json({
    success: true,
    endpoint: "SSLCommerz IPN listener",
    method: "POST",
  });
}
