import { connectDB } from "./db";
import { validateSslczPayment } from "./sslcommerz";
import { Appointment } from "@/models/Appointment";
import { Payment } from "@/models/Payment";
import { Slot } from "@/models/Slot";

export type GatewayParams = Record<string, any>;

export type FinalizeResult = {
  outcome: "success" | "failed" | "expired" | "duplicate" | "refunded" | "missing" | "cancelled";
  payment: any | null;
  appointment?: any | null;
  alreadyProcessed?: boolean;
  reason?: string;
};

const GATEWAY_FIELDS = [
  "status",
  "tran_id",
  "val_id",
  "amount",
  "currency",
  "card_type",
  "card_brand",
  "card_issuer",
  "bank_tran_id",
  "bank_name",
  "tran_date",
  "store_amount",
  "risk_level",
  "risk_title",
  "failedreason",
  "error",
];

/** Keeps only compact, useful fields from a gateway payload. */
export function pickGatewayFields(data: Record<string, any> = {}) {
  const out: Record<string, string | number> = {};
  for (const key of GATEWAY_FIELDS) {
    const value = data?.[key];
    if (value !== undefined && value !== null && value !== "") {
      out[key] = typeof value === "string" ? value.slice(0, 240) : value;
    }
  }
  return out;
}

/** Normalises a callback / IPN request body (form-urlencoded, JSON or query). */
export async function readGatewayParams(req: Request): Promise<GatewayParams> {
  const params: GatewayParams = {};
  try {
    const url = new URL(req.url);
    url.searchParams.forEach((value, key) => {
      params[key] = value;
    });
  } catch {
    /* ignore malformed URLs */
  }

  if (req.method === "GET" || req.method === "HEAD") return params;

  try {
    const contentType = (req.headers.get("content-type") || "").toLowerCase();
    if (contentType.includes("application/json")) {
      const body = (await req.json()) as Record<string, unknown>;
      for (const [key, value] of Object.entries(body || {})) {
        if (value !== undefined && value !== null) params[key] = String(value);
      }
    } else if (contentType.includes("form-urlencoded") || contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      form.forEach((value, key) => {
        params[key] = String(value);
      });
    } else {
      const text = await req.text();
      if (text) {
        const parsed = new URLSearchParams(text);
        parsed.forEach((value, key) => {
          params[key] = value;
        });
      }
    }
  } catch {
    /* keep query params when the body cannot be parsed */
  }
  return params;
}

/** Finds the payment referenced by an SSLCommerz tran_id (current or earlier attempt) or booking ref. */
export async function findPaymentByGatewayRef(ref?: string) {
  const clean = String(ref || "").trim();
  if (!clean) return null;
  return Payment.findOne({
    $or: [{ tranIds: clean }, { tranId: clean }, { bookingRef: clean }],
  });
}

/** Creates a fresh, unique, gateway-friendly transaction id (SSLCommerz max 30 chars). */
export async function generateUniqueTranId(bookingRef: string): Promise<string> {
  for (let i = 0; i < 8; i += 1) {
    const stamp = Date.now().toString(36).toUpperCase().slice(-4);
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase().padEnd(3, "0");
    const candidate = `${bookingRef}-${stamp}${rand}`.slice(0, 30);
    const exists = await Payment.exists({
      $or: [{ tranId: candidate }, { tranIds: candidate }],
    });
    if (!exists) return candidate;
  }
  throw new Error("Could not allocate a unique payment transaction id.");
}

async function releaseHeldSlot(appointment: any) {
  if (!appointment) return;
  await Slot.updateOne(
    { _id: appointment.slot, appointment: appointment._id },
    { $set: { isBooked: false }, $unset: { appointment: "" } }
  );
}

function completionNotes(appointment: any, payment: any) {
  const alreadyPaid = appointment?.paymentStatus === "Paid" && appointment?.status !== "Cancelled";
  if (alreadyPaid) {
    return {
      duplicate: true,
      note: "Duplicate payment detected for an already confirmed appointment. The extra amount is auto-refunded to the original payment method.",
    };
  }
  return {
    duplicate: false,
    note:
      "Payment arrived after the booking hold expired or the appointment was cancelled. The amount is auto-refunded to the original payment method.",
  };
}

