import { Schema, model, models } from "mongoose";

const PaymentSchema = new Schema(
  {
    appointment: { type: Schema.Types.ObjectId, ref: "Appointment", required: true },
    patient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "BDT" },
    status: {
      type: String,
      enum: ["Pending", "Paid", "Failed", "Cancelled", "Refunded", "Unpaid"],
      default: "Pending",
    },
    gateway: { type: String, enum: ["sandbox", "sslcommerz", "stripe"], default: "sandbox" },
    transactionId: { type: String, default: "" },
    bookingRef: { type: String, required: true, unique: true },
    // Latest SSLCommerz tran_id for this payment, plus every tran_id issued for
    // earlier checkout attempts so late callbacks/IPN for any attempt still match.
    tranId: { type: String, default: "" },
    tranIds: { type: [String], default: [] },
    valId: { type: String, default: "" },
    gatewayPageUrl: { type: String, default: "" },
    bankName: { type: String, default: "" },
    cardType: { type: String, default: "" },
    gatewayPayload: { type: Schema.Types.Mixed, default: null },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
    refundNote: { type: String, default: "" },
  },
  { timestamps: true }
);

PaymentSchema.index({ patient: 1, createdAt: -1 });
PaymentSchema.index({ doctor: 1, status: 1 });
PaymentSchema.index({ status: 1, createdAt: -1 });
PaymentSchema.index({ tranId: 1 });
PaymentSchema.index({ tranIds: 1 });

export const Payment = models.Payment ?? model("Payment", PaymentSchema);
