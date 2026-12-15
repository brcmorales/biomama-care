// Business details used in the legal pages. Fill the `null` values once the owner confirms them;
// until then the pages show a highlighted [PLACEHOLDER] and a "draft" banner.
export const business: Record<'legalName' | 'address' | 'privacyEmail' | 'contactEmail' | 'phone' | 'lastUpdated', string | null> = {
  legalName: null, // full legal / trading name
  address: null, // business address, Dublin
  privacyEmail: null, // where people send data-protection requests
  contactEmail: null,
  phone: null,
  lastUpdated: null, // e.g. "15 December 2026"
};
