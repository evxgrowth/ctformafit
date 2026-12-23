-- NPS completo do CT Forma Fit (pedido 4010, Shark #744). Só aditivo.
-- Mesmo padrão do resto do ctf_: RLS ligado e sem políticas; só o servidor do site (service_role) lê e grava.
-- As perguntas estão em lib/nps.ts; notas dos atributos ficam em ratings (jsonb: chave -> 1..5, 0 = "não uso").

create table if not exists public.ctf_nps_responses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  source text not null default 'geral',
  is_test boolean not null default false,
  nps smallint check (nps between 0 and 10),
  nps_reason text,
  tenure text,
  frequency text,
  training_time text,
  goal text,
  professor text,
  ratings jsonb not null default '{}'::jsonb,
  churn_risk text,
  churn_reasons text[] not null default '{}',
  churn_text text,
  golden text,
  contact_name text,
  contact_phone text,
  ip_hash text,
  user_agent text
);

create index if not exists ctf_nps_created_idx on public.ctf_nps_responses (created_at desc);
create index if not exists ctf_nps_completed_idx on public.ctf_nps_responses (completed_at desc) where completed_at is not null;
create index if not exists ctf_nps_ip_idx on public.ctf_nps_responses (ip_hash, created_at desc);

alter table public.ctf_nps_responses enable row level security;
revoke all on public.ctf_nps_responses from anon, authenticated;
grant all on public.ctf_nps_responses to service_role;
