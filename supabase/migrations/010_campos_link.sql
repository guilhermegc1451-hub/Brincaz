-- =====================================================================
-- BRINCAZ · 010 · Campos que o cliente preenche no link de reservas
-- Cada campo: 'nao' (não pede), 'opcional' ou 'obrigatorio'.
-- "extra" é uma pergunta escrita pela locadora (extra_titulo).
-- =====================================================================

alter table public.lojas
  add column if not exists campos jsonb not null default
    '{"cep":"opcional","complemento":"opcional","referencia":"opcional","tipo_evento":"opcional","pagamento":"opcional","obs":"opcional","extra":"nao","extra_titulo":null}'::jsonb;

create or replace function public.campos_validos(c jsonb)
returns boolean language sql immutable set search_path = ''
as $$
  select jsonb_typeof(c) = 'object'
    and (select bool_and(k in ('cep', 'complemento', 'referencia', 'tipo_evento', 'pagamento', 'obs', 'extra', 'extra_titulo'))
           from jsonb_object_keys(c) k)
    and (select bool_and(c ->> k in ('nao', 'opcional', 'obrigatorio'))
           from unnest(array['cep', 'complemento', 'referencia', 'tipo_evento', 'obs', 'extra']) k where c ? k)
    and coalesce(c ->> 'pagamento', 'opcional') in ('nao', 'opcional')
    and (c -> 'extra_titulo' is null or jsonb_typeof(c -> 'extra_titulo') = 'null'
         or (jsonb_typeof(c -> 'extra_titulo') = 'string' and char_length(btrim(c ->> 'extra_titulo')) between 2 and 60))
    and (coalesce(c ->> 'extra', 'nao') = 'nao' or char_length(btrim(coalesce(c ->> 'extra_titulo', ''))) >= 2)
$$;

revoke all on function public.campos_validos(jsonb) from public, anon;
grant execute on function public.campos_validos(jsonb) to authenticated;

alter table public.lojas drop constraint if exists lojas_campos_check;
alter table public.lojas add constraint lojas_campos_check check (public.campos_validos(campos));

grant update (campos) on public.lojas to authenticated;

-- Link de reservas: devolve também os campos escolhidos pela locadora.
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
      'campos', l.campos),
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
