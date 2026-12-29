import "server-only";
import { db, dbConfigured } from "./db";
import type { ButtonOverrides } from "./buttons";
import { NPS_DEFAULTS, type NpsSettings } from "./nps";

export type WhatsappSettings = {
  number: string;
  messages: {
    experimental: string;
    matricula: string;
    aluno: string;
    contato: string;
    conhecer: string;
    agendamento: string;
  };
};

export type TrackingSettings = {
  meta_pixel_id: string;
  meta_test_event_code: string;
  ga4_id: string;
  gtm_id: string;
  google_ads_id: string;
  google_ads_label_lead: string;
  google_ads_label_schedule: string;
  google_ads_label_contact: string;
};

export type SecretSettings = {
  meta_capi_token: string;
  ga4_api_secret: string;
  crm_token: string;
  /** Token do EVX CRM da conta FF Moinho (unidade de Extremoz), separada da Forma Fit Jardins. */
  moinho_crm_token: string;
};

export type CrmSettings = {
  enabled: boolean;
  endpoint: string;
  interest: string;
  unit: string;
  tags_completed: string[];
  tags_incomplete: string[];
  send_incomplete: boolean;
  incomplete_delay_min: number;
  /** Campanha Black Friday 26 (leads vindos de /black26). */
  black: { interest: string; tags_completed: string[]; tags_incomplete: string[] };
};

export type ScheduleSettings = {
  weekdays: number[]; // 0 = domingo ... 6 = sábado
  start_hour: number;
  end_hour: number;
  min_lead_minutes: number;
  block_holidays: boolean;
  block_optional_holidays: boolean;
};

/**
 * Nova unidade Moinho dos Ventos (Extremoz), páginas /moinho e /moinho/grupo-vip.
 * Os links dos Grupos VIP (com o rodízio de 1.000 por grupo) ficam na tabela ctf_vip_groups, em Admin > Moinho VIP.
 */
export type MoinhoSettings = {
  /** Número que recebe quem entra na lista quando não há grupo com link (vazio = o número do site). */
  whatsapp: string;
  /** Mensagem que já vai escrita no WhatsApp quando não há grupo. Pode usar {nome}. */
  message: string;
  interest: string;
  tags: string[];
  /** Envio ao EVX CRM da conta FF Moinho (liga depois de salvar o token). */
  crm_enabled: boolean;
  crm_endpoint: string;
  crm_unit: string;
};

export type AllSettings = {
  whatsapp: WhatsappSettings;
  tracking: TrackingSettings;
  secrets: SecretSettings;
  crm: CrmSettings;
  schedule: ScheduleSettings;
  buttons: ButtonOverrides;
  nps: NpsSettings;
  moinho: MoinhoSettings;
};

export const DEFAULTS: AllSettings = {
  whatsapp: {
    number: "5584998406056",
    messages: {
      experimental: "Olá! Vim pelo site e quero agendar uma aula experimental no CT Forma Fit.",
      matricula: "Olá! Vim pelo site e quero fazer minha matrícula no CT Forma Fit.",
      aluno: "Olá! Já sou aluno(a) do CT Forma Fit e gostaria de falar com a recepção.",
      contato: "Olá! Vim pelo site do CT Forma Fit e gostaria de mais informações.",
      conhecer: "Olá! Vim pelo site e quero conhecer a estrutura do CT Forma Fit.",
      agendamento: "Olá! Agendei uma visita no CT FormaFit pelo site.",
    },
  },
  tracking: {
    meta_pixel_id: "",
    meta_test_event_code: "",
    ga4_id: "",
    gtm_id: "",
    google_ads_id: "",
    google_ads_label_lead: "",
    google_ads_label_schedule: "",
    google_ads_label_contact: "",
  },
  secrets: { meta_capi_token: "", ga4_api_secret: "", crm_token: "", moinho_crm_token: "" },
  crm: {
    enabled: true,
    endpoint: "https://tyrdllhgrojmpvodbrth.supabase.co/functions/v1/landing-lead",
    interest: "Musculação",
    unit: "",
    tags_completed: ["Landing Page", "Visita agendada"],
    tags_incomplete: ["Landing Page", "Agendamento incompleto"],
    send_incomplete: true,
    incomplete_delay_min: 30,
    black: {
      interest: "Plano Anual Musculação + Hyrox",
      tags_completed: ["Black Friday", "Landing Page"],
      tags_incomplete: ["Black Friday", "Landing Page", "Agendamento incompleto"],
    },
  },
  schedule: {
    weekdays: [1, 2, 3, 4, 5],
    start_hour: 6,
    end_hour: 20,
    min_lead_minutes: 60,
    block_holidays: true,
    block_optional_holidays: false,
  },
  buttons: {},
  nps: NPS_DEFAULTS,
  moinho: {
    whatsapp: "",
    message: "Olá! Sou {nome}, entrei na lista VIP da Forma Fit Extremoz (Moinho dos Ventos) pelo site e quero saber das novidades da inauguração.",
    interest: "Nova unidade Extremoz (Moinho dos Ventos)",
    tags: ["Landing Page", "Lista VIP Moinho"],
    crm_enabled: false,
    crm_endpoint: "https://tyrdllhgrojmpvodbrth.supabase.co/functions/v1/landing-lead",
    crm_unit: "",
  },
};

type Key = keyof AllSettings;

function merge<T>(base: T, value: unknown): T {
  if (!value || typeof value !== "object" || Array.isArray(value)) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const b = (base as Record<string, unknown>)[k];
    if (b && typeof b === "object" && !Array.isArray(b)) out[k] = merge(b, v);
    else if (v !== undefined && v !== null) out[k] = v;
  }
  return out as T;
}

export async function getSettings(): Promise<AllSettings> {
  if (!dbConfigured()) return structuredClone(DEFAULTS);
  try {
    const { data, error } = await db().from("ctf_settings").select("key, value");
    if (error) throw error;
    const result = structuredClone(DEFAULTS);
    for (const row of data ?? []) {
      const key = row.key as Key;
      if (key in result) (result as Record<Key, unknown>)[key] = merge(result[key], row.value);
    }
    if (!result.secrets.crm_token && process.env.EVX_CRM_TOKEN) result.secrets.crm_token = process.env.EVX_CRM_TOKEN;
    return result;
  } catch (e) {
    console.error("[settings] usando padrões:", e);
    return structuredClone(DEFAULTS);
  }
}

export async function saveSetting<K extends Key>(key: K, value: AllSettings[K]) {
  const { error } = await db()
    .from("ctf_settings")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw error;
}

/** Só o que pode ir para o navegador. */
export type PublicSettings = { whatsapp: WhatsappSettings; tracking: TrackingSettings; buttons: ButtonOverrides; serverGa4: boolean };

export function toPublic(s: AllSettings): PublicSettings {
  return { whatsapp: s.whatsapp, tracking: s.tracking, buttons: s.buttons, serverGa4: Boolean(s.secrets.ga4_api_secret && s.tracking.ga4_id) };
}
