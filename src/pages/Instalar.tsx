import { useEffect, useState } from 'react';
import { Link } from '../App';
import { instalar, ondeEstou, podeInstalar } from '../lib/instalar';
import { useAviso } from '../components/UI';
import { Ic } from '../components/Icones';
import { Logo, Simbolo } from '../components/Marca';

/** Instalar o BRINCAZ como aplicativo: botão direto quando o navegador deixa, senão o passo a passo do aparelho. */
export function Instalar() {
  const avisar = useAviso();
  const [lugar] = useState(ondeEstou);
  const [feito, setFeito] = useState(false);
  const [, redesenhar] = useState(0);
  useEffect(() => {
    document.title = 'Instalar o BRINCAZ no celular';
    const f = () => redesenhar((n) => n + 1), ok = () => setFeito(true);
    window.addEventListener('brincaz:instalar', f); window.addEventListener('appinstalled', ok);
    return () => { window.removeEventListener('brincaz:instalar', f); window.removeEventListener('appinstalled', ok); };
  }, []);
  const endereco = `${location.host}/instalar`;
  const copiar = () => navigator.clipboard?.writeText(`https://${endereco}`).then(() => avisar('Link copiado. Cole no navegador do celular.'), () => avisar(`Anote o endereço: ${endereco}`, true));
  const passos = {
    android: ['Toque nos três pontinhos do navegador.', 'Toque em “Instalar app” ou “Adicionar à tela inicial”.', 'Confirme. O ícone do BRINCAZ aparece no celular.'],
    iphone: ['Toque em Compartilhar, o quadrado com a seta para cima.', 'Escolha “Adicionar à Tela de Início”.', 'Toque em Adicionar. O ícone do BRINCAZ aparece no celular.'],
    'rede-android': ['Você abriu por dentro de uma rede social, e por aqui não dá para instalar.', 'Toque em “Abrir no Chrome” e siga por lá.'],
    'rede-iphone': ['Você abriu por dentro de uma rede social, e por aqui não dá para instalar.', 'Copie o link, abra o Safari e cole no endereço.'],
    computador: [`No celular, abra ${endereco} e siga o passo a passo.`],
    instalado: [],
  }[lugar];
  return (
    <main className="legal inst">
      <Link href="/" aria-label="BRINCAZ, início"><Logo /></Link>
      <span className="inst-ic"><Simbolo /></span>
      <h1>BRINCAZ no seu celular</h1>
      <p>Um ícone na tela inicial, igual a um aplicativo. Não ocupa espaço e está sempre na versão mais nova.</p>
      {lugar === 'instalado' || feito ? <p className="ok-box" role="status">Pronto, o BRINCAZ já está instalado.</p> : <>
        {podeInstalar() ? <button className="btn tang block" onClick={async () => { if (await instalar()) setFeito(true); }}><Ic n="baixar" />{lugar === 'computador' ? 'Instalar neste computador' : 'Instalar o app'}</button>
          : lugar === 'computador' ? <p>{passos[0]}</p> : <ol>{passos.map((p) => <li key={p}>{p}</li>)}</ol>}
        {lugar === 'rede-android' && <a className="btn tang block" href={`intent://${endereco}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(`https://${endereco}`)};end`}>Abrir no Chrome</a>}
        {/^rede|computador/.test(lugar) && <button className="btn soft block mt" onClick={copiar}><Ic n="copy" />Copiar link</button>}
      </>}
      <Link className="link" href="/hoje">Abrir meu painel</Link>
    </main>
  );
}
