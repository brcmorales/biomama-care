'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { requestPasswordResetAction, resetPasswordAction, verifyEmailAction, type AccountFormState } from '@/actions/account';

export function ForgotForm() {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<AccountFormState, FormData>(requestPasswordResetAction, {});
  if (state.sent) return <p className="okmsg" role="status">{t('forgotSent')}</p>;
  return (
    <form action={action} className="form">
      {state.error && <p className="error" role="alert">{t('errors.validation')}</p>}
      <div className="field">
        <label htmlFor="email">{t('email')}</label>
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
      </div>
      <button className="btn" type="submit" disabled={pending}>{t('forgotSubmit')}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<AccountFormState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="form">
      {state.error && <p className="error" role="alert">{t(`errors.reset_${state.error}`)}</p>}
      <input type="hidden" name="token" value={token} />
      <div className="field">
        <label htmlFor="password">{t('newPassword')}</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} />
        <p className="hint">{t('passwordHint')}</p>
      </div>
      <div className="field">
        <label htmlFor="confirm">{t('confirmPassword')}</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128} />
      </div>
      <button className="btn" type="submit" disabled={pending}>{t('resetSubmit')}</button>
    </form>
  );
}

export function VerifyForm({ token }: { token: string }) {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<AccountFormState, FormData>(verifyEmailAction, {});
  return (
    <form action={action} className="form">
      {state.error && <p className="error" role="alert">{t(state.error === 'signIn' ? 'verifySignIn' : 'verifyInvalid')}</p>}
      <input type="hidden" name="token" value={token} />
      <button className="btn" type="submit" disabled={pending}>{t('verifyButton')}</button>
    </form>
  );
}
