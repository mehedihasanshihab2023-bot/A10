import { ApiError } from "./api";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (
    forwarded ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("cf-connecting-ip")?.trim() ||
    "local"
  );
}

/**
 * Small fixed-window in-memory rate limiter for sensitive API routes.
 * On Vercel each serverless instance keeps its own window, which still stops
 * bursts and credential stuffing from a single client. Keys are namespaced so
 * separate endpoints count independently.
 */
export function enforceRateLimit(
  req: Request,
  options: { name: string; limit: number; windowMs: number; message: string; identifier?: string }
): void {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }

  const key = `${options.name}:${options.identifier || clientIp(req)}`;
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return;
  }

  current.count += 1;
  if (current.count > options.limit) {
    const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    throw new ApiError(429, `${options.message} Try again in ${retryAfter}s.`);
  }
}
