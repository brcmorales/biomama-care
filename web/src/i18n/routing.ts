import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['en', 'pt'],
  defaultLocale: 'en',
  localePrefix: 'always', // Explicit, canonical /en and /pt routes; unprefixed links redirect to English.
  localeCookie: false,
  localeDetection: false, // English default; Portuguese is selected explicitly through /pt.
});
