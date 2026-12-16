"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Quote } from "lucide-react";
import { TESTIMONIALS, TRUST_METRICS } from "@/lib/content";
import { Avatar } from "@/components/ui";
import { StarRating } from "@/components/stars";

export function TrustSection() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % TESTIMONIALS.length), 6500);
    return () => clearInterval(timer);
  }, [paused]);

  const active = TESTIMONIALS[index];

  return (
    <section className="section bg-surface-2/60">
      <div className="container-page">
        {/* Metrics banner */}
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#072a33] via-[#0a3f45] to-[#0d5a52] px-6 py-10 text-white shadow-[0_40px_80px_-40px_rgba(7,42,51,0.8)] sm:px-10 sm:py-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 dot-grid opacity-[0.18]" />

          <div className="relative">
            <div className="max-w-2xl">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-200/80">Trusted across Bangladesh</span>
              <h2 className="mt-2 text-2xl font-bold sm:text-[2rem] sm:leading-tight">
                Real appointments. Real specialists. Measurable trust.
              </h2>
            </div>

            <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {TRUST_METRICS.map((metric, i) => (
                <motion.div
                  key={metric.label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.5, delay: i * 0.08 }}
                  className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm"
                >
                  <p className="text-3xl font-extrabold tracking-tight text-white sm:text-[2.1rem]">{metric.value}</p>
                  <p className="mt-1 text-sm font-semibold text-emerald-100">{metric.label}</p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-white/60">{metric.detail}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* Testimonial slider */}
        <div
          className="mt-10"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary-strong dark:text-primary">Patient stories</span>
              <h3 className="mt-1.5 text-2xl font-bold text-fg">What patients say after their visit</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIndex((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
                aria-label="Previous testimonial"
                className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-fg transition hover:border-primary/40 hover:text-primary"
              >
                <ChevronLeft className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
              </button>
              <button
                onClick={() => setIndex((i) => (i + 1) % TESTIMONIALS.length)}
                aria-label="Next testimonial"
                className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-fg transition hover:border-primary/40 hover:text-primary"
              >
                <ChevronRight className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
              </button>
            </div>
          </div>

          <div className="card relative mt-5 min-h-[260px] overflow-hidden p-6 sm:min-h-[230px] sm:p-9">
            <Quote className="absolute right-7 top-6 h-16 w-16 text-primary/10" />
            <AnimatePresence mode="wait">
              <motion.figure
                key={index}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.35 }}
                className="relative"
              >
                <StarRating value={active.rating} size={16} />
                <blockquote className="mt-4 max-w-3xl text-[16px] leading-relaxed text-fg sm:text-[18px]">
                  &ldquo;{active.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 flex items-center gap-3">
                  <Avatar src={active.image} name={active.name} size={44} />
                  <div>
                    <p className="text-sm font-bold text-fg">{active.name}</p>
                    <p className="text-[12.5px] text-muted">{active.role}</p>
                  </div>
                </figcaption>
              </motion.figure>
            </AnimatePresence>

            <div className="mt-6 flex items-center gap-1.5 sm:absolute sm:bottom-8 sm:right-9 sm:mt-0">
              {TESTIMONIALS.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setIndex(i)}
                  aria-label={`Go to testimonial ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${i === index ? "w-7 bg-primary" : "w-2.5 bg-line hover:bg-muted/50"}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
