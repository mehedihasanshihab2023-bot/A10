import { Schema, model, models } from "mongoose";

const ContactMessageSchema = new Schema(
  {
    ticketId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ["open", "resolved"], default: "open" },
  },
  { timestamps: true }
);

export const ContactMessage =
  models.ContactMessage ?? model("ContactMessage", ContactMessageSchema);
