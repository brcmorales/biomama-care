import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { logoutAction } from '@/actions/auth';
import { Link } from '@/i18n/navigation';
import { getSessionUser } from '@/lib/session';
import LocaleSwitcher from './LocaleSwitcher';
import { legalLaunchReady } from '@/lib/legal';

export default async function Header() {
  const t = await getTranslations('nav');
  const user = await getSessionUser();

  return (
    <header className="header">
      <a className="skip" href="#main">{t('skip')}</a>
      <div className="wrap">
        <Link href="/" className="brand">
          <Image src="/brand/logo-mark.png" alt="" width={44} height={37} priority />
          <span>Biomama Care</span>
        </Link>
        <nav className="nav" aria-label={t('mainMenu')}>
          <Link href="/#about">{t('about')}</Link>
          <Link href="/services">{t('services')}</Link>
          {user?.role === 'ADMIN' && <Link href="/admin">{t('admin')}</Link>}
          {(user?.role === 'CLIENT' || legalLaunchReady()) && <Link href="/booking" className="btn small">{t('book')}</Link>}
          {user ? (
            <form action={logoutAction}>
              <button type="submit" className="linkbtn">{t('logout')}</button>
            </form>
          ) : (
            <Link href="/login">{t('login')}</Link>
          )}
          <LocaleSwitcher />
        </nav>
      </div>
    </header>
  );
}
