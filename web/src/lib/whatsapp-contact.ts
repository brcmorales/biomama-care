// Pure helpers. Opening a WhatsApp link is always an explicit user action.
// No messages are dispatched from the application.
export function normalizeWhatsAppNumber(input: string): string | null {
  const text = input.trim();
  // Require international format, rather than guessing a country or adding a prefix.
  if (!/^\+[1-9][0-9 .()-]{6,23}$/.test(text)) return null;
  const digits = text.replace(/[^0-9]/g, '');
  return /^[1-9][0-9]{6,14}$/.test(digits) ? '+' + digits : null;
}
export function whatsappChatLink(number: string, message: string): string | null {
  const normalized = normalizeWhatsAppNumber(number);
  if (!normalized) return null;
  return 'https://wa.me/' + normalized.slice(1) + '?text=' + encodeURIComponent(message);
}
export function confirmationMessage(locale: string): string {
  return locale === 'pt'
    ? 'Bom dia! Aqui é a Dayse, da Biomama Care. 🌺 Tudo certo para nossa consulta hoje? Estou passando para confirmar nosso atendimento e me colocar à disposição caso precise falar comigo. Será um prazer receber você! Até logo.'
    : 'Good morning! This is Dayse from Biomama Care. 🌺 Is everything OK for our appointment today? I’m just checking in to confirm our session and let you know that I’m here if you need to get in touch. I look forward to seeing you!';
}
// Common countries for the Irish/Brazilian audience; other international
// numbers use an explicitly entered country calling code.
export const PHONE_COUNTRIES = [
  { id: 'IE', prefix: '353' }, { id: 'BR', prefix: '55' },
  { id: 'PT', prefix: '351' }, { id: 'GB', prefix: '44' },
  { id: 'ES', prefix: '34' }, { id: 'FR', prefix: '33' },
  { id: 'DE', prefix: '49' }, { id: 'IT', prefix: '39' },
  { id: 'US', prefix: '1' }, { id: 'CA', prefix: '1' },
] as const;

export function bookingPhone(country: string, otherCode: string, localDigits: string): string | null {
  const prefix = country === 'other' ? otherCode : PHONE_COUNTRIES.find((c) => c.id === country)?.prefix;
  // International syntax only; ownership is checked by Dayse against the inbound chat.
  if (!prefix || !/^[1-9][0-9]{0,2}$/.test(prefix) || !/^[0-9]{4,14}$/.test(localDigits)) return null;
  return normalizeWhatsAppNumber('+' + prefix + localDigits);
}

export function customerBookingMessage(locale: string, reference: string, phone: string): string | null {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reference)) return null;
  const contact = normalizeWhatsAppNumber(phone);
  if (!contact) return null;
  return locale === 'pt'
    ? 'Olá, Dayse! Fiz um agendamento pelo site da Biomama Care e gostaria de confirmar meu atendimento. Referência: ' + reference + '. WhatsApp: ' + contact + '. Obrigada!'
    : 'Hello, Dayse! I booked an appointment on the Biomama Care website and would like to confirm it. Reference: ' + reference + '. WhatsApp: ' + contact + '. Thank you!';
}
export function businessBookingChat(businessUrl: string | undefined, locale: string, reference: string, phone: string): string | null {
  const match = /^https:\/\/wa\.me\/([1-9][0-9]{6,14})\/?$/.exec(businessUrl ?? '');
  const message = customerBookingMessage(locale, reference, phone);
  if (!match || !message) return null;
  return whatsappChatLink('+' + match[1], message);
}
