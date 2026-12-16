import { Schema, model, models } from "mongoose";

const WishlistSchema = new Schema(
  {
    patient: { type: Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: Schema.Types.ObjectId, ref: "DoctorProfile", required: true },
  },
  { timestamps: true }
);

WishlistSchema.index({ patient: 1, doctor: 1 }, { unique: true });

export const Wishlist = models.Wishlist ?? model("Wishlist", WishlistSchema);
