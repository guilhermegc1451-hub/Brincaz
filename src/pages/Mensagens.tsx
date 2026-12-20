import { useRef, useState, type FormEvent } from 'react';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, type Mensagem } from '../lib/supabase';
import { MENSAGENS_PADRAO, VARIAVEIS } from '../lib/mensagens';
import { Botao, Campo, Folha, useAviso } from '../components/UI';
import { Ic } from '../components/Icones';

export function Mensagens() {
  const { loja, mensagens, recarregar } = useDados();
  const avisar = useAviso();
  const [aberto, setAberto] = useState<Mensagem | 'nova' | null>(null);

  async function restaurar() {
    const faltam = MENSAGENS_PADRAO.filter((p) => !mensagens.some((m) => m.titulo === p.titulo));
    if (!faltam.length) return avisar('Todas as mensagens padrão já estão aqui.');
    if (!loja) return;
    const { error } = await supabase.from('mensagens').insert(faltam.map((m) => ({ ...m, loja_id: loja.id })));
    if (error) return avisar(mensagemErro(error), true);
    avisar(`${faltam.length} mensagem(ns) restaurada(s).`); recarregar();
  }

  return (
    <>
      <p className="muted b sm mb">Use os campos entre chaves, como {'{cliente}'} e {'{data}'}. Eles são trocados pelos dados da reserva na hora de enviar.</p>
      <div className="flex mb wrap">
        <button className="btn sm tang" onClick={() => setAberto('nova')}><Ic n="plus" />Nova mensagem</button>
        <button className="btn sm ghost" onClick={restaurar}>Restaurar padrões</button>
      </div>
      {mensagens.length ? mensagens.map((m) => (
        <button className="tpl" key={m.id} onClick={() => setAberto(m)} style={{ width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', display: 'block' }}>
          <div className="flex between"><b>{m.titulo}</b><Ic n="edit" /></div><p>{m.texto}</p>
        </button>
      )) : <div className="card muted">Nenhuma mensagem ainda.</div>}
      {aberto && <FolhaMensagemEditar m={aberto === 'nova' ? null : aberto} fechar={() => setAberto(null)} />}
    </>
  );
}

function FolhaMensagemEditar({ m, fechar }: { m: Mensagem | null; fechar: () => void }) {
  const { loja, mensagens, recarregar } = useDados();
  const avisar = useAviso();
  const [titulo, setTitulo] = useState(m?.titulo ?? '');
  const [texto, setTexto] = useState(m?.texto ?? '');
  const [salvando, setSalvando] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);

  function inserir(v: string) {
    const t = area.current; if (!t) return;
    const s = t.selectionStart ?? texto.length, e = t.selectionEnd ?? s;
    const novo = texto.slice(0, s) + v + texto.slice(e);
    setTexto(novo);
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(s + v.length, s + v.length); });
  }
  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim() || !texto.trim()) return avisar('Preencha nome e texto.', true);
    if (!loja) return;
    setSalvando(true);
    const row = { titulo: titulo.trim(), texto };
    const { error } = m ? await supabase.from('mensagens').update(row).eq('id', m.id) : await supabase.from('mensagens').insert({ ...row, loja_id: loja.id, ordem: Math.min(999, 50 + mensagens.length) });
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Mensagem salva!'); await recarregar(); fechar();
  }
  async function excluir() {
    if (!m || !confirm('Excluir esta mensagem?')) return;
    const { error } = await supabase.from('mensagens').delete().eq('id', m.id);
    if (error) return avisar(mensagemErro(error), true);
    await recarregar(); fechar();
  }
  return (
    <Folha titulo={m ? 'Editar mensagem' : 'Nova mensagem'} fechar={fechar}>
      <form onSubmit={salvar} noValidate>
        <div className="card">
          <Campo rotulo="Nome da mensagem" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={60} placeholder="Ex.: Lembrete da véspera" />
          <div className="f" style={{ margin: 0 }}><label htmlFor="mf_x">Texto</label>
            <textarea id="mf_x" ref={area} className="in" maxLength={2000} style={{ minHeight: 200 }} value={texto} onChange={(e) => setTexto(e.target.value)} />
            <div className="vars">{VARIAVEIS.map((x) => <button type="button" key={x} onClick={() => inserir(`{${x}}`)}>{`{${x}}`}</button>)}</div></div>
        </div>
        <div className="mfoot">
          {m && <button type="button" className="btn danger" onClick={excluir} aria-label="Excluir mensagem"><Ic n="trash" /></button>}
          <Botao type="submit" carregando={salvando} className="btn tang grow">Salvar</Botao>
        </div>
      </form>
    </Folha>
  );
}
