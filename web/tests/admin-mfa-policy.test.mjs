import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import * as cryptoMfa from '../src/lib/admin-mfa-crypto.mjs';

// Compile real server-only modules for isolated mock tests; no database or live sessions.
const require = createRequire(import.meta.url);
function load(path, dependencies) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const resolve = (name) => Object.hasOwn(dependencies, name) ? dependencies[name] : require(name);
  new Function('module', 'exports', 'require', code)(module, module.exports, resolve);
  return module.exports;
}
const key = '42'.repeat(32); // synthetic fixture
const uid = '00000000-0000-0000-0000-000000000001';
const secret = Buffer.from('12345678901234567890');
const ciphertext = cryptoMfa.encryptMfaSecret(secret, Buffer.from(key, 'hex'), uid);
const token = 'x'.repeat(43);
const mfa = load('../src/lib/admin-mfa.ts', { 'server-only': {}, './admin-mfa-crypto.mjs': cryptoMfa });

function sessionModule(overrides = {}) {
  const now = new Date();
  const session = {
    createdAt: now,
    expiresAt: new Date(now.getTime() + 3600_000),
    mfaVerifiedAt: now,
    ...overrides,
    user: {
      id: uid, email: 'admin@example.invalid', fullName: 'Synthetic admin', language: 'en',
      role: 'ADMIN', deletedAt: null, emailVerifiedAt: now, mfaEnabled: true,
      mfaSecretEncrypted: ciphertext, ...(overrides.user ?? {}),
    },
  };
  return load('../src/lib/session.ts', {
    'server-only': {},
    react: { cache: identity => identity },
    'next/headers': {},
    './db': { db: { session: { findUnique: async () => session } } },
    './admin-mfa': mfa,
  });
}

async function env(nodeEnv, mfaKey, action) {
  const saved = [process.env.NODE_ENV, process.env.ADMIN_MFA_KEY];
  process.env.NODE_ENV = nodeEnv;
  if (mfaKey === undefined) delete process.env.ADMIN_MFA_KEY;
  else process.env.ADMIN_MFA_KEY = mfaKey;
  try { await action(); } finally {
    for (const [name, value] of [['NODE_ENV', saved[0]], ['ADMIN_MFA_KEY', saved[1]]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  }
}

test('production client session remains usable without administrator MFA key', async () => {
  await env('production', undefined, async () => {
    const session = sessionModule({ mfaVerifiedAt: null, user: { role: 'CLIENT', mfaEnabled: false, mfaSecretEncrypted: null } });
    const user = await session.userFromToken(token);
    assert.equal(user.role, 'CLIENT');
    assert.equal(user.mfaSecretEncrypted, undefined);
  });
});

test('production old or un-enrolled admin sessions fail closed', async () => {
  await env('production', key, async () => {
    assert.equal(await sessionModule({ mfaVerifiedAt: null }).userFromToken(token), null);
    assert.equal(await sessionModule({ user: { mfaEnabled: false, mfaSecretEncrypted: null } }).userFromToken(token), null);
  });
});

test('missing or wrong encryption key invalidates preexisting admin session', async () => {
  await env('production', undefined, async () => {
    assert.equal(await sessionModule().userFromToken(token), null);
  });
  await env('production', '43'.repeat(32), async () => {
    assert.equal(await sessionModule().userFromToken(token), null);
  });
});

test('admin session verifies encrypted state and strips MFA internals from returned user', async () => {
  await env('production', key, async () => {
    const user = await sessionModule().userFromToken(token);
    assert.equal(user.role, 'ADMIN');
    assert.equal(user.mfaEnabled, undefined);
    assert.equal(user.mfaSecretEncrypted, undefined);
    const tampered = sessionModule({ user: { mfaSecretEncrypted: 'v1.invalid' } });
    assert.equal(await tampered.userFromToken(token), null);
  });
});

test('development cannot skip already enabled MFA', async () => {
  await env('development', key, async () => {
    assert.equal(await sessionModule({ mfaVerifiedAt: null }).userFromToken(token), null);
    assert.equal(mfa.adminMfaRequired(true), true);
    assert.equal(mfa.adminMfaRequired(false), false);
  });
});

test('production cannot mint an admin session without successful MFA marker', async () => {
  await env('production', key, async () => {
    // Throws before touching Prisma transaction.
    await assert.rejects(sessionModule().issueSessionToken({}, uid, 'ADMIN', null), /MFA/);
  });
});
