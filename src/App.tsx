import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import type { EmailOtpType, Session } from '@supabase/supabase-js';
import { configurado, linkVitrine, supabase } from './lib/supabase';
import { abrirAjuda, abrirSugestao, irPara, lerTela, slugVitrine, tokenReserva, useRota } from './lib/rota';
import { DadosProvider, useDados } from './lib/dados';
import { Splash } from './components/Splash';
import { Ic, type NomeIcone } from './components/Icones';
import { Logo, Simbolo } from './components/Marca';
import { AvisoCookies } from './components/AvisoCookies';
import { pixelPagina } from './lib/pixel';
import { contarVisita, naoContarVisita } from './lib/visitas';
import { useAviso } from './components/UI';
import { Site } from './pages/Site';
import { Auth, type ModoAuth } from './pages/Auth';
import { Vitrine } from './pages/Vitrine';
import { Privacidade, Reembolso, Termos } from './pages/Legal';
import { Hoje } from './pages/Hoje';
import { Agenda } from './pages/Agenda';
import { Reservas } from './pages/Reservas';
import { ReservaVer } from './pages/ReservaVer';
import { ReservaEditor } from './pages/ReservaEditor';
import { Contrato } from './pages/Contrato';
import { Brinquedos } from './pages/Brinquedos';
import { Combos } from './pages/Combos';
import { Precos } from './pages/Precos';
import { Clientes } from './pages/Clientes';
import { Mensagens } from './pages/Mensagens';
import { MeuLink } from './pages/MeuLink';
import { Ajustes } from './pages/Ajustes';
import { Mais } from './pages/Mais';
import { Sugestoes } from './pages/Sugestoes';
import { Planos } from './pages/Planos';
import { Dinheiro } from './pages/Dinheiro';
import { Instalar } from './pages/Instalar';
import { ReservaCliente } from './pages/ReservaCliente';
import { Equipe } from './pages/Equipe';
import { FolhaAjuda } from './components/Ajuda';
import { FolhaSugestao } from './components/Sugestao';

export { WHATSAPP_SUPORTE } from './lib/config';

export function Link({ href, children, ...rest }: { href: string; children: ReactNode; className?: string; 'aria-current'?: 'page' | undefined; 'aria-label'?: string; style?: React.CSSProperties; tabIndex?: number }) {
  const clicar = (e: MouseEvent) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); irPara(href); };
  return <a href={href} onClick={clicar} {...rest}>{children}</a>;
}

const AUTH: Record<string, ModoAuth> = { '/entrar': 'entrar', '/criar-conta': 'criar', '/recuperar': 'esqueci' };

