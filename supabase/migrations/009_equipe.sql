-- =====================================================================
-- BRINCAZ · 009 · Equipe (funcionários) — só nos planos pagos
-- O dono cadastra quem trabalha com ele, marca folgas e escala quem vai em
-- cada festa. O sistema mostra quem está livre e avisa quando alguém já
-- está em outra festa no mesmo horário. Funcionário não acessa o sistema.
-- =====================================================================

create table if not exists public.equipe (
  id         uuid primary key default gen_random_uuid(),
  loja_id    uuid not null references public.lojas(id) on delete cascade,
  nome       text not null check (char_length(btrim(nome)) between 2 and 60),
  whatsapp   text check (whatsapp is null or whatsapp ~ '^[0-9]{10,13}$'),
  funcao     text check (funcao is null or char_length(btrim(funcao)) between 1 and 30),
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now(),
  unique (id, loja_id)
);
create index if not exists equipe_loja_idx on public.equipe(loja_id);

-- Dias em que a pessoa não pode trabalhar
create table if not exists public.equipe_folgas (
  equipe_id  uuid not null,
  loja_id    uuid not null,
  data       date not null,
  primary key (equipe_id, data),
  foreign key (equipe_id, loja_id) references public.equipe(id, loja_id) on delete cascade
);
create index if not exists folgas_loja_data_idx on public.equipe_folgas(loja_id, data);

-- Quem vai em cada festa (a pessoa e a reserva têm que ser da mesma locadora)
create table if not exists public.reserva_equipe (
  reserva_id  uuid not null,
  equipe_id   uuid not null,
  loja_id     uuid not null,
  primary key (reserva_id, equipe_id),
  foreign key (reserva_id, loja_id) references public.reservas(id, loja_id) on delete cascade,
  foreign key (equipe_id, loja_id) references public.equipe(id, loja_id) on delete cascade
);
create index if not exists reserva_equipe_loja_idx on public.reserva_equipe(loja_id);
create index if not exists reserva_equipe_pessoa_idx on public.reserva_equipe(equipe_id);

alter table public.equipe enable row level security;
alter table public.equipe_folgas enable row level security;
alter table public.reserva_equipe enable row level security;

revoke all on public.equipe, public.equipe_folgas, public.reserva_equipe from public, anon, authenticated;
grant select, insert, update, delete on public.equipe to authenticated;
grant select, insert, delete on public.equipe_folgas, public.reserva_equipe to authenticated;

do $$
declare t text;
begin
  foreach t in array array['equipe', 'equipe_folgas', 'reserva_equipe'] loop
    execute format('drop policy if exists %I on public.%I', t || '_ver', t);
    execute format('create policy %I on public.%I for select to authenticated using (privado.e_membro(loja_id))', t || '_ver', t);
    execute format('drop policy if exists %I on public.%I', t || '_criar', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (privado.e_membro(loja_id))', t || '_criar', t);
    execute format('drop policy if exists %I on public.%I', t || '_apagar', t);
    execute format('create policy %I on public.%I for delete to authenticated using (privado.e_membro(loja_id))', t || '_apagar', t);
  end loop;
end $$;
drop policy if exists equipe_editar on public.equipe;
create policy equipe_editar on public.equipe for update to authenticated
  using (privado.e_membro(loja_id)) with check (privado.e_membro(loja_id));

-- Equipe é dos planos pagos: o banco recusa no Grátis (mesmo se alguém mexer no navegador)
create or replace function privado.tg_equipe_plano()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare l record;
begin
  select plano, plano_ate into l from public.lojas where id = new.loja_id;
  if not privado.sem_limite(l.plano, l.plano_ate) then
    raise exception 'EQUIPE_PLANO_PAGO' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists equipe_plano on public.equipe;
create trigger equipe_plano before insert on public.equipe
for each row execute function privado.tg_equipe_plano();
drop trigger if exists reserva_equipe_plano on public.reserva_equipe;
create trigger reserva_equipe_plano before insert on public.reserva_equipe
for each row execute function privado.tg_equipe_plano();

-- Ninguém muda a locadora de um funcionário depois de criado
create or replace function privado.tg_equipe_fixa()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.loja_id := old.loja_id;
  return new;
end $$;
drop trigger if exists equipe_fixa on public.equipe;
create trigger equipe_fixa before update on public.equipe
for each row execute function privado.tg_equipe_fixa();
