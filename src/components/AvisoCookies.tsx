import { useState } from 'react';
import { irPara } from '../lib/rota';

const CHAVE = 'brincaz:cookies';
export const cookiesRespondido = () => { try { return !!localStorage.getItem(CHAVE); } catch { return true; } };

// O BRINCAZ usa só armazenamento essencial (login e preferências). Sem propaganda nem rastreamento.
export function AvisoCookies() {
  const [aberto, setAberto] = useState(() => !cookiesRespondido());
  if (!aberto) return null;
  const ok = () => {
    try { localStorage.setItem(CHAVE, JSON.stringify({ essenciais: true, em: new Date().toISOString() })); } catch { /* ignora */ }
    setAberto(false);
  };
  return (
    <aside className="cookie" role="region" aria-label="Aviso de cookies">
      <span className="grow">Usamos só o essencial: manter você conectado e lembrar suas preferências. Nada de propaganda ou rastreamento. <a className="link" href="/privacidade" onClick={(e) => { e.preventDefault(); irPara('/privacidade'); }}>Saiba mais</a></span>
      <button className="btn sm" onClick={ok}>Entendi</button>
    </aside>
  );
}
