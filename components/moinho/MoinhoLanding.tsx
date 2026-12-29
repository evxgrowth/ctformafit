import Image from "next/image";
import Link from "next/link";
import { MOINHO, MOINHO_FAQ, MOINHO_IMG, MOINHO_PERKS, MOINHO_VIP_GETS } from "@/lib/moinho";
import { SITE } from "@/lib/site";
import { Icon } from "../landing/icons";
import { Marquee, ParallaxImage, Reveal } from "../landing/motion";
import { MoinhoHero } from "./MoinhoHero";
import { MoinhoFaq } from "./MoinhoFaq";
import { StickyCta } from "./StickyCta";
import { TrackLink } from "./TrackLink";
import { VipForm } from "./VipForm";

function JsonLd() {
  const url = `${SITE.url}${MOINHO.path}`;
  const gym = {
    "@context": "https://schema.org",
    "@type": "ExerciseGym",
    "@id": `${url}#gym`,
    name: MOINHO.name,
    alternateName: ["Forma Fit Moinho dos Ventos", "Forma Fit Moinho", "Forma Fit Extremoz"],
    description: `Nova unidade da Forma Fit no ${MOINHO.district}, em ${MOINHO.city}/${MOINHO.state}. Musculação completa com professores do seu lado. Inauguração em ${MOINHO.opening}.`,
    url,
    image: [`${SITE.url}${MOINHO_IMG.og}`],
    logo: `${SITE.url}${MOINHO_IMG.logo}`,
    sameAs: [MOINHO.instagram],
    address: { "@type": "PostalAddress", addressLocality: MOINHO.city, addressRegion: MOINHO.state, addressCountry: "BR" },
    areaServed: [MOINHO.district, MOINHO.city, "Grande Natal"],
    parentOrganization: { "@type": "Organization", name: SITE.name, url: SITE.url },
  };
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: MOINHO_FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(gym) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }} />
    </>
  );
}

function Header() {
  return (
    <header className="absolute inset-x-0 top-0 z-30">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <a href="#topo" aria-label={`${MOINHO.name}, início`} className="block">
          <Image src={MOINHO_IMG.logo} alt={`Logo ${MOINHO.name}`} width={600} height={480} priority className="h-14 w-auto sm:h-16" />
        </a>
        <div className="flex items-center gap-2">
          <TrackLink
            href={MOINHO.instagram}
            label="Moinho: topo Instagram"
            external
            className="grid h-11 w-11 place-items-center border border-white/20 text-white transition hover:border-orange hover:text-orange"
          >
            <Icon.instagram className="h-5 w-5" />
            <span className="sr-only">Instagram {MOINHO.instagramHandle}</span>
          </TrackLink>
          <TrackLink href="#lista" label="Moinho: topo lista VIP" className="btn btn-primary hidden min-h-11 px-5 py-2 text-base sm:inline-flex">
            Lista VIP
          </TrackLink>
        </div>
      </div>
    </header>
  );
}

const TICKER = ["Vem aí", MOINHO.name, "Cliente fundador", `${MOINHO.district}`, "Inauguração em fevereiro", "Lista VIP"];

