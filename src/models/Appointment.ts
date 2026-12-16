import { Schema, model, models } from "mongoose";

const MedicineSchema = new Schema(
  {
    name: { type: String, required: true },
    dosage: { type: String, default: "" },
    frequency: { type: String, default: "" },
    duration: { type: String, default: "" },
    instructions: { type: String, default: "" },
  },
  { _id: false }
);

const PrescriptionSchema = new Schema(
  {
    diagnosis: { type: String, default: "" },
    medicines: { type: [MedicineSchema], default: [] },
    advice: { type: String, default: "" },
    followUpDate: { type: String, default: "" },
    issuedAt: { type: String, default: "" },
  },
  { _id: false }
);

const AppointmentSchema = new Schema(
  {
    patient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    patientName: { type: String, required: true },
    patientEmail: { type: String, default: "" },
    patientPhone: { type: String, default: "" },
    doctor: { type: Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
    doctorUser: { type: Schema.Types.ObjectId, ref: "User" },
    doctorName: { type: String, required: true },
    doctorImage: { type: String, default: "" },
    department: { type: String, default: "" },
    clinicName: { type: String, default: "" },
    slot: { type: Schema.Types.ObjectId, ref: "Slot", required: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    mode: { type: String, enum: ["In-Person", "Online"], default: "In-Person" },
    fee: { type: Number, required: true },
    status: {
      type: String,
      enum: ["Pending", "Confirmed", "In-Progress", "Completed", "Cancelled"],
      default: "Pending",
    },
    paymentStatus: {
      type: String,
      enum: ["Unpaid", "Pending", "Paid", "Failed", "Cancelled", "Refunded"],
      default: "Unpaid",
    },
    transactionId: { type: String, default: "" },
    paymentGateway: { type: String, default: "" },
    symptoms: { type: String, default: "" },
    attendance: { type: String, enum: ["Pending", "Present", "Absent"], default: "Pending" },
    prescription: { type: PrescriptionSchema, default: null },
    consultationNotes: { type: String, default: "" },
    notesAttachment: {
      type: new Schema({ name: String, url: String }, { _id: false }),
      default: null,
    },
    cancellationReason: { type: String, default: "" },
    reviewed: { type: Boolean, default: false },
    // Set only while the appointment is active; released on cancellation so the
    // unique sparse index prevents double booking but allows re-booking later.
    activeKey: { type: String, default: undefined },
  },
  { timestamps: true }
);

AppointmentSchema.index({ activeKey: 1 }, { unique: true, sparse: true });
AppointmentSchema.index({ patient: 1, date: -1 });
AppointmentSchema.index({ doctor: 1, date: -1 });
AppointmentSchema.index({ status: 1, date: 1 });

export const Appointment = models.Appointment ?? model("Appointment", AppointmentSchema);
