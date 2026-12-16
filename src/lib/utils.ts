export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function formatCurrency(amount: number, currency = "BDT"): string {
  const symbol = currency === "BDT" ? "৳" : currency === "USD" ? "$" : `${currency} `;
  return `${symbol}${Number(amount || 0).toLocaleString("en-US")}`;
}

function toDate(value: string | Date): Date {
  if (typeof value !== "string") return value;
  // Plain calendar dates ("YYYY-MM-DD") are parsed as local midnight so they never shift a day.
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
}

export function formatDate(date?: string | Date, opts?: Intl.DateTimeFormatOptions): string {
  if (!date) return "—";
  const d = toDate(date);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", opts ?? { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateLong(date?: string | Date): string {
  if (!date) return "—";
  const d = toDate(date);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export function formatTime(time?: string): string {
  if (!time) return "—";
  const [hRaw, m] = time.split(":");
  const h = Number(hRaw);
  if (Number.isNaN(h)) return time;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${m || "00"} ${suffix}`;
}

export function formatDateTime(date?: string | Date): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}, ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDaysISO(days: number, from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function initials(name?: string): string {
  if (!name) return "CS";
  const parts = name.replace(/^Dr\.?\s+/i, "").trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "CS";
}

const gradients = [
  "from-teal-500 to-emerald-600",
  "from-sky-500 to-blue-600",
  "from-violet-500 to-purple-600",
  "from-rose-500 to-pink-600",
  "from-amber-500 to-orange-600",
  "from-cyan-500 to-teal-600",
];

export function avatarGradient(seed?: string): string {
  if (!seed) return gradients[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  return gradients[hash % gradients.length];
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function generateBookingRef(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CS-${stamp}-${rand}`;
}

export function statusTone(status?: string): string {
  switch (status) {
    case "Confirmed":
    case "Paid":
    case "approved":
    case "Present":
    case "resolved":
      return "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300";
    case "Pending":
    case "In-Progress":
    case "pending":
    case "open":
      return "bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300";
    case "Completed":
      return "bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:text-sky-300";
    case "Cancelled":
    case "Failed":
    case "rejected":
    case "Absent":
    case "suspended":
      return "bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:text-rose-300";
    case "Refunded":
      return "bg-violet-500/12 text-violet-700 ring-violet-500/25 dark:text-violet-300";
    case "Unpaid":
      return "bg-slate-500/12 text-slate-600 ring-slate-500/25 dark:text-slate-300";
    default:
      return "bg-slate-500/12 text-slate-600 ring-slate-500/25 dark:text-slate-300";
  }
}

export function isValidTime(time: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(time);
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function relativeDayLabel(date: string): string {
  const today = todayISO();
  if (date === today) return "Today";
  if (date === addDaysISO(1)) return "Tomorrow";
  return formatDate(date, { weekday: "short", day: "numeric", month: "short" });
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
