import { useState } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { irPara, param } from '../lib/rota';
import { supabase, mensagemErro, linkReserva, type Reserva, type StatusReserva } from '../lib/supabase';
import { useReservaPublica } from '../components/Termo';
import { fDataL, formatarTelefone, linkMapa, linkWhatsApp, maiuscula, moeda, primeiroNome } from '../lib/formato';
import { ATIVAS, restante } from '../lib/regras';
import { planoCompleto, situacao } from '../lib/equipe';
import { FolhaMensagem, horario } from '../components/Reserva';
import { Ic } from '../components/Icones';
import { Interruptor, useAviso, Vazio } from '../components/UI';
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

  const ROT: Record<StatusReserva, string> = { pre_reserva: 'Para confirmar', confirmada: 'Confirmada', concluida: 'Concluída', cancelada: 'Cancelada' };
  const pagoPct = r.total > 0 ? Math.round(((r.total - falta) / r.total) * 100) : 100;

  return (
    <div className="rv">
      <div className="rv-a">
      <section className={`rv-topo tk-${r.status}`}>
        <div className="rv-chips">
          <span className="rv-status">{ROT[r.status]}</span>
          {r.origem === 'link' && <span className="rv-chip">veio pelo link</span>}
          {r.tipo_evento && <span className="rv-chip">{r.tipo_evento}</span>}
        </div>
        <h2>{r.cliente_nome}</h2>
        <p className="rv-quando"><Ic n="agenda" />{maiuscula(fDataL(r.data))}<span aria-hidden="true">·</span><Ic n="clock" />{horario(r)}</p>
      </section>

      <ul className="rv-contato">
        <li>{r.cliente_whatsapp
          ? <a href={linkWhatsApp(r.cliente_whatsapp, '')} target="_blank" rel="noopener noreferrer"><span className="grupo-ic"><Ic n="wa" /></span><span className="grow"><b>{formatarTelefone(r.cliente_whatsapp)}</b><span>Abrir conversa no WhatsApp</span></span><Ic n="chevR" /></a>
          : <div><span className="grupo-ic"><Ic n="wa" /></span><span className="grow"><b>Sem WhatsApp</b></span></div>}</li>
        <li>{r.endereco
          ? <a href={linkMapa(r.endereco)} target="_blank" rel="noopener noreferrer"><span className="grupo-ic"><Ic n="pin" /></span><span className="grow"><b>{r.endereco}</b><span>Abrir no mapa</span></span><Ic n="chevR" /></a>
          : <div><span className="grupo-ic"><Ic n="pin" /></span><span className="grow"><b>Sem endereço</b></span></div>}</li>
      </ul>

      <section className="card rv-valores">
        <h4>Brinquedos</h4>
        {r.reserva_linhas.map((l, i) => <div className="tot" key={i}><span>{l.qtd}x {l.nome}{l.tipo === 'combo' && <span className="xs muted"> (combo)</span>}</span><span>{moeda(l.subtotal)}</span></div>)}
        {r.desconto_pix > 0 && <div className="tot muted"><span>Desconto Pix</span><span>− {moeda(r.desconto_pix)}</span></div>}
        {r.desconto > 0 && <div className="tot muted"><span>Desconto</span><span>− {moeda(r.desconto)}</span></div>}
        {(r.taxa_entrega > 0 || r.regiao) && <div className="tot muted"><span>Entrega{r.regiao ? ` (${r.regiao})` : ''}</span><span>{r.taxa_entrega > 0 ? moeda(r.taxa_entrega) : 'Grátis'}</span></div>}
        <div className="tot big"><span>Total</span><span>{moeda(r.total)}</span></div>
        <div className="rv-pago">
          <div className="uso-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pagoPct} aria-label="Quanto já foi pago"><span style={{ width: `${pagoPct}%` }} className={falta > 0 ? '' : 'ok'} /></div>
          <div className="flex between sm b"><span>Sinal ({FORMA[r.forma_pagamento]}): {moeda(r.sinal)}</span><span className={falta > 0 ? 'rv-falta' : 'rv-ok'}>{falta > 0 ? `Falta ${moeda(falta)}` : 'Tudo pago'}</span></div>
        </div>
      </section>

      {r.obs && <section className="card rv-obs"><h4>Observações</h4><p className="sm" style={{ whiteSpace: 'pre-line' }}>{r.obs}</p></section>}
      </div>
      <div className="rv-b">
      <PaginaCliente r={r} />
      <section className="card rv-check">
        <h4>Andamento</h4>
        <Interruptor titulo="Sinal pago" ajuda={moeda(r.sinal)} marcado={r.sinal_pago} mudar={(v) => campo('sinal_pago', v)} />
        <Interruptor titulo="Pago total" ajuda="Tudo quitado" marcado={r.pago_total} mudar={(v) => campo('pago_total', v)} />
        <Interruptor titulo="Entregue" ajuda="Brinquedos montados no local" marcado={r.entregue} mudar={(v) => campo('entregue', v)} />
        <Interruptor titulo="Retirado" ajuda="Brinquedos de volta" marcado={r.retirado} mudar={(v) => campo('retirado', v)} />
      </section>

      <SecaoEquipe r={r} />

      <div className="acts-g mt">
        {r.status === 'pre_reserva' && <><button className="btn tang" disabled={ocupado} onClick={() => status('confirmada')}><Ic n="check" />Confirmar</button><button className="btn danger" disabled={ocupado} onClick={() => status('cancelada')}>Recusar</button></>}
        {r.status === 'confirmada' && <><button className="btn" disabled={ocupado} onClick={() => status('concluida')}><Ic n="check" />Concluir</button><button className="btn danger" disabled={ocupado} onClick={() => status('cancelada')}>Cancelar</button></>}
        {!ATIVAS.includes(r.status) && <button className="btn soft" disabled={ocupado} onClick={() => status('confirmada')}><Ic n="volta" />Reabrir</button>}
      </div>
      <div className="acts-g mt">
        <button className="btn soft" onClick={() => setMsg('')}><Ic n="wa" />Mensagem</button>
        <Link className="btn soft" href={`/reservas/${id}/contrato`}><Ic n="doc" />Contrato</Link>
        {r.total - falta > 0 && <Link className="btn soft" href={`/reservas/${id}/recibo`}><Ic n="money" />Recibo</Link>}
        <Link className="btn soft" href={`/reservas/${id}/editar`}><Ic n="edit" />Editar</Link>
        <button className="btn danger" onClick={excluir}><Ic n="trash" />Excluir</button>
      </div>
      </div>
      {msg !== null && <FolhaMensagem r={r as Reserva} destaque={msg || undefined} fechar={() => setMsg(null)} />}
    </div>
  );
}