export function MoinhoLanding({ hasGroup }: { hasGroup: boolean }) {
  return (
    <>
      <JsonLd />
      <Header />
      <main>
        <MoinhoHero />

        <div className="relative z-10 -rotate-1 bg-orange py-4 text-black">
          <Marquee items={TICKER} speed={30} itemClassName="font-display text-2xl font-black uppercase italic sm:text-3xl" />
        </div>

        {/* O que vem por aí */}
        <section className="relative bg-ink py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-end">
              <div>
                <Reveal as="p" className="eyebrow text-orange">
                  O que vem por aí
                </Reveal>
                <Reveal delay={0.08}>
                  <h2 className="display mt-4 text-[clamp(2.8rem,8vw,6rem)] text-white">
                    Sem trânsito.
                    <br />
                    Sem desculpa.
                    <br />
                    <span className="text-orange">Perto de casa.</span>
                  </h2>
                </Reveal>
                <Reveal delay={0.16}>
                  <p className="mt-6 max-w-lg text-lg leading-relaxed text-bone/75">
                    A Forma Fit vai estar no seu bairro. Nada de atravessar a cidade pra treinar: a estrutura e o acompanhamento que fizeram a fama
                    da família FF chegam ao {MOINHO.district}.
                  </p>
                </Reveal>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <ParallaxImage
                  src={MOINHO_IMG.professor}
                  alt="Professor da Forma Fit orientando a execução de uma aluna"
                  sizes="(min-width: 1024px) 26vw, 50vw"
                  className="aspect-[3/4]"
                  strength={30}
                />
                <ParallaxImage
                  src={MOINHO_IMG.puxada}
                  alt="Aluno treinando costas no aparelho de puxada"
                  sizes="(min-width: 1024px) 26vw, 50vw"
                  className="mt-10 aspect-[3/4]"
                  strength={45}
                />
              </div>
            </div>

            <ul className="mt-16 grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              {MOINHO_PERKS.map((p, i) => (
                <Reveal as="li" key={p.n} delay={i * 0.08} className="group relative bg-ink p-7 transition hover:bg-panel">
                  <span className="font-display text-5xl font-black italic text-orange/90">{p.n}</span>
                  <h3 className="mt-4 font-display text-3xl font-extrabold uppercase italic leading-none text-white">{p.title}</h3>
                  <p className="mt-3 leading-relaxed text-bone/70">{p.text}</p>
                  <span aria-hidden className="absolute bottom-0 left-0 h-[3px] w-0 bg-orange transition-all duration-500 group-hover:w-full" />
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* Cliente fundador */}
        <section className="slant-top relative overflow-hidden bg-orange py-24 text-black sm:py-32">
          <div aria-hidden className="pointer-events-none absolute -right-10 top-10 select-none font-display text-[22vw] font-black uppercase italic leading-none text-black/[0.07]">
            FF
          </div>
          <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:items-center">
            <div>
              <Reveal as="p" className="eyebrow">
                1º lote · vagas limitadas
              </Reveal>
              <Reveal delay={0.08}>
                <h2 className="display mt-4 text-[clamp(3rem,9vw,6.8rem)]">
                  Seja cliente
                  <br />
                  fundador.
                </h2>
              </Reveal>
              <Reveal delay={0.16}>
                <p className="mt-6 max-w-lg text-xl font-medium leading-relaxed text-black/80">
                  Fazer parte da {MOINHO.name} desde o primeiro dia. As primeiras matrículas terão uma condição que não vai se repetir, e quem
                  está na lista VIP fica sabendo antes.
                </p>
              </Reveal>
              <Reveal delay={0.24}>
                <a href="#lista" className="btn btn-dark mt-8">
                  Quero minha vaga de fundador
                  <span className="btn-arrow" aria-hidden>
                    →
                  </span>
                </a>
              </Reveal>
            </div>
            <Reveal delay={0.1} className="cut-card bg-ink p-7 text-bone sm:p-10">
              <p className="eyebrow text-orange">Quem está na lista VIP recebe primeiro</p>
              <ul className="mt-6 space-y-4">
                {MOINHO_VIP_GETS.map((t) => (
                  <li key={t} className="flex items-start gap-4">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center bg-orange text-black">
                      <Icon.check className="h-5 w-5" />
                    </span>
                    <span className="text-lg leading-snug">{t}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>

        {/* Padrão Forma Fit (fotos da Jardins) */}
        <section className="bg-ink py-24 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <Reveal as="p" className="eyebrow text-orange">
                  Padrão Forma Fit
                </Reveal>
                <Reveal delay={0.08}>
                  <h2 className="display mt-4 text-[clamp(2.6rem,7vw,5.2rem)] text-white">
                    Aqui ninguém
                    <br />
                    treina <span className="text-orange">perdido.</span>
                  </h2>
                </Reveal>
              </div>
              <Reveal delay={0.12}>
                <p className="max-w-sm text-bone/60">
                  Fotos da Forma Fit Jardins, no Natal Moda Shopping. É esse o padrão de treino e de acompanhamento que chega a {MOINHO.city}.
                </p>
              </Reveal>
            </div>
            <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {[
                { src: MOINHO_IMG.leg, alt: "Aluna treinando pernas no leg press", cls: "" },
                { src: MOINHO_IMG.hack, alt: "Aluna no agachamento hack com professor por perto", cls: "lg:mt-12" },
                { src: MOINHO_IMG.cardio, alt: "Aluno caminhando na esteira da área de cardio", cls: "" },
                { src: MOINHO_IMG.remada, alt: "Aluno treinando costas na remada", cls: "lg:mt-12" },
              ].map((p, i) => (
                <ParallaxImage key={p.src} src={p.src} alt={p.alt} sizes="(min-width: 1024px) 25vw, 50vw" className={`aspect-[3/4] ${p.cls}`} strength={20 + i * 8} />
              ))}
            </div>
          </div>
        </section>

        {/* Lista VIP */}
        <section id="lista" className="relative scroll-mt-6 overflow-hidden border-t border-white/10 bg-coal py-24 sm:py-32">
          <div aria-hidden className="grid-lines absolute inset-0 opacity-60" />
          <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_minmax(0,34rem)] lg:items-center">
            <div>
              <Reveal as="p" className="eyebrow text-orange">
                Lista VIP · {MOINHO.name}
              </Reveal>
              <Reveal delay={0.08}>
                <h2 className="display mt-4 text-[clamp(3rem,9vw,6.5rem)] text-white">
                  Quem está
                  <br />
                  na lista
                  <br />
                  <span className="text-orange">sabe primeiro.</span>
                </h2>
              </Reveal>
              <Reveal delay={0.16}>
                <p className="mt-6 max-w-md text-lg leading-relaxed text-bone/75">
                  As vagas de fundador são limitadas e vão primeiro pra quem está na lista. Leva 10 segundos.
                </p>
              </Reveal>
            </div>
            <Reveal delay={0.1}>
              <VipForm hasGroup={hasGroup} />
            </Reveal>
          </div>
        </section>

        {/* Dúvidas */}
        <section className="bg-ink py-24 sm:py-28">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <Reveal as="p" className="eyebrow text-orange">
              Dúvidas
            </Reveal>
            <Reveal delay={0.08}>
              <h2 className="display mb-10 mt-4 text-[clamp(2.6rem,7vw,4.8rem)] text-white">Perguntas frequentes</h2>
            </Reveal>
            <MoinhoFaq />
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-coal pb-28 pt-14 md:pb-14">
        <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-5">
            <Image src={MOINHO_IMG.logo} alt={`Logo ${MOINHO.name}`} width={600} height={480} className="h-16 w-auto" />
            <div className="text-sm text-bone/60">
              <p className="font-display text-xl font-bold uppercase italic text-white">{MOINHO.name}</p>
              <p>
                {MOINHO.district}, {MOINHO.city}/{MOINHO.state} · inauguração em {MOINHO.opening}
              </p>
            </div>
          </div>
          <nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-bone/60" aria-label="Rodapé">
            <TrackLink href={MOINHO.instagram} label="Moinho: rodapé Instagram" external className="flex items-center gap-2 hover:text-orange">
              <Icon.instagram className="h-4 w-4" /> {MOINHO.instagramHandle}
            </TrackLink>
            <Link href="/" className="hover:text-orange">
              Forma Fit Jardins
            </Link>
            <Link href="/privacidade" className="hover:text-orange">
              Privacidade
            </Link>
          </nav>
        </div>
      </footer>
      <StickyCta />
    </>
  );
}
