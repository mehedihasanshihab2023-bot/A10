import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="container-page flex min-h-[55vh] flex-col items-center justify-center gap-3 py-24 text-muted" role="status" aria-live="polite">
      <Loader2 className="h-7 w-7 animate-spin text-primary" />
      <p className="text-sm font-semibold">Loading CareSync…</p>
    </div>
  );
}
