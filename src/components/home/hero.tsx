"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";
import { Avatar, Button } from "@/components/ui";
import { StarRating } from "@/components/stars";

const QUICK_LINKS = [
  { label: "Cardiology", href: "/doctors?department=Cardiology" },
  { label: "Pediatrics", href: "/doctors?department=Pediatrics" },
  { label: "Dermatology", href: "/doctors?department=Dermatology" },
  { label: "Dhaka", href: "/doctors?location=Dhaka" },
  { label: "Neurology", href: "/doctors?department=Neurology" },
];

const SCHEDULE = [
  { name: "Dr. Ayesha Rahman", meta: "Cardiology · In-Person", time: "10:30 AM", image: "https://randomuser.me/api/portraits/women/44.jpg" },
  { name: "Dr. Imran Hossain", meta: "Neurology · Online", time: "11:00 AM", image: "https://randomuser.me/api/portraits/men/32.jpg" },
  { name: "Dr. Nusrat Jahan", meta: "Pediatrics · Online", time: "5:30 PM", image: "https://randomuser.me/api/portraits/women/68.jpg" },
];

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

export function Hero() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/doctors?search=${encodeURIComponent(q)}` : "/doctors");
  }

  return (
    <section className="mesh-hero relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-70" />
      <div className="container-page relative grid items-center gap-12 pb-16 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:pb-24 lg:pt-20">
        <div>
          <motion.div variants={fadeUp} initial="hidden" animate="show" custom={0}>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-soft px-3.5 py-1.5 text-[12px] font-bold text-primary-strong dark:text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              BMDC-verified specialists · Guaranteed slots
            </span>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={1}
            className="mt-5 text-[2.15rem] font-extrabold leading-[1.08] tracking-tight text-fg sm:text-5xl lg:text-[3.45rem]"
          >
            Find the right specialist.{" "}
            <span className="text-gradient">Book a time that&apos;s truly yours.</span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={2}
            className="mt-5 max-w-xl text-[15.5px] leading-relaxed text-muted sm:text-base"
          >
            CareSync connects you with verified doctors across Bangladesh for in-person and online
            consultations — with locked appointment slots, secure payments, digital prescriptions and
            an AI assistant that helps you choose the right department.
          </motion.p>

          <motion.form
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={3}
            onSubmit={onSearch}
            className="mt-7 flex flex-col gap-2 rounded-2xl border border-line bg-surface p-2 shadow-[0_20px_50px_-28px_rgba(10,31,46,0.45)] sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center gap-2.5 px-2.5">
              <Search className="h-4.5 w-4.5 shrink-0 text-muted" style={{ width: 18, height: 18 }} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search specialty, doctor or city — e.g. Cardiologist in Dhaka"
                aria-label="Search for a specialist, specialty or city"
                className="h-11 w-full bg-transparent text-sm text-fg outline-none placeholder:text-muted/70"
              />
            </div>
            <Button type="submit" size="md" className="sm:px-6">
              <Search className="h-4 w-4" /> Search specialists
            </Button>
          </motion.form>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={4}
            className="mt-4 flex flex-wrap items-center gap-2"
          >
            <span className="text-[12px] font-semibold text-muted">Popular:</span>
            {QUICK_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="rounded-full border border-line bg-surface/70 px-3 py-1 text-[12px] font-semibold text-muted transition hover:border-primary/40 hover:text-primary-strong dark:hover:text-primary"
              >
                {link.label}
              </Link>
            ))}
          </motion.div>

          <motion.div
            variants={fadeUp}
            initial="hidden"
            animate="show"
            custom={5}
            className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2.5">
                {["women/21", "men/29", "women/36"].map((p) => (
                  <Avatar key={p} src={`https://randomuser.me/api/portraits/${p}.jpg`} name={p} size={34} ring />
                ))}
              </div>
              <div>
                <StarRating value={4.9} size={13} />
                <p className="text-[12px] font-medium text-muted">
                  Loved by <strong className="font-bold text-fg">12,000+</strong> patients
                </p>
              </div>
            </div>
            <Link
              href="/ai-assistant"
              className="inline-flex items-center gap-2 text-[13px] font-bold text-primary-strong transition hover:gap-2.5 dark:text-primary"
            >
              <Sparkles className="h-4 w-4" />
              Not sure who to see? Ask our AI Assistant
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </motion.div>
        </div>

        {/* Visual composition */}
        <div className="relative mx-auto h-[440px] w-full max-w-[520px] sm:h-[470px]">
          <div className="absolute inset-8 rounded-[3rem] bg-gradient-to-br from-teal-400/35 via-emerald-300/25 to-sky-300/25 blur-3xl" />

          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-1/2 top-1/2 w-[86%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[1.75rem] border border-white/15 bg-gradient-to-br from-[#0a3634] via-[#0c544d] to-[#0e7a70] p-4 text-white shadow-[0_40px_80px_-30px_rgba(8,54,52,0.7)] sm:p-5"
          >
            <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-emerald-300/25 blur-2xl" />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200/80">Upcoming consultations</p>
                <p className="mt-1 text-[15px] font-bold">Tuesday, 16 December</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-100">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> Live schedule
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {SCHEDULE.map((item) => (
                <div key={item.name} className="flex items-center gap-3 rounded-2xl bg-white/10 p-2.5 backdrop-blur-sm">
                  <Avatar src={item.image} name={item.name} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold">{item.name}</p>
                    <p className="truncate text-[11.5px] text-emerald-100/80">{item.meta}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[12px] font-bold">{item.time}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-200">
                      <CheckCircle2 className="h-3 w-3" /> Confirmed
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/10 bg-black/15 px-3.5 py-2.5 text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 text-emerald-100">
                <CalendarCheck className="h-3.5 w-3.5" /> Slot locked at checkout
              </span>
              <span className="font-semibold text-white">100% guaranteed</span>
            </div>
          </motion.div>

          {/* Floating doctor card */}
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
            className="absolute -top-1 right-0 w-[205px] rounded-2xl border border-line bg-surface p-3 shadow-[0_24px_50px_-24px_rgba(10,31,46,0.5)] sm:w-[225px] sm:p-3.5"
          >
            <div className="flex items-center gap-2.5">
              <div className="relative">
                <Avatar src="https://randomuser.me/api/portraits/women/44.jpg" name="Dr. Ayesha Rahman" size={42} />
                <span className="absolute -bottom-1 -right-1 grid h-4.5 w-4.5 place-items-center rounded-full bg-primary text-white ring-2 ring-surface" style={{ width: 18, height: 18 }}>
                  <BadgeCheck className="h-3 w-3" />
                </span>
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-fg">Dr. Ayesha Rahman</p>
                <p className="truncate text-[11px] text-muted">Interventional Cardiology</p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11.5px]">
              <StarRating value={4.9} size={12} showValue />
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-strong dark:text-primary">৳1,200</span>
            </div>
          </motion.div>

          {/* Floating payment card */}
          <motion.div
            animate={{ y: [0, 9, 0] }}
            transition={{ repeat: Infinity, duration: 7, ease: "easeInOut", delay: 0.6 }}
            className="absolute -bottom-1 left-0 w-[215px] rounded-2xl border border-line bg-surface p-3.5 shadow-[0_24px_50px_-24px_rgba(10,31,46,0.5)] sm:w-[235px]"
          >
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                <CreditCard className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold text-fg">Payment successful</p>
                <p className="truncate text-[11px] text-muted">Ref CS-7F3K2A · SSLCommerz</p>
              </div>
              <span className="ml-auto text-[13px] font-extrabold text-fg">৳1,200</span>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[10.5px] font-semibold text-muted">
              <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-primary" /> Encrypted checkout</span>
              <span className="inline-flex items-center gap-1"><Video className="h-3 w-3 text-primary" /> Receipt ready</span>
            </div>
          </motion.div>

          {/* Floating satisfaction chip */}
          <motion.div
            animate={{ y: [0, -7, 0] }}
            transition={{ repeat: Infinity, duration: 5.5, ease: "easeInOut", delay: 0.3 }}
            className="absolute bottom-[72px] right-0 hidden items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2 shadow-[0_18px_40px_-22px_rgba(10,31,46,0.5)] sm:flex"
          >
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-400/15 text-amber-500">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-extrabold leading-none text-fg">98.4%</p>
              <p className="mt-1 text-[10.5px] font-medium text-muted">patient satisfaction</p>
            </div>
          </motion.div>

          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ repeat: Infinity, duration: 6.5, ease: "easeInOut", delay: 0.9 }}
            className="absolute left-1 top-[36%] hidden items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-fg shadow-md md:inline-flex"
          >
            <MapPin className="h-3.5 w-3.5 text-primary" /> 64 cities covered
          </motion.div>
        </div>
      </div>
    </section>
  );
}
