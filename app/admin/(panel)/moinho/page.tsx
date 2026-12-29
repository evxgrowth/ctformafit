import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { activeGroup, getVipGroups, WA_INVITE, type VipGroup } from "@/lib/vip-groups";
import { ActionForm, Card, Field, SecretInput, Toggle } from "@/components/admin/ui";
import { MoinhoCrmButtons } from "@/components/admin/MoinhoCrmButtons";
import { inputCls } from "@/components/admin/styles";
import { saveMoinhoCrmAction, saveVipGroupsAction } from "../../moinho-actions";

export const metadata = { title: "Moinho: Grupo VIP" };
export const dynamic = "force-dynamic";

const n = (v: number) => v.toLocaleString("pt-BR");

export default async function MoinhoAdminPage() {
  const s = await getSettings();
  let groups: VipGroup[] = [];
  let groupsError = false;
  try {
    groups = await getVipGroups();
  } catch {
    groupsError = true;
  }
  const active = activeGroup(groups);
  const allFull = groups.filter((g) => WA_INVITE.test(g.url)).every((g) => g.joined >= g.capacity) && groups.some((g) => WA_INVITE.test(g.url));
  const hasToken = Boolean(s.secrets.moinho_crm_token.trim());
  const last4 = hasToken ? s.secrets.moinho_crm_token.trim().slice(-4) : null;

  const base = () => db().from("ctf_leads").select("id", { count: "exact", head: true }).eq("campaign", "moinho");
  const [total, inGroup, fromCapture, sent, waiting, errors] = await Promise.all([
    base(),
    base().not("vip_group", "is", null),
    base().eq("source_page", "/moinho/grupo-vip"),
    base().eq("crm_status", "enviado"),
    base().in("crm_status", ["pendente", "erro"]).not("phone", "is", null),
    base().eq("crm_status", "erro"),
  ]);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-black uppercase italic text-white">Moinho: Grupo VIP</h1>
          <p className="text-sm text-white/60">
            Nova unidade de Extremoz. Página de captura{" "}
            <a href="/moinho/grupo-vip" target="_blank" className="text-[#ff8a3d] underline">
              /moinho/grupo-vip
            </a>{" "}
            e lista VIP da landing{" "}
            <a href="/moinho" target="_blank" className="text-[#ff8a3d] underline">
              /moinho
            </a>
            : as duas mandam a pessoa para o grupo da vez.
          </p>
        </div>
        <Link href="/admin/leads?origem=moinho" className="border border-white/15 px-4 py-2 text-sm font-semibold text-white hover:border-[#ff6a13]">
          Ver contatos (planilha) →
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Contatos da Moinho" value={n(total.count ?? 0)} />
        <Stat label="Foram para o Grupo VIP" value={n(inGroup.count ?? 0)} />
        <Stat label="Pela página de captura" value={n(fromCapture.count ?? 0)} />
        <Stat
          label="Grupo da vez"
          value={active ? active.name : "Nenhum"}
          sub={active ? `${n(active.joined)} de ${n(active.capacity)} entradas` : "Cadastre o link do Grupo #01"}
        />
      </div>

      {groupsError && <Alert>Não consegui ler os grupos no banco agora. Recarregue a página em alguns minutos.</Alert>}
      {!groupsError && !active && (
        <Alert>Nenhum grupo com link. Enquanto isso, quem se inscrever é levado ao WhatsApp da equipe (número em WhatsApp &gt; Unidade Moinho).</Alert>
      )}
      {allFull && <Alert>Todos os grupos com link chegaram no limite. As novas inscrições continuam indo para o último grupo: cadastre o link do próximo.</Alert>}

      <ActionForm action={saveVipGroupsAction} className="space-y-6" submitLabel="Salvar grupos">
        <Card
          title="Grupos VIP do WhatsApp"
          desc={
            <>
              Cada inscrição vai para o primeiro grupo com link que ainda não chegou no limite. Chegou em {n(1000)} (ou no limite que você puser), a próxima
              já vai para o grupo seguinte. O contador soma as inscrições feitas no site; se quiser acertar com o número real do grupo, mude o contador e salve.
              Grupo sem link é pulado.
            </>
          }
        >
          <div className="space-y-4">
            {groups.map((g) => {
              const pct = Math.min(100, Math.round((g.joined / g.capacity) * 100));
              const isActive = active?.id === g.id;
              return (
                <div key={g.id} className={`border p-4 ${isActive ? "border-[#ff6a13]/60 bg-[#ff6a13]/5" : "border-white/10"}`}>
                  <input type="hidden" name="gid" value={g.id} />
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <input name={`name_${g.id}`} defaultValue={g.name} maxLength={60} className={`${inputCls} !w-56 !py-1.5 text-sm font-semibold`} aria-label={`Nome do grupo ${g.id}`} />
                    <span className={`text-xs font-semibold ${isActive ? "text-[#ff8a3d]" : g.url ? (g.joined >= g.capacity ? "text-red-300" : "text-white/50") : "text-white/30"}`}>
                      {isActive ? "● Recebendo agora" : !g.url ? "Sem link" : g.joined >= g.capacity ? "Cheio" : "Na fila"}
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_120px_120px]">
                    <Field label="Link de convite">
                      <input name={`url_${g.id}`} defaultValue={g.url} placeholder="https://chat.whatsapp.com/..." className={`${inputCls} font-mono text-xs`} />
                    </Field>
                    <Field label="Limite">
                      <input name={`capacity_${g.id}`} defaultValue={g.capacity} inputMode="numeric" className={inputCls} />
                    </Field>
                    <Field label="Entradas">
                      <input name={`joined_${g.id}`} defaultValue={g.joined} inputMode="numeric" className={inputCls} />
                    </Field>
                  </div>
                  {g.url && (
                    <div className="mt-3 h-1.5 bg-white/10" aria-hidden>
                      <div className="h-full bg-[#ff6a13]" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      </ActionForm>

      <Card
        title="EVX CRM da FF Moinho"
        desc="Os contatos da Moinho vão para a conta da FF Moinho no EVX CRM, separada da Forma Fit Jardins. Enquanto o token não estiver salvo, eles ficam guardados aqui (status Pendente) e nada se perde: salvou o token, eles seguem sozinhos ou pelo botão Enviar ao CRM agora."
      >
        <dl className="mb-6 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-white/50">Conta FF Moinho</dt>
            <dd className={`mt-1 font-semibold ${hasToken ? "text-emerald-300" : "text-amber-200"}`}>{hasToken ? "● Conectada" : "● Aguardando o token"}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/50">Enviados ao CRM</dt>
            <dd className="mt-1 font-semibold text-white">{n(sent.count ?? 0)}</dd>
          </div>
          <div>
            <dt className="text-xs text-white/50">Esperando envio</dt>
            <dd className="mt-1 font-semibold text-white">
              {n(waiting.count ?? 0)}
              {(errors.count ?? 0) > 0 && <span className="text-red-300"> · {n(errors.count ?? 0)} com erro</span>}
            </dd>
          </div>
        </dl>
        <div className="mb-6">
          <MoinhoCrmButtons hasToken={hasToken} pending={waiting.count ?? 0} />
        </div>
        <ActionForm action={saveMoinhoCrmAction} submitLabel="Salvar CRM da Moinho">
          <Toggle name="crm_enabled" defaultChecked={s.moinho.crm_enabled} label="Enviar os contatos da Moinho para o CRM" hint="Ligue depois de salvar o token." />
          <Field label="Token da integração (conta FF Moinho)" hint="No EVX, na empresa FF Moinho: Configurações > Integrações > Landing pages > Nova landing page. Fica só no servidor.">
            <SecretInput name="moinho_crm_token" last4={last4} savedLabel="Token da FF Moinho salvo" />
          </Field>
          <Field label="Endereço de envio">
            <input name="crm_endpoint" defaultValue={s.moinho.crm_endpoint} className={`${inputCls} font-mono text-xs`} required />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Etiquetas (separadas por vírgula)" hint="Quem foi para o grupo ganha também a etiqueta do grupo (ex.: Grupo VIP #01).">
              <input name="tags" defaultValue={s.moinho.tags.join(", ")} className={inputCls} required />
            </Field>
            <Field label="Interesse">
              <input name="interest" defaultValue={s.moinho.interest} maxLength={120} className={inputCls} />
            </Field>
          </div>
          <Field label="Unidade no CRM (opcional)">
            <input name="crm_unit" defaultValue={s.moinho.crm_unit} maxLength={120} className={inputCls} />
          </Field>
        </ActionForm>
      </Card>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border border-white/10 bg-[#111] p-4">
      <p className="text-xs uppercase tracking-wider text-white/50">{label}</p>
      <p className="mt-1 font-display text-2xl font-black italic text-white">{value}</p>
      {sub && <p className="text-xs text-white/50">{sub}</p>}
    </div>
  );
}

function Alert({ children }: { children: React.ReactNode }) {
  return <p className="border-l-2 border-amber-400 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">{children}</p>;
}
