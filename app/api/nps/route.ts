import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db, dbConfigured } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { clientInfo } from "@/lib/request";
import { normalizeSource, sanitizePatch } from "@/lib/nps";

export const dynamic = "force-dynamic";

// Limites contra robô e clique repetido (o link é público).
const MAX_PER_IP_10MIN = 6;
const MAX_TOTAL_1H = 300;
const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const bad = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

function ipHash(ip: string | undefined) {
  if (!ip) return null;
  // Guarda só o hash (com o segredo do site), nunca o IP: serve para o limite e para achar repetição.
  return createHash("sha256").update(`${process.env.AUTH_SECRET || "ctf"}:${ip}`).digest("hex").slice(0, 32);
}

export async function POST(req: NextRequest) {
  if (!dbConfigured()) return bad(503, "indisponível");
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return bad(400, "json inválido");
  }
  const info = clientInfo(req);
  const ua = info.userAgent || "";
  if (/bot|crawl|spider|slurp|facebookexternalhit|lighthouse/i.test(ua)) return bad(403, "robô");

  if (body.action === "start") {
    const hash = ipHash(info.ip);
    const since10 = new Date(Date.now() - 10 * 60_000).toISOString();
    const since60 = new Date(Date.now() - 60 * 60_000).toISOString();
    const [mine, all] = await Promise.all([
      hash
        ? db().from("ctf_nps_responses").select("id", { count: "exact", head: true }).eq("ip_hash", hash).gte("created_at", since10)
        : Promise.resolve({ count: 0, error: null }),
      db().from("ctf_nps_responses").select("id", { count: "exact", head: true }).gte("created_at", since60),
    ]);
    if (mine.error || all.error) return bad(503, "banco fora do ar");
    if ((mine.count ?? 0) >= MAX_PER_IP_10MIN || (all.count ?? 0) >= MAX_TOTAL_1H) return bad(429, "muitas tentativas");
    const { data, error } = await db()
      .from("ctf_nps_responses")
      .insert({
        source: normalizeSource(typeof body.source === "string" ? body.source : null),
        is_test: body.test === true,
        ip_hash: hash,
        user_agent: ua.slice(0, 300) || null,
      })
      .select("id")
      .single();
    if (error) return bad(503, "banco fora do ar");
    return NextResponse.json({ ok: true, id: data.id });
  }

  if (body.action === "save" || body.action === "status") {
    const id = typeof body.id === "string" && UUID.test(body.id) ? body.id : null;
    if (!id) return bad(400, "id inválido");
    const { data: row, error } = await db().from("ctf_nps_responses").select("id, created_at, completed_at, nps, ratings").eq("id", id).maybeSingle();
    if (error) return bad(503, "banco fora do ar");
    if (!row) return bad(404, "não encontrada");
    const open = !row.completed_at && Date.now() - new Date(row.created_at).getTime() < EDIT_WINDOW_MS;
    if (body.action === "status") return NextResponse.json({ ok: true, open });
    if (!open) return bad(409, "pesquisa já encerrada");

    const settings = await getSettings();
    const clean = sanitizePatch(body.patch, settings.nps.professors);
    const patch: Record<string, unknown> = { ...clean, updated_at: new Date().toISOString() };
    // As notas chegam por bloco: junta com as que já estavam gravadas.
    if (clean.ratings) patch.ratings = { ...((row.ratings as Record<string, number>) || {}), ...clean.ratings };
    if (body.complete === true) {
      // Só fecha se a pergunta principal foi respondida.
      if (row.nps === null && clean.nps === undefined) return bad(400, "falta a nota");
      patch.completed_at = new Date().toISOString();
    }
    const { error: upErr } = await db().from("ctf_nps_responses").update(patch).eq("id", id).is("completed_at", null);
    if (upErr) return bad(503, "banco fora do ar");
    return NextResponse.json({ ok: true });
  }

  return bad(400, "ação inválida");
}
