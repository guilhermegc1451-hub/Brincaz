import { useState, type FormEvent } from 'react';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, type Faixa } from '../lib/supabase';
import { avaliarSenha, formatarTelefone, lerNumero, soDigitos, telefoneValido, toMin } from '../lib/formato';
import { Botao, Campo, CampoSenha, Folha, useAviso } from '../components/UI';
import { TIPOS_PIX, tipoDaChave, validarChave, type TipoPix } from '../lib/pix';
import { Ic } from '../components/Icones';
import { Link } from '../App';
import { urlFoto } from '../lib/supabase';

export function Ajustes() {
  const { loja, email, recarregar } = useDados();
  const avisar = useAviso();
  const [nome, setNome] = useState(loja?.nome ?? '');
  const [whats, setWhats] = useState(formatarTelefone(loja?.whatsapp));
  const [cidade, setCidade] = useState(loja?.cidade ?? '');
  const [pix, setPix] = useState(loja?.pix_chave ?? '');
  const [pixTipo, setPixTipo] = useState<TipoPix | ''>(loja?.pix_tipo ?? (loja?.pix_chave ? tipoDaChave(loja.pix_chave) ?? '' : ''));
  const br = (v: number) => String(v).replace('.', ',');
  const [taxas, setTaxas] = useState<{ nome: string; valor: string }[]>((loja?.taxas_entrega ?? []).map((t) => ({ nome: t.nome, valor: br(t.valor) })));
  const [gratis, setGratis] = useState(loja?.frete_gratis_acima != null ? br(loja.frete_gratis_acima) : '');
  const [pixDesc, setPixDesc] = useState(loja?.pix_desconto ? String(loja.pix_desconto).replace('.', ',') : '');
  const [sinal, setSinal] = useState(loja?.sinal_pct ? String(loja.sinal_pct).replace('.', ',') : '');
  const [intervalo, setIntervalo] = useState(loja?.intervalo_min ? String(loja.intervalo_min) : '');
  const [faixas, setFaixas] = useState<Faixa[]>(loja?.faixas ?? []);
  const [contrato, setContrato] = useState(loja?.contrato ?? '');
  const [salvando, setSalvando] = useState(false);
  const [folha, setFolha] = useState<'senha' | 'excluir' | null>(null);
  if (!loja) return null;
  const lojaId = loja.id;

  const mudarFaixa = (i: number, k: keyof Faixa, v: string) => setFaixas((f) => f.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const pd = pixDesc ? lerNumero(pixDesc) : 0, sp = sinal ? lerNumero(sinal) : 0, iv = intervalo ? parseInt(intervalo, 10) : 0;
    const fx = faixas.map((f) => ({ nome: f.nome.trim(), inicio: f.inicio, fim: f.fim })).filter((f) => f.nome || f.inicio || f.fim);
    if (nome.trim().length < 2) return avisar('Digite o nome da locadora.', true);
    if (whats && !telefoneValido(whats)) return avisar('Confira o WhatsApp: precisa ter DDD e número.', true);
    if (Number.isNaN(pd) || pd < 0 || pd > 50) return avisar('Desconto no Pix vai de 0 a 50%.', true);
    if (Number.isNaN(sp) || sp < 0 || sp > 100) return avisar('Sinal vai de 0 a 100%.', true);
    if (!Number.isInteger(iv) || iv < 0 || iv > 600) return avisar('Intervalo vai de 0 a 600 minutos.', true);
    if (fx.some((f) => !f.nome || !f.inicio || !f.fim || toMin(f.fim) <= toMin(f.inicio))) return avisar('Em cada faixa, preencha nome, início e fim (fim depois do início).', true);
    if (fx.length > 8) return avisar('No máximo 8 faixas.', true);
    if (pix.trim() && !pixTipo) return avisar('Escolha o tipo da chave Pix.', true);
    const erroPix = pix.trim() && pixTipo ? validarChave(pixTipo, pix) : null;
    if (erroPix) return avisar(`Chave Pix: ${erroPix}`, true);
    const tx = taxas.map((t) => ({ nome: t.nome.trim(), valor: t.valor.trim() ? lerNumero(t.valor) : 0 })).filter((t, i) => t.nome || taxas[i].valor);
    if (tx.some((t) => !t.nome || Number.isNaN(t.valor) || t.valor < 0 || t.valor > 10000)) return avisar('Em cada região, preencha o nome e o valor da entrega.', true);
    if (new Set(tx.map((t) => t.nome.toLowerCase())).size !== tx.length) return avisar('Tem região de entrega repetida.', true);
    const ga = gratis.trim() ? lerNumero(gratis) : null;
    if (ga !== null && (Number.isNaN(ga) || ga < 0 || ga > 100000)) return avisar('Confira o valor da entrega grátis.', true);
    setSalvando(true);
    const { error } = await supabase.from('lojas').update({
      nome: nome.trim(), whatsapp: soDigitos(whats) || null, cidade: cidade.trim() || null, pix_chave: pix.trim() || null, pix_tipo: pix.trim() ? pixTipo || null : null, taxas_entrega: tx, frete_gratis_acima: ga,
      pix_desconto: pd, sinal_pct: sp, intervalo_min: iv, faixas: fx, contrato: contrato.trim() || null,
    }).eq('id', lojaId);
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Ajustes salvos!'); recarregar();
  }

  return (
    <>
      <ul className="grupo-lista mb">
        <li><Link href="/link">
          <span className="grupo-ic tang">{loja?.logo_path ? <img src={urlFoto(loja.logo_path) ?? undefined} alt="" style={{ width: 30, height: 30, objectFit: 'contain' }} /> : <Ic n="image" />}</span>
          <span className="grow"><b>Logo e aparência do link</b><span>Sua logo, cores, botões e Instagram no link de reservas</span></span>
          <Ic n="chevR" />
        </Link></li>
      </ul>
      <form onSubmit={salvar} noValidate>
        <div className="card">
          <h4>Sua locadora</h4>
          <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} />
          <div className="row2">
            <Campo rotulo="WhatsApp" type="tel" inputMode="tel" value={whats} onChange={(e) => setWhats(e.target.value)} maxLength={20} ajuda="Recebe os pedidos do link." />
            <Campo rotulo="Cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} maxLength={80} placeholder="Ex.: Santa Isabel - SP" />
          </div>
        </div>
        <div className="card">
          <h4>Pagamento</h4>
          <Campo rotulo="Chave Pix" value={pix} onChange={(e) => { setPix(e.target.value); const t = tipoDaChave(e.target.value); if (t) setPixTipo(t); }} maxLength={120} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" ajuda="Vira QR Code e Pix copia e cola na página que você manda para o cliente. Não aparece no link público." />
          <div className="f"><label htmlFor="aj_pt">Tipo da chave</label>
            <select id="aj_pt" className="in" value={pixTipo} onChange={(e) => setPixTipo(e.target.value as TipoPix | '')}><option value="">Escolha</option>{(Object.keys(TIPOS_PIX) as TipoPix[]).map((t) => <option key={t} value={t}>{TIPOS_PIX[t]}</option>)}</select></div>
          <div className="row2">
            <Campo rotulo="Desconto no Pix (%)" inputMode="decimal" value={pixDesc} onChange={(e) => setPixDesc(e.target.value)} placeholder="0" />
            <Campo rotulo="Sinal padrão (%)" inputMode="decimal" value={sinal} onChange={(e) => setSinal(e.target.value)} placeholder="0" />
          </div>
        </div>
        <div className="card">
          <h4>Entrega</h4>
          <p className="hint mb">Cobra entrega? Cadastre as regiões e o cliente escolhe a dele no link. Sem regiões, nada é cobrado.</p>
          {taxas.map((t, i) => (
            <div className="taxa" key={i}>
              <input className="in" placeholder="Bairro ou cidade" maxLength={40} value={t.nome} onChange={(e) => setTaxas((x) => x.map((y, j) => (j === i ? { ...y, nome: e.target.value } : y)))} aria-label="Região" />
              <input className="in" inputMode="decimal" placeholder="R$ 0,00" value={t.valor} onChange={(e) => setTaxas((x) => x.map((y, j) => (j === i ? { ...y, valor: e.target.value } : y)))} aria-label="Valor da entrega" />
              <button type="button" className="x" onClick={() => setTaxas((x) => x.filter((_, j) => j !== i))} aria-label="Remover região">×</button>
            </div>
          ))}
          {taxas.length < 40 && <button type="button" className="btn sm soft" onClick={() => setTaxas((x) => [...x, { nome: '', valor: '' }])}><Ic n="plus" />Adicionar região</button>}
          {taxas.length > 0 && <div className="mt"><Campo rotulo="Entrega grátis a partir de (R$)" inputMode="decimal" value={gratis} onChange={(e) => setGratis(e.target.value)} placeholder="Deixe vazio para sempre cobrar" /></div>}
        </div>
        <div className="card">
          <h4>Horários</h4>
          <Campo rotulo="Intervalo entre festas (minutos)" inputMode="numeric" value={intervalo} onChange={(e) => setIntervalo(e.target.value.replace(/\D/g, ''))} placeholder="0" ajuda="Tempo para desmontar, levar e montar o mesmo brinquedo em outra festa." />
          <div className="lbl" style={{ marginBottom: 8 }}>Faixas de horário (atalhos na reserva e no link)</div>
          <div className="faixas">
            {faixas.map((f, i) => (
              <div className="fx" key={i}>
                <input className="in" placeholder="Nome" maxLength={30} value={f.nome} onChange={(e) => mudarFaixa(i, 'nome', e.target.value)} aria-label="Nome da faixa" />
                <input className="in" type="time" value={f.inicio} onChange={(e) => mudarFaixa(i, 'inicio', e.target.value)} aria-label="Início" />
                <input className="in" type="time" value={f.fim} onChange={(e) => mudarFaixa(i, 'fim', e.target.value)} aria-label="Fim" />
                <button type="button" className="x" onClick={() => setFaixas((x) => x.filter((_, j) => j !== i))} aria-label="Remover faixa">×</button>
              </div>
            ))}
          </div>
          {faixas.length < 8 && <button type="button" className="btn sm soft" onClick={() => setFaixas((x) => [...x, { nome: '', inicio: '', fim: '' }])}><Ic n="plus" />Adicionar faixa</button>}
        </div>
        <div className="card">
          <h4>Contrato</h4>
          <div className="f" style={{ margin: 0 }}><label htmlFor="aj_ct">Condições do termo de locação</label>
            <textarea id="aj_ct" className="in" style={{ minHeight: 220 }} maxLength={5000} value={contrato} onChange={(e) => setContrato(e.target.value)} />
            <span className="hint">É um modelo para você ajustar ao jeito da sua locadora.</span></div>
        </div>
        <Botao type="submit" carregando={salvando} className="btn tang block mt">Salvar ajustes</Botao>
      </form>

      <div className="card mt2">
        <h4>Conta</h4>
        <div className="sm b muted mb">{email}</div>
        <div className="acts-g">
          <button className="btn soft" onClick={() => setFolha('senha')}>Trocar senha</button>
          <button className="btn soft" onClick={async () => { if (confirm('Sair de todos os aparelhos?')) await supabase.auth.signOut({ scope: 'global' }); }}>Sair de todos os aparelhos</button>
        </div>
        <button className="btn danger block mt" onClick={() => setFolha('excluir')}>Excluir minha conta</button>
      </div>
      {folha === 'senha' && <FolhaSenha fechar={() => setFolha(null)} />}
      {folha === 'excluir' && <FolhaExcluir fechar={() => setFolha(null)} />}
    </>
  );
}

