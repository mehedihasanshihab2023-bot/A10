import { Schema, model, models } from "mongoose";

const SlotSchema = new Schema(
  {
    doctor: { type: Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    doctorUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    doctorName: { type: String, required: true },
    department: { type: String, default: "" },
    clinicName: { type: String, default: "" },
    date: { type: String, required: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm (24h)
    endTime: { type: String, required: true },
    fee: { type: Number, required: true, min: 0 },
    mode: { type: String, enum: ["In-Person", "Online"], default: "In-Person" },
    isBooked: { type: Boolean, default: false },
    appointment: { type: Schema.Types.ObjectId, ref: "Appointment", default: null },
  },
  { timestamps: true }
);

// One physical time slot per doctor — the database-level guarantee against duplicates.
SlotSchema.index({ doctor: 1, date: 1, startTime: 1 }, { unique: true });
SlotSchema.index({ doctor: 1, date: 1, isBooked: 1 });
SlotSchema.index({ date: 1, startTime: 1 });

export const Slot = models.Slot ?? model("Slot", SlotSchema);
