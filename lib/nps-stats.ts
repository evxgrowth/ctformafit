// Cálculos do painel NPS (puros: servem para o banco real e para os dados de exemplo).
import { formatBrPhone } from "./phone";
import {
  ATTRIBUTES,
  CHURN_REASONS,
  FREQUENCY,
  GOAL,
  GROUPS,
  NA,
  PROF_NONE,
  SOURCES,
  TENURE,
  TRAINING_TIME,
  labelOf,
  npsBand,
  type NpsRow,
  type Option,
} from "./nps";

export type Segment = { value: string; label: string; n: number; nps: number | null; extra?: number | null };
export type AttrStat = { key: string; label: string; short: string; group: string; avg: number | null; n: number; satisfied: number | null; unhappy: number | null; impact: number | null; na: number };
export type Comment = { id: string; at: string; nps: number | null; band: string; text: string; kind: "motivo" | "ouro" | "saida"; contact: string | null; professor: string | null; time: string | null };

export type NpsStats = {
  completed: number;
  started: number;
  nps: number | null;
  promoters: number;
  passives: number;
  detractors: number;
  dist: number[];
  trend: { label: string; n: number; nps: number | null }[];
  attributes: AttrStat[];
  groups: { key: string; title: string; avg: number | null }[];
  segments: { time: Segment[]; tenure: Segment[]; frequency: Segment[]; goal: Segment[]; professor: Segment[]; source: Segment[] };
  churn: { sim: number; talvez: number; nao: number; answered: number; reasons: { label: string; n: number }[] };
  heat: { attrs: { key: string; short: string }[]; rows: { label: string; n: number; values: (number | null)[] }[] };
  comments: Comment[];
  recovery: Comment[];
  strengths: AttrStat[];
  priorities: AttrStat[];
};

