import { connectDB } from "@/lib/db";
import { attachNextAvailable } from "@/lib/doctors";
import { escapeRegex, ok, parsePage, route } from "@/lib/api";
import { DoctorProfile } from "@/models/DoctorProfile";

export const dynamic = "force-dynamic";

const SORTS: Record<string, Record<string, 1 | -1>> = {
  rating: { rating: -1, reviewCount: -1, _id: 1 },
  "fee-asc": { fee: 1, rating: -1, _id: 1 },
  "fee-desc": { fee: -1, rating: -1, _id: 1 },
  experience: { experienceYears: -1, rating: -1, _id: 1 },
  name: { name: 1, _id: 1 },
};

/**
 * GET /api/doctors
 * Compound, multi-field specialist search:
 *   search (name / specialty / department / clinic / city), department, location,
 *   minFee, maxFee, minRating, sort, page & limit (server-side skip/limit).
 */
export const GET = route(async (req) => {
  await connectDB();
  const url = new URL(req.url);
  const sp = url.searchParams;
  const featured = sp.get("featured") === "true";
  const { page, limit, skip } = parsePage(url, featured ? 6 : 9, featured ? 12 : 24);

  const and: Record<string, unknown>[] = [];
  const department = sp.get("department")?.trim();
  const location = sp.get("location")?.trim();
  const search = sp.get("search")?.trim();
  const minFee = Number(sp.get("minFee"));
  const maxFee = Number(sp.get("maxFee"));
  const minRating = Number(sp.get("minRating"));
  const verifiedOnly = sp.get("verified") === "true";

  if (department && department !== "All") and.push({ department });
  if (location && location !== "All") and.push({ location: new RegExp(`^${escapeRegex(location)}$`, "i") });
  if (sp.get("minFee") && Number.isFinite(minFee)) and.push({ fee: { $gte: minFee } });
  if (sp.get("maxFee") && Number.isFinite(maxFee) && maxFee > 0) {
    and.push({ fee: { $lte: maxFee } });
  }
  if (sp.get("minRating") && Number.isFinite(minRating) && minRating > 0) {
    and.push({ rating: { $gte: minRating } });
  }
  if (verifiedOnly) and.push({ verified: true });
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    and.push({
      $or: [
        { name: rx },
        { specialty: rx },
        { department: rx },
        { clinicName: rx },
        { location: rx },
        { qualifications: rx },
      ],
    });
  }

  const filter: Record<string, unknown> = { status: "approved" };
  if (and.length) filter.$and = and;

  const sortKey = featured ? "rating" : sp.get("sort") || "rating";
  const sort = SORTS[sortKey] ?? SORTS.rating;

  const [rows, total, departments, locations, feeAgg] = await Promise.all([
    DoctorProfile.find(filter)
      .select("-licenseDocument -certificateUrl -rejectionReason")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean<any[]>(),
    DoctorProfile.countDocuments(filter),
    DoctorProfile.distinct("department", { status: "approved" }),
    DoctorProfile.distinct("location", { status: "approved" }),
    DoctorProfile.aggregate([
      { $match: { status: "approved" } },
      { $group: { _id: null, minFee: { $min: "$fee" }, maxFee: { $max: "$fee" } } },
    ]),
  ]);

  const doctors = await attachNextAvailable(rows);

  return ok({
    doctors,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
    filters: {
      departments: (departments as string[]).sort(),
      locations: (locations as string[]).sort(),
      minFee: feeAgg[0]?.minFee ?? 0,
      maxFee: feeAgg[0]?.maxFee ?? 5000,
    },
  });
});
