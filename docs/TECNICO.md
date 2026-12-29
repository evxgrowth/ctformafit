# CT Forma Fit: documentação técnica da landing page

Site de **www.ctformafit.com.br**. Next.js 15 (App Router) + React 19 + Tailwind 4, hospedado na Vercel, banco no Supabase compartilhado `landing-pages` (tabelas com prefixo `ctf_`). Os leads vão para o **EVX CRM** (repo `evxgrowth/evx-ignite-flow`).

Atualizado em 23/11/2026 (campanha Black Friday 26). Publicação e domínio: [`HOSPEDAGEM.md`](../HOSPEDAGEM.md). Visão de uso: [`README.md`](../README.md).

## 1. Rotas

| Rota | Função |
|---|---|
| `/` | Landing principal (SEO). Botões abrem o WhatsApp. |
| `/captura`, `/captura/agendar`, `/captura/agendou` | Landing de anúncios, agendamento de visita e confirmação. |
| `/black26`, `/black26/agendar`, `/black26/agendou` | **Campanha Black Friday 26** (não indexada): landing, formulário e confirmação com o voucher. |
| `/moinho` | **Nova unidade Moinho dos Ventos (Extremoz/RN)**: pré-inauguração com lista VIP. Ver seção 11. |
| `/moinho/grupo-vip` | **Página de captura do Grupo VIP** da Moinho (não indexada). Ver seção 11. |
| `/api/leads/vip` | Grava a lista VIP da unidade Moinho (as duas páginas), reserva a vaga no Grupo VIP da vez e envia ao CRM da FF Moinho. |
| `/api/admin/leads-pdf` | Lista de leads em PDF, com os filtros da tela de Leads. |
| `/admin/*` | Painel (analytics, leads, agenda, NPS, botões, WhatsApp, pixels/CRM, usuários). |
| `/pesquisa` | **Pesquisa de satisfação (NPS completo)** do aluno. `?origem=recepcao` (QR por local), `?teste=1` (teste da equipe, fica fora do painel). Ver seção 10. |
| `/nps-exemplo` | Demonstração do painel NPS com dados **fictícios** (não lê o banco, não indexada). |
| `/api/nps` | Grava a pesquisa: `start`, `save` (por bloco) e `status`. |
| `/api/leads/draft` | Salva o lead enquanto a pessoa digita (e ao fechar a aba). |
| `/api/leads/confirm` | Confirma o agendamento, grava e envia ao CRM e aos pixels. |
| `/api/availability?campaign=` | Dias e horários livres. Com `campaign=black26` só devolve dias até `lastDay`. |
| `/api/cron/crm-sync` | Fila de reenvio ao CRM (Supabase `pg_cron` a cada 5 min; Vercel Cron 1x/dia). |
| `/api/track` | Eventos internos (analytics do painel). |

## 2. Campanha Black Friday 26

Tudo da campanha está em `lib/campaigns.ts` (um único lugar):

- `CAMPAIGNS.black26`: rótulo, plano, observação gravada no lead, mensagem do WhatsApp, evento do pixel e **`lastDay`** (`2026-11-29`, último dia de aula com voucher).
- `BLACK_PLAN`: preço (R$ 139,90/mês, de R$ 183), parcelas, código `BLACK26`, validade e passos exibidos no card do voucher.
- Textos dos botões: `BLACK_TEXT` em `components/CtaButton.tsx`.
- Perguntas frequentes da campanha: `BLACK_FAQ` em `components/landing/Faq.tsx`.
- Imagem do voucher: `public/black26/voucher-black26.png` (e `.jpg`), 1200x800. É a **mesma imagem** usada no topo do modelo oficial da Meta e na página de confirmação.
- Vídeo de fundo do topo: `public/black26/fundo.mp4`.

**Mudou o preço ou a validade?** Edite `BLACK_PLAN` e `CAMPAIGNS.black26` (inclui `lastDay`), regenere a imagem do voucher e **substitua o modelo da Meta** (o texto do voucher fica dentro dele). Os textos dos modelos citam "R$ 139,90" e "29/11".

### Fluxo ponta a ponta

```
Anúncio → /black26 → /black26/agendar (dados → dia e hora)
  ├─ ao digitar: /api/leads/draft → ctf_leads (completed=false)
  ├─ fechou a aba sem concluir: envio "incompleto" ao CRM
  └─ confirmar: /api/leads/confirm → ctf_leads (completed=true, visit_at)
        ├─ EVX CRM (landing-lead): lead, etiquetas, fase, agenda e fluxos
        ├─ Meta CAPI / GA4: Lead, Schedule
        └─ /black26/agendou: mostra o voucher + abre o WhatsApp da equipe
EVX CRM → WhatsApp (API oficial):
  1. na hora: modelo com a imagem do voucher
  2. 2h antes da aula: lembrete
  3. 2h depois da aula: "como foi? fechou o plano?"
```

