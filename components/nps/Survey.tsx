"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CHURN,
  CHURN_REASONS,
  EMPTY_ANSWERS,
  FREQUENCY,
  GOAL,
  GROUPS,
  NA,
  PROF_NONE,
  RATING_EMOJI,
  RATING_LABELS,
  TENURE,
  TRAINING_TIME,
  npsBand,
  type AttributeGroup,
  type NpsAnswers,
  type Option,
} from "@/lib/nps";

type Step =
  | { id: "intro"; kind: "intro" }
  | { id: "nps"; kind: "nps" }
  | { id: "nps_reason" | "golden"; kind: "text" }
  | { id: "tenure" | "frequency" | "training_time" | "goal" | "professor" | "churn_risk"; kind: "choice"; options: Option[] }
  | { id: "churn_reasons"; kind: "multi" }
  | { id: string; kind: "grid"; group: AttributeGroup }
  | { id: "contact"; kind: "contact" };

type Saved = { id: string; step: string; answers: NpsAnswers };

const LS = "ctf_nps_v1";
const ease = [0.16, 1, 0.3, 1] as const;

const npsColor = (n: number) => (n <= 6 ? "bg-red-500/90" : n <= 8 ? "bg-amber-400" : "bg-emerald-500");
const ratingColor = ["bg-red-500", "bg-orange-500", "bg-amber-400", "bg-lime-400", "bg-emerald-500"];

