import { Schema, model, models } from "mongoose";

const DoctorProfileSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: "" },
    image: { type: String, default: "" },
    department: { type: String, required: true },
    specialty: { type: String, default: "" },
    qualifications: { type: String, default: "" },
    experienceYears: { type: Number, default: 0 },
    fee: { type: Number, required: true, min: 0 },
    bio: { type: String, default: "" },
    clinicName: { type: String, default: "" },
    location: { type: String, default: "" },
    address: { type: String, default: "" },
    languages: { type: [String], default: ["English", "Bangla"] },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    verified: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "suspended"],
      default: "pending",
    },
    licenseNumber: { type: String, default: "" },
    licenseDocument: { type: String, default: "" },
    certificateUrl: { type: String, default: "" },
    rejectionReason: { type: String, default: "" },
    totalConsultations: { type: Number, default: 0 },
  },
  { timestamps: true }
);

DoctorProfileSchema.index({ status: 1, department: 1, fee: 1, rating: -1 });
DoctorProfileSchema.index({ location: 1 });
DoctorProfileSchema.index({ name: 1 });

export const DoctorProfile = models.DoctorProfile ?? model("DoctorProfile", DoctorProfileSchema);
