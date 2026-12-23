-- =====================================================================
-- BRINCAZ · 011 · Página da reserva do cliente (orçamento, contrato assinado,
-- Pix do sinal e recibo), taxa de entrega por região, gastos e plano Essencial.
-- =====================================================================

-- ---------- Entrega e Pix ----------
create or replace function public.taxas_validas(t jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare x jsonb; nomes text[] := '{}';
begin
  if t is null or jsonb_typeof(t) <> 'array' or jsonb_array_length(t) > 40 then return false; end if;
  for x in select * from jsonb_array_elements(t) loop
    if jsonb_typeof(x) <> 'object' or jsonb_typeof(x -> 'nome') is distinct from 'string' or jsonb_typeof(x -> 'valor') is distinct from 'number'
       or char_length(btrim(x ->> 'nome')) not between 1 and 40 or btrim(x ->> 'nome') <> x ->> 'nome'
       or (x ->> 'valor')::numeric not between 0 and 10000 or lower(x ->> 'nome') = any (nomes) then return false; end if;
    nomes := nomes || lower(x ->> 'nome');
  end loop;
  return true;
end $$;
revoke all on function public.taxas_validas(jsonb) from public, anon;
grant execute on function public.taxas_validas(jsonb) to authenticated;

alter table public.lojas
  add column if not exists taxas_entrega jsonb not null default '[]'::jsonb,
  add column if not exists frete_gratis_acima numeric(10,2),
  add column if not exists pix_tipo text,
  add column if not exists nivel text not null default 'completo'; -- só vale quando plano = 'mensal'
alter table public.lojas drop constraint if exists lojas_taxas_check, drop constraint if exists lojas_frete_check,
  drop constraint if exists lojas_pix_tipo_check, drop constraint if exists lojas_nivel_check;
alter table public.lojas
  add constraint lojas_taxas_check check (public.taxas_validas(taxas_entrega)),
  add constraint lojas_frete_check check (frete_gratis_acima is null or frete_gratis_acima between 0 and 100000),
  add constraint lojas_pix_tipo_check check (pix_tipo is null or pix_tipo in ('cpf', 'cnpj', 'celular', 'email', 'aleatoria')),
  add constraint lojas_nivel_check check (nivel in ('essencial', 'completo'));
grant update (taxas_entrega, frete_gratis_acima, pix_tipo) on public.lojas to authenticated;

alter table public.reservas
  add column if not exists taxa_entrega numeric(10,2) not null default 0,
  add column if not exists regiao text,
  add column if not exists token uuid not null default gen_random_uuid();
alter table public.reservas drop constraint if exists reservas_taxa_check;
alter table public.reservas add constraint reservas_taxa_check check (taxa_entrega between 0 and 10000 and (regiao is null or char_length(regiao) <= 40));
create unique index if not exists reservas_token_uk on public.reservas (token);

create or replace function privado.gravar_reserva(p_loja uuid, p_id uuid, d jsonb, p_origem text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  l public.lojas; b public.brinquedos; c public.combos; r record;
  v_data date; v_ini time; v_fim time; v_status text; v_forma text;
  v_nome text; v_wa text; v_end text; v_tipo text; v_obs text;
  v_it jsonb; v_q integer; v_preco numeric(10,2);
  v_linhas jsonb := '[]'::jsonb; v_ocupa jsonb := '{}'::jsonb;
  v_sub numeric(12,2) := 0; v_dpix numeric(12,2); v_desc numeric(12,2); v_total numeric(12,2); v_sinal numeric(12,2);
  v_cli uuid; v_taxa numeric(10,2) := 0; v_regiao text; v_id uuid := p_id; v_link boolean := (p_origem = 'link');
begin
  select * into l from public.lojas where id = p_loja;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  if l.plano = 'bloqueado' then raise exception 'CONTA_BLOQUEADA'; end if;

  begin
    v_data := (d ->> 'data')::date; v_ini := (d ->> 'hora_inicio')::time; v_fim := (d ->> 'hora_fim')::time;
  exception when others then raise exception 'HORARIO_INVALIDO'; end;
  if v_data is null or v_ini is null or v_fim is null or v_fim <= v_ini then raise exception 'HORARIO_INVALIDO'; end if;

  v_status := coalesce(nullif(d ->> 'status', ''), 'pre_reserva');
  if v_status not in ('pre_reserva', 'confirmada', 'concluida', 'cancelada') then raise exception 'STATUS_INVALIDO'; end if;
  if v_link then v_status := 'pre_reserva'; end if;
  v_forma := coalesce(nullif(d ->> 'forma_pagamento', ''), 'combinar');
  if v_forma not in ('pix', 'dinheiro', 'cartao', 'combinar') then raise exception 'FORMA_INVALIDA'; end if;

  v_nome := btrim(coalesce(d ->> 'cliente_nome', ''));
  if char_length(v_nome) not between 2 and 80 then raise exception 'NOME_INVALIDO'; end if;
  v_wa := nullif(regexp_replace(coalesce(d ->> 'cliente_whatsapp', ''), '\D', '', 'g'), '');
  if v_wa is not null and v_wa !~ '^[0-9]{10,13}$' then raise exception 'TELEFONE_INVALIDO'; end if;
  v_end := nullif(left(btrim(coalesce(d ->> 'endereco', '')), 200), '');
  v_tipo := nullif(left(btrim(coalesce(d ->> 'tipo_evento', '')), 40), '');
  v_obs := nullif(left(btrim(coalesce(d ->> 'obs', '')), 500), '');

  if jsonb_typeof(d -> 'itens') is distinct from 'array' or jsonb_array_length(d -> 'itens') not between 1 and 30 then
    raise exception 'ITENS_INVALIDOS';
  end if;

  -- Uma gravação por vez por locadora e dia: dois pedidos simultâneos não pegam o mesmo brinquedo.
  perform pg_advisory_xact_lock(hashtext(p_loja::text || v_data::text));

  for v_it in select * from jsonb_array_elements(d -> 'itens') loop
    begin v_q := (v_it ->> 'qtd')::integer; exception when others then raise exception 'ITENS_INVALIDOS'; end;
    if v_q is null or v_q not between 1 and 50 then raise exception 'ITENS_INVALIDOS'; end if;
    v_preco := null;
    if v_it ->> 'tipo' = 'brinquedo' then
      begin
        select * into b from public.brinquedos where id = (v_it ->> 'id')::uuid and loja_id = p_loja;
      exception when others then raise exception 'ITENS_INVALIDOS'; end;
      if not found then raise exception 'ITENS_INVALIDOS'; end if;
      if p_id is not null and not v_link then
        select preco_unit into v_preco from public.reserva_linhas where reserva_id = p_id and tipo = 'brinquedo' and brinquedo_id = b.id limit 1;
      end if;
      v_preco := coalesce(v_preco, privado.preco_na_data(p_loja, b.preco, v_data));
      v_linhas := v_linhas || jsonb_build_object('tipo', 'brinquedo', 'brinquedo_id', b.id, 'nome', b.nome, 'qtd', v_q, 'preco', v_preco);
      v_ocupa := jsonb_set(v_ocupa, array[b.id::text], to_jsonb(coalesce((v_ocupa ->> b.id::text)::integer, 0) + v_q));
    elsif v_it ->> 'tipo' = 'combo' then
      begin
        select * into c from public.combos where id = (v_it ->> 'id')::uuid and loja_id = p_loja;
      exception when others then raise exception 'ITENS_INVALIDOS'; end;
      if not found or (v_link and not c.ativo) then raise exception 'ITENS_INVALIDOS'; end if;
      if p_id is not null and not v_link then
        select preco_unit into v_preco from public.reserva_linhas where reserva_id = p_id and tipo = 'combo' and combo_id = c.id limit 1;
      end if;
      v_preco := coalesce(v_preco, privado.preco_na_data(p_loja, c.preco, v_data));
      v_linhas := v_linhas || jsonb_build_object('tipo', 'combo', 'combo_id', c.id, 'nome', c.nome, 'qtd', v_q, 'preco', v_preco);
      if not exists (select 1 from public.combo_itens where combo_id = c.id) then raise exception 'ITENS_INVALIDOS'; end if;
      for r in select ci.brinquedo_id, ci.qtd from public.combo_itens ci where ci.combo_id = c.id loop
        v_ocupa := jsonb_set(v_ocupa, array[r.brinquedo_id::text], to_jsonb(coalesce((v_ocupa ->> r.brinquedo_id::text)::integer, 0) + r.qtd * v_q));
      end loop;
    else
      raise exception 'ITENS_INVALIDOS';
    end if;
    v_sub := v_sub + v_preco * v_q;
  end loop;

  if v_status in ('pre_reserva', 'confirmada') then
    perform privado.conferir_agenda(p_loja, v_data, v_ini, v_fim, v_ocupa, p_id, v_link);
  end if;

  v_dpix := case when v_forma = 'pix' then round(v_sub * l.pix_desconto / 100, 2) else 0 end;
  v_desc := case when v_link then 0 else least(greatest(coalesce(nullif(d ->> 'desconto', '')::numeric, 0), 0), v_sub - v_dpix) end;
  -- Entrega: no link, o valor vem das regiões cadastradas; no painel, a locadora pode digitar.
  v_regiao := nullif(left(btrim(coalesce(d ->> 'regiao', '')), 40), '');
  if v_link then
    if jsonb_array_length(l.taxas_entrega) > 0 then
      select (x ->> 'valor')::numeric into v_taxa from jsonb_array_elements(l.taxas_entrega) x where x ->> 'nome' = v_regiao limit 1;
      if not found then raise exception 'REGIAO_INVALIDA'; end if;
      if l.frete_gratis_acima is not null and v_sub - v_dpix >= l.frete_gratis_acima then v_taxa := 0; end if;
    else v_regiao := null; end if;
  else
    begin v_taxa := coalesce(nullif(d ->> 'taxa_entrega', '')::numeric, 0); exception when others then raise exception 'TAXA_INVALIDA'; end;
    if v_taxa < 0 or v_taxa > 10000 then raise exception 'TAXA_INVALIDA'; end if;
  end if;
  v_total := greatest(v_sub - v_dpix - v_desc, 0) + v_taxa;
  v_sinal := case when v_link then round(v_total * l.sinal_pct / 100, 2)
                  else coalesce(nullif(d ->> 'sinal', '')::numeric, round(v_total * l.sinal_pct / 100, 2)) end;
  v_sinal := least(greatest(v_sinal, 0), v_total);

  -- Cliente: acha pelo WhatsApp (ou pelo nome, se não tiver WhatsApp) ou cria.
  if v_wa is not null then
    select id into v_cli from public.clientes where loja_id = p_loja and whatsapp = v_wa;
  else
    select id into v_cli from public.clientes where loja_id = p_loja and whatsapp is null and lower(nome) = lower(v_nome) limit 1;
  end if;
  if v_cli is null then
    insert into public.clientes (loja_id, nome, whatsapp, endereco) values (p_loja, v_nome, v_wa, v_end) returning id into v_cli;
  elsif v_end is not null then
    update public.clientes set endereco = coalesce(endereco, v_end) where id = v_cli;
  end if;

  if v_id is null then
    insert into public.reservas (loja_id, cliente_id, cliente_nome, cliente_whatsapp, data, hora_inicio, hora_fim, endereco, tipo_evento,
      subtotal, desconto_pix, desconto, taxa_entrega, regiao, total, sinal, sinal_pago, pago_total, forma_pagamento, status, origem, obs)
    values (p_loja, v_cli, v_nome, v_wa, v_data, v_ini, v_fim, v_end, v_tipo,
      v_sub, v_dpix, v_desc, v_taxa, v_regiao, v_total, v_sinal,
      case when v_link then false else coalesce((d ->> 'sinal_pago')::boolean, false) or coalesce((d ->> 'pago_total')::boolean, false) end,
      case when v_link then false else coalesce((d ->> 'pago_total')::boolean, false) end,
      v_forma, case when v_link then 'pre_reserva' else v_status end, p_origem, v_obs)
    returning id into v_id;
  else
    update public.reservas set
      cliente_id = v_cli, cliente_nome = v_nome, cliente_whatsapp = v_wa, data = v_data, hora_inicio = v_ini, hora_fim = v_fim,
      endereco = v_end, tipo_evento = v_tipo, subtotal = v_sub, desconto_pix = v_dpix, desconto = v_desc, taxa_entrega = v_taxa, regiao = v_regiao, total = v_total, sinal = v_sinal,
      sinal_pago = coalesce((d ->> 'sinal_pago')::boolean, false) or coalesce((d ->> 'pago_total')::boolean, false),
      pago_total = coalesce((d ->> 'pago_total')::boolean, false),
      forma_pagamento = v_forma, status = v_status, obs = v_obs
    where id = v_id and loja_id = p_loja;
    if not found then raise exception 'NAO_ENCONTRADO'; end if;
    delete from public.reserva_linhas where reserva_id = v_id;
    delete from public.reserva_ocupa where reserva_id = v_id;
  end if;

  insert into public.reserva_linhas (reserva_id, loja_id, tipo, brinquedo_id, combo_id, nome, qtd, preco_unit, subtotal)
  select v_id, p_loja, x ->> 'tipo', nullif(x ->> 'brinquedo_id', '')::uuid, nullif(x ->> 'combo_id', '')::uuid,
         x ->> 'nome', (x ->> 'qtd')::integer, (x ->> 'preco')::numeric, (x ->> 'preco')::numeric * (x ->> 'qtd')::integer
    from jsonb_array_elements(v_linhas) x;
  insert into public.reserva_ocupa (reserva_id, loja_id, brinquedo_id, qtd)
  select v_id, p_loja, key::uuid, value::integer from jsonb_each_text(v_ocupa);

  return v_id;
end $$;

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
      'pedido_whatsapp', not privado.aceita_reserva(l.id),
      'logo_path', l.logo_path, 'cor_principal', l.cor_principal, 'cor_botao', l.cor_botao,
      'botao_forma', l.botao_forma, 'texto_botao', l.texto_botao, 'instagram', l.instagram,
      'campos', l.campos, 'taxas_entrega', l.taxas_entrega, 'frete_gratis_acima', l.frete_gratis_acima),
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

-- ---------- Plano Essencial: reservas sem limite, até 12 brinquedos, sem equipe e sem gastos ----------
create or replace function privado.limite_essencial() returns integer language sql immutable set search_path = '' as $$ select 12 $$;
create or replace function privado.completo(p_plano text, p_ate timestamptz, p_nivel text)
returns boolean language sql stable set search_path = ''
as $$ select privado.sem_limite(p_plano, p_ate) and (p_plano <> 'mensal' or p_nivel = 'completo') $$;

create or replace function privado.tg_brinquedo_limite()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare l public.lojas; v_qtd integer;
begin
  -- Trava a linha da locadora: dois cliques ao mesmo tempo não furam o limite.
  select * into l from public.lojas where id = new.loja_id for update;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  if l.plano = 'bloqueado' then raise exception 'CONTA_BLOQUEADA' using errcode = 'P0001'; end if;
  if not privado.completo(l.plano, l.plano_ate, l.nivel) then
    select count(*) into v_qtd from public.brinquedos where loja_id = new.loja_id;
    if privado.sem_limite(l.plano, l.plano_ate) then
      if v_qtd >= privado.limite_essencial() then raise exception 'LIMITE_ESSENCIAL' using errcode = 'P0001'; end if;
    elsif v_qtd >= privado.limite_brinquedos() then raise exception 'LIMITE_BRINQUEDOS' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;

create or replace function privado.tg_equipe_plano()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare l public.lojas;
begin
  select * into l from public.lojas where id = new.loja_id;
  if not privado.completo(l.plano, l.plano_ate, l.nivel) then
    raise exception '%', case tg_table_name when 'gastos' then 'GASTOS_PLANO_COMPLETO' else 'EQUIPE_PLANO_PAGO' end using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace function public.meu_plano()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare l public.lojas; v_sem boolean; v_comp boolean;
begin
  select * into l from public.lojas where id = privado.minha_loja();
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  v_sem := privado.sem_limite(l.plano, l.plano_ate); v_comp := privado.completo(l.plano, l.plano_ate, l.nivel);
  return jsonb_build_object(
    'plano', l.plano, 'plano_ate', l.plano_ate, 'nivel', l.nivel,
    'sem_limite', v_sem, 'completo', v_comp,
    'assinatura', l.stripe_subscription_id is not null,
    'brinquedos', (select count(*) from public.brinquedos b where b.loja_id = l.id),
    'limite_brinquedos', case when v_sem then privado.limite_essencial() else privado.limite_brinquedos() end,
    'reservas_mes', privado.reservas_no_mes(l.id),
    'limite_reservas', privado.limite_reservas()
  );
end $$;

alter table privado.stripe_produtos add column if not exists nivel text not null default 'completo' check (nivel in ('essencial', 'completo'));
alter table privado.stripe_produtos add column if not exists price_id text;
insert into privado.stripe_produtos (payment_link, plano, valor_centavos, moeda, nivel, price_id) values
  ('plink_1Upz2rI8U0H9b25BgGmOL9Zb', 'mensal', 2990, 'brl', 'essencial', 'price_1Upz2jI8U0H9b25BAwEeNzz9')
on conflict (payment_link) do update set nivel = excluded.nivel, price_id = excluded.price_id, valor_centavos = excluded.valor_centavos;
update privado.stripe_produtos set price_id = 'price_1UpoRlI8U0H9b25BoMdb3yhv' where payment_link = 'plink_1UpoRpI8U0H9b25BPF8jW25e';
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
           and valor_centavos <= coalesce(nullif(p_obj->>'amount_total', '')::bigint, 0)
         order by valor_centavos desc limit 1;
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
               nivel = v_prod.nivel,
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

  elsif p_tipo = 'customer.subscription.updated' then
    -- Troca entre Essencial e Completo feita pelo cliente no portal da Stripe.
    select * into v_prod from privado.stripe_produtos where price_id = p_obj #>> '{items,data,0,price,id}' and plano = 'mensal' limit 1;
    if found and coalesce(p_obj->>'status', '') in ('active', 'trialing') then
      update public.lojas set nivel = v_prod.nivel
       where stripe_subscription_id = p_obj->>'id' and plano = 'mensal' and (not v_teste or privado.loja_admin(id));
      v_res := case when found then 'nivel_' || v_prod.nivel else 'sem_loja' end;
    end if;

  elsif p_tipo = 'customer.subscription.deleted' then
    update public.lojas
       set plano = 'gratis', nivel = 'completo', plano_ate = null, stripe_subscription_id = null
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

-- ---------- Gastos ----------
create table if not exists public.gastos (
  id         uuid primary key default gen_random_uuid(),
  loja_id    uuid not null references public.lojas(id) on delete cascade,
  data       date not null,
  descricao  text not null check (char_length(btrim(descricao)) between 1 and 80),
  categoria  text not null default 'outro' check (categoria in ('combustivel', 'equipe', 'manutencao', 'compra', 'divulgacao', 'outro')),
  valor      numeric(10,2) not null check (valor > 0 and valor <= 1000000),
  criado_em  timestamptz not null default now()
);
create index if not exists gastos_loja_data_idx on public.gastos (loja_id, data);
alter table public.gastos enable row level security;
revoke all on public.gastos from public, anon, authenticated;
grant select, insert, delete on public.gastos to authenticated;
drop policy if exists gastos_ver on public.gastos;
create policy gastos_ver on public.gastos for select to authenticated using (privado.e_membro(loja_id));
drop policy if exists gastos_criar on public.gastos;
create policy gastos_criar on public.gastos for insert to authenticated with check (privado.e_membro(loja_id));
drop policy if exists gastos_apagar on public.gastos;
create policy gastos_apagar on public.gastos for delete to authenticated using (privado.e_membro(loja_id));
drop trigger if exists gastos_plano on public.gastos;
create trigger gastos_plano before insert on public.gastos for each row execute function privado.tg_equipe_plano();

-- ---------- Contrato assinado ----------
-- Cada assinatura guarda o texto e os dados da festa daquele momento. Se a reserva mudar, a assinatura antiga fica
-- guardada e a página pede uma nova.
create table if not exists public.contratos (
  id           uuid primary key default gen_random_uuid(),
  reserva_id   uuid not null,
  loja_id      uuid not null,
  nome         text not null check (char_length(btrim(nome)) between 2 and 80),
  documento    text check (documento is null or char_length(documento) <= 20),
  assinatura   text not null check (char_length(assinatura) <= 200000 and assinatura ~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$'),
  texto        text not null,
  resumo       jsonb not null,
  assinado_em  timestamptz not null default now(),
  foreign key (reserva_id, loja_id) references public.reservas(id, loja_id) on delete cascade
);
create index if not exists contratos_reserva_idx on public.contratos (reserva_id, assinado_em desc);
create index if not exists contratos_loja_idx on public.contratos (loja_id);
alter table public.contratos enable row level security;
revoke all on public.contratos from public, anon, authenticated;
grant select on public.contratos to authenticated;
drop policy if exists contratos_ver on public.contratos;
create policy contratos_ver on public.contratos for select to authenticated using (privado.e_membro(loja_id));

create or replace function privado.resumo_reserva(r public.reservas)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('data', r.data, 'hora_inicio', to_char(r.hora_inicio, 'HH24:MI'), 'hora_fim', to_char(r.hora_fim, 'HH24:MI'),
    'endereco', r.endereco, 'total', r.total, 'sinal', r.sinal, 'taxa_entrega', r.taxa_entrega, 'regiao', r.regiao,
    'desconto', r.desconto, 'desconto_pix', r.desconto_pix,
    'itens', (select coalesce(jsonb_agg(jsonb_build_object('nome', x.nome, 'qtd', x.qtd, 'subtotal', x.subtotal) order by x.nome, x.qtd), '[]'::jsonb)
                from public.reserva_linhas x where x.reserva_id = r.id))
$$;

-- Página da reserva: abre só com o código secreto do link (uuid). Não lista nada e não mostra outras reservas.
create or replace function public.reserva_publica(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare r public.reservas; l public.lojas; v_res jsonb; k public.contratos;
begin
  select * into r from public.reservas where token = p_token;
  if not found then return null; end if;
  select * into l from public.lojas where id = r.loja_id;
  if l.plano = 'bloqueado' then return null; end if;
  v_res := privado.resumo_reserva(r);
  select * into k from public.contratos where reserva_id = r.id order by assinado_em desc limit 1;
  return jsonb_build_object(
    'loja', jsonb_build_object('nome', l.nome, 'slug', l.slug, 'whatsapp', l.whatsapp, 'cidade', l.cidade, 'logo_path', l.logo_path,
      'cor_principal', l.cor_principal, 'cor_botao', l.cor_botao, 'botao_forma', l.botao_forma, 'instagram', l.instagram,
      'pix_chave', case when r.status in ('pre_reserva', 'confirmada') then l.pix_chave end, 'pix_tipo', l.pix_tipo),
    'reserva', v_res || jsonb_build_object('codigo', upper(left(r.token::text, 6)), 'cliente_nome', r.cliente_nome, 'tipo_evento', r.tipo_evento, 'status', r.status,
      'subtotal', r.subtotal, 'forma_pagamento', r.forma_pagamento, 'sinal_pago', r.sinal_pago, 'pago_total', r.pago_total),
    'contrato', coalesce(l.contrato, ''),
    'assinado', case when k.id is not null and k.resumo = v_res then
      jsonb_build_object('nome', k.nome, 'documento', k.documento, 'em', k.assinado_em, 'assinatura', k.assinatura, 'texto', k.texto) end,
    'mudou', k.id is not null and k.resumo is distinct from v_res);
end $$;

create or replace function public.reserva_assinar(p_token uuid, p_nome text, p_documento text, p_assinatura text)
returns void language plpgsql volatile security definer set search_path = ''
as $$
declare r public.reservas; l public.lojas; v_res jsonb; v_nome text := btrim(coalesce(p_nome, ''));
begin
  select * into r from public.reservas where token = p_token for update;
  if not found then raise exception 'NAO_ENCONTRADO'; end if;
  select * into l from public.lojas where id = r.loja_id;
  if l.plano = 'bloqueado' then raise exception 'NAO_ENCONTRADO'; end if;
  if r.status not in ('pre_reserva', 'confirmada') then raise exception 'RESERVA_ENCERRADA'; end if;
  if char_length(v_nome) not between 2 and 80 then raise exception 'NOME_INVALIDO'; end if;
  if char_length(coalesce(p_assinatura, '')) not between 200 and 200000 or p_assinatura !~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$' then raise exception 'ASSINATURA_INVALIDA'; end if;
  v_res := privado.resumo_reserva(r);
  if exists (select 1 from public.contratos where reserva_id = r.id and resumo = v_res) then raise exception 'JA_ASSINADO'; end if;
  if (select count(*) from public.contratos where reserva_id = r.id) >= 10 then raise exception 'MUITOS_PEDIDOS'; end if;
  insert into public.contratos (reserva_id, loja_id, nome, documento, assinatura, texto, resumo)
  values (r.id, r.loja_id, v_nome, nullif(left(btrim(coalesce(p_documento, '')), 20), ''), p_assinatura, coalesce(l.contrato, ''), v_res);
end $$;

revoke all on function privado.limite_essencial(), privado.completo(text, timestamptz, text), privado.resumo_reserva(public.reservas) from public, anon, authenticated;
revoke all on function public.reserva_publica(uuid), public.reserva_assinar(uuid, text, text, text) from public;
grant execute on function public.reserva_publica(uuid), public.reserva_assinar(uuid, text, text, text) to anon, authenticated;
