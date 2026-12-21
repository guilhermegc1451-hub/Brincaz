import { useState } from 'react';
import { mensagemErro, supabase } from '../lib/supabase';
import { useDados } from '../lib/dados';
import { Botao, Folha, useAviso } from './UI';

export const TIPOS_SUGESTAO: Record<string, string> = { sugestao: 'Sugestão', problema: 'Problema', elogio: 'Elogio', outro: 'Outro' };
const EXEMPLOS: Record<string, string> = {
  sugestao: 'Ex.: seria bom poder…',
  problema: 'Ex.: quando eu toco em Confirmar, a tela…',
  elogio: 'Ex.: o link de reservas me ajudou a…',
  outro: 'Escreva aqui',
};

/** Folha para a locadora mandar sugestão, problema ou elogio para a equipe do BRINCAZ. */
export function FolhaSugestao({ fechar }: { fechar: () => void }) {
  const { loja } = useDados();
  const avisar = useAviso();
  const [tipo, setTipo] = useState('sugestao');
  const [nota, setNota] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    if (msg.trim().length < 5) { setErro('Escreva pelo menos uma frase.'); return; }
    if (!loja) return;
    setErro('');
    setEnviando(true);
    const { error } = await supabase.from('sugestoes').insert({
      loja_id: loja.id, tipo, nota, mensagem: msg.trim().slice(0, 2000), pagina: location.pathname.slice(0, 120),
    });
    setEnviando(false);
    if (error) { avisar(mensagemErro(error), true); return; }
    avisar('Mensagem enviada. Obrigado por ajudar a melhorar o BRINCAZ!');
    fechar();
  }

  return (
    <Folha titulo="Ajude a melhorar o BRINCAZ" fechar={fechar}>
      <form onSubmit={(e) => { e.preventDefault(); enviar(); }} noValidate>
        <p className="muted b sm mb">Conte o que faltou, o que deu errado ou o que você gostou. A gente lê todas.</p>
        <div className="chips" role="radiogroup" aria-label="Tipo de mensagem">
          {Object.entries(TIPOS_SUGESTAO).map(([v, r]) => (
            <button key={v} type="button" role="radio" aria-checked={tipo === v} className={`chip${tipo === v ? ' on' : ''}`} onClick={() => setTipo(v)}>{r}</button>
          ))}
        </div>
        <div className="f">
          <span className="lbl" id="nota-rot">Sua nota para o BRINCAZ (opcional)</span>
          <div className="estrelas" role="radiogroup" aria-labelledby="nota-rot">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={nota === n} aria-label={`${n} de 5`}
                className={nota !== null && n <= nota ? 'on' : ''} onClick={() => setNota(nota === n ? null : n)}>★</button>
            ))}
          </div>
        </div>
        <div className="f">
          <label htmlFor="sug-msg">Sua mensagem</label>
          <textarea id="sug-msg" className="in" rows={5} value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={2000}
            aria-invalid={erro ? true : undefined} aria-describedby={erro ? 'sug-erro' : undefined} placeholder={EXEMPLOS[tipo]} />
          {erro && <span id="sug-erro" className="erro-campo" role="alert">{erro}</span>}
        </div>
        <Botao type="submit" carregando={enviando} className="btn tang block">Enviar mensagem</Botao>
      </form>
    </Folha>
  );
}
