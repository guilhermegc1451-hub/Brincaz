/** WhatsApp de suporte do BRINCAZ (variável VITE_WHATSAPP_SUPORTE na Vercel, só números com DDD). */
export const WHATSAPP_SUPORTE = ((import.meta.env.VITE_WHATSAPP_SUPORTE as string | undefined) ?? '').replace(/\D/g, '');
