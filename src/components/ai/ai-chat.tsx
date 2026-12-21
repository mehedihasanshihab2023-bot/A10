"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarClock,
  HeartPulse,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, Badge, Button } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { StarRating } from "@/components/stars";
import { api } from "@/lib/client";
import { cn, formatCurrency, formatDate, formatTime } from "@/lib/utils";
import type { ChatMessage } from "@/types";

type AiDoctor = {
  _id: string;
  name: string;
  image: string;
  specialty: string;
  department: string;
  clinicName: string;
  location: string;
  fee: number;
  rating: number;
  reviewCount: number;
  verified: boolean;
  nextAvailable: { date: string; startTime: string; mode: string } | null;
};

type UiMessage = ChatMessage & {
  doctors?: AiDoctor[];
  department?: string | null;
  emergency?: boolean;
  source?: string;
};

type AiResponse = {
  reply: string;
  department: string | null;
  suggestedDepartment: string;
  emergency: boolean;
  matchedKeywords: string[];
  doctors: AiDoctor[];
  source: "gemini" | "openai" | "caresync-triage";
};

const GREETING: UiMessage = {
  role: "assistant",
  content:
    "Hello! I'm the **CareSync AI Health Assistant**. Tell me what you're experiencing — for example \"throbbing headache with aura for three days\" or \"my 4-year-old has a fever and poor appetite\" — and I'll suggest the right department and verified specialists with open slots.\n\nIf you are having a medical emergency, please call **999** or go to the nearest emergency department immediately.",
};

const SUGGESTIONS = [
  "I've had a throbbing headache with visual aura for 3 days",
  "My 4-year-old has a fever and is not eating well",
  "Itchy rash on both arms after using a new soap",
  "Chest tightness when I climb stairs and palpitations",
  "Lower back pain shooting down my left leg for 6 weeks",
];

function renderInline(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={`${keyPrefix}-${i}`} className="font-bold text-fg">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("_") && part.endsWith("_")) {
      return (
        <em key={`${keyPrefix}-${i}`} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={`${keyPrefix}-${i}`}>{part}</span>;
  });
}