const npsOf = (scores: number[]) => {
  if (!scores.length) return null;
  const p = scores.filter((s) => s >= 9).length;
  const d = scores.filter((s) => s <= 6).length;
  return Math.round(((p - d) / scores.length) * 100);
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function pearson(xs: number[], ys: number[]) {
  const n = xs.length;
  if (n < 8) return null;
  const mx = mean(xs)!;
  const my = mean(ys)!;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  return dx && dy ? num / Math.sqrt(dx * dy) : null;
}

function segment(rows: NpsRow[], field: keyof NpsRow, opts: Option[], extra?: (rs: NpsRow[]) => number | null): Segment[] {
  return opts
    .map((o) => {
      const rs = rows.filter((r) => r[field] === o.value && r.nps !== null);
      return { value: o.value, label: o.label, n: rs.length, nps: npsOf(rs.map((r) => r.nps!)), extra: extra ? extra(rs) : undefined };
    })
    .filter((s) => s.n > 0);
}

const rating = (r: NpsRow, key: string) => {
  const v = r.ratings?.[key];
  return typeof v === "number" && v >= 1 && v <= 5 ? v : null;
};

const avgAttr = (rs: NpsRow[], keys: string[]) => mean(rs.flatMap((r) => keys.map((k) => rating(r, k)).filter((v): v is number => v !== null)));

/** Semana (segunda-feira) de uma data, em Natal. */
function weekStart(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

export function computeStats(all: NpsRow[], started = all.length): NpsStats {
  const rows = all.filter((r) => r.completed_at && r.nps !== null);
  const scores = rows.map((r) => r.nps!);
  const dist = Array.from({ length: 11 }, (_, i) => scores.filter((s) => s === i).length);

  // Tendência semanal
  const weeks = new Map<string, number[]>();
  for (const r of rows) {
    const w = weekStart(r.completed_at!);
    weeks.set(w, [...(weeks.get(w) ?? []), r.nps!]);
  }
  const trend = [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([w, s]) => ({ label: `${w.slice(8, 10)}/${w.slice(5, 7)}`, n: s.length, nps: npsOf(s) }));

  const attributes: AttrStat[] = ATTRIBUTES.map((a) => {
    const pairs = rows.map((r) => [rating(r, a.key), r.nps!] as const).filter(([v]) => v !== null) as [number, number][];
    const vals = pairs.map(([v]) => v);
    const na = rows.filter((r) => r.ratings?.[a.key] === NA).length;
    return {
      key: a.key,
      label: a.label,
      short: a.short,
      group: a.group,
      avg: mean(vals),
      n: vals.length,
      satisfied: vals.length ? vals.filter((v) => v >= 4).length / vals.length : null,
      unhappy: vals.length ? vals.filter((v) => v <= 2).length / vals.length : null,
      impact: pearson(vals, pairs.map(([, s]) => s)),
      na,
    };
  });

  const groups = GROUPS.map((g) => ({ key: g.key, title: g.title, avg: avgAttr(rows, g.items.map((i) => i.key)) }));

  const profOpts: Option[] = [...new Set(rows.map((r) => r.professor).filter((p): p is string => !!p))]
    .sort((a, b) => (a === PROF_NONE ? 1 : b === PROF_NONE ? -1 : a.localeCompare(b)))
    .map((p) => ({ value: p, label: p === PROF_NONE ? "Varia / não sabe" : p }));
  const profKeys = GROUPS.find((g) => g.key === "professores")!.items.map((i) => i.key);

  const answeredChurn = rows.filter((r) => r.churn_risk);
  const share = (v: string) => (answeredChurn.length ? answeredChurn.filter((r) => r.churn_risk === v).length / answeredChurn.length : 0);
  const atRisk = rows.filter((r) => r.churn_risk === "sim" || r.churn_risk === "talvez");
  const reasons = CHURN_REASONS.map((o) => ({ label: o.label, n: atRisk.filter((r) => r.churn_reasons?.includes(o.value)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);

  const heatKeys = ["eq_lotacao", "amb_clima", "amb_limpeza", "amb_banheiros", "amb_agua", "prof_atencao"];
  const heatAttrs = heatKeys.map((k) => ({ key: k, short: ATTRIBUTES.find((a) => a.key === k)!.short }));
  const heatRows = TRAINING_TIME.map((t) => {
    const rs = rows.filter((r) => r.training_time === t.value);
    return { label: t.label.replace(/\s*\(.*\)/, ""), n: rs.length, values: heatKeys.map((k) => avgAttr(rs, [k])) };
  }).filter((r) => r.n > 0);

  const comments: Comment[] = [];
  const sorted = [...rows].sort((a, b) => (b.completed_at! > a.completed_at! ? 1 : -1));
  for (const r of sorted) {
    const base = { at: r.completed_at!, nps: r.nps, band: npsBand(r.nps!), contact: r.contact_name ? `${r.contact_name}${r.contact_phone ? ` · ${formatBrPhone(r.contact_phone)}` : ""}` : null, professor: r.professor && r.professor !== PROF_NONE ? r.professor : null, time: labelOf(TRAINING_TIME, r.training_time) };
    if (r.golden) comments.push({ ...base, id: `${r.id}-g`, text: r.golden, kind: "ouro" });
    if (r.nps_reason) comments.push({ ...base, id: `${r.id}-m`, text: r.nps_reason, kind: "motivo" });
    if (r.churn_text) comments.push({ ...base, id: `${r.id}-s`, text: r.churn_text, kind: "saida" });
  }
  const recovery = sorted
    .filter((r) => r.contact_name && (r.nps! <= 6 || r.churn_risk === "sim"))
    .map((r) => ({
      id: r.id,
      at: r.completed_at!,
      nps: r.nps,
      band: npsBand(r.nps!),
      text: r.nps_reason || r.churn_text || r.golden || "",
      kind: "motivo" as const,
      contact: `${r.contact_name}${r.contact_phone ? ` · ${formatBrPhone(r.contact_phone)}` : ""}`,
      professor: r.professor && r.professor !== PROF_NONE ? r.professor : null,
      time: labelOf(TRAINING_TIME, r.training_time),
    }));

  const ranked = attributes.filter((a) => a.avg !== null && a.n >= 5);
  const strengths = [...ranked].sort((a, b) => b.avg! - a.avg!).slice(0, 3);
  // Prioridade = pesa na nota (impacto) e está mal avaliado (distância do 5).
  const priorities = [...ranked].sort((a, b) => (Math.max(0.05, b.impact ?? 0) * (5 - b.avg!)) - (Math.max(0.05, a.impact ?? 0) * (5 - a.avg!))).slice(0, 3);

  return {
    completed: rows.length,
    started,
    nps: npsOf(scores),
    promoters: scores.filter((s) => s >= 9).length,
    passives: scores.filter((s) => s >= 7 && s <= 8).length,
    detractors: scores.filter((s) => s <= 6).length,
    dist,
    trend,
    attributes,
    groups,
    segments: {
      time: segment(rows, "training_time", TRAINING_TIME, (rs) => avgAttr(rs, ["eq_lotacao"])),
      tenure: segment(rows, "tenure", TENURE),
      frequency: segment(rows, "frequency", FREQUENCY),
      goal: segment(rows, "goal", GOAL),
      professor: segment(rows, "professor", profOpts, (rs) => avgAttr(rs, profKeys)),
      source: segment(rows, "source", SOURCES),
    },
    churn: { sim: share("sim"), talvez: share("talvez"), nao: share("nao"), answered: answeredChurn.length, reasons },
    heat: { attrs: heatAttrs, rows: heatRows },
    comments,
    recovery,
    strengths,
    priorities,
  };
}

