import type { Metadata } from "next";
import { GrupoVipCapture } from "@/components/moinho/GrupoVipCapture";
import { hasVipGroup } from "@/lib/vip-groups";
import { MOINHO, MOINHO_IMG } from "@/lib/moinho";

// Sem cache: o grupo da vez muda com as inscrições.
export const dynamic = "force-dynamic";

const title = "Grupo VIP | Forma Fit Extremoz (Moinho dos Ventos)";
const description = `Entre no Grupo VIP da ${MOINHO.name}, a nova academia do ${MOINHO.district}, em ${MOINHO.city}/${MOINHO.state}: preço de cliente fundador e novidades da inauguração antes de todo mundo.`;

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: `${MOINHO.path}/grupo-vip` },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    title: "Grupo VIP da Forma Fit Extremoz",
    description,
    images: [{ url: MOINHO_IMG.og, width: 1200, height: 630, alt: "Forma Fit Extremoz: Grupo VIP da inauguração" }],
  },
  // Página de captura para anúncios: a página que aparece no Google é a /moinho.
  robots: { index: false, follow: true },
};

export default async function GrupoVipMoinho() {
  return <GrupoVipCapture hasGroup={await hasVipGroup()} />;
}