## 3. Envio ao EVX CRM (`lib/crm.ts`)

`POST` em `https://tyrdllhgrojmpvodbrth.supabase.co/functions/v1/landing-lead` com `Authorization: Bearer <token da integração "LP CT Geral">`. O token fica no painel (**Pixels e CRM**) ou na variável `EVX_CRM_TOKEN`; se existir nos dois, vale o do painel.

Corpo enviado (resumo): `name`, `phone`, `email`, `tags`, `interest`, `message`, `utm_*` e `extra`:

| `extra` | Valor na Black |
|---|---|
| `agendamento_status` | `agendado` ou `incompleto` |
| `campanha` | `Black Friday 26` |
| `plano` | `Plano Anual Musculação + Hyrox` |
| `visita_data` / `visita_hora` | `AAAA-MM-DD` / `HH:00` |
| `pagina_origem` | `/black26` |

- Etiquetas da Black (`settings.crm.black`): `Black Friday` + `Landing Page` (+ `Agendamento incompleto` quando não confirmou).
- O CRM ignora o mesmo telefone com o mesmo conteúdo por 10 min. Se a etapa mudou (incompleto → agendado) o site reenvia sozinho depois de 11 min.
- Falhas 429/5xx: novas tentativas em 1, 5, 15, 60 e 240 min (até 6). Status por lead em **Leads** (botão **Reenviar ao CRM**).

### O que o CRM faz com o envio (configurado na empresa CT, não no código)

Regras de recebimento da integração "LP CT Geral" (CRM > Configurações > Integrações > Landing pages):

1. **Black Friday 26 · agendou**: etiquetas e inicia o fluxo da confirmação com o voucher.
2. **Black Friday 26 · incompleto**: inicia o fluxo de cadastro incompleto.
3. **Visita agendada**: move o card para "Aula Experimental Agendada" e cria o compromisso na agenda (data e hora de `visita_data`/`visita_hora`).
4. **Agendamento incompleto**: card em "Novo Lead" com a etiqueta "Cadastro incompleto".

Fluxo "Black Friday 26 · Agendou na landing": voucher na hora → espera até 2h antes da aula → `ctf_black26_lembrete_2h` → espera até 2h depois → `ctf_black26_pos_aula`. Reentrada do fluxo: no máximo 1 vez a cada 24h por contato. Aulas às 6h e 7h recebem o lembrete às 4h e 5h (decisão do dono em 23/11/2026: manter esses horários).

Os lembretes (2h antes) e o pós-aula (2h depois) são **esperas do fluxo no CRM** (`wait_appointment`), contadas a partir do horário do compromisso. Detalhes do motor em `evx-ignite-flow/docs/tecnico/06-whatsapp-campanhas-fluxos-ia.md`.

### Modelos oficiais da Meta (conta do CT)

| Modelo | Categoria | Quando | Conteúdo |
|---|---|---|---|
| `ctf_black26_voucher` | Marketing | Na hora do agendamento | Imagem do voucher + data/hora + botões Confirmar presença / Preciso remarcar |
| `ctf_black26_lembrete_2h` | Utilidade | 2h antes | Lembrete + "mostre o voucher" + Estou a caminho / Preciso remarcar |
| `ctf_black26_pos_aula` | Utilidade | 2h depois | "Como foi? Fechou o plano?" + Já fechei / Quero fechar agora / Não consegui ir |

Variáveis: `{{primeiro_nome}}`, `{{data_agenda}}`, `{{hora_agenda}}`. A Meta pode reclassificar a categoria.

## 4. Agenda

- `lib/schedule.ts`: dias abertos, horários, feriados e antecedência mínima (`min_lead_minutes`, hoje 60). Regras e bloqueios no painel, em **Agenda**.
- Campanha com prazo: `/api/availability?campaign=black26` e `/api/leads/confirm` recusam datas depois de `CAMPAIGNS.black26.lastDay`.
- Hoje só abrem segunda a sexta. Para aula no sábado (28/11) abra o dia em **Agenda** (liberação por data).
- **Campanha Black:** antecedência mínima de 3h (`minLeadMinutes`), para o lembrete de 2h nunca sair atrasado.
- **Remarcar:** o site envia `extra.lead_ref` (id do lead) e a regra "Visita agendada" usa esse campo como código do compromisso (`id_field`), então remarcar atualiza o mesmo compromisso no CRM em vez de criar outro.

