import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Ic } from './Icones';
import { avaliarSenha } from '../lib/formato';
import type { StatusReserva } from '../lib/supabase';

/* ---------- Campo com rótulo visível e erro perto do campo ---------- */
interface CampoProps extends InputHTMLAttributes<HTMLInputElement> { rotulo: string; erro?: string; ajuda?: string }
export function Campo({ rotulo, erro, ajuda, id, ...rest }: CampoProps) {
  const auto = useId();
  const cid = id ?? auto;
  return (
    <div className="f">
      <label htmlFor={cid}>{rotulo}</label>
      <input id={cid} className="in" aria-invalid={erro ? true : undefined} aria-describedby={erro || ajuda ? `${cid}-d` : undefined} {...rest} />
      {erro ? <span id={`${cid}-d`} className="erro-campo" role="alert">{erro}</span> : ajuda ? <span id={`${cid}-d`} className="hint">{ajuda}</span> : null}
    </div>
  );
}

/* ---------- Senha com mostrar/esconder e medidor de força ---------- */
export function CampoSenha({ rotulo, valor, mudar, erro, mostrarForca, autoComplete }: {
  rotulo: string; valor: string; mudar: (v: string) => void; erro?: string; mostrarForca?: boolean; autoComplete: string;
}) {
  const [ver, setVer] = useState(false);
  const id = useId();
  const f = avaliarSenha(valor);
  return (
    <div className="f">
      <label htmlFor={id}>{rotulo}</label>
      <div className="pass">
        <input id={id} className="in" type={ver ? 'text' : 'password'} value={valor} onChange={(e) => mudar(e.target.value)}
          autoComplete={autoComplete} maxLength={72} required aria-invalid={erro ? true : undefined} />
        <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}><Ic n="eye" /></button>
      </div>
      {erro && <span className="erro-campo" role="alert">{erro}</span>}
      {mostrarForca && valor.length > 0 && (
        <>
          <div className="forca" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={i < f.pontos ? 'on' : ''} />)}</div>
          <ul className="regras">{f.regras.map((r) => <li key={r.texto} className={r.ok ? 'ok' : ''}>{r.ok ? '✓' : '•'} {r.texto}</li>)}</ul>
        </>
      )}
    </div>
  );
}

/* ---------- Botão com carregamento ---------- */
export function Botao({ carregando, children, className = 'btn tang', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { carregando?: boolean }) {
  return (
    <button className={className} disabled={carregando || rest.disabled} aria-busy={carregando || undefined} {...rest}>
      {carregando ? <span className="girando" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

/* ---------- Interruptor ---------- */
export function Interruptor({ titulo, ajuda, marcado, mudar }: { titulo: string; ajuda?: string; marcado: boolean; mudar: (v: boolean) => void }) {
  return (
    <label className="sw">
      <span><b>{titulo}</b>{ajuda && <span className="hint">{ajuda}</span>}</span>
      <input type="checkbox" className="tg" checked={marcado} onChange={(e) => mudar(e.target.checked)} />
    </label>
  );
}

/* ---------- Contador − n + ---------- */
export function Contador({ valor, mudar, max, rotulo }: { valor: number; mudar: (v: number) => void; max?: number; rotulo: string }) {
  const podeMais = max === undefined || valor < max;
  return (
    <div className="step" role="group" aria-label={rotulo}>
      <button type="button" onClick={() => mudar(Math.max(0, valor - 1))} aria-label={`Menos ${rotulo}`} disabled={valor <= 0} style={valor <= 0 ? { opacity: 0.4 } : undefined}>−</button>
      <b aria-live="polite">{valor}</b>
      <button type="button" className="mais1" onClick={() => podeMais && mudar(valor + 1)} disabled={!podeMais} style={!podeMais ? { opacity: 0.35 } : undefined} aria-label={`Mais ${rotulo}`}>+</button>
    </div>
  );
}

/* ---------- Situação da reserva ---------- */
export const STATUS: Record<StatusReserva, [string, string]> = {
  pre_reserva: ['Pré-reserva', 'p-pre'], confirmada: ['Confirmada', 'p-conf'], concluida: ['Concluída', 'p-conc'], cancelada: ['Cancelada', 'p-canc'],
};
export function Situacao({ s }: { s: StatusReserva }) { const x = STATUS[s]; return <span className={`pill ${x[1]}`}>{x[0]}</span>; }

/* ---------- Folha (modal) acessível ---------- */
export function Folha({ titulo, fechar, children, larga }: { titulo: string; fechar: () => void; children: ReactNode; larga?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const tid = useId();
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const el = ref.current;
    el?.querySelector<HTMLElement>('input, select, textarea, button:not([data-fechar])')?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar();
      if (e.key === 'Tab' && el) {
        const f = el.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]');
        if (!f.length) return;
        const primeiro = f[0], ultimo = f[f.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
      }
    };
    document.addEventListener('keydown', tecla);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = ''; anterior?.focus?.({ preventScroll: true }); };
  }, [fechar]);
  return (
    <div id="modal" className="open">
      <div className="mbg" onMouseDown={fechar} />
      <div className={`mbox${larga ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={tid} ref={ref}>
        <div className="mh"><h3 id={tid}>{titulo}</h3><button className="x" data-fechar onClick={fechar} aria-label="Fechar">×</button></div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Avisos (toast) ---------- */
type Aviso = { id: number; texto: string; erro?: boolean };
const AvisoCtx = createContext<(texto: string, erro?: boolean) => void>(() => {});
export const useAviso = () => useContext(AvisoCtx);
export function Avisos({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Aviso[]>([]);
  const avisar = useCallback((texto: string, erro?: boolean) => {
    const id = Date.now() + Math.random();
    setLista((l) => [...l.slice(-2), { id, texto, erro }]);
    setTimeout(() => setLista((l) => l.filter((a) => a.id !== id)), erro ? 5000 : 3000);
  }, []);
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {lista.map((a) => <div key={a.id} className={`aviso-t${a.erro ? ' erro' : ''}`}>{a.texto}</div>)}
      </div>
    </AvisoCtx.Provider>
  );
}

/* ---------- Estado vazio ---------- */
export function Vazio({ ilustracao, titulo, texto, acao }: { ilustracao: ReactNode; titulo: string; texto: string; acao?: ReactNode }) {
  return (
    <div className="empty">
      <div style={{ width: 150, height: 110, margin: '0 auto' }}>{ilustracao}</div>
      <h4>{titulo}</h4>
      <p>{texto}</p>
      {acao}
    </div>
  );
}