export function App() {
  const caminho = useRota();
  const [sessao, setSessao] = useState<Session | null>(null);
  const [pronto, setPronto] = useState(false);
  const [splashSaindo, setSplashSaindo] = useState(false);
  const [splashFora, setSplashFora] = useState(false);
  const [recuperacao, setRecuperacao] = useState(false);
  const [avisoLink, setAvisoLink] = useState('');
  const slug = slugVitrine(caminho);

  useEffect(() => {
    const inicio = Date.now();
    // Links dos e-mails (confirmar cadastro / trocar senha) chegam com token_hash:
    // funcionam mesmo abertos em outro navegador ou no app do Gmail.
    const params = new URLSearchParams(location.search);
    const tokenHash = params.get('token_hash');
    const tipo = params.get('type');
    const tinhaCodigo = params.has('code');
    const tiposOk = ['recovery', 'email', 'signup', 'email_change', 'invite', 'magiclink'];
    const verificar: Promise<void> = tokenHash && tipo && tiposOk.includes(tipo)
      ? supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo as EmailOtpType }).then(({ error }) => {
          history.replaceState(null, '', tipo === 'recovery' ? '/entrar' : '/');
          if (error) setAvisoLink('Esse link expirou ou já foi usado. Peça um novo.');
          else if (tipo === 'recovery') setRecuperacao(true);
        })
      : Promise.resolve();
    verificar.then(() => supabase.auth.getSession()).then(({ data }) => {
      setSessao(data.session);
      if (tinhaCodigo && !data.session) setAvisoLink('Esse link expirou ou foi aberto em outro navegador. Peça um novo.');
      const resto = Math.max(0, 600 - (Date.now() - inicio));
      setTimeout(() => { setPronto(true); setSplashSaindo(true); setTimeout(() => setSplashFora(true), 400); }, resto);
    });
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      setSessao(s);
      if (evento === 'PASSWORD_RECOVERY') setRecuperacao(true);
      if (evento === 'SIGNED_OUT') irPara('/', true);
    });
    if (location.search.includes('code=')) setTimeout(() => history.replaceState(null, '', location.pathname), 1500);
    return () => data.subscription.unsubscribe();
  }, []);

  // Meta Pixel: só nas páginas de divulgação, sem login e com consentimento.
  useEffect(() => {
    if (!pronto || sessao || recuperacao) return;
    const marcar = () => pixelPagina(caminho);
    marcar();
    window.addEventListener('brincaz:cookies', marcar);
    return () => window.removeEventListener('brincaz:cookies', marcar);
  }, [pronto, sessao, recuperacao, caminho]);

  // Contador próprio de visitas: só o total do dia, sem identificar ninguém.
  useEffect(() => {
    if (sessao) naoContarVisita();
    else if (pronto && !recuperacao && !avisoLink && !matchMedia('(display-mode: standalone)').matches) contarVisita(caminho);
  }, [pronto, sessao, recuperacao, avisoLink, caminho]);

  if (!configurado) {
    return (
      <main className="auth"><div className="form" style={{ gridColumn: '1 / -1' }}><div className="box">
        <Logo /><h1 className="mt2">Falta configurar</h1>
        <p className="sub">Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente da Vercel e faça o deploy de novo.</p>
      </div></div></main>
    );
  }

  // Páginas abertas, sem login
  if (slug !== null) return <><Vitrine slug={slug} /><AvisoCookies /></>;
  const token = tokenReserva(caminho);
  if (token !== null) return <ReservaCliente token={token || '00000000-0000-4000-8000-000000000000'} />;
  if (caminho === '/instalar') return <Instalar />;
  if (caminho === '/privacidade') return <Privacidade />;
  if (caminho === '/termos') return <Termos />;
  if (caminho === '/reembolso') return <Reembolso />;

  let conteudo: ReactNode = null;
  if (pronto) {
    const modoAuth = AUTH[caminho];
    if (recuperacao) conteudo = <Auth modo="nova-senha" aoTrocarSenha={() => { setRecuperacao(false); irPara('/hoje', true); }} />;
    else if (!sessao) {
      if (modoAuth) conteudo = <Auth modo={modoAuth} aviso={avisoLink || undefined} />;
      else if (lerTela(caminho)) { conteudo = <Auth modo="entrar" />; }
      else conteudo = <Site logado={false} />;
    } else if (caminho === '/' || modoAuth) {
      conteudo = <Redirecionar para="/hoje" />;
    } else {
      conteudo = <DadosProvider key={sessao.user.id} email={sessao.user.email ?? ''}><Painel /></DadosProvider>;
    }
  }

  return (
    <>
      {!splashFora && <Splash saindo={splashSaindo} />}
      {conteudo}
      {pronto && <AvisoCookies marketing={!sessao} />}
    </>
  );
}

function Redirecionar({ para }: { para: string }) {
  useEffect(() => { irPara(para, true); }, [para]);
  return null;
}