## 5. Banco (`ctf_*`)

Migrations em `supabase/migrations/`. Tabela principal `ctf_leads`: dados do lead, `campaign`, `notes`, `visit_date`, `visit_hour`, `visit_at`, UTMs, `fbp/fbc`, e o estado do envio ao CRM (`crm_status`, `crm_stage`, `crm_attempts`, `crm_next_try_at`, `crm_lead_id`). Eventos em `ctf_events`; configurações em `ctf_settings`.

## 6. Pixels e conversões

`lib/client-track.ts` (navegador) e `lib/conversions.ts` (servidor, mesmo `event_id`). Eventos: `PageView`, `Contact`, `Lead`, `Schedule` e o evento personalizado da campanha (`FormularioBlack26`).

## 7. Variáveis de ambiente

`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_SECRET`, `CRON_SECRET`, `EVX_CRM_TOKEN` (opcional), `NEXT_PUBLIC_SITE_URL`. Modelo em `.env.example`. Nunca coloque valores no código.

## 8. Rodar, testar e publicar

```bash
npm ci
cp .env.example .env.local
npm run dev        # http://localhost:3000
npx tsc --noEmit   # checagem de tipos
npm run build
```

- A branch `main` publica sozinha na Vercel. Mudanças da campanha vão por branch e **prévia da Vercel** antes do merge.
- **Teste de ponta a ponta:** agende pela `/black26/agendar` com um número interno autorizado (nunca com um cliente) e confira, nesta ordem: lead no painel (**Leads**) → card no CRM com a etiqueta Black Friday e fase "Aula Experimental Agendada" → compromisso na agenda → mensagem do voucher no WhatsApp → lembrete e pós-aula nos horários.
- Arquivos do repositório usam fim de linha CRLF; mantenha ao editar.

## 9. Checklist para uma nova campanha

1. Adicionar a campanha em `lib/campaigns.ts` (`CampaignId`, `CAMPAIGNS`, plano).
2. Criar as rotas `/<campanha>`, `/<campanha>/agendar` e `/<campanha>/agendou`.
3. No CRM: etiquetas, regras da integração, fluxo e modelos da Meta.
4. Gerar a imagem do voucher/oferta e subir em `public/<campanha>/`.
5. Testar o fluxo inteiro e atualizar este documento.

## 10. NPS completo (pesquisa do aluno)

