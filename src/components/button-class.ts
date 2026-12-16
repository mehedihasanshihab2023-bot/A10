import { cn } from "@/lib/utils";

/**
 * Button class builder shared by server and client components.
 * Kept free of "use client" so server components can call it directly.
 */

export type Variant = "primary" | "secondary" | "soft" | "ghost" | "danger" | "outline";
export type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-primary-fg shadow-[0_12px_28px_-14px_color-mix(in_srgb,var(--primary)_80%,transparent)] hover:bg-primary-strong active:scale-[0.99]",
  secondary:
    "border border-line bg-surface text-fg hover:border-primary/40 hover:bg-surface-2 active:scale-[0.99]",
  soft: "bg-primary-soft text-primary-strong hover:bg-primary/20 dark:text-primary",
  ghost: "text-muted hover:bg-surface-2 hover:text-fg",
  danger: "bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.99]",
  outline: "border border-primary/40 text-primary hover:bg-primary-soft",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[13px] gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2.5",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex select-none items-center justify-center whitespace-nowrap rounded-xl font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-55",
    variants[variant],
    sizes[size],
    className
  );
}
