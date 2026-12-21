import { Link } from '../App';
import { Folha, useAviso } from './UI';
import { Ic } from './Icones';
import { useDados } from '../lib/dados';
import { preencher } from '../lib/mensagens';
import { dt, hm, hojeISO, linkWhatsApp, MES_C, moeda } from '../lib/formato';
import { ATIVAS, restante, resumoItens } from '../lib/regras';
import type { Reserva } from '../lib/supabase';

export const horario = (r: Pick<Reserva, 'hora_inicio' | 'hora_fim'>) => `${hm(r.hora_inicio)} às ${hm(r.hora_fim)}`;
export const ordenar = (a: Reserva, b: Reserva) => (a.data + hm(a.hora_inicio)).localeCompare(b.data + hm(b.hora_inicio));

const ROTULO_STATUS: Record<Reserva['status'], string> = { pre_reserva: 'Para confirmar', confirmada: 'Confirmada', concluida: 'Concluída', cancelada: 'Cancelada' };

export function CartaoReserva({ r, semData }: { r: Reserva; semData?: boolean }) {
  const d = dt(r.data);
  const falta = restante(r);
  const hoje = r.data === hojeISO();
  return (
    <Link className={`tk tk-${r.status}`} href={`/reservas/${r.id}`}>
      {!semData && <div className={`tk-dia${hoje ? ' hj' : ''}`}><b>{d.getDate()}</b><span>{hoje ? 'hoje' : MES_C[d.getMonth()]}</span></div>}
      <div className="tk-corpo">
        <div className="tk-linha1"><span className="tk-nome">{r.cliente_nome}</span><span className="tk-valor">{moeda(r.total)}</span></div>
        <div className="tk-hora"><Ic n="clock" />{horario(r)}{r.origem === 'link' && r.status === 'pre_reserva' && <span className="tk-link">pelo link</span>}</div>
        <div className="tk-itens">{resumoItens(r)}</div>
        <div className="tk-pe">
          <span className="tk-status">{ROTULO_STATUS[r.status]}</span>
          {ATIVAS.includes(r.status) && (falta > 0 ? <span className="tk-falta">falta {moeda(falta)}</span> : <span className="tk-pago"><Ic n="check" />pago</span>)}
        </div>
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
