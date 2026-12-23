// Pesquisa de satisfação (NPS completo) do CT Forma Fit.
// Este arquivo é o ÚNICO lugar das perguntas: a página do aluno, a API (validação), o painel e o CSV leem daqui.
// Mudou uma pergunta? Mude aqui. Chave nova de nota não precisa de migração (as notas ficam em ratings jsonb).

export type Option = { value: string; label: string };

export const NPS_SCALE = Array.from({ length: 11 }, (_, i) => i); // 0..10

/** Escala das notas dos atributos (1 a 5). */
export const RATING_LABELS = ["Péssimo", "Ruim", "Regular", "Bom", "Ótimo"] as const;
export const RATING_EMOJI = ["😡", "😕", "😐", "🙂", "😍"] as const;
/** Valor gravado quando a pessoa marca "Não uso". */
export const NA = 0;

export type Attribute = { key: string; label: string; short: string; na?: string };
export type AttributeGroup = { key: string; title: string; subtitle: string; items: Attribute[] };

export const GROUPS: AttributeGroup[] = [
  {
    key: "professores",
    title: "Professores",
    subtitle: "Pense no dia a dia do treino com a equipe.",
    items: [
      { key: "prof_atencao", label: "Atenção e simpatia dos professores", short: "Atenção do professor" },
      { key: "prof_tecnica", label: "Correção da execução dos exercícios", short: "Correção da execução" },
      { key: "prof_treino", label: "Treino atualizado e ajustado ao seu objetivo", short: "Treino atualizado" },
      { key: "prof_botao", label: "Rapidez quando você aperta o botão de chamada", short: "Botão de chamada", na: "Nunca usei" },
    ],
  },
  {
    key: "recepcao",
    title: "Recepção",
    subtitle: "Quem te recebe e resolve as coisas do plano.",
    items: [
      { key: "rec_simpatia", label: "Simpatia e educação da recepção", short: "Simpatia da recepção" },
      { key: "rec_agilidade", label: "Agilidade para resolver (plano, pagamento, dúvidas)", short: "Agilidade da recepção" },
    ],
  },
  {
    key: "ambiente",
    title: "Ambiente",
    subtitle: "Como o CT está no seu horário.",
    items: [
      { key: "amb_limpeza", label: "Limpeza e higiene do salão e dos aparelhos", short: "Limpeza e higiene" },
      { key: "amb_banheiros", label: "Banheiros e vestiários", short: "Banheiros e vestiários" },
      { key: "amb_agua", label: "Água e bebedouros", short: "Água e bebedouros" },
      { key: "amb_clima", label: "Climatização e ventilação", short: "Climatização" },
      { key: "amb_musica", label: "Música e clima do treino", short: "Música" },
    ],
  },
  {
    key: "equipamentos",
    title: "Equipamentos",
    subtitle: "Aparelhos, pesos e espaço para treinar.",
    items: [
      { key: "eq_variedade", label: "Quantidade e variedade de aparelhos", short: "Variedade de aparelhos" },
      { key: "eq_manutencao", label: "Manutenção (tudo funcionando)", short: "Manutenção" },
      { key: "eq_lotacao", label: "Lotação no seu horário (dá pra treinar sem esperar)", short: "Lotação no horário" },
      { key: "eq_organizacao", label: "Organização (pesos e anilhas no lugar)", short: "Organização" },
    ],
  },
  {
    key: "extras",
    title: "Diferenciais",
    subtitle: "Marque “Não uso” no que não faz parte da sua rotina.",
    items: [
      { key: "ex_estacionamento", label: "Estacionamento e segurança", short: "Estacionamento", na: "Não uso" },
      { key: "ex_lounge", label: "Lounge, máquina de pré-treino e de gelo", short: "Lounge e pré-treino", na: "Não uso" },
      { key: "ex_avaliacao", label: "Bioimpedância e nutricionista", short: "Bioimpedância e nutri", na: "Não uso" },
      { key: "ex_kids", label: "Espaço Kids", short: "Espaço Kids", na: "Não uso" },
    ],
  },
  {
    key: "valor",
    title: "Resultado e valor",
    subtitle: "Vale o que você investe?",
    items: [
      { key: "val_resultado", label: "Resultados que você está tendo", short: "Resultados" },
      { key: "val_custo", label: "Custo-benefício (o que paga x o que recebe)", short: "Custo-benefício" },
    ],
  },
];

