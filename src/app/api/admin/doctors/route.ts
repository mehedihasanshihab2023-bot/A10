import { connectDB } from "@/lib/db";
import { requireSession, ok, route, escapeRegex } from "@/lib/api";
import { DoctorProfile } from "@/models/DoctorProfile";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/** GET /api/admin/doctors?status=pending|approved|rejected|suspended|all&search= */
export const GET = route(async (req) => {
  await requireSession(["admin"]);
  await connectDB();

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "all";
  const search = url.searchParams.get("search")?.trim();

  const filter: Record<string, unknown> = {};
  if (status !== "all") filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: rx },
      { email: rx },
      { licenseNumber: rx },
      { department: rx },
      { clinicName: rx },
      { location: rx },
    ];
  }

  const [doctors, grouped] = await Promise.all([
    DoctorProfile.find(filter).sort({ createdAt: -1 }).lean<any[]>(),
    DoctorProfile.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $project: { _id: 0, status: "$_id", count: 1 } },
    ]),
  ]);

  const userIds = doctors.map((d) => d.user);
  const users = await User.find({ _id: { $in: userIds } }).select("isActive email").lean<any[]>();
  const activeMap = new Map(users.map((u) => [String(u._id), u.isActive !== false]));

  const counts: Record<string, number> = { all: 0 };
  for (const row of grouped) {
    counts[row.status] = row.count;
    counts.all += row.count;
  }

  return ok({
    doctors: doctors.map((d) => ({ ...d, accountActive: activeMap.get(String(d.user)) ?? true })),
    counts,
  });
});
