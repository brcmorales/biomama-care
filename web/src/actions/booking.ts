'use server';

import { randomUUID } from 'node:crypto';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { ACTIVE_STATUSES, CANCEL_NOTICE_HOURS, HORIZON_DAYS, MAX_ACTIVE_PER_CLIENT, MIN_LEAD_HOURS, getAvailableSlots, lockBooking, type Range } from '@/lib/availability';
import { authAttemptAllowed } from '@/lib/auth-rate-limit';
import { bookingLaunchReady, healthConsentVersion, termsVersion } from '@/lib/booking-consent';
import { db } from '@/lib/db';
import { calendarConnected, createCalendarEvent, deleteCalendarEvent, getBusyRanges } from '@/lib/google-calendar';
import { getSessionUser } from '@/lib/session';
import { emailVerificationRequired } from '@/lib/verification';

// These actions never return data: they always redirect back to /booking with a short status code.
function backTo(locale: string, query: Record<string, string>): never {
  return redirect({ href: { pathname: '/booking', query }, locale });
}

const bookSchema = z.object({
  serviceId: z.string().uuid(),
  startsAt: z.string().datetime(),
  quotedPrice: z.string().regex(/^\d{1,8}$/).transform(Number),
  quotedDuration: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(5).max(480)),
});

type BookingResult =
  | { error: string }
  | { appointmentId: string; calendarEventId: string | null };

export async function bookAppointmentAction(formData: FormData): Promise<void> {
  const locale = await getLocale();
  const user = await getSessionUser();
  if (!user) return redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });
  if (user.role !== 'CLIENT') return redirect({ href: '/admin', locale });

  // A client can read existing appointments and cancel them even if new booking is paused.
  if (!bookingLaunchReady()) return backTo(locale, { error: 'paused' });
  if (emailVerificationRequired() && !user.emailVerifiedAt) return backTo(locale, { error: 'verify' });

  const terms = termsVersion();
  const health = healthConsentVersion();
  if (
    formData.get('acceptTerms') !== 'on' || formData.get('termsVersion') !== terms ||
    formData.get('acceptHealth') !== 'on' || formData.get('healthConsentVersion') !== health
  ) return backTo(locale, { error: 'acceptTerms' });

  const parsed = bookSchema.safeParse({
    serviceId: formData.get('serviceId'),
    startsAt: formData.get('startsAt'),
    quotedPrice: formData.get('quotedPrice'),
    quotedDuration: formData.get('quotedDuration'),
  });
  if (!parsed.success) return backTo(locale, { error: 'invalid' });

  let allowed = false;
  try {
    allowed = await authAttemptAllowed('booking', user.id, await headers());
  } catch {
    console.error('booking abuse protection unavailable');
    return backTo(locale, { error: 'paused' });
  }
  if (!allowed) return backTo(locale, { error: 'rateLimited' });

  const service = await db.service.findFirst({ where: { id: parsed.data.serviceId, isActive: true } });
  if (!service) return backTo(locale, { error: 'invalid' });
  const back = (error: string) => backTo(locale, { service: service.slug, error });
  const price = parsed.data.quotedPrice;
  const duration = parsed.data.quotedDuration;
  if (service.currency !== 'EUR' || service.priceCents !== price || service.durationMin !== duration) return back('quoteChanged');

  const start = new Date(parsed.data.startsAt);
  const end = new Date(start.getTime() + duration * 60_000);
  const now = Date.now();
  // Reject malformed and distant times before making any external API call. The exact
  // Dublin-time slot is revalidated within the booking transaction below.
  if (!Number.isFinite(start.getTime()) || start.getTime() < now + MIN_LEAD_HOURS * 3600_000 ||
      start.getTime() > now + HORIZON_DAYS * 86400_000) return back('taken');

  let calendarBusy: Range[] | null;
  try {
    // Check only the slot needed. Never hold a database lock during a remote API request.
    calendarBusy = await getBusyRanges(start, end);
  } catch {
    console.error('availability check failed');
    return back('calendarDown');
  }

  let result: BookingResult;
  try {
    result = await db.$transaction(async (tx): Promise<BookingResult> => {
      // Every booking instance serializes through the same transaction-scoped PostgreSQL
      // lock. Reads after acquiring it see prior committed bookings, so limits and overlap
      // checks cannot race with another website booking.
      if (!(await lockBooking(tx))) return { error: 'busy' };

      const currentUser = await tx.user.findFirst({
        where: { id: user.id, role: 'CLIENT', deletedAt: null },
        select: { emailVerifiedAt: true },
      });
      if (!currentUser || (emailVerificationRequired() && !currentUser.emailVerifiedAt)) return { error: 'verify' };

      const currentService = await tx.service.findFirst({ where: { id: service.id, isActive: true } });
      if (!currentService || currentService.currency !== 'EUR' || currentService.priceCents !== price || currentService.durationMin !== duration) {
        return { error: 'quoteChanged' };
      }

      // Never trust a client-submitted time: the current DB rules, blocks, appointments
      // and the just-fetched calendar ranges must still offer this slot.
      const days = await getAvailableSlots(duration, { source: tx, calendarBusy });
      if (!days.some((d) => d.slots.some((s) => s.getTime() === start.getTime()))) return { error: 'taken' };

      const active = await tx.appointment.count({
        where: { clientId: user.id, status: { in: ACTIVE_STATUSES }, startsAt: { gte: new Date() } },
      });
      if (active >= MAX_ACTIVE_PER_CLIENT) return { error: 'limit' };

      // Allocate a separate random event identifier first. A timeout cannot lose the ID,
      // and cancellation can remove a possibly-created event even after an ambiguous response.
      const calendarEventId = calendarConnected() ? randomUUID().replaceAll('-', '') : null;
      const created = await tx.appointment.create({
        data: { clientId: user.id, serviceId: currentService.id, startsAt: start, endsAt: end, status: 'CONFIRMED', priceCents: price, calendarEventId },
        select: { id: true },
      });
      await tx.consent.createMany({ data: [
        { userId: user.id, type: 'TERMS', version: terms },
        { userId: user.id, type: 'HEALTH_DATA', version: health },
      ] });
      // Link the accepted document versions directly to this particular appointment
      // as well as storing the user-level consent records used for privacy requests.
      await tx.auditLog.createMany({ data: [
        { actorId: user.id, action: 'appointment.create', entity: 'Appointment', entityId: created.id },
        { actorId: user.id, action: `appointment.terms.accepted:${terms}`, entity: 'Appointment', entityId: created.id },
        { actorId: user.id, action: `appointment.health.consent:${health}`, entity: 'Appointment', entityId: created.id },
      ] });
      return { appointmentId: created.id, calendarEventId };
    });
  } catch (error) {
    // The independent database exclusion constraint, when applied, rejects overlaps too.
    if (String(error).includes('appointment_no_overlap') || String(error).includes('23P01')) return back('taken');
    throw error;
  }
  if ('error' in result) return back(result.error);

  if (result.calendarEventId) {
    try {
      await createCalendarEvent({ eventId: result.calendarEventId, start, end });
    } catch {
      // The booking stands in the authoritative database. Retain the event ID for
      // reconciliation rather than logging personal details or discarding identifiers.
      console.error('calendar event creation failed');
    }
    try {
      // Covers cancellation that completed before event insertion (including an
      // insert with a lost response). A later cancellation also has the event ID.
      const appointment = await db.appointment.findUnique({
        where: { id: result.appointmentId }, select: { status: true },
      });
      if (!appointment || !ACTIVE_STATUSES.some((s) => s === appointment.status)) {
        await deleteCalendarEvent(result.calendarEventId);
      }
    } catch {
      console.error('calendar reconciliation failed');
    }
  }

  return backTo(locale, { booked: '1' });
}

