import { useState } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, linkVitrine, type Reserva } from '../lib/supabase';
import { irPara } from '../lib/rota';
import { Ilustracao } from '../components/Ilustracao';
import { addDias, fDataL, hm, hojeISO, linkMapa, maiuscula, moeda, toMin } from '../lib/formato';
import { restante, resumoItens } from '../lib/regras';
import { CartaoReserva, FolhaMensagem, ordenar } from '../components/Reserva';
import { CartaoPlano } from '../components/CartaoPlano';
import { Ic } from '../components/Icones';
import { useAviso } from '../components/UI';

type Parada = { r: Reserva; tipo: 'entrega' | 'retirada'; hora: string };

export function Hoje() {
  const { loja, brinquedos, reservas, recarregar } = useDados();
  const avisar = useAviso();
  const [msg, setMsg] = useState<Reserva | null>(null);
  const [mexendo, setMexendo] = useState<string | null>(null);
  const hj = hojeISO();
  const amanha = addDias(hj, 1);
  const doDia = reservas.filter((r) => r.data === hj && r.status === 'confirmada');
  const pend = reservas.filter((r) => r.status === 'pre_reserva').sort(ordenar);
  const prox = reservas.filter((r) => r.data > hj && r.data <= addDias(hj, 7) && r.status === 'confirmada').sort(ordenar);
  const receber = doDia.reduce((s, r) => s + restante(r), 0);
  const h = new Date().getHours();
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const passos: [boolean, string, string][] = [
    [!!loja && loja.nome !== 'Minha locadora' && !!loja.whatsapp, 'Coloque o nome da locadora e seu WhatsApp', '/ajustes'],
    [brinquedos.length > 0, 'Cadastre seus brinquedos', '/brinquedos'],
    [!!loja?.pix_chave, 'Coloque sua chave Pix', '/ajustes'],
    [reservas.length > 0, 'Faça ou receba a primeira reserva', '/link'],
  ];

  const paradas: Parada[] = doDia
    .flatMap((r) => [{ r, tipo: 'entrega' as const, hora: r.hora_inicio }, { r, tipo: 'retirada' as const, hora: r.hora_fim }])
    .sort((a, b) => toMin(a.hora) - toMin(b.hora));
  const feitas = paradas.filter((p) => (p.tipo === 'entrega' ? p.r.entregue : p.r.retirado)).length;
  const proxima = paradas.find((p) => !(p.tipo === 'entrega' ? p.r.entregue : p.r.retirado));

  async function marcar(r: Reserva, campo: 'entregue' | 'retirado') {
    setMexendo(r.id + campo);
    const { error } = await supabase.from('reservas').update({ [campo]: !r[campo] }).eq('id', r.id);
    setMexendo(null);
    if (error) return avisar(mensagemErro(error), true);
    await recarregar();
    if (campo === 'retirado' && !r.retirado && restante(r) === 0 && confirm('Brinquedos retirados e tudo pago. Marcar esta reserva como concluída?')) {
      const { error: e2 } = await supabase.rpc('mudar_status_reserva', { p_id: r.id, p_status: 'concluida' });
      if (e2) avisar(mensagemErro(e2), true); else { avisar('Reserva concluída!'); recarregar(); }
    }
  }

  // Próximos dias agrupados por data
  const grupos = prox.reduce<Record<string, Reserva[]>>((g, r) => { (g[r.data] ||= []).push(r); return g; }, {});
  const rotuloDia = (d: string) => (d === amanha ? 'Amanhã' : maiuscula(fDataL(d)));

  return (
    <>
      <div className="hoje">
        <div className="hoje-principal">
        <section className="resumo h-resumo">
          <span className="resumo-bola" aria-hidden="true" />
          <p className="resumo-saud">{saud}! {maiuscula(fDataL(hj))}</p>
          <div className="resumo-nums">
            <div><b>{doDia.length}</b><span>{doDia.length === 1 ? 'festa hoje' : 'festas hoje'}</span></div>
            <Link href="/reservas"><b>{pend.length}</b><span>para confirmar</span></Link>
            <div><b>{receber ? moeda(receber).replace(',00', '') : 'R$ 0'}</b><span>a receber hoje</span></div>
          </div>
        </section>
          <nav className="atalhos h-atalhos" aria-label="Atalhos">
            {loja && <button type="button" className="atalho principal" onClick={() => navigator.clipboard?.writeText(linkVitrine(loja.slug)).then(() => avisar('Link copiado! Cole no WhatsApp ou na bio do Instagram.'), () => avisar('Não deu para copiar', true))}><Ic n="copy" /><span><b>Copiar link</b><small>Para os clientes reservarem</small></span></button>}
            <Link className="atalho" href="/brinquedos"><Ic n="brinquedos" /><span><b>Brinquedos</b><small>{brinquedos.length} {brinquedos.length === 1 ? 'cadastrado' : 'cadastrados'}</small></span></Link>
            <Link className="atalho" href="/mensagens"><Ic n="msg" /><span><b>Mensagens</b><small>Textos prontos</small></span></Link>
            <Link className="atalho" href="/agenda"><Ic n="agenda" /><span><b>Agenda</b><small>Ver o mês todo</small></span></Link>
          </nav>
        {pend.length > 0 && (
          <section className="secao h-pend">
            <div className="st"><h3>Pedidos para confirmar <span className="st-n">{pend.length}</span></h3>{pend.length > 3 && <Link className="link sm" href="/reservas">Ver todos</Link>}</div>
            <div className="tks">{pend.slice(0, 3).map((r) => <CartaoReserva key={r.id} r={r} />)}</div>
          </section>
        )}
        <section className="secao h-roteiro">
          <div className="st">
            <h3>Roteiro de hoje</h3>
            {paradas.length > 0 && <span className="st-prog">{feitas} de {paradas.length} feitas</span>}
          </div>
          {paradas.length ? (
            <ol className="roteiro">
              {paradas.map(({ r, tipo, hora }) => {
                const feito = tipo === 'entrega' ? r.entregue : r.retirado;
                const campo = tipo === 'entrega' ? 'entregue' : 'retirado';
                const falta = restante(r);
                const agora = proxima?.r.id === r.id && proxima.tipo === tipo;
                return (
                  <li key={r.id + tipo} className={`parada${feito ? ' feita' : ''}${agora ? ' agora' : ''}`}>
                    <div className="parada-hora"><b>{hm(hora)}</b><span className={`parada-tipo ${tipo}`}>{tipo === 'entrega' ? 'Levar' : 'Buscar'}</span></div>
                    <span className="parada-ponto" aria-hidden="true">{feito && <Ic n="check" />}</span>
                    <div className="parada-corpo">
                      <Link className="parada-info" href={`/reservas/${r.id}`}>
                        <b>{r.cliente_nome}</b>
                        <span>{resumoItens(r)}</span>
                        {r.endereco && <span className="parada-end"><Ic n="pin" />{r.endereco}</span>}
                      </Link>
                      {!feito && tipo === 'retirada' && falta > 0 && <p className="parada-cobrar">Receber {moeda(falta)} antes de sair</p>}
                      {!feito && tipo === 'entrega' && falta > 0 && <p className="parada-cobrar suave">Falta receber {moeda(falta)}</p>}
                      <div className="parada-acoes">
                        <button className={`btn sm${feito ? ' ghost' : agora ? ' tang' : ''}`} disabled={mexendo === r.id + campo} onClick={() => marcar(r, campo)}>
                          {feito ? <><Ic n="volta" />Desfazer</> : <><Ic n="check" />{tipo === 'entrega' ? 'Entreguei' : 'Retirei'}</>}
                        </button>
                        {r.endereco && <a className="btn-ic" href={linkMapa(r.endereco)} target="_blank" rel="noopener noreferrer" aria-label={`Abrir endereço de ${r.cliente_nome} no mapa`}><Ic n="pin" /></a>}
                        <button className="btn-ic" onClick={() => setMsg(r)} aria-label={`Mandar mensagem para ${r.cliente_nome}`}><Ic n="wa" /></button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="roteiro-vazio">
              <div className="rv-ill" aria-hidden="true"><Ilustracao c="inflavel" /></div>
              <div className="grow">
                <b>Nenhuma festa para entregar hoje</b>
                <p>Quando tiver festa confirmada, as entregas e retiradas aparecem aqui em ordem de horário, com endereço e botão do WhatsApp.</p>
                <div className="flex wrap" style={{ gap: 8 }}>
                  <button type="button" className="btn sm tang" onClick={() => irPara('/reservas/nova')}><Ic n="plus" />Nova reserva</button>
                  <Link className="btn sm soft" href="/agenda"><Ic n="agenda" />Ver agenda</Link>
                </div>
              </div>
            </div>
          )}
        </section>
        </div>
        <aside className="hoje-lado" aria-label="Seu plano e próximos dias">
          <div className="h-plano"><CartaoPlano /></div>
        {passos.some((p) => !p[0]) && (
          <section className="card ckl mb h-passos">
            <div className="flex between"><h4>Primeiros passos</h4><span className="st-prog">{passos.filter((p) => p[0]).length} de {passos.length}</span></div>
            <div className="uso-barra ckl-barra" role="progressbar" aria-valuemin={0} aria-valuemax={passos.length} aria-valuenow={passos.filter((p) => p[0]).length} aria-label="Primeiros passos feitos"><span style={{ width: `${(passos.filter((p) => p[0]).length / passos.length) * 100}%` }} /></div>
            {passos.map(([ok, t, href]) => (
              <Link key={t} className={`it${ok ? ' done' : ''}`} href={href}>
                <span className="ok">{ok ? <Ic n="check" /> : null}</span><span className="grow">{t}</span>{!ok && <Ic n="chevR" />}
              </Link>
            ))}
          </section>
        )}
        <section className="secao h-prox">
          <div className="st"><h3>Próximos 7 dias</h3><Link className="link sm" href="/agenda">Ver agenda</Link></div>
          {prox.length ? Object.entries(grupos).map(([d, lista]) => (
            <div key={d} className="dia-grupo">
              <h4 className="dia-titulo">{rotuloDia(d)}</h4>
              <div className="tks">{lista.map((r) => <CartaoReserva key={r.id} r={r} semData />)}</div>
            </div>
          )) : (
            <div className="vazio-linha"><Ic n="link" /><span>Nada marcado para a próxima semana. <Link className="link" href="/link">Mande seu link de reservas</Link> para os clientes.</span></div>
          )}
        </section>
        </aside>
      </div>

      {msg && <FolhaMensagem r={msg} fechar={() => setMsg(null)} />}
    </>
  );
}
