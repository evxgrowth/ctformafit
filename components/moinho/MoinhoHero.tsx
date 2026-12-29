"use client";

import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { MOINHO, MOINHO_IMG } from "@/lib/moinho";
import { Icon } from "../landing/icons";
import { TrackLink } from "./TrackLink";

const ease = [0.16, 1, 0.3, 1] as const;

export function MoinhoHero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["0%", "14%"]);

  const up = (d: number) => ({
    initial: reduce ? false : { opacity: 0, y: 36 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 1, delay: d, ease },
  });
  const line = (d: number) => ({
    initial: reduce ? false : { y: "105%" },
    animate: { y: "0%" },
    transition: { duration: 1.1, delay: d, ease },
  });

  return (
    <section id="topo" ref={ref} className="grain relative overflow-hidden bg-ink">
      {/* Celular: foto de fundo inteira com degradê; computador: foto em moldura à direita */}
      <motion.div className="absolute inset-0 lg:hidden" style={{ y: imgY }}>
        <Image
          src={MOINHO_IMG.hero}
          alt="Professor da Forma Fit acompanhando uma aluna no treino de musculação"
          fill
          priority
          sizes="(min-width: 1024px) 1px, 100vw"
          className="object-cover object-[50%_25%]"
        />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/10 lg:hidden" />

      <div className="relative z-10 mx-auto grid min-h-[100svh] w-full max-w-7xl items-end gap-10 px-4 pb-14 pt-28 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:pb-20 lg:pt-32">
        <div>
          <motion.p {...up(0.05)} className="eyebrow mb-5 flex items-center gap-3 text-orange">
            <span className="h-[2px] w-8 shrink-0 bg-orange" />
            Nova unidade · <span className="hidden sm:inline">{MOINHO.district} · </span>
            {MOINHO.city}/{MOINHO.state}
          </motion.p>

          <h1 className="display text-[clamp(3.2rem,13vw,5.6rem)] text-white lg:text-[clamp(4.6rem,6.6vw,6.6rem)]">
            <span className="block overflow-hidden pb-[0.04em]">
              <motion.span className="block" {...line(0.15)}>
                Algo grande
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-[0.04em]">
              <motion.span className="block" {...line(0.25)}>
                está chegando
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-[0.06em]">
              <motion.span className="block text-orange" {...line(0.37)}>
                em Extremoz.
              </motion.span>
            </span>
          </h1>

          <motion.p {...up(0.6)} className="mt-6 max-w-xl text-lg leading-relaxed text-bone/85 sm:text-xl">
            O mesmo padrão de treino que a família Forma Fit já conhece, agora pertinho da sua casa. A inauguração é em {MOINHO.opening}, e as
            primeiras matrículas terão condição de <strong className="font-semibold text-white">cliente fundador</strong>.
          </motion.p>

          <motion.div {...up(0.75)} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <TrackLink href="#lista" label="Moinho: hero lista VIP" className="btn btn-primary">
              Quero ser cliente fundador
              <span className="btn-arrow" aria-hidden>
                →
              </span>
            </TrackLink>
            <TrackLink href={MOINHO.instagram} label="Moinho: hero Instagram" external className="btn btn-ghost">
              <Icon.instagram className="h-5 w-5" />
              Seguir {MOINHO.instagramHandle}
            </TrackLink>
          </motion.div>

          <motion.ul {...up(0.9)} className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-bone/80">
            <li className="flex items-center gap-2">
              <Icon.bolt className="h-5 w-5 text-orange" /> Inauguração em fevereiro
            </li>
            <li className="flex items-center gap-2">
              <Icon.star className="h-5 w-5 text-orange" /> Vagas de fundador limitadas
            </li>
            <li className="flex items-center gap-2">
              <Icon.pin className="h-5 w-5 text-orange" /> {MOINHO.district}, {MOINHO.city}
            </li>
          </motion.ul>
        </div>

        <motion.div
          className="relative hidden lg:block"
          initial={reduce ? false : { opacity: 0, x: 60 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1.2, delay: 0.3, ease }}
        >
          <div aria-hidden className="absolute -inset-4 translate-x-6 translate-y-6 bg-orange/90 cut-card" />
          <div className="cut-card relative aspect-[4/5] overflow-hidden">
            <motion.div className="absolute inset-[-6%_0]" style={{ y: imgY }}>
              <Image
                src={MOINHO_IMG.hero}
                alt="Professor da Forma Fit acompanhando uma aluna no treino de musculação"
                fill
                priority
                sizes="(min-width: 1024px) 40vw, 1px"
                className="object-cover object-[50%_30%]"
              />
            </motion.div>
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink/85 to-transparent" />
            <p className="eyebrow absolute bottom-5 left-6 text-white/90">Vem aí · {MOINHO.opening}</p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
