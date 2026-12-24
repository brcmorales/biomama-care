import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// Deliberately require the isolated CI fixture. No credentials for any external
// service are used, and no global delete/truncate is performed.
const raw = process.env.DATABASE_URL;
assert.equal(process.env.BIOMAMA_INTEGRATION_TEST, '1', 'Explicit isolated PostgreSQL fixture required');
const url = new URL(raw);
assert.ok(['postgresql:', 'postgres:'].includes(url.protocol), 'PostgreSQL required');
assert.equal(url.hostname, '127.0.0.1', 'Only a local fixture is allowed');
assert.equal(url.pathname, '/biomama_test');
assert.equal(url.username, 'biomama_test');
assert.ok(!url.hash && (!url.search || url.search === '?schema=public'), 'Unexpected database connection options');

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient({ datasourceUrl: raw });
const root = fileURLToPath(new URL('../../src/', import.meta.url));
const runId = randomUUID();
const authSecret = randomBytes(32).toString('hex');
const env = {
  NODE_ENV: 'test',
  AUTH_RATE_LIMIT_SECRET: authSecret,
  ADMIN_MFA_KEY: randomBytes(32).toString('hex'),
  BOOKING_CONTACT_KEY: randomBytes(32).toString('hex'),
  TERMS_VERSION: 'integration-terms-v1',
  HEALTH_CONSENT_VERSION: 'integration-health-v1',
};
const headers = () => new Headers();
const hash = (s) => createHash('sha256').update(s).digest('hex');
class Redirect extends Error {
  constructor(target) { super('redirect'); this.target = target; }
}
class NotFound extends Error {}

// Run the actual application modules against real PostgreSQL. Only Next's HTTP
// request context/navigation boundaries are replaced: this is a data/application
// integration test, not an end-to-end test of Next's routing, middleware or CSRF.
const compiledSources = new Map();
function requestLoader(token, { Clock = Date, Fetch, Env = {} } = {}) {
  const modules = new Map();
  const boundary = {
    'server-only': {},
    'react': { cache: (fn) => fn },
    'next-intl/server': { getLocale: async () => 'en' },
    'next/headers': {
      headers: async () => headers(),
      cookies: async () => ({ get: (name) => name === 'bc_session' && token ? { value: token } : undefined }),
    },
    'next/navigation': { notFound: () => { throw new NotFound(); } },
    'next/cache': { revalidatePath: () => {} },
  };
  function resolve(candidate) {
    for (const filename of [candidate, candidate + '.ts', path.join(candidate, 'index.ts')]) {
      if (existsSync(filename) && /\.(?:ts|mjs)$/.test(filename)) return filename;
    }
    throw new Error('Unresolved source dependency: ' + candidate);
  }
  function load(relativeOrAbsolute) {
    const filename = resolve(path.resolve(root, relativeOrAbsolute));
    if (filename.endsWith('.mjs')) return require(filename);
    if (filename === path.join(root, 'lib/db.ts')) return { db };
    if (filename === path.join(root, 'i18n/navigation.ts')) {
      return { redirect: (target) => { throw new Redirect(target); } };
    }
    if (modules.has(filename)) return modules.get(filename).exports;
    if (!compiledSources.has(filename)) {
      compiledSources.set(filename, ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
        },
      }).outputText);
    }
    const mod = { exports: {} };
    modules.set(filename, mod);
    const dependency = (name) => {
      if (Object.hasOwn(boundary, name)) return boundary[name];
      if (name.startsWith('@/')) return load(name.slice(2));
      if (name.startsWith('.')) return load(path.resolve(path.dirname(filename), name));
      // All real HTTP integrations are disabled by the explicit synthetic environment.
      return require(name);
    };
    const forbiddenFetch = async () => { throw new Error('External HTTP prohibited in database integration tests'); };
    new Function('module', 'exports', 'require', 'process', 'Date', 'fetch', compiledSources.get(filename))(
      mod, mod.exports, dependency, { env: { ...env, ...Env } }, Clock, Fetch ?? forbiddenFetch,
    );
    return mod.exports;
  }
  return load;
}

