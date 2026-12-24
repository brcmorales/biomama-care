'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { requestPasswordResetAction, resetPasswordAction, verifyEmailAction, recoverUsernameAction, type AccountFormState } from '@/actions/account';
import RecoveryCodeNotice from './RecoveryCodeNotice';

export function ForgotForm() {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<AccountFormState, FormData>(requestPasswordResetAction, {});
  if (state.sent) return <p className="okmsg" role="status">{t('forgotSent')}</p>;
  return (
    <form action={action} className="form">
      {state.error && <p className="error" role="alert">{t('emailValidation')}</p>}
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


export function RecoveryForm() {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<AccountFormState, FormData>(recoverUsernameAction, {});
  if (state.recoveryCode) return <RecoveryCodeNotice code={state.recoveryCode} />;
  return (
    <form action={action} className="form">
      {state.error && <p className="error" role="alert">{t(`recoveryErrors.${state.error}`)}</p>}
      <div className="field">
        <label htmlFor="recoveryUsername">{t('username')}</label>
        <input id="recoveryUsername" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required minLength={3} maxLength={32} />
      </div>
      <div className="field">
        <label htmlFor="code">{t('recoveryCode')}</label>
        <input id="code" name="code" type="password" autoComplete="off" required minLength={43} maxLength={43} />
      </div>
      <div className="field">
        <label htmlFor="recoveryPassword">{t('newPassword')}</label>
        <input id="recoveryPassword" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} />
        <p className="hint">{t('passwordHint')}</p>
      </div>
      <div className="field">
        <label htmlFor="confirmRecoveryPassword">{t('confirmPassword')}</label>
        <input id="confirmRecoveryPassword" name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128} />
      </div>
      <button className="btn" type="submit" disabled={pending}>{t('resetSubmit')}</button>
    </form>
  );
}
