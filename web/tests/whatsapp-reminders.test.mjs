import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWhatsAppNumber, whatsappChatLink, confirmationMessage, businessBookingChat, bookingPhone } from '../src/lib/whatsapp-contact.ts';
import { morningReminderMinutes } from '../src/lib/time.ts';
import { privateAgendaUrl } from '../src/lib/appointment-reminders.ts';
import { calendarEventPayload } from '../src/lib/calendar-data.ts';

test('only explicit international telephone numbers can be used to open a WhatsApp chat', () => {
  assert.equal(normalizeWhatsAppNumber('+353 00 000 0000'), '+353000000000');
  assert.equal(normalizeWhatsAppNumber('353000000000'), null);
  for (const invalid of ['+000000000000', '+353/alert', '+353?x=1', '+35300000000<script>', '+1', '+1234567890123456']) {
    assert.equal(normalizeWhatsAppNumber(invalid), null);
  }
});

test('country selection constructs international number without guessing a prefix', () => {
  assert.equal(bookingPhone('BR', '', '11000000000'), '+5511000000000');
  assert.equal(bookingPhone('IE', '', '800000000'), '+353800000000');
  assert.equal(bookingPhone('other', '49', '100000000'), '+49100000000');
  assert.equal(bookingPhone('bad', '55', '11000000000'), null);
  assert.equal(bookingPhone('BR', '', '+5511000000000'), null);
  assert.equal(bookingPhone('other', '0', '100000000'), null);
});
test('prefilled customer and business messages are click-to-chat links, not dispatches', () => {
  const ref = '12345678-1234-4234-8234-123456789abc';
  const link = new URL(businessBookingChat('https://wa.me/353000000000', 'pt', ref, '+353000000000'));
  assert.equal(link.origin, 'https://wa.me');
  assert.equal(link.pathname, '/353000000000');
  assert.ok(link.searchParams.get('text').includes(ref));
  assert.ok(link.searchParams.get('text').includes('+353000000000'));
  assert.equal(businessBookingChat('https://evil.example/353000000000', 'pt', ref, '+353000000000'), null);
  assert.equal(businessBookingChat(undefined, 'pt', ref, '+353000000000'), null);
  assert.equal(businessBookingChat('https://wa.me/353000000000', 'pt', 'not-a-reference', '+353000000000'), null);
  const adminLink = new URL(whatsappChatLink('+353000000000', confirmationMessage('pt')));
  assert.match(adminLink.searchParams.get('text'), /Tudo certo para nossa consulta hoje\?/);
  assert.match(confirmationMessage('en'), /appointment today/);
});

test('morning reminder uses 08:00 local Dublin in winter and summer and rejects impossible times', () => {
  const prior = new Date('2026-12-01T00:00:00Z');
  assert.equal(morningReminderMinutes(new Date('2027-01-20T10:00:00Z'), prior), 120);
  assert.equal(morningReminderMinutes(new Date('2027-07-20T09:00:00Z'), prior), 120);
  // DST transition dates: 10:00 local is 09:00 UTC in spring; 10:00 UTC in autumn.
  assert.equal(morningReminderMinutes(new Date('2027-03-28T09:00:00Z'), prior), 120);
  assert.equal(morningReminderMinutes(new Date('2027-10-31T10:00:00Z'), prior), 120);
  assert.equal(morningReminderMinutes(new Date('2027-01-20T07:30:00Z'), prior), null);
  assert.equal(morningReminderMinutes(new Date('2027-01-20T10:00:00Z'), new Date('2027-01-20T08:01:00Z')), null);
  assert.equal(morningReminderMinutes(new Date('invalid'), prior), null);
});

test('private Calendar event contains generic agenda link and email reminder, no number or customer identity', () => {
  const adminUrl = privateAgendaUrl('https://example.invalid');
  assert.equal(adminUrl, 'https://example.invalid/pt/login?next=%2Fadmin%2Fappointments%3Ff%3Dtoday');
  for (const invalid of ['http://example.invalid', 'https://example.invalid/path', 'https://user@example.invalid', 'https://example.invalid?a=b']) {
    assert.equal(privateAgendaUrl(invalid), null);
  }
  const payload = calendarEventPayload({
    eventId: '012345678901234567890123456789ab', start: new Date('2027-01-20T10:00:00Z'),
    end: new Date('2027-01-20T11:00:00Z'), fullName: 'Test customer', phone: '+353000000000',
    service: 'Health service',
  }, 'Europe/Dublin', { minutes: 120, adminUrl });
  assert.equal(payload.visibility, 'private');
  assert.deepEqual(payload.reminders, { useDefault: false, overrides: [{ method: 'email', minutes: 120 }] });
  assert.ok(payload.description.includes(adminUrl));
  const json = JSON.stringify(payload);
  for (const secret of ['Test customer', '+353000000000', 'Health service']) assert.ok(!json.includes(secret));
});