const fixture = { users: [], rules: [], bucketKeys: new Set(), service: null, slots: [] };
async function syntheticUser(label) {
  const user = await db.user.create({
    data: {
      email: `fixture-${runId}-${label}@example.invalid`,
      fullName: 'Synthetic Fixture',
      passwordHash: 'unused-test-hash',
      role: 'CLIENT',
      emailVerifiedAt: new Date(),
    },
  });
  fixture.users.push(user);
  const token = randomBytes(32).toString('base64url');
  await db.session.create({
    data: { userId: user.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + 3600_000) },
  });
  return { ...user, token };
}

const plus = (date, minutes) => new Date(date.getTime() + minutes * 60_000);
const form = (start, overrides = {}) => {
  const values = {
    serviceId: fixture.service.id,
    startsAt: start.toISOString(),
    quotedPrice: '5000',
    phoneCountry: 'BR',
    phoneDigits: '11000000000',
    acceptWhatsApp: 'on',
    quotedDuration: '60',
    acceptTerms: 'on',
    acceptHealth: 'on',
    termsVersion: env.TERMS_VERSION,
    healthConsentVersion: env.HEALTH_CONSENT_VERSION,
    ...overrides,
  };
  const f = new FormData();
  for (const [key, value] of Object.entries(values)) if (value !== undefined) f.set(key, value);
  return f;
};
async function actionResult(action) {
  try { await action(); } catch (error) {
    if (error instanceof Redirect) {
      assert.equal(error.target.locale, 'en');
      return error.target.href;
    }
    throw error;
  }
  assert.fail('Expected the server action to redirect');
}
const book = (user, start, overrides) => actionResult(() =>
  requestLoader(user.token)('actions/booking.ts').bookAppointmentAction(form(start, overrides)));
const cancel = (user, id) => {
  const f = new FormData();
  f.set('id', id);
  return actionResult(() => requestLoader(user.token)('actions/booking.ts').cancelAppointmentAction(f));
};
const booked = (result) => result?.pathname === '/booking' && /^[0-9a-f-]{36}$/.test(result.query?.booked ?? '');
const err = (result) => result?.query?.error;
const active = { in: ['PENDING', 'CONFIRMED'] };
function expectedBucket(scope, account, timestamp) {
  const windowStart = Math.floor(timestamp / 900000) * 900000;
  return createHmac('sha256', authSecret).update(JSON.stringify([windowStart, `${scope}:account:${account}`])).digest('hex');
}
function trackBookingBucket(user) {
  // Record adjacent windows so cleanup is safe even if a fixed window rolls over.
  for (const delta of [-900000, 0, 900000]) fixture.bucketKeys.add(expectedBucket('booking', user.id, Date.now() + delta));
}
async function client(label) {
  const user = await syntheticUser(label);
  trackBookingBucket(user);
  return user;
}

before(async () => {
  const [identity] = await db.$queryRaw`SELECT current_database() AS db, current_user AS role`;
  assert.equal(identity.db, 'biomama_test');
  assert.equal(identity.role, 'biomama_test');
  assert.equal(await db.user.count(), 0, 'Integration test requires a freshly migrated fixture DB');
  assert.equal(await db.availabilityRule.count(), 0, 'Fixture DB must not contain existing schedule rules');

  fixture.service = await db.service.create({ data: {
    slug: `fixture-${runId}`, nameEn: 'Synthetic Service', namePt: 'Serviço fictício',
    descriptionEn: 'Fixture only', descriptionPt: 'Somente teste',
    category: 'ONLINE', locationType: 'ONLINE', durationMin: 60, priceCents: 5000,
  } });
  for (let weekday = 0; weekday < 7; weekday++) {
    const rule = await db.availabilityRule.create({ data: { weekday, startTime: '09:00', endTime: '17:00' } });
    fixture.rules.push(rule.id);
  }
  const days = await requestLoader()('lib/availability.ts').getAvailableSlots(60, { calendarBusy: null });
  // Pick known-good synthetic days beyond the cancellation deadline. Independent days
  // prevent one test's bookings from interfering with another test.
  fixture.slots = days.filter(({ slots }) => slots.length >= 12 && slots[0].getTime() > Date.now() + 48 * 3600_000).slice(0, 6);
  assert.equal(fixture.slots.length, 6);
});

