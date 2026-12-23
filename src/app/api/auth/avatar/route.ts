import { ApiError, ok, route } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { storeUploadedImage } from "@/lib/upload-image";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/avatar — public image upload used on the registration page
 * before a session exists. Signed-in users upload through POST /api/upload.
 */
export const POST = route(async (req) => {
  enforceRateLimit(req, {
    name: "avatar-upload",
    limit: 12,
    windowMs: 10 * 60_000,
    message: "Too many photo uploads. Please wait a few minutes and try again.",
  });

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
