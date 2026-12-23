-- BRINCAZ · 006 · Planos (Grátis, Mensal, Vitalício) e pagamentos pela Stripe.
-- Regras:
--  * Grátis: até 4 brinquedos e até 10 reservas criadas por mês (horário de Brasília).
--    Ao bater o limite de reservas, o link de reservas continua no ar, mas o pedido vai
--    para o WhatsApp da locadora (não grava no sistema).
--  * Mensal em dia, Vitalício e "ativo" (liberado pela equipe): sem limite.
--  * Só o servidor muda o plano (webhook da Stripe com assinatura conferida).

alter table public.lojas drop constraint if exists lojas_plano_check;
alter table public.lojas add constraint lojas_plano_check
  check (plano in ('gratis', 'mensal', 'vitalicio', 'ativo', 'bloqueado'));

alter table public.lojas
  add column if not exists plano_ate timestamptz,
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text;
create unique index if not exists lojas_stripe_sub_idx on public.lojas (stripe_subscription_id) where stripe_subscription_id is not null;
-- O usuário não altera plano, datas nem dados da Stripe: o grant de update em lojas é por coluna (001).

-- ---------- Regras de limite ----------
create or replace function privado.limite_brinquedos() returns integer language sql immutable as $$ select 4 $$;
create or replace function privado.limite_reservas() returns integer language sql immutable as $$ select 10 $$;

create or replace function privado.sem_limite(p_plano text, p_ate timestamptz)
returns boolean language sql stable set search_path = ''
as $$
  select case
    when p_plano in ('vitalicio', 'ativo') then true
    when p_plano = 'mensal' then p_ate is null or p_ate > now()
    else false
  end
$$;

create or replace function privado.inicio_do_mes()
returns timestamptz language sql stable set search_path = ''
as $$ select (date_trunc('month', now() at time zone 'America/Sao_Paulo')) at time zone 'America/Sao_Paulo' $$;

create or replace function privado.reservas_no_mes(p_loja uuid)
returns integer language sql stable security definer set search_path = ''
as $$ select count(*)::integer from public.reservas r where r.loja_id = p_loja and r.criado_em >= privado.inicio_do_mes() $$;

