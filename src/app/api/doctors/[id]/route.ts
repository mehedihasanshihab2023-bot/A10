import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getAvailableSlotsForDoctor } from "@/lib/doctors";
import { ApiError, ok, route } from "@/lib/api";
import { DoctorProfile } from "@/models/DoctorProfile";
import { Slot } from "@/models/Slot";
import { Review } from "@/models/Review";
import { Wishlist } from "@/models/Wishlist";

export const dynamic = "force-dynamic";

export const GET = route(async (req, ctx) => {
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Specialist not found.");

  await connectDB();
  const doctor = await DoctorProfile.findById(id).lean<any>();
  if (!doctor) throw new ApiError(404, "Specialist not found.");

  const session = await getSession();
  const isOwner = session?.role === "operator" && session.doctorId === id;
  const isAdmin = session?.role === "admin";
  if (doctor.status !== "approved" && !isOwner && !isAdmin) {
    throw new ApiError(404, "Specialist not found.");
  }

  const [slots, reviews, saved] = await Promise.all([
    doctor.status === "approved" ? getAvailableSlotsForDoctor(id) : Promise.resolve([]),
    Review.find({ doctor: id }).sort({ createdAt: -1 }).limit(8).lean<any[]>(),
    session?.role === "patient" ? Wishlist.exists({ patient: session.id, doctor: id }) : Promise.resolve(null),
  ]);

  const ratingAgg = await Review.aggregate([
    { $match: { doctor: new mongoose.Types.ObjectId(id) } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);

  return ok({
    doctor,
    slots,
    reviews,
    saved: Boolean(saved),
    ratingSummary: {
      average: ratingAgg[0]?.avg ? Math.round(ratingAgg[0].avg * 10) / 10 : doctor.rating,
      count: ratingAgg[0]?.count ?? 0,
    },
  });
});
