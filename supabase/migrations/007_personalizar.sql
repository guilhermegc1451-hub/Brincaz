-- BRINCAZ · 007 · Logo e aparência do link de reservas de cada locadora.

alter table public.lojas
  add column if not exists logo_path     text,
  add column if not exists cor_principal text not null default '#16224A',
  add column if not exists cor_botao     text not null default '#FF6A2B',
  add column if not exists botao_forma   text not null default 'arredondado',
  add column if not exists texto_botao   text,
  add column if not exists instagram     text;

alter table public.lojas drop constraint if exists lojas_logo_check;
alter table public.lojas add constraint lojas_logo_check
  check (logo_path is null or (logo_path like id::text || '/%' and logo_path !~ '\.\.' and char_length(logo_path) <= 200));
alter table public.lojas drop constraint if exists lojas_cores_check;
alter table public.lojas add constraint lojas_cores_check
  check (cor_principal ~ '^#[0-9A-Fa-f]{6}$' and cor_botao ~ '^#[0-9A-Fa-f]{6}$');
alter table public.lojas drop constraint if exists lojas_botao_check;
alter table public.lojas add constraint lojas_botao_check
  check (botao_forma in ('pilula', 'arredondado', 'reto')
         and (texto_botao is null or char_length(btrim(texto_botao)) between 2 and 30));
alter table public.lojas drop constraint if exists lojas_instagram_check;
alter table public.lojas add constraint lojas_instagram_check
  check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$');

grant update (logo_path, cor_principal, cor_botao, botao_forma, texto_botao, instagram) on public.lojas to authenticated;

-- Link de reservas: devolve também a aparência escolhida pela locadora.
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
      'botao_forma', l.botao_forma, 'texto_botao', l.texto_botao, 'instagram', l.instagram),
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