create or replace function privado.aceita_reserva(p_loja uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select privado.sem_limite(l.plano, l.plano_ate) or privado.reservas_no_mes(l.id) < privado.limite_reservas()
    from public.lojas l where l.id = p_loja
$$;

-- Novo brinquedo respeita o limite do Grátis.
create or replace function privado.tg_brinquedo_limite()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare l public.lojas; v_qtd integer;
begin
  -- Trava a linha da locadora: dois cliques ao mesmo tempo não furam o limite.
  select * into l from public.lojas where id = new.loja_id for update;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  if l.plano = 'bloqueado' then raise exception 'CONTA_BLOQUEADA' using errcode = 'P0001'; end if;
  if not privado.sem_limite(l.plano, l.plano_ate) then
    select count(*) into v_qtd from public.brinquedos where loja_id = new.loja_id;
    if v_qtd >= privado.limite_brinquedos() then raise exception 'LIMITE_BRINQUEDOS' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
drop trigger if exists brinquedo_limite on public.brinquedos;
create trigger brinquedo_limite before insert on public.brinquedos
for each row execute function privado.tg_brinquedo_limite();

-- Nova reserva (pelo painel ou pelo link) respeita o limite do Grátis.
create or replace function privado.tg_reserva_limite()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare l public.lojas;
begin
  select * into l from public.lojas where id = new.loja_id for update;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  if not privado.sem_limite(l.plano, l.plano_ate)
     and privado.reservas_no_mes(new.loja_id) >= privado.limite_reservas() then
    raise exception 'LIMITE_RESERVAS' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists reserva_limite on public.reservas;
create trigger reserva_limite before insert on public.reservas
for each row execute function privado.tg_reserva_limite();

revoke execute on function privado.tg_brinquedo_limite(), privado.tg_reserva_limite(), privado.reservas_no_mes(uuid),
  privado.aceita_reserva(uuid) from public, anon, authenticated;

-- Situação do plano para o painel.
create or replace function public.meu_plano()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare l public.lojas;
begin
  select * into l from public.lojas where id = privado.minha_loja();
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  return jsonb_build_object(
    'plano', l.plano, 'plano_ate', l.plano_ate,
    'sem_limite', privado.sem_limite(l.plano, l.plano_ate),
    'assinatura', l.stripe_subscription_id is not null,
    'brinquedos', (select count(*) from public.brinquedos b where b.loja_id = l.id),
    'limite_brinquedos', privado.limite_brinquedos(),
    'reservas_mes', privado.reservas_no_mes(l.id),
    'limite_reservas', privado.limite_reservas()
  );
end $$;
revoke execute on function public.meu_plano() from public, anon;
grant execute on function public.meu_plano() to authenticated;

-- ---------- Link de reservas: avisa quando o pedido deve ir pelo WhatsApp ----------
create or replace function public.vitrine_loja(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare l public.lojas;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' then return null; end if;
  select * into l from public.lojas where slug = p_slug;
  if not found or l.plano = 'bloqueado' then return null; end if;
  return jsonb_build_object(
    'loja', jsonb_build_object('nome', l.nome, 'slug', l.slug, 'whatsapp', l.whatsapp, 'cidade', l.cidade,
      'pix_desconto', l.pix_desconto, 'sinal_pct', l.sinal_pct, 'intervalo_min', l.intervalo_min,
      'faixas', l.faixas, 'boas_vindas', l.boas_vindas,
      'pedido_whatsapp', not privado.aceita_reserva(l.id)),
    'brinquedos', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'nome', b.nome, 'categoria', b.categoria, 'descricao', b.descricao,
        'preco', b.preco, 'quantidade', b.quantidade, 'foto_path', b.foto_path, 'manutencao', b.manutencao) order by b.nome)
      from public.brinquedos b where b.loja_id = l.id and b.ativo), '[]'::jsonb),
    'combos', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'descricao', c.descricao, 'preco', c.preco,
        'combo_itens', (select coalesce(jsonb_agg(jsonb_build_object('brinquedo_id', ci.brinquedo_id, 'qtd', ci.qtd)), '[]'::jsonb)
                          from public.combo_itens ci where ci.combo_id = c.id)) order by c.nome)
      from public.combos c
      where c.loja_id = l.id and c.ativo
        and exists (select 1 from public.combo_itens ci where ci.combo_id = c.id)
        and not exists (select 1 from public.combo_itens ci join public.brinquedos b on b.id = ci.brinquedo_id
                        where ci.combo_id = c.id and not b.ativo)), '[]'::jsonb),
    'regras', coalesce((
      select jsonb_agg(jsonb_build_object('dias_semana', r.dias_semana, 'inicio', r.inicio, 'fim', r.fim, 'ajuste_pct', r.ajuste_pct, 'ativo', true))
      from public.regras_preco r where r.loja_id = l.id and r.ativo), '[]'::jsonb)
  );
end $$;

create or replace function public.vitrine_reservar(p_slug text, dados jsonb)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare l public.lojas; v_data date; v_wa text; v_id uuid; v_total numeric;
begin
  select * into l from public.lojas where slug = p_slug;
  if not found or l.plano = 'bloqueado' then raise exception 'NAO_ENCONTRADO'; end if;

  -- Isca para robôs: campo escondido que pessoa de verdade não preenche.
  if coalesce(dados ->> 'site', '') <> '' then return jsonb_build_object('ok', true); end if;

  begin v_data := (dados ->> 'data')::date; exception when others then raise exception 'HORARIO_INVALIDO'; end;
  if v_data is null or v_data < privado.hoje() or v_data > privado.hoje() + 365 then raise exception 'DATA_INVALIDA'; end if;

  v_wa := regexp_replace(coalesce(dados ->> 'cliente_whatsapp', ''), '\D', '', 'g');
  if v_wa !~ '^[0-9]{10,13}$' then raise exception 'TELEFONE_INVALIDO'; end if;
  if char_length(btrim(coalesce(dados ->> 'endereco', ''))) < 5 then raise exception 'ENDERECO_INVALIDO'; end if;

  -- Limite do plano Grátis: o pedido segue pelo WhatsApp da locadora.
  if not privado.aceita_reserva(l.id) then return jsonb_build_object('ok', false, 'whatsapp', true); end if;

  -- Limites contra spam
  if (select count(*) from public.reservas where loja_id = l.id and origem = 'link' and criado_em > now() - interval '1 hour') >= 20 then
    raise exception 'MUITOS_PEDIDOS';
  end if;
  if (select count(*) from public.reservas where loja_id = l.id and origem = 'link' and cliente_whatsapp = v_wa and criado_em > now() - interval '1 day') >= 3 then
    raise exception 'MUITOS_PEDIDOS';
  end if;

  begin
    v_id := privado.gravar_reserva(l.id, null, dados - 'desconto' - 'sinal' - 'sinal_pago' - 'pago_total' - 'status', 'link');
  exception when others then
    if sqlerrm = 'LIMITE_RESERVAS' then return jsonb_build_object('ok', false, 'whatsapp', true); end if;
    raise;
  end;
  select total into v_total from public.reservas where id = v_id;
  return jsonb_build_object('ok', true, 'total', v_total);
