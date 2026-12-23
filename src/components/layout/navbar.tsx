"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarClock,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, Badge } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { useAuth } from "@/components/providers/auth-provider";
import { cn } from "@/lib/utils";
import { resolveClientApiUrl } from "@/lib/remote-mode";
import type { Role } from "@/types";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/doctors", label: "Find Specialists" },
  { href: "/departments", label: "Clinics & Departments" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/ai-assistant", label: "AI Health Assistant" },
];

const DASHBOARD_BY_ROLE: Record<Role, string> = {
  patient: "/dashboard/patient",
  operator: "/dashboard/operator",
  admin: "/dashboard/admin",
};

const QUEUE_BY_ROLE: Record<Role, { href: string; label: string }> = {
  patient: { href: "/dashboard/patient?tab=appointments", label: "My Appointments" },
  operator: { href: "/dashboard/operator?tab=queue", label: "Schedule Queue" },
  admin: { href: "/dashboard/admin?tab=transactions", label: "Transactions" },
};

const ROLE_LABEL: Record<Role, string> = {
  patient: "Patient",
  operator: "Specialist",
  admin: "Admin",
};

const ROLE_TONE: Record<Role, string> = {
  patient: "bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:text-sky-300",
  operator: "bg-primary-soft text-primary-strong ring-primary/25 dark:text-primary",
  admin: "bg-violet-500/12 text-violet-700 ring-violet-500/25 dark:text-violet-300",
};

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, setUser } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function logout() {
    setSigningOut(true);
    try {
      await fetch(resolveClientApiUrl("/api/auth/logout"), { method: "POST" });
      setUser(null);
      toast.success("You have been signed out securely.");
      router.push("/");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
      setMenuOpen(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 glass">
      <div className="container-page flex h-[68px] items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative rounded-lg px-3 py-2 text-[13.5px] font-semibold transition",
                  active ? "text-primary-strong dark:text-primary" : "text-muted hover:text-fg"
                )}
              >
                {link.label}
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-x-2.5 -bottom-[1px] h-[2px] rounded-full bg-primary"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>

          {loading ? (
            <div className="skeleton h-9 w-28 rounded-xl" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 transition hover:border-primary/40"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Avatar src={user.image} name={user.name} size={32} />
                <span className="hidden max-w-[110px] truncate text-[13px] font-semibold text-fg sm:block">
                  {user.name}
                </span>
                <ChevronDown className={cn("h-3.5 w-3.5 text-muted transition", menuOpen && "rotate-180")} />
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    role="menu"
                    className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl"
                  >
                    <div className="border-b border-line px-4 py-3">
                      <p className="truncate text-sm font-bold text-fg">{user.name}</p>
                      <p className="truncate text-[12px] text-muted">{user.email}</p>
                      <div className="mt-2">
                        <Badge tone={ROLE_TONE[user.role]}>{ROLE_LABEL[user.role]}</Badge>
                      </div>
                    </div>
                    <div className="p-1.5">
                      <MenuLink href={DASHBOARD_BY_ROLE[user.role]} icon={<LayoutDashboard className="h-4 w-4" />}>
                        Dashboard
                      </MenuLink>
                      <MenuLink href={QUEUE_BY_ROLE[user.role].href} icon={<CalendarClock className="h-4 w-4" />}>
                        {QUEUE_BY_ROLE[user.role].label}
                      </MenuLink>
                      <MenuLink href="/profile" icon={<Settings className="h-4 w-4" />}>
                        Profile settings
                      </MenuLink>
                      {user.role === "patient" && (
                        <MenuLink href="/ai-assistant" icon={<Sparkles className="h-4 w-4" />}>
                          AI Health Assistant
                        </MenuLink>
                      )}
                    </div>
                    <div className="border-t border-line p-1.5">
                      <button
                        onClick={logout}
                        disabled={signingOut}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold text-rose-600 transition hover:bg-rose-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        {signingOut ? "Signing out…" : "Logout"}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className={buttonClass("ghost", "sm")}>
                Login
              </Link>
              <Link href="/register" className={buttonClass("primary", "sm")}>
                Register
              </Link>
            </div>
          )}

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-fg lg:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-line bg-surface lg:hidden"
          >
            <div className="container-page space-y-1 py-4">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "block rounded-lg px-3 py-2.5 text-sm font-semibold",
                    pathname === link.href ? "bg-primary-soft text-primary-strong dark:text-primary" : "text-fg hover:bg-surface-2"
                  )}
                >
                  {link.label}
                </Link>
              ))}
              <div className="my-3 h-px bg-line" />
              {user ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 px-3 pb-2">
                    <Avatar src={user.image} name={user.name} size={34} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-fg">{user.name}</p>
                      <p className="text-[11px] text-muted">{ROLE_LABEL[user.role]}</p>
                    </div>
                  </div>
                  <Link href={DASHBOARD_BY_ROLE[user.role]} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-fg hover:bg-surface-2">
                    Dashboard
                  </Link>
                  <Link href="/profile" className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-fg hover:bg-surface-2">
                    Profile settings
                  </Link>
                  <button
                    onClick={logout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-500/10"
                  >
                    <LogOut className="h-4 w-4" /> Logout
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link href="/login" className={buttonClass("secondary", "md")}>
                    Login
                  </Link>
                  <Link href="/register" className={buttonClass("primary", "md")}>
                    Register
                  </Link>
                </div>
              )}
              <div className="flex items-center justify-between px-3 pt-3">
                <span className="text-xs font-semibold text-muted">Appearance</span>
                <ThemeToggle />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      role="menuitem"
      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold text-fg transition hover:bg-surface-2"
    >
      <span className="text-muted">{icon}</span>
      {children}
    </Link>
  );
}
