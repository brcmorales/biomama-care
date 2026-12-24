'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function RecoveryCodeNotice({ code, username }: { code: string; username?: string }) {
  const t = useTranslations('auth');
  return (
    <div className="form" role="status">
      <p className="okmsg">{t(username ? 'aliasCreated' : 'passwordRecovered')}</p>
      {username && <p>{t('savedUsername', { username })}</p>}
      <p><strong>{t('recoveryCode')}</strong></p>
      <p><code style={{ overflowWrap: 'anywhere', userSelect: 'all' }}>{code}</code></p>
      <p>{t('saveRecoveryCode')}</p>
      <p className="hint">{t('lostRecoveryCode')}</p>
      <Link className="btn" href="/login">{t('submitLogin')}</Link>
    </div>
  );
}
