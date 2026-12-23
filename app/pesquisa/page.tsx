import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { normalizeSource } from "@/lib/nps";
import { Survey } from "@/components/nps/Survey";

export const metadata: Metadata = {
  title: "Pesquisa do aluno",
  description: "Conta pra gente como está o seu treino no CT Forma Fit.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

// Link para o aluno: /pesquisa · por local: /pesquisa?origem=recepcao · teste da equipe: /pesquisa?teste=1
export default async function Pesquisa({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const s = await getSettings();
  return (
    <Survey
      professors={s.nps.professors}
      googleReviewUrl={s.nps.google_review_url}
      instagramUrl={s.nps.instagram_url}
      source={normalizeSource(q.origem ?? q.o)}
      test={q.teste === "1"}
    />
  );
}
