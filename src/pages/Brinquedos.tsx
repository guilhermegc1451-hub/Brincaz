import { useState, type FormEvent } from 'react';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro, urlFoto, type Brinquedo, type Categoria } from '../lib/supabase';
import { hojeISO, lerNumero, moeda } from '../lib/formato';
import { ATIVAS } from '../lib/regras';
import { useUsoPlano } from '../lib/planos';
import { comprimir } from '../lib/imagem';
import { CATEGORIAS, FotoBrinquedo, Ilustracao, nomeCategoria } from '../components/Ilustracao';
import { Botao, Campo, Folha, Interruptor, useAviso, Vazio } from '../components/UI';
import { Ic } from '../components/Icones';

export function Brinquedos() {
  const { brinquedos } = useDados();
  const [aberto, setAberto] = useState<Brinquedo | 'novo' | null>(null);
  const [prontos, setProntos] = useState(false);
  if (!brinquedos.length) return (
    <>
      <Vazio ilustracao={<Ilustracao c="inflavel" />} titulo="Cadastre seu primeiro brinquedo"
        texto="Marque na lista os que você tem e coloque o preço. As fotos você põe depois."
        acao={<div className="flex wrap" style={{ justifyContent: 'center' }}><button className="btn tang" onClick={() => setProntos(true)}><Ic n="check" />Escolher de uma lista</button><button className="btn soft" onClick={() => setAberto('novo')}><Ic n="plus" />Cadastrar um por um</button></div>} />
      {prontos && <FolhaProntos fechar={() => setProntos(false)} />}
      {aberto && <FolhaBrinquedo b={aberto === 'novo' ? null : aberto} fechar={() => setAberto(null)} />}
    </>
  );
  return (
    <>
      <div className="flex between mb"><span className="muted b sm">{brinquedos.length} brinquedo{brinquedos.length > 1 ? 's' : ''}</span><button className="btn sm tang" onClick={() => setAberto('novo')}><Ic n="plus" />Adicionar</button></div>
      <div className="toys">
        {brinquedos.map((b) => (
          <button key={b.id} className={`toy${b.ativo === false ? ' off' : ''}`} onClick={() => setAberto(b)} style={{ textAlign: 'left', font: 'inherit', color: 'inherit' }}>
            <div className="ph"><FotoBrinquedo b={b} /></div>
            {b.manutencao ? <span className="pill p-warn tag">manutenção</span> : b.ativo === false ? <span className="pill p-conc tag">escondido do link</span> : null}
            <div className="tx"><b>{b.nome}</b><span className="xs muted b">{nomeCategoria(b.categoria)} · {b.quantidade} un.</span><span className="pr">{moeda(b.preco)}</span></div>
          </button>
        ))}
      </div>
      {aberto && <FolhaBrinquedo b={aberto === 'novo' ? null : aberto} fechar={() => setAberto(null)} />}
    </>
  );
}

const PRONTOS: [string, Categoria][] = [
  ['Pula-pula inflável', 'inflavel'], ['Castelo inflável', 'inflavel'], ['Cama elástica', 'cama'], ['Tobogã inflável', 'toboga'], ['Escorregador infantil', 'toboga'],
  ['Piscina de bolinhas', 'piscina'], ['Futebol de sabão', 'inflavel'], ['Gangorra', 'gangorra'], ['Balanço', 'gangorra'], ['Pebolim', 'outro'], ['Air game', 'outro'],
  ['Mesa de ping-pong', 'outro'], ['Algodão-doce', 'outro'], ['Pipoqueira', 'outro'], ['Mesa com 4 cadeiras', 'mesa'], ['Mesa infantil', 'mesa'],
];

