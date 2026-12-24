import 'server-only';
import { authRateLimitConfigured } from './auth-rate-limit';
import { siteUrl } from './email';
import { calendarConnected } from './google-calendar';
import { privateAgendaUrl } from './appointment-reminders';
import { bookingContactConfigured } from './appointment-contact';
import { whatsappUrl } from '@/config/social';
import { legalLaunchReady } from './legal';

// These versions identify the approved texts, not user-supplied values. The production
// launch gate checks that approved versions are set and the legal basis is validated.
export const termsVersion = () => process.env.TERMS_VERSION?.trim() || 'draft-1';
export const healthConsentVersion = () => process.env.HEALTH_CONSENT_VERSION?.trim() || 'draft-1';

// New username clients need no transactional email. Full production booking
// still requires approved legal terms, abuse controls, and a tested private
// Calendar/WhatsApp workflow. Existing email accounts retain their verification rules.
export const bookingLaunchReady = () => legalLaunchReady()
  && (process.env.NODE_ENV !== 'production' || (process.env.BOOKING_PUBLIC_ENABLED === 'true' && authRateLimitConfigured() && calendarConnected() &&
    process.env.GOOGLE_CALENDAR_MORNING_REMINDERS === 'true' && Boolean(privateAgendaUrl(siteUrl())) &&
    Boolean(whatsappUrl()) && bookingContactConfigured()));