export const ATTRIBUTES: (Attribute & { group: string })[] = GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.key })));
export const ATTRIBUTE_KEYS = new Set(ATTRIBUTES.map((a) => a.key));

export const TENURE: Option[] = [
  { value: "lt1m", label: "Menos de 1 mês" },
  { value: "1-3m", label: "1 a 3 meses" },
  { value: "3-6m", label: "3 a 6 meses" },
  { value: "6-12m", label: "6 meses a 1 ano" },
  { value: "gt1y", label: "Mais de 1 ano" },
];

export const FREQUENCY: Option[] = [
  { value: "1-2", label: "1 a 2 vezes por semana" },
  { value: "3-4", label: "3 a 4 vezes por semana" },
  { value: "5+", label: "5 vezes ou mais" },
  { value: "voltando", label: "Tô voltando agora" },
];

// Faixas do horário real do CT (seg a sex 5h à meia-noite; sáb 8h-18h; dom e feriado 9h-15h).
export const TRAINING_TIME: Option[] = [
  { value: "05-07", label: "Bem cedo (5h às 7h)" },
  { value: "07-11", label: "Manhã (7h às 11h)" },
  { value: "11-14", label: "Hora do almoço (11h às 14h)" },
  { value: "14-18", label: "Tarde (14h às 18h)" },
  { value: "18-21", label: "Noite (18h às 21h)" },
  { value: "21-24", label: "Fim da noite (21h à meia-noite)" },
  { value: "fds", label: "Mais no fim de semana" },
  { value: "varia", label: "Varia muito" },
];

export const GOAL: Option[] = [
  { value: "emagrecer", label: "Emagrecer" },
  { value: "massa", label: "Ganhar massa muscular" },
  { value: "saude", label: "Saúde e qualidade de vida" },
  { value: "performance", label: "Condicionamento e performance" },
  { value: "hyrox", label: "Hyrox ou competição" },
  { value: "reabilitacao", label: "Reabilitação ou dor" },
];

export const CHURN: Option[] = [
  { value: "nao", label: "Não, tô firme 💪" },
  { value: "talvez", label: "Talvez" },
  { value: "sim", label: "Sim, provavelmente" },
];

export const CHURN_REASONS: Option[] = [
  { value: "preco", label: "Preço" },
  { value: "lotacao", label: "Lotação ou horário" },
  { value: "resultado", label: "Não tô tendo resultado" },
  { value: "atendimento", label: "Atendimento" },
  { value: "estrutura", label: "Estrutura ou equipamentos" },
  { value: "tempo", label: "Falta de tempo" },
  { value: "mudanca", label: "Vou mudar de bairro ou cidade" },
  { value: "saude", label: "Saúde ou lesão" },
  { value: "outro", label: "Outro motivo" },
];

/** Origem do link (QR na recepção, no banheiro etc.). Valor desconhecido vira "outro". */
export const SOURCES: Option[] = [
  { value: "geral", label: "Link geral" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "recepcao", label: "QR da recepção" },
  { value: "salao", label: "QR do salão" },
  { value: "vestiario", label: "QR do vestiário" },
  { value: "bebedouro", label: "QR do bebedouro" },
  { value: "instagram", label: "Instagram" },
  { value: "outro", label: "Outro" },
];

export const PROF_NONE = "__varia__";

export type NpsSettings = {
  /** Nomes dos professores, na ordem em que aparecem para o aluno. Vazio = pergunta não aparece. */
  professors: string[];
  /** Link de avaliação no Google (aparece no fim para quem deu 9 ou 10). */
  google_review_url: string;
  instagram_url: string;
};

export const NPS_DEFAULTS: NpsSettings = {
  professors: [],
  google_review_url: "",
  instagram_url: "https://www.instagram.com/ctformafit_jardins/",
};

