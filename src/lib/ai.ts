import { RED_FLAGS, SPECIALTY_KEYWORDS } from "./content";

export type TriageResult = {
  department: string;
  matched: Record<string, string[]>;
  emergency: string | null;
};

/** Lightweight, deterministic triage: maps lay symptom language to a CareSync department. */
export function triage(text: string): TriageResult {
  const lower = text.toLowerCase();
  const matched: Record<string, string[]> = {};
  const scores: Record<string, number> = {};

  for (const [department, keywords] of Object.entries(SPECIALTY_KEYWORDS)) {
    const hits = keywords.filter((kw) => lower.includes(kw));
    if (hits.length) {
      matched[department] = hits;
      // Multi-word phrases are stronger signals than single words.
      scores[department] = hits.reduce((sum, kw) => sum + (kw.includes(" ") ? 2 : 1), 0);
    }
  }

  let department = "General Medicine";
  let best = 0;
  for (const [dept, score] of Object.entries(scores)) {
    if (score > best) {
      best = score;
      department = dept;
    }
  }

  const emergency = RED_FLAGS.find((flag) => lower.includes(flag)) ?? null;
  return { department, matched, emergency };
}

const SELF_CARE: Record<string, string[]> = {
  Cardiology: [
    "Note the time, duration and trigger of any chest discomfort or palpitations.",
    "Avoid strenuous activity until a doctor has reviewed your symptoms.",
    "Keep a log of home blood pressure readings if you have a monitor.",
  ],
  Neurology: [
    "Write down when headaches or episodes occur, how long they last and any triggers.",
    "Keep a list of current medicines, including any migraine painkillers already tried.",
    "Avoid driving if you feel dizzy or have had a recent fainting episode.",
  ],
  Pediatrics: [
    "Note your child's temperature, fluid intake and urine output over the last 24 hours.",
    "Bring the vaccination record and any previous growth chart to the consultation.",
    "Seek urgent care for a child under 3 months with fever, poor feeding or unusual drowsiness.",
  ],
  Dermatology: [
    "Take clear photos in natural light before the rash or lesion changes.",
    "Pause any new cosmetic product that may have triggered the reaction.",
    "Avoid scratching and keep the area clean and moisturised.",
  ],
  Orthopedics: [
    "Rest the affected area and avoid heavy lifting until it is assessed.",
    "Cold packs for 15–20 minutes a few times a day can ease fresh swelling.",
    "Note which movements make the pain worse so your specialist can examine precisely.",
  ],
  "General Medicine": [
    "Keep a note of your temperature, fluid intake and any new symptoms.",
    "List all medicines and supplements you take, including anything bought without a prescription.",
    "Bring any recent lab reports, even if they were done at another clinic.",
  ],
};

export function buildLocalReply(input: {
  text: string;
  department: string;
  matched: string[];
  doctors: { name: string; specialty: string; clinicName: string; location: string; fee: number }[];
  emergency: string | null;
}): string {
  const { department, matched, doctors, emergency } = input;
  const lines: string[] = [];

  if (emergency) {
    lines.push(
      `⚠️ **Urgent:** your message mentions "${emergency}". This can be a sign of a medical emergency. Please call **999** or go to the nearest emergency department immediately — do not wait for an online consultation.`
    );
  }

  lines.push(
    `Thank you for sharing that. Based on the symptoms you described${
      matched.length ? ` (${matched.slice(0, 4).join(", ")})` : ""
    }, consulting a **${department}** specialist is recommended.`
  );

  const tips = SELF_CARE[department] || SELF_CARE["General Medicine"];
  lines.push("**While you arrange your consultation:**");
  for (const tip of tips) lines.push(`- ${tip}`);

  if (doctors.length) {
    lines.push("**Verified specialists available on CareSync:**");
    for (const d of doctors) {
      lines.push(
        `- **${d.name}** — ${d.specialty || department}, ${d.clinicName || "CareSync"} (${d.location || "Online"}) · ৳${d.fee}`
      );
    }
    lines.push("You can open any profile below to see guaranteed slots and book in under a minute.");
  } else {
    lines.push("You can browse all verified specialists from the Find Specialists page and pick a convenient slot.");
  }

  lines.push(
    "If your symptoms change suddenly, worsen quickly, or you develop fever with confusion, fainting or breathing difficulty, please seek in-person emergency care."
  );
  lines.push("_This is general guidance, not a medical diagnosis. Always confirm with a qualified doctor._");

  return lines.join("\n\n");
}

type ChatTurn = { role: "user" | "assistant"; content: string };