after(async () => {
  try {
    const userIds = fixture.users.map((u) => u.id);
    if (fixture.service) {
      await db.appointment.deleteMany({ where: { serviceId: fixture.service.id, clientId: { in: userIds } } });
      await db.service.deleteMany({ where: { id: fixture.service.id } });
    }
    if (userIds.length) {
      await db.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
      await db.user.deleteMany({ where: { id: { in: userIds } } });
    }
    if (fixture.rules.length) await db.availabilityRule.deleteMany({ where: { id: { in: fixture.rules } } });
    if (fixture.bucketKeys.size) await db.authAttemptBucket.deleteMany({ where: { key: { in: [...fixture.bucketKeys] } } });
  } finally { await db.$disconnect(); }
});

test('fresh migrations installed both PostgreSQL booking invariants and auth rate buckets', async () => {
  const rows = await db.$queryRaw`
    SELECT conname, contype::text AS type, convalidated, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE conrelid = '"Appointment"'::regclass
      AND conname IN ('appointment_no_overlap', 'appointment_valid_time_range')
  `;
  assert.equal(rows.length, 2);
  const exclusion = rows.find((r) => r.conname === 'appointment_no_overlap');
  const range = rows.find((r) => r.conname === 'appointment_valid_time_range');
  assert.equal(exclusion.type, 'x');
  assert.equal(exclusion.convalidated, true);
  assert.match(exclusion.definition, /tsrange.*&&/);
  assert.match(exclusion.definition, /PENDING.*CONFIRMED/);
  assert.equal(range.type, 'c');
  assert.equal(range.convalidated, true);
  assert.equal(await db.authAttemptBucket.count(), 0);
});

test('actual booking actions reject duplicates and overlaps across concurrent transactions', async () => {
  const a = await client('overlap-a');
  const b = await client('overlap-b');
  const start = fixture.slots[0].slots[0];
  const duplicate = await Promise.all([book(a, start), book(b, start)]);
  assert.equal(duplicate.filter(booked).length, 1);
  assert.ok(duplicate.some((r) => ['busy', 'taken'].includes(err(r))));
  const overlapStart = fixture.slots[1].slots[0];
  const c = await client('overlap-c');
  const d = await client('overlap-d');
  const overlap = await Promise.all([book(c, overlapStart), book(d, plus(overlapStart, 30))]);
  assert.equal(overlap.filter(booked).length, 1);
  assert.ok(overlap.some((r) => ['busy', 'taken'].includes(err(r))));
  const rows = await db.appointment.findMany({ where: { clientId: { in: [a.id, b.id, c.id, d.id] }, status: active } });
  assert.equal(rows.length, 2);
  const consents = await db.consent.findMany({ where: { userId: { in: [a.id, b.id, c.id, d.id] } } });
  assert.equal(consents.filter((r) => r.type === 'TERMS' && r.version === env.TERMS_VERSION).length, 2);
  assert.equal(consents.filter((r) => r.type === 'HEALTH_DATA' && r.version === env.HEALTH_CONSENT_VERSION).length, 2);
  for (const row of rows) {
    assert.equal(row.calendarEventId, null);
    assert.equal(row.status, 'PENDING');
    assert.ok(row.whatsappContactEncrypted);
    assert.ok(!row.whatsappContactEncrypted.includes('11000000000'));
    const contact = requestLoader()('lib/appointment-contact.ts');
    assert.equal(contact.decryptBookingContact(row.id, row.whatsappContactEncrypted), '+5511000000000');
    assert.equal(contact.decryptBookingContact(randomUUID(), row.whatsappContactEncrypted), null);
    assert.equal(row.priceCents, 5000);
    assert.equal(await db.auditLog.count({ where: { entity: 'Appointment', entityId: row.id } }), 4);
  }
});

