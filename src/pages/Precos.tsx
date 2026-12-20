import { useState, type FormEvent } from 'react';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, type Regra } from '../lib/supabase';
import { DIAS, DIAS_C, fData, lerNumero, moeda, r2 } from '../lib/formato';
import { Ilustracao } from '../components/Ilustracao';
import { Botao, Campo, Folha, Interruptor, useAviso, Vazio } from '../components/UI';
import { Ic } from '../components/Icones';

function descricao(rg: Regra) {
  const p: string[] = [];
  const d = rg.dias_semana;
  if (d.length) p.push(d.length === 2 && d.includes(0) && d.includes(6) ? 'fim de semana' : d.map((x) => DIAS[x].slice(0, 3)).join(', '));
  if (rg.inicio || rg.fim) p.push(rg.inicio && rg.fim ? (rg.inicio === rg.fim ? fData(rg.inicio) : `${fData(rg.inicio)} a ${fData(rg.fim)}`) : rg.inicio ? `a partir de ${fData(rg.inicio)}` : `até ${fData(rg.fim)}`);
  return p.join(' · ');
}

export function Precos() {
  const { regras } = useDados();
  const [aberto, setAberto] = useState<Regra | 'novo' | null>(null);
  return (
    <>
      <p className="muted b sm mb">Ajuste o preço automaticamente em dias da semana ou datas de alta procura. O ajuste vale para todos os brinquedos e combos.</p>
      <button className="btn sm tang mb" onClick={() => setAberto('novo')}><Ic n="plus" />Novo preço especial</button>
      {regras.length ? regras.map((rg) => (
        <button className="item" key={rg.id} onClick={() => setAberto(rg)}>
          <div className="datebox"><Ic n="tag" /></div>
          <div className="grow"><div className="nm ell">{rg.nome}</div><div className="meta ell">{descricao(rg)}</div></div>
          <div className="rt"><b style={{ color: rg.ajuste_pct >= 0 ? 'var(--tang)' : '#1d7a46' }}>{rg.ajuste_pct > 0 ? '+' : ''}{rg.ajuste_pct}%</b>{!rg.ativo && <span className="pill p-conc">desligado</span>}</div>
        </button>
      )) : <Vazio ilustracao={<Ilustracao c="toboga" />} titulo="Nenhum preço especial" texto="Ex.: “Fim de semana” com +20%, ou “Dia das Crianças” numa data específica." />}
      {aberto && <FolhaRegra rg={aberto === 'novo' ? null : aberto} fechar={() => setAberto(null)} />}
    </>
  );
}

function FolhaRegra({ rg, fechar }: { rg: Regra | null; fechar: () => void }) {
  const { loja, brinquedos, recarregar } = useDados();
  const avisar = useAviso();
  const [nome, setNome] = useState(rg?.nome ?? '');
  const [dias, setDias] = useState<number[]>(rg?.dias_semana ?? []);
  const [inicio, setInicio] = useState(rg?.inicio ?? '');
  const [fim, setFim] = useState(rg?.fim ?? '');
  const [ajuste, setAjuste] = useState(rg ? String(rg.ajuste_pct).replace('.', ',') : '');
  const [ativo, setAtivo] = useState(rg?.ativo ?? true);
  const [salvando, setSalvando] = useState(false);
  const pct = lerNumero(ajuste);
  const ex = brinquedos[0];

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return avisar('Dê um nome.', true);
    if (!dias.length && !inicio && !fim) return avisar('Escolha dias da semana ou um período.', true);
    if (inicio && fim && fim < inicio) return avisar('A data final precisa ser depois da inicial.', true);
    if (Number.isNaN(pct) || pct < -90 || pct > 300) return avisar('O ajuste vai de -90% a +300%.', true);
    if (!loja) return;
    setSalvando(true);
    const row = { nome: nome.trim(), dias_semana: [...dias].sort(), inicio: inicio || null, fim: fim || null, ajuste_pct: pct, ativo };
    const { error } = rg?.id ? await supabase.from('regras_preco').update(row).eq('id', rg.id) : await supabase.from('regras_preco').insert({ ...row, loja_id: loja.id });
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Preço especial salvo!');
    await recarregar(); fechar();
  }
  async function excluir() {
    if (!rg?.id || !confirm('Excluir este preço especial?')) return;
    const { error } = await supabase.from('regras_preco').delete().eq('id', rg.id);
    if (error) return avisar(mensagemErro(error), true);
    await recarregar(); fechar();
  }

  return (
    <Folha titulo={rg ? 'Editar preço especial' : 'Novo preço especial'} fechar={fechar}>
      <form onSubmit={salvar} noValidate>
        <div className="card">
          <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={50} placeholder="Ex.: Fim de semana" />
          <div className="f"><span className="lbl">Dias da semana</span>
            <div className="wd">{DIAS_C.map((d, i) => (
              <label key={i}><input type="checkbox" checked={dias.includes(i)} onChange={(e) => setDias((x) => e.target.checked ? [...x, i] : x.filter((y) => y !== i))} /><span title={DIAS[i]}>{d}</span></label>
            ))}</div>
            <span className="hint">Deixe sem marcar para valer em qualquer dia do período.</span></div>
          <div className="row2">
            <div className="f"><label htmlFor="pr_i">De (opcional)</label><input id="pr_i" className="in" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} /></div>
            <div className="f"><label htmlFor="pr_f">Até (opcional)</label><input id="pr_f" className="in" type="date" value={fim} onChange={(e) => setFim(e.target.value)} /></div>
          </div>
          <Campo rotulo="Ajuste no preço (%)" inputMode="numeric" value={ajuste} onChange={(e) => setAjuste(e.target.value)} placeholder="Ex.: 20 para aumentar, -10 para desconto"
            ajuda={ex && !Number.isNaN(pct) && pct ? `Exemplo: ${ex.nome} de ${moeda(ex.preco)} fica ${moeda(r2(ex.preco * (1 + pct / 100)))}.` : undefined} />
          <Interruptor titulo="Ligado" marcado={ativo} mudar={setAtivo} />
        </div>
        <div className="mfoot">
          {rg && <button type="button" className="btn danger" onClick={excluir} aria-label="Excluir"><Ic n="trash" /></button>}
          <Botao type="submit" carregando={salvando} className="btn tang grow">Salvar</Botao>
        </div>
      </form>
    </Folha>
  );
}
