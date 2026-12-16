import { SignJWT, jwtVerify } from "jose";

export const COOKIE_NAME = "caresync_session";
export const SESSION_DAYS = 7;

export type EdgeSession = {
  id: string;
  name: string;
  email: string;
  role: "patient" | "operator" | "admin";
  image?: string;
  doctorId?: string | null;
  doctorStatus?: string | null;
};

function secretKey(): Uint8Array {
  return new TextEncoder().encode(
    process.env.JWT_SECRET || "caresync-development-secret-change-me-please-32chars"
  );
}

export async function verifySessionToken(token?: string | null): Promise<EdgeSession | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload?.id || !payload?.role) return null;
    return {
      id: String(payload.id),
      name: String(payload.name ?? ""),
      email: String(payload.email ?? ""),
      role: payload.role as EdgeSession["role"],
      image: payload.image ? String(payload.image) : "",
      doctorId: payload.doctorId ? String(payload.doctorId) : null,
      doctorStatus: payload.doctorStatus ? String(payload.doctorStatus) : null,
    };
  } catch {
    return null;
  }
}

export async function signSessionToken(session: EdgeSession): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}
