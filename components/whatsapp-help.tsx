import { MessageCircle, Phone } from 'lucide-react';
import {
  buildWhatsAppContactHref,
  CALL_CONTACT_DISPLAY,
  CALL_CONTACT_HREF,
  WHATSAPP_CONTACT_DISPLAY,
} from '@/lib/contact';

const supportMessage = 'Hola, tengo una consulta sobre FM Digital Growth Agenda.';

export function WhatsAppHelp({ hideOnMobile = false }: { hideOnMobile?: boolean }) {
  return (
    <div
      className={'contact-float ' + (hideOnMobile ? 'contact-float-hide-mobile' : '')}
      aria-label="Canales de contacto de FM Digital Growth"
    >
      <a
        href={buildWhatsAppContactHref(supportMessage)}
        target="_blank"
        rel="noreferrer"
        aria-label={'Escribir por WhatsApp al ' + WHATSAPP_CONTACT_DISPLAY}
        className="contact-float-button contact-float-whatsapp"
      >
        <MessageCircle size={19} />
        <span>WhatsApp · {WHATSAPP_CONTACT_DISPLAY}</span>
      </a>
      <a
        href={CALL_CONTACT_HREF}
        aria-label={'Llamar al ' + CALL_CONTACT_DISPLAY}
        className="contact-float-button contact-float-call"
      >
        <Phone size={18} />
        <span>Llamar · {CALL_CONTACT_DISPLAY}</span>
      </a>
    </div>
  );
}
