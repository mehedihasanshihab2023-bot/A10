import { connectDB } from "@/lib/db";
import { requireSession, ok, route } from "@/lib/api";
import { attachAppointmentInfo, mergeMonthly } from "@/lib/analytics";
import { Appointment } from "@/models/Appointment";
import { DoctorProfile } from "@/models/DoctorProfile";
import { Payment } from "@/models/Payment";
import { Review } from "@/models/Review";
import { User } from "@/models/User";
import type { AdminAnalytics } from "@/types";

export const dynamic = "force-dynamic";

/** GET /api/analytics/admin — platform-wide aggregation overview for administrators. */
export const GET = route(async () => {
  await requireSession(["admin"]);
  await connectDB();

  const [
    revenueRows,
    monthlyRows,
    userRows,
    appointmentRows,
    pendingVerifications,
    ratingRows,
    topSpecialties,
    recentPaymentsRaw,
  ] = await Promise.all([
    Payment.aggregate([
      { $match: { status: "Paid" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
      { $project: { _id: 0, total: 1, count: 1 } },
    ]),
    Payment.aggregate([
      { $match: { status: "Paid", paidAt: { $ne: null } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$paidAt" } },
          revenue: { $sum: "$amount" },
          appointments: { $sum: 1 },
        },
      },
      { $project: { _id: 0, month: "$_id", revenue: 1, appointments: 1 } },
    ]),
    User.aggregate([
      { $group: { _id: "$role", count: { $sum: 1 } } },
      { $project: { _id: 0, role: "$_id", count: 1 } },
    ]),
    Appointment.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $in: ["$status", ["Pending", "Confirmed", "In-Progress"]] }, 1, 0] },
          },
          completed: { $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] } },
        },
      },
      { $project: { _id: 0, total: 1, active: 1, completed: 1 } },
    ]),
    DoctorProfile.countDocuments({ status: "pending" }),
    Review.aggregate([
      { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
      { $project: { _id: 0, avg: { $round: ["$avg", 1] }, count: 1 } },
    ]),
    Appointment.aggregate([
      { $match: { paymentStatus: "Paid", status: { $ne: "Cancelled" } } },
      {
        $group: {
          _id: "$department",
          appointments: { $sum: 1 },
          revenue: { $sum: "$fee" },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 6 },
      { $project: { _id: 0, department: "$_id", appointments: 1, revenue: 1 } },
    ]),
    Payment.find().sort({ createdAt: -1 }).limit(6).lean<any[]>(),
  ]);

  const usersByRole: Record<string, number> = {};
  for (const row of userRows) usersByRole[row.role] = row.count;

  const recentPayments = await attachAppointmentInfo(recentPaymentsRaw);
  const appt = appointmentRows[0] ?? {};

  const result: AdminAnalytics = {
    totalRevenue: revenueRows[0]?.total ?? 0,
    totalUsers: Object.values(usersByRole).reduce((a, b) => a + b, 0),
    totalPatients: usersByRole.patient ?? 0,
    totalDoctors: usersByRole.operator ?? 0,
    activeAppointments: appt.active ?? 0,
    completedAppointments: appt.completed ?? 0,
    pendingVerifications,
    avgRating: ratingRows[0]?.avg ?? 0,
    monthly: mergeMonthly(monthlyRows, 6),
    topSpecialties,
    recentPayments,
  };

  return ok(result);
});
