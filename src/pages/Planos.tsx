import { useEffect, useRef, useState } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { fData } from '../lib/formato';
import { LIMITE, NOME_PLANO, PRECO, STRIPE, linkPagamento, precoTexto, useUsoPlano } from '../lib/planos';
import { param } from '../lib/rota';
import { Ic } from '../components/Icones';

function Barra({ rotulo, usado, limite }: { rotulo: string; usado: number; limite: number }) {
  const pct = Math.min(100, Math.round((usado / limite) * 100));
  const cheio = usado >= limite;
  return (
    <div className="uso">
      <div className="flex between"><span className="b sm">{rotulo}</span><span className={`b sm${cheio ? ' uso-cheio' : ''}`}>{usado} de {limite}</span></div>
      <div className="uso-barra" role="progressbar" aria-valuemin={0} aria-valuemax={limite} aria-valuenow={usado} aria-label={rotulo}>
        <span style={{ width: `${pct}%` }} className={cheio ? 'cheio' : ''} />
      </div>
    </div>
  );
}

export function Planos() {
  const { loja, email, recarregar: recarregarDados } = useDados();
  const { uso, recarregar } = useUsoPlano();
  const voltouDoPagamento = param('pago') === '1';
  const [esperando, setEsperando] = useState(voltouDoPagamento);
  const tentativas = useRef(0);

  // Depois do pagamento, a Stripe avisa o servidor em alguns segundos. Confere até liberar.
  useEffect(() => {
    if (!esperando) return;
    const t = setInterval(async () => {
      tentativas.current++;
      const u = await recarregar();
      if (u?.sem_limite || tentativas.current >= 20) {
        clearInterval(t);
        setEsperando(false);
        if (u?.sem_limite) recarregarDados();
      }
    }, 3000);
    return () => clearInterval(t);
  }, [esperando, recarregar, recarregarDados]);

  if (!loja) return null;
  const pago = uso?.sem_limite;
  const ehMensal = uso?.plano === 'mensal';

  return (
    <>
      {voltouDoPagamento && (
        <div className={`card plano-aviso${pago ? ' ok' : ''}`} role="status">
          {pago ? <><Ic n="check" /><span><b>Pagamento confirmado.</b> Seu plano {NOME_PLANO[uso!.plano]} já está ativo. Obrigado!</span></>
            : esperando ? <><Ic n="clock" /><span><b>Confirmando seu pagamento…</b> Isso leva alguns segundos.</span></>
            : <><Ic n="clock" /><span><b>Ainda não recebemos a confirmação.</b> Se você pagou, aguarde alguns minutos e abra esta tela de novo. Se precisar, fale com o suporte.</span></>}
        </div>
      )}

      <section className="card">
        <div className="flex between wrap">
          <div>
            <div className="xs muted b">Seu plano</div>
            <h3 className="plano-nome">{uso ? NOME_PLANO[uso.plano] : '…'}</h3>
          </div>
          {ehMensal && uso?.plano_ate && <span className="pill p-ok">Renova até {fData(uso.plano_ate)}</span>}
          {uso?.plano === 'vitalicio' && <span className="pill p-ok">Sem mensalidade</span>}
        </div>
        {uso && !uso.sem_limite && (
          <div className="mt">
            <Barra rotulo="Brinquedos cadastrados" usado={uso.brinquedos} limite={uso.limite_brinquedos} />
            <Barra rotulo="Reservas este mês" usado={uso.reservas_mes} limite={uso.limite_reservas} />
            {uso.reservas_mes >= uso.limite_reservas && (
              <p className="hint mt">Seu link de reservas continua no ar: os novos pedidos chegam pelo seu WhatsApp até o mês virar ou você assinar.</p>
            )}
          </div>
        )}
        {pago && <p className="muted b sm mt">Brinquedos e reservas sem limite.</p>}
        {ehMensal && uso?.assinatura && (
          <a className="btn ghost block mt" href={STRIPE.portal} target="_blank" rel="noopener noreferrer">Gerenciar ou cancelar assinatura</a>
        )}
      </section>

      {!pago && (
        <>
          <h3 className="mt2 mb">Escolha seu plano</h3>
          <div className="planos">
            <article className="plano">
              <h4>Mensal</h4>
              <div className="preco">{precoTexto(PRECO.mensal)}<span>/mês</span></div>
              <ul>
                <li><Ic n="check" />Brinquedos sem limite</li>
                <li><Ic n="check" />Reservas sem limite</li>
                <li><Ic n="check" />Cancele quando quiser</li>
              </ul>
              <a className="btn block" href={linkPagamento('mensal', loja.id, email)} rel="noopener noreferrer">Assinar o Mensal</a>
            </article>
            <article className="plano destaque">
              <span className="selo-plano">Melhor custo</span>
              <h4>Vitalício</h4>
              <div className="preco">{precoTexto(PRECO.vitalicio)}<span>uma vez só</span></div>
              <ul>
                <li><Ic n="check" />Tudo do Mensal</li>
                <li><Ic n="check" />Sem mensalidade, para sempre</li>
                <li><Ic n="check" />Custa menos que 10 meses do Mensal</li>
              </ul>
              <a className="btn tang block" href={linkPagamento('vitalicio', loja.id, email)} rel="noopener noreferrer">Comprar o Vitalício</a>
            </article>
          </div>
          <p className="hint mt">
            Grátis continua para sempre com até {LIMITE.brinquedos} brinquedos e {LIMITE.reservas} reservas por mês.
            Pagamento seguro pela Stripe. Você pode desistir em até 7 dias e receber 100% de volta. <Link className="link" href="/reembolso">Política de reembolso</Link>
          </p>
        </>
      )}
    </>
  );
}
