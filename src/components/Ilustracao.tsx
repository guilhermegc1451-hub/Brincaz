import type { Brinquedo, Categoria } from '../lib/supabase';
import { urlFoto } from '../lib/supabase';

// Ilustrações desenhadas nas cores da marca (sem fotos inventadas).
// São textos fixos do próprio código, nunca conteúdo digitado por usuário.
export const ILL = {
  inflavel: `<svg viewBox="0 0 120 92" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="44" width="100" height="40" rx="10" fill="#16224A"/><rect x="16" y="24" width="18" height="30" rx="9" fill="#16224A"/><rect x="51" y="16" width="18" height="38" rx="9" fill="#16224A"/><rect x="86" y="24" width="18" height="30" rx="9" fill="#16224A"/><rect x="22" y="52" width="76" height="26" rx="7" fill="#cfe0f5"/><path d="M22 70c12-6 26-6 38 0s26 6 38 0v8H22z" fill="#eef1fa"/><rect x="58" y="4" width="3" height="14" rx="1.5" fill="#16224A"/><path d="M61 5l12 4-12 4z" fill="#FF6A2B"/><circle cx="40" cy="62" r="5" fill="#FF6A2B"/></svg>`,
  cama: `<svg viewBox="0 0 120 92" xmlns="http://www.w3.org/2000/svg"><path d="M16 56C16 26 104 26 104 56" fill="none" stroke="#a9b2cf" stroke-width="3" stroke-dasharray="5 5"/><path d="M26 64v20M94 64v20M60 70v16" stroke="#16224A" stroke-width="6" stroke-linecap="round"/><ellipse cx="60" cy="58" rx="46" ry="13" fill="#16224A"/><ellipse cx="60" cy="57" rx="37" ry="8.5" fill="#cfe0f5"/><circle cx="60" cy="24" r="9" fill="#FF6A2B"/><ellipse cx="60" cy="57" rx="10" ry="2.5" fill="#a9b2cf" opacity=".6"/></svg>`,
  toboga: `<svg viewBox="0 0 120 92" xmlns="http://www.w3.org/2000/svg"><path d="M20 86V26M38 86V26" stroke="#16224A" stroke-width="6" stroke-linecap="round"/><path d="M20 40h18M20 55h18M20 70h18" stroke="#16224A" stroke-width="4"/><path d="M38 26c34 0 30 58 70 58" fill="none" stroke="#16224A" stroke-width="16" stroke-linecap="round"/><path d="M38 26c34 0 30 58 70 58" fill="none" stroke="#cfe0f5" stroke-width="7" stroke-linecap="round"/><circle cx="56" cy="14" r="8" fill="#FF6A2B"/></svg>`,
  piscina: `<svg viewBox="0 0 120 92" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="34" width="100" height="50" rx="16" fill="#16224A"/><rect x="19" y="42" width="82" height="34" rx="10" fill="#eef1fa"/><circle cx="32" cy="64" r="7" fill="#FF6A2B"/><circle cx="46" cy="58" r="7" fill="#16224A"/><circle cx="60" cy="66" r="7" fill="#a9b2cf"/><circle cx="74" cy="57" r="7" fill="#FF6A2B"/><circle cx="88" cy="65" r="7" fill="#cfe0f5"/><circle cx="40" cy="70" r="6" fill="#cfe0f5"/><circle cx="68" cy="52" r="6" fill="#FF6A2B"/><circle cx="80" cy="70" r="6" fill="#16224A"/><circle cx="54" cy="22" r="8" fill="#FF6A2B"/></svg>`,
  gangorra: `<svg viewBox="0 0 120 92" xmlns="http://www.w3.org/2000/svg"><path d="M60 52L44 84h32z" fill="#16224A"/><rect x="10" y="44" width="100" height="10" rx="5" fill="#16224A" transform="rotate(-12 60 49)"/><rect x="14" y="52" width="14" height="16" rx="5" fill="#cfe0f5" transform="rotate(-12 60 49)"/><rect x="92" y="34" width="14" height="16" rx="5" fill="#cfe0f5" transform="rotate(-12 60 49)"/><circle cx="96" cy="20" r="8" fill="#FF6A2B"/></svg>`,
  mesa: `<svg viewBox="0 0 120 92" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="40" width="72" height="10" rx="5" fill="#16224A"/><path d="M34 50v32M86 50v32" stroke="#16224A" stroke-width="6" stroke-linecap="round"/><rect x="6" y="52" width="18" height="6" rx="3" fill="#a9b2cf"/><path d="M10 58v24M20 58v24M8 36v22" stroke="#a9b2cf" stroke-width="4" stroke-linecap="round"/><rect x="96" y="52" width="18" height="6" rx="3" fill="#a9b2cf"/><path d="M100 58v24M110 58v24M112 36v22" stroke="#a9b2cf" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="26" r="9" fill="#FF6A2B"/></svg>`,
  outro: `<svg viewBox="0 0 120 92" xmlns="http://www.w3.org/2000/svg"><rect x="28" y="40" width="64" height="44" rx="8" fill="#16224A"/><rect x="22" y="30" width="76" height="16" rx="6" fill="#26356b"/><rect x="55" y="30" width="10" height="54" fill="#FF6A2B"/><path d="M60 30c-8-14-24-10-18 0M60 30c8-14 24-10 18 0" fill="none" stroke="#FF6A2B" stroke-width="5" stroke-linecap="round"/><circle cx="96" cy="16" r="7" fill="#cfe0f5"/></svg>`
} as const;

export const CATEGORIAS: [Categoria, string][] = [
  ['inflavel', 'Pula-pula / inflável'], ['cama', 'Cama elástica'], ['toboga', 'Tobogã / escorregador'],
  ['piscina', 'Piscina de bolinhas'], ['gangorra', 'Gangorra / playground'], ['mesa', 'Mesas e cadeiras'], ['outro', 'Outro'],
];
export const nomeCategoria = (c: string) => (CATEGORIAS.find((x) => x[0] === c) ?? ['', 'Outro'])[1];

export function Ilustracao({ c }: { c: keyof typeof ILL | Categoria | string }) {
  const svg = (ILL as Record<string, string>)[c] ?? ILL.outro;
  return <span className="ill" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function FotoBrinquedo({ b }: { b: Pick<Brinquedo, 'foto_path' | 'nome' | 'categoria'> }) {
  const u = urlFoto(b.foto_path);
  return u ? <img src={u} alt={b.nome} loading="lazy" /> : <Ilustracao c={b.categoria} />;
}
