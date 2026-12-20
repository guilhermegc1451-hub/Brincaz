const moedaFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const moeda = (v: number | string | null | undefined) => moedaFmt.format(Number(v ?? 0));
export const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** Lê número digitado no padrão brasileiro: "1.234,5" ou "1234.5". Retorna NaN se inválido. */
export function lerNumero(txt: string | number): number {
  const t = String(txt ?? '').trim().replace(/\s/g, '').replace(/^R\$/i, '');
  if (!t) return NaN;
  const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  if (!/^-?\d+(\.\d+)?$/.test(normal)) return NaN;
  return Number(normal);
}

export const soDigitos = (t: string | null | undefined) => (t ?? '').replace(/\D/g, '');
export function telefoneValido(t: string) { const d = soDigitos(t); return d.length >= 10 && d.length <= 13; }
export function formatarTelefone(t: string | null | undefined) {
  const d = soDigitos(t).replace(/^55(?=\d{10,11}$)/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t ?? '';
}
export function linkWhatsApp(telefone: string | null | undefined, texto: string) {
  let d = soDigitos(telefone);
  if (d && d.length <= 11) d = '55' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(texto)}`;
}
export const linkMapa = (end: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(end)}`;

/* ---------- datas (sempre no fuso do aparelho, sem pular dia) ---------- */
const p2 = (n: number) => String(n).padStart(2, '0');
export const isoDe = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const hojeISO = () => isoDe(new Date());
export const dt = (iso: string) => new Date(iso + 'T12:00:00');
export const addDias = (iso: string, n: number) => { const d = dt(iso); d.setDate(d.getDate() + n); return isoDe(d); };
export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const DIAS_C = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MES_C = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const fData = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');
export const fDataL = (iso: string) => { const d = dt(iso); return `${DIAS[d.getDay()]}, ${p2(d.getDate())}/${p2(d.getMonth() + 1)}`; };
export const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const hm = (t: string | null | undefined) => String(t ?? '').slice(0, 5);
export const toMin = (t: string) => { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const primeiroNome = (s: string | null | undefined) => String(s ?? '').trim().split(/\s+/)[0] || '';
export const iniciais = (nome: string) => nome.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';

/** Força da senha: mínimo 8, com letra e número. */
export function avaliarSenha(s: string) {
  const regras = [
    { ok: s.length >= 8, texto: '8+ caracteres' },
    { ok: /[A-Za-zÀ-ú]/.test(s), texto: 'Uma letra' },
    { ok: /\d/.test(s), texto: 'Um número' },
  ];
  const extra = (s.length >= 12 ? 1 : 0) + (/[^A-Za-z0-9]/.test(s) ? 1 : 0);
  return { regras, valida: regras.every((r) => r.ok), pontos: regras.filter((r) => r.ok).length + extra };
}
export const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim()) && e.length <= 254;

export const slugValido = (s: string) => /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s);
export const limparSlug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-').slice(0, 40);