test('database itself refuses overlap and invalid ranges, independently of app locking', async () => {
  const a = await client('db-a');
  const b = await client('db-b');
  const start = fixture.slots[2].slots[0];
  const direct = (user, startsAt, endsAt, status = 'CONFIRMED') => db.appointment.create({ data: {
    clientId: user.id, serviceId: fixture.service.id, startsAt, endsAt, status, priceCents: 5000,
  } });
  const outcomes = await Promise.allSettled([direct(a, start, plus(start, 60)), direct(b, plus(start, 30), plus(start, 90))]);
  assert.equal(outcomes.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(outcomes.filter((r) => r.status === 'rejected').length, 1);
  const winner = outcomes.find((r) => r.status === 'fulfilled').value;
  await assert.rejects(() => direct(a, plus(start, 240), plus(start, 240)));
  // Half-open adjacent intervals are allowed.
  await direct(b, winner.endsAt, plus(winner.endsAt, 60));
  const cancelled = await direct(a, winner.startsAt, winner.endsAt, 'CANCELLED');
  await assert.rejects(() => db.appointment.update({ where: { id: cancelled.id }, data: { status: 'CONFIRMED' } }));
  assert.equal((await db.appointment.findUnique({ where: { id: cancelled.id } })).status, 'CANCELLED');
});

test('only one pending request per client; maximum active limit still enforced', async () => {
  const owner = await client('cap');
  const slots = fixture.slots[3].slots;
  assert.ok(booked(await book(owner, slots[0])));
  const blocked = await Promise.all([book(owner, slots[2]), book(owner, slots[4])]);
  assert.ok(blocked.every((r) => ['busy', 'pendingExisting'].includes(err(r))));
  assert.equal(await db.appointment.count({ where: { clientId: owner.id, status: active } }), 1);
  // Create confirmed rows directly in the disposable DB to exercise the active cap.
  await db.appointment.createMany({ data: [slots[2], slots[4]].map((startsAt) => ({
    clientId: owner.id, serviceId: fixture.service.id, startsAt, endsAt: plus(startsAt, 60), status: 'CONFIRMED', priceCents: 5000,
  })) });
  assert.equal(err(await book(owner, slots[6])), 'limit');
  assert.equal(await db.appointment.count({ where: { clientId: owner.id, status: active } }), 3);
});

test('owner and eligible role are enforced; one concurrent cancellation commits one audit', async () => {
  const owner = await client('cancel-owner');
  const outsider = await client('cancel-outsider');
  const start = fixture.slots[4].slots[0];
  assert.ok(booked(await book(owner, start)));
  const appointment = await db.appointment.findFirstOrThrow({ where: { clientId: owner.id } });
  assert.equal(err(await cancel(outsider, appointment.id)), 'notFound');
  assert.equal((await db.appointment.findUnique({ where: { id: appointment.id } })).status, 'PENDING');

  // A client cannot turn the hidden ADMIN endpoint into a privileged operation.
  const adminAction = requestLoader(outsider.token)('actions/admin.ts').adminCancelAppointmentAction;
  const body = new FormData();
  body.set('id', appointment.id);
  await assert.rejects(() => adminAction(body), NotFound);

  const results = await Promise.all([cancel(owner, appointment.id), cancel(owner, appointment.id)]);
  assert.equal(results.filter((r) => r?.query?.cancelled === '1').length, 1);
  assert.equal(results.filter((r) => err(r) === 'notFound').length, 1);
  assert.equal((await db.appointment.findUnique({ where: { id: appointment.id } })).status, 'CANCELLED');
  assert.equal(await db.auditLog.count({ where: { entityId: appointment.id, action: 'appointment.cancel' } }), 1);
});

test('booking rejects stale consent versions and altered price before creating any records', async () => {
  const owner = await client('stale');
  const start = fixture.slots[5].slots[0];
  assert.equal(err(await book(owner, start, { acceptHealth: undefined })), 'acceptTerms');
  assert.equal(err(await book(owner, start, { termsVersion: 'old-version' })), 'acceptTerms');
  assert.equal(err(await book(owner, start, { quotedPrice: '1' })), 'quoteChanged');
  assert.equal(err(await book(owner, start, { phoneDigits: 'invalid' })), 'phoneInvalid');
  assert.equal(err(await book(owner, start, { acceptWhatsApp: undefined })), 'phoneInvalid');
  assert.equal(await db.appointment.count({ where: { clientId: owner.id } }), 0);
  assert.equal(await db.consent.count({ where: { userId: owner.id } }), 0);
});

test('atomic HMAC rate buckets enforce the same limit under concurrent requests', async () => {
  const timestamp = Date.now();
  class FixedClock extends Date { static now() { return timestamp; } }
  const account = `synthetic-${runId}@example.invalid`;
  const key = expectedBucket('register', account, timestamp);
  fixture.bucketKeys.add(key);
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) =>
    requestLoader(undefined, { Clock: FixedClock })('lib/auth-rate-limit.ts')
      .authAttemptAllowed('register', account, new Headers({ 'x-forwarded-for': `192.0.2.${i + 1}` }))));
  assert.equal(results.filter(Boolean).length, 3);
  const row = await db.authAttemptBucket.findUniqueOrThrow({ where: { key } });
  assert.equal(row.count, 3);
  assert.equal(row.expiresAt.getTime(), Math.floor(timestamp / 900000) * 900000 + 900000, 'Bucket expiry must be UTC, regardless of PostgreSQL timezone');
  assert.match(row.key, /^[0-9a-f]{64}$/);
  assert.equal(row.key.includes(account), false);
});

