import { useState } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { irPara, param } from '../lib/rota';
import { supabase, mensagemErro, type Reserva, type StatusReserva } from '../lib/supabase';
import { fDataL, formatarTelefone, linkMapa, linkWhatsApp, maiuscula, moeda } from '../lib/formato';
import { ATIVAS, restante } from '../lib/regras';
import { FolhaMensagem, horario } from '../components/Reserva';
import { Ic } from '../components/Icones';
import { Interruptor, Situacao, useAviso, Vazio } from '../components/UI';
import { Ilustracao } from '../components/Ilustracao';

const FORMA: Record<string, string> = { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', combinar: 'A combinar' };

export function ReservaVer({ id }: { id: string }) {
  const { reservas, recarregar } = useDados();
  const avisar = useAviso();
  const [msg, setMsg] = useState<string | null>(() => (param('avisar') ? 'Confirmação da reserva' : null));
  const [ocupado, setOcupado] = useState(false);
  const r = reservas.find((x) => x.id === id);
  if (!r) return <Vazio ilustracao={<Ilustracao c="cama" />} titulo="Reserva não encontrada" texto="Ela pode ter sido excluída." acao={<Link className="btn" href="/reservas">Ver reservas</Link>} />;
  const falta = restante(r);

  async function campo(c: 'sinal_pago' | 'pago_total' | 'entregue' | 'retirado', v: boolean) {
    const { error } = await supabase.from('reservas').update({ [c]: v }).eq('id', id);
    if (error) avisar(mensagemErro(error), true); else recarregar();
  }
  async function status(s: StatusReserva) {
    if (s === 'cancelada' && !confirm('Cancelar esta reserva? Os brinquedos ficam livres nesse horário.')) return;
    setOcupado(true);
    const { error } = await supabase.rpc('mudar_status_reserva', { p_id: id, p_status: s });
    setOcupado(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar({ confirmada: 'Reserva confirmada!', concluida: 'Reserva concluída!', cancelada: 'Reserva cancelada.', pre_reserva: 'Salvo!' }[s]);
    await recarregar();
    if (s === 'confirmada' && r!.cliente_whatsapp) setMsg('Confirmação da reserva');
  }
  async function excluir() {
    if (!confirm('Excluir esta reserva de vez? Isso não pode ser desfeito.')) return;
    const { error } = await supabase.from('reservas').delete().eq('id', id);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Reserva excluída.');
    await recarregar();
    irPara('/reservas', true);
  }

  return (
    <>
      <div className="flex wrap mb">
        <Situacao s={r.status} />
        {r.origem === 'link' && <span className="pill p-warn">veio pelo link</span>}
        {r.tipo_evento && <span className="pill p-conc">{r.tipo_evento}</span>}
      </div>
      <h2 style={{ fontSize: 24, fontWeight: 900, marginBottom: 12 }}>{r.cliente_nome}</h2>

      <div className="card"><dl className="kv">
        <dt>Data</dt><dd>{maiuscula(fDataL(r.data))}</dd>
        <dt>Horário</dt><dd>{horario(r)}</dd>
        <dt>WhatsApp</dt><dd>{r.cliente_whatsapp ? <a className="link" href={linkWhatsApp(r.cliente_whatsapp, '')} target="_blank" rel="noopener noreferrer">{formatarTelefone(r.cliente_whatsapp)}</a> : '—'}</dd>
        <dt>Endereço</dt><dd>{r.endereco ? <a className="link" href={linkMapa(r.endereco)} target="_blank" rel="noopener noreferrer">{r.endereco}</a> : '—'}</dd>
      </dl></div>

      <div className="card"><h4>Brinquedos</h4>
        {r.reserva_linhas.map((l, i) => <div className="tot" key={i}><span>{l.qtd}x {l.nome}{l.tipo === 'combo' && <span className="xs muted"> (combo)</span>}</span><span>{moeda(l.subtotal)}</span></div>)}
        {r.desconto_pix > 0 && <div className="tot muted"><span>Desconto Pix</span><span>− {moeda(r.desconto_pix)}</span></div>}
        {r.desconto > 0 && <div className="tot muted"><span>Desconto</span><span>− {moeda(r.desconto)}</span></div>}
        <div className="tot big"><span>Total</span><span>{moeda(r.total)}</span></div>
        <div className="tot"><span>Sinal ({FORMA[r.forma_pagamento]})</span><span>{moeda(r.sinal)}</span></div>
        <div className="tot b" style={{ color: falta > 0 ? '#b8460f' : '#1d7a46' }}><span>Falta receber</span><span>{moeda(falta)}</span></div>
      </div>

      <div className="card">
        <Interruptor titulo="Sinal pago" ajuda={moeda(r.sinal)} marcado={r.sinal_pago} mudar={(v) => campo('sinal_pago', v)} />
        <Interruptor titulo="Pago total" ajuda="Tudo quitado" marcado={r.pago_total} mudar={(v) => campo('pago_total', v)} />
        <Interruptor titulo="Entregue" marcado={r.entregue} mudar={(v) => campo('entregue', v)} />
        <Interruptor titulo="Retirado" marcado={r.retirado} mudar={(v) => campo('retirado', v)} />
      </div>

      {r.obs && <div className="card"><h4>Observações</h4><p className="sm" style={{ whiteSpace: 'pre-line' }}>{r.obs}</p></div>}

      <div className="acts-g mt">
        {r.status === 'pre_reserva' && <><button className="btn tang" disabled={ocupado} onClick={() => status('confirmada')}><Ic n="check" />Confirmar</button><button className="btn danger" disabled={ocupado} onClick={() => status('cancelada')}>Recusar</button></>}
        {r.status === 'confirmada' && <><button className="btn" disabled={ocupado} onClick={() => status('concluida')}><Ic n="check" />Concluir</button><button className="btn danger" disabled={ocupado} onClick={() => status('cancelada')}>Cancelar</button></>}
        {!ATIVAS.includes(r.status) && <button className="btn soft" disabled={ocupado} onClick={() => status('confirmada')}><Ic n="volta" />Reabrir</button>}
      </div>
      <div className="acts-g mt">
        <button className="btn soft" onClick={() => setMsg('')}><Ic n="wa" />Mensagem</button>
        <Link className="btn soft" href={`/reservas/${id}/contrato`}><Ic n="doc" />Contrato</Link>
        <Link className="btn soft" href={`/reservas/${id}/editar`}><Ic n="edit" />Editar</Link>
        <button className="btn danger" onClick={excluir}><Ic n="trash" />Excluir</button>
      </div>
      {msg !== null && <FolhaMensagem r={r as Reserva} destaque={msg || undefined} fechar={() => setMsg(null)} />}
    </>
  );
}
