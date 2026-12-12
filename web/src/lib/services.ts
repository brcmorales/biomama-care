// Static catalogue used until the admin panel and database seed exist (phase 2).
// priceCents stays null until the client confirms prices: the site then shows "price on request".
export type ServiceItem = {
  id: 'prenatal' | 'postpartum' | 'clinic' | 'followup' | 'pumping' | 'package';
  category: 'PREGNANCY' | 'NEWBORN' | 'ONLINE' | 'PACKAGE';
  durationMin: number | null;
  location: 'HOME' | 'CLINIC' | 'ONLINE' | null;
  sessions?: number;
  priceCents: number | null;
};

export const SERVICES: ServiceItem[] = [
  { id: 'prenatal', category: 'PREGNANCY', durationMin: 60, location: 'ONLINE', priceCents: null },
  { id: 'postpartum', category: 'NEWBORN', durationMin: 90, location: 'HOME', priceCents: null },
  { id: 'clinic', category: 'NEWBORN', durationMin: 60, location: 'CLINIC', priceCents: null },
  { id: 'followup', category: 'ONLINE', durationMin: 30, location: 'ONLINE', priceCents: null },
  { id: 'pumping', category: 'ONLINE', durationMin: 45, location: 'ONLINE', priceCents: null },
  { id: 'package', category: 'PACKAGE', durationMin: null, location: null, sessions: 4, priceCents: null },
];

export function formatPrice(cents: number | null, locale: string): string | null {
  if (cents == null) return null;
  return new Intl.NumberFormat(locale === 'pt' ? 'pt-IE' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}
