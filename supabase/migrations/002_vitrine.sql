-- =====================================================================
-- BRINCAZ 002 — link público de reservas (/l/<link-da-locadora>)
--  * Visitante não lê nenhuma tabela: só estas 3 funções.
--  * Mostra só o necessário (sem chave Pix, contrato, clientes ou endereços).
--  * Preço e disponibilidade conferidos no servidor; o valor enviado pelo
--    navegador é ignorado.
--  * Anti-spam: campo isca para robôs e limite de pedidos por WhatsApp e por hora.
-- =====================================================================

create or replace function privado.hoje()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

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
      'faixas', l.faixas, 'boas_vindas', l.boas_vindas),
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

-- Horários ocupados no dia: só brinquedo, quantidade e horário (nada de cliente).
create or replace function public.vitrine_ocupacao(p_slug text, p_data date)
returns table (brinquedo_id uuid, qtd integer, hora_inicio time, hora_fim time)
language sql stable security definer set search_path = ''
as $$
  select o.brinquedo_id, o.qtd, r.hora_inicio, r.hora_fim
    from public.lojas l
    join public.reservas r on r.loja_id = l.id
    join public.reserva_ocupa o on o.reserva_id = r.id
   where l.slug = p_slug and l.plano <> 'bloqueado'
     and p_data between privado.hoje() - 1 and privado.hoje() + 400
     and r.data = p_data and r.status in ('pre_reserva', 'confirmada');
$$;

-- Pedido de reserva feito pelo cliente da locadora.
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

  -- Limites contra spam
  if (select count(*) from public.reservas where loja_id = l.id and origem = 'link' and criado_em > now() - interval '1 hour') >= 20 then
    raise exception 'MUITOS_PEDIDOS';
  end if;
  if (select count(*) from public.reservas where loja_id = l.id and origem = 'link' and cliente_whatsapp = v_wa and criado_em > now() - interval '1 day') >= 3 then
    raise exception 'MUITOS_PEDIDOS';
  end if;

  v_id := privado.gravar_reserva(l.id, null, dados - 'desconto' - 'sinal' - 'sinal_pago' - 'pago_total' - 'status', 'link');
  select total into v_total from public.reservas where id = v_id;
  return jsonb_build_object('ok', true, 'total', v_total);
end $$;

revoke execute on function public.vitrine_loja(text), public.vitrine_ocupacao(text, date), public.vitrine_reservar(text, jsonb) from public;
grant execute on function public.vitrine_loja(text), public.vitrine_ocupacao(text, date), public.vitrine_reservar(text, jsonb) to anon, authenticated;
revoke execute on function privado.hoje() from public, anon, authenticated;
