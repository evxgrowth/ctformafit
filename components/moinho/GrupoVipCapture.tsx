"use client";

import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatBrPhone, isValidBrPhone } from "@/lib/phone";
import { getAttribution, sendInternal, sessionId, trackLead, uuid } from "@/lib/client-track";
import { MOINHO, MOINHO_IMG, MOINHO_VIP_GETS } from "@/lib/moinho";
import { Icon } from "../landing/icons";

const ease = [0.16, 1, 0.3, 1] as const;
const LS_ID = "ctf_moinho_vip_id";
const PAGE = "/moinho/grupo-vip";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const WORDS = ["no Grupo VIP", "de fundador", "em Extremoz"];

/** Erros comuns de digitação nos provedores mais usados. */
const DOMAIN_FIX: Record<string, string> = {
  "gmail.co": "gmail.com",
  "gmai.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.com.br": "gmail.com",
  "hotmail.co": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "icloud.co": "icloud.com",
  "yahoo.com.b": "yahoo.com.br",
};
function emailSuggestion(v: string) {
  const [user, domain] = v.trim().toLowerCase().split("@");
  if (!user || !domain) return null;
  const fix = DOMAIN_FIX[domain];
  return fix ? `${user}@${fix}` : null;
}

function lsGet(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function lsSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {}
}

const inputCls =
  "mt-2 block h-14 w-full border bg-ink px-4 text-lg text-white outline-none transition placeholder:text-white/30 focus:border-orange";

/** Abre a aba do grupo já no clique (assim o navegador não bloqueia) e mostra "abrindo" enquanto o servidor responde. */
function preOpenTab(): Window | null {
  try {
    const w = window.open("", "_blank");
    if (!w) return null;
    w.opener = null;
    w.document.title = "Abrindo o Grupo VIP...";
    w.document.body.style.cssText = "margin:0;background:#070707;color:#f4f1ea;font:600 18px system-ui,sans-serif;display:grid;place-items:center;height:100vh";
    w.document.body.textContent = "Abrindo o Grupo VIP da Forma Fit no WhatsApp...";
    return w;
  } catch {
    return null;
  }
}

