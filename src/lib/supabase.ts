import { createClient } from '@supabase/supabase-js';
import type { TipoPix } from './pix';

// Aceita a URL mesmo se colarem com /rest/v1/, barra no fim ou espaços.
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
  ?.trim()
  .replace(/\/(rest|auth)\/v1\/?.*$/i, '')
  .replace(/\/+$/, '');
const chave = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const configurado = Boolean(SUPABASE_URL && chave);

// Toda chamada ao banco passa pela API HTTPS do Supabase (sem conexão direta ao Postgres).
// Aqui só limitamos o tempo de espera: se a internet do celular travar, o pedido é cancelado
// em vez de ficar pendurado. Envio de foto tem mais tempo por causa do 4G fraco.
const LIMITE_MS = 20_000, LIMITE_FOTO_MS = 60_000;
const fetchComLimite: typeof fetch = (entrada, init) => {
  const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(new DOMException('Tempo esgotado', 'TimeoutError')), url.includes('/storage/v1/') ? LIMITE_FOTO_MS : LIMITE_MS);
  const externo = init?.signal;
  if (externo) { if (externo.aborted) ctrl.abort(externo.reason); else externo.addEventListener('abort', () => ctrl.abort(externo.reason), { once: true }); }
  return fetch(entrada, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(t));
};

// Só a chave pública vai para o navegador. A proteção real está no banco (RLS + funções).
// Um único cliente para o app inteiro; sem Realtime (nenhuma conexão WebSocket aberta).
export const supabase = createClient(SUPABASE_URL ?? 'https://invalido.supabase.co', chave ?? 'invalido', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  global: { fetch: fetchComLimite },
});

export const urlFoto = (path: string | null | undefined) =>
  path && SUPABASE_URL ? `${SUPABASE_URL}/storage/v1/object/public/brinquedos/${path.split('/').map(encodeURIComponent).join('/')}` : null;
export const linkReserva = (token: string) => `${location.origin}/r/${token}`;
export const linkVitrine = (slug: string) => `${location.origin}/l/${slug}`;

export type Categoria = 'inflavel' | 'cama' | 'toboga' | 'piscina' | 'gangorra' | 'mesa' | 'outro';
export type StatusReserva = 'pre_reserva' | 'confirmada' | 'concluida' | 'cancelada';
export type FormaPagamento = 'pix' | 'dinheiro' | 'cartao' | 'combinar';

export interface Taxa { nome: string; valor: number }
export interface Gasto { id: string; data: string; descricao: string; categoria: string; valor: number }
export interface Faixa { nome: string; inicio: string; fim: string }
export interface Loja {
  id: string; nome: string; slug: string; whatsapp: string | null; cidade: string | null; pix_chave: string | null;
  pix_desconto: number; sinal_pct: number; intervalo_min: number; faixas: Faixa[]; contrato: string | null;
  boas_vindas: string | null; plano: 'gratis' | 'mensal' | 'vitalicio' | 'ativo' | 'bloqueado'; plano_ate: string | null;
  logo_path: string | null; cor_principal: string; cor_botao: string; botao_forma: 'pilula' | 'arredondado' | 'reto'; texto_botao: string | null; instagram: string | null; campos?: unknown;
  taxas_entrega: Taxa[]; frete_gratis_acima: number | null; pix_tipo: TipoPix | null; nivel: 'essencial' | 'completo';
}
export interface Brinquedo {
  id: string; nome: string; categoria: Categoria; descricao: string | null; preco: number; quantidade: number;
  foto_path: string | null; ativo?: boolean; manutencao: boolean;
}
export interface ComboItem { brinquedo_id: string; qtd: number }
export interface Combo { id: string; nome: string; descricao: string | null; preco: number; ativo?: boolean; combo_itens: ComboItem[] }
export interface Regra { id?: string; nome?: string; dias_semana: number[]; inicio: string | null; fim: string | null; ajuste_pct: number; ativo: boolean }
export interface Cliente { id: string; nome: string; whatsapp: string | null; endereco: string | null; obs: string | null; criado_em: string }
export interface Linha { tipo: 'brinquedo' | 'combo'; brinquedo_id: string | null; combo_id: string | null; nome: string; qtd: number; preco_unit: number; subtotal: number }
export interface Ocupa { brinquedo_id: string; qtd: number }
export interface Reserva {
  id: string; cliente_id: string | null; cliente_nome: string; cliente_whatsapp: string | null; data: string; hora_inicio: string; hora_fim: string;
  endereco: string | null; tipo_evento: string | null; subtotal: number; desconto_pix: number; desconto: number; taxa_entrega: number; regiao: string | null; token: string; total: number; sinal: number;
  sinal_pago: boolean; pago_total: boolean; forma_pagamento: FormaPagamento; status: StatusReserva; entregue: boolean; retirado: boolean;
  origem: 'painel' | 'link'; obs: string | null; criado_em: string; reserva_linhas: Linha[]; reserva_ocupa: Ocupa[];
}
export interface Pessoa { id: string; nome: string; whatsapp: string | null; funcao: string | null; ativo: boolean }
export interface Folga { equipe_id: string; data: string }
export interface Escala { reserva_id: string; equipe_id: string }
export interface Mensagem { id: string; titulo: string; texto: string; ordem: number }

