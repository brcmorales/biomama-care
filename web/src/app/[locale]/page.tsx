import Image from 'next/image';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { instagramUrl } from '@/config/social';
import { bookingLaunchReady } from '@/lib/booking-consent';

type Item = { name?: string; sub?: string; text?: string; title?: string; h?: string; p?: string };

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const ti = await getTranslations('instagram');
  const onlineOpen = bookingLaunchReady();
  const list = (key: string) => t.raw(key) as Item[];
  const badges = t.raw('about.badges') as string[];

  return (
    <>
      <section className="hero">
        <Image className="deco deco-tr" src="/brand/flower-tr.png" alt="" width={312} height={370} priority />
        <div className="wrap">
          <div className="reveal">
            <p className="eyebrow">{t('eyebrow')}</p>
            <h1>{t('h1a')} <br />{t('h1b')}</h1>
            <p className="lead">{t('heroP')}</p>
            <div className="hero-actions">
              <Link className="btn" href="/booking">{t(onlineOpen ? 'cta1' : 'ctaSoon')}</Link>
              <Link className="btn ghost" href="/services">{t(onlineOpen ? 'cta2' : 'servicesSoon')}</Link>
            </div>
            <p className="note">{t(onlineOpen ? 'heroNote' : 'bookingPaused')}</p>
          </div>
          <Image src="/brand/logo-mark.png" alt={t('imageAlt')} width={588} height={490} priority />
        </div>
      </section>

      <section className="section">
        <div className="wrap" style={{ maxWidth: 820 }}>
          <p className="eyebrow">{t('hib.eyebrow')}</p>
          <h2>{t('hib.title')}</h2>
          <p>{t('hib.p1')}</p>
          <p>{t('hib.p2')}</p>
          <p className="price">{t('hib.slogan')}</p>
        </div>
      </section>

      <section className="section tint">
        <div className="wrap">
          <p className="eyebrow">{t('pil.eyebrow')}</p>
          <h2>{t('pil.title')}</h2>
          <p className="lead">{t('pil.p')}</p>
          <div className="grid cols-5">
            {list('pil.items').map((it) => (
              <article className="petal" key={it.name}>
                <h3>{it.name}</h3>
                <p className="sub">{it.sub}</p>
                <p>{it.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="about">
        <div className="wrap about">
          <div className="about-intro">
            <p className="eyebrow">{t('about.eyebrow')}</p>
            <h2>{t('about.title')}</h2>
          </div>
          <figure className="about-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/dayse-portrait.webp" width={720} height={900} alt={t('about.photoAlt')} loading="lazy" decoding="async" />
          </figure>
          <div className="about-text">
            <p>{t('about.p1')}</p>
            <p>{t('about.p2')}</p>
            <p>{t('about.p3')}</p>
            <ul className="badges">{badges.map((b) => <li key={b}>{b}</li>)}</ul>
            <a className="btn ghost small" href={instagramUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{ti('button')} · @biomama_care</a>
          </div>
        </div>
      </section>

      <section className="section tint">
        <div className="wrap">
          <p className="eyebrow">{t('journey.eyebrow')}</p>
          <h2>{t('journey.title')}</h2>
          <p className="lead">{t('journey.intro')}</p>
          <div className="grid cols-3">
            {list('journey.items').map((it) => (
              <article className="card" key={it.title}>
                <h3>{it.title}</h3>
                <p>{it.text}</p>
              </article>
            ))}
          </div>
          <p style={{ marginTop: '1.5rem' }}>{t('journey.close')}</p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <p className="eyebrow">{t('benefits.eyebrow')}</p>
          <h2>{t('benefits.title')}</h2>
          <div className="grid cols-2">
            {(['mum', 'baby'] as const).map((who) => (
              <div className="card" key={who}>
                <h3>{t(`benefits.${who}`)}</h3>
                {list(`benefits.${who}Items`).map((it) => (
                  <p key={it.h}><strong>{it.h}.</strong> {it.p}</p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section tint">
        <div className="wrap">
          <h2>{t(onlineOpen ? 'steps.title' : 'steps.soonTitle')}</h2>
          <ol className="steps">
            {list('steps.items').map((it) => (
              <li key={it.h}><strong>{it.h}</strong>{it.p}</li>
            ))}
          </ol>
          {onlineOpen ? <Link className="btn" href="/register">{t('cta1')}</Link> : <Link className="btn" href="/booking">{t('ctaSoon')}</Link>}
        </div>
      </section>
    </>
  );
}