export function GrupoVipCapture({ hasGroup }: { hasGroup: boolean }) {
  const reduce = useReducedMotion();
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ first: string; url: string; kind: "grupo" | "whatsapp"; opened: boolean } | null>(null);
  const [word, setWord] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    let v = lsGet(LS_ID);
    if (!v) {
      v = uuid();
      lsSet(LS_ID, v);
    }
    setId(v);
    if (reduce) return;
    const t = setInterval(() => setWord((w) => (w + 1) % WORDS.length), 1900);
    return () => clearInterval(t);
  }, [reduce]);

  const nameOk = name.trim().length >= 2;
  const mailOk = EMAIL.test(email.trim());
  const phoneOk = isValidBrPhone(phone);
  const suggestion = emailSuggestion(email);

  const begin = () => {
    if (started.current) return;
    started.current = true;
    sendInternal("form_start", { label: "Moinho: Grupo VIP" });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!nameOk || !mailOk || !phoneOk || status !== "idle" || !id) return;
    setStatus("sending");
    setError("");
    const tab = hasGroup ? preOpenTab() : null;
    const eventId = `vip-${id}`;
    try {
      const r = await fetch("/api/leads/vip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone,
          website,
          page: PAGE,
          eventId,
          sessionId: sessionId(),
          url: window.location.href,
          attribution: { ...getAttribution(), referrer: getAttribution().referrer || document.referrer || undefined },
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; error?: string; next?: { kind: "grupo" | "whatsapp"; url: string } | null };
      if (!r.ok || !j.ok || !j.next?.url) {
        tab?.close();
        setStatus("idle");
        setError(j.error || "Não foi possível concluir agora. Tente de novo em instantes.");
        return;
      }
      trackLead(eventId, { email: email.trim().toLowerCase(), phone }, "moinho");
      const next = j.next;
      let opened = false;
      if (tab && !tab.closed) {
        try {
          tab.location.href = next.url;
          opened = true;
        } catch {
          tab.close();
        }
      }
      setDone({ first: name.trim().split(/\s+/)[0], url: next.url, kind: next.kind, opened });
      setStatus("done");
      // Navegador bloqueou a nova aba: leva para o grupo nesta mesma aba depois de mostrar o botão.
      if (!opened) setTimeout(() => (window.location.href = next.url), 2600);
    } catch {
      tab?.close();
      setStatus("idle");
      setError("Sem conexão. Confira sua internet e tente de novo.");
    }
  };

  const border = (bad: boolean) => (bad ? "border-orange" : "border-white/15");

  return (
    <div className="relative min-h-[100svh] overflow-hidden bg-ink">
      <div className="absolute inset-0">
        <Image
          src={MOINHO_IMG.hero}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_25%] opacity-45 animate-[kenburns_14s_ease-out_both] lg:object-[50%_35%]"
        />
        <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_85%_10%,rgba(255,106,19,.35),transparent_60%),linear-gradient(0deg,#070707_14%,rgba(7,7,7,.78)_55%,rgba(7,7,7,.4))]" />
        <div className="absolute left-[58%] top-[-20%] h-[150%] w-[22vw] rotate-[18deg] bg-[linear-gradient(180deg,transparent,rgba(255,106,19,.22)_45%,transparent)] blur-2xl" />
      </div>
      <div className="grain pointer-events-none absolute inset-0" />

      <div className="relative mx-auto flex min-h-[100svh] max-w-6xl flex-col px-4 pb-10 pt-5 sm:px-8">
        <header className="flex items-center justify-between gap-4">
          <a href={MOINHO.path} aria-label={`${MOINHO.name}: conheça a nova unidade`}>
            <Image src={MOINHO_IMG.logo} alt={`Logo ${MOINHO.name}`} width={600} height={480} priority className="h-14 w-auto sm:h-16" />
          </a>
          <span className="inline-flex items-center gap-2 border border-white/15 bg-black/40 px-3 py-1.5 font-display text-[0.7rem] font-bold uppercase tracking-[0.18em] text-bone backdrop-blur">
            <i className="h-2 w-2 animate-pulse rounded-full bg-orange" /> Vagas de fundador limitadas
          </span>
        </header>

        <div className="grid flex-1 items-center gap-8 py-8 lg:gap-10 lg:py-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
          <motion.div initial={reduce ? false : { opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease }}>
            <p className="eyebrow flex items-center gap-3 text-orange">
              <span className="h-[2px] w-7 bg-orange" /> Nova unidade · {MOINHO.district} · {MOINHO.city}/{MOINHO.state}
            </p>
            <h1 className="display mt-5 text-[clamp(2.9rem,12.5vw,5.8rem)] text-white lg:text-[clamp(3.2rem,7vw,5.8rem)]">
              Garanta <br />
              <span className="text-outline-orange">seu lugar</span> <br />
              <span className="relative inline-block h-[0.9em] max-w-full overflow-hidden whitespace-nowrap align-bottom text-orange">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={word}
                    className="inline-block"
                    initial={{ y: "100%" }}
                    animate={{ y: "0%" }}
                    exit={{ y: "-100%" }}
                    transition={{ duration: 0.55, ease }}
                  >
                    {WORDS[word]}
                  </motion.span>
                </AnimatePresence>
              </span>
            </h1>
            <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-bone/85 sm:text-lg">
              A {MOINHO.name} chega ao {MOINHO.district} em {MOINHO.opening}. Quem está no Grupo VIP do WhatsApp fica sabendo de tudo primeiro.
            </p>
            <ul className="mt-6 hidden gap-2.5 text-bone/90 lg:grid">
              {MOINHO_VIP_GETS.map((t, i) => (
                <motion.li
                  key={t}
                  className="flex items-center gap-3"
                  initial={reduce ? false : { opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + i * 0.1, duration: 0.6, ease }}
                >
                  <Icon.check className="h-5 w-5 shrink-0 text-orange" /> {t}
                </motion.li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            className="cut-card relative bg-panel/90 p-6 shadow-[0_30px_80px_-20px_rgba(255,106,19,.35)] backdrop-blur-md sm:p-8"
            initial={reduce ? false : { opacity: 0, y: 40, rotate: 1.5 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.9, delay: 0.15, ease }}
          >
            <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#ff6a13,#ff8a3d,#ff6a13)] bg-[length:200%_100%] animate-[marquee_3s_linear_infinite]" />
            <p className="eyebrow text-orange">Grátis · sem compromisso</p>
            <h2 className="display mt-3 text-5xl text-white">Entre no Grupo VIP</h2>
            <p className="mt-3 text-sm text-muted">Leva 20 segundos. Ao enviar, o grupo do WhatsApp abre na hora.</p>

            <form className="mt-6" onSubmit={submit} noValidate onChange={begin}>
              <label className="block">
                <span className="eyebrow text-bone/60">Seu nome</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  autoCapitalize="words"
                  maxLength={120}
                  placeholder="Como você se chama?"
                  aria-invalid={touched && !nameOk}
                  className={`${inputCls} ${border(touched && !nameOk)}`}
                />
                {touched && !nameOk && <span className="mt-1.5 block text-sm text-orange-2">Digite seu nome.</span>}
              </label>
              <label className="mt-4 block">
                <span className="eyebrow text-bone/60">Seu e-mail</span>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value.replace(/\s/g, ""))}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  maxLength={200}
                  placeholder="voce@email.com"
                  aria-invalid={touched && !mailOk}
                  className={`${inputCls} ${border(touched && !mailOk)}`}
                />
                {suggestion ? (
                  <button type="button" className="mt-1.5 block text-sm text-orange-2 underline" onClick={() => setEmail(suggestion)}>
                    Você quis dizer {suggestion}?
                  </button>
                ) : (
                  touched && !mailOk && <span className="mt-1.5 block text-sm text-orange-2">Digite um e-mail válido.</span>
                )}
              </label>
              <label className="mt-4 block">
                <span className="eyebrow text-bone/60">Seu WhatsApp</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(formatBrPhone(e.target.value))}
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="(84) 99999-9999"
                  aria-invalid={touched && !phoneOk}
                  className={`${inputCls} ${border(touched && !phoneOk)}`}
                />
                {touched && !phoneOk && <span className="mt-1.5 block text-sm text-orange-2">Digite um WhatsApp válido com DDD.</span>}
              </label>
              {/* Armadilha de robô: escondida de quem usa a página */}
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
                className="absolute -left-[9999px] h-px w-px opacity-0"
              />

              {error && (
                <p role="alert" className="mt-4 border-l-2 border-orange bg-orange/10 px-3 py-2 text-sm text-bone">
                  {error}
                </p>
              )}

              <button type="submit" disabled={status !== "idle"} className="btn btn-primary mt-6 w-full !min-h-16 disabled:opacity-70">
                {status === "sending" ? "Entrando..." : "Entrar no Grupo VIP"}
                <Icon.whatsapp className="h-6 w-6" />
              </button>
              <p className="mt-4 text-center text-xs leading-relaxed text-bone/45">
                Usamos seus dados só para falar da inauguração da {MOINHO.name}. Veja a{" "}
                <a href="/privacidade" className="underline hover:text-bone">
                  política de privacidade
                </a>
                .
              </p>
            </form>
          </motion.div>

          <ul className="grid gap-2.5 text-bone/90 lg:hidden">
            <li className="eyebrow mb-1 text-orange">No Grupo VIP você recebe</li>
            {MOINHO_VIP_GETS.map((t) => (
              <li key={t} className="flex items-center gap-3">
                <Icon.check className="h-5 w-5 shrink-0 text-orange" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <AnimatePresence>
        {status === "done" && done && (
          <motion.div
            className="fixed inset-0 z-50 grid place-items-center bg-orange p-6 text-black"
            initial={reduce ? { opacity: 0 } : { clipPath: "circle(0% at 50% 100%)" }}
            animate={reduce ? { opacity: 1 } : { clipPath: "circle(150% at 50% 100%)" }}
            transition={{ duration: 0.8, ease }}
            role="status"
          >
            <div className="max-w-md text-center">
              <motion.div
                className="mx-auto grid h-24 w-24 place-items-center bg-ink text-orange"
                initial={reduce ? false : { scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.35, type: "spring", stiffness: 220, damping: 14 }}
              >
                <Icon.check className="h-12 w-12" />
              </motion.div>
              <p className="display mt-8 text-5xl sm:text-6xl">Você está dentro, {done.first}!</p>
              <p className="mt-4 text-lg font-medium">
                {done.kind === "grupo"
                  ? done.opened
                    ? "Abrimos o Grupo VIP numa nova aba. Não abriu? Toca no botão:"
                    : "Abrindo o Grupo VIP no WhatsApp..."
                  : "Seu nome está na lista VIP. Fala com a equipe pelo WhatsApp:"}
              </p>
              <a
                href={done.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => sendInternal("cta_click", { label: "Moinho: botão Entrar no Grupo VIP", whatsapp: true })}
                className="btn btn-dark mt-7 w-full sm:w-auto"
              >
                <Icon.whatsapp className="h-6 w-6" />
                {done.kind === "grupo" ? "Entrar no Grupo VIP" : "Abrir o WhatsApp"}
              </a>
              <a
                href={MOINHO.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 flex items-center justify-center gap-2 text-sm font-semibold underline"
              >
                <Icon.instagram className="h-4 w-4" /> Seguir {MOINHO.instagramHandle}
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
