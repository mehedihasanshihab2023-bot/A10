import { z } from "zod";
import { connectDB } from "@/lib/db";
import { ok, readJson, route, ApiError } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { askAI, buildLocalReply, buildSystemPrompt, triage } from "@/lib/ai";
import { attachNextAvailable } from "@/lib/doctors";
import { DoctorProfile } from "@/models/DoctorProfile";

export const dynamic = "force-dynamic";

const schema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1, "Message cannot be empty.").max(4000, "Message is too long."),
      })
    )
    .min(1, "Send a message to get started.")
    .max(24, "This conversation is getting long. Please start a new chat."),
});

/** POST /api/ai/chat — CareSync AI Health Assistant (Gemini / OpenAI-compatible when configured, local triage otherwise). */
export const POST = route(async (req) => {
  enforceRateLimit(req, {
    name: "ai-chat",
    limit: 30,
    windowMs: 60_000,
    message: "You are sending messages very quickly. Please wait a moment and try again.",
  });
  const { messages } = schema.parse(await readJson(req));

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser) throw new ApiError(400, "Please describe your symptoms or question.");

  await connectDB();

  const result = triage(lastUser.content);
  const hasKeywords = Object.keys(result.matched).length > 0;
  const department = result.department;

  // Suggested specialists: the triaged department first, then top-rated doctors if it is empty.
  let rows = await DoctorProfile.find({ status: "approved", department })
    .sort({ rating: -1, reviewCount: -1 })
    .limit(3)
    .lean<any[]>();
  if (!rows.length) {
    rows = await DoctorProfile.find({ status: "approved" })
      .sort({ rating: -1, reviewCount: -1 })
      .limit(3)
      .lean<any[]>();
  }
  const withSlots = await attachNextAvailable(rows);

  const doctors = withSlots.map((d: any) => ({
    _id: String(d._id),
    name: d.name,
    image: d.image || "",
    specialty: d.specialty || d.department,
    department: d.department,
    clinicName: d.clinicName || "CareSync",
    location: d.location || "Online",
    fee: d.fee,
    rating: d.rating,
    reviewCount: d.reviewCount,
    verified: d.verified,
    nextAvailable: d.nextAvailable
      ? { date: d.nextAvailable.date, startTime: d.nextAvailable.startTime, mode: d.nextAvailable.mode }
      : null,
  }));

  const matched = result.matched[department] ?? [];
  const guideInput = {
    text: lastUser.content,
    department,
    matched,
    doctors: doctors.map((d) => ({
      name: d.name,
      specialty: d.specialty,
      clinicName: d.clinicName,
      location: d.location,
      fee: d.fee,
    })),
    emergency: result.emergency,
  };

  let reply: string | null = null;
  let source: "gemini" | "openai" | "caresync-triage" = "caresync-triage";

  const ai = await askAI(buildSystemPrompt(guideInput), messages);
  if (ai) {
    reply = ai.text;
    source = ai.source;
  }
  if (!reply) reply = buildLocalReply(guideInput);

  return ok({
    reply,
    department: hasKeywords ? department : null,
    suggestedDepartment: department,
    emergency: Boolean(result.emergency),
    matchedKeywords: matched.slice(0, 6),
    doctors,
    source,
  });
});