test('auth row locking serializes token issuance and permits exactly one redemption', async () => {
  const owner = await syntheticUser('token-owner');
  const other = await syntheticUser('token-outsider');
  const issued = await Promise.all(Array.from({ length: 5 }, () =>
    requestLoader()('lib/auth-tokens.ts').issueAuthToken(owner.id, 'EMAIL_VERIFY', 3600_000)));
  const tokens = issued.filter(Boolean);
  assert.equal(tokens.length, 1);
  const token = tokens[0];
  assert.equal(await db.authToken.count({ where: { userId: owner.id, type: 'EMAIL_VERIFY' } }), 1);
  assert.equal(await db.$transaction((tx) =>
    requestLoader()('lib/auth-tokens.ts').consumeAuthToken(tx, token, 'EMAIL_VERIFY', other.id)), null);
  const redeemed = await Promise.all(Array.from({ length: 5 }, () => db.$transaction((tx) =>
    requestLoader()('lib/auth-tokens.ts').consumeAuthToken(tx, token, 'EMAIL_VERIFY', owner.id))));
  assert.deepEqual(redeemed.filter(Boolean), [owner.id]);
  const record = await db.authToken.findUniqueOrThrow({ where: { tokenHash: hash(token) } });
  assert.ok(record.usedAt);
  assert.notEqual(record.tokenHash, token);

  const resetToken = await requestLoader()('lib/auth-tokens.ts').issueAuthToken(owner.id, 'PASSWORD_RESET', 3600_000);
  await assert.rejects(() => db.$transaction(async (tx) => {
    const consumed = await requestLoader()('lib/auth-tokens.ts').consumeAuthToken(tx, resetToken, 'PASSWORD_RESET');
    assert.equal(consumed, owner.id);
    throw new Error('synthetic rollback');
  }), /synthetic rollback/);
  assert.equal(await requestLoader()('lib/auth-tokens.ts').authTokenLooksUsable(resetToken, 'PASSWORD_RESET'), true);
});


