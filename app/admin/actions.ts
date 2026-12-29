"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endSession, requireAdmin, startSession } from "@/lib/auth";
import { getSettings, saveSetting } from "@/lib/settings";
import { sendLeadToCrm, syncPendingLeads } from "@/lib/crm";
import { onlyDigits, toWhatsappNumber } from "@/lib/phone";
import { ACTION_LABELS, BUTTONS, type ButtonAction, type ButtonOverrides } from "@/lib/buttons";

export type ActionState = { ok?: boolean; error?: string; message?: string } | undefined;

const txt = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
const list = (v: string) =>
  v
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

function refreshSite() {
  revalidatePath("/", "layout");
}

// ------------------------------------------------------------------ sessão

export async function loginAction(_: ActionState, f: FormData): Promise<ActionState> {
  const email = txt(f, "email", 200).toLowerCase();
  const password = String(f.get("password") ?? "");
  const { data: admin, error: dbError } = await db().from("ctf_admins").select("*").eq("email", email).maybeSingle();
  if (dbError) return { error: "Banco de dados fora do ar. Tente de novo em alguns minutos." };
  if (!admin || !(await bcrypt.compare(password, admin.password_hash))) return { error: "E-mail ou senha incorretos." };
  await db().from("ctf_admins").update({ last_login_at: new Date().toISOString() }).eq("id", admin.id);
  await startSession({ sub: admin.id, email: admin.email, name: admin.name });
  redirect("/admin");
}

export async function setupAction(_: ActionState, f: FormData): Promise<ActionState> {
  const { count, error: countError } = await db().from("ctf_admins").select("id", { count: "exact", head: true });
  if (countError) return { error: "Banco de dados fora do ar. Tente de novo em alguns minutos." };
  if ((count ?? 0) > 0) return { error: "O primeiro administrador já foi criado. Faça login." };
  const name = txt(f, "name", 120);
  const email = txt(f, "email", 200).toLowerCase();
  const password = String(f.get("password") ?? "");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Preencha nome e e-mail válidos." };
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." };
  const { data, error } = await db()
    .from("ctf_admins")
    .insert({ name, email, password_hash: await bcrypt.hash(password, 10) })
    .select()
    .single();
  if (error) return { error: error.message };
  await startSession({ sub: data.id, email: data.email, name: data.name });
  redirect("/admin");
}

export async function logoutAction() {
  await endSession();
  redirect("/admin/login");
}

// ------------------------------------------------------------------ WhatsApp

export async function saveWhatsappAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const digits = onlyDigits(txt(f, "number", 30));
  if (digits.length < 10) return { error: "Número inválido. Use DDD + número, ex.: 84 99840-6056." };
  const messages = {
    experimental: txt(f, "experimental", 600),
    matricula: txt(f, "matricula", 600),
    aluno: txt(f, "aluno", 600),
    contato: txt(f, "contato", 600),
    conhecer: txt(f, "conhecer", 600),
    agendamento: txt(f, "agendamento", 600),
  };
  if (Object.values(messages).some((m) => !m)) return { error: "Nenhuma mensagem pode ficar vazia." };
  await saveSetting("whatsapp", { number: toWhatsappNumber(digits), messages });
  refreshSite();
  return { ok: true, message: "WhatsApp e mensagens salvos. O site já está usando os novos dados." };
}

// ------------------------------------------------------------------ Unidade Moinho (Extremoz)

export async function saveMoinhoAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const vip = txt(f, "vip_link", 300);
  if (vip && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+/.test(vip)) {
    return { error: "O link do Grupo VIP precisa ser um convite do WhatsApp, começando com https://chat.whatsapp.com/" };
  }
  const digits = onlyDigits(txt(f, "whatsapp", 30));
  if (digits && digits.length < 10) return { error: "Número inválido. Use DDD + número, ex.: 84 99840-6056, ou deixe vazio." };
  const message = txt(f, "message", 600);
  if (!message) return { error: "A mensagem do WhatsApp não pode ficar vazia." };
  const tags = list(txt(f, "tags", 400));
  if (!tags.length) return { error: "Informe pelo menos uma etiqueta do CRM." };
  await saveSetting("moinho", {
    vip_link: vip,
    whatsapp: digits ? toWhatsappNumber(digits) : "",
    message,
    interest: txt(f, "interest", 120) || "Nova unidade Extremoz (Moinho dos Ventos)",
    tags,
  });
  revalidatePath("/moinho");
  return { ok: true, message: "Unidade Moinho salva. A página /moinho já usa os dados novos." };
}

