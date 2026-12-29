import { NextResponse, after, type NextRequest } from "next/server";
import { db, dbConfigured } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { sendLeadToCrm } from "@/lib/crm";
import { sendConversions, gaClientIdFromCookie } from "@/lib/conversions";
import { clientInfo, str } from "@/lib/request";
import { isValidBrPhone, nationalDigits } from "@/lib/phone";
import { fillMessage, whatsappUrl } from "@/lib/whatsapp";
import { MOINHO, MOINHO_CAMPAIGN } from "@/lib/moinho";
import { moinhoNext } from "@/lib/moinho-next";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PER_IP = 8; // inscrições por IP em 10 min (família no mesmo Wi-Fi passa; robô não)

/**
 * Lista VIP da nova unidade (/moinho): grava nome + WhatsApp, manda ao CRM
 * e devolve para onde a pessoa vai (Grupo VIP ou WhatsApp da equipe).
 */
export async function POST(req: NextRequest) {
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(await req.text());
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // Campo escondido: gente não preenche, robô preenche.
  if (str(b.website, 200)) return NextResponse.json({ ok: true, next: null });

  const id = str(b.id, 36);
  const name = str(b.name, 120);
  const phone = nationalDigits(String(b.phone ?? ""));
  if (!id || !UUID.test(id)) return NextResponse.json({ ok: false, error: "Sessão inválida, recarregue a página." }, { status: 400 });
  if (!name || name.length < 2) return NextResponse.json({ ok: false, error: "Informe seu nome." }, { status: 400 });
  if (!isValidBrPhone(phone)) return NextResponse.json({ ok: false, error: "Informe um WhatsApp válido com DDD." }, { status: 400 });

  const s = await getSettings();
  const first = name.split(/\s+/)[0];
  const next = moinhoNext(s, first);
  const fallbackWa = whatsappUrl(s.moinho.whatsapp || s.whatsapp.number, fillMessage(s.moinho.message, { nome: first }));

  if (!dbConfigured()) return NextResponse.json({ ok: true, saved: false, next: { ...next, url: next.url || fallbackWa } });

  const info = clientInfo(req);
  if (info.ip) {
    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    const { count } = await db()
      .from("ctf_leads")
      .select("id", { count: "exact", head: true })
      .eq("ip", info.ip)
      .eq("campaign", MOINHO_CAMPAIGN)
      .gte("created_at", since);
    if ((count ?? 0) >= MAX_PER_IP) {
      return NextResponse.json({ ok: false, error: "Muitas inscrições seguidas desta rede. Tente de novo em alguns minutos." }, { status: 429 });
    }
  }

  const a = (b.attribution ?? {}) as Record<string, unknown>;
  const now = new Date().toISOString();
  const { data: existing } = await db().from("ctf_leads").select("id, campaign").eq("id", id).maybeSingle();
  if (existing && existing.campaign !== MOINHO_CAMPAIGN) {
    return NextResponse.json({ ok: false, error: "Sessão inválida, recarregue a página." }, { status: 400 });
  }

  const fields = {
    name,
    phone,
    completed: true,
    completed_at: now,
    updated_at: now,
    crm_status: "pendente",
    crm_attempts: 0,
    crm_next_try_at: null,
    fbp: info.fbp ?? null,
    fbc: info.fbc ?? null,
    ga_client_id: gaClientIdFromCookie(info.ga) ?? null,
  };
  const res = existing
    ? await db().from("ctf_leads").update(fields).eq("id", id)
    : await db()
        .from("ctf_leads")
        .insert({
          id,
          ...fields,
          campaign: MOINHO_CAMPAIGN,
          source_page: MOINHO.path,
          notes: MOINHO.note,
          session_id: str(b.sessionId, 64),
          utm_source: str(a.utm_source, 120),
          utm_medium: str(a.utm_medium, 120),
          utm_campaign: str(a.utm_campaign, 120),
          utm_content: str(a.utm_content, 120),
          utm_term: str(a.utm_term, 120),
          fbclid: str(a.fbclid, 300),
          gclid: str(a.gclid, 300),
          referrer: str(a.referrer, 300),
          user_agent: info.userAgent?.slice(0, 300) ?? null,
          ip: info.ip ?? null,
          lead_event_sent: true,
        });

  if (res.error) {
    // Banco fora do ar: não perde o contato, a pessoa segue para o WhatsApp da equipe.
    console.error("[vip] não salvou, seguindo para o WhatsApp:", res.error);
    return NextResponse.json({ ok: true, saved: false, next: { kind: "whatsapp", url: fallbackWa } });
  }

  if (!existing) {
    await db().from("ctf_events").insert({
      type: "lead",
      page: MOINHO.path,
      session_id: str(b.sessionId, 64),
      utm_source: str(a.utm_source, 120),
      utm_medium: str(a.utm_medium, 120),
      utm_campaign: str(a.utm_campaign, 120),
    });
  }

  const eventId = str(b.eventId, 80) ?? `vip-${id}`;
  after(async () => {
    await Promise.all([
      sendLeadToCrm(id, s),
      existing
        ? Promise.resolve()
        : sendConversions(s, {
            eventName: "Lead",
            eventId,
            url: str(b.url, 500) ?? undefined,
            ip: info.ip,
            userAgent: info.userAgent,
            fbp: info.fbp,
            fbc: info.fbc,
            gaClientId: gaClientIdFromCookie(info.ga),
            name,
            phone,
            externalId: id,
            custom: { content_name: MOINHO.label, content_category: MOINHO_CAMPAIGN, campaign: MOINHO_CAMPAIGN },
          }),
    ]);
  });

  return NextResponse.json({ ok: true, next });
}
