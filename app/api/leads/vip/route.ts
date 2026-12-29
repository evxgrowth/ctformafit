import { NextResponse, after, type NextRequest } from "next/server";
import { db, dbConfigured } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { sendLeadToCrm } from "@/lib/crm";
import { sendConversions, gaClientIdFromCookie } from "@/lib/conversions";
import { clientInfo, str } from "@/lib/request";
import { isValidBrPhone, nationalDigits } from "@/lib/phone";
import { MOINHO, MOINHO_CAMPAIGN } from "@/lib/moinho";
import { moinhoWhatsapp, type MoinhoNext } from "@/lib/moinho-next";
import { assignVipGroup, getVipGroup } from "@/lib/vip-groups";
import { MOINHO_VIP_PAGE, vipGroupLabel } from "@/lib/lead-origin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PER_IP = 8; // inscrições por IP em 10 min (família no mesmo Wi-Fi passa; robô não)
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAGES = new Set([MOINHO.path, MOINHO_VIP_PAGE]);

/**
 * Lista VIP da nova unidade: landing /moinho (nome + WhatsApp) e página de captura /moinho/grupo-vip
 * (nome + e-mail + WhatsApp). Grava o lead, reserva a vaga no Grupo VIP da vez (rodízio de 1.000 por grupo,
 * tabela ctf_vip_groups), manda ao CRM da FF Moinho e devolve o link do grupo (ou o WhatsApp da equipe).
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
  const page = PAGES.has(String(b.page ?? "")) ? String(b.page) : MOINHO.path;
  const email = str(b.email, 200)?.toLowerCase() ?? null;
  if (!id || !UUID.test(id)) return NextResponse.json({ ok: false, error: "Sessão inválida, recarregue a página." }, { status: 400 });
  if (!name || name.length < 2) return NextResponse.json({ ok: false, error: "Informe seu nome." }, { status: 400 });
  if (!isValidBrPhone(phone)) return NextResponse.json({ ok: false, error: "Informe um WhatsApp válido com DDD." }, { status: 400 });
  if ((email || page === MOINHO_VIP_PAGE) && !(email && EMAIL.test(email)))
    return NextResponse.json({ ok: false, error: "Informe um e-mail válido." }, { status: 400 });

  const s = await getSettings();
  const first = name.split(/\s+/)[0];
  const fallback = moinhoWhatsapp(s, first);

  if (!dbConfigured()) return NextResponse.json({ ok: true, saved: false, next: fallback });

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
  const { data: existing } = await db().from("ctf_leads").select("id, campaign, vip_group, email").eq("id", id).maybeSingle();
  if (existing && existing.campaign !== MOINHO_CAMPAIGN) {
    return NextResponse.json({ ok: false, error: "Sessão inválida, recarregue a página." }, { status: 400 });
  }

  // Mesma pessoa enviando de novo: devolve o mesmo grupo, sem gastar outra vaga do contador.
  let group: { id: number; url: string; name: string } | null = null;
  if (existing?.vip_group) group = await getVipGroup(existing.vip_group).catch(() => null);
  if (!group) {
    try {
      group = await assignVipGroup();
    } catch (e) {
      console.error("[vip] grupo", e);
    }
  }
  const next: MoinhoNext = group ? { kind: "grupo", url: group.url } : fallback;
  const label = group ? vipGroupLabel(group.id) : "";
  const baseNote = page === MOINHO_VIP_PAGE ? MOINHO.noteGrupo : MOINHO.note;
  const notes = group ? `${baseNote} Entrou no ${label}.` : `${baseNote} Sem grupo com link no momento: foi para o WhatsApp da equipe.`;

  const fields = {
    name,
    phone,
    ...(email || !existing?.email ? { email } : {}),
    vip_group: group?.id ?? null,
    notes,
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
          source_page: page,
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
    return NextResponse.json({ ok: true, saved: false, next: group ? next : fallback });
  }

  if (!existing) {
    await db().from("ctf_events").insert({
      type: "lead",
      page,
      label: group ? label : "sem grupo",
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
            email: email ?? undefined,
            externalId: id,
            custom: { content_name: MOINHO.label, content_category: MOINHO_CAMPAIGN, campaign: MOINHO_CAMPAIGN },
          }),
    ]);
  });

  return NextResponse.json({ ok: true, next });
}
