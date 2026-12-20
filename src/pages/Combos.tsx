import { useState, type FormEvent } from 'react';
import { Link } from '../App';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, type Combo } from '../lib/supabase';
import { lerNumero, moeda } from '../lib/formato';
import { FotoBrinquedo, Ilustracao } from '../components/Ilustracao';
import { Botao, Campo, Contador, Folha, Interruptor, useAviso, Vazio } from '../components/UI';
import { Ic } from '../components/Icones';

export function Combos() {
  const { combos, brinquedos } = useDados();
  const [aberto, setAberto] = useState<Combo | 'novo' | null>(null);
  const nomeB = (id: string) => brinquedos.find((b) => b.id === id)?.nome ?? '?';
  return (
    <>
      <p className="muted b sm mb">Junte brinquedos num pacote com preço especial. Ao reservar um combo, todos os brinquedos dele ficam ocupados na agenda.</p>
      {brinquedos.length ? <button className="btn sm tang mb" onClick={() => setAberto('novo')}><Ic n="plus" />Novo combo</button>
        : <p className="mb"><Link className="link" href="/brinquedos">Cadastre brinquedos</Link> antes de montar um combo.</p>}
      {combos.length ? combos.map((c) => (
        <button className="item" key={c.id} onClick={() => setAberto(c)}>
          <div className="datebox"><Ic n="combo" /></div>
          <div className="grow"><div className="nm ell">{c.nome}</div><div className="meta ell">{c.combo_itens.map((it) => `${it.qtd}x ${nomeB(it.brinquedo_id)}`).join(', ')}</div></div>
          <div className="rt"><b>{moeda(c.preco)}</b>{c.ativo === false && <span className="pill p-conc">escondido</span>}</div>
        </button>
      )) : <Vazio ilustracao={<Ilustracao c="outro" />} titulo="Nenhum combo ainda" texto="Ex.: “Festa completa” com pula-pula + piscina de bolinhas." />}
      {aberto && <FolhaCombo c={aberto === 'novo' ? null : aberto} fechar={() => setAberto(null)} />}
    </>
  );
}

function FolhaCombo({ c, fechar }: { c: Combo | null; fechar: () => void }) {
  const { loja, brinquedos, recarregar } = useDados();
  const avisar = useAviso();
  const [nome, setNome] = useState(c?.nome ?? '');
  const [preco, setPreco] = useState(c ? String(c.preco).replace('.', ',') : '');
  const [descricao, setDescricao] = useState(c?.descricao ?? '');
  const [ativo, setAtivo] = useState(c?.ativo !== false);
  const [itens, setItens] = useState<Record<string, number>>(() => Object.fromEntries((c?.combo_itens ?? []).map((i) => [i.brinquedo_id, i.qtd])));
  const [salvando, setSalvando] = useState(false);
  const soma = brinquedos.reduce((s, b) => s + b.preco * (itens[b.id] || 0), 0);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const p = lerNumero(preco);
    const lista = Object.entries(itens).filter(([, q]) => q > 0);
    if (!nome.trim()) return avisar('Dê um nome ao combo.', true);
    if (!lista.length) return avisar('Escolha pelo menos um brinquedo.', true);
    if (Number.isNaN(p) || p < 0) return avisar('Digite um preço válido.', true);
    if (!loja) return;
    setSalvando(true);
    try {
      const row = { nome: nome.trim(), preco: p, descricao: descricao.trim() || null, ativo };
      let id = c?.id;
      if (c) { const { error } = await supabase.from('combos').update(row).eq('id', c.id); if (error) throw error; }
      else { const { data, error } = await supabase.from('combos').insert({ ...row, loja_id: loja.id }).select('id').single(); if (error) throw error; id = data.id; }
      const { error: e1 } = await supabase.from('combo_itens').delete().eq('combo_id', id!);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('combo_itens').insert(lista.map(([bid, q]) => ({ combo_id: id, loja_id: loja.id, brinquedo_id: bid, qtd: q })));
      if (e2) throw e2;
      avisar('Combo salvo!');
      await recarregar();
      fechar();
    } catch (err) { avisar(mensagemErro(err), true); } finally { setSalvando(false); }
  }
  async function excluir() {
    if (!c || !confirm('Excluir este combo?')) return;
    const { error } = await supabase.from('combos').delete().eq('id', c.id);
    if (error) return avisar(mensagemErro(error), true);
    await recarregar(); fechar();
  }

  return (
    <Folha titulo={c ? 'Editar combo' : 'Novo combo'} fechar={fechar}>
      <form onSubmit={salvar} noValidate>
        <div className="card">
          <Campo rotulo="Nome do combo" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} placeholder="Ex.: Festa completa" />
          <div className="lbl" style={{ marginBottom: 4 }}>Brinquedos do combo</div>
          {brinquedos.map((b) => (
            <div className="linha" key={b.id}>
              <div className="ph"><FotoBrinquedo b={b} /></div>
              <div className="grow"><div className="b ell">{b.nome}</div><div className="xs muted b">{moeda(b.preco)} avulso</div></div>
              <Contador rotulo={b.nome} valor={itens[b.id] || 0} max={50} mudar={(v) => setItens((x) => ({ ...x, [b.id]: v }))} />
            </div>
          ))}
          <p className="hint mt">{soma ? `Somando avulso dá ${moeda(soma)}.` : 'Escolha os brinquedos do combo.'}</p>
          <div className="mt"><Campo rotulo="Preço do combo (R$)" inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="0,00" /></div>
          <Campo rotulo="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={200} />
          <Interruptor titulo="Aparece no link de reservas" marcado={ativo} mudar={setAtivo} />
        </div>
        <div className="mfoot">
          {c && <button type="button" className="btn danger" onClick={excluir} aria-label="Excluir combo"><Ic n="trash" /></button>}
          <Botao type="submit" carregando={salvando} className="btn tang grow">Salvar combo</Botao>
        </div>
      </form>
    </Folha>
  );
}