export type Ratings = Record<string, number>;

export type NpsAnswers = {
  nps: number | null;
  nps_reason: string | null;
  tenure: string | null;
  frequency: string | null;
  training_time: string | null;
  goal: string | null;
  professor: string | null;
  ratings: Ratings;
  churn_risk: string | null;
  churn_reasons: string[];
  churn_text: string | null;
  golden: string | null;
  contact_name: string | null;
  contact_phone: string | null;
};

export const EMPTY_ANSWERS: NpsAnswers = {
  nps: null,
  nps_reason: null,
  tenure: null,
  frequency: null,
  training_time: null,
  goal: null,
  professor: null,
  ratings: {},
  churn_risk: null,
  churn_reasons: [],
  churn_text: null,
  golden: null,
  contact_name: null,
  contact_phone: null,
};

export const npsBand = (n: number) => (n >= 9 ? "promotor" : n >= 7 ? "neutro" : "detrator");

export const labelOf = (opts: Option[], v: string | null | undefined) => opts.find((o) => o.value === v)?.label ?? (v || "—");

const has = (opts: Option[], v: unknown) => typeof v === "string" && opts.some((o) => o.value === v);
const text = (v: unknown, max: number) => {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim().slice(0, max);
  return t || null;
};

/**
 * Valida o pedaço de resposta que veio do navegador. Só passa campo conhecido com valor válido;
 * o resto é descartado em silêncio. `professors` = lista atual do painel (nome fora da lista é ignorado).
 */
export function sanitizePatch(raw: unknown, professors: string[]): Partial<NpsAnswers> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const p = raw as Record<string, unknown>;
  const out: Partial<NpsAnswers> = {};
  if ("nps" in p && Number.isInteger(p.nps) && (p.nps as number) >= 0 && (p.nps as number) <= 10) out.nps = p.nps as number;
  if ("nps_reason" in p) out.nps_reason = text(p.nps_reason, 1000);
  if (has(TENURE, p.tenure)) out.tenure = p.tenure as string;
  if (has(FREQUENCY, p.frequency)) out.frequency = p.frequency as string;
  if (has(TRAINING_TIME, p.training_time)) out.training_time = p.training_time as string;
  if (has(GOAL, p.goal)) out.goal = p.goal as string;
  if (typeof p.professor === "string" && (p.professor === PROF_NONE || professors.includes(p.professor))) out.professor = p.professor;
  if (p.ratings && typeof p.ratings === "object" && !Array.isArray(p.ratings)) {
    const r: Ratings = {};
    for (const [k, v] of Object.entries(p.ratings as Record<string, unknown>)) {
      const attr = ATTRIBUTES.find((a) => a.key === k);
      if (!attr || !Number.isInteger(v)) continue;
      const n = v as number;
      if ((n >= 1 && n <= 5) || (n === NA && attr.na)) r[k] = n;
    }
    if (Object.keys(r).length) out.ratings = r;
  }
  if (has(CHURN, p.churn_risk)) out.churn_risk = p.churn_risk as string;
  if (Array.isArray(p.churn_reasons)) out.churn_reasons = [...new Set(p.churn_reasons.filter((v) => has(CHURN_REASONS, v)) as string[])];
  if ("churn_text" in p) out.churn_text = text(p.churn_text, 1000);
  if ("golden" in p) out.golden = text(p.golden, 1000);
  if ("contact_name" in p) out.contact_name = text(p.contact_name, 120);
  if ("contact_phone" in p) {
    const d = typeof p.contact_phone === "string" ? p.contact_phone.replace(/\D/g, "").slice(0, 13) : "";
    out.contact_phone = d.length >= 10 ? d : null;
  }
  return out;
}

export const normalizeSource = (v: string | null | undefined) => {
  const s = (v || "geral").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30);
  return SOURCES.some((o) => o.value === s) ? s : "outro";
};

/** Linha como vem do banco (e como o gerador de exemplo produz). */
export type NpsRow = NpsAnswers & {
  id: string;
  created_at: string;
  completed_at: string | null;
  source: string;
  is_test: boolean;
};
