import { cookies } from "next/headers";
import { connectDB } from "./db";
import { COOKIE_NAME, SESSION_DAYS, signSessionToken, verifySessionToken } from "./session-edge";
import { isRemoteMode } from "./remote-mode";
import type { SessionUser } from "@/types";
import { User } from "@/models/User";
import { DoctorProfile } from "@/models/DoctorProfile";

export { COOKIE_NAME };

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const session = await verifySessionToken(store.get(COOKIE_NAME)?.value);
  if (!session) return null;
  // In remote-backend mode the local session JWT mirrors the remote account; the
  // user record lives in the remote API's database, so skip the local DB lookup.
  if (isRemoteMode()) {
    return {
      id: session.id,
      name: session.name,
      email: session.email,
      role: session.role,
      image: session.image || "",
      doctorId: session.doctorId ?? null,
      doctorStatus: (session.doctorStatus as SessionUser["doctorStatus"]) ?? null,
    };
  }
  // Re-validate against the database on every request so suspensions, deletions and
  // role / clinic-status changes take effect immediately instead of at token expiry.
  return buildSession(session.id);
}

export async function setSessionCookie(session: SessionUser): Promise<void> {
  const token = await signSessionToken(session);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
}

/** Build a fresh session object from the database so role/profile changes propagate immediately. */
export async function buildSession(userId: string): Promise<SessionUser | null> {
  await connectDB();
  const user = await User.findById(userId).lean<any>();
  if (!user || user.isActive === false) return null;

  let doctorId: string | null = null;
  let doctorStatus: SessionUser["doctorStatus"] = null;
  if (user.role === "operator") {
    const profile = await DoctorProfile.findOne({ user: user._id }).select("_id status").lean<any>();
    doctorId = profile?._id?.toString() ?? null;
    doctorStatus = (profile?.status as SessionUser["doctorStatus"]) ?? null;
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    image: user.image || "",
    doctorId,
    doctorStatus,
  };
}
