import { NextResponse, type NextRequest } from "next/server";
import { REMOTE_TOKEN_COOKIE, isRemoteMode, remoteBaseUrl } from "@/lib/remote-mode";
import {
  applyRemoteSession,
  clearRemoteSession,
  normalizeRemotePayload,
  stripRemoteToken,
} from "@/lib/remote-session";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 10 * 1024 * 1024;
const SAFE_SEGMENT = /^[A-Za-z0-9._~-]+$/;
const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const AUTH_WRITE_PATHS = new Set(["auth/login", "auth/register", "auth/google"]);

/**
 * Optional remote-backend bridge (enabled only when NEXT_PUBLIC_API_BASE_URL is set).
 *
 * The browser calls local `/api/remote/<path>` routes. This handler forwards them to
 * the configured CareSync Express API, translating auth/profile fields and keeping
 * both the remote bearer token and the local route-protection session in httpOnly
 * cookies. Uploads remain local (`/api/upload` and `/api/uploads/[id]`) so they keep
 * working with the app's own ImgBB/MongoDB storage.
 */
function upstreamApiBase(): string {
  const base = remoteBaseUrl();
  return base.endsWith("/api") ? base : `${base}/api`;
}

function fail(status: number, message: string): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function parseJson(text: string): any | null {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function mapPath(path: string[]): { joined: string; upstreamPath: string } | null {
  if (!path.length) return null;
  for (const segment of path) {
    if (!segment || segment === "." || segment === ".." || !SAFE_SEGMENT.test(segment)) return null;
  }
  const joined = path.join("/");
  const upstreamPath = joined === "auth/profile" ? "users/me" : joined;
  return { joined, upstreamPath };
}

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  if (!isRemoteMode()) {
    return fail(503, "Remote API mode is not enabled. Leave NEXT_PUBLIC_API_BASE_URL empty to use this app's built-in API.");
  }

  const method = req.method.toUpperCase();
  if (!ALLOWED_METHODS.has(method)) return fail(405, "Method not allowed.");

  const { path } = await ctx.params;
  const mapped = mapPath(path || []);
  if (!mapped) return fail(400, "Invalid remote API path.");

  const { joined, upstreamPath } = mapped;
  const isProfile = joined === "auth/profile";
  const isLogout = joined === "auth/logout";
  const isAuthRead = joined === "auth/me" || isProfile;
  const isAuthWrite = AUTH_WRITE_PATHS.has(joined);

  const headers: Record<string, string> = { Accept: "application/json" };
  const remoteToken = req.cookies.get(REMOTE_TOKEN_COOKIE)?.value;
  if (remoteToken) headers.Authorization = `Bearer ${remoteToken}`;

  const contentType = req.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;

  let body: BodyInit | undefined;
  if (method !== "GET" && method !== "HEAD") {
    const declaredLength = Number(req.headers.get("content-length") || 0);
    if (declaredLength > MAX_BODY_BYTES) return fail(413, "Request body is too large.");

    const buffer = await req.arrayBuffer();
    if (buffer.byteLength > MAX_BODY_BYTES) return fail(413, "Request body is too large.");

    if (buffer.byteLength > 0) {
      const shouldMapImage =
        (!contentType || contentType.includes("application/json")) &&
        ((isProfile && (method === "PATCH" || method === "PUT")) || (joined === "auth/register" && method === "POST"));
      if (shouldMapImage) {
        // The Next.js client uses `image`, while the Express API stores `photoURL`
        // and requires an absolute http(s) URL. Relative local upload paths are
        // resolved against this app's public origin so remote avatars stay valid.
        const parsed = parseJson(Buffer.from(buffer).toString("utf8"));
        if (parsed && typeof parsed === "object" && parsed.image !== undefined && parsed.photoURL === undefined) {
          let value = parsed.image;
          if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) {
            const appOrigin = (process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin).replace(/\/+$/, "");
            value = `${appOrigin}${value}`;
          }
          parsed.photoURL = value;
          delete parsed.image;
        }
        body = JSON.stringify(parsed ?? {});
      } else {
        body = new Uint8Array(buffer);
      }
    }
  }

  const search = new URL(req.url).search;
  const target = `${upstreamApiBase()}/${upstreamPath}${search}`;

  try {
    const upstream = await fetch(target, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });

    const text = await upstream.text();
    const data = parseJson(text);

    // Auth bootstrap endpoints: store remote + local sessions and strip the raw token.
    if (isAuthWrite && upstream.ok && data) {
      const response = NextResponse.json(stripRemoteToken(normalizeRemotePayload(data)), {
        status: upstream.status,
        headers: { "Cache-Control": "no-store" },
      });
      const user = await applyRemoteSession(response, data);
      if (!user) return fail(502, "The remote API returned an invalid session.");
      return response;
    }

    if (isLogout) {
      const response = NextResponse.json(
        { success: true, message: data?.message || "Signed out successfully." },
        { status: upstream.ok ? 200 : upstream.status, headers: { "Cache-Control": "no-store" } }
      );
      clearRemoteSession(response);
      return response;
    }

    if ((isAuthRead || isAuthWrite) && data && typeof data === "object") {
      const payload = stripRemoteToken(normalizeRemotePayload(data));
      const response = NextResponse.json(payload, {
        status: upstream.status,
        headers: { "Cache-Control": "no-store" },
      });
      if (upstream.status === 401 || upstream.status === 403) clearRemoteSession(response);
      return response;
    }

    if (data !== null && typeof data === "object") {
      const response = NextResponse.json(data, {
        status: upstream.status,
        headers: { "Cache-Control": "no-store" },
      });
      if (upstream.status === 401) clearRemoteSession(response);
      return response;
    }

    const response = new NextResponse(text || null, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
    if (upstream.status === 401) clearRemoteSession(response);
    return response;
  } catch (error: any) {
    console.error("[caresync:remote-api]", error?.message || error);
    return fail(502, "The remote CareSync API is unavailable right now. Please try again in a moment.");
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
