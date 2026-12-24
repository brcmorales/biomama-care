// Public business details, but configured on the server. Confirm them with the owner
// before launch; never use a client's address or phone as a business contact.
const value = (input: string | undefined) => input?.trim() || null;

export const business = {
  legalName: value(process.env.LEGAL_BUSINESS_NAME) ?? 'Biomama Care by Dayse Morales',
  address: value(process.env.LEGAL_BUSINESS_ADDRESS),
  privacyEmail: value(process.env.LEGAL_PRIVACY_EMAIL) ?? 'biomamacare@gmail.com',
  contactEmail: value(process.env.LEGAL_CONTACT_EMAIL) ?? 'biomamacare@gmail.com',
  phone: value(process.env.LEGAL_BUSINESS_PHONE),
  // Set the date of the actual approved revision (not the date of a build).
  lastUpdated: value(process.env.LEGAL_LAST_UPDATED) ?? '22 December 2026 (draft)',
};
