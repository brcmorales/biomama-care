import 'server-only';
import type { Prisma } from '@prisma/client';
import { db } from './db';
import { getBusyRanges } from './google-calendar';
import { dublinToUtc, dublinToday, dublinScheduledTime, morningReminderMinutes } from './time';

export const ACTIVE_STATUSES: ('PENDING' | 'CONFIRMED')[] = ['PENDING', 'CONFIRMED'];
export const STEP_MIN = 30; // a new slot starts every 30 minutes
export const MIN_LEAD_HOURS = 12; // no bookings starting sooner than this
export const HORIZON_DAYS = 56; // how far ahead clients can book
export const CANCEL_NOTICE_HOURS = 24; // clients can cancel online up to this long before
export const MAX_ACTIVE_PER_CLIENT = 3;

export type Range = { start: Date; end: Date };

// A transaction-scoped lock serializes bookings across all application instances.
// A fixed application namespace avoids using per-user locks (active appointments share one calendar).
const BOOKING_LOCK = 1060382730;
export async function lockBooking(tx: Prisma.TransactionClient): Promise<boolean> {
  const [row] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(${BOOKING_LOCK}::bigint) AS locked`;
  return !!row?.locked;
}
// Admin edits wait on the same lock before changing availability or a service quote.
export async function waitBookingLock(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(${BOOKING_LOCK}::bigint)`;
}
const overlaps = (s: Date, e: Date, r: Range) => s < r.end && e > r.start;
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export type DaySlots = { day: Date; slots: Date[] }; // day = UTC midnight of the Dublin calendar date

// All bookable start times for a service duration. Excludes: outside weekly hours, manual blocks,
// existing appointments and busy events on the Google Calendar. Throws if Google is unreachable
// (fail closed: better to pause booking than to double-book the professional).
export async function getAvailableSlots(
  durationMin: number,
  options: { source?: Prisma.TransactionClient; calendarBusy?: Range[] | null } = {},
): Promise<DaySlots[]> {
  if (!Number.isInteger(durationMin) || durationMin < 5 || durationMin > 480) throw new Error('Invalid service duration');
  const source = options.source ?? db;
  const now = new Date();
  const earliest = new Date(now.getTime() + MIN_LEAD_HOURS * 3600_000);
  const t = dublinToday(now);
  const rangeStart = dublinToUtc(t.y, t.m, t.d);
  const rangeEnd = dublinToUtc(t.y, t.m, t.d + HORIZON_DAYS);

  const [rules, blocks, appointments, busy] = await Promise.all([
    source.availabilityRule.findMany(),
    source.availabilityBlock.findMany({ where: { startsAt: { lt: rangeEnd }, endsAt: { gt: rangeStart } } }),
    source.appointment.findMany({
      where: { status: { in: ACTIVE_STATUSES }, startsAt: { lt: rangeEnd }, endsAt: { gt: rangeStart } },
      select: { startsAt: true, endsAt: true },
    }),
    options.calendarBusy === undefined ? getBusyRanges(rangeStart, rangeEnd) : Promise.resolve(options.calendarBusy),
  ]);

  const unavailable: Range[] = [
    ...blocks.map((b) => ({ start: b.startsAt, end: b.endsAt })),
    ...appointments.map((a) => ({ start: a.startsAt, end: a.endsAt })),
    ...(busy ?? []),
  ];

  const result: DaySlots[] = [];
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = new Date(Date.UTC(t.y, t.m - 1, t.d + i));
    const weekday = (day.getUTCDay() + 6) % 7; // 0 = Monday
    const seen = new Set<number>();
    const slots: Date[] = [];
    for (const rule of rules.filter((r) => r.weekday === weekday)) {
      for (let m = toMin(rule.startTime); m + durationMin <= toMin(rule.endTime); m += STEP_MIN) {
        const y = day.getUTCFullYear(), mo = day.getUTCMonth() + 1, d = day.getUTCDate();
        const start = dublinScheduledTime(y, mo, d, Math.floor(m / 60), m % 60);
        const endMinute = m + durationMin;
        const end = dublinScheduledTime(y, mo, d, Math.floor(endMinute / 60), endMinute % 60);
        // Do not offer a gap, repeated hour, or a session spanning a DST jump.
        if (!start || !end || end.getTime() - start.getTime() !== durationMin * 60_000) continue;
        if (start < earliest || seen.has(start.getTime())) continue;
        // A verified morning-alert workflow cannot schedule a reminder in the past.
        if (process.env.GOOGLE_CALENDAR_MORNING_REMINDERS === 'true' && morningReminderMinutes(start, now) === null) continue;
        if (unavailable.some((r) => overlaps(start, end, r))) continue;
        seen.add(start.getTime());
        slots.push(start);
      }
    }
    slots.sort((a, b) => a.getTime() - b.getTime());
    if (slots.length) result.push({ day, slots });
  }
  return result;
}
