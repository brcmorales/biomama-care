import cookiesEn from './cookies.en';
import cookiesPt from './cookies.pt';
import privacyEn from './privacy.en';
import privacyPt from './privacy.pt';
import termsEn from './terms.en';
import termsPt from './terms.pt';

export type LegalDocId = 'privacy' | 'cookies' | 'terms';
export const LEGAL: Record<LegalDocId, { en: string; pt: string }> = {
  privacy: { en: privacyEn, pt: privacyPt },
  cookies: { en: cookiesEn, pt: cookiesPt },
  terms: { en: termsEn, pt: termsPt },
};