test('concurrent admin TOTP replay mints exactly one MFA session; mobile and legacy sessions are denied', async () => {
  // Freeze both Date.now() and the no-argument constructor to avoid wall-clock
  // TOTP boundary flakes. Only synthetic credentials and a randomly generated key.
  const timestamp = Date.now();
  class FixedClock extends Date {
    static now() { return timestamp; }
    constructor(...args) { super(...(args.length ? args : [timestamp])); }
  }
  const load = () => requestLoader(undefined, { Clock: FixedClock });
  const { generateMfaSecret, encryptMfaSecret, hotp } = load()('lib/admin-mfa-crypto.mjs');
  const secret = generateMfaSecret();
  const key = Buffer.from(env.ADMIN_MFA_KEY, 'hex');
  const id = randomUUID();
  const password = 'fixture only long admin password';
  const admin = await db.user.create({ data: {
    id, role: 'ADMIN', email: `fixture-${runId}-totp@example.invalid`, fullName: 'Synthetic Admin',
    passwordHash: await load()('lib/password.ts').hashPassword(password),
    emailVerifiedAt: new Date(), mfaEnabled: true,
    mfaSecretEncrypted: encryptMfaSecret(secret, key, id),
  } });
  fixture.users.push(admin);
  const counter = BigInt(Math.floor(timestamp / 30000));
  const code = hotp(secret, counter);
  secret.fill(0);
  key.fill(0);

  const login = (channel, mfaCode) => load()('lib/credentials.ts').checkCredentials(admin.email, password, { channel, mfaCode });
  assert.equal(await login('api', code), null);
  assert.equal(await login('browser', undefined), null);
  assert.equal(await db.session.count({ where: { userId: id } }), 0);

  const results = await Promise.all([login('browser', code), login('browser', code), login('browser', code)]);
  const successful = results.filter(Boolean);
  assert.equal(successful.length, 1);
  assert.equal(await db.session.count({ where: { userId: id } }), 1);
  const issued = successful[0];
  const stored = await db.session.findUniqueOrThrow({ where: { tokenHash: hash(issued.token) } });
  assert.equal(stored.mfaVerifiedAt.getTime(), timestamp);
  assert.ok(stored.expiresAt.getTime() - timestamp <= 8 * 3600000);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id } })).mfaLastCounter >= counter, true);
  assert.equal(Object.hasOwn(issued.user, 'mfaSecretEncrypted'), false);
  assert.equal(await login('browser', code), null);
  assert.equal(await db.session.count({ where: { userId: id } }), 1);

  const current = await load()('lib/session.ts').userFromToken(issued.token);
  assert.equal(current.role, 'ADMIN');
  assert.equal(Object.hasOwn(current, 'mfaSecretEncrypted'), false);
  const legacy = randomBytes(32).toString('base64url');
  await db.session.create({ data: {
    userId: id, tokenHash: hash(legacy), expiresAt: new Date(timestamp + 3600000),
  } });
  assert.equal(await load()('lib/session.ts').userFromToken(legacy), null);
});

test('auth maintenance dry-run is non-mutating; apply removes expired credentials only', async () => {
  const { cleanupExpiredAuth } = await import('../../scripts/cleanup-expired-auth.mjs');
  const user = await syntheticUser('expiry-cleanup');
  const expired = new Date(Date.now() - 3600000);
  const future = new Date(Date.now() + 3600000);
  const oldSession = await db.session.create({ data: { userId: user.id, tokenHash: hash(randomUUID()), expiresAt: expired } });
  const oldToken = await db.authToken.create({ data: { userId: user.id, type: 'PASSWORD_RESET', tokenHash: hash(randomUUID()), expiresAt: expired } });
  const liveToken = await db.authToken.create({ data: { userId: user.id, type: 'EMAIL_VERIFY', tokenHash: hash(randomUUID()), expiresAt: future } });
  const oldBucket = hash(randomUUID()), liveBucket = hash(randomUUID());
  fixture.bucketKeys.add(oldBucket); fixture.bucketKeys.add(liveBucket);
  await db.authAttemptBucket.createMany({ data: [{ key: oldBucket, count: 1, expiresAt: expired }, { key: liveBucket, count: 1, expiresAt: future }] });
  const audit = await db.auditLog.create({ data: { actorId: user.id, action: 'fixture.audit', entity: 'User', entityId: user.id } });
  const consent = await db.consent.create({ data: { userId: user.id, type: 'PRIVACY', version: 'fixture' } });

  const dryRun = await cleanupExpiredAuth(db);
  assert.equal(dryRun.mode, 'dry-run');
  assert.ok(dryRun.sessions >= 1 && dryRun.tokens >= 1 && dryRun.rateBuckets >= 1);
  assert.ok(await db.session.findUnique({ where: { id: oldSession.id } }));
  assert.ok(await db.authToken.findUnique({ where: { id: oldToken.id } }));
  assert.ok(await db.authAttemptBucket.findUnique({ where: { key: oldBucket } }));

  const result = await cleanupExpiredAuth(db, { apply: true });
  assert.equal(result.mode, 'apply');
  assert.ok(result.sessions >= 1 && result.tokens >= 1 && result.rateBuckets >= 1);
  assert.equal(await db.session.findUnique({ where: { id: oldSession.id } }), null);
  assert.equal(await db.authToken.findUnique({ where: { id: oldToken.id } }), null);
  assert.equal(await db.authAttemptBucket.findUnique({ where: { key: oldBucket } }), null);
  assert.ok(await db.session.findUnique({ where: { tokenHash: hash(user.token) } }));
  assert.ok(await db.authToken.findUnique({ where: { id: liveToken.id } }));
  assert.ok(await db.authAttemptBucket.findUnique({ where: { key: liveBucket } }));
  assert.ok(await db.auditLog.findUnique({ where: { id: audit.id } }));
  assert.ok(await db.consent.findUnique({ where: { id: consent.id } }));
  assert.ok(await db.user.findUnique({ where: { id: user.id } }));
});

