import 'server-only';
import { authRateLimitConfigured } from './auth-rate-limit';
import { emailConfigured } from './email';
import { legalLaunchReady } from './legal';

// These versions identify the approved texts, not user-supplied values. The production
// launch gate checks that approved versions are set and the legal basis is validated.
export const termsVersion = () => process.env.TERMS_VERSION?.trim() || 'draft-1';
export const healthConsentVersion = () => process.env.HEALTH_CONSENT_VERSION?.trim() || 'draft-1';

// Match the fail-closed production enrollment requirements so a verified existing
// account cannot create new bookings when email or abuse controls are unavailable.
export const bookingLaunchReady = () => legalLaunchReady()
  && (process.env.NODE_ENV !== 'production' || (emailConfigured() && authRateLimitConfigured()));
