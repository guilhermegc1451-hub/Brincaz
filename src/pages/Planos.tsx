import { useEffect, useRef, useState } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { fData } from '../lib/formato';
import { ITENS_PLANO, LIMITE, PRECO, STRIPE, linkPagamento, nomePlano, precoTexto, useUsoPlano } from '../lib/planos';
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
          {pago ? <><Ic n="check" /><span><b>Pagamento confirmado.</b> Seu plano {nomePlano(uso!)} já está ativo. Obrigado!</span></>
            : esperando ? <><Ic n="clock" /><span><b>Confirmando seu pagamento…</b> Isso leva alguns segundos.</span></>
            : <><Ic n="clock" /><span><b>Ainda não recebemos a confirmação.</b> Se você pagou, aguarde alguns minutos e abra esta tela de novo. Se precisar, fale com o suporte.</span></>}
        </div>
      )}

      <section className="card">
        <div className="flex between wrap">
          <div>
            <div className="xs muted b">Seu plano</div>
            <h3 className="plano-nome">{uso ? nomePlano(uso) : '…'}</h3>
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
        {pago && uso?.completo && <p className="muted b sm mt">Brinquedos e reservas sem limite.</p>}
        {pago && uso && !uso.completo && <>
          <div className="mt"><Barra rotulo="Brinquedos cadastrados" usado={uso.brinquedos} limite={uso.limite_brinquedos} /></div>
          <p className="muted b sm mt">Reservas sem limite. No Completo, por {precoTexto(PRECO.mensal)}/mês, você tem brinquedos sem limite, equipe e gastos do mês.</p>
          <a className="btn tang block mt" href={STRIPE.portal} target="_blank" rel="noopener noreferrer">Mudar para o Completo</a>
          <p className="hint mt">Entre com o e-mail da assinatura e escolha “Atualizar assinatura”. Você paga só a diferença dos dias que faltam.</p>
        </>}
        {ehMensal && uso?.assinatura && (
          <a className="btn ghost block mt" href={STRIPE.portal} target="_blank" rel="noopener noreferrer">Gerenciar ou cancelar assinatura</a>
        )}
      </section>

      {!pago && (
        <>
          <h3 className="mt2 mb">Escolha seu plano</h3>
          <div className="planos">
            {([['essencial', 'Essencial', '/mês', 'Assinar o Essencial'], ['mensal', 'Completo', '/mês', 'Assinar o Completo'], ['vitalicio', 'Vitalício', 'uma vez só', 'Comprar o Vitalício']] as const).map(([k, nome, per, acao]) => (
              <article key={k} className={`plano${k === 'mensal' ? ' destaque' : ''}`}>
                <h4>{nome}</h4>
                <div className="preco">{precoTexto(PRECO[k])}<span>{per}</span></div>
                <ul>{ITENS_PLANO[k].map((i) => <li key={i}><Ic n="check" />{i}</li>)}</ul>
                <a className={`btn block${k === 'mensal' ? ' tang' : ''}`} href={linkPagamento(k, loja.id, email)} rel="noopener noreferrer">{acao}</a>
              </article>
            ))}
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
