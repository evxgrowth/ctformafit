import "server-only";
import { db } from "./db";
import type { NpsRow } from "./nps";

export const NPS_PERIODS = [
  { d: 30, label: "30 dias" },
  { d: 90, label: "90 dias" },
  { d: 365, label: "12 meses" },
  { d: 0, label: "Tudo" },
];

/** Respostas do período (concluídas e abertas), sem as de teste salvo pedido. */
export async function loadNpsRows(days: number, withTests: boolean) {
  const rows: NpsRow[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    let q = db().from("ctf_nps_responses").select("*").order("created_at", { ascending: false }).range(from, from + 999);
    if (days > 0) q = q.gte("created_at", new Date(Date.now() - days * 86400_000).toISOString());
    if (!withTests) q = q.eq("is_test", false);
    const { data, error } = await q;
    if (error) return { rows, error: error.message };
    rows.push(...((data ?? []) as NpsRow[]));
    if (!data || data.length < 1000) break;
  }
  return { rows, error: null as string | null };
}
