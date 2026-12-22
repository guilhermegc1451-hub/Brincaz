// Campos que o cliente preenche no link de reservas (a locadora escolhe em Meu link).
export type Modo = 'nao' | 'opcional' | 'obrigatorio';
export interface Campos {
  cep: Modo; complemento: Modo; referencia: Modo; tipo_evento: Modo; pagamento: 'nao' | 'opcional'; obs: Modo;
  extra: Modo; extra_titulo: string | null;
}
export const CAMPOS_PADRAO: Campos = {
  cep: 'opcional', complemento: 'opcional', referencia: 'opcional', tipo_evento: 'opcional', pagamento: 'opcional', obs: 'opcional',
  extra: 'nao', extra_titulo: null,
};
export const lerCampos = (c: unknown): Campos => ({ ...CAMPOS_PADRAO, ...((c && typeof c === 'object' ? c : {}) as Partial<Campos>) });

export const formatarCep = (t: string) => { const d = t.replace(/\D/g, '').slice(0, 8); return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d; };

/** Busca rua, bairro e cidade pelo CEP (ViaCEP, gratuito). */
export async function buscarCep(cep: string): Promise<{ rua: string; bairro: string; cidade: string } | null> {
  const d = cep.replace(/\D/g, '');
  if (d.length !== 8) return null;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(`https://viacep.com.br/ws/${d}/json/`, { signal: ctl.signal });
    clearTimeout(t);
    const j = await r.json();
    if (!j || j.erro) return null;
    return { rua: String(j.logradouro ?? ''), bairro: String(j.bairro ?? ''), cidade: [j.localidade, j.uf].filter(Boolean).join(' - ') };
  } catch { return null; }
}

/** Junta as partes num endereço só (é o que vai para a reserva e para o mapa). */
export function juntarEndereco(e: { rua: string; numero: string; complemento: string; bairro: string; cidade: string; cep: string }) {
  const ruaNum = [e.rua.trim(), e.numero.trim()].filter(Boolean).join(', ');
  const comp = e.complemento.trim() ? ` - ${e.complemento.trim()}` : '';
  const partes = [ruaNum + comp, e.bairro.trim(), e.cidade.trim()].filter(Boolean).join(', ');
  return (partes + (e.cep.replace(/\D/g, '').length === 8 ? ` - CEP ${formatarCep(e.cep)}` : '')).slice(0, 200);
}
