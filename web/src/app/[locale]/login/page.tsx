import { getTranslations, setRequestLocale } from 'next-intl/server';
import { loginAction } from '@/actions/auth';
import AuthForm from '@/components/AuthForm';
import { Link } from '@/i18n/navigation';

export default async function LoginPage({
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
        <h1 style={{ fontSize: '2rem' }}>{t('loginTitle')}</h1>
        <p>{t('loginIntro')}</p>
        <AuthForm mode="login" action={loginAction} next={next === '/booking' || next === '/admin' ? next : undefined} />
        <p style={{ marginTop: '1rem' }}>
          {t('noAccount')} <Link href="/register">{t('submitRegister')}</Link>
        </p>
      </div>
    </section>
  );
}
