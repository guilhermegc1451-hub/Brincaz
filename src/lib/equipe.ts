// Equipe: quem está livre, de folga ou já escalado em outra festa no mesmo horário.
import type { Escala, Folga, Pessoa, Reserva } from './supabase';
import { ATIVAS } from './regras';
import { fDataL, formatarTelefone, hm, linkMapa, maiuscula, primeiroNome, toMin } from './formato';

/** Planos com tudo liberado: Completo (mensal), Vitalício e conta liberada pela equipe. O Essencial não inclui equipe nem gastos. */
export const planoCompleto = (l: { plano: string; plano_ate: string | null; nivel: string } | null | undefined) =>
  !!l && (l.plano === 'vitalicio' || l.plano === 'ativo' || (l.plano === 'mensal' && l.nivel === 'completo' && (!l.plano_ate || new Date(l.plano_ate) > new Date())));

/** Duas festas se cruzam no horário (contando o intervalo de montagem da locadora). */
export function cruzam(a: Reserva, b: Reserva, intervalo = 0) {
  if (a.data !== b.data) return false;
  return toMin(a.hora_inicio) < toMin(b.hora_fim) + intervalo && toMin(b.hora_inicio) < toMin(a.hora_fim) + intervalo;
}

export type Situacao = { tipo: 'livre' } | { tipo: 'folga' } | { tipo: 'ocupado'; r: Reserva };

/** Situação de uma pessoa para uma festa (ignora a própria festa). */
export function situacao(p: Pessoa, r: Reserva, reservas: Reserva[], escala: Escala[], folgas: Folga[], intervalo = 0): Situacao {
  if (folgas.some((f) => f.equipe_id === p.id && f.data === r.data)) return { tipo: 'folga' };
  const minhas = new Set(escala.filter((e) => e.equipe_id === p.id && e.reserva_id !== r.id).map((e) => e.reserva_id));
  const outra = reservas.find((x) => minhas.has(x.id) && ATIVAS.includes(x.status) && cruzam(x, r, intervalo));
  return outra ? { tipo: 'ocupado', r: outra } : { tipo: 'livre' };
}

export const escalados = (r: Reserva, equipe: Pessoa[], escala: Escala[]) => {
  const ids = new Set(escala.filter((e) => e.reserva_id === r.id).map((e) => e.equipe_id));
  return equipe.filter((p) => ids.has(p.id));
};

/** Texto do WhatsApp com as festas da pessoa naquele dia. */
export function textoEscala(p: Pessoa, data: string, festas: Reserva[]) {
  const linhas = festas.map((r, i) => [
    `*${i + 1}. ${hm(r.hora_inicio)} às ${hm(r.hora_fim)}* · ${r.cliente_nome}`,
    r.endereco ? `📍 ${r.endereco}\n${linkMapa(r.endereco)}` : '📍 Endereço a confirmar',
    r.cliente_whatsapp ? `📞 ${formatarTelefone(r.cliente_whatsapp)}` : '',
    r.reserva_linhas.length ? `🎈 ${r.reserva_linhas.map((l) => `${l.qtd}x ${l.nome}`).join(', ')}` : '',
  ].filter(Boolean).join('\n'));
  return `Oi, ${primeiroNome(p.nome)}! Sua escala de ${maiuscula(fDataL(data))}:\n\n${linhas.join('\n\n')}`;
}
