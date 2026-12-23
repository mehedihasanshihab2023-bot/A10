/**
 * Remote backend configuration helpers.
 *
 * CareSync normally runs as a single full-stack Next.js app. When
 * NEXT_PUBLIC_API_BASE_URL points at an external CareSync Express backend
 * (for example https://assinment10-server.vercel.app), the client routes its
 * app API calls through the local /api/remote adapter which bridges them to
 * that backend while keeping uploads and auth cookies on this app.
 *
 * This module is intentionally dependency-free so it can be imported from
 * client components, middleware-compatible server code and auth helpers
 * without creating circular imports.
 */

export const REMOTE_TOKEN_COOKIE = "caresync_remote_token";

/** Base URL of the external CareSync API (no trailing slash). Empty = local standalone mode. */
export function remoteBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "").trim().replace(/\/+$/, "");
}

/** True when the app should use the external backend adapter instead of local API routes. */
export function isRemoteMode(): boolean {
  return Boolean(remoteBaseUrl());
}

/**
 * Resolve an app API URL for the browser. In remote mode every app endpoint
 * (except the /api/remote adapter itself and uploads, which are served by this
 * Next.js app) is routed to /api/remote/<path>.
 */
export function resolveClientApiUrl(url: string): string {
  if (!isRemoteMode()) return url;
  if (!url.startsWith("/api/")) return url;
  if (url.startsWith("/api/remote/") || url === "/api/remote") return url;

  const rest = url.slice("/api/".length);
  const path = rest.split("?")[0];

  // Uploads stay local: they are stored via ImgBB or this app's MongoDB
  // fallback and served from /api/uploads/[id].
  if (path === "upload" || path.startsWith("uploads/")) return url;

  return `/api/remote/${rest}`;
}
