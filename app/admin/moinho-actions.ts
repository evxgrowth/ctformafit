"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings, saveSetting } from "@/lib/settings";
import { syncPendingLeads, MOINHO_CRM_WAITING } from "@/lib/crm";
import { WA_INVITE } from "@/lib/vip-groups";
import type { ActionState } from "./actions";

const KEEP = "__manter__";
const txt = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);
const list = (v: string) =>
  v
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
const int = (f: FormData, k: string) => {
  const raw = txt(f, k, 12).replace(/\D/g, "");
  return raw ? Number(raw) : NaN;
};

function refresh() {
  revalidatePath("/admin/moinho");
  revalidatePath("/moinho");
  revalidatePath("/moinho/grupo-vip");
}

// ------------------------------------------------------------------ Grupos VIP

export async function saveVipGroupsAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const ids = f
    .getAll("gid")
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 10);
  if (!ids.length) return { error: "Nenhum grupo no formulário." };
  const rows = [];
  for (const id of ids) {
    const url = txt(f, `url_${id}`, 300);
    if (url && !WA_INVITE.test(url)) return { error: `O link do Grupo #${String(id).padStart(2, "0")} precisa ser um convite do WhatsApp (https://chat.whatsapp.com/...).` };
    const capacity = int(f, `capacity_${id}`);
    const joined = int(f, `joined_${id}`);
    if (!Number.isFinite(capacity) || capacity < 1 || capacity > 100000) return { error: `Limite do Grupo #${String(id).padStart(2, "0")} inválido (de 1 a 100.000).` };
    if (!Number.isFinite(joined) || joined < 0 || joined > 1000000) return { error: `Contador do Grupo #${String(id).padStart(2, "0")} inválido.` };
    rows.push({ id, name: txt(f, `name_${id}`, 60) || `Grupo VIP #${String(id).padStart(2, "0")}`, url, capacity, joined, updated_at: new Date().toISOString() });
  }
  if (!rows.some((r) => r.url)) return { error: "Deixe pelo menos um grupo com link, senão ninguém entra no Grupo VIP." };
  const { error } = await db().from("ctf_vip_groups").upsert(rows, { onConflict: "id" });
  if (error) {
    console.error("[moinho] grupos", error);
    return { error: "Não foi possível salvar os grupos agora. Tente de novo em alguns minutos." };
  }
  refresh();
  return { ok: true, message: "Grupos salvos. As próximas inscrições já seguem esses links e limites." };
}

// ------------------------------------------------------------------ CRM da FF Moinho

export async function saveMoinhoCrmAction(_: ActionState, f: FormData): Promise<ActionState> {
  await requireAdmin();
  const s = await getSettings();
  const endpoint = txt(f, "crm_endpoint", 300);
  if (!/^https:\/\//.test(endpoint)) return { error: "O endereço do CRM precisa começar com https://" };
  const tags = list(txt(f, "tags", 400));
  if (!tags.length) return { error: "Informe pelo menos uma etiqueta do CRM." };
  const token = txt(f, "moinho_crm_token", 1000);
  await saveSetting("moinho", {
    ...s.moinho,
    crm_enabled: f.get("crm_enabled") === "on",
    crm_endpoint: endpoint,
    crm_unit: txt(f, "crm_unit", 120),
    tags,
    interest: txt(f, "interest", 120) || s.moinho.interest,
  });
  if (token !== KEEP) await saveSetting("secrets", { ...s.secrets, moinho_crm_token: token });
  // Quem esperava a conta da FF Moinho volta para a fila do zero.
  if (token !== KEEP && token) {
    await db().from("ctf_leads").update({ crm_attempts: 0, crm_next_try_at: null }).eq("campaign", "moinho").in("crm_status", ["pendente", "erro"]);
  }
  refresh();
  return { ok: true, message: "CRM da FF Moinho salvo." };
}

export async function testMoinhoCrmAction(): Promise<ActionState> {
  await requireAdmin();
  const s = await getSettings();
  const token = s.secrets.moinho_crm_token.trim();
  if (!token) return { error: "Nenhum token da FF Moinho salvo ainda. Cole o token e clique em Salvar." };
  try {
    // Envio vazio de propósito: token válido = o CRM recusa os dados (400); inválido = 401. Nada é criado.
    const res = await fetch(s.moinho.crm_endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
    });
    if (res.status === 400 || res.status === 200) return { ok: true, message: "Conectado! O EVX CRM reconheceu o token da FF Moinho. Nenhum lead foi criado." };
    if (res.status === 401 || res.status === 403) return { error: "Token inválido ou desativado no EVX. Gere um novo na conta da FF Moinho e salve aqui." };
    if (res.status === 404) return { error: "Endereço de envio não encontrado (404)." };
    return { error: `O CRM respondeu com erro ${res.status}.` };
  } catch (e) {
    return { error: `Não foi possível falar com o CRM: ${e instanceof Error ? e.message : String(e)}` };
  }
}

/** Botão "Enviar ao CRM agora": manda todos os contatos da Moinho que ainda não foram. */
export async function sendMoinhoToCrmAction(): Promise<ActionState> {
  await requireAdmin();
  const s = await getSettings();
  if (!s.secrets.moinho_crm_token.trim()) return { error: `${MOINHO_CRM_WAITING} Salve o token abaixo para liberar o envio.` };
  if (!s.moinho.crm_enabled) return { error: "O envio para o CRM da FF Moinho está desligado. Ligue a chave abaixo e salve." };
  await db().from("ctf_leads").update({ crm_attempts: 0, crm_next_try_at: null }).eq("campaign", "moinho").in("crm_status", ["pendente", "erro"]);
  let total = 0;
  for (let round = 0; round < 10; round++) {
    const r = await syncPendingLeads(40, "moinho");
    total += r.processed;
    if (r.processed < 40) break;
  }
  const { count: errors } = await db().from("ctf_leads").select("id", { count: "exact", head: true }).eq("campaign", "moinho").eq("crm_status", "erro");
  refresh();
  revalidatePath("/admin/leads");
  if (!total) return { ok: true, message: "Nenhum contato pendente: todos já estão no CRM." };
  return (errors ?? 0) > 0
    ? { error: `${total} processado(s), ${errors} com erro. Veja o motivo na coluna CRM em Leads.` }
    : { ok: true, message: `${total} contato(s) enviado(s) ao CRM da FF Moinho.` };
}
