"use client";

import { useState } from "react";

export function CopyLink({ url, label }: { url: string; label: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="flex items-center gap-2 border border-white/10 bg-black/30 px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-white/50">{label}</p>
        <p className="truncate font-mono text-[13px] text-white">{url}</p>
      </div>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setOk(true);
            setTimeout(() => setOk(false), 1800);
          } catch {}
        }}
        className="shrink-0 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
      >
        {ok ? "Copiado ✓" : "Copiar"}
      </button>
      <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs font-semibold text-[#ff8a3d] hover:underline">
        Abrir ↗
      </a>
    </div>
  );
}
