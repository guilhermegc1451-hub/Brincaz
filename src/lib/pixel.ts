// Meta Pixel do BRINCAZ (anúncios do Facebook/Instagram). Separado do VEIO.
// Só carrega com o consentimento do visitante e só nas páginas de divulgação:
// nunca dentro do painel nem nos links de reserva das locadoras.
const PIXEL_ID = '1864381254896095';
const CHAVE = 'brincaz:cookies';
const PAGINAS = new Set(['/', '/entrar', '/criar-conta']);

type Fbq = ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[]; push: Fbq; loaded: boolean; version: string };
declare global { interface Window { fbq?: Fbq; _fbq?: Fbq } }

export function marketingAceito(): boolean {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? '{}').marketing === true; } catch { return false; }
}

function carregar() {
  if (window.fbq) return;
  const n = function (...a: unknown[]) { if (n.callMethod) n.callMethod(...a); else n.queue.push(a); } as Fbq;
  n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
  window.fbq = n; window._fbq = n;
  const s = document.createElement('script');
  s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(s);
  n('init', PIXEL_ID);
}

let ultima = '';
/** Registra a visita (PageView) numa página de divulgação, se o visitante aceitou. */
export function pixelPagina(caminho: string) {
  if (!PAGINAS.has(caminho) || !marketingAceito() || ultima === caminho) return;
  carregar();
  ultima = caminho;
  window.fbq?.('track', 'PageView');
}

/** Conversão: conta criada pelo formulário. */
export function pixelCadastro() {
  if (!marketingAceito()) return;
  carregar();
  window.fbq?.('track', 'CompleteRegistration');
}
