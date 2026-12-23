import { connectDB } from "@/lib/db";
import { requireSession, ok, route, ApiError } from "@/lib/api";
import { storeUploadedImage } from "@/lib/upload-image";

export const dynamic = "force-dynamic";

/**
 * POST /api/upload — image upload for avatars, licences and attachments.
 * Uses ImgBB when IMGBB_API_KEY is configured; otherwise (or on ImgBB failure)
 * the image is stored in MongoDB and served from /api/uploads/[id].
 */
export const POST = route(async (req) => {
  await requireSession();
  await connectDB();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "Upload a multipart form with an 'image' field.");
  }

  const file = form.get("image");
  if (!(file instanceof File)) throw new ApiError(400, "Attach an image file to upload.");

  const stored = await storeUploadedImage(file);
  return ok(stored);
});
