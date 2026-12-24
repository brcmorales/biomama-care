import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readJson } from '../src/lib/auth-request.ts';

const url = 'https://biomama.invalid/api';
const post = (body, headers = { 'content-type': 'application/json' }) =>
  new Request(url, { method: 'POST', body, headers, duplex: 'half' });

test('accepts valid application/json, including charset and UTF-8', async () => {
  assert.deepEqual(await readJson(post('{"name":"Mãe"}', { 'content-type': 'application/json; charset=utf-8' })), { name: 'Mãe' });
});

test('rejects wrong media type and malformed JSON', async () => {
  assert.equal(await readJson(post('{}', { 'content-type': 'text/plain' })), undefined);
  assert.equal(await readJson(post('{')), undefined);
});

test('limits bytes, not JavaScript characters', async () => {
  const body = JSON.stringify('ééé');
  assert.equal(body.length, 5);
  assert.equal(await readJson(post(body), 6), undefined);
});

test('rejects oversized declared length, regardless of actual size', async () => {
  assert.equal(await readJson(post('{}', { 'content-type': 'application/json', 'content-length': '9999' }), 16), undefined);
});

test('stops reading oversized chunked input before stream completes', async () => {
  let cancelled = false;
  let pulls = 0;
  const stream = new ReadableStream({
    pull(controller) { pulls++; controller.enqueue(new Uint8Array(8)); },
    cancel() { cancelled = true; },
  });
  assert.equal(await readJson(post(stream), 10), undefined);
  assert.equal(cancelled, true);
  assert.ok(pulls < 5);
});

test('rejects invalid UTF-8', async () => {
  const body = new Uint8Array([0x22, 0xc0, 0xaf, 0x22]);
  assert.equal(await readJson(post(body)), undefined);
});