async function refundCapturedPayment(paymentId: any, transactionId: string, note: string) {
  const now = new Date();
  return Payment.findOneAndUpdate(
    { _id: paymentId, status: "Paid" },
    {
      $set: {
        status: "Refunded",
        transactionId,
        refundedAt: now,
        refundNote: note,
      },
    },
    { returnDocument: "after" }
  );
}

/**
 * Marks a pending payment as Failed or Cancelled and releases the held slot.
 * Never overwrites a Paid/Refunded payment.
 */
async function failPayment(payment: any, params: GatewayParams, outcome: "fail" | "cancel", note: string) {
  const now = new Date();
  const nextStatus = outcome === "cancel" ? "Cancelled" : "Failed";
  const updated = await Payment.findOneAndUpdate(
    { _id: payment._id, status: "Pending" },
    {
      $set: {
        status: nextStatus,
        gatewayPayload: {
          ...(typeof payment.gatewayPayload === "object" && payment.gatewayPayload ? payment.gatewayPayload : {}),
          ...pickGatewayFields(params),
          note,
          recordedAt: now.toISOString(),
        },
      },
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    const latest = (await Payment.findById(payment._id)) || payment;
    return {
      outcome: latest.status === "Paid" ? "success" : latest.status === "Refunded" ? "refunded" : ("failed" as FinalizeResult["outcome"]),
      payment: latest,
      reason: "already_processed",
    } satisfies FinalizeResult;
  }

  const appointment = await Appointment.findById(payment.appointment);
  if (appointment && appointment.status === "Pending") {
    await Appointment.updateOne(
      { _id: appointment._id, status: "Pending" },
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
    await releaseHeldSlot(appointment);
  }

  return {
    outcome: outcome === "cancel" ? "cancelled" : "failed",
    payment: updated,
    appointment,
    reason: note,
  } satisfies FinalizeResult;
}

/** Public helper for fail/cancel callbacks (browser return). */
export async function failSslczPayment(
  ref: string | undefined,
  params: GatewayParams = {},
  outcome: "fail" | "cancel" = "fail"
): Promise<FinalizeResult> {
  await connectDB();
  const payment = await findPaymentByGatewayRef(ref);
  if (!payment) return { outcome: "missing", payment: null, reason: "unknown_transaction" };
  if (payment.gateway !== "sslcommerz") {
    return { outcome: "failed", payment, reason: "invalid_gateway_callback" };
  }
  if (payment.status === "Paid") {
    return { outcome: "success", payment, alreadyProcessed: true };
  }
  if (payment.status === "Refunded") {
    return { outcome: "refunded", payment, alreadyProcessed: true };
  }
  return failPayment(
    payment,
    params,
    outcome,
    outcome === "cancel"
      ? "Payment was cancelled by the patient at SSLCommerz."
      : "Payment failed at SSLCommerz."
  );
}

/**
 * Verifies an SSLCommerz payment (browser success callback or IPN) with the
 * Order Validation API, then atomically confirms the appointment.
 *
 * Idempotent and safe against late/duplicate notifications:
 *  - appointment already cancelled / hold expired -> payment recorded as Refunded
 *  - appointment already paid via another transaction -> extra payment Refunded
 */
export async function finalizeSslczPayment(ref: string | undefined, params: GatewayParams = {}): Promise<FinalizeResult> {
  await connectDB();
  const payment = await findPaymentByGatewayRef(ref);
  if (!payment) return { outcome: "missing", payment: null, reason: "unknown_transaction" };

  if (payment.gateway !== "sslcommerz") {
    return { outcome: "failed", payment, reason: "invalid_gateway_callback" };
  }
  if (payment.status === "Paid") return { outcome: "success", payment, alreadyProcessed: true };
  if (payment.status === "Refunded") return { outcome: "refunded", payment, alreadyProcessed: true };

  const postedStatus = String(params.status || "").toUpperCase();
  const valId = String(params.val_id || "").trim();

  // Gateway explicitly reports a non-success state, or no validation id was sent.
  if (["FAILED", "CANCELLED", "UNATTEMPTED", "EXPIRED"].includes(postedStatus) || !valId) {
    const isCancel = ["CANCELLED", "EXPIRED"].includes(postedStatus);
    return failPayment(
      payment,
      params,
      isCancel ? "cancel" : "fail",
      `SSLCommerz reported status ${postedStatus || "UNKNOWN"}.`
    );
  }

  // Ask SSLCommerz to confirm the transaction (never trust the browser payload alone).
  const validation = await validateSslczPayment(valId);
  const validatedStatus = String(validation?.status || "").toUpperCase();
  const expectedTran = String(params.tran_id || payment.tranId || payment.bookingRef || "").trim();
  const knownTranIds = new Set<string>(
    [payment.tranId, payment.bookingRef, ...(Array.isArray(payment.tranIds) ? payment.tranIds : [])].filter(Boolean).map(String)
  );
  const validationTran = String(validation?.tran_id || "").trim();
  const tranOk = Boolean(validation) && (!validationTran || knownTranIds.has(validationTran));
  const amountOk = Boolean(validation) && Math.abs(Number(validation.amount) - Number(payment.amount)) < 0.02;
  const currencyOk =
    Boolean(validation) &&
    (!validation.currency || String(validation.currency).toUpperCase() === String(payment.currency || "BDT").toUpperCase());

  if (!validation || !["VALID", "VALIDATED"].includes(validatedStatus) || !tranOk || !amountOk || !currencyOk) {
    return failPayment(
      payment,
      { ...params, ...pickGatewayFields(validation || {}) },
      "fail",
      "Payment verification with SSLCommerz failed (invalid status, transaction, amount or currency)."
    );
  }

  const now = new Date();
  const transactionId = String(
    validation.bank_tran_id || params.bank_tran_id || validation.val_id || valId || ""
  ).slice(0, 120);
  const bankTranId = String(validation.bank_tran_id || params.bank_tran_id || "");
  const bankName = String(
    validation.bank_name || params.card_issuer || (bankTranId ? bankTranId.split("_")[0] : "") || "SSLCommerz"
  ).slice(0, 80);
  const cardType = String(validation.card_type || params.card_type || "SSLCommerz").slice(0, 80);
  const previousPayload =
    typeof payment.gatewayPayload === "object" && payment.gatewayPayload ? payment.gatewayPayload : {};

  const captured = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $in: ["Pending", "Failed", "Cancelled"] } },
    {
      $set: {
        status: "Paid",
        tranId: expectedTran || payment.tranId || payment.bookingRef,
        valId,
        transactionId,
        paidAt: now,
        bankName,
        cardType,
        gatewayPayload: {
          ...previousPayload,
          ...pickGatewayFields(params),
          validation: { ...pickGatewayFields(validation), status: validatedStatus },
          verifiedAt: now.toISOString(),
        },
      },
    },
    { returnDocument: "after" }
  );

  if (!captured) {
    // A concurrent callback/IPN already finalised this payment.
    const latest = (await Payment.findById(payment._id)) || payment;
    if (latest.status === "Paid") return { outcome: "success", payment: latest, alreadyProcessed: true };
    if (latest.status === "Refunded") return { outcome: "refunded", payment: latest, alreadyProcessed: true };
    return { outcome: "failed", payment: latest, reason: "already_processed" };
  }

  const appointment = await Appointment.findById(captured.appointment);
  if (!appointment) {
    const refunded = await refundCapturedPayment(
      captured._id,
      transactionId,
      "The appointment for this payment no longer exists. The amount is auto-refunded."
    );
    return { outcome: "refunded", payment: refunded || captured, appointment: null, reason: "appointment_missing" };
  }

  if (appointment.status !== "Pending") {
    const { duplicate, note } = completionNotes(appointment, captured);
    const refunded = await refundCapturedPayment(captured._id, transactionId, note);
    return {
      outcome: duplicate ? "duplicate" : "expired",
      payment: refunded || captured,
      appointment,
      reason: duplicate ? "duplicate_payment" : "booking_expired",
    };
  }

  const confirmed = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: "Pending", paymentStatus: { $ne: "Paid" } },
    {
      $set: {
        status: "Confirmed",
        paymentStatus: "Paid",
        transactionId,
        paymentGateway: "sslcommerz",
      },
    },
    { returnDocument: "after" }
  );

  if (!confirmed) {
    // Appointment changed in the tiny window above (cancelled by hold expiry or paid by another payment).
    const latestAppointment = await Appointment.findById(appointment._id);
    const { duplicate, note } = completionNotes(latestAppointment || appointment, captured);
    const refunded = await refundCapturedPayment(captured._id, transactionId, note);
    return {
      outcome: duplicate ? "duplicate" : "expired",
      payment: refunded || captured,
      appointment: latestAppointment || appointment,
      reason: duplicate ? "duplicate_payment" : "booking_expired",
    };
  }

  return { outcome: "success", payment: captured, appointment: confirmed };
}
