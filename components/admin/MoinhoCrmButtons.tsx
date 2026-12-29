"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "@/app/admin/actions";
import { sendMoinhoToCrmAction, testMoinhoCrmAction } from "@/app/admin/moinho-actions";
import { Msg } from "./ui";

const btn =
  "border border-white/15 px-4 py-2 text-sm font-semibold text-white transition hover:border-[#ff6a13] hover:text-[#ff8a3d] disabled:cursor-not-allowed disabled:opacity-40";

/** Testar o token da FF Moinho e enviar ao CRM, com confirmação na própria tela (sem caixa do navegador). */
export function MoinhoCrmButtons({ hasToken, pending: waiting }: { hasToken: boolean; pending: number }) {
  const [busy, start] = useTransition();
  const [which, setWhich] = useState<"test" | "send" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState<ActionState>(undefined);

  const run = (kind: "test" | "send") => {
    setWhich(kind);
    setState(undefined);
    setConfirming(false);
    start(async () => setState(kind === "test" ? await testMoinhoCrmAction() : await sendMoinhoToCrmAction()));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} disabled={!hasToken || busy} onClick={() => run("test")}>
          {busy && which === "test" ? "Testando..." : "Testar conexão"}
        </button>
        {confirming ? (
          <span className="inline-flex flex-wrap items-center gap-2 border border-[#ff6a13]/50 bg-[#ff6a13]/10 px-3 py-1.5 text-sm text-white">
            Enviar {waiting} contato(s) ao CRM da FF Moinho?
            <button type="button" className="bg-[#ff6a13] px-3 py-1 font-semibold text-black hover:bg-white" onClick={() => run("send")}>
              Sim, enviar
            </button>
            <button type="button" className="px-2 py-1 text-white/60 hover:text-white" onClick={() => setConfirming(false)}>
              Cancelar
            </button>
          </span>
        ) : (
          <button type="button" className={btn} disabled={!hasToken || busy || waiting === 0} onClick={() => setConfirming(true)}>
            {busy && which === "send" ? "Enviando..." : `Enviar ao CRM agora (${waiting})`}
          </button>
        )}
      </div>
      {!hasToken && <p className="text-xs text-amber-200">Salve o token da conta da FF Moinho no EVX para liberar os botões.</p>}
      <Msg state={state} />
    </div>
  );
}
