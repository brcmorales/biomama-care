import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMfaKey, generateMfaSecret, encodeBase32, hotp, matchingTotpCounter,
  encryptMfaSecret, decryptMfaSecret,
} from '../src/lib/admin-mfa-crypto.mjs';

// RFC 4226 / RFC 6238 public test material; no production credentials.
const publicVector = Buffer.from('12345678901234567890', 'ascii');
const keyA = Buffer.alloc(32, 0x42);
const keyB = Buffer.alloc(32, 0x43);
const userId = '00000000-0000-0000-0000-000000000001';

test('matches RFC 4226 HOTP public six-digit test vectors', () => {
  const expected = ['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489'];
  expected.forEach((code, i) => assert.equal(hotp(publicVector, BigInt(i)), code));
});

test('matches RFC 6238 public SHA-1 vector truncated to six digits', () => {
  assert.equal(hotp(publicVector, 1n), '287082'); // 59 seconds => 8-digit RFC value 94287082
  assert.equal(matchingTotpCounter(publicVector, '287082', null, 59_000), 1n);
});

test('allows only ±one time step and blocks reused and older counters', () => {
  const now = 10 * 30_000;
  assert.equal(matchingTotpCounter(publicVector, hotp(publicVector, 9n), 8n, now), 9n);
  assert.equal(matchingTotpCounter(publicVector, hotp(publicVector, 10n), 9n, now), 10n);
  assert.equal(matchingTotpCounter(publicVector, hotp(publicVector, 11n), 10n, now), 11n);
  assert.equal(matchingTotpCounter(publicVector, hotp(publicVector, 8n), null, now), null);
  assert.equal(matchingTotpCounter(publicVector, hotp(publicVector, 12n), null, now), null);
  assert.equal(matchingTotpCounter(publicVector, hotp(publicVector, 10n), 10n, now), null);
  assert.equal(matchingTotpCounter(publicVector, hotp(publicVector, 9n), 10n, now), null);
});

test('rejects malformed/non-ASCII and oversized codes without throwing', () => {
  for (const code of ['', '12345', '123456\n', '１２３４５６', '1234567', 123456, undefined]) {
    assert.equal(matchingTotpCounter(publicVector, code, null, 59_000), null);
  }
});

test('base32 setup key matches RFC 4648 and generated secret size', () => {
  assert.equal(encodeBase32(Buffer.from('foobar')), 'MZXW6YTBOI');
  assert.equal(generateMfaSecret().length, 20);
  assert.equal(encodeBase32(generateMfaSecret()).length, 32);
});

test('requires an exact 32-byte hex server-side key', () => {
  assert.equal(parseMfaKey('abc'), null);
  assert.equal(parseMfaKey(undefined), null);
  assert.equal(parseMfaKey('ab'.repeat(32) + '\n'), null);
  assert.equal(parseMfaKey('xx'.repeat(32)), null);
  assert.deepEqual(parseMfaKey('42'.repeat(32)), keyA);
});

test('AES-GCM round-trip uses fresh random IV, and payload does not contain clear seed', () => {
  const a = encryptMfaSecret(publicVector, keyA, userId);
  const b = encryptMfaSecret(publicVector, keyA, userId);
  assert.notEqual(a, b);
  assert.ok(!a.includes(publicVector.toString('base64url')));
  assert.deepEqual(decryptMfaSecret(a, keyA, userId), publicVector);
  assert.deepEqual(decryptMfaSecret(b, keyA, userId), publicVector);
});

test('AES-GCM rejects wrong key, wrong account, modification and malformed envelope', () => {
  const payload = encryptMfaSecret(publicVector, keyA, userId);
  assert.throws(() => decryptMfaSecret(payload, keyB, userId));
  assert.throws(() => decryptMfaSecret(payload, keyA, 'other-user'));
  const parts = payload.split('.');
  const tamper = Buffer.from(parts[2], 'base64url');
  tamper[0] ^= 1;
  parts[2] = tamper.toString('base64url');
  assert.throws(() => decryptMfaSecret(parts.join('.'), keyA, userId));
  assert.throws(() => decryptMfaSecret('v1.invalid', keyA, userId));
});
