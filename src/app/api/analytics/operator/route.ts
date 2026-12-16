import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { requireSession, ok, route } from "@/lib/api";
import { mergeMonthly } from "@/lib/analytics";
import { Appointment } from "@/models/Appointment";
import { Review } from "@/models/Review";
import type { OperatorAnalytics } from "@/types";

export const dynamic = "force-dynamic";

const EMPTY: OperatorAnalytics = {
  totalAppointments: 0,
  totalRevenue: 0,
  completedAppointments: 0,
  upcomingAppointments: 0,
  uniquePatients: 0,
  avgRating: 0,
  reviewCount: 0,
  monthly: mergeMonthly([]),
  statusBreakdown: [],
};

/**
 * GET /api/analytics/operator
 * Challenge 1 — MongoDB aggregation pipeline using $match, $group and $project to
 * calculate total revenue, monthly appointment volume and average patient ratings
 * for the signed-in specialist.
 */
export const GET = route(async () => {
  const session = await requireSession(["operator"]);
  if (!session.doctorId) return ok(EMPTY);

  await connectDB();
  const doctorId = new mongoose.Types.ObjectId(session.doctorId);

  const [summaryRows, monthlyRows, ratingRows, statusRows] = await Promise.all([
    // 1) Totals: revenue, appointments, unique patients
    Appointment.aggregate([
      { $match: { doctor: doctorId } },
      {
        $addFields: {
          earned: {
            $cond: [
              { $and: [{ $eq: ["$paymentStatus", "Paid"] }, { $ne: ["$status", "Cancelled"] }] },
              "$fee",
              0,
            ],
          },
        },
      },
      {
        $group: {
          _id: "$doctor",
          totalAppointments: { $sum: 1 },
          totalRevenue: { $sum: "$earned" },
          completedAppointments: { $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] } },
          upcomingAppointments: {
            $sum: { $cond: [{ $in: ["$status", ["Pending", "Confirmed", "In-Progress"]] }, 1, 0] },
          },
          patients: { $addToSet: "$patient" },
        },
      },
      {
        $project: {
          _id: 0,
          totalAppointments: 1,
          totalRevenue: 1,
          completedAppointments: 1,
          upcomingAppointments: 1,
          uniquePatients: { $size: "$patients" },
        },
      },
    ]),

    // 2) Monthly appointment volume & revenue (grouped on the consultation month)
    Appointment.aggregate([
      { $match: { doctor: doctorId, paymentStatus: "Paid", status: { $ne: "Cancelled" } } },
      {
        $group: {
          _id: { $substrCP: ["$date", 0, 7] },
          appointments: { $sum: 1 },
          revenue: { $sum: "$fee" },
        },
      },
      { $project: { _id: 0, month: "$_id", appointments: 1, revenue: 1 } },
      { $sort: { month: -1 } },
      { $limit: 6 },
      { $sort: { month: 1 } },
    ]),

    // 3) Average patient rating
    Review.aggregate([
      { $match: { doctor: doctorId } },
      {
        $group: {
          _id: "$doctor",
          avgRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 },
        },
      },
      { $project: { _id: 0, avgRating: { $round: ["$avgRating", 1] }, reviewCount: 1 } },
    ]),

    // 4) Status breakdown
    Appointment.aggregate([
      { $match: { doctor: doctorId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $project: { _id: 0, status: "$_id", count: 1 } },
    ]),
  ]);

  const summary = summaryRows[0] ?? {};
  const rating = ratingRows[0] ?? {};

  const result: OperatorAnalytics = {
    totalAppointments: summary.totalAppointments ?? 0,
    totalRevenue: summary.totalRevenue ?? 0,
    completedAppointments: summary.completedAppointments ?? 0,
    upcomingAppointments: summary.upcomingAppointments ?? 0,
    uniquePatients: summary.uniquePatients ?? 0,
    avgRating: rating.avgRating ?? 0,
    reviewCount: rating.reviewCount ?? 0,
    monthly: mergeMonthly(monthlyRows, 6),
    statusBreakdown: statusRows,
  };

  return ok(result);
});
