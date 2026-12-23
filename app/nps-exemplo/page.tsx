import type { Metadata } from "next";
import Image from "next/image";
import { computeStats } from "@/lib/nps-stats";
import { SAMPLE_STARTED, sampleRows } from "@/lib/nps-sample";
import { NpsDashboard } from "@/components/nps/Dashboard";

// Demonstração do painel NPS com dados FICTÍCIOS (para apresentar ao cliente). Não lê o banco.
export const metadata: Metadata = {
  title: "Exemplo do painel NPS",
  robots: { index: false, follow: false },
};

export default function NpsExemplo() {
  const stats = computeStats(sampleRows(), SAMPLE_STARTED);
  return (
    <main className="min-h-[100svh] bg-[#070707] px-4 py-6 text-[#f4f1ea] sm:px-8 lg:py-10">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative h-12 w-28">
              <Image src="/images/logo-formafit.png" alt="CT Forma Fit" fill sizes="112px" className="object-contain object-left" priority />
            </div>
            <div>
              <h1 className="font-display text-3xl font-black uppercase italic text-white sm:text-4xl">Painel NPS</h1>
              <p className="text-sm text-white/60">Pesquisa de satisfação dos alunos · últimos 90 dias</p>
            </div>
          </div>
          <span className="bg-amber-400 px-3 py-1 text-xs font-bold uppercase tracking-wide text-black">Exemplo com dados fictícios</span>
        </header>
        <NpsDashboard s={stats} />
        <p className="pt-4 text-center text-xs text-white/35">Demonstração. Os números, nomes e comentários são inventados para mostrar como o painel funciona.</p>
      </div>
    </main>
  );
}
