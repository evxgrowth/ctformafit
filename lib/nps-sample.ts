// Dados FICTÍCIOS para a demonstração do painel NPS (/nps-exemplo e /admin/nps?exemplo=1).
// Determinístico (mesma semente = mesmos números), para a demonstração não mudar a cada visita.
import { ATTRIBUTES, NA, PROF_NONE, type NpsRow } from "./nps";

export const SAMPLE_PROFESSORS = ["Professor A", "Professor B", "Professor C", "Professor D", "Professor E"];

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, items: T[], weights?: number[]) => {
  const w = weights ?? items.map(() => 1);
  let x = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((x -= w[i]) <= 0) return items[i];
  return items[items.length - 1];
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// Média "verdadeira" de cada atributo na história do exemplo.
const BASE: Record<string, number> = {
  prof_atencao: 4.35, prof_tecnica: 4.2, prof_treino: 3.75, prof_botao: 3.9,
  rec_simpatia: 4.5, rec_agilidade: 4.1,
  amb_limpeza: 4.15, amb_banheiros: 3.6, amb_agua: 4.0, amb_clima: 3.35, amb_musica: 4.05,
  eq_variedade: 4.75, eq_manutencao: 4.25, eq_lotacao: 3.55, eq_organizacao: 3.7,
  ex_estacionamento: 4.7, ex_lounge: 4.55, ex_avaliacao: 4.2, ex_kids: 4.0,
  val_resultado: 4.2, val_custo: 4.05,
};
// Quanto cada atributo pesa na nota de indicação (o que o aluno sente de verdade).
const WEIGHT: Record<string, number> = { prof_atencao: 1.3, prof_treino: 1.2, eq_lotacao: 1.1, amb_clima: 0.9, amb_limpeza: 0.9, val_resultado: 1.4, val_custo: 1.0, eq_variedade: 0.8, amb_banheiros: 0.6, rec_simpatia: 0.6 };
const NA_RATE: Record<string, number> = { prof_botao: 0.22, ex_estacionamento: 0.3, ex_lounge: 0.25, ex_avaliacao: 0.45, ex_kids: 0.82 };
const PROF_BIAS = [0.35, 0.1, -0.05, -0.45, 0.2];

const TXT = {
  promotor: [
    "Estrutura gigante, nunca falta aparelho.",
    "Os professores são muito atenciosos, sempre corrigem a execução.",
    "Melhor academia da região, estacionamento seguro e equipamento novo.",
    "Ambiente top, galera parceira e treino puxado.",
    "O botão de chamar o professor é sensacional.",
    "Atendimento da recepção nota 10.",
    "Já vi resultado em 3 meses, tô amando.",
  ],
  neutro: [
    "À noite fica muito cheio, às vezes espero aparelho.",
    "Podia ter mais ventilação no fim da tarde, esquenta muito.",
    "Gostaria que o treino fosse atualizado com mais frequência.",
    "Banheiro às vezes sem papel no fim do dia.",
    "Pesos ficam espalhados, falta organização.",
    "Bom, mas o preço subiu.",
  ],
  detrator: [
    "Lotação absurda entre 18h e 20h.",
    "Calor demais, precisa de climatização.",
    "Professor não passa pelo salão, ninguém corrige.",
    "Meu treino é o mesmo há meses.",
    "Bebedouro com água quente.",
  ],
  ouro: [
    "Colocaria mais ventiladores/climatizador no salão.",
    "Mais professores no horário da noite.",
    "Faria aula coletiva de Hyrox no sábado.",
    "Trocaria o treino de todo mundo a cada 45 dias.",
    "Mais um bebedouro perto do cardio.",
    "Aumentaria a área de peso livre.",
    "Colocaria armários com cadeado nos vestiários.",
    "Playlist mais animada à noite.",
    "Nada, tá perfeito assim!",
    "Faria um app para acompanhar a evolução.",
  ],
  saida: ["Se continuar lotado à noite vou procurar outra.", "Vou mudar de cidade em fevereiro.", "O preço tá pesando no orçamento."],
};
const NAMES = ["Marcos", "Juliana", "Pedro", "Aline", "Rafaela", "Thiago", "Patrícia", "Bruno", "Larissa", "Igor"];

export function sampleRows(count = 214, now = new Date("2026-12-23T18:00:00-03:00")): NpsRow[] {
  const r = rng(4010);
  const rows: NpsRow[] = [];
  for (let i = 0; i < count; i++) {
    // Mais respostas nas últimas semanas (campanha do QR na recepção) e melhora leve ao longo do tempo.
    const daysAgo = Math.floor(Math.pow(r(), 1.35) * 90);
    const at = new Date(now.getTime() - daysAgo * 86400_000 - Math.floor(r() * 14) * 3600_000);
    const improve = (90 - daysAgo) / 90; // 0 = antigo, 1 = recente
    const time = pick(r, ["05-07", "07-11", "11-14", "14-18", "18-21", "21-24", "fds", "varia"], [16, 14, 7, 11, 30, 12, 3, 7]);
    const profIdx = Math.floor(r() * 6);
    const professor = profIdx === 5 ? PROF_NONE : SAMPLE_PROFESSORS[profIdx];
    const mood = (r() + r() + r()) / 3 - 0.5; // humor da pessoa
    const ratings: Record<string, number> = {};
    for (const a of ATTRIBUTES) {
      if (NA_RATE[a.key] && r() < NA_RATE[a.key]) {
        ratings[a.key] = NA;
        continue;
      }
      let m = BASE[a.key] + mood * 3 + improve * 0.2 - 0.1;
      if (a.key === "eq_lotacao" && time === "18-21") m -= 0.9;
      if (a.key === "eq_lotacao" && (time === "05-07" || time === "11-14")) m += 0.5;
      if (a.key === "amb_clima" && (time === "11-14" || time === "14-18")) m -= 0.6;
      if (a.group === "professores" && profIdx < 5) m += PROF_BIAS[profIdx];
      ratings[a.key] = clamp(Math.round(m + (r() - 0.5) * 2.1), 1, 5);
    }
    let z = 0, wsum = 0;
    for (const [k, w] of Object.entries(WEIGHT)) {
      const v = ratings[k];
      if (v && v !== NA) {
        z += (v - 3.9) * w;
        wsum += w;
      }
    }
    const nps = clamp(Math.round(8.3 + (z / wsum) * 2.6 + mood * 3.5 + (r() - 0.5) * 2.6), 0, 10);
    const band = nps >= 9 ? "promotor" : nps >= 7 ? "neutro" : "detrator";
    const churn = band === "detrator" ? pick(r, ["sim", "talvez", "nao"], [4, 4, 2]) : band === "neutro" ? pick(r, ["talvez", "nao"], [3, 7]) : pick(r, ["nao", "talvez"], [19, 1]);
    const reasons: string[] = [];
    if (churn !== "nao") {
      if (ratings.eq_lotacao <= 3) reasons.push("lotacao");
      if (ratings.val_custo <= 3 || r() < 0.3) reasons.push("preco");
      if (ratings.val_resultado <= 3) reasons.push("resultado");
      if (ratings.amb_clima <= 2) reasons.push("estrutura");
      if (r() < 0.2) reasons.push(pick(r, ["tempo", "mudanca", "saude", "atendimento"]));
      if (!reasons.length) reasons.push("outro");
    }
    const withContact = r() < (band === "detrator" ? 0.45 : 0.22);
    const name = NAMES[Math.floor(r() * NAMES.length)];
    rows.push({
      id: `exemplo-${i}`,
      created_at: at.toISOString(),
      completed_at: at.toISOString(),
      source: pick(r, ["recepcao", "whatsapp", "salao", "vestiario", "geral", "instagram"], [34, 30, 14, 8, 10, 4]),
      is_test: false,
      nps,
      nps_reason: r() < 0.55 ? pick(r, TXT[band]) : null,
      tenure: pick(r, ["lt1m", "1-3m", "3-6m", "6-12m", "gt1y"], [8, 22, 26, 24, 20]),
      frequency: pick(r, ["1-2", "3-4", "5+", "voltando"], [12, 45, 36, 7]),
      training_time: time,
      goal: pick(r, ["emagrecer", "massa", "saude", "performance", "hyrox", "reabilitacao"], [30, 33, 18, 9, 6, 4]),
      professor,
      ratings,
      churn_risk: churn,
      churn_reasons: [...new Set(reasons)],
      churn_text: churn === "sim" && r() < 0.6 ? pick(r, TXT.saida) : null,
      golden: r() < 0.6 ? pick(r, TXT.ouro) : null,
      contact_name: withContact ? `${name} (exemplo)` : null,
      contact_phone: withContact ? `849${String(Math.floor(r() * 1e8)).padStart(8, "0")}` : null,
    });
  }
  return rows;
}

/** Quantas pesquisas foram abertas no exemplo (para a taxa de conclusão). */
export const SAMPLE_STARTED = 251;
