import { Link } from '../App';
import { useDados } from '../lib/dados';
import { fData, fDataL, formatarTelefone, hojeISO, moeda } from '../lib/formato';
import { restante } from '../lib/regras';
import { horario } from '../components/Reserva';
import { Ic } from '../components/Icones';

export function Contrato({ id }: { id: string }) {
  const { loja, reservas } = useDados();
  const r = reservas.find((x) => x.id === id);
  if (!r || !loja) return <div className="empty"><h4>Reserva não encontrada</h4><Link className="btn" href="/reservas">Ver reservas</Link></div>;
  return (
    <>
      <div className="flex mb no-print"><button className="btn tang" onClick={() => window.print()}><Ic n="doc" />Imprimir ou salvar em PDF</button></div>
      <article className="contrato">
        <h1>Termo de locação de brinquedos</h1>
        <div>{loja.nome}{loja.cidade ? ` · ${loja.cidade}` : ''}{loja.whatsapp ? ` · WhatsApp ${formatarTelefone(loja.whatsapp)}` : ''}</div>
        <h2>Locatário</h2>
        <div><b>{r.cliente_nome}</b>{r.cliente_whatsapp ? ` · ${formatarTelefone(r.cliente_whatsapp)}` : ''}</div>
        <div>{r.endereco}</div>
        <h2>Evento</h2>
        <div>{fDataL(r.data)} ({fData(r.data)}), das {horario(r)}{r.tipo_evento ? ` · ${r.tipo_evento}` : ''}</div>
        <h2>Itens</h2>
        <table><tbody>
          {r.reserva_linhas.map((l, i) => <tr key={i}><td>{l.qtd}x {l.nome}</td><td>{moeda(l.subtotal)}</td></tr>)}
          {r.desconto_pix > 0 && <tr><td>Desconto Pix</td><td>− {moeda(r.desconto_pix)}</td></tr>}
          {r.desconto > 0 && <tr><td>Desconto</td><td>− {moeda(r.desconto)}</td></tr>}
          <tr><td><b>Total</b></td><td><b>{moeda(r.total)}</b></td></tr>
          <tr><td>Sinal {r.sinal_pago ? '(pago)' : ''}</td><td>{moeda(r.sinal)}</td></tr>
          <tr><td><b>Restante</b></td><td><b>{moeda(restante(r))}</b></td></tr>
        </tbody></table>
        <h2>Condições</h2>
        {(loja.contrato ?? '').split('\n').filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
        <div className="ass"><div>{loja.nome}<br />Locador</div><div>{r.cliente_nome}<br />Locatário</div></div>
        <p className="xs muted" style={{ marginTop: 30 }}>Gerado pelo BRINCAZ em {fData(hojeISO())}.</p>
      </article>
    </>
  );
}
