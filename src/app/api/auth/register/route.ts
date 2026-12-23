import { z } from "zod";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { buildSession, setSessionCookie } from "@/lib/auth";
import { ApiError, ok, readJson, route } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { User } from "@/models/User";
import { DoctorProfile } from "@/models/DoctorProfile";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(80, "Name is too long."),
  email: z
    .string()
    .trim()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address.")
    .max(120),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters long.")
    .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
    .regex(/[a-z]/, "Password must include at least one lowercase letter."),
  role: z.enum(["patient", "operator"], { message: "Please choose an account type." }),
  image: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .default("")
    .refine(
      (v) =>
        v === "" ||
        /^https?:\/\//i.test(v) ||
        /^\/(?!\/)[A-Za-z0-9._~\-\/%]+$/.test(v),
      "Profile image must be an http(s) URL, an uploaded image path, or a path inside /public (e.g. /profiles/photo.webp)."
    ),
  // Specialist onboarding details (only used when role = operator)
  department: z.string().trim().max(80).optional(),
  specialty: z.string().trim().max(120).optional(),
  clinicName: z.string().trim().max(120).optional(),
  location: z.string().trim().max(80).optional(),
  licenseNumber: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(2000).optional(),
  fee: z.union([z.number(), z.string()]).optional(),
});

export const POST = route(async (req) => {
  enforceRateLimit(req, {
    name: "auth-register",
    limit: 8,
    windowMs: 10 * 60_000,
    message: "Too many registration attempts. Please wait a few minutes and try again.",
  });
  const body = await readJson(req);
  const data = schema.parse(body);
  const email = data.email.toLowerCase();

  await connectDB();

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new ApiError(409, "An account with this email already exists. Try signing in instead.");
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  const user = await User.create({
    name: data.name,
    email,
    passwordHash,
    role: data.role,
    image: data.image || "",
  });

  if (data.role === "operator") {
    const feeNumber = Number(data.fee);
    const fee = Number.isFinite(feeNumber) && feeNumber > 0 ? feeNumber : 600;
    await DoctorProfile.create({
      user: user._id,
      name: data.name,
      email,
      image: data.image || "",
      department: data.department || "General Medicine",
      specialty: data.specialty || "",
      clinicName: data.clinicName || "",
      location: data.location || "",
      fee,
      licenseNumber: data.licenseNumber || "",
      bio: data.bio || "",
      status: "pending",
      verified: false,
    });
  }

  const session = await buildSession(user._id.toString());
  if (!session) throw new ApiError(500, "Could not create your session. Please sign in.");
  await setSessionCookie(session);

  return ok({ user: session, message: "Account created successfully." }, 201);
});
