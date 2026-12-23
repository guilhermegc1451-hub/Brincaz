import type { Loja, Reserva } from './supabase';
import { linkReserva, linkVitrine } from './supabase';
import { fDataL, hm, moeda, primeiroNome } from './formato';
import { restante, resumoItens } from './regras';

export const VARIAVEIS = ['cliente', 'data', 'horario', 'itens', 'endereco', 'total', 'sinal', 'restante', 'pix', 'locadora', 'link', 'reserva'];

export const MENSAGENS_PADRAO = [
  { titulo: 'Confirmação da reserva', ordem: 1, texto: 'Oi, {cliente}! Sua reserva na {locadora} está confirmada 🎉\n\n📅 {data}\n⏰ {horario}\n🎈 {itens}\n📍 {endereco}\n\nTotal: {total}\nSinal: {sinal}\nRestante: {restante}\n\nQualquer dúvida é só chamar!' },
  { titulo: 'Pedir o sinal', ordem: 2, texto: 'Oi, {cliente}! Para garantir a data {data}, falta só o sinal de {sinal}.\n\nChave Pix: {pix}\n\nAssim que cair, eu confirmo sua reserva ✅' },
  { titulo: 'Lembrete da véspera', ordem: 3, texto: 'Oi, {cliente}! Passando para lembrar: amanhã ({data}) a gente leva {itens}.\n\n⏰ {horario}\n📍 {endereco}\n\nVai ter alguém no local para receber a equipe? 😊' },
  { titulo: 'Equipe a caminho', ordem: 4, texto: 'Oi, {cliente}! A equipe da {locadora} já está a caminho com os brinquedos 🚚🎈' },
  { titulo: 'Cobrar o restante', ordem: 5, texto: 'Oi, {cliente}! O restante da locação é {restante}.\n\nPode ser no Pix: {pix}\n\nObrigado! 💛' },
  { titulo: 'Agradecimento pós-festa', ordem: 6, texto: 'Oi, {cliente}! Obrigado por escolher a {locadora} 💛\n\nEsperamos que a festa tenha sido incrível! Se puder, deixe uma avaliação para a gente, ajuda muito.\n\nNa próxima festa é só chamar 🎈' },
  { titulo: 'Ver brinquedos livres (link)', ordem: 7, texto: 'Oi! Aqui você vê os brinquedos livres para a data da sua festa e já faz o pedido de reserva:\n\n{link}' },
];

export function preencher(texto: string, r: Reserva | null, loja: Loja) {
  const vars: Record<string, string> = {
    cliente: r ? primeiroNome(r.cliente_nome) : '',
    locadora: loja.nome,
    data: r ? fDataL(r.data) : '',
    horario: r ? `${hm(r.hora_inicio)} às ${hm(r.hora_fim)}` : '',
    itens: r ? resumoItens(r) : '',
    endereco: r?.endereco ?? '',
    total: r ? moeda(r.total) : '',
    sinal: r ? moeda(r.sinal) : '',
    restante: r ? moeda(restante(r)) : '',
    pix: loja.pix_chave || '(cadastre sua chave Pix nos Ajustes)',
    link: linkVitrine(loja.slug),
    reserva: r ? linkReserva(r.token) : '',
  };
  return texto.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m));
}