Pedido do Ervans em 23/12/2026 (Shark #744). Base: o NPS da Raffa Fit, ampliado.

- **Perguntas:** todas em `lib/nps.ts` (um lugar só; a página, a API, o painel e o CSV leem dali). Ordem: nota 0-10 (indicaria?) e o porquê; tempo de casa, frequência, horário em que treina (faixas do horário real, 5h à meia-noite), objetivo; professor que mais acompanha (lista do painel; vazia = pergunta some); 6 blocos de notas de 1 a 5 (professores, recepção, ambiente com higiene, banheiros, água, climatização e música; equipamentos com variedade, manutenção, lotação e organização; diferenciais com "Não uso"; resultado e custo-benefício); risco de sair em 3 meses e motivos; pergunta de ouro ("dono por um dia"); contato opcional para retorno. Promotor (9-10) vê o botão de avaliar no Google, se o link estiver no painel.
- **Banco:** `ctf_nps_responses` (migração `20261223180000_ctf_nps.sql`; RLS ligado, só service_role). Notas em `ratings` (jsonb, chave -> 1..5, 0 = não usa): pergunta nova de nota não precisa de migração. IP só como hash (com o `AUTH_SECRET`).
- **API `/api/nps`:** cria a resposta no "Bora começar", grava cada bloco (as notas são somadas às já gravadas, em fila no navegador), fecha com `complete` (exige a nota). Só edita resposta aberta e com menos de 24h. Limites: 6 pesquisas por IP em 10 min e 300 por hora no total. Campos e valores fora de `lib/nps.ts` são descartados.
- **Painel `/admin/nps`:** NPS com velocímetro, promotores/neutros/detratores, risco de saída, "o que mais encanta" e "atacar primeiro" (nota baixa x peso na indicação, correlação com a nota 0-10), distribuição, NPS por semana, mapa de satisfação, matriz de prioridade, NPS por horário + mapa de calor, professores, perfil (tempo de casa, frequência, objetivo, origem), motivos de saída, comentários e "para ligar hoje" (detratores com contato). Botões: período, **Ver exemplo** (dados fictícios), CSV, respostas de teste. Embaixo: links prontos por origem e a configuração (professores, link do Google, Instagram).
- **Cálculos:** `lib/nps-stats.ts` (puro). Dados fictícios: `lib/nps-sample.ts` (determinístico).

## 11. Unidade Moinho dos Ventos (Extremoz), `/moinho`

Pedido do Ervans em 29/12/2026 (Instagram da unidade: @formafitmoinho). Fase de **pré-inauguração** (inauguração prevista para fevereiro de 2027).

- **Textos e fotos:** tudo em `lib/moinho.ts` (nome, bairro, Instagram, diferenciais, perguntas). Fotos em `public/moinho/` (captação de 18/12 na unidade Jardins; a página avisa que são da Jardins) e imagem de compartilhamento `og-forma-fit-extremoz.jpg` (1200x630).
- **O que a página NÃO promete** (ainda não confirmado pela academia em 29/12): preço de fundador, endereço exato e data do dia D. Quando confirmarem, edite `lib/moinho.ts` (FAQ e seção de fundador).
- **Lista VIP:** `components/moinho/VipForm.tsx` (landing, nome + WhatsApp) e `components/moinho/GrupoVipCapture.tsx` (página de captura `/moinho/grupo-vip`, nome + e-mail + WhatsApp) → `POST /api/leads/vip` → `ctf_leads` com `campaign = 'moinho'`, `completed = true`, `source_page = '/moinho'` ou `'/moinho/grupo-vip'`, `vip_group` = número do grupo e a observação "Entrou no Grupo VIP #01". Armadilha de robô (campo escondido `website`) e limite de 8 inscrições por IP em 10 min. Banco fora do ar: a pessoa segue para o WhatsApp.
- **Grupo VIP com rodízio (pedido 4585, 29/12/2026):** tabela `ctf_vip_groups` (até 10 grupos; 1 a 3 com os links do Ervans, limite 1.000) e função `ctf_vip_assign()` (trava no banco, sem corrida). Cada inscrição vai para o primeiro grupo com link e vaga; chegou no limite, a próxima vai para o seguinte; todos cheios = continua no último com link; nenhum link = WhatsApp da equipe. O contador conta inscrições do site (o WhatsApp não informa quem entrou de fato); dá para corrigir na mão. A mesma pessoa enviando de novo recebe o mesmo grupo sem gastar vaga.
- **Página de captura:** ao enviar, a aba do grupo é aberta já no clique (o navegador não bloqueia) e recebe o link quando o servidor responde; a tela mostra "Você está dentro" com o botão **Entrar no Grupo VIP**. Se o navegador bloquear a nova aba, a própria página vai para o grupo em 2,6 s.
- **CRM da FF Moinho** (`buildMoinhoPayload` + `sendLeadToCrm` em `lib/crm.ts`): os contatos da Moinho vão para a **conta da FF Moinho no EVX CRM** (token próprio em `secrets.moinho_crm_token`, endereço/etiquetas/unidade em `moinho.crm_*`), nunca para a conta da Jardins. Sem token ou com o envio desligado, ficam `pendente` com o aviso "Aguardando a conta da FF Moinho" e não gastam tentativas; ao salvar o token voltam para a fila (cron e botão **Enviar ao CRM agora**). Payload: etiquetas do painel + a do grupo (ex.: `Grupo VIP #01`), `extra.agendamento_status = 'lista_vip'`, `extra.evento = 'grupo_vip'` ou `'grupo_vip_sem_link'`, `extra.grupo_vip`, `extra.campanha`. Nenhuma regra/fluxo do CRM existe ainda para esse evento.
- **Painel `/admin/moinho` (menu Moinho VIP):** números (contatos, quem foi para o grupo, pela página de captura, grupo da vez com "X de 1.000"), os grupos (nome, link, limite e contador editáveis) e o CRM da FF Moinho (token, liga/desliga, etiquetas, testar conexão, enviar agora). `/admin/whatsapp` guarda só o WhatsApp/mensagem usados quando não há grupo com link.
- **Leads (`/admin/leads`):** filtros de **Origem** (Captura, Black 26, Moinho todas, Moinho landing, Moinho página do Grupo VIP), **Canal** (tráfego pago = `fbclid`/`gclid` ou `utm_medium` de anúncio como cpc/paid; orgânico/direto) e **Grupo VIP** (entrou / grupo #N). Botões **Exportar CSV** e **Exportar PDF** (A4 deitado, gerado sem biblioteca em `lib/pdf-table.ts`) respeitam os filtros. Rótulos de origem/canal em `lib/lead-origin.ts`.
- **Pixel/GA:** `Lead` (navegador + API de Conversões, mesmo `event_id`, com e-mail quando houver) com `content_category = moinho` e evento personalizado `ListaVipMoinho`.
