import { Link } from '../App';
import { useUsoPlano } from '../lib/planos';
import { Ic } from './Icones';

/** Aviso do plano Grátis na tela Hoje: mostra o uso e leva para os planos. */
export function CartaoPlano() {
  const { uso } = useUsoPlano();
  if (!uso || uso.sem_limite || uso.plano === 'bloqueado') return null;
  const cheioR = uso.reservas_mes >= uso.limite_reservas;
  const cheioB = uso.brinquedos >= uso.limite_brinquedos;
  const perto = cheioR || cheioB || uso.reservas_mes >= uso.limite_reservas - 2;
  return (
    <div className={`card plano-cartao mb${perto ? ' perto' : ''}`}>
      <div className="grow">
        <b>{cheioR ? 'Você chegou ao limite de reservas do mês' : cheioB ? 'Você chegou ao limite de brinquedos' : 'Plano Grátis'}</b>
        <div className="plano-linhas">
          <div><span>Reservas este mês</span><span>{uso.reservas_mes} de {uso.limite_reservas}</span><i><em style={{ width: `${Math.min(100, (uso.reservas_mes / uso.limite_reservas) * 100)}%` }} className={cheioR ? 'cheio' : ''} /></i></div>
          <div><span>Brinquedos</span><span>{uso.brinquedos} de {uso.limite_brinquedos}</span><i><em style={{ width: `${Math.min(100, (uso.brinquedos / uso.limite_brinquedos) * 100)}%` }} className={cheioB ? 'cheio' : ''} /></i></div>
        </div>
        {cheioR && <span className="plano-aviso-txt">Os novos pedidos do link chegam pelo seu WhatsApp.</span>}
      </div>
      <Link className="btn sm tang" href="/planos"><Ic n="star" />Ver planos</Link>
    </div>
  );
}
