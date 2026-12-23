import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const port = 3217;
const base = `http://localhost:${port}`;
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', 'localhost', '--port', String(port)], {
  stdio: 'inherit',
  // A deliberately unusable test-only DB. These anonymous checks must not access it.
  env: { ...process.env, NODE_ENV: 'production', DATABASE_URL: 'postgresql://dummy:dummy@127.0.0.1:1/dummy?connect_timeout=1', LEGAL_REVIEWED: 'false', LEGAL_OPERATION_READY: 'false', RESEND_API_KEY: '', AUTH_RATE_LIMIT_SECRET: '' },
});
const get = (path, init = {}) => fetch(base + path, { redirect: 'manual', ...init });
try {
  for (let i = 0; i < 50; i++) {
    try { await get('/en'); break; } catch { if (i === 49) throw new Error('Test server did not start'); await delay(200); }
  }
  const homeRedirect = await get('/');
  assert.equal(homeRedirect.status, 307);
  assert.equal(new URL(homeRedirect.headers.get('location'), base).pathname, '/en');
  const nonces = [];
  for (const [path, language] of [['/en', 'en-IE'], ['/pt', 'pt-BR']]) {
    const res = await get(path);
    assert.equal(res.status, 200, path);
    assert.match(res.headers.get('cache-control') ?? '', /no-store/);
    assert.equal(res.headers.get('set-cookie'), null);
    assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
    const html = await res.text();
    assert.ok(html.includes(`lang="${language}"`));
    assert.ok(html.includes('https://www.instagram.com/biomama_care/'));
    assert.ok(!html.includes('instagram.com/embed'));
    const nonce = /'nonce-([^']+)'/.exec(res.headers.get('content-security-policy') ?? '')?.[1];
    assert.ok(nonce, 'CSP nonce present');
    nonces.push(nonce);
    const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
    assert.ok(scripts.length > 0);
    for (const script of scripts) {
      assert.ok(script.includes(`nonce="${nonce}"`), 'Every rendered script uses the matching nonce');
      assert.ok(!/src="https?:\/\//.test(script), 'No external script');
    }
  }
  assert.notEqual(nonces[0], nonces[1]);
  for (const locale of ['en', 'pt']) {
    const rp = await get(`/${locale}/register`);
    assert.equal(rp.status, 200);
    assert.ok(!(await rp.text()).includes('name="fullName"'), 'Unapproved legal gate hides registration form');
    for (const p of ['admin', 'booking']) {
      const res = await get(`/${locale}/${p}`);
      assert.equal(res.status, 307);
      assert.match(res.headers.get('location') ?? '', /\/login/);
    }
    for (const p of ['privacy', 'cookies', 'terms']) {
      assert.equal((await get(`/${locale}/${p}`)).status, 200);
    }
  }
  const me = await get('/api/v1/me');
  assert.equal(me.status, 401);
  assert.match(me.headers.get('cache-control') ?? '', /no-store/);
  const register = await get('/api/v1/auth/register', { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({
    fullName: 'Synthetic Test', email: 'test@example.invalid', password: 'not-a-real-password-123', acceptPrivacy: true, language: 'en',
  }) });
  assert.equal(register.status, 503);
  console.log('Production smoke checks passed: locale routes, CSP, Instagram, legal gate, anonymous authorization and API cache controls.');
} finally {
  app.kill('SIGTERM');
}
