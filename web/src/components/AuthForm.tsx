'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { FormState } from '@/actions/auth';

type Props = {
  mode: 'login' | 'register';
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  next?: string;
};

export default function AuthForm({ mode, action, next }: Props) {
  const t = useTranslations('auth');
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const isRegister = mode === 'register';

  return (
    <form action={formAction} className="form" noValidate={false}>
      {state.error && <p className="error" role="alert">{t(`errors.${state.error}`)}</p>}
      {next && <input type="hidden" name="next" value={next} />}
      {isRegister && (
        <div className="field">
          <label htmlFor="fullName">{t('fullName')}</label>
          <input id="fullName" name="fullName" type="text" autoComplete="name" required minLength={2} maxLength={120} />
        </div>
      )}
      <div className="field">
        <label htmlFor="email">{t('email')}</label>
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      </div>
      {isRegister && (
        <div className="field">
          <label htmlFor="phone">{t('phone')}</label>
          <input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={30} />
        </div>
      )}
      <div className="field">
        <label htmlFor="password">{t('password')}</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          required
          minLength={isRegister ? 12 : 1}
          maxLength={128}
        />
        {isRegister && <p className="hint">{t('passwordHint')}</p>}
      </div>
      {!isRegister && (
        <div className="field">
          <label htmlFor="mfaCode">{t('mfaCode')}</label>
          <input id="mfaCode" name="mfaCode" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} />
          <p className="hint">{t('mfaHint')}</p>
        </div>
      )}
      {isRegister && (
        <label className="check">
          <input type="checkbox" name="acceptPrivacy" required />
          <span>{t.rich('acceptPrivacy', { link: (chunks) => <Link href="/privacy" target="_blank" rel="noopener noreferrer">{chunks}</Link> })}</span>
        </label>
      )}
      <button className="btn" type="submit" disabled={pending}>
        {isRegister ? t('submitRegister') : t('submitLogin')}
      </button>
      <p className="hint">{t('secureNote')}</p>
    </form>
  );
}