function RichMessage({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/);
  return (
    <div className="space-y-2.5">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        const isList = lines.length > 0 && lines.every((l) => /^[-•*]\s+/.test(l.trim()));
        if (isList) {
          return (
            <ul key={bi} className="space-y-1.5">
              {lines.map((line, li) => (
                <li key={li} className="flex gap-2">
                  <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{renderInline(line.replace(/^[-•*]\s+/, ""), `${bi}-${li}`)}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bi} className="leading-relaxed">
            {lines.map((line, li) => (
              <span key={li}>
                {renderInline(line, `${bi}-${li}`)}
                {li < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

export function AiChat() {
  const [messages, setMessages] = useState<UiMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const latestInsight = [...messages].reverse().find((m) => m.role === "assistant" && m.doctors);
  const liveSource = messages.find((m) => m.source === "gemini" || m.source === "openai")?.source;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) {
      toast.error("Please describe your symptoms or question first.");
      return;
    }
    if (trimmed.length > 1500) {
      toast.error("Please keep your message under 1500 characters.");
      return;
    }
    if (loading) return;

    const userMessage: UiMessage = { role: "user", content: trimmed };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const history: ChatMessage[] = nextMessages
        .filter((m) => m.content !== GREETING.content)
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const data = await api<AiResponse>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ messages: history }),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply,
          doctors: data.doctors || [],
          department: data.department,
          emergency: data.emergency,
          source: data.source,
        },
      ]);
    } catch (err: any) {
      toast.error(err.message || "The assistant is unavailable right now. Please try again.");
      setMessages((prev) => prev.slice(0, -1));
      setInput(trimmed);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function resetChat() {
    setMessages([GREETING]);
    setInput("");
    toast.success("Started a new conversation.");
  }

  return (
    <div className="container-page pb-16 pt-8 sm:pt-10">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-strong dark:text-primary">
            <Sparkles className="h-3.5 w-3.5" /> CareSync AI · Health triage
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-fg sm:text-[2.3rem] sm:leading-[1.12]">
            Describe your symptoms. We&apos;ll help you find the right specialist.
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            The assistant suggests a department, shares practical next steps and recommends verified specialists with
            open slots. It does not diagnose conditions or prescribe medicine.
          </p>
        </div>
        <Badge className="shrink-0">
          <ShieldCheck className="h-3.5 w-3.5" />{" "}
          {liveSource === "gemini"
            ? "Powered by Google Gemini"
            : liveSource === "openai"
              ? "Powered by an OpenAI-compatible model"
              : "CareSync Triage Engine"}
        </Badge>
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Chat panel */}
        <div className="card flex h-[640px] flex-col overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-bg px-5 py-3.5">
            <div className="flex items-center gap-3">
              <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white">
                <Bot className="h-5 w-5" />
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-surface" />
              </span>
              <div>
                <p className="text-[14px] font-bold text-fg">CareSync Health Assistant</p>
                <p className="text-[11.5px] text-muted">Typically replies in a few seconds</p>
              </div>
            </div>
            <button
              onClick={resetChat}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold text-muted transition hover:bg-surface-2 hover:text-fg"
            >
              <RotateCcw className="h-3.5 w-3.5" /> New chat
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
            {messages.map((message, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className={cn("flex gap-3", message.role === "user" && "flex-row-reverse")}
              >
                <span
                  className={cn(
                    "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full",
                    message.role === "user"
                      ? "bg-fg text-bg"
                      : "bg-gradient-to-br from-teal-500 to-emerald-600 text-white"
                  )}
                >
                  {message.role === "user" ? <UserRound className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </span>
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-3 text-[13.5px] sm:max-w-[78%]",
                    message.role === "user"
                      ? "rounded-tr-sm bg-primary text-primary-fg"
                      : "rounded-tl-sm border border-line bg-bg text-fg"
                  )}
                >
                  {message.role === "user" ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                  ) : (
                    <>
                      {message.emergency && (
                        <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-[12.5px] font-semibold text-rose-700 dark:text-rose-200">
                          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                          Possible emergency warning sign detected. Call 999 or visit the nearest emergency department.
                        </div>
                      )}
                      <RichMessage content={message.content} />
                      {message.role === "assistant" && message.doctors && message.doctors.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                          {message.doctors.slice(0, 3).map((d) => (
                            <Link
                              key={d._id}
                              href={`/doctors/${d._id}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary-soft px-3 py-1.5 text-[12px] font-bold text-primary-strong transition hover:bg-primary/20 dark:text-primary"
                            >
                              <Stethoscope className="h-3.5 w-3.5" /> {d.name}
                            </Link>
                          ))}
                        </div>
                      )}
                      {message.role === "assistant" && message.source && (
                        <p className="mt-2.5 text-[10.5px] font-medium uppercase tracking-wider text-muted">
                          {message.source === "gemini"
                            ? "Generated with Gemini · reviewed against CareSync triage"
                            : message.source === "openai"
                              ? "Generated with AI · reviewed against CareSync triage"
                              : "CareSync clinical triage engine"}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </motion.div>
            ))}

            {loading && (
              <div className="flex gap-3">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 text-white">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-line bg-bg px-4 py-3.5">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="h-2 w-2 rounded-full bg-primary"
                      animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                      transition={{ repeat: Infinity, duration: 1.1, delay: i * 0.15 }}
                    />
                  ))}
                  <span className="ml-1.5 text-[12px] font-medium text-muted">Reviewing your symptoms…</span>
                </div>
              </div>
            )}
          </div>

          {messages.length <= 1 && (
            <div className="border-t border-line px-4 pt-3.5 sm:px-6">
              <p className="mb-2 text-[11.5px] font-bold uppercase tracking-wider text-muted">Try one of these</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    disabled={loading}
                    className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-[12px] font-semibold text-muted transition hover:border-primary/40 hover:text-primary-strong disabled:opacity-60 dark:hover:text-primary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="border-t border-line bg-surface p-3 sm:p-4"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-line bg-bg p-2 focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                maxLength={1500}
                placeholder="Describe your symptoms, how long you've had them, and any treatment tried…"
                className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-2.5 py-2.5 text-sm text-fg outline-none placeholder:text-muted/65"
                aria-label="Message the AI Health Assistant"
              />
              <Button type="submit" size="md" loading={loading} className="shrink-0 px-4" aria-label="Send message">
                {!loading && <Send className="h-4 w-4" />}
                <span className="hidden sm:inline">Send</span>
              </Button>
            </div>
            <p className="mt-2 px-1 text-[11px] leading-relaxed text-muted">
              AI guidance is for general information only and never replaces professional medical advice. In an
              emergency call <a href="tel:999" className="font-bold text-rose-600 hover:underline dark:text-rose-400">999</a>.
            </p>
          </form>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <AnimatePresence mode="popLayout">
            {latestInsight ? (
              <motion.div
                key={latestInsight.department || "insight"}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="card overflow-hidden"
              >
                <div className="border-b border-line bg-bg px-5 py-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Triage summary</p>
                  {latestInsight.emergency ? (
                    <p className="mt-2 inline-flex items-center gap-2 rounded-lg bg-rose-500/12 px-3 py-1.5 text-[13px] font-bold text-rose-700 dark:text-rose-300">
                      <AlertTriangle className="h-4 w-4" /> Emergency warning sign
                    </p>
                  ) : latestInsight.department ? (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-primary-strong dark:text-primary">
                        <HeartPulse className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
                      </span>
                      <div>
                        <p className="text-[11.5px] text-muted">Recommended department</p>
                        <p className="text-[15px] font-extrabold text-fg">{latestInsight.department}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-[13px] text-muted">
                      No specific department matched yet — a General Medicine specialist can guide you further.
                    </p>
                  )}
                </div>

                <div className="p-4">
                  <p className="mb-3 text-[11.5px] font-bold uppercase tracking-wider text-muted">
                    Verified specialists to consider
                  </p>
                  <div className="space-y-2.5">
                    {(latestInsight.doctors || []).map((doctor) => (
                      <Link
                        key={doctor._id}
                        href={`/doctors/${doctor._id}`}
                        className="group flex items-start gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:border-primary/40 hover:shadow-sm"
                      >
                        <Avatar src={doctor.image} name={doctor.name} size={42} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-fg">{doctor.name}</p>
                          <p className="truncate text-[11.5px] text-muted">{doctor.specialty || doctor.department}</p>
                          <div className="mt-1 flex items-center gap-2">
                            <StarRating value={doctor.rating} size={11} showValue />
                            <span className="text-[11.5px] font-bold text-primary-strong dark:text-primary">
                              {formatCurrency(doctor.fee)}
                            </span>
                          </div>
                          {doctor.nextAvailable ? (
                            <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                              <CalendarClock className="h-3 w-3" />
                              Next: {formatDate(doctor.nextAvailable.date, { day: "numeric", month: "short" })},{" "}
                              {formatTime(doctor.nextAvailable.startTime)}
                            </p>
                          ) : (
                            <p className="mt-1.5 text-[10.5px] text-muted">No open slots right now</p>
                          )}
                        </div>
                        <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
                      </Link>
                    ))}
                  </div>
                  <Link href={`/doctors?department=${encodeURIComponent(latestInsight.department || latestInsight.doctors?.[0]?.department || "General Medicine")}`} className={buttonClass("secondary", "sm", "mt-3.5 w-full")}>
                    See all specialists <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>
            ) : (
              <motion.div key="placeholder" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Triage summary</p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
                  Once you describe your symptoms, the recommended department and matching verified specialists will
                  appear here.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="card p-5">
            <p className="text-[13px] font-bold text-fg">How this assistant works</p>
            <ul className="mt-3 space-y-2.5 text-[12.5px] leading-relaxed text-muted">
              <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> Reads your description and maps symptoms to a CareSync department.</li>
              <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> Screens for emergency warning signs and tells you to seek urgent care when needed.</li>
              <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> Lists only real, admin-approved specialists with their actual fees and next slot.</li>
              <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" /> Never diagnoses or prescribes — a qualified doctor always makes the final decision.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-4 text-[12px] leading-relaxed text-amber-900 dark:text-amber-200">
            <p className="flex items-center gap-2 font-bold">
              <ShieldAlert className="h-4 w-4" /> Safety first
            </p>
            <p className="mt-1.5">
              This assistant provides general guidance only. For emergency symptoms such as severe chest pain, breathing
              difficulty, sudden weakness or heavy bleeding, call <strong>999</strong> or go to the nearest emergency
              department immediately.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
