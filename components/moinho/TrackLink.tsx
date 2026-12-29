"use client";

import type { ReactNode } from "react";
import { sendInternal } from "@/lib/client-track";

/** Link com registro do clique no painel (analytics interno). */
export function TrackLink({
  href,
  label,
  className,
  children,
  external,
}: {
  href: string;
  label: string;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      className={className}
      onClick={() => sendInternal("cta_click", { label })}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}
