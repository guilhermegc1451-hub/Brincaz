import { useState, type FormEvent } from 'react';
import { useDados } from '../lib/dados';
import { supabase, linkVitrine, mensagemErro } from '../lib/supabase';
import { limparSlug, slugValido } from '../lib/formato';
import { Botao, Campo, useAviso } from '../components/UI';
import { Ic } from '../components/Icones';
import { PersonalizarLink } from '../components/Aparencia';
import { CamposLink } from '../components/CamposLink';

export function MeuLink() {
  const { loja, recarregar } = useDados();
  const avisar = useAviso();
  const [slug, setSlug] = useState(loja?.slug ?? '');
  const [boas, setBoas] = useState(loja?.boas_vindas ?? '');
  const [salvando, setSalvando] = useState(false);
  if (!loja) return null;
  const url = linkVitrine(loja.slug);
  const texto = `Oi! Agora você pode ver os brinquedos livres para a data da sua festa e já fazer o pedido de reserva por aqui: ${url}`;
  const copiar = () => navigator.clipboard?.writeText(url).then(() => avisar('Link copiado!'), () => avisar('Não deu para copiar', true));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const s = slug.replace(/^-+|-+$/g, '');
    if (!slugValido(s)) return avisar('Use só letras minúsculas, números e traço (mínimo 3).', true);
    if (s !== loja!.slug && !confirm('Se mudar o link, o antigo para de funcionar. Continuar?')) return;
    setSalvando(true);
    const { error } = await supabase.from('lojas').update({ slug: s, boas_vindas: boas.trim() || null }).eq('id', loja!.id);
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Link salvo!'); recarregar();
  }

  return (
    <>
      <div className="card">
        <h4>Seu link</h4>
        <div className="urlbox">{url}</div>
        <div className="acts-g mt">
          <button className="btn tang" onClick={copiar}><Ic n="copy" />Copiar link</button>
          <a className="btn soft" href={url} target="_blank" rel="noopener noreferrer"><Ic n="eye" />Ver como cliente</a>
        </div>
        <a className="btn ghost block mt" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer"><Ic n="share" />Compartilhar no WhatsApp</a>
      </div>
      <PersonalizarLink />
      <CamposLink />
      <form className="card" onSubmit={salvar} noValidate>
        <h4>Endereço e boas-vindas</h4>
        <Campo rotulo="Final do link" value={slug} onChange={(e) => setSlug(limparSlug(e.target.value))} maxLength={40} ajuda={`${location.host}/l/${slug || '...'} · só letras minúsculas, números e traço.`} />
        <div className="f"><label htmlFor="lk_b">Mensagem de boas-vindas</label><textarea id="lk_b" className="in" maxLength={240} value={boas} onChange={(e) => setBoas(e.target.value)} /></div>
        <Botao type="submit" carregando={salvando} className="btn block">Salvar</Botao>
      </form>
      <div className="card">
        <h4>Onde colocar o link</h4>
        <div className="sm b muted">• Na bio do Instagram<br />• Na mensagem automática do WhatsApp Business<br />• No status do WhatsApp quando tiver data livre<br />• Como resposta para “tem disponível para dia tal?”</div>
      </div>
    </>
  );
}
