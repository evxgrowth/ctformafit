// Painel NPS (renderiza no servidor, só SVG e CSS). Usado no /admin/nps e na demonstração /nps-exemplo.
import type { ReactNode } from "react";
import { GROUPS } from "@/lib/nps";
import type { AttrStat, Comment, NpsStats, Segment } from "@/lib/nps-stats";

const f1 = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const pc = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${Math.round(v * 100)}%`);
const npsTxt = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${v}`);
const npsTone = (v: number | null) => (v === null ? "text-white/40" : v >= 75 ? "text-emerald-400" : v >= 50 ? "text-lime-300" : v >= 0 ? "text-amber-300" : "text-red-400");
const avgFill = (v: number | null) => (v === null ? "#444" : v >= 4.3 ? "#10b981" : v >= 3.8 ? "#84cc16" : v >= 3.3 ? "#f59e0b" : "#ef4444");
const zone = (v: number | null) =>
  v === null ? "Sem respostas" : v >= 75 ? "Zona de excelência" : v >= 50 ? "Zona de qualidade" : v >= 0 ? "Zona de aperfeiçoamento" : "Zona crítica";

function Box({ title, desc, children, className = "" }: { title: string; desc?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 border border-white/10 bg-[#111] p-5 ${className}`}>
      <h2 className="font-display text-lg font-extrabold uppercase italic text-white">{title}</h2>
      {desc && <p className="mt-0.5 text-sm text-white/50">{desc}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Gauge({ value }: { value: number | null }) {
  // Semicírculo de -100 a +100.
  const v = value ?? 0;
  const a = Math.PI * (1 - (v + 100) / 200);
  const cx = 110, cy = 105, R = 88;
  const arc = (from: number, to: number) => {
    const a1 = Math.PI * (1 - (from + 100) / 200), a2 = Math.PI * (1 - (to + 100) / 200);
    return `M${cx + R * Math.cos(a1)},${cy - R * Math.sin(a1)} A${R},${R} 0 0 1 ${cx + R * Math.cos(a2)},${cy - R * Math.sin(a2)}`;
  };
  return (
    <svg viewBox="0 0 220 125" className="w-full max-w-[260px]" role="img" aria-label={`NPS ${npsTxt(value)}`}>
      <path d={arc(-100, 0)} stroke="#ef4444" strokeWidth="16" fill="none" />
      <path d={arc(0, 50)} stroke="#f59e0b" strokeWidth="16" fill="none" />
      <path d={arc(50, 75)} stroke="#a3e635" strokeWidth="16" fill="none" />
      <path d={arc(75, 100)} stroke="#10b981" strokeWidth="16" fill="none" />
      {value !== null && (
        <g>
          <line x1={cx} y1={cy} x2={cx + (R - 22) * Math.cos(a)} y2={cy - (R - 22) * Math.sin(a)} stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="7" fill="#fff" />
        </g>
      )}
      <text x="18" y="122" fontSize="10" fill="rgba(255,255,255,.45)">-100</text>
      <text x="190" y="122" fontSize="10" fill="rgba(255,255,255,.45)">+100</text>
    </svg>
  );
}

function Kpi({ label, value, note, tone = "text-white" }: { label: string; value: ReactNode; note?: ReactNode; tone?: string }) {
  return (
    <div className="border border-white/10 bg-[#111] p-5">
      <p className="text-sm text-white/60">{label}</p>
      <p className={`mt-2 font-display text-5xl font-black italic leading-none tabular-nums ${tone}`}>{value}</p>
      {note && <div className="mt-2 text-xs text-white/50">{note}</div>}
    </div>
  );
}

function Bars({ items, max, fmt = (v: number) => v.toLocaleString("pt-BR"), color = "#ff6a13" }: { items: { label: string; value: number; note?: string; color?: string }[]; max?: number; fmt?: (v: number) => string; color?: string }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label} className="grid grid-cols-[minmax(0,150px)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-white/80" title={i.label}>{i.label}</span>
          <span className="h-5 bg-white/[0.05]">
            <span className="block h-full" style={{ width: `${Math.max(2, (Math.max(0, i.value) / m) * 100)}%`, background: i.color ?? color }} />
          </span>
          <span className="w-20 text-right tabular-nums text-white">
            {fmt(i.value)}
            {i.note && <span className="ml-1.5 text-white/40">{i.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SegmentTable({ rows, extraLabel, extraFmt = f1 }: { rows: Segment[]; extraLabel?: string; extraFmt?: (v: number | null) => string }) {
  if (!rows.length) return <p className="text-sm text-white/50">Sem dados no período.</p>;
  return (
    <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-white/45">
          <th className="py-1.5 font-medium">Grupo</th>
          <th className="py-1.5 pl-2 text-right font-medium">Resp.</th>
          <th className="py-1.5 pl-3 text-right font-medium">NPS</th>
          {extraLabel && <th className="py-1.5 text-right font-medium">{extraLabel}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.value} className="border-t border-white/5">
            <td className="py-2 text-white">{r.label}</td>
            <td className="py-2 text-right tabular-nums text-white/70">{r.n}</td>
            <td className={`py-2 text-right font-bold tabular-nums ${npsTone(r.nps)}`}>{r.n < 5 ? <span className="font-normal text-white/35" title="Poucas respostas">{npsTxt(r.nps)}*</span> : npsTxt(r.nps)}</td>
            {extraLabel && <td className="py-2 text-right tabular-nums" style={{ color: avgFill(r.extra ?? null) }}>{extraFmt(r.extra ?? null)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

function Trend({ data }: { data: NpsStats["trend"] }) {
  if (data.length < 2) return <p className="text-sm text-white/50">Precisa de pelo menos 2 semanas de respostas.</p>;
  const W = 640, H = 210, P = { l: 34, r: 10, t: 14, b: 26 };
  const iw = W - P.l - P.r, ih = H - P.t - P.b;
  const maxN = Math.max(1, ...data.map((d) => d.n));
  const x = (i: number) => P.l + (i + 0.5) * (iw / data.length);
  const y = (v: number) => P.t + ih - ((v + 100) / 200) * ih;
  const pts = data.map((d, i) => (d.nps === null ? null : [x(i), y(d.nps)] as const)).filter(Boolean) as (readonly [number, number])[];
  const every = Math.ceil(data.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="NPS por semana">
      {[-100, -50, 0, 50, 100].map((t) => (
        <g key={t}>
          <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.07)"} />
          <text x={P.l - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,.4)">{t}</text>
        </g>
      ))}
      {data.map((d, i) => {
        const bh = (d.n / maxN) * ih * 0.35;
        return (
          <g key={d.label}>
            <rect x={x(i) - iw / data.length / 2 + 3} y={P.t + ih - bh} width={Math.max(2, iw / data.length - 6)} height={bh} fill="rgba(255,255,255,.08)" />
            {i % every === 0 && <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,.4)">{d.label}</text>}
          </g>
        );
      })}
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#ff6a13" strokeWidth="3" strokeLinejoin="round" />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#ff6a13" />)}
      {data.length > 0 && data[data.length - 1].nps !== null && (
        <text x={pts[pts.length - 1][0] - 4} y={pts[pts.length - 1][1] - 10} textAnchor="end" fontSize="12" fontWeight="700" fill="#fff">{npsTxt(data[data.length - 1].nps)}</text>
      )}
    </svg>
  );
}

function Matrix({ attrs }: { attrs: AttrStat[] }) {
  const pts = attrs.filter((a) => a.avg !== null && a.impact !== null && a.n >= 5);
  if (pts.length < 3) return <p className="text-sm text-white/50">Precisa de mais respostas para calcular o impacto (mínimo 8 por item).</p>;
  const W = 1000, H = 440, P = { l: 46, r: 16, t: 26, b: 38 };
  const iw = W - P.l - P.r, ih = H - P.t - P.b;
  const avgs = pts.map((p) => p.avg!), imps = pts.map((p) => p.impact!);
  const xMin = Math.min(...avgs) - 0.15, xMax = Math.min(5, Math.max(...avgs) + 0.35);
  const yMin = Math.min(...imps) - 0.05, yMax = Math.max(...imps) + 0.06;
  const x = (v: number) => P.l + ((v - xMin) / (xMax - xMin)) * iw;
  const y = (v: number) => P.t + ih - ((v - yMin) / (yMax - yMin)) * ih;
  const mx = avgs.reduce((a, b) => a + b, 0) / pts.length;
  const my = imps.reduce((a, b) => a + b, 0) / pts.length;
  // Rótulos sem encavalar: desce o texto até achar espaço livre.
  const placed: { x1: number; x2: number; y: number }[] = pts.map((p) => ({ x1: x(p.avg!) - 8, x2: x(p.avg!) + 8, y: y(p.impact!) + 5 }));
  const labels = [...pts]
    .sort((a, b) => y(a.impact!) - y(b.impact!))
    .map((p) => {
      const cx = x(p.avg!), cy = y(p.impact!);
      const w = p.short.length * 7.4 + 6;
      const right = cx + 12 + w < W - P.r;
      const x1 = right ? cx + 11 : cx - 11 - w, x2 = x1 + w;
      const others = placed.filter((b) => !(Math.abs(b.x1 + 8 - cx) < 0.5 && Math.abs(b.y - 5 - cy) < 0.5));
      let ly = cy + 5;
      for (let k = 0; k < 12 && others.some((b) => b.x1 < x2 && x1 < b.x2 && Math.abs(b.y - ly) < 15); k++) ly += 15;
      placed.push({ x1, x2, y: ly });
      return { p, cx, cy, ly, right };
    });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Matriz de prioridade">
      <rect x={P.l} y={P.t} width={x(mx) - P.l} height={y(my) - P.t} fill="rgba(239,68,68,.12)" />
      <rect x={x(mx)} y={P.t} width={W - P.r - x(mx)} height={y(my) - P.t} fill="rgba(16,185,129,.09)" />
      <rect x={P.l} y={P.t} width={iw} height={ih} fill="none" stroke="rgba(255,255,255,.08)" />
      <line x1={x(mx)} x2={x(mx)} y1={P.t} y2={P.t + ih} stroke="rgba(255,255,255,.22)" strokeDasharray="5 5" />
      <line x1={P.l} x2={W - P.r} y1={y(my)} y2={y(my)} stroke="rgba(255,255,255,.22)" strokeDasharray="5 5" />
      <text x={P.l + 10} y={P.t - 8} fontSize="14" fontWeight="800" fill="#f87171">CORRIGIR PRIMEIRO</text>
      <text x={W - P.r - 10} y={P.t - 8} textAnchor="end" fontSize="14" fontWeight="800" fill="#34d399">PONTOS FORTES</text>
      <text x={P.l + 10} y={P.t + ih - 10} fontSize="12" fill="rgba(255,255,255,.4)">Melhorar com calma</text>
      <text x={W - P.r - 10} y={P.t + ih - 10} textAnchor="end" fontSize="12" fill="rgba(255,255,255,.4)">Manter</text>
      <text x={P.l + iw / 2} y={H - 8} textAnchor="middle" fontSize="13" fill="rgba(255,255,255,.55)">Nota média do item (1 a 5) →</text>
      <text x={16} y={P.t + ih / 2} textAnchor="middle" fontSize="13" fill="rgba(255,255,255,.55)" transform={`rotate(-90 16 ${P.t + ih / 2})`}>Peso na indicação →</text>
      {labels.map(({ p, cx, cy, ly, right }) => (
        <g key={p.key}>
          {Math.abs(ly - cy - 5) > 1 && <line x1={cx} y1={cy} x2={right ? cx + 10 : cx - 10} y2={ly - 4} stroke="rgba(255,255,255,.25)" />}
          <circle cx={cx} cy={cy} r="7" fill={avgFill(p.avg)} stroke="#000" strokeWidth="2" />
          <text x={right ? cx + 12 : cx - 12} y={ly} textAnchor={right ? "start" : "end"} fontSize="13" fill="rgba(255,255,255,.9)">{p.short}</text>
        </g>
      ))}
    </svg>
  );
}

function Heat({ heat }: { heat: NpsStats["heat"] }) {
  if (!heat.rows.length) return <p className="text-sm text-white/50">Sem dados no período.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-separate border-spacing-1 text-sm">
        <thead>
          <tr>
            <th className="text-left font-medium text-white/45">Horário</th>
            {heat.attrs.map((a) => (
              <th key={a.key} className="px-1 text-center text-xs font-medium text-white/45">{a.short}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {heat.rows.map((r) => (
            <tr key={r.label}>
              <td className="whitespace-nowrap pr-2 text-white/80">
                {r.label} <span className="text-white/35">({r.n})</span>
              </td>
              {r.values.map((v, i) => (
                <td key={i} className="h-10 text-center font-bold tabular-nums text-black" style={{ background: avgFill(v), opacity: v === null ? 0.25 : 1 }}>
                  {f1(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const BAND_CLS: Record<string, string> = { promotor: "bg-emerald-500", neutro: "bg-amber-400", detrator: "bg-red-500" };
const KIND: Record<string, string> = { ouro: "🏆 Dono por um dia", motivo: "Motivo da nota", saida: "Por que sairia" };

function Comments({ items, empty }: { items: Comment[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-white/50">{empty}</p>;
  return (
    <ul className="max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
      {items.map((c) => (
        <li key={c.id} className="border border-white/8 bg-white/[0.03] p-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/50">
            <span className={`px-1.5 py-0.5 font-bold text-black ${BAND_CLS[c.band]}`}>{c.nps}</span>
            <span>{KIND[c.kind]}</span>
            <span>· {new Date(c.at).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" })}</span>
            {c.time && c.time !== "—" && <span>· {c.time.replace(/\s*\(.*\)/, "")}</span>}
            {c.professor && <span>· {c.professor}</span>}
          </div>
          <p className="mt-1.5 text-[15px] leading-snug text-white">{c.text ? `“${c.text}”` : <span className="text-white/45">Sem comentário escrito.</span>}</p>
          {c.contact && <p className="mt-1.5 text-xs font-semibold text-[#ff8a3d]">Retornar: {c.contact}</p>}
        </li>
      ))}
    </ul>
  );
}

export function NpsDashboard({ s }: { s: NpsStats }) {
  const total = s.completed || 1;
  const risk = s.churn.sim + s.churn.talvez;
  const golden = s.comments.filter((c) => c.kind === "ouro");
  const critics = s.comments.filter((c) => c.kind !== "ouro" && c.band !== "promotor");
  const praises = s.comments.filter((c) => c.kind === "motivo" && c.band === "promotor");

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="border border-white/10 bg-[#111] p-5">
          <p className="text-sm text-white/60">NPS do período</p>
          <div className="mt-1 flex items-end gap-4">
            <Gauge value={s.nps} />
          </div>
          <p className={`-mt-2 font-display text-5xl font-black italic tabular-nums ${npsTone(s.nps)}`}>{npsTxt(s.nps)}</p>
          <p className="mt-1 text-xs text-white/55">{zone(s.nps)}</p>
        </div>
        <Kpi label="Respostas" value={s.completed} note={`${s.started.toLocaleString("pt-BR")} abriram · ${pc(s.started ? s.completed / s.started : null)} concluíram`} />
        <div className="border border-white/10 bg-[#111] p-5">
          <p className="text-sm text-white/60">Quem indica x quem critica</p>
          <div className="mt-4 flex h-9 w-full overflow-hidden">
            {[
              { v: s.promoters, c: "bg-emerald-500" },
              { v: s.passives, c: "bg-amber-400" },
              { v: s.detractors, c: "bg-red-500" },
            ].map((b, i) => (b.v ? <span key={i} className={`${b.c} flex items-center justify-center text-xs font-bold text-black`} style={{ width: `${(b.v / total) * 100}%` }}>{Math.round((b.v / total) * 100)}%</span> : null))}
          </div>
          <ul className="mt-3 space-y-1 text-sm">
            <li className="flex justify-between"><span className="text-emerald-400">● Promotores (9-10)</span><span className="tabular-nums">{s.promoters}</span></li>
            <li className="flex justify-between"><span className="text-amber-300">● Neutros (7-8)</span><span className="tabular-nums">{s.passives}</span></li>
            <li className="flex justify-between"><span className="text-red-400">● Detratores (0-6)</span><span className="tabular-nums">{s.detractors}</span></li>
          </ul>
        </div>
        <Kpi
          label="Risco de saída (3 meses)"
          value={pc(risk)}
          tone={risk > 0.25 ? "text-red-400" : risk > 0.12 ? "text-amber-300" : "text-emerald-400"}
          note={`${pc(s.churn.sim)} disseram “sim” e ${pc(s.churn.talvez)} “talvez”`}
        />
      </div>

      {/* Resumo infográfico */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="border border-emerald-500/30 bg-emerald-500/[0.06] p-5">
          <p className="font-display text-lg font-extrabold uppercase italic text-emerald-300">💪 O que mais encanta</p>
          <ol className="mt-3 space-y-2">
            {s.strengths.map((a, i) => (
              <li key={a.key} className="flex items-center justify-between gap-3 text-[15px]">
                <span className="text-white"><span className="mr-2 font-bold text-emerald-300">{i + 1}.</span>{a.label}</span>
                <span className="shrink-0 font-bold tabular-nums text-emerald-300">{f1(a.avg)} / 5</span>
              </li>
            ))}
            {!s.strengths.length && <li className="text-sm text-white/50">Sem respostas suficientes.</li>}
          </ol>
        </div>
        <div className="border border-red-500/30 bg-red-500/[0.06] p-5">
          <p className="font-display text-lg font-extrabold uppercase italic text-red-300">🎯 Atacar primeiro</p>
          <ol className="mt-3 space-y-2">
            {s.priorities.map((a, i) => (
              <li key={a.key} className="flex items-center justify-between gap-3 text-[15px]">
                <span className="text-white"><span className="mr-2 font-bold text-red-300">{i + 1}.</span>{a.label}</span>
                <span className="shrink-0 font-bold tabular-nums text-red-300">{f1(a.avg)} / 5 · {pc(a.unhappy)} insatisfeitos</span>
              </li>
            ))}
            {!s.priorities.length && <li className="text-sm text-white/50">Sem respostas suficientes.</li>}
          </ol>
          <p className="mt-3 text-xs text-white/45">Nota baixa + muito peso na indicação (quem dá nota ruim aqui tende a não indicar o CT).</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Box title="Distribuição das notas" desc="Quantas pessoas deram cada nota de 0 a 10.">
          <div className="flex items-end gap-1.5">
            {s.dist.map((v, i) => {
              const m = Math.max(1, ...s.dist);
              return (
                <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
                  <span className="text-[11px] tabular-nums text-white/60">{v || ""}</span>
                  <span className={`w-full ${i <= 6 ? "bg-red-500" : i <= 8 ? "bg-amber-400" : "bg-emerald-500"}`} style={{ height: Math.round((v / m) * 150), minHeight: v ? 3 : 0 }} />
                  <span className="text-xs font-bold text-white/70">{i}</span>
                </div>
              );
            })}
          </div>
        </Box>
        <Box title="NPS semana a semana" desc="Linha = NPS · barras = quantidade de respostas.">
          <Trend data={s.trend} />
        </Box>
      </div>

      <Box title="Mapa de satisfação" desc="Nota média de 1 a 5 em cada ponto avaliado. % = quantos deram 4 ou 5.">
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
          {GROUPS.map((g) => {
            const gs = s.groups.find((x) => x.key === g.key);
            return (
              <div key={g.key}>
                <div className="flex items-baseline justify-between border-b border-white/10 pb-1.5">
                  <p className="font-display text-base font-extrabold uppercase italic text-white">{g.title}</p>
                  <p className="font-bold tabular-nums" style={{ color: avgFill(gs?.avg ?? null) }}>{f1(gs?.avg)}</p>
                </div>
                <ul className="mt-2.5 space-y-2">
                  {s.attributes.filter((a) => a.group === g.key).map((a) => (
                    <li key={a.key} className="grid grid-cols-[minmax(0,1fr)_110px_74px] items-center gap-3 text-sm">
                      <span className="truncate text-white/80" title={a.label}>{a.short}</span>
                      <span className="h-3.5 bg-white/[0.06]">
                        <span className="block h-full" style={{ width: `${a.avg ? (a.avg / 5) * 100 : 0}%`, background: avgFill(a.avg) }} />
                      </span>
                      <span className="text-right tabular-nums text-white">
                        {f1(a.avg)} <span className="text-white/40">{pc(a.satisfied)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Box>

      <Box title="Matriz de prioridade" desc="Cruza a nota de cada item com o quanto ele pesa na nota de indicação. O quadrante vermelho é onde investir primeiro.">
        <Matrix attrs={s.attributes} />
      </Box>

      <div className="grid gap-6 xl:grid-cols-2">
        <Box title="NPS por horário de treino" desc="Coluna Lotação = nota média para lotação naquele horário.">
          <SegmentTable rows={s.segments.time} extraLabel="Lotação" />
        </Box>
        <Box title="Mapa de calor por horário" desc="Nota média de 1 a 5 de quem treina em cada horário.">
          <Heat heat={s.heat} />
        </Box>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Box title="Professores" desc="NPS de quem é acompanhado por cada professor e a nota média da equipe (atenção, execução, treino e botão).">
          <SegmentTable rows={s.segments.professor} extraLabel="Nota prof." />
        </Box>
        <Box title="Risco de saída" desc="Motivos marcados por quem disse “sim” ou “talvez”.">
          <div className="mb-4 flex h-8 w-full overflow-hidden">
            <span className="flex items-center justify-center bg-emerald-500 text-xs font-bold text-black" style={{ width: `${s.churn.nao * 100}%` }}>{s.churn.nao > 0.08 ? `Fica ${pc(s.churn.nao)}` : ""}</span>
            <span className="flex items-center justify-center bg-amber-400 text-xs font-bold text-black" style={{ width: `${s.churn.talvez * 100}%` }}>{s.churn.talvez > 0.08 ? pc(s.churn.talvez) : ""}</span>
            <span className="flex items-center justify-center bg-red-500 text-xs font-bold text-black" style={{ width: `${s.churn.sim * 100}%` }}>{s.churn.sim > 0.06 ? pc(s.churn.sim) : ""}</span>
          </div>
          {s.churn.reasons.length ? <Bars items={s.churn.reasons.map((r) => ({ label: r.label, value: r.n }))} color="#ef4444" /> : <p className="text-sm text-white/50">Ninguém em risco no período. 🎉</p>}
        </Box>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Box title="Tempo de casa"><SegmentTable rows={s.segments.tenure} /></Box>
        <Box title="Frequência"><SegmentTable rows={s.segments.frequency} /></Box>
        <Box title="Objetivo"><SegmentTable rows={s.segments.goal} /></Box>
        <Box title="Origem do link"><SegmentTable rows={s.segments.source} /></Box>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Box title="🏆 Pergunta de ouro" desc="“Se fosse dono do CT por um dia, o que mudaria?”">
          <Comments items={golden} empty="Nenhuma resposta ainda." />
        </Box>
        <Box title="O que incomoda" desc="Comentários de neutros e detratores.">
          <Comments items={critics} empty="Nenhuma crítica no período." />
        </Box>
        <Box title="Elogios" desc="O que os promotores mais curtem.">
          <Comments items={praises} empty="Nenhum elogio escrito ainda." />
        </Box>
      </div>

      <Box title="Para ligar hoje" desc="Detratores e quem disse que vai sair, que deixaram contato. Um retorno rápido salva matrícula.">
        <Comments items={s.recovery} empty="Ninguém para retornar agora." />
      </Box>
    </div>
  );
}
