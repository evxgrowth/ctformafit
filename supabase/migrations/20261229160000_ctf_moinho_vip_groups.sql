-- Forma Fit Moinho (Extremoz): Grupos VIP do WhatsApp com rodízio.
-- Cada inscrição (página /moinho/grupo-vip e lista VIP da /moinho) vai para o primeiro grupo com link
-- que ainda não chegou no limite (padrão 1.000). Lotou, o próximo grupo assume.
-- Aplicada no projeto landing-pages em 29/12/2026 (pedido 4585). Só aditiva e idempotente.
create table if not exists public.ctf_vip_groups (
  id smallint primary key check (id between 1 and 10),
  name text not null,
  url text not null default '',
  capacity integer not null default 1000 check (capacity > 0),
  joined integer not null default 0 check (joined >= 0),
  updated_at timestamptz not null default now()
);
insert into public.ctf_vip_groups (id, name, url) values
  (1, 'Grupo VIP #01', 'https://chat.whatsapp.com/KkqO3NM7Utg1klk1eMzCPS'),
  (2, 'Grupo VIP #02', 'https://chat.whatsapp.com/J62DvuudTGeJGRGB5XsOaM'),
  (3, 'Grupo VIP #03', 'https://chat.whatsapp.com/J8SaQ7bF5qVLPMEkaDT9Pz'),
  (4, 'Grupo VIP #04', ''),
  (5, 'Grupo VIP #05', '')
on conflict (id) do nothing;

alter table public.ctf_vip_groups enable row level security;
revoke all on public.ctf_vip_groups from anon, authenticated;
grant all on public.ctf_vip_groups to service_role;

alter table public.ctf_leads add column if not exists vip_group smallint;
create index if not exists ctf_leads_vip_group_idx on public.ctf_leads (vip_group) where vip_group is not null;

-- Escolhe o grupo da próxima inscrição e já conta a vaga (com trava, sem corrida entre acessos).
-- Se todos os grupos com link lotarem, continua mandando para o último grupo com link.
create or replace function public.ctf_vip_assign()
returns table (group_id smallint, group_url text, group_name text)
language plpgsql security definer set search_path = public as $$
declare g public.ctf_vip_groups;
begin
  select * into g from public.ctf_vip_groups
   where url <> '' and joined < capacity
   order by id limit 1 for update;
  if not found then
    select * into g from public.ctf_vip_groups where url <> '' order by id desc limit 1 for update;
  end if;
  if not found then return; end if;
  update public.ctf_vip_groups set joined = joined + 1, updated_at = now() where id = g.id;
  return query select g.id, g.url, g.name;
end $$;
revoke execute on function public.ctf_vip_assign() from public, anon, authenticated;
grant execute on function public.ctf_vip_assign() to service_role;
