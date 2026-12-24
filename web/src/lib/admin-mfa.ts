import 'server-only';
import { decryptMfaSecret, matchingTotpCounter, parseMfaKey } from './admin-mfa-crypto.mjs';

// Production administrators must always enroll. A development/staging enrolled
// admin also needs MFA: setting NODE_ENV differently cannot bypass enabled MFA.
export function adminMfaRequired(mfaEnabled: boolean): boolean {
  return process.env.NODE_ENV === 'production' || mfaEnabled;
}

// Existing privileged sessions also fail closed if ciphertext or key is wrong;
// validate integrity without exposing the plaintext secret to the session caller.
export function adminMfaEnrollmentUsable(user: {
  id: string; mfaEnabled: boolean; mfaSecretEncrypted: string | null;
}): boolean {
  if (!user.mfaEnabled || !user.mfaSecretEncrypted) return false;
  const key = parseMfaKey(process.env.ADMIN_MFA_KEY);
  if (!key) return false;
  let secret: Buffer | null = null;
  try {
    secret = decryptMfaSecret(user.mfaSecretEncrypted, key, user.id);
    return secret.length === 20;
  } catch {
    return false;
  } finally {
    secret?.fill(0);
    key.fill(0);
  }
}

export type MfaAccount = {
  id: string;
  mfaEnabled: boolean;
  mfaSecretEncrypted: string | null;
  mfaLastCounter: bigint | null;
};

// No sensitive exception details leave this function. The secret stays server-side
// for the short computation; the caller commits the new counter with the session.
export function checkAdminMfa(user: MfaAccount, code: string | undefined, nowMs = Date.now()): bigint | null {
  if (!user.mfaEnabled || !user.mfaSecretEncrypted || !code) return null;
  const key = parseMfaKey(process.env.ADMIN_MFA_KEY);
  if (!key) return null;
  let secret: Buffer | null = null;
  try {
    secret = decryptMfaSecret(user.mfaSecretEncrypted, key, user.id);
    return matchingTotpCounter(secret, code, user.mfaLastCounter, nowMs);
  } catch {
    return null;
  } finally {
    secret?.fill(0);
    key.fill(0);
  }
}
