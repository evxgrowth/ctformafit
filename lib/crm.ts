import "server-only";
import { db } from "./db";
import { getSettings, type AllSettings } from "./settings";
import { isValidBrPhone } from "./phone";
import { dayLabel, hourLabel } from "./schedule";
import { CAMPAIGNS, parseCampaign } from "./campaigns";
import { MOINHO, MOINHO_CAMPAIGN } from "./moinho";
import { vipGroupLabel } from "./lead-origin";

/** Contato da Moinho guardado até a conta da FF Moinho no EVX CRM ter token (Admin > Moinho VIP). */
export const MOINHO_CRM_WAITING = "Aguardando a conta da FF Moinho no EVX CRM (token não salvo ou envio desligado em Admin > Moinho VIP).";

export type LeadRow = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  completed: boolean;
  completed_at: string | null;
  visit_date: string | null;
  visit_hour: number | null;
  source_page: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  crm_status: string;
  crm_stage: string | null;
  crm_attempts: number;
  campaign: string | null;
  notes: string | null;
  vip_group: number | null;
  created_at: string;
  updated_at: string;
};

const RETRY_MINUTES = [1, 5, 15, 60, 240];

function clip(v: string | null | undefined, max: number) {
  if (!v) return undefined;
  const t = v.trim();
  return t ? t.slice(0, max) : undefined;
}

function cleanTags(tags: string[]) {
  return [...new Set(tags.map((t) => t.trim().slice(0, 40)).filter(Boolean))].slice(0, 20);
}

/** Lista VIP da unidade Moinho dos Ventos: sem agendamento; vai para a conta da FF Moinho no CRM. */
function buildMoinhoPayload(lead: LeadRow, s: AllSettings) {
  const group = vipGroupLabel(lead.vip_group);
  const extra: Record<string, string> = {
    lead_ref: lead.id,
    // Valor próprio: as regras "Visita agendada" e "Agendamento incompleto" da integração não pegam este lead.
    agendamento_status: "lista_vip",
    evento: group ? "grupo_vip" : "grupo_vip_sem_link",
    campanha: MOINHO.label,
    unidade: `${MOINHO.name} (${MOINHO.district})`,
    pagina_origem: lead.source_page || MOINHO.path,
  };
  if (group) extra.grupo_vip = group;
  if (lead.utm_content) extra.utm_content = lead.utm_content;
  if (lead.utm_term) extra.utm_term = lead.utm_term;
  return {
    stage: "lista_vip",
    body: {
      name: clip(lead.name, 120) || "Lead do site",
      phone: lead.phone!,
      email: clip(lead.email, 200),
      tags: cleanTags(group ? [...s.moinho.tags, group] : s.moinho.tags),
      interest: clip(s.moinho.interest, 120),
      unit: clip(s.moinho.crm_unit, 120),
      message: `${MOINHO.label}: entrou na lista VIP da inauguração da nova unidade (${MOINHO.district}, ${MOINHO.city}/${MOINHO.state}) pelo site${
        group ? ` e foi para o ${group} do WhatsApp` : ""
      }.`,
      utm_source: clip(lead.utm_source, 120),
      utm_medium: clip(lead.utm_medium, 120),
      utm_campaign: clip(lead.utm_campaign, 120),
      extra,
    },
  };
}

