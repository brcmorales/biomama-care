// Time helpers for the business time zone. Database dates are stored in UTC;
// the professional works in Dublin time (it changes with daylight saving).
export const TZ = 'Europe/Dublin';

const wallFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function tzOffsetMs(date: Date): number {
  const parts = wallFormatter.formatToParts(date);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - date.getTime();
}

// Dublin wall-clock time -> real instant (UTC). Day/month overflow is normalised (e.g. day 40).
export function dublinToUtc(y: number, m: number, d: number, h = 0, min = 0): Date {
  const guess = Date.UTC(y, m - 1, d, h, min);
  const first = guess - tzOffsetMs(new Date(guess));
  const second = guess - tzOffsetMs(new Date(first));
  return new Date(second);
}

export function dublinToday(now = new Date()): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return { y: n('year'), m: n('month'), d: n('day') };
}

// Reject invalid dates and both missing and ambiguous Dublin wall-clock times
// at daylight-saving transitions, instead of silently shifting an appointment.
export function dublinScheduledTime(y: number, m: number, d: number, h: number, min: number): Date | null {
  if (y < 100 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31 || h < 0 || h > 23 || min < 0 || min > 59) return null;
  const expected = new Date(Date.UTC(y, m - 1, d, h, min));
  if (expected.getUTCFullYear() !== y || expected.getUTCMonth() !== m - 1 || expected.getUTCDate() !== d) return null;
  const result = dublinToUtc(y, m, d, h, min);
  const matches = (instant: Date) => instant.getTime() + tzOffsetMs(instant) === expected.getTime();
  if (!matches(result) || matches(new Date(result.getTime() - 3600_000)) || matches(new Date(result.getTime() + 3600_000))) return null;
  return result;
}

// "2026-12-24T09:00" (datetime-local, read as Dublin time) -> UTC instant, or null if malformed.
export function parseDublinLocal(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  return dublinScheduledTime(y, mo, d, h, mi);
}

// Calendar sends an email a whole number of minutes BEFORE the event. Compute
// 08:00 in Europe/Dublin (including summer time) rather than server/UTC time.
// A session before opening time cannot have an 08:00 pre-event reminder.
// Avoid past alerts if an appointment is created near/after the morning cutoff.
// Five minutes of margin allows the provider to create the reminder.
export function morningReminderMinutes(startsAt: Date, now: Date): number | null {
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(now.getTime())) return null;
  const { y, m, d } = dublinToday(startsAt);
  const morning = dublinToUtc(y, m, d, 8, 0);
  const minutes = (startsAt.getTime() - morning.getTime()) / 60_000;
  if (morning.getTime() <= now.getTime() + 5 * 60_000 || !Number.isInteger(minutes) || minutes < 0 || minutes > 40320) return null;
  return minutes;
}
