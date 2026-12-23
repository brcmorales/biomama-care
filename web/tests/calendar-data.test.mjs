import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarEventPayload, collectBusyRanges } from '../src/lib/calendar-data.ts';

const utc = (date) => new Date(date + 'T00:00:00Z');
const busyEvent = {
  start: { dateTime: '2027-01-20T09:00:00+00:00' },
  end: { dateTime: '2027-01-20T10:00:00+00:00' },
};

test('calendar receives only an opaque private event with times and random event ID', () => {
  const input = {
    eventId: '012345678901234567890123456789ab',
    start: new Date('2027-01-20T09:00:00Z'),
    end: new Date('2027-01-20T10:00:00Z'),
    // Even extra caller properties must not be emitted.
    fullName: 'Example Patient',
    nameEn: 'Example health service',
    contact: 'patient@example.invalid',
  };
  assert.deepEqual(calendarEventPayload(input, 'Europe/Dublin'), {
    id: input.eventId,
    summary: 'Reserved',
    visibility: 'private',
    transparency: 'opaque',
    start: { dateTime: '2027-01-20T09:00:00.000Z', timeZone: 'Europe/Dublin' },
    end: { dateTime: '2027-01-20T10:00:00.000Z', timeZone: 'Europe/Dublin' },
  });
});

test('collects all pages and ignores transparent/cancelled events', async () => {
  const calls = [];
  const result = await collectBusyRanges(async (token) => {
    calls.push(token);
    if (!token) return { items: [busyEvent, { status: 'cancelled' }], nextPageToken: 'second' };
    return { items: [{ transparency: 'transparent' }, { start: { date: '2027-01-22' }, end: { date: '2027-01-23' } }] };
  }, utc);
  assert.deepEqual(calls, [undefined, 'second']);
  assert.deepEqual(result, [
    { start: new Date('2027-01-20T09:00:00Z'), end: new Date('2027-01-20T10:00:00Z') },
    { start: utc('2027-01-22'), end: utc('2027-01-23') },
  ]);
});

test('rejects a sixth page instead of exposing partially checked availability', async () => {
  let pages = 0;
  await assert.rejects(() => collectBusyRanges(async () => ({ nextPageToken: String(++pages) }), utc), /pagination limit/);
  assert.equal(pages, 5);
});

test('rejects repeated pagination token and malformed date ranges', async () => {
  await assert.rejects(() => collectBusyRanges(async () => ({ nextPageToken: 'same' }), utc), /pagination token/);
  await assert.rejects(() => collectBusyRanges(async () => ({ items: [{ start: { dateTime: '2027-01-20T09:00:00' }, end: busyEvent.end }] }), utc), /Invalid busy event range/);
  await assert.rejects(() => collectBusyRanges(async () => ({ items: [{ start: { date: '2027-02-31' }, end: { date: '2027-03-05' } }] }), utc), /Invalid busy event range/);
  await assert.rejects(() => collectBusyRanges(async () => ({ items: [{ start: busyEvent.end, end: busyEvent.start }] }), utc), /Invalid busy event range/);
});
