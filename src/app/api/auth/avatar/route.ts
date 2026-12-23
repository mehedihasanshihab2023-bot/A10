import { ApiError, ok, route } from "@/lib/api";
import { storeUploadedImage } from "@/lib/upload-image";

export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_UPLOADS = 12;
const hits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request) {
  const forwarded = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const key = forwarded || req.headers.get("x-real-ip") || "local";
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_UPLOADS) {
    throw new ApiError(429, "Too many photo uploads. Please wait a few minutes and try again.");
  }
}

/**
 * POST /api/auth/avatar — public image upload used on the registration page
 * before a session exists. Signed-in users upload through POST /api/upload.
 */
export const POST = route(async (req) => {
  checkRateLimit(req);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "Upload a multipart form with an 'image' field.");
  }

  const file = form.get("image");
  if (!(file instanceof File)) throw new ApiError(400, "Attach an image file to upload.");

  const stored = await storeUploadedImage(file);
  return ok(stored, 201);
});
