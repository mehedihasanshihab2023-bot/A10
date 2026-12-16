import { z } from "zod";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { DoctorProfile } from "@/models/DoctorProfile";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["approve", "reject", "suspend", "reactivate", "toggle-verified"]),
  reason: z.string().trim().max(400, "Reason must be under 400 characters.").optional(),
});

/** PATCH /api/admin/doctors/[id] — verification workflow & account moderation. */
export const PATCH = route(async (req, ctx) => {
  await requireSession(["admin"]);
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Specialist application not found.");

  const { action, reason } = schema.parse(await readJson(req));
  await connectDB();

  const doctor = await DoctorProfile.findById(id);
  if (!doctor) throw new ApiError(404, "Specialist application not found.");

  let message = "Specialist updated.";

  switch (action) {
    case "approve": {
      if (doctor.status === "approved") throw new ApiError(400, "This specialist is already approved.");
      if (!doctor.licenseNumber) throw new ApiError(400, "A BMDC licence number is required before approval.");
      doctor.status = "approved";
      doctor.verified = true;
      doctor.rejectionReason = "";
      message = `${doctor.name} has been approved and now appears in specialist search.`;
      break;
    }
    case "reject": {
      if (!reason) throw new ApiError(400, "Please provide a reason so the specialist can correct the application.");
      doctor.status = "rejected";
      doctor.verified = false;
      doctor.rejectionReason = reason;
      message = `${doctor.name}'s application was rejected and the specialist has been notified in their dashboard.`;
      break;
    }
    case "suspend": {
      doctor.status = "suspended";
      doctor.rejectionReason = reason || "Suspended by CareSync administration pending review.";
      message = `${doctor.name} has been suspended and removed from public search.`;
      break;
    }
    case "reactivate": {
      doctor.status = "approved";
      doctor.verified = true;
      doctor.rejectionReason = "";
      message = `${doctor.name} has been reactivated.`;
      break;
    }
    case "toggle-verified": {
      if (doctor.status !== "approved") {
        throw new ApiError(400, "Only approved specialists can have their verification badge toggled.");
      }
      doctor.verified = !doctor.verified;
      message = doctor.verified
        ? `Verification badge added to ${doctor.name}.`
        : `Verification badge removed from ${doctor.name}.`;
      break;
    }
  }

  await doctor.save();
  return ok({ doctor, message });
});
