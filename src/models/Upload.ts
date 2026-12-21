import { Schema, model, models } from "mongoose";

/**
 * Small binary store for uploaded images (avatars, licences, attachments).
 * Used as a self-contained fallback when ImgBB is not configured or rejects an upload,
 * so image features keep working without any external hosting account.
 */
const UploadSchema = new Schema(
  {
    filename: { type: String, default: "image" },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true }
);

export const Upload = models.Upload ?? model("Upload", UploadSchema);
