import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export const PRECO = { essencial: 29.9, mensal: 59.9, vitalicio: 497 } as const;
/** R$ 59,90 / R$ 497 (sem centavos quando é valor redondo). */
export const precoTexto = (v: number) => (Number.isInteger(v) ? `R$ ${v}` : `R$ ${v.toFixed(2).replace('.', ',')}`);

export const LIMITE = { brinquedos: 4, reservas: 10, brinquedosEssencial: 12 } as const;

// Links de pagamento da Stripe (são públicos, podem ficar no código).
// O plano só é liberado pelo webhook da Stripe no servidor, nunca por este link.
const env = import.meta.env as Record<string, string | undefined>;
export const STRIPE = {
  essencial: 'https://buy.stripe.com/7sYbJ18sAaxK7ey1393VC09',
  mensal: env.VITE_STRIPE_LINK_MENSAL || 'https://buy.stripe.com/bJeaEXbEM8pC9mG9zF3VC05',
  vitalicio: env.VITE_STRIPE_LINK_VITALICIO || 'https://buy.stripe.com/fZu14n9wEbBOgP8cLR3VC06',
  // Portal só do BRINCAZ: cancelar, trocar cartão e trocar entre Essencial e Completo.
  portal: 'https://billing.stripe.com/p/login/aFa5kD9wEcFSbuOdPV3VC01',
};

/** Link de pagamento já ligado à locadora (o webhook usa client_reference_id para achar a conta). */
export function linkPagamento(tipo: 'essencial' | 'mensal' | 'vitalicio', lojaId: string, email: string) {
  const u = new URL(STRIPE[tipo]);
  u.searchParams.set('client_reference_id', lojaId);
  if (email) u.searchParams.set('prefilled_email', email);
  u.searchParams.set('locale', 'pt-BR');
  return u.toString();
}

export interface UsoPlano {
  plano: 'gratis' | 'mensal' | 'vitalicio' | 'ativo' | 'bloqueado';
  nivel: 'essencial' | 'completo';
  plano_ate: string | null;
  sem_limite: boolean;
  completo: boolean;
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

export const nomePlano = (u: { plano: UsoPlano['plano']; nivel: UsoPlano['nivel'] }) =>
  u.plano === 'mensal' ? (u.nivel === 'essencial' ? 'Essencial' : 'Completo')
    : { gratis: 'Grátis', vitalicio: 'Vitalício', ativo: 'Liberado pela equipe', bloqueado: 'Bloqueado' }[u.plano];

/** O que cada plano tem. A mesma lista aparece na página inicial e na tela Planos. */
export const ITENS_PLANO = {
  gratis: [`Até ${LIMITE.brinquedos} brinquedos`, `Até ${LIMITE.reservas} reservas por mês`, 'Link de reservas com sua logo', 'Contrato com assinatura no celular', 'Pix do sinal com QR Code'],
  essencial: [`Até ${LIMITE.brinquedosEssencial} brinquedos`, 'Reservas sem limite', 'Tudo do Grátis', 'Cancele quando quiser'],
  mensal: ['Brinquedos e reservas sem limite', 'Equipe, folgas e escala das festas', 'Gastos e quanto sobrou no mês', 'Tudo do Essencial', 'Cancele quando quiser'],
  vitalicio: ['Tudo do Completo, para sempre', 'Sem mensalidade', 'Custa menos que 10 meses do Completo'],
} as const;
