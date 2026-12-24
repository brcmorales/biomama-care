import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { normalizeWhatsAppNumber } from './whatsapp-contact';

function key(): Buffer | null {
  const raw = process.env.BOOKING_CONTACT_KEY;
  return raw && /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : null;
}
export const bookingContactConfigured = () => Boolean(key());

export function encryptBookingContact(appointmentId: string, phone: string): string {
  const k = key();
  const canonical = normalizeWhatsAppNumber(phone);
  if (!k || !canonical) throw new Error('Contact storage unavailable');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', k, iv);
  // Bind ciphertext to a single appointment, preventing transplant between rows.
  cipher.setAAD(Buffer.from('biomama-booking-contact-v1:' + appointmentId));
  const encrypted = Buffer.concat([cipher.update(canonical, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((b) => b.toString('base64url')).join('.');
}
export function decryptBookingContact(appointmentId: string, stored: string | null): string | null {
  const k = key();
  if (!k || !stored || !/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{8,32}$/.test(stored)) return null;
  try {
    const [iv, tag, enc] = stored.split('.').map((part) => Buffer.from(part, 'base64url'));
    const decipher = createDecipheriv('aes-256-gcm', k, iv);
    decipher.setAAD(Buffer.from('biomama-booking-contact-v1:' + appointmentId));
    decipher.setAuthTag(tag);
    const phone = Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
    return normalizeWhatsAppNumber(phone);
  } catch { return null; }
}
