import { NextResponse, type NextRequest } from "next/server";
import { getAdmin } from "@/lib/auth";
import { loadNpsRows } from "@/lib/nps-query";
import { ATTRIBUTES, CHURN, CHURN_REASONS, FREQUENCY, GOAL, NA, PROF_NONE, SOURCES, TENURE, TRAINING_TIME, labelOf } from "@/lib/nps";

export const dynamic = "force-dynamic";

const esc = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // evita fórmulas no Excel
  return `"${s.replace(/"/g, '""')}"`;
};
const dt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" }) : "");

export async function GET(req: NextRequest) {
  if (!(await getAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const d = Number(req.nextUrl.searchParams.get("d") ?? 90);
  const { rows, error } = await loadNpsRows(Number.isFinite(d) ? d : 90, req.nextUrl.searchParams.get("testes") === "1");
  if (error) return NextResponse.json({ error }, { status: 500 });

  const header = [
    "Concluída em", "Origem", "Teste", "Nota (0-10)", "Motivo da nota", "Tempo de casa", "Frequência", "Horário", "Objetivo", "Professor",
    ...ATTRIBUTES.map((a) => a.short), "Pensa em sair", "Motivos de saída", "Comentário de saída", "Pergunta de ouro", "Nome", "WhatsApp",
  ];
  const lines = rows
    .filter((r) => r.completed_at)
    .map((r) =>
      [
        dt(r.completed_at), labelOf(SOURCES, r.source), r.is_test ? "sim" : "", r.nps, r.nps_reason,
        labelOf(TENURE, r.tenure), labelOf(FREQUENCY, r.frequency), labelOf(TRAINING_TIME, r.training_time), labelOf(GOAL, r.goal),
        r.professor === PROF_NONE ? "Varia / não sabe" : r.professor,
        ...ATTRIBUTES.map((a) => (r.ratings?.[a.key] === NA ? "não usa" : r.ratings?.[a.key] ?? "")),
        labelOf(CHURN, r.churn_risk), (r.churn_reasons ?? []).map((v) => labelOf(CHURN_REASONS, v)).join("; "), r.churn_text, r.golden,
        r.contact_name, r.contact_phone,
      ].map(esc).join(";"),
    );
  const csv = "﻿" + [header.map(esc).join(";"), ...lines].join("\r\n");
  return new NextResponse(csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="nps-ctformafit.csv"` },
  });
}
