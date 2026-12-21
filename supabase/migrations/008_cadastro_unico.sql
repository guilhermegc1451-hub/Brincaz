-- =====================================================================
-- BRINCAZ · 008 · Um cadastro por e-mail e por WhatsApp
-- Evita que a mesma pessoa crie várias contas (ex.: para usar o Grátis
-- de novo). O e-mail é comparado "limpo": sem maiúsculas, sem o +apelido
-- e, no Gmail, sem os pontos. O WhatsApp é comparado só pelos números,
-- sem o 55 do Brasil e sem o 9 extra do celular.
-- =====================================================================

create or replace function privado.email_norm(p text)
returns text language sql immutable set search_path = ''
as $$
  select case
    when p is null or position('@' in p) = 0 then nullif(lower(btrim(p)), '')
    else (
      with x as (
        select split_part(lower(btrim(p)), '@', 1) as u, split_part(lower(btrim(p)), '@', 2) as d
      ), y as (
        select split_part(u, '+', 1) as u, case when d = 'googlemail.com' then 'gmail.com' else d end as d from x
      )
      select (case when d = 'gmail.com' then replace(u, '.', '') else u end) || '@' || d from y
    )
  end
$$;

create or replace function privado.fone_norm(p text)
returns text language plpgsql immutable set search_path = ''
as $$
declare v text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if v = '' then return null; end if;
  if char_length(v) in (12, 13) and left(v, 2) = '55' then v := substr(v, 3); end if;
  -- celular com 11 dígitos (DDD + 9 + 8): tira o 9 para "(11) 9xxxx" e "(11) xxxx" contarem igual
  if char_length(v) = 11 and substr(v, 3, 1) = '9' then v := left(v, 2) || substr(v, 4); end if;
  return v;
end $$;

-- E-mail "limpo" de cada conta
create table if not exists privado.contas (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email_norm text unique
);
insert into privado.contas (user_id, email_norm)
select id, privado.email_norm(email) from auth.users
on conflict (user_id) do nothing;

-- Um WhatsApp por locadora (vale também quando alguém troca o número em Ajustes).
-- O número "limpo" fica numa coluna preenchida pelo banco; o usuário não mexe nela.
alter table public.lojas add column if not exists whatsapp_norm text;
revoke update (whatsapp_norm) on public.lojas from authenticated, anon;

create or replace function privado.tg_loja_whatsapp()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.whatsapp_norm := privado.fone_norm(new.whatsapp);
  if new.whatsapp_norm is not null and exists (
    select 1 from public.lojas l where l.whatsapp_norm = new.whatsapp_norm and l.id <> new.id
  ) then
    raise exception 'WHATSAPP_EM_USO' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists loja_whatsapp on public.lojas;
create trigger loja_whatsapp before insert or update of whatsapp on public.lojas
for each row execute function privado.tg_loja_whatsapp();

update public.lojas set whatsapp_norm = privado.fone_norm(whatsapp) where whatsapp_norm is distinct from privado.fone_norm(whatsapp);
create unique index if not exists lojas_whatsapp_norm_uk on public.lojas (whatsapp_norm) where whatsapp_norm is not null;

-- Antes de criar a conta: barra e-mail ou WhatsApp que já existem
create or replace function privado.tg_cadastro_unico()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_wa text;
begin
  if new.email is not null and exists (
    select 1 from privado.contas c where c.email_norm = privado.email_norm(new.email)
  ) then
    raise exception 'EMAIL_EM_USO' using errcode = 'P0001';
  end if;
  v_wa := privado.fone_norm(new.raw_user_meta_data ->> 'whatsapp');
  if v_wa is not null and exists (
    select 1 from public.lojas l where l.whatsapp_norm = v_wa
  ) then
    raise exception 'WHATSAPP_EM_USO' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists cadastro_unico on auth.users;
create trigger cadastro_unico before insert on auth.users
for each row execute function privado.tg_cadastro_unico();

create or replace function privado.tg_guardar_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into privado.contas (user_id, email_norm) values (new.id, privado.email_norm(new.email))
  on conflict (user_id) do update set email_norm = excluded.email_norm;
  return new;
end $$;

drop trigger if exists guardar_email on auth.users;
create trigger guardar_email after insert or update of email on auth.users
for each row execute function privado.tg_guardar_email();

-- Consulta antes do cadastro, para mostrar uma mensagem clara na tela.
-- Só responde sim/não para os dois dados digitados; nada mais da conta.
create or replace function public.cadastro_livre(p_email text, p_whatsapp text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare v_wa text := privado.fone_norm(p_whatsapp);
begin
  return jsonb_build_object(
    'email', not exists (select 1 from privado.contas c where c.email_norm = privado.email_norm(left(p_email, 200))),
    'whatsapp', v_wa is null or not exists (
      select 1 from public.lojas l where l.whatsapp_norm = v_wa)
  );
end $$;

revoke all on function public.cadastro_livre(text, text) from public;
grant execute on function public.cadastro_livre(text, text) to anon, authenticated;
revoke all on table privado.contas from public, anon, authenticated;