export function Survey({
  professors,
  googleReviewUrl,
  instagramUrl,
  source,
  test,
}: {
  professors: string[];
  googleReviewUrl: string;
  instagramUrl: string;
  source: string;
  test: boolean;
}) {
  const [answers, setAnswers] = useState<NpsAnswers>(EMPTY_ANSWERS);
  const [stepId, setStepId] = useState<string>("intro");
  const [responseId, setResponseId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [dir, setDir] = useState(1);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const steps = useMemo<Step[]>(() => {
    const s: Step[] = [
      { id: "intro", kind: "intro" },
      { id: "nps", kind: "nps" },
      { id: "nps_reason", kind: "text" },
      { id: "tenure", kind: "choice", options: TENURE },
      { id: "frequency", kind: "choice", options: FREQUENCY },
      { id: "training_time", kind: "choice", options: TRAINING_TIME },
      { id: "goal", kind: "choice", options: GOAL },
    ];
    if (professors.length)
      s.push({ id: "professor", kind: "choice", options: [...professors.map((p) => ({ value: p, label: p })), { value: PROF_NONE, label: "Varia / não sei o nome" }] });
    for (const g of GROUPS) s.push({ id: `grid_${g.key}`, kind: "grid", group: g });
    s.push({ id: "churn_risk", kind: "choice", options: CHURN });
    if (answers.churn_risk === "talvez" || answers.churn_risk === "sim") s.push({ id: "churn_reasons", kind: "multi" });
    s.push({ id: "golden", kind: "text" }, { id: "contact", kind: "contact" });
    return s;
  }, [professors, answers.churn_risk]);

  const index = Math.max(0, steps.findIndex((s) => s.id === stepId));
  const step = steps[index];

  // Retoma uma pesquisa começada (mesmo aparelho, menos de 24h) ou começa do zero.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = localStorage.getItem(LS);
        if (raw) {
          const saved = JSON.parse(raw) as Saved;
          const r = await fetch("/api/nps", { method: "POST", body: JSON.stringify({ action: "status", id: saved.id }) });
          const j = await r.json().catch(() => null);
          if (alive && j?.ok && j.open) {
            setResponseId(saved.id);
            setAnswers({ ...EMPTY_ANSWERS, ...saved.answers, ratings: saved.answers?.ratings ?? {} });
            setStepId(saved.step || "nps");
          } else localStorage.removeItem(LS);
        }
      } catch {
        localStorage.removeItem(LS);
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !responseId || done) return;
    localStorage.setItem(LS, JSON.stringify({ id: responseId, step: stepId, answers } satisfies Saved));
  }, [ready, responseId, stepId, answers, done]);

  // Grava em fila (um pedido por vez), para um bloco nunca atropelar o outro.
  const save = useCallback(
    (patch: Partial<NpsAnswers>, complete = false) => {
      if (!responseId) return Promise.resolve(false);
      const run = async () => {
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            const r = await fetch("/api/nps", { method: "POST", body: JSON.stringify({ action: "save", id: responseId, patch, complete }) });
            if (r.ok || r.status === 409 || r.status === 400) return r.ok;
          } catch {}
          await new Promise((res) => setTimeout(res, 800 * (attempt + 1)));
        }
        return false;
      };
      const p = queue.current.then(run, run);
      queue.current = p;
      return p;
    },
    [responseId],
  );

  // Sempre a lista de passos mais nova (a resposta de "pensa em sair?" muda os passos seguintes).
  const nav = useRef({ steps, stepId });
  nav.current = { steps, stepId };
  const go = (delta: number) => {
    setDir(delta);
    const cur = nav.current;
    const i = Math.max(0, cur.steps.findIndex((s) => s.id === cur.stepId));
    const next = cur.steps[i + delta];
    if (next) setStepId(next.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      if (!responseId) {
        const r = await fetch("/api/nps", { method: "POST", body: JSON.stringify({ action: "start", source, test }) });
        const j = await r.json().catch(() => null);
        if (!j?.ok) {
          setError(r.status === 429 ? "Muitas pesquisas por aqui agora. Tenta de novo em alguns minutos." : "Não consegui abrir a pesquisa agora. Tenta de novo em instantes.");
          return;
        }
        setResponseId(j.id);
      }
      go(1);
    } finally {
      setBusy(false);
    }
  };

  const answerAndNext = (patch: Partial<NpsAnswers>, auto = true) => {
    const merged = { ...answers, ...patch, ratings: patch.ratings ? { ...answers.ratings, ...patch.ratings } : answers.ratings };
    setAnswers(merged);
    save(patch);
    if (auto) setTimeout(() => go(1), 230);
  };

  const finish = async (withContact: boolean) => {
    setBusy(true);
    const patch: Partial<NpsAnswers> = withContact
      ? { contact_name: answers.contact_name, contact_phone: answers.contact_phone }
      : { contact_name: null, contact_phone: null };
    await save(patch, true);
    localStorage.removeItem(LS);
    setBusy(false);
    setDone(true);
    window.scrollTo({ top: 0 });
  };

  if (!ready) return <Shell progress={0}><p className="text-center text-white/60">Carregando...</p></Shell>;

  if (done)
    return (
      <Shell progress={1}>
        <ThankYou promoter={answers.nps !== null && answers.nps >= 9} googleReviewUrl={googleReviewUrl} instagramUrl={instagramUrl} />
      </Shell>
    );

  const progress = index / (steps.length - 1);

  return (
    <Shell progress={progress} test={test}>
      <AnimatePresence mode="wait" custom={dir}>
        <motion.div
          key={step.id}
          custom={dir}
          initial={{ opacity: 0, x: dir * 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -40 }}
          transition={{ duration: 0.28, ease }}
        >
          {step.kind === "intro" && (
            <div className="text-center">
              <p className="eyebrow text-[#ff8a3d]">Pesquisa do aluno</p>
              <h1 className="display mt-3 text-[2.8rem] text-white sm:text-6xl">
                Sua opinião <span className="text-[#ff6a13]">treina</span> a gente
              </h1>
              <p className="mx-auto mt-5 max-w-sm text-[17px] leading-relaxed text-white/75">
                São uns 3 minutinhos. Sua resposta é anônima e cada detalhe vira melhoria aqui no CT.
              </p>
              <button onClick={start} disabled={busy} className="btn btn-primary mt-8 w-full max-w-xs justify-center disabled:opacity-60">
                {busy ? "Abrindo..." : "Bora começar"}
              </button>
              {error && <p className="mt-4 text-sm text-red-300" role="alert">{error}</p>}
            </div>
          )}

          {step.kind === "nps" && (
            <div>
              <Question n={index} total={steps.length - 1} title="De 0 a 10, quanto você indicaria o CT Forma Fit para um amigo ou familiar?" />
              <div className="mt-7 grid grid-cols-6 gap-2 sm:grid-cols-11">
                {Array.from({ length: 11 }, (_, n) => (
                  <button
                    key={n}
                    onClick={() => answerAndNext({ nps: n })}
                    aria-pressed={answers.nps === n}
                    className={`aspect-square font-display text-2xl font-black text-black transition active:scale-95 ${npsColor(n)} ${
                      answers.nps === n ? "ring-4 ring-white" : answers.nps === null ? "" : "opacity-55"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex justify-between text-xs text-white/55">
                <span>0 = de jeito nenhum</span>
                <span>10 = com certeza</span>
              </div>
              <Nav onBack={() => go(-1)} onNext={answers.nps === null ? undefined : () => go(1)} />
            </div>
          )}

          {step.kind === "text" && (
            <TextStep
              key={step.id}
              n={index}
              total={steps.length - 1}
              id={step.id}
              nps={answers.nps}
              initial={(step.id === "golden" ? answers.golden : answers.nps_reason) ?? ""}
              onBack={() => go(-1)}
              onNext={(v) => {
                answerAndNext(step.id === "golden" ? { golden: v || null } : { nps_reason: v || null }, false);
                go(1);
              }}
            />
          )}

          {step.kind === "choice" && (
            <div>
              <Question n={index} total={steps.length - 1} title={CHOICE_TITLES[step.id]} hint={step.id === "professor" ? "Quem mais te acompanha no seu horário." : undefined} />
              <div className="mt-6 grid gap-2.5">
                {step.options.map((o) => {
                  const sel = answers[step.id as keyof NpsAnswers] === o.value;
                  return (
                    <button
                      key={o.value}
                      onClick={() => answerAndNext({ [step.id]: o.value } as Partial<NpsAnswers>)}
                      aria-pressed={sel}
                      className={`flex items-center justify-between border px-4 py-3.5 text-left text-[17px] font-semibold transition active:scale-[.99] ${
                        sel ? "border-[#ff6a13] bg-[#ff6a13] text-black" : "border-white/12 bg-white/[0.04] text-white hover:border-white/30"
                      }`}
                    >
                      {o.label}
                      <span aria-hidden className={sel ? "text-black" : "text-white/30"}>→</span>
                    </button>
                  );
                })}
              </div>
              <Nav onBack={() => go(-1)} onNext={answers[step.id as keyof NpsAnswers] ? () => go(1) : undefined} />
            </div>
          )}

          {step.kind === "multi" && (
            <MultiStep
              n={index}
              total={steps.length - 1}
              initial={answers.churn_reasons}
              initialText={answers.churn_text ?? ""}
              onBack={() => go(-1)}
              onNext={(reasons, t) => {
                answerAndNext({ churn_reasons: reasons, churn_text: t || null }, false);
                go(1);
              }}
            />
          )}

          {step.kind === "grid" && (
            <GridStep
              n={index}
              total={steps.length - 1}
              group={step.group}
              initial={answers.ratings}
              onBack={() => go(-1)}
              onNext={(r) => {
                answerAndNext({ ratings: r }, false);
                go(1);
              }}
            />
          )}

          {step.kind === "contact" && (
            <div>
              <Question
                n={index}
                total={steps.length - 1}
                title="Quer que a gente te dê um retorno?"
                hint="Opcional. Se deixar nome e WhatsApp, a equipe pode te chamar sobre o que você contou. Usamos só para isso."
              />
              <div className="mt-6 space-y-3">
                <input
                  value={answers.contact_name ?? ""}
                  onChange={(e) => setAnswers({ ...answers, contact_name: e.target.value.slice(0, 120) })}
                  placeholder="Seu nome"
                  autoComplete="name"
                  className="w-full border border-white/15 bg-black/40 px-4 py-3.5 text-[17px] text-white outline-none placeholder:text-white/35 focus:border-[#ff6a13]"
                />
                <input
                  value={answers.contact_phone ?? ""}
                  onChange={(e) => setAnswers({ ...answers, contact_phone: e.target.value.replace(/[^\d() -]/g, "").slice(0, 16) })}
                  placeholder="WhatsApp com DDD"
                  inputMode="tel"
                  autoComplete="tel"
                  className="w-full border border-white/15 bg-black/40 px-4 py-3.5 text-[17px] text-white outline-none placeholder:text-white/35 focus:border-[#ff6a13]"
                />
              </div>
              <button
                onClick={() => finish(true)}
                disabled={busy || !answers.contact_name?.trim() || (answers.contact_phone ?? "").replace(/\D/g, "").length < 10}
                className="btn btn-primary mt-6 w-full justify-center disabled:opacity-40"
              >
                {busy ? "Enviando..." : "Enviar com meu contato"}
              </button>
              <button onClick={() => finish(false)} disabled={busy} className="mt-3 w-full py-3 text-[15px] font-semibold text-white/70 underline underline-offset-4 hover:text-white">
                Enviar sem contato (anônimo)
              </button>
              <Nav onBack={() => go(-1)} />
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </Shell>
  );
}

const CHOICE_TITLES: Record<string, string> = {
  tenure: "Há quanto tempo você treina no CT?",
  frequency: "Quantas vezes por semana você costuma treinar?",
  training_time: "Em que horário você normalmente treina?",
  goal: "Qual é o seu principal objetivo hoje?",
  professor: "Qual professor mais te acompanha?",
  churn_risk: "Você pensa em sair do CT nos próximos 3 meses?",
};

function Shell({ children, progress, test }: { children: React.ReactNode; progress: number; test?: boolean }) {
  return (
    <main className="grain relative min-h-[100svh] bg-[#070707] px-5 pb-16 pt-5">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(255,106,19,.22),transparent_70%)]" />
      <div className="relative mx-auto max-w-lg">
        <header className="flex items-center justify-between">
          <div className="relative h-10 w-28">
            <Image src="/images/logo-formafit.png" alt="CT Forma Fit" fill sizes="112px" className="object-contain object-left" priority />
          </div>
          {test && <span className="bg-amber-400 px-2 py-0.5 text-xs font-bold uppercase text-black">Modo teste</span>}
        </header>
        <div className="mt-4 h-1.5 w-full bg-white/10" aria-hidden>
          <div className="h-full bg-[#ff6a13] transition-all duration-500" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <div className="mt-9">{children}</div>
      </div>
    </main>
  );
}

function Question({ n, total, title, hint }: { n: number; total: number; title: string; hint?: string }) {
  return (
    <div>
      <p className="eyebrow text-[#ff8a3d]">
        Pergunta {n} de {total}
      </p>
      <h2 className="mt-2 font-display text-[1.95rem] font-extrabold uppercase italic leading-[1.02] text-white sm:text-4xl">{title}</h2>
      {hint && <p className="mt-2.5 text-[15px] leading-relaxed text-white/60">{hint}</p>}
    </div>
  );
}

function Nav({ onBack, onNext, nextLabel = "Avançar" }: { onBack: () => void; onNext?: () => void; nextLabel?: string }) {
  return (
    <div className="mt-8 flex items-center justify-between">
      <button onClick={onBack} className="py-2 text-[15px] font-semibold text-white/55 hover:text-white">
        ← Voltar
      </button>
      {onNext && (
        <button onClick={onNext} className="btn btn-primary">
          {nextLabel}
        </button>
      )}
    </div>
  );
}

function TextStep({
  n,
  total,
  id,
  nps,
  initial,
  onBack,
  onNext,
}: {
  n: number;
  total: number;
  id: "nps_reason" | "golden";
  nps: number | null;
  initial: string;
  onBack: () => void;
  onNext: (v: string) => void;
}) {
  const [v, setV] = useState(initial);
  const band = nps === null ? "neutro" : npsBand(nps);
  const title =
    id === "golden"
      ? "Se você fosse dono do CT por um dia, o que mudaria primeiro?"
      : band === "promotor"
        ? "Que massa! O que você mais curte no CT?"
        : band === "neutro"
          ? "O que faltou para ser nota 10?"
          : "Poxa. O que mais pesou na sua nota?";
  return (
    <div>
      {id === "golden" && (
        <p className="mb-4 inline-flex items-center gap-2 bg-[#ff6a13]/15 px-3 py-1.5 text-sm font-bold uppercase tracking-wider text-[#ff8a3d]">
          🏆 A pergunta de ouro
        </p>
      )}
      <Question n={n} total={total} title={title} hint={id === "golden" ? "Pode sonhar alto. Lemos uma por uma." : "Opcional, mas ajuda muito."} />
      <textarea
        value={v}
        onChange={(e) => setV(e.target.value.slice(0, 1000))}
        rows={5}
        placeholder="Escreva aqui..."
        className="mt-6 w-full resize-none border border-white/15 bg-black/40 px-4 py-3.5 text-[17px] text-white outline-none placeholder:text-white/35 focus:border-[#ff6a13]"
      />
      <Nav onBack={onBack} onNext={() => onNext(v.trim())} nextLabel={v.trim() ? "Avançar" : "Pular"} />
    </div>
  );
}

function MultiStep({
  n,
  total,
  initial,
  initialText,
  onBack,
  onNext,
}: {
  n: number;
  total: number;
  initial: string[];
  initialText: string;
  onBack: () => void;
  onNext: (reasons: string[], text: string) => void;
}) {
  const [sel, setSel] = useState<string[]>(initial);
  const [t, setT] = useState(initialText);
  const toggle = (v: string) => setSel((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]));
  return (
    <div>
      <Question n={n} total={total} title="O que te faria sair?" hint="Pode marcar mais de um." />
      <div className="mt-6 flex flex-wrap gap-2">
        {CHURN_REASONS.map((o) => (
          <button
            key={o.value}
            onClick={() => toggle(o.value)}
            aria-pressed={sel.includes(o.value)}
            className={`border px-3.5 py-2.5 text-[15px] font-semibold transition ${
              sel.includes(o.value) ? "border-[#ff6a13] bg-[#ff6a13] text-black" : "border-white/15 bg-white/[0.04] text-white"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <textarea
        value={t}
        onChange={(e) => setT(e.target.value.slice(0, 1000))}
        rows={3}
        placeholder="Quer contar mais? (opcional)"
        className="mt-5 w-full resize-none border border-white/15 bg-black/40 px-4 py-3 text-[16px] text-white outline-none placeholder:text-white/35 focus:border-[#ff6a13]"
      />
      <Nav onBack={onBack} onNext={sel.length ? () => onNext(sel, t.trim()) : undefined} />
    </div>
  );
}

function GridStep({
  n,
  total,
  group,
  initial,
  onBack,
  onNext,
}: {
  n: number;
  total: number;
  group: AttributeGroup;
  initial: Record<string, number>;
  onBack: () => void;
  onNext: (r: Record<string, number>) => void;
}) {
  const [r, setR] = useState<Record<string, number>>(() => Object.fromEntries(group.items.filter((i) => initial[i.key] !== undefined).map((i) => [i.key, initial[i.key]])));
  const missing = group.items.filter((i) => r[i.key] === undefined).length;
  return (
    <div>
      <Question n={n} total={total} title={`Como você avalia: ${group.title.toLowerCase()}`} hint={group.subtitle} />
      <div className="mt-6 space-y-3">
        {group.items.map((item) => {
          const v = r[item.key];
          return (
            <div key={item.key} className={`border p-4 transition ${v !== undefined ? "border-white/15 bg-white/[0.05]" : "border-white/10 bg-white/[0.02]"}`}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-[16px] font-semibold leading-snug text-white">{item.label}</p>
                {v !== undefined && <span className="shrink-0 text-xs font-bold uppercase text-[#ff8a3d]">{v === NA ? item.na : RATING_LABELS[v - 1]}</span>}
              </div>
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {RATING_EMOJI.map((e, i) => (
                  <button
                    key={i}
                    onClick={() => setR({ ...r, [item.key]: i + 1 })}
                    aria-label={`${item.label}: ${RATING_LABELS[i]}`}
                    aria-pressed={v === i + 1}
                    className={`flex h-12 items-center justify-center text-2xl transition active:scale-95 ${
                      v === i + 1 ? `${ratingColor[i]} scale-105` : "bg-white/[0.06] grayscale-[.6] hover:grayscale-0"
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
              {item.na && (
                <button
                  onClick={() => setR({ ...r, [item.key]: NA })}
                  aria-pressed={v === NA}
                  className={`mt-2 px-2.5 py-1 text-xs font-semibold ${v === NA ? "bg-white text-black" : "bg-white/[0.06] text-white/60"}`}
                >
                  {item.na}
                </button>
              )}
            </div>
          );
        })}
      </div>
      {missing > 0 && <p className="mt-4 text-sm text-white/50">Falta{missing > 1 ? "m" : ""} {missing} para avançar.</p>}
      <Nav onBack={onBack} onNext={missing ? undefined : () => onNext(r)} />
    </div>
  );
}

function ThankYou({ promoter, googleReviewUrl, instagramUrl }: { promoter: boolean; googleReviewUrl: string; instagramUrl: string }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease }} className="text-center">
      <div className="mx-auto flex h-20 w-20 items-center justify-center bg-[#ff6a13] text-4xl text-black [clip-path:polygon(8%_0,100%_6%,92%_100%,0_94%)]">✓</div>
      <h1 className="display mt-6 text-5xl text-white">Valeu demais!</h1>
      <p className="mx-auto mt-4 max-w-sm text-[17px] leading-relaxed text-white/75">
        Sua resposta chegou direto pra equipe do CT. É assim que a gente fica cada dia mais forte. 💪
      </p>
      {promoter && googleReviewUrl && (
        <div className="mt-8 border border-[#ff6a13]/40 bg-[#ff6a13]/10 p-5">
          <p className="text-[16px] font-semibold text-white">Curtiu o CT? Conta pra galera no Google ⭐</p>
          <p className="mt-1 text-sm text-white/60">Leva 30 segundos e ajuda muito a gente.</p>
          <a href={googleReviewUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4 w-full justify-center">
            Avaliar no Google
          </a>
        </div>
      )}
      {instagramUrl && (
        <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-5 w-full justify-center">
          Seguir @ctformafit_jardins
        </a>
      )}
    </motion.div>
  );
}