export function buildSystemPrompt(input: {
  department: string;
  emergency: string | null;
  doctors: { name: string; specialty: string; clinicName: string; location: string; fee: number }[];
}): string {
  const roster = input.doctors.length
    ? input.doctors
        .map((d) => `${d.name} — ${d.specialty || input.department}, ${d.clinicName || "CareSync"}, ${d.location} (fee ৳${d.fee})`)
        .join("; ")
    : "No specialists listed.";
  return [
    "You are the CareSync AI Health Assistant, a careful and empathetic triage assistant for patients in Bangladesh.",
    "Rules you must always follow:",
    "- You are NOT a doctor. Never diagnose a condition, never prescribe medication or give drug dosages.",
    "- Give short, practical, general guidance (at most 160 words). Use plain language and short bullet points when helpful.",
    `- The CareSync triage engine suggests the most relevant department is: ${input.department}.`,
    input.emergency
      ? `- RED FLAG DETECTED: "${input.emergency}". Start your reply by telling the user to call 999 or go to the nearest emergency department immediately.`
      : "- If the user describes emergency warning signs (crushing chest pain, severe breathlessness, stroke signs, heavy bleeding, fainting), tell them to seek emergency care immediately.",
    "- Recommend booking a verified specialist in the suggested department. You may mention only the specialists listed below; never invent names, prices or availability.",
    "- Ask at most one brief clarifying question if it would help.",
    "- Reply in the same language the user wrote in (English or Bangla).",
    "- End every reply with this exact sentence on its own line: 'This is general guidance, not a medical diagnosis.'",
    `Verified CareSync specialists in ${input.department}: ${roster}.`,
  ].join("\n");
}

/** Provider selected by AI_PROVIDER (or auto-detected from configured keys). */
export type AiProviderName = "gemini" | "openai" | "local";
export type AiSource = "gemini" | "openai" | "caresync-triage";

export function resolveAiProvider(): AiProviderName {
  const requested = (process.env.AI_PROVIDER || "auto").trim().toLowerCase();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());

  if (requested === "gemini") return hasGemini ? "gemini" : "local";
  if (requested === "openai" || requested === "openai-compatible" || requested === "compatible") {
    return hasOpenAI ? "openai" : "local";
  }
  if (["local", "none", "off", "disabled"].includes(requested)) return "local";

  // auto: prefer Gemini, then any OpenAI-compatible endpoint, then local triage.
  if (hasGemini) return "gemini";
  if (hasOpenAI) return "openai";
  return "local";
}

export async function askOpenAICompatible(
  apiKey: string,
  systemPrompt: string,
  messages: ChatTurn[]
): Promise<string | null> {
  const base = (process.env.API_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
  const endpoint = /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const chat = [
    { role: "system", content: systemPrompt },
    ...messages.slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 3000) })),
  ];

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: chat,
        temperature: 0.4,
        max_tokens: 700,
      }),
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });

    if (!res.ok) {
      console.error("[caresync:openai]", res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data: any = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    const text = Array.isArray(content)
      ? content.map((part: any) => part?.text || "").join("")
      : typeof content === "string"
        ? content
        : "";
    return text.trim() || null;
  } catch (error: any) {
    console.error("[caresync:openai]", error?.message || error);
    return null;
  }
}

/**
 * Calls the configured AI provider. Returns null when no provider is configured or
 * every configured provider fails, so the caller can fall back to the local triage reply.
 */
export async function askAI(
  systemPrompt: string,
  messages: ChatTurn[]
): Promise<{ text: string; source: "gemini" | "openai"; model: string } | null> {
  const provider = resolveAiProvider();
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const openaiKey = process.env.OPENAI_API_KEY?.trim() || "";

  const order: Array<"gemini" | "openai"> = [];
  if (provider === "gemini") order.push("gemini");
  else if (provider === "openai") order.push("openai");
  else if (provider === "local") {
    // AI_PROVIDER=local explicitly disables external providers.
  } else {
    if (geminiKey) order.push("gemini");
    if (openaiKey) order.push("openai");
  }

  for (const name of order) {
    const text =
      name === "gemini"
        ? await askGemini(geminiKey, systemPrompt, messages)
        : await askOpenAICompatible(openaiKey, systemPrompt, messages);
    if (text) {
      return {
        text,
        source: name,
        model:
          name === "gemini"
            ? process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash"
            : process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      };
    }
  }
  return null;
}

export async function askGemini(apiKey: string, systemPrompt: string, messages: ChatTurn[]): Promise<string | null> {
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const contents = messages.slice(-10).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content.slice(0, 3000) }],
  }));

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 700, topP: 0.9 },
        }),
        signal: AbortSignal.timeout(20000),
        cache: "no-store",
      }
    );

    if (!res.ok) {
      console.error("[caresync:gemini]", res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data: any = await res.json();
    const text = data?.candidates?.[0]?.content?.parts
      ?.map((p: any) => p?.text || "")
      .join("")
      .trim();
    return text || null;
  } catch (error: any) {
    console.error("[caresync:gemini]", error?.message || error);
    return null;
  }
}
