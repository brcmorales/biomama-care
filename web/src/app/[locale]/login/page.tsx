import { getTranslations, setRequestLocale } from 'next-intl/server';
import { loginAction } from '@/actions/auth';
import AuthForm from '@/components/AuthForm';
import { Link } from '@/i18n/navigation';
import { emailConfigured } from '@/lib/email';

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; registered?: string; reset?: string; verified?: string }>;
}) {
  const { locale } = await params;
  const { next, registered, reset, verified } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations('auth');

  return (
    <section className="section">
      <div className="narrow card">
        <h1 style={{ fontSize: '2rem' }}>{t('loginTitle')}</h1>
        <p>{t('loginIntro')}</p>
        {registered && <p className="okmsg" role="status">{emailConfigured() ? t('registeredEmail') : t('registered')}</p>}
        {reset && <p className="okmsg" role="status">{t('resetDone')}</p>}
        {verified && <p className="okmsg" role="status">{t('verifiedDone')}</p>}
        <AuthForm mode="login" action={loginAction} next={next === '/booking' || next === '/admin' ? next : undefined} />
        <p style={{ marginTop: '1rem' }}><Link href="/forgot-password">{t('forgotLink')}</Link></p>
        <p style={{ marginTop: '1rem' }}>
          {t('noAccount')} <Link href="/register">{t('submitRegister')}</Link>
        </p>
      </div>
    </section>
  );
}
