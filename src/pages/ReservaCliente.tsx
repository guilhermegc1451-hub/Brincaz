import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { supabase, mensagemErro, urlFoto } from '../lib/supabase';
import { fDataL, linkMapa, linkWhatsApp, maiuscula, moeda } from '../lib/formato';
import { pixCopiaECola, tipoDaChave } from '../lib/pix';
import { restante } from '../lib/regras';
import { varsAparencia } from '../lib/aparencia';
import { LinhasValor, Recibo, Termo, numerosDaReserva, quando, type ReservaPublicaDados } from '../components/Termo';
import { QuadroAssinatura } from '../components/Assinatura';
import { Logo } from '../components/Marca';
import { Splash } from '../components/Splash';
import { Botao, Campo, useAviso } from '../components/UI';
import { Ic } from '../components/Icones';

const SITUACAO: Record<string, [string, string]> = {
  pre_reserva: ['Aguardando confirmação', 'A locadora ainda vai confirmar a sua data.'],
  confirmada: ['Reserva confirmada', 'Sua data está garantida.'],
  concluida: ['Festa concluída', 'Obrigado por escolher a gente!'],
  cancelada: ['Reserva cancelada', 'Se foi engano, chame a locadora no WhatsApp.'],
};

/** Página que a locadora manda para o cliente: detalhes, Pix, contrato e recibo de UMA reserva. */
export function ReservaCliente({ token }: { token: string }) {
  const avisar = useAviso();
  const [d, setD] = useState<ReservaPublicaDados | null | 'carregando'>('carregando');
  const [doc, setDoc] = useState<'termo' | 'recibo' | null>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('reserva_publica', { p_token: token });
    setD(error || !data ? null : numerosDaReserva(data as ReservaPublicaDados));
  }, [token]);
  useEffect(() => { carregar(); }, [carregar]);

  const loja = d && d !== 'carregando' ? d.loja : null;
  useEffect(() => {
    if (!loja) return;
    document.title = `Sua reserva · ${loja.nome}`;
    const raiz = document.documentElement.style, vars = varsAparencia(loja);
    Object.entries(vars).forEach(([k, v]) => raiz.setProperty(k, v));
    return () => Object.keys(vars).forEach((k) => raiz.removeProperty(k));
  }, [loja]);

  if (d === 'carregando') return <Splash texto="Abrindo" />;
  if (!d) return (
    <><div className="vt-head"><div className="av">?</div><h1>Reserva não encontrada</h1></div>
      <div className="vt-wrap"><div className="card"><p className="b">Confira o link com a locadora. Ele pode ter sido copiado pela metade.</p></div></div></>
  );
  const r = d.reserva, L = d.loja;
  if (doc) return (
    <div className="rc-doc">
      <div className="flex wrap mb no-print"><button className="btn soft" onClick={() => setDoc(null)}><Ic n="chevL" />Voltar</button><button className="btn" onClick={() => window.print()}><Ic n="doc" />Imprimir ou salvar em PDF</button></div>
      {doc === 'termo' ? <Termo d={d} /> : <Recibo d={d} />}
    </div>
  );
  const ativa = r.status === 'pre_reserva' || r.status === 'confirmada';
  const falta = restante(r);
  const pagarSinal = !r.sinal_pago && !r.pago_total && r.sinal > 0;
  const valor = pagarSinal ? r.sinal : falta;
  const [sit, frase] = SITUACAO[r.status];

  return (
    <>
      <div className="vt-head rc-topo">
        {L.logo_path && <img className="vt-logo" src={urlFoto(L.logo_path) ?? undefined} alt={`Logo da ${L.nome}`} />}
        <p>{L.nome}</p>
        <h1>{sit}</h1>
        <p>{frase}</p>
      </div>
      <div className="vt-wrap">
        <section className="card">
          <h3>Sua festa</h3>
          <dl className="rc-kv">
            <div><Ic n="agenda" /><dt className="sr">Data</dt><dd>{maiuscula(fDataL(r.data))}</dd></div>
            <div><Ic n="clock" /><dt className="sr">Horário</dt><dd>{r.hora_inicio} às {r.hora_fim}</dd></div>
            {r.endereco && <div><Ic n="pin" /><dt className="sr">Endereço</dt><dd><a href={linkMapa(r.endereco)} target="_blank" rel="noopener noreferrer">{r.endereco}</a></dd></div>}
          </dl>
          <div className="mt"><LinhasValor r={r} /></div>
          {r.total > 0 && <div className={`rc-pago${falta > 0 ? '' : ' ok'}`}>{falta > 0 ? <>{r.sinal_pago ? `Sinal de ${moeda(r.sinal)} pago. ` : ''}Falta pagar {moeda(falta)}</> : <><Ic n="check" />Tudo pago</>}</div>}
        </section>

        {ativa && valor > 0 && L.pix_chave && r.forma_pagamento !== 'dinheiro' && <PixCartao d={d} valor={valor} sinal={pagarSinal} />}
        {(d.contrato || d.assinado) && (d.assinado
          ? <section className="card rc-assinado"><h3><Ic n="check" />Contrato assinado</h3>
              <p className="muted">Por {d.assinado.nome} em {quando(d.assinado.em)}.</p>
              <button className="btn soft block mt" onClick={() => { setDoc('termo'); window.scrollTo(0, 0); }}><Ic n="doc" />Ver contrato</button></section>
          : ativa && <Assinar d={d} token={token} aoAssinar={async () => { avisar('Contrato assinado!'); await carregar(); }} />)}
        {r.total - falta > 0 && <button className="btn ghost block mb" onClick={() => { setDoc('recibo'); window.scrollTo(0, 0); }}><Ic n="doc" />Ver recibo</button>}
        {L.whatsapp && <a className="btn ghost block" href={linkWhatsApp(L.whatsapp, `Oi! É sobre a minha reserva ${r.codigo}, de ${fDataL(r.data)}.`)} target="_blank" rel="noopener noreferrer"><Ic n="wa" />Falar com {L.nome}</a>}
        <div className="vt-foot"><a href="/" target="_blank" rel="noopener">Feito com <Logo altura={16} /></a></div>
      </div>
    </>
  );
}

