import { Schema, model, models } from "mongoose";

const ReviewSchema = new Schema(
  {
    patient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    patientName: { type: String, required: true },
    patientImage: { type: String, default: "" },
    doctor: { type: Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    appointment: { type: Schema.Types.ObjectId, ref: "Appointment" },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "" },
  },
  { timestamps: true }
);

ReviewSchema.index({ doctor: 1, createdAt: -1 });
ReviewSchema.index({ appointment: 1 }, { unique: true, sparse: true });

export const Review = models.Review ?? model("Review", ReviewSchema);
