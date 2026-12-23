import { z } from "zod";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { buildSession, setSessionCookie } from "@/lib/auth";
import { ApiError, ok, readJson, route } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { User } from "@/models/User";

const schema = z.object({
  email: z.string().trim().min(1, "Email is required."),
  password: z.string().min(1, "Password is required."),
});

export const POST = route(async (req) => {
  enforceRateLimit(req, {
    name: "auth-login",
    limit: 10,
    windowMs: 60_000,
    message: "Too many sign-in attempts. Please wait a minute and try again.",
  });
  const data = schema.parse(await readJson(req));
  const email = data.email.toLowerCase();

  await connectDB();

  const user = await User.findOne({ email }).select("+passwordHash").lean<any>();
  if (!user || !user.passwordHash) {
    throw new ApiError(401, "Incorrect email or password. Please try again.");
  }

  const valid = await bcrypt.compare(data.password, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, "Incorrect email or password. Please try again.");
  }

  if (user.isActive === false) {
    throw new ApiError(403, "Your account has been suspended. Please contact support@caresync.health.");
  }

  const session = await buildSession(user._id.toString());
  if (!session) throw new ApiError(401, "Could not start your session. Please try again.");
  await setSessionCookie(session);

  return ok({ user: session, message: `Welcome back, ${user.name.split(" ")[0]}!` });
});