function PixCartao({ d, valor, sinal }: { d: ReservaPublicaDados; valor: number; sinal: boolean }) {
  const avisar = useAviso();
  const [qr, setQr] = useState('');
  const chave = d.loja.pix_chave!, tipo = d.loja.pix_tipo ?? tipoDaChave(chave);
  const codigo = tipo ? pixCopiaECola({ chave, tipo, nome: d.loja.nome, cidade: d.loja.cidade?.split(/\s*[-/,]\s*/)[0], valor }) : '';
  useEffect(() => {
    if (!codigo) return;
    let vivo = true;
    import('qrcode').then((q) => q.toDataURL(codigo, { margin: 1, width: 440, color: { dark: '#16224A' } })).then((u) => { if (vivo) setQr(u); }).catch(() => {});
    return () => { vivo = false; };
  }, [codigo]);
  const copiar = (t: string, m: string) => navigator.clipboard?.writeText(t).then(() => avisar(m), () => avisar('Não deu para copiar. Segure o texto para selecionar.', true));
  return (
    <section className="card rc-pix">
      <h3>{sinal ? 'Pague o sinal no Pix' : 'Pague o restante no Pix'}</h3>
      <p className="rc-valor">{moeda(valor)}</p>
      {codigo ? <>
        {qr && <img src={qr} width={220} height={220} alt="QR Code do Pix" />}
        <button className="btn tang block" onClick={() => copiar(codigo, 'Código Pix copiado! Cole no app do seu banco.')}><Ic n="copy" />Copiar código Pix</button>
        <p className="hint">No app do banco, escolha Pix copia e cola. O valor já vai preenchido. Confira o nome de quem recebe antes de pagar.</p>
      </> : <>
        <p className="urlbox">{chave}</p>
        <button className="btn tang block mt" onClick={() => copiar(chave, 'Chave Pix copiada!')}><Ic n="copy" />Copiar chave Pix</button>
      </>}
      {d.loja.whatsapp && <a className="link sm" href={linkWhatsApp(d.loja.whatsapp, `Oi! Paguei ${moeda(valor)} da reserva ${d.reserva.codigo}. Segue o comprovante.`)} target="_blank" rel="noopener noreferrer">Já paguei, mandar comprovante</a>}
    </section>
  );
}

function Assinar({ d, token, aoAssinar }: { d: ReservaPublicaDados; token: string; aoAssinar: () => Promise<void> }) {
  const avisar = useAviso();
  const [nome, setNome] = useState(d.reserva.cliente_nome);
  const [cpf, setCpf] = useState('');
  const [png, setPng] = useState<string | null>(null);
  const [li, setLi] = useState(false);
  const [indo, setIndo] = useState(false);
  const mudar = useCallback((p: string | null) => setPng(p), []);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (nome.trim().length < 2) return avisar('Digite seu nome completo.', true);
    if (cpf && cpf.replace(/\D/g, '').length !== 11) return avisar('O CPF tem 11 números. Se preferir, deixe em branco.', true);
    if (!png) return avisar('Assine no quadro com o dedo.', true);
    if (!li) return avisar('Marque que você leu e concorda com o contrato.', true);
    setIndo(true);
    const { error } = await supabase.rpc('reserva_assinar', { p_token: token, p_nome: nome.trim(), p_documento: cpf.trim(), p_assinatura: png });
    if (error) { setIndo(false); return avisar(mensagemErro(error), true); }
    await aoAssinar();
  }
  return (
    <form className="card" onSubmit={enviar} noValidate>
      <h3>Assine o contrato</h3>
      {d.mudou && <p className="aviso">A reserva mudou depois da sua assinatura. Confira os dados acima e assine de novo.</p>}
      <div className="rc-texto" tabIndex={0} aria-label="Texto do contrato">{d.contrato.split('\n').filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div>
      <Campo rotulo="Nome completo" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="name" />
      <Campo rotulo="CPF (opcional)" inputMode="numeric" value={cpf} onChange={(e) => setCpf(e.target.value.replace(/[^\d.-]/g, ''))} maxLength={14} />
      <div className="lbl" style={{ marginBottom: 6 }}>Sua assinatura</div>
      <QuadroAssinatura onChange={mudar} />
      <label className="chk mt"><input type="checkbox" checked={li} onChange={(e) => setLi(e.target.checked)} /><span>Li e concordo com o contrato e com os dados da reserva.</span></label>
      <Botao type="submit" carregando={indo} className="btn tang block mt">Assinar contrato</Botao>
    </form>
  );
}
