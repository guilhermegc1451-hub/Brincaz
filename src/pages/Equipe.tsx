import { useState, type FormEvent } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, type Pessoa } from '../lib/supabase';
import { addDias, dt, formatarTelefone, hm, hojeISO, iniciais, linkMapa, linkWhatsApp, MES_C, soDigitos, telefoneValido, DIAS } from '../lib/formato';
import { ATIVAS } from '../lib/regras';
import { ordenar } from '../components/Reserva';
import { escalados, planoPago, situacao, textoEscala } from '../lib/equipe';
import { Botao, Campo, Folha, useAviso, Vazio } from '../components/UI';
import { Ilustracao } from '../components/Ilustracao';
import { Ic } from '../components/Icones';

const rotuloDia = (iso: string, hoje: string) => {
  if (iso === hoje) return 'Hoje';
  if (iso === addDias(hoje, 1)) return 'Amanhã';
  const d = dt(iso);
  return `${DIAS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MES_C[d.getMonth()]}`;
};

export function Equipe() {
  const { loja, equipe, folgas, escala, reservas, recarregar } = useDados();
  const avisar = useAviso();
  const hoje = hojeISO();
  const [dia, setDia] = useState(hoje);
  const [editando, setEditando] = useState<Pessoa | 'nova' | null>(null);
  const [ocupado, setOcupado] = useState('');

  if (!planoPago(loja?.plano, loja?.plano_ate)) {
    return (
      <Vazio ilustracao={<Ilustracao c="toboga" />} titulo="Organize quem vai em cada festa"
        texto="Cadastre sua equipe, marque as folgas e escale cada pessoa nas entregas. O BRINCAZ avisa quando alguém já está em outra festa no mesmo horário. Disponível nos planos Mensal e Vitalício."
        acao={<Link className="btn tang" href="/planos"><Ic n="star" />Ver planos</Link>} />
    );
  }

  const ativos = equipe.filter((p) => p.ativo);
  const festas = reservas.filter((r) => r.data === dia && ATIVAS.includes(r.status)).sort(ordenar);
  const dias = Array.from({ length: 14 }, (_, i) => addDias(hoje, i));
  const intervalo = loja?.intervalo_min ?? 0;

  async function folga(p: Pessoa, dar: boolean) {
    setOcupado(p.id);
    const { error } = dar
      ? await supabase.from('equipe_folgas').insert({ equipe_id: p.id, loja_id: loja!.id, data: dia })
      : await supabase.from('equipe_folgas').delete().eq('equipe_id', p.id).eq('data', dia);
    setOcupado('');
    if (error) return avisar(mensagemErro(error), true);
    await recarregar();
  }

  return (
    <div className="eq">
      <div className="chips" role="tablist" aria-label="Escolher o dia">
        {dias.map((d) => {
          const n = reservas.filter((r) => r.data === d && ATIVAS.includes(r.status)).length;
          return <button key={d} role="tab" aria-selected={d === dia} className={`chip${d === dia ? ' on' : ''}`} onClick={() => setDia(d)}>{rotuloDia(d, hoje)}{n > 0 && <span className="n">{n}</span>}</button>;
        })}
      </div>

      <div className="eq-grade">
        <section>
          <div className="st"><h3>Festas do dia</h3></div>
          {festas.length ? festas.map((r) => {
            const quem = escalados(r, equipe, escala);
            return (
              <div className="eq-festa" key={r.id}>
                <Link className="eq-festa-topo" href={`/reservas/${r.id}`}>
                  <span className="eq-hora">{hm(r.hora_inicio)}<small>{hm(r.hora_fim)}</small></span>
                  <span className="grow"><b className="ell">{r.cliente_nome}</b><span className="ell">{r.endereco ?? 'Sem endereço'}</span></span>
                  <Ic n="chevR" />
                </Link>
                <div className="eq-festa-pe">
                  {quem.length
                    ? <span className="eq-nomes">{quem.map((p) => <span key={p.id} className="eq-tag">{p.nome}</span>)}</span>
                    : <span className="eq-falta">Ninguém escalado</span>}
                  {r.endereco && <a className="btn-ic" href={linkMapa(r.endereco)} target="_blank" rel="noopener noreferrer" aria-label={`Abrir endereço de ${r.cliente_nome} no mapa`}><Ic n="pin" /></a>}
                </div>
              </div>
            );
          }) : <p className="eq-vazio">Nenhuma festa nesse dia.</p>}
        </section>

        <section>
          <div className="st"><h3>Equipe no dia</h3><button className="btn sm soft" onClick={() => setEditando('nova')}><Ic n="plus" />Adicionar</button></div>
          {ativos.length ? ativos.map((p) => {
            const minhas = festas.filter((r) => escala.some((e) => e.reserva_id === r.id && e.equipe_id === p.id));
            const deFolga = folgas.some((f) => f.equipe_id === p.id && f.data === dia);
            const choque = minhas.some((r) => situacao(p, r, reservas, escala, folgas, intervalo).tipo === 'ocupado');
            const [txt, cls] = deFolga ? ['De folga', 'folga'] : choque ? ['Horário cruzado', 'choque'] : minhas.length ? [`${minhas.length} festa${minhas.length > 1 ? 's' : ''}`, 'ocupado'] : ['Livre', 'livre'];
            return (
              <div className="eq-pessoa" key={p.id}>
                <button className="eq-pessoa-info" onClick={() => setEditando(p)} aria-label={`Editar ${p.nome}`}>
                  <span className="eq-av">{iniciais(p.nome)}</span>
                  <span className="grow"><b className="ell">{p.nome}</b><span className="ell">{p.funcao || formatarTelefone(p.whatsapp) || 'Sem função'}</span></span>
                  <span className={`eq-st ${cls}`}>{txt}</span>
                </button>
                <div className="eq-pessoa-acoes">
                  <button className="btn sm ghost" disabled={ocupado === p.id} onClick={() => folga(p, !deFolga)}>{deFolga ? 'Tirar folga' : 'Dar folga'}</button>
                  {minhas.length > 0 && p.whatsapp && !deFolga && <a className="btn sm soft" href={linkWhatsApp(p.whatsapp, textoEscala(p, dia, minhas))} target="_blank" rel="noopener noreferrer"><Ic n="wa" />Mandar escala</a>}
                </div>
              </div>
            );
          }) : <Vazio ilustracao={<Ilustracao c="cama" />} titulo="Cadastre sua equipe" texto="Adicione quem monta e entrega os brinquedos. Depois escale cada pessoa dentro da reserva." acao={<button className="btn tang" onClick={() => setEditando('nova')}><Ic n="plus" />Adicionar pessoa</button>} />}
          {equipe.some((p) => !p.ativo) && <p className="eq-vazio">Fora da equipe: {equipe.filter((p) => !p.ativo).map((p) => <button key={p.id} className="eq-link" onClick={() => setEditando(p)}>{p.nome}</button>)}</p>}
        </section>
      </div>
      {editando && <FolhaPessoa p={editando === 'nova' ? null : editando} fechar={() => setEditando(null)} />}
    </div>
  );
}

