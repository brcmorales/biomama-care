import 'server-only';
import { business } from '@/config/business';
import { LEGAL } from '@/content/legal';

const FALLBACK: Record<keyof typeof business, string> = {
  legalName: 'FULL LEGAL NAME / BUSINESS NAME',
  address: 'ADDRESS',
  privacyEmail: 'PRIVACY EMAIL',
  contactEmail: 'EMAIL',
  phone: 'PHONE',
  lastUpdated: 'DATE',
};

// Unknown fields fail visibly, rather than silently disappearing from a notice.
// Prevent configured business data from inserting Markdown markup or new lines.
export function fillLegal(source: string): string {
  return source.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(business, key)) return `[PENDING: ${key}]`;
    const k = key as keyof typeof business;
    const v = business[k];
    if (!v || /[\r\n\[\]{}*|]/.test(v)) return `[PENDING: ${FALLBACK[k]}]`;
    return v;
  });
}

// Markdown links are legitimate; naked [brackets] and unresolved {{fields}} are not.
// Detect every unfinished clause across both languages, even if an environment flag is set.
export const hasLegalPlaceholder = (source: string): boolean =>
  /\{\{[^}]+\}\}|\[[^\]\n]+\](?!\()/.test(source);

const hasFinalVersion = (input: string | undefined) =>
  Boolean(input && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(input) && !/draft|pending|test|example|placeholder/i.test(input));

function businessDetailsConfirmed(): boolean {
  const envs = [
    process.env.LEGAL_BUSINESS_NAME,
    process.env.LEGAL_BUSINESS_ADDRESS,
    process.env.LEGAL_PRIVACY_EMAIL,
    process.env.LEGAL_CONTACT_EMAIL,
    process.env.LEGAL_BUSINESS_PHONE,
    process.env.LEGAL_LAST_UPDATED,
  ];
  // Requiring actual explicit values means existing defaults cannot be mistaken for verified details.
  if (envs.some((v) => !v?.trim() || /draft|pending|placeholder|\[|\]|\{|\}|\r|\n/i.test(v))) return false;
  const validEmail = (v: string | null) => Boolean(v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
  return validEmail(business.privacyEmail) && validEmail(business.contactEmail);
}

// Text approval alone is not a GDPR or consumer-law certification.
export function legalIsReviewed(): boolean {
  return process.env.LEGAL_REVIEWED === 'true'
    && businessDetailsConfirmed()
    && Object.values(LEGAL).every(({ en, pt }) =>
      !hasLegalPlaceholder(fillLegal(en)) && !hasLegalPlaceholder(fillLegal(pt)));
}

// Fail closed for new data-collection flows in production. Public notices and existing
// customers' login, cancellation and password recovery must remain accessible.
// Dev/test must use synthetic data only. Operation readiness is an owner/adviser attestation.
export function legalLaunchReady(): boolean {
  if (process.env.NODE_ENV !== 'production') return true;
  return legalIsReviewed()
    && process.env.LEGAL_OPERATION_READY === 'true'
    && hasFinalVersion(process.env.PRIVACY_VERSION)
    && hasFinalVersion(process.env.TERMS_VERSION)
    && hasFinalVersion(process.env.HEALTH_CONSENT_VERSION);
}
