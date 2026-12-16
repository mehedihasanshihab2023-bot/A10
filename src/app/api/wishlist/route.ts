import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireSession, ok, readJson, route, ApiError } from "@/lib/api";
import { attachNextAvailable } from "@/lib/doctors";
import { DoctorProfile } from "@/models/DoctorProfile";
import { Wishlist } from "@/models/Wishlist";

export const dynamic = "force-dynamic";

/** GET /api/wishlist — saved specialists for the signed-in patient. */
export const GET = route(async () => {
  const session = await requireSession(["patient"]);
  await connectDB();

  const saved = await Wishlist.find({ patient: session.id }).sort({ createdAt: -1 }).lean<any[]>();
  const doctorIds = saved.map((w) => w.doctor);
  const doctors = await DoctorProfile.find({ _id: { $in: doctorIds }, status: "approved" }).lean<any[]>();
  const withSlots = await attachNextAvailable(doctors);
  const byId = new Map(withSlots.map((d: any) => [String(d._id), d]));

  const items = saved
    .map((w) => ({ savedAt: w.createdAt, doctor: byId.get(String(w.doctor)) }))
    .filter((item) => item.doctor);

  return ok({ items });
});

const schema = z.object({ doctorId: z.string().min(1, "Specialist is required.") });

/** POST /api/wishlist — toggles a specialist in the patient's saved list. */
export const POST = route(async (req) => {
  const session = await requireSession(["patient"]);
  const { doctorId } = schema.parse(await readJson(req));
  await connectDB();

  const doctor = await DoctorProfile.findOne({ _id: doctorId, status: "approved" }).select("_id").lean();
  if (!doctor) throw new ApiError(404, "Specialist not found.");

  const existing = await Wishlist.findOne({ patient: session.id, doctor: doctorId });
  if (existing) {
    await existing.deleteOne();
    return ok({ saved: false, message: "Removed from your saved specialists." });
  }

  await Wishlist.create({ patient: session.id, doctor: doctorId });
  return ok({ saved: true, message: "Saved to your specialists for quick booking." });
});