const MENU: { href: string; rotulo: string; ic: NomeIcone; telas: string[]; baixo?: boolean }[] = [
  { href: '/hoje', rotulo: 'Hoje', ic: 'hoje', telas: ['hoje'], baixo: true },
  { href: '/agenda', rotulo: 'Agenda', ic: 'agenda', telas: ['agenda'], baixo: true },
  { href: '/reservas', rotulo: 'Reservas', ic: 'reservas', telas: ['reservas', 'reserva', 'nova', 'editar', 'contrato', 'recibo'], baixo: true },
  { href: '/brinquedos', rotulo: 'Brinquedos', ic: 'brinquedos', telas: ['brinquedos'], baixo: true },
  { href: '/dinheiro', rotulo: 'Dinheiro', ic: 'money', telas: ['dinheiro'] },
  { href: '/clientes', rotulo: 'Clientes', ic: 'users', telas: ['clientes'] },
  { href: '/equipe', rotulo: 'Equipe', ic: 'truck', telas: ['equipe'] },
  { href: '/mensagens', rotulo: 'Mensagens prontas', ic: 'msg', telas: ['mensagens'] },
  { href: '/combos', rotulo: 'Combos', ic: 'combo', telas: ['combos'] },
  { href: '/precos', rotulo: 'Preços especiais', ic: 'tag', telas: ['precos'] },
  { href: '/link', rotulo: 'Meu link de reservas', ic: 'link', telas: ['link'] },
  { href: '/ajustes', rotulo: 'Ajustes', ic: 'cog', telas: ['ajustes'] },
];
const TITULOS: Record<string, string> = {
  hoje: 'Hoje', agenda: 'Agenda', reservas: 'Reservas', reserva: 'Reserva', nova: 'Nova reserva', editar: 'Editar reserva', contrato: 'Contrato', recibo: 'Recibo', dinheiro: 'Dinheiro',
  brinquedos: 'Brinquedos', combos: 'Combos', precos: 'Preços especiais', clientes: 'Clientes', equipe: 'Equipe', mensagens: 'Mensagens prontas',
  link: 'Meu link de reservas', ajustes: 'Ajustes', mais: 'Mais', sugestoes: 'Sugestões recebidas', planos: 'Planos',
};
const VOLTAR: Record<string, string> = { reserva: '/reservas', nova: '/reservas', editar: '', contrato: '', recibo: '', dinheiro: '/mais', equipe: '/mais', combos: '/mais', precos: '/mais', clientes: '/mais', mensagens: '/mais', link: '/mais', ajustes: '/mais', sugestoes: '/mais', planos: '/mais' };

async function sair() {
  if (!confirm('Sair da sua conta?')) return;
  await supabase.auth.signOut();
}