function buildPayload(lead: LeadRow, s: AllSettings) {
  if (lead.campaign === MOINHO_CAMPAIGN) return buildMoinhoPayload(lead, s);
  const stage = lead.completed ? "agendado" : "incompleto";
  const slot = lead.visit_date && lead.visit_hour !== null ? `${dayLabel(lead.visit_date)} às ${hourLabel(lead.visit_hour)}` : null;
  const baseMessage = lead.completed
    ? `Visita agendada pelo site para ${slot}.`
    : slot
      ? `Preencheu os dados e escolheu ${slot}, mas não confirmou o agendamento.`
      : "Preencheu nome e WhatsApp no site, mas não concluiu o agendamento.";

  const camp = parseCampaign(lead.campaign);
  const c = camp ? CAMPAIGNS[camp] : null;
  const message = c
    ? lead.completed
      ? `${c.label}: agendou aula experimental${slot ? ` para ${slot}` : ""}. Interesse: ${c.plan}.`
      : `${c.label}: preencheu os dados${slot ? ` e escolheu ${slot}` : ""}, mas não confirmou o agendamento. Interesse: ${c.plan}.`
    : baseMessage;

  const extra: Record<string, string> = {
    lead_ref: lead.id, // código fixo: remarcar atualiza o mesmo compromisso no CRM
    agendamento_status: stage,
    pagina_origem: lead.source_page || (c ? c.path : "/captura"),
  };
  if (c) {
    extra.campanha = c.label;
    extra.plano = c.plan;
  }
  if (lead.visit_date) extra.visita_data = lead.visit_date;
  if (lead.visit_hour !== null) extra.visita_hora = `${String(lead.visit_hour).padStart(2, "0")}:00`;
  if (lead.utm_content) extra.utm_content = lead.utm_content;
  if (lead.utm_term) extra.utm_term = lead.utm_term;

  return {
    stage,
    body: {
      name: clip(lead.name, 120) || "Lead do site",
      phone: lead.phone!,
      email: clip(lead.email, 200),
      tags: cleanTags(c ? (lead.completed ? s.crm.black.tags_completed : s.crm.black.tags_incomplete) : lead.completed ? s.crm.tags_completed : s.crm.tags_incomplete),
      interest: clip(c ? s.crm.black.interest : s.crm.interest, 120),
      unit: clip(s.crm.unit, 120),
      message: message.slice(0, 1000),
      utm_source: clip(lead.utm_source, 120),
      utm_medium: clip(lead.utm_medium, 120),
      utm_campaign: clip(lead.utm_campaign, 120),
      extra,
    },
  };
}

/** Envia um lead ao EVX CRM e grava o resultado (crm_status / crm_error). */
export async function sendLeadToCrm(leadId: string, settings?: AllSettings) {
  const s = settings ?? (await getSettings());
  const { data: lead } = await db().from("ctf_leads").select("*").eq("id", leadId).maybeSingle<LeadRow>();
  if (!lead) return { ok: false, error: "Lead não encontrado" };

  const update = (fields: Record<string, unknown>) => db().from("ctf_leads").update(fields).eq("id", leadId);

  // Moinho (Extremoz) vai para a conta da FF Moinho no CRM; o resto, para a conta da Forma Fit Jardins.
  const moinho = lead.campaign === MOINHO_CAMPAIGN;
  if (moinho && (!s.moinho.crm_enabled || !s.secrets.moinho_crm_token.trim())) {
    await update({ crm_status: "pendente", crm_error: MOINHO_CRM_WAITING, crm_next_try_at: null });
    return { ok: false, error: MOINHO_CRM_WAITING };
  }
  if (!moinho && !s.crm.enabled) return { ok: false, error: "Integração com o CRM desativada" };
  const token = (moinho ? s.secrets.moinho_crm_token : s.secrets.crm_token).trim();
  const endpoint = moinho ? s.moinho.crm_endpoint : s.crm.endpoint;
  if (!token) {
    await update({ crm_status: "erro", crm_error: "Token do CRM não configurado" });
    return { ok: false, error: "Token do CRM não configurado" };
  }
  if (!lead.name?.trim() || !lead.phone || !isValidBrPhone(lead.phone)) {
    await update({ crm_status: "ignorado", crm_error: "Sem nome ou WhatsApp válido" });
    return { ok: false, error: "Sem nome ou WhatsApp válido" };
  }

  const { stage, body } = buildPayload(lead, s);
  const attempts = (lead.crm_attempts ?? 0) + 1;
  const retryAt = new Date(Date.now() + RETRY_MINUTES[Math.min(attempts - 1, RETRY_MINUTES.length - 1)] * 60_000).toISOString();

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(text);
    } catch {}

    if (res.ok) {
      // O CRM ignora o mesmo telefone por 10 min. Se a etapa mudou (incompleto -> agendado),
      // reenviamos depois para o CRM receber o agendamento.
      if (json.duplicate && lead.crm_stage && lead.crm_stage !== stage) {
        await update({
          crm_status: "pendente",
          crm_error: "CRM recebeu este telefone há menos de 10 min; reenvio automático agendado",
          crm_attempts: attempts,
          crm_next_try_at: new Date(Date.now() + 11 * 60_000).toISOString(),
        });
        return { ok: true, duplicate: true };
      }
      await update({
        crm_status: "enviado",
        crm_stage: stage,
        crm_error: null,
        crm_attempts: attempts,
        crm_next_try_at: null,
        crm_sent_at: new Date().toISOString(),
        crm_lead_id: typeof json.lead_id === "string" ? json.lead_id : null,
      });
      return { ok: true };
    }

    const detail = (typeof json.error === "string" && json.error) || text.slice(0, 300) || res.statusText;
    const error = `HTTP ${res.status}: ${detail}`;
    const retryable = res.status === 429 || res.status >= 500;
    await update({
      crm_status: "erro",
      crm_error: error,
      crm_attempts: attempts,
      crm_next_try_at: retryable && attempts < 6 ? retryAt : null,
    });
    return { ok: false, error };
  } catch (e) {
    const error = `Falha de rede: ${e instanceof Error ? e.message : String(e)}`;
    await update({ crm_status: "erro", crm_error: error, crm_attempts: attempts, crm_next_try_at: attempts < 6 ? retryAt : null });
    return { ok: false, error };
  }
}

