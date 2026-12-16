import { connectDB } from "@/lib/db";
import { buildSession, getSession } from "@/lib/auth";
import { ok, route } from "@/lib/api";
import { DoctorProfile } from "@/models/DoctorProfile";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const session = await getSession();
  if (!session) return ok({ user: null });

  await connectDB();
  // Re-read from the database so role changes / suspensions apply immediately.
  const fresh = await buildSession(session.id);
  if (!fresh) return ok({ user: null });

  let doctor = null;
  if (fresh.role === "operator" && fresh.doctorId) {
    doctor = await DoctorProfile.findById(fresh.doctorId).lean();
  }

  return ok({ user: fresh, doctor });
});