export function Painel() {
  const caminho = useRota();
  const tela = lerTela(caminho) ?? { nome: 'hoje' as const };
  const { loja, reservas, carregando, erro, recarregar } = useDados();
  const avisar = useAviso();
  const pend = reservas.filter((r) => r.status === 'pre_reserva').length;
  const titulo = TITULOS[tela.nome];
  useEffect(() => { document.title = `${titulo} · BRINCAZ`; }, [titulo]);
  const [folha, setFolha] = useState<'ajuda' | 'sugestao' | null>(null);
  const fecharFolha = useCallback(() => setFolha(null), []);
  useEffect(() => {
    const a = () => setFolha('ajuda'), b = () => setFolha('sugestao');
    window.addEventListener('brincaz:ajuda', a); window.addEventListener('brincaz:sugestao', b);
    return () => { window.removeEventListener('brincaz:ajuda', a); window.removeEventListener('brincaz:sugestao', b); };
  }, []);

  let pagina: ReactNode;
  if (carregando) pagina = <div>{[0, 1, 2].map((i) => <div key={i} className="esqueleto" />)}</div>;
  else if (erro || !loja) pagina = (
    <div className="empty"><h4>Não foi possível carregar</h4><p>Verifique sua internet e tente de novo.</p><button className="btn" onClick={() => recarregar()}>Tentar de novo</button></div>
  );
  else switch (tela.nome) {
    case 'agenda': pagina = <Agenda />; break;
    case 'reservas': pagina = <Reservas />; break;
    case 'reserva': pagina = <ReservaVer id={tela.id} />; break;
    case 'nova': pagina = <ReservaEditor />; break;
    case 'editar': pagina = <ReservaEditor id={tela.id} />; break;
    case 'contrato': pagina = <Contrato id={tela.id} />; break;
    case 'recibo': pagina = <Contrato id={tela.id} recibo />; break;
    case 'dinheiro': pagina = <Dinheiro />; break;
    case 'brinquedos': pagina = <Brinquedos />; break;
    case 'combos': pagina = <Combos />; break;
    case 'precos': pagina = <Precos />; break;
    case 'clientes': pagina = <Clientes />; break;
    case 'mensagens': pagina = <Mensagens />; break;
    case 'link': pagina = <MeuLink />; break;
    case 'ajustes': pagina = <Ajustes />; break;
    case 'mais': pagina = <Mais />; break;
    case 'sugestoes': pagina = <Sugestoes />; break;
    case 'planos': pagina = <Planos />; break;
    case 'equipe': pagina = <Equipe />; break;
    default: pagina = <Hoje />;
  }
  const voltar = tela.nome === 'editar' || tela.nome === 'contrato' || tela.nome === 'recibo' ? `/reservas/${tela.id}` : VOLTAR[tela.nome];
  const ativaBaixo = MENU.find((m) => m.baixo && m.telas.includes(tela.nome)) ? tela.nome : 'mais';
  const novaReserva = () => irPara('/reservas/nova');

  return (
    <div className="app">
      <aside className="side" aria-label="Menu principal">
        <Link className="lg" href="/hoje" aria-label="Início"><Logo branco altura={30} /></Link>
        {MENU.map((m, i) => (
          <span key={m.href} style={{ display: 'contents' }}>
            {i === 4 && <div className="sep" />}
            <Link className={`nv${m.telas.includes(tela.nome) ? ' on' : ''}`} href={m.href} aria-current={m.telas.includes(tela.nome) ? 'page' : undefined}>
              <Ic n={m.ic} />{m.rotulo}{m.href === '/reservas' && pend > 0 && <span className="pill p-pre" style={{ marginLeft: 'auto' }}>{pend}</span>}
            </Link>
          </span>
        ))}
        {loja && (
          <div className="lnk"><b>Seu link de reservas</b><span>{linkVitrine(loja.slug).replace(/^https?:\/\//, '')}</span>
            <button className="btn sm white block" onClick={() => navigator.clipboard?.writeText(linkVitrine(loja.slug)).then(() => avisar('Link copiado!'), () => avisar('Não deu para copiar', true))}><Ic n="copy" />Copiar link</button>
          </div>
        )}
        <button className="nv" onClick={abrirAjuda} style={{ marginTop: 8 }}><Ic n="ajuda" />Ajuda</button>
        <button className="nv" onClick={abrirSugestao}><Ic n="ideia" />Enviar sugestão</button>
        <button className="nv" onClick={sair}><Ic n="sair" />Sair</button>
      </aside>

      <main className="main">
        <header className="top no-print">
          <div className="tt">
            {voltar ? <Link className="voltar" href={voltar} aria-label="Voltar"><Ic n="chevL" /></Link> : <Simbolo className="sy" />}
            <div className="grow"><div className="lj ell">{loja?.nome ?? 'BRINCAZ'}</div><h1>{titulo}</h1></div>
          </div>
          <div className="flex" style={{ gap: 8 }}>
            <button className="ajuda-btn" onClick={abrirAjuda} aria-label="Ajuda"><Ic n="ajuda" /><span>Ajuda</span></button>
            {loja && loja.plano !== 'bloqueado' && <button className="btn tang sm nova-d" onClick={novaReserva}><Ic n="plus" />Nova reserva</button>}
          </div>
        </header>
        {loja?.plano === 'bloqueado' && <div className="demo">Conta bloqueada. Suas reservas continuam salvas. Fale com o suporte do BRINCAZ.</div>}
        <div className="page" key={caminho}>{pagina}</div>
      </main>

      <nav className="bottom no-print" aria-label="Menu">
        {MENU.filter((m) => m.baixo).slice(0, 2).map((m) => (
          <Link key={m.href} className={m.telas.includes(tela.nome) ? 'on' : ''} href={m.href} aria-current={m.telas.includes(tela.nome) ? 'page' : undefined}><span className="bi"><Ic n={m.ic} /></span>{m.rotulo}</Link>
        ))}
        {loja && loja.plano !== 'bloqueado' && (
          <button className="bottom-nova" onClick={novaReserva} aria-label="Nova reserva"><span><Ic n="plus" /></span></button>
        )}
        {MENU.filter((m) => m.baixo).slice(2).map((m) => (
          <Link key={m.href} className={m.telas.includes(tela.nome) ? 'on' : ''} href={m.href} aria-current={m.telas.includes(tela.nome) ? 'page' : undefined}>
            <span className="bi"><Ic n={m.ic} />{m.href === '/reservas' && pend > 0 && <i className="bi-n">{pend}</i>}</span>{m.rotulo}
          </Link>
        ))}
        <Link className={ativaBaixo === 'mais' ? 'on' : ''} href="/mais"><span className="bi"><Ic n="mais" /></span>Mais</Link>
      </nav>
      {folha === 'ajuda' && <FolhaAjuda fechar={fecharFolha} />}
      {folha === 'sugestao' && loja && <FolhaSugestao fechar={fecharFolha} />}
    </div>
  );
}