/** A pessoa fechou a aba sem concluir: manda o incompleto agora, sem esperar o tempo de inatividade. */
export async function sendIncompleteOnLeave(leadId: string) {
  const s = await getSettings();
  if (!s.crm.enabled || !s.crm.send_incomplete || !s.secrets.crm_token) return;
  const { data: lead } = await db().from("ctf_leads").select("completed, crm_status, name, phone").eq("id", leadId).maybeSingle();
  if (!lead || lead.completed || !["pendente", "erro"].includes(lead.crm_status)) return;
  if (!lead.name?.trim() || !lead.phone || !isValidBrPhone(lead.phone)) return;
  await sendLeadToCrm(leadId, s);
}

/** Filtro da fila: "na hora de tentar" E "conta com token" num único or (and(...) por combinação). */
function queueFilter(now: string, ctfOn: boolean, moinhoOn: boolean) {
  const due = ["crm_next_try_at.is.null", `crm_next_try_at.lte."${now}"`];
  const camp = ctfOn && moinhoOn ? [] : ctfOn ? ["campaign.is.null", `campaign.neq.${MOINHO_CAMPAIGN}`] : [`campaign.eq.${MOINHO_CAMPAIGN}`];
  if (!camp.length) return due.join(",");
  return due.flatMap((d) => camp.map((c) => `and(${d},${c})`)).join(",");
}

/**
 * Processa a fila: agendamentos ainda não entregues, falhas temporárias
 * e leads que pararam no meio do formulário há mais de X minutos.
 */
export async function syncPendingLeads(limit = 25, only?: "moinho") {
  const s = await getSettings();
  const ctfOn = !only && s.crm.enabled && Boolean(s.secrets.crm_token.trim());
  const moinhoOn = s.moinho.crm_enabled && Boolean(s.secrets.moinho_crm_token.trim());
  if (!ctfOn && !moinhoOn) return { processed: 0 };
  const now = new Date().toISOString();
  const staleBefore = new Date(Date.now() - s.crm.incomplete_delay_min * 60_000).toISOString();

  const ids = new Set<string>();

  const completed = await db()
    .from("ctf_leads")
    .select("id, crm_next_try_at")
    .eq("completed", true)
    .in("crm_status", ["pendente", "erro"])
    .lt("crm_attempts", 6)
    // Cada conta só entra na fila se o token dela estiver salvo (a Moinho espera a conta da FF Moinho).
    .or(queueFilter(now, ctfOn, moinhoOn))
    .order("updated_at", { ascending: true })
    .limit(limit);
  completed.data?.forEach((r) => ids.add(r.id));

  if (ctfOn && s.crm.send_incomplete) {
    const incomplete = await db()
      .from("ctf_leads")
      .select("id")
      .eq("completed", false)
      .in("crm_status", ["pendente", "erro"])
      .lt("crm_attempts", 6)
      .lte("updated_at", staleBefore)
      .or(`crm_next_try_at.is.null,crm_next_try_at.lte."${now}"`)
      .not("phone", "is", null)
      .order("updated_at", { ascending: true })
      .limit(limit);
    incomplete.data?.forEach((r) => ids.add(r.id));
  }

  let processed = 0;
  for (const id of [...ids].slice(0, limit)) {
    await sendLeadToCrm(id, s);
    processed++;
  }
  return { processed };
}
