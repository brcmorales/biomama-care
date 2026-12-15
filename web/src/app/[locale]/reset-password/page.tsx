import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ResetForm } from '@/components/AccountForms';
import { Link } from '@/i18n/navigation';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale } = await params;
  const { token } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations('auth');
  const valid = typeof token === 'string' && token.length >= 20 && token.length <= 200;
  return (
    <section className="section">
      <div className="narrow card">
        <h1 style={{ fontSize: '2rem' }}>{t('resetTitle')}</h1>
        <p>{t('resetIntro')}</p>
        {valid ? <ResetForm token={token!} /> : <p className="error" role="alert">{t('errors.reset_invalid')}</p>}
        <p style={{ marginTop: '1rem' }}><Link href="/login">{t('submitLogin')}</Link></p>
      </div>
    </section>
  );
}
