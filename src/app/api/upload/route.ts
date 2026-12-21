import { connectDB } from "@/lib/db";
import { requireSession, ok, route, ApiError } from "@/lib/api";
import { Upload } from "@/models/Upload";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = /^image\/(png|jpe?g|webp|gif)$/i;

/**
 * POST /api/upload — image upload for avatars, licences and attachments.
 * Uses ImgBB when IMGBB_API_KEY is configured; if it is missing or rejects the
 * upload, the image is stored in MongoDB and served from /api/uploads/[id] so
 * the feature keeps working without any external hosting account.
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
  if (!ALLOWED.test(file.type)) {
    throw new ApiError(400, "Only PNG, JPG, WebP or GIF images can be uploaded.");
  }
  if (file.size === 0) throw new ApiError(400, "The selected file is empty.");
  if (file.size > MAX_BYTES) throw new ApiError(400, "Image must be 5 MB or smaller.");

  const buffer = Buffer.from(await file.arrayBuffer());
  const filename = (file.name || "image").slice(0, 120);
  const apiKey = process.env.IMGBB_API_KEY?.trim();
  let imgbbError = "";

  if (apiKey) {
    try {
      const body = new FormData();
      body.append("image", buffer.toString("base64"));
      body.append("name", `caresync-${Date.now()}`);
      const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        body,
        signal: AbortSignal.timeout(25000),
      });
      const json: any = await res.json().catch(() => null);
      if (res.ok && json?.success && json?.data?.url) {
        return ok({
          url: json.data.url,
          deleteUrl: json.data.delete_url || "",
          provider: "imgbb",
          message: "Image uploaded to ImgBB.",
        });
      }
      imgbbError = json?.error?.message || `HTTP ${res.status}`;
      console.error("[caresync:imgbb]", imgbbError);
    } catch (error: any) {
      imgbbError = error?.message || "network error";
      console.error("[caresync:imgbb]", imgbbError);
    }
  }

  await connectDB();
  const upload = await Upload.create({
    filename,
    mimeType: file.type.toLowerCase(),
    size: buffer.length,
    data: buffer,
  });

  return ok({
    url: `/api/uploads/${upload._id}`,
    provider: "database",
    message: imgbbError
      ? "ImgBB is unavailable right now, so the image was saved to CareSync storage."
      : "Image saved to CareSync storage. Add IMGBB_API_KEY to host images on ImgBB.",
  });
});
