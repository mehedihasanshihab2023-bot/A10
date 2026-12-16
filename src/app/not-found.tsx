import Link from "next/link";
import { ArrowLeft, Compass, HeartPulse, Search } from "lucide-react";
import { buttonClass } from "@/components/button-class";

export default function NotFound() {
  return (
    <div className="mesh-hero">
      <div className="container-page flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-primary-soft text-primary-strong dark:text-primary">
          <Compass className="h-7 w-7" />
        </span>
        <p className="mt-5 text-[12px] font-bold uppercase tracking-[0.2em] text-primary-strong dark:text-primary">
          Error 404
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-fg sm:text-[2.4rem]">
          This page has checked out
        </h1>
        <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-muted">
          The page you are looking for does not exist, was moved, or the link is incomplete. Let&apos;s get you back to
          care.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <Link href="/" className={buttonClass("primary", "lg")}>
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
          <Link href="/doctors" className={buttonClass("secondary", "lg")}>
            <Search className="h-4 w-4" /> Find a specialist
          </Link>
          <Link href="/ai-assistant" className={buttonClass("secondary", "lg")}>
            <HeartPulse className="h-4 w-4" /> Ask the AI assistant
          </Link>
        </div>
      </div>
    </div>
  );
}