export async function cancelAppointmentAction(formData: FormData): Promise<void> {
  const locale = await getLocale();
  const user = await getSessionUser();
  if (!user) return redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });

  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return backTo(locale, { error: 'invalid' });

  const result = await db.$transaction(async (tx) => {
    const appointment = await tx.appointment.findFirst({
      where: { id: id.data, clientId: user.id, status: { in: ACTIVE_STATUSES } },
      select: { id: true, startsAt: true, calendarEventId: true },
    });
    if (!appointment) return { error: 'notFound' as const };

    // Ownership, current status and cancellation deadline are all enforced in the
    // atomic UPDATE. A concurrent cancellation cannot create duplicate audit records.
    const cutoff = new Date(Date.now() + CANCEL_NOTICE_HOURS * 3600_000);
    if (appointment.startsAt < cutoff) return { error: 'tooLate' as const };
    const changed = await tx.appointment.updateMany({
      where: { id: id.data, clientId: user.id, status: { in: ACTIVE_STATUSES }, startsAt: { gte: cutoff } },
      data: { status: 'CANCELLED' },
    });
    if (changed.count !== 1) return { error: 'notFound' as const };

    await tx.auditLog.create({ data: { actorId: user.id, action: 'appointment.cancel', entity: 'Appointment', entityId: appointment.id } });
    return { eventId: appointment.calendarEventId };
  });
  if ('error' in result && result.error) return backTo(locale, { error: result.error });

  if (result.eventId) {
    try {
      await deleteCalendarEvent(result.eventId);
    } catch {
      console.error('calendar event deletion failed');
    }
  }
  return backTo(locale, { cancelled: '1' });
}
