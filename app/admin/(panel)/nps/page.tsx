import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { SITE } from "@/lib/site";
import { SOURCES } from "@/lib/nps";
import { computeStats } from "@/lib/nps-stats";
import { loadNpsRows, NPS_PERIODS } from "@/lib/nps-query";
import { SAMPLE_STARTED, sampleRows } from "@/lib/nps-sample";
import { NpsDashboard } from "@/components/nps/Dashboard";
import { CopyLink } from "@/components/nps/CopyLink";
import { ActionForm, Card, Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";
import { saveNpsAction } from "../../actions";

export const metadata = { title: "NPS" };

export default async function NpsPage({ searchParams }: { searchParams: Promise<{ d?: string; exemplo?: string; testes?: string }> }) {
  const q = await searchParams;
  const days = NPS_PERIODS.some((p) => String(p.d) === q.d) ? Number(q.d) : 90;
  const example = q.exemplo === "1";
  const withTests = q.testes === "1";
  const s = await getSettings();

  let stats;
  let error: string | null = null;
  if (example) stats = computeStats(sampleRows(), SAMPLE_STARTED);
  else {
    const r = await loadNpsRows(days, withTests);
    error = r.error;
    stats = computeStats(r.rows, r.rows.length);
  }

  const qs = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const all = { d: days, exemplo: example ? "1" : undefined, testes: withTests ? "1" : undefined, ...o };
    for (const [k, v] of Object.entries(all)) if (v !== undefined && v !== "") p.set(k, String(v));
    return `/admin/nps?${p}`;
  };
  const base = `${SITE.url}/pesquisa`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-black uppercase italic text-white">NPS</h1>
          <p className="text-sm text-white/60">Pesquisa de satisfação dos alunos: nota de indicação, professores, estrutura e risco de saída.</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {!example &&
            NPS_PERIODS.map((p) => (
              <Link key={p.d} href={qs({ d: p.d })} className={`px-3 py-1.5 text-sm font-semibold ${days === p.d ? "bg-[#ff6a13] text-black" : "bg-white/5 text-white/70 hover:bg-white/10"}`}>
                {p.label}
              </Link>
            ))}
          <Link href={qs({ exemplo: example ? undefined : "1" })} className={`px-3 py-1.5 text-sm font-semibold ${example ? "bg-white text-black" : "bg-white/5 text-white/70 hover:bg-white/10"}`}>
            {example ? "Sair do exemplo" : "Ver exemplo"}
          </Link>
          {!example && (
            <a href={`/api/admin/nps-csv?d=${days}${withTests ? "&testes=1" : ""}`} className="bg-white/5 px-3 py-1.5 text-sm font-semibold text-white/70 hover:bg-white/10">
              Baixar CSV
            </a>
          )}
        </div>
      </div>

      {example && (
        <p className="border-l-2 border-amber-400 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
          Dados fictícios ({stats.completed} respostas inventadas) só para mostrar como o painel fica. Nada aqui é de aluno real.
        </p>
      )}
      {error && (
        <p className="border-l-2 border-amber-500 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          Não consegui ler as respostas ({error}). Confira se a migração supabase/migrations/20261223180000_ctf_nps.sql foi aplicada.
        </p>
      )}
      {!example && !error && stats.completed === 0 && (
        <p className="border-l-2 border-white/30 bg-white/5 px-3 py-2 text-sm text-white/80">
          Ainda não tem resposta concluída no período. Mande o link para os alunos (abaixo) ou clique em <b>Ver exemplo</b> para ver o painel preenchido.
        </p>
      )}
      {!example && (
        <Link href={qs({ testes: withTests ? undefined : "1" })} className="inline-block text-xs text-white/50 underline hover:text-white">
          {withTests ? "Esconder respostas de teste" : "Incluir respostas de teste"}
        </Link>
      )}

      <NpsDashboard s={stats} />

      <div className="grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <Card title="Links da pesquisa" desc="Mande o geral no WhatsApp e use os outros nos QR codes de cada lugar: o painel mostra de onde veio cada resposta.">
          <div className="space-y-2">
            {SOURCES.filter((o) => o.value !== "outro").map((o) => (
              <CopyLink key={o.value} label={o.label} url={o.value === "geral" ? base : `${base}?origem=${o.value}`} />
            ))}
            <CopyLink label="Teste da equipe (não entra no painel)" url={`${base}?teste=1`} />
          </div>
        </Card>
        <Card title="Configurar pesquisa">
          <ActionForm action={saveNpsAction}>
            <Field label="Professores" hint="Um por linha. Aparecem na pergunta “Qual professor mais te acompanha?”. Vazio = a pergunta não aparece.">
              <textarea name="professors" rows={6} defaultValue={s.nps.professors.join("\n")} className={inputCls} placeholder={"Nome do professor 1\nNome do professor 2"} />
            </Field>
            <Field label="Link de avaliação no Google" hint="Aparece no fim da pesquisa para quem deu 9 ou 10. Google Perfil da Empresa > Pedir avaliações > copiar link.">
              <input name="google_review_url" defaultValue={s.nps.google_review_url} className={inputCls} placeholder="https://g.page/r/.../review" />
            </Field>
            <Field label="Instagram">
              <input name="instagram_url" defaultValue={s.nps.instagram_url} className={inputCls} />
            </Field>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