// ------------------------------------------------------------------ Botões

export async function saveButtonsAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const overrides: ButtonOverrides = {};
  for (const b of BUTTONS) {
    const site = txt(f, `${b.id}.site`, 60);
    const captura = txt(f, `${b.id}.captura`, 60);
    const message = txt(f, `${b.id}.message`, 20) as ButtonAction;
    const o: ButtonOverrides[string] = {};
    if (b.site && site && site !== b.site) o.site = site;
    if (b.captura && captura && captura !== b.captura) o.captura = captura;
    if (b.site && message in ACTION_LABELS && message !== b.message) o.message = message;
    if (Object.keys(o).length) overrides[b.id] = o;
  }
  await saveSetting("buttons", overrides);
  refreshSite();
  return { ok: true, message: "Botões salvos. O site já está com os textos novos." };
}

// ------------------------------------------------------------------ Pixels / integrações

const KEEP = "__manter__";

export async function saveTrackingAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const s = await getSettings();
  const pixel = onlyDigits(txt(f, "meta_pixel_id", 30));
  const ga4 = txt(f, "ga4_id", 30).toUpperCase();
  const ads = txt(f, "google_ads_id", 30).toUpperCase();
  const gtm = txt(f, "gtm_id", 30).toUpperCase();
  if (ga4 && !/^G-[A-Z0-9]+$/.test(ga4)) return { error: "O ID do GA4 começa com G- (ex.: G-ABC123XYZ)." };
  if (ads && !/^AW-\d+$/.test(ads)) return { error: "O ID do Google Ads começa com AW- (ex.: AW-123456789)." };
  if (gtm && !/^GTM-[A-Z0-9]+$/.test(gtm)) return { error: "O ID do Tag Manager começa com GTM-." };

  await saveSetting("tracking", {
    meta_pixel_id: pixel,
    meta_test_event_code: txt(f, "meta_test_event_code", 40),
    ga4_id: ga4,
    gtm_id: gtm,
    google_ads_id: ads,
    google_ads_label_lead: txt(f, "google_ads_label_lead", 80),
    google_ads_label_schedule: txt(f, "google_ads_label_schedule", 80),
    google_ads_label_contact: txt(f, "google_ads_label_contact", 80),
  });

  const secret = (k: "meta_capi_token" | "ga4_api_secret") => {
    const v = txt(f, k, 1000);
    return v === KEEP ? s.secrets[k] : v;
  };
  await saveSetting("secrets", { ...s.secrets, meta_capi_token: secret("meta_capi_token"), ga4_api_secret: secret("ga4_api_secret") });
  refreshSite();
  revalidatePath("/admin/integracoes");
  return { ok: true, message: "Pixels e APIs de conversão salvos." };
}

export async function saveCrmAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const s = await getSettings();
  const endpoint = txt(f, "endpoint", 300);
  if (!/^https:\/\//.test(endpoint)) return { error: "O endereço do CRM precisa começar com https://" };
  const token = txt(f, "crm_token", 1000);
  await saveSetting("crm", {
    enabled: f.get("enabled") === "on",
    endpoint,
    interest: txt(f, "interest", 120),
    unit: txt(f, "unit", 120),
    tags_completed: list(txt(f, "tags_completed", 800)),
    tags_incomplete: list(txt(f, "tags_incomplete", 800)),
    send_incomplete: f.get("send_incomplete") === "on",
    incomplete_delay_min: Math.min(240, Math.max(5, Number(txt(f, "incomplete_delay_min", 5)) || 30)),
    black: {
      interest: txt(f, "black_interest", 120),
      tags_completed: list(txt(f, "black_tags_completed", 800)),
      tags_incomplete: list(txt(f, "black_tags_incomplete", 800)),
    },
  });
  if (token !== KEEP) await saveSetting("secrets", { ...s.secrets, crm_token: token });
  revalidatePath("/admin/integracoes");
  return { ok: true, message: "Integração com o CRM salva." };
}

