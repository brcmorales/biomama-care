import { getTranslations, setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { Link } from '@/i18n/navigation';
import { listServices } from '@/lib/services';
import { getSessionUser } from '@/lib/session';

export default async function BookingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Booking is only for registered clients: everyone else is sent to log in.
  const user = await getSessionUser();
  if (!user) redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });

  const t = await getTranslations('booking');
  const services = await listServices({ onlyActive: true });
  const pt = locale === 'pt';

  return (
    <section className="section">
      <div className="wrap">
        <p className="eyebrow">{t('hello', { name: user!.fullName })}</p>
        <h1>{t('title')}</h1>
        <p className="lead">{t('intro')}</p>
        <h2 style={{ fontSize: '1.4rem', marginTop: '2rem' }}>{t('chooseService')}</h2>
        <div className="grid cols-3">
          {services.map((s) => (
            <article className="card" key={s.id}>
              <h3>{pt ? s.namePt : s.nameEn}</h3>
              <p>{pt ? s.descriptionPt : s.descriptionEn}</p>
            </article>
          ))}
        </div>
        <div className="card" style={{ marginTop: '2rem' }}>
          <h2 style={{ fontSize: '1.4rem' }}>{t('nextTitle')}</h2>
          <p>{t('nextText')}</p>
          <p className="note">{t('paymentNote')}</p>
        </div>
        <p style={{ marginTop: '1rem' }}><Link href="/services">{t('backToServices')}</Link></p>
      </div>
    </section>
  );
}
