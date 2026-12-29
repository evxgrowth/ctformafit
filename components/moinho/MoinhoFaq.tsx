"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { MOINHO_FAQ } from "@/lib/moinho";

export function MoinhoFaq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="divide-y divide-white/10 border-y border-white/10">
      {MOINHO_FAQ.map((f, i) => {
        const isOpen = open === i;
        return (
          <li key={f.q}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              aria-controls={`faq-moinho-${i}`}
              className="flex w-full items-center justify-between gap-6 py-6 text-left"
            >
              <span className="font-display text-2xl font-bold uppercase italic text-white sm:text-[1.7rem]">{f.q}</span>
              <span
                aria-hidden
                className={`grid h-10 w-10 shrink-0 place-items-center border text-xl transition ${
                  isOpen ? "border-orange bg-orange text-black" : "border-white/25 text-white"
                }`}
              >
                <span className={`block transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`}>+</span>
              </span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={`faq-moinho-${i}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  className="overflow-hidden"
                >
                  <p className="max-w-3xl pb-6 text-lg leading-relaxed text-bone/75">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