async function postToCrm(body: unknown) {
  const s = await getSettings();
  const token = s.secrets.crm_token.trim();
  if (!token) return { status: 0, text: "", error: "Nenhum token salvo. Cole o token do EVX e clique em Salvar integração." };
  try {
    const res = await fetch(s.crm.endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    return { status: res.status, text: (await res.text()).slice(0, 300), error: "" };
  } catch (e) {
    return { status: 0, text: "", error: `Não foi possível falar com o CRM: ${e instanceof Error ? e.message : String(e)}` };
  }
}

/**
 * Teste sem criar nada no CRM: manda um envio vazio de propósito.
 * Token válido = o CRM recusa os dados (400). Token inválido = 401.
 */
export async function testCrmConnectionAction(): Promise<ActionState> {
  await requireAdmin();
  const r = await postToCrm({});
  if (r.error) return { error: r.error };
  if (r.status === 400 || r.status === 200) return { ok: true, message: "Conectado! O EVX CRM reconheceu o token. Nenhum lead foi criado neste teste." };
  if (r.status === 401 || r.status === 403) return { error: "Token inválido ou desativado no EVX. Gere um novo token no EVX e salve aqui." };
  if (r.status === 429) return { error: "O CRM pediu para esperar (muitos envios). Tente de novo em 1 minuto." };
  if (r.status === 404) return { error: "Endereço de envio não encontrado (404). Confira o campo Endereço de envio." };
  return { error: `O CRM respondeu com erro ${r.status}. ${r.text}` };
}

/** Cria um lead de teste de verdade no CRM (com o WhatsApp do próprio CT). */
export async function sendCrmTestLeadAction(black = false): Promise<ActionState> {
  await requireAdmin();
  const s = await getSettings();
  const r = await postToCrm({
    name: black ? "TESTE - Black Friday site CT Forma Fit" : "TESTE - Integração site CT Forma Fit",
    phone: s.whatsapp.number.replace(/^55/, ""),
    tags: black ? s.crm.black.tags_completed : ["Teste integração site"],
    interest: (black ? s.crm.black.interest : s.crm.interest) || undefined,
    ...(black ? { extra: { campanha: "Black Friday 26", plano: "Plano Anual Musculação + Hyrox", pagina_origem: "/black26" } } : {}),
    unit: s.crm.unit || undefined,
    message: "Lead de teste enviado pelo painel do site. Pode excluir.",
    utm_source: "teste",
    utm_campaign: "teste_integracao",
  });
  if (r.error) return { error: r.error };
  if (r.status === 200) {
    const dup = r.text.includes('"duplicate":true');
    return {
      ok: true,
      message: dup
        ? "O CRM recebeu, mas ignorou por ser repetido (mesmo telefone em menos de 10 min). A conexão está funcionando."
        : "Lead de teste criado no EVX com o nome “TESTE - Integração site CT Forma Fit”. Confira lá e depois exclua.",
    };
  }
  if (r.status === 401 || r.status === 403) return { error: "Token inválido ou desativado no EVX." };
  return { error: `O CRM respondeu com erro ${r.status}. ${r.text}` };
}

export async function saveLeadNotesAction(id: string, notes: string): Promise<ActionState> {
  await requireAdmin();
  const { error } = await db()
    .from("ctf_leads")
    .update({ notes: notes.trim().slice(0, 1000) || null })
    .eq("id", id);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function syncCrmNowAction(): Promise<ActionState> {
  await requireAdmin();
  const r = await syncPendingLeads(40);
  revalidatePath("/admin/leads");
  return { ok: true, message: `${r.processed} lead(s) processado(s).` };
}

// ------------------------------------------------------------------ Agenda

export async function saveScheduleAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const weekdays = f.getAll("weekdays").map(Number).filter((n) => n >= 0 && n <= 6);
  const start = Number(f.get("start_hour"));
  const end = Number(f.get("end_hour"));
  const lead = Number(f.get("min_lead_minutes"));
  if (!(start >= 0 && end <= 23 && start <= end)) return { error: "Horário inicial precisa ser menor que o final." };
  await saveSetting("schedule", {
    weekdays,
    start_hour: start,
    end_hour: end,
    min_lead_minutes: Math.max(0, Math.min(1440, lead || 0)),
    block_holidays: f.get("block_holidays") === "on",
    block_optional_holidays: f.get("block_optional_holidays") === "on",
  });
  revalidatePath("/admin/agenda");
  return { ok: true, message: "Regras da agenda salvas." };
}

/** kind = null remove a exceção e volta à regra padrão. */
export async function setOverrideAction(date: string, hour: number | null, kind: "block" | "open" | null) {
  await requireAdmin();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  let del = db().from("ctf_availability_overrides").delete().eq("date", date);
  del = hour === null ? del.is("hour", null) : del.eq("hour", hour);
  await del;
  if (kind) await db().from("ctf_availability_overrides").insert({ date, hour, kind });
  revalidatePath("/admin/agenda");
}

// ------------------------------------------------------------------ Leads

export async function resendLeadAction(id: string): Promise<ActionState> {
  await requireAdmin();
  await db().from("ctf_leads").update({ crm_attempts: 0 }).eq("id", id);
  const r = await sendLeadToCrm(id);
  revalidatePath("/admin/leads");
  return r.ok ? { ok: true, message: "Enviado ao CRM." } : { error: r.error };
}

export async function deleteLeadAction(id: string) {
  await requireAdmin();
  await db().from("ctf_leads").delete().eq("id", id);
  revalidatePath("/admin/leads");
}

// ------------------------------------------------------------------ Admins

export async function addAdminAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = txt(f, "name", 120);
  const email = txt(f, "email", 200).toLowerCase();
  const password = String(f.get("password") ?? "");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Preencha nome e e-mail válidos." };
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." };
  const { error } = await db().from("ctf_admins").insert({ name, email, password_hash: await bcrypt.hash(password, 10) });
  if (error) return { error: error.code === "23505" ? "Já existe um administrador com esse e-mail." : error.message };
  revalidatePath("/admin/usuarios");
  return { ok: true, message: `${name} agora é administrador. Envie o e-mail e a senha por um canal seguro.` };
}

