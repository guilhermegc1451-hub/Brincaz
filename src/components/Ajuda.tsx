import { useMemo, useState } from 'react';
import { WHATSAPP_SUPORTE } from '../lib/config';
import { ONDE, PERGUNTAS, buscar } from '../lib/ajuda';
import { linkWhatsApp } from '../lib/formato';
import { abrirSugestao, irPara } from '../lib/rota';
import { Ic } from './Icones';
import { Folha } from './UI';

const SUGESTOES_BUSCA = ['sinal', 'manutenção', 'link', 'contrato', 'fim de semana'];

/** Central de Ajuda: "onde fica?" com atalho para a tela + perguntas frequentes. */
export function FolhaAjuda({ fechar }: { fechar: () => void }) {
  const [q, setQ] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const onde = useMemo(() => buscar(ONDE, (i) => `${i.titulo} ${i.termos} ${i.caminho}`, q), [q]);
  const perguntas = useMemo(() => buscar(PERGUNTAS, (i) => `${i.p} ${i.r}`, q), [q]);
  const nada = q.trim() && !onde.length && !perguntas.length;

  const ir = (href: string) => { fechar(); irPara(href); };
  const sugerir = () => { fechar(); setTimeout(abrirSugestao, 50); };

  return (
    <Folha titulo="Como podemos ajudar?" fechar={fechar} larga>
      <label className="ajuda-busca">
        <Ic n="busca" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar na ajuda" placeholder="O que você está procurando?" autoComplete="off" enterKeyHint="search" />
      </label>
      {!q && (
        <div className="chips" style={{ marginTop: 10 }}>
          {SUGESTOES_BUSCA.map((s) => <button key={s} type="button" className="chip" onClick={() => setQ(s)}>{s}</button>)}
        </div>
      )}

      {nada ? (
        <div className="ajuda-nada">
          <b>Não achamos “{q}”.</b>
          <p>Tente outra palavra, ou mande sua dúvida pra gente.</p>
        </div>
      ) : (
        <>
          {onde.length > 0 && (
            <section className="ajuda-bloco">
              <h4>Onde fica</h4>
              <ul className="onde">
                {onde.map((i) => (
                  <li key={i.titulo}>
                    <button type="button" onClick={() => ir(i.href)}>
                      <span className="grow">
                        <b>{i.titulo}</b>
                        <span className="cam">{i.caminho}</span>
                        <span className="pas">{i.passos}</span>
                      </span>
                      <span className="ir">Abrir<Ic n="chevR" /></span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {perguntas.length > 0 && (
            <section className="ajuda-bloco">
              <h4>Perguntas frequentes</h4>
              <div className="faq-mini">
                {perguntas.map((p) => (
                  <div key={p.p} className={aberta === p.p ? 'on' : ''}>
                    <button type="button" aria-expanded={aberta === p.p} onClick={() => setAberta(aberta === p.p ? null : p.p)}>{p.p}<span aria-hidden="true">{aberta === p.p ? '–' : '+'}</span></button>
                    {aberta === p.p && <p>{p.r}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <div className="ajuda-fim">
        {WHATSAPP_SUPORTE && (
          <a className="btn soft" href={linkWhatsApp(WHATSAPP_SUPORTE, `Oi! Preciso de ajuda no BRINCAZ${q ? `: ${q}` : '.'}`)} target="_blank" rel="noopener noreferrer"><Ic n="wa" />Falar com o suporte</a>
        )}
        <button type="button" className="btn ghost" onClick={sugerir}><Ic n="ideia" />Enviar sugestão</button>
      </div>
    </Folha>
  );
}