// Traduz erros para mensagens claras (sem expor detalhes internos).
export function mensagemErro(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e ?? '');
  const indisp = msg.match(/INDISPONIVEL:\s*(.+)/);
  if (indisp) return `“${indisp[1].trim()}” já está ocupado nesse horário. Escolha outro horário ou brinquedo.`;
  const mapa: [RegExp, string][] = [
    [/Invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/Email not confirmed/i, 'Confirme seu e-mail antes de entrar. Veja sua caixa de entrada.'],
    [/User already registered/i, 'Este e-mail já tem conta. Tente entrar.'],
    [/captcha/i, 'Confirme a verificação “não sou robô” e tente de novo.'],
    [/rate limit|too many/i, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'],
    [/Password should be|weak|pwned/i, 'Senha fraca ou já vazada na internet. Use outra com 8+ caracteres, letras e números.'],
    [/MUITOS_PEDIDOS/, 'Recebemos muitos pedidos agora. Tente de novo mais tarde ou chame a locadora no WhatsApp.'],
    [/CONTA_BLOQUEADA/, 'Esta conta está bloqueada. Fale com o suporte do BRINCAZ.'],
    [/DATA_INVALIDA/, 'Escolha uma data a partir de hoje.'],
    [/HORARIO_INVALIDO/, 'Confira o horário: o fim precisa ser depois do início.'],
    [/TELEFONE_INVALIDO/, 'Confira o WhatsApp: precisa ter DDD e número.'],
    [/ENDERECO_INVALIDO/, 'Digite o endereço da festa.'],
    [/NOME_INVALIDO/, 'Digite o nome do cliente.'],
    [/ITENS_INVALIDOS/, 'Confira os brinquedos escolhidos.'],
    [/CONFIRMACAO_INVALIDA/, 'Digite EXCLUIR para confirmar.'],
    [/NAO_ENCONTRADO/, 'Não encontrado.'],
    [/TimeoutError|Tempo esgotado|Failed to fetch|NetworkError/i, 'A conexão demorou demais. Confira sua internet e tente de novo.'],
    [/EQUIPE_PLANO_PAGO/, 'A Equipe faz parte dos planos Completo e Vitalício. Assine em Mais › Planos para usar.'],
    [/GASTOS_PLANO_COMPLETO/, 'Anotar gastos faz parte dos planos Completo e Vitalício. Veja em Mais › Planos.'],
    [/LIMITE_ESSENCIAL/, 'O plano Essencial vai até 12 brinquedos. Mude para o Completo em Mais › Planos.'],
    [/REGIAO_INVALIDA/, 'Escolha a região da entrega.'],
    [/TAXA_INVALIDA/, 'Confira a taxa de entrega.'],
    [/lojas_taxas_check/, 'Confira as regiões de entrega: nome sem repetir e valor de 0 a 10.000.'],
    [/RESERVA_ENCERRADA/, 'Esta reserva já foi encerrada.'],
    [/ASSINATURA_INVALIDA/, 'Assine no quadro com o dedo.'],
    [/JA_ASSINADO/, 'Este contrato já foi assinado.'],
    [/LIMITE_BRINQUEDOS/, 'O plano Grátis permite até 4 brinquedos. O Essencial vai até 12 e o Completo não tem limite. Veja em Mais › Planos.'],
    [/LIMITE_RESERVAS/, 'Você chegou a 10 reservas este mês no plano Grátis. Assine em Mais › Planos: a partir do Essencial as reservas são sem limite.'],
    [/EMAIL_EM_USO|already registered|already been registered/i, 'Esse e-mail já tem conta no BRINCAZ. Toque em “Entrar” ou em “Esqueci a senha”.'],
    [/WHATSAPP_EM_USO/, 'Esse WhatsApp já está em outra conta do BRINCAZ. Use outro número.'],
    [/Database error saving new user/i, 'Esse e-mail ou WhatsApp já tem conta no BRINCAZ. Entre com a conta que você já tem.'],
    [/MUITAS_SUGESTOES/, 'Você já mandou muitas mensagens hoje. Tente de novo amanhã.'],
    [/lojas_slug_key|duplicate key.*slug/i, 'Esse link já está em uso. Escolha outro.'],
    [/lojas_slug_check/i, 'Use só letras minúsculas, números e traço no link (mínimo 3).'],
    [/faixas/i, 'Confira as faixas de horário: o fim precisa ser depois do início.'],
    [/clientes_loja_whatsapp_uk/i, 'Já existe um cliente com esse WhatsApp.'],
    [/violates check constraint/i, 'Confira os campos preenchidos.'],
    [/Payload too large|exceeded the maximum/i, 'Foto grande demais.'],
    [/mime type|not supported/i, 'Formato de imagem não aceito. Use JPG ou PNG.'],
    [/Failed to fetch|NetworkError|network/i, 'Sem conexão com a internet. Tente de novo.'],
    [/JWT|session/i, 'Sua sessão expirou. Entre de novo.'],
  ];
  for (const [re, texto] of mapa) if (re.test(msg)) return texto;
  return 'Algo deu errado. Tente de novo.';
}
