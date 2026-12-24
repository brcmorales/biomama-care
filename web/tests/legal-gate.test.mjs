import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Compile the real module with controlled environment/business/documents.
// A unit test is evidence of the release check, not evidence of legal compliance.
const compile = (path) => ts.transpileModule(
  readFileSync(new URL(path, import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;

const env = {
  NODE_ENV: 'production',
  LEGAL_BUSINESS_NAME: 'Example Business',
  LEGAL_BUSINESS_ADDRESS: 'Example street, Dublin',
  LEGAL_BUSINESS_PHONE: '+353000000000',
  LEGAL_PRIVACY_EMAIL: 'privacy@example.invalid',
  LEGAL_CONTACT_EMAIL: 'contact@example.invalid',
  LEGAL_LAST_UPDATED: '22 December 2026',
  LEGAL_REVIEWED: 'true',
  LEGAL_OPERATION_READY: 'true',
  PRIVACY_VERSION: '2026-12-22',
  TERMS_VERSION: '2026-12-22',
  HEALTH_CONSENT_VERSION: '2026-12-22',
};

const load = (compiled, dependencies, environment) => {
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', 'process', compiled)(
    mod, mod.exports, (name) => dependencies[name], { env: environment },
  );
  return mod.exports;
};

const actualDocs = Object.fromEntries(['privacy', 'cookies', 'terms'].map((doc) => [
  doc, Object.fromEntries(['en', 'pt'].map((locale) => [
    locale, load(compile(`../src/content/legal/${doc}.${locale}.ts`), {}, env).default,
  ])),
]));
const approvedDocs = {
  privacy: { en: 'Name: {{legalName}}. See [policy](/cookies).', pt: 'Nome: {{legalName}}. Veja [política](/cookies).' },
  terms: { en: 'Terms', pt: 'Termos' },
  cookies: { en: 'Cookie policy', pt: 'Cookies' },
};
const legal = (environment = env, docs = actualDocs) => {
  const business = load(compile('../src/config/business.ts'), {}, environment).business;
  return load(compile('../src/lib/legal.ts'), {
    'server-only': {},
    '@/config/business': { business },
    '@/content/legal': { LEGAL: docs },
  }, environment);
};

test('current documents block production even when both flags and commercial details are set', () => {
  const gate = legal();
  assert.equal(gate.legalIsReviewed(), false);
  assert.equal(gate.legalLaunchReady(), false);
});

test('development can use synthetic data without asserting legal review', () => {
  const gate = legal({ NODE_ENV: 'development' });
  assert.equal(gate.legalIsReviewed(), false);
  assert.equal(gate.legalLaunchReady(), true);
});

test('complete hypothetical documents still need explicit operational approval and approved versions', () => {
  assert.equal(legal(env, approvedDocs).legalLaunchReady(), true);
  assert.equal(legal({ ...env, LEGAL_REVIEWED: 'false' }, approvedDocs).legalLaunchReady(), false);
  assert.equal(legal({ ...env, LEGAL_OPERATION_READY: 'false' }, approvedDocs).legalLaunchReady(), false);
  assert.equal(legal({ ...env, PRIVACY_VERSION: 'draft-1' }, approvedDocs).legalLaunchReady(), false);
  assert.equal(legal({ ...env, HEALTH_CONSENT_VERSION: '' }, approvedDocs).legalLaunchReady(), false);
});

test('one unfinished clause in Portuguese or an unknown field blocks reviewed status', () => {
  const docs = { ...approvedDocs, terms: { en: 'Terms', pt: '[PENDENTE: prazo]' } };
  const missingField = { ...approvedDocs, terms: { en: '{{unknownField}}', pt: 'Termos' } };
  assert.equal(legal(env, docs).legalIsReviewed(), false);
  assert.equal(legal(env, missingField).legalIsReviewed(), false);
});

test('explicit business details are required, even if source code supplies defaults', () => {
  assert.equal(legal({ ...env, LEGAL_BUSINESS_NAME: '' }, approvedDocs).legalLaunchReady(), false);
  assert.equal(legal({ ...env, LEGAL_BUSINESS_ADDRESS: '[ADDRESS]' }, approvedDocs).legalLaunchReady(), false);
  assert.equal(legal({ ...env, LEGAL_PRIVACY_EMAIL: 'not-an-email' }, approvedDocs).legalLaunchReady(), false);
});

test('ordinary Markdown links are not confused with placeholders', () => {
  const { hasLegalPlaceholder, fillLegal } = legal();
  assert.equal(hasLegalPlaceholder('Read [privacy](/privacy) or [DPC](https://www.dataprotection.ie/)'), false);
  assert.equal(hasLegalPlaceholder('Read [privacy](/privacy) [PENDING: disclosure]'), true);
  assert.equal(hasLegalPlaceholder(fillLegal('{{nonexistent}}')), true);
});

test('account registration switch is independent of the public booking switch and still requires approval and abuse limits', () => {
  const compiled = compile('../src/lib/accounts.ts');
  const registration = (switches, reviewed = true, limits = true) => load(compiled, {
    'server-only': {}, '@prisma/client': {}, './db': {}, './password': {},
    './auth-rate-limit': { authRateLimitConfigured: () => limits },
    './legal': { legalLaunchReady: () => reviewed }, './account-identity': {}, './recovery-code': {},
  }, { NODE_ENV: 'production', ...switches }).registrationAvailable();
  assert.equal(registration({ACCOUNT_PUBLIC_ENABLED: 'true', BOOKING_PUBLIC_ENABLED: 'false'}), true);
  assert.equal(registration({ACCOUNT_PUBLIC_ENABLED: 'false', BOOKING_PUBLIC_ENABLED: 'true'}), false);
  assert.equal(registration({ACCOUNT_PUBLIC_ENABLED: 'true'}, false), false);
  assert.equal(registration({ACCOUNT_PUBLIC_ENABLED: 'true'}, true, false), false);
});
