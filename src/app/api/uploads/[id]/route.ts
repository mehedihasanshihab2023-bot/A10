import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { ApiError, route } from "@/lib/api";
import { Upload } from "@/models/Upload";

export const dynamic = "force-dynamic";

/** GET /api/uploads/[id] — serves a stored image (public, immutable cache). */
export const GET = route(async (_req, ctx) => {
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Image not found.");

  await connectDB();
  const file = await Upload.findById(id).select("+data filename mimeType size").lean<any>();
  if (!file?.data) throw new ApiError(404, "Image not found.");

  const raw = file.data;
  const body: Buffer = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer ?? raw);

  return new Response(new Uint8Array(body), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType || "application/octet-stream",
      "Content-Length": String(body.length),
      "Content-Disposition": `inline; filename="${String(file.filename || "image").replace(/["\r\n]/g, "")}"`,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
