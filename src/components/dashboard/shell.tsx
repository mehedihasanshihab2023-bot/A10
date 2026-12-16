"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Avatar, Button, Field, Modal, Textarea } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";

export type DashTab = {
  id: string;
  label: string;
  icon?: React.ReactNode;
  count?: number;
};

/**
 * Tab state kept in the URL (?tab=...) so dashboard links, refreshes and the
 * browser history all land on the same section without triggering a server round-trip.
 */
export function useTabState(valid: readonly string[], fallback: string) {
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab") || "";
  const resolved = valid.includes(requested) ? requested : fallback;
  const [tab, setTabState] = useState(resolved);

  useEffect(() => {
    setTabState(resolved);
  }, [resolved]);

  const setTab = useCallback(
    (next: string) => {
      const value = valid.includes(next) ? next : fallback;
      setTabState(value);
      try {
        const url = new URL(window.location.href);
        if (value === fallback) url.searchParams.delete("tab");
        else url.searchParams.set("tab", value);
        window.history.replaceState(null, "", url.toString());
      } catch {
        /* history is unavailable in some embedded contexts — state still updates */
      }
    },
    [valid, fallback]
  );

  return [tab, setTab] as const;
}

export function DashboardShell({
  user,
  eyebrow,
  title,
  subtitle,
  icon,
  tabs,
  tab,
  onTab,
  children,
}: {
  user?: SessionUser | null;
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  tabs: DashTab[];
  tab: string;
  onTab: (tab: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <section className="mesh-hero border-b border-line">
        <div className="container-page pb-6 pt-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4 sm:items-center">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-fg shadow-[0_16px_32px_-16px_color-mix(in_srgb,var(--primary)_80%,transparent)]">
                {icon}
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-strong dark:text-primary">
                  {eyebrow}
                </p>
                <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-fg sm:text-[1.8rem]">
                  {title}
                </h1>
                <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-muted">{subtitle}</p>
              </div>
            </div>
            {user && (
              <div className="flex w-fit items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-sm">
                <Avatar src={user.image} name={user.name} size={36} />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-fg">{user.name}</p>
                  <p className="text-[11px] font-semibold capitalize text-muted">{user.role} account</p>
                </div>
              </div>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Dashboard sections"
            className="mt-6 flex gap-1.5 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-sm"
          >
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTab(t.id)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition",
                    active
                      ? "bg-primary text-primary-fg shadow-sm"
                      : "text-muted hover:bg-surface-2 hover:text-fg"
                  )}
                >
                  {t.icon}
                  {t.label}
                  {typeof t.count === "number" && t.count > 0 && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold leading-none",
                        active
                          ? "bg-white/25 text-primary-fg"
                          : "bg-primary-soft text-primary-strong dark:text-primary"
                      )}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="container-page py-7">{children}</div>
    </div>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("card overflow-hidden", className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-bold text-fg">{title}</h2>}
            {description && <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={cn("p-5 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

export function KeyValue({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <div className="mt-1 text-[13.5px] font-semibold text-fg">{value}</div>
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/8 px-3.5 py-3 text-[13px] font-medium text-rose-700 dark:text-rose-300"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function Notice({
  tone = "info",
  icon,
  children,
}: {
  tone?: "info" | "warn" | "danger" | "success";
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    info: "border-sky-500/25 bg-sky-500/8 text-sky-800 dark:text-sky-200",
    warn: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200",
    danger: "border-rose-500/25 bg-rose-500/8 text-rose-700 dark:text-rose-300",
    success: "border-emerald-500/25 bg-emerald-500/8 text-emerald-800 dark:text-emerald-200",
  };
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-[13px] leading-relaxed", tones[tone])}>
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * Focused confirmation dialog with an optional reason field. Used for destructive
 * actions (cancel booking, reject application, suspend account, delete slot) so the
 * app never needs window.confirm() or window.prompt().
 */
export function ActionModal({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  tone = "danger",
  requireReason = false,
  hideReason = false,
  reasonLabel = "Reason",
  reasonPlaceholder,
  initialReason = "",
  onConfirm,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel: string;
  tone?: "danger" | "primary";
  requireReason?: boolean;
  hideReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  initialReason?: string;
  onConfirm: (reason: string) => Promise<void> | void;
  children?: React.ReactNode;
}) {
  const [reason, setReason] = useState(initialReason);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setReason(initialReason);
      setError("");
    }
  }, [open, initialReason]);

  async function submit() {
    const trimmed = reason.trim();
    if (requireReason && !trimmed) {
      setError("Please add a short reason before continuing.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onConfirm(trimmed);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={title}
      description={description}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Keep it
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={submit} loading={busy}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {children}
        {!hideReason && (
          <Field
            label={reasonLabel}
            hint={requireReason ? "Required" : "Optional"}
            required={requireReason}
            error={error || undefined}
          >
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder || "Add a short note…"}
              maxLength={400}
              className="min-h-[92px]"
              autoFocus
            />
          </Field>
        )}
        {hideReason && error && <ErrorNote message={error} />}
      </div>
    </Modal>
  );
}

export function PageLoader({ label = "Loading your dashboard…" }: { label?: string }) {
  return (
    <div className="container-page flex flex-col items-center justify-center gap-3 py-24 text-muted">
      <Loader2 className="h-7 w-7 animate-spin text-primary" />
      <p className="text-sm font-semibold">{label}</p>
    </div>
  );
}
