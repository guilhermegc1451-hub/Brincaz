import { useRef, useState } from 'react';
import { useDados } from '../lib/dados';
import { mensagemErro, supabase, urlFoto } from '../lib/supabase';
import { CORES_BOTAO, CORES_FUNDO, FORMAS, PADRAO, corValida, limparInstagram, varsAparencia, type FormaBotao } from '../lib/aparencia';
import { comprimirLogo } from '../lib/imagem';
import { Botao, useAviso } from './UI';
import { Ic } from './Icones';

function Cores({ id, rotulo, cores, valor, mudar }: { id: string; rotulo: string; cores: string[]; valor: string; mudar: (c: string) => void }) {
  return (
    <div className="f">
      <span className="lbl" id={id}>{rotulo}</span>
      <div className="cores" role="radiogroup" aria-labelledby={id}>
        {cores.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={valor.toLowerCase() === c.toLowerCase()} aria-label={`Cor ${c}`}
            className={`cor${valor.toLowerCase() === c.toLowerCase() ? ' on' : ''}`} style={{ background: c }} onClick={() => mudar(c)}>
            {valor.toLowerCase() === c.toLowerCase() && <Ic n="check" />}
          </button>
        ))}
        <label className={`cor cor-livre${cores.some((c) => c.toLowerCase() === valor.toLowerCase()) ? '' : ' on'}`} title="Escolher outra cor">
          <input type="color" value={valor} onChange={(e) => mudar(e.target.value.toUpperCase())} aria-label={`${rotulo}: escolher outra cor`} />
          <Ic n="plus" />
        </label>
      </div>
    </div>
  );
}

