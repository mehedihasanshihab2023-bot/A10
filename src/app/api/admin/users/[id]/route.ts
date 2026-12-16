import { z } from "zod";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { DoctorProfile } from "@/models/DoctorProfile";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const schema = z.object({
  role: z.enum(["patient", "operator", "admin"]).optional(),
  isActive: z.boolean().optional(),
});

/** PATCH /api/admin/users/[id] — change a user's role or suspend / reactivate the account. */
export const PATCH = route(async (req, ctx) => {
  const session = await requireSession(["admin"]);
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "User not found.");

  const data = schema.parse(await readJson(req));
  if (data.role === undefined && data.isActive === undefined) {
    throw new ApiError(400, "Nothing to update.");
  }
  if (String(id) === session.id) {
    throw new ApiError(400, "You cannot change your own role or account status.");
  }

  await connectDB();
  const user = await User.findById(id).select("+passwordHash");
  if (!user) throw new ApiError(404, "User not found.");

  let message = "Account updated.";

  if (data.role !== undefined && data.role !== user.role) {
    const previousRole = user.role;
    user.role = data.role;

    if (data.role === "operator") {
      const existing = await DoctorProfile.findOne({ user: user._id });
      if (!existing) {
        await DoctorProfile.create({
          user: user._id,
          name: user.name,
          email: user.email,
          image: user.image || "",
          department: "General Medicine",
          fee: 600,
          status: "pending",
          verified: false,
        });
        message = `${user.name} is now a specialist. A pending verification profile was created — review it in Specialist Verification.`;
      } else {
        await DoctorProfile.updateOne(
          { _id: existing._id, status: "suspended" },
          { $set: { status: "pending", rejectionReason: "" } }
        );
        message = `${user.name} is now a specialist.`;
      }
    } else if (previousRole === "operator") {
      await DoctorProfile.updateOne(
        { user: user._id },
        {
          $set: {
            status: "suspended",
            verified: false,
            rejectionReason: "Specialist role was changed by CareSync administration.",
          },
        }
      );
      message = `${user.name}'s role was changed to ${data.role}. Their specialist listing was removed from public search.`;
    } else {
      message = `${user.name}'s role was changed to ${data.role}.`;
    }
  }

  if (data.isActive !== undefined) {
    user.isActive = data.isActive;
    message = data.isActive
      ? `${user.name}'s account has been reactivated.`
      : `${user.name}'s account has been suspended. They can no longer sign in.`;
  }

  await user.save();
  const safe = await User.findById(user._id).select("-passwordHash").lean();

  return ok({ user: safe, message });
});
