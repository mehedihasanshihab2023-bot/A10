"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { buttonClass } from "@/components/button-class";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[caresync:page-error]", error);
  }, [error]);

  return (
    <div className="mesh-hero">
      <div className="container-page flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-300">
          <AlertTriangle className="h-7 w-7" />
        </span>
        <p className="mt-5 text-[12px] font-bold uppercase tracking-[0.2em] text-rose-600 dark:text-rose-300">
          Something went wrong
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-fg sm:text-[2.4rem]">
          We hit an unexpected snag
        </h1>
        <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-muted">
          Your data is safe. Try loading this page again, or head back to the CareSync home page while we recover.
        </p>
        {error?.digest && (
          <p className="mt-2 font-mono text-[11px] text-muted">Reference: {error.digest}</p>
        )}
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <button type="button" onClick={reset} className={buttonClass("primary", "lg")}>
            <RotateCcw className="h-4 w-4" /> Try again
          </button>
          <Link href="/" className={buttonClass("secondary", "lg")}>
            <Home className="h-4 w-4" /> Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