test('alias signup stores no email, name or phone and issues one-time recovery without touching legacy users', async () => {
  const alias = 'test-' + runId.replaceAll('-', '').slice(0, 20);
  const load = requestLoader();
  const initialPassword = 'synthetic-strong-original-password';
  const accounts = load('lib/accounts.ts');
  const registered = await accounts.registerClient({ username: alias.toUpperCase(), password: initialPassword, language: 'pt' });
  assert.equal(registered.ok, true);
  assert.equal(registered.username, alias);
  assert.match(registered.recoveryCode, /^[A-Za-z0-9_-]{43}$/);
  const user = await db.user.findUniqueOrThrow({ where: { username: alias } });
  fixture.users.push(user);
  assert.equal(user.fullName, alias, 'legacy display field is the alias, not a legal name');
  assert.equal(user.email, null);
  assert.equal(user.phone, null);
  assert.equal(user.emailVerifiedAt, null);
  assert.equal(user.recoveryCodeHash, hash(registered.recoveryCode));
  assert.equal(user.role, 'CLIENT');
  assert.equal(await load('lib/auth-tokens.ts').issueAuthToken(user.id, 'EMAIL_VERIFY', 3600_000), null, 'Alias account cannot receive mailbox tokens');
  assert.equal(user.language, 'pt');
  assert.equal((await accounts.registerClient({ username: alias, password: initialPassword, language: 'en' })).ok, false);
  assert.ok(await db.consent.findFirst({ where: { userId: user.id, type: 'PRIVACY' } }));

  const credentials = load('lib/credentials.ts');
  const session = await credentials.checkCredentials(alias.toUpperCase(), initialPassword, { channel: 'browser' });
  assert.equal(session.user.id, user.id);
  assert.equal(session.user.emailVerifiedAt, null);
  assert.equal(session.user.recoveryCodeHash, undefined);
  assert.ok(await credentials.checkCredentials(alias, initialPassword, { channel: 'api' }));
  const newPassword = 'synthetic-strong-replacement-password';
  const recover = () => requestLoader()('lib/recovery.ts').recoverUsernameAccount({ username: alias, code: registered.recoveryCode, password: newPassword });
  const results = await Promise.all([recover(), recover(), recover()]);
  const codes = results.filter(Boolean);
  assert.equal(codes.length, 1, 'recovery code can be used at most once in concurrent requests');
  assert.notEqual(codes[0], registered.recoveryCode);
  assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
  assert.equal(await credentials.checkCredentials(alias, initialPassword, { channel: 'api' }), null);
  assert.ok(await credentials.checkCredentials(alias, newPassword, { channel: 'api' }));
  assert.equal(await recover(), null, 'old code cannot reset a second time');
  const changed = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  assert.equal(changed.recoveryCodeHash, hash(codes[0]));
  assert.equal(changed.emailVerifiedAt, null);
  assert.equal(await db.auditLog.count({ where: { actorId: user.id, action: 'password.recovery-code' } }), 1);
});

test('database requires a distinct account identity and disallows alias administrator or mailbox verification', async () => {
  const alias = 'bad-' + runId.replaceAll('-', '').slice(0, 20);
  const base = { username: alias, fullName: alias, recoveryCodeHash: hash(randomBytes(32)), passwordHash: 'test' };
  await assert.rejects(() => db.user.create({ data: { ...base, role: 'ADMIN' } }));
  await assert.rejects(() => db.user.create({ data: { ...base, email: 'fake@example.invalid' } }));
  await assert.rejects(() => db.user.create({ data: { ...base, emailVerifiedAt: new Date() } }));
  await assert.rejects(() => db.user.create({ data: { ...base, recoveryCodeHash: null } }));
  await assert.rejects(() => db.user.create({ data: { fullName: 'Missing both identities', passwordHash: 'test' } }));
});

