// Origem e canal de cada lead, iguais no admin, no CSV e no PDF.

type LeadLike = {
  campaign: string | null;
  source_page: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  fbclid?: string | null;
  gclid?: string | null;
  vip_group?: number | null;
};

/** utm_medium que contam como tráfego pago (anúncio). */
export const PAID_MEDIUMS = ["cpc", "ppc", "paid", "paid_social", "paidsocial", "paid-social", "ads", "ad", "anuncio", "anuncios", "trafego", "cpm"];

export const MOINHO_VIP_PAGE = "/moinho/grupo-vip";

/** Opções do filtro "Origem" (página/campanha). */
export const ORIGENS = [
  { value: "captura", label: "Captura (agendamento)" },
  { value: "black26", label: "Black 26" },
  { value: "moinho", label: "Moinho: todas as páginas" },
  { value: "moinho-landing", label: "Moinho: landing /moinho" },
  { value: "moinho-grupo", label: "Moinho: página do Grupo VIP" },
] as const;

/** Opções do filtro "Canal" (como a pessoa chegou). */
export const CANAIS = [
  { value: "pago", label: "Tráfego pago (anúncio)" },
  { value: "organico", label: "Orgânico / direto" },
] as const;

export function isPaid(l: LeadLike) {
  if (l.fbclid || l.gclid) return true;
  const m = (l.utm_medium ?? "").trim().toLowerCase();
  return m ? PAID_MEDIUMS.includes(m) : false;
}

export function originLabel(l: LeadLike) {
  if (l.campaign === "black26") return "Black 26";
  if (l.campaign === "moinho") return l.source_page === MOINHO_VIP_PAGE ? "Moinho: pág. Grupo VIP" : "Moinho: landing";
  return "Captura";
}

export function channelLabel(l: LeadLike) {
  if (isPaid(l)) return `Tráfego pago${l.utm_source ? ` (${l.utm_source})` : ""}`;
  return l.utm_source ? `Orgânico (${l.utm_source})` : "Orgânico / direto";
}

export const vipGroupLabel = (id: number | null | undefined) => (id ? `Grupo VIP #${String(id).padStart(2, "0")}` : "");
