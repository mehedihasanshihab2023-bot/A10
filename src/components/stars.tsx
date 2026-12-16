import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function StarRating({
  value,
  size = 14,
  showValue = false,
  count,
  className,
}: {
  value: number;
  size?: number;
  showValue?: boolean;
  count?: number;
  className?: string;
}) {
  const rounded = Math.round((value || 0) * 2) / 2;
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => {
          const filled = rounded >= i;
          const half = !filled && rounded >= i - 0.5;
          return (
            <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
              <Star className="absolute inset-0 text-amber-400/35" style={{ width: size, height: size }} strokeWidth={1.6} />
              {(filled || half) && (
                <span
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: half ? size / 2 : size }}
                >
                  <Star
                    className="text-amber-400"
                    style={{ width: size, height: size }}
                    fill="currentColor"
                    strokeWidth={1.6}
                  />
                </span>
              )}
            </span>
          );
        })}
      </span>
      {showValue && (
        <span className="text-[12.5px] font-bold text-fg">
          {(value || 0).toFixed(1)}
          {typeof count === "number" && (
            <span className="ml-1 font-medium text-muted">({count})</span>
          )}
        </span>
      )}
    </span>
  );
}
