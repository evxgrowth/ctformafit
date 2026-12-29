import { getSettings } from "@/lib/settings";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/leads-query";
import { CrmTest } from "@/components/admin/CrmTest";
import { ActionForm, Card, Field, SecretInput, Toggle } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";
import { saveCrmAction, saveTrackingAction } from "../../actions";

export const metadata = { title: "Pixels e CRM" };

export default async function IntegracoesPage() {
  const s = await getSettings();
  const t = s.tracking;
  const last4 = (v: string) => (v ? v.trim().slice(-4) : null);
  const tokenFromEnv = Boolean(process.env.EVX_CRM_TOKEN && s.secrets.crm_token === process.env.EVX_CRM_TOKEN);
  const [blackSent, blackPending, blackErrors, lastSent, errors, pending] = await Promise.all([
    db().from("ctf_leads").select("id", { count: "exact", head: true }).eq("campaign", "black26").eq("crm_status", "enviado"),
    db().from("ctf_leads").select("id", { count: "exact", head: true }).eq("campaign", "black26").eq("crm_status", "pendente").not("phone", "is", null),
    db().from("ctf_leads").select("id", { count: "exact", head: true }).eq("campaign", "black26").eq("crm_status", "erro"),
    db().from("ctf_leads").select("crm_sent_at").not("crm_sent_at", "is", null).order("crm_sent_at", { ascending: false }).limit(1).maybeSingle(),
    // A Moinho tem conta própria no CRM (Admin > Moinho VIP): fica fora da fila da Jardins.
    db().from("ctf_leads").select("id", { count: "exact", head: true }).eq("crm_status", "erro").or("campaign.is.null,campaign.neq.moinho"),
    db().from("ctf_leads").select("id", { count: "exact", head: true }).eq("crm_status", "pendente").not("phone", "is", null).or("campaign.is.null,campaign.neq.moinho"),
  ]);
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-black uppercase italic text-white">Pixels e CRM</h1>
        <p className="text-sm text-white/60">Rastreamento de anúncios e envio automático de leads.</p>
      </div>

      <ActionForm action={saveTrackingAction} className="space-y-6" submitLabel="Salvar pixels e APIs">
        <Card
          title="Meta (Facebook e Instagram)"
          desc={
            <>
              Eventos enviados: <b>PageView</b> (visita), <b>Contact</b> (clique no WhatsApp), <b>Lead</b> (nome + WhatsApp preenchidos) e{" "}
              <b>Schedule</b> (agendamento confirmado). Pixel e API de Conversões usam o mesmo ID de evento, então a Meta não conta duas vezes.
            </>
          }
        >
          <div className="space-y-4">
            <Field label="ID do Pixel (conjunto de dados)" hint="Gerenciador de Eventos > Fontes de dados > ID (só números).">
              <input name="meta_pixel_id" defaultValue={t.meta_pixel_id} inputMode="numeric" className={inputCls} placeholder="123456789012345" />
            </Field>
            <Field label="Token da API de Conversões" hint="Gerenciador de Eventos > Configurações > API de Conversões > Gerar token de acesso.">
              <SecretInput name="meta_capi_token" last4={last4(s.secrets.meta_capi_token)} placeholder="EAAB..." savedLabel="Token salvo. A API de Conversões está ativa." />
            </Field>
            <Field label="Código de evento de teste (opcional)" hint="Use só durante os testes (aba Testar eventos). Apague depois, senão os eventos não contam nas campanhas.">
              <input name="meta_test_event_code" defaultValue={t.meta_test_event_code} className={inputCls} placeholder="TEST12345" />
            </Field>
          </div>
        </Card>

        <Card
          title="Google"
          desc="GA4 mede o site. Se você preencher a chave secreta do Measurement Protocol, as conversões generate_lead e schedule_visit passam a ser enviadas pelo servidor (mais precisas, não são bloqueadas por bloqueadores de anúncio)."
        >
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ID de métricas do GA4" hint="Ex.: G-ABC123XYZ">
                <input name="ga4_id" defaultValue={t.ga4_id} className={inputCls} placeholder="G-XXXXXXXXXX" />
              </Field>
              <Field label="Chave secreta do Measurement Protocol" hint="GA4 > Administrador > Fluxos de dados > Web > Chaves secretas.">
                <SecretInput name="ga4_api_secret" last4={last4(s.secrets.ga4_api_secret)} savedLabel="Chave salva." />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ID do Google Ads" hint="Ex.: AW-123456789">
                <input name="google_ads_id" defaultValue={t.google_ads_id} className={inputCls} placeholder="AW-XXXXXXXXX" />
              </Field>
              <Field label="Google Tag Manager (opcional)" hint="Ex.: GTM-ABC123. Recebe os eventos ff_lead, ff_schedule e ff_whatsapp_click.">
                <input name="gtm_id" defaultValue={t.gtm_id} className={inputCls} placeholder="GTM-XXXXXXX" />
              </Field>
            </div>
            <p className="text-sm font-semibold text-white">Rótulos de conversão do Google Ads</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Agendamento confirmado">
                <input name="google_ads_label_schedule" defaultValue={t.google_ads_label_schedule} className={inputCls} placeholder="AbCdEf123" />
              </Field>
              <Field label="Lead (dados preenchidos)">
                <input name="google_ads_label_lead" defaultValue={t.google_ads_label_lead} className={inputCls} />
              </Field>
              <Field label="Clique no WhatsApp">
                <input name="google_ads_label_contact" defaultValue={t.google_ads_label_contact} className={inputCls} />
              </Field>
            </div>
            <p className="text-xs text-white/50">
              O rótulo é o texto depois da barra em send_to: “AW-123456789/<b>AbCdEf123</b>”. As conversões usam dados avançados (e-mail e telefone) quando
              disponíveis.
            </p>
          </div>
        </Card>
      </ActionForm>

      <Card title="Status do CRM">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-white/50">Token</dt>
            <dd className={`mt-1 font-semibold ${s.secrets.crm_token ? "text-emerald-300" : "text-amber-200"}`}>
              {s.secrets.crm_token ? "● Conectado" : "● Não configurado"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-white/50">Último envio com sucesso</dt>
            <dd className="mt-1 font-semibold text-white">{lastSent.data?.crm_sent_at ? fmtDateTime(lastSent.data.crm_sent_at) : "Nenhum ainda"}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/50">Fila</dt>
            <dd className="mt-1 font-semibold text-white">
              {pending.count ?? 0} pendente(s) · <span className={(errors.count ?? 0) > 0 ? "text-red-300" : ""}>{errors.count ?? 0} com erro</span>
            </dd>
          </div>
        </dl>
        <div className="mt-6 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
          <div className="sm:col-span-3 text-xs font-semibold uppercase tracking-wider text-[#ff8a3d]">Campanha Black 26 (/black26)</div>
          <div>
            <dt className="text-xs text-white/50">Enviados ao CRM</dt>
            <dd className="mt-1 font-semibold text-emerald-300">{blackSent.count ?? 0}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/50">Pendentes</dt>
            <dd className="mt-1 font-semibold text-white">{blackPending.count ?? 0}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/50">Com erro</dt>
            <dd className={`mt-1 font-semibold ${(blackErrors.count ?? 0) > 0 ? "text-red-300" : "text-white"}`}>{blackErrors.count ?? 0}</dd>
          </div>
        </div>
        <div className="mt-6 border-t border-white/10 pt-5">
          <CrmTest disabled={!s.secrets.crm_token} />
        </div>
      </Card>

      <Card
        title="EVX CRM"
        desc="Cada agendamento confirmado vai na hora para o CRM. Quem preencheu nome e WhatsApp mas não confirmou é enviado depois do tempo de espera abaixo, com a etiqueta de incompleto, para a equipe recuperar o contato."
      >
        <ActionForm action={saveCrmAction} submitLabel="Salvar integração">
          <Toggle name="enabled" defaultChecked={s.crm.enabled} label="Enviar leads para o CRM" />
          <Field label="Token da integração" hint="EVX > Configurações > Integrações > Landing pages > Nova landing page. Fica guardado só no servidor.">
            <SecretInput
              name="crm_token"
              last4={last4(s.secrets.crm_token)}
              savedLabel={tokenFromEnv && s.secrets.crm_token ? "Token conectado (vindo da variável EVX_CRM_TOKEN da Vercel)" : "Token conectado e salvo"}
            />
          </Field>
          <Field label="Endereço de envio">
            <input name="endpoint" defaultValue={s.crm.endpoint} className={`${inputCls} font-mono text-xs`} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Interesse (campo interest)">
              <input name="interest" defaultValue={s.crm.interest} className={inputCls} />
            </Field>
            <Field label="Unidade (campo unit)" hint="Deixe vazio para usar a unidade padrão da integração no EVX.">
              <input name="unit" defaultValue={s.crm.unit} className={inputCls} placeholder="Jardins" />
            </Field>
          </div>
          <Field label="Etiquetas de quem agendou" hint="Separe por vírgula.">
            <input name="tags_completed" defaultValue={s.crm.tags_completed.join(", ")} className={inputCls} />
          </Field>
          <Field label="Etiquetas de quem não concluiu" hint="Separe por vírgula.">
            <input name="tags_incomplete" defaultValue={s.crm.tags_incomplete.join(", ")} className={inputCls} />
          </Field>
          <div className="space-y-4 border border-[#ff6a13]/40 bg-[#ff6a13]/5 p-4">
            <p className="text-sm font-bold uppercase tracking-wider text-[#ff8a3d]">Campanha Black 26 (leads de /black26)</p>
            <Field label="Etiquetas de quem agendou (Black)" hint="Separe por vírgula. Estas etiquetas substituem as de visita agendada nos leads da Black.">
              <input name="black_tags_completed" defaultValue={s.crm.black.tags_completed.join(", ")} className={inputCls} />
            </Field>
            <Field label="Etiquetas de quem não concluiu (Black)" hint="Separe por vírgula.">
              <input name="black_tags_incomplete" defaultValue={s.crm.black.tags_incomplete.join(", ")} className={inputCls} />
            </Field>
            <Field label="Interesse (Black)">
              <input name="black_interest" defaultValue={s.crm.black.interest} className={inputCls} />
            </Field>
          </div>
          <Toggle name="send_incomplete" defaultChecked={s.crm.send_incomplete} label="Enviar também quem não concluiu o agendamento" />
          <Field label="Minutos de inatividade para enviar um incompleto" hint="Tempo sem mexer no formulário. Se a pessoa fechar a aba, o envio é na hora.">
            <input name="incomplete_delay_min" type="number" min={5} max={240} defaultValue={s.crm.incomplete_delay_min} className={inputCls} />
          </Field>
        </ActionForm>
      </Card>
    </div>
  );
}
