import { useEffect, useState, type ReactNode } from 'react';
import { fData, fDataL, formatarTelefone, moeda } from '../lib/formato';
import type { TipoPix } from '../lib/pix';
import type { FormaPagamento, Reserva, StatusReserva } from '../lib/supabase';
import { supabase } from '../lib/supabase';
import { restante } from '../lib/regras';

/** Uma reserva como o cliente vê (função reserva_publica do banco). */
export interface ReservaPublicaDados {
  loja: { nome: string; slug: string; whatsapp: string | null; cidade: string | null; logo_path: string | null; cor_principal: string; cor_botao: string; botao_forma: 'pilula' | 'arredondado' | 'reto'; instagram: string | null; pix_chave: string | null; pix_tipo: TipoPix | null };
  reserva: {
    codigo: string; cliente_nome: string; tipo_evento: string | null; status: StatusReserva; data: string; hora_inicio: string; hora_fim: string; endereco: string | null;
    itens: { nome: string; qtd: number; subtotal: number }[]; subtotal: number; desconto: number; desconto_pix: number; taxa_entrega: number; regiao: string | null; total: number; sinal: number;
    forma_pagamento: FormaPagamento; sinal_pago: boolean; pago_total: boolean;
  };
  contrato: string;
  assinado: { nome: string; documento: string | null; em: string; assinatura: string; texto: string } | null;
  mudou: boolean;
}

export function numerosDaReserva(d: ReservaPublicaDados): ReservaPublicaDados {
  const r = d.reserva, n = Number;
  return { ...d, reserva: { ...r, itens: r.itens.map((i) => ({ ...i, qtd: n(i.qtd), subtotal: n(i.subtotal) })), subtotal: n(r.subtotal), desconto: n(r.desconto), desconto_pix: n(r.desconto_pix), taxa_entrega: n(r.taxa_entrega), total: n(r.total), sinal: n(r.sinal) } };
}

/** Situação do contrato de uma reserva: a mesma função que o cliente usa, então os dois veem igual. */
export function useReservaPublica(r: Pick<Reserva, 'token'> | undefined, versao: unknown) {
  const [d, setD] = useState<ReservaPublicaDados | null>(null);
  const token = r?.token;
  useEffect(() => {
    if (!token) return;
    let vivo = true;
    supabase.rpc('reserva_publica', { p_token: token }).then(({ data }) => { if (vivo && data) setD(numerosDaReserva(data as ReservaPublicaDados)); });
    return () => { vivo = false; };
  }, [token, versao]);
  return d;
}

export const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function LinhasValor({ r }: { r: ReservaPublicaDados['reserva'] }) {
  return (
    <>
      {r.itens.map((l, i) => <div className="tot" key={i}><span>{l.qtd}x {l.nome}</span><span>{moeda(l.subtotal)}</span></div>)}
      {r.desconto_pix > 0 && <div className="tot muted"><span>Desconto Pix</span><span>− {moeda(r.desconto_pix)}</span></div>}
      {r.desconto > 0 && <div className="tot muted"><span>Desconto</span><span>− {moeda(r.desconto)}</span></div>}
      {(r.taxa_entrega > 0 || r.regiao) && <div className="tot muted"><span>Entrega{r.regiao ? ` (${r.regiao})` : ''}</span><span>{r.taxa_entrega > 0 ? moeda(r.taxa_entrega) : 'Grátis'}</span></div>}
      <div className="tot big"><span>Total</span><span>{moeda(r.total)}</span></div>
    </>
  );
}

function Folha({ d, titulo, children }: { d: ReservaPublicaDados; titulo: string; children: ReactNode }) {
  const { loja } = d;
  return (
    <article className="contrato">
      <h1>{titulo}</h1>
      <div>{loja.nome}{loja.cidade ? ` · ${loja.cidade}` : ''}{loja.whatsapp ? ` · WhatsApp ${formatarTelefone(loja.whatsapp)}` : ''}</div>
      {children}
      <p className="xs muted" style={{ marginTop: 30 }}>Reserva {d.reserva.codigo}. Feito no BRINCAZ.</p>
    </article>
  );
}

