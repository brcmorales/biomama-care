import { db } from './db';

// Display order (the database has no sort column yet); unknown slugs go last.
const ORDER = ['prenatal', 'postpartum', 'clinic', 'followup', 'pumping', 'package'];
const rank = (slug: string) => {
  const i = ORDER.indexOf(slug);
  return i === -1 ? ORDER.length : i;
};

export async function listServices(opts: { onlyActive: boolean }) {
  const rows = await db.service.findMany({ where: opts.onlyActive ? { isActive: true } : undefined });
  return rows.sort((a, b) => rank(a.slug) - rank(b.slug) || a.slug.localeCompare(b.slug));
}

export function formatPrice(cents: number | null, locale: string): string | null {
  if (cents == null) return null;
  return new Intl.NumberFormat(locale === 'pt' ? 'pt-IE' : 'en-IE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}
