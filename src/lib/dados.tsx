import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase, type Brinquedo, type Cliente, type Combo, type Loja, type Escala, type Folga, type Mensagem, type Pessoa, type Regra, type Reserva } from './supabase';
import { addDias, hojeISO } from './formato';

interface Dados {
  loja: Loja | null;
  brinquedos: Brinquedo[];
  combos: Combo[];
  regras: Regra[];
  clientes: Cliente[];
  reservas: Reserva[];
  mensagens: Mensagem[];
  equipe: Pessoa[];
  folgas: Folga[];
  escala: Escala[];
  email: string;
  carregando: boolean;
  erro: boolean;
  recarregar: () => Promise<void>;
}
export const Ctx = createContext<Dados>(null as unknown as Dados);
export const useDados = () => useContext(Ctx);

const n = (v: unknown) => Number(v ?? 0);

export function DadosProvider({ email, children }: { email: string; children: ReactNode }) {
  const [estado, setEstado] = useState<Omit<Dados, 'recarregar' | 'email'>>({
    loja: null, brinquedos: [], combos: [], regras: [], clientes: [], reservas: [], mensagens: [], equipe: [], folgas: [], escala: [], carregando: true, erro: false,
  });

  const recarregar = useCallback(async () => {
    const desde = addDias(hojeISO(), -400);
    const [l, b, c, rg, cl, rs, m, eq, fg, es] = await Promise.all([
      supabase.from('lojas').select('id, nome, slug, whatsapp, cidade, pix_chave, pix_desconto, sinal_pct, intervalo_min, faixas, contrato, boas_vindas, plano, plano_ate, nivel, taxas_entrega, frete_gratis_acima, pix_tipo, logo_path, cor_principal, cor_botao, botao_forma, texto_botao, instagram, campos').limit(1).maybeSingle(),
      supabase.from('brinquedos').select('id, nome, categoria, descricao, preco, quantidade, foto_path, ativo, manutencao').order('nome'),
      supabase.from('combos').select('id, nome, descricao, preco, ativo, combo_itens(brinquedo_id, qtd)').order('nome'),
      supabase.from('regras_preco').select('id, nome, dias_semana, inicio, fim, ajuste_pct, ativo').order('criado_em'),
      supabase.from('clientes').select('id, nome, whatsapp, endereco, obs, criado_em').order('nome').limit(5000),
      supabase.from('reservas').select('*, reserva_linhas(tipo, brinquedo_id, combo_id, nome, qtd, preco_unit, subtotal), reserva_ocupa(brinquedo_id, qtd)')
        .gte('data', desde).order('data', { ascending: true }).order('hora_inicio', { ascending: true }).limit(5000),
      supabase.from('mensagens').select('id, titulo, texto, ordem').order('ordem'),
      supabase.from('equipe').select('id, nome, whatsapp, funcao, ativo').order('nome'),
      supabase.from('equipe_folgas').select('equipe_id, data').gte('data', addDias(hojeISO(), -1)).limit(5000),
      supabase.from('reserva_equipe').select('reserva_id, equipe_id').limit(10000),
    ]);
    const erro = [l, b, c, rg, cl, rs, m].some((x) => x.error) || !l.data;
    setEstado({
      loja: l.data ? { ...(l.data as Loja), pix_desconto: n(l.data.pix_desconto), sinal_pct: n(l.data.sinal_pct), intervalo_min: n(l.data.intervalo_min), taxas_entrega: ((l.data.taxas_entrega ?? []) as { nome: string; valor: number }[]).map((t) => ({ nome: t.nome, valor: n(t.valor) })), frete_gratis_acima: l.data.frete_gratis_acima == null ? null : n(l.data.frete_gratis_acima) } : null,
      brinquedos: ((b.data ?? []) as Brinquedo[]).map((x) => ({ ...x, preco: n(x.preco), quantidade: n(x.quantidade) })),
      combos: ((c.data ?? []) as Combo[]).map((x) => ({ ...x, preco: n(x.preco), combo_itens: (x.combo_itens ?? []).map((i) => ({ ...i, qtd: n(i.qtd) })) })),
      regras: ((rg.data ?? []) as Regra[]).map((x) => ({ ...x, ajuste_pct: n(x.ajuste_pct), dias_semana: (x.dias_semana ?? []).map(Number) })),
      clientes: (cl.data ?? []) as Cliente[],
      reservas: ((rs.data ?? []) as Reserva[]).map((r) => ({
        ...r, subtotal: n(r.subtotal), desconto_pix: n(r.desconto_pix), desconto: n(r.desconto), taxa_entrega: n(r.taxa_entrega), total: n(r.total), sinal: n(r.sinal),
        reserva_linhas: (r.reserva_linhas ?? []).map((x) => ({ ...x, qtd: n(x.qtd), preco_unit: n(x.preco_unit), subtotal: n(x.subtotal) })),
        reserva_ocupa: (r.reserva_ocupa ?? []).map((x) => ({ ...x, qtd: n(x.qtd) })),
      })),
      mensagens: (m.data ?? []) as Mensagem[],
      equipe: (eq.data ?? []) as Pessoa[],
      folgas: (fg.data ?? []) as Folga[],
      escala: (es.data ?? []) as Escala[],
      carregando: false,
      erro,
    });
  }, []);

  useEffect(() => { recarregar(); }, [recarregar]);
  return <Ctx.Provider value={{ ...estado, email, recarregar }}>{children}</Ctx.Provider>;
}
