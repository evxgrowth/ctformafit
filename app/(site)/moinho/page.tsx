import type { Metadata } from "next";
import { MoinhoLanding } from "@/components/moinho/MoinhoLanding";
import { getSettings } from "@/lib/settings";
import { moinhoNext } from "@/lib/moinho-next";
import { MOINHO, MOINHO_IMG } from "@/lib/moinho";
import { SITE } from "@/lib/site";

export const revalidate = 300;

const title = "Forma Fit Moinho dos Ventos | Nova academia em Extremoz/RN";
const description =
  "Vem aí a Forma Fit Extremoz, no Moinho dos Ventos: musculação completa com professores do seu lado, pertinho de casa. Inauguração em fevereiro de 2027. Entre na lista VIP e garanta a condição de cliente fundador.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  keywords: [
    "academia Extremoz",
    "academia Moinho dos Ventos",
    "academia Moinho dos Ventos Extremoz",
    "musculação Extremoz",
    "Forma Fit Extremoz",
    "Forma Fit Moinho",
    "nova academia Extremoz",
  ],
  alternates: { canonical: MOINHO.path },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: `${SITE.url}${MOINHO.path}`,
    siteName: MOINHO.name,
    title: "Vem aí: Forma Fit Extremoz",
    description,
    images: [{ url: MOINHO_IMG.og, width: 1200, height: 630, alt: "Forma Fit Extremoz: inauguração em fevereiro de 2027" }],
  },
  twitter: { card: "summary_large_image", title: "Vem aí: Forma Fit Extremoz", description, images: [MOINHO_IMG.og] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
};

export default async function Moinho() {
  const s = await getSettings();
  return <MoinhoLanding hasGroup={moinhoNext(s).kind === "grupo"} />;
}
