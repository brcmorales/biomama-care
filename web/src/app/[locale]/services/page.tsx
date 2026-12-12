import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SERVICES, formatPrice } from '@/lib/services';

export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('services');

  return (
    <section className="section">
      <div className="wrap">
        <p className="eyebrow">{t('eyebrow')}</p>
        <h1>{t('title')}</h1>
        <p className="lead">{t('subtitle')}</p>
        <div className="grid cols-3" style={{ marginTop: '2rem' }}>
          {SERVICES.map((s) => (
            <article className="card svc" key={s.id}>
              <ul className="meta">
                <li>{t(`category.${s.category}`)}</li>
                {s.durationMin && <li>{t('minutes', { n: s.durationMin })}</li>}
                {s.sessions && <li>{t('sessions', { n: s.sessions })}</li>}
                {s.location && <li>{t(`location.${s.location}`)}</li>}
              </ul>
              <h2 style={{ fontSize: '1.4rem' }}>{t(`items.${s.id}.name`)}</h2>
              <p>{t(`items.${s.id}.desc`)}</p>
              <p className="price">{formatPrice(s.priceCents, locale) ?? t('priceOnRequest')}</p>
              <Link className="btn small" href="/booking">{t('bookThis')}</Link>
            </article>
          ))}
        </div>
        <div className="card" style={{ marginTop: '2.5rem' }}>
          <p className="eyebrow">{t('helpEyebrow')}</p>
          <h2 style={{ fontSize: '1.5rem' }}>{t('helpTitle')}</h2>
          <p>{t('helpText')}</p>
        </div>
      </div>
    </section>
  );
}