test('pending WhatsApp booking needs correct reference/number and admin, Calendar retries reconcile before confirming', async () => {
  const owner = await client('whatsapp-owner');
  const start = fixture.slots[5].slots.at(-1);
  assert.ok(booked(await book(owner, start)));
  const appointment = await db.appointment.findFirstOrThrow({ where: { clientId: owner.id } });
  assert.equal(appointment.status, 'PENDING');
  assert.equal(appointment.calendarEventId, null);

  const admin = await db.user.create({ data: {
    role: 'ADMIN', email: `fixture-${runId}-whatsapp-admin@example.invalid`, fullName: 'Synthetic Admin',
    passwordHash: 'unused-test-hash', emailVerifiedAt: new Date(),
  } });
  fixture.users.push(admin);
  const token = randomBytes(32).toString('base64url');
  await db.session.create({ data: { userId: admin.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + 3600_000) } });
  const form = (reference = appointment.id, phone = '+5511000000000') => {
    const f = new FormData();
    f.set('id', appointment.id);
    f.set('reference', reference);
    f.set('phone', phone);
    f.set('customerInitiated', 'on');
    return f;
  };
  await assert.rejects(() => requestLoader(owner.token)('actions/admin.ts').adminConfirmAppointmentAction(form()), NotFound);
  const calendarEnv = {
    GOOGLE_CLIENT_ID: 'synthetic', GOOGLE_CLIENT_SECRET: 'synthetic',
    GOOGLE_REFRESH_TOKEN: 'synthetic', GOOGLE_CALENDAR_ID: 'synthetic-calendar',
    GOOGLE_CALENDAR_MORNING_REMINDERS: 'true', SITE_URL: 'https://example.invalid',
  };
  let events = new Map(), insertions = 0, fetches = 0;
  const mock = async (input, init) => {
    fetches++;
    const u = new URL(input);
    if (u.origin === 'https://oauth2.googleapis.com') return Response.json({ access_token: 'synthetic-token', expires_in: 3600 });
    assert.equal(u.origin, 'https://www.googleapis.com');
    const id = u.pathname.split('/').at(-1);
    if (init?.method === 'POST') {
      insertions++;
      const event = JSON.parse(init.body);
      assert.equal(event.visibility, 'private');
      assert.equal(event.summary, 'Reserved');
      assert.equal(event.reminders.overrides[0].method, 'email');
      assert.match(event.description, /https:\/\/example.invalid\/pt\/login\?next=/);
      const serialized = JSON.stringify(event);
      assert.ok(!serialized.includes(appointment.id) && !serialized.includes('11000000000') && !serialized.includes('Synthetic Service'));
      events.set(event.id, { ...event, status: 'confirmed' });
      // Simulate an accepted provider write whose response was lost.
      throw new Error('synthetic timeout after provider accepted event');
    }
    if (id === 'events') return Response.json({ items: [] });
    return events.has(id) ? Response.json(events.get(id)) : new Response(null, { status: 404 });
  };
  const confirm = (body) => actionResult(() => requestLoader(token, { Fetch: mock, Env: calendarEnv })('actions/admin.ts').adminConfirmAppointmentAction(body));
  assert.equal(err(await confirm(form(randomUUID()))), 'contactInvalid');
  assert.equal(err(await confirm(form(appointment.id, '+5511111111111'))), 'contactInvalid');
  assert.equal(fetches, 0);
  assert.equal(err(await confirm(form())), 'confirmationCalendar');
  const pending = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
  assert.equal(pending.status, 'PENDING');
  assert.ok(pending.calendarEventId);
  assert.equal(insertions, 1);
  assert.equal((await confirm(form())).query.confirmed, '1');
  const final = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
  assert.equal(final.status, 'CONFIRMED');
  assert.equal(final.calendarEventId, pending.calendarEventId);
  assert.equal(insertions, 1);
  assert.equal(await db.auditLog.count({ where: { entityId: appointment.id, action: 'appointment.confirmed.whatsapp' } }), 1);
});
