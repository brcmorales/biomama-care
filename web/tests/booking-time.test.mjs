import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDublinLocal } from '../src/lib/time.ts';

test('converts Dublin booking times independently from the server timezone', () => {
  assert.equal(parseDublinLocal('2027-01-15T09:00')?.toISOString(), '2027-01-15T09:00:00.000Z');
  assert.equal(parseDublinLocal('2027-07-15T09:00')?.toISOString(), '2027-07-15T08:00:00.000Z');
});

test('rejects impossible calendar dates and malformed times', () => {
  assert.equal(parseDublinLocal('2027-02-31T09:00'), null);
  assert.equal(parseDublinLocal('2027-01-15T24:00'), null);
  assert.equal(parseDublinLocal('not a date'), null);
});

test('rejects the missing and repeated local hour at Irish daylight-saving transitions', () => {
  assert.equal(parseDublinLocal('2027-03-28T01:30'), null);
  assert.equal(parseDublinLocal('2027-10-31T01:30'), null);
  assert.equal(parseDublinLocal('2027-03-28T02:30')?.toISOString(), '2027-03-28T01:30:00.000Z');
});
