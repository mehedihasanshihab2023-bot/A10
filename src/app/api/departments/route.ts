import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route } from "@/lib/api";
import { slugify } from "@/lib/utils";
import { Department } from "@/models/Department";
import { DoctorProfile } from "@/models/DoctorProfile";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await connectDB();
  const [departments, stats] = await Promise.all([
    Department.find().sort({ order: 1, name: 1 }).lean<any[]>(),
    DoctorProfile.aggregate([
      { $match: { status: "approved" } },
      {
        $group: {
          _id: "$department",
          doctorCount: { $sum: 1 },
          fromFee: { $min: "$fee" },
          avgRating: { $avg: "$rating" },
        },
      },
    ]),
  ]);

  const statMap = new Map(stats.map((s) => [s._id, s]));
  return ok({
    departments: departments.map((d) => ({
      ...d,
      doctorCount: statMap.get(d.name)?.doctorCount ?? 0,
      fromFee: statMap.get(d.name)?.fromFee ?? null,
      avgRating: statMap.get(d.name)?.avgRating ? Math.round(statMap.get(d.name).avgRating * 10) / 10 : null,
    })),
  });
});

const createSchema = z.object({
  name: z.string().trim().min(2, "Department name is required.").max(60),
  tagline: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().max(600).optional().default(""),
  icon: z.string().trim().max(40).optional().default("Stethoscope"),
  color: z.string().trim().max(20).optional().default("teal"),
});

export const POST = route(async (req) => {
  await requireSession(["admin"]);
  const data = createSchema.parse(await readJson(req));
  await connectDB();

  const exists = await Department.findOne({ name: new RegExp(`^${data.name}$`, "i") }).lean();
  if (exists) {
    const { ApiError } = await import("@/lib/api");
    throw new ApiError(409, "A department with this name already exists.");
  }

  const count = await Department.countDocuments();
  const department = await Department.create({
    ...data,
    slug: slugify(data.name),
    order: count + 1,
  });
  return ok({ department, message: "Department created." }, 201);
});
