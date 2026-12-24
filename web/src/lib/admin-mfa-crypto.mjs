// Shared by the server login and the trusted operator's CLI; never imported by a client component.
// RFC 4226/6238-compatible HOTP/TOTP (SHA-1, 6 decimal digits, 30-second step).
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const TOTP_CODE_PATTERN = /^\d{6}$/;
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const AAD_PREFIX = 'biomama-admin-mfa:v1:';

export function parseMfaKey(raw) {
  // A strong independent key must be generated from 32 cryptographically random bytes.
  if (typeof raw !== 'string' || raw.length !== 64 || !/^[a-fA-F0-9]{64}$/.test(raw)) return null;
  return Buffer.from(raw, 'hex');
}

export function generateMfaSecret() {
  return randomBytes(20); // 160-bit RFC 4226 recommended secret
}

export function encodeBase32(bytes) {
  let bits = 0;
  let value = 0;
  let result = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      result += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) result += B32[(value << (5 - bits)) & 31];
  return result;
}

export function hotp(secret, counter) {
  if (counter < 0n || counter > 0xffffffffffffffffn) throw new Error('Invalid TOTP counter');
  const input = Buffer.alloc(8);
  input.writeBigUInt64BE(counter);
  const mac = createHmac('sha1', secret).update(input).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const n = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(n % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0');
}

// Return the highest eligible matching counter in the small skew window. Never
// allow a counter <= the last consumed one. All candidates use fixed-length
// timing-safe comparisons; callers atomically persist this counter under lock.
export function matchingTotpCounter(secret, code, lastCounter = null, nowMs = Date.now()) {
  if (typeof code !== 'string' || code.length !== TOTP_DIGITS || !TOTP_CODE_PATTERN.test(code) || !Number.isSafeInteger(nowMs) || nowMs < 0) return null;
  const now = BigInt(Math.floor(nowMs / (TOTP_PERIOD_SECONDS * 1000)));
  const supplied = Buffer.from(code, 'ascii');
  let result = null;
  for (const step of [-1n, 0n, 1n]) {
    const counter = now + step;
    if (counter < 0n) continue;
    const expected = Buffer.from(hotp(secret, counter), 'ascii');
    const matches = timingSafeEqual(supplied, expected);
    if (matches && (lastCounter === null || counter > lastCounter)) result = counter;
  }
  return result;
}

export function encryptMfaSecret(secret, key, userId) {
  if (secret.length !== 20 || key.length !== 32 || !userId) throw new Error('Invalid MFA input');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(AAD_PREFIX + userId, 'utf8'));
  const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
  return ['v1', iv.toString('base64url'), ciphertext.toString('base64url'), cipher.getAuthTag().toString('base64url')].join('.');
}

function decodePart(value, length) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid MFA ciphertext');
  const bytes = Buffer.from(value, 'base64url');
  if (bytes.length !== length || bytes.toString('base64url') !== value) throw new Error('Invalid MFA ciphertext');
  return bytes;
}

export function decryptMfaSecret(payload, key, userId) {
  if (typeof payload !== 'string' || payload.length > 128 || key.length !== 32 || !userId) throw new Error('Invalid MFA ciphertext');
  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') throw new Error('Invalid MFA ciphertext');
  const iv = decodePart(parts[1], 12);
  const ciphertext = decodePart(parts[2], 20);
  const tag = decodePart(parts[3], 16);
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(AAD_PREFIX + userId, 'utf8'));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}