/** Cadastro rápido: marca os brinquedos mais comuns e põe preço e quantidade de uma vez. */
function FolhaProntos({ fechar }: { fechar: () => void }) {
  const { loja, recarregar } = useDados();
  const { uso } = useUsoPlano();
  const avisar = useAviso();
  const [sel, setSel] = useState<Record<string, { preco: string; qtd: string }>>({});
  const [salvando, setSalvando] = useState(false);
  const n = Object.keys(sel).length;
  const max = !uso || uso.completo ? 99 : Math.max(0, uso.limite_brinquedos - uso.brinquedos);
  const alternar = (nome: string) => setSel((s) => {
    if (s[nome]) { const { [nome]: _, ...r } = s; return r; }
    if (Object.keys(s).length >= max) { avisar(`Seu plano vai até ${uso?.limite_brinquedos} brinquedos. Dá para mudar em Mais › Planos.`, true); return s; }
    return { ...s, [nome]: { preco: '', qtd: '1' } };
  });
  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!loja) return;
    const linhas = PRONTOS.filter(([nome]) => sel[nome]).map(([nome, categoria]) => ({ loja_id: loja.id, nome, categoria, preco: lerNumero(sel[nome].preco), quantidade: parseInt(sel[nome].qtd, 10) }));
    const ruim = linhas.find((l) => Number.isNaN(l.preco) || l.preco < 0 || l.preco > 100000 || !(l.quantidade >= 1 && l.quantidade <= 999));
    if (ruim) return avisar(`Confira o preço e a quantidade de “${ruim.nome}”.`, true);
    setSalvando(true);
    const { error } = await supabase.from('brinquedos').insert(linhas);
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar(linhas.length === 1 ? 'Brinquedo cadastrado!' : `${linhas.length} brinquedos cadastrados!`);
    fechar();
    await recarregar();
  }
  return (
    <Folha titulo="Quais você tem?" fechar={fechar}>
      <form onSubmit={salvar} noValidate>
        <div className="card prontos">
          {PRONTOS.map(([nome, c]) => {
            const x = sel[nome];
            return (
              <div key={nome} className={`pronto${x ? ' on' : ''}`}>
                <label><input type="checkbox" checked={!!x} onChange={() => alternar(nome)} /><span className="ph"><Ilustracao c={c} /></span><b>{nome}</b></label>
                {x && <div className="pronto-c">
                  <label><span>Preço (R$)</span><input className="in" inputMode="decimal" placeholder="0,00" value={x.preco} onChange={(e) => setSel((s) => ({ ...s, [nome]: { ...x, preco: e.target.value } }))} /></label>
                  <label><span>Quantos iguais</span><input className="in" inputMode="numeric" value={x.qtd} onChange={(e) => setSel((s) => ({ ...s, [nome]: { ...x, qtd: e.target.value.replace(/\D/g, '') } }))} /></label>
                </div>}
              </div>
            );
          })}
        </div>
        <div className="mfoot"><Botao type="submit" carregando={salvando} disabled={!n} className="btn tang grow">{n ? `Cadastrar ${n} ${n === 1 ? 'brinquedo' : 'brinquedos'}` : 'Marque os seus brinquedos'}</Botao></div>
      </form>
    </Folha>
  );
}

