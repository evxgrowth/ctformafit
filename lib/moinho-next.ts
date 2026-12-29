import type { AllSettings } from "./settings";
import { fillMessage, whatsappUrl } from "./whatsapp";

export type MoinhoNext = { kind: "grupo" | "whatsapp"; url: string };

/**
 * Saída de quem entrou na lista VIP quando não há Grupo VIP com link (Admin > Moinho VIP):
 * o WhatsApp da equipe com a mensagem da unidade. Com grupo, o destino vem do rodízio (lib/vip-groups.ts).
 */
export function moinhoWhatsapp(s: AllSettings, firstName?: string): MoinhoNext {
  const text = fillMessage(s.moinho.message, { nome: firstName || "" }).replace(/^Olá! Sou ,\s*/, "Olá! ").replace(/\s{2,}/g, " ");
  return { kind: "whatsapp", url: whatsappUrl(s.moinho.whatsapp || s.whatsapp.number, text) };
}
