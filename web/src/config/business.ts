// Business details used in the legal pages. Fill the `null` values once the owner confirms them;
// until then the pages show a highlighted [PLACEHOLDER] and a "draft" banner.
export const business: Record<'legalName' | 'address' | 'privacyEmail' | 'contactEmail' | 'phone' | 'lastUpdated', string | null> = {
  legalName: 'Biomama Care by Dayse Morales', // full legal / trading name
  address: null, // business address, Dublin
  privacyEmail: 'biomamacare@gmail.com', // where people send data-protection requests
  contactEmail: 'biomamacare@gmail.com',
  phone: null,
  lastUpdated: '16 December 2026', // e.g. "15 December 2026"
};
