'use server';

import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { redirect } from '@/i18n/navigation';
import { ACTIVE_STATUSES, CANCEL_NOTICE_HOURS, MAX_ACTIVE_PER_CLIENT, getAvailableSlots } from '@/lib/availability';
import { db } from '@/lib/db';
import { createCalendarEvent, deleteCalendarEvent } from '@/lib/google-calendar';
import { getSessionUser } from '@/lib/session';
import { emailVerificationRequired } from '@/lib/verification';

// These actions never return data: they always redirect back to /booking with a short status code.
function backTo(locale: string, query: Record<string, string>): never {
  return redirect({ href: { pathname: '/booking', query }, locale });
}

const bookSchema = z.object({ serviceId: z.string().uuid(), startsAt: z.string().datetime() });

export async function bookAppointmentAction(formData: FormData): Promise<void> {
  const locale = await getLocale();
  const user = await getSessionUser();
  if (!user) return redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });

  if (user.role === 'CLIENT' && emailVerificationRequired() && !user.emailVerifiedAt) return backTo(locale, { error: 'verify' });

  const parsed = bookSchema.safeParse({ serviceId: formData.get('serviceId'), startsAt: formData.get('startsAt') });
  if (!parsed.success) return backTo(locale, { error: 'invalid' });

  const service = await db.service.findFirst({ where: { id: parsed.data.serviceId, isActive: true } });
  if (!service) return backTo(locale, { error: 'invalid' });
  const back = (error: string) => backTo(locale, { service: service.slug, error });

  const start = new Date(parsed.data.startsAt);
  const end = new Date(start.getTime() + service.durationMin * 60_000);

  // Never trust the browser: the chosen time must be one the server itself would offer.
  let offered = false;
  try {
    const days = await getAvailableSlots(service.durationMin);
    offered = days.some((d) => d.slots.some((s) => s.getTime() === start.getTime()));
  } catch (error) {
    console.error('availability check failed', error);
    return back('calendarDown');
  }
  if (!offered) return back('taken');

  const active = await db.appointment.count({ where: { clientId: user.id, status: { in: ACTIVE_STATUSES }, startsAt: { gte: new Date() } } });
  if (active >= MAX_ACTIVE_PER_CLIENT) return back('limit');

  let appointmentId: string;
  try {
    const created = await db.appointment.create({
      data: { clientId: user.id, serviceId: service.id, startsAt: start, endsAt: end, status: 'CONFIRMED', priceCents: service.priceCents },
    });
    appointmentId = created.id;
  } catch (error) {
    // The database itself refuses overlapping appointments (two people clicking the same slot).
    if (String(error).includes('appointment_no_overlap') || String(error).includes('23P01')) return back('taken');
    throw error;
  }

  await db.auditLog.create({ data: { actorId: user.id, action: 'appointment.create', entity: 'Appointment', entityId: appointmentId } });

  try {
    const eventId = await createCalendarEvent({
      summary: `${service.nameEn} - ${user.fullName}`,
      description: 'Booked on the Biomama Care website. Client details are in the admin panel.',
      start,
      end,
    });
    if (eventId) await db.appointment.update({ where: { id: appointmentId }, data: { calendarEventId: eventId } });
  } catch (error) {
    // The booking stands even if Google is down; the admin panel still lists it.
    console.error('calendar event creation failed', error);
  }

  return backTo(locale, { booked: '1' });
}

export async function cancelAppointmentAction(formData: FormData): Promise<void> {
  const locale = await getLocale();
  const user = await getSessionUser();
  if (!user) return redirect({ href: { pathname: '/login', query: { next: '/booking' } }, locale });

  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success) return backTo(locale, { error: 'invalid' });

  // clientId in the filter: a client can only ever cancel their OWN appointments.
  const appointment = await db.appointment.findFirst({ where: { id: id.data, clientId: user.id, status: { in: ACTIVE_STATUSES } } });
  if (!appointment) return backTo(locale, { error: 'notFound' });
  if (appointment.startsAt.getTime() - Date.now() < CANCEL_NOTICE_HOURS * 3600_000) return backTo(locale, { error: 'tooLate' });

  await db.appointment.update({ where: { id: appointment.id }, data: { status: 'CANCELLED' } });
  await db.auditLog.create({ data: { actorId: user.id, action: 'appointment.cancel', entity: 'Appointment', entityId: appointment.id } });

  if (appointment.calendarEventId) {
    try {
      await deleteCalendarEvent(appointment.calendarEventId);
    } catch (error) {
      console.error('calendar event deletion failed', error);
    }
  }
  return backTo(locale, { cancelled: '1' });
}
