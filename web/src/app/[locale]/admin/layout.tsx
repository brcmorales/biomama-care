import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requireAdmin } from '@/lib/auth';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAdmin(locale);
  const t = await getTranslations('admin');
  return (
    <section className="section">
      <div className="wrap">
        <p className="eyebrow">{t('title')}</p>
        <nav className="admin-tabs" aria-label={t('title')}>
          <Link href="/admin">{t('nav.dashboard')}</Link>
          <Link href="/admin/appointments">{t('nav.appointments')}</Link>
          <Link href="/admin/services">{t('nav.services')}</Link>
          <Link href="/admin/availability">{t('nav.availability')}</Link>
        </nav>
        {children}
      </div>
    </section>
  );
}
