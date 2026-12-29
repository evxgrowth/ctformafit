"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { sendInternal } from "@/lib/client-track";

/** Barra fixa no celular: aparece depois do topo e some quando o formulário está na tela. */
export function StickyCta() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const form = document.getElementById("lista");
    let formVisible = false;
    const update = () => setShow(window.scrollY > window.innerHeight * 0.7 && !formVisible);
    const io = form
      ? new IntersectionObserver(([e]) => {
          formVisible = e.isIntersecting;
          update();
        })
      : null;
    if (form && io) io.observe(form);
    window.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", update);
      io?.disconnect();
    };
  }, []);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          exit={{ y: "110%" }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/90 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
        >
          <a href="#lista" onClick={() => sendInternal("cta_click", { label: "Moinho: barra fixa" })} className="btn btn-primary w-full">
            Entrar na lista VIP
          </a>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
