import { Link } from '../App';
import { Situacao, Folha, useAviso } from './UI';
import { Ic } from './Icones';
import { useDados } from '../lib/dados';
import { preencher } from '../lib/mensagens';
import { dt, hm, hojeISO, linkWhatsApp, MES_C, moeda } from '../lib/formato';
import { ATIVAS, restante, resumoItens } from '../lib/regras';
import type { Reserva } from '../lib/supabase';

export const horario = (r: Pick<Reserva, 'hora_inicio' | 'hora_fim'>) => `${hm(r.hora_inicio)} às ${hm(r.hora_fim)}`;
export const ordenar = (a: Reserva, b: Reserva) => (a.data + hm(a.hora_inicio)).localeCompare(b.data + hm(b.hora_inicio));

export function CartaoReserva({ r }: { r: Reserva }) {
  const d = dt(r.data);
  const falta = restante(r);
  return (
    <Link className="item" href={`/reservas/${r.id}`} style={{ textDecoration: 'none' }}>
      <div className={`datebox${r.data === hojeISO() ? ' hj' : ''}`}><b>{d.getDate()}</b><span>{MES_C[d.getMonth()]}</span></div>
      <div className="grow"><div className="nm ell">{r.cliente_nome}</div><div className="meta ell">{horario(r)} · {resumoItens(r)}</div></div>
      <div className="rt">
        <Situacao s={r.status} />
        <span className="b sm">{moeda(r.total)}</span>
        {ATIVAS.includes(r.status) && falta > 0 && <span className="xs muted b">falta {moeda(falta)}</span>}
      </div>
    </Link>
  );
}

/** Lista as mensagens prontas já preenchidas com os dados da reserva. */
export function FolhaMensagem({ r, fechar, destaque }: { r: Reserva; fechar: () => void; destaque?: string }) {
  const { mensagens, loja } = useDados();
  const avisar = useAviso();
  if (!loja) return null;
  const lista = [...mensagens].sort((a, b) => (a.titulo === destaque ? -1 : b.titulo === destaque ? 1 : a.ordem - b.ordem));
  const copiar = (t: string) => navigator.clipboard?.writeText(t).then(() => avisar('Mensagem copiada!'), () => avisar('Não deu para copiar', true));
  return (
    <Folha titulo={destaque ? 'Avisar o cliente?' : 'Escolha a mensagem'} fechar={fechar}>
      {!r.cliente_whatsapp && <div className="aviso">Essa reserva está sem WhatsApp. Você ainda pode copiar o texto.</div>}
      {lista.map((m) => {
        const texto = preencher(m.texto, r, loja);
        return (
          <div className="tpl" key={m.id}>
            <b>{m.titulo}</b>
            <p style={{ WebkitLineClamp: m.titulo === destaque ? 'unset' : 3 }}>{texto}</p>
            <div className="flex mt">
              {r.cliente_whatsapp && <a className="btn sm tang" href={linkWhatsApp(r.cliente_whatsapp, texto)} target="_blank" rel="noopener noreferrer" onClick={fechar}><Ic n="wa" />Enviar</a>}
              <button className="btn sm soft" onClick={() => copiar(texto)}><Ic n="copy" />Copiar</button>
            </div>
          </div>
        );
      })}
      <Link className="link sm" href="/mensagens">Editar mensagens prontas</Link>
    </Folha>
  );
}
