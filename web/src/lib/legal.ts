import { business } from '@/config/business';

const FALLBACK: Record<keyof typeof business, string> = {
  legalName: 'FULL LEGAL NAME / BUSINESS NAME',
  address: 'ADDRESS',
  privacyEmail: 'PRIVACY EMAIL',
  contactEmail: 'EMAIL',
  phone: 'PHONE',
  lastUpdated: 'DATE',
};

// Replaces {{key}} with the business detail, or with a visible [PLACEHOLDER] when it is not set yet.
export function fillLegal(source: string): string {
  return source.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const k = key as keyof typeof business;
    if (!(k in business)) return '';
    return business[k] ?? `[${FALLBACK[k]}]`;
  });
}

// Legal pages show a "draft" banner until the owner's adviser has approved the text (set LEGAL_REVIEWED=true).
export const legalIsReviewed = () => process.env.LEGAL_REVIEWED === 'true';
