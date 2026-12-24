import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usernameSchema, identifierSchema, identifierWhere } from '../src/lib/account-identity.ts';
import { RECOVERY_CODE_PATTERN, createRecoveryCode, hashRecoveryCode } from '../src/lib/recovery-code.ts';

test('username normalizes case without accepting email addresses or unsafe characters', () => {
  assert.equal(usernameSchema.parse('  Little-Star_7  '), 'little-star_7');
  for (const invalid of ['x', '_abc', '<script>', 'x@y.com', 'a b c', 'Kate', 'café', 'x'.repeat(33)]) {
    assert.equal(usernameSchema.safeParse(invalid).success, false, invalid);
  }
});

test('legacy email identity and alias are disjoint', () => {
  assert.deepEqual(identifierWhere(identifierSchema.parse(' User@Example.com ')), { email: 'user@example.com' });
  assert.deepEqual(identifierWhere(identifierSchema.parse(' USER_1 ')), { username: 'user_1' });
});

test('recovery codes are 256-bit random values with irreversible distinct hashes', () => {
  const first = createRecoveryCode();
  const second = createRecoveryCode();
  assert.match(first, RECOVERY_CODE_PATTERN);
  assert.equal(Buffer.from(first, 'base64url').length, 32);
  assert.notEqual(first, second);
  assert.match(hashRecoveryCode(first), /^[a-f0-9]{64}$/);
  assert.notEqual(hashRecoveryCode(first), first);
  assert.notEqual(hashRecoveryCode(first), hashRecoveryCode(second));
});