function FolhaSenha({ fechar }: { fechar: () => void }) {
  const avisar = useAviso();
  const [s1, setS1] = useState(''); const [s2, setS2] = useState(''); const [salvando, setSalvando] = useState(false);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!avaliarSenha(s1).valida) return avisar('A senha precisa de 8 caracteres, com letra e número.', true);
    if (s1 !== s2) return avisar('As senhas não são iguais.', true);
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: s1 });
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Senha alterada!'); fechar();
  }
  return (
    <Folha titulo="Trocar senha" fechar={fechar}>
      <form onSubmit={salvar} noValidate><div className="card">
        <CampoSenha rotulo="Nova senha" valor={s1} mudar={setS1} mostrarForca autoComplete="new-password" />
        <CampoSenha rotulo="Repita a senha" valor={s2} mudar={setS2} autoComplete="new-password" />
      </div><div className="mfoot"><Botao type="submit" carregando={salvando} className="btn tang grow">Salvar</Botao></div></form>
    </Folha>
  );
}

function FolhaExcluir({ fechar }: { fechar: () => void }) {
  const avisar = useAviso();
  const [txt, setTxt] = useState(''); const [indo, setIndo] = useState(false);
  async function excluir(e: FormEvent) {
    e.preventDefault();
    setIndo(true);
    const { error } = await supabase.rpc('excluir_conta', { confirmacao: txt.trim() });
    setIndo(false);
    if (error) return avisar(mensagemErro(error), true);
    await supabase.auth.signOut();
  }
  return (
    <Folha titulo="Excluir minha conta" fechar={fechar}>
      <form onSubmit={excluir} noValidate>
        <div className="aviso">Isso apaga a locadora, os brinquedos, as reservas, os clientes e o seu login. Não dá para desfazer.</div>
        <div className="card"><Campo rotulo="Digite EXCLUIR para confirmar" value={txt} onChange={(e) => setTxt(e.target.value)} autoComplete="off" /></div>
        <div className="mfoot"><button type="button" className="btn ghost" onClick={fechar}>Voltar</button><Botao type="submit" carregando={indo} disabled={txt.trim() !== 'EXCLUIR'} className="btn danger grow">Excluir de vez</Botao></div>
      </form>
    </Folha>
  );
}
