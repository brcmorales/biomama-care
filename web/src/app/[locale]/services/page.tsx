import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { formatPrice, listServices } from '@/lib/services';
import { legalLaunchReady } from '@/lib/legal';

export default async function ServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('services');
  const services = await listServices({ onlyActive: true });
  const pt = locale === 'pt';
  const onlineOpen = legalLaunchReady();

  return (
    <section className="section">
      <div className="wrap">
        <p className="eyebrow">{t('eyebrow')}</p>
        <h1>{t('title')}</h1>
        <p className="lead">{t('subtitle')}</p>
        {!onlineOpen && <p className="note">{t('bookingPaused')}</p>}
        <div className="grid cols-3" style={{ marginTop: '2rem' }}>
          {services.map((s) => (
            <article className="card svc" key={s.id}>
              <ul className="meta">
                <li>{t(`category.${s.category}`)}</li>
                {s.category !== 'PACKAGE' && <li>{t('minutes', { n: s.durationMin })}</li>}
                {s.category !== 'PACKAGE' && <li>{t(`location.${s.locationType}`)}</li>}
              </ul>
              <h2 style={{ fontSize: '1.4rem' }}>{pt ? s.namePt : s.nameEn}</h2>
              <p>{pt ? s.descriptionPt : s.descriptionEn}</p>
              <p className="price">{formatPrice(s.priceCents, locale) ?? t('priceOnRequest')}</p>
              {onlineOpen && s.priceCents !== null && <Link className="btn small" href={{ pathname: '/booking', query: { service: s.slug } }}>{t('bookThis')}</Link>}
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
