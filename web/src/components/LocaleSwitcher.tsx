'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

export default function LocaleSwitcher() {
  const locale = useLocale();
  const t = useTranslations('nav');
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="lang" role="group" aria-label={t('language')}>
      {routing.locales.map((l) => (
        <button key={l} type="button" lang={l} aria-current={l === locale} onClick={() => router.replace(pathname, { locale: l })}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
