"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, HelpCircle } from "lucide-react";
import { FAQS } from "@/lib/content";
import { cn } from "@/lib/utils";

export function FaqAccordion({ items = FAQS }: { items?: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {items.map((item, index) => {
        const active = open === index;
        return (
          <div key={item.q} className={cn("card overflow-hidden transition", active && "border-primary/35")}>
            <button
              type="button"
              onClick={() => setOpen(active ? null : index)}
              aria-expanded={active}
              className="flex w-full items-center gap-3 px-5 py-4 text-left"
            >
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg transition", active ? "bg-primary text-primary-fg" : "bg-primary-soft text-primary-strong dark:text-primary")}>
                <HelpCircle className="h-4 w-4" />
              </span>
              <span className="flex-1 text-[14.5px] font-bold text-fg">{item.q}</span>
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted transition-transform", active && "rotate-180")} />
            </button>
            <AnimatePresence initial={false}>
              {active && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden"
                >
                  <p className="px-5 pb-5 pl-16 text-[13.5px] leading-relaxed text-muted">{item.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
