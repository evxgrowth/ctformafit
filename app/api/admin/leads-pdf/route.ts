import { NextResponse, type NextRequest } from "next/server";
import { getAdmin } from "@/lib/auth";
import { fmtDateTime, leadsQuery, type LeadListRow } from "@/lib/leads-query";
import { formatBrPhone } from "@/lib/phone";
import { buildTablePdf } from "@/lib/pdf-table";
import { CANAIS, ORIGENS, channelLabel, originLabel, vipGroupLabel } from "@/lib/lead-origin";

export const dynamic = "force-dynamic";

const CRM: Record<string, string> = { enviado: "Enviado", pendente: "Pendente", erro: "Erro", ignorado: "Ignorado" };

/** Lista de leads em PDF, com os mesmos filtros da tela de Leads. */
export async function GET(req: NextRequest) {
  if (!(await getAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const f = Object.fromEntries(req.nextUrl.searchParams.entries());

  const rows: LeadListRow[] = [];
  for (let from = 0; from < 10000; from += 1000) {
    const { data, error } = await leadsQuery(f).range(from, from + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    rows.push(...((data ?? []) as LeadListRow[]));
    if (!data || data.length < 1000) break;
  }

  const filtros: string[] = [];
  const o = ORIGENS.find((x) => x.value === f.origem);
  if (o) filtros.push(`Origem: ${o.label}`);
  const c = CANAIS.find((x) => x.value === f.canal);
  if (c) filtros.push(`Canal: ${c.label}`);
  if (f.grupo === "sim") filtros.push("Só quem entrou no Grupo VIP");
  else if (/^\d+$/.test(f.grupo ?? "")) filtros.push(vipGroupLabel(Number(f.grupo)));
  if (f.status === "agendado") filtros.push("Concluíram");
  if (f.status === "incompleto") filtros.push("Não concluíram");
  if (f.crm && CRM[f.crm]) filtros.push(`CRM: ${CRM[f.crm]}`);
  if (f.from) filtros.push(`De ${f.from.split("-").reverse().join("/")}`);
  if (f.to) filtros.push(`até ${f.to.split("-").reverse().join("/")}`);
  if (f.q) filtros.push(`Busca: "${f.q}"`);

  const now = fmtDateTime(new Date().toISOString());
  const pdf = buildTablePdf({
    title: `Leads · Forma Fit (${rows.length} contato${rows.length === 1 ? "" : "s"})`,
    subtitle: `${filtros.length ? filtros.join(" · ") : "Todos os leads"} · Gerado em ${now}`,
    columns: [
      { title: "Nome", width: 15 },
      { title: "WhatsApp", width: 9.5 },
      { title: "E-mail", width: 16.5 },
      { title: "Origem", width: 13.5 },
      { title: "Canal", width: 14 },
      { title: "Grupo", width: 5 },
      { title: "Cadastro", width: 9 },
      { title: "CRM", width: 6 },
      { title: "Observações", width: 15 },
    ],
    rows: rows.map((l) => [
      l.name ?? "",
      l.phone ? formatBrPhone(l.phone) : "",
      l.email ?? "",
      originLabel(l),
      channelLabel(l),
      vipGroupLabel(l.vip_group).replace("Grupo VIP ", ""),
      fmtDateTime(l.completed_at ?? l.created_at),
      CRM[l.crm_status] ?? l.crm_status,
      l.notes ?? "",
    ]),
    footer: "www.ctformafit.com.br/admin",
  });
  return new NextResponse(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="leads-formafit-${new Date().toISOString().slice(0, 10)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
