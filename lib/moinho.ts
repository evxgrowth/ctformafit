// Nova unidade da Forma Fit no Moinho dos Ventos (Extremoz/RN), página /moinho.
// Fase de pré-inauguração: a página junta a lista VIP (nome + WhatsApp) e leva ao Grupo VIP.
// Preço de fundador, endereço exato e data do dia D ainda NÃO estão confirmados pela academia:
// a página promete só o que já foi comunicado nos posts (inauguração em fevereiro de 2027,
// vagas de cliente fundador no 1º lote, novidades primeiro para quem está na lista).

export const MOINHO_CAMPAIGN = "moinho";

export const MOINHO = {
  path: "/moinho",
  name: "Forma Fit Extremoz",
  district: "Moinho dos Ventos",
  city: "Extremoz",
  state: "RN",
  opening: "fevereiro de 2027",
  instagram: "https://www.instagram.com/formafitmoinho/",
  instagramHandle: "@formafitmoinho",
  /** Rótulo no CRM, no admin e nos pixels. */
  label: "Forma Fit Moinho · Lista VIP",
  note: "Veio da página da nova unidade (/moinho, Moinho dos Ventos, Extremoz/RN). Entrou na lista VIP da inauguração (cliente fundador).",
  noteGrupo: "Veio da página de captura do Grupo VIP (/moinho/grupo-vip, Moinho dos Ventos, Extremoz/RN). Entrou na lista VIP da inauguração (cliente fundador).",
  pixelCustomEvent: "ListaVipMoinho",
};

export const MOINHO_IMG = {
  logo: "/moinho/logo-forma-fit-extremoz.png",
  hero: "/moinho/hero.jpg",
  professor: "/moinho/professor.jpg",
  leg: "/moinho/leg.jpg",
  cardio: "/moinho/cardio.jpg",
  hack: "/moinho/hack.jpg",
  remada: "/moinho/remada.jpg",
  puxada: "/moinho/puxada.jpg",
  og: "/moinho/og-forma-fit-extremoz.jpg",
};

export const MOINHO_PERKS = [
  { n: "01", title: "Professor do seu lado", text: "Do primeiro ao melhor dia. Execução corrigida, carga ajustada e ninguém treinando perdido." },
  { n: "02", title: "Equipamento de ponta", text: "Musculação completa, com máquinas modernas para treinar com segurança e evoluir de verdade." },
  { n: "03", title: "Avaliação física", text: "Você sabe de onde parte e acompanha a evolução com números, não com achismo." },
  { n: "04", title: "Uma comunidade que puxa", text: "Gente que leva o treino a sério e te puxa pra cima nos dias em que a vontade falta." },
];

export const MOINHO_VIP_GETS = [
  "O preço de cliente fundador, antes de todo mundo",
  "A data exata da inauguração",
  "O endereço e as novidades da obra",
  "A abertura das vagas do 1º lote",
];

export const MOINHO_FAQ = [
  {
    q: "Onde vai ficar a nova Forma Fit?",
    a: "No Moinho dos Ventos, em Extremoz/RN. Pertinho de casa: sem trânsito e sem atravessar a cidade para treinar. O endereço completo sai primeiro para quem está na lista VIP.",
  },
  {
    q: "Quando inaugura?",
    a: "Em fevereiro de 2027. A data exata vai primeiro para a lista VIP, junto com as novidades da obra.",
  },
  {
    q: "O que é ser cliente fundador?",
    a: "As primeiras matrículas, no 1º lote, terão uma condição de fundador que não vai se repetir. As vagas são limitadas e quem está na lista VIP fica sabendo antes.",
  },
  {
    q: "Quanto vai custar?",
    a: "Os valores de fundador vão ser divulgados primeiro para a lista VIP. Entra na lista com seu nome e WhatsApp e você recebe antes de todo mundo.",
  },
  {
    q: "É a mesma Forma Fit do Natal Moda Shopping?",
    a: "É a mesma família. A Forma Fit Jardins, no Natal Moda Shopping, segue funcionando normalmente, e a unidade de Extremoz chega com o mesmo padrão de treino.",
  },
  {
    q: "Entrar na lista VIP tem custo ou compromisso?",
    a: "Nenhum. É grátis: você só fica sabendo de tudo primeiro e decide depois.",
  },
];