/** O link que o cliente abre para conferir, pagar o sinal e assinar. */
function PaginaCliente({ r }: { r: Reserva }) {
  const { loja } = useDados();
  const avisar = useAviso();
  const d = useReservaPublica(r, r);
  const url = linkReserva(r.token);
  const ativa = ATIVAS.includes(r.status);
  const pedeSinal = !r.sinal_pago && !r.pago_total && r.sinal > 0 && loja?.pix_chave && r.forma_pagamento !== 'dinheiro';
  const faz = ['conferir os dados', pedeSinal && 'pagar o sinal no Pix', !d?.assinado && 'assinar o contrato'].filter(Boolean) as string[];
  const lista = faz.length > 1 ? `${faz.slice(0, -1).join(', ')} e ${faz[faz.length - 1]}` : faz[0];
  const texto = `Oi, ${primeiroNome(r.cliente_nome)}! Aqui está a página da sua reserva na ${loja?.nome}. Por ela você pode ${lista}:\n\n${url}`;
  return (
    <section className="card rv-cli">
      <h4>Página do cliente</h4>
      <p className={`rv-ass${d?.assinado ? ' ok' : ''}`}><Ic n={d?.assinado ? 'check' : 'doc'} />{!d ? 'Conferindo o contrato…' : d.assinado ? `Contrato assinado por ${d.assinado.nome}` : d.mudou ? 'A reserva mudou: falta assinar de novo' : 'Contrato ainda não assinado'}</p>
      {ativa && (pedeSinal || !d?.assinado) && <p className="hint">O cliente confere a festa{pedeSinal ? ', paga o sinal no Pix' : ''} e assina o contrato com o dedo, sem baixar nada.</p>}
      <div className="flex wrap mt">
        {r.cliente_whatsapp && <a className="btn sm tang" href={linkWhatsApp(r.cliente_whatsapp, texto)} target="_blank" rel="noopener noreferrer"><Ic n="wa" />Mandar no WhatsApp</a>}
        <button className="btn sm soft" onClick={() => navigator.clipboard?.writeText(url).then(() => avisar('Link copiado!'), () => avisar('Não deu para copiar', true))}><Ic n="copy" />Copiar link</button>
        <a className="btn sm ghost" href={url} target="_blank" rel="noopener"><Ic n="eye" />Ver</a>
      </div>
    </section>
  );
}

function SecaoEquipe({ r }: { r: Reserva }) {
  const { loja, equipe, escala, folgas, reservas, recarregar } = useDados();
  const avisar = useAviso();
  const [mexendo, setMexendo] = useState('');
  if (!planoCompleto(loja)) {
    return <section className="card rv-equipe"><h4>Equipe</h4><p className="sm muted">Escale quem vai montar e entregar. Disponível nos planos Completo e Vitalício.</p><Link className="btn sm soft mt" href="/planos"><Ic n="star" />Ver planos</Link></section>;
  }
  const ativos = equipe.filter((p) => p.ativo || escala.some((e) => e.reserva_id === r.id && e.equipe_id === p.id));
  async function marcar(id: string, v: boolean) {
    setMexendo(id);
    const { error } = v
      ? await supabase.from('reserva_equipe').insert({ reserva_id: r.id, equipe_id: id, loja_id: loja!.id })
      : await supabase.from('reserva_equipe').delete().eq('reserva_id', r.id).eq('equipe_id', id);
    setMexendo('');
    if (error) return avisar(mensagemErro(error), true);
    await recarregar();
  }
  return (
    <section className="card rv-equipe">
      <div className="flex between"><h4>Quem vai</h4><Link className="xs b" href="/equipe">Ver equipe</Link></div>
      {ativos.length ? ativos.map((p) => {
        const marcado = escala.some((e) => e.reserva_id === r.id && e.equipe_id === p.id);
        const s = situacao(p, r, reservas, escala, folgas, loja?.intervalo_min ?? 0);
        const dica = s.tipo === 'folga' ? 'De folga nesse dia' : s.tipo === 'ocupado' ? `Em outra festa: ${s.r.cliente_nome}, ${horario(s.r)}` : marcado ? 'Escalado' : 'Livre';
        return (
          <label key={p.id} className={`sw eq-sw${s.tipo !== 'livre' ? ' alerta' : ''}`}>
            <span><b>{p.nome}</b><span className="hint">{dica}</span></span>
            <input type="checkbox" className="tg" checked={marcado} disabled={mexendo === p.id} onChange={(e) => marcar(p.id, e.target.checked)} />
          </label>
        );
      }) : <p className="sm muted">Nenhuma pessoa cadastrada. <Link className="b" href="/equipe">Adicionar equipe</Link></p>}
    </section>
  );
}
