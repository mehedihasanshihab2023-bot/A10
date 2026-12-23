import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { User } from "@/models/User";
import { DoctorProfile } from "@/models/DoctorProfile";

/** GET /api/auth/profile — full profile record of the signed-in user (without password hash). */
export const GET = route(async () => {
  const session = await requireSession();
  await connectDB();
  const user = await User.findById(session.id).select("-passwordHash").lean();
  if (!user) throw new ApiError(404, "Account not found.");
  return ok({ user });
});

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  city: z.string().trim().max(80).optional(),
  address: z.string().trim().max(240).optional(),
  bio: z.string().trim().max(1200, "Bio must be under 1200 characters.").optional(),
  image: z
    .string()
    .trim()
    .max(3_000_000, "Image is too large.")
    .optional()
    .refine(
      (v) =>
        !v ||
        /^https?:\/\//i.test(v) ||
        /^\/(?!\/)[A-Za-z0-9._~\-\/%]+$/.test(v) ||
        /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(v),
      "Please provide a valid image URL or upload a photo."
    ),
});

export const PATCH = route(async (req) => {
  const session = await requireSession();
  const data = schema.parse(await readJson(req));

  await connectDB();

  const update: Record<string, unknown> = {};
  for (const key of ["name", "phone", "city", "address", "bio", "image"] as const) {
    if (data[key] !== undefined) update[key] = data[key];
  }
  if (Object.keys(update).length === 0) throw new ApiError(400, "Nothing to update.");

  const user = await User.findByIdAndUpdate(session.id, { $set: update }, { returnDocument: "after" })
    .select("-passwordHash")
    .lean();
  if (!user) throw new ApiError(404, "Account not found.");

  // Keep the specialist profile in sync with basic identity fields.
  if (session.role === "operator") {
    const doctorUpdate: Record<string, unknown> = {};
    if (update.name !== undefined) doctorUpdate.name = update.name;
    if (update.image !== undefined) doctorUpdate.image = update.image;
    if (Object.keys(doctorUpdate).length) {
      await DoctorProfile.updateOne({ user: session.id }, { $set: doctorUpdate });
    }
  }

  return ok({ user, message: "Profile updated successfully." });
});
