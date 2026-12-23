import { useEffect, useState } from 'react';

// Roteador simples com URLs limpas. A Vercel devolve o index.html para qualquer rota.
export function irPara(caminho: string, substituir = false) {
  if (caminho === location.pathname + location.search) return;
  if (substituir) history.replaceState(null, '', caminho);
  else history.pushState(null, '', caminho);
  window.dispatchEvent(new Event('brincaz:rota'));
  window.scrollTo({ top: 0 });
}

export function useRota() {
  const [caminho, setCaminho] = useState(location.pathname);
  useEffect(() => {
    const atualizar = () => setCaminho(location.pathname);
    window.addEventListener('popstate', atualizar);
    window.addEventListener('brincaz:rota', atualizar);
    return () => { window.removeEventListener('popstate', atualizar); window.removeEventListener('brincaz:rota', atualizar); };
  }, []);
  return caminho;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const param = (nome: string) => new URLSearchParams(location.search).get(nome);

export type Tela =
  | { nome: 'hoje' } | { nome: 'agenda' } | { nome: 'reservas' }
  | { nome: 'reserva'; id: string } | { nome: 'nova' } | { nome: 'editar'; id: string } | { nome: 'contrato'; id: string } | { nome: 'recibo'; id: string }
  | { nome: 'brinquedos' } | { nome: 'combos' } | { nome: 'precos' } | { nome: 'clientes' } | { nome: 'mensagens' }
  | { nome: 'link' } | { nome: 'ajustes' } | { nome: 'mais' } | { nome: 'sugestoes' } | { nome: 'planos' } | { nome: 'equipe' } | { nome: 'dinheiro' };

export const TELAS_PAINEL = ['hoje', 'agenda', 'reservas', 'brinquedos', 'combos', 'precos', 'clientes', 'mensagens', 'link', 'ajustes', 'mais', 'sugestoes', 'planos', 'equipe', 'dinheiro'];

export function lerTela(caminho: string): Tela | null {
  const p = caminho.split('/').filter(Boolean);
  if (p[0] === 'reservas' && p[1] === 'nova') return { nome: 'nova' };
  if (p[0] === 'reservas' && p[1] && UUID.test(p[1])) {
    if (p[2] === 'editar') return { nome: 'editar', id: p[1] };
    if (p[2] === 'contrato') return { nome: 'contrato', id: p[1] };
    if (p[2] === 'recibo') return { nome: 'recibo', id: p[1] };
    return { nome: 'reserva', id: p[1] };
  }
  if (p.length === 1 && TELAS_PAINEL.includes(p[0])) return { nome: p[0] } as Tela;
  return null;
}

/** Link público de reservas: /l/<link-da-locadora> */
export function slugVitrine(caminho: string): string | null {
  const p = caminho.split('/').filter(Boolean);
  return p[0] === 'l' && p[1] && /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(p[1]) ? p[1] : p[0] === 'l' ? '' : null;
}

/** Página da reserva do cliente: /r/<código secreto> */
export function tokenReserva(caminho: string): string | null {
  const p = caminho.split('/').filter(Boolean);
  return p[0] === 'r' ? (p[1] && UUID.test(p[1]) ? p[1] : '') : null;
}

/** Abre a Central de Ajuda ou a folha de sugestão de qualquer lugar do painel. */
export const abrirAjuda = () => window.dispatchEvent(new Event('brincaz:ajuda'));
export const abrirSugestao = () => window.dispatchEvent(new Event('brincaz:sugestao'));