const TabelaItens = ({ r, comSinal }: { r: ReservaPublicaDados['reserva']; comSinal?: boolean }) => (
  <table><tbody>
    {r.itens.map((l, i) => <tr key={i}><td>{l.qtd}x {l.nome}</td><td>{moeda(l.subtotal)}</td></tr>)}
    {r.desconto_pix > 0 && <tr><td>Desconto Pix</td><td>− {moeda(r.desconto_pix)}</td></tr>}
    {r.desconto > 0 && <tr><td>Desconto</td><td>− {moeda(r.desconto)}</td></tr>}
    {r.taxa_entrega > 0 && <tr><td>Entrega{r.regiao ? ` (${r.regiao})` : ''}</td><td>{moeda(r.taxa_entrega)}</td></tr>}
    <tr><td><b>Total</b></td><td><b>{moeda(r.total)}</b></td></tr>
    {comSinal && <><tr><td>Sinal {r.sinal_pago ? '(pago)' : ''}</td><td>{moeda(r.sinal)}</td></tr>
      <tr><td><b>Restante</b></td><td><b>{moeda(restante(r))}</b></td></tr></>}
  </tbody></table>
);

export function Termo({ d, telefoneCliente }: { d: ReservaPublicaDados; telefoneCliente?: string | null }) {
  const r = d.reserva, a = d.assinado;
  return (
    <Folha d={d} titulo="Termo de locação de brinquedos">
      <h2>Locatário</h2>
      <div><b>{a?.nome ?? r.cliente_nome}</b>{a?.documento ? ` · CPF ${a.documento}` : ''}{telefoneCliente ? ` · ${formatarTelefone(telefoneCliente)}` : ''}</div>
      <div>{r.endereco}</div>
      <h2>Evento</h2>
      <div>{fDataL(r.data)} ({fData(r.data)}), das {r.hora_inicio} às {r.hora_fim}{r.tipo_evento ? ` · ${r.tipo_evento}` : ''}</div>
      <h2>Itens</h2>
      <TabelaItens r={r} comSinal />
      <h2>Condições</h2>
      {(a?.texto ?? d.contrato).split('\n').filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
      <div className="ass">
        <div>{d.loja.nome}<br />Locador</div>
        <div className={a ? 'com' : ''}>{a && <img src={a.assinatura} alt={`Assinatura de ${a.nome}`} />}{a?.nome ?? r.cliente_nome}<br />Locatário</div>
      </div>
      {a && <p className="xs muted" style={{ marginTop: 18 }}>Assinado na tela por {a.nome} em {quando(a.em)}, pelo link da reserva.</p>}
    </Folha>
  );
}

/** Recibo do que já foi pago: o sinal ou o valor todo. */
export function Recibo({ d }: { d: ReservaPublicaDados }) {
  const r = d.reserva;
  const falta = restante(r), pago = r.total - falta;
  return (
    <Folha d={d} titulo="Recibo">
      <p className="recibo-valor">{moeda(pago)}</p>
      <p>Recebemos de <b>{r.cliente_nome}</b> o valor de <b>{moeda(pago)}</b>, {falta > 0 ? 'como sinal da locação abaixo' : 'referente ao pagamento total da locação abaixo'}.</p>
      <h2>Evento</h2>
      <div>{fDataL(r.data)} ({fData(r.data)}), das {r.hora_inicio} às {r.hora_fim}</div>
      <div>{r.endereco}</div>
      <h2>Itens</h2>
      <TabelaItens r={r} />
      {falta > 0 && <p style={{ marginTop: 12 }}>Falta pagar: <b>{moeda(falta)}</b></p>}
      <div className="ass"><div>{d.loja.nome}</div></div>
      <p className="xs muted" style={{ marginTop: 14 }}>Este recibo não substitui a nota fiscal.</p>
    </Folha>
  );
}