export async function removeAdminAction(id: string): Promise<ActionState> {
  const me = await requireAdmin();
  if (id === me.sub) return { error: "Você não pode remover a si mesmo." };
  const { count } = await db().from("ctf_admins").select("id", { count: "exact", head: true });
  if ((count ?? 0) <= 1) return { error: "Precisa existir pelo menos um administrador." };
  await db().from("ctf_admins").delete().eq("id", id);
  revalidatePath("/admin/usuarios");
  return { ok: true };
}

export async function changePasswordAction(_: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const current = String(f.get("current") ?? "");
  const next = String(f.get("next") ?? "");
  if (next.length < 8) return { error: "A nova senha precisa ter pelo menos 8 caracteres." };
  const { data } = await db().from("ctf_admins").select("password_hash").eq("id", me.sub).single();
  if (!data || !(await bcrypt.compare(current, data.password_hash))) return { error: "Senha atual incorreta." };
  await db().from("ctf_admins").update({ password_hash: await bcrypt.hash(next, 10) }).eq("id", me.sub);
  return { ok: true, message: "Senha alterada." };
}

// ------------------------------------------------------------------ NPS

export async function saveNpsAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const professors = [...new Set(String(f.get("professors") ?? "").split(/[\r\n,]+/).map((p) => p.trim().slice(0, 60)).filter(Boolean))].slice(0, 30);
  const url = (k: string) => {
    const v = txt(f, k, 400);
    return v && !/^https:\/\//i.test(v) ? null : v;
  };
  const google = url("google_review_url");
  const instagram = url("instagram_url");
  if (google === null || instagram === null) return { error: "Os links precisam começar com https://" };
  await saveSetting("nps", { professors, google_review_url: google, instagram_url: instagram });
  revalidatePath("/admin/nps");
  revalidatePath("/pesquisa");
  return { ok: true, message: "Pesquisa atualizada. O link do aluno já usa os dados novos." };
}
