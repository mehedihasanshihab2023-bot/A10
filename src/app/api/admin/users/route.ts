import { connectDB } from "@/lib/db";
import { requireSession, ok, route, escapeRegex, parsePage } from "@/lib/api";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/** GET /api/admin/users?role=&search=&page=&limit= */
export const GET = route(async (req) => {
  await requireSession(["admin"]);
  await connectDB();

  const url = new URL(req.url);
  const { page, limit, skip } = parsePage(url, 10, 50);
  const role = url.searchParams.get("role");
  const search = url.searchParams.get("search")?.trim();

  const filter: Record<string, unknown> = {};
  if (role && role !== "all") filter.role = role;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { city: rx }];
  }

  const [users, total, grouped] = await Promise.all([
    User.find(filter).select("-passwordHash").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }, { $project: { _id: 0, role: "$_id", count: 1 } }]),
  ]);

  const counts: Record<string, number> = { all: 0 };
  for (const row of grouped) {
    counts[row.role] = row.count;
    counts.all += row.count;
  }

  return ok({ users, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit, counts });
});
