-- =====================================================================
-- BRINCAZ — banco com segurança por locadora
-- Regras:
--  * Cada locadora só enxerga os próprios dados (RLS).
--  * Visitante sem login (anon) não acessa nenhuma tabela.
--  * Preço, desconto, total e disponibilidade são calculados NO SERVIDOR.
--    O navegador não consegue mandar preço falso nem furar a agenda.
--  * Referências entre tabelas sempre conferem a mesma locadora
--    (chaves compostas): ninguém usa brinquedo de outra locadora.
--  * Funções internas ficam no schema "privado", fora da API pública.
-- =====================================================================

create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

-- ---------------------------------------------------------------------
-- Validação das faixas de horário (lista de {nome, inicio, fim})
-- ---------------------------------------------------------------------
create or replace function privado.faixas_validas(f jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare x jsonb;
begin
  if f is null or jsonb_typeof(f) <> 'array' or jsonb_array_length(f) > 8 then return false; end if;
  for x in select * from jsonb_array_elements(f) loop
    if jsonb_typeof(x) <> 'object'
       or char_length(btrim(coalesce(x ->> 'nome', ''))) not between 1 and 30
       or coalesce(x ->> 'inicio', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(x ->> 'fim', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or (x ->> 'fim') <= (x ->> 'inicio') then
      return false;
    end if;
  end loop;
  return true;
end $$;

-- ---------------------------------------------------------------------
-- Locadoras e membros
-- ---------------------------------------------------------------------
create table if not exists public.lojas (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (char_length(btrim(nome)) between 2 and 80),
  slug           text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  whatsapp       text check (whatsapp is null or whatsapp ~ '^[0-9]{10,13}$'),
  cidade         text check (cidade is null or char_length(cidade) <= 80),
  pix_chave      text check (pix_chave is null or char_length(pix_chave) <= 120),
  pix_desconto   numeric(5,2) not null default 0 check (pix_desconto between 0 and 50),
  sinal_pct      numeric(5,2) not null default 0 check (sinal_pct between 0 and 100),
  intervalo_min  integer not null default 0 check (intervalo_min between 0 and 600),
  faixas         jsonb not null default '[{"nome":"Manhã","inicio":"08:00","fim":"12:00"},{"nome":"Tarde","inicio":"13:00","fim":"18:00"},{"nome":"Noite","inicio":"18:00","fim":"23:00"},{"nome":"Dia inteiro","inicio":"08:00","fim":"22:00"}]'::jsonb
                 check (privado.faixas_validas(faixas)),
  contrato       text check (contrato is null or char_length(contrato) <= 5000),
  boas_vindas    text check (boas_vindas is null or char_length(boas_vindas) <= 240),
  plano          text not null default 'gratis' check (plano in ('gratis', 'ativo', 'bloqueado')),
  criado_em      timestamptz not null default now()
);

create table if not exists public.membros (
  loja_id    uuid not null references public.lojas(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  papel      text not null default 'membro' check (papel in ('dono', 'membro')),
  criado_em  timestamptz not null default now(),
  primary key (loja_id, user_id)
);
create index if not exists membros_user_idx on public.membros(user_id);

-- Funções de permissão: security definer evita recursão de RLS; search_path vazio contra sequestro.
create or replace function privado.e_membro(p_loja uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.membros m where m.loja_id = p_loja and m.user_id = (select auth.uid()));
$$;

create or replace function privado.e_dono(p_loja uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.membros m where m.loja_id = p_loja and m.user_id = (select auth.uid()) and m.papel = 'dono');
$$;

create or replace function privado.minha_loja()
returns uuid language sql stable security definer set search_path = ''
as $$
  select m.loja_id from public.membros m where m.user_id = (select auth.uid()) order by m.criado_em limit 1;
$$;

-- ---------------------------------------------------------------------
-- Cadastros
-- ---------------------------------------------------------------------
create table if not exists public.brinquedos (
  id          uuid primary key default gen_random_uuid(),
  loja_id     uuid not null references public.lojas(id) on delete cascade,
  nome        text not null check (char_length(btrim(nome)) between 1 and 80),
  categoria   text not null default 'outro' check (categoria in ('inflavel', 'cama', 'toboga', 'piscina', 'gangorra', 'mesa', 'outro')),
  descricao   text check (descricao is null or char_length(descricao) <= 400),
  preco       numeric(10,2) not null check (preco >= 0 and preco <= 100000),
  quantidade  integer not null default 1 check (quantidade between 1 and 999),
  foto_path   text check (foto_path is null or (foto_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$' and split_part(foto_path, '/', 1) = loja_id::text)),
  ativo       boolean not null default true,      -- aparece no link de reservas
  manutencao  boolean not null default false,     -- bloqueia novas reservas
  criado_em   timestamptz not null default now(),
  unique (id, loja_id)
);
create index if not exists brinquedos_loja_idx on public.brinquedos(loja_id);

create table if not exists public.combos (
  id         uuid primary key default gen_random_uuid(),
  loja_id    uuid not null references public.lojas(id) on delete cascade,
  nome       text not null check (char_length(btrim(nome)) between 1 and 80),
  descricao  text check (descricao is null or char_length(descricao) <= 200),
  preco      numeric(10,2) not null check (preco >= 0 and preco <= 100000),
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now(),
  unique (id, loja_id)
);
create index if not exists combos_loja_idx on public.combos(loja_id);

create table if not exists public.combo_itens (
  combo_id      uuid not null,
  loja_id       uuid not null,
  brinquedo_id  uuid not null,
  qtd           integer not null default 1 check (qtd between 1 and 50),
  primary key (combo_id, brinquedo_id),
  foreign key (combo_id, loja_id) references public.combos(id, loja_id) on delete cascade,
  foreign key (brinquedo_id, loja_id) references public.brinquedos(id, loja_id) on delete cascade
);

create table if not exists public.regras_preco (
  id           uuid primary key default gen_random_uuid(),
  loja_id      uuid not null references public.lojas(id) on delete cascade,
  nome         text not null check (char_length(btrim(nome)) between 1 and 50),
  dias_semana  smallint[] not null default '{}' check (dias_semana <@ array[0,1,2,3,4,5,6]::smallint[]),
  inicio       date,
  fim          date,
  ajuste_pct   numeric(6,2) not null check (ajuste_pct between -90 and 300),
  ativo        boolean not null default true,
  criado_em    timestamptz not null default now(),
  check (inicio is null or fim is null or fim >= inicio),
  check (cardinality(dias_semana) > 0 or inicio is not null or fim is not null)
);
create index if not exists regras_loja_idx on public.regras_preco(loja_id);

create table if not exists public.clientes (
  id         uuid primary key default gen_random_uuid(),
  loja_id    uuid not null references public.lojas(id) on delete cascade,
  nome       text not null check (char_length(btrim(nome)) between 1 and 80),
  whatsapp   text check (whatsapp is null or whatsapp ~ '^[0-9]{10,13}$'),
  endereco   text check (endereco is null or char_length(endereco) <= 200),
  obs        text check (obs is null or char_length(obs) <= 500),
  criado_em  timestamptz not null default now(),
  unique (id, loja_id)
);
create index if not exists clientes_loja_idx on public.clientes(loja_id);
create unique index if not exists clientes_loja_whatsapp_uk on public.clientes(loja_id, whatsapp) where whatsapp is not null;

create table if not exists public.mensagens (
  id         uuid primary key default gen_random_uuid(),
  loja_id    uuid not null references public.lojas(id) on delete cascade,
  titulo     text not null check (char_length(btrim(titulo)) between 1 and 60),
  texto      text not null check (char_length(btrim(texto)) between 1 and 2000),
  ordem      integer not null default 50 check (ordem between 0 and 999),
  criado_em  timestamptz not null default now()
);
create index if not exists mensagens_loja_idx on public.mensagens(loja_id);

-- ---------------------------------------------------------------------
-- Reservas
-- ---------------------------------------------------------------------
create table if not exists public.reservas (
  id                uuid primary key default gen_random_uuid(),
  loja_id           uuid not null references public.lojas(id) on delete cascade,
  cliente_id        uuid,
  cliente_nome      text not null check (char_length(btrim(cliente_nome)) between 2 and 80),
  cliente_whatsapp  text check (cliente_whatsapp is null or cliente_whatsapp ~ '^[0-9]{10,13}$'),
  data              date not null,
  hora_inicio       time not null,
  hora_fim          time not null,
  endereco          text check (endereco is null or char_length(endereco) <= 200),
  tipo_evento       text check (tipo_evento is null or char_length(tipo_evento) <= 40),
  subtotal          numeric(12,2) not null default 0,
  desconto_pix      numeric(12,2) not null default 0,
  desconto          numeric(12,2) not null default 0,
  total             numeric(12,2) not null default 0,
  sinal             numeric(12,2) not null default 0,
  sinal_pago        boolean not null default false,
  pago_total        boolean not null default false,
  forma_pagamento   text not null default 'combinar' check (forma_pagamento in ('pix', 'dinheiro', 'cartao', 'combinar')),
  status            text not null default 'pre_reserva' check (status in ('pre_reserva', 'confirmada', 'concluida', 'cancelada')),
  entregue          boolean not null default false,
  retirado          boolean not null default false,
  origem            text not null default 'painel' check (origem in ('painel', 'link')),
  obs               text check (obs is null or char_length(obs) <= 500),
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  check (hora_fim > hora_inicio),
  check (sinal >= 0 and sinal <= total),
  unique (id, loja_id),
  foreign key (cliente_id, loja_id) references public.clientes(id, loja_id) on delete set null (cliente_id)
);
create index if not exists reservas_loja_data_idx on public.reservas(loja_id, data);

-- O que foi vendido (brinquedos e combos), com o preço que o servidor calculou
create table if not exists public.reserva_linhas (
  id            uuid primary key default gen_random_uuid(),
  reserva_id    uuid not null,
  loja_id       uuid not null,
  tipo          text not null check (tipo in ('brinquedo', 'combo')),
  brinquedo_id  uuid,
  combo_id      uuid,
  nome          text not null,
  qtd           integer not null check (qtd between 1 and 50),
  preco_unit    numeric(10,2) not null,
  subtotal      numeric(12,2) not null,
  foreign key (reserva_id, loja_id) references public.reservas(id, loja_id) on delete cascade,
  foreign key (brinquedo_id, loja_id) references public.brinquedos(id, loja_id) on delete set null (brinquedo_id),
  foreign key (combo_id, loja_id) references public.combos(id, loja_id) on delete set null (combo_id)
);
create index if not exists linhas_reserva_idx on public.reserva_linhas(reserva_id);

-- Quais brinquedos a reserva ocupa na agenda (combos já abertos em brinquedos)
create table if not exists public.reserva_ocupa (
  reserva_id    uuid not null,
  loja_id       uuid not null,
  brinquedo_id  uuid not null,
  qtd           integer not null check (qtd between 1 and 999),
  primary key (reserva_id, brinquedo_id),
  foreign key (reserva_id, loja_id) references public.reservas(id, loja_id) on delete cascade,
  foreign key (brinquedo_id, loja_id) references public.brinquedos(id, loja_id) on delete cascade
);
create index if not exists ocupa_brinquedo_idx on public.reserva_ocupa(brinquedo_id);

-- Atualização direta (só colunas liberadas): tudo pago implica sinal pago.
create or replace function privado.tg_reserva_atualizar()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.pago_total then new.sinal_pago := true; end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists reserva_atualizar on public.reservas;
create trigger reserva_atualizar before update on public.reservas
for each row execute function privado.tg_reserva_atualizar();

-- ---------------------------------------------------------------------
-- Regras de negócio calculadas no servidor
-- ---------------------------------------------------------------------
create or replace function privado.minutos(t time)
returns integer language sql immutable set search_path = ''
as $$ select (extract(hour from t) * 60 + extract(minute from t))::integer $$;

-- Preço com os ajustes da data (fim de semana, datas especiais...)
create or replace function privado.preco_na_data(p_loja uuid, p_preco numeric, p_data date)
returns numeric language plpgsql stable set search_path = ''
as $$
declare v numeric := p_preco; r record;
begin
  for r in
    select ajuste_pct from public.regras_preco
     where loja_id = p_loja and ativo
       and (cardinality(dias_semana) = 0 or extract(dow from p_data)::smallint = any (dias_semana))
       and (inicio is null or p_data >= inicio)
       and (fim is null or p_data <= fim)
  loop
    v := v * (1 + r.ajuste_pct / 100.0);
  end loop;
  return round(greatest(v, 0), 2);
end $$;

-- Confere se os brinquedos (mapa brinquedo_id -> qtd) estão livres no horário
create or replace function privado.conferir_agenda(p_loja uuid, p_data date, p_ini time, p_fim time, p_ocupa jsonb, p_ignorar uuid, p_link boolean)
returns void language plpgsql stable set search_path = ''
as $$
declare k text; q integer; b public.brinquedos; v_usado integer; v_buf integer; a integer; z integer;
begin
  select intervalo_min into v_buf from public.lojas where id = p_loja;
  a := privado.minutos(p_ini); z := privado.minutos(p_fim);
  for k, q in select key, value::integer from jsonb_each_text(p_ocupa) loop
    select * into b from public.brinquedos where id = k::uuid and loja_id = p_loja;
    if not found then raise exception 'ITENS_INVALIDOS'; end if;
    if b.manutencao or (p_link and not b.ativo) then raise exception 'INDISPONIVEL: %', b.nome; end if;
    select coalesce(sum(o.qtd), 0) into v_usado
      from public.reserva_ocupa o join public.reservas r on r.id = o.reserva_id
     where r.loja_id = p_loja and r.data = p_data and r.status in ('pre_reserva', 'confirmada')
       and o.brinquedo_id = b.id and (p_ignorar is null or r.id <> p_ignorar)
       and a < privado.minutos(r.hora_fim) + v_buf
       and privado.minutos(r.hora_inicio) < z + v_buf;
    if v_usado + q > b.quantidade then raise exception 'INDISPONIVEL: %', b.nome; end if;
  end loop;
end $$;

-- Grava (cria ou edita) uma reserva calculando tudo no servidor.
-- Chamada só pelas funções públicas abaixo, que conferem quem pode.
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
  v_cli uuid; v_id uuid := p_id; v_link boolean := (p_origem = 'link');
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
  v_total := greatest(v_sub - v_dpix - v_desc, 0);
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
      subtotal, desconto_pix, desconto, total, sinal, sinal_pago, pago_total, forma_pagamento, status, origem, obs)
    values (p_loja, v_cli, v_nome, v_wa, v_data, v_ini, v_fim, v_end, v_tipo,
      v_sub, v_dpix, v_desc, v_total, v_sinal,
      case when v_link then false else coalesce((d ->> 'sinal_pago')::boolean, false) or coalesce((d ->> 'pago_total')::boolean, false) end,
      case when v_link then false else coalesce((d ->> 'pago_total')::boolean, false) end,
      v_forma, case when v_link then 'pre_reserva' else v_status end, p_origem, v_obs)
    returning id into v_id;
  else
    update public.reservas set
      cliente_id = v_cli, cliente_nome = v_nome, cliente_whatsapp = v_wa, data = v_data, hora_inicio = v_ini, hora_fim = v_fim,
      endereco = v_end, tipo_evento = v_tipo, subtotal = v_sub, desconto_pix = v_dpix, desconto = v_desc, total = v_total, sinal = v_sinal,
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

-- ---------------------------------------------------------------------
-- Funções públicas do painel (só usuário logado e da própria locadora)
-- ---------------------------------------------------------------------
create or replace function public.salvar_reserva(dados jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_loja uuid; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Não autenticado' using errcode = '42501'; end if;
  v_loja := privado.minha_loja();
  if v_loja is null then raise exception 'Sem locadora' using errcode = '42501'; end if;
  begin v_id := nullif(dados ->> 'id', '')::uuid; exception when others then raise exception 'NAO_ENCONTRADO'; end;
  if v_id is not null and not exists (select 1 from public.reservas where id = v_id and loja_id = v_loja) then
    raise exception 'NAO_ENCONTRADO';
  end if;
  return privado.gravar_reserva(v_loja, v_id, dados, 'painel');
end $$;

create or replace function public.mudar_status_reserva(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = ''
as $$
declare r public.reservas; v_ocupa jsonb;
begin
  if auth.uid() is null then raise exception 'Não autenticado' using errcode = '42501'; end if;
  select * into r from public.reservas where id = p_id;
  if not found or not privado.e_membro(r.loja_id) then raise exception 'NAO_ENCONTRADO'; end if;
  if p_status not in ('pre_reserva', 'confirmada', 'concluida', 'cancelada') then raise exception 'STATUS_INVALIDO'; end if;
  if p_status in ('pre_reserva', 'confirmada') and r.status not in ('pre_reserva', 'confirmada') then
    perform pg_advisory_xact_lock(hashtext(r.loja_id::text || r.data::text));
    select coalesce(jsonb_object_agg(brinquedo_id::text, qtd), '{}'::jsonb) into v_ocupa from public.reserva_ocupa where reserva_id = p_id;
    perform privado.conferir_agenda(r.loja_id, r.data, r.hora_inicio, r.hora_fim, v_ocupa, p_id, false);
  end if;
  update public.reservas set status = p_status where id = p_id;
end $$;

-- ---------------------------------------------------------------------
-- Cadastro: cria a locadora, o dono e as mensagens prontas quando a conta nasce
-- ---------------------------------------------------------------------
create or replace function privado.gerar_slug(p_nome text)
returns text language plpgsql volatile set search_path = ''
as $$
declare base text; s text; i integer := 0;
begin
  base := lower(translate(coalesce(p_nome, ''), 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn'));
  base := regexp_replace(regexp_replace(base, '[^a-z0-9]+', '-', 'g'), '(^-+|-+$)', '', 'g');
  base := left(base, 30);
  if char_length(base) < 2 then base := 'locadora'; end if;
  loop
    s := regexp_replace(base, '-+$', '') || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
    exit when not exists (select 1 from public.lojas where slug = s);
    i := i + 1; if i > 20 then raise exception 'Não foi possível gerar o link'; end if;
  end loop;
  return s;
end $$;

create or replace function privado.tg_novo_usuario()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_loja uuid; v_nome text; v_wa text;
begin
  v_nome := left(btrim(coalesce(new.raw_user_meta_data ->> 'loja', '')), 80);
  if char_length(v_nome) < 2 then v_nome := 'Minha locadora'; end if;
  v_wa := regexp_replace(coalesce(new.raw_user_meta_data ->> 'whatsapp', ''), '\D', '', 'g');
  if v_wa !~ '^[0-9]{10,13}$' then v_wa := null; end if;
  insert into public.lojas (nome, slug, whatsapp, boas_vindas, contrato)
  values (v_nome, privado.gerar_slug(v_nome), v_wa, 'Escolha a data da sua festa e veja na hora os brinquedos livres.',
$c$1. O locatário se responsabiliza pela guarda e conservação dos brinquedos durante todo o período da locação.
2. As crianças devem brincar sempre com a supervisão de um adulto responsável.
3. Respeitar o limite de crianças, a faixa de idade e as orientações de uso passadas pela equipe na montagem.
4. Danos causados por mau uso, objetos cortantes, calçados ou alimentos dentro dos brinquedos serão cobrados do locatário.
5. O local de montagem deve estar limpo, livre e com ponto de energia quando o brinquedo precisar.
6. Em caso de chuva forte ou ventania, os brinquedos infláveis devem ser desligados por segurança.
7. Cancelamentos e devolução do sinal seguem o que foi combinado entre as partes.$c$)
  returning id into v_loja;
  insert into public.membros (loja_id, user_id, papel) values (v_loja, new.id, 'dono');
  insert into public.mensagens (loja_id, titulo, ordem, texto) values
    (v_loja, 'Confirmação da reserva', 1, E'Oi, {cliente}! Sua reserva na {locadora} está confirmada 🎉\n\n📅 {data}\n⏰ {horario}\n🎈 {itens}\n📍 {endereco}\n\nTotal: {total}\nSinal: {sinal}\nRestante: {restante}\n\nQualquer dúvida é só chamar!'),
    (v_loja, 'Pedir o sinal', 2, E'Oi, {cliente}! Para garantir a data {data}, falta só o sinal de {sinal}.\n\nChave Pix: {pix}\n\nAssim que cair, eu confirmo sua reserva ✅'),
    (v_loja, 'Lembrete da véspera', 3, E'Oi, {cliente}! Passando para lembrar: amanhã ({data}) a gente leva {itens}.\n\n⏰ {horario}\n📍 {endereco}\n\nVai ter alguém no local para receber a equipe? 😊'),
    (v_loja, 'Equipe a caminho', 4, E'Oi, {cliente}! A equipe da {locadora} já está a caminho com os brinquedos 🚚🎈'),
    (v_loja, 'Cobrar o restante', 5, E'Oi, {cliente}! O restante da locação é {restante}.\n\nPode ser no Pix: {pix}\n\nObrigado! 💛'),
    (v_loja, 'Agradecimento pós-festa', 6, E'Oi, {cliente}! Obrigado por escolher a {locadora} 💛\n\nEsperamos que a festa tenha sido incrível! Se puder, deixe uma avaliação para a gente, ajuda muito.\n\nNa próxima festa é só chamar 🎈'),
    (v_loja, 'Ver brinquedos livres (link)', 7, E'Oi! Aqui você vê os brinquedos livres para a data da sua festa e já faz o pedido de reserva:\n\n{link}');
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users
for each row execute function privado.tg_novo_usuario();

-- ---------------------------------------------------------------------
-- Excluir a própria conta (LGPD): apaga a locadora e o login
-- ---------------------------------------------------------------------
create or replace function public.excluir_conta(confirmacao text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Não autenticado' using errcode = '42501'; end if;
  if confirmacao is distinct from 'EXCLUIR' then raise exception 'CONFIRMACAO_INVALIDA'; end if;
  delete from public.lojas l
   where exists (select 1 from public.membros m where m.loja_id = l.id and m.user_id = v_user and m.papel = 'dono')
     and not exists (select 1 from public.membros m where m.loja_id = l.id and m.user_id <> v_user);
  delete from auth.users where id = v_user;
end $$;

-- ---------------------------------------------------------------------
-- Permissões e RLS
-- ---------------------------------------------------------------------
alter table public.lojas          enable row level security;
alter table public.membros        enable row level security;
alter table public.brinquedos     enable row level security;
alter table public.combos         enable row level security;
alter table public.combo_itens    enable row level security;
alter table public.regras_preco   enable row level security;
alter table public.clientes       enable row level security;
alter table public.mensagens      enable row level security;
alter table public.reservas       enable row level security;
alter table public.reserva_linhas enable row level security;
alter table public.reserva_ocupa  enable row level security;

-- Visitante sem login: nada.
revoke all on public.lojas, public.membros, public.brinquedos, public.combos, public.combo_itens, public.regras_preco,
              public.clientes, public.mensagens, public.reservas, public.reserva_linhas, public.reserva_ocupa from anon;
revoke all on public.lojas, public.membros, public.reservas, public.reserva_linhas, public.reserva_ocupa from authenticated;

-- Logado: só o necessário.
grant select on public.lojas to authenticated;
grant update (nome, slug, whatsapp, cidade, pix_chave, pix_desconto, sinal_pct, intervalo_min, faixas, contrato, boas_vindas) on public.lojas to authenticated;
grant select on public.membros to authenticated;
grant select, insert, update, delete on public.brinquedos, public.combos, public.regras_preco, public.clientes, public.mensagens to authenticated;
grant select, insert, delete on public.combo_itens to authenticated;
grant select, delete on public.reservas to authenticated;
grant update (sinal_pago, pago_total, entregue, retirado) on public.reservas to authenticated;
grant select on public.reserva_linhas, public.reserva_ocupa to authenticated;

revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.e_membro(uuid), privado.e_dono(uuid), privado.faixas_validas(jsonb) to authenticated;
revoke execute on function public.salvar_reserva(jsonb), public.mudar_status_reserva(uuid, text), public.excluir_conta(text) from public, anon;
grant execute on function public.salvar_reserva(jsonb), public.mudar_status_reserva(uuid, text), public.excluir_conta(text) to authenticated;

drop policy if exists lojas_ver on public.lojas;
create policy lojas_ver on public.lojas for select to authenticated using (privado.e_membro(id));
drop policy if exists lojas_editar on public.lojas;
create policy lojas_editar on public.lojas for update to authenticated using (privado.e_dono(id)) with check (privado.e_dono(id));
drop policy if exists membros_ver on public.membros;
create policy membros_ver on public.membros for select to authenticated using (privado.e_membro(loja_id));

do $$
declare t text;
begin
  foreach t in array array['brinquedos','combos','combo_itens','regras_preco','clientes','mensagens','reservas','reserva_linhas','reserva_ocupa'] loop
    execute format('drop policy if exists %I on public.%I', t || '_ver', t);
    execute format('create policy %I on public.%I for select to authenticated using (privado.e_membro(loja_id))', t || '_ver', t);
    execute format('drop policy if exists %I on public.%I', t || '_criar', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (privado.e_membro(loja_id))', t || '_criar', t);
    execute format('drop policy if exists %I on public.%I', t || '_editar', t);
    execute format('create policy %I on public.%I for update to authenticated using (privado.e_membro(loja_id)) with check (privado.e_membro(loja_id))', t || '_editar', t);
    execute format('drop policy if exists %I on public.%I', t || '_apagar', t);
    execute format('create policy %I on public.%I for delete to authenticated using (privado.e_membro(loja_id))', t || '_apagar', t);
  end loop;
end $$;
