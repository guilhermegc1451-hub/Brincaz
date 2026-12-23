// Regras do negócio usadas só para PRÉVIA na tela.
// O valor oficial e a checagem da agenda são feitos no servidor (Supabase).
import type { Brinquedo, Combo, FormaPagamento, Ocupa, Regra, Reserva, StatusReserva, Taxa } from './supabase';
import { dt, r2, toMin } from './formato';

export const ATIVAS: StatusReserva[] = ['pre_reserva', 'confirmada'];

export interface Ocupacao { data?: string; status?: StatusReserva; id?: string; hora_inicio: string; hora_fim: string; itens: Ocupa[] }
export const ocupacaoDe = (r: Reserva): Ocupacao => ({ id: r.id, data: r.data, status: r.status, hora_inicio: r.hora_inicio, hora_fim: r.hora_fim, itens: r.reserva_ocupa ?? [] });

/** Quanto de cada brinquedo já está ocupado no horário (com o intervalo de montagem). */
export function usoNoHorario(lista: Ocupacao[], data: string, ini: string, fim: string, intervalo: number, ignorarId?: string | null) {
  const uso: Record<string, number> = {};
  const a = toMin(ini), b = toMin(fim), buf = Number(intervalo) || 0;
  for (const r of lista) {
    if (ignorarId && r.id === ignorarId) continue;
    if (r.data && r.data !== data) continue;
    if (r.status && !ATIVAS.includes(r.status)) continue;
    const c = toMin(r.hora_inicio), d = toMin(r.hora_fim);
    if (a < d + buf && c < b + buf) for (const it of r.itens) uso[it.brinquedo_id] = (uso[it.brinquedo_id] || 0) + (Number(it.qtd) || 0);
  }
  return uso;
}

export function livres(brinquedos: Brinquedo[], uso: Record<string, number>, exigirAtivo = false) {
  const m: Record<string, number> = {};
  for (const b of brinquedos) m[b.id] = b.manutencao || (exigirAtivo && b.ativo === false) ? 0 : Math.max(0, b.quantidade - (uso[b.id] || 0));
  return m;
}

export function regraAplica(rg: Regra, data: string) {
  if (!rg.ativo || !data) return false;
  const dias = rg.dias_semana || [];
  if (!dias.length && !rg.inicio && !rg.fim) return false;
  if (dias.length && !dias.map(Number).includes(dt(data).getDay())) return false;
  if (rg.inicio && data < rg.inicio) return false;
  if (rg.fim && data > rg.fim) return false;
  return true;
}
export function precoNaData(preco: number, data: string, regras: Regra[]) {
  let p = Number(preco) || 0;
  for (const rg of regras) if (regraAplica(rg, data)) p = p * (1 + (Number(rg.ajuste_pct) || 0) / 100);
  return r2(Math.max(0, p));
}

export type Escolha = Record<string, number>; // 'b:<id>' ou 'c:<id>' -> quantidade
export interface LinhaPrevia { tipo: 'brinquedo' | 'combo'; id: string; nome: string; qtd: number; preco: number }

export function linhasDe(escolha: Escolha, brinquedos: Brinquedo[], combos: Combo[], data: string, regras: Regra[], precoFixo: Record<string, number> = {}): LinhaPrevia[] {
  const L: LinhaPrevia[] = [];
  for (const b of brinquedos) { const k = 'b:' + b.id; if (escolha[k]) L.push({ tipo: 'brinquedo', id: b.id, nome: b.nome, qtd: escolha[k], preco: precoFixo[k] ?? precoNaData(b.preco, data, regras) }); }
  for (const c of combos) { const k = 'c:' + c.id; if (escolha[k]) L.push({ tipo: 'combo', id: c.id, nome: c.nome, qtd: escolha[k], preco: precoFixo[k] ?? precoNaData(c.preco, data, regras) }); }
  return L;
}

/** Abre combos em brinquedos para conferir a agenda. */
export function expandir(escolha: Escolha, combos: Combo[]) {
  const m: Record<string, number> = {};
  for (const [k, q] of Object.entries(escolha)) {
    if (!q) continue;
    const [tipo, id] = [k.slice(0, 1), k.slice(2)];
    if (tipo === 'b') m[id] = (m[id] || 0) + q;
    else { const c = combos.find((x) => x.id === id); for (const it of c?.combo_itens ?? []) m[it.brinquedo_id] = (m[it.brinquedo_id] || 0) + it.qtd * q; }
  }
  return m;
}

/** Taxa de entrega da região escolhida (o servidor calcula de novo ao receber o pedido). */
export function taxaDaRegiao(taxas: Taxa[], regiao: string, valorItens: number, gratisAcima: number | null) {
  const t = taxas.find((x) => x.nome === regiao);
  if (!t) return 0;
  return gratisAcima != null && valorItens >= gratisAcima ? 0 : t.valor;
}

export function totais(linhas: LinhaPrevia[], forma: FormaPagamento, pixPct: number, descManual = 0, taxa = 0) {
  const subtotal = r2(linhas.reduce((s, l) => s + l.preco * l.qtd, 0));
  const desconto_pix = forma === 'pix' ? r2(subtotal * (Number(pixPct) || 0) / 100) : 0;
  const desconto = r2(Math.min(Math.max(descManual, 0), subtotal - desconto_pix));
  return { subtotal, desconto_pix, desconto, taxa, total: r2(Math.max(0, subtotal - desconto_pix - desconto) + taxa) };
}

export const restante = (r: Pick<Reserva, 'pago_total' | 'total' | 'sinal_pago' | 'sinal'>) =>
  r.pago_total ? 0 : r2(Math.max(0, Number(r.total) - (r.sinal_pago ? Number(r.sinal) : 0)));
export const resumoItens = (r: Pick<Reserva, 'reserva_linhas'>) => (r.reserva_linhas ?? []).map((l) => `${l.qtd}x ${l.nome}`).join(', ');
