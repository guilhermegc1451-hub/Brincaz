import { CartaoPlano } from '../components/CartaoPlano';
import { useState } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, type Reserva } from '../lib/supabase';
import { addDias, fDataL, hm, hojeISO, linkMapa, maiuscula, moeda, toMin } from '../lib/formato';
import { ATIVAS, restante, resumoItens } from '../lib/regras';
import { CartaoReserva, FolhaMensagem, ordenar } from '../components/Reserva';
import { Ic } from '../components/Icones';
import { useAviso } from '../components/UI';

export function Hoje() {
  const { loja, brinquedos, reservas, recarregar } = useDados();
  const avisar = useAviso();
  const [msg, setMsg] = useState<Reserva | null>(null);
  const hj = hojeISO();
  const doDia = reservas.filter((r) => r.data === hj && r.status === 'confirmada');
  const pend = reservas.filter((r) => r.status === 'pre_reserva').sort(ordenar);
  const prox = reservas.filter((r) => r.data > hj && r.data <= addDias(hj, 7) && ATIVAS.includes(r.status)).sort(ordenar);
  const receber = doDia.reduce((s, r) => s + restante(r), 0);
  const h = new Date().getHours();
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const passos: [boolean, string, string][] = [
    [brinquedos.length > 0, 'Cadastre seus brinquedos', '/brinquedos'],
    [!!loja?.pix_chave, 'Coloque sua chave Pix', '/ajustes'],
    [reservas.length > 0, 'Faça ou receba a primeira reserva', '/link'],
  ];

  async function marcar(r: Reserva, campo: 'entregue' | 'retirado') {
    const { error } = await supabase.from('reservas').update({ [campo]: !r[campo] }).eq('id', r.id);
    if (error) return avisar(mensagemErro(error), true);
    await recarregar();
    if (campo === 'retirado' && !r.retirado && restante(r) === 0 && confirm('Brinquedos retirados e tudo pago. Marcar esta reserva como concluída?')) {
      const { error: e2 } = await supabase.rpc('mudar_status_reserva', { p_id: r.id, p_status: 'concluida' });
      if (e2) avisar(mensagemErro(e2), true); else { avisar('Reserva concluída!'); recarregar(); }
    }
  }

  const bloco = (r: Reserva, tipo: 'entrega' | 'retirada') => {
    const feito = tipo === 'entrega' ? r.entregue : r.retirado;
    const falta = restante(r);
    return (
      <div className={`rota${feito ? ' feito' : ''}`} key={r.id + tipo}>
        <div className="flex" style={{ alignItems: 'flex-start' }}>
          <div className="hr">{hm(tipo === 'entrega' ? r.hora_inicio : r.hora_fim)}</div>
          <Link className="grow" href={`/reservas/${r.id}`} style={{ textDecoration: 'none' }}>
            <div className="b">{r.cliente_nome}</div>
            <div className="sm muted b">{resumoItens(r)}</div>
            {r.endereco && <div className="sm" style={{ marginTop: 4 }}>{r.endereco}</div>}
          </Link>
          {falta > 0 ? <span className="pill p-warn">receber {moeda(falta)}</span> : <span className="pill p-ok">pago</span>}
        </div>
        <div className="acts">
          {r.endereco && <a className="btn sm soft" href={linkMapa(r.endereco)} target="_blank" rel="noopener noreferrer"><Ic n="pin" />Mapa</a>}
          <button className="btn sm soft" onClick={() => setMsg(r)}><Ic n="wa" />WhatsApp</button>
          <button className={`btn sm${feito ? ' ghost' : ''}`} onClick={() => marcar(r, tipo === 'entrega' ? 'entregue' : 'retirado')}>
            <Ic n={feito ? 'volta' : 'check'} />{feito ? 'Desfazer' : tipo === 'entrega' ? 'Entregue' : 'Retirado'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <p className="b muted mb" style={{ marginTop: -4 }}>{saud}! {maiuscula(fDataL(hj))}</p>
      <CartaoPlano />
      {passos.some((p) => !p[0]) && (
        <div className="card ckl mb">
          <h4>Primeiros passos</h4>
          {passos.map(([ok, t, href]) => (
            <Link key={t} className={`it${ok ? ' done' : ''}`} href={href} style={{ textDecoration: 'none' }}>
              <span className="ok">{ok ? '✓' : ''}</span><span className="grow">{t}</span>{!ok && <Ic n="chevR" />}
            </Link>
          ))}
        </div>
      )}
      <div className="stats">
        <div className="stat hl"><b>{doDia.length}</b><span>festas hoje</span></div>
        <Link className="stat" href="/reservas" style={{ textDecoration: 'none' }}><b>{pend.length}</b><span>pré-reservas</span></Link>
        <div className="stat"><b style={{ fontSize: 19 }}>{moeda(receber)}</b><span>a receber hoje</span></div>
      </div>

      {pend.length > 0 && (
        <>
          <div className="st"><h3>Pedidos para confirmar</h3><Link className="link sm" href="/reservas">Ver todos</Link></div>
          {pend.slice(0, 3).map((r) => <CartaoReserva key={r.id} r={r} />)}
        </>
      )}

      <div className="st"><h3 className="flex"><Ic n="truck" />Entregas de hoje</h3></div>
      {doDia.length ? [...doDia].sort((a, b) => toMin(a.hora_inicio) - toMin(b.hora_inicio)).map((r) => bloco(r, 'entrega'))
        : <div className="card muted b sm">Nenhuma entrega confirmada para hoje.</div>}

      {doDia.length > 0 && (
        <>
          <div className="st"><h3 className="flex"><Ic n="volta" />Retiradas de hoje</h3></div>
          {[...doDia].sort((a, b) => toMin(a.hora_fim) - toMin(b.hora_fim)).map((r) => bloco(r, 'retirada'))}
        </>
      )}

      <div className="st"><h3>Próximos 7 dias</h3><Link className="link sm" href="/agenda">Agenda</Link></div>
      {prox.length ? prox.map((r) => <CartaoReserva key={r.id} r={r} />)
        : <div className="card muted b sm">Nada marcado para a próxima semana ainda. Que tal mandar seu link para os clientes? <Link className="link" href="/link">Ver meu link</Link></div>}

      {msg && <FolhaMensagem r={msg} fechar={() => setMsg(null)} />}
    </>
  );
}
