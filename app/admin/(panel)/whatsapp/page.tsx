import { getSettings } from "@/lib/settings";
import { formatBrPhone } from "@/lib/phone";
import { ActionForm, Card, Field } from "@/components/admin/ui";
import { inputCls } from "@/components/admin/styles";
import { saveMoinhoAction, saveWhatsappAction } from "../../actions";
import { BUTTONS, MESSAGE_LABELS, resolveButton, type MessageKey } from "@/lib/buttons";
import Link from "next/link";

export const metadata = { title: "WhatsApp" };

const MESSAGE_KEYS: MessageKey[] = ["experimental", "aluno", "contato", "conhecer", "matricula"];

export default async function WhatsappPage() {
  const s = await getSettings();
  const national = s.whatsapp.number.replace(/^55/, "");
  // Quais botões da página inicial usam cada mensagem (conforme o que está salvo em Botões).
  const usedBy = (key: MessageKey) => {
    const list = BUTTONS.filter((b) => b.site && resolveButton(b.id, s.buttons).message === key).map(
      (b) => `“${resolveButton(b.id, s.buttons).site}” (${b.place.toLowerCase()})`,
    );
    if (key === "experimental") list.unshift("opção “Não sou aluno” da janela de escolha (botão flutuante e botões “Entrar em contato”)");
    if (key === "aluno") list.unshift("opção “Já sou aluno” da janela de escolha (botão flutuante e botões “Entrar em contato”)");
    return list;
  };
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-black uppercase italic text-white">WhatsApp</h1>
        <p className="text-sm text-white/60">
          Número que recebe os contatos do site e as mensagens que já vão escritas no WhatsApp. Para trocar o texto dos botões ou qual mensagem cada um
          abre, use a tela{" "}
          <Link href="/admin/botoes" className="text-[#ff8a3d] underline">
            Botões
          </Link>
          .
        </p>
      </div>
      <Card>
        <ActionForm action={saveWhatsappAction}>
          <Field label="Número do WhatsApp (com DDD)" hint="O número não aparece no site: ele só é usado nos links dos botões.">
            <input name="number" defaultValue={formatBrPhone(national)} inputMode="tel" className={inputCls} required />
          </Field>
          {MESSAGE_KEYS.map((key) => {
            const used = usedBy(key);
            return (
              <Field
                key={key}
                label={`Mensagem “${MESSAGE_LABELS[key]}”`}
                hint={used.length ? `Usada por: ${used.join(", ")}.` : "Nenhum botão usa esta mensagem agora. Você pode escolher ela para um botão na tela Botões."}
              >
                <textarea name={key} defaultValue={s.whatsapp.messages[key]} rows={2} maxLength={600} className={inputCls} required />
              </Field>
            );
          })}
          <Field
            label="Mensagem depois de confirmar o agendamento (/captura)"
            hint="Aberta automaticamente após a confirmação. Pode usar {nome}, {dia} e {hora}, ex.: “Olá! Sou {nome} e agendei minha visita para {dia} às {hora}.”"
          >
            <textarea name="agendamento" defaultValue={s.whatsapp.messages.agendamento} rows={2} maxLength={600} className={inputCls} required />
          </Field>
        </ActionForm>
      </Card>
      <div id="moinho">
        <h2 className="font-display text-2xl font-black uppercase italic text-white">Unidade Moinho dos Ventos (Extremoz)</h2>
        <p className="text-sm text-white/60">
          Página{" "}
          <a href="/moinho" target="_blank" className="text-[#ff8a3d] underline">
            /moinho
          </a>
          : quem entra na lista VIP vai para o Grupo VIP (se o link estiver aqui) ou recebe o botão do WhatsApp. Os leads aparecem em Leads, origem
          “Moinho”.
        </p>
      </div>
      <Card>
        <ActionForm action={saveMoinhoAction}>
          <Field
            label="Link do Grupo VIP no WhatsApp"
            hint="Convite do grupo (https://chat.whatsapp.com/...). Vazio = depois de entrar na lista a pessoa vê o botão do WhatsApp da equipe."
          >
            <input name="vip_link" defaultValue={s.moinho.vip_link} placeholder="https://chat.whatsapp.com/..." className={inputCls} />
          </Field>
          <Field label="WhatsApp da unidade (com DDD)" hint="Vazio = usa o número do site, acima.">
            <input
              name="whatsapp"
              defaultValue={s.moinho.whatsapp ? formatBrPhone(s.moinho.whatsapp.replace(/^55/, "")) : ""}
              inputMode="tel"
              className={inputCls}
            />
          </Field>
          <Field label="Mensagem do botão do WhatsApp (sem grupo)" hint="Pode usar {nome}.">
            <textarea name="message" defaultValue={s.moinho.message} rows={2} maxLength={600} className={inputCls} required />
          </Field>
          <Field
            label="Etiquetas no CRM (separadas por vírgula)"
            hint="Vão junto com cada lead da lista VIP. O CRM recebe também evento = grupo_vip (com grupo) ou grupo_vip_sem_link."
          >
            <input name="tags" defaultValue={s.moinho.tags.join(", ")} className={inputCls} required />
          </Field>
          <Field label="Interesse no CRM" hint="Vira uma etiqueta no CRM (até 40 caracteres).">
            <input name="interest" defaultValue={s.moinho.interest} maxLength={40} className={inputCls} />
          </Field>
        </ActionForm>
      </Card>
    </div>
  );
}
