export const SUPPORT_EMAIL = 'ajuda@obreiro.pt';

/**
 * Número de WhatsApp de apoio, só com dígitos e indicativo (ex.: «351912345678»).
 * Fica vazio até ser definido: enquanto estiver vazio, os botões de WhatsApp de apoio
 * aparecem desativados, em vez de abrirem uma conversa com um número inventado.
 */
export const SUPPORT_WHATSAPP = '351925195230';

export function supportWhatsappUrl(text?: string): string | null {
  if (!SUPPORT_WHATSAPP) return null;
  return `https://wa.me/${SUPPORT_WHATSAPP}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
