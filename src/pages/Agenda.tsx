import { useState } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { irPara } from '../lib/rota';
import { DIAS_C, fDataL, hojeISO, isoDe, maiuscula, MESES, primeiroNome } from '../lib/formato';
import { ATIVAS } from '../lib/regras';
import { CartaoReserva, horario, ordenar } from '../components/Reserva';
import { FotoBrinquedo } from '../components/Ilustracao';
import { Ic } from '../components/Icones';

export function Agenda() {
  const { reservas, brinquedos } = useDados();
  const hj = hojeISO();
  const [mes, setMes] = useState(hj.slice(0, 7));
  const [dia, setDia] = useState(hj);
  const [ano, m] = mes.split('-').map(Number);
  const primeiro = new Date(ano, m - 1, 1);
  const inicio = new Date(primeiro); inicio.setDate(1 - primeiro.getDay());
  const ativas = reservas.filter((r) => ATIVAS.includes(r.status));
  const semanas = Math.ceil((primeiro.getDay() + new Date(ano, m, 0).getDate()) / 7);

  const celulas = Array.from({ length: semanas * 7 }, (_, i) => {
    const d = new Date(inicio); d.setDate(inicio.getDate() + i);
    const iso = isoDe(d);
    const doDia = ativas.filter((r) => r.data === iso);
    const conf = Math.min(doDia.filter((r) => r.status === 'confirmada').length, 3);
    const pre = Math.min(doDia.length - conf, 3 - conf);
    const fora = d.getMonth() !== m - 1;
    return (
      <button key={iso} className={`d${fora ? ' out' : ''}${iso === hj ? ' today' : ''}${iso === dia ? ' sel' : ''}`}
        onClick={() => { setDia(iso); if (fora) setMes(iso.slice(0, 7)); }} aria-label={`${fDataL(iso)}${doDia.length ? `, ${doDia.length} reserva(s)` : ''}`}>
        {d.getDate()}
        <span className="dots">{Array.from({ length: conf }, (_, k) => <i key={'c' + k} />)}{Array.from({ length: pre }, (_, k) => <i key={'p' + k} className="p" />)}</span>
      </button>
    );
  });
  const mudarMes = (n: number) => { const d = new Date(ano, m - 1 + n, 1); setMes(isoDe(d).slice(0, 7)); };
  const doSel = ativas.filter((r) => r.data === dia).sort(ordenar);
  const outras = reservas.filter((r) => r.data === dia && !ATIVAS.includes(r.status)).sort(ordenar);

  return (
    <div className="agenda">
      <div className="card agenda-cal">
        <div className="cal-h">
          <button onClick={() => mudarMes(-1)} aria-label="Mês anterior"><Ic n="chevL" /></button>
          <b>{MESES[m - 1]} {ano}</b>
          <button onClick={() => mudarMes(1)} aria-label="Próximo mês"><Ic n="chevR" /></button>
        </div>
        <div className="cal">{DIAS_C.map((d, i) => <div className="dw" key={i}>{d}</div>)}{celulas}</div>
        <div className="flex mt xs muted b">
          <span className="flex" style={{ gap: 5 }}><i style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--tang)', display: 'block' }} />confirmada</span>
          <span className="flex" style={{ gap: 5 }}><i style={{ width: 8, height: 8, borderRadius: '50%', background: '#a9b2cf', display: 'block' }} />pré-reserva</span>
        </div>
      </div>

      <div className="agenda-dia" key={dia}>
      <div className="st"><h3>{maiuscula(fDataL(dia))}</h3><button className="btn sm tang" onClick={() => irPara(`/reservas/nova?data=${dia}`)}><Ic n="plus" />Reservar</button></div>
      {doSel.length ? doSel.map((r) => <CartaoReserva key={r.id} r={r} semData />) : <div className="vazio-linha"><span>Nenhuma reserva neste dia.</span></div>}
      {outras.length > 0 && (
        <details className="mt"><summary className="b sm muted" style={{ cursor: 'pointer' }}>{outras.length} concluída(s) ou cancelada(s)</summary>
          <div className="mt">{outras.map((r) => <CartaoReserva key={r.id} r={r} />)}</div></details>
      )}

      {brinquedos.length > 0 && (
        <>
          <div className="st"><h3>Brinquedos neste dia</h3><Link className="link sm" href="/brinquedos">Brinquedos</Link></div>
          <div className="card">
            {brinquedos.map((b) => {
              const usos = doSel.filter((r) => r.reserva_ocupa.some((o) => o.brinquedo_id === b.id));
              return (
                <div className="ocup" key={b.id}>
                  <div className="ph"><FotoBrinquedo b={b} /></div>
                  <div className="grow">
                    <div className="b">{b.nome} {b.quantidade > 1 && <span className="xs muted">({b.quantidade} un.)</span>}</div>
                    {b.manutencao ? <span className="slot">Em manutenção</span>
                      : usos.length ? usos.map((r) => <span className="slot" key={r.id}>{horario(r)} · {primeiroNome(r.cliente_nome)}</span>)
                        : <span className="slot livre">Livre o dia todo</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      </div>
    </div>
  );
}
