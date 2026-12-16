export const WHATSAPP_CONTACT_NUMBER = '56979060279';
export const WHATSAPP_CONTACT_DISPLAY = '+56 9 7906 0279';

export const CALL_CONTACT_NUMBER = '+56971894128';
export const CALL_CONTACT_DISPLAY = '+56 9 7189 4128';
export const CALL_CONTACT_HREF = 'tel:' + CALL_CONTACT_NUMBER;

export function buildWhatsAppContactHref(message: string) {
  return 'https://wa.me/' + WHATSAPP_CONTACT_NUMBER + '?text=' + encodeURIComponent(message);
}
