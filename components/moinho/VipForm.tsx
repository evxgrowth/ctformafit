"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { formatBrPhone, isValidBrPhone } from "@/lib/phone";
import { getAttribution, sendInternal, sessionId, trackLead, uuid } from "@/lib/client-track";
import { MOINHO } from "@/lib/moinho";
import { Icon } from "../landing/icons";

type Next = { kind: "grupo" | "whatsapp"; url: string };

const ease = [0.16, 1, 0.3, 1] as const;

export function VipForm({ hasGroup }: { hasGroup: boolean }) {
  const reduce = useReducedMotion();
  const idRef = useRef<string | null>(null);
  const started = useRef(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ first: string; next: Next | null } | null>(null);

  const start = () => {
    if (started.current) return;
    started.current = true;
    sendInternal("form_start", { label: MOINHO.label });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    const n = name.trim();
    if (n.length < 2) return setError("Digite seu nome.");
    if (!isValidBrPhone(phone)) return setError("Digite um WhatsApp válido com DDD, ex.: (84) 99999-9999.");
    setError(null);
    setSending(true);
    idRef.current ??= uuid();
    const eventId = `vip-${idRef.current}`;
    try {
      const res = await fetch("/api/leads/vip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: idRef.current,
          name: n,
          phone,
          website,
          eventId,
          sessionId: sessionId(),
          url: window.location.href,
          attribution: getAttribution(),
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; next?: Next | null };
      if (!res.ok || !j.ok) {
        setError(j.error || "Não deu certo agora. Tente de novo em instantes.");
        return;
      }
      trackLead(eventId, { phone }, "moinho");
      const first = n.split(/\s+/)[0];
      setDone({ first, next: j.next ?? null });
      if (j.next?.kind === "grupo") {
        const url = j.next.url;
        window.setTimeout(() => {
          window.location.href = url;
        }, 1800);
      }
    } catch {
      setError("Sem conexão. Confira sua internet e tente de novo.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="cut-card relative bg-panel p-6 sm:p-9">
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="done"
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
            role="status"
          >
            <span className="grid h-14 w-14 place-items-center bg-orange text-black">
              <Icon.check className="h-8 w-8" />
            </span>
            <p className="display mt-6 text-5xl text-white sm:text-6xl">
              Tá na lista, <span className="text-orange">{done.first}!</span>
            </p>
            {done.next?.kind === "grupo" ? (
              <>
                <p className="mt-4 text-lg text-bone/80">Agora entra no Grupo VIP: é lá que sai tudo primeiro. Abrindo o grupo...</p>
                <a href={done.next.url} className="btn btn-primary mt-7 w-full sm:w-auto">
                  <Icon.whatsapp className="h-5 w-5" />
                  Entrar no Grupo VIP
                </a>
              </>
            ) : (
              <>
                <p className="mt-4 text-lg text-bone/80">
                  Seu nome está garantido na lista VIP da {MOINHO.name}. As novidades da inauguração chegam no seu WhatsApp.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <a
                    href={MOINHO.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => sendInternal("cta_click", { label: "Moinho: Instagram após lista" })}
                    className="btn btn-primary"
                  >
                    <Icon.instagram className="h-5 w-5" />
                    Seguir {MOINHO.instagramHandle}
                  </a>
                  {done.next?.url && (
                    <a
                      href={done.next.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => sendInternal("cta_click", { label: "Moinho: WhatsApp após lista", whatsapp: true })}
                      className="btn btn-ghost"
                    >
                      <Icon.whatsapp className="h-5 w-5" />
                      Falar com a equipe
                    </a>
                  )}
                </div>
              </>
            )}
          </motion.div>
        ) : (
          <motion.form key="form" onSubmit={submit} noValidate exit={reduce ? undefined : { opacity: 0, y: -16 }} transition={{ duration: 0.3 }}>
            <p className="eyebrow text-orange">Grátis · sem compromisso</p>
            <p className="display mt-3 text-5xl text-white sm:text-6xl">Entra na lista VIP</p>
            <p className="mt-3 text-bone/70">
              {hasGroup ? "Deixa seu nome e WhatsApp e entra no Grupo VIP da inauguração." : "Deixa seu nome e WhatsApp e fica sabendo de tudo antes de todo mundo."}
            </p>

            <label className="mt-7 block">
              <span className="eyebrow text-bone/60">Seu nome</span>
              <input
                value={name}
                onChange={(e) => {
                  start();
                  setName(e.target.value);
                }}
                autoComplete="name"
                maxLength={120}
                placeholder="Como você se chama?"
                className="mt-2 block h-14 w-full border border-white/15 bg-ink px-4 text-lg text-white outline-none transition placeholder:text-white/30 focus:border-orange"
              />
            </label>
            <label className="mt-4 block">
              <span className="eyebrow text-bone/60">Seu WhatsApp</span>
              <input
                value={phone}
                onChange={(e) => {
                  start();
                  setPhone(formatBrPhone(e.target.value));
                }}
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(84) 99999-9999"
                className="mt-2 block h-14 w-full border border-white/15 bg-ink px-4 text-lg text-white outline-none transition placeholder:text-white/30 focus:border-orange"
              />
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

            <button type="submit" disabled={sending} className="btn btn-primary mt-6 w-full disabled:opacity-70">
              {sending ? "Enviando..." : "Garantir meu lugar na lista"}
              {!sending && (
                <span className="btn-arrow" aria-hidden>
                  →
                </span>
              )}
            </button>
            <p className="mt-4 text-xs leading-relaxed text-bone/45">
              Usamos seus dados só para falar da inauguração da {MOINHO.name}. Veja a{" "}
              <a href="/privacidade" className="underline hover:text-bone">
                política de privacidade
              </a>
              .
            </p>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
