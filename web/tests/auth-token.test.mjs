import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

// Exercise the real module with a small transaction mock. This intentionally does
// not claim to validate PostgreSQL lock/isolation behavior: that requires integration tests.
const source = readFileSync(new URL('../src/lib/auth-tokens.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const require = createRequire(import.meta.url);
const token = 'a'.repeat(43);

function load({ owner = 'owner', lock = true, count = 1 } = {}) {
  let calls = [];
  const tx = {
    authToken: {
      findUnique: async () => ({ userId: owner }),
      updateMany: async (update) => { calls.push(['update', update]); return { count }; },
    },
  };
  const module = { exports: {} };
  const dependencies = (name) => {
    if (name === 'server-only' || name === './db') return {};
    if (name === './auth-user-lock') return { lockAuthUser: async (_, userId) => { calls.push(['lock', userId]); return lock; } };
    return require(name);
  };
  new Function('module', 'exports', 'require', compiled)(module, module.exports, dependencies);
  return { consume: module.exports.consumeAuthToken, tx, calls };
}

test('verification token cannot be consumed by a different signed-in account', async () => {
  const { consume, tx, calls } = load();
  assert.equal(await consume(tx, token, 'EMAIL_VERIFY', 'other'), null);
  assert.deepEqual(calls, []);
});

test('a deleted/locked-missing user cannot consume a token', async () => {
  const { consume, tx, calls } = load({ lock: false });
  assert.equal(await consume(tx, token, 'EMAIL_VERIFY', 'owner'), null);
  assert.deepEqual(calls, [['lock', 'owner']]);
});

test('matching account uses conditional, single-use update only after row lock', async () => {
  const { consume, tx, calls } = load();
  assert.equal(await consume(tx, token, 'EMAIL_VERIFY', 'owner'), 'owner');
  assert.deepEqual(calls[0], ['lock', 'owner']);
  const update = calls[1][1];
  assert.equal(update.where.type, 'EMAIL_VERIFY');
  assert.equal(update.where.usedAt, null);
  assert.ok(update.where.expiresAt.gt instanceof Date);
  assert.ok(update.data.usedAt instanceof Date);
});

test('already-used, wrong-type or expired token fails the conditional update', async () => {
  const { consume, tx } = load({ count: 0 });
  assert.equal(await consume(tx, token, 'EMAIL_VERIFY', 'owner'), null);
});

test('mailbox password reset is still possible without an existing signed-in session', async () => {
  const { consume, tx } = load();
  assert.equal(await consume(tx, token, 'PASSWORD_RESET'), 'owner');
});
