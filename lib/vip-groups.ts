import "server-only";
import { db } from "./db";

/** Grupos VIP do WhatsApp da Forma Fit Moinho (tabela ctf_vip_groups, rodízio por limite de inscrições). */
export type VipGroup = { id: number; name: string; url: string; capacity: number; joined: number; updated_at: string };

export const WA_INVITE = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,}/;

export async function getVipGroups(): Promise<VipGroup[]> {
  const { data, error } = await db().from("ctf_vip_groups").select("*").order("id");
  if (error) throw error;
  return (data ?? []) as VipGroup[];
}

/** Grupo que vai receber a próxima inscrição (o primeiro com link e vaga; todos cheios = o último com link). */
export function activeGroup(groups: VipGroup[]): VipGroup | null {
  const withLink = groups.filter((g) => WA_INVITE.test(g.url));
  return withLink.find((g) => g.joined < g.capacity) ?? withLink.at(-1) ?? null;
}

/** Tem pelo menos um grupo com link? (decide o texto da página; erro de banco = considera que tem). */
export async function hasVipGroup(): Promise<boolean> {
  try {
    return (await getVipGroups()).some((g) => WA_INVITE.test(g.url));
  } catch {
    return true;
  }
}

/** Reserva a vaga no grupo da vez (função ctf_vip_assign, com trava no banco) e devolve o grupo. */
export async function assignVipGroup(): Promise<{ id: number; url: string; name: string } | null> {
  const { data, error } = await db().rpc("ctf_vip_assign");
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row ? { id: row.group_id, url: row.group_url, name: row.group_name } : null;
}

export async function getVipGroup(id: number): Promise<{ id: number; url: string; name: string } | null> {
  const { data } = await db().from("ctf_vip_groups").select("id, url, name").eq("id", id).maybeSingle();
  return data && WA_INVITE.test(data.url) ? data : null;
}

