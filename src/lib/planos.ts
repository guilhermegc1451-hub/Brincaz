import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export const PRECO = { mensal: 59.9, vitalicio: 497 } as const;
/** R$ 59,90 / R$ 497 (sem centavos quando é valor redondo). */
export const precoTexto = (v: number) => (Number.isInteger(v) ? `R$ ${v}` : `R$ ${v.toFixed(2).replace('.', ',')}`);

export const LIMITE = { brinquedos: 4, reservas: 10 } as const;

// Links de pagamento da Stripe (são públicos, podem ficar no código).
// O plano só é liberado pelo webhook da Stripe no servidor, nunca por este link.
const env = import.meta.env as Record<string, string | undefined>;
export const STRIPE = {
  mensal: env.VITE_STRIPE_LINK_MENSAL || 'https://buy.stripe.com/bJeaEXbEM8pC9mG9zF3VC05',
  vitalicio: env.VITE_STRIPE_LINK_VITALICIO || 'https://buy.stripe.com/fZu14n9wEbBOgP8cLR3VC06',
  portal: env.VITE_STRIPE_PORTAL || 'https://billing.stripe.com/p/login/bJe3cv5go9tGbuOcLR3VC00',
};

/** Link de pagamento já ligado à locadora (o webhook usa client_reference_id para achar a conta). */
export function linkPagamento(tipo: 'mensal' | 'vitalicio', lojaId: string, email: string) {
  const u = new URL(STRIPE[tipo]);
  u.searchParams.set('client_reference_id', lojaId);
  if (email) u.searchParams.set('prefilled_email', email);
  u.searchParams.set('locale', 'pt-BR');
  return u.toString();
}

export interface UsoPlano {
  plano: 'gratis' | 'mensal' | 'vitalicio' | 'ativo' | 'bloqueado';
  plano_ate: string | null;
  sem_limite: boolean;
  assinatura: boolean;
  brinquedos: number;
  limite_brinquedos: number;
  reservas_mes: number;
  limite_reservas: number;
}

export function useUsoPlano() {
  const [uso, setUso] = useState<UsoPlano | null>(null);
  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('meu_plano');
    if (!error && data) setUso(data as UsoPlano);
    return (data ?? null) as UsoPlano | null;
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  return { uso, recarregar: carregar };
}

export const NOME_PLANO: Record<UsoPlano['plano'], string> = {
  gratis: 'Grátis', mensal: 'Mensal', vitalicio: 'Vitalício', ativo: 'Liberado pela equipe', bloqueado: 'Bloqueado',
};