function FolhaBrinquedo({ b, fechar }: { b: Brinquedo | null; fechar: () => void }) {
  const { loja, reservas, recarregar } = useDados();
  const avisar = useAviso();
  const [nome, setNome] = useState(b?.nome ?? '');
  const [categoria, setCategoria] = useState<Categoria>(b?.categoria ?? 'inflavel');
  const [preco, setPreco] = useState(b ? String(b.preco).replace('.', ',') : '');
  const [qtd, setQtd] = useState(String(b?.quantidade ?? 1));
  const [descricao, setDescricao] = useState(b?.descricao ?? '');
  const [ativo, setAtivo] = useState(b?.ativo !== false);
  const [manutencao, setManutencao] = useState(b?.manutencao ?? false);
  const [fotoPath, setFotoPath] = useState<string | null>(b?.foto_path ?? null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);

  function escolher(f: File | undefined) {
    if (!f) return;
    if (!/^image\//.test(f.type)) return avisar('Escolha uma imagem (JPG ou PNG).', true);
    setArquivo(f);
    setPrevia(URL.createObjectURL(f));
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const p = lerNumero(preco), q = parseInt(qtd, 10);
    const er: Record<string, string> = {};
    if (!nome.trim()) er.nome = 'Digite o nome do brinquedo.';
    if (Number.isNaN(p) || p < 0 || p > 100000) er.preco = 'Digite um preço válido.';
    if (!Number.isInteger(q) || q < 1 || q > 999) er.qtd = 'De 1 a 999.';
    setErros(er);
    if (Object.keys(er).length || !loja) return;
    setSalvando(true);
    try {
      let path = fotoPath;
      if (arquivo) {
        const blob = await comprimir(arquivo);
        const novo = `${loja.id}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage.from('brinquedos').upload(novo, blob, { contentType: 'image/jpeg', upsert: false });
        if (error) throw error;
        path = novo;
      }
      const row = { nome: nome.trim(), categoria, preco: p, quantidade: q, descricao: descricao.trim() || null, ativo, manutencao, foto_path: path };
      const { error } = b ? await supabase.from('brinquedos').update(row).eq('id', b.id) : await supabase.from('brinquedos').insert({ ...row, loja_id: loja.id });
      if (error) throw error;
      if (b?.foto_path && b.foto_path !== path) await supabase.storage.from('brinquedos').remove([b.foto_path]);
      avisar('Brinquedo salvo!');
      await recarregar();
      fechar();
    } catch (err) {
      avisar(mensagemErro(err), true);
    } finally { setSalvando(false); }
  }

  async function excluir() {
    if (!b) return;
    const futuras = reservas.filter((r) => ATIVAS.includes(r.status) && r.data >= hojeISO() && r.reserva_ocupa.some((o) => o.brinquedo_id === b.id)).length;
    if (!confirm(futuras ? `Esse brinquedo está em ${futuras} reserva(s) futura(s). Excluir mesmo assim? (Dica: dá para só esconder do link.)` : 'Excluir este brinquedo?')) return;
    const { error } = await supabase.from('brinquedos').delete().eq('id', b.id);
    if (error) return avisar(mensagemErro(error), true);
    if (b.foto_path) await supabase.storage.from('brinquedos').remove([b.foto_path]);
    avisar('Brinquedo excluído.');
    await recarregar();
    fechar();
  }

  const foto = previa ?? urlFoto(fotoPath);
  return (
    <Folha titulo={b ? 'Editar brinquedo' : 'Novo brinquedo'} fechar={fechar}>
      <form onSubmit={salvar} noValidate>
        <div className="card">
          <div className="fotoin mb">
            <div className="ph">{foto ? <img src={foto} alt="" /> : <Ilustracao c={categoria} />}</div>
            <div>
              <label className="btn sm soft" style={{ cursor: 'pointer' }}><Ic n="plus" />{foto ? 'Trocar foto' : 'Adicionar foto'}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" hidden onChange={(e) => escolher(e.target.files?.[0])} /></label>
              {foto && <button type="button" className="btn sm ghost mt" style={{ display: 'flex' }} onClick={() => { setFotoPath(null); setArquivo(null); setPrevia(null); }}>Remover foto</button>}
              <p className="hint" style={{ marginTop: 6 }}>Foto real do brinquedo montado vende mais.</p>
            </div>
          </div>
          <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} erro={erros.nome} maxLength={80} placeholder="Ex.: Pula-pula castelo médio" />
          <div className="f"><label htmlFor="bf_cat">Tipo</label>
            <select id="bf_cat" className="in" value={categoria} onChange={(e) => setCategoria(e.target.value as Categoria)}>{CATEGORIAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
          <div className="row2">
            <Campo rotulo="Preço da locação (R$)" inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} erro={erros.preco} placeholder="0,00" />
            <Campo rotulo="Quantos iguais você tem" inputMode="numeric" value={qtd} onChange={(e) => setQtd(e.target.value.replace(/\D/g, ''))} erro={erros.qtd} />
          </div>
          <div className="f" style={{ margin: 0 }}><label htmlFor="bf_desc">Descrição</label>
            <textarea id="bf_desc" className="in" maxLength={400} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Tamanho, idade indicada, quantas crianças por vez, se precisa de tomada..." /></div>
        </div>
        <div className="card">
          <Interruptor titulo="Aparece no link de reservas" ajuda="Desligue para esconder dos clientes" marcado={ativo} mudar={setAtivo} />
          <Interruptor titulo="Em manutenção" ajuda="Bloqueia novas reservas até voltar" marcado={manutencao} mudar={setManutencao} />
        </div>
        <div className="mfoot">
          {b && <button type="button" className="btn danger" onClick={excluir} aria-label="Excluir brinquedo"><Ic n="trash" /></button>}
          <Botao type="submit" carregando={salvando} className="btn tang grow">Salvar brinquedo</Botao>
        </div>
      </form>
    </Folha>
  );
}
