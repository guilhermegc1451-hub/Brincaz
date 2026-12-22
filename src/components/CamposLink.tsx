import { useState } from 'react';
import { useDados } from '../lib/dados';
import { supabase, mensagemErro } from '../lib/supabase';
import { lerCampos, type Campos, type Modo } from '../lib/campos';
import { Botao, Campo, useAviso } from './UI';

const LINHAS: { k: Exclude<keyof Campos, 'extra_titulo' | 'pagamento' | 'extra'>; t: string; s: string }[] = [
  { k: 'cep', t: 'CEP', s: 'Preenche rua, bairro e cidade sozinho' },
  { k: 'complemento', t: 'Complemento', s: 'Casa, apartamento, bloco' },
  { k: 'referencia', t: 'Ponto de referência', s: 'Ajuda a equipe a chegar certo' },
  { k: 'tipo_evento', t: 'Tipo de evento', s: 'Aniversário, casamento, escola…' },
  { k: 'obs', t: 'Observações', s: 'Espaço livre para o cliente escrever' },
];
const MODOS: [Modo, string][] = [['nao', 'Não pedir'], ['opcional', 'Opcional'], ['obrigatorio', 'Obrigatório']];

function Seg({ valor, mudar, opcoes, rotulo }: { valor: string; mudar: (v: Modo) => void; opcoes: [Modo, string][]; rotulo: string }) {
  return <div className="seg" role="group" aria-label={rotulo}>{opcoes.map(([v, t]) => <button type="button" key={v} aria-pressed={valor === v} onClick={() => mudar(v)}>{t}</button>)}</div>;
}

export function CamposLink() {
  const { loja, recarregar } = useDados();
  const avisar = useAviso();
  const [c, setC] = useState<Campos>(() => lerCampos((loja as unknown as { campos?: unknown })?.campos));
  const [salvando, setSalvando] = useState(false);
  const mudar = <K extends keyof Campos>(k: K, v: Campos[K]) => setC((x) => ({ ...x, [k]: v }));

  async function salvar() {
    const titulo = (c.extra_titulo ?? '').trim();
    if (c.extra !== 'nao' && titulo.length < 2) return avisar('Escreva a sua pergunta ou escolha "Não pedir".', true);
    setSalvando(true);
    const { error } = await supabase.from('lojas').update({ campos: { ...c, extra_titulo: titulo || null } }).eq('id', loja!.id);
    setSalvando(false);
    if (error) return avisar(mensagemErro(error), true);
    avisar('Campos salvos! Já valem no seu link.'); recarregar();
  }

  return (
    <div className="card">
      <h4>Dados que o cliente preenche</h4>
      <p className="sm muted">Nome, WhatsApp, rua, número, bairro e cidade são sempre pedidos. Escolha o resto:</p>
      <div className="campos-l">
        {LINHAS.map((l) => (
          <div className="campo-l" key={l.k}>
            <span><b>{l.t}</b><span className="hint">{l.s}</span></span>
            <Seg rotulo={l.t} valor={c[l.k]} mudar={(v) => mudar(l.k, v)} opcoes={MODOS} />
          </div>
        ))}
        <div className="campo-l">
          <span><b>Forma de pagamento</b><span className="hint">Pix, dinheiro, cartão</span></span>
          <Seg rotulo="Forma de pagamento" valor={c.pagamento} mudar={(v) => mudar('pagamento', v === 'nao' ? 'nao' : 'opcional')} opcoes={[['nao', 'Não pedir'], ['opcional', 'Pedir']]} />
        </div>
        <div className="campo-l">
          <span><b>Pergunta sua</b><span className="hint">Ex.: "Tem tomada a menos de 10 m?"</span></span>
          <Seg rotulo="Pergunta sua" valor={c.extra} mudar={(v) => mudar('extra', v)} opcoes={MODOS} />
        </div>
        {c.extra !== 'nao' && <Campo rotulo="Sua pergunta" value={c.extra_titulo ?? ''} onChange={(e) => mudar('extra_titulo', e.target.value)} maxLength={60} placeholder="Tem tomada a menos de 10 m?" />}
      </div>
      <Botao type="button" carregando={salvando} onClick={salvar} className="btn block mt">Salvar campos</Botao>
    </div>
  );
}
