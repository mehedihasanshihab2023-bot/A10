import Link from "next/link";
import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  showWordmark = true,
  size = "md",
}: {
  className?: string;
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const dims = size === "lg" ? "h-11 w-11" : size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-lg";

  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="CareSync home">
      <span
        className={cn(
          dims,
          "relative grid place-items-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-[0_8px_20px_-8px_rgba(13,148,136,0.7)] transition-transform duration-300 group-hover:scale-105"
        )}
      >
        <HeartPulse className="h-5 w-5" strokeWidth={2.4} />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-300 ring-2 ring-surface" />
      </span>
      {showWordmark && (
        <span className={cn("font-bold tracking-tight text-fg", text)}>
          Care<span className="text-primary">Sync</span>
        </span>
      )}
    </Link>
  );
}
