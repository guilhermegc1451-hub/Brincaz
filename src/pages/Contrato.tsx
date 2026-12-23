import { Link } from '../App';
import { useDados } from '../lib/dados';
import { Recibo, Termo, useReservaPublica } from '../components/Termo';
import { Ic } from '../components/Icones';

export function Contrato({ id, recibo }: { id: string; recibo?: boolean }) {
  const { reservas } = useDados();
  const r = reservas.find((x) => x.id === id);
  const d = useReservaPublica(r, r);
  if (!r) return <div className="empty"><h4>Reserva não encontrada</h4><Link className="btn" href="/reservas">Ver reservas</Link></div>;
  if (!d) return <div className="esqueleto" />;
  return (
    <>
      <div className="flex wrap mb no-print">
        <button className="btn tang" onClick={() => window.print()}><Ic n="doc" />Imprimir ou salvar em PDF</button>
        {!recibo && !d.assinado && <span className="hint">Para o cliente assinar no celular, volte e mande a página da reserva.</span>}
      </div>
      {recibo ? <Recibo d={d} /> : <Termo d={d} telefoneCliente={r.cliente_whatsapp} />}
    </>
  );
}