function FolhaPessoa({ p, fechar }: { p: Pessoa | null; fechar: () => void }) {
  const { loja, recarregar } = useDados();
  const avisar = useAviso();
  const [nome, setNome] = useState(p?.nome ?? '');
  const [whats, setWhats] = useState(formatarTelefone(p?.whatsapp));
  const [funcao, setFuncao] = useState(p?.funcao ?? '');
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (nome.trim().length < 2) return avisar('Digite o nome.', true);
    if (whats && !telefoneValido(whats)) return avisar('Confira o WhatsApp: precisa ter DDD e número.', true);
    setSalvando(true);
    const row = { nome: nome.trim(), whatsapp: soDigitos(whats) || null, funcao: funcao.trim() || null };
    const { error } = p ? await supabase.from('equipe').update(row).eq('id', p.id) : await supabase.from('equipe').insert({ ...row, loja_id: loja!.id });
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar(p ? 'Salvo!' : 'Pessoa adicionada!'); await recarregar(); fechar();
  }
  async function ativo(v: boolean) {
    const { error } = await supabase.from('equipe').update({ ativo: v }).eq('id', p!.id);
    if (error) return avisar(mensagemErro(error), true);
    avisar(v ? 'De volta à equipe.' : 'Tirado da equipe. As festas antigas continuam com o nome.'); await recarregar(); fechar();
  }
  async function excluir() {
    if (!confirm(`Excluir ${p!.nome}? Ele sai também das festas em que estava escalado.`)) return;
    const { error } = await supabase.from('equipe').delete().eq('id', p!.id);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Excluído.'); await recarregar(); fechar();
  }
  return (
    <Folha titulo={p ? p.nome : 'Adicionar pessoa'} fechar={fechar}>
      <form onSubmit={salvar} noValidate>
        <div className="card">
          <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} autoComplete="off" />
          <Campo rotulo="WhatsApp" ajuda="Para mandar a escala do dia" type="tel" inputMode="tel" value={whats} onChange={(e) => setWhats(e.target.value)} maxLength={20} />
          <Campo rotulo="Função (opcional)" placeholder="Ex.: Montador, Motorista" value={funcao} onChange={(e) => setFuncao(e.target.value)} maxLength={30} />
        </div>
        <Botao type="submit" carregando={salvando} className="btn tang block mt">{p ? 'Salvar' : 'Adicionar'}</Botao>
        {p && <div className="acts-g mt">
          <button type="button" className="btn soft" onClick={() => ativo(!p.ativo)}>{p.ativo ? 'Tirar da equipe' : 'Voltar para a equipe'}</button>
          <button type="button" className="btn danger" onClick={excluir}><Ic n="trash" />Excluir</button>
        </div>}
      </form>
    </Folha>
  );
}
