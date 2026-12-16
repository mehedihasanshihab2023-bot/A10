import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { DoctorProfile } from "@/models/DoctorProfile";

const schema = z.object({
  department: z.string().trim().min(2, "Choose a department.").max(60).optional(),
  specialty: z.string().trim().max(120).optional(),
  qualifications: z.string().trim().max(200).optional(),
  experienceYears: z.coerce.number().min(0).max(60).optional(),
  fee: z.coerce.number().min(0).max(100000).optional(),
  bio: z.string().trim().max(2000).optional(),
  clinicName: z.string().trim().max(120).optional(),
  location: z.string().trim().max(80).optional(),
  address: z.string().trim().max(240).optional(),
  languages: z.union([z.array(z.string().trim().max(30)), z.string()]).optional(),
  licenseNumber: z.string().trim().max(60).optional(),
  licenseDocument: z
    .string()
    .trim()
    .max(3_000_000)
    .optional()
    .refine(
      (v) => !v || /^https?:\/\//i.test(v) || v.startsWith("/") || /^data:image\//i.test(v),
      "Enter a valid document URL or upload an image."
    ),
  certificateUrl: z.string().trim().max(3_000_000).optional(),
});

export const PATCH = route(async (req) => {
  const session = await requireSession(["operator"]);
  const data = schema.parse(await readJson(req));

  await connectDB();
  const profile = await DoctorProfile.findOne({ user: session.id });
  if (!profile) throw new ApiError(404, "Specialist profile not found.");
  if (profile.status === "suspended") {
    throw new ApiError(403, "Your account is suspended. Contact support@caresync.health to make changes.");
  }

  const update: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (key === "languages") {
      update.languages =
        typeof value === "string"
          ? value.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 8)
          : value;
    } else {
      update[key] = value;
    }
  }

  // A rejected application goes back into the admin verification queue once resubmitted.
  if (profile.status === "rejected") {
    update.status = "pending";
    update.rejectionReason = "";
    update.verified = false;
  }

  const updated = await DoctorProfile.findByIdAndUpdate(profile._id, { $set: update }, { returnDocument: "after" }).lean();
  return ok({
    doctor: updated,
    message:
      profile.status === "rejected"
        ? "Your application has been resubmitted for verification."
        : "Specialist profile updated.",
  });
});
