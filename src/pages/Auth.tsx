import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from '../App';
import { pixelCadastro } from '../lib/pixel';
import { supabase, mensagemErro } from '../lib/supabase';
import { irPara } from '../lib/rota';
import { avaliarSenha, emailValido, telefoneValido } from '../lib/formato';
import { ondeEstou } from '../lib/instalar';
import { Botao, Campo, CampoSenha } from '../components/UI';
import { Logo } from '../components/Marca';
import { TURNSTILE_SITEKEY, Turnstile, type TurnstileRef } from '../components/Turnstile';

export type ModoAuth = 'entrar' | 'criar' | 'esqueci' | 'nova-senha';
type Modo = ModoAuth | 'confira-email';
const ROTA: Record<ModoAuth, string> = { entrar: '/entrar', criar: '/criar-conta', esqueci: '/recuperar', 'nova-senha': location.pathname };

export function Auth({ modo: modoInicial, aoTrocarSenha, aviso }: { modo: ModoAuth; aoTrocarSenha?: () => void; aviso?: string }) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [senha2, setSenha2] = useState('');
  const [loja, setLoja] = useState('');
  const [whats, setWhats] = useState('');
  const [aceite, setAceite] = useState(false);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [erroRobo, setErroRobo] = useState(false);
  const robo = useRef<TurnstileRef>(null);
  // Quando chega uma verificação nova, some o aviso antigo de "não sou robô".
  const aoReceberToken = (t: string | null) => {
    setCaptcha(t);
    if (t) { setErroRobo(false); setErroGeral((e) => (/robô|verificação/i.test(e) ? '' : e)); }
  };
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState(aviso ?? '');
  const [okMsg, setOkMsg] = useState('');
  const comRobo = !!TURNSTILE_SITEKEY && modo !== 'nova-senha';
  const aguardandoRobo = comRobo && !captcha && !erroRobo;
  const [carregando, setCarregando] = useState(false);
  const [falhas, setFalhas] = useState(0);
  const [espera, setEspera] = useState(0);

  useEffect(() => { setModo(modoInicial); }, [modoInicial]);
  useEffect(() => { document.title = `${{ entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Esqueci a senha', 'nova-senha': 'Nova senha', 'confira-email': 'Confira seu e-mail' }[modo]} · BRINCAZ`; }, [modo]);
  // Trava local após várias tentativas erradas (o Supabase também limita no servidor).
  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  function trocar(m: ModoAuth) {
    setErros({}); setErroGeral(''); setOkMsg(''); setSenha(''); setSenha2('');
    if (m !== 'nova-senha') irPara(ROTA[m]);
    setModo(m);
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErroGeral(''); setOkMsg('');
    const er: Record<string, string> = {};
    if (modo !== 'nova-senha' && !emailValido(email)) er.email = 'Digite um e-mail válido.';
    if (modo === 'entrar' && !senha) er.senha = 'Digite sua senha.';
    if (modo === 'criar' || modo === 'nova-senha') {
      if (!avaliarSenha(senha).valida) er.senha = 'A senha precisa de 8 caracteres, com letra e número.';
      if (modo === 'nova-senha' && senha !== senha2) er.senha2 = 'As senhas não são iguais.';
    }
    if (modo === 'criar') {
      if (loja.trim().length < 2) er.loja = 'Digite o nome da sua locadora.';
      if (!telefoneValido(whats)) er.whats = 'Digite seu WhatsApp com DDD.';
      if (!aceite) er.aceite = 'Para criar a conta, aceite os termos.';
    }
    setErros(er);
    if (Object.keys(er).length || espera > 0) return;

    if (comRobo && !captcha) { setErroGeral(erroRobo ? 'Não foi possível carregar a verificação. Atualize a página.' : 'Aguarde a verificação “não sou robô” terminar.'); return; }
    const captchaToken = comRobo ? captcha ?? undefined : undefined;
    setCarregando(true);
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha, options: { captchaToken } });
        if (error) {
          const n = falhas + 1;
          setFalhas(n);
          if (n >= 5) { setEspera(30); setFalhas(0); }
          throw error;
        }
        irPara('/hoje', true);
      } else if (modo === 'criar') {
        // Um cadastro por e-mail e por WhatsApp: avisa antes, com mensagem clara
        const { data: livre } = await supabase.rpc('cadastro_livre', { p_email: email.trim(), p_whatsapp: whats });
        const l = livre as { email?: boolean; whatsapp?: boolean } | null;
        if (l && l.email === false) { setErros({ email: 'Esse e-mail já tem conta no BRINCAZ. Toque em “Entrar” ou em “Esqueci a senha”.' }); return; }
        if (l && l.whatsapp === false) { setErros({ whats: 'Esse WhatsApp já está em outra conta do BRINCAZ. Use o e-mail dessa conta para entrar.' }); return; }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password: senha,
          options: { data: { loja: loja.trim().slice(0, 80), whatsapp: whats }, emailRedirectTo: `${location.origin}/hoje`, captchaToken },
        });
        if (error) throw error;
        // Supabase devolve um usuário "vazio" quando o e-mail já existe
        if (data.user && data.user.identities?.length === 0) { setErros({ email: 'Esse e-mail já tem conta no BRINCAZ. Toque em “Entrar” ou em “Esqueci a senha”.' }); return; }
        pixelCadastro();
        if (!data.session) setModo('confira-email'); else irPara('/hoje', true);
      } else if (modo === 'esqueci') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/hoje`, captchaToken });
        if (error) throw error;
        // Mesma mensagem exista ou não a conta (não revela quais e-mails estão cadastrados).
        setOkMsg('Se este e-mail tiver conta, enviamos um link para criar uma nova senha. Abra o link neste mesmo celular.');
      } else if (modo === 'nova-senha') {
        const { error } = await supabase.auth.updateUser({ password: senha });
        if (error) throw error;
        setOkMsg('Senha alterada com sucesso.');
        setTimeout(() => aoTrocarSenha?.(), 1000);
      }
    } catch (err) {
      setErroGeral(mensagemErro(err));
    } finally {
      setCarregando(false);
      if (comRobo) robo.current?.reset(); // cada verificação vale uma vez
    }
  }

  // O Google recusa login no navegador de dentro das redes sociais (de onde vêm os anúncios).
  const [naRede] = useState(() => ondeEstou().startsWith('rede-'));
  const [indoGoogle, setIndoGoogle] = useState(false);

  // Volta do Google com erro (ex.: a pessoa cancelou): mostra o motivo.
  useEffect(() => {
    const p = new URLSearchParams(location.search + '&' + location.hash.slice(1));
    const e = p.get('error_description') || p.get('error');
    if (e) setErroGeral(/cancel|denied/i.test(e) ? 'Entrada com o Google cancelada.' : /saving new user|EM_USO/i.test(e) ? 'Esse e-mail do Google já tem uma conta no BRINCAZ com outro endereço parecido. Entre com o e-mail e a senha dessa conta.' : 'Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.');
  }, []);

  async function entrarComGoogle() {
    setErroGeral('');
    setIndoGoogle(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/hoje`, queryParams: { prompt: 'select_account' } },
    });
    if (error) {
      setIndoGoogle(false);
      setErroGeral(/provider is not enabled|Unsupported provider/i.test(error.message) ? 'A entrada com o Google ainda não está ativada. Use e-mail e senha por enquanto.' : mensagemErro(error));
    }
  }

  const titulos: Record<Modo, [string, string]> = {
    entrar: ['Entrar', 'Bem-vindo de volta! Entre para ver sua agenda.'],
    criar: ['Criar conta', 'Grátis até 4 brinquedos, sem cartão.'],
    esqueci: ['Esqueci a senha', 'Enviamos um link para você criar uma nova.'],
    'nova-senha': ['Nova senha', 'Escolha uma senha forte para sua conta.'],
    'confira-email': ['Confira seu e-mail', ''],
  };

  return (
    <main className="auth">
      <aside className="lado">
        <span className="ball" style={{ width: 160, height: 160, right: -50, bottom: '12%' }} />
        <span className="ball" style={{ width: 46, height: 46, right: '22%', top: '16%', opacity: 0.9 }} />
        <Link href="/" aria-label="BRINCAZ"><Logo branco altura={38} /></Link>
        <div><h2>Sua agenda de brinquedos, sem confusão.</h2><p>Reservas, entregas e clientes num lugar só, direto do celular. Seus dados ficam protegidos e separados de outras locadoras.</p></div>
        <div className="xs" style={{ color: '#a9b2cf' }}>© {new Date().getFullYear()} BRINCAZ</div>
      </aside>

      <section className="form">
        <div className="box">
          <Link href="/" className="logo-m" aria-label="BRINCAZ"><Logo /></Link>
          <h1>{titulos[modo][0]}</h1>
          {titulos[modo][1] && <p className="sub">{titulos[modo][1]}</p>}

          {modo === 'confira-email' ? (
            <>
              <div className="ok-box">Enviamos um link de confirmação para <strong>{email}</strong>. Abra o e-mail e toque no link para ativar sua conta.</div>
              <p className="sm muted" style={{ margin: '0 0 16px' }}>Não chegou em 2 minutos? Olhe a caixa de <b>spam</b> ou <b>promoções</b>. O e-mail vem de <b>nao-responda@brincaz.com.br</b>.</p>
              {/@(gmail|googlemail)\./i.test(email) && <a className="btn soft block" style={{ marginBottom: 10 }} href="https://mail.google.com/mail/u/0/#search/from%3Abrincaz.com.br" target="_blank" rel="noopener noreferrer">Abrir o Gmail</a>}
              <button className="btn ghost block" onClick={() => trocar('entrar')}>Voltar para entrar</button>
            </>
          ) : (
            <>
              {(modo === 'entrar' || modo === 'criar') && (
                <div className="abas" role="tablist" aria-label="Entrar ou criar conta">
                  <button role="tab" aria-selected={modo === 'entrar'} onClick={() => trocar('entrar')}>Entrar</button>
                  <button role="tab" aria-selected={modo === 'criar'} onClick={() => trocar('criar')}>Criar conta</button>
                </div>
              )}
              {(modo === 'entrar' || modo === 'criar') && (
                <>
                  {naRede ? <p className="hint mb">Você abriu por dentro do Instagram ou do Facebook. Para entrar com o Google, toque nos três pontinhos e escolha abrir no navegador. Aqui mesmo, use o e-mail:</p> : <><button type="button" className="btn-google" onClick={entrarComGoogle} disabled={indoGoogle}>
                    <svg viewBox="0 0 48 48" aria-hidden="true" width="20" height="20"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
                    {indoGoogle ? 'Abrindo o Google…' : 'Continuar com Google'}
                  </button>
                  {modo === 'criar' && <p className="hint" style={{ textAlign: 'center', marginTop: 8 }}>Ao continuar com o Google, você aceita os <a className="link" href="/termos" target="_blank" rel="noopener">Termos de uso</a> e a <a className="link" href="/privacidade" target="_blank" rel="noopener">Política de privacidade</a>.</p>}
                  <div className="ou" aria-hidden="true"><span>ou com e-mail</span></div></>}
                </>
              )}
              <form onSubmit={enviar} noValidate>
                {modo === 'criar' && (
                  <>
                    <Campo rotulo="Nome da sua locadora" value={loja} onChange={(e) => setLoja(e.target.value)} erro={erros.loja} maxLength={80} autoComplete="organization" placeholder="Ex.: Pula Festa Locações" />
                    <Campo rotulo="Seu WhatsApp" type="tel" inputMode="tel" value={whats} onChange={(e) => setWhats(e.target.value)} erro={erros.whats} maxLength={20} autoComplete="tel" placeholder="(11) 99999-9999" ajuda="É para onde chegam os pedidos dos clientes." />
                  </>
                )}
                {modo !== 'nova-senha' && (
                  <Campo rotulo="E-mail" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} erro={erros.email} autoComplete="email" maxLength={254} placeholder="voce@email.com" />
                )}
                {modo !== 'esqueci' && (
                  <CampoSenha rotulo={modo === 'nova-senha' ? 'Nova senha' : 'Senha'} valor={senha} mudar={setSenha} erro={erros.senha}
                    mostrarForca={modo === 'criar' || modo === 'nova-senha'} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} />
                )}
                {modo === 'nova-senha' && <CampoSenha rotulo="Repita a senha" valor={senha2} mudar={setSenha2} erro={erros.senha2} autoComplete="new-password" />}
                {modo === 'criar' && (
                  <div className="f">
                    <label className="chk" style={{ fontWeight: 600 }}><input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
                      <span>Li e aceito os <a className="link" href="/termos" target="_blank" rel="noopener">Termos de uso</a> e a <a className="link" href="/privacidade" target="_blank" rel="noopener">Política de privacidade</a>.</span></label>
                    {erros.aceite && <span className="erro-campo" role="alert">{erros.aceite}</span>}
                  </div>
                )}
                {modo === 'entrar' && <div style={{ textAlign: 'right', margin: '-4px 0 16px' }}><button type="button" className="link sm" onClick={() => trocar('esqueci')}>Esqueci a senha</button></div>}

                {erroGeral && <div className="aviso" role="alert">{erroGeral}</div>}
                {okMsg && <div className="ok-box" role="status">{okMsg}</div>}
                {espera > 0 && <div className="aviso" role="status">Muitas tentativas. Tente de novo em {espera}s.</div>}
                {TURNSTILE_SITEKEY && modo !== 'nova-senha' && (
                  <Turnstile key={modo} ref={robo} acao={modo === 'criar' ? 'signup' : modo === 'esqueci' ? 'recuperar' : 'login'} onToken={aoReceberToken} onErro={() => setErroRobo(true)} />
                )}
                <Botao type="submit" carregando={carregando} disabled={espera > 0 || aguardandoRobo} className="btn tang block">
                  {aguardandoRobo ? 'Verificando…' : { entrar: 'Entrar', criar: 'Criar minha conta', esqueci: 'Enviar link', 'nova-senha': 'Salvar nova senha' }[modo]}
                </Botao>
              </form>
              {modo === 'esqueci' && <p className="sm muted mt" style={{ textAlign: 'center' }}><button className="link" onClick={() => trocar('entrar')}>Voltar para entrar</button></p>}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
