import type { NextResponse } from "next/server";
import { REMOTE_TOKEN_COOKIE } from "./remote-mode";
import { COOKIE_NAME, SESSION_DAYS, signSessionToken } from "./session-edge";
import type { Role, SessionUser } from "@/types";

type AnyRecord = Record<string, any>;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

/** Maps a user document returned by the remote CareSync API onto this app's SessionUser shape. */
export function normalizeRemoteUser(user: AnyRecord, doctor?: AnyRecord | null): SessionUser | null {
  if (!user || typeof user !== "object") return null;
  const id = String(user.id ?? user._id ?? "").trim();
  const role = user.role;
  if (!id || (role !== "patient" && role !== "operator" && role !== "admin")) return null;

  return {
    ...user,
    _id: String(user._id ?? id),
    id,
    name: String(user.name ?? ""),
    email: String(user.email ?? ""),
    role: role as Role,
    image: String(user.image ?? user.photoURL ?? ""),
    doctorId: user.doctorId ?? (doctor?._id ? String(doctor._id) : null),
    doctorStatus: user.doctorStatus ?? doctor?.status ?? null,
  } as SessionUser;
}

/** Normalizes a remote `{ user, doctor }` payload (login, register, me, profile). */
export function normalizeRemotePayload(payload: AnyRecord | null): AnyRecord | null {
  if (!payload || typeof payload !== "object" || !payload.user) return payload;
  const user = normalizeRemoteUser(payload.user, payload.doctor);
  if (!user) return payload;
  const { photoURL: _drop, ...rest } = payload.user;
  return { ...payload, user: { ...rest, ...user } };
}

/** Removes raw bearer tokens from a payload sent back to the browser; the token stays in an httpOnly cookie. */
export function stripRemoteToken(payload: AnyRecord | null): AnyRecord | null {
  if (!payload || typeof payload !== "object") return payload;
  const { token: _token, ...rest } = payload;
  return rest;
}

/**
 * Establishes both sessions after a successful remote login/register/OAuth:
 * - `caresync_remote_token` (httpOnly) is sent as `Authorization: Bearer` to the remote API.
 * - `caresync_session` (httpOnly) is the local JWT used by middleware, auth helpers and uploads.
 */
export async function applyRemoteSession(response: NextResponse, payload: AnyRecord | null): Promise<SessionUser | null> {
  if (!payload) return null;
  const rawToken = typeof payload.token === "string" ? payload.token : "";
  const user = normalizeRemoteUser(payload.user ?? payload, payload.doctor);
  if (!user) return null;

  if (rawToken) response.cookies.set(REMOTE_TOKEN_COOKIE, rawToken, cookieOptions());

  const sessionToken = await signSessionToken({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    image: user.image || "",
    doctorId: user.doctorId ?? null,
    doctorStatus: user.doctorStatus ?? null,
  });
  response.cookies.set(COOKIE_NAME, sessionToken, cookieOptions());
  return user;
}

export function clearRemoteSession(response: NextResponse): void {
  const root = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 };
  response.cookies.set(COOKIE_NAME, "", root);
  response.cookies.set(REMOTE_TOKEN_COOKIE, "", root);
}
