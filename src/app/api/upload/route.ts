import { requireSession, ok, route, ApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const INLINE_LIMIT = 1_400_000; // keep inline data URLs comfortably small for MongoDB documents

/**
 * POST /api/upload — image upload for avatars and licence documents.
 * Uses ImgBB when IMGBB_API_KEY is configured; otherwise falls back to an inline
 * data URL so local development works without external accounts.
 */
export const POST = route(async (req) => {
  await requireSession();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "Upload a multipart form with an 'image' field.");
  }

  const file = form.get("image");
  if (!(file instanceof File)) throw new ApiError(400, "Attach an image file to upload.");
  if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
    throw new ApiError(400, "Only PNG, JPG, WebP or GIF images can be uploaded.");
  }
  if (file.size === 0) throw new ApiError(400, "The selected file is empty.");
  if (file.size > MAX_BYTES) throw new ApiError(400, "Image must be 5 MB or smaller.");

  const buffer = Buffer.from(await file.arrayBuffer());
  const base64 = buffer.toString("base64");
  const apiKey = process.env.IMGBB_API_KEY?.trim();

  if (apiKey) {
    try {
      const body = new FormData();
      body.append("image", base64);
      body.append("name", `caresync-${Date.now()}`);
      const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        body,
        signal: AbortSignal.timeout(25000),
      });
      const json: any = await res.json();
      if (res.ok && json?.success && json?.data?.url) {
        return ok({ url: json.data.url, provider: "imgbb", message: "Image uploaded to ImgBB." });
      }
      console.error("[caresync:imgbb]", json?.error?.message || res.status);
    } catch (error: any) {
      console.error("[caresync:imgbb]", error?.message || error);
    }
  }

  if (buffer.length > INLINE_LIMIT) {
    throw new ApiError(
      503,
      "Image hosting (ImgBB) is not configured, and the image is too large to store inline. Add IMGBB_API_KEY or upload a smaller image."
    );
  }

  return ok({
    url: `data:${file.type};base64,${base64}`,
    provider: "inline",
    message: apiKey
      ? "ImgBB was unavailable, so the image was stored inline."
      : "Image stored inline. Add IMGBB_API_KEY to host images on ImgBB.",
  });
});