/** Logo, cores, botões e Instagram do link de reservas, com prévia. */
export function PersonalizarLink() {
  const { loja, recarregar } = useDados();
  const avisar = useAviso();
  const arquivo = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState<string | null>(loja?.logo_path ?? null);
  const [fundo, setFundo] = useState(loja?.cor_principal ?? PADRAO.cor_principal);
  const [botao, setBotao] = useState(loja?.cor_botao ?? PADRAO.cor_botao);
  const [forma, setForma] = useState<FormaBotao>(loja?.botao_forma ?? 'arredondado');
  const [texto, setTexto] = useState(loja?.texto_botao ?? '');
  const [insta, setInsta] = useState(loja?.instagram ?? '');
  const [enviandoLogo, setEnviandoLogo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  if (!loja) return null;
  const lojaId = loja.id;

  async function trocarLogo(f: File | undefined) {
    if (!f) return;
    setEnviandoLogo(true);
    try {
      const blob = await comprimirLogo(f);
      const novo = `${lojaId}/logo-${crypto.randomUUID()}.png`;
      const { error } = await supabase.storage.from('brinquedos').upload(novo, blob, { contentType: 'image/png', upsert: false });
      if (error) throw error;
      const antiga = logo;
      const { error: e2 } = await supabase.from('lojas').update({ logo_path: novo }).eq('id', lojaId);
      if (e2) { await supabase.storage.from('brinquedos').remove([novo]); throw e2; }
      if (antiga) await supabase.storage.from('brinquedos').remove([antiga]);
      setLogo(novo);
      avisar('Logo atualizada!');
      recarregar();
    } catch (e) {
      avisar(mensagemErro(e as Error), true);
    } finally {
      setEnviandoLogo(false);
      if (arquivo.current) arquivo.current.value = '';
    }
  }

  async function tirarLogo() {
    if (!logo || !confirm('Tirar a logo do seu link?')) return;
    const { error } = await supabase.from('lojas').update({ logo_path: null }).eq('id', lojaId);
    if (error) return avisar(mensagemErro(error), true);
    await supabase.storage.from('brinquedos').remove([logo]);
    setLogo(null);
    recarregar();
  }

  async function salvar() {
    if (!corValida(fundo) || !corValida(botao)) return avisar('Escolha as cores de novo.', true);
    const t = texto.trim();
    if (t && t.length < 2) return avisar('O texto do botão precisa de pelo menos 2 letras.', true);
    setSalvando(true);
    const { error } = await supabase.from('lojas').update({
      cor_principal: fundo.toUpperCase(), cor_botao: botao.toUpperCase(), botao_forma: forma,
      texto_botao: t || null, instagram: limparInstagram(insta) || null,
    }).eq('id', lojaId);
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Aparência salva! Seu link já está assim.');
    recarregar();
  }

  function voltarPadrao() {
    setFundo(PADRAO.cor_principal); setBotao(PADRAO.cor_botao); setForma('arredondado'); setTexto('');
  }

  const vars = varsAparencia({ cor_principal: fundo, cor_botao: botao, botao_forma: forma });
  const textoBotao = texto.trim() || 'Enviar pedido de reserva';

  return (
    <section className="card aparencia">
      <h4>Aparência do link</h4>
      <p className="muted b sm mb">Deixe o link de reservas com a cara da sua locadora. O cliente vê assim quando abre o link.</p>

      <div className="previa" style={vars as React.CSSProperties} aria-label="Prévia do seu link de reservas">
        <div className="previa-topo">
          {logo ? <img src={urlFoto(logo) ?? undefined} alt={`Logo da ${loja.nome}`} /> : <span className="previa-letra">{(loja.nome || '?')[0].toUpperCase()}</span>}
          <b>{loja.nome}</b>
          {limparInstagram(insta) && <span className="previa-insta">@{limparInstagram(insta)}</span>}
        </div>
        <div className="previa-corpo">
          <div className="previa-item"><span className="previa-n">1</span><span>Quando é a festa?</span></div>
          <div className="previa-btn">{textoBotao}</div>
        </div>
      </div>

      <div className="f">
        <span className="lbl">Logo</span>
        <div className="logo-linha">
          <div className="logo-caixa">{logo ? <img src={urlFoto(logo) ?? undefined} alt="" /> : <Ic n="image" />}</div>
          <div className="flex wrap" style={{ gap: 8 }}>
            <button type="button" className="btn sm soft" onClick={() => arquivo.current?.click()} disabled={enviandoLogo}>
              <Ic n="image" />{enviandoLogo ? 'Enviando…' : logo ? 'Trocar logo' : 'Enviar logo'}
            </button>
            {logo && <button type="button" className="btn sm ghost" onClick={tirarLogo}>Tirar</button>}
          </div>
          <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => trocarLogo(e.target.files?.[0])} />
        </div>
        <span className="hint">PNG com fundo transparente fica melhor. A logo também aparece quando o link é compartilhado no WhatsApp.</span>
      </div>

      <Cores id="cor-fundo" rotulo="Cor do topo" cores={CORES_FUNDO} valor={fundo} mudar={setFundo} />
      <Cores id="cor-botao" rotulo="Cor dos botões" cores={CORES_BOTAO} valor={botao} mudar={setBotao} />

      <div className="f">
        <span className="lbl" id="forma-rot">Formato dos botões</span>
        <div className="chips" role="radiogroup" aria-labelledby="forma-rot">
          {FORMAS.map(([v, r]) => <button key={v} type="button" role="radio" aria-checked={forma === v} className={`chip forma-${v}${forma === v ? ' on' : ''}`} onClick={() => setForma(v)}>{r}</button>)}
        </div>
      </div>

      <div className="f">
        <label htmlFor="ap-texto">Texto do botão de pedido</label>
        <input id="ap-texto" className="in" maxLength={30} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Enviar pedido de reserva" />
        <span className="hint">Ex.: “Quero reservar”, “Garantir minha data”.</span>
      </div>

      <div className="f">
        <label htmlFor="ap-insta">Instagram da locadora</label>
        <div className="in-prefixo"><span>@</span><input id="ap-insta" className="in" maxLength={60} value={insta} onChange={(e) => setInsta(e.target.value)} placeholder="sualocadora" autoCapitalize="none" autoCorrect="off" /></div>
        <span className="hint">Aparece no topo do link para o cliente seguir você.</span>
      </div>

      <Botao type="button" carregando={salvando} className="btn tang block" onClick={salvar}>Salvar aparência</Botao>
      <button type="button" className="btn ghost block mt" onClick={voltarPadrao}>Voltar às cores do BRINCAZ</button>
    </section>
  );
}
