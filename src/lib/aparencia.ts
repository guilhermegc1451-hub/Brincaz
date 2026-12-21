// Aparência do link de reservas de cada locadora (logo, cores e botões).
export type FormaBotao = 'pilula' | 'arredondado' | 'reto';
export interface Aparencia {
  logo_path: string | null; cor_principal: string; cor_botao: string; botao_forma: FormaBotao; texto_botao: string | null; instagram: string | null;
}

export const PADRAO: Aparencia = { logo_path: null, cor_principal: '#16224A', cor_botao: '#FF6A2B', botao_forma: 'arredondado', texto_botao: null, instagram: null };
export const CORES_FUNDO = ['#16224A', '#0F5C4A', '#5B2A86', '#B0174F', '#0B4F8A', '#2B2B2B', '#8A4B12'];
export const CORES_BOTAO = ['#FF6A2B', '#F2B705', '#1FAE7A', '#E8417F', '#2F80ED', '#7C4DFF', '#16224A'];
export const FORMAS: [FormaBotao, string][] = [['pilula', 'Redondo'], ['arredondado', 'Arredondado'], ['reto', 'Reto']];
const RAIO: Record<FormaBotao, string> = { pilula: '999px', arredondado: '14px', reto: '6px' };

export const corValida = (c: string | null | undefined): c is string => !!c && /^#[0-9a-f]{6}$/i.test(c);

/** Texto escuro em cor clara e branco em cor escura, para sempre dar para ler. */
export function corTexto(hex: string): string {
  if (!corValida(hex)) return '#ffffff';
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.4 ? '#16224A' : '#ffffff';
}

/** Variáveis CSS usadas pelo link de reservas. */
export function varsAparencia(a: Partial<Aparencia>): Record<string, string> {
  const fundo = corValida(a.cor_principal) ? a.cor_principal : PADRAO.cor_principal;
  const botao = corValida(a.cor_botao) ? a.cor_botao : PADRAO.cor_botao;
  return {
    '--vt-cor': fundo, '--vt-cor-txt': corTexto(fundo),
    '--vt-botao': botao, '--vt-botao-txt': corTexto(botao),
    '--vt-raio': RAIO[a.botao_forma ?? 'arredondado'] ?? RAIO.arredondado,
  };
}

export const limparInstagram = (s: string) => s.trim().replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 30);
