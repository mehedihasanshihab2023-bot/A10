import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { connectDB } from "@/lib/db";
import { buildSession, setSessionCookie } from "@/lib/auth";
import { isRemoteMode, remoteBaseUrl } from "@/lib/remote-mode";
import { applyRemoteSession } from "@/lib/remote-session";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

function decodeJwtPayload(token: string): any {
  try {
    const part = token.split(".")[1];
    return JSON.parse(Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  const fail = (reason: string) => NextResponse.redirect(`${appUrl}/login?oauth=${reason}`);

  if (!clientId || !clientSecret) return fail("unavailable");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = req.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("caresync_oauth_state="))
    ?.split("=")[1];

  if (!code || !state || !cookieState || state !== cookieState) return fail("state_mismatch");

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokenData: any = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.id_token) return fail("token_failed");

    const payload = decodeJwtPayload(tokenData.id_token);
    if (!payload?.email || payload.email_verified === false) return fail("email_unverified");

    if (isRemoteMode()) {
      // In remote-backend mode, verify the Google account with the Express API and
      // store its bearer token next to the local session cookie.
      if (!tokenData.access_token) return fail("token_failed");
      const remoteRes = await fetch(`${remoteBaseUrl()}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: tokenData.access_token }),
        signal: AbortSignal.timeout(25000),
      });
      const remoteData: any = await remoteRes.json().catch(() => null);
      if (!remoteRes.ok || !remoteData?.user) {
        const message = String(remoteData?.error || remoteData?.message || "");
        if (/suspend/i.test(message)) return fail("suspended");
        return fail("failed");
      }
      const role = remoteData.user.role;
      const target =
        role === "admin"
          ? "/dashboard/admin"
          : role === "operator"
            ? "/dashboard/operator"
            : "/dashboard/patient";
      const response = NextResponse.redirect(`${appUrl}${target}`);
      const session = await applyRemoteSession(response, remoteData);
      if (!session) return fail("session_failed");
      response.cookies.set("caresync_oauth_state", "", { path: "/", maxAge: 0 });
      return response;
    }

    await connectDB();
    const email = String(payload.email).toLowerCase();
    let user = await User.findOne({ email });

    if (!user) {
      const randomPassword = crypto.randomBytes(24).toString("hex");
      user = await User.create({
        name: payload.name || email.split("@")[0],
        email,
        passwordHash: await bcrypt.hash(randomPassword, 10),
        role: "patient",
        image: payload.picture || "",
        googleId: payload.sub || "",
      });
    } else if (!user.isActive) {
      return fail("suspended");
    } else if (!user.googleId && payload.sub) {
      user.googleId = payload.sub;
      await user.save();
    }

    const session = await buildSession(user._id.toString());
    if (!session) return fail("session_failed");
    await setSessionCookie(session);

    const target =
      session.role === "admin"
        ? "/dashboard/admin"
        : session.role === "operator"
          ? "/dashboard/operator"
          : "/dashboard/patient";
    const response = NextResponse.redirect(`${appUrl}${target}`);
    response.cookies.set("caresync_oauth_state", "", { path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    console.error("[caresync:google-oauth]", error);
    return fail("failed");
  }
}
