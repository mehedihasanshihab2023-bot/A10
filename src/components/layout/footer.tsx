import Link from "next/link";
import { ArrowUpRight, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

const socials = [
  { label: "X (Twitter)", href: "https://x.com", icon: XIcon },
  {
    label: "LinkedIn",
    href: "https://linkedin.com",
    icon: ({ className }: { className?: string }) => (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3V9Zm7 0h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05C21.2 8.65 22 11 22 14.1V21h-4v-6.1c0-1.46-.03-3.34-2.03-3.34-2.03 0-2.34 1.59-2.34 3.24V21h-4V9Z" />
      </svg>
    ),
  },
  {
    label: "Facebook",
    href: "https://facebook.com",
    icon: ({ className }: { className?: string }) => (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.25-1.5 1.55-1.5h1.65V4.6c-.3-.04-1.3-.13-2.45-.13-2.4 0-4.05 1.47-4.05 4.17v2.26H7.5V14h2.7v8h3.3Z" />
      </svg>
    ),
  },
  {
    label: "Instagram",
    href: "https://instagram.com",
    icon: ({ className }: { className?: string }) => (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="3.8" />
        <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="container-page py-14">
        <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
          <div>
            <Logo size="lg" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              CareSync brings verified specialists, guaranteed consultation slots and transparent pricing into one
              calm, reliable healthcare experience.
            </p>
            <div className="mt-5 flex items-center gap-2">
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label={s.label}
                  className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-primary/40 hover:bg-primary-soft hover:text-primary-strong dark:hover:text-primary"
                >
                  <s.icon className="h-4 w-4" />
                </a>
              ))}
            </div>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-[11px] font-semibold text-primary-strong dark:text-primary">
              <ShieldCheck className="h-3.5 w-3.5" /> BMDC credential checks on every specialist
            </div>
          </div>

          <FooterColumn
            title="Explore"
            links={[
              { href: "/doctors", label: "Find specialists" },
              { href: "/departments", label: "Clinics & departments" },
              { href: "/how-it-works", label: "How CareSync works" },
              { href: "/ai-assistant", label: "AI Health Assistant" },
            ]}
          />

          <FooterColumn
            title="For patients"
            links={[
              { href: "/register", label: "Create an account" },
              { href: "/login", label: "Patient login" },
              { href: "/dashboard/patient", label: "My appointments" },
              { href: "/about", label: "About CareSync" },
              { href: "/contact", label: "Help & support" },
            ]}
          />

          <div>
            <h3 className="text-[13px] font-bold uppercase tracking-wider text-fg">Contact</h3>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                Level 6, Gulshan Avenue, Dhaka 1212, Bangladesh
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-primary" />
                <a href="tel:+8809612345678" className="hover:text-fg">+880 9612 345 678</a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <a href="mailto:support@caresync.health" className="hover:text-fg">support@caresync.health</a>
              </li>
            </ul>
            <a
              href="tel:999"
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[12px] font-semibold text-rose-700 transition hover:bg-rose-500/15 dark:text-rose-300"
            >
              Emergency? Call 999
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="mt-10 rounded-2xl border border-line bg-bg p-4 text-[12px] leading-relaxed text-muted">
          <strong className="font-semibold text-fg">Health disclaimer:</strong> CareSync is a booking and
          coordination platform, not a medical provider. Information on this site, including AI-assisted triage
          guidance, is for general education only and does not replace professional medical advice, diagnosis or
          treatment. Always consult a qualified specialist about your condition. In an emergency, call 999 or visit
          the nearest emergency department immediately.
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-line pt-6 text-[12px] text-muted sm:flex-row">
          <p>© {new Date().getFullYear()} CareSync Health Technologies Ltd. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/about" className="hover:text-fg">Clinical standards</Link>
            <Link href="/contact" className="hover:text-fg">Privacy & support</Link>
            <span className="hidden sm:inline">Made for better care in Bangladesh</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h3 className="text-[13px] font-bold uppercase tracking-wider text-fg">{title}</h3>
      <ul className="mt-4 space-y-2.5 text-sm text-muted">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="transition hover:text-primary-strong dark:hover:text-primary">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
