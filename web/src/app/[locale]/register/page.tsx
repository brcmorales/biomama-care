import { getTranslations, setRequestLocale } from 'next-intl/server';
import { registerAction } from '@/actions/auth';
import AuthForm from '@/components/AuthForm';
import { Link } from '@/i18n/navigation';
import { registrationAvailable } from '@/lib/accounts';

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale } = await params;
  const { next } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations('auth');

  return (
    <section className="section">
      <div className="narrow card">
        <h1 style={{ fontSize: '2rem' }}>{t('registerTitle')}</h1>
        <p>{t('registerIntro')}</p>
        {registrationAvailable() ? <AuthForm mode="register" action={registerAction} /> : <p className="note" role="status">{t('errors.unavailable')}</p>}
        <p style={{ marginTop: '1rem' }}>
          {t('haveAccount')} <Link href="/login">{t('submitLogin')}</Link>
        </p>
      </div>
    </section>
  );
}
