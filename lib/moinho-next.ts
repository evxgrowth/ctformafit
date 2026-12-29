import type { AllSettings } from "./settings";
import { fillMessage, whatsappUrl } from "./whatsapp";

export type MoinhoNext = { kind: "grupo" | "whatsapp"; url: string };

/** Para onde vai quem entrou na lista VIP: o Grupo VIP (se o link estiver no painel) ou o WhatsApp da equipe. */
export function moinhoNext(s: AllSettings, firstName?: string): MoinhoNext {
  const link = s.moinho.vip_link.trim();
  if (/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+/.test(link)) return { kind: "grupo", url: link };
  const text = fillMessage(s.moinho.message, { nome: firstName || "" }).replace(/^Olá! Sou ,\s*/, "Olá! ").replace(/\s{2,}/g, " ");
  return { kind: "whatsapp", url: whatsappUrl(s.moinho.whatsapp || s.whatsapp.number, text) };
}
