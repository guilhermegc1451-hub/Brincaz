import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from '../App';
import { supabase, mensagemErro } from '../lib/supabase';
import { irPara } from '../lib/rota';
import { avaliarSenha, emailValido, telefoneValido } from '../lib/formato';
import { Botao, Campo, CampoSenha } from '../components/UI';
import { Logo } from '../components/Marca';
import { TURNSTILE_SITEKEY, Turnstile, type TurnstileRef } from '../components/Turnstile';

export type ModoAuth = 'entrar' | 'criar' | 'esqueci' | 'nova-senha';
type Modo = ModoAuth | 'confira-email';
const ROTA: Record<ModoAuth, string> = { entrar: '/entrar', criar: '/criar-conta', esqueci: '/recuperar', 'nova-senha': location.pathname };

export function Auth({ modo: modoInicial, aoTrocarSenha }: { modo: ModoAuth; aoTrocarSenha?: () => void }) {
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
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState('');
  const [okMsg, setOkMsg] = useState('');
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
      if (senha !== senha2) er.senha2 = 'As senhas não são iguais.';
    }
    if (modo === 'criar') {
      if (loja.trim().length < 2) er.loja = 'Digite o nome da sua locadora.';
      if (!telefoneValido(whats)) er.whats = 'Digite seu WhatsApp com DDD.';
      if (!aceite) er.aceite = 'Para criar a conta, aceite os termos.';
    }
    setErros(er);
    if (Object.keys(er).length || espera > 0) return;

    const comRobo = !!TURNSTILE_SITEKEY && modo !== 'nova-senha';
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
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password: senha,
          options: { data: { loja: loja.trim().slice(0, 80), whatsapp: whats }, emailRedirectTo: `${location.origin}/hoje`, captchaToken },
        });
        if (error) throw error;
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

  const titulos: Record<Modo, [string, string]> = {
    entrar: ['Entrar', 'Bem-vindo de volta! Entre para ver sua agenda.'],
    criar: ['Criar conta', 'Em poucos minutos sua locadora está organizada.'],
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
                {(modo === 'criar' || modo === 'nova-senha') && <CampoSenha rotulo="Repita a senha" valor={senha2} mudar={setSenha2} erro={erros.senha2} autoComplete="new-password" />}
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
                  <Turnstile key={modo} ref={robo} acao={modo === 'criar' ? 'signup' : modo === 'esqueci' ? 'recuperar' : 'login'} onToken={setCaptcha} onErro={() => setErroRobo(true)} />
                )}
                <Botao type="submit" carregando={carregando} disabled={espera > 0} className="btn tang block">
                  {{ entrar: 'Entrar', criar: 'Criar minha conta', esqueci: 'Enviar link', 'nova-senha': 'Salvar nova senha' }[modo]}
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
