import { useState } from 'react';
import { irPara } from '../lib/rota';

const CHAVE = 'brincaz:cookies';
export const cookiesRespondido = () => { try { return !!localStorage.getItem(CHAVE); } catch { return true; } };

// Essenciais (login e preferências) sempre. Marketing (pixel da Meta nas páginas de divulgação do BRINCAZ)
// só se a pessoa aceitar. Nos links de reserva das locadoras não há pixel, então ali o aviso é só informativo.
export function AvisoCookies({ marketing = false }: { marketing?: boolean }) {
  const [aberto, setAberto] = useState(() => !cookiesRespondido());
  if (!aberto) return null;
  const escolher = (aceitou: boolean) => {
    try { localStorage.setItem(CHAVE, JSON.stringify({ essenciais: true, marketing: aceitou, em: new Date().toISOString() })); } catch { /* ignora */ }
    setAberto(false);
    window.dispatchEvent(new Event('brincaz:cookies'));
  };
  const saibaMais = <a className="link" href="/privacidade" onClick={(e) => { e.preventDefault(); irPara('/privacidade'); }}>Saiba mais</a>;
  if (!marketing) {
    return (
      <aside className="cookie" role="region" aria-label="Aviso de cookies">
        <span className="grow">Usamos só o essencial: manter você conectado e lembrar suas preferências. {saibaMais}</span>
        <button className="btn sm" onClick={() => escolher(false)}>Entendi</button>
      </aside>
    );
  }
  return (
    <aside className="cookie cookie-escolha" role="region" aria-label="Aviso de cookies">
      <span className="grow">Usamos cookies essenciais para manter você conectado. Com a sua permissão, também usamos o pixel da Meta nesta página para medir nossos anúncios. {saibaMais}</span>
      <div className="cookie-acoes">
        <button className="btn sm soft" onClick={() => escolher(false)}>Só essenciais</button>
        <button className="btn sm" onClick={() => escolher(true)}>Aceitar</button>
      </div>
    </aside>
  );
}
