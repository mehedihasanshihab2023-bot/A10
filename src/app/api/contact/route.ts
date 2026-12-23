import { z } from "zod";
import { connectDB } from "@/lib/db";
import { ApiError, ok, readJson, route } from "@/lib/api";
import { enforceRateLimit } from "@/lib/rate-limit";
import { ContactMessage } from "@/models/ContactMessage";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80),
  email: z.string().trim().regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address."),
  subject: z.string().trim().min(3, "Please add a short subject.").max(140),
  message: z.string().trim().min(15, "Please describe your issue in at least 15 characters.").max(2500),
});

/** POST /api/contact — creates a support ticket. */
export const POST = route(async (req) => {
  enforceRateLimit(req, {
    name: "contact",
    limit: 5,
    windowMs: 10 * 60_000,
    message: "Too many support requests. Please wait a few minutes before sending another.",
  });
  const data = schema.parse(await readJson(req));
  await connectDB();

  let ticketId = "";
  for (let i = 0; i < 5; i++) {
    ticketId = `CS-TK-${Math.floor(10000 + Math.random() * 89999)}`;
    const exists = await ContactMessage.exists({ ticketId });
    if (!exists) break;
  }

  const ticket = await ContactMessage.create({
    ticketId,
    name: data.name,
    email: data.email.toLowerCase(),
    subject: data.subject,
    message: data.message,
  });

  return ok(
    {
      ticket: { ticketId: ticket.ticketId, createdAt: ticket.createdAt },
      message: `Support ticket ${ticket.ticketId} created. Our team replies within one business day.`,
    },
    201
  );
});
