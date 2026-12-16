import { Schema, model, models } from "mongoose";

const DepartmentSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true },
    icon: { type: String, default: "Stethoscope" },
    tagline: { type: String, default: "" },
    description: { type: String, default: "" },
    color: { type: String, default: "teal" },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Department = models.Department ?? model("Department", DepartmentSchema);