end $$;

-- ---------- Stripe ----------
create table if not exists privado.stripe_eventos (
  id          text primary key,
  tipo        text not null,
  teste       boolean not null default false,
  resultado   text,
  recebido_em timestamptz not null default now()
);
revoke all on privado.stripe_eventos from public, anon, authenticated;

-- Só os links de pagamento do BRINCAZ liberam plano (a conta Stripe é compartilhada com outros produtos).
create table if not exists privado.stripe_produtos (
  payment_link   text primary key,
  plano          text not null check (plano in ('mensal', 'vitalicio')),
  valor_centavos bigint not null check (valor_centavos > 0),
  moeda          text not null default 'brl'
);
revoke all on privado.stripe_produtos from public, anon, authenticated;

create or replace function privado.loja_admin(p_loja uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.membros m join privado.admins a on a.user_id = m.user_id where m.loja_id = p_loja) $$;
revoke all on function privado.loja_admin(uuid) from public, anon, authenticated;

create or replace function public.stripe_processar(p_id text, p_tipo text, p_obj jsonb, p_teste boolean default false)
returns text language plpgsql security definer set search_path = ''
as $$
declare v_teste boolean := coalesce(p_teste, false); v_loja uuid; v_fim timestamptz; v_sub text; v_res text := 'ignorado'; v_prod record;
begin
  if p_id is null or p_tipo is null then return 'invalido'; end if;
  insert into privado.stripe_eventos (id, tipo, teste) values (p_id, p_tipo, v_teste) on conflict (id) do nothing;
  if not found then return 'repetido'; end if;

  if p_tipo in ('checkout.session.completed', 'checkout.session.async_payment_succeeded') then
    if coalesce(p_obj->>'payment_status', '') not in ('paid', 'no_payment_required') then
      v_res := 'aguardando_pagamento';
    else
      begin
        v_loja := (p_obj->>'client_reference_id')::uuid;
      exception when others then v_loja := null;
      end;
      if v_teste then
        -- Pagamento de teste (cartão falso): só vale na locadora do admin, com o valor do plano real.
        select * into v_prod from privado.stripe_produtos
         where plano = case p_obj->>'mode' when 'subscription' then 'mensal' when 'payment' then 'vitalicio' end
         limit 1;
      else
        select * into v_prod from privado.stripe_produtos where payment_link = p_obj->>'payment_link';
      end if;
      if v_loja is null or not exists (select 1 from public.lojas where id = v_loja) then
        v_res := 'sem_loja';
      elsif v_teste and not privado.loja_admin(v_loja) then
        v_res := 'teste_recusado';
      elsif v_prod is null
         or (v_prod.plano = 'vitalicio' and p_obj->>'mode' is distinct from 'payment')
         or (v_prod.plano = 'mensal' and p_obj->>'mode' is distinct from 'subscription') then
        v_res := 'produto_desconhecido';
      elsif lower(coalesce(p_obj->>'currency', '')) <> v_prod.moeda
         or coalesce(nullif(p_obj->>'amount_total', '')::bigint, 0) < v_prod.valor_centavos then
        v_res := 'valor_incorreto';
      elsif v_prod.plano = 'vitalicio' then
        update public.lojas
           set plano = 'vitalicio', plano_ate = null,
               stripe_customer_id = coalesce(p_obj->>'customer', stripe_customer_id)
         where id = v_loja and plano <> 'bloqueado';
        v_res := case when found then 'vitalicio' else 'bloqueada' end;
      else
        update public.lojas
           set plano = case when plano in ('vitalicio', 'ativo') then plano else 'mensal' end,
               plano_ate = greatest(coalesce(plano_ate, now()), now() + interval '33 days'),
               stripe_customer_id = coalesce(p_obj->>'customer', stripe_customer_id),
               stripe_subscription_id = coalesce(p_obj->>'subscription', stripe_subscription_id)
         where id = v_loja and plano <> 'bloqueado';
        v_res := case when found then 'mensal' else 'bloqueada' end;
      end if;
    end if;

  elsif p_tipo = 'invoice.paid' then
    v_sub := coalesce(p_obj->>'subscription', p_obj #>> '{parent,subscription_details,subscription}');
    v_fim := to_timestamp(nullif(p_obj #>> '{lines,data,0,period,end}', '')::bigint) + interval '3 days';
    if v_sub is not null and v_fim is not null then
      update public.lojas
         set plano = case when plano in ('vitalicio', 'ativo') then plano else 'mensal' end,
             plano_ate = greatest(coalesce(plano_ate, now()), v_fim)
       where stripe_subscription_id = v_sub and plano <> 'bloqueado' and (not v_teste or privado.loja_admin(id));
      v_res := case when found then 'renovado' else 'sem_loja' end;
    end if;

  elsif p_tipo = 'customer.subscription.deleted' then
    update public.lojas
       set plano = 'gratis', plano_ate = null, stripe_subscription_id = null
     where stripe_subscription_id = p_obj->>'id' and plano = 'mensal' and (not v_teste or privado.loja_admin(id));
    v_res := case when found then 'cancelado' else 'sem_loja' end;

  elsif p_tipo = 'charge.refunded' then
    -- Só reembolso total de pagamento avulso (Vitalício); cobranças de assinatura têm fatura.
    if coalesce((p_obj->>'refunded')::boolean, false) and p_obj->>'customer' is not null
       and coalesce(p_obj->>'invoice', '') = '' then
      update public.lojas
         set plano = 'gratis', plano_ate = null
       where stripe_customer_id = p_obj->>'customer' and plano = 'vitalicio' and (not v_teste or privado.loja_admin(id));
      v_res := case when found then 'reembolsado' else 'sem_loja' end;
    end if;
  end if;

  update privado.stripe_eventos set resultado = v_res where id = p_id;
  return v_res;
end $$;

revoke all on function public.stripe_processar(text, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.stripe_processar(text, text, jsonb, boolean) to service_role;

-- Links de pagamento do BRINCAZ (Stripe, modo real).
insert into privado.stripe_produtos (payment_link, plano, valor_centavos, moeda) values
  ('plink_1UouyWI8U0H9b25Bm6LzuUcJ', 'mensal', 2990, 'brl'),
  ('plink_1UouyYI8U0H9b25BY7VSqXuJ', 'vitalicio', 29700, 'brl')
on conflict (payment_link) do update set plano = excluded.plano, valor_centavos = excluded.valor_centavos, moeda = excluded.moeda;

-- Novos preços (23/12/2026): Mensal R$ 59,90 e Vitalício R$ 497. Os links antigos continuam reconhecidos.
insert into privado.stripe_produtos (payment_link, plano, valor_centavos, moeda) values
  ('plink_1UpoRpI8U0H9b25BPF8jW25e', 'mensal', 5990, 'brl'),
  ('plink_1UpoRrI8U0H9b25B1kKJLgVb', 'vitalicio', 49700, 'brl')
on conflict (payment_link) do update set plano = excluded.plano, valor_centavos = excluded.valor_centavos, moeda = excluded.moeda;
