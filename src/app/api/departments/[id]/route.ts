import { z } from "zod";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { slugify } from "@/lib/utils";
import { Department } from "@/models/Department";
import { DoctorProfile } from "@/models/DoctorProfile";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().trim().min(2, "Department name is required.").max(60).optional(),
  tagline: z.string().trim().max(120).optional(),
  description: z.string().trim().max(600).optional(),
  icon: z.string().trim().max(40).optional(),
  color: z.string().trim().max(20).optional(),
  order: z.number().int().min(0).max(999).optional(),
});

/**
 * PATCH /api/departments/[id] — admin edit of a platform department.
 * Renaming a department also moves every specialist profile to the new name so
 * public search and department counts stay consistent.
 */
export const PATCH = route(async (req, ctx) => {
  await requireSession(["admin"]);
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Department not found.");

  const data = updateSchema.parse(await readJson(req));
  await connectDB();

  const department = await Department.findById(id);
  if (!department) throw new ApiError(404, "Department not found.");

  const previousName = department.name;

  if (data.name && data.name.toLowerCase() !== previousName.toLowerCase()) {
    const duplicate = await Department.findOne({
      _id: { $ne: department._id },
      name: new RegExp(`^${data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    }).lean();
    if (duplicate) throw new ApiError(409, "A department with this name already exists.");
    department.name = data.name;
    department.slug = slugify(data.name);
  }

  if (data.tagline !== undefined) department.tagline = data.tagline;
  if (data.description !== undefined) department.description = data.description;
  if (data.icon !== undefined) department.icon = data.icon;
  if (data.color !== undefined) department.color = data.color;
  if (data.order !== undefined) department.order = data.order;

  await department.save();

  let movedDoctors = 0;
  if (department.name !== previousName) {
    const res = await DoctorProfile.updateMany(
      { department: previousName },
      { $set: { department: department.name } }
    );
    movedDoctors = res.modifiedCount ?? 0;
  }

  return ok({
    department,
    movedDoctors,
    message:
      movedDoctors > 0
        ? `Department updated. ${movedDoctors} specialist profile${movedDoctors === 1 ? "" : "s"} moved to ${department.name}.`
        : "Department updated.",
  });
});

/** DELETE /api/departments/[id] — admin removal. Departments with specialists must be emptied first. */
export const DELETE = route(async (_req, ctx) => {
  await requireSession(["admin"]);
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Department not found.");

  await connectDB();
  const department = await Department.findById(id);
  if (!department) throw new ApiError(404, "Department not found.");

  const doctors = await DoctorProfile.countDocuments({ department: department.name });
  if (doctors > 0) {
    throw new ApiError(
      409,
      `${doctors} specialist${doctors === 1 ? " is" : "s are"} assigned to ${department.name}. Move them to another department before deleting it.`
    );
  }

  await department.deleteOne();
  return ok({ message: `${department.name} was removed from the platform.` });
});
