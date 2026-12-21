import { useState } from 'react';
import { useDados } from '../lib/dados';
import { irPara } from '../lib/rota';
import { hojeISO } from '../lib/formato';
import { ATIVAS, restante, resumoItens } from '../lib/regras';
import type { Reserva } from '../lib/supabase';
import { CartaoReserva, ordenar } from '../components/Reserva';
import { Ilustracao } from '../components/Ilustracao';
import { Ic } from '../components/Icones';
import { Vazio } from '../components/UI';

const CHAVE = 'brincaz:filtro';

export function Reservas() {
  const { reservas } = useDados();
  const hj = hojeISO();
  const filtros: Record<string, [string, (r: Reserva) => boolean]> = {
    pendentes: ['Pré-reservas', (r) => r.status === 'pre_reserva'],
    proximas: ['Próximas', (r) => r.status === 'confirmada' && r.data >= hj],
    receber: ['A receber', (r) => ATIVAS.includes(r.status) && restante(r) > 0],
    concluidas: ['Concluídas', (r) => r.status === 'concluida'],
    canceladas: ['Canceladas', (r) => r.status === 'cancelada'],
    todas: ['Todas', () => true],
  };
  const [filtro, setFiltro] = useState(() => {
    let salvo = '';
    try { salvo = sessionStorage.getItem(CHAVE) ?? ''; } catch { /* ignora */ }
    return salvo in filtros ? salvo : reservas.some((r) => r.status === 'pre_reserva') ? 'pendentes' : 'proximas';
  });
  const [busca, setBusca] = useState('');
  const escolher = (k: string) => { setFiltro(k); try { sessionStorage.setItem(CHAVE, k); } catch { /* ignora */ } };
  const q = busca.trim().toLowerCase();
  const lista = reservas.filter(filtros[filtro][1])
    .filter((r) => !q || [r.cliente_nome, r.cliente_whatsapp, r.endereco, resumoItens(r)].join(' ').toLowerCase().includes(q))
    .sort(ordenar);
  if (['concluidas', 'canceladas', 'todas'].includes(filtro)) lista.reverse();

  return (
    <>
      <div className="chips" role="tablist">
        {Object.entries(filtros).map(([k, [t, f]]) => (
          <button key={k} role="tab" aria-selected={filtro === k} className={`chip${filtro === k ? ' on' : ''}`} onClick={() => escolher(k)}>
            {t}<span className="n">{reservas.filter(f).length}</span>
          </button>
        ))}
      </div>
      <input className="in mb" type="search" placeholder="Buscar por cliente, endereço ou brinquedo" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar reservas" />
      {lista.length ? <div className="tks tks-grade">{lista.map((r) => <CartaoReserva key={r.id} r={r} />)}</div> : (
        <Vazio ilustracao={<Ilustracao c="cama" />} titulo="Nada por aqui"
          texto={reservas.length ? 'Nenhuma reserva neste filtro.' : 'Crie sua primeira reserva ou mande seu link para os clientes.'}
          acao={<button className="btn tang" onClick={() => irPara('/reservas/nova')}><Ic n="plus" />Nova reserva</button>} />
      )}
    </>
  );
}
