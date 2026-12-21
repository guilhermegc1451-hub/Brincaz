import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

// "Não sou robô" da Cloudflare (opcional). A chave do site é pública; a secreta fica só no Supabase.
// Chave pública do widget "brincaz" na Cloudflare (pode ser trocada pela variável VITE_TURNSTILE_SITEKEY na Vercel).
export const TURNSTILE_SITEKEY = ((import.meta.env.VITE_TURNSTILE_SITEKEY as string | undefined) || '0x4AAAAAAG60wGdRZogBAaVw').trim();

type Api = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id: string) => void; remove: (id: string) => void };
declare global { interface Window { turnstile?: Api } }

let carregando: Promise<Api> | null = null;
function carregar(): Promise<Api> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!carregando) {
    carregando = new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = () => (window.turnstile ? ok(window.turnstile) : falha(new Error('turnstile')));
      s.onerror = () => { carregando = null; falha(new Error('turnstile')); };
      document.head.appendChild(s);
    });
  }
  return carregando;
}

export interface TurnstileRef { reset: () => void }

/** Cada token vale uma vez: depois de cada tentativa, chame reset(). */
export const Turnstile = forwardRef<TurnstileRef, { acao: string; onToken: (t: string | null) => void; onErro?: () => void }>(
  function Turnstile({ acao, onToken, onErro }, ref) {
    const caixa = useRef<HTMLDivElement>(null);
    const id = useRef<string | null>(null);
    const cb = useRef({ onToken, onErro });
    cb.current = { onToken, onErro };
    useImperativeHandle(ref, () => ({ reset: () => { cb.current.onToken(null); if (id.current && window.turnstile) window.turnstile.reset(id.current); } }), []);
    useEffect(() => {
      let vivo = true;
      carregar().then((t) => {
        if (!vivo || !caixa.current) return;
        id.current = t.render(caixa.current, {
          sitekey: TURNSTILE_SITEKEY, action: acao, language: 'pt-br', theme: 'light', size: 'flexible',
          callback: (tok: string) => cb.current.onToken(tok),
          'expired-callback': () => cb.current.onToken(null),
          'error-callback': () => { cb.current.onToken(null); cb.current.onErro?.(); },
        });
      }).catch(() => cb.current.onErro?.());
      return () => {
        vivo = false;
        if (id.current && window.turnstile) { try { window.turnstile.remove(id.current); } catch { /* já removido */ } }
        id.current = null;
      };
    }, [acao]);
    return <div ref={caixa} className="turnstile" />;
  },
);
