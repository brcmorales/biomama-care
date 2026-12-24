import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ForgotForm, RecoveryForm } from '@/components/AccountForms';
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
  
  return (
    <section className="section">
      <div className="narrow card">
        <h1 style={{ fontSize: '2rem' }}>{t('forgotTitle')}</h1>
        <h2>{t('recoveryTitle')}</h2>
        <p>{t('recoveryIntro')}</p>
        <RecoveryForm />
        <details style={{ marginTop: '1.5rem' }}>
          <summary>{t('legacyRecoveryTitle')}</summary>
          <p>{t('forgotIntro')}</p>
          <ForgotForm />
        </details>
        <p style={{ marginTop: '1rem' }}><Link href="/login">{t('submitLogin')}</Link></p>
      </div>
    </section>
  );
}
